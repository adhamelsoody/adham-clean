/* =========================================================================
   ذات القرآنية — طبقة البيانات (Firestore) · العمل بلا اتصال · سجلّ الصفحات · الإقلاع
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================
   FIRESTORE DATA LAYER
   ========================================================= */
function FDB() { return (typeof window !== "undefined" && window.__db) ? window.__db : null; }

/* إعدادات النظام مخزّنة كمستندات (general · exams) يحمل كلٌّ منها الكتلة كاملة،
   والكود يتعامل معها ككائن واحد. لذلك تُدمج هنا بدل تحويلها إلى مصفوفة. */
async function loadSettings(db, source) {
  const merged = {};
  try {
    const snap = await db.collection("settings").get(source ? { source: source } : undefined);
    snap.forEach(d => Object.assign(merged, d.data() || {}));
    delete merged.id;
    delete merged._o;
  } catch (err) {
    console.warn("loadSettings", err);
  }
  DB.settings = merged;
  /* طبقةُ المسجد: المساجدُ حُمّلت قبلها في المجموعات الأساسية */
  try { cfgApplyOverlay(true); } catch (e) { softFail("loadSettings", e); }
  /* (٦٥٠) والإعداداتُ حيّةٌ كذلك: صلاحياتُ المعلّم وأيامُ الدوام وما يضبطه المديرُ تصل بلا تحديث.
     مستمعٌ واحدٌ للجلسة؛ يُعيد بناءَ DB.settings من مستنداتها حين يكتب غيرُ صاحب الجلسة */
  try {
    const q = db.collection("settings");
    if (!LIVE_SETTINGS && typeof q.onSnapshot === "function") {
      let first = true;
      LIVE_SETTINGS = q.onSnapshot(sn => {
        if (first) { first = false; return; }
        const ch = typeof sn.docChanges === "function" ? sn.docChanges() : [];
        if (ch.length && ch.every(x => x && x.doc && x.doc.metadata && x.doc.metadata.hasPendingWrites)) return;
        const m = {};
        sn.forEach(d => Object.assign(m, d.data() || {}));
        delete m.id; delete m._o;
        DB.settings = m;
        try { cfgApplyOverlay(true); } catch (e) { softFail("loadSettings", e); }
        if (typeof CUR_MEMO !== "undefined" && CUR_MEMO) CUR_MEMO = {};
        liveRender();
      }, err => { console.warn("مزامنة الإعدادات توقّفت:", err && err.code); LIVE_SETTINGS = null; });
    }
  } catch (e) { console.warn("مزامنة الإعدادات:", e); }
}
let LIVE_SETTINGS = null;

/* =========================================================================
   (٦٥٠) المزامنةُ الحيّة — «إذا غيّر أيُّ أحدٍ شيئاً يصل التغييرُ إلى الجميع دون تحديث»
   -------------------------------------------------------------------------
   كانت البياناتُ تُقرأ مرّةً عند فتح الصفحة (get) ولا تُتابَع. صارت المجموعاتُ
   التي يتغيّر بها عملُ اليوم تُقرأ بمستمعٍ (onSnapshot) على الاستعلام نفسِه
   الذي كان يُقرأ به (بالمسجد أو بالمجمّع أو بالابن أو كلّها) — فأوّلُ لقطةٍ
   هي التحميلُ نفسُه (لا قراءةَ مضاعفة)، وما يكتبه غيرُه بعدها يصل إلى الذاكرة
   ويُعاد الرسمُ وحده.

   • ما يكتبه صاحبُ الجلسة نفسُه (hasPendingWrites) لا يُعاد تطبيقُه: هو في
     الذاكرة أصلاً.
   • التغييرُ يُدمج في الكائن نفسِه لا في نسخةٍ جديدة — فما تمسكه الشاشاتُ منه
     يبقى صحيحاً — ويُحدَّث ظلُّه (auditKeep)، فلا يحسبه حارسُ الارتباط تغييراً
     محلّياً فيردّه.
   • ولا يُعاد الرسمُ ونافذةٌ مفتوحةٌ أو بطاقةُ طالبٍ مفتوحةٌ أو حقلٌ يُكتب فيه:
     يُؤجَّل حتى تُغلق، فلا يضيع على أحدٍ ما بين يديه.
   • ما لا يدعم المستمعَ يُقرأ كما كان (get).
   ========================================================================= */
const LIVE_COLLS = ["students", "circles", "teachers", "plans", "assignments", "attendance",
                    "recitations", "levels", "programs", "terms", "mosques", "complexes",
                    "workflow", "exams"];
const LIVE = {};
let LIVE_T = null;
function liveSnapLike(L) {
  const docs = [];
  L.docs.forEach(d => docs.push(d));
  return { docs, size: docs.length, empty: !docs.length, forEach: fn => docs.forEach(fn) };
}
function liveQ(c, q, key, opts) {
  if (!q || LIVE_COLLS.indexOf(c) === -1 || typeof q.onSnapshot !== "function") return q.get(opts);
  const old = LIVE[key];
  if (old && old.ok) return old.ready.then(() => liveSnapLike(old));
  const L = LIVE[key] = { c, key, docs: new Map(), first: true, ok: false };
  L.ready = new Promise((res, rej) => {
    try {
      L.unsub = q.onSnapshot(snap => {
        if (L.first) {
          snap.forEach(d => L.docs.set(d.id, d));
          L.first = false; L.ok = true; res(); return;
        }
        const ch = typeof snap.docChanges === "function" ? snap.docChanges() : [];
        const remote = [];
        ch.forEach(x => {
          if (!x || !x.doc) return;
          /* (٧٥٢) النسخةُ السابقةُ من الخادم: بها يُعرف ما حُذف من الحقول (liveApply) */
          const prev = L.docs.get(x.doc.id);
          if (x.type === "removed") L.docs.delete(x.doc.id); else L.docs.set(x.doc.id, x.doc);
          if (x.doc.metadata && x.doc.metadata.hasPendingWrites) return;   /* كتابتُه هو */
          remote.push({ type: x.type, doc: x.doc, prev });
        });
        if (remote.length) liveApply(c, remote, key);
      }, err => {
        if (L.first) { delete LIVE[key]; rej(err); return; }
        console.warn("المزامنة الحيّة توقّفت:", c, err && err.code);
        L.ok = false; delete LIVE[key];
      });
    } catch (e) { delete LIVE[key]; rej(e); }
  });
  return L.ready.then(() => liveSnapLike(L));
}
function liveApply(c, changes, key) {
  try {
    if (!Array.isArray(DB[c])) DB[c] = [];
    const arr = DB[c];
    changes.forEach(x => {
      const id = docIdOf(x.doc.id);
      const i = arr.findIndex(o => o && String(o.id) === String(id));
      if (x.type === "removed") {
        /* لا يُحذف ما يأتي من مستمعٍ آخر للمجموعة نفسِها (مسجدٌ ثانٍ) */
        const elsewhere = Object.keys(LIVE).some(k => k !== key && LIVE[k].c === c && LIVE[k].docs.has(x.doc.id));
        if (i > -1 && !elsewhere) arr.splice(i, 1);
        return;
      }
      const data = Object.assign({ id }, x.doc.data() || {});
      /* (٧٥٢) ما حذفه غيرُك من المستند يُحذف من الذاكرة كذلك (D2): كان الدمجُ يضيف ولا يحذف،
         فيبقى الحقلُ المحذوف عندك ويعود به حفظُك التالي. يُحذف ما كان في النسخة السابقة من
         الخادم وغاب عن الجديدة — وما زال في الذاكرة بقيمته تلك (فلا يُمسّ ما عدّلتَه أنت ولم
         تحفظه بعد، ولا ما تحمله الذاكرةُ وحدَها). وامتدادُ الخطة (ext) المحذوفُ يُحذف من PLAN_EXTRA */
      let _pv = null;
      try { _pv = x.prev && typeof x.prev.data === "function" ? (x.prev.data() || null) : null; } catch (e) { _pv = null; }
      if (c === "plans" && _pv && _pv.ext != null && !Object.prototype.hasOwnProperty.call(data, "ext")) {
        try { delete PLAN_EXTRA[data.id]; } catch (e) { softFail("liveApply", e); }
      }
      if (c === "plans" && data.ext) { try { PLAN_EXTRA[data.id] = data.ext; } catch (e) { softFail("liveApply", e); } delete data.ext; }
      let obj;
      if (i > -1) {
        obj = arr[i];
        if (_pv) Object.keys(_pv).forEach(k => {
          if (k === "id" || k === "ext" || Object.prototype.hasOwnProperty.call(data, k)) return;
          if (Object.prototype.hasOwnProperty.call(obj, k) && persistEq(obj[k], _pv[k])) delete obj[k];
        });
        Object.assign(obj, data);
      } else { obj = data; arr.push(obj); }
      try { if (LOG_COLLS[c]) auditKeep(c, obj); } catch (e) { softFail("liveApply", e); }
    });
    if (typeof CUR_MEMO !== "undefined" && CUR_MEMO) CUR_MEMO = {};
    liveRender();
  } catch (e) { console.warn("المزامنة الحيّة:", c, e); }
}
function liveBusy() {
  const mr = document.getElementById("modalRoot");
  if (mr && mr.children.length) return true;
  const pr = document.getElementById("panelRoot");
  if (pr && pr.children.length) return true;
  const ae = document.activeElement;
  if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName || "") && ae.type !== "checkbox" && ae.type !== "radio") return true;
  return false;
}
function liveRender() {
  if (LIVE_T) clearTimeout(LIVE_T);
  LIVE_T = setTimeout(function tick() {
    if (liveBusy()) { LIVE_T = setTimeout(tick, 1500); return; }
    LIVE_T = null;
    try { mount(); } catch (e) { console.warn("إعادة الرسم بعد المزامنة:", e); }
  }, 400);
}
window.__LIVE = LIVE;

/* =========================================================================
   (٧٥٢) ملفُّ صاحب الجلسة يُتابَع (D4)
   -------------------------------------------------------------------------
   كان users/{uid} يُقرأ مرّةً عند الدخول: فإن أوقفت الإدارةُ الحسابَ أو غيّرت دورَه
   أو نطاقَه أو صلاحياتِه بقيت الجلسةُ على القديم — الواجهةُ تعرض وتسمح، والخادمُ
   (الذي يقرأ الملفَّ في كلّ طلب) يرفض، فتتكرّر الأخطاء ويختفي التعديل. الآن:
   • الإيقافُ أو تغييرُ الدور ← إعادةُ تحميلٍ تمرّ ببوّابة الدخول نفسِها (تمنع الموقوف).
   • تغييرُ النطاق أو الحلقات أو الصلاحيات ← يُحدَّث STATE.user بما تكتبه البوّابة، ويُعاد الرسم.
   ========================================================================= */
let LIVE_ME = null;
function liveMe() {
  const db = FDB();
  const uid = String(meUser().uid || "");
  if (!db || !uid || (LIVE_ME && LIVE_ME.uid === uid)) return;
  if (LIVE_ME && LIVE_ME.off) { try { LIVE_ME.off(); } catch (e) { softFail("liveMe", e); } }
  const ref = db.collection("users").doc(uid);
  if (typeof ref.onSnapshot !== "function") return;
  LIVE_ME = { uid, first: true };
  LIVE_ME.off = ref.onSnapshot(sn => {
    if (LIVE_ME.first) { LIVE_ME.first = false; return; }
    if (!sn || !sn.exists || (sn.metadata && sn.metadata.hasPendingWrites)) return;
    const d = sn.data() || {}, u = STATE.user || {};
    if (d.active === false || String(d.role || "") !== String(u.role || "")) {
      try { location.reload(); } catch (e) { softFail("liveMe", e); }
      return;
    }
    Object.assign(u, {
      name: d.name || u.name || "",
      mosqueId: d.mosqueId || "", complexId: d.complexId || "",
      scopeIds: Array.isArray(d.scopeIds) ? d.scopeIds : [],
      circleIds: Array.isArray(d.circleIds) ? d.circleIds : [],
      teacherId: d.teacherId || "", studentId: d.studentId || "",
      studentIds: Array.isArray(d.studentIds) ? d.studentIds : [],
      perms: (d.perms && typeof d.perms === "object") ? d.perms : {},
      active: d.active !== false
    });
    if (typeof CUR_MEMO !== "undefined" && CUR_MEMO) CUR_MEMO = {};
    liveRender();
  }, err => { console.warn("متابعة ملف الحساب توقّفت:", err && err.code); LIVE_ME = null; });
}

/* (٧٦٢) لقطةُ مجموعةٍ من مستنداتٍ جاءت من أكثر من استعلام (لكلّ ابنٍ أو مسجدٍ أو مجمّعٍ استعلامُه):
   يبقى أوّلُ ما ورد من كلّ مستندٍ بمعرّفه، بترتيب ورودها، وتُرجع بشكل اللقطة { c, snap: { forEach } }.
   lists: مصفوفاتُ مستندات أو لقطاتٌ — كلٌّ منها له forEach. كانت منسوخةً في سبعة قرّاءٍ في loadAllData */
function snapOfDocs(c, lists) {
  const seen = {}, docs = [];
  lists.forEach(a => a.forEach(d => { if (!seen[d.id]) { seen[d.id] = 1; docs.push(d); } }));
  return { c, snap: { forEach: fn => docs.forEach(fn) } };
}

/* (٧٦٢) مساجدُ المستخدم أو مجمّعاتُه (kind: "mosque" | "complex") بلا تكرار: الحقلُ المفرد ثمّ نطاقُه
   (scopeIds «mosque:<id>») ثمّ الجمع — بهذا الترتيب. كانت منسوخةً للمساجد والمجمّعات في loadAllData */
function loadScopeIdsOf(u, kind) {
  return [...new Set([u[kind + "Id"]].concat((u.scopeIds || [])
      .filter(k => String(k).indexOf(kind + ":") === 0).map(k => String(k).split(":")[1]))
      .concat(u[kind + "Ids"] || []).filter(x => x != null && x !== "").map(String))];
}

/* (٧٦١) مستنداتُ مجموعةٍ من الخادم صفوفاً { id, ...data } بترتيبها المحفوظ (_o).
   كانت منسوخةً في قراءة المجموعات الأولى والباقية في loadAllData */
function snapRows(snap) {
  const arr = [];
  snap.forEach(d => {
    const data = d.data() || {};
    arr.push(Object.assign({ id: docIdOf(d.id) }, data));
  });
  arr.sort((a, b) => (a._o != null ? a._o : 0) - (b._o != null ? b._o : 0));
  return arr;
}

async function loadAllData(source) {
  try { liveMe(); } catch (e) { console.warn("liveMe:", e); }   /* (٧٥٢) */
  const db = FDB();
  if (!db) { FB_READY = false; FB_LOADED = true; return false; }

  /* قراءة متسامحة: رفض مجموعة واحدة (صلاحيات أو شبكة) كان يُسقط التحميل كلّه
     لأن Promise.all يرفض عند أول خطأ. الآن تُعزل كل مجموعة على حدة. */
  /* source = "cache" يقرأ من IndexedDB بلا شبكة، و"server" يفرض الشبكة،
     و undefined يترك القرار لـ Firestore (سلوكه الأصلي). */
  const opts = source ? { source: source } : undefined;

  const _r = meUser().role || "";
  const _cols = loadCollsOf(_r);

  if (_r && _r !== "admin" && !isMgrRole(_r)) await loadMyProfile(db, opts, _r);   /* ملفُّ صاحب الجلسة لغير الإدارة */

  /* =====================================================================
     التحميل على دفعتين
     ---------------------------------------------------------------------
     كانت إحدى وأربعون مجموعةً تُقرأ دفعةً واحدة، والشاشة تنتظرها كلّها —
     فمن أراد التحضير انتظر تحميلَ الاختبارات والشهادات وسجلّ العمليات
     ومسيّرات الرواتب، وهي مما لا يحتاجه في تلك اللحظة.

     الأساسيُّ يُقرأ أوّلاً وتُعرض الشاشة، والباقي يلحق في الخلفية ويُعاد
     الرسم عند وصوله. فيرى المستخدم نظامَه في ثانيةٍ بدل عشر.
     ===================================================================== */
  const CORE = ["students", "circles", "teachers", "plans", "assignments",
                "attendance", "levels", "programs", "terms", "mosques",
                "complexes", "users", "recitations"];

  const core = _cols.filter(c => CORE.indexOf(c) > -1);
  const rest = _cols.filter(c => CORE.indexOf(c) === -1);

  const readOne = loadReaders(db, opts, _r);

  const results = await Promise.all(core.map(readOne));

  /* الباقي بلا انتظار: يُقرأ ويُدمج ثمّ يُعاد الرسم مرّةً واحدة */
  if (rest.length) {
    Promise.all(rest.map(readOne)).then(more => {
      more.forEach(({ c, snap }) => {
        if (!snap) { if (!Array.isArray(DB[c])) DB[c] = []; return; }
        DB[c] = snapRows(snap);
      });
      try { mount(); } catch (e) { softFail("loadAllData", e); }
    }).catch(() => {});
  }

  const denied = [];
  results.forEach(({ c, snap }) => {
    if (!snap) { denied.push(c); if (!Array.isArray(DB[c])) DB[c] = []; return; }
    DB[c] = snapRows(snap);
  });

  /* وقتُ آخر تنزيلٍ ناجحٍ من الخادم لهذا الحساب — يقرؤه loadDataFast
     فلا يُعيد التنزيلَ عند التنقّل بين الصفحات خلال دقيقة (٤٢٥).
     لا يُسجَّل إن فشلت المجموعاتُ كلُّها (انقطاع الشبكة). */
  if (source === "server" && results.some(r => r.snap)) {
    try {
      const _u = String(meUser().uid || "");
      if (_u) localStorage.setItem("zat.srvAt." + _u, String(Date.now()));
      /* وعددُ المجموعات غير الفارغة في ذلك التنزيل (٤٣٨): يُقارَن به المخزنُ
         المحلّيّ، فلا يُكتفى بمخزنٍ ناقص (فيه ما كُتب محلّياً وحده) */
      if (_u) localStorage.setItem("zat.srvN." + _u,
        String(COLLECTIONS.filter(c => Array.isArray(DB[c]) && DB[c].length).length));
    } catch (e) { softFail("loadAllData", e); }
  }

  await loadSettings(db, source);

  PLAN_EXTRA = {};
  DB.plans.forEach(p => { if (p.ext) { PLAN_EXTRA[p.id] = p.ext; delete p.ext; } });
  FB_READY = true; FB_LOADED = true;

  /* ظلّ ما جاء من السحابة: بدونه يظهر أول تعديل على سجلٍّ قديم كأنه
     «إضافة» لا «تعديل»، ولا يُعرف ما تغيّر فيه.
     ويُؤخذ قبل الفحص الدوريّ لا بعده: الفحصُ يكتب، فلو سبق الظلَّ لم يجد
     الحارسُ قيمةً سابقةً يردّ إليها — وهو أوّلُ ما يحتاجه. */
  try {
    Object.keys(LOG_COLLS).forEach(c => {
      if (Array.isArray(DB[c])) DB[c].forEach(x => { if (x && x.id != null) auditKeep(c, x); });
    });
  } catch (e) { softFail("loadAllData", e); }

  /* فحصةٌ أولى فور وصول البيانات: بدونها تتأخّر التنبيهات دقيقتين */
  try { runPeriodicScans(true); } catch (e) { softFail("loadAllData", e); }
  if (denied.length) console.warn("مجموعات لم تُقرأ:", denied.join("، "));
  /* ما رُفضت قراءتُه تقرؤه الشاشاتُ لتقول السببَ بدل أصفارٍ مضلِّلة (٤٢٩) */
  window.__READ_DENIED = source === "cache" ? (window.__READ_DENIED || []) : denied.slice();
  return true;
}

/* (٧٦٢) المجموعاتُ التي تُطلب لهذا الدور — من loadAllData */
function loadCollsOf(_r) {
  /* مجموعات إدارية بحتة: قواعد Firestore تمنع سردها لغير الإدارة، فمحاولة
     تحميلها تفشل بالضرورة وتملأ الكونسول بأخطاء صلاحيات لا حيلة فيها.
     تُستثنى لغير الإداريين بدل أن تُطلب ثم تُرفض. */
  const _adminOnly = ["users", "userRequests", "dutyTypes", "certTemplates",
                      "examSupervisors", "examCommittees", "examRouting", "rewardRules",
                      /* (٧١١) لقطاتُ الفترات للإدارة ومديري المنشآت — تُقرأ عند مراجعة فترةٍ سابقة */
                      "termEnroll"];
  /* سجلُّ العمليات لا يُنزَّل مع الباقي (٤٢٥): يكبر مع كلّ حفظٍ ولا يقرؤه
     إلّا صفحتُه، فكان يُنزَّل كاملاً مع كلّ فتحةٍ لأيّ صفحة. يُحمَّل عند
     فتح صفحته وحدَها — انظر audLazyLoad. */
  /* وما تحجبه القواعدُ عن الدور (٤٤٠ — hiddenFrom في firestore.rules):
     لا تقرؤه شاشةٌ من شاشاته، فلا يُطلب ولا يُنزَّل إلى جهازه. */
  const _hidden = ({
    teacher: ["paySheets", "admissions"],
    /* (S6) وبنكُ الأسئلة ومجموعاتُه: لا تقرؤهما شاشةٌ للطالب ولا لوليّه، والقواعدُ تحجبهما */
    student: ["paySheets", "admissions", "msgOutbox", "moveLog", "procLog", "sysAlerts", "questions", "questionGroups"],
    parent:  ["paySheets", "admissions", "msgOutbox", "moveLog", "procLog", "sysAlerts", "questions", "questionGroups"]
  })[_r] || [];
  return ((_r && _r !== "admin" && !isMgrRole(_r))
    ? COLLECTIONS.filter(c => _adminOnly.indexOf(c) === -1 && _hidden.indexOf(c) === -1)
    : COLLECTIONS).filter(c => c !== "auditLog");
}

/* (٧٦٢) ملفُّ صاحب الجلسة (users/<uid>) لغير الإدارة — من loadAllData */
async function loadMyProfile(db, opts, _r) {
  /* =====================================================================
     مستندُ صاحب الجلسة
     ---------------------------------------------------------------------
     سردُ users ممنوعٌ على غير الإدارة، فتبقى DB.users فارغةً عند الطالب
     والمعلّم ووليّ الأمر — ولا يجد أحدُهم ملفَّه فيُقال له «حسابك غير
     مرتبط بسجل» وهو مرتبط.

     والقواعدُ تُتيح له قراءةَ مستندِه وحدَه: يُجلب مباشرةً فيُعرف ملفُّه
     ويُقرأ ما فيه من ربطٍ بطالبٍ أو معلّم. */
  if (_r && _r !== "admin" && !isMgrRole(_r)) {
    const _me = String(meUser().uid ||
                       meUser().id || "");
    /* قراءةٌ واحدةٌ بدل اثنتين (٤٢٥): بوّابةُ الدخول قرأت هذا المستندَ
       نفسَه للتوّ، فكان يُقرأ مرّةً ثانيةً هنا (وثالثةً مع جولة الخادم).
       يُؤخذ ما قرأته البوّابةُ إن لم يمضِ عليه دقيقة، وإلّا قُرئ كما كان. */
    const _pf = (typeof window !== "undefined") ? window.__ZAT_PROFILE : null;
    if (_me && _pf && String(_pf.uid) === _me && _pf.d && (Date.now() - Number(_pf.t || 0)) < 60000) {
      DB.users = [Object.assign({ id: _me }, _pf.d)];
    } else if (_me) {
      try {
        const snap = await db.collection("users").doc(_me).get(opts);
        if (snap && snap.exists) {
          const d = snap.data() || {};
          DB.users = [Object.assign({ id: snap.id }, d)];
        }
      } catch (e) { /* مرفوضٌ أو غير موجود: تبقى فارغةً كما كانت */ }
    }
  }
}

/* (٧٦٢) قارئُ المجموعة لهذا الدور: readOne(c) يُرجع وعدَ { c, snap } — كلُّ دورٍ باستعلاماتٍ تمرّها قواعدُه.
   من loadAllData، بلا تغيير */
function loadReaders(db, opts, _r) {
  /* =====================================================================
     رسائلُ صاحب الجلسة وحدَها (٤٣٢)
     ---------------------------------------------------------------------
     القواعدُ لا تُجيز لغير الإدارة سردَ site_messages كلِّها — كان ذلك
     ثغرةً يقرأ بها الطالبُ رسائلَ غيره. فيُقرأ ما أُرسل إليه وما أرسله هو،
     باستعلامين تمرّهما القاعدة، ويُدمجان في شكل اللقطة نفسِه.
     ===================================================================== */
  /* (٧٥٣) مديرُ المنشأة يقرأ رسائلَه هو وحدَها (readMine) — السردُ الكامل لمدير النظام */
  const _mgrRead = !_r || _r === "admin" || _r === "owner";
  const _myMail = String(meUser().email || "").toLowerCase();
  const readMine = c => {
    if (!_myMail) return Promise.resolve({ c, snap: { forEach() {} } });
    const qs = ["toEmail", "fromEmail"].map(f => db.collection(c).where(f, "==", _myMail).get(opts));
    return Promise.all(qs).then(snaps => snapOfDocs(c, snaps));
  };
  /* =====================================================================
     الطالبُ ووليُّ أمره: سجلّاتُ أبنائه وحدَها (٤٤٤)
     ---------------------------------------------------------------------
     القواعدُ تقصر قراءتَهما في هذه المجموعات على ما يحمل studentId من
     أبنائهما (kidOwn في firestore.rules)، وفي students على سجلّاتهم بأعيانها.
     وقواعدُ Firestore لا تُصفّي: استعلامُ المجموعة كلِّها يُردّ كلُّه. فيُقرأ
     لكلّ ابنٍ استعلامُه (where studentId ==) ويُدمج في شكل اللقطة نفسِه.
     ===================================================================== */
  const _kid = _r === "student" || _r === "parent";
  const _kidIds = _kid ? [...new Set([meUser().studentId]
      .concat(meUser().studentIds || [])
      .filter(x => x != null && x !== "").map(String))] : [];
  const KID_COLLS = ["assignments", "attendance", "recitations", "mushafMarks", "plans",
                     "pointsLog", "exams", "storeOrders", "delays"];
  const readKid = c => {
    const qs = c === "students"
      ? _kidIds.map(id => db.collection(c).doc(id).get(opts).then(d => (d && d.exists ? [d] : []), () => []))
      : _kidIds.map(id => liveQ(c, db.collection(c).where("studentId", "==", id), c + "|kid|" + id, opts).then(sn => sn.docs));
    return Promise.all(qs).then(arrs => snapOfDocs(c, arrs));
  };
  /* =====================================================================
     المعلّمُ ومديرُ المسجد والمشرف: سجلّاتُ مسجدهم وحدَها (٤٤٧)
     ---------------------------------------------------------------------
     القواعدُ تقصر قراءتَهم في هذه المجموعات على ما يحمل mosqueId من
     مساجدهم (mqOwn في firestore.rules)، فيُقرأ لكلّ مسجدٍ استعلامُه.
     ومن لا مسجدَ في ملفّه يُقرأ له كما كان — والقاعدةُ تُبقيه كذلك.
     ===================================================================== */
  const _su = (STATE && STATE.user) || {};
  /* (S7) والداعمُ كذلك: القواعدُ تقصر قراءتَه على منشأته (donorMay) */
  const _mqIds = ["teacher", "mosqueManager", "supervisor", "donor"].indexOf(_r) > -1
    ? loadScopeIdsOf(_su, "mosque") : [];
  const MQ_COLLS = ["students", "teachers", "plans", "assignments", "attendance", "recitations",
                    "mushafMarks", "exams", "delays", "pointsLog", "storeOrders", "termEnroll"];
  const readMq = c => Promise.all(_mqIds.map(m =>
      liveQ(c, db.collection(c).where("mosqueId", "==", m), c + "|mq|" + m, opts).then(sn => sn.docs, e => {
        console.warn("تعذّرت قراءة المجموعة:", c, "مسجد", m, e && e.code); return []; })))
    .then(arrs => snapOfDocs(c, arrs));
  /* =====================================================================
     ومديرُ المجمّع: سجلّاتُ مجمّعه وحدَها (٤٥٢)
     ---------------------------------------------------------------------
     القواعدُ تقصر قراءتَه في هذه المجموعات على ما يحمل complexId من
     مجمّعاته (cxOwn في firestore.rules)، فيُقرأ لكلّ مجمّعٍ استعلامُه.
     ومن لا مجمّعَ في ملفّه يُقرأ له كما كان.
     ===================================================================== */
  const _cxIds = (_r === "complexManager" || _r === "donor")
    ? loadScopeIdsOf(_su, "complex") : [];
  const readCx = c => Promise.all(_cxIds.map(k =>
      liveQ(c, db.collection(c).where("complexId", "==", k), c + "|cx|" + k, opts).then(sn => sn.docs, e => {
        console.warn("تعذّرت قراءة المجموعة:", c, "مجمّع", k, e && e.code); return []; })))
    .then(arrs => snapOfDocs(c, arrs));
  /* ومن وُجِّه إليه اختبارٌ من مسجدٍ آخر يقرؤه باستعلامه (٤٥٧) */
  const _myUid = String(_su.uid || "");
  const withExaminer = (c, pr) => (c !== "exams" || !_myUid) ? pr : Promise.all([pr,
      db.collection("exams").where("examinerUids", "array-contains", _myUid).get(opts)
        .then(sn => sn.docs, e => { console.warn("تعذّرت قراءة اختبارات المشرف:", e && e.code); return []; })])
    .then(([r, extra]) => snapOfDocs(c, [r.snap, extra]));
  /* =====================================================================
     ومديرُ المنشأة: المسيّراتُ والقبولُ والصادرُ والتنبيهاتُ لمنشأته (٤٥٨)
     ---------------------------------------------------------------------
     القواعدُ تقصر قراءتَه فيها على ما يحمل منشأتَه (mgrOwn) — وهو ما تعرضه
     الشاشةُ له أصلاً (facilityFilter) — وفي التنبيهات ما وُجِّه إليه بعينه.
     فيُقرأ له بالاستعلامات نفسِها، ومن لا منشأةَ في ملفّه يُقرأ له كما كان.
     ===================================================================== */
  const MGR_COLLS = ["paySheets", "admissions", "msgOutbox", "notifications"];
  const _mgrMq = (_r === "mosqueManager" || _r === "supervisor") && _mqIds.length > 0;
  const _mgrCx = _r === "complexManager" && _cxIds.length > 0;
  const withToMe = (c, pr) => c !== "notifications" ? pr : Promise.all([pr].concat(
      [["toUid", _myUid], ["toId", _myUid], ["toEmail", _myMail]].filter(q => q[1]).map(q =>
        db.collection(c).where(q[0], "==", q[1]).get(opts)
          .then(sn => sn.docs, e => { console.warn("تعذّرت قراءة تنبيهاتي:", q[0], e && e.code); return []; }))))
    .then(all => snapOfDocs(c, [all[0].snap].concat(all.slice(1))));
  /* (S9) مديرُ المسجد والمشرف: حساباتُ مسجده وطلباتُ الانضمام إليه وحدَها — القواعدُ
     لا تُجيز له سردَ users كلِّها. يُقرأ لكلّ مسجدٍ استعلاماه ويُدمجان في شكل اللقطة */
  const readUsersMq = c => Promise.all([].concat(..._mqIds.map(m => ["mosqueId", "requestedMosqueId"].map(f =>
      db.collection(c).where(f, "==", m).get(opts).then(sn => sn.docs, e => {
        console.warn("تعذّرت قراءة الحسابات:", f, m, e && e.code); return []; }))),
      /* وطلباتُ الانضمام المعلّقة بلا مسجدٍ مختار: يسندها مديرُ المسجد إلى مسجده (٤٣٥) */
      [db.collection(c).where("selfSignup", "==", true).where("active", "==", false).get(opts).then(sn => sn.docs, e => {
        console.warn("تعذّرت قراءة طلبات الانضمام:", e && e.code); return []; })]))
    .then(arrs => snapOfDocs(c, arrs));
  const readOne = c => (c === "site_messages" && !_mgrRead ? readMine(c)
    : (c === "users" && _mgrMq) ? readUsersMq(c)
    : (_mgrMq && MGR_COLLS.indexOf(c) > -1) ? withToMe(c, readMq(c))
    : (_mgrCx && MGR_COLLS.indexOf(c) > -1) ? withToMe(c, readCx(c))
    : (_kid && (c === "students" || KID_COLLS.indexOf(c) > -1)) ? readKid(c)
    : (_mqIds.length && MQ_COLLS.indexOf(c) > -1) ? withExaminer(c, readMq(c))
    : (_cxIds.length && MQ_COLLS.indexOf(c) > -1) ? withExaminer(c, readCx(c))
    : liveQ(c, db.collection(c), c + "|all", opts)
    .then(snap => ({ c, snap }))).then(
    r => r,
    err => { console.warn("تعذّرت قراءة المجموعة:", c, err); return { c, snap: null }; }
  );
  return readOne;
}

/* =========================================================================
   تحميل سريع — الكاش المحلي أولاً ثم السيرفر في الخلفية
   -------------------------------------------------------------------------
   enablePersistence مفعّل في firebase-config.js، فتحفظ Firestore نسخة من
   المستندات في IndexedDB. القراءة بـ source:"cache" لا تلمس الشبكة إطلاقاً،
   فترسم الشاشة فوراً عند الريفريش، ثم نجلب من السيرفر ونعيد الرسم بهدوء.
   أول تحميل على الجهاز لا كاش له فيمضي إلى السيرفر مباشرة.

   onData(fromCache) تُستدعى مرتين في الحالة العادية: مرة بعد رسم الكاش،
   ومرة أخيرة بعد وصول بيانات السيرفر.
   ========================================================================= */
async function loadDataFast(onData) {
  let painted = false;

  try {
    await loadAllData("cache");
    /* (٧١٦) المخزنُ يُرسم إن كان كاملاً وحدَه: فيه من المجموعات غيرِ الفارغة ما كان في آخر
       تنزيلٍ من الخادم. والناقصُ كان يُرسم ثمّ يُستبدل بعد ثوانٍ — فتظهر الشاشةُ وتختفي */
    let _complete = false;
    try {
      const _u = String(meUser().uid || "");
      const _n = _u ? Number(localStorage.getItem("zat.srvN." + _u) || 0) : 0;
      const _has = COLLECTIONS.filter(c => Array.isArray(DB[c]) && DB[c].length).length;
      _complete = _n > 0 && _has >= _n;
    } catch (e) { _complete = false; }
    if (!dataIsEmpty() && _complete) {
      painted = true;
      if (typeof zatWaitEnd === "function") zatWaitEnd();
      if (onData) { try { onData(true); } catch (e) { console.warn(e); } }
    }
  } catch (err) {
    /* لا كاش على هذا الجهاز بعد — نمضي إلى السيرفر */
  }

  /* لا إعادةَ تنزيلٍ من الخادم خلال دقيقة (٤٢٥): صفحاتُ الإدارة ملفّاتٌ
     منفصلة، فكلُّ نقرةٍ في القائمة كانت تُنزّل المجموعاتِ كلَّها من الخادم
     من جديد. إن رُسمت الشاشةُ من المخزن المحلّيّ وكان آخرُ تنزيلٍ لهذا
     الحساب قبل أقلّ من دقيقة اكتُفي بالمخزن. وما يكتبه المستخدمُ نفسُه
     في المخزن أصلاً، وزرُّ «تحديث» يتجاوز هذا ويقرأ من الخادم دائماً. */
  let fresh = false;
  try {
    const _u = String(meUser().uid || "");
    const _t = _u ? Number(localStorage.getItem("zat.srvAt." + _u) || 0) : 0;
    const _age = Date.now() - _t;
    /* المخزنُ الناقص ليس طازجاً (٤٣٨): صفحةٌ بلا مخزنٍ دائم يكون فيها ما
       كُتب محلّياً وحده (إشعارٌ واحد مثلاً)، فيُحسب «مرسوماً» ويُترك الخادم
       فتبقى الشاشةُ فارغةً دقيقةً كاملة. فيُشترط أن يحوي من المجموعات غيرِ
       الفارغة ما حواه آخرُ تنزيلٍ من الخادم. */
    const _n = _u ? Number(localStorage.getItem("zat.srvN." + _u) || 0) : 0;
    const _has = COLLECTIONS.filter(c => Array.isArray(DB[c]) && DB[c].length).length;
    fresh = painted && _t > 0 && _age >= 0 && _age < 60000 && _n > 0 && _has >= _n;
  } catch (e) { fresh = false; }

  if (!fresh) {
    try {
      await loadAllData("server");
    } catch (err) {
      console.warn("Firestore load failed:", err);
      if (!painted) { FB_READY = false; FB_LOADED = true; }
    }
  }

  /* تطبيق الواجبات التي عَلِقت في طابور الاعتماد قبل إلغائه — وإلا بقيت
     معلَّقة إلى الأبد ولا يراها الطالب. */
  /* تُطبَّق في الذاكرة ولا تُكتب: الكتابةُ عند التحميل هي عينُ ما مُنع —
     كانت تكتب program و level و موضعَ الخطة لكلّ سجلٍّ عالقٍ مع كلّ فتحةٍ
     للموقع ولأيّ دور. والعرضُ صحيحٌ بالتطبيق في الذاكرة، والكتابةُ تلحق
     أوّلَ مرّةٍ يحفظ فيها مخوَّلٌ تلك الخطة. */
  try {
    const stuck = dbArr("plans").filter(x => x && x.pending);
    stuck.forEach(x => {
      const d = x.pending;
      ["current","hFromS","hFromA","hToS","hToA","hFaces","start","rFromS","rFromA",
       "rToS","rToA","rFaces","amount","unit","rAmount","rUnit","program","level","progress","note"]
        .forEach(k => { if (d[k] !== undefined) x[k] = d[k]; });
      x.pending = null;
      x.status = "نشطة";
    });
    if (stuck.length) console.log("طُبّق في الذاكرة " + stuck.length + " واجباً كان عالقاً في الاعتماد");
  } catch (e) { console.warn("stuck duties:", e); }

  /* «شيل كلمة فارق» — واللاحقةُ مكتوبةٌ في سجلّات قديمةٍ كثيرة.
     تُنزع عند العرض في الذاكرة فتختفي من الشاشات كلِّها بموضعٍ واحد،
     ولا تُكتب: تعديلٌ جماعيٌّ على بيانات الإنتاج ممنوع. وتستقرّ في
     السجلّ أوّلَ مرّةٍ يحفظه فيها مخوَّلٌ بنفسه. */
  try {
    let fixed = 0;
    dbArr("assignments").forEach(x => {
      if (!x || !x.kindName) return;
      const clean = String(x.kindName).replace(/\s*\(فارق\)\s*$/, "");
      if (clean !== x.kindName) { x.kindName = clean; fixed++; }
    });
    if (fixed) console.log("نُزعت لاحقةُ (فارق) من " + fixed + " واجباً في العرض");
  } catch (e) { console.warn("kindName (فارق):", e); }

  /* استدراك الحسابات القديمة: معلّمون في users بلا سجل في teachers.
     للإداريين وحدهم لأنهم من يملك صلاحية الكتابة. */
  try {
    const role = meUser().role;
    /* ومن يُقرأ له مسجدُه وحدَه لا يُزامِن (٤٤٧): لا يرى معلّمي المساجد الأخرى
       ولا طلابَها، فكانت المزامنةُ تحسب حساباتِهم «بلا سجلّ» فتُنشئ لهم سجلّاتٍ
       مكرّرة. تجري من جلسةٍ تقرأ المنشآتِ كلَّها: المدير والمالك ومدير المجمّع. */
    const _u0 = (STATE && STATE.user) || {};
    const mqScoped = (["mosqueManager", "supervisor"].indexOf(role) > -1 &&
      (_u0.mosqueId || (_u0.scopeIds || []).some(k => String(k).indexOf("mosque:") === 0) ||
       (_u0.mosqueIds || []).length)) ||
      /* ومديرُ المجمّع منذ ٤٥٢ يُقرأ له مجمّعُه وحدَه: لا يُزامِن للسبب نفسه */
      (role === "complexManager" &&
       (_u0.complexId || (_u0.scopeIds || []).some(k => String(k).indexOf("complex:") === 0) ||
        (_u0.complexIds || []).length));
    if ((role === "admin" || isMgrRole(role)) && !mqScoped) {
      /* تلقائيةٌ بالتعريف: تجري بلا طلبٍ من أحدٍ عقب كلّ تحميل، فتُحاط
         بـ linkAuto ليمنعها الحارسُ من مسّ أيّ ارتباط. */
      const n = linkAuto(syncAllTeachers);
      if (n) console.log("أُنشئ سجل معلم لـ " + n + " حساباً كان بلا سجل");
    }
  } catch (e) { console.warn("syncAllTeachers:", e); }

  /* فهرسُ المساجد العلنيُّ يُبنى من نفسه عقب كلّ تحميلٍ لمخوَّلٍ بالكتابة.
     كان يحتاج أمراً يُكتب في الطرفيّة مرّةً واحدة، فإن لم يُكتب بقيت
     خانةُ المسجد في صفحة التسجيل تقول «لا مساجد متاحة» وإن كان في
     النظام مساجد — وهو ما وقع. والكتابةُ لا تقع إلّا إن اختلف الفهرسُ
     عمّا في النظام، فلا كتابةَ مع كلّ فتحةٍ للموقع. */
  try {
    const role2 = meUser().role;
    if ((role2 === "admin" || isMgrRole(role2)) &&
        (Array.isArray(DB.mosques) ? DB.mosques.length : 0) > 0) {
      const db2 = FDB();
      if (db2) {
        const want = pubMosqueIndexBuild();
        const key  = JSON.stringify(want.items);
        db2.collection("publicIndex").doc("mosques").get().then(function (sn) {
          const got = (sn && sn.exists ? (sn.data() || {}) : {});
          const had = JSON.stringify(Array.isArray(got.items) ? got.items : null);
          if (had === key) return;                 /* الفهرسُ مطابقٌ — لا كتابة */
          return db2.collection("publicIndex").doc("mosques").set(want)
            .then(function () {
              console.log("حُدّث فهرسُ المساجد العلنيّ (" + want.items.length + " مسجداً)");
            });
        }).catch(function (e) { console.warn("pubMosqueIndex:", e && e.code); });
      }
    }
  } catch (e) { console.warn("pubMosqueIndex:", e); }

  if (typeof zatWaitEnd === "function") zatWaitEnd();
  if (onData) { try { onData(false); } catch (e) { console.warn(e); } }
  return painted;
}

const CLEAR_PHRASE = "احذف كل البيانات";
async function clearAllData() {
  /* الحارسُ في الدالّة لا في الزرّ وحدَه: الأزرارُ تُخفى والدوالُّ تُنادى */
  if (!isTopAdmin()) throw new Error("clearAllData: لمدير النظام وحدَه");
  const db = FDB();
  if (db) {
    for (const c of COLLECTIONS) {
      if (CLEAR_KEEP.indexOf(c) > -1) continue;   /* حسابات المستخدمين لا تُمسح */
      const snap = await db.collection(c).get();
      let batch = db.batch(), n = 0;
      for (const d of snap.docs) { batch.delete(d.ref); if (++n >= 400) { await batch.commit(); batch = db.batch(); n = 0; } }
      if (n) await batch.commit();
    }
  }
  COLLECTIONS.forEach(c => { if (CLEAR_KEEP.indexOf(c) === -1) DB[c] = []; });
  PLAN_EXTRA = {};
}

/* =========================================================================
   (٧١٩) «حذف جميع البيانات» من لوحة التحكم — ويبقى مديرُ النظام
   -------------------------------------------------------------------------
   طلبُ صاحب المشروع: زرٌّ في اللوحة يمسح البياناتِ التجريبيةَ كلَّها لتُدخَل
   الحقيقيةُ بعدها، دون أن يُمسّ مديرُ النظام. يختلف عن clearAllData في:
   • users: يُحذف كلُّ حسابٍ إلا المديرَ الداخل ومن دورُه admin/owner — وحسابُ
     الدخول معه عبر الدالّة السحابية deleteUserFully إن كانت منشورة.
   • pwVault و idIndex: تُحذف مستنداتُ المحذوفين وأرقامُ هويّات الطلاب.
   • publicIndex/mosques يُفرَّغ، فلا تعرض صفحةُ التسجيل مساجدَ محذوفة.
   • المعرّفاتُ من الخادم إن أمكنت قراءتُه، وإلا مما في الذاكرة: الحذفُ كتابةٌ
     لا قراءة، فيعمل ولو امتلأ حدُّ القراءة اليوميّ — ويُبلَّغ أنّه قد يكون ناقصاً.
   لا يُمسّ: settings (إعدادات النظام) · auditLog (القواعد تمنع حذفه: allow delete: if false). */
const WIPE_PHRASE = "احذف جميع البيانات";
const WIPE_SKIP = ["users", "auditLog"];
async function wipeAllExceptAdmin(onStep) {
  if (!isTopAdmin()) throw new Error("wipeAllExceptAdmin: لمدير النظام وحدَه");
  const db = FDB();
  if (!db) throw new Error("لا اتصال بقاعدة البيانات");
  const me = String(meUser().uid || "");
  if (!me) throw new Error("تعذّر تحديد حساب المدير الداخل");
  const step = s => { try { if (onStep) onStep(s); } catch (e) { softFail("step", e); } };
  const res = { deleted: {}, fromMemory: [], failed: [], usersDeleted: 0, usersKept: [], authDeleted: 0, authSkipped: 0, authNote: "" };

  /* معرّفاتُ المجموعة: الخادمُ أوّلاً، وإن رُفضت القراءةُ فما في الذاكرة */
  const idsOf = async c => {
    try { const s = await db.collection(c).get({ source: "server" }); return s.docs.map(d => d.id); }
    catch (e) { res.fromMemory.push(c); return (Array.isArray(DB[c]) ? DB[c] : []).map(x => x && x.id).filter(x => x != null).map(String); }
  };
  const delIds = async (c, ids) => {
    let n = 0;
    for (let i = 0; i < ids.length; i += 400) {
      const b = db.batch();
      ids.slice(i, i + 400).forEach(id => b.delete(db.collection(c).doc(String(id))));
      try { await b.commit(); n += Math.min(400, ids.length - i); }
      catch (e) { res.failed.push(c + ": " + (e.code || e.message)); break; }
    }
    return n;
  };

  /* ١) أرقامُ الهويّات قبل أن يُحذف الطلاب: idIndex لا يُسرد، فمفاتيحُه تُحسب من الهويّات */
  const idNos = dbArr("students").map(s => s && idIdxNorm(s.idNo)).filter(Boolean);

  /* ٢) المجموعات */
  const colls = COLLECTIONS.filter(c => WIPE_SKIP.indexOf(c) === -1);
  for (let k = 0; k < colls.length; k++) {
    const c = colls[k];
    step("حذف " + c + " (" + toArabicDigits(k + 1) + " من " + toArabicDigits(colls.length) + ")");
    const ids = await idsOf(c);
    res.deleted[c] = ids.length ? await delIds(c, ids) : 0;
  }

  /* ٣) فهرسُ الهويّات */
  if (idNos.length && window.crypto && crypto.subtle) {
    step("حذف فهرس الهويّات");
    const keys = await Promise.all([...new Set(idNos)].map(idIdxKey));
    res.deleted.idIndex = await delIds("idIndex", keys);
  }

  /* ٤) فهرسُ المساجد العامّ لصفحة التسجيل */
  try { await db.collection("publicIndex").doc("mosques").set({ id: "mosques", items: [], ts: Date.now() }); res.deleted.publicIndex = "فُرّغ"; }
  catch (e) { res.failed.push("publicIndex: " + (e.code || e.message)); }

  /* ٥) الحسابات: يبقى المديرُ الداخل وكلُّ admin/owner */
  step("حذف الحسابات");
  let users = [];
  try { const s = await db.collection("users").get({ source: "server" }); users = s.docs.map(d => Object.assign({ id: d.id }, d.data())); }
  catch (e) { res.fromMemory.push("users"); users = dbArr("users").slice(); }
  const keep = u => String(u.id) === me || ["admin", "owner"].indexOf(String(u.role || "")) > -1;
  users.filter(keep).forEach(u => res.usersKept.push((u.name || u.email || u.id) + " (" + (u.role || "") + ")"));
  const gone = users.filter(u => !keep(u)).map(u => String(u.id)).filter(id => id && id !== me);
  let fnOk = true;
  for (const uid of gone) {
    if (fnOk) {
      try { await spCallFn("deleteUserFully", { uid: uid }); res.authDeleted++; continue; }
      catch (e) { fnOk = false; res.authNote = (e && e.message) || "تعذّر استدعاء الدالّة"; }
    }
    res.authSkipped++;
  }
  /* ملفّاتُ من لم تحذفه الدالّة، وخزنةُ كلمات مرور الجميع — بالمعرّف، لا سردَ لها */
  res.usersDeleted = await delIds("users", gone);
  res.deleted.pwVault = await delIds("pwVault", gone);

  /* ٦) الذاكرةُ والمخزنُ المحلّيّ: لا يُرسم بعد الآن ما حُذف */
  colls.forEach(c => { DB[c] = []; });
  DB.users = dbArr("users").filter(keep);
  PLAN_EXTRA = {};
  try { localStorage.removeItem("zat.srvN." + me); localStorage.removeItem("zat.srvAt." + me); } catch (e) { softFail("wipeAllExceptAdmin", e); }
  res.total = Object.values(res.deleted).filter(v => typeof v === "number").reduce((a, b) => a + b, 0) + res.usersDeleted;
  return res;
}

/* فشل الحفظ كان صامتاً (console.warn فقط) فيرى المستخدم «تم الحفظ» ولو لم يُحفظ. */
/* =========================================================================
   سببُ الرفض بعينه
   -------------------------------------------------------------------------
   «راجع الإدارة» لا تقول شيئاً لمن هو الإدارة. تُقارَن هنا صلاحيةُ الحساب
   ونطاقُه بالسجلّ المرفوض — بالقواعد نفسِها التي في firestore.rules — فيُقال
   السببُ وما العمل. وإن بدا كلُّ شيءٍ سليماً في المتصفّح فالرفضُ من الخادم،
   وأرجحُ أسبابه أنّ القواعد لم تُنشر بعد.
   ========================================================================= */
function denyReason(coll, u, rec) {
  const role = String((u && u.role) || "");
  if (!role) return "حسابُك بلا دورٍ معرَّف في سجلّ المستخدمين";
  if (u.active === false) return "حسابُك موقوف";
  const may = role === "admin" || role === "owner" ||
              (isMgrRole(role));
  if (!may) return "دورُك «" + role + "» لا يملك حفظَ هذا السجلّ";

  /* النطاق: حسابٌ بلا نطاقٍ يكتب في كلّ شيء، وسجلٌّ بلا منشأةٍ لا يُحجب */
  const ids = [];
  ["mosqueId", "complexId"].forEach(k => { if (u[k]) ids.push(String(u[k])); });
  ["mosqueIds", "complexIds"].forEach(k => {
    if (Array.isArray(u[k])) u[k].forEach(x => ids.push(String(x)));
  });
  if (!ids.length) return "";
  const rm = String((rec && rec.mosqueId) || "");
  const rc = String((rec && rec.complexId) || "");
  if (!rm && !rc) return "";
  if (ids.indexOf(rm) > -1 || ids.indexOf(rc) > -1) return "";

  const nm = n => {
    if (!n) return "";
    const f = ((cur("mosques") || []).concat(cur("complexes") || []))
      .find(x => String(x.id) === String(n));
    return f ? f.name : n;
  };
  return "السجلُّ خارج نطاقك — منشأتُه «" + (nm(rm) || nm(rc)) +
         "» ليست ضمن ما أُسند إلى حسابك";
}

/* =========================================================================
   نطاقٌ عالق في حساب المدير — إصلاحُه
   -------------------------------------------------------------------------
   المتصفّحُ والخادمُ كانا يختلفان في معنى «حسابٌ بلا نطاق»:
     • app.js: المالكُ والمديرُ بلا نطاقٍ ما لم يُسنَد إليهما scopeIds قصداً،
       فحقلا mosqueId/complexId المفردان أثرُ مزامنةٍ لا اختيار — فيريان
       كلَّ الطلاب.
     • firestore.rules: أيُّ قيمةٍ في الحقلين المفردين تحصر الحساب، فيُرفض
       حفظُ كلِّ سجلٍّ خارجها.
   فيرى المديرُ الطالبَ ويفتحه ويحرّره، ثمّ يُردّ عند الحفظ.

   العلاجُ محوُ الحقلين العالقين من سجلّه هو — ولا يُمنح بذلك شيءٌ جديد:
   المتصفّحُ يعامله أصلاً معاملةَ غير المحصور. ومشروطٌ بألّا يكون له
   scopeIds، فالحصرُ المقصودُ لا يُمَسّ، وبأن يكون دورُه admin أو owner.
   ========================================================================= */
let SCOPE_FIX_TRIED = false;

/* =========================================================================
   إصلاحُ نطاق الحسابات القائمة — مرّةً واحدة
   -------------------------------------------------------------------------
   الحساباتُ المحفوظةُ قبل هذا التصحيح تحمل scopeIds بلا القائمتين
   الجمعيّتين، فيرى صاحبُها منشآتِه كلَّها ولا يكتب إلا في الأولى. تُشتقّ
   القائمتان من scopeIds نفسِه ويُعاد حفظُ ما نقص. لا يُغيَّر إسنادٌ ولا
   يُمنح نطاقٌ جديد. للمالك والمدير وحدَهما — فهما من يملك الكتابة في users.
   يُنادى من الكونسول: fixAllScopes()
   ========================================================================= */
window.fixAllScopes = function () {
  const me = (STATE && STATE.user) || {};
  const role = String(me.role || "");
  if (role !== "admin" && role !== "owner") {
    showToast("هذا الإصلاح لمدير النظام وحده", "warn"); return 0;
  }
  /* (٦٠٤) «صُحّح» بعد قبول الخادم — وما رُفض يعود كما كان */
  const items = [];
  dbArr("users").forEach(u => {
    if (!u || !Array.isArray(u.scopeIds) || !u.scopeIds.length) return;
    const mq = u.scopeIds.filter(k => String(k).indexOf("mosque:")  === 0).map(k => String(k).split(":")[1]);
    const cx = u.scopeIds.filter(k => String(k).indexOf("complex:") === 0).map(k => String(k).split(":")[1]);
    const same = a => Array.isArray(a) ? a.map(String).slice().sort().join(",") : null;
    if (same(u.mosqueIds) === mq.slice().sort().join(",") &&
        same(u.complexIds) === cx.slice().sort().join(",")) return;
    const snap = JSON.parse(JSON.stringify(u));
    u.mosqueIds = mq; u.complexIds = cx;
    items.push([u, () => recRestore(u, snap)]);
  });
  return saveManyOrUndo("users", items).then(res => {
    const n = res.ok;
    if (res.bad) return n;
    showToast(n ? ("صُحّح نطاقُ " + toArabicDigits(n) + " حساباً — اطلب منهم إعادة تحميل الصفحة")
                : "لا حساب يحتاج تصحيحاً", n ? "success" : "info");
    return n;
  });
};

window.fixMyScope = function () {
  const u = (STATE && STATE.user) || {};
  const role = String(u.role || "");
  if (role !== "admin" && role !== "owner") return false;
  if (Array.isArray(u.scopeIds) && u.scopeIds.length) return false;   /* حصرٌ مقصود */

  const rec = dbArr("users")
    .find(x => String(x.uid || x.id) === String(u.uid || u.id));
  if (!rec) return false;
  if (!rec.mosqueId && !rec.complexId) return false;

  rec.mosqueId = ""; rec.complexId = "";
  u.mosqueId = ""; u.complexId = "";
  persistSet("users", rec);
  return true;
};

/* =========================================================================
   رفضُ الكتابات الجانبية — لا يُبتلع صامتاً (٤٣٢)
   -------------------------------------------------------------------------
   سجلُّ العمليات وفهرسُ المساجد العلنيّ وتعليمُ «مقروء» تُكتب مباشرةً لا عبر
   persistSet، وكان رفضُها يُبتلع بلا أثر: يظنّ المديرُ أنّ صفحةَ التسجيل
   حُدّثت أو أنّ العمليةَ وُثّقت ولم يحدث شيء. فيُسجَّل السببُ في الكونسول
   دائماً، ويُبلَّغ المستخدمُ مرّةً واحدةً في الجلسة لكلّ نوع — لا عند كلّ
   كتابة — لأنّ هذه الكتابات تتكرّر بلا طلبٍ منه.
   ========================================================================= */
const SIDE_FAIL_SEEN = {};
const SIDE_FAIL_MSG = {
  auditLog:    "لم يُوثَّق آخرُ تعديلٍ في سجلّ العمليات — رفضه الخادم",
  publicIndex: "لم تُحدَّث قائمةُ المساجد في صفحة التسجيل — رفضها الخادم",
  read:        "تعذّر تعليمُ الرسالة مقروءةً على الخادم — ستظهر غيرَ مقروءةٍ في جهازٍ آخر"
};
function sideFail(kind, err) {
  const code = (err && err.code) || String(err || "");
  console.warn("[" + kind + "] رُفضت الكتابة:", code, err);
  if (SIDE_FAIL_SEEN[kind]) return false;
  SIDE_FAIL_SEEN[kind] = 1;
  const off = code === "unavailable" || (!isOnline());
  try {
    showToast((SIDE_FAIL_MSG[kind] || "تعذّرت كتابةٌ جانبية") +
              (off ? " (لا اتصال)" : code ? " [" + code + "]" : ""), "warn");
  } catch (e) { softFail("sideFail", e); }
  return false;
}
window.sideFail = sideFail;

function persistFail(where, coll, err, rec) {
  console.warn(where, coll, err);
  const denied = err && (err.code === "permission-denied" || err.code === "unauthenticated");

  /* كتابة في مجموعة إدارية من حساب غير إداري: لا تعني خطأً من المستخدم،
     ولا فائدة من إزعاجه برسالة عن شيء لم يطلبه. */
  const role = meUser().role || "";
  const adminColl = ["users", "userRequests", "dutyTypes", "certTemplates",
                     "examSupervisors", "examCommittees", "examRouting", "rewardRules"];
  if (denied && role && role !== "admin" && !isMgrRole(role)
      && adminColl.indexOf(coll) > -1) return;
  /* الرفض يُشخَّص لا يُعمَّم: «راجع الإدارة» لا تُعين المدير نفسه حين
     يُرفض. فيُقال أيّ سجلٍّ رُفض، ولمَ يُرجَّح، وما العمل. */
  if (denied) {
    const u = (STATE && STATE.user) || {};

    /* التفصيلُ التقنيّ في الكونسول لا في وجه المستخدم: أسماءُ المجموعات
       ومعرّفاتُ المجمّعات لا تعني له شيئاً، وإنما تعني من يصلح الخلل. */
    console.warn("رُفضت الكتابة:", {
      المجموعة: coll,
      الدور: u.role || "—",
      المجمّع: String(u.complexId || "—"),
      المسجد: String(u.mosqueId || "—"),
      الحلّ: "امسح complexId/mosqueId من مستندك في users، أو انشر القواعد " +
             "بأمر firebase deploy --only firestore:rules"
    });

    /* نطاقٌ عالقٌ في حساب المدير: يُصلَح مرّةً ثمّ يُطلَب إعادةُ الحفظ */
    if (!SCOPE_FIX_TRIED && coll !== "users") {
      SCOPE_FIX_TRIED = true;
      let fixed = false;
      try { fixed = window.fixMyScope(); } catch (e) { fixed = false; }
      if (fixed) {
        showToast("كان في حسابك حصرٌ بمنشأةٍ من أثر مزامنةٍ قديمة — أُزيل الآن. " +
                  "اضغط «حفظ التعديلات» مرّةً أخرى.", "warn");
        return;
      }
    }

    const why = denyReason(coll, u, rec);
    showToast(why
      ? "تعذّر الحفظ — " + why
      : "تعذّر الحفظ — الخادم رفض الكتابة رغم أنّ صلاحيتك تبدو سليمة. " +
        "أرجحُ سببٍ أنّ قواعد Firestore لم تُنشر: نفّذ " +
        "firebase deploy --only firestore:rules",
      "warn");
    return;
  }

  const msg = denied
    ? "لا تملك صلاحية حفظ هذا التغيير — راجع الإدارة"
    : "تعذّر الحفظ في قاعدة البيانات — تحقّق من الاتصال ثم أعِد المحاولة";
  showToast(msg, "warn");
}

/* =========================================================================
   العمل بلا إنترنت
   -------------------------------------------------------------------------
   المواصفات تسأل صراحةً: «ماذا يحدث عند انقطاع الإنترنت أو عدم وجوده؟»
   والإجابة قبل هذا كانت: يضيع العمل. persistSet تكتب في السحابة مباشرةً،
   فإن انقطع الاتصال فشلت الكتابة بصمت — معلّمٌ في مسجدٍ بلا شبكة يحضّر
   عشرين طالباً ويسمّع، ثم يجد سجلّه فارغاً.

   الحلّ: طابورٌ محليّ. ما يُكتب حين الانقطاع يُحفظ في المتصفح ويُرفَع حين
   يعود الاتصال — بترتيبه، ومع إعادة محاولةٍ لما فشل.

   والبيانات تبقى مقروءة لأن Firestore يخزّن نسخةً محليةً أصلاً؛ الناقص
   كان الكتابة لا القراءة.
   ========================================================================= */

/* =========================================================================
   تسجيل عامل الخدمة
   -------------------------------------------------------------------------
   بدونه لا تُفتح الصفحة أصلاً دون شبكة، ولو كانت البيانات محفوظة كلّها:
   المتصفح يطلب app.js من الشبكة فلا يجده فلا يعمل شيء.

   ويحتاج اتصالاً آمناً (https) — وهو متحقّق على Firebase Hosting. وفي
   التطوير المحلي لا يُسجَّل، فلا يعترض تحديثات الملفات.
   ========================================================================= */
(function registerSW() {
  if (typeof navigator === "undefined" || !navigator.serviceWorker) return;

  const host = location.hostname;
  const secure = location.protocol === "https:" || host === "localhost" || host === "127.0.0.1";
  if (!secure) return;

  /* المسار من الجذر: صفحات admin/ في مجلّدٍ فرعيّ فلا يصلح النسبيّ */
  const base = location.pathname.indexOf("/admin/") > -1 ? "../" : "./";

  window.addEventListener("load", function () {
    navigator.serviceWorker.register(base + "sw.js")
      .then(function (reg) {
        /* عاملٌ منتظرٌ من نشرةٍ سابقة: `updatefound` لا يُطلق له — فقد وقع
           قبل فتح الصفحة. والتطبيقُ المثبَّت يبقى على عاملٍ منتظرٍ أياماً
           فلا يُعرض لصاحبه شريط. فيُفتَّش عليه حالاً لا بالحدث وحده. */
        if (!reg) return;   /* التسجيلُ قد يعود بلا عامل (متصفّحٌ يحجبه) */
        if (reg.waiting && navigator.serviceWorker.controller) swUpdateBar(reg);

        /* نسخةٌ جديدة تنتظر: تُعرض دعوةٌ للتحديث بدل فرضه على عملٍ جارٍ */
        reg.addEventListener("updatefound", function () {
          const sw = reg.installing;
          if (!sw) return;
          sw.addEventListener("statechange", function () {
            if (sw.state === "installed" && navigator.serviceWorker.controller) {
              swUpdateBar(reg);
            }
          });
        });
      })
      .catch(function (e) { console.warn("تعذّر تسجيل عامل الخدمة:", e); });

    /* =====================================================================
       تبديلُ عامل الخدمة كان يُعيد التحميل من تلقائه
       ---------------------------------------------------------------------
       والحارسُ (reloaded) لا ينفع: يُصفَّر مع كلّ تحميلٍ جديد. فإن تبدّل
       العاملُ ثانيةً بعد الإعادة أعادها، ودارت الصفحةُ بلا توقّف — يفقد
       المستخدمُ ما كتبه في كلّ دورة.

       يُعرض شريطُ التحديث بدلاً منها: المستخدمُ يُحدّث متى فرغ.
       ===================================================================== */
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      try {
        swUpdateBar();
      } catch (e) { softFail("data-boot:1024", e); }
    });
  });
})();

function swUpdateBar(reg) {
  if (document.getElementById("swBar")) return;

  const el = document.createElement("div");
  el.id = "swBar";
  el.className = "sw-bar";
  el.innerHTML =
    '<span>تحديثٌ جديد للنظام جاهز</span>' +
    '<button type="button" id="swGo">تحديث الآن</button>' +
    '<button type="button" id="swLater">لاحقاً</button>';
  document.body.appendChild(el);

  document.getElementById("swGo").onclick = function () {
    if (reg && reg.waiting) reg.waiting.postMessage("skipWaiting");
    el.remove();
    /* كان يكتفي بالتبديل فتبقى الصفحةُ على الكود القديم حتى يُعيدها صاحبُها */
    if (typeof window.mirathHardUpdate === "function") window.mirathHardUpdate();
    else location.reload();
  };
  document.getElementById("swLater").onclick = function () { el.remove(); };
}

const OFFQ_KEY = "mirath_offq";
let OFFQ_BUSY = false;

/* =========================================================================
   الطابورُ لصاحبه (٤٣٠)
   -------------------------------------------------------------------------
   كان الطابورُ واحداً للجهاز كلّه ولا يُمسح عند الخروج: فإن كتب معلّمٌ بلا
   اتصالٍ ثمّ خرج ودخل غيرُه على الجهاز نفسِه، رُفعت تغييراتُ الأوّل بحساب
   الثاني وصلاحياته. فصار كلُّ قيدٍ يحمل uid كاتبِه، ولا يُرفع ولا يُعَدّ
   إلّا لصاحبه — ويبقى قيدُ غيره محفوظاً حتى يعود.
   والقيدُ القديم بلا uid (من قبل هذا الإصدار) يتبنّاه أوّلُ من يرفع.

   وكان الحدُّ ٥٠٠ يُسقط الأقدمَ بصمت؛ فرُفع، ويُنبَّه المستخدمُ إن بلغه.
   ========================================================================= */
const OFFQ_MAX = 2000;
const OFFQ_REJ_KEY = "mirath_offq_rejected";

function offqUid() {
  try {
    const a = typeof firebase !== "undefined" && firebase.auth ? firebase.auth().currentUser : null;
    if (a && a.uid) return String(a.uid);
  } catch (e) { softFail("offqUid", e); }
  const u = (typeof STATE !== "undefined" && STATE && STATE.user) || {};
  return String(u.uid || "");
}

function offqRead() {
  try {
    const l = JSON.parse(localStorage.getItem(OFFQ_KEY) || "[]");
    return Array.isArray(l) ? l : [];
  }
  catch (e) { return []; }
}

/* قيودُ صاحب الجلسة — ومعها القديمُ بلا uid */
function offqIsMine(x, uid) {
  return !!x && (!x.uid || String(x.uid) === String(uid || ""));
}

let OFFQ_FULL_WARNED = false;
function offqWrite(list) {
  let l = list;
  if (l.length > OFFQ_MAX) {
    l = l.slice(-OFFQ_MAX);
    if (!OFFQ_FULL_WARNED) {
      OFFQ_FULL_WARNED = true;
      try { showToast("الطابورُ المحليّ بلغ حدَّه — صِل بالإنترنت ليُرفع ما حُفظ قبل أن يضيع الأقدم", "warn"); } catch (e) { softFail("offqWrite", e); }
    }
  }
  try { localStorage.setItem(OFFQ_KEY, JSON.stringify(l)); return true; }
  catch (e) {
    /* امتلأ التخزين: لا يُخفى — فالمستخدمُ يظنّ عمله محفوظاً */
    try { showToast("تعذّر حفظ التغيير على الجهاز — المساحةُ ممتلئة. صِل بالإنترنت ثمّ أعد الحفظ", "warn"); } catch (e2) { softFail("offqWrite", e2); }
    return false;
  }
}

function offqCount() {
  const uid = offqUid();
  return offqRead().filter(x => offqIsMine(x, uid)).length;
}

/* ما رفضه الخادمُ رفضاً دائماً يُحفظ للاطّلاع لا لإعادة المحاولة */
function offqReject(items) {
  if (!items.length) return;
  try {
    const old = JSON.parse(localStorage.getItem(OFFQ_REJ_KEY) || "[]");
    const l = (Array.isArray(old) ? old : []).concat(items.map(x => ({
      coll: x.coll, id: x.id, op: x.op, uid: x.uid || "", ts: x.ts, at: Date.now(), code: x._code || ""
    })));
    localStorage.setItem(OFFQ_REJ_KEY, JSON.stringify(l.slice(-100)));
  } catch (e) { softFail("offqReject", e); }
}
window.offqRejected = function () {
  try { return JSON.parse(localStorage.getItem(OFFQ_REJ_KEY) || "[]"); } catch (e) { return []; }
};

/* هل نحن متصلون؟ navigator.onLine يكذب أحياناً، فيُعتمد مع نتيجة الكتابة */
function isOnline() {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

/* يُنادى حين تفشل كتابة أو ينقطع الاتصال */
function offqPush(op, coll, obj) {
  const list = offqRead();
  const uid = offqUid();

  /* آخر عمليةٍ على المستند نفسه تكفي: الحالة الأخيرة هي المرادة —
     لكاتبها نفسِه، فلا يمحو قيدُ مستخدمٍ قيدَ غيره */
  const id = String((obj && obj.id) || obj || "");
  const i = list.findIndex(x => x.coll === coll && String(x.id) === id && offqIsMine(x, uid));
  /* قيدٌ سابقٌ معلَّقٌ للمستند نفسِه يُدمج فيه الجديد لا يُستبدل به: حفظُ
     حقلٍ واحد (persistPatch) لا يمحو تعديلاً كاملاً لم يُرفع بعد (٤٣٠) */
  const prevSet = i > -1 && list[i].op === "set" && op === "set" ? list[i].data : null;
  let rec = { op, coll, id, data: op === "set" ? (prevSet ? Object.assign({}, prevSet, obj) : obj) : null,
                ts: Date.now(), uid };
  /* (٧٥١) قيدُ «patch»: الحقولُ التي تغيّرت وحدَها، ومع كلٍّ قيمتُه على الخادم حين عُدّل
     (base) — ليُعرف عند الرفع هل غيّره غيرُك أثناء الانقطاع. قيدان للمستند نفسِه يُدمجان:
     الأحدثُ قيمةً، والأقدمُ أساساً. وقيدٌ كاملٌ سابقٌ (set) يُدمج فيه الفرقُ كما كان */
  if (op === "patch") {
    const prev = i > -1 ? list[i] : null;
    const d = (obj && obj.data) || {}, bs = (obj && obj.base) || {};
    if (prev && prev.op === "patch")
      rec = { op, coll, id, data: Object.assign({}, prev.data, d), base: Object.assign({}, bs, prev.base), ts: Date.now(), uid };
    else if (prev && prev.op === "set" && prev.data)
      rec = { op: "set", coll, id, data: Object.assign({}, prev.data, d), ts: Date.now(), uid };
    else rec = { op, coll, id, data: d, base: bs, ts: Date.now(), uid };
  }

  if (i > -1) list[i] = rec; else list.push(rec);
  offqWrite(list);

  try { offqBadge(); } catch (e) { softFail("offqPush", e); }
  return true;
}

/* الرفع — بالترتيب، وما فشل يبقى للمحاولة التالية */
window.offqFlush = function () {
  if (OFFQ_BUSY) return Promise.resolve(0);
  const list = offqRead();
  if (!list.length) return Promise.resolve(0);

  const db = FDB();
  if (!db || !isOnline()) return Promise.resolve(0);

  const uid = offqUid();
  if (!uid) return Promise.resolve(0);          /* لا يُرفع شيءٌ قبل معرفة صاحب الجلسة */
  const mine = list.filter(x => offqIsMine(x, uid));
  if (!mine.length) return Promise.resolve(0);

  OFFQ_BUSY = true;
  const left = [];
  const rejected = [];
  const conflicts = [];   /* (٧٥١) حقولٌ غيّرها غيرُك أثناء الانقطاع — بقيت قيمتُه */
  let done = 0;

  /* الرفضُ الدائم لا يُعاد أبداً: كان يبقى في الطابور يُحاوَل بلا نهاية */
  const PERMANENT = ["permission-denied", "invalid-argument", "failed-precondition", "not-found"];

  const step = i => {
    if (i >= mine.length) {
      /* يُعاد بناءُ الطابور من الحالة الراهنة: ما أُضيف أثناء الرفع لا يضيع،
         وقيودُ المستخدمين الآخرين تبقى كما هي */
      const handled = mine.filter(x => left.indexOf(x) === -1);
      const same = (a, b) => a.coll === b.coll && String(a.id) === String(b.id) && a.ts === b.ts;
      const now = offqRead()
        .filter(x => !(offqIsMine(x, uid) && handled.some(h => same(h, x))))
        .map(x => (!x.uid ? Object.assign({}, x, { uid }) : x));
      offqWrite(now);
      offqReject(rejected);
      offqReject(conflicts);
      if (conflicts.length) {
        showToast("أثناء انقطاعك عدّل غيرُك " + toArabicDigits(conflicts.length) +
                  " سجلّاً في الحقول نفسِها — أُبقيت قيمتُه الأحدث، وما سواها رُفع", "warn");
      }
      OFFQ_BUSY = false;
      try { offqBadge(); } catch (e) { softFail("step", e); }
      if (done) {
        showToast("رُفع " + toArabicDigits(done) + " تغييراً كان معلَّقاً", "success");
        mount();
      }
      if (rejected.length) {
        showToast("رفض الخادمُ " + toArabicDigits(rejected.length) +
                  " تغييراً محفوظاً على الجهاز (صلاحيةٌ أو بياناتٌ غير مقبولة) — أُزيلت من الطابور", "warn");
      }
      return Promise.resolve(done);
    }

    const x = mine[i];
    const ref = db.collection(x.coll).doc(String(x.id));
    /* الدمجُ لا الاستبدال: النسخةُ المحفوظةُ قديمة، والاستبدالُ بها يمحو ما
       أضافه غيرُك إلى المستند في أثناء الانقطاع من حقولٍ لم تلمسها. */
    let body = x.data;
    if (body && body.__patch) { body = Object.assign({}, body); delete body.__patch; delete body.id; }
    /* (٧٥١) الحذفُ المحفوظ {__del:1} يُرفع حذفاً حقيقياً (FieldValue.delete) */
    const _FV = typeof firebase !== "undefined" && firebase.firestore && firebase.firestore.FieldValue;
    const _isDel = v => !!v && typeof v === "object" && v.__del === 1 && Object.keys(v).length === 1;
    const _isAbs = v => v === undefined || (!!v && typeof v === "object" && v.__abs === 1 && Object.keys(v).length === 1);
    const _val = v => (_isDel(v) || _isAbs(v)) ? undefined : v;
    const _fv = o => { const r = {}; Object.keys(o || {}).forEach(k => { r[k] = _isDel(o[k]) && _FV ? _FV.delete() : o[k]; }); return r; };
    let p;
    if (x.op === "delete") p = ref.delete();
    else if (x.op === "patch") {
      /* يُقرأ المستندُ الآن: الحقلُ الذي بقي على الخادم كما كان حين عُدّل يُكتب؛ والذي غيّره
         غيرُك أثناء الانقطاع تبقى قيمتُه ويُبلَّغ بها (تعارض). والمحذوفُ من الخادم لا يُحيا */
      p = ref.get().then(sn => {
        if (!sn || !sn.exists) { const e = new Error("not-found"); e.code = "not-found"; throw e; }
        const srv = sn.data() || {}, up = {}, lost = [];
        Object.keys(x.data || {}).forEach(k => {
          const mine = x.data[k], was = (x.base || {})[k], now = srv[k];
          if (persistEq(_val(now), _val(was))) up[k] = mine;
          else if (!persistEq(_val(now), _val(mine))) lost.push(k);
        });
        if (lost.length) conflicts.push({ coll: x.coll, id: x.id, op: "patch", uid: x.uid, ts: x.ts, _code: "conflict:" + lost.join(",") });
        return Object.keys(up).length ? ref.update(_fv(up)) : null;
      });
    }
    else p = ref.set(_fv(body), { merge: true });

    return p.then(() => { done++; })
            .catch(err => {
              const code = String((err && err.code) || "").replace(/^firestore\//, "");
              if (PERMANENT.indexOf(code) > -1) { x._code = code; rejected.push(x); }
              else left.push(x);              /* انقطاعٌ أو مهلة: يبقى للمحاولة التالية */
            })
            .then(() => step(i + 1));
  };

  return step(0);
};

/* =========================================================================
   طابور الرفع — في الجرس لا على الشاشة
   -------------------------------------------------------------------------
   كانت شارةٌ عائمةٌ أسفل الشاشة تقول «٢٤ تغيير بانتظار الرفع»، تغطّي ما
   تحتها وتلازم كلَّ شاشة.

   صارت تنبيهاً في الجرس: يُعرف بالنظر إليه، ويُرفع بالضغط عليه. ولا يُنسى
   لأنه يبقى ما بقي الطابور — بخلاف رسالةٍ عابرة.
   ========================================================================= */
function offqBadge() {
  /* الشارةُ القديمة تُنزع إن كانت من جلسةٍ سابقة */
  const old = document.getElementById("offqBadge");
  if (old) old.remove();

  const n = offqCount();

  if (!n) {
    /* فرغ الطابور: يُمحى تنبيهُه فلا يبقى خبرٌ مضى */
    try {
      if (Array.isArray(DB.notifications)) {
        const i = DB.notifications.findIndex(x => x && x.key === "offq");
        if (i > -1) {
          /* تنبيهُ الطابور في الذاكرة وحدَها — لم يُكتب على الخادم قطّ، فلا يُحذف
             منه (٤٤١): كان حذفُه يُرسَل فيردّه الخادمُ للطالب ويُسجَّل حذفاً */
          DB.notifications.splice(i, 1);
        }
      }
    } catch (e) { softFail("offqBadge", e); }
    return;
  }

  /* تنبيهٌ واحدٌ يُحدَّث لا تنبيهٌ لكلّ تغيير */
  try {
    if (!Array.isArray(DB.notifications)) DB.notifications = [];
    const on = isOnline();
    const u = (STATE && STATE.user) || {};

    const text = on
      ? toArabicDigits(n) + " تغييراً محفوظاً محلياً — اضغط لرفعها الآن"
      : toArabicDigits(n) + " تغييراً محفوظاً محلياً — تُرفع تلقائياً عند عودة الاتصال";

    const found = DB.notifications.find(x => x && x.key === "offq");
    if (found) {
      found.text = text; found.ts = Date.now(); found.read = false;
    } else {
      DB.notifications.push({
        id: "offq" + Date.now(),
        key: "offq",
        toUid: String(u.uid || u.id || ""),
        title: "تغييراتٌ لم تُرفع بعد",
        text, type: "warn", label: "المزامنة",
        action: "offq",              /* الضغطُ يرفعها */
        ts: Date.now(), read: false
      });
    }

    updateNotifBadge();
  } catch (e) { softFail("offqBadge", e); }
}

/* المراقبة: عودة الاتصال ترفع الطابور، وكل رسمٍ يحدّث الشارة */
(function offqWatch() {
  if (typeof window === "undefined") return;

  window.addEventListener("online", function () {
    showToast("عاد الاتصال — يُرفع ما حُفظ محلياً", "info");
    setTimeout(function () { window.offqFlush(); }, 800);
  });

  window.addEventListener("offline", function () {
    showToast("انقطع الاتصال — يُحفظ عملك محلياً ويُرفع عند عودته", "warn");
    try { offqBadge(); } catch (e) { softFail("data-boot:1333", e); }
  });

  /* محاولةٌ دوريةٌ: قد يعود الاتصال دون أن يُطلق الحدث */
  setInterval(function () {
    if (offqCount() && isOnline()) window.offqFlush();
  }, 45000);
})();

/* =========================================================================
   حرمة الدورة المؤرشفة
   -------------------------------------------------------------------------
   المواصفات: «الدورات المؤرشفة: دورات مغلقة للقراءة فقط. لا يمكن التعديل
   عليها، ولكن تستطيع الإدارة الرجوع إليها لطباعة شهادة قديمة أو مراجعة
   حضور طالب سابقاً».

   وكانت الأرشفة وسماً يُعرض ولا يحرس: من فتح سجلاً قديماً عدّله، وشهادةٌ
   طُبعت من دورةٍ مؤرشفة قد تخالف ما فيها اليوم. فالسجل الذي يُعدَّل بعد
   إغلاقه ليس سجلّاً.

   المنع هنا في نقطة الحفظ نفسها — لا في الأزرار — لأن الأزرار تُخفى
   والدوال تُنادى.
   ========================================================================= */

/* المجموعات التي تخصّ دورةً بعينها. غيرها (المستخدمون، الإعدادات،
   المساجد) مستمرٌّ عبر الدورات فلا يُحرس بها. */
const TERM_BOUND = [
  "attendance", "recitations", "assignments", "mushafMarks",
  "exams", "pointsLog", "storeOrders", "workflow", "procLog", "sysAlerts"
];

/* هل هذا السجل يقع في دورةٍ مؤرشفة؟ */
function inArchivedTerm(coll, obj) {
  if (!obj || TERM_BOUND.indexOf(coll) === -1) return null;

  const tid = obj.termId || (termOfDate(obj.date));
  if (!tid) return null;                     /* بلا نسبة: لا يُحرس */

  const t = (cur("terms") || []).find(x => String(x.id) === String(tid));
  if (!t || t.archived !== true) return null;

  return t;
}

/* الحارس — يُنادى قبل كلّ حفظٍ وحذف */
/* =========================================================================
   حرمة الجلسة المعتمدة
   -------------------------------------------------------------------------
   كان القفل في attDraftSet وحدها — أي في المسوّدة لا في الحفظ. فمن استدعى
   الحفظ من موضعٍ آخر كتب في جلسةٍ معتمدة. والتسميع لم يكن مقفولاً أصلاً،
   فتصير لقطة الاعتماد كاذبة: تقول «سُمّع لخمسة» وقد صاروا ثمانيةً بعدها.

   الحرمة هنا في نقطة الحفظ نفسها — كحرمة الدورة المؤرشفة سواءً بسواء.
   ========================================================================= */
const SESSION_BOUND = ["attendance", "recitations", "assignments", "mushafMarks"];

function guardSession(coll, obj, silent) {
  if (!obj || SESSION_BOUND.indexOf(coll) === -1) return false;

  const d = String(obj.date || "");
  if (!d) return false;
  /* (٦٦٤) «إذا حضّرتُ الطلاب حاضراً أو غائباً لا يمكن أن أعدّل الحضور مرّةً أخرى في
     هذا اليوم»: اعتمادُ الجلسة (يدوياً من المشرف أو تلقائياً عند اكتمال التحضير)
     كان يقفل التحضيرَ في يومه نفسِه، فلا يصحّح المعلّمُ غائباً حضر متأخّراً.
     فتحضيرُ اليوم يبقى مفتوحاً طوال يومه؛ والقفلُ بعد الاعتماد للأيام السابقة،
     وللتسميع والواجبات كما كان. (صلاحيةُ attEdit ومهلةُ التعديل تبقيان كما هما.) */
  if (coll === "attendance" && d === todayISO()) return false;

  let cid = String(obj.circleId || "");
  if (!cid) {
    /* بلا حلقة: تُلتمس من الطالب — سجلٌّ قديمٌ قد لا يحملها */
    const st = (cur("students") || []).find(x => String(x.id) === String(obj.studentId));
    cid = st ? String(st.circleId || "") : "";
    if (!cid) return false;
  }

  const sess = sessionOf(d, cid);
  if (!sess) return false;

  /* الإدارة تعدّل بعد الاعتماد — وتعديلها يُرصد في سجل العمليات */
  if (canReopenSession()) return false;

  if (!silent) {
    showToast("جلسة «" + (sess.circle || "") + "» معتمدة — اطلب فتحها من مشرفك", "warn");
  }
  return true;
}

/* ما يُمنع حفظه حين تُعرض فترةٌ غيرُ فترة العمل */
const TERM_VIEW_LOCK = TERM_BOUND.concat(["students", "circles", "plans", "teachers", "planRules"]);

function guardArchived(coll, obj, silent) {
  /* (٧١١) «عند أرشفة فترة: يمكن مراجعتُها وتعديلُ السجلّات الموجودة وفق الصلاحيات»: من يملك
     إدارةَ الفترات يصحّح سجلّاً قائماً (حضوراً · تسميعاً · واجباً …) في المؤرشفة المعروضة.
     ولا إضافةَ فيها، والموقوفةُ لا تقبل تعديلاً، وبياناتُ الطلاب والحلقات تبقى للقراءة. */
  const _vt = (viewReadOnly()) ? trmById(viewTermPicked()) : null;
  const _arcFix = !!(_vt && _vt.archived === true && TERM_BOUND.indexOf(coll) > -1 && obj && trmCanManage() &&
    LOG_COLLS[coll] && auditShadow(coll, obj.id));
  if (TERM_VIEW_LOCK.indexOf(coll) > -1 && viewReadOnly() &&
      !_arcFix && !(isTopAdmin() && DB.__archiveOverride === true)) {
    /* تنبيهٌ واحد كل بضع ثوانٍ: الفحوص الدورية تحاول الكتابة كذلك فتُردّ صامتة */
    if (!silent && Date.now() - (guardArchived._ro || 0) > 4000) {
      guardArchived._ro = Date.now();
      showToast(_vt && _vt.paused === true
        ? "الفترةُ «" + (_vt.name || "") + "» موقوفةٌ مؤقتاً — لا تُقبل فيها تعديلات"
        : "تعرض فترةً للقراءة فقط — ارجع إلى الفترة النشطة لحفظ التعديل", "warn");
    }
    return true;
  }

  /* (٧١١) سجلٌّ في فترةٍ موقوفة: لا يُكتب لأحد حتى تُستأنف */
  const _pt = inPausedTerm(coll, obj);
  if (_pt) {
    if (!silent) showToast("الفترةُ «" + (_pt.name || "") + "» موقوفةٌ مؤقتاً — لا تُقبل فيها تعديلات", "warn");
    return true;
  }

  const t = inArchivedTerm(coll, obj);
  if (!t) return false;
  /* (٧١١) والمؤرشفةُ: سجلّاتُها القائمةُ تُصحَّح لمن يملك إدارة الفترات — ولا إضافة */
  if (trmCanManage() && LOG_COLLS[coll] && auditShadow(coll, obj.id)) return false;

  /* المالك يفتحها عند الضرورة: تصحيحُ خطأٍ في شهادةٍ صدرت قد يلزم، ولا
     يُترك النظام بلا مخرج. وكلّ فتحةٍ تُرصد في سجل العمليات. */
  if (isTopAdmin() && DB.__archiveOverride === true) return false;

  if (!silent) {
    showToast("دورة «" + (t.name || "") + "» مؤرشفة — سجلّاتها للقراءة فقط", "warn");
  }
  return true;
}

/* فتحٌ مؤقّت للمالك — لجلسةٍ واحدة لا دائماً */
window.archiveOverride = function (on) {
  /* (٧٠٣) أُلغي الفتحُ المؤقّت: «الفترات المؤرشفة لا تُمسّ نهائياً» — ولا لمدير النظام */
  DB.__archiveOverride = false;
  if (on) showToast("الفترات المؤرشفة للقراءة فقط — لا تُفتح للتعديل", "warn");
};


/* =========================================================================
   بصمُ النطاق على كلّ كتابة
   -------------------------------------------------------------------------
   قواعدُ Firestore صارت تشترط أن يحمل المستندُ نطاقَ كاتبه: مسجدَه أو
   مجمّعَه. و persistSet كانت تكتب ما يُعطى لها كما هو، فمستندٌ بلا نطاقٍ
   يُرفض على الخادم — والمستخدمُ يرى «حُفظ» ولا شيءَ يُحفظ.

   يُبصَم النطاقُ هنا مرّةً واحدة: أضيقُ نطاقٍ للكاتب، ولا يُداس على نطاقٍ
   مكتوبٍ سلفاً — فنقلُ مستندٍ من مسجدٍ إلى آخر عملٌ مقصودٌ لا أثرٌ جانبيّ.
   ========================================================================= */
const SCOPE_FREE = ["settings", "users", "auditLog", "sysAlerts", "msgOutbox"];
/* =========================================================================
   المنشأةُ لا تُبصَم بنطاق من كتبها
   -------------------------------------------------------------------------
   كان المسجدُ والمجمّعُ يمرّان على البصم كأيّ مستند: فمسجدٌ بلا مجمّع
   (وهي الحالُ الطبيعيةُ للمسجد المستقلّ) يُكتب فيه complexId من مجمّعِ
   من حفظه — فينتقل المسجدُ إلى مجمّعٍ لم ينقله إليه أحد. ومن حفظه من
   جهازٍ آخر بحسابٍ آخر نقله إلى مجمّعٍ ثالث. وهذا سببُ «المساجد تتغير
   من مجمّع إلى آخر وحدها».
   موضعُ المنشأة في الشجرة يُحدَّد بالنقل المقصود وحدَه (mvcApply)، ولا
   يُستنتج من حافظها.
   ========================================================================= */
const SCOPE_SELF = ["mosques", "complexes"];

/* دورُ صاحب الجلسة — كان الكودُ ينادي myRole() وهي معرّفةٌ في auth.js
   و shell.js لا في app.js، فترمي ReferenceError عند أوّل استدعاء. */
function myRoleNow() {
  return String(meUser().role || "");
}

/* =========================================================================
   مسجدُ السجلّ من حلقته ثمّ طالبه — لكلّ كاتب (٤٤٩)
   -------------------------------------------------------------------------
   منذ ٤٤٧ يقرأ المعلّمُ ومديرُ المسجد في هذه المجموعات ما يحمل mosqueId
   مسجدهم وحدَه. وكان الختمُ لمدير المسجد وحدَه: فالواجبُ الذي يولّده
   المعلّمُ والحضورُ الذي يسجّله المديرُ أو مديرُ المجمّع يُكتبان بلا مسجد،
   فلا يراهما المعلّم — بل يولّد المعلّمُ الواجبَ نفسَه من جديد فيكتب
   «pending» فوق «done» (فحصُ القبول ACC-18 و ACC-19).
   فصار المسجدُ يُؤخذ من حلقة السجلّ ثمّ من طالبه، لا من الكاتب — فلا
   يُختم سجلُّ طالبٍ بمسجدٍ غير مسجده. والمكتوبُ سلفاً لا يُداس.
   ========================================================================= */
const SCOPE_MQ_COLLS = ["students", "teachers", "plans", "assignments", "attendance", "recitations",
                        "mushafMarks", "exams", "delays", "pointsLog", "storeOrders"];
function scopeMosqueOf(data) {
  const find = (c, id) => (Array.isArray(DB[c]) ? DB[c] : [])
    .find(x => x && String(x.id) === String(id));
  if (data.circleId != null && data.circleId !== "") {
    const c = find("circles", data.circleId);
    if (c && c.mosqueId) return String(c.mosqueId);
  }
  if (data.studentId != null && data.studentId !== "") {
    const s = find("students", data.studentId);
    if (s && s.mosqueId) return String(s.mosqueId);
  }
  return "";
}

function scopeStamp(coll, data) {
  if (!data || SCOPE_FREE.indexOf(String(coll)) > -1) return data;
  if (SCOPE_SELF.indexOf(String(coll)) > -1) return data;

  const u = (STATE && STATE.user) || {};
  if (!data.mosqueId && SCOPE_MQ_COLLS.indexOf(String(coll)) > -1) {
    const m0 = scopeMosqueOf(data);
    if (m0) {
      data.mosqueId = m0;
      if (!data.complexId) {
        const m = dbArr("mosques").find(x => x && String(x.id) === m0);
        if (m && m.complexId) data.complexId = String(m.complexId);
      }
    }
  }
  if (isTopAdmin(u)) return data;              /* المالكُ والمديرُ بلا نطاق */

  const mq = String(u.mosqueId || "");
  const cx = String(u.complexId || "");

  /* ولا حلقةَ ولا طالبَ يدلّان: من يعمل في مسجدٍ يكتب لمسجده (٤٤٩) */
  if (!data.mosqueId && mq && (isMosqueMgr(u.role) ||
      (u.role === "teacher" && SCOPE_MQ_COLLS.indexOf(String(coll)) > -1))) data.mosqueId = mq;
  if (!data.complexId) {
    if (cx) data.complexId = cx;
    else if (data.mosqueId) {
      const m = dbArr("mosques")
        .find(x => x && String(x.id) === String(data.mosqueId));
      if (m && m.complexId) data.complexId = String(m.complexId);
    }
  }
  return data;
}

/* =========================================================================
   حارسُ الارتباطات — «بياناتُ الارتباط لا تتغيّر تلقائياً»
   -------------------------------------------------------------------------
   المواصفات: «الطالب أحمد ← مسجد النور ← حلقة الأشبال ← برنامج الحفظ ←
   الخطة الحالية. يجب أن تظل هذه البيانات كما هي… ولا تتغيّر إلا بواسطة
   مسؤولٍ مخوَّل + إجراءٍ واضح + تأكيد + صلاحيةِ Firestore».

   الدواءُ هنا في بوّابة الكتابة الوحيدة (persistSet) لا في الأزرار: الأزرارُ
   تُخفى والدوالُّ تُنادى، وقد كان ثلاثةٌ منها تكتب أثناء القراءة. فأيُّ
   كتابةٍ تمسّ حقلَ ارتباطٍ خارجَ إجراءٍ صريحٍ من مستخدم تُردّ إلى قيمتها
   السابقة قبل أن تغادر الجهاز — وبقيّةُ الحقول في الكتابة نفسِها تمضي،
   فلا يضيع عملٌ مشروع.

   وما يميّز الإجراءَ الصريحَ من التلقائيّ:
     • لمسةُ مستخدمٍ حديثةٌ (نقرة أو إرسالُ نموذج) — تُختم في مرحلة الالتقاط.
     • أو إجراءٌ معلَّمٌ بـ linkChange(fn) — للنقل الذي يمتدّ بعد النقرة.
     • والمزامناتُ التلقائية تُعلن نفسَها بـ linkAuto(fn) فتُمنع ولو جرت
       عقب نقرةٍ مباشرة — فهي ليست من النقرة في شيء.
   ========================================================================= */
const LINK_FIELDS = ["mosqueId", "complexId", "circleId", "programId",
                     "planId", "levelId", "studentId", "teacherId"];
const LINK_COLLS  = { students: 1, teachers: 1, plans: 1, circles: 1, users: 1 };
/* والطالبُ يحمل برنامجَه ومستواه اسماً لا معرّفاً في سجلّاتٍ كثيرة — فالاسمُ
   عنده هو الارتباطُ نفسُه، ويُحرس كما تُحرس المعرّفات (٤٣٠). */
const LINK_TEXT_FIELDS = { students: ["program", "level"] };

let LINK_ACT = 0;      /* وقتُ آخر لمسةٍ من المستخدم */
let LINK_OPEN = 0;     /* إجراءُ ارتباطٍ صريحٌ مفتوح */
let LINK_AUTO = 0;     /* مزامنةٌ تلقائيةٌ جارية */

/* يُحيط الإجراءَ الصريح: نقلُ طالبٍ أو حلقةٍ أو تغييرُ برنامجٍ أو مستوى */
window.linkChange = function (fn) {
  LINK_OPEN++;
  let r;
  try { r = fn(); }
  catch (e) { LINK_OPEN--; throw e; }
  /* (٧٣٤) الإجراءُ الذي يُرجع وعداً يبقى «صريحاً» حتى ينتهي: كان العدّادُ يُنقص فورَ
     رجوع الوعد، فما يُكتب بعد ردّ الخادم يُعامَل كتغييرٍ تلقائيٍّ ويُردّ بصمت */
  if (r && typeof r.then === "function") {
    return r.then(v => { LINK_OPEN--; return v; }, e => { LINK_OPEN--; throw e; });
  }
  LINK_OPEN--;
  return r;
};
/* يُحيط كلَّ مزامنةٍ تعمل من تلقائها — فلا تمسّ ارتباطاً أبداً */
function linkAuto(fn) {
  LINK_AUTO++;
  try { return fn(); } finally { LINK_AUTO--; }
}
window.linkAuto = linkAuto;

function linkAllowed() {
  if (LINK_AUTO > 0) return false;
  if (LINK_OPEN > 0) return true;
  return Date.now() - LINK_ACT < 8000;
}

/* ختمُ اللمسة في مرحلة الالتقاط: لا يفوتها شيءٌ ولو أوقف المعالِجُ الحدث */
if (typeof document !== "undefined" && document.addEventListener) {
  ["click", "submit", "change", "keydown"].forEach(function (ev) {
    document.addEventListener(ev, function () { LINK_ACT = Date.now(); }, true);
  });
}

/* ما مُنع من التغيير في هذه الجلسة — يُعرض لصاحب النظام عند الطلب */
const LINK_BLOCKED = [];
window.linkBlocked = function () { return LINK_BLOCKED.slice(); };

function linkGuard(coll, obj) {
  if (!LINK_COLLS[coll] || !obj || obj.id == null) return 0;
  if (linkAllowed()) return 0;
  const before = auditShadow(coll, obj.id);
  if (!before) return 0;          /* سجلٌّ جديدٌ لا ارتباطَ سابقَ له يُحرس */

  let n = 0;
  LINK_FIELDS.concat(LINK_TEXT_FIELDS[coll] || []).forEach(function (k) {
    const a = before[k], b = obj[k];
    if (a === undefined && b === undefined) return;
    const sa = String(a == null ? "" : a), sb = String(b == null ? "" : b);
    if (sa === sb) return;
    /* يُردّ إلى ما كان — ولا يُحذف الحقل، فالكتابةُ set تمحو الغائب */
    if (a === undefined) delete obj[k]; else obj[k] = a;
    n++;
    LINK_BLOCKED.push({ ts: Date.now(), coll: coll, id: String(obj.id),
                        field: k, from: sa, to: sb });
    if (LINK_BLOCKED.length > 200) LINK_BLOCKED.shift();
  });
  if (n) {
    console.warn("[حارس الارتباط] مُنع تغييرٌ تلقائيٌّ في " + coll + "/" + obj.id +
                 " — " + n + " حقلاً. اطبع linkBlocked() لتفصيله.");
    /* (٧٣٤) لا صمتَ بعد عمل المستخدم: كان الردُّ يُكتب في الكونسول وحدَه، والشاشةُ تقول
       «حُفظ»، ثمّ يختفي التغييرُ بعد إعادة التحميل. فإن جرى عقب عملٍ قريبٍ منه (دقيقتين)
       يُنبَّه صراحةً. والمزامناتُ التلقائيةُ المعلنة (linkAuto) تبقى صامتةً كما كانت */
    if (LINK_AUTO === 0 && Date.now() - LINK_ACT < 120000) {
      try { showToast("لم يُحفظ تغييرُ الارتباط (الحلقة أو المعلّم أو البرنامج) — أعد المحاولة", "warn"); } catch (e) { softFail("linkGuard", e); }
    }
  }
  return n;
}

const TEACHER_LINK_KEEP = {
  assignments: ["mosqueId", "complexId", "circleId", "programId", "planId", "levelId", "studentId", "teacherId"],
  plans: ["mosqueId", "complexId", "circleId", "planId", "studentId", "teacherId"]
};
function liveServerDoc(coll, id) {
  const L = typeof LIVE !== "undefined" ? LIVE : {};
  for (const k of Object.keys(L)) {
    const x = L[k];
    if (!x || x.c !== coll || !x.docs) continue;
    const d = x.docs.get(String(id));
    if (d && typeof d.data === "function") return d.data() || {};
  }
  return null;
}
/* (٦٧٤) «المعلّم لا يستطيع أن يعدّل حفظَ الطالب ولا مراجعته»: القاعدةُ تُجيز للمعلّم في سجلّ
   الطالب حقولاً بأعيانها لا غير (الخطة والبرنامج والمستوى · والنقاط) — والكتابةُ set بالسجلّ
   كلِّه، فأيُّ حقلٍ آخر يخالف الخادم (مسجدٌ أو مجمّعٌ يختمه scopeStamp، أو حقلٌ عرضيٌّ حسبه
   العميل) يردّ الحفظَ كلَّه فلا تتغيّر الخطة. فيُردّ ما سوى المسموح إلى ما على الخادم. */
const TEACHER_FIELDS_ONLY = {
  students: ["program", "levelId", "level", "plan", "_o", "id", "points", "balance"]
};
function teacherLinkKeep(coll, data) {
  if (!data || data.id == null) return 0;
  if ((meUser().role || "") !== "teacher") return 0;
  const only = TEACHER_FIELDS_ONLY[coll];
  if (only) {
    const srv0 = liveServerDoc(coll, data.id);
    if (!srv0) return 0;
    let m = 0;
    /* (٦٨٢) تُردّ حقولُ النطاق التي يختمها العميلُ وحدها (المسجدُ والمجمّعُ ومشتقّاتُهما) — لا ما
       قصد المعلّمُ تغييرَه (الاسمُ والحلقةُ…): ذاك يحكم فيه الخادم، فيُقبل أو يُردّ برسالته كما كان،
       لا يُمحى بصمتٍ ثمّ يُقال «حُفظت» */
    const all = ["mosqueId", "complexId", "mosqueIds", "complexIds", "scopeIds"];
    all.forEach(k => {
      if (only.indexOf(k) > -1) return;
      const a = srv0[k], b = data[k];
      if (JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b)) return;
      if (a === undefined) delete data[k]; else data[k] = a;
      m++;
    });
    if (m) console.info("[حقول المعلّم] أُبقي " + m + " حقلاً كما على الخادم في " + coll + "/" + data.id);
    return m;
  }
  const keys = TEACHER_LINK_KEEP[coll];
  if (!keys) return 0;
  const srv = liveServerDoc(coll, data.id);
  if (!srv) return 0;                       /* جديدٌ أو غيرُ معروفٍ: يُكتب كما هو */
  let n = 0;
  keys.forEach(k => {
    const a = srv[k], b = data[k];
    if (String(a == null ? "" : a) === String(b == null ? "" : b)) return;
    if (a === undefined) delete data[k]; else data[k] = a;
    n++;
  });
  if (n) console.info("[ارتباط المعلّم] أُبقي " + n + " حقلَ ارتباطٍ كما على الخادم في " + coll + "/" + data.id);
  return n;
}
window.teacherLinkKeep = teacherLinkKeep;

/* =========================================================================
   (٦٨١) المعلّمُ لا يغيّر ما مضى من الأيام
   -------------------------------------------------------------------------
   حضورُ الأمس وتسميعُه ونتائجُ واجباته تُقفل على المعلّم — يعدّلها المشرفُ والإدارة.
   (ومنذ ٦٨٤ لا يُستثنى الواجبُ المتأخّرُ غيرُ المسمَّع.) البوابةُ هنا في persistSet
   فتشمل كلَّ الشاشات.
   ========================================================================= */
const TEACHER_PAST_COLLS = ["attendance", "recitations", "assignments"];
/* =========================================================================
   (٦٩١) المعلّمُ لا يتجاوز نهايةَ مستوى الطالب
   -------------------------------------------------------------------------
   «إذا كانت نهايةُ مستوى الطالب إلى الكهف: يُختبر، أو ينقله المشرفُ إلى المستوى
   بعده — لكنّ المعلّمَ لا ينقله». المولِّدُ يقف عند النهاية (lvGuardRange)، لكنّ
   المعلّمَ كان يستطيع تجاوزها بيده: يعدّل مدى واجب الحفظ إلى ما بعدها، أو يضيف
   واجبَ حفظٍ بعدها، أو يغيّر بدايةَ الحفظ في الخطة إلى ما بعدها. فالحارسُ هنا في
   بوابة الكتابة يشمل كلَّ الشاشات: كتابةُ المعلّم لحفظٍ (واجباً أو بدايةً في الخطة)
   بعد نهاية المستوى تُرفض — وما كان على الخادم بمداه نفسِه لا يُمسّ.
   ========================================================================= */
function teacherLevelBlock(coll, obj, quiet) {
  if (!obj || (meUser().role || "") !== "teacher") return false;
  if (coll !== "assignments" && coll !== "plans") return false;
  if (coll === "assignments" && String(obj.kind || "").indexOf("hifz") !== 0) return false;
  const sid = String(obj.studentId || "");
  if (!sid) return false;
  const st = (cur("students") || []).find(x => String(x.id) === sid) || { id: sid };
  const plan = coll === "plans" ? obj :
    ((stuActivePlanOf(st)) ||
     (planOfStudent(st)));
  const rg = lvGuardRange(plan, st);
  if (!rg || !rg.end || !(Number(rg.end.s) > 0)) return false;
  const endK = lvKey(rg.dir, rg.end.s, Number(rg.end.a) || 999);
  const past = (S, A, full) => Number(S) > 0 && lvKey(rg.dir, S, Number(A) || (full ? 999 : 1)) > endK;
  const srv = liveServerDoc(coll, obj.id);
  let over = false;
  if (coll === "assignments") {
    over = past(obj.fromS, obj.fromA, false) || past(obj.toS, obj.toA, true);
    /* ما كان على الخادم بمداه نفسِه لا يُعدّ تجاوزاً من المعلّم (تسميعُه مثلاً) */
    if (over && srv && ["fromS", "fromA", "toS", "toA"].every(k => String(srv[k] || "") === String(obj[k] || ""))) over = false;
  } else {
    over = past(obj.hifzFromS, obj.hifzFromA, false);
    if (over && srv && String(srv.hifzFromS || "") === String(obj.hifzFromS || "") &&
        String(srv.hifzFromA || "") === String(obj.hifzFromA || "")) over = false;
  }
  if (!over) return false;
  if (!quiet) {
    const lvName = (plan && plan.level) || st.level || "المستوى";
    const nm = surahName(rg.end.s);
    showToast("نهايةُ «" + lvName + "» عند " + nm + (Number(rg.end.a) > 0 ? " " + toArabicDigits(rg.end.a) : "") +
      " — لا يتجاوزها المعلّم: الانتقالُ باختبارٍ أو بنقل المشرف", "warn");
  }
  return true;
}
window.teacherLevelBlock = teacherLevelBlock;

function teacherPastBlock(coll, obj, quiet) {
  if (TEACHER_PAST_COLLS.indexOf(coll) < 0 || !obj) return false;
  if ((meUser().role || "") !== "teacher") return false;
  const d = String(obj.date || "");
  const T = todayISO();
  if (!d || !T || d >= T) return false;
  /* (٦٨٤) «إذا رجع ليوم أمس يرى فقط بياناتٍ دون أن يعدّل أيَّ شيء»: لا استثناءَ
     بعد اليوم — حتى الواجبُ المتأخّرُ غيرُ المسمَّع لا يُكتب بتاريخه الماضي. */
  /* (٧٤٢) «ألغِ الرسائل الهائلة التي تظهر عندما أقيّم الطالب»: كانت تظهر رسالةٌ لكلّ يومٍ مضى تمرّ به
     الحساباتُ الآليّة عند التقييم (خمسُ رسائل وأكثر). المنعُ باقٍ كما هو، والرسالةُ في الكونسول وحدَه —
     وما يحاول المعلّمُ تعديلَه بيده في يومٍ مضى تمنعه الشاشةُ قبل ذلك («عرضٌ فقط»). */
  if (!quiet) console.info("لا يُعدَّل ما مضى من الأيام (" + d + ") — التعديل من المشرف أو الإدارة");
  return true;
}
window.teacherPastBlock = teacherPastBlock;

/* (٦٨٤) يومٌ مضى في عين المعلّم = عرضٌ فقط: تُخفى أزرارُ التعديل وتُردّ مداخلُه
   قبل أن تُفتح، والمنعُ الأخيرُ باقٍ في persistSet (teacherPastBlock). */
function teacherPastRO(d) {
  if ((meUser().role || "") !== "teacher") return false;
  const x = String(d || ""), T = todayISO();
  return !!x && !!T && x < T;
}
window.teacherPastRO = teacherPastRO;
function teacherPastROToast() {
  showToast("عرضٌ فقط — لا يُعدَّل ما مضى من الأيام", "warn");
}

function persistSet(coll, obj) {
  if (CUR_MEMO) CUR_MEMO = {};   /* الحفظُ يُبطل ما حُفظ من قراءات الرسم (٤٢٥) */
  const db = FDB(); if (!db || obj == null) return Promise.resolve(false);

  const _gate = persistGate(coll, obj);   /* الحرّاس — إن قضى أحدُها انتهى الحفظ */
  if (_gate) return _gate;

  /* الرصد: أكثر التعديلات تُغيّر السجل في مكانه ثم تُنادي persistSet،
     فالقديم قد ضاع من الذاكرة. لذلك يُحفظ «ظلّ» لآخر حالة كُتبت، وتُقارن
     به. بدونه يقول السجل «عُدّل» ولا يقول ماذا تغيّر — وهو لبّ الرقابة. */
  /* الحارسُ قبل الرصد: يُسجَّل ما استقرّ عليه السجلّ لا ما طُلب له */
  /* (٧٣٤) هل هذه الكتابةُ من عمل المستخدم؟ يُحفظ قبل الحارس ليمتدّ إلى ما يتبعها */
  let _userAct = false;
  try { _userAct = linkAllowed(); } catch (e) { softFail("persistSet", e); }
  try { linkGuard(coll, obj); } catch (e) { softFail("persistSet", e); }

  persistAudit(coll, obj);

  /* مشرفُ اختبارٍ من مسجدٍ آخر: المرحلةُ وحقلا التحويل وحدَها (٤٥٧) */
  if (coll === "exams" && examForeignToMe(obj)) {
    return persistPatch("exams", obj, ["stage", "transferWhy", "transferAt"].filter(k => obj[k] !== undefined));
  }

  /* وسمُ الفترة التي تبدأ خالية: ما يُسجَّل وهي فترةُ العمل يُنسب إليها،
     وإلّا كُتب بلا وسمٍ فلم يظهر فيها — وهي لا تعرض إلا الموسوم بها.
     والسجلُّ غيرُ الموسوم الواصلُ إلى هنا جديدٌ بالضرورة: القديمُ غيرُ
     الموسوم لا يُعرض في الفترة الخالية فلا سبيل إلى تعديله منها. */
  persistTermStamp(coll, obj);

  /* مشرفو الاختبار من التوجيه (٤٥٧): يُختمون عند إنشائه، ويحفظهم المشرفُ نفسُه كما هم */
  persistExaminers(coll, obj);
  const data = scopeStamp(coll, Object.assign({}, obj));
  /* (٦٧٠) «عند اعتماد تسميع بعض الطلاب يظهر التقييمُ ثوانيَ ثمّ يختفي»: القاعدةُ تمنع المعلّمَ أن
     يغيّر حقولَ الارتباط في الواجب والخطة (linkFields)، والكتابةُ set بالسجلّ كلِّه — فإن حمل
     السجلُّ في الذاكرة حقلَ ارتباطٍ يخالف الخادم (مسجدٌ أو مجمّعٌ يختمه scopeStamp وليس في سجلّ
     الخادم، أو حلقةٌ/مستوى تغيّر بعده) رُدّت الكتابةُ كلُّها، فأعادت المزامنةُ الحيّةُ السجلَّ كما
     على الخادم فاختفى التقييم. فتُردّ حقولُ الارتباط وحدَها إلى ما على الخادم قبل الكتابة —
     وما سواها (الحالةُ والتقييم) يُكتب. والإدارةُ لا تمرّ بهذا. */
  try { teacherLinkKeep(coll, data); } catch (e) { softFail("persistSet", e); }
  /* ما ختمه scopeStamp على المكتوب يُختم على السجلّ في الذاكرة كذلك (٤٣٢):
     كان الخادمُ يحمل المسجدَ والمجمّعَ والذاكرةُ فارغةً منهما، فيحجب حصرُ
     النطاق السجلَّ عن منشئه حتى يُعاد التحميل (طلبُ القبول والجائزة «للجميع») */
  let _stamped = 0;
  ["mosqueId", "complexId"].forEach(k => {
    if ((obj[k] == null || obj[k] === "") && data[k] != null && data[k] !== "") { obj[k] = data[k]; _stamped++; }
  });
  /* والظلُّ يتبعه، فلا يحسب حارسُ الارتباط الختمَ تغييراً في الحفظ التالي */
  if (_stamped) { try { auditKeep(coll, obj); } catch (e) { softFail("persistSet", e); } }
  /* (٧٥١) ترتيبُ الإنشاء (_o) يُؤخذ من الخادم إن كان له — كان يُختم من جديد في كلّ حفظٍ
     لسجلٍّ لا يحمله في الذاكرة، فيتغيّر ترتيبُه ويُكتب حقلاً متغيّراً في كلّ مرّة */
  if (data._o == null) {
    const _sv = liveServerDoc(coll, obj.id);
    data._o = _sv && _sv._o != null ? _sv._o : Date.now();
  }
  /* امتداداتُ الخطة (الحالةُ الصحية · التجميدُ وسببُه · الطلبات) تُنزع من
     السجلّ عند التحميل إلى PLAN_EXTRA، والكتابةُ هنا set بلا دمج — فكان
     كلُّ حفظٍ للخطة من غير persistPlan يمحوها من الخادم بصمت (٤٣٠).
     تُعاد إلى الكتابة ما دام السجلُّ لا يحمل ext بنفسه. */
  persistPlanExt(coll, obj, data);
  /* تُرجِع وعداً ليتمكّن النداء من انتظار نتيجة الكتابة قبل إعلان النجاح.
     كانت الكتابة تُطلق ويُعلَن الحفظ فوراً، فيرى المعلّم «حُفظ» ولو فشلت. */
  /* بلا اتصال: يُحفظ محلياً ويُرفع حين يعود — لا يُترك المستخدم يكتب في
     الفراغ. والنجاح يُعلَن لأن العمل حُفظ فعلاً، وإن لم يبلغ السحابة بعد. */
  /* =====================================================================
     (٧٥١) يُكتب ما تغيّر وحدَه — لا السجلُّ كلُّه (D1)
     ---------------------------------------------------------------------
     كان الحفظُ set بالسجلّ كلِّه من نسخة الذاكرة: فإن عدّل غيرُك حقلاً ولم يصلك
     تعديلُه بعد، أعاده حفظُك إلى قيمته القديمة. الآن يُقارَن المكتوبُ بآخر ما
     وصل من الخادم لهذا المستند (liveServerDoc — لقطةُ المزامنة الحيّة)، ويُكتب
     الفرقُ وحدَه بـ update: ما لم تلمسه يبقى كما على الخادم، وما حُذف من السجلّ
     يُحذف بـ FieldValue.delete (لا بغيابه). والمستندُ الذي حذفه غيرُك لا يُحيا
     بنصفه (update يُردّ not-found). وما لا لقطةَ له (جديدٌ، أو مجموعةٌ بلا
     مزامنةٍ حيّة) يُكتب كما كان.
     سياسةُ التعارض: حقلان مختلفان ← يُحفظان كلاهما. الحقلُ نفسُه من اثنين معاً ←
     آخرُ حفظٍ يصل الخادمَ هو الباقي. وبلا اتصال: إن غيّر غيرُك الحقلَ نفسَه أثناء
     الانقطاع بقيت قيمتُه وأُبلغتَ (offqFlush).
     ===================================================================== */
  const _base = liveServerDoc(coll, obj.id);
  const _df = _base ? persistDiff(_base, data) : null;
  const _queue = () => { if (_df) offqPush("patch", coll, { id: String(obj.id), data: _df.q, base: _df.b });
                         else offqPush("set", coll, data); };
  if (!isOnline()) { _queue(); return Promise.resolve(true); }

  const _ref = db.collection(coll).doc(String(obj.id));
  const _w = !_df ? _ref.set(data) : (_df.keys.length ? _ref.update(_df.patch) : Promise.resolve());
  return _w
    .then(() => {
      /* فهرسُ أرقام الهوية بين المساجد يتبع الطالبَ المحفوظ (٤٥٦) */
      if (coll === "students") idIdxPut(data);
      /* (٧٣٤) ما يتبع حفظاً من عمل المستخدم (نقلُ طلاب الحلقة بعد قبولها…) جزءٌ من عمله: كان
         الردُّ البطيءُ (أكثر من ٨ ثوانٍ) يُخرجه من نافذة اللمسة فيُسقط حارسُ الارتباط تغييرَه بصمت،
         والشاشةُ تقول «نُقل» — ثمّ «يختفي» بعد إعادة التحميل. فيُجدَّد ختمُ اللمسة عند القبول */
      if (_userAct) LINK_ACT = Date.now();
      return true;
    })
    .catch(err => {
      persistFail("persistSet", coll, err, data);
      /* رفضُ القواعد ليس انقطاعاً: طابورُ الرفع يعيد المحاولة أبداً بلا
         طائل، والمستخدم يُبلَّغ بالنجاح. يُعاد false ليعلم النداء. */
      const denied = err && (err.code === "permission-denied" || err.code === "unauthenticated");
      const _code = String((err && err.code) || "").replace(/^firestore\//, "");
      /* (٧٥٢) رفضٌ دائم (صلاحية · بياناتٌ غير مقبولة · شرطٌ لم يتحقّق · مستندٌ حُذف): لا يُعلَن
         حفظاً ولا يدخل الطابور (D6) — وما غيّره هذا الحفظُ في الذاكرة يعود كما على الخادم (E5):
         كان الحقلُ المرفوضُ يبقى في الشاشة حتى إعادة التحميل. يُعاد ما في الفرق وحده، وما يحمله
         السجلُّ نفسُه (لا ما أُضيف إلى المكتوب من خارجه كامتداد الخطة) */
      const _perm = denied || ["invalid-argument", "failed-precondition"].indexOf(_code) > -1 ||
                    (_df && _code === "not-found");
      if (_perm) {
        if (_df) _df.keys.forEach(k => {
          if (!Object.prototype.hasOwnProperty.call(obj, k) && data[k] !== undefined) return;
          if (_base[k] === undefined) delete obj[k];
          else obj[k] = _base[k];
        });
        if (!denied)
          showToast(_code === "not-found" ? "تعذّر الحفظ — حُذف هذا السجلّ من الخادم"
                                          : "تعذّر الحفظ — لم يقبل الخادمُ هذه البيانات، ولم يُحفظ شيء", "warn");
        return false;
      }
      /* الفشل قد يكون انقطاعاً لا رفضاً: يُحفظ ويُعاد رفعه */
      _queue();
      return true;
    });
}

/* (٧٦٢) حرّاسُ الحفظ بترتيبها — طبقةُ المسجد للإعدادات، ثمّ المؤرشف والجلسةُ المعتمدة وأيامُ المعلّم الماضية
   وشرطُ المستوى والفترةُ الفعّالة. يُرجع وعدَ ما قُضي به إن قضى حارسٌ في الحفظ، وإلّا null فيمضي الحفظ. من persistSet */
function persistGate(coll, obj) {
  /* حفظُ مدير المسجد للإعدادات يُكتب في طبقة مسجده لا في العامّ */
  if (coll === "settings") {
    const routed = cfgRouteSave(obj);
    if (routed) return routed;
  }

  /* الدورة المؤرشفة لا تُكتب: المنع هنا لا في الأزرار — الأزرار تُخفى
     والدوال تُنادى. */
  if (guardArchived(coll, obj)) {
    return Promise.resolve(false);
  }

  /* والجلسة المعتمدة كذلك: يُغلق يومها فلا يُبدَّل بعد توثيقه */
  if (guardSession(coll, obj)) {
    return Promise.resolve(false);
  }

  /* (٦٨١) «المعلّم لا يمكنه أن يعدّل على أيّ بياناتٍ خاصّةٍ بيوم أمس في أيّ شيء» */
  if (teacherPastBlock(coll, obj)) {
    return Promise.resolve(false);
  }

  /* (٦٩١) «إذا حُدّد للطالب بدايةٌ ونهاية لا يمكن المعلّمَ تجاوزُ النهاية — إلّا باختبارٍ أو
     بنقل المشرف إلى المستوى بعده» */
  if (teacherLevelBlock(coll, obj)) {
    return Promise.resolve(false);
  }

  /* (٧١١) لا إضافةَ دراسيةً بلا فترةٍ نشطة */
  try { if (trmBlockNoActive(coll, obj)) return Promise.resolve(false); }
  catch (e) { console.warn("trmBlockNoActive:", e); }
  return null;
}

/* جزءٌ من persistSet — مستخرَجٌ بلا تغيير (٧٦٢) */
function persistAudit(coll, obj) {
  try {
    {
      const before = auditShadow(coll, obj.id);
      auditWrite(coll, obj, before ? "update" : "create", before);
      auditKeep(coll, obj);
    }
  } catch (e) { softFail("persistSet", e); }
}

/* جزءٌ من persistSet — مستخرَجٌ بلا تغيير (٧٦٢) */
function persistTermStamp(coll, obj) {
  try {
    if (typeof TERM_FRESH_COLLS !== "undefined" &&
        TERM_FRESH_COLLS.indexOf(coll) > -1 && !obj.termId) {
      const _t = activeTerm();
      if (termIsFresh(_t)) obj.termId = String(_t.id);
    }
  } catch (e) { softFail("persistSet", e); }
}

/* جزءٌ من persistSet — مستخرَجٌ بلا تغيير (٧٦٢) */
function persistExaminers(coll, obj) {
  if (coll === "exams") {
    const _me = String(meUser().uid || "");
    const _was = Array.isArray(obj.examinerUids) ? obj.examinerUids : null;
    if (!(_was && _me && _was.indexOf(_me) > -1 && !isTopAdmin())) {
      const _u = examinerUidsOf(obj);
      if (_u.length || _was) obj.examinerUids = _u;
    }
  }
}

/* جزءٌ من persistSet — مستخرَجٌ بلا تغيير (٧٦٢) */
function persistPlanExt(coll, obj, data) {
  if (coll === "plans" && !Object.prototype.hasOwnProperty.call(obj, "ext") &&
      typeof PLAN_EXTRA !== "undefined" && PLAN_EXTRA && PLAN_EXTRA[obj.id] != null) {
    data.ext = PLAN_EXTRA[obj.id];
  }
}
/* (٧٥١) تطابقُ قيمتين بلا اعتبارٍ لترتيب المفاتيح */
function persistEq(a, b) {
  if (a === b) return true;
  const st = v => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x))
    ? Object.keys(x).sort().reduce((o, kk) => { o[kk] = x[kk]; return o; }, {}) : x);
  try { return st(a) === st(b); } catch (e) { return false; }
}
/* (٧٥١) الفرقُ بين آخر ما على الخادم وما يُكتب: patch للكتابة الآن، و q/b لطابور
   ما بلا اتصال (قيمٌ قابلةٌ للحفظ في الجهاز: الحذفُ {__del:1}، والغيابُ في الأساس {__abs:1}).
   null = يُكتب السجلُّ كما كان (لا FieldValue، أو اسمُ حقلٍ لا يصلح مساراً في update). */
function persistDiff(base, data) {
  const FV = typeof firebase !== "undefined" && firebase.firestore && firebase.firestore.FieldValue;
  if (!FV || !base || !data) return null;
  const patch = {}, q = {}, b = {}, keys = [];
  const all = Object.keys(base).concat(Object.keys(data).filter(k => !Object.prototype.hasOwnProperty.call(base, k)));
  for (const k of all) {
    const nv = data[k], gone = nv === undefined;
    if (gone ? base[k] === undefined : persistEq(base[k], nv)) continue;
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) return null;
    keys.push(k);
    patch[k] = gone ? FV.delete() : nv;
    q[k] = gone ? { __del: 1 } : nv;
    b[k] = base[k] === undefined ? { __abs: 1 } : base[k];
  }
  return { patch, q, b, keys };
}
/* (٤٩٠) إعاداتُ الإعدادات بعد رفض الخادم: الإعداداتُ تُعدَّل في الذاكرة ثمّ تُحفظ، فإن
   رُفض الحفظ بقي التعديلُ في الشاشة. لقطةٌ تُؤخذ قبل التعديل وتُعاد بها كما كانت */
function cfgUndo(snap) {
  const s = DB.settings || (DB.settings = {});
  const o = JSON.parse(snap || "{}");
  Object.keys(s).forEach(k => { if (!Object.prototype.hasOwnProperty.call(o, k)) delete s[k]; });
  Object.assign(s, o);
}
/* (٥٣٨) يحفظ، فإن رفض الخادمُ نُفِّذ ما يُعيد الحالَ كما كانت وأُعيد الرسمُ وأُرجع false.
   الإعلانُ عن النجاح وما يتبعه يبقى في الدالّة نفسِها — بعد هذا الوعد */
/* (٧٢٥) لقطةُ سجلٍّ يُعدَّل في مكانه، تُعيده كما كان إن رُفض حفظُه — مع saveOrUndo */
function objUndo(o) {
  const snap = JSON.stringify(o || {});
  return () => recRestore(o, JSON.parse(snap));   /* (٧٦١) لا نسخةَ ثانية من recRestore */
}
function saveOrUndo(coll, rec, undo) {
  return Promise.resolve(persistSet(coll, rec)).then(ok => {
    if (ok === false) { try { if (undo) undo(); } catch (e) { softFail("saveOrUndo", e); } mount(); return false; }
    return true;
  });
}
/* (٥٥١) حفظُ مجموعة سجلّاتٍ عُدّلت معاً: ما رُفض منها يعود كما كان. يُرجع عددَ المقبول وعددَ المرفوض */
function saveManyOrUndo(coll, items) {
  return Promise.all(items.map(([rec, undo]) => Promise.resolve(persistSet(coll, rec)).then(ok => {
    if (ok === false) { try { if (undo) undo(); } catch (e) { softFail("saveManyOrUndo", e); } return false; }
    return true;
  }))).then(r => ({ ok: r.filter(x => x === true).length, bad: r.filter(x => x === false).length }));
}
/* نسخةٌ تُعاد بها حقولُ سجلٍّ كما كانت (تُحذف ما أُضيف وتُعاد القيم) */
function recRestore(o, snap) {
  Object.keys(o).forEach(k => { if (!Object.prototype.hasOwnProperty.call(snap, k)) delete o[k]; });
  Object.assign(o, snap);
}
/* (٦٠٧) يُرجع وعداً بقيمةٍ منطقيّة: false إن منعه الحارس أو رفضه الخادم — ومن لا ينتظره يعمل كما كان */
function persistPlan(id) {
  const db = FDB(); if (!db) return Promise.resolve(false);
  const p = DB.plans.find(x => x.id == id); if (!p) return Promise.resolve(false);
  if (guardArchived("plans", p)) return Promise.resolve(false);
  const data = Object.assign({}, p, { ext: PLAN_EXTRA[id] || null });
  if (data._o == null) data._o = Date.now();
  return db.collection("plans").doc(String(id)).set(data)
    .then(() => true)
    .catch(err => {
      persistFail("persistPlan", "plans", err);
      const denied = err && (err.code === "permission-denied" || err.code === "unauthenticated");
      return !denied;
    });
}
/* ما يرتبط بالسجلّ المحذوف ويبقى بعده — عدٌّ للعرض فقط، لا يُكتب شيء (٤٣٠) */
const DEL_LINKED = [["plans", "خطة"], ["assignments", "واجب"], ["attendance", "سجل حضور"],
                    ["recitations", "تسميع"], ["students", "طالب"]];
function delLinkedCounts(key, id) {
  const out = [];
  DEL_LINKED.forEach(([cl, h]) => {
    if (key === "studentId" && cl === "students") return;
    const n = (DB[cl] || []).filter(r => r && r[key] != null && r[key] !== "" &&
                                         String(r[key]) === String(id)).length;
    if (n) out.push(toArabicDigits(n) + " " + h);
  });
  return out;
}
function delLinkedNote(links, accounts) {
  const bits = links.slice();
  if (accounts) bits.push("حساب الدخول");
  if (!bits.length) return "";
  return noteCard("تبقى بعد الحذف ولا تُحذف معه: <strong>" + bits.join("، ") + "</strong>" +
    (accounts ? " — ويُحذف الحساب من صفحة المستخدمين." : ".") +
    " إن أردتَ حفظَ كلِّ شيء فأوقِفه بدل حذفه.");
}

/* =========================================================================
   حفظُ حقولٍ بعينها (٤٣٠)
   -------------------------------------------------------------------------
   persistSet يكتب السجلَّ كلَّه ويختمه بالنطاق والفترة. وهذا صوابٌ للإدارة،
   لكنّ الطالبَ ووليَّه والمعلّمَ لا تجيز لهم القواعدُ إلّا حقولاً بعينها في
   سجلّاتهم (البريدُ والصورةُ وشروطُ الشارات) — فأيُّ حقلٍ يُضاف معها، ولو
   ختمُ نطاقٍ تلقائيّ، يُسقط الكتابةَ كلَّها.
   فيُكتب هنا ما سُمّي من الحقول وحدَه، دمجاً لا استبدالاً، ويُرصد في السجلّ
   كما يُرصد غيرُه، ويُحفظ محلياً إن انقطع الاتصال.
   ========================================================================= */
function persistPatch(coll, obj, keys) {
  if (CUR_MEMO) CUR_MEMO = {};
  const db = FDB(); if (!db || !obj || obj.id == null) return Promise.resolve(false);
  if (guardArchived(coll, obj)) return Promise.resolve(false);

  /* حارسُ الارتباط هنا كما في persistSet (٤٤٠): كانت الكتابةُ بحقولٍ بعينها
     تتجاوزه، فحقلُ ارتباطٍ يُمرَّر هنا يُكتب بلا لمسة. ما يردّه الحارس يُعاد
     إلى قيمته في obj قبل بناء الرقعة. */
  try { linkGuard(coll, obj); } catch (e) { softFail("persistPatch", e); }

  const patch = {};
  (keys || []).forEach(k => { patch[k] = obj[k] === undefined ? null : obj[k]; });

  try {
    {
      const before = auditShadow(coll, obj.id);
      auditWrite(coll, obj, "update", before);
      auditKeep(coll, obj);
    }
  } catch (e) { softFail("persistPatch", e); }

  /* __patch: حقولٌ بعينها — يُرفع دمجاً بلا id، فقواعدُ الحقول المحصورة
     (البريد والصورة · النقاط) لا تراه حقلاً زائداً فتردّه (٤٣٥) */
  const queued = Object.assign({ id: obj.id, __patch: 1 }, patch);
  if (!isOnline()) { offqPush("set", coll, queued); return Promise.resolve(true); }

  return db.collection(coll).doc(String(obj.id)).set(patch, { merge: true })
    .then(() => true)
    .catch(err => {
      persistFail("persistPatch", coll, err, patch);
      const denied = err && (err.code === "permission-denied" || err.code === "unauthenticated");
      if (denied) return false;
      offqPush("set", coll, queued);
      return true;
    });
}

/* (٥٩٢) يُرجع وعداً بقيمةٍ منطقيّة كـ persistSet: false إن منعه حارسٌ أو رفضه الخادم،
   ليعلم النداءُ فلا يُعلن «حُذف» على ما بقي. من لا ينتظره يعمل كما كان */
function persistDelete(coll, id) {
  if (CUR_MEMO) CUR_MEMO = {};   /* والحذفُ كذلك (٤٢٥) */
  const db = FDB(); if (!db) return Promise.resolve(false);

  try {
    {
      const gone = auditShadow(coll, id) ||
        (Array.isArray(DB[coll]) ? DB[coll].find(x => x && String(x.id) === String(id)) : null);
      auditWrite(coll, gone || { id }, "delete", null);
      auditDrop(coll, id);
    }
  } catch (e) { softFail("persistDelete", e); }

  /* الحذف من دورةٍ مؤرشفة أو جلسةٍ معتمدة ممنوعٌ كالتعديل — بل هو أشدّ */
  try {
    const gone = (Array.isArray(DB[coll]) ? DB[coll] : [])
      .find(x => x && String(x.id) === String(id));
    if (gone) {
      if (guardArchived(coll, gone)) return Promise.resolve(false);
      if (guardSession(coll, gone)) return Promise.resolve(false);
    }
  } catch (e) { softFail("persistDelete", e); }

  if (!isOnline()) { offqPush("delete", coll, { id }); return Promise.resolve(true); }

  return db.collection(coll).doc(String(id)).delete()
    .then(() => true)
    .catch(err => {
      /* رفضُ القواعد ليس انقطاعاً (٤٣٢): كان يُدفع إلى طابور الرفع فيُعاد
         أبداً بلا طائل. يُعاد إلى الطابور الانقطاعُ وحده، كما في persistSet. */
      const denied = err && (err.code === "permission-denied" || err.code === "unauthenticated");
      if (!denied) offqPush("delete", coll, { id });
      persistFail("persistDelete", coll, err);
      return !denied;
    });
}

async function reloadAndRender() {
  await loadAllData();
  renderComplexSelect(); renderNav(); updateConnBadge(); mount();
}

/* =========================================================
   DATA STATUS UI
   ========================================================= */
function dataIsEmpty() { return COLLECTIONS.every(c => !DB[c] || DB[c].length === 0); }

function updateConnBadge() {
  const el = document.querySelector("#connBadge");
  if (!el) return;
  const online = FB_READY;
  el.className = "conn-badge " + (online ? "online" : "offline");
  el.innerHTML = `<span class="conn-dot"></span>${online ? "متصل بقاعدة البيانات" : "غير متصل — وضع محلي"}`;
}

function showLoading(on) {
  let el = document.querySelector("#loadingVeil");
  if (on) {
    if (!el) {
      el = document.createElement("div");
      el.id = "loadingVeil"; el.className = "loading-veil";
      el.innerHTML = `<div class="loading-card">${archMark()}<div class="spinner"></div><strong>جار التحميل </strong></div>`;
      document.body.appendChild(el);
    }
  } else if (el) { el.remove(); }
}

function dataBanner() {
  if (!FB_LOADED) return "";
  if (!cur("complexes").length) {
    return `<div class="data-banner">
      <div class="db-ico">${ic("layers", 22)}</div>
      <div class="db-text"><strong>ابدأ بإضافة أول مجمع</strong>
        <small>النظام يدير عدة مجمعات. أضف مجمعاً من صفحة «المجمعات»، ثم أضف إليه المساجد والمعلمين والبرامج والحلقات والطلاب.</small></div>
    </div>`;
  }
  return "";
}


/* =========================================================
   واجهة عامة (Public API)
   ---------------------------------------------------------
   الثوابت المعرّفة بـ const/let لا تُضاف تلقائياً إلى window،
   فكانت الملفات الأخرى (shell.js / topbar-dates.js) لا تراها.
   هذا القسم يعرّضها صراحةً — لا يغيّر أي منطق.
   ========================================================= */
/* =========================================================================
   نطاق الرؤية — المشرف المرتبط بمنشأة لا يرى بيانات غيرها
   يُطبَّق في cur() لأنها البوابة الوحيدة لقراءة البيانات في كل الصفحات.
   ========================================================================= */
/* =========================================================================
   حصر المنشأة — الفشل مغلقاً لا مفتوحاً
   -------------------------------------------------------------------------
   كان السطر «if (!mid && !cid) return null;» يعني أن أي معلّم أو مشرف
   حسابه غير مرتبط بمسجد أو مجمع يُعامَل معاملة المدير العام فيرى منشآت
   النظام كلها. وهذا عكس المطلوب تماماً: نقص البيانات كان يوسّع الصلاحية
   بدل أن يضيّقها. الآن غياب الارتباط يعني لا شيء، وتظهر رسالة صريحة.
   ========================================================================= */
/* كانت تُسمّى scopeOf كسابقتها في نطاق السور، والثانيةُ تغلب الأولى في
   JavaScript — فيفقد النطاقُ القرآنيّ دالّته ويأخذ حدودَ المنشآت. */
function userScopeOf() {
  const u = (STATE && STATE.user) || {};
  const role = u.role || "";

  /* =====================================================================
     الدخولُ إلى منشأةٍ يحصر الرؤيةَ فيها
     ---------------------------------------------------------------------
     من دخل مجمّعاً فهو داخلَه: معلّموه وطلابه وحلقاته هي التي تُعرض، لا
     معلّمو النظام كلِّه. وكان الحصرُ في صفحة المنشأة وحدها، فإذا انتقل
     إلى «المعلمين» من قائمتها رأى الجميع.

     الموضعُ هنا مقصود: cur() هي البوابةُ الوحيدة لقراءة البيانات، وهي
     تستدعي facilityFilter التي تقرأ هذه الدالّة — فيُحصر كلُّ ما يُقرأ
     في النظام بلا تعديل شاشةً شاشة.

     ويُمحى السياقُ بزرّ «رجوع للقائمة»، فتعود الرؤيةُ كما كانت.
     ===================================================================== */
  const _fc = facCtx();
  if (_fc && _fc.id) {
    return _fc.coll === "complexes"
      ? { complexIds: [String(_fc.id)], mosqueIds: [], complexId: String(_fc.id), mosqueId: "" }
      : { mosqueIds: [String(_fc.id)], complexIds: [], mosqueId: String(_fc.id), complexId: "" };
  }

  /* أماكن الإشراف المتعدّدة، مع الرجوع للحقلين المفردين في السجلات القديمة */
  const ids = userScopeIds(u);
  const mosqueIds  = ids.filter(k => k.indexOf("mosque:")  === 0).map(k => k.split(":")[1]);
  const complexIds = ids.filter(k => k.indexOf("complex:") === 0).map(k => k.split(":")[1]);

  const mid = mosqueIds[0]  || "";
  const cid = complexIds[0] || "";

  /* =====================================================================
     المالك والمدير: بلا حدّ إلا أن يُسنَد إليهما نطاقٌ قصداً
     ---------------------------------------------------------------------
     كان الاستثناء مشروطاً بألّا يكون له نطاقٌ أصلاً (!ids.length)، وحقلُ
     complexId يُكتب في حساب المدير من مزامنةٍ سابقة — فيولّد نطاقاً بلا
     قصدٍ منه، ويُحصر في مجمّعٍ لا يملك مساجدَه فتختفي عنه المنشآت كلُّها.

     الحصرُ الآن بـ scopeIds وحدها: هي ما يُسنَد قصداً من صفحة المستخدمين.
     أما الحقلان المفردان فأثرُ مزامنةٍ لا اختيار. */
  const chosen = Array.isArray(u.scopeIds) && u.scopeIds.length;
  if ((role === "admin" || role === "owner") && !chosen) return null;

  if (!ids.length) {
    /* غير الإداريين بلا ارتباط: صفر بيانات */
    if (role === "teacher" || isMgrRole(role) || role === "parent" || role === "student")
      return { mosqueId: "", complexId: "", mosqueIds: [], complexIds: [], deny: true };
    return null;                                          /* لا جلسة — وضع التطوير */
  }
  return {
    mosqueId: String(mid), complexId: String(cid),
    mosqueIds: mosqueIds.map(String), complexIds: complexIds.map(String),
    deny: false
  };
}

/* هل الحساب الحالي محروم لعدم ارتباطه بمنشأة؟ */
function scopeDenied() {
  const sc = userScopeOf();
  return !!(sc && sc.deny);
}
/* مجموعاتٌ مشتركةٌ بطبعها: يضعها النظام مرّةً وتُستعمل في كلّ منشأة،
   فلا تُحجب عمّن لم تُبصَم باسمه. وما عداها يلزمه نطاق. */
const SCOPE_SHARED = [
  "settings", "levels", "dutyTypes", "supCats", "certTemplates",
  "questions", "questionGroups", "examPaths", "rewardRules",
  "planRules", "terms", "programs"
];

/* =========================================================================
   حصرُ المنشأة
   -------------------------------------------------------------------------
   كانت تُرشّح تسعَ مجموعاتٍ وتُمرّر الباقيَ كما هو — والباقي فيه المستخدمون
   والبرامجُ والقبولُ والمسيّراتُ وسجلُّ الإجراءات. فمديرُ المسجد يرى مسجدَه
   في شاشة الطلاب، ويرى النظامَ كلَّه في سائر الشاشات.

   القاعدة الآن واحدة تعمّ: ما حمل نطاقاً رُشّح به، وما لم يحمله بقي مرئياً
   — لأنه كُتب قبل البصم، وإخفاؤه يُفقد أصحابَه عملَهم. و migrate-roles.js
   يبصم القديمَ فيكتمل العزلُ ولا يبقى مستندٌ بلا نطاق.

   ومساجدُ المجمّع تدخل نطاقَ مديره: كان يُقارَن بـ complexId وحده، فحلقةٌ
   بُصمت بمسجدها دون مجمّعها تختفي عن مدير مجمّعها وهي في مساجده.
   ========================================================================= */
/* =========================================================================
   قارئٌ مرشَّحٌ للإضافات
   -------------------------------------------------------------------------
   الإضافات (mirath-plus وأخواتها) تقرأ DB رأساً، فتتجاوز حصر المنشأة
   كلَّه: مديرُ مسجدٍ يرى مجمّعات النظام ومساجدَها ومستخدميه في شاشاتها.
   وهي في ملفّاتٍ مستقلّةٍ لكلٍّ نطاقُه، فتُنشر الدالةُ على window ليصل
   إليها الجميعُ من موضعٍ واحد.

   الكتابةُ تبقى على DB نفسه: من كتب فوق DB بقائمةٍ مرشَّحةٍ محا ما لا
   يراه وهو قائم.
   ========================================================================= */
window.SCOPED = function (coll, fallback) {
  try { return cur(coll) || []; } catch (e) { softFail("SCOPED", e); }
  return Array.isArray(fallback) ? fallback : [];
};

function facilityFilter(coll, raw) {
  const sc = userScopeOf();
  if (!sc) return raw;
  if (sc.deny) return [];          /* حساب بلا منشأة: لا يرى شيئاً */

  const mqs = sc.mosqueIds  && sc.mosqueIds.length  ? sc.mosqueIds  : (sc.mosqueId  ? [sc.mosqueId]  : []);
  const cxs = sc.complexIds && sc.complexIds.length ? sc.complexIds : (sc.complexId ? [sc.complexId] : []);

  /* =======================================================================
     مديرُ المسجد لا يتّسع نطاقُه إلى مجمّعه
     -----------------------------------------------------------------------
     كان المجمّعُ يُوسّع الرؤيةَ دائماً: فمن أُسنِد إلى مسجدٍ وحمل حسابُه
     معرّفَ مجمّعه — وهو يُكتب تلقائياً أو يُشتقّ من سجلّه — رأى كلَّ ما في
     المجمّع: طلابَ المساجد الأخرى ومعلّميها وحلقاتها. ومديرُ المسجد
     مسؤولٌ عن مسجده وحدَه.
     التوسيعُ بالمجمّع يبقى لمن المجمّعُ نطاقُه أصلاً: مديرُ المجمّع،
     والمالكُ والمديرُ إن أُسنِد إليهما.
     ======================================================================= */
  const uRole = meUser().role || "";
  const cxWide = (mqs.length && !isComplexMgr(uRole) && !isTopAdmin()) ? [] : cxs;

  /* مساجدُ المجمّعات المُسنَدة تُضاف إلى المساجد المُسنَدة مباشرةً */
  const mqAll = mqs.slice();
  dbArr("mosques").forEach(m => {
    if (!m) return;
    if (cxWide.indexOf(String(m.complexId || "")) > -1 &&
        mqAll.indexOf(String(m.id)) < 0) mqAll.push(String(m.id));
  });

  const inScope = x => mqAll.indexOf(String(x.mosqueId  || "")) > -1 ||
                       cxWide.indexOf(String(x.complexId || "")) > -1;

  /* حلقاتُ النطاق — تُحسب مرّةً ويُنسب بها ما لا مسجدَ له */
  const cids = dbArr("circles")
    .filter(c => c && inScope(c)).map(c => String(c.id));

  if (coll === "mosques")   return raw.filter(m => mqAll.length ? mqAll.indexOf(String(m.id)) > -1 : inScope(m));
  if (coll === "complexes") return raw.filter(c => {
    if (cxs.indexOf(String(c.id)) > -1) return true;
    /* مشرف على مساجد فقط: يرى المجمعات التي تتبعها تلك المساجد */
    return mqs.some(mid => {
      const m = (DB.mosques || []).find(x => String(x.id) === String(mid));
      return m && String(m.complexId || "") === String(c.id);
    });
  });

  /* حساباتُ المستخدمين: من كان نطاقُه داخل نطاقي، وحسابي أنا.
     ولا يُرى منها ما لا نطاق له — تلك حساباتُ المالك والمدير، ولا شأن
     لمدير مجمّعٍ بها. وهي الوحيدة التي يُشدَّد فيها على غياب النطاق،
     لأن الحسابَ بلا نطاقٍ حسابٌ أعلى لا سجلٌّ قديم. */
  if (coll === "users") return facFilterUsers(raw, mqAll, cxWide);

  if (coll === "circles" || coll === "teachers") {
    return raw.filter(x => inScope(x) || cids.indexOf(String(x.id)) > -1);
  }

  /* =======================================================================
     الفترةُ المتزامنةُ بلا نطاقٍ تتبع نطاقَ شريكتها (٤٥١)
     -----------------------------------------------------------------------
     المديرُ لا يُبصَم، فالفترةُ التي ينشئها تُكتب بلا نطاق — وما لا نطاق
     له من الفترات مشتركٌ للنظام كلِّه. فأنشأ فترةً «تبدأ خالية» متزامنةً مع
     فترةِ «ميراث»، فصارت فترةَ عملِ مجمّعٍ آخر لا شأن له بها، وأخفت عنه
     طلابَه ومعلّميه وحلقاتِه وخططَه كلَّها (فحصُ مدير المجمّع على الإنتاج).
     المتزامنةُ تخصّ منشأةَ الفترة التي تزامنت معها، فتأخذ نطاقَها. والفترةُ
     بلا نطاقٍ ولا شريكةٍ تبقى مشتركةً كما كانت.
     ======================================================================= */
  if (coll === "terms") return facFilterTerms(raw, inScope);

  /* =======================================================================
     ما لا نطاق له: لا يُرى
     -----------------------------------------------------------------------
     كانت القاعدة «ما لم يحمل نطاقاً يبقى مرئياً» حفاظاً على البيانات التي
     كُتبت قبل البصم. وهي في الأثر تُبطل العزلَ كلَّه: أكثرُ السجلات القديمة
     بلا نطاق، والإشعاراتُ تُكتب بلا نطاق أصلاً — فيراها مديرُ المسجد كما
     يراها مديرُ النظام.

     من أُسنِد إلى منشأةٍ فما ليس لمنشأته ليس له. والسجلُّ بلا نطاقٍ لا
     يُعرف لمن هو، فلا يُنسب إليه.

     ⚠ أثرُ ذلك: السجلاتُ القديمة بلا نطاقٍ تختفي عن المدراء حتى تُبصَم.
        شغّل migrate-roles.js --apply فيُبصَم القديمُ ويعود لأصحابه.
        وتبقى للمالك والمدير في كلّ حال.
     ======================================================================= */
  /* ما وُجِّه إليّ بعينه (toUid أو toEmail) لي أيّاً كان نطاقُه (٤٣٢): تنبيهُ
     «تغييراتٌ لم تُرفع بعد» يُكتب لصاحب الجلسة بلا منشأة، فكان حصرُ النطاق
     يحجبه عنه — وهو وحدَه المعنيُّ به. */
  const _me = (STATE && STATE.user) || {};
  const _meId = String(_me.uid || _me.id || ""), _meMail = String(_me.email || "").toLowerCase();
  const toMe = x => (coll === "notifications" || coll === "site_messages") &&
    ((_meId && String(x.toUid || "") === _meId) ||
     (_meMail && String(x.toEmail || "").toLowerCase() === _meMail));
  return raw.filter(x => {
    if (!x) return false;
    if (toMe(x)) return true;
    /* اختبارٌ وُجِّه إليّ مشرفاً ولو من مسجدٍ آخر (٤٥٧) */
    if (coll === "exams" && _meId && Array.isArray(x.examinerUids) && x.examinerUids.indexOf(_meId) > -1) return true;
    if (x.mosqueId || x.complexId) return inScope(x);
    if (x.circleId) return cids.indexOf(String(x.circleId)) > -1;
    /* جائزةُ المتجر بلا منشأةٍ «للجميع» كما يحفظها rwdSave (٤٥٥): كانت تسقط
       هنا فلا يراها طالبٌ ولا وليُّ أمر، ويُردّ استبدالُها صامتاً (storeBuy لا
       يجدها). تُرى لهما وحدَهما، والاستحقاقُ بعدها في rwdEligible؛ والقواعدُ
       تُجيز لهما قراءةَ rewards أصلاً. ولا تتّسع بها رؤيةُ المدراء. */
    if (coll === "rewards" && (_me.role === "student" || _me.role === "parent")) return true;
    /* المشتركُ بطبعه: مناهجُ ومستوياتٌ وقوالبُ يضعها النظام للجميع */
    return SCOPE_SHARED.indexOf(String(coll)) > -1;
  });
}

/* جزءٌ من facilityFilter — مستخرَجٌ بلا تغيير (٧٦٢) */
function facFilterUsers(raw, mqAll, cxWide) {
  const me = String(meUser().id ||
                    meUser().uid || "");
  return raw.filter(u => {
    if (!u) return false;
    if (me && (String(u.id) === me || String(u.uid || "") === me)) return true;

    /* =====================================================================
       طلبُ الانضمام المعلَّق يُرى وإن لم يكن له نطاق
       ---------------------------------------------------------------------
       من سجّل نفسَه في signup.html لا منشأةَ له: الشاشةُ لا تسأل عنها،
       والإدارةُ هي من يُسندها عند الاعتماد. وقاعدةُ «ما لا نطاق له لا
       يُرى» كانت تُسقطه، فتبقى شاشةُ «طلبات إضافة مستخدم» فارغةً عند
       مدير المسجد ومدير المجمّع مهما سجّل أحد — ولا يُعتمد طلبٌ أبداً.

       والاستثناءُ أضيقُ ما يكون: الحسابُ الموقوفُ المسجَّلُ ذاتياً وحدَه،
       وهو لا يحمل بياناتِ منشأةٍ أخرى ولا صلاحيةً — فلا يُعيد التسرّبَ
       الذي أُغلق. وبمجرّد اعتماده يُسنَد إلى منشأةٍ فيخضع للنطاق كغيره
       (urqDecide يحذف selfSignup بعد البتّ). */
    /* ومن اختار مسجداً بعينه لا يَعمّ: يُوجَّه إلى مديره وحدَه — انظر
       الفقرة التالية. فالاستثناءُ لمن لم يختر، وهو الحالُ قبل هذه الرقعة. */
    if (u.selfSignup === true && u.active === false && !userScopeIds(u).length
        && !String(u.requestedMosqueId || "")) return true;

    /* =====================================================================
       طلبُ الانضمام يصل من اختاره المسجّل
       ---------------------------------------------------------------------
       «ولمّا يختار أيّ مسجد يتحوّل طلبُ انضمامه إلى مدير المسجد أو مدير
       المجمّع».

       والمسجدُ المختارُ يُكتب في requestedMosqueId لا في mosqueId: الأوّلُ
       طلبٌ، والثاني انتماءٌ لا يُكتب إلّا بيد مخوَّلٍ عند الاعتماد — وهي
       قاعدةُ المشروع في بيانات الارتباط.

       فيُقرأ هنا للمعلَّقين وحدَهم (موقوفٌ بانتظار البتّ): يراه مديرُ
       ذلك المسجد، ومديرُ المجمّع الذي يتبعه المسجد. ولا يمنحه الطلبُ
       شيئاً: الحسابُ موقوفٌ حتى يُعتمد.
       ===================================================================== */
    if (u.active === false && (u.selfSignup === true || u.pending === true)) {
      const rq = String(u.requestedMosqueId || "");
      if (rq) {
        if (mqAll.indexOf(rq) > -1) return true;
        const mq0 = dbArr("mosques")
          .find(x => x && String(x.id) === rq);
        if (mq0 && cxWide.indexOf(String(mq0.complexId || "")) > -1) return true;
      }
    }

    return userScopeIds(u).some(k => {
      const p = String(k).split(":");
      return p[0] === "mosque"  ? mqAll.indexOf(p[1]) > -1
           : p[0] === "complex" ? cxWide.indexOf(p[1]) > -1 : false;
    });
  });
}

/* جزءٌ من facilityFilter — مستخرَجٌ بلا تغيير (٧٦٢) */
function facFilterTerms(raw, inScope) {
  const all = dbArr("terms");
  return raw.filter(t => {
    if (!t) return false;
    let x = t;
    if (!x.mosqueId && !x.complexId && x.syncWith) {
      const p = all.find(y => y && String(y.id) === String(t.syncWith));
      if (p && (p.mosqueId || p.complexId)) x = p;
    }
    if (x.mosqueId || x.complexId) return inScope(x);
    return true;
  });
}

/* =========================================================================
   الحصر الشخصي — المعلم يرى حلقاته، وولي الأمر/الطالب يرى أبناءه وحدهم
   -------------------------------------------------------------------------
   نموذج البيانات في هذا المشروع مزدوج، وهذا ما يفرض المطابقة بالاثنين معاً:
     • الصفحات الحديثة (الاختبارات · النقل · الدوام) تربط بالمعرّفات:
       circleId · studentId · teacherId
     • النماذج الأساسية (save-circle · save-student · save-teacher) لا تكتب
       هذه المعرّفات أصلاً، بل تربط بالأسماء: circle · teacher · parent
   لذلك كل دالة أدناه تجمع مجموعتَي معرّفات وأسماء، ويكفي تطابق إحداهما.

   ملاحظة: تُرجع null لـ admin و supervisor، فلا يتغيّر شيء في لوحة الإدارة.
   ========================================================================= */

/* سجل المعلم في مجموعة teachers المطابق للحساب الحالي */
/* =========================================================================
   تحضيرُ المعلّم التلقائيّ — وقتُه وتأخّرُه من وقت الحلقة والأذان
   -------------------------------------------------------------------------
   المواصفات: «يرصد النظام وقت حضور المعلم الفعلي ويسجّله تلقائياً بمجرّد
   تحضير أوّل طالب، أو بزرٍّ يحضّر به نفسه قبل أي إجراء»، و«تُقرأ الحلقة
   المرتبطة بالأذان فيُقارن وقت التحضير بوقت بدايتها». وحضورُه في كلّ حلقةٍ
   منفصل، ويُجمع آخر الشهر في مسيّره.

   كانت شاشاتُ الدوام والمسيّر تقرأ سجلاتٍ بحقل staffId لا يكتبها شيءٌ في
   الصفحات المحمَّلة (duty-plus.js غير مُدرَج)، فالمسيّر أصفارٌ بنيوية.
   السجلّ هنا بالشكل الذي يقرؤه المسيّر نفسُه، ويحمل studentId فارغاً
   والحالة من القائمة المسموحة لأن قاعدة attendance تشترطهما.
   ========================================================================= */
function staffInId(dateISO, teacherId, circleId) {
  return "sa__" + dateISO + "__" + teacherId + "__" + circleId;
}

/* سجلُّ حضور المعلّم في حلقةٍ ويوم — إن وُجد */
function staffInOf(dateISO, teacherId, circleId) {
  const id = staffInId(dateISO, teacherId, circleId);
  return (DB.attendance || []).find(x => x && String(x.id) === id) || null;
}

/* دقائق التأخّر عن بداية الحلقة — والبداية من الأذان إن رُبطت به */
function staffLateMin(c, dateISO, inT) {
  const startT = circleStartAt(c, dateISO);
  const toMin = t => { const m = String(t || "").match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
  const s0 = toMin(startT), t0 = toMin(inT);
  return { startT: startT || "", late: (s0 == null || t0 == null) ? 0 : Math.max(0, t0 - s0) };
}

/* =========================================================================
   «حلقتي الأصيلة» بمقياسٍ واحد (٤٦٥)
   -------------------------------------------------------------------------
   كان تحضيرُ المعلّم التلقائيّ وزرُّه في شاشة التحضير لا يقبلان إلّا أن
   يطابق teacherId الحلقةِ معرّفَ سجلّه في teachers، بينما شاشاتُه
   (myCircles) تعرف حلقتَه بمعرّف حسابه أو باسمها في سجلّه أيضاً. فمعلّمٌ
   يرى حلقتَه ويحضّر طلابَها لا يُسجَّل حضورُه هو أبداً — فلا تراه الإدارةُ
   حاضراً (فحصُ «مسجد الصديق»: «لا حلقةَ أصيلةً له»). فالمقياسُ هنا هو
   مقياسُ myCircles بلا المساعدين: والحلقةُ المسندةُ إلى معلّمٍ آخرَ موجودٍ
   لا تُنسب إليه أبداً. حسابٌ محض: لا كتابة. */
function staffIsMainOf(c, t, u) {
  if (!c || !t) return false;
  u = u || (STATE && STATE.user) || {};
  const tid = c.teacherId != null && c.teacherId !== "" ? String(c.teacherId) : "";
  if (tid) {
    if (tid === String(t.id) || (u.uid && tid === String(u.uid))) return true;
    /* مسندةٌ إلى معلّمٍ آخر قائم: ليست له */
    if (dbArr("teachers").some(x => x && String(x.id) === tid)) return false;
  } else if (String(c.teacher || "") && (String(c.teacher) === String(t.name || "") ||
             (u.name && String(c.teacher) === String(u.name)))) return true;
  /* وسجلُّه يقول إنها حلقتُه */
  return (t.circleId != null && t.circleId !== "" && String(t.circleId) === String(c.id)) ||
         (!!t.circle && t.circle !== "—" && String(t.circle) === String(c.name || ""));
}

/* يُسجَّل للمعلّم الأصيل وحده — المساعدُ لا يُحتسب دوامه على الحلقة —
   وفي يومه الجاري فقط: تحضيرُ يومٍ مضى لا يعني أنه حضر الآن. */
function staffAutoIn(circleId, dateISO, manual) {
  const u = (STATE && STATE.user) || {};
  if (u.role !== "teacher") return null;
  const t = myTeacherRecord();
  if (!t) return null;
  const c = (cur("circles") || []).find(x => String(x.id) === String(circleId));
  if (!c) return null;
  const mine = staffIsMainOf(c, t, u);
  if (!mine) return null;
  const d = String(dateISO || todayISO());
  if (d !== todayISO()) return null;
  if (staffInOf(d, t.id, c.id)) return null;

  const inT = nowHHMM();
  const lt = staffLateMin(c, d, inT);
  const rec = {
    id: staffInId(d, t.id, c.id), date: d,
    staffId: String(t.id), staffUid: String(u.uid || ""), staffName: t.name || "",
    staffRole: "معلم", studentId: "",
    circleId: String(c.id), circle: c.name || "",
    mosqueId: c.mosqueId || t.mosqueId || "", complexId: c.complexId || t.complexId || "",
    status: lt.late > 0 ? "متأخر" : "حاضر",
    inTime: inT, startAt: lt.startT, lateMin: lt.late,
    auto: !manual,
    termId: activeTermId() || termOfDate(d),   /* (٧١١) */
    by: u.email || "", ts: Date.now()
  };
  if (!Array.isArray(DB.attendance)) DB.attendance = [];
  DB.attendance.push(rec);
  /* (٧٢٥) والمرفوضُ يُرفع من الذاكرة، ووعدُه لزرّ «تسجيل حضوري» ليعلن بعد القبول */
  staffAutoIn.last = saveOrUndo("attendance", rec, () => {
    const j = DB.attendance.indexOf(rec); if (j > -1) DB.attendance.splice(j, 1);
  });
  return rec;
}

/* زرُّ «تسجيل حضوري» — قبل تحضير أيّ طالب */
window.staffSelfIn = function (circleId) {
  const rec = staffAutoIn(circleId, todayISO(), true);
  if (!rec) { showToast("حضورك مسجَّلٌ في هذه الحلقة اليوم، أو ليست حلقتك الأصيلة", "info"); return; }
  return Promise.resolve(staffAutoIn.last).then(ok => {
    if (ok === false) return false;
    showToast("سُجّل حضورك " + rec.inTime + (rec.lateMin ? " — تأخّر " + toArabicDigits(rec.lateMin) + " د" : ""),
              rec.lateMin ? "warn" : "success");
    mount();
    return true;
  });
};

/* شريطُ حضور المعلّم في شاشة التحضير */
function staffSelfBar(circleId) {
  const u = (STATE && STATE.user) || {};
  if (u.role !== "teacher" || !circleId) return "";
  const t = myTeacherRecord();
  const c = (cur("circles") || []).find(x => String(x.id) === String(circleId));
  if (!t || !c) return "";
  const mine = staffIsMainOf(c, t, u);
  if (!mine) return "";
  const r = staffInOf(todayISO(), t.id, c.id);
  return `<div class="chip-list" style="margin-bottom:10px">
    ${r ? `<span class="chip ${r.lateMin ? "t-amber" : "t-green"}">حضورك في «${esc(c.name || "")}»: ${esc(r.inTime)}${
            r.lateMin ? " · تأخّر " + toArabicDigits(r.lateMin) + " د" : ""}</span>`
        : `<button type="button" class="chip t-blue" style="border:none;cursor:pointer"
             onclick="window.staffSelfIn('${jsAttr(c.id)}')">${ic("clock", 13)} تسجيل حضوري في «${esc(c.name || "")}»</button>`}
  </div>`;
}

/* =========================================================================
   سجلُّ المعلّم/الطالب لحسابٍ — بالأولوية لا بأوّل تطابق (٧٢٨)
   -------------------------------------------------------------------------
   كانت أربعةُ مواضع تبحث بـ find(uid || اسم المستخدم || البريد || الاسم)،
   فيُؤخذ أوّلُ سجلٍّ في القائمة يطابق أيَّ شرط: سجلُّ معلّمٍ آخر بالاسم نفسه
   يسبق سجلَّ الحساب الحقيقيَّ (المطابقَ بالـ uid) فيراه المعلّمُ بدلَه — حلقاتٍ
   وطلاباً ونطاقاً ومراسلاتٍ غيرَ ما تراه الإدارةُ له. وهذا ما أنتج تضاربَ
   بيانات المعلّمين، ويُعيده بعد كلّ تصحيحٍ للبيانات.
   الآن: الـ uid أوّلاً، ثمّ اسمُ المستخدم، ثمّ البريد، والاسمُ وحدَه آخراً
   ولسجلٍّ لم يملكه حسابٌ آخر فقط. ويُرجع كلَّ سجلّات أعلى درجةٍ طابقت.
   ========================================================================= */
function teacherRecsOf(u, list) {
  list = Array.isArray(list) ? list : dbArr("teachers");
  if (!u) return [];
  const uid = String(u.uid || ""), un = String(u.username || "").toLowerCase(),
        mails = [u.email, u.loginEmail].map(x => String(x || "").toLowerCase()).filter(Boolean),
        nm = String(u.name || "").trim();
  const tiers = [
    t => uid && String(t.uid || "") === uid,
    t => un && String(t.username || "").toLowerCase() === un,
    t => mails.indexOf(String(t.username || "").toLowerCase()) > -1 ||
         mails.indexOf(String(t.email || "").toLowerCase()) > -1,
    t => nm && String(t.name || "").trim() === nm && (!t.uid || String(t.uid) === uid)
  ];
  for (const f of tiers) { const hit = list.filter(t => t && f(t)); if (hit.length) return hit; }
  return [];
}
function teacherRecOf(u, list) { return teacherRecsOf(u, list)[0] || null; }

function myTeacherRecord() {
  return teacherRecOf(meUser());
}

/* حلقات المعلم — بالمعرّف أو بالاسم */
/* =========================================================================
   مزامنة نطاق المستخدم إلى ملفّه
   -------------------------------------------------------------------------
   قواعد Firestore تحصر كتابة المعلّم في حلقاته عبر circleIds، وتحصر المدير
   في مجمّعه عبر complexId — وكلاهما يُقرأ من مستند users لا من الذاكرة،
   لأن القواعد لا ترى إلا قاعدة البيانات.

   وكان circleIds يُقرأ في myCircles ولا يكتبه شيء، فيبقى الحصر نائماً:
   القاعدة تسمح للجميع لأن المصفوفة فارغة دائماً.

   تُزامَن هنا عند الإقلاع وعند كلّ تغييرٍ في إسناد الحلقات.
   ========================================================================= */
window.syncMyScope = function (force) {
  const u = (STATE && STATE.user) || {};
  if (!u.uid) return Promise.resolve(false);

  /* القراءةُ هنا من مرايا DB لا من cur: cur مصفّاةٌ بالنطاق، وهذه الدالّةُ
     هي التي تُنشئ النطاق. فالحسابُ بلا نطاقٍ كان لا يرى مستندَه ولا سجلَّ
     معلّمه، فلا يُحسب له نطاقٌ فيبقى بلا نطاق — قفلٌ على نفسه لا يُفكّ إلا
     بالقراءة غيرِ المصفّاة. وهذا الاستثناءُ الوحيدُ من عرف cur. */
  const rec = dbArr("users").find(x =>
    String(x.uid || x.id) === String(u.uid));
  if (!rec) return Promise.resolve(false);

  const patch = {};

  /* حلقات المعلّم: ما أُسند إليه أصالةً أو مساعداً */
  if (rec.role === "teacher") {
    /* بالمعرّف وحدَه: المطابقةُ بالاسم كانت تنسخ منشأةَ معلّمٍ آخرَ
       يشاركه الاسمَ إلى مستند هذا الحساب، ومنه تعود إلى سجلّه. */
    const t = dbArr("teachers").find(x =>
      String(x.uid) === String(u.uid));

    const ids = dbArr("circles").filter(c => {
      if (!c) return false;
      if (t && String(c.teacherId) === String(t.id)) return true;
      if (u.uid && String(c.teacherId) === String(u.uid)) return true;
      if (t && c.teacher && nameKey(c.teacher) === nameKey(t.name)) return true;
      if (Array.isArray(c.assistants)) {
        if (u.uid && c.assistants.indexOf(String(u.uid)) > -1) return true;
        if (t && c.assistants.indexOf(String(t.id)) > -1) return true;
      }
      return false;
    }).map(c => String(c.id));

    const before = Array.isArray(rec.circleIds) ? rec.circleIds.slice().sort().join(",") : "";
    if (before !== ids.slice().sort().join(",")) patch.circleIds = ids;

    /* المسجد والمجمّع من سجلّه، فيُحصر بهما */
    if (t) {
      if (t.mosqueId && rec.mosqueId !== t.mosqueId) patch.mosqueId = String(t.mosqueId);
      if (t.complexId && rec.complexId !== t.complexId) patch.complexId = String(t.complexId);
    }
  }

  /* لا يُكتب complexId استنتاجاً البتّة: STATE.complexId هو المجمّعُ
     المفتوحُ في الشاشة، ويختلف من جهازٍ لآخر ومن جلسةٍ لأخرى. فكتابتُه
     كانت تحصر الحسابَ في أوّل مجمّعٍ فُتح على ذلك الجهاز، فيرى صاحبُه
     على الحاسوب غيرَ ما يرى على الهاتف. الحصرُ يُسند من صفحة المستخدمين
     قصداً — وقد كان التعليقُ يقول هذا والكودُ يفعل خلافَه. */

  if (!Object.keys(patch).length && !force) return Promise.resolve(false);

  Object.assign(rec, patch);
  /* حقولُ النطاق لا يكتبها صاحبُ الحساب في ملفّه (٤٤١): القاعدةُ تُجيز له
     خمسةَ حقولٍ فحسب، فكان كلُّ فحصٍ دوريٍّ في جلسة المعلّم يُردّ على الخادم.
     تبقى في الذاكرة لجلسته، وتُكتب على الخادم من جلسة الإدارة — نطاقُ
     المعلّم يُزامَن هناك عند إسناد الحلقة أو تغيير معلّمها. */
  if (!maySysWrite()) return Promise.resolve(false);
  return Promise.resolve(persistSet("users", rec)).then(() => true);
};

/* نطاق معلّمٍ بعينه — يُنادى عند إسناد حلقة أو تغيير معلّمها */
/* =========================================================================
   تقريرُ النطاق — يُقارَن بين جهازٍ وآخر
   -------------------------------------------------------------------------
   حين تختلف البياناتُ بين الحاسوب والهاتف فالسببُ نطاقُ الحساب أو المجمّعُ
   المفتوح، لا البياناتُ نفسُها. يُطبع هنا ما يحدّد ما يراه هذا الجهاز:
   يُنادى من الطرفية بـ scopeReport() في الجهازين ويُقارَن الناتجان.
   ========================================================================= */
window.scopeReport = function () {
  const u = (STATE && STATE.user) || {};
  const mos = dbArr("mosques");
  const cxs = dbArr("complexes");
  const nameOf = id => (cxs.find(c => String(c.id) === String(id)) || {}).name || "—";
  const out = {
    الحساب: { المعرّف: u.uid || u.id || "", الاسم: u.name || "", الدور: u.role || "",
              مسجده: u.mosqueId || "", مجمّعه: u.complexId || "",
              مساجده: u.mosqueIds || [], مجمّعاته: u.complexIds || [] },
    "المجمّع المفتوح في هذه الشاشة": STATE.complexId || "",
    الأعداد: {}, "المساجد ومجمّعاتها": []
  };
  ["complexes", "mosques", "circles", "students", "teachers",
   "programs", "levels", "plans"].forEach(function (k) {
    out.الأعداد[k] = {
      "في الذاكرة": (Array.isArray(DB[k]) ? DB[k].length : 0),
      "بعد التصفية": ((cur(k) || []).length)
    };
  });
  mos.forEach(function (m) {
    out["المساجد ومجمّعاتها"].push({
      المسجد: m.name || "", المعرّف: m.id,
      complexId: m.complexId || "(بلا مجمّع)", المجمّع: m.complexId ? nameOf(m.complexId) : "—"
    });
  });
  try { console.table(out["المساجد ومجمّعاتها"]); } catch (e) { softFail("scopeReport", e); }
  try { console.log(JSON.stringify(out, null, 2)); } catch (e) { softFail("scopeReport", e); }
  return out;
};

window.syncTeacherScope = function (teacherId) {
  const t = (cur("teachers") || []).find(x => String(x.id) === String(teacherId));
  if (!t) return;

  /* (D6) حسابُ المعلّم بمعرّفه (uid أو teacherId)، والاسمُ لحسابِ معلّمٍ لا معرّفَ فيه وحدَه
     وبشرط أن يكون وحيدَ اسمِه — كان حسابُ وليّ أمرٍ يحمل اسمَ المعلّم يأخذ حلقاتِه */
  const users = cur("users") || [];
  let rec = users.find(x => x && ((t.uid && String(x.uid || x.id) === String(t.uid)) ||
    (x.teacherId != null && x.teacherId !== "" && String(x.teacherId) === String(t.id)))) || null;
  /* (٦٣٦) وببريد الدخول: سجلُّ المعلّم يحمل بريدَ حسابه في username (syncTeacherRecord) وقد يخلو من
     uid — فكان حفظُ المعلّم لا يجد حسابَه فلا يكتب فيه مسجداً، ويبقى تحضيرُه مردوداً */
  if (!rec) {
    const tMail = String(t.username || t.email || "").trim().toLowerCase();
    if (tMail && tMail.indexOf("@") > -1) {
      const byMail = users.filter(x => x && x.role === "teacher" &&
        [x.email, x.username, x.loginEmail].some(v => String(v || "").trim().toLowerCase() === tMail));
      if (byMail.length === 1) rec = byMail[0];
    }
  }
  if (!rec && t.name) {
    const byName = users.filter(x => x && x.role === "teacher" && nameKey(x.name) === nameKey(t.name) &&
      (x.teacherId == null || x.teacherId === ""));
    if (byName.length === 1) rec = byName[0];
  }
  /* لا حساب له بعد: يُزامَن عند دخوله. ولا يُكتب نطاقُ حلقاتٍ في حساب طالبٍ أو وليّ أمر */
  if (!rec || ["student", "parent", "donor"].indexOf(String(rec.role || "")) > -1) return;

  const ids = (cur("circles") || []).filter(c =>
    c && (String(c.teacherId) === String(t.id) ||
          ((c.teacherId == null || c.teacherId === "") && c.teacher && nameKey(c.teacher) === nameKey(t.name)) ||
          (Array.isArray(c.assistants) && c.assistants.indexOf(String(t.id)) > -1))
  ).map(c => String(c.id));

  /* (٦٣٥) المسجدُ والمجمّعُ يُزامَنان ولو لم تتغيّر الحلقات: كان الخروجُ هنا متى تطابقت
     الحلقات، فحسابُ معلّمٍ أُسندت حلقتُه قبل أن يُكتب مسجدُه بقي بلا مسجدٍ ولا مجمّع أبداً —
     فيردّ الخادمُ تحضيرَه كلَّه («دورُك teacher لا يملك حفظَ هذا السجلّ»). ومسجدُ سجلّ المعلّم
     هو الأصل؛ فإن خلا وحسابُه بلا مسجد أُخذ من حلقاته إن كانت في مسجدٍ واحد. لا يُمحى شيءٌ بفراغ */
  let mqWant = t.mosqueId ? String(t.mosqueId) : "";
  if (!mqWant && !rec.mosqueId) {
    const mqs = [...new Set((cur("circles") || []).filter(c => c && ids.indexOf(String(c.id)) > -1)
      .map(c => String(c.mosqueId || "")).filter(Boolean))];
    if (mqs.length === 1) mqWant = mqs[0];
  }
  let cxWant = t.complexId ? String(t.complexId) : "";
  if (!cxWant && !rec.complexId && mqWant) {
    const m = dbArr("mosques").find(x => String(x.id) === mqWant);
    if (m && m.complexId) cxWant = String(m.complexId);
  }
  const mqChg = !!mqWant && String(rec.mosqueId || "") !== mqWant;
  const cxChg = !!cxWant && String(rec.complexId || "") !== cxWant;

  /* (٧٣٢) القواعدُ منذ ٧٣١ تحصر المعلّمَ في مساجد ملفّه (mosqueId · mosqueIds). فحلقةٌ له في مسجدٍ
     ليس في ملفّه تُرفض كتاباتُها كلُّها. يُضاف مسجدُ كلِّ حلقةٍ من حلقاته إلى mosqueIds — إضافةً
     لا حذفاً: لا يُنزع مسجدٌ كتبته الإدارة */
  const mqHave = [].concat(rec.mosqueId ? [String(rec.mosqueId)] : [], mqWant ? [mqWant] : [],
    (Array.isArray(rec.mosqueIds) ? rec.mosqueIds : []).map(String)).filter(Boolean);
  const mqOfCircles = [...new Set((cur("circles") || []).filter(c => c && ids.indexOf(String(c.id)) > -1)
    .map(c => String(c.mosqueId || "")).filter(Boolean))];
  const mqAdd = mqOfCircles.filter(m => mqHave.indexOf(m) < 0);
  const mqIdsChg = mqAdd.length > 0 && mqHave.length > 0;

  const before = Array.isArray(rec.circleIds) ? rec.circleIds.slice().sort().join(",") : "";
  if (before === ids.slice().sort().join(",") && !mqChg && !cxChg && !mqIdsChg) return;

  rec.circleIds = ids;
  if (mqWant) rec.mosqueId = mqWant;
  if (cxWant) rec.complexId = cxWant;
  if (mqIdsChg) rec.mosqueIds = [...new Set(mqHave.concat(mqAdd))];
  return persistSet("users", rec);
};

function myCircles() {
  const u = (STATE && STATE.user) || {};
  const ids = new Set(), names = new Set();
  (Array.isArray(u.circleIds) ? u.circleIds : []).forEach(x => ids.add(String(x)));

  const rec = myTeacherRecord();
  if (rec && rec.circle) names.add(String(rec.circle));

  dbArr("circles").forEach(c => {
    /* (D7) الاسمُ للحلقة القديمة التي لا معرّفَ معلّمٍ فيها وحدَها: كانت حلقتان باسم
       «حلقة أ» في المسجد تُعدّان حلقتَي المعلّم، فيرى طلابَ الحلقة الأخرى */
    const noTid = c.teacherId == null || c.teacherId === "";
    const mine =
         ids.has(String(c.id))
      || (noTid && names.has(String(c.name || "")))
      || (u.uid  && String(c.teacherId || "") === String(u.uid))
      || (rec    && String(c.teacherId || "") === String(rec.id))
      || (noTid && u.name && String(c.teacher   || "") === String(u.name))
      || (noTid && rec    && String(c.teacher   || "") === String(rec.name || ""))

      /* المعلّم المساعد: معلّمٌ ثانٍ في الحلقة يعمل فيها كالأصيل.
         تُقاس صلاحياته من هنا لأنها بوّابة كلّ ما يراه المعلّم — تحضيراً
         وتسميعاً وواجبات. */
      || (Array.isArray(c.assistants) && (
           (u.uid && c.assistants.indexOf(String(u.uid)) > -1) ||
           (rec   && c.assistants.indexOf(String(rec.id)) > -1)));
    if (mine) ids.add(String(c.id));
  });
  /* أسماءُ حلقاتي — لمطابقة السجلّات القديمة التي لا circleId فيها وحدَها */
  const own = new Set();
  dbArr("circles").forEach(c => { if (ids.has(String(c.id)) && c.name) own.add(String(c.name)); });
  return { ids, names: own };
}

/* أبناء ولي الأمر، أو الطالب نفسه */
/* تسوية الاسم للمطابقة: المسافات والهمزات والتاء المربوطة والتطويل.
   المطابقة الحرفية كانت تقطع الصلة بين «أدهم» و«ادهم»، وبين اسمٍ فيه
   مسافة زائدة ومثيله — بصمت وبلا أي رسالة. */
function nameKey(v) {
  return String(v == null ? "" : v)
    .replace(/[\u0640\u064B-\u0652]/g, "")   /* تطويل وتشكيل */
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

/* =========================================================================
   صندوق الرسائل
   -------------------------------------------------------------------------
   كان زر الرسائل ينادي openMsgPanel وهي غير معرَّفة، فيقع على رسالة
   احتياطية ولا يفتح شيئاً. وكانت site_messages تُكتب عند الإرسال ولم تكن
   في COLLECTIONS أصلاً — فالرسائل تُرسَل ولا تُحمَّل أبداً.

   الرسالة تُوجَّه بـ toId أو toEmail، ويُميَّز المقروء بـ read.
   والردّ يُنشئ رسالة جديدة في الاتجاه المعاكس بـ replyTo.
   ========================================================================= */

/* =========================================================================
   إنشاء رسالة جديدة
   -------------------------------------------------------------------------
   كان الصندوق يعرض الوارد فقط بلا أي وسيلة لبدء محادثة، فلا يستطيع المعلّم
   مراسلة طالبه ولا الطالب سؤال معلّمه. المراسلات الوحيدة كانت من الإدارة
   عبر صفحة المستخدمين.

   المستقبَلون يُشتقّون من الدور: المعلّم يراسل طلاب حلقاته وإدارته،
   والطالب وولي الأمر يراسلان معلّمه، والإدارة تراسل الجميع.
   ========================================================================= */

/* من يستطيع هذا الحساب مراسلته */
function msgContacts() {
  const u = (STATE && STATE.user) || {};
  const role = u.role || "";
  const out = [];
  const seen = new Set();

  const push = (id, name, sub, mail) => {
    const k = String(id || mail || name);
    if (!k || seen.has(k)) return;
    seen.add(k);
    /* (٧٢١) بريدُ دخول الحساب لا بريدُ التواصل — وإلا لا يقرأ المستلِمُ الرسالة */
    out.push({ id: String(id || ""), name: name || "—", sub: sub || "", email: loginMailById(id, mail) });
  };

  if (role === "student" || role === "parent") {
    /* معلّمو حلقات الطالب */
    const studs = dbArr("students")
      .filter(x => myStudents().ids.has(String(x.id)));
    studs.forEach(st => {
      const t = (DB.teachers || []).find(x =>
        String(x.id) === String(st.teacherId) || nameKey(x.name) === nameKey(st.teacher));
      if (t) push(t.uid || t.id, t.name, "معلّم " + (st.circle || ""), t.username);
    });
    /* وإدارة المسجد */
    (DB.users || []).filter(x => (x.role === "admin" || isMgrRole(x.role)) && x.active !== false)
      .forEach(x => push(x.uid || x.id, x.name, x.role === "admin" ? "الإدارة" : "مشرف", x.email));

  } else if (role === "teacher") {
    const kids = cur("students");
    kids.forEach(st => push(st.uid || st.id, st.name, st.circle || "طالب", st.email));

    /* أولياءُ أمور طلابه: كان يراسل الطالبَ ولا يجد وليَّه، وأكثرُ ما
       يُبلَّغ به — الغيابُ والتأخّر — إنّما يُبلَّغ الوليُّ لا الطالب. */
    (DB.users || []).forEach(x => {
      if (!x || x.role !== "parent" || x.active === false) return;
      const linked = kids.some(st =>
        String(x.studentId || "") === String(st.id) ||
        (Array.isArray(x.studentIds) && x.studentIds.indexOf(String(st.id)) > -1));
      if (!linked) return;

      const kid = kids.find(st =>
        String(x.studentId || "") === String(st.id) ||
        (Array.isArray(x.studentIds) && x.studentIds.indexOf(String(st.id)) > -1));
      push(x.uid || x.id, x.name, "وليّ أمر " + ((kid && kid.name) || ""), x.email);
    });

    (DB.users || []).filter(x => (x.role === "admin" || isMgrRole(x.role)) && x.active !== false)
      .forEach(x => push(x.uid || x.id, x.name, x.role === "admin" ? "الإدارة" : "مشرف", x.email));

  } else {
    /* الإدارة: الجميع */
    (DB.users || []).filter(x => x && x.active !== false)
      .forEach(x => push(x.uid || x.id, x.name, ROLE_AR(x.role), x.email));
    cur("students").forEach(st => push(st.uid || st.id, st.name, st.circle || "طالب", st.email));
  }

  /* لا يراسل المرء نفسه */
  const me = String(u.uid || u.id || "");
  const myMail = String(u.email || "").toLowerCase();
  return out.filter(x => x.id !== me && (!myMail || x.email !== myMail));
}

function ROLE_AR(r) {
  return r === "admin" ? "مدير"
    : r === "complexManager" ? "مدير مجمّع" : r === "mosqueManager" ? "مدير مسجد"
    : r === "supervisor" ? "مشرف"
    : r === "teacher" ? "معلّم" : r === "parent" ? "ولي أمر" : "طالب";
}

window.msgCompose = function (toId, toName) {
  const people = msgContacts();
  if (!people.length) {
    showToast("لا توجد جهات يمكنك مراسلتها", "warn");
    return;
  }

  openModal("رسالة جديدة", "اختر المستقبِل واكتب رسالتك",
    `<div class="form-grid">
      <div class="field full"><label>إلى <span class="req">*</span></label>
        <select id="mc_to">
          ${people.map(p => `<option value="${esc(p.id)}|${esc(p.email)}|${esc(p.name)}"
            ${toId && String(p.id) === String(toId) ? "selected" : ""}>${esc(p.name)}${p.sub ? " — " + esc(p.sub) : ""}</option>`).join("")}
        </select></div>

      <div class="field full"><label>الموضوع <span class="req">*</span></label>
        <input id="mc_title" placeholder="مثال: استفسار عن الواجب"></div>

      <div class="field full"><label>الرسالة <span class="req">*</span></label>
        <textarea id="mc_text" rows="5" placeholder="اكتب رسالتك هنا…"></textarea></div>
     </div>`,
    `<button class="btn btn-primary" data-action="msg-send">${ic("send", 16)} إرسال</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

function msgSend() {
  const raw = val("#mc_to", "");
  const title = (val("#mc_title") || "").trim();
  const text = (val("#mc_text") || "").trim();

  if (!raw)   { showToast("اختر المستقبِل", "warn"); return; }
  if (!title) { showToast("الموضوع مطلوب", "warn"); return; }
  if (!text)  { showToast("نص الرسالة مطلوب", "warn"); return; }

  const parts = String(raw).split("|");
  const u = (STATE && STATE.user) || {};

  /* يُرسَل بالمعرّفين معاً — معرّف السجل ومعرّف الحساب — فأيّهما طابق وصلت */
  const toId = parts[0] || "";
  const alt = (DB.students || []).find(x => String(x.id) === toId) ||
              (DB.teachers || []).find(x => String(x.id) === toId) ||
              (DB.users || []).find(x => String(x.id) === toId || String(x.uid) === toId);

  const rec = {
    id: "m" + Date.now(),
    title: title, text: text, ts: Date.now(),
    toId: toId,
    toUid: alt ? String(alt.uid || alt.id || "") : toId,
    toEmail: (parts[1] || (alt && (alt.email || alt.username)) || "").toLowerCase(),
    toName: parts[2] || (alt && alt.name) || "",
    fromId: String(u.uid || u.id || ""),
    fromEmail: String(u.email || "").toLowerCase(),
    fromName: u.name || "",
    read: false, type: "info"
  };

  const btn = document.querySelector('[data-action="msg-send"]');
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ الإرسال…"; }

  if (!Array.isArray(DB.site_messages)) DB.site_messages = [];
  DB.site_messages.push(rec);

  Promise.resolve(persistSet("site_messages", rec)).then(function (ok) {
    if (ok) {
      closeModal(); mount();
      showToast("أُرسلت رسالتك إلى " + (rec.toName || ""), "success");
    } else {
      if (btn) { btn.disabled = false; btn.innerHTML = ic("send", 16) + " إعادة المحاولة"; }
      showToast("لم تصل الرسالة — تحقّق من الاتصال", "warn");
    }
  });
}

/* =========================================================================
   التواصل — عبر الموقع أو واتساب
   -------------------------------------------------------------------------
   رسالة الموقع تُخزَّن في site_messages فيقرؤها المستقبِل داخل النظام،
   وواتساب يفتح المحادثة في تطبيقه برقمه المسجَّل.

   الرقم يُطبَّع قبل الاستعمال: تُنزع المسافات والرموز، ويُحوَّل الصفر
   البادئ إلى رمز الدولة — فرقم «05xxxxxxxx» لا يعمل في wa.me كما هو.
   ========================================================================= */

/* رمز الدولة يُضبط من إعدادات النظام، وإلا السعودية. الأرقام المحلية
   تبدأ بصفر ولا يقبلها واتساب، فيُستبدل الصفر برمز الدولة. */
function waCC() {
  const st = (DB.settings || {});
  const cc = String(st.waCountryCode || st.countryCode || "").replace(/[^\d]/g, "");
  return cc || "966";
}

function waNumber(raw) {
  let n = String(raw == null ? "" : raw).replace(/[^\d+]/g, "");
  if (!n) return "";
  if (n.indexOf("+") === 0)  return n.slice(1);      /* دولي صريح */
  if (n.indexOf("00") === 0) return n.slice(2);      /* دولي بصيغة 00 */
  if (n.indexOf("0") === 0)  return waCC() + n.slice(1);
  /* الأرقام الطويلة تُترك كما هي فهي دولية غالباً */
  return n.length >= 12 ? n : waCC() + n;
}

function waLink(raw, text) {
  const n = waNumber(raw);
  if (!n) return "";
  return "https://wa.me/" + n + (text ? "?text=" + encodeURIComponent(text) : "");
}

/* جهات التواصل مصنَّفةً بأدوارها */
function contactGroups() {
  const u = (STATE && STATE.user) || {};
  const role = u.role || "";
  const me = String(u.uid || u.id || "");
  const myMail = String(u.email || "").toLowerCase();

  const seen = new Set();
  const mk = (id, name, sub, phone, mail) => {
    const k = String(id || mail || name);
    if (!k || seen.has(k)) return null;
    if (String(id) === me || (myMail && String(mail || "").toLowerCase() === myMail)) return null;
    seen.add(k);
    return { id: String(id || ""), name: name || "—", sub: sub || "",
             phone: String(phone || ""), email: String(mail || "").toLowerCase() };
  };

  const groups = [];

  if (role === "student" || role === "parent") {
    const ids = myStudents().ids;
    const studs = (DB.students || []).filter(x => ids.has(String(x.id)));
    const ts = [];
    studs.forEach(st => {
      const t = (DB.teachers || []).find(x =>
        String(x.id) === String(st.teacherId) || nameKey(x.name) === nameKey(st.teacher));
      if (t) { const r = mk(t.uid || t.id, t.name, st.circle || "معلّم", t.phone, t.username); if (r) ts.push(r); }
    });
    if (ts.length) groups.push({ t: "المعلمون", icon: "teacher", list: ts });

    /* زملاء الحلقة: كان الطالب وولي الأمر لا يريان غير المعلّمين،
       فيبدو الأمر كأن قائمة التواصل ناقصة. تُحصر الحلقة بحلقات
       أبنائه فلا تنكشف حلقات المنشأة كلها. */
    const myCirIds = new Set(), myCirNames = new Set();
    studs.forEach(st => {
      if (st.circleId) myCirIds.add(String(st.circleId));
      if (st.circle)   myCirNames.add(String(st.circle));
    });

    const mates = (DB.students || [])
      .filter(x => !ids.has(String(x.id)) &&
        (myCirIds.has(String(x.circleId || "")) || myCirNames.has(String(x.circle || ""))))
      .map(x => mk(x.uid || x.id, x.name, x.circle || "زميل",
                   x.parentPhone || x.phone, x.email))
      .filter(Boolean);
    if (mates.length) groups.push({ t: "زملاء الحلقة", icon: "users", list: mates });

  } else if (role === "teacher") {
    const st = cur("students").map(x =>
      mk(x.uid || x.id, x.name, x.circle || "طالب", x.parentPhone || x.phone, x.email)).filter(Boolean);
    if (st.length) groups.push({ t: "الطلاب", icon: "users", list: st });

    /* زملاء المهنة: المعلّم كان يرى طلابه وحدهم */
    const co = cur("teachers").map(x =>
      mk(x.uid || x.id, x.name, x.mosque || x.circle || "معلّم", x.phone, x.username))
      .filter(Boolean);
    if (co.length) groups.push({ t: "المعلمون", icon: "teacher", list: co });

  } else {
    const te = cur("teachers").map(x =>
      mk(x.uid || x.id, x.name, x.mosque || "معلّم", x.phone, x.username)).filter(Boolean);
    if (te.length) groups.push({ t: "المعلمون", icon: "teacher", list: te });

    const st = cur("students").map(x =>
      mk(x.uid || x.id, x.name, x.circle || "طالب", x.parentPhone || x.phone, x.email)).filter(Boolean);
    if (st.length) groups.push({ t: "الطلاب", icon: "users", list: st });
  }

  /* الإدارة متاحة للجميع عدا الإدارة نفسها */
  if (role !== "admin" && !isMgrRole(role)) {
    const ad = (DB.users || [])
      .filter(x => x && x.active !== false && (x.role === "admin" || isMgrRole(x.role)))
      .map(x => mk(x.uid || x.id, x.name, x.role === "admin" ? "مدير" : "مشرف", x.phone, x.email))
      .filter(Boolean);
    if (ad.length) groups.push({ t: "الإدارة", icon: "shield", list: ad });
  }

  return groups;
}

window.openContacts = function () {
  const groups = contactGroups();

  if (!groups.length) {
    openModal("التواصل", "",
      `<div style="padding:30px;text-align:center">
        <strong style="display:block;margin-bottom:6px">لا توجد جهات للتواصل</strong>
        <span class="muted" style="font-size:13px">حسابك غير مرتبط بحلقة أو منشأة بعد.</span>
      </div>`, "");
    return;
  }

  const body = groups.map(g => `
    <div class="ct-group">
      <div class="ct-head">${ic(g.icon, 17)}<span>${esc(g.t)}</span></div>
      ${g.list.map(p => {
        const wa = waLink(p.phone, "السلام عليكم");
        return `<div class="ct-row">
          <span class="mini-avatar">${initials(p.name)}</span>
          <span class="ct-name">${esc(p.name)}<span class="ct-sub">${esc(p.sub)}</span></span>
          <span class="ct-acts">
            <button type="button" class="ct-b site" data-action="msg-to"
              data-id="${esc(p.id)}" data-name="${esc(p.name)}"
              title="رسالة داخل الموقع">${ic("chat", 15)} الموقع</button>
            ${wa
              ? `<button type="button" class="ct-b wa" data-action="wa-open"
                   data-url="${esc(wa)}" data-num="${esc(waNumber(p.phone))}"
                   title="واتساب: ${esc(waNumber(p.phone))}">${WA_ICON} واتساب</button>`
              : `<span class="ct-b off" title="لا يوجد رقم مسجَّل لهذه الجهة">${WA_ICON} لا رقم</span>`}
          </span>
        </div>`;
      }).join("")}
    </div>`).join("");

  /* التنسيق مضمَّن مع النافذة لا في styles.css:
     أي نسخة قديمة أو ناقصة من ملف التنسيق كانت تُسقط قواعد ct-* فتُعرض
     الصفوف block — كل عنصر تحت الآخر والأزرار مكوّمة. الإدراج هنا يجعل
     الشكل مستقلاً عن حال ملف التنسيق. */
  const CT_CSS = `<style>
    .ct-list { display: grid; gap: 18px; max-height: 460px; overflow-y: auto; padding: 2px; }
    .ct-group { display: grid; gap: 8px; }
    .ct-head { display: flex; align-items: center; gap: 7px;
      font-size: 13px; font-weight: 800; color: var(--brand-dark, #177578);
      padding-bottom: 6px; border-bottom: 1px solid var(--border-soft, #88a0a1); }
    .ct-row { display: flex !important; align-items: center; gap: 12px;
      padding: 11px 13px; border-radius: 14px;
      border: 1px solid var(--border-soft, #88a0a1); background: var(--surface, #fff); }
    .ct-row:hover { background: var(--border-soft, #85a9ab); }
    .ct-name { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px;
      font-size: 14px; font-weight: 700; }
    .ct-sub { font-size: 11.5px; font-weight: 500; color: var(--text-faint, #516969); }
    .ct-acts { display: flex; gap: 8px; flex: 0 0 auto; }
    .ct-b { display: inline-flex; align-items: center; justify-content: center; gap: 7px;
      padding: 9px 16px; border-radius: 99px; font: inherit; font-size: 13px; font-weight: 700;
      border: 1px solid transparent; cursor: pointer; white-space: nowrap; }
    .ct-b.site { background: linear-gradient(140deg, #15a2a7, #177578); color: #fff; }
    .ct-b.wa { background: linear-gradient(140deg, #118589, #0b5557); color: #fff; }
    .ct-b.off { background: var(--border-soft, #88a0a1); color: var(--text-faint, #516969); cursor: default; }
    .ct-b:hover { filter: brightness(1.07); }
    .mini-avatar { width: 38px; height: 38px; flex: 0 0 auto; border-radius: 12px;
      display: grid; place-items: center; font-weight: 800; font-size: 14px;
      background: var(--brand-soft, #67bdc0); color: var(--brand-dark, #177578); }
    @media (max-width: 520px) {
      .ct-row { flex-wrap: wrap; }
      .ct-acts { width: 100%; }
      .ct-b { flex: 1; }
    }
  </style>`;

  openModal("التواصل", "راسل عبر الموقع أو واتساب", CT_CSS + `<div class="ct-list">${body}</div>`,
    `<button class="btn btn-ghost" data-action="msg-inbox">${ic("chat", 16)} صندوق الرسائل</button>`);
};

const WA_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M17.5 14.4c-.3-.2-1.7-.9-2-1-.3-.1-.5-.2-.7.1-.2.3-.7 1-.9 1.2-.2.2-.3.2-.6.1-.3-.2-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.5-.5c.1-.2.2-.3.3-.5v-.5c-.1-.2-.7-1.6-.9-2.2-.2-.5-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2m0 1.8a8.2 8.2 0 0 1 6.7 12.9l-.2.3.6 2.2-2.3-.6-.3.2A8.2 8.2 0 1 1 12 3.8"/></svg>';

/* كل ما يمكن أن يُعنوَن به هذا الحساب.
   سجل الطالب ومستند المستخدم كيانان بمعرّفين مختلفين، والمرسِل قد يعنون
   بأيّهما — فإن طوبق بواحد فقط ضاعت الرسالة بين الاثنين. */
function myAddresses() {
  const u = (STATE && STATE.user) || {};
  const ids = new Set(), mails = new Set();

  [u.uid, u.id, u.studentId].forEach(v => { if (v) ids.add(String(v)); });
  if (u.email) mails.add(String(u.email).toLowerCase());
  if (u.loginEmail) mails.add(String(u.loginEmail).toLowerCase());
  if (u.username) mails.add(String(u.username).toLowerCase());

  /* سجلات الطلاب المرتبطة بالحساب */
  try {
    myStudents().ids.forEach(id => ids.add(String(id)));
    (DB.students || []).forEach(st => {
      if (!ids.has(String(st.id))) return;
      if (st.uid) ids.add(String(st.uid));
      if (st.email) mails.add(String(st.email).toLowerCase());
    });
  } catch (e) { softFail("myAddresses", e); }

  /* سجل المعلم المرتبط بالحساب */
  try {
    const t = myTeacherRecord && myTeacherRecord();
    if (t) {
      ids.add(String(t.id));
      if (t.uid) ids.add(String(t.uid));
      if (t.username) mails.add(String(t.username).toLowerCase());
    }
  } catch (e) { softFail("myAddresses", e); }

  return { ids, mails };
}

function myMessages() {
  const { ids, mails } = myAddresses();
  const u = (STATE && STATE.user) || {};
  const role = String(u.role || "");
  const isAdminSide = role === "admin" || role === "owner" || isMgrRole(role);

  /* سجلُّ المعلّم: رسائلُ أولياء الأمور تُوجَّه بمعرّفه في teachers لا
     بمعرّف حسابه، وهما قد يختلفان. */
  let tid = "";
  try {
    const t = myTeacherRecord();
    if (t) tid = String(t.id);
  } catch (e) { softFail("myMessages", e); }

  return dbArr("site_messages")
    .filter(m => {
      if (!m) return false;

      if (ids.has(String(m.toId || ""))) return true;
      if (ids.has(String(m.toUid || ""))) return true;
      if (m.toEmail && mails.has(String(m.toEmail).toLowerCase())) return true;

      /* موجَّهةٌ إلى معلّمٍ بمعرّف سجلّه */
      if (tid && String(m.toId || "") === tid) return true;

      /* موجَّهةٌ إلى الإدارة: كانت لا تصل أحداً لأنّ toId فيها فارغ */
      if (m.toRole) {
        if (String(m.toRole) === role) return true;
        if (m.toRole === "admin" && isAdminSide) return true;
      }

      return false;
    })
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

function msgUnread() { return myMessages().filter(m => !m.read).length; }

window.openMsgPanel = function () {
  const list = myMessages();
  const unread = list.filter(m => !m.read).length;

  const items = list.length ? list.map(m => `<button type="button"
      class="alert-item nt ${m.read ? "read" : ""}"
      data-action="msg-open" data-id="${esc(String(m.id))}">
      <div class="alert-ico ${m.type === "warn" ? "t-amber" : "t-blue"}">${ic("chat", 18)}</div>
      <div class="at">
        <strong>${esc(m.title || "رسالة")}</strong>
        <small>${esc(String(m.text || "").slice(0, 90))}${String(m.text || "").length > 90 ? "…" : ""}</small>
        <span class="nt-time">${esc(timeAgo(m.ts))}${m.fromName ? " — " + esc(m.fromName) : ""}</span>
      </div>
      ${!m.read ? `<span class="nt-dot"></span>` : ""}
    </button>`).join("")
    : `<div style="padding:34px 16px;text-align:center">
        <div class="empty-mark" style="width:56px;height:56px">${ic("chat", 40)}</div>
        <strong style="display:block;margin-bottom:6px">لا توجد رسائل</strong>
        <span class="muted" style="font-size:13px">لم تصلك أي رسائل بعد.</span>
      </div>`;

  openModal("الرسائل", unread ? toArabicDigits(unread) + " غير مقروءة" : "كل الرسائل مقروءة",
    `<div class="nt-list">${items}</div>`,
    `<button class="btn btn-primary" data-action="msg-new">${ic("send", 16)} رسالة جديدة</button>
     ${unread ? `<button class="btn btn-ghost" data-action="msg-read-all">${ic("check", 16)} تعليم الكل كمقروء</button>` : ""}`);
};

/* =========================================================================
   تعليمُ الرسالة مقروءةً — حقلُ read وحدَه (٤٣٢)
   -------------------------------------------------------------------------
   كان يُكتب السجلُّ كلُّه عبر persistSet (ومعه _o والنطاق)، والقاعدةُ لا
   تُجيز للمستلِم إلّا تغييرَ read — فتُردّ الكتابة ويبقى غيرَ مقروءٍ على
   الخادم. فيُرسَل read وحدَه دمجاً، ومن المستلِم نفسِه (أو الإدارة) فقط:
   رسالةٌ ليست له لا يُطلب تعليمُها فيُرفض.
   ========================================================================= */
function msgMarkRead(m) {
  if (!m || m.read) return;
  m.read = true;
  const u = (STATE && STATE.user) || {};
  const me = String(u.email || "").toLowerCase();
  const mine = me && String(m.toEmail || "").toLowerCase() === me;
  const admin = u.role === "admin" || u.role === "owner" || (isMgrRole(u.role));
  if (!mine && !admin) return;
  /* الرفضُ يُبلَّغ من persistFail داخل persistPatch */
  Promise.resolve(persistPatch("site_messages", m, ["read"])).catch(e => sideFail("read", e));
}
window.msgMarkRead = msgMarkRead;

function msgOpen(id) {
  const m = (DB.site_messages || []).find(x => String(x.id) === String(id));
  if (!m) return;
  if (!m.read) msgMarkRead(m);

  openModal(m.title || "رسالة",
    (m.fromName ? "من " + m.fromName + " — " : "") + timeAgo(m.ts),
    `<div class="msg-body">${esc(m.text || "")}</div>
     ${msgMediaHTML(m)}
     ${m.fromId || m.fromEmail ? `<div class="field full" style="margin-top:16px">
       <label>الرد</label>
       <input id="msg_reply" placeholder="اكتب ردّك…">
       <input type="hidden" id="msg_to" value="${esc(String(m.fromId || ""))}">
       <input type="hidden" id="msg_toMail" value="${esc(String(m.fromEmail || ""))}">
       <input type="hidden" id="msg_subj" value="${esc(String(m.title || ""))}">
     </div>` : ""}`,
    `${m.fromId || m.fromEmail ? `<button class="btn btn-primary" data-action="msg-reply">${ic("send", 16)} إرسال الرد</button>` : ""}
     <button class="btn btn-ghost" data-action="msg-back">← الرسائل</button>`);
}

function msgReply() {
  const text = (val("#msg_reply") || "").trim();
  if (!text) { showToast("اكتب نص الرد", "warn"); return; }

  const u = (STATE && STATE.user) || {};
  const rec = {
    id: "m" + Date.now(),
    title: "رد: " + (val("#msg_subj") || "رسالة"),
    text: text,
    ts: Date.now(),
    toId: val("#msg_to", ""),
    toEmail: String(val("#msg_toMail", "")).toLowerCase(),
    fromId: String(u.uid || u.id || ""),
    fromEmail: String(u.email || "").toLowerCase(),
    fromName: u.name || "",
    read: false, type: "info"
  };
  if (!Array.isArray(DB.site_messages)) DB.site_messages = [];
  DB.site_messages.push(rec);

  Promise.resolve(persistSet("site_messages", rec)).then(function (ok) {
    closeModal();
    showToast(ok ? "أُرسل ردّك" : "تعذّر إرسال الرد — تحقّق من الاتصال", ok ? "success" : "warn");
  });
}

function msgReadAll() {
  const list = myMessages().filter(m => !m.read);
  if (!list.length) { showToast("لا توجد رسائل غير مقروءة"); return; }
  list.forEach(m => msgMarkRead(m));
  window.openMsgPanel();
  showToast("عُلّمت " + toArabicDigits(list.length) + " رسالة كمقروءة");
}

/* شارة العدد على زر الرسائل في الشريط العلوي */
let MSG_SEEN = null;

function updateMsgBadge() {
  const btn = document.getElementById("btnMsg");
  if (!btn) return;
  const n = msgUnread();

  /* تنبيه عند وصول رسالة جديدة بعد أول رسم — لا عند فتح النظام،
     وإلا نبّه المستخدم بكل رسالة قديمة غير مقروءة في كل مرة. */
  if (MSG_SEEN === null) {
    MSG_SEEN = n;
  } else if (n > MSG_SEEN) {
    const fresh = myMessages().filter(m => !m.read)[0];
    showToast("رسالة جديدة" + (fresh && fresh.fromName ? " من " + fresh.fromName : ""), "info");
    MSG_SEEN = n;
  } else if (n < MSG_SEEN) {
    MSG_SEEN = n;
  }
  let b = btn.querySelector(".tb-badge");
  if (!n) { if (b) b.remove(); return; }
  if (!b) {
    b = document.createElement("span");
    b.className = "tb-badge";
    btn.appendChild(b);
  }
  b.textContent = n > 99 ? "٩٩+" : toArabicDigits(n);
}

function myStudents() {
  const u = (STATE && STATE.user) || {};
  const ids = new Set(), names = new Set();
  if (u.studentId) ids.add(String(u.studentId));

  /* أبناءٌ كُثُر: studentId مفردٌ لا يسع إلا واحداً، ووليُّ الأمر قد يكون
     له ثلاثةٌ في ثلاث حلقات. */
  if (Array.isArray(u.studentIds)) u.studentIds.forEach(x => x && ids.add(String(x)));
  const mail = String(u.email || "").toLowerCase();
  const uname = nameKey(u.name);

  dbArr("students").forEach(s => {
    const mine =
         ids.has(String(s.id))
      || (u.uid  && String(s.uid || "") === String(u.uid))
      || (mail   && String(s.email || "").toLowerCase() === mail)
      || (mail   && String(s.guardianEmail || "").toLowerCase() === mail)
      || (u.role === "parent"  && uname && nameKey(s.parent) === uname)
      || (u.role === "student" && uname && nameKey(s.name)   === uname);
    if (mine) { ids.add(String(s.id)); if (s.name) names.add(String(s.name)); }
  });
  return { ids, names };
}

/* النطاق الشخصي الكامل: حلقاتي وطلابي */
function personScope() {
  const u = (STATE && STATE.user) || {};
  const role = u.role;
  const students = dbArr("students");

  if (role === "teacher") {
    const circles = myCircles();
    const st = { ids: new Set(), names: new Set() };
    students.forEach(s => {
      const myIds = studentCircleIds(s);
      /* (D7) واسمُ الحلقة لطالبٍ لا حلقةَ بمعرّفها في سجلّه وحدَه */
      if (myIds.some(cid => circles.ids.has(cid)) ||
          ((s.circleId == null || s.circleId === "") && circles.names.has(String(s.circle || "")))) {
        st.ids.add(String(s.id));
        if (s.name) st.names.add(String(s.name));
      }
    });
    return { role, circles, students: st };
  }

  if (role === "parent" || role === "student") {
    const st = myStudents();
    const circles = { ids: new Set(), names: new Set() };
    students.forEach(s => {
      if (!st.ids.has(String(s.id))) return;
      if (s.circleId) circles.ids.add(String(s.circleId));
      if (s.circle)   circles.names.add(String(s.circle));
    });
    return { role, circles, students: st };
  }

  return null;   /* admin · supervisor — بلا حصر شخصي */
}

function personFilter(coll, rows) {
  const ps = personScope();
  if (!ps) return rows;
  const S = ps.students, C = ps.circles;
  const u = (STATE && STATE.user) || {};

  /* (D7) بالمعرّف، والاسمُ لسجلٍّ قديمٍ لا معرّفَ فيه وحدَه — كان طالبٌ يحمل اسمَ طالبي
     أو حلقةٌ تحمل اسمَ حلقتي تدخل في حصري */
  const noId = v => v == null || v === "";
  const mineByStudent = x => S.ids.has(String(x.studentId || "")) || (noId(x.studentId) && S.names.has(String(x.student || "")));
  const mineByCircle  = x => C.ids.has(String(x.circleId  || "")) || (noId(x.circleId) && C.names.has(String(x.circle  || "")));

  /* والطالبُ ووليُّ الأمر كما كانا: أبناؤه وحلقاتُهم من سجلّاتهم نفسِها */
  const tch = ps.role === "teacher";
  if (coll === "students") return rows.filter(s => S.ids.has(String(s.id)) || (!tch && S.names.has(String(s.name || ""))));
  if (coll === "circles")  return rows.filter(c => C.ids.has(String(c.id)) || (!tch && C.names.has(String(c.name || ""))));

  /* الجوائزُ قائمةُ متجرٍ لا سجلٌّ شخصيّ: جائزةُ المسجد لا studentId فيها
     ولا circleId، فكان الحصرُ الشخصيُّ يُسقطها كلَّها — ويُفتح متجرُ الطالب
     فارغاً أبداً وإن امتلأت لوحةُ الإدارة بالجوائز. تمرّ هنا، وrwdEligible
     وحدَها تحكم استحقاقَه (المسجدُ · الحلقةُ · المستوى · العمرُ · المرّات). */
  if (coll === "rewards") {
    return rows.filter(x => !x || mineByStudent(x) || mineByCircle(x) ||
      (!x.studentId && !x.student && !x.circleId && !x.circle));
  }

  if (coll === "plans" || coll === "delays" || coll === "recitations" ||
      coll === "exams" || coll === "attendance" || coll === "reviews") {
    /* تقييمُ الإدارة للمعلّم يسكن reviews بلا طالبٍ ولا حلقة، فيُنسب إلى
       صاحبه بـ teacherId — وإلا حجبه الحصرُ الشخصيُّ عن المعلّم نفسِه
       فلا يرى تقييمَه. ولا يرى بهذا تقييمَ غيره: المطابقةُ بسجلّه هو. */
    const myTid = (ps.role === "teacher")
      ? String((myTeacherRecord() || {}).id || "") : "";
    const mineByTeacher = x => !!myTid && x && x.kind === "teacherRating" &&
      String(x.teacherId || "") === myTid;
    /* واختبارٌ وُجِّه إليّ مشرفاً ولو من حلقةٍ غيرِ حلقاتي (٤٥٧) */
    const _uid = String(ps.uid || meUser().uid || "");
    const mineAsExaminer = x => coll === "exams" && !!_uid && x && Array.isArray(x.examinerUids) &&
      x.examinerUids.indexOf(_uid) > -1;
    return rows.filter(x => mineByStudent(x) || mineByCircle(x) || mineByTeacher(x) || mineAsExaminer(x));
  }

  if (coll === "teachers") {
    const rec = myTeacherRecord();
    if (ps.role === "teacher") return rows.filter(t => rec && String(t.id) === String(rec.id));
    /* ولي الأمر يرى معلمي أبنائه فقط */
    const teacherNames = new Set();
    dbArr("students").forEach(s => {
      if (S.ids.has(String(s.id)) && s.teacher) teacherNames.add(String(s.teacher));
    });
    dbArr("circles").forEach(c => {
      if (C.ids.has(String(c.id)) && c.teacher) teacherNames.add(String(c.teacher));
    });
    return rows.filter(t => teacherNames.has(String(t.name || "")));
  }

  if (coll === "notifications" || coll === "site_messages") {
    const mail = String(u.email || "").toLowerCase();
    return rows.filter(n => {
      const targeted = (n.toId != null && n.toId !== "") || n.toEmail;
      if (!targeted) return true;                       /* إشعار عام للجميع */
      if (n.toEmail && mail && String(n.toEmail).toLowerCase() === mail) return true;
      return S.ids.has(String(n.toId || "")) || (u.uid && String(n.toId) === String(u.uid));
    });
  }

  /* بيانات مرجعية (المجمعات · المساجد · البرامج · المستويات …) تبقى مرئية
     لأن الواجهة تعرض أسماءها داخل بطاقات الطالب والخطة. */
  return rows;
}

/* =========================================================================
   مرشّح المستوى
   -------------------------------------------------------------------------
   cur هي بوّابة القراءة: مئةٌ وثمانية عشر موضعاً تمرّ بها. فحصرُ النطاق
   هنا يسري على النظام كلّه بلا تعديل شاشةٍ واحدة.

   ومن كان على مستوى المسجد لا يرى إلا ما يخصّه — لا لأن الشاشة تُخفيه بل
   لأن البيانات لم تصله. */

/* =========================================================================
   levelFilter — تُحيل إلى facilityFilter
   -------------------------------------------------------------------------
   كان في النظام مرشّحان متوازيان يحسبان النطاق كلٌّ بطريقته: هذا يقرأ
   myScope، وذاك يقرأ userScopeOf. ويجريان معاً في cur، فما نجا من أحدهما
   أوقعه الآخر — واختفت المساجدُ الأربعة وإن ظهر عددُها في التبويب.

   facilityFilter أقدمُ وأشمل: تعرف الحلقاتِ والخططَ والحضورَ والتسميع.
   فتُترك وحدها، وهذه تُحيل إليها لئلّا تنكسر مواضعُ تناديها.
   ========================================================================= */
function levelFilter(coll, list) {
  return list;                 /* الحصرُ كلُّه في facilityFilter */
}

/* المؤرشَفُ يخرج من القوائم العاملة ولا يخرج من قاعدة البيانات: سجلُّه
   قائمٌ وخططُه وواجباتُه موصولةٌ به، ويُقرأ من قسم الأرشيف في الإعدادات
   ويُعاد منه. والاستثناءُ للأرشيف نفسِه وإلّا لم يرَ ما يعرضه.

   التصريحُ قبل cur لا بعدها: let لا تُرفع قيمتُها، فقراءتُها قبل سطرها
   ترمي خطأً لو استُدعيت cur أثناء تحميل الملف. */
var ARCHIVE_VIEW = false;

/* حفظُ نتائج القراءة أثناء الرسم (٤٢٥): الشاشةُ الواحدةُ تستدعي cur على
   المجموعة نفسِها مئاتِ المرّات، وكلُّ نداءٍ يُعيد الترشيحَ كلَّه.
   يُفعَّل أثناء بناء الشاشة في mount وحدَه، ويُفرَّغ مع كلّ حفظٍ أو حذف،
   ويُعاد الحسابُ إن تبدّلت المجموعةُ أو طولُها أو وضعُ الأرشيف.
   ويُردّ نسخةً لا الأصل، فلا يُفسد نداءٌ يرتّب نتيجتَه ما يأخذه غيرُه. */
var CUR_MEMO = null;

function cur(coll) {
  const raw = Array.isArray(DB[coll]) ? DB[coll] : [];
  if (CUR_MEMO) {
    const m = CUR_MEMO[coll];
    if (m && m.raw === raw && m.n === raw.length && m.av === ARCHIVE_VIEW) {
      return m.same ? raw : m.copy.slice();
    }
  }
  /* termViewFilter: الحضور والتسميع بالفترة المعروضة — لا تختلط الفترات */
  let out = personFilter(coll, facilityFilter(coll, levelFilter(coll, archiveFilter(coll,
    termViewFilter(coll, raw)))));
  /* (٧١١) فترةٌ معروضةٌ غيرُ فترة العمل: بياناتُ طلابها ومعلّميها وحلقاتها الدراسية من لقطتها */
  if ((coll === "students" || coll === "teachers" || coll === "circles")) {
    out = enrollOverlay(coll, out);
  }
  if (CUR_MEMO && Array.isArray(out)) {
    const same = out === raw;
    CUR_MEMO[coll] = { raw, n: raw.length, av: ARCHIVE_VIEW, same, copy: same ? null : out.slice() };
  }
  return out;
}

function archiveFilter(coll, list) {
  /* (E16) وفي وضع الأرشيف تبقى المستبدَلةُ مقروءةً، لكنّ الحاليةَ تتقدّمها: كلُّ بحثٍ
     بـ cur("plans").find كان يأخذ المستبدلةَ إن سبقت في الترتيب، فيُكتب النقضُ عليها */
  if (ARCHIVE_VIEW) {
    if (coll === "plans" && list.some(x => x && x.superseded === true)) {
      return list.filter(x => !x || x.superseded !== true).concat(list.filter(x => x && x.superseded === true));
    }
    return list;
  }
  /* الخطةُ المستبدَلة بخطةٍ أُسندت بعدها لا تُقرأ — تبقى في السجلّ ولا تُحذف */
  if (coll === "plans") return list.filter(x => !x || x.superseded !== true);
  if (coll !== "students" && coll !== "teachers") return list;
  return list.filter(x => !x || x.archived !== true);
}

/* لوحة التنبيهات — كانت مفقودة فكان زر الجرس بلا وظيفة */
/* =========================================================================
   مولّد التنبيهات
   -------------------------------------------------------------------------
   لوحة التنبيهات كانت تعمل وتفتح فارغة أبداً: مجموعة notifications يكتبها
   أربعة مواضع إدارية يدوية فقط، ولا حدث في النظام يولّد تنبيهاً.

   الفحص هنا يجري عند فتح الصفحة لا بمستمعات دائمة، لأن النظام كلّه يقرأ
   البيانات مرة واحدة عند التحميل — ومستمع دائم لكل حدث يضاعف القراءات
   بلا داعٍ.

   ولئلا يتكرّر التنبيه كل مرة، لكلّ حدث مفتاح ثابت (key) يُبنى من نوعه
   وموضوعه وتاريخه، فيُكتب مرة واحدة مهما أُعيد الفحص.
   ========================================================================= */

/* التنبيه يخصّ شخصاً بعينه: toId معرّفه، أو toRole دورٌ كامل */
function notifyKey(k) {
  return (DB.notifications || []).some(n => String(n.key || "") === String(k));
}

function pushNotif(rec) {
  if (!rec || !rec.key || notifyKey(rec.key)) return false;
  if (!Array.isArray(DB.notifications)) DB.notifications = [];

  const full = Object.assign({
    id: "nt" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    ts: Date.now(), read: false, type: "info", auto: true
  }, rec);

  DB.notifications.push(full);
  /* =======================================================================
     تنبيهُ النظام التلقائيّ لا يُكتب من جلسةٍ لا تملك كتابتَه
     -----------------------------------------------------------------------
     «تعذّر الحفظ — دورُك «teacher» لا يملك حفظَ هذا السجلّ» مع كلّ فتحةٍ
     وكلّ تحديث: فحوصُ الإقلاع تولّد تنبيهاتٍ تلقائيّةً (auto) وتكتبها في
     notifications. وهي تنبيهاتُ نظامٍ لم يطلبها المعلّم، فيردُّها الخادمُ
     ويُرفع في وجهه تحذيرٌ عن كتابةٍ ليست من عمله — ويتكرّر مع كلّ رسم.

     فالتنبيهُ يبقى في الذاكرة فيراه صاحبُه في جلسته كما كان، ولا تُحاوَل
     كتابتُه إلّا ممّن يملكها. ورقعةُ ٢٠٩ حصرت ترحيلَ الأمس ورصدَ الإجازات
     وأغفلت هذا الموضعَ، وهو مصدرُ التكرار الذي بقي.
     ======================================================================= */
  /* وتنبيهُ إجراءٍ صريحٍ من المستخدم (byUser) يُكتب ولو كانت الجلسةُ جلسةَ
     معلّم: هو من عمله اليوميّ لا من فحوص النظام — كبلوغ الطالبِ سورةً
     جديدةً بعد اعتماد تسميعه — والقواعدُ تُجيز للمعلّم كتابتَه. ولولا هذا
     لبقي التنبيهُ في جهازه ولم يصل الإدارةَ أبداً. */
  if (!full.byUser && !maySysWrite()) return true;
  persistSet("notifications", full);
  return true;
}

/* اليوم بصيغة السجلات */
function notifToday() {
  try { return attDate(); } catch (e) { return todayISO(); }
}


/* =========================================================================
   الأحداث السبعة
   ========================================================================= */
/* =========================================================================
   تنبيهات البيانات الناقصة
   -------------------------------------------------------------------------
   كانت الملاحظات محشورةً في صفحاتها: «طالبٌ بلا حلقة» في صفحة الخطط،
   و«معلّمٌ بلا أجر» في صفحة المعلّمين، و«خطةٌ غير مرتبطة» في الخطط. فمن لم
   يفتح تلك الصفحة بعينها لم يعلم بالنقص، وقد يمضي الشهر والطالب لا يُحضَّر
   ولا يُسمَّع لأن أحداً لم يمرّ على الصفحة التي تشكو.

   الجرس يجمعها: يُفحص النقص مرّةً ويُبلَّغ به حيث يُنظر.

   ولا تتكرّر: المفتاح ثابتٌ لكلّ حالةٍ في يومها، فيُبلَّغ مرّةً حتى يُصلَح
   أو يبدأ يومٌ جديد.
   ========================================================================= */

/* الأعداد تُختصر في نصٍّ مقروء: خمسة أسماء ثم «وغيرهم» */
function nmList(arr, n) {
  const k = n || 4;
  const names = arr.slice(0, k).map(x => x.name || "—").join(" · ");
  return arr.length > k
    ? names + " و" + toArabicDigits(arr.length - k) + " غيرهم"
    : names;
}

function scanDataGaps() {
  

  const day = notifToday();
  let made = 0;
  const fire = (key, title, text, type) => {
    /* نقصُ البيانات شأنٌ إداريّ: كان toRole فارغاً، والفراغُ يُعدّ «بلا
       وجهة» فتصل الطالبَ ووليَّه تنبيهاتُ «معلّمون بلا أجر». */
    if (pushNotif({ key: key + "|" + day, toRole: "admin", title, text,
                    type: type || "warn", label: "نقص بيانات" })) made++;
  };

  /* ---------- الطلاب ---------- */
  const studs = (cur("students") || []).filter(s => s && s.status !== "متوقف");

  const noCircle = studs.filter(s => !s.circleId && (!s.circle || s.circle === "—"));
  if (noCircle.length) {
    fire("gap-stu-circle", "طلابٌ بلا حلقة",
      toArabicDigits(noCircle.length) + " طالباً بلا حلقة: " + nmList(noCircle) +
      " — لا يظهرون في تحضير أحد ولا يُسمَّع لهم.");
  }

  const noPlan = studs.filter(s => {
    if (!s.circleId) return false;             /* بلا حلقة: نُبّه به أعلاه */
    return !(cur("plans") || []).some(p =>
      String(p.studentId) === String(s.id) ||
      (p.student && nameKey(p.student) === nameKey(s.name)));
  });
  if (noPlan.length) {
    fire("gap-stu-plan", "طلابٌ بلا خطة",
      toArabicDigits(noPlan.length) + " طالباً بلا خطة قرآنية: " + nmList(noPlan) +
      " — لا يُولَّد لهم واجب.");
  }

  const noParent = studs.filter(s => !s.parent && !s.phone);
  if (noParent.length) {
    fire("gap-stu-phone", "طلابٌ بلا رقم تواصل",
      toArabicDigits(noParent.length) + " طالباً بلا جوال وليّ أمر: " + nmList(noParent) +
      " — لا تصلهم رسائل الغياب.", "info");
  }

  /* ---------- المعلّمون ---------- */
  const teachers = (cur("teachers") || []).filter(t => t && t.active !== false);

  const noPay = teachers.filter(t =>
    t.payType !== "volunteer" &&
    !(Number(t.salary) || Number(t.wage) || Number(t.hourRate)));
  if (noPay.length) {
    fire("gap-tch-pay", "معلّمون بلا أجر مسجَّل",
      toArabicDigits(noPay.length) + " معلّماً بلا أجر: " + nmList(noPay) +
      " — يُحسب مسيّرهم صفراً.");
  }

  const noTchCircle = teachers.filter(t => {
    if (t.circleId || (t.circle && t.circle !== "—")) return false;
    /* المساعد له حلقةٌ يعمل فيها وإن لم تكن باسمه */
    return !(cur("circles") || []).some(c =>
      Array.isArray(c.assistants) && c.assistants.indexOf(String(t.id)) > -1);
  });
  if (noTchCircle.length) {
    fire("gap-tch-circle", "معلّمون بلا حلقة",
      toArabicDigits(noTchCircle.length) + " معلّماً بلا حلقة: " + nmList(noTchCircle) + ".", "info");
  }

  /* ---------- الحلقات ---------- */
  const circles = (cur("circles") || []).filter(c => c && c.status !== "متوقف");

  const noTeacher = circles.filter(c => !c.teacherId && (!c.teacher || c.teacher === "—"));
  if (noTeacher.length) {
    fire("gap-cir-teacher", "حلقاتٌ بلا معلّم",
      toArabicDigits(noTeacher.length) + " حلقةً بلا معلّم: " + nmList(noTeacher) +
      " — لا يُحضَّر طلابها.");
  }

  const noDays = circles.filter(c => {
    const d = daysToArray(c.days);
    return !d.length;
  });
  if (noDays.length) {
    fire("gap-cir-days", "حلقاتٌ بلا أيام",
      toArabicDigits(noDays.length) + " حلقةً بلا أيام محدَّدة: " + nmList(noDays) +
      " — لا تُولَّد لطلابها واجبات.");
  }

  /* ---------- الخطط ---------- */
  const orphan = (cur("plans") || []).filter(p => p && !p.studentId && p.student);
  if (orphan.length) {
    fire("gap-plan-link", "خططٌ غير مرتبطة بطالب",
      toArabicDigits(orphan.length) + " خطةً باسم طالبٍ بلا معرّف — أعِد حفظها لتُربط.");
  }

  const noLevel = (cur("plans") || []).filter(p => p && p.studentId && !p.levelId);
  if (noLevel.length) {
    fire("gap-plan-level", "خططٌ بلا مستوى",
      toArabicDigits(noLevel.length) + " خطةً بلا مستوى مرتبط — لا يُقاس تقدّمها ولا تُرقّى.", "info");
  }

  /* ---------- المستويات والبرامج ---------- */
  const noQty = (cur("levels") || []).filter(l => l && l.status !== "موقوف" && !Number(l.qty));
  if (noQty.length) {
    fire("gap-lv-qty", "مستوياتٌ بلا مقدار",
      toArabicDigits(noQty.length) + " مستوىً بلا مقدار مطلوب: " + nmList(noQty) +
      " — لا يُعرف متى يُتمّه الطالب.", "info");
  }

  /* ---------- الإعدادات ---------- */
  if (!(cur("terms") || []).length) {
    fire("gap-no-term", "لا فترة دراسية",
      "لم تُنشأ فترةٌ بعد — السجلات تُحفظ بلا نسبةٍ إلى دورة، فلا تُفرز التقارير بينها.");
  } else if (!activeTerm()) {
    fire("gap-no-active-term", "لا فترة نشطة",
      "لا فترةَ مفعَّلة — فعّل واحدةً لتُوسم بها السجلات الجديدة.");
  }

  return made;
}

function scanNotifications() {
  try {
    const today = notifToday();
    let made = 0;

    /* ---------- ١) حساب جديد ينتظر الاعتماد → الإدارة ---------- */
    made += notifScanPending();

    /* ---------- ٢) رسالة جديدة → المستقبِل ---------- */
    made += notifScanMessages();

    /* ---------- ٣) طالب غاب اليوم → المعلم وولي الأمر ---------- */
    made += notifScanAbsent(today);

    /* ---------- ٤) ثلاث مرات تأخير في أسبوع → المشرف ---------- */
    made += notifScanLate();

    /* ---------- ٥) خطة متأخرة عن جدولها → المعلم ---------- */
    made += notifScanPlanLag();

    /* ---------- ٦) اختبار ينتظر الاعتماد → الإدارة ---------- */
    made += notifScanExams();

    /* ---------- ٧) معلّم لم يسجّل حضوره → الإدارة ---------- */
    made += notifScanNoPunch(today);
    return made;
  } catch (e) {
    console.warn("scanNotifications:", e);
    return 0;
  }
}

/* (٧٦٢) حساب جديد ينتظر الاعتماد → الإدارة — من scanNotifications، يُرجع عددَ ما أُنشئ */
function notifScanPending() {
  let made = 0;
  (DB.users || []).forEach(u => {
    if (!u) return;
    const pending = u.pending === true || (u.active === false && !u.approvedAt);
    if (!pending) return;
    made += pushNotif({
      key: "pending|" + u.id,
      toRole: "admin",
      title: "حساب ينتظر الاعتماد",
      text: (u.name || u.email || "حساب جديد") + " سجّل دخوله ولم يُعتمد بعد.",
      type: "warn", label: "اعتماد"
    }) ? 1 : 0;
  });
  return made;
}

/* (٧٦٢) رسالة جديدة → المستقبِل — من scanNotifications، يُرجع عددَ ما أُنشئ */
function notifScanMessages() {
  let made = 0;
  (DB.site_messages || []).forEach(m => {
    if (!m || m.read) return;
    const to = String(m.toId || m.toUid || "");
    if (!to) return;
    made += pushNotif({
      key: "msg|" + m.id,
      toId: to,
      title: "رسالة جديدة",
      text: (m.fromName ? "من " + m.fromName + ": " : "") +
            String(m.text || m.title || "").slice(0, 90),
      type: "info", label: "رسالة"
    }) ? 1 : 0;
  });
  return made;
}

/* (٧٦٢) طالب غاب اليوم → المعلم وولي الأمر — من scanNotifications، يُرجع عددَ ما أُنشئ */
function notifScanAbsent(today) {
  let made = 0;
  (DB.attendance || []).forEach(a => {
    if (!a || a.staffId) return;                 /* سجل دوام موظف لا طالب */
    if (String(a.date) !== String(today)) return;
    if (a.status !== "غائب") return;

    const st = (DB.students || []).find(x => String(x.id) === String(a.studentId));
    if (!st) return;

    /* المعلم */
    if (st.teacherId) {
      made += pushNotif({
        key: "absent|" + a.studentId + "|" + a.date,
        toId: String(st.teacherId),
        title: "غياب اليوم",
        text: (st.name || "طالب") + " غائب اليوم في " + (st.circle || "حلقته") + ".",
        type: "danger", label: "غياب"
      }) ? 1 : 0;
    }

    /* ولي الأمر: حسابه مرتبط بالطالب عبر studentId */
    const guardian = (DB.users || []).find(x =>
      x && x.role === "parent" && String(x.studentId || "") === String(st.id));
    if (guardian) {
      made += pushNotif({
        key: "absentP|" + a.studentId + "|" + a.date,
        toId: String(guardian.uid || guardian.id),
        title: "غياب ابنك اليوم",
        text: (st.name || "الطالب") + " لم يحضر حلقة اليوم.",
        type: "danger", label: "غياب"
      }) ? 1 : 0;
    }
  });
  return made;
}

/* (٧٦٢) ثلاث مرات تأخير في أسبوع → المشرف — من scanNotifications، يُرجع عددَ ما أُنشئ */
function notifScanLate() {
  let made = 0;
  const weekAgo = isoLocal(new Date(Date.now() - 7 * 86400000));
  const lateBy = {};
  (DB.attendance || []).forEach(a => {
    if (!a || a.staffId || a.status !== "متأخر") return;
    if (String(a.date || "") < weekAgo) return;
    const k = String(a.studentId || "");
    if (!k) return;
    (lateBy[k] = lateBy[k] || []).push(a.date);
  });

  Object.keys(lateBy).forEach(sid => {
    if (lateBy[sid].length < 3) return;
    const st = (DB.students || []).find(x => String(x.id) === String(sid));
    if (!st) return;

    /* المفتاح بأحدث تاريخ: يتجدّد التنبيه إن تكرّر التأخّر لاحقاً */
    const last = lateBy[sid].slice().sort().pop();
    made += pushNotif({
      key: "late3|" + sid + "|" + last,
      toRole: "supervisor",
      title: "تأخّر متكرّر",
      text: (st.name || "طالب") + " تأخّر " + lateBy[sid].length +
            " مرات خلال أسبوع في " + (st.circle || "حلقته") + ".",
      type: "warn", label: "متابعة"
    }) ? 1 : 0;
  });
  return made;
}

/* (٧٦٢) خطة متأخرة عن جدولها → المعلم — من scanNotifications، يُرجع عددَ ما أُنشئ */
function notifScanPlanLag() {
  let made = 0;
  (DB.plans || []).forEach(p => {
    if (!p) return;
    const total = Number(p.hifzTotal) || 0;
    const done = Number(p.hifzDone) || 0;
    if (!total) return;

    /* التأخّر: مضى من المدة أكثر ممّا أُنجز بفارق الربع فأكثر */
    const start = Number(p.startTs) || Number(p.ts) || 0;
    const weeks = Number(p.weeks) || 0;
    if (!start || !weeks) return;

    const elapsed = (Date.now() - start) / (7 * 86400000);
    const expected = Math.min(1, elapsed / weeks);
    const actual = done / total;
    if (expected - actual < 0.25) return;

    const st = (DB.students || []).find(x => String(x.id) === String(p.studentId));
    const tid = (st && st.teacherId) || p.teacherId;
    if (!tid) return;

    /* أسبوعياً لا يومياً: مفتاح بأسبوع السنة */
    const wk = Math.floor(Date.now() / (7 * 86400000));
    made += pushNotif({
      key: "planLate|" + p.id + "|" + wk,
      toId: String(tid),
      title: "خطة متأخرة",
      text: (p.student || (st && st.name) || "طالب") + ": أُنجز " +
            Math.round(actual * 100) + "٪ والمتوقّع " +
            Math.round(expected * 100) + "٪.",
      type: "warn", label: "خطة"
    }) ? 1 : 0;
  });
  return made;
}

/* (٧٦٢) اختبار ينتظر الاعتماد → الإدارة — من scanNotifications، يُرجع عددَ ما أُنشئ */
function notifScanExams() {
  let made = 0;
  (DB.exams || []).forEach(e => {
    if (!e || (e.stage || "") !== "await-ok") return;
    made += pushNotif({
      key: "examOk|" + e.id,
      toRole: "admin",
      title: "اختبار ينتظر الاعتماد",
      text: (e.student || "طالب") + " رُصدت درجاته وينتظر اعتماد الإدارة.",
      type: "info", label: "اختبار"
    }) ? 1 : 0;
  });
  return made;
}

/* (٧٦٢) معلّم لم يسجّل حضوره → الإدارة — من scanNotifications، يُرجع عددَ ما أُنشئ */
function notifScanNoPunch(today) {
  let made = 0;
  const punched = {};
  (DB.attendance || []).forEach(a => {
    if (a && a.staffId && String(a.date) === String(today)) punched[String(a.staffId)] = 1;
  });

  (DB.teachers || []).forEach(t => {
    if (!t || t.active === false) return;
    if (!t.unitId) return;              /* بلا وحدة دوام: لا دوام يُنتظر */
    if (punched[String(t.id)]) return;

    made += pushNotif({
      key: "noPunch|" + t.id + "|" + today,
      toRole: "admin",
      title: "لم يسجّل حضوره",
      text: (t.name || "معلّم") + " لم يسجّل حضوره اليوم.",
      type: "warn", label: "دوام"
    }) ? 1 : 0;
  });
  return made;
}

/* =========================================================================
   تنبيهاتي — دالّةٌ واحدة لكلّ الشاشات
   -------------------------------------------------------------------------
   كانت هنا نسخةٌ ثانية تُرجع كلَّ تنبيهٍ بلا وجهةٍ لأيّ داخل: فتنبيهُ
   الإدارة «حساب ينتظر الاعتماد» يصل الطالبَ ووليَّ أمره. ولا تفرز بالطالب،
   فيرى وليُّ الأمر ما يخصّ أبناءَ غيره.

   وُحّدت على myNotifs: تفرز بالمعرّف والدور والطالب، والعامُّ فيها للطالب
   ووليّه وحدهما.
   ========================================================================= */
/* تنبيهُ «تحضير اليوم لم يكتمل» — كان شريطاً في لوحة المعلّم فنُقل إلى
   جرس التنبيهات بطلبٍ صريح. وهو تنبيهٌ محسوبٌ لا مخزَّن: يُبنى من حال
   اليوم عند كلّ فتحٍ ولا يُكتب في قاعدة البيانات، فيختفي وحدَه متى اكتمل
   التحضير. ويُعلَّم بـ virtual ليتخطّاه ما يكتب في السجلّ. */
function tchAttNotif() {
  try {
    if (!STATE || STATE.iface !== "teacher") return null;
    const students = inWorkCircle(cur("students"));
    const total = students.length;
    if (!total) return null;

    const map = attMap(todayISO(), attCircle());
    const left = total - students.filter(s => map[String(s.id)]).length;
    if (left <= 0) return null;

    return {
      id: "virt-tch-att", virtual: true, read: false,
      key: "tch-att", kind: "info", type: "info",
      title: "تحضير اليوم لم يكتمل",
      text: "باقي " + toArabicDigits(left) + " من " + toArabicDigits(total) + " طالباً.",
      ts: Date.now()
    };
  } catch (e) { return null; }
}

function myNotifications() {
  const list = myNotifs();
  const v = tchAttNotif();
  return v ? [v].concat(list) : list;
}

/* شارة العدد على زر الجرس */
function updateNotifBadge() {
  const btn = document.getElementById("btnNotif");
  if (!btn) return;
  const n = myNotifications().filter(x => !x.read).length;

  let dot = btn.querySelector(".dot-badge");
  if (!n) { if (dot) dot.remove(); return; }
  if (!dot) {
    dot = document.createElement("span");
    dot.className = "dot-badge";
    btn.appendChild(dot);
  }
  dot.textContent = n > 99 ? "99+" : n;
}

window.notifMarkAllRead = function () {
  let n = 0;
  myNotifications().forEach(x => {
    if (x.read) return;
    /* المحسوبُ لا يُكتب في السجلّ: ليس سجلّاً أصلاً */
    if (x.virtual) return;
    x.read = true;
    notifPersistRead(x);
    n++;
  });
  updateNotifBadge();
  showToast(n ? "عُلّمت " + n + " تنبيهاً كمقروء" : "لا تنبيهات غير مقروءة", "success");
  openNotifPanel();
};

/* =========================================================================
   وجهة التنبيه
   -------------------------------------------------------------------------
   التنبيه يصف مشكلة ولا يوصّل إليها: «حساب ينتظر الاعتماد» و«اختبار ينتظر
   الاعتماد» و«لم يسجّل حضوره» — كلها تُقرأ ثم يبحث المستخدم بنفسه.
   المفتاح (key) يحمل نوع الحدث ومعرّف صاحبه، فمنه تُشتقّ الوجهة.
   ========================================================================= */
function notifTarget(n) {
  if (!n) return null;

  /* طابورُ الرفع يُنقر ليُرفع: يُعدّ هدفاً ليكون قابلاً للنقر */
  if (n.action === "offq") return { kind: "offq" };

  const key = String(n.key || "");
  const kind = key.split("|")[0];
  const id = key.split("|")[1] || "";

  const T = {
    /* تنبيهات النقص تُوصِّل إلى موضع إصلاحه: القولُ بلا سبيلٍ إليه لا ينفع */
    "gap-stu-circle":     { page: "students", label: "فتح الطلاب" },
    "gap-stu-plan":       { page: "plans",    label: "فتح الخطط" },
    "gap-stu-phone":      { page: "students", label: "فتح الطلاب" },
    "gap-tch-pay":        { page: "teachers", label: "فتح المعلّمين" },
    "gap-tch-circle":     { page: "teachers", label: "فتح المعلّمين" },
    "gap-cir-teacher":    { page: "circles",  label: "فتح الحلقات" },
    "gap-cir-days":       { page: "circles",  label: "فتح الحلقات" },
    "gap-plan-link":      { page: "plans",    label: "فتح الخطط" },
    "gap-plan-level":     { page: "plans",    label: "فتح الخطط" },
    "gap-lv-qty":         { page: "settings", label: "فتح الإعدادات" },
    "gap-no-term":        { page: "settings", label: "فتح الإعدادات" },
    "gap-no-active-term": { page: "settings", label: "فتح الإعدادات" },

    pending:  { page: "admin/users",         label: "فتح الحساب" },
    examOk:   { page: "admin/exams-record",  label: "فتح الاختبار" },
    noPunch:  { page: "admin/duty",          label: "فتح الدوام" },
    "tch-att": { page: "teacher/attendance", label: "فتح التحضير" },
    absent:   { page: "teacher/attendance",  label: "فتح التحضير" },
    absentP:  { page: "teacher/attendance",  label: "فتح التحضير" },
    late3:    { page: "teacher/attendance",  label: "فتح التحضير" },
    planLate: { page: "teacher/plans",       label: "فتح الخطة" },
    msg:      { page: "",                    label: "فتح الرسالة" }
  };

  const t = T[kind];
  return t ? { kind, id, page: t.page, label: t.label } : null;
}

window.notifOpen = function (notifId) {
  /* التنبيهُ المحسوب ليس في DB، فيُفتح من حسابه مباشرةً */
  if (String(notifId).indexOf("virt-") === 0) {
    const v = tchAttNotif();
    const tv = v ? notifTarget(v) : null;
    closePanel();
    if (tv && tv.page) go(tv.page);
    return;
  }

  const n = (DB.notifications || []).find(x => String(x.id) === String(notifId));
  if (!n) return;

  /* طابورُ الرفع: الضغطُ عليه يرفعه — لا يُعلَّم مقروءاً ولا يُفتح شاشةً،
     فهو حالةٌ قائمةٌ لا خبرٌ مضى. */
  if (n.action === "offq") {
    closePanel();
    try { window.offqFlush(); } catch (e) { softFail("notifOpen", e); }
    return;
  }

  /* يُعلَّم مقروءاً بمجرّد فتحه: النقر عليه هو الاطّلاع */
  if (!n.read) { n.read = true; persistSet("notifications", n); }

  const t = notifTarget(n);
  if (!t) { closePanel(); return; }

  closePanel();
  try { updateNotifBadge(); } catch (e) { softFail("notifOpen", e); }

  /* الرسالة تُفتح في صندوقها لا في صفحة */
  if (t.kind === "msg") {
    if (typeof window.openMsgPanel === "function") window.openMsgPanel();
    return;
  }

  /* الحساب المعلّق: تُفتح بطاقته مباشرةً بدل البحث عنه في القائمة */
  if (t.kind === "pending" && t.id && typeof window.userView === "function") {
    go(t.page);
    setTimeout(() => { try { window.userView(t.id); } catch (e) { softFail("notifOpen", e); } }, 260);
    return;
  }

  if (t.page) go(t.page);
};

function openNotifPanel() {
  const tint = { success: "b-green", warn: "b-amber", info: "b-blue", danger: "b-red" };
  /* كانت تعرض كل التنبيهات لكل مستخدم — بما فيها الموجَّهة لغيره */
  const list = myNotifications().slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const unread = list.filter(x => !x.read).length;
  const body = list.length
    ? list.map(n => {
        /* كانت البطاقة عرضاً جامداً: تقول «حساب ينتظر الاعتماد» ولا
           تُوصِّل إليه، فيبحث عنه المستخدم بنفسه. */
        const go = notifTarget(n);
        return `<div class="alert-item${go ? " alert-go" : ""}${n.read ? " read" : ""}"
          ${go ? `onclick="window.notifOpen('${jsAttr(n.id)}')" role="button" tabindex="0"` : ""}>
        <div class="alert-ico">${ic("info", 17)}</div>
        <div class="at"><strong>${esc(n.title || "تنبيه")}</strong><small>${esc(n.text || "")}</small>
          ${go ? `<span class="alert-cta">${esc(go.label)}</span>` : ""}</div>
        ${n.type ? badge(n.label || "", tint[n.type] || "b-gray") : ""}
        ${n.ts ? `<span class="alert-time">${new Date(n.ts).toLocaleDateString("ar")}</span>` : ""}
      </div>`; }).join("")
    : `<div class="empty"><div class="empty-mark">${ic("bell", 42)}</div>
        <h4>لا توجد تنبيهات</h4><p>ستظهر التنبيهات هنا فور صدورها.</p></div>`;

  openPanel(`<div class="panel-back" data-action="close-panel"></div>
    <aside class="side-panel" data-stop>
      <div class="panel-head">
        <h3>التنبيهات</h3>
        <div class="ph-sub">${list.length ? list.length + " تنبيهاً" + (unread ? " · " + unread + " غير مقروء" : "") : "لا جديد"}</div>
        ${unread ? `<button class="btn btn-ghost btn-sm" onclick="window.notifMarkAllRead()"
          style="margin-top:8px">تعليم الكل كمقروء</button>` : ""}
        <button class="modal-close" data-action="close-panel">${ic("x", 18)}</button>
      </div>
      <div class="panel-body">${body}</div>
    </aside>`);
  requestAnimationFrame(() => runAnimations($("#panelRoot")));
}

/* =========================================================
   PAGE REGISTRY
   ========================================================= */
const PAGES = {
  /* المشرف له لوحتُه: لوحةُ المدير تعرض إحصاءَ المجمّع وأرقامَه المالية */
  "admin/dashboard": function () {
    const r = meUser().role || "";
    /* مديرُ المجمّع وحدَه له لوحتُه بالشكل المطلوب، وغيرُه كما كان */
    if (isComplexMgr(r)) return cxMgrDashboard();
    /* ومديرُ المسجد بالشكل نفسه — والمشرفُ ومديرُ النظام كما كانا */
    if (r === "mosqueManager") return cxMgrDashboard("mosque");
    return isMgrRole(r) ? supervisorDashboard() : adminDashboard();
  }, "admin/complexes": function () {
    /* العنوانُ المباشرُ يتجاوز القائمة — الحارسُ هنا (٤٥٤) */
    if (!canDo("complexes")) return financeDenied("المجمّعات التعليمية",
      "إدارةُ المجمّعات لمدير النظام ولمدير المجمّع.");
    return adminComplexes();
  },
  "admin/mosques": adminMosques, "admin/circles": adminCircles,
  "admin/students": adminStudents, "admin/teachers": adminManagers, "admin/programs": adminPrograms,
  "admin/plans": adminPlans, "admin/attendance": adminAttendance, "admin/reports": adminReports,
  "admin/supervisors": function () {
    if (!canDo("supervisors")) return financeDenied("حسابات المشرفين");
    return adminSupervisors();
  }, "admin/points": adminPoints, "admin/payroll": function () {
    /* الحارس في الخريطة كذلك: العنوانُ المباشر يتجاوز القائمةَ والموزّع */
    if (!canSeeFinance()) return financeDenied("مسيّرات الرواتب");
    return adminPayroll();
  },
  "admin/audit": function () {
    /* (S17) العنوانُ المباشر يتجاوز القائمة: سجلُّ التدقيق يقرؤه مديرُ النظام وحده على الخادم
       (auditLog: isAdmin)، فكان غيرُه يفتح صفحةً فارغةً بلا سبب — يُقال له السبب هنا */
    if (!isTopAdmin()) return financeDenied("سجلّ التدقيق",
      "سجلُّ التدقيق لمدير النظام وحده.");
    return adminAudit();
  }, "admin/outbox": adminOutbox,
  "admin/library": planLibrary,
  "donor/dashboard": donorDashboard, "donor/honor": donorHonor,
  "admin/admissions": adminAdmissions,
  "admin/proc-edu": adminProcEdu,
  "admin/proc-adm": adminProcAdm, "admin/proc-report": adminProcReport, "admin/users": function () {
    /* الحارس في الشاشة لا في القائمة: إخفاءُ البند لا يمنع كتابةَ العنوان */
    if (!canDo("users")) return financeDenied("المستخدمون والحسابات");
    return adminUsers();
  }, "admin/soon": adminSoon, "admin/managers": function () {
    if (!canDo("supervisors")) return financeDenied("مدراء المنشآت");
    return adminManagers();
  }, "admin/statistics": adminStatistics,
  "admin/facilities": adminFacilities,
  "admin/settings": adminSettings,
  "teacher/dashboard": teacherDashboard, "teacher/today": teacherToday, "teacher/attendance": teacherAttendance,
  "teacher/recite": teacherRecite, "teacher/plans": teacherPlans, "teacher/delays": teacherDelays,
  "teacher/approve": teacherApprove,
  /* شاشةُ الإعدادات نفسُها، لا نسخةٌ ثانيةٌ منها: SET_DENIED.teacher يحجب
     عن المعلّم كلَّ أقسامها إلا «إدارة الصلاحيات». */
  "teacher/settings": teacherSettings,
  "teacher/report": teacherReport,
  "teacher/circle": tcrcView,
  "teacher/student": teacherStudent,
  "teacher/exams": teacherExams,
  "student/dashboard": studentDashboard, "student/today": studentToday, "student/tomorrow": studentTomorrow,
  "student/progress": studentProgress, "student/attendance": studentAttendance, "student/results": studentResults,
  "student/notifications": studentNotifications,
  /* الشاتُ الجديد لكلّ النظام: الشاشةُ واحدةٌ والمصادرُ بالدور (chatPeers).
     والصفحاتُ القديمةُ لم تُحذف — parentMessages باقيةٌ في مكانها. */
  "admin/messages": teacherMessages, "admin/chat": teacherChat,
  "student/messages": teacherMessages, "student/chat": teacherChat,
  "parent/chat": teacherChat,
  "teacher/messages": teacherMessages, "teacher/chat": teacherChat, "teacher/mushaf": mushafPage, "student/mushaf": mushafPage,
  /* القرآنُ المسموع: شاشةٌ واحدةٌ لكلّ الواجهات — لا مصحفَ موازياً ولا
     نافذةً سادسةً في قائمة الطالب، وإنما تُفتح من المصحف التفاعليّ. */
  "admin/audio": qaudioPage, "teacher/audio": qaudioPage,
  "student/audio": qaudioPage, "parent/audio": qaudioPage,
  "student/store": studentStore, "parent/store": studentStore,
  "student/reports": studentReports, "parent/reports": studentReports,
  "student/settings": studentSettings, "parent/settings": studentSettings,
  "parent/mushaf": mushafPage,

  /* وليّ الأمر: شاشاتُ الطالب نفسها — البياناتُ واحدة والمخاطَبُ مختلف */
  "parent/dashboard": parentDashboard,
  "parent/today": studentToday,
  /* «واجب الغد» داخل «واجب اليوم» مشتركٌ بين الطالب ووليّ أمره، فكان عند
     وليّ الأمر يفتح «الصفحة غير متاحة» لغياب المفتاح (٤٢٧) */
  "parent/tomorrow": studentTomorrow,
  "parent/attendance": studentAttendance,
  "parent/results": studentResults,
  "parent/progress": studentProgress,
  /* وليُّ الأمر إلى الشاشة الجديدة. و parentMessages لم تُحذف: تُفتح
     بـ parent/messages-old متى احتيج إليها. */
  "parent/messages": teacherMessages, "parent/messages-old": parentMessages,
  "parent/notifications": studentNotifications,
  "teacher/duties": teacherDuties,
  "teacher/tomorrow": teacherTomorrow,
  "admin/duty-approvals": adminDutyApprovals
};

if (typeof window !== "undefined") {
  window.XR               = XR;
  window.XT               = XT;
  window.QB               = QB;
  window.QG               = QG;
  window.XSUP             = XSUP;
  window.XCM              = XCM;
  window.XAU              = XAU;
  window.XCT              = XCT;
  window.MVS              = MVS;
  window.MVC              = MVC;
  window.URQ              = URQ;
  window.DTY              = DTY;
  window.DRP              = DRP;
  window.SRP              = SRP;
  window.ORP              = ORP;
  window.USER_ROLES       = USER_ROLES;
  /* دالة إنشاء حساب الدخول الموحّدة — يستدعيها admin/users.js أيضاً */
  window.createAuthUser   = createAuthUser;
  window.randomPassword   = randomPassword;
  window.authErrMsg       = authErrMsg;
  window.showCredentials  = showCredentials;
  window.scopeOf          = scopeOf;
  window.SET              = SET;
  window.PRG              = PRG;
  window.LVL              = LVL;
  window.SCT              = SCT;
  window.DB               = DB;
  window.STATE            = STATE;
  window.COLLECTIONS      = COLLECTIONS;
  window.PAGES            = PAGES;
  /* قائمةُ المنشأة في shell.js تُبنى من هذين — والملفّان منفصلان */
  window.FAC_SECTIONS     = FAC_SECTIONS;
  window.FAC_KEYS         = FAC_KEYS;
  /* shell.js تعدّ المدراء في شارة القائمة، فتحتاج التمييز نفسه */
  window.isStaffManager   = isStaffManager;
  /* شارةُ بند الكادر في القائمة الجانبية تعدّ ما تعرضه صفحتُه بالضبط:
     خارج المنشآت يرى مديرُ النظام حساباتِ المدراء وحدها، وداخلها يرى
     المعلّمين والمدراءَ معاً — فيُجمعان. وكان العدّادُ يقرأ مجموعةً
     واحدةً في الحالتين فيخالف ما تحته. */
  window.scopeManagersCount = function () {
    try { return scopeSupervisors().length; } catch (e) { return null; }
  };

  window.staffNavCount = function () {
    try {
      /* الشارةُ تعدّ ما يعرضه تبويبا الصفحة: المعلّمون والمشرفون.
         كانت تضمّ مديري المساجد والمجمّعات — وهم في صفحةٍ أخرى — فتقول
         أربعةً والصفحةُ تحتها ثلاثة. */
      const tchs = cur("teachers").filter(x => !isStaffManager(x)).length;
      const sups = scopeSupervisors().filter(u => String(u.role) === "supervisor").length;
      return tchs + sups;
    } catch (e) { return null; }
  };
  window.facDetailCurTab  = facDetailCurTab;
  window.NAV              = NAV;
  window.initials         = initials;
  window.cur              = cur;
  window.currentComplex   = currentComplex;
  window.complexName      = complexName;
  window.openNotifPanel   = openNotifPanel;
  window.renderComplexSelect = renderComplexSelect;
  window.reloadAndRender  = reloadAndRender;
  window.loadAllData      = loadAllData;
  window.loadDataFast     = loadDataFast;
  window.syncTeacherRecord = syncTeacherRecord;
  window.syncStudentRecord = syncStudentRecord;

  window.syncAllTeachers   = syncAllTeachers;
  window.mount            = mount;
  window.go               = go;
  window.esc              = esc;
  window.ic               = ic;
  window.badge            = badge;
  window.showToast        = showToast;
  window.openModal        = openModal;
  window.closeModal       = closeModal;
  window.openPanel        = openPanel;
  window.closePanel       = closePanel;
  window.updateConnBadge  = updateConnBadge;
}


/* =========================================================================
   الرجوعُ إلى الخلف لا يعيد صفحةً ميّتة
   -------------------------------------------------------------------------
   «عند الرجوع للخلف تظهر لي قائمةُ تسجيل الدخول، وأيضاً الشريطُ العلويُّ
   الذي أزلناه».

   والسببُ أنّ المتصفّحَ يحفظ الصفحةَ المغادَرةَ كما هي (bfcache) ويعيدها
   عند الرجوع بلا تحميلٍ ولا تشغيلِ كود: فلا يُعاد تنفيذُ ما يُهيّئها.
     • صفحةُ الدخول تُعاد بنموذجها، و onAuthStateChanged لا يُطلق ثانيةً
       فلا تُحوّلك إلى التطبيق كما تفعل عند التحميل الحقيقيّ.
     • وصفحةُ التطبيق تُعاد قبل أن يعرف النظامُ أنّ الواجهةَ واجهةُ معلّم،
       و tchTopbarTrim هي من يُخفي عناصرَ الشريط العلويّ عند المعلّم —
       إخفاءٌ يجري في التشغيل لا في صفحةِ HTML، فالعناصرُ تعود ظاهرة.

   فالصفحةُ المستعادةُ من هذا المخزون تُعاد تحميلاً مرّةً واحدة: فتُهيّأ
   من جديد، فتُحوِّل صفحةُ الدخول، ويُقلَّم الشريطُ كما قُلِّم. ولا دورة:
   الحدثُ بعد الإعادة يأتي بـ persisted = false.
   ========================================================================= */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.addEventListener) return;
  window.addEventListener("pageshow", function (e) {
    if (e && e.persisted) { try { location.reload(); } catch (x) { softFail("data-boot:4463", x); } }
  });
})();

/* =========================================================
   فحص التحديثات — يخطر المستخدم فور نشر نسخة جديدة
   ---------------------------------------------------------
   يقرأ version.json كل دقيقة وعند العودة إلى التبويب.
   إن تغيّر رقم النسخة ظهر شريط بزر «تحديث الآن».
   لا يعتمد على الكاش إطلاقاً (cache: no-store).
   ========================================================= */
(function () {
  "use strict";
  if (typeof window === "undefined" || typeof fetch !== "function") return;

  /* =======================================================================
     رقمُ البناء المدفون في هذا الملفّ — يُرفع مع version.json في كلّ نشر
     -----------------------------------------------------------------------
     كان الأساسُ يُقرأ من الخادم في أوّل فحص: `if (CURRENT === null)
     { CURRENT = d.build; return; }` — فيُسجَّل رقمُ الخادم أساساً أيّاً كان
     الملفُّ العاملُ في المتصفّح. فعميلٌ يُشغّل بناءً قديماً يُقارن رقمَ
     الخادم برقم الخادم نفسِه فيجدهما متساويين، فلا يظهر له شريطُ التحديث
     أبداً مهما نُشر — وهو سببُ أن يرى الناشرُ التعديلَ ولا يراه العميل:
     تطبيقٌ مثبَّتٌ لا يُغلق فلا تُعاد الصفحةُ، ولا شريطَ يدعوه لإعادتها.

     والمقارنةُ الآن بين البناء العاملِ فعلاً ورقمِ الخادم، فيصل التنبيهُ
     إلى من حُبس على القديم من أوّل فحص.
     ======================================================================= */
  /* الرقمُ يُقرأ من ?v= في وسم هذا الملفّ: النشرُ يكتب الرقمَ نفسَه في
     ?v= وفي version.json معاً. وكان مكتوباً هنا باليد فقط، فإذا نُشر بناءٌ
     ولم يُرفع هذا السطرُ بقي البناءُ العاملُ أقدمَ من version.json أبداً —
     فيعود الشريطُ بعد كلّ «تحديث الآن» ولا يختفي. والمكتوبُ هنا احتياطٌ
     لوسمٍ بلا ?v= بصيغة البناء. */
  var APP_BUILD = (function () {
    var re = /[?&]v=(\d{8}-\d{4})(?:&|$)/;
    try {
      var s = document.currentScript, m = s && re.exec(s.src || "");
      if (m) return m[1];
      var all = document.getElementsByTagName("script");
      for (var i = 0; i < all.length; i++) {
        var src = all[i].src || "";
        if (/\/js\/app\.js(\?|$)/.test(src) && (m = re.exec(src))) return m[1];
      }
    } catch (e) { softFail("data-boot:4506", e); }
    return "20261024-0200";
  })();

  var CURRENT = APP_BUILD, SHOWN = false;
  window.APP_BUILD = APP_BUILD;      /* لتشخيصٍ سريع من الطرفيّة عند العميل */

  function verUrl() {
    var base = location.pathname.indexOf("/admin/") > -1 ? "../" : "";
    return base + "version.json?t=" + Date.now();
  }

  function banner() {
    if (SHOWN || document.getElementById("updBar")) return;
    SHOWN = true;
    var el = document.createElement("div");
    el.id = "updBar";
    el.className = "upd-bar";
    el.innerHTML =
      '<span>تم نشر نسخة جديدة من النظام.</span>' +
      '<button type="button" id="updNow">تحديث الآن</button>' +
      '<button type="button" id="updLater" aria-label="لاحقاً">&times;</button>';
    document.body.appendChild(el);
    document.getElementById("updNow").onclick = function () { hardUpdate(); };
    document.getElementById("updLater").onclick = function () { el.remove(); SHOWN = false; };
  }

  /* إعادةُ التحميل وحدَها لا تكفي حين يتحكّم عاملُ الخدمة: إن تعثّرت الشبكة
     ردَّ من مخزونه، فيبقى العميلُ على نسخةٍ قديمة وقد ضغط «تحديث الآن».
     فيُمحى المخزونُ ويُبدَّل العاملُ المنتظر ثمّ تُعاد الصفحة — فلا يبقى
     مصدرٌ للملفات إلا الشبكة. */
  function hardUpdate() {
    var done = function () { location.reload(); };
    var jobs = [];
    try {
      if (window.caches && caches.keys) {
        jobs.push(caches.keys().then(function (ks) {
          return Promise.all(ks.map(function (k) { return caches.delete(k); }));
        }));
      }
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
        jobs.push(navigator.serviceWorker.getRegistration().then(function (r) {
          if (r && r.waiting) r.waiting.postMessage("skipWaiting");
        }));
      }
    } catch (e) { softFail("hardUpdate", e); }
    Promise.all(jobs).catch(function () {}).then(done, done);
  }
  window.mirathHardUpdate = hardUpdate;

  /* =======================================================================
     رقمُ البناء العاملُ ظاهرٌ للعين
     -----------------------------------------------------------------------
     «ما السرُّ في عدم ظهور تعديلاتي؟»: ثلاثةُ احتمالاتٍ تُنتج الشكوى
     نفسَها ولا يُفرَّق بينها إلا بالرقم:
       • لم يصل النشرُ إلى الخادم.
       • وصل الخادمَ ولم يصل الجهاز — عاملُ الخدمة يردّ من مخزونه حين
         تتعثّر الشبكة، والتطبيقُ المثبَّت لا يُغلق فلا تُعاد الصفحة.
       • وصل الجهازَ والتعديلُ في موضعٍ آخرَ غيرِ الذي يُنظر فيه.
     وكان الرقمُ لا يُعرف إلا من كونسولٍ لا يُفتح على هاتف. فصار في ذيل
     القائمة الجانبية: نظرةٌ تقول أيُّ بناءٍ يعمل الآن.

     وإن كان على الخادم أحدثُ منه، قال ذلك وتلوّن — وبضغطِه يُمحى المخزونُ
     ويُبدَّل عاملُ الخدمة وتُعاد الصفحة، وهو عينُ ما يفعله «تحديث الآن».
     ======================================================================= */
  function arD(x) {
    return toArabicDigits(String(x));
  }

  var SRV = "";                      /* آخرُ بناءٍ أعلنه الخادم */

  function buildChip(srv) {
    var foot = document.querySelector(".sidebar-foot");
    if (!foot) return;
    var el = document.getElementById("bldChip");
    if (!el) {
      el = document.createElement("button");
      el.id = "bldChip";
      el.type = "button";
      el.className = "bld-chip";
      el.title = "رقمُ النسخة العاملة على هذا الجهاز — اضغط لجلب آخر نسخة";
      el.addEventListener("click", function () { hardUpdate(); });
      foot.appendChild(el);
    }
    var mine = String(APP_BUILD).split("-")[1] || String(APP_BUILD);
    var they = srv ? (String(srv).split("-")[1] || "") : "";
    var stale = !!(they && they !== mine);
    el.classList.toggle("old", stale);
    el.textContent = stale
      ? "نسخة " + arD(mine) + " ← " + arD(they) + " جاهزة"
      : "نسخة " + arD(mine);
  }

  function check() {
    /* عاملُ الخدمة لا يُفتَّش عليه من تلقائه في تطبيقٍ مثبَّتٍ لا يُغلق:
       يُطلب فحصُه مع كلّ فحصِ نسخة، فيصل تعديلُ sw.js نفسه. */
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
        navigator.serviceWorker.getRegistration()
          .then(function (r) { if (r) r.update(); })
          .catch(function () {});
      }
    } catch (e) { softFail("check", e); }

    /* يُرسم ولو تعذّر الاتصال: الرقمُ العاملُ معروفٌ بلا خادم */
    buildChip(SRV);

    fetch(verUrl(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.build) return;
        SRV = d.build;
        buildChip(SRV);
        if (d.build !== CURRENT) { CURRENT = d.build; banner(); }
      })
      .catch(function () { /* بلا اتصال — نتجاهل بهدوء */ });
  }

  check();
  setInterval(check, 60000);
  /* القائمةُ الجانبيةُ يبنيها auth.js بعد وصول الحساب، فلا موضعَ للرقم
     لحظةَ أوّل فحص. يُعاد رسمُه في أوّل ثوانٍ حتى يجد ذيلَها. */
  [600, 1500, 3000, 6000].forEach(function (ms) {
    setTimeout(function () { try { buildChip(SRV); } catch (e) { softFail("data-boot:4629", e); } }, ms);
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) check();
  });
})();

/* =========================================================================
   رابطُ الطالب — السهمُ يفتح موقعَ الطالب وحسابَه لا صفحةً عشوائية
   -------------------------------------------------------------------------
   كان زرُّ الفتح يذهب إلى index.html?s=<id> ولا أحدَ يقرأ ?s= في النظام،
   فيُفتح التطبيقُ على صفحته الافتراضية أيّاً كان الطالب. يُقرأ الوسمُ الآن
   عند الإقلاع فتُفتح بطاقةُ الطالب نفسِه.

   والمعرّفُ يُقرأ كما هو بعد فكّ الترميز — لا [\w-] وحدَها — فلا ينكسر
   معرّفٌ فيه نقطةٌ أو مسافةٌ أو حروفٌ عربية، ويُبحث باسم المستخدم أيضاً.
   ========================================================================= */
function spUrlStudentId() {
  try {
    const m = (location.search || "").match(/[?&]s=([^&#]*)/);
    return m ? decodeURIComponent(m[1]) : "";
  } catch (e) { return ""; }
}

function spFindStudent(key) {
  const k = String(key || "").trim();
  if (!k) return null;
  const list = dbArr("students");
  return list.find(x => x && String(x.id) === k) ||
         list.find(x => x && String(x.idNo || "") === k) ||
         list.find(x => x && String(x.username || "") === k) || null;
}

/* فتحُ موقع الطالب وحسابه داخل النظام */
/* حسابُ الطالب: الملفُّ المرتبط به في «المستخدمون والحسابات».
   يُبحث عنه بمعرّف الطالب أوّلاً — وهو الرباط الرسميّ — ثمّ باسم
   المستخدم، فبعضُ الحسابات القديمة رُبطت به وحدَه. */
function spAccountOf(st) {
  if (!st) return null;
  const users = dbArr("users");
  const sid = String(st.id);
  const eq = (a, b) => a && b && String(a).trim() === String(b).trim();
  const eqi = (a, b) => a && b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  /* الرباطُ الرسميّ أوّلاً، ثمّ ما تربطه المزامنة فعلاً: uid والبريد.
     وأخيراً الاسمُ — وهو ما تبحث به syncStudentRecord نفسُها، فما تجده
     هي يجب أن تجده هذه وإلا قيل «لا حساب» لطالبٍ اعتُمد حسابُه. */
  return users.find(u => u && eq(u.studentId, sid)) ||
         users.find(u => u && Array.isArray(u.studentIds) && u.studentIds.some(x => eq(x, sid))) ||
         users.find(u => u && u.role === "student" && eq(u.uid, st.uid)) ||
         users.find(u => u && u.role === "student" && eqi(u.email, st.email)) ||
         (st.idNo ? users.find(u => u && (eq(u.username, st.idNo) || eq(u.idNo, st.idNo))) : null) ||
         users.find(u => u && u.role === "student" && eq(u.name, st.name)) ||
         null;
}

/* لوحةُ موقع الطالب وحسابه: أين هو في شجرة المنشآت، ومن يحمل حسابه.
   كان الزرُّ يعيد فتحَ البطاقة نفسِها، فإن كانت مفتوحةً لم يتغيّر شيء
   فبدا معطَّلاً — ولم يكن يعرض الحساب أصلاً. */
window.spPlacePanel = function (id) {
  const st = spFindStudent(id);
  if (!st) { showToast("تعذّر العثور على الطالب", "warn"); return; }

  const circle = (cur("circles") || []).find(c =>
    String(c.id) === String(st.circleId) || (st.circle && c.name === st.circle)) || null;
  const mosque = (cur("mosques") || []).find(m =>
    String(m.id) === String(st.mosqueId) || (st.mosque && m.name === st.mosque)) || null;
  const cxId = st.complexId || (mosque && mosque.complexId) || "";
  const complex = (cur("complexes") || []).find(x => String(x.id) === String(cxId)) || null;
  const teacher = (cur("teachers") || []).find(t =>
    String(t.id) === String((circle || {}).teacherId) ||
    (st.teacher && t.name === st.teacher)) || null;

  const acc = spAccountOf(st);
  const row = (label, value, note) => `<div class="sp-place-row">
    <span class="sp-place-lbl">${esc(label)}</span>
    <span class="sp-place-val">${value == null || value === "" ? "—" : esc(String(value))}</span>
    ${note ? `<small>${esc(note)}</small>` : ""}
  </div>`;

  const accBlock = acc
    ? `<div class="sp-place-acc ok">
         ${row("اسم الحساب", acc.name || acc.email || "—")}
         ${row("اسم المستخدم", acc.username || acc.idNo || st.idNo || "—")}
         ${row("البريد", acc.email || "—")}
         ${row("الحالة", acc.active === false ? "موقوف" : "مفعَّل")}
       </div>`
    : !(Array.isArray(DB.users) && DB.users.length)
      ? `<div class="sp-place-acc none">
           ${noteCard(`قائمةُ الحسابات لم تُحمَّل في هذه الصفحة، فلا يمكن بيانُ
             حساب الطالب هنا. افتح «المستخدمون والحسابات» لمعرفة حالته.`)}
         </div>`
    : `<div class="sp-place-acc none">
         ${noteCard(`لا حسابَ دخولٍ لهذا الطالب بعد — أنشئه هنا برقم هويته، فتظهر كلمةُ
           المرور المبدئية مرّةً واحدة لتسلّمها له، ويدخل بنفسه ويرى واجباته.`)}
         ${canGrantRole("student") ? `<button type="button" class="btn btn-primary btn-sm" style="margin-top:8px"
           onclick="window.closeModal&&closeModal();window.stuCreateLogin('${jsAttr(st.id)}')">${ic("plus", 15)} إنشاء حساب دخول</button>` : ""}
       </div>`;

  openModal("موقع الطالب وحسابه", st.name || "",
    `<div class="sp-place">
      <div class="sp-place-head">${ic("layers", 16)} <strong>الموقع</strong></div>
      ${row("المجمّع", (complex || {}).name || st.complex || "")}
      ${row("المسجد", (mosque || {}).name || st.mosque || "")}
      ${row("الحلقة", (circle || {}).name || st.circle || "")}
      ${row("المعلّم", (teacher || {}).name || st.teacher || "")}
      <div class="sp-place-head">${ic("user", 16)} <strong>الحساب</strong></div>
      ${accBlock}
    </div>`,
    `<button class="btn btn-primary" onclick="window.spPlaceGo('${jsAttr(st.id)}')">
       ${ic("user", 16)} فتح بطاقة الطالب</button>
     ${canDo && canDo("users") ? `<button class="btn btn-ghost"
       onclick="closeModal(); window.go('admin/users')">${ic("users", 16)} الحسابات</button>` : ""}
     <button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

/* من اللوحة إلى البطاقة: تُضبط الصفحةُ أوّلاً ثمّ تُفتح البطاقة */
window.spPlaceGo = function (id) {
  const st = spFindStudent(id);
  closeModal();
  if (!st) return;
  const iface = (allowedIface() || STATE.iface);
  if (iface) STATE.iface = iface;
  /* صفحةُ الطلاب مسجَّلةٌ في PAGES ولا تظهر في القائمة الجانبية — فلو
     سُئلت القائمةُ وحدَها لبقي المستخدم حيث هو وانفتحت البطاقةُ فوق
     صفحةٍ لا علاقةَ لها بالطالب. */
  if (PAGES[STATE.iface + "/students"] && STATE.page !== "students") {
    STATE.page = "students";
    mount();
  }
  panelStudent(st.id);
};

window.spLocate = function (id) {
  const st = spFindStudent(id);
  if (!st) { showToast("تعذّر العثور على الطالب", "warn"); return; }
  const r = meUser().role || "";
  if (r === "student" || r === "parent") {
    /* الطالبُ ووليُّ أمره يريان لوحتَهما — ولوليّ الأمر يُختار الابن المقصود */
    if (r === "parent" && typeof window.pickKid === "function") {
      try { window.pickKid(st.id); return; } catch (e) { softFail("spLocate", e); }
    }
    STATE.page = "dashboard";
    mount();
    return;
  }
  window.spPlacePanel(st.id);
};

let SP_URL_DONE = false;
function spOpenFromUrl() {
  if (SP_URL_DONE) return true;
  const key = spUrlStudentId();
  if (!key) return true;                       /* لا وسمَ في الرابط: لا شأنَ لنا */
  if (!Array.isArray(DB.students) || !DB.students.length) return false;  /* البيانات لم تصل بعد */
  SP_URL_DONE = true;
  const st = spFindStudent(key);
  if (!st) { showToast("الرابط لا يطابق أي طالب", "warn"); return true; }
  const r = meUser().role || "";
  if (r === "student" || r === "parent") { window.spLocate(st.id); return true; }
  /* الرابطُ يفتح بطاقةَ الطالب ثمّ لوحةَ موقعه وحسابه فوقها: إغلاقُ
     اللوحة يترك فاتحَ الرابط على الطالب المقصود لا على صفحةٍ أخرى. */
  try { window.spPlaceGo(st.id); } catch (e) { softFail("spOpenFromUrl", e); }
  try { window.spPlacePanel(st.id); } catch (e) { softFail("spOpenFromUrl", e); }
  return true;
}

/* =========================================================================
   قارئُ الرابط يعمل أيّاً كان المشغّل
   -------------------------------------------------------------------------
   init() في app.js ليست المدخلَ الوحيد: index.html يشغّل auth.js وصفحاتُ
   الإدارة تشغّل shell.js، وكلاهما يبني الصفحة بنفسه ولا ينادي init. فكان
   قارئُ ?s= الموضوعُ داخلها لا يعمل إلا نظريّاً — ومن نسخ رابطَ الطالب
   ولصقه رأى لوحةَ حسابه هو لا الطالب. يُستأنَف هنا مستقلاً عن المشغّل:
   يفحص كلَّ ثلث ثانية حتى تصل البيانات، ثمّ ينصرف. و SP_URL_DONE يمنع
   التكرارَ إن نودي من init أيضاً.
   ========================================================================= */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  let tries = 0;
  const timer = setInterval(function () {
    let done = false;
    try { done = spOpenFromUrl(); } catch (e) { done = true; }
    if (done || ++tries > 40) clearInterval(timer);   /* اثنتا عشرة ثانيةً حدّاً */
  }, 300);
})();

/* =========================================================
   INIT
   ========================================================= */
function on(sel, evt, handler) {
  const el = $(sel);
  if (el) el.addEventListener(evt, handler);
}

async function init() {
  $$(".iface-btn").forEach(b => b.addEventListener("click", () => setIface(b.dataset.iface)));

  on("#btnNotif", "click", () => { openNotifPanel(); });
  /* زرُّ الرسائل عند المعلّم يفتح شاشةَ المحادثات بفلاترها لا نافذةَ
     «التواصل»: على الشاشات العريضة لا شريطَ سفليَّ يصلها، وقائمتُه
     الجانبيةُ خمسةُ بنودٍ بطلبِه — فكانت الشاشةُ لا تُفتح أصلاً. */
  on("#btnMsg", "click", () => {
    try {
      const r = String((((STATE || {}).user) || {}).role || "");
      if (r === "teacher" && PAGES["teacher/messages"]) { go("messages"); return; }
    } catch (e) { softFail("init", e); }
    if (typeof openMsgPanel === "function") openMsgPanel(); else if (typeof window.openMsgPanel === "function") window.openMsgPanel(); else showToast("صندوق الرسائل", "info"); });
  on("#btnRefresh", "click", async () => { showToast("جارٍ تحديث البيانات…", "info"); await reloadAndRender(); showToast("تم تحديث البيانات"); });

  on("#menuToggle", "click", () => {
    const sb = $("#sidebar"), ov = $("#overlay");
    if (sb) sb.classList.toggle("open");
    if (ov) ov.classList.toggle("show");
  });
  on("#overlay", "click", () => {
    const sb = $("#sidebar"), ov = $("#overlay");
    if (sb) sb.classList.remove("open");
    if (ov) ov.classList.remove("show");
  });

  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeModal(); closePanel(); } });

  renderNav();
  showLoading(true);

  /* الرسم لا ينتظر الشبكة: نرسم من الكاش إن وُجد، ثم نحدّث من السيرفر. */
  await loadDataFast(function (fromCache) {
    if (fromCache) showLoading(false);
    updateConnBadge();
    renderComplexSelect();
    renderNav();
    mount();
    /* رابطُ الطالب ?s= — بعد وصول البيانات، وإلا لم يُوجد الطالب */
    try { if (!fromCache) spOpenFromUrl(); } catch (e) { console.warn("spOpenFromUrl:", e); }
  });

  showLoading(false);
}

if (typeof window !== "undefined") {
  window.initApp = init;
  if (!window.__DEFER_INIT) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
}

/* =========================================================================
   ذات القرآنية — سجلّ العمليات · صندوق الصادر · الفترات والترحيل
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================================
   سجل العمليات — كتاب الرقابة
   -------------------------------------------------------------------------
   المواصفات: «لحماية النظام من التلاعب بالدرجات أو الحضور، يُبنى سجل
   تفصيلي خلفي للقراءة فقط غير قابل للتعديل أو الحذف، يرصد كل حركة تحدث
   في النظام بالثانية، مع فلترة لاختيار نوع الحدث واسم المستخدم».

   وأمثلتها صريحة:
     «قام المشرف (خالد) بتغيير حالة الطالب (محمد) من [غائب] إلى [مستأذن]».
     «قام المعلم (أحمد) بتعديل لون الآية ٥ في سورة البقرة من [الأحمر] إلى
      [البرتقالي]».

   فالسجل لا يقول «عُدّل سجل» بل يقول ما تغيّر ومن ماذا إلى ماذا.
   كل كتابة في النظام تمرّ بـ persistSet و persistDelete، فمنهما يُرصد.
   ========================================================================= */

/* المجموعات المرصودة وأسماؤها — ما لا يُذكر هنا لا يُسجَّل */
const LOG_COLLS = {
  students: "الطلاب", teachers: "المعلمون", circles: "الحلقات",
  plans: "الخطط", attendance: "الحضور", recitations: "التسميع",
  mushafMarks: "المصحف", exams: "الاختبارات", assignments: "الواجبات",
  users: "المستخدمون", complexes: "المجمعات", mosques: "المساجد",
  levels: "المستويات", programs: "البرامج", terms: "الفترات",
  pointsLog: "النقاط", storeOrders: "المتجر", rewards: "الجوائز",
  paySheets: "المسيّرات", procLog: "الإجراءات", sysAlerts: "التنبيهات",
  planRules: "قواعد الخطط", settings: "الإعدادات", delays: "المتأخرات",
  dutyTypes: "وحدات الدوام", site_messages: "الرسائل"
};

/* الحقول التي يُهمّ تغيّرها — غيرها ضجيج يُغرق السجل */
const LOG_FIELDS = {
  status: "الحالة", grade: "التقدير", score: "الدرجة", level: "المستوى",
  points: "النقاط", balance: "الرصيد", active: "التفعيل", role: "الدور",
  /* (٧١١) «تسجيلُ عمليات التفعيل والإيقاف والأرشفة … مع إظهار المستخدم وتاريخها» */
  paused: "الإيقاف المؤقّت", archived: "الأرشفة", draft: "المسودة",
  circle: "الحلقة", teacher: "المعلم", kind: "النوع", stage: "المرحلة",
  frozen: "التجميد", name: "الاسم", phone: "الجوال", email: "البريد",
  "in": "وقت الحضور", out: "وقت الانصراف", lateMin: "دقائق التأخّر",
  qty: "المقدار", cost: "التكلفة", net: "الصافي", cut: "الخصم",
  reason: "السبب", note: "الملاحظة", days: "الأيام", capacity: "السعة",
  /* =======================================================================
     حقولُ الارتباط — لم تكن تُرصد، وهي أخطرُ ما يُرصد
     -----------------------------------------------------------------------
     كان السجلُّ يرصد «الحلقة» و«المعلم» و«المستوى» بأسمائها ولا يرصد
     معرّفاتِها ولا المسجدَ ولا المجمّعَ ولا البرنامج. فإذا انتقل طالبٌ من
     مسجدٍ إلى مسجدٍ لم يُكتب في السجلّ شيء، ولم يُعرف مَن نقله ولا متى —
     وهو ما جعل المشكلةَ تمرّ بلا أثر.
     وإدخالُها هنا يفيد مرّتين: يُسجّلها، ويضعها في ظلّ المقارنة
     (auditKeep) فيصير للحارس أدناه قيمةٌ سابقةٌ موثوقةٌ يردّ إليها.
     ======================================================================= */
  mosqueId: "المسجد", complexId: "المجمّع", circleId: "معرّف الحلقة",
  programId: "معرّف البرنامج", planId: "معرّف الخطة", levelId: "معرّف المستوى",
  studentId: "الطالب المرتبط", teacherId: "المعلم المرتبط",
  mosque: "اسم المسجد", program: "البرنامج"
};

/* نصّ مقروء لقيمة: القوائم والمفاتيح لا تُعرض كما هي */
function logVal(v) {
  if (v === true) return "مفعّل";
  if (v === false) return "معطّل";
  if (v == null || v === "") return "—";
  if (Array.isArray(v)) return v.length ? v.join(" · ") : "—";
  if (typeof v === "object") return "…";
  return String(v).slice(0, 60);
}

/* ما تغيّر بين نسختين — هذا لبّ السجل */
function logDiff(before, after) {
  const out = [];
  if (!after) return out;

  Object.keys(LOG_FIELDS).forEach(k => {
    const a = before ? before[k] : undefined;
    const b = after[k];
    if (a === undefined && b === undefined) return;

    const sa = JSON.stringify(a === undefined ? null : a);
    const sb = JSON.stringify(b === undefined ? null : b);
    if (sa === sb) return;

    out.push({ k, h: LOG_FIELDS[k], from: logVal(a), to: logVal(b) });
  });
  return out;
}

/* اسم صاحب السجل: الطالب أو الموظف أو الاسم نفسه */
function logSubject(coll, obj) {
  if (!obj) return "";
  return String(obj.student || obj.staffName || obj.name || obj.title || obj.id || "");
}

/* الجملة التي تُقرأ — كما ضربت المواصفات المثل */
function logSentence(rec) {
  const who = (rec.role ? rec.role + " " : "") + "(" + (rec.by || "—") + ")";
  const what = rec.subject ? " (" + rec.subject + ")" : "";

  if (rec.act === "delete") return "حذف " + who + " " + rec.collAr + what;
  if (rec.act === "create") return "أضاف " + who + " " + rec.collAr + what;

  if (rec.changes && rec.changes.length) {
    const c = rec.changes[0];
    const more = rec.changes.length > 1
      ? " و" + toArabicDigits(rec.changes.length - 1) + " تغييراً آخر" : "";
    return "غيّر " + who + " " + c.h + what +
           " من [" + c.from + "] إلى [" + c.to + "]" + more;
  }
  return "عدّل " + who + " " + rec.collAr + what;
}

/* الدور بالعربية */
function logRoleAr(r) {
  const m = { admin: "المدير", owner: "المالك", supervisor: "المشرف",
              complexManager: "مدير المجمّع", mosqueManager: "مدير المسجد",
              teacher: "المعلّم", parent: "ولي الأمر", student: "الطالب" };
  return m[r] || "";
}

/* =========================================================================
   الرصد
   ------------------------------------------------------------------------- */
/* ظلّ آخر حالة كُتبت لكل سجل — في الذاكرة لا في قاعدة البيانات.
   يُحفظ منه ما يهمّ فقط، فلا يتضخّم بحجم البيانات. */
const AUD_SHADOW = {};

function auditShadow(coll, id) {
  const k = coll + "/" + id;
  return AUD_SHADOW[k] || null;
}

function auditKeep(coll, obj) {
  if (!LOG_COLLS[coll] || !obj || obj.id == null) return;
  const snap = {};
  Object.keys(LOG_FIELDS).forEach(f => {
    if (obj[f] !== undefined) snap[f] = obj[f];
  });
  snap.id = obj.id;
  snap.name = obj.name; snap.student = obj.student; snap.staffName = obj.staffName;
  AUD_SHADOW[coll + "/" + obj.id] = snap;
}

function auditDrop(coll, id) { delete AUD_SHADOW[coll + "/" + id]; }

let LOG_ON = true;    /* يُطفأ أثناء كتابة السجل نفسه فلا يرصد ذاته */

function auditWrite(coll, obj, act, before) {
  if (!LOG_ON) return;
  if (!LOG_COLLS[coll]) return;              /* غير مرصودة */
  if (coll === "auditLog") return;           /* لا يرصد نفسه */

  const u = (typeof STATE !== "undefined" && STATE.user) || {};
  const changes = act === "update" ? logDiff(before, obj) : [];

  /* تعديلٌ بلا تغيّر في حقلٍ مهمّ: لا يُسجَّل — وإلا أغرق الضجيجُ السجل */
  if (act === "update" && !changes.length) return;

  const rec = {
    id: "lg" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
    ts: Date.now(),
    act,                                     /* create · update · delete */
    coll, collAr: LOG_COLLS[coll],
    docId: String((obj && obj.id) || ""),
    subject: logSubject(coll, obj),
    by: u.name || u.email || "—",
    byUid: String(u.uid || u.id || ""),
    role: logRoleAr(u.role),
    changes,
    termId: activeTermId()
  };
  /* (٦٣٨) منشأةُ القيد: مديرُ المسجد يقرأ سجلَّ مسجده ومديرُ المجمّع سجلَّ مجمّعه — والقاعدةُ تقرأ
     mosqueId / complexId من القيد نفسه. من السجلّ المحفوظ أوّلاً، ثمّ من منشأة الكاتب إن كانت
     واحدة. والقيدُ بلا منشأة يقرؤه مديرُ النظام وحده كما كان */
  try {
    const mqOf = String((obj && obj.mosqueId) || (coll === "mosques" && obj ? obj.id : "") ||
      (["mosqueManager", "supervisor"].indexOf(u.role) > -1 && !(u.mosqueIds || []).length ? (u.mosqueId || "") : "") || "");
    let cxOf = String((obj && obj.complexId) || (coll === "complexes" && obj ? obj.id : "") || "");
    if (!cxOf && mqOf) {
      const m = dbArr("mosques").find(x => x && String(x.id) === mqOf);
      if (m && m.complexId) cxOf = String(m.complexId);
    }
    if (!cxOf && u.role === "complexManager" && !(u.complexIds || []).length && u.complexId) cxOf = String(u.complexId);
    if (mqOf) rec.mosqueId = mqOf;
    if (cxOf) rec.complexId = cxOf;
  } catch (e) { console.warn("منشأة قيد السجلّ:", e); }
  rec.text = logSentence(rec);

  LOG_ON = false;                            /* يمنع الدوران */
  try {
    if (!Array.isArray(DB.auditLog)) DB.auditLog = [];
    DB.auditLog.push(rec);
    const db = FDB();
    if (db) db.collection("auditLog").doc(rec.id).set(rec).catch(e => sideFail("auditLog", e));
    notifyAdminsOfChange(rec, u);
  } catch (e) { softFail("auditWrite", e); }
  LOG_ON = true;
}

/* =========================================================================
   إبلاغُ مدير النظام بما يفعله مدراءُ المنشآت
   -------------------------------------------------------------------------
   سجلُّ العمليات يرصد كلَّ تغيير، لكنّه شاشةٌ تُفتح عمداً — فما يفعله مديرُ
   المسجد لا يبلغ مديرَ النظام حتى يذهب إليه. هنا يُرسَل التغييرُ تنبيهاً
   إلى حسابات مديري النظام، منسوباً إلى صاحبه ومنشأته.

   ولا يُرسَل عن مدير النظام نفسه — لا يُبلَّغ المرءُ بفعل يده. ولا عن
   الحضور والتسميع: عملٌ يوميٌّ متكرّرٌ يُغرق التنبيهات ومكانُه التقارير.
   ========================================================================= */
const NOTIFY_SKIP = { attendance: 1, recitations: 1, mushafMarks: 1, auditLog: 1 };

function notifyAdminsOfChange(rec, actor) {
  if (!rec || NOTIFY_SKIP[rec.coll]) return;

  const role = String((actor && actor.role) || "");
  if (role !== "mosqueManager" && role !== "complexManager" && role !== "supervisor") return;

  const admins = dbArr("users")
    .filter(u => u && (u.role === "admin" || u.role === "owner") && u.active !== false);
  if (!admins.length) return;

  const where = (facScopeLabel(actor)) || "";
  const title = (rec.act === "create" ? "إضافة في " : rec.act === "delete" ? "حذف في " : "تعديل في ")
              + (rec.collAr || "النظام");

  if (!Array.isArray(DB.notifications)) DB.notifications = [];
  admins.forEach(function (a, i) {
    const n = {
      id: "adm" + rec.id + "-" + i,
      title: title,
      text: rec.text + (where ? " — " + where : ""),
      /* يُوجَّه بالمعرّفين معاً: myNotifs تطابق toUid أو toId، ومعرّفُ
         الحساب قد يكون uid أو id بحسب كيفيّة إنشائه. */
      ts: rec.ts, toUid: String(a.uid || a.id || ""), toId: String(a.id || a.uid || ""),
      type: rec.act === "delete" ? "warn" : "info",
      read: false, srcLog: rec.id
    };
    DB.notifications.push(n);
    try { persistSet("notifications", n); } catch (e) { console.warn("persistSet:", e); }
  });
}

/* =========================================================================
   الشاشة — بفلترة النوع والاسم والتاريخ كما نصّت المواصفات
   ------------------------------------------------------------------------- */
const AUD = { coll: "", by: "", act: "", from: "", to: "", q: "", page: 1 };

window.audSet = function (k, v) { AUD[k] = String(v || ""); AUD.page = 1; mount(); };
window.audPage = function (n) { AUD.page = Math.max(1, Number(n) || 1); mount(); };

function audRows() {
  let list = (cur("auditLog") || []).slice();

  if (AUD.coll) list = list.filter(x => x.coll === AUD.coll);
  if (AUD.act)  list = list.filter(x => x.act === AUD.act);
  if (AUD.by)   list = list.filter(x => String(x.by) === AUD.by);
  if (AUD.from) list = list.filter(x => isoLocal(new Date(x.ts)) >= AUD.from);
  if (AUD.to)   list = list.filter(x => isoLocal(new Date(x.ts)) <= AUD.to);
  if (AUD.q) {
    const q = AUD.q;
    list = list.filter(x => String(x.text || "").indexOf(q) > -1 ||
                            String(x.subject || "").indexOf(q) > -1);
  }

  return list.sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

function audTime(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString("ar-EG") + " · " +
         d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/* سجلُّ العمليات يُحمَّل عند فتح صفحته فقط (٤٢٥) — لم يعد ضمن التحميل
   العامّ في loadAllData. يُدمج مع ما أُضيف في الذاكرة أثناء الجلسة بلا
   تكرار، ثمّ يُعاد الرسم. */
const AUD_LZ = { busy: false, done: false, err: "" };
function audLazyLoad() {
  if (AUD_LZ.busy || AUD_LZ.done) return;
  const db = FDB();
  if (!db) { AUD_LZ.done = true; return; }
  AUD_LZ.busy = true;
  /* (٦٣٨) مديرُ المسجد ومديرُ المجمّع يقرآن قيودَ منشآتهم وحدها — والقاعدةُ تردّ سردَ السجلّ
     كلِّه لغير مدير النظام، فيُستعلم بالمنشأة (حتى عشرٍ في الاستعلام الواحد) */
  const _u = (typeof STATE !== "undefined" && STATE.user) || {};
  const _ids = a => [...new Set(a.map(x => String(x || "")).filter(Boolean))].slice(0, 10);
  let _q = db.collection("auditLog");
  if (["mosqueManager", "supervisor"].indexOf(_u.role) > -1) {
    const ids = _ids([_u.mosqueId].concat(_u.mosqueIds || []));
    if (ids.length) _q = _q.where("mosqueId", "in", ids);
  } else if (_u.role === "complexManager") {
    const ids = _ids([_u.complexId].concat(_u.complexIds || []));
    if (ids.length) _q = _q.where("complexId", "in", ids);
  }
  _q.get().then(snap => {
    const seen = new Set();
    const arr = [];
    snap.forEach(d => {
      const data = d.data() || {};
      const rec = Object.assign({ id: docIdOf(d.id) }, data);
      seen.add(String(rec.id));
      arr.push(rec);
    });
    dbArr("auditLog").forEach(x => {
      if (x && !seen.has(String(x.id))) arr.push(x);
    });
    arr.sort((a, b) => (a._o != null ? a._o : 0) - (b._o != null ? b._o : 0));
    DB.auditLog = arr;
    AUD_LZ.err = "";
  }).catch(e => {
    console.warn("auditLog:", e && e.code);
    AUD_LZ.err = (e && e.code) === "permission-denied"
      ? "لا صلاحية لقراءة سجل العمليات." : "تعذّر تحميل سجل العمليات.";
  }).then(() => {
    AUD_LZ.busy = false; AUD_LZ.done = true;
    try { mount(); } catch (e) { softFail("audLazyLoad", e); }
  });
}

function adminAudit() {
  audLazyLoad();
  const all = audRows();
  const size = 50;
  const pages = Math.max(1, Math.ceil(all.length / size));
  const page = Math.min(AUD.page, pages);
  const view = all.slice((page - 1) * size, page * size);

  const people = [...new Set((cur("auditLog") || []).map(x => x.by).filter(Boolean))];
  const ACT_AR = { create: "إضافة", update: "تعديل", delete: "حذف" };

  const rows = view.length ? view.map(r => `<tr>
    <td class="aud-time">${esc(audTime(r.ts))}</td>
    <td><span class="aud-act ${esc(r.act)}">${esc(ACT_AR[r.act] || r.act)}</span></td>
    <td class="aud-coll">${esc(r.collAr || r.coll)}</td>
    <td class="aud-text">${esc(r.text || "")}
      ${r.changes && r.changes.length > 1
        ? `<div class="aud-more">${r.changes.slice(1).map(c =>
            `<span>${esc(c.h)}: ${esc(c.from)} ← ${esc(c.to)}</span>`).join("")}</div>` : ""}</td>
    <td class="aud-by">${esc(r.by || "—")}</td>
  </tr>`).join("")
    : `<tr><td colspan="5" style="text-align:center;padding:30px" class="muted">
        ${!AUD_LZ.done ? "جارٍ تحميل السجل…"
          : AUD_LZ.err ? esc(AUD_LZ.err)
          : (cur("auditLog") || []).length ? "لا نتائج لهذه الفلترة."
          : "لم تُرصد حركات بعد. يبدأ السجل من أول تعديل بعد تفعيله."}</td></tr>`;

  return `<div class="page">
    ${pageHead("سجل العمليات",
      "كل حركة في النظام بالثانية — للقراءة فقط، لا يُعدَّل ولا يُحذف")}

    <div class="card" style="margin-bottom:16px">
      <div class="form-grid" style="padding:16px 16px 8px">
        <div class="field"><label>نوع الحركة</label>
          <select onchange="window.audSet('act',this.value)">
            <option value="">الكل</option>
            <option value="create"${AUD.act === "create" ? " selected" : ""}>إضافة</option>
            <option value="update"${AUD.act === "update" ? " selected" : ""}>تعديل</option>
            <option value="delete"${AUD.act === "delete" ? " selected" : ""}>حذف</option>
          </select></div>

        <div class="field"><label>القسم</label>
          <select onchange="window.audSet('coll',this.value)">
            <option value="">الكل</option>
            ${Object.keys(LOG_COLLS).map(k =>
              `<option value="${esc(k)}"${AUD.coll === k ? " selected" : ""}>${
                esc(LOG_COLLS[k])}</option>`).join("")}
          </select></div>

        <div class="field"><label>المستخدم</label>
          <select onchange="window.audSet('by',this.value)">
            <option value="">الكل</option>
            ${people.map(p => `<option value="${esc(p)}"${
              AUD.by === p ? " selected" : ""}>${esc(p)}</option>`).join("")}
          </select></div>

        <div class="field"><label>بحث</label>
          <input value="${esc(AUD.q)}" placeholder="اسم أو نص"
            oninput="window.audSet('q',this.value)"></div>

        <div class="field"><label>من تاريخ</label>
          <input type="date" value="${esc(AUD.from)}"
            onchange="window.audSet('from',this.value)"></div>
        <div class="field"><label>إلى تاريخ</label>
          <input type="date" value="${esc(AUD.to)}"
            onchange="window.audSet('to',this.value)"></div>
      </div>
      <div style="padding:0 16px 14px" class="muted">
        ${toArabicDigits(all.length)} حركة${
          all.length !== (cur("auditLog") || []).length
            ? ` من ${toArabicDigits((cur("auditLog") || []).length)}` : ""}</div>
    </div>

    <div class="card">
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable aud-table">
        <thead><tr><th style="width:150px">الوقت</th><th style="width:70px">الحركة</th>
          <th style="width:100px">القسم</th><th>ما حدث</th><th style="width:120px">من قام به</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table></div></div>

      ${pages > 1 ? `<div class="aud-pager">
        <button class="btn btn-ghost btn-sm"${page <= 1 ? " disabled" : ""}
          onclick="window.audPage(${page - 1})">السابق</button>
        <span>${toArabicDigits(page)} من ${toArabicDigits(pages)}</span>
        <button class="btn btn-ghost btn-sm"${page >= pages ? " disabled" : ""}
          onclick="window.audPage(${page + 1})">التالي</button>
      </div>` : ""}
    </div>
  </div>`;
}

/* =========================================================================
   أتمتة الرسائل والأحداث
   -------------------------------------------------------------------------
   المواصفات: «نظام فوري يرسل رسائل تلقائية وإشعارات لأولياء الأمور بناءً
   على أحداث التحضير — مثال: عند اختيار «غائب بدون عذر» وضغط اعتماد، تخرج
   الرسالة فوراً».

   و«إمكانية إضافة أحداث جديدة للرسائل مستقبلاً من قِبل الإدارة دون تدخل
   برمجي» — فالحدث والنص والوجهة كلها بيانات لا شيفرة.

   والقالب يقبل متغيّرات {الاسم} {التاريخ} {الحلقة} فيُكتب مرةً ويصلح لكلّ
   طالب.

   ⚠ الإرسال التلقائي إلى الهاتف يحتاج خادماً (خطة Blaze + بوّابة رسائل).
   المتاح هنا: الإشعار داخل النظام يطير وحده، وواتساب بزرٍّ يفتح المحادثة
   والنصُّ مكتوب — فلا يُكتب نصٌّ يدوياً ولا يُنسى مرسَل.
   ========================================================================= */

const MSG_EVENTS = [
  { k: "absent",     h: "غياب بدون عذر",
    d: "عند اعتماد التحضير بحالة «غائب»",
    to: "parent", on: true,
    body: "ابنكم {الطالب} لم يحضر حلقة {الحلقة} اليوم {التاريخ}. نرجو المتابعة." },

  { k: "late",       h: "تأخّر الطالب",
    d: "عند اعتماد التحضير بحالة «متأخر»",
    to: "parent", on: false,
    body: "ابنكم {الطالب} حضر متأخراً {الدقائق} دقيقة عن حلقة {الحلقة} اليوم {التاريخ}." },

  { k: "noRecite",   h: "حضر ولم يُسمّع",
    d: "حين ينتهي اليوم دون تسميع",
    to: "parent", on: false,
    body: "ابنكم {الطالب} حضر اليوم {التاريخ} ولم يُسمّع واجبه. نرجو متابعته في المنزل." },

  { k: "lowScore",   h: "تقييم دون الحدّ",
    d: "عند رصد تسميع دون حدّ الاعتماد",
    to: "parent", on: false,
    body: "تسميع ابنكم {الطالب} اليوم {التاريخ} كان {الدرجة}٪. سيُعاد الواجب غداً." },

  { k: "excel",      h: "تميّز في التسميع",
    d: "عند رصد تسميع ممتاز",
    to: "parent", on: false,
    body: "أحسن ابنكم {الطالب} اليوم في {الواجب} وحصل على {الدرجة}٪. نبارك له." },

  { k: "promote",    h: "الترقية لمستوى جديد",
    d: "عند اعتماد الترقية",
    to: "parent", on: true,
    body: "نبارك لكم ترقية ابنكم {الطالب} إلى {المستوى}." },

  { k: "accepted",   h: "قبول طلب التحاق",
    d: "عند اعتماد قبول الطالب بعد المقابلة",
    to: "parent", on: true,
    body: "نبشّركم بقبول {الطالب} في حلقاتنا. سنُبلغكم بموعد بدء حلقته قريباً." },

  { k: "teacherLate", h: "تأخّر المعلّم",
    d: "حين يتأخّر المعلّم عن موعد الحلقة",
    to: "supervisor", on: false,
    body: "تأخّر المعلّم {المعلم} عن حلقة {الحلقة} بمقدار {الدقائق} دقيقة." }
];

function msgEvent(k) {
  const d = MSG_EVENTS.find(x => x.k === k) || {};
  const saved = ((DB.settings || {}).msgEvents || {})[k] || {};
  return Object.assign({}, d, saved, {
    k,
    on: saved.on !== undefined ? !!saved.on : !!d.on,
    body: String(saved.body || d.body || "")
  });
}

function msgEvents() { return MSG_EVENTS.map(x => msgEvent(x.k)); }

/* ملء القالب — المتغيّر الذي لا قيمة له يُحذف بدل أن يظهر كقوسين */
function msgFill(body, vars) {
  let out = String(body || "");
  Object.keys(vars || {}).forEach(k => {
    out = out.split("{" + k + "}").join(vars[k] == null ? "" : String(vars[k]));
  });
  return out.replace(/\{[^}]*\}/g, "").replace(/\s{2,}/g, " ").trim();
}

/* هاتف الوجهة */
function msgPhoneFor(to, ctx) {
  if (to === "parent") {
    const st = ctx.student || {};
    return String(st.parent || st.parentPhone || st.phone || "");
  }
  if (to === "supervisor") {
    const sv = (cur("users") || []).find(u => u && isMgrRole(u.role) && u.active !== false);
    return sv ? String(sv.phone || "") : "";
  }
  return "";
}

/* =========================================================================
   الإطلاق
   -------------------------------------------------------------------------
   يُنادى من مواضع الحدث. يكتب رسالةً في الصندوق ويطلق إشعاراً، ويهيّئ
   رابط واتساب ليُرسَل بضغطة.
   ========================================================================= */
function msgFire(kind, ctx) {
  try {
    const ev = msgEvent(kind);
    if (!ev.on) return null;                 /* حدث معطَّل: لا يُطلق */

    const st = ctx.student || {};
    const text = msgFill(ev.body, {
      "الطالب": st.name || ctx.name || "",
      "الحلقة": st.circle || ctx.circle || "",
      "التاريخ": ctx.date || todayISO(),
      "الدقائق": ctx.minutes != null ? toArabicDigits(ctx.minutes) : "",
      "الدرجة": ctx.score != null ? toArabicDigits(ctx.score) : "",
      "الواجب": ctx.task || "",
      "المستوى": ctx.level || "",
      "المعلم": ctx.teacher || ""
    });

    /* مفتاح ثابت: الحدث نفسه لطالبٍ في يومٍ لا يتكرّر مهما أُعيد الرصد */
    const key = "msg|" + kind + "|" + (st.id || ctx.id || "") + "|" + (ctx.date || todayISO());
    if ((cur("msgOutbox") || []).some(m => String(m.key) === key)) return null;

    /* =================================================================
       كبحُ التكاليف — المواصفات: «منع تكرار إرسال رسالة الغياب النصية إذا
       تكرّر غياب الطالب لأيامٍ متتالية، وتحويلها تلقائياً لإشعارٍ مجانيٍّ
       داخل التطبيق». يُقاس على آخر يومٍ حُضّر فيه الطالب قبل هذا اليوم:
       إن كان غياباً فهذا تكرار — لا رسالةَ جوّالٍ جديدة، والإشعارُ يمضي.
       ================================================================= */
    if (kind === "absent" && st.id &&
        ((cfgFor(st.mosqueId)) || {}).msgCostCap === true) {
      const d0 = String(ctx.date || todayISO());
      const prev = (cur("attendance") || [])
        .filter(a => a && !a.staffId && String(a.studentId) === String(st.id) && String(a.date) < d0)
        .sort((x, y) => String(y.date).localeCompare(String(x.date)))[0];
      if (prev && prev.status === "غائب") {
        pushNotif({ key: "n" + key, title: ev.h,
          text: text + " (إشعار داخل التطبيق — لم تُرسل رسالة جوّال لتكرار الغياب)",
          type: "warn", label: "غياب متكرر" });
        return { capped: true, key };
      }
    }

    const phone = msgPhoneFor(ev.to, ctx);
    const rec = {
      id: "mo" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      key, kind, kindName: ev.h,
      to: ev.to, phone,
      studentId: String(st.id || ""), student: st.name || "",
      text, date: ctx.date || todayISO(), ts: Date.now(),
      sent: false,
      wa: phone ? waLink(phone, text) : "",
      termId: activeTermId()
    };

    if (!Array.isArray(DB.msgOutbox)) DB.msgOutbox = [];
    DB.msgOutbox.push(rec);
    persistSet("msgOutbox", rec);

    /* الإشعار داخل النظام يطير وحده — لا يحتاج خادماً */
    {
      const toId = ev.to === "parent"
        ? String((cur("users") || []).find(u =>
            u && u.role === "parent" && String(u.studentId || "") === String(st.id))
            ?.uid || "")
        : "";
      pushNotif(Object.assign({
        key: "n" + key, title: ev.h, text,
        type: kind === "excel" || kind === "promote" ? "success" : "warn",
        label: "رسالة"
      }, toId ? { toId } : { toRole: ev.to === "parent" ? "" : ev.to }));
    }

    return rec;
  } catch (e) { console.warn("msgFire:", e); return null; }
}

window.msgMarkSent = function (id) {
  const m = (cur("msgOutbox") || []).find(x => String(x.id) === String(id));
  if (!m) return;
  const _um = objUndo(m);
  m.sent = true;
  m.sentAt = Date.now();
  m.sentBy = meUser().name || "";
  /* (٧٣٢) المرفوضُ يعود غيرَ مُرسَل — كان يبقى «أُرسلت» في الشاشة وحدَها */
  mount();
  return saveOrUndo("msgOutbox", m, _um);
};

/* فتح واتساب وتعليم الرسالة مرسَلة معاً */
window.msgSendWa = function (id) {
  const m = (cur("msgOutbox") || []).find(x => String(x.id) === String(id));
  if (!m) return;
  if (!m.wa) { showToast("لا رقم جوال مسجَّل لهذه الجهة", "warn"); return; }
  /* الرابطُ من السجلّ: http(s) وحدَه يُفتح — لا javascript: */
  const waUrl = safeUrl(m.wa);
  if (!/^https?:/i.test(waUrl)) { showToast("رابط الواتساب غير صالح", "warn"); return; }
  window.open(waUrl, "_blank", "noopener");
  window.msgMarkSent(id);
};



/* =========================================================================
   شاشة صندوق الصادر
   ========================================================================= */
const MSGO = { tab: "pending" };
window.msgTab = function (t) { MSGO.tab = t; mount(); };

/* =========================================================================
   صندوق الرسائل — تحسينات ما قبل الخادم
   -------------------------------------------------------------------------
   الإرسال التلقائي إلى الجوال يحتاج خادماً وبوّابة رسائل، وليس متاحاً على
   خطة Spark. فالمتاح هنا أن يُختصر العمل اليدوي إلى أدنى حدّ:

     • رسائل الوليّ الواحد تُجمع في رسالةٍ واحدة — أبٌ له ثلاثة أبناء غابوا
       كان يستقبل ثلاث رسائل متفرّقة.
     • نسخ النص بضغطة لمن يرسل من تطبيقٍ آخر.
     • تنبيه بما مضى عليه يومٌ ولم يُرسَل — الرسالة المتأخّرة لا تنفع.
     • حذف ما لا يُراد إرساله بدل بقائه معلّقاً أبداً.
   ========================================================================= */

/* ولي أمر الطالب — حسابه في users مربوطٌ بـ studentId */


/* تجميع المعلَّق بالهاتف: رسالةٌ واحدة لكلّ رقم */
function outboxGrouped() {
  const pend = (cur("msgOutbox") || []).filter(m => !m.sent);
  const byPhone = {};

  pend.forEach(m => {
    const k = String(m.phone || "").replace(/\D/g, "") || ("no_" + m.id);
    if (!byPhone[k]) byPhone[k] = { phone: m.phone || "", items: [], names: new Set() };
    byPhone[k].items.push(m);
    if (m.student) byPhone[k].names.add(m.student);
  });

  return Object.keys(byPhone).map(k => {
    const g = byPhone[k];
    const names = [...g.names];
    /* نصّ واحد مرقّم حين تعدّدت — وواحدٌ صريح حين انفردت */
    const text = g.items.length === 1
      ? g.items[0].text
      : "السلام عليكم\n" + g.items.map((m, i) =>
          (i + 1) + ") " + m.text).join("\n");

    return {
      key: k, phone: g.phone, names,
      items: g.items, count: g.items.length, text,
      wa: g.phone ? waLink(g.phone, text) : "",
      oldest: Math.min(...g.items.map(m => m.ts || Date.now()))
    };
  }).sort((a, b) => a.oldest - b.oldest);
}

/* ما مضى عليه يومٌ ولم يُرسَل */
function outboxStale() {
  const day = 24 * 3600 * 1000;
  return (cur("msgOutbox") || []).filter(m =>
    !m.sent && (Date.now() - (m.ts || 0)) > day);
}

window.msgSendGroup = function (key) {
  const g = outboxGrouped().find(x => x.key === key);
  if (!g) return;
  if (!g.wa) { showToast("لا رقم جوال مسجَّل", "warn"); return; }

  window.open(g.wa, "_blank", "noopener");
  /* الرسائل المجمّعة تُعلَّم مرسَلةً معاً — نصّها ذهب في واحدة */
  g.items.forEach(m => window.msgMarkSent(m.id));
};

window.msgCopy = function (key) {
  const g = outboxGrouped().find(x => x.key === key);
  if (!g) return;
  const done = () => showToast("نُسخ النص — الصقه حيث شئت", "success");

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(g.text).then(done).catch(() => msgCopyFallback(g.text, done));
  } else msgCopyFallback(g.text, done);
};

/* المتصفحات القديمة والاتصال غير الآمن لا يتيحان الحافظة */
function msgCopyFallback(text, done) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    done();
  } catch (e) { showToast("تعذّر النسخ — حدّد النص يدوياً", "warn"); }
}

window.msgDrop = function (id) {
  const m = (cur("msgOutbox") || []).find(x => String(x.id) === String(id));
  if (!m) return;

  openModal("حذف الرسالة", m.student || "",
    noteCard(`ستُحذف هذه الرسالة ولن تُرسَل.
      <br>الحدث نفسه لن يولّدها ثانيةً في اليوم نفسه.`),
    `<button class="btn btn-danger" onclick="window.msgDropDo('${jsAttr(id)}')">حذف</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.msgDropDo = function (id) {
  const i = (DB.msgOutbox || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.msgOutbox.splice(i, 1); persistDelete("msgOutbox", id); }
  closeModal();
  showToast("حُذفت الرسالة", "success");
  mount();
};

window.msgDropGroup = function (key) {
  const g = outboxGrouped().find(x => x.key === key);
  if (!g) return;
  /* كانت تحذف المجموعة كلَّها بنقرة — تمرّ الآن ببوابة التأكيد كسائر الحذف (٤٢٨) */
  if (!needDelOk(toArabicDigits(g.count) + " رسالة", function () { window.msgDropGroup(key); })) return;
  g.items.forEach(m => {
    const i = (DB.msgOutbox || []).findIndex(x => String(x.id) === String(m.id));
    if (i > -1) { DB.msgOutbox.splice(i, 1); persistDelete("msgOutbox", m.id); }
  });
  showToast("حُذفت " + toArabicDigits(g.count) + " رسالة", "success");
  mount();
};

/* =========================================================================
   الشاشة
   ========================================================================= */
function adminOutbox() {
  const all = (cur("msgOutbox") || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const pend = all.filter(m => !m.sent);
  const sent = all.filter(m => m.sent);
  const groups = outboxGrouped();
  const stale = outboxStale();
  const noPhone = pend.filter(m => !m.phone).length;

  const ago = ts => {
    const h = Math.floor((Date.now() - (ts || Date.now())) / 3600000);
    if (h < 1) return "الآن";
    if (h < 24) return "منذ " + toArabicDigits(h) + " ساعة";
    return "منذ " + toArabicDigits(Math.floor(h / 24)) + " يوم";
  };

  const tabs = `<div class="fx-tabs">
    <button class="fx-tab${MSGO.tab === "pending" ? " on" : ""}"
      onclick="window.msgTab('pending')"><span>معلَّقة</span>
      <b>${toArabicDigits(pend.length)}</b></button>
    <button class="fx-tab${MSGO.tab === "sent" ? " on" : ""}"
      onclick="window.msgTab('sent')"><span>أُرسلت</span>
      <b>${toArabicDigits(sent.length)}</b></button>
  </div>`;

  if (MSGO.tab === "sent") {
    return `<div class="page">
      ${pageHead("رسائل أولياء الأمور", "ما أُرسل موثّقاً بمن أرسله ووقته")}
      ${tabs}
      <div class="card"><div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
        <thead><tr><th style="width:140px">إلى</th><th>النص</th>
          <th style="width:110px">أُرسلت</th><th style="width:120px">بواسطة</th></tr></thead>
        <tbody>${sent.length ? sent.map(m => `<tr>
          <td><strong>${esc(m.student || "—")}</strong>
            <div class="muted" style="font-size:11px">${esc(m.kindName || "")}</div></td>
          <td class="msg-text">${esc(m.text)}</td>
          <td class="muted" style="font-size:12px">${esc(ago(m.sentAt || m.ts))}</td>
          <td class="muted" style="font-size:12px">${esc(m.sentBy || "—")}</td>
        </tr>`).join("")
          : `<tr><td colspan="4" style="text-align:center;padding:26px" class="muted">
              لم تُرسَل رسائل بعد.</td></tr>`}</tbody>
      </table></div></div></div>
    </div>`;
  }

  const cards = groups.length ? groups.map(g => `<div class="msg-card${
      (Date.now() - g.oldest) > 86400000 ? " stale" : ""}">
    <div class="msg-card-top">
      <div>
        <strong>${esc(g.names.join(" · ") || "—")}</strong>
        <div class="muted" style="font-size:11.5px" dir="ltr">${esc(g.phone || "لا رقم")}</div>
      </div>
      <div class="msg-card-meta">
        ${g.count > 1 ? `<span class="msg-count">${toArabicDigits(g.count)} رسائل</span>` : ""}
        <span class="muted" style="font-size:11px">${esc(ago(g.oldest))}</span>
      </div>
    </div>

    <div class="msg-card-body">${esc(g.text)}</div>

    <div class="msg-card-acts">
      ${g.wa
        ? `<button class="btn btn-primary btn-sm" onclick="window.msgSendGroup('${jsAttr(g.key)}')">
            إرسال عبر واتساب</button>`
        : `<span class="muted" style="font-size:12px">لا رقم جوال — أضِفه في ملف الطالب</span>`}
      <button class="btn btn-ghost btn-sm" onclick="window.msgCopy('${jsAttr(g.key)}')">
        نسخ النص</button>
      ${g.count === 1
        ? `<button class="row-btn cp-danger" onclick="window.msgDrop('${jsAttr(g.items[0].id)}')"
            title="حذف">${ic("trash", 14)}</button>`
        : `<button class="row-btn cp-danger" onclick="window.msgDropGroup('${jsAttr(g.key)}')"
            title="حذف الكل">${ic("trash", 14)}</button>`}
    </div>
  </div>`).join("")
    : `<div class="card">${emptyState("لا رسائل معلَّقة",
        "تُولَّد تلقائياً عند وقوع أحداثها — الغياب والتأخّر والترقية وغيرها.")}</div>`;

  return `<div class="page">
    ${pageHead("رسائل أولياء الأمور",
      "رسائل الوليّ الواحد مجموعةٌ في واحدة — تُرسَل بضغطة")}
    ${tabs}

    ${stale.length ? `<div class="note-card" style="border-color:#f2c4c0;background:#fdeeed">
      <p><strong>${toArabicDigits(stale.length)}</strong> رسالة مضى عليها أكثر من يوم
      ولم تُرسَل. الرسالة المتأخّرة عن حدثها لا تنفع — أرسلها أو احذفها.</p></div>` : ""}

    ${noPhone ? noteCard(`<strong>${toArabicDigits(noPhone)}</strong> رسالة بلا رقم جوال.
      أضِف رقم وليّ الأمر في ملف الطالب لتُرسَل.`) : ""}

    ${groups.length > 1 ? `<div style="margin-bottom:14px">
      <button class="btn btn-primary btn-sm" onclick="window.msgSendAll()">
        فتح ${toArabicDigits(groups.filter(g => g.wa).length)} محادثة واتساب</button>
      </div>` : ""}

    <div class="msg-grid">${cards}</div>
  </div>`;
}

/* الإرسال الجماعي يعمل على المجموعات لا الرسائل المفردة */
window.msgSendAll = function () {
  const gs = outboxGrouped().filter(g => g.wa);
  if (!gs.length) { showToast("لا رسائل معلَّقة بأرقام", "info"); return; }

  openModal("فتح المحادثات", toArabicDigits(gs.length) + " محادثة",
    noteCard(`سيُفتح تبويب لكلّ وليّ أمر والنصّ مكتوب — تضغط «إرسال» في كلٍّ منها.
      <br>المتصفح قد يمنع فتح تبويبات كثيرة دفعةً واحدة، فاسمح بها إن سأل.`),
    `<button class="btn btn-primary" onclick="window.msgSendAllDo()">
       فتح ${toArabicDigits(gs.length)} تبويباً</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.msgSendAllDo = function () {
  const gs = outboxGrouped().filter(g => g.wa);
  closeModal();
  gs.forEach((g, i) => {
    setTimeout(() => {
      window.open(g.wa, "_blank", "noopener");
      g.items.forEach(m => window.msgMarkSent(m.id));
    }, i * 500);
  });
  showToast("يُفتح " + toArabicDigits(gs.length) + " تبويباً", "info");
};

/* =========================================================================
   إعدادات الأحداث
   ========================================================================= */
window.msgEvSet = function (k, field, v) {
  const s = DB.settings || (DB.settings = {});
  if (!s.msgEvents) s.msgEvents = {};
  if (!s.msgEvents[k]) s.msgEvents[k] = {};
  s.msgEvents[k][field] = field === "on" ? !!v : String(v || "");
};

window.msgCapSet = function (on) {
  const s = DB.settings || (DB.settings = {});
  s.msgCostCap = !!on;
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => { showToast(ok === false ? "تعذّر الحفظ"
      : (on ? "فُعّل كبح التكاليف" : "أُلغي كبح التكاليف"), ok === false ? "warn" : "success"); });
};

window.msgEvSave = function () {
  const s = DB.settings || {};
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => {
      showToast(ok === false ? "تعذّر الحفظ" : "حُفظت أحداث الرسائل",
                ok === false ? "warn" : "success");
      mount();
    });
};

window.msgEvReset = function () {
  const s = DB.settings || (DB.settings = {});
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  delete s.msgEvents;
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => { if (ok === false) { cfgUndo(_snap); mount(); return false; } showToast("أُعيدت النصوص الافتراضية", "success"); mount(); return true; });
};

function setPanelMessages() {
  const TO_AR = { parent: "ولي الأمر", supervisor: "المشرف", teacher: "المعلّم",
                  complexManager: "مدير المجمّع", mosqueManager: "مدير المسجد" };

  return `<div class="lv-wrap">
    ${noteCard(`المتغيّرات تُكتب بين قوسين فتُملأ لكل طالب:
      <code>{الطالب}</code> <code>{الحلقة}</code> <code>{التاريخ}</code>
      <code>{الدقائق}</code> <code>{الدرجة}</code> <code>{الواجب}</code>
      <code>{المستوى}</code> <code>{المعلم}</code>
      <br>ما لا قيمة له منها يُحذف من النص بدل أن يظهر كقوسين فارغين.`)}

    ${msgEvents().map(e => `<div class="card msg-ev${e.on ? "" : " off"}">
      <div class="fac-toolbar">
        <div><strong style="font-size:14.5px">${esc(e.h)}</strong>
          <div class="muted" style="font-size:11.5px;margin-top:2px">${esc(e.d)} ·
            إلى ${esc(TO_AR[e.to] || e.to)}</div></div>
        <label class="switch" style="margin-inline-start:auto">
          <input type="checkbox"${e.on ? " checked" : ""}
            onchange="window.msgEvSet('${jsAttr(e.k)}','on',this.checked);
                      this.closest('.msg-ev').classList.toggle('off',!this.checked)">
          <span class="slider"></span></label>
      </div>
      <div style="padding:0 16px 16px">
        <textarea class="msg-body" rows="2"
          onchange="window.msgEvSet('${jsAttr(e.k)}','body',this.value)">${esc(e.body)}</textarea>
      </div>
    </div>`).join("")}

    <div class="card" style="margin-top:6px">
      <div class="fac-toolbar">
        <div><strong style="font-size:14.5px">كبح التكاليف</strong>
          <div class="muted" style="font-size:11.5px;margin-top:2px">
            إذا تكرّر غياب الطالب أياماً متتالية لا تُكرَّر رسالة الجوّال، ويصل بدلها إشعارٌ مجانيّ داخل التطبيق</div></div>
        <label class="switch" style="margin-inline-start:auto">
          <input type="checkbox" id="msg_cap"${(DB.settings || {}).msgCostCap === true ? " checked" : ""}
            onchange="window.msgCapSet(this.checked)">
          <span class="slider"></span></label>
      </div>
    </div>

    <div style="display:flex;gap:8px;margin-top:4px">
      <button class="btn btn-primary btn-sm" onclick="window.msgEvSave()">حفظ الأحداث</button>
      <button class="btn btn-ghost btn-sm" onclick="window.msgEvReset()">النصوص الافتراضية</button>
    </div>

    ${noteCard(`<strong>الإرسال إلى الهاتف:</strong> الإشعار داخل النظام يصل وحده.
      أمّا رسالة الجوال فتحتاج خادماً وبوّابة رسائل (خطة Blaze)، والمتاح الآن
      زرّ واتساب يفتح المحادثة والنصّ مكتوب — من صفحة «رسائل أولياء الأمور».`)}
  </div>`;
}

/* =========================================================================
   إعدادات مواقيت الصلاة
   ========================================================================= */
window.praySave = function () {
  const s = DB.settings || (DB.settings = {});
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  s.prayerOn = !!document.getElementById("pr_on").checked;
  s.prayerCity = val("#pr_city") || "";
  s.prayerCountry = val("#pr_country") || "SA";
  s.prayerMethod = Number(val("#pr_method")) || 4;

  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => {
      if (ok === false) { cfgUndo(_snap); mount(); return false; }   /* (٤٩٠) */
      /* تُجلب فوراً ليرى المستخدم أثر ما ضبط */
      if (s.prayerOn && s.prayerCity) {
        window.fetchPrayerTimes(null, true).then(t => {
          showToast(t ? "حُفظت المواقيت — أذان اليوم جاهز"
                      : "حُفظ، لكن تعذّر جلب المواقيت — تأكّد من اسم المدينة والاتصال",
                    t ? "success" : "warn");
          mount();
        });
      } else { showToast("حُفظت الإعدادات", "success"); mount(); }
    });
};

window.prayRefresh = function () {
  window.fetchPrayerTimes(null, true).then(t => {
    showToast(t ? "حُدّثت مواقيت اليوم" : "تعذّر الجلب — تأكّد من الاتصال",
              t ? "success" : "warn");
    mount();
  });
};

function setPanelPrayer() {
  const c = prayerCfg();
  const t = prayerTimes();

  const METHODS = [
    { v: 4, h: "أم القرى — مكة المكرمة" },
    { v: 3, h: "رابطة العالم الإسلامي" },
    { v: 5, h: "الهيئة المصرية العامة للمساحة" },
    { v: 2, h: "الجمعية الإسلامية لأمريكا الشمالية" },
    { v: 1, h: "جامعة العلوم الإسلامية — كراتشي" }
  ];

  const linked = (cur("circles") || []).filter(x => x && x.anchor);

  return `<div class="lv-wrap">
    <div class="card" style="margin-bottom:18px">
      <div class="fac-toolbar">
        <div><strong style="font-size:15px">مواقيت الصلاة</strong>
          <div class="muted" style="font-size:11.5px;margin-top:2px">
            تُربط بها أوقات الحلقات فيتحرّك موعدها مع الأذان</div></div>
        <label class="switch" style="margin-inline-start:auto">
          <input type="checkbox" id="pr_on"${c.on ? " checked" : ""}>
          <span class="slider"></span></label>
      </div>

      <div class="form-grid" style="padding:0 16px 16px">
        <div class="field"><label>المدينة <span class="req">*</span></label>
          <input id="pr_city" value="${esc(c.city)}" placeholder="مثال: الرياض"></div>
        <div class="field"><label>الدولة</label>
          <input id="pr_country" value="${esc(c.country)}" placeholder="SA" dir="ltr"></div>
        <div class="field full"><label>طريقة الحساب</label>
          <select id="pr_method">${METHODS.map(m =>
            `<option value="${m.v}"${c.method === m.v ? " selected" : ""}>${esc(m.h)}</option>`).join("")}</select></div>
      </div>

      <div style="display:flex;gap:8px;padding:0 16px 16px">
        <button class="btn btn-primary btn-sm" onclick="window.praySave()">حفظ</button>
        ${c.on && c.city ? `<button class="btn btn-ghost btn-sm"
          onclick="window.prayRefresh()">تحديث مواقيت اليوم</button>` : ""}
      </div>
    </div>

    ${t ? `<div class="card" style="margin-bottom:18px">
      <div class="fac-toolbar"><div><strong style="font-size:15px">مواقيت اليوم</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">${esc(t.city || "")} · ${
          esc(t.date || "")}</div></div></div>
      <div class="pray-grid">${PRAYERS.map(p2 =>
        `<div class="pray-item"><b>${esc(t[p2.k] || "—")}</b><span>${esc(p2.h)}</span></div>`).join("")}</div>
    </div>` : c.on ? noteCard(`لم تُجلب مواقيت اليوم بعد. تأكّد من اسم المدينة
      بالإنجليزية أو العربية (مثل Riyadh أو الرياض) ومن الاتصال بالإنترنت.`) : ""}

    ${linked.length ? `<div class="card">
      <div class="fac-toolbar"><div><strong style="font-size:15px">حلقات مرتبطة بالأذان</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          ${toArabicDigits(linked.length)} حلقة يتحرّك وقتها يومياً</div></div></div>
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
        <thead><tr><th>الحلقة</th><th>التوقيت</th><th>اليوم</th></tr></thead>
        <tbody>${linked.map(x => `<tr>
          <td><strong>${esc(x.name)}</strong></td>
          <td class="muted">بعد ${esc(prayerAr(x.anchor))}${
            x.offset ? " بـ" + toArabicDigits(x.offset) + " دقيقة" : ""}</td>
          <td class="pt-num" dir="ltr">${esc(circleStartAt(x) || "—")}</td>
        </tr>`).join("")}</tbody></table></div></div>
    </div>` : noteCard(`لا حلقة مرتبطة بالأذان بعد. اربطها من صفحة الحلقات:
      عدّل الحلقة ← توقيت الحلقة ← «مرتبط بأذان».`)}

    ${noteCard(`<strong>الإجازة التلقائية:</strong> إذا انتهى وقت الحلقة ولم يسجّل
      المعلّم حضوره ولا حضور طلابه، يُعلَّم اليوم إجازةً اضطرارية فلا تُحتسب
      على الطلاب متأخّرات تعويضية.`)}
  </div>`;
}

/* =========================================================================
   لوحةُ «إدارة الصلاحيات» — الافتراضيُّ العامُّ لكلّ المعلّمين
   -------------------------------------------------------------------------
   القائمةُ هي TEACHER_PERMS نفسُها التي في بطاقة المعلّم، لا نسخةً ثانيةً
   منها: ما يُضاف هناك يظهر هنا من تلقائه.
   ========================================================================= */
function setPanelPerms() {
  const g = permsDefaults();
  const on = k => g[k] !== undefined ? g[k] !== false : permDefOn(k);
  const edit = canPermsSetup();
  const total = TEACHER_PERMS.filter(x => x.k).length;
  const offN = TEACHER_PERMS.filter(x => x.k && !on(x.k)).length;

  return `<div class="pm-wrap">
    <div class="tm-top">
      <strong class="tm-title">إدارة الصلاحيات</strong>
    </div>

    <div class="tm-info">${ic("info", 18)}
      <span>هذا هو الافتراضيُّ العامُّ لكلّ المعلّمين — المستندُ واحدٌ، فما يُغيَّر
      هنا يسري على الجميع. وما ضُبط في بطاقة معلّمٍ بعينه يغلب هذا الضبط
      لذلك المعلّم وحدَه.
      ${edit ? "" : "<b>العرضُ هنا للاطلاع — الضبطُ من صلاحية مدير النظام أو مدير المسجد.</b>"}</span>
    </div>

    <div class="pm-sum">
      <span class="pm-pill on"><b>${toArabicDigits(total - offN)}</b> مفعّلة</span>
      <span class="pm-pill off"><b>${toArabicDigits(offN)}</b> معطّلة</span>
    </div>

    <div class="perm-box pm-box">${TEACHER_PERMS.map(item => {
      if (item.g) return `<div class="perm-group">${esc(item.g)}</div>`;
      return `<label class="perm-row ${on(item.k) ? "on" : ""}${edit ? "" : " pm-ro"}">
        <input type="checkbox" data-permdef="${esc(item.k)}" ${on(item.k) ? "checked" : ""}
          ${edit ? "" : "disabled"} onchange="window.permDefSet('${jsAttr(item.k)}', this.checked)">
        <span class="perm-txt">
          <strong>${esc(item.h)}</strong>
          ${item.d ? `<span class="perm-d">${esc(item.d)}</span>` : ""}
        </span>
        <span class="perm-state">${on(item.k) ? "مفعّلة" : "معطّلة"}</span>
      </label>`;
    }).join("")}</div>
  </div>`;
}

window.permDefSet = function (k, val2) {
  if (!canPermsSetup()) {
    showToast("ضبطُ الصلاحيات العامّة من صلاحية مدير النظام أو مدير المسجد", "warn");
    mount(); return;
  }
  if (!DB.settings) DB.settings = {};
  /* (٥٧٦) «فُعّلت/عُطّلت» بعد قبول الخادم — وإن رُفض عادت الصلاحيةُ كما كانت */
  const _snap = JSON.stringify(DB.settings);
  const g = Object.assign({}, permsDefaults());
  g[String(k)] = !!val2;
  DB.settings.teacherPerms = g;

  /* يُكتب في مستندٍ مستقلٍّ لا يحمل إلا هذه المفاتيح — لا في كتلة
     الإعدادات كلِّها كما تفعل بقيّةُ الشاشات. قاعدةُ الخادم تفتح هذا
     المستندَ وحدَه للمعلّم، فلو كُتبت الكتلةُ كاملةً لاستطاع المعلّمُ أن
     يدوس كلَّ إعدادات النظام معها. ولأن loadSettings يدمج مستنداتِ
     settings جميعاً، يبقى DB.settings.teacherPerms مقروءاً كما كان. */
  return saveOrUndo("settings", { id: "teacherPerms", teacherPerms: g }, () => cfgUndo(_snap)).then(ok => {
    if (!ok) return false;
    const item = TEACHER_PERMS.find(x => String(x.k) === String(k)) || {};
    showToast((val2 ? "فُعّلت " : "عُطّلت ") + (item.h || ""), "success");
    mount();
    return true;
  });
};

/* =========================================================================
   لوحةُ «تطبيق المعلم» — ما تضبطه الإدارةُ لتطبيق المعلّم
   -------------------------------------------------------------------------
   أوّلُ ما فيها رسالةُ الترحيب: تنصُّ الوثيقةُ على أن تظهر للمعلّم بعد
   دخوله وتحدّدها الإدارة. وتُحفظ في مستندٍ مستقلٍّ من settings كغيرها من
   إعدادات هذه الشاشة، فلا تُكتب كتلةُ الإعدادات كاملةً في كلّ حفظ.
   ========================================================================= */
function teacherWelcome() {
  return String(((DB.settings || {}).teacherWelcome) || "");
}

/* =========================================================================
   تطبيقُ الطالب — ما تضبطه الإدارةُ ويظهر أثرُه عند الطالب
   -------------------------------------------------------------------------
   كانت نوافذُ الطالب وإحصاءاتُه ومراسلتُه مكتوبةً في الشيفرة، فلا تملك
   الإدارةُ منها شيئاً: لا منعَ مراسلةٍ ولا إخفاءَ نافذةٍ ولا اختيارَ ما
   يظهر في تقاريره. هنا تُجمع في مفتاحٍ واحدٍ داخل settings/general —
   لا مجموعةَ جديدة — ويُقرأ في كلّ شاشةٍ عند الرسم، فينعكس تغييرُ
   الإدارة فوراً. ومفتاحُه في MOSQUE_CFG_KEYS فلكلّ مسجدٍ أن يَعدِل عنه.
   ========================================================================= */
const STUAPP_DEFAULTS = {
  /* المراسلة ومن يُراسَل */
  chat: true,
  chatTo: { teacher: true, admin: true },
  /* النوافذُ الظاهرةُ في شريطه السفليّ */
  show: { mushaf: true, reports: true, store: true, audio: true },
  /* ما يظهر في رئيسيته */
  home: { streaks: true, tasks: true, points: true, duty: true },
  /* أقسامُ تقاريره */
  reports: { att: true, perf: true, path: true, qmap: true, badges: true }
};

/* الإعداداتُ المدموجة: الافتراضُ ثمّ ما حفظته الإدارةُ (وطبقةُ المسجد
   مدموجةٌ أصلاً في DB.settings عبر cfgApplyOverlay). */
function stuAppCfg() {
  const s = (DB.settings || {}).studentApp;
  const out = JSON.parse(JSON.stringify(STUAPP_DEFAULTS));
  if (s && typeof s === "object") {
    Object.keys(out).forEach(k => {
      if (s[k] === undefined) return;
      if (out[k] && typeof out[k] === "object") Object.assign(out[k], s[k] || {});
      else out[k] = s[k];
    });
  }
  return out;
}

/* سؤالٌ واحدٌ بمسارٍ مثل "reports.att" أو "chat" */
function stuAppOn(path) {
  const p = String(path || "").split(".");
  let v = stuAppCfg();
  for (let i = 0; i < p.length; i++) {
    if (v == null || typeof v !== "object") return false;
    v = v[p[i]];
  }
  return v !== false;
}
window.stuAppOn = stuAppOn;

/* جهاتُ المراسلة المسموحة — تُقرأ في شاشة رسائل الطالب ووليّ الأمر */
function stuChatTargets() {
  if (!stuAppOn("chat")) return [];
  const c = stuAppCfg().chatTo || {};
  const out = [];
  if (c.teacher !== false) out.push({ k: "teacher", h: "معلّم الحلقة" });
  if (c.admin !== false) out.push({ k: "admin", h: "إدارة المجمّع" });
  return out;
}
window.stuChatTargets = stuChatTargets;

/* لوحةُ الإدارة */
const STUAPP_ROWS = [
  ["chat",           "السماح بالمراسلة",        "يظهر زرُّ المحادثات في تطبيق الطالب"],
  ["chatTo.teacher", "مراسلة معلّم الحلقة",     ""],
  ["chatTo.admin",   "مراسلة إدارة المجمّع",    ""],
  ["show.mushaf",    "نافذة المصحف التفاعلي",   ""],
  ["show.reports",   "نافذة التقارير",          ""],
  ["show.store",     "نافذة المتجر",            ""],
  ["show.audio",     "القرآن الكريم المسموع",   "زرُّ المسموع داخل المصحف التفاعلي"],
  ["home.streaks",   "استريكاتي في الرئيسية",   ""],
  ["home.tasks",     "مهامُّ اليوم",             ""],
  ["home.points",    "رصيدُ النقاط",             ""],
  ["home.duty",      "واجبُ اليوم في الرئيسية",  ""],
  ["reports.att",    "تقارير: إحصاءُ الحضور",    ""],
  ["reports.perf",   "تقارير: إحصاءُ التسميع",   ""],
  ["reports.path",   "تقارير: المسار",           ""],
  ["reports.qmap",   "تقارير: خريطةُ التقدّم",    ""],
  ["reports.badges", "تقارير: الشارات", ""]
];

function setPanelStudentApp() {
  const edit = cfgCanEdit();
  const rows = STUAPP_ROWS.map(([p, h, d], i) => `<tr>
    <td><strong>${esc(h)}</strong>${d ? `<div class="muted" style="font-size:11.5px">${esc(d)}</div>` : ""}</td>
    <td><label class="sy-sw"><input type="checkbox" id="sa_on_${i}"
      ${stuAppOn(p) ? "checked" : ""} ${edit ? "" : "disabled"}><span></span></label></td>
  </tr>`).join("");

  return `<div class="pm-wrap">
    <div class="tm-top"><strong class="tm-title">تطبيق الطالب</strong></div>
    <div class="tm-info">${ic("info", 18)}
      <span>ما تضبطه هنا ينعكس على موقع الطالب وتطبيقِه فوراً.
      ${edit ? "" : "<b>العرضُ هنا للاطلاع — الضبطُ من صلاحية مدير النظام أو مدير المسجد.</b>"}</span>
    </div>
    <div class="sp-card">
      <div class="sp-cardhead"><div><h3>المراسلة والنوافذ والإحصاءات</h3>
        <p>ما يراه الطالبُ وما يُمنع منه</p></div></div>
      <table class="ptable"><thead><tr><th>العنصر</th><th>يظهر</th></tr></thead>
        <tbody>${rows}</tbody></table>
      ${edit ? `<div class="row-actions" style="margin-top:10px">
        <button class="btn btn-primary btn-sm" onclick="window.stuAppSave()">${
          ic("check", 15)} حفظ الإعدادات</button></div>` : ""}
    </div>
  </div>`;
}

window.stuAppSave = function () {
  if (!(cfgCanEdit())) {
    showToast("الضبطُ من صلاحية مدير النظام", "warn"); return;
  }
  const cfg = JSON.parse(JSON.stringify(STUAPP_DEFAULTS));
  STUAPP_ROWS.forEach(([p], i) => {
    const on = !!(document.getElementById("sa_on_" + i) || {}).checked;
    const parts = p.split(".");
    if (parts.length === 1) cfg[parts[0]] = on;
    else { cfg[parts[0]] = cfg[parts[0]] || {}; cfg[parts[0]][parts[1]] = on; }
  });
  /* (٥٢٣) لقطةٌ تُعاد إن رُفض الحفظ، و«حُفظت» بعد قبول الخادم */
  const _snap = JSON.stringify(DB.settings || {});
  DB.settings = DB.settings || {};
  DB.settings.studentApp = cfg;
  return Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, DB.settings))).then(ok => {
    if (ok === false) { cfgUndo(_snap); mount(); return false; }
    showToast("حُفظت إعداداتُ تطبيق الطالب", "success");
    mount();
    return true;
  });
};

/* =========================================================================
   الشاراتُ والتحفيز — ضبطُ مدير النظام
   -------------------------------------------------------------------------
   المواصفات: «الأمور الخاصة بالشارات تصير: انضباط حضور (المدة) · انضباط
   تسميع (المدة) · بدون أخطاء (المدة) · تسميع كل الواجبات (المدة) · يدوي —
   من قبل مدير النظام».
   فكلُّ شرطٍ يُفعَّل وحدَه ولـه مدّتُه بالأيام، والشارةُ تُنال متى تحقّقت
   الشروطُ المفعَّلةُ كلُّها — أو منحَها مديرُ النظام بيده من بطاقة الطالب.
   ========================================================================= */
/* =========================================================================
   صورُ القرّاء — تضبطها الإدارةُ بروابطَ تملكها
   -------------------------------------------------------------------------
   لم يُشحن مع النظام صورةُ شيخٍ واحدة: لم يُوجد مصدرٌ بترخيصٍ واضح،
   والمواصفاتُ تمنع الصورَ العشوائية. فالبطاقةُ بهويّة المشروع حتى تضع
   الإدارةُ صورةً تملك حقَّها، وتُحفظ في settings/general لا في مجموعةٍ جديدة.
   ========================================================================= */
function setPanelQaImages() {
  const edit = isTopAdmin();
  const im = qaImages();
  const rows = QA_RECITERS.map(r => `<tr>
    <td class="pt-name">${esc(r.name)}
      <div class="muted" style="font-size:11.5px">${esc(r.riwaya)}</div></td>
    <td><span class="qa-ava sm">${im[r.id]
      ? `<img src="${esc(im[r.id])}" alt="">` : `<i>${esc(r.letter)}</i>`}</span></td>
    <td><input id="qai_${esc(r.id)}" dir="ltr" placeholder="https://… (اتركه فارغاً للبطاقة النصّية)"
      value="${esc(String(im[r.id] || ""))}" ${edit ? "" : "disabled"}></td>
  </tr>`).join("");

  return `<div class="pm-wrap">
    <div class="tm-top"><strong class="tm-title">صور القرّاء</strong></div>
    <div class="tm-info">${ic("info", 18)}
      <span>ضعْ رابطَ صورةٍ تملك حقَّ استعمالها. ولا يُشحن مع النظام صورةُ أحد:
      ترخيصُ صور المشايخ غيرُ معلوم، فالبطاقةُ نصّيةٌ بهويّة المشروع حتى تضع بديلاً.
      ${edit ? "" : "<b>الضبطُ من صلاحية مدير النظام.</b>"}</span></div>
    <div class="sp-card">
      <table class="ptable"><thead><tr><th>القارئ</th><th>المعاينة</th><th>رابط الصورة</th></tr></thead>
        <tbody>${rows}</tbody></table>
      ${edit ? `<div class="row-actions" style="margin-top:10px">
        <button class="btn btn-primary btn-sm" onclick="window.qaImagesSave()">${
          ic("check", 15)} حفظ الصور</button></div>` : ""}
    </div>
  </div>`;
}

window.qaImagesSave = function () {
  if (!(isTopAdmin())) {
    showToast("الضبطُ من صلاحية مدير النظام", "warn"); return;
  }
  const out = {};
  QA_RECITERS.forEach(r => {
    const v = String(((document.getElementById("qai_" + r.id) || {}).value) || "").trim();
    /* روابطُ الصور وحدَها: ما ليس http(s) لا يُحفظ */
    if (v && /^https?:\/\//i.test(v)) out[r.id] = v;
  });
  /* (٥٢٣) لقطةٌ تُعاد إن رُفض الحفظ، و«حُفظت» بعد قبول الخادم */
  const _snap = JSON.stringify(DB.settings || {});
  DB.settings = DB.settings || {};
  DB.settings.qaImages = out;
  return Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, DB.settings))).then(ok => {
    if (ok === false) { cfgUndo(_snap); mount(); return false; }
    showToast("حُفظت صورُ القرّاء", "success");
    mount();
    return true;
  });
};

function setPanelBadges() {
  const edit = badgeMay();
  const c = badgeCfg(null);
  const list = badgeListAll();

  /* سطران لكلّ شارة: الاسمُ وأيقونتُه في الأعلى، والمتطلَّبُ تحته — فيتّسع
     النصُّ ولا تختفي خانةٌ خلف تمريرٍ أفقيّ على الشاشات الضيّقة. */
  const rows = list.map((b, i) => `<tr>
    <td class="bdg-cname">
      <div class="bdg-line">
        <span class="bdg-ico-p" id="bgl_p_${i}">${ic(b.icon, 18)}</span>
        <select id="bgl_i_${i}" class="bdg-sel ico" title="أيقونة الشارة"
          ${edit ? "" : "disabled"} onchange="window.badgeIcoPrev(${i})">
          ${BADGE_ICONS.map(k => `<option value="${esc(k)}"${
            b.icon === k ? " selected" : ""}>${esc(BADGE_ICON_AR[k] || k)}</option>`).join("")}
        </select>
        <input id="bgl_n_${i}" value="${esc(b.name)}" maxlength="40"
          placeholder="اسم الشارة" ${edit ? "" : "disabled"}>
      </div>
      <input id="bgl_r_${i}" value="${esc(b.req)}" maxlength="120"
        placeholder="متطلّب الإنجاز كما يراه الطالب" ${edit ? "" : "disabled"}>
    </td>
    <td class="bdg-cway">
      <select id="bgl_k_${i}" class="bdg-sel" ${edit ? "" : "disabled"}>
        <option value=""${b.rule ? "" : " selected"}>يدويّ — تمنحها بنفسك</option>
        ${BADGE_RULES.map(r => `<option value="${esc(r.k)}"${
          b.rule === r.k ? " selected" : ""}>${esc(r.h)}</option>`).join("")}
      </select>
      <div class="bdg-line">
        <input class="bdg-days" id="bgl_d_${i}" type="number" min="1" max="365"
          value="${esc(String(b.days))}" ${edit ? "" : "disabled"}>
        <span class="bdg-unit">يوماً متتالياً</span>
      </div>
    </td>
    <td><label class="sy-sw"><input type="checkbox" id="bgl_o_${i}"
      ${b.on ? "checked" : ""} ${edit ? "" : "disabled"}><span></span></label></td>
    <td class="pt-actions">${edit ? `<button class="row-btn cp-danger" title="حذف الشارة"
      onclick="window.badgeDel(${i})">${ic("trash", 14)}</button>` : "—"}</td>
  </tr>`).join("");

  return `<div class="pm-wrap">
    <div class="tm-top"><strong class="tm-title">الشارات والتحفيز</strong></div>
    <div class="tm-info">${ic("info", 18)}
      <span>الشاراتُ ليست متعلّقةً بالأشهر: تضع أنت اسمَ كلّ شارةٍ ومتطلَّبها،
      وينالها الطالبُ متى تحقّق متطلّبُها — فقد ينال ثلاثاً في شهرٍ واحد.
      و«يدويّ» يعني أنّك تمنحها بنفسك من بطاقة الطالب.
      و«المدّة» أيامٌ <b>متتاليةٌ</b> من أيام الطالب المسجَّلة.
      ${edit ? "" : "<b>الضبطُ من صلاحية مدير المسجد أو مدير المجمّع.</b>"}</span>
    </div>

    <div class="sp-card bdg-card">
      <div class="sp-cardhead"><div><h3>الشارات المعرَّفة</h3>
        <p>${toArabicDigits(list.length)} شارة</p></div>
        <div class="row-actions" style="align-items:center;gap:8px">
          <span class="muted" style="font-size:12.5px">إظهارُ الشارات للطالب</span>
          <label class="sy-sw"><input type="checkbox" id="bgx_on"
            ${c.on ? "checked" : ""} ${edit ? "" : "disabled"}><span></span></label></div></div>
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable bdg-lib">
        <thead><tr><th>الشارة ومتطلَّبُها</th><th>طريقة النيل ومدّتُها</th>
          <th>مفعَّلة</th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="4" class="rep-empty">
          <span>لا شارةَ بعد — أضفْ أولى شاراتك</span></td></tr>`}</tbody>
      </table></div></div>
      <div class="form-grid" style="padding:10px 0 4px">
        <div class="field full"><label>شرطٌ إضافيٌّ يراه الطالب (اختياريّ)</label>
          <input id="bgx_note" maxlength="90" ${edit ? "" : "disabled"}
            placeholder="مثال: إتمامُ حفظ جزءٍ كاملٍ في الشهر"
            value="${esc(String(c.note || ""))}"></div>
      </div>
      ${edit ? `<div class="row-actions" style="margin-top:10px">
        <button class="btn btn-primary btn-sm" onclick="window.badgeCfgSave()">${
          ic("check", 15)} حفظ الشارات</button>
        <button class="btn btn-ghost btn-sm" onclick="window.badgeAdd()">${
          ic("plus", 15)} شارة جديدة</button></div>` : ""}
    </div>
  </div>`;
}

/* معاينةُ الأيقونة بجانب قائمتها — فلا يختارُ المديرُ اسماً لا يرى شكلَه */
window.badgeIcoPrev = function (i) {
  const s = document.getElementById("bgl_i_" + i);
  const p = document.getElementById("bgl_p_" + i);
  if (s && p) p.innerHTML = ic(String(s.value || "trophy"), 18);
};

/* ما في الشاشة الآن — يُقرأ قبل الإضافة والحذف فلا يضيع ما كُتب */
function badgeRead() {
  const list = badgeListAll();
  return list.map((b, i) => {
    const g = id => (document.getElementById(id) || {});
    const nm = g("bgl_n_" + i).value;
    return badgeNorm({
      id: b.id,
      name: nm === undefined ? b.name : String(nm).trim(),
      req:  g("bgl_r_" + i).value === undefined ? b.req : String(g("bgl_r_" + i).value).trim(),
      rule: g("bgl_k_" + i).value === undefined ? b.rule : g("bgl_k_" + i).value,
      days: g("bgl_d_" + i).value === undefined ? b.days : g("bgl_d_" + i).value,
      icon: g("bgl_i_" + i).value === undefined ? b.icon : g("bgl_i_" + i).value,
      on:   g("bgl_o_" + i).checked === undefined ? b.on : !!g("bgl_o_" + i).checked
    }, i);
  }).filter(b => b.name);
}

function badgeLibSave(list, extra) {
  DB.settings = DB.settings || {};
  const cur0 = badgeLib() || {};
  const lib = {
    list: Array.isArray(list) ? list : (cur0.list || []),
    on:   (extra && extra.on !== undefined) ? !!extra.on
          : (cur0.on !== undefined ? !!cur0.on : badgeCfg(null).on),
    note: String((extra && extra.note !== undefined) ? extra.note
          : (cur0.note !== undefined ? cur0.note : (badgeCfg(null).note || "")))
  };
  const _had = Object.prototype.hasOwnProperty.call(DB.settings, "badgeLib"), _old = DB.settings.badgeLib;
  DB.settings.badgeLib = lib;
  /* مستندٌ مستقلٌّ بمفتاحه وحدَه — لا كتلةُ الإعدادات كلُّها.
     (٧٢٩) والمرفوضُ تعود معه المكتبةُ كما كانت، ويُرجَع الوعدُ ليُعلن النجاحُ بعد القبول */
  return saveOrUndo("settings", { id: "badges", badgeLib: lib }, () => {
    if (_had) DB.settings.badgeLib = _old; else delete DB.settings.badgeLib;
  });
}

window.badgeAdd = function () {
  if (!badgeMay()) { showToast(BADGE_DENY_MSG, "warn"); return; }
  const list = badgeRead();
  list.push(badgeNorm({ id: "bg" + Date.now(), name: "شارة جديدة", req: "",
                        rule: "", days: 8, icon: "trophy", on: true }, list.length));
  return badgeLibSave(list).then(ok => {
    if (!ok) return false;
    showToast("أُضيفت شارةٌ جديدة — سمِّها وحدّد متطلّبها", "success");
    mount(); return true;
  });
};

window.badgeDel = function (i) {
  if (!badgeMay()) { showToast(BADGE_DENY_MSG, "warn"); return; }
  const list = badgeRead();
  const b = list[Number(i)];
  if (!b) return;
  openModal("حذف الشارة", esc(b.name),
    noteCard("ستُحذف الشارةُ من المكتبة. وما مُنح منها للطلاب يدوياً يبقى في سجلّاتهم ولا يُعرض."),
    `<button class="btn btn-danger" onclick="window.badgeDelDo('${jsAttr(b.id)}')">حذف</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.badgeDelDo = function (id) {
  if (!badgeMay()) return;
  return badgeLibSave(badgeRead().filter(b => String(b.id) !== String(id))).then(ok => {
    if (!ok) return false;
    closeModal();
    showToast("حُذفت الشارة", "success");
    mount(); return true;
  });
};

window.badgeCfgSave = function () {
  if (!badgeMay()) { showToast(BADGE_DENY_MSG, "warn"); return; }
  const g = id => (document.getElementById(id) || {});
  return badgeLibSave(badgeRead(), {
    on: !!g("bgx_on").checked,
    note: String(g("bgx_note").value || "").trim().slice(0, 90)
  }).then(ok => {
    if (!ok) return false;
    showToast("حُفظت الشارات", "success");
    mount(); return true;
  });
};

window.spBadges = function (id) {
  const st = (cur("students") || []).find(x => String(x.id) === String(id));
  if (!st) { showToast("لم يُعثر على الطالب", "warn"); return; }
  const list = badgeListAll();
  const rows = list.map(b => {
    const s = badgeState(st, b);
    const has = badgeAwarded(st, b.id);
    return `<tr>
      <td class="pt-name">${ic(b.icon, 15)} ${esc(b.name)}
        ${b.req ? `<div class="bdg-req">${esc(b.req)}</div>` : ""}</td>
      <td>${s.earned
            ? `<span class="pt-badge on">${has ? "يدوية" : "محقَّقة"}</span>`
            : '<span class="pt-badge off">لم تُنَل</span>'}</td>
      <td class="pt-num">${b.rule
        ? toArabicDigits(s.run) + " من " + toArabicDigits(s.need) + " يوماً" : "—"}</td>
      <td class="pt-actions">${has
        ? `<button class="row-btn cp-danger" title="سحب المنح"
             onclick="window.spBadgeGrant('${jsAttr(id)}','${jsAttr(b.id)}',0)">${ic("x", 14)}</button>`
        : `<button class="row-btn" title="منحُ الشارة"
             onclick="window.spBadgeGrant('${jsAttr(id)}','${jsAttr(b.id)}',1)">${ic("trophy", 14)}</button>`}</td>
    </tr>`;
  }).join("");

  openModal("شارات " + (st.name || ""), toArabicDigits(list.length) + " شارة",
    `${noteCard("امنحِ الشارةَ بيدك متى رأيتَ الطالبَ أهلاً لها — والمنحُ يعلو على الشرط. وتُضبط الشاراتُ من «الإعدادات ← الشارات والتحفيز».")}
     <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
       <thead><tr><th>الشارة</th><th>الحال</th><th>بلغ من المطلوب</th><th></th></tr></thead>
       <tbody>${rows || `<tr><td colspan="4" class="rep-empty">
         <span>لا شارةَ معرَّفةٌ بعد</span></td></tr>`}</tbody></table></div></div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

window.spBadgeGrant = function (id, bid, on) {
  if (!badgeMay()) {
    showToast("منحُ الشارات من صلاحية مدير المسجد أو مدير المجمّع", "warn"); return;
  }
  const st = (cur("students") || []).find(x => String(x.id) === String(id));
  if (!st) return;
  const u = (STATE && STATE.user) || {};
  const had = Object.prototype.hasOwnProperty.call(st, "badgeAwards"), prev = st.badgeAwards;
  const g = Object.assign({}, st.badgeAwards || {});
  if (Number(on)) g[String(bid)] = { ts: Date.now(), by: u.name || u.email || "—" };
  else delete g[String(bid)];
  st.badgeAwards = g;
  /* (٥٧٧) «مُنحت/سُحب» بعد قبول الخادم — وإن رُفض عادت الشاراتُ كما كانت في النافذة */
  return Promise.resolve(persistSet("students", st)).then(ok => {
    if (ok === false) {
      if (had) st.badgeAwards = prev; else delete st.badgeAwards;
      window.spBadges(id);
      return false;
    }
    showToast(Number(on) ? "مُنحت الشارة" : "سُحب المنح", "success");
    window.spBadges(id);
    return true;
  });
};

function setPanelTeacherApp() {
  const w = teacherWelcome();
  const edit = cfgCanEdit();

  return `<div class="pm-wrap">
    <div class="tm-top"><strong class="tm-title">تطبيق المعلم</strong></div>

    <div class="tm-info">${ic("info", 18)}
      <span>ما تضبطه الإدارةُ هنا يظهر للمعلّمين في تطبيقهم.
      ${edit ? "" : "<b>العرضُ هنا للاطلاع — الضبطُ من صلاحية مدير النظام أو مدير المسجد.</b>"}</span>
    </div>

    <div class="sp-card">
      <div class="sp-cardhead"><div><h3>رسالة الترحيب</h3>
        <p>تظهر للمعلّم في لوحته بعد تسجيل الدخول</p></div></div>
      <div class="form-grid">
        <div class="field full">
          <label>نصُّ الرسالة</label>
          <textarea id="twMsg" rows="3" ${edit ? "" : "disabled"}
            placeholder="مثال: حيّاك الله معلّمنا الفاضل — بارك الله في جهدك مع طلابك."
            >${esc(w)}</textarea>
          <div class="hint">اتركه فارغاً فلا تُعرض رسالةٌ أصلاً.</div>
        </div>
      </div>
      ${edit ? `<div class="sp-acts">
        <button type="button" class="btn btn-primary" onclick="window.twSave()">حفظ الرسالة</button>
      </div>` : ""}
    </div>

    ${/* عناصرُ التقييم والتقرير: ضبطُهما هنا لأنّهما ممّا يظهر للمعلّم */""}
    ${evalCfgPanel()}
    ${reptCfgPanel()}
    ${rateCfgPanel()}
  </div>`;
}

window.twSave = function () {
  if (!(cfgCanEdit())) {
    showToast("ضبطُ تطبيق المعلم من صلاحية مدير النظام", "warn"); return;
  }
  const el = document.getElementById("twMsg");
  const txt = String((el && el.value) || "").trim();
  /* (٥٢٣) لقطةٌ تُعاد إن رُفض الحفظ، و«حُفظت» بعد قبول الخادم */
  const _snap = JSON.stringify(DB.settings || {});
  if (!DB.settings) DB.settings = {};
  DB.settings.teacherWelcome = txt;
  return Promise.resolve(persistSet("settings", { id: "teacherApp", teacherWelcome: txt })).then(ok => {
    if (ok === false) { cfgUndo(_snap); mount(); return false; }
    showToast(txt ? "حُفظت رسالة الترحيب" : "أُزيلت رسالة الترحيب", "success");
    mount();
    return true;
  });
};

function setPanelMushaf() {
  const w = reciteWeights();
  return `<div class="lv-wrap">
    ${hwTypesPanel()}

    ${musCfgPanel()}

    <div class="card" style="margin-top:18px">
      <div class="fac-toolbar">
        <div><strong style="font-size:15px">طلاب خارج جدول اليوم</strong>
          <div class="muted" style="font-size:11.5px;margin-top:2px">
            كيف يظهر من ليس اليوم من أيام دوامه في شاشة التحضير</div></div>
      </div>
      <div class="form-grid" style="padding:0 16px 12px">
        <div class="field"><label>اعتماد الجلسة تلقائياً</label>
          <label class="switch" style="margin-top:6px">
            <input type="checkbox"${(DB.settings || {}).autoApprove !== false ? " checked" : ""}
              onchange="window.autoApproveSet(this.checked)">
            <span class="slider"></span></label>
          <small style="font-size:11px;color:var(--text-faint)">
            تُعتمد جلسةُ المشرف متى اكتمل تحضيرُها — والمعلّم يعتمد بنفسه</small></div>

        <div class="field"><label>حدّ الإعفاء عند المغادرة ٪</label>
          <input id="pex_pct" type="number" min="1" max="100" dir="ltr"
            value="${esc((DB.settings || {}).partialExemptPct || 50)}"
            onchange="window.partialPctSet(this.value)">
          <small style="font-size:11px;color:var(--text-faint)">
            من حضر هذه النسبة فأكثر ثمّ غادر يُعفى ممّا لم يُسمَّع</small></div>
      </div>

      <div style="padding:0 16px 16px">
        <label class="opt-row${(DB.settings || {}).offDutyMode !== "split" ? " on" : ""}">
          <input type="radio" name="offDutyMode" value="dim"
            ${(DB.settings || {}).offDutyMode !== "split" ? "checked" : ""}
            onchange="window.offDutySet('dim')">
          <div><strong>التمويه البصري</strong>
            <small>يظهر في القائمة باهتاً وخانة تحضيره مقفلة</small></div>
        </label>
        <label class="opt-row${(DB.settings || {}).offDutyMode === "split" ? " on" : ""}">
          <input type="radio" name="offDutyMode" value="split"
            ${(DB.settings || {}).offDutyMode === "split" ? "checked" : ""}
            onchange="window.offDutySet('split')">
          <div><strong>الفصل التام</strong>
            <small>يُعزل إلى قسمٍ مستقلّ أسفل الشاشة، ويُحضَّر استثناءً</small></div>
        </label>
      </div>
    </div>

    ${setPanelAttCfg()}

    ${maqraahPanel()}

    <div class="card" style="margin-top:18px">
      <div class="fac-toolbar">
        <div><strong style="font-size:15px">تقييم التسميع</strong>
          <div class="muted" style="font-size:11.5px;margin-top:2px">
            حدّ اعتماد الجلسة — دونه يُقترح التقدير «إعادة»</div></div>
      </div>
      <div class="form-grid" style="padding:0 16px 16px">
        <div class="field"><label>حدّ الاعتماد ٪</label>
          <input id="rec_pass" type="number" min="1" max="100" value="${esc(w.pass)}"></div>
      </div>
      <div style="padding:0 16px 16px">
        <button class="btn btn-primary btn-sm" onclick="window.recPassSave()">حفظ</button>
      </div>
    </div>
  </div>`;
}

window.recPassSave = function () {
  const v = Number(val("#rec_pass"));
  if (!isFinite(v) || v < 1 || v > 100) { showToast("النسبة بين ١ و ١٠٠", "warn"); return; }
  const s = DB.settings || (DB.settings = {});
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  s.recPass = v;
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => { if (ok === false) { cfgUndo(_snap); mount(); return false; } showToast("حُفظ حدّ الاعتماد", "success"); mount(); return true; });
};

/* =========================================================================
   أنواع الواجبات — لوحةٌ حقيقية
   -------------------------------------------------------------------------
   كانت الشيفرةُ قائمةً في adminSettings لكن بعدها `return` يسبقها، فلا
   تُنفَّذ أبداً: الشاشةُ موجودةٌ في الكود ومفقودةٌ من النظام. ولذلك لم
   يجدها المستخدمُ حين طُلب منه ضبطُ الترتيب والاشتراط.

   تُستخرَج هنا لوحةً تُستدعى، ويُعرض فيها الترتيبُ والشرطُ اللذان
   أُضيفا — فلا معنى لحقلٍ يُحفظ ولا يُرى.
   ========================================================================= */
function setPanelDuties() {
  const list = dutyTypesOrdered();
  const nameOf = id => {
    const d = (DB.dutyTypes || []).find(x => String(x.id) === String(id));
    return d ? (d.name || "—") : "";
  };

  const rows = list.length ? list.map(d => `<div class="wf-step">
      <span style="width:14px;height:14px;border-radius:4px;background:${esc(d.color || "var(--brand-main)")};flex-shrink:0"></span>
      <div class="wf-body"><strong>${esc(d.name || "—")}</strong>
        <div class="wf-meta">
          ${badge("الترتيب " + toArabicDigits(Number(d.order) || Number(d._o) || 0), "b-gray")}
          ${d.required ? badge("إلزامي", "b-teal") : badge("اختياري", "b-gray")}
          ${d.blocks ? badge("يمنع الواجب التالي", "b-amber") : badge("لا يمنع", "b-gray")}
          ${d.needsId ? badge("لا يُفتح إلا بعد: " + esc(nameOf(d.needsId)), "b-blue") : ""}
        </div>
      </div>
      <button class="row-btn" onclick="window.dutyDel('${jsAttr(d.id)}')" title="حذف">${ic("x", 14)}</button>
    </div>`).join("")
    : `<div class="muted" style="padding:14px">لا توجد أنواع واجبات معرّفة بعد.</div>`;

  return `<div class="section-head">
      <h3>أنواع الواجبات اليومية</h3>
      <button class="btn btn-soft btn-sm" data-action="modal-duty">${ic("plus", 14)} إضافة نوع واجب</button></div>
    ${noteCard("الترتيبُ تصاعديٌّ بالألزم، و«لا يُفتح إلا بعد» يشترط واجباً بعينه. المنعُ يُطبَّق عند الإسناد لا في العرض وحده.")}
    <div class="workflow">${rows}</div>`;
}

window.dutyDel = function (id) {
  if (!isTopAdmin() && !isMgrRole(myRoleNow())) { showToast("الحذف من صلاحية الإدارة", "warn"); return; }
  const i = (DB.dutyTypes || []).findIndex(x => String(x.id) === String(id));
  if (i < 0) return;
  const nm = DB.dutyTypes[i].name || "";
  if (!needDelOk("نوع الواجب «" + nm + "»",
    function () { window.dutyDel(id); })) return;
  DB.dutyTypes.splice(i, 1);
  try { persistDelete("dutyTypes", id); } catch (e) { console.warn("persistDelete:", e); }
  showToast("حُذف " + nm, "success");
  mount();
};

/* =========================================================================
   البرامج والخطط — صفحةٌ واحدةٌ تجمع ما تفرّق
   -------------------------------------------------------------------------
   كان كلٌّ في موضعه: البرامجُ قسمٌ، والمستوياتُ داخلَ كلِّ برنامج،
   والفتراتُ والأرشيفُ قسمٌ آخر، وأنواعُ الواجبات لا تُعرض أصلاً. فمن أراد
   ضبطَ خطةٍ تنقّل بين أربعة مواضع.

   تُجمع هنا في تبويباتٍ داخل القسم نفسِه — واللوحاتُ هي القائمةَ نفسُها
   تُستدعى، لا نسخةً ثانيةً منها. فما يُصلَح في موضعه يُصلَح هنا.
   ========================================================================= */
const PLN_TABS = [
  { k: "prog",   h: "البرامج والخطط" },
  { k: "curr",   h: "المناهج" },
  { k: "duties", h: "أنواع الواجبات" },
  { k: "terms",  h: "الفترات والأرشيف" }
];

function plnTab() {
  const v = String(STATE.plnTab || "");
  return PLN_TABS.some(x => x.k === v) ? v : "prog";
}

window.plnTabSet = function (k) {
  STATE.plnTab = k;
  mount();
};

function setPanelPlansHub() {
  const t = plnTab();
  const bar = `<div class="pln-tabs">${PLN_TABS.map(x =>
    `<button type="button" class="pln-tab${x.k === t ? " on" : ""}"
      onclick="window.plnTabSet('${x.k}')">${esc(x.h)}</button>`).join("")}</div>`;

  let body = "";
  if (t === "prog")   body = setPanelLevels();
  else if (t === "curr")   body = setPanelPrograms();
  else if (t === "duties") body = setPanelDuties();
  else if (t === "terms")  body = setPanelTerms();

  return bar + body;
}

function setPanelLevels() {
  const all = cur("programs");
  const rows = lvlRows();
  const active = all.filter(p2 => (p2.status || "فعال") === "فعال").length;
  const SR = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></svg>';
  const GRID = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="1.4"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.4"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.4"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.4"/></svg>';
  const OK = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.4l5 5L20 6.6"/></svg>';
  const FUN = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-inline-end:6px"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>';
  const BOOK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9.5 18h5"/></svg>';
  const EYE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.4 10-6.4S22 12 22 12s-3.6 6.4-10 6.4S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';
  const PEN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 3.5l4 4L8 20H4v-4z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 5v14M15 5v14"/></svg>';
  const PLAY  = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="none"><path d="M7 4.5l12 7.5-12 7.5z"/></svg>';
  const GEAR  = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.4M12 19.1v2.4M21.5 12h-2.4M4.9 12H2.5M18.7 5.3l-1.7 1.7M7 17l-1.7 1.7M18.7 18.7L17 17M7 7L5.3 5.3"/></svg>';

  return `<div class="lv-wrap">
    <div class="lv-top">
      <button type="button" class="lv-add" onclick="window.prgForm()">إضافة برنامج <span>+</span></button>
      <div class="lv-title"><strong>البرامج والخطط</strong><small>الخطط المثبَّتة وبرامج المدير ومستوياتها</small></div>
    </div>

    <!-- البرنامجان المثبَّتان في مقدّمة الصفحة: هما أوّلُ ما يُضبط، وكانا
         سطرين في جدولٍ لا يُميَّزان عن غيرهما. لكلٍّ بطاقةٌ بخياراته. -->
    <div class="sys-cards">${sysPrograms().map(sp => {
      const on = sp.status === "فعال";
      const cfgx = sysPrgCfg(sp.id);
      const bits = String(sp.id) === SARD_ID
        ? [ (cfgx.pillars.sard && cfgx.pillars.sard.name) || "السرد",
            cfgx.onEnd === "auto" ? "ينتقل تلقائياً إلى " + (cfgx.nextProgram || "—")
                                  : "الانتهاء بطلب اختبار" ]
        : sysAllPillars().filter(x => cfgx.pillars[x.k] && cfgx.pillars[x.k].on)
            .map(x => cfgx.pillars[x.k].name || x.base);
      return `<div class="sys-card${on ? "" : " off"}">
        <div class="sys-head">
          <span class="sys-ico">${ic("book", 18)}</span>
          <div class="sys-txt">
            <strong>${esc(sp.name)}</strong>
            <small>${esc(sp.note || "")}</small>
          </div>
          <span class="lv-pill ${on ? "on" : "off"}"><i></i>${on ? "فعال" : "متوقف"}</span>
        </div>
        <div class="sys-bits">
          <span class="sys-bit">${cfgx.scoped ? "خطة مسجدك — غير مثبتة" : "مثبتة"}</span>
          ${bits.length
          ? bits.map(b => `<span class="sys-bit">${esc(b)}</span>`).join("")
          : `<span class="muted" style="font-size:12.5px">لم تُضبط أركانه بعد</span>`}</div>
        <div class="sys-acts">
          ${/* (٦٥٨) «ألغِ زرّ التفاصيل» للخطة الافتراضية: كلُّ ما يلزمها في «الخيارات» */
            String(sp.id) === "sys_default" ? "" : `<button class="btn btn-ghost btn-sm" onclick="window.lvlView('${jsAttr(sp.id)}')">${ic("eye", 15)} التفاصيل</button>`}
          ${canPlanSetup() ? `<button class="btn btn-soft btn-sm"
            onclick="window.${String(sp.id) === "sys_default" ? "sysPrgEmpty" : "sysPrgSetup"}('${jsAttr(sp.id)}')">${ic("settings", 15)} الخيارات</button>` : ""}
          ${isTopAdmin() ? `<button class="btn btn-ghost btn-sm"
            onclick="window.sysPrgToggle('${jsAttr(sp.id)}')">${on ? "إيقاف" : "تفعيل"}</button>` : ""}
        </div>
      </div>`;
    }).join("")}</div>

    <div class="lv-bar">
      <div class="sh-search lv-search">${SR}<input value="${esc(LVL.q)}"
        placeholder="ابحث عن برنامج أو مالك..." onchange="window.lvlSearch(this.value)"></div>
      <button type="button" class="lv-stat${LVL.status === "فعال" ? " on" : ""}" onclick="window.lvlStatus('${LVL.status === "فعال" ? "" : "فعال"}')">
        <span class="lv-stat-ico ok">${OK}</span>
        <span class="lv-stat-txt"><b>${active}</b><small>برامج فعّالة</small></span>
      </button>
      <button type="button" class="lv-stat${LVL.status === "" ? " on" : ""}" onclick="window.lvlStatus('')">
        <span class="lv-stat-ico">${GRID}</span>
        <span class="lv-stat-txt"><b>${all.length}</b><small>إجمالي البرامج</small></span>
      </button>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable lv-table">
      <thead><tr>
        <th>الاسم</th><th>النوع</th><th>المالك</th>
        <th>${FUN}الحالة</th><th>المستويات</th><th>الطلاب</th><th>إجراءات</th>
      </tr></thead>
      <tbody id="lvlBody">${rows.length ? rows.map(r => {
        /* المثبَّتُ من النظام يُعرَّف بعلامته لا باسم مالكه: الاسمُ نصٌّ
           يُغيَّر من الإعدادات، والعلامةُ في تعريفه فلا تتبدّل. */
        const fixed = r.system === true;
        const sys = fixed || r.owner === "نظام إنجازي";
        const on = (r.status || "فعال") === "فعال";
        /* الصفُّ كلُّه يفتح التفاصيل: كان لا بدَّ من إصابة زرِّ العين
           الصغير، والأزرارُ داخلَه تُستثنى فلا يتعارض فعلان. */
        return `<tr data-id="${r.id}" class="lv-row${fixed ? " lv-fixed" : ""}"
          onclick="if(!event.target.closest('button')) window.lvlView('${jsAttr(r.id)}')">
          <td class="pt-name lv-name">${esc(r.name || "—")}${
            fixed ? ` <span class="lv-badge" title="${esc(r.note || "")}">مثبَّت</span>` : ""}</td>
          <td><span class="lv-type">${BOOK}${esc(r.type || "برنامج قرآني")}</span></td>
          <td class="${sys ? "lv-sys" : "lv-own"}">${esc(prgOwnerShown(r.owner) || "—")}</td>
          <td><span class="lv-pill ${on ? "on" : "off"}"><i></i>${on ? "فعال" : "متوقف"}</span></td>
          <td><button type="button" class="lv-num lv-numbtn" title="عرض مستويات البرنامج"
            onclick="event.stopPropagation(); window.lvlViewAt('${jsAttr(r.id)}','levels')"
            >${lvlCount(r.id)}</button></td>
          <td><button type="button" class="lv-num lv-numbtn" title="عرض طلاب البرنامج"
            onclick="event.stopPropagation(); window.lvlViewAt('${jsAttr(r.id)}','students')"
            >${lvlStudents(r.id)}</button></td>
          <td class="pt-actions">
            <button class="row-btn" onclick="${sys ? `window.lvlView('${jsAttr(r.id)}')` : `window.prgForm('${jsAttr(r.id)}')`}"
              title="${sys ? "عرض" : "تعديل"}">${sys ? EYE : PEN}</button>
            ${/* حذفُ البرنامج من صفّه: كان الحذفُ بالتحديد ثمّ زرِّ الشريط،
                 فلا يجده من يعمل في الصفّ. والمثبَّتُ من النظام لا يُحذف. */ ""}
            ${fixed ? "" : `<button class="row-btn rb-del" onclick="window.prgRowDelete('${jsAttr(r.id)}')"
              title="حذف البرنامج">${ic("trash", 14)}</button>`}
            ${fixed && canPlanSetup() ? `<button class="row-btn" onclick="window.sysPrgSetup('${jsAttr(r.id)}')"
              title="ضبط الأركان">${GEAR}</button>` : ""}
            ${fixed && isTopAdmin() ? `<button class="row-btn" onclick="window.sysPrgToggle('${jsAttr(r.id)}')"
              title="${on ? "إيقاف" : "تفعيل"}">${on ? PAUSE : PLAY}</button>` : ""}
          </td></tr>`;
      }).join("")
      : `<tr><td colspan="7" class="rep-empty">
          ${noDataIcon(50)}
          <span>${LVL.q ? "لا نتائج للبحث" : "لا توجد برامج"}</span></td></tr>`}
      </tbody></table></div></div>
  </div>`;
  /* أُزيل لوحُ «المستويات» القديم من صفحة البرامج بطلب المستخدم: صار
     محرِّرُ المستويات داخل صفحة البرنامج نفسِه (lvbSection)، فكان اللوحُ
     تكراراً لجدولٍ لا يُضيف. ودوالُّه (lvxForm و lvxMove و lvxDelete)
     باقيةٌ كما هي، فلا يضيع شيءٌ ويسهل ردُّه بسطرٍ واحد. */
}


/* =========================================================================
   لوحة «تصنيفات المشرفين»
   ========================================================================= */
const SCT = { sel: {} };
const sctRows = () => cur("supCats");

window.sctToggle = function (btn, id) {
  btn.classList.toggle("on");
  const on = btn.classList.contains("on");
  if (on) SCT.sel[id] = true; else delete SCT.sel[id];
  const tr = btn.closest("tr"); if (tr) tr.classList.toggle("sel", on);
};
window.sctToggleAll = function (btn) {
  const on = btn.classList.toggle("on");
  SCT.sel = {};
  document.querySelectorAll("#sctBody tr[data-id]").forEach(tr => {
    const b = tr.querySelector(".pt-box");
    if (b) { b.classList.toggle("on", on); tr.classList.toggle("sel", on); }
    if (on) SCT.sel[tr.dataset.id] = true;
  });
};
const sctSel = () => Object.keys(SCT.sel);

window.sctForm = function (id) {
  const r = id ? sctRows().find(x => String(x.id) === String(id)) : null;
  openModal(r ? "تعديل التصنيف" : "إضافة تصنيف", "",
    `<input type="hidden" id="scId" value="${r ? esc(r.id) : ""}">
     <div class="form-grid">
      <div class="field full"><label>اسم التصنيف <span class="req">*</span></label>
        <input id="scName" value="${r ? esc(r.name || "") : ""}" placeholder="مثال: مشرف تعليمي"></div>
      <div class="field full"><label>وصف مختصر</label>
        <input id="scDesc" value="${r ? esc(r.desc || "") : ""}"></div>
     </div>`,
    `<button class="btn btn-primary" data-action="sct-save">${r ? "حفظ" : "إضافة"}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.sctSave = function () {
  const name = (val("#scName") || "").trim();
  if (!name) { showToast("اسم التصنيف مطلوب", "warn"); return; }
  if (!Array.isArray(DB.supCats)) DB.supCats = [];
  const id = val("#scId");
  /* (٥١٩) «حُفظ/أُضيف» بعد قبول الخادم — وإن رُفض يعود التصنيفُ كما كان أو يُرفع */
  if (id) {
    const r = DB.supCats.find(x => String(x.id) === String(id));
    if (!r) { closeModal(); mount(); return; }
    const _pn = r.name, _pd = r.desc;
    r.name = name; r.desc = val("#scDesc") || "";
    return Promise.resolve(persistSet("supCats", r)).then(ok => {
      if (ok === false) { r.name = _pn; r.desc = _pd; mount(); return false; }
      showToast("حُفظ التصنيف", "success");
      closeModal(); mount(); return true;
    });
  }
  if (DB.supCats.some(x => String(x.name).trim() === name)) { showToast("اسم التصنيف مستخدم بالفعل", "warn"); return; }
  const r = { id: "sc" + Date.now(), name, desc: val("#scDesc") || "", supers: [], active: true };
  DB.supCats.push(r);
  return Promise.resolve(persistSet("supCats", r)).then(ok => {
    if (ok === false) { const i = DB.supCats.indexOf(r); if (i > -1) DB.supCats.splice(i, 1); mount(); return false; }
    showToast("أُضيف التصنيف", "success");
    closeModal(); mount(); return true;
  });
};

/* تعيين المشرفين على التصنيف */
window.sctSupers = function (id) {
  const r = sctRows().find(x => String(x.id) === String(id));
  if (!r) return;
  const pool = xcmPool();
  const on = (r.supers || []).slice();
  openModal("مشرفو التصنيف", esc(r.name || ""),
    pool.length ? `<div class="sc-pick">${pool.map(x => `
      <label class="sc-opt${on.indexOf(x.id) > -1 ? " on" : ""}">
        <input type="checkbox" value="${esc(x.id)}" ${on.indexOf(x.id) > -1 ? "checked" : ""}
          onchange="this.closest('.sc-opt').classList.toggle('on', this.checked)">
        <span>${esc(x.name)}</span></label>`).join("")}</div>`
      : `<div class="qg-empty">لا يوجد مشرفون — أضفهم من «مشرفي الاختبارات» أو المستخدمين</div>`,
    `<input type="hidden" id="scSupId" value="${esc(id)}">
     <button class="btn btn-primary" data-action="sct-supers-save">حفظ</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.sctSupersSave = function () {
  const id = val("#scSupId");
  const r = (DB.supCats || []).find(x => String(x.id) === String(id));
  if (!r) return;
  /* (٥٢٠) «عُيِّن» بعد قبول الخادم — وإن رُفض يعود المشرفون كما كانوا */
  const _prev = (r.supers || []).slice();
  r.supers = [...document.querySelectorAll(".sc-pick input:checked")].map(x => x.value);
  return Promise.resolve(persistSet("supCats", r)).then(ok => {
    if (ok === false) { r.supers = _prev; mount(); return false; }
    closeModal();
    showToast("عُيِّن " + r.supers.length + " مشرف", "success");
    mount();
    return true;
  });
};

window.sctActive = function (id) {
  const r = (DB.supCats || []).find(x => String(x.id) === String(id));
  if (!r) return;
  /* (٥٢١) «فُعِّل/أُوقف» بعد قبول الخادم — وإن رُفض يعود كما كان */
  const _had = Object.prototype.hasOwnProperty.call(r, "active"), _prev = r.active;
  r.active = r.active === false;
  return Promise.resolve(persistSet("supCats", r)).then(ok => {
    if (ok === false) { if (_had) r.active = _prev; else delete r.active; mount(); return false; }
    showToast(r.active ? "فُعِّل التصنيف" : "أُوقف التصنيف", "success");
    mount();
    return true;
  });
};
window.sctDelete = function () {
  const ids = sctSel();
  if (!ids.length) { showToast("حدّد تصنيفاً واحداً على الأقل", "warn"); return; }
  const used = ids.filter(id => {
    const r = sctRows().find(x => String(x.id) === String(id));
    return r && (r.supers || []).length;
  });
  if (used.length) { showToast("لا يمكن حذف تصنيف معيَّن عليه مشرفون — أزلهم أولاً", "warn"); return; }
  openModal("تأكيد الحذف", "",
    noteCard(`سيتم حذف <strong>${ids.length}</strong> تصنيف نهائياً.`),
    `<button class="btn btn-danger" data-action="sct-del-do">حذف نهائي</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.sctDeleteDo = function () {
  const ids = sctSel();
  ids.forEach(id => {
    const i = (DB.supCats || []).findIndex(x => String(x.id) === String(id));
    if (i > -1) { DB.supCats.splice(i, 1); persistDelete("supCats", id); }
  });
  SCT.sel = {}; closeModal();
  showToast("حُذف " + ids.length + " تصنيف", "success"); mount();
};

function setPanelSupcat() {
  const rows = sctRows();
  const CHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  const A='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8.2v7.6M8.2 12h7.6"/></svg>';
  const D='<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M9.4 3h5.2c.5 0 .9.4.9.9V5h4.1c.5 0 .9.4.9.9s-.4.9-.9.9h-.9v12.4c0 1-.8 1.8-1.8 1.8H7.1c-1 0-1.8-.8-1.8-1.8V6.8h-.9c-.5 0-.9-.4-.9-.9S3.9 5 4.4 5h4.1V3.9c0-.5.4-.9.9-.9z"/></svg>';
  const PEN='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 3.5l4 4L8 20H4v-4z"/></svg>';
  const ON='<svg viewBox="0 0 24 24" width="24" height="24" fill="#149b9f"><circle cx="12" cy="12" r="10"/><path d="M7.8 12.3l2.8 2.8 5.6-5.6" stroke="#fff" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const OFF='<svg viewBox="0 0 24 24" width="24" height="24" fill="#cbd8d8"><circle cx="12" cy="12" r="10"/><path d="M8.4 12h7.2" stroke="#fff" stroke-width="2.1" stroke-linecap="round"/></svg>';

  return `<div class="sc-wrap">
    <div class="fac-tools sc-tools">
      <button class="fac-tbtn del" onclick="window.sctDelete()" title="حذف المحدَّد">${D}</button>
      <button class="fac-tbtn add" onclick="window.sctForm()" title="إضافة تصنيف">${A}</button>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable sc-table">
      <thead><tr>
        <th class="pt-check"><button class="pt-box" onclick="window.sctToggleAll(this)" aria-label="تحديد الكل">${CHK}</button></th>
        <th>اسم التصنيف</th><th>المشرفين</th><th>ايقاف / تفعيل</th>
      </tr></thead>
      <tbody id="sctBody">${rows.length ? rows.map(r => `<tr data-id="${r.id}">
        <td class="pt-check"><button class="pt-box" onclick="window.sctToggle(this,'${jsAttr(r.id)}')" aria-label="تحديد">${CHK}</button></td>
        <td><button type="button" class="sc-cell" onclick="window.sctForm('${jsAttr(r.id)}')" title="تعديل الاسم">
          ${PEN}<span>${esc(r.name || "—")}</span></button></td>
        <td><button type="button" class="sc-cell" onclick="window.sctSupers('${jsAttr(r.id)}')" title="تعيين المشرفين">
          ${PEN}<span>${(r.supers || []).length}</span></button></td>
        <td><button type="button" class="sc-sw" onclick="window.sctActive('${jsAttr(r.id)}')"
          title="${r.active === false ? "تفعيل" : "إيقاف"}">${r.active === false ? OFF : ON}</button></td>
      </tr>`).join("")
      : `<tr><td colspan="4" class="rep-empty">
          ${noDataIcon(50)}
          <span>لا توجد تصنيفات — أضف تصنيفاً من زر +</span></td></tr>`}
      </tbody></table></div></div>
  </div>`;
}


/* =========================================================================
   لوحة «الفترات الدراسية»
   ========================================================================= */
const TRM = {};

function trmDays(from, to) {
  if (!from || !to) return 0;
  const a = new Date(from), b = new Date(to);
  if (isNaN(a) || isNaN(b)) return 0;
  return Math.max(0, Math.round((b - a) / 86400000));
}
function trmIsNow(r) {
  const t = todayISO();
  return !!(r.from && r.to && r.from <= t && t <= r.to);
}

/* =========================================================================
   حالةُ الفترة: حقلٌ رسميٌّ واحدٌ يُقرأ، لا اسمٌ ولا تاريخ
   -------------------------------------------------------------------------
   كانت الحالةُ تُستنتج من بوليانَين (active · archived) متفرّقَين في
   الشيفرة، ولا سبيل إلى «موقوفةٍ مؤقتاً» أصلاً — فيختلط الإيقافُ بالأرشفة
   وهما مختلفان: الموقوفةُ تعود بضغطة، والمؤرشفةُ سجلٌّ مغلَق.

   فتُقرأ الحالةُ من هنا وحدَها. والحقلان يبقيان كما هما يُكتبان ويُقرآن،
   فلا ينكسر قارئٌ قائم: الإيقافُ يُطفئ active ويرفع paused، والأرشفةُ
   ترفع archived كما كانت.
   ========================================================================= */
function trmState(t) {
  if (!t) return "";
  if (t.archived === true) return "archived";
  if (t.paused === true) return "paused";
  /* (٧١١) «مسودة»: الحالةُ الافتراضيةُ للفترة الجديدة — لا تستقبل بياناتٍ ولا تؤثّر في النشطة */
  if (t.draft === true && t.active !== true) return "draft";
  return t.active === true ? "active" : "idle";
}
const TRM_STATE_AR = {
  active: "نشطة", paused: "موقوفة مؤقتاً",
  archived: "مؤرشفة", idle: "غير مفعَّلة", draft: "مسودة"
};
/* الفترةُ الفعّالة: يُعمل فيها ويُكتب، وتظهر في فلتر الشريط */
function trmLive(t) { return trmState(t) === "active"; }

/* =========================================================================
   التزامنُ بين الفترات — بلا ربطٍ ذاتيٍّ ولا دوائر
   -------------------------------------------------------------------------
   «امنع ربط الفترة بنفسها أو إنشاء حلقات من العلاقات المتبادلة»: تُتبَّع
   سلسلةُ syncWith صعوداً، فإن بلغت الفترةَ نفسَها فالربطُ دائرة.
   ========================================================================= */
function trmSyncCycle(id, targetId) {
  let c = String(targetId || ""), g = 0;
  const me = String(id || "");
  while (c && g++ < 200) {
    if (me && c === me) return true;
    const t = (DB.terms || []).find(x => String(x.id) === c);
    c = t && t.syncWith ? String(t.syncWith) : "";
  }
  return false;
}
/* الفتراتُ التي يصحُّ التزامنُ معها: فعّالةٌ، من نطاقك، ولا تصنع دائرة */
function trmSyncable(id) {
  return trmRows().filter(x => trmOwn(x) && trmLive(x) &&
    String(x.id) !== String(id || "") && !trmSyncCycle(id, x.id));
}
function trmById(id) {
  return (DB.terms || []).find(x => String(x.id) === String(id || "")) || null;
}

/* أيّامُ عمل الفترة — مصفوفةٌ دائماً */
function trmWorkDays(t) {
  return daysToArray(t && t.days);
}

/* مُنتقي أيّام العمل — أزرارٌ تُقلَب، تُقرأ عند الحفظ من الـ DOM */
window.trmDayTog = function (el) { if (el) el.classList.toggle("day-on"); };
function trmDaysPicker(sel) {
  const on = sel || [];
  return `<div class="trm-days" id="tmDays">${WEEK_DAYS.map(d =>
    `<button type="button" class="chip${on.indexOf(d) > -1 ? " day-on" : ""}"
       data-day="${esc(d)}" onclick="window.trmDayTog(this)">${esc(d)}</button>`).join("")}</div>`;
}
function trmDaysRead() {
  return Array.prototype.map.call(
    document.querySelectorAll("#tmDays .chip.day-on"), e => e.dataset.day)
    .filter(d => WEEK_DAYS.indexOf(d) > -1);
}
/* فترات الجهة الحالية قابلة للتعديل، وفترات الجهات الأعلى للعرض فقط */
function trmOwn(r) {
  const me = complexName(STATE.complexId) || "";
  /* (٧٠٨) المالكُ يُحفظ اسماً، والاسمُ يتغيّر: سُمّيت المنشأةُ من «العتمان» إلى «ميرات»
     فصارت فتراتُها كلُّها «لجهةٍ أعلى» — لا تُعدَّل ولا تُحذف ولا يُرحَّل منها. فالمعرّفُ
     يحسم: فترةٌ موسومةٌ بمعرّف المنشأة الحالية ملكُها ولو تغيّر اسمُها */
  if (r && r.complexId && STATE.complexId && String(r.complexId) === String(STATE.complexId)) return true;
  return !r.owner || r.owner === me;
}
const trmRows = () => cur("terms").slice().sort((a, b) => String(a.from).localeCompare(String(b.from)));

/* من يحذف فترةً مؤرشفة: مديرُ النظام ومديرُ المنشأة — طلبته الإدارة
   لمدير المسجد. والمعلّمُ وغيرُه لا يَرَون الزرَّ أصلاً. */
/* =========================================================================
   فلترُ جدول الفترات — فرزٌ في مكانه لا إعادةَ رسم
   -------------------------------------------------------------------------
   mount() عند كلّ حرفٍ يُفقِد حقلَ البحث تركيزَه ويقطع الكتابة. فالفرزُ
   يُخفي الصفوفَ ويُظهرها في الـ DOM، والاختيارُ محفوظٌ في TRM ليبقى
   الزرُّ على حاله إن أُعيد رسمُ الصفحة لسببٍ آخر.
   ========================================================================= */
window.trmFltTog = function () {
  TRM.fltOpen = !TRM.fltOpen;
  const b = document.getElementById("tmFlt");
  if (b) b.style.display = TRM.fltOpen ? "" : "none";
  if (TRM.fltOpen) { const q = document.getElementById("tmQ"); if (q) q.focus(); }
  else {
    /* الطيُّ يردُّ الصفوفَ كلَّها — ويُفرَّغ حقلُ البحث أوّلاً، وإلّا قرأه
       trmFltApply من الـ DOM فبقي الفرزُ قائماً وصاحبُه لا يراه */
    TRM.flt = { state: "", q: "" };
    const q2 = document.getElementById("tmQ");
    if (q2) q2.value = "";
    window.trmFltState("");
  }
};
window.trmFltState = function (v) {
  TRM.flt = TRM.flt || {};
  TRM.flt.state = String(v || "");
  Array.prototype.forEach.call(document.querySelectorAll("#tmFlt .chip"), function (c) {
    c.classList.toggle("day-on", String(c.dataset.st || "") === TRM.flt.state);
  });
  window.trmFltApply();
};
window.trmFltApply = function () {
  const qEl = document.getElementById("tmQ");
  const q = String((qEl && qEl.value) || "").trim();
  const st = String((TRM.flt && TRM.flt.state) || "");
  if (TRM.flt) TRM.flt.q = q;
  let shown = 0, all = 0;
  Array.prototype.forEach.call(document.querySelectorAll("#tmBody tr[data-id]"), function (tr) {
    all++;
    const okQ = !q || String(tr.dataset.name || "").indexOf(q) > -1;
    const okS = !st || String(tr.dataset.st || "") === st;
    const on = okQ && okS;
    tr.style.display = on ? "" : "none";
    if (on) shown++;
  });
  const n = document.getElementById("tmFltN");
  if (n) n.textContent = (q || st)
    ? toArabicDigits(shown) + " من " + toArabicDigits(all) : "";
};

function trmCanDelete() {
  if (isTopAdmin()) return true;
  const r = myRoleNow();
  return isMgrRole(r);
}

/* =========================================================================
   من يُنشئ فترةً ويعدّلها ويزامنها ويرحّل ويؤرشف
   -------------------------------------------------------------------------
   «تُنفَّذ العملياتُ الحسّاسة من قبل الأدوار المخوَّلة وحدَها، وتُرفض
   المحاولاتُ غيرُ المصرَّح بها ولو استُدعيت خارج الواجهة». وهو الحارسُ
   نفسُه الذي يحرس الحذف: مديرُ النظام ومديرُ المنشأة. ولا توسعةَ لمشرفٍ
   ولا لمعلّم.
   ========================================================================= */
function trmCanManage() { return trmCanDelete(); }
window.trmCanManage = trmCanManage;

window.trmForm = function (id) {
  TRM.ovlOk = false;   /* (٧١١) تأكيدُ التداخل لكلّ نموذجٍ على حدة */
  const r = id ? trmRows().find(x => String(x.id) === String(id)) : null;
  if (r && !trmOwn(r)) { showToast("فترات الجهات الأعلى للعرض فقط", "warn"); return; }
  /* =======================================================================
     نوعُ الفترة اختيارٌ إلزاميّ: مستقلّةٌ أو متزامنةٌ مع فعّالةٍ قائمة
     -----------------------------------------------------------------------
     و«الموازية» القديمةُ هي آليةُ التزامن نفسُها في قاعدة البيانات: تعمل
     بجوار النشطة ولا تؤرشفها ويجوز تداخلُ تواريخهما. فلا حقلَ جديدٌ يُنسخ
     على حقلٍ قائم: parallel يبقى كما هو يُكتب ويُقرأ، ويُضاف إليه
     kind و syncWith و syncScope ليُعرف مع أيِّ فترةٍ تزامنت وما معنى
     التزامن — فقد كان التداخلُ يقع بلا تسجيلِ العلاقة بين الطرفين.
     ======================================================================= */
  const kind = r ? (r.kind || (r.parallel ? "synced" : "independent"))
                 : "independent";
  const opts = trmSyncable(r ? r.id : "");
  const sameOpt = (id) => opts.map(x =>
    `<option value="${esc(x.id)}"${String(id) === String(x.id) ? " selected" : ""}>${
      esc(x.name || "—")}</option>`).join("");

  openModal(r ? "تعديل الفترة" : "إضافة فترة دراسية", "",
    `<input type="hidden" id="tmId" value="${r ? esc(r.id) : ""}">
     <div class="form-grid">
      <div class="field full"><label>اسم الفترة <span class="req">*</span></label>
        <input id="tmName" value="${r ? esc(r.name || "") : ""}" placeholder="مثال: الفصل الدراسي الأول"></div>

      ${/* (٧١١) «لا يُسمح بوجود أكثر من فترةٍ نشطةٍ في الوقت نفسه»: الفترةُ الجديدة
           مستقلّةٌ دائماً، والدورةُ الرمضانيةُ فترةٌ تُفعَّل ويوقَف الفصلُ بجوارها مؤقتاً.
           وتبقى هذه الخانةُ للفترة المتزامنة القديمة وحدَها حين تُعدَّل، فلا يضيع وصفُها */ ""}
      ${(r && r.parallel) ? "" : `<input type="radio" name="tmKind" value="independent" checked hidden>`}
      ${!(r && r.parallel) ? "" : `<div class="field full"><label>نوع الفترة <span class="req">*</span></label>
       <div class="trm-kind">
        <label class="manu-same"><input type="radio" name="tmKind" value="independent"
          ${kind === "independent" ? "checked" : ""} onchange="window.trmKindShow()">
          <span>فترة مستقلّة</span>
          <small>تقوم بذاتها، ولا يصحُّ أن تتداخل مع فترةٍ فعّالةٍ أخرى في نطاقك</small></label>
        <label class="manu-same"><input type="radio" name="tmKind" value="synced"
          ${kind === "synced" ? "checked" : ""} onchange="window.trmKindShow()"
          ${opts.length ? "" : "disabled"}>
          <span>فترة متزامنة مع فترةٍ فعّالة</span>
          <small>${opts.length
            ? "تعمل بجوارها ولا تؤرشفها — كالدورة الرمضانية مع الفصل"
            : "لا توجد فترةٌ فعّالةٌ يصحُّ التزامنُ معها"}</small></label>
       </div></div>`}

      <div class="field full" id="tmClash"></div>

      ${!(r && r.parallel) ? "" : `<div class="field full" id="tmSyncBox" style="${kind === "synced" ? "" : "display:none"}"
        <label>الفترة المتزامن معها <span class="req">*</span></label>
        <select id="tmSyncWith">${sameOpt(r && r.syncWith)}</select>
        <div style="margin-top:8px"><label>معنى التزامن</label>
          <select id="tmSyncScope">
            <option value="dates"${(r && r.syncScope) !== "link" ? " selected" : ""}
              >المواعيد وأيّام العمل — تُنسخ من الفترة الأصل</option>
            <option value="link"${(r && r.syncScope) === "link" ? " selected" : ""}
              >ارتباطٌ تنظيميٌّ فقط — لكلٍّ مواعيدُه وأيّامُه</option>
          </select>
          <small class="muted">ولا تُدمج سجلّاتُ الطلاب ولا المعلّمين بين الفترتين بحال —
            التزامنُ علاقةٌ لا ترحيل.</small></div></div>`}

      <div class="field"><label>من <span class="req">*</span></label>
        <input type="date" id="tmFrom" value="${r ? esc(r.from || "") : ""}"></div>
      <div class="field"><label>إلى <span class="req">*</span></label>
        <input type="date" id="tmTo" value="${r ? esc(r.to || "") : ""}"></div>

      <div class="field full"><label>أيّام العمل <span class="req">*</span></label>
        ${trmDaysPicker(trmWorkDays(r))}</div>

      ${r ? "" : trmMigBox()}
     </div>`,
    /* =====================================================================
       ذيلُ النافذة: الحفظُ والإلغاء في جهة، والأرشفةُ والحذفُ في الأخرى
       ---------------------------------------------------------------------
       طُلب زرَّا الأرشفة والحذف هنا. وهما إجراءان على الفترة نفسِها لا
       على ما تكتبه في النموذج، فيُفصلان عن الحفظ والإلغاء بمجموعةٍ ثانيةٍ
       في الطرف المقابل — فلا تقع اليدُ على «حذف» وهي تقصد «حفظ».

       وزرُّ الحذف يظهر للفترة غير المؤرشفة **معطَّلاً** مع سبب تعطيله،
       بدل أن يختفي: القاعدةُ تُعلَّم ولا تُخفى. والمنعُ قائمٌ كما كان في
       trmDelete وفي قواعد الخادم — لا على هذا التعطيل وحدَه.
       ===================================================================== */
    `<div class="tm-foot">
       <div class="tm-foot-main">
         <button class="btn btn-primary" data-action="trm-save"
           >${ic("check", 15)} ${r ? "حفظ التعديلات" : "إضافة الفترة"}</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>
       </div>
       ${(r && trmOwn(r) && trmCanManage()) ? `<div class="tm-foot-ops">
         ${r.archived === true
           ? `<button type="button" class="btn btn-soft" disabled
                title="الفترةُ مؤرشفةٌ بالفعل">${ic("lock", 15)} مؤرشفة</button>`
           : `<button type="button" class="btn btn-soft"
                onclick="window.trmEnd('${jsAttr(r.id)}')"
                title="تُصبح للقراءة فقط، ولا يُحذف منها شيء"
                >${ic("lock", 15)} أرشفة</button>`}
         ${(trmCanDelete())
           ? `<button type="button" class="btn btn-danger" data-action="trm-del"
                data-id="${esc(r.id)}" title="حذفٌ لا يُستردّ — بعد التأكيد"
                >${ic("trash", 15)} حذف الفترة</button>`
           : `<button type="button" class="btn btn-danger" disabled
                title="حذفُ الفترات لمدير النظام ومدير المنشأة"
                >${ic("trash", 15)} حذف الفترة</button>`}
       </div>` : ""}
     </div>`);
};

/* إظهارُ صندوق التزامنٍ وإخفاؤه مع تغيّر النوع */
/* =========================================================================
   «نقل البيانات من فترة أخرى؟» — في صفحة إنشاء الفترة نفسِها
   -------------------------------------------------------------------------
   كان السؤالُ يأتي في نافذةٍ بعد الحفظ، فيمرّ عليه صاحبُه مرورَ العابر.
   وقد طُلب أن يكون هنا: خطوةٌ واضحةٌ في نموذج الإنشاء، بخيارَي الترحيل
   وعدمِه، وللفئات الثلاث قرارُها قبل أن تُنشأ الفترة.

   ولا يُنفَّذ ترحيلٌ من هذا النموذج ألبتّة: الاختيارُ يُحمل إلى المعالج
   القائم، فيُعرض الملخَّصُ ويُطلب التأكيدُ النهائيُّ كما هو. و«تخصيص
   الاختيار» يفتح قائمةَ الأفراد هناك — فلا يُثقَل نموذجُ الإنشاء بثلاث
   قوائمَ طويلة.
   ========================================================================= */
function trmMigBox() {
  /* (٧١١) «لا يُشترط أن تكون الفترةُ التي سيتمّ الترحيلُ منها نشطة؛ إذ يمكن الترحيلُ من
     فترةٍ موقوفةٍ أو مؤرشفة» — والمسودةُ لا بياناتَ فيها */
  const others = trmRows().filter(t => t && trmOwn(t) && trmState(t) !== "draft");
  if (!others.length) return "";
  return `<div class="field full">
    <label>نقل البيانات من فترة أخرى؟ <span class="req">*</span></label>
    <div class="trm-kind">
      <label class="manu-same"><input type="radio" name="tmMig" value="no" checked
        onchange="window.trmMigShow()"><span>عدم الترحيل</span>
        <small>تبدأ الفترةُ خالية: لا طالبَ ولا معلّمَ ولا مشرف —
          وتبقى البرامجُ والمستوياتُ وإعداداتُ الواجبات كما هي</small></label>
      <label class="manu-same"><input type="radio" name="tmMig" value="yes"
        onchange="window.trmMigShow()"><span>الترحيل</span>
        <small>تختار الفئاتِ والأفراد، ولا يُنفَّذ شيءٌ إلّا بعد ملخَّصٍ وتأكيدٍ نهائيّ</small></label>
    </div>
    <div id="tmMigOpts" style="display:none;margin-top:10px">
      <div class="mig-row"><label for="tmMigFrom">من فترة</label>
        <select id="tmMigFrom">${others.map(t =>
          `<option value="${esc(t.id)}">${esc(t.name || "—")} · ${
            esc(TRM_STATE_AR[trmState(t)] || "")}</option>`).join("")}</select></div>
      <small class="muted">(٧٠٤) بعد الحفظ يُفتح معالجُ الترحيل: قائمةُ المعلّمين والمشرفين أوّلاً
        تختار منها، ثمّ قائمةُ الطلاب تختار منها، ثمّ هل ينتقلون بخططهم — ولا يُنفَّذ شيءٌ إلّا بعد الملخَّص والتأكيد.</small>
    </div>
  </div>`;
}
window.trmMigShow = function () {
  const box = document.getElementById("tmMigOpts");
  if (!box) return;
  const el = document.querySelector('input[name="tmMig"]:checked');
  box.style.display = (el && el.value === "yes") ? "" : "none";
};

window.trmKindShow = function () {
  const box = document.getElementById("tmSyncBox");
  if (!box) return;
  const el = document.querySelector('input[name="tmKind"]:checked');
  box.style.display = (el && el.value === "synced") ? "" : "none";
};

/* تحويلُ الفترة المرفوضة إلى متزامنةٍ مع فعّالةٍ قائمة — من رسالة التعارض */
window.trmToSynced = function (withId) {
  const el = document.querySelector('input[name="tmKind"][value="synced"]');
  if (el) { el.disabled = false; el.checked = true; }
  window.trmKindShow();
  const sel = document.getElementById("tmSyncWith");
  if (sel && withId) sel.value = String(withId);
  const box = document.getElementById("tmClash");
  if (box) box.innerHTML = "";
  showToast("صارت متزامنة — راجع الاختيار ثمّ احفظ", "info");
};
window.trmSave = function () {
  /* الصلاحيةُ تُفحص هنا كما تُفحص في الخادم — لا بإخفاء الزرّ وحدَه */
  if (!trmCanManage()) { showToast("إنشاءُ الفترات وتعديلُها لمن يملكه", "warn"); return; }

  const name = (val("#tmName") || "").trim();
  let from = val("#tmFrom"), to = val("#tmTo");
  if (!name) { showToast("اسم الفترة مطلوب", "warn"); return; }

  const id = val("#tmId");
  /* (٧٠٣) «الفترات المؤرشفة لا تُمسّ نهائياً ولا يُعدَّل شيءٌ من بياناتها» */
  if (id && (trmById(id) || {}).archived === true) { showToast("الفترةُ مؤرشفة — لا تُعدَّل", "warn"); return; }
  const me = complexName(STATE.complexId) || "";
  const kEl = document.querySelector('input[name="tmKind"]:checked');
  const kind = kEl ? String(kEl.value) : "";
  if (!kind) { showToast("اختر نوع الفترة: مستقلّة أو متزامنة", "warn"); return; }

  const parallel = kind === "synced";
  let syncWith = "", syncScope = "";

  if (parallel) {
    syncWith = String(val("#tmSyncWith") || "");
    syncScope = String(val("#tmSyncScope") || "dates");
    const tgt = trmById(syncWith);
    if (!tgt) { showToast("اختر الفترة المتزامن معها", "warn"); return; }
    if (String(tgt.id) === String(id)) { showToast("لا تُربط الفترةُ بنفسها", "warn"); return; }
    if (!trmLive(tgt)) {
      showToast("لا تزامنَ مع فترةٍ " + (TRM_STATE_AR[trmState(tgt)] || "غير فعّالة"), "warn");
      return;
    }
    if (trmSyncCycle(id, tgt.id)) { showToast("هذا الربطُ يصنع دائرةً بين الفترات", "warn"); return; }
    /* «وضّح هل التزامن يشمل المواعيد وأيّام العمل» — والمعنى يُنفَّذ لا يُقال */
    if (syncScope === "dates") { from = tgt.from || from; to = tgt.to || to; }
  }

  if (!from || !to) { showToast("تاريخا البداية والنهاية مطلوبان", "warn"); return; }
  if (to <= from) { showToast("تاريخ النهاية يجب أن يكون بعد البداية", "warn"); return; }

  let days = trmDaysRead();
  if (parallel && syncScope === "dates") {
    const d2 = trmWorkDays(trmById(syncWith));
    if (d2.length) days = d2;
  }
  if (!days.length) { showToast("اختر يوماً واحداً على الأقلّ من أيّام العمل", "warn"); return; }

  /* اختيارُ الترحيل يُقرأ من النموذج قبل إغلاقه — بعد الإغلاق لا DOM يُقرأ منه */
  const migBoxWas = !!document.querySelector('input[name="tmMig"]');
  const migEl = document.querySelector('input[name="tmMig"]:checked');
  const migYes = !!(migEl && migEl.value === "yes");
  const migFrom = String(val("#tmMigFrom") || "");
  /* (٧٠٤) لا قرارَ جماعيّاً في النموذج: القوائمُ تُعرض في المعالج ويُختار منها */
  const migModes = { teachers: "custom", sups: "custom", students: "custom" };

  /* =======================================================================
     تعارضُ الفترة المستقلّة — والاختيارُ لصاحبه لا للنظام
     -----------------------------------------------------------------------
     كان التعارضُ يُردّ برسالةٍ عابرةٍ وينتهي الأمر. والمطلوب: إمّا الإلغاء،
     وإمّا تحويلُ الجديدة إلى متزامنةٍ مع الفعّالة القائمة — بتسجيل العلاقة
     بينهما، لا بجعلهما متطابقتين بلا رابط.

     والفحصُ بنطاق الفترة الحقيقيّ (مالكُها: جهتُها)، لا بوجود أيّ فترةٍ في
     قاعدة البيانات.
     ======================================================================= */
  /* =======================================================================
     (٧١١) التداخلُ في التواريخ مسموحٌ بعد التأكيد
     -----------------------------------------------------------------------
     «يجب السماح بإنشاء فتراتٍ تتداخل تواريخُها مع فتراتٍ أخرى، سواءٌ كانت
     نشطةً أو موقوفةً أو مؤرشفة … ويُفضَّل إظهارُ تنبيهٍ يتضمّن اسمَ الفترة
     المتداخلة وتواريخَها، مع السماح له بالاستمرار بعد التأكيد». فلا رفضَ
     ولا تحويلَ إلى متزامنة: تنبيهٌ بالأسماء والتواريخ وزرُّ «متابعة».
     ======================================================================= */
  const ovl = trmRows().filter(x => String(x.id) !== String(id) && trmOwn(x) &&
                                    x.from && x.to && from <= x.to && to >= x.from);
  if (ovl.length && !TRM.ovlOk) {
    const box = document.getElementById("tmClash");
    const msg = `<div class="trm-clash">
        <strong>تتداخل تواريخُها مع ${toArabicDigits(ovl.length)} فترة</strong>
        <ul style="margin:6px 0;padding-inline-start:18px">${ovl.map(x =>
          `<li>«${esc(x.name || "")}» · ${esc(TRM_STATE_AR[trmState(x)] || "")} ·
            <span dir="ltr">${esc(x.from || "")} → ${esc(x.to || "")}</span></li>`).join("")}</ul>
        <p>التداخلُ مسموح، وتواريخُ الفترة لا تغيّر حالتها ولا تحدّد ما يُنسب إليها.</p>
        <button type="button" class="btn btn-primary btn-sm"
          onclick="TRM.ovlOk=true;window.trmSave()">متابعة رغم التداخل</button>
      </div>`;
    if (box) box.innerHTML = msg; else showToast("تتداخل مع «" + (ovl[0].name || "") + "»", "warn");
    return;
  }
  TRM.ovlOk = false;
  const cbox = document.getElementById("tmClash");
  if (cbox) cbox.innerHTML = "";

  if (!Array.isArray(DB.terms)) DB.terms = [];
  if (id) {
    const r = DB.terms.find(x => String(x.id) === String(id));
    /* (٥١٧) «حُفظت» بعد قبول الخادم — وإن رُفض تعود الفترةُ كما كانت */
    if (!r) { showToast("حُفظت الفترة", "success"); closeModal(); mount(); return; }
    const _snap = JSON.parse(JSON.stringify(r));
    Object.assign(r, { name, from, to, parallel, kind, days });
    if (parallel) { r.syncWith = syncWith; r.syncScope = syncScope; }
    else { r.syncWith = ""; r.syncScope = ""; }
    return Promise.resolve(persistSet("terms", r)).then(ok => {
      if (ok === false) {
        Object.keys(r).forEach(k => { if (!Object.prototype.hasOwnProperty.call(_snap, k)) delete r[k]; });
        Object.assign(r, _snap);
        mount(); return false;
      }
      showToast("حُفظت الفترة", "success");
      closeModal(); mount();
      return true;
    });
  }

  /* fresh: تبدأ الفترةُ خاليةً — لا طلابَ ولا معلّمين ولا حلقات حتى
     يُرحَّل إليها أو يُسجَّل فيها جديد. كانت الفترةُ الجديدة تعرض بياناتِ
     ما قبلها كلَّها لأنّ السجلّات غيرَ الموسومة تظهر في كلّ فترة، فلا
     يُفرَّق بين فترةٍ وأخرى. والوسمُ على الفترة لا على السجلّات، فلا
     تتأثّر الفتراتُ القائمةُ بشيء. */
  /* (٧١١) «عند إنشاء فترةٍ جديدة تكون حالتُها (مسودة) تلقائياً … ولا تؤثّر على الفترة
     النشطة الحالية، ولا تتحوّل السابقةُ إلى موقوفةٍ أو مؤرشفةٍ تلقائياً». كانت تُفعَّل فور
     إنشائها فتوقف ما قبلها. والتفعيلُ إجراءٌ مستقلّ (trmActivate) يُسأل فيه عن مصير السابقة */
  const r = { id: "tm" + Date.now(), name, from, to, owner: me, parallel: false, fresh: true,
              draft: true, active: false, kind: "independent", days, syncWith: "", syncScope: "" };
  DB.terms.push(r);
  return Promise.resolve(persistSet("terms", r)).then(ok => {
  if (ok === false) {
    const i = DB.terms.indexOf(r); if (i > -1) DB.terms.splice(i, 1);
    mount(); return false;
  }
  closeModal();
  /* اختار «الترحيل» في النموذج: الترحيلُ إلى فترةٍ نشطة وحدَها، فيُفتح التفعيلُ أوّلاً
     ويُسأل فيه عن مصير النشطة، ثمّ يُفتح المعالجُ بعده من الفترة التي اختارها */
  if (migYes && migFrom && String(migFrom) !== String(r.id)) {
    showToast("أُضيفت الفترة — فعّلها ليُرحَّل إليها", "success");
    window.trmActivate(r.id, { migFrom: String(migFrom), migModes });
    return true;
  }
  showToast("أُضيفت الفترة «" + name + "» مسودةً — فعّلها متى شئت", "success");
  mount();
  return true;
  });
};
/* =========================================================================
   لا حذفَ إلّا بعد أرشفة — والمسارُ: فعّالة ← أرشفة ← طلب ← تأكيد
   -------------------------------------------------------------------------
   كان زرُّ «حذف» في نافذة تعديل الفترة يحذف أيَّ فترةٍ ولو كانت فعّالة،
   وإخفاؤه من جدول الفترات لم يكن يمنع شيئاً: الدالّةُ تُستدعى من الكونسول
   فتمضي. فالشرطُ الآن في الدالّة نفسِها، وفي قواعد الخادم كذلك
   (firestore.rules: لا يُحذف سجلُّ فترةٍ إلّا و archived == true).

   وما يُحذف هو سجلُّ الفترة وحدَه: لا طالبٌ ولا معلّمٌ ولا حلقةٌ ولا خطةٌ
   ولا حضورٌ ولا تسميع. والسجلّاتُ الموسومةُ بها تبقى كما هي، ويُقال
   لصاحبها كم هي قبل أن يؤكّد.
   ========================================================================= */
function trmDelBlockers(id) {
  const tid = String(id || "");
  const n = (coll) => (curAll(coll) || []).filter(x => recInTerm(x, tid)).length;
  const kids = (DB.terms || []).filter(t => t && String(t.syncWith || "") === tid);
  return {
    kids,
    students: n("students"), teachers: n("teachers"),
    circles: n("circles"), plans: n("plans"),
    att: (curAll("attendance") || []).filter(x => String(x.termId || "") === tid).length,
    rec: (curAll("recitations") || []).filter(x => String(x.termId || "") === tid).length,
    asg: (curAll("assignments") || []).filter(x => String(x.termId || "") === tid).length
  };
}

/* (٧٠٥) من تحلّ محلَّ فترة العمل إذا حُذفت: أحدثُ أساسيةٍ غيرِ مؤرشفة */
function trmDelNext(id) {
  return (DB.terms || []).filter(t => t && String(t.id) !== String(id) && t.archived !== true && !t.parallel)
    .sort((a, b) => (Number(b.activatedAt) || 0) - (Number(a.activatedAt) || 0) ||
                    String(b.from || "").localeCompare(String(a.from || "")))[0] || null;
}
window.trmDelete = function (id) {
  /* من داخل نموذج الفترة: نافذةُ التأكيد تحلّ محلّه فتضيع تعديلاته (٤٢٩) */
  if (modalDirty()) { modalDirtyWarn(); return; }
  const r = trmRows().find(x => String(x.id) === String(id));
  if (!r) return;
  if (!trmOwn(r)) { showToast("فترات الجهات الأعلى للعرض فقط", "warn"); return; }
  if (!trmCanDelete()) { showToast("حذفُ الفترات لمدير النظام ومدير المنشأة", "warn"); return; }
  /* (٧٠٥) انقلب الشرط بطلبٍ صريح: «زرّ حذف الفترة ثمّ تأكيد الحذف» — وقد طُلب قبله
     أنّ المؤرشفةَ لا تُمسّ نهائياً. فالحذفُ لغير المؤرشفة وحدَها، والمؤرشفةُ تبقى */
  /* (٧٠٩) وطُلب بعده صراحةً: «زرّ حذف على كلّ الفترات» — فالمؤرشفةُ تُحذف كذلك بالتأكيدين،
     ويبقى تعديلُها ممنوعاً. والحذفُ لسجلّ الفترة وحدَه: سجلّاتُها كلُّها تبقى */

  const b = trmDelBlockers(id);
  const num = x => toArabicDigits(x);

  if (b.kids.length) {
    openModal("لا يمكن الحذف", r.name || "",
      noteCard(`<p>تتزامن مع هذه الفترة
        <strong>${num(b.kids.length)}</strong> فترةٌ أخرى:
        ${b.kids.map(k => "«" + esc(k.name || "") + "»").join("، ")}.</p>
        <p style="margin-top:8px">وحذفُها يقطع ارتباطَ تلك الفترات — وحذفُ فترةٍ
        لا يجوز أن يمسَّ فترةً أخرى. فكّ التزامنَ من كلِّ واحدةٍ منها أوّلاً
        (تعديلُ الفترة ← نوعُها ← مستقلّة)، ثمّ أعِد المحاولة.</p>`),
      `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
    return;
  }

  const rows = [["طلاب", b.students], ["معلّمون", b.teachers], ["حلقات", b.circles],
                ["خطط", b.plans], ["سجلّات حضور", b.att], ["جلسات تسميع", b.rec],
                ["واجبات", b.asg]].filter(x => x[1] > 0);

  const _isAct = String(activeTermId() || "") === String(r.id) && !r.parallel;
  const _next = _isAct ? trmDelNext(r.id) : null;
  openModal("حذف الفترة نهائياً", r.name || "",
    noteCard(`<p><strong>الحذفُ لا يُستردّ.</strong> يُمحى سجلُّ الفترة
      <strong>${esc(r.name || "")}</strong> وحدَه.</p>
      ${rows.length ? `<p style="margin-top:8px">والموسومُ بها يبقى كما هو ولا يُحذف منه شيء،
        غير أنّه يصير بلا فترةٍ يُنسب إليها:</p>
        <ul style="margin:6px 18px 0">${rows.map(x =>
          `<li>${num(x[1])} ${esc(x[0])}</li>`).join("")}</ul>
        <p style="margin-top:8px">فإن أردتَ الإبقاء على نسبتها فأرشِفها بدل حذفها.</p>`
        : `<p style="margin-top:8px">ولا سجلَّ موسومٌ بها، فلا يتأثّر شيء.</p>`}
      ${_isAct ? `<p style="margin-top:8px"><strong>وهي فترةُ العمل الآن.</strong> ${_next
        ? "بعد حذفها تعود «" + esc(_next.name || "") + "» فترةَ العمل."
        : "ولا فترةَ غيرُ مؤرشفةٍ تحلّ محلَّها — فيبقى النظامُ بلا فترةٍ فعّالةٍ حتى تُنشئ واحدة."}</p>` : ""}
      <p style="margin-top:8px">ولا تتأثّر فترةٌ أخرى، فعّالةً كانت أو متزامنةً أو مؤرشفة.</p>`),
    `<button class="btn btn-danger" onclick="window.trmDeleteDo('${jsAttr(id)}')">نعم، احذفها نهائياً</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.trmDeleteDo = function (id) {
  const r = trmRows().find(x => String(x.id) === String(id));
  if (!r) return;
  /* الحرّاسُ يُعادون هنا: الدالّةُ تُستدعى مباشرةً كما تُستدعى أختُها */
  if (!trmOwn(r) || !trmCanDelete()) {
    showToast("الحذفُ بصلاحيةِ صاحبها", "warn"); return;
  }
  if (trmDelBlockers(id).kids.length) {
    showToast("فكَّ تزامنَ الفترات المرتبطة أوّلاً", "warn"); return;
  }
  if (!needDelOk("الفترة «" + (r.name || "") + "»",
                 function () { window.trmDeleteDo(id); })) return;

  const _wasAct = String(activeTermId() || "") === String(id) && !r.parallel;
  const _next = _wasAct ? trmDelNext(id) : null;
  const i = (DB.terms || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.terms.splice(i, 1); persistDelete("terms", id); }
  if (viewTermPicked() === String(id)) window.trmViewSet("", true);
  closeModal();
  showToast("حُذفت الفترة", "success");
  /* (٧٠٥) حُذفت فترةُ العمل: تعود السابقةُ غيرُ المؤرشفة فترةَ العمل */
  if (_next) { try { window.trmActivateDo(_next.id, true); } catch (e) { mount(); } return; }
  mount();
};

/* =========================================================================
   الإيقافُ المؤقّت غيرُ الأرشفة
   -------------------------------------------------------------------------
   الموقوفةُ تخرج من فلتر الشريط ومن فترات العمل، وتعود بضغطة، وبياناتُها
   تُكتب متى عادت. والمؤرشفةُ سجلٌّ مغلَقٌ للقراءة. ولا تُؤرشف ولا تُوقَف
   فترةٌ متزامنةٌ معها تبعاً لها: العمليةُ على المحدَّدة وحدَها.
   ========================================================================= */
window.trmPause = function (id, on) {
  const t = trmById(id);
  if (!t) return;
  if (!trmOwn(t) || !trmCanManage()) { showToast("هذه العمليةُ لمن يملكها", "warn"); return; }
  /* (٧١١) الاستئنافُ تفعيلٌ: يمرّ بنافذة التفعيل فيُسأل عن مصير النشطة — فلا تنشط فترتان */
  if (!on) { window.trmActivate(id); return; }
  if (t.archived === true) { showToast("الفترةُ مؤرشفة", "warn"); return; }
  if (t.paused === true) { showToast("الفترةُ موقوفةٌ بالفعل", "warn"); return; }
  window.trmViewSet("", true);
  /* لقطةُ بياناتها الدراسية قبل أن تخرج من العمل — منها تُستأنف كما كانت */
  const wasLive = trmLive(t);
  return Promise.all(wasLive ? trmSnapOut(t) : []).then(() => {
    t.paused = true; t.active = false; t.pausedAt = Date.now();
    return Promise.resolve(persistSet("terms", t)).then(function (ok) {
      if (viewTermPicked() === String(id)) window.trmViewSet("", true);
      showToast(ok === false ? "تعذّر حفظ الإيقاف" : "أُوقفت الفترة مؤقتاً — بياناتُها محفوظة، وتُستأنف من حيث توقّفت",
                ok === false ? "warn" : "success");
      mount();
      return ok !== false;
    });
  });
};

/* =========================================================================
   الفترة النشطة والترحيل بين الفترات
   -------------------------------------------------------------------------
   كانت الفترة نطاقاً زمنياً مسمّى للفلاتر والتقارير لا غير: لا فترة نشطة،
   ولا سجلٌّ يعرف فترته، ولا سبيل لإغلاق فترة وفتح أخرى إلا بإعادة إدخال
   الطلاب والحلقات والخطط من الصفر.

   والمواصفات تفرد لهذا قسماً كاملاً: «كل شيء يحدث داخل الحلقة يجب أن يكون
   مرتبطاً برقم هذه الدورة»، ومعالج ترحيل بضغطة زر.

   الحضور والتسميع يُوسَمان بالفترة عند الحفظ، والقديم بلا وسم يُنسب إلى
   الفترة التي يقع تاريخه فيها — فلا تُفقد بيانات.
   ========================================================================= */

/* الفترة النشطة: المعلَّمة صراحةً، وإلا التي يقع اليوم في نطاقها */
function activeTerm() {
  /* داخل معالج الترحيل: المصدرُ فترةُ العمل (٤٥٣ — migInSrc) */
  if (MIG_SRC) {
    const src = (DB.terms || []).find(t => t && String(t.id) === MIG_SRC);
    if (src) return src;
  }
  const list = cur("terms") || [];
  if (!list.length) return null;

  const act = list.filter(t => t && t.active === true && t.archived !== true);

  /* فترةُ العمل: المعروضةُ إن كانت نشطة — بها تعمل الفترات الموازية */
  const v = viewTermPicked();
  if (v) {
    const hit = act.find(t => String(t.id) === v);
    if (hit) return hit;
  }

  /* الأساسيةُ قبل الموازية */
  const marked = act.find(t => !t.parallel) || act[0];
  if (marked) return marked;

  /* (٧١١) «تواريخُ الفترة لا تتحكّم تلقائياً في حالتها»: الاستدلالُ بالتاريخ للفترات
     القديمة التي أُنشئت قبل وسم الحالة وحدَها — فالمسودةُ والموقوفةُ وغيرُ المفعَّلة
     لا تصير نشطةً لأنّ اليومَ وقع في مداها */
  const today = todayISO();
  const inRange = list.find(t => t && t.archived !== true && !t.parallel &&
    t.active === undefined && t.draft !== true && t.paused !== true &&
    t.from && t.to && String(t.from) <= today && today <= String(t.to));
  return inRange || null;
}

function activeTermId() {
  const t = activeTerm();
  return t ? String(t.id) : "";
}

/* فترة تاريخٍ بعينه — لنسبة السجلات القديمة التي حُفظت بلا وسم */
function termOfDate(dateISO) {
  const d = String(dateISO || "");
  if (!d) return "";
  const t = (cur("terms") || []).find(x =>
    x && x.from && x.to && String(x.from) <= d && d <= String(x.to));
  return t ? String(t.id) : "";
}

/* (D14) والحضورُ يُختم بفترة يومه (termOfDate) قبل الفترة الفعّالة: كان حضورُ يومٍ ماضٍ من
   فترةٍ سابقة يُختم بالفترة الحالية، فيُعدّ فيها ويغيب عن فترته */
/* فترة سجلٍّ: وسمُه إن وُجد، وإلا المشتقّة من تاريخه */
function recordTerm(rec) {
  if (!rec) return "";
  if (rec.termId) return String(rec.termId);
  return termOfDate(rec.date);
}

/* هل ينتمي السجل للفترة المطلوبة؟ الفراغ يعني «كل الفترات» */
/* =========================================================================
   الفترةُ المؤرشفة: قراءةٌ بلا كتابة
   -------------------------------------------------------------------------
   الأرشفةُ كانت وسماً في قائمة الفترات وحدَه: يُفتح يومٌ من فترةٍ منتهية
   فيُرصد فيه تسميعٌ وتُغلق واجبات، فيتغيّر تاريخٌ أُقفل حسابُه وتختلّ
   تقاريرُه. الوسمُ الآن يمنع الكتابة ويُبقي القراءة.
   ========================================================================= */
function termArchived(termId) {
  if (!termId) return false;
  const t = (cur("terms") || []).find(x => String(x.id) === String(termId));
  return !!(t && t.archived);
}

/* هل هذا السجلّ في فترةٍ مؤرشفة؟ */
function recLocked(rec) {
  if (!rec) return false;
  try { return termArchived(recordTerm(rec)); } catch (e) { return false; }
}
window.recLocked = recLocked;

function inTerm(rec, termId) {
  if (!termId) return true;
  return recordTerm(rec) === String(termId);
}

/* =========================================================================
   الفترة المعروضة · الفترات الموازية · القراءة فقط
   -------------------------------------------------------------------------
   الفترة النشطة كانت واحدةً لا غير، وكلُّ الصفحات تقرأ حضور الفترات كلّها
   ودرجاتها مختلطةً — فلا يبدأ الفصل الجديد من صفر، ولا سبيل إلى عرض فصلٍ
   مضى إلا في تقريرٍ واحد.

     • فترةٌ «موازية» (parallel) تعمل مع النشطة ولا تؤرشفها — كالدورة
       الرمضانية بجوار الفصل. فيجوز أن تنشط أكثر من فترة.
     • «الفترة المعروضة» يختارها المستخدم من قائمة «الفترة» في الشريط
       العلوي، وتُحفظ في المتصفح. إن كانت نشطةً صارت فترةَ العمل التي
       تُوسم بها السجلات الجديدة؛ وإن كانت مؤرشفةً عُرضت للقراءة فقط.
     • الحضور والتسميع يُفرزان بالفترة المعروضة في cur() نفسِها، فتبدأ
       كلُّ فترةٍ من صفر ويبقى تاريخ ما قبلها كاملاً.
   ========================================================================= */
const TERM_VIEW_KEY = "mirath_view_term";

/* الفترات النشطة كلّها (الأساسية والموازية) */
function activeTerms() {
  return (cur("terms") || []).filter(t => t && t.active === true && t.archived !== true);
}

/* الفترة التي اختارها المستخدم للعرض — إن بقيت موجودة */
function viewTermPicked() {
  if (MIG_SRC) return MIG_SRC;          /* معالجُ الترحيل يعرض مصدرَه (٤٥٣) */
  if (STATE.viewTerm === undefined) {
    try { STATE.viewTerm = localStorage.getItem(TERM_VIEW_KEY) || ""; }
    catch (e) { STATE.viewTerm = ""; }
  }
  const id = String(STATE.viewTerm || "");
  if (!id) return "";
  return (DB.terms || []).some(t => t && String(t.id) === id) ? id : "";
}

/* الفترة المعروضة: المختارة، وإلا فترة العمل */
function viewTermId() {
  return viewTermPicked() || activeTermId();
}

/* العرضُ للقراءة فقط حين تكون الفترة المعروضة غيرَ فترة العمل */
function viewReadOnly() {
  const v = viewTermPicked();
  return !!v && v !== activeTermId();
}

window.trmViewSet = function (id, silent) {
  STATE.viewTerm = String(id || "");
  try {
    if (STATE.viewTerm) localStorage.setItem(TERM_VIEW_KEY, STATE.viewTerm);
    else localStorage.removeItem(TERM_VIEW_KEY);
  } catch (e) { softFail("trmViewSet", e); }
  /* (٧١٠) أرقامُ القائمة الجانبية (الطلاب · الحلقات · المعلّمون) تُحسب عند رسمها،
     وmount() لا يعيد رسمَها — فكانت تبقى على أرقام الفترة السابقة حتى يُضغط زرٌّ
     فيها. فتُعاد مع كلّ تبديلٍ للفترة، ومعها بطاقةُ الفترة */
  try { if (CUR_MEMO) CUR_MEMO = {}; } catch (e) { softFail("trmViewSet", e); }
  try { renderNav(); } catch (e) { softFail("trmViewSet", e); }
  try { sbTermCard(); } catch (e) { softFail("trmViewSet", e); }
  if (silent) return;
  const t = (DB.terms || []).find(x => String(x.id) === STATE.viewTerm);
  showToast(!t ? "تعرض الآن الفترة النشطة"
    : viewReadOnly() ? "تعرض «" + (t.name || "") + "» — للقراءة فقط"
    : "فترة العمل الآن: «" + (t.name || "") + "»", "info");
  mount();
};

/* خيارات قائمة «الفترة» في الشريط العلوي — يقرؤها topbar-dates.js */
window.trmViewOptions = function () {
  const all = (cur("terms") || []).slice()
    .sort((a, b) => String(b.from || "").localeCompare(String(a.from || "")));
  if (!all.length) return null;
  const cur2 = viewTermId();

  /* قائمةُ الشريط: الفعّالةُ وحدَها — النشطةُ والموازية. كانت تعرض كلَّ
     فترةٍ سُجِّلت يوماً: المؤرشفةَ والمنتهيةَ ومسوَّداتِ التجربة، فيطول
     الشريطُ بما لا يُعمل عليه.

     والمؤرشفةُ لا تدخل القائمةَ بحالٍ — ولو كانت هي المعروضة: طُلب منعُها
     صراحةً. واسمُها يبقى على الزرّ وحدَه فيعلم صاحبُه ما يُعرض له.

     وتُستدرك المعروضةُ غيرُ المؤرشفة فتبقى في القائمة ولو لم تكن فعّالة،
     وإلّا عرض الزرُّ اسماً لا وجودَ له في قائمته. وإن خلت القائمةُ عُرضت
     غيرُ المؤرشفة، فإن لم تكن فالكلُّ — فلا يُترك الشريطُ بلا خيار.

     ولم تُحذف ميزةُ عرض الفترات القديمة: زرُّ «عرض» بجانب كلّ فترةٍ في
     صفحة «الفترات الدراسية والأرشيف» يفتحها كما كان. */
  /* =======================================================================
     الفعّالةُ وحدَها — لا مؤرشفةٌ ولا موقوفةٌ ولا بديلٌ عند الفراغ
     -----------------------------------------------------------------------
     كان في القائمة ارتدادان: المعروضةُ تُستدرَك ولو لم تكن فعّالة، وإن خلت
     القائمةُ عُرضت غيرُ المؤرشفة ثمّ الكلُّ — والكلُّ يشمل المؤرشفة. فكان
     يمكن أن يعرض الشريطُ فترةً مؤرشفةً بديلاً، وقد طُلب منعُه صراحةً.

     والحالةُ تُقرأ من الحقل الرسميّ (trmState) لا من الاسم ولا من التاريخ.
     وإن لم تكن فترةٌ فعّالةٌ عادت القائمةُ فارغةً ومعها رسالةٌ يعرضها
     الشريط — ولا يُعرض بديل.
     ======================================================================= */
  /* وفترةُ العمل تُعدّ فعّالةً ولو لم تحمل وسمَ active: الفتراتُ المنشأةُ
     قبل أن يوجد الوسمُ تُعرف بتاريخها (activeTerm)، فلو حُذفت من القائمة
     لبقي صاحبُها بلا فترةٍ يختارها وهو يعمل فيها. والمؤرشفةُ والموقوفةُ
     لا تدخل بحالٍ — وهو المطلوب. */
  const _act = activeTermId();
  const live = all.filter(t => trmLive(t) ||
    (_act && String(t.id) === String(_act) && t.archived !== true && t.paused !== true));
  const items = live.map(t => ({
    id: String(t.id),
    label: (t.name || "—") + (t.parallel ? " · متزامنة" : " · فعّالة")
  }));
  if (!items.length) {
    return { items: [], selected: "", empty: "لا فترة فعّالة" };
  }
  const sel = items.find(x => x.id === cur2);
  return { items: items, selected: sel ? sel.label : "" };
};

/* الفرز: الحضور والتسميع بالفترة المعروضة.
   حضورُ الموظفين (staffId) لا يُفرز: المسيّر يُحسب بالتاريخ وقد يعبر الشهرُ
   حدَّ فترتين. والسجلُّ القديم الذي لا وسم له ولا يقع في نطاق أي فترة يبقى
   ظاهراً — إخفاؤه يُفقِد بياناتٍ لا تُنسب إلى شيء. */
/* (٧١١) والواجباتُ كذلك: «التقاريرُ والإحصائياتُ مرتبطةٌ بالفترة المحدّدة، بحيث لا تختلط نتائجُ
   الفترات». كانت التقاريرُ تعدّ واجباتِ الفترات كلِّها، ومحرّكُ الخطة وحده يفرزها (asgTermList) */
const TERM_VIEW_COLLS = ["attendance", "recitations", "assignments"];
/* =========================================================================
   الفترةُ التي تبدأ خالية
   -------------------------------------------------------------------------
   السجلّاتُ لا تحمل وسمَ فترةٍ إلا إذا رُحِّلت أو أُنشئت في فترةٍ موسومة،
   وغيرُ الموسوم يظهر في كلّ فترة — فالفترةُ الجديدة كانت تُفتح على طلاب
   ما قبلها ومعلّميهم وحلقاتهم، ومن اختار «ابدأ فارغة» لم يجدها فارغة.

   الفترةُ المنشأة بعد هذا التعديل تحمل fresh، ولا يُعرض فيها إلا ما وُسم
   بها صراحةً: ما رُحِّل إليها، وما أُنشئ وهي فترةُ العمل. والفتراتُ
   القائمةُ قبلها لا وسمَ لها، فتبقى تعرض كلَّ شيء كما كانت — فلا تختفي
   بياناتُ أحد.
   ========================================================================= */
const TERM_FRESH_COLLS = ["students", "teachers", "circles", "plans"];

function termIsFresh(t) { return !!(t && t.fresh === true); }

/* =========================================================================
   مشرفو الفترة — عضويّةٌ في سجلّ الفترة لا وسمٌ على الحساب
   -------------------------------------------------------------------------
   الفترةُ التي تبدأ خاليةً لا تعرض إلّا من رُحِّل إليها: «عدد المشرفين = 0»
   حتى يُرحَّل. والحسابُ لا يُمَسُّ، فدورُه ونطاقُه وصلاحياتُه على حالها،
   ويبقى يدخل النظامَ كما كان — إنّما قائمةُ مشرفي هذه الفترة هي المحصورة.
   ========================================================================= */
function trmSupsIn(list) {
  const tid = viewTermId();
  const t = tid ? ((DB.terms || []).find(x => String(x.id) === String(tid)) || null) : null;
  if (!termIsFresh(t)) return list || [];
  const ids = Array.isArray(t.supIds) ? t.supIds.map(String) : [];
  return (list || []).filter(u => u && ids.indexOf(String(u.id)) > -1);
}

/* هل يخصُّ السجلُّ هذه الفترة؟ termId أو عضويةُ termIds */
function recInTerm(x, tid) {
  if (!x || !tid) return false;
  if (String(x.termId || "") === String(tid)) return true;
  const ids = Array.isArray(x.termIds) ? x.termIds : [];
  return ids.map(String).indexOf(String(tid)) > -1;
}

let TERM_VIEW_OFF = false;

function termViewFilter(coll, list) {
  if (!TERM_VIEW_OFF && TERM_FRESH_COLLS.indexOf(coll) > -1) {
    const tid = viewTermId();
    const t = tid ? (DB.terms || []).find(x => String(x.id) === String(tid)) : null;
    if (termIsFresh(t)) return (list || []).filter(x => recInTerm(x, tid));
  }
  if (TERM_VIEW_OFF || TERM_VIEW_COLLS.indexOf(coll) === -1) return list;
  const tid = viewTermId();
  if (!tid) return list;

  const ranges = (DB.terms || []).filter(t => t && t.from && t.to);
  /* (٧١١) الفتراتُ تتداخل: السجلُّ القديمُ بلا وسمٍ يُنسب إلى الفترة المعروضة إن وقع تاريخُه
     في مداها، قبل أيّ فترةٍ أخرى تشمله — كان يُنسب إلى أوّلها ترتيباً فيختفي من المعروضة */
  const _vt = ranges.find(t => String(t.id) === String(tid));
  const byDate = {};
  const termOf = d => {
    const k = String(d || "");
    if (!k) return "";
    if (byDate[k] === undefined) {
      const hit = (_vt && String(_vt.from) <= k && k <= String(_vt.to)) ? _vt
        : ranges.find(t => String(t.from) <= k && k <= String(t.to));
      byDate[k] = hit ? String(hit.id) : "";
    }
    return byDate[k];
  };

  return list.filter(r => {
    if (!r) return false;
    if (coll === "attendance" && r.staffId) return true;
    const t = r.termId ? String(r.termId) : termOf(r.date);
    return !t || t === tid;
  });
}

/* قراءةٌ عبر الفترات كلّها — للتقارير التي تختار فترتها بنفسها */
function curAll(coll) {
  const prev = TERM_VIEW_OFF;
  TERM_VIEW_OFF = true;
  try { return cur(coll); } finally { TERM_VIEW_OFF = prev; }
}


/* =========================================================================
   (٧١١) استقلالُ الفترات — السجلُّ الدراسيُّ لكلّ فترة (termEnroll)
   -------------------------------------------------------------------------
   «تكون كلُّ فترةٍ مستقلّةً تماماً عن الفترات الأخرى من حيث البياناتُ
   والسجلّاتُ الدراسية». والبياناتُ قسمان:
     • الشخصيةُ الموحّدة (الاسم · رقم الهوية · الجوال …): في سجلّ الشخص
       نفسِه، وتصحيحُها ينعكس على الفترات كلِّها.
     • الدراسيةُ المستقلّة (الحلقة · المعلّم · المستوى · البرنامج · الحالة):
       كانت في سجلّ الطالب نفسِه فتتبعه إلى كلّ فترة — يُنقل في الفصل الثاني
       إلى حلقةٍ أخرى فيظهر فيها حين يُراجَع الفصلُ الأوّل.
   فلكلّ فترةٍ لقطتُها من الدراسية: termEnroll/te_<الفترة>_<s|t|c>_<المعرّف>.
     • سجلُّ الشخص الحيُّ يحمل بياناتِ الفترة النشطة — فلا تتغيّر قراءةُ مئةِ
       موضعٍ في الكود ولا قواعدُ الخادم المبنيّةُ على حلقته ومسجده.
     • تُلتقط الفترةُ حين تخرج من العمل (إيقاف · أرشفة · تفعيل غيرها) وحين
       يُرحَّل منها أحد، وتُستعاد إلى السجلّ الحيّ حين يُعاد تفعيلُها.
     • عرضُ فترةٍ غيرِ فترة العمل يقرأ لقطتَها (enrollOverlay في cur)، فيرى
       المراجعُ الفصلَ الأوّل كما كان ولو تغيّر كلُّ شيءٍ بعده.
   والخطةُ لكلّ فترةٍ سجلُّها: الترحيلُ «بخطّته» يُنشئ نسخةً في الفترة الجديدة
   بآخر مواضعه، وتبقى القديمةُ في فترتها كما هي.
   ========================================================================= */
const ENROLL_FIELDS = {
  students: ["circleId", "circleIds", "circle", "teacher", "teacherId", "mosqueId", "mosque",
             "level", "levelId", "program", "programId", "status", "stoppedAt", "stoppedReason",
             "attOnly", "attType", "days", "sardEndSurah", "sardEndAyah", "sardFinishedAt",
             /* الشاراتُ الممنوحةُ يدوياً لكلّ فترة (خامساً: «الشارات والإنجازات المرتبطة بالفترة») */
             "badgeAwards",
             /* (٧١٥) وإعداداتُ خطته في ملفّه (أقسامُ الحفظ والمراجعة والتثبيت ومواضعُها): كانت خارج
                اللقطة فتعرض الفترةُ السابقةُ ما عُدِّل في اللاحقة — «تتغيّر بياناتُه» بالنقل */
             "plan"],
  teachers: ["circleId", "circleIds", "circle", "circles", "mosqueId", "mosque", "active", "status"],
  circles:  ["teacher", "teacherId", "teacherIds", "level", "levelId", "status", "days"]
};
const ENROLL_KIND = { students: "s", teachers: "t", circles: "c" };
function enrollId(tid, coll, id) { return "te_" + tid + "_" + ENROLL_KIND[coll] + "_" + id; }
function enrollOf(tid, coll, id) {
  const k = enrollId(tid, coll, id);
  return dbArr("termEnroll").find(x => x && x.id === k) || null;
}
function enrollFieldsOf(coll, rec) {
  const f = {};
  (ENROLL_FIELDS[coll] || []).forEach(k => {
    f[k] = (rec[k] === undefined || rec[k] === null) ? null : JSON.parse(JSON.stringify(rec[k]));
  });
  return f;
}
/* لقطةُ سجلٍّ في فترة — تُكتب إن تغيّرت وحدَها. onlyIfMissing: لا تُدهس لقطةٌ قائمة */
function enrollSnap(tid, coll, rec, onlyIfMissing) {
  if (!tid || !rec || rec.id == null || !ENROLL_KIND[coll]) return null;
  const old = enrollOf(tid, coll, rec.id);
  if (old && onlyIfMissing) {
    /* (٧١٥) لقطةٌ أقدمُ من حقلٍ أُضيف إلى اللقطة (كإعدادات الخطة «plan»): يُكمَّل الناقصُ وحدَه
       من الحال الحاضرة، ولا يُمسّ ما حُفظ فيها */
    const f = old.fields || {};
    const add = (ENROLL_FIELDS[coll] || []).filter(k => !Object.prototype.hasOwnProperty.call(f, k));
    if (!add.length) return null;
    const cur0 = enrollFieldsOf(coll, rec);
    add.forEach(k => { f[k] = cur0[k]; });
    old.fields = f; old.ts = Date.now();
    return Promise.resolve(persistSet("termEnroll", old));
  }
  const fields = enrollFieldsOf(coll, rec);
  if (old && JSON.stringify(old.fields || {}) === JSON.stringify(fields)) return null;
  const doc = old || { id: enrollId(tid, coll, rec.id), termId: String(tid), coll, refId: String(rec.id) };
  doc.fields = fields;
  doc.ts = Date.now();
  if (rec.mosqueId) doc.mosqueId = String(rec.mosqueId);
  if (rec.complexId) doc.complexId = String(rec.complexId);
  if (!old) { if (!Array.isArray(DB.termEnroll)) DB.termEnroll = []; DB.termEnroll.push(doc); }
  return Promise.resolve(persistSet("termEnroll", doc));
}
/* أعضاءُ الفترة: الموسومون بها؛ والفترةُ القديمةُ غيرُ الموسومة يعرض نطاقُها كلَّ أحد */
function trmMembers(t, coll) {
  const all = (Array.isArray(DB[coll]) ? DB[coll] : []).filter(Boolean);
  if (!t) return [];
  if (termIsFresh(t)) return all.filter(x => recInTerm(x, t.id));
  const inScope = curAll(coll) || [];
  const ids = {}; inScope.forEach(x => { if (x) ids[String(x.id)] = 1; });
  return all.filter(x => ids[String(x.id)]);
}
/* لقطةُ الفترة الخارجة من العمل: طلابُها ومعلّموها وحلقاتُها كما هم الآن */
function trmSnapOut(t) {
  const ps = [];
  if (!t) return ps;
  ["students", "teachers", "circles"].forEach(coll => {
    trmMembers(t, coll).forEach(r => { const p = enrollSnap(t.id, coll, r); if (p) ps.push(p); });
  });
  return ps;
}
/* العائدةُ إلى العمل: تُستعاد بياناتُها الدراسية من لقطتها إلى السجلّ الحيّ */
function trmRestoreIn(t) {
  const ps = [];
  if (!t) return ps;
  dbArr("termEnroll").forEach(e => {
    if (!e || String(e.termId) !== String(t.id) || !ENROLL_KIND[e.coll]) return;
    const arr = Array.isArray(DB[e.coll]) ? DB[e.coll] : [];
    const r = arr.find(x => x && String(x.id) === String(e.refId));
    if (!r) return;
    let ch = false;
    Object.keys(e.fields || {}).forEach(k => {
      const v = e.fields[k];
      const now = (r[k] === undefined || r[k] === null) ? null : r[k];
      if (JSON.stringify(now) === JSON.stringify(v)) return;
      if (v === null) delete r[k]; else r[k] = JSON.parse(JSON.stringify(v));
      ch = true;
    });
    /* استعادةُ الحلقة والمسجد والمستوى إجراءٌ صريحٌ من صاحب التفعيل — لا تغييرٌ تلقائيّ
       يردّه حارسُ الارتباط (linkGuard)، ولو امتدّ بعد النقرة بانتظار الخادم */
    if (ch) ps.push(Promise.resolve(window.linkChange(() => persistSet(e.coll, r))));
  });
  return ps;
}
/* قيدٌ في سجلّ العمليات لعمليةٍ على فترة — بالمستخدم والتاريخ (عاشراً ٧) */
function trmAuditOp(label, t, detail) {
  if (typeof LOG_ON !== "undefined" && !LOG_ON) return;
  const u = (typeof STATE !== "undefined" && STATE.user) || {};
  const rec = {
    id: "lg" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
    ts: Date.now(), act: "update", coll: "terms", collAr: LOG_COLLS.terms,
    docId: String((t && t.id) || ""), subject: (t && t.name) || "",
    by: u.name || u.email || "—", byUid: String(u.uid || u.id || ""), role: logRoleAr(u.role),
    changes: [{ k: "op", h: label, from: "", to: String(detail || "") }],
    termId: String((t && t.id) || "")
  };
  if (t && t.complexId) rec.complexId = String(t.complexId);
  if (t && t.mosqueId) rec.mosqueId = String(t.mosqueId);
  rec.text = logSentence(rec);
  if (!Array.isArray(DB.auditLog)) DB.auditLog = [];
  DB.auditLog.push(rec);
  const db = FDB();
  if (db) db.collection("auditLog").doc(rec.id).set(rec).catch(e => sideFail("auditLog", e));
}
/* =========================================================================
   (٧١١) النقاطُ التحفيزية لكلّ فترة
   -------------------------------------------------------------------------
   «النقاطُ التحفيزية» من البيانات الدراسية المستقلّة. والرصيدُ (points) محفظةٌ
   يُصرف منها في المتجر، فلا يُصفَّر ولا يُفصل — وفصلُه يُضيع ما لم يُصرف.
   فالمكتسبُ يُحسب لكلّ فترةٍ من سجلّ النقاط الموسوم بها (pointsLog.termId):
   لوحةُ الشرف وتقاريرُ الفترة تعرض ما اكتُسب فيها وحدَها.
   ========================================================================= */
function ptsTermEarned(st, tid) {
  if (!st) return 0;
  const t = tid || (viewTermId());
  const logs = dbArr("pointsLog").filter(r => r &&
    String(r.studentId) === String(st.id) && !r.orderId && Number(r.n) > 0);
  const mine = t ? logs.filter(r => { const rt = r.termId || (termOfDate(r.date));
    return !rt || String(rt) === String(t); }) : logs;
  return mine.reduce((a, r) => a + (Number(r.n) || 0), 0);
}
window.ptsTermEarned = ptsTermEarned;
/* =========================================================================
   (٧١١) الفتراتُ التي خرجت من العمل قبل هذا الإصدار بلا لقطة
   -------------------------------------------------------------------------
   اللقطةُ تُحفظ حين تخرج الفترةُ من العمل. والفتراتُ الموقوفةُ والمؤرشفة قبل
   هذا الإصدار لا لقطةَ لها، فتُعرض ببيانات الطلاب الحاليّة وتتغيّر بتغيّرها.
   «تثبيتُ سجلّ الفترات السابقة» يحفظ حالَها كما هي اليوم — ولا سبيلَ إلى ما
   كانت عليه قبل اليوم: لم يُحفظ يومئذٍ. ولا يمسّ لقطةً قائمة.
   ========================================================================= */
function trmNoSnapTerms() {
  const has = {};
  dbArr("termEnroll").forEach(e => { if (e && e.termId) has[String(e.termId)] = 1; });
  const act = workTermId();
  return (cur("terms") || []).filter(t => t && trmOwn(t) && String(t.id) !== String(act) &&
    trmState(t) !== "draft" && !trmLive(t) && !has[String(t.id)] &&
    ["students", "teachers", "circles"].some(c => trmMembers(t, c).length));
}
window.trmPinOld = function () {
  if (!trmCanManage()) { showToast("لمدير النظام ومدير المنشأة", "warn"); return; }
  const list = trmNoSnapTerms();
  if (!list.length) { showToast("كلُّ الفترات السابقة لها سجلٌّ محفوظ", "info"); return; }
  openModal("تثبيت سجلّ الفترات السابقة", "",
    noteCard(`<p>هذه الفتراتُ خرجت من العمل قبل أن يُحفظ سجلُّها الدراسيّ:</p>
      <ul style="margin:6px 18px 0">${list.map(t => `<li>«${esc(t.name || "")}» · ${esc(TRM_STATE_AR[trmState(t)] || "")}</li>`).join("")}</ul>
      <p style="margin-top:8px">يُحفظ حالُ طلابها ومعلّميها وحلقاتها <strong>كما هو اليوم</strong>، فلا يتغيّر عند
        مراجعتها بعد ذلك مهما تغيّر في الفترة النشطة. ولا يمكن استرجاعُ ما كانت عليه قبل اليوم.</p>
      <p style="margin-top:8px">لا يُحذف شيءٌ ولا يتغيّر أيُّ سجلّ — يُضاف سجلٌّ محفوظٌ لكلّ فترة.</p>`),
    `<button class="btn btn-primary" onclick="window.trmPinOldDo()">تثبيت</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.trmPinOldDo = function () {
  if (!trmCanManage()) return;
  window.trmViewSet("", true);
  const list = trmNoSnapTerms();
  const ps = [];
  list.forEach(t => { ps.push.apply(ps, trmSnapOut(t)); });
  return Promise.all(ps).then(rs => {
    const bad = rs.filter(x => x === false).length;
    closeModal();
    try { list.forEach(t => trmAuditOp("تثبيت سجلّ الفترة", t, "حُفظ حالُها كما هو اليوم")); } catch (e) { softFail("trmPinOldDo", e); }
    showToast(bad ? "رفض الخادمُ " + toArabicDigits(bad) + " من " + toArabicDigits(rs.length) + " سجلّاً"
                  : "ثُبّت سجلُّ " + toArabicDigits(list.length) + " فترة", bad ? "warn" : "success");
    mount();
    return !bad;
  });
};
/* فترةُ العمل الحقيقية — لا مصدرُ معالج الترحيل */
function workTermId() {
  const prev = MIG_SRC;
  MIG_SRC = "";
  try { return activeTermId(); } finally { MIG_SRC = prev; }
}
/* عرضُ فترةٍ غيرِ فترة العمل: بياناتُها الدراسية من لقطتها. نُسخٌ للقراءة — والكتابةُ
   في الفترة المعروضة للقراءة مردودةٌ أصلاً (guardArchived) */
function enrollOverlay(coll, list) {
  if (TERM_VIEW_OFF || !ENROLL_KIND[coll] || !Array.isArray(list)) return list;
  const en = dbArr("termEnroll");
  if (!en.length) return list;
  const v = viewTermPicked();
  if (!v || v === workTermId()) return list;
  const pre = "te_" + v + "_" + ENROLL_KIND[coll] + "_";
  const map = {};
  let any = false;
  en.forEach(e => { if (e && typeof e.id === "string" && e.id.indexOf(pre) === 0) { map[String(e.refId)] = e; any = true; } });
  if (!any) return list;
  return list.map(x => {
    const e = x && map[String(x.id)];
    if (!e) return x;
    const o = Object.assign({}, x);
    Object.keys(e.fields || {}).forEach(k => { const v2 = e.fields[k]; if (v2 === null) delete o[k]; else o[k] = v2; });
    return o;
  });
}

/* =========================================================================
   (٧١١) لا إضافةَ بلا فترةٍ نشطة
   -------------------------------------------------------------------------
   «الإضافاتُ الجديدة ترتبط بالفترة النشطة تلقائياً … لا يمكن إضافةُ بياناتٍ
   دراسيةٍ جديدة إلى فترةٍ موقوفةٍ أو مؤرشفةٍ أو مسودة. وإذا لم توجد فترةٌ
   نشطة يمنع النظامُ إضافةَ البيانات الدراسية، ويُظهر تنبيهاً يطلب تفعيلَ
   فترةٍ أوّلاً». والجديدُ ما لا ظلَّ له في الرصد (auditShadow): كلُّ سجلٍّ
   حُمِّل من الخادم له ظلّ. والنظامُ الذي لم تُنشأ فيه فترةٌ قطُّ يعمل كما كان.
   ========================================================================= */
const TRM_NEED_ACTIVE = ["students", "teachers", "circles", "plans", "attendance", "recitations",
                         "assignments", "exams", "mushafMarks"];
function trmBlockNoActive(coll, obj) {
  if (TRM_NEED_ACTIVE.indexOf(coll) === -1 || !obj || obj.termId) return false;
  if (typeof LOG_COLLS !== "undefined" && LOG_COLLS[coll] && auditShadow(coll, obj.id)) return false;
  if (!(cur("terms") || []).length) return false;
  if (workTermId()) return false;
  if (Date.now() - (trmBlockNoActive._t || 0) > 4000) {
    trmBlockNoActive._t = Date.now();
    showToast("لا توجد فترةٌ نشطة — فعّل فترةً أوّلاً لإضافة البيانات الدراسية", "warn");
  }
  return true;
}
/* سجلٌّ في فترةٍ موقوفة: «لا تقبل التعديلاتِ الاعتياديةَ على بياناتها أثناء الإيقاف» */
function inPausedTerm(coll, obj) {
  if (!obj || TERM_BOUND.indexOf(coll) === -1) return null;
  const tid = obj.termId || (termOfDate(obj.date));
  if (!tid) return null;
  const t = (cur("terms") || []).find(x => String(x.id) === String(tid));
  return (t && t.paused === true && t.archived !== true) ? t : null;
}

/* إنهاء فترةٍ موازية وأرشفتها */
window.trmEnd = function (id) {
  /* من داخل نموذج الفترة: نافذةُ التأكيد تحلّ محلّه فتضيع تعديلاته (٤٢٩) */
  if (modalDirty()) { modalDirtyWarn(); return; }
  const t = (DB.terms || []).find(x => String(x.id) === String(id));
  if (!t) return;
  if (!trmOwn(t) || !trmCanManage()) { showToast("الأرشفةُ لمن يملكها", "warn"); return; }
  /* الفتراتُ المتزامنةُ معها لا تُؤرشف تبعاً لها — العمليةُ على المحدَّدة وحدَها */
  const kids = (DB.terms || []).filter(x => x && String(x.syncWith || "") === String(id) &&
                                            x.archived !== true);
  const main = trmLive(t) && !t.parallel;
  openModal("أرشفة الفترة", t.name || "",
    noteCard(`<p>تُؤرشف <strong>${esc(t.name || "")}</strong>: ينتهي العملُ فيها، ولا تستقبل إضافاتٍ دراسيةً جديدة.
      بياناتُها وسجلّاتُها تبقى كاملةً في التقارير وعند عرضها، وتُراجَع سجلّاتُها وتُصحَّح لمن يملك
      إدارةَ الفترات، <strong>ويمكن إعادةُ تفعيلها عند الحاجة</strong>.</p>
      <p style="margin-top:8px">ولا يُحذف شيء: لا طالبٌ ولا معلّمٌ ولا مشرفٌ ولا حلقةٌ
        ولا خطةٌ ولا سجلُّ تسميع.</p>
      <p style="margin-top:8px">وتخرج من فلتر الفترات في الشريط العلوي.</p>
      ${kids.length ? `<p style="margin-top:8px">وتتزامن معها
        <strong>${toArabicDigits(kids.length)}</strong> فترة
        (${kids.map(k => "«" + esc(k.name || "") + "»").join("، ")}) —
        <strong>لا تُؤرشف معها</strong>، تبقى كما هي.</p>` : ""}
      ${main ? `<p style="margin-top:8px">وهي الفترةُ الفعّالةُ الأساسيّة: بعد أرشفتها
        لا تبقى فترةُ عملٍ حتى تُفعِّل غيرَها.</p>` : ""}`),
    `<button class="btn btn-danger" onclick="window.trmEndDo('${jsAttr(id)}')">أرشفة</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.trmEndDo = function (id) {
  const t = (DB.terms || []).find(x => String(x.id) === String(id));
  if (!t) return;
  if (!trmOwn(t) || !trmCanManage()) { showToast("الأرشفةُ لمن يملكها", "warn"); return; }
  if (t.archived === true) { showToast("الفترةُ مؤرشفة بالفعل", "warn"); closeModal(); return; }
  window.trmViewSet("", true);
  /* (٧١١) لقطةُ بياناتها الدراسية قبل أن تخرج من العمل — منها تُراجَع ويُعاد تفعيلُها */
  const _snaps = trmLive(t) ? trmSnapOut(t) : [];
  return Promise.all(_snaps).then(() => {
  t.active = false; t.archived = true; t.paused = false; t.archivedAt = Date.now();
  return Promise.resolve(persistSet("terms", t)).then(ok => {
    if (viewTermPicked() === String(id)) window.trmViewSet("", true);
    closeModal();
    showToast(ok === false ? "تعذّر حفظ الأرشفة" : "أُرشفت الفترة", ok === false ? "warn" : "success");
    mount();
  });
  });
};

/* شريطُ القراءة فقط — يُلحق بأعلى كل صفحة ما دامت الفترة المعروضة غيرَ فترة العمل */
function trmViewBanner() {
  if (!viewReadOnly()) return "";
  const t = (DB.terms || []).find(x => String(x.id) === viewTermPicked());
  if (!t) return "";
  return `<div class="trm-viewbar" role="status">
    ${ic("lock", 16)}
    <span>تعرض فترة <strong>${esc(t.name || "")}</strong>${t.archived ? " المؤرشفة" : t.paused ? " الموقوفة مؤقتاً" : ""} — ${
      (t.archived && trmCanManage())
        ? "تصحيحُ سجلّاتها القائمة متاحٌ لك (حضورٌ · تسميعٌ · واجبات)، ولا إضافةَ فيها."
        : "للقراءة فقط، ولا يُحفظ فيها أي تعديل."}</span>
    <button type="button" class="btn btn-soft btn-sm" onclick="window.trmViewSet('')">العودة إلى الفترة النشطة</button>
  </div>`;
}

/* =========================================================================
   تفعيل فترة وأرشفة سابقتها
   ========================================================================= */
/* =========================================================================
   (٧١١) التفعيل — فترةٌ نشطةٌ واحدة، ومصيرُ السابقة يُحدَّد قبل الإتمام
   -------------------------------------------------------------------------
   «تصبح الفترةُ المحدّدة نشطة. إذا كانت هناك فترةٌ نشطةٌ أخرى، فلا بدّ من
   تحديد مصيرها قبل إتمام التفعيل: إيقافُها مؤقتاً أو أرشفتُها. ولا يجوز أن
   تصبح فترتان نشطتين في الوقت نفسه». والإعادةُ كذلك: الموقوفةُ والمؤرشفة
   تعودان من حيث توقّفتا — تُستعاد بياناتُهما الدراسيةُ من لقطتهما.
   ========================================================================= */
let TRM_ACT = null;
window.trmActivate = function (id, opts) {
  const t = trmById(id);
  if (!t) return;
  if (!trmOwn(t) || !trmCanManage()) { showToast("تفعيلُ الفترات لمن يملكه", "warn"); return; }
  const others = activeTerms().filter(x => String(x.id) !== String(id));
  if (trmLive(t) && !others.length) {
    showToast("«" + (t.name || "") + "» هي الفترةُ النشطة بالفعل", "info");
    if (opts && opts.migFrom) trmActOpenMig(t.id, opts);
    return;
  }
  TRM_ACT = { id: String(id), opts: opts || null };
  const st = trmState(t);
  openModal(st === "draft" ? "تفعيل الفترة" : "إعادة تفعيل الفترة", t.name || "",
    noteCard(`<p>ستصير <strong>${esc(t.name || "")}</strong> الفترةَ النشطة: تستقبل كلَّ الإضافات الجديدة
        من طلابٍ ومعلّمين وحلقاتٍ وسجلّات.</p>
      ${(st === "paused" || st === "archived" || st === "idle") ? `<p style="margin-top:8px">وتعود من حيث توقّفت:
        حلقاتُ طلابها ومستوياتُهم وخططُهم كما كانت فيها.</p>` : ""}`) +
    (others.length ? `<div class="field full" style="margin-top:12px">
       <label>الفترةُ النشطة الآن: ${others.map(o => "«" + esc(o.name || "") + "»").join("، ")} —
         ما مصيرُها؟ <span class="req">*</span></label>
       <div class="trm-kind">
         <label class="manu-same"><input type="radio" name="tmFate" value="pause">
           <span>إيقافٌ مؤقّت</span><small>تُحفظ بياناتُها وتُستأنف لاحقاً من حيث توقّفت</small></label>
         <label class="manu-same"><input type="radio" name="tmFate" value="archive">
           <span>أرشفة</span><small>ينتهي العملُ فيها، وتبقى للمراجعة، ويمكن إعادةُ تفعيلها</small></label>
       </div></div>` : ""),
    `<button class="btn btn-primary" onclick="window.trmActivateGo()">تفعيل</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.trmActivateGo = function () {
  if (!TRM_ACT) return;
  const others = activeTerms().filter(x => String(x.id) !== TRM_ACT.id);
  const el = document.querySelector('input[name="tmFate"]:checked');
  if (others.length && !el) { showToast("حدّد مصيرَ الفترة النشطة: إيقافٌ مؤقّت أو أرشفة", "warn"); return; }
  const a = TRM_ACT; TRM_ACT = null;
  return window.trmActivateDo(a.id, el ? el.value : "pause", a.opts);
};

/* بعد التفعيل: معالجُ الترحيل إن اختير الترحيلُ في نموذج الإنشاء */
function trmActOpenMig(toId, opts) {
  try {
    window.trmMigrate(toId);
    MIG.from = String(opts.migFrom);
    MIG.pick = {};
    migInSrc(() => (cur("students") || []).forEach(s => { if (s.status !== "متوقف" && !migInTarget("students", s)) MIG.pick[String(s.id)] = true; }));
    MIG.mode = Object.assign({ teachers: "custom", sups: "custom", students: "custom", circles: "custom" }, opts.migModes || {});
    MIG.pickC = {}; migCirclesPickAll(true);
    MIG.step = 1;
    trmMigrateRender();
  } catch (e) { console.warn("trmMig after activate:", e); mount(); }
}

/* fate: "pause" · "archive" — ويُقبل true (القديم: لا تُؤرشف السابقة) بمعنى الإيقاف */
window.trmActivateDo = function (id, fate, opts) {
  if (!Array.isArray(DB.terms)) return;
  const target = DB.terms.find(x => String(x.id) === String(id));
  if (!target) return;
  if (!trmOwn(target) || !trmCanManage()) { showToast("تفعيلُ الفترات لمن يملكه", "warn"); return; }
  if (fate === true || fate == null) fate = fate === true ? "pause" : "archive";

  /* الكتابة في فترة العمل لا في معروضةٍ للقراءة */
  window.trmViewSet("", true);
  const outs = activeTerms().filter(t => t !== target && String(t.id) !== String(id));

  /* لقطةُ الخارجة أوّلاً — وهي ما تزال فترةَ العمل، فسجلّاتُ طلابها حيّةٌ كما هي */
  const _snaps = [];
  outs.forEach(o => { _snaps.push.apply(_snaps, trmSnapOut(o)); });
  return Promise.all(_snaps).then(() => {
    /* (٥٧٨) الفترةُ المفعَّلة تُحفظ أوّلاً؛ فإن رفضها الخادمُ عادت كما كانت، ولم تُوقف
       السابقةُ ولم تُؤرشف، ولا يُعلن «فُعّلت» */
    const _snapT = JSON.parse(JSON.stringify(target));
    target.active = true; target.archived = false; target.paused = false; target.draft = false;
    target.activatedAt = Date.now();
    return saveOrUndo("terms", target, () => recRestore(target, _snapT)).then(ok => {
      if (!ok) return false;
      let nA = 0, nP = 0;
      outs.forEach(t => {
        t.active = false;
        if (fate === "archive") { t.archived = true; t.paused = false; t.archivedAt = Date.now(); nA++; }
        else { t.paused = true; t.pausedAt = Date.now(); nP++; }
        persistSet("terms", t);
      });
      if (CUR_MEMO) CUR_MEMO = {};
      /* العائدةُ تعود من حيث توقّفت: بياناتُها الدراسية من لقطتها */
      return Promise.all(trmRestoreIn(target)).then(() => {
        if (CUR_MEMO) CUR_MEMO = {};
        closeModal();
        showToast("فُعّلت «" + (target.name || "") + "»" +
          (nA ? " وأُرشفت السابقة" : nP ? " وأُوقفت السابقة مؤقتاً" : ""), "success");
        try { renderNav(); } catch (e) { softFail("trmActivateDo", e); }
        if (opts && opts.migFrom) { trmActOpenMig(target.id, opts); return true; }
        mount();
        return true;
      });
    });
  });
};

/* =========================================================================
   معالج الترحيل
   -------------------------------------------------------------------------
   لا تُنسخ البيانات: الطلاب والحلقات والخطط كيانات واحدة تستمر. الذي
   يتغيّر هو الفترة التي تُنسب إليها السجلات الجديدة. والترحيل هنا يعني:
     • الطلاب المستمرّون يبقَون نشطين، والمنقطعون يُعلَّمون غير نشطين.
     • الحلقات تُنقل إلى الفترة الجديدة.
     • الإنجازات لا تُصفَّر: سجلاتها موسومة بفترتها فتُفرَز بها.
   ========================================================================= */
/* pick: من يُرحَّل · dest: وجهة كلٍّ إن نُقل · staff: ترحيل المعلّمين */
/* =========================================================================
   ثلاثُ فئاتٍ مستقلّةٍ في الترحيل — لكلٍّ قرارُها
   -------------------------------------------------------------------------
   «لا تفترض أنّ اختيار ترحيل الجميع للمعلّمين يعني نقل جميع الطلاب
   والمشرفين أيضاً»: كان في المعالج مفتاحٌ واحدٌ للمعلّمين (كلُّهم أو لا
   أحد)، ولا ذكرَ للمشرفين ألبتّة، والطلابُ وحدَهم لهم تخصيص.

   فصار لكلّ فئةٍ قرارٌ من ثلاثة: الجميع · تخصيص · لا ترحيل. ولا يُنقل
   أحدٌ بصمتٍ لأنّ غيرَه نُقل.
   ========================================================================= */
const MIG = { from: "", to: "", pick: {}, dest: {}, staff: true,
              mode: { teachers: "all", sups: "all", students: "custom" },
              pickT: {}, pickS: {}, pickC: {}, run: false };

/* مشرفو النظام: مستخدمون أدوارُهم إداريّة — لا يُنشأ لهم سجلٌّ آخر */
/* =========================================================================
   معالجُ الترحيل يقرأ في سياق الفترة المصدر (٤٥٣)
   -------------------------------------------------------------------------
   كان يجمع المرشَّحين بـ cur() في سياق فترة العمل. والفترةُ الجديدة تُفعَّل
   عند إنشائها (trmSave) — وهي «تبدأ خالية» — فكان cur("students") وأخواتُها
   فارغةً: «سيُرحَّل ٠ معلّماً · ٠ مشرفاً · ٠ طالباً»، ولا يُرحَّل أحد. وفي وضع
   «تخصيص» (افتراضيُّ المعالج) يُوقَف كلُّ من لم يُحدَّد — أي الطلابُ جميعاً.
   وكذلك زرُّ «ترحيل إليها» على فترةٍ فُعِّلت خالية. ورصيدُ المستوى (asgTermList)
   يُحسب بالفترة النشطة، فكان يُلتقط من الجديدة الفارغة.
   فالقراءةُ في المعالج وتنفيذِه تجري والمصدرُ هو فترةُ العمل والعرض، تزامنيّاً
   داخل migInSrc، ثمّ يعود السياقُ كما كان (finally) — فلا يبقى بعده أثر.
   ========================================================================= */
/* var لا let: activeTerm و viewTermPicked تقرآنه وقد تُنادَيان قبل سطره أثناء تحميل الملف */
var MIG_SRC = "";
function migInSrc(fn) {
  const prev = MIG_SRC;
  const src = String((typeof MIG !== "undefined" && MIG && MIG.from) || "");
  MIG_SRC = src && (DB.terms || []).some(t => t && String(t.id) === src) ? src : "";
  if (CUR_MEMO) CUR_MEMO = {};
  try { return fn(); }
  finally { MIG_SRC = prev; if (CUR_MEMO) CUR_MEMO = {}; }
}
/* (٧٠٣) «يكون كلُّ الطلاب وكلُّ المعلّمين والمشرفين» — غيرُ النشطين في القائمة كذلك */
/* (٧١٤) من في الوجهة سلفاً لا يُعرض في الترحيل: «الموجودون بالفعل» لا يُختارون ثانيةً */
function migInTarget(kind, x) {
  if (!x) return false;
  const to = String(MIG.to || "");
  if (!to) return false;
  if (kind === "sups") {
    const tt = (DB.terms || []).find(t => String(t.id) === to);
    return !!(tt && Array.isArray(tt.supIds) && tt.supIds.map(String).indexOf(String(x.id)) > -1);
  }
  const t = trmById(to);
  if (!t || !termIsFresh(t)) return false;
  return (Array.isArray(x.termIds) ? x.termIds : []).map(String).indexOf(to) > -1 || String(x.termId || "") === to;
}
function migSups() {
  return migInSrc(() => (cur("users") || []).filter(u => u && isMgrRole(u.role) && !migInTarget("sups", u)));
}
function migTeachers() {
  return migInSrc(() => (cur("teachers") || []).filter(t => t && !migInTarget("teachers", t)));
}
/* =========================================================================
   (٧١١) الحلقاتُ فئةٌ رابعةٌ في الترحيل (سابعاً ٢) — لها قرارُها كسائر الفئات
   -------------------------------------------------------------------------
   كانت الحلقةُ تنتقل تبعاً لطلابها بلا اختيار. والملفُّ يعدّها فئةً يختار
   المشرفُ منها كاملةً أو بعضَها أو لا شيء. وحلقاتُ الفترة النشطة تُعرض وجهةً
   للنقل، فيُنقل المرحَّلُ إلى حلقةٍ قائمةٍ في الفصل لا إلى حلقة مصدره وحدَها.
   ========================================================================= */
function migCircles() {
  /* (٧١٣) حلقاتُ المصدر: الموسومةُ به، ومعها كلُّ حلقةٍ فيها طالبٌ من طلابه. كانت الموسومةُ
     وحدَها تُعرض، والحلقةُ التي أُنشئت قبل الفترة أو في غيرها لا وسمَ لها بها وطلابُها فيها —
     فيظهر «صفر» ولا تُرحَّل حلقةٌ قط. وحلقةُ الطالب من حاله في المصدر (لقطتُه إن وُجدت) */
  return migInSrc(() => {
    const tagged = (cur("circles") || []).filter(c => c);
    const ids = {};
    tagged.forEach(c => { ids[String(c.id)] = 1; });
    (cur("students") || []).forEach(st => {
      if (!st) return;
      [st.circleId].concat(Array.isArray(st.circleIds) ? st.circleIds : [])
        .forEach(x => { if (x != null && x !== "") ids[String(x)] = 1; });
    });
    const all = (curAll("circles") || []);
    const out = tagged.slice();
    all.forEach(c => { if (c && ids[String(c.id)] && !out.some(o => String(o.id) === String(c.id))) out.push(c); });
    /* (٧١٤) الحلقةُ التي في الوجهة سلفاً لا تُعرض — وتبقى وجهةً للنقل في قائمة الطلاب */
    return out.filter(c => !migInTarget("circles", c));
  });
}
function migCirclesPickAll(on) {
  if (!MIG.pickC) MIG.pickC = {};
  migCircles().forEach(c => { MIG.pickC[String(c.id)] = !!on; });
}
/* حلقاتُ الفترة الوجهة القائمة فيها الآن */
function migTargetCircles() {
  const t = trmById(MIG.to);
  if (!t) return [];
  const all = dbArr("circles").filter(Boolean);
  if (termIsFresh(t)) return all.filter(c => recInTerm(c, t.id));
  const ids = {}; (curAll("circles") || []).forEach(c => { if (c) ids[String(c.id)] = 1; });
  return all.filter(c => ids[String(c.id)]);
}
function migChosenC() {
  return MIG.mode.circles === "none" ? [] : migCircles().filter(c => MIG.pickC && MIG.pickC[String(c.id)]);
}
/* اسمُ الدور بالعربية — من قائمة الأدوار القائمة لا من جدولٍ ثانٍ */
function migRoleAr(r) {
  const hit = (typeof USER_ROLES !== "undefined" && Array.isArray(USER_ROLES))
    ? USER_ROLES.find(x => x && x.k === String(r || "")) : null;
  return (hit && hit.h) || String(r || "—");
}

window.trmMigrate = function (toId) {
  if (!trmCanManage()) { showToast("الترحيلُ لمدير النظام ومدير المنشأة", "warn"); return; }
  /* (٧١١) «لا يُشترط أن تكون الفترةُ التي سيتمّ الترحيلُ منها نشطة … بشرط أن تكون الفترةُ
     التي سيتمّ الترحيلُ إليها نشطة». والمسودةُ لا بياناتَ فيها فلا يُرحَّل منها */
  const terms = (cur("terms") || []).filter(t => t && trmState(t) !== "draft");
  if (toId && !trmLive(trmById(toId) || {})) { showToast("الترحيلُ إلى فترةٍ نشطةٍ وحدَها — فعّلها أوّلاً", "warn"); return; }
  if (!toId && !activeTerm()) { showToast("لا فترةَ نشطة يُرحَّل إليها — فعّل فترةً أوّلاً", "warn"); return; }
  if (terms.length < 2) {
    showToast("يلزم فترتان على الأقل: التي تُغلق والتي تُفتح", "warn");
    return;
  }

  const act = activeTerm();
  /* =======================================================================
     الوجهةُ هي المطلوبة، والمصدرُ ما عداها
     -----------------------------------------------------------------------
     كان المصدرُ يُثبَّت على الفترة النشطة والوجهةُ تُحسب بعده. والفترةُ
     الجديدةُ تصير هي النشطةَ بتاريخها، فينقلب الاتجاه: تُرحَّل منها وهي
     فارغة. فإن طُلبت وجهةٌ بعينها ثُبّتت أوّلاً، ثمّ اختير المصدرُ من
     سواها: النشطةُ إن لم تكن هي، وإلا فآخرُ فترةٍ فيها طلاب.
     ======================================================================= */
  const want = String(toId || "");
  const dst = terms.find(t => String(t.id) === want);
  if (dst) {
    MIG.to = String(dst.id);
    const others = terms.filter(t => String(t.id) !== MIG.to);
    const withStudents = others.filter(t =>
      (DB.students || []).some(x => String(x.termId || "") === String(t.id)));
    /* وغيرُ المؤرشفة أولى بأحدثها بدءاً (٤٥٣): كان «آخرُها» بترتيب الحفظ، فتُقترح
       فترةٌ مؤرشفةٌ قديمة مصدراً والتي كانت فترةَ العمل للتوّ بجوارها */
    const mainOthers = others.filter(t => !t.parallel);
    const liveOthers = mainOthers.filter(t => t.archived !== true)
      .sort((a, b) => String(b.from || "").localeCompare(String(a.from || "")));
    /* (٧١١) والمصدرُ أولى بالتي خرجت من العمل آخِراً (إيقافاً أو أرشفةً أو تفعيلاً لغيرها) —
       الوجهةُ نشطةٌ دائماً، فالتي سبقتها هي غالباً ما يُرحَّل منه */
    const lastOut = others.filter(t => Number(t.pausedAt || t.archivedAt || 0) > 0)
      .sort((a, b) => Number(b.pausedAt || b.archivedAt || 0) - Number(a.pausedAt || a.archivedAt || 0))[0];
    const pickFrom =
      (act && String(act.id) !== MIG.to ? act : null) ||
      lastOut ||
      withStudents[withStudents.length - 1] ||
      liveOthers[0] ||
      mainOthers[mainOthers.length - 1] ||
      others[others.length - 1];
    MIG.from = String((pickFrom || others[0] || terms[0]).id);
  } else {
    /* (٧١١) الوجهةُ الفترةُ النشطة، والمصدرُ أحدثُ ما سواها */
    MIG.to = String(act.id);
    const src = terms.filter(t => String(t.id) !== MIG.to)
      .sort((a, b) => (Number(b.pausedAt || b.archivedAt || b.activatedAt) || 0) -
                      (Number(a.pausedAt || a.archivedAt || a.activatedAt) || 0))[0];
    MIG.from = String((src || terms[0]).id);
  }
  MIG.pick = {};
  MIG.dest = {};
  MIG.pickT = {};
  MIG.pickS = {};
  MIG.pickC = {};
  MIG.run = false;
  /* (٧٠٤) القوائمُ تُعرض مباشرةً ليُختار منها — و«الجميع»/«لا ترحيل» يبقيان خيارين */
  MIG.mode = { teachers: "custom", sups: "custom", students: "custom", circles: "custom" };
  /* (٧٠٣) معالجٌ بخطوات: ١ المعلّمون والمشرفون · ٢ الطلاب · ٣ الخطة · ثمّ المراجعة */
  MIG.step = 1;
  MIG.withPlan = true;
  MIG.q = { staff: "", stu: "" };

  /* الجميع مُختارون ابتداءً: الأغلب استمرارٌ لا انقطاع — والقائمةُ تعرض الكلَّ
     (الموقوفون وغيرُ النشطين ظاهرون غيرُ مُختارين) */
  migInSrc(() => (cur("students") || []).forEach(s => { if (s.status !== "متوقف" && !migInTarget("students", s)) MIG.pick[String(s.id)] = true; }));
  migTeachers().forEach(t => { if (t.active !== false) MIG.pickT[String(t.id)] = true; });
  migSups().forEach(u => { if (u.active !== false) MIG.pickS[String(u.id)] = true; });
  migCirclesPickAll(true);

  trmMigrateRender();
};

window.trmMigSet = function (which, v) {
  /* (٧١١) الوجهةُ نشطةٌ دائماً، والمصدرُ أيُّ فترةٍ غيرِ المسودة */
  const _t = trmById(v) || {};
  if (which === "to" && !trmLive(_t)) { showToast("الترحيلُ إلى فترةٍ نشطةٍ وحدَها", "warn"); trmMigrateRender(); return; }
  if (which === "from" && trmState(_t) === "draft") { showToast("المسودةُ لا بياناتَ فيها", "warn"); trmMigrateRender(); return; }
  MIG[which] = String(v || "");
  /* (٧١١) حلقاتُ المصدر الجديد مختارةٌ ابتداءً */
  if (which === "from") { MIG.pickC = {}; migCirclesPickAll(true); }
  trmMigrateRender();
};
window.trmMigStep = function (n) { MIG.step = n; trmMigrateRender(); };
window.trmMigPlan = function (on) { MIG.withPlan = !!on; trmMigrateRender(); };
/* البحث: يُخفي الصفوفَ في مكانها بلا إعادة رسم — فلا يفلت حقلُ البحث */
window.trmMigFind = function (inp, box) {
  const q = String((inp && inp.value) || "").trim().toLowerCase();
  MIG.q[box] = q;
  document.querySelectorAll('[data-migbox="' + box + '"] tr[data-q]').forEach(tr => {
    tr.style.display = !q || tr.getAttribute("data-q").indexOf(q) > -1 ? "" : "none";
  });
};
window.trmMigPick = function (id, on) { MIG.pick[String(id)] = !!on; };
window.trmMigPickT = function (id, on) { MIG.pickT[String(id)] = !!on; };
window.trmMigPickS = function (id, on) { MIG.pickS[String(id)] = !!on; };
window.trmMigPickC = function (id, on) { if (!MIG.pickC) MIG.pickC = {}; MIG.pickC[String(id)] = !!on; };
window.trmMigAllC = function (on) { migCirclesPickAll(on); trmMigrateRender(); };
window.trmMigMode = function (cat, v) {
  const m = String(v || "all");
  MIG.mode[cat] = m;
  /* «الجميع» و«لا ترحيل» يضبطان الاختيارَ كلَّه، و«تخصيص» يُبقيه كما هو */
  if (m !== "custom") {
    const on = m === "all";
    if (cat === "students") migInSrc(() => (cur("students") || []).forEach(s => {
      if (s.status !== "متوقف" && !migInTarget("students", s)) MIG.pick[String(s.id)] = on; }));
    /* «الجميع» = النشطون؛ وغيرُ النشطين يُختارون بأسمائهم في «تخصيص» (٧٠٣) */
    if (cat === "teachers") migTeachers().forEach(t => { MIG.pickT[String(t.id)] = on && t.active !== false; });
    if (cat === "sups")     migSups().forEach(u => { MIG.pickS[String(u.id)] = on && u.active !== false; });
    if (cat === "circles")  migCirclesPickAll(on);
  }
  if (cat === "teachers") MIG.staff = m !== "none";   /* الحقلُ القديم يبقى صحيحاً */
  trmMigrateRender();
};
window.trmMigAllT = function (on) {
  migTeachers().forEach(t => { MIG.pickT[String(t.id)] = !!on; });
  trmMigrateRender();
};
window.trmMigAllS = function (on) {
  migSups().forEach(u => { MIG.pickS[String(u.id)] = !!on; });
  trmMigrateRender();
};

/* من يُرحَّل فعلاً من كلّ فئة — بحسب قرارها وحدَه */
function migChosenT() {
  return MIG.mode.teachers === "none" ? []
    : migTeachers().filter(t => MIG.pickT[String(t.id)]);
}
function migChosenS() {
  return MIG.mode.sups === "none" ? []
    : migSups().filter(u => MIG.pickS[String(u.id)]);
}
function migChosenStu() {
  return MIG.mode.students === "none" ? []
    : migInSrc(() => (cur("students") || []).filter(s => MIG.pick[String(s.id)] && !migInTarget("students", s)));
}

/* المواصفات: «ترحيل مخصص: اختيار طلاب محددين — مثلاً نقل طلاب حلقة (أ)
   إلى حلقة (ب) لأن مستواهم تقدّم». وكان الترحيل ينقل أو يوقف ولا ينقل
   بين الحلقات، فيُرحَّل الطالب ثم يُنقل يدوياً واحداً واحداً. */
window.trmMigDest = function (id, circleId) {
  const v = String(circleId || "");
  if (v) MIG.dest[String(id)] = v; else delete MIG.dest[String(id)];
};

window.trmMigStaff = function (on) { MIG.staff = !!on; };

/* وجهةٌ واحدة لكلّ من حُدّد — أسرع من اختيارها لكلٍّ على حدة */
window.trmMigDestAll = function (circleId) {
  const v = String(circleId || "");
  Object.keys(MIG.pick).forEach(id => {
    if (!MIG.pick[id]) return;
    if (v) MIG.dest[id] = v; else delete MIG.dest[id];
  });
  trmMigrateRender();
};
/* الترحيل المخصّص: حلقةٌ كاملةٌ بضغطةٍ واحدة بدل انتقاء طلابها واحداً
   واحداً. المواصفات تنصّ على «اختيار حلقات معيّنة ونقلها بالكامل». */
window.trmMigCircle = function (circleId, on) {
  const cid = String(circleId || "");
  migInSrc(() => (cur("students") || []).forEach(s2 => {
    if (s2.status === "متوقف") return;
    if (String(s2.circleId || "") !== cid) return;
    MIG.pick[String(s2.id)] = !!on;
  }));
  trmMigrateRender();
};

window.trmMigAll = function (on) {
  migInSrc(() => (cur("students") || []).forEach(s => { if (s.status !== "متوقف" && !migInTarget("students", s)) MIG.pick[String(s.id)] = !!on; }));
  trmMigrateRender();
};

/* تنتقل الحلقةُ إن بقي فيها طالبٌ مُرحَّل، أو نُقل إليها أحد، أو كانت
   بلا طلاب. والتي لا يُرحَّل منها أحدٌ تبقى في الفترة القديمة (تجميد). */
function trmMigCircleMoves(c, studs) {
  const cid = String(c.id);
  const mine = studs.filter(x => String(x.circleId || "") === cid);
  if (!mine.length) return true;
  if (Object.keys(MIG.dest).some(k => MIG.pick[k] && String(MIG.dest[k]) === cid)) return true;
  return mine.some(x => MIG.pick[String(x.id)] &&
    (!MIG.dest[String(x.id)] || String(MIG.dest[String(x.id)]) === cid));
}

function trmMigrateRender() { return migInSrc(trmMigrateRenderIn); }
function trmMigrateRenderIn() {
  /* (٧١١) «من فترة»: أيُّ فترةٍ غيرِ المسودة · «إلى فترة»: النشطةُ وحدَها */
  const terms = (cur("terms") || []).filter(t => t && trmState(t) !== "draft");
  const toTerms = terms.filter(t => trmLive(t));
  /* (٧١٤) من رُحِّل إلى الوجهة سلفاً لا يُعرض ثانية */
  const allStuds = (cur("students") || []).filter(s => !migInTarget("students", s));
  const studs = allStuds.filter(s => s.status !== "متوقف");
  const picked = allStuds.filter(s => MIG.pick[String(s.id)]).length;
  const circles = (cur("circles") || []).filter(c =>
    !MIG.from || !c.termId || String(c.termId) === String(MIG.from));
  const movingC = circles.filter(c => trmMigCircleMoves(c, studs)).length;
  const step = MIG.step || 1;
  const nStu = migChosenStu().length;

  const opt = (sel) => terms.map(t =>
    `<option value="${esc(t.id)}"${String(sel) === String(t.id) ? " selected" : ""}>${esc(t.name)} · ${
      esc(TRM_STATE_AR[trmState(t)] || "")}</option>`).join("");
  const optTo = (sel) => toTerms.map(t =>
    `<option value="${esc(t.id)}"${String(sel) === String(t.id) ? " selected" : ""}>${esc(t.name)} · نشطة</option>`).join("");

  /* شريطُ الحلقات: كم مُختاراً من كلٍّ، وزرٌّ يقلب الحلقة كلَّها */
  const circleBar = circles.map(c => {
    const mine = studs.filter(x => String(x.circleId || "") === String(c.id));
    if (!mine.length) return "";
    const on = mine.filter(x => MIG.pick[String(x.id)]).length;
    return `<button class="chip${on === mine.length ? " day-on" : ""}" style="border:none"
      onclick="window.trmMigCircle('${jsAttr(c.id)}', ${on === mine.length ? "false" : "true"})">
      ${esc(c.name || "—")} · ${toArabicDigits(on)}/${toArabicDigits(mine.length)}</button>`;
  }).join("");

  const qS = (MIG.q && MIG.q.stu) || "";
  const rows = allStuds.map(s => {
    const _q = [s.name, s.circle, s.phone, s.idNo, s.level].map(x => String(x || "")).join(" ").toLowerCase();
    return `<tr data-q="${esc(_q)}"${qS && _q.indexOf(qS) === -1 ? ' style="display:none"' : ""}>
      <td class="pt-check"><label class="switch"><input type="checkbox"
        ${MIG.pick[String(s.id)] ? "checked" : ""}
        onchange="window.trmMigPick('${jsAttr(s.id)}',this.checked)">
        <span class="slider"></span></label></td>
      <td><strong>${esc(s.name || "—")}</strong>${s.status === "متوقف" ? ' <span class="chip">متوقف</span>' : ""}</td>
      <td class="muted">${esc(s.circle || "—")}</td>
      <td class="muted">${esc(s.level || "—")}</td>
    </tr>`; }).join("");

  const stepsBar = `<div class="mig-steps">${[["1", "المعلّمون والمشرفون"], ["2", "الطلاب"], ["3", "الخطة"]].map(o =>
    `<span class="mig-step${String(step) === o[0] ? " on" : ""}${o[0] === "3" && !nStu ? " off" : ""}">${toArabicDigits(o[0])} · ${o[1]}</span>`).join("")}</div>`;

  let body = "", foot = "";
  const back = n => `<button class="btn btn-ghost" onclick="window.trmMigStep(${n})">رجوع</button>`;
  const cancel = `<button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`;

  if (step === 1) {
    body = `<div class="form-grid">
       <div class="field"><label>من فترة</label>
         <select onchange="window.trmMigSet('from',this.value)">${opt(MIG.from)}</select></div>
       <div class="field"><label>إلى فترة</label>
         <select onchange="window.trmMigSet('to',this.value)">${optTo(MIG.to)}</select></div>
     </div>
     ${MIG.from === MIG.to ? noteCard("اختر فترتين مختلفتين.") :
       noteCard("اختر هل يُرحَّل المعلّمون والمشرفون إلى الفترة النشطة، أو تخطَّ الخطوة بـ«لا ترحيل». " +
         "وفي «تخصيص الاختيار» تظهر القائمةُ كلُّها مع البحث. الترحيلُ لا يحذف شيئاً من الفترة السابقة " +
         "ولا يغيّره: يبقى سجلُّ كلِّ شخصٍ فيها كما هو، ويُنشأ له سجلٌّ مستقلٌّ في الفترة النشطة.")}
     ${migCatBox("teachers", "المعلّمون", migTeachers(), MIG.pickT, "trmMigPickT", "trmMigAllT",
                 t => [t.name || "—", t.mosque || t.circle || "—", t.phone || ""])}
     ${migCatBox("sups", "المشرفون", migSups(), MIG.pickS, "trmMigPickS", "trmMigAllS",
                 u => [u.name || "—", migRoleAr(u.role), u.phone || ""])}
     ${migCatBox("circles", "الحلقات", migCircles(), MIG.pickC || {}, "trmMigPickC", "trmMigAllC",
                 c => [c.name || "—", c.teacher || "", c.mosque || ""])}`;
    foot = (MIG.from !== MIG.to ? `<button class="btn btn-primary" onclick="window.trmMigStep(2)">التالي: الطلاب</button>` : "") + cancel;
  } else if (step === 2) {
    body = `<div class="mig-cat">
       <div class="mig-cat-h"><strong>الطلاب</strong>
         <span class="muted">${toArabicDigits(nStu)} / ${toArabicDigits(allStuds.length)}</span></div>
       <div class="trm-kind">
         ${[["all", "ترحيل الجميع"], ["custom", "تخصيص الاختيار"], ["none", "لا ترحيل (تخطٍّ)"]].map(o =>
           `<label class="manu-same"><input type="radio" name="migStu" value="${o[0]}"
             ${MIG.mode.students === o[0] ? "checked" : ""}
             onchange="window.trmMigMode('students','${o[0]}')"><span>${o[1]}</span></label>`).join("")}
       </div>
     ${MIG.mode.students !== "custom" ? "" : `
       ${circleBar ? `<div class="muted" style="font-size:11.5px;margin:12px 0 6px">
         اضغط الحلقة لتحديد طلابها كلِّهم أو إلغائهم</div>
         <div class="amount-preview">${circleBar}</div>` : ""}
       <div style="display:flex;gap:8px;margin:10px 0;flex-wrap:wrap;align-items:center">
         <input type="search" class="mig-find" placeholder="بحث بالاسم أو الحلقة أو رقم الهوية…" value="${esc(qS)}"
           oninput="window.trmMigFind(this,'stu')">
         <button class="btn btn-ghost btn-sm" onclick="window.trmMigAll(true)">تحديد الكل</button>
         <button class="btn btn-ghost btn-sm" onclick="window.trmMigAll(false)">إلغاء الكل</button>
         <select class="mig-dest" onchange="window.trmMigDestAll(this.value)"
           style="margin-inline-start:auto">
           <option value="">نقل المحدَّدين إلى…</option>
           ${(function () {
             /* (٧١١) الوجهة: حلقاتُ الفترة النشطة القائمة، ثمّ حلقاتُ المصدر المختارةُ للترحيل */
             const tg = migTargetCircles();
             const tgIds = {}; tg.forEach(c => { tgIds[String(c.id)] = 1; });
             const src = migChosenC().filter(c => !tgIds[String(c.id)]);
             return (tg.length ? `<optgroup label="حلقات «${esc((trmById(MIG.to) || {}).name || "")}»">${
                 tg.map(c => `<option value="${esc(c.id)}">${esc(c.name || "—")}</option>`).join("")}</optgroup>` : "") +
               (src.length ? `<optgroup label="حلقاتٌ تُرحَّل معهم">${
                 src.map(c => `<option value="${esc(c.id)}">${esc(c.name || "—")}</option>`).join("")}</optgroup>` : "");
           })()}
         </select>
       </div>
       <div class="pt-wrap" style="max-height:320px;overflow:auto" data-migbox="stu">
         <table class="ptable"><thead><tr><th></th><th>الطالب</th><th>الحلقة</th><th>المستوى</th></tr></thead>
         <tbody>${rows || '<tr><td colspan="4" class="muted" style="text-align:center;padding:20px">لا طلاب</td></tr>'}</tbody>
         </table></div>`}
     </div>`;
    foot = (nStu ? `<button class="btn btn-primary" onclick="window.trmMigStep(3)">التالي: الخطة</button>`
                 : `<button class="btn btn-primary" onclick="window.trmMigSummary()">مراجعة ثمّ تنفيذ</button>`) + back(1) + cancel;
  } else {
    body = `${noteCard(`سيُرحَّل <strong>${toArabicDigits(nStu)}</strong> طالباً. هل ينتقلون بخططهم؟`)}
     <div class="trm-kind mig-plan">
       <label class="manu-same"><input type="radio" name="migPlan" ${MIG.withPlan ? "checked" : ""}
         onchange="window.trmMigPlan(true)"><span><strong>بخطّته</strong> — يواصل من حيث وقف: برنامجُه ومستواه وموضعُ حفظه ومراجعته</span></label>
       <label class="manu-same"><input type="radio" name="migPlan" ${!MIG.withPlan ? "checked" : ""}
         onchange="window.trmMigPlan(false)"><span><strong>بدون خطة</strong> — يبدأ الفترةَ بلا خطة حتى تُسنَد له خطةٌ جديدة
         (خطتُه القديمة تبقى في سجلّه ولا تُحذف)</span></label>
     </div>`;
    foot = `<button class="btn btn-primary" onclick="window.trmMigSummary()">مراجعة ثمّ تنفيذ</button>` + back(2) + cancel;
  }

  openModal("ترحيل إلى فترة جديدة", (trmById(MIG.from) || {}).name ? ((trmById(MIG.from) || {}).name + " ← " + ((trmById(MIG.to) || {}).name || "")) : "",
    stepsBar + body, foot);
}

/* =========================================================================
   صندوقُ فئةٍ واحدة: قرارُها وقائمتُها
   -------------------------------------------------------------------------
   ثلاثةُ أزرارٍ لا مفتاحٌ واحد، وقائمةٌ تُعرض عند «تخصيص» وحدَها — وفيها
   ما يُميّز بين المتشابهين في الاسم: مسجدُه أو حلقتُه أو دورُه وجوّالُه.
   ========================================================================= */
function migCatBox(cat, title, list, picks, pickFn, allFn, cells) {
  const on = list.filter(x => picks[String(x.id)]).length;
  const mode = MIG.mode[cat];
  return `<div class="mig-cat">
    <div class="mig-cat-h"><strong>${esc(title)}</strong>
      <span class="muted">${toArabicDigits(mode === "none" ? 0 : on)} /
        ${toArabicDigits(list.length)}</span></div>
    <div class="trm-kind">
      ${[["all", "ترحيل الجميع"], ["custom", "تخصيص الاختيار"], ["none", "لا ترحيل"]].map(o =>
        `<label class="manu-same"><input type="radio" name="mig_${cat}" value="${o[0]}"
          ${mode === o[0] ? "checked" : ""}
          onchange="window.trmMigMode('${cat}','${o[0]}')"><span>${o[1]}</span></label>`).join("")}
    </div>
    ${mode !== "custom" ? "" : `
      <div style="display:flex;gap:8px;margin:8px 0;flex-wrap:wrap;align-items:center">
        <input type="search" class="mig-find" placeholder="بحث بالاسم أو الجوال…" value="${esc((MIG.q && MIG.q[cat]) || "")}"
          oninput="window.trmMigFind(this,'${cat}')">
        <button class="btn btn-ghost btn-sm" onclick="window.${allFn}(true)">تحديد الكل</button>
        <button class="btn btn-ghost btn-sm" onclick="window.${allFn}(false)">إلغاء الكل</button>
      </div>
      <div class="pt-wrap" style="max-height:260px;overflow:auto" data-migbox="${cat}">
        <table class="ptable"><tbody>${list.length ? list.map(x => {
          const c = cells(x);
          const _q = String(c.join(" ")).toLowerCase();
          const _hid = MIG.q && MIG.q[cat] && _q.indexOf(MIG.q[cat]) === -1;
          return `<tr data-q="${esc(_q)}"${_hid ? ' style="display:none"' : ""}>
            <td class="pt-check"><label class="switch"><input type="checkbox"
              ${picks[String(x.id)] ? "checked" : ""}
              onchange="window.${pickFn}('${jsAttr(x.id)}',this.checked)">
              <span class="slider"></span></label></td>
            <td><strong>${esc(c[0])}</strong>${x.active === false ? ' <span class="chip">غير نشط</span>' : ""}</td>
            <td class="muted">${esc(c[1])}</td>
            <td class="muted" dir="ltr">${esc(c[2] || "")}</td></tr>`;
        }).join("") : '<tr><td class="muted" style="text-align:center;padding:16px">لا أحد</td></tr>'}
        </tbody></table></div>`}
  </div>`;
}

/* =========================================================================
   مُلخَّصٌ قبل التنفيذ ثمّ تأكيدٌ نهائيّ
   -------------------------------------------------------------------------
   «اعرض ملخّصاً قبل التنفيذ يوضّح عدد المعلّمين والمشرفين والطلاب
   المحدَّدين، واطلب تأكيداً نهائياً». وكان الزرُّ ينفّذ من أوّل ضغطة.
   ========================================================================= */
window.trmMigSummary = function () {
  if (MIG.from === MIG.to) return;
  const T = migChosenT(), S = migChosenS(), U = migChosenStu();
  const fromT = trmById(MIG.from), toT = trmById(MIG.to);
  const n = x => toArabicDigits(x);
  const sig = migSignature();
  const done = migAlreadyDone(sig);

  openModal("مراجعة الترحيل", (fromT ? fromT.name : "") + " ← " + (toT ? toT.name : ""),
    noteCard(`<p>سيُرحَّل:</p>
      <ul style="margin:6px 18px 0">
        <li><strong>${n(T.length)}</strong> معلّماً — ${migModeAr(MIG.mode.teachers)}</li>
        <li><strong>${n(S.length)}</strong> مشرفاً — ${migModeAr(MIG.mode.sups)}</li>
        <li><strong>${n(migChosenC().length)}</strong> حلقة — ${migModeAr(MIG.mode.circles || "custom")}</li>
        <li><strong>${n(U.length)}</strong> طالباً — ${migModeAr(MIG.mode.students)}${
          U.length ? " · " + (MIG.withPlan === false ? "<strong>بدون خطة</strong>" : "<strong>بخططهم</strong>") : ""}${
          U.filter(x => x.status === "متوقف").length ? " (منهم " + n(U.filter(x => x.status === "متوقف").length) + " متوقّفٌ يعود نشطاً)" : ""}</li>
      </ul>
      ${(function () {
        /* (٧١١) طالبٌ حلقتُه لا تُرحَّل ولم تُحدَّد له حلقةٌ في الوجهة: يُنبَّه عليه قبل التنفيذ */
        const cc = {}; migChosenC().forEach(c => { cc[String(c.id)] = 1; });
        const tg = {}; migTargetCircles().forEach(c => { tg[String(c.id)] = 1; });
        const lost = U.filter(x => !MIG.dest[String(x.id)] && x.circleId && !cc[String(x.circleId)] && !tg[String(x.circleId)]).length;
        return lost ? `<p style="margin-top:8px" class="warn-text">⚠ ${n(lost)} طالباً حلقاتُهم لا تُرحَّل ولم تُحدَّد لهم حلقةٌ في الفترة النشطة —
          يُرحَّلون بلا حلقةٍ ظاهرةٍ فيها حتى تنقلهم. ارجع إلى «الطلاب» واختر «نقل المحدَّدين إلى…» إن شئت.</p>` : "";
      })()}
      <p style="margin-top:8px">ولا يُمَسُّ من لم يُحدَّد: يبقى في فترته بارتباطاته كما هي.
        ولا تتغيّر صلاحياتُ أحدٍ بسبب الترحيل.</p>
      <p style="margin-top:8px">وسجلّاتُ الفترة المصدر تبقى فيها: الحضورُ والتسميعُ
        موسومان بفترتهما، فلا تُنسخ ولا تظهر مرّتين.</p>
      ${done ? `<p style="margin-top:8px"><strong>نُفِّذ هذا الترحيلُ بعينه من قبل</strong>
        — إعادتُه تكرارٌ، وقد مُنعت.</p>` : ""}`),
    (done ? "" : `<button class="btn btn-primary" onclick="window.trmMigrateDo()">تأكيد التنفيذ</button>`) +
    `<button class="btn btn-ghost" onclick="window.trmMigrateRenderBack()">رجوع</button>`);
};
window.trmMigrateRenderBack = function () { trmMigrateRender(); };

function migModeAr(m) {
  return m === "all" ? "الجميع" : m === "none" ? "لا ترحيل" : "اختيارٌ مخصّص";
}

/* =========================================================================
   بصمةُ الترحيل — فلا يتكرّر بإعادة الضغط ولا بتحديث الصفحة
   -------------------------------------------------------------------------
   «امنع الترحيل المكرّر، خصوصاً عند إعادة المحاولة أو تحديث الصفحة»:
   تُحسب بصمةٌ من المصدر والوجهة ومن اختير، وتُحفظ في سجلّ الفترة الوجهة
   (migLog). فإعادةُ الطلب نفسِه تُردّ، واختيارٌ مختلفٌ يمضي.
   ========================================================================= */
function migSignature() {
  const ids = (a) => a.map(x => String(x.id)).sort().join(",");
  return [String(MIG.from), String(MIG.to),
          "t:" + ids(migChosenT()), "s:" + ids(migChosenS()),
          "u:" + ids(migChosenStu()), "c:" + ids(migChosenC())].join("|");
}
function migAlreadyDone(sig) {
  const t = trmById(MIG.to);
  const log = (t && Array.isArray(t.migLog)) ? t.migLog : [];
  return log.some(x => x && String(x.sig) === String(sig));
}

window.trmMigrateDo = function () {
  /* يُنفَّذ في سياق المصدر، ثمّ يُرسم في سياق فترة العمل الجديدة (٤٥٣) */
  const r = migInSrc(trmMigrateDoIn);
  if (CUR_MEMO) CUR_MEMO = {};
  mount();
  return r;
};
function trmMigrateDoIn() {
  /* (٦٠٥) كلُّ كتابةٍ في الترحيل تُجمع نتيجتُها: لا يُعلن «رُحّل» إلا إن قبل الخادمُ
     كلَّ ما كُتب، وإلا قيل عددُ المرفوض صراحةً (لا يُعاد ما قُبل تلقائياً — يُراجَع) */
  const _migRes = [];
  /* (٧١١) الترحيلُ إجراءٌ صريحٌ مؤكَّد: نقلُ الحلقة والمسجد فيه لا يردّه حارسُ الارتباط */
  /* (٧١٤) كلُّ كتابةٍ تُوسم بمجموعتها: إن ردّها الخادمُ عُرف أيُّها في رسالة التراجع */
  const _migSet = (coll, obj) => { const p = Promise.resolve(window.linkChange(() => persistSet(coll, obj)));
    _migRes.push(p.then(ok => ok === false ? coll : true)); return p; };
  /* =======================================================================
     (٧١١) «يجب أن تكون عمليةُ الترحيل آمنةً بحيث لا ينتج عنها نقلٌ جزئيٌّ غيرُ
     مكتملٍ عند حدوث خطأ»: تُحفظ صورةُ كلِّ سجلٍّ قبل أن يُمسّ (_keep)، ويُسجَّل
     كلُّ سجلٍّ يُنشأ (_made). فإن ردّ الخادمُ شيئاً عاد كلُّ ما كُتب كما كان،
     وحُذف ما أُنشئ — فإمّا الترحيلُ كلُّه وإمّا لا شيء.
     ======================================================================= */
  const _pre = [], _made = [];
  const _keep = (coll, obj) => {
    if (obj && !_pre.some(x => x.obj === obj)) _pre.push({ coll, obj, snap: JSON.parse(JSON.stringify(obj)) });
  };
  const _new = (coll, obj) => { _made.push({ coll, obj }); };
  if (MIG.from === MIG.to) return;
  if (!trmCanManage()) { showToast("الترحيلُ لمدير النظام ومدير المنشأة", "warn"); return; }
  /* (٧١١) الوجهةُ نشطةٌ — يُفحص هنا كذلك لا في القائمة وحدَها */
  if (!trmLive(trmById(MIG.to) || {})) { showToast("الترحيلُ إلى فترةٍ نشطةٍ وحدَها", "warn"); return; }
  /* ضغطتان متتاليتان لا تُنفِّذان مرّتين */
  if (MIG.run) return;
  const _sig = migSignature();
  if (migAlreadyDone(_sig)) {
    showToast("نُفِّذ هذا الترحيلُ من قبل — لا يُكرَّر", "warn");
    closeModal(); return;
  }
  MIG.run = true;

  /* الترحيل يكتب في فترة العمل: لو بقيت فترةٌ مؤرشفة معروضةً رُدّت كتاباته */
  window.trmViewSet("", true);

  let movedC = 0, kept = 0, stopped = 0, frozenC = 0, dupN = 0;
  const _src = trmById(MIG.from);
  const _srcC = {};
  migCircles().forEach(c => { _srcC[String(c.id)] = 1; });
  /* لقطةُ المصدر قبل أن يُمسّ أحدٌ منه: إن لم تكن له لقطةٌ بعدُ فسجلُّه الحيُّ هو حالُه فيه */
  /* (٧١٤) لقطةُ المصدر سجلٌّ مساعد: إن تعذّرت لا يُلغى الترحيلُ بسببها — كانت تدخل في قرار
     التراجع فيُلغى الترحيلُ كلُّه بعد ثوانٍ من ظهوره ناجحاً، فيختفي من رُحِّل */
  const _snapRes = [];
  const _snapSrc = (coll, rec) => { const p = enrollSnap(MIG.from, coll, rec, true); if (p) _snapRes.push(p); };
  const uniq = a => a.filter((x, i) => x && a.indexOf(x) === i);

  /* الحلقات: تنتقل التي يستمرّ فيها أحد، وتبقى غيرُها في الفترة القديمة */
  const activeStuds = (DB.students || []).filter(s2 => s2 && s2.status !== "متوقف");
  (DB.circles || []).forEach(c => {
    /* (٧١٣) حلقاتُ المصدر كما يعرضها المعالج (migCircles) — الموسومةُ به وحلقاتُ طلابه */
    if (!_srcC[String(c.id)]) return;
    /* (٧١١) الحلقةُ تنتقل باختيارها، أو إن نُقل إليها مرحَّلٌ بعينه */
    const moves = (MIG.mode.circles !== "none" && !!(MIG.pickC && MIG.pickC[String(c.id)])) ||
      Object.keys(MIG.dest).some(k => MIG.pick[k] && String(MIG.dest[k]) === String(c.id));
    /* والحلقةُ التي لا ينتقل منها أحدٌ تبقى في فترتها كما هي — لا تُمسّ */
    if (!moves) { frozenC++; return; }
    _snapSrc("circles", c);
    _keep("circles", c);
    c.termIds = uniq((Array.isArray(c.termIds) ? c.termIds : []).map(String)
      .concat([String(MIG.from), String(MIG.to)]));
    c.termId = MIG.to; movedC++;
    _migSet("circles", c);
  });

  /* الطلاب: المُختارون يستمرّون، وغيرهم يُعلَّمون غير نشطين ولا يُحذفون.
     ومن حُدّدت له وجهةٌ يُنقل إليها في الترحيل نفسه — نصّت المواصفات:
     «نقل طلاب حلقة (أ) إلى حلقة (ب) لأن مستواهم تقدّم». */
  let moved = 0, plansN = 0;

  let reAct = 0;
  (DB.students || []).forEach(s => {
    /* (٧١١) «الترحيلُ لا يعني حذفَ البيانات من الفترة السابقة … ولا تؤثّر التعديلاتُ التي
       تحدث في سجلّ الفصل الثاني على سجلّ الفصل الأوّل»: من لم يُختر لا يُمسّ بحال —
       كان يُعلَّم «متوقّفاً» فيتغيّر سجلُّه في فترته. والفترةُ الجديدة خاليةٌ إلّا ممّن رُحِّل */
    if (!MIG.pick[String(s.id)]) return;
    /* «التحقّق من عدم تكرار ترحيل الشخص نفسه إلى الفترة نفسها» */
    if ((Array.isArray(s.termIds) ? s.termIds : []).map(String).indexOf(String(MIG.to)) > -1 ||
        String(s.termId || "") === String(MIG.to)) { dupN++; return; }
    _snapSrc("students", s);
    _keep("students", s);
    /* (٧١١) الشاراتُ الممنوحةُ يدوياً من بيانات فترتها — تبقى في لقطة المصدر ولا تنتقل */
    if (s.badgeAwards && Object.keys(s.badgeAwards).length) delete s.badgeAwards;
    /* (٧٠٣) المتوقّفُ المختارُ بعينه يعود نشطاً في الفترة الجديدة — وحالُه في المصدر في لقطته */
    if (s.status === "متوقف") {
      if (MIG.mode.students !== "custom") return;
      s.status = "نشط"; delete s.stoppedAt; delete s.stoppedReason; reAct++;
    }

    /* عضويةُ الطالب في الفترات: المُرحَّل في الاثنتين، وغيرُه في القديمة وحدها */
    const tids = (Array.isArray(s.termIds) ? s.termIds : []).map(String);

    kept++;
    s.termIds = uniq(tids.concat([String(MIG.from), String(MIG.to)]));
    s.termId = String(MIG.to);

    /* =================================================================
       الخطةُ تُرحَّل ومعها موضعُ التسميع
       -----------------------------------------------------------------
       الخطةُ كانت تبقى موسومةً بالفترة المنتهية، والأسوأ أن المولّد يقرأ
       «آخر ما سُمّع» من واجبات الفترة النشطة وحدها (asgTermList) — وقد
       طُويت واجباتُ الفترة السابقة، فلا يجد سابقةً فيرجع إلى بداية
       الخطة: يستأنف الطالبُ دورتَه الجديدة من أوّل مقرَّره وقد بلغ
       نصفه. يُلتقط هنا آخرُ موضعٍ لكلّ ركنٍ ويُثبَّت في الخطة.
       ================================================================= */
    /* (٧١١) خطةُ المصدر: planOfStudent يقرأ الفترةَ المعروضة — وهي المصدرُ داخل migInSrc */
    const _srcPlan = (planOfStudent(s));
    const _srcRaw = _srcPlan ? (DB.plans || []).find(x => x && String(x.id) === String(_srcPlan.id)) : null;
    if (MIG.withPlan === false) {
      /* (٧١١) «بدون خطة»: «لا تنتقل خطتُه السابقة … ويبدأ الطالبُ وفق الخطة الجديدة المحدّدة له».
         كانت القديمةُ تُعلَّم «مُستبدَلة» فتختفي من فترتها كذلك — والآن لا تُمسّ: تبقى في
         المصدر كما هي، والفترةُ الجديدة لا تقرأ إلّا ما وُسم بها.
         (٧١٥) وإعداداتُ الخطة في ملفّه (البرنامج · المستوى · أقسامُ الحفظ والمراجعة) تُرفع في
         الفترة الجديدة: كانت تبقى فتُعرض في تفاصيله خطةٌ لم تُرحَّل، فلا يبدأ له المشرفُ خطةً
         جديدة. وهي محفوظةٌ في لقطة المصدر (_snapSrc أعلاه) — تعود إن أُعيد تفعيلُه */
      ["plan", "program", "programId", "level", "levelId", "sardEndSurah", "sardEndAyah", "sardFinishedAt"]
        .forEach(k => { if (Object.prototype.hasOwnProperty.call(s, k)) delete s[k]; });
    } else if (_srcRaw) {
      /* «بخطّته»: نسخةٌ في الفترة الجديدة بآخر مواضعه — والقديمةُ تبقى في فترتها كما هي */
      const myPlan = JSON.parse(JSON.stringify(_srcRaw));
      myPlan.id = "pl" + Date.now() + "-" + String(s.id) + "-" + Math.random().toString(36).slice(2, 5);
      myPlan.termId = String(MIG.to);
      myPlan.termIds = [String(MIG.to)];
      myPlan.copiedFrom = String(_srcRaw.id);
      myPlan.copiedAt = Date.now();
      delete myPlan._o;

      const dirP = dirOf(myPlan.direction);
      const mine = (cur("assignments") || []).filter(x =>
        String(x.studentId) === String(s.id) && x.status === "done" && x.toS);

      const lastOf = k => mine
        .filter(x => String(x.kind).replace("_makeup", "") === k)
        .sort((x, y) => String(y.date).localeCompare(String(x.date)))[0];

      const h = lastOf("hifz");
      if (h) {
        const nx = stepFrom(h.toS, h.toA, dirP);
        myPlan.hifzFromS = nx.s; myPlan.hifzFromA = nx.a;
      }

      /* رصيدُ المستوى يُلتقط الآن: الفترةُ النشطة ما تزال القديمة */
      try {
        const pg = levelProgress(myPlan);
        if (pg && pg.done > 0) {
          myPlan.levelDoneCarry = { levelId: String(myPlan.levelId || ""), qty: pg.done };
        }
      } catch (e) { softFail("trmMigrateDoIn", e); }

      const carry = {};
      [...new Set(mine.map(x => String(x.kind).replace("_makeup", "")))]
        .filter(k => k !== "hifz")
        .forEach(k => {
          const l = lastOf(k);
          if (!l || typeof stepFrom !== "function") return;
          const nx = stepFrom(l.toS, l.toA, dirP);
          carry[k] = { s: nx.s, a: nx.a };
        });
      if (Object.keys(carry).length) myPlan.carryPos = carry;

      if (!Array.isArray(DB.plans)) DB.plans = [];
      DB.plans.push(myPlan);
      _new("plans", myPlan);
      _migSet("plans", myPlan);
      plansN++;
    }

    const destId = MIG.dest[String(s.id)];
    /* (٧١١) الوجهةُ قد تكون حلقةً في الفترة النشطة — لا تمرّ بقراءة المصدر */
    const c = destId && String(destId) !== String(s.circleId)
      ? (DB.circles || []).find(x => x && String(x.id) === String(destId)) : null;
    if (!c) { _migSet("students", s); return; }

    const from = s.circle || "";
    s.circleId = String(c.id);
    s.circle = c.name || "";
    stuTeacherFromCircle(s, c);   /* (٧٥٠) */
    if (c.mosqueId) { s.mosqueId = c.mosqueId; s.mosque = c.mosque || s.mosque; }
    _migSet("students", s);
    moved++;

    /* النقل يُوثَّق في سجلّ الطالب: من أين إلى أين ولماذا */
    try {
      const log = {
        id: "mv" + Date.now() + "-" + moved,
        studentId: String(s.id), student: s.name || "",
        from, to: c.name || "", reason: "ترحيل الدورة",
        by: meUser().name || "", ts: Date.now(),
        date: todayISO(), termId: MIG.to
      };
      if (!Array.isArray(DB.moveLog)) DB.moveLog = [];
      DB.moveLog.push(log);
      _new("moveLog", log);
      _migSet("moveLog", log);
    } catch (e) { softFail("trmMigrateDoIn", e); }
  });

  /* المعلّمون: «الموظفون غالباً مستمرون» — يُنقلون بحلقاتهم وصلاحياتهم،
     والمحدَّدون منهم وحدَهم. ومن لم يُحدَّد لا يُمَسُّ له ارتباطٌ ولا حالة. */
  let staffN = 0;
  const _chosenT = {};
  migChosenT().forEach(t => { _chosenT[String(t.id)] = 1; });
  (DB.teachers || []).forEach(t => {
    if (!t || !_chosenT[String(t.id)]) return;
    if ((Array.isArray(t.termIds) ? t.termIds : []).map(String).indexOf(String(MIG.to)) > -1) { dupN++; return; }
    _snapSrc("teachers", t);
    _keep("teachers", t);
    t.termIds = uniq((Array.isArray(t.termIds) ? t.termIds : []).map(String)
      .concat([String(MIG.from), String(MIG.to)]));
    t.termId = MIG.to;
    _migSet("teachers", t);
    staffN++;
    /* نطاقه يُزامَن ليبقى حصره صحيحاً في الدورة الجديدة */
    try { if (typeof syncTeacherScope === "function") syncTeacherScope(t.id); } catch (e) { softFail("trmMigrateDoIn", e); }
  });

  /* =======================================================================
     المشرفون: عضويّةٌ في الفترة، لا مساسَ بحسابٍ ولا بصلاحية
     -----------------------------------------------------------------------
     «حافظ على صلاحيات المشرفين وعلاقاتهم بالنطاق الصحيح، ولا تمنح
     صلاحياتٍ إضافيةً بسبب الترحيل». فلا يُكتب في مستند الحساب شيء: تُحفظ
     عضويّتُهم في سجلّ الفترة نفسِه (supIds)، فتُعرض قائمةُ مشرفي الفترة
     منه. والحسابُ ودورُه ونطاقُه على حالهما بحرفهما.
     ======================================================================= */
  let supsN = 0;
  const _sups = migChosenS().map(u => String(u.id));
  if (_sups.length) {
    const tt = (DB.terms || []).find(x => String(x.id) === String(MIG.to));
    if (tt) {
      _keep("terms", tt);
      tt.supIds = uniq((Array.isArray(tt.supIds) ? tt.supIds : []).map(String).concat(_sups));
      supsN = _sups.length;
    }
  }

  /* (٧١١) كانت واجباتُ المصدر المعلّقةُ «تُطوى» هنا فتتغيّر حالاتُها في فترتها. والمصدرُ الآن
     موقوفٌ أو مؤرشف لا يُكتب فيه، و«الترحيلُ لا يعني حذفَ البيانات من الفترة السابقة» —
     فتبقى كما هي، ولا يُطالَب بها في الفترة النشطة لأنّها ليست من فترتها */
  const closedA = 0;

  /* (٧١١) حالتا الفترتين لا يغيّرهما الترحيل: الوجهةُ نشطةٌ سلفاً، والمصدرُ على حاله
     (موقوفاً أو مؤرشفاً). وتُحفظ بصمةُ الترحيل في الوجهة فلا يُعاد بعينه */
  {
    const t = (DB.terms || []).find(x => String(x.id) === String(MIG.to));
    if (t) {
      _keep("terms", t);
      const u0 = (typeof STATE !== "undefined" && STATE.user) || {};
      t.migLog = (Array.isArray(t.migLog) ? t.migLog : []).concat([{
        sig: _sig, ts: Date.now(), by: u0.name || u0.email || "—",
        from: String(MIG.from),
        n: { t: staffN, s: supsN, u: kept }
      }]).slice(-20);
      _migSet("terms", t);
    }
  }

  MIG.run = false;
  Promise.all(_snapRes).then(rs => {
    const n = rs.filter(x => x === false).length;
    if (n) { console.warn("termEnroll: رُدّت " + n + " لقطة"); showToast("تمّ الترحيل، وتعذّر حفظُ " + toArabicDigits(n) + " من سجلّات الفترة السابقة المساعدة", "warn"); }
  });
  return Promise.all(_migRes).then(rs => {
  const _badColls = rs.filter(x => typeof x === "string");
  const _bad = _badColls.length;
  if (_bad) {
    /* (٧١١) التراجعُ: يعود كلُّ ما كُتب كما كان، ويُحذف ما أُنشئ — فلا نقلَ جزئيّ */
    _pre.forEach(x => {
      Object.keys(x.obj).forEach(k => { if (!Object.prototype.hasOwnProperty.call(x.snap, k)) delete x.obj[k]; });
      Object.assign(x.obj, x.snap);
      window.linkChange(() => persistSet(x.coll, x.obj));
    });
    _made.forEach(x => {
      const arr = DB[x.coll] || [];
      const i = arr.indexOf(x.obj); if (i > -1) arr.splice(i, 1);
      try { persistDelete(x.coll, x.obj.id); } catch (e) { softFail("trmMigrateDoIn", e); }
    });
    if (CUR_MEMO) CUR_MEMO = {};
    const _ar = { students: "الطلاب", teachers: "المعلّمين", circles: "الحلقات", plans: "الخطط", terms: "الفترة", moveLog: "سجلّ النقل" };
    const _which = [...new Set(_badColls)].map(c => _ar[c] || c).join("، ");
    console.warn("trmMigrate rollback:", _badColls);
    mount();
    /* (٧١٤) نافذةٌ لا تنبيهٌ عابر: كان الترحيلُ يظهر ناجحاً ثمّ يُلغى بعد ثوانٍ برسالةٍ تختفي،
       فيبدو أنّ من رُحِّلوا «أُلغوا» حين يُضاف غيرُهم */
    openModal("لم يكتمل الترحيل", "",
      noteCard(`<p>رفض الخادمُ حفظَ <strong>${toArabicDigits(_bad)}</strong> من ${toArabicDigits(rs.length)} سجلّاً
        (<strong>${esc(_which)}</strong>)، فأُلغي الترحيلُ كلُّه وعادت البياناتُ كما كانت — لا نقلَ جزئيّ.</p>
        <p style="margin-top:8px">لم يُرحَّل أحدٌ في هذه المرّة. صوّر هذه الرسالة إن تكرّرت.</p>`),
      `<button class="btn btn-primary" data-action="close-modal">حسناً</button>`);
    return false;
  }
  /* (٧١١) الترحيلُ في سجلّ العمليات: من نفّذه ومتى ومن أين إلى أين وكم */
  try {
    trmAuditOp("ترحيل", (DB.terms || []).find(x => String(x.id) === String(MIG.to)),
      "من «" + ((_src || {}).name || "") + "»: " + kept + " طالباً · " + staffN + " معلّماً · " + supsN + " مشرفاً · " +
      plansN + " خطة" + (dupN ? " · " + dupN + " مكرَّر لم يُرحَّل" : ""));
  } catch (e) { console.warn("trmAuditOp:", e); }
  closeModal();
  showToast(`رُحّل ${toArabicDigits(kept)} طالباً و${toArabicDigits(movedC)} حلقة` +
            (supsN ? ` · ${toArabicDigits(supsN)} مشرفاً` : "") +
            (plansN ? ` · رُحّلت ${toArabicDigits(plansN)} خطة بمواضعها` : "") +
            (moved ? ` · نُقل ${toArabicDigits(moved)} بين الحلقات` : "") +
            (staffN ? ` · ${toArabicDigits(staffN)} معلّماً` : "") +
            (stopped ? ` · أُوقف ${toArabicDigits(stopped)}` : "") +
            (frozenC ? ` · بقيت ${toArabicDigits(frozenC)} حلقة في الفترة القديمة` : "") +
            (closedA ? ` · طُويت ${toArabicDigits(closedA)} واجباً معلَّقاً` : "") +
            (dupN ? ` · ${toArabicDigits(dupN)} في الفترة سلفاً فلم يُكرَّر` : ""), "success");
  return true;
  });
}

/* لوحة الفترة النشطة — تُلحق بشاشة الفترات */
function trmActivePanel() {
  const act = activeTerm();
  const terms = cur("terms") || [];
  if (!terms.length) return "";

  const stats = act ? {
    att: (curAll("attendance") || []).filter(r => !r.staffId && inTerm(r, act.id)).length,
    rec: (curAll("recitations") || []).filter(r => inTerm(r, act.id)).length
  } : null;

  return `<div class="card" style="margin-top:18px">
    <div class="fac-toolbar">
      <div><strong style="font-size:15px">الفترة النشطة</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          يُوسَم بها كل حضور وتسميع جديد، وتُفرَز بها التقارير</div></div>
      <button class="btn btn-ghost btn-sm" onclick="window.trmMigrate()"
        style="margin-inline-start:auto">معالج الترحيل</button>
      ${(trmCanManage() && trmNoSnapTerms().length) ? `<button class="btn btn-ghost btn-sm"
        onclick="window.trmPinOld()" title="حفظُ حال طلاب الفترات السابقة كما هو اليوم">${ic("lock", 14)} تثبيت سجلّ الفترات السابقة · ${
        toArabicDigits(trmNoSnapTerms().length)}</button>` : ""}
    </div>

    ${act
      ? `<div style="padding:0 16px 16px">
          <div class="trm-active">
            <div><strong style="font-size:16px">${esc(act.name)}</strong>
              <div class="muted" style="font-size:12px" dir="ltr">${esc(act.from)} → ${esc(act.to)}</div></div>
            <div class="trm-nums">
              <span>${toArabicDigits(stats.att)} سجل حضور</span>
              <span>${toArabicDigits(stats.rec)} جلسة تسميع</span>
            </div>
          </div>
        </div>`
      : `<div style="padding:0 16px 16px">${noteCard(
          `لا فترةَ نشطة. لا تُضاف بياناتٌ دراسيةٌ جديدة حتى تُفعَّل فترة —
           فعّل فترةً من جدول الفترات أعلاه.`)}</div>`}

    ${/* =====================================================================
          «شيل دا» — جدولُ الفترات في هذه اللوحة
          ---------------------------------------------------------------------
          كان في الصفحة جدولان للفترات: هذا وجدولُ «الفترات الدراسية» أعلاه.
          فرُفع هذا بطلبٍ صريح، **ولم تُحذف ميزةٌ واحدة**: أزرارُ العرض
          والتفعيل والإيقاف والاستئناف والأرشفة والحذف، وشارةُ «معروضة»،
          وبيانُ التزامن — كلُّها نُقلت إلى الجدول الأعلى في setPanelTerms.
          وتبقى هنا بطاقةُ الفترة النشطة وزرُّ معالج الترحيل.
          ===================================================================== */ ""}
  </div>`;
}

/* =========================================================================
   أزرارُ الفترة — كانت في جدول لوحة «الفترة النشطة» قبل أن يُرفع
   ------------------------------------------------------------------------- */
function trmRowActions(t) {
  const st = trmState(t);
  const live = st === "active";
  const viewing = String(viewTermId()) === String(t.id);
  const can = trmOwn(t) && trmCanManage();
  return `${viewing ? "" : `<button class="btn btn-ghost btn-sm" onclick="window.trmViewSet('${jsAttr(t.id)}')">عرض</button>`}
    ${(!live && st !== "paused" && can) ? `<button class="btn btn-ghost btn-sm" onclick="window.trmActivate('${jsAttr(t.id)}')">${st === "archived" ? "إعادة تفعيل" : "تفعيل"}</button>` : ""}
    ${(live && can) ? `<button class="btn btn-ghost btn-sm" onclick="window.trmPause('${jsAttr(t.id)}',true)">إيقاف مؤقّت</button>` : ""}
    ${(st === "paused" && can) ? `<button class="btn btn-ghost btn-sm" onclick="window.trmPause('${jsAttr(t.id)}',false)">استئناف</button>` : ""}
    ${(st !== "archived" && can) ? `<button class="btn btn-ghost btn-sm" onclick="window.trmEnd('${jsAttr(t.id)}')">أرشفة</button>` : ""}`;
}

/* =========================================================================
   الأرشيف — أرشفةُ فترةٍ محدَّدة دون حذف
   -------------------------------------------------------------------------
   كانت الأرشفةُ تقع ضمناً: تفعيلُ فترةٍ جديدة يؤرشف سابقتها، ولا سبيل إلى
   أرشفة مدىً تختاره أنت ولا إلى تصفّح ما أُرشف. وهذا يبني على النظام
   القائم ولا يوازيه:

     • لا مجموعةَ جديدة — السجلّ يُوسَم في مكانه بـ archived و archivedTermId
       و archivedFrom/To و archivedAt. فلا نسخةَ ثانية تتعارض مع الأولى،
       ولا يُحذف طالبٌ ولا معلّم، ولا تنقطع صلتُه بخططه وواجباته وتسميعه.
     • الفترةُ تُختار من terms القائمة، أو يُكتب مدىً حرٌّ بتاريخين.
     • الرجوعُ ممكن: فكُّ الأرشفة يمحو الوسم ويعيد السجلَّ إلى قوائمه.

   موضعُها: قسمٌ داخل «الفترات الدراسية» في الإعدادات — لا زرَّ جديد في
   القائمة الجانبية ولا في الشريط العلوي.
   ========================================================================= */
const ARC = { termId: "", from: "", to: "", kind: "students", status: "", q: "", open: false };
/* (٧٠٧) الأرشيفُ مطويٌّ تحت زرٍّ في أعلى صفحة الفترات — يُفتح ويُغلق في مكانه ولا يُحذف منه شيء */
window.arcTog = function () { ARC.open = !ARC.open; mount(); };

function arcSet(k, v) { ARC[k] = v; mount(); }
window.arcSet = arcSet;

/* المدى المطبَّق: الفترةُ المختارة إن وُجدت، وإلّا التاريخان المكتوبان */
function arcRange() {
  if (ARC.termId) {
    const t = (cur("terms") || []).find(x => String(x.id) === String(ARC.termId));
    if (t) return { from: String(t.from || ""), to: String(t.to || ""), name: t.name || "" };
  }
  return { from: ARC.from, to: ARC.to, name: "" };
}

/* تاريخُ السجلّ الذي يُقاس عليه دخولُه في المدى */
function arcDateOf(rec) {
  const v = rec && (rec.joinedAt || rec.createdAt || rec.ts || rec.id);
  const n = Number(v);
  if (n && n > 1000000000000) return isoLocal(new Date(n));
  return String(rec && rec.joinDate ? rec.joinDate : "");
}

function arcInRange(rec, from, to) {
  const d = arcDateOf(rec);
  if (!d) return false;
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

/* المرشَّحون للأرشفة: غيرُ المؤرشفين، داخل المدى، وبالحالة إن حُدِّدت */
function arcCandidates() {
  const r = arcRange();
  if (!r.from && !r.to) return [];
  return (cur(ARC.kind) || []).filter(x => {
    if (!x || x.archived === true) return false;
    if (ARC.status && String(x.status || "نشط") !== ARC.status) return false;
    return arcInRange(x, r.from, r.to);
  });
}

function arcArchived() {
  const q = String(ARC.q || "").trim();
  /* يُقرأ عبر cur مع رفع حجب الأرشيف، فيبقى حصرُ المنشأة والنطاق قائماً:
     مديرُ المسجد لا يرى أرشيف غيره. */
  ARCHIVE_VIEW = true;
  const src = cur(ARC.kind) || [];
  ARCHIVE_VIEW = false;
  return src.filter(x => {
    if (!x || x.archived !== true) return false;
    if (ARC.termId && String(x.archivedTermId || "") !== String(ARC.termId)) return false;
    if (q && String(x.name || "").indexOf(q) === -1) return false;
    return true;
  });
}

window.arcRun = function () {
  if (!canDo("settings-core") && !isTopAdmin() && !isMgrRole(myRoleNow())) {
    showToast("الأرشفة من صلاحية الإدارة", "warn"); return;
  }
  const list = arcCandidates();
  if (!list.length) { showToast("لا سجلات في المدى المحدَّد", "warn"); return; }
  const r = arcRange();
  const kindAr = ARC.kind === "students" ? "طالباً" : "معلّماً";

  openModal("تأكيد الأرشفة", r.name || (r.from + " ← " + r.to),
    noteCard(`ستُؤرشَف <strong>${toArabicDigits(list.length)}</strong> ${kindAr}.
      الأرشفةُ لا تحذف شيئاً: تبقى الخطط والواجبات والتسميع والتقييمات
      مرتبطةً بأصحابها، ويمكن فكُّ الأرشفة في أي وقت.`),
    `<button class="btn btn-primary" onclick="window.arcRunDo()">أرشفة ${toArabicDigits(list.length)}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.arcRunDo = function () {
  const list = arcCandidates();
  const r = arcRange();
  /* (٥٧٩) «أُرشف» بعد قبول الخادم — وما رُفض يعود غيرَ مؤرشف */
  const kind = ARC.kind;
  const items = list.map(x => {
    const snap = JSON.parse(JSON.stringify(x));
    x.archived = true;
    x.archivedTermId = ARC.termId || "";
    x.archivedFrom = r.from || "";
    x.archivedTo = r.to || "";
    x.archivedAt = Date.now();
    return [x, () => recRestore(x, snap)];
  });
  return saveManyOrUndo(kind, items).then(res => {
    if (res.bad) { mount(); return false; }
    closeModal();
    showToast("أُرشف " + toArabicDigits(res.ok) + " سجلاً", "success");
    mount();
    return true;
  });
};

window.arcUndo = function (id) {
  /* من قاعدة البيانات مباشرةً: السجلُّ مؤرشفٌ فلا تراه cur */
  const x = (DB[ARC.kind] || []).find(y => String(y.id) === String(id));
  if (!x) return;
  /* (٥٧٩) «أُخرج» بعد قبول الخادم — وإن رُفض بقي مؤرشفاً */
  const snap = JSON.parse(JSON.stringify(x));
  x.archived = false;
  x.archivedTermId = "";
  x.archivedAt = 0;
  return saveOrUndo(ARC.kind, x, () => recRestore(x, snap)).then(ok => {
    if (!ok) return false;
    showToast("أُخرج من الأرشيف: " + (x.name || ""), "success");
    mount();
    return true;
  });
};

function setPanelArchive() {
  if (!ARC.open) return "";
  const terms = cur("terms") || [];
  const r = arcRange();
  const cand = arcCandidates();
  const arch = arcArchived();
  const kindAr = ARC.kind === "students" ? "الطلاب" : "المعلمين";

  return `<div class="arc-sec">
    <div class="section-head" style="margin-top:22px">
      <h3>الأرشيف</h3>
      <span class="badge b-gray">${toArabicDigits(arch.length)} مؤرشف</span>
    </div>

    ${noteCard("الأرشفةُ تَسِم السجلَّ ولا تحذفه: تبقى خططُه وواجباتُه وتسميعُه وتقييماتُه مرتبطةً به، ويمكن إخراجُه من الأرشيف متى شئت.")}

    <div class="form-grid arc-form">
      <div class="field"><label>الفترة</label>
        <select onchange="window.arcSet('termId', this.value)">
          <option value="">— مدى حرّ —</option>
          ${terms.map(t => `<option value="${esc(String(t.id))}"${String(ARC.termId) === String(t.id) ? " selected" : ""}>${esc(t.name || "—")}</option>`).join("")}
        </select></div>

      <div class="field"><label>من تاريخ</label>
        <input type="date" value="${esc(r.from)}"${ARC.termId ? " disabled" : ""}
          onchange="window.arcSet('from', this.value)"></div>

      <div class="field"><label>إلى تاريخ</label>
        <input type="date" value="${esc(r.to)}"${ARC.termId ? " disabled" : ""}
          onchange="window.arcSet('to', this.value)"></div>

      <div class="field"><label>نوع السجلات</label>
        <select onchange="window.arcSet('kind', this.value)">
          <option value="students"${ARC.kind === "students" ? " selected" : ""}>الطلاب</option>
          <option value="teachers"${ARC.kind === "teachers" ? " selected" : ""}>المعلمون</option>
        </select></div>

      <div class="field"><label>الحالة</label>
        <select onchange="window.arcSet('status', this.value)">
          <option value=""${!ARC.status ? " selected" : ""}>الكل</option>
          <option value="نشط"${ARC.status === "نشط" ? " selected" : ""}>نشط</option>
          <option value="متوقف"${ARC.status === "متوقف" ? " selected" : ""}>متوقف</option>
        </select></div>

      <div class="field"><label>المرشَّحون</label>
        <div class="arc-count">${toArabicDigits(cand.length)} من ${esc(kindAr)}</div></div>
    </div>

    <div class="arc-actions">
      <button type="button" class="btn btn-primary" onclick="window.arcRun()"
        ${cand.length ? "" : "disabled"}>أرشفة المدى المحدَّد</button>
    </div>

    <div class="section-head" style="margin-top:24px">
      <h3>سجلات الأرشيف</h3>
      <div class="fac-searchbox" style="max-width:260px">
        <input placeholder="ابحث في الأرشيف" value="${esc(ARC.q)}"
          oninput="window.arcSet('q', this.value)"></div>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>الاسم</th><th>الفترة</th><th>المدى</th><th>تاريخ الأرشفة</th><th>إجراء</th></tr></thead>
      <tbody>${arch.length ? arch.map(x => {
        const t = terms.find(y => String(y.id) === String(x.archivedTermId));
        return `<tr>
          <td class="pt-name">${esc(x.name || "—")}</td>
          <td>${esc(t ? (t.name || "—") : "مدى حرّ")}</td>
          <td class="pt-num">${esc(x.archivedFrom || "—")} ← ${esc(x.archivedTo || "—")}</td>
          <td class="pt-num">${x.archivedAt ? esc(isoLocal(new Date(x.archivedAt))) : "—"}</td>
          <td><button class="btn btn-ghost btn-sm" onclick="window.arcUndo('${jsAttr(x.id)}')">إخراج من الأرشيف</button></td>
        </tr>`;
      }).join("")
      : `<tr><td colspan="5" class="rep-empty">لا سجلات مؤرشفة.</td></tr>`}</tbody>
    </table></div></div>
  </div>`;
}

function setPanelTerms() {
  const rows = trmRows();
  const INFO = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6h.01"/></svg>';

  return `<div class="tm-wrap">
    <div class="tm-top">
      <button type="button" class="lv-add" onclick="window.trmForm()">إضافة فترة دراسية</button>
      ${/* زرُّ الفلتر بجوار زرّ الإضافة — طُلب هنا بعينه.
           والفرزُ يجري على الصفوف في مكانها بلا إعادة رسمٍ للصفحة، فلا
           يفلت منك حقلُ البحث عند أوّل حرف. */ ""}
      <button type="button" class="lv-add tm-flt-btn" onclick="window.trmFltTog()"
        title="فرز الفترات">${ic("filter", 15)} فلتر</button>
      <button type="button" class="lv-add tm-arc-btn${ARC.open ? " on" : ""}" onclick="window.arcTog()"
        title="${ARC.open ? "إخفاء الأرشيف" : "عرض الأرشيف: أرشفة الطلاب والمعلّمين وإخراجهم منه"}"
        >${ic("lock", 15)} الأرشيف${(function () { try { const n = arcArchived().length; return n ? " · " + toArabicDigits(n) : ""; } catch (e) { return ""; } })()}</button>
      <strong class="tm-title">الفترات الدراسية</strong>
    </div>

    <div class="tm-flt" id="tmFlt" style="display:${TRM.fltOpen ? "" : "none"}">
      <input id="tmQ" type="search" placeholder="إبحث باسم الفترة"
        oninput="window.trmFltApply()" value="">
      <div class="tm-flt-chips">
        ${[["", "الكل"], ["draft", "مسودة"], ["active", "نشطة"], ["paused", "موقوفة مؤقتاً"],
           ["archived", "مؤرشفة"], ["idle", "غير مفعَّلة"]].map(o =>
          `<button type="button" class="chip${(TRM.flt && TRM.flt.state) === o[0] ? " day-on" : ""}"
            data-st="${esc(o[0])}" onclick="window.trmFltState('${jsAttr(o[0])}')"
            >${esc(o[1])}</button>`).join("")}
      </div>
      <span class="muted tm-flt-n" id="tmFltN"></span>
    </div>

    <div class="tm-info">${INFO}
      <span>الفترات الدراسية نطاقات زمنية مسماة تُستخدم في الفلاتر والتقارير. تظهر فترات الجهات الأعلى
      في القائمة مع اسم المالك وتكون للعرض فقط، ويمكنك تعديل فترات جهتك فقط.</span>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable tm-table">
      <thead><tr><th>الاسم</th><th>من</th><th>إلى</th><th>الأيام</th><th>المالك</th><th>الحالة</th><th>إجراءات</th></tr></thead>
      <tbody id="tmBody">${rows.length ? rows.map(r => {
        const own = trmOwn(r), now = trmIsNow(r);
        return `<tr data-id="${r.id}" data-name="${esc(r.name || "")}"
          data-st="${esc(trmState(r))}"${own ? ' class="tm-own"' : ""}>
          <td class="pt-name">${own
            ? `<button type="button" class="tm-name" onclick="window.trmForm('${jsAttr(r.id)}')" title="تعديل">${esc(r.name || "—")}</button>`
            : esc(r.name || "—")}${/* بيانُ التزامن — نُقل من جدول لوحة
               «الفترة النشطة» حين رُفع، ولم يُحذف */ ""}${
            r.parallel ? ` <span class="pt-badge">${r.syncWith && trmById(r.syncWith)
                ? "متزامنة مع «" + esc((trmById(r.syncWith) || {}).name || "") + "»"
                : "موازية"}</span>` : ""}${
            (r.parallel && r.syncScope)
              ? ` <small class="muted">${r.syncScope === "link"
                  ? "ارتباطٌ تنظيميّ" : "المواعيد وأيّام العمل"}</small>` : ""}</td>
          <td class="pt-num">${esc(r.from || "—")}</td>
          <td class="pt-num">${esc(r.to || "—")}</td>
          <td class="pt-num">${(function () {
            const wd = trmWorkDays(r);
            return wd.length ? '<span class="muted">' + esc(wd.join(" · ")) + "</span>"
                             : toArabicDigits(trmDays(r.from, r.to));
          })()}</td>
          <td class="tm-owner">${esc((r.complexId && String(r.complexId) === String(STATE.complexId || "")
            ? complexName(STATE.complexId) : r.owner) || "جهتك")}</td>
          <td>${/* الحالةُ من حقلها الرسميّ لا من التاريخ — والتاريخُ يبقى
                   مؤشّراً مساعداً: «الحالية» أي أنّ اليومَ في نطاقها. */ ""}
            <span class="tm-now${trmState(r) === "active" ? "" : " tm-dash"}"
              >${esc(TRM_STATE_AR[trmState(r)] || "—")}</span>${
            String(viewTermId()) === String(r.id)
              ? ' <span class="pt-badge">معروضة</span>' : ""}${
            now ? ' <small class="muted">اليومُ في نطاقها</small>' : ""}</td>
          <td class="pt-actions">${/* أزرارُ الفترة — كانت في جدول لوحة
                   «الفترة النشطة» قبل أن يُرفع بطلبٍ صريح، فنُقلت هنا
                   ولم تُفقد منها واحدة. */ ""}${own ? trmRowActions(r) : ""}${own
            ? (trmLive(r) ? `<button type="button" class="btn btn-ghost btn-sm"
                onclick="window.trmMigrate('${jsAttr(r.id)}')"
                title="اختر من يُرحَّل إلى «${esc(r.name || "")}»"
                >${ic("swap", 14)} ترحيل إليها</button>` : "")
            : '<span class="tm-dash">–</span>'}${
          /* حذفُ الفترة المؤرشفة من صفّها: طلبته الإدارة ليتخلّص مديرُ
             المسجد من فتراتٍ انتهت. والمؤرشفةُ وحدَها — فالعاملةُ لا
             تُحذف بزرٍّ في جدول. والتأكيدُ في trmDelete لا هنا. */
          /* (٧٠٥) الزرُّ لغير المؤرشفة — والمؤرشفةُ لا تُمسّ */
          (own && trmCanDelete())
            ? ` <button type="button" class="row-btn rb-del"
                 onclick="window.trmDelete('${jsAttr(r.id)}')"
                 title="حذف الفترة (بعد التأكيد)">${ic("trash", 14)}</button>`
            : ""}</td>
        </tr>`;
      }).join("")
      : `<tr><td colspan="7" class="rep-empty">
          ${noDataIcon(50)}
          <span>لا توجد فترات — أضف فترة دراسية</span></td></tr>`}
      </tbody></table></div></div>
  </div>` + trmActivePanel() + setPanelArchive();
}


function setPanelOther(k) {
  const S = DB.settings || {};
  const P = {
    kpi: [["حد الإنجاز الممتاز (%)", "kpiTop", "number", 85],
          ["حد الإنجاز الجيد (%)", "kpiGood", "number", 70],
          ["حد إعادة الواجب (%)", "kpiRepeat", "number", 80]],
    programs: [["عدد المناهج المتاحة", "prgCount", "number", 3],
               ["السماح بتعدد البرامج للطالب", "prgMulti", "switch", false]],
    levels: [["ترقية تلقائية عند إنهاء المستوى", "lvlAuto", "switch", false],
             ["يُشترط اختبار للترقية", "lvlExam", "switch", true]],
    supcat: [["تصنيفات المشرفين", "supCats", "text", "مشرف تعليمي، مشرف إداري"]],
    terms: [["الفصل الحالي", "termNow", "select", "الفصل الأول"],
            ["عدد أسابيع الفصل", "termWeeks", "number", 16]],
    bank: [["اسم البنك", "bankName", "text", ""],
           ["رقم الآيبان", "bankIban", "text", ""],
           ["السماح بعرض الأرصدة للمشرفين", "bankView", "switch", false]]
  };
  const rows = P[k] || [];
  const sec = SET_SECTIONS.find(x => x.k === k) || {};
  return `<div class="st-panel">
    <div class="st-bar">${esc(sec.h || "")}</div>
    <div class="st-grid">${rows.map(r => {
      const v = S[r[1]] == null ? r[3] : S[r[1]];
      if (r[2] === "switch") return `<div class="st-full">
        <div class="toggle-row"><div class="tr-text"><strong>${esc(r[0])}</strong></div>
          <label class="switch"><input type="checkbox" ${v ? "checked" : ""}
            onchange="window.setOpt('${r[1]}', this.checked)"><span class="slider"></span></label></div></div>`;
      if (r[2] === "select") return `<div class="st-field">
        <label>${esc(r[0])}</label>
        <select onchange="window.setOpt('${r[1]}', this.value)">
          ${["الفصل الأول", "الفصل الثاني", "الفصل الصيفي"].map(o =>
            `<option value="${o}"${o === v ? " selected" : ""}>${o}</option>`).join("")}</select></div>`;
      return `<div class="st-field">
        <label>${esc(r[0])}</label>
        <input type="${r[2]}" value="${esc(v)}" onchange="window.setOpt('${r[1]}', this.value)"></div>`;
    }).join("")}</div>
  </div>`;
}

/* =========================================================================
   تبويبات الإعدادات — لكلّ دورٍ ما يخصّه
   -------------------------------------------------------------------------
   «مسيّرات الرواتب» مالٌ لا يراه المشرف، و«تصنيفات المشرفين» إدارةُ أدوارٍ
   من عمل المدير — كما المستخدمون والحسابات.

   والحصر هنا لا في القائمة وحدها: من كتب العنوان أو بقي على تبويبٍ فُتح
   له قبلَ تغيّر دوره يصل إليه بلا حارس.
   ========================================================================= */
/* «مشرف» القديم يبقى على قيده كما كان — لا يُوسَّع له بلا طلب.
   والدوران الجديدان يريان المالَ بقرار الإدارة، فليسا هنا. */
const SET_DENIED = {
  /* الشاراتُ خرجت من يد مدير النظام ومالكه بطلبٍ صريح: «يتحكّم بها مشرفٌ
     أو مديرُ المسجد أو مشرفٌ أو مديرُ المجمّع وشِلْها من مدير النظام».
     فالقسمُ لا يظهر لهما أصلاً، ولا تُقبل كتابتُهما في الخادم. */
  owner:      ["badges"],
  admin:      ["badges"],
  supervisor: ["payroll", "supcat"],
  donor:      ["payroll", "supcat", "procs", "msgs", "terms", "perms", "tchapp"],
  /* المعلّمُ يرى «إدارة الصلاحيات» وحدَها: فُتحت له بطلبٍ صريح، ولا شأنَ
     له ببقيّة الإعدادات — بيانات المنشأة والفترات والبرامج والمصحف. */
  teacher:    ["main", "levels", "terms", "supcat", "mushaf",
               "procs", "payroll", "msgs", "prayer", "tchapp"]
};

function setSections() {
  const r = meUser().role || "";
  const deny = SET_DENIED[r] || [];
  return SET_SECTIONS.filter(x => deny.indexOf(x.k) === -1);
}

function setSecAllowed(k) {
  const r = meUser().role || "";
  return (SET_DENIED[r] || []).indexOf(k) === -1;
}

function adminSettingsNew() {
  /* التبويبُ المحفوظ قد يكون ممنوعاً على الداخل الجديد: يُصحَّح قبل الرسم
     فلا يجد شاشةَ منعٍ في وجهه أوّلَ ما يفتح الإعدادات. */
  if (!setSecAllowed(SET.sec)) SET.sec = setSecFirst();

  return `<div class="page">
    ${pageHead("الإعدادات", "", backArrow())}
    ${cfgMosqueBanner()}
    <div class="st-layout">
      <aside class="st-side">
        <nav class="st-menu">${setSections().map(x =>
          `<button type="button" class="st-item${SET.sec === x.k ? " on" : ""}" onclick="window.setSec('${x.k}')">${esc(x.h)}</button>`).join("")}</nav>
      </aside>
      <section class="st-main">${!setSecAllowed(SET.sec)
        ? financeDenied(SET.sec === "payroll" ? "مسيّرات الرواتب" : "تصنيفات المشرفين")
        : SET.sec === "main" ? setPanelMain() : SET.sec === "programs" ? setPanelPrograms() : SET.sec === "levels" ? setPanelLevels() : SET.sec === "duties" ? setPanelDuties() : SET.sec === "supcat" ? setPanelSupcat() : SET.sec === "perms" ? setPanelPerms() : SET.sec === "tchapp" ? setPanelTeacherApp() : SET.sec === "stuapp" ? setPanelStudentApp() : SET.sec === "badges" ? setPanelBadges() : SET.sec === "qaimg" ? setPanelQaImages() : SET.sec === "terms" ? setPanelTerms() : SET.sec === "mushaf" ? setPanelMushaf() : SET.sec === "procs" ? setPanelProcedures() : SET.sec === "payroll" ? setPanelPayroll() : SET.sec === "msgs" ? setPanelMessages() : SET.sec === "prayer" ? setPanelPrayer() : setPanelOther(SET.sec)}</section>
    </div>
  </div>`;
}

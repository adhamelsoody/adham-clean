/* =========================================================================
   ذات القرآنية — الإعدادات العامّة · المراسلة · واجهة المعلّم والحلقة والتسميع
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================
   ADMIN — 10. SETTINGS
   ========================================================= */
function adminSettings() {
  return adminSettingsNew();
  /* eslint-disable */
  const dutyRows = DB.dutyTypes.length ? DB.dutyTypes.map((d) => `<div class="wf-step">
    <span style="width:14px;height:14px;border-radius:4px;background:${esc(d.color)};flex-shrink:0"></span>
    <div class="wf-body"><strong>${esc(d.name)}</strong>
      <div class="wf-meta">
        ${d.required ? badge("إلزامي", "b-teal") : badge("اختياري", "b-gray")}
        ${d.blocks ? badge("يمنع الواجب التالي", "b-amber") : badge("لا يمنع", "b-gray")}
      </div>
    </div>
    <span class="switch"><input type="checkbox" ${d.active ? "checked" : ""}><span class="slider"></span></span>
  </div>`).join("") : `<div class="muted" style="padding:14px">لا توجد أنواع واجبات معرّفة بعد.</div>`;

  return `<div class="page">
    ${pageHead("إعدادات المرونة وسير العمل", "تخصيص الخطط والواجبات وقواعد التعويض")}

    <div class="section">
      <div class="section-head"><h3>أنواع الواجبات اليومية</h3>
        <button class="btn btn-soft btn-sm" data-action="modal-duty">${ic("plus", 14)} إضافة نوع واجب جديد</button></div>
      <div class="workflow">${dutyRows}</div>
    </div>

    <div class="section">
      <div class="section-head"><h3>قاعدة البيانات</h3></div>
      <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:14px">
          <div style="display:flex;align-items:center;gap:11px">
            <div class="kpi-ico ${FB_READY ? "t-green" : "t-amber"}" style="margin:0">${ic(FB_READY ? "checkCircle" : "alert", 20)}</div>
            <div><strong style="font-size:14px">${FB_READY ? "متصل بقاعدة البيانات Firestore" : "غير متصل بـ Firestore"}</strong>
              <div class="muted" style="font-size:12px">${FB_READY ? "يتم حفظ كل التغييرات تلقائياً" : "وضع محلي مؤقت"}</div></div>
          </div>
          <div>${badge(dataIsEmpty() ? "فارغة" : "تحتوي على بيانات", dataIsEmpty() ? "b-gray" : "b-green")}</div>
        </div>
        <div class="divider"></div>
        ${noteCard("<strong>تحذير:</strong> زر «حذف كل البيانات» يمسح كل شيء نهائياً من Firestore — بما فيها المجمعات والمساجد والطلاب. استخدمه بحذر شديد.")}
        <div style="height:12px"></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" data-action="reload-data">${ic("refresh", 15)} إعادة التحميل من القاعدة</button>
          <button class="btn btn-danger btn-sm" data-action="clear-data">${ic("x", 15)} حذف كل البيانات</button>
        </div>
      </div>
    </div>
  </div>`;
  /* eslint-enable */
}

/* =========================================================
   TEACHER INTERFACE
   ========================================================= */
/* cur() لا DB مباشرة: هذه الدالة تغذّي كل صفحات المعلم، وكانت تعرض
   أول ٢٠ طالباً في النظام كلّه بدل طلاب حلقاته. */



/* =========================================================================
   الملفّ التعريفيّ للمعلّم
   -------------------------------------------------------------------------
   كالطالب: يرفع صورتَه ولا يعدّل سواها. حلقاتُه ومسجدُه وأجرُه تُسند إليه
   من الإدارة، ولو ملك تعديلَها لعدّل أجرَه.

   ومنطقُ الرفع مشتركٌ مع الطالب — دالّةٌ واحدة تكتب في المجموعتين، فلا
   تفترقان بتعديلٍ في إحداهما.
   ========================================================================= */
function teacherProfileCard() {
  const t = myTeacherRecord();
  if (!t) return "";

  const mine = (cur("circles") || []).filter(c =>
    c && (String(c.teacherId) === String(t.id) ||
      (Array.isArray(c.assistants) && c.assistants.indexOf(String(t.id)) > -1)));

  const kids = (cur("students") || []).filter(st =>
    st && st.status !== "متوقف" &&
    mine.some(c => String(c.id) === String(st.circleId))).length;

  const bits = [
    ["الحلقات", toArabicDigits(mine.length)],
    ["الطلاب",  toArabicDigits(kids)],
    ["المسجد",  t.mosque || "—"],
    ["التخصّص", t.spec || t.qual || "—"]
  ];

  return `<div class="card stp-card tpf-hero">
    <div class="stp-top">
      <div class="stp-av">${t.photo
        ? `<img src="${esc(t.photo)}" alt="">`
        : `<span>${initials(t.name)}</span>`}</div>

      <div class="stp-id">
        <strong>${esc(t.name || "—")}</strong>
        <div class="muted">${esc(mine.map(c => c.name).join(" · ") || "بلا حلقة")}</div>
        <div class="stp-acts">
          <button class="btn btn-soft btn-sm"
            onclick="document.getElementById('tpf_input').click()">
            ${ic("plus", 14)} ${t.photo ? "تغيير الصورة" : "إضافة صورة"}</button>
          ${t.photo ? `<button class="btn btn-ghost btn-sm"
            onclick="window.pfClear('teachers','${jsAttr(t.id)}')">${ic("x", 14)} إزالة</button>` : ""}
        </div>
      </div>
    </div>

    <div class="stp-bits">
      ${bits.map(([h, v]) => `<div><span>${esc(h)}</span><b>${esc(v)}</b></div>`).join("")}
    </div>

    <input type="file" id="tpf_input" accept="image/*" style="display:none"
      onchange="window.pfPick(this, 'teachers', '${jsAttr(t.id)}')">
  </div>`;
}

/* =========================================================================
   رفع الصورة — مشتركٌ بين الطالب والمعلّم
   ------------------------------------------------------------------------- */
window.pfPick = function (input, coll, id) {
  const f = input && input.files && input.files[0];
  if (!f) return;

  if (!/^image\//.test(f.type)) {
    showToast("اختر ملفَ صورة", "warn"); input.value = ""; return;
  }

  const rd = new FileReader();
  rd.onload = e => {
    const img = new Image();
    img.onload = () => {
      /* التصغير إلى ٤٠٠ بكسل: تكفي للعرض ولا تُثقل المستند */
      const MAX = 400;
      let w = img.width, h = img.height;
      if (w > h && w > MAX) { h = Math.round(h * MAX / w); w = MAX; }
      else if (h > MAX) { w = Math.round(w * MAX / h); h = MAX; }

      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(img, 0, 0, w, h);
      pfSave(coll, id, cv.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => showToast("تعذّرت قراءة الصورة", "warn");
    img.src = e.target.result;
  };
  rd.onerror = () => showToast("تعذّرت قراءة الملفّ", "warn");
  rd.readAsDataURL(f);
  input.value = "";
};

function pfSave(coll, id, data) {
  const rec = (cur(coll) || []).find(x => String(x.id) === String(id));
  if (!rec) return;

  rec.photo = data || "";
  /* الصورةُ وحدَها: هي ما تجيزه القواعدُ لصاحب السجلّ (٤٣٠) */
  Promise.resolve(persistPatch(coll, rec, ["photo"])).then(ok => {
    if (ok === false) return;              /* رُفض الحفظ: رسالتُه من persistPatch */
    showToast(data ? "حُفظت صورتك" : "أُزيلت الصورة", "success");

    /* حسابُ المستخدم كذلك، فتظهر في الشريط العلويّ.
       وكان البحثُ يلتقط حسابَ وليّ الأمر (studentIds) حين يرفع صورةَ ابنه،
       فتصير صورةُ الابن صورةَ الوليّ — أو حسابَ غيره فتردّه القواعد. فغيرُ
       الإدارة لا يمسّ إلّا حسابَه هو، وصاحبَ السجلّ نفسَه (٤٣٠). */
    try {
      const me = (STATE && STATE.user) || {};
      const admin = me.role === "admin" || me.role === "owner" || isMgrRole(me.role);
      const key = coll === "teachers" ? "teacherId" : "studentId";
      const u = (cur("users") || []).find(x => {
        const hit = String(x[key] || "") === String(id) ||
          (x.uid && rec.uid && String(x.uid) === String(rec.uid));
        if (!hit) return false;
        return admin || (me.uid && String(x.uid || x.id) === String(me.uid));
      });
      if (u) { u.photo = rec.photo; persistPatch("users", u, ["photo"]); }
      if (window.refreshTopbarPhoto) window.refreshTopbarPhoto();
    } catch (e) { softFail("pfSave", e); }

    mount();
  });
}

window.pfClear = function (coll, id) {
  openModal("إزالة الصورة", "",
    noteCard("ستُزال صورتُك من ملفّك. ولك أن ترفع غيرها متى شئت."),
    `<button class="btn btn-danger" onclick="window.pfClearDo('${jsAttr(coll)}','${jsAttr(id)}')">إزالة</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.pfClearDo = function (coll, id) { closeModal(); pfSave(coll, id, ""); };

/* =========================================================================
   رسائل المعلّم
   -------------------------------------------------------------------------
   لم يكن في قائمته بندُ رسائلٍ أصلاً: يبلّغ أولياءَ الأمور بجوّاله أو لا
   يبلّغهم. ووليُّ الأمر يراسله من شاشته ولا يجد المعلّمُ ما يردّ به.

   ثلاثُ وجهاتٍ لا غير: طلابُ حلقاته، وأولياءُ أمورهم، والإدارة. لا يراسل
   طالباً ليس في حلقته ولا وليَّ أمرٍ لا يعرفه.
   ========================================================================= */
const TMSG = { to: "student", picked: [], q: "" };

function tmsgKids() {
  /* كان الحصرُ على teacherId وحدَه، ويعود فارغاً إن لم يُعرَف سجلُّ المعلّم —
     فخلت خانةُ «طلابي» في المحادثات من كلّ طالبٍ وحلقاتُه ظاهرةٌ في اللوحة.
     وحلقةُ المعلّم تُعرَف في المشروع بـ myCircles عبر tchMyCircles: بمعرّفه
     أو باسمه أو بـ circleIds حسابِه أو بكونه مساعداً — لا بـ teacherId وحدَه.
     فتُعرَف بها هنا أيضاً ليتّفق هذا العددُ مع إحصائيّة «عدد الطلاب».
     والطالبُ يُنسَب إلى حلقته بـ circleId أو باسمها كما في بقيّة المشروع.
     وما كان من مطابقةٍ بـ teacherId والمساعدين داخلٌ في myCircles ولم يُحذف. */
  const mine = (tchMyCircles() || []);
  if (!mine.length) return [];

  const cids = new Set(), cnames = new Set();
  mine.forEach(c => {
    if (!c) return;
    if (c.id   != null && c.id   !== "") cids.add(String(c.id));
    if (c.name != null && c.name !== "") cnames.add(String(c.name));
  });

  let list = (cur("students") || []).filter(st =>
    st && st.status !== "متوقف" &&
    (cids.has(String(st.circleId || "")) || cnames.has(String(st.circle || ""))));

  if (TMSG.q) list = list.filter(st => String(st.name || "").indexOf(TMSG.q) > -1);
  return list;
}

window.tmsgTo = function (k) { TMSG.to = k; TMSG.picked = []; mount(); };
window.tmsgSearch = function (v) { TMSG.q = String(v || ""); tmsgRender(); };

window.tmsgPick = function (id, on) {
  const i = TMSG.picked.indexOf(String(id));
  if (on && i === -1) TMSG.picked.push(String(id));
  if (!on && i > -1) TMSG.picked.splice(i, 1);
  tmsgRender();
};

window.tmsgAll = function (on) {
  TMSG.picked = on ? tmsgKids().map(x => String(x.id)) : [];
  tmsgRender();
};

function tmsgRender() {
  const box = document.getElementById("tmsgBox");
  const cnt = document.getElementById("tmsgCount");
  if (!box) return;

  const list = tmsgKids();
  box.innerHTML = list.map(st => {
    const on = TMSG.picked.indexOf(String(st.id)) > -1;
    return `<label class="pick${on ? " on" : ""}">
      <input type="checkbox"${on ? " checked" : ""}
        onchange="window.tmsgPick('${jsAttr(st.id)}',this.checked)">
      <span>${esc(st.name || "—")}</span></label>`;
  }).join("") || '<span class="muted">لا طلاب في حلقاتك</span>';

  if (cnt) {
    cnt.textContent = TMSG.picked.length
      ? toArabicDigits(TMSG.picked.length) + " مختاراً"
      : "لم يُختر أحد";
  }
}

/* =========================================================================
   محادثاتُ المعلّم — قائمةٌ بفلاترها، وصفحةُ دردشةٍ لكلّ مُراسِل
   -------------------------------------------------------------------------
   «في المحادثات تكون خانةُ فلاتر: فلترٌ فيه الإدارةُ وحلقةُ المعلّم، وفلترٌ
   خاصٌّ بطلابه الذين يدرّسهم فقط، وفلترٌ للرسائل غير المقروءة».
   والمحادثاتُ تُبنى من site_messages — لا مجموعةَ جديدة ولا قاعدةَ تُمسّ.
   ========================================================================= */
const TCHAT = { filter: "all", kind: "", id: "", name: "", q: "" };

/* رُفعت رقاقةُ «الإدارة وحلقتي» بطلبٍ صريح. وفرعُها في tchatVisible باقٍ
   كما هو ولم يُحذف — فمحادثاتُ الإدارة والحلقة ما زالت تظهر في «الكل». */
const TCHAT_FILTERS = [
  ["all",    "الكل",         "chat"],
  ["kids",   "طلابي",        "users"],
  ["unread", "غير المقروء",  "bell"]
];

window.tchatFilter = function (k) {
  TCHAT.filter = String(k || "all");
  try { tchatSave(); } catch (e) { softFail("tchatFilter", e); }
  mount();
};

/* الرجوعُ إلى قائمة المحادثات: تُنسى المحادثةُ المفتوحة فلا تُستعاد */
window.tchatBack = function () {
  TCHAT.kind = ""; TCHAT.id = ""; TCHAT.name = "";
  try { sessionStorage.removeItem("__tchat"); } catch (e) { softFail("tchatBack", e); }
  go("messages");
};

/* رسائلُ محادثةٍ واحدة: ما أرسلتُه إليها وما وصلني منها، الأقدمُ أوّلاً */
function tchatMsgs(kind, id) {
  const all = dbArr("site_messages");
  const u = (STATE && STATE.user) || {};
  const me = String(u.uid || u.id || "");
  const inbox = myMessages();

  const mine = all.filter(m => m && String(m.fromUid || m.fromId || "") === me);

  let out = [];
  if (kind === "admin") {
    out = mine.filter(m => String(m.toRole || "") === "admin")
      .concat(inbox.filter(m => m && !m.studentId && !m.circleMsg));
  } else if (kind === "circle") {
    out = mine.filter(m => m.circleMsg && String(m.circleId || "") === String(id));
  } else if (kind === "teacher") {
    const t = (cur("teachers") || []).find(x => String(x.id) === String(id));
    const tid = t ? [String(t.id), String(t.uid || "")].filter(Boolean) : [String(id)];
    out = mine.filter(m => String(m.toTeacherId || "") === String(id))
      .concat(inbox.filter(m => m && (tid.indexOf(String(m.fromId || "")) > -1 ||
        tid.indexOf(String(m.fromUid || "")) > -1)));
  } else {
    const st = (cur("students") || []).find(x => String(x.id) === String(id));
    const sid = st ? [String(st.id), String(st.uid || "")].filter(Boolean) : [String(id)];
    out = mine.filter(m => String(m.studentId || "") === String(id) && !m.circleMsg)
      .concat(inbox.filter(m => m && (sid.indexOf(String(m.fromId || "")) > -1 ||
        sid.indexOf(String(m.fromUid || "")) > -1 || String(m.studentId || "") === String(id))));
  }

  const seen = {};
  return out.filter(m => {
    const k = String(m.id || "");
    if (!k || seen[k]) return false;
    seen[k] = 1; return true;
  }).sort((a, b) => (a.ts || 0) - (b.ts || 0));
}

/* =========================================================================
   مَن يملك صاحبُ الجلسة مراسلتَه — لكلّ دورٍ أهلُه
   -------------------------------------------------------------------------
   كانت الشاشةُ للمعلّم وحدَه: تبدأ بـ myTeacherRecord فإن لم يكن معلّماً
   عادت فارغة، فيقع غيرُه على الصندوق القديم. صارت المصادرُ تُختار بالدور
   والشاشةُ واحدةٌ للجميع — لا نسخةَ ثانيةً للشات ولا مجموعةَ جديدة في
   قاعدة البيانات: site_messages كما هي. */
function chatPeers() {
  const u = (STATE && STATE.user) || {};
  const r = String(u.role || "");
  const out = [];
  const push = (kind, id, name) => { if (name) out.push({ kind, id: String(id || ""), name }); };

  if (r === "teacher") {
    /* (S14) مراسلةُ الإدارة بمفتاحها msgAdmin كشاشة الرسائل — والخادمُ يرفضها حين يُطفأ */
    if (teacherCan("msgAdmin")) push("admin", "", "الإدارة");
    (tchMyCircles())
      .forEach(c => push("circle", c.id, c.name || "حلقة"));
    (tmsgKids())
      .forEach(x => push("student", x.id, x.name || "طالب"));
    return out;
  }

  if (r === "student" || r === "parent") {
    /* ما سمحت به الإدارةُ في «تطبيق الطالب» لا غير */
    const allow = stuChatTargets();
    const st = activeStudent();
    allow.forEach(a => {
      if (a.k === "admin") push("admin", "", "إدارة المجمّع");
      if (a.k === "teacher" && st) {
        const tid = String(st.teacherId || "");
        push("teacher", tid || "t", st.teacher || "معلّم الحلقة");
      }
    });
    return out;
  }

  /* الإدارةُ والمشرفون ومديرو المنشآت: معلّموهم وطلابُهم في نطاقهم،
     و«الإدارة» ليست بنداً لأنّهم هم. والقوائمُ مصفّاةٌ بـ cur أصلاً. */
  push("admin", "", "صندوق الإدارة");
  (cur("teachers") || []).filter(x => x && x.status !== "متوقف")
    .forEach(x => push("teacher", x.id, x.name || "معلّم"));
  (cur("students") || []).filter(x => x && x.status !== "متوقف")
    .forEach(x => push("student", x.id, x.name || "طالب"));
  return out;
}

/* رقائقُ الفلترة بحسب الدور: «طلابي» لا معنى لها عند الطالب، و«المعلّمون»
   لا معنى لها عند المعلّم. والقائمةُ تُبنى ممّا عند صاحب الجلسة فعلاً. */
function chatFilters() {
  const r = String(meUser().role || "");
  const has = k => chatPeers().some(p => p.kind === k);
  const out = [["all", "الكل", "chat"]];
  if (r === "teacher") { if (has("student")) out.push(["kids", "طلابي", "users"]); }
  else if (r !== "student" && r !== "parent") {
    if (has("teacher")) out.push(["tchs", "المعلّمون", "teacher"]);
    if (has("student")) out.push(["kids", "الطلاب", "users"]);
  }
  out.push(["unread", "غير المقروء", "bell"]);
  return out;
}

/* المحادثاتُ المتاحةُ لصاحب الجلسة */
function tchatThreads() {
  const rows = [];
  const add = (kind, id, name) => {
    const ms = tchatMsgs(kind, id);
    const last = ms.length ? ms[ms.length - 1] : null;
    const u = (STATE && STATE.user) || {};
    const me = String(u.uid || u.id || "");
    rows.push({
      kind, id: String(id || ""), name,
      ts: last ? (last.ts || 0) : 0,
      text: last ? String(last.text || "") : "",
      unread: ms.filter(m => !m.read &&
        String(m.fromUid || m.fromId || "") !== me).length
    });
  };

  chatPeers().forEach(p => add(p.kind, p.id, p.name));
  return rows;
}

/* رتبةُ التثبيت: الإدارةُ أوّلاً ثمّ الحلقاتُ ثمّ الطلاب. وكان الترتيبُ
   بغير المقروء ثمّ بالأحدث وحدَهما، فيتنقّل صفُّ الإدارة وصفُّ الحلقة في
   القائمة كلّما وصلت رسالةٌ من طالب. وهما مثبّتان الآن لا يتغيّر مكانُهما،
   والترتيبُ القديم باقٍ كما هو بين أهل الرتبة الواحدة. */
function tchatPinRank(r) {
  if (!r) return 2;
  if (r.kind === "admin")  return 0;
  if (r.kind === "circle") return 1;
  if (r.kind === "teacher") return 2;
  return 3;
}

function tchatVisible() {
  const f = TCHAT.filter;
  return tchatThreads().filter(r => {
    if (f === "admin")  return r.kind === "admin" || r.kind === "circle";
    if (f === "tchs")   return r.kind === "teacher";
    if (f === "kids")   return r.kind === "student";
    if (f === "unread") return r.unread > 0;
    return true;
  }).sort((a, b) => (tchatPinRank(a) - tchatPinRank(b)) ||
                    (b.unread - a.unread) || (b.ts - a.ts));
}

/* في واجهة الإدارة كلُّ شاشةٍ ملفٌّ مستقلّ، فالانتقالُ إلى الدردشة تحميلٌ
   جديدٌ للصفحة يمسح TCHAT من الذاكرة فتعود الشاشةُ إلى القائمة. تُحفظ
   المحادثةُ المفتوحةُ في الجلسة وتُستعاد عند الإقلاع. */
function tchatSave() {
  try {
    sessionStorage.setItem("__tchat", JSON.stringify({
      kind: TCHAT.kind, id: TCHAT.id, name: TCHAT.name, filter: TCHAT.filter }));
  } catch (e) { softFail("tchatSave", e); }
}
function tchatRestore() {
  try {
    const v = JSON.parse(sessionStorage.getItem("__tchat") || "null");
    if (v && v.kind) { TCHAT.kind = v.kind; TCHAT.id = v.id || ""; TCHAT.name = v.name || ""; }
    if (v && v.filter) TCHAT.filter = v.filter;
  } catch (e) { softFail("tchatRestore", e); }
}
window.tchatRestore = tchatRestore;

window.tchatOpen = function (kind, id) {
  const r = tchatThreads().find(x => x.kind === kind && String(x.id) === String(id));
  TCHAT.kind = kind; TCHAT.id = String(id || "");
  TCHAT.name = r ? r.name : "";
  tchatSave();

  /* ما وصلني في هذه المحادثة يُعلَّم مقروءاً بفتحها */
  const u = (STATE && STATE.user) || {};
  const me = String(u.uid || u.id || "");
  tchatMsgs(kind, id).forEach(m => {
    if (!m.read && String(m.fromUid || m.fromId || "") !== me) msgMarkRead(m);
  });

  go("chat");
};

/* قائمةُ المحادثات — بالتصميم الذي طلبه: ترويسةٌ خضراء، حقلُ بحث،
   رقائقُ فلترةٍ بأعدادها، عنوانُ «الحديثة»، ثمّ صفوفٌ بصورةٍ دائريّة. */
window.tchatSearch = function (v) {
  TCHAT.q = String(v || "");
  const box = document.getElementById("tcvList");
  if (box) box.innerHTML = tchatRows();
};

function tchatCount(k) {
  const all = tchatThreads();
  if (k === "admin")  return all.filter(r => r.kind === "admin" || r.kind === "circle").length;
  if (k === "tchs")   return all.filter(r => r.kind === "teacher").length;
  if (k === "kids")   return all.filter(r => r.kind === "student").length;
  if (k === "unread") return all.filter(r => r.unread > 0).length;
  return all.length;
}

function tchatRows() {
  const q = String(TCHAT.q || "").trim();
  const rows = tchatVisible().filter(r => !q || String(r.name || "").indexOf(q) > -1);

  if (!rows.length) return `<div class="tcv-empty">لا محادثاتٍ مطابقة</div>`;

  return rows.map(r => `<button type="button" class="tcv-row"
      onclick="window.tchatOpen('${jsAttr(r.kind)}','${jsAttr(r.id)}')">
      <span class="tcv-av">${tchatAvatar(r.kind, r.id, r.name, 19)}</span>
      <span class="tcv-mid">
        <strong>${esc(r.name)}${r.kind === "circle" ? " — رسالة عامة" : ""}</strong>
        <small>${esc(r.text ? r.text.slice(0, 60) : "لا رسائل بعد")}</small>
      </span>
      <span class="tcv-end">
        ${r.ts ? `<span class="tcv-time">${esc(timeAgo(r.ts))}</span>` : ""}
        ${r.unread ? `<b class="tcv-dot">${toArabicDigits(r.unread)}</b>` : ""}
      </span>
    </button>`).join("");
}

function tchatList() {
  /* من كان على الفلتر المرفوع في جلسةٍ مفتوحة يعود إلى «الكل»، فلا يبقى
     على تصفيةٍ لا رقاقةَ لها ولا سبيلَ للخروج منها. */
  const FILTERS = chatFilters();
  if (!FILTERS.some(f => f[0] === TCHAT.filter)) TCHAT.filter = "all";

  const chips = FILTERS.map(([k, h]) =>
    `<button type="button" class="tcf-chip${TCHAT.filter === k ? " on" : ""}"
      onclick="window.tchatFilter('${k}')">${esc(h)}
      <b>${toArabicDigits(tchatCount(k))}</b></button>`).join("");

  return `<div class="card tcv-card">
    <div class="tcv-top">
      <span class="tcv-ttl">${ic("chat", 19)} الرسائل</span>
      ${tchatCount("unread")
        ? `<span class="tcv-top-dot">${toArabicDigits(tchatCount("unread"))}</span>` : ""}
    </div>

    <div class="tcv-wrap">
      <div class="tcv-srch">${ic("search", 17)}
        <input type="search" value="${esc(TCHAT.q || "")}"
          placeholder="ابحث في الحلقات والطلاب"
          oninput="window.tchatSearch(this.value)"></div>

      <div class="tcf-row">${chips}</div>

      <div class="tcv-lbl">الحديثة</div>
      <div class="tcv-list" id="tcvList">${tchatRows()}</div>
    </div>
  </div>`;
}

/* بريدُ المُراسَل: قاعدةُ Firestore تشترط toEmail نصّاً في الإنشاء، وكان
   الإرسالُ يكتب toId وحدَه فتردُّه القاعدة. يُلتمس من حساب الطالب، وإلا
   يُكتب نصّاً فارغاً فيمرّ الإنشاء ويبقى السجلُّ عند صاحبه. */
/* (٧٢٠) بريدُ المستلِم كما يدخل به — فقاعدةُ site_messages لا تُقرئه إلا ما toEmail فيه بريدُ
   جلسته. وبريدُ الجلسة هو loginEmail في ملفّه: حقيقيٌّ أو {رقم الهوية}@mirath.id. وكان:
   • للمعلّم: لا شيء (kind !== "student") فيُكتب toEmail من t.email الفارغ في سجلّه —
     «لا أستطيع أن أراسله»: الرسالةُ تُحفظ ولا يقرؤها المعلّمُ أبداً.
   • للطالب: email || username — وحسابُ رقم الهوية بريدُه فارغ واسمُه أرقامٌ لا بريد. */
/* (٧٢١) بريدُ جلسة الحساب كما يدخل به: loginEmail المحفوظ عند الإنشاء (أو بعد الترحيل إلى
   رقم الهوية)، ثمّ البريدُ للحسابات القديمة، ثمّ {رقم الهوية}@mirath.id. وقاعدةُ site_messages
   لا تُقرئ غيرَ الإدارة إلا ما toEmail فيه هذا البريد */
function loginMailOf(u) {
  if (!u) return "";
  const un = String(u.username || "").replace(/[^0-9]/g, "");
  return String(u.loginEmail || u.email || (un ? un + "@mirath.id" : "")).toLowerCase();
}
/* بريدُ الدخول لمعرّف حسابٍ أو سجلّ — وإلا البريدُ المعطى كما كان */
function loginMailById(id, fallback) {
  const us = dbArr("users");
  const u = id ? us.find(x => x && (String(x.uid || "") === String(id) || String(x.id) === String(id))) : null;
  return loginMailOf(u) || String(fallback || "").toLowerCase();
}
function tchatMail(kind, id) {
  try {
    const users = cur("users") || [];
    const mailOf = loginMailOf;
    if (kind === "teacher") {
      const t = (cur("teachers") || []).find(x => String(x.id) === String(id));
      if (!t) return "";
      const un = String(t.username || "").toLowerCase();
      const u = users.find(x => x && ((t.uid && String(x.uid || x.id) === String(t.uid)) ||
        (un && (String(x.username || "").toLowerCase() === un || String(x.email || "").toLowerCase() === un ||
                String(x.loginEmail || "").toLowerCase() === un))));
      return mailOf(u) || (un.indexOf("@") > 0 ? un : String(t.email || "").toLowerCase());
    }
    if (kind !== "student") return "";
    const st = (cur("students") || []).find(x => String(x.id) === String(id));
    if (!st) return "";
    const u = users.find(x => x &&
      (String(x.uid || "") === String(st.uid || "") ||
       String(x.studentId || "") === String(st.id)));
    return mailOf(u) || String((u && u.username) || st.email || "").toLowerCase();
  } catch (e) { return ""; }
}

/* صورةُ المُراسَل في الترويسة والصفوف: صورتُه إن وُجدت، وإلا أيقونةٌ
   للإدارة والحلقة، وإلا أوّلُ حروف اسمه. */
function tchatAvatar(kind, id, name, size) {
  if (kind === "admin")  return ic("shield", size || 19);
  if (kind === "circle") return ic("book", size || 19);
  if (kind === "teacher") {
    const t = (cur("teachers") || []).find(x => String(x.id) === String(id));
    if (t && t.photo) return `<img src="${esc(t.photo)}" alt="">`;
    return ic("teacher", size || 19);
  }
  try {
    const st = (cur("students") || []).find(x => String(x.id) === String(id));
    if (st && st.photo) return `<img src="${esc(st.photo)}" alt="">`;
  } catch (e) { softFail("tchatAvatar", e); }
  return esc(initials(name || ""));
}

/* بعد كلّ رسم: التمريرُ إلى آخر رسالة، وتبديلُ زرّ الصوت بالإرسال */
function tchatAfterMount() {
  if (!STATE || STATE.page !== "chat" || STATE.iface !== "teacher") return;
  const box = document.getElementById("tchBody");
  if (box) box.scrollTop = box.scrollHeight;

  const inp = document.getElementById("tchText");
  const go  = document.getElementById("tchGo");
  if (!inp || !go) return;
  const sync = () => {
    if (TCHREC.on) { tchatRecPaint(); return; }
    const has = String(inp.value || "").trim().length > 0;
    go.classList.toggle("ready", has);
    go.title = has ? "إرسال" : "تسجيل صوتي";
    go.innerHTML = has ? ic("send", 18) : ic("mic", 18);
  };
  if (!inp.dataset.wired) { inp.dataset.wired = "1"; inp.addEventListener("input", sync); }
  sync();
}
window.tchatAfterMount = tchatAfterMount;

/* =========================================================================
   وسائطُ الرسالة: صوتٌ وصورةٌ وملف
   -------------------------------------------------------------------------
   كان زرّا الكاميرا والإرفاق يقولان «غير متاحٍ بعد». والوسطُ يُحفظ في مستند
   الرسالة نفسِه حقلاً مستقلّاً مرمَّزاً base64 — كالصوت — بلا Firebase Storage
   ولا تغييرٍ في قواعد Firestore، ونصُّ الرسالة وصفٌ قصيرٌ لأنّ القاعدةَ تشترط
   text غيرَ فارغ.

   ورسمُ الوسائط دالّةٌ واحدةٌ تُنادى في كلّ موضعٍ تُعرَض فيه الرسالة: فقاعةُ
   محادثة المعلّم، ونافذةُ الرسالة من جرس الرسائل لكلّ الأدوار، وشاشةُ وليّ
   الأمر — فلا ثلاثةُ رسومٍ تتفرّق.

   وحدُّ الحجم ٦٠٠ ك.ب بعد الترميز لأنّ حدَّ المستند في Firestore ميغابايتٌ
   واحد. والصورةُ تُصغَّر في المتصفّح قبل الإرسال، فصورةُ الجوّال اليومَ
   أضعافُ الحدّ — تُصغَّر ولا تُردّ.
   ========================================================================= */
const TCHPICK_MAX_B64 = 600 * 1024;
const TCHPICK_MAX_RAW = 430 * 1024;
const TCHPICK_IMG_MAX = 1280;

/* حجمُ الملفّ نصّاً عربيّاً */
function msgSizeText(n) {
  const b = Number(n) || 0;
  if (b <= 0) return "";
  if (b < 1024) return toArabicDigits(b) + " بايت";
  if (b < 1024 * 1024) return toArabicDigits(Math.round(b / 1024)) + " ك.ب";
  return toArabicDigits((b / 1048576).toFixed(1)) + " م.ب";
}
window.msgSizeText = msgSizeText;

function msgMediaHTML(m) {
  if (!m) return "";
  let out = "";

  if (m.audio) {
    out += `<span class="tch-aud">${ic("mic", 14)}
      <audio controls preload="metadata" src="${esc(m.audio)}"></audio>
      ${m.audioSec ? `<i>${tchatRecClock(m.audioSec)}</i>` : ""}</span>`;
  }

  if (m.image) {
    out += `<a class="msg-img" href="${esc(safeUrl(m.image))}" target="_blank"
      rel="noopener" title="فتحُ الصورة"><img src="${esc(safeUrl(m.image))}" alt="صورة"></a>`;
  }

  if (m.file) {
    out += `<a class="msg-file" href="${esc(safeUrl(m.file))}"
      download="${esc(m.fileName || "مرفق")}">${ic("clip", 15)}
      <span><strong>${esc(m.fileName || "مرفق")}</strong>${
        m.fileSize ? `<i>${esc(msgSizeText(m.fileSize))}</i>` : ""}</span>${
        ic("download", 15)}</a>`;
  }

  return out;
}
window.msgMediaHTML = msgMediaHTML;

/* حقلُ الاختيار واحدٌ يُعاد استعمالُه، ويُنشأ عند أوّل حاجةٍ لا في الرسم */
function tchatPickEl() {
  let el = document.getElementById("tchFile");
  if (el) return el;
  el = document.createElement("input");
  el.type = "file"; el.id = "tchFile"; el.style.display = "none";
  el.addEventListener("change", function () {
    const f = el.files && el.files[0];
    const mode = el.getAttribute("data-mode") || "file";
    el.value = "";
    if (f) tchatPickTake(f, mode);
  });
  document.body.appendChild(el);
  return el;
}

window.tchatPickImage = function () {
  const el = tchatPickEl();
  el.setAttribute("data-mode", "image");
  el.accept = "image/*";
  el.setAttribute("capture", "environment");
  el.click();
};

window.tchatPickFile = function () {
  const el = tchatPickEl();
  el.setAttribute("data-mode", "file");
  el.accept = "";
  el.removeAttribute("capture");
  el.click();
};

function tchatPickTake(f, mode) {
  if (!f) return;
  const isImg = mode === "image" ||
    String(f.type || "").indexOf("image/") === 0;
  if (isImg) { tchatShrink(f); return; }

  if (f.size > TCHPICK_MAX_RAW) {
    showToast("المرفقُ أكبرُ من الحدّ — أقصاه ٤٣٠ ك.ب", "warn"); return;
  }
  const fr = new FileReader();
  fr.onload = function () {
    const d = String(fr.result || "");
    if (!d || d.length > TCHPICK_MAX_B64) {
      showToast("المرفقُ أكبرُ من الحدّ المسموح", "warn"); return;
    }
    window.tchatSend({ text: "ملف: " + String(f.name || "مرفق"),
      fields: { file: d, fileName: String(f.name || "مرفق"),
                fileType: String(f.type || ""), fileSize: Number(f.size) || 0 } });
  };
  fr.onerror = function () { showToast("تعذّر قراءةُ المرفق", "warn"); };
  fr.readAsDataURL(f);
}

function tchatShrink(f) {
  const url = URL.createObjectURL(f);
  const img = new Image();

  img.onload = function () {
    const big = Math.max(img.width, img.height) || 1;
    const k = Math.min(1, TCHPICK_IMG_MAX / big);
    const cv = document.createElement("canvas");
    cv.width  = Math.max(1, Math.round(img.width  * k));
    cv.height = Math.max(1, Math.round(img.height * k));
    try { cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); }
    catch (e) { URL.revokeObjectURL(url); showToast("تعذّر تصغيرُ الصورة", "warn"); return; }
    URL.revokeObjectURL(url);

    let q = 0.72, out = cv.toDataURL("image/jpeg", q);
    while (out.length > TCHPICK_MAX_B64 && q > 0.34) {
      q -= 0.1; out = cv.toDataURL("image/jpeg", q);
    }
    if (out.length > TCHPICK_MAX_B64) {
      showToast("الصورةُ أكبرُ من الحدّ بعد التصغير", "warn"); return;
    }
    window.tchatSend({ text: "صورة", fields: { image: out } });
  };

  img.onerror = function () {
    URL.revokeObjectURL(url);
    showToast("تعذّر قراءةُ الصورة", "warn");
  };
  img.src = url;
}
window.tchatPickTake = tchatPickTake;
window.tchatShrink = tchatShrink;

/* =========================================================================
   التسجيلُ الصوتيُّ في المحادثة
   -------------------------------------------------------------------------
   كان زرُّ الميكروفون يقول «غير متاحٍ بعد». والتسجيلُ هنا بـ MediaRecorder
   في المتصفّح، والمقطعُ يُحفظ في سجلّ الرسالة نفسِه حقلاً مستقلّاً (audio)
   مرمَّزاً base64 — بلا Firebase Storage ولا تغييرٍ في قواعد Firestore:
   الرسالةُ تبقى مستنداً واحداً في site_messages، ونصُّها «رسالة صوتية»
   لأنّ القاعدةَ تشترط text غيرَ فارغ.

   وحدُّ المدّة دقيقةٌ وحدُّ الحجم ٦٠٠ ك.ب بعد الترميز، لأنّ حدَّ المستند
   في Firestore ميغابايتٌ واحد — فالطويلُ يُردّ قبل الكتابة ولا يُكتب نصفُه.
   ========================================================================= */
const TCHREC = { on: false, t0: 0, sec: 0, timer: 0, mr: null,
                 chunks: [], bytes: 0, stream: null, cancel: false };
const TCHREC_MAX_SEC = 60;
const TCHREC_MAX_B64 = 600 * 1024;
/* الحدُّ الخامُ قبل الترميز: base64 يكبر بالثلث، فهذا يقع تحت حدِّ الترميز
   أعلاه. ويُوقف التسجيلُ بالحجم كما يُوقف بالمدّة — فلا يسجّل المعلّم
   دقيقةً كاملةً ثمّ يُردّ عليه المقطع. */
const TCHREC_MAX_RAW = 430 * 1024;

/* المدّةُ بصيغة د:ثث بأرقامٍ عربية */
function tchatRecClock(sec) {
  const n = Math.max(0, Math.floor(Number(sec) || 0));
  return toArabicDigits(Math.floor(n / 60)) + ":" +
         toArabicDigits(String(n % 60).padStart(2, "0"));
}

/* أوّلُ ترميزٍ يدعمه المتصفّح — سفاري لا يعرف webm */
function tchatRecMime() {
  if (!window.MediaRecorder) return "";
  const want = ["audio/webm;codecs=opus", "audio/webm",
                "audio/mp4", "audio/ogg;codecs=opus"];
  if (!MediaRecorder.isTypeSupported) return "";
  for (let i = 0; i < want.length; i++) {
    if (MediaRecorder.isTypeSupported(want[i])) return want[i];
  }
  return "";
}

/* شريطُ التسجيل: نقطةٌ حمراء ومؤقّتٌ وزرُّ إلغاء، يحلُّ محلَّ حقل الكتابة
   ولا يحذفه — يُخفى ويعود كما كان عند الانتهاء. */
function tchatRecPaint() {
  const wrap = document.querySelector(".tch-send");
  if (!wrap) return;
  const go  = document.getElementById("tchGo");
  const inw = wrap.querySelector(".tch-in-wrap");

  let bar = document.getElementById("tchRec");
  if (TCHREC.on && !bar) {
    bar = document.createElement("span");
    bar.id = "tchRec"; bar.className = "tch-rec";
    bar.innerHTML = `<i class="tch-rec-dot"></i><b id="tchRecT"></b>
      <button type="button" class="tch-rec-x" title="إلغاء"
        onclick="window.tchatRecCancel()">${ic("x", 16)}</button>`;
    if (inw) wrap.insertBefore(bar, inw); else wrap.appendChild(bar);
  }
  if (!TCHREC.on && bar) bar.remove();
  if (inw) inw.style.display = TCHREC.on ? "none" : "";

  if (go) {
    go.classList.toggle("ready", TCHREC.on);
    go.title = TCHREC.on ? "إرسال التسجيل" : "تسجيل صوتي";
    go.innerHTML = TCHREC.on ? ic("send", 18) : ic("mic", 18);
  }
  const el = document.getElementById("tchRecT");
  if (el) el.textContent = tchatRecClock(TCHREC.sec);
}
window.tchatRecPaint = tchatRecPaint;

window.tchatRecToggle = function () {
  if (TCHREC.on) { tchatRecStop(false); return; }
  tchatRecStart();
};

window.tchatRecCancel = function () { if (TCHREC.on) tchatRecStop(true); };

function tchatRecStart() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia ||
      !window.MediaRecorder) {
    showToast("التسجيلُ الصوتيُّ غيرُ مدعومٍ في هذا المتصفّح", "warn"); return;
  }

  navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
    const mime = tchatRecMime();
    let mr;
    try { mr = mime ? new MediaRecorder(stream, { mimeType: mime })
                    : new MediaRecorder(stream); }
    catch (e) { mr = new MediaRecorder(stream); }

    TCHREC.on = true; TCHREC.cancel = false; TCHREC.chunks = []; TCHREC.bytes = 0;
    TCHREC.mr = mr; TCHREC.stream = stream;
    TCHREC.sec = 0; TCHREC.t0 = Date.now();

    mr.ondataavailable = function (e) {
      if (e && e.data && e.data.size) {
        TCHREC.chunks.push(e.data);
        TCHREC.bytes += e.data.size;
      }
    };

    mr.onstop = function () {
      const was  = TCHREC.cancel;
      const secs = TCHREC.sec;
      const blob = new Blob(TCHREC.chunks, { type: mr.mimeType || "audio/webm" });

      ((TCHREC.stream && TCHREC.stream.getTracks && TCHREC.stream.getTracks()) || [])
        .forEach(function (tr) { try { tr.stop(); } catch (e) { softFail("onstop", e); } });

      if (TCHREC.timer) { clearInterval(TCHREC.timer); TCHREC.timer = 0; }
      TCHREC.on = false; TCHREC.mr = null; TCHREC.stream = null; TCHREC.chunks = [];
      tchatRecPaint();

      if (was || !blob.size) return;
      if (secs < 1) { showToast("التسجيلُ قصيرٌ جدّاً", "warn"); return; }

      const fr = new FileReader();
      fr.onload  = function () { tchatVoiceSend(String(fr.result || ""), secs); };
      fr.onerror = function () { showToast("تعذّر قراءةُ التسجيل", "warn"); };
      fr.readAsDataURL(blob);
    };

    /* ثانيةٌ لكلّ قطعة: بها يُعرَف الحجمُ المتراكم أثناء التسجيل لا بعده */
    mr.start(1000);
    TCHREC.timer = setInterval(function () {
      TCHREC.sec = Math.floor((Date.now() - TCHREC.t0) / 1000);
      tchatRecPaint();
      if (TCHREC.sec >= TCHREC_MAX_SEC) {
        showToast("انتهى حدُّ الدقيقة — أُرسل التسجيل", "info");
        tchatRecStop(false); return;
      }
      if (TCHREC.bytes >= TCHREC_MAX_RAW) {
        showToast("بلغ التسجيلُ الحدَّ المسموح — أُرسل", "info");
        tchatRecStop(false);
      }
    }, 250);
    tchatRecPaint();

  }).catch(function () {
    showToast("لم يُسمح باستخدام الميكروفون", "warn");
  });
}
window.tchatRecStart = tchatRecStart;

function tchatRecStop(cancel) {
  TCHREC.cancel = !!cancel;
  if (TCHREC.timer) { clearInterval(TCHREC.timer); TCHREC.timer = 0; }
  if (TCHREC.mr && TCHREC.mr.state !== "inactive") {
    try { TCHREC.mr.stop(); } catch (e) { softFail("tchatRecStop", e); }
  } else {
    ((TCHREC.stream && TCHREC.stream.getTracks && TCHREC.stream.getTracks()) || [])
      .forEach(function (tr) { try { tr.stop(); } catch (e) { softFail("tchatRecStop", e); } });
    TCHREC.on = false; TCHREC.mr = null; TCHREC.stream = null;
    tchatRecPaint();
  }
}
window.tchatRecStop = tchatRecStop;

/* الإرسالُ بمسار tchatSend نفسِه: الصلاحيّاتُ والمستقبِلون وبوّابةُ
   الكتابة persistSet كما هي — ولا شيءَ يُكتب إن تجاوز الحدّ. */
function tchatVoiceSend(dataUrl, secs) {
  if (!dataUrl) return;
  if (String(dataUrl).length > TCHREC_MAX_B64) {
    showToast("التسجيلُ أكبرُ من الحدّ المسموح — سجّل مقطعاً أقصر", "warn");
    return;
  }
  window.tchatSend({ text: "رسالة صوتية",
    fields: { audio: String(dataUrl), audioSec: Number(secs) || 0 } });
}
window.tchatVoiceSend = tchatVoiceSend;

/* الأزرارُ التي لا نظامَ لها في المشروع تقول ذلك بدل أن تصمت */
window.tchatSoon = function (what) {
  showToast((what || "هذه الميزة") + " غير متاحٍ بعد في النظام", "info");
};

/* زرُّ الطرف: صوتٌ حين يخلو الحقل، وإرسالٌ حين يُكتب فيه */
window.tchatGo = function () {
  const inp = document.getElementById("tchText");
  const has = inp && String(inp.value || "").trim().length > 0;
  if (has) { window.tchatSend(); return; }
  window.tchatRecToggle();
};

/* علامةُ القراءة للصادر: ✓ أُرسلت، ✓✓ قُرئت — وهي حالةٌ حقيقيّةٌ في السجلّ */
function tchatTick(m) {
  return m && m.read
    ? `<i class="tch-tick on">${ic("checkDouble", 13)}</i>`
    : `<i class="tch-tick">${ic("check", 13)}</i>`;
}

/* صفحةُ المحادثة — ترويسةٌ وخلفيةٌ هادئةٌ وفقاعاتٌ وشريطُ كتابةٍ ثابت */
function teacherChat() {
  if (!TCHAT.kind) tchatRestore();
  if (!TCHAT.kind) { go("messages"); return ""; }

  const u = (STATE && STATE.user) || {};
  const me = String(u.uid || u.id || "");
  const ms = tchatMsgs(TCHAT.kind, TCHAT.id);

  const body = ms.length
    ? `<div class="tch-msgs">${ms.map(m => {
        const mine = String(m.fromUid || m.fromId || "") === me;
        return `<div class="tch-b ${mine ? "me" : "you"}">
          ${!mine && m.fromName ? `<strong>${esc(m.fromName)}</strong>` : ""}
          ${m.audio || m.image || m.file
            ? msgMediaHTML(m)
            : `<span>${esc(m.text || "")}</span>`}
          <small>${esc(timeAgo(m.ts))}${mine ? tchatTick(m) : ""}</small>
        </div>`;
      }).join("")}</div>`
    : `<div class="tch-start">
        <span class="tch-kind">تجويد</span>
        <div class="tch-aya">(وَرَتِّلِ ٱلْقُرْءَانَ تَرْتِيلًا)</div>
        <div class="tch-sep"><i></i></div>
        <div class="tch-note">ابدأ المحادثة — لم تُرسل أي رسائل بعد</div>
        <div class="tch-sep"></div>
        <div class="tch-hamd">الحمد لله رب العالمين</div>
      </div>`;

  return `<div class="page tch-page">
    <div class="tch-bar">
      <button type="button" class="tch-back" onclick="window.tchatBack()"
        title="رجوع">${ic("arrowLeft", 20)}</button>
      <span class="tch-who">
        <strong>${esc(TCHAT.name || "محادثة")}</strong>
        <span class="tch-av">${tchatAvatar(TCHAT.kind, TCHAT.id, TCHAT.name, 20)}</span>
      </span>
    </div>

    <div class="tch-body" id="tchBody">${body}</div>

    <div class="tch-send">
      <button type="button" class="tch-go" id="tchGo" title="تسجيل صوتي"
        onclick="window.tchatGo()">${ic("mic", 18)}</button>
      <span class="tch-in-wrap">
        <button type="button" class="tch-ic" title="صورة"
          onclick="window.tchatPickImage()">${ic("camera", 17)}</button>
        <input id="tchText" class="tch-in" placeholder="مراسلة"
          onkeydown="if(event.key==='Enter')window.tchatSend()">
        <button type="button" class="tch-ic" title="إرفاق"
          onclick="window.tchatPickFile()">${ic("clip", 17)}</button>
      </span>
    </div>
  </div>`;
}

/* الإرسالُ من صفحة الدردشة — بالسجلّ نفسِه الذي تكتبه شاشةُ الرسائل */
window.tchatSend = function (xtra) {
  const me0 = (STATE && STATE.user) || {};
  const role0 = String(me0.role || "");
  /* كان الإرسالُ يقف على سجلّ المعلّم، فلا يرسل غيرُه شيئاً. صار اسمُ
     المرسِل من سجلّه إن كان معلّماً، وإلا من حسابه. */
  const t = myTeacherRecord();
  if (role0 === "teacher" && !t) return;

  /* xtra: حمولةٌ جاهزةٌ لا تأتي من حقل الكتابة — كالرسالة الصوتية. ونصُّها
     لازمٌ لأنّ قاعدةَ site_messages تشترط text غيرَ فارغ. ومسارُ الإرسال
     واحدٌ لا طريقَ ثانيةً للكتابة: الصلاحيّاتُ والمستقبِلون كما هم. */
  const txt = (xtra && xtra.text) || (val("#tchText") || "").trim();
  if (!txt) { showToast("اكتب نصّ الرسالة", "warn"); return; }

  const u = (STATE && STATE.user) || {};
  const base = Object.assign({
    kind: role0 || "user",
    fromUid: String(u.uid || u.id || ""),
    fromName: (t && t.name) || u.name || "—",
    fromRole: role0,
    /* (٧٢٠) بريدُ المرسِل: به وحدَه يقرأ غيرُ الإدارة ما أرسله (readMine: fromEmail) —
       وبدونه تختفي رسائلُ المعلّم من محادثته بعد التحديث كأنّها لم تُرسل.
       والقاعدةُ تشترطه بريدَ الجلسة إن كُتب، وهو كذلك */
    fromEmail: String(u.email || "").toLowerCase(),
    title: "محادثة", text: txt, ts: Date.now(), read: false
  }, (xtra && xtra.fields) || {});
  if (!Array.isArray(DB.site_messages)) DB.site_messages = [];

  let sent = 0;
  if (TCHAT.kind === "admin") {
    /* (S14) كالرسالة العامة ومراسلة الطلاب: الخادمُ يرفضها بلا المفتاح، فلا تُعرض «أُرسلت» */
    if (role0 === "teacher" && !teacherCan("msgAdmin")) {
      showToast("صلاحيةُ مراسلة الإدارة غيرُ مفعَّلةٍ لحسابك", "warn"); return;
    }
    const rec = Object.assign({ id: "tc" + Date.now(), toRole: "admin", toEmail: "" }, base);
    DB.site_messages.push(rec);
    try { persistSet("site_messages", rec); } catch (e) { console.warn("persistSet:", e); }
    sent = 1;

  } else if (TCHAT.kind === "teacher") {
    const tt = (cur("teachers") || []).find(x => String(x.id) === String(TCHAT.id));
    const rec = Object.assign({
      id: "tc" + Date.now(),
      toTeacherId: String(TCHAT.id),
      toId: String((tt && (tt.uid || tt.id)) || TCHAT.id),
      toEmail: tchatMail("teacher", TCHAT.id) || String((tt && tt.email) || "").toLowerCase()
    }, base);
    DB.site_messages.push(rec);
    try { persistSet("site_messages", rec); } catch (e) { console.warn("persistSet:", e); }
    sent = 1;

  } else if (TCHAT.kind === "circle") {
    if (role0 === "teacher" && !teacherCan("msgCircle")) {
      showToast("صلاحيةُ الرسالة العامة غيرُ مفعَّلةٍ لحسابك", "warn"); return;
    }
    (cur("students") || []).filter(x => x && String(x.circleId || "") === String(TCHAT.id) &&
      x.status !== "متوقف").forEach((st, i) => {
      const rec = Object.assign({
        id: "tc" + Date.now() + "-" + i, toId: String(st.uid || st.id),
        toEmail: tchatMail("student", st.id),
        studentId: String(st.id), student: st.name || "",
        circleId: String(st.circleId || ""), circleMsg: true
      }, base);
      DB.site_messages.push(rec);
      try { persistSet("site_messages", rec); } catch (e) { console.warn("persistSet:", e); }
      sent++;
    });

  } else {
    if (role0 === "teacher" && !teacherCan("msgStudents")) {
      showToast("صلاحيةُ مراسلة الطلاب غيرُ مفعَّلةٍ لحسابك", "warn"); return;
    }
    const st = (cur("students") || []).find(x => String(x.id) === String(TCHAT.id));
    if (!st) { showToast("الطالب غير موجود", "warn"); return; }
    const rec = Object.assign({
      id: "tc" + Date.now(), toId: String(st.uid || st.id),
      toEmail: tchatMail("student", st.id),
      studentId: String(st.id), student: st.name || "",
      circleId: String(st.circleId || "")
    }, base);
    DB.site_messages.push(rec);
    try { persistSet("site_messages", rec); } catch (e) { console.warn("persistSet:", e); }
    sent = 1;
  }

  if (!sent) { showToast("لا مستقبِلَ لهذه المحادثة", "warn"); return; }
  mount();
};

function teacherMessages() {
  const u0 = (STATE && STATE.user) || {};
  const r0 = String(u0.role || "");
  const t = myTeacherRecord();
  /* المعلّمُ وحدَه يحتاج سجلَّه لتُعرَف حلقاتُه؛ وغيرُه يدخل الشاشةَ نفسَها */
  if (r0 === "teacher" && !t) {
    return `<div class="page">${pageHead("المحادثات", "")}
      <div class="card">${emptyState("لم يُربط حسابك بسجلّ معلّم",
        "راجع الإدارة لربط حسابك، فتظهر حلقاتُك وطلابُك.")}</div></div>`;
  }
  /* الطالبُ ووليُّ أمره: المراسلةُ إذنٌ من الإدارة */
  if ((r0 === "student" || r0 === "parent") && !stuChatTargets().length) {
    return `<div class="page">${pageHead("المحادثات", "")}
      <div class="card">${emptyState("المراسلةُ موقوفة",
        "أوقفت الإدارةُ المراسلةَ من التطبيق. راجع إدارةَ مجمّعك.")}</div></div>`;
  }

  const inbox = myMessages();
  const kids = tmsgKids();

  const rows = inbox.length
    ? inbox.slice(0, 30).map(m => `<div class="msg-row${m.read ? "" : " unread"}">
        <div class="msg-top">
          <strong>${esc(m.title || m.fromName || "رسالة")}</strong>
          <span class="muted">${timeAgo(m.ts)}</span>
        </div>
        <div class="msg-body">${esc(m.text || "")}</div>
      </div>`).join("")
    : emptyState("لا رسائل بعد", "ما يصلك من أولياء الأمور أو الإدارة يظهر هنا.");

  /* الإدارة وجهةٌ بلا اختيار: تصل المشرفَ والمدير، والحلقةُ تُختار بنفسها */
  const tabs = tmsgTabs();
  if (r0 === "teacher" && !tabs.length) {
    return `<div class="page">${pageHead("المحادثات", esc((t && t.name) || ""))}
      <div class="card">${emptyState("لا محادثاتٍ متاحةٌ لحسابك",
        "صلاحياتُ المراسلة غيرُ مفعَّلةٍ — راجع الإدارة.")}</div></div>`;
  }
  if (tabs.length && !tabs.some(x => x[0] === TMSG.to)) TMSG.to = tabs[0][0];
  const needPick = TMSG.to !== "admin" && TMSG.to !== "circle";

  return `<div class="page">
    ${/* الشاشةُ محادثاتٌ وحدَها بطلبٍ صريح: «لا أريد الشكل الخارجي
          للمحادثات». وقسما «رسالة جديدة» و«ما وصلك» رُفعا من الرسم
          ودوالُّهما (tmsgTabs · tmsgRender · tmsgSend · myMessages)
          باقيةٌ في مكانها، والمراسلةُ تتمّ من داخل المحادثة. */ ""}
    ${tchatList()}
  </div>`;
}

/* المنتقي يُرسم بعد الرسم: عناصرُه غير موجودةٍ قبله */
document.addEventListener("click", function (e) {
  const t = e.target && e.target.closest && e.target.closest(".fac-tab");
  if (t) setTimeout(function () {
    tmsgRender();
  }, 0);
});

window.tmsgSend = function () {
  const t = myTeacherRecord();
  if (!t) return;

  const txt = (val("#tmText") || "").trim();
  if (!txt) { showToast("اكتب نصّ الرسالة", "warn"); return; }

  const title = (val("#tmTitle") || "").trim() ||
    (TMSG.to === "admin" ? "رسالة من معلّم" : "رسالة من معلّمك");

  const u = (STATE && STATE.user) || {};
  const base = {
    kind: "teacher",
    fromUid: String(u.uid || u.id || ""),
    fromName: t.name || u.name || "المعلّم",
    title, text: txt,
    ts: Date.now(), read: false
  };

  let sent = 0;

  /* (٦٠٢) كلُّ رسالةٍ تُحفظ وتنتظر الخادم: المرفوضةُ تخرج من الذاكرة ولا يُرسل تنبيهُها،
     ولا يُعلن «أُرسلت» ولا يُمسح النصّ إلا إن قُبلت كلُّها */
  const _jobs = [];
  let _bad = 0;
  const _send = (rec, after) => Promise.resolve(persistSet("site_messages", rec)).then(ok => {
    if (ok === false) {
      const k = DB.site_messages.indexOf(rec); if (k > -1) DB.site_messages.splice(k, 1);
      _bad++; return false;
    }
    sent++; after(); return true;
  });
  if (TMSG.to === "admin") {
    const rec = Object.assign({ id: "tm" + Date.now(), toRole: "admin" }, base);
    if (!Array.isArray(DB.site_messages)) DB.site_messages = [];
    DB.site_messages.push(rec);
    _jobs.push(_send(rec, () => {
      try {
        pushNotif({
          key: "tmsg|" + rec.id, toRole: "admin",
          title: "رسالة من معلّم",
          text: (t.name || "معلّم") + ": " + txt.slice(0, 60) + (txt.length > 60 ? "…" : ""),
          type: "info", label: "رسالة"
        });
      } catch (e) { softFail("tmsgSend", e); }
    }));

  } else {
    /* الرسالةُ العامة للحلقة: مستقبلوها طلابُها جميعاً — بصلاحية msgCircle */
    let picks = TMSG.picked;
    if (TMSG.to === "circle") {
      if (!teacherCan("msgCircle")) {
        showToast("صلاحيةُ الرسالة العامة غيرُ مفعَّلةٍ لحسابك", "warn"); return;
      }
      const cid = tmsgCircleId();
      picks = (cur("students") || []).filter(x => x &&
        String(x.circleId || "") === String(cid) && x.status !== "متوقف").map(x => String(x.id));
      if (!picks.length) { showToast("لا طلابَ في الحلقة", "warn"); return; }
    } else if (!teacherCan("msgStudents")) {
      showToast("صلاحيةُ مراسلة الطلاب غيرُ مفعَّلةٍ لحسابك", "warn"); return;
    }
    if (!picks.length) { showToast("اختر طالباً واحداً على الأقلّ", "warn"); return; }

    picks.forEach((sid, i) => {
      const st = (cur("students") || []).find(x => String(x.id) === String(sid));
      if (!st) return;

      /* إلى وليّ الأمر: يُلتمس حسابُه من ربطه بالطالب */
      let toId = String(st.uid || st.id);
      if (TMSG.to === "parent") {
        const pu = (cur("users") || []).find(x =>
          x && x.role === "parent" && (
            String(x.studentId || "") === String(st.id) ||
            (Array.isArray(x.studentIds) && x.studentIds.indexOf(String(st.id)) > -1)));
        toId = pu ? String(pu.uid || pu.id) : "";
      }

      const rec = Object.assign({
        id: "tm" + Date.now() + "-" + i,
        toId,
        studentId: String(st.id), student: st.name || "",
        circleId: String(st.circleId || ""),
        forParent: TMSG.to === "parent",
        /* وسمُ الرسالة العامة: تُعرف في السجلّ أنّها للحلقة لا لفرد */
        circleMsg: TMSG.to === "circle"
      }, base);

      if (!Array.isArray(DB.site_messages)) DB.site_messages = [];
      DB.site_messages.push(rec);
      _jobs.push(_send(rec, () => {
        /* الوجهةُ في التنبيه: بالمعرّف إن وُجد، وإلا بالطالب فيصله ووليَّه */
        try {
          pushNotif(Object.assign({
            key: "tmsg|" + rec.id,
            title, text: txt.slice(0, 70) + (txt.length > 70 ? "…" : ""),
            type: "info", label: "رسالة"
          }, toId ? { toId } : { studentId: String(st.id) }));
        } catch (e) { softFail("tmsgSend", e); }
      }));
    });
  }

  return Promise.all(_jobs).then(() => {
    /* ما رُفض: يبقى النصُّ والاختيار ليُعاد الإرسال، ولا يُعلن «أُرسلت» */
    if (_bad) { mount(); return false; }
    const tt = document.getElementById("tmText"); if (tt) tt.value = "";
    const th = document.getElementById("tmTitle"); if (th) th.value = "";
    TMSG.picked = [];

    showToast("أُرسلت إلى " + toArabicDigits(sent) +
      (TMSG.to === "admin" ? " جهة" : sent === 1 ? " مستلم" : " مستلمين"), "success");
    mount();
    return true;
  });
};

/* =========================================================================
   تنبيهاتُ المعلّم — خانةٌ في أعلى واجهته
   -------------------------------------------------------------------------
   تلقائيةٌ من النظام عند كلّ إجراءٍ إداريٍّ يمسّ المعلّمَ أو حلقتَه أو
   طلابَه. والأنواعُ في جدولٍ واحد (NOTIF_KINDS): إضافةُ نوعٍ جديدٍ سطرٌ
   فيه لا غير — وهذا ما تعنيه الوثيقةُ بأن يكون النظامُ قابلاً للتوسّع.
   ========================================================================= */
const NOTIF_KINDS = {
  studentAdded: { h: "طالب جديد",        icon: "users",       tone: "ok"   },
  passChanged:  { h: "تحديث كلمة المرور", icon: "lock",        tone: "warn" },
  circleMoved:  { h: "نقل إلى حلقة",     icon: "swap",        tone: "ok"   },
  accountEdited:{ h: "تعديل بيانات الحساب", icon: "person",   tone: "info" },
  circleEdited: { h: "تحديث بيانات الحلقة", icon: "book",     tone: "info" },
  studentEdited:{ h: "تعديل بيانات طالب",  icon: "person",     tone: "info" },
  info:         { h: "تنبيه",            icon: "bell",        tone: "info" }
};

/* كتابةُ تنبيهٍ لمستخدم — بوّابةٌ واحدة لكلّ مُنبِّهٍ في النظام */
function notifyUser(toId, kind, text, title) {
  if (!toId) return;
  const k = NOTIF_KINDS[kind] ? kind : "info";
  const rec = {
    id: "nt" + Date.now() + Math.floor(Math.random() * 1000),
    toId: String(toId), kind: k, type: k,
    title: title || NOTIF_KINDS[k].h,
    text: String(text || ""), ts: Date.now(), read: false
  };
  if (!Array.isArray(DB.notifications)) DB.notifications = [];
  DB.notifications.push(rec);
  try { persistSet("notifications", rec); } catch (e) { console.warn("persistSet:", e); }
  return rec;
}

/* تنبيهاتُ صاحب الجلسة الموجَّهةُ إليه هو — الأحدثُ أوّلاً.
   الاسمُ tchNotifs لا myNotifs: تلك قائمةٌ أخرى قائمةٌ في المشروع تجمع
   ما وُجّه إلى طلاب حلقاته، ولا تُمسّ. */
function tchNotifs() {
  const u = (STATE && STATE.user) || {};
  const keys = [String(u.id || ""), String(u.uid || ""), String(u.teacherId || "")]
    .filter(Boolean);
  const rec = myTeacherRecord();
  if (rec && rec.id) keys.push(String(rec.id));

  /* تُقرأ من DB لا من cur(): التنبيهُ معنونٌ بـ toId، وهو حصرٌ أضيقُ من
     النطاق — لا يراه إلا صاحبُه. ومصفاةُ النطاق تُسقط ما لا منشأةَ له،
     والتنبيهُ لا منشأةَ له أصلاً فكان يسقط كلُّه ولا يصل أحداً. */
  return dbArr("notifications")
    .filter(n => n && keys.indexOf(String(n.toId || "")) > -1)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

window.notifRead = function (id) {
  const n = (DB.notifications || []).find(x => String(x.id) === String(id));
  if (!n || n.read) return;
  n.read = true;
  try { persistSet("notifications", n); } catch (e) { console.warn("persistSet:", e); }
  mount();
};

window.notifReadAll = function () {
  /* (٥٨١) «عُلّمت» بعد قبول الخادم — وما رُفض يبقى غيرَ مقروء */
  const items = [];
  tchNotifs().forEach(n => { if (!n.read) { const prev = n.read; n.read = true; items.push([n, () => { n.read = prev; }]); } });
  if (!items.length) { mount(); return; }
  return saveManyOrUndo("notifications", items).then(res => {
    if (res.ok && !res.bad) showToast("عُلّمت " + toArabicDigits(res.ok) + " تنبيهاً كمقروء", "success");
    mount();
    return !res.bad;
  });
};

const NTF = { open: false };
window.notifToggle = function () { NTF.open = !NTF.open; mount(); };

function tchNotifBox() {
  const list = tchNotifs();
  const unread = list.filter(n => !n.read).length;
  const show = list.slice(0, NTF.open ? 25 : 3);

  return `<div class="ntf-box">
    <div class="ntf-head">
      <span class="ntf-ttl">${ic("bell", 18)} التنبيهات
        ${unread ? `<b class="ntf-dot">${toArabicDigits(unread)}</b>` : ""}</span>
      <div class="ntf-acts">
        ${unread ? `<button type="button" class="ntf-mini" onclick="window.notifReadAll()">تعليم الكل مقروءاً</button>` : ""}
        ${list.length > 3 ? `<button type="button" class="ntf-mini" onclick="window.notifToggle()">${
          NTF.open ? "طيّ" : "عرض الكل"}</button>` : ""}
      </div>
    </div>
    ${show.length ? `<div class="ntf-list">${show.map(n => {
      const k = NOTIF_KINDS[n.kind] || NOTIF_KINDS.info;
      return `<button type="button" class="ntf-row ${n.read ? "" : "new"} nt-${esc(k.tone)}"
        onclick="window.notifRead('${jsAttr(n.id)}')">
        <span class="ntf-ico">${ic(k.icon, 16)}</span>
        <span class="ntf-txt"><strong>${esc(n.title || k.h)}</strong>
          <small>${esc(n.text || "")}</small></span>
        <span class="ntf-time">${urqDate(n.ts)}</span>
      </button>`;
    }).join("")}</div>`
    : `<div class="ntf-empty">لا تنبيهات</div>`}
  </div>`;
}

/* =========================================================================
   تحضيرُ المعلّم نفسِه — زرٌّ صغيرٌ بجوار التنبيهات
   -------------------------------------------------------------------------
   يختار حلقتَه ثمّ يسجّل حضورَه. والسجلُّ يحمل staffId فيُفرَّق عن حضور
   الطلاب كما هو عُرفُ المشروع (attvStaff). والإحصاءُ ليس هنا بل في
   «تقرير المعلم» في الشريط السفليّ، كما نصّت الوثيقة.
   ========================================================================= */
function tchStaffId() {
  const u = (STATE && STATE.user) || {};
  const rec = myTeacherRecord();
  return String((rec && rec.id) || u.teacherId || u.id || u.uid || "");
}

function tchMyAtt(dateISO) {
  const sid = tchStaffId();
  return (cur("attendance") || []).find(a => a && a.staffId &&
    String(a.staffId) === sid && String(a.date) === String(dateISO)) || null;
}

window.tchCheckIn = function () {
  const today = todayISO();
  const mine = tchMyCircles();
  const done = tchMyAtt(today);

  /* تحضيرُ المعلّم ميلاديٌّ بطلب الإدارة — data-greg يُستثني النافذةَ كلَّها */
  openModal("تحضيري اليوم", urqDate(Date.now()),
    `<div data-greg="1">${done ? noteCard("سُجِّل حضورُك اليوم: <strong>" + esc(done.status || "—") +
        "</strong>" + (done.circleName ? " — " + esc(done.circleName) : "") +
        ". والتسجيلُ ثانيةً يستبدله.") : ""}
     <div class="form-grid">
      <div class="field full"><label>الحلقة</label>
        <select id="ciCircle">${mine.length
          ? mine.map(c => `<option value="${esc(c.id)}"${
              done && String(done.circleId) === String(c.id) ? " selected" : ""
            }>${esc(c.name || "—")}</option>`).join("")
          : `<option value="">— لا حلقاتٍ موكّلةٌ إليك —</option>`}</select></div>
      <!-- =================================================================
           «أريد حذف حالة تفاصيل التحضير»
           -----------------------------------------------------------------
           خانةُ «الحالة» رُفعت من نافذة تحضير المعلّم نفسِه: الزرُّ اسمُه
           «تسجيل حضوري»، فالتسجيلُ حضورٌ ولا يختار المعلّمُ لنفسه تأخّراً
           ولا استئذاناً من هنا.

           ولم تُحذف الحالةُ من النظام: حقلُ status باقٍ في سجلّ الحضور
           كما هو، وتقريرُ المعلّم يعدّ الحاضرَ والمتأخّرَ والمستأذنَ
           والغائبَ كما كان، والإدارةُ تُبدّل الحالةَ من شاشة الحضور.
           والحالةُ المحفوظةُ سابقاً لا تُدهَس: إن كان له سجلٌّ اليومَ بقي
           على حاله، وإلّا سُجّل «حاضر».
           ================================================================= -->
      <div class="field full"><label>ملاحظة</label>
        <input id="ciNote" value="${done ? esc(done.note || "") : ""}" placeholder="اختياري"></div>
     </div></div>`,
    `<button class="btn btn-primary" onclick="window.tchCheckInDo()">تسجيل حضوري</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

/* إعداداتُ دوام المسجد تُفحص أوّلاً (dcfgCheck): الأيّامُ والنطاقُ والبصمة،
   ثمّ يُكتب السجلُّ كما كان ومعه ما رجعت به. وبلا إعداداتٍ لمسجده يمضي
   التحضيرُ كما كان تماماً. */
window.tchCheckInDo = function () {
  const cid = val("#ciCircle", "");
  if (!cid) { showToast("لا حلقةَ لتسجيل الحضور فيها", "warn"); return; }
  const c = (cur("circles") || []).find(x => String(x.id) === String(cid));
  const btn = document.querySelector('#modalRoot [onclick="window.tchCheckInDo()"]');
  const lbl = btn ? btn.textContent : "";
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ التحقّق…"; }
  Promise.resolve(dcfgCheck(c))
    .then(extra => tchCheckInSave(cid, extra))
    .catch(e => {
      if (btn) { btn.disabled = false; btn.textContent = lbl; }
      const msg = (e && e.name === "NotAllowedError") ? "أُلغي التحقّق بالبصمة — أعد المحاولة"
        : ((e && e.message) || "تعذّر التحضير");
      showToast(msg, "warn");
    });
};

function tchCheckInSave(cid, extra) {
  const today = todayISO();
  const c = (cur("circles") || []).find(x => String(x.id) === String(cid));
  const old = tchMyAtt(today);
  const rec = old || { id: "sa" + Date.now(), staffId: tchStaffId(), date: today };
  /* «يحضّر ثمّ يحدّث الصفحةَ فيُطلب منه التحضيرُ ثانيةً، ولا تراه الإدارةُ حاضراً» (٤٦٥):
     قاعدةُ الحضور على الخادم تشترط studentId نصّاً في كلّ سجلّ، وسجلُّ المعلّم كان
     يُكتب بلا الحقل — فيُردّ على الخادم ويبقى في ذاكرة الجهاز وحدَها حتى التحديث.
     وتحضيرُه التلقائيّ (staffAutoIn) يكتبه فارغاً فيمرّ؛ وهنا مثلُه. والفترةُ كذلك. */
  if (typeof rec.studentId !== "string") rec.studentId = "";
  if (!rec.termId) rec.termId = (activeTermId()) ||
                                (termOfDate(today)) || "";
  rec.circleId = String(cid);
  rec.circleName = c ? (c.name || "") : "";
  /* خانةُ الحالة رُفعت من النافذة: فالمسجَّلُ حضورٌ، وسجلُّ اليومِ القائمُ
     يبقى على حالته كما هي (متأخّراً كان أو مستأذناً) فلا تُدهَس بالنداء. */
  rec.status = document.getElementById("ciStatus")
    ? val("#ciStatus", "حاضر")
    : ((old && old.status) || "حاضر");
  /* ما رجعت به إعداداتُ الدوام: الحالةُ والتأخيرُ يُثبَّتان عند أوّل تحضيرٍ
     لليوم وحدَه — وإعادةُ التسجيل لا تُعيد حسابَهما */
  if (extra) {
    const first = !(old && old.inTime);
    ["geo", "bio", "bioCredNew", "kind", "dutyMosqueId"].forEach(k => { if (extra[k] !== undefined) rec[k] = extra[k]; });
    if (first) {
      ["inTime", "lateMin", "lateAfter", "circleStart", "status", "dutyDeduct"].forEach(k => {
        if (extra[k] !== undefined) rec[k] = extra[k];
      });
    }
  }
  rec.note = (val("#ciNote") || "").trim();
  /* نطاقُ السجلّ من الحلقة: بدونه يسقط من cur() عند الحسابات المحصورة —
     فلا يرى المعلّمُ تحضيرَ نفسِه، فيُسأل «الدخول دون تحضير» وقد سجّله،
     ولا يُحسب في تقريره. */
  if (c) {
    if (c.mosqueId) rec.mosqueId = c.mosqueId;
    if (c.complexId != null) rec.complexId = c.complexId;
  }
  rec.ts = Date.now();
  if (!Array.isArray(DB.attendance)) DB.attendance = [];
  if (!old) DB.attendance.push(rec);
  /* لا يُقال «سُجِّل» قبل جواب الخادم (٤٦٥): الرفضُ يُعلَن ولا يُترك في الذاكرة وحدَها */
  Promise.resolve(persistSet("attendance", rec)).then(ok => {
    if (ok !== false) return;
    if (!old) { const i = DB.attendance.indexOf(rec); if (i > -1) DB.attendance.splice(i, 1); }
    showToast("لم يُحفظ حضورُك على الخادم — أعد المحاولة أو راجع الإدارة", "warn");
    mount();
  });
  closeModal();
  showToast("سُجِّل حضورُك: " + rec.status +
    (rec.lateMin ? " — " + toArabicDigits(rec.lateMin) + " دقيقة" : "") +
    (rec.bio === "enroll" ? " · سُجّلت بصمةُ جهازك وتنتظر اعتماد المدير" : ""),
    rec.status === "متأخر" || rec.bio === "enroll" ? "warn" : "success");
  mount();
}

/* =========================================================================
   تقرير المعلم — حضورُه هو وغيابُه وتأخّرُه
   ========================================================================= */
function teacherReport() {
  if (!teacherCan("viewReports")) {
    return `<div class="page">${pageHead("تقرير المعلم", "")}
      <div class="card">${emptyState("الاطلاعُ على التقارير غيرُ مفعَّلٍ لحسابك",
        "الصلاحيةُ تُمنح من «إدارة الصلاحيات».")}</div></div>`;
  }
  const sid = tchStaffId();
  const recs = (cur("attendance") || []).filter(a => a && a.staffId &&
    String(a.staffId) === sid);
  const n = s => recs.filter(r => r.status === s).length;
  const present = n("حاضر"), late = n("متأخر"), excused = n("مستأذن"), absent = n("غائب");
  const total = recs.length;
  const pct = v => total ? Math.round(v / total * 100) : 0;

  /* بطاقاتُ التقرير بتصميم صفحة الطالب نفسِه: اسمُ العنصر فوق ورقمُه تحت
     في بطاقةٍ واحدةٍ من صفّ — لا شرائطَ بعرض الشاشة. والنسبةُ تحت الرقم. */
  const cards = [
    { k: attLabel("حاضر"),   v: present, t: "tsc-ok"   },
    { k: attLabel("متأخر"),  v: late,    t: "tsc-warn" },
    { k: attLabel("مستأذن"), v: excused, t: "tsc-lvl"  },
    { k: attLabel("غائب"),   v: absent,  t: "tsc-bad"  }
  ].map(x => `<div class="tsc-card ${x.t}">
      <span class="tsc-lbl">${esc(x.k)}</span>
      <b class="tsc-val">${toArabicDigits(x.v)}</b>
      <span class="tsc-sub">${toArabicDigits(pct(x.v))}٪</span>
    </div>`).join("");

  const rows = recs.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 60);

  /* =====================================================================
     إحصاءُ الأداء: تسميعاتُه وطلابُه والواجباتُ المنجَزة
     ---------------------------------------------------------------------
     نسبةُ التسميع إليه: بـ staffId إن وُسم، وإلّا بحلقته — فالسجلّاتُ
     القديمةُ بلا وسمٍ لا تسقط من تقريره.
     ===================================================================== */
  const mine = tchMyCircles();
  const cids = new Set(mine.map(c => String(c.id)));
  const isMineRec = r => !!r && (String(r.staffId || "") === sid ||
    (!r.staffId && cids.has(String(r.circleId || ""))));
  const myRecs = (cur("recitations") || []).filter(isMineRec);
  const studIds = new Set((cur("students") || [])
    .filter(s2 => cids.has(String(s2.circleId || ""))).map(s2 => String(s2.id)));
  const myAsg = (cur("assignments") || []).filter(a => a && studIds.has(String(a.studentId)));
  const asgDone = myAsg.filter(a => a.status === "done").length;
  const recStuds = new Set(myRecs.map(r => String(r.studentId))).size;

  const perf = [
    { t: "tsc-ok",   n: myRecs.length, h: "التسميعات" },
    { t: "tsc-lvl",  n: recStuds,      h: "طلابٌ سُمّعوا" },
    { t: "tsc-warn", n: asgDone,       h: "واجباتٌ أُنجزت" },
    { t: "tsc-lvl",  n: studIds.size,  h: "طلابي" }
  ].map(x => `<div class="tsc-card ${x.t}">
      <span class="tsc-lbl">${esc(x.h)}</span>
      <b class="tsc-val">${toArabicDigits(x.n)}</b>
    </div>`).join("");

  /* إحصاءُ الأسبوع: سبعةُ أيّامٍ بتسميعاتها وواجباتها المنجَزة */
  const today = attDate();
  const week = [];
  for (let i2 = 6; i2 >= 0; i2--) {
    const d2 = tstuDayShift(today, -i2);
    week.push({
      d: d2, nm: dayNameOf(d2) || "",
      rec: myRecs.filter(r => String(r.date) === d2).length,
      done: myAsg.filter(a => String(a.date) === d2 && a.status === "done").length
    });
  }
  const wkMax = Math.max(1, Math.max.apply(null, week.map(x => Math.max(x.rec, x.done))));
  const weekly = `<div class="trw-strip">${week.map(x => `<div class="trw-day">
      <span class="trw-bars">
        <i class="trw-bar rec"  style="height:${Math.round(x.rec / wkMax * 100)}%"
          title="تسميعات: ${toArabicDigits(x.rec)}"></i>
        <i class="trw-bar done" style="height:${Math.round(x.done / wkMax * 100)}%"
          title="واجبات منجَزة: ${toArabicDigits(x.done)}"></i>
      </span>
      <small>${esc(String(x.nm).slice(0, 3))}</small>
      <em>${toArabicDigits(x.rec)}</em>
    </div>`).join("")}</div>
    <div class="chip-list" style="margin-top:8px">
      <span class="chip t-green">تسميعاتُ الأسبوع: ${toArabicDigits(
        week.reduce((t2, x) => t2 + x.rec, 0))}</span>
      <span class="chip t-amber">واجباتٌ أُنجزت: ${toArabicDigits(
        week.reduce((t2, x) => t2 + x.done, 0))}</span>
    </div>`;

  /* إحصاءُ الفترة: الدورةُ النشطةُ كما ضبطتها الإدارة */
  const tid = activeTermId();
  const term = tid ? (DB.terms || []).find(x => String(x.id) === String(tid)) : null;
  const inT = r => !tid || (inTerm(r, tid));
  const period = `<div class="chip-list">
    <span class="chip t-blue">${esc((term && term.name) || "الفترة الحالية")}</span>
    <span class="chip t-green">تسميعات: ${toArabicDigits(myRecs.filter(inT).length)}</span>
    <span class="chip t-amber">واجباتٌ أُنجزت: ${toArabicDigits(
      myAsg.filter(a => a.status === "done" && inT(a)).length)}</span>
    <span class="chip t-purple">أيّامُ حضوري: ${toArabicDigits(recs.filter(inT).length)}</span>
  </div>`;

  /* عناصرُ التقرير: ما أظهرته الإدارةُ منها وحدَه */
  /* القسمُ بعنوانٍ هادئٍ فوقه لا بترويسةِ بطاقة — كما في صفحة الطالب.
     وما أخفته الإدارةُ من عناصر التقرير يبقى مخفيّاً كما كان. */
  const sec = (k, title, body) => reportOn(k)
    ? `<div class="tsc-h">${esc(title)}</div>
       <div class="card trp-card">${body}</div>` : "";

  return `<div class="page">
    ${pageHead("تقرير المعلم", "حضورك وأداؤك مع طلابك", pdfBtn("تقرير المعلم"))}
    ${sec("att", "إحصاء الحضور", `<div class="tsc-four">${cards}</div>`)}
    ${sec("perf", "إحصاء الأداء", `<div class="tsc-four">${perf}</div>`)}
    ${sec("weekly", "إحصاء الأسبوع", weekly)}
    ${sec("period", "إحصاء الفترة", period)}
    ${/* تقييمُ الإدارة: تُظهره الإدارةُ من عناصر التقرير، ويراه من مُنح
          صلاحيةَ viewRating وحدَه — فالشرطان معاً لا أحدُهما. */
      (teacherCan("viewRating"))
        ? sec("rating", "تقييم الإدارة", rateCard(sid)) : ""}
    ${/* سجلُّ حضورِ المعلّم نفسِه: ميلاديٌّ كبقيّة ما يتعلّق بتحضير
          المعلّمين — data-greg يمنع التحويلَ الهجريَّ في داخله وحدَه. */""}
    ${reportOn("attLog") ? `<div class="pt-wrap" data-greg="1"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>التاريخ</th><th>الحلقة</th><th>الحالة</th><th>ملاحظة</th></tr></thead>
      <tbody>${rows.length ? rows.map(r => `<tr>
        <td class="pt-num">${esc(r.date || "—")}</td>
        <td class="pt-name">${esc(r.circleName || "—")}</td>
        <td><span class="pt-badge">${esc(attLabel(r.status, r.kind) || "—")}</span></td>
        <td>${esc(r.note || "—")}</td></tr>`).join("")
      : `<tr><td colspan="4" class="rep-empty"><span>لا سجلّاتِ حضورٍ بعد</span></td></tr>`}
      </tbody></table></div></div>` : ""}
  </div>`;
}

/* =========================================================================
   شاشةُ الحلقة — إحصاؤها ثمّ طلابُها
   -------------------------------------------------------------------------
   تُفتح من بطاقة الحلقة في اللوحة. وقبل الدخول يُسأل المعلّمُ إن لم يكن
   سجّل تحضيرَه، كما نصّت الوثيقة: «نعم» يدخل، و«لا» يفتح شاشةَ التحضير.
   ========================================================================= */
const TCRC = { id: "" };

function tcrcCircle() {
  const list = tchMyCircles();
  return list.find(c => String(c.id) === String(TCRC.id)) || list[0] || null;
}

/* =========================================================================
   سؤالُ الحارس يُسأل عبر الفترات كلِّها
   -------------------------------------------------------------------------
   «في كلّ مرّةٍ أحضّر طالباً يقول: تمّ التحضير، ثمّ لا يقرأ أنه حاضر».
   والسببُ مقيسٌ لا مُخمَّن: السجلُّ يُكتب ويُقبل، ثمّ يُحجب عن القراءة في
   اللحظة نفسها — كُتب في الذاكرة ١، ويراه curAll ١، ويراه cur صفراً.

   و termViewFilter ينسب السجلَّ غيرَ الموسوم بفترةٍ إلى الفترة التي يقع
   تاريخُه في مداها. وفترةُ العمل تُختار بوسم active لا بمدى تاريخها، فقد
   لا تغطّي اليوم ويغطّيه مدى فترةٍ أخرى — فيُنسب تحضيرُ اليوم إلى فترةٍ
   غيرِ المعروضة، ويسقط من cur("attendance") وهو مكتوبٌ على الخادم.

   وسؤالُ الحارس ليس سؤالَ عرض: هو «هل حُضِّر اليومَ؟» لا «هل تعرضه هذه
   الفترةُ؟». فيُسأل عبر الفترات كلِّها، ويبقى التاريخُ والحلقةُ يحصرانه
   كما كانا — فلا يمرّ سجلُّ يومٍ آخرَ ولا حلقةٍ أخرى، ولا يتغيّر ما
   تعرضه الشاشاتُ في فتراتها.
   ========================================================================= */
function attAcrossTerms(fn) {
  const prev = TERM_VIEW_OFF;
  TERM_VIEW_OFF = true;
  try { return fn(); } finally { TERM_VIEW_OFF = prev; }
}

/* هل سُجِّلت حالةُ الطالب في تحضير اليوم؟ شرطُ التسميع */
function attRecordedFor(sid, dateISO) {
  const st = (cur("students") || []).find(x => String(x.id) === String(sid));
  const cid = st ? String(st.circleId || "") : "";
  /* (E5) ويومُ التحضير يومُ الواجب إن أُعطي — كان تاريخُ الشاشة، فيُعتمد واجبُ اليوم
     بتحضير الأمس إن كانت الشاشةُ على الأمس */
  const d = dateISO || (attDate());
  if (attAcrossTerms(() => attMap(d, cid))[String(sid)]) return true;
  /* حلقةُ الجلسة المفتوحة: التحضيرُ يُكتب بحلقةِ الجلسة التي يُحضَّر فيها،
     وقد تختلف عن حلقة الطالب المحفوظة إن نُقل بينهما أو تأخّر تحديثُ سجلّه.
     والسجلُّ صحيحٌ على كلّ حال، فلا يُحرم منه. */
  const open = (typeof TCRC !== "undefined" && TCRC) ? String(TCRC.id || "") : "";
  if (open && open !== cid &&
      attAcrossTerms(() => attMap(d, open))[String(sid)]) return true;
  return false;
}

/* =========================================================================
   لماذا لم يجد الحارسُ تحضيرَ هذا الطالب
   -------------------------------------------------------------------------
   «حضّرتُ يحيى، ومع ذلك يقول: سجّل حالته في التحضير أوّلاً».
   الحارسُ يبحث عن سجلٍّ يطابق ثلاثةً معاً: تاريخَ الشاشة، وحلقةَ الطالب،
   وألّا يكون سجلَّ معلّم. فيكفي اختلافُ واحدٍ ليخفى السجلُّ وهو مكتوب —
   وأشيعُها اختلافُ اليوم، إذ لشاشة الطالب يومُها ولشاشة الحضور يومُها.
   وكانت الرسالةُ تقول «سجّل أوّلاً» ولا تقول أيُّ الثلاثة تخلّف، فيُعيد
   المعلّمُ التحضيرَ مراراً بلا طائل. السببُ الآن مكتوبٌ في الرسالة.
   قراءةٌ محضة: لا تكتب شيئاً ولا تغيّر حكمَ الحارس.
   ========================================================================= */
function attWhyMissing(sid) {
  try {
    const d = attDate();
    const st = (cur("students") || []).find(x => String(x.id) === String(sid));
    if (!st) return "";
    const cid = String(st.circleId || "");
    /* يُفتَّش عبر الفترات كلِّها كما يفتّش الحارس، وإلّا قال «لا سجلَّ له
       أصلاً» عن سجلٍّ مكتوبٍ تحجبه الفترةُ المعروضة — وهو أسوأُ الأجوبة */
    const mine = attAcrossTerms(() => cur("attendance") || []).filter(r => r &&
      String(r.studentId) === String(sid) && !r.staffId);
    if (!mine.length) return "لا سجلَّ تحضيرٍ له أصلاً";

    const sameDay = mine.filter(r => String(r.date) === String(d));
    /* موجودٌ لليوم، وتحجبه الفترةُ المعروضة وحدَها: يُسمّى السببُ بعينه
       لأنّ الدواءَ تبديلُ الفترة لا إعادةُ التحضير */
    if (sameDay.length && !(cur("attendance") || []).some(r => r &&
        String(r.studentId) === String(sid) && !r.staffId &&
        String(r.date) === String(d))) {
      return "تحضيرُه مسجَّلٌ لليوم، والفترةُ المعروضة تحجبه — بدّل الفترةَ من الشريط العلوي";
    }
    if (!sameDay.length) {
      const last = mine.map(r => String(r.date)).sort().pop();
      return "تحضيرُه مسجَّلٌ ليوم " + toArabicDigits(last) +
             " واليومُ المعروض " + toArabicDigits(d);
    }
    if (cid && sameDay.every(r => String(r.circleId || "") &&
                                  String(r.circleId) !== cid)) {
      return "تحضيرُه مسجَّلٌ في حلقةٍ غير حلقته الحالية";
    }
    return "";
  } catch (e) { return ""; }
}

window.tchOpenCircle = function (id) {
  TCRC.id = String(id || "");
  /* بوّابةُ التحضير: السؤالُ مرّةً واحدةً لمن لم يسجّل حضورَه بعد */
  if (!tchMyAtt(todayISO())) {
    const c = (cur("circles") || []).find(x => String(x.id) === String(TCRC.id));
    openModal("الدخول دون تحضير", esc((c && c.name) || ""),
      noteCard("هل أنت متأكد أنك تريد الدخول إلى الحلقة دون التحضير؟"),
      `<button class="btn btn-primary" onclick="window.tchEnterCircle()">نعم، ادخل</button>
       <button class="btn btn-ghost" onclick="window.tchCheckIn()">لا، سجّل تحضيري</button>`);
    return;
  }
  window.tchEnterCircle();
};

window.tchEnterCircle = function () {
  try { closeModal(); } catch (e) { softFail("tchEnterCircle", e); }
  go("circle");
};

/* واجباتُ الطالب اليوم — علامةٌ لكلّ واجب، وحالتُها تتغيّر بإتمامه */
/* =========================================================================
   واجباتُ يومٍ لطالب: المحفوظةُ إن وُجدت، وإلا المولَّدةُ من خطته
   -------------------------------------------------------------------------
   «ولا علاماتُ الصحّ موجودة»: قائمةُ الحلقة وبطاقةُ الطالب كانتا تقرآن
   DB.assignments وحدَها — أي ما كُتب في قاعدة البيانات. والواجبُ لا يُكتب
   إلا عند أوّل عرضٍ من شاشةٍ تحفظه (todayAssignments بـ persist)، فمن لم
   تُفتح له تلك الشاشةُ بعدُ يظهر «لا واجبات» وخطتُه مضبوطة.

   وبقيّةُ الشاشات (تقدّم الطالب · الصوتيات) تقرأ من المحرّك مباشرةً —
   فاختلف ما يراه المعلّمُ عمّا يراه الطالب في اليوم نفسِه.

   هنا المصدرُ واحد: المحفوظُ أوّلاً فهو سجلُّ ما جرى، فإن لم يكن فالمولَّدُ
   من الخطة. ولا كتابةَ ألبتّة — العرضُ لا يكتب.
   ========================================================================= */
/* =========================================================================
   جمعُ المحفوظ والمولَّد بالنوع — قاعدةٌ واحدةٌ لكلّ الشاشات
   -------------------------------------------------------------------------
   «أرى عند طالبٍ ثلاثةَ واجبات، وعند الضغط على التثبيت والمراجعة يظهر لي
   أنّ الواجب ليس موجوداً وهو ظاهرٌ أمامي»: الشاشةُ كانت تعرض المحفوظَ
   والمولَّدَ معاً، وبحثُ المعرّف (tstuAsgById → dutiesOfDay) يعود إلى
   المحفوظ وحدَه إن وُجد منه شيء — فلا يجد المولَّدَ فيقول «غير موجود».

   فصار الجمعُ قاعدةً واحدةً في موضعٍ واحد: المحفوظُ أولى بنوعه، وما لم
   يُثبَّت بعدُ يُكمَّل من المولّد. ولا يُعرض مولَّدٌ بلا موضعٍ صحيح —
   فليس واجباً يُعمل عليه. ولا كتابةَ هنا ألبتّة.
   ========================================================================= */
/* =========================================================================
   والمحفوظُ الذي يتبع الخطةَ يُعرض بموضعِها لا بموضعِه القديم
   -------------------------------------------------------------------------
   «هل ترى الفرق بين واجب اليوم وواجب غدٍ؟ السورةُ مختلفةٌ تماماً»: سمّع
   الطالبُ اليومَ فارقَ البقرة ١٨←٢٤، وواجبُ الغد يقول «الأنفال ٧٥».

   والسببُ هنا: المولّدُ كان يُصلح نفسَه فعلاً — generateAssignments تمرّ
   بالصفِّ المحفوظِ على asgPlanMerge فتعيده بموضع الخطة الجديد (البقرة
   ٢٥). ثمّ تأتي هذه فتقول «المحفوظُ أولى بنوعه» فترُدَّ الصفَّ المحفوظَ
   خاماً — بموضعه القديم — وتُلقي المولَّدَ المصحَّحَ. فيُصلح المحرّكُ
   ويُفسد العرض.

   والقاعدةُ الآن: إن كان في المولَّد صفٌّ بمعرّف المحفوظِ نفسِه فهو هو
   بعد تتبّع الخطة — لا صفٌّ مخترَع — فيُؤخذ منه الموضع. وما لا نظيرَ له
   في المولَّد يبقى محفوظاً كما هو، وما لم يُثبَّت بعدُ يُكمَّل من
   المولّد. ولا كتابةَ هنا ألبتّة — عرضٌ محض.
   ========================================================================= */
/* (٦٩٠) كلُّ قائمةِ واجباتٍ تمرّ من هنا (شاشةُ الحلقة، صفحةُ الطالب عند المعلّم والطالب، التقويم):
   فيُطبَّق «ركنٌ واحدٌ لكلّ نوعٍ أساسيّ» عند المخرج — انظر asgBasicOne. */
function asgMergeByKind(saved, gen) {
  const r = asgMergeByKind0(saved, gen);
  const any = (r || [])[0] || (saved || [])[0] || (gen || [])[0];
  return (any) ? asgBasicOne(r, any.studentId) : r;
}
function asgMergeByKind0(saved, gen) {
  /* واجبُ السرد قبل تسميعه بلا مدًى عمداً — مداه يُدخله المعلّم (٤٦٤) — فلا يُسقَط */
  const g = (gen || []).filter(function (a) { return a && (Number(a.fromS) > 0 ||
    String(a.kind || "").replace("_makeup", "") === "sard"); });
  if (!(saved || []).length) return g;
  if (!g.length) return saved;
  const byId = {};
  g.forEach(function (a) { byId[String(a.id)] = a; });
  /* المحفوظُ أولى بنوعه، و«نفسُه بعد الخطة» أولى بموضعه */
  const out = (saved || []).map(function (a) {
    /* (٧٤٦) ما ثُبّت لليوم يُعرض كما حُفظ — لا يُعاد توليدُه بمقدارٍ آخر عند التحديث */
    if (asgSnapFrozen(a)) return a;
    return byId[String(a.id)] || a;
  });
  /* (٦٨٨) «أرى للطالب ثلاثةَ واجباتٍ ثمّ أخرج وأدخل فأجد اثنين»: التعويضُ يُكتب بنوع أصله
     (rev لا rev_makeup — rollForward) وبمعرّفٍ آخر، فكان يحجز نوعَه هنا فيُسقط واجبَ اليوم من
     الخطة: فإذا رُحّل لأمسِ تعويضُ مراجعةٍ إلى اليوم اختفت مراجعةُ اليوم. والتعويضُ واجبٌ زائدٌ
     على واجب اليوم لا بديلٌ عنه — فلا يحجز النوعَ إلّا واجبُ اليوم المحفوظُ نفسُه. */
  const isMk = function (a) { return !!(a && (a.makeupOf || /_makeup$/.test(String(a.id || "")))); };
  const have = {};
  out.forEach(function (a) { if (!isMk(a)) have[String(a.kind || "")] = 1; });
  const add = g.filter(function (a) {
    return !have[String(a.kind || "")] &&
           !out.some(function (x) { return String(x.id) === String(a.id); });
  });
  return add.length ? out.concat(add) : out;
}

/* =========================================================================
   واجبٌ بكرٌ وُلِّد من الخطة القديمة قبل إسناد الجديدة لا يُعرض
   -------------------------------------------------------------------------
   مراجعةٌ خُزّنت اليومَ من الخطة القديمة ثمّ أُسند للطالب برنامجٌ لا مراجعةَ
   فيه: كانت تبقى ظاهرةً. فما كان معلَّقاً لم يُمسّ (لا تعديلَ معلّمٍ ولا
   تسميعَ ولا تقسيم)، وليس يدوياً، وخُزّن قبل وقت الإسناد، ولا يولّد
   المنهجُ الجديدُ نوعَه — لا يُعرض. ولا يُحذف من السجلّ شيء.
   ========================================================================= */
function asgDropOldPlan(sid, saved, gen) {
  try {
    const plan = planOfStudent({ id: sid });
    const at = Number(plan && plan.assignedAt) || 0;
    if (!at || !(saved || []).length) return saved;
    const kinds = {};
    (gen || []).forEach(function (g) { if (g) kinds[String(g.kind || "")] = 1; });
    return saved.filter(function (a) {
      if (!a || a.manual || a.status !== "pending") return true;
      if (kinds[String(a.kind || "")]) return true;
      if (!((Number(a.ts) || 0) > 0 && Number(a.ts) < at)) return true;
      return !(asgFollowsPlan(a));
    });
  } catch (e) { return saved; }
}

/* =========================================================================
   (٦٩٠) «أريد ٣ واجباتٍ أساسيةً لكلّ الطلاب: حفظ جديد ومراجعة وتثبيت — لا أكثر ولا أقلّ»
   -------------------------------------------------------------------------
   كان التعويضُ يظهر بطاقةً زائدةً بجوار واجب اليوم من نوعه («حفظ جديد (تعويض)» ثمّ
   «حفظ جديد»)، والخطةُ نفسُها تحمل ما فات: الحفظُ يبدأ من آخر ما سُمّع، فالتعويضُ تكرارٌ له.
   فلكلّ ركنٍ بطاقةٌ واحدة في اليوم:
     ١) ما سُمّع منه في يومه (المنجَز) — أصلاً كان أو تعويضاً؛
     ٢) وإلّا تعويضُه من الخطة الجارية — يحلّ محلَّ واجب اليوم فيُسمَّع ما فات أوّلاً؛
     ٣) وإلّا واجبُ اليوم من الخطة.
   والتعويضُ من خطةٍ سابقة (اتّجاهُه غيرُ اتّجاه الخطة) لا يُعرض. وغيرُ الأركان الثلاثة
   (السرد، التلاوة، واجباتُ البرنامج الأخرى) كما هو.
   ========================================================================= */
const ASG_BASIC = ["hifz", "rev", "fix"];
function asgIsMakeup(a) { return !!(a && (a.makeupOf || /_makeup$/.test(String(a.id || "")))); }
function asgMkStale(a, sid) {
  if (!asgIsMakeup(a)) return false;
  const pl = (cur("plans") || []).find(p => String(p.studentId) === String(sid));
  if (!pl) return false;
  const k = String(a.kind || "").replace("_makeup", "");
  const pd = dirOf(k === "rev" ? (pl.revDirection || pl.direction) : pl.direction);
  const ad = dirOf(a.direction);
  return !!(pd && ad && pd !== ad);
}
function asgBasicOne(list, sid) {
  if (!Array.isArray(list) || !list.length) return list;
  /* (٧٤٢) طالبُ الخطة الافتراضية لا تعويضَ له: ما رُحّل إليه قبلُ لا يُعرض ولا يُعدّ (يبقى في السجلّ) —
     فواجباتُ يومه ما في خطته لا أكثر */
  try {
    const _st = (cur("students") || []).find(x => String(x.id) === String(sid));
    if (_st && stuOnDefaultPlan(_st))
      list = list.filter(a => !(asgIsMakeup(a) && a.status !== "done"));
  } catch (e) { console.warn("asgBasicOne/noMakeup:", e); }
  const pick = {};
  ASG_BASIC.forEach(function (k) {
    const xs = list.filter(a => String(a.kind || "").replace("_makeup", "") === k);
    if (xs.length < 2) { pick[k] = xs.filter(a => !(asgMkStale(a, sid) && a.status !== "done")); return; }
    const done = xs.filter(a => a.status === "done");
    const mks = xs.filter(a => asgIsMakeup(a) && !asgMkStale(a, sid) && a.status !== "done")
      .sort((a, b) => String(a.note || "").localeCompare(String(b.note || "")) || (Number(a.ts) || 0) - (Number(b.ts) || 0));
    const regs = xs.filter(a => !asgIsMakeup(a) && a.status !== "done");
    pick[k] = [done[0] || mks[0] || regs[0]].filter(Boolean);
  });
  /* ترتيبٌ ثابت: حفظ ← تثبيت ← مراجعة (كـ asgFixBeforeRev)، ثمّ ما سواها بترتيبه */
  const out = [];
  ["hifz", "fix", "rev"].forEach(k => { if (pick[k][0]) out.push(pick[k][0]); });
  list.forEach(function (a) {
    if (ASG_BASIC.indexOf(String(a.kind || "").replace("_makeup", "")) < 0) out.push(a);
  });
  return out;
}
window.asgBasicOne = asgBasicOne;

function dutiesOfDay(sid, d) {
  const day = d || (attDate());
  const saved = (cur("assignments") || []).filter(a => a &&
    String(a.studentId) === String(sid) && String(a.date) === String(day));
  /* ويومٌ مضى لا يُولَّد له شيءٌ جديد: سجلُّه ما كُتب فيه */
  if (String(day) < String(todayISO())) return asgFixBeforeRev(asgBasicOne(saved, sid));
  /* (٦٩٣) من أنهى مستواه: لا واجبَ اليوم ولا بعده — يبقى ما سُمّع فقط (سجلٌّ لا يُمحى) */
  try {
    const _st = (cur("students") || []).find(x => String(x.id) === String(sid));
    if (_st && stuLvDone(_st)) return saved.filter(a => a.status === "done");
  } catch (e) { softFail("dutiesOfDay", e); }
  let gen = [];
  try { gen = generateAssignments(sid, day) || []; } catch (e) { gen = []; }
  const out = asgMergeByKind(asgDropOldPlan(sid, saved, gen), gen);
  /* ورصفُ الأيّام القادمة: ما لم يُخزَّن يُقاس من مرجعه مضافاً إليه ما
     بينهما من أيّام ركنه — للعرض وحدَه، بلا كتابةٍ في السجلّ. */
  try { asgProjectStarts(out, sid, day, saved); } catch (e) { console.warn("asgProjectStarts:", e); }
  try { asgTilFollow(out); } catch (e) { softFail("dutiesOfDay", e); }
  const res = asgFixBeforeRev(asgDayFrozen(asgBasicOne(out, sid), saved));
  try { asgDaySnapView(sid, day, saved); } catch (e) { console.warn("asgDaySnapView:", e); }
  return res;
}

/* =========================================================================
   (٧٤٥) «الواجباتُ تتغيّر في نفس اليوم»
   -------------------------------------------------------------------------
   واجباتُ اليوم تُولَّد من الخطة عند كلّ عرض، والاعتمادُ يغيّر ما يُبنى عليه
   التوليد (موضعُ الحفظ يتقدّم، ويُكتب التسميع) — فكان يظهر بعد اعتماد واجبٍ
   واجبٌ لم يكن في القائمة (علامةٌ رماديّةٌ ثالثة بعد صحَّين).
   فعند أوّل اعتمادٍ في اليوم تُثبَّت واجباتُ ذلك اليوم المعروضةُ سجلّاتٍ كما
   هي (asgEnsure — ما يفعله فتحُ الواجب نفسُه)، ويُوسَم المعتمَدُ بـ daySnap.
   ومن بعدها لا يُضاف إلى ذلك اليوم ركنٌ أساسيٌّ (حفظ · تثبيت · مراجعة) لم
   يكن فيه. ولا يُحذف شيءٌ من السجلّ، ولا يُمسّ يومٌ لم يُعتمد فيه شيءٌ بعد،
   ولا ما سوى الأركان الثلاثة (السرد والتلاوة والتعويض المحفوظ).
   ========================================================================= */
function asgDayFrozen(list, saved) {
  if (!Array.isArray(list) || !list.length) return list;
  if (!(saved || []).some(a => a && a.daySnap === true)) return list;
  const ids = {};
  (saved || []).forEach(a => { if (a && a.id != null) ids[String(a.id)] = 1; });
  return list.filter(a => !(a && ASG_BASIC.indexOf(String(a.kind || "").replace("_makeup", "")) > -1 &&
                            !ids[String(a.id)]));
}
function asgDaySnap(a) {
  if (!a || !a.studentId || String(a.date) !== String(todayISO())) return;
  
  const _L = dutiesOfDay(a.studentId, a.date) || [];
  /* (٧٤٦) ومنتهى المدى المحسوبُ للعرض يُكتب معه — فيُعرض بعد التحديث كما رُئي */
  try { tstuPreEnds(_L); } catch (e) { softFail("asgDaySnap", e); }
  _L.forEach(x => {
    if (!x || x.id == null || x === a || x.status !== "pending") return;
    if (ASG_BASIC.indexOf(String(x.kind || "").replace("_makeup", "")) < 0) return;
    /* (٧٤٦) وما يُثبَّت أوّلَ مرّةٍ يُوسَم كذلك: يُعرض بعدها كما حُفظ */
    if (!(DB.assignments || []).some(r => r && String(r.id) === String(x.id))) { x.daySnap = true; x.snapAt = Date.now(); }
    asgEnsure(x);
  });
  a.daySnap = true;                     /* يُكتب مع إغلاقه في asgClose */
}

/* =========================================================================
   (٧٤٦) «إذا كان للطالب واجبان وحدّثتُ الصفحة أجد واجباً واحداً»
   -------------------------------------------------------------------------
   واجباتُ اليوم كانت تُولَّد عند كلّ تحميلٍ ولا تُكتب حتى يُعمل عليها، وبعضُ ما يُبنى عليه التوليد
   يصل بعد لحظة (مدى التثبيت بالمقدار، ومنتهى المدى من جدول المصحف) — فيختلف ما يُرى من تحميلٍ
   لآخر: واجبٌ يغيب أو يتبدّل مقدارُه. فواجباتُ اليوم تُكتب في السجلّ أوّلَ ما تُعرض على من يعمل في
   الحلقة (المعلّم · مديرُ المسجد · المشرف) بعد أن تستقرّ — حسابان متتاليان متطابقان ولا حسابَ معلَّق —
   وتُوسَم daySnap. ومن بعدها تُعرض كما حُفظت (asgMergeByKind0) ولا يُضاف إلى اليوم ركنٌ لم يكن فيه
   (asgDayFrozen)، في كلّ الواجهات. ولا يُكتب فوق سجلٍّ قائم ولا يُحذف شيء، ويومٌ مضى لا يُمسّ.
   وإن نقلت الإدارةُ موضعَ الحفظ أو المراجعة أو أسندت خطةً بعد ذلك (asgSnapStale) تبع الواجبُ الخطةَ كما كان.
   ========================================================================= */
const ASG_SNAP_Q = {};
const ASG_SNAP_ROLES = ["teacher", "mosqueManager", "supervisor"];
function asgSnapStale(a) {
  try {
    const pl = planOfStudent({ id: a.studentId });
    if (!pl) return false;
    const k = String(a.kind || "").replace("_makeup", "");
    const t = Math.max(Number(pl.assignedAt) || 0,
      k === "rev" ? (Number(pl.revPosTs) || 0) : (Number(pl.hifzPosTs) || 0));
    return t > (Number(a.snapAt) || Number(a.ts) || 0);
  } catch (e) { console.warn("asgSnapStale:", e); return false; }
}
function asgSnapFrozen(a) {
  return !!(a && a.daySnap === true && a.status === "pending" && !asgSnapStale(a) && !asgRevSnapOff(a));
}
/* (٧٤٧) مراجعةٌ ثُبّتت لليوم باتجاهٍ أو مقدارٍ غير ما في خطة الطالب (ثُبّتت قبل الإصلاح) ولم يمسّها
   المعلّم: لا تُجمَّد — تُعرض كما تولّدها الخطة، ويُصحَّح سجلُّها (asgRevResync). خاصٌّ بالمراجعة. */
function asgRevSnapOff(a) {
  if (!a || String(a.kind || "") !== "rev" || a.edited || (Array.isArray(a.parts) && a.parts.length)) return false;
  try {
    const st = (DB.students || []).find(x => x && String(x.id) === String(a.studentId));
    const pl = planOfStudent(st || { id: a.studentId });
    if (!st || !pl) return false;
    if (dirOf(a.direction) !== revDirFor(pl, st)) return true;
    const q = revQtyFor(st, 0);
    return q > 0 && Number(a.qty) !== q;
  } catch (e) { console.warn("asgRevSnapOff:", e); return false; }
}
function asgRevResync(sid, day, saved) {
  const a = (saved || []).find(x => x && x.daySnap === true && x.status === "pending" && asgRevSnapOff(x));
  if (!a) return;
  const g = (generateAssignments(sid, day) || []).find(x => x && x.kind === "rev");
  if (!g || !(Number(g.fromS) > 0)) return;
  const c = Object.assign({}, g);
  Promise.resolve(rangeEnd(Number(g.fromS), Number(g.fromA) || 1, Number(g.qty) || 1, g.unit, g.direction))
    .then(e => (e && e.surah) ? Promise.resolve(asgCapToHifz(c, { surah: e.surah, ayah: e.ayah })) : null)
    .then(e => {
      if (!e || !e.surah || !asgRevSnapOff(a)) return;
      const undo = objUndo(a);
      Object.assign(a, { fromS: g.fromS, fromA: g.fromA, toS: Number(e.surah), toA: Number(e.ayah) || 1,
                         qty: g.qty, unit: g.unit, direction: g.direction, snapAt: Date.now() });
      if (c.note) a.note = c.note; else delete a.note;
      saveOrUndo("assignments", a, undo);
    })
    .catch(err => console.warn("asgRevResync:", err));
}
function asgDaySnapView(sid, day, saved) {
  if (String(day) !== String(todayISO())) return;
  if (ASG_SNAP_ROLES.indexOf(myRoleNow()) < 0) return;
  const key = String(sid) + "|" + day;
  if (ASG_SNAP_Q[key]) return;
  if ((saved || []).some(a => a && a.daySnap === true)) {
    ASG_SNAP_Q[key] = "done";
    try { asgRevResync(sid, day, saved); } catch (e) { console.warn("asgRevResync:", e); }
    return;
  }
  ASG_SNAP_Q[key] = "wait";
  const basic = a => a && ASG_BASIC.indexOf(String(a.kind || "").replace("_makeup", "")) > -1;
  const now = () => {
    const L = (dutiesOfDay(sid, day) || []).filter(basic);
    try { tstuPreEnds(L); } catch (e) { softFail("now", e); }
    return L;
  };
  const sigOf = L => L.map(a => [a.id, a.kind, a.status, a.fromS, a.fromA, a.toS || 0, a.toA || 0, a.qty].join(",")).join("|");
  const busy = () => Object.keys(FIX_BY_AMOUNT).some(x => FIX_BY_AMOUNT[x] === null) ||
                     Object.keys(TSTU_PRE_END).some(x => TSTU_PRE_END[x] === null) ||
                     !(qlBySurah());
  let last = null, tries = 0;
  const tick = () => {
    tries++;
    let L;
    try { L = now(); } catch (e) { console.warn("asgDaySnapView:", e); delete ASG_SNAP_Q[key]; return; }
    const sg = sigOf(L);
    if (!L.length || busy() || sg !== last ||
        L.some(a => a.status === "pending" && String(a.kind).replace("_makeup", "") !== "fix" && !(Number(a.toS) > 0))) {
      last = sg;
      if (tries < 10) setTimeout(tick, 1200); else delete ASG_SNAP_Q[key];
      return;
    }
    if (!Array.isArray(DB.assignments)) DB.assignments = [];
    const at = Date.now();
    L.filter(a => a.status === "pending" && a.id != null).forEach(a => {
      const has = DB.assignments.find(x => x && String(x.id) === String(a.id));
      if (has) {
        /* السجلُّ القائم يُوسَم وحدَه — لا يُكتب فوقه مدًى */
        if (has.daySnap === true || has.status !== "pending") return;
        const undo = objUndo(has);
        if (!has.edited && !(Array.isArray(has.parts) && has.parts.length)) {
          Object.assign(has, { fromS: a.fromS, fromA: a.fromA, toS: a.toS, toA: a.toA, qty: a.qty, unit: a.unit,
                               direction: a.direction });
        }
        Object.assign(has, { daySnap: true, snapAt: at });
        saveOrUndo("assignments", has, undo);
        return;
      }
      const rec = Object.assign({}, a, { daySnap: true, snapAt: at });
      DB.assignments.push(rec);
      saveOrUndo("assignments", rec, () => {
        const i = DB.assignments.indexOf(rec); if (i > -1) DB.assignments.splice(i, 1);
      });
    });
    ASG_SNAP_Q[key] = "done";
  };
  setTimeout(tick, 600);
}

/* (٤٦٩ب) «التثبيتُ يسبق المراجعة»: في العرض يأتي التثبيتُ قبل المراجعة —
   يُنقل وحدَه إلى ما قبل أوّل مراجعة، وسائرُ الترتيب بحاله. ترتيبٌ لا كتابة. */
function asgFixBeforeRev(list) {
  if (!Array.isArray(list) || list.length < 2) return list;
  const k = a => String((a && a.kind) || "").replace("_makeup", "");
  const iRev = list.findIndex(a => k(a) === "rev");
  if (iRev < 0) return list;
  const fixes = list.filter((a, i) => k(a) === "fix" && i > iRev);
  if (!fixes.length) return list;
  const rest = list.filter(a => fixes.indexOf(a) < 0);
  const at = rest.findIndex(a => k(a) === "rev");
  return rest.slice(0, at).concat(fixes, rest.slice(at));
}

/* =========================================================================
   رصفُ أيّام الجدول القادمة — «الأحد والاثنين نفس الحفظ لا يتغيّر»
   -------------------------------------------------------------------------
   الواجبُ المخزونُ واحدٌ (الخميس مثلاً)، وما بعده يُولَّد عند العرض ولا
   يُكتب. فكلُّ يومٍ قادمٍ يُقاس من ذلك الواجب وحدَه، فيخرج السبتُ والأحدُ
   والاثنينُ والأربعاءُ كلُّهم «الأنفال ٩ ← ١٦»: قياسٌ من المرجع نفسِه.

   فالصوابُ أن يُقاس اليومُ القادم من مرجعِه مضافاً إليه ما بينهما من
   أيّام هذا الركن: إن كان بين المرجع واليوم المطلوب يومان من أيّام الحفظ،
   فموضعُه بعد مقدارِ يومين لا بعد مقدارِ يومٍ واحد.

   والحسبةُ للعرض وحدَه: في ذاكرةٍ مؤقّتةٍ كـ tstuPreEnds سواءً بسواء، لا
   تُكتب في السجلّ ولا تمسّ خطةَ الطالب. والواجبُ المخزونُ لا يُمَسّ — هو
   الحقيقةُ لا التقدير.
   ========================================================================= */
const TSTU_PRE_START = {};

function asgProjectStarts(list, sid, dateISO, saved) {
  if (!Array.isArray(list) || !list.length) return;
  
  const day = String(dateISO || "");
  if (!day) return;
  /* =======================================================================
     اليومُ وما مضى لا يُقدَّر البتّة
     -----------------------------------------------------------------------
     «المعلّمُ يحدّد من البقرة ٥ إلى ١٠، فتذهب إلى الطالب سورةٌ أخرى
     ومقاديرُ مختلفة، وتختلف عند الإدارة كذلك».

     وسببُه أنّ فرعَ المرجع في هذه الدالّة كان بلا حارسٍ زمنيّ: فإن كان
     للطالب واجبٌ مخزونٌ في يومٍ سابق، وبينه وبين اليوم أيّامٌ من أيّام
     ركنه، أُزيح **واجبُ اليوم نفسِه** إلى ما بعدها — فرأى كلُّ طرفٍ شيئاً
     غيرَ ما رآه الآخر بحسب ما بلغه مولّدُه.

     والرصفُ إنّما هو تقديرٌ لما لم يأتِ بعد. أمّا اليومُ فله مصدرُه:
     ما خزّنه المعلّم، وإلّا فموضعُ الخطة. فلا تُقدَّر إلّا الأيّامُ
     التي بعد اليوم.
     ======================================================================= */
  const _td = todayISO();
  if (!_td || day <= _td) return;
  /* الخطةُ تُقرأ كما يقرؤها المولّد: cur() يمرُّ بحصر المنشأة فقد يحجبها،
     فتُحسب أيّامُ الركن بجدولةِ النظام العامّة بدل جدولة هذا الطالب، ويخلو
     الرصفُ من موضعِ خطةٍ يقيس عليه. وهو العطلُ نفسُه المعالَج في
     generateAssignments و advancePlanAfter. */
  const plan = (planOfStudent({ id: sid })) ||
    (cur("plans") || []).find(p => p && String(p.studentId) === String(sid));
  const all = asgOf(sid);
  const savedIds = (saved || []).map(x => String(x && x.id));

  list.forEach(function (a) {
    if (!a || !a.fromS || !(Number(a.qty) > 0)) return;
    if (a.aheadKind) return;                 /* تلاوةُ الجديد تتبع حفظَها بعد الرصف */
    if (savedIds.indexOf(String(a.id)) > -1) return;   /* مخزونٌ: لا يُقدَّر */
    const k = String(a.kind || "").replace("_makeup", "");
    if (k !== "hifz" && k !== "rev" && k !== "tilawah") return;

    /* المرجعُ: آخرُ واجبٍ من نوعه قبل هذا اليوم وله منتهًى */
    const ref = all
      .filter(x => x && String(x.kind || "").replace("_makeup", "") === k &&
                   Number(x.toS) > 0 && String(x.date) < day)
      .sort((x, y) => String(y.date).localeCompare(String(x.date)) ||
                      (Number(y.ts) || 0) - (Number(x.ts) || 0))[0];

    const days = (planPillarDays(k, plan, sid) || []);
    const cnt = function (fromISO, incl) {
      /* أيّامُ هذا الركن من fromISO إلى day — الأوّلُ داخلٌ إن incl */
      let m = 0, g = 0;
      const c = new Date(String(fromISO) + "T12:00:00Z");
      if (!incl) c.setUTCDate(c.getUTCDate() + 1);
      while (g++ < 400) {
        const iso = c.toISOString().slice(0, 10);
        if (iso >= day) break;
        if (!days.length || days.indexOf(dayNameOf(iso)) > -1) m++;
        c.setUTCDate(c.getUTCDate() + 1);
      }
      return m;
    };

    /* =================================================================
       ولا مرجعَ مخزون؟ فمن موضع الخطة — «مقدار الحفظ لا يتغيّر»
       -----------------------------------------------------------------
       الطالبُ قد لا يكون له في قاعدة البيانات واجبٌ محفوظٌ ألبتّة: كلُّ
       أيّامه تُولَّد عند العرض. وكانت هذه الدالّةُ تشترط مرجعاً مخزوناً،
       فإن لم تجده تركت الأيّامَ كما هي — فتقف كلُّها على موضع الخطة
       نفسِه: «الأنفال ٩ ← ١٦» في كلّ يوم.

       فإن لم يوجد مرجعٌ، فالمقياسُ موضعُ اليوم نفسِه (وهو ما تحسبه
       الخطة)، ويُعدّ معه يومُ اليوم: فغدٌ بعد مقدارِ يومٍ واحد، وبعد غدٍ
       بعد مقدارِ يومين — وهكذا.
       ================================================================= */
    let baseS = 0, baseA = 0, n = 0, tag = "";
    const dir = dirOf(a.direction);

    /* ومرجعٌ أقدمُ من موضعِ خطةٍ كُتب بعده لا يُقاس عليه */
    const _pTs = Number((plan || {})[k === "hifz" ? "hifzPosTs" : "revPosTs"]) || 0;
    const _refTs = ref ? (Number(ref.closedAt) || Number(ref.ts) || 0) : 0;
    const useRef = ref && !(_pTs && _pTs > _refTs);

    if (useRef) {
      const st1 = stepFrom(Number(ref.toS), Number(ref.toA), dir);
      if (!st1 || !(Number(st1.s) > 0) || !(Number(st1.a) > 0)) return;
      baseS = Number(st1.s); baseA = Number(st1.a);
      n = cnt(ref.date, false);
      tag = "r" + ref.id + "|" + ref.toS + ":" + ref.toA;
    } else {
      const td = _td;                            /* الحارسُ الزمنيُّ أعلاه */
      let base = null;
      try {
        base = (generateAssignments(sid, td) || [])
          .find(x => x && String(x.kind || "").replace("_makeup", "") === k) || null;
      } catch (e) { base = null; }
      const hasBase = !!(base && Number(base.fromS) > 0);
      if (hasBase) {
        baseS = Number(base.fromS); baseA = Number(base.fromA) || 1;
        tag = "p" + td + "|" + baseS + ":" + baseA;
      } else {
        /* =================================================================
           واليومُ قد لا يكون من أيّام هذا الركن — وموضعُ الخطة باقٍ
           -------------------------------------------------------------------
           «يبدأ من البقرة وجهاً كلَّ يوم، فيعطيه النظامُ كلَّ يومٍ وجهاً
           جديداً لا يكرّر واجبَ اليوم في غدٍ حتى تنتهي السورة».

           وكان المقياسُ واجبَ اليومِ وحدَه: فإن كان اليومُ الخميسَ وأيّامُ
           الحفظ من السبت إلى الأربعاء لم يجد المولّدُ للحفظ واجباً اليوم،
           فانصرفت هذه الدالّةُ بلا تقدير — فوقفت أيّامُ الأسبوع كلُّها على
           موضع الخطة الواحد: «البقرة ١» في السبت والأحد والاثنين سواء.

           وموضعُ الخطة نفسُه مقياسٌ كافٍ: منه يُعدّ وجهٌ لكلّ يومٍ من أيّام
           الركن. ولا يُعدّ اليومُ في الحسبة إلّا إن كان له فيه واجبٌ فعلاً،
           وإلّا طُوي وجهٌ لم يُعطَ لأحد.
           ================================================================= */
        const _pS = Number(plan && (k === "hifz" ? plan.hifzFromS : plan.revFromS)) || 0;
        const _pA = Number(plan && (k === "hifz" ? plan.hifzFromA : plan.revFromA)) || 1;
        if (!_pS) return;
        baseS = _pS; baseA = Math.max(1, _pA);
        tag = "q" + td + "|" + baseS + ":" + baseA;
      }
      n = cnt(td, hasBase);
    }
    if (n < 1) return;                 /* لا يومَ بينهما: الحسبةُ القائمةُ صحيحة */

    const key = [sid, k, day, tag, n, a.qty, a.unit, dir].join("|");
    if (Object.prototype.hasOwnProperty.call(TSTU_PRE_START, key)) {
      const v = TSTU_PRE_START[key];
      if (v) { a.fromS = v[0]; a.fromA = v[1]; a.toS = 0; a.toA = 0; }
      return;
    }
    TSTU_PRE_START[key] = null;        /* قيدَ الحساب */

    /* (٧٤٨) المراجعةُ تُقدَّر يوماً يوماً بقواعدها — انظر revProjectStart */
    if (k === "rev") {
      revProjectStart(a, plan, baseS, baseA, n, dir)
        .then(function (v) {
          TSTU_PRE_START[key] = v || 0;
          if (v) mount();
        })
        .catch(function (err) { console.warn("revProjectStart:", err); TSTU_PRE_START[key] = 0; });
      return;
    }

    Promise.resolve(rangeEnd(baseS, baseA, (Number(a.qty) || 0) * n, a.unit, dir))
      .then(function (e) {
        if (!e || !(Number(e.surah) > 0)) { TSTU_PRE_START[key] = 0; return; }
        const nx = stepFrom(Number(e.surah), Number(e.ayah), dir);
        if (!nx || !(Number(nx.s) > 0)) { TSTU_PRE_START[key] = 0; return; }
        if (Number(nx.a) > 0) {
          TSTU_PRE_START[key] = [Number(nx.s), Number(nx.a)];
          mount();
          return;
        }
        /* =================================================================
           والتنازليُّ يعبر حدَّ السورة فتعود آيتُه صفراً
           -------------------------------------------------------------------
           stepFrom تُعلّم الصفرَ (needEnd) حين يقع الموضعُ على أوّل سورةٍ
           فيكون التالي آخرَ التي قبلها — ورقمُ آخرِ آيةٍ لا يُعرف إلّا من
           جدول المصحف. وكانت الدالّةُ تردُّ الصفرَ وتنصرف، فيبقى اليومُ
           على موضعِ أمسِه بعينه: «الناس ١» في السبت والأحد سواء.

           فيُسأل الجدولُ عن آخر آياتها كما تفعل fixBackwardStarts
           بالواجبات المخزونة — ولا جدولَ أسماءٍ ولا تقديرَ هنا.
           ================================================================= */
        if (typeof Quran === "undefined" || !Quran.ayahCount) {
          TSTU_PRE_START[key] = 0; return;
        }
        return Promise.resolve(Quran.ayahCount(Number(nx.s))).then(function (c) {
          const _a = Number(c) || 0;
          if (!_a) { TSTU_PRE_START[key] = 0; return; }
          TSTU_PRE_START[key] = [Number(nx.s), _a];
          mount();
        });
      })
      .catch(function () { TSTU_PRE_START[key] = 0; });
  });
}

/* =========================================================================
   (٧٤٨) «في اليوم هي مضبوطة، لكن في الأيام القادمة تكون المشكلة — القواعد ليست ثابتة»
   -------------------------------------------------------------------------
   مراجعةُ الأيام القادمة كانت تُقدَّر قفزةً واحدة: مقدارُ يومٍ × عددِ الأيام من آخر ما سُمّع، بلا
   قواعد المراجعة — فتدخل التثبيتَ وما لم يُحفظ (من الناس: «١٠٦:٢» ثمّ «١٠٣:١» والتثبيتُ ١٠٦–١٠٥)،
   ولا تعود إلى أوّل المحفوظ إذا بلغت حدَّه (من الفاتحة: تقف على «الناس ٦» كلَّ يوم). أمّا يومُ اليوم
   فيُولَّد بقواعدها (revClampStart · asgCapToHifz) فيختلفان.
   فتُقدَّر يوماً يوماً بالقواعد نفسِها: كلُّ يومٍ يبدأ حيث انتهى الذي قبله، ويُقصّ عند حدّ المحفوظ خارجَ
   التثبيت، ويعود إلى أوّل المحفوظ إذا بلغه — كما يفعل المحرّكُ حين يأتي ذلك اليوم. خاصٌّ بالمراجعة.
   ========================================================================= */
function revProjectStart(a, plan, baseS, baseA, n, dir) {
  const qty = Number(a.qty) || 0;
  if (!(qty > 0) || typeof revClampStart !== "function") return Promise.resolve(0);
  const probe = (s0, a0, wrap) => {
    const p = Object.assign({}, a, { kind: "rev", fromS: s0, fromA: a0, toS: null, toA: null, direction: dir });
    delete p.note; delete p.capped;
    if (wrap) p._wrapHome = true;
    revClampStart(p, plan);
    delete p._wrapHome;
    return p;
  };
  const nextOf = (e) => {
    const nx = stepFrom(Number(e.surah), Number(e.ayah), dir);
    if (!nx || !(Number(nx.s) > 0)) return Promise.resolve(null);
    if (Number(nx.s) === Number(e.surah) && Number(nx.a) === Number(e.ayah)) return Promise.resolve({ s: nx.s, a: nx.a, wrap: true });
    if (Number(nx.a) > 0) return Promise.resolve({ s: Number(nx.s), a: Number(nx.a), wrap: false });
    if (typeof Quran === "undefined" || !Quran.ayahCount) return Promise.resolve(null);
    return Promise.resolve(Quran.ayahCount(Number(nx.s)))
      .then(c => (Number(c) > 0 ? { s: Number(nx.s), a: Number(c), wrap: false } : null));
  };
  let s = Number(baseS), aa = Number(baseA) || 1, wrap = false, i = 0;
  const step = () => {
    if (i >= n) {
      const p = probe(s, aa, wrap);
      if (p._noRev) return 0;
      return [Number(p.fromS), Number(p.fromA) || 1];
    }
    i++;
    const p = probe(s, aa, wrap);
    if (p._noRev) return 0;
    return Promise.resolve(rangeEnd(Number(p.fromS), Number(p.fromA) || 1, qty, a.unit, dir))
      .then(e => (e && Number(e.surah) > 0)
        ? Promise.resolve(asgCapToHifz(p, { surah: e.surah, ayah: e.ayah }))
        : null)
      .then(e => (e && Number(e.surah) > 0) ? nextOf(e) : null)
      .then(nx => {
        if (!nx) return 0;
        s = nx.s; aa = nx.a; wrap = !!nx.wrap;
        return step();
      });
  };
  return Promise.resolve(step());
}

function tcrcDuties(sid) {
  return dutiesOfDay(sid, attDate());
}

/* =========================================================================
   لماذا لا علاماتِ صحٍّ لهذا الطالب اليوم
   -------------------------------------------------------------------------
   كان الصفُّ يقول «لا واجبات» ولا يقول لماذا، فيُظنُّ عطلاً في العلامات
   وهي سليمة: الجدولُ الافتراضيُّ لا درسَ فيه يومَ الجمعة ألبتّة (الحفظُ
   والتثبيتُ السبت–الأربعاء، والمراجعةُ الخميس). والسببُ الآن مكتوبٌ في
   موضعه: يومٌ ليس يومَ دوامه · يومٌ بلا دروسٍ في الجدول · طالبٌ بلا خطة.
   ========================================================================= */
function tcrcNoneWhy(sid, dayISO) {
  /* اليومُ يُمرَّر صريحاً: شاشةُ الطالب يومُها TSTU.day وشاشةُ الحلقة
     يومُها STATE.attDate، وهما مستقلّان. والافتراضُ يبقى يومَ الحضور. */
  const d = dayISO || (attDate());
  const st = (cur("students") || []).find(x => String(x.id) === String(sid));
  if (!st) return "لا واجبات";
  if (st.attOnly) return "تحضيرٌ فقط";
  if (!isDutyDay(st, d)) return "ليس يومَ دوامه";
  if ((st.circleId != null) && st.circleId !== "" &&
      isHoliday(String(st.circleId), d)) return "إجازةُ الحلقة";

  const day = dayNameOf(d);
  if (day && typeof HW_DEFAULTS !== "undefined") {
    const any = HW_DEFAULTS.some(function (t) {
      const h = hwType(t.k);
      return h && h.on !== false && (h.days || []).indexOf(day) > -1;
    });
    if (!any) return "لا دروسَ يومَ " + day;
  }

  if (!planOfStudent(st)) return "لا خطةَ له";
  /* (E20) وأيّامُ خطته هو لا الأيّامُ العامّة: يومٌ في الجدول العامّ ليس من أيّام خطته */
  try {
    if (typeof generateAssignments === "function" && !(generateAssignments(st.id, d) || []).length && day)
      return "لا دروسَ في خطته يومَ " + day;
  } catch (e) { console.warn("tcrcNoneWhy: تعذّر توليدُ واجبات الطالب " + st.id + ":", e); }
  return "لا واجبات";
}

function tcrcMarks(sid) {
  const list = tcrcDuties(sid);
  /* «شيل كلَّ حاجة على يسار الطالب»: كان يُكتب سببُ غياب العلامات
     («ليس يومَ دوامه» ونحوه) مكانَها. رُفع النصُّ ويبقى الموضعُ خالياً.
     ودالّةُ السبب tcrcNoneWhy باقيةٌ في مكانها لم تُحذف. */
  if (!list.length) return "";
  /* عددُ العلامات = عددُ دروس اليوم، والمنجَزُ منها يخضرّ وحدَه */
  return list.map(a => {
    const done = a.status === "done";
    /* kindAr و k لا وجودَ لهما في سجلّ الواجب، فكان التلميحُ يقول «واجب»
       دائماً. الاسمُ في kindName وإلا kind — كما في بقيّة الشاشات. */
    const nm = a.kindName || a.kind || "واجب";
    /* العلامةُ زرٌّ يفتح بطاقةَ واجبها: كلُّ علامةٍ مرتبطةٌ بواجبٍ بعينه
       لا عدّادٌ شكليّ. و stopPropagation يمنع فتحَ صفحة الطالب معها. */
    /* «شيل دول ورجّع علاماتِ الصحّ اللي كانت موجودة»: جُرّبت العلامةُ
       تحمل اسمَ واجبها فازدحم الصفُّ، فعادت علامةً مجرّدةً كما كانت —
       واسمُ الواجب في تلميحها وفي السطر تحت الاسم. وهي زرُّ تفاصيله. */
    return `<button type="button" class="tq-mark${done ? " on" : ""}"
      onclick="event.stopPropagation();window.tcrcOpenDuty('${jsAttr(String(a.studentId))}','${
        jsAttr(String(a.id))}')"
      title="${esc(nm + " — " + (done ? "منجز" : "لم يُنجز"))}"
      aria-label="${esc(nm + " — " + (done ? "منجز" : "لم يُنجز"))}"
      >${ic("check", 13)}</button>`;
  }).join("");
}

/* =========================================================================
   سطرُ حال الواجبات تحت اسم الطالب في قائمة الطلاب
   -------------------------------------------------------------------------
   «أريد بطاقةَ الطالب من الخارج بنفس الشكل»: كان السطرُ الثاني يحمل
   المستوى أو اسمَ الحلقة — واسمُ الحلقة مكرَّرٌ في ترويسة الشاشة نفسِها،
   والمستوى لا يقول شيئاً عن يومه. فصار يقول حالَ واجباته بالكلمات إلى
   جانب العلامات: «الحفظ: منجَز، المراجعة: متبقٍ». ويعود إلى المستوى
   والحلقة حين لا واجباتِ لليوم، فلا يسقط شيء.

   والصيغةُ «الاسم: الحال» عمداً — فأسماءُ الأنواع تختلف تذكيراً وتأنيثاً
   («الحفظ منجَز» و«المراجعة منجَزة»)، والنقطتان تُغنيان عن المطابقة فلا
   يقع لحنٌ مع نوعٍ تُسمّيه الإدارةُ باسمٍ جديد.
   ========================================================================= */
function tcrcSummary(sid) {
  const list = tcrcDuties(sid);
  if (!list.length) return null;
  const txt = list.map(a => (a.kindName || a.kind || "واجب") + ": " +
    (a.status === "done" ? "منجَز" : "متبقٍ")).join("، ");
  const done = list.filter(a => a.status === "done").length;
  return { txt: txt, tone: done === list.length ? "all" : (done ? "some" : "none") };
}

/* السطرُ الثاني: حالُ الواجبات إن كانت، وإلا المستوى والحلقة كما كان */
function tcrcSubLine(s) {
  /* «شيل الكلام الذي تحت»: سطرُ ملخّص الواجبات («حفظ جديد: متبقٍ، مراجعة:
     متبقٍ») رُفع من تحت الاسم، فيبقى المستوى وحدَه. وحالُ الواجبات باقيةٌ
     في علامات الصفّ (tcrcMarks) وفي صفحة الطالب.
     ولم تُحذف tcrcSummary: هي كما هي لمن ينادها. */
  return `<small>${esc(stuLevelName(s) || s.circle || "—")}</small>` + stuLvDoneBadge(s);
}

/* (٦٩٢) «إذا وصل الطالبُ إلى نهاية المستوى لا يوجد له واجب — يكون هناك إشعارٌ بجانب اسمه:
   انتهى من المستوى الحالي، في انتظار اختبار». الحالُ من الخطة: موسومةٌ بانتظار الترقية
   (autoPromoteCheck)، أو بلغ حفظُه آخرَ مستواه (levelProgress) ولم يُوسَم بعد. عرضٌ فقط. */
function stuLvDone(st) {
  try {
    const plan = (stuActivePlanOf(st)) ||
                 (planOfStudent(st));
    if (!plan || plan.superseded === true) return false;
    if (plan.awaitingPromotion) return true;
    if (!plan.levelId) return false;
    const pr = levelProgress(plan);
    return !!(pr && pr.complete);
  } catch (e) { return false; }
}
window.stuLvDone = stuLvDone;
function stuLvDoneBadge(st) {
  return stuLvDone(st)
    ? ` <span class="lv-done-badge" title="انتهى من المستوى الحالي — في انتظار اختبار">${ic("flag", 11)} انتهى من المستوى · في انتظار اختبار</span>`
    : "";
}

/* ليس يومَه: لا واجبَ مجدولٌ له في هذا اليوم — لا لأنّه أنجز، بل لأنّ
   جدولَ أركانه لا يقع فيه. تُقاس من مولّد اليوم نفسِه لا بتخمين. */
function tcrcNotHisDay(sid, d) {
  try {
    const day = d || (attDate());
    const list = (dutiesOfDay(sid, day) || []);
    if (!list) return false;
    return list.length === 0;
  } catch (e) { return false; }
}

/* الضغطُ على علامةٍ يفتح صفحةَ الطالب على بطاقة واجبها */
window.tcrcOpenDuty = function (sid, asgId) {
  TSTU.id = String(sid || "");
  TSTU.tab = "plan";
  TSTU.day = attDate();
  STATE.page = "student";
  mount();
  setTimeout(function () {
    try { window.tstuDuty(asgId); } catch (e) { console.warn("tcrcOpenDuty:", e); }
  }, 60);
};

/* طلابُ الحلقة مرتَّبين أبجدياً — نصَّت الوثيقةُ على هذا الترتيب */
function tcrcStudents(c) {
  const list = circleMembers(c).slice();
  return list.sort((a, b) =>
    String(a.name || "").localeCompare(String(b.name || ""), "ar"));
}

/* =========================================================================
   شريطُ يوم الحلقة — دالّةٌ مشتركة
   -------------------------------------------------------------------------
   شاشةُ الحلقة عند المعلّم هي tcrcView وحدَها (PAGES["teacher/circle"]) — حُذفت
   teacherCircle القديمة في ٧٥٤، وكانت تُستبدَل بها عند الإقلاع فلا تُرسم أبداً.
   ========================================================================= */
function tcrcDayBar(studs, d) {
  const dName = dayNameOf(d);
  const isToday = String(d) === String(todayISO());
  return `<div class="tcd-bar">
    <button type="button" class="tcd-nav" data-action="att-shift" data-days="-1"
      title="اليوم السابق">${ic("arrowRight", 16)}</button>
    <div class="tcd-mid">
      <strong>${esc(dName || "")}${isToday ? " · اليوم" : ""}</strong>
      <small>${toArabicDigits(d)}</small>
    </div>
    <button type="button" class="tcd-nav" data-action="att-shift" data-days="1"
      title="اليوم التالي" ${isToday ? "disabled" : ""}>${ic("arrowLeft", 16)}</button>
    ${isToday ? "" : `<button type="button" class="btn btn-soft btn-sm tcd-now"
      onclick="STATE.attDate=todayISO();mount()">اليوم</button>`}
  </div>`;
}

/* =========================================================================
   اعتمادُ تحضير الطلاب — الكلُّ «حاضر» ابتداءً ثمّ يُعدَّل ويُعتمد
   ========================================================================= */
const TATT = { sel: {} };

/* =========================================================================
   تسجيلُ الحضور والغياب — بالتصميم المطلوب
   -------------------------------------------------------------------------
   كانت الحالاتُ أزراراً نصّيّةً في صفٍّ واحدٍ يضيق بها. وصارت كما في الصورة:
   سطرُ دليلٍ في الأعلى، ثمّ صفٌّ لكلّ طالبٍ فيه صورتُه واسمُه وأيقوناتُ
   الحالات على يساره، وزرُّ الاعتماد ثابتٌ في الأسفل.

   وأيقونةُ «متأخر» زائدةٌ على الصورة عمداً: الحالةُ قائمةٌ في النظام
   وتُحتسب في التقارير، فحذفُها من الاختيار يُفقد المعلّمَ رصدَها.
   ========================================================================= */
const ATT_ICO = { "حاضر": "eye", "متأخر": "clock", "مستأذن": "pause", "غائب": "x" };

function attStateIcon(st) { return ATT_ICO[st] || "check"; }

/* دليلُ الحالات فوق القائمة */
function tcrcAttLegend() {
  return `<div class="tat-legend">${ATT_STATES.map(st =>
    `<span class="tat-leg ${ATT_TINT[st] || ""}">${ic(attStateIcon(st), 14)} ${
      esc(attLabel(st))}</span>`).join("")}</div>`;
}

/* صفُّ طالبٍ في شاشة التسجيل.
   off: ليس اليومُ من أيام دوامه · locked: خانتُه مقفلةٌ (وضعُ التمويه) */
function tcrcAttRow(s, off, locked) {
  const sid = String(s.id);
  return `<div class="tat-row${off ? " off" : ""}${locked ? " locked" : ""}"
      data-sid="${jsAttr(sid)}"${off ? ' title="ليس اليومُ من أيام دوامه"' : ""}>
    <span class="tat-av">${(s.photo
      ? `<img src="${esc(s.photo)}" alt="">`
      : ic("user", 16))}</span>
    <span class="tat-name" title="${esc(s.name || "")}">${esc(s.name || "—")}</span>
    <span class="tat-opts">${ATT_STATES.map(st =>
      `<button type="button" class="tat-opt ${ATT_TINT[st] || ""}${
        TATT.sel[sid] === st ? " on" : ""}" title="${esc(attLabel(st))}"${
        locked ? " disabled" : ""}
        onclick="window.tcrcAttPick(this,'${jsAttr(sid)}','${jsAttr(st)}')"
        >${ic(attStateIcon(st), 17)}</button>`).join("")}</span>
  </div>`;
}

window.tcrcAttOpen = function () {
  const c = tcrcCircle();
  if (!c) { showToast("لا حلقةَ مفتوحة", "warn"); return; }
  /* «جهةُ التحضير» كانت تُحترم في شاشة الحضور ولا أثرَ لها هنا: فيحضّر
     المعلّمُ من شاشة حلقته وقد جُعل التحضيرُ للمشرف والإدارة وحدَهم. */
  if (!attMayTake(c.id)) return;
  const studs = tcrcStudents(c);
  if (!studs.length) { showToast("لا طلابَ في الحلقة", "warn"); return; }

  const d = attDate();
  if (teacherPastRO(d)) { teacherPastROToast(); return; }
  const map = attMap(d, String(c.id));
  TATT.sel = {};

  /* =======================================================================
     من ليس اليومُ من أيام دوامه لا يُخلط بالحاضرين
     -----------------------------------------------------------------------
     «عيّنتُ لطالبٍ أياماً معيّنةً واليومُ ليس منها، وفي التحضير ظهر لي مع
     بقيّة الطلاب». وكانت هذه الصحيفةُ تسرد الجميعَ سواءً وتُثبت للكلّ
     «حاضر» ابتداءً — فيُعتمد حاضراً في يومٍ ليس من أيامه أصلاً.

     والخيارُ للإدارة كما في شاشة الحضور (offDutyMode):
       • التمويه (الافتراض): يبقى في موضعه باهتاً وخانتُه مقفلة.
       • الفصل: يُعزل إلى قسمٍ أسفل القائمة، وتُترك خانتُه مفتوحةً
         لتحضيرٍ استثنائيٍّ إن حضر.
     وفي الحالين لا يُثبَّت له «حاضر» ابتداءً — فلا يُكتب له شيءٌ ما لم
     يختر المعلّمُ بنفسه. وما سُجِّل له من قبلُ يبقى ويُعرض.
     ======================================================================= */
  const offMode = (DB.settings || {}).offDutyMode === "split" ? "split" : "dim";
  const onD = [], offD = [];
  studs.forEach(s => {
    /* =====================================================================
       يومُه = ما تقوله قائمةُ الحلقة نفسُها
       ---------------------------------------------------------------------
       «من المفترض هؤلاء فقط الطلابُ الذين يُعتمد تحضيرُهم، لكن طلع لي
       الآن طالبٌ واحدٌ فقط».

       قائمةُ الحلقة تضع «ليس يومه» على من لا واجبَ له اليوم
       (tcrcNotHisDay)، وهذه الصحيفةُ كانت تحكم بجدول الأيّام وحدَه
       (isDutyDay) — فمن له واجبٌ مخزونٌ لليوم وجدولُه لا يذكر اليوم ظهر
       في القائمة بلا شارة وغاب عن التحضير. فافترقت الشاشتان.

       فيُحضَّر من كان اليومُ يومَه في جدوله، أو كان له واجبٌ اليوم —
       فمن لا يحمل «ليس يومه» في القائمة يظهر هنا. ويبقى «تحضيرٌ فقط»
       الذي لا واجبَ له يُحضَّر في أيّامه كما كان.
       ===================================================================== */
    const _onSched = isDutyDay(s, d);
    const _hasDuty = (!tcrcNotHisDay(s.id, d));
    ((_onSched || _hasDuty) ? onD : offD).push(s);
  });

  /* =======================================================================
     ومن ليس اليومُ يومَه لا يظهر في قائمة التحضير ألبتّة
     -----------------------------------------------------------------------
     «الطالبُ دوامُه كلَّ يومٍ ما عدا الجمعة: لا يُحضَّر يومَ الجمعة، ويُكتب
     عليه "ليس يومه" — والطلابُ الذين لا دوامَ لهم في هذا اليوم لا يظهرون
     في هذه القائمة.»

     فكانت الصحيفةُ تعرضهم باهتين أو في قسمٍ أسفلها. والآن تُسرد قائمةُ
     من دوامُه اليوم وحدَها، ومن ليس يومَه يبقى في قائمة الحلقة بشارة
     «ليس يومه» كما هو — ولا يُكتب له حضورٌ ولا غياب.

     ولا يُمحى ما سُجِّل له من قبل: الحفظُ يمرّ على TATT.sel وحدَها، ومن
     لم يُعرض لم يدخلها، فسجلُّه القديمُ إن كان يبقى بحرفه.
     ======================================================================= */
  if (!onD.length) {
    showToast("لا طلابَ دوامُهم اليوم (" + (dayNameOf(d) || "") + ") في هذه الحلقة", "info");
    return;
  }

  /* الافتراضُ «حاضر» كما نصّت الوثيقة، وما سُجِّل قبلُ يُحترم */
  onD.forEach(s => {
    const r = map[String(s.id)];
    TATT.sel[String(s.id)] = (r && r.status) || "حاضر";
  });

  /* (٦٧٨) «إذا كتبتُ غائباً ثمّ اعتمدتُ التحضير لا يمكن أن أغيّر شيئاً لليوم الذي اعتمدتُه»:
     المحفوظُ الذي لا يملك المعلّمُ تعديلَه (attEdit مطفأة أو انتهت المهلة) يُعرض مقفلاً هنا —
     كان يُعرض قابلاً للنقر ثمّ يُتجاوز عند الحفظ بلا أثر */
  const _lockedN = onD.filter(s => { const r = map[String(s.id)]; return r && !attEditOpen(r, true); }).length;
  const body = `${tcrcAttLegend()}
       ${_lockedN ? `<div class="tat-locknote" style="margin:6px 0 10px;font-size:13px;color:var(--text-faint)">${ic("lock", 14)}
         التحضير المعتمد لهذا اليوم مقفل (${toArabicDigits(_lockedN)}) — التعديل من الإدارة</div>` : ""}
       <div class="tat-list">${onD.map(s => {
         const r = map[String(s.id)];
         return tcrcAttRow(s, false, !!(r && !attEditOpen(r, true)));
       }).join("")}</div>`;

  openModal("تسجيل الحضور والغياب", esc(c.name || ""), body,
    `<button class="btn btn-primary tat-go" onclick="window.tcrcAttSave()">${
      ic("attend", 16)} اعتماد التحضير</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

/* =========================================================================
   تعديلُ حالة طالبٍ واحد
   -------------------------------------------------------------------------
   «يمكن وأنا أحضّر الكلَّ، واحدٌ غاب حضّرتُه بالغلط» — فلكلّ طالبٍ في قائمة
   الحلقة زرٌّ يفتح حالتَه وحدَها فتُبدَّل وتُحفظ، بلا إعادة تحضير الحلقة.
   ويُحترم ما سُجّل له اليوم فيظهر مختاراً.
   ========================================================================= */
/* «التحضير لاحقاً»: يعود إلى اللوحة بلا كتابةِ شيء — تأجيلٌ لا تسجيل */
window.tcrcAttLater = function () {
  showToast("أُجِّل التحضير — يبقى بانتظارك في هذه الحلقة", "info");
  go("dashboard");
};

window.tcrcAttOne = function (sid) {
  const c = tcrcCircle();
  if (!c) { showToast("لا حلقةَ مفتوحة", "warn"); return; }
  const st = (cur("students") || []).find(x => String(x.id) === String(sid));
  if (!st) { showToast("الطالب غير موجود", "warn"); return; }

  const d = attDate();
  const r = attMap(d, String(c.id))[String(sid)];
  if (r && !attEditOpen(r)) return;
  TATT.sel = TATT.sel || {};
  TATT.sel[String(sid)] = (r && r.status) || "حاضر";

  openModal("تعديل حالة الطالب", esc(st.name || ""),
    `${tcrcAttLegend()}<div class="tat-list">${tcrcAttRow(st)}</div>`,
    `<button class="btn btn-primary" onclick="window.tcrcAttOneSave('${jsAttr(sid)}')">${
      ic("check", 16)} حفظ الحالة</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.tcrcAttOneSave = function (sid) {
  const keep = {};
  keep[String(sid)] = TATT.sel[String(sid)];
  TATT.sel = keep;
  window.tcrcAttSave();
};

/* =========================================================================
   حالةٌ واحدةٌ للطالب لا أكثر
   -------------------------------------------------------------------------
   «من الممكن أن أكتب أنه حاضرٌ وغائبٌ ومستأذنٌ معاً، ولا أريد ذلك».
   والسببُ اختلافُ اسمٍ: صفُّ الطالب يُرسَم بصنف tat-row وأزرارُه tat-opt
   (في tcrcAttRow)، وهذه الدالّةُ كانت تبحث عن tatt-row و tatt-opt — وهما
   صنفا أزرارِ نوعِ الاختبار والتقدير، لا التحضير. فيرجع closest فارغاً
   فلا يُنزع وسمُ الاختيار عن الأخوة، فتبقى الحالاتُ مضيئةً كلُّها.
   (القيمةُ المحفوظة كانت واحدةً دائماً — الخللُ في المرئيّ وحدَه.)
   ========================================================================= */
window.tcrcAttPick = function (btn, sid, st) {
  TATT.sel[String(sid)] = String(st);
  const row = btn.closest(".tat-row");
  if (row) row.querySelectorAll(".tat-opt").forEach(b => b.classList.remove("on"));
  btn.classList.add("on");
};

window.tcrcAttSave = async function () {
  const c = tcrcCircle();
  if (!c) return;
  /* والحارسُ على الحفظ كذلك لا على الفتح وحدَه */
  if (!attMayTake(c.id)) return;
  const d = attDate();
  const map = attMap(d, String(c.id));
  let ok = 0, fail = 0, skip = 0, locked = 0;
  const jobs = [];
  if (!Array.isArray(DB.attendance)) DB.attendance = [];

  for (const sid of Object.keys(TATT.sel)) {
    const st = (cur("students") || []).find(x => String(x.id) === String(sid));
    /* من لا تجده القراءةُ المصفّاة يُعدّ ولا يُسكت عنه: كان يُتجاوَز بصمتٍ
       فتقول الرسالةُ «اعتُمد تحضيرُ ٠ طالباً» — نجاحٌ بلا شيءٍ محفوظ */
    if (!st) { skip++; continue; }
    const old = map[String(sid)];
    /* المحفوظُ لا يُعدَّل بلا صلاحيته (attEdit ومهلةُ التعديل) — ويُعدّ (٤٣٢) */
    if (old && !attEditOpen(old, true)) {
      if (String(old.status || "") !== String(TATT.sel[sid] || "")) locked++;
      else ok++;                 /* محفوظٌ بالحالة نفسِها: لا تعديلَ فيه */
      continue;
    }
    const rec = old || { id: "at" + Date.now() + "-" + sid, studentId: String(sid),
                         date: d, circleId: String(c.id) };
    /* لقطةُ القديم: إن ردّ الخادمُ الكتابةَ عاد كما كان */
    const _attSnap = old ? JSON.parse(JSON.stringify(old)) : null;
    rec.student = st.name || "";
    rec.circle = c.name || "";
    rec.circleId = String(c.id);
    /* =====================================================================
       نوعُ الحقل يُسوّى عند كلّ حفظ
       ---------------------------------------------------------------------
       «أحضّر الطالبَ فيقول تمّ، ثمّ لا يقرأ أنه حاضر»: قاعدةُ الخادم تشترط
       studentId is string و date is string. والسجلُّ القديم يُعاد كما هو
       (rec = old) فيحمل معرّفاً رقميّاً من بياناتٍ أقدم — فتُردّ الكتابة.
       فتُسوّى الأنواعُ هنا عند كلّ حفظ، فيمرّ القديمُ كما يمرّ الجديد.
       ولا يتغيّر المعنى: القيمةُ هي هي، نصّاً بدل رقم.
       ===================================================================== */
    rec.studentId = String(sid);
    rec.date = String(d);
    rec.status = TATT.sel[sid];
    /* =====================================================================
       السجلُّ يحمل منشأتَه وفترتَه — كما يكتبه شاشةُ الحضور سواءً بسواء
       ---------------------------------------------------------------------
       «آخذُ الغيابَ وأضغط حفظ، وأدخل ثانيةً فلا تُحفظ البيانات».

       وهذه الصحيفةُ كانت تكتب سجلّاً عارياً: معرّفُ الطالب والتاريخُ
       والحلقةُ والحالة، بلا مسجدٍ ولا مجمّعٍ ولا فترة. وشاشةُ الحضور تكتب
       المنشأةَ والفترةَ مع كلّ سجلّ — فافترق سجلّانِ لمجموعةٍ واحدة.

       وما لا منشأةَ له لا يراه صاحبُ النطاق: facilityFilter تُسقط ما لا
       مسجدَ له ولا مجمّع إلا أن تُدركه حلقتُه، و scopeStamp لا تبصم
       للمعلّم (البصمُ لمديرِ المسجد). فيُكتب التحضيرُ ويغيب عمّن كتبه.

       فيحمل السجلُّ منشأةَ الطالب وحلقتِه وفترةَ العمل. والقيمُ منقولةٌ من
       سجلّ الطالب وحلقتِه لا مخترعة، ولا يتغيّر بها ارتباطُ طالبٍ ولا
       حلقة: هذه حقولُ سجلِّ الحضور نفسِه.
       ===================================================================== */
    if (!rec.mosqueId) {
      const mq = st.mosqueId || c.mosqueId || "";
      if (mq) rec.mosqueId = String(mq);
    }
    if (!rec.complexId) {
      const cx = st.complexId || c.complexId || "";
      if (cx) rec.complexId = String(cx);
    }
    if (!rec.termId) {
      const tm = (activeTermId()) ||
                 (termOfDate(d));
      if (tm) rec.termId = String(tm);
    }
    /* واليومُ من أيام دوامه؟ يُحفظ ليُقرأ في التقارير بلا إعادة حساب */
    try {
      rec.onDuty = isDutyDay(st, d);
    } catch (e) { softFail("tcrcAttSave", e); }
    rec.by = meUser().email || "";
    rec.ts = Date.now();
    if (!old) DB.attendance.push(rec);
    /* =====================================================================
       النتيجةُ تُنتظر ويُقال صدقُها
       ---------------------------------------------------------------------
       كانت الكتابةُ تُطلق ولا تُنتظر، والرسالةُ تقول «اعتُمد» دائماً ولو
       ردَّها الخادم. فيطمئنُّ المعلّمُ وقد ضاع تحضيرُه — ولا يعلم إلا حين
       يعود فلا يجده. الآن يُنتظر الجوابُ ويُقال ما كان.
       ===================================================================== */
    /* =====================================================================
       الكتابةُ تُطلق للجميع معاً ثمّ يُنتظر الجوابُ مرّةً واحدة
       ---------------------------------------------------------------------
       «عند اعتماد التحضير يأخذ وقتاً طويلاً حتى يستجيب»: كانت كلُّ كتابةٍ
       تُنتظر قبل التي تليها، فحلقةٌ فيها عشرون طالباً عشرون ذهاباً وإياباً
       إلى الخادم متتاليةً — ثوانٍ طويلةٌ والشاشةُ واقفة.

       والكتاباتُ مستقلّةٌ لا يتوقّف بعضُها على بعض، فتُطلق جميعاً ثمّ
       يُنتظر مجموعُها مرّةً واحدة: زمنُ أبطئها لا زمنُ مجموعها. ولا يتغيّر
       شيءٌ في المكتوب ولا في الحساب — الصدقُ نفسُه: ما وصل يُعدّ وما رُدّ
       يُقال.
       ===================================================================== */
    /* المردودُ لا يبقى في الذاكرة: كان يبقى فتُعدّ الحلقةُ محضَّرةً وتظهر «تمّ اعتماد تحضير
       اليوم» فوق تنبيه «لم يصل تحضيرُ ٤ من ٤» — وعند إعادة التحميل لا شيء */
    const _attUndo = function () {
      if (_attSnap) { recRestore(rec, _attSnap); return; }
      const k = (DB.attendance || []).indexOf(rec); if (k > -1) DB.attendance.splice(k, 1);
    };
    jobs.push(Promise.resolve(persistSet("attendance", rec))
      .then(function (r) { if (r) ok++; else { fail++; _attUndo(); } })
      .catch(function () { fail++; _attUndo(); }));
  }

  /* والنافذةُ تُغلق فوراً: العملُ جارٍ والنتيجةُ تُقال عند تمامه */
  closeModal();
  await Promise.all(jobs);
  /* (٦٣٦) الإجازةُ التلقائيةُ تُرفع متى وصل التحضير: تُكتب حين ينتهي وقتُ الحلقة بلا حضورٍ مسجَّل،
     وكان تحضيرٌ ردّه الخادمُ طوالَ اليوم يُنشئها — فبقيت «إجازةُ الحلقة» على الطلاب بعد أن حُضّروا.
     التلقائيةُ وحدَها (auto)؛ الإجازةُ التي وضعها إنسانٌ لا تُمسّ */
  if (ok) {
    const _hid = "hol_" + d + "__" + c.id;
    const _hol = (DB.workflow || []).find(x => x && String(x.id) === _hid);
    if (_hol && _hol.auto === true) {
      DB.workflow.splice(DB.workflow.indexOf(_hol), 1);
      persistDelete("workflow", _hid);
    }
  }
  if (locked) {
    showToast("لم يُعدَّل تحضيرُ " + toArabicDigits(locked) +
              " طالباً محفوظٍ سابقاً — تعديلُ المحفوظ غيرُ متاحٍ في صلاحياتك", "warn");
    if (!ok && !fail) { mount(); return; }
  }
  if (fail) {
    showToast("لم يصل تحضيرُ " + toArabicDigits(fail) + " من " +
              toArabicDigits(ok + fail) + " — الخادمُ ردَّ الكتابة", "warn");
  } else if (!ok) {
    /* الصفرُ لا يُقال نجاحاً */
    showToast(skip
      ? "لم يُسجَّل أحد — " + toArabicDigits(skip) +
        " من المحدَّدين ليسوا في بيانات نطاقك"
      : "لم يُسجَّل أحد — لم تُحدَّد حالةُ أيّ طالب", "warn");
  } else if (skip) {
    showToast("اعتُمد تحضيرُ " + toArabicDigits(ok) + " طالباً، و" +
              toArabicDigits(skip) + " لم أجدهم في بيانات نطاقك", "warn");
  } else {
    showToast("اعتُمد تحضيرُ " + toArabicDigits(ok) + " طالباً", "success");
  }
  mount();
};

/* =========================================================================
   ضمُّ طالبٍ إلى الحلقة — بصلاحيةٍ تمنحها الإدارة
   -------------------------------------------------------------------------
   «تظهر علامة + أعلى قائمة الطلاب، لكن ظهورها يعتمد على صلاحية تمنحها
   الإدارة للمعلم». والصلاحيةُ هي addStudent في «إدارة الصلاحيات»، وتُفحص
   هنا ثانيةً لا في الزرِّ وحدَه. والحقولُ أساسيّةٌ كما نصّت الوثيقة، وما
   بقي يُورَث من الحلقة: مسجدُها ومجمّعُها ومعلّمُها وأيّامُها.
   ========================================================================= */
window.tcrcAddOpen = function () {
  const c = tcrcCircle();
  if (!c) { showToast("لا حلقةَ مفتوحة", "warn"); return; }
  if (!teacherCan("addStudent")) {
    showToast("صلاحيةُ ضمّ طالبٍ جديد غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  const lvs = (cur("levels") || []);
  const prgs = prgPickList(c.program);

  openModal("إضافة طالب", esc(c.name || ""),
    `<div class="form-grid">
      <div class="field full"><label>اسم الطالب <span class="req">*</span></label>
        <input id="tsa_name" placeholder="الاسم الثلاثي"></div>
      <div class="field"><label>نوع التسجيل <span class="req">*</span></label>
        <select id="tsa_enroll">
          <option value="">— اختر —</option>
          <option value="plan">تُنسب لخطة</option>
          <option value="attend">تحضير فقط</option>
        </select></div>
      <div class="field"><label>تاريخ الميلاد</label>
        <input id="tsa_birth" type="date"></div>
      <div class="field"><label>رقم الهوية</label>
        <input id="tsa_idno" inputmode="numeric"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
      <div class="field"><label>جوال الطالب</label>
        <input id="tsa_phone" type="tel" inputmode="numeric"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
      <div class="field"><label>جوال وليّ الأمر</label>
        <input id="tsa_parent" type="tel" inputmode="numeric"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
      <div class="field"><label>المستوى</label>
        <select id="tsa_level"><option value="">—</option>${lvs.map(l =>
          `<option value="${jsAttr(l.id)}">${esc(l.name || "—")}</option>`).join("")}</select></div>
      <div class="field"><label>البرنامج</label>
        <select id="tsa_program">${(prgs.length ? prgs : [{ name: "—" }]).map(p =>
          `<option${String(p.name) === String(c.program || "") ? " selected" : ""}
            >${esc(p.name || "—")}</option>`).join("")}</select></div>
    </div>
    ${noteCard("يُضَمُّ الطالبُ إلى حلقة «" + esc(c.name || "") +
      "» ويرث مسجدَها ومعلّمَها وأيّامَها.")}`,
    `<button class="btn btn-primary" onclick="window.tcrcAddSave()">${ic("check", 16)} حفظ</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.tcrcAddSave = function () {
  const c = tcrcCircle();
  if (!c) return;
  if (!teacherCan("addStudent")) {
    showToast("صلاحيةُ ضمّ طالبٍ جديد غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  const name = val("#tsa_name");
  if (!name) { showToast("اسم الطالب مطلوب", "warn"); return; }
  const enroll = val("#tsa_enroll", "");
  if (!enroll) { showToast("اختر نوع التسجيل: تُنسب لخطة أم تحضير فقط", "warn"); return; }
  { const tIdErr = stuIdNoError(val("#tsa_idno", ""), null);
    if (tIdErr) { showToast(tIdErr, "warn"); return; } }
  /* السعةُ تُحترم كما في نموذج الإدارة: الحلقةُ المكتملة لا تقبل */
  if (circleFull(c)) {
    showToast("حلقة " + (c.name || "") + " مكتملة — راجع الإدارة", "warn"); return;
  }

  const birth = val("#tsa_birth", "");
  const lvId  = val("#tsa_level", "");
  const o = {
    id: Date.now(), name,
    complexId: c.complexId != null ? c.complexId : (STATE.complexId || ""),
    mosque: c.mosque || "", mosqueId: c.mosqueId || "",
    circle: c.name || "", circleId: String(c.id),
    teacher: c.teacher || "", teacherId: c.teacherId ? String(c.teacherId) : "",
    days: c.days || "يومياً",
    attType: "دوام كامل",
    birth: birth,
    age: (function () { const a = ageFromBirth(birth); return a == null ? "—" : String(a); })(),
    idNo: val("#tsa_idno", ""),
    phone: val("#tsa_phone", ""),
    parent: val("#tsa_parent", "") || "—", parentRel: "الأب",
    /* «تحضير فقط» بلا برنامجٍ ولا مستوى (٤٣٢) */
    program: enroll === "attend" ? "" : val("#tsa_program", ""),
    levelId: enroll === "attend" ? "" : lvId,
    level: enroll === "attend" ? "" : (lvId ? lvNameById(lvId) : ""),
    enrollType: enroll,
    progress: 0, delays: 0, status: "نشط",
    /* مَن ضمَّه: يُعرف في التقارير أنّ المعلّمَ هو من أضافه لا الإدارة */
    addedBy: meUser().name || "",
    joinedAt: Date.now()
  };
  if (!Array.isArray(DB.students)) DB.students = [];
  DB.students.push(o);
  /* (٤٨٤) «أُضيف» بعد ردّ الخادم: كان يظهر ويبقى في الحلقة طالبٌ لم يُحفظ.
     إن رُفض يُرفع من الذاكرة وتبقى النافذةُ بما كُتب فيها (رسالةُ الرفض من persistFail) */
  return Promise.resolve(persistSet("students", o)).then(ok => {
    if (!ok) {
      const i = DB.students.indexOf(o); if (i > -1) DB.students.splice(i, 1);
      mount();
      return false;
    }
    closeModal();
    showToast("أُضيف الطالبُ «" + name + "» إلى الحلقة", "success");
    mount();
    return true;
  });
};

/* =========================================================================
   صفحةُ الطالب — أدواتُه في أعلاها ثمّ خطّةُ تسميعه
   -------------------------------------------------------------------------
   «عند الضغط على الطالب تظهر صفحة خاصة به. في أعلى الصفحة تظهر الأدوات
   الأساسية: خطة التسميع · طلب اختبار · المراسلة إذا كانت صلاحية التواصل
   مفعلة». والخطّةُ تُعرض كما سجّلتها الإدارةُ — عرضاً لا تعديلاً.
   ========================================================================= */
const TSTU = { id: "", tab: "plan", day: "" };

function tstuStudent() {
  return (cur("students") || []).find(s => String(s.id) === String(TSTU.id)) || null;
}

window.tcrcOpenStudent = function (id) {
  if (!teacherCan("viewStudent")) {
    showToast("صلاحيةُ الاطلاع على بيانات الطالب غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  TSTU.id = String(id || "");
  TSTU.tab = "plan";
  TSTU.day = "";
  go("student");
};

/* المراسلة: الطالبُ محدَّدٌ مسبقاً في شاشة الرسائل القائمة */
window.tstuMsg = function () {
  const st = tstuStudent();
  if (!st) return;
  if (!teacherCan("msgStudents")) {
    showToast("صلاحيةُ مراسلة الطلاب غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  TMSG.to = "student";
  TMSG.picked = [String(st.id)];
  go("messages");
};

function teacherStudent() {
  if (!teacherCan("viewStudent")) {
    return `<div class="page">${pageHead("الطالب", "", backArrow())}
      <div class="card">${emptyState("الاطلاعُ على بيانات الطالب غيرُ مفعَّلٍ لحسابك",
        "الصلاحيةُ تُمنح من «إدارة الصلاحيات».")}</div></div>`;
  }
  const st = tstuStudent();
  if (!st) {
    return `<div class="page">${pageHead("الطالب", "", backArrow())}
      <div class="card">${emptyState("لا طالبَ مفتوح", "اختر طالباً من قائمة الحلقة.")}</div></div>`;
  }
  const c = (cur("circles") || []).find(x => String(x.id) === String(st.circleId || ""));
  const canMsg  = teacherCan("msgStudents");
  const canExam = teacherCan("examRequest");
  /* canPlan و p انتقلا إلى tstuPlanBox مع الخطة — لا يُقرآن هنا بعد اليوم */

  const tools = `<div class="tst-tools">
    ${teacherCan("editPlan") ? `<button type="button" class="tst-tool"
      onclick="window.tstuPlanOpen()">${ic("book", 16)} خطة التسميع</button>` : ""}
    ${canExam ? `<button type="button" class="tst-tool"
      onclick="window.tstuExamOpen()">${ic("exam", 16)} طلب اختبار</button>` : ""}
    ${canMsg ? `<button type="button" class="tst-tool"
      onclick="window.tstuMsg()">${ic("chat", 16)} المراسلة</button>` : ""}
    ${/* نقاطُ التحفيز: «قابلةٌ للتحكم من خلال صلاحيات الإدارة» */
      teacherCan("points") ? `<button type="button" class="tst-tool"
      onclick="window.tstuPoints()">${ic("star", 16)} إضافة نقاط تحفيزية</button>` : ""}
    ${/* تعديلُ بيانات الطالب ونقلُه: مفتاحاهما في «إدارة الصلاحيات» */
      teacherCan("editStudent") ? `<button type="button" class="tst-tool"
      onclick="window.tstuEdit()">${ic("edit", 16)} تعديل بيانات الطالب</button>` : ""}
    ${teacherCan("moveStudent") ? `<button type="button" class="tst-tool"
      onclick="window.tstuMove()">${ic("swap", 16)} نقل الطالب</button>` : ""}
    ${/* (٤٧٦) نسبُ الطالب إلى برنامجٍ ومستوى — نافذةُ الإدارة نفسُها */
      teacherCan("planProgram") ? `<button type="button" class="tst-tool"
      onclick="window.spProgLevel('${jsAttr(String(st.id))}')">${ic("grid", 16)} الانتساب إلى خطة${
        stuProgramName(st) ? " · " + esc(stuProgramName(st)) : ""}</button>` : ""}
  </div>`;

  /* =======================================================================
     خطةُ التسميع صارت في نافذةٍ تُفتح من زرّها الأعلى
     -----------------------------------------------------------------------
     «ألغِ خطةَ التسميع من الصفحة الرئيسة، خلّيها في الزرّ اللي في الأعلى
     لمّا أدوس عليه فقط، ولمّا تكون الإدارةُ مديةً صلاحيةً للمعلّم لتعديل».

     كانت البطاقةُ مرسومةً في أسفل صفحة الطالب دائماً، فتزاحم واجباتِ يومه
     وهي مسارُه لا عملَ اليوم. صارت تُفتح من زرّ «خطة التسميع» الأعلى، ولا
     يُرسم الزرُّ إلّا لمن أعطته الإدارةُ صلاحيةَ تعديل الخطة (editPlan).

     والمحتوى كما كان حرفاً بحرف: الحفظُ الجديد والمراجعةُ والمستوى ونسبةُ
     الإنجاز وملاحظةُ الطالب، وزرّا «تحديد الحفظ» و«تحديد المراجعة» في ذيل
     النافذة. وحارسُ «الاطلاع على الخطة» (viewPlan) باقٍ داخلها.

     والسلسلةُ كما كانت: خطةٌ ← واجبٌ يُولَّد ← تقييمٌ واعتماد. وزرّا تحديد
     الحفظ والمراجعة يفتحان نافذةَ «تحديد الواجب» (modalDuty) نفسَها.
     ======================================================================= */
  /* الواجباتُ في بطاقتها: تقويمٌ بأيّامه ثمّ شرائطُ واجبات اليوم المختار
     ونتائجُه — وهي خارج حجب «الاطلاع على الخطة» لأنّها عملُ يومه لا مساره. */
  /* الترتيبُ كما في الصورة: «التقويم» بعنوانه، ثمّ «درس اليوم» بصفوفه.
     والعنوانُ يحمل التاريخَ إن كان اليومُ المختارُ غيرَ اليوم. */
  const duties = `
    <div class="tsc-h">التقويم</div>
    ${tstuCalendar(st)}
    <div class="tsc-h tsc-h2">${
      tstuDay() === tstuToday() ? "درس اليوم" : "درسُ " + esc(tstuDay())}</div>
    ${tstuDutyCards(st)}
    ${tstuDayResults(st)}`;

  return `<div class="page">
    ${pageHead(st.name || "الطالب", (c && c.name) || st.circle || "", backArrow())}
    ${tools}
    <div style="height:14px"></div>
    ${/* علامةُ الغياب على بطاقته — «توضّح أنّه غائبٌ أو مستأذن» */
      (attAbsentBar(st.id, (tstuDay()), false))}
    ${tstuStatCards(st)}
    <div class="card">${duties}</div>
  </div>`;
}

/* =========================================================================
   خطةُ التسميع عند المعلّم بشكل بطاقة الإدارة نفسِه
   -------------------------------------------------------------------------
   «أريد خطةَ التسميع أن تكون بنفس هذا الشكل» — وهو شكلُ خطةِ التسميع في
   بطاقة الطالب عند الإدارة: ثلاثُ بطاقاتٍ بمفاتيحِ تشغيل، تحت كلٍّ نوعُ
   الكمية والكميةُ والاتجاهُ والابتداءُ بالسورة والآية، وزرُّ «تحديث».

   ولا نموذجَ جديد: الحقولُ هي حقولُ st.plan نفسُها التي تقرؤها bplOf
   وتكتبها بطاقةُ الإدارة (hifzOn · hifzType · hifzQty · hifzDir ·
   hifzSura · hifzAyah · tatOn · tatCount · revOn · …)، والضوابطُ هي
   ضوابطُها بمعرّفاتها نفسِها (spTog · spQtyType · spDir · spAyah ·
   spFillSurahs)، فلا تفترق شاشةُ المعلّم عن شاشة الإدارة في حرف.

   والحفظُ يمرُّ بـ spSyncEnginePlan كما يمرُّ حفظُ الإدارة: هي التي تترجم
   ما في ملفّ الطالب إلى سجلّ المحرّك. ولا يُمَسُّ ارتباطٌ: لا مسجدَ ولا
   مجمّعَ ولا حلقةَ ولا برنامجَ ولا مستوى.

   وبُناةُ الضوابط الثلاثة (قائمةُ الكمية · أزرارُ الاتجاه · صفُّ الابتداء)
   مكتوبةٌ هنا بنصّها لأنّ نظيراتِها متغيّراتٌ محليّةٌ داخل panelStudent،
   ونقلُها إلى الخارج يمسّ شاشةً عاملةً لم يُطلب مسُّها.
   ========================================================================= */
function tstuPlanBox(st) {
  if (!teacherCan("viewPlan")) {
    return noteCard("صلاحيةُ الاطلاع على الخطة غيرُ مفعَّلةٍ لحسابك.");
  }
  const pl = bplOf(st);
  const sp = st.plan || {};
  /* برنامجٌ مقدارُه ثابت: لا يُعرض غيرُه */
  const _fxQ = prgFixedQty(st.program);
  if (_fxQ) { pl.hifzType = PLAN_QTY_TYPE[0]; pl.hifzQty = _fxQ; }

  /* الموضعُ الحيُّ من سجلّ المحرّك — كما تقرؤه بطاقةُ الإدارة */
  const livePos = (which) => {
    try {
      const rec = planOfStudent(st);
      if (!rec) return null;
      const n = Number(which === "rev" ? rec.revFromS : rec.hifzFromS) || 0;
      if (!n) return null;
      const nm = surahName(n);
      /* فهرسُ السور لم يصل بعد: يُطلب، ويبقى رقمُ السورة وآيتُها من سجلّ
         المحرّك (sidx) فتختارها spFillSurahs حين يصل الفهرس. وكان يردّ null
         فتُعرض سورةُ ملفّ الطالب القديمة — فيرى من فُتحت له البطاقةُ قبل
         وصول الفهرس سورةً وآيةً غيرَ التي يراها من فُتحت له بعده. */
      if (!nm) { try { reciteLoadSurahs(); } catch (e) { softFail("livePos", e); } }
      return { sura: nm, sidx: n,
               ayah: Math.max(1, Number(which === "rev" ? rec.revFromA : rec.hifzFromA) || 1) };
    } catch (e) { return null; }
  };
  const posH = livePos("hifz");
  const posR = livePos("rev");

  const qtySel = (id, v, opts, onch) => `<select id="${id}" class="sp-sel"${
      onch ? ` onchange="${onch}"` : ""}>
      ${opts.map(o => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;

  /* اللفظُ على الزرّ بعُرف صاحب النظام، والقيمةُ المخزَّنةُ كما هي */
  const dirBtns = (name, v, opts) => `<div class="sp-seg">
      ${opts.map(o => `<button type="button" class="sp-segb${o === v ? " on" : ""}"
        onclick="window.tstuDirSet(this,'${name}','${jsAttr(o)}')">${esc(o)}${
          planDirHint(o) ? ` <small>(${esc(planDirHint(o))})</small>` : ""}</button>`).join("")}
      <input type="hidden" id="${name}" value="${esc(v)}">
    </div>`;

  const startRow = (pfx, sura, ayah, dirId, dirVal, sidx) => `
    <div class="sp-start">
      <label>${ic("target", 13)} الابتداء — السورة والآية</label>
      <div class="sp-startrow">
        <select id="${pfx}Sura" class="sp-sel sp-sura" data-dir="${esc(dirId)}"
          data-sidx="${Number(sidx) > 0 ? Number(sidx) : ""}"
          data-cur="${esc(sura || (spDirKey(dirVal) === "backward" ? "الناس" : "الفاتحة"))}"
          onchange="window.ayahCap('${pfx}Ayah','${pfx}Sura')">
          <option>${esc(sura || (spDirKey(dirVal) === "backward" ? "الناس" : "الفاتحة"))}</option>
        </select>
        <div class="sp-step">
          <button type="button" onclick="window.spAyah('${pfx}', 1)">+</button>
          <input id="${pfx}Ayah" type="number" min="1" value="${Number(ayah) || 1}"
            data-sura="${pfx}Sura" oninput="window.ayahCap('${pfx}Ayah')"
            onchange="window.ayahCap('${pfx}Ayah')">
          <button type="button" onclick="window.spAyah('${pfx}', -1)">−</button>
        </div>
      </div>
    </div>`;

  return `<div class="sp-page tstu-plan">
    <section class="sp-card sp-hifz${pl.hifzOn ? "" : " sp-off"}">
      <div class="sp-plrow">
        <span class="sp-pldot"></span>
        <span class="sp-plname"><b>حفظ</b>
          <span class="sp-plsum">${esc(pl.hifzType)} · ${esc(pl.hifzQty)}</span></span>
        <button type="button" class="bpl-tog${pl.hifzOn ? " on" : ""}" id="spHifzTog"
          onclick="window.spTog(this,'spHifzOn')"><span class="bpl-knob"></span></button>
        <input type="hidden" id="spHifzOn" value="${pl.hifzOn ? 1 : 0}">
      </div>
      <div class="sp-grid">
        <div class="sp-field"><label>نوع الكمية</label>${qtySel("spHifzType", pl.hifzType,
          _fxQ ? [PLAN_QTY_TYPE[0]] : PLAN_QTY_TYPE, _fxQ ? "" : "window.tstuQtyType(this,'spHifzQty')")}</div>
        <div class="sp-field" id="spHifzQtyBox">${_fxQ ? spQtyFixed("spHifzQty", _fxQ) : spQtyCtl("spHifzQty", pl.hifzQty, pl.hifzType)}</div>
        <div class="sp-field"><label>الاتجاه</label>${dirBtns("spHifzDir", pl.hifzDir, PLAN_DIR)}</div>
      </div>
      ${startRow("spHifz", (posH && posH.sura) || sp.hifzSura,
                 (posH && posH.ayah) || sp.hifzAyah, "spHifzDir", pl.hifzDir, posH && posH.sidx)}
      ${/* (٦٦٨) */ st && st.id ? planBackBtn(st.id) : ""}
    </section>

    <section class="sp-card sp-fix${pl.tatOn ? "" : " sp-off"}">
      <div class="sp-plrow">
        <span class="sp-pldot"></span>
        <span class="sp-plname"><b>تثبيت</b>
          <span class="sp-plsum">${toArabicDigits(pl.tatCount)} دروس</span></span>
        <button type="button" class="bpl-tog${pl.tatOn ? " on" : ""}"
          onclick="window.spTog(this,'spTatOn')"><span class="bpl-knob"></span></button>
        <input type="hidden" id="spTatOn" value="${pl.tatOn ? 1 : 0}">
      </div>
      <div class="sp-grid">
        <div class="sp-field"><label>عدد الدروس</label>
          <div class="sp-step">
            <button type="button" onclick="window.spNum('spTatCount', 1)">+</button>
            <input id="spTatCount" type="number" min="0" value="${pl.tatCount}">
            <button type="button" onclick="window.spNum('spTatCount', -1)">−</button>
          </div></div>
      </div>
    </section>

    <section class="sp-card sp-rev${pl.revOn ? "" : " sp-off"}">
      <div class="sp-plrow">
        <span class="sp-pldot"></span>
        <span class="sp-plname"><b>مراجعة</b>
          <span class="sp-plsum">${esc(pl.revType)} · ${esc(pl.revQty)}</span></span>
        <button type="button" class="bpl-tog${pl.revOn ? " on" : ""}"
          onclick="window.spTog(this,'spRevOn')"><span class="bpl-knob"></span></button>
        <input type="hidden" id="spRevOn" value="${pl.revOn ? 1 : 0}">
      </div>
      <div class="sp-grid">
        <div class="sp-field"><label>نوع الكمية</label>${qtySel("spRevType", pl.revType,
          PLAN_QTY_TYPE, "window.tstuQtyType(this,'spRevQty')")}</div>
        <div class="sp-field" id="spRevQtyBox">${spQtyCtl("spRevQty", pl.revQty, pl.revType)}</div>
        <div class="sp-field"><label>اتجاه المراجعة</label>${dirBtns("spRevDir", pl.revDir, PLAN_DIR_REV)}</div>
      </div>
      ${startRow("spRev", (posR && posR.sura) || sp.revSura,
                 (posR && posR.ayah) || sp.revAyah, "spRevDir", pl.revDir, posR && posR.sidx)}
    </section>
    ${spLevelDutiesHtml(st, false)}

    <!-- التلاوةُ في بطاقتها هي — لا داخل بطاقة التثبيت -->
    <section class="sp-card sp-til">
      <div class="sp-plrow">
        <span class="sp-pldot"></span>
        <span class="sp-plname"><b>التلاوة</b></span>
      </div>
      <div class="sp-kidrow" style="margin-top:6px">${spTilToggle(pl.tilOn)}</div>
    </section>
  </div>`;
}

/* =========================================================================
   قائمةُ اختيارٍ أنيقة — بديلُ قائمة النظام في نافذة الخطة
   -------------------------------------------------------------------------
   «خلّي الأزرار دي بروفيشنال»: القوائمُ كانت select خالصاً، فيفتح المتصفّحُ
   لوحةَ النظام — رماديّةٌ بلا هويّة، والمختارُ فيها شريطٌ رصاصيٌّ غليظ.

   والأصلُ باقٍ كما هو: الـ select نفسُه في مكانه بمعرّفه وقيمته، يُقرأ
   ويُكتب كما كان، وتُملأ خياراتُه كما كانت (spFillSurahs · spQtyType).
   وهذا غلافٌ فوقه: زرٌّ يعرض المختار، ولوحةٌ بتنسيق المشروع تُفتح عند
   الضغط. فإن تبدّلت خياراتُ الأصل أُعيد الرسمُ من الأصل نفسِه.

   واللوحةُ موضعُها fixed لا absolute: جسمُ النافذة يمرّر، والمطلقةُ تُقصّ
   عند حافّته. وتُغلق بالضغط خارجها أو بالمفتاح Esc أو عند التمرير.
   ========================================================================= */
const SELPRO_CH = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" ' +
  'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" ' +
  'stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';

window.selProClose = function () {
  document.querySelectorAll(".selpro.on").forEach(w => w.classList.remove("on"));
};

/* تُغلق بالضغط خارجها، أو بالمفتاح Esc، أو عند تمرير جسم النافذة */
(function () {
  if (window.__selProBound) return;
  window.__selProBound = true;
  document.addEventListener("click", function (e) {
    if (!e.target || !e.target.closest || !e.target.closest(".selpro")) window.selProClose();
  }, true);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") window.selProClose();
  });
  /* التمريرُ داخل القائمة نفسِها لا يُغلقها — كان كلُّ تمريرٍ يُغلقها،
     فلا يُنزَل في قائمةٍ طويلة (السور · الأجزاء) إلى ما تحت */
  document.addEventListener("scroll", function (e) {
    const t = e.target;
    if (t && t.closest && t.closest(".selpro-menu")) return;
    window.selProClose();
  }, true);
  window.addEventListener("resize", function () { window.selProClose(); });
})();

window.selPro = function (root) {
  const box = root || document;
  Array.prototype.forEach.call(
    box.querySelectorAll("select.sp-sel:not([data-pro])"), function (sel) {
      sel.setAttribute("data-pro", "1");
      const wrap = document.createElement("div");
      wrap.className = "selpro";
      sel.parentNode.insertBefore(wrap, sel);
      wrap.appendChild(sel);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "selpro-btn";
      wrap.appendChild(btn);

      /* اللوحةُ ابنةُ الغلاف لا ابنةُ body: تُرفع معه حين تُغلق النافذة
         فلا تبقى معلّقةً. وموضعُها fixed فلا يقصّها جسمُ النافذة. */
      const menu = document.createElement("div");
      menu.className = "selpro-menu";
      wrap.appendChild(menu);
      wrap._menu = menu;

      const label = document.createElement("span");
      label.className = "selpro-t";
      btn.appendChild(label);
      const chev = document.createElement("span");
      chev.className = "selpro-c";
      chev.innerHTML = SELPRO_CH;
      btn.appendChild(chev);

      const paint = function () {
        const o = sel.options[sel.selectedIndex];
        label.textContent = o ? o.text : "—";
        menu.textContent = "";
        Array.prototype.forEach.call(sel.options, function (op, i) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "selpro-opt" + (i === sel.selectedIndex ? " on" : "");
          b.textContent = op.text;
          b.onclick = function (e) {
            e.stopPropagation();
            sel.selectedIndex = i;
            window.selProClose();
            paint();
            sel.dispatchEvent(new Event("change", { bubbles: true }));
          };
          menu.appendChild(b);
        });
      };
      wrap._paint = paint;
      paint();

      btn.onclick = function (e) {
        e.stopPropagation();
        const open = wrap.classList.contains("on");
        window.selProClose();
        if (open) return;
        paint();
        const r = btn.getBoundingClientRect();
        const below = window.innerHeight - r.bottom;
        menu.style.width = r.width + "px";
        menu.style.insetInlineStart = "auto";
        menu.style.left = r.left + "px";
        if (below < 220 && r.top > below) {
          menu.style.top = "auto";
          menu.style.bottom = (window.innerHeight - r.top + 6) + "px";
        } else {
          menu.style.bottom = "auto";
          menu.style.top = (r.bottom + 6) + "px";
        }
        wrap.classList.add("on");
        const on = menu.querySelector(".selpro-opt.on");
        if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest" });
      };
    });
};

/* خياراتُ الأصل تتبدّل (نوعُ الكمية يبدّل قائمةَ الكمية، والاتجاهُ يبدّل
   ترتيبَ السور): يُعاد رسمُ الغلاف من أصله، ويُغلَّف ما استُحدث. */
window.selProSync = function (root) {
  const box = root || document;
  Array.prototype.forEach.call(box.querySelectorAll(".selpro"), function (w) {
    if (typeof w._paint === "function") w._paint();
  });
  window.selPro(box);
};

/* نوعُ الكمية والاتجاه في نافذة الخطة: الدالّتان القائمتان ثمّ إعادةُ
   الرسم — فلا تُمَسّ spQtyType ولا spDir وهما تخدمان بطاقةَ الإدارة. */
window.tstuQtyType = function (selEl, qtyId) {
  try { if (typeof window.spQtyType === "function") window.spQtyType(selEl, qtyId); }
  catch (e) { console.warn("tstuQtyType:", e); }
  window.selProSync(document.getElementById("modalRoot"));
};
window.tstuDirSet = function (btn, name, value) {
  try { if (typeof window.spDir === "function") window.spDir(btn, name, value); }
  catch (e) { console.warn("tstuDirSet:", e); }
  window.selProSync(document.getElementById("modalRoot"));
};

/* «تحديث»: يكتب ما في النافذة إلى ملفّ الطالب ثمّ يترجمه إلى سجلّ المحرّك
   بـ spSyncEnginePlan — المسارُ نفسُه الذي يمرُّ به حفظُ الإدارة. */
window.tstuPlanSave = function () {
  const st = tstuStudent();
  if (!st) { showToast("لا طالبَ مفتوح", "warn"); return; }
  if (!teacherCan("editPlan")) {
    showToast("صلاحيةُ تعديل خطة التسميع غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  const g = id => { const e = document.getElementById(id); return e ? String(e.value) : ""; };
  if (!document.getElementById("spHifzQty")) { showToast("النافذة غير مفتوحة", "warn"); return; }

  /* (٤٨١) «حُدِّثت» بعد ردّ الخادم: كان يظهر ويُزامَن محرّكُ الخطة ولو رُفض الحفظ.
     تُحفظ الخطةُ السابقة لتُعاد إن رُفض (رسالةُ الرفض من persistFail) */
  const _had = Object.prototype.hasOwnProperty.call(st, "plan"), _prev = st.plan;
  st.plan = Object.assign({}, st.plan, {
    hifzOn:   g("spHifzOn") === "1",
    hifzType: g("spHifzType"), hifzQty: g("spHifzQty"), hifzDir: g("spHifzDir"),
    hifzSura: g("spHifzSura"), hifzAyah: Number(g("spHifzAyah")) || 1,
    revOn:    g("spRevOn") === "1",
    revType:  g("spRevType"), revQty: g("spRevQty"), revDir: g("spRevDir"),
    revSura:  g("spRevSura"), revAyah: Number(g("spRevAyah")) || 1,
    tatOn:    g("spTatOn") === "1",
    tatCount: Number(g("spTatCount")) || 0
  }, document.getElementById("spTilOn") ? { tilOn: g("spTilOn") === "1" } : {});
  return Promise.resolve(persistSet("students", st)).then(ok => {
    if (!ok) {
      if (_had) st.plan = _prev; else delete st.plan;
      mount();
      return false;
    }
    try { spSyncEnginePlan(st); } catch (e) {
      console.warn("tstuPlanSave sync:", e);
    }
    closeModal();
    showToast("حُدِّثت خطةُ التسميع", "success");
    mount();
    return true;
  });
};

/* الزرُّ الأعلى يفتحها — ولا يُرسم إلّا لمن يملك تعديلَها */
window.tstuPlanOpen = function () {
  const st = tstuStudent();
  if (!st) { showToast("لا طالبَ مفتوح", "warn"); return; }
  if (!teacherCan("editPlan")) {
    showToast("صلاحيةُ تعديل خطة التسميع غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  reciteLoadSurahs();
  TSTU.tab = "plan";
  openModal("خطة التسميع", esc(st.name || ""), tstuPlanBox(st),
    `<button type="button" class="btn btn-primary" onclick="window.tstuPlanSave()"
       >${ic("check", 16)} تحديث</button>
     <button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
  /* قوائمُ السور تُملأ بعد الرسم — كما في بطاقة الإدارة */
  setTimeout(function () {
    try { spFillSurahs(document.getElementById("modalRoot")); }
    catch (e) { softFail("tstuPlanOpen", e); }
    try { window.selPro(document.getElementById("modalRoot")); } catch (e) { softFail("tstuPlanOpen", e); }
  }, 40);
  /* وإن تأخّر فهرسُ السور، يُعاد الغلافُ حين يصل */
  setTimeout(function () {
    try { window.selProSync(document.getElementById("modalRoot")); } catch (e) { softFail("tstuPlanOpen", e); }
  }, 900);
};

window.tstuTab = function (k) { TSTU.tab = String(k || "plan"); mount(); };

/* =========================================================================
   طلبُ الاختبار — يصل الإدارةَ في «رصد الاختبارات» أوّلَ مراحله
   -------------------------------------------------------------------------
   «عند الضغط عليه يرسل النظام طلبًا إلى الإدارة يتضمن: اسم المعلم · اسم
   الطالب · الحلقة · مقدار الاختبار المطلوب»، والنوعُ عامٌّ أو بمقدارٍ
   محدَّدٍ من موضعٍ إلى موضع. يُكتب في مجموعة exams بمرحلة await-sup —
   وهي المرحلةُ التي تعرضها شاشةُ الإدارة «في انتظار تحديد المشرف».
   ========================================================================= */
const TXR = { kind: "general" };

window.tstuExamOpen = function () {
  const st = tstuStudent();
  if (!st) { showToast("لا طالبَ مفتوح", "warn"); return; }
  if (!teacherCan("examRequest")) {
    showToast("صلاحيةُ طلب الاختبار غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  reciteLoadSurahs();
  TXR.kind = "general";
  const c = (cur("circles") || []).find(x => String(x.id) === String(st.circleId || ""));
  const sOpts = (QSURAHS || []).map(s =>
    `<option value="${s.i}">${s.i}. ${esc(s.n)}</option>`).join("");

  openModal("طلب اختبار", esc(st.name || ""),
    `<div class="form-grid">
      <div class="field full"><label>نوع الاختبار</label>
        <div class="chip-list" id="txKinds">
          ${[["general", "اختبار عام"], ["range", "اختبار بمقدار محدَّد"]].map(([k, h]) =>
            `<button type="button" class="tatt-opt${TXR.kind === k ? " on" : ""}"
              onclick="window.tstuExamKind('${k}')">${esc(h)}</button>`).join("")}
        </div></div>
    </div>
    <div id="txRange" style="display:none">
      ${sOpts ? `<div class="form-grid">
        <div class="field"><label>من سورة</label><select id="tx_fromS">${sOpts}</select></div>
        <div class="field"><label>من آية</label>
          <input id="tx_fromA" type="number" min="1" dir="ltr" value="1"></div>
        <div class="field"><label>إلى سورة</label><select id="tx_toS">${sOpts}</select></div>
        <div class="field"><label>إلى آية</label>
          <input id="tx_toA" type="number" min="1" dir="ltr"></div>
      </div>` : noteCard("جارٍ تحميل فهرس السور — أعد المحاولة بعد لحظة.")}
    </div>
    <div class="form-grid">
      <div class="field full"><label>ملاحظة للإدارة</label>
        <textarea id="tx_note" rows="2" placeholder="اختياري"></textarea></div>
    </div>
    ${noteCard("يصل الطلبُ الإدارةَ باسمك واسم الطالب وحلقة «" +
      esc((c && c.name) || st.circle || "—") + "» والمقدار المطلوب.")}`,
    `<button class="btn btn-primary" onclick="window.tstuExamSave()">${
      ic("check", 16)} إرسال الطلب</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.tstuExamKind = function (k) {
  TXR.kind = String(k || "general");
  const box = document.getElementById("txRange");
  if (box) box.style.display = TXR.kind === "range" ? "" : "none";
  document.querySelectorAll("#txKinds .tatt-opt").forEach(b =>
    b.classList.toggle("on", b.getAttribute("onclick").indexOf("'" + TXR.kind + "'") > -1));
};

window.tstuExamSave = function () {
  const st = tstuStudent();
  if (!st) return;
  if (!teacherCan("examRequest")) {
    showToast("صلاحيةُ طلب الاختبار غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  const c = (cur("circles") || []).find(x => String(x.id) === String(st.circleId || ""));
  const u = (STATE && STATE.user) || {};
  const nm = i => (QSURAHS ? (QSURAHS.find(x => x.i === Number(i)) || {}).n || "" : "");

  let scope = "عام", range = {};
  if (TXR.kind === "range") {
    const fS = Number(val("#tx_fromS")), fA = Number(val("#tx_fromA"));
    const tS = Number(val("#tx_toS")),   tA = Number(val("#tx_toA"));
    if (!fS || !fA || !tS || !tA) { showToast("حدّد المقدار كاملاً", "warn"); return; }
    if (typeof window.Quran !== "undefined" && !window.Quran.before(fS, fA, tS, tA)) {
      showToast("نهاية المقدار قبل بدايته", "warn"); return;
    }
    range = { fromS: fS, fromA: fA, toS: tS, toA: tA, fromName: nm(fS), toName: nm(tS) };
    scope = "من " + nm(fS) + " آية " + toArabicDigits(fA) +
            " إلى " + nm(tS) + " آية " + toArabicDigits(tA);
  }

  const rec = Object.assign({
    id: "ex" + Date.now(),
    studentId: String(st.id), student: st.name || "—",
    nameEn: st.nameEn || "--", username: st.username || st.email || "—",
    phone: st.phone || "—", guardian: st.parent || st.guardianPhone || "—",
    email: st.email || "—", birth: st.birth || "—",
    circleId: String(st.circleId || ""), circle: (c && c.name) || st.circle || "",
    /* طالبُ الطلب: المعلّمُ نفسُه — الإدارةُ تراه في السجل */
    requestedById: String(u.id || ""), requestedBy: u.name || u.email || "—",
    teacherId: String(st.teacherId || (c && c.teacherId) || ""),
    teacher: st.teacher || (c && c.teacher) || "",
    source: "teacher-request",
    scopeKind: TXR.kind, scope: scope, part: scope,
    note: val("#tx_note") || "",
    stage: "await-sup", createdAt: Date.now(),
    termId: activeTermId()
  }, range);

  if (!Array.isArray(DB.exams)) DB.exams = [];
  DB.exams.push(rec);
  /* (٤٨٣) «أُرسل» بعد ردّ الخادم: كان يظهر ويبقى في الشاشة طلبٌ لم يصل الإدارة.
     إن رُفض يُرفع من الذاكرة وتبقى النافذة (رسالةُ الرفض من persistFail) */
  return Promise.resolve(persistSet("exams", rec)).then(ok => {
    if (!ok) {
      const i = DB.exams.indexOf(rec); if (i > -1) DB.exams.splice(i, 1);
      mount();
      return false;
    }
    closeModal();
    showToast("أُرسل طلبُ الاختبار إلى الإدارة", "success");
    mount();
    return true;
  });
};

/* =========================================================================
   معلوماتُ الطالب — مؤشّراتُه وإحصاؤه في صدر صفحته
   -------------------------------------------------------------------------
   «تظهر في صفحة الطالب معلومات عامة وإحصائيات: مؤشر الإنجاز · عدد
   التأخرات · مؤشر الالتزام · الإحصائيات الأخرى». كلُّها محسوبةٌ من
   سجلّاتها لا مخزَّنةٌ: الإنجازُ من تقدّم المستوى، والتأخراتُ من الواجبات
   غير المسوّاة، والالتزامُ من سجلّ الحضور.
   ========================================================================= */
function tstuAttStats(st) {
  const recs = (cur("attendance") || []).filter(a => a && !a.staffId &&
    String(a.studentId) === String(st.id));
  const n = k => recs.filter(a => String(a.status) === k).length;
  const present = n("حاضر"), late = n("متأخر"), excused = n("مستأذن"), absent = n("غائب");
  const total = recs.length;
  return { total, present, late, excused, absent,
           /* نسبةُ الحضور: الحاضرُ والمتأخّر — تعريفُها في سائر النظام (بطاقةُ الإدارة
              واللوحاتُ والتقارير). وكانت هنا تضمّ المستأذن فيرى المعلّمُ نسبةً أعلى (٤٥٩) */
           pct: attPctCounts(present, late, absent) };
}

function tstuStatCards(st) {
  const plan = planOfStudent(st);
  const lp = plan ? levelProgress(plan) : null;
  const prog = planPctOf(plan, st);
  const debts = asgDebts(st.id).length;
  const att = tstuAttStats(st);
  const d = tstuDay();
  const today = tstuAsgOf(st, d);
  const done = today.filter(a => a.status === "done").length;
  const recs = (cur("recitations") || []).filter(r => r &&
    String(r.studentId) === String(st.id));
  const recN = recs.length;

  /* =====================================================================
     البطاقاتُ بالتصميم المطلوب
     ---------------------------------------------------------------------
     كانت ستَّ شرائطَ بعرض الشاشة متشابهةً لا يُعرف المهمُّ منها. وصارت كما
     في الصورة: ثلاثُ بطاقاتٍ في صفٍّ — المستوى ومؤشّرُ الإنجاز ومؤشّرُ
     الالتزام — ثمّ بطاقتان بزرٍّ، ثمّ سطرُ «جودة الأداء».

     ولم يسقط رقمٌ كان ظاهراً: التأخّراتُ وواجباتُ اليوم والغيابُ صارت
     شاراتٍ تحت البطاقات، وعددُ التسميعات في بطاقته.
     ===================================================================== */
  /* المصدرُ نفسُه الذي تقرؤه الإدارة — فلا يختلف القولان في الطالب الواحد */
  const lvl = stuLevelName(st) || (plan && (plan.level ||
              (lp && lp.level && lp.level.name))) || "—";

  /* جودةُ الأداء: متوسّطُ درجات تسميعاته المرصودة — وشرطتان إن لم تُرصد */
  /* (C15) الدرجةُ بمقياس التقارير reciteScore: الدرجةُ الرقميّة وإلّا التقديرُ — كانت الدرجةُ
     الفارغة "" تُقرأ صفراً (Number("") = 0) فيُعدّ تسميعُ «ممتاز» بلا درجةٍ صفراً ويظهر ٥٠٪ */
  const _sc = recs.map(r => reciteScore(r))
    .filter(v => v != null);
  const qual = _sc.length
    ? Math.round(_sc.reduce((n, v) => n + v, 0) / _sc.length)
    : null;

  /* (٦٨٧) «في المستوى الأول أريد أن يكون فيه أيُّ جزء — عمّ أم قد سمع أم تبارك — على حسب
     الطالب في أيّ سورةٍ من أيّ جزء»: الجزءُ والسورةُ من موضع حفظه (stuHifzPos: آخرُ ما
     سمّعه، أو موضعُ البدء إن كان أحدث). عرضٌ فقط — لا يُكتب شيء. */
  let _jzLine = "";
  try {
    const _pos = stuHifzPos(stuActivePlanOf(st) || plan);
    const _j = _pos ? jzmJuzAt(_pos.s, _pos.a) : 0;
    if (_j) {
      const _sn = surahName(_pos.s);
      _jzLine = `<small class="tsc-sub">${esc(jzmName(_j))}${_sn ? " · " + esc(String(_sn)) : ""}</small>`;
    }
  } catch (e) { console.warn("tsc juz:", e); }

  const three = [
    ["المستوى",        esc(String(lvl)) + _jzLine +
      (stuLvDone(st) ? `<small class="tsc-sub lv-done-badge">انتهى من المستوى · في انتظار اختبار</small>` : ""),   /* (٦٩٢) */
                                                             "tsc-lvl"],
    ["مؤشر الإنجاز",   toArabicDigits(prog) + "٪",            "tsc-ok"],
    ["مؤشر الالتزام",  toArabicDigits(att.pct) + "٪",
      att.pct >= 80 ? "tsc-ok" : "tsc-warn"]
  ].map(([h, v, t]) => `<div class="tsc-card ${t}">
      <span class="tsc-lbl">${esc(h)}</span>
      <b class="tsc-val">${v}</b>
    </div>`).join("");

  const pair = `<div class="tsc-two">
    ${teacherCan("points") ? `<div class="tsc-box">
      <span class="tsc-blbl">نقاط الطالب</span>
      <b class="tsc-bnum">${toArabicDigits(tstuPointsSum(st))}</b>
      <button type="button" class="btn btn-primary btn-sm"
        onclick="window.tstuPoints()">${ic("star", 15)} إضافة نقاط</button>
    </div>` : ""}
    <div class="tsc-box">
      <span class="tsc-blbl">التسميعات</span>
      <b class="tsc-bnum">${toArabicDigits(recN)}</b>
      ${teacherCan("examRequest") ? `<button type="button" class="btn btn-soft btn-sm"
        onclick="window.tstuExamOpen()">${ic("exam", 15)} طلب اختبار</button>` : ""}
    </div>
  </div>`;

  const bits = `<div class="chip-list tsc-bits">
    <span class="chip${debts ? " t-red" : ""}">التأخرات: ${toArabicDigits(debts)}</span>
    <span class="chip t-blue">واجبات اليوم: ${toArabicDigits(done)} / ${
      toArabicDigits(today.length)}</span>
    <span class="chip t-amber">${esc(attLabel("غائب"))}: ${toArabicDigits(att.absent)}</span>
  </div>`;

  return `<div class="tsc-wrap">
    <div class="tsc-three">${three}</div>
    ${pair}
    <div class="tsc-qual"><span>جودة الأداء</span>
      <b>${qual == null ? "—" : toArabicDigits(qual) + "٪"}</b></div>
    ${bits}
  </div>`;
}

/* مجموعُ نقاط الطالب — يُقرأ من سجلّ النقاط نفسِه */
function tstuPointsSum(st) {
  return (cur("pointsLog") || []).filter(p => p &&
    String(p.studentId) === String((st && st.id) || ""))
    .reduce((n, p) => n + (Number(p.n) || 0), 0);
}

/* =========================================================================
   تقويمُ الطالب — واجباتُه حسب الأيام
   -------------------------------------------------------------------------
   «يكون اليوم الحالي محددًا بوضوح وتظهر واجباته، ويمكن للمعلم الرجوع إلى
   الأيام السابقة لمعرفة واجبات اليوم السابق والتقييم الذي أدخله ونتائج
   التسميع والأخطاء المسجلة، كما يستطيع الانتقال إلى الأيام القادمة».
   الماضي والحاضر من السجلّ المحفوظ، والقادمُ يُولَّد عرضاً بلا كتابة.
   ========================================================================= */
function tstuToday() { return attDate(); }
function tstuDay() { return TSTU.day || tstuToday(); }

function tstuDayShift(iso, n) {
  /* الحسابُ بتوقيت UTC وظهراً: الإزاحةُ بالتوقيت المحليّ ثمّ toISOString
     تُسقط يوماً في المناطق الموجبة — فيرجع «أمس» يومَين. */
  const d = new Date(String(iso) + "T12:00:00Z");
  if (isNaN(d.getTime())) return iso;
  d.setUTCDate(d.getUTCDate() + Number(n || 0));
  return d.toISOString().slice(0, 10);
}

window.tstuPickDay = function (iso) { TSTU.day = String(iso || ""); mount(); };
window.tstuDayStep = function (n) { TSTU.day = tstuDayShift(tstuDay(), Number(n) || 0); mount(); };
window.tstuDayNow  = function () { TSTU.day = ""; mount(); };

/* واجباتُ يومٍ بعينه: المحفوظُ أوّلاً، والقادمُ توليدٌ للعرض لا للكتابة */
/* =========================================================================
   واجباتُ يومٍ بعينه: المحفوظُ والمولَّدُ معاً لا أحدُهما
   -------------------------------------------------------------------------
   «يكون عند الطالب واجبان، فعند الاعتماد والرجوع يكون واجبٌ واحدٌ ويختفي
   الثاني».

   والسببُ أنّ هذه كانت تقول: إن وُجد في السجلّ واجبٌ واحدٌ لهذا اليوم
   فالسجلُّ وحدَه هو الحقّ — «if (stored.length) return stored». وواجباتُ
   اليوم لا تُثبَّت كلُّها دفعةً: المعتمَدُ وحدَه يُثبَّت عند اعتماده
   (asgEnsure قبل التقييم). فإذا اعتُمد الحفظُ صار المحفوظُ واحداً، فرجع
   وحدَه — واختفت المراجعةُ التي كانت تُعرض توليداً.

   فصارا يُجمعان بالنوع: المحفوظُ أولى بنوعه، وما لم يُثبَّت بعدُ يُكمَّل
   من المولّد. ولا كتابةَ هنا ألبتّة — عرضٌ محض.
   ========================================================================= */
function tstuAsgOf(st, d) {
  const stored = (cur("assignments") || []).filter(a => a &&
    String(a.studentId) === String(st.id) && String(a.date) === String(d));
  let gen = [];
  /* (E9) ويومٌ مضى لا يُولَّد له — كما في dutiesOfDay: كانت المقارنةُ بتاريخ الشاشة، فإن
     كانت الشاشةُ على الأمس وُلّد للأمس هنا ولم يُولَّد في شاشة الحلقة */
  if (String(d) >= String(todayISO())) {
    try {
      gen = todayAssignments(st.id, d, false) || [];
      tstuPreEnds(gen);
    } catch (e) { gen = []; }
  }
  const out = asgMergeByKind(stored, gen);
  /* ورصفُ الأيّام القادمة هنا أيضاً: هذه الشاشةُ لا تمرّ بـ dutiesOfDay،
     فكان الرصفُ لا يُنادى فيها ألبتّة — وهي الشاشةُ التي يُنظر فيها إلى
     التقويم. والمخزونُ لا يُمَسّ، ولا كتابةَ في السجلّ. */
  try { asgProjectStarts(out, st.id, d, stored); } catch (e) { console.warn("asgProjectStarts:", e); }
  try { asgTilFollow(out); } catch (e) { softFail("tstuAsgOf", e); }
  try { tstuPreEnds(out); } catch (e) { softFail("tstuAsgOf", e); }
  return out;
}

/* =========================================================================
   مدى واجبِ الغد في العرض — بلا كتابةٍ في السجلّ
   -------------------------------------------------------------------------
   «إذا قمتُ بتم التسميع ورحتُ لواجب الغد يتحدّث النظامُ ويظهر واجبُ
   الغد»: وهو يتحدّث فعلاً — الموضعُ يتقدّم بعد الاعتماد فيبتدئ واجبُ
   الغد من بعد منتهى المعتمَد. لكنّه كان يُعرض ناقصاً: «من مريم ١٢» بلا
   «إلى»، لأنّ واجبَ يومٍ لم يأتِ بعدُ يُولَّد للعرض لا للكتابة
   (persist=false)، وإتمامُ المدى (fillAsgRanges) يكتب في السجلّ فلا
   يُنادى هناك.

   فيُحسب المدى للعرض وحدَه: بالمحرّك نفسِه (rangeEnd) وفي ذاكرةٍ مؤقّتة
   بمفتاحٍ من مُدخلات الحساب — فلا كتابةَ في Firestore، ولا إعادةَ حسابٍ
   لكلّ رسم، ولا دورةَ رسمٍ لا تنتهي: المحسوبُ سلفاً يُقرأ من الذاكرة
   فلا يُنادي mount مرّةً أخرى.
   ========================================================================= */
const TSTU_PRE_END = {};
function tstuPreEnds(list) {
  
  (list || []).forEach(function (a) {
    if (!a || !a.fromS || a.toS || !(Number(a.qty) > 0)) return;
    if (String(a.kind) === "fix") return;          /* التثبيتُ مداه من واجبه */
    const k = [a.studentId, a.date, a.kind, a.fromS, a.fromA,
               a.qty, a.unit, dirOf(a.direction)].join("|");
    if (Object.prototype.hasOwnProperty.call(TSTU_PRE_END, k)) {
      const v = TSTU_PRE_END[k];
      if (v) {
        a.toS = v[0]; a.toA = v[1];                /* null = قيدَ الحساب */
        /* وسببُ القِصَر يُنقل مع المدى: المولّدُ يبني كائناً جديداً في كلّ
           نداء، فتضيع الملاحظةُ التي كُتبت عند أوّل حساب */
        if (v[2] && !a.note) {
          a.note = (v[2] === "fix")
            ? "وقف قبل التثبيت — المراجعةُ لا تبلغ التثبيت"
            : "وقف عند حدّ الحفظ — المراجعةُ لا تتجاوز ما حُفظ";
        }
      }
      return;
    }
    TSTU_PRE_END[k] = null;
    Promise.resolve(rangeEnd(a.fromS, a.fromA, a.qty, a.unit, a.direction))
      .then(function (end) { return asgCapToHifz(a, end); })
      .then(function (end) {
        if (!end || !end.surah) { TSTU_PRE_END[k] = 0; return; }
        TSTU_PRE_END[k] = [Number(end.surah), Number(end.ayah) || 1, end.capped || false];
        mount();
      })
      .catch(function () { TSTU_PRE_END[k] = 0; });
  });
}

function tstuCalendar(st) {
  const sel = tstuDay(), now = tstuToday();
  const days = [];
  for (let i = -3; i <= 3; i++) days.push(tstuDayShift(sel, i));
  const cells = days.map(d => {
    const list = tstuAsgOf(st, d);
    const done = list.filter(a => a.status === "done").length;
    const cls = (d === sel ? " on" : "") + (d === now ? " today" : "");
    return `<button type="button" class="tcal-day${cls}" onclick="window.tstuPickDay('${jsAttr(d)}')">
      <small>${esc(dayNameOf(d) || "")}</small>
      <strong>${toArabicDigits(Number(String(d).slice(8, 10)))}</strong>
      <span class="tcal-dots">${list.length
        ? list.map(a => `<i class="tcal-dot${a.status === "done" ? " ok" : ""}"></i>`).join("")
        : `<i class="tcal-none"></i>`}</span>
      ${list.length ? `<em>${toArabicDigits(done)}/${toArabicDigits(list.length)}</em>` : `<em>—</em>`}
    </button>`;
  }).join("");

  /* =======================================================================
     زرّا الأسبوع في شريط التقويم — «ظبّط الأزرار دي»
     -----------------------------------------------------------------------
     كانا حرفين مجرّدين (‹ ›) في زرٍّ بلا توسيطٍ ولا أثرِ ضغطٍ ولا مقاسٍ
     يُصيبه الإبهام، ويتقلّصان حين يضيق الصفّ. فصارا أيقونتَي المشروع
     نفسِه بسهمٍ يشير إلى جهة حركته في اتجاه الصفحة (يميناً للسابق ويساراً
     للقادم)، في زرٍّ مربّعٍ لا ينضغط عرضُه، له حالةُ ضغطٍ ظاهرة واسمٌ
     يقرؤه قارئُ الشاشة. والوظيفةُ نفسُها: tstuDayStep بسبعة.
     ======================================================================= */
  return `<div class="tcal">
    <div class="tcal-bar">
      <button type="button" class="tcal-nav" onclick="window.tstuDayStep(-7)"
        title="الأسبوع السابق" aria-label="الأسبوع السابق">${ic("arrowRight", 16)}</button>
      <strong class="tcal-now">${esc(sel)}${sel === now ? " · اليوم" : ""}</strong>
      <button type="button" class="tcal-nav" onclick="window.tstuDayStep(7)"
        title="الأسبوع القادم" aria-label="الأسبوع القادم">${ic("arrowLeft", 16)}</button>
      ${sel !== now ? `<button type="button" class="btn btn-ghost btn-sm"
        onclick="window.tstuDayNow()">اليوم</button>` : ""}
    </div>
    <div class="tcal-strip">${cells}</div>
  </div>`;
}

/* =========================================================================
   بطاقاتُ الواجبات — شرائطُ بمقدارها، وبالضغط تفاصيلُها
   ========================================================================= */
function tstuRange(a) {
  if (!a || !a.fromS) return "";
  /* العرضُ من الموضع الواحد (asgAyahShown) — لا يختلف سطرُ البطاقة
     عن صحيفة التفاصيل ولا عن شاشة الطالب */
  return surahName(a.fromS) + " " + toArabicDigits(asgAyahShown(a.fromS, a.fromA || 1, true)) +
    (a.toS ? " — " + surahName(a.toS) + " " +
             toArabicDigits(asgAyahShown(a.toS, a.toA || 1)) : "");
}

/* زرُّ «إضافة واجب» لهذا الطالب — يُعيد استعمال نافذة الواجب اليدويّ
   نفسِها، محدَّداً فيها هذا الطالبُ وحدَه. فلا نافذةَ ثانيةٌ ولا حقولٌ
   مكرَّرة: النوعُ والمدى والمقدارُ والتاريخُ كلُّها قائمةٌ فيها. */
window.tstuAddDuty = function (sid) {
  if (teacherPastRO(tstuDay())) { teacherPastROToast(); return; }
  if (!teacherCan("editPlan")) {
    showToast("لا تملك صلاحية تعديل الخطة", "warn"); return;
  }
  try {
    const sel = dutySel();
    if (sel) { Object.keys(sel).forEach(k => { delete sel[k]; }); sel[String(sid)] = true; }
  } catch (e) { softFail("tstuAddDuty", e); }
  STATE.dutyDay = tstuDay() === tstuToday() ? "today" : STATE.dutyDay;
  /* =======================================================================
     الواجبُ يُضاف في اليوم المعروض لا في يومٍ آخر
     -----------------------------------------------------------------------
     «أضفتُ واجباً ولم تظهر لي أيُّ علامات»: في النظام حالتا يومٍ مستقلّتان
     — TSTU.day لشاشة الطالب، و STATE.attDate لشاشة الحضور والحلقة. وكانت
     نافذةُ الإضافة تأخذ تاريخَها من attDate() أو من بقيّةِ فتحةٍ سابقة
     (MANU.date = MANU.date || attDate())، لا من اليوم الذي ينظر إليه
     صاحبُها. فيُكتب الواجبُ في يومٍ لا يراه، ويبقى موضعُ العلامات خالياً
     وهو يظنُّ الإضافةَ لم تقع — وقد وقعت في يومٍ آخر.
     قِيس: اليومُ المعروض ٢٠٢٦-١٠-٠٩ والواجبُ كُتب في ٢٠٢٦-١٠-١٠.
     فيُضبط التاريخُ صراحةً على اليوم المعروض قبل فتح النافذة. وهو قابلٌ
     للتغيير من حقل التاريخ داخلها كما كان — الضبطُ ابتداءٌ لا قيد.
     ======================================================================= */
  MANU.date = tstuDay();
  modalBulkDuty();
};

/* =========================================================================
   زرُّ «إضافة واجب» رُفع عن شاشة المعلّم
   -------------------------------------------------------------------------
   «ألغِ زرَّ إضافة واجب، لأنّ المعلّم يقسّم الواجب وليس يضيفه».

   والواجباتُ تُولَّد من خطة الطالب لا من يد المعلّم، وما يملكه المعلّمُ
   في يومه تقسيمُ واجبه على جلسات — وهو قائمٌ في نافذة الواجب نفسِها
   (زرّ «تقسيم» بصلاحية splitDuty) لم يُمسّ.

   ولم تُحذف الدالّتان: tstuDutyAddBtn و tstuAddDuty باقيتان كما هما،
   ونافذةُ الواجب اليدويّ modalBulkDuty تعمل كما كانت من شاشة الإدارة
   (data-action="bulk-duty"). فمن أراد إعادةَ الزرّ ردَّ نداءَيه إلى
   tstuDutyCards — وهما الموضعان اللذان رُفعا.
   ========================================================================= */
function tstuDutyAddBtn(st) {
  if (!teacherCan("editPlan")) return "";
  return `<button type="button" class="btn btn-soft btn-sm tdt-add"
    onclick="window.tstuAddDuty('${jsAttr(String(st.id))}')"
    >${ic("plus", 15)} إضافة واجب</button>`;
}

function tstuDutyCards(st) {
  const d = tstuDay();
  const list = tstuAsgOf(st, d);
  /* ما غاب من الأنواع وسببُه — يُكتب تحت القائمة ولو كان فيها واجب */
  /* (٤٦٨) «ألغِ التنبيهات التي تظهر تحت»: سطورُ «تثبيت — مُطفأٌ في خطة
     الطالب» وأخواتُها لا تُعرض تحت الواجبات بعد الآن. ولم تُحذف asgSkipWhy:
     باقيةٌ كما هي لمن يقرؤها، والعرضُ وحدَه رُفع. */
  const goneBox = "";
  if (!list.length) {
    /* =====================================================================
       «أضفتُ واجباً ولا يظهر هنا ولا على بطاقة الطالب»
       ---------------------------------------------------------------------
       الحفظُ ينجح ويُكتب في الخطة، لكنّ محرّكَ التوليد لا يُخرج واجباً
       لهذا اليوم لأحد خمسةِ أسباب: ليس يومَ دوام الحلقة · «تحضيرٌ فقط» ·
       لا خطةَ للطالب · لا درسَ من هذا النوع في جدول اليوم · خطةٌ مجمَّدة.
       وكانت الشاشةُ تقول «لا واجبات هذا اليوم» ولا تقول أيُّها وقع، فيبدو
       الحفظُ كأنّه سقط وهو لم يسقط. السببُ الآن مكتوبٌ في موضعه.
       ===================================================================== */
    const why = tcrcNoneWhy(st.id, d);
    return `<div class="ntf-empty">لا واجباتِ هذا اليوم${
        why ? " — " + esc(why) : ""}</div>
      ${goneBox}`;
  }
  /* =======================================================================
     صفُّ الواجب عند المعلّم بشكله عند الطالب
     -----------------------------------------------------------------------
     «أريد في صفحة المعلّم أن تكون بنفس كلّ التفاصيل التي في الصورة»:
     كان صفُّ المعلّم نقطةً ملوّنةً واسماً ومدى في سطرٍ تحته وشريطَ حالة،
     وصفُّ الطالب صحّاً مدوّراً وسطراً واحداً «حفظ: من الناس (١) إلى الفلق
     (١)» وسهماً. شكلان لشيءٍ واحد. وُحِّدا على شكل الطالب — وهو المطلوب.

     ويبقى زرُّ «تسجيل الإنجاز» تحت الصفّ كما في المواصفات المكتوبة: الصفُّ
     يفتح تفاصيلَ الواجب، والزرُّ يعتمد تسميعَه مباشرةً.
     ======================================================================= */
  /* «أنا عايز أشيل الزرار فقط»: رُفع ذيلُ بطاقة الواجب — لم يبقَ فيه غيرُ
     زرّ «تفاصيل الواجب» بعد رفع «تسجيل الإنجاز». والتفاصيلُ تُفتح بالضغط
     على صفّ الواجب نفسِه كما كانت قبلَ أن يُزاد الزرُّ، ومن علامة الصحّ في
     صفّ الطالب داخل الحلقة.

     ولم يُرفع من القائمة شيءٌ غيرُه: الصفُّ وعلامتُه واسمُ الواجب ومداه
     وحالُه ومقدارُه وعددُ جلساته كلُّها في مواضعها. ولم تُحذف دالّة:
     tstuDuty و recvOpen كما هما.

     والتعليقُ هنا لا في القالب: تعليقُ HTML داخل القالب يُشحن إلى الصفحة. */
  return `<div class="sls-list">${list.map(a => {
    const t = hwType(String(a.kind || "").replace("_makeup", ""));
    const parts = asgParts(a);
    const done = asgDone(a);
    const rng = stuRangeText(a);
    /* الواجبُ المولَّدُ لا status له، فكان السطرُ يخرج فارغاً تحت اسمِه —
       فلا يعرف المعلّمُ أمسمَّعٌ هو أم منتظِر. لكلّ حالٍ كلمتُها الآن. */
    const stx = done
      ? ((typeof ASG_TEXT !== "undefined" && ASG_TEXT.done) || "أُنجز")
      : ((typeof ASG_TEXT !== "undefined" && ASG_TEXT[a.status]) || a.status
         || "بانتظار التسميع");
    return `<div class="tdt-wrap" style="--tdt-k:${esc(t.color || "#4bdee4")}">
    <button type="button" class="sls-row${done ? " on" : ""}"
      style="--sls-k:${esc(t.color || "#4bdee4")}"
      onclick="window.tstuDuty('${jsAttr(a.id)}')">
      ${teacherPastRO(a.date) && !done
        ? `<span class="sls-tick" aria-label="عرضٌ فقط">${ic("check", 14)}</span>`
        : `<span class="sls-tick${done ? " on" : ""}"
        role="button" aria-label="${done ? "منجَز" : "اعتماد الواجب"}"
        onclick="window.tstuQuickDone('${jsAttr(a.id)}', event)">${ic("check", 14)}</span>`}
      <span class="sls-mid">
        <span class="sls-line"><strong>${esc(a.kindName || t.h || "واجب")}:</strong>${
          rng ? ` <span class="sls-rng">${esc(rng)}</span>` : ""}</span>
        <small class="sls-st${done ? " on" : ""}">${esc(stx)}${
          a.score != null ? " · " + toArabicDigits(a.score) + "٪" : ""}${
          a.qty ? " · " + toArabicDigits(a.qty) + " " + esc(a.unit || "وجه") : ""}${
          parts.length ? " · " + toArabicDigits(asgDoneQty(a)) + " من " +
            toArabicDigits(a.qty || 0) + " · " + toArabicDigits(parts.length) + " جلسة" : ""}</small>
      </span>
      <span class="sls-go" aria-hidden="true">${ic("arrowLeft", 16)}</span>
    </button>
    </div>`;
  }).join("")}</div>
  ${goneBox}`;
}

/* =========================================================================
   علامةُ الصحّ تعتمد الواجبَ مباشرةً (٤٦٨)
   -------------------------------------------------------------------------
   «لو المعلّم داس على علامة الصحّ يعتمد الواجب على طول ويكون باللون
   الأخضر». فالعلامةُ تعتمد بتقدير «ممتاز» عبر مسار الاعتماد نفسِه
   (recvOpen ثمّ recvSave) — بحرّاسه كلِّها: صلاحيةُ التسميع، والتحضيرُ
   قبله، والغائب، وواجبُ يومٍ لم يأتِ، والمعتمَدُ أصلاً. فلا كتابةَ من
   طريقٍ ثانٍ. والضغطُ على بقيّة الصفّ يفتح التفاصيلَ كما كان.
   وما لا يُعتمد بنقرة يُفتح بتفاصيله: سردٌ لم تُدخَل نهايتُه، وواجبٌ
   مقسَّمٌ على جلسات.
   ========================================================================= */
window.tstuQuickDone = async function (id, ev) {
  if (ev) { ev.stopPropagation(); ev.preventDefault(); }
  let a = tstuAsgById(id);
  if (!a) { showToast("لا واجبَ بهذا المعرّف", "warn"); return; }
  if (teacherPastRO(a.date)) { teacherPastROToast(); return; }
  if (asgDone(a)) { showToast("هذا الواجبُ معتمَدٌ أصلاً", "info"); return; }
  const k = String(a.kind || "").replace("_makeup", "");
  const parts = asgParts(a);
  if ((k === "sard" && !(Number(a.toS) > 0)) || parts.length) {
    window.tstuDuty(id); return;
  }
  /* المدى يُحسب قبل الاعتماد: سجلُّ التسميع يُكتب من منتهى الواجب */
  let end = null;
  if (Number(a.fromS) > 0 && Number(a.qty) > 0 && !a.edited && !(Number(a.toS) > 0)) {
    try {
      end = await rangeEnd(a.fromS, a.fromA, a.qty, a.unit, a.direction);
      end = await asgCapToHifz(a, end);
    } catch (e) { console.warn("مدى الواجب:", e); end = null; }
  }
  RECV.asgId = "";
  window.recvOpen(id);
  /* حارسٌ ردَّ الفتح (غائب · لا صلاحية · يومٌ لم يأتِ…) فقال سببَه: لا اعتماد */
  if (String(RECV.asgId) !== String(a.id) || !document.querySelector(".rcv-sheet")) return;
  /* recvOpen ثبّت الواجبَ سجلّاً: يُكتب فيه المنتهى المحسوب إن غاب */
  const rec = tstuAsgById(id);
  if (rec && end && Number(end.surah) > 0 && !(Number(rec.toS) > 0)) {
    rec.toS = Number(end.surah); rec.toA = Number(end.ayah) || 1;
    persistSet("assignments", rec);
  }
  /* (٦٩٤) «بعضُ الواجبات عند النقر عليها يُسجَّل تسميعٌ مباشرة دون قائمة التفاصيل والتقييم —
     لا يُعتمد الواجبُ إلّا أن يكون المعلّمُ قيّم الطالبَ وملأ التقييمَ كلَّه»: كانت علامةُ الصحّ
     تحفظ «ممتاز» بلا تقييم. صارت تفتح نافذةَ التقييم وحدها، والاعتمادُ من زرّها بعد ملئها. */
  RECV.full = false;
};

/* نتائجُ اليوم: التسميعُ وتقييمُه والأخطاءُ المسجَّلة — لليوم المختار */
function tstuDayResults(st) {
  const d = tstuDay();
  const recs = (cur("recitations") || []).filter(r => r &&
    String(r.studentId) === String(st.id) && String(r.date) === String(d));
  const marks = dbArr("mushafMarks").filter(m => m &&
    String(m.studentId) === String(st.id) && String(m.date) === String(d));
  if (!recs.length && !marks.length) return "";

  const byKind = {};
  marks.forEach(m => { byKind[m.kind || "—"] = (byKind[m.kind || "—"] || 0) + 1; });

  return `<div style="height:14px"></div>
    <div class="section-head"><h3>نتائجُ ${d === tstuToday() ? "اليوم" : esc(d)}</h3></div>
    ${recs.length ? `<div class="tdt-list">${recs.map(r => `<div class="tdt-card">
      <span class="tdt-body">
        <strong>${esc(r.kind || "تسميع")}</strong>
        ${r.fromName ? `<small>${esc(r.fromName)} ${toArabicDigits(r.fromA || 1)} — ${
          esc(r.toName || r.fromName)} ${toArabicDigits(r.toA || 1)}</small>` : ""}
        <small>الأخطاء: ${toArabicDigits(Number(r.errors) || 0)} · التجويد: ${
          toArabicDigits(Number(r.tajweed) || 0)}</small>
      </span>
      <span class="chip t-green">${esc(r.grade || "—")}${
        r.score != null ? " · " + toArabicDigits(r.score) + "٪" : ""}</span>
    </div>`).join("")}</div>` : ""}
    ${marks.length ? `<div class="chip-list" style="margin-top:10px">${
      Object.keys(byKind).map(k => `<span class="chip t-amber">${esc(k)}: ${
        toArabicDigits(byKind[k])}</span>`).join("")}</div>` : ""}`;
}

/* =========================================================================
   تفاصيلُ الواجب · تعديلُ مقداره · تقسيمُه على جلسات
   -------------------------------------------------------------------------
   «إذا كانت لدى المعلم صلاحية تعديل الواجب يستطيع تعديل مقداره، وإلا ظهر
   له المقدار المعتمد من الإدارة». والتقسيمُ بصلاحية splitDuty: كلُّ نقرةٍ
   على «تقسيم» تزيد خانةً فيها من وإلى والمقدار، والمقدارُ الأصليُّ أعلى،
   والتقييمُ النهائيُّ في الأعلى يُحفظ عند إتمام التقسيمات.
   ========================================================================= */
const TSPL = { id: "", rows: 1 };

/* سجلُّ الواجب نفسُه: ما يُكتب عليه ويُبنى عليه التقييم — لا نسخةَ عرض،
   وإلّا ضاعت كتابةٌ في نسخةٍ عابرة. */
function tstuAsgById(id) {
  return (cur("assignments") || []).find(a => String(a.id) === String(id)) ||
         (Array.isArray(DB.assignments)
           ? DB.assignments.find(a => String(a.id) === String(id)) : null) ||
         /* المولَّدُ من الخطة لم يُكتب بعد، فلا يجده البحثُ في المحفوظ */
         (dutiesOfDay(TSTU.id, tstuDay()) || [])
           .find(a => String(a.id) === String(id)) || null;
}

/* =========================================================================
   تفاصيلُ الواجب تعرض ما تعرضه القائمةُ لا سجلّاً سواه
   -------------------------------------------------------------------------
   «الذي يُعرض برّا غيرُ الذي أراه لمّا أدخل على تفاصيل الواجب»: القائمةُ
   تمرّ بقاعدة الجمع الواحدة (dutiesOfDay) فتُظهر الموضعَ بعد تتبّع
   الخطة، والتفاصيلُ كانت تقرأ السجلَّ المحفوظَ خاماً فتعرض الموضعَ
   القديم — فيرى المعلّمُ في القائمة موضعاً وفي التفاصيل موضعاً آخر.

   فالعرضُ من مصدرٍ واحد: ما يعرضه يومُ الطالب أوّلاً. والكتابةُ تبقى على
   السجلّ نفسِه (tstuAsgById) — فلا تُكتب حروفٌ في نسخةِ عرض.
   ========================================================================= */
function tstuAsgShown(id) {
  const list = dutiesOfDay(TSTU.id, tstuDay()) || [];
  /* والمنتهى يُحسب لهذه النسخة كما حُسب لنسخة القائمة: المولّدُ يبني
     كائناً جديداً في كلّ نداء، فكانت القائمةُ تحمل منتهاها والتفاصيلُ
     تُفتح على كائنٍ آخرَ بلا منتهى فتعرض «إلى» غيرَ ما في البطاقة.
     و tstuPreEnds تقرأ من ذاكرتها المؤقّتة فلا حسابَ مكرَّر ولا كتابة. */
  try { tstuPreEnds(list); } catch (e) { softFail("tstuAsgShown", e); }
  return list.find(a => String(a.id) === String(id)) || tstuAsgById(id);
}

/* =========================================================================
   الواجبُ قبل العمل عليه: يُكتب إن كان مولَّداً
   -------------------------------------------------------------------------
   واجباتُ اليوم تُولَّد من الخطة عند العرض ولا تُكتب. فإن اعتُمد تسميعُها
   وهي مولَّدةٌ فقط، كُتبت حالتُها في سجلٍّ لا وجودَ له — ويعود الواجبُ
   «بانتظار التسميع» عند أوّل إعادةِ رسم. فأوّلُ عملٍ عليه يُثبته سجلّاً.
   ويُكتب كما هو من المحرّك: لا يُغيَّر فيه حقلٌ ولا ارتباط.
   ========================================================================= */
/* وسجلٌّ مثبَّتٌ لم يمسَّه أحدٌ وقد تحرّك موضعُ خطته: يُسوّى عند أوّل عملٍ
   عليه لا عند عرضه — فلا يُسمَّع على موضعٍ غيرِ الذي يراه المعلّمُ أمامه،
   ولا تُكتب حروفٌ من مجرّد الرسم. والحقولُ حقولُ asgPlanDiff وحدَها:
   موضعٌ ومقدار، لا حالةَ ولا تقييمَ ولا ارتباط. */
function asgEnsure(a) {
  if (!a || a.id == null) return a;
  if (!Array.isArray(DB.assignments)) DB.assignments = [];
  const has = DB.assignments.some(x => x && String(x.id) === String(a.id));
  if (has) {
    const rec = DB.assignments.find(x => String(x.id) === String(a.id));
    try {
      if (asgFollowsPlan(rec)) {
        const shown = (dutiesOfDay(rec.studentId, rec.date) || [])
          .find(x => String(x.id) === String(rec.id));
        const d = shown && shown !== rec ? asgPlanDiff(rec, shown) : null;
        if (d) { Object.assign(rec, d); persistSet("assignments", rec); }
      }
    } catch (e) { console.warn("asgEnsure/plan:", e); }
    return rec;
  }
  DB.assignments.push(a);
  try { persistSet("assignments", a); } catch (e) { console.warn("asgEnsure:", e); }
  return a;
}

/* =========================================================================
   الإنجازُ يُقرأ من الواقع لا من حقلٍ وحدَه
   -------------------------------------------------------------------------
   «ولما يتمّ الحفظُ أو المراجعةُ من قِبل الطالب يكونوا باللون الأخضر»:
   كان الأخضرُ معلَّقاً على a.status === "done" وحدَه. والواجبُ المولَّد
   قد يُسمَّع ويُكتب تسميعُه في recitations ثمّ لا تُغلق حالتُه — فـ
   asgClose يبحث عنه في cur("assignments") ويردّ صامتاً إن حجبه الحصرُ أو
   لم يُثبَّت سجلّاً بعد. فيبقى الصحُّ باهتاً وقد سمّع الطالبُ فعلاً.

   فالإنجازُ الآن أحدُ أمرين: حالةٌ محفوظةٌ «done»، أو تسميعٌ مسجَّلٌ
   يحمل asgId هذا الواجب. والتسميعُ هو الواقعُ الذي تُبنى عليه التقارير.

   قراءةٌ محضة: لا تُكتب حالةٌ ولا يُمسّ سجلّ ولا يتغيّر ارتباط.
   ========================================================================= */
function asgDone(a) {
  if (!a) return false;
  if (a.status === "done") return true;
  if (a.id == null) return false;
  /* (E1) معيارٌ واحد: حالةٌ صريحةٌ غيرُ منجَزة (راسب · لم يُسمَّع · مستأذن) تغلب، والتسميعُ
     السابقُ للنقض شاهدٌ تاريخيٌّ لا اعتماد — كان «له تسميع» يُعدّ منجَزاً بعد النقض، فتخضرّ
     صفحةُ الطالب والحلقةُ رمادية، ويرفض التسميعُ السريع «معتمَدٌ أصلاً» */
  if (["failed", "missed", "excused"].indexOf(String(a.status || "")) > -1) return false;
  const after = Number(a.undoneAt) || 0;
  const recs = cur("recitations") || [];
  return recs.some(r => r && String(r.asgId) === String(a.id) && (!after || (Number(r.ts) || 0) > after));
}

function tsplRow(i, a) {
  const sOpts = (QSURAHS || []).map(s =>
    `<option value="${s.i}"${String(s.i) === String(a.fromS || "") ? " selected" : ""}
      >${s.i}. ${esc(s.n)}</option>`).join("");
  return `<div class="tspl-row" data-i="${i}">
    <span class="tspl-n">${toArabicDigits(i + 1)}</span>
    ${sOpts ? `<select id="sp_fs_${i}" class="tspl-s">${sOpts}</select>
      <input id="sp_fa_${i}" class="tspl-a" type="number" min="1" dir="ltr" placeholder="من آية">
      <select id="sp_ts_${i}" class="tspl-s">${sOpts}</select>
      <input id="sp_ta_${i}" class="tspl-a" type="number" min="1" dir="ltr" placeholder="إلى آية">`
    : `<span class="muted">جارٍ تحميل فهرس السور…</span>`}
    <input id="sp_q_${i}" class="tspl-q" type="number" min="0" step="0.5" dir="ltr"
      placeholder="المقدار">
  </div>`;
}

function tsplBox(a) {
  const done = asgDoneQty(a);
  const left = asgRemain(a);
  const parts = asgParts(a);
  let rows = "";
  for (let i = 0; i < TSPL.rows; i++) rows += tsplRow(i, a);

  return `<div class="tspl">
    <div class="tspl-sum">
      <span>المقدار الأصليّ: <strong>${toArabicDigits(a.qty || 0)} ${esc(a.unit || "وجه")}</strong></span>
      <span>سُمّع: <strong>${toArabicDigits(done)}</strong></span>
      <span>الباقي: <strong>${toArabicDigits(left)}</strong></span>
    </div>
    <div class="tspl-final">
      <label>التقييم النهائي</label>
      <input id="sp_score" type="number" min="0" max="100" dir="ltr" placeholder="٠ - ١٠٠">
    </div>
    ${parts.length ? `<div class="tspl-log">${parts.map((p, i) =>
      `<span class="chip t-green">جلسة ${toArabicDigits(i + 1)}: ${
        toArabicDigits(p.qty || 0)}${p.score != null ? " · " + toArabicDigits(p.score) + "٪" : ""}</span>`
      ).join("")}</div>` : ""}
    <div id="tsplRows">${rows}</div>
    <button type="button" class="btn btn-soft btn-sm" onclick="window.tsplAdd()">
      ${ic("plus", 15)} تقسيم</button>
  </div>`;
}

window.tsplAdd = function () {
  TSPL.rows = Math.min(12, Number(TSPL.rows || 1) + 1);
  const a = tstuAsgById(TSPL.id);
  const box = document.getElementById("tsplRows");
  if (a && box) box.insertAdjacentHTML("beforeend", tsplRow(TSPL.rows - 1, a));
};

window.tsplSave = function () {
  const a = tstuAsgById(TSPL.id);
  if (!a) { showToast("الواجب غير موجود", "warn"); return; }
  if (!teacherCan("splitDuty")) {
    showToast("صلاحيةُ تقسيم الواجب غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  /* وجلساتُ واجبٍ لم يأتِ يومُه لا تُسجَّل: جلسةٌ لم تقع، وقد تُغلق الواجبَ
     بتقييمٍ نهائيّ — وهو ما مُنع «حتى يأتيَ اليومُ الخاصُّ بالواجب». */
  if (asgNotYet(a)) {
    showToast(asgNotYetMsg(a), "warn"); return;
  }
  const u = (STATE && STATE.user) || {};
  const got = [];
  for (let i = 0; i < TSPL.rows; i++) {
    const q = Number(val("#sp_q_" + i) || 0);
    if (!q) continue;
    got.push({
      qty: q, score: null, note: "",
      fromS: Number(val("#sp_fs_" + i) || 0), fromA: Number(val("#sp_fa_" + i) || 0),
      toS: Number(val("#sp_ts_" + i) || 0),   toA: Number(val("#sp_ta_" + i) || 0),
      date: tstuToday(), by: u.name || "", ts: Date.now()
    });
  }
  if (!got.length) { showToast("أدخل مقدارَ جلسةٍ واحدةٍ على الأقل", "warn"); return; }

  /* (٥٨٢) الجلساتُ تُحفظ أوّلاً؛ فإن رفضها الخادمُ عاد الواجبُ كما كان ولم يُغلق،
     وبقيت النافذةُ بأرقامها ولا يُعلن «حُفظت» */
  const _snap = JSON.parse(JSON.stringify(a));
  const sc = val("#sp_score", "");
  if (!Array.isArray(a.parts)) a.parts = [];
  got.forEach(p => a.parts.push(p));
  a.doneQty  = asgDoneQty(a);
  a.shortQty = asgRemain(a);
  return saveOrUndo("assignments", a, () => recRestore(a, _snap)).then(ok => {
    if (!ok) return false;
    /* التقييمُ النهائيُّ في الأعلى: يُحفظ عند إتمام التقسيمات فيُغلق الواجب */
    if (a.shortQty <= 0 && sc !== "" && typeof window.asgClose === "function") {
      window.asgClose(a.id, Number(sc));
    }
    closeModal();
    showToast("حُفظت " + toArabicDigits(got.length) + " جلسة", "success");
    mount();
    return true;
  });
};

window.tstuQtySave = function (id) {
  const a = tstuAsgById(id);
  if (!a) return;
  if (!teacherCan("planQty")) {
    showToast("صلاحيةُ تعديل المقدار غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  const q = Number(val("#tsd_qty") || 0);
  if (!(q > 0)) { showToast("المقدار غير صحيح", "warn"); return; }
  /* (٧٢٩) «عُدِّل» بعد قبول الخادم — وإن رُفض عاد المقدارُ وبقيت النافذة */
  const _undo = objUndo(a);
  a.qty = q;
  a.shortQty = asgRemain(a);
  return saveOrUndo("assignments", a, _undo).then(ok => {
    if (!ok) return false;
    closeModal();
    showToast("عُدِّل مقدارُ الواجب", "success");
    mount();
    return true;
  });
};

/* =========================================================================
   حفظُ تعديل الواجب — المدى والمقدار معاً
   -------------------------------------------------------------------------
   كلُّ حقلٍ يُقرأ بصلاحيته: ما لا يملكه المستخدمُ لا يُرسَم أصلاً فلا
   يُقرأ، وما يملكه يُفحص قبل الكتابة. والمعتمَدُ لا يُعدَّل.
   وحقولُ الارتباط (الطالب والحلقة والمسجد والخطة) لا تُمسّ هنا ألبتّة.

   وترجع true إن حُفظ وfalse إن ردَّه تحقّقٌ أو صلاحية — ليُبنى عليه
   مَن يحفظ قبل خطوةٍ تالية. و opts.chain يمنع إغلاقَ النافذة والبُشرى
   وإعادةَ الرسم، لأنّ الخطوةَ التالية تفتح نافذتها بنفسها.
   ========================================================================= */
window.tstuDutySave = function (id, opts) {
  let a = tstuAsgById(id);
  if (!a) { showToast("الواجب غير موجود", "warn"); return false; }
  if (a.status === "done") { showToast("واجبٌ معتمَدٌ — لا يُعدَّل", "warn"); return false; }
  /* =======================================================================
     التعديلُ يُكتب في سجلٍّ قائمٍ لا في نسخةِ عرضٍ عابرة
     -----------------------------------------------------------------------
     «مشكلةُ عدم حفظ التعديل الخاصّ بالواجب»: واجبُ اليوم يُولَّد من الخطة
     ولا يُثبَّت في السجلّ حتى يُعمل عليه. وكان الحفظُ يُعدّل الكائنَ الذي
     ردّته القراءةُ ثمّ يكتبه — وهو، للمولَّد، كائنٌ جديدٌ يُبنى في كلّ
     نداءٍ ولا وجودَ له في DB.assignments. فيُكتب شيءٌ لا تراه الشاشة، ثمّ
     تُعاد الصحيفةُ من المولّد بالقيم القديمة — فيظنّ المعلّمُ أنّ تعديلَه
     ضاع، وهو كذلك.

     فيُثبَّت الواجبُ سجلّاً أوّلاً (asgEnsure) — كما يفعل فتحُ التقييم
     سواءً بسواء — ثمّ يُكتب التعديلُ فيه. ولا يتغيّر شيءٌ لواجبٍ مثبَّتٍ
     أصلاً: asgEnsure تردّه كما هو.
     ======================================================================= */
  a = asgEnsure(a) || a;

  const cQty = teacherCan("planQty"),
        cFrom = teacherCan("planStart"),
        cEnd = teacherCan("planEnd");
  if (!cQty && !cFrom && !cEnd) {
    showToast("صلاحيةُ تعديل الواجب غيرُ مفعَّلةٍ لحسابك", "warn"); return false;
  }

  const next = {};
  if (cFrom && document.getElementById("tsd_fS")) {
    next.fromS = Number(val("#tsd_fS") || 0);
    /* المعروضُ بعدّ صاحب النظام، والمخزونُ بعدّ المصحف */
    next.fromA = ayahStore(next.fromS, Number(val("#tsd_fA") || 0));
    if (!(next.fromS > 0 && next.fromA > 0)) {
      showToast("موضعُ الابتداء غير صحيح", "warn"); return false; }
  }
  if (cEnd && document.getElementById("tsd_tS")) {
    next.toS = Number(val("#tsd_tS") || 0);
    next.toA = ayahStore(next.toS, Number(val("#tsd_tA") || 0));
    if (!(next.toS > 0 && next.toA > 0)) {
      showToast("موضعُ الانتهاء غير صحيح", "warn"); return false; }
  }
  /* (٤٦٩) السردُ بلا مقدار (٤٦٤): خانتُه صفرٌ دائماً، فكان كلُّ حفظٍ لنهايته
     يُردّ بـ«المقدار غير صحيح». فلا يُفحص مقدارُه ولا يُكتب — مداه وحده. */
  const isSardA = String(a.kind || "").replace("_makeup", "") === "sard";
  if (cQty && !isSardA && document.getElementById("tsd_qty")) {
    const q = Number(val("#tsd_qty") || 0);
    if (!(q > 0)) { showToast("المقدار غير صحيح", "warn"); return false; }
    next.qty = q;
    next.unit = String(val("#tsd_unit") || a.unit || "وجه");
  }
  /* واتجاهُ هذا الواجب من زرِّه — ولا يُمسُّ اتجاهُ خطة الطالب. وهو خارجَ
     صلاحيةِ المقدار: خانةُ المقدار رُفعت من الصحيفة، وزرُّ الاتجاه باقٍ
     لمن يملك تعديلَ الواجب — فلو بقي داخلَها لم يُحفظ لمن لا يملكها. */
  if (document.getElementById("tsd_dir")) {
    next.direction = dirOf(val("#tsd_dir") || a.direction);
  }

  /* النهايةُ لا تسبق البداية — بالمحرّك نفسِه الذي يفحص التسميع.
     والتنازليُّ (من الناس إلى الفاتحة) تُخزَّن نهايتُه قبل بدايته في
     ترتيب المصحف — كما يكتبها fillAsgRanges سواءً — فيُقاس فيه العكس:
     البدايةُ لا تسبق النهاية. ولولا ذلك رُدَّ كلُّ حفظٍ لواجبٍ تنازليّ. */
  const fS = next.fromS != null ? next.fromS : Number(a.fromS) || 0;
  const fA = next.fromA != null ? next.fromA : Number(a.fromA) || 0;
  const tS = next.toS   != null ? next.toS   : (Number(a.toS) || fS);
  const tA = next.toA   != null ? next.toA   : (Number(a.toA) || fA);
  /* =======================================================================
     «عندما أعدّل الحفظ تظهر لي: بدايةُ المدى قبل نهايته في التنازليّ»
     -----------------------------------------------------------------------
     كان الاتجاهُ يُقرأ من حقل الواجب أو الخطة، ويُقاس به ترتيبُ ما كتبه
     المعلّم. فمن كانت خطتُه تنازليّةً (من الناس) وكتب مدًى تصاعديّاً
     رُدَّ حفظُه — وزرُّ الاتجاه مرفوعٌ من هذه الصحيفة بطلبه، فلا سبيلَ
     عنده إلى موافقة الشرط: قاعدةٌ تُلزِم بما لا أداةَ له به، فيقف العملُ.

     والمدى الذي يكتبه المعلّمُ بيده يقول جهتَه بلا لبس — وهي القاعدةُ
     نفسُها في asgStepEdge: «جهةُ المدى أصدقُ من حقل direction». فصارت
     جهةُ هذا الواجب تُؤخذ منه، وتُكتب في سجلّ الواجب وحدَه.

     ولا تُمسُّ خطةُ الطالب ولا اتجاهُها ولا شيءٌ من ارتباطه — وإن خالف
     المدى اتجاهَ خطته قيل له ذلك في رسالة الحفظ ولم يُردّ عملُه: القرارُ
     قرارُه، والتنبيهُ إعلامٌ لا حجْب.
     ======================================================================= */
  const samePos = (tS === fS && tA === fA);
  const rangeDir = (fS && tS && !samePos)
    ? ((tS > fS || (tS === fS && tA > fA)) ? "forward" : "backward") : "";
  const dSave = rangeDir ||
    dirOf(next.direction != null ? next.direction : a.direction);
  /* وتُكتب جهتُه إن تبدّلت — فلا يبقى في السجلّ وصفٌ يخالف مداه */
  if (rangeDir && rangeDir !== dirOf(a.direction)) next.direction = rangeDir;

  /* (٤٨٢) زرُّ «حفظ التعديل» ينتظر ردَّ الخادم: كان «حُفظ» يظهر ويبقى المدى المرفوض في
     الشاشة. تُحفظ الحقولُ قبل الكتابة لتُعاد إن رُفض (رسالةُ الرفض من persistFail).
     ومسارُ «تم التسميع» (chain) كما كان — يُصلَح على حدة */
  const _keys = Object.keys(next).concat(["shortQty", "edited", "editedTs"]);
  const _prev = {}; _keys.forEach(k => { if (Object.prototype.hasOwnProperty.call(a, k)) _prev[k] = a[k]; });
  Object.keys(next).forEach(k => { a[k] = next[k]; });
  a.shortQty = asgRemain(a);
  /* وسمُ يدِ المعلّم على السجلّ: ما عدّله بنفسه لا يُعيد المولّدُ حسابَه
     من الخطة في اليوم التالي — فتعديلُه قرارٌ لا يُدهَس. */
  a.edited = true;
  /* ووقتُ التعديل معه: به يُعرف أسبقَ التعديلُ التسميعَ أم جاء بعده —
     وعليه وحدَه يُنقض الوسمُ في asgEditStale. فما عدّله المعلّمُ الآن لا
     يُنقضه حفظٌ مضى، ولو وقع مداه في المحفوظ (كإعادةِ موضعٍ ضعيف). */
  a.editedTs = Date.now();
  const _saved = persistSet("assignments", a);
  /* (٤٨٩) ومسارُ «تم التسميع» (chain) ينتظر الردَّ كذلك: كان يُعتمد مدىً رفضه الخادم */
  return Promise.resolve(_saved).then(ok => {
  if (!ok) {
    _keys.forEach(k => { if (Object.prototype.hasOwnProperty.call(_prev, k)) a[k] = _prev[k]; else delete a[k]; });
    mount();
    return false;
  }
  if (opts && opts.chain) return true;
  {
    closeModal();
    /* وإن خالف مداه اتجاهَ خطته قيل له — إعلامٌ بعد الحفظ لا حجْبٌ له */
    let tail = "";
    try {
      const stu = (cur("students") || []).find(x =>
        String(x.id) === String(a.studentId));
      const pl = stu
        ? planOfStudent(stu) : null;
      const pd = pl
        ? planDirOf(pl, String(a.kind || "hifz").replace("_makeup", "")) : "";
      if (pd && dSave && pd !== dSave) {
        tail = dSave === "backward"
          ? " — ومداه تنازليٌّ وخطتُه تصاعديّة"
          : " — ومداه تصاعديٌّ وخطتُه تنازليّة";
      }
    } catch (e) { softFail("tstuDutySave", e); }
    showToast("حُفظ تعديلُ الواجب" + tail, "success");
    mount();
  }
  return true;
  });
};

/* =========================================================================
   تعديلٌ في الصحيفة لم يُحفظ ثمّ ضُغط «تم التسميع»
   -------------------------------------------------------------------------
   «علوتُ على المقدار ونقصتُ آيةً أو زدتُها في الخانة، وضغطتُ تم التسميع،
   فقال تمّ التسميع — لكنّي أرى المسمَّعَ هو ما وضعه النظام، وتعديلي لم
   يحفظه النظام».

   وزرُّ «تم التسميع» كان يفتح التقييمَ من السجلّ المخزون لا من الصحيفة
   التي أمام المعلّم، فيُعتمد مدىً غيرُ الذي يراه، ويُطرح تعديلُه صامتاً.

   فتُقاس الصحيفةُ أوّلاً: هذه الدالّةُ تقول هل في حقولها المرسومة ما
   يخالف السجلَّ — ولا تنظر إلا إلى حقلٍ مرسومٍ يملكه المستخدم، فمن لا
   صلاحيةَ له لا حقلَ له ولا خلافَ عنده.

   ويُشترط معه أثرُ يدِ المعلّم (data-touched على الصحيفة) لا مجرّدُ
   اختلافٍ عن السجلّ: الصحيفةُ تُعيد حسابَ «إلى» من المقدار عند فتحها،
   فلو كُتب كلُّ اختلافٍ لكُتب حسابُ النظام نفسُه في كلّ ضغطةِ اعتمادٍ
   بلا أن يطلبه أحد — وذلك تعديلُ بياناتٍ لم يأمر به المعلّم.
   ========================================================================= */
function tsdPending(a) {
  if (!a) return false;
  const sh = document.querySelector(".tsd-sheet");
  if (!(sh && sh.dataset && sh.dataset.touched === "1")) return false;
  const g = i => document.getElementById(i);
  const n = v => Number(v) || 0;
  if (teacherCan("planStart") && g("tsd_fS") && g("tsd_fA")) {
    const s = n(g("tsd_fS").value);
    if (s !== n(a.fromS) || ayahStore(s, n(g("tsd_fA").value)) !== n(a.fromA)) return true;
  }
  if (teacherCan("planEnd") && g("tsd_tS") && g("tsd_tA")) {
    const s = n(g("tsd_tS").value);
    if (s !== n(a.toS) || ayahStore(s, n(g("tsd_tA").value)) !== n(a.toA)) return true;
  }
  if (teacherCan("planQty") && g("tsd_qty")) {
    if (n(g("tsd_qty").value) !== n(a.qty)) return true;
    if (g("tsd_unit") && String(g("tsd_unit").value) !== String(a.unit || "وجه")) return true;
  }
  /* والاتجاهُ خارجَ صلاحية المقدار كما في الحافظ */
  if (g("tsd_dir") && dirOf(g("tsd_dir").value) !== dirOf(a.direction)) return true;
  return false;
}

/* =========================================================================
   نتيجةُ التسميع من نافذة الواجب — الأزرارُ الثلاثة
   -------------------------------------------------------------------------
   «ضيف الثلاثة أزرار اللي في تفاصيل الواجب».

   ولا حالةَ جديدةً تُخترع: الحالاتُ الثلاثُ قائمةٌ في النظام من قبل، وبها
   تُحسب المتأخّراتُ في asgDebts وأعمدةُ التقارير «عدد لم يتم التسميع»
   و«عدد إعادة التسميع»:

     تم التسميع      → المسارُ القائم recvOpen: تقييمٌ ثمّ اعتمادٌ يكتب سجلَّ
                        تسميعٍ ويُغلق الواجب (asgClose) ويقدّم الخطة. لا
                        يُغلق واجبٌ بلا تقييمٍ وسجلّ، وإلّا انكسر ما يُبنى
                        عليه تقدّمُ الطالب.
     لم يتم التسميع  → status = "missed"  — وهو ما يكتبه rollForward للغائب
     إعادة التسميع   → status = "failed"  — وهو ما يكتبه asgClose دون الحدّ،
                        معناه في النظام: «يُعاد الواجب ويتوقّف التقدّم»

   والمعتمَدُ يُنقض باستئذان: «الأزرار موجودة بس مش شغالة، شغّلها». كانت
   تُرسم مُقفَلةً (disabled) على الواجب المعتمَد، فيضغط المعلّمُ فلا يُجيبه
   شيءٌ ولا ينطق النظامُ بعلّة. فلا زرَّ أصمَّ بعد اليوم: كلُّ ضغطةٍ إمّا
   أن تفعل أو أن تقول لم لم تفعل.
   ========================================================================= */

/* نقضُ اعتمادٍ سابق: ما يُرَدّ وما يبقى
   -------------------------------------------------------------------------
   الاعتمادُ كتب ثلاثةَ آثار: حالةَ الواجب، وسجلَّ تسميعٍ في recitations،
   وتقدُّمَ موضعِ الخطة. والنقضُ يردُّ اثنين ويُبقي واحداً:

     الحالة       تُردّ إلى «يُعاد» أو «لم يتم» كما اختار.
     موضعُ الخطة  يُرَدّ إلى مبتدأ هذا الواجب نفسِه — وهو حيث كان قبل
                  الاعتماد بعينه، إذ advancePlanAfter نقلته من بعد منتهاه.
     سجلُّ التسميع يبقى كما هو: جلسةٌ جرت وقُيّمت، وحذفُها تزويرٌ للسجلّ.
                  والنظامُ يعرف هذه الحالَ أصلاً: الواجبُ دون الحدّ يُغلق
                  «failed» وله سجلُّ تسميعٍ كامل.

   ولا يُمَسُّ في النقض ارتباطٌ: لا مسجدَ ولا مجمّعَ ولا حلقةَ ولا برنامجَ
   ولا خطةً ولا مستوى. الموضعُ وحدَه داخل الخطة القائمة. */
window.tstuDutyUndo = function (id, res) {
  const a = tstuAsgById(id);
  if (!a) { showToast("الواجب غير موجود", "warn"); return; }
  if (!teacherCan("recite")) {
    showToast("صلاحيةُ التسميع غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  if (recLocked(a)) {
    showToast("فترةٌ مؤرشفة — سجلُّها للقراءة لا للتعديل", "warn"); return;
  }

  const repeat = String(res) === "repeat";
  a.status = repeat ? "failed" : "missed";
  a.settled = false;
  delete a.belowPass;
  delete a.holdPlan;
  a.undoneAt = Date.now();
  persistSet("assignments", a);

  /* ردُّ موضع الخطة إلى مبتدأ هذا الواجب — بمحرّك advancePlanAfter نفسِه */
  try {
    if (String(a.kind).indexOf("hifz") === 0 && Number(a.fromS) > 0) {
      const pl = (cur("plans") || []).find(p =>
        String(p.id) === String(a.planId) || String(p.studentId) === String(a.studentId));
      if (pl) {
        pl.hifzFromS = Number(a.fromS);
        pl.hifzFromA = skipBasmala(a.fromS, a.fromA);
        pl.current = (surahName(pl.hifzFromS)) +
                     " " + toArabicDigits(pl.hifzFromA);
        persistSet("plans", pl);
      }
    }
  } catch (e) { console.warn("tstuDutyUndo plan:", e); }

  closeModal();
  showToast("نُقض الاعتماد — " + (repeat ? "يُعاد التسميع" : "لم يتم التسميع") +
            "، ورُدَّ موضعُ الخطة إلى مبتدأ هذا الواجب", "warn");
  mount();
};

/* =========================================================================
   واجبُ يومٍ لم يأتِ بعدُ: يُطَّلع عليه ولا يُقيَّم
   -------------------------------------------------------------------------
   «عندما يكون المعلّمُ اعتمد واجبَ الطالب ليس له صلاحيةُ أن يعتمد واجبَ
   الغد حتى يأتيَ اليومُ الخاصُّ بالواجب — من الممكن أن يطّلع على الواجب
   فقط ولا يقيّمه إلّا في يوم الواجب فقط».

   فالتقييمُ كلُّه موقوفٌ على يوم الواجب: الاعتمادُ و«لم يتم التسميع»
   و«يُعاد» — ثلاثتُها أحكامٌ على جلسةٍ لم تقع بعد. والاطّلاعُ مفتوحٌ:
   تفاصيلُ الواجب تُفتح، ومداه يُقرأ، والمصحفُ يُفتح عليه.

   والقياسُ بيوم الواجب نفسِه (a.date) مقابلَ اليوم الحقيقيّ (todayISO)
   لا بيوم الشاشة المعروض — فالمعلّمُ قد يتصفّح الغد وهو في اليوم.
   وواجبُ أمسِ لا يُمنع: التسميعُ المتأخّرُ حقٌّ قائمٌ في النظام.
   ========================================================================= */
function asgNotYet(a) {
  if (!a || !a.date) return false;
  return String(a.date) > String(todayISO());
}

/* ويُقال له يومُه بالتقويم الذي يقرؤه في سائر الشاشات: هجريٌّ واسمُ يوم */
function asgNotYetMsg(a) {
  const d = a && a.date ? String(a.date) : "";
  const nm = (d) ? dayNameOf(d) : "";
  const hj = (d) ? hijriOf(d) : "";
  const when = (nm ? nm + " " : "") + (hj || (toArabicDigits(d)));
  return "واجبُ يومٍ لم يأتِ بعدُ — يُقيَّم في يومه" + (when ? ": " + when : "");
}

window.tstuDutyResult = function (id, res) {
  const a = tstuAsgById(id);
  if (!a) { showToast("الواجب غير موجود", "warn"); return; }
  if (!teacherCan("recite")) {
    showToast("صلاحيةُ التسميع غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  if (asgNotYet(a)) { showToast(asgNotYetMsg(a), "warn"); return; }

  /* الضغطُ على الحال القائمة: يُقال ولا يُكتب */
  const now = a.status === "done" ? "done"
    : a.status === "failed" ? "repeat"
    : a.status === "missed" ? "none" : "";
  if (now && now === String(res)) {
    showToast("الواجبُ على هذه الحال أصلاً", "info"); return;
  }

  /* الاعتمادُ يمرّ بالتقييم كما كان — الزرُّ بابُه لا بديلُه.
     وما في الصحيفة من تعديلٍ لم يُحفظ يُحفظ أوّلاً بمسار الحفظ نفسِه —
     بصلاحياته وتحقّقه — فلا يُسمَّع غيرُ ما يرى المعلّم. وإن ردَّه
     التحقّقُ لم يُفتح التقييمُ: مدىً مردودٌ لا يُعتمد. */
  if (String(res) === "done") {
    /* والسردُ بلا نهايةٍ مخزونة: ما في خانتَي النهاية هو تأكيدُ المعلّم — يُحفظ
       ولو لم يُبدَّل المعروض (٤٦٩) */
    const sardNoEnd = String(a.kind || "").replace("_makeup", "") === "sard" &&
      !(Number(a.toS) > 0) && !!document.getElementById("tsd_tS");
    /* (٤٨٩) ما بعد الحفظ لا يبدأ إلا بعد قبول الخادم: كان التقييمُ يُفتح بمدىً رُفض */
    const _go = () => {
    /* (٤٦٩) «في السرد بمجرّد ما يؤكّد المعلّمُ النهايةَ تتمّ العمليةُ فوراً»:
       واجبُ السرد يُعتمد مباشرةً بمداه الذي حُفظ للتوّ — بمسار علامة الصحّ
       نفسِه وحرّاسِه — بلا نافذة تقييم. وسائرُ الأنواع كما كانت. */
    if (String(a.kind || "").replace("_makeup", "") === "sard" &&
        typeof window.tstuQuickDone === "function") {
      const fresh = tstuAsgById(a.id) || a;
      if (Number(fresh.toS) > 0) { closeModal(); window.tstuQuickDone(a.id); return; }
    }
    if (typeof window.recvOpen === "function") window.recvOpen(a.id);
    };
    if (((tsdPending(a)) || sardNoEnd) &&
        typeof window.tstuDutySave === "function") {
      const _sv = window.tstuDutySave(a.id, { chain: true });
      if (_sv === false) return;
      return Promise.resolve(_sv).then(ok => { if (ok !== false) _go(); });
    }
    _go();
    return;
  }

  /* سجلُّ فترةٍ مؤرشفة لا يُكتب — الحارسُ نفسُه الذي في asgClose */
  if (recLocked(a)) {
    showToast("فترةٌ مؤرشفة — سجلُّها للقراءة لا للتعديل", "warn"); return;
  }

  const repeat = String(res) === "repeat";

  /* نقضُ المعتمَد لا يجري بضغطةٍ عابرة: يُعرض أثرُه ثمّ يُستأذن */
  if (a.status === "done") {
    /* ويُسمّى الموضعُ بعدّ صاحب النظام كسائر ما في هذه النافذة */
    const backA = skipBasmala(a.fromS, a.fromA);
    const back = (Number(a.fromS) > 0)
      ? surahName(a.fromS) + " " + toArabicDigits(
          ayahShow(a.fromS, backA))
      : "";
    openModal("نقضُ اعتماد التسميع", esc(a.kindName || ""),
      noteCard("هذا الواجبُ معتمَدٌ. والنقضُ يجعله <strong>" +
        (repeat ? "يُعاد التسميع" : "لم يتم التسميع") + "</strong>" +
        (back ? "، ويردُّ موضعَ الخطة إلى <strong>" + esc(back) + "</strong>" : "") +
        ". ويبقى سجلُّ تسميعِه في السجلّ كما هو — جلسةٌ جرت وقُيّمت.") +
      noteCard("وبعد النقض تعود تفاصيلُ الواجب قابلةً للتعديل."),
      `<button class="btn btn-danger" onclick="window.tstuDutyUndo('${
         jsAttr(a.id)}','${repeat ? "repeat" : "none"}')">نقضُ الاعتماد</button>
       <button class="btn btn-ghost" onclick="window.tstuDuty('${
         jsAttr(a.id)}')">رجوع</button>`);
    return;
  }

  /* (E17) الواجبُ المولَّدُ الذي لم يُكتب بعد: يُثبَّت سجلّاً في الذاكرة ويُتمّ مداه قبل الحفظ —
     كان يُكتب في القاعدة بلا «إلى» ولا يدخل الذاكرة، فتبقى الشاشةُ «معلّقاً» */
  const _stored = Array.isArray(DB.assignments) && DB.assignments.indexOf(a) > -1;
  const _snap = JSON.parse(JSON.stringify(a));
  const _end = (Number(a.fromS) > 0 && Number(a.qty) > 0 && !(Number(a.toS) > 0))
    ? Promise.resolve(rangeEnd(a.fromS, a.fromA, a.qty, a.unit, a.direction))
        .then(e => (asgCapToHifz(a, e))).catch(() => null)
    : Promise.resolve(null);
  return _end.then(end => {
    if (end && Number(end.surah) > 0) { a.toS = Number(end.surah); a.toA = Number(end.ayah) || 1; }
    a.status = repeat ? "failed" : "missed";
    /* يُحتسب دَيناً حتى يُعوَّض: asgDebts تقرأ الحالةَ مع settled */
    a.settled = false;
    if (!_stored) { if (!Array.isArray(DB.assignments)) DB.assignments = []; DB.assignments.push(a); }
    return saveOrUndo("assignments", a, () => {
      recRestore(a, _snap);
      if (!_stored) { const k = DB.assignments.indexOf(a); if (k > -1) DB.assignments.splice(k, 1); }
    }).then(ok => {
      if (!ok) return false;
      closeModal();
      showToast(repeat
        ? "سُجّل: يُعاد التسميع — ويُحتسب في المتأخّرات"
        : "سُجّل: لم يتم التسميع — ويُحتسب في المتأخّرات", "warn");
      mount();
      return true;
    });
  });
};

/* =========================================================================
   زرّا الزيادة والنقصان لأيّ حقلٍ رقميّ — «المقدار يكون إلكتروني»
   -------------------------------------------------------------------------
   الحدُّ الأدنى يُقرأ من الحقل نفسِه (min)، فلا يُكرَّر في موضعين: الآيةُ
   لا تنزل دون واحدة، والمقدارُ لا ينزل دون صفر، كما كُتب في مرسَمهما.
   وهي الدالّةُ التي تقوم عليها أزرارُ «تقييم الأداء» أيضاً.
   ========================================================================= */
/* وسمُ يدِ المعلّم على صحيفة الواجب: منه تُعرف تعديلاتُه من حسابِ النظام */
window.tsdTouch = function () {
  const s = document.querySelector(".tsd-sheet");
  if (s && s.dataset) s.dataset.touched = "1";
};

window.numStep = function (id, d) {
  const el = document.getElementById(String(id));
  if (!el) return;
  /* أزرارُ «+» و«−» لا تُضغط إلا بيد: فحقولُ الصحيفة تُوسَم بها */
  if (String(id).indexOf("tsd_") === 0 && typeof window.tsdTouch === "function") {
    window.tsdTouch();
  }
  const lo = Number(el.getAttribute("min"));
  const n = (Number(el.value) || 0) + (Number(d) || 0);
  /* القائمةُ تُخطى بخيارها لا بقيمةٍ حرّة: ما ليس فيها لا يُختار */
  if (el.tagName === "SELECT") {
    const i = el.selectedIndex + (Number(d) || 0);
    if (i >= 0 && i < el.options.length) el.selectedIndex = i;
    if (el.dataset && el.dataset.sync && typeof window.ayahCap === "function") {
      window.ayahCap(el.dataset.sync);
    }
    if (String(el.id) === "tsd_fA" && typeof window.tsdQtyRange === "function") {
      window.tsdQtyRange(1);
    }
    /* وتحريكُ «إلى» بيده وسمٌ يدويّ */
    if (String(el.id) === "tsd_tA" && typeof window.tsdToManual === "function") {
      window.tsdToManual();
    }
    return;
  }
  el.value = String(Math.max(isFinite(lo) ? lo : 0, n));
  /* خانةُ الآية لا تتجاوز آياتَ سورتها — «+» يتوقّف عند آخرها */
  if (el.dataset && el.dataset.sura && typeof window.ayahCap === "function") {
    window.ayahCap(String(id));
    /* وما يتبعها يُعاد وزنُه: «إلى» تتبع «من» */
    if (el.dataset.sync) window.ayahCap(el.dataset.sync);
  }
};

/* زرّان حول حقلٍ رقميّ: − يساراً و + يميناً كخطّ الأعداد */
function numStepBox(id, cls, value, label, min, suraId, shown, syncId, afterId, afterSuraId, qtyCall, manual) {
  /* suraId اختياريٌّ: إن مُرِّر صارت الخانةُ مقيَّدةً بعدد آيات تلك السورة.
     و shown يقول إنّ الخانةَ تعرض بعدّ صاحب النظام لا بعدّ المصحف.
     و syncId خانةٌ تتبع هذه فتُعاد موازنتُها كلّما تغيّرت (خانةُ «إلى»
     تتبع «من»). و afterId/afterSuraId: هذه الخانةُ تبدأ بعد تلك. */
  /* qtyCall: خانةُ الابتداء تُعيد حسابَ المدى من المقدار كلّما تحرّكت */
  const foll = (syncId ? `;window.ayahCap('${jsAttr(String(syncId))}')` : "") +
               (qtyCall ? ";window.tsdQtyRange(1)" : "") +
               (manual ? ";window.tsdToManual()" : "");
  const sa = suraId ? ` data-sura="${jsAttr(String(suraId))}"` +
    (shown ? ' data-shown="1"' : "") +
    (syncId ? ` data-sync="${jsAttr(String(syncId))}"` : "") +
    (afterId ? ` data-after="${jsAttr(String(afterId))}"` : "") +
    (afterSuraId ? ` data-after-sura="${jsAttr(String(afterSuraId))}"` : "") +
    ` oninput="window.ayahCap('${jsAttr(String(id))}')${foll}"` +
    ` onchange="window.ayahCap('${jsAttr(String(id))}')${foll}"` : "";

  /* قائمةُ آياتٍ بدل الحقل المفتوح حين تكون السورةُ معلومة */
  if (suraId) {
    return `<span class="rcv-step">
      <button type="button" class="rcv-pm" aria-label="زيادة ${esc(label)}"
        onclick="window.numStep('${jsAttr(id)}', 1)">+</button>
      <select id="${esc(id)}" class="tsd-in ${esc(cls)} rcv-num rcv-pick"
        aria-label="${esc(label)}"${sa}>
        <option value="${esc(String(value))}" selected>${
          toArabicDigits(Number(value) || 1)}</option>
      </select>
      <button type="button" class="rcv-pm" aria-label="إنقاص ${esc(label)}"
        onclick="window.numStep('${jsAttr(id)}', -1)">&minus;</button>
    </span>`;
  }
  return `<span class="rcv-step">
    <button type="button" class="rcv-pm" aria-label="زيادة ${esc(label)}"
      onclick="window.numStep('${jsAttr(id)}', 1)">+</button>
    <input id="${esc(id)}" class="tsd-in ${esc(cls)} rcv-num" type="number"
      min="${esc(String(min))}" dir="ltr" value="${esc(String(value))}"
      aria-label="${esc(label)}"${sa}>
    <button type="button" class="rcv-pm" aria-label="إنقاص ${esc(label)}"
      onclick="window.numStep('${jsAttr(id)}', -1)">&minus;</button>
  </span>`;
}

/* =========================================================================
   React في صحيفة «تفاصيل الواجب» وحدَها
   -------------------------------------------------------------------------
   «عايز الصفحة دي تكون مدعومة بريئاكت».

   والمشروعُ بلا إطارِ عملٍ ولا خطوةِ بناء، فلا تُفرض React عليه كلِّه من
   أجل صحيفة. فتُحمَّل عند فتح هذه الصحيفة وحدَها، مرّةً في الجلسة، من
   cdnjs بنسختين مثبّتتين (react@18.3.1 و react-dom@18.3.1) — بلا JSX ولا
   Babel، فالبناءُ بـ createElement.

   وثلاثةُ حرّاس، فلا تكون المكتبةُ شرطاً لعمل الصحيفة:
     ١· الصحيفةُ تُرسم أوّلاً بالكود القائم كما كانت — فلا تأخيرَ ولا وميض.
     ٢· فإن وصلت React تولّت رسمَ .tsd-sheet مكانَه.
     ٣· وإن تعذّر التحميل (بلا اتصال · CDN محجوب · مهلة) بقيت الصحيفةُ
        الأولى عاملةً، ولا يُعاد المحاولة في هذه الجلسة.

   وحدُّ التولّي مرسومٌ بدقّة: React تملك البنيةَ وقوائمَ السور وأزرارَ
   الاتجاه وما يُعاد رسمُه حين يصل فهرسُ المصحف. أمّا قيمُ الحقول فتبقى
   غيرَ مُتحكَّمٍ فيها (uncontrolled) عمداً، لأنّ ayahCap و tsdQtyRange و
   numStep تكتب فيها مباشرةً — وهي الحسبةُ التي استقرّت في الرقعات
   ٣٠١ و٣٠٤ و٣٠٦ و٣٠٧. فلا يُعاد بناءُ منطقِ المدى ولا الحفظِ، ولا
   تتنازع React والكودُ القائم على قيمةٍ واحدة.
   ========================================================================= */
var TSD_RX = { p: null, failed: false, root: null, host: null };

var TSD_RX_SRC = [
  "https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"
];

function tsdReactLoad() {
  if (window.React && window.ReactDOM && window.ReactDOM.createRoot) {
    return Promise.resolve(true);
  }
  if (TSD_RX.failed) return Promise.reject(new Error("سبق أن تعذّر التحميل"));
  if (TSD_RX.p) return TSD_RX.p;

  const one = function (src) {
    return new Promise(function (ok, no) {
      const s = document.createElement("script");
      s.src = src; s.async = true; s.crossOrigin = "anonymous";
      s.onload = function () { ok(true); };
      s.onerror = function () { no(new Error("تعذّر تحميل " + src)); };
      document.head.appendChild(s);
    });
  };

  TSD_RX.p = new Promise(function (res, rej) {
    /* مهلةٌ صريحة: شبكةٌ بطيئةٌ لا تُبقي الصحيفةَ معلّقةً بلا نهاية */
    const t = setTimeout(function () { rej(new Error("مهلةُ تحميل React")); }, 7000);
    one(TSD_RX_SRC[0])
      .then(function () { return one(TSD_RX_SRC[1]); })
      .then(function () {
        clearTimeout(t);
        if (window.React && window.ReactDOM && window.ReactDOM.createRoot) res(true);
        else rej(new Error("React لم تُعرَّف بعد التحميل"));
      })
      .catch(function (e) { clearTimeout(t); rej(e); });
  }).catch(function (e) {
    TSD_RX.failed = true; TSD_RX.p = null;
    console.warn("tsdReact:", e && e.message);
    throw e;
  });
  return TSD_RX.p;
}

/* مكوّنُ الصحيفة — يُبنى بعد تحميل المكتبة لأنّه يحتاج React في مداه */
function tsdReactSheet(cfg) {
  const R = window.React;
  const h = R.createElement;
  const a = cfg.a;

  return function TsdSheet() {
    /* الحالة: فهرسُ السور (قد يصل بعد الفتح) واتجاهُ هذا الواجب */
    const [surahs, setSurahs] = R.useState(
      (typeof QSURAHS !== "undefined" && QSURAHS) ? QSURAHS : []);
    const [dir, setDir] = R.useState(dirOf(a.direction));

    /* فهرسُ المصحف يصل متأخّراً أحياناً: يُشترَك في طابور انتظاره نفسِه
       فتُعاد الصحيفةُ رسماً بقوائمَ مملوءة — لا بتخمين وقت. */
    R.useEffect(function () {
      if (surahs.length) return;
      let alive = true;
      const take = function () {
        if (!alive) return;
        if (typeof QSURAHS !== "undefined" && QSURAHS && QSURAHS.length) setSurahs(QSURAHS);
      };
      try {
        if (typeof QSURAHS_WAIT !== "undefined" && QSURAHS_WAIT) QSURAHS_WAIT.push(take);
      } catch (e) { softFail("tsdReactSheet", e); }
      const ids = [300, 900, 1800].map(function (ms) { return setTimeout(take, ms); });
      return function () { alive = false; ids.forEach(clearTimeout); };
    }, [surahs.length]);

    /* بعد كلّ رسمٍ: حدودُ خانات الآيات من الكود القائم — هو صاحبُها */
    R.useEffect(function () {
      try { window.ayahCapAll(document.getElementById("modalRoot") || document); } catch (e) { softFail("tsdReactSheet", e); }
      try {
        const tAm = document.getElementById("tsd_tA");
        if ((a.edited || tsdCappedShown(a)) && Number(a.toS) > 0 && tAm && tAm.dataset &&
            tAm.dataset.manual !== "1") tAm.dataset.manual = "1";
      } catch (e) { softFail("tsdReactSheet", e); }
      try { if (typeof window.tsdQtyRange === "function") window.tsdQtyRange(); } catch (e) { softFail("tsdReactSheet", e); }
      /* وبعد كلّ رسمٍ: المنتهى لا يقف عند الابتداء */
      try { if (typeof window.tsdEndMin === "function") window.tsdEndMin(); } catch (e) { softFail("tsdReactSheet", e); }
    });

    /* وسمُ يدِ المعلّم: لا يُوسَم ما أطلقه النظامُ نفسُه — tsdQtyRange
       تكتب في سورة المنتهى وتُطلق change وهي تعلِّم __tsdSys، فيُحترم. */
    const touch = function () {
      if (window.__tsdSys) return;
      try { if (typeof window.tsdTouch === "function") window.tsdTouch(); } catch (e) { softFail("touch", e); }
    };

    /* =====================================================================
       منتقي السورة — «وفي قائمة السور خلّيها بروفيشنال»
       ---------------------------------------------------------------------
       القائمةُ المنسدلةُ أربعَ عشرةَ ومئةُ سورةٍ لا تُبحث ولا تُقرأ: من
       أراد «الأنفال» نزل إليها بعينه. فصار الظاهرُ زرّاً يفتح لوحةً فيها
       بحثٌ وقائمةٌ مصفّاةٌ تُعاد رسمُها مع كلّ حرف، ويُعلَّم فيها المختارُ.

       و<select> الأصليُّ باقٍ بمعرّفه وخياراته، مخفيّاً لا محذوفاً: منه
       يقرأ ayahCap وإليه يكتب tsdQtyRange قيمةَ سورةِ المنتهى ثمّ يُطلق
       change. فيُنصَت إليه، فيتبعه الزرُّ الظاهر — فلا يفترق ما يُرى عمّا
       يقرؤه الحفظ.
       ===================================================================== */
    const SurahPick = function (props) {
      const [open, setOpen] = R.useState(false);
      const [q, setQ] = R.useState("");
      const [cur, setCur] = R.useState(String(props.value || 1));
      const boxRef = R.useRef(null);

      /* نقرةٌ خارج اللوحة تُغلقها */
      R.useEffect(function () {
        if (!open) return;
        const away = function (e) {
          if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener("mousedown", away);
        return function () { document.removeEventListener("mousedown", away); };
      }, [open]);

      const label = function () {
        const n = Number(cur) || 0;
        /* الأرقامُ عربيةٌ كعُرف المشروع — والقيمةُ في <select> لاتينيةٌ كما
           يقرؤها الحفظ، فلا يتأثّر بها شيء. */
        const rec = surahs.find(function (x) { return Number(x.i) === n; });
        /* «عايز اسم السورة وليس ترتيب السورة — لو هي الأنفال تبان برّا»:
           الزرُّ الظاهرُ يحمل الاسمَ وحدَه. والرقمُ باقٍ داخلَ اللوحة أمام
           كلّ سورةٍ ليُبحَث به، وباقٍ في قيمة <select> كما يقرؤها الحفظ. */
        return rec ? rec.n : (surahName(n) || "—");
      };

      /* (٤٦٩ب) «ترتيبُ السور على اتجاه الطالب»: من يسير «من الناس» تُعرض له
         السورُ من الناس إلى الفاتحة، ومن يسير «من الفاتحة» من الفاتحة إلى
         الناس. ترتيبُ العرض وحدَه — القائمةُ الأصليّةُ وقيمُها كما هي. */
      const ordered = props.back ? surahs.slice().reverse() : surahs;
      const hits = function () {
        const s = String(q).trim().replace(/\s+/g, " ");
        if (!s) return ordered;
        /* بحثٌ بالاسم وبرقم السورة معاً */
        return ordered.filter(function (x) {
          return String(x.n).indexOf(s) > -1 || String(x.i) === s ||
                 String(x.i).indexOf(s) === 0;
        });
      };

      const pick = function (i) {
        const el = document.getElementById(props.id);
        setCur(String(i)); setOpen(false); setQ("");
        if (!el) return;
        el.value = String(i);
        /* حدثُ يدٍ لا حدثُ نظام: يُوسَم تعديلاً كما لو بُدّلت القائمة */
        el.dispatchEvent(new Event("change", { bubbles: true }));
      };

      const list = hits();
      return h("span", { className: "sura-pick", ref: boxRef },
        /* القائمةُ الأصليّةُ مخفيّةٌ وباقيةٌ — هي مصدرُ الحقيقة للحفظ */
        h("select", {
          id: props.id, className: "tsd-in tsd-sura sura-src",
          defaultValue: String(props.value || 1), "aria-hidden": "true", tabIndex: -1,
          onChange: function (e) {
            setCur(String(e.target.value));
            if (props.onChange) props.onChange(e);
          }
        }, surahs.length
            ? surahs.map(function (x) {
                return h("option", { key: x.i, value: x.i }, x.i + ". " + x.n);
              })
            : [h("option", { key: "one", value: Number(props.value) || 1 },
                 surahName(props.value) || "—")]),
        h("button", {
          type: "button", className: "sura-btn" + (open ? " on" : ""),
          "aria-expanded": open ? "true" : "false", "aria-label": props.label,
          onClick: function () { setOpen(!open); setQ(""); }
        }, h("span", { className: "sura-cur" }, label()),
           h("span", { className: "sura-caret" }, "▾")),
        open ? h("span", { className: "sura-pop" },
          h("input", {
            className: "sura-q", autoFocus: true, value: q,
            placeholder: "ابحث باسم السورة أو رقمها…",
            onChange: function (e) { setQ(e.target.value); },
            onKeyDown: function (e) {
              if (e.key === "Escape") setOpen(false);
              if (e.key === "Enter" && list.length) { e.preventDefault(); pick(list[0].i); }
            }
          }),
          h("span", { className: "sura-list" },
            list.length
              ? list.map(function (x) {
                  return h("button", {
                    key: x.i, type: "button",
                    className: "sura-opt" + (String(x.i) === String(cur) ? " on" : ""),
                    onClick: function () { pick(x.i); }
                  }, h("b", null, toArabicDigits(x.i)), x.n);
                })
              : h("span", { className: "sura-none" }, "لا سورةَ بهذا الاسم")),
          h("span", { className: "sura-foot" },
            toArabicDigits(list.length) + " من " + toArabicDigits(surahs.length || 114))) : null);
    };

    /* خانةُ الآية: قائمةٌ بلا خياراتٍ من React — ayahCap تملؤها بحدودها،
       وهي التي تعرف عدَّ كلّ سورةٍ وحدَّ «إلى» بعد «من». */
    const stepBox = function (o) {
      return h("span", { className: "rcv-step" },
        h("button", { type: "button", className: "rcv-pm", "aria-label": "زيادة " + o.label,
                      onClick: function () { window.numStep(o.id, 1); } }, "+"),
        h("select", {
          id: o.id, className: "tsd-in tsd-ayah-n rcv-num rcv-pick",
          "aria-label": o.label, defaultValue: String(o.value),
          "data-sura": o.sura, "data-shown": "1",
          "data-sync": o.sync || undefined,
          "data-after": o.after || undefined,
          "data-after-sura": o.afterSura || undefined,
          onChange: function () {
            touch();
            window.ayahCap(o.id);
            if (o.sync) window.ayahCap(o.sync);
            if (o.qty) window.tsdQtyRange(1);
            if (o.manual) window.tsdToManual();
          }
        }, h("option", { value: String(o.value) }, toArabicDigits(Number(o.value) || 1))),
        h("button", { type: "button", className: "rcv-pm", "aria-label": "إنقاص " + o.label,
                      onClick: function () { window.numStep(o.id, -1); } }, "−"));
    };

    const row = function (k, body, cls) {
      return h("div", { className: "tsd-row" + (cls ? " " + cls : "") },
        h("span", { className: "tsd-k" }, k),
        h("span", { className: "tsd-v" }, body));
    };

    const rows = [];

    rows.push(h("div", { className: "tsd-row", key: "kind" },
      h("span", { className: "tsd-k" }, "نوع الواجب"),
      h("span", { className: "tsd-v" }, h("b", null, a.kindName || cfg.typeName || "—"))));

    /* من */
    rows.push(h("div", {
      className: "tsd-row" + (cfg.canFrom && !cfg.locked ? " tsd-res-row" : ""), key: "from" },
      h("span", { className: "tsd-k" }, "من"),
      h("span", { className: "tsd-v" }, cfg.canFrom && !cfg.locked
        ? h("span", { className: "tsd-pair tsd-pair-w" },
            h(SurahPick, {
              id: "tsd_fS", value: a.fromS || 1, label: "سورة الابتداء",
              back: dirOf(a.direction) === "backward",
              onChange: function () {
                touch();
                window.ayahCap("tsd_fA", "tsd_fS");
                window.ayahCap("tsd_tA");
                window.tsdQtyRange(1);
                /* وإن سكت الحاسبُ (مدًى يدويّ) يبقى الحدُّ مضموناً */
                try { window.tsdEndMin(); } catch (e2) { softFail("onChange", e2); }
              }
            }),
            stepBox({ id: "tsd_fA", label: "من آية", value: ayahShow(a.fromS, cfg.fA0),
                      sura: "tsd_fS", sync: "tsd_tA", qty: true }))
        : ((a.fromS ? surahName(a.fromS) : "—") +
           (a.fromA ? " · الآية " + toArabicDigits(ayahShow(a.fromS, cfg.fA0)) : "")))));

    /* إلى */
    rows.push(h("div", {
      className: "tsd-row" + (cfg.canEnd && !cfg.locked ? " tsd-res-row" : ""), key: "to" },
      h("span", { className: "tsd-k" }, "إلى"),
      h("span", { className: "tsd-v" }, cfg.canEnd && !cfg.locked
        ? h("span", { className: "tsd-pair tsd-pair-w" },
            h(SurahPick, {
              id: "tsd_tS", value: a.toS || a.fromS || 1, label: "سورة المنتهى",
              back: dirOf(a.direction) === "backward",
              onChange: function () {
                touch();
                window.ayahCap("tsd_tA", "tsd_tS");
                window.tsdToManual();
              }
            }),
            stepBox({ id: "tsd_tA", label: "إلى آية",
                      value: ayahShow(a.toS || a.fromS, a.toA || 1),
                      sura: "tsd_tS", after: "tsd_fA", afterSura: "tsd_fS", manual: true }))
        : ((a.toS ? surahName(a.toS) : (a.fromS ? surahName(a.fromS) : "—")) +
           (a.toA ? " · الآية " + toArabicDigits(ayahShow(a.toS || a.fromS, a.toA)) : "")))));

    /* اتجاهُ المراجعة — وهنا تظهر فائدةُ الحالة: الزرُّ يُعلَم من dir لا
       بإضافة صنفٍ بيدٍ على عنصرٍ في الصفحة. */
    if (cfg.revDirRow) {
      const dirBtn = function (val, head, tail, on) {
        return h("button", {
          type: "button", className: "tsd-dirb" + (on ? " on" : ""),
          onClick: function (e) {
            window.tsdDirSet(e.currentTarget, val);
            const inp = document.getElementById("tsd_dir");
            setDir(inp && inp.value ? dirOf(inp.value) : dir);
          }
        }, head, h("small", null, tail));
      };
      rows.push(h("div", { className: "tsd-row", key: "dir" },
        h("span", { className: "tsd-k" }, "اتجاه المراجعة"),
        h("span", { className: "tsd-v" },
          h("span", { className: "tsd-dirseg", id: "tsd_dirseg" },
            dirBtn("من الفاتحة", "من الفاتحة", "إلى الناس", dir !== "backward"),
            dirBtn("من الناس", "من الناس", "إلى الفاتحة", dir === "backward")))));
    } else if (cfg.isRev) {
      rows.push(h("div", { className: "tsd-row", key: "dirv" },
        h("span", { className: "tsd-k" }, "اتجاه المراجعة"),
        h("span", { className: "tsd-v" },
          dir === "backward" ? "من الناس إلى الفاتحة" : "من الفاتحة إلى الناس")));
    }

    /* الحقولُ المخفيّةُ باقيةٌ كما هي: منها يقرأ حاسبُ المدى والحافظ */
    if (!cfg.locked && cfg.canEdit) {
      rows.push(h("span", { className: "tsd-state", hidden: true, key: "state" },
        h("input", { type: "hidden", id: "tsd_qty", defaultValue: String(Number(a.qty) || 0) }),
        h("input", { type: "hidden", id: "tsd_unit", defaultValue: a.unit || "وجه" }),
        h("input", { type: "hidden", id: "tsd_dir", value: dir, readOnly: true })));
    }

    if (a.note) {
      rows.push(h("div", { className: "tsd-row", key: "note" },
        h("span", { className: "tsd-k" }, "ملاحظة"),
        h("span", { className: "tsd-v" }, a.note)));
    }

    return h("div", { className: "tsd-sheet", "data-dir": dir }, rows);
  };
}

/* تولّي الصحيفة بعد رسمها بالكود القائم — بلا وميضٍ ولا انتظار */
function tsdReactTake(a, cfg) {
  tsdReactLoad().then(function () {
    const host = document.getElementById("tsdRxHost");
    if (!host) return;                      /* أُغلقت النافذةُ قبل الوصول */
    /* القيمُ الحاضرةُ على الشاشة تُؤخذ كما هي: من بدّل شيئاً أثناء
       التحميل لا يُمحى تبديلُه عند التولّي. */
    const g = function (id) { const e = document.getElementById(id); return e ? e.value : ""; };
    const live = Object.assign({}, a, {
      fromS: Number(g("tsd_fS")) || a.fromS,
      toS:   Number(g("tsd_tS")) || a.toS,
      direction: g("tsd_dir") || a.direction
    });
    const fAv = Number(g("tsd_fA")) || 0;
    const tAv = Number(g("tsd_tA")) || 0;
    const cfg2 = Object.assign({}, cfg, { a: live });
    if (fAv) cfg2.fA0 = ayahStore(live.fromS, fAv);
    if (tAv) live.toA = ayahStore(live.toS, tAv);

    const old = host.querySelector(".tsd-sheet");
    const touched = !!(old && old.dataset && old.dataset.touched === "1");
    host.innerHTML = "";
    const root = window.ReactDOM.createRoot(host);
    TSD_RX.root = root; TSD_RX.host = host;
    root.render(window.React.createElement(tsdReactSheet(cfg2)));
    /* وسمُ يدِ المعلّم لا يضيع بالتولّي */
    if (touched) setTimeout(function () {
      const s = document.querySelector(".tsd-sheet");
      if (s && s.dataset) s.dataset.touched = "1";
    }, 0);
    try { host.dataset.rx = "1"; } catch (e) { softFail("tsdReactTake", e); }
  }).catch(function () { /* الصحيفةُ الأولى قائمةٌ وعاملة — لا شيء يُفعل */ });
}

window.tstuDuty = function (id) {
  /* العرضُ من مصدر القائمة نفسِه — والكتابةُ في tstuDutySave على السجلّ */
  const a = tstuAsgShown(id);
  if (!a) { showToast("الواجب غير موجود", "warn"); return; }
  /* (٧٤٤) الواجبُ المعروضُ يُحفظ ليقرأ منه حاسبُ المدى حدَّ الحفظ */
  window.__tsdA = a;
  reciteLoadSurahs();
  TSPL.id = String(id); TSPL.rows = 1;
  const t = hwType(String(a.kind || "").replace("_makeup", ""));
  /* صلاحيةُ المقدار باقيةٌ ولم تُحذف: خانتُه رُفعت من هذه الصحيفة، وهي
     ما تزال تحرس كتابةَ المقدار في tstuDutySave و tstuQtySave وتعديلَه
     في بطاقة الطالب والخطة. */
  const canQty   = teacherCan("planQty");
  /* وتقسيمُ الجلسات تقييمٌ كذلك: يُمنع على واجبٍ لم يأتِ يومُه.
     والصلاحيةُ باقيةٌ تُحسب ولم تُلغَ: صندوقُ التقسيم رُفع من هذه الصحيفة
     («شيل دول»)، وهي ما تزال تحرس tsplSave و asgPart ونافذةَ الجلسات. */
  const canSplit = teacherCan("splitDuty") &&
    !(asgNotYet(a)) &&
    (asgSplittable(a));
  /* =======================================================================
     الواجبُ القديمُ لا يُعرض مبتدَؤه بالبسملة
     -----------------------------------------------------------------------
     skipBasmala تحرس توليدَ الواجب، والواجباتُ المنشأةُ قبلها محفوظةٌ من
     «الفاتحة ١». فيُتجاوَز هنا عند العرض: الحقلُ والمعاينةُ ونصُّ الآية
     كلُّها من ﴿ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِینَ﴾. ولا يُكتب شيءٌ إلّا إن
     حفظ المستخدمُ التعديل بنفسه — فيستقرّ الموضعُ في سجلّه حينئذ.
     ======================================================================= */
  const fA0 = skipBasmala(a.fromS, a.fromA);

  /* =======================================================================
     تعديلُ الواجب من نافذته
     -----------------------------------------------------------------------
     «في تفاصيل الواجب عايز أعرف أعدّل على الواجب».
     كانت النافذةُ عرضاً محضاً إلا المقدار: نوعُ الواجب ومداه يُقرآن ولا
     يُمسّان، فمن أخطأ في مدى واجبٍ لم يملك إلّا حذفَه وإعادةَ إنشائه.

     صارت الحقولُ قابلةً للتحرير، كلُّ حقلٍ بصلاحيته القائمة لا بصلاحيةٍ
     جديدة: الابتداءُ بـ planStart، والانتهاءُ بـ planEnd، والمقدارُ
     والوحدةُ بـ planQty. ومن لا يملك صلاحيةً يرى حقلَها كما كان: نصّاً
     لا يُحرَّر.

     والواجبُ المعتمَدُ لا يُحرَّر ألبتّة — تعديلُ ما سُمّع يُفسد السجلّ
     الذي بُني عليه تقدّمُ الخطة.

     وزرُّ «حفظ المقدار» لم يُحذف: صار «حفظ التعديلات» يحفظ المدى والمقدار
     معاً، ودالّتُه tstuQtySave باقيةٌ كما هي لمن ينادها.
     ======================================================================= */
  const canEnd  = teacherCan("planEnd");
  const canFrom = teacherCan("planStart");
  /* (٦٨٤) واجبُ يومٍ مضى يُعرض للمعلّم بلا «تم التسميع» ولا «حفظ التعديلات» */
  const locked  = a.status === "done" || teacherPastRO(a.date);
  /* «عايز شيل خانة المقدار من تفاصيل الواجب»: صفُّ المقدار رُفع من
     الصحيفة، فلم يبقَ فيها ما تحفظه صلاحيةُ planQty — فلا تُظهِر زرَّ
     «حفظ التعديلات» وحدَها. والمقدارُ نفسُه لم يُحذف من الواجب: قيمتُه
     باقيةٌ في السجلّ، وتُقرأ في سطر البطاقة («... · ١ وجه») وفي تقسيم
     الجلسات. وحافظُ المقدار tstuQtySave باقٍ كما هو لمن ينادها. */
  const canEdit = !locked && (canFrom || canEnd);
  /* =======================================================================
     اتجاهُ المراجعة — حقلٌ ظاهرٌ في واجب المراجعة وحدَه
     -----------------------------------------------------------------------
     «أريد أن يستطيع المعلّمُ أو الإدارةُ تحديدَ اتجاه المراجعة عند إنشاء
     واجب مراجعةٍ جديدٍ أو تعديله … يظهر عند اختيار نوع الواجب (مراجعة)،
     دون فرضِ هذا الحقل على أنواع الواجبات الأخرى التي لا تحتاج إليه».

     ولا يناقض هذا رفعَ صفّ الاتجاه من صحيفة الحفظ («شيل الاتجاه الذي في
     تفاصيل الواجب»): الصفُّ يظهر لركن المراجعة والتلاوة وحدَهما، وصحيفةُ
     الحفظ تبقى كما طُلبت.

     والآلةُ قائمةٌ لم تُنشأ من جديد: الحقلُ المخفيُّ tsd_dir وزرُّه
     tsdDirSet وحاسبُ المدى tsdQtyRange كلُّها باقيةٌ — وإنّما رُدَّ
     ظهورُها هنا. فتبديلُ الاتجاه يُعيد حسابَ «إلى» في الحال من بيانات
     المصحف (rangeEnd) بموضع الابتداء والمقدار والاتجاه، ويُحفظ في سجلّ
     هذا الواجب عند «حفظ التعديلات». ولا تُمسُّ خطةُ الطالب ولا اتجاهُها
     ولا اتجاهُ حفظه.
     ======================================================================= */
  const kBase = String(a.kind || "").replace("_makeup", "");
  const isRev = kBase === "rev" || kBase === "tilawah";
  const revDirRow = isRev && canEdit;
  const aDir = dirOf(a.direction);
  /* الاسمُ وحدَه في الخيارات كذلك — فالصحيفةُ الساقطةُ (بلا React) تقول
     ما تقوله صحيفةُ React سواءً بسواء. والقيمةُ رقمُ السورة كما كانت. */
  /* (٤٦٩ب) السورُ على اتجاه الطالب: «من الناس» تبدأ بالناس */
  const sOpts = (sel) => (typeof QSURAHS !== "undefined" && QSURAHS)
    ? (dirOf(a.direction) === "backward" ? QSURAHS.slice().reverse() : QSURAHS)
        .map(x => `<option value="${x.i}"${Number(sel) === x.i ? " selected" : ""}>${
        esc(x.n)}</option>`).join("")
    : `<option value="${Number(sel) || 1}" selected>${esc(surahName(sel) || "—")}</option>`;
  const unitOpts = (sel) => (typeof HW_UNITS !== "undefined" ? HW_UNITS : [{ k: "وجه", h: "وجه" }])
    .map(u => `<option value="${esc(u.k)}"${String(sel || "وجه") === u.k ? " selected" : ""}>${
      esc(u.h)}</option>`).join("");

  /* =======================================================================
     «شيل الثلاثةَ أزرار (تم التسميع · لم يسمّع · إعادة التسميع)، وحطّ زرَّ
     تم التسميع بجانب زرّ حفظ التعديلات».

     رُفع صفُّ «نتيجة التسميع» من جسم الصحيفة، وصار الاعتمادُ زرّاً واحداً
     في ذيل النافذة بجانب «حفظ التعديلات» — وهو يفتح تقييمَ الأداء كما كان.

     ولم تُحذف دالّة: tstuDutyResult و tstuDutyUndo باقيتان كما هما، وبهما
     كان يُسجَّل «لم يتم» و«يُعاد» ويُنقض المعتمَد. فمن أراد إعادةَ الصفّ
     ردَّ نداءَه إلى جسم الصحيفة.
     ======================================================================= */
  /* وواجبُ يومٍ لم يأتِ بعدُ: يُطَّلع عليه ولا يُقيَّم — فلا زرَّ اعتمادٍ
     له في الذيل، ويُقال في جسم الصحيفة لِمَ غاب. والتفاصيلُ والمدى
     والمصحفُ مفتوحةٌ كما هي. */
  const notYet = asgNotYet(a);
  const canRecite = !locked && !notYet && teacherCan("recite");

  openModal("تفاصيل الواجب", esc(a.kindName || t.h || ""),
    `${locked ? `<div class="tsd-lock">${ic("check", 14)} واجبٌ معتمَدٌ — تفاصيلُه للعرض لا للتعديل</div>` : ""}
    ${!locked && notYet ? `<div class="tsd-lock tsd-soon">${ic("clock", 14)} واجبُ ${
      esc(dayNameOf(a.date) || "")} ${esc(hijriOf(a.date) || toArabicDigits(a.date))
      } — يُطَّلع عليه، ويُقيَّم في يومه</div>` : ""}
    <div id="tsdRxHost"><div class="tsd-sheet" data-dir="${esc(dirOf(a.direction))}">
      <div class="tsd-row">
        <span class="tsd-k">نوع الواجب</span>
        <span class="tsd-v"><b>${esc(a.kindName || t.h || "—")}</b></span>
      </div>

      <div class="tsd-row${canFrom && !locked ? " tsd-res-row" : ""}">
        <span class="tsd-k">من</span>
        <span class="tsd-v">${canFrom && !locked
          ? `<span class="tsd-pair tsd-pair-w">
               <select id="tsd_fS" class="tsd-in tsd-sura"
                 onchange="window.ayahCap('tsd_fA','tsd_fS');window.ayahCap('tsd_tA');window.tsdQtyRange(1);window.tsdEndMin()"
                 >${sOpts(a.fromS || 1)}</select>
               ${numStepBox("tsd_fA", "tsd-ayah-n", ayahShow(a.fromS, fA0), "من آية", 1,
                   "tsd_fS", true, "tsd_tA", "", "", true)}
             </span>`
          : `${a.fromS ? esc(surahName(a.fromS)) : "—"}${
              a.fromA ? " · الآية " + toArabicDigits(ayahShow(a.fromS, fA0)) : ""}`}</span>
      </div>

      <div class="tsd-row${canEnd && !locked ? " tsd-res-row" : ""}">
        <span class="tsd-k">إلى</span>
        <span class="tsd-v">${canEnd && !locked
          ? `<span class="tsd-pair tsd-pair-w">
               <select id="tsd_tS" class="tsd-in tsd-sura"
                 onchange="window.ayahCap('tsd_tA','tsd_tS');window.tsdToManual()"
                 >${sOpts(a.toS || a.fromS || 1)}</select>
               ${numStepBox("tsd_tA", "tsd-ayah-n",
                   ayahShow(a.toS || a.fromS, a.toA || 1), "إلى آية", 1, "tsd_tS", true,
                   "", "tsd_fA", "tsd_fS", false, true)}
             </span>`
          : `${a.toS ? esc(surahName(a.toS)) : (a.fromS ? esc(surahName(a.fromS)) : "—")}${
              a.toA ? " · الآية " + toArabicDigits(ayahShow(a.toS || a.fromS, a.toA)) : ""}`}</span>
      </div>

      ${revDirRow ? `<div class="tsd-row">
        <span class="tsd-k">اتجاه المراجعة</span>
        <span class="tsd-v"><span class="tsd-dirseg" id="tsd_dirseg">
          <button type="button" class="tsd-dirb${aDir !== "backward" ? " on" : ""}"
            onclick="window.tsdDirSet(this,'من الفاتحة')">من الفاتحة
            <small>إلى الناس</small></button>
          <button type="button" class="tsd-dirb${aDir === "backward" ? " on" : ""}"
            onclick="window.tsdDirSet(this,'من الناس')">من الناس
            <small>إلى الفاتحة</small></button>
        </span></span>
      </div>` : isRev ? `<div class="tsd-row">
        <span class="tsd-k">اتجاه المراجعة</span>
        <span class="tsd-v">${aDir === "backward"
          ? "من الناس إلى الفاتحة" : "من الفاتحة إلى الناس"}</span>
      </div>` : ""}

      <!-- ===================================================================
           «شيل المقدار من عند المعلّم» ثمّ «شيل الاتجاه الي في تفاصيل الواجب»
           -------------------------------------------------------------------
           صفُّ المقدار وصفُّ الاتجاه رُفعا كلاهما من صحيفة الواجب: فليس في
           الصحيفة إلّا نوعُ الواجب ومداه — «من» و«إلى» — وما يتبعهما.

           ولم يُحذف واحدٌ منهما من النظام: المقدارُ والاتجاهُ باقيان في سجلّ
           الواجب يُقرآن ويُحسب بهما المدى؛ والمقدارُ يُعدَّل من بطاقة الطالب
           وخطّته ومن نافذة الواجب اليدويّ، والاتجاهُ من الخطة وأزرارِها
           («من الفاتحة / من الناس»)، و tsdDirSet و tstuQtySave باقيتان لمن
           ينادهما.

           وتبقى قيمُهما في حقولٍ مخفيّةٍ في الصحيفة (tsd_qty و tsd_unit و
           tsd_dir) لأنّ حاسبَ المدى يقرأ منها: «إلى» تُحسب من المقدار
           والاتجاه وموضع الابتداء. فلو رُفعت لحُسب المدى تصاعدياً دائماً
           وبمقدارٍ مجهول — فينكسر مدى الواجب التنازليّ عند تحريك «من».
           =================================================================== -->
      ${!locked && canEdit ? `<span class="tsd-state" hidden>
        <input type="hidden" id="tsd_qty" value="${esc(String(Number(a.qty) || 0))}">
        <input type="hidden" id="tsd_unit" value="${esc(a.unit || "وجه")}">
        <input type="hidden" id="tsd_dir" value="${esc(dirOf(a.direction))}">
      </span>` : ""}

      ${a.note ? `<div class="tsd-row">
        <span class="tsd-k">ملاحظة</span>
        <span class="tsd-v">${esc(a.note)}</span></div>` : ""}
    </div></div>

    ${a.fromS ? `<button type="button" class="tsd-ayah"
      onclick="window.tstuMushaf('${jsAttr(a.id)}')">
      <span class="tsd-ayah-h" data-s="${esc(String(a.fromS))}"
        data-a="${esc(String(ayahShow(a.fromS, fA0)))}">${
        esc(surahName(a.fromS))} – الآية ${
        toArabicDigits(ayahShow(a.fromS, fA0))}</span>
      <span class="tsd-ayah-t" id="tsdAyah">…</span>
      <span class="tsd-ayah-go">${ic("book", 15)} افتح في المصحف</span>
    </button>` : ""}

    <!-- ===================================================================
         «شيل دول» — صندوقُ تقسيم الجلسات رُفع من صحيفة الواجب
         -------------------------------------------------------------------
         رُفع ما كان هنا: سطرُ (المقدار الأصليّ · سُمّع · الباقي)، وخانةُ
         «التقييم النهائي»، وصفوفُ (من آية · إلى آية · المقدار)، وزرُّ
         «+ تقسيم» — ومعها زرُّ «حفظ الجلسات» من ذيل النافذة، إذ لم يبقَ
         له ما يحفظه هنا.

         ولم يُحذف شيءٌ من النظام:
           · tsplBox و tsplRow و tsplAdd و tsplSave باقياتٌ كما هنّ لمن
             ينادهنّ، وصلاحيةُ splitDuty تُحسب وتحرسهنّ.
           · وتسجيلُ الجلسات الجزئيّة موضعُه نافذتُه المبنيّةُ أصلاً:
             زرُّ الجلسة على بطاقة الواجب (window.asgPart) — وفيها
             المطلوبُ وما سُمّع والباقي وسجلُّ الجلسات وحذفُ جلسة.
           · والجلساتُ المسجَّلةُ قبلُ لم تُمسّ: عددُها يظهر على بطاقة
             الواجب («N جلسة»)، وتفصيلُها في تلك النافذة.
         =================================================================== -->`,
    /* زرُّ الاعتماد في الذيل بجانب «حفظ التعديلات» باسم «تم التسميع» —
       وهو يفتح تقييمَ الأداء (recvOpen) عبر tstuDutyResult كما كان. */
    `${canRecite ? `<button class="btn btn-primary" onclick="window.tstuDutyResult('${
          jsAttr(a.id)}','done')">${ic("check", 16)} تم التسميع</button>` : ""}
     ${canEdit ? `<button class="btn btn-soft" onclick="window.tstuDutySave('${jsAttr(a.id)}')">${
          ic("check", 15)} حفظ التعديلات</button>` : ""}
     <button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);

  /* يدُ المعلّم تُوسَم على الصحيفة: حدثا change وinput لا يصدران إلا عن
     تفاعلٍ بشريّ — فما كتبه النظامُ في القيم لا يُوسَم. ومنه يُعرف ما
     يُحفظ عند «تم التسميع». */
  (function () {
    const sh = document.querySelector(".tsd-sheet");
    if (!sh || !sh.addEventListener) return;
    const mark = function (e) {
      if (window.__tsdSys) return;          /* حدثٌ أطلقه النظامُ لا يدٌ */
      const t = e && e.target;
      if (t && t.id && String(t.id).indexOf("tsd_") === 0 &&
          typeof window.tsdTouch === "function") window.tsdTouch();
    };
    sh.addEventListener("change", mark);
    sh.addEventListener("input", mark);
  })();

  /* =======================================================================
     قائمتا السور تُملآن حين يصل فهرسُ المصحف
     -----------------------------------------------------------------------
     «عندما أفتح تفاصيل الواجب بعضَ الأحيان يظهر لي هذا الشكل»: قائمتا
     «من» و«إلى» فارغتان وفيهما شرطةٌ، والترويسةُ تقول «– الآية ٩٧» بلا
     اسم سورة.

     والسببُ سباقٌ لا عطبٌ في البيانات: sOpts تبني الخياراتِ من QSURAHS،
     فإن فُتحت النافذةُ قبل أن يصل فهرسُ المصحف رجعت إلى خيارٍ واحدٍ نصُّه
     «—». وحين يصل الفهرسُ بعدها يُنادى mount() — وهو يُعيد رسمَ الصفحة لا
     النافذةَ المفتوحة، فتبقى الشرطةُ أمام عينك. ورقمُ السورة لم يضع: هو
     في value الخيار، ولذلك ظهرت الآيةُ صحيحةً ونصُّها كذلك.

     فتُملأ القائمتان في موضعهما حين يصل الفهرس — من طابور انتظاره نفسِه
     (QSURAHS_WAIT) لا بتخمين وقت. ويُصحَّح معها اسمُ السورة في الترويسة.
     ولا تُمسّ قيمةٌ مختارة: تُعاد كما هي بعد الملء.
     ======================================================================= */
  const tsdFill = function () {
    const box = document.getElementById("modalRoot");
    if (!box) return;
    if (typeof QSURAHS !== "undefined" && QSURAHS && QSURAHS.length) {
      Array.prototype.forEach.call(box.querySelectorAll("select.tsd-sura"), function (sel) {
        if (sel.options.length > 1) return;         /* مملوءةٌ أصلاً */
        const cur = Number(sel.value) || 1;
        sel.innerHTML = QSURAHS.map(function (x) {
          return '<option value="' + x.i + '"' + (cur === x.i ? ' selected' : '') +
                 '>' + x.i + '. ' + esc(x.n) + '</option>';
        }).join("");
        sel.value = String(cur);
      });
      const h = box.querySelector(".tsd-ayah-h");
      if (h && h.dataset && h.dataset.s && /^\s*–/.test(h.textContent)) {
        const nm = surahName(Number(h.dataset.s));
        if (nm) h.textContent = nm + " – الآية " +
          toArabicDigits(Number(h.dataset.a) || 1);
      }
    }
    try { window.ayahCapAll(box); } catch (e) { softFail("tsdFill", e); }
    /* «لمّا أضيف وجهاً بدايةً من الآية واحد تلقائياً النظامُ يعمل إلى
       الآية ١١ — يعدّ الوجهَ ده إلى الآية كام ويحدّد هو»: فالمدى يُحسب
       عند الفتح أيضاً، لا عند تبديل المقدار وحدَه. والمقدارُ هو الأصلُ
       والمدى مُشتقٌّ منه — فما يُعرض هو ما يقوله جدولُ المصحف للمقدار
       المحفوظ، لا رقمٌ قديمٌ بقي في السجلّ. ولا كتابةَ حتى تضغط الحفظ. */
    /* -------------------------------------------------------------------
       «مشكلةُ عدم حفظ التعديل الخاصّ بالواجب»
       ومدىً عدّله المعلّمُ بيده وحفظه لا يُعاد حسابُه عند الفتح. فالحسبةُ
       أعلاه للمدى الذي يقوله المقدار، وهي حقٌّ لواجبٍ لم يُمسَّ. أمّا ما
       وسمه الحافظُ بـ edited فقرارُ معلّمٍ: كان يُكتب في السجلّ صحيحاً،
       ثمّ تُعيد هذه الحسبةُ رسمَ «إلى» من المقدار عند كلّ فتحٍ — فيرى
       المعلّمُ رقمَ النظام مكانَ رقمِه فيقول «تعديلي لم يُحفظ»، وهو محفوظ.
       فيُوسَم الحقلُ يدويّاً فتسكت الحسبةُ غيرُ المُلزَمة (tsdQtyRange بلا
       force)، ويبقى تبديلُ «من» أو الاتجاه يُعيد الحساب كما كان — فهما
       يُنادانها مُلزَمةً. ولا حقلَ يُحذف ولا حسبةٌ تُلغى.
       ------------------------------------------------------------------- */
    try {
      const tAm = document.getElementById("tsd_tA");
      if ((a.edited || tsdCappedShown(a)) && Number(a.toS) > 0 && tAm && tAm.dataset &&
          tAm.dataset.manual !== "1") tAm.dataset.manual = "1";
    } catch (e) { softFail("tsdFill", e); }
    try { if (typeof window.tsdQtyRange === "function") window.tsdQtyRange(); } catch (e) { softFail("tsdFill", e); }
    /* وعند الفتح كذلك: مدًى قديمٌ محفوظٌ «من ٧٥ إلى ٧٥» يُصحَّح للعرض */
    try { if (typeof window.tsdEndMin === "function") window.tsdEndMin(); } catch (e) { softFail("tsdFill", e); }
  };
  tsdFill();
  if ((typeof QSURAHS === "undefined" || !QSURAHS) &&
      typeof QSURAHS_WAIT !== "undefined" && QSURAHS_WAIT) {
    QSURAHS_WAIT.push(tsdFill);
  }

  /* ثمّ تتولّى React رسمَ الصحيفة إن وصلت مكتبتُها — وإن تعذّرت بقيت هذه
     عاملةً كما هي. وشرطُ التولّي أن تكون الحقولُ قابلةً للتحرير: الصحيفةُ
     المقفلةُ عرضٌ محضٌ لا حالةَ فيه تتغيّر. */
  if (canEdit) {
    try {
      tsdReactTake(a, { canFrom: canFrom, canEnd: canEnd, locked: locked,
                        canEdit: canEdit, isRev: isRev, revDirRow: revDirRow,
                        fA0: fA0, typeName: t.h || "" });
    } catch (e) { console.warn("tsdReactTake:", e); }
  }
  /* وحارسٌ زمنيٌّ معه: فهرسٌ وصل قبل فتح النافذة لا طابورَ له */
  [300, 900, 1800].forEach(function (ms) { setTimeout(tsdFill, ms); });

  /* نصُّ الآية الأولى: يُجلب من محرّك المصحف ثمّ يُوضع في موضعه */
  if (a.fromS && typeof window.Quran !== "undefined" && window.Quran.range) {
    window.Quran.range(Number(a.fromS), Number(fA0),
                       Number(a.fromS), Number(fA0))
      .then(rows => {
        const el = document.getElementById("tsdAyah");
        if (el && rows && rows[0] && rows[0].w) el.textContent = rows[0].w.join(" ");
      }).catch(() => {});
  }
};

/* =========================================================================
   المصحفُ من الواجب — وألوانُ الأخطاء بحسب نوع الواجب
   -------------------------------------------------------------------------
   «عند الضغط على الآية ينتقل التطبيق مباشرة إلى الصفحة التي توجد فيها»،
   و«تتحكم الإدارة بألوان الأخطاء حسب نوع الواجب». اللونُ من ضبط الإدارة
   في «لون الخطأ في المصحف» لكلّ ركن (pillarRule) — فإن لم تحدّده الإدارةُ
   بقي لونُ نوع الخطأ كما هو.
   ========================================================================= */
const MUSD = { asgId: "", kind: "", name: "" };

function musDutyColor(kindOrName) {
  const k = String(kindOrName || "");
  if (!k) return "";
  /* (٤٧١) السردُ ليس من أركان الخطة الافتراضية، فكان pillarRule لا يجده
     فيُرسم خطؤه بلون نوع الخطأ — والإدارةُ ضبطت له «لون الخطأ في المصحف»
     في شاشة برنامج السرد. فيُقرأ من هناك، وبافتراضيّها نفسِه. */
  if (k === "sard" || k === SARD_KIND) {
    try {
      const v = (sysPrgCfg(SARD_ID).pillars || {}).sard || {};
      return v.colorOn === false ? "" : String(v.color || "#7c3aed");
    } catch (e) { return ""; }
  }
  let c = "";
  try {
    const t = hwType(k);
    const nm = (t && t.k === k) ? (t.h || "") : k;
    {
      const r = pillarRule(nm) || pillarRule(k);
      c = (r && r.color) || "";
    }
  } catch (e) { c = ""; }
  return c;
}

/* نوعُ الواجب لكلّ علامةٍ محفوظة — ليُلوَّن بلونه */
function studentMarkDuty(st) {
  const out = {};
  if (!st) return out;
  dbArr("mushafMarks").forEach(r => {
    if (!r || String(r.studentId) !== String(st.id)) return;
    if (r.asgKind) out[r.key] = String(r.asgKind);
  });
  return out;
}

window.tstuMushaf = function (id) {
  const a = tstuAsgById(id);
  if (!a) return;
  MUSD.asgId = String(a.id);
  MUSD.kind  = String(a.kind || "").replace("_makeup", "");
  MUSD.name  = String(a.kindName || "");
  try { closeModal(); } catch (e) { softFail("tstuMushaf", e); }
  if (typeof window.reciteOpenMushaf === "function") {
    window.reciteOpenMushaf(a.studentId, a.fromS, a.fromA || 1);
  }
};

/* =========================================================================
   عناصرُ تقييم التسميع وعناصرُ تقرير المعلم — تضبطهما الإدارة
   -------------------------------------------------------------------------
   «يجب أن تكون الإدارة قادرة على تغيير عناصر التقييم التي تظهر للمعلمين»،
   و«يجب أن تكون عناصر التقرير قابلة للتحكم من الإدارة». القائمتان في
   وثيقتَي إعداداتٍ مستقلّتَين (teacherEval · teacherReport) فلا تمسّان
   سائرَ الإعدادات، والافتراضيُّ ما ضربته الوثيقةُ مثالاً.
   ========================================================================= */
const EVAL_DEFAULTS = [
  { k: "taraddud", h: "عدد الترددات", on: true },
  { k: "lahn",     h: "اللحون",       on: true },
  { k: "khata",    h: "عدد الأخطاء",  on: true },
  { k: "tanbih",   h: "التنبيهات",    on: true }
];

function evalItems() {
  const saved = (DB.settings || {}).evalItems;
  const list = Array.isArray(saved) && saved.length ? saved : EVAL_DEFAULTS;
  return list.map(x => ({ k: String((x && x.k) || ""), h: String((x && x.h) || ""),
                          on: !x || x.on !== false })).filter(x => x.k);
}
function evalItemsOn() { return evalItems().filter(x => x.on); }

/* =========================================================================
   تقييمُ الإدارة للمعلّم
   -------------------------------------------------------------------------
   البند ٢٨: «إذا كان لدى الإدارة نظام لتقييم المعلمين، يظهر للمعلم التقييم
   الذي تسمح الإدارة بعرضه». وكانت الصلاحيةُ viewRating قائمةً في المشروع
   ولا نظامَ وراءها: لا شاشةَ إدخالٍ ولا سجلّ، فلا شيءَ يُعرض.

   القرارات — سُئل عنها فقيل «اعملهم كلّهم»، فهذه هي ومكتوبةٌ ليُراجَعها:
     • المقيِّم: المالك والمدير والمشرف. والمعلّمُ لا يقيّم نفسَه.
     • العناصر: الانضباط · الأداء · متابعة الطلاب · التعامل، كلٌّ من عشرة،
       وللإدارة أن تُظهر وتُخفي وتُسمّي وتزيد كما في عناصر تقييم التسميع.
     • الدورة: شهريّة — سجلٌّ واحدٌ لكلّ معلّمٍ في كلّ شهر، ويحمل termId
       فيُفرز بالفترة أيضاً.

   والتخزينُ في مجموعة reviews القائمة بوسم kind — فلا مجموعةَ جديدة ولا
   مساسَ بقواعد Firestore. وreviewPlans تتخطّى الموسومَ بهذا الوسم فلا
   يختلط تقييمُ المعلّمين بخطط المراجعة.
   ========================================================================= */
const RATE_DEFAULTS = [
  { k: "intizam", h: "الانضباط",       on: true },
  { k: "adaa",    h: "الأداء",          on: true },
  { k: "mutabaa", h: "متابعة الطلاب",  on: true },
  { k: "taamul",  h: "التعامل",         on: true }
];

function ratingItems() {
  const saved = (DB.settings || {}).ratingItems;
  const list = Array.isArray(saved) && saved.length ? saved : RATE_DEFAULTS;
  return list.map(x => ({ k: String((x && x.k) || ""), h: String((x && x.h) || ""),
                          on: !x || x.on !== false })).filter(x => x.k);
}
function ratingItemsOn() { return ratingItems().filter(x => x.on); }

/* من يملك التقييم: المالك والمدير والمشرف */
/* ومديرُ المسجد ومديرُ المجمّع يقيّمان معلّمي منشأتهما (٤٣٢): كانا يُردّان
   بـ«التقييم من صلاحية الإدارة» وهما إدارتُها، والمشرفُ دونهما يقيّم.
   والتقييمُ سجلٌّ في reviews يحصره نطاقُهما على الخادم كسائر الكتابة. */
function canRateTeacher() {
  const r = meUser().role || "";
  return r === "owner" || r === "admin" || r === "supervisor" ||
         r === "mosqueManager" || r === "complexManager";
}

/* شهرُ الدورة الحاليّة */
function ratePeriod(d) {
  const s = String(d || todayISO());
  return s.slice(0, 7);
}
function rateId(tid, per) {
  return "rate-" + String(tid || "") + "-" + String(per || ratePeriod());
}

/* تقييماتُ معلّمٍ مرتَّبةً من الأحدث */
function teacherRatings(tid) {
  return (cur("reviews") || [])
    .filter(r => r && r.kind === "teacherRating" &&
                 String(r.teacherId || "") === String(tid || ""))
    .sort((a, b) => String(b.period || "").localeCompare(String(a.period || "")));
}
function rateOf(tid, per) {
  const p = String(per || ratePeriod());
  return teacherRatings(tid).find(r => String(r.period || "") === p) || null;
}

/* معدّلُ التقييم من عشرة — متوسّطُ العناصر المعروضة */
function rateAvg(rec) {
  const items = ratingItemsOn();
  if (!rec || !items.length) return null;
  let n = 0, sum = 0;
  items.forEach(x => {
    const v = Number((rec.scores || {})[x.k]);
    if (!isNaN(v)) { sum += v; n++; }
  });
  return n ? Math.round(sum / n * 10) / 10 : null;
}

/* لوحةُ ضبط عناصر التقييم — في إعدادات «تطبيق المعلم» مع أخواتها */
function rateCfgPanel() {
  const edit = cfgCanEdit();
  const rows = ratingItems().map((x, i) => `<tr>
    <td><input class="pm-in" id="rt_h_${i}" value="${esc(x.h)}" ${edit ? "" : "disabled"}></td>
    <td><label class="sy-sw"><input type="checkbox" id="rt_on_${i}" ${x.on ? "checked" : ""}
      ${edit ? "" : "disabled"}><span></span></label></td>
  </tr>`).join("");
  return `<div class="sp-card">
    <div class="sp-cardhead"><div><h3>عناصر تقييم الإدارة للمعلّم</h3>
      <p>ما تقيّم به الإدارةُ معلّميها شهرياً، وما يظهر منه في تقرير المعلّم</p></div></div>
    <table class="ptable"><thead><tr><th>العنصر</th><th>يظهر</th></tr></thead>
      <tbody>${rows}</tbody></table>
    ${edit ? `<div class="row-actions" style="margin-top:10px">
      <button class="btn btn-ghost btn-sm" onclick="window.rtCfgAdd()">${ic("plus", 15)} أضف عنصراً</button>
      <button class="btn btn-primary btn-sm" onclick="window.rtCfgSave()">${ic("check", 15)} حفظ العناصر</button>
    </div>` : ""}
  </div>`;
}

window.rtCfgAdd = function () {
  const list = ratingItems();
  list.push({ k: "rt" + Date.now(), h: "عنصرٌ جديد", on: true });
  DB.settings = DB.settings || {}; DB.settings.ratingItems = list;
  mount();
};

window.rtCfgSave = function () {
  if (!(cfgCanEdit())) {
    showToast("الضبطُ من صلاحية مدير النظام", "warn"); return;
  }
  const list = ratingItems().map((x, i) => ({
    k: x.k, h: (val("#rt_h_" + i) || x.h),
    on: !!(document.getElementById("rt_on_" + i) || {}).checked
  }));
  /* (٥٢٣) لقطةٌ تُعاد إن رُفض الحفظ، و«حُفظت» بعد قبول الخادم */
  const _snap = JSON.stringify(DB.settings || {});
  DB.settings = DB.settings || {}; DB.settings.ratingItems = list;
  return Promise.resolve(persistSet("settings", { id: "teacherRate", ratingItems: list })).then(ok => {
    if (ok === false) { cfgUndo(_snap); mount(); return false; }
    showToast("حُفظت عناصرُ تقييم المعلّم", "success");
    mount();
    return true;
  });
};

/* نافذةُ إدخال التقييم — للإدارة والمشرف */
window.tchRateOpen = function (tid) {
  if (!canRateTeacher()) { showToast("التقييمُ من صلاحية الإدارة", "warn"); return; }
  const t = (cur("teachers") || []).find(x => String(x.id) === String(tid));
  if (!t) { showToast("المعلم غير موجود", "warn"); return; }

  const per = ratePeriod();
  const rec = rateOf(t.id, per);
  const rows = ratingItemsOn().map(x => `<div class="field">
      <label>${esc(x.h)} <small class="muted">من ١٠</small></label>
      <input type="number" min="0" max="10" step="1" id="rt_v_${esc(x.k)}"
        value="${esc(String(((rec && rec.scores) || {})[x.k] != null
          ? (rec.scores || {})[x.k] : ""))}" placeholder="٠ — ١٠">
    </div>`).join("");

  openModal("تقييم المعلّم", esc(t.name || "") + " — " + toArabicDigits(per),
    `<div class="form-grid">${rows}
      <div class="field full"><label>ملاحظة الإدارة</label>
        <textarea id="rt_note" rows="2"
          placeholder="ما تودّ الإدارةُ إبلاغَه">${esc((rec && rec.note) || "")}</textarea></div>
    </div>`,
    `<button class="btn btn-primary" onclick="window.tchRateSave('${jsAttr(t.id)}')">${
      ic("check", 16)} حفظ التقييم</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.tchRateSave = function (tid) {
  if (!canRateTeacher()) { showToast("التقييمُ من صلاحية الإدارة", "warn"); return; }
  const t = (cur("teachers") || []).find(x => String(x.id) === String(tid));
  if (!t) { showToast("المعلم غير موجود", "warn"); return; }

  const u = (STATE && STATE.user) || {};
  const per = ratePeriod();
  const scores = {};
  ratingItemsOn().forEach(x => {
    const raw = val("#rt_v_" + x.k);
    if (raw === "" || raw == null) return;
    const v = Math.max(0, Math.min(10, Number(raw) || 0));
    scores[x.k] = v;
  });

  const prev = rateOf(t.id, per);
  const rec = {
    id: rateId(t.id, per), kind: "teacherRating",
    teacherId: String(t.id), teacherName: t.name || "",
    period: per, scores: scores, note: (val("#rt_note") || "").trim(),
    mosqueId: t.mosqueId || "", complexId: t.complexId != null ? t.complexId : STATE.complexId,
    termId: (activeTermId()) || "",
    by: u.email || "", byName: u.name || "", ts: Date.now(),
    firstTs: prev ? (Number(prev.firstTs || prev.ts) || Date.now()) : Date.now()
  };

  if (!Array.isArray(DB.reviews)) DB.reviews = [];
  const i = DB.reviews.findIndex(x => String(x.id) === String(rec.id));
  const _old = i > -1 ? DB.reviews[i] : null;
  if (i > -1) DB.reviews[i] = rec; else DB.reviews.push(rec);

  /* (٥٨٣) «حُفظ» بعد قبول الخادم — وإن رُفض عاد التقييمُ السابق (أو خرج الجديد) وبقيت النافذة */
  return saveOrUndo("reviews", rec, () => {
    const k = DB.reviews.indexOf(rec);
    if (k > -1) { if (_old) DB.reviews[k] = _old; else DB.reviews.splice(k, 1); }
  }).then(ok => {
    if (!ok) return false;
    closeModal();
    showToast("حُفظ تقييمُ " + (t.name || "المعلّم"), "success");
    mount();
    return true;
  });
};

/* بطاقةُ التقييم في تقرير المعلّم — آخرُ شهرٍ ثمّ ما قبله */
function rateCard(tid) {
  const list = teacherRatings(tid);
  if (!list.length) {
    return `<div style="padding:14px 16px">${
      emptyState("لا تقييمَ بعد", "ما ترصده الإدارةُ من تقييمٍ لأدائك يظهر هنا.")}</div>`;
  }
  const last = list[0];
  const avg = rateAvg(last);
  const items = ratingItemsOn();

  const bars = items.map(x => {
    const v = Number((last.scores || {})[x.k]);
    if (isNaN(v)) return "";
    return `<div class="rt-row">
      <span class="rt-lbl">${esc(x.h)}</span>
      <i class="rt-bar"><b style="width:${Math.max(0, Math.min(100, v * 10))}%"></b></i>
      <em class="rt-val">${toArabicDigits(v)}<small> / ١٠</small></em>
    </div>`;
  }).join("");

  const hist = list.slice(1, 7).map(r => {
    const a = rateAvg(r);
    return `<span class="chip">${toArabicDigits(r.period || "")}${
      a != null ? " · " + toArabicDigits(a) : ""}</span>`;
  }).join("");

  return `<div style="padding:0 16px 16px">
    <div class="rt-head">
      <span class="rt-per">${toArabicDigits(last.period || "")}</span>
      ${avg != null ? `<b class="rt-avg">${toArabicDigits(avg)}<small> / ١٠</small></b>` : ""}
    </div>
    ${bars}
    ${last.note ? `<div class="rt-note">${esc(last.note)}</div>` : ""}
    ${hist ? `<div class="chip-list" style="margin-top:10px">${hist}</div>` : ""}
  </div>`;
}

const REPT_DEFAULTS = [
  { k: "att",      h: "إحصاء الحضور",     on: true },
  { k: "attLog",   h: "سجلّ الحضور",      on: true },
  { k: "perf",     h: "إحصاء الأداء",     on: true },
  { k: "weekly",   h: "إحصاء الأسبوع",    on: true },
  { k: "period",   h: "إحصاء الفترة",     on: true },
  /* تقييمُ الإدارة — البند ٢٨. ظهورُه مشروطٌ بصلاحية viewRating أيضاً */
  { k: "rating",   h: "تقييم الإدارة",    on: true }
];

function reportItems() {
  const saved = (DB.settings || {}).reportItems;
  const list = Array.isArray(saved) && saved.length ? saved : REPT_DEFAULTS;
  return list.map(x => ({ k: String((x && x.k) || ""), h: String((x && x.h) || ""),
                          on: !x || x.on !== false })).filter(x => x.k);
}
function reportOn(k) { return reportItems().some(x => x.k === k && x.on); }

/* لوحةُ ضبطهما في إعدادات «تطبيق المعلم» — للإدارة وحدَها */
function evalCfgPanel() {
  const edit = cfgCanEdit();
  const rows = evalItems().map((x, i) => `<tr>
    <td><input class="pm-in" id="ev_h_${i}" value="${esc(x.h)}" ${edit ? "" : "disabled"}></td>
    <td><label class="sy-sw"><input type="checkbox" id="ev_on_${i}" ${x.on ? "checked" : ""}
      ${edit ? "" : "disabled"}><span></span></label></td>
  </tr>`).join("");
  return `<div class="sp-card">
    <div class="sp-cardhead"><div><h3>عناصر تقييم التسميع</h3>
      <p>ما يظهر للمعلّم في شاشة تقييم الأداء بعد التسميع</p></div></div>
    <table class="ptable"><thead><tr><th>العنصر</th><th>يظهر</th></tr></thead>
      <tbody id="evRows">${rows}</tbody></table>
    ${edit ? `<div class="row-actions" style="margin-top:10px">
      <button class="btn btn-ghost btn-sm" onclick="window.evCfgAdd()">${ic("plus", 15)} أضف عنصراً</button>
      <button class="btn btn-primary btn-sm" onclick="window.evCfgSave()">${ic("check", 15)} حفظ العناصر</button>
    </div>` : ""}
  </div>`;
}

window.evCfgAdd = function () {
  const list = evalItems();
  list.push({ k: "ev" + Date.now(), h: "عنصرٌ جديد", on: true });
  DB.settings = DB.settings || {}; DB.settings.evalItems = list;
  mount();
};

window.evCfgSave = function () {
  if (!(cfgCanEdit())) {
    showToast("الضبطُ من صلاحية مدير النظام", "warn"); return;
  }
  const list = evalItems().map((x, i) => ({
    k: x.k, h: (val("#ev_h_" + i) || x.h),
    on: !!(document.getElementById("ev_on_" + i) || {}).checked
  }));
  /* (٥٢٣) لقطةٌ تُعاد إن رُفض الحفظ، و«حُفظت» بعد قبول الخادم */
  const _snap = JSON.stringify(DB.settings || {});
  DB.settings = DB.settings || {}; DB.settings.evalItems = list;
  return Promise.resolve(persistSet("settings", { id: "teacherEval", evalItems: list })).then(ok => {
    if (ok === false) { cfgUndo(_snap); mount(); return false; }
    showToast("حُفظت عناصرُ التقييم", "success");
    mount();
    return true;
  });
};

function reptCfgPanel() {
  const edit = cfgCanEdit();
  const rows = reportItems().map((x, i) => `<tr>
    <td>${esc(x.h)}</td>
    <td><label class="sy-sw"><input type="checkbox" id="rp_on_${i}" ${x.on ? "checked" : ""}
      ${edit ? "" : "disabled"}><span></span></label></td>
  </tr>`).join("");
  return `<div class="sp-card">
    <div class="sp-cardhead"><div><h3>عناصر تقرير المعلم</h3>
      <p>ما يراه المعلّم في نافذة «تقرير المعلم»</p></div></div>
    <table class="ptable"><thead><tr><th>العنصر</th><th>يظهر</th></tr></thead>
      <tbody>${rows}</tbody></table>
    ${edit ? `<div class="row-actions" style="margin-top:10px">
      <button class="btn btn-primary btn-sm" onclick="window.reptCfgSave()">${
        ic("check", 15)} حفظ العناصر</button></div>` : ""}
  </div>`;
}

window.reptCfgSave = function () {
  if (!(cfgCanEdit())) {
    showToast("الضبطُ من صلاحية مدير النظام", "warn"); return;
  }
  const list = reportItems().map((x, i) => ({
    k: x.k, h: x.h, on: !!(document.getElementById("rp_on_" + i) || {}).checked
  }));
  /* (٥٢٣) لقطةٌ تُعاد إن رُفض الحفظ، و«حُفظت» بعد قبول الخادم */
  const _snap = JSON.stringify(DB.settings || {});
  DB.settings = DB.settings || {}; DB.settings.reportItems = list;
  return Promise.resolve(persistSet("settings", { id: "teacherReport", reportItems: list })).then(ok => {
    if (ok === false) { cfgUndo(_snap); mount(); return false; }
    showToast("حُفظت عناصرُ التقرير", "success");
    mount();
    return true;
  });
};

/* =========================================================================
   تقييمُ التسميع واعتمادُه
   -------------------------------------------------------------------------
   «بعد انتهاء المعلم من التسميع وتسجيل الأخطاء تظهر شاشة تقييم الأداء»،
   ثمّ «اعتماد التسميع» فتُحفظ النتيجةُ والأخطاءُ والتقييم، وتخضرُّ علامةُ
   الواجب، وينقص المتبقّي في إحصاء الحلقة، وينتقل إلى الواجب التالي.
   ========================================================================= */
const RECV = { asgId: "", grade: "ممتاز", saving: false, full: false };

/* أخطاءُ المصحف في مدى الواجب — تُقرأ ولا تُكتب يدوياً */
function recvMarks(a) {
  const out = { نسيان: 0, تشكيل: 0, تجويد: 0, "تميّز": 0 };
  if (!a || !a.fromS || typeof marksInRange !== "function") return out;
  try {
    marksInRange(a.studentId, a.fromS, a.fromA, a.toS || a.fromS, a.toA || a.fromA,
                 attDate())
      .forEach(m => { if (out[m.kind] !== undefined) out[m.kind]++; });
  } catch (e) { softFail("recvMarks", e); }
  return out;
}

/* الواجبُ التالي المعلَّق للطالب في اليوم نفسِه — الحفظ ثمّ التثبيت ثمّ المراجعة */
function recvNext(a) {
  if (!a) return null;
  const order = { hifz: 1, fix: 2, rev: 3, tilawah: 4 };
  return (cur("assignments") || []).filter(x => x &&
      String(x.studentId) === String(a.studentId) &&
      String(x.date) === String(a.date) &&
      String(x.id) !== String(a.id) && x.status === "pending")
    .sort((p, q) => (order[String(p.kind).replace("_makeup", "")] || 9) -
                    (order[String(q.kind).replace("_makeup", "")] || 9))[0] || null;
}

window.recvOpen = function (asgId) {
  let a = tstuAsgById(asgId || RECV.asgId || MUSD.asgId);
  if (!a) { showToast("لا واجبَ مفتوح", "warn"); return; }
  if (!teacherCan("recite")) {
    showToast("صلاحيةُ التسميع غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  if (a.status === "done") { showToast("هذا الواجبُ معتمَدٌ أصلاً", "warn"); return; }
  /* (٤٧١) سردٌ بلا نهاية: كان يُعتمد من المصحف بلا خانة نهاية فيُكتب المدى
     «قريش ٤ – قريش ٤». فتُفتح تفاصيلُه لتُحدَّد النهاية، و«تم التسميع» فيها
     يعتمده فوراً بمداه (٤٦٩). */
  if (String(a.kind || "").replace("_makeup", "") === "sard" && !(Number(a.toS) > 0) &&
      typeof window.tstuDuty === "function") {
    showToast("حدّد نهايةَ السرد ثمّ اضغط «تم التسميع»", "info");
    window.tstuDuty(a.id); return;
  }
  /* والغائبُ لا يُسمَّع له: حالتُه اليومَ تمنع قبل أن يُثبَّت له سجلّ */
  if (attBlocksRecite(a.studentId, a.date)) return;
  /* وواجبُ يومٍ لم يأتِ لا يُقيَّم — ولا يُثبَّت له سجلٌّ قبل يومه */
  if (asgNotYet(a)) {
    showToast(asgNotYetMsg(a), "warn"); return;
  }
  /* المولَّدُ يُثبت سجلّاً قبل أن يُبنى عليه تسميعٌ واعتماد */
  a = asgEnsure(a);

  /* =======================================================================
     مدىً ناقصٌ لا يُعتمد عليه تسميعٌ — «آل عمران ١ – آل عمران ١»
     -----------------------------------------------------------------------
     «اعتمدتُ الحفظ من آل عمران ١ إلى ٩، فإذا بنتائج اليوم تقول: آل عمران ١
     – آل عمران ١». وسجلُّ التسميع يُكتب من مدى الواجب المخزون (recvSave
     تقرأ a.toS/a.toA)، فإن كان المخزونُ ناقصاً أو منهاراً على موضع
     ابتدائه كُتب في السجلّ كذلك — وإن كانت الشاشةُ تعرض المدى الصحيح،
     لأنّ العرضَ يُعيد حسابَه من المقدار ولا يكتبه.

     فيُصلَح المدى قبل فتح التقييم: إن غاب منتهاه، أو انهار على مبتدئه
     والمقدارُ يقتضي أكثر، حُسب من محرّك المصحف نفسِه (المقدار والاتجاه
     وموضع الابتداء) وكُتب في الواجب — ثمّ يُفتح التقييمُ عليه. فلا يُعتمد
     تسميعٌ على مدىً لم يُحسب، ولا يُكتب في السجلّ غيرُ ما سُمِّع.

     ولا يُمَسُّ مدىً تامٌّ صحيح، ولا ما حرّره المعلّمُ بيده (edited).
     ======================================================================= */
  const needEnd = Number(a.fromS) > 0 && Number(a.qty) > 0 && !a.edited &&
    (!(Number(a.toS) > 0) ||
     (Number(a.toS) === Number(a.fromS) && Number(a.toA) <= Number(a.fromA)));
  if (needEnd) {
    const aid = String(a.id);
    Promise.resolve(rangeEnd(a.fromS, a.fromA, a.qty, a.unit, a.direction))
      .then(function (end) { return asgCapToHifz(a, end); })
      .then(function (end) {
        if (!end || !(Number(end.surah) > 0)) return;
        const cur_ = tstuAsgById(aid);
        if (!cur_ || cur_.status === "done") return;
        if (Number(cur_.toS) > 0 &&
            !(Number(cur_.toS) === Number(cur_.fromS) &&
              Number(cur_.toA) <= Number(cur_.fromA))) return;   /* صار تامّاً */
        cur_.toS = Number(end.surah);
        cur_.toA = Number(end.ayah) || 1;
        persistSet("assignments", cur_);
        /* والنافذةُ المفتوحةُ تُعاد بالمدى الصحيح إن كانت ما تزال له */
        if (String(RECV.asgId) === aid && document.querySelector(".rcv-sheet")) {
          window.recvOpen(aid);
        }
      })
      .catch(function () {});
  }

  /* (٦٩٤) لا تقديرَ مختاراً سلفاً: يختاره المعلّمُ بنفسه. وإعادةُ رسم نافذة الواجب نفسِه
     (أثناء حساب المدى) لا تمحو ما اختاره */
  const _same = String(RECV.asgId) === String(a.id) && (RECV.endWait || RECV.saving);
  RECV.asgId = String(a.id);
  if (!_same) { RECV.grade = ""; RECV.evalSnap = null; RECV.noteSnap = null; RECV.gradeSnap = ""; }
  const st = (cur("students") || []).find(x => String(x.id) === String(a.studentId)) || {};
  const mk = recvMarks(a);
  const items = evalItemsOn();

  /* =======================================================================
     تقييمُ الأداء — صحيفةٌ لا نموذجاً مكدَّساً
     -----------------------------------------------------------------------
     «أعد تصميم النافذة دي، عايزها زيّ تفاصيل الواجب».

     كانت حقولُها شبكةَ نماذجٍ عامّة (form-grid): كلُّ عنصرِ تقييمٍ تسميةٌ
     في سطرٍ وحقلٌ بعرض النافذة تحتها. أربعةُ عناصرَ تأكل أربعةَ أضعافِ
     ما تحتاج، فيطول جسمُ النافذة حتى يُزاح ذيلُها — وزرُّ «اعتماد التسميع»
     يُقطع أسفلَ شاشة الجوّال، وهو المقصودُ من النافذة كلِّها.

     صارت صحيفةَ صفوفٍ كصحيفة «تفاصيل الواجب» حرفاً بحرف: التسميةُ يميناً
     بوزنٍ هادئ، وقيمتُها يساراً في حقلٍ بقَدْرِها. والتقديرُ أزرارٌ
     متعاقبةٌ لا تجتمع كأزرار النتيجة. والمدى والمقدار في رأسها سطرين
     يُقرآن لا يُحرَّران — فالتحريرُ موضعُه نافذةُ الواجب.

     ولم يُحذف حقلٌ ولا بندُ تقييم: العناصرُ تُقرأ من evalItemsOn كما كانت،
     ومعرّفاتُها rcv_<k> و rcv_note و rcvGrades بحالها، فـ recvSave لم
     تتبدّل فيها كلمة.
     ======================================================================= */
  const gOpts = (typeof RECITE_GRADES !== "undefined" && RECITE_GRADES)
    ? RECITE_GRADES : ["ممتاز", "جيد جداً", "جيد", "إعادة"];
  const mkRow = (h, n) => `<span class="rcv-mk${Number(n) > 0 ? " hot" : ""}">${
    esc(h)} ${toArabicDigits(Number(n) || 0)}</span>`;

  openModal("تقييم الأداء", esc((st.name || "") + " — " + (a.kindName || "")),
    `<div class="tsd-sheet rcv-sheet">
      <div class="tsd-row">
        <span class="tsd-k">الواجب</span>
        <span class="tsd-v"><b>${esc(a.kindName || "واجب")}</b></span>
      </div>

      ${a.fromS ? `<div class="tsd-row">
        <span class="tsd-k">المدى</span>
        <span class="tsd-v">${esc(tstuRange(a))}</span>
      </div>` : ""}

      <div class="tsd-row">
        <span class="tsd-k">المقدار</span>
        <span class="tsd-v">${toArabicDigits(a.qty || 0)} ${esc(a.unit || "وجه")}</span>
      </div>

      <div class="tsd-row">
        <span class="tsd-k">أخطاء المصحف</span>
        <span class="tsd-v"><span class="rcv-mks">${
          mkRow("نسيان", mk["نسيان"])}${mkRow("تجويد", mk["تجويد"])}${
          mkRow("تشكيل", mk["تشكيل"])}</span></span>
      </div>

      ${items.map(x => `<div class="tsd-row">
        <span class="tsd-k">${esc(x.h)}</span>
        <span class="tsd-v"><span class="rcv-step">
          <button type="button" class="rcv-pm" aria-label="زيادة ${esc(x.h)}"
            onclick="window.rcvStep('${jsAttr(x.k)}', 1)">+</button>
          <input id="rcv_${esc(x.k)}" class="tsd-in tsd-qty rcv-num"
            type="number" min="0" dir="ltr" value="" placeholder="٠" aria-label="${esc(x.h)}">
          <button type="button" class="rcv-pm" aria-label="إنقاص ${esc(x.h)}"
            onclick="window.rcvStep('${jsAttr(x.k)}', -1)">&minus;</button>
        </span></span>
      </div>`).join("")}

      <div class="tsd-row tsd-res-row">
        <span class="tsd-k">التقدير</span>
        <span class="tsd-v"><span class="tsd-res rcv-grades" id="rcvGrades">${
          gOpts.map(g => `<button type="button" class="tsd-opt rcv-opt${
            g === RECV.grade ? " on" : ""}"
            onclick="window.recvGrade('${jsAttr(g)}')">${esc(g)}</button>`).join("")
        }</span></span>
      </div>

      <div class="tsd-row tsd-res-row">
        <span class="tsd-k">ملاحظة</span>
        <span class="tsd-v"><textarea id="rcv_note" class="tsd-in rcv-note" rows="2"
          placeholder="اختياري"></textarea></span>
      </div>
    </div>`,
    `<button class="btn btn-primary" onclick="window.recvSave()">${
      ic("check", 16)} اعتماد التسميع</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

/* زرّا الزيادة والنقصان بجانب كلّ رقم: «خلّي بجانب الأرقام + و −».
   لوحةُ المفاتيح الرقميّة تُغطّي نصفَ الشاشة لرقمٍ من خانةٍ واحدة، وسهما
   المتصفّح أدقُّ من أن تُصيبهما الإصبع. ولا ينزل الرقمُ دون الصفر. */
window.rcvStep = function (k, d) {
  /* الحدُّ الأدنى في مرسَم الحقل نفسِه (min="0") فلا يُكرَّر هنا */
  if (typeof window.numStep === "function") window.numStep("rcv_" + String(k), d);
};

window.recvGrade = function (g) {
  RECV.grade = String(g || "");
  /* الصنفُ هو ما تكتبه recvOpen أعلاه — واختلافُهما يُطفئ الإضاءةَ صامتاً */
  document.querySelectorAll("#rcvGrades .rcv-opt").forEach(b =>
    b.classList.toggle("on", b.textContent.trim() === RECV.grade));
};

window.recvSave = function () {
  const a = tstuAsgById(RECV.asgId);
  if (!a) return;
  if (!teacherCan("recite")) {
    showToast("صلاحيةُ التسميع غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  /* ضغطتان متتاليتان كانتا تكتبان تسميعين للواجب نفسِه */
  if (a.status === "done") { showToast("هذا الواجبُ معتمَدٌ أصلاً", "warn"); return; }
  /* وحارسُ يوم الواجب هنا أيضاً: النافذةُ قد تكون فُتحت قبل أن يتبدّل اليوم */
  if (asgNotYet(a)) {
    showToast(asgNotYetMsg(a), "warn"); return;
  }
  if (RECV.saving) return;
  const st = (cur("students") || []).find(x => String(x.id) === String(a.studentId));
  if (!st) { showToast("الطالب غير موجود", "warn"); return; }
  /* الشرطُ نفسُه: لا تسميعَ قبل التحضير — تحضيرِ يوم الواجب نفسِه (E5) */
  /* (E19) والحرّاسُ قبل علم الحفظ: كان العلمُ يُرفع ثمّ يردّ الحارسُ، فيبقى مرفوعاً أربع ثوانٍ
     وتُردّ المحاولةُ التالية بعد التحضير صامتة */
  if (!attRecordedFor(st.id, a.date || undefined)) {
    const why1 = attWhyMissing(st.id);
    showToast("سجّل حالةَ «" + (st.name || "الطالب") + "» في التحضير أوّلاً" +
              (why1 ? " — " + why1 : ""), "warn"); return;
  }
  /* (E4) والشرطُ السابق (مراجعةٌ قبل الحفظ…) يمنع قبل كتابة التسميع لا بعدها — كان يُكتب
     التسميعُ ويُعلن «اعتُمد» ثمّ يقول الحارسُ «سمّعه أولاً» عند الإغلاق */
  if (asgGateCheck(a)) return;
  /* (E8) منتهى المدى يُحسب قبل الكتابة: كان يُحسب في وعدٍ عند فتح التقييم، فالحفظُ قبل وصول
     جداول المصحف يكتب نطاقاً منهاراً إلى آيةٍ واحدة ولا تتقدّم الخطة */
  /* (٦٩٤) التقديرُ يُختار قبل الاعتماد.
     (٧١٨) «ليس من الشرط أن أملأهم كلهم، إذا ما أضفت فيهم شيء = ٠»: بندُ التقييم
     الفارغ يُحفظ صفراً ولا يمنع الاعتماد */
  if (!RECV.endWait) {
  if (!String(RECV.grade || "").trim()) { showToast("اختر التقدير قبل الاعتماد", "warn"); RECV.saving = false; return; }
  /* ما ملأه المعلّمُ يُحفظ كما ملأه ولو أُعيد رسمُ النافذة أثناء حساب المدى */
  RECV.evalSnap = {};
  evalItemsOn().forEach(x => { RECV.evalSnap[x.k] = Number(val("#rcv_" + x.k) || 0); });
  RECV.noteSnap = val("#rcv_note") || "";
  RECV.gradeSnap = String(RECV.grade);
  }
  if (!(Number(a.toS) > 0) && Number(a.fromS) > 0 && Number(a.qty) > 0 && !a.edited && !RECV.endWait) {
    RECV.endWait = true;
    return Promise.resolve(rangeEnd(a.fromS, a.fromA, a.qty, a.unit, a.direction))
      .then(e => e ? asgCapToHifz(a, e) : e)
      .catch(() => null)
      .then(end => {
        if (end && Number(end.surah) > 0 && !(Number(a.toS) > 0)) { a.toS = Number(end.surah); a.toA = Number(end.ayah) || 1; }
        return window.recvSave();
      })
      .finally(() => { RECV.endWait = false; });
  }
  RECV.saving = true;
  setTimeout(function () { RECV.saving = false; }, 4000);

  const u = (STATE && STATE.user) || {};
  const mk = recvMarks(a);
  const vals = {};
  const _snap = RECV.evalSnap || null;
  evalItemsOn().forEach(x => { vals[x.k] = _snap && x.k in _snap ? _snap[x.k] : Number(val("#rcv_" + x.k) || 0); });
  /* (٤٦٩ب) «النسبةُ دقيقةٌ على حسب ما سمّع: سمّع الحفظَ كلَّه فهي ١٠٠٪»:
     الاعتمادُ بعلامة الصحّ أو بتأكيد نهاية السرد اعتمادٌ للمدى كاملاً،
     فنسبتُه ١٠٠٪ لا ٩٠٪ «ممتاز». ونافذةُ التقييم كما كانت بتقديرها. */
  const fullDone = RECV.full === true;
  RECV.full = false;
  const _grade = RECV.gradeSnap || RECV.grade;   /* (٦٩٤) التقديرُ الذي اختاره المعلّم */
  const score = fullDone ? 100
    : (reciteScore({ grade: _grade }));
  const c = (cur("circles") || []).find(x => String(x.id) === String(a.circleId || st.circleId));

  const rec = {
    id: "r" + Date.now(),
    date: attDate(),
    studentId: String(st.id), student: st.name || "",
    circleId: String(a.circleId || st.circleId || ""),
    circle: (c && c.name) || st.circle || "",
    complexId: st.complexId != null ? st.complexId : STATE.complexId,
    /* نطاقُ المسجد: بدونه يسقط السجلُّ من cur() عند الحسابات المحصورة */
    mosqueId: st.mosqueId || "",
    kind: String(a.kindName || "حفظ"),
    fromS: Number(a.fromS) || 0, fromA: Number(a.fromA) || 0,
    /* ومنتهى المدى: ما في الواجب، فإن غاب فمبتدؤه — ولا يُكتب صفرٌ في
       السجلّ، فالصفرُ يُقرأ في التقارير سورةً لا وجودَ لها */
    toS: Number(a.toS) || Number(a.fromS) || 0,
    toA: Number(a.toS) ? (Number(a.toA) || 0) : (Number(a.fromA) || 0),
    fromName: a.fromS ? surahName(a.fromS) : "", toName: a.toS ? surahName(a.toS) : "",
    /* المقدارُ المعتمد للواجب: هو ما سُمّع باعتماد المعلّم */
    faces: Number(a.qty) || 0, ayahs: 0,
    grade: _grade, score: score,
    errors: Number(mk["نسيان"]) || 0, tajweed: Number(mk["تجويد"]) || 0,
    errSource: "mushaf",
    /* عناصرُ التقييم كما ضبطتها الإدارة — تُحفظ بمفاتيحها */
    evalVals: vals,
    note: (RECV.noteSnap != null ? RECV.noteSnap : val("#rcv_note")) || "",
    asgId: String(a.id),
    /* نسبةُ التسميع لمعلّمه: التقاريرُ كانت تستنبطها من الحلقة وحدَها */
    staffId: tchStaffId(),
    termId: (activeTermId() || ""),
    by: u.email || "", ts: Date.now()
  };

  /* والحارسُ على الحفظ كذلك: لو بُدّل تحضيرُه إلى «غائب» والنافذةُ مفتوحة */
  if (attBlocksRecite(a.studentId, a.date)) return;

  if (!Array.isArray(DB.recitations)) DB.recitations = [];
  DB.recitations.push(rec);

  /* (٥٨٥) التسميعُ يُحفظ أوّلاً؛ فإن رفضه الخادمُ خرج من الذاكرة، ولم يُعتمد الواجب
     ولم تُبلَّغ الإدارة، وبقيت النافذةُ بتقييمها ليُعاد الحفظ — ولا يُعلن «اعتُمد» */
  return saveOrUndo("recitations", rec, () => {
    const k = DB.recitations.indexOf(rec); if (k > -1) DB.recitations.splice(k, 1);
    RECV.full = fullDone; RECV.saving = false;
  }).then(ok => {
    if (!ok) return false;
    /* حارسُ الضغطتين المتتاليتين يُرفع بقبول الخادم لا بمرور أربع ثوانٍ: كان اعتمادٌ ثانٍ
       بعد نقضٍ سريع يُردّ صامتاً (E1) — والواجبُ المعتمَدُ يمنعه حارسُ «معتمَدٌ أصلاً» */
    RECV.saving = false;

    /* اعتمادُ الواجب: تخضرُّ علامتُه وينقص المتبقّي في إحصاء الحلقة */
    try { if (typeof window.asgClose === "function") window.asgClose(a.id, score, rec.id); }
    catch (e) { console.warn("asgClose:", e); }

    /* والإدارةُ تُبلَّغ: ما سُمِّع اليومَ وما سيُسمَّع غداً */
    try { recvNotifyAdmin(a, score); } catch (e) { console.warn("recvNotifyAdmin:", e); }

    closeModal();
    /* =======================================================================
       «لا أريد الانتقال إلّا أن يريده المعلّمُ أو الإدارةُ بنفسه»
       -----------------------------------------------------------------------
       كان النظامُ ينتقل بعد كلّ اعتماد: إلى واجبٍ آخرَ يفتح صحيفتَه من
       تلقائه، فإن فرغت واجباتُ الطالب انتقل إلى **طالبٍ آخرَ** في الحلقة.
       فيجد المعلّمُ نفسَه في بطاقةٍ لم يفتحها وقد يعتمد لغير من أراد.

       فصار يبقى حيث هو بعد الاعتماد — لا تُبدَّل بطاقةُ الطالب ولا الصفحةُ
       ولا يُفتح شيءٌ من تلقائه — ويُقال له ما بقي ليذهب إليه متى شاء.
       والدالّتان recvNext و recvNextStudent باقيتان كما هما: تُقرأ منهما
       الرسالةُ ولا يُنقَل بهما.
       ======================================================================= */
    const nx = recvNext(a);
    const nxSt = nx ? null : recvNextStudent(a);
    MUSD.asgId = ""; MUSD.kind = ""; MUSD.name = "";
    showToast("اعتُمد التسميع" +
      (nx ? " — بقي له: " + (nx.kindName || "واجبٌ آخر")
          : nxSt ? " — وبقي في الحلقة: " + (nxSt.name || "طالبٌ آخر")
                 : " — لا واجباتٍ أخرى"), "success");
    mount();
    return true;
  });
};

/* =========================================================================
   الإدارةُ تعلم بالتسميع ساعةَ وقوعه — وبواجب الغد معه
   -------------------------------------------------------------------------
   «عندما يقول المعلّمُ تمّ التسميعُ لطالبٍ تصل الإدارةَ أنّ الطالب سمّع
   اليوم، ويظهر للإدارة ما الذي سيسمّعه في الغد».

   وكان بلوغُ سورةٍ جديدةٍ وحدَه يُبلَّغ (advNotify)، فيمضي الأسبوعُ بتسميعٍ
   يوميٍّ لا تعلم به الإدارةُ ما لم تتبدّل السورة. فصار كلُّ اعتمادٍ يرفع
   تنبيهاً واحداً يحمل: مَن سمّع، وماذا سمّع بمداه وتقييمه، وما واجبُه غداً
   بمداه — يُحسب بالمحرّك نفسِه الذي يراه المعلّمُ والطالب، فلا تختلف
   الجهاتُ على رقم.

   والمفتاحُ من الطالب واليوم والنوع فلا يتكرّر التنبيهُ بإعادة الاعتماد.
   ولا يُكتب في الواجبات حرف: نسخةٌ للعرض يُحسب عليها مدى الغد.
   ========================================================================= */
function recvNotifyAdmin(a, score) {
  if (!a || typeof pushNotif !== "function") return;
  const st = (cur("students") || []).find(x =>
    String(x.id) === String(a.studentId)) || {};
  const who = st.name || a.student || "طالب";
  /* «اسمُ السورة يظهر في البيانات الخارجيّة»: كان السطرُ يقول «سورة 8».
     وفهرسُ المصحف يُجلب عند أوّل حاجةٍ إليه، ولم يكن أحدٌ يطلبه في هذه
     الشاشة — فيبقى الاسمُ رقماً أبداً. فيُطلب هنا (الطلبُ لا يتكرّر:
     reciteLoadSurahs تعود فوراً إن كان محمَّلاً أو قيد التحميل)، وهي
     تُنادي mount() حين يصل فيُعاد الرسمُ بالاسم. */
  const nm = s => {
    const n = (surahName(s)) || "";
    if (n) return n;
    try { reciteLoadSurahs(); } catch (e) { softFail("nm", e); }
    return "سورة " + toArabicDigits(s);
  };
  const one = (s, y) => nm(s) + " (" + toArabicDigits(Number(y) || 1) + ")";
  const rng = o => (Number(o.fromS) > 0)
    ? ("من " + one(o.fromS, o.fromA) +
       (Number(o.toS) > 0 ? " إلى " + one(o.toS, o.toA) : ""))
    : "";

  const todayTxt = (a.kindName || a.kind || "واجب") + ": " + rng(a) +
    ((score == null || score === "") ? ""
      : " · " + toArabicDigits(Number(score)) + "٪");

  const send = function (tomTxt) {
    pushNotif({
      key: "rcv|" + String(a.studentId) + "|" + String(a.date) + "|" + String(a.kind),
      toRole: "admin", auto: false, byUser: true,
      studentId: String(a.studentId || ""),
      mosqueId: st.mosqueId || a.mosqueId || "",
      complexId: st.complexId || a.complexId || "",
      circleId: st.circleId || a.circleId || "",
      title: who + " سمّع اليوم",
      text: todayTxt + (tomTxt ? " — وغداً: " + tomTxt : ""),
      type: "success", label: "التسميع"
    });
  };

  const tom = nextLessonDay(a.studentId, a.date);
  let list = [];
  try {
    list = tom
      ? (dutiesOfDay(a.studentId, tom) || []) : [];
  } catch (e) { list = []; }
  /* نسخٌ للحساب: لا يُمَسُّ سجلٌّ محفوظٌ بمدىً يُحسب للعرض */
  list = list.filter(x => x && Number(x.fromS) > 0 && x.status !== "done")
             .map(x => Object.assign({}, x));
  if (!list.length) { send(""); return; }

  const fin = function () {
    send(list.map(x => (x.kindName || x.kind || "واجب") + " " + rng(x))
             .filter(s => s.trim()).join(" · "));
  };
  const need = list.filter(x => !(Number(x.toS) > 0) && Number(x.qty) > 0);
  if (!need.length) { fin(); return; }

  Promise.all(need.map(x =>
    Promise.resolve(rangeEnd(x.fromS, x.fromA, x.qty, x.unit, x.direction))
      .then(e => (asgCapToHifz(x, e)))
      .then(e => {
        if (e && Number(e.surah) > 0) { x.toS = Number(e.surah); x.toA = Number(e.ayah) || 1; }
      })
      .catch(() => {})
  )).then(fin).catch(fin);
}

/* الطالبُ التالي في الحلقة ممّن له واجبٌ معلَّقٌ في اليوم نفسِه */
function recvNextStudent(a) {
  if (!a) return null;
  const c = (cur("circles") || []).find(x => String(x.id) === String(a.circleId || ""));
  const list = tcrcStudents(c || { id: a.circleId });
  if (!list.length) return null;
  const i = list.findIndex(s => String(s.id) === String(a.studentId));
  const pend = s => (cur("assignments") || []).some(x => x &&
    String(x.studentId) === String(s.id) && String(x.date) === String(a.date) &&
    x.status === "pending");
  for (let k = 1; k <= list.length; k++) {
    const s = list[(Math.max(i, 0) + k) % list.length];
    if (String(s.id) !== String(a.studentId) && pend(s)) return s;
  }
  return null;
}

/* =========================================================================
   نقاطُ التحفيز في صفحة الطالب — بصلاحية الإدارة
   ========================================================================= */
window.tstuPoints = function () {
  const st = tstuStudent();
  if (!st) return;
  if (!teacherCan("points")) {
    showToast("صلاحيةُ إضافة النقاط غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  if (typeof window.ptsGrant === "function") window.ptsGrant(st.id);
  else showToast("نظامُ النقاط غير متاح", "warn");
};

/* =========================================================================
   محادثاتُ المعلم — ما تسمح به الإدارةُ وحدَه
   -------------------------------------------------------------------------
   «تظهر فيها جميع المحادثات التي يسمح النظام للمعلم باستخدامها»، ومنها
   «الرسائل العامة للحلقة إذا منحت الإدارة المعلم صلاحية إرسالها» —
   والمفاتيحُ msgStudents و msgAdmin و msgCircle في «إدارة الصلاحيات».
   ========================================================================= */
function tmsgTabs() {
  const out = [];
  if (teacherCan("msgStudents")) {
    out.push(["student", "الطلاب", "people"]);
    out.push(["parent", "أولياء الأمور", "person"]);
  }
  if (teacherCan("msgAdmin"))  out.push(["admin", "الإدارة", "shield"]);
  if (teacherCan("msgCircle")) out.push(["circle", "رسالة عامة للحلقة", "people"]);
  return out;
}

/* الحلقةُ المختارةُ للرسالة العامة */
function tmsgCircleId() {
  const list = tchMyCircles();
  if (TMSG.circleId && list.some(c => String(c.id) === String(TMSG.circleId))) return String(TMSG.circleId);
  return list.length ? String(list[0].id) : "";
}
window.tmsgCircle = function (id) { TMSG.circleId = String(id || ""); mount(); };

/* =========================================================================
   طلباتُ الاختبارات — ما رفعه المعلّمُ وأين صار
   -------------------------------------------------------------------------
   بندٌ في قائمته الجانبية بطلبٍ صريح. يعرض ما رفعه هو من طلبات (وما رُفع
   لطلاب حلقاته) ومرحلةَ كلِّ طلبٍ كما تسمّيها شاشةُ الإدارة، فيعرف ما
   اعتُمد وما ينتظر — ولا يملك هنا تعديلاً ولا حذفاً.
   ========================================================================= */
function teacherExams() {
  if (!teacherCan("examRequest")) {
    return `<div class="page">${pageHead("طلبات الاختبارات", "")}
      <div class="card">${emptyState("طلبُ الاختبار غيرُ مفعَّلٍ لحسابك",
        "الصلاحيةُ تُمنح من «إدارة الصلاحيات».")}</div></div>`;
  }
  const u = (STATE && STATE.user) || {};
  const meId = String(u.id || u.uid || "");
  const cids = new Set((tchMyCircles())
    .map(c => String(c.id)));
  const list = (cur("exams") || []).filter(e => e && !e.deleted && (
      String(e.requestedById || "") === meId ||
      cids.has(String(e.circleId || ""))))
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));

  const stageName = k => {
    const s = (typeof EXAM_STAGES !== "undefined" ? EXAM_STAGES : [])
      .find(x => x.k === String(k || "await-sup"));
    return s ? s.h : String(k || "—");
  };
  const tint = k => (String(k) === "documented" || String(k) === "approved")
    ? "t-green" : (String(k) === "incomplete" ? "t-red" : "t-amber");

  const rows = list.map(e => `<tr>
    <td class="pt-name">${esc(e.student || "—")}</td>
    <td>${esc(e.circle || "—")}</td>
    <td>${esc(e.part || e.scope || "—")}</td>
    <td><span class="chip ${tint(e.stage)}">${esc(stageName(e.stage))}</span></td>
    <td class="pt-num">${esc(e.createdAt
      ? isoLocal(new Date(Number(e.createdAt))) : "—")}</td>
  </tr>`).join("");

  const n = k => list.filter(e => String(e.stage || "await-sup") === k).length;
  const cards = [
    { t: "t-purple", v: list.length, h: "كلُّ الطلبات" },
    { t: "t-amber",  v: n("await-sup") + n("await-rec") + n("await-ok"), h: "قيد المعالجة" },
    { t: "t-green",  v: n("approved") + n("documented"), h: "معتمدة" }
  ].map(x => `<div class="facility-card ${x.t}">
      <div class="fc-num">${toArabicDigits(x.v)}</div>
      <div class="fc-body"><span class="fc-label">${esc(x.h)}</span></div>
    </div>`).join("");

  return `<div class="page">
    ${pageHead("طلبات الاختبارات", "ما رفعتَه لطلابك وأين صار")}
    <div class="grid g-4 stagger" style="margin-bottom:14px">${cards}</div>
    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>الطالب</th><th>الحلقة</th><th>المقدار</th>
        <th>المرحلة</th><th>التاريخ</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="5" class="rep-empty">
        <span>لا طلباتِ اختبارٍ بعد — تُرفع من صفحة الطالب</span></td></tr>`}</tbody>
    </table></div></div>
  </div>`;
}

/* =========================================================================
   تعديلُ بيانات الطالب ونقلُه — بصلاحيتَيهما
   -------------------------------------------------------------------------
   مفتاحا editStudent و moveStudent كانا مُعلَنَين في «إدارة الصلاحيات» ولا
   يقرؤهما كود. والنقلُ بين حلقات المعلّم نفسِه، ويُسجَّل في moveLog كما
   تفعل شاشةُ الإدارة. والحذفُ النهائيُّ يبقى للإدارة: هنا إيقافُ الطالب
   وهو مرجوعٌ عنه، فلا يُفقد سجلُّ سنواتٍ بنقرةٍ من شاشة حلقة.
   ========================================================================= */
window.tstuEdit = function () {
  const st = tstuStudent();
  if (!st) return;
  if (!teacherCan("editStudent")) {
    showToast("صلاحيةُ تعديل بيانات الطالب غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  const lvs = (cur("levels") || []);
  openModal("تعديل بيانات الطالب", esc(st.name || ""),
    `<div class="form-grid">
      <div class="field full"><label>الاسم <span class="req">*</span></label>
        <input id="tse_name" value="${esc(st.name || "")}"></div>
      <div class="field"><label>تاريخ الميلاد</label>
        <input id="tse_birth" type="date" value="${esc(st.birth || "")}"></div>
      <div class="field"><label>رقم الهوية</label>
        <input id="tse_idno" inputmode="numeric" value="${esc(st.idNo || "")}"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
      <div class="field"><label>جوال الطالب</label>
        <input id="tse_phone" type="tel" inputmode="numeric" value="${esc(st.phone || "")}"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
      <div class="field"><label>جوال وليّ الأمر</label>
        <input id="tse_parent" type="tel" inputmode="numeric"
          value="${esc(st.parent === "—" ? "" : (st.parent || ""))}"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
      <div class="field"><label>المستوى</label>
        <select id="tse_level"><option value="">—</option>${lvs.map(l =>
          `<option value="${jsAttr(l.id)}"${String(l.id) === String(st.levelId || "")
            ? " selected" : ""}>${esc(l.name || "—")}</option>`).join("")}</select></div>
      <div class="field"><label>الحالة</label>
        <select id="tse_status">${["نشط", "متوقف"].map(x =>
          `<option${x === (st.status || "نشط") ? " selected" : ""}>${x}</option>`).join("")}</select></div>
    </div>
    ${noteCard("ما لا يظهر هنا لا يُمَسّ — يبقى كما سجّلته الإدارة.")}`,
    `<button class="btn btn-primary" onclick="window.tstuEditSave()">${
      ic("check", 16)} حفظ</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.tstuEditSave = function () {
  const st = tstuStudent();
  if (!st) return;
  if (!teacherCan("editStudent")) {
    showToast("صلاحيةُ تعديل بيانات الطالب غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  const nm = val("#tse_name");
  if (!nm) { showToast("اسم الطالب مطلوب", "warn"); return; }
  /* (٤٧٩) النجاحُ بعد ردّ الخادم: كان «حُفظت» يظهر قبل الردّ ويبقى التغييرُ المرفوض
     في الشاشة. تُحفظ الحقولُ قبل التعديل لتُعاد إن رُفض الحفظ (رسالةُ الرفض من persistFail) */
  const _keys = ["name", "birth", "age", "idNo", "phone", "parent", "levelId", "level", "status", "active"];
  const _prev = {}; _keys.forEach(k => { if (Object.prototype.hasOwnProperty.call(st, k)) _prev[k] = st[k]; });
  st.name = nm;
  st.birth = val("#tse_birth", "");
  const age = ageFromBirth(st.birth);
  st.age = age == null ? (st.age || "—") : String(age);
  st.idNo = val("#tse_idno", "");
  st.phone = val("#tse_phone", "");
  const pr = val("#tse_parent", "");
  if (pr) st.parent = pr;
  const lv = val("#tse_level", "");
  const lvChg = !!lv && String(st.levelId || "") !== String(lv);
  st.levelId = lv; st.level = lv ? lvNameById(lv) : (st.level || "");
  st.status = val("#tse_status", "نشط");
  st.active = st.status === "نشط";
  return Promise.resolve(persistSet("students", st)).then(ok => {
    if (!ok) {
      _keys.forEach(k => { if (Object.prototype.hasOwnProperty.call(_prev, k)) st[k] = _prev[k]; else delete st[k]; });
      mount();
      return false;
    }
    if (lvChg) stuAdoptLevel(st);
    closeModal();
    showToast("حُفظت بياناتُ «" + nm + "»", "success");
    mount();
    return true;
  });
};

window.tstuMove = function () {
  const st = tstuStudent();
  if (!st) return;
  if (!teacherCan("moveStudent")) {
    showToast("صلاحيةُ نقل الطالب غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  const mine = (tchMyCircles())
    .filter(c => String(c.id) !== String(st.circleId || ""));
  openModal("نقل الطالب", esc(st.name || ""),
    mine.length
      ? `<div class="form-grid">
          <div class="field full"><label>إلى حلقة</label>
            <select id="tsm_to">${mine.map(c =>
              `<option value="${jsAttr(c.id)}">${esc(c.name || "—")}</option>`).join("")}</select></div>
          <div class="field full"><label>السبب</label>
            <input id="tsm_why" placeholder="اختياري — يُسجَّل في سجلّ النقل"></div>
        </div>
        ${noteCard("النقلُ بين حلقاتك وحدَها، ويُسجَّل في سجلّ النقل باسمك.")}`
      : noteCard("لا حلقةَ أخرى في نطاقك يُنقل إليها."),
    mine.length
      ? `<button class="btn btn-primary" onclick="window.tstuMoveDo()">نقل</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`
      : `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

/* خطوةُ التأكيد قبل النقل: تُسمّي الطالبَ وما يُنقل منه وإليه، كما نصّت
   المواصفات. وكان النقلُ يقع بالضغطة الأولى بلا أن يُعرض ما سيتغيّر. */
window.tstuMoveDo = function (confirmed) {
  const st = tstuStudent();
  if (!st) return;
  if (!teacherCan("moveStudent")) {
    showToast("صلاحيةُ نقل الطالب غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  const to = val("#tsm_to", "");
  const c = (cur("circles") || []).find(x => String(x.id) === String(to));
  if (!c) { showToast("اختر الحلقة", "warn"); return; }
  const from = st.circle || "";
  const why0 = (val("#tsm_why") || "").trim();

  if (!confirmed) {
    openModal("تأكيد نقل الطالب", esc(st.name || ""),
      noteCard(`هل أنت متأكد من نقل <strong>${esc(st.name || "")}</strong>
        من حلقة <strong>${esc(from || "—")}</strong>
        إلى حلقة <strong>${esc(c.name || "—")}</strong>؟`) +
      `<input type="hidden" id="tsm_to" value="${jsAttr(to)}">
       <input type="hidden" id="tsm_why" value="${jsAttr(why0)}">`,
      `<button class="btn btn-danger" onclick="window.tstuMoveDo(1)">تأكيد النقل</button>
       <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
    return;
  }
  /* وسعةُ الحلقة تُحترم في النقل كذلك */
  if (circleCapBlock(c.id, st.id)) {
    try { closeModal(); } catch (e) { softFail("tstuMoveDo", e); }
    return;
  }
  /* (٤٨٠) النقلُ بعد ردّ الخادم: كان «نُقل» يظهر ويُكتب سجلُّ النقل ويُنبَّه المعلّمُ الجديد
     ولو رُفض الحفظ، ويبقى الطالبُ في الشاشة بحلقته الجديدة. تُحفظ الحقولُ لتُعاد إن رُفض */
  const _keys = ["circleId", "circle", "teacher", "teacherId", "mosqueId", "mosque", "complexId", "circleIds"];
  const _prev = {}; _keys.forEach(k => { if (Object.prototype.hasOwnProperty.call(st, k)) _prev[k] = Array.isArray(st[k]) ? st[k].slice() : st[k]; });
  const _why = val("#tsm_why");
  stuCircleSwap(st, st.circleId, c.id);
  st.circleId = String(c.id);
  st.circle = c.name || "";
  stuTeacherFromCircle(st, c);   /* (٧٥٠) */
  if (c.mosqueId) { st.mosqueId = c.mosqueId; st.mosque = c.mosque || st.mosque || ""; }
  if (c.complexId != null) st.complexId = c.complexId;
  return Promise.resolve(persistSet("students", st)).then(ok => {
  if (!ok) {
    _keys.forEach(k => { if (Object.prototype.hasOwnProperty.call(_prev, k)) st[k] = _prev[k]; else delete st[k]; });
    mount();
    return false;
  }
  stuMoveFollow(st);

  /* سجلُّ النقل: بالشكل الذي تكتبه شاشةُ الترحيل — طالبٌ وسببٌ وفاعل */
  try {
    const u = (STATE && STATE.user) || {};
    const log = {
      id: "mv" + Date.now(), kind: "students",
      studentId: String(st.id), student: st.name || "",
      from: from, to: c.name || "", count: 1,
      reason: _why || "نقلٌ من تطبيق المعلم",
      by: u.name || u.email || "", ts: Date.now(), date: todayISO(),
      mosqueId: st.mosqueId || "", complexId: st.complexId != null ? st.complexId : "",
      termId: activeTermId()
    };
    if (!Array.isArray(DB.moveLog)) DB.moveLog = [];
    DB.moveLog.push(log);
    persistSet("moveLog", log);
  } catch (e) { softFail("tstuMoveDo", e); }

  /* ومعلّمُ الحلقة الجديدة يُنبَّه: طالبٌ أُضيف إلى حلقته */
  try {
    if (c.teacherId) notifyUser(c.teacherId, "studentAdded",
      "نُقل الطالبُ «" + (st.name || "") + "» إلى حلقة «" + (c.name || "") + "».");
  } catch (e) { softFail("tstuMoveDo", e); }

  closeModal();
  showToast("نُقل «" + (st.name || "") + "» إلى " + (c.name || ""), "success");
  mount();
  return true;
  });
};

/* =========================================================================
   إعداداتُ المعلم — النافذةُ الرابعةُ في شريطه
   -------------------------------------------------------------------------
   «تظهر فيها بياناتُ المعلم: الاسمُ والبياناتُ الأساسيةُ وبياناتُ الحساب
   والصورةُ الشخصية»، والصورةُ بصلاحية editPhoto، وتغييرُ كلمة المرور
   بصلاحية changePass، وتسجيلُ الخروج. وكان المعلّمُ يُفتح له شاشةُ
   إعدادات الإدارة ولا يرى فيها من بياناته شيئاً.
   ========================================================================= */
function teacherSettings() {
  const u = (STATE && STATE.user) || {};
  const t = myTeacherRecord();
  const canPhoto = teacherCan("editPhoto");
  const canPass  = teacherCan("changePass");

  if (!t) {
    return `<div class="page">${pageHead("الإعدادات", esc(u.name || ""))}
      <div class="card">${emptyState("لم يُربط حسابك بسجلّ معلّم",
        "راجع الإدارة لربط حسابك، فتظهر بياناتُك هنا.")}</div>
      <div class="card" style="margin-top:12px">
        <div class="tst-tools"><button type="button" class="tst-tool"
          onclick="window.tchLogout()">تسجيل الخروج</button></div>
      </div></div>`;
  }

  const c = (cur("circles") || []).find(x => String(x.id) === String(t.circleId || ""));
  const rows = [
    ["الاسم", t.name || "—"],
    ["رقم الجوال", t.phone || "—"],
    ["رقم الهوية", t.idNo || "—"],
    ["المؤهل", t.qual || "—"],
    ["التخصص", t.spec || "—"],
    ["تاريخ المباشرة", t.startDate || "—"],
    ["المسجد", t.mosque || "—"],
    ["الحلقة", (c && c.name) || t.circle || "—"],
    ["الحالة", t.status || (t.active === false ? "متوقف" : "نشط")]
  ].map(([k, v]) => `<div class="tsg-row"><span>${esc(k)}</span>
      <strong>${esc(String(v))}</strong></div>`).join("");

  const acc = [
    ["اسم المستخدم", t.username || u.email || "—"],
    ["الدور", "معلّم"]
  ].map(([k, v]) => `<div class="tsg-row"><span>${esc(k)}</span>
      <strong dir="auto">${esc(String(v))}</strong></div>`).join("");

  return `<div class="page">
    ${/* بطاقةُ المعلّم أُخرجت من هنا بطلبٍ صريح: يكفي قسمُ «الصورة الشخصية»
          أسفلَه. ودالّتُها teacherProfileCard باقيةٌ في مكانها دون نداء،
          وأرقامُه في القائمة الجانبية تحت اسمه. */ ""}
    ${pageHead("الإعدادات", esc(t.name || ""))}

    <div class="card">
      <div class="section-head"><h3>الصورة الشخصية</h3></div>
      <div class="tsg-photo">
        <div class="tsg-ava">${t.photo
          ? `<img src="${esc(t.photo)}" alt="">`
          : `<span>${initials(t.name)}</span>`}</div>
        ${canPhoto ? `<div class="tst-tools">
          <button type="button" class="tst-tool"
            onclick="document.getElementById('tsg_input').click()">${t.photo ? "تغيير الصورة" : "إضافة صورة"}</button>
          ${t.photo ? `<button type="button" class="tst-tool"
            onclick="window.pfClear('teachers','${jsAttr(t.id)}')">إزالة</button>` : ""}
        </div>
        <input type="file" id="tsg_input" accept="image/*" style="display:none"
          onchange="window.pfPick(this, 'teachers', '${jsAttr(t.id)}')">`
        : noteCard("تغييرُ الصورة غيرُ مسموحٍ لحسابك — من الإدارة.")}
      </div>
    </div>

    <div class="card" style="margin-top:12px">
      <div class="section-head"><h3>البيانات الأساسية</h3></div>
      <div class="tsg-list">${rows}</div>
      ${noteCard("تعديلُ هذه البيانات من الإدارة — وما تراه هنا هو المحفوظُ في سجلّك.")}
    </div>

    <div class="card" style="margin-top:12px">
      <div class="section-head"><h3>بيانات الحساب</h3></div>
      <div class="tsg-list">${acc}</div>
      <div class="tst-tools" style="margin-top:10px">
        ${canPass ? `<button type="button" class="tst-tool"
          onclick="window.tchPassReset()">${ic("lock", 15)} تغيير كلمة المرور</button>` : ""}
        <button type="button" class="tst-tool tsg-out"
          onclick="window.tchLogout()">تسجيل الخروج</button>
      </div>
      ${canPass ? "" : noteCard("تغييرُ كلمة المرور غيرُ مسموحٍ لحسابك — راجع الإدارة.")}
    </div>
  </div>`;
}

/* تغييرُ كلمة المرور: رابطُ تعيينٍ إلى بريد الحساب — لا كلمةَ مرورٍ تُكتب
   في الشاشة، ولا تُحفظ في سجلّ. ومن لا بريدَ له يُحوَّل إلى صفحة الاستعادة
   بالجوال (reset.html) وهي القائمةُ في المشروع. */
window.tchPassReset = function () {
  if (!teacherCan("changePass")) {
    showToast("صلاحيةُ تغيير كلمة المرور غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }
  const u = (STATE && STATE.user) || {};
  const t = myTeacherRecord();
  const mail = String(u.email || (t && t.username) || "");
  const real = mail && mail.indexOf("@mirath.id") < 0;

  openModal("تغيير كلمة المرور", esc(mail || ""),
    real
      ? noteCard("يُرسل رابطُ تعيين كلمة مرورٍ جديدةٍ إلى <b>" + esc(mail) +
          "</b>. افتح الرابطَ من بريدك واختر كلمةً جديدة.")
      : noteCard("حسابُك بلا بريدٍ حقيقيّ، فالتغييرُ يكون بالتحقّق من جوالك " +
          "في صفحة <b>استعادة كلمة المرور</b>."),
    real
      ? `<button class="btn btn-primary" onclick="window.tchPassSend()">إرسال الرابط</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`
      : `<button class="btn btn-primary" onclick="window.open('/reset.html','_blank')"
            >فتح صفحة الاستعادة</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.tchPassSend = function () {
  const u = (STATE && STATE.user) || {};
  const t = myTeacherRecord();
  const mail = String(u.email || (t && t.username) || "");
  const a = window.__auth;
  if (!a || typeof a.sendPasswordResetEmail !== "function") {
    showToast("خدمةُ البريد غير متاحة الآن — استعمل صفحة الاستعادة", "warn"); return;
  }
  a.sendPasswordResetEmail(mail)
    .then(function () {
      closeModal();
      showToast("أُرسل الرابطُ إلى " + mail, "success");
      try { notifyUser(u.id || u.uid, "passChanged",
        "طُلب رابطُ تعيين كلمة مرورٍ جديدةٍ لحسابك."); } catch (e) { softFail("tchPassSend", e); }
    })
    .catch(function (e) {
      showToast("تعذّر الإرسال: " + ((e && e.message) || ""), "warn");
    });
};

window.tchLogout = function () {
  const a = window.__auth;
  const go2 = function () {
    /* مفاتيحُ الجلسة تُمسح كلُّها لا «__nav» وحدَه: الخروجُ يُبقي التبويبَ
       مفتوحاً، فكان سياقُ المنشأة والفلاترُ ومعرّفاتُ النقل تبقى لمن يدخل
       بعده في الجهاز نفسِه. والتفضيلاتُ (السمةُ وحالُ القوائم) لا تُمسّ:
       ليست بياناتِ أحد. */
    ["__nav", "__facCtx", "__facView", "__mqFilter", "__moveIds"]
      .forEach(function (k) { try { sessionStorage.removeItem(k); } catch (e) { softFail("go2", e); } });
    location.href = "/login.html";
  };
  if (a && typeof a.signOut === "function") a.signOut().then(go2).catch(go2);
  else go2();
};

/* =========================================================================
   بطاقاتُ حلقات المعلّم — صدرُ لوحته
   -------------------------------------------------------------------------
   تنصُّ الوثيقةُ على أن يرى المعلّمُ بعد دخوله حلقاتِه الموكّلةَ إليه وحدَها،
   شرائطَ فيها: اسمُ الحلقة واسمُ المجمّع وشعارُها وعددُ طلابها ومؤشّرُ
   إنجازها وزرُّ إعداداتها.

   والحلقاتُ تُقرأ من cur("circles") وهي مصفّاةٌ بنطاق الحساب أصلاً، ثمّ
   تُحصر في حلقاته بـ myCircles — فلا يرى حلقةَ غيره ولو كانت في مسجده.
   ========================================================================= */
function tchMyCircles() {
  const list = cur("circles") || [];
  

  /* myCircles يُرجع { ids, names } مجموعتَي Set — لا مصفوفتين */
  let mine = null;
  try { mine = myCircles(); } catch (e) { return list; }
  if (!mine || !mine.ids) return list;

  const has = (set, v) => !!(set && typeof set.has === "function" && set.has(String(v)));
  return list.filter(c => has(mine.ids, c.id) || has(mine.names, c.name || ""));
}

/* نسبةُ إنجاز الحلقة: ما سُمِّع من واجبات اليوم فيها */
function tchCirclePct(cid) {
  const studs = (cur("students") || []).filter(s => String(s.circleId || "") === String(cid)
                                                 && s.status !== "متوقف");
  if (!studs.length) return 0;
  const map = attMap(todayISO(), String(cid));
  const done = studs.filter(s => map[String(s.id)]).length;
  return Math.round(done / studs.length * 100);
}

/* =========================================================================
   لوحةُ المعلّم بالتصميم المطلوب: إحصائيّاتٌ ثلاث، ثمّ الحلقات بتبويبَيها
   وبطاقاتها كما في الصورة — اسمٌ ووسمٌ وترسٌ، وصفوفُ معلوماتٍ بأيقوناتها،
   ومؤشّرُ إنجازٍ بشريطه، وزرّا «اختبارات الطلاب» و«تقارير الطلاب».
   ========================================================================= */
const TDASH = { tab: "mine" };
window.tdashTab = function (k) { TDASH.tab = String(k || "mine"); mount(); };

/* إحصائيّاتُ صدر اللوحة — كلُّها محسوبةٌ من سجلّات المشروع لا مقدَّرة */
function tdashStats() {
  const mine = tchMyCircles() || [];
  const cids = new Set(mine.map(c => String(c.id)));

  const kids = (cur("students") || []).filter(s => s &&
    s.status !== "متوقف" && cids.has(String(s.circleId || ""))).length;

  const sid = tchStaffId();
  /* (C8) أيّامُ الحضور: الحاضرُ والمتأخّر وحدهما — كان يومُ الغياب يُعدّ يومَ حضور */
  const days = new Set((cur("attendance") || []).filter(a => a && a.staffId &&
    String(a.staffId) === String(sid) && (a.status === "حاضر" || a.status === "متأخر"))
    .map(a => String(a.date || ""))).size;

  /* أوجهُ الحفظ: ما اعتُمد في تسميع حلقاته من واجبات الحفظ وحدَها */
  const faces = (cur("recitations") || []).filter(r => r &&
    cids.has(String(r.circleId || "")) &&
    String(r.kind || "").indexOf("حفظ") > -1)
    .reduce((n, r) => n + (Number(r.faces) || 0), 0);

  return [
    ["أيام الحضور",   days,  "attend"],
    ["أوجه الحفظ",    faces, "book"],
    ["عدد الطلاب/ات", kids,  "users"]
  ].map(([h, v, i]) => `<div class="tds-card">
      <span class="tds-ico">${ic(i, 17)}</span>
      <span class="tds-lbl">${esc(h)}</span>
      <b class="tds-num">${toArabicDigits(v)}</b>
    </div>`).join("");
}

/* وسمُ الحلقة: نوعُها إن ضُبط، وإلا وقتُها */
function tcCircleTag(c) {
  if (c && c.type) return String(c.type);
  if (c && c.start) return String(c.start) + (c.end ? " — " + c.end : "");
  return "";
}

function tchCircleCards() {
  const mine = tchMyCircles() || [];
  const all  = cur("circles") || [];

  /* رُفع تبويبا «حلقاتي» و«جميع الحلقات» بطلبٍ صريح: تظهر حلقاتُ نطاق
     الحساب كلُّها في اللوحة بلا أزرارِ تبويب. والقائمةُ اتّحادُ الاثنتين
     بلا تكرار، فلا تسقط حلقةٌ كانت تظهر في أحدهما.

     و TDASH و window.tdashTab وتنسيقُ التبويبين باقيةٌ في مكانها ولم
     تُحذف — رُفع رسمُها وحدَه. */
  const seen = {};
  const list = all.concat(mine).filter(c => {
    const k = String((c && c.id) || "");
    if (!k || seen[k]) return false;
    seen[k] = 1; return true;
  });
  const isMine = c => mine.some(x => String(x.id) === String(c.id));

  if (!list.length) {
    return `<div class="tc-wrap">${noteCard("لا حلقاتٍ في نطاق حسابك.")}</div>`;
  }

  const cards = list.map(c => {
    const n   = (cur("students") || []).filter(s => String(s.circleId || "") === String(c.id)
                                                 && s.status !== "متوقف").length;
    const pct = tchCirclePct(c.id);
    const fac = c.mosque || complexName(c.complexId) || "—";
    const tag = tcCircleTag(c);
    const own = isMine(c);

    return `<article class="tc-card" onclick="if(!event.target.closest('button')) window.tchOpenCircle('${jsAttr(c.id)}')">
      <div class="tc-head">
        <div class="tc-ttl">
          <strong>${esc(c.name || "—")}</strong>
          ${tag ? `<span class="tc-tag">${esc(tag)}</span>` : ""}
        </div>
        <button type="button" class="tc-gear" title="إعدادات الحلقة"
          onclick="window.tchCircleInfo('${jsAttr(c.id)}')">${ic("settings", 17)}</button>
      </div>

      <div class="tc-body">
        <div class="tc-rows">
          <div class="tc-row">${ic("mosque", 15)}<span>${esc(fac)}</span></div>
          <div class="tc-row">${ic("users", 15)}<span>${toArabicDigits(n)} طالب</span></div>
          <div class="tc-row tc-row-pct">${ic("check", 15)}<span>مؤشر الإنجاز</span>
            <i class="tc-bar"><b style="width:${pct}%"></b></i>
            <em>${toArabicDigits(pct)}٪</em></div>
        </div>
        <div class="tc-logo">${c.photo
          ? `<img src="${esc(c.photo)}" alt="">`
          : ic("book", 24)}</div>
      </div>

      ${own ? `<div class="tc-acts">
        <button type="button" class="tc-b ghost" data-action="nav" data-page="exams">اختبارات الطلاب</button>
        <button type="button" class="tc-b fill" data-action="nav" data-page="report">تقارير الطلاب</button>
      </div>` : ""}
    </article>`;
  }).join("");

  return `<div class="tc-wrap"><div class="tc-grid">${cards}</div></div>`;
}


/* إعداداتُ الحلقة كما يراها المعلّم — عرضٌ لا تعديل، والتعديلُ من الإدارة */

/* شروطُ شارات الحلقة — يضعها معلّمُها إن أذنت له الإدارة (badgeRules).
   تُحفظ في سجلّ الحلقة، فتسري على طلابها وحدَهم. */
window.tchBadgeRules = function (id) {
  const c = (cur("circles") || []).find(x => String(x.id) === String(id));
  if (!c) { showToast("الحلقة غير موجودة", "warn"); return; }
  if (!teacherCan("badgeRules")) {
    showToast("وضعُ شروط الشارات غيرُ مفعَّلٍ لحسابك", "warn"); return;
  }
  /* الشروطُ نفسُها التي يضبطها مديرُ النظام — يضيّقها المعلّمُ لحلقته */
  const d = badgeCfg({ circleId: c.id });
  const rows = BADGE_RULES.map(r => `<tr>
      <td><strong>${esc(r.h)}</strong>
        <div class="muted" style="font-size:11.5px">${esc(r.d)}</div></td>
      <td><label class="sy-sw"><input type="checkbox" id="bg_on_${r.k}"
        ${d[r.k].on ? "checked" : ""}><span></span></label></td>
      <td><input class="bdg-days" id="bg_d_${r.k}" type="number" min="1" max="31"
        value="${esc(String(d[r.k].days))}"></td>
    </tr>`).join("");

  openModal("شروط شارات الحلقة", esc(c.name || ""),
    `${noteCard("أسماءُ الشارات ومتطلّباتُها تضعها الإدارةُ في مكتبة الشارات. وما تضعه هنا شرطٌ لحلقتك وحدَها، و«المدّة» أيامٌ متتالية.")}
     <div class="pt-wrap"><table class="ptable">
       <thead><tr><th>الشرط</th><th>مفعَّل</th><th>المدّة (أيام)</th></tr></thead>
       <tbody>${rows}</tbody></table></div>
     <div class="form-grid" style="margin-top:12px">
       <div class="field full"><label>شرطٌ إضافيٌّ يراه الطالب (اختياريّ)</label>
         <input id="bg_note" maxlength="90"
           placeholder="مثال: إتمامُ حفظ جزءٍ كاملٍ في الشهر"
           value="${esc(String(d.note || ""))}"></div>
     </div>`,
    `<button class="btn btn-primary" onclick="window.tchBadgeSave('${jsAttr(id)}')">${
      ic("check", 16)} حفظ الشروط</button>
     <button class="btn btn-ghost" onclick="window.tchBadgeClear('${jsAttr(id)}')">${
      ic("refresh", 15)} العودة لشروط الإدارة</button>`);
};

window.tchBadgeSave = function (id) {
  if (!teacherCan("badgeRules")) {
    showToast("وضعُ شروط الشارات غيرُ مفعَّلٍ لحسابك", "warn"); return;
  }
  const c = (cur("circles") || []).find(x => String(x.id) === String(id));
  if (!c) return;
  const num = (id, dflt) => {
    const v = Math.round(Number((document.getElementById(id) || {}).value));
    return isFinite(v) ? Math.max(1, Math.min(31, v)) : dflt;
  };
  const rules = { note: String(val("#bg_note") || "").trim().slice(0, 90) };
  BADGE_RULES.forEach(r => {
    rules[r.k] = { on: !!(document.getElementById("bg_on_" + r.k) || {}).checked,
                   days: num("bg_d_" + r.k, BADGE_DEFAULTS[r.k].days) };
  });
  rules.minDays = rules.att.days;
  c.badgeRules = rules;
  /* حقلُ الشروط وحدَه: هو ما تجيزه القواعدُ للمعلّم في سجلّ حلقته (٤٣٠) */
  Promise.resolve(persistPatch("circles", c, ["badgeRules"])).then(ok => {
    if (ok === false) return;
    closeModal();
    showToast("حُفظت شروطُ شارات " + (c.name || "الحلقة"), "success");
    mount();
  });
};

window.tchBadgeClear = function (id) {
  if (!teacherCan("badgeRules")) return;
  const c = (cur("circles") || []).find(x => String(x.id) === String(id));
  if (!c) return;
  c.badgeRules = null;
  Promise.resolve(persistPatch("circles", c, ["badgeRules"])).then(ok => {
    if (ok === false) return;
    closeModal();
    showToast("عادت حلقتُك إلى شروط الإدارة", "success");
    mount();
  });
};

window.tchCircleInfo = function (id) {
  const c = (cur("circles") || []).find(x => String(x.id) === String(id));
  if (!c) { showToast("الحلقة غير موجودة", "warn"); return; }

  const fac = c.mosque || complexName(c.complexId) || "—";
  const days = Array.isArray(c.days) ? c.days.join(" · ") : String(c.days || "—");
  const rows = [
    ["اسم الحلقة", c.name || "—"],
    ["المجمّع أو المسجد", fac],
    ["المعلم المسؤول", c.teacher || "—"],
    ["أيام الحلقة", days || "—"],
    ["وقت الحلقة", (c.start || "—") + " — " + (c.end || "—")],
    ["نوع الحلقة", c.type || "—"],
    ["عدد الطلاب", toArabicDigits((cur("students") || []).filter(s =>
      String(s.circleId || "") === String(c.id) && s.status !== "متوقف").length)],
    ["الحالة", c.status || "—"]
  ];

  openModal("إعدادات الحلقة", esc(c.name || ""),
    `<div class="tc-info">${rows.map(r => `<div class="tc-irow">
      <span>${esc(r[0])}</span><strong>${esc(String(r[1]))}</strong></div>`).join("")}
     </div>
     ${noteCard("هذه بياناتُ حلقتك كما ضبطتها الإدارة. لتعديلها راجع مدير المسجد.")}`,
    `${(teacherCan("badgeRules"))
      ? `<button class="btn btn-primary"
          onclick="closeModal(); window.tchBadgeRules('${jsAttr(id)}')">${
          ic("trophy", 16)} شروط الشارات</button>` : ""}
     <button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

function teacherDashboard() {
  const students = inWorkCircle(cur("students"));
  const circles  = cur("circles");
  const map      = attMap(todayISO(), attCircle());
  const total    = students.length;

  const n   = s => students.filter(x => (map[String(x.id)] || {}).status === s).length;
  const pct = v => total ? Math.round(v / total * 100) : 0;

  const present = n("حاضر"), late = n("متأخر"), excused = n("مستأذن"), absent = n("غائب");
  const marked  = students.filter(s => map[String(s.id)]).length;
  const left    = total - marked;

  /* ---- بطاقة الحضور — نفس مكوّن لوحة التحكم ---- */
  const attRows = [
    { cls: "att-present", ico: "check", label: "الحضور", num: present, pct: pct(present), head: true },
    { cls: "att-late",    ico: "eye",   label: "التأخير", num: late,    pct: pct(late) },
    { cls: "att-excused", ico: "eye",   label: "مستأذن",  num: excused, pct: pct(excused) },
    { cls: "att-absent",  ico: "x",     label: "غياب",    num: absent,  pct: pct(absent) }
  ].map(attRowHtml).join("");

  /* ---- بطاقات الأعداد — قابلة للضغط تنقل لصفحتها ---- */
  const cards = [
    { tint: "t-green",  icon: "grid",   num: circles.length, label: "حلقاتي",     page: "today" },
    { tint: "t-purple", icon: "users",  num: total,          label: "طلابي",      page: "today" },
    { tint: "t-amber",  icon: "attend", num: left > 0 ? left : 0, label: "لم يُسجَّل", page: "attendance" },
    { tint: "t-blue",   icon: "clock",  num: cur("delays").length, label: "متأخرات", page: "delays" }
  ].map(f => factCardHtml(f, "الانتقال إلى " + f.label)).join("");

  /* ---- حلقة الإنجاز — نسبة اكتمال تحضير اليوم ---- */
  const achievement = total ? Math.round(marked / total * 100) : 0;
  const donut = `<div class="donut-wrap">
    ${donutSvg(achievement, (achievement) + "%")}
    <div class="donut-label">تحضير اليوم</div>
  </div>`;

  /* ---- تنبيه الحالة ----
     أُخرج من اللوحة بطلبٍ صريح وصار تنبيهاً في جرس التنبيهات
     (tchAttNotif)، فلم يُحذف خبرُه بل انتقل موضعُه. */
  const banner = "";

  /* ---- الحلقات ---- */
  const circleRows = circles.length ? circles.map(c => {
    const inC = students.filter(s =>
      String(s.circleId || "") === String(c.id) || String(s.circle || "") === String(c.name || ""));
    const done = inC.filter(s => map[String(s.id)]).length;
    const p = inC.length ? Math.round(done / inC.length * 100) : 0;
    return `<div class="face-row">
      <span class="face-name">${esc(c.name || "—")}</span>
      <div class="face-bar">${progressRow(p, p === 100 ? "green" : "blue")}</div>
      <span class="face-val">${done} / ${inC.length}</span>
    </div>`;
  }).join("")
    : `<div class="muted" style="padding:14px;text-align:center">لا توجد حلقات مسندة لحسابك. راجع الإدارة.</div>`;

  /* ---- طلاب لم يُسجَّلوا بعد ---- */
  const pending = students.filter(s => !map[String(s.id)]);
  const pendingRows = pending.length
    ? pending.slice(0, 8).map(s => `<div class="list-row">
        <div class="mini-avatar">${initials(s.name)}</div>
        <div style="flex:1"><strong style="font-size:13.5px">${esc(s.name)}</strong>
          <div class="muted" style="font-size:12px">${esc(s.circle || "—")}</div></div>
        <button class="btn btn-primary btn-sm" data-action="att-set"
          data-student="${esc(String(s.id))}" data-status="حاضر">${ic("check", 15)} حاضر</button>
      </div>`).join("") + (pending.length > 8
        ? `<div class="muted" style="padding:12px;text-align:center">و${pending.length - 8} طالباً آخرين — افتح صفحة التحضير</div>` : "")
    : `<div class="muted" style="padding:14px;text-align:center">لا أحد متبقٍّ — اكتمل تحضير اليوم.</div>`;

  return `<div class="page">
    ${/* اللوحةُ بالتصميم المطلوب: ترويسةٌ خضراء، ثمّ الإحصائيات، ثمّ الحلقات.
          وما كان تحتها (صفوفُ الحضور وبطاقاتُ الأعداد وحلقةُ الإنجاز وقائمةُ
          «لم يُسجَّل») رُفع من الرسم ودوالُّه باقيةٌ في مكانها. */ ""}
    <div class="tds-top"><span class="tds-ttl">${ic("grid", 19)} حلقاتي</span></div>
    ${teacherWelcome() ? `<div class="tc-welcome">${ic("chat", 18)}
      <span>${esc(teacherWelcome())}</span></div>` : ""}

    <h3 class="tds-h">الإحصائيات</h3>
    <div class="tds-grid">${tdashStats()}</div>

    <h3 class="tds-h">الحلقات</h3>
    ${/* خانةُ التنبيهات أُلغيت من اللوحة بطلبٍ صريح، وزرُّ التحضير انتقل إلى
          الشريط العلويّ بجوار جرس التنبيهات (tchTopCheckBtn). ودالّةُ
          tchNotifBox باقيةٌ في مكانها دون نداء. */ ""}
    ${/* بطاقةُ المعلّم نُقلت من اللوحة إلى شاشة «الإعدادات» بطلبٍ صريح،
          فلم تُحذف. وأرقامُه في القائمة الجانبية تحت اسمه. */ ""}
    ${tchCircleCards()}
  </div>`;
}

function teacherToday() {
  const map = attMap(todayISO(), attCircle());
  const cards = inWorkCircle(cur("students")).map(s => {
    const rec = map[String(s.id)];
    const badge = rec
      ? `<span class="chip ${ATT_TINT[rec.status] || ""}">${esc(rec.status)}</span>`
      : `<span class="chip">لم يُسجَّل</span>`;
    return `<div class="card">
      <div style="display:flex;gap:10px;align-items:center;margin-bottom:11px">
        <div class="mini-avatar" style="width:40px;height:40px">${initials(s.name)}</div>
        <div style="flex:1">
          <strong style="font-size:14.5px">${esc(s.name)}</strong>
          <div class="muted" style="font-size:12px">${esc(s.circle || "—")}</div>
        </div>
        ${badge}
      </div>
      <div class="row-actions">
        <button class="btn btn-ghost btn-sm" data-action="nav" data-page="attendance">${ic("attend", 15)} التحضير</button>
        <button class="btn btn-primary btn-sm" data-action="nav" data-page="recite">${ic("pen", 15)} تسجيل التسميع</button>
      </div>
    </div>`;
  }).join("");
  return `<div class="page">
    ${pageHead("حلقة اليوم", "بطاقات طلاب حلقاتك لجلسة اليوم")}
    ${workCircleBar(true)}
    ${cards ? `<div class="grid g-3 stagger">${cards}</div>`
            : `<div class="card">${emptyState("لا يوجد طلاب", "راجع الإدارة لإسناد حلقة لحسابك.")}</div>`}
  </div>`;
}

/* =========================================================================
   التحضير: يوم الحلقة · الدوام الجزئي · وقت الحضور ومقداره
   -------------------------------------------------------------------------
   كانت شاشة التحضير لا تقرأ أيام الحلقة ولا نوع دوام الطالب:
     • تُحضَّر حلقةٌ تعمل الأحد والثلاثاء يومَ الجمعة بلا تنبيه.
     • «دوام جزئي» يُخزَّن ويُعرض في أربعة مواضع، وصفر ذكر له هنا — فيُطلب
       تحضير الطالب كل يوم، ويُحسب غائباً في يوم ليس من أيامه أصلاً.
     • حالة «متأخر» بلا مقدار: خمس دقائق أم ساعة؟ و ts وقتُ الحفظ لا وقتُ
       وصول الطالب، فلا تُقاس بوقت بداية الحلقة.
   ========================================================================= */

/* اسم يوم التاريخ بالعربية — الفهرس في JS يبدأ بالأحد */
const JS_DAY_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function dayNameOf(dateISO) {
  const d = new Date(String(dateISO) + "T00:00:00");
  return isNaN(d.getTime()) ? "" : JS_DAY_AR[d.getDay()];
}

/* أيام الحلقة التي ينتمي إليها الطالب */
/* أيامُ حلقة الطالب — تُقرأ من السجلّ لا من المصفّاة
   «في الإدارة جايبلي إنّ اليوم يوم دوامه، وفي المعلّم إنّه ليس يوم دوامه»:
   كانت تُقرأ عبر cur("circles")، وهي مصفّاةٌ بنطاق المنشأة. فحلقةٌ بلا
   بصمةِ مسجدٍ أو مجمّع تسقط عن حسابٍ وتبقى لآخر، فتعود الأيامُ فارغةً عند
   الأوّل — و isDutyDay لا تمنع على فراغٍ فتقول «يوم دوامه» — ويراها
   الثاني فيقول «ليس يومَه». والطالبُ مرَّ بالتصفية قبل السؤال عن أيامه. */
function studentCircleDays(st) {
  const all = dbArr("circles");
  const c = all.find(x => x &&
    (String(x.id) === String(st.circleId) ||
     (!st.circleId && String(x.name) === String(st.circle))));
  return c ? daysToArray(c.days) : [];
}

/* =========================================================================
   أيامُ دوام الطالب — مصدرٌ واحدٌ يُعرض ويُحكَم به
   -------------------------------------------------------------------------
   «في الإدارة جايبلي إنّ أيام دوامه اليوم وفي المعلّم إنّه ليس يوم دوامه،
   هناك تضاربٌ في البيانات».

   وكان التضاربُ حقيقياً: بطاقةُ الإدارة فيها «أيام الخطة الأسبوعية»، تُحفظ
   أزرارُها في st.plan.days (انظر out.plan.days عند الحفظ) وتُعرض منها —
   و isDutyDay لا تقرؤها ألبتّة، إنّما تحكم بأيام الحلقة. فيضع المديرُ
   للطالب أياماً ويراها مثبَّتةً في بطاقته، ويقول المحرّكُ «ليس يومَ دوامه»
   لأنّ حلقتَه لا تدوم فيه.

   فصار الحكمُ والعرضُ من دالّةٍ واحدة، بهذا الترتيب:
     ١) أيامُ خطته المحفوظةُ في البطاقة إن كانت — وهي اختيارُ الإدارة له.
     ٢) أيامُه هو إن كان «دوام جزئي» — كما كان.
     ٣) أيامُ حلقته — كما كان.
     ٤) فإن خلت كلُّها: لا يُمنع التحضيرُ بناءً على فراغ — كما كان.

   ولم يُقرأ st.days للدوام الكامل عمداً: يُكتب عند الإضافة «يومياً» أو
   أيامَ الحلقة وقتَها، فلو حُكم به لصار كلُّ يومٍ يومَ دوامٍ لمن أُضيف
   بـ«يومياً» — وهو خلافُ ما تقوله حلقتُه اليوم.
   ========================================================================= */
function stuDutyDays(st) {
  if (!st) return [];
  const pd = (st.plan || {}).days;
  const own = Array.isArray(pd) ? daysToArray(pd) : [];
  /* (٦٦٩) «أضفتُ دواماً يومياً فوصل لكلّ الطلاب إلّا بعضَهم، فأحدّده لهم يدوياً»: من حُفظت
     بطاقتُه قبلُ حمل أيامَ حلقته القديمة مثبّتةً في plan.days، فلا يتبع حلقتَه إذا تغيّرت.
     فالدوامُ الكاملُ يتبع أيامَ حلقته دائماً — والأيامُ الخاصّةُ للدوام الجزئي وحده.
     (فإن لم يكن للحلقة أيامٌ بقيت أيامُه المحفوظة كما كانت.) */
  if (String(st.attType) === "دوام جزئي") {
    if (own.length) return own;
    const d = daysToArray(st.days);
    if (d.length) return d;
    return studentCircleDays(st);
  }
  /* (٦٧٥) «الدوامُ الكامل تكون له أيامُ الأسبوع كاملة»: لا أيامُ حلقته ولا أيامٌ محفوظة —
     الأسبوعُ كلُّه. (إجازاتُ الحلقة تبقى تُحترم في موضعها: isHoliday.) */
  return WEEK_DAYS.slice();
}

function isDutyDay(st, dateISO) {
  const day = dayNameOf(dateISO);
  if (!day) return true;
  const d = stuDutyDays(st);
  /* بلا أيامٍ محدَّدة: لا نمنع التحضير بناءً على فراغ */
  return d.length ? d.indexOf(day) > -1 : true;
}

/* مقدار التأخير بالدقائق من وقت بداية الحلقة */
function lateMinutesOf(st, timeHHMM, dateISO) {
  const c = (cur("circles") || []).find(x =>
    String(x.id) === String(st.circleId) ||
    (!st.circleId && String(x.name) === String(st.circle)));
  if (!c || !timeHHMM) return 0;

  /* الوقت المحسوب من الأذان إن رُبطت الحلقة به: الثابت لا يتبع زحف
     العصر على مدار السنة، فيُحتسب تأخّرٌ لم يقع أو يُغفَل واقعٌ. */
  const startT = circleStartAt(c, dateISO || attDate());
  if (!startT) return 0;

  const toMin = t => {
    const m = String(t).match(/^(\d{1,2}):(\d{2})/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const s0 = toMin(startT), t0 = toMin(timeHHMM);
  if (s0 == null || t0 == null) return 0;
  return Math.max(0, t0 - s0);
}

function nowHHMM() {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

function teacherAttendance() {
  const dateISO  = attDate();
  const isToday  = dateISO === todayISO();
  let students = cur("students");
  const saved    = attMap(dateISO, attCircle());
  const sel      = attSel();
  const pending  = attDraftCount();

  if (!students.length) {
    return `<div class="page">
      ${pageHead("التحضير اليومي", "تسجيل حضور طلاب حلقاتك")}
      <div class="card">${emptyState("لا يوجد طلاب في حلقاتك",
        "إمّا أن حسابك غير مرتبط بحلقة، أو أن الحلقة بلا طلاب. راجع الإدارة.")}</div>
    </div>`;
  }

  /* =====================================================================
     شريطُ الحلقات: تحضيرُ الفجر مستقلٌّ عن العصر
     ---------------------------------------------------------------------
     المفتاحُ كان (اليوم + الطالب) فحسب، فتحضيرُ الحلقة الثانية يمحو
     الأولى: حضورُ الفجر يساوي حضورَ العصر قهراً. صار لكلّ حلقةٍ سجلُّها،
     وهذا الشريطُ يختار أيَّها يُحضَّر الآن.
     ===================================================================== */
  const myCirc = (function () {
    const set = new Map();
    students.forEach(s2 => (studentCircleIds(s2))
      .forEach(cid => {
        if (!cid || set.has(cid)) return;
        const c = (cur("circles") || []).find(x => String(x.id) === cid);
        set.set(cid, (c && c.name) || s2.circle || cid);
      }));
    return [...set.entries()];
  })();

  const circleBar = (myCirc.length > 1 ? workCircleBar(true) : "") +
    staffSelfBar(attCircle() || (myCirc.length === 1 ? myCirc[0][0] : "")) +
    (function () {
      const cidN = attCircle() || (myCirc.length === 1 ? myCirc[0][0] : "");
      const notes = [];
      if (cidN && !attMayTake(cidN, true)) {
        notes.push(attWhoOf(cidN) === "teacher"
          ? "تحضير هذه الحلقة للمعلم وحده — تعرضه هنا للقراءة."
          : "تحضير هذه الحلقة للمشرف والإدارة — تعرضه هنا للقراءة.");
      }
      const em = attCfg().editMin;
      if (em && meUser().role === "teacher") {
        notes.push("مهلة تعديل التحضير " + toArabicDigits(em) + " دقيقة من أوّل حفظ، وبعدها التعديل من الإدارة.");
      }
      return notes.length ? noteCard(notes.join("<br>")) : "";
    })();

  /* بحلقةٍ مختارة: طلابُها وحدَهم — ومنهم من له حلقةٌ أخرى */
  if (attCircle()) {
    const cid0 = attCircle();
    students = students.filter(s2 => (studentCircleIds(s2)).indexOf(cid0) > -1);
  }

  const state = s => attCurrent(s.id, saved);

  /* من ليس اليوم يومَ دوامه لا يُطلب تحضيره ولا يُحسب في المؤشرات،
     فطالب الدوام الجزئي كان يُعدّ غائباً في يوم ليس من أيامه أصلاً. */
  /* من ليس اليوم يوم دوامه — خياران نصّت عليهما المواصفات:
       • التمويه البصري: يظهر باهتاً وخانة تحضيره مقفلة.
       • الفصل التام: يُعزل إلى قسمٍ مستقلّ أسفل الشاشة، ويُحضَّر استثناءً.
     وكان التمويه وحده مطبَّقاً بلا خيارٍ للإدارة. */
  const offMode = (DB.settings || {}).offDutyMode === "split" ? "split" : "dim";

  const onDuty = students.filter(s => isDutyDay(s, dateISO));
  const offDuty = students.filter(s => !isDutyDay(s, dateISO));
  const dayName = dayNameOf(dateISO);

  const cnt   = st => onDuty.filter(s => (state(s) || {}).status === st).length;
  const done  = onDuty.filter(s => state(s)).length;
  const selN  = Object.keys(sel).filter(k => sel[k]).length;
  const allOn = students.every(s => sel[String(s.id)]);

  const CHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';

  /* ---- صفوف الطلاب ---- */
  const rowOf = s => {
    const cs      = state(s);
    const now     = cs ? cs.status : "";
    const isDraft = !!attDraft()[String(s.id)];
    const on      = !!sel[String(s.id)];

    /* قفلُ الصفّ: جهةُ التحضير أو انتهاءُ مهلة المعلّم */
    const svRec = saved[String(s.id)];
    const rowLock = !attMayTake(recCircleOf(s, attCircle()), true) ||
                    (svRec && !attEditOpen(svRec, true));
    const lockAttr = rowLock ? ` disabled title="${esc(!attMayTake(recCircleOf(s, attCircle()), true)
      ? "التحضير هنا ليس من صلاحيتك" : "انتهت مهلة التعديل — التعديل من الإدارة")}"` : "";
    const curKind = cs ? (cs.kind || "") : "";
    const chips = ATT_PICK.map(st => {
      const act = st === "مستأذن"
        ? `data-action="att-excuse" data-student="${esc(String(s.id))}"`
        : `data-action="att-set" data-student="${esc(String(s.id))}" data-status="${esc(st)}"` +
          ` data-circle="${esc(attCircle())}"`;
      return `<button type="button" class="chip ${now === st && !curKind ? "active " + ATT_TINT[st] : ""}"
        ${act}${lockAttr} style="border:none;cursor:pointer">${esc(attLabel(st))}</button>`;
    }).join("") + attCfg().custom.map(x =>
      `<button type="button" class="chip ${curKind === x.k ? "active " + (ATT_TINT[x.base] || "") : ""}"
        data-action="att-set" data-student="${esc(String(s.id))}" data-status="${esc(x.base)}"
        data-kind="${esc(x.k)}" data-circle="${esc(attCircle())}"${lockAttr}
        style="border:none;cursor:pointer">${esc(x.h)}</button>`).join("");

    const duty = isDutyDay(s, dateISO);
    const lateM = (cs && cs.status === "متأخر" && cs.inTime) ? lateMinutesOf(s, cs.inTime) : 0;

    return `<tr class="${isDraft ? "att-unsaved" : ""}${duty ? "" : " att-offduty"}">
      <td class="pt-check"><button class="pt-box ${on ? "on" : ""}"
        onclick="window.attToggleSel('${jsAttr(String(s.id))}')" aria-label="تحديد">${CHK}</button></td>
      <td><div class="td-name"><div class="mini-avatar">${initials(s.name)}</div>
        <div><div class="td-strong">${esc(s.name)}${duty ? "" :
          ` <span class="att-tag">ليس يوم دوامه</span>`}</div>
        <div class="muted" style="font-size:11.5px">${esc(s.circle || "—")}${
          s.attType === "دوام جزئي" ? " · دوام جزئي" : ""}${
          cs && cs.inTime ? " · حضر " + esc(cs.inTime) : ""}${
          lateM ? " · تأخّر " + toArabicDigits(lateM) + " د" : ""}</div></div></div></td>
      <td><div class="chip-list">${chips}</div></td>
      <td class="muted" style="font-size:12px">${cs && cs.reason ? esc(cs.reason) : ""}${
        cs && cs.leftAt
          ? `<div class="left-tag">غادر ${esc(cs.leftAt)}${
              cs.attendedPct != null ? " · حضر " + toArabicDigits(cs.attendedPct) + "٪" : ""}</div>`
          : ""}</td>
      <td class="pt-actions">
      ${(cs && (cs.status === "حاضر" || cs.status === "متأخر"))
        ? `<button class="row-btn${cs.leftAt ? " on" : ""}"
            onclick="window.attLeave('${jsAttr(s.id)}')"
            title="${cs.leftAt ? "غادر " + esc(cs.leftAt) : "رصد مغادرة"}">${
            ic("clock", 14)}</button>` : ""}${cs
        ? `<button class="row-btn" title="حذف تحضير اليوم"
            onclick="window.attClear('${jsAttr(String(s.id))}')">${ic("trash", 14)}</button>`
        : ""}</td>
    </tr>`;
  };

  /* في وضع الفصل: الجدول الأعلى لأهل اليوم وحدهم */
  const shown = offMode === "split" ? onDuty : students;
  const rows = shown.map(rowOf).join("");
  const offRows = offMode === "split" ? offDuty.map(rowOf).join("") : "";

  /* ---- شريط الحالات المحدَّدة ---- */
  const bulk = selN ? `<div class="att-bulk">
      <strong>${selN} محدَّد</strong>
      <div class="chip-list">
        ${ATT_PICK.map(st => `<button type="button" class="chip ${ATT_TINT[st]}"
          data-action="att-bulk" data-status="${esc(st)}" style="border:none;cursor:pointer">${esc(st)}</button>`).join("")}
      </div>
    </div>` : "";

  const summary = `<div class="chip-list" style="margin-bottom:12px">
    ${ATT_STATES.map(st => `<span class="chip ${ATT_TINT[st]}">${esc(attLabel(st))}: ${cnt(st)}</span>`).join("")}
    <span class="chip">سُجّل ${done} من ${students.length}</span>
    ${pending ? `<span class="chip t-amber">غير محفوظ: ${pending}</span>` : ""}
  </div>`;

  /* حلقات معتمدة اليوم — تنبيه صريح بدل رفض صامت عند الضغط */
  /* (٦٦٤) تحضيرُ اليوم يبقى مفتوحاً بعد الاعتماد — فلا يُقال «مقفول» إلا لما مضى */
  const lockedCircles = dateISO === todayISO() ? [] : cur("circles").filter(c => sessionOf(dateISO, c.id));
  const lockNote = lockedCircles.length
    ? noteCard(`<strong>${lockedCircles.length === 1 ? "حلقة معتمدة" : lockedCircles.length + " حلقات معتمدة"}:</strong>
        ${esc(lockedCircles.map(c => c.name).join(" · "))} — التحضير مقفول.
        <button class="btn btn-ghost btn-sm" data-action="nav" data-page="approve"
          style="margin-inline-start:10px">${ic("checkCircle", 15)} صفحة الاعتماد</button>`)
    : "";

  const head = `<div class="section-head" style="align-items:center;flex-wrap:wrap;gap:10px">
    <h3>${isToday ? "تحضير اليوم" : "تحضير يوم " + esc(dateISO)}</h3>
    <div class="row-actions">
      <button class="btn btn-ghost btn-sm" data-action="att-shift" data-days="-1">اليوم السابق</button>
      <button class="btn btn-ghost btn-sm" data-action="att-shift" data-days="1" ${isToday ? "disabled" : ""}>اليوم التالي</button>
      <button class="btn btn-ghost btn-sm" data-action="att-rest">${ic("check", 15)} الباقي حاضر</button>
      <button class="btn btn-ghost btn-sm" data-action="att-rest-absent">${ic("x", 15)} الباقي غائب</button>
    </div>
  </div>`;

  /* تاريخُ التحضير وساعتُه وحلقتُه ووقتُها — كان العنوان يقول «تحضير اليوم»
     بلا تاريخٍ ولا وقت، فلا يُعرف على أيّ يومٍ تُسجَّل الحالاتُ ولا متى.
     والحلقةُ يختارها المعلّم من شريطها، أو يختارها النظامُ بأقربها وقتاً
     عبر workCircleByTime — ووقتُها يظهر هنا ليُعرف أيَّ حلقةٍ يحضّر. */
  const attWhen = (function () {
    const cidW = attCircle();
    const cW = cidW ? (cur("circles") || []).find(x => String(x.id) === String(cidW)) : null;
    const s0 = cW ? (circleStartAt(cW, dateISO) || "") : "";
    const e0 = cW ? (circleEndAt(cW, dateISO)   || "") : "";
    return `<div class="att-when">
      <span>${ic("calendar", 14)} ${esc(dayNameOf(dateISO))} · ${toArabicDigits(dateISO)}</span>
      <span>${ic("clock", 14)} ${toArabicDigits(nowHHMM())}</span>
      ${cW ? `<span>${ic("book", 14)} ${esc(cW.name || "")}${
          s0 ? " · " + toArabicDigits(s0) + (e0 ? " — " + toArabicDigits(e0) : "") : ""}</span>` : ""}
    </div>`;
  })();

  /* ---- شريط الحفظ ---- */
  const saveBar = `<div class="att-savebar ${pending ? "on" : ""}">
    <span class="muted" style="font-size:12.5px">
      ${pending ? `لديك <strong>${pending}</strong> تغييراً لم يُحفظ بعد.` : "كل التغييرات محفوظة."}
    </span>
    <button class="btn btn-primary" data-action="att-save" ${pending ? "" : "disabled"}>
      ${ic("check", 16)} حفظ التحضير${pending ? " (" + pending + ")" : ""}
    </button>
  </div>`;

  /* يومٌ لا حلقة فيه: التحضير كان يُفتح كأي يوم فتُسجَّل غيابات وهمية */
  const noDuty = onDuty.length === 0 && students.length > 0;
  const dayNote = noDuty
    ? `<div class="note-card"><p><strong>${esc(dayName)}</strong> ليس من أيام حلقاتك.
        تسجيل غياب اليوم يُحتسب على الطلاب بلا وجه حق — راجع أيام الحلقة من صفحة الحلقات
        إن كان ذلك خطأً.</p></div>`
    : (offDuty.length
        ? `<div class="note-card"><p><strong>${toArabicDigits(offDuty.length)}</strong> من طلابك
            ليس اليوم يومَ دوامهم — يظهرون بلا تمييز ولا يُحسبون في المؤشرات.</p></div>`
        : "");

  return `<div class="page">
    ${pageHead("التحضير اليومي", "حدّد الحالات ثم اضغط حفظ التحضير")}
    <div class="section">
      ${circleBar}
      ${dayNote}
      ${lockNote}
      ${head}
      ${attWhen}
      ${summary}
      ${bulk}
      <div class="table-wrap"><div class="table-scroll"><table class="data" style="min-width:640px">
        <thead><tr>
          <th class="pt-check"><button class="pt-box ${allOn ? "on" : ""}"
            onclick="window.attToggleAll()" aria-label="تحديد الكل">${CHK}</button></th>
          <th style="width:220px">الطالب</th>
          <th>حالة الحضور</th>
          <th style="width:150px">سبب الاستئذان</th>
          <th style="width:56px"></th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table></div></div>
      ${saveBar}
    </div>

    ${offRows ? `<div class="card offduty-card">
      <div class="fac-toolbar">
        <div><strong style="font-size:14.5px">طلاب خارج جدول اليوم</strong>
          <div class="muted" style="font-size:11.5px;margin-top:2px">
            ${toArabicDigits(offDuty.length)} طالباً ليس اليوم من أيام دوامهم —
            يُحضَّرون استثناءً عند الحاجة</div></div>
      </div>
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
        <tbody>${offRows}</tbody>
      </table></div></div>
    </div>` : ""}
  </div>`;
}

/* =========================================================================
   التسميع والتقييم
   -------------------------------------------------------------------------
   نموذج السجل في مجموعة recitations:
     id · date · studentId/student · circleId/circle · complexId
     kind      حفظ · مراجعة · تثبيت
     fromS/fromA/toS/toA   حدود المدى (سورة:آية)
     fromName/toName       اسمان للعرض دون تحميل فهرس السور
     faces/ayahs           تُحسب آلياً بـ Quran.measure لا يدوياً
     grade     ممتاز · جيد جداً · جيد · إعادة
     errors/tajweed        عدد أخطاء الحفظ وأخطاء التجويد
     note · by · ts

   الأوجه تُقاس بمحرّك القرآن في quran.js (الوجه = الصفحة)، فلا يعدّ المعلّم
   بيده ولا تختلف الأرقام بين معلّم وآخر.
   ========================================================================= */

/* «السرد» ركنُ برنامج سرد المحفوظ — يُعرض لمن أُسنِد إليه وحده،
   فلا يزاحم أنواعَ التسميع الثلاثة عند سائر الطلاب. */
const RECITE_KINDS  = ["حفظ", "مراجعة", "تثبيت"];
const RECITE_KINDS_SARD = ["السرد"];

/* أنواعُ التسميع المتاحة لطالبٍ بعينه */
function reciteKindsFor(studentId) {
  if (!studentId) return RECITE_KINDS;
  const isSard = sardStudents().some(x => String(x.id) === String(studentId));
  /* (٤٦٨) «السرد لا يسبق المراجعة»: يأتي بعدها لا قبل الحفظ */
  return isSard ? RECITE_KINDS.slice(0, 2).concat(RECITE_KINDS_SARD, RECITE_KINDS.slice(2)) : RECITE_KINDS;
}
const RECITE_GRADES = ["ممتاز", "جيد جداً", "جيد", "إعادة"];
const GRADE_TINT = { "ممتاز": "t-green", "جيد جداً": "t-blue", "جيد": "t-amber", "إعادة": "t-red" };

let QSURAHS = null;          /* فهرس السور — يُحمَّل مرة واحدة */
let QSURAHS_LOADING = false;

/* من ينتظر فهرسَ السور ليُعيد رسمَ نفسه — النوافذُ المفتوحةُ خاصّةً:
   mount() يُعيد رسمَ الصفحة لا النافذةَ فوقها، فكانت «جارٍ تحميل فهرس
   السور…» تبقى في نافذة الواجب إلى الأبد ولو وصل الفهرسُ بعد لحظة. */
const QSURAHS_WAIT = [];

function reciteLoadSurahs() {
  if (QSURAHS || QSURAHS_LOADING) return;
  if (typeof window.Quran === "undefined") return;
  QSURAHS_LOADING = true;
  window.Quran.surahs()
    .then(list => {
      QSURAHS = list; QSURAHS_LOADING = false; mount();
      QSURAHS_WAIT.splice(0).forEach(f => { try { f(); } catch (e) { softFail("reciteLoadSurahs", e); } });
    })
    .catch(e => { QSURAHS_LOADING = false; console.warn("تعذّر تحميل فهرس السور:", e); });
}

/* =========================================================================
   التسميع: أخطاؤه من المصحف · درجته محسوبة · رقمٌ لا نصّ
   -------------------------------------------------------------------------
   كان المعلّم يؤشّر الأخطاء في المصحف كلمةً كلمة، ثم يكتب عددها يدوياً مرة
   أخرى في حقلين — عملٌ مكرَّر واحتمال تناقض. والدرجة تُختار بالتقدير
   ("ممتاز") وتُحفظ نصّاً، فلا يُبنى عليها حساب: لا حدّ نجاح ولا إعادة ولا
   انتقال بين المستويات.

   هنا تُقرأ الأخطاء من mushafMarks في المدى المُسمَّع نفسه، وتُحسب منها
   نسبة تُحفظ رقماً إلى جانب التقدير النصّي.
   ========================================================================= */

/* موضع الكلمة رقماً متسلسلاً ليقارَن بمدى: سورة×١٠٠٠ + آية */
function ayahRank(surah, ayah) {
  return (Number(surah) || 0) * 1000 + (Number(ayah) || 0);
}

/* علامات المصحف الواقعة داخل مدى التسميع وفي يومه */
function marksInRange(studentId, fromS, fromA, toS, toA, dateISO) {
  const a = ayahRank(fromS, fromA), b = ayahRank(toS, toA);
  const lo = Math.min(a, b), hi = Math.max(a, b);

  return (cur("mushafMarks") || []).filter(m => {
    if (String(m.studentId) !== String(studentId)) return false;
    if (dateISO && String(m.date) !== String(dateISO)) return false;
    const r = ayahRank(m.s, m.a);
    return r >= lo && r <= hi;
  });
}

/* تصنيف العلامات: الحفظ والتجويد يُحصَيان منفصلَين كما في النموذج */
function markCounts(marks) {
  /* كان التشكيل يُجمع مع النسيان فيُخصم بوزنه، وهو أخفّ منه.
     و«تميّز» لا يُحصى في الأخطاء أصلاً — وزنه صفر. */
  let hifz = 0, tashkil = 0, tajweed = 0, excel = 0;
  (marks || []).forEach(m => {
    const k = String(m.kind || "");
    if (k === "تجويد") tajweed++;
    else if (k === "تشكيل") tashkil++;
    else if (k === "تميّز" || k === "تميز") excel++;
    else hifz++;
  });
  return { hifz, tashkil, tajweed, excel, total: hifz + tashkil + tajweed };
}

/* =========================================================================
   ذات القرآنية — الاختبارات: اللوحة · الرصد · الكشوف · المكافآت · الإعدادات
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================================
   لوحة تحكم الاختبارات
   الأيقونات أزرار فعلية لا زخرفة: كل بطاقة مؤشر تُصفّي القائمة أسفلها.
   ========================================================================= */
const EXAM_STATE = { tab: "branch", kpi: "", q: "", size: 15 };

const EXAM_ICONS = {
  test: '<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h14a2 2 0 012 2v20a2 2 0 01-2 2H7a2 2 0 01-2-2V6a2 2 0 012-2z"/><path d="M9.5 11l1.6 1.6L14 9.7M16.5 11H23M9.5 18l1.6 1.6L14 16.7M16.5 18H23M9.5 24.4h13.5"/><path d="M22 2.5l5.5 5.5-2 2-5.5-5.5z" fill="currentColor" stroke="none"/></svg>',
  parts:'<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 012-2h9a2 2 0 012 2v20a2 2 0 00-2-2H5a2 2 0 01-2-2z"/><path d="M29 7a2 2 0 00-2-2h-9a2 2 0 00-2 2v20a2 2 0 012-2h9a2 2 0 002-2z"/><path d="M6 10h7M6 14h7M19 10h7M19 14h7"/></svg>',
  stud: '<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="7" r="3.4"/><path d="M6.5 27v-6.5c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6V27"/><path d="M22 5h6v9h-6z"/><path d="M24 8.5h2M24 11h2"/></svg>',
  circ: '<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="3.4"/><path d="M5.5 27v-6.5c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6V27"/><path d="M22 12h7v9h-7z"/><path d="M24 15.5h3M24 18h3"/></svg>',
  mosque:'<svg viewBox="0 0 64 64" width="62" height="62" fill="none"><path d="M32 4c2.6 2.6 4 5 4 7.4 0 2.6-1.8 4.2-4 6-2.2-1.8-4-3.4-4-6C28 9 29.4 6.6 32 4z" fill="#118488"/><circle cx="32" cy="2.4" r="1.6" fill="#118488"/><path d="M32 18c7.6 0 13.4 5.4 13.4 12.4V34H18.6v-3.6C18.6 23.4 24.4 18 32 18z" fill="#118488"/><rect x="18.6" y="34" width="26.8" height="24" fill="#f2fafa" stroke="#0d5254" stroke-width="1.6"/><path d="M32 40c2.8 0 5 2.2 5 5v13H27V45c0-2.8 2.2-5 5-5z" fill="#118488"/><path d="M10 26c2 0 3.4 1.6 3.4 3.6V58H6.6V29.6C6.6 27.6 8 26 10 26z" fill="#118488"/><path d="M54 26c2 0 3.4 1.6 3.4 3.6V58h-6.8V29.6c0-2 1.4-3.6 3.4-3.6z" fill="#118488"/><circle cx="10" cy="23.4" r="2.2" fill="#118488"/><circle cx="54" cy="23.4" r="2.2" fill="#118488"/><rect x="22" y="38" width="4.6" height="7" rx="2.3" fill="#118488"/><rect x="37.4" y="38" width="4.6" height="7" rx="2.3" fill="#118488"/><rect x="4" y="58" width="56" height="3" fill="#0d5254"/></svg>'
};

window.examTab = function (t) { EXAM_STATE.tab = t; EXAM_STATE.kpi = ""; mount(); };
window.examKpi = function (k) { EXAM_STATE.kpi = EXAM_STATE.kpi === k ? "" : k; mount(); };
window.examSearch = function (v) {
  EXAM_STATE.q = String(v || "").trim();
  document.querySelectorAll("#examGrid .ex-card").forEach(c => {
    c.style.display = !EXAM_STATE.q || (c.dataset.name || "").indexOf(EXAM_STATE.q) > -1 ? "" : "none";
  });
};
window.examSize = function (n) { EXAM_STATE.size = Number(n) || 15; mount(); };
/* =========================================================================
   فتح بطاقات لوحة الاختبارات
   -------------------------------------------------------------------------
   كانت الدالة سطراً واحداً يُظهر إشعاراً «لم تُسجَّل اختبارات بعد» ثم يقف،
   فتبدو كل بطاقات اللوحة معطّلة. وأسوأ من التعطّل أن الإشعار يوحي بأن
   العلّة في البيانات، والزرّ أصلاً غير موصول بشيء.

   الوجهات كلها شاشات قائمة: الرصد وسجل الاختبارات وبنك الأسئلة.
   ========================================================================= */
window.examOpen = function (kind, id) {
  /* كانت تُظهر إشعاراً «لم تُسجَّل اختبارات بعد» ثم تقف، فتبدو كل بطاقات
     اللوحة معطّلة — والإشعار يلوم البيانات والزرّ أصلاً غير موصول. */
  const DEST = {
    exam:    "exams-record",
    student: "exams-record",
    circle:  "exams-record",
    fac:     "exams-record",
    part:    "exams-sheet",
    pass:    "exams-log",
    fail:    "exams-log",
    log:     "exams-log"
  };

  const dest = DEST[kind];
  if (dest) { go(dest); return; }
  showToast("لا شاشة مرتبطة بهذا الزر بعد", "warn");
};

/* بطاقة مؤشر: التسمية والأيقونة يمين، الرقم في مربّع ملوّن يسار — والكل زر */
function exKpi(label, val, colour, tint, icon, key) {
  const on = EXAM_STATE.kpi === key;
  return `<button type="button" class="ex-kpi${on ? " on" : ""}" style="--c:${colour};--t:${tint}"
    onclick="window.examKpi('${key}')" title="تصفية حسب ${esc(label)}">
      <span class="ex-kpi-num">${val}</span>
      <span class="ex-kpi-lab">${esc(label)}${EXAM_ICONS[icon]}</span>
    </button>`;
}
function exMini(label, val, icon, tone) {
  return `<button type="button" class="ex-mini${tone ? " " + tone : ""}" onclick="window.examOpen('${icon}')">
    <span class="ex-mini-l">${esc(label)}</span><span class="ex-mini-v">${val}</span></button>`;
}

function adminExamsHome() {
  const cir = cur("circles"), st = cur("students");
  const facs = cur("complexes").concat(cur("mosques"));
  const exams = cur("exams") || [];

  const TABS = [
    { k: "org",    h: "اختبارات الجهة" },
    { k: "branch", h: "اختبارات الفرع" },
    { k: "fac",    h: "اختبارات المنشآت" }
  ];

  /* البطاقات السفلية: حلقات في تبويب الفرع، منشآت في تبويب المنشآت */
  const items = EXAM_STATE.tab === "fac" ? facs.map(f => ({ id: f.id, name: f.name, kind: "fac" }))
              : cir.map(c => ({ id: c.id, name: c.name, kind: "circle" }));
  const shown = items.slice(0, EXAM_STATE.size);

  const CH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const CAL = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  const SR = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></svg>';
  const GEAR = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.1A1.6 1.6 0 008 19.4a1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H2a2 2 0 110-4h.1A1.6 1.6 0 004.6 8a1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3H9a1.6 1.6 0 001-1.5V2a2 2 0 114 0v.1a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V9a1.6 1.6 0 001.5 1H22a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z"/></svg>';
  const SLIDERS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>';

  return `<div class="page">
    <div class="ex-head">
      ${pageHead("لوحة تحكم الاختبارات", "", backArrow())}
      <button type="button" class="ex-settings" onclick="window.go('admin/exams-settings')">الاعدادات${GEAR}</button>
    </div>


    <div class="ex-tabs">${TABS.map(t =>
      `<button type="button" class="ex-tab${EXAM_STATE.tab === t.k ? " on" : ""}" onclick="window.examTab('${t.k}')">${esc(t.h)}</button>`).join("")}</div>

    <div class="ex-kpis">
      ${exKpi("الأختبارات", exams.length, "#9a07be", "#f1dcf6", "test",  "exam")}
      ${exKpi("الاجزاء",    0,            "#16aeb3", "#e9f6ef", "parts", "part")}
      ${exKpi("الطلاب",     0,            "#48c8cc", "#ebfcfc", "stud",  "student")}
      ${exKpi("الحلقات",    0,            "#cd6141", "#f8e7e3", "circ",  "circle")}
    </div>

    <div class="ex-summary">
      <div class="ex-sum-head"><span>الطلاب</span>${EXAM_ICONS.stud}</div>
      <button type="button" class="ex-bar" onclick="window.examOpen('exam')">${exams.length} اختبار</button>
      <div class="ex-mini-grid">
        ${exMini("عدد الطلاب", 0, "student")}
        ${exMini("عدد الاجزاء", 0, "part")}
        ${exMini("عدد الناجحين", 0, "student", "up")}
        ${exMini("عدد عدم تجاوز", 0, "student", "down")}
      </div>
    </div>

    <div class="ex-tools">
      <div class="ex-search">${SR}<input placeholder="إبحث من هنا" oninput="window.examSearch(this.value)"></div>
      <button type="button" class="rep-pill" onclick="var s=this.nextElementSibling;if(s){s.focus();try{s.showPicker&&s.showPicker()}catch(e){}}"><span>عدد الاختبارات</span>${CH}</button>
      <select class="rep-size" onchange="window.examSize(this.value)">
        ${[15, 30, 60, 120].map(n => `<option value="${n}"${n === EXAM_STATE.size ? " selected" : ""}>${n}</option>`).join("")}
      </select>
      <button class="rep-exp e-pdf" onclick="window.pdfPrint()" title="تصدير PDF">
        <svg viewBox="0 0 32 32" width="26" height="26" fill="none">
          <path d="M7 3.6h11.4L25 10.2V27a1.4 1.4 0 01-1.4 1.4H7A1.4 1.4 0 015.6 27V5A1.4 1.4 0 017 3.6z" fill="#fff" stroke="#d64541" stroke-width="1.7"/>
          <path d="M18.4 3.6V10h6.6" stroke="#d64541" stroke-width="1.7" stroke-linejoin="round"/>
          <rect x="4" y="16.4" width="20" height="8" rx="1.6" fill="#d64541"/>
          <text x="14" y="22.6" font-size="6" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">PDF</text>
        </svg></button>
      <button type="button" class="ex-filter" onclick="window.examOpen('exam')" title="خيارات">${SLIDERS}</button>
    </div>

    <div class="ex-grid" id="examGrid">
      ${shown.length ? shown.map(it => `<div class="ex-card" data-name="${esc(it.name || "")}">
        <button type="button" class="ex-card-ico" onclick="window.examOpen('${it.kind}','${jsAttr(it.id)}')" title="${esc(it.name || "")}">${EXAM_ICONS.mosque}</button>
        <div class="ex-card-name">${esc(it.name || "—")}</div>
        <button type="button" class="ex-bar" onclick="window.examOpen('exam','${jsAttr(it.id)}')">0 اختبار</button>
        <div class="ex-mini-grid">
          ${exMini("طالب", 0, "student")}
          ${exMini("جزء", 0, "part")}
          ${exMini("عدم تجاوز", 0, "student")}
          ${exMini("متوسط الدرجات", "0%", "exam")}
        </div>
      </div>`).join("")
      : `<div class="ex-empty">${EXAM_ICONS.mosque}<span>لا توجد ${EXAM_STATE.tab === "fac" ? "منشآت" : "حلقات"} بعد</span></div>`}
    </div>
  </div>`;
}


/* =========================================================================
   رصد الاختبارات — خط سير الاختبار من الترشيح إلى التوثيق
   ========================================================================= */
const REC_STATE = { tab: "branch", stage: "await-sup", sel: {} };

/* مراحل الاختبار — الترتيب هو تسلسل العمل */
const EXAM_STAGES = [
  { k: "await-sup",  h: "في انتظار تحديد المشرف", i: "doc" },
  { k: "await-rec",  h: "في انتظار الرصد",        i: "clock" },
  { k: "await-ok",   h: "في انتظار الاعتماد",     i: "hourglass" },
  { k: "approved",   h: "معتمد",                  i: "checks" },
  { k: "documented", h: "موثق",                   i: "checkCircle" },
  { k: "incomplete", h: "اختبارات غير مكتملة",    i: "xCircle", split: 1 }
];

const REC_ICONS = {
  doc:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
  clock:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.4 2"/></svg>',
  hourglass:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10M7 21h10M8 3v3.5c0 2 4 3.4 4 5.5s-4 3.5-4 5.5V21M16 3v3.5c0 2-4 3.4-4 5.5s4 3.5 4 5.5V21"/></svg>',
  checks:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 13l4 4L14 8M11 15l1.6 1.6L21 8"/></svg>',
  checkCircle:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.6 2.6L16.4 9"/></svg>',
  xCircle:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>',
  arrow:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>'
};

const REC_COLS = [
  { k: "student",  h: "اسم الطالب",       s: 1 },
  { k: "nameEn",   h: "الاسم بالانجليزي" },
  { k: "username", h: "اسم المستخدم" },
  { k: "phone",    h: "رقم الواتس" },
  { k: "guardian", h: "جوال ولي الأمر" },
  { k: "email",    h: "البريد الإلكتروني" },
  { k: "birth",    h: "تاريخ الميلاد" },
  { k: "part",     h: "الأجزاء" }
];

const recRows = () => (cur("exams") || []).filter(e => (e.stage || "await-sup") === REC_STATE.stage);
const recStageCount = k => (cur("exams") || []).filter(e => (e.stage || "await-sup") === k).length;

window.recTab   = function (t) { REC_STATE.tab = t; mount(); };
window.recStage = function (k) { REC_STATE.stage = k; REC_STATE.sel = {}; mount(); };
window.recToggle = function (btn, id) {
  btn.classList.toggle("on");
  const on = btn.classList.contains("on");
  if (on) REC_STATE.sel[id] = true; else delete REC_STATE.sel[id];
  const tr = btn.closest("tr"); if (tr) tr.classList.toggle("sel", on);
};
window.recToggleAll = function (btn) {
  const on = btn.classList.toggle("on");
  REC_STATE.sel = {};
  document.querySelectorAll("#recBody tr").forEach(tr => {
    const b = tr.querySelector(".pt-box");
    if (b) { b.classList.toggle("on", on); tr.classList.toggle("sel", on); }
    if (on) REC_STATE.sel[tr.dataset.id] = true;
  });
};
const recSelected = () => Object.keys(REC_STATE.sel);

/* ---- رصد اختبار جديد ---- */
window.recNew = function () {
  const st = cur("students"), ci = cur("circles"), te = cur("teachers");
  if (!st.length) { showToast("أضف طلاباً أولاً", "warn"); return; }
  openModal("رصد اختبار جديد", "اختر الطالب والجزء والمُختبِر",
    `<div class="form-grid">
      <div class="field"><label>الطالب <span class="req">*</span></label>
        <select id="exStudent">${st.map(x => `<option value="${x.id}">${esc(x.name || "—")}</option>`).join("")}</select></div>
      <div class="field"><label>الحلقة</label>
        <select id="exCircle"><option value="">—</option>${ci.map(c => `<option value="${c.id}">${esc(c.name || "—")}</option>`).join("")}</select></div>
      <div class="field"><label>من جزء <span class="req">*</span></label>
        <select id="exFrom">${Array.from({length:30},(_,i)=>`<option value="${i+1}">الجزء ${i+1}</option>`).join("")}</select></div>
      <div class="field"><label>إلى جزء <span class="req">*</span></label>
        <select id="exTo">${Array.from({length:30},(_,i)=>`<option value="${i+1}">الجزء ${i+1}</option>`).join("")}</select></div>
      <div class="field"><label>المُختبِر</label>
        <select id="exExaminer"><option value="">—</option>${te.map(t => `<option value="${t.id}">${esc(t.name || "—")}</option>`).join("")}</select></div>
      <div class="field"><label>تاريخ الاختبار</label><input type="date" id="exDate" value="${new Date().toISOString().slice(0,10)}"></div>
      <div class="field full"><label>ملاحظات</label><textarea id="exNote" rows="2"></textarea></div>
    </div>`,
    `<button class="btn btn-primary" data-action="rec-save">حفظ ورفع للمشرف</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.recSave = function () {
  const sid = val("#exStudent"), from = Number(val("#exFrom")), to = Number(val("#exTo"));
  if (!sid) { showToast("اختر الطالب", "warn"); return; }
  if (to < from) { showToast("«إلى جزء» يجب ألا يكون قبل «من جزء»", "warn"); return; }
  const stu = cur("students").find(x => String(x.id) === String(sid)) || {};
  const rec = {
    id: "ex" + Date.now(),
    studentId: sid, student: stu.name || "—",
    nameEn: stu.nameEn || "--", username: stu.username || stu.email || "—",
    phone: stu.phone || "—", guardian: stu.guardianPhone || "—",
    email: stu.email || "—", birth: stu.birth || "—",
    circleId: val("#exCircle") || stu.circleId || "",
    fromJuz: from, toJuz: to, part: (to - from + 1) + " جزء",
    examinerId: val("#exExaminer") || "", date: val("#exDate") || "",
    note: val("#exNote") || "", stage: "await-sup", createdAt: Date.now(),
    /* وسم الدورة: الشهادة تُنسب إلى دورتها */
    termId: activeTermId()
  };
  if (!Array.isArray(DB.exams)) DB.exams = [];
  DB.exams.push(rec);
  /* (٥٣٩) «تم رصد الاختبار» بعد قبول الخادم — وإن رُفض لا يبقى اختبارٌ لم يُحفظ */
  return saveOrUndo("exams", rec, () => { const i = DB.exams.indexOf(rec); if (i > -1) DB.exams.splice(i, 1); }).then(ok => {
    if (!ok) return false;
    closeModal();
    REC_STATE.stage = "await-sup";
    showToast("تم رصد الاختبار ورفعه لتحديد المشرف", "success");
    mount();
    return true;
  });
};

/* ---- نقل الاختبار للمرحلة التالية ---- */
window.recAdvance = function (id) {
  const e = (DB.exams || []).find(x => String(x.id) === String(id));
  if (!e) return;
  const i = EXAM_STAGES.findIndex(s2 => s2.k === (e.stage || "await-sup"));
  const next = EXAM_STAGES[i + 1];
  if (!next || next.k === "incomplete") { showToast("الاختبار في آخر مرحلة", "info"); return; }
  /* (٥٤٠) النقلُ وإبلاغُ الطالب بالاعتماد و«نُقل» بعد قبول الخادم — وإن رُفض تبقى مرحلتُه */
  const _st = e.stage;
  e.stage = next.k;
  return saveOrUndo("exams", e, () => { e.stage = _st; }).then(ok => {
  if (!ok) return false;
  /* بلوغُ «معتمد» يُبلغ الطالبَ ووليَّه بنتيجته (٤٣٢) — وتُعرض في تقاريره */
  if (next.k === "approved") {
    try {
      pushNotif({
        key: "examok|" + e.id, studentId: String(e.studentId || ""), mosqueId: e.mosqueId || "",
        title: "نتيجة اختبارك", type: "success", label: "الاختبارات",
        text: "اعتُمدت نتيجةُ اختبار «" + (e.part || "—") + "»" +
              (e.score != null && e.score !== "" ? ": " + toArabicDigits(e.score) : "") +
              (e.result ? " — " + e.result : "") + ". تجدها في تقاريرك."
      });
    } catch (er) { softFail("recAdvance", er); }
  }
  showToast("نُقل إلى: " + next.h, "success");
  mount();
  return true;
  });
};
window.recBack = function (id) {
  const e = (DB.exams || []).find(x => String(x.id) === String(id));
  if (!e) return;
  const i = EXAM_STAGES.findIndex(s2 => s2.k === (e.stage || "await-sup"));
  if (i <= 0) { showToast("الاختبار في أول مرحلة", "info"); return; }
  e.stage = EXAM_STAGES[i - 1].k; persistSet("exams", e);
  showToast("أُرجع إلى: " + EXAM_STAGES[i - 1].h, "info");
  mount();
};

/* ---- طلب تحويل اختبار ---- */
window.recTransfer = function () {
  const ids = recSelected();
  if (!ids.length) { showToast("حدّد اختباراً واحداً على الأقل", "warn"); return; }
  openModal("طلب تحويل اختبار", ids.length + " اختبار محدَّد",
    `<div class="form-grid">
      <div class="field full"><label>تحويل إلى <span class="req">*</span></label>
        <select id="trTo">${EXAM_STAGES.filter(x => x.k !== "incomplete").map(x =>
          `<option value="${x.k}">${esc(x.h)}</option>`).join("")}</select></div>
      <div class="field full"><label>سبب التحويل <span class="req">*</span></label>
        <textarea id="trWhy" rows="3" placeholder="يُسجَّل في سجل العمليات"></textarea></div>
    </div>`,
    `<button class="btn btn-primary" data-action="rec-transfer-do">تحويل</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.recTransferDo = function () {
  const to = val("#trTo"), why = (val("#trWhy") || "").trim();
  if (!why) { showToast("سبب التحويل مطلوب", "warn"); return; }
  const ids = recSelected();
  /* (٥٤١) «حُوِّل» بعد قبول الخادم لكلٍّ منها — وما رُفض يعود لمرحلته وتبقى النافذة */
  const jobs = [];
  ids.forEach(id => {
    const e = (DB.exams || []).find(x => String(x.id) === String(id));
    if (!e) return;
    const snap = JSON.parse(JSON.stringify(e));
    e.stage = to; e.transferWhy = why; e.transferAt = Date.now();
    jobs.push(Promise.resolve(persistSet("exams", e)).then(ok => { if (ok === false) { recRestore(e, snap); return false; } return true; }));
  });
  return Promise.all(jobs).then(r => {
    const bad = r.filter(x => x === false).length;
    if (bad) { mount(); return false; }
    REC_STATE.sel = {}; closeModal();
    showToast("حُوِّل " + ids.length + " اختبار", "success");
    mount();
    return true;
  });
};

window.recDelete = function () {
  const ids = recSelected();
  if (!ids.length) { showToast("حدّد اختباراً واحداً على الأقل", "warn"); return; }
  openModal("تأكيد الحذف", "",
    noteCard(`سيتم حذف <strong>${ids.length}</strong> اختبار نهائياً. لا يمكن التراجع.`),
    `<button class="btn btn-danger" data-action="rec-delete-do">حذف نهائي</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.recDeleteDo = function () {
  const ids = recSelected();
  ids.forEach(id => {
    const i = (DB.exams || []).findIndex(x => String(x.id) === String(id));
    if (i > -1) { DB.exams.splice(i, 1); persistDelete("exams", id); }
  });
  REC_STATE.sel = {}; closeModal();
  showToast("حُذف " + ids.length + " اختبار", "success");
  mount();
};

window.recExport = function (kind) {
  const rows = recRows();
  if (!rows.length) { showToast("لا توجد بيانات للتصدير", "warn"); return; }
  const head = REC_COLS.map(c => c.h);
  const body = rows.map(r => REC_COLS.map(c => r[c.k] == null ? "" : String(r[c.k])));
  if (kind === "copy") { tsvCopy([head].concat(body)); return; }
  csvDownload([head].concat(body), "رصد-الاختبارات-" + todayISO() + ".csv");
  showToast("تم تنزيل الملف", "success");
};

function adminExamsRecord() {
  const rows = recRows();
  const CHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  const GEAR = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 00.3 1.8 2 2 0 11-2.8 2.8 1.6 1.6 0 00-2.8 1.2 2 2 0 11-4 0 1.6 1.6 0 00-2.8-1.2 2 2 0 11-2.8-2.8 1.6 1.6 0 00-1.2-2.8 2 2 0 110-4 1.6 1.6 0 001.2-2.8 2 2 0 112.8-2.8 1.6 1.6 0 002.8-1.2 2 2 0 114 0 1.6 1.6 0 002.8 1.2 2 2 0 112.8 2.8 1.6 1.6 0 001.2 2.8 2 2 0 110 4 1.6 1.6 0 00-1.5 1z"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8.4v7.2M8.4 12h7.2"/></svg>';

  const TABS = [{ k: "org", h: "اختبارات الجهة" }, { k: "branch", h: "اختبارات الفرع" }, { k: "fac", h: "اختبارات المنشآت" }];

  const pipeline = EXAM_STAGES.map((st, i) => {
    const arrow = i > 0 ? `<span class="rc-arrow">${REC_ICONS.arrow}</span>` : "";
    const sep = st.split ? `<span class="rc-sep"></span>` : "";
    return `${sep}${arrow}<button type="button" class="rc-stage${REC_STATE.stage === st.k ? " on" : ""}"
      onclick="window.recStage('${st.k}')">
      <span class="rc-stage-t">${esc(st.h)}${REC_ICONS[st.i]}</span>
      <span class="rc-stage-n">(${recStageCount(st.k)})</span></button>`;
  }).reverse().join("");

  const head = `<tr>
    <th class="pt-check"><button class="pt-box" onclick="window.recToggleAll(this)" aria-label="تحديد الكل">${CHK}</button></th>
    ${REC_COLS.map(c => `<th>${esc(c.h)}${c.s ? '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="margin-inline-start:6px"><path d="M6 9l6 6 6-6"/></svg>' : ""}</th>`).join("")}
    <th>إجراءات</th></tr>`;

  const body = rows.length ? rows.map(r => `<tr data-id="${r.id}" data-name="${esc(r.student || "")}">
      <td class="pt-check"><button class="pt-box" onclick="window.recToggle(this,'${jsAttr(r.id)}')" aria-label="تحديد">${CHK}</button></td>
      ${REC_COLS.map(c => `<td class="${c.k === "student" ? "pt-name" : ""}">${esc(r[c.k] == null ? "—" : r[c.k])}</td>`).join("")}
      <td class="pt-actions">
        <button class="row-btn" onclick="window.recAdvance('${jsAttr(r.id)}')" title="المرحلة التالية">${ic("arrowLeft", 14)}</button>
        <button class="row-btn" onclick="window.recBack('${jsAttr(r.id)}')" title="إرجاع">${ic("refresh", 14)}</button>
      </td></tr>`).join("")
    : `<tr><td colspan="${REC_COLS.length + 2}" class="rep-empty">
        ${noDataIcon(54)}
        <span>لا توجد بيانات</span></td></tr>`;

  return `<div class="page">
    <div class="ex-head">
      ${pageHead("رصد الاختبارات", "", backArrow())}
      <div class="rc-head-btns">
        <button type="button" class="ex-settings" onclick="window.go('admin/exams-settings')">الاعدادات${GEAR}</button>
        <button type="button" class="rc-new" onclick="window.recNew()">رصد اختبار جديد${PLUS}</button>
      </div>
    </div>

    <div class="ex-tabs">${TABS.map(t =>
      `<button type="button" class="ex-tab${REC_STATE.tab === t.k ? " on" : ""}" onclick="window.recTab('${t.k}')">${esc(t.h)}</button>`).join("")}</div>

    <div class="rc-pipe">${pipeline}</div>

    <div class="rc-tools">
      <button type="button" class="rc-transfer" onclick="window.recTransfer()">طلب تحويل اختبار <span>+</span></button>
      <button type="button" class="rc-ic del" onclick="window.recDelete()" title="حذف المحدَّد">${ic("trash", 20) || ""}
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 10v7M14 10v7"/></svg></button>
      <button type="button" class="rc-ic xls" onclick="window.recExport('csv')" title="تصدير Excel">
        <svg viewBox="0 0 32 32" width="24" height="24" fill="none">
          <path d="M9 3.6h10.4L26 10.2V27a1.4 1.4 0 01-1.4 1.4H9A1.4 1.4 0 017.6 27V5A1.4 1.4 0 019 3.6z" fill="#fff" stroke="#1c7578" stroke-width="1.7"/>
          <path d="M19.4 3.6V10H26" stroke="#1c7578" stroke-width="1.7" stroke-linejoin="round"/>
          <rect x="3" y="11" width="14" height="14" rx="2" fill="#1c7578"/>
          <path d="M7 14.6l6 6.8M13 14.6l-6 6.8" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/></svg></button>
      <button type="button" class="rc-ic cpy" onclick="window.recExport('copy')" title="نسخ الجدول">
        <svg viewBox="0 0 32 32" width="24" height="24" fill="none">
          <rect x="5.4" y="4.6" width="9.6" height="22.8" rx="2.4" fill="#fff" stroke="#239fa3" stroke-width="1.8"/>
          <rect x="16.4" y="4.6" width="9.6" height="22.8" rx="2.4" fill="#e7fbfc" stroke="#239fa3" stroke-width="1.8"/>
          <path d="M25.6 15.4l4.2 4.2-6.4 6.4-4.4.4.4-4.4z" fill="#239fa3"/></svg></button>
      <button type="button" class="rc-ic card" onclick="window.recExport('csv')" title="تصدير بطاقات">
        <svg viewBox="0 0 32 32" width="24" height="24" fill="none" stroke="#239fa3" stroke-width="1.8" stroke-linejoin="round">
          <rect x="3" y="7" width="26" height="18" rx="2.6" fill="#e7fbfc"/><path d="M3 13h26M8 19h6"/></svg></button>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable rec-table">
      <thead>${head}</thead><tbody id="recBody">${body}</tbody>
    </table></div></div>
  </div>`;
}


/* =========================================================================
   كشف اختبارات الطلاب / ات
   ========================================================================= */
const SHEET_STATE = { q: "", size: 10, deleted: false, sel: {} };

const SHEET_COLS = [
  { k: "student",  h: "اسم الطالب", s: 1 },
  { k: "nameEn",   h: "الاسم بالانجليزي" },
  { k: "username", h: "اسم المستخدم" },
  { k: "phone",    h: "رقم الواتس" },
  { k: "guardian", h: "جوال ولي الأمر" },
  { k: "email",    h: "البريد الإلكتروني" },
  { k: "birth",    h: "تاريخ الميلاد" },
  { k: "part",     h: "المنهج" },
  { k: "score",    h: "الدرجة" },
  { k: "result",   h: "النتيجة" }
];

function sheetRows() {
  const all = cur("exams") || [];
  const list = all.filter(e => SHEET_STATE.deleted ? e.deleted : !e.deleted);
  const q = SHEET_STATE.q;
  return q ? list.filter(e => String(e.student || "").indexOf(q) > -1) : list;
}

window.sheetSearch = function (v) { SHEET_STATE.q = String(v || "").trim(); SHEET_STATE.sel = {}; mount(); };
window.sheetSize   = function (n) { SHEET_STATE.size = Number(n) || 10; mount(); };
window.sheetDeleted = function () { SHEET_STATE.deleted = !SHEET_STATE.deleted; SHEET_STATE.sel = {}; mount(); };
window.sheetToggle = function (btn, id) {
  btn.classList.toggle("on");
  const on = btn.classList.contains("on");
  if (on) SHEET_STATE.sel[id] = true; else delete SHEET_STATE.sel[id];
  const tr = btn.closest("tr"); if (tr) tr.classList.toggle("sel", on);
};
window.sheetToggleAll = function (btn) {
  const on = btn.classList.toggle("on");
  SHEET_STATE.sel = {};
  document.querySelectorAll("#sheetBody tr[data-id]").forEach(tr => {
    const b = tr.querySelector(".pt-box");
    if (b) { b.classList.toggle("on", on); tr.classList.toggle("sel", on); }
    if (on) SHEET_STATE.sel[tr.dataset.id] = true;
  });
};
const sheetSel = () => Object.keys(SHEET_STATE.sel);

/* ---- تصدير ---- */
window.sheetExport = function (kind) {
  const rows = sheetRows();
  if (!rows.length) { showToast("لا توجد بيانات للتصدير", "warn"); return; }
  if (kind === "print") { window.pdfPrint(); return; }
  const head = SHEET_COLS.map(c => c.h);
  const body = rows.map(r => SHEET_COLS.map(c => r[c.k] == null ? "" : String(r[c.k])));
  if (kind === "copy") { tsvCopy([head].concat(body)); return; }
  csvDownload([head].concat(body), "كشف-اختبارات-الطلاب-" + todayISO() + ".csv");
  showToast("تم تنزيل الملف", "success");
};

/* ---- إرسال النتائج لأولياء الأمور ---- */
window.sheetSend = function () {
  const ids = sheetSel();
  if (!ids.length) { showToast("حدّد طالباً واحداً على الأقل", "warn"); return; }
  openModal("إرسال النتائج", ids.length + " طالب محدَّد",
    `<div class="form-grid">
      <div class="field full"><label>عنوان الرسالة <span class="req">*</span></label>
        <input id="shTitle" value="نتيجة الاختبار"></div>
      <div class="field full"><label>النص <span class="req">*</span></label>
        <textarea id="shBody" rows="3">نبارك لكم اجتياز الاختبار. تجدون التفاصيل في حساب الطالب.</textarea></div>
    </div>`,
    `<button class="btn btn-primary" data-action="sheet-send-do">إرسال</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.sheetSendDo = function () {
  const title = (val("#shTitle") || "").trim(), text = (val("#shBody") || "").trim();
  if (!title || !text) { showToast("العنوان والنص مطلوبان", "warn"); return; }
  const ids = sheetSel();
  if (!Array.isArray(DB.notifications)) DB.notifications = [];
  /* (٥٥٤) «أُرسلت» بعد قبول الخادم — وما رُفض لا يبقى، وتبقى النافذةُ والتحديد */
  const items = [];
  ids.forEach(id => {
    const e = (DB.exams || []).find(x => String(x.id) === String(id));
    if (!e) return;
    /* studentId يُوصل التنبيهَ إلى الطالب ووليّ أمره (٤٣٢): مرشّحُ الجرس يقارن
       toId بمعرّف الحساب لا بمعرّف الطالب، فكانت النتيجةُ لا تصل أحداً */
    const rec = { id: Date.now() + "-" + id, title, text, ts: Date.now(),
                  toId: e.studentId, studentId: String(e.studentId || ""), examId: String(e.id),
                  mosqueId: e.mosqueId || "", type: "info", read: false };
    DB.notifications.push(rec);
    items.push([rec, () => { const i = DB.notifications.indexOf(rec); if (i > -1) DB.notifications.splice(i, 1); }]);
  });
  return saveManyOrUndo("notifications", items).then(res => {
    if (res.bad) { mount(); return false; }
    SHEET_STATE.sel = {};
    closeModal();
    showToast("أُرسلت النتائج إلى " + res.ok + " طالب", "success");
    mount();
    return true;
  });
};

/* ---- الشهادات ---- */
window.sheetCert = function (mode) {
  const ids = sheetSel();
  if (!ids.length) { showToast("حدّد طالباً واحداً على الأقل", "warn"); return; }
  const rows = (DB.exams || []).filter(e => ids.indexOf(String(e.id)) > -1);

  if (mode === "send") {
    if (!Array.isArray(DB.notifications)) DB.notifications = [];
    /* (٥٥٥) «أُرسلت» بعد قبول الخادم — وما رُفض لا يبقى */
    const items = rows.map(e => {
      const rec = { id: "cert" + Date.now() + "-" + e.id, title: "شهادة اجتياز",
                    text: "تهانينا! شهادة اجتياز " + (e.part || "") + " متاحة في حسابك.",
                    ts: Date.now(), toId: e.studentId, studentId: String(e.studentId || ""), examId: String(e.id),
                    mosqueId: e.mosqueId || "", type: "success", read: false };
      DB.notifications.push(rec);
      return [rec, () => { const i = DB.notifications.indexOf(rec); if (i > -1) DB.notifications.splice(i, 1); }];
    });
    return saveManyOrUndo("notifications", items).then(res => {
      if (res.bad) { mount(); return false; }
      showToast("أُرسلت " + res.ok + " شهادة", "success");
      return true;
    });
  }

  /* تحميل: نافذة طباعة تحوي شهادة لكل طالب */
  const html = rows.map(e => `<div class="cert-page">
      <div class="cert-frame">
        <div class="cert-top">بسم الله الرحمن الرحيم</div>
        <h1>شهادة اجتياز</h1>
        <p class="cert-sub">${esc(complexName(STATE.complexId) || "ذات القرآنية")}</p>
        <p class="cert-body">تشهد إدارة المجمع بأن الطالب</p>
        <div class="cert-name">${esc(e.student || "—")}</div>
        <p class="cert-body">قد اجتاز اختبار <strong>${esc(e.part || "—")}</strong>
          بدرجة <strong>${esc(e.score == null ? "—" : e.score)}</strong>
          بتقدير <strong>${esc(e.result || "—")}</strong></p>
        <div class="cert-foot"><span>التاريخ: ${esc(e.date || new Date().toISOString().slice(0,10))}</span>
          <span>المُختبِر: ${esc((cur("teachers").find(t => String(t.id) === String(e.examinerId)) || {}).name || "—")}</span></div>
      </div></div>`).join("");
  const w = window.open("", "_blank");
  if (!w) { showToast("اسمح بالنوافذ المنبثقة لتحميل الشهادات", "warn"); return; }
  w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
    <title>الشهادات</title><style>
    body{font-family:"Tajawal","Segoe UI",Tahoma,sans-serif;margin:0;background:#eef1f1}
    .cert-page{width:297mm;height:210mm;padding:14mm;box-sizing:border-box;page-break-after:always;background:#fff}
    .cert-frame{height:100%;border:3px double #4bdee4;border-radius:8px;padding:22mm 18mm;text-align:center;
      display:flex;flex-direction:column;justify-content:center;gap:10px}
    .cert-top{color:#4bdee4;font-size:18px}
    h1{font-size:38px;color:#083e40;margin:6px 0}
    .cert-sub{color:#6d7d7e;font-size:16px;margin-bottom:18px}
    .cert-body{font-size:19px;color:#3a4d4e;line-height:2}
    .cert-name{font-size:32px;font-weight:800;color:#4bdee4;margin:8px 0}
    .cert-foot{display:flex;justify-content:space-between;margin-top:26px;font-size:15px;color:#6d7d7e}
    @media print{body{background:#fff}.cert-page{padding:0}}
    </style></head><body>${html}<script>window.onload=function(){window.print()}<\/script></body></html>`);
  w.document.close();
  showToast("جارٍ تجهيز " + rows.length + " شهادة", "success");
};

/* ---- حذف / استرجاع ---- */
window.sheetDelete = function () {
  const ids = sheetSel();
  if (!ids.length) { showToast("حدّد طالباً واحداً على الأقل", "warn"); return; }
  const back = SHEET_STATE.deleted;
  let foreign = 0;
  /* (٥٥٦) «نُقل/استُرجع» بعد قبول الخادم — وما رُفض يعود لحاله */
  const items = [];
  ids.forEach(id => {
    const e = (DB.exams || []).find(x => String(x.id) === String(id));
    if (!e) return;
    /* اختبارٌ من مسجدٍ آخر وُجِّه إليّ مشرفاً: أنقل مرحلتَه ولا أحذفه (٤٥٧) —
       كان يُعلَّم محذوفاً على الشاشة والخادمُ لا يكتب غيرَ المرحلة */
    if (examForeignToMe(e)) { foreign++; return; }
    const had = Object.prototype.hasOwnProperty.call(e, "deleted"), prev = e.deleted;
    e.deleted = back ? false : true;
    items.push([e, () => { if (had) e.deleted = prev; else delete e.deleted; }]);
  });
  if (foreign) showToast(toArabicDigits(foreign) + " من اختبارات مسجدٍ آخر: يحذفها مسجدُها لا مشرفُها", "warn");
  return saveManyOrUndo("exams", items).then(res => {
    if (res.bad) { mount(); return false; }
    SHEET_STATE.sel = {};
    if (res.ok) showToast(back ? "استُرجع " + res.ok + " اختبار" : "نُقل " + res.ok + " إلى المحذوفة", "success");
    mount();
    return true;
  });
};

function adminExamsSheet() {
  const all = sheetRows();
  const rows = all.slice(0, SHEET_STATE.size);
  const CHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  const CH  = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const CAL = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  const SR  = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></svg>';
  const SEND= '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2.5L10.8 13.2M21.5 2.5l-6.8 19-3.9-8.3-8.3-3.9z"/></svg>';
  const DL  = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 10.5L12 15l4.5-4.5M4 20h16"/></svg>';
  const TRASH='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 10v7M14 10v7"/></svg>';
  const PDFI= '<svg viewBox="0 0 32 32" width="24" height="24" fill="none"><path d="M7 3.6h11.4L25 10.2V27a1.4 1.4 0 01-1.4 1.4H7A1.4 1.4 0 015.6 27V5A1.4 1.4 0 017 3.6z" fill="#fff" stroke="#d64541" stroke-width="1.7"/><path d="M18.4 3.6V10h6.6" stroke="#d64541" stroke-width="1.7" stroke-linejoin="round"/><rect x="4" y="16.4" width="20" height="8" rx="1.6" fill="#d64541"/><text x="14" y="22.6" font-size="6" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">PDF</text></svg>';
  const XLS = '<svg viewBox="0 0 32 32" width="24" height="24" fill="none"><path d="M9 3.6h10.4L26 10.2V27a1.4 1.4 0 01-1.4 1.4H9A1.4 1.4 0 017.6 27V5A1.4 1.4 0 019 3.6z" fill="#fff" stroke="#1c7578" stroke-width="1.7"/><path d="M19.4 3.6V10H26" stroke="#1c7578" stroke-width="1.7" stroke-linejoin="round"/><rect x="3" y="11" width="14" height="14" rx="2" fill="#1c7578"/><path d="M7 14.6l6 6.8M13 14.6l-6 6.8" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/></svg>';
  const CPY = '<svg viewBox="0 0 32 32" width="24" height="24" fill="none"><rect x="5.4" y="4.6" width="9.6" height="22.8" rx="2.4" fill="#fff" stroke="#239fa3" stroke-width="1.8"/><rect x="16.4" y="4.6" width="9.6" height="22.8" rx="2.4" fill="#e7fbfc" stroke="#239fa3" stroke-width="1.8"/><path d="M25.6 15.4l4.2 4.2-6.4 6.4-4.4.4.4-4.4z" fill="#239fa3"/></svg>';
  const DOC = '<svg viewBox="0 0 32 32" width="24" height="24" fill="none" stroke="#a657b5" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h11l5 5v19a1 1 0 01-1 1H8a1 1 0 01-1-1V5a1 1 0 011-1z" fill="#f3e9f5"/><path d="M19 4v5h5M11 15l2 2 4-4M11 22h10"/></svg>';
  const CARD= '<svg viewBox="0 0 32 32" width="24" height="24" fill="none" stroke="#239fa3" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="7" width="26" height="18" rx="2.6" fill="#e7fbfc"/><path d="M3 13h26M8 19h6"/></svg>';
  const BOX = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 8v6M9 11.5l3 3 3-3"/></svg>';

  const head = `<tr>
    <th class="pt-check"><button class="pt-box" onclick="window.sheetToggleAll(this)" aria-label="تحديد الكل">${CHK}</button></th>
    ${SHEET_COLS.map(c => `<th>${esc(c.h)}${c.s ? CH : ""}</th>`).join("")}
    <th>إجراءات</th></tr>`;

  const body = rows.length ? rows.map(r => `<tr data-id="${r.id}" data-name="${esc(r.student || "")}">
      <td class="pt-check"><button class="pt-box" onclick="window.sheetToggle(this,'${jsAttr(r.id)}')" aria-label="تحديد">${CHK}</button></td>
      ${SHEET_COLS.map(c => `<td class="${c.k === "student" ? "pt-name" : ""}">${esc(r[c.k] == null ? "—" : r[c.k])}</td>`).join("")}
      <td class="pt-actions">
        <button class="row-btn" onclick="window.sheetCert('download')" title="شهادة">${ic("trophy", 14)}</button>
      </td></tr>`).join("")
    : `<tr><td colspan="${SHEET_COLS.length + 2}" class="rep-empty">
        ${noDataIcon(54)}
        <span>لا توجد بيانات</span></td></tr>`;

  return `<div class="page">
    ${pageHead("كشف اختبارات الطلاب / ات", "", backArrow())}


    <div class="sh-row1">
      <button type="button" class="sh-btn pdf"  onclick="window.sheetExport('print')">تحميل${PDFI}</button>
      <button type="button" class="sh-btn send" onclick="window.sheetSend()">إرسال${SEND}</button>
      <button type="button" class="sh-ic xls"   onclick="window.sheetExport('csv')" title="تصدير Excel" aria-label="تصدير Excel">${XLS}</button>
      <button type="button" class="sh-ic doc"   onclick="window.sheetExport('copy')" title="نسخ الكشف" aria-label="نسخ الكشف">${DOC}</button>
    </div>

    <div class="sh-row2">
      <button type="button" class="sh-btn danger${SHEET_STATE.deleted ? " on" : ""}" onclick="window.sheetDeleted()">
        ${SHEET_STATE.deleted ? "العودة للكشف" : "الاختبارات المحذوفة"}${TRASH}</button>
      <button type="button" class="sh-btn plain" onclick="window.sheetCert('send')">إرسال الشهادات${SEND}</button>
      <button type="button" class="sh-btn plain" onclick="window.sheetCert('download')">تحميل الشهادات${DL}</button>
      <div class="sh-search">${SR}<input value="${esc(SHEET_STATE.q)}" placeholder="بحث عن طالب بالاسم"
        onchange="window.sheetSearch(this.value)"></div>
    </div>

    <div class="rc-tools sh-tools">
      <button type="button" class="rc-ic del" onclick="window.sheetDelete()" title="${SHEET_STATE.deleted ? "استرجاع" : "حذف المحدَّد"}">${TRASH}</button>
      <button type="button" class="rc-ic" onclick="window.sheetExport('csv')" title="تنزيل">${BOX}</button>
      <button type="button" class="rc-ic xls" onclick="window.sheetExport('csv')" title="Excel">${XLS}</button>
      <button type="button" class="rc-ic cpy" onclick="window.sheetExport('copy')" title="نسخ">${CPY}</button>
      <button type="button" class="rc-ic cpy" onclick="window.sheetCert('download')" title="شهادات">${DOC}</button>
      <button type="button" class="rc-ic crd" onclick="window.sheetExport('csv')" title="بطاقات" aria-label="بطاقات">${CARD}</button>
      <span class="sh-count">${all.length} سجل</span>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable rec-table">
      <thead>${head}</thead><tbody id="sheetBody">${body}</tbody>
    </table></div></div>
  </div>`;
}


/* =========================================================================
   سجل اختبارات الطلاب / ات — تقرير لطالب بعينه
   القوائم متسلسلة: المنشأة تحصر الحلقات، والحلقة تحصر الطلاب.
   ========================================================================= */
const LOG_STATE = { fac: "", circle: "", student: "" };

function logCircles() {
  const all = cur("circles");
  if (!LOG_STATE.fac) return all;
  return all.filter(c => String(c.mosqueId) === LOG_STATE.fac || String(c.complexId) === LOG_STATE.fac);
}
function logStudents() {
  const all = cur("students");
  if (LOG_STATE.circle) return all.filter(x => String(x.circleId) === LOG_STATE.circle);
  const ids = logCircles().map(c => String(c.id));
  return LOG_STATE.fac ? all.filter(x => ids.indexOf(String(x.circleId)) > -1) : all;
}
function logExams() {
  const ex = cur("exams") || [];
  if (LOG_STATE.student) return ex.filter(e => String(e.studentId) === LOG_STATE.student);
  const ids = logStudents().map(x => String(x.id));
  return ex.filter(e => ids.indexOf(String(e.studentId)) > -1);
}

window.logPick = function (what, v) {
  if (what === "fac")     { LOG_STATE.fac = v; LOG_STATE.circle = ""; LOG_STATE.student = ""; }
  if (what === "circle")  { LOG_STATE.circle = v; LOG_STATE.student = ""; }
  if (what === "student") { LOG_STATE.student = v; }
  mount();
};
window.logPrint = function () {
  if (!LOG_STATE.student) { showToast("اختر الطالب أولاً لطباعة سجله", "warn"); return; }
  window.pdfPrint();
};

function adminExamsLog() {
  const facs = cur("complexes").concat(cur("mosques"));
  const circles = logCircles(), studs = logStudents(), exams = logExams();
  const stu = cur("students").find(x => String(x.id) === LOG_STATE.student);

  const teachers = new Set(exams.map(e => String(e.examinerId)).filter(Boolean));
  const circleIds = new Set(exams.map(e => String(e.circleId)).filter(Boolean));

  const dates = exams.map(e => e.date).filter(Boolean).sort();
  const today = todayISO().replace(/-/g, "/");

  const CH  = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const CAL = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  const PDFI= '<svg viewBox="0 0 32 32" width="24" height="24" fill="none"><path d="M7 3.6h11.4L25 10.2V27a1.4 1.4 0 01-1.4 1.4H7A1.4 1.4 0 015.6 27V5A1.4 1.4 0 017 3.6z" fill="#fff" stroke="#d64541" stroke-width="1.7"/><path d="M18.4 3.6V10h6.6" stroke="#d64541" stroke-width="1.7" stroke-linejoin="round"/><rect x="4" y="16.4" width="20" height="8" rx="1.6" fill="#d64541"/><text x="14" y="22.6" font-size="6" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">PDF</text></svg>';

  const sel = (label, count, key, value, options, placeholder) => `
    <div class="lg-pick">
      <label>${esc(label)} (${count})</label>
      <div class="lg-sel">
        <select onchange="window.logPick('${key}', this.value)">
          <option value="">${esc(placeholder)}</option>
          ${options.map(o => `<option value="${o.id}"${String(o.id) === value ? " selected" : ""}>${esc(o.name || "—")}</option>`).join("")}
        </select>${CH}
      </div>
    </div>`;

  const photo = stu && stu.photo
    ? `<img src="${esc(stu.photo)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'lg-initials',textContent:'${jsAttr(initials(stu.name || "?"))}'}))">`
    : `<span class="lg-initials">${stu ? esc(initials(stu.name || "?")) : "—"}</span>`;

  return `<div class="page">
    ${pageHead("سجل اختبارات الطلاب / ات", "", backArrow())}


    <div class="lg-tools">
      <button type="button" class="sh-btn pdf" onclick="window.logPrint()">تحميل${PDFI}</button>
    </div>

    <div class="lg-picks">
      ${sel("إختر المنشأة", facs.length, "fac", LOG_STATE.fac, facs, "كل المنشآت")}
      ${sel("إختر الحلقة", circles.length, "circle", LOG_STATE.circle, circles,
            LOG_STATE.circle ? "" : "الحلقات المختارة (" + circles.length + ")")}
      ${sel("إختر الطالب", studs.length, "student", LOG_STATE.student, studs, "إختر")}
    </div>

    <div class="lg-header">
      <div class="lg-logo"><img src="/logo-mark.svg" alt="" onerror="this.remove()"></div>
      <div class="lg-photo">${photo}</div>
      <div class="lg-dates">
        <strong>تاريخ بداية ونهاية التقرير</strong>
        <span>${dates.length ? esc(dates[0].replace(/-/g, "/")) : "- -"}</span>
        <span>${dates.length ? esc(dates[dates.length - 1].replace(/-/g, "/")) : today}</span>
      </div>
    </div>

    ${stu ? `<div class="lg-who">سجل الطالب: <strong>${esc(stu.name || "—")}</strong></div>` : ""}

    <div class="ex-kpis lg-kpis">
      ${exKpi("الأختبارات", exams.length,      "#9a07be", "#f1dcf6", "test", "exam")}
      ${exKpi("الحلقات",    circleIds.size,    "#cd6141", "#f8e7e3", "circ", "circle")}
      ${exKpi("المعلمين",   teachers.size,     "#16aeb3", "#e9f6ef", "stud", "student")}
    </div>

    ${exams.length ? `<div class="pt-wrap"><div class="pt-scroll"><table class="ptable rec-table">
      <thead><tr><th>التاريخ</th><th>المنهج</th><th>الدرجة</th><th>النتيجة</th><th>المُختبِر</th><th>المرحلة</th></tr></thead>
      <tbody>${exams.map(e => {
        const t = cur("teachers").find(x => String(x.id) === String(e.examinerId));
        const st2 = EXAM_STAGES.find(x => x.k === (e.stage || "await-sup"));
        return `<tr><td class="pt-num">${esc(e.date || "—")}</td><td>${esc(e.part || "—")}</td>
          <td class="pt-num">${esc(e.score == null ? "—" : e.score)}</td>
          <td>${esc(e.result || "—")}</td><td>${esc(t ? t.name : "—")}</td>
          <td>${esc(st2 ? st2.h : "—")}</td></tr>`;
      }).join("")}</tbody></table></div></div>`
    : `<div class="card"><div class="rep-empty" style="display:block;height:auto;padding:34px 0">
        ${noDataIcon(54)}
        <span>${LOG_STATE.student ? "لا توجد اختبارات لهذا الطالب" : "اختر الطالب لعرض سجله"}</span></div></div>`}
  </div>`;
}


/* =========================================================================
   كشوف المكافآت
   ========================================================================= */
const RWD_STATE = { kind: "all", layer: "", status: "", merge: false, size: 10, sel: {} };

const RWD_KINDS = [
  { k: "all",      h: "جميع المكافآت" },
  { k: "student",  h: "مكافآت الطلاب" },
  { k: "teacher",  h: "مكافآت المعلمين" },
  { k: "manager",  h: "مكافآت المدراء" }
];
const RWD_STATUS = [
  { k: "",         h: "الكل" },
  { k: "new",      h: "جديدة" },
  { k: "progress", h: "تحت الاجراء" },
  { k: "paid",     h: "تم الصرف" },
  { k: "canceled", h: "ملغاة" }
];
const RWD_COLS = [
  { k: "person",   h: "اسم الطالب" },
  { k: "phone",    h: "رقم هاتف الطالب" },
  { k: "guardian", h: "رقم هاتف ولي أمر الطالب" },
  { k: "nameEn",   h: "الاسم بالانجليزي" },
  { k: "username", h: "اسم المستخدم" },
  { k: "email",    h: "البريد الإلكتروني" },
  { k: "birth",    h: "تاريخ الميلاد" },
  { k: "amount",   h: "المكافأة" },
  { k: "statusAr", h: "الحالة" }
];

function rwdRows() {
  let list = (cur("rewards") || []).slice();
  if (RWD_STATE.kind !== "all")  list = list.filter(r => (r.kind || "student") === RWD_STATE.kind);
  if (RWD_STATE.status)          list = list.filter(r => (r.status || "new") === RWD_STATE.status);
  if (RWD_STATE.layer)           list = list.filter(r => String(r.layerId) === RWD_STATE.layer);
  list = list.map(r => Object.assign({}, r, {
    statusAr: (RWD_STATUS.find(x => x.k === (r.status || "new")) || {}).h || "جديدة"
  }));

  /* دمج المكافآت: سطر واحد لكل شخص بمجموع مبالغه */
  if (RWD_STATE.merge) {
    const m = {};
    list.forEach(r => {
      const k = String(r.personId || r.person);
      if (!m[k]) m[k] = Object.assign({}, r, { amount: 0, _n: 0 });
      m[k].amount += Number(r.amount) || 0;
      m[k]._n++;
      m[k].id = "merge-" + k;
      m[k].statusAr = m[k]._n > 1 ? "مدمجة (" + m[k]._n + ")" : m[k].statusAr;
    });
    list = Object.values(m);
  }
  return list;
}

window.rwdKind   = function (k) { RWD_STATE.kind = k; RWD_STATE.sel = {}; mount(); };
window.rwdLayer  = function (v) { RWD_STATE.layer = v; RWD_STATE.sel = {}; mount(); };
window.rwdStatus = function (v) { RWD_STATE.status = v; RWD_STATE.sel = {}; mount(); };
window.rwdMerge  = function () { RWD_STATE.merge = !RWD_STATE.merge; RWD_STATE.sel = {}; mount(); };
window.rwdSize   = function (n) { RWD_STATE.size = Number(n) || 10; mount(); };
window.rwdToggle = function (btn, id) {
  btn.classList.toggle("on");
  const on = btn.classList.contains("on");
  if (on) RWD_STATE.sel[id] = true; else delete RWD_STATE.sel[id];
  const tr = btn.closest("tr"); if (tr) tr.classList.toggle("sel", on);
};
window.rwdToggleAll = function (btn) {
  const on = btn.classList.toggle("on");
  RWD_STATE.sel = {};
  document.querySelectorAll("#rwdBody tr[data-id]").forEach(tr => {
    const b = tr.querySelector(".pt-box");
    if (b) { b.classList.toggle("on", on); tr.classList.toggle("sel", on); }
    if (on) RWD_STATE.sel[tr.dataset.id] = true;
  });
};
const rwdSel = () => Object.keys(RWD_STATE.sel);

/* ---- تحويل الحالة ---- */
window.rwdMove = function (to) {
  const ids = rwdSel();
  if (!ids.length) { showToast("حدّد مكافأة واحدة على الأقل", "warn"); return; }
  if (RWD_STATE.merge) { showToast("أوقف «دمج المكافآت» قبل تغيير الحالة", "warn"); return; }
  const name = (RWD_STATUS.find(x => x.k === to) || {}).h || to;
  /* (٥٤٢) «حُوِّل» بعد قبول الخادم لكلٍّ منها — وما رُفض يعود لحالته */
  const jobs = [];
  ids.forEach(id => {
    const r = (DB.rewards || []).find(x => String(x.id) === String(id));
    if (!r) return;
    const snap = JSON.parse(JSON.stringify(r));
    r.status = to; r.statusAt = Date.now();
    jobs.push(Promise.resolve(persistSet("rewards", r)).then(ok => { if (ok === false) { recRestore(r, snap); return false; } return true; }));
  });
  return Promise.all(jobs).then(res => {
    const n = res.filter(x => x === true).length;
    if (res.some(x => x === false)) { mount(); return false; }
    RWD_STATE.sel = {};
    showToast("حُوِّل " + n + " إلى: " + name, "success");
    mount();
    return true;
  });
};

window.rwdExport = function (kind) {
  const rows = rwdRows();
  if (!rows.length) { showToast("لا توجد بيانات للتصدير", "warn"); return; }
  if (kind === "print") { window.pdfPrint(); return; }
  const head = RWD_COLS.map(c => c.h);
  const body = rows.map(r => RWD_COLS.map(c => r[c.k] == null ? "" : String(r[c.k])));
  if (kind === "copy") { tsvCopy([head].concat(body)); return; }
  csvDownload([head].concat(body), "كشوف-المكافآت-" + todayISO() + ".csv");
  showToast("تم تنزيل الملف", "success");
};

function adminExamsRewards() {
  const all = rwdRows();
  const rows = all.slice(0, RWD_STATE.size);
  const facs = cur("complexes").concat(cur("mosques"));
  const total = all.reduce((n, r) => n + (Number(r.amount) || 0), 0);

  const CHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  const CH  = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const CAL = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  const PAID= '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7H8a3 3 0 010-6h9v6M4 7v12a3 3 0 003 3h13V7"/><path d="M15.5 14.5l1.6 1.6 3.4-3.4"/></svg>';
  const CLK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.4 2"/></svg>';
  const INFO= '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6h.01"/></svg>';
  const PDFI= '<svg viewBox="0 0 32 32" width="23" height="23" fill="none"><path d="M7 3.6h11.4L25 10.2V27a1.4 1.4 0 01-1.4 1.4H7A1.4 1.4 0 015.6 27V5A1.4 1.4 0 017 3.6z" fill="#fff" stroke="#d64541" stroke-width="1.7"/><path d="M18.4 3.6V10h6.6" stroke="#d64541" stroke-width="1.7" stroke-linejoin="round"/><rect x="4" y="16.4" width="20" height="8" rx="1.6" fill="#d64541"/><text x="14" y="22.6" font-size="6" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">PDF</text></svg>';
  const XLS = '<svg viewBox="0 0 32 32" width="23" height="23" fill="none"><path d="M9 3.6h10.4L26 10.2V27a1.4 1.4 0 01-1.4 1.4H9A1.4 1.4 0 017.6 27V5A1.4 1.4 0 019 3.6z" fill="#fff" stroke="#1c7578" stroke-width="1.7"/><path d="M19.4 3.6V10H26" stroke="#1c7578" stroke-width="1.7" stroke-linejoin="round"/><rect x="3" y="11" width="14" height="14" rx="2" fill="#1c7578"/><path d="M7 14.6l6 6.8M13 14.6l-6 6.8" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/></svg>';
  const CPY = '<svg viewBox="0 0 32 32" width="23" height="23" fill="none"><rect x="5.4" y="4.6" width="9.6" height="22.8" rx="2.4" fill="#fff" stroke="#239fa3" stroke-width="1.8"/><rect x="16.4" y="4.6" width="9.6" height="22.8" rx="2.4" fill="#e7fbfc" stroke="#239fa3" stroke-width="1.8"/><path d="M25.6 15.4l4.2 4.2-6.4 6.4-4.4.4.4-4.4z" fill="#239fa3"/></svg>';

  const head = `<tr>
    <th class="pt-check"><button class="pt-box" onclick="window.rwdToggleAll(this)" aria-label="تحديد الكل">${CHK}</button></th>
    ${RWD_COLS.map(c => `<th>${esc(c.h)}</th>`).join("")}<th>إجراءات</th></tr>`;

  const body = rows.length ? rows.map(r => `<tr data-id="${r.id}">
      <td class="pt-check"><button class="pt-box" onclick="window.rwdToggle(this,'${jsAttr(r.id)}')" aria-label="تحديد">${CHK}</button></td>
      ${RWD_COLS.map(c => {
        if (c.k === "statusAr") {
          const st = r.status || "new";
          const tone = st === "paid" ? "on" : st === "progress" ? "warn" : st === "canceled" ? "off" : "new";
          return `<td><span class="rwd-badge ${tone}">${esc(r.statusAr)}</span></td>`;
        }
        if (c.k === "amount") return `<td class="pt-num">${esc(r.amount == null ? "—" : r.amount)}</td>`;
        return `<td class="${c.k === "person" ? "pt-name" : ""}">${esc(r[c.k] == null ? "—" : r[c.k])}</td>`;
      }).join("")}
      <td class="pt-actions">
        <button class="row-btn" onclick="window.rwdMove('paid')" title="تم الصرف">${ic("check", 14)}</button>
      </td></tr>`).join("")
    : `<tr><td colspan="${RWD_COLS.length + 2}" class="rep-empty">
        ${noDataIcon(54)}
        <span>لا توجد بيانات</span></td></tr>`;

  return `<div class="page">
    ${pageHead("كشوف المكافآت", "", backArrow())}


    <div class="rwd-kinds">${RWD_KINDS.map(k =>
      `<button type="button" class="rwd-kind${RWD_STATE.kind === k.k ? " on" : ""}" onclick="window.rwdKind('${k.k}')">${esc(k.h)}</button>`).join("")}</div>

    <div class="rwd-filter">
      <div class="lg-pick">
        <label>حسب الطبقة</label>
        <div class="lg-sel"><select onchange="window.rwdLayer(this.value)">
          <option value="">الفرع (${esc(complexName(STATE.complexId) || "كل المنشآت")})</option>
          ${facs.map(f => `<option value="${f.id}"${String(f.id) === RWD_STATE.layer ? " selected" : ""}>${esc(f.name || "—")}</option>`).join("")}
        </select>${CH}</div>
      </div>
      <div class="lg-pick">
        <label>حالات للمكافاة</label>
        <div class="lg-sel"><select onchange="window.rwdStatus(this.value)">
          ${RWD_STATUS.map(x => `<option value="${x.k}"${x.k === RWD_STATE.status ? " selected" : ""}>${esc(x.h)}</option>`).join("")}
        </select>${CH}</div>
      </div>
      <button type="button" class="rwd-merge${RWD_STATE.merge ? " on" : ""}" onclick="window.rwdMerge()"
        title="يدمج مكافآت الشخص الواحد في سطر واحد بمجموع المبالغ">
        <span class="rwd-sw"><i></i></span>
        <span>دمج المكافآت</span>${INFO}
      </button>
    </div>

    <div class="rwd-title">تفاصيل المكافآت ${all.length ? `<b>(${all.length}${total ? " · " + total + " ريال" : ""})</b>` : ""}</div>

    <div class="rc-tools rwd-tools">
      <button type="button" class="rwd-btn paid" onclick="window.rwdMove('paid')">تحويل إلى تم الصرف${PAID}</button>
      <button type="button" class="rwd-btn prog" onclick="window.rwdMove('progress')">تحويل إلى تحت الاجراء${CLK}</button>
      <button type="button" class="rc-ic" onclick="window.rwdExport('print')" title="تحميل PDF">${PDFI}</button>
      <button type="button" class="rc-ic xls" onclick="window.rwdExport('csv')" title="تصدير Excel">${XLS}</button>
      <button type="button" class="rc-ic cpy" onclick="window.rwdExport('copy')" title="نسخ الكشف">${CPY}</button>
      <select class="rep-size" onchange="window.rwdSize(this.value)">
        ${[10, 25, 50, 100].map(n => `<option value="${n}"${n === RWD_STATE.size ? " selected" : ""}>${n}</option>`).join("")}
      </select>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable rec-table">
      <thead>${head}</thead><tbody id="rwdBody">${body}</tbody>
    </table></div></div>
  </div>`;
}


/* =========================================================================
   إعدادات الاختبارات — قائمة جانبية + لوحة لكل قسم
   ========================================================================= */
const XS_STATE = { sec: "paths", sel: {} };

const XS_SECTIONS = [
  { g: "إعدادات الإختبار" },
  { k: "paths",    h: "المسارات و الاختبارات", i: "folder" },
  { k: "rewards",  h: "مكافآت الاختبار",        i: "gift" },
  { k: "transfer", h: "آلية طلب تحويل الاختبار", i: "swap" },
  { k: "bank",     h: "بنك الأسئلة",            i: "bank" },
  { k: "gen",      h: "آلية توليد الأسئلة",     i: "gen" },
  { g: "إعدادات عامة" },
  { k: "supers",   h: "مشرفي الاختبارات",       i: "person" },
  { k: "boards",   h: "لجان الاختبارات",        i: "people" },
  { k: "auto",     h: "تحويل الاختبار التلقائي", i: "refresh" },
  { k: "certs",    h: "تصميم الشهادات",         i: "cert" }
];

const XS_ICONS = {
  folder:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 012-2h4l2 2.4h8a2 2 0 012 2V18a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>',
  gift:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="9" width="18" height="12" rx="1.6"/><path d="M2.4 9h19.2M12 9v12M12 9S9.4 4 7.2 4a2.4 2.4 0 000 5M12 9s2.6-5 4.8-5a2.4 2.4 0 010 5"/></svg>',
  swap:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5h13.5M14.5 5l3.5 3.5-3.5 3.5M20 15.5H6.5M9.5 12L6 15.5 9.5 19"/></svg>',
  bank:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.4L12 4l9 5.4M4.6 9.4V19M9.4 9.4V19M14.6 9.4V19M19.4 9.4V19M2.6 19h18.8"/></svg>',
  gen:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h4M4 4v4M20 4h-4M20 4v4M4 20h4M4 20v-4M20 20h-4M20 20v-4"/><path d="M12 8.6v6.8M8.6 12h6.8"/></svg>',
  person:'<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="12" cy="7.6" r="3.6"/><path d="M12 13c-4.2 0-7.6 2.4-7.6 5.4V20h15.2v-1.6c0-3-3.4-5.4-7.6-5.4z"/></svg>',
  people:'<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="8.4" cy="8" r="3.2"/><circle cx="16.6" cy="8.6" r="2.6"/><path d="M8.4 13c-3.6 0-6.4 2-6.4 4.6V19.6h12.8v-2c0-2.6-2.8-4.6-6.4-4.6zM16.6 13.2c-1 0-1.9.2-2.7.5 1.3 1 2.1 2.4 2.1 4v1.9H22v-2c0-2.4-2.4-4.4-5.4-4.4z"/></svg>',
  refresh:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 12a8.5 8.5 0 01-14.6 6M3.5 12a8.5 8.5 0 0114.6-6"/><path d="M3.5 6v5h5M20.5 18v-5h-5"/></svg>',
  cert:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h13l3 3v13a1 1 0 01-1 1H4a1 1 0 01-1-1V5a1 1 0 011-1z"/><path d="M7 9h8M7 12.4h6"/><circle cx="15.6" cy="16.4" r="2.4"/><path d="M14 18.4v3l1.6-1 1.6 1v-3"/></svg>'
};

const XS_PATH_COLS = [
  { k: "name",   h: "اسم المسار" },
  { k: "status", h: "الحالة" },
  { k: "owner",  h: "مالك الاختبار" },
  { k: "count",  h: "عدد الاختبارات" },
  { k: "num",    h: "عدد" }
];

const xsPaths = () => (cur("examPaths") || []);

window.xsSec = function (k) { XS_STATE.sec = k; XS_STATE.sel = {}; XCM.rows = null; XAU.rows = null; mount(); };
window.xsToggle = function (btn, id) {
  btn.classList.toggle("on");
  const on = btn.classList.contains("on");
  if (on) XS_STATE.sel[id] = true; else delete XS_STATE.sel[id];
  const tr = btn.closest("tr"); if (tr) tr.classList.toggle("sel", on);
};
window.xsToggleAll = function (btn) {
  const on = btn.classList.toggle("on");
  XS_STATE.sel = {};
  document.querySelectorAll("#xsBody tr[data-id]").forEach(tr => {
    const b = tr.querySelector(".pt-box");
    if (b) { b.classList.toggle("on", on); tr.classList.toggle("sel", on); }
    if (on) XS_STATE.sel[tr.dataset.id] = true;
  });
};
const xsSel = () => Object.keys(XS_STATE.sel);

/* ---- إضافة / تعديل مسار ---- */
window.xsPathForm = function (id) {
  const facs = cur("complexes").concat(cur("mosques"));
  const r = id ? xsPaths().find(x => String(x.id) === String(id)) : null;
  openModal(r ? "تعديل المسار" : "إضافة مسار", "",
    `<input type="hidden" id="xpId" value="${r ? esc(r.id) : ""}">
     <div class="form-grid">
      <div class="field full"><label>اسم المسار <span class="req">*</span></label>
        <input id="xpName" value="${r ? esc(r.name || "") : ""}" placeholder="مثال: الطلاب"></div>
      <div class="field"><label>مالك الاختبار</label>
        <select id="xpOwner">${facs.map(f => `<option value="${esc(f.name)}"${r && r.owner === f.name ? " selected" : ""}>${esc(f.name)}</option>`).join("")}</select></div>
      <div class="field"><label>عدد الاختبارات</label>
        <input type="number" id="xpCount" min="0" value="${r ? Number(r.count) || 0 : 1}"></div>
      <div class="field full"><label>الحالة</label>
        <select id="xpStatus">
          <option value="فعال"${!r || r.status === "فعال" ? " selected" : ""}>فعال</option>
          <option value="متوقف"${r && r.status === "متوقف" ? " selected" : ""}>متوقف</option>
        </select></div>
     </div>`,
    `<button class="btn btn-primary" data-action="xs-path-save">${r ? "حفظ" : "إضافة"}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.xsPathSave = function () {
  const name = (val("#xpName") || "").trim();
  if (!name) { showToast("اسم المسار مطلوب", "warn"); return; }
  if (!Array.isArray(DB.examPaths)) DB.examPaths = [];
  const id = val("#xpId");
  const data = { name, owner: val("#xpOwner") || "—", count: Number(val("#xpCount")) || 0,
                 status: val("#xpStatus") || "فعال", num: "" };
  /* (٥٤٣) «حُفظ/أُضيف» بعد قبول الخادم — وإن رُفض يعود السجلُّ كما كان أو يُرفع */
  if (id) {
    const r = DB.examPaths.find(x => String(x.id) === String(id));
    if (!r) { closeModal(); mount(); return; }
    const snap = JSON.parse(JSON.stringify(r));
    Object.assign(r, data);
    return saveOrUndo("examPaths", r, () => recRestore(r, snap)).then(ok => {
      if (!ok) return false;
      showToast("حُفظ المسار", "success");
      closeModal(); mount(); return true;
    });
  }
  const r = Object.assign({ id: "xp" + Date.now() }, data);
  DB.examPaths.push(r);
  return saveOrUndo("examPaths", r, () => { const i = DB.examPaths.indexOf(r); if (i > -1) DB.examPaths.splice(i, 1); }).then(ok => {
    if (!ok) return false;
    showToast("أُضيف المسار", "success");
    closeModal(); mount(); return true;
  });
};
window.xsPathEdit = function () {
  const ids = xsSel();
  if (ids.length !== 1) { showToast("حدّد مساراً واحداً للتعديل", "warn"); return; }
  window.xsPathForm(ids[0]);
};
window.xsPathDelete = function () {
  const ids = xsSel();
  if (!ids.length) { showToast("حدّد مساراً واحداً على الأقل", "warn"); return; }
  openModal("تأكيد الحذف", "",
    noteCard(`سيتم حذف <strong>${ids.length}</strong> مسار نهائياً.`),
    `<button class="btn btn-danger" data-action="xs-path-del-do">حذف نهائي</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.xsPathDeleteDo = function () {
  const ids = xsSel();
  ids.forEach(id => {
    const i = (DB.examPaths || []).findIndex(x => String(x.id) === String(id));
    if (i > -1) { DB.examPaths.splice(i, 1); persistDelete("examPaths", id); }
  });
  XS_STATE.sel = {}; closeModal();
  showToast("حُذف " + ids.length + " مسار", "success"); mount();
};
window.xsPathStatus = function (to) {
  const ids = xsSel();
  if (!ids.length) { showToast("حدّد مساراً واحداً على الأقل", "warn"); return; }
  /* (٥٦٢) «فُعِّل/أُوقف» بعد قبول الخادم — وما رُفض يعود كما كان */
  const items = [];
  ids.forEach(id => {
    const r = (DB.examPaths || []).find(x => String(x.id) === String(id));
    if (r) { const prev = r.status; r.status = to; items.push([r, () => { r.status = prev; }]); }
  });
  return saveManyOrUndo("examPaths", items).then(res => {
    if (res.bad) { mount(); return false; }
    XS_STATE.sel = {};
    showToast((to === "فعال" ? "فُعِّل " : "أُوقف ") + res.ok + " مسار", "success"); mount();
    return true;
  });
};

/* ---- حفظ إعداد عام ---- */
window.xsSaveOpt = function (key, v) {
  /* (٥٤٤) «حُفظ» بعد قبول الخادم — وإن رُفض يعود الإعدادُ كما كان */
  const _snap = JSON.stringify(DB.settings || {});
  if (!DB.settings) DB.settings = {};
  DB.settings[key] = v;
  return saveOrUndo("settings", { id: "exams", ...DB.settings }, () => cfgUndo(_snap)).then(ok => {
    if (!ok) return false;
    showToast("حُفظ الإعداد", "success");
    return true;
  });
};

function xsPanelPaths() {
  const rows = xsPaths();
  const CHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  const A='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8.2v7.6M8.2 12h7.6"/></svg>';
  const P='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 3.5l4 4L8 20H4v-4z"/></svg>';
  const D='<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><path d="M9.4 3h5.2c.5 0 .9.4.9.9V5h4.1c.5 0 .9.4.9.9s-.4.9-.9.9h-.9v12.4c0 1-.8 1.8-1.8 1.8H7.1c-1 0-1.8-.8-1.8-1.8V6.8h-.9c-.5 0-.9-.4-.9-.9S3.9 5 4.4 5h4.1V3.9c0-.5.4-.9.9-.9z"/></svg>';
  const S='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><rect x="8.8" y="8.8" width="6.4" height="6.4" rx="1.2" fill="currentColor" stroke="none"/></svg>';
  const R='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M10.2 8.3l6 3.7-6 3.7z" fill="currentColor" stroke="none"/></svg>';

  return `<div class="fac-toolbar xs-toolbar">
      <div class="fac-tools">
        <button class="fac-tbtn play" onclick="window.xsPathStatus('فعال')" title="تفعيل المحدَّد">${R}</button>
        <button class="fac-tbtn stop" onclick="window.xsPathStatus('متوقف')" title="إيقاف المحدَّد">${S}</button>
        <button class="fac-tbtn del"  onclick="window.xsPathDelete()" title="حذف المحدَّد">${D}</button>
        <button class="fac-tbtn edit" onclick="window.xsPathEdit()" title="تعديل المحدَّد">${P}</button>
        <button class="fac-tbtn add"  onclick="window.xsPathForm()" title="إضافة مسار">${A}</button>
      </div>
    </div>
    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable rec-table">
      <thead><tr>
        <th class="pt-check"><button class="pt-box" onclick="window.xsToggleAll(this)" aria-label="تحديد الكل">${CHK}</button></th>
        ${XS_PATH_COLS.map(c => `<th>${esc(c.h)}</th>`).join("")}<th>إجراءات</th>
      </tr></thead>
      <tbody id="xsBody">${rows.length ? rows.map(r => `<tr data-id="${r.id}">
        <td class="pt-check"><button class="pt-box" onclick="window.xsToggle(this,'${jsAttr(r.id)}')" aria-label="تحديد">${CHK}</button></td>
        <td class="pt-name">${esc(r.name || "—")}</td>
        <td><span class="pt-badge ${r.status === "متوقف" ? "off" : "on"}">${esc(r.status || "فعال")}</span></td>
        <td>${esc(r.owner || "—")}</td>
        <td class="pt-num">${esc(r.count == null ? "—" : r.count)}</td>
        <td class="pt-num">${esc(r.num || "")}</td>
        <td class="pt-actions">
          <button class="row-btn danger" onclick="window.xsToggle(this.closest('tr').querySelector('.pt-box'),'${jsAttr(r.id)}');window.xsPathDelete()" title="حذف">${ic("trash",14)}</button>
          <button class="row-btn" onclick="window.xsPathForm('${jsAttr(r.id)}')" title="تعديل">${ic("edit",14)}</button>
          <button class="row-btn" onclick="window.xsPathForm()" title="إضافة">${ic("plus",14)}</button>
        </td></tr>`).join("")
      : `<tr><td colspan="${XS_PATH_COLS.length + 2}" class="rep-empty">
          ${noDataIcon(50)}
          <span>لا توجد مسارات — أضف مساراً من زر <b>+</b></span></td></tr>`}
      </tbody></table></div></div>`;
}

/* لوحات الإعدادات العامة — مفاتيح وحقول تُحفظ فعلياً */
function xsOptRow(label, key, type, def, hint) {
  const v = (DB.settings || {})[key];
  const cur2 = v == null ? def : v;
  if (type === "switch") {
    return `<div class="toggle-row"><div class="tr-text"><strong>${esc(label)}</strong>${hint ? `<small>${esc(hint)}</small>` : ""}</div>
      <label class="switch"><input type="checkbox" ${cur2 ? "checked" : ""}
        onchange="window.xsSaveOpt('${key}', this.checked)"><span class="slider"></span></label></div>`;
  }
  return `<div class="field"><label>${esc(label)}</label>
    <input type="${type}" value="${esc(cur2)}" onchange="window.xsSaveOpt('${key}', this.value)">
    ${hint ? `<span class="hint">${esc(hint)}</span>` : ""}</div>`;
}


/* =========================================================================
   لوحة «مكافآت الاختبار» — توزيع نسب بحساب لحظي
   ========================================================================= */
const XR = {
  path: "", exam: "", mode: "pct", total: 0,
  student: 0, teacher: 0, manager: 0, round: "halala"
};

const XR_ROUND = [
  { k: "halala", h: "المبلغ بالهللة" },
  { k: "drop",   h: "إلغاء اي هللة" },
  { k: "up",     h: "جبر اي هللة" },
  { k: "up50",   h: "جبر 50 هللة فما فوق" }
];

function xrLoad() {
  const st = (DB.settings || {}).examRewards;
  if (st) Object.assign(XR, st);
}
function xrSave() {
  if (!DB.settings) DB.settings = {};
  DB.settings.examRewards = Object.assign({}, XR);
  persistSet("settings", Object.assign({ id: "exams" }, DB.settings));
}

function xrRound(v) {
  const n = Number(v) || 0;
  if (XR.round === "drop") return Math.floor(n);
  if (XR.round === "up")   return Math.ceil(n);
  if (XR.round === "up50") return Math.round(n);
  return n;
}
const xrSum = () => (Number(XR.student) || 0) + (Number(XR.teacher) || 0) + (Number(XR.manager) || 0);
const xrShare = k => xrRound(((Number(XR[k]) || 0) / 100) * (Number(XR.total) || 0));

/* تحديث الأرقام دون إعادة رسم الصفحة — ليبقى المؤشر داخل الحقل */
function xrRefresh() {
  ["student", "teacher", "manager"].forEach(k => {
    const el = document.getElementById("xrCalc-" + k);
    if (el) el.textContent = xrShare(k).toFixed(2) + " ر.س";
  });
  const sum = xrSum();
  const box = document.getElementById("xrSum");
  if (box) {
    box.textContent = sum + "%";
    box.closest(".xr-sum").classList.toggle("bad", sum > 100);
    box.closest(".xr-sum").classList.toggle("ok", sum === 100);
  }
  const warn = document.getElementById("xrWarn");
  if (warn) warn.textContent = sum > 100 ? "مجموع النسب تجاوز 100%"
                              : sum < 100 ? "متبقٍ " + (100 - sum) + "% لم يُوزَّع" : "";
}

window.xrSet = function (key, v) {
  let n = Number(v);
  if (isNaN(n) || n < 0) n = 0;
  if (key !== "total" && n > 100) n = 100;
  XR[key] = n;
  const inp = document.getElementById("xrIn-" + key);
  if (inp) inp.value = n;
  xrRefresh(); xrSave();
};
window.xrStep = function (key, d) { window.xrSet(key, (Number(XR[key]) || 0) + d); };
window.xrMode = function (m) { XR.mode = m; xrSave(); mount(); };
window.xrRoundSet = function (k) { XR.round = k; xrSave(); mount(); };
window.xrPick = function (what, v) { XR[what] = v; xrSave(); mount(); };
window.xrReset = function () {
  XR.student = 0; XR.teacher = 0; XR.manager = 0; XR.total = 0;
  xrSave(); showToast("أُعيد ضبط التوزيع", "info"); mount();
};
window.xrBalance = function () {
  const sum = xrSum();
  if (sum === 100) { showToast("المجموع 100% بالفعل", "info"); return; }
  const rest = 100 - sum;
  XR.student = Math.max(0, Math.min(100, (Number(XR.student) || 0) + rest));
  xrSave(); showToast("وُزِّع المتبقي على نسبة الطالب", "success"); mount();
};


/* حفظ قاعدة توزيع مكافآت */
window.xrAdd = function () {
  const sum = xrSum();
  const total = Number(XR.total) || 0;
  if (!total)        { showToast("أدخل إجمالي المبلغ أولاً", "warn"); return; }
  if (sum !== 100)   { showToast("مجموع النسب يجب أن يساوي 100% (الحالي " + sum + "%)", "warn"); return; }

  const paths = xsPaths();
  const p2 = paths.find(x => String(x.id) === String(XR.path));
  const ex = (cur("exams") || []).find(x => String(x.id) === String(XR.exam));

  if (!Array.isArray(DB.rewardRules)) DB.rewardRules = [];
  const rec = {
    id: "rr" + Date.now(),
    pathId: XR.path || "", pathName: p2 ? p2.name : "كل المسارات",
    examId: XR.exam || "", examName: ex ? (ex.student || ex.part || ex.id) : "كل الاختبارات",
    mode: XR.mode, total,
    student: Number(XR.student) || 0, teacher: Number(XR.teacher) || 0, manager: Number(XR.manager) || 0,
    round: XR.round, createdAt: Date.now()
  };
  DB.rewardRules.push(rec);
  /* (٥٤٥) «أُضيفت» بعد قبول الخادم — وإن رُفضت لا تبقى قاعدةٌ لم تُحفظ */
  return saveOrUndo("rewardRules", rec, () => { const i = DB.rewardRules.indexOf(rec); if (i > -1) DB.rewardRules.splice(i, 1); }).then(ok => {
    if (!ok) return false;
    showToast("أُضيفت قاعدة المكافآت", "success");
    mount();
    return true;
  });
};
window.xrRuleDel = function (id) {
  if (!needDelOk("هذه القاعدة", function () { window.xrRuleDel(id); })) return;
  const i = (DB.rewardRules || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.rewardRules.splice(i, 1); persistDelete("rewardRules", id); }
  showToast("حُذفت القاعدة", "success"); mount();
};

/* حقل رقمي بزرَّي زيادة ونقصان */
function xrStepper(key, unit) {
  return `<div class="xr-step">
    <input id="xrIn-${key}" type="number" min="0" value="${Number(XR[key]) || 0}"
      onchange="window.xrSet('${key}', this.value)" oninput="window.xrSet('${key}', this.value)">
    <span class="xr-unit">${esc(unit)}</span>
    <span class="xr-arrows">
      <button type="button" onclick="window.xrStep('${key}', 1)" aria-label="زيادة">+</button>
      <button type="button" onclick="window.xrStep('${key}', -1)" aria-label="نقصان">−</button>
    </span></div>`;
}

function xrCard(label, key, icon, tone) {
  return `<div class="xr-card">
    <div class="xr-card-top"><span class="xr-ico ${tone}">${icon}</span><span>${esc(label)}</span></div>
    ${xrStepper(key, "%")}
    <div class="xr-calc">القيمة المحسوبة <b id="xrCalc-${key}">${xrShare(key).toFixed(2)} ر.س</b></div>
  </div>`;
}

function xsPanelRewards() {
  xrLoad();
  const paths = xsPaths();
  const rules = cur("rewardRules");
  const sum = xrSum();
  const CH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const I_STU = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.4"/><path d="M5 20v-1.4c0-3 3.1-5.2 7-5.2s7 2.2 7 5.2V20"/></svg>';
  const I_TCH = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="3.2"/><path d="M3.5 20v-1.4c0-2.8 2.5-4.8 5.5-4.8s5.5 2 5.5 4.8V20"/><rect x="16" y="5" width="6" height="8" rx="1"/><path d="M18 8h2M18 10.4h2"/></svg>';
  const I_MGR = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="3.2"/><path d="M3.5 20v-1.4c0-2.8 2.5-4.8 5.5-4.8s5.5 2 5.5 4.8V20"/><path d="M16.5 12h5v8h-5z"/><path d="M18 14.5h2M18 17h2"/></svg>';

  return `<div class="xr-wrap">
    <div class="card xr-head">
      <div class="xr-picks">
        <div class="lg-pick"><label>المسار (${paths.length})</label>
          <div class="lg-sel"><select onchange="window.xrPick('path', this.value)">
            <option value="">${paths.length ? "اختر المسار" : "لا توجد مسارات"}</option>
            ${paths.map(p2 => `<option value="${p2.id}"${String(p2.id) === XR.path ? " selected" : ""}>${esc(p2.name)}</option>`).join("")}
          </select>${CH}</div></div>
        <div class="lg-pick"><label>الاختبار (${(cur("exams") || []).length})</label>
          <div class="lg-sel"><select onchange="window.xrPick('exam', this.value)">
            <option value="">كل الاختبارات</option>
            ${(cur("exams") || []).map(e => `<option value="${e.id}"${String(e.id) === XR.exam ? " selected" : ""}>${esc(e.student || e.part || e.id)}</option>`).join("")}
          </select>${CH}</div></div>
      </div>

      <div class="xr-mode-lab">احتساب المكافآت حسب :</div>
      <div class="xr-modes">
        <button type="button" class="xr-mode${XR.mode === "pct" ? " on" : ""}" onclick="window.xrMode('pct')">النسبة المئوية</button>
        <button type="button" class="xr-mode${XR.mode === "grade" ? " on" : ""}" onclick="window.xrMode('grade')">التقدير</button>
      </div>
    </div>

    <div class="card xr-body">
      <div class="xr-total">
        <strong>إجمالي المبلغ</strong>
        ${xrStepper("total", "ر.س")}
      </div>

      <div class="xr-dist-lab">توزيع النسب
        <span class="xr-warn" id="xrWarn">${sum > 100 ? "مجموع النسب تجاوز 100%" : sum < 100 ? "متبقٍ " + (100 - sum) + "% لم يُوزَّع" : ""}</span>
        <span class="xr-acts">
          <button type="button" class="btn btn-sm btn-ghost" onclick="window.xrBalance()">توزيع المتبقي</button>
          <button type="button" class="btn btn-sm btn-ghost" onclick="window.xrReset()">تصفير</button>
        </span>
      </div>

      <div class="xr-grid">
        ${xrCard("نسبة الطالب", "student", I_STU, "blue")}
        ${xrCard("نسبة المعلم", "teacher", I_TCH, "blue")}
        ${xrCard("نسبة مدير المنشأة", "manager", I_MGR, "orange")}
        <div class="xr-sum${sum === 100 ? " ok" : sum > 100 ? " bad" : ""}">
          <span>مجموع النسب الكلي</span>
          <strong id="xrSum">${sum}%</strong>
        </div>
      </div>

      <div class="xr-round">
        <div class="xr-round-lab">إعدادات التقريب بالهللة</div>
        <div class="xr-radios">${XR_ROUND.map(r => `
          <label class="xr-radio${XR.round === r.k ? " on" : ""}">
            <input type="radio" name="xrRound" ${XR.round === r.k ? "checked" : ""}
              onchange="window.xrRoundSet('${r.k}')"><span class="xr-dot"></span>${esc(r.h)}
          </label>`).join("")}</div>
      </div>
    </div>

    <button type="button" class="xr-add" onclick="window.xrAdd()">إضافة</button>

    ${rules.length ? `<div class="card xr-rules">
      <div class="section-head"><h3>القواعد المضافة (${rules.length})</h3></div>
      <div class="pt-scroll"><table class="ptable"><thead><tr>
        <th>المسار</th><th>الاختبار</th><th>الإجمالي</th>
        <th>الطالب</th><th>المعلم</th><th>المدير</th><th>التقريب</th><th></th>
      </tr></thead><tbody>${rules.map(r => `<tr>
        <td class="pt-name">${esc(r.pathName)}</td><td>${esc(r.examName)}</td>
        <td class="pt-num">${esc(r.total)} ر.س</td>
        <td class="pt-num">${esc(r.student)}%</td><td class="pt-num">${esc(r.teacher)}%</td>
        <td class="pt-num">${esc(r.manager)}%</td>
        <td>${esc((XR_ROUND.find(x => x.k === r.round) || {}).h || "—")}</td>
        <td class="pt-actions"><button class="row-btn danger" onclick="window.xrRuleDel('${jsAttr(r.id)}')" title="حذف">${ic("trash", 14)}</button></td>
      </tr>`).join("")}</tbody></table></div>
    </div>` : ""}
  </div>`;
}


/* =========================================================================
   لوحة «آلية طلب تحويل الاختبار» — إعدادات لكل مسار على حدة
   ========================================================================= */
const XT = { path: "", order: false, seq: false, limit: 0, fromApp: true };

function xtKey() { return XT.path || "_all"; }
function xtLoad() {
  const all = ((DB.settings || {}).transferByPath) || {};
  const v = all[xtKey()];
  XT.order   = v ? !!v.order   : false;
  XT.seq     = v ? !!v.seq     : false;
  XT.limit   = v ? Number(v.limit) || 0 : 0;
  XT.fromApp = v ? !!v.fromApp : true;
}
window.xtPath = function (v) { XT.path = v; xtLoad(); mount(); };
window.xtSet  = function (k, v) {
  XT[k] = k === "limit" ? Math.max(0, Number(v) || 0) : !!v;
  const el = document.getElementById("xtLimit");
  if (el && k === "limit") el.textContent = XT.limit;
};
window.xtStep = function (d) { window.xtSet("limit", (Number(XT.limit) || 0) + d); };
window.xtSave = function () {
  if (!DB.settings) DB.settings = {};
  /* (٥٦٣) «حُفظت» بعد قبول الخادم — وإن رُفض عادت الإعداداتُ كما كانت */
  const _snap = JSON.stringify(DB.settings);
  if (!DB.settings.transferByPath) DB.settings.transferByPath = {};
  DB.settings.transferByPath[xtKey()] = {
    order: !!XT.order, seq: !!XT.seq, limit: Number(XT.limit) || 0, fromApp: !!XT.fromApp
  };
  return saveOrUndo("settings", Object.assign({ id: "exams" }, DB.settings), () => cfgUndo(_snap)).then(ok => {
    if (!ok) return false;
    const paths = xsPaths();
    const p2 = paths.find(x => String(x.id) === String(XT.path));
    showToast("حُفظت إعدادات " + (p2 ? "مسار «" + p2.name + "»" : "كل المسارات"), "success");
    return true;
  });
};

/* مفتاح تبديل بعنوان */
function xtSwitch(label, key) {
  return `<div class="xt-row">
    <span class="xt-lab">${esc(label)}</span>
    <label class="xt-sw${XT[key] ? " on" : ""}">
      <input type="checkbox" ${XT[key] ? "checked" : ""}
        onchange="window.xtSet('${key}', this.checked); this.closest('.xt-sw').classList.toggle('on', this.checked)">
      <i></i></label>
  </div>`;
}

function xsPanelTransfer() {
  xtLoad();
  const paths = xsPaths();
  const CH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';

  return `<div class="xr-wrap">
    <div class="card xt-head">
      <div class="lg-pick">
        <label>إختر المسار (${paths.length})</label>
        <div class="lg-sel"><select onchange="window.xtPath(this.value)">
          <option value="">${paths.length ? "كل المسارات" : "لا توجد مسارات"}</option>
          ${paths.map(p2 => `<option value="${p2.id}"${String(p2.id) === XT.path ? " selected" : ""}>${esc(p2.name)}</option>`).join("")}
        </select>${CH}</div>
      </div>
    </div>

    <div class="card xt-body">
      <div class="xt-title">آلية طلب تحويل الاختبار</div>

      ${xtSwitch("يشترط الترتيب", "order")}
      ${xtSwitch("يشترط التسلسل", "seq")}

      <div class="xt-row">
        <span class="xt-lab">يمكن طلب تحويل الاختبار وحتي عدد</span>
        <span class="xt-count">
          <button type="button" onclick="window.xtStep(1)" aria-label="زيادة">+</button>
          <span id="xtLimit">${Number(XT.limit) || 0}</span>
          <button type="button" onclick="window.xtStep(-1)" aria-label="نقصان">−</button>
        </span>
        <span class="xt-unit">اختبارات</span>
      </div>

      ${xtSwitch("يسمح بطلب الاختبار من تطبيق المعلم", "fromApp")}
    </div>

    <button type="button" class="xr-add" onclick="window.xtSave()">حفظ الإعدادات</button>
  </div>`;
}


/* =========================================================================
   لوحة «بنك الأسئلة الخاص» — مربوطة بمحرّك القرآن
   السور والآيات تُقرأ من quran.js لا من قائمة مكتوبة يدوياً.
   ========================================================================= */
const QB = { surah: 1, ayah: 1, level: "easy", q: "", filterSurah: "", surahs: null, max: 7 };

const QB_LEVELS = [
  { k: "easy", h: "سهل",      c: "#107d81" },
  { k: "mid",  h: "متوسط",    c: "#17b3b8" },
  { k: "hard", h: "صعب",      c: "#e08a1e" },
  { k: "vhard",h: "صعب جدًا", c: "#dc3545" }
];

/* تحميل فهرس السور مرة واحدة من محرّك القرآن */
window.qbLoad = function () {
  if (QB.surahs || !window.Quran) return;
  Quran.surahs().then(list => {
    QB.surahs = list;
    const s2 = list.find(x => x.i === QB.surah);
    QB.max = s2 ? s2.a : 7;
    if (STATE.page === "soon") mount();
  }).catch(() => { QB.surahs = []; });
};

window.qbSurah = function (v) {
  QB.surah = Number(v) || 1;
  const s2 = (QB.surahs || []).find(x => x.i === QB.surah);
  QB.max = s2 ? s2.a : 7;
  QB.ayah = 1;
  mount();
};
window.qbAyah = function (v) {
  let n = Number(v) || 1;
  if (n < 1) n = 1;
  if (n > QB.max) n = QB.max;
  QB.ayah = n;
  const el = document.getElementById("qbAyah");
  if (el) el.textContent = n;
};
window.qbStep  = function (d) { window.qbAyah((Number(QB.ayah) || 1) + d); };
window.qbLevel = function (k) { QB.level = k; mount(); };
window.qbSearch = function (v) { QB.q = String(v || "").trim(); mount(); };
window.qbFilter = function (v) { QB.filterSurah = v; mount(); };

window.qbAdd = function () {
  const s2 = (QB.surahs || []).find(x => x.i === QB.surah);
  if (!s2) { showToast("لم يكتمل تحميل فهرس السور بعد", "warn"); return; }
  const lv = QB_LEVELS.find(x => x.k === QB.level) || QB_LEVELS[0];
  if (!Array.isArray(DB.questions)) DB.questions = [];
  const dup = DB.questions.some(q => q.surah === QB.surah && q.ayah === QB.ayah);
  if (dup) { showToast("هذه الآية مضافة في البنك بالفعل", "warn"); return; }

  const rec = { id: "qb" + Date.now(), surah: QB.surah, surahName: s2.n,
                ayah: QB.ayah, level: QB.level, levelName: lv.h, text: "", createdAt: Date.now() };
  DB.questions.push(rec);
  /* (٥٤٦) «أُضيف السؤال» وجلبُ نصّه بعد قبول الخادم — وإن رُفض لا يبقى سؤالٌ لم يُحفظ */
  return saveOrUndo("questions", rec, () => { const i = DB.questions.indexOf(rec); if (i > -1) DB.questions.splice(i, 1); }).then(ok => {
  if (!ok) return false;
  showToast("أُضيف السؤال: " + s2.n + " — آية " + QB.ayah, "success");

  /* جلب نص الآية من المصحف وتخزينه */
  if (window.Quran) {
    Quran.range(QB.surah, QB.ayah, QB.surah, QB.ayah).then(rows => {
      if (rows && rows[0]) {
        rec.text = rows[0].w.join(" ");
        persistSet("questions", rec);
        if (STATE.page === "soon") mount();
      }
    }).catch(() => {});
  }
  mount();
  return true;
  });
};
window.qbDel = function (id) {
  if (!needDelOk("هذا السؤال", function () { window.qbDel(id); })) return;
  const i = (DB.questions || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.questions.splice(i, 1); persistDelete("questions", id); }
  showToast("حُذف السؤال", "success"); mount();
};

function qbRows() {
  let list = (cur("questions") || []).slice();
  if (QB.filterSurah) list = list.filter(q => String(q.surah) === String(QB.filterSurah));
  const q = QB.q;
  if (q) {
    const num = Number(q);
    list = list.filter(x => String(x.surahName || "").indexOf(q) > -1 ||
                            (!isNaN(num) && num > 0 && x.ayah === num));
  }
  return list;
}

function xsPanelBank() {
  window.qbLoad();
  const list = QB.surahs || [];
  const rows = qbRows();
  const CH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const SR = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></svg>';

  const surahOpts = v => list.map(x =>
    `<option value="${x.i}"${String(x.i) === String(v) ? " selected" : ""}>${esc(x.n)}</option>`).join("");

  return `<div class="xr-wrap qb-wrap">
    <div class="card qb-form">
      <div class="qb-row">
        <div class="lg-pick qb-surah">
          <label>السورة</label>
          <div class="lg-sel"><select onchange="window.qbSurah(this.value)">
            ${list.length ? surahOpts(QB.surah) : '<option>جارٍ التحميل…</option>'}
          </select>${CH}</div>
        </div>

        <div class="lg-pick qb-ayah">
          <label>الاية</label>
          <div class="qb-count">
            <button type="button" onclick="window.qbStep(1)" aria-label="زيادة">+</button>
            <span id="qbAyah">${QB.ayah}</span>
            <button type="button" onclick="window.qbStep(-1)" aria-label="نقصان">−</button>
          </div>
        </div>

        <div class="lg-pick qb-level">
          <label>درجة الصعوبة</label>
          <div class="qb-levels">${QB_LEVELS.map(l =>
            `<button type="button" class="qb-lv${QB.level === l.k ? " on" : ""}" style="--lc:${l.c}"
              onclick="window.qbLevel('${l.k}')">${esc(l.h)}</button>`).join("")}</div>
        </div>
      </div>

      <div class="qb-hint">${list.length ? `سورة ${esc((list.find(x => x.i === QB.surah) || {}).n || "")} — ${QB.max} آية` : "جارٍ تحميل فهرس المصحف…"}</div>
      <button type="button" class="qb-add" onclick="window.qbAdd()">إضافة السؤال <span>+</span></button>
    </div>

    <div class="card qb-search">
      <div class="qb-row">
        <div class="lg-pick">
          <label>بحث</label>
          <div class="sh-search qb-inp">${SR}<input value="${esc(QB.q)}"
            placeholder="ابحث باسم السورة او رقم الآية" onchange="window.qbSearch(this.value)"></div>
        </div>
        <div class="lg-pick">
          <label>السور</label>
          <div class="lg-sel"><select onchange="window.qbFilter(this.value)">
            <option value="">إختر</option>${surahOpts(QB.filterSurah)}
          </select>${CH}</div>
        </div>
      </div>
    </div>

    <div class="card qb-list">
      ${rows.length ? `<div class="pt-scroll"><table class="ptable"><thead><tr>
          <th>السورة</th><th>الآية</th><th>النص</th><th>الصعوبة</th><th></th>
        </tr></thead><tbody>${rows.map(r => {
          const lv = QB_LEVELS.find(x => x.k === r.level) || QB_LEVELS[0];
          return `<tr>
            <td class="pt-name">${esc(r.surahName || "—")}</td>
            <td class="pt-num">${esc(r.ayah)}</td>
            <td class="qb-text">${esc(r.text || "…")}</td>
            <td><span class="qb-badge" style="--lc:${lv.c}">${esc(r.levelName || lv.h)}</span></td>
            <td class="pt-actions"><button class="row-btn danger" onclick="window.qbDel('${jsAttr(r.id)}')" title="حذف">${ic("trash", 14)}</button></td>
          </tr>`;
        }).join("")}</tbody></table></div>`
      : `<div class="rep-empty" style="display:block;height:auto;padding:44px 0;text-align:center">
          <span style="display:block;margin:0 auto 12px;width:54px">${noDataIcon(54)}</span>
          <span>لا توجد بيانات</span></div>`}
    </div>
  </div>`;
}


/* =========================================================================
   لوحة «آلية توليد الأسئلة»
   التوليد حقيقي: يقرأ نطاق الاختبار من المصحف ويوزّع الأسئلة عليه.
   ========================================================================= */
const QG = {
  path: "", exam: "", mode: "auto", lines: 1, dist: "even", level: "mid",
  preview: [], busy: false
};

const QG_MODES = [
  { k: "auto",   h: "توليد آلي",         d: "سيقوم النظام بتوليد الاسئلة بشكل تلقائي", i: "refresh", c: "teal" },
  { k: "bank",   h: "بنك الأسئلة الخاص", d: "سيكون توليد الأسئلة من بنك الأسئلة الخاص بكم", i: "box", c: "orange" },
  { k: "manual", h: "توليد يدوي",        d: "سيكون توليد الاسئلة من النماذج المحددة", i: "card", c: "gray" }
];
const QG_DIST = [
  { k: "even", h: "توزيع متوازن", i: "layers", d: "يوزع النظام الأسئلة بالتساوي على كامل نطاق الاختبار، بنفس درجة الصعوبة المحددة." },
  { k: "free", h: "توزيع مرن",   i: "grid",   d: "يترك للنظام حرية اختيار المواضع داخل النطاق دون تساوٍ صارم." }
];

function qgExam() { return (cur("exams") || []).find(e => String(e.id) === String(QG.exam)); }
function qgRange() {
  const e = qgExam();
  return { from: e ? Number(e.fromJuz) || 1 : 1, to: e ? Number(e.toJuz) || 30 : 30 };
}

window.qgPick = function (k, v) { QG[k] = v; QG.preview = []; mount(); };
window.qgMode = function (k) { QG.mode = k; QG.preview = []; mount(); };
window.qgDist = function (k) { QG.dist = k; mount(); };
window.qgLevel = function (k) { QG.level = k; mount(); };
window.qgLines = function (d) {
  QG.lines = Math.max(1, Math.min(20, (Number(QG.lines) || 1) + d));
  const el = document.getElementById("qgLines");
  if (el) el.textContent = QG.lines;
};
window.qgSaveOpts = function () {
  /* (٥٤٨) «حُفظت» بعد قبول الخادم — وإن رُفض تعود الإعداداتُ كما كانت */
  const _snap = JSON.stringify(DB.settings || {});
  if (!DB.settings) DB.settings = {};
  DB.settings.questionGen = { mode: QG.mode, lines: QG.lines, dist: QG.dist, level: QG.level };
  return saveOrUndo("settings", Object.assign({ id: "exams" }, DB.settings), () => cfgUndo(_snap)).then(ok => {
    if (!ok) return false;
    showToast("حُفظت إعدادات التوليد", "success");
    return true;
  });
};

/* التوليد الفعلي — يقرأ من المصحف */
window.qgGenerate = async function () {
  if (QG.busy) return;
  const count = 10;

  if (QG.mode === "bank") {
    const bank = (cur("questions") || []).slice(0, count);
    if (!bank.length) { showToast("بنك الأسئلة الخاص فارغ", "warn"); return; }
    QG.preview = bank.map((q, i) => ({ n: i + 1, surah: q.surahName, ayah: q.ayah,
      text: q.text || "", level: q.levelName || "—", lines: QG.lines }));
    showToast("عُرضت " + QG.preview.length + " سؤالاً من البنك", "success");
    mount(); return;
  }
  if (QG.mode === "manual") { showToast("التوليد اليدوي يتم من النماذج المحددة", "info"); return; }

  if (!window.Quran) { showToast("محرّك القرآن غير محمَّل", "warn"); return; }
  QG.busy = true; showToast("جارٍ التوليد…", "info");
  try {
    const r = qgRange();
    const pm = await Quran.page(1).then(() => Quran.surahs());
    /* حدود النطاق بالصفحات: نبحث عن أول صفحة في الجزء from وآخر صفحة في الجزء to */
    let first = 1, last = 604;
    for (let p2 = 1; p2 <= 604; p2++) {
      const rows = await Quran.page(p2);
      if (rows.some(v => v.j === r.from)) { first = p2; break; }
    }
    for (let p2 = 604; p2 >= 1; p2--) {
      const rows = await Quran.page(p2);
      if (rows.some(v => v.j === r.to)) { last = p2; break; }
    }
    const span = Math.max(1, last - first);
    const out = [];
    for (let i = 0; i < count; i++) {
      const pg = QG.dist === "even"
        ? first + Math.round((span * i) / (count - 1 || 1))
        : first + Math.floor(Math.random() * (span + 1));
      const rows = await Quran.page(Math.min(604, Math.max(1, pg)));
      if (!rows.length) continue;
      const v = rows[QG.dist === "even" ? 0 : Math.floor(Math.random() * rows.length)];
      const name = pm.find(x => x.i === v.s);
      out.push({ n: out.length + 1, surah: name ? name.n : "", ayah: v.a,
                 text: v.w.slice(0, QG.lines * 8).join(" "), page: pg,
                 level: (QB_LEVELS.find(x => x.k === QG.level) || {}).h || "", lines: QG.lines });
    }
    QG.preview = out;
    showToast("وُلِّد " + out.length + " سؤالاً", "success");
  } catch (e) {
    showToast("تعذّر التوليد: " + (e.message || e), "warn");
  }
  QG.busy = false; mount();
};

window.qgSaveGroup = function () {
  if (!QG.preview.length) { showToast("ولّد الأسئلة أولاً بزر «توليد معاينة»", "warn"); return; }
  if (!Array.isArray(DB.questionGroups)) DB.questionGroups = [];
  const e = qgExam();
  const rec = { id: "qg" + Date.now(), examId: QG.exam || "", pathId: QG.path || "",
                examName: e ? (e.student || e.part || e.id) : "بدون اختبار",
                mode: QG.mode, dist: QG.dist, level: QG.level, lines: QG.lines,
                count: QG.preview.length, items: QG.preview.slice(), createdAt: Date.now() };
  DB.questionGroups.push(rec);
  /* (٥٦٤) «حُفظت» بعد قبول الخادم — وإن رُفض خرجت المجموعةُ وبقيت المعاينة */
  return saveOrUndo("questionGroups", rec, () => {
    const i = DB.questionGroups.indexOf(rec); if (i > -1) DB.questionGroups.splice(i, 1);
  }).then(ok => {
    if (!ok) return false;
    showToast("حُفظت المجموعة (" + rec.count + " سؤال)", "success");
    QG.preview = []; mount();
    return true;
  });
};

function xsPanelGen() {
  window.qbLoad();
  const paths = xsPaths(), exams = cur("exams") || [];
  const r = qgRange();
  const CH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const FLAG='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-1.6 3.4L16 11H5"/></svg>';
  const RF  = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 12a8.5 8.5 0 01-14.6 6M3.5 12a8.5 8.5 0 0114.6-6"/><path d="M3.5 6v5h5M20.5 18v-5h-5"/></svg>';
  const BOX = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18v3H3zM4.5 10v9.5h15V10"/><path d="M9.6 14h4.8"/></svg>';
  const CARD= '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/></svg>';
  const LAY = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5M3 17l9 5 9-5"/></svg>';
  const GRD = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7.5" height="7.5" rx="1"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1"/></svg>';
  const SAVE= '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h12l4 4v12H4z"/><path d="M8 4v5h7M8 20v-6h8v6"/></svg>';
  const EYE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5l1.8 1.8L9 5M4 12.5l1.8 1.8L9 11M4 18.5l1.8 1.8L9 17M12 7h9M12 13h9M12 19h9"/></svg>';
  const ICO = { refresh: RF, box: BOX, card: CARD, layers: LAY, grid: GRD };

  return `<div class="xr-wrap qg-wrap">
    <div class="card qg-head">
      <div class="qb-row">
        <div class="lg-pick" style="flex:1 1 240px"><label>إختر المسار</label>
          <div class="lg-sel"><select onchange="window.qgPick('path', this.value)">
            <option value="">${paths.length ? "كل المسارات" : "لا توجد مسارات"}</option>
            ${paths.map(x => `<option value="${x.id}"${String(x.id) === QG.path ? " selected" : ""}>${esc(x.name)}</option>`).join("")}
          </select>${CH}</div></div>
        <div class="lg-pick" style="flex:1 1 240px"><label>إختر الاختبار</label>
          <div class="lg-sel"><select onchange="window.qgPick('exam', this.value)">
            <option value="">${exams.length ? "كل الاختبارات" : "لا توجد اختبارات"}</option>
            ${exams.map(x => `<option value="${x.id}"${String(x.id) === QG.exam ? " selected" : ""}>${esc(x.student || x.part || x.id)}</option>`).join("")}
          </select>${CH}</div></div>
      </div>
      <div class="qg-badges">
        <span class="qg-badge green">${FLAG} عدد الأسئلة ${QG.preview.length} اسئلة</span>
        <span class="qg-badge blue">${FLAG} من ${r.from} - إلى ${r.to}</span>
      </div>
    </div>

    <div class="qg-modes">${QG_MODES.map(m => `
      <button type="button" class="qg-mode${QG.mode === m.k ? " on" : ""}" onclick="window.qgMode('${m.k}')">
        <span class="qg-radio">${QG.mode === m.k ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>' : ""}</span>
        <span class="qg-mode-txt"><strong>${esc(m.h)}</strong><small>${esc(m.d)}</small></span>
        <span class="qg-mode-ico ${m.c}">${ICO[m.i]}</span>
      </button>`).join("")}</div>

    <div class="card qg-body">
      <div class="qg-sec">
        <div class="qg-sec-txt"><strong>اعدادات ${esc((QG_MODES.find(x => x.k === QG.mode) || {}).h || "")}</strong>
          <small>يولد النظام الأسئلة تلقائيًا من بنكك المركزي المعتمد وفق إعداداتك.</small></div>
        <span class="qg-sec-ico">${RF}</span>
      </div>

      <div class="qg-field">
        <label>عدد الاسطر لكل سؤال</label>
        <div class="qb-count qg-count">
          <button type="button" onclick="window.qgLines(1)" aria-label="زيادة">+</button>
          <span id="qgLines">${QG.lines}</span>
          <button type="button" onclick="window.qgLines(-1)" aria-label="نقصان">−</button>
        </div>
      </div>
      <div class="qg-note">${ic("info", 17)} عدد اسطر المقطع المطلوب تسميعه - قيمة موحدة لجميع اسئلة هذا الاختبار</div>

      <div class="qg-field col"><label>توزيع الأسئلة في المقرر</label>
        <div class="qg-two">${QG_DIST.map(d => `
          <button type="button" class="qg-opt${QG.dist === d.k ? " on" : ""}" onclick="window.qgDist('${d.k}')">
            ${ICO[d.i]}<span>${esc(d.h)}</span></button>`).join("")}</div>
      </div>

      <div class="qg-field col"><label>درجة الصعوبة</label>
        <div class="qb-levels qg-levels">${QB_LEVELS.map(l =>
          `<button type="button" class="qb-lv${QG.level === l.k ? " on" : ""}" style="--lc:${l.c}"
            onclick="window.qgLevel('${l.k}')">${esc(l.h)}</button>`).join("")}</div>
      </div>
      <div class="qg-note">${ic("info", 17)} ${esc((QG_DIST.find(x => x.k === QG.dist) || {}).d || "")}</div>

      <div class="qg-actions">
        <button type="button" class="qg-btn solid" onclick="window.qgSaveOpts()">حفظ الإعدادات${SAVE}</button>
        <button type="button" class="qg-btn ghost" onclick="window.qgGenerate()">توليد معاينة${RF}</button>
      </div>
    </div>

    <div class="card qg-prev">
      <div class="qg-sec">
        <div class="qg-sec-txt"><strong>معاينة الأسئلة</strong>
          <small>راجع الأسئلة المولدة قبل حفظها داخل مجموعة الاختبار.</small></div>
        <span class="qg-sec-ico">${EYE}</span>
      </div>
      ${QG.preview.length ? `<div class="pt-scroll"><table class="ptable"><thead><tr>
          <th>#</th><th>السورة</th><th>الآية</th><th>المقطع</th><th>الصعوبة</th>
        </tr></thead><tbody>${QG.preview.map(x => `<tr>
          <td class="pt-num">${x.n}</td><td class="pt-name">${esc(x.surah)}</td>
          <td class="pt-num">${esc(x.ayah)}</td><td class="qb-text">${esc(x.text)}</td>
          <td>${esc(x.level)}</td></tr>`).join("")}</tbody></table></div>`
        : `<div class="qg-empty">لم تُولَّد أسئلة بعد — اضغط «توليد معاينة»</div>`}
    </div>

    <button type="button" class="qg-save" onclick="window.qgSaveGroup()">حفظ المجموعة <span>+</span></button>
  </div>`;
}


/* =========================================================================
   لوحة «مشرفي الاختبارات»
   ========================================================================= */
const XSUP = { q: "", chosen: {} };

function xsupList() {
  const base = (cur("examSupervisors") || []);
  const q = XSUP.q;
  return q ? base.filter(x => String(x.name || "").indexOf(q) > -1) : base;
}
function xsupLoad() {
  const saved = ((DB.settings || {}).examSupervisorIds) || [];
  XSUP.chosen = {};
  saved.forEach(id => { XSUP.chosen[id] = true; });
}
function xsupPersist() {
  if (!DB.settings) DB.settings = {};
  /* (٧٢٩) يُرجَع الوعد، والمرفوضُ يعيد المعتمدين كما كانوا */
  const _old = Array.isArray(DB.settings.examSupervisorIds) ? DB.settings.examSupervisorIds.slice() : null;
  DB.settings.examSupervisorIds = Object.keys(XSUP.chosen);
  return saveOrUndo("settings", Object.assign({ id: "exams" }, DB.settings), () => {
    if (_old) DB.settings.examSupervisorIds = _old; else delete DB.settings.examSupervisorIds;
    XSUP.chosen = {}; (_old || []).forEach(k => { XSUP.chosen[k] = true; });
  });
}

window.xsupSearch = function (v) { XSUP.q = String(v || "").trim(); mount(); };
window.xsupPick = function (id) {
  if (XSUP.chosen[id]) delete XSUP.chosen[id]; else XSUP.chosen[id] = true;
  const on = !!XSUP.chosen[id];
  return xsupPersist().then(ok => {
    if (!ok) return false;
    showToast(on ? "أُضيف للمشرفين المعتمدين" : "أُلغي الاعتماد", "success");
    mount(); return true;
  });
};

/* إضافة مشرف — إمّا من المستخدمين الموجودين أو بإدخال يدوي */
window.xsupForm = function (id) {
  const r = id ? (cur("examSupervisors") || []).find(x => String(x.id) === String(id)) : null;
  const pool = (cur("users") || []).concat(cur("teachers") || []);
  openModal(r ? "تعديل بيانات المشرف" : "إضافة مشرف جديد", "",
    `<input type="hidden" id="xsupId" value="${r ? esc(r.id) : ""}">
     ${!r && pool.length ? `<div class="field full"><label>اختر من المستخدمين</label>
       <select id="xsupPool" onchange="window.xsupFill(this.value)">
         <option value="">— إدخال يدوي —</option>
         ${pool.map(u => `<option value="${u.id}|${esc(u.name || "")}|${esc(u.username || u.email || "")}|${esc(u.phone || "")}|${esc(u.nationality || "")}">${esc(u.name || "—")}</option>`).join("")}
       </select></div>` : ""}
     <div class="form-grid">
      <div class="field full"><label>الاسم <span class="req">*</span></label>
        <input id="xsupName" value="${r ? esc(r.name || "") : ""}"></div>
      <div class="field"><label>اسم المستخدم</label>
        <input id="xsupUser" value="${r ? esc(r.username || "") : ""}" dir="ltr"></div>
      <div class="field"><label>رقم الجوال</label>
        <input id="xsupPhone" value="${r ? esc(r.phone || "") : ""}" dir="ltr"></div>
      <div class="field"><label>الجنسية</label>
        <input id="xsupNat" value="${r ? esc(r.nationality || "المملكة العربية السعودية") : "المملكة العربية السعودية"}"></div>
      <div class="field"><label>الحالة</label>
        <select id="xsupStatus">
          <option value="فعال"${!r || r.status !== "متوقف" ? " selected" : ""}>فعال</option>
          <option value="متوقف"${r && r.status === "متوقف" ? " selected" : ""}>متوقف</option>
        </select></div>
     </div>`,
    `<button class="btn btn-primary" data-action="xsup-save">${r ? "حفظ" : "إضافة"}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.xsupFill = function (v) {
  const p2 = String(v || "").split("|");
  if (p2.length < 5) return;
  const set = (id, val2) => { const el = document.getElementById(id); if (el) el.value = val2 || ""; };
  set("xsupName", p2[1]); set("xsupUser", p2[2]); set("xsupPhone", p2[3]);
  set("xsupNat", p2[4] || "المملكة العربية السعودية");
};
window.xsupSave = function () {
  const name = (val("#xsupName") || "").trim();
  if (!name) { showToast("الاسم مطلوب", "warn"); return; }
  if (!Array.isArray(DB.examSupervisors)) DB.examSupervisors = [];
  const id = val("#xsupId");
  const data = { name, username: val("#xsupUser") || "—", phone: val("#xsupPhone") || "—",
                 nationality: val("#xsupNat") || "المملكة العربية السعودية",
                 status: val("#xsupStatus") || "فعال" };
  /* (٥٤٧) «حُفظ/أُضيف» بعد قبول الخادم — وإن رُفض يعود السجلُّ كما كان أو يُرفع */
  if (id) {
    const r = DB.examSupervisors.find(x => String(x.id) === String(id));
    if (!r) { closeModal(); mount(); return; }
    const snap = JSON.parse(JSON.stringify(r));
    Object.assign(r, data);
    return saveOrUndo("examSupervisors", r, () => recRestore(r, snap)).then(ok => {
      if (!ok) return false;
      showToast("حُفظت البيانات", "success");
      closeModal(); mount(); return true;
    });
  }
  const r = Object.assign({ id: "sv" + Date.now() }, data);
  DB.examSupervisors.push(r);
  return saveOrUndo("examSupervisors", r, () => { const i = DB.examSupervisors.indexOf(r); if (i > -1) DB.examSupervisors.splice(i, 1); }).then(ok => {
    if (!ok) return false;
    showToast("أُضيف المشرف", "success");
    closeModal(); mount(); return true;
  });
};
window.xsupDel = function (id) {
  if (!needDelOk("هذا المشرف", function () { window.xsupDel(id); })) return;
  const i = (DB.examSupervisors || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.examSupervisors.splice(i, 1); persistDelete("examSupervisors", id); }
  delete XSUP.chosen[id]; xsupPersist();
  showToast("حُذف المشرف", "success"); mount();
};

function xsPanelSupers() {
  xsupLoad();
  const rows = xsupList();
  const all = (cur("examSupervisors") || []).length;
  const picked = Object.keys(XSUP.chosen).length;
  const ADD = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9.5" cy="7.5" r="3.6"/><path d="M3 20v-1.4c0-2.9 2.9-5 6.5-5 1 0 2 .2 2.9.5"/><path d="M18 13.5v6M15 16.5h6"/></svg>';
  const FUN = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-inline-start:6px"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>';
  const SR  = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></svg>';

  return `<div class="xr-wrap">
    <div class="xsup-top">
      <button type="button" class="xsup-add" onclick="window.xsupForm()">إضافة مشرف جديد${ADD}</button>
      <div class="sh-search xsup-search">${SR}<input value="${esc(XSUP.q)}"
        placeholder="بحث بالاسم" onchange="window.xsupSearch(this.value)"></div>
      ${all ? `<span class="xsup-count">${picked} معتمد من ${all}</span>` : ""}
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable rec-table xsup-table">
      <thead><tr>
        <th>الاسم${FUN}</th><th>الحالة</th><th>اسم المستخدم</th>
        <th>الجنسية</th><th>رقم الجوال</th><th>اختيار</th><th>إجراءات</th>
      </tr></thead>
      <tbody id="xsupBody">${rows.length ? rows.map(r => `<tr data-id="${r.id}"${XSUP.chosen[r.id] ? ' class="sel"' : ""}>
        <td class="pt-name">${esc(r.name || "—")}</td>
        <td><span class="pt-badge ${r.status === "متوقف" ? "off" : "on"}">${esc(r.status || "فعال")}</span></td>
        <td dir="ltr" class="pt-num">${esc(r.username || "—")}</td>
        <td>${esc(r.nationality || "—")}</td>
        <td dir="ltr" class="pt-num">${esc(r.phone || "—")}</td>
        <td><button type="button" class="xsup-pick${XSUP.chosen[r.id] ? " on" : ""}"
          onclick="window.xsupPick('${jsAttr(r.id)}')" aria-label="اعتماد"></button></td>
        <td class="pt-actions">
          <button class="row-btn" onclick="window.xsupForm('${jsAttr(r.id)}')" title="تعديل">${ic("edit", 14)}</button>
          <button class="row-btn danger" onclick="window.xsupDel('${jsAttr(r.id)}')" title="حذف">${ic("trash", 14)}</button>
        </td></tr>`).join("")
      : `<tr><td colspan="7" class="rep-empty">
          ${noDataIcon(50)}
          <span>${XSUP.q ? "لا نتائج للبحث" : "لا يوجد مشرفون — أضف مشرفاً جديداً"}</span></td></tr>`}
      </tbody></table></div></div>
  </div>`;
}


/* =========================================================================
   لوحة «لجان الاختبارات» — جدول صفوف قابلة للإضافة والتحرير
   ========================================================================= */
const XCM = { rows: null, dirty: false };

function xcmPool() {
  const sv = (cur("examSupervisors") || []).map(x => ({ id: "sv:" + x.id, name: x.name }));
  const te = (cur("teachers") || []).map(x => ({ id: "te:" + x.id, name: x.name }));
  const us = (cur("users") || []).filter(u => isMgrRole(u.role) || u.role === "admin")
              .map(x => ({ id: "us:" + x.id, name: x.name || x.email }));
  const seen = {}, out = [];
  sv.concat(te, us).forEach(x => {
    if (!x.name || seen[x.name]) return;
    seen[x.name] = 1; out.push(x);
  });
  return out;
}

function xcmLoad() {
  if (XCM.rows) return;
  const saved = cur("examCommittees");
  XCM.rows = saved.length
    ? saved.map(c => ({ id: c.id, name: c.name || "", members: (c.members || []).slice() }))
    : [{ id: "row" + Date.now(), name: "", members: [] }];
}

window.xcmAdd = function () {
  xcmLoad();
  XCM.rows.push({ id: "row" + Date.now() + Math.random().toString(36).slice(2, 6), name: "", members: [] });
  XCM.dirty = true; mount();
};
window.xcmDel = function (id) {
  xcmLoad();
  if (XCM.rows.length === 1) { showToast("لا يمكن حذف آخر صف", "warn"); return; }
  XCM.rows = XCM.rows.filter(r => r.id !== id);
  XCM.dirty = true; mount();
};
window.xcmName = function (id, v) {
  xcmLoad();
  const r = XCM.rows.find(x => x.id === id);
  if (r) { r.name = String(v || ""); XCM.dirty = true; }
};
window.xcmAddMember = function (id, v) {
  if (!v) return;
  xcmLoad();
  const r = XCM.rows.find(x => x.id === id);
  if (!r) return;
  if (r.members.indexOf(v) > -1) { showToast("العضو مضاف بالفعل", "warn"); return; }
  r.members.push(v); XCM.dirty = true; mount();
};
window.xcmDropMember = function (id, v) {
  xcmLoad();
  const r = XCM.rows.find(x => x.id === id);
  if (r) { r.members = r.members.filter(m => m !== v); XCM.dirty = true; mount(); }
};
window.xcmSave = function () {
  xcmLoad();
  const bad = XCM.rows.filter(r => !String(r.name).trim());
  if (bad.length) { showToast("اسم اللجنة مطلوب في كل صف", "warn"); return; }
  const empty = XCM.rows.filter(r => !r.members.length);
  if (empty.length) { showToast("اختر عضواً واحداً على الأقل لكل لجنة", "warn"); return; }

  /* (٥٥٠) اللجانُ تُحفظ أوّلاً، وحذفُ ما أُزيل منها و«حُفظت» بعد قبول الخادم لها كلِّها —
     كان المحذوفُ يُحذف ولو رُفض حفظُ الباقي. وإن رُفض شيءٌ تعود القائمةُ كما كانت */
  const _prev = DB.examCommittees || [];
  const _gone = _prev.filter(c => !XCM.rows.some(r => r.id === c.id));
  DB.examCommittees = XCM.rows.map(r => ({ id: r.id, name: String(r.name).trim(), members: r.members.slice() }));
  return Promise.all(DB.examCommittees.map(c => Promise.resolve(persistSet("examCommittees", c)))).then(res => {
    if (res.some(x => x === false)) { DB.examCommittees = _prev; mount(); return false; }
    _gone.forEach(c => persistDelete("examCommittees", c.id));
    XCM.dirty = false;
    showToast("حُفظت " + DB.examCommittees.length + " لجنة", "success");
    mount();
    return true;
  });
};

function xsPanelBoards() {
  xcmLoad();
  const pool = xcmPool();
  const nameOf = id => (pool.find(p2 => p2.id === id) || {}).name || id;
  const CH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8.4v7.2M8.4 12h7.2"/></svg>';

  return `<div class="xr-wrap xcm-wrap">
    <div class="pt-wrap"><table class="ptable xcm-table">
      <thead><tr><th class="xcm-x"></th><th class="xcm-n">اسم اللجنة</th><th>اعضاء اللجنة</th></tr></thead>
      <tbody id="xcmBody">${XCM.rows.map(r => `<tr data-id="${r.id}">
        <td class="xcm-x">
          <button type="button" class="xcm-del" onclick="window.xcmDel('${jsAttr(r.id)}')" title="حذف الصف" aria-label="حذف الصف"></button>
        </td>
        <td class="xcm-n">
          <input class="xcm-in" value="${esc(r.name)}" placeholder="اسم اللجنة"
            oninput="window.xcmName('${jsAttr(r.id)}', this.value)">
        </td>
        <td>
          <div class="xcm-sel">
            <select onchange="window.xcmAddMember('${jsAttr(r.id)}', this.value); this.value=''">
              <option value="">إختر الاعضاء</option>
              ${pool.filter(p2 => r.members.indexOf(p2.id) === -1)
                    .map(p2 => `<option value="${esc(p2.id)}">${esc(p2.name)}</option>`).join("")}
            </select>${CH}
          </div>
          ${r.members.length ? `<div class="xcm-chips">${r.members.map(m =>
            `<span class="xcm-chip">${esc(nameOf(m))}
              <button type="button" onclick="window.xcmDropMember('${jsAttr(r.id)}','${jsAttr(m)}')" aria-label="إزالة">&times;</button>
            </span>`).join("")}</div>` : ""}
        </td></tr>`).join("")}</tbody>
    </table></div>

    <div class="xcm-actions">
      <button type="button" class="xcm-add" onclick="window.xcmAdd()">إضافة صف${PLUS}</button>
      ${XCM.dirty ? '<span class="xcm-dirty">تغييرات غير محفوظة</span>' : ""}
    </div>

    <button type="button" class="xr-add" onclick="window.xcmSave()">حفظ</button>
  </div>`;
}


/* =========================================================================
   لوحة «تحويل الاختبار التلقائي» — ربط كل منشأة بمشرفيها
   ========================================================================= */
const XAU = { rows: null, dirty: false };

function xauFacs() { return cur("complexes").concat(cur("mosques")); }
function xauSupers() {
  const sv = (cur("examSupervisors") || []).map(x => ({ id: "sv:" + x.id, name: x.name }));
  const us = (cur("users") || []).filter(u => isMgrRole(u.role)).map(x => ({ id: "us:" + x.id, name: x.name || x.email }));
  const seen = {}, out = [];
  sv.concat(us).forEach(x => { if (x.name && !seen[x.name]) { seen[x.name] = 1; out.push(x); } });
  return out;
}

function xauLoad() {
  if (XAU.rows) return;
  const saved = cur("examRouting");
  XAU.rows = saved.length
    ? saved.map(r => ({ id: r.id, facId: r.facId || "", supers: (r.supers || []).slice() }))
    : [{ id: "au" + Date.now(), facId: "", supers: [] }];
}

window.xauAdd = function () {
  xauLoad();
  XAU.rows.push({ id: "au" + Date.now() + Math.random().toString(36).slice(2, 6), facId: "", supers: [] });
  XAU.dirty = true; mount();
};
window.xauDel = function (id) {
  xauLoad();
  if (XAU.rows.length === 1) { showToast("لا يمكن حذف آخر صف", "warn"); return; }
  XAU.rows = XAU.rows.filter(r => r.id !== id);
  XAU.dirty = true; mount();
};
window.xauFac = function (id, v) {
  xauLoad();
  const dup = XAU.rows.some(r => r.id !== id && r.facId && String(r.facId) === String(v));
  if (dup) { showToast("هذه المنشأة مضافة في صف آخر", "warn"); mount(); return; }
  const r = XAU.rows.find(x => x.id === id);
  if (r) { r.facId = v; XAU.dirty = true; mount(); }
};
window.xauAddSup = function (id, v) {
  if (!v) return;
  xauLoad();
  const r = XAU.rows.find(x => x.id === id);
  if (!r) return;
  if (r.supers.indexOf(v) > -1) { showToast("المشرف مضاف بالفعل", "warn"); return; }
  r.supers.push(v); XAU.dirty = true; mount();
};
window.xauDropSup = function (id, v) {
  xauLoad();
  const r = XAU.rows.find(x => x.id === id);
  if (r) { r.supers = r.supers.filter(m => m !== v); XAU.dirty = true; mount(); }
};
window.xauSave = function () {
  xauLoad();
  if (XAU.rows.some(r => !r.facId))       { showToast("اختر المنشأة في كل صف", "warn"); return; }
  if (XAU.rows.some(r => !r.supers.length)) { showToast("اختر مشرفاً واحداً على الأقل لكل منشأة", "warn"); return; }

  /* (٥٦٥) يُحفظ التوجيهُ الجديد أوّلاً؛ فإن رُفض منه شيءٌ عاد التوجيهُ كلُّه كما كان
     ولم يُحذف القديمُ ولم يُمسّ مشرفو الاختبارات الجارية ولا يُعلن «حُدِّث» */
  const _old = (DB.examRouting || []).slice();
  const _removed = _old.filter(c => !XAU.rows.some(r => r.id === c.id));
  DB.examRouting = XAU.rows.map(r => ({ id: r.id, facId: r.facId, supers: r.supers.slice() }));
  return saveManyOrUndo("examRouting", DB.examRouting.map(c => [c, null])).then(res => {
    if (res.bad) { DB.examRouting = _old; mount(); return false; }
    _removed.forEach(c => persistDelete("examRouting", c.id));
    XAU.dirty = false;
    /* الاختباراتُ الجارية تتبع التوجيهَ الجديد: يُحدَّث مشرفوها (٤٥٧) */
    let _rx = 0;
    (DB.exams || []).forEach(e => {
      if (!e || e.deleted === true || ["approved", "documented"].indexOf(String(e.stage || "")) > -1) return;
      const u = examinerUidsOf(e);
      if (JSON.stringify(u) !== JSON.stringify(e.examinerUids || [])) { e.examinerUids = u; persistSet("exams", e); _rx++; }
    });
    showToast("حُدِّث توجيه " + DB.examRouting.length + " منشأة" + (_rx ? " و" + _rx + " اختباراً جارياً" : ""), "success");
    mount();
    return true;
  });
};

/* =========================================================================
   مشرفُ الاختبار من مسجدٍ آخر (٤٥٧)
   -------------------------------------------------------------------------
   «توجيه الاختبارات» يُسند لكلّ منشأةٍ مشرفين، وقد يكون المشرفُ حساباً في
   مسجدٍ آخر — وهذا لا يقرأ إلّا اختباراتِ مسجده (قواعد ٤٤٧)، فلا يرى ما
   وُجِّه إليه. فيحمل كلُّ اختبارٍ examinerUids: حساباتُ مشرفيه من التوجيه
   (us:<uid> مباشرة، و sv:<id> بحسابه الذي يطابق اسمَ مستخدمه). تقرؤه القواعدُ
   فتُجيز لهم قراءتَه ونقلَ مرحلته وحدَها، ويُقرأ لهم باستعلامٍ مستقلّ.
   ========================================================================= */
function examinerUidsOf(e) {
  if (!e) return [];
  const st = (DB.students || []).find(x => x && String(x.id) === String(e.studentId)) || {};
  const mq = String(e.mosqueId || st.mosqueId || ""), cx = String(e.complexId || st.complexId || "");
  const users = dbArr("users");
  const out = [];
  dbArr("examRouting").forEach(r => {
    if (!r || !r.facId || (String(r.facId) !== mq && String(r.facId) !== cx)) return;
    (r.supers || []).forEach(k => {
      k = String(k);
      if (k.indexOf("us:") === 0) out.push(k.slice(3));
      else if (k.indexOf("sv:") === 0) {
        const sv = (DB.examSupervisors || []).find(x => x && String(x.id) === k.slice(3));
        const un = sv && String(sv.username || "").trim();
        const u = un && un !== "—" ? users.find(x => x && (String(x.username || "") === un || String(x.idNo || "") === un)) : null;
        if (u) out.push(String(u.id));   /* معرّفُ المستند هو uid الحساب (users/{uid}) */
      }
    });
  });
  return [...new Set(out.filter(Boolean))].sort();
}
window.examinerUidsOf = examinerUidsOf;
/* اختبارٌ وُجِّه إليّ من خارج نطاقي على الخادم: لا أملك منه إلّا نقلَ مرحلته.
   فيُكتب بحقولها وحدَها (persistPatch) — كتابةُ السجلّ كلِّه تُضيف إليه ختمَ
   الفترة أو المجمّع من حسابي فتردّها القاعدة (٤٥٧) */
function examForeignToMe(e) {
  const u = (STATE && STATE.user) || {};
  const me = String(u.uid || "");
  if (!e || !me || isTopAdmin() || !Array.isArray(e.examinerUids) || e.examinerUids.indexOf(me) === -1) return false;
  const mqs = [].concat(u.mosqueIds || [], u.mosqueId ? [u.mosqueId] : []).map(String);
  const cxs = [].concat(u.complexIds || [], u.complexId ? [u.complexId] : []).map(String);
  if (mqs.indexOf(String(e.mosqueId || "")) > -1) return false;
  if (u.role === "complexManager" && cxs.indexOf(String(e.complexId || "")) > -1) return false;
  return true;
}

function xsPanelAuto() {
  xauLoad();
  const facs = xauFacs(), sups = xauSupers();
  const supName = id => (sups.find(x => x.id === id) || {}).name || id;
  const CH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8.4v7.2M8.4 12h7.2"/></svg>';
  const TR = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 10v7M14 10v7"/></svg>';

  return `<div class="xr-wrap xcm-wrap">
    <div class="pt-wrap"><table class="ptable xcm-table xau-table">
      <thead><tr><th class="xcm-x"></th><th class="xcm-n">اسم المنشأة</th><th>تحديد المشرفين</th></tr></thead>
      <tbody id="xauBody">${XAU.rows.map(r => `<tr data-id="${r.id}">
        <td class="xcm-x">
          <button type="button" class="xau-del" onclick="window.xauDel('${jsAttr(r.id)}')" title="حذف الصف">${TR}</button>
        </td>
        <td class="xcm-n">
          <div class="xcm-sel"><select onchange="window.xauFac('${jsAttr(r.id)}', this.value)">
            <option value="">${facs.length ? "إختر المنشأة" : "لا توجد منشآت"}</option>
            ${facs.map(f => `<option value="${f.id}"${String(f.id) === String(r.facId) ? " selected" : ""}>${esc(f.name || "—")}</option>`).join("")}
          </select>${CH}</div>
        </td>
        <td>
          <div class="xcm-sel"><select onchange="window.xauAddSup('${jsAttr(r.id)}', this.value); this.value=''">
            <option value="">${sups.length ? "إختر المشرفين" : "لا يوجد مشرفون"}</option>
            ${sups.filter(x => r.supers.indexOf(x.id) === -1)
                  .map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}
          </select>${CH}</div>
          ${r.supers.length ? `<div class="xcm-chips">${r.supers.map(m =>
            `<span class="xcm-chip">${esc(supName(m))}
              <button type="button" onclick="window.xauDropSup('${jsAttr(r.id)}','${jsAttr(m)}')" aria-label="إزالة">&times;</button>
            </span>`).join("")}</div>` : ""}
        </td></tr>`).join("")}</tbody>
    </table></div>

    <div class="xcm-actions">
      <button type="button" class="xcm-add" onclick="window.xauAdd()">إضافة صف${PLUS}</button>
      ${XAU.dirty ? '<span class="xcm-dirty">تغييرات غير محفوظة</span>' : ""}
    </div>

    <button type="button" class="xr-add" onclick="window.xauSave()">تحديث</button>
  </div>`;
}


/* =========================================================================
   لوحة «تصميم الشهادات»
   ========================================================================= */
const XCT = { tab: "exam", sel: {} };

const XCT_TABS = [
  { k: "exam", h: "شهادات الاختبارات" },
  { k: "doc",  h: "النماذج الموثقة" }
];

function xctRows() { return (cur("certTemplates") || []).filter(t => (t.kind || "exam") === XCT.tab); }

window.xctTab = function (k) { XCT.tab = k; XCT.sel = {}; mount(); };
window.xctToggle = function (btn, id) {
  btn.classList.toggle("on");
  const on = btn.classList.contains("on");
  if (on) XCT.sel[id] = true; else delete XCT.sel[id];
  const tr = btn.closest("tr"); if (tr) tr.classList.toggle("sel", on);
};
window.xctToggleAll = function (btn) {
  const on = btn.classList.toggle("on");
  XCT.sel = {};
  document.querySelectorAll("#xctBody tr[data-id]").forEach(tr => {
    const b = tr.querySelector(".pt-box");
    if (b) { b.classList.toggle("on", on); tr.classList.toggle("sel", on); }
    if (on) XCT.sel[tr.dataset.id] = true;
  });
};
const xctSel = () => Object.keys(XCT.sel);

window.xctForm = function (id) {
  const r = id ? (cur("certTemplates") || []).find(x => String(x.id) === String(id)) : null;
  openModal(r ? "تعديل النموذج" : "إضافة نموذج شهادة", "",
    `<input type="hidden" id="ctId" value="${r ? esc(r.id) : ""}">
     <div class="form-grid">
      <div class="field full"><label>اسم النموذج <span class="req">*</span></label>
        <input id="ctName" value="${r ? esc(r.name || "") : ""}" placeholder="مثال: شهادة اجتياز جزء عمّ"></div>
      <div class="field full"><label>عنوان الشهادة</label>
        <input id="ctTitle" value="${r ? esc(r.title || "شهادة اجتياز") : "شهادة اجتياز"}"></div>
      <div class="field full"><label>نص الشهادة</label>
        <textarea id="ctBody" rows="3">${r ? esc(r.body || "") : "تشهد إدارة المجمع بأن الطالب"}</textarea></div>
      <div class="field"><label>لون الإطار</label>
        <input type="color" id="ctColor" value="${r ? esc(r.color || "#4bdee4") : "#4bdee4"}"></div>
      <div class="field"><label>النوع</label>
        <select id="ctKind">
          <option value="exam"${!r || r.kind !== "doc" ? " selected" : ""}>شهادات الاختبارات</option>
          <option value="doc"${r && r.kind === "doc" ? " selected" : ""}>النماذج الموثقة</option>
        </select></div>
      <div class="field full">
        <div class="toggle-row"><div class="tr-text"><strong>إظهار شعار المجمع</strong></div>
          <label class="switch"><input type="checkbox" id="ctLogo" ${!r || r.logo !== false ? "checked" : ""}><span class="slider"></span></label></div>
      </div>
      <div class="field full">
        <div class="toggle-row"><div class="tr-text"><strong>إظهار اسم المُختبِر</strong></div>
          <label class="switch"><input type="checkbox" id="ctExaminer" ${!r || r.examiner !== false ? "checked" : ""}><span class="slider"></span></label></div>
      </div>
     </div>`,
    `<button class="btn btn-primary" data-action="xct-save">${r ? "حفظ" : "إضافة"}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.xctSave = function () {
  const name = (val("#ctName") || "").trim();
  if (!name) { showToast("اسم النموذج مطلوب", "warn"); return; }
  if (!Array.isArray(DB.certTemplates)) DB.certTemplates = [];
  const el = id => document.getElementById(id);
  const data = { name, title: val("#ctTitle") || "شهادة اجتياز", body: val("#ctBody") || "",
                 color: val("#ctColor") || "#4bdee4", kind: val("#ctKind") || "exam",
                 logo: !!(el("ctLogo") && el("ctLogo").checked),
                 examiner: !!(el("ctExaminer") && el("ctExaminer").checked),
                 status: "فعال" };
  const id = val("#ctId");
  /* (٥٤٩) «حُفظ/أُضيف» بعد قبول الخادم — وإن رُفض يعود السجلُّ كما كان أو يُرفع */
  if (id) {
    const r = DB.certTemplates.find(x => String(x.id) === String(id));
    if (!r) { closeModal(); mount(); return; }
    const snap = JSON.parse(JSON.stringify(r));
    Object.assign(r, data);
    return saveOrUndo("certTemplates", r, () => recRestore(r, snap)).then(ok => {
      if (!ok) return false;
      showToast("حُفظ النموذج", "success");
      closeModal(); mount(); return true;
    });
  }
  const r = Object.assign({ id: "ct" + Date.now() }, data);
  DB.certTemplates.push(r);
  return saveOrUndo("certTemplates", r, () => { const i = DB.certTemplates.indexOf(r); if (i > -1) DB.certTemplates.splice(i, 1); }).then(ok => {
    if (!ok) return false;
    XCT.tab = r.kind;
    showToast("أُضيف النموذج", "success");
    closeModal(); mount(); return true;
  });
};
window.xctStatus = function (to) {
  const ids = xctSel();
  if (!ids.length) { showToast("حدّد نموذجاً واحداً على الأقل", "warn"); return; }
  /* (٥٦٦) «فُعِّل/أُوقف» بعد قبول الخادم — وما رُفض يعود كما كان */
  const items = [];
  ids.forEach(id => {
    const r = (DB.certTemplates || []).find(x => String(x.id) === String(id));
    if (r) { const prev = r.status; r.status = to; items.push([r, () => { r.status = prev; }]); }
  });
  return saveManyOrUndo("certTemplates", items).then(res => {
    if (res.bad) { mount(); return false; }
    XCT.sel = {};
    showToast((to === "فعال" ? "فُعِّل " : "أُوقف ") + res.ok + " نموذج", "success"); mount();
    return true;
  });
};
window.xctDel = function (id) {
  if (!needDelOk("نموذج الشهادة هذا", function () { window.xctDel(id); })) return;
  const i = (DB.certTemplates || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.certTemplates.splice(i, 1); persistDelete("certTemplates", id); }
  delete XCT.sel[id];
  showToast("حُذف النموذج", "success"); mount();
};

/* معاينة الشهادة بالنموذج المختار */
window.xctPreview = function (id) {
  const t = (cur("certTemplates") || []).find(x => String(x.id) === String(id));
  if (!t) return;
  const w = window.open("", "_blank");
  if (!w) { showToast("اسمح بالنوافذ المنبثقة للمعاينة", "warn"); return; }
  const logo = t.logo ? `<img src="${location.origin}/logo-mark.svg" onerror="this.remove()" style="width:90px;height:90px;object-fit:contain;margin:0 auto 8px;display:block">` : "";
  w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
    <title>معاينة — ${esc(t.name)}</title><style>
    body{font-family:"Tajawal","Segoe UI",Tahoma,sans-serif;margin:0;background:#eef1f1;padding:20px}
    .p{width:297mm;max-width:100%;min-height:200mm;margin:0 auto;background:#fff;padding:14mm;box-sizing:border-box}
    .f{height:100%;border:3px double ${esc(t.color || "#4bdee4")};border-radius:8px;padding:20mm 16mm;text-align:center;
       display:flex;flex-direction:column;justify-content:center;gap:10px}
    .t{color:${esc(t.color || "#4bdee4")};font-size:18px}
    h1{font-size:38px;color:#083e40;margin:6px 0}
    .s{color:#6d7d7e;font-size:16px;margin-bottom:18px}
    .b{font-size:19px;color:#3a4d4e;line-height:2}
    .n{font-size:32px;font-weight:800;color:${esc(t.color || "#4bdee4")};margin:8px 0}
    .ft{display:flex;justify-content:space-between;margin-top:26px;font-size:15px;color:#6d7d7e}
    @media print{body{background:#fff;padding:0}}
    </style></head><body><div class="p"><div class="f">
      ${logo}<div class="t">بسم الله الرحمن الرحيم</div>
      <h1>${esc(t.title || "شهادة اجتياز")}</h1>
      <p class="s">${esc(complexName(STATE.complexId) || "ذات القرآنية")}</p>
      <p class="b">${esc(t.body || "تشهد إدارة المجمع بأن الطالب")}</p>
      <div class="n">— اسم الطالب —</div>
      <p class="b">قد اجتاز اختبار <strong>3 أجزاء</strong> بدرجة <strong>92</strong> بتقدير <strong>ممتاز</strong></p>
      <div class="ft"><span>التاريخ: ${new Date().toISOString().slice(0,10)}</span>
        ${t.examiner ? "<span>المُختبِر: — اسم المُختبِر —</span>" : "<span></span>"}</div>
    </div></div></body></html>`);
  w.document.close();
  showToast("فُتحت معاينة النموذج", "success");
};

function xsPanelCerts() {
  const rows = xctRows();
  const CHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  const A='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8.2v7.6M8.2 12h7.6"/></svg>';
  const S='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><rect x="8.8" y="8.8" width="6.4" height="6.4" rx="1.2" fill="currentColor" stroke="none"/></svg>';
  const R='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M10.2 8.3l6 3.7-6 3.7z" fill="currentColor" stroke="none"/></svg>';

  return `<div class="xr-wrap">
    <div class="xct-tabs">${XCT_TABS.map(t =>
      `<button type="button" class="xct-tab${XCT.tab === t.k ? " on" : ""}" onclick="window.xctTab('${t.k}')">${esc(t.h)}</button>`).join("")}</div>

    <div class="fac-toolbar xs-toolbar">
      <div class="fac-tools">
        <button class="fac-tbtn play" onclick="window.xctStatus('فعال')" title="تفعيل المحدَّد">${R}</button>
        <button class="fac-tbtn stop" onclick="window.xctStatus('متوقف')" title="إيقاف المحدَّد">${S}</button>
        <button class="fac-tbtn add"  onclick="window.xctForm()" title="إضافة نموذج">${A}</button>
      </div>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable rec-table">
      <thead><tr>
        <th class="pt-check"><button class="pt-box" onclick="window.xctToggleAll(this)" aria-label="تحديد الكل">${CHK}</button></th>
        <th>اسم النموذج</th><th>الحالة</th><th>معاينة</th><th>إجراءات</th>
      </tr></thead>
      <tbody id="xctBody">${rows.length ? rows.map(r => `<tr data-id="${r.id}">
        <td class="pt-check"><button class="pt-box" onclick="window.xctToggle(this,'${jsAttr(r.id)}')" aria-label="تحديد">${CHK}</button></td>
        <td class="pt-name">${esc(r.name || "—")}</td>
        <td><span class="pt-badge ${r.status === "متوقف" ? "off" : "on"}">${esc(r.status || "فعال")}</span></td>
        <td><button type="button" class="xct-prev" onclick="window.xctPreview('${jsAttr(r.id)}')">
          <span class="xct-swatch" style="background:${esc(r.color || "#4bdee4")}"></span>معاينة</button></td>
        <td class="pt-actions">
          <button class="row-btn" onclick="window.xctForm('${jsAttr(r.id)}')" title="تعديل">${ic("edit", 14)}</button>
          <button class="row-btn danger" onclick="window.xctDel('${jsAttr(r.id)}')" title="حذف">${ic("trash", 14)}</button>
        </td></tr>`).join("")
      : `<tr><td colspan="5" class="rep-empty">
          ${noDataIcon(50)}
          <span>لا توجد بيانات</span></td></tr>`}
      </tbody></table></div></div>
  </div>`;
}

function xsPanel(k) {
  if (k === "paths")   return xsPanelPaths();
  if (k === "rewards")  return xsPanelRewards();
  if (k === "transfer") return xsPanelTransfer();
  if (k === "bank")     return xsPanelBank();
  if (k === "gen")      return xsPanelGen();
  if (k === "supers")   return xsPanelSupers();
  if (k === "boards")   return xsPanelBoards();
  if (k === "auto")     return xsPanelAuto();
  if (k === "certs")    return xsPanelCerts();
  const P = {
    rewards: [["مكافأة الاجتياز (ريال)","rwdPass","number",100,"تُصرف عند تجاوز الاختبار"],
              ["مكافأة الامتياز (ريال)","rwdTop","number",300,"للحاصلين على 95% فأكثر"],
              ["صرف تلقائي بعد الاعتماد","rwdAuto","switch",false,"ينشئ سجل مكافأة فور اعتماد الاختبار"]],
    transfer:[["السماح بطلب التحويل","trAllow","switch",true,""],
              ["سبب التحويل إجباري","trWhy","switch",true,"يُسجَّل في سجل العمليات"],
              ["مهلة الرد على الطلب (ساعة)","trHours","number",48,""]],
    bank:    [["عدد الأسئلة لكل جزء","bnkPerJuz","number",20,""],
              ["السماح بأسئلة مكرّرة","bnkDup","switch",false,""]],
    gen:     [["توليد الأسئلة تلقائياً","genAuto","switch",false,"يبني ورقة اختبار من بنك الأسئلة"],
              ["عدد أسئلة الورقة","genCount","number",10,""],
              ["ترتيب عشوائي","genShuffle","switch",true,""]],
    supers:  [["يُشترط اعتماد المشرف","supNeed","switch",true,""],
              ["السماح للمعلم بالرصد","supTeacher","switch",false,""]],
    boards:  [["عدد أعضاء اللجنة","brdSize","number",3,""],
              ["يُشترط توقيع اللجنة","brdSign","switch",true,""]],
    auto:    [["تحويل تلقائي بعد الرصد","autoMove","switch",false,"ينقل الاختبار للمرحلة التالية دون تدخل"],
              ["المهلة قبل التحويل (ساعة)","autoHours","number",24,""]],
    certs:   [["إظهار شعار المجمع","certLogo","switch",true,""],
              ["إظهار اسم المُختبِر","certExaminer","switch",true,""],
              ["نص التهنئة","certText","text","تشهد إدارة المجمع بأن الطالب",""]]
  };
  const rows = P[k] || [];
  const sec = XS_SECTIONS.find(x => x.k === k) || {};
  return `<div class="card xs-card">
    <div class="section-head"><h3>${esc(sec.h || "")}</h3></div>
    <div class="form-grid">${rows.map(r =>
      r[2] === "switch" ? `<div class="field full">${xsOptRow(r[0], r[1], r[2], r[3], r[4])}</div>`
                        : xsOptRow(r[0], r[1], r[2], r[3], r[4])).join("")}</div>
  </div>`;
}

function adminExamsSettings() {
  const menu = XS_SECTIONS.map(x => x.g
    ? `<div class="xs-group">${esc(x.g)}</div>`
    : `<button type="button" class="xs-item${XS_STATE.sec === x.k ? " on" : ""}" onclick="window.xsSec('${x.k}')">
        <span>${esc(x.h)}</span>${XS_ICONS[x.i]}</button>`).join("");

  return `<div class="page">
    <div class="xs-layout">
      <aside class="xs-side">
        ${pageHead("اعدادات الاختبارات", "", backArrow())}
        <nav class="xs-menu">${menu}</nav>
      </aside>
      <section class="xs-main">${xsPanel(XS_STATE.sec)}</section>
    </div>
  </div>`;
}

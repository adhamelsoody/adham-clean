/* =========================================================================
   ذات القرآنية — الإعدادات · البرامج والمستويات · الخطة الافتراضية · السرد
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================================
   الإعدادات — قائمة جانبية + لوحة لكل قسم
   ========================================================================= */
const SET = { sec: "main" };

/* الأقسامُ صفٌّ واحدٌ متساوٍ: جُرّب تعشيشُها تحت «البرامج و المناهج»
   فبدت التبعيّةُ قيداً لا فائدة، والتنقّلُ بينها متساويةً أسرع. */
/* «البرامج و المناهج» و«أنواع الواجبات» أُزيلا من القائمة: الأوّلُ يعرض
   البرامجَ نفسَها التي في «البرامج والخطط»، والثاني ضُبطه يقع داخل أركان
   الخطة — فبندان يقودان إلى ما هو موجودٌ في ثالث.
   ولوحتاهما باقيتان في الكود (setPanelPrograms و setPanelDuties) فلا
   ينكسر ما يستدعيهما، وإعادتُهما سطرٌ واحدٌ هنا. */
const SET_SECTIONS = [
  { k: "main",     h: "اعدادات رئيسية" },
  { k: "levels",   h: "البرامج والخطط" },
  { k: "terms",    h: "الفترات الدراسية والأرشيف" },
  { k: "supcat",   h: "تصنيفات المشرفين" },
  { k: "perms",    h: "إدارة الصلاحيات" },
  { k: "tchapp",   h: "تطبيق المعلم" },
  { k: "stuapp",   h: "تطبيق الطالب" },
  { k: "mushaf",   h: "المصحف والتقييم" },
  { k: "badges",   h: "الشارات والتحفيز" },
  { k: "qaimg",    h: "صور القرّاء" },
  { k: "procs",    h: "الإجراءات التدرّجية" },
  /* «مسيّرات الرواتب» أُزيل من قائمة الإعدادات بطلب الإدارة: شاشةٌ لا
     تُستعمل. والدالّةُ setPanelPayroll باقيةٌ فلا ينكسر شيء، وإعادتُه
     سطرٌ واحد هنا. */
  { k: "msgs",     h: "رسائل أولياء الأمور" },
  { k: "prayer",   h: "مواقيت الصلاة" }
];

/* أوّلُ قسمٍ مسموحٍ لصاحب الجلسة — كان البديلُ «الرئيسية» دائماً، وهي
   ممنوعةٌ على المعلّم، فكان يقع على شاشة منعٍ لا مخرجَ منها. */
function setSecFirst() {
  const list = setSections();
  return (list[0] || { k: "main" }).k;
}

window.setSec = function (k) {
  /* من بقي على تبويبٍ مُنع منه بعدَ تغيّر دوره يُنقل إلى الرئيسية */
  if (!setSecAllowed(k)) k = setSecFirst();
 SET.sec = k; mount(); };
window.setSave = function () {
  const fac = setFacRec();
  const cx = fac.rec;
  const name = (val("#stName") || "").trim();
  if (!name) { showToast("اسم الفرع مطلوب", "warn"); return; }
  if (!cx) {
    /* لا يُكتب في منشأةٍ مُلتقَطة: حسابٌ بلا منشأةٍ لا يعدّل بيانات فرعٍ
       لا يملكه — وكان يدوس أوّلَ مجمّعٍ في القائمة */
    showToast("حسابك غير مرتبط بمنشأة — لا تُحفظ بيانات الفرع", "warn");
    return;
  }
  /* (٥٢٩) «حُفظت» بعد قبول الخادم لبيانات الفرع والتقويم معاً — وما رُفض يعود كما كان */
  const _pn = cx.name, _pm = cx.manager, _snap = JSON.stringify(DB.settings || {});
  cx.name = name;
  cx.manager = val("#stManager") || "";
  const j1 = Promise.resolve(persistSet(fac.coll, cx));
  if (!DB.settings) DB.settings = {};
  DB.settings.calendar = val("#stCal") || "هجري";
  const j2 = Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, DB.settings)));
  return Promise.all([j1, j2]).then(([a, b]) => {
    if (a === false) { cx.name = _pn; cx.manager = _pm; }
    if (b === false) cfgUndo(_snap);
    if (a === false || b === false) { mount(); return false; }
    showToast("حُفظت التعديلات", "success");
    mount();
    return true;
  });
};
window.setLogo = function () {
  const inp = document.getElementById("stLogoFile");
  if (inp) inp.click();
};
window.setLogoPick = function (input) {
  const f = input.files && input.files[0];
  if (!f) return;
  if (!/^image\//.test(f.type)) { showToast("اختر ملف صورة صالحاً", "warn"); input.value = ""; return; }
  if (f.size > 900 * 1024) { showToast("حجم الشعار كبير — أقصى 900 كيلوبايت", "warn"); input.value = ""; return; }
  const r = new FileReader();
  r.onerror = function () { showToast("تعذّرت قراءة الملف", "warn"); };
  r.onload = function () {
    /* الشعارُ للمنشأة المعروضة نفسِها (setFacRec) — لا لأوّل مجمّعٍ في القائمة */
    const fac = setFacRec(), cx = fac.rec;
    if (!cx) { showToast("حسابك غير مرتبط بمنشأة — لا يُحفظ الشعار", "warn"); return; }
    /* (٥٣٠) «حُدِّث الشعار» بعد قبول الخادم — وإن رُفض يعود الشعارُ السابق */
    const _had = Object.prototype.hasOwnProperty.call(cx, "photo"), _prev = cx.photo;
    cx.photo = r.result;
    Promise.resolve(persistSet(fac.coll, cx)).then(ok => {
      if (ok === false) { if (_had) cx.photo = _prev; else delete cx.photo; mount(); return; }
      showToast("حُدِّث الشعار", "success"); mount();
    });
  };
  r.readAsDataURL(f);
};
window.setOpt = function (key, v) {
  /* (٥٣١) «حُفظ» بعد قبول الخادم — وإن رُفض يعود الإعدادُ كما كان */
  const _snap = JSON.stringify(DB.settings || {});
  if (!DB.settings) DB.settings = {};
  DB.settings[key] = v;
  return Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, DB.settings))).then(ok => {
    if (ok === false) { cfgUndo(_snap); mount(); return false; }
    showToast("حُفظ الإعداد", "success");
    return true;
  });
};

/* حقل بعنوان عائم على الحد */
function setField(label, id, value, type, opts) {
  if (type === "select") {
    return `<div class="st-field">
      <label for="${id}">${esc(label)}</label>
      <select id="${id}">${opts.map(o =>
        `<option value="${esc(o)}"${o === value ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>
    </div>`;
  }
  return `<div class="st-field">
    <label for="${id}">${esc(label)}</label>
    <input id="${id}" type="${type || "text"}" value="${esc(value == null ? "" : value)}">
  </div>`;
}

/* =========================================================================
   منشأةُ «بيانات الفرع» — من نطاق الحساب لا من الشاشة
   -------------------------------------------------------------------------
   كانت تُقرأ هكذا:
     cur("complexes").find(c => c.id === STATE.complexId) || cur("complexes")[0]
   و STATE.complexId هو المجمّعُ المفتوحُ في تلك الشاشة، يختلف من جهازٍ
   لآخر ومن جلسةٍ لأخرى؛ وإن لم يطابق أُخذ **أوّلُ مجمّعٍ في القائمة**.
   فالحاسوبُ يعرض مجمّعاً والهاتفُ آخر بالحساب نفسِه — وهذا سببُ اختلاف
   «اسم الفرع» بين الجهازين. والأسوأ أنّ الحفظ كان يكتب في تلك المنشأة
   المُلتقَطة عشوائياً فيدوس اسمَ منشأةٍ أخرى.
   تُحسم الآن من نطاق الحساب: مديرُ المسجد يعدّل مسجدَه، ومديرُ المجمّع
   مجمّعَه، والمديرُ العام المجمّعَ المفتوح كما كان.
   ========================================================================= */
function setFacRec() {
  const m = planScopeMosque();
  if (m) return { coll: "mosques", rec: m };

  const sc = userScopeOf();
  const cid = sc && !sc.deny
    ? String(sc.complexId || (Array.isArray(sc.complexIds) ? sc.complexIds[0] : "") || "")
    : "";
  const list = cur("complexes") || [];
  if (cid) {
    const c = list.find(x => String(x.id) === cid);
    return c ? { coll: "complexes", rec: c } : { coll: "complexes", rec: null };
  }
  /* المديرُ العام وحدَه يتبع المجمّعَ المفتوح، ولا يُلتقط أوّلُ القائمة لغيره */
  if (isTopAdmin()) {
    const c = list.find(x => String(x.id) === String(STATE.complexId)) || list[0] || null;
    return { coll: "complexes", rec: c };
  }
  return { coll: "complexes", rec: null };
}

function setPanelMain() {
  const cx = (setFacRec().rec) || {};
  const cal = (DB.settings || {}).calendar || "هجري";
  const CAM = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5A1.5 1.5 0 014.5 7h2.7l1.2-2h6.2l1.2 2h2.7A1.5 1.5 0 0120 8.5v9A1.5 1.5 0 0118.5 19h-14A1.5 1.5 0 013 17.5z"/><circle cx="11.5" cy="12.6" r="3.4"/></svg>';

  /* =======================================================================
     «خلّي بيانات الفرع بروفيشنال»: هويةُ الفرع في بطاقةٍ واحدة — الشعارُ
     بجوار الاسم والمدير — والتقويمُ اختيارٌ مقطّعٌ بدل قائمةٍ منسدلة كانت
     تظهر رماديّةً بسهمٍ مكسور. والمعرّفاتُ كما هي (stName · stManager ·
     stCal · stLogoFile) فلا يتغيّر الحفظ.
     ======================================================================= */
  const calBtn = v => `<button type="button" role="radio" aria-checked="${cal === v}"
      class="stp-segb${cal === v ? " on" : ""}" onclick="window.stpCal(this,'${v}')">${esc(v)}</button>`;
  return `<div class="st-panel st-pro">
    <div class="stp-head">
      <span class="stp-head-ic">${ic("building", 20)}</span>
      <div><h2>بيانات الفرع</h2><p>اسمُ الفرع وشعارُه ومديرُه، والتقويمُ الذي تُعرض به التواريخ</p></div>
    </div>

    <section class="stp-card stp-identity">
      <div class="stp-logo-col">
        <div class="st-logo">${cx.photo ? `<img src="${esc(cx.photo)}" alt="شعار الفرع">`
          : `<span class="st-logo-empty">${ic("mosque", 40)}</span>`}</div>
        <button type="button" class="stp-logo-btn" onclick="window.setLogo()">${CAM}<span>${cx.photo ? "تغيير الشعار" : "رفع الشعار"}</span></button>
        <small>صورة PNG أو JPG — حتى ٩٠٠ ك.ب</small>
        <input type="file" id="stLogoFile" accept="image/*" hidden onchange="window.setLogoPick(this)">
      </div>
      <div class="stp-fields">
        <div class="stp-field">
          <label for="stName">اسم الفرع <b>*</b></label>
          <input id="stName" type="text" value="${esc(cx.name || "")}" placeholder="مثال: مجمّع الإخلاص" autocomplete="off">
        </div>
        <div class="stp-field">
          <label for="stManager">مدير الفرع</label>
          <input id="stManager" type="text" value="${esc(cx.manager || "")}" placeholder="اسم المسؤول عن الفرع" autocomplete="off">
        </div>
      </div>
    </section>

    <section class="stp-card">
      <div class="stp-sec-h">
        <span class="stp-sec-ic">${ic("calendar", 18)}</span>
        <div><h3>التقويم السنوي</h3><p>يُعرض به التاريخ في الحضور والتقارير</p></div>
      </div>
      <div class="stp-seg" role="radiogroup" aria-label="نوع التقويم">${calBtn("هجري")}${calBtn("ميلادي")}</div>
      <input type="hidden" id="stCal" value="${esc(cal)}">
    </section>

    <div class="stp-foot">
      <button type="button" class="st-save stp-save" onclick="window.setSave()">${ic("check", 18)}<span>حفظ التعديلات</span></button>
    </div>
  </div>`;
}
window.stpCal = function (btn, v) {
  const h = document.getElementById("stCal");
  if (h) h.value = v;
  const box = btn && btn.parentElement;
  if (box) box.querySelectorAll(".stp-segb").forEach(b => {
    const on = b === btn; b.classList.toggle("on", on); b.setAttribute("aria-checked", on ? "true" : "false");
  });
};


/* =========================================================================
   لوحة «مؤشرات الإنجاز» — شرح آلية الاحتساب (بلا إعدادات قابلة للتغيير)
   ========================================================================= */


/* كانت هذه الدالة تحمل اسم kpiCard نفسه المعرَّف أعلى الملف، فتطمسه
   (تعريفات الدوال تُرفع وآخرها يفوز). النتيجة: مؤشرات لوحة المعلم وصفحة
   متابعة الحضور كانت تُرسم [object Object] و undefined لأنها تُمرَّر كائناً
   واحداً إلى دالة توقّعت خمسة وسائط. أُعيدت التسمية — لا تغيير في السلوك. */
/* =========================================================================
   لوحة «البرامج و المناهج»
   ========================================================================= */
const PRG = { sel: {} };
const PRG_TYPES = ["برنامج قرآني", "مستويات مرتبطة بالخطة", "برنامج مخصّص"];

/* =========================================================================
   خصائصُ البرنامج التي تُورَّث لما تحته
   -------------------------------------------------------------------------
   البرنامجُ كان اسماً ووحدةً واتجاهاً وتكراراً. والمواصفاتُ تجعله موضعَ
   الضبط الأعلى: منه تُورَث سياسةُ التعويض وطريقةُ الانتقال إلى ما يُنشأ
   تحته من خططٍ ومستويات.

   ولا يُنشأ محرّكٌ ثانٍ: القيمُ هنا قيمٌ افتراضيةٌ تُنسخ عند الإنشاء إلى
   planRules و levels.transitionType القائمتين، ثم تُعدَّل في موضعها إن
   شاء المشرف. فالبرنامجُ يضبط البدايةَ ولا يحكم أبداً.
   ========================================================================= */
const PRG_SCOPES = [
  { k: "closed", h: "محدَّد النطاق", d: "له بداية ونهاية في المصحف" },
  { k: "open",   h: "مفتوح",        d: "بلا نهاية مقرَّرة — يمضي حتى يوقفه المشرف" }
];

/* الفتراتُ اليومية: مواعيدُ انعقاد الحلقة في اليوم الواحد */
const PRG_SESSIONS = ["الفجر", "الصبح", "الضحى", "الظهر", "العصر", "المغرب", "العشاء"];

function prgSessionsOf(r) {
  const v = r && r.sessions;
  return Array.isArray(v) ? v : (v ? String(v).split("·").map(x => x.trim()).filter(Boolean) : []);
}

window.prgSessionToggle = function (btn, name) {
  btn.classList.toggle("on");
};

/* قواعدُ التعويض الافتراضية للبرنامج — المفاتيحُ نفسُها في PLAN_RULE_DEFS */
function prgRulesOf(r) {
  const out = {};
  const saved = (r && r.defRules) || {};
  (typeof PLAN_RULE_DEFS !== "undefined" ? PLAN_RULE_DEFS : []).forEach(d => {
    out[d.k] = saved[d.k] !== false;
  });
  return out;
}

const prgRows = () => cur("programs");

/* وحدات قياس الواجبات واتجاه الخطة — يرثهما كل خطة في البرنامج */
const PRG_UNITS = ["وجه", "آية", "سطر", "ثمن", "حزب", "جزء", "سورة"];
/* كيفيةُ حساب المراجعة، ومصيرُ ما بقي من الواجب — إعدادان يُسألان عند
   إنشاء البرنامج ويُورَّثان لخططه: كانا مفترضَين في المحرّك بلا اختيار. */
const PRG_REVIEW_CALC = [
  { k: "cumulative", h: "تراكمية — من أوّل المحفوظ إلى آخره" },
  { k: "fixed",      h: "مقدارٌ ثابت — يُحدَّد في كلّ مستوى" },
  { k: "ratio",      h: "نسبةٌ من الحفظ — مثلُ الدرس أو ضِعفُه" },
  { k: "cycle",      h: "دورةٌ كاملة — يُختم المحفوظ كلُّه كلَّ مدّة" }
];
const PRG_LEFTOVER = [
  { k: "carry", h: "يُجبَر العجز — يُضاف لما بعده حتى يُستوفى" },
  { k: "reset", h: "يُصفَّر العجز — يُستأنف من واجب اليوم الجديد" }
];

const PRG_DIRS = [
  { k: "forward",  h: "تنازلي — من الفاتحة إلى الناس" },
  { k: "backward", h: "تصاعدي — من الناس إلى الفاتحة" },
  { k: "custom",   h: "مخصّص — يحدَّد لكل طالب" }
];

window.prgToggle = function (btn, id) {
  btn.classList.toggle("on");
  const on = btn.classList.contains("on");
  if (on) PRG.sel[id] = true; else delete PRG.sel[id];
  const tr = btn.closest("tr"); if (tr) tr.classList.toggle("sel", on);
};
window.prgToggleAll = function (btn) {
  const on = btn.classList.toggle("on");
  PRG.sel = {};
  document.querySelectorAll("#prgBody tr[data-id]").forEach(tr => {
    const b = tr.querySelector(".pt-box");
    if (b) { b.classList.toggle("on", on); tr.classList.toggle("sel", on); }
    if (on) PRG.sel[tr.dataset.id] = true;
  });
};
const prgSel = () => Object.keys(PRG.sel);

window.prgForm = function (id) {
  /* المثبَّتُ لا يُعدَّل: تعريفُه في الكود لا في قاعدة البيانات، فنموذجُ
     التعديل يكتب إلى سجلٍّ لا وجودَ له. يُعرض ويُشغَّل ويُوقَف لا غير. */
  if (isSysProgram(id)) { window.lvlView(id); return; }
  const r = id ? prgRows().find(x => String(x.id) === String(id)) : null;
  /* كان "نظام إنجازي" — اسم نظام آخر محفوراً في الكود. يُقرأ الآن من
     اسم الجهة في الإعدادات، فيتبع النظام هويّته لا هويّة غيره. */
  const orgName = ((DB.settings || {}).orgName || "النظام").trim() || "النظام";
  const owners = [orgName].concat(cur("complexes").concat(cur("mosques")).map(f => f.name).filter(Boolean));
  /* =======================================================================
     النموذجُ اسمٌ وحالةٌ لا غير — بطلبٍ صريح
     -----------------------------------------------------------------------
     كان يحمل وحدةَ القياس والاتجاهَ والمدّةَ والتكرارَ والنطاقَ والانتقالَ
     وحسابَ المراجعة وما بقي من الواجب والفتراتِ وسياسةَ التعويض. أُخرجت
     كلُّها من هنا ولم تُحذف من السجلّ: تُضبط في صفحة البرنامج (بيانات
     البرنامج وواجباته ودرجة الالتزام)، وما لا يُعرض يبقى كما حُفظ لأنّ
     prgSave يقرأ القيمةَ القديمة حين يغيب حقلُها.
     ======================================================================= */
  openModal(r ? "تعديل البرنامج" : "إضافة برنامج", "",
    `<input type="hidden" id="pgId" value="${r ? esc(r.id) : ""}">
     <div class="form-grid">
      <div class="field full"><label>اسم البرنامج <span class="req">*</span></label>
        <input id="pgName" value="${r ? esc(r.name || "") : ""}" placeholder="مثال: برنامج حفظ القرآن الكريم"></div>
      <div class="field full"><label>الحالة</label>
        <select id="pgStatus">
          <option value="فعال"${!r || r.status !== "متوقف" ? " selected" : ""}>فعال</option>
          <option value="متوقف"${r && r.status === "متوقف" ? " selected" : ""}>متوقف</option>
        </select></div>
     </div>`,
    `<button class="btn btn-primary" data-action="prg-save">${r ? "حفظ" : "إضافة"}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
/* =========================================================================
   نسبةُ البرنامج — تلقائيةٌ لا تُسأل
   -------------------------------------------------------------------------
   كان «مالك البرنامج» قائمةً يختار منها المنشئ. أُلغيت: البرنامجُ يُنسب
   لمسجد من أنشأه، فإن لم يكن له مسجدٌ فلمجمّعه، وإلا فاسمُ الجهة.
   ========================================================================= */
let NEW_PRG = "";   /* برنامجٌ أُنشئ للتوّ: يُفتح على مستوياته بعد الإغلاق */

function prgAutoMosque() {
  const u = (STATE && STATE.user) || {};
  const fc = facCtx();
  if (fc && fc.id && fc.coll !== "complexes") return String(fc.id);
  return String(u.mosqueId || "");
}

function prgAutoOwner() {
  const mid = prgAutoMosque();
  const m = mid ? (DB.mosques || []).find(x => String(x.id) === String(mid)) : null;
  if (m && m.name) return m.name;
  const u = (STATE && STATE.user) || {};
  const cid = String(u.complexId || "");
  const c = cid ? (DB.complexes || []).find(x => String(x.id) === String(cid)) : null;
  if (c && c.name) return c.name;
  return (DB.settings || {}).orgName || "النظام";
}

window.prgSave = function () {
  /* حارسٌ ثانٍ: لو بلغ النموذجُ حالَ المثبَّت بأي طريق، لا يُكتب */
  if (isSysProgram(val("#pgId"))) {
    showToast("البرامج المثبَّتة لا تُعدَّل", "warn"); return;
  }
  const name = (val("#pgName") || "").trim();
  if (!name) { showToast("اسم البرنامج مطلوب", "warn"); return; }
  if (!Array.isArray(DB.programs)) DB.programs = [];
  const id = val("#pgId");
  /* السجلُّ القائم — يُقرأ قبل بناء البيانات ليُحفظ مالكُه كما هو */
  const prev = id ? DB.programs.find(x => String(x.id) === String(id)) : null;
  /* النموذجُ لم يعد يحمل إلا الاسمَ والحالة. فما غاب حقلُه يُقرأ من
     السجلّ القائم — وإلا كُتب فوقَ ضبطٍ لم يُسأل عنه أصلاً. */
  const keep = (sel, was, dflt) => {
    const el = document.querySelector(sel);
    if (el) return null;                       /* الحقلُ حاضر: تُقرأ قيمتُه */
    return (prev && was !== undefined && was !== null && was !== "") ? was : dflt;
  };
  const pick = (sel, key, dflt, cast) => {
    const k = keep(sel, prev ? prev[key] : undefined, dflt);
    if (k !== null) return k;
    const v = val(sel);
    return cast ? cast(v) : (v || dflt);
  };

  const data = { name,
                 type: pick("#pgType", "type", PRG_TYPES[0]),
                 /* المالكُ لم يعد يُسأل عنه: يُنسب البرنامجُ لمسجد مُنشئه
                    تلقائياً — أو لمجمّعه إن لم يكن له مسجد. والقديمُ يُبقى
                    على مالكه فلا تتغيّر نسبةُ برنامجٍ قائم. */
                 owner: (prev && prev.owner) || prgAutoOwner(),
                 mosqueId: (prev && prev.mosqueId) || prgAutoMosque(),
                 status: val("#pgStatus") || (prev && prev.status) || "فعال",
                 unit: pick("#pgUnit", "unit", PRG_UNITS[0]),
                 direction: pick("#pgDir", "direction", "forward"),
                 weeks: pick("#pgWeeks", "weeks", 0, v => Number(v) || 0),
                 reviewCalc: pick("#pgRevCalc", "reviewCalc", "cumulative"),
                 leftover: pick("#pgLeft", "leftover", "carry"),
                 repeatMode: (function () {
                   const k = keep("#pgRepMode", prev ? prev.repeatMode : undefined, "");
                   return k !== null ? k : val("#pgRepMode") || "";
                 })(),
                 repeatTimes: pick("#pgRepTimes", "repeatTimes", 1,
                   v => Math.max(1, Number(v) || 1)),
                 scopeKind: pick("#pgScope", "scopeKind", "closed"),
                 defTransition: pick("#pgTrans", "defTransition", "approve"),
                 sessions: (function () {
                   if (!document.querySelector("#pgSessions"))
                     return (prev && Array.isArray(prev.sessions)) ? prev.sessions : [];
                   return [].slice.call(document.querySelectorAll("#pgSessions .prg-sess.on"))
                            .map(b => b.dataset.s);
                 })(),
                 defRules: (function () {
                   if (!document.querySelector("#pgRules"))
                     return (prev && prev.defRules) || prgRulesOf(prev);
                   const o = {};
                   [].slice.call(document.querySelectorAll("#pgRules input[data-k]"))
                     .forEach(c => { o[c.dataset.k] = !!c.checked; });
                   return o;
                 })() };
  if (id) {
    if (prev && String(prev.name || "").trim() !== name &&
        DB.programs.some(x => x !== prev && String(x.name).trim() === name)) {
      showToast("اسم البرنامج مستخدم بالفعل", "warn"); return;
    }
    const pgOldName = prev ? String(prev.name || "") : "";
    /* (٥٥٩) «حُفظ» ونقلُ الاسم الجديد إلى الطلاب والخطط والحلقات بعد قبول الخادم البرنامجَ —
       كان الاسمُ يُنقل إليهم ولو رُفض حفظُ البرنامج. وإن رُفض يعود البرنامجُ كما كان */
    if (!prev) { showToast("حُفظ البرنامج", "success"); closeModal(); mount(); return; }
    const _snap = JSON.parse(JSON.stringify(prev));
    Object.assign(prev, data);
    return saveOrUndo("programs", prev, () => recRestore(prev, _snap)).then(ok => {
    if (!ok) return false;
    /* =================================================================
       الطالبُ يحمل برنامجَه اسماً (٤٣٠)
       -----------------------------------------------------------------
       فكان تغييرُ اسم البرنامج يفصل طلابَه عنه: يبقى عندهم الاسمُ القديم
       ولا برنامجَ بهذا الاسم. فيُحدَّث الاسمُ عند من يحمله بعينه، بشرط أن
       يكون ارتباطُه بهذا البرنامج يقيناً: بمعرّفه programId إن وُجد، أو —
       إن غاب المعرّف — ألّا يشاركه في الاسم القديم برنامجٌ آخرُ يصلح له.
       فلا يُنقل أحدٌ إلى برنامجٍ لم يكن فيه.
       ================================================================= */
    if (prev && pgOldName && pgOldName !== String(prev.name || "")) {
      const others = DB.programs.filter(x => x !== prev && String(x.name || "") === pgOldName);
      const isMine = r => {
        if (String(r.program || "") !== pgOldName) return false;
        if (r.programId) return String(r.programId) === String(prev.id);
        /* بلا معرّف: البرنامجُ الآخرُ بالاسم نفسِه يُشكِل إن كان عامّاً أو
           لمسجد صاحب السجلّ */
        return !others.some(x => !x.mosqueId || !r.mosqueId ||
                                  String(x.mosqueId) === String(r.mosqueId));
      };
      window.linkChange(function () {
        ["students", "plans", "circles"].forEach(cl => {
          (DB[cl] || []).forEach(r => {
            if (!r || !isMine(r)) return;
            r.program = prev.name;
            persistSet(cl, r);
          });
        });
      });
    }
    showToast("حُفظ البرنامج", "success");
    closeModal(); mount();
    return true;
    });
  }
  if (DB.programs.some(x => String(x.name).trim() === name)) { showToast("اسم البرنامج مستخدم بالفعل", "warn"); return; }
  const r = Object.assign({ id: "pg" + Date.now() }, data);
  DB.programs.push(r);
  return saveOrUndo("programs", r, () => { const i = DB.programs.indexOf(r); if (i > -1) DB.programs.splice(i, 1); }).then(ok => {
    if (!ok) return false;
    /* البرنامجُ الجديد يُفتح على مستوياته فوراً: إنشاؤه خطوةٌ أولى،
       وضبطُ مستوياته هو العمل. */
    NEW_PRG = String(r.id);
    showToast("أُضيف البرنامج", "success");
    closeModal(); mount();
    if (NEW_PRG) {
      const pid = NEW_PRG; NEW_PRG = "";
      setTimeout(function () {
        try { LVB.loaded = ""; window.lvlView(pid); } catch (e) {}
      }, 60);
    }
    return true;
  });
};
window.prgEdit = function () {
  const ids = prgSel();
  if (ids.length !== 1) { showToast("حدّد برنامجاً واحداً للتعديل", "warn"); return; }
  window.prgForm(ids[0]);
};
window.prgStatus = function (to) {
  const ids = prgSel();
  if (!ids.length) { showToast("حدّد برنامجاً واحداً على الأقل", "warn"); return; }
  /* (٥٦٩) «فُعِّل/أُوقف» بعد قبول الخادم — وما رُفض يعود كما كان */
  const items = [];
  ids.forEach(id => {
    const r = (DB.programs || []).find(x => String(x.id) === String(id));
    if (r) { const prev = r.status; r.status = to; items.push([r, () => { r.status = prev; }]); }
  });
  return saveManyOrUndo("programs", items).then(res => {
    if (res.bad) { mount(); return false; }
    PRG.sel = {};
    showToast((to === "فعال" ? "فُعِّل " : "أُوقف ") + res.ok + " برنامج", "success"); mount();
    return true;
  });
};
window.prgDelete = function () {
  const ids = prgSel();
  if (!ids.length) { showToast("حدّد برنامجاً واحداً على الأقل", "warn"); return; }
  const sys = ids.filter(id => {
    if (isSysProgram(id)) return true;   /* المثبَّتان لا يُحذفان بحال */
    const r = prgRows().find(x => String(x.id) === String(id));
    return r && r.owner === ((DB.settings || {}).orgName || "النظام");
  });
  if (sys.length) { showToast("لا يمكن حذف برامج النظام", "warn"); return; }
  /* الحذف كان صامتاً عن أثره: البرنامج يُحذف وتبقى خططه ومستوياته معلّقة
     بمعرّف ميت — لا تظهر تحت برنامج ولا تُحذف. تُحصى هنا ليُعرف الثمن. */
  const plansN = (DB.plans || []).filter(x => ids.indexOf(String(x.programId)) > -1).length;
  const lvlsN  = (DB.levels || []).filter(x => ids.indexOf(String(x.programId)) > -1).length;
  const studsN = new Set((DB.plans || [])
    .filter(x => ids.indexOf(String(x.programId)) > -1)
    .map(x => String(x.studentId))).size;

  const warn = (plansN || lvlsN)
    ? `<p style="margin-top:10px">ويرتبط به${ids.length > 1 ? "ا" : ""}: ` +
      [lvlsN ? `<strong>${toArabicDigits(lvlsN)}</strong> مستوى` : "",
       plansN ? `<strong>${toArabicDigits(plansN)}</strong> خطة` : "",
       studsN ? `<strong>${toArabicDigits(studsN)}</strong> طالباً` : ""]
        .filter(Boolean).join(" · ") +
      ` — لا تُحذف، لكنها تفقد ارتباطها بالبرنامج فلا تظهر تحته.</p>`
    : "";

  openModal("تأكيد الحذف", "",
    noteCard(`سيتم حذف <strong>${toArabicDigits(ids.length)}</strong> برنامج نهائياً.${warn}`),
    `<button class="btn btn-danger" data-action="prg-del-do">حذف نهائي</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
/* =========================================================================
   حذفُ برنامجٍ من صفّه — بتنبيهٍ يذكر ما سيفقد ارتباطَه
   ========================================================================= */
window.prgRowDelete = function (id) {
  const r = (DB.programs || []).find(x => String(x.id) === String(id)) ||
            prgRows().find(x => String(x.id) === String(id));
  if (!r) return;
  if (isSysProgram(id) || r.system === true) {
    showToast("البرامج المثبَّتة من النظام لا تُحذف", "warn"); return;
  }
  if (!isTopAdmin() && !isMgrRole(myRoleNow())) {
    showToast("الحذف من صلاحية الإدارة", "warn"); return;
  }

  const lvlsN  = (DB.levels || []).filter(x => String(x.programId) === String(id)).length;
  const plansN = (DB.plans  || []).filter(x => String(x.programId) === String(id)).length;
  const studsN = new Set((DB.plans || [])
    .filter(x => String(x.programId) === String(id))
    .map(x => String(x.studentId))).size;

  const warn = (lvlsN || plansN)
    ? `<p style="margin-top:10px">ويرتبط به: ` +
      [lvlsN  ? `<strong>${toArabicDigits(lvlsN)}</strong> مستوى` : "",
       plansN ? `<strong>${toArabicDigits(plansN)}</strong> خطة` : "",
       studsN ? `<strong>${toArabicDigits(studsN)}</strong> طالباً` : ""]
        .filter(Boolean).join(" · ") +
      ` — لا تُحذف، لكنّها تفقد ارتباطَها بالبرنامج فلا تظهر تحته.</p>`
    : "";

  openModal("تأكيد حذف البرنامج", esc(r.name || ""),
    noteCard(`سيُحذف البرنامج <strong>${esc(r.name || "")}</strong> نهائياً.${warn}`),
    `<button class="btn btn-danger" onclick="window.prgRowDeleteDo('${jsAttr(id)}')">حذف نهائي</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.prgRowDeleteDo = function (id) {
  const i = (DB.programs || []).findIndex(x => String(x.id) === String(id));
  const nm = i > -1 ? (DB.programs[i].name || "") : "";
  if (i > -1) { DB.programs.splice(i, 1); persistDelete("programs", id); }
  if (PRG && PRG.sel) delete PRG.sel[String(id)];
  closeModal();
  showToast("حُذف البرنامج" + (nm ? " «" + nm + "»" : ""), "success");
  mount();
};

window.prgDeleteDo = function () {
  const ids = prgSel();
  ids.forEach(id => {
    const i = (DB.programs || []).findIndex(x => String(x.id) === String(id));
    if (i > -1) { DB.programs.splice(i, 1); persistDelete("programs", id); }
  });
  PRG.sel = {}; closeModal();
  showToast("حُذف " + ids.length + " برنامج", "success"); mount();
};

function setPanelPrograms() {
  const rows = prgRows();
  const CHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  const A='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8.2v7.6M8.2 12h7.6"/></svg>';
  const D='<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M9.4 3h5.2c.5 0 .9.4.9.9V5h4.1c.5 0 .9.4.9.9s-.4.9-.9.9h-.9v12.4c0 1-.8 1.8-1.8 1.8H7.1c-1 0-1.8-.8-1.8-1.8V6.8h-.9c-.5 0-.9-.4-.9-.9S3.9 5 4.4 5h4.1V3.9c0-.5.4-.9.9-.9z"/></svg>';
  const S='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><rect x="8.8" y="8.8" width="6.4" height="6.4" rx="1.2" fill="currentColor" stroke="none"/></svg>';
  const P='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M10.2 8.3l6 3.7-6 3.7z" fill="currentColor" stroke="none"/></svg>';

  return `<div class="pg-wrap">
    <div class="pg-top">
      <div class="fac-tools pg-tools">
        <button class="fac-tbtn play" onclick="window.prgStatus('فعال')" title="تفعيل المحدَّد">${P}</button>
        <button class="fac-tbtn stop" onclick="window.prgStatus('متوقف')" title="إيقاف المحدَّد">${S}</button>
        <button class="fac-tbtn del"  onclick="window.prgDelete()" title="حذف المحدَّد">${D}</button>
        <button class="fac-tbtn add"  onclick="window.prgForm()" title="إضافة برنامج">${A}</button>
      </div>
      <div class="pg-title">${backArrow()}<strong>البرامج التعليمية</strong></div>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable pg-table">
      <thead><tr>
        <th class="pt-check"><button class="pt-box" onclick="window.prgToggleAll(this)" aria-label="تحديد الكل">${CHK}</button></th>
        <th>الاسم</th><th>نوع البرنامج</th><th>مالك البرنامج</th><th>إجراءات</th>
      </tr></thead>
      <tbody id="prgBody">${rows.length ? rows.map(r => `<tr data-id="${r.id}">
        <td class="pt-check"><button class="pt-box" onclick="window.prgToggle(this,'${jsAttr(r.id)}')" aria-label="تحديد">${CHK}</button></td>
        <td class="pt-name">${esc(r.name || "—")}</td>
        <td>${esc(r.type || "برنامج قرآني")}</td>
        <td>${esc(prgOwnerShown(r.owner) || (DB.settings || {}).orgName || "النظام")}</td>
        <td class="pt-actions">${r.owner === "نظام إنجازي" ? '<span class="pg-dash">- -</span>'
          : `<button class="row-btn" onclick="window.prgForm('${jsAttr(r.id)}')" title="تعديل">${ic("edit", 14)}</button>`}</td>
      </tr>`).join("")
      : `<tr><td colspan="5" class="rep-empty">
          ${noDataIcon(50)}
          <span>لا توجد برامج — أضف برنامجاً من زر +</span></td></tr>`}
      </tbody></table></div></div>
  </div>`;
}


/* =========================================================================
   لوحة «البرامج والمستويات»
   ========================================================================= */
const LVL = { q: "", status: "" };

function lvlCount(pid) {
  const l = cur("levels") || [];
  const n = l.filter(x => String(x.programId) === String(pid)).length;
  if (n) return n;
  const pl = cur("plans").filter(x => String(x.programId) === String(pid));
  return new Set(pl.map(x => x.level).filter(Boolean)).size;
}
function lvlStudents(pid) {
  const pl = cur("plans").filter(x => String(x.programId) === String(pid));
  return new Set(pl.map(x => String(x.studentId))).size;
}
/* =========================================================================
   البرنامجان المثبَّتان من النظام
   -------------------------------------------------------------------------
   برنامجان لا يُنشئهما المدير ولا يحذفهما: «الخطة الافتراضية» وهي المسار
   الذي يمضي عليه من لم يُسنَد إلى برنامجٍ بعينه، و«برنامج سرد المحفوظ»
   وهو مراجعةُ ما حُفظ لا حفظُ جديد.

   ولا يُخزَّنان في Firestore: تعريفُهما هنا ثابت، ويُدمجان في القائمة عند
   القراءة. فلا سجلَّ يُحذف بالخطأ، ولا نسخةَ في كلّ مجمَّع، ولا يحتاجان
   قاعدةَ أمانٍ خاصّة — إذ لا يُكتبان أصلاً.

   ما يقبلانه من التعديل: تشغيلُهما وإيقافُهما لا غير. أما نطاقُهما
   واتجاهُهما فمن طبيعتهما: الافتراضيّةُ تصاعديّةٌ مفتوحة، والسردُ
   تنازليٌّ على المحفوظ.
   ========================================================================= */
const SYS_PROGRAMS = [
  {
    id: "sys_default",
    name: "الخطة الافتراضية",
    type: "برنامج قرآني",
    system: true,
    owner: "النظام",
    unit: "أوجه",
    direction: "تصاعدي",
    scopeKind: "open",
    defTransition: "approve",
    note: "المسار الافتراضي لمن لم يُسنَد إلى برنامج — حفظٌ متدرّج بلا نهاية مقرَّرة"
  },
  {
    id: "sys_sard",
    name: "برنامج سرد المحفوظ",
    type: "برنامج قرآني",
    system: true,
    owner: "النظام",
    unit: "أوجه",
    direction: "تنازلي",
    scopeKind: "open",
    defTransition: "auto",
    note: "مراجعةُ ما حُفظ سرداً — لا حفظَ جديد فيه"
  }
];

/* =========================================================================
   إعدادُ البرنامج المثبَّت — أركانُه الأربعة وحالةُ الالتزام
   -------------------------------------------------------------------------
   أربعةُ أركان: الحفظ والتثبيت والمراجعة والتلاوة. لكلٍّ اسمٌ يُغيَّر،
   وتشغيلٌ وإيقاف، وحقولٌ تخصّه، ولونُ خطئه في المصحف، ودرجةُ اجتيازه،
   وما يُفعل إن لم يجتزها.

   الاتجاهُ وسورةُ البداية للحفظ والمراجعة وحدهما، والتثبيتُ عددُ دروسٍ،
   والتلاوةُ كميّةٌ فحسب — فلا يُعرض على ركنٍ حقلٌ لا يعنيه.

   يُخزَّن في settings.sysPrgCfg لا في مجموعةٍ جديدة: البرنامجُ نفسُه ليس
   سجلاً في Firestore، فإعدادُه يتبعه. والكتابةُ في settings للمدير وحده
   بقاعدة الخادم، فالشاشةُ لا تُعرض لغيره.
   ========================================================================= */
const SYS_PILLARS = [
  { k: "hifz",    name: "الحفظ",    fields: ["dir", "start", "qty"], color: "#d64545" },
  /* «الأحمر حفظ، والتثبيت برتقالي، والمراجعة أزرق» — كانا #2c3f8f و #b7841c */
  { k: "tathbit", name: "التثبيت",  fields: ["lessons"],             color: "#e07b12" },
  { k: "review",  name: "المراجعة", fields: ["dir", "start", "qty"], color: "#2563c9" },
  { k: "tilawah", name: "التلاوة",  fields: ["qty"],                 color: "#17915a" }
];

/* =========================================================================
   خريطة أركان خطة التسميع الافتراضية
   -------------------------------------------------------------------------
   ثلاثةُ أصولٍ لا أربعةُ أركانٍ متساوية: الحفظُ أصلٌ تتفرّع منه ثلاثة،
   والمراجعةُ أصلٌ له نوعان، والتلاوةُ قائمةٌ بنفسها. والعلاقةُ بينها هي
   ما يجعل الخطةَ خطّةً لا قائمةَ واجبات.

   المفاتيحُ الأربعة القديمة (hifz · tathbit · review · tilawah) تبقى كما
   هي فلا تنكسر السجلاتُ ولا PILLAR_KIND، ويُضاف إليها الفروعُ الجديدة.
   ولكلِّ ركنٍ اسمٌ أساسيٌّ ثابتٌ يُعرض تحت الاسم المحرَّر.
   ========================================================================= */
/* «كمية مرنة» تبقى أوّلاً لأنها الافتراضُ المحفوظُ في الخطط القائمة،
   وأُضيف «أحزاب» و«أجزاء» إلى وحدات المقدار. */
const SYS_QTY_TYPES = ["كمية مرنة", "عدد أوجه", "أوجه", "أسطر", "أحزاب", "أجزاء"];
const SYS_DIRS_REV  = ["من الفاتحة", "من الناس", "تخصيص"];

const SYS_PLAN_MAP = [
  {
    g: "hifz", h: "الحفظ", icon: "book", tone: "g-hifz",
    d: "الركن الأساسي — يتفرّع منه ركنا التثبيت",
    main: { k: "hifz", base: "حفظ", fields: ["qtyType", "qty", "dir", "start"] },
    kidsLabel: "أركان متفرّعة من الحفظ",
    /* «في خانة الحفظ بياناتُ الحفظ فقط، والتلاوةُ للتلاوة فقط»: «تلاوة الدرس
       القادم» انتقلت إلى قسم التلاوة أدناه — بمفتاحها نفسه (tilawahNext)
       وحقولها، فلا يتغيّر المحفوظُ ولا المولّد. */
    kids: [
      { k: "tathbit",     base: "تثبيت",
        fields: ["lessons", "dir", "start"] },
      { k: "tathbitCum",  base: "تثبيت تراكمي",       off: true,
        fields: ["lessons", "dir", "start"] }
    ]
  },
  {
    g: "review", h: "المراجعة", icon: "refresh", tone: "g-rev",
    d: "ثلاثة أنواع للمراجعة — كلٌّ منها خطّة مستقلّة",
    main: { k: "review", base: "مراجعة", fields: ["qtyType", "qty", "dirRev", "start"] },
    kidsLabel: "",
    kids: [
      { k: "reviewExtra", base: "مراجعة إضافية",  off: true,
        fields: ["qtyType", "qty", "dirRev", "start"] },
      { k: "reviewCum",   base: "مراجعة تراكمية", off: true,
        fields: ["qtyType", "qty", "dirRev", "start"] }
    ]
  },
  {
    g: "tilawah", h: "التلاوة", icon: "mic", tone: "g-til",
    d: "التلاوة الجهرية للمقروء، وتلاوة الدرس القادم",
    main: { k: "tilawah", base: "تلاوة", fields: ["qtyType", "qtyNum", "dir", "start"] },
    kidsLabel: "",
    kids: [
      { k: "tilawahNext", base: "تلاوة الدرس القادم", off: true,
        fields: ["qtyType", "qty", "dir", "start"] }
    ]
  }
];

function sysAllPillars() {
  const out = [];
  SYS_PLAN_MAP.forEach(g => {
    out.push(Object.assign({ group: g.g }, g.main));
    g.kids.forEach(k => out.push(Object.assign({ group: g.g }, k)));
  });
  return out;
}

function sysPillarCfg(pid, k) {
  const def = sysAllPillars().find(x => x.k === k) || {};
  const saved = ((sysPrgCfg(pid).pillars || {})[k]) || {};
  return {
    on:      saved.on != null ? saved.on !== false : !def.off,
    name:    saved.name || def.base || k,
    base:    def.base || k,
    qtyType: saved.qtyType || SYS_QTY_TYPES[0],
    qty:     saved.qty || "",
    qtyNum:  Number(saved.qtyNum) || 0,
    dir:     saved.dir || SYS_DIRS[0],
    dirRev:  saved.dirRev || SYS_DIRS_REV[0],
    start:   saved.start != null ? String(saved.start) : "",
    lessons: Number(saved.lessons) || 0,
    color:   saved.color || "",
    pass:    Number(saved.pass) || 0,
    onFail:  saved.onFail || "repeat"
  };
}

const SYS_DIRS = ["من الفاتحة", "من الناس", "تخصيصي"];

/* ما يُفعل إن لم يجتز الركنَ درجتَه */
const SYS_ONFAIL = [
  { k: "repeat",  h: "يُعاد الركن في اليوم التالي" },
  { k: "hold",    h: "تتوقّف الخطة حتى يجتاز" },
  { k: "pass",    h: "يمضي ويُسجَّل عجزاً" }
];

/* حالةُ الالتزام: متى يُطالَب الطالب بما فاته */
const SYS_COMMIT = [
  { k: "present",      h: "التزام حال الحضور" },
  { k: "presentAbsent",h: "التزام حال الحضور والغياب" },
  { k: "withExcuse",   h: "التزام حال الحضور والغياب والاستئذان" },
  { k: "short",        h: "التزام حال تسميع أقل من المطلوب" },
  { k: "none",         h: "عدم المطالبة بعجز" }
];

/* =========================================================================
   خطةٌ مثبَّتةٌ وخطةُ مسجد
   -------------------------------------------------------------------------
   ما يضبطه مديرُ النظام يُحفظ في settings فيسري على الجميع — وهو المثبَّت.
   ومديرُ المسجد يضبط لمسجده وحده، فيُحفظ في سجلّ المسجد لا في الإعدادات:
   قاعدةُ الخادم لا تُجيز له كتابةَ settings أصلاً، وسجلُّ المسجد يقع في
   نطاقه فيمرّ. فخطتُه تعلو المثبَّتةَ في مسجده ولا تمسّ غيره.
   ========================================================================= */
/* مسجدُ المستخدم من userScopeOf لا من u.mosqueId وحدَه: النطاقُ يُسنَد
   من صفحة المستخدمين في scopeIds، والحقلُ المفرد أثرُ سجلاتٍ قديمة. فمن
   أُسنِد بـ scopeIds كان يُقرأ بلا مسجدٍ فيختفي عنه الزرّ بلا سبب ظاهر. */
function planScopeMosque() {
  const u = (STATE && STATE.user) || {};
  if (isTopAdmin(u)) return null;              /* المديرُ يرى المثبَّتة */

  let id = String(u.mosqueId || "");
  {
    const sc = userScopeOf();
    if (sc && !sc.deny) {
      id = String(sc.mosqueId || (Array.isArray(sc.mosqueIds) ? sc.mosqueIds[0] : "") || id || "");
    }
  }
  if (!id) return null;

  /* السجلُّ نفسُه لا نسخةٌ منه: الحفظ يكتب المستندَ كاملاً، فلو كُتب
     كائنٌ ناقصٌ ضاعت بقيّةُ حقول المسجد. */
  return dbArr("mosques")
    .find(m => m && String(m.id) === id) || null;
}

/* =========================================================================
   طبقةُ المسجد تتبع الطالبَ لا الحساب
   -------------------------------------------------------------------------
   كانت sysPrgCfg تقرأ طبقةَ المسجد من planScopeMosque — أي من حساب من
   فتح الشاشة. فمديرُ النظام لا مسجدَ له فيُولِّد واجباتِ طالبِ المسجد من
   الخطة المثبَّتة، ومديرُ المسجد والمعلّم يولّدانها من خطة المسجد: الطالبُ
   نفسُه يأخذ واجباً مختلفاً بحسب من فتح النظام. فحين يُولَّد واجبُ طالبٍ
   يُضبط PLAN_MQ_CTX على مسجده، فتُقرأ الطبقةُ نفسُها عند الجميع. وما عدا
   ذلك (شاشةُ الضبط وحفظُها) يبقى على planScopeMosque كما كان. */
let PLAN_MQ_CTX = "";
function planCfgMosque() {
  if (PLAN_MQ_CTX) {
    return dbArr("mosques")
      .find(m => m && String(m.id) === String(PLAN_MQ_CTX)) || null;
  }
  const am = planAdminMq();
  if (am) return am;
  return planScopeMosque();
}

/* =========================================================================
   «خطة لكل مسجد» — مديرُ النظام يختار المسجد
   -------------------------------------------------------------------------
   مديرُ النظام كان يرى الخطةَ العامّة وحدها، ومديرُ المسجد والمعلّم يريان
   خطةَ المسجد — فتختلف آياتُ الابتداء بين الثلاثة. فصار في رأس لوحات
   «خطة التسميع الافتراضية» قائمةٌ لمدير النظام: «الخطة العامة» أو مسجدٌ
   بعينه، فيرى ويحفظ خطةَ ذلك المسجد نفسَها التي يراها مديرُه ومعلّموه.
   الاختيارُ هنا وحده لا في planScopeMosque، لأنّ تلك تحكم إعداداتِ المنشأة
   الأخرى أيضاً (setFacRec · cfgOwnMosque). */
let PLAN_ADMIN_MQ = "";
function planAdminMq() {
  if (!PLAN_ADMIN_MQ || !isTopAdmin()) return null;
  return dbArr("mosques")
    .find(m => m && String(m.id) === String(PLAN_ADMIN_MQ)) || null;
}
/* مسجدُ الحفظ: مديرُ النظام ما اختاره، ومديرُ المسجد مسجدُه، ولا شيء = العامّة */
function planSaveMosque() {
  return isTopAdmin() ? planAdminMq() : planScopeMosque();
}
/* نصُّ شارة اللوحة */
function planScopeChip() {
  const am = planAdminMq();
  if (am) return "خطة مسجد " + esc(am.name || "");
  return isTopAdmin()
    ? "مثبتة — تسري على الجميع"
    : "غير مثبتة — خاصة بـ " + esc((planScopeMosque() || {}).name || "مسجدك");
}
/* قائمةُ اختيار المسجد — لمدير النظام وحده. reopen: اسمُ دالّة اللوحة */
function planMqPicker(reopen, pid) {
  if (!isTopAdmin()) return "";
  const ms = dbArr("mosques").filter(m => m && m.id);
  if (!ms.length) return "";
  return `<div class="sp-field" style="margin-top:8px;max-width:340px">
      <label for="plMqPick">الخطة المعروضة</label>
      <select id="plMqPick" class="sp-sel"
        onchange="window.planPickMq(this.value,'${jsAttr(reopen)}','${jsAttr(pid || "")}')">
        <option value=""${PLAN_ADMIN_MQ ? "" : " selected"}>الخطة العامة — كل المساجد</option>
        ${ms.map(m => `<option value="${esc(String(m.id))}"${String(m.id) === String(PLAN_ADMIN_MQ) ? " selected" : ""}>${
          esc(m.name || "—")}${(m.planCfg && Object.keys(m.planCfg).length) ? " · لها خطة خاصة" : ""}</option>`).join("")}
      </select>
    </div>`;
}
window.planPickMq = function (id, reopen, pid) {
  if (!isTopAdmin()) return;
  PLAN_ADMIN_MQ = String(id || "");
  const f = window[reopen];
  if (typeof f === "function") { if (pid) f(pid); else f(); }
};
/* يُقرأ ركنُ الخطة لطالبٍ بعينه: طبقةُ مسجده عند الجميع */
function planForStudent(studentId, fn) {
  if (!studentId) return fn();          /* بلا طالب: يبقى السياقُ القائم */
  const prev = PLAN_MQ_CTX;
  PLAN_MQ_CTX = planStudentMosqueId(studentId) || "-";
  try { return fn(); } finally { PLAN_MQ_CTX = prev; }
}
/* مسجدُ الطالب: من سجلّه، وإلّا من مسجد حلقته */
function planStudentMosqueId(studentId) {
  const st = dbArr("students")
    .find(x => x && String(x.id) === String(studentId));
  if (!st) return "";
  if (st.mosqueId) return String(st.mosqueId);
  const c = dbArr("circles")
    .find(x => x && String(x.id) === String(st.circleId || ""));
  return c && c.mosqueId ? String(c.mosqueId) : "";
}

/* =========================================================================
   إعداداتُ كلّ مسجدٍ مستقلّة
   -------------------------------------------------------------------------
   المواصفات: «جدول الإعدادات وجدول دليل الإجراءات يجب أن يكونا مرتبطين
   برقم المسجد، بحيث يحتفظ كلّ مسجدٍ بإعداداته وقواعد ترحيله وسلسلة عقوباته
   وتنبيهاته بشكلٍ منفصل تماماً».

   وكانت الإعداداتُ كتلةً واحدةً للنظام كلّه، ولا يكتبها إلا المدير (قاعدة
   settings). فمديرُ المسجد يعدّل في شاشة الإعدادات فيُردّ حفظُه على الخادم
   بصمت، ولو نجح لغيّر إعداداتِ المساجد كلّها.

   الحلُّ طبقةٌ فوق العامّ لا نسخةٌ موازية — كما خطةُ المسجد (planCfg):
     • mosques/<id>.cfg يحمل ما خصّصه المسجد من مفاتيح MOSQUE_CFG_KEYS.
     • جلسةُ من ينتمي لمسجدٍ واحد تُدمَج فيها الطبقة عند التحميل، فتقرأ كلُّ
       الشاشات القيمَ الفعّالة لمسجده بلا تعديلها.
     • حفظُ مدير المسجد للإعدادات يُحوَّل في persistSet إلى سجلّ مسجده.
     • الإدارةُ العليا تعدّل العامَّ، وتقرأ طبقةَ كلّ مسجدٍ حين تحكم على
       طلابه (التنبيهات والتعويض وجهة التحضير).
   ========================================================================= */
const MOSQUE_CFG_KEYS = [
  /* التنبيهات والإجراءات */
  "alNoRecite", "alPartial", "alMonthMiss", "alAbsRun", "alAbsSpread", "alSpreadDays",
  "alTimerHours", "procedures",
  /* التحضير */
  "attWho", "attEditMin", "attLabels", "attCustom", "offDutyMode", "partialExemptPct", "autoApprove",
  /* الحفظ والتقييم والخصم */
  "studentApp",
  "musMarks", "recPass", "hwTypes", "hwRedoBelow", "hwOnAbsence", "hwOnExcuse", "hwOnPartial",
  /* المقرأة وكبار السن */
  "maqraahOn", "maqraahUrl", "elderlyAge", "elderlyEase",
  /* الرسائل والمواقيت */
  "msgEvents", "msgCostCap", "prayerOn", "prayerCity", "prayerCountry", "prayerMethod",
  /* تطبيقُ المعلّم والافتراضيُّ العامّ لصلاحيات المعلّمين — «جميع الصلاحيات الخاصة بالمسجد
     تكون عند مدير المسجد»: كانت لمدير النظام وحده، وحفظُ مدير المسجد يُعاد إلى العامّ بصمت */
  "teacherWelcome", "ratingItems", "evalItems", "reportItems", "teacherPerms"
];

let CFG_BASE = null;        /* الإعدادات العامة كما في السحابة — بلا طبقة */
let CFG_MOSQUE = "";        /* المسجد الذي دُمجت طبقته في هذه الجلسة */
/* (٧٣٥) مفاتيحُ طبقة المسجد من خارج MOSQUE_CFG_KEYS — «مديرُ المسجد له كلُّ الصلاحيات في مسجده»:
   ما يعدّله من الإعدادات يُكتب في طبقة مسجده كائناً ما كان، فتُدمج كلُّ مفاتيح m.cfg */
let CFG_EXTRA = [];
const cfgKeysOf = m => MOSQUE_CFG_KEYS.concat(Object.keys((m && m.cfg) || {})
  .filter(k => MOSQUE_CFG_KEYS.indexOf(k) < 0 && k !== "id" && k !== "_o"));

const cfgClone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

/* مسجدُ الجلسة: لمن ينتمي لمسجدٍ واحد — لا للإدارة العليا ولا لمدير المجمّع */
function cfgOwnMosque() {
  const r = meUser().role || "";
  if (["mosqueManager", "supervisor", "teacher", "student", "parent"].indexOf(r) < 0) return null;
  return planScopeMosque();
}

/* يُنادى بعد تحميل الإعدادات: يحفظ العامّ ويدمج طبقة المسجد */
function cfgApplyOverlay(fresh) {
  if (!DB.settings) DB.settings = {};
  /* fresh: الإعداداتُ جاءت للتوّ من السحابة فهي العامّ الخالص */
  if (fresh || CFG_BASE === null) CFG_BASE = cfgClone(DB.settings) || {};
  /* الرجوعُ إلى العامّ ثمّ دمجُ الطبقة — فلا تتراكم طبقتان */
  MOSQUE_CFG_KEYS.concat(CFG_EXTRA).forEach(k => {
    if (CFG_BASE[k] === undefined) delete DB.settings[k];
    else DB.settings[k] = cfgClone(CFG_BASE[k]);
  });
  CFG_MOSQUE = "";
  CFG_EXTRA = [];
  const m = cfgOwnMosque();
  if (!m || !m.cfg) return;
  const _keys = cfgKeysOf(m);
  CFG_EXTRA = _keys.filter(k => MOSQUE_CFG_KEYS.indexOf(k) < 0);
  _keys.forEach(k => { if (m.cfg[k] !== undefined) DB.settings[k] = cfgClone(m.cfg[k]); });
  CFG_MOSQUE = String(m.id);
}

/* الإعدادُ الفعّال لمسجدٍ بعينه — للإدارة حين تحكم على طلاب مسجد */
const CFG_FOR_CACHE = {};
function cfgFor(mid) {
  const base = DB.settings || {};
  if (!mid || String(mid) === CFG_MOSQUE || !isTopAdmin()) return base;
  const m = (DB.mosques || []).find(x => x && String(x.id) === String(mid));
  if (!m || !m.cfg) return base;
  const c = CFG_FOR_CACHE[String(mid)];
  if (c && c.cfg === m.cfg && c.base === base) return c.out;
  const out = Object.assign({}, base);
  cfgKeysOf(m).forEach(k => { if (m.cfg[k] !== undefined) out[k] = m.cfg[k]; });
  CFG_FOR_CACHE[String(mid)] = { cfg: m.cfg, base, out };
  return out;
}

/* حفظ الإعدادات: المديرُ يكتب العامّ، ومديرُ المسجد يكتب طبقة مسجده.
   يُرجِع وعداً إن حُوِّل، وإلا null فيمضي persistSet كما كان. */
function cfgRouteSave(obj) {
  /* مستندُ مكتبة الشارات يمرّ كما هو: قائمةٌ واحدةٌ للنظام كلِّه يضبطها
     مديرُ المسجد والمجمّع والمشرف، لا طبقةً لكلّ مسجد. وقاعدةُ الخادم
     تفتح هذا المستندَ وحدَه لهم، فلا يبلغون به سائرَ الإعدادات. */
  if (obj && String(obj.id) === "badges") return null;

  if (isTopAdmin()) {
    const b = cfgClone(obj) || {}; delete b.id; delete b._o;
    CFG_BASE = b;
    return null;
  }
  const r = meUser().role || "";
  if (r !== "mosqueManager" && r !== "supervisor") return null;
  const m = planScopeMosque();
  if (!m) { showToast("لا مسجد مرتبط بحسابك — يُسنَد من الإعدادات ← المستخدمون", "warn"); return Promise.resolve(false); }

  const base = CFG_BASE || {};
  const cfg = Object.assign({}, m.cfg || {});
  /* الفارغُ ({} أو [] أو "") كغير المحدَّد — لا طبقةَ لما لا قيمةَ له */
  const nrm = x => (x === undefined || x === null || x === "" ||
    (typeof x === "object" && !Object.keys(x).length)) ? "" : JSON.stringify(x);
  MOSQUE_CFG_KEYS.forEach(k => {
    /* مستندٌ جزئيّ (تطبيقُ المعلّم · الصلاحيات …) لا يمسّ ما ليس فيه من طبقة المسجد —
       كان المفتاحُ الغائب يُكتب فارغاً فيمحو ما خصّصه المسجد لغيره */
    if (!Object.prototype.hasOwnProperty.call(obj, k)) return;
    const v = obj[k];
    if (nrm(v) === nrm(base[k])) delete cfg[k];      /* كالعامّ: لا طبقة */
    else cfg[k] = cfgClone(v);
  });
  /* (٧٣٥) «مديرُ المسجد له كلُّ الصلاحيات دون الرجوع إلى مدير النظام»: كان ما ليس من
     MOSQUE_CFG_KEYS يُعاد إلى العامّ مع رسالة «بعض ما عدّلته إعداداتٌ عامّة للنظام — تعديلها
     للإدارة العليا» (درجةُ الالتزام · آليةُ الخصم …). فصار يُكتب في طبقة مسجده ويسري عليه وحدَه.
     وخطةُ البرنامج المثبَّت (sysPrgCfg) طبقتُها planCfg — حيث تقرؤها sysPrgCfg() لطلاب المسجد. */
  const prevPlan = m.planCfg;
  Object.keys(obj).forEach(k => {
    if (k === "id" || k === "_o" || MOSQUE_CFG_KEYS.indexOf(k) > -1) return;
    if (JSON.stringify(obj[k]) === JSON.stringify(base[k])) { delete cfg[k]; return; }
    if (k === "sysPrgCfg") {
      const nv = obj[k] || {}, bv = base[k] || {};
      Object.keys(nv).forEach(pid => {
        const a = nv[pid] || {}, b = bv[pid] || {};
        /* ما تغيّر وحدَه — فلا تُنسخ الخطةُ المثبَّتة كلُّها إلى المسجد فتحجب ما يُعدَّل فيها لاحقاً */
        const d = {};
        Object.keys(a).forEach(f => { if (JSON.stringify(a[f]) !== JSON.stringify(b[f])) d[f] = cfgClone(a[f]); });
        if (!Object.keys(d).length) return;
        m.planCfg = Object.assign({}, m.planCfg || {});
        m.planCfg[pid] = Object.assign({}, m.planCfg[pid] || {}, d);
      });
      if (base[k] === undefined) delete DB.settings[k]; else DB.settings[k] = cfgClone(base[k]);
      return;
    }
    cfg[k] = cfgClone(obj[k]);
  });

  const prev = m.cfg;
  m.cfg = cfg;
  return Promise.resolve(persistSet("mosques", m)).then(ok => {
    if (ok === false) { m.cfg = prev; if (prevPlan === undefined) delete m.planCfg; else m.planCfg = prevPlan; }
    cfgApplyOverlay();
    return ok;
  });
}

/* من يعدّل الإعدادات: الإدارةُ العليا للعامّ، ومديرُ المسجد لطبقة مسجده */
function cfgCanEdit() {
  if (isTopAdmin()) return true;
  const r = meUser().role || "";
  return (r === "mosqueManager" || r === "supervisor") &&
         !!(planScopeMosque());
}

/* إعادة إعدادات المسجد إلى العامّ */
window.cfgMosqueReset = function () {
  const m = planScopeMosque();
  if (!m) return;
  openModal("إعادة إعدادات المسجد", m.name || "",
    noteCard("تُحذف تخصيصات هذا المسجد، ويعود إلى الإعدادات العامة للنظام."),
    `<button class="btn btn-danger" onclick="window.cfgMosqueResetDo()">إعادة</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.cfgMosqueResetDo = function () {
  const m = planScopeMosque();
  if (!m) return;
  const prev = m.cfg;
  delete m.cfg;
  Promise.resolve(persistSet("mosques", m)).then(ok => {
    if (ok === false) m.cfg = prev;
    cfgApplyOverlay();
    closeModal();
    showToast(ok === false ? "تعذّر الحفظ" : "عاد المسجد إلى الإعدادات العامة", ok === false ? "warn" : "success");
    mount();
  });
};

/* شريطٌ أعلى الإعدادات لمدير المسجد: ما يعدّله خاصٌّ بمسجده */
function cfgMosqueBanner() {
  /* أُزيلت اللافتةُ بطلبٍ صريح: كانت تشغل صدرَ الإعدادات بلا فائدة.
     الدالّةُ باقيةٌ ومنادياتُها كما هي، وتُعيد فراغاً. */
  return "";
}

function cfgMosqueBannerOld() {
  const r = meUser().role || "";
  if (r !== "mosqueManager" && r !== "supervisor") return "";
  const m = planScopeMosque();
  if (!m) return noteCard("حسابك غير مرتبط بمسجد — لا تُحفظ الإعدادات حتى يُسنَد.");
  const n = Object.keys(m.cfg || {}).length;
  return `<div class="trm-viewbar" style="background:var(--brand-soft);border-color:#cfe5e4;color:var(--brand-dark)">
    ${ic("mosque", 16)}
    <span>تعدّل إعدادات <strong>${esc(m.name || "مسجدك")}</strong> — تعلو الإعدادات العامة ولا تمسّ المساجد الأخرى${
      n ? " · " + toArabicDigits(n) + " إعداداً مخصّصاً" : ""}.</span>
    ${/* زرُّ «إعادة للعام» أُزيل بطلبٍ صريح: كان يُعيد إعدادات المسجد إلى
         العامّة بنقرةٍ واحدة، والنقرةُ الخاطئةُ تُذهب ضبطَ البرامج. ودالّةُ
         window.cfgMosqueReset باقيةٌ ولم تُحذف. */ ""}
  </div>`;
}

/* الزرُّ يظهر لمدير المسجد ولو لم يُسنَد إليه مسجدٌ بعد: اللوحةُ تخبره
   بالسبب حين يضغط. وإخفاؤه صامتاً يجعل الخللَ بلا أثرٍ يُتتبَّع. */
function canPlanSetup() {
  const r = meUser().role || "";
  return isTopAdmin() || r === "mosqueManager";
}

function sysPrgCfg(pid) {
  const all = (DB.settings || {}).sysPrgCfg || {};
  const saved = all[String(pid)] || {};
  const out = {
    commit: saved.commit || "presentAbsent",
    /* خاصّان بالسرد: طريقةُ الانتقال عند الانتهاء والبرنامجُ التالي */
    onEnd: saved.onEnd || "manual",
    nextProgram: saved.nextProgram || "",
    pillars: {}
  };
  /* ركنُ السرد لا يقع في SYS_PILLARS — يُقرأ كما حُفظ */
  if ((saved.pillars || {}).sard) out.pillars.sard = saved.pillars.sard;

  /* كان التطبيعُ يمرّ على SYS_PILLARS الأربعة ويبني كائناً بتسعة حقول،
     فيسقط كلُّ ما عداها: الأركانُ المتفرّعة (تثبيت تراكمي · مراجعة إضافية
     · مراجعة تراكمية · تلاوة الدرس القادم) تسقط بأكملها فتعود موقوفةً بعد
     الحفظ، ويسقط qtyType و qtyNum و dirRev فيعود نوعُ الكمية واتّجاهُ
     المراجعة إلى الافتراضيّ. يُبنى الآن على sysAllPillars، وتُدمج القيمُ
     المحفوظة فوق الافتراضيّة فلا يسقط حقلٌ كائناً ما كان. */
  sysAllPillars().forEach(def => {
    const base = SYS_PILLARS.find(x => x.k === def.k) || {};
    const v = (saved.pillars || {})[def.k] || {};
    out.pillars[def.k] = Object.assign({
      on:      !def.off,
      name:    def.base || base.name || def.k,
      qtyType: SYS_QTY_TYPES[0],
      qty:     "",
      qtyNum:  0,
      dir:     SYS_DIRS[0],
      dirRev:  SYS_DIRS_REV[0],
      start:   "",
      lessons: 0,
      color:   base.color || "",
      pass:    0,
      onFail:  "repeat"
    }, v);
  });

  /* طبقةُ المسجد: ما ضبطه مديرُ المسجد يعلو المثبَّت لمن ينتمي إليه.
     وحين يُولَّد واجبُ طالبٍ تُقرأ طبقةُ مسجدِ الطالب لا مسجدِ من فتح
     الشاشة — انظر planCfgMosque */
  const mq = planCfgMosque();
  const ov = mq ? ((mq.planCfg || {})[String(pid)] || null) : null;
  if (ov) {
    if (ov.commit) out.commit = ov.commit;
    if (ov.onEnd) out.onEnd = ov.onEnd;
    if (ov.nextProgram != null) out.nextProgram = ov.nextProgram;
    Object.keys(ov.pillars || {}).forEach(k => {
      out.pillars[k] = Object.assign({}, out.pillars[k] || {}, ov.pillars[k] || {});
    });
    out.scoped = true;                 /* غيرُ مثبَّتة: خاصّةٌ بهذا المسجد */
  }
  return out;
}

/* الموجودُ يُدمج ولا يُستبدل: ما لا تعرضه هذه الشاشة (اللون ودرجة الاجتياز
   وما يُفعل عند الإخفاق) يبقى كما ضُبط في موضعه. */
window.plSave = function (pid) {
  if (!canPlanSetup()) { showToast("الضبط من صلاحية مدير النظام أو مدير المسجد", "warn"); return; }
  const g = id => { const el = document.getElementById(id); return el ? el.value : null; };
  const chk = id => { const el = document.getElementById(id); return el ? !!el.checked : null; };

  const prev = sysPrgCfg(pid);
  const out = { commit: g("plCommit") || prev.commit, pillars: {} };

  sysAllPillars().forEach(def => {
    const rec = Object.assign({}, (prev.pillars || {})[def.k] || {});
    const on = chk("pl_on_" + def.k);
    if (on != null) rec.on = on;
    const nm = g("pl_nm_" + def.k);
    if (nm != null) rec.name = String(nm).trim() || def.base;
    const qt = g("pl_qt_" + def.k); if (qt != null) rec.qtyType = qt;
    const q  = g("pl_q_" + def.k);  if (q  != null) rec.qty = q;
    const n  = g("pl_n_" + def.k);  if (n  != null) rec.qtyNum = Number(n) || 0;
    const l  = g("pl_l_" + def.k);  if (l  != null) rec.lessons = Number(l) || 0;
    const d  = g("pl_d_" + def.k);  if (d  != null) rec.dir = d;
    const dr = g("pl_dr_" + def.k); if (dr != null) rec.dirRev = dr;
    const st = g("pl_s_" + def.k);  if (st != null) rec.start = st;
    out.pillars[def.k] = rec;
  });

  /* مديرُ المسجد: سجلُّ مسجده. والنتيجةُ تُنتظر قبل إعلان الحفظ — قاعدةُ
     الخادم قد تردّ الكتابة، فلا يُقال «حُفظت» وهي لم تُحفظ. */
  if (!isTopAdmin() || planAdminMq()) {
    const m = planSaveMosque();
    if (!m) { showToast("لا مسجد مرتبط بحسابك", "warn"); return; }
    m.planCfg = Object.assign({}, m.planCfg || {});
    m.planCfg[String(pid)] = out;
    Promise.resolve(persistSet("mosques", m)).then(function (ok) {
      closePanel();
      /* (٧٤١) الخطةُ الافتراضية تسري على طلابها كما في «الخيارات» */
      const _sp = ok !== false && String(pid) === "sys_default" ? sysDefaultQtySpread(prev, out, true) : Promise.resolve(0);
      _sp.then(n => {
        showToast(ok === false ? "تعذّر حفظ خطة المسجد" : "حُفظت خطة المسجد — غير مثبتة" +
                  (n ? " · وطُبّقت على " + toArabicDigits(n) + " طالباً" : ""), ok === false ? "warn" : "success");
        mount();
        /* فُتحت من بطاقة طالب: تعود إليها */
        if (PL_RETURN) window.plBackStu();
      });
    });
    return;
  }

  /* (٥٣٢) خطةُ النظام: «حُفظت» بعد قبول الخادم — وإن رُفض تعود كما كانت وتبقى اللوحة */
  const _snap = JSON.stringify(DB.settings || {});
  if (!DB.settings) DB.settings = {};
  if (!DB.settings.sysPrgCfg) DB.settings.sysPrgCfg = {};
  DB.settings.sysPrgCfg[String(pid)] = out;
  DB.settings.id = DB.settings.id || "app";
  return Promise.resolve(persistSet("settings", DB.settings)).then(ok => {
    if (ok === false) { cfgUndo(_snap); mount(); return false; }
    closePanel();
    const _sp = String(pid) === "sys_default" ? sysDefaultQtySpread(prev, out, true) : Promise.resolve(0);
    return _sp.then(n => {
      showToast("حُفظت خطة التسميع المثبتة" + (n ? " · وطُبّقت على " + toArabicDigits(n) + " طالباً" : ""), "success");
      mount();
      if (PL_RETURN) window.plBackStu();
      return true;
    });
  });
};


/* =========================================================================
   برنامج سرد المحفوظ
   -------------------------------------------------------------------------
   برنامجٌ لمن يسرد محفوظه: لا نهايةَ مقرَّرة له. يُدخل المعلّم في أوّل يوم
   سورةَ البداية وسورةَ النهاية، ثم تصير بدايةُ كلِّ يومٍ آخرَ موضعٍ بلغه
   الطالبُ أمس — يقرؤه النظامُ من سجلّ التسميع ولا يسأل عنه.

   ولا مجموعةَ جديدة: الجلساتُ تُسجَّل في recitations كما تُسجَّل كلُّ
   تسميع، فتظهر في التقارير مع غيرها، وتتعدّد في اليوم الواحد بطبعها —
   فكلُّ سجلٍّ جلسةٌ قائمةٌ بنفسها.
   ========================================================================= */
/* =========================================================================
   أركانُ الخطة المضبوطة تُطبَّق فعلاً
   -------------------------------------------------------------------------
   كان الإعدادُ يُحفظ ويُعرض ولا يُقرأ: يُطفئ المشرفُ ركناً فيبقى يُعرض على
   المعلّم، ويسمّيه باسمٍ فيبقى القديمُ في شاشة التسميع.

   هنا يُقرأ من settings.sysPrgCfg ويُطبَّق في موضعين: قائمةِ أنواع الواجب
   عند المعلّم، وحارسِ الإسناد. والمفتاحُ الداخليُّ لا يتغيّر باسمٍ جديد —
   المعروضُ اسمٌ والمخزَّنُ مفتاح، فلا تنكسر السجلاتُ القديمة ولا المنطق.
   ========================================================================= */
const PILLAR_KIND = {          /* المفتاح ← اسمُ الواجب في مجموعة الأنواع */
  hifz:    "حفظ جديد",
  tathbit: "تثبيت",
  review:  "مراجعة",
  tilawah: "تلاوة"
};

/* الأركانُ المفعَّلة في الخطة الافتراضية، بأسمائها المعروضة */
function planPillars() {
  const c = sysPrgCfg("sys_default");
  return SYS_PILLARS
    .filter(x => (c.pillars[x.k] || {}).on !== false)
    .map(x => ({
      k: x.k,
      kind: PILLAR_KIND[x.k] || x.name,
      name: (c.pillars[x.k] || {}).name || x.name,
      cfg:  c.pillars[x.k] || {}
    }));
}

/* هل هذا النوعُ مفعَّلٌ في الإعداد؟ ما لا يقع في الأركان الأربعة يمرّ */
function pillarOn(kind) {
  const k = Object.keys(PILLAR_KIND).find(x => PILLAR_KIND[x] === String(kind));
  if (!k) return true;
  return ((sysPrgCfg("sys_default").pillars[k]) || {}).on !== false;
}

/* الاسمُ المعروض لنوعٍ ما — يتبع ما سمّاه المشرف */
function pillarLabel(kind) {
  const k = Object.keys(PILLAR_KIND).find(x => PILLAR_KIND[x] === String(kind));
  if (!k) return String(kind);
  const c = (sysPrgCfg("sys_default").pillars[k]) || {};
  return c.name || String(kind);
}
window.pillarLabel = pillarLabel;

/* إعدادُ ركنٍ من نوعه: حدُّ الاجتياز وما يُفعل إن لم يُجتز */
function pillarRule(kind) {
  const k = Object.keys(PILLAR_KIND).find(x => PILLAR_KIND[x] === String(kind));
  if (!k) return null;
  const c = (sysPrgCfg("sys_default").pillars[k]) || {};
  /* colorOn مطفأ («مفعّل» في ألوان الأخطاء): لا لونَ للواجب، فيبقى لونُ نوع الخطأ */
  return { pass: Number(c.pass) || 0, onFail: c.onFail || "repeat",
           color: c.colorOn === false ? "" : (c.color || "") };
}

const SARD_ID = "sys_sard";
const SARD_KIND = "السرد";
function SARD_ID_KIND() { return SARD_KIND; }

/* آخرُ موضعٍ بلغه الطالبُ سرداً: نهايةُ آخر جلسةٍ سُجّلت له.
   beforeDate (اختياريّ): ما سُجّل قبل ذلك اليوم وحدَه — فلا تتحرّك بدايةُ
   واجب اليوم بعد تسميعه (٤٦٧). */
function sardLast(studentId, beforeDate) {
  const rows = dbArr("recitations")
    .filter(r => r && String(r.studentId) === String(studentId) &&
                 String(r.kind || "") === SARD_KIND && Number(r.toS) > 0 &&
                 (!beforeDate || String(r.date || "") < String(beforeDate)))
    .sort((a, b) => String(a.date + "|" + (a.ts || 0)).localeCompare(String(b.date + "|" + (b.ts || 0))));
  if (!rows.length) return null;
  const last = rows[rows.length - 1];
  return { s: Number(last.toS) || 0, a: Number(last.toA) || 0, date: last.date,
           ts: Number(last.ts) || Number(last.closedAt) || 0 };
}

/* =========================================================================
   بدايةُ السرد يحدّدها البرنامج بعد أوّل يوم (٤٦٧)
   -------------------------------------------------------------------------
   «في سرد المحفوظ المعلّمُ يحدّد أوّلَ يومٍ البدايةَ والنهاية، وبعدها
   البرنامجُ يحدّد البداية، وكلَّ يومٍ يحدّد (المعلّمُ) النهاية». فالبدايةُ
   الآيةُ التي بعد نهاية آخر جلسة، على اتجاه السرد. وكانت تُعيد نهايةَ آخر
   جلسةٍ نفسَها فتتكرّر آيتُها. وفي أوّل يومٍ لا بداية — يُدخلها المعلّم.
   ========================================================================= */
function sardDirOfPlan(plan) {
  if (plan && plan.sardDir) {
    if (plan.sardDir === "forward") return "forward";
    if (plan.sardDir === "backward") return "backward";
    return (dirOf(plan.sardDir) === "forward") ? "forward" : "backward";
  }
  return plan && dirOf(plan.direction) === "forward" ? "forward" : "backward";
}
function sardStart(studentId, dir, beforeDate) {
  const l = sardLast(studentId, beforeDate);
  const _st = (cur("students") || []).find(x => String(x.id) === String(studentId));
  const _pl = _st && typeof planOfStudent === "function" ? planOfStudent(_st) : null;
  /* (٦٤٥) «أرجعه إلى سورة»: بدايةٌ كتبها المديرُ في بطاقة الطالب بعد آخر جلسة سرد تعلو المتابعة
     من حيث وقف — الأحدثُ هو القول، كموضع الحفظ (hifzPosTs). وما سُرد بعدها يمضي منه كالمعتاد */
  if (_pl && Number(_pl.sardPosTs) > 0 && Number(_pl.sardFromS) > 0) {
    const _lt = l ? (Number(l.ts) || Date.parse(String(l.date || "") + "T23:59:59") || 0) : 0;
    if (!l || !l.s || Number(_pl.sardPosTs) > _lt) {
      return { s: Number(_pl.sardFromS), a: Math.max(1, Number(_pl.sardFromA) || 1), byAdmin: true };
    }
  }
  if (!l || !l.s) return null;
  let d = dir;
  if (!d) d = sardDirOfPlan(_pl);
  const nx = stepFrom(l.s, l.a, d);
  /* فهرسُ السور لم يصل: لا تُخمَّن آيةٌ قد لا توجد — تُملأ حين يصل */
  if (nx && nx.needEnd && !(typeof QSURAHS !== "undefined" && QSURAHS)) {
    /* يُطلب الفهرس، وهو يُعيد الرسمَ حين يصل فتظهر البداية */
    try { reciteLoadSurahs(); } catch (e) { console.warn("فهرس السور:", e); }
    return null;
  }
  const n =reciteNorm(nx, d);
  return n && n.s ? { s: Number(n.s), a: Math.max(1, Number(n.a) || 1) } : null;
}

/* طلابُ البرنامج: من أُسنِد إليهم سرد المحفوظ */
function sardStudents() {
  const byPlan = (cur("plans") || [])
    .filter(pl => pl && (String(pl.programId) === SARD_ID || String(pl.program) === "برنامج سرد المحفوظ"))
    .map(pl => String(pl.studentId));
  return (cur("students") || []).filter(st =>
    byPlan.indexOf(String(st.id)) > -1 || String(st.program) === "برنامج سرد المحفوظ");
}

/* إنهاءُ البرنامج لطالب — يتبع ما ضُبط في إعداد البرنامج */
window.sardFinish = function (studentId) {
  const st = (cur("students") || []).find(x => String(x.id) === String(studentId));
  if (!st) return;
  const cfg = sysPrgCfg(SARD_ID);
  const last = sardLast(studentId);
  const nm = i => (typeof QSURAHS !== "undefined" && QSURAHS
    ? (QSURAHS.find(x => x.i === Number(i)) || {}).n || "—" : "—");

  openModal("إنهاء برنامج السرد", esc(st.name || ""),
    noteCard(`آخرُ موضعٍ سُجّل: <strong>${last && last.s ? esc(nm(last.s)) : "لم يُسجَّل بعد"}</strong>${
      last && last.a ? " — آية " + toArabicDigits(last.a) : ""}.<br>
      الانتقالُ المضبوط: <strong>${cfg.onEnd === "auto"
        ? "تلقائيٌّ إلى " + esc(cfg.nextProgram || "— لم يُحدَّد —")
        : "يدويٌّ بطلب اختبار"}</strong>.`),
    `<button class="btn btn-primary" onclick="window.sardFinishDo('${jsAttr(studentId)}')">تأكيد الإنهاء</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

/* (٦٤٠) مستوى البرنامج التالي الذي فيه السورةُ التي بلغها طالبُ السرد: «يشوف الطالب وصل أيّ سورة،
   ويشوف في البرنامج السورةَ هذي في أيّ مستوى، وينقله للمستوى نفسه». مدى المستوى من أركانه (الحفظ
   أوّلاً، ثمّ أيُّ ركنٍ له مدى). لا مستوى يحويها: null — ويبقى الانتقالُ كما كان */
function sardLevelFor(programName, surah) {
  const S = Number(surah) || 0;
  if (!S || typeof spLevelsOfProgram !== "function") return null;
  const lvs = spLevelsOfProgram(programName);
  const has = (v) => {
    if (!v || v.on !== true) return false;
    const a = Number(v.fromS) || 0, b = Number(v.toS) || 0;
    if (!a || !b) return false;
    return S >= Math.min(a, b) && S <= Math.max(a, b);
  };
  return lvs.find(lv => lv && lv.pillars && has(lv.pillars.hifz)) ||
         lvs.find(lv => lv && lv.pillars && Object.keys(lv.pillars).some(k => has(lv.pillars[k]))) || null;
}

window.sardFinishDo = function (studentId) {
  const st = (DB.students || []).find(x => String(x.id) === String(studentId));
  if (!st) return;
  const cfg = sysPrgCfg(SARD_ID);
  const last = sardLast(studentId);

  if (cfg.onEnd === "auto") {
    const target = String(cfg.nextProgram || "").trim();
    if (!target) { showToast("لم يُحدَّد البرنامج التالي في إعداد السرد", "warn"); return; }

    /* (٦٤٠) فهرسُ السور يلزم لكتابة موضع الحفظ في المستوى الجديد — يُطلب قبل البدء */
    const _ready = (typeof QSURAHS === "undefined" || !QSURAHS) && window.Quran && typeof Quran.surahs === "function"
      ? Quran.surahs().then(l => { QSURAHS = l; }).catch(e => console.warn("فهرس السور:", e)) : Promise.resolve();
    return _ready.then(() => {
    /* (٥٧٣) الطالبُ أوّلاً؛ فإن رفضه الخادمُ عاد كما كان ولم تُمسّ خطتُه ولا يُعلن «انتقل» */
    const _snapS = JSON.parse(JSON.stringify(st));
    /* الموضعُ في البرنامج الجديد من آخر سورةٍ سُردت — لا من الصفر */
    st.program = target;
    if (last && last.s) { st.sardEndSurah = last.s; st.sardEndAyah = last.a || 0; }
    st.sardFinishedAt = Date.now();
    /* (٦٤٠) والمستوى: الذي فيه السورةُ التي بلغها — كان يبقى بلا مستوى فيُعرض على أوّل مستوى */
    const _lv = last && last.s ? sardLevelFor(target, last.s) : null;
    if (_lv) { st.levelId = String(_lv.id); st.level = _lv.name || ""; }
    /* إجراءٌ صريحٌ بزرّ «تأكيد الإنهاء»: يُحاط بـ linkChange فلا يردّه حارسُ الارتباط بعد انتظار الفهرس */
    const _lc = fn => (typeof window.linkChange === "function" ? window.linkChange(fn) : fn());
    return _lc(() => saveOrUndo("students", st, () => recRestore(st, _snapS))).then(ok => _lc(() => {
      if (!ok) return false;
      const pl = (DB.plans || []).find(x => x && x.superseded !== true && String(x.studentId) === String(studentId));
      if (pl) {
        if (String(pl.program || "") !== target) pl.programSince = todayISO();   /* (٦٤٨) */
        pl.program = target;
        pl.programId = ((cur("programs") || []).find(x => String(x.name) === target) || {}).id || "";
        if (last && last.s) pl.current = last.s + " " + (last.a || 1);
        if (_lv) { pl.levelId = String(_lv.id); pl.level = _lv.name || ""; }
        persistSet("plans", pl);
      }
      /* (٦٤٠) يُطبَّق المستوى (أركانُه ومقاديرُه) كما في كلّ مسارات تغيير المستوى، ثمّ يُعاد موضعُ الحفظ
         إلى ما بعد آخر ما سُرد إن كان داخل مدى المستوى — لا إلى أوّل المستوى */
      if (_lv) {
        try {
          stuAdoptLevel(st, true);
          const H = _lv.pillars && _lv.pillars.hifz;
          if (H && H.on === true && Number(H.fromS) && Number(H.toS)) {
            const dir = H.dir === "forward" ? "forward" : H.dir === "backward" ? "backward"
              : (Number(H.fromS) > Number(H.toS) ? "backward" : "forward");
            const nx0 = stepFrom(last.s, last.a, dir);
            const nx = nx0 && typeof reciteNorm === "function" ? reciteNorm(nx0, dir) : nx0;
            const lo = Math.min(Number(H.fromS), Number(H.toS)), hi = Math.max(Number(H.fromS), Number(H.toS));
            const nmS = nx && nx.s && typeof surahName === "function" ? surahName(nx.s) : "";
            if (nx && nx.s >= lo && nx.s <= hi && nmS) {
              st.plan = Object.assign({}, st.plan || {}, { hifzOn: true, hifzSura: nmS, hifzAyah: Math.max(1, Number(nx.a) || 1) });
              persistSet("students", st);
              const rec = spSyncEnginePlan(st);
              if (rec) {
                rec.levelId = String(_lv.id); rec.level = _lv.name || rec.level;
                stuCurriculumWins(rec, _lv);
                persistSet("plans", rec);
              }
            }
          }
        } catch (e) { console.warn("مستوى ما بعد السرد:", e); }
      }
      closeModal();
      showToast("انتقل " + (st.name || "الطالب") + " إلى " + target + (_lv ? " — " + (_lv.name || "") : ""), "success");
      mount();
      return true;
    }));
    });
  }

  /* يدويّ: يُفتح طلبُ اختبار في مسار العمل القائم */
  const req = {
    id: "sard" + Date.now(),
    type: "exam-request",
    studentId: String(studentId), student: st.name || "",
    complexId: st.complexId != null ? st.complexId : STATE.complexId,
    note: "إنهاء برنامج سرد المحفوظ" +
          (last && last.s ? " — آخر موضع: سورة " + last.s + " آية " + (last.a || 0) : ""),
    status: "معلّق", ts: Date.now()
  };
  if (!Array.isArray(DB.workflow)) DB.workflow = [];
  DB.workflow.push(req);

  /* (٥٧٣) الطلبُ أوّلاً؛ فإن رُفض خرج ولم يُعلَّم الطالبُ منهياً ولا يُعلن «رُفع» */
  return saveOrUndo("workflow", req, () => {
    const k = DB.workflow.indexOf(req); if (k > -1) DB.workflow.splice(k, 1);
  }).then(ok => {
    if (!ok) return false;
    st.sardFinishedAt = Date.now();
    if (last && last.s) { st.sardEndSurah = last.s; st.sardEndAyah = last.a || 0; }
    persistSet("students", st);

    closeModal();
    showToast("رُفع طلبُ اختبارٍ لـ " + (st.name || "الطالب"), "success");
    mount();
    return true;
  });
};

/* شاشةُ برنامج السرد بشكل خطة التسميع الافتراضية نفسِه: لوحةٌ ملء الشاشة
   بأقسامٍ ملوَّنة وشريطِ حفظٍ سفليٍّ — لا نافذةً صغيرة. والمعرِّفاتُ كما هي
   فلا يتغيّر ما يقرؤه الحفظ. */
function sardSetup() {
  if (!canPlanSetup()) { showToast("الضبط من صلاحية مدير النظام أو مدير المسجد", "warn"); return; }
  if (!isTopAdmin() && !planScopeMosque()) {
    showToast("لا مسجد مرتبط بحسابك — يُسنَد من الإعدادات ← المستخدمون", "warn"); return;
  }
  const c = sysPrgCfg(SARD_ID);
  const v = c.pillars.sard || {};
  const on = v.on !== false;
  const others = (cur("programs") || [])
    .filter(x => (x.status || "فعال") === "فعال")
    .map(x => x.name).filter(Boolean);

  openPanel(`<div class="panel-back" data-action="close-panel"></div>
    <aside class="side-panel sp-page pl-page" data-stop>
      <div class="sp-head">
        <div class="sp-id">
          <div class="avatar sp-avatar">${ic("book", 24)}</div>
          <div class="sp-idtext">
            <!-- برنامجُ السرد باسمه هو: كانت لوحتُه تُعنوَن «خطة التسميع الافتراضية» و«خريطة الأركان»
                 فيظنّها المديرُ الخطةَ الافتراضيّة، والمعلّمُ يراه «برنامج سرد المحفوظ» -->
            <h2>برنامج سرد المحفوظ</h2>
            <div class="sp-chips">
              <span class="sp-chip">خيارات البرنامج</span>
              <span class="sp-chip">${planScopeChip()}</span>
            </div>
            ${planMqPicker("sysPrgSetup", SARD_ID)}
          </div>
        </div>
        <button class="modal-close" data-action="close-panel">${ic("x", 18)}</button>
      </div>

      <div class="panel-body pl-body">
        <section class="pl-group g-hifz">
          <div class="pl-ghead">
            <span class="pl-gico">${ic("book", 18)}</span>
            <div><h3>السرد</h3>
              <p>لا بداية ولا نهاية مقرَّرة — تبدأ كلَّ يومٍ من حيث انتهيت أمس</p></div>
          </div>

          <div class="pl-row pl-main${on ? "" : " off"}" data-k="sard">
            <span class="pl-dot"></span>
            <div class="pl-names">
              <input class="pl-name" id="sy_nm_sard" value="${esc(v.name || SARD_KIND)}"
                placeholder="${esc(SARD_KIND)}" oninput="window.plDirty()">
              <small>الاسم الأساسي: ${esc(SARD_KIND)}</small>
            </div>
            <label class="sy-sw">
              <input type="checkbox" id="sy_on_sard" ${on ? "checked" : ""}
                onchange="window.plToggle(this)"><span></span></label>
          </div>

          <div class="pl-fields">
            <div class="pl-f"><label>لون الخطأ في المصحف</label>
              <input class="sy-color" id="sy_cl_sard" type="color"
                value="${esc(v.color || "#7c3aed")}" onchange="window.plDirty()"></div>
            <div class="pl-f"><label>درجة الاجتياز (من ١٠)</label>
              <input id="sy_ps_sard" type="number" min="0" max="10" step="0.5"
                value="${Number(v.pass) || 0}" oninput="window.plDirty()"></div>
            <div class="pl-f"><label>إن لم يجتز</label>
              <select id="sy_fl_sard" onchange="window.plDirty()">${SYS_ONFAIL.map(f =>
                `<option value="${esc(f.k)}"${f.k === (v.onFail || "repeat") ? " selected" : ""}>${esc(f.h)}</option>`).join("")}</select></div>
          </div>
        </section>

        <section class="pl-group g-commit">
          <div class="pl-ghead">
            <span class="pl-gico">${ic("check", 18)}</span>
            <div><h3>عند الانتهاء الانتقال إلى</h3>
              <p>ما يكون بعد أن يفرغ الطالبُ من سرد محفوظه</p></div>
          </div>
          <div class="pl-fields">
            <div class="pl-f"><label>طريقة الانتقال</label>
              <select id="syOnEnd" onchange="window.sardEndChanged(this.value); window.plDirty()">
                <option value="manual"${c.onEnd !== "auto" ? " selected" : ""}>يدوي — بطلب اختبار</option>
                <option value="auto"${c.onEnd === "auto" ? " selected" : ""}>تلقائي — إلى برنامج محدَّد</option>
              </select></div>
            <div class="pl-f" id="syNextWrap"${c.onEnd === "auto" ? "" : ' style="display:none"'}>
              <label>البرنامج التالي</label>
              <select id="syNext" onchange="window.plDirty()">
                <option value="">— اختر —</option>
                ${others.map(n => `<option${n === c.nextProgram ? " selected" : ""}>${esc(n)}</option>`).join("")}
              </select></div>
          </div>
          ${noteCard("اليدويُّ يفتح طلبَ اختبارٍ للمشرف فيحدّد هو البرنامجَ والمستوى. والتلقائيُّ ينقل الطالبَ إلى البرنامج المحدَّد، وموضعُه فيه من آخر سورةٍ سردها.")}
        </section>

      </div>

      <div class="pl-bar" id="plBar">
        <span class="pl-note">لديك تغييرات غير محفوظة</span>
        <button class="btn btn-ghost btn-sm" onclick="window.sysPrgSetup('${jsAttr(SARD_ID)}')">${ic("refresh", 15)} تراجع</button>
        <button class="btn btn-primary" onclick="window.sardSave()">${ic("check", 16)} حفظ الخطة</button>
      </div>
    </aside>`);
}

window.sardEndChanged = function (v) {
  const w = document.getElementById("syNextWrap");
  if (w) w.style.display = v === "auto" ? "" : "none";
};

window.sardSave = function () {
  if (!canPlanSetup()) { showToast("الضبط من صلاحية مدير النظام أو مدير المسجد", "warn"); return; }
  const g = id => { const el = document.getElementById(id); return el ? el.value : ""; };
  const chk = id => { const el = document.getElementById(id); return el ? !!el.checked : true; };

  const onEnd = g("syOnEnd") || "manual";
  const next = onEnd === "auto" ? (g("syNext") || "") : "";
  if (onEnd === "auto" && !next) {
    showToast("اختر البرنامج التالي أو اجعل الانتقال يدوياً", "warn"); return;
  }

  const out = {
    onEnd: onEnd,
    nextProgram: next,
    pillars: {
      sard: {
        on: chk("sy_on_sard"),
        name: (g("sy_nm_sard") || SARD_KIND).trim() || SARD_KIND,
        color: g("sy_cl_sard") || "#7c3aed",
        pass: Number(g("sy_ps_sard")) || 0,
        onFail: g("sy_fl_sard") || "repeat"
      }
    }
  };

  /* مديرُ المسجد يكتب في سجلّ مسجده لا في الإعدادات */
  if (!isTopAdmin() || planAdminMq()) {
    const m = planSaveMosque();
    if (!m) { showToast("لا مسجد مرتبط بحسابك", "warn"); return; }
    m.planCfg = Object.assign({}, m.planCfg || {});
    m.planCfg[SARD_ID] = out;
    Promise.resolve(persistSet("mosques", m)).then(function (ok) {
      closePanel();
      showToast(ok === false ? "تعذّر حفظ خطة المسجد" : "حُفظت خطة المسجد — غير مثبتة",
                ok === false ? "warn" : "success");
      mount();
    });
    return;
  }

  /* (٥٣٣) إعدادُ السرد للنظام: «حُفظ» بعد قبول الخادم — وإن رُفض يعود كما كان */
  const _snap = JSON.stringify(DB.settings || {});
  if (!DB.settings) DB.settings = {};
  if (!DB.settings.sysPrgCfg) DB.settings.sysPrgCfg = {};
  DB.settings.sysPrgCfg[SARD_ID] = out;
  DB.settings.id = DB.settings.id || "app";
  return Promise.resolve(persistSet("settings", DB.settings)).then(ok => {
    if (ok === false) { cfgUndo(_snap); mount(); return false; }
    closePanel();
    showToast("حُفظ إعداد برنامج السرد المثبت", "success");
    mount();
    return true;
  });
};

/* صفحةُ البرنامج: طلابُه وموضعُ كلٍّ منهم وزرُّ الإنهاء */
function sardPanel() {
  const list = sardStudents();
  const nm = i => (typeof QSURAHS !== "undefined" && QSURAHS
    ? (QSURAHS.find(x => x.i === Number(i)) || {}).n || "—" : "—");

  return `<div class="section-head" style="margin-top:20px">
      <h3>طلاب برنامج السرد</h3>
      <span class="badge b-gray">${toArabicDigits(list.length)}</span></div>
    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>الطالب</th><th>الحلقة</th><th>آخر موضع</th><th>آخر جلسة</th><th>إجراء</th></tr></thead>
      <tbody>${list.length ? list.map(st => {
        const l = sardLast(st.id);
        return `<tr>
          <td class="pt-name">${esc(st.name || "—")}</td>
          <td class="${st.circle ? "" : "pt-muted"}">${esc(st.circle || "بلا حلقة")}</td>
          <td class="${l && l.s ? "" : "pt-muted"}">${l && l.s
            ? esc(nm(l.s)) + (l.a ? " — آية " + toArabicDigits(l.a) : "")
            : "لم يبدأ بعد"}</td>
          <td class="pt-num">${l ? esc(l.date) : "—"}</td>
          <td><button class="btn btn-ghost btn-sm"
            onclick="window.sardFinish('${jsAttr(st.id)}')">إنهاء البرنامج</button></td>
        </tr>`;
      }).join("")
      : `<tr><td colspan="5" class="rep-empty">لا طلاب في هذا البرنامج بعد.</td></tr>`}</tbody>
    </table></div></div>`;
}

/* شريطُ ركنٍ: اسمٌ يُحرَّر، واسمٌ أساسيٌّ تحته، ومفتاحُ تشغيل */
function sysRow(pid, k, main) {
  const v = sysPillarCfg(pid, k);
  return `<div class="pl-row${main ? " pl-main" : ""}${v.on ? "" : " off"}" data-k="${esc(k)}">
    <span class="pl-dot"></span>
    <div class="pl-names">
      <input class="pl-name" id="pl_nm_${esc(k)}" value="${esc(v.name)}"
        placeholder="${esc(v.base)}" oninput="window.plDirty()">
      <small>الاسم الأساسي: ${esc(v.base)}</small>
    </div>
    ${!v.on && !main ? `<span class="pl-off">غير مفعّل</span>` : ""}
    <label class="sy-sw">
      <input type="checkbox" id="pl_on_${esc(k)}" ${v.on ? "checked" : ""}
        onchange="window.plToggle(this)"><span></span></label>
  </div>`;
}


/* فهرسُ السور يُجلب من الشبكة عند أوّل حاجةٍ إليه، فلا يكون حاضراً حين
   تُرسم اللوحة. تُرسم القائمةُ بخيارها المحفوظ وحده ثمّ تُملأ عند وصوله،
   والمختارُ يُستعاد من data-val فلا يضيع ما حُفظ. */
window.plFillSurahs = function () {
  const sels = Array.prototype.slice.call(document.querySelectorAll("select[data-surah]"));
  if (!sels.length) return;

  const paint = list => sels.forEach(function (sel) {
    const cur = sel.getAttribute("data-val") || "";
    const ph = sel.getAttribute("data-surah") || "";
    sel.innerHTML = (ph ? '<option value="">' + esc(ph) + '</option>' : "") +
      list.map(function (x) {
        return '<option value="' + esc(x.i) + '"' +
               (String(x.i) === String(cur) ? " selected" : "") + '>' +
               esc(x.n) + '</option>';
      }).join("");
  });

  if (typeof QSURAHS !== "undefined" && QSURAHS) { paint(QSURAHS); return; }
  if (typeof window.Quran === "undefined" || !window.Quran.surahs) return;
  window.Quran.surahs()
    .then(function (list) { QSURAHS = list; paint(list); })
    .catch(function () { /* تبقى القائمةُ على خيارها المحفوظ */ });
};

/* حقلُ الكمية في شاشة خطة البرنامج — القاعدةُ نفسُها التي في بطاقة الطالب */
function plQtyCtl(k, val, type) {
  const v = String(val == null ? "" : val);
  const id = "pl_q_" + k;
  if (qtyIsNum(type)) {
    return `<label for="${esc(id)}">${esc(qtyNumLabel(type))}</label>
      <div class="pl-step">
        <button type="button" onclick="window.plNum('${jsAttr(id)}', 1)">+</button>
        <input id="${esc(id)}" type="number" min="0" value="${esc(v.replace(/\D+/g, "")) || 0}"
          oninput="window.plDirty()">
        <button type="button" onclick="window.plNum('${jsAttr(id)}', -1)">−</button>
      </div>`;
  }
  const list = qtyListFor(type).slice();
  if (v && list.indexOf(v) < 0) list.unshift(v);
  return `<label for="${esc(id)}">الكمية</label>
    <select id="${esc(id)}" onchange="window.plDirty()">
      <option value=""${v ? "" : " selected"}>— غير محدَّدة —</option>
      ${list.map(q => `<option${q === v ? " selected" : ""}>${esc(q)}</option>`).join("")}</select>`;
}

function sysFields(pid, def) {
  const v = sysPillarCfg(pid, def.k);
  const has = f => (def.fields || []).indexOf(f) > -1;
  const seg = (id, cur2, opts) => `<div class="pl-seg">${opts.map(o =>
    `<button type="button" class="pl-segb${o === cur2 ? " on" : ""}"
      onclick="window.plSeg(this,'${jsAttr(id)}','${jsAttr(o)}')">${esc(o)}</button>`).join("")}
    <input type="hidden" id="${esc(id)}" value="${esc(cur2)}"></div>`;

  return `<div class="pl-fields">
    ${has("qtyType") ? `<div class="pl-f pl-wide"><label>نوع الكمية</label>
      ${seg("pl_qt_" + def.k, v.qtyType, SYS_QTY_TYPES)}</div>` : ""}
    ${has("qty") ? `<div class="pl-f" id="pl_qbox_${esc(def.k)}">${
      plQtyCtl(def.k, v.qty, v.qtyType)}</div>` : ""}
    ${has("qtyNum") ? `<div class="pl-f"><label>الكمية</label>
      <div class="pl-step">
        <button type="button" onclick="window.plNum('pl_n_${esc(def.k)}', 1)">+</button>
        <input id="pl_n_${esc(def.k)}" type="number" min="0" value="${v.qtyNum}" oninput="window.plDirty()">
        <button type="button" onclick="window.plNum('pl_n_${esc(def.k)}', -1)">−</button>
      </div></div>` : ""}
    ${has("lessons") ? `<div class="pl-f"><label>عدد الدروس</label>
      <div class="pl-step">
        <button type="button" onclick="window.plNum('pl_l_${esc(def.k)}', 1)">+</button>
        <input id="pl_l_${esc(def.k)}" type="number" min="0" value="${v.lessons}" oninput="window.plDirty()">
        <button type="button" onclick="window.plNum('pl_l_${esc(def.k)}', -1)">−</button>
      </div></div>` : ""}
    ${has("dir") ? `<div class="pl-f"><label>الاتجاه</label>
      <select id="pl_d_${esc(def.k)}" onchange="window.plDirty()">
        ${SYS_DIRS.map(d => `<option${d === v.dir ? " selected" : ""}>${esc(d)}</option>`).join("")}
      </select></div>` : ""}
    ${has("dirRev") ? `<div class="pl-f pl-wide"><label>اتجاه المراجعة</label>
      ${seg("pl_dr_" + def.k, v.dirRev, SYS_DIRS_REV)}</div>` : ""}
    ${has("start") ? `<div class="pl-f"><label>سورة البداية</label>
      <select id="pl_s_${esc(def.k)}" data-surah="— من أوّل الاتجاه —" data-val="${esc(v.start)}"
        onchange="window.plDirty()">
        <option value="">— من أوّل الاتجاه —</option>
        ${v.start ? `<option value="${esc(v.start)}" selected>${esc(surahName(v.start) || v.start)}</option>` : ""}
      </select></div>` : ""}
  </div>`;
}

window.plToggle = function (el) {
  const row = el.closest(".pl-row");
  if (row) row.classList.toggle("off", !el.checked);
  window.plDirty();
};
window.plSeg = function (btn, hiddenId, value) {
  const box = btn.parentElement;
  if (box) box.querySelectorAll(".pl-segb").forEach(b => b.classList.remove("on"));
  btn.classList.add("on");
  const h = document.getElementById(hiddenId);
  if (h) h.value = value;

  /* نوعُ الكمية يحكم شكلَ حقلها، فيُعاد بناؤه وحدَه عند تغييره */
  if (String(hiddenId).indexOf("pl_qt_") === 0) {
    const k = String(hiddenId).slice("pl_qt_".length);
    const qbox = document.getElementById("pl_qbox_" + k);
    if (qbox) {
      const old = document.getElementById("pl_q_" + k);
      const keep = old ? String(old.value || "") : "";
      const ok = qtyIsNum(value) ? /^\d/.test(keep) : qtyListFor(value).indexOf(keep) > -1;
      qbox.innerHTML = plQtyCtl(k, ok ? keep : "", value);
    }
  }
  window.plDirty();
};
window.plNum = function (id, delta) {
  const el = document.getElementById(id);
  if (!el) return;
  el.value = Math.max(0, (Number(el.value) || 0) + delta);
  window.plDirty();
};
window.plDirty = function () {
  const bar = document.getElementById("plBar");
  if (bar) bar.classList.add("on");
};

/* =========================================================================
   زرُّ «الإعدادات» في بطاقة الطالب — الخطةُ الافتراضيةُ بكلّ تفاصيلها
   -------------------------------------------------------------------------
   اللوحةُ نفسُها (sysPrgSetup) تُفتح مكان البطاقة، وإغلاقُها أو حفظُها
   يُعيد بطاقةَ الطالب نفسَه — فلا يخرج المديرُ من ملفّ الطالب الذي كان فيه.
   ========================================================================= */
let PL_RETURN = "", PL_ARM = false;
window.spPlanSettings = function (sid) {
  PL_RETURN = String(sid || "");
  PL_ARM = true;
  window.sysPrgSetup("sys_default");
};
window.plBackStu = function () {
  const sid = PL_RETURN;
  PL_RETURN = "";
  try { closePanel(); } catch (e) {}
  if (sid && typeof panelStudent === "function") panelStudent(sid);
};

/* «زرّ الخيارات الخاصّ بالخطة الافتراضية: امسح ما بداخله فقط، والزرُّ يبقى»
   — ثمّ: «ضيف داخل زرّ الخيارات: ١- الحفظ كما في الصورة وزِد عليه زرّاً للتلاوة
   مثل زرّ التثبيت ٢- تحته المراجعة بالشكل نفسه بلا تثبيت · وألوان الأخطاء كما
   في الصورة: الأحمر حفظ والتثبيت برتقالي والمراجعة أزرق — الثلاثة فقط، وألغِ
   خانة الوزن».

   فاللوحةُ تضبط أركانَ الخطة الافتراضية نفسَها (sysPrgCfg) بشكل قسم الخطة في
   بطاقة الطالب وأدواته (spTog · spDir · spQtyType · spAyah · spFillSurahs)،
   وتحفظ بالطريق الذي يحفظ به plSave: المديرُ في settings.sysPrgCfg، ومديرُ
   المسجد في mosques.planCfg. والحقولُ هي حقولُ الأركان القائمة (on · qtyType ·
   qty · dir · dirRev · start · lessons · qtyNum · name · color)، وأُضيف لها
   حقلان: startAyah (آيةُ الابتداء — يقرؤها المولّدُ مع سورة البداية) و
   colorOn (مفعّل لونُ الواجب في المصحف، وإن أُطفئ بقي لونُ نوع الخطأ).
   ولوحةُ «خطة التسميع الافتراضية» الكاملة (sysPrgSetup) باقيةٌ كما هي. */
const SYS_OPT_COLORS = [
  { k: "hifz",    base: "حفظ" },
  { k: "tathbit", base: "تثبيت" },
  { k: "review",  base: "مراجعة" }
];
function sysOptDefColor(k) { return (SYS_PILLARS.find(x => x.k === k) || {}).color || "#888888"; }

window.sysPrgEmpty = function (pid) {
  const pr = sysPrograms().find(x => String(x.id) === String(pid));
  if (!canPlanSetup()) { showToast("الضبط من صلاحية مدير النظام أو مدير المسجد", "warn"); return; }
  if (!isTopAdmin() && !planScopeMosque()) {
    showToast("لا مسجد مرتبط بحسابك — يُسنَد من الإعدادات ← المستخدمون", "warn"); return;
  }
  const P = sysPrgCfg(pid).pillars || {};
  const H = P.hifz || {}, T = P.tathbit || {}, L = P.tilawah || {}, R = P.review || {};
  const types = v => { const l = SYS_QTY_TYPES.slice(); if (v && l.indexOf(v) < 0) l.unshift(v); return l; };
  const qtySel = (id, val, onch) => `<select id="${id}" class="sp-sel" onchange="${onch}">
      ${types(val).map(o => `<option${o === val ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
  const dirBtns = (id, val) => `<div class="sp-seg">
      ${PLAN_DIR.map(o => `<button type="button" class="sp-segb${spDirText(val) === o ? " on" : ""}"
        onclick="window.spDir(this,'${jsAttr(id)}','${jsAttr(o)}')">${esc(o)}${
          planDirHint(o) ? ` <small>(${esc(planDirHint(o))})</small>` : ""}</button>`).join("")}
      <input type="hidden" id="${id}" value="${esc(val || PLAN_DIR[0])}">
    </div>`;
  const startRow = (pfx, v, dirId, dirVal) => {
    const nm = v.start ? (surahName(v.start) || "") : "";
    const def = spDirKey(dirVal) === "backward" ? "الناس" : "الفاتحة";
    return `<div class="sp-start">
      <label>${ic("target", 13)} الابتداء — السورة والآية</label>
      <div class="sp-startrow">
        <select id="${pfx}Sura" class="sp-sel sp-sura" data-dir="${esc(dirId)}" data-cur="${esc(nm || def)}"
          data-init="${esc(nm || def)}" data-saved="${esc(v.start || "")}"
          onchange="window.ayahCap('${pfx}Ayah','${pfx}Sura')">
          <option>${esc(nm || def)}</option>
        </select>
        <div class="sp-step">
          <button type="button" onclick="window.spAyah('${pfx}', 1)">+</button>
          <input id="${pfx}Ayah" type="number" min="1" value="${Math.max(1, Number(v.startAyah) || 1)}"
            data-sura="${pfx}Sura" oninput="window.ayahCap('${pfx}Ayah')" onchange="window.ayahCap('${pfx}Ayah')">
          <button type="button" onclick="window.spAyah('${pfx}', -1)">−</button>
        </div>
      </div>
    </div>`;
  };
  const tog = (id, on, label) => `<button type="button" class="bpl-tog${on ? " on" : ""}"
      onclick="window.spTog(this,'${jsAttr(id)}')"><span class="bpl-knob"></span>${label ? `<b>${esc(label)}</b>` : ""}</button>
    <input type="hidden" id="${id}" value="${on ? 1 : 0}">`;
  const step = (id, v, unit) => `<div class="sp-step">
      <button type="button" onclick="window.spNum('${jsAttr(id)}', 1)">+</button>
      <input id="${id}" type="number" min="0" value="${Number(v) || 0}">
      <button type="button" onclick="window.spNum('${jsAttr(id)}', -1)">−</button>
    </div><span class="muted" style="font-size:12.5px">${esc(unit)}</span>`;
  const sum = (q, d) => esc(q || "—") + " · " + esc(spDirText(d || PLAN_DIR[0]));

  const colorRows = SYS_OPT_COLORS.map(c => {
    const v = P[c.k] || {};
    return `<tr>
      <td><strong>${esc(c.base)}</strong>
        <div class="muted" style="font-size:11px">${esc(c.base)}</div></td>
      <td><input id="poNm_${c.k}" value="${esc(v.name || c.base)}" placeholder="${esc(c.base)}" style="width:100%"></td>
      <td><input type="color" id="poCl_${c.k}" value="${esc(v.color || sysOptDefColor(c.k))}" class="mus-color"></td>
      <td><label class="switch"><input type="checkbox" id="poCo_${c.k}"${v.colorOn === false ? "" : " checked"}>
        <span class="slider"></span></label></td>
    </tr>`;
  }).join("");

  openPanel(`<div class="panel-back" data-action="close-panel"></div>
    <aside class="side-panel sp-page pl-page po-page" data-stop>
      <div class="sp-head">
        <div class="sp-id">
          <div class="avatar sp-avatar">${ic("settings", 24)}</div>
          <div class="sp-idtext"><h2>خطة التسميع الافتراضية</h2>
            <div class="sp-chips"><span class="sp-chip">${esc((pr && pr.name) || "")}</span><span class="sp-chip">${planScopeChip()}</span></div>
            ${planMqPicker("sysPrgEmpty", pid)}</div>
        </div>
        <button class="modal-close" data-action="close-panel">${ic("x", 18)}</button>
      </div>
      <div class="panel-body sp-body pl-body">
        <div class="sp-ghead sp-wide2">${ic("doc", 17)}<h3>الحفظ</h3></div>
        <section class="sp-card sp-wide2 sp-hifz${H.on === false ? " sp-off" : ""}">
          <div class="sp-plrow">
            <span class="sp-pldot"></span><b>الحفظ</b>
            <span class="sp-plsum">${sum(H.qty, H.dir)}</span>
            ${tog("poHifzOn", H.on !== false, "")}
          </div>
          <div class="sp-grid">
            <div class="sp-field"><label>نوع الكمية</label>${qtySel("poHifzType", H.qtyType || SYS_QTY_TYPES[0], "window.spQtyType(this,'poHifzQty')")}</div>
            <div class="sp-field" id="poHifzQtyBox">${spQtyCtl("poHifzQty", H.qty, H.qtyType || SYS_QTY_TYPES[0])}</div>
            <div class="sp-field"><label>الاتجاه</label>${dirBtns("poHifzDir", H.dir)}</div>
          </div>
          ${startRow("poHifz", H, "poHifzDir", H.dir)}
          <div class="sp-klabel">${ic("layers", 14)} أركان متفرّعة من الحفظ</div>
          <!-- التلاوةُ في صفّ التثبيت نفسِه، جنبَه -->
          <div class="sp-kidrow">${tog("poTatOn", T.on !== false, "تثبيت")}${step("poTatCount", T.lessons, "دروس")}
            <span class="po-kidsep"></span>${tog("poTilOn", L.on !== false, "تلاوة")}</div>
        </section>

        <div class="sp-ghead sp-wide2 g-rev">${ic("refresh", 17)}<h3>المراجعة</h3></div>
        <section class="sp-card sp-wide2 sp-rev${R.on === false ? " sp-off" : ""}">
          <div class="sp-plrow">
            <span class="sp-pldot"></span><b>مراجعة</b>
            <span class="sp-plsum">${sum(R.qty, R.dirRev)}</span>
            ${tog("poRevOn", R.on !== false, "")}
          </div>
          <div class="sp-grid">
            <div class="sp-field"><label>نوع الكمية</label>${qtySel("poRevType", R.qtyType || SYS_QTY_TYPES[0], "window.spQtyType(this,'poRevQty')")}</div>
            <div class="sp-field" id="poRevQtyBox">${spQtyCtl("poRevQty", R.qty, R.qtyType || SYS_QTY_TYPES[0])}</div>
            <div class="sp-field"><label>اتجاه المراجعة</label>${dirBtns("poRevDir", R.dirRev)}</div>
          </div>
          ${startRow("poRev", R, "poRevDir", R.dirRev)}
        </section>

        <div class="sp-ghead sp-wide2">${ic("pen", 17)}<h3>ألوان الأخطاء</h3></div>
        <section class="sp-card sp-wide2 po-colors">
          <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
            <thead><tr><th>النوع</th><th>الاسم المعروض</th><th>اللون</th><th>مفعّل</th></tr></thead>
            <tbody>${colorRows}</tbody></table></div></div>
          <div style="display:flex;gap:8px;padding:12px 4px 0">
            <button class="btn btn-ghost btn-sm" onclick="window.sysOptColorsReset()">القيم الافتراضية</button>
          </div>
        </section>
        ${/* (٦٥٧) «الخيارات» في بطاقة الخطة الافتراضية تفتح هذه اللوحة (لا sysPrgSetup):
             فيها درجةُ الالتزام وتقييمُ الأداء وجدولُ طلاب البرنامج */ ""}
        <div id="poDedBox" class="sp-wide2">${dedCardHtml(pr)}</div>
        ${prgStudentsSection(pr)}
      </div>
      <div class="sp-foot">
        ${String(pid) === "sys_default" ? (function () {
          const n = (cur("students") || []).filter(stuOnDefaultPlan).length;
          return n ? `<label class="po-spread" style="display:flex;gap:8px;align-items:center;font-weight:600;font-size:13px;margin-inline-end:auto">
            <input type="checkbox" id="poSpread" checked>
            تطبيق الخطة (المقدار والاتجاه والتثبيت والأركان) على طلابها (${toArabicDigits(n)})</label>` : "";
        })() : ""}
        <button class="btn btn-primary sp-save" id="poSave" onclick="window.sysOptSave('${jsAttr(pid)}')">
          ${ic("check", 16)} حفظ الخيارات</button>
      </div>
    </aside>`);
  requestAnimationFrame(() => { try { spFillSurahs($("#panelRoot")); } catch (e) {} });
};

window.sysOptColorsReset = function () {
  SYS_OPT_COLORS.forEach(c => {
    const n = document.getElementById("poNm_" + c.k); if (n) n.value = c.base;
    const l = document.getElementById("poCl_" + c.k); if (l) l.value = sysOptDefColor(c.k);
    const o = document.getElementById("poCo_" + c.k); if (o) o.checked = true;
  });
};

/* =========================================================================
   (٦٧٢) «أضبط الخطةَ الافتراضية نصفَ وجه وأرجع لصفحة الطالب فأجد خمسةَ أوجه»
   -------------------------------------------------------------------------
   مقدارُ بطاقة الطالب يعلو الخطةَ الافتراضية (planQtyOf قبل pillarQtyOf)، وكثيرٌ
   من البطاقات حُفظ فيها مقدارٌ قديم — فلا يصل ما يُضبط في الخيارات إلى أحد.
   فعند حفظ خيارات «الخطة الافتراضية» وخانةُ «تطبيق المقدار على طلابها» مؤشَّرة (افتراضاً)، يسري
   مقدارُ الحفظ والمراجعة على طلاب الخطة الافتراضية في نطاق الحافظ (بلا برنامج، وغيرِ «تحضيرٍ فقط"):
   بطاقتُه وخطتُه معاً، فيرى كلُّ شاشةٍ ما ضُبط. وطلابُ البرامج لا يُمسّون.
   ========================================================================= */
function stuOnDefaultPlan(st) {
  if (!st || st.attOnly || st.enrollType === "attend") return false;
  const p = String(st.program || "").trim();
  if (!p || p === "—") return true;
  const d = (typeof SYS_PROGRAMS !== "undefined" ? SYS_PROGRAMS : []).find(x => String(x.id) === "sys_default");
  return !!(d && String(d.name) === p);
}
/* (٧٤٣) قيمُ الخطة الافتراضية لبطاقة طالبٍ — من خطة مسجده إن كانت (planForStudent) أو من cfg مُعطًى.
   مصدرٌ واحدٌ لثلاثة مواضع: سريانُ الخطة على طلابها، ونسبُ طالبٍ إليها من صفحته، وعرضُ بطاقته. */
function sysDefaultPlanVals(cfgOrSt) {
  let cfg = cfgOrSt;
  if (cfgOrSt && cfgOrSt.id != null && !cfgOrSt.pillars) {
    try { cfg = planForStudent(cfgOrSt.id, () => sysPrgCfg("sys_default")); }
    catch (e) { cfg = sysPrgCfg("sys_default"); }
  }
  const dTxt = v => spDirKey(v) === "backward" ? PLAN_DIR[1] : PLAN_DIR[0];
  const P = (cfg && cfg.pillars) || {};
  const h = P.hifz || {}, r = P.review || {}, t = P.tathbit || {}, l = P.tilawah || {};
  const ch = {};
  if (h.on != null) ch.hifzOn = h.on === true;
  if (h.qty) { ch.hifzQty = String(h.qty); if (h.qtyType) ch.hifzType = String(h.qtyType); }
  if (h.dir) ch.hifzDir = dTxt(h.dir);
  if (r.on != null) ch.revOn = r.on === true;
  if (r.qty) { ch.revQty = String(r.qty); if (r.qtyType) ch.revType = String(r.qtyType); }
  if (r.dirRev && String(r.dirRev) !== "تخصيص") ch.revDir = dTxt(r.dirRev);
  if (t.on != null) ch.tatOn = t.on === true;
  if (Number(t.lessons) > 0) ch.tatCount = Number(t.lessons);
  if (l.on != null) ch.tilOn = l.on === true;
  return ch;
}
window.sysDefaultPlanVals = sysDefaultPlanVals;

function sysDefaultQtySpread(prev, out, on) {
  if (!on) return Promise.resolve(0);
  /* (٧٤١) «إذا التزم الطالبُ بالخطة الافتراضية يكون عنده نفسُ بياناتها — لا أقلّ ولا أكثر»: كان يسري
     المقدارُ وحدَه (ومن «الخيارات» وحدَها)، فيبقى للطالب عددُ تثبيتٍ واتجاهٌ وأركانٌ قديمة. فيسري الآن
     كلُّ ما في الخطة: تشغيلُ الأركان ونوعُ الكمية ومقدارُها واتجاهُها، والتثبيتُ وعددُ دروسه،
     والتلاوة — من خطة مسجد الطالب نفسِه إن كانت له (planForStudent). وموضعُ كلّ طالبٍ لا يُمسّ. */
  const chOf = sysDefaultPlanVals;
  const effOf = st => {
    try { return planForStudent(st.id, () => sysPrgCfg("sys_default")); } catch (e) {}
    return out;
  };
  const jobs = [];
  (cur("students") || []).filter(stuOnDefaultPlan).forEach(st => {
    const ch = chOf(effOf(st) || out);
    const keys = Object.keys(ch).filter(k => JSON.stringify((st.plan || {})[k]) !== JSON.stringify(ch[k]));
    /* (٧٤٣) ودرجةُ الالتزام تتبع الخطةَ: ما اختير في البطاقة («حسب البرنامج» فراغ) يُعاد إلى الخطة */
    const cm = !!st.commit;
    if (!keys.length && !cm) return;          /* من بطاقتُه على الخطة نفسِها لا يُكتب له شيء */
    jobs.push({ st, ch, keys, cm });
  });
  return Promise.all(jobs.map(({ st, ch, keys, cm }) => {
    const prevP = st.plan, prevC = st.commit;
    st.plan = Object.assign({}, st.plan || {}, ch);
    if (cm) delete st.commit;
    return Promise.resolve(persistSet("students", st)).then(ok => {
      if (ok === false) { st.plan = prevP; if (prevC !== undefined) st.commit = prevC; return 0; }
      try { spSyncEnginePlan(st, { keys }); } catch (e) { console.warn("sysDefaultQtySpread:", e); }
      return 1;
    });
  })).then(r => r.reduce((a, b) => a + b, 0));
}

window.sysOptSave = function (pid) {
  if (!canPlanSetup()) { showToast("الضبط من صلاحية مدير النظام أو مدير المسجد", "warn"); return; }
  const g = id => { const el = document.getElementById(id); return el ? el.value : null; };
  const _spreadOn = !!(document.getElementById("poSpread") || {}).checked;
  const prev = sysPrgCfg(pid);
  const out = { commit: prev.commit, pillars: {} };
  Object.keys(prev.pillars || {}).forEach(k => { out.pillars[k] = Object.assign({}, prev.pillars[k]); });
  const P = out.pillars;
  ["hifz", "tathbit", "tilawah", "review"].forEach(k => { if (!P[k]) P[k] = {}; });

  /* سورةُ الابتداء: لا تُكتب ما لم تُغيَّر عن المعروض أوّلاً — وإلّا صار
     افتراضُ العرض («الفاتحة») بدايةً محفوظةً لم يخترها أحد */
  const startOf = pfx => {
    const sel = document.getElementById(pfx + "Sura");
    if (!sel) return null;
    if (sel.value === sel.dataset.init && !sel.dataset.saved) return "";
    const i = spSurahIdx(sel.value);
    return i ? String(i) : (sel.dataset.saved || "");
  };
  const ayahOf = pfx => Math.max(1, Number(g(pfx + "Ayah")) || 1);

  P.hifz.on = g("poHifzOn") === "1";
  P.hifz.qtyType = g("poHifzType") || P.hifz.qtyType;
  if (g("poHifzQty") != null) P.hifz.qty = String(g("poHifzQty"));
  P.hifz.dir = g("poHifzDir") || P.hifz.dir;
  const hs = startOf("poHifz"); if (hs != null) P.hifz.start = hs;
  P.hifz.startAyah = P.hifz.start ? ayahOf("poHifz") : 1;

  P.tathbit.on = g("poTatOn") === "1";
  P.tathbit.lessons = Number(g("poTatCount")) || 0;
  P.tilawah.on = g("poTilOn") === "1";
  /* «شيل عدّاد التلاوة»: زرُّ تفعيلٍ فقط — وقيمتُها المحفوظة (qtyNum) لا تُمسّ */
  if (g("poTilCount") != null) P.tilawah.qtyNum = Number(g("poTilCount")) || 0;

  P.review.on = g("poRevOn") === "1";
  P.review.qtyType = g("poRevType") || P.review.qtyType;
  if (g("poRevQty") != null) P.review.qty = String(g("poRevQty"));
  P.review.dirRev = g("poRevDir") || P.review.dirRev;
  const rs = startOf("poRev"); if (rs != null) P.review.start = rs;
  P.review.startAyah = P.review.start ? ayahOf("poRev") : 1;

  SYS_OPT_COLORS.forEach(c => {
    const nm = g("poNm_" + c.k); if (nm != null) P[c.k].name = String(nm).trim() || c.base;
    const cl = g("poCl_" + c.k); if (cl) P[c.k].color = cl;
    const co = document.getElementById("poCo_" + c.k); if (co) P[c.k].colorOn = !!co.checked;
  });

  /* الطريقُ نفسُه في plSave: مديرُ المسجد سجلُّ مسجده، والمديرُ الإعدادات */
  if (!isTopAdmin() || planAdminMq()) {
    const m = planSaveMosque();
    if (!m) { showToast("لا مسجد مرتبط بحسابك", "warn"); return; }
    m.planCfg = Object.assign({}, m.planCfg || {});
    m.planCfg[String(pid)] = out;
    Promise.resolve(persistSet("mosques", m)).then(function (ok) {
      closePanel();
      if (ok === false) { showToast("تعذّر حفظ الخيارات", "warn"); mount(); return; }
      const _sp = String(pid) === "sys_default" ? sysDefaultQtySpread(prev, out, _spreadOn) : Promise.resolve(0);
      _sp.then(n => {
        showToast("حُفظت الخيارات — خطة المسجد" + (n ? " · وطُبّق المقدارُ على " + toArabicDigits(n) + " طالباً" : ""), "success");
        mount();
      });
    });
    return;
  }
  /* (٥٣٤) خياراتُ النظام: «حُفظت» بعد قبول الخادم — وإن رُفض تعود كما كانت */
  const _snap = JSON.stringify(DB.settings || {});
  if (!DB.settings) DB.settings = {};
  if (!DB.settings.sysPrgCfg) DB.settings.sysPrgCfg = {};
  DB.settings.sysPrgCfg[String(pid)] = out;
  DB.settings.id = DB.settings.id || "app";
  return Promise.resolve(persistSet("settings", DB.settings)).then(ok => {
    if (ok === false) { cfgUndo(_snap); mount(); return false; }
    closePanel();
    const _sp = String(pid) === "sys_default" ? sysDefaultQtySpread(prev, out, _spreadOn) : Promise.resolve(0);
    return _sp.then(n => {
      showToast("حُفظت الخيارات" + (n ? " · وطُبّق المقدارُ على " + toArabicDigits(n) + " طالباً" : ""), "success");
      mount();
      return true;
    });
  });
};

window.sysPrgSetup = function (pid) {
  /* «رجوع إلى الطالب» لمن فتحها من بطاقته وحدَه — فتحُها من غير البطاقة
     (الإعدادات ← البرامج) لا يحمل رجوعاً عالقاً من إغلاقٍ سابقٍ بـ Esc */
  if (!PL_ARM && !document.querySelector("#panelRoot .pl-page")) PL_RETURN = "";
  PL_ARM = false;
  const pr = sysPrograms().find(x => String(x.id) === String(pid));
  if (!pr) return;
  if (!canPlanSetup()) { showToast("الضبط من صلاحية مدير النظام أو مدير المسجد", "warn"); return; }
  if (!isTopAdmin() && !planScopeMosque()) {
    showToast("لا مسجد مرتبط بحسابك — يُسنَد من الإعدادات ← المستخدمون", "warn"); return;
  }
  if (String(pid) === SARD_ID) { sardSetup(); return; }

  const c = sysPrgCfg(pid);
  const groups = SYS_PLAN_MAP.map(g => `
    <section class="pl-group ${g.tone}">
      <div class="pl-ghead">
        <span class="pl-gico">${ic(g.icon, 18)}</span>
        <div><h3>${esc(g.h)}</h3><p>${esc(g.d)}</p></div>
      </div>
      ${sysRow(pid, g.main.k, true)}
      ${sysFields(pid, g.main)}
      ${g.kids.length ? `
        ${g.kidsLabel ? `<div class="pl-klabel">${esc(g.kidsLabel)}</div>` : ""}
        <div class="pl-kids">${g.kids.map(kd => `
          <div class="pl-kid">${sysRow(pid, kd.k, false)}${sysFields(pid, kd)}</div>`).join("")}</div>` : ""}
    </section>`).join("");

  openPanel(`${PL_RETURN ? `<div class="panel-back" onclick="window.plBackStu()"></div>` : `<div class="panel-back" data-action="close-panel"></div>`}
    <aside class="side-panel sp-page pl-page" data-stop>
      <div class="sp-head">
        <div class="sp-id">
          <div class="avatar sp-avatar">${ic("book", 24)}</div>
          <div class="sp-idtext">
            <h2>خطة التسميع الافتراضية</h2>
            <div class="sp-chips">
              <span class="sp-chip">خريطة الأركان وعلاقاتها</span>
              <span class="sp-chip">${esc(pr.name || "")}</span>
              <span class="sp-chip">${planScopeChip()}</span>
            </div>
            ${planMqPicker("sysPrgSetup", pid)}
          </div>
        </div>
        ${PL_RETURN
          ? `<button class="modal-close" title="رجوع إلى الطالب" onclick="window.plBackStu()">${ic("x", 18)}</button>`
          : `<button class="modal-close" data-action="close-panel">${ic("x", 18)}</button>`}
      </div>
      <div class="panel-body pl-body">
        ${groups}
        <!-- «أريد إضافة درجة الالتزام فيها»: القسمُ نفسُه بشكل بطاقة البرنامج —
             درجةُ الالتزام تُحفظ مع الخطة (plCommit ← plSave، بطبقة المسجد
             لمديره)، وتقييمُ الأداء أزرارُ آلية الخصم القائمة (dedModeSet). -->
        <section class="pl-group g-commit">
          <div class="pl-ghead">
            <span class="pl-gico">${ic("target", 18)}</span>
            <div><h3>درجة الالتزام وتقييم الأداء</h3><p>متى يُطالَب الطالب بما فاته، وكيف يُخصم من درجته</p></div>
          </div>
          <div class="ded-row">
            <div class="ded-field">
              <label for="plCommit">درجة الالتزام</label>
              <select id="plCommit" onchange="window.plDirty()">
                ${SYS_COMMIT.map(x => `<option value="${esc(x.k)}"${x.k === c.commit ? " selected" : ""}>${esc(x.h)}</option>`).join("")}
              </select>
            </div>
            <div class="ded-field" id="plDedBox">${plDedSeg(pid)}</div>
          </div>
        </section>

        <!-- «وأريد إضافة ألوان الأخطاء»: لوحةُ ألوان المصحف نفسُها (musCfgPanel)
             — اسمُ كلّ خطأ ولونُه ووزنُه — بزرّ حفظها هي. -->
        <section class="pl-group g-colors">
          <div class="pl-ghead">
            <span class="pl-gico">${ic("pen", 18)}</span>
            <div><h3>ألوان الأخطاء</h3><p>اسمُ كلّ خطأ ولونُه في المصحف ووزنُه في خصم درجة التسميع</p></div>
          </div>
          <div class="pl-colors">${musCfgPanel()}</div>
        </section>

        ${prgStudentsSection(pr)}
      </div>
      <div class="pl-bar" id="plBar">
        <span class="pl-note">لديك تغييرات غير محفوظة</span>
        <button class="btn btn-ghost btn-sm" onclick="window.sysPrgSetup('${jsAttr(pid)}')">${ic("refresh", 15)} تراجع</button>
        <button class="btn btn-primary" onclick="window.plSave('${jsAttr(pid)}')">${ic("check", 16)} حفظ الخطة</button>
      </div>
    </aside>`);

  /* بعد الرسم: فهرسُ السور يُجلب ثمّ تُملأ قوائمُ سورة البداية */
  window.plFillSurahs();
};


/* حالةُ البرنامج المثبَّت تُحفظ في الإعدادات لا في مجموعة البرامج */
function sysPrgOff() {
  const v = (DB.settings || {}).sysProgramsOff;
  return Array.isArray(v) ? v : (v ? String(v).split(",").filter(Boolean) : []);
}

function sysPrograms() {
  const off = sysPrgOff();
  return SYS_PROGRAMS.map(p2 => Object.assign({}, p2, {
    status: off.indexOf(p2.id) > -1 ? "متوقف" : "فعال"
  }));
}

/* البرامجُ المتاحةُ للاختيار: المثبَّتان الفعّالان ثم برامجُ المدير.
   الموقوفُ لا يُعرض — إيقافُه معناه ألّا يُسنَد إليه أحدٌ جديد. */
function programsForPick() {
  return sysPrograms().filter(x => x.status === "فعال")
    .concat((cur("programs") || []).filter(x => (x.status || "فعال") === "فعال"));
}

/* برامجُ المدير المعروضةُ للاختيار: الفعّالةُ وحدَها — إيقافُ البرنامج
   معناه ألّا يُسنَد إليه أحدٌ جديد، وكانت القوائمُ تعرض الموقوفَ كالفعّال.

   ويبقى المحفوظُ معروضاً في سجلِّه وإن أُوقف بعد إسناده: لو حُذف من
   القائمة قُرئ الحقلُ فارغاً فدُهست قيمةُ الطالب عند أوّل حفظ. */
function prgPickList(keep) {
  const k = String(keep || "").trim();
  return (cur("programs") || []).filter(p =>
    (p.status || "فعال") === "فعال" || (k && p.name === k));
}

function isSysProgram(id) {
  return SYS_PROGRAMS.some(x => String(x.id) === String(id));
}

window.sysPrgToggle = function (id) {
  if (!isSysProgram(id)) return;
  /* قاعدةُ الخادم تقصر الكتابة في settings على المدير وحده
     (allow write: if isAdmin()). فلا يُعرض على غيره فعلٌ يُردّ. */
  if (!isTopAdmin()) {
    showToast("تغيير البرامج المثبَّتة من صلاحية مدير النظام", "warn"); return;
  }
  /* (٥٣٥) «فُعّل/أُوقف» بعد قبول الخادم — وإن رُفض يعود البرنامجُ كما كان */
  const _snap = JSON.stringify(DB.settings || {});
  const off = sysPrgOff();
  const i = off.indexOf(String(id));
  if (i > -1) off.splice(i, 1); else off.push(String(id));

  if (!DB.settings) DB.settings = {};
  DB.settings.sysProgramsOff = off;
  DB.settings.id = DB.settings.id || "app";
  return Promise.resolve(persistSet("settings", DB.settings)).then(ok => {
    if (ok === false) { cfgUndo(_snap); mount(); return false; }
    const nm = (SYS_PROGRAMS.find(x => String(x.id) === String(id)) || {}).name || "";
    showToast(i > -1 ? "فُعّل " + nm : "أُوقف " + nm, "success");
    mount();
    return true;
  });
};

function lvlRows() {
  /* المثبَّتان لهما بطاقتاهما في أعلى الصفحة، فلا يُكرَّران في الجدول */
  let list = cur("programs").slice();
  if (LVL.status) list = list.filter(p2 => (p2.status || "فعال") === LVL.status);
  const q = LVL.q;
  if (q) list = list.filter(p2 => String(p2.name || "").indexOf(q) > -1 ||
                                  String(p2.owner || "").indexOf(q) > -1);
  return list;
}

window.lvlSearch = function (v) { LVL.q = String(v || "").trim(); mount(); };
window.lvlStatus = function (v) { LVL.status = v; mount(); };
/* =========================================================================
   تفاصيل المستوى — من فيه وأين بلغوا
   -------------------------------------------------------------------------
   كان المستوى اسماً في قائمة: لا نطاقَ يُقرأ منه ولا طالبَ يُعرف فيه. ومن
   أراد أن يعلم من في المستوى الثالث تنقّل في صفحة الطلاب يفرزها بنفسه.

   الطلابُ يُقرآن من خططهم لا من حقلٍ في المستوى: الخطةُ هي التي تحمل
   levelId، فتُقرأ منها. ومن كانت خطتُه بلا معرّفٍ يُقارَن اسمُ مستواه —
   للخطط القديمة التي أُنشئت قبل أن تُربط المستوياتُ بمعرّفاتها.
   ========================================================================= */
function lvRangeText(lv) {
  if (!lv || !lv.fromSurah) return "بلا نطاق";
  const nm = i => (typeof QSURAHS !== "undefined" && QSURAHS
    ? (QSURAHS.find(x => x.i === Number(i)) || {}).n || "—" : "—");
  const a = nm(lv.fromSurah) + (lv.fromAyah ? " " + toArabicDigits(lv.fromAyah) : "");
  if (!lv.toSurah) return "من " + a;
  const b = nm(lv.toSurah) + (lv.toAyah ? " " + toArabicDigits(lv.toAyah) : "");
  return a + " ← " + b;
}

/* خططُ المستوى ثم طلابُها */
function lvPlansOf(lv) {
  if (!lv) return [];
  return (cur("plans") || []).filter(pl => pl &&
    (String(pl.levelId) === String(lv.id) ||
     (!pl.levelId && lv.name && String(pl.level) === String(lv.name))));
}

function lvStudentsOf(lv) {
  const plans = lvPlansOf(lv);
  const ids = {};
  plans.forEach(pl => { ids[String(pl.studentId)] = pl; });
  return (cur("students") || [])
    .filter(st => ids[String(st.id)])
    .map(st => ({ st: st, plan: ids[String(st.id)] }));
}

window.lvDetail = function (lvId) {
  const lv = (cur("levels") || []).find(x => String(x.id) === String(lvId));
  if (!lv) return;
  const rows = lvStudentsOf(lv);
  const prog = (cur("programs") || []).find(x => String(x.id) === String(lv.programId));
  const tr = (lvTransition(lv)) || {};

  const done = rows.filter(r => planPctOf(r.plan, r.st) >= 100).length;
  const avg = rows.length
    ? Math.round(rows.reduce((a, r) => a + planPctOf(r.plan, r.st), 0) / rows.length)
    : 0;

  openModal("المستوى: " + (lv.name || "—"),
    (prog ? prog.name + " — " : "") + lvRangeText(lv),
    `<div class="form-grid">
      <div class="field"><label>الترتيب</label><input value="${toArabicDigits(Number(lv.order) || 0)}" readonly></div>
      <div class="field"><label>النطاق</label><input value="${esc(lvRangeText(lv))}" readonly></div>
      <div class="field"><label>الانتقال منه</label><input value="${esc(tr.h || "—")}" readonly></div>
      <div class="field"><label>حدّ الاعتماد</label><input value="${toArabicDigits(Number(lv.passMark) || 0)}" readonly></div>
      <div class="field"><label>عدد الطلاب</label><input value="${toArabicDigits(rows.length)}" readonly></div>
      <div class="field"><label>متوسط الإنجاز</label><input value="${toArabicDigits(avg)}%" readonly></div>
    </div>

    <div class="section-head" style="margin-top:16px">
      <h3>طلاب المستوى</h3>
      <span class="badge b-gray">${toArabicDigits(done)} أتمّوه</span></div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>الطالب</th><th>الحلقة</th><th>المعلم</th><th>الموضع</th><th>الإنجاز</th><th>الحالة</th></tr></thead>
      <tbody>${rows.length ? rows.map(r => {
        const pr = planPctOf(r.plan, r.st);
        return `<tr>
          <td class="pt-name">${esc(r.st.name || "—")}</td>
          <td class="${r.st.circle ? "" : "pt-muted"}">${esc(r.st.circle || "بلا حلقة")}</td>
          <td class="${stuLinkName(r.st).teacher ? "" : "pt-muted"}">${esc(stuLinkName(r.st).teacher || "بلا معلم")}</td>
          <td class="pt-num">${esc(r.plan.current || "—")}</td>
          <td style="min-width:120px">${progressRow(pr)}</td>
          <td>${statusBadge(r.plan.status || r.st.status || "نشط")}</td>
        </tr>`;
      }).join("")
      : `<tr><td colspan="6" class="rep-empty">لا طلاب في هذا المستوى بعد.</td></tr>`}</tbody>
    </table></div></div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);

  requestAnimationFrame(() => {
    document.querySelectorAll(".modal .progress > span[data-pct]").forEach(sp => {
      sp.style.width = (sp.dataset.pct || 0) + "%";
    });
  });
};

/* =========================================================================
   صفحة البرنامج — ملءَ الشاشة لا نافذةً ضيّقة
   -------------------------------------------------------------------------
   كانت نافذةً صغيرةً تعرض ثلاثةَ أرقامٍ وقائمةَ أسماء. والبرنامجُ أكبرُ من
   ذلك: مستوياتُه ونطاقُ كلٍّ منها وطلابُه وأين بلغوا. فصارت صفحةً كاملةً
   ببطاقاتٍ في أعلاها وجدولين تحتها، تُغلق بزرِّ رجوع.

   تُبنى على .sp-page نفسِها التي تملأ الشاشة في بطاقة الطالب — فلا تنسيقَ
   ثانٍ يُصان ولا سلوكَ يختلف بين شاشةٍ وأخرى.
   ========================================================================= */
/* =========================================================================
   بيانات البرنامج — حقولٌ حيّةٌ لا نصٌّ معروض
   -------------------------------------------------------------------------
   كانت الأربعةُ صناديقَ قراءةٍ فقط، وتعديلُها يستلزم فتحَ نموذج البرنامج.
   صارت تُضبط في مكانها وتُحفظ فور تغييرها. والقوائمُ هي قوائمُ النموذج
   نفسُها (PRG_SCOPES و LV_TRANSITIONS و REPEAT_MODES و PRG_SESSIONS)
   والمفاتيحُ المكتوبةُ هي مفاتيحُه — فلا تختلف شاشتان في معنى حقل.
   والبرامجُ المثبَّتة من النظام تبقى للعرض.
   ========================================================================= */
function prgLiveFields(p2, sess) {
  const pid = String(p2.id);
  const sel = (label, id, opts, curk, hint) => `
    <div class="sp-field"><label for="${id}">${esc(label)}</label>
      <select id="${id}" class="sp-sel" onchange="window.prgLiveSet('${jsAttr(pid)}','${jsAttr(id)}')">
        ${opts.map(o => `<option value="${esc(o.k)}"${String(o.k) === String(curk)
          ? " selected" : ""}>${esc(o.h)}</option>`).join("")}
      </select>${hint ? `<small class="muted" style="font-size:11px">${esc(hint)}</small>` : ""}</div>`;

  const scopes = typeof PRG_SCOPES !== "undefined" ? PRG_SCOPES : [];
  const trans  = typeof LV_TRANS_SHOWN !== "undefined" ? LV_TRANS_SHOWN : [];
  const reps   = typeof REPEAT_MODES !== "undefined" ? REPEAT_MODES : [];
  const days   = typeof PRG_SESSIONS !== "undefined" ? PRG_SESSIONS : [];
  const on     = Array.isArray(sess) ? sess : [];

  return `
    ${sel("النطاق", "pgvScope", scopes, p2.scopeKind || "closed", "المفتوحُ يمضي حتى يوقفه المشرف")}
    ${sel("الانتقال بين المستويات", "pgvTrans", trans, p2.defTransition || "approve",
          "افتراضٌ للمستويات الجديدة")}
    ${sel("كيفية حساب المراجعة", "pgvRevCalc",
          typeof PRG_REVIEW_CALC !== "undefined" ? PRG_REVIEW_CALC : [],
          p2.reviewCalc || "cumulative", "")}
    ${sel("ما بقي من الواجب", "pgvLeft",
          typeof PRG_LEFTOVER !== "undefined" ? PRG_LEFTOVER : [],
          p2.leftover || "carry", "الأوجهُ التي لم تُسمَّع: تُلاحَق أم تسقط")}
    <div class="sp-field"><label for="pgvRepMode">التكرار</label>
      <div class="prgv-rep">
        <select id="pgvRepMode" class="sp-sel"
          onchange="window.prgLiveSet('${jsAttr(pid)}','pgvRepMode')">
          ${reps.map(m => `<option value="${esc(m.k)}"${String(p2.repeatMode || "") === String(m.k)
            ? " selected" : ""}>${esc(m.h)}</option>`).join("")}
        </select>
        <input id="pgvRepTimes" type="number" min="1" max="10" dir="ltr"
          value="${esc(Number(p2.repeatTimes) || 1)}"
          onchange="window.prgLiveSet('${jsAttr(pid)}','pgvRepTimes')">
      </div></div>`;
  /* «الفترات اليومية» نُقلت من هنا إلى بطاقة «الإعدادات العامة» أدناه
     (prgGeneralCardHtml) — فهي إعدادٌ عامٌّ لكلّ المستويات لا بيانَ برنامج.
     المفتاحُ والمعرّفُ والدالّةُ كما هي: sessions و pgvSessions و prgLiveSess. */
}

/* الحفظُ فورَ التغيير — بالمفاتيح نفسِها التي يكتبها نموذجُ البرنامج */
window.prgLiveSet = function (pid, id) {
  const rec = (DB.programs || []).find(x => String(x.id) === String(pid));
  const el = document.getElementById(id);
  if (!rec || !el) return;
  const v = String(el.value || "");
  if (id === "pgvScope")         rec.scopeKind = v;
  else if (id === "pgvTrans")    rec.defTransition = v;
  else if (id === "pgvRepMode")  rec.repeatMode = v;
  else if (id === "pgvRepTimes") rec.repeatTimes = Math.min(10, Math.max(1, Number(v) || 1));
  else if (id === "pgvRevCalc")  rec.reviewCalc = v;
  else if (id === "pgvLeft")     rec.leftover = v;
  else return;
  if (id === "pgvRepTimes") { const n = document.getElementById("pgvRepTimes");
    if (n) n.value = rec.repeatTimes; }
  Promise.resolve(persistSet("programs", rec)).then(function (okv) {
    if (okv !== false) showToast("حُفظ", "success");
  });
};

window.prgLiveSess = function (pid, btn) {
  const rec = (DB.programs || []).find(x => String(x.id) === String(pid));
  if (!rec || !btn) return;
  btn.classList.toggle("on");
  rec.sessions = [].slice.call(document.querySelectorAll("#pgvSessions .prg-sess.on"))
    .map(b => b.getAttribute("data-s"));
  Promise.resolve(persistSet("programs", rec)).then(function (okv) {
    if (okv !== false) showToast("حُفظت الفترات اليومية", "success");
  });
};

/* =========================================================================
   الإعداداتُ العامة — واحدةٌ للبرنامج كلِّه لا تُخصَّص في مستوى
   -------------------------------------------------------------------------
   ستّةٌ تسري على كلّ المستويات: درجةُ الالتزام وتقييمُ الأداء (بطاقةُ
   الخصم)، وألوانُ كلّ واجبٍ في المصحف والمنعُ البرمجيُّ (بطاقةُ
   الواجبات)، وفتراتُ البرنامج، والشرطُ اليوميُّ للتجاوز.
   الأربعةُ الأولى كانت مبثوثةً بلا بيانٍ أنّها عامة، والفتراتُ كانت في
   «بيانات البرنامج»، والشرطُ اليوميُّ لم يكن موجوداً. تُجمع هنا معلَّمةً،
   ولا يعرضها رأسُ المستوى فلا تُخصَّص لواحدٍ دون غيره.
   ========================================================================= */
const PRG_DAILY_FAIL = [
  { k: "block",  h: "لا يتجاوز — يُعاد واجبُ اليوم غداً" },
  { k: "deduct", h: "يتجاوز ويُخصم من درجة الالتزام" },
  { k: "warn",   h: "يتجاوز ويُنبَّه المشرف" }
];

function prgDailyOf(p2) {
  const d = (p2 && p2.dailyPass) || {};
  return {
    minScore:  d.minScore  === undefined || d.minScore  === null ? 7 : Number(d.minScore),
    maxErrors: d.maxErrors === undefined || d.maxErrors === null ? 3 : Number(d.maxErrors),
    allDuties: d.allDuties !== false,
    onFail:    d.onFail || "block"
  };
}

function prgGeneralCardHtml(p2) {
  if (!p2 || p2.system === true) return "";
  const pid = jsAttr(String(p2.id));
  const g = prgDailyOf(p2);
  const on = prgSessionsOf(p2);

  /* كانت بطاقةً في متن الصفحة؛ صارت تُفتح بزرِّ الإعدادات في رأس اللوحة
     إلى جوار زرَّي التعديل والإغلاق. المحتوى والمفاتيحُ كما هي. */
  return `<div id="prgGenCard">
    <div class="pgen-box">
      <div class="pgen-h">${ic("calendar", 15)} فترات البرنامج</div>
      <div class="prg-sessions" id="pgvSessions">
        ${PRG_SESSIONS.map(n => `<button type="button" data-s="${esc(n)}"
          class="prg-sess${on.indexOf(n) > -1 ? " on" : ""}"
          onclick="window.prgLiveSess('${pid}',this)">${esc(n)}</button>`).join("")}
      </div>
      <small class="muted">مواعيدُ انعقاد الحلقة في البرنامج كلِّه — ولكلّ واجبٍ أن يقتصر على بعضها</small>
    </div>

    <div class="pgen-box">
      <div class="pgen-h">${ic("checkCircle", 15)} الشرط اليومي للتجاوز</div>
      <p class="pgen-sub">ما يجب أن يبلغه الطالبُ في يومه ليُنتقل به إلى ما بعده</p>
      <div class="pgen-grid">
        <div class="pdu-f"><label>أقلّ درجة (من ١٠)</label>
          <input id="pgenScore" type="number" min="0" max="10" dir="ltr" value="${esc(g.minScore)}"
            onchange="window.prgDailySet('${pid}','minScore',this.value)"></div>
        <div class="pdu-f"><label>أقصى أخطاء مسموحة</label>
          <input id="pgenErr" type="number" min="0" max="50" dir="ltr" value="${esc(g.maxErrors)}"
            onchange="window.prgDailySet('${pid}','maxErrors',this.value)"></div>
        <div class="pdu-f"><label>إن لم يُستوفَ الشرط</label>
          <select id="pgenFail" onchange="window.prgDailySet('${pid}','onFail',this.value)">
            ${PRG_DAILY_FAIL.map(x => `<option value="${esc(x.k)}"${g.onFail === x.k
              ? " selected" : ""}>${esc(x.h)}</option>`).join("")}
          </select></div>
        <label class="pdu-chk pgen-chk"><input type="checkbox" id="pgenAll"${g.allDuties ? " checked" : ""}
          onchange="window.prgDailySet('${pid}','allDuties',this.checked)">
          <span>يشترط إتمامَ واجبات اليوم كلِّها</span></label>
      </div>
    </div>

    <div class="pgen-box pgen-links">
      <div class="pgen-h">${ic("info", 15)} وبقيةُ العامّ في صفحة البرنامج</div>
      <div class="pgen-bits">
        <span class="pil-bit">درجة الالتزام</span>
        <span class="pil-bit">تقييم الأداء</span>
        <span class="pil-bit">ألوان كل واجب في المصحف</span>
        <span class="pil-bit">المنع البرمجي</span>
      </div>
      <small class="muted">الأوّلان في «درجة الالتزام وتقييم الأداء»، والآخران في «واجبات البرنامج» — وكلُّها عامّة</small>
    </div>
  </div>`;
}

/* زرُّ الإعدادات في رأس اللوحة يفتحها — لا تُعرض في متن الصفحة */
window.prgGenOpen = function (pid) {
  const rec = (cur("programs") || []).find(x => String(x.id) === String(pid))
           || (DB.programs || []).find(x => String(x.id) === String(pid));
  if (!rec) return;
  openModal("الإعدادات العامة للبرنامج",
    "تنطبق على كلّ المستويات — لا تُخصَّص في مستوىً دون غيره",
    prgGeneralCardHtml(rec),
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

window.prgDailySet = function (pid, field, v) {
  const rec = prgDutyRec(pid); if (!rec) return;
  const g = prgDailyOf(rec);
  if (field === "minScore")       g.minScore  = Math.min(10, Math.max(0, Number(v) || 0));
  else if (field === "maxErrors") g.maxErrors = Math.min(50, Math.max(0, Number(v) || 0));
  else if (field === "allDuties") g.allDuties = !!v;
  else if (field === "onFail")    g.onFail    = String(v || "block");
  else return;
  rec.dailyPass = g;
  const el = document.getElementById(field === "minScore" ? "pgenScore"
           : field === "maxErrors" ? "pgenErr" : "");
  if (el) el.value = field === "minScore" ? g.minScore : g.maxErrors;
  prgDutyCommit(rec, "حُفظ");
};

/* =========================================================================
   واجبات البرنامج — أربعةٌ أساسيةٌ تُسمّى وتُرتَّب وتُشترط وتُمنع
   -------------------------------------------------------------------------
   كانت أنواعُ الواجبات إعداداً عاماً للنظام كلِّه (dutyTypes)، فلا يملك
   برنامجٌ أن يُسمّي واجبَه ولا أن يُسقطه ولا أن يزيد عليه. تُضبط هنا
   داخل البرنامج نفسِه: الاسمُ واللونُ، والترتيبُ تصاعديٌّ بالألزم،
   والارتباطُ التراتبيُّ («لا يُفتح إلا بعد») والمنعُ البرمجيُّ («يمنع ما
   بعده»)، ونطاقٌ اختياريٌّ لكلِّ واجبٍ يخرج به عن نطاق البرنامج.
   تُحفظ في سجلّ البرنامج (duties) فلا تمسّ الإعدادَ العام.
   ========================================================================= */
const PRG_DUTY_BASE = [
  { k: "hifz",    name: "حفظ جديد", color: "#0f6f72" },
  { k: "review",  name: "مراجعة",   color: "#f59c1a" },
  { k: "tathbit", name: "تثبيت",    color: "#c9a227" }
];
/* «تلاوة» أُزيلت بطلبٍ صريح: لا تُعرض واجباً ولا ركناً. وما حُفظ في
   السجلّات القديمة يبقى كما هو ولا يُمحى — يُستثنى من العرض وحسب. */
const PRG_DUTY_HIDDEN = ["tilawah"];

function prgDutiesOf(p2) {
  const saved = p2 && Array.isArray(p2.duties) && p2.duties.length
    ? p2.duties.filter(d => PRG_DUTY_HIDDEN.indexOf(String(d && d.k)) < 0) : null;
  const list = saved && saved.length
    ? saved.map(d => Object.assign({}, d))
    : PRG_DUTY_BASE.map((d, i) => Object.assign({}, d,
        { order: i + 1, required: true, blocks: false, needsId: "", scope: null }));
  list.forEach((d, i) => {
    if (!d.k) d.k = "d" + Date.now() + i;
    if (!Number(d.order)) d.order = i + 1;
  });
  return list.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}

function prgDutiesCardHtml(p2) {
  if (!p2 || p2.system === true) return "";
  const pid = jsAttr(String(p2.id));
  const list = prgDutiesOf(p2);
  const nameOf = k => { const d = list.find(x => String(x.k) === String(k)); return d ? (d.name || "—") : ""; };

  const rows = list.map((d, i) => {
    const k = jsAttr(String(d.k));
    const sc = d.scope && d.scope.on ? d.scope : null;
    const others = list.filter(x => String(x.k) !== String(d.k));
    return `<div class="pdu-row" data-k="${esc(d.k)}">
      <div class="pdu-top">
        <span class="pdu-n">${toArabicDigits(i + 1)}</span>
        <input type="color" class="pdu-color" value="${esc(d.color || "#888888")}"
          title="لون ملاحظات المصحف لهذا الواجب"
          onchange="window.prgDutySet('${pid}','${k}','color',this.value)">
        <input class="pdu-name" value="${esc(d.name || "")}" placeholder="اسم الواجب"
          onchange="window.prgDutySet('${pid}','${k}','name',this.value)">
        <button type="button" class="row-btn" title="أعلى"
          onclick="window.prgDutyMove('${pid}','${k}',-1)">${ic("arrowUp", 14)}</button>
        <button type="button" class="row-btn" title="أسفل"
          onclick="window.prgDutyMove('${pid}','${k}',1)">${ic("arrowDown", 14)}</button>
        <button type="button" class="row-btn pdu-del" title="حذف"
          onclick="window.prgDutyDel('${pid}','${k}')">${ic("x", 14)}</button>
      </div>
      <div class="pdu-opts">
        <label class="pdu-chk"><input type="checkbox"${d.required !== false ? " checked" : ""}
          onchange="window.prgDutySet('${pid}','${k}','required',this.checked)"><span>إلزامي</span></label>
        <label class="pdu-chk"><input type="checkbox"${d.blocks ? " checked" : ""}
          onchange="window.prgDutySet('${pid}','${k}','blocks',this.checked)"><span>يمنع ما بعده</span></label>
        <div class="pdu-f"><label>لا يُفتح إلا بعد</label>
          <select onchange="window.prgDutySet('${pid}','${k}','needsId',this.value)">
            <option value="">— بلا اشتراط —</option>
            ${others.map(o => `<option value="${esc(o.k)}"${String(d.needsId || "") === String(o.k)
              ? " selected" : ""}>${esc(o.name || "—")}</option>`).join("")}
          </select></div>
        <label class="pdu-chk"><input type="checkbox"${sc ? " checked" : ""}
          onchange="window.prgDutyScope('${pid}','${k}',this.checked)"><span>نطاق خاص</span></label>
      </div>
      <div class="pdu-sched">
        <div class="pdu-schedrow"><label>أيام الواجب</label>
          <div class="pdu-chips">${DOW.map(n => `<button type="button"
            class="prg-sess${(d.days || DOW).indexOf(n) > -1 ? " on" : ""}"
            onclick="window.prgDutyDay('${pid}','${k}','${jsAttr(n)}',this)">${esc(n)}</button>`).join("")}</div></div>
        <div class="pdu-schedrow"><label>فتراته</label>
          <div class="pdu-chips">${PRG_SESSIONS.map(n => `<button type="button"
            class="prg-sess${(d.sess || prgSessionsOf(p2)).indexOf(n) > -1 ? " on" : ""}"
            onclick="window.prgDutySess('${pid}','${k}','${jsAttr(n)}',this)">${esc(n)}</button>`).join("")}</div></div>
      </div>
      ${sc ? `<div class="pdu-scope">
        <div class="pdu-f"><label>يبدأ من</label>
          <select data-lvbsur="1" onfocus="window.lvbFillSur(this)"
            onchange="window.prgDutySet('${pid}','${k}','scopeFrom',this.value)">
            <option value="${esc(sc.fromS || 1)}" selected>${esc(lvbSurahName(sc.fromS || 1))}</option>
          </select></div>
        <div class="pdu-f"><label>ينتهي بـ</label>
          <select data-lvbsur="1" onfocus="window.lvbFillSur(this)"
            onchange="window.prgDutySet('${pid}','${k}','scopeTo',this.value)">
            <option value="${esc(sc.toS || 114)}" selected>${esc(lvbSurahName(sc.toS || 114))}</option>
          </select></div>
      </div>` : ""}
    </div>`;
  }).join("");

  return `<section class="sp-card sp-wide2" id="prgDutiesCard">
    <div class="sp-cardhead">${ic("doc", 17)}
      <div><h3>واجبات البرنامج</h3>
        <p>الترتيبُ تصاعديٌّ بالألزم — يُسمّى الواجبُ ويُحذف ويُزاد عليه</p></div>
      <span class="pgen-tag">عامّ لكلّ المستويات</span>
      <span class="sp-count">${toArabicDigits(list.length)}</span></div>
    <div class="pdu-wrap">${rows}</div>
    <div class="pdu-foot">
      <button type="button" class="btn btn-soft btn-sm"
        onclick="window.prgDutyAdd('${pid}')">${ic("plus", 14)} إضافة واجب</button>
      <small class="muted">اللونُ هو لونُ ملاحظات المصحف لهذا الواجب</small>
    </div>
  </section>`;
}

function prgDutyRec(pid) {
  return (DB.programs || []).find(x => String(x.id) === String(pid)) || null;
}

function prgDutyCommit(rec, msg) {
  Promise.resolve(persistSet("programs", rec)).then(function (okv) {
    if (okv !== false && msg) showToast(msg, "success");
  });
}

function prgDutyRedraw(pid) {
  const rec = prgDutyRec(pid);
  const sec = document.getElementById("prgDutiesCard");
  if (!rec || !sec) return;
  const box = document.createElement("div");
  box.innerHTML = prgDutiesCardHtml(rec);
  const fresh = box.firstElementChild;
  if (fresh) { sec.parentNode.replaceChild(fresh, sec); prgvFolds(); }
}

window.prgDutySet = function (pid, k, field, v) {
  const rec = prgDutyRec(pid); if (!rec) return;
  const list = prgDutiesOf(rec);
  const d = list.find(x => String(x.k) === String(k)); if (!d) return;
  if (field === "name")          d.name = String(v || "").trim() || d.name;
  else if (field === "color")    d.color = String(v || "");
  else if (field === "required") d.required = !!v;
  else if (field === "blocks")   d.blocks = !!v;
  else if (field === "needsId")  d.needsId = String(v || "");
  else if (field === "scopeFrom") { d.scope = d.scope || { on: true }; d.scope.fromS = Number(v) || 1; }
  else if (field === "scopeTo")   { d.scope = d.scope || { on: true }; d.scope.toS = Number(v) || 114; }
  else return;
  rec.duties = list;
  prgDutyCommit(rec, "حُفظ");
  if (field === "name") prgDutyRedraw(pid);   /* الاشتراطُ يعرض الاسمَ الجديد */
};

/* جدولةُ أيام الواجب وفتراته — لكلِّ واجبٍ أيامُه لا أيامُ البرنامج وحدها */
window.prgDutyDay = function (pid, k, day, btn) {
  const rec = prgDutyRec(pid); if (!rec) return;
  const list = prgDutiesOf(rec);
  const d = list.find(x => String(x.k) === String(k)); if (!d) return;
  const cur2 = Array.isArray(d.days) ? d.days.slice() : DOW.slice();
  const i = cur2.indexOf(day);
  if (i > -1) cur2.splice(i, 1); else cur2.push(day);
  d.days = DOW.filter(n => cur2.indexOf(n) > -1);
  if (btn) btn.classList.toggle("on", d.days.indexOf(day) > -1);
  rec.duties = list;
  prgDutyCommit(rec, "");
};

window.prgDutySess = function (pid, k, name, btn) {
  const rec = prgDutyRec(pid); if (!rec) return;
  const list = prgDutiesOf(rec);
  const d = list.find(x => String(x.k) === String(k)); if (!d) return;
  const cur2 = Array.isArray(d.sess) ? d.sess.slice() : prgSessionsOf(rec).slice();
  const i = cur2.indexOf(name);
  if (i > -1) cur2.splice(i, 1); else cur2.push(name);
  d.sess = PRG_SESSIONS.filter(n => cur2.indexOf(n) > -1);
  if (btn) btn.classList.toggle("on", d.sess.indexOf(name) > -1);
  rec.duties = list;
  prgDutyCommit(rec, "");
};

window.prgDutyScope = function (pid, k, on) {
  const rec = prgDutyRec(pid); if (!rec) return;
  const list = prgDutiesOf(rec);
  const d = list.find(x => String(x.k) === String(k)); if (!d) return;
  d.scope = on ? { on: true, fromS: (d.scope && d.scope.fromS) || 1, toS: (d.scope && d.scope.toS) || 114 } : null;
  rec.duties = list;
  prgDutyCommit(rec, "");
  prgDutyRedraw(pid);
};

window.prgDutyMove = function (pid, k, dir) {
  const rec = prgDutyRec(pid); if (!rec) return;
  const list = prgDutiesOf(rec);
  const i = list.findIndex(x => String(x.k) === String(k));
  const j = i + (Number(dir) || 0);
  if (i < 0 || j < 0 || j >= list.length) return;
  const t = list[i]; list[i] = list[j]; list[j] = t;
  list.forEach((x, n) => { x.order = n + 1; });
  rec.duties = list;
  prgDutyCommit(rec, "");
  prgDutyRedraw(pid);
};

window.prgDutyDel = function (pid, k) {
  const rec = prgDutyRec(pid); if (!rec) return;
  const all = prgDutiesOf(rec);
  const list = all.filter(x => String(x.k) !== String(k));
  if (!list.length) { showToast("لا بدّ من واجبٍ واحدٍ على الأقل", "warn"); return; }
  const nm = (all.find(x => String(x.k) === String(k)) || {}).name || "هذا الواجب";
  if (!needDelOk("الواجب «" + nm + "»",
    function () { window.prgDutyDel(pid, k); })) return;
  /* الاشتراطُ على واجبٍ محذوف يُسقط، وإلا بقي واجبٌ لا يُفتح أبداً */
  list.forEach(x => { if (String(x.needsId) === String(k)) x.needsId = ""; });
  list.forEach((x, n) => { x.order = n + 1; });
  rec.duties = list;
  prgDutyCommit(rec, "حُذف الواجب");
  prgDutyRedraw(pid);
};

window.prgDutyAdd = function (pid) {
  const rec = prgDutyRec(pid); if (!rec) return;
  const list = prgDutiesOf(rec);
  list.push({ k: "d" + Date.now(), name: "واجب جديد", color: "#8a8f98",
              order: list.length + 1, required: true, blocks: false, needsId: "", scope: null });
  rec.duties = list;
  prgDutyCommit(rec, "أُضيف واجب");
  prgDutyRedraw(pid);
};

/* =========================================================================
   طيُّ بطاقات صفحة البرنامج — سهمٌ يفتح التفاصيل ويغلقها
   -------------------------------------------------------------------------
   الصفحةُ صارت طويلة: بيانات، وواجبات، ودرجة التزام، ومستويات، وطلاب.
   يُضاف سهمٌ إلى رأس كلّ بطاقة، والبطاقاتُ مطويّةٌ ابتداءً إلا المستويات
   — فهي موضعُ العمل. والحالةُ تُحفظ في الجلسة فلا يُعاد الفتحُ مع كلّ
   إعادة رسم. الإضافةُ بعد الرسم لا داخلَه، فتشمل كلَّ بطاقةٍ دون أن
   تُعدَّل الدوالُّ التي تبنيها.
   ========================================================================= */
const PRGV_FOLD = {};          /* المفتاح → مطويّ؟ */
function prgvKey(sec) {
  if (sec.id) return sec.id;
  if (sec.classList.contains("lvb-sec")) return "lvbSec";
  const h = sec.querySelector(".sp-cardhead h3");
  return h ? "h:" + (h.textContent || "").trim() : "";
}

window.prgvFold = function (key, btn) {
  const sec = btn && btn.closest(".sp-card"); if (!sec) return;
  const on = !sec.classList.contains("folded");
  sec.classList.toggle("folded", on);
  btn.classList.toggle("on", !on);
  PRGV_FOLD[key] = on;
};

function prgvFolds() {
  const root = document.getElementById("panelRoot"); if (!root) return;
  [].slice.call(root.querySelectorAll(".sp-card")).forEach(function (sec) {
    const head = sec.querySelector(".sp-cardhead"); if (!head) return;
    const key = prgvKey(sec); if (!key) return;
    if (PRGV_FOLD[key] === undefined) PRGV_FOLD[key] = key !== "lvbSec";
    let btn = head.querySelector(".prgv-fold");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.className = "prgv-fold";
      btn.title = "إظهار التفاصيل أو إخفاؤها";
      btn.innerHTML = ic("arrowUp", 15);
      btn.setAttribute("onclick", "window.prgvFold('" + jsAttr(key) + "',this)");
      head.appendChild(btn);
    }
    sec.classList.toggle("folded", !!PRGV_FOLD[key]);
    btn.classList.toggle("on", !PRGV_FOLD[key]);
  });
}

/* عددا المستويات والطلاب في الجدول: يُضغطان فيُفتح البرنامجُ على بطاقتهما
   — كانا رقمين لا يُنقر عليهما، والصفُّ كلُّه يفتح الصفحةَ من أعلاها. */
window.lvlViewAt = function (id, what) {
  window.lvlView(id);
  setTimeout(function () {
    const head = what === "students" ? "طلاب البرنامج" : "المستويات";
    const sec = [].slice.call(document.querySelectorAll("#panelRoot .sp-card"))
      .find(function (x) {
        const h = x.querySelector(".sp-cardhead h3");
        return h && h.textContent.trim() === head;
      });
    if (!sec) return;
    const btn = sec.querySelector(".prgv-fold");
    if (sec.classList.contains("folded") && btn) btn.click();
    try { sec.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
  }, 80);
};

window.lvlView = function (id) {
  const p2 = cur("programs").find(x => String(x.id) === String(id)) ||
             sysPrograms().find(x => String(x.id) === String(id));
  if (!p2) return;

  const fixed = p2.system === true;
  const lvls  = (cur("levels") || [])
    .filter(x => String(x.programId) === String(id))
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  const studs = prgStudentRows(p2);

  const avg = studs.length
    ? Math.round(studs.reduce((a, r) => a + planPctOf(r.plan, r.st), 0) / studs.length) : 0;
  const done = studs.filter(r => planPctOf(r.plan, r.st) >= 100).length;

  const stat = (label, value, sub, icon) => `
    <div class="sp-stat">
      <div class="sp-stat-top"><span>${esc(label)}</span>${ic(icon, 16)}</div>
      <strong>${value}</strong>${sub ? `<div class="sp-stat-sub">${sub}</div>` : ""}
    </div>`;

  const info = (k, v) => `<div class="sp-field"><label>${esc(k)}</label>
    <div class="sp-ro">${esc(v == null || v === "" ? "—" : String(v))}</div></div>`;

  const sess = (prgSessionsOf(p2));
  const tr = (typeof LV_TRANSITIONS !== "undefined"
    ? (LV_TRANSITIONS.find(x => x.k === (p2.defTransition || "approve")) || {}).h : "") || "—";

  openPanel(`<div class="panel-back" data-action="close-panel"></div>
    <aside class="side-panel sp-page" data-stop>
      <div class="sp-head">
        <div class="sp-id">
          <div class="avatar sp-avatar">${ic("book", 24)}</div>
          <div class="sp-idtext">
            <h2>${esc(p2.name || "البرنامج")}</h2>
            <div class="sp-chips">
              <span class="sp-chip">${esc(p2.type || "برنامج قرآني")}</span>
              <span class="sp-chip">${esc(p2.owner || "—")}</span>
              ${fixed ? `<span class="sp-chip">مثبَّت من النظام</span>` : ""}
              ${statusBadge(p2.status || "فعال")}
            </div>
          </div>
        </div>
        <div class="sp-acts">
          ${fixed && isTopAdmin() ? `<button class="sp-act" title="إعداد الأركان"
            onclick="window.sysPrgSetup('${jsAttr(p2.id)}')">${ic("settings", 17)}</button>` : ""}
          ${/* زرُّ «تعديل البرنامج» أُزيل من الرأس بطلبٍ صريح: لم يبقَ إلا
               الإعداداتُ والإغلاق. والتعديلُ نفسُه باقٍ في جدول البرامج
               (زرُّ القلم في صفّ البرنامج → window.prgForm) */ ""}
          ${/* زرُّ الإعدادات أُزيل من الرأس بطلبٍ صريح؛ «الإعدادات العامة»
               عادت بطاقةً في المتن ولها سهمُ طيّ كبقيّة البطاقات، ودالّةُ
               window.prgGenOpen باقيةٌ تفتحها نافذةً عند الحاجة. */ ""}
          <button class="modal-close" data-action="close-panel">${ic("x", 18)}</button>
        </div>
      </div>

      <div class="panel-body sp-body">
        <div class="sp-stats sp-wide2">
          ${stat("المستويات", toArabicDigits(lvls.length || lvlCount(id)), "", "layers")}
          ${stat("الطلاب", toArabicDigits(studs.length), toArabicDigits(done) + " أتمّوا", "users")}
          ${stat("متوسط الإنجاز", avg + "%", `<div class="progress green"><span data-pct="${avg}"></span></div>`, "graph")}
          ${stat("الوحدة", esc(p2.unit || "—"), esc(p2.direction || ""), "flag")}
        </div>

        <section class="sp-card sp-wide2">
          <div class="sp-cardhead">${ic("info", 17)}
            <div><h3>بيانات البرنامج</h3><p>ما ضُبط له ويُورَّث لما تحته</p></div></div>
          <div class="sp-grid">${fixed ? `
            ${info("النطاق", p2.scopeKind === "open" ? "مفتوح" : "محدَّد النطاق")}
            ${info("الانتقال بين المستويات", tr)}
            ${info("التكرار", p2.repeatMode ? (p2.repeatMode + " × " + (p2.repeatTimes || 1)) : "—")}
            ${info("الفترات اليومية", sess.length ? sess.join(" · ") : "—")}`
            : prgLiveFields(p2, sess)}
          </div>
        </section>

        ${/* «الإعدادات العامة» أُزيلت من الصفحة بطلبٍ صريح. الفتراتُ اليومية
             تبقى في نموذج البرنامج (pgSessions)، والشرطُ اليوميّ للتجاوز
             محفوظٌ في السجلّ (dailyPass) ولم يُمسّ. */ ""}
        ${prgDutiesCardHtml(p2)}

        ${fixed && String(p2.id) !== SARD_ID ? "" : dedCardHtml(p2)}

        ${fixed ? (function () {
          /* الإعدادُ المحفوظ يُعرض في صفحة البرنامج: ضبطَه المشرفُ مرّةً
             فيجب أن يراه حين يفتح البرنامج، لا أن يفتح شاشةَ الإعداد
             ليتذكّر ما اختار. القيمُ من settings.sysPrgCfg نفسِها. */
          const c = sysPrgCfg(p2.id);
          const sur = i => (typeof QSURAHS !== "undefined" && QSURAHS
            ? (QSURAHS.find(x => x.i === Number(i)) || {}).n || "" : "");
          const fail = k => ((typeof SYS_ONFAIL !== "undefined" ? SYS_ONFAIL : [])
            .find(x => x.k === k) || {}).h || "—";

          const cards = String(p2.id) === SARD_ID
            ? (function () {
                const v = c.pillars.sard || {};
                return `<div class="pil-card${v.on === false ? " off" : ""}">
                  <div class="pil-head">
                    <span class="pil-dot" style="background:${esc(v.color || "#7c3aed")}"></span>
                    <strong>${esc(v.name || "السرد")}</strong>
                    <span class="lv-pill ${v.on === false ? "off" : "on"}"><i></i>${v.on === false ? "موقوف" : "مفعَّل"}</span>
                  </div>
                  <div class="pil-bits">
                    <span class="pil-bit">الاجتياز: ${toArabicDigits(Number(v.pass) || 0)} من ١٠</span>
                    <span class="pil-bit">إن لم يجتز: ${esc(fail(v.onFail || "repeat"))}</span>
                    <span class="pil-bit">${c.onEnd === "auto"
                      ? "عند الانتهاء: ينتقل تلقائياً إلى " + esc(c.nextProgram || "—")
                      : "عند الانتهاء: طلب اختبار يدويّ"}</span>
                  </div></div>`;
              })()
            : sysAllPillars().map(x => {
                /* كان العرضُ على الأركان الأربعة الأصول، فلا تظهر الأركانُ
                   المتفرّعةُ ولو فُعِّلت، ولا يظهر نوعُ الكمية ولا اتّجاهُ
                   المراجعة. كلُّ ركنٍ كيانٌ قائمٌ فيُعرض بكلّ ما ضُبط له. */
                const base = SYS_PILLARS.find(y => y.k === x.k) || {};
                const v = c.pillars[x.k] || {};
                const has = f => (x.fields || []).indexOf(f) > -1;
                return `<div class="pil-card${v.on === false ? " off" : ""}">
                  <div class="pil-head">
                    <span class="pil-dot" style="background:${esc(v.color || base.color || "#8aa0a1")}"></span>
                    <strong>${esc(v.name || x.base || base.name || x.k)}</strong>
                    <span class="lv-pill ${v.on === false ? "off" : "on"}"><i></i>${v.on === false ? "موقوف" : "مفعَّل"}</span>
                  </div>
                  <div class="pil-bits">
                    ${has("qtyType") ? `<span class="pil-bit">نوع الكمية: ${esc(v.qtyType || "—")}</span>` : ""}
                    ${has("qty")     ? `<span class="pil-bit">الكمية: ${esc(v.qty || "غير محدَّدة")}</span>` : ""}
                    ${has("qtyNum")  ? `<span class="pil-bit">الكمية: ${toArabicDigits(Number(v.qtyNum) || 0)}</span>` : ""}
                    ${has("lessons") ? `<span class="pil-bit">الدروس: ${toArabicDigits(Number(v.lessons) || 0)}</span>` : ""}
                    ${has("dir")     ? `<span class="pil-bit">الاتجاه: ${esc(v.dir || "—")}</span>` : ""}
                    ${has("dirRev")  ? `<span class="pil-bit">الاتجاه: ${esc(v.dirRev || "—")}</span>` : ""}
                    ${has("start")   ? `<span class="pil-bit">البداية: ${esc(sur(v.start) || "غير محدَّدة")}</span>` : ""}
                    <span class="pil-bit">الاجتياز: ${toArabicDigits(Number(v.pass) || 0)} من ١٠</span>
                    <span class="pil-bit">إن لم يجتز: ${esc(fail(v.onFail || "repeat"))}</span>
                  </div></div>`;
              }).join("");

          const commitH = ((typeof SYS_COMMIT !== "undefined" ? SYS_COMMIT : [])
            .find(x => x.k === c.commit) || {}).h || "—";

          return `<section class="sp-card sp-wide2">
            <div class="sp-cardhead">${ic("check", 17)}
              <div><h3>الأركان المضبوطة</h3><p>ما اخترتَه في خيارات هذا البرنامج</p></div>
              ${isTopAdmin() ? `<button class="btn btn-soft btn-sm"
                onclick="window.sysPrgSetup('${jsAttr(p2.id)}')">${ic("settings", 15)} تعديل الخيارات</button>` : ""}</div>
            <div class="pil-grid">${cards}</div>
            ${String(p2.id) === SARD_ID ? "" :
              `<div class="pil-commit">حالة الالتزام: <strong>${esc(commitH)}</strong></div>`}
          </section>`;
        })() : ""}

        ${fixed ? `<section class="sp-card sp-wide2" data-lvprog="${esc(p2.id)}">
          <div class="sp-cardhead">${ic("layers", 17)}
            <div><h3>المستويات</h3><p>النطاق القرآني لكلٍّ وعدد طلابه</p></div>
            <span class="sp-count">${toArabicDigits(lvls.length)}</span></div>
          ${lvls.length ? `<div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
            <thead><tr><th>#</th><th>المستوى</th><th>النطاق</th><th>الانتقال</th><th>الطلاب</th><th></th></tr></thead>
            <tbody>${lvls.map((lv, n) => `<tr>
              <td class="pt-num">${toArabicDigits(n + 1)}</td>
              <td class="pt-name">${esc(lv.name || "—")}</td>
              <td>${esc(lvRangeText(lv))}</td>
              <td>${esc(((lvTransition(lv)) || {}).h || "—")}</td>
              <td class="pt-num">${toArabicDigits(lvStudentsOf(lv).length)}</td>
              <td><button class="btn btn-ghost btn-sm"
                onclick="window.lvDetail('${jsAttr(lv.id)}')">التفاصيل</button></td>
            </tr>`).join("")}</tbody></table></div></div>`
            : `<div class="qg-empty">لا مستويات مسجَّلة لهذا البرنامج</div>`}
        </section>` : lvbSection(p2.id, lvls)}

        ${/* (٦٥٥) «طلابُ البرنامج» ودرجةُ الالتزام في «الخيارات» لا في التفاصيل — للبرنامج المثبَّت
             (خياراتُه sysPrgSetup / sardSetup). وبرنامجُ المدير بلا لوحة خيارات: يبقيان هنا */ ""}
        ${/* (٦٥٦) السردُ المحفوظ يبقى جدولُه وبطاقتُه في تفاصيله كما كانا — النقلُ إلى الخيارات للخطة الافتراضية */ fixed && String(p2.id) !== SARD_ID ? "" : prgStudentsSection(p2)}

      </div>
    </aside>`);
  prgvFolds();   /* أسهمُ الطيّ تُضاف بعد الرسم لكلّ بطاقة */
};

/* =========================================================================
   درجة الالتزام وتقييم الأداء — آلية الخصم لكل ركن
   -------------------------------------------------------------------------
   تُعرض في صفحة البرنامج: درجةُ الالتزام (متى يُطالَب الطالب بما فاته)،
   وتقييمُ الأداء: «الافتراضي» أو «تخصيص». والتخصيصُ يفتح «آلية الخصم»
   بثلاثة أركان (حفظ · مراجعة · تلاوة)، لكلٍّ أخطاؤه (تردد · لحن · خطأ)
   ومقدارُ ما يُخصم بكلٍّ، وشروطُ عدم الاجتياز والإجراءُ المترتّب عليه.

     settings.deductCfg/<programId>
     { mode: "default" | "custom",
       pillars: { hifz|review|tilawah: {
         errors:  [{ k, h, cut: "full"|"half"|"quarter" }],
         fail:    { byCount, maxErrors, byScore, minScore },
         actions: { evaluate, notDone, repeat } } } }

   مفتاحٌ مستقلّ لا داخل sysPrgCfg: plSave يكتب sysPrgCfg[pid] كائناً
   جديداً فيسقط منه كلُّ مفتاحٍ لا يعرفه.
   ========================================================================= */
const DED_MIC = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
  stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/></svg>`;

const DED_PILLARS = [
  { k: "hifz",    h: "حفظ",    tone: "g", icon: () => ic("book", 16),    sub: "" },
  { k: "review",  h: "مراجعة", tone: "a", icon: () => ic("refresh", 16), sub: "يشمل التثبيت والمراجعة الإضافية والتراكمية" },
  { k: "tilawah", h: "تلاوة",  tone: "b", icon: () => DED_MIC,           sub: "" }
];

const DED_CUTS = [
  { k: "full",    h: "درجة كاملة", v: 1 },
  { k: "half",    h: "نصف درجة",   v: 0.5 },
  { k: "quarter", h: "ربع درجة",   v: 0.25 }
];

const DED_ERRORS = [
  { k: "taraddud", h: "تردد", cut: "full" },
  { k: "lahn",     h: "لحن",  cut: "half" },
  { k: "khata",    h: "خطأ",  cut: "quarter" }
];

const DED_ACTIONS = [
  { k: "evaluate", h: "يُحتسب التقييم",  d: "يتم رصد تقييم جودة الأداء" },
  { k: "notDone",  h: "لا يُسجّل كمنجز", d: "لا يُحتسب الدرس منجزاً" },
  { k: "repeat",   h: "يُعاد التسميع",   d: "يُطلب منه إعادة التسميع" }
];

/* إعدادُ ركنٍ واحد: المحفوظ فوق الافتراضي، فلا يسقط حقلٌ ناقص */
function dedPillarOf(saved) {
  const s = saved || {};
  const errs = Array.isArray(s.errors) ? s.errors : [];
  const f = s.fail || {}, a = s.actions || {};
  return {
    errors: DED_ERRORS.map(d => {
      const v = errs.find(x => x && x.k === d.k) || {};
      return {
        k: d.k,
        h: String(v.h || "").trim() || d.h,
        cut: DED_CUTS.some(c => c.k === v.cut) ? v.cut : d.cut
      };
    }),
    fail: {
      byCount:   f.byCount === true,
      maxErrors: Number(f.maxErrors) > 0 ? Number(f.maxErrors) : 3,
      byScore:   f.byScore === true,
      minScore:  f.minScore != null && f.minScore !== "" ? Number(f.minScore) : 5
    },
    actions: {
      evaluate: a.evaluate === true,
      notDone:  a.notDone === true,
      repeat:   a.repeat === true
    }
  };
}

/* آليةُ الخصم لبرنامج — تُقرأ من الإعدادات وتسقط على الافتراضي */
function dedCfgOf(pid) {
  const all = (DB.settings || {}).deductCfg || {};
  const saved = all[String(pid)] || {};
  const out = { mode: saved.mode === "custom" ? "custom" : "default", pillars: {} };
  DED_PILLARS.forEach(p => { out.pillars[p.k] = dedPillarOf((saved.pillars || {})[p.k]); });
  return out;
}
window.dedCfgOf = dedCfgOf;

/* درجةُ الالتزام: للمثبَّت من sysPrgCfg (المصدر الذي يقرؤه النظام)،
   ولبرنامج المدير من سجلّ البرنامج نفسِه. */
function dedCommitOf(p2) {
  if (!p2) return "presentAbsent";
  if (isSysProgram(p2.id)) return sysPrgCfg(p2.id).commit || "presentAbsent";
  return p2.commit || "presentAbsent";
}

/* (٦٥٥) درجةُ الالتزام لطالبٍ بعينه: ما اختير له في بطاقته، وإلّا ما في خيارات برنامجه */
function stuCommitOf(st) {
  if (st && st.commit) return String(st.commit);
  let pg = st ? (cur("programs") || []).concat(sysPrograms())
    .find(x => String(x.name) === String(st.program)) : null;
  /* (٧٤٣) طالبُ الخطة الافتراضية (بلا برنامج) كان لا يُوجد له برنامجٌ فيُحسب «حضور وغياب» دائماً،
     مهما ضُبطت درجةُ الالتزام في الخطة. وتُقرأ من خطة مسجد الطالب لا من مسجد مَن يعرض. */
  try {
    if (!pg && st && typeof stuOnDefaultPlan === "function" && stuOnDefaultPlan(st))
      pg = (sysPrograms()).find(x => String(x.id) === "sys_default") || null;
    if (pg && st && typeof planForStudent === "function") return planForStudent(st.id, () => dedCommitOf(pg));
  } catch (e) { console.warn("stuCommitOf:", e); }
  return dedCommitOf(pg);
}
window.stuCommitOf = stuCommitOf;

function dedFindProgram(pid) {
  return (cur("programs") || []).find(x => String(x.id) === String(pid)) ||
         sysPrograms().find(x => String(x.id) === String(pid)) || null;
}

/* إعادة رسم صفحة البرنامج مع حفظ موضع التمرير */
/* زرّا «تقييم الأداء» وملخّصُه داخل لوحة الخطة الافتراضية */
function plDedSeg(pid) {
  const p2 = dedFindProgram(pid);
  if (!p2 || String(pid) === SARD_ID) return "";
  const can = canDedSetup();
  const c = dedCfgOf(pid);
  const j = jsAttr(pid);
  return `<label>تقييم الأداء</label>
    <div class="ded-seg" role="group" aria-label="تقييم الأداء">
      <button type="button" class="ded-segb${c.mode === "default" ? " on" : ""}"${can ? "" : " disabled"}
        onclick="window.dedModeSet('${j}', 'default')">الافتراضي</button>
      <button type="button" class="ded-segb${c.mode === "custom" ? " on" : ""}"${can ? "" : " disabled"}
        onclick="window.dedModeSet('${j}', 'custom')">تخصيص</button>
    </div>
    <div class="ded-note">${c.mode === "custom" ? "آليةُ خصمٍ مخصَّصة — اضغط «تخصيص» لتعديلها" : "يُطبَّق الخصم الافتراضي للنظام على جميع الأركان"}</div>`;
}

function dedRefreshView(pid) {
  /* داخل لوحة الخطة الافتراضية: يُعاد رسمُ القسم وحدَه — إعادةُ رسم
     صفحة البرنامج كانت ستستبدل اللوحةَ وتُضيع ما لم يُحفظ فيها */
  const box = document.getElementById("plDedBox");
  if (box && document.querySelector("#panelRoot .pl-page")) { box.innerHTML = plDedSeg(pid); return; }
  /* (٦٥٧) وفي لوحة «الخيارات» للخطة الافتراضية: البطاقةُ وحدها — لئلا يضيع ما لم يُحفظ من الخيارات */
  const pbox = document.getElementById("poDedBox");
  if (pbox) { pbox.innerHTML = dedCardHtml(dedFindProgram(pid)); return; }
  const body = document.querySelector("#panelRoot .sp-body");
  const top = body ? body.scrollTop : 0;
  if (typeof window.lvlView === "function") window.lvlView(pid);
  const nb = document.querySelector("#panelRoot .sp-body");
  if (nb) nb.scrollTop = top;
}

/* (٧٥٤) طلابُ البرنامج بخططهم: من خطّته (programId أو اسمه)، وفي السرد كذلك من أُسند إليه في سجلّه
   بلا خطة — يُعرض في جدوله ويُعدّ في إحصاءات صفحته. كان منسوخاً في lvlView و prgStudentsSection. */
function prgStudentRows(p2) {
  const id = p2.id;
  const plans = (cur("plans") || []).filter(x => String(x.programId) === String(id) ||
                                                 String(x.program) === String(p2.name));
  const sIds = {}; plans.forEach(pl => { sIds[String(pl.studentId)] = pl; });
  const studs = (cur("students") || []).filter(st => sIds[String(st.id)])
    .map(st => ({ st: st, plan: sIds[String(st.id)] }));
  /* برنامجُ السرد: جدولُ طلابه هو الجدولُ الوحيد — كان جدولٌ ثانٍ أسفلَه («طلاب برنامج السرد»)
     يكرّر الطلابَ بزرّ «إنهاء البرنامج». فيُضمّ إليه من أُسند إلى السرد في سجلّه بلا خطة،
     ويُعرض موضعُه من آخر جلسة سرد، ويُنقل من هنا إلى البرنامج المحدَّد في إعداده */
  const _sard = String(id) === SARD_ID;
  if (_sard && typeof sardStudents === "function") sardStudents().forEach(st => {
    if (!sIds[String(st.id)]) studs.push({ st: st, plan: {} });
  });
  return studs;
}

/* (٦٥٥) جدولُ «طلاب البرنامج» — يُعرض في لوحة خيارات البرنامج المثبَّت، وفي تفاصيل برنامج المدير */
function prgStudentsSection(p2) {
  if (!p2) return "";
  const id = p2.id;
  const studs = prgStudentRows(p2);
  const _sard = String(id) === SARD_ID;
  const _sCfg = _sard && typeof sysPrgCfg === "function" ? sysPrgCfg(SARD_ID) : {};
  const _sardBtn = _sCfg.onEnd === "auto" && _sCfg.nextProgram ? "نقل إلى " + _sCfg.nextProgram : "إنهاء البرنامج";
  /* (السرد) ما يراه المعلّمُ لطالب السرد يُعرض هنا نفسُه: النطاقُ المضبوط في خطته (sardFromS…sardToS)
     والاتجاه، وآخرُ موضعٍ سُرد، وجلساتُ السرد المسجَّلة — كان الجدولُ يعرض المستوى والموضعَ ونسبةَ
     المستوى، وهي فارغةٌ في السرد («بلا مستوى» · «—» · ٠٪) والمعلّمُ يرى بياناتِه كاملة */
  /* أسماءُ السور من الفهرس — يُطلب إن لم يصل بعد، وإلى أن يصل تُعرض السورةُ برقمها */
  if (_sard && !(typeof QSURAHS !== "undefined" && QSURAHS)) {
    try { reciteLoadSurahs(); } catch (e) { console.warn("فهرس السور:", e); }
  }
  const _sur = i => (typeof QSURAHS !== "undefined" && QSURAHS ? (QSURAHS.find(x => x.i === Number(i)) || {}).n : "") || ("سورة " + toArabicDigits(i));
  const _sardRange = pl => {
    const fS = Number(pl && pl.sardFromS) || 0, tS = Number(pl && pl.sardToS) || 0;
    const dir = (sardDirOfPlan(pl) === "forward") ? "من الفاتحة" : "من الناس";
    if (!fS || !tS) return "يحدّده المعلّم · " + dir;
    return _sur(fS) + " " + toArabicDigits(Math.max(1, Number(pl.sardFromA) || 1)) + " ← " +
           _sur(tS) + " " + toArabicDigits(Math.max(1, Number(pl.sardToA) || 1)) + " · " + dir;
  };
  const _sardSess = st => {
    const rows = dbArr("recitations").filter(r => r &&
      String(r.studentId) === String(st.id) && String(r.kind || "") === (typeof SARD_KIND !== "undefined" ? SARD_KIND : "السرد"));
    if (!rows.length) return "لا جلسات بعد";
    const last = rows.map(r => String(r.date || "")).sort().pop();
    return toArabicDigits(rows.length) + " جلسة · آخرها " + toArabicDigits(last);
  };
  const _sardPos = st => {
    const l = sardLast(st.id);
    if (!l || !l.s) return "لم يبدأ بعد";
    const n = _sur(l.s);
    return n + (l.a ? " — آية " + toArabicDigits(l.a) : "");
  };

  return `
        <section class="sp-card sp-wide2 prg-studs">
          <div class="sp-cardhead">${ic("users", 17)}
            <div><h3>طلاب البرنامج</h3><p>مستوى كلٍّ وموضعه وإنجازه</p></div>
            <span class="sp-count">${toArabicDigits(studs.length)}</span></div>
          <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
            <thead><tr><th>الطالب</th><th>الحلقة</th><th>المعلم</th>${_sard
              ? "<th>نطاق السرد</th><th>آخر موضع</th><th>الجلسات</th><th>إجراء</th>"
              : "<th>المستوى</th><th>الموضع</th><th>الإنجاز</th>"}</tr></thead>
            <tbody>${studs.length ? studs.map(r => `<tr>
              <td class="pt-name">${esc(r.st.name || "—")}</td>
              <td class="${r.st.circle ? "" : "pt-muted"}">${esc(r.st.circle || "بلا حلقة")}</td>
              <td class="${stuLinkName(r.st).teacher ? "" : "pt-muted"}">${esc(stuLinkName(r.st).teacher || "بلا معلم")}</td>
              ${_sard ? `<td>${esc(_sardRange(r.plan))}</td>
              <td>${esc(_sardPos(r.st))}</td>
              <td>${esc(_sardSess(r.st))}</td>` : `<td class="${r.plan.level ? "" : "pt-muted"}">${esc(r.plan.level || "بلا مستوى")}</td>
              <td class="pt-num">${esc(r.plan.current || "—")}</td>
              <td style="min-width:130px">${progressRow(planPctOf(r.plan, r.st))}</td>`}
              ${_sard ? `<td><button class="btn btn-soft btn-sm" style="white-space:nowrap"
                onclick="window.sardFinish('${jsAttr(r.st.id)}')">${ic("arrowLeft", 14)} ${esc(_sardBtn)}</button></td>` : ""}
            </tr>`).join("")
            : `<tr><td colspan="${_sard ? 7 : 6}" class="rep-empty">لا طلاب في هذا البرنامج بعد.</td></tr>`}</tbody>
          </table></div></div>
        </section>
`;
}

/* بطاقة «درجة الالتزام وتقييم الأداء» في صفحة البرنامج */
/* =========================================================================
   صلاحيةُ ضبط درجة الالتزام والتقييم
   -------------------------------------------------------------------------
   كانت على مدير النظام وحدَه، فلا يضبطها من يدير المسجد ولا من يشرف على
   حلقاته وهما أعرفُ بطلابه. صارت لثلاثة: مدير النظام، ومدير المسجد،
   والمشرف.
   ========================================================================= */
function canDedSetup() {
  const r = meUser().role || "";
  return isTopAdmin() || r === "mosqueManager" || r === "supervisor";
}
const DED_DENY = "الضبط من صلاحية مدير النظام أو مدير المسجد أو المشرف";

function dedCardHtml(p2) {
  if (!p2 || String(p2.id) === SARD_ID) return "";
  const can = canDedSetup();
  const c = dedCfgOf(p2.id);
  const commit = dedCommitOf(p2);
  const cutH = k => (DED_CUTS.find(x => x.k === k) || {}).h || "—";
  const pid = jsAttr(p2.id);

  const summary = c.mode === "custom"
    ? `<div class="ded-sum">${DED_PILLARS.map(pl => {
        const v = c.pillars[pl.k];
        const conds = [v.fail.byCount ? "عند " + toArabicDigits(v.fail.maxErrors) + " أخطاء" : "",
                       v.fail.byScore ? "أقل من " + toArabicDigits(v.fail.minScore) + " من ١٠" : ""]
                      .filter(Boolean).join(" أو ");
        const acts = DED_ACTIONS.filter(a => v.actions[a.k]).map(a => a.h).join(" · ");
        return `<div class="ded-sum-row">
          <span class="ded-tico t-${pl.tone}">${pl.icon()}</span>
          <strong>${esc(pl.h)}</strong>
          <span class="ded-sum-bits">${v.errors.map(e =>
            `<span class="pil-bit">${esc(e.h)}: يُخصم ${esc(cutH(e.cut))}</span>`).join("")}
            ${conds ? `<span class="pil-bit">عدم الاجتياز: ${esc(conds)}</span>` : ""}
            ${conds && acts ? `<span class="pil-bit">الإجراء: ${esc(acts)}</span>` : ""}</span>
        </div>`;
      }).join("")}</div>`
    : `<div class="ded-note">يُطبَّق الخصم الافتراضي للنظام على جميع الأركان</div>`;

  return `<section class="sp-card sp-wide2" id="dedCard">
    <div class="sp-cardhead">${ic("target", 17)}
      <div><h3>درجة الالتزام وتقييم الأداء</h3>
        <p>متى يُطالَب الطالب بما فاته، وكيف يُخصم من درجته</p></div>
      <span class="pgen-tag">عامّ لكلّ المستويات</span></div>
    <div class="ded-row">
      <div class="ded-field">
        <label for="dedCommit">درجة الالتزام</label>
        <select id="dedCommit"${can ? "" : " disabled"}
          onchange="window.dedCommitSet('${pid}', this.value)">
          ${SYS_COMMIT.map(x => `<option value="${esc(x.k)}"${x.k === commit ? " selected" : ""}>${esc(x.h)}</option>`).join("")}
        </select>
      </div>
      <div class="ded-field">
        <label>تقييم الأداء</label>
        <div class="ded-seg" role="group" aria-label="تقييم الأداء">
          <button type="button" class="ded-segb${c.mode === "default" ? " on" : ""}"${can ? "" : " disabled"}
            onclick="window.dedModeSet('${pid}', 'default')">الافتراضي</button>
          <button type="button" class="ded-segb${c.mode === "custom" ? " on" : ""}"${can ? "" : " disabled"}
            onclick="window.dedModeSet('${pid}', 'custom')">تخصيص</button>
        </div>
      </div>
    </div>
    ${summary}
    <div class="ded-saved">${can ? "كل التغييرات محفوظة" : DED_DENY}</div>
  </section>`;
}

/* الكتابة في الإعدادات: قاعدةُ الخادم تقصرها على المدير */
function dedPersistSettings() {
  if (!DB.settings) DB.settings = {};
  DB.settings.id = DB.settings.id || "app";
  return Promise.resolve(persistSet("settings", DB.settings));
}

window.dedCommitSet = function (pid, value) {
  if (!canDedSetup()) { showToast(DED_DENY, "warn"); return; }
  if (!SYS_COMMIT.some(x => x.k === value)) return;
  const p2 = dedFindProgram(pid);
  if (!p2) return;

  if (isSysProgram(pid)) {
    if (!DB.settings) DB.settings = {};
    if (!DB.settings.sysPrgCfg) DB.settings.sysPrgCfg = {};
    const raw = DB.settings.sysPrgCfg[String(pid)] || {};
    const prev = raw.commit;
    /* يُدمج فوق المحفوظ: الأركان وبقية الحقول تبقى كما هي */
    DB.settings.sysPrgCfg[String(pid)] = Object.assign({}, raw, { commit: value });
    dedPersistSettings().then(ok => {
      if (ok === false) {
        const r2 = (DB.settings.sysPrgCfg || {})[String(pid)];
        if (r2) { if (prev == null) delete r2.commit; else r2.commit = prev; }
        showToast("تعذّر حفظ درجة الالتزام", "warn");
      } else showToast("حُفظت درجة الالتزام", "success");
      dedRefreshView(pid);
    });
    return;
  }

  const r = (DB.programs || []).find(x => String(x.id) === String(pid));
  if (!r) return;
  const prev = r.commit;
  r.commit = value;
  Promise.resolve(persistSet("programs", r)).then(ok => {
    if (ok === false) {
      if (prev == null) delete r.commit; else r.commit = prev;
      showToast("تعذّر حفظ درجة الالتزام", "warn");
    } else showToast("حُفظت درجة الالتزام", "success");
    dedRefreshView(pid);
  });
};

window.dedModeSet = function (pid, mode) {
  if (!canDedSetup()) { showToast(DED_DENY, "warn"); return; }
  if (mode === "custom") { window.dedOpen(pid); return; }

  const c = dedCfgOf(pid);
  if (c.mode === "default") return;
  if (!DB.settings) DB.settings = {};
  if (!DB.settings.deductCfg) DB.settings.deductCfg = {};
  const raw = DB.settings.deductCfg[String(pid)] || {};
  /* التخصيصُ المحفوظ يبقى: الرجوع إلى «تخصيص» يعيده كما كان */
  DB.settings.deductCfg[String(pid)] = Object.assign({}, raw, { mode: "default" });
  dedPersistSettings().then(ok => {
    if (ok === false) {
      DB.settings.deductCfg[String(pid)] = raw;
      showToast("تعذّر الحفظ", "warn");
    } else showToast("يُطبَّق الآن تقييم الأداء الافتراضي", "success");
    dedRefreshView(pid);
  });
};

/* =========================================================================
   نافذة «آلية الخصم – تخصيص»
   ========================================================================= */
const DED = { pid: "", tab: "hifz", draft: null };

function dedPaneHtml() {
  const pl = DED_PILLARS.find(x => x.k === DED.tab) || DED_PILLARS[0];
  const v = DED.draft.pillars[pl.k];

  const errs = v.errors.map((e, i) => `
    <div class="ded-err">
      <span class="ded-flag">${ic("flag", 15)}</span>
      <input class="ded-ename" id="dedEn_${i}" value="${esc(e.h)}" readonly maxlength="30"
        aria-label="اسم الخطأ" oninput="window.dedErrName(${i}, this.value)"
        onblur="this.readOnly = true">
      <button type="button" class="ded-pen" title="تعديل الاسم"
        onclick="window.dedEditName(${i})">${ic("pen", 15)}</button>
      <span class="ded-cutl">يُخصم</span>
      <select class="ded-cut" aria-label="مقدار الخصم" onchange="window.dedErrCut(${i}, this.value)">
        ${DED_CUTS.map(c => `<option value="${esc(c.k)}"${c.k === e.cut ? " selected" : ""}>${esc(c.h)}</option>`).join("")}
      </select>
    </div>`).join("");

  const acts = DED_ACTIONS.map(a => `
    <label class="ded-act${v.actions[a.k] ? " on" : ""}">
      <input type="checkbox"${v.actions[a.k] ? " checked" : ""}
        onchange="window.dedAct('${a.k}', this.checked)">
      <span class="ded-acttx"><strong>${esc(a.h)}</strong><small>${esc(a.d)}</small></span>
    </label>`).join("");

  return `
    <div class="ded-sech">أخطاء ركن ${esc(pl.h)}</div>
    ${pl.sub ? `<div class="ded-secsub">${esc(pl.sub)}</div>` : ""}
    <div class="ded-errs">${errs}</div>

    <div class="ded-fail">
      <div class="ded-failh">${ic("info", 15)} في حال عدم الاجتياز في ركن ${esc(pl.h)}</div>
      <div class="ded-failsub">حدّد شروط عدم الاجتياز والإجراء المترتب عليه.</div>

      <div class="ded-conds">
        <div class="ded-cond">
          <label class="ded-tg">
            <span class="switch"><input type="checkbox"${v.fail.byCount ? " checked" : ""}
              onchange="window.dedFail('byCount', this.checked)"><span class="slider"></span></span>
            <span>حسب عدد الأخطاء</span>
          </label>
          ${v.fail.byCount ? `<div class="ded-thr">عند بلوغ
            <input type="number" min="1" max="99" step="1" value="${esc(v.fail.maxErrors)}"
              oninput="window.dedFailNum('maxErrors', this.value)"> أخطاء</div>` : ""}
        </div>
        <div class="ded-cond">
          <label class="ded-tg">
            <span class="switch"><input type="checkbox"${v.fail.byScore ? " checked" : ""}
              onchange="window.dedFail('byScore', this.checked)"><span class="slider"></span></span>
            <span>حسب الدرجة</span>
          </label>
          ${v.fail.byScore ? `<div class="ded-thr">إذا كانت أقل من
            <input type="number" min="0" max="10" step="0.25" value="${esc(v.fail.minScore)}"
              oninput="window.dedFailNum('minScore', this.value)"> من ١٠</div>` : ""}
        </div>
      </div>

      <div class="ded-acth">الإجراء عند عدم اجتيازه (يمكن اختيار أكثر من إجراء)</div>
      <div class="ded-acts">${acts}</div>
    </div>`;
}

function dedTabsHtml() {
  return DED_PILLARS.map(pl => `
    <button type="button" class="ded-tab${pl.k === DED.tab ? " on" : ""}"
      onclick="window.dedTab('${pl.k}')">
      <span class="ded-tico t-${pl.tone}">${pl.icon()}</span>
      <span class="ded-tabn">${esc(pl.h)}</span>
      <span class="ded-tabc">${toArabicDigits(DED.draft.pillars[pl.k].errors.length)} أخطاء</span>
    </button>`).join("");
}

function dedRedraw() {
  const t = document.getElementById("dedTabs");
  const p = document.getElementById("dedPane");
  if (t) t.innerHTML = dedTabsHtml();
  if (p) p.innerHTML = dedPaneHtml();
}

window.dedOpen = function (pid) {
  if (!canDedSetup()) { showToast(DED_DENY, "warn"); return; }
  const p2 = dedFindProgram(pid);
  if (!p2) return;
  DED.pid = String(pid);
  DED.tab = "hifz";
  /* نسخةٌ عميقة: الإلغاء لا يترك أثراً في الإعدادات */
  DED.draft = JSON.parse(JSON.stringify(dedCfgOf(pid)));

  openModal("آلية الخصم – تخصيص", p2.name || "",
    `<div class="ded-tabs" id="dedTabs">${dedTabsHtml()}</div>
     <div class="ded-pane" id="dedPane">${dedPaneHtml()}</div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إلغاء</button>
     <button class="btn btn-primary ded-savebtn" onclick="window.dedSave()">حفظ آلية الخصم</button>`);

  const m = document.querySelector("#modalRoot .modal");
  if (m) m.classList.add("wide", "ded-modal");
};

window.dedTab = function (k) {
  if (!DED.draft || !DED_PILLARS.some(x => x.k === k)) return;
  DED.tab = k;
  dedRedraw();
};

window.dedEditName = function (i) {
  const el = document.getElementById("dedEn_" + i);
  if (!el) return;
  el.readOnly = false;
  el.focus();
  el.select();
};

window.dedErrName = function (i, value) {
  const e = DED.draft && DED.draft.pillars[DED.tab].errors[i];
  if (e) e.h = String(value || "");
};

window.dedErrCut = function (i, value) {
  const e = DED.draft && DED.draft.pillars[DED.tab].errors[i];
  if (e && DED_CUTS.some(c => c.k === value)) e.cut = value;
};

window.dedFail = function (key, on) {
  if (!DED.draft) return;
  DED.draft.pillars[DED.tab].fail[key] = !!on;
  const p = document.getElementById("dedPane");
  if (p) p.innerHTML = dedPaneHtml();
};

window.dedFailNum = function (key, value) {
  if (!DED.draft) return;
  DED.draft.pillars[DED.tab].fail[key] = value === "" ? "" : Number(value);
};

window.dedAct = function (key, on) {
  if (!DED.draft) return;
  DED.draft.pillars[DED.tab].actions[key] = !!on;
  const p = document.getElementById("dedPane");
  if (p) p.innerHTML = dedPaneHtml();
};

window.dedSave = function () {
  if (!canDedSetup()) { showToast(DED_DENY, "warn"); return; }
  if (!DED.draft || !DED.pid) return;

  /* التحقّق قبل الكتابة: شرطٌ بلا قيمةٍ صحيحة أو بلا إجراء لا يعني شيئاً */
  for (const pl of DED_PILLARS) {
    const v = DED.draft.pillars[pl.k];
    v.errors.forEach((e, i) => { e.h = String(e.h || "").trim() || DED_ERRORS[i].h; });
    const n = Number(v.fail.maxErrors), s = Number(v.fail.minScore);
    if (v.fail.byCount && !(n >= 1 && n <= 99 && Math.floor(n) === n)) {
      DED.tab = pl.k; dedRedraw();
      showToast("عدد الأخطاء في ركن " + pl.h + " يجب أن يكون عدداً صحيحاً من ١ إلى ٩٩", "warn"); return;
    }
    if (v.fail.byScore && !(v.fail.minScore !== "" && s >= 0 && s <= 10)) {
      DED.tab = pl.k; dedRedraw();
      showToast("الدرجة في ركن " + pl.h + " يجب أن تكون بين ٠ و١٠", "warn"); return;
    }
    if ((v.fail.byCount || v.fail.byScore) && !DED_ACTIONS.some(a => v.actions[a.k])) {
      DED.tab = pl.k; dedRedraw();
      showToast("اختر إجراءً واحداً على الأقل عند عدم الاجتياز في ركن " + pl.h, "warn"); return;
    }
  }

  const pid = DED.pid;
  const pillars = {};
  DED_PILLARS.forEach(pl => { pillars[pl.k] = dedPillarOf(DED.draft.pillars[pl.k]); });

  if (!DB.settings) DB.settings = {};
  if (!DB.settings.deductCfg) DB.settings.deductCfg = {};
  const prev = DB.settings.deductCfg[pid];
  DB.settings.deductCfg[pid] = { mode: "custom", pillars: pillars, updatedAt: Date.now() };

  dedPersistSettings().then(ok => {
    if (ok === false) {
      if (prev == null) delete DB.settings.deductCfg[pid]; else DB.settings.deductCfg[pid] = prev;
      showToast("تعذّر حفظ آلية الخصم", "warn");
      return;
    }
    closeModal();
    DED.draft = null;
    showToast("حُفظت آلية الخصم", "success");
    dedRefreshView(pid);
  });
};

/* زرّ «إضافة مستوى» في صفحة البرنامج: يفتح نموذج المستوى الموجود نفسه */

/* =========================================================================
   محرِّرُ المستويات داخل صفحة البرنامج
   -------------------------------------------------------------------------
   كان المستوى نافذةً بحقولٍ مجرّدة، وأركانُ الحفظ والمراجعة والتلاوة
   مضبوطةً للبرنامج كلِّه. فصار لكلّ مستوىً أركانُه: يُفتح في الصفحة
   نفسِها، ويُضبط كلُّ ركنٍ بنطاقه، ثمّ يُحفظ البرنامجُ ومستوياتُه دفعةً
   واحدة بزرّ «حفظ وإنهاء».

   المستوياتُ المحفوظةُ قبل هذا لا تحمل pillars، فتُشتقّ لها من ضبط
   البرنامج عند أوّل فتح — فلا يفقد برنامجٌ قائمٌ شيئاً ولا يُكتب في
   القاعدة ما لم يُحفظ قصداً.
   ========================================================================= */
const LVB = { pid: "", rows: [], open: "", cfg: "", loaded: "" };

const LVB_PILLARS = [
  /* زرّا الحفظ: «تثبيت» ومعه عددُ دروسه، و«تلاوة الدرس القادم» المربوطة
     به. و«تثبيت تراكمي» أُلغي من الصفّ بطلبٍ صريح. */
  { k: "hifz",    h: "حفظ",    icon: "doc",     tone: "lvb-hifz",
    kidsOf: "حفظ",   kids: [["tathbit", "تثبيت"],
                            ["tilawahNext", "تلاوة الدرس القادم"]] },
  /* «مراجعة تراكمية» و«تلاوة» أُزيلتا بطلبٍ صريح */
  { k: "review",  h: "مراجعة", icon: "refresh", tone: "lvb-rev",
    kidsOf: "مراجعة", kids: [["reviewExtra", "مراجعة إضافية"]] }
];

/* ضبطُ ركنٍ لمستوى: المحفوظُ أوّلاً، فإن لم يكن فمن ضبط البرنامج */
function lvbPillar(row, k) {
  row.pillars = row.pillars || {};
  if (!row.pillars[k]) {
    let on = false;
    try {
      const c = sysPillarCfg(LVB.pid, k);
      on = !!(c && c.on);
    } catch (e) { on = false; }
    /* البدايةُ الافتراضيّة أوّلُ سورةٍ في اتجاه البرنامج: «من الناس» تبدأ بالناس */
    const s0 = String(lvbPrgOf().direction || "") === "backward" ? 114 : 1;
    row.pillars[k] = { on: on, fromS: s0, fromA: 1, toS: s0, toA: 1, kids: {} };
  }
  const v = row.pillars[k];
  if (!v.kids) v.kids = {};
  return v;
}

/* =========================================================================
   فهرسُ السور — يُحمَّل قبل رسم المستويات لا بعده
   -------------------------------------------------------------------------
   كانت القائمةُ تُملأ عند أوّل لمسةٍ من QSURAHS، وهو null حتى يُحمَّل من
   window.Quran.surahs(). فمن فتح المستويات قبل تحميله وجد خياراً واحداً:
   «الفاتحة» بدايةً ونهاية، ولا سورةَ غيرها. يُحمَّل هنا مرّةً واحدةً ثمّ
   يُعاد الرسم، ويُستدعى أيضاً عند اللمس احتياطاً.
   ========================================================================= */
let LVB_SUR_WAIT = false;
function lvbEnsureSurahs(after) {
  if (typeof QSURAHS !== "undefined" && QSURAHS && QSURAHS.length) return true;
  if (LVB_SUR_WAIT) return false;
  if (typeof window.Quran === "undefined" || !window.Quran.surahs) return false;
  LVB_SUR_WAIT = true;
  window.Quran.surahs()
    .then(function (list) {
      QSURAHS = list; LVB_SUR_WAIT = false;
      if (typeof after === "function") { after(); return; }
      if (LVB.pid) lvbRedraw();
    })
    .catch(function () { LVB_SUR_WAIT = false; });
  return false;
}

/* خيارُ السورة: رقمُها واسمُها وعددُ آياتها — ليُعرف مداها قبل الاختيار */
function lvbSurOpt(x, cur2) {
  /* عددُ الآيات كان هنا ثمّ حُذف: حقلُ الآية المجاور يقول مداها */
  return '<option value="' + x.i + '"' + (String(x.i) === String(cur2) ? " selected" : "") +
         ">" + esc(toArabicDigits(x.i) + " · " + x.n) + "</option>";
}

/* (٦٦٠) «إذا كان الترتيبُ تصاعدياً يرتّب السورَ تصاعدياً والعكس»: كانت القائمةُ
   تُملأ عند التركيز (onfocus) وحده — وفي Safari على الماك لا يُركَّز الحقلُ
   بالنقر فلا يُعاد ترتيبُها. فصارت تُرسم كاملةً مرتّبةً بالاتجاه من البداية
   متى وصل الفهرس، وتُرسم من جديد كلّما تغيّر الاتجاه (lvbRedraw). */
function lvbSurSelOpts(dir, cur2) {
  const list = (typeof QSURAHS !== "undefined" && QSURAHS) ? QSURAHS : [];
  if (!list.length) return "";
  const ord = String(dir) === "backward" ? list.slice().reverse() : list;
  return ord.map(x => lvbSurOpt(x, cur2)).join("");
}

function lvbSurahName(i) {
  { const n = surahName(i); if (n) return n; }
  if (typeof QSURAHS !== "undefined" && QSURAHS) {
    const s = QSURAHS.find(x => Number(x.i) === Number(i));
    if (s) return s.n;
  }
  return Number(i) === 1 ? "الفاتحة" : "سورة " + toArabicDigits(i || 1);
}

function lvbRangeChip(v) {
  return esc(lvbSurahName(v.fromS)) + " : " + toArabicDigits(v.fromA || 1) +
         " ← " + esc(lvbSurahName(v.toS)) + " : " + toArabicDigits(v.toA || 1);
}

/* =========================================================================
   التصاعديّ والتنازليّ في المدى
   -------------------------------------------------------------------------
   «من الفاتحة» (تنازلي) تمضي السورُ صعوداً في أرقامها، و«من الناس»
   (تصاعدي) تمضي نزولاً — وفي السورة الواحدة الآياتُ بترتيبها في الحالين،
   كما يمشي المحرّك. فالبدايةُ يجب أن تسبق النهايةَ في الاتجاه المختار:
   كان الاتجاهُ يُغيَّر والمدى على حاله، فيُحفظ مستوىً «من الناس» بدايتُه
   الفاتحة ونهايتُه الناس فلا يولّد المحرّكُ منه شيئاً صحيحاً. */
function lvbPosKey(dir, sIdx, aIdx) {
  const sn = Number(sIdx) || 1, an = Number(aIdx) || 1;
  return (String(dir) === "backward" ? (115 - sn) : sn) * 1000 + an;
}
function lvbRangeBad(o, dir) {
  if (!o || (String(dir) !== "forward" && String(dir) !== "backward")) return false;
  return lvbPosKey(dir, o.fromS, o.fromA) > lvbPosKey(dir, o.toS, o.toA);
}
function lvbRangeSwap(o) {
  const fs = o.fromS, fa = o.fromA;
  o.fromS = o.toS; o.fromA = o.toA; o.toS = fs; o.toA = fa;
}
/* بطاقةُ الركن بـ data-k — لونُ الركن (lvb-oth) قد يتكرّر بين ركنين */
function lvbChipEl(rid, k) {
  return document.querySelector('[data-lvb="' + rid + '"] .lvb-p[data-k="' + k + '"] .lvb-chip');
}
/* تنبيهُ المدى المعكوس — وزرُّ تبديلٍ بنقرة */
function lvbRangeWarn(rid, k, kid, o) {
  if (!lvbRangeBad(o, o.dir)) return "";
  const dh = ((typeof PRG_DIRS !== "undefined" ? PRG_DIRS : [])
    .find(x => String(x.k) === String(o.dir)) || {}).h || "";
  return `<div class="lvb-warn" role="alert">${ic("alert", 14)}
      <span>البداية تأتي بعد النهاية في اتجاه «${esc(dh)}» — بدّلهما أو غيّر الاتجاه</span>
      <button type="button" onclick="window.lvbSwap('${jsAttr(rid)}','${jsAttr(k)}','${jsAttr(kid || "")}')">
        ${ic("swap", 13)} تبديل البداية والنهاية</button></div>`;
}
window.lvbSwap = function (rid, k, kid) {
  const r = lvbRow(rid);
  const o = lvbCfgOf(r, k, kid || "");
  lvbRangeSwap(o);
  if (k === "hifz" && !kid) lvbSyncAhead(r);
  r.saved = false;
  lvbRedraw();
};
/* أوّلُ مدىً معكوسٍ في المستوى — يُمنع الحفظُ به */
function lvbRangeIssue(row) {
  const defs = lvbPillarDefs();
  for (let i = 0; i < defs.length; i++) {
    const d = defs[i];
    if (d.k === "tathbit") continue;
    const v = (row.pillars || {})[d.k];
    if (!v || !v.on) continue;
    if (!(d.k === "tilawah" && lvbAheadOn(row)) && lvbRangeBad(v, v.dir)) return d.h || d.k;
    const kc = v.kidsCfg || {};
    const bad = Object.keys(kc).find(kid => v.kids && v.kids[kid] &&
      kc[kid].mode !== "link" && kid === "reviewExtra" && lvbRangeBad(kc[kid], kc[kid].dir));
    if (bad) return (d.h || d.k) + " · المراجعة الإضافية";
  }
  return "";
}

/* صفوفُ المحرِّر: تُبنى مرّةً لكلّ برنامجٍ من سجلّاته المحفوظة */
function lvbLoad(pid, lvls) {
  if (LVB.loaded === String(pid)) return;
  LVB.loaded = String(pid);
  LVB.pid = String(pid);
  LVB.open = "";
  LVB.rows = (lvls || []).map(function (lv) {
    return {
      id: String(lv.id), rec: lv, name: lv.name || "", saved: true,
      pillars: lv.pillars ? JSON.parse(JSON.stringify(lv.pillars)) : null,
      ovr: lv.ovr ? JSON.parse(JSON.stringify(lv.ovr)) : null
    };
  });
}

function lvbAyahBox(rid, k, side) {
  /* lvbCfgOf لا lvbPillar: يُضبط الاتجاهُ قبل الرسم فتُرتَّب السورُ به */
  const v = lvbCfgOf(lvbRow(rid), k, "");
  const sur = side === "from" ? v.fromS : v.toS;
  const ay  = side === "from" ? (v.fromA || 1) : (v.toA || 1);
  const id  = "lvb_" + rid + "_" + k + "_" + side;
  const list = (typeof QSURAHS !== "undefined" && QSURAHS) ? QSURAHS : [];
  const mx = lvxSurahAyahs(sur) || 0;
  return `<div class="lvb-pos">
    <div class="lvb-poshead">${ic(side === "from" ? "target" : "flag", 13)}
      <span>${side === "from" ? "يبدأ من" : "ينتهي بـ"}</span></div>
    <div class="lvb-posrow">
      <div class="lvb-f"><label>السورة</label>
        <select id="${id}_s" data-lvbsur="1" data-dir="${esc(v.dir || "")}"${list.length ? ' data-full="1"' : ""}
          onfocus="window.lvbFillSur(this)" onmousedown="window.lvbFillSur(this)" ontouchstart="window.lvbFillSur(this)"
          onchange="window.lvbSet('${jsAttr(rid)}','${k}','${side}S',this.value)">
          ${list.length
            ? lvbSurSelOpts(v.dir, sur || 1)
            : `<option value="${esc(sur)}" selected>${esc(lvbSurahName(sur))}</option>`}
        </select></div>
      <div class="lvb-f"><label>الآية${mx ? " (من " + toArabicDigits(mx) + ")" : ""}</label>
        <div class="lvb-step">
          <button type="button" onclick="window.lvbAyah('${jsAttr(rid)}','${k}','${side}',1)">+</button>
          <select id="${id}_a" data-lvbay="1" data-max="${mx || 0}"
            onfocus="window.lvbFillAyah(this)"
            onchange="window.lvbSet('${jsAttr(rid)}','${k}','${side}A',this.value)">
            <option value="${esc(ay || 1)}" selected>${esc(toArabicDigits(ay || 1))}</option>
          </select>
          <button type="button" onclick="window.lvbAyah('${jsAttr(rid)}','${k}','${side}',-1)">−</button>
        </div></div>
    </div></div>`;
}

/* =========================================================================
   مقدارُ الركن واتجاهُه — لكلّ ركنٍ وكلّ فرعٍ منه
   -------------------------------------------------------------------------
   كان الركنُ مدىً وحسب: من آيةٍ إلى آية. والمدى لا يقول كم يُؤخذ في
   اليوم ولا من أيّ طرفٍ يُبدأ. يُضاف هنا المقدارُ (نوعُه وقيمتُه بالقوائم
   نفسِها التي في الخطط) والاتجاهُ (بقائمة PRG_DIRS نفسِها)، ويرث الاتجاهُ
   اتجاهَ البرنامج ما لم يُغيَّر.
   ========================================================================= */
function lvbCfgOf(row, k, kid) {
  const v = lvbPillar(row, k);
  if (!kid) {
    if (!v.qtyType) v.qtyType = "كمية مرنة";
    if (v.qty === undefined || v.qty === null) v.qty = "وجه";
    if (!v.dir) v.dir = String(lvbPrgOf().direction || "forward");
    return v;
  }
  v.kidsCfg = v.kidsCfg || {};
  if (!v.kidsCfg[kid]) v.kidsCfg[kid] = {
    qtyType: "كمية مرنة", qty: "وجه", dir: String(lvbPrgOf().direction || "forward") };
  const c = v.kidsCfg[kid];
  /* الفرعُ ذو النطاق: يبدأ من الفاتحة إلى آخر المصحف حتى يُحدَّد */
  if (!c.mode) c.mode = "range";
  if (!c.fromS) { c.fromS = 1; c.fromA = 1; }
  if (!c.toS)   { c.toS = 114; c.toA = 1; }
  if (c.linkK === undefined) c.linkK = "";
  return c;
}

window.lvbCfgSet = function (rid, k, kid, field, val) {
  const c = lvbCfgOf(lvbRow(rid), k, kid || "");
  if (field === "qtyType") {
    c.qtyType = String(val || "");
    c.qty = qtyIsNum(c.qtyType) ? 1 : (qtyListFor(c.qtyType)[0] || "");
  } else if (field === "qty") {
    c.qty = qtyIsNum(c.qtyType) ? Math.max(1, Number(val) || 1) : String(val || "");
  } else if (field === "dir") {
    c.dir = String(val || "forward");
    /* المدى يتبع الاتجاه: إن صارت البدايةُ بعد النهاية بُدِّلتا */
    if (lvbRangeBad(c, c.dir)) lvbRangeSwap(c);
  }
  else if (field === "lessons") c.lessons = Math.max(1, Number(val) || 1);
  else if (field === "mode")  c.mode  = String(val || "range");
  else if (field === "linkK") c.linkK = String(val || "");
  else if (/^(from|to)[SA]$/.test(field)) {
    if (/A$/.test(field)) {
      const mx = lvxSurahAyahs(field === "fromA" ? c.fromS : c.toS) || 0;
      let n = Math.max(1, Number(val) || 1);
      if (mx) n = Math.min(mx, n);
      c[field] = n;
    } else {
      c[field] = Number(val) || 1;
      const side = field === "fromS" ? "fromA" : "toA";
      const mx = lvxSurahAyahs(c[field]) || 0;
      if (mx && Number(c[side]) > mx) c[side] = mx;
    }
  }
  else return;
  const r0 = lvbRow(rid);
  if (k === "hifz" && !kid) lvbSyncAhead(r0);   /* مقدارُ التلاوة يتبع الحفظ */
  r0.saved = false;
  lvbRedraw();
};

/* عددُ دروس التثبيت */
window.lvbLessonsSet = function (rid, k, val) {
  const r = lvbRow(rid); const v = lvbPillar(r, k);
  v.lessons = Math.max(1, Number(val) || 1);
  r.saved = false;
  const chip = lvbChipEl(rid, k);
  if (chip) chip.textContent = toArabicDigits(v.lessons) + " دروس";
};
window.lvbLessons = function (rid, k, d) {
  const r = lvbRow(rid); const v = lvbPillar(r, k);
  v.lessons = Math.max(1, (Number(v.lessons) || 1) + d);
  r.saved = false;
  lvbRedraw();
};

window.lvbCfgNum = function (rid, k, kid, d) {
  const r0 = lvbRow(rid);
  const c = lvbCfgOf(r0, k, kid || "");
  c.qty = Math.max(1, (Number(c.qty) || 1) + d);
  if (k === "hifz" && !kid) lvbSyncAhead(r0);
  r0.saved = false;
  lvbRedraw();
};

function lvbQtyDir(rid, k, kid) {
  const c = lvbCfgOf(lvbRow(rid), k, kid || "");
  const a = jsAttr(rid), kk = jsAttr(kid || "");
  const types = typeof SYS_QTY_TYPES !== "undefined" ? SYS_QTY_TYPES : ["كمية مرنة"];
  const dirs  = typeof PRG_DIRS !== "undefined" ? PRG_DIRS : [{ k: "forward", h: "تنازلي" }];
  const num = qtyIsNum(c.qtyType);
  return `<div class="lvb-qd">
    <div class="lvb-f"><label>نوع المقدار</label>
      <select onchange="window.lvbCfgSet('${a}','${k}','${kk}','qtyType',this.value)">
        ${types.map(t => `<option value="${esc(t)}"${String(c.qtyType) === t
          ? " selected" : ""}>${esc(t)}</option>`).join("")}
      </select></div>
    <div class="lvb-f"><label>${esc(num ? (QTY_NUM_LABEL[c.qtyType] || "العدد") : "المقدار")}</label>
      ${num ? `<div class="lvb-step">
          <button type="button" onclick="window.lvbCfgNum('${a}','${k}','${kk}',1)">+</button>
          <input type="number" min="1" dir="ltr" value="${esc(Number(c.qty) || 1)}"
            onchange="window.lvbCfgSet('${a}','${k}','${kk}','qty',this.value)">
          <button type="button" onclick="window.lvbCfgNum('${a}','${k}','${kk}',-1)">−</button>
        </div>`
        : `<select onchange="window.lvbCfgSet('${a}','${k}','${kk}','qty',this.value)">
            ${qtyListFor(c.qtyType).map(q => `<option value="${esc(q)}"${String(c.qty) === q
              ? " selected" : ""}>${esc(q)}</option>`).join("")}
          </select>`}</div>
    <div class="lvb-f"><label>الاتجاه</label>
      <select onchange="window.lvbCfgSet('${a}','${k}','${kk}','dir',this.value)">
        ${dirs.map(d => `<option value="${esc(d.k)}"${String(c.dir) === String(d.k)
          ? " selected" : ""}>${esc(d.h)}</option>`).join("")}
      </select></div>
  </div>`;
}

/* =========================================================================
   أركانُ المستوى تُبنى من واجبات البرنامج لا من قائمةٍ ثابتة
   -------------------------------------------------------------------------
   كانت ثلاثةً محفورةً في الكود: حفظ ومراجعة وتلاوة. فمن زاد واجباً في
   «واجبات البرنامج» أو سمّاه باسمٍ آخر لم يجد له أثراً في المستوى. تُشتقّ
   الآن من تلك الواجبات بترتيبها — فإن كانت خمسةً ظهرت تفاصيلُ الخمسة،
   والمعروفةُ منها (حفظ · مراجعة · تلاوة) تحتفظ بلونها وفروعها.
   ========================================================================= */
/* واجباتٌ لا تُرسم أركاناً في المستوى: صارت أزراراً تحت أركانها */
const LVB_AS_KID = ["tathbit"];
/* أزرارٌ تُفعَّل وتُلغى بلا تفاصيل */
const LVB_KID_PLAIN = [];
/* أزرارٌ تفاصيلُها عددُ دروسٍ لا غير */
const LVB_KID_LESSONS = ["tathbit"];

function lvbPillarDefs() {
  const duties = prgDutiesOf(lvbPrgOf()).filter(d => LVB_AS_KID.indexOf(String(d.k)) < 0);
  if (!duties.length) return LVB_PILLARS;
  return duties.map(function (d) {
    const base = LVB_PILLARS.find(x => String(x.k) === String(d.k)) || null;
    return {
      k: String(d.k),
      h: d.name || (base ? base.h : "واجب"),
      icon: base ? base.icon : "doc",
      tone: base ? base.tone : "lvb-oth",
      /* لونُ الواجب من «واجبات البرنامج» — فلكلّ ركنٍ لونُه ولو كان جديداً */
      color: d.color || "",
      kids: base ? base.kids : [],
      kidsOf: base ? base.kidsOf : (d.name || "")
    };
  });
}

function lvbToneOf(k) {
  const d = lvbPillarDefs().find(x => String(x.k) === String(k));
  return d ? d.tone : "lvb-oth";
}

/* =========================================================================
   التلاوةُ تسبق الحفظ بمقداره
   -------------------------------------------------------------------------
   الدرسُ يُتلى قبل أن يُحفظ: فتلاوةُ اليوم هي ما سيُحفظ غداً. تُربط تلاوةُ
   المستوى بحفظه فتبدأ من حيث انتهى، وتأخذ مقدارَه نفسَه. والربطُ يُفكّ
   بنقرةٍ لمن أراد تلاوةً مستقلّة.
   ========================================================================= */
function lvbAheadOn(row) {
  const v = lvbPillar(row, "tilawah");
  return v.ahead !== false;      /* مربوطةٌ ما لم تُفكّ */
}

/* موضعُ التلاوة المشتقّ: يبدأ بعد آخر الحفظ، وبمقدار الحفظ نفسِه */
function lvbAheadCalc(row) {
  const h = lvbPillar(row, "hifz");
  const mx = lvxSurahAyahs(h.toS) || 0;
  let s = Number(h.toS) || 1, a = (Number(h.toA) || 1) + 1;
  /* السورةُ التالية في اتجاه الحفظ: «من الناس» ينزل رقمُها */
  const back = String(h.dir || "") === "backward";
  if (mx && a > mx) { a = 1; s = back ? Math.max(1, s - 1) : Math.min(114, s + 1); }
  return { fromS: s, fromA: a, qtyType: h.qtyType || "كمية مرنة", qty: h.qty };
}

window.lvbAheadTog = function (rid) {
  const row = lvbRow(rid);
  const v = lvbPillar(row, "tilawah");
  v.ahead = !lvbAheadOn(row);
  row.saved = false;
  lvbSyncAhead(row);
  lvbRedraw();
};

/* تُكتب القيمُ المشتقّة في الركن نفسِه ليُحفظ بها لا بقيمٍ قديمة */
function lvbSyncAhead(row) {
  if (!row || !row.pillars || !row.pillars.tilawah) return;
  if (!lvbAheadOn(row)) return;
  const v = row.pillars.tilawah;
  const c = lvbAheadCalc(row);
  v.fromS = c.fromS; v.fromA = c.fromA;
  v.qtyType = c.qtyType; v.qty = c.qty;
  if (Number(v.toS) < Number(v.fromS)) { v.toS = v.fromS; v.toA = v.fromA; }
}

/* وسمُ «تلاوة الدرس القادم»: موضعُها ومقدارُها من الحفظ لا من ضبطٍ مستقلّ */
function lvbNextChip(rid) {
  const row = lvbRow(rid);
  const h = lvbPillar(row, "hifz");
  const c = lvbAheadCalc(row);
  const q = qtyIsNum(c.qtyType)
    ? toArabicDigits(Number(c.qty) || 1) + " " + (QTY_NUM_LABEL[c.qtyType] || c.qtyType)
    : String(c.qty || "");
  return `<span class="pil-bit">يبدأ من ${esc(lvbSurahName(c.fromS))} : ${toArabicDigits(c.fromA)}</span>
    <span class="pil-bit">بمقدار ${esc(q)}</span>
    <span class="pil-bit">${esc(((typeof PRG_DIRS !== "undefined" ? PRG_DIRS : [])
      .find(x => String(x.k) === String(h.dir || "forward")) || {}).h || "تنازلي")}</span>`;
}

/* =========================================================================
   المراجعةُ الإضافية — إمّا نطاقٌ تختاره، وإمّا مربوطةٌ بواجبٍ آخر
   -------------------------------------------------------------------------
   سُئل عنها: أتريدها بنطاق؟ فإن نعم فمن أين إلى أين، وبأيّ كميةٍ واتجاه.
   وإن لا فتُربط بواجبٍ آخر — كالمراجعة العامة أو التثبيت — فإذا بلغ ذاك
   الواجبُ نهايتَه عادت هي من البداية.
   ========================================================================= */
function lvbKidAyahBox(rid, k, kid, side) {
  const c = lvbCfgOf(lvbRow(rid), k, kid);
  const sur = side === "from" ? c.fromS : c.toS;
  const ay  = side === "from" ? (c.fromA || 1) : (c.toA || 1);
  const id  = "lvbk_" + rid + "_" + k + "_" + kid + "_" + side;
  const mx  = lvxSurahAyahs(sur) || 0;
  const a   = jsAttr(rid), kk = jsAttr(kid);
  return `<div class="lvb-pos">
    <div class="lvb-poshead">${ic(side === "from" ? "target" : "flag", 13)}
      <span>${side === "from" ? "يبدأ من" : "ينتهي بـ"}</span></div>
    <div class="lvb-posrow">
      <div class="lvb-f"><label>السورة</label>
        <select id="${id}_s" data-lvbsur="1" data-dir="${esc(c.dir || "")}"${lvbSurSelOpts(c.dir, sur) ? ' data-full="1"' : ""}
          onfocus="window.lvbFillSur(this)" onmousedown="window.lvbFillSur(this)" ontouchstart="window.lvbFillSur(this)"
          onchange="window.lvbCfgSet('${a}','${k}','${kk}','${side}S',this.value)">
          ${lvbSurSelOpts(c.dir, sur || 1) || `<option value="${esc(sur)}" selected>${esc(toArabicDigits(sur || 1) + " · " +
            lvbSurahName(sur))}</option>`}
        </select></div>
      <div class="lvb-f"><label>الآية${mx ? " (من " + toArabicDigits(mx) + ")" : ""}</label>
        <select id="${id}_a" data-lvbay="1" data-max="${mx || 0}"
          onfocus="window.lvbFillAyah(this)"
          onchange="window.lvbCfgSet('${a}','${k}','${kk}','${side}A',this.value)">
          <option value="${esc(ay)}" selected>${esc(toArabicDigits(ay))}</option>
        </select></div>
    </div></div>`;
}

/* التثبيتُ فرعاً: تفاصيلُه عددُ دروسٍ يُعاد تثبيتُها، لا مدىً ولا مقدار */
function lvbKidLessons(rid, k, kid, title) {
  const c = lvbCfgOf(lvbRow(rid), k, kid);
  if (c.lessons === undefined || c.lessons === null) c.lessons = 1;
  const a = jsAttr(rid), kk = jsAttr(kid);
  return `<div class="lvb-kidcfg">
    <div class="lvb-kidhead">${ic("plan", 13)} <strong>${esc(title)}</strong></div>
    <div class="lvb-f lvb-lessons"><label>عدد الدروس</label>
      <div class="lvb-step">
        <button type="button" onclick="window.lvbKidLessonStep('${a}','${k}','${kk}',1)">+</button>
        <input type="number" min="1" dir="ltr" value="${esc(Number(c.lessons) || 1)}"
          onchange="window.lvbCfgSet('${a}','${k}','${kk}','lessons',this.value)">
        <button type="button" onclick="window.lvbKidLessonStep('${a}','${k}','${kk}',-1)">−</button>
      </div>
      <small class="muted">كم درساً سابقاً يُعاد تثبيتُه مع درس اليوم</small></div>
  </div>`;
}

window.lvbKidLessonStep = function (rid, k, kid, d) {
  const r = lvbRow(rid);
  const c = lvbCfgOf(r, k, kid);
  c.lessons = Math.max(1, (Number(c.lessons) || 1) + d);
  r.saved = false;
  lvbRedraw();
};

function lvbKidScope(rid, k, kid, title) {
  const c = lvbCfgOf(lvbRow(rid), k, kid);
  const a = jsAttr(rid), kk = jsAttr(kid);
  const linked = c.mode === "link";
  /* الواجباتُ الأخرى التي يصحّ الربطُ بها — من واجبات البرنامج كلِّها،
     بما فيها ما صار زرّاً لا ركناً (كالتثبيت) */
  const others = prgDutiesOf(lvbPrgOf())
    .filter(d => String(d.k) !== String(k))
    .map(d => ({ k: String(d.k), h: d.name || "واجب" }));
  const lname = (others.find(d => String(d.k) === String(c.linkK)) || {}).h || "";
  return `<div class="lvb-kidcfg">
    <div class="lvb-kidhead">${ic("plan", 13)} <strong>${esc(title)}</strong></div>
    <div class="lvb-kidmode">
      <span class="muted">هل تريدها بنطاق؟</span>
      <button type="button" class="lvb-seg${linked ? "" : " on"}" data-m="range"
        onclick="window.lvbCfgSet('${a}','${k}','${kk}','mode','range')">نعم — بنطاق محدَّد</button>
      <button type="button" class="lvb-seg${linked ? " on" : ""}" data-m="link"
        onclick="window.lvbCfgSet('${a}','${k}','${kk}','mode','link')">لا — مرتبطة بواجب آخر</button>
    </div>
    ${linked ? `<div class="lvb-kidlink2">
        <div class="lvb-f"><label>الواجب المرتبط به</label>
          <select onchange="window.lvbCfgSet('${a}','${k}','${kk}','linkK',this.value)">
            <option value="">— اختر الواجب —</option>
            ${others.map(d => `<option value="${esc(d.k)}"${String(c.linkK) === String(d.k)
              ? " selected" : ""}>${esc(d.h)}</option>`).join("")}
          </select></div>
        <small class="muted">${c.linkK
          ? "إذا بلغ «" + esc(lname) + "» نهايتَه عادت المراجعةُ الإضافية من البداية"
          : "اختر الواجب الذي إذا بلغ نهايتَه عادت هذه من البداية"}</small>
      </div>`
      : `<div class="lvb-posgrid">
          ${lvbKidAyahBox(rid, k, kid, "from")}
          <span class="lvb-arrow">${ic("arrowLeft", 16)}</span>
          ${lvbKidAyahBox(rid, k, kid, "to")}
        </div>${lvbRangeWarn(rid, k, kid, c)}`}
    ${lvbQtyDir(rid, k, kid)}
  </div>`;
}

function lvbPillarCard(rid, def) {
  const row = lvbRow(rid);
  const v = lvbPillar(row, def.k);
  if (def.k === "tilawah") lvbSyncAhead(row);
  const ahead = def.k === "tilawah" && lvbAheadOn(row);
  /* التثبيتُ إعادةُ ما حُفظ: لا مدى له ولا مقدار — عددُ دروسٍ وحسب */
  if (def.k === "tathbit") {
    if (v.lessons === undefined || v.lessons === null) v.lessons = 1;
    return `<div class="lvb-p ${def.tone}${v.on ? " on" : ""}" data-k="${esc(def.k)}">
      <div class="lvb-phead"${def.color ? ` style="background:${esc(def.color)}"` : ""}>
        <span class="lvb-pico">${ic(def.icon, 16)}</span>
        <strong>${esc(def.h || "تثبيت")}</strong>
        <button type="button" class="lvb-sw${v.on ? " on" : ""}"
          title="${v.on ? "إلغاء التفعيل" : "تفعيل"}" role="switch" aria-checked="${v.on ? "true" : "false"}"
          onclick="window.lvbPTog('${jsAttr(rid)}','${def.k}')"><span></span></button>
        ${v.on ? `<span class="lvb-chip">${toArabicDigits(Number(v.lessons) || 1)} دروس</span>` : ""}
      </div>
      ${v.on ? `<div class="lvb-pbody">
        <div class="lvb-f lvb-lessons"><label>عدد الدروس</label>
          <div class="lvb-step">
            <button type="button" onclick="window.lvbLessons('${jsAttr(rid)}','${def.k}',1)">+</button>
            <input type="number" min="1" dir="ltr" value="${esc(Number(v.lessons) || 1)}"
              oninput="window.lvbLessonsSet('${jsAttr(rid)}','${def.k}',this.value)">
            <button type="button" onclick="window.lvbLessons('${jsAttr(rid)}','${def.k}',-1)">−</button>
          </div>
          <small class="muted">كم درساً سابقاً يُعاد تثبيتُه مع درس اليوم</small></div>
      </div>` : ""}
    </div>`;
  }
  /* تفاصيلُ الركن لا تُعرض وهو مطفأ — أُغلق فلا شأن لإعداداته */
  const body = !v.on ? "" : `
    <div class="lvb-pbody">
      ${def.k === "tilawah" ? `<div class="lvb-ahead${ahead ? " on" : ""}">
        <div class="lvb-aheadtxt">${ic("swap", 14)}
          <strong>التلاوة تسبق الحفظ بمقداره</strong>
          <span class="muted">${ahead
            ? "تبدأ من بعد آخر الحفظ وتأخذ مقدارَه — ما سيُحفظ غداً يُتلى اليوم"
            : "مفكوكةٌ الآن: تُضبط بمداها ومقدارها كسائر الأركان"}</span></div>
        <button type="button" class="lvb-sw${ahead ? " on" : ""}"
          onclick="window.lvbAheadTog('${jsAttr(rid)}')"><span></span></button>
      </div>` : ""}
      <div class="lvb-posgrid${ahead ? " lvb-locked" : ""}">
        ${lvbAyahBox(rid, def.k, "from")}
        <span class="lvb-arrow">${ic("arrowLeft", 16)}</span>
        ${lvbAyahBox(rid, def.k, "to")}
      </div>
      ${ahead ? "" : lvbRangeWarn(rid, def.k, "", lvbCfgOf(row, def.k, ""))}
      <div class="${ahead ? "lvb-locked" : ""}">${lvbQtyDir(rid, def.k, "")}</div>
      ${def.kids.length ? `<div class="lvb-kids">
        <span class="lvb-kidlbl">${ic("plan", 13)} تُفعل تلقائياً مع ${esc(def.kidsOf)}:</span>
        ${def.kids.map(kd => `<button type="button" class="lvb-kid${v.kids[kd[0]] ? " on" : ""}"
          onclick="window.lvbKid('${jsAttr(rid)}','${def.k}','${kd[0]}')">${esc(kd[1])}</button>`).join("")}
      </div>
      ${def.kids.filter(kd => v.kids[kd[0]] && LVB_KID_PLAIN.indexOf(kd[0]) < 0)
        .map(kd => kd[0] === "tilawahNext"
        ? `<div class="lvb-kidcfg lvb-kidlinked">
            <div class="lvb-kidhead">${ic("swap", 13)} <strong>${esc(kd[1])}</strong>
              <span class="muted">مربوطةٌ بالحفظ — تأخذ مداه ومقدارَه، فما يُحفظ غداً يُتلى اليوم</span></div>
            <div class="lvb-kidlink">${lvbNextChip(rid)}</div>
          </div>`
        : LVB_KID_LESSONS.indexOf(kd[0]) > -1
        ? lvbKidLessons(rid, def.k, kd[0], kd[1])
        : kd[0] === "reviewExtra"
        ? lvbKidScope(rid, def.k, kd[0], kd[1])
        : `<div class="lvb-kidcfg">
            <div class="lvb-kidhead">${ic("plan", 13)} <strong>${esc(kd[1])}</strong></div>
            ${lvbQtyDir(rid, def.k, kd[0])}
          </div>`).join("")}` : ""}
    </div>`;
  return `<div class="lvb-p ${def.tone}${v.on ? " on" : ""}" data-k="${esc(def.k)}"${def.color
      ? ` style="--lvb-tone:${esc(def.color)}"` : ""}>
    <div class="lvb-phead"${def.color ? ` style="background:${esc(def.color)}"` : ""}>
      <span class="lvb-pico">${ic(def.icon, 16)}</span>
      <strong>${esc(def.h || "واجب")}</strong>
      <button type="button" class="lvb-sw${v.on ? " on" : ""}"
        title="${v.on ? "إلغاء التفعيل" : "تفعيل"}" role="switch" aria-checked="${v.on ? "true" : "false"}"
        onclick="window.lvbPTog('${jsAttr(rid)}','${def.k}')"><span></span></button>
      ${v.on && def.k !== "tathbit" ? `<span class="lvb-chip">${lvbRangeChip(v)}</span>` : ""}
    </div>
    ${body}
  </div>`;
}

/* =========================================================================
   إعداداتُ البرنامج في رأس المستوى — تُورَّث وتُخصَّص
   -------------------------------------------------------------------------
   يُفتح المستوى فتُرى إعداداتُ برنامجه في أعلاه: النطاق والانتقال والتكرار.
   وهي موروثةٌ ما لم تُخصَّص، فإن غُيّرت في مستوىً كُتبت فيه وحدَه ولم
   يتأثّر سواه — ويظهر عليها وسمُ «مخصَّص» وزرُّ ردٍّ إلى إعداد البرنامج.
   ========================================================================= */
function lvbPrgOf() {
  return (DB.programs || []).find(x => String(x.id) === String(LVB.pid)) || {};
}

/* قيمةُ إعدادٍ لمستوى: المخصَّصُ فيه، وإلا فالموروثُ من البرنامج */
function lvbOvr(row, key) {
  const o = row && row.ovr ? row.ovr : null;
  if (o && Object.prototype.hasOwnProperty.call(o, key)) return { v: o[key], own: true };
  const pr = lvbPrgOf();
  const d = { scopeKind: pr.scopeKind || "closed",
              defTransition: pr.defTransition || "approve",
              repeatMode: pr.repeatMode || "",
              repeatTimes: Number(pr.repeatTimes) || 1 };
  return { v: d[key], own: false };
}

function lvbPrgHead(row) {
  const scopes = typeof PRG_SCOPES !== "undefined" ? PRG_SCOPES : [];
  const trans  = typeof LV_TRANS_SHOWN !== "undefined" ? LV_TRANS_SHOWN : [];
  const reps   = typeof REPEAT_MODES !== "undefined" ? REPEAT_MODES : [];
  const rid = row.id;

  const fld = (label, key, opts) => {
    const st = lvbOvr(row, key);
    return `<div class="lvb-f">
      <label>${esc(label)}
        ${st.own ? `<span class="lvb-own">مخصَّص</span>
          <button type="button" class="lvb-reset"
            onclick="window.lvbOvrClear('${jsAttr(rid)}','${key}')">ردّ</button>` : ""}</label>
      <select onchange="window.lvbOvrSet('${jsAttr(rid)}','${key}',this.value)">
        ${opts.map(o => `<option value="${esc(o.k)}"${String(o.k) === String(st.v)
          ? " selected" : ""}>${esc(o.h)}</option>`).join("")}
      </select></div>`;
  };

  const times = lvbOvr(row, "repeatTimes");
  return `<div class="lvb-prg">
    <div class="lvb-prghead">${ic("info", 14)}
      <strong>إعدادات البرنامج</strong>
      <span class="muted">موروثةٌ من «${esc(lvbPrgOf().name || "البرنامج")}» — غيّرها هنا لهذا المستوى وحدَه</span></div>
    <div class="lvb-prggrid">
      ${fld("النطاق", "scopeKind", scopes)}
      ${/* «الانتقال» صار زرّاً مستقلاً أعلاه (lvbTransBox) بالمفتاح نفسِه
           defTransition — فلا يُعرض هنا مرّتين */ ""}
      ${fld("التكرار", "repeatMode", reps)}
      <div class="lvb-f"><label>عدد المرات
        ${times.own ? `<span class="lvb-own">مخصَّص</span>
          <button type="button" class="lvb-reset"
            onclick="window.lvbOvrClear('${jsAttr(rid)}','repeatTimes')">ردّ</button>` : ""}</label>
        <input type="number" min="1" max="10" dir="ltr" value="${esc(times.v)}"
          onchange="window.lvbOvrSet('${jsAttr(rid)}','repeatTimes',this.value)"></div>
    </div></div>`;
}

/* =========================================================================
   اعتمادُ الانتقال إلى المستوى التالي — زرٌّ لا قائمةٌ منسدلة
   -------------------------------------------------------------------------
   السؤالُ ثنائيٌّ في العمل: أيمضي الطالبُ وحدَه، أم ينتظر اعتمادَ المشرف؟
   فيُعرض أزراراً ظاهرةً لا خياراً مطويّاً في قائمة. والمفتاحُ المكتوبُ هو
   defTransition نفسُه، و«باختبار» باقٍ كما كان.
   ========================================================================= */
function lvbTransBox(row) {
  const rid = row.id;
  const st = lvbOvr(row, "defTransition");
  const trans = typeof LV_TRANS_SHOWN !== "undefined" ? LV_TRANS_SHOWN : [];
  const cur2 = String(st.v || "approve") === "auto" ? "approve" : String(st.v || "approve");
  const d = (trans.find(x => String(x.k) === cur2) || {}).d || "";
  return `<div class="lvb-trans">
    <div class="lvb-transhead">${ic("swap", 14)}
      <strong>اعتماد الانتقال إلى المستوى التالي</strong>
      ${st.own ? `<span class="lvb-own">مخصَّص</span>
        <button type="button" class="lvb-reset"
          onclick="window.lvbOvrClear('${jsAttr(rid)}','defTransition')">ردّ</button>`
        : `<span class="muted">موروثٌ من البرنامج</span>`}</div>
    <div class="lvb-segs">
      ${trans.map(t => `<button type="button" class="lvb-seg${cur2 === String(t.k) ? " on" : ""}"
        data-t="${esc(t.k)}"
        onclick="window.lvbOvrSet('${jsAttr(rid)}','defTransition','${jsAttr(t.k)}')"
        >${esc(t.h)}</button>`).join("")}
    </div>
    ${d ? `<small class="muted">${esc(d)}</small>` : ""}
  </div>`;
}

/* إعداداتُ المستوى المفتوح وحدَه — تُفتح بزرٍّ ولا تُعرض دائماً */
function lvbLevelCfg(row) {
  return `<div class="lvb-cfg">
    <div class="lvb-cfghead">${ic("settings", 14)}
      <strong>إعدادات هذا المستوى وحدَه</strong>
      <span class="muted">لا تمسّ بقيةَ المستويات — والعامُّ في صفحة البرنامج</span></div>
    ${lvbTransBox(row)}
    ${lvbPrgHead(row)}
  </div>`;
}

window.lvbCfg = function (rid) {
  LVB.cfg = String(LVB.cfg) === String(rid) ? "" : String(rid);
  if (LVB.cfg && String(LVB.open) !== String(rid)) LVB.open = String(rid);
  lvbRedraw();
};

window.lvbOvrSet = function (rid, key, val) {
  const row = lvbRow(rid);
  row.ovr = row.ovr || {};
  row.ovr[key] = key === "repeatTimes"
    ? Math.min(10, Math.max(1, Number(val) || 1)) : String(val);
  row.saved = false;
  lvbRedraw();
};

window.lvbOvrClear = function (rid, key) {
  const row = lvbRow(rid);
  if (row.ovr) { delete row.ovr[key];
    if (!Object.keys(row.ovr).length) row.ovr = null; }
  row.saved = false;
  lvbRedraw();
};

function lvbRow(rid) {
  return LVB.rows.find(r => String(r.id) === String(rid)) || { id: rid, pillars: {} };
}

function lvbCard(row, n) {
  const last = LVB.rows.length - 1;
  const open = String(LVB.open) === String(row.id);
  const cfgOn = open && String(LVB.cfg) === String(row.id);
  return `<div class="lvb-card${open ? " open" : ""}" data-lvb="${esc(row.id)}">
    <div class="lvb-head">
      <div class="lvb-ord">
        <button type="button" title="نقل لأعلى" aria-label="نقل المستوى لأعلى"${n === 0 ? " disabled" : ""}
          onclick="window.lvbMove('${jsAttr(row.id)}',-1)">${ic("arrowUp", 13)}</button>
        <span title="ترتيب المستوى">${toArabicDigits(n + 1)}</span>
        <button type="button" title="نقل لأسفل" aria-label="نقل المستوى لأسفل"${n === last ? " disabled" : ""}
          onclick="window.lvbMove('${jsAttr(row.id)}',1)">${ic("arrowDown", 13)}</button>
      </div>
      <strong class="lvb-title">${esc(row.name || "مستوى بدون اسم")}</strong>
      ${row.saved ? "" : `<span class="lvb-unsaved">غير محفوظ</span>`}
      <div class="lvb-acts">
        <button type="button" class="lvb-cfgbtn${cfgOn ? " on" : ""}"
          onclick="window.lvbCfg('${jsAttr(row.id)}')" aria-label="إعدادات هذا المستوى"
          title="إعدادات هذا المستوى">${ic("settings", 15)}</button>
        <button type="button" class="lvb-foldbtn${open ? " on" : ""}" onclick="window.lvbOpen('${jsAttr(row.id)}')"
          aria-label="${open ? "طيّ المستوى" : "فتح المستوى"}"
          title="${open ? "طيّ" : "فتح"}">${ic("arrowDown", 15)}</button>
        <button type="button" class="lvb-delbtn" onclick="window.lvbDel('${jsAttr(row.id)}')"
          aria-label="حذف المستوى" title="حذف المستوى">${ic("trash", 15)}</button>
      </div>
    </div>
    ${open ? `<div class="lvb-body">
      <div class="lvb-f lvb-wide"><label>اسم المستوى</label>
        <input value="${esc(row.name || "")}" placeholder="مثال: المستوى التمهيدي"
          oninput="window.lvbName('${jsAttr(row.id)}',this.value)"></div>
      ${cfgOn ? lvbLevelCfg(row) : ""}
      ${lvbPillarDefs().map(d => lvbPillarCard(row.id, d)).join("")}
      <div class="lvb-saverow">
        <span class="muted">احفظ المستوى ليُضاف إلى البرنامج</span>
        <button type="button" class="btn btn-primary"
          onclick="window.lvbSaveLevel('${jsAttr(row.id)}')">${ic("check", 15)} حفظ المستوى</button>
      </div>
    </div>` : ""}
  </div>`;
}

function lvbSection(pid, lvls) {
  lvbLoad(pid, lvls);
  lvbEnsureSurahs();   /* الفهرسُ أوّلاً وإلا لم تظهر إلا الفاتحة */
  const un = LVB.rows.filter(r => !r.saved).length;
  return `<section class="sp-card sp-wide2 lvb-sec" data-lvprog="${esc(pid)}">
    <div class="sp-cardhead">${ic("layers", 17)}
      <div><h3>المستويات</h3><p>${toArabicDigits(LVB.rows.length)} مستويات – أضف مستوى ثم احفظه لإضافته للبرنامج</p></div>
      <button class="btn btn-primary btn-sm ded-lvadd"
        onclick="window.lvbAdd()">${ic("plus", 15)} إضافة مستوى</button></div>

    ${LVB.rows.length
      ? `<div class="lvb-list">${LVB.rows.map((r, n) => lvbCard(r, n)).join("")}</div>`
      : `<div class="ded-lvempty">
           <span class="ded-lvico">${ic("layers", 22)}</span>
           <strong>لا توجد مستويات بعد</strong>
           <span>ابدأ بإضافة المستوى الأول لهذا البرنامج</span>
           <button class="btn btn-primary" onclick="window.lvbAdd()">${ic("plus", 16)} إضافة مستوى</button>
         </div>`}

    <div class="lvb-foot">
      <button class="btn btn-primary lvb-done" onclick="window.lvbSaveAll()">حفظ وإنهاء</button>
      <button class="btn btn-ghost" onclick="window.lvbBack()">رجوع</button>
      <span class="lvb-state">${un
        ? (un === 1 ? "مستوى واحد غير محفوظ" : toArabicDigits(un) + " مستويات غير محفوظة")
        : "كل التغييرات محفوظة"}</span>
    </div>
  </section>`;
}

/* ---- أفعالُ المحرِّر ---- */
/* صفحةُ البرنامج لوحةٌ مفتوحةٌ بـopenPanel لا صفحةٌ يرسمها mount — فإعادةُ
   الرسم تكون بإعادة فتحها. كان النداءُ mount() فتُرسم الصفحةُ الخلفية
   وتبقى اللوحةُ على حالها: يُضغط «إضافة مستوى» فلا يظهر شيء. */
/* =====================================================================
   قوائمُ السور تُملأ عند أوّل لمسة
   ---------------------------------------------------------------------
   أربعُ قوائمَ في البطاقة المفتوحة × مئةٍ وأربعَ عشرةَ سورة = ٤٥٦ عنصراً
   تُبنى مع كلّ إعادة رسم — وهي كلفةُ اللاجّ المحسوس عند إضافة مستوى.
   تُرسم القائمةُ الآن بخيارها المختار وحدَه، وتُملأ كاملةً حين يلمسها
   المستخدم، مرّةً واحدةً لكلّ قائمة.
   ===================================================================== */
/* =========================================================================
   آياتُ السورة — قائمةٌ بعددها لا حقلٌ مفتوح
   -------------------------------------------------------------------------
   كان حقلَ رقمٍ حرّاً: تُكتب فيه ٩٩٩ للفاتحة فيُقبَل. صار قائمةً من آيةٍ
   إلى آخر آيةٍ في السورة المختارة، تُملأ عند اللمس (فالبقرة وحدها ٢٨٦
   خياراً — لا تُبنى مع كلّ رسم)، ومع كلِّ تبديلِ سورةٍ تُبنى من جديد.
   ========================================================================= */
window.lvbFillAyah = function (el) {
  if (!el) return;
  const max = Number(el.getAttribute("data-max")) || 0;
  if (!max) { lvbEnsureSurahs(function () { lvbRedraw(); }); return; }
  if (el.dataset.full === String(max)) return;
  const cur2 = String(el.value || "1");
  let h = "";
  for (let i = 1; i <= max; i++) {
    h += '<option value="' + i + '"' + (String(i) === cur2 ? " selected" : "") +
         ">" + esc(toArabicDigits(i)) + "</option>";
  }
  el.innerHTML = h;
  el.value = cur2;
  el.dataset.full = String(max);
};

window.lvbFillSur = function (el) {
  if (!el || el.dataset.full === "1") return;
  const list = (typeof QSURAHS !== "undefined" && QSURAHS) ? QSURAHS : [];
  /* الفهرسُ لم يصل بعد: يُطلب ثمّ تُملأ القائمةُ نفسُها حين يصل */
  if (!list.length) { lvbEnsureSurahs(function () { lvbRedraw(); }); return; }
  const cur2 = String(el.value || "");
  /* «من الناس» تُعرض السورُ معكوسةً كما يمضي الحفظ */
  const ord = el.dataset.dir === "backward" ? list.slice().reverse() : list;
  el.innerHTML = ord.map(x => lvbSurOpt(x, cur2)).join("");
  el.value = cur2;
  el.dataset.full = "1";
};

function lvbRedraw() {
  /* الأرخصُ أوّلاً: يُستبدل قسمُ المستويات وحدَه في مكانه. وإعادةُ فتح
     اللوحة كلِّها تبني جداولَ الطلاب والخطط وبطاقاتِ الأركان من جديد —
     كلفةٌ لا داعيَ لها عند إضافة مستوى، ومعها يقفز التمرير إلى أعلى. */
  const sec = document.querySelector("#panelRoot .lvb-sec");
  if (sec && LVB.pid && String(LVB.loaded) === String(LVB.pid)) {
    /* موضعُ التمرير يُحفظ ويُستعاد: كلُّ نقرةٍ كانت تُرجع اللوحةَ إلى أعلاها
       حين يتغيّر طولُ القسم */
    const scr = sec.closest(".panel-body") || sec.closest(".side-panel");
    const top = scr ? scr.scrollTop : 0;
    const box = document.createElement("div");
    box.innerHTML = lvbSection(LVB.pid, []);
    const fresh = box.firstElementChild;
    if (fresh) {
      sec.parentNode.replaceChild(fresh, sec); prgvFolds();
      if (scr) scr.scrollTop = top;
      return;
    }
  }
  if (typeof window.lvlView === "function" && LVB.pid) { window.lvlView(LVB.pid); return; }
  mount();
}

window.lvbAdd = function () {
  LVB.rows.push({ id: "lv" + Date.now() + "-" + LVB.rows.length, rec: null,
                  name: "", saved: false, pillars: null, ovr: null });
  LVB.open = LVB.rows[LVB.rows.length - 1].id;
  lvbRedraw();
};
window.lvbOpen = function (rid) {
  LVB.open = String(LVB.open) === String(rid) ? "" : String(rid);
  if (String(LVB.cfg) !== String(LVB.open)) LVB.cfg = "";   /* إعداداتُ مستوىً لا تبقى على آخر */
  lvbRedraw();
};
window.lvbName = function (rid, v) {
  const r = lvbRow(rid); r.name = String(v || ""); r.saved = false;
  const t = document.querySelector('[data-lvb="' + rid + '"] .lvb-title');
  if (t) t.textContent = r.name || "مستوى بدون اسم";
};
window.lvbMove = function (rid, d) {
  const i = LVB.rows.findIndex(r => String(r.id) === String(rid));
  const j = i + d;
  if (i < 0 || j < 0 || j >= LVB.rows.length) return;
  const t = LVB.rows[i]; LVB.rows[i] = LVB.rows[j]; LVB.rows[j] = t;
  /* الترتيبُ تغيّر في الاثنين وحدهما — لا يُوسَم الباقي «غير محفوظ» */
  LVB.rows[i].saved = false; LVB.rows[j].saved = false;
  lvbRedraw();
};
/* حذفُ مستوىً ينقص العددَ في الجدول كذلك */
window.lvbDel = function (rid) {
  const i = LVB.rows.findIndex(r => String(r.id) === String(rid));
  if (i < 0) return;
  const r = LVB.rows[i];
  /* المستوى المحفوظ يُحذف من قاعدة البيانات أيضاً — فالسؤالُ أوجب */
  if (!needDelOk("المستوى «" + (r.name || "بدون اسم") + "»" +
      (r.rec ? " وما فيه من إعدادات" : ""),
      function () { window.lvbDel(rid); })) return;
  LVB.rows.splice(i, 1);
  if (r.rec) { try { persistDelete("levels", r.rec.id); } catch (e) { console.warn("persistDelete:", e); }
    const k = (DB.levels || []).findIndex(x => String(x.id) === String(r.rec.id));
    if (k > -1) DB.levels.splice(k, 1); }
  lvbRedraw();
  if (r.rec && typeof mount === "function") mount();
};
window.lvbPTog = function (rid, k) {
  const r = lvbRow(rid); const v = lvbPillar(r, k);
  v.on = !v.on; r.saved = false; lvbRedraw();
};
window.lvbKid = function (rid, k, kid) {
  const r = lvbRow(rid); const v = lvbPillar(r, k);
  v.kids[kid] = !v.kids[kid]; r.saved = false; lvbRedraw();
};
window.lvbSet = function (rid, k, field, val) {
  const r = lvbRow(rid); const v = lvbPillar(r, k);
  const bad0 = lvbRangeBad(v, v.dir);
  if (/A$/.test(field)) {
    /* الآيةُ لا تتجاوز آياتِ سورتها مهما كُتب */
    const mx = lvxSurahAyahs(field === "fromA" ? v.fromS : v.toS) || 0;
    let n = Math.max(1, Number(val) || 1);
    if (mx) n = Math.min(mx, n);
    v[field] = n;
  } else v[field] = Number(val) || 1;
  r.saved = false;
  if (k === "hifz") lvbSyncAhead(r);   /* التلاوةُ المربوطة تتبع الحفظ */
  /* تبديلُ السورة يغيّر سقفَ الآية: تُقصّ القيمةُ المتجاوزة ويُعاد الرسم
     ليُحدَّث السقفُ المعروض — أمّا الآيةُ فتُكتب بلا رسمٍ حفظاً للتركيز. */
  if (field === "fromS" || field === "toS") {
    const side = field === "fromS" ? "fromA" : "toA";
    const max = lvxSurahAyahs(v[field]) || 0;
    if (max && Number(v[side]) > max) v[side] = max;
    lvbRedraw();
    return;
  }
  /* صار المدى معكوساً أو عاد سليماً: يُرسم ليظهر التنبيهُ أو يختفي */
  if (lvbRangeBad(v, v.dir) !== bad0) { lvbRedraw(); return; }
  const chip = lvbChipEl(rid, k);
  if (chip) chip.innerHTML = lvbRangeChip(v);
};
window.lvbAyah = function (rid, k, side, d) {
  const v = lvbPillar(lvbRow(rid), k);
  const bad0 = lvbRangeBad(v, v.dir);
  const f = side + "A";
  const max = lvxSurahAyahs(side === "from" ? v.fromS : v.toS) || 9999;
  v[f] = Math.min(max, Math.max(1, (Number(v[f]) || 1) + d));
  lvbRow(rid).saved = false;
  const inp = document.getElementById("lvb_" + rid + "_" + k + "_" + side + "_a");
  if (inp) {
    /* القائمةُ قد تكون بخيارها الواحد: تُملأ أوّلاً وإلا لم تقبل القيمة */
    if (inp.tagName === "SELECT") window.lvbFillAyah(inp);
    inp.value = v[f];
  }
  if (k === "hifz") lvbSyncAhead(lvbRow(rid));   /* كما في lvbSet */
  if (lvbRangeBad(v, v.dir) !== bad0) { lvbRedraw(); return; }
  const chip = lvbChipEl(rid, k);
  if (chip) chip.innerHTML = lvbRangeChip(v);
};

/* «حفظ المستوى»: يُضاف إلى القائمة بلا كتابةٍ في القاعدة — والكتابةُ
   كلُّها في «حفظ وإنهاء» كما طُلب. */
window.lvbSaveLevel = function (rid) {
  const r = lvbRow(rid);
  if (!String(r.name || "").trim()) { showToast("اكتب اسم المستوى أوّلاً", "warn"); return; }
  const iss = lvbRangeIssue(r);
  if (iss) { showToast("«" + iss + "»: البداية بعد النهاية في الاتجاه المختار — صحّحها قبل الحفظ", "warn"); return; }
  r.saved = true; LVB.open = "";
  showToast("أُضيف «" + r.name + "» — اضغط «حفظ وإنهاء» لحفظه", "success");
  lvbRedraw();
};

window.lvbSaveAll = function () {
  const bad = LVB.rows.find(r => !String(r.name || "").trim());
  if (bad) { showToast("كل مستوى يحتاج اسماً", "warn"); LVB.open = bad.id; lvbRedraw(); return; }
  const inv = LVB.rows.find(r => lvbRangeIssue(r));
  if (inv) {
    showToast("«" + inv.name + "» · «" + lvbRangeIssue(inv) +
      "»: البداية بعد النهاية في الاتجاه المختار — صحّحها قبل الحفظ", "warn");
    LVB.open = inv.id; lvbRedraw(); return;
  }
  /* (٥٧٠) «حُفظ» بعد قبول الخادم — المستوى المرفوض يعود كما كان (والجديدُ يخرج من القائمة)
     وتبقى اللوحةُ مفتوحةً بتعديلاتها ليُعاد الحفظ */
  const items = [];
  LVB.rows.forEach(function (r, i) {
    const _was = r.rec ? JSON.parse(JSON.stringify(r.rec)) : null, _saved = r.saved;
    const rec = r.rec || { id: r.id, programId: LVB.pid, program: (recByName
      ? ((cur("programs") || []).find(p => String(p.id) === String(LVB.pid)) || {}).name : "") || "" };
    rec.name = r.name;
    rec.order = i + 1;
    rec.programId = String(LVB.pid);
    lvbSyncAhead(r);                  /* التلاوةُ المربوطة تُحفظ بقيمها المشتقّة */
    rec.pillars = r.pillars || {};
    rec.ovr = r.ovr || null;
    if (!r.rec) {
      if (!Array.isArray(DB.levels)) DB.levels = [];
      DB.levels.push(rec); r.rec = rec;
    }
    r.saved = true;
    items.push([rec, () => {
      r.saved = _saved;
      if (_was) recRestore(rec, _was);
      else { const k = DB.levels.indexOf(rec); if (k > -1) DB.levels.splice(k, 1); r.rec = null; }
    }]);
  });
  return saveManyOrUndo("levels", items).then(res => {
    const n = res.ok;
    if (res.bad) { lvbRedraw(); mount(); return false; }
    showToast("حُفظ البرنامج و" + toArabicDigits(n) + " من مستوياته", "success");
    LVB.open = ""; LVB.cfg = ""; lvbRedraw();
    /* الجدولُ خلف اللوحة يعرض عددَ المستويات والطلاب: يُعاد رسمُه ليظهر
       الجديدُ في الخارج لا في اللوحة وحدها */
    mount();
    return true;
  });
};

window.lvbBack = function () {
  const un = LVB.rows.filter(r => !r.saved).length;
  if (un) { showToast("لديك " + toArabicDigits(un) + " غير محفوظ — احفظ أو تابع", "warn"); }
  LVB.loaded = "";
  try { closePanel(); } catch (e) {}
  mount();
};

window.dedLevelAdd = function (pid) {
  if (isSysProgram(pid)) return;
  /* نموذجُ المستوى يبني قائمتَي السور من QSURAHS، وصفحةُ البرنامج قد تُفتح
     قبل تحميل الفهرس — فيُحمَّل أولاً ثم يُفتح النموذج. */
  const open = () => {
    LVX.prog = String(pid);
    LVX.reopen = String(pid);
    window.lvxForm();
  };
  if (typeof QSURAHS !== "undefined" && QSURAHS) { open(); return; }
  if (typeof window.Quran === "undefined" || !window.Quran.surahs) {
    showToast("تعذّر تحميل فهرس السور — أعد المحاولة", "warn"); return;
  }
  window.Quran.surahs()
    .then(list => { QSURAHS = list; open(); })
    .catch(() => showToast("تعذّر تحميل فهرس السور — أعد المحاولة", "warn"));
};

/* =========================================================================
   المستويات — كيانٌ لا نصٌّ متناثر
   -------------------------------------------------------------------------
   كانت مجموعة levels تُقرأ في موضعين ولا يكتبها شيء. وحين لا تجد سجلاً
   يستنتج النظام المستويات من نصوص داخل الخطط:

     return new Set(pl.map(x => x.level)).size;

   فلا يُعاد تسمية مستوى، ولا يُرتَّب، ولا يُحذف، ولا يحمل عدد أوجه ولا مدة.
   والشاشة تسمّى «البرامج والمستويات» وزرّها الوحيد: إضافة برنامج.
   ========================================================================= */

const LVX = { prog: "" };

function lvxOf(pid) {
  return (cur("levels") || [])
    .filter(x => String(x.programId) === String(pid))
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}

/* أسماء وردت في الخطط ولا سجل لها — تُعرض لتُستورد بنقرة */
function lvxInferred(pid) {
  const have = new Set(lvxOf(pid).map(x => String(x.name)));
  const names = new Set();
  (cur("plans") || []).forEach(p => {
    if (String(p.programId) !== String(pid)) return;
    if (p.level && !have.has(String(p.level))) names.add(String(p.level));
  });
  return [...names];
}

/* عددُ آيات سورةٍ من فهرس المصحف المحمَّل — لا رقمَ مكتوباً في الكود */
/* انتقالُ البرنامج الافتراضيّ — يرثه المستوى الجديد ولا يُفرض على القديم */
function lvxProgTrans() {
  const pr = (cur("programs") || []).find(x => String(x.id) === String(LVX.prog));
  return (pr && pr.defTransition) || "approve";
}

function lvxSurahAyahs(i) {
  if (!i || typeof QSURAHS === "undefined" || !QSURAHS) return 0;
  const s = QSURAHS.find(x => Number(x.i) === Number(i));
  return s ? Number(s.a) || 0 : 0;
}

/* تبديلُ السورة يضبط سقفَ حقل الآية ويقصّ قيمةً تجاوزته */
window.lvxAyahMax = function (which) {
  const sel = document.getElementById(which === "from" ? "lvxFrom" : "lvxTo");
  const inp = document.getElementById(which === "from" ? "lvxFromAyah" : "lvxToAyah");
  if (!sel || !inp) return;
  const max = lvxSurahAyahs(Number(sel.value));
  if (!max) { inp.removeAttribute("max"); return; }
  inp.max = max;
  if (which === "to") inp.value = max;
  else if (Number(inp.value) > max) inp.value = max;
};

/* موضعُ نهاية المستوى: سورةٌ وآية. يُستعمل في قياس الإتمام ومنع التجاوز. */
function lvEndPos(lv) {
  if (!lv || !lv.toSurah) return null;
  return { s: Number(lv.toSurah), a: Number(lv.toAyah) || lvxSurahAyahs(lv.toSurah) || 0 };
}
function lvStartPos(lv) {
  if (!lv || !lv.fromSurah) return null;
  return { s: Number(lv.fromSurah), a: Number(lv.fromAyah) || 1 };
}

/* هل تجاوز الموضعُ نهايةَ المستوى؟ المقارنةُ بالسورة ثم الآية. */
function lvPastEnd(lv, surah, ayah) {
  const e = lvEndPos(lv);
  if (!e || !e.a) return false;
  const s = Number(surah), a = Number(ayah) || 0;
  if (!s) return false;
  return s > e.s || (s === e.s && a > e.a);
}

/* =========================================================================
   (٦٤٣) مدى المستوى من أركانه — لمستويات «بنّاء المستويات»
   -------------------------------------------------------------------------
   المحرّكُ كان يقرأ حدودَ المستوى من fromSurah/toSurah ومقدارَه من qty
   (النموذجُ القديم وحدَه)، وبنّاءُ المستويات يكتب المدى في ركن الحفظ
   (pillars.hifz: fromS/fromA ← toS/toA بالاتجاه). فمستوىً بُني فيه لا يُعرف
   له آخر: لا يُكتشف إتمامُه فلا يُطلب اختبارٌ ويمضي الطالبُ إلى سور المستوى
   التالي، ولا يُعاد المستوى ولا آخرُ سوره مهما ضُبط التكرار.
   فيُقرأ المدى هنا بالاتجاه، ومنه يُحسب الإتمامُ والتكرار. والآيةُ ١ في
   النهاية (افتراضُ البنّاء حين لا تُختار آية) تُقرأ «آخرَ السورة».
   ========================================================================= */
function lvRangeOf(lv) {
  if (!lv) return null;
  const H = lv.pillars && lv.pillars.hifz;
  if (H && H.on === true && Number(H.fromS) > 0 && Number(H.toS) > 0) {
    const dir = H.dir === "backward" || H.dir === "forward" ? H.dir
      : (Number(H.fromS) > Number(H.toS) ? "backward" : "forward");
    const toA = Number(H.toA) > 1 ? Number(H.toA) : 0;          /* ٠ = آخرُ السورة */
    return { start: { s: Number(H.fromS), a: Math.max(1, Number(H.fromA) || 1) },
             end: { s: Number(H.toS), a: toA }, dir };
  }
  return null;
}
/* =========================================================================
   (٦٧٦) «الطالبُ في مستوى (جزء عم) ويظهر له حفظٌ من مستوىً آخر (القيامة ← المدثر)»
   -------------------------------------------------------------------------
   حارسُ «لا حفظَ بعد نهاية المستوى» كان لا يعمل إلّا بشرطين: معرّفُ المستوى في الخطة
   (plan.levelId)، ومستوىً من بنّاء المستويات (ركنُ الحفظ). فالطالبُ الذي مستواه مكتوبٌ
   في سجلّه وحدَه، أو مستواه من النموذج القديم (من سورة/إلى سورة)، يمضي بعد نهاية
   مستواه بلا حدّ. فيُعرف المستوى من الخطة ثمّ من سجلّ الطالب ثمّ باسمه في برنامجه،
   ويُقرأ مداه من ركن الحفظ أو من النموذج القديم.
   ========================================================================= */
function lvGuardRange(plan, st) {
  if (!plan) return null;
  const L = cur("levels") || [];
  const byId = id => id ? L.find(x => String(x.id) === String(id)) : null;
  let lv = byId(plan.levelId) || byId(st && st.levelId);
  if (!lv) {
    const nm = String((st && st.level) || plan.level || "").trim();
    if (nm) {
      const pid = String(plan.programId || (st && st.programId) || "");
      lv = L.find(x => String(x.name || "").trim() === nm && (!pid || String(x.programId) === pid)) ||
           L.find(x => String(x.name || "").trim() === nm);
    }
  }
  if (!lv) return null;
  const rg = lvRangeOf(lv);
  if (rg) return rg;
  const fs = Number(lv.fromSurah), ts = Number(lv.toSurah);
  if (fs > 0 && ts > 0) {
    const dir = fs > ts ? "backward" : (fs < ts ? "forward" : (dirOf(plan.direction) === "backward" ? "backward" : "forward"));
    return { start: { s: fs, a: Math.max(1, Number(lv.fromAyah) || 1) },
             end: { s: ts, a: Number(lv.toAyah) > 0 ? Number(lv.toAyah) : 0 }, dir };
  }
  return null;
}
window.lvGuardRange = lvGuardRange;

/* موضعٌ بالاتجاه: كلّما زاد كان أبعدَ في السير */
function lvKey(dir, s, a) {
  return (String(dir) === "backward" ? (115 - (Number(s) || 1)) : (Number(s) || 1)) * 1000 + (Number(a) || 0);
}
/* بلغ الواجبُ آخرَ سورته؟ الوسمُ إن وُجد، وإلّا عددُ آياتها من فهرس المصحف */
function asgSurahEnded(a) {
  if (!a || !a.toS) return false;
  if (a.surahEnd === true) return true;
  if (a.surahEnd === false) return false;
  const cnt = lvxSurahAyahs(a.toS);
  return cnt > 0 && Number(a.toA) >= cnt;
}
/* بلغ الواجبُ نهايةَ المدى؟ */
function lvReachedEnd(rg, a) {
  if (!rg || !a || !Number(a.toS)) return false;
  const e = rg.end;
  if (Number(a.toS) === e.s) {
    if (e.a) return Number(a.toA) >= e.a;
    return asgSurahEnded(a);
  }
  return lvKey(rg.dir, a.toS, 1) > lvKey(rg.dir, e.s, 999);
}
/* واجباتُ الحفظ المنجزة في هذا المستوى (من السجلّ كلِّه — الترحيلُ لا يُصفّر العدّ) */
function lvHifzDone(plan) {
  if (!plan) return [];
  return (asgOf(plan.studentId)).filter(a => a &&
    String(a.kind || "").indexOf("hifz") === 0 && a.status === "done" && Number(a.toS) > 0 &&
    (!a.levelId || String(a.levelId) === String(plan.levelId)));
}
/* (٦٥٢) ختمُ المستوى: واجبٌ يحوي آيةَ نهايته نفسَها (يبدأ قبلها أو عندها وينتهي عندها أو بعدها) —
   لا كلُّ واجبٍ بعد النهاية. كان كلُّ واجبٍ تجاوزها (طالبٌ مضى إلى ما بعد مستواه قبل الإصلاح، أو
   واجبٌ قديمٌ من خطةٍ سابقة) يُعدّ ختمةً، فيُحسب التكرارُ منتهياً والمستوى مكتملاً */
function lvCrossesEnd(rg, a) {
  if (!rg || !a || !Number(a.toS) || !Number(a.fromS)) return false;
  const endA = rg.end.a || (lvxSurahAyahs(rg.end.s) || 999);
  const ek = lvKey(rg.dir, rg.end.s, endA);
  const k1 = lvKey(rg.dir, a.fromS, a.fromA || 1), k2 = lvKey(rg.dir, a.toS, a.toA || 0);
  const lo = Math.min(k1, k2), hi = Math.max(k1, k2);
  if (lo <= ek && ek <= hi) return true;
  /* والمنتهي عند آخر سورة النهاية وعددُ آياتها غيرُ معروفٍ بعد */
  return Number(a.toS) === rg.end.s && !rg.end.a && asgSurahEnded(a);
}
/* كم مرّةً ختم المستوى */
function lvEndRounds(plan, rg) {
  return lvHifzDone(plan).filter(a => lvCrossesEnd(rg, a)).length;
}
/* آخرُ واجب حفظٍ منجزٍ في المستوى */
function lvLastDone(plan) {
  return lvHifzDone(plan).slice().sort((a, b) =>
    String(a.date || "").localeCompare(String(b.date || "")) || ((Number(a.ts) || 0) - (Number(b.ts) || 0))).pop() || null;
}
/* هل بقي على الطالب تكرارٌ عند نهاية المستوى؟ (المستوى كاملاً، أو آخرُ سورةٍ فيه) */
function lvRepeatPending(plan, rg) {
  const cfg = repeatCfg(plan);
  if (!cfg.mode || !rg) return false;
  if (cfg.mode === "level") return lvEndRounds(plan, rg) <= cfg.times;
  if (cfg.mode === "surah") {
    const n = lvHifzDone(plan).filter(a => Number(a.toS) === rg.end.s && asgSurahEnded(a)).length;
    return n <= cfg.times;
  }
  return false;
}

function lvxStudents(pid, levelName) {
  const s = new Set();
  (cur("plans") || []).forEach(p => {
    if (String(p.programId) !== String(pid)) return;
    if (levelName && String(p.level) !== String(levelName)) return;
    if (p.studentId) s.add(String(p.studentId));
  });
  return s.size;
}

window.lvxPick = function (v) { LVX.prog = String(v || ""); mount(); };

window.lvxForm = function (id) {
  if (!LVX.prog) { showToast("اختر البرنامج أولاً", "warn"); return; }
  const l = id ? (DB.levels || []).find(x => String(x.id) === String(id)) : null;
  const prog = (cur("programs") || []).find(p => String(p.id) === String(LVX.prog));
  const next = lvxOf(LVX.prog).length + 1;

  openModal(l ? "تعديل المستوى" : "إضافة مستوى", prog ? prog.name : "",
    `<input type="hidden" id="lvxId" value="${l ? esc(l.id) : ""}">
     <div class="form-grid">
      <div class="field full"><label>اسم المستوى <span class="req">*</span></label>
        <input id="lvxName" value="${l ? esc(l.name || "") : ""}" placeholder="مثال: المستوى الأول"></div>
      <div class="field"><label>الترتيب</label>
        <input id="lvxOrder" type="number" min="1" value="${l ? (l.order || 1) : next}"></div>
      <div class="field"><label>الحالة</label>
        <select id="lvxStatus">
          <option value="فعال"${!l || l.status !== "موقوف" ? " selected" : ""}>فعال</option>
          <option value="موقوف"${l && l.status === "موقوف" ? " selected" : ""}>موقوف</option>
        </select></div>
      <div class="field"><label>المقدار المطلوب</label>
        <input id="lvxQty" type="number" min="0" value="${l ? esc(l.qty || "") : ""}"
          placeholder="${esc((prog && prog.unit) || "وجه")}"></div>
      <div class="field"><label>المدة (أسابيع)</label>
        <input id="lvxWeeks" type="number" min="0" value="${l ? esc(l.weeks || "") : ""}"></div>
      <!-- حدود المستوى بالسور: يقوم عليها تكرار المستوى وقياس إتمامه -->
      <div class="field"><label>من سورة</label>
        <select id="lvxFrom" onchange="window.lvxAyahMax('from')">
          <option value="">— غير محدّد —</option>
          ${(typeof QSURAHS !== "undefined" ? QSURAHS : []).map(x =>
            `<option value="${x.i}"${l && Number(l.fromSurah) === x.i ? " selected" : ""}>${
              esc(x.n)}</option>`).join("")}</select></div>
      <!-- آيةُ البداية والنهاية: النطاقُ بالسورة وحدها لا يكفي — مستوىً
           ينتهي في وسط سورةٍ لا يُقاس إتمامُه ولا يُمنع تجاوزُه. الحدُّ
           الأقصى لكلّ حقلٍ يُقرأ من فهرس المصحف نفسِه (QSURAHS[].a). -->
      <div class="field"><label>من آية</label>
        <input id="lvxFromAyah" type="number" min="1"
          value="${l && l.fromAyah ? Number(l.fromAyah) : 1}"
          max="${lvxSurahAyahs(l ? l.fromSurah : 0) || 286}"></div>

      <div class="field"><label>إلى سورة</label>
        <select id="lvxTo" onchange="window.lvxAyahMax('to')">
          <option value="">— غير محدّد —</option>
          ${(typeof QSURAHS !== "undefined" ? QSURAHS : []).map(x =>
            `<option value="${x.i}"${l && Number(l.toSurah) === x.i ? " selected" : ""}>${
              esc(x.n)}</option>`).join("")}</select></div>
      <div class="field"><label>إلى آية</label>
        <input id="lvxToAyah" type="number" min="1"
          value="${l && l.toAyah ? Number(l.toAyah) : (lvxSurahAyahs(l ? l.toSurah : 0) || "")}"
          max="${lvxSurahAyahs(l ? l.toSurah : 0) || 286}"
          placeholder="آخر السورة"></div>

      <!-- نوع الانتقال: المواصفات تُلزم بضبطه في المستوى لا في البرنامج -->
      <!-- الافتراضُ من البرنامج: المستوى الجديد يرث طريقةَ انتقاله منه -->
      <div class="field"><label>الانتقال منه</label>
        <select id="lvxTrans" onchange="window.lvxTransChanged()">
          ${LV_TRANS_SHOWN.map(x => `<option value="${esc(x.k)}"${
            String((l ? (l.transitionType || "approve") : lvxProgTrans())).replace(/^auto$/, "approve") === x.k ? " selected" : ""}>${
            esc(x.h)}</option>`).join("")}</select>
        <small style="font-size:11px;color:var(--text-faint)" id="lvxTransHint">${
          esc(lvTransition(l || {}).d)}</small></div>

      <div class="field" id="lvxPassWrap"${
        (l ? l.transitionType : "") === "exam" ? "" : ' style="display:none"'}>
        <label>درجة النجاح ٪</label>
        <input id="lvxPass" type="number" min="1" max="100" dir="ltr"
          value="${l ? esc(l.passMark || 80) : 80}"></div>

      <div class="field full"><label>ملاحظة</label>
        <input id="lvxNote" value="${l ? esc(l.note || "") : ""}" placeholder="اختياري"></div>
     </div>`,
    `<button class="btn btn-primary" onclick="window.lvxSave()">${l ? "حفظ" : "إضافة"}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.lvxSave = function () {
  const id = val("#lvxId");
  const name = (val("#lvxName") || "").trim();
  if (!name) { showToast("اسم المستوى مطلوب", "warn"); return; }

  /* لا مستويان بالاسم نفسه في برنامج واحد — الخطط تربط بالاسم */
  const clash = lvxOf(LVX.prog).some(x =>
    String(x.name) === name && String(x.id) !== String(id));
  if (clash) { showToast("يوجد مستوى بهذا الاسم في البرنامج", "warn"); return; }

  const prog = (cur("programs") || []).find(p => String(p.id) === String(LVX.prog));
  const old = id ? (DB.levels || []).find(x => String(x.id) === String(id)) : null;
  const oldName = old ? String(old.name) : "";

  const rec = Object.assign({}, old || {}, {
    id: id || "lv" + Date.now(),
    programId: String(LVX.prog),
    program: prog ? prog.name : "",
    name,
    order: Number(val("#lvxOrder")) || 1,
    status: val("#lvxStatus") || "فعال",
    qty: Number(val("#lvxQty")) || 0,
    weeks: Number(val("#lvxWeeks")) || 0,
    unit: (prog && prog.unit) || "وجه",
    note: val("#lvxNote") || "",
    fromSurah: Number(val("#lvxFrom")) || 0,
    toSurah: Number(val("#lvxTo")) || 0,
    /* الآيةُ تُحفظ مع السورة: بها يُحدّ المستوى فعلاً لا بالسورة وحدها */
    fromAyah: Math.max(1, Number(val("#lvxFromAyah")) || 1),
    toAyah: Number(val("#lvxToAyah")) || lvxSurahAyahs(Number(val("#lvxTo"))) || 0,
    transitionType: val("#lvxTrans") || "approve",
    passMark: Math.max(1, Math.min(100, Number(val("#lvxPass")) || 80))
  });

  if (!Array.isArray(DB.levels)) DB.levels = [];
  const i = DB.levels.findIndex(x => String(x.id) === String(rec.id));
  const _prev = i > -1 ? DB.levels[i] : null;
  if (i > -1) DB.levels[i] = rec; else DB.levels.push(rec);

  /* (٥٩٥) المستوى يُحفظ أوّلاً؛ فإن رُفض عاد كما كان (أو خرج الجديد) ولم تُمسّ الخطط،
     وبقيت النافذةُ — ولا يُعلن «حُدّث/أُضيف» */
  return saveOrUndo("levels", rec, () => {
    const k = DB.levels.indexOf(rec);
    if (k > -1) { if (_prev) DB.levels[k] = _prev; else DB.levels.splice(k, 1); }
  }).then(ok => {
    if (!ok) return false;

    /* الخطط تحمل اسم المستوى نصاً: إعادة التسمية تُحدَّث فيها وإلا انقطع
       ارتباطها وظهرت تحت اسم لا وجود له. */
    let moved = 0;
    if (oldName && oldName !== name) {
      (DB.plans || []).forEach(p => {
        if (String(p.programId) !== String(LVX.prog)) return;
        if (String(p.level) !== oldName) return;
        p.level = name; p.levelId = rec.id;
        persistSet("plans", p); moved++;
      });
    }

    closeModal();
    showToast((id ? "حُدّث المستوى" : "أُضيف المستوى") +
              (moved ? ` وحُدّثت ${toArabicDigits(moved)} خطة` : ""), "success");
    mount();
    /* أُضيف من صفحة البرنامج وهي ما زالت مفتوحة: تُعاد لتُظهر المستوى الجديد */
    const back = LVX.reopen; LVX.reopen = "";
    if (back && back === String(LVX.prog) &&
        document.querySelector('#panelRoot [data-lvprog="' + back + '"]')) {
      window.lvlView(back);
    }
    return true;
  });
};

window.lvxDelete = function (id) {
  const l = (DB.levels || []).find(x => String(x.id) === String(id));
  if (!l) return;
  const n = lvxStudents(l.programId, l.name);
  /* المرتبطة بالمعرّف تُحصى وحدها: هي التي ينقطع ربطها فعلاً */
  const linked = (cur("plans") || []).filter(p => String(p.levelId) === String(l.id)).length;

  openModal("حذف المستوى", "",
    noteCard(`سيُحذف المستوى <strong>${esc(l.name)}</strong> نهائياً.` +
      (n ? ` ويرتبط باسمه <strong>${toArabicDigits(n)}</strong> طالباً` +
           (linked ? ` منها <strong>${toArabicDigits(linked)}</strong> خطة مربوطة بمعرّفه` : "") +
           ` — الخطط لا تُحذف، لكنها تفقد ارتباطها بسجل المستوى.` : "")),
    `<button class="btn btn-danger" onclick="window.lvxDeleteDo('${jsAttr(id)}')">حذف نهائي</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.lvxDeleteDo = function (id) {
  const i = (DB.levels || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.levels.splice(i, 1); persistDelete("levels", id); }
  closeModal();
  showToast("حُذف المستوى", "success");
  mount();
};

/* استيراد الأسماء الواردة في الخطط بلا سجل */
window.lvxImport = function () {
  const names = lvxInferred(LVX.prog);
  if (!names.length) { showToast("لا مستويات جديدة في الخطط", "info"); return; }

  const prog = (cur("programs") || []).find(p => String(p.id) === String(LVX.prog));
  const start = lvxOf(LVX.prog).length;
  if (!Array.isArray(DB.levels)) DB.levels = [];

  /* (٥٧١) «استُوردت» بعد قبول الخادم — وما رُفض يخرج من القائمة */
  const items = names.map((n, i) => {
    const rec = {
      id: "lv" + Date.now() + "-" + i,
      programId: String(LVX.prog), program: prog ? prog.name : "",
      name: n, order: start + i + 1, status: "فعال",
      qty: 0, weeks: 0, unit: (prog && prog.unit) || "وجه",
      note: "مستورد من الخطط"
    };
    DB.levels.push(rec);
    return [rec, () => { const k = DB.levels.indexOf(rec); if (k > -1) DB.levels.splice(k, 1); }];
  });

  return saveManyOrUndo("levels", items).then(res => {
    if (res.bad) { mount(); return false; }
    showToast("استُوردت " + toArabicDigits(res.ok) + " مستويات", "success");
    mount();
    return true;
  });
};

/* خطط سابقة تحمل اسم المستوى نصاً بلا معرّف: تُربط بمطابقة الاسم.
   دون هذا يبقى الربط ناقصاً في كل ما أُنشئ قبل تسجيل المستويات. */
function lvxOrphanPlans(pid) {
  const names = new Map();
  lvxOf(pid).forEach(l => names.set(String(l.name), l.id));
  return (cur("plans") || []).filter(p =>
    String(p.programId) === String(pid) && !p.levelId &&
    p.level && names.has(String(p.level)));
}

window.lvxLinkPlans = function () {
  const orphans = lvxOrphanPlans(LVX.prog);
  if (!orphans.length) { showToast("لا خطط تحتاج ربطاً", "info"); return; }

  const names = new Map();
  lvxOf(LVX.prog).forEach(l => names.set(String(l.name), l.id));

  /* (٥٧١) «رُبطت» بعد قبول الخادم — وما رُفض يعود بلا ربط */
  const items = orphans.map(p => {
    const had = Object.prototype.hasOwnProperty.call(p, "levelId"), prev = p.levelId;
    p.levelId = names.get(String(p.level));
    return [p, () => { if (had) p.levelId = prev; else delete p.levelId; }];
  });

  return saveManyOrUndo("plans", items).then(res => {
    if (res.bad) { mount(); return false; }
    showToast("رُبطت " + toArabicDigits(res.ok) + " خطة بمستوياتها", "success");
    mount();
    return true;
  });
};

/* الترتيب: تحريك بخطوة واحدة أعلى أو أسفل — أوضح من كتابة رقم بلا مرجع */
window.lvxMove = function (id, dir) {
  const rows = lvxOf(LVX.prog);
  const i = rows.findIndex(x => String(x.id) === String(id));
  const j = i + (dir === "up" ? -1 : 1);
  if (i < 0 || j < 0 || j >= rows.length) return;

  const a = rows[i], b = rows[j];
  const _ua = objUndo(a), _ub = objUndo(b);
  const t = Number(a.order) || i + 1;
  a.order = Number(b.order) || j + 1;
  b.order = t;

  /* (٧٣٢) المرفوضُ يعود لترتيبه — كان يبقى مبدَّلاً في الشاشة وحدَها */
  mount();
  return Promise.all([saveOrUndo("levels", a, _ua), saveOrUndo("levels", b, _ub)]).then(r => r.every(Boolean));
};

/* اللوحة — تُلحق بشاشة «البرامج والمستويات» */
function lvxPanel() {
  const progs = cur("programs") || [];
  if (!progs.length) return "";
  if (!LVX.prog) LVX.prog = String(progs[0].id);

  const rows = lvxOf(LVX.prog);
  const extra = lvxInferred(LVX.prog);
  const prog = progs.find(p => String(p.id) === String(LVX.prog));
  const unit = (prog && prog.unit) || "وجه";

  const body = rows.length ? rows.map((l, i) => {
    const n = lvxStudents(l.programId, l.name);
    return `<tr>
      <td class="pt-num">${toArabicDigits(l.order || "—")}</td>
      <td><strong>${esc(l.name)}</strong>${l.note
        ? `<div class="muted" style="font-size:11.5px">${esc(l.note)}</div>` : ""}</td>
      <td>${l.qty ? toArabicDigits(l.qty) + " " + esc(l.unit || unit) : '<span class="muted">—</span>'}</td>
      <td>${l.weeks ? toArabicDigits(l.weeks) + " أسبوع" : '<span class="muted">—</span>'}</td>
      <td class="pt-num">${toArabicDigits(n)}</td>
      <td><span class="pt-badge ${l.status === "موقوف" ? "off" : "on"}">${esc(l.status || "فعال")}</span></td>
      <td class="pt-actions">
        <button class="row-btn" onclick="window.lvxMove('${jsAttr(l.id)}','up')"
          title="أعلى" ${i === 0 ? "disabled" : ""}>▲</button>
        <button class="row-btn" onclick="window.lvxMove('${jsAttr(l.id)}','down')"
          title="أسفل" ${i === rows.length - 1 ? "disabled" : ""}>▼</button>
        <button class="row-btn" onclick="window.lvxForm('${jsAttr(l.id)}')" title="تعديل">${ic("edit", 14)}</button>
        <button class="row-btn" onclick="window.lvxDelete('${jsAttr(l.id)}')" title="حذف">${ic("trash", 14)}</button>
      </td></tr>`;
  }).join("")
    : `<tr><td colspan="7" style="text-align:center;padding:26px" class="muted">
        لا مستويات مسجّلة لهذا البرنامج.</td></tr>`;

  return `<div class="card" style="margin-top:18px">
    <div class="fac-toolbar">
      <div>
        <strong style="font-size:15px">المستويات</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          المستوى كيان يُسمّى ويُرتَّب ويُحذف — لا نصٌّ يُستنتج من الخطط</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;margin-inline-start:auto">
        <select class="filter-sel" onchange="window.lvxPick(this.value)">
          ${progs.map(p => `<option value="${esc(p.id)}"${String(p.id) === LVX.prog
            ? " selected" : ""}>${esc(p.name)}</option>`).join("")}</select>
        <button class="fac-tbtn add" onclick="window.lvxForm()" title="إضافة مستوى">+</button>
      </div>
    </div>

    ${(() => {
      const orph = lvxOrphanPlans(LVX.prog).length;
      return orph ? `<div class="note-card" style="margin:0 16px 12px">
        <p><strong>${toArabicDigits(orph)}</strong> خطة تحمل اسم مستوى بلا ارتباط بسجلّه —
        فتغيير اسم المستوى لا يصلها.
        <button class="btn btn-ghost btn-sm" onclick="window.lvxLinkPlans()"
          style="margin-inline-start:8px">ربطها الآن</button></p></div>` : "";
    })()}

    ${extra.length ? `<div class="note-card" style="margin:0 16px 12px">
      <p>وُجد <strong>${toArabicDigits(extra.length)}</strong> مستوى مذكوراً في الخطط بلا سجل:
      ${esc(extra.slice(0, 5).join(" · "))}${extra.length > 5 ? " …" : ""}
      <button class="btn btn-ghost btn-sm" onclick="window.lvxImport()"
        style="margin-inline-start:8px">استيرادها</button></p></div>` : ""}

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>#</th><th>المستوى</th><th>المقدار</th><th>المدة</th>
        <th>الطلاب</th><th>الحالة</th><th></th></tr></thead>
      <tbody>${body}</tbody></table></div></div>
  </div>`;
}

/* إعدادات المصحف والتقييم: لوحة الألوان وأوزان الخصم وحدّ الاعتماد */

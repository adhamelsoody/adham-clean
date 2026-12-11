/* =========================================================================
   ذات القرآنية — القائمة والتنقّل · الأدوار · النوافذ · المعلّم المساعد
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================
   NAV RENDER + ROUTER
   ========================================================= */
/* =========================================================================
   شريط التنقّل السفليّ — للجوّال
   -------------------------------------------------------------------------
   القائمةُ الجانبية على الجوّال درجٌ يُفتح بزرّ، فكلُّ تنقّلٍ ضغطتان: زرُّ
   القائمة ثمّ البند. والمعلّمُ يتنقّل بين شاشاته عشراتِ المرّات في الحلقة.

   أربعةُ بنودٍ في متناول الإبهام أسفلَ الشاشة: الأكثرُ استعمالاً لكلّ دور.
   والباقي في الدرج كما كان — لا يُفقد شيء.
   ========================================================================= */
const TABBAR = {
  /* الأربعةُ التي نصّت عليها الوثيقة. و«حلقة اليوم» و«التحضير» و«التسميع»
     لم تُحذف — شاشاتُها باقيةٌ في PAGES وفي قائمة NAV.teacher، وإعادتُها
     إلى الشريط سطرٌ واحدٌ هنا. */
  teacher: [
    { id: "dashboard", label: "الرئيسية",     icon: "grid" },
    { id: "messages",  label: "المحادثات",    icon: "chat" },
    { id: "report",    label: "تقرير المعلم", icon: "report" },
    { id: "settings",  label: "الإعدادات",    icon: "settings" }
  ],
  /* النوافذُ الخمس التي نصّت عليها مواصفاتُ موقع الطالب. و«واجب اليوم»
     و«سير الخطة» لم يُحذفا — هما في القائمة الجانبية كما كانا. */
  student: [
    { id: "dashboard", label: "الرئيسية",        icon: "grid" },
    { id: "mushaf",    label: "المصحف التفاعلي", icon: "book" },
    { id: "reports",   label: "التقارير",        icon: "report" },
    { id: "store",     label: "المتجر",          icon: "gift" },
    { id: "settings",  label: "الإعدادات",       icon: "settings" }
  ],
  parent: [
    { id: "dashboard", label: "الرئيسية",        icon: "grid" },
    { id: "mushaf",    label: "المصحف التفاعلي", icon: "book" },
    { id: "reports",   label: "التقارير",        icon: "report" },
    { id: "store",     label: "المتجر",          icon: "gift" },
    { id: "settings",  label: "الإعدادات",       icon: "settings" }
  ]
};

/* القائمةُ الجانبية (Hamburger) تُخفى حيث يكون التنقّلُ بالشريط السفليّ:
   نصّت الوثيقةُ على ألّا تُستعمل للتنقّل الرئيسيّ في تطبيق المعلم. وهي
   إخفاءٌ لا حذف — الشاشاتُ كلُّها باقيةٌ وتُفتح من الشريط ومن الروابط. */
function hideSideNavFor(iface) {
  const bar = document.querySelector(".sidebar");
  const btn = document.getElementById("menuToggle");
  /* يُخفى الشريطُ متى لم يكن لواجهته بنود — وللمعلّم بنودٌ بطلبٍ صريح
     (حلقاتي · المصحف · طلبات الاختبارات · الإعدادات · الخروج) فيظهر. */
  const items = (navFor(iface)) || [];
  const off = !items.length;
  /* زرُّ الخروج في ذيل الشريط (يضعه auth.js لكلّ الأدوار) يُخفى متى صار
     الخروجُ بنداً في القائمة نفسِها — فلا يتكرّر أمام المعلّم. */
  try {
    const lo = document.getElementById("logoutBtn");
    if (lo) lo.style.display = items.some(x => x && x.act === "tchLogout") ? "none" : "";
  } catch (e) { softFail("hideSideNavFor", e); }
  if (bar) bar.classList.toggle("nav-off", off);
  if (btn) btn.style.display = off ? "none" : "";
  try { document.body.classList.toggle("nav-off", off); } catch (e) { softFail("hideSideNavFor", e); }
  /* وسمُ الواجهة على <body>: التنسيقُ يبني عليه ما يخصُّ واجهةً بعينها —
     كرفع الشريط العلويّ عن الطالب وحدَه دون أن يُمسّ شريطُ غيره. */
  try { document.body.setAttribute("data-iface", String(iface || "")); } catch (e) { softFail("hideSideNavFor", e); }
}

function renderTabBar() {
  try { hideSideNavFor(STATE.iface); } catch (e) { softFail("renderTabBar", e); }
  /* الشريطُ يُنشأ إن لم يكن في الصفحة: نسخةُ index.html المخزَّنةُ في
     عامل الخدمة قد تكون قديمةً بلا <nav id="tabbar">، فيختفي الشريطُ
     السفليُّ في الجوّال ولا سبيلَ إلى شاشاته. */
  let el = document.getElementById("tabbar");
  if (!el) {
    try {
      el = document.createElement("nav");
      el.id = "tabbar";
      el.className = "tabbar";
      el.setAttribute("aria-label", "التنقّل السريع");
      document.body.appendChild(el);
    } catch (e) { return; }
  }
  if (!el) return;

  const items = TABBAR[STATE.iface];
  if (!items) { el.innerHTML = ""; el.style.display = "none"; return; }

  /* ما لا شاشةَ له يُطرح: المتجرُ مثلاً قد يكون مطفأً في الإعدادات.
     وما منعته الإدارةُ في «تطبيق الطالب» يُطرح كذلك — للطالب ووليّ أمره
     وحدَهما، فلا يُمسّ شريطُ المعلّم. */
  const stu = STATE.iface === "student" || STATE.iface === "parent";
  const live = items.filter(it => PAGES[STATE.iface + "/" + it.id] &&
    (!stu || typeof stuAppOn !== "function" || stuAppOn("show." + it.id) ||
     ["dashboard", "settings"].indexOf(it.id) > -1));
  if (!live.length) { el.innerHTML = ""; el.style.display = "none"; return; }

  el.style.display = "";
  /* صنفُ المعلّم: شكلُ الشريط السفليّ المطلوب — المفعَّلُ وحدَه باسمه */
  try { el.classList.toggle("tb-teacher", STATE.iface === "teacher"); } catch (e) { softFail("renderTabBar", e); }

  el.innerHTML = live.map(it =>
    `<button type="button" class="tb-item${it.id === STATE.page ? " on" : ""}"
      data-action="nav" data-page="${it.id}">
      ${ic(it.icon, 21)}<span>${esc(it.label)}</span>
    </button>`).join("");
}

/* أرقامُ المعلّم تحت اسمه في القائمة الجانبية — بطلبٍ صريح:
   عددُ حلقاته وطلابه ومساجده وتخصّصُه. والمساجدُ تُحصى من حلقاته
   لا من سجلّه، فمن له حلقاتٌ في مسجدين يرى اثنين. */
/* اسمُ البرنامج في صدر الشريط: منشأةُ المعلّم كما هي في سجلّه —
   مسجدُه، وإلا مجمّعُه، وإلا اسمُ النظام. */
function tchFacilityName() {
  try {
    const t = myTeacherRecord();
    if (t && t.mosque) return String(t.mosque);
    if (t && t.mosqueId) {
      const m = (cur("mosques") || []).find(x => String(x.id) === String(t.mosqueId));
      if (m && m.name) return String(m.name);
    }
    const cx = complexName((t && t.complexId) || (STATE && STATE.complexId));
    if (cx) return String(cx);
  } catch (e) { softFail("tchFacilityName", e); }
  return "ذات القرآنية";
}
window.tchFacilityName = tchFacilityName;

/* الشريطُ العلويُّ عند المعلّم: اسمُ البرنامج والتنبيهاتُ والتحضيرُ فقط —
   بطلبٍ صريح. وما عداه يُخفى له وحدَه ويعود لغيره كما كان (إخفاءٌ لا حذف). */
const TCH_TOP_HIDE = ["#menuToggle", ".org-select", "#topFilters",
                      "#btnMsg", "#btnRefresh", ".user-chip"];

function tchTopbarTrim() {
  try {
    const bar = document.querySelector(".topbar");
    if (!bar) return;
    const on = !!(STATE && STATE.iface === "teacher");
    /* الصنفُ يدفع كتلةَ الأزرار إلى أقصى اليسار، فالتنبيهاتُ يساراً بطلبٍ صريح */
    try { bar.classList.toggle("tch-top-min", on); } catch (e) { softFail("tchTopbarTrim", e); }
    /* =====================================================================
       الواجهةُ تُحفظ على الجهاز ليُطبَّق تقليمُها قبل أوّل رسم
       ---------------------------------------------------------------------
       هذا التقليمُ يجري في آخر أوّل رسم — بعد المصادقة وقراءة الملفّ
       وتحميل البيانات — فيرى المعلّمُ ثوانيَ شريطَ الإدارة كاملاً ثمّ
       يختفي أمامه. فتُحفظ واجهتُه هنا، وتقرؤها ترويسةُ index.html قبل
       أوّل رسمٍ فتضع الوسمَ، ويُخفي التنسيقُ ما سيُخفى على كلّ حال.
       والوسمُ يُنزع هنا لغير المعلّم، فلا يُحجب عن أحدٍ ما هو له.
       ===================================================================== */
    try {
      const de = document.documentElement;
      if (de) de.classList.toggle("tch-boot", on);
      localStorage.setItem("mirath_iface", on ? "teacher" : "");
    } catch (e) { softFail("tchTopbarTrim", e); }

    TCH_TOP_HIDE.forEach(sel => {
      const list = bar.querySelectorAll(sel);
      for (let i = 0; i < list.length; i++) list[i].style.display = on ? "none" : "";
    });

    let b = document.getElementById("tchBrand");
    if (!on) { if (b && b.parentNode) b.parentNode.removeChild(b); return; }
    if (!b) {
      b = document.createElement("span");
      b.id = "tchBrand";
      b.className = "tch-brand";
      /* يُدرج في الشريط نفسِه لا داخل كتلةٍ منه، فيتوسّط بينها وبين
         كتلة الأزرار بلا تراكبٍ على الشاشات الضيّقة. */
      const left = bar.querySelector(".topbar-left");
      if (left) bar.insertBefore(b, left); else bar.appendChild(b);
    }
    /* الاسمُ هو منشأةُ المعلّم لا اسمَ النظام: مسجدُه، وإلا مجمّعُه */
    b.textContent = tchFacilityName();
  } catch (e) { softFail("tchTopbarTrim", e); }
}
window.tchTopbarTrim = tchTopbarTrim;
/* زرُّ التحضير في الشريط العلويّ بجوار جرس التنبيهات — بطلبٍ صريح.
   يُركَّب للمعلّم وحدَه ويُنزع لغيره، وحالتُه تُراجَع مع كلّ رسم فيظهر
   «حضوري مسجَّل» فور التسجيل بلا إعادة تحميل. */
function tchTopCheckBtn() {
  try {
    const bar = document.querySelector(".topbar .topbar-left");
    let b = document.getElementById("tchCheckTop");

    if (!bar || !STATE || STATE.iface !== "teacher") {
      if (b && b.parentNode) b.parentNode.removeChild(b);
      return;
    }

    if (!b) {
      b = document.createElement("button");
      b.id = "tchCheckTop";
      b.type = "button";
      b.className = "icon-btn tch-top-check";
      b.onclick = function () { if (window.tchCheckIn) window.tchCheckIn(); };
      const bell = document.getElementById("btnNotif");
      if (bell && bell.parentNode === bar) bar.insertBefore(b, bell);
      else bar.insertBefore(b, bar.firstChild);
    }

    const done = (!!tchMyAtt(todayISO()));
    b.classList.toggle("done", done);
    b.title = done ? "حضوري مسجَّل" : "التحضير";
    b.setAttribute("aria-label", b.title);
    b.innerHTML = ic("attend", 20);
  } catch (e) { softFail("tchTopCheckBtn", e); }
}
window.tchTopCheckBtn = tchTopCheckBtn;

/* (٦٤٩) زرُّ «إعادة التحميل» في شريط المعلّم — بطلبٍ صريح: الموقعُ المثبَّتُ على الشاشة الرئيسية
   لا شريطَ عناوين فيه ولا سحبَ للتحديث، فلا يُعاد تحميلُه إلّا بإغلاقه. يطلب نسخةَ الموقع الأحدث
   (تحديثُ عامل الخدمة) ثمّ يُعيد فتح الصفحة: فتُقرأ البياناتُ كلُّها من الخادم بالنسخة الأحدث.
   للمعلّم وحدَه، ويُنزع لغيره — كزرّ التحضير بجواره */
window.tchHardReload = function () {
  const btn = document.getElementById("tchReloadTop");
  if (btn) { btn.disabled = true; btn.classList.add("spin"); }
  const go = () => { try { location.reload(); } catch (e) { location.href = location.href; } };
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      const t = setTimeout(go, 2500);            /* لا ينتظر الشبكةَ البطيئة أكثر من ثانيتين ونصف */
      navigator.serviceWorker.getRegistration().then(r => (r && r.update ? r.update() : null))
        .catch(e => console.warn("تحديث عامل الخدمة:", e))
        .then(() => { clearTimeout(t); go(); });
      return;
    }
  } catch (e) { console.warn("إعادة التحميل:", e); }
  go();
};
function tchTopReloadBtn() {
  try {
    const bar = document.querySelector(".topbar .topbar-left");
    let b = document.getElementById("tchReloadTop");
    if (!bar || !STATE || STATE.iface !== "teacher") {
      if (b && b.parentNode) b.parentNode.removeChild(b);
      return;
    }
    if (!b) {
      b = document.createElement("button");
      b.id = "tchReloadTop";
      b.type = "button";
      b.className = "icon-btn tch-top-reload";
      b.title = "إعادة التحميل";
      b.setAttribute("aria-label", "إعادة التحميل");
      b.onclick = function () { window.tchHardReload(); };
      b.innerHTML = ic("refresh", 20);
      const chk = document.getElementById("tchCheckTop");
      if (chk && chk.parentNode === bar) bar.insertBefore(b, chk);
      else bar.insertBefore(b, bar.firstChild);
    }
  } catch (e) { softFail("tchTopReloadBtn", e); }
}
window.tchTopReloadBtn = tchTopReloadBtn;

function navWhoStats() {
  try {
    const t = myTeacherRecord();
    if (!t) return "";

    const mine = (cur("circles") || []).filter(c => c &&
      (String(c.teacherId) === String(t.id) ||
        (Array.isArray(c.assistants) && c.assistants.indexOf(String(t.id)) > -1)));

    const kids = (cur("students") || []).filter(s => s && s.status !== "متوقف" &&
      mine.some(c => String(c.id) === String(s.circleId))).length;

    const msq = {};
    mine.forEach(c => { const m = String(c.mosqueId || ""); if (m) msq[m] = 1; });
    if (!Object.keys(msq).length && t.mosqueId) msq[String(t.mosqueId)] = 1;

    const rows = [
      ["عدد الحلقات", toArabicDigits(mine.length)],
      ["عدد الطلاب",  toArabicDigits(kids)],
      ["عدد المساجد", toArabicDigits(Object.keys(msq).length)],
      ["التخصص",      t.spec || t.qual || "—"]
    ];
    return `<div class="nav-who-bits">${rows.map(([h, v]) =>
      `<div><span>${esc(h)}</span><b>${esc(String(v))}</b></div>`).join("")}</div>`;
  } catch (e) { return ""; }
}
window.navWhoStats = navWhoStats;

function renderNav() {
  const nav = $("#nav");
  if (!nav) return;
  /* البنود التي لا يُتيحها مستواه تُخفى: من رأى زرّاً ثمّ مُنع ظنّ العطل */
  const items = navFor(STATE.iface);
  try { renderTabBar(); } catch (e) { softFail("renderNav", e); }

  /* اسمُ المعلّم وصورتُه تحت شعار «ذات» في صدر القائمة — بطلبٍ صريح.
     والرسمُ الفعليُّ في index.html من auth.js، وفيه مثلُه. */
  let who = "";
  try {
    const u = (STATE || {}).user || {};
    const nm = String(u.name || "");
    if (STATE.iface === "teacher" && nm) {
      const t = myTeacherRecord();
      const ph = (t && t.photo) || u.photo || "";
      who = `<div class="nav-who"><span class="nav-who-av">${
        ph ? `<img src="${esc(ph)}" alt="">` : ic("person", 26)
      }</span><strong>${esc(nm)}</strong></div>` + navWhoStats();
    }
  } catch (e) { who = ""; }

  nav.innerHTML = who + items.map(it => {
    /* العدّادُ يُنادى في حارس: دالّةٌ ترمي خطأً كانت تُسقط رسمَ القائمة
       كلِّها، فتختفي البنودُ جميعاً — والسببُ عدّادٌ في بندٍ واحد. */
    let cnt = "";
    try {
      if (it.count) cnt = `<span class="nav-count">${it.count()}</span>`;
    } catch (e) { cnt = ""; }
    /* بندٌ ينادي فعلاً لا يفتح شاشة — كتسجيل الخروج */
    if (it.act) {
      return `<button class="nav-item nav-act" onclick="window.${esc(it.act)}()">${
        ic(it.icon, 19)}<span>${esc(it.label)}</span></button>`;
    }
    return `<button class="nav-item ${it.id === STATE.page ? "active" : ""}" data-action="nav" data-page="${it.id}">${ic(it.icon, 19)}<span>${esc(it.label)}</span>${cnt}</button>`;
  }).join("");
}

/* الواجهة المسموح بها لدور الحساب — لا تُشتقّ من زر ولا من نداء يدوي */
/* =========================================================================
   فصل أدوار المجمّع عن المسجد
   -------------------------------------------------------------------------
   المواصفات تفرّق بين ستّة أدوار في مستويين:

     المجمّع: مدير — مشرف — داعم   (نطاقه: المجمّع ومساجده)
     المسجد: مدير — مشرف — داعم   (نطاقه: مسجده وحلقاته)

   وكان الدور واحداً للمستويين: admin لمدير المجمّع ومدير المسجد معاً، فمدير
   مسجدٍ يملك صلاحيات مدير المجمّع كاملة — يضيف مساجد ويعدّل حسابات غيره.

   والحلّ ليس بتغيير مفاتيح الأدوار: admin و supervisor مقروءان في سبعة عشر
   موضعاً وفي قواعد Firestore، وتغييرهما يقفل كلّ الحسابات القائمة.

   الحلّ: الدور يحدّد الوظيفة، والنطاق يحدّد المستوى. من ملفّه mosqueId فهو
   على مستوى المسجد، ومن له complexId وحده فهو على مستوى المجمّع. وهذا
   ما تقرؤه قواعد Firestore أصلاً — فيتّسق الحصر في الواجهة مع الحصر فيها.
   ========================================================================= */

/* مستوى المستخدم: system · complex · mosque */
/* =========================================================================
   نطاق المشرف — مساجدُ عدّة لا واحد
   -------------------------------------------------------------------------
   كان الحصر يقرأ mosqueId و complexId المفردين، والمشرفُ على مسجدين
   يُسجَّل على أحدهما فيرى الأوّل ولا يرى الثاني — وهو مشرفٌ عليهما.

   scopeIds[] موجودٌ في ملفّه من نموذج المستخدمين، لكنّ المرشّحات لم تكن
   تقرؤه. تُقرأ هنا مرّةً وتُشتقّ منها المساجدُ والحلقات، فيصير الحصر
   واحداً في كلّ الشاشات.
   ========================================================================= */
function myScope(u) {
  const p = u || (STATE && STATE.user) || {};
  const out = { mosques: new Set(), complexes: new Set(), circles: new Set(), open: false };

  if (isTopAdmin(p)) { out.open = true; return out; }

  /* scopeIds: "mosque:ID" أو "complex:ID" */
  (Array.isArray(p.scopeIds) ? p.scopeIds : []).forEach(k => {
    const v = String(k || "");
    if (v.indexOf("mosque:") === 0) out.mosques.add(v.slice(7));
    else if (v.indexOf("complex:") === 0) out.complexes.add(v.slice(8));
  });

  /* الحقول المفردة للتوافق مع ما سُجّل قبل التعدّد */
  if (p.mosqueId) out.mosques.add(String(p.mosqueId));
  if (p.complexId) out.complexes.add(String(p.complexId));

  /* مساجدُ المجمّعات المُسنَدة تدخل في النطاق */
  dbArr("mosques").forEach(m => {
    if (m && out.complexes.has(String(m.complexId || ""))) out.mosques.add(String(m.id));
  });

  /* حلقاتُ ما سبق */
  dbArr("circles").forEach(c => {
    if (!c) return;
    if (out.mosques.has(String(c.mosqueId || "")) ||
        out.complexes.has(String(c.complexId || ""))) out.circles.add(String(c.id));
  });

  /* بلا إسنادٍ أصلاً: من لم يُسنَد إليه شيءٌ لا يُشرف على كلّ شيء */
  if (!out.mosques.size && !out.complexes.size) {
    out.open = (!isMgrRole(p.role) && p.role !== "donor");
  }

  return out;
}

/* هل يقع هذا السجلّ في نطاقي؟ */
function inScope(x, how) {
  const sc = myScope();
  if (sc.open) return true;
  if (!x) return false;

  if (x.mosqueId && sc.mosques.has(String(x.mosqueId))) return true;
  if (x.complexId && sc.complexes.has(String(x.complexId))) return true;
  if (how === "circle" && x.circleId && sc.circles.has(String(x.circleId))) return true;

  /* المساجدُ والمجمّعاتُ أنفسُها */
  if (x.id && sc.mosques.has(String(x.id))) return true;
  if (x.id && sc.complexes.has(String(x.id))) return true;

  /* الطالبُ بلا مسجدٍ يُنسب عبر حلقته */
  if (x.circleId && sc.circles.has(String(x.circleId))) return true;

  return false;
}

function scopeLevel(u) {
  const p = u || (STATE && STATE.user) || {};
  if (isTopAdmin(p)) return "system";           /* المالك والمدير: بلا حصر */

  /* الدورُ يحكم المستوى قبل النطاق: مديرُ المسجد الذي أُسنِد إليه
     complexId خطأً كان يُقرأ مستواه «مجمّع» فيرى مساجدَ ليست له.
     ومديرُ المجمّع لا ينزل إلى مستوى المسجد وإن حمل mosqueId. */
  if (isComplexMgr(p.role)) return "complex";
  if (p.role === "mosqueManager") return "mosque";

  if (p.mosqueId) return "mosque";
  if (p.complexId) return "complex";

  /* المشرف بلا نطاقٍ في ملفّه كان يُعدّ على مستوى النظام فيرى كلّ شيء —
     وهو عكس المقصود: من لم يُسنَد إليه شيءٌ لا يُشرف على كلّ شيء.
     يُعامَل بأضيق نطاقٍ حتى يُسنَد إليه مسجدُه أو مجمّعه. */
  if (isMgrRole(p.role) || p.role === "donor") return "mosque";

  return "system";
}





/* الاسم المعروض للدور بمستواه */
function roleTitle(u) {
  const p = u || (STATE && STATE.user) || {};
  const lvl = scopeLevel(p);
  const at = lvl === "mosque" ? "المسجد" : lvl === "complex" ? "المجمّع" : "النظام";

  const M = {
    owner: "مالك النظام",
    admin: "مدير " + at,
    complexManager: "مدير المجمّع",
    mosqueManager: "مدير المسجد",
    supervisor: "مشرف " + at,
    donor: "داعم " + at,
    teacher: "معلّم", student: "طالب", parent: "ولي أمر"
  };
  return M[p.role] || p.role || "";
}

/* =========================================================================
   ما يُتاح لكلّ مستوى
   -------------------------------------------------------------------------
   المواصفات: مدير المجمّع «يدير حسابات المشرفين والداعمين والمساجد التابعة»،
   ومدير المسجد «في نطاق مسجده وحلقاته فقط» — لا ينشئ مساجد ولا يمسّ إعدادات
   النظام.
   ========================================================================= */

/* أعمالٌ تخصّ مستوى المجمّع فما فوق.
   البرامجُ والمسيّراتُ خرجتا منها بقرار الإدارة: مديرُ المسجد يبني
   مناهجَ حلقاته ويرى مسيّرَ مسجده — ونطاقُه يحصر ما يراه في الحالين. */
const COMPLEX_ONLY = [
  "complexes",      /* إنشاء المجمّعات والمساجد */
  "mosques",
  "supervisors",    /* حسابات مدراء المساجد والداعمين */
  "users",
  "terms"           /* الفترات الدراسية للمجمّع كلّه */
];

/* أعمالٌ تخصّ مستوى النظام وحده */
const SYSTEM_ONLY = ["audit", "settings-core"];

/* =========================================================================
   ما يُمنع عن المشرف مهما اتّسع نطاقه
   -------------------------------------------------------------------------
   إدارةُ الحسابات والصلاحيات شأنُ المدير: من ملك إنشاءَ الحسابات وتعديلَ
   أدوارها ملك النظام كلَّه — يرقّي نفسه أو يفتح حساباً بصلاحيةٍ أوسع.

   وكانت "users" في COMPLEX_ONLY، فتُمنع على مستوى المسجد وحده. ومشرفُ
   المجمّع كان يراها.
   ========================================================================= */
/* ما يُمنع عن مدير المسجد والداعم مهما اتّسع نطاقهما.
   ومديرُ المجمّع أُخرج منه بقرار الإدارة: يُنشئ مدراءَ مساجده ويعدّلهم.
   وحدُّه أنه لا يُنشئ إلا في مجمّعه ولا يمنح دوراً أعلى من دوره —
   يحرسه canGrantRole أدناه، وقواعدُ Firestore تحرسه على الخادم. */
const ADMIN_ONLY = [
  "users",          /* المستخدمون والحسابات */
  "supervisors",    /* حسابات مدراء المساجد والداعمين */
  "settings-core"   /* الإعدادات الجوهرية */
];

/* =========================================================================
   من يمنح أيَّ دور
   -------------------------------------------------------------------------
   الحدُّ الذي لا يُتجاوز: لا أحدَ يمنح دوراً أعلى من دوره، ولا أحدَ يمنح
   دورَه نفسَه لغيره إن لم يكن فوقه. وإلّا فمديرُ مجمّعٍ يُنشئ مديرَ نظامٍ
   ثمّ يدخل به — فتسقط كلُّ الحدود دفعةً واحدة.
   ========================================================================= */
const GRANTABLE = {
  owner:          ["owner", "admin", "complexManager", "mosqueManager", "supervisor",
                   "teacher", "parent", "student", "donor"],
  admin:          ["admin", "complexManager", "mosqueManager", "supervisor",
                   "teacher", "parent", "student", "donor"],
  /* مطابقٌ لـ grantableRoles() في firestore.rules حرفاً بحرف: أيُّ تغييرٍ
     هنا يُنقل إليها معاً، وإلّا أُنشئ حسابُ الدخول ورُدّ ملفُّه فبقي يتيماً.
     «مشرف» و«داعم» لمدير المجمّع و«مشرف» لمدير المسجد أُعيدت (٤٤٢) بعد أن
     أُجيزت في القواعد، داخل منشأة المانح وحدها. */
  complexManager: ["mosqueManager", "supervisor", "teacher", "parent", "student", "donor"],
  /* مديرُ المسجد يعيّن مشرفَ مسجده — وهو أعرفُ بمن يشرف عنده */
  mosqueManager:  ["supervisor", "teacher", "parent", "student"],
  supervisor:     ["teacher", "parent", "student"]
};

function canGrantRole(target, actor) {
  const a = actor || (STATE && STATE.user) || {};
  const list = GRANTABLE[String(a.role || "")] || [];
  return list.indexOf(String(target || "")) > -1;
}

/* (٧٣٣) مديرُ المنشأة يدير حسابَ منشأته بلا رجوعٍ إلى مدير النظام — كشرط الخادم
   (requireAdminOrScopedManager في functions/index.js): دورٌ يملك منحَه، وحسابٌ في مسجده
   (أو في مجمّعه لمدير المجمّع). ومديرُ النظام يدير الجميع. */
function mgrMayAccount(acc, actor) {
  const a = actor || (STATE && STATE.user) || {};
  if (isTopAdmin(a)) return true;
  if (!acc || ["mosqueManager", "complexManager"].indexOf(String(a.role || "")) < 0) return false;
  if (!canGrantRole(String(acc.role || acc.requestedRole || ""), a)) return false;
  const ls = (p, one, many) => [].concat(p && p[one] ? [String(p[one])] : [],
    (p && Array.isArray(p[many]) ? p[many] : []).map(String)).filter(Boolean);
  const myMq = ls(a, "mosqueId", "mosqueIds"), myCx = ls(a, "complexId", "complexIds");
  if (ls(acc, "mosqueId", "mosqueIds").some(m => myMq.indexOf(m) > -1)) return true;
  return a.role === "complexManager" && ls(acc, "complexId", "complexIds").some(c => myCx.indexOf(c) > -1);
}

/* =========================================================================
   من يُنشئ المجمّعات ومن يعدّلها (٤٥٤ — P-1 في FAILED_TESTS.md)
   -------------------------------------------------------------------------
   كانت صفحةُ المجمّعات تُفتح لمدير المسجد والمشرف بالرابط المباشر (القائمةُ
   تُخفيها، وتعليقُ shell.js يقول «الحمايةُ في canDo» ولم تكن تُفحص هنا)،
   فيعدّل مجمّعَه ويُنشئ مجمّعات — والخادمُ يقبل لأنّ سجلّ المجمّع بلا نطاق.
   الإنشاءُ والحذفُ للمدير والمالك، والتعديلُ لهما ولمدير ذلك المجمّع نفسِه.
   ========================================================================= */
function myComplexIds() {
  const u = (STATE && STATE.user) || {};
  return [u.complexId].concat(u.complexIds || [], (u.scopeIds || [])
    .filter(k => String(k).indexOf("complex:") === 0).map(k => String(k).split(":")[1]))
    .filter(x => x != null && x !== "").map(String);
}
function mayCreateComplex() { return isTopAdmin(); }
function mayEditComplex(cx) {
  if (isTopAdmin()) return true;
  return isComplexMgr(myRoleNow()) && !!cx && myComplexIds().indexOf(String(cx.id)) > -1;
}
function canDo(area) {
  const r = meUser().role || "";

  /* «المستخدمون والحسابات» لمدير المسجد بقرار الإدارة. استثناءٌ صريحٌ
     هنا لا حذفٌ من القائمتين أدناه: حذفُ "users" من COMPLEX_ONLY يفتحها
     للداعم ولكلّ من هو على مستوى المسجد، وهو غيرُ المقصود.
     والكتابةُ تبقى للمدير وحده — قواعدُ Firestore تحرسها على الخادم. */
  if (r === "mosqueManager" && area === "users") return true;

  /* إدارةُ الحسابات: مديرُ المجمّع يملكها في مجمّعه بقرار الإدارة،
     ومديرُ المسجد والداعمُ ممنوعان منها مهما اتّسع نطاقُهما.
     والإعداداتُ الجوهريةُ تبقى ممنوعةً على الجميع دون المالك والمدير. */
  if (isComplexMgr(r)) {
    if (SYSTEM_ONLY.indexOf(area) > -1) return false;
  } else if ((isMgrRole(r) || r === "donor") && ADMIN_ONLY.indexOf(area) > -1) {
    return false;
  }

  const lvl = scopeLevel();
  if (lvl === "system") return true;
  if (SYSTEM_ONLY.indexOf(area) > -1) return false;
  if (lvl === "complex") return true;
  /* مستوى المسجد: يُمنع ما هو للمجمّع */
  return COMPLEX_ONLY.indexOf(area) === -1;
}

/* المسجد الذي يعمل فيه المستخدم — يُحصر به كلّ ما يراه ويكتبه */
function myMosqueId() {
  const u = (STATE && STATE.user) || {};
  return String(u.mosqueId || "");
}

/* ترشيح قائمةٍ بنطاق المستخدم: يُنادى قبل عرض أيّ بيانات */
function scoped(list, opts) {
  const arr = Array.isArray(list) ? list : [];
  const lvl = scopeLevel();
  if (lvl === "system" || isTopAdmin()) return arr;

  const cx = String(meUser().complexId || "");
  const mq = myMosqueId();
  const o = opts || {};

  return arr.filter(x => {
    if (!x) return false;

    /* بيانات قديمة بلا نطاق: تبقى مرئيّة لئلّا تختفي عن أصحابها */
    if (cx && x.complexId && String(x.complexId) !== cx) return false;

    if (lvl === "mosque" && mq) {
      if (x.mosqueId) return String(x.mosqueId) === mq;
      /* ما لا mosqueId له: يُنسب عبر حلقته */
      if (o.viaCircle && x.circleId) {
        const c = (cur("circles") || []).find(y => String(y.id) === String(x.circleId));
        return c ? String(c.mosqueId || "") === mq : true;
      }
    }
    return true;
  });
}

/* حلقات نطاقه — أساسٌ لأكثر الشاشات */






/* =========================================================================
   إخفاء ما لا يُتاح
   -------------------------------------------------------------------------
   إخفاء البند خيرٌ من عرضه ثمّ رفضه: من رأى زرّاً ثمّ مُنع ظنّ العطل، ومن لم
   يره لم يطلبه.
   ========================================================================= */
/* =========================================================================
   ما يراه كلُّ دورٍ في القائمة
   -------------------------------------------------------------------------
   القائمةُ كانت واحدةً للجميع، والمنعُ لا يظهر إلا بعد الضغط: يرى المرءُ
   عشرين باباً ويُردّ عن نصفها. هذه أبوابُ كلٍّ بحسب دوره.

   وهي زينةٌ لا حماية: canDo يحرس الشاشة، وقواعدُ Firestore تحرس البيانات.
   ========================================================================= */
const NAV_ROLE = {
  complexManager: ["dashboard", "complexes", "supervisors", "admissions",
                   "programs", "reports", "stats", "exams", "transport",
                   "move", "worktime", "duty", "finance", "payroll", "settings"],
  mosqueManager:  ["dashboard", "students", "circles", "managers", "teachers",
                   "programs", "reports", "stats", "exams", "transport",
                   "move", "worktime", "duty", "procs", "motivation", "points",
                   "finance", "payroll", "settings"]
};

function navFor(iface) {
  const list = (NAV && NAV[iface]) || [];
  if (iface !== "admin") return list;

  const AREA = {
    complexes: "complexes", mosques: "mosques",
    supervisors: "supervisors", managers: "supervisors",
    users: "users", settings: "settings"
  };

  /* بنودٌ مالية: تُخفى عمّن لا يرى المال */
  /* المالية مفصولةٌ عن التحفيز: مجموعتان تُخفيان معاً عمّن لا يرى المال،
     ولكلٍّ بابُها في القائمة. */
  const FIN = ["payroll", "finance"];              /* مالٌ خالص */
  const MOT = ["points", "motivation"];            /* تحفيزٌ تربويّ */

  return list.filter(it => {
    if (!it) return false;
    if (FIN.indexOf(it.id) > -1 || FIN.indexOf(it.group) > -1) {
      if (!canSeeFinance()) return false;
    }
    if (MOT.indexOf(it.id) > -1 || MOT.indexOf(it.group) > -1) {
      if (!canSeeMotivation()) return false;
    }
    const area = AREA[it.id];
    if (area && !canDo(area)) return false;

    /* أبوابُ الدور: من له قائمةٌ خاصّة لا يرى غيرها */
    const allow = NAV_ROLE[meUser().role || ""];
    if (allow && allow.indexOf(it.id) === -1 &&
        (!it.group || allow.indexOf(it.group) === -1)) return false;

    return true;
  });
}

function allowedIface() {
  const r = meUser().role || "";
  if (!r) return null;                                   /* لا جلسة: بلا قيد */
  if (r === "admin" || isMgrRole(r)) return "admin";
  if (r === "teacher") return "teacher";
  /* وليُّ الأمر كان يُوجَّه إلى واجهة الطالب، فيرى شاشاتٍ تخاطب ابنه لا
     تخاطبه، ولا يجد شريطَ الأبناء ولا مراسلةَ المعلّم. */
  if (r === "parent") return "parent";
  if (r === "student") return "student";
  if (r === "donor") return "donor";
  return null;
}

function setIface(iface) {
  if (!NAV[iface]) return;
  /* كان بالإمكان استدعاء setIface("admin") من وحدة التحكم فتُفتح واجهة
     الإدارة لأي حساب. الآن الدور هو الحكم، وإخفاء الأزرار لم يعد الحماية. */
  const allow = allowedIface();
  if (allow && iface !== allow) {
    showToast("لا تملك صلاحية هذه الواجهة", "warn");
    return;
  }
  STATE.iface = iface;
  STATE.page = NAV[iface][0].id;
  STATE.tab = {};
  STATE.planId = null;
  $$(".iface-btn").forEach(b => b.classList.toggle("active", b.dataset.iface === iface));
  const un = $("#userName"); if (un) un.textContent = USER_NAME[iface];
  const ur = $("#userRole"); if (ur) ur.textContent = ROLE_LABEL[iface];
  const av = $(".avatar"); if (av) av.textContent = initials(USER_NAME[iface]);
  renderNav();
  mount();
}

function go(page) {
  /* =====================================================================
     SHELL_MODE لصفحات الإدارة وحدها
     ---------------------------------------------------------------------
     admin/shell.js يفعّله في كلّ صفحةٍ يُحمَّل فيها، والمعلّمُ قد يدخل من
     إحداها فيبقى مفعّلاً في جلسته. فيُبحث لشاشاته عن ملفّ HTML مستقلّ —
     ولا ملفّ لها، فيقف الزرُّ بصمتٍ أو يقول «لم يُعثر على شاشة».

     شاشاتُ المعلّم والطالب ووليّ الأمر تُرسم في مكانها لا في ملفّات.
     ===================================================================== */
  const inShell = window.SHELL_MODE && STATE.iface === "admin";

  if (inShell && page !== STATE.page) {
    var files = window.__adminFiles || {};

    /* المفاتيح تُنادى بصيغتين: "exams-record" و "admin/exams-record"،
       والخريطة تحفظها بلا بادئة. تجربة الصيغتين أأمن من توحيد النداءات
       المتفرّقة في الملف. */
    var key = String(page || "");
    var bare = key.indexOf("/") > -1 ? key.slice(key.lastIndexOf("/") + 1) : key;
    var f = files[key] || files[bare];

    if (!f) {
      /* لا ملف ولا مفتاح: الانتقال إلى صفحة غير موجودة يقف بلا خطأ في
         الطرفية، فيبدو الزرّ معطّلاً. يُقال السبب بدل الصمت. */
      showToast("لم يُعثر على شاشة «" + bare + "»", "warn");
      return;
      f = bare + ".html";
    }
    /* مسارٌ مطلق: أسماءُ الملفات في الخريطة نسبيّة (complexes.html)، فإن
       نُودي go من صفحةٍ خارج مجلّد admin — كصفحة الجذر — حُلَّ الاسمُ إلى
       /complexes.html ولا ملفَّ هناك، فتظهر صفحةُ Firebase «Page Not
       Found». الصفحاتُ كلُّها في /admin/ فيُصرَّح بالمجلّد. */
    location.href = /^(\/|https?:)/.test(f) ? f : "/admin/" + f;
    return;
  }
  /* القائمةُ الجانبية ظاهرةٌ بجوار بطاقة الطالب، فالانتقالُ منها يُغلقها —
     وإلا بقيت البطاقةُ فوق صفحةٍ أخرى. */
  try { if (document.body.classList.contains("panel-open")) closePanel(); } catch (e) { softFail("go", e); }
  STATE.page = page;
  STATE.planId = null;
  STATE.facilityView = null;   /* مغادرة الصفحة تُغلق عرض التفاصيل */
  renderNav();
  mount();
  const sb = $("#sidebar"); if (sb) sb.classList.remove("open");
  const ov = $("#overlay"); if (ov) ov.classList.remove("show");
}

/* عنوان تبويب المتصفح يتبع الصفحة المعروضة */
function setDocTitle(t) {
  const base = "لوحة الإدارة | " + (complexName(STATE.complexId) || "ذات القرآنية");
  document.title = t ? t + " — " + base : base;
}

/* =========================================================================
   الفحوص الدورية — لا مع كلّ رسم
   -------------------------------------------------------------------------
   كانت سبعةُ فحوصٍ تجري في mount: مسحُ التنبيهات ونقصِ البيانات وانقطاعِ
   الحلقات وترحيلِ الواجبات ومزامنةِ النطاق. وكلٌّ منها يمرّ على آلاف
   السجلات.

   و mount تُنادى مع كلّ ضغطةِ زرّ وكلّ تبديلِ تبويب — فتُعاد الفحوص كلّها
   عشراتِ المرّات في الدقيقة، والنتيجة واحدة في كلّ مرة.

   تجري الآن كلّ دقيقتين، وعند أوّل رسمٍ بعد تحميل البيانات. والفرقُ
   محسوس: الرسم يصير عرضاً محضاً لا فحصاً.
   ========================================================================= */
let SCAN_AT = 0;
const SCAN_EVERY = 120000;          /* دقيقتان */

/* =========================================================================
   صيانةُ النظام لا تجري من جلسة معلّم
   -------------------------------------------------------------------------
   «تعذّر الحفظ — دورُك «teacher» لا يملك حفظَ هذا السجلّ» أربعَ مرّاتٍ مع
   كلّ فتحةٍ وكلّ تحديث: فحوصُ الإقلاع تجري لكلّ دورٍ سواء، وفيها كتاباتٌ
   إداريّةٌ عامّة — ترحيلُ واجبات أمس (planRules) ورصدُ إجازات الحلقات
   (workflow). فالخادمُ يردُّها لأنّ المعلّمَ لا يملكها، ويُرفع لصاحبها
   تنبيهٌ عن كتابةٍ لم يطلبها أصلاً.

   وهي صيانةٌ تخصُّ النظامَ كلَّه لا طالباً ولا حلقة، فتجري من جلسة من
   يملكها: المالك والمدير ومديرو المنشآت. والدوالُّ باقيةٌ كما هي لم
   تُمسّ، وتُنفَّذ كما كانت متى فتح مخوَّلٌ النظام.
   ========================================================================= */
function maySysWrite() {
  const r = meUser().role || "";
  if (!r) return true;                       /* لا جلسة: وضعُ التطوير */
  return r === "admin" || r === "owner" ||
         (isMgrRole(r));
}

function runPeriodicScans(force) {
  const now = Date.now();
  if (!force && now - SCAN_AT < SCAN_EVERY) return;
  SCAN_AT = now;
  /* الفحوصُ الدوريةُ كلُّها تلقائية: كانت مزامنةُ النطاق وحدَها محاطةً بـ
     linkAuto، والبقيّةُ تمرّ من حارس الارتباط إن جرت خلال ثوانٍ من نقرةٍ
     عابرة. فتُحاط كلُّها: لا يمسّ فحصٌ دوريٌّ ارتباطاً أبداً (٤٣٠). */
  return linkAuto(function () { runPeriodicScansBody(); });
}
function runPeriodicScansBody() {
  try { scanAlerts(); } catch (e) { softFail("runPeriodicScansBody", e); }

  try {
    if (typeof fetchPrayerTimes === "function" && prayerCfg().on && !prayerTimes()) {
      fetchPrayerTimes().then(t => { if (t) mount(); });
    }
    if (FB_LOADED && maySysWrite()) autoHolidayScan();
  } catch (e) { softFail("runPeriodicScansBody", e); }

  /* مزامنةُ النطاق تلقائيةٌ تجري كلّ دقيقتين: تُحاط بـ linkAuto فلا تمسّ
     ارتباطاً — وإنما تكتب circleIds التي تقوم عليها قواعدُ الخادم. */
  try { if (typeof syncMyScope === "function" && FB_LOADED) linkAuto(syncMyScope); } catch (e) { softFail("runPeriodicScansBody", e); }
  try { if (typeof runDailyRoll === "function" && maySysWrite()) runDailyRoll(); } catch (e) { softFail("runPeriodicScansBody", e); }

  try {
    scanNotifications();
    if (FB_LOADED) scanDataGaps();
  } catch (e) { softFail("runPeriodicScansBody", e); }
}

/* =========================================================================
   زرُّ الرجوع يرجع داخل النظام لا خارجَه
   -------------------------------------------------------------------------
   «أكون داخل الطالب وأرجع للخلف إلى الصفحة الرئيسية، فتظهر صورةُ تسجيل
   الدخول ثوانيَ ثمّ يرجع».

   والسببُ أنّ النظامَ كلَّه صفحةٌ واحدة: الانتقالُ بين شاشاته يُبدّل
   STATE.page ويُعيد الرسمَ، ولا يُسجَّل في تاريخ المتصفّح. فزرُّ الرجوع
   لا يجد شاشةً سابقةً يعود إليها داخل الصفحة، فيُغادر الوثيقةَ كلَّها إلى
   ما قبلها — وهي صفحةُ الدخول — فتُحمَّل وتُعرض بنموذجها حتى تتحقّق
   الهويّةُ فتُعيده. تلك الثواني هي «صورةُ تسجيل الدخول».

   فكلُّ شاشةٍ تُرسم تُسجَّل قيداً في التاريخ، والرجوعُ يستعيدها في مكانها
   بلا مغادرةٍ ولا تحميل. والعنوانُ لا يتغيّر (pushState بلا رابط)، فلا
   مسارَ جديدٌ يُطلب من الخادم ولا يُربك عاملَ الخدمة.

   والمسجَّلُ ثلاثةٌ لا غير: الشاشةُ، والطالبُ المفتوح، والحلقةُ المفتوحة.
   فتبديلُ تبويبٍ داخل البطاقة أو إعادةُ رسمٍ لتحديث شارةٍ لا يُسجَّل،
   وإلّا احتاج الرجوعُ ضغطاتٍ بعدد ما لمس المستخدم.
   ========================================================================= */
let NAV_LAST = null;      /* آخرُ ما سُجّل — فلا يتكرّر القيدُ نفسُه */
let NAV_BACK = false;     /* داخلَ استعادةِ رجوعٍ: لا يُسجَّل شيء */

function navSnap() {
  return {
    zat: 1,
    page: String(((typeof STATE !== "undefined" && STATE) || {}).page || ""),
    tstu: String(((typeof TSTU !== "undefined" && TSTU) || {}).id || ""),
    tcrc: String(((typeof TCRC !== "undefined" && TCRC) || {}).id || "")
  };
}

function navSame(a, b) {
  return !!a && !!b && a.page === b.page && a.tstu === b.tstu && a.tcrc === b.tcrc;
}

let NAV_PUSHED = 0;   /* قيودُ النظام المدفوعة في هذه الجلسة — يقرؤها «رجوع» (٤٦٠) */
function navPush() {
  if (NAV_BACK) return;
  if (typeof history === "undefined" || !history.pushState) return;
  const s = navSnap();
  if (navSame(s, NAV_LAST)) return;
  /* أوّلُ شاشةٍ تحلّ محلَّ القيد القائم، وما بعدها يُضاف — فلا يُزاد قيدٌ
     بلا سببٍ عند أوّل رسم */
  if (NAV_LAST === null) history.replaceState(s, ""); else { history.pushState(s, ""); NAV_PUSHED++; }
  NAV_LAST = s;
}

if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("popstate", function (e) {
    const s = e && e.state;
    /* قيدٌ ليس من شاشاتنا (ما قبل دخولِ النظام): يمضي كما كان */
    if (!s || !s.zat) return;
    if (NAV_PUSHED > 0) NAV_PUSHED--;
    NAV_BACK = true;
    try {
      if (typeof STATE !== "undefined" && STATE) STATE.page = s.page;
      if (typeof TSTU !== "undefined" && TSTU) TSTU.id = s.tstu;
      if (typeof TCRC !== "undefined" && TCRC) TCRC.id = s.tcrc;
      NAV_LAST = s;
      try { renderNav(); } catch (x) { softFail("router:899", x); }
      mount();
    } catch (x) { console.warn("popstate:", x); }
    finally { NAV_BACK = false; }
  });
}

/* =========================================================================
   الشاشةُ تُرسم أوّلاً، وما حولها يلحق
   -------------------------------------------------------------------------
   «أيُّ زرٍّ أو نافذةٍ تكون معمولةً باستخدام رياكت» — والذي تُعطيه رياكت
   هنا هو الاستجابةُ الفوريّة، وسبيلُه أقصرُ من إطار عمل: كلُّ نقرةٍ كانت
   تدفع — قبل أن تُرسم الشاشة — شعارَ المنشأة والفحوصَ الدوريّة والشاراتِ
   وصورةَ الشريط والشريطَ السفليَّ والجانبيَّ ومقاسَ المصحف. فيقف الإصبعُ
   على الزرّ ريثما تتمّ هذه كلُّها ثمّ تظهر الشاشة.

   وهذه كلُّها زينةُ ما حول الشاشة لا الشاشةَ نفسَها: لا يتوقّف عليها ما
   يُرسم. فصارت تُؤجَّل إلى ما بعد الرسم، فتظهر الشاشةُ في اللحظة ثمّ تلحق
   هي في الإطار التالي. ولم يُحذف منها شيء.

   واثنتان منها كانتا تُنادَيان قبل الرسم فتعملان على شاشةٍ ذهبت: ملءُ
   صندوق المراسلة ومنتقي الأبناء، ومقاسُ أسطر المصحف الذي يُقاس بالعرض.
   موضعُهما الصحيح بعد الرسم — وهو ما صرن إليه.
   ========================================================================= */
function mountChrome() {
  /* شعارُ المنشأة في القائمة الجانبية — يتبع ما نحن داخله */
  try { brandLogoSync(); } catch (e) { softFail("mountChrome", e); }
  /* الفحوص الثقيلة كلّ دقيقتين — والشارات مع كلّ رسم لأنها خفيفة */
  try { runPeriodicScans(); } catch (e) { softFail("mountChrome", e); }
  try { offqBadge(); } catch (e) { softFail("mountChrome", e); }
  /* منتقيات ما بعد الرسم: عناصرُها تُبنى مع الصفحة فتُملأ بعدها */
  try {
    if (document.getElementById("tmsgBox")) tmsgRender();
    if (document.getElementById("usKidBox")) usKidRender();
  } catch (e) { softFail("mountChrome", e); }
  try { updateNotifBadge(); } catch (e) { softFail("mountChrome", e); }
  /* صورة الشريط تُحدَّث مع كل رسم، فتظهر فور الحفظ بلا إعادة تحميل */
  try { if (window.refreshTopbarPhoto) window.refreshTopbarPhoto(); } catch (e) { softFail("mountChrome", e); }
  try { renderTabBar(); } catch (e) { softFail("mountChrome", e); }
  try { tchTopCheckBtn(); } catch (e) { softFail("mountChrome", e); }
  try { tchTopReloadBtn(); } catch (e) { softFail("mountChrome", e); }
  try { tchTopbarTrim(); } catch (e) { softFail("mountChrome", e); }
  try { hideSideNavFor(STATE.iface); } catch (e) { softFail("mountChrome", e); }
  /* وأسطرُ المصحف تُضبط على عرض الورقة بعد الرسم — القياسُ لا يصحّ قبله */
  try { musFit(); } catch (e) { softFail("mountChrome", e); }
  /* قوائمُ السور: الفهرسُ يُجلب من الشبكة فقد لا يكون حاضراً وقت الرسم */
  try { if (window.plFillSurahs) window.plFillSurahs(); } catch (e) { softFail("mountChrome", e); }
}
window.mountChrome = mountChrome;

/* (٦٥٣) آخرُ شاشةٍ رُسمت — لإبقاء موضع التمرير عند إعادة رسمها هي */
let MOUNT_LAST_KEY = "";
/* (٧٠٥/٧٠٦) بطاقةُ الفترة في رأس القائمة الجانبية تحت الشعار: الفترةُ التي دخلتَها
   وعددُ طلابها ومعلّميها وحلقاتها. العددُ من cur() نفسِها فيطابق ما تعرضه الشاشات
   لهذه الفترة، ويتحدّث مع كلّ رسمٍ وعند تبديل الفترة */
function sbTermCard() {
  const sb = document.getElementById("sidebar");
  if (!sb) return;
  let el = document.getElementById("sbTerm");
  const staff = ["admin", "adm", "edu", "teacher"].indexOf(String(STATE.iface || "")) > -1;
  const tid = staff ? viewTermId() : "";
  const t = tid ? (DB.terms || []).find(x => String(x.id) === String(tid)) : null;
  if (!t) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement("div"); el.id = "sbTerm"; el.className = "sb-term";
    const brand = sb.querySelector(".brand");
    if (brand && brand.nextSibling) sb.insertBefore(el, brand.nextSibling); else sb.insertBefore(el, sb.firstChild);
  }
  const nS = (cur("students") || []).filter(s => s && s.status !== "متوقف").length;
  const nT = (cur("teachers") || []).filter(x => x && x.active !== false).length;
  const nC = (cur("circles") || []).length;
  const st = (typeof TRM_STATE_AR !== "undefined") ? (TRM_STATE_AR[trmState(t)] || "") : "";
  const n = (k, l) => `<div><strong>${toArabicDigits(k)}</strong><span>${l}</span></div>`;
  el.innerHTML = `<div class="sb-term-h">${ic("calendar", 15)}<span class="sb-term-name">${esc(t.name || "—")}</span>${
      st ? `<small>${esc(st)}${viewReadOnly() ? " · للقراءة" : ""}</small>` : ""}</div>
    <div class="sb-term-n">${n(nS, "طالب")}${n(nT, "معلّم")}${n(nC, "حلقة")}</div>`;
}
/* =========================================================================
   (٧١٦) «الشاشاتُ تظهر وتختفي ٣ أو ٤ ثوانٍ عند الفتح»
   -------------------------------------------------------------------------
   كانت الصفحةُ تُرسم فورَ الإقلاع «ببياناتٍ فارغة إن لزم»، ثمّ تُعاد حين
   تصل البيانات: فيرى المستخدمُ «لا يوجد طالب مرتبط بحسابك» و«لا توجد بيانات»
   وأصفاراً في اللوحة، ثمّ تُستبدل بالمحتوى الحقيقيّ بعد ثوانٍ — وكذلك مخزنُ
   الجهاز الناقص يُرسم ثمّ يُستبدل. فصار: لا يُرسم محتوى الصفحة حتى تكتمل
   البياناتُ (من مخزنٍ كامل أو من الخادم)، وتظهر مكانَه بطاقةُ تحميلٍ ثابتة.
   والقائمةُ والشريط العلويّ يظهران فوراً كما كانا. ومهلةُ أمانٍ ٢٠ ثانية.
   ========================================================================= */
function zatLoadingPaint() {
  const el = document.getElementById("pageContent");
  if (!el || el.querySelector(".zat-loading")) return;
  el.innerHTML = `<div class="zat-loading" role="status" aria-live="polite">
    <div class="spinner"></div><div>جارٍ تحميل البيانات…</div></div>`;
}
window.zatWaitStart = function () {
  window.__ZAT_WAIT = true;
  clearTimeout(window.__ZAT_WAIT_T);
  window.__ZAT_WAIT_T = setTimeout(function () {
    if (window.__ZAT_WAIT) { window.__ZAT_WAIT = false; try { mount(); } catch (e) { softFail("zatWaitStart", e); } }
  }, 20000);
};
window.zatWaitEnd = function () {
  window.__ZAT_WAIT = false;
  clearTimeout(window.__ZAT_WAIT_T);
};
function mount() {
  if (window.__ZAT_WAIT) { zatLoadingPaint(); return; }
  try { sbTermCard(); } catch (e) { softFail("mount", e); }
  /* (٦٧٧) مستوى الطالب في كلّ الشاشات من خطته — في الذاكرة وحدها */
  try { stuLevelAlign(); } catch (e) { softFail("mount", e); }
  /* مغادرةُ المصحف تُغلق مستمعَه اللحظيّ */
  try { if (STATE.page !== "mushaf" && MUS_LIVE.off) musLiveStop(); } catch (e) { softFail("mount", e); }
  /* الواجهة تُصحَّح عند كل رسم، فلا يكفي تعديل STATE.iface يدوياً للتحايل */
  const allow = allowedIface();
  if (allow && STATE.iface !== allow) {
    STATE.iface = allow;
    if (!NAV[allow].some(x => x.id === STATE.page)) STATE.page = NAV[allow][0].id;
    /* والقائمةُ الجانبيةُ تُعاد مع التصحيح: كانت تُرسم عند الإقلاع بواجهة
       الإدارة قبل وصول دور الحساب، ثمّ يُصحَّح الدورُ فتُرسم شاشةُ المعلّم
       وتبقى قائمةُ الإدارة كما هي — فيرى المعلّمُ المنشآتِ والمساجدَ
       والتقاريرَ وهي ليست من عمله، ولا يُخفى الشريطُ عنه. */
    try { renderNav(); } catch (e) { softFail("mount", e); }
  }

  /* الشاشةُ المعروضة تُسجَّل في تاريخ المتصفّح — بعد تصحيح الواجهة، فلا
     يُسجَّل ما سيُبدَّل. وشرحُ ذلك عند navPush أعلاه. */
  try { navPush(); } catch (e) { softFail("mount", e); }

  if (scopeDenied()) {
    const root0 = $("#pageContent");
    if (root0) {
      root0.innerHTML = `<div class="page">${pageHead("حسابك غير مرتبط بمنشأة", "")}
        <div class="card">${emptyState("لا توجد بيانات لعرضها",
          "حسابك لم يُربط بمسجد أو مجمع بعد، فلا يمكن عرض أي بيانات. راجع إدارة النظام لربط حسابك بالمنشأة التي تعمل بها.")}</div>
      </div>`;
      runAnimations(root0);
    }
    return;
  }

  /* =======================================================================
     الشاشةُ البيضاء تقول سببَها
     -----------------------------------------------------------------------
     «فُتحت الواجهةُ والمحتوى فارغ»: كانت نتيجةُ الشاشة تُكتب كما هي، فإن
     سقطت الدالّةُ بخطأٍ أو ردّت فراغاً بقي الموضعُ أبيضَ بلا كلمة — ولا
     كونسولَ في يد صاحب الهاتف. وثلاثةُ أسبابٍ تُنتج البياضَ نفسَه:
     مفتاحُ شاشةٍ لا وجودَ له · خطأٌ أثناء الرسم · ردٌّ فارغ.
     تُسمّى كلُّها الآن في بطاقةٍ واحدةٍ مع ما يلزم لتشخيصها.
     ======================================================================= */
  const fnKey = `${STATE.iface}/${STATE.page}`;
  const fn = PAGES[fnKey];
  function mountCard(ttl, why) {
    const u = (STATE && STATE.user) || {};
    return `<div class="page">${pageHead(ttl, "")}
      <div class="card">${emptyState(ttl, why)}
        <div class="muted" style="font-size:12px;line-height:2;margin-top:10px;direction:ltr;text-align:left">
          iface=${esc(String(STATE.iface || "—"))} · page=${esc(String(STATE.page || "—"))}<br>
          role=${esc(String(u.role || "—"))} · mosqueId=${esc(String(u.mosqueId || "—"))}
          · complexId=${esc(String(u.complexId || "—"))}<br>
          scopeIds=${esc(String((u.scopeIds || []).length))} · screen=${fn ? "found" : "MISSING"}
        </div>
      </div></div>`;
  }

  let html = "";
  if (!fn) {
    html = mountCard("الصفحة غير متاحة", "لا توجد شاشةٌ بهذا المفتاح. ارجع للوحة التحكم.");
  } else {
    try {
      CUR_MEMO = {};             /* حفظُ القراءة أثناء بناء الشاشة (٤٢٥) */
      html = fn() || "";
    } catch (e) {
      console.error("mount:" + fnKey, e);
      html = mountCard("تعذّر رسم الصفحة",
        "وقع خطأٌ أثناء بناء هذه الشاشة: " + esc(String((e && e.message) || e)));
    } finally {
      CUR_MEMO = null;
    }
    if (!String(html).trim()) {
      html = mountCard("الصفحة فارغة",
        "بُنيت الشاشةُ ولم تُنتج محتوى. غالباً لا بياناتٍ في نطاق حسابك لهذا اليوم.");
    }
  }
  const root = $("#pageContent");
  /* عنوان التبويب من عنوان الصفحة المعروضة */
  setTimeout(function () {
    const h = document.querySelector("#pageContent .page-head h2");
    if (h) setDocTitle(h.textContent.trim());
  }, 0);
  if (!root) return;
  /* (٦٥٣) إعادةُ رسم الشاشة نفسِها (ترشيحٌ أو ترتيبٌ أو اختيارُ عمودٍ أو مزامنة) تُبقي المستخدمَ
     حيث كان: موضعُ تمرير الصفحة، وتمريرُ كلِّ جدولٍ أفقياً وعمودياً. كان الرسمُ يُعيد كلَّ شيءٍ
     إلى أوّله — «عند الضغط على أعلى كلّ خانة يرجع إلى الوراء». والانتقالُ إلى شاشةٍ أخرى يبدأ
     من أعلاها كما كان */
  const _same = MOUNT_LAST_KEY === fnKey;
  MOUNT_LAST_KEY = fnKey;
  let _keep = null;
  if (_same) {
    try {
      const se = document.scrollingElement || document.documentElement;
      _keep = { top: root.scrollTop, win: se ? se.scrollTop : window.scrollY, winX: se ? se.scrollLeft : window.scrollX, els: [] };
      const seen = {};
      root.querySelectorAll("div, section, main, ul").forEach(el => {
        if (!(el.scrollLeft || el.scrollTop)) return;
        const k = (el.id ? "#" + el.id : "") + "." + String(el.className || "").trim().split(/\s+/).sort().join(".");
        const n = seen[k] = (seen[k] || 0) + 1;
        _keep.els.push({ k, n, l: el.scrollLeft, t: el.scrollTop });
      });
    } catch (e) { _keep = null; }
  }
  root.innerHTML = (trmViewBanner()) +
    (alertLateBanner()) + html;
  root.scrollTop = 0;
  if (_keep) {
    try {
      root.scrollTop = _keep.top;
      const se = document.scrollingElement || document.documentElement;
      if (se) { se.scrollTop = _keep.win; se.scrollLeft = _keep.winX; }
      if (_keep.els.length) {
        const seen = {};
        root.querySelectorAll("div, section, main, ul").forEach(el => {
          const k = (el.id ? "#" + el.id : "") + "." + String(el.className || "").trim().split(/\s+/).sort().join(".");
          const n = seen[k] = (seen[k] || 0) + 1;
          const m = _keep.els.find(x => x.k === k && x.n === n);
          if (m) { el.scrollLeft = m.l; el.scrollTop = m.t; }
        });
      }
    } catch (e) { console.warn("حفظ موضع التمرير:", e); }
  }
  try { if (typeof window.tbPeriodSync === "function") window.tbPeriodSync(); } catch (e) { softFail("mount", e); }
  runAnimations(root);
  try { fabRender(); } catch (e) { console.warn("fab:", e); }
  try { updateMsgBadge(); } catch (e) { /* الشريط غير موجود بعد */ }
  /* صفحةُ المحادثة بعد رسم محتواها: التمريرُ إلى الأحدث، وتبديلُ زرّ
     الصوت بالإرسال — ولا بدّ أن يكون بعد innerHTML لا قبله. */
  try { tchatAfterMount(); } catch (e) { softFail("mount", e); }
  /* مشغّلُ القرآن المسموع: يُركَّب مرّةً ويبقى خارج #pageContent، فيستمرّ
     الصوتُ عند التنقّل بين الشاشات ولا يُعاد تحميله. */
  try { if (QA.rid) qaBarMount(); } catch (e) { softFail("mount", e); }

  /* وزينةُ ما حول الشاشة تلحق بعد أن ظهرت الشاشةُ للعين */
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(function () { try { mountChrome(); } catch (e) { softFail("mount", e); } });
  } else {
    setTimeout(function () { try { mountChrome(); } catch (e) { softFail("mount", e); } }, 0);
  }
}

/* =========================================================================
   نداءُ الرسم المكرَّرُ في الدورة الواحدة يُرسم مرّةً واحدة
   -------------------------------------------------------------------------
   النقرةُ الواحدةُ تستدعي mount أكثرَ من مرّةٍ أحياناً: الدالّةُ تُغلق
   الواجبَ فترسم، ثمّ تكتب التنبيهَ فترسم، ثمّ يرسم المستمعُ بعدها. وكلُّ
   رسمٍ يُعيد بناءَ الشاشة كاملةً — والنتيجةُ واحدة.

   فصار الأوّلُ يُرسم في حينه كما كان (فمن يقرأ الشاشةَ بعد النداء مباشرةً
   يجدها)، وما تلاه في الدورة نفسِها يُطوى في رسمٍ واحدٍ في الإطار التالي
   — فيُرى آخرُ حالٍ ولا يُبنى الشيءُ ثلاثاً. ولا يسقط رسمٌ ألبتّة.
   ========================================================================= */
(function () {
  var inTick = false, queued = 0;
  var raw = mount;
  window.mount = function () {
    if (inTick) {
      if (!queued && typeof requestAnimationFrame === "function") {
        queued = requestAnimationFrame(function () { queued = 0; raw(); });
      } else if (!queued) {
        queued = setTimeout(function () { queued = 0; raw(); }, 0);
      }
      return;
    }
    inTick = true;
    try { raw(); } finally { setTimeout(function () { inTick = false; }, 0); }
  };
})();

/* =========================================================
   ANIMATIONS
   ========================================================= */
function runAnimations(root) {
  if (!root) return;
  $$("[data-count]", root).forEach(el => {
    const target = parseFloat(el.dataset.count);
    const suffix = el.dataset.suffix || "";
    if (Number.isNaN(target)) { el.textContent = "0" + suffix; return; }
    const dur = 900, start = performance.now();
    function step(now) {
      const t = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (t < 1) requestAnimationFrame(step);
      else el.textContent = target + suffix;
    }
    requestAnimationFrame(step);
  });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    $$(".progress > span[data-pct]", root).forEach(sp => { sp.style.width = sp.dataset.pct + "%"; });
  }));
}

/* =========================================================
   COMPONENTS — modals, panels, toasts
   ========================================================= */
function openModal(title, sub, body, foot) {
  const root = $("#modalRoot");
  if (!root) return;
  /* نافذةٌ تُفتح فوق شاشةٍ مستثناةٍ من التحويل الهجريّ ترث استثناءها —
     فنوافذُ «دوام الموظفين» في duty-plus.js تبقى ميلاديةً بلا تعديلٍ فيه. */
  const greg = (hijGregHere()) ? ' data-greg="1"' : "";
  root.removeAttribute("data-dirty");
  if (!root.querySelector(".modal")) {
    const ae = document.activeElement;
    MODAL_RETURN = ae && ae !== document.body ? ae : null;
  }
  root.innerHTML = `<div class="modal-back"${greg} data-action="close-modal">
    <div class="modal" data-stop role="dialog" aria-modal="true" aria-labelledby="modalTitle" tabindex="-1">
      <div class="modal-head"><div><h3 id="modalTitle">${esc(title)}</h3>${sub ? `<div class="mh-sub">${esc(sub)}</div>` : ""}</div>
        <button class="modal-close" data-action="close-modal" aria-label="إغلاق">${ic("x", 18)}</button></div>
      <div class="modal-body">${body}</div>
      ${foot ? `<div class="modal-foot">${foot}</div>` : ""}
    </div></div>`;
  modalA11y(root);
}

/* =========================================================================
   الوصوليةُ في النوافذ (٤٣٢)
   -------------------------------------------------------------------------
   كان Esc يُغلق النافذة، لكنّ التركيزَ يبقى في الصفحة خلفها، وأغلبُ الحقول
   بلا ربطٍ برمجيٍّ بتسميتها — فقارئُ الشاشة يقرأ «حقلُ نص» بلا اسم. الآن:
     • كلُّ تسميةٍ في خانة (.field) تُربط بحقلها (for/id) ما لم تُربط.
     • ما بلا تسمية يأخذ placeholder اسماً له (aria-label).
     • التركيزُ ينتقل إلى أوّل حقلٍ في النافذة (أو إليها)، ويبقى داخلها
       بـ Tab، ويعود إلى ما كان عليه بعد إغلاقها.
   لا يتغيّر شكلٌ ولا سلوكٌ مرئيّ.
   ========================================================================= */
var MODAL_RETURN = null, MODAL_UID = 0;
var MODAL_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), ' +
                        'select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
function modalA11y(root) {
  try {
    const m = root.querySelector(".modal");
    if (!m) return;
    m.querySelectorAll("label").forEach(lb => {
      if (lb.htmlFor || lb.querySelector("input,select,textarea")) return;
      const box = lb.closest(".field, .form-row, .tsd-row") || lb.parentElement;
      const f = box && box.querySelector("input:not([type=hidden]),select,textarea");
      if (!f) return;
      if (!f.id) f.id = "mf" + (++MODAL_UID);
      if (!document.querySelector('label[for="' + f.id + '"]')) lb.htmlFor = f.id;
    });
    m.querySelectorAll("input:not([type=hidden]),select,textarea").forEach(f => {
      if (f.getAttribute("aria-label") || f.labels && f.labels.length) return;
      const ph = f.getAttribute("placeholder");
      if (ph) f.setAttribute("aria-label", ph);
    });
    const first = [...m.querySelectorAll(".modal-body " + MODAL_FOCUSABLE.split(", ").join(", .modal-body "))]
      .find(el => el.offsetParent !== null && !el.readOnly &&
                  /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName));
    setTimeout(() => {
      try {
        if (!document.body.contains(m)) return;
        if (m.contains(document.activeElement)) return;
        /* على اللمس يُركَّز على النافذة لا الحقل: الحقلُ يفتح لوحةَ المفاتيح
           فتغطّي النافذةَ قبل أن يقرأها صاحبُها */
        const touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
        (!touch && first ? first : m).focus({ preventScroll: true });
      } catch (e) { softFail("modalA11y", e); }
    }, 30);
  } catch (e) { softFail("modalA11y", e); }
}
/* Tab يدور داخل النافذة المفتوحة ولا يخرج إلى الصفحة خلفها */
document.addEventListener("keydown", function (e) {
  if (e.key !== "Tab") return;
  const m = document.querySelector("#modalRoot .modal");
  if (!m) return;
  const els = [...m.querySelectorAll(MODAL_FOCUSABLE)].filter(el => el.offsetParent !== null);
  if (!els.length) return;
  const a = els[0], z = els[els.length - 1];
  if (!m.contains(document.activeElement)) { e.preventDefault(); a.focus(); return; }
  if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
  else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
}, true);
function closeModal() {
  const r = $("#modalRoot");
  if (r) { r.innerHTML = ""; r.removeAttribute("data-dirty"); }
  const back = MODAL_RETURN; MODAL_RETURN = null;
  try { if (back && document.body.contains(back) && typeof back.focus === "function") back.focus({ preventScroll: true }); } catch (e) { softFail("closeModal", e); }
}

/* تعديلاتٌ لم تُحفظ في النافذة المفتوحة (٤٢٩): تُوسَم النافذةُ عند أوّل
   كتابةٍ أو اختيارٍ من يد المستخدم (isTrusted)، لا ممّا يملؤه الكود.
   ويُسأل عنها قبل الإغلاق العارض (النقر على الخلفية أو Esc) وقبل استبدال
   النافذة بنافذة تأكيد — أمّا × و«إلغاء» فقرارٌ صريحٌ يُنفَّذ كما هو. */
function modalDirty() {
  const r = $("#modalRoot");
  return !!(r && r.querySelector(".modal") && r.getAttribute("data-dirty") === "1");
}
function modalDirtyWarn() {
  showToast("في النافذة تعديلاتٌ لم تُحفظ — احفظها، أو اضغط «إلغاء» أو × للخروج دون حفظ", "warn");
}
(function () {
  const mark = function (e) {
    if (!e || !e.isTrusted || !e.target || !e.target.closest) return;
    const r = e.target.closest("#modalRoot");
    if (r && e.target.closest(".modal") && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) r.setAttribute("data-dirty", "1");
  };
  document.addEventListener("input", mark, true);
  document.addEventListener("change", mark, true);
})();

function openPanel(html) {
  const r = $("#panelRoot");
  if (!r) return;
  /* واللوحةُ كذلك ترث استثناءَ الشاشة التي فُتحت فوقها */
  try {
    if (hijGregHere()) r.setAttribute("data-greg", "1");
    else r.removeAttribute("data-greg");
  } catch (e) { softFail("openPanel", e); }
  r.innerHTML = html;
  /* الصفحةُ خلف البطاقة تُقفل: كانت تُمرَّر تحتها ويظهر طرفُها من حولها،
     فتبدو البطاقةُ نافذةً على صفحةٍ لا صفحةً قائمةً بنفسها. */
  document.body.classList.add("panel-open");
  /* أشرطةُ التقدّم تُملأ بعرضٍ يُضبط بعد الرسم — كانت تُملأ في mount()
     وحدها، واللوحةُ تُفتح خارجه فيبقى الشريطُ فارغاً وإن كانت النسبةُ
     مكتوبةً بجانبه. */
  requestAnimationFrame(() => requestAnimationFrame(() => {
    r.querySelectorAll(".progress > span[data-pct]").forEach(sp => {
      sp.style.width = (sp.dataset.pct || 0) + "%";
    });
  }));
}
function closePanel() {
  const r = $("#panelRoot");
  if (r) r.innerHTML = "";
  document.body.classList.remove("panel-open");
  /* مسوّدةُ بطاقة الطالب تعيش ما دامت البطاقةُ مفتوحة */
  try { stuDraftReset(""); } catch (e) { softFail("closePanel", e); }
}

function showToast(msg, type) {
  type = type || "success";
  const icons = { success: "checkCircle", info: "info", warn: "alert" };
  const titles = { success: "تم بنجاح", info: "معلومة", warn: "تنبيه" };
  const root = $("#toastRoot");
  if (!root) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<div class="toast-ico">${ic(icons[type] || "info", 18)}</div><div class="toast-text"><strong>${esc(titles[type] || "")}</strong><small>${esc(msg)}</small></div>`;
  root.appendChild(el);
  setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 350); }, 3200);
}

function formField(label, type, opts, id) {
  const idAttr = id ? ` id="${id}"` : "";
  if (type === "select") return `<div class="field"><label>${esc(label)}</label><select${idAttr}>${opts.map(o => `<option>${esc(o)}</option>`).join("")}</select></div>`;
  if (type === "full") return `<div class="field full"><label>${esc(label)}</label><input${idAttr} placeholder="${esc(opts || "")}"></div>`;
  if (type === "tel") return `<div class="field"><label>${esc(label)}</label><input${idAttr} type="tel" inputmode="numeric" placeholder="${esc(opts || "")}" oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>`;
  if (type === "time") return `<div class="field"><label>${esc(label)}</label><input${idAttr} inputmode="numeric" maxlength="5" placeholder="${esc(opts || "")}" oninput="window.clockMask(this)" onblur="window.clockMask(this, true)"></div>`;
  return `<div class="field"><label>${esc(label)}</label><input${idAttr} placeholder="${esc(opts || "")}"></div>`;
}

/* ---- المجمعات: نوافذ ---- */
function modalComplex() {
  openModal("إضافة مجمع جديد", "أدخل بيانات المجمع التعليمي",
    `<div class="form-grid">
      ${formField("اسم المجمع", "full", "مثال: ذات القرآنية", "cx_name")}
      ${formField("المنطقة / المدينة", "text", "مثال: حي النرجس", "cx_region")}
      ${formField("اسم المشرف العام", "text", "اسم المسؤول", "cx_manager")}
      ${formField("رقم التواصل", "tel", "05xxxxxxxx", "cx_phone")}
      ${formField("الحالة", "select", ["نشط", "متوقف"], "cx_status")}
    </div>
    ${noteCard("بعد إضافة المجمع، ستتمكن من التبديل إليه من القائمة أعلى الصفحة، ثم إضافة مساجده وحلقاته وطلابه.")}`,
    `<button class="btn btn-primary" data-action="save-complex">${ic("check", 16)} حفظ المجمع</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}

/* كانت data-action="modal-mosque" تستدعي modalMosque() وهي غير معرّفة إطلاقاً،
   فيتوقف المستمع بخطأ عند الضغط على «إضافة» في صفحة المساجد.
   الحقول مطابقة تماماً لما يقرأه المعالج save-mosque (m_name … m_status). */
/* خيارات تبعية المسجد: المجمعات المتاحة زائد خيار الاستقلال */
const MOSQUE_INDEP = "مسجد مستقل (بلا مجمع)";
function mosqueParentOptions() {
  const cx = cur("complexes").map(c => String(c.name || ""));
  return cx.concat([MOSQUE_INDEP]);
}

function modalMosque() {
  /* داخل مجمّعٍ: التبعيةُ محسومةٌ — سؤالُها هنا سؤالٌ عمّا يعرفه النظام. */
  const _inCx = facCtxComplexId();
  openModal(_inCx ? "إضافة مسجد إلى " + complexName(_inCx) : "إضافة مسجد جديد",
    "أدخل بيانات المسجد",
    `<div class="form-grid">
      ${formField("اسم المسجد", "full", "مثال: جامع النور", "m_name")}
      ${formField("المنطقة / الحي", "text", "مثال: حي النرجس", "m_region")}
      ${formField("اسم المشرف المسؤول", "text", "اسم المسؤول عن المسجد", "m_manager")}
      ${formField("رقم المشرف", "tel", "05xxxxxxxx", "m_phone")}
      ${formField("الحالة", "select", ["نشط", "متوقف مؤقت"], "m_status")}
      ${_inCx ? "" : formField("التبعية", "select", mosqueParentOptions(), "m_parent")}
    </div>
    ${_inCx
      ? noteCard(`سيُضاف المسجد إلى <strong>${esc(complexName(_inCx))}</strong> — أنت داخله، فلا حاجة لاختيار التبعية.`)
      : noteCard("المسجد قد يتبع مجمعاً تعليمياً فيرث إشرافه، وقد يكون <strong>مستقلاً</strong> بإدارته الخاصة — اختر ذلك من خانة التبعية.")}`,
    `<button class="btn btn-primary" data-action="save-mosque">${ic("check", 16)} حفظ المسجد</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}

function openFacEdit(item, coll) {
  const single = coll === "mosques" ? "mosque" : "complex";
  window.__editTypes = Array.isArray(item.circleTypes) ? item.circleTypes.slice() : (item.circleTypes ? [item.circleTypes] : ["حلقة قرآنية"]);
  window.__editPhoto = item.photo || "";

  const facTypes = ["حلقات رجالية", "حلقات نسائية", "حلقات مختلطة"];
  const facClasses = ["مدرسة قرآنية", "جامع", "مسجد", "مجمع تعليمي"];
  const circleTypeOpts = ["حلقة قرآنية", "حلقة تحفيظ", "حلقة تجويد", "حلقة مراجعة"];
  const optList = (arr, cur) => ['<option value="">اختر…</option>'].concat(arr.map(o => `<option ${o === cur ? "selected" : ""}>${o}</option>`)).join("");
  const nameLabel = coll === "mosques" ? "اسم المسجد" : "اسم المنشأة";
  const mosqueSVG = '<svg viewBox="0 0 64 64" width="70" height="70" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M32 6c-3 4-3 7 0 10 3-3 3-6 0-10zM12 30c0-8 9-12 20-12s20 4 20 12M8 56V30M56 56V30M8 34h48M20 56V44a12 12 0 0124 0v12M4 56h56"/></svg>';
  const camSVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/></svg>';
  const avatarInner = window.__editPhoto ? `<img src="${esc(window.__editPhoto)}" alt="">` : mosqueSVG;

  openModal(coll === "mosques" ? "تعديل مسجد" : "تعديل منشأة", "",
    `<div class="edit-fac">
      <div class="ef-avatar-wrap">
        <div class="ef-avatar" id="ecx_avatar">${avatarInner}</div>
        <button type="button" class="ef-cam" onclick="document.getElementById('ecx_photo_input').click()" aria-label="تغيير الصورة">${camSVG}</button>
        <input type="file" id="ecx_photo_input" accept="image/*" style="display:none" onchange="window.efPhoto(this)">
      </div>
      <div class="ef-grid">
        <div class="ef-field"><label>${nameLabel}</label><input id="ecx_name" value="${esc(item.name)}" placeholder="${nameLabel}"></div>
        <div class="ef-field"><label>اسم المدير</label><input id="ecx_manager" value="${esc(item.manager || "")}" placeholder="اسم المدير"></div>
        <div class="ef-field"><label>نوع المنشأة</label><select id="ecx_factype">${optList(facTypes, item.facType)}</select></div>
        <div class="ef-field"><label>تصنيف المنشأة</label><select id="ecx_facclass">${optList(facClasses, item.facClass)}</select></div>
        <div class="ef-field ef-multi"><label>نوع الحلقات</label>
          <div class="ef-tags" id="ecx_ctypes"></div>
          <select class="ef-add" onchange="window.efAddType(this)"><option value="">إضافة نوع…</option>${circleTypeOpts.map(o => `<option>${o}</option>`).join("")}</select>
        </div>
        ${(() => {
          /* المنطقةُ والجوالُ والحالة (٤٣١): كان الحفظُ يقرؤها من حقولٍ لا
             وجودَ لها في النموذج، فيُبقي القديمَ ولا سبيلَ إلى تعديلها من
             هنا. وقيمةُ الإيقاف تختلف: المجمّعُ «متوقف» والمسجدُ «متوقف
             مؤقت» كما في زرّ التشغيل — والقيمةُ المحفوظةُ تُضاف إن خرجت عنهما. */
          const stOpts = ["نشط", coll === "mosques" ? "متوقف مؤقت" : "متوقف"];
          if (item.status && stOpts.indexOf(item.status) === -1) stOpts.push(item.status);
          const curSt = item.status || "نشط";
          const clean = v => (v && v !== "—") ? v : "";
          return `<div class="ef-field"><label>المنطقة</label><input id="ecx_region" value="${esc(clean(item.region))}" placeholder="المنطقة"></div>
        <div class="ef-field"><label>رقم الجوال</label><input id="ecx_phone" type="tel" dir="ltr" inputmode="tel" value="${esc(clean(item.phone))}" placeholder="05xxxxxxxx"></div>
        <div class="ef-field"><label>الحالة</label><select id="ecx_status">${stOpts.map(o =>
          `<option ${o === curSt ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></div>`;
        })()}
      </div>
    </div>`,
    `<button class="btn btn-primary ef-submit" data-action="save-edit-${single}" data-id="${item.id}">تعديل</button>`);

  const mm = document.querySelector("#modalRoot .modal");
  if (mm) mm.classList.add("wide");
  window.efRenderTypes();
}

function modalEditComplex(id) {
  const cx = DB.complexes.find(x => x.id == id);
  if (!cx) { showToast("المجمع غير موجود", "warn"); return; }
  openFacEdit(cx, "complexes");
}

/* ---- مساعدات فورم تعديل المنشأة (tags + صورة) ---- */
window.efRenderTypes = function () {
  var box = document.getElementById("ecx_ctypes");
  if (!box) return;
  var arr = window.__editTypes || [];
  box.innerHTML = arr.map(function (t, i) {
    return '<span class="ef-tag">' + esc(t) + '<button type="button" onclick="window.efDelType(' + i + ')" aria-label="حذف">&times;</button></span>';
  }).join("");
};
window.efAddType = function (sel) {
  var v = sel.value; sel.value = "";
  if (!v) return;
  window.__editTypes = window.__editTypes || [];
  if (window.__editTypes.indexOf(v) === -1) { window.__editTypes.push(v); window.efRenderTypes(); }
};
window.efDelType = function (i) {
  if (!window.__editTypes) return;
  window.__editTypes.splice(i, 1);
  window.efRenderTypes();
};
window.efPhoto = function (input) {
  var f = input.files && input.files[0];
  if (!f) return;
  /* الصورة تُخزَّن base64 داخل مستند Firestore وحدّ المستند ميغابايت واحد،
     فبلا هذين الفحصين يفشل الحفظ لاحقاً بلا أي رسالة للمستخدم. */
  if (!/^image\//.test(f.type)) { showToast("اختر ملف صورة صالحاً", "warn"); input.value = ""; return; }
  if (f.size > 4 * 1024 * 1024) { showToast("حجم الصورة كبير — أقصى 4 ميغابايت", "warn"); input.value = ""; return; }
  var reader = new FileReader();
  reader.onerror = function () { showToast("تعذّرت قراءة الصورة", "warn"); };
  reader.onload = function (e) {
    var img = new Image();
    img.onerror = function () { showToast("الملف ليس صورة صالحة", "warn"); };
    img.onload = function () {
      var max = 256, w = img.width, h = img.height;
      if (w > h && w > max) { h = Math.round(h * max / w); w = max; }
      else if (h > max) { w = Math.round(w * max / h); h = max; }
      var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(img, 0, 0, w, h);
      window.__editPhoto = cv.toDataURL("image/jpeg", 0.82);
      var av = document.getElementById("ecx_avatar");
      if (av) av.innerHTML = '<img src="' + window.__editPhoto + '" alt="">';
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(f);
};
function modalEditMosque(id) {
  const m = DB.mosques.find(x => x.id == id);
  if (!m) { showToast("المسجد غير موجود", "warn"); return; }
  openFacEdit(m, "mosques");
}
/* =========================================================================
   اختيار المنشأة — مسجد أو مجمع
   -------------------------------------------------------------------------
   كانت قائمة «المسجد» في نموذجي الحلقة والطالب تعرض DB.mosques وحدها،
   فإن لم يكن للمجمع مساجد بعد تعذّرت إضافة أي حلقة إليه. صارت القائمة
   تجمع المجمعات والمساجد معاً ويميّز كلاً منها لاحقتُه، فقد يتشابه الاسم
   بين مجمع ومسجد ولا يصح الاعتماد على الاسم وحده.
   ========================================================================= */
const FAC_SEP = " — ";



/* يفكّ الوسم المختار إلى { mosque, mosqueId, complexId } جاهزة للحفظ */


/* المجمع يُشتقّ من المسجد المختار لا من المجمع النشط في الشريط العلوي.
   كان الاثنان يفترقان: تختار مسجداً تابعاً لمجمع «ب» بينما النشط «أ»،
   فيُحفظ السجل بـ complexId = أ و mosqueId يتبع ب — نطاقان متناقضان
   يكسران أي حصر بالمنشأة لاحقاً. */


/* =========================================================================
   الحلقة: أيام منظّمة · أنواع من المنشأة · عدّاد حيّ · سعة · فترة
   -------------------------------------------------------------------------
   كانت أيام الحلقة نصّاً حرّاً:  days: val("#c_days", "الأحد، الثلاثاء")
   فـ«الأحد، الثلاثاء» و«الاحد والثلاثاء» و«أحد-ثلاثاء» ثلاث قيم لمعنى
   واحد. ولأن الطالب يرث أيام حلقته، تنتقل الفوضى إليه. ولا يُحسب معها
   شيء: «كم حلقة تعمل الخميس؟» بلا إجابة. وجدولة الواجبات في المواصفات
   تُبنى على هذه الأيام.
   ========================================================================= */

const WEEK_DAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];

/* الأيام مصفوفة دائماً — والنصوص القديمة تُقرأ بلا فقدان */
function daysToArray(v) {
  /* المطابقة بعد تجريد الهمزات وأل التعريف: «الاحد» بلا همزة كُتبت
     كثيراً، وكانت لا تطابق «الأحد» فيضيع اليوم بصمت. */
  const bare = x => String(x).trim()
    .replace(/[أإآ]/g, "ا").replace(/ة$/, "ه")
    .replace(/^ال/, "").replace(/\s+/g, "");
  /* (٦٧٣) «جعلتُ طلاباً دواماً كاملاً فظهر اليومُ أنّه ليس دوامَهم»: أيامُ الحلقة المحفوظةُ مصفوفةً
     كانت تُطابَق حرفاً بحرف — فـ«الإثنين» بالهمزة (كما في قوائم أخرى في النظام) لا تساوي
     «الاثنين» في WEEK_DAYS، فيسقط الإثنين بصمت ويصير يومَ غيابٍ عن الدوام. فالمصفوفةُ
     تُطابَق كالنصّ: بعد تجريد الهمزات. */
  if (Array.isArray(v)) {
    return v.map(x => WEEK_DAYS.indexOf(x) > -1 ? x : WEEK_DAYS.find(d => bare(d) === bare(x)))
      .filter(Boolean).filter((d, i, a) => a.indexOf(d) === i);
  }
  const t = String(v == null ? "" : v).trim();
  if (!t) return [];
  if (/^يومي/.test(t)) return WEEK_DAYS.slice();

  /* يفصل على الفاصلة والشرطة والمسافة، والواو حين تبدأ كلمة */
  return t.split(/[،,\-\/]+|\s+و?|(?<=\S)و(?=ال)/)
    .map(x => bare(x)).filter(Boolean)
    .map(x => WEEK_DAYS.find(d => bare(d) === x))
    .filter(Boolean)
    .filter((d, i, a) => a.indexOf(d) === i);
}



/* مربّعات اختيار الأيام */
function daysPicker(id, current) {
  const sel = daysToArray(current);
  return `<div class="field full"><label>أيام الحلقة</label>
    <div class="day-picker" id="${id}">
      ${WEEK_DAYS.map(d => `<label class="day-chip${sel.indexOf(d) > -1 ? " on" : ""}">
        <input type="checkbox" value="${esc(d)}"${sel.indexOf(d) > -1 ? " checked" : ""}
          onchange="this.closest('.day-chip').classList.toggle('on', this.checked)">
        <span>${esc(d)}</span></label>`).join("")}
    </div>
    <small style="font-size:11px;color:var(--text-faint)">يرثها طلاب الحلقة، وتُبنى عليها جدولة الواجبات</small>
  </div>`;
}

function daysValue(id) {
  const box = document.getElementById(id);
  if (!box) return [];
  return [...box.querySelectorAll("input:checked")].map(x => x.value);
}

/* أنواع الحلقات من المنشأة — كانت خمسة نصوص محفورة في الكود بينما
   المنشأة تحمل circleTypes قابلة للتخصيص */
function circleTypeOptions(mosqueId, complexId) {
  const pick = (list, id) => (list || []).find(x => String(x.id) === String(id));
  const m = pick(cur("mosques"), mosqueId);
  const c = pick(cur("complexes"), complexId || (m && m.complexId));
  const t = (m && m.circleTypes && m.circleTypes.length) ? m.circleTypes
          : (c && c.circleTypes && c.circleTypes.length) ? c.circleTypes : null;
  return (t && t.length) ? t : ["أشبال", "مبتدئين", "تميز", "مراجعة", "حفظ"];
}

/* عدد طلاب الحلقة محسوباً — الحقل students كان يُكتب صفراً ولا يُحدَّث */
/* =========================================================================
   فهرسُ المساجد العلنيّ — لصفحة التسجيل وحدَها
   -------------------------------------------------------------------------
   «عند تسجيل الطالب لأوّل مرّة تكون خانةٌ يتبع لأيّ مسجد… يرى كلّ المساجد
   ويختار منهم».

   وصفحةُ التسجيل يفتحها من لا حسابَ له، ولا يقرأ مجموعةَ المساجد إلّا
   حسابٌ فعّال. ولم تُفتح المجموعةُ للعامّة: مستندُ المسجد يحمل رابطَ
   مقرأته ورقمَ مشرفه. فيُكتب مستندٌ واحدٌ لا يحمل إلّا المعرّفَ والاسمَ
   وتبعيّةَ المجمّع — قدرَ ما تحتاجه القائمةُ المنسدلة ولا حرفَ زيادة.

   ويُعاد بناؤه عند كلّ حفظِ مسجد، فلا يحتاج صيانةً ولا زرّاً.
   ========================================================================= */
function pubMosqueIndexBuild() {
  const items = dbArr("mosques")
    /* «متوقف» و«متوقف مؤقت» كلاهما خارجَ صفحة التسجيل (٤٣٢): كان يُستبعد
       الأوّلُ وحدَه، وزرُّ الإيقاف يكتب الثاني فيبقى المسجدُ الموقوفُ ظاهراً */
    .filter(m => m && !/^متوقف/.test(String(m.status || "")) && String(m.name || "").trim())
    .map(m => {
      /* اسمُ المجمّع معه: مسجدان باسمٍ واحدٍ في مجمّعين يلتبسان على
         المسجِّل بلا هذا. واسمُ المجمّع علنيٌّ كاسم المسجد — لا سرَّ فيه. */
      const cx = dbArr("complexes")
        .find(c => c && String(c.id) === String(m.complexId || ""));
      return { id: String(m.id), name: String(m.name),
               cx: String(m.complexId || ""),
               cxName: String((cx && cx.name) || "") };
    })
    .sort((a, b) => String(a.name).localeCompare(String(b.name), "ar"));
  return { id: "mosques", items: items, ts: Date.now() };
}

window.pubMosqueIndexSync = function () {
  try {
    const db = FDB();
    if (!db) return Promise.resolve(false);
    /* لا تمرُّ بـ persistSet: ليست من مجموعات النظام ولا تُحمَّل معها،
       وهي فهرسُ عرضٍ لا سجلُّ بيانات. */
    return db.collection("publicIndex").doc("mosques")
      .set(pubMosqueIndexBuild()).then(() => true).catch(e => sideFail("publicIndex", e));
  } catch (e) { return Promise.resolve(false); }
};

function circleCount(c) {
  if (!c) return 0;
  return circleMembers(c).length;
}

/* السعة: يُحذّر قبل التجاوز لا بعده */
function circleFull(c) {
  const cap = Number(c && c.capacity) || 0;
  return cap > 0 && circleCount(c) >= cap;
}

/* =========================================================================
   سعةُ الحلقة تُحترم في كلّ بابٍ يُدخل طالباً إليها
   -------------------------------------------------------------------------
   «وضعتُ الحدَّ الأقصى ١١ وأضفتُ أكثرَ من ١١ وقَبِل»: الحارسُ كان في
   نموذج «إضافة طالب» وحدَه، وأبوابُ الدخول أكثرُ — تعديلُ بطاقة الطالب
   ينقله إلى حلقةٍ أخرى، والنقلُ الجماعيُّ يُدخل عشرةً دفعةً — فتمتلئ
   الحلقةُ من حيث لا يمرّ الحارس.

   وهذه تُسأل من كلّ باب: تردُّ true إن كانت الحلقةُ ممتلئةً ولم يكن
   الطالبُ فيها أصلاً — فلا تُمنع إعادةُ حفظ من هو فيها، ولا تُمسّ بياناتُ
   ارتباطٍ قائمة.
   ========================================================================= */
function circleCapBlock(circleId, studentId, silent) {
  const cid = String(circleId || "");
  if (!cid) return false;
  const c = (cur("circles") || []).find(x => String(x.id) === cid) ||
            (Array.isArray(DB.circles) ? DB.circles.find(x => String(x.id) === cid) : null);
  if (!c) return false;
  const st = (cur("students") || []).find(x => String(x.id) === String(studentId || "")) ||
             (Array.isArray(DB.students)
               ? DB.students.find(x => String(x.id) === String(studentId || "")) : null);
  if (st && String(st.circleId || "") === cid) return false;   /* فيها أصلاً */
  if (!circleFull(c)) return false;
  if (!silent) {
    showToast("حلقة " + (c.name || "") + " مكتملة (" +
      toArabicDigits(Number(c.capacity) || 0) + " طالباً) — ارفع الحدَّ أو اختر حلقةً أخرى",
      "warn");
  }
  return true;
}

/* =========================================================================
   مواقيت الصلاة
   -------------------------------------------------------------------------
   المواصفات: «بما أنه لا توجد أجهزة بصمة، يُحتسب حضور المعلّم ذكياً... يُربط
   النظام بواجهة برمجة تطبيقات خاصة بمواقيت الأذان حسب المدينة. إذا كانت
   الحلقة (بعد صلاة العصر بـ١٥ دقيقة)، يقرأ النظام وقت أذان العصر ووقت أذان
   المغرب، ويقارن وقت تحضير المعلّم لاحتساب: هل حضر في الوقت، أم متأخراً،
   أم مبكراً؟»

   وكان وقت الحلقة رقماً ثابتاً (16:00) بينما العصر يزحف على مدار السنة
   نحو ساعةٍ كاملة، فيُحتسب على المعلّم تأخّرٌ لم يقع أو يُغفَل تأخّرٌ وقع.

   المصدر: AlAdhan — مفتوحٌ بلا مفتاح. والنتيجة تُخزَّن ليومها فلا تُطلب
   الشبكة مع كل رسم، ويعمل النظام بلا إنترنت على آخر ما حُفظ.
   ========================================================================= */

const PRAYERS = [
  { k: "Fajr",    h: "الفجر" },
  { k: "Dhuhr",   h: "الظهر" },
  { k: "Asr",     h: "العصر" },
  { k: "Maghrib", h: "المغرب" },
  { k: "Isha",    h: "العشاء" }
];

function prayerAr(k) { return (PRAYERS.find(p => p.k === k) || {}).h || k; }

function prayerCfg() {
  const s = DB.settings || {};
  return {
    on: s.prayerOn === true,
    city: String(s.prayerCity || "").trim(),
    country: String(s.prayerCountry || "SA").trim(),
    method: Number(s.prayerMethod) || 4     /* ٤ = أم القرى */
  };
}

/* مواقيت يومٍ من الذاكرة أو التخزين المحلي */
const PRAYER_MEM = {};

function prayerKey(dateISO) {
  const c = prayerCfg();
  return "pt_" + c.city + "_" + c.country + "_" + dateISO;
}

function prayerTimes(dateISO) {
  const d = dateISO || todayISO();
  const k = prayerKey(d);
  if (PRAYER_MEM[k]) return PRAYER_MEM[k];
  try {
    const raw = localStorage.getItem(k);
    if (raw) { PRAYER_MEM[k] = JSON.parse(raw); return PRAYER_MEM[k]; }
  } catch (e) { softFail("prayerTimes", e); }
  return null;
}

/* الجلب — مرةً لكل يوم */
let PRAYER_BUSY = false;

window.fetchPrayerTimes = function (dateISO, force) {
  const c = prayerCfg();
  if (!c.on || !c.city) return Promise.resolve(null);

  const d = dateISO || todayISO();
  const k = prayerKey(d);
  if (!force && prayerTimes(d)) return Promise.resolve(prayerTimes(d));
  if (PRAYER_BUSY) return Promise.resolve(null);

  PRAYER_BUSY = true;
  const dd = d.split("-");
  const url = "https://api.aladhan.com/v1/timingsByCity/" +
    dd[2] + "-" + dd[1] + "-" + dd[0] +
    "?city=" + encodeURIComponent(c.city) +
    "&country=" + encodeURIComponent(c.country) +
    "&method=" + c.method;

  return fetch(url)
    .then(r => r.ok ? r.json() : null)
    .then(j => {
      PRAYER_BUSY = false;
      const t = j && j.data && j.data.timings;
      if (!t) return null;

      /* الوقت يأتي «16:24 (+03)» أحياناً — يُقتطع منه HH:MM */
      const clean = {};
      PRAYERS.forEach(p => {
        const m = String(t[p.k] || "").match(/(\d{1,2}):(\d{2})/);
        if (m) clean[p.k] = m[1].padStart(2, "0") + ":" + m[2];
      });
      clean.date = d;
      clean.city = c.city;

      PRAYER_MEM[k] = clean;
      try { localStorage.setItem(k, JSON.stringify(clean)); } catch (e) { softFail("fetchPrayerTimes", e); }
      return clean;
    })
    .catch(() => { PRAYER_BUSY = false; return null; });
};

/* دقائق من "HH:MM" */
/* =========================================================================
   وقتُ الساعة المنطقيّ — «حدّد الوقت المنطقيّ للساعة»
   -------------------------------------------------------------------------
   خانتا وقت البداية والنهاية كانتا تقبلان أيَّ أربعة أرقام، فكُتب «51:56».
   فصارت الساعةُ من 00 إلى 23 والدقيقةُ من 00 إلى 59 أثناء الكتابة:
   رقمُ ساعةٍ لا يصحّ بعده رقمٌ ثانٍ (3 فما فوق، أو 24 فما فوق) يُفهم ساعةً
   من رقمٍ واحد (5 ← 05)، ورقمُ دقيقةٍ أوّلُه فوق 5 لا يُقبل. وعند مغادرة
   الخانة يُكمَل الوقتُ بصيغة HH:MM.
   ========================================================================= */
window.clockMask = function (el, done) {
  if (!el) return;
  const d = String(el.value || "").replace(/[^0-9]/g, "");
  let h = "", rest = "";
  if (d.length) {
    if (Number(d[0]) > 2) { h = "0" + d[0]; rest = d.slice(1); }
    /* «25» ساعةٌ لا تصحّ: يُرفض الرقمُ الثاني ويبقى «2» حتى يُكتب صحيحٌ بعده —
       كانت تُقرأ «02» ويصير الخامسُ دقيقةً فيُكتب «25:70» «02:57» (٤٤٠) */
    else if (d.length >= 2 && Number(d.slice(0, 2)) > 23) { h = d[0]; rest = ""; }
    else { h = d.slice(0, 2); rest = d.slice(2); }
  }
  if (rest && Number(rest[0]) > 5) rest = rest.slice(1);
  const m = rest.slice(0, 2);
  let v = h.length === 2 && (m.length || d.length > 2) ? h + ":" + m : h;
  if (done && h) v = ("0" + Number(h)).slice(-2) + ":" + ("0" + (Number(m) || 0)).slice(-2);
  el.value = v;
};
function clockValid(t) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || "")); }

function hhmmToMin(t) {
  const m = String(t || "").match(/^(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
function minToHhmm(n) {
  const v = Math.max(0, Math.min(1439, Math.round(n)));
  return String(Math.floor(v / 60)).padStart(2, "0") + ":" + String(v % 60).padStart(2, "0");
}

/* =========================================================================
   وقت الحلقة: ثابتٌ أو محسوبٌ من أذان
   -------------------------------------------------------------------------
   الحلقة تحمل إمّا start ثابتاً، وإمّا anchor (اسم الصلاة) و offset (دقائق
   بعدها). المحسوب يتغيّر مع الأذان يوماً بيوم.
   ========================================================================= */
/* تبديل وضع التوقيت في النموذج — الحقول تظهر بحسب الاختيار */
window.circleTimeMode = function (pre, mode) {
  const on = mode === "anchor";
  ["A", "B"].forEach(x => {
    const el = document.getElementById(pre + "_fixed" + x);
    if (el) el.style.display = on ? "none" : "";
  });
  ["A", "B", "C"].forEach(x => {
    const el = document.getElementById(pre + "_anch" + x);
    if (el) el.style.display = on ? "" : "none";
  });
};

function circleStartAt(c, dateISO) {
  if (!c) return null;

  if (c.anchor) {
    const t = prayerTimes(dateISO);
    const base = t && t[c.anchor] ? hhmmToMin(t[c.anchor]) : null;
    if (base != null) return minToHhmm(base + (Number(c.offset) || 0));
    /* لا مواقيت بعد: يُرجَع الثابت إن وُجد بدل الامتناع */
    return c.start || null;
  }
  return c.start || null;
}

/* نهاية الحلقة: صلاةُ الختام إن حُدّدت، وإلا end الثابت */
function circleEndAt(c, dateISO) {
  if (!c) return null;
  if (c.endAnchor) {
    const t = prayerTimes(dateISO);
    const base = t && t[c.endAnchor] ? hhmmToMin(t[c.endAnchor]) : null;
    if (base != null) return minToHhmm(base + (Number(c.endOffset) || 0));
  }
  return c.end || null;
}

/* وصفٌ مقروء: «بعد العصر بـ١٥ دقيقة (١٦:٣٩)» */
function circleTimeText(c, dateISO) {
  if (!c) return "—";
  if (!c.anchor) return c.start || "—";
  const off = Number(c.offset) || 0;
  const at = circleStartAt(c, dateISO);
  return "بعد " + prayerAr(c.anchor) +
    (off ? " بـ" + toArabicDigits(off) + " دقيقة" : "") +
    (at ? " (" + at + ")" : "");
}

/* =========================================================================
   الإجازة التلقائية
   -------------------------------------------------------------------------
   المواصفات: «إذا انتهى وقت الحلقة ولم يحضّر المعلّم نفسه ولم يسجّل حضوراً
   لطلابه، يتعرّف النظام أن اليوم إجازة، ويحوّل حالة اليوم إلى (إجازة) لكي
   لا يتأثّر الطلاب ولا تُحسب عليهم متأخّرات تعويضية».
   ========================================================================= */
function autoHolidayScan(dateISO) {
  const d = dateISO || todayISO();
  if (d !== todayISO()) return 0;          /* الماضي لا يُحكم عليه هنا */

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  let made = 0;

  (cur("circles") || []).forEach(c => {
    if (!c || c.status === "متوقف") return;

    /* يوم ليس من أيام الحلقة أصلاً: ليس إجازةً طارئة */
    const days = daysToArray(c.days);
    const day = dayNameOf(d);
    if (days.length && day && days.indexOf(day) === -1) return;

    const endT = circleEndAt(c, d);
    const endMin = hhmmToMin(endT);
    if (endMin == null || nowMin < endMin) return;   /* لم ينتهِ وقتها بعد */

    /* هل سُجّل شيء؟ حضور المعلّم أو أحد طلابه */
    const cids = String(c.id);
    const anyStaff = (cur("attendance") || []).some(a =>
      a && a.staffId && String(a.date) === d &&
      (String(a.circleId) === cids || String(a.staffId) === String(c.teacherId)));
    const anyStu = (cur("attendance") || []).some(a =>
      a && !a.staffId && String(a.date) === d && String(a.circleId) === cids);

    if (anyStaff || anyStu) return;

    /* لا شيء: يُعلَّم اليوم إجازةً اضطرارية */
    const id = "hol_" + d + "__" + c.id;
    if ((cur("workflow") || []).some(x => String(x.id) === id)) return;

    const rec = {
      id, type: "holiday", date: d,
      circleId: String(c.id), circle: c.name || "",
      mosqueId: c.mosqueId || "", complexId: c.complexId || STATE.complexId || "",
      reason: "لم يُسجَّل حضور المعلّم ولا الطلاب حتى انتهاء وقت الحلقة",
      auto: true, ts: Date.now(),
      termId: activeTermId()
    };

    if (!Array.isArray(DB.workflow)) DB.workflow = [];
    DB.workflow.push(rec);
    persistSet("workflow", rec);
    made++;
  });

  return made;
}

/* هل اليوم إجازة لحلقة؟ يُقرأ في التحضير والتعويض */
function isHoliday(circleId, dateISO) {
  const id = "hol_" + (dateISO || todayISO()) + "__" + circleId;
  return (cur("workflow") || []).some(x => x && String(x.id) === id);
}

/* رفع الإجازة يدوياً — قد يكون التأخّر عذراً لا انقطاعاً */
window.holidayClear = function (circleId, dateISO) {
  const id = "hol_" + (dateISO || todayISO()) + "__" + circleId;
  const i = (DB.workflow || []).findIndex(x => String(x.id) === id);
  if (i < 0) return;
  DB.workflow.splice(i, 1);
  persistDelete("workflow", id);
  showToast("رُفعت الإجازة عن الحلقة", "success");
  mount();
};

/* =========================================================================
   المعلّم المساعد
   -------------------------------------------------------------------------
   المواصفات تعدّه في «أمور أخرى مهمة» بلا شرح. والمعنى العملي: معلّمٌ ثانٍ
   في الحلقة يعمل فيها كالأصيل — يحضّر ويسمّع ويرصد — دون أن يكون مسؤولها.

   الفارق بينه وبين الأصيل ثلاثة:
     • لا يرث طلابُ الحلقة اسمَه، فهم منسوبون إلى معلّمها.
     • لا يُحتسب دوامه على هذه الحلقة إن كان له حلقته الأصلية.
     • لا يظهر في التقارير معلّماً للحلقة.

   والصلاحية تُقرأ من myCircles — بوّابة كلّ ما يراه المعلّم.
   ========================================================================= */

/* معلّمو المسجد المتاحون للمساعدة — عدا معلّم الحلقة نفسه */
function assistantPool(c) {
  const mine = String((c && c.teacherId) || "");
  return (cur("teachers") || []).filter(t =>
    t && t.active !== false && String(t.id) !== mine);
}

function assistantsOf(c) {
  const ids = Array.isArray(c && c.assistants) ? c.assistants : [];
  return ids.map(id => (cur("teachers") || []).find(t => String(t.id) === String(id)))
            .filter(Boolean);
}

/* الحلقات التي أُسند إليها معلّمٌ مساعداً — تُعرض في ملفّه */
function assistIn(teacherId) {
  return (cur("circles") || []).filter(c =>
    Array.isArray(c.assistants) && c.assistants.indexOf(String(teacherId)) > -1);
}

window.asstOpen = function (circleId) {
  const c = (cur("circles") || []).find(x => String(x.id) === String(circleId));
  if (!c) return;

  const pool = assistantPool(c);
  const on = new Set((c.assistants || []).map(String));

  if (!pool.length) {
    openModal("المعلّمون المساعدون", c.name || "",
      noteCard("لا معلّمين آخرين في النظام لإسنادهم مساعدين."),
      `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
    return;
  }

  openModal("المعلّمون المساعدون", c.name || "",
    `<input type="hidden" id="as_cid" value="${esc(c.id)}">
     ${noteCard(`المساعد يعمل في الحلقة كالأصيل: يحضّر ويسمّع ويرصد الواجبات.
       <br>لكنّ طلابها يبقَون منسوبين إلى <strong>${esc(c.teacher || "معلّمها")}</strong>،
       ولا يُحتسب دوامه عليها.`)}

     <div class="asst-list">
       ${pool.map(t => `<label class="asst-row${on.has(String(t.id)) ? " on" : ""}">
         <input type="checkbox" value="${esc(t.id)}"${on.has(String(t.id)) ? " checked" : ""}
           onchange="this.closest('.asst-row').classList.toggle('on',this.checked)">
         <div class="mini-avatar">${initials(t.name)}</div>
         <div class="asst-info"><strong>${esc(t.name || "—")}</strong>
           <small>${esc(t.circle || t.mosque || "—")}</small></div>
       </label>`).join("")}
     </div>`,
    `<button class="btn btn-primary" onclick="window.asstSave()">حفظ</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.asstSave = function () {
  const id = val("#as_cid");
  const c = (cur("circles") || []).find(x => String(x.id) === String(id));
  if (!c) return;

  const box = document.querySelector(".asst-list");
  const picked = box ? [...box.querySelectorAll("input:checked")].map(x => String(x.value)) : [];

  const before = (c.assistants || []).length;
  const wasList = (c.assistants || []).slice();
  const _had = Object.prototype.hasOwnProperty.call(c, "assistants");
  c.assistants = picked;
  /* (٥٨٦) الإسنادُ يُحفظ أوّلاً؛ فإن رُفض عاد المساعدون كما كانوا ولم يُمسّ نطاقُ أحد */
  return saveOrUndo("circles", c, () => { if (_had) c.assistants = wasList; else delete c.assistants; }).then(ok => {
    if (!ok) return false;
    /* نطاق كلّ من أُضيف أو أُزيل: المساعد يكتب في الحلقة كالأصيل */
    try {
      if (typeof syncTeacherScope === "function") {
        [...new Set(wasList.concat(picked))].forEach(id => syncTeacherScope(id));
      }
    } catch (e) { softFail("asstSave", e); }

    closeModal();
    showToast(picked.length
      ? "أُسند " + toArabicDigits(picked.length) + " معلّماً مساعداً"
      : (before ? "أُلغي المساعدون" : "لم يُسند أحد"), "success");
    mount();
    return true;
  });
};

/* =========================================================================
   القبول والتسجيل — طالب الانتظار
   -------------------------------------------------------------------------
   المواصفات: «استقبال طلبات الالتحاق الجديدة بالمسجد من الطلاب المستجدّين،
   فرزها، إجراء المقابلات الأوّلية لهم، وقبولهم أو رفضهم تحضيراً لتوزيعهم
   على الحلقات».

   وكان الطالب يُضاف مباشرةً إلى الحلقة: لا طابور ولا فرز ولا مقابلة، ومن
   لم تسعه حلقةٌ لم يبقَ له أثر — يُنسى أو يُدوَّن في ورقة خارج النظام.

   الطلب يمرّ بأربع حالات: جديد ← مقابلة ← مقبول ← موزَّع. والمرفوض يبقى
   في السجل، فمن اعتُذر له مرةً قد يُقبل لاحقاً وتُعرف قصّته.
   ========================================================================= */

const ADM_STATES = [
  { k: "new",       h: "طلب جديد",        tint: "b-amber" },
  { k: "interview", h: "بانتظار مقابلة",  tint: "b-blue"  },
  { k: "accepted",  h: "مقبول — بانتظار حلقة", tint: "b-teal" },
  { k: "enrolled",  h: "التحق بحلقة",     tint: "b-green" },
  { k: "rejected",  h: "معتذَر عنه",      tint: "b-gray"  }
];

function admStateAr(k) { return (ADM_STATES.find(x => x.k === k) || {}).h || k; }


const ADM = { tab: "new", q: "" };
window.admTab = function (t) { ADM.tab = t; mount(); };
window.admSearch = function (v) { ADM.q = String(v || "").trim(); mount(); };

function admList(state) {
  let l = (cur("admissions") || []).filter(a => a && (!state || a.state === state));
  if (ADM.q) l = l.filter(a => String(a.name || "").indexOf(ADM.q) > -1 ||
                               String(a.phone || "").indexOf(ADM.q) > -1);
  return l.sort((a, b) => (a.ts || 0) - (b.ts || 0));
}

function admCount(state) {
  return (cur("admissions") || []).filter(a => a && a.state === state).length;
}

/* =========================================================================
   الطلب
   ========================================================================= */
window.admForm = function (id) {
  const a = id ? (cur("admissions") || []).find(x => String(x.id) === String(id)) : null;
  const mosques = cur("mosques") || [];

  openModal(a ? "تعديل الطلب" : "طلب التحاق جديد", a ? (a.name || "") : "",
    `<input type="hidden" id="ad_id" value="${a ? esc(a.id) : ""}">
     <div class="form-grid">
       <div class="field full"><label>اسم الطالب <span class="req">*</span></label>
         <input id="ad_name" value="${a ? esc(a.name || "") : ""}"></div>

       <div class="field"><label>تاريخ الميلاد</label>
         <input id="ad_birth" type="date" value="${a ? esc(a.birth || "") : ""}"></div>

       <div class="field"><label>جوال ولي الأمر <span class="req">*</span></label>
         <input id="ad_phone" dir="ltr" value="${a ? esc(a.phone || "") : ""}"
           placeholder="05xxxxxxxx"></div>

       <div class="field"><label>اسم ولي الأمر</label>
         <input id="ad_parent" value="${a ? esc(a.parent || "") : ""}"></div>

       <div class="field"><label>المسجد المطلوب</label>
         <select id="ad_mosque">
           <option value="">— أيّ مسجد —</option>
           ${mosques.map(m => `<option value="${esc(m.id)}"${
             a && String(a.mosqueId) === String(m.id) ? " selected" : ""}>${esc(m.name)}</option>`).join("")}
         </select></div>

       <div class="field"><label>المحفوظ السابق</label>
         <input id="ad_prev" value="${a ? esc(a.prev || "") : ""}"
           placeholder="مثال: جزء عمّ"></div>

       <div class="field full"><label>ملاحظة</label>
         <input id="ad_note" value="${a ? esc(a.note || "") : ""}"
           placeholder="ما يُذكر عند التسجيل"></div>
     </div>`,
    `<button class="btn btn-primary" onclick="window.admSave()">${a ? "حفظ" : "تسجيل الطلب"}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.admSave = function () {
  const id = val("#ad_id");
  const name = (val("#ad_name") || "").trim();
  if (!name) { showToast("اسم الطالب مطلوب", "warn"); return; }

  const phone = (val("#ad_phone") || "").trim();
  if (!phone) { showToast("جوال ولي الأمر مطلوب — به يُبلَّغ بالقبول", "warn"); return; }

  const old = id ? (cur("admissions") || []).find(x => String(x.id) === String(id)) : null;

  /* اسمٌ وجوالٌ مكرّران: طلبٌ ثانٍ لطالبٍ مسجَّل — يُنبَّه ولا يُمنع */
  if (!old) {
    const dup = (cur("admissions") || []).find(x =>
      x && String(x.phone) === phone && nameKey(x.name) === nameKey(name) &&
      x.state !== "rejected");
    if (dup) { showToast("له طلبٌ قائم بالفعل — حالته: " + admStateAr(dup.state), "warn"); return; }
  }

  const m = (cur("mosques") || []).find(x => String(x.id) === String(val("#ad_mosque")));

  const rec = Object.assign({}, old || {}, {
    id: id || "ad" + Date.now(),
    name, phone,
    birth: val("#ad_birth") || "",
    parent: val("#ad_parent") || "",
    mosqueId: val("#ad_mosque") || "",
    mosque: m ? m.name : "",
    prev: val("#ad_prev") || "",
    note: val("#ad_note") || "",
    state: old ? old.state : "new",
    complexId: STATE.complexId || "",
    termId: activeTermId(),
    ts: old ? old.ts : Date.now()
  });

  if (!Array.isArray(DB.admissions)) DB.admissions = [];
  const i = DB.admissions.findIndex(x => String(x.id) === String(rec.id));
  /* (٥١٤) «سُجّل/حُدّث» بعد قبول الخادم — وإن رُفض يعود الطلبُ كما كان أو يُرفع */
  const _old = i > -1 ? DB.admissions[i] : null;
  if (i > -1) DB.admissions[i] = rec; else DB.admissions.push(rec);
  return Promise.resolve(persistSet("admissions", rec)).then(ok => {
    if (ok === false) {
      const j = DB.admissions.indexOf(rec);
      if (j > -1) { if (_old) DB.admissions[j] = _old; else DB.admissions.splice(j, 1); }
      mount(); return false;
    }
    closeModal();
    showToast(id ? "حُدّث الطلب" : "سُجّل الطلب — في طابور الانتظار", "success");
    mount();
    return true;
  });
};

/* =========================================================================
   المقابلة
   ========================================================================= */
window.admInterview = function (id) {
  const a = (cur("admissions") || []).find(x => String(x.id) === String(id));
  if (!a) return;

  openModal("المقابلة الأوّلية", a.name || "",
    `<input type="hidden" id="iv_id" value="${esc(a.id)}">
     ${noteCard(`ما يُرصد هنا يُنقل إلى ملفّ الطالب عند قبوله، فلا يُعاد سؤاله.`)}
     <div class="form-grid">
       <div class="field"><label>مستوى الحفظ</label>
         <input id="iv_level" value="${esc(a.ivLevel || a.prev || "")}"
           placeholder="ما يحفظه فعلاً"></div>
       <div class="field"><label>جودة التلاوة</label>
         <select id="iv_read">
           ${["ممتازة", "جيدة", "تحتاج تحسيناً", "مبتدئ"].map(x =>
             `<option${a.ivRead === x ? " selected" : ""}>${x}</option>`).join("")}</select></div>
       <div class="field full"><label>ملاحظات المقابلة</label>
         <input id="iv_note" value="${esc(a.ivNote || "")}"
           placeholder="ما لوحظ — يظهر لمن يوزّعه على الحلقات"></div>
     </div>`,
    `<button class="btn btn-primary" onclick="window.admInterviewDo('accepted')">
       أُجريت — قبول</button>
     <button class="btn btn-danger" onclick="window.admInterviewDo('rejected')">اعتذار</button>
     <button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

window.admInterviewDo = function (state) {
  const a = (cur("admissions") || []).find(x => String(x.id) === String(val("#iv_id")));
  if (!a) return;

  /* (٥١٥) القبولُ وإبلاغُ وليّ الأمر و«قُبل» بعد قبول الخادم — وإن رُفض يعود الطلبُ كما كان */
  const _snap = JSON.parse(JSON.stringify(a));
  a.ivLevel = val("#iv_level") || "";
  a.ivRead = val("#iv_read") || "";
  a.ivNote = val("#iv_note") || "";
  a.ivAt = Date.now();
  a.ivBy = meUser().name || "";
  a.state = state;
  if (state === "rejected") a.rejectedAt = Date.now();
  return Promise.resolve(persistSet("admissions", a)).then(ok => {
  if (ok === false) {
    Object.keys(a).forEach(k => { if (!Object.prototype.hasOwnProperty.call(_snap, k)) delete a[k]; });
      Object.assign(a, _snap);
    mount(); return false;
  }

  /* القبول يُبلَّغ به وليّ الأمر — الطلب الصامت يُنسي صاحبه */
  try {
    if (state === "accepted") {
      msgFire("accepted", { student: { id: a.id, name: a.name, parent: a.phone },
                            name: a.name, date: todayISO() });
    }
  } catch (e) { softFail("admInterviewDo", e); }

  closeModal();
  showToast(state === "accepted" ? "قُبل — بانتظار توزيعه على حلقة" : "اعتُذر عنه", "success");
  mount();
  return true;
  });
};

window.admState = function (id, state) {
  const a = (cur("admissions") || []).find(x => String(x.id) === String(id));
  if (!a) return;
  /* (٥٨٤) «نُقل» بعد قبول الخادم — وإن رُفض بقي في حالته */
  const prev = a.state;
  a.state = state;
  return saveOrUndo("admissions", a, () => { a.state = prev; }).then(ok => {
    if (!ok) return false;
    showToast("نُقل إلى: " + admStateAr(state), "success");
    mount();
    return true;
  });
};

/* =========================================================================
   الالتحاق بحلقة — يصير طالباً
   ========================================================================= */
window.admEnroll = function (id) {
  const a = (cur("admissions") || []).find(x => String(x.id) === String(id));
  if (!a) return;

  /* الحلقات المتاحة: غير المكتملة، ومن المسجد المطلوب إن حُدّد */
  let circles = (cur("circles") || []).filter(c => c && c.status !== "متوقف");
  if (a.mosqueId) {
    const inM = circles.filter(c => String(c.mosqueId) === String(a.mosqueId));
    if (inM.length) circles = inM;
  }

  const rows = circles.map(c => {
    const n = circleCount(c);
    const full = circleFull(c);
    return `<label class="asst-row${full ? " off" : ""}">
      <input type="radio" name="enCircle" value="${esc(c.id)}"${full ? " disabled" : ""}>
      <div class="asst-info"><strong>${esc(c.name)}</strong>
        <small>${esc(c.teacher || "بلا معلّم")} · ${toArabicDigits(n)}${
          c.capacity ? " من " + toArabicDigits(c.capacity) : ""} طالباً${
          full ? " — مكتملة" : ""}</small></div>
    </label>`;
  }).join("");

  openModal("توزيعه على حلقة", a.name || "",
    `<input type="hidden" id="en_id" value="${esc(a.id)}">
     ${a.ivNote ? noteCard(`<strong>من المقابلة:</strong> ${esc(a.ivNote)}${
       a.ivLevel ? " · يحفظ: " + esc(a.ivLevel) : ""}`) : ""}
     ${circles.length
       ? `<div class="asst-list">${rows}</div>`
       : noteCard("لا حلقات متاحة. أنشئ حلقةً أو ارفع سعة القائمة.")}`,
    (circles.length
      ? `<button class="btn btn-primary" onclick="window.admEnrollDo()">إلحاقه</button>` : "") +
    `<button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.admEnrollDo = function () {
  const a = (cur("admissions") || []).find(x => String(x.id) === String(val("#en_id")));
  if (!a) return;

  const el = document.querySelector('input[name="enCircle"]:checked');
  if (!el) { showToast("اختر الحلقة", "warn"); return; }

  const c = (cur("circles") || []).find(x => String(x.id) === String(el.value));
  if (!c) return;

  if (circleFull(c)) {
    showToast("الحلقة مكتملة — اختر غيرها", "warn"); return;
  }

  /* ما رُصد في المقابلة يُنقل إلى ملفّه فلا يُعاد سؤاله */
  const st = {
    id: "st" + Date.now(),
    name: a.name, phone: a.phone, parent: a.phone,
    birth: a.birth || "",
    age: (a.birth)
      ? String(ageFromBirth(a.birth) ?? "—") : "—",
    circle: c.name, circleId: String(c.id),
    teacher: c.teacher || "", teacherId: c.teacherId || "",
    mosque: c.mosque || a.mosque || "", mosqueId: c.mosqueId || a.mosqueId || "",
    complexId: c.complexId || STATE.complexId || "",
    days: circleDaysOf(c.name),
    attType: "دوام كامل",
    note: [a.ivNote, a.note].filter(Boolean).join(" · "),
    prev: a.ivLevel || a.prev || "",
    status: "نشط",
    admissionId: String(a.id),
    joinedAt: Date.now(),
    termId: activeTermId(),
    points: 0, balance: 0
  };

  /* (٥١٦) الطالبُ يُحفظ أوّلاً، ثمّ يُعلَّم الطلبُ «ملتحقاً»، و«التحق» بعد قبول الخادم لكليهما.
     إن رُفض الطالبُ يُرفع ولا يُمسّ الطلب؛ وإن رُفض الطلبُ يعود في الذاكرة كما كان */
  if (!Array.isArray(DB.students)) DB.students = [];
  DB.students.push(st);
  return Promise.resolve(persistSet("students", st)).then(ok => {
    if (ok === false) {
      const i = DB.students.indexOf(st); if (i > -1) DB.students.splice(i, 1);
      mount(); return false;
    }
    const _snap = JSON.parse(JSON.stringify(a));
    a.state = "enrolled";
    a.studentId = st.id;
    a.enrolledAt = Date.now();
    return Promise.resolve(persistSet("admissions", a)).then(ok2 => {
      if (ok2 === false) {
        Object.keys(a).forEach(k => { if (!Object.prototype.hasOwnProperty.call(_snap, k)) delete a[k]; });
        Object.assign(a, _snap);
        mount(); return false;
      }
      closeModal();
      showToast("التحق " + a.name + " بحلقة " + c.name, "success");
      mount();
      return true;
    });
  });
};

window.admDelete = function (id) {
  const a = (cur("admissions") || []).find(x => String(x.id) === String(id));
  if (!a) return;

  openModal("حذف الطلب", a.name || "",
    noteCard(`سيُحذف الطلب نهائياً.` + (a.state === "enrolled"
      ? " <strong>وقد التحق بحلقة</strong> — ملفّه كطالب لا يُحذف." : "")),
    `<button class="btn btn-danger" onclick="window.admDeleteDo('${jsAttr(id)}')">حذف</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.admDeleteDo = function (id) {
  const i = (DB.admissions || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.admissions.splice(i, 1); persistDelete("admissions", id); }
  closeModal();
  showToast("حُذف الطلب", "success");
  mount();
};

/* =========================================================================
   الشاشة
   ========================================================================= */
function adminAdmissions() {
  const tabs = ADM_STATES.map(x => [x.k, x.h, admCount(x.k)]);
  const list = admList(ADM.tab);

  const since = ts => {
    const d = Math.floor((Date.now() - (ts || Date.now())) / 86400000);
    return d < 1 ? "اليوم" : "منذ " + toArabicDigits(d) + " يوم";
  };

  const rows = list.length ? list.map(a => `<tr>
    <td><strong>${esc(a.name || "—")}</strong>
      ${a.birth
        ? `<div class="muted" style="font-size:11px">${
            toArabicDigits(ageFromBirth(a.birth) ?? "—")} سنة</div>` : ""}</td>
    <td dir="ltr" class="pt-num" style="font-size:12px">${esc(a.phone || "—")}</td>
    <td class="muted">${esc(a.mosque || "أيّ مسجد")}</td>
    <td class="muted" style="font-size:12px">${esc(a.ivLevel || a.prev || "—")}</td>
    <td class="muted" style="font-size:12px">${esc(since(a.ts))}</td>
    <td class="pt-actions">
      ${a.state === "new"
        ? `<button class="btn btn-ghost btn-sm"
            onclick="window.admState('${jsAttr(a.id)}','interview')">لمقابلة</button>` : ""}
      ${a.state === "interview"
        ? `<button class="btn btn-primary btn-sm"
            onclick="window.admInterview('${jsAttr(a.id)}')">إجراء المقابلة</button>` : ""}
      ${a.state === "accepted"
        ? `<button class="btn btn-primary btn-sm"
            onclick="window.admEnroll('${jsAttr(a.id)}')">توزيعه على حلقة</button>` : ""}
      ${a.state === "rejected"
        ? `<button class="btn btn-ghost btn-sm"
            onclick="window.admState('${jsAttr(a.id)}','new')">إعادة فتحه</button>` : ""}
      <button class="row-btn" onclick="window.admForm('${jsAttr(a.id)}')"
        title="تعديل">${ic("edit", 14)}</button>
      <button class="row-btn cp-danger" onclick="window.admDelete('${jsAttr(a.id)}')"
        title="حذف">${ic("trash", 14)}</button>
    </td>
  </tr>`).join("")
    : `<tr><td colspan="6" style="text-align:center;padding:28px" class="muted">
        ${ADM.q ? "لا نتائج للبحث."
          : ADM.tab === "new" ? "لا طلبات جديدة — سجّل طلباً بالزرّ أعلاه."
          : "لا طلبات في هذه المرحلة."}</td></tr>`;

  const waiting = admCount("new") + admCount("interview") + admCount("accepted");

  return `<div class="page">
    ${pageHead("القبول والتسجيل",
      "طلبات الالتحاق: فرزها ومقابلتها وتوزيعها على الحلقات")}

    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;align-items:center">
      <button class="btn btn-primary btn-sm" onclick="window.admForm()">
        ${ic("plus", 15)} طلب التحاق جديد</button>
      ${waiting ? `<span class="adm-wait">${toArabicDigits(waiting)} في طابور الانتظار</span>` : ""}
      <!-- كان الصنف fac-search وهو غير معرَّف: الاسم الصحيح fac-searchbox،
           فظهر الحقل بلا تنسيق كمربّع عارٍ -->
      <div class="fac-searchbox" style="margin-inline-start:auto">
        ${ic("search", 17)}
        <input placeholder="ابحث بالاسم أو الجوال" value="${esc(ADM.q)}"
          oninput="window.admSearch(this.value)"></div>
    </div>

    <div class="fx-tabs">${tabs.map(t =>
      `<button class="fx-tab${ADM.tab === t[0] ? " on" : ""}"
        onclick="window.admTab('${t[0]}')"><span>${esc(t[1])}</span>
        <b>${toArabicDigits(t[2])}</b></button>`).join("")}</div>

    <div class="card">
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
        <thead><tr><th>الطالب</th><th>الجوال</th><th>المسجد</th>
          <th>المحفوظ</th><th>منذ</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div></div>
    </div>
  </div>`;
}

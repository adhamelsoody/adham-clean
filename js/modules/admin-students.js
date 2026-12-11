/* =========================================================================
   ذات القرآنية — الطلاب والمعلّمون والبرامج وخطط الطلاب في الإدارة
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================
   ADMIN — 4. STUDENTS
   ========================================================= */
/* =========================================================================
   الطلاب — بنفس مكوّن جداول المشرفين والمعلمين (personTable)
   -------------------------------------------------------------------------
   كانت الصفحة جدولاً يدوياً بشريط فلاتر معطّل: خمسة عناصر بلا أي معالج،
   ولا تحديد ولا لوحة إجراءات. وكانت تقرأ DB.students مباشرة بلا cur()،
   فيرى المعلّم أو المشرف طلاب المنشآت الأخرى.
   ========================================================================= */
/* لوحة موجزة أعلى صفحة الطلاب — بنفس مكوّنات لوحة التحكم */
function studentsOverview(list) {
  const map = attMap(todayISO());
  const n = st => list.filter(x => (map[String(x.id)] || {}).status === st).length;
  const present = n("حاضر"), late = n("متأخر"), excused = n("مستأذن"), absent = n("غائب");
  const total = list.length;
  const pct = v => total ? Math.round(v / total * 100) : 0;

  const attRows = [
    { cls: "att-present", ico: "check", label: "الحضور", num: present, pct: pct(present), head: true },
    { cls: "att-late",    ico: "eye",   label: "التأخير", num: late,    pct: pct(late) },
    { cls: "att-excused", ico: "eye",   label: "مستأذن",  num: excused, pct: pct(excused) },
    { cls: "att-absent",  ico: "x",     label: "غياب",    num: absent,  pct: pct(absent) }
  ].map(attRowHtml).join("");

  /* البطاقات الأربع المعتادة في النظام: المنشآت والمعلمون والحلقات والطلاب،
     وكلٌّ منها زر ينقل إلى صفحتها. */
  const cards = [
    { tint: "t-teal",   icon: "mosque",  num: cur("mosques").length,  label: "المساجد",  page: "mosques" },
    { tint: "t-blue",   icon: "teacher", num: cur("teachers").length, label: "المعلمين", page: "teachers" },
    { tint: "t-green",  icon: "grid",    num: cur("circles").length,  label: "الحلقات",  page: "circles" },
    { tint: "t-purple", icon: "users",   num: total,                  label: "الطلاب",   page: "students" }
  ].map(f => factCardHtml(f)).join("");

  /* مؤشر الإنجاز — (٦٤٦) للمدى المختار، لا متوسّطُ تقدّم الخطط من أوّلها (achOfRange) */
  const _ach = achOfRange(list);
  const prog = _ach.pct;
  const donut = `<div class="donut-wrap">
    ${donutSvg(prog, _ach.none ? "—" : prog + "%")}
    <div class="donut-label">مؤشر الإنجاز${_ach.per ? ` <small class="muted">— ${esc(_ach.per)}</small>` : ""}</div>
  </div>`;

  return `<div class="dash-top" style="margin-bottom:18px">
    <div class="card att-summary-wrap"><div class="att-rows">${attRows}</div></div>
    <div class="card facility-wrap"><div class="facility-grid">${cards}</div></div>
    <div class="card gauge-wrap">${donut}</div>
  </div>`;
}

function adminStudents() {
  const list = cur("students");
  /* حضورُ اليوم يُحسب مرّةً للجدول كلِّه لا مرّةً لكلّ صفّ */
  let attToday = null;

  /* تنبيه صريح بمن لم يُسنَد بعد — كان يبقى صامتاً فلا يرى صاحبه أي بيانات */
  const noFac = list.filter(x => !x.mosqueId && !x.complexId);
  const noCircle = list.filter(x => !x.circleId && (!x.circle || x.circle === "—"));
  const warn = (noFac.length || noCircle.length)
    ? noteCard(
        (noFac.length ? `<strong>${noFac.length} طالباً بلا منشأة:</strong> ${esc(noFac.slice(0, 5).map(x => x.name).join(" · "))}${noFac.length > 5 ? " …" : ""}<br>` : "") +
        (noCircle.length ? `<strong>${noCircle.length} طالباً بلا حلقة:</strong> ${esc(noCircle.slice(0, 5).map(x => x.name).join(" · "))}${noCircle.length > 5 ? " …" : ""}<br>` : "") +
        `اضغط <strong>تعديل</strong> على الطالب لإسناده — قبل ذلك لا يظهر في تحضير أي معلم ولا يرى واجباته.`)
    : "";

  return personTable({
    list, title: "الطلاب / ات", showCount: true,
    /* إحصائياتُ الرأس أُلغيت بطلب الإدارة: الصفحةُ للطلاب، والأرقامُ لها
       شاشتُها. والتنبيهُ يبقى — فهو عن هذه القائمة لا عن غيرها. */
    /* شريطُ التنبيهات أُزيل من رأس الصفحة: مكانُ التنبيهات زرُّ الجرس،
       وكان يزاحم الجدولَ في أعلى الشاشة كلَّ مرة. */
    /* (٦٨٥) إلّا سطرَ «تحديد المستوى من موضع الحفظ» للمشرف والإدارة، حين يوجد مختلفون */
    overview: (() => { try {
      if (!canPromoteLevel()) return "";
      const n = stuLevelMismatches().length;
      return n ? noteCard(`<strong>${toArabicDigits(n)} طالباً</strong> مستواه المسجَّل لا يحوي موضعَ حفظه.
        <button type="button" class="btn btn-soft btn-sm" style="margin-inline-start:8px"
          onclick="window.lvAlignOpen()">${ic("target", 14)} تحديد المستوى من موضع الحفظ</button>`) : "";
    } catch (e) { console.warn("lvAlign:", e); return ""; } })(),
    toolbar: "add", addLabel: "إضافة طالب", addAction: "modal-student",
    /* زرُّ «الإعدادات» (الخطة الافتراضية) انتقل إلى ترويسة بطاقة الطالب
       بطلبٍ صريح: «اعمل زرّ إعدادات هنا» — panelStudent ← spPlanSettings */
    searchHint: "إبحث عن طالب", actionsPanel: true, rowPanel: "panel-student", coll: "students",
    empty: "أضف أول طالب من زر الإضافة، بعد إضافة المسجد والحلقة.",
    cols: [
      colPhoto(),
      { h: "الاسم", cell: p2 => `<td class="pt-name">${esc(p2.name || "—")}
          ${p2.age ? `<div class="pt-muted" style="font-size:11.5px;font-weight:500">${esc(p2.age)} سنة</div>` : ""}</td>` },
      colState(),
      /* عمودُ المنشأة يُحذف لمن لا يرى إلا منشأةً واحدة: عمودٌ قيمتُه
         واحدةٌ في كلّ صفّ لا يفيد، ويأخذ عرضاً في شاشةٍ ضيّقة. */
      ...(facLockedMosqueId() ? [] : [{ h: "المنشأة", cell: p2 => {
          const cxName = p2.complexId ? complexName(p2.complexId) : "";
          const mq = stuLinkName(p2).mosque;
          return `<td>${mq ? esc(mq) : `<span class="pt-muted">بلا مسجد</span>`}
            ${cxName ? `<div class="pt-muted" style="font-size:11.5px">${esc(cxName)}</div>` : ""}</td>`;
        } }]),
      colIdNo(),
      { h: "الحلقة", cell: p2 => { const c = stuLinkName(p2).circle;
          return `<td class="${c ? "" : "pt-muted"}">${esc(c || "بلا حلقة")}</td>`; } },
      { h: "المعلم", cell: p2 => { const t = stuLinkName(p2).teacher;
          return `<td class="${t ? "" : "pt-muted"}">${esc(t || "بلا معلم")}</td>`; } },
      { h: "نوع الدوام", cell: p2 => `<td>${p2.attType === "دوام جزئي"
          ? `<span class="chip t-amber">دوام جزئي</span>` : `<span class="chip t-teal">دوام كامل</span>`}
          ${p2.days ? `<div class="pt-muted" style="font-size:11px;margin-top:3px">${esc(p2.days)}</div>` : ""}</td>` },
      { h: "البرنامج والمستوى", cell: p2 => `<td>${esc(p2.program || "—")}
          <div class="pt-muted" style="font-size:11.5px">${esc(p2.level || "—")}</div></td>` },
      { h: "تقدم الخطة", cell: p2 => `<td style="min-width:120px">${progressRow(stuPctOf(p2))}</td>` },
      { h: "حضور اليوم", cell: p2 => {
          /* من سجلات الحضور الفعلية — العمود السابق كان يعرض حقلاً مخزَّناً
             لا يحدّثه شيء، فيبقى صفراً مهما سُجّل الحضور. */
          const r = (attToday || (attToday = attMap(todayISO())))[String(p2.id)];
          return r ? `<td><span class="chip ${ATT_TINT[r.status] || ""}">${esc(r.status)}</span></td>`
                   : `<td class="pt-muted">لم يُسجَّل</td>`;
        } },
      { h: "الجنس", cell: p2 => `<td>${esc(p2.gender || "—")}</td>` },
      { h: "رقم ولي الأمر", cell: p2 => {
          const p = String(p2.parentPhone || p2.parent || "—");
          return p === "—" ? `<td class="pt-muted">—</td>`
            : `<td dir="ltr" class="pt-num"><a href="tel:${esc(p)}" style="color:inherit">${esc(p)}</a></td>`;
        } },
      /* ثلاثةٌ لا خمسة: كان فيها زرُّ «سجلّ الطالب» مكرّراً مرّتين، وزرُّ
         «الملف» صار النقرُ على الصفّ يفتحه. فبقيت الأفعالُ الثلاثة:
         إيقافٌ وتفعيلٌ في زرٍّ واحدٍ يتبدّل بحالة الطالب، وتعديلٌ، وحذف. */
      { h: "الإجراءات", cell: (p2, active) => `<td class="pt-actions">
          <button class="row-btn ${active ? "rb-stop" : "rb-play"}"
            data-action="toggle-student" data-id="${p2.id}"
            title="${active ? "إيقاف مؤقت" : "تفعيل"}">${ic(active ? "pause" : "play", 14)}</button>
          <button class="row-btn rb-edit" data-action="edit-student" data-id="${p2.id}" title="تعديل">${ic("edit", 14)}</button>
          <button class="row-btn rb-del" data-action="delete-student" data-id="${p2.id}" title="حذف">${ic("trash", 14)}</button></td>` }
    ]
  });
}

/* =========================================================
   ADMIN — 5. TEACHERS
   ========================================================= */


/* =========================================================
   ADMIN — 6. PROGRAMS
   ========================================================= */
function adminPrograms() {
  if (!cur("programs").length) {
    return `<div class="page">
      ${pageHead("البرامج والمستويات القرآنية", "بناء برامج مرنة بمستويات واتجاهات وقواعد انتقال", addBtn("إضافة برنامج جديد", "modal-program"))}
      <div class="card">${emptyState("لا توجد برامج بعد", "ابدأ ببناء أول برنامج قرآني مرن.")}</div>
    </div>`;
  }
  const cards = cur("programs").map(p => `<div class="card">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">
      <div style="display:flex;gap:11px;align-items:center">
        <div class="kpi-ico t-gold" style="margin:0">${ic("layers", 21)}</div>
        <div><strong style="font-size:15px">${esc(p.name)}</strong><div class="muted" style="font-size:12px">${p.levels} مستوى — ${p.assigned} طالب</div></div>
      </div>
      ${statusBadge(p.status)}
    </div>
    <div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:6px">
      ${badge("اتجاه: " + p.direction, "b-teal")}
      ${badge(p.type, p.type === "مفتوحة" ? "b-blue" : "b-gray")}
      ${badge("انتقال: " + p.transition, p.transition === "تلقائي" ? "b-green" : "b-amber")}
    </div>
    <div class="muted" data-action="panel-program" data-id="${p.id}" style="font-size:12px;margin-top:8px;display:flex;align-items:center;gap:5px;cursor:pointer">${ic("eye", 14)} اضغط لعرض المستويات</div>
    <div class="row-actions" style="margin-top:12px">
      <button class="btn btn-ghost btn-sm" data-action="edit-program" data-id="${p.id}">${ic("edit", 15)} تعديل</button>
      <button class="btn btn-danger btn-sm" data-action="delete-program" data-id="${p.id}">${ic("x", 15)} حذف</button>
    </div>
  </div>`).join("");

  return `<div class="page">
    ${pageHead("البرامج والمستويات القرآنية", "بناء برامج مرنة بمستويات واتجاهات وقواعد انتقال", addBtn("إضافة برنامج جديد", "modal-program"))}
    ${noteCard("هذا النظام يدعم بناء <strong>برامج مرنة</strong> بمستويات متعددة، واتجاهات مختلفة (تصاعدي / تنازلي)، وانتقال تلقائي أو مشروط حسب سياسة الإدارة.")}
    <div style="height:16px"></div>
    <div class="grid g-3 stagger">${cards}</div>
  </div>`;
}

/* =========================================================
   ADMIN — 7. STUDENT PLANS
   ========================================================= */
function selField(label, opts, req) {
  return `<div class="field"><label>${esc(label)}${req ? ' <span class="req">*</span>' : ""}</label><select>${opts.map(o => `<option>${esc(o)}</option>`).join("")}</select></div>`;
}


const DOW = ["السبت", "الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
const DUTY_META = {
  "حفظ جديد": { cls: "d-memorize", color: "var(--danger)", short: "حفظ" },
  "مراجعة":   { cls: "d-review",   color: "var(--brand-main)", short: "مراجعة" },
  "تثبيت":    { cls: "d-fix",      color: "var(--gold)", short: "تثبيت" },
  "تلاوة":    { cls: "d-recite",   color: "var(--info)", short: "تلاوة" },
  "تعويض":    { cls: "d-comp",     color: "var(--purple)", short: "تعويض" }
};
const HEALTH = {
  healthy: { label: "صحية", cls: "b-green", tint: "t-green", ic: "checkCircle" },
  review:  { label: "تحتاج مراجعة", cls: "b-amber", tint: "t-amber", ic: "alert" },
  blocked: { label: "محظورة", cls: "b-red", tint: "t-red", ic: "lock" },
  frozen:  { label: "مجمدة", cls: "b-gray", tint: "t-purple", ic: "freeze" }
};

let PLAN_EXTRA = {};
const SAMPLE_PLAN_EXTRA = {};

function planAttType(p) {
  const s = DB.students.find(x => x.name === p.student);
  return s ? s.attType : "دوام كامل";
}

/* معرّفُ الخطة كما في data-id: رقمٌ لما أنشأته النماذج، ونصٌّ («pl…») لما
   أُسنِد بالقالب — وكان يُقرأ بـ +t.dataset.id فيصير NaN فتقول الإجراءاتُ
   «الخطة غير موجودة» (٤٣٢). يُرجع سجلَّ الخطة أو null. */
function planOfDs(raw) {
  const k = String(raw == null ? "" : raw);
  return (DB.plans || []).find(x => x && String(x.id) === k) || null;
}
function getPlan(id) {
  const p = DB.plans.find(x => x.id == id);
  if (!p) return null;
  let ext = PLAN_EXTRA[id];
  if (!ext) ext = defaultExtra(p);
  return Object.assign({}, p, { ext });
}
function defaultExtra(p) {
  const partial = planAttType(p) === "دوام جزئي";
  const days = partial ? ["الأحد", "الثلاثاء"] : ["السبت", "الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس"];
  const sched = {};
  DOW.forEach(d => { sched[d] = days.includes(d) ? ["حفظ جديد", "مراجعة", "تثبيت"] : []; });
  const map = { "نشطة": "healthy", "تحتاج مراجعة": "review", "متوقفة": "frozen" };
  const health = p.delays > 0 ? "blocked" : (map[p.status] || "healthy");
  return {
    health,
    healthReason: "خطة جديدة تم إنشاؤها للتو من باني الخطط.",
    healthAction: "تابع أول جلسة تسميع لتقييم سير الخطة.",
    sched,
    rules: { tilawah: true, fixation: true, lowEval: true, absence: true, partial: true, openBlocks: true },
    transition: { mode: "supervisor", test: false, noDelays: true, minScore: 7 },
    history: [{ by: USER_NAME[STATE.iface] || "مدير النظام", role: "مدير النظام", dt: "الآن", field: "إنشاء الخطة", before: "—", after: "خطة نشطة", reason: "إنشاء عبر باني الخطط" }],
    requests: [],
    today: [
      { type: "حفظ جديد", range: p.current, why: "اليوم من أيام الحفظ المجدولة.", status: "لم يبدأ" },
      { type: "مراجعة", range: "المقطع السابق", why: "مراجعة دورية مجدولة.", status: "لم يبدأ" }
    ],
    tomorrow: [{ type: "حفظ جديد", range: "المقطع التالي", why: "تقدم متوقع بعد اجتياز تسميع اليوم." }]
  };
}

function adminPlans() {
  if (STATE.planId != null) return planDetailPage(STATE.planId);
  const tabs = [
    { id: "active", label: "الخطط النشطة" },
    { id: "new", label: "باني الخطة" },
    { id: "comp", label: "المتأخرات والتعويض" },
    { id: "review", label: "مراجعة الخطط" }
  ];
  const cur = STATE.tab.plans || "active";
  const tabBar = `<div class="tabs">${tabs.map(t => `<button class="tab ${t.id === cur ? "active" : ""}" data-action="tab" data-group="plans" data-tab="${t.id}">${esc(t.label)}</button>`).join("")}</div>`;
  return `<div class="page">
    ${pageHead("خطط الطلاب القرآنية", "قلب النظام: خطط مرنة بمسارات وقواعد ومراحل قابلة للتخصيص بالكامل")}
    ${(cur === "active" && (DB.plans || []).length)
      ? `<div style="margin-bottom:14px"><button class="btn btn-primary btn-sm"
          onclick="window.bulkAssign()">${ic("users", 15)} إسناد خطة لعدّة طلاب</button></div>`
      : ""}
    ${tabBar}
    <div id="plansPanel">${plansTab(cur)}</div>
  </div>`;
}
function plansTab(id) {
  if (id === "new") return planBuilder();
  if (id === "comp") return planCompTab();
  if (id === "review") return planReviewTab();
  return planActiveTab();
}
function rerenderPlansPanel() {
  const panel = document.querySelector("#plansPanel");
  if (panel) { panel.innerHTML = plansTab(STATE.tab.plans || "active"); runAnimations(panel); }
}

function planActiveTab() {
  if (!DB.plans.length) {
    return `<div class="tab-panel"><div class="card">${emptyState("لا توجد خطط بعد", "أنشئ أول خطة من تبويب «باني الخطة». يلزم وجود طالب واحد وبرنامج واحد على الأقل.")}</div></div>`;
  }
  const rows = DB.plans.filter(p => p && p.superseded !== true).map(p => {
    const pl = getPlan(p.id);
    const h = HEALTH[pl.ext.health];
    return `<tr>
    <td><div class="td-name"><div class="mini-avatar">${initials(p.student)}</div><div><div class="td-strong">${esc(p.student)}</div><div class="muted" style="font-size:11.5px">${esc(p.circle)}</div></div></div></td>
    <td style="font-size:12.5px">${esc(p.program)}<div class="muted" style="font-size:11.5px">${esc(p.level)}</div></td>
    <td style="font-size:12px">${esc(p.start)} ← <strong>${esc(p.current)}</strong> ← ${esc(p.end)}</td>
    <td style="min-width:115px">${progressRow(planPctOf(p))}</td>
    <td class="center">${p.delays > 0 ? badge(p.delays, "b-red") : badge("0", "b-gray")}</td>
    <td>${badge(h.label, h.cls)}</td>
    <td><div class="row-actions">
      <button class="btn btn-soft btn-sm" data-action="plan-open" data-id="${p.id}">${ic("eye", 15)} عرض الخطة</button>
    </div></td>
  </tr>`;
  }).join("");
  return `<div class="tab-panel">
    <div class="table-wrap"><div class="table-scroll"><table class="data">
      <thead><tr><th>الطالب</th><th>البرنامج والمستوى</th><th>مسار الخطة</th><th>التقدم</th><th>متأخرات</th><th>صحة الخطة</th><th></th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div></div>
  </div>`;
}

function planDetailPage(id) {
  const pl = getPlan(id);
  if (!pl) { STATE.planId = null; return adminPlans(); }
  const h = HEALTH[pl.ext.health];
  const frozen = planIsFrozen(pl);
  const blocked = pl.ext.health === "blocked";
  /* (N1 · Q8) نسبةُ الخطة من مصدرها الواحد planPctOf كالقائمة — كانت تقرأ حقلَ progress المخزَّن
     الذي لا يُحدَّث من العمل، فتعرض التفاصيلُ ٠٪ والقائمةُ نسبتَها الفعليّة */
  const _pp = planPctOf(pl);

  return `<div class="page">
    <div style="margin-bottom:16px"><button class="btn btn-ghost btn-sm" data-action="plan-back">${ic("arrowLeft", 15)} رجوع لقائمة الخطط</button></div>

    <div class="plan-hero">
      <div class="plan-hero-main">
        <div style="display:flex;gap:13px;align-items:center">
          <div class="avatar" style="width:52px;height:52px;font-size:18px">${initials(pl.student)}</div>
          <div>
            <h2 style="font-size:21px;font-weight:800">${esc(pl.student)}</h2>
            <div class="muted" style="font-size:13px">${esc(pl.circle)} · ${esc(pl.program)} — ${esc(pl.level)}</div>
          </div>
        </div>
        <div class="plan-path">
          <div class="pp-node"><small>البداية</small><strong>${esc(pl.start)}</strong></div>
          <div class="pp-line">${ic("arrowLeft", 16)}</div>
          <div class="pp-node cur"><small>الموضع الحالي</small><strong>${esc(pl.current)}</strong></div>
          <div class="pp-line">${ic("arrowLeft", 16)}</div>
          <div class="pp-node"><small>النهاية</small><strong>${esc(pl.end)}</strong></div>
        </div>
        <div style="margin-top:14px;max-width:420px">
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px"><span class="muted">نسبة الإنجاز</span><strong style="color:var(--brand-dark)">${_pp}%</strong></div>
          ${progressRow(_pp, "gold")}
        </div>
      </div>
      <div class="plan-health ${h.tint}">
        <div class="ph-badge">${ic(h.ic, 18)} ${h.label}</div>
        <div class="ph-row"><span>المقدار اليومي</span><strong>${esc(pl.amount)} (${esc(pl.unit)})</strong></div>
        <div class="ph-row"><span>المتأخرات</span><strong>${pl.delays > 0 ? pl.delays + " مفتوحة" : "لا يوجد"}</strong></div>
        <div class="ph-reason"><strong>السبب:</strong> ${esc(pl.ext.healthReason)}</div>
        <div class="ph-reason action"><strong>الإجراء الموصى به:</strong> ${esc(pl.ext.healthAction)}</div>
      </div>
    </div>

    <div class="plan-actions">
      <button class="btn btn-primary btn-sm" data-action="modal-edit-path" data-id="${id}">${ic("edit", 15)} تعديل المسار</button>
      <button class="btn ${frozen ? "btn-soft" : "btn-ghost"} btn-sm" data-action="modal-freeze" data-id="${id}">${ic("freeze", 15)} ${frozen ? "إعادة التفعيل" : "تجميد الخطة"}</button>
      <button class="btn btn-ghost btn-sm" data-action="modal-add-comp" data-id="${id}">${ic("plus", 15)} إضافة تعويض</button>
      <button class="btn btn-gold btn-sm" data-action="modal-promote" data-id="${id}">${ic("trophy", 15)} اعتماد ترقية</button>
      <button class="btn btn-ghost btn-sm" data-action="modal-daily-duties" data-id="${id}">${ic("book", 15)} معاينة واجبات اليوم</button>
    </div>

    ${blocked ? `<div class="block-banner">${ic("lock", 18)} <div><strong>الخطة محظورة من التقدم.</strong> يوجد تعويض مفتوح يمنع توليد واجبات جديدة حتى إغلاقه أو تأجيله.</div></div>` : ""}

    <div class="grid g-2" style="align-items:start;margin-bottom:6px">
      <div class="section"><div class="section-head"><h3>قواعد الخطة</h3></div>${planRulesCard(pl)}</div>
      <div class="section"><div class="section-head"><h3>قواعد الانتقال للمستوى</h3></div>${transitionCard(pl)}</div>
      <div class="section"><div class="section-head"><h3>تكرار السورة والمستوى</h3></div>${planRepeatCard(pl)}</div>
    </div>

    <div class="section"><div class="section-head"><h3>معاينة الجدول الأسبوعي</h3>
      <span class="muted" style="font-size:12px">${planAttType(pl) === "دوام جزئي" ? "طالب دوام جزئي — الأيام غير المجدولة محايدة" : "دوام كامل"}</span></div>
      ${planTimeline(pl)}
    </div>

    <div class="section"><div class="section-head"><h3>الواجبات المولّدة من الخطة</h3></div>
      ${dailyDutiesContent(pl)}
    </div>

    <div class="section"><div class="section-head"><h3>طلبات تعديل الخطة</h3>
      <span class="badge ${pl.ext.requests.filter(r => r.status === "pending").length ? "b-amber" : "b-gray"} no-dot">${pl.ext.requests.filter(r => r.status === "pending").length} قيد الانتظار</span></div>
      ${planRequests(pl)}
    </div>

    <div class="section"><div class="section-head"><h3>سجل تغييرات الخطة</h3></div>
      ${planHistory(pl)}
    </div>
  </div>`;
}

/* =========================================================================
   قواعد الخطة — من قاعدة البيانات لا من الذاكرة
   -------------------------------------------------------------------------
   كانت تُقرأ من PLAN_EXTRA: كائنٍ في الذاكرة بقيمٍ ثابتة مكتوبة في الكود.
   تُعرض «مفعّلة» أبداً ولا سبيل لتعطيلها، وتضيع مع كل إعادة تحميل.
   ========================================================================= */
/* =========================================================================
   التجميد: مصدر واحد
   -------------------------------------------------------------------------
   نظامان تجمَّدت بهما الخطة: القديم ext.health="frozen" في الذاكرة يكتبه
   زر «تجميد» في بطاقة الصحة، والجديد p.frozen في قاعدة البيانات يقرؤه
   محرّك الواجبات. فيُجمَّد بأحدهما ويظلّ المحرّك يولّد الواجبات.

   الحقل المحفوظ هو الحكم — والذاكرة تتبعه. */
/* =========================================================================
   إسناد خطة واحدة لعدّة طلاب
   -------------------------------------------------------------------------
   كانت الخطة واحداً لواحد: studentId مفرد، فمن أراد خطةً لعشرين طالباً
   أنشأها عشرين مرة، وأيّ تعديل عليها يُعاد عشرين مرة.

   الحلّ: الخطة تصير قالباً يُنسخ. لكلّ طالبٍ نسخته — لأن موضعه يتقدّم
   وحده وتقييمه يخصّه — وتبقى مربوطةً بالقالب عبر templateId، فتعديل
   القالب يسري على من لم يبدأ بعد، ومن بدأ يبقى على موضعه.

   نسخةٌ لكلٍّ لا سجلٌّ مشترك: المشترك يعني أن تقدّم طالبٍ يزحزح البقية.
   ========================================================================= */

const BULK = { plan: "", picked: {}, filterCircle: "", q: "" };

window.bulkPick = function (id, on) { BULK.picked[String(id)] = !!on; };
window.bulkSet = function (k, v) { BULK[k] = String(v || ""); bulkRender(); };

window.bulkAll = function (on) {
  bulkCandidates().forEach(s => { BULK.picked[String(s.id)] = !!on; });
  bulkRender();
};

/* من يصلح للإسناد: النشطون بلا خطة، أو بخطةٍ من قالبٍ آخر */
function bulkCandidates() {
  let list = (cur("students") || []).filter(s => s && s.status !== "متوقف");

  if (BULK.filterCircle) {
    list = list.filter(s => String(s.circleId) === String(BULK.filterCircle) ||
                            String(s.circle) === String(BULK.filterCircle));
  }
  if (BULK.q) list = list.filter(s => String(s.name || "").indexOf(BULK.q) > -1);

  return list;
}

function bulkPlanOf(st) {
  return (cur("plans") || []).find(p =>
    String(p.studentId) === String(st.id) ||
    (p.student && nameKey(p.student) === nameKey(st.name))) || null;
}

/* الفتح من زر في صفحة الخطط */
window.bulkAssign = function (planId) {
  const plans = (cur("plans") || []).filter(p => p);
  if (!plans.length) { showToast("أنشئ خطةً أولاً لتُسند لغيره", "warn"); return; }

  BULK.plan = String(planId || (plans[0] && plans[0].id) || "");
  BULK.picked = {};
  bulkRender();
};

function bulkRender() {
  const plans = (cur("plans") || []).filter(p => p);
  const src = plans.find(p => String(p.id) === String(BULK.plan));
  const cands = bulkCandidates();
  const circles = cur("circles") || [];

  const n = cands.filter(s => BULK.picked[String(s.id)]).length;

  const rows = cands.map(s => {
    const has = bulkPlanOf(s);
    const same = has && src && String(has.templateId || has.id) === String(src.templateId || src.id);
    return `<tr>
      <td class="pt-check"><label class="switch">
        <input type="checkbox"${BULK.picked[String(s.id)] ? " checked" : ""}
          onchange="window.bulkPick('${jsAttr(s.id)}',this.checked)">
        <span class="slider"></span></label></td>
      <td><strong>${esc(s.name || "—")}</strong></td>
      <td class="muted">${esc(s.circle || "—")}</td>
      <td>${same ? '<span class="pt-badge on">عليها بالفعل</span>'
        : has ? `<span class="pt-badge off">له خطة: ${esc(has.program || has.level || "—")}</span>`
        : (s.attOnly ? '<span class="chip t-blue">تحضير فقط</span>'
                     : '<span class="muted">بلا خطة</span>')}</td>
    </tr>`;
  }).join("");

  openModal("إسناد خطة لعدّة طلاب",
    "نسخةٌ لكلّ طالب — يتقدّم كلٌّ بموضعه",
    `<div class="form-grid">
       <div class="field full"><label>الخطة المصدر</label>
         <select onchange="window.bulkSet('plan',this.value)">
           ${plans.map(p => `<option value="${esc(p.id)}"${
             String(BULK.plan) === String(p.id) ? " selected" : ""}>${
             esc(p.student || "—")} — ${esc(p.program || "")}${
             p.level ? " · " + esc(p.level) : ""}</option>`).join("")}
         </select></div>

       <div class="field"><label>تصفية بالحلقة</label>
         <select onchange="window.bulkSet('filterCircle',this.value)">
           <option value="">كل الحلقات</option>
           ${circles.map(c => `<option value="${esc(c.id)}"${
             BULK.filterCircle === String(c.id) ? " selected" : ""}>${esc(c.name)}</option>`).join("")}
         </select></div>

       <div class="field"><label>بحث</label>
         <input value="${esc(BULK.q)}" placeholder="اسم الطالب"
           oninput="window.bulkSet('q',this.value)"></div>
     </div>

     ${src ? noteCard(`تُنسخ إعدادات خطة <strong>${esc(src.student || "")}</strong>:
       البرنامج والمستوى والمقدار والوحدة وموضع البداية.
       <br>من له خطة سابقة تُستبدل — وتقدّمه المرصود لا يُحذف.`) : ""}

     <div style="display:flex;gap:8px;margin:10px 0">
       <button class="btn btn-ghost btn-sm" onclick="window.bulkAll(true)">تحديد الكل</button>
       <button class="btn btn-ghost btn-sm" onclick="window.bulkAll(false)">إلغاء الكل</button>
       <span class="muted" style="margin-inline-start:auto;font-size:12.5px;align-self:center">
         ${toArabicDigits(n)} محدَّد من ${toArabicDigits(cands.length)}</span>
     </div>

     <div class="pt-wrap" style="max-height:320px;overflow:auto">
       <table class="ptable"><thead><tr><th></th><th>الطالب</th>
         <th>الحلقة</th><th>الحالة</th></tr></thead>
         <tbody>${rows || '<tr><td colspan="5" class="muted" style="text-align:center;padding:20px">لا طلاب</td></tr>'}</tbody>
       </table></div>`,

    `<button class="btn btn-primary" onclick="window.bulkAssignDo()">
       إسناد لـ${toArabicDigits(n)} طالباً</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}

window.bulkAssignDo = function () {
  const src = (cur("plans") || []).find(p => String(p.id) === String(BULK.plan));
  if (!src) { showToast("اختر الخطة المصدر", "warn"); return; }

  const ids = Object.keys(BULK.picked).filter(k => BULK.picked[k]);
  if (!ids.length) { showToast("لم تحدّد طلاباً", "warn"); return; }

  /* القالب: الخطة المصدر نفسها إن لم تكن نسخةً من قالبٍ آخر */
  const tid = String(src.templateId || src.id);
  if (!src.templateId) { src.templateId = tid; persistSet("plans", src); }

  let made = 0, replaced = 0, refused = 0;
  /* (٥٩٩) خطةُ كلّ طالبٍ تُحفظ وتنتظر الخادم: المرفوضةُ تعود كما كانت (أو تخرج الجديدة)،
     ولا تُنسخ لها القواعد ولا يُمسّ سجلُّ الطالب ولا بطاقتُه، ولا تُعدّ في «أُسندت» */
  const jobs = [];

  ids.forEach((sid, i) => {
    const st = (cur("students") || []).find(x => String(x.id) === String(sid));
    if (!st) return;

    const old = bulkPlanOf(st);
    /* عليها بالفعل: لا يُنسخ فوق نفسه فيضيع تقدّمه */
    if (old && String(old.templateId || old.id) === tid) return;

    const rec = {
      id: old ? old.id : ("pl" + Date.now() + "-" + i),
      templateId: tid,
      complexId: st.complexId || "",
      studentId: String(st.id), student: st.name || "",
      circle: st.circle || "", circleId: st.circleId || "",

      /* المنسوخ من القالب */
      program: src.program || "", programId: src.programId || "",
      level: src.level || "", levelId: src.levelId || "",
      amount: src.amount, unit: src.unit,
      direction: src.direction || "forward",
      weeks: src.weeks || 0,
      fixLessons: src.fixLessons,
      hifzFromS: src.hifzFromS, hifzFromA: src.hifzFromA,
      start: src.start, current: src.start, end: src.end,

      /* لكلٍّ تقدّمه: لا يُنسخ من المصدر */
      progress: 0, delays: 0, status: "نشطة",
      frozen: false,
      ts: Date.now(),
      termId: activeTermId()
    };

    if (old) {
      /* الاستبدال يحفظ ما أُنجز: التقدّم المرصود في assignments لا يُمسّ */
      rec.progress = old.progress || 0;
      rec.delays = old.delays || 0;
    }

    if (!Array.isArray(DB.plans)) DB.plans = [];
    const k = DB.plans.findIndex(x => String(x.id) === String(rec.id));
    const _prev = k > -1 ? DB.plans[k] : null;
    if (k > -1) DB.plans[k] = rec; else DB.plans.unshift(rec);
    jobs.push(Promise.resolve(persistSet("plans", rec)).then(ok => {
      if (ok === false) {
        const q = DB.plans.indexOf(rec);
        if (q > -1) { if (_prev) DB.plans[q] = _prev; else DB.plans.splice(q, 1); }
        refused++;
        return;
      }
      if (old) replaced++; else made++;

      /* قواعد القالب تُنسخ كما هي */
      try {
        const srcRules = (cur("planRules") || []).find(r => String(r.planId) === String(src.id));
        if (srcRules) {
          const pr = { id: "pr_" + rec.id, planId: String(rec.id),
                       rules: Object.assign({}, srcRules.rules || {}), ts: Date.now() };
          if (!Array.isArray(DB.planRules)) DB.planRules = [];
          const q = DB.planRules.findIndex(x => String(x.planId) === String(rec.id));
          if (q > -1) DB.planRules[q] = pr; else DB.planRules.push(pr);
          persistSet("planRules", pr);
        }
      } catch (e) { softFail("bulkAssignDo", e); }

      /* الخطةُ المُسنَدة منهجُه: موضعُها هو القولُ الأحدث، وبطاقتُه تتبعها —
         فلا تُرجعه سورتُه القديمةُ في البطاقة عند حفظها التالي */
      stuCurriculumWins(rec, null);
      persistSet("plans", rec);
      stuCardFollowPlan(st, rec);

      /* سجل الطالب يتبع خطته */
      if (rec.levelId) {
        st.levelId = rec.levelId; st.level = rec.level;
        st.program = rec.program;
        persistSet("students", st);
      }
    }));
  });

  return Promise.all(jobs).then(() => {
    if (refused) { mount(); return false; }
    closeModal();
    showToast("أُسندت الخطة: " + toArabicDigits(made) + " جديد" +
              (replaced ? " · " + toArabicDigits(replaced) + " مُستبدَل" : ""), "success");
    mount();
    return true;
  });
};

/* =========================================================================
   تعديل القالب يسري على نسخه
   ------------------------------------------------------------------------- */
function planSiblings(pl) {
  if (!pl) return [];
  const tid = String(pl.templateId || pl.id);
  return (cur("plans") || []).filter(p =>
    p && String(p.templateId || "") === tid && String(p.id) !== String(pl.id));
}

window.planSyncTemplate = function (planId) {
  const src = (cur("plans") || []).find(p => String(p.id) === String(planId));
  if (!src) return;

  const sibs = planSiblings(src);
  if (!sibs.length) { showToast("لا نسخ أخرى من هذه الخطة", "info"); return; }

  openModal("تعميم التعديل", src.student || "",
    noteCard(`تُنسخ إعدادات هذه الخطة إلى <strong>${toArabicDigits(sibs.length)}</strong>
      خطةً أخرى من القالب نفسه: البرنامج والمستوى والمقدار والوحدة والاتجاه.
      <br><strong>لا يُنسخ</strong> موضع كلّ طالب ولا تقدّمه — يبقى كلٌّ حيث وقف.`),
    `<button class="btn btn-primary" onclick="window.planSyncDo('${jsAttr(planId)}')">
       تعميم على ${toArabicDigits(sibs.length)}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.planSyncDo = function (planId) {
  const src = (cur("plans") || []).find(p => String(p.id) === String(planId));
  if (!src) return;

  const keys = ["program", "programId", "level", "levelId", "amount", "unit",
                "direction", "weeks", "fixLessons"];
  /* (٥٦٠) «عُمّم» بعد قبول الخادم — وما رُفض من الخطط يعود كما كان */
  const items = planSiblings(src).map(p => {
    const snap = JSON.parse(JSON.stringify(p));
    keys.forEach(k => { if (src[k] !== undefined) p[k] = src[k]; });
    return [p, () => recRestore(p, snap)];
  });

  return saveManyOrUndo("plans", items).then(res => {
    if (res.bad) { mount(); return false; }
    closeModal();
    showToast("عُمّم التعديل على " + toArabicDigits(res.ok) + " خطة", "success");
    mount();
    return true;
  });
};

/* =========================================================================
   مكتبة الخطط والمناهج
   -------------------------------------------------------------------------
   المواصفات: «الخطط قوالبٌ ثابتة في النظام، يجب أن تكون مستقلّةً عن
   الدورات. يُنشأ مكتبةٌ عامة تسمى مكتبة الخطط والمناهج، وفي الدورة الجديدة
   كلّ ما على الإدارة فعله الدخول على الطالب واختيار قالب الخطة المناسب من
   المكتبة مباشرة».

   والوظيفة كاملةٌ في النظام — templateId و bulkAssign و planSiblings —
   لكنها موزّعة بلا شاشةٍ تجمعها، فتُبحث القوالب في قائمة الخطط بين مئات
   خطط الطلاب. المكتبة تجمعها في موضعٍ واحد يُقصد.
   ========================================================================= */
function planTemplates() {
  const plans = cur("plans") || [];
  const seen = {};

  plans.forEach(p => {
    if (!p) return;
    const tid = String(p.templateId || "");
    if (!tid) return;
    if (!seen[tid]) {
      /* الأصل: الخطة التي معرّفها هو معرّف القالب، وإلا أقدم نسخة */
      const src = plans.find(x => String(x.id) === tid) || p;
      seen[tid] = { id: tid, src, uses: 0, students: [] };
    }
    seen[tid].uses++;
    if (p.student) seen[tid].students.push(p.student);
  });

  return Object.keys(seen).map(k => seen[k])
    .sort((a, b) => b.uses - a.uses);
}

/* خططٌ مفردة لم تُجعل قوالب بعد — يُعرض للإدارة أن تجعلها */
function soloPlans() {
  return (cur("plans") || []).filter(p => p && !p.templateId);
}

window.tplMake = function (planId) {
  const p = (cur("plans") || []).find(x => String(x.id) === String(planId));
  if (!p) return;

  openModal("جعلها قالباً", p.student || "",
    noteCard(`ستصير خطة <strong>${esc(p.student || "")}</strong> قالباً في المكتبة،
      فتُسند لغيره بضغطة دون إعادة كتابة تفاصيلها.
      <br>خطة الطالب نفسه لا تتغيّر.`),
    `<button class="btn btn-primary" onclick="window.tplMakeDo('${jsAttr(planId)}')">جعلها قالباً</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.tplMakeDo = function (planId) {
  const p = (cur("plans") || []).find(x => String(x.id) === String(planId));
  if (!p) return;
  /* (٥٠٦) «صارت قالباً» بعد قبول الخادم — وإن رُفض تعود الخطةُ كما كانت */
  const _ht = Object.prototype.hasOwnProperty.call(p, "templateId"), _pt = p.templateId;
  const _hn = Object.prototype.hasOwnProperty.call(p, "templateName"), _pn = p.templateName;
  p.templateId = String(p.id);
  p.templateName = p.program || p.level || p.student || "قالب";
  return Promise.resolve(persistSet("plans", p)).then(ok => {
    if (ok === false) {
      if (_ht) p.templateId = _pt; else delete p.templateId;
      if (_hn) p.templateName = _pn; else delete p.templateName;
      mount(); return false;
    }
    closeModal();
    showToast("صارت قالباً — أسندها من المكتبة", "success");
    mount();
    return true;
  });
};

window.tplRename = function (tid) {
  const t = planTemplates().find(x => x.id === tid);
  if (!t) return;

  openModal("تسمية القالب", "",
    `<input type="hidden" id="tp_id" value="${esc(tid)}">
     <div class="form-grid"><div class="field full"><label>اسم القالب</label>
       <input id="tp_name" value="${esc(t.src.templateName || t.src.program || "")}"
         placeholder="مثال: خطة حفظ جزء عمّ"></div></div>
     ${noteCard("الاسم يظهر في المكتبة وعند الإسناد — يُختار به القالب.")}`,
    `<button class="btn btn-primary" onclick="window.tplRenameDo()">حفظ</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.tplRenameDo = function () {
  const tid = val("#tp_id");
  const name = (val("#tp_name") || "").trim();
  if (!name) { showToast("الاسم مطلوب", "warn"); return; }

  /* الاسم يُكتب في كلّ نسخ القالب: البحث عنه يجري بها جميعاً */
  /* (٥٠٧) «سُمّي» بعد قبول الخادم لكلّ خططه — وما رُفض منها يعود لاسمه السابق */
  const jobs = [];
  (DB.plans || []).forEach(p => {
    if (String(p.templateId || "") !== String(tid)) return;
    const prev = p.templateName;
    p.templateName = name;
    jobs.push(Promise.resolve(persistSet("plans", p)).then(ok => {
      if (ok === false) { p.templateName = prev; return false; }
      return true;
    }));
  });

  return Promise.all(jobs).then(r => {
    if (r.some(x => x === false)) { mount(); return false; }
    closeModal();
    showToast("سُمّي القالب", "success");
    mount();
    return true;
  });
};

/* شاشة المكتبة */
function planLibrary() {
  const tpls = planTemplates();
  const solo = soloPlans();

  const card = t => {
    const p = t.src;
    return `<div class="tpl-card">
      <div class="tpl-head">
        <div>
          <strong>${esc(p.templateName || p.program || "قالب")}</strong>
          <div class="muted" style="font-size:11.5px">${
            [p.program, p.level].filter(Boolean).map(esc).join(" — ") || "—"}</div>
        </div>
        <span class="tpl-uses">${toArabicDigits(t.uses)} طالباً</span>
      </div>

      <div class="tpl-meta">
        ${p.amount ? `<span>${toArabicDigits(p.amount)} ${esc(p.unit || "وجه")} يومياً</span>` : ""}
        ${p.direction ? `<span>${dirLabel(p.direction)}</span>` : ""}
        ${p.fixLessons ? `<span>تثبيت ${toArabicDigits(p.fixLessons)} دروس</span>` : ""}
        ${p.weeks ? `<span>${toArabicDigits(p.weeks)} أسبوعاً</span>` : ""}
      </div>

      ${t.students.length ? `<div class="tpl-studs">${
        t.students.slice(0, 5).map(x => `<span>${esc(x)}</span>`).join("")}${
        t.students.length > 5 ? `<span class="more">+${toArabicDigits(t.students.length - 5)}</span>` : ""}
      </div>` : ""}

      <div class="tpl-acts">
        <button class="btn btn-primary btn-sm"
          onclick="window.bulkAssign('${jsAttr(p.id)}')">إسناده لطلاب</button>
        <button class="btn btn-ghost btn-sm"
          onclick="window.tplRename('${jsAttr(t.id)}')">تسميته</button>
      </div>
    </div>`;
  };

  return `<div class="page">
    ${pageHead("مكتبة الخطط والمناهج",
      "قوالبُ ثابتة مستقلّة عن الدورات — تُسند للطلاب بضغطة")}

    ${tpls.length
      ? `<div class="tpl-grid">${tpls.map(card).join("")}</div>`
      : `<div class="card">${emptyState("لا قوالب بعد",
          "اجعل خطةً قالباً من القائمة أدناه، فتُسند لغير صاحبها دون إعادة كتابتها.")}</div>`}

    ${solo.length ? `<div class="card" style="margin-top:18px">
      <div class="fac-toolbar">
        <div><strong style="font-size:15px">خطط مفردة</strong>
          <div class="muted" style="font-size:11.5px;margin-top:2px">
            ${toArabicDigits(solo.length)} خطةً لم تُجعل قوالب — كلٌّ لصاحبها وحده</div></div>
      </div>
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
        <thead><tr><th>الطالب</th><th>البرنامج</th><th>المستوى</th><th></th></tr></thead>
        <tbody>${solo.slice(0, 40).map(p => `<tr>
          <td><strong>${esc(p.student || "—")}</strong></td>
          <td class="muted">${esc(p.program || "—")}</td>
          <td class="muted">${esc(p.level || "—")}</td>
          <td class="pt-actions"><button class="btn btn-ghost btn-sm"
            onclick="window.tplMake('${jsAttr(p.id)}')">جعلها قالباً</button></td>
        </tr>`).join("")}</tbody>
      </table></div></div>
    </div>` : ""}
  </div>`;
}

function planIsFrozen(pl) {
  if (!pl) return false;
  if (pl.frozen === true) return true;
  return !!(pl.ext && pl.ext.health === "frozen");
}

/* =========================================================================
   تخصيصُ التكرار لخطةٍ بعينها
   -------------------------------------------------------------------------
   repeatCfg تقرأ plan.repeatMode و plan.repeatTimes و plan.repeatOff وتقدّمها
   على إعداد البرنامج — ولا شيء في النظام كلِّه يكتبها: التخصيصُ مذكورٌ في
   التعليق ولا سبيل إليه. هذه بطاقتُه.
   ========================================================================= */
window.planRepeatSet = function (planId, field, value) {
  const p = (cur("plans") || []).find(x => String(x.id) === String(planId));
  if (!p) return;

  const r = meUser().role || "";
  if (!(r === "admin" || r === "owner" || isMgrRole(r))) {
    showToast("تعديل التكرار من صلاحية الإدارة", "warn"); return;
  }
  const _undo = objUndo(p);

  if (field === "off") {
    p.repeatOff = !!value;
  } else if (field === "mode") {
    const v = String(value || "");
    if (v) { p.repeatMode = v; p.repeatOff = false; }
    else delete p.repeatMode;      /* الفراغُ رجوعٌ إلى إعداد البرنامج */
  } else if (field === "times") {
    p.repeatTimes = Math.max(1, Math.min(10, Number(value) || 1));
  }

  /* (٧٢٥) المرفوضُ يعود كما كان — كان يبقى في الشاشة */
  saveOrUndo("plans", p, _undo);
  mount();
};

function planRepeatCard(pl) {
  const cfg = repeatCfg(pl);
  const own = !!pl.repeatMode;
  const src = pl.repeatOff ? "معفاةٌ من التكرار"
            : own ? "خاصٌّ بهذه الخطة"
            : cfg.mode ? "موروثٌ من البرنامج" : "لا تكرار";

  return `<div class="card"><div style="padding:14px 16px;display:grid;gap:10px">
    <div class="uv-row"><span>الحالة</span><strong>${esc(src)}</strong></div>
    <div class="pl-fields">
      <div class="pl-f"><label>نمط التكرار</label>
        <select onchange="window.planRepeatSet('${jsAttr(pl.id)}','mode',this.value)">
          <option value=""${own ? "" : " selected"}>— كما في البرنامج —</option>
          ${REPEAT_MODES.filter(m => m.k).map(m =>
            `<option value="${esc(m.k)}"${pl.repeatMode === m.k ? " selected" : ""}>${esc(m.h)}</option>`).join("")}
        </select></div>
      <div class="pl-f"><label>عدد المرات</label>
        <input type="number" min="1" max="10" dir="ltr"
          value="${esc(Number(pl.repeatTimes) || cfg.times || 1)}"
          onchange="window.planRepeatSet('${jsAttr(pl.id)}','times',this.value)"></div>
    </div>
    <label class="manu-same">
      <input type="checkbox"${pl.repeatOff ? " checked" : ""}
        onchange="window.planRepeatSet('${jsAttr(pl.id)}','off',this.checked)">
      <span>إعفاء هذا الطالب من التكرار</span>
      <small>يتجاوز السورة أو المستوى دون إعادة ولو أوجبها برنامجُه</small>
    </label>
    ${noteCard(cfg.mode
      ? "يُعاد " + (cfg.mode === "surah" ? "كلُّ سورةٍ" : "المستوى كاملاً") +
        " " + toArabicDigits(cfg.times) + " مرّة بعد بلوغ آخرها، ثمّ يمضي."
      : "لا إعادة: يمضي إلى ما بعد السورة فور بلوغ آخرها.")}
  </div></div>`;
}

function planRulesCard(pl) {
  const on = planRulesOf(pl.id);
  const canEdit = (() => {
    const r = meUser().role || "";
    return r === "admin" || r === "owner" || isMgrRole(r);
  })();

  return `<div class="card"><div class="rule-list">
    ${PLAN_RULE_DEFS.map(x => `<div class="rule-row ${on[x.k] ? "" : "off"}">
      <span class="rule-ico">${ic("check", 15)}</span>
      <div class="rule-text"><strong>${esc(x.h)}</strong><small>${esc(x.d)}</small></div>
      ${canEdit
        ? `<label class="switch"><input type="checkbox"${on[x.k] ? " checked" : ""}
            onchange="window.planRuleToggle('${jsAttr(pl.id)}','${jsAttr(x.k)}',this.checked)">
           <span class="slider"></span></label>`
        : `<span class="badge ${on[x.k] ? "b-green" : "b-gray"} no-dot">${
            on[x.k] ? "مفعّلة" : "معطّلة"}</span>`}
    </div>`).join("")}
  </div></div>`;
}

function transitionCard(pl) {
  const prog = levelProgress(pl);
  const next = nextLevelOf(pl);
  const canEdit = (() => {
    const r = meUser().role || "";
    return r === "admin" || r === "owner" || isMgrRole(r);
  })();

  /* كانت البطاقة تعرض شروطاً ثابتة وتقول «لن يُرقّى» بلا زرٍّ يرقّي */
  return `<div class="card">
    ${prog
      ? `<div class="lvp">
          <div class="lvp-head">
            <strong>${esc(prog.level.name)}</strong>
            <span>${toArabicDigits(prog.done)} / ${toArabicDigits(prog.need)} ${
              esc(prog.level.unit || "وجه")}</span>
          </div>
          <div class="lvp-bar"><i style="width:${prog.pct}%"></i></div>
          <div class="lvp-pct">${toArabicDigits(prog.pct)}٪${
            prog.complete ? " · اكتمل المستوى" : ""}</div>
        </div>`
      : `<div class="muted" style="font-size:12.5px;padding:4px 0">
          لا مقدار محدَّد لهذا المستوى، فلا تُقاس نسبة إنجازه.
          حدّده من الإعدادات ← البرامج والمستويات.</div>`}

    <div class="divider"></div>

    ${(() => {
      const rp = repeatState(pl);
      if (!rp) return "";
      return `<div class="rep-state">
        <strong>${esc(rp.modeAr)}</strong>
        <span>${toArabicDigits(rp.done)} من ${toArabicDigits(rp.times)}${
          rp.surah ? " — " + esc(rp.surah) : ""}</span>
        ${rp.done >= rp.times
          ? `<em class="ok">أتمّ التكرار — يتجاوز</em>`
          : `<em>يعيد ${toArabicDigits(rp.times - rp.done)} مرة قبل التجاوز</em>`}
      </div>`;
    })()}

    ${planSchedulePanel(pl)}

    ${gateCard(pl)}

    <div class="trans-grid">
      <div class="trans-item"><span class="muted">المستوى التالي</span>
        ${next ? badge(next.name, "b-teal") : badge("لا يوجد", "b-gray")}</div>
      <div class="trans-item"><span class="muted">حالة الخطة</span>
        ${planIsFrozen(pl) ? badge("مجمَّدة", "b-red") : badge("سارية", "b-green")}</div>
    </div>

    ${canEdit ? `<div class="divider"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${next && canPromoteLevel() ? `<button class="btn btn-primary btn-sm"
          onclick="window.planPromote('${jsAttr(pl.id)}')">ترقية المستوى</button>` : ""}
        <button class="btn btn-ghost btn-sm"
          onclick="window.planFreeze('${jsAttr(pl.id)}')">${
          planIsFrozen(pl) ? "فكّ التجميد" : "تجميد الخطة"}</button>
        ${planSiblings(pl).length ? `<button class="btn btn-ghost btn-sm"
          onclick="window.planSyncTemplate('${jsAttr(pl.id)}')">
          تعميم على ${toArabicDigits(planSiblings(pl).length)} نسخة</button>` : ""}
      </div>` : ""}
  </div>`;
}

function planTimeline(pl) {
  const partial = planAttType(pl) === "دوام جزئي";
  const cols = DOW.map(d => {
    const duties = (pl.ext.sched && pl.ext.sched[d]) || [];
    const off = duties.length === 0;
    const isToday = d === "الأحد";
    return `<div class="tl-col ${off ? "off" : ""} ${isToday ? "today" : ""}">
      <div class="tl-dow">${d}${isToday ? ' <span class="tl-now">اليوم</span>' : ""}</div>
      <div class="tl-body">
        ${off ? `<div class="tl-empty">${partial ? "غير مجدول" : "راحة"}</div>`
              : duties.map(x => DUTY_META[x] ? `<div class="tl-duty ${DUTY_META[x].cls}"><span></span>${DUTY_META[x].short}</div>` : "").join("")}
      </div>
    </div>`;
  }).join("");
  return `<div class="card" style="padding:14px">
    <div class="tl-week">${cols}</div>
    <div class="split-legend" style="margin-top:14px">
      ${Object.keys(DUTY_META).map(k => `<span><i style="background:${DUTY_META[k].color}"></i> ${k}</span>`).join("")}
      <span><i style="background:#dfe4e4"></i> ${partial ? "يوم غير مجدول" : "راحة"}</span>
    </div>
  </div>`;
}

function dailyDutiesContent(pl) {
  const dutyCard = (x) => `<div class="duty-card ${DUTY_META[x.type] ? DUTY_META[x.type].cls : ""}">
    <div class="dh"><strong>${esc(x.type)}</strong>${x.status ? badge(x.status, x.status === "تم" ? "b-green" : x.status === "متأخر" || x.status === "محظور" ? "b-red" : x.status === "مجمد" ? "b-gray" : "b-amber") : ""}</div>
    <div class="duty-range">${esc(x.range)}</div>
    <div class="dnote">${ic("info", 13)} ${esc(x.why)}</div>
    ${x.blocks ? `<div class="duty-block">${ic("lock", 13)} هذا التعويض يمنع تقدم الخطة</div>` : ""}
  </div>`;
  const compOpen = pl.ext.today.some(d => d.blocks);
  return `
    ${compOpen ? `<div class="block-banner soft">${ic("alert", 17)} <div>يوجد <strong>تعويض مفتوح</strong> ضمن واجبات اليوم.</div></div>` : ""}
    <div class="grid g-2" style="align-items:start">
      <div>
        <div class="duties-col-head">${ic("book", 15)} واجب اليوم — الأحد</div>
        <div class="grid" style="gap:11px">${pl.ext.today.length ? pl.ext.today.map(dutyCard).join("") : `<div class="muted">لا توجد واجبات اليوم.</div>`}</div>
      </div>
      <div>
        <div class="duties-col-head next">${ic("calendar", 15)} واجب الغد — الإثنين <span class="muted" style="font-weight:400;font-size:11.5px">(متوقع)</span></div>
        <div class="grid" style="gap:11px">${pl.ext.tomorrow.length ? pl.ext.tomorrow.map(dutyCard).join("") : `<div class="muted" style="font-size:13px">لا واجبات متوقعة.</div>`}</div>
      </div>
    </div>`;
}

function planRequests(pl) {
  if (!pl.ext.requests.length) return `<div class="card">${emptyState("لا توجد طلبات", "لم يتقدّم المعلم بأي طلب لتعديل هذه الخطة.")}</div>`;
  const sb = { pending: ["قيد الانتظار", "b-amber"], approved: ["مقبول", "b-green"], rejected: ["مرفوض", "b-red"] };
  return `<div class="grid" style="gap:11px">${pl.ext.requests.map((r, i) => `<div class="req-card ${esc(r.status)}">
    <div class="req-top">
      <div style="display:flex;gap:10px;align-items:center"><div class="mini-avatar">${initials(r.by)}</div>
        <div><strong style="font-size:13.5px">${esc(r.by)}</strong><div class="muted" style="font-size:11.5px">${esc(r.role)} · ${esc(r.dt)}</div></div></div>
      ${badge(sb[r.status][0], sb[r.status][1])}
    </div>
    <div class="req-change">${ic("edit", 14)} <strong>التعديل المطلوب:</strong> ${esc(r.change)}</div>
    <div class="muted" style="font-size:12.5px;margin-top:5px">السبب: ${esc(r.reason)}</div>
    ${r.status === "pending" ? `<div class="req-actions">
      <button class="btn btn-primary btn-sm" data-action="req-approve" data-id="${pl.id}" data-i="${i}">${ic("check", 14)} موافقة</button>
      <button class="btn btn-danger btn-sm" data-action="req-reject" data-id="${pl.id}" data-i="${i}">${ic("x", 14)} رفض</button>
    </div>` : ""}
  </div>`).join("")}</div>`;
}

function planHistory(pl) {
  if (!pl.ext.history.length) return `<div class="card"><div class="muted">لا يوجد سجل تغييرات بعد.</div></div>`;
  return `<div class="card"><div class="timeline" style="padding-right:24px">${pl.ext.history.map((h, i) => `<div class="tl-item ${i === 0 ? "current" : "done"}" style="padding-bottom:20px">
    <div class="tl-dot"></div>
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px">
      <strong>${esc(h.field)}</strong>
      <span class="muted" style="font-size:11.5px">${esc(h.by)} · ${esc(h.role)} · ${esc(h.dt)}</span>
    </div>
    <div class="hist-change"><span class="hist-before">${esc(h.before)}</span>${ic("arrowLeft", 13)}<span class="hist-after">${esc(h.after)}</span></div>
    <small class="muted">السبب: ${esc(h.reason)}</small>
  </div>`).join("")}</div></div>`;
}

/* =========================================================
   PLAN BUILDER
   ========================================================= */
const builderState = {
  /* scope: نطاقُ الخطة — طالبٌ واحد أو مسجدٌ كامل أو مجمّع.
     كانت الخطةُ لطالبٍ واحدٍ لا غير، فمن أراد خطّةً لمسجدٍ فيه أربعون
     طالباً أعادها أربعين مرّة. */
  scope: "student", scopeId: "", scopeKind: "",
  step: 0, student: "", program: "", level: "", levelId: "", planType: "مغلقة",
  startS: "الناس", startA: "1", endS: "الضحى", endA: "11", direction: "تنازلي",
  amount: "نصف وجه", unit: "أوجه",
  /* التثبيتُ بالدروس لا بالأوجه، وقاعدتُه آخرُ خمسة دروسٍ ناجحة */
  fixLessons: 5,
  sched: { "حفظ جديد": ["الأحد", "الثلاثاء", "الخميس"], "مراجعة": ["السبت", "الإثنين"], "تثبيت": ["الأحد", "الخميس"], "تلاوة": ["الأحد"] },
  rules: { tilawah: true, fixation: true, lowEval: true, absence: true, partial: true, openBlocks: true },
  lowEval: "إعادة نفس الواجب", absence: "ترحيل الواجب", transition: "باعتماد المشرف"
};
/* =========================================================================
   طلاب المنشأة
   -------------------------------------------------------------------------
   الطالبُ يُنسب إلى المسجد بحقله، أو بحلقته إن لم يُنسب. وإلى المجمّع
   بمساجده. دالّةٌ واحدةٌ تعرف ذلك، فلا تفترق الشاشاتُ في الحساب.
   ========================================================================= */
function facilityStudents(kind, id) {
  if (!id) return [];
  const all = (cur("students") || []).filter(x => x && x.status !== "متوقف");

  if (kind === "mosque") {
    const cids = new Set((cur("circles") || [])
      .filter(c => c && String(c.mosqueId || "") === String(id))
      .map(c => String(c.id)));
    /* (D4) مسجدُ الطالب في سجلّه إن كُتب، وإلّا مسجدُ حلقته — كان يُعدّ في المسجدين
       إن نُقلت حلقتُه دونه، فيزيد مجموعُ المساجد على عدد الطلاب */
    return all.filter(x => (x.mosqueId != null && x.mosqueId !== "")
      ? String(x.mosqueId) === String(id) : cids.has(String(x.circleId)));
  }

  if (kind === "complex") {
    const mids = new Set((cur("mosques") || [])
      .filter(m => m && String(m.complexId || "") === String(id))
      .map(m => String(m.id)));
    const cids = new Set((cur("circles") || [])
      .filter(c => c && (mids.has(String(c.mosqueId || "")) ||
                         String(c.complexId || "") === String(id)))
      .map(c => String(c.id)));
    /* (D4) والمجمّعُ كذلك: مجمّعُ مسجده إن عُرف مسجدُه، وإلّا ما في سجلّه ثمّ حلقته */
    const knownMq = new Set((cur("mosques") || []).filter(Boolean).map(m => String(m.id)));
    return all.filter(x => (x.mosqueId != null && x.mosqueId !== "" && knownMq.has(String(x.mosqueId)))
      ? mids.has(String(x.mosqueId))
      : (String(x.complexId || "") === String(id) || cids.has(String(x.circleId))));
  }

  return [];
}

const BUILDER_STEPS = ["الطالب", "البرنامج", "النطاق القرآني", "المقدار اليومي", "جدول الواجبات", "قواعد التعويض", "المعاينة والاعتماد"];

function planBuilder() {
  if (!cur("students").length || !cur("programs").length) {
    return `<div class="tab-panel"><div class="card">${emptyState("لا يمكن بناء خطة بعد", "يلزم وجود طالب واحد وبرنامج واحد على الأقل. أضِف طلاباً وبرامج أولاً.")}</div></div>`;
  }
  const s = builderState.step;
  const dots = BUILDER_STEPS.map((label, i) => `<div class="step-node ${i === s ? "active" : i < s ? "done" : ""}" data-action="builder-goto" data-step="${i}">
    <span class="step-num">${i < s ? ic("check", 14) : i + 1}</span><span class="step-label">${esc(label)}</span>
  </div>${i < BUILDER_STEPS.length - 1 ? '<div class="step-bar ' + (i < s ? "done" : "") + '"></div>' : ""}`).join("");
  return `<div class="tab-panel">
    <div class="stepper">${dots}</div>
    <div class="card builder-card" id="builderBody">${builderStep(s)}</div>
    <div class="builder-nav">
      ${s > 0 ? `<button class="btn btn-ghost" data-action="builder-prev">${ic("arrowLeft", 15)} السابق</button>` : `<button class="btn btn-ghost" data-action="tab" data-group="plans" data-tab="active">إلغاء</button>`}
      ${s < BUILDER_STEPS.length - 1
        ? `<button class="btn btn-primary" data-action="builder-next">التالي ${ic("arrowDown", 15)}</button>`
        : `<button class="btn btn-gold" data-action="builder-create">${ic("checkCircle", 16)} اعتماد وإنشاء الخطة</button>`}
    </div>
  </div>`;
}

function builderStep(s) {
  const B = builderState;
  if (s === 0) {
    /* =====================================================================
       نطاق الخطة: طالبٌ أو مسجدٌ أو مجمّع
       ---------------------------------------------------------------------
       الخطةُ الواحدةُ تُنسَخ لكلّ طالبٍ في النطاق عند الاعتماد، فيبقى لكلٍّ
       تقدّمُه ومتأخّراتُه على حدة — ولا تُبنى أربعين مرّة.
       ===================================================================== */
    const SC = [["student", "طالب واحد", "person"],
                ["mosque",  "مسجد كامل", "mosque"],
                ["complex", "مجمّع كامل", "building"]];

    const scopeTabs = `<div class="fac-tabs" style="margin-bottom:16px">
      ${SC.map(([k, h, i2]) => `<button type="button" class="fac-tab${
        B.scope === k ? " on" : ""}" data-action="b-scope" data-scope="${k}">
        ${ic(i2, 16)}<span>${esc(h)}</span></button>`).join("")}
    </div>`;

    if (B.scope === "student") {
      /* =====================================================================
         قائمةُ الطلاب تتبع النطاق
         ---------------------------------------------------------------------
         كانت تعرض طلابَ النظام كلَّهم، فمن فتح البانيَ من مجمّعٍ ليبني خطّةً
         لطالبٍ فيه بحث عنه بين مئاتٍ من مجمّعاتٍ أخرى.

         تتبع الآن ما اختاره في تبويبَي المسجد والمجمّع، أو ما فُتح منه
         الباني — فمن اختار مسجداً ثمّ رجع إلى «طالب واحد» يجد طلابه.
         ===================================================================== */
      let pool, poolFrom = null;

      if (B.scopeKind === "mosque" && B.scopeId) {
        pool = facilityStudents("mosque", B.scopeId);
        poolFrom = (cur("mosques") || []).find(x => String(x.id) === String(B.scopeId));
      } else if (B.scopeKind === "complex" && B.scopeId) {
        pool = facilityStudents("complex", B.scopeId);
        poolFrom = (cur("complexes") || []).find(x => String(x.id) === String(B.scopeId));
      } else if (STATE.planMosque) {
        pool = facilityStudents("mosque", STATE.planMosque);
        poolFrom = (cur("mosques") || []).find(x => String(x.id) === String(STATE.planMosque));
      } else if (STATE.planComplex) {
        pool = facilityStudents("complex", STATE.planComplex);
        poolFrom = (cur("complexes") || []).find(x => String(x.id) === String(STATE.planComplex));
      } else {
        pool = cur("students");
      }

      return `<h3 class="bstep-title">نطاق الخطة</h3>
        <p class="bstep-sub">اختر طالباً بعينه، أو ابنِها لمسجدٍ أو مجمّعٍ كامل.${
          poolFrom ? " الطلاب المعروضون من <strong>" + esc(poolFrom.name) + "</strong>" : ""}</p>
        ${scopeTabs}
        <div class="grid g-3 stagger">${pool.map(st => `<label class="pick-card ${
          B.student === st.name ? "sel" : ""}">
          <input type="radio" name="bstudent" value="${esc(st.name)}" ${
            B.student === st.name ? "checked" : ""} hidden>
          <div class="mini-avatar" style="width:40px;height:40px">${initials(st.name)}</div>
          <div><strong>${esc(st.name)}</strong>
            <div class="muted" style="font-size:11.5px">${esc(st.circle || "—")}</div>
            <div style="margin-top:4px">${st.attType === "دوام جزئي"
              ? badge("دوام جزئي", "b-amber") : badge("دوام كامل", "b-green")}</div></div>
        </label>`).join("") || `<div class="muted" style="padding:18px">لا طلاب في هذا النطاق</div>`}</div>`;
    }

    /* مسجدٌ أو مجمّع */
    const isMq = B.scope === "mosque";
    const list = isMq ? cur("mosques") : cur("complexes");

    const cards = list.map(f => {
      const n = facilityStudents(isMq ? "mosque" : "complex", f.id).length;
      const withPlan = facilityStudents(isMq ? "mosque" : "complex", f.id)
        .filter(x => (cur("plans") || []).some(p => String(p.studentId) === String(x.id))).length;

      return `<label class="pick-card ${String(B.scopeId) === String(f.id) ? "sel" : ""}"
          data-action="b-scope-pick" data-id="${esc(f.id)}">
        <div class="mini-avatar" style="width:40px;height:40px">${ic(isMq ? "mosque" : "building", 20)}</div>
        <div><strong>${esc(f.name || "—")}</strong>
          <div class="muted" style="font-size:11.5px">
            ${toArabicDigits(n)} طالباً${withPlan ? " · " + toArabicDigits(withPlan) + " له خطة" : ""}</div>
          ${!n ? `<div style="margin-top:4px">${badge("بلا طلاب", "b-gray")}</div>` : ""}</div>
      </label>`;
    }).join("");

    const picked = B.scopeId
      ? facilityStudents(isMq ? "mosque" : "complex", B.scopeId) : [];
    const already = picked.filter(x =>
      (cur("plans") || []).some(p => String(p.studentId) === String(x.id)));

    return `<h3 class="bstep-title">نطاق الخطة</h3>
      <p class="bstep-sub">تُنشأ نسخةٌ من الخطة لكلّ طالبٍ في النطاق، ولكلٍّ تقدّمُه على حدة.</p>
      ${scopeTabs}
      <div class="grid g-3 stagger">${cards ||
        `<div class="muted" style="padding:18px">لا ${isMq ? "مساجد" : "مجمّعات"} بعد</div>`}</div>

      ${B.scopeId ? `<div style="margin-top:16px">${noteCard(
        "ستُنشأ الخطةُ لـ<strong>" + toArabicDigits(picked.length) + "</strong> طالباً." +
        (already.length ? "<br>ومن له خطّةٌ قائمة — وعددُهم " +
          toArabicDigits(already.length) + " — تُترك خطّتُه ولا تُستبدل." : "")
      )}</div>` : ""}`;
  }

  if (s === 1) {
    return `<h3 class="bstep-title">اختر البرنامج والمستوى</h3><p class="bstep-sub">يحدّد البرنامج اتجاه الخطة الافتراضي وقواعد الانتقال.</p>
      <div class="grid g-2 stagger" style="margin-bottom:16px">${prgPickList(B.program).map(p => `<label class="pick-card wide ${B.program === p.name ? "sel" : ""}">
        <input type="radio" name="bprogram" value="${esc(p.name)}" ${B.program === p.name ? "checked" : ""} hidden>
        <div class="kpi-ico t-gold" style="margin:0">${ic("layers", 20)}</div>
        <div><strong>${esc(p.name)}</strong><div class="muted" style="font-size:11.5px">${p.levels} مستوى · اتجاه ${esc(p.direction)} · انتقال ${esc(p.transition)}</div></div>
      </label>`).join("")}</div>
      <div class="form-grid">
        ${(() => {
          /* كانت أربعة نصوص ثابتة لا صلة لها بمستويات البرنامج المسجّلة،
             فتُحفظ الخطة باسم مستوى قد لا يكون له وجود. */
          const pg = (cur("programs") || []).find(x => String(x.name) === String(B.program));
          const lv = pg ? (cur("levels") || [])
            .filter(x => String(x.programId) === String(pg.id) && x.status !== "موقوف")
            .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0)) : [];

          if (!lv.length) {
            return `<div class="field full"><label>المستوى</label>
              <select id="blevel"><option value="">— لا مستويات لهذا البرنامج —</option></select>
              <div class="muted" style="font-size:11.5px;margin-top:5px">
                عرّف مستويات البرنامج من الإعدادات ← البرامج والمستويات، لترتبط الخطة بسجلٍ لا باسم.</div>
            </div>`;
          }

          return `<div class="field"><label>المستوى <span class="req">*</span></label>
            <select id="blevel">${lv.map(x =>
              `<option value="${esc(x.id)}"${String(B.levelId) === String(x.id) ? " selected" : ""}>
                ${esc(x.name)}${x.qty ? " — " + toArabicDigits(x.qty) + " " + esc(x.unit || "وجه") : ""}
              </option>`).join("")}</select></div>`;
        })()}
        ${selField("نوع الخطة", ["مغلقة", "مفتوحة", "سرد المحفوظ"]).replace("<select", `<select id="bplanType"`)}
      </div>`;
  }
  if (s === 2) {
    return `<h3 class="bstep-title">حدّد النطاق القرآني والاتجاه</h3><p class="bstep-sub">بداية ونهاية الحفظ، واتجاه التقدّم في المصحف.</p>
      <div class="form-grid">
        <div class="field"><label>سورة البداية</label><input id="bstartS" value="${esc(B.startS)}"></div>
        <div class="field"><label>آية البداية</label><input id="bstartA" value="${esc(B.startA)}"></div>
        <div class="field"><label>سورة النهاية</label><input id="bendS" value="${esc(B.endS)}"></div>
        <div class="field"><label>آية النهاية</label><input id="bendA" value="${esc(B.endA)}"></div>
      </div>
      <div style="margin-top:14px"><label style="font-size:12.5px;font-weight:700">اتجاه الخطة</label>
        <div class="segx" style="margin-top:7px">
          <button class="seg-btn ${B.direction === "تصاعدي" ? "on" : ""}" data-action="builder-pick" data-key="direction" data-val="تصاعدي">تنازلي (البقرة ← الناس)</button>
          <button class="seg-btn ${B.direction === "تنازلي" ? "on" : ""}" data-action="builder-pick" data-key="direction" data-val="تنازلي">تصاعدي (الناس ← البقرة)</button>
        </div>
      </div>`;
  }
  if (s === 3) {
    const units = ["أسطر", "أوجه", "صفحات", "أثمان", "أجزاء"];
    return `<h3 class="bstep-title">المقدار اليومي ووحدته</h3><p class="bstep-sub">كم يحفظ الطالب يومياً؟ قابل للتعديل لاحقاً حسب أدائه.</p>
      <div class="form-grid">
        <div class="field"><label>مقدار الحفظ اليومي</label><input id="bamount" value="${esc(B.amount)}"></div>
        <div class="field"><label>وحدة المقدار</label><select id="bunit">${units.map(u => `<option ${u === B.unit ? "selected" : ""}>${u}</option>`).join("")}</select></div>
        <div class="field"><label>دروس التثبيت</label>
          <input id="bfixlessons" type="number" min="1" max="30" value="${esc(B.fixLessons)}">
          <small class="muted" style="font-size:11.5px">التثبيت من آخر هذا العدد من دروس الحفظ الناجحة — لا بمقدارٍ من الأوجه</small></div>
      </div>
      <div class="amount-preview">${["3 أسطر", "نصف وجه", "وجه كامل", "صفحة"].map(a => `<button class="chip ${B.amount === a ? "day-on" : ""}" data-action="builder-pick" data-key="amount" data-val="${a}" style="border:none">${a}</button>`).join("")}</div>`;
  }
  if (s === 4) {
    const duties = ["حفظ جديد", "مراجعة", "تثبيت", "تلاوة"];
    return `<h3 class="bstep-title">جدول الواجبات الأسبوعي</h3><p class="bstep-sub">حدّد أي الواجبات تظهر في كل يوم.</p>
      <div class="sched-builder">
        <div class="sched-row head"><div class="sched-duty"></div>${DOW.map(d => `<div class="sched-day-h">${d}</div>`).join("")}</div>
        ${duties.map(dt => `<div class="sched-row">
          <div class="sched-duty"><span class="tl-duty ${DUTY_META[dt].cls}" style="margin:0"><span></span>${DUTY_META[dt].short}</span></div>
          ${DOW.map(d => { const on = B.sched[dt] && B.sched[dt].includes(d); return `<button class="sched-cell ${on ? "on " + DUTY_META[dt].cls : ""}" data-action="builder-sched" data-duty="${dt}" data-day="${d}">${on ? ic("check", 13) : ""}</button>`; }).join("")}
        </div>`).join("")}
      </div>`;
  }
  if (s === 5) {
    const r = B.rules;
    return `<h3 class="bstep-title">قواعد التعويض والمتأخرات</h3><p class="bstep-sub">القواعد التي يطبّقها النظام آلياً على واجبات الطالب.</p>
      <div class="grid g-2" style="margin-bottom:16px">
        ${toggleRow("التلاوة قبل الحفظ", "تلاوة تمهيدية قبل الحفظ الجديد", r.tilawah, "b-tilawah")}
        ${toggleRow("التثبيت يتبع الحفظ", "تتبّع آخر الدروس المتقنة", r.fixation, "b-fixation")}
        ${toggleRow("التقييم الضعيف يعيد الواجب", "إعادة الواجب عند تقييم منخفض", r.lowEval, "b-lowEval")}
        ${toggleRow("الغياب ينشئ تعويضاً", "توليد واجب تعويض للفائت", r.absence, "b-absence")}
        ${toggleRow("التسميع الناقص يُرحَّل", "الفارق يُضاف إلى واجب الغد", r.partial, "b-partial")}
        ${toggleRow("التعويض المفتوح يمنع التقدم", "قفل الواجبات حتى الإغلاق", r.openBlocks, "b-openBlocks")}
      </div>
      <div class="form-grid">
        ${selField("عند التقييم الضعيف", ["إعادة نفس الواجب", "السماح بالتقدم", "يحتاج قرار مشرف"]).replace("<select", `<select id="blowEvalSel"`)}
        ${selField("عند الغياب", ["ترحيل الواجب", "إعفاء", "قرار يدوي"]).replace("<select", `<select id="babsenceSel"`)}
        ${selField("قاعدة الانتقال للمستوى", ["تلقائي", "باعتماد المشرف"]).replace("<select", `<select id="btransition"`)}
      </div>`;
  }
  const preview = builderToPlan();
  return `<h3 class="bstep-title">معاينة الخطة قبل الاعتماد</h3><p class="bstep-sub">راجع الخطة المولّدة. لا شيء يُحفظ حتى تضغط «اعتماد وإنشاء الخطة».</p>
    <div class="preview-grid">
      <div class="prev-item"><span>الطالب</span><strong>${esc(preview.student) || "—"}</strong></div>
      <div class="prev-item"><span>البرنامج</span><strong>${esc(preview.program) || "—"}</strong></div>
      <div class="prev-item"><span>المستوى</span><strong>${esc(preview.level)}</strong></div>
      <div class="prev-item"><span>نوع الخطة</span><strong>${esc(preview.planType)}</strong></div>
      <div class="prev-item"><span>النطاق</span><strong>${esc(preview.start)} ← ${esc(preview.end)}</strong></div>
      <div class="prev-item"><span>الاتجاه</span><strong>${esc(preview.direction)}</strong></div>
      <div class="prev-item"><span>المقدار اليومي</span><strong>${esc(preview.amount)} (${esc(preview.unit)})</strong></div>
      <div class="prev-item"><span>الانتقال</span><strong>${esc(builderState.transition)}</strong></div>
    </div>
    <div style="margin-top:18px"><div class="section-head"><h3 style="font-size:14px">الجدول الأسبوعي المولّد</h3></div>${planTimeline(preview)}</div>`;
}

function builderToPlan(forStudent) {
  const B = builderState;
  const sched = {};
  DOW.forEach(d => { sched[d] = []; });
  Object.keys(B.sched).forEach(dt => (B.sched[dt] || []).forEach(d => { if (sched[d]) sched[d].push(dt); }));
  const order = ["تلاوة", "حفظ جديد", "مراجعة", "تثبيت", "تعويض"];
  DOW.forEach(d => sched[d].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
  /* الطالبُ المُمرَّر يغلب: النطاقُ الجماعيّ ينسخ الخطةَ لكلٍّ على حدة */
  const stObj = forStudent || DB.students.find(x => x.name === B.student);
  const ext = {
    health: "healthy", openBlocks: B.rules.openBlocks,
    sched, rules: B.rules,
    transition: { mode: B.transition === "تلقائي" ? "automatic" : "supervisor", test: false, noDelays: true, minScore: 7 },
    today: sched["الأحد"].length ? sched["الأحد"].map(t => ({
      type: t, range: t === "حفظ جديد" ? `${B.startS} ${B.startA} إلى التالي` : t === "مراجعة" ? "المقطع السابق" : t === "تثبيت" ? ("آخر " + toArabicDigits(Number(B.fixLessons) || 5) + " دروس") : "تمهيد قبل الحفظ",
      why: t === "حفظ جديد" ? "اليوم من أيام الحفظ المجدولة." : "واجب مجدول.",
      status: "لم يبدأ"
    })) : [],
    tomorrow: sched["الإثنين"].length ? [{ type: sched["الإثنين"][0], range: "المقطع التالي", why: "متوقع حسب جدول الإثنين." }] : []
  };
  return { id: 0, student: B.student, circle: stObj ? stObj.circle : "—", program: B.program, level: B.level, levelId: B.levelId || "", planType: B.planType, start: `${B.startS} ${B.startA}`, current: `${B.startS} ${B.startA}`, end: `${B.endS} ${B.endA}`, direction: B.direction, amount: B.amount, unit: B.unit, progress: 0, delays: 0, ext };
}

function readBuilderStep(s) {
  const B = builderState, q = (sel) => document.querySelector(sel);
  if (s === 0 && B.scope === "student") {
    const r = q('input[name="bstudent"]:checked'); if (r) B.student = r.value;
  }
  if (s === 1) { const r = q('input[name="bprogram"]:checked'); if (r) B.program = r.value; if (q("#blevel")) {
      /* يُحفظ المعرّف والاسم معاً: المعرّف للربط، والاسم ليبقى مقروءاً
         في التقارير إن حُذف سجل المستوى. */
      B.levelId = q("#blevel").value;
      const lvRec = (cur("levels") || []).find(x => String(x.id) === String(B.levelId));
      B.level = lvRec ? lvRec.name : "";
    } if (q("#bplanType")) B.planType = q("#bplanType").value; }
  if (s === 2) { ["startS", "startA", "endS", "endA"].forEach(k => { const el = q("#b" + k); if (el) B[k] = el.value; }); }
  if (s === 3) { if (q("#bamount")) B.amount = q("#bamount").value; if (q("#bunit")) B.unit = q("#bunit").value;
                 if (q("#bfixlessons")) B.fixLessons = Math.max(1, Number(q("#bfixlessons").value) || 5); }
  if (s === 5) {
    document.querySelectorAll("#builderBody [data-toggle]").forEach(t => { const key = t.dataset.toggle.replace("b-", ""); if (key in B.rules) B.rules[key] = t.checked; });
    if (q("#blowEvalSel")) B.lowEval = q("#blowEvalSel").value;
    if (q("#babsenceSel")) B.absence = q("#babsenceSel").value;
    if (q("#btransition")) B.transition = q("#btransition").value;
  }
}

/* =========================================================
   PLANS — compensation & review tabs
   ========================================================= */
function planCompTab() {
  if (!DB.delays.length) {
    return `<div class="tab-panel"><div class="card">${emptyState("لا توجد متأخرات", "لا يوجد أي تعويض مفتوح حالياً.")}</div></div>`;
  }
  const rows = DB.delays.map(d => `<tr>
    <td><div class="td-name"><div class="mini-avatar">${initials(d.student)}</div><div><div class="td-strong">${esc(d.student)}</div><div class="muted" style="font-size:11.5px">${esc(d.circle)}</div></div></div></td>
    <td>${badge(d.reason, d.reason === "غياب" ? "b-red" : "b-amber")}</td>
    <td style="font-size:12.5px">${esc(d.duty)}</td>
    <td class="muted" style="font-size:12px">${esc(d.date)}</td>
    <td class="center">${d.blocks ? badge("يمنع التقدم", "b-red") : badge("لا يمنع", "b-gray")}</td>
    <td>${statusBadge(d.status)}</td>
    <td><div class="row-actions">
      <button class="row-btn" data-action="toast" data-msg="تم إغلاق التعويض" title="إغلاق">${ic("check", 16)}</button>
      <button class="row-btn" data-action="toast" data-msg="تم تأجيل التعويض" title="تأجيل">${ic("clock", 16)}</button>
    </div></td>
  </tr>`).join("");
  return `<div class="tab-panel"><div class="table-wrap"><div class="table-scroll"><table class="data">
    <thead><tr><th>الطالب</th><th>سبب التأخر</th><th>الواجب المطلوب تعويضه</th><th>التاريخ</th><th>أثر على الخطة</th><th>الحالة</th><th></th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div></div></div>`;
}

/* =========================================================================
   خطط بانتظار قرار الإدارة
   -------------------------------------------------------------------------
   كان التبويب يقرأ مجموعة reviews — وهي معرَّفة في COLLECTIONS ولا يكتبها
   شيء في المشروع كلّه. فيظهر «لا توجد خطط للمراجعة» أبداً مهما أنهى الطلاب
   مستوياتهم، وتُهدر قراءتها في كل تحميل.

   المواصفات: «عند إنهاء الطالب لكافة متطلبات المستوى، يتوقّف تقدّمه ويظهر
   طلب في لوحة الإدارة يفيد بأن الطالب أنهى المستوى ويحتاج تقييماً».

   فالحقيقة عند المحرّك: من بلغ مقدار مستواه. تُشتقّ منه لا من قِدرٍ فارغة.
   ========================================================================= */
function reviewPlans() {
  const out = [];

  (cur("plans") || []).forEach(p => {
    if (!p || planIsFrozen(p)) return;
    let prog = null;
    try { prog = levelProgress(p); } catch (e) { softFail("reviewPlans", e); }
    if (!prog || !prog.complete) return;

    let next = null;
    try { next = nextLevelOf(p); } catch (e) { softFail("reviewPlans", e); }

    out.push({
      plan: p, prog, next,
      student: p.student || "",
      program: p.program || "",
      level: (prog.level && prog.level.name) || p.level || ""
    });
  });

  /* المُدرجة يدوياً في reviews تبقى — لا تُهمل بيانات قائمة.
     وتقييمُ المعلّمين يسكن المجموعةَ نفسَها بوسم kind، فيُتخطّى هنا
     لئلّا يظهر صفٌّ بلا طالبٍ في «خطط بانتظار قرار الإدارة». */
  (cur("reviews") || []).filter(r => !r || r.kind !== "teacherRating").forEach(r => {
    if (out.some(x => String(x.student) === String(r.student))) return;
    const p = (cur("plans") || []).find(x => String(x.student) === String(r.student));
    out.push({ plan: p, prog: null, next: null,
      student: r.student || "", program: r.program || "", level: r.level || "" });
  });

  return out;
}

function planReviewTab() {
  const list = reviewPlans();

  if (!list.length) {
    return `<div class="tab-panel"><div class="card">${emptyState(
      "لا خطط تنتظر قراراً",
      "يظهر هنا من أنهى مقدار مستواه — يتوقّف تقدّمه حتى تُعتمد ترقيته.")}</div></div>`;
  }

  const cards = list.map(r => {
    const p = r.plan;
    return `<div class="card rev-card">
      <div class="rev-head">
        <div class="td-name"><div class="mini-avatar">${initials(r.student)}</div>
          <div><strong>${esc(r.student)}</strong>
            <div class="muted" style="font-size:12px">${esc(r.program)}${
              r.level ? " — " + esc(r.level) : ""}</div></div></div>
        ${r.prog ? badge("أنهى المستوى", "b-green") : badge("بانتظار المراجعة", "b-amber")}
      </div>

      ${r.prog ? `<div class="lvp" style="padding-top:10px">
        <div class="lvp-head"><span class="muted">المنجز</span>
          <span>${toArabicDigits(r.prog.done)} / ${toArabicDigits(r.prog.need)} ${
            esc(r.prog.level.unit || "وجه")}</span></div>
        <div class="lvp-bar"><i style="width:${r.prog.pct}%"></i></div>
      </div>` : ""}

      <div class="rev-acts">
        ${p ? `<button class="btn btn-ghost btn-sm" data-action="plan-open"
          data-id="${esc(p.id)}">${ic("eye", 14)} فتح الخطة</button>` : ""}
        ${p && r.next && canPromoteLevel() ? `<button class="btn btn-primary btn-sm"
          onclick="window.planPromote('${jsAttr(p.id)}')">
          ترقية إلى ${esc(r.next.name)}</button>`
          : r.prog ? `<span class="muted" style="font-size:12px">
              لا مستوى تالٍ — أضِفه من الإعدادات</span>` : ""}
      </div>
    </div>`;
  }).join("");

  return `<div class="tab-panel">
    ${noteCard(`<strong>${toArabicDigits(list.length)}</strong> طالباً بلغ مقدار مستواه.
      تقدّمه متوقّف حتى تُعتمد ترقيته.`)}
    <div class="rev-grid">${cards}</div>
  </div>`;
}

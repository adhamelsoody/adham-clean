/* =========================================================================
   ذات القرآنية — محرّك الخطط: الحفظ والتثبيت والمراجعة وتوليد الواجبات
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================================
   محرّك الخطط — المرحلة الأولى: أنواع الواجبات
   -------------------------------------------------------------------------
   كانت الخطة ثلاثة حقول ثابتة (hifz · rev · fix) بمقادير بالأوجه وحدها،
   وقواعدها نصوصٌ معروضة في PLAN_EXTRA — كائنٍ في الذاكرة يضيع مع كل إعادة
   تحميل. فلا واجبات متعدّدة، ولا جدولة أيام لكل واجب، ولا علاقات بينها.

   هنا يصير الواجب كياناً يُعرَّف: اسمه ووحدته وأيامه وعلاقته بغيره.
   والأنواع الثلاثة الأصلية تبقى بمفاتيحها لأن الخطط المحفوظة تحملها.
   ========================================================================= */

/* وحدات القياس — تُترجم إلى مدى في المصحف عبر quran.js */
const HW_UNITS = [
  { k: "وجه",  h: "وجه",   lines: 15 },
  { k: "سطر",  h: "سطر",   lines: 1  },
  { k: "آية",  h: "آية",   lines: 0  },
  { k: "ثمن",  h: "ثُمن",  lines: 30 },
  { k: "حزب",  h: "حزب",   lines: 240 },
  { k: "جزء",  h: "جزء",   lines: 480 },
  { k: "سورة", h: "سورة",  lines: 0  }
];

/* الأنواع الافتراضية: مفاتيحها ثابتة لأن الخطط المحفوظة تحملها */
const HW_DEFAULTS = [
  { k: "hifz", h: "حفظ جديد", unit: "وجه", qty: 1,
    days: ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء"],
    order: 1, color: "#4bdee4", core: true },

  { k: "fix", h: "تثبيت", unit: "وجه", qty: 0,
    days: ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء"],
    order: 2, color: "#d97a17",
    /* التثبيت لا مقدار له: يُشتقّ من آخر دروس الحفظ المنجزة.
       عدد الدروس يحدّده المعلّم لكل طالب. */
    fromLessons: true, lessonsDefault: 5 },

  /* «إذا وضعتُ لطالبٍ حفظاً ومراجعةً وتثبيتاً تظهر ثلاثةُ واجباتٍ لا واجبٌ
     واحد»: كانت المراجعةُ مجدولةً على الخميس وحدَه افتراضاً، فمن السبت إلى
     الأربعاء لا تُولَّد ويظهر الحفظُ وحدَه. صارت على أيّام الدوام كلِّها — الخميسُ منها كما كان.
     وهذا افتراضٌ لا قيد: ما حُفظ في إعدادات أنواع الواجبات، أو في جدولة
     الطالب نفسِه (plan.hwDays)، يغلبه كما كان. */
  { k: "rev", h: "مراجعة", unit: "وجه", qty: 2,
    days: ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"],
    order: 3, color: "#1bbac0",
    /* المواصفات تضرب المثل بها: «تقسيم الطالب لمراجعته في أكثر من جلسة» */
    split: true },

  { k: "tilawah", h: "تلاوة", unit: "وجه", qty: 1,
    days: [], order: 4, color: "#5abec1", off: true }
];

/* نوعٌ واحد: المعرَّف في الإعدادات إن وُجد، وإلا الافتراضي */
/* =========================================================================
   واجباتُ البرنامج المضافة («مراجعة رقم 2» …) أنواعُ واجباتٍ في المحرّك
   -------------------------------------------------------------------------
   «خانة المراجعة 2 لا تظهر للمعلّم ولا للطالب»: الواجبُ يُضاف في «واجبات
   البرنامج» بمفتاحٍ مولَّد (d…)، ويُضبط مداه في المستوى — والمحرّكُ لا
   يعرف إلّا أنواعَ hwTypes، فلا يولّده لأحد. ومن سُئل عنه hwType وجد
   الحفظَ مكانه. فصار نوعاً باسمه ولونه، ولا يُولَّد إلّا لطالبٍ في مستوىً
   فُعِّل فيه (lvApplyToStudent تكتب له أيامَه ومداه ومقدارَه واتجاهَه). */
const PRG_DUTY_CORE_KEYS = ["hifz", "review", "tathbit", "tilawah"];
function prgCustomDuty(k) {
  const ps = dbArr("programs");
  for (let i = 0; i < ps.length; i++) {
    const d = (Array.isArray(ps[i] && ps[i].duties) ? ps[i].duties : [])
      .find(x => x && String(x.k) === String(k));
    if (d && PRG_DUTY_CORE_KEYS.indexOf(String(d.k)) < 0) return d;
  }
  return null;
}
function prgCustomDutyKeys() {
  const out = [];
  dbArr("programs").forEach(pg =>
    (Array.isArray(pg && pg.duties) ? pg.duties : []).forEach(d => {
      const k = String((d && d.k) || "");
      if (k && PRG_DUTY_CORE_KEYS.indexOf(k) < 0 && out.indexOf(k) < 0) out.push(k);
    }));
  return out;
}
function prgDutyAsHw(k) {
  const d = prgCustomDuty(k);
  if (!d) return null;
  return { k: String(k), h: d.name || "واجب", unit: "وجه", qty: 1,
           days: HW_DEFAULTS[0].days, order: 10 + (Number(d.order) || 0),
           color: d.color || "#888888", prgDuty: true };
}

function hwType(k) {
  const d = HW_DEFAULTS.find(x => x.k === k) || prgDutyAsHw(k) || HW_DEFAULTS[0];
  const saved = ((DB.settings || {}).hwTypes || {})[k] || {};
  return Object.assign({}, d, saved, {
    k,
    days: Array.isArray(saved.days) ? saved.days : d.days,
    /* الصفر مقدارٌ مقصود فلا يُستبدل بالافتراضي */
    qty: saved.qty != null && saved.qty !== "" ? Number(saved.qty) : d.qty,
    on: saved.off === true ? false : (saved.on !== false && d.off !== true) || saved.on === true
  });
}

/* =========================================================================
   أنواع واجبات بلا حدّ · جدولة داخل الخطة
   -------------------------------------------------------------------------
   الأنواع كانت أربعةً ثابتة، والمواصفات تضرب المثل بـ«مراجعة ١» و«مراجعة ٢»
   بجدولتين مختلفتين — فمراجعتان منفصلتان كانتا مستحيلتين، ويتعطّل معهما
   الارتباط بين الواجبات إذ يفترض وجودهما.

   والجدولة كانت في الإعدادات العامّة تسري على كلّ الطلاب، والمواصفات تنصّ
   أنها «داخل الخطة» — فطالبٌ متقدّم يحتاج حفظاً ستّة أيام ومبتدئ ثلاثة،
   ولا سبيل للتفريق.
   ========================================================================= */

/* نوع جديد: مفتاحٌ مولَّد لا يصطدم بالأربعة الأصلية */
window.hwAddType = function () {
  openModal("نوع واجب جديد", "يظهر في خطط الطلاب وشاشات المعلّم",
    `<div class="form-grid">
       <div class="field full"><label>الاسم <span class="req">*</span></label>
         <input id="ht_name" placeholder="مثال: مراجعة كبرى · تجويد · سرد"></div>
       <div class="field"><label>الوحدة</label>
         <select id="ht_unit">${HW_UNITS.map(u =>
           `<option value="${esc(u.k)}">${esc(u.h)}</option>`).join("")}</select></div>
       <div class="field"><label>المقدار</label>
         <input id="ht_qty" type="number" min="0" step="0.5" value="1" dir="ltr"></div>
     </div>
     ${noteCard("تُضبط أيامه وارتباطه بعد إضافته من جدول الأنواع.")}`,
    `<button class="btn btn-primary" onclick="window.hwAddTypeDo()">إضافة</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.hwAddTypeDo = function () {
  const name = (val("#ht_name") || "").trim();
  if (!name) { showToast("الاسم مطلوب", "warn"); return; }

  const s = DB.settings || (DB.settings = {});
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  if (!s.hwTypes) s.hwTypes = {};

  /* المفتاح مولَّد وثابت: الواجبات المحفوظة تحمله، فتغييره يقطعها عنه */
  const k = "hw" + Date.now().toString(36);

  s.hwTypes[k] = {
    h: name,
    unit: val("#ht_unit") || "وجه",
    qty: Number(val("#ht_qty")) || 1,
    days: [], order: 90, color: "#5abec1", on: true, custom: true
  };

  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => { if (ok === false) { cfgUndo(_snap); mount(); return false; } closeModal(); showToast("أُضيف «" + name + "»", "success"); mount(); return true; });
};

window.hwDelType = function (k) {
  const t = hwType(k);
  const used = (cur("assignments") || []).filter(a =>
    String(a.kind).indexOf(k) === 0).length;

  openModal("حذف نوع الواجب", t.h || k,
    noteCard(`سيُحذف من الأنواع ولن يُولَّد بعد اليوم.` +
      (used ? ` <strong>وله ${toArabicDigits(used)} واجباً مرصوداً</strong> — تبقى في السجل.` : "")),
    `<button class="btn btn-danger" onclick="window.hwDelTypeDo('${jsAttr(k)}')">حذف</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.hwDelTypeDo = function (k) {
  const s = DB.settings || {};
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  if (s.hwTypes && s.hwTypes[k]) delete s.hwTypes[k];
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => { if (ok === false) { cfgUndo(_snap); mount(); return false; } closeModal(); showToast("حُذف النوع", "success"); mount(); return true; });
};

/* =========================================================================
   الجدولة: الخطة تُرجَّح على العامّة
   ------------------------------------------------------------------------- */
function hwDaysFor(kind, plan) {
  /* أيامٌ في خطة الطالب لهذا النوع: تُرجَّح على إعداد النظام */
  const own = plan && plan.hwDays && plan.hwDays[kind];
  if (Array.isArray(own)) return own;          /* المصفوفة الفارغة قصدٌ: كلّ الأيام */
  return hwType(kind).days || [];
}

/* =========================================================================
   أيامُ الركن في المحرّك: جدولةُ خطة الطالب وحدَها
   -------------------------------------------------------------------------
   «الخطةُ الافتراضيةُ ليس بها جدولة»: بطاقةُ الطالب لا تضبط لكلّ ركنٍ
   أيّاماً، وكان المحرّكُ يرجع حينئذٍ إلى أيام النظام الافتراضية (الحفظُ
   السبت–الأربعاء) فيُسقط حفظَ الخميس ويقول «ليس يومَه في جدولة هذا
   الطالب» — وهو لم يُجدَوَل له شيء. فصار: ما ضُبط للركن في خطته
   (plan.hwDays) يُطاع كما كان، وإلّا فأيامُ دوام الطالب نفسِه، وإلّا
   فأيامُ الدراسة في النظام كلُّها. ولا يُحذف
   شيءٌ من إعدادات النظام ولا من hwDaysFor — تبقى للعرض والضبط.
   ========================================================================= */
function planPillarDays(kind, plan, studentId) {
  const own = plan && plan.hwDays && plan.hwDays[kind];
  if (Array.isArray(own)) return own;
  const sid = studentId != null ? studentId : (plan && plan.studentId);
  const st = (DB.students || []).find(x => String(x.id) === String(sid));
  const sd = (st && typeof stuDutyDays === "function") ? (stuDutyDays(st) || []) : [];
  if (sd.length) return sd;
  /* ولا أيامَ دوامٍ له: فأيامُ الدراسة في النظام كلُّها (جامعُ أيام الأنواع)
     — الركنُ يُولَّد في كلّ يوم دراسة، ولا يُولَّد في يومٍ لا دراسةَ فيه */
  const all = new Set();
  (hwTypes()).forEach(t => (t.days || []).forEach(d => all.add(d)));
  return [...all];
}

window.planDaysSet = function (planId, kind, day, on) {
  const p = (cur("plans") || []).find(x => String(x.id) === String(planId));
  if (!p) return;

  const _undo = objUndo(p);
  if (!p.hwDays) p.hwDays = {};
  const cur_ = Array.isArray(p.hwDays[kind]) ? p.hwDays[kind] : (hwType(kind).days || []);
  const set = new Set(cur_);
  if (on) set.add(day); else set.delete(day);
  p.hwDays[kind] = [...set];
  /* (٧٢٥) المرفوضُ يعود كما كان */
  return saveOrUndo("plans", p, _undo);
};

window.planDaysReset = function (planId, kind) {
  const p = (cur("plans") || []).find(x => String(x.id) === String(planId));
  if (!p || !p.hwDays) return;
  /* (٥٣٦) «عاد» بعد قبول الخادم — وإن رُفض تعود جدولةُ الطالب كما كانت */
  const _had = Object.prototype.hasOwnProperty.call(p.hwDays, kind), _prev = p.hwDays[kind];
  delete p.hwDays[kind];
  return Promise.resolve(persistSet("plans", p)).then(ok => {
    if (ok === false) { if (_had) p.hwDays[kind] = _prev; mount(); return false; }
    showToast("عاد إلى جدولة النظام", "success");
    mount();
    return true;
  });
};

/* لوحة جدولة الخطة — تُعرض في صفحة الخطة */
function planSchedulePanel(pl) {
  if (!pl) return "";

  return `<div class="card" style="margin-top:16px">
    <div class="fac-toolbar">
      <div><strong style="font-size:15px">جدولة واجبات هذا الطالب</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          أيامٌ تخصّه وحده — تُرجَّح على جدولة النظام</div></div>
    </div>

    <div style="padding:0 16px 16px">
      ${hwTypes().map(t => {
        const own = pl.hwDays && Array.isArray(pl.hwDays[t.k]);
        const days = new Set(hwDaysFor(t.k, pl));
        return `<div class="psch-row">
          <div class="psch-name">
            <span class="psch-dot" style="background:${esc(t.color || "#4bdee4")}"></span>
            <strong>${esc(t.h)}</strong>
            ${own ? `<button class="psch-reset"
              onclick="window.planDaysReset('${jsAttr(pl.id)}','${jsAttr(t.k)}')">
              خاصّ — عُد للنظام</button>` : `<span class="psch-inherit">من النظام</span>`}
          </div>
          <div class="hw-days">${WEEK_DAYS.map(d =>
            `<label class="hw-day${days.has(d) ? " on" : ""}">
              <input type="checkbox"${days.has(d) ? " checked" : ""}
                onchange="window.planDaysSet('${jsAttr(pl.id)}','${jsAttr(t.k)}','${jsAttr(d)}',this.checked);
                          this.closest('.hw-day').classList.toggle('on',this.checked)">
              <span>${esc(d.replace(/^ال/, "").slice(0, 3))}</span></label>`).join("")}</div>
        </div>`;
      }).join("")}
    </div>
  </div>`;
}

function hwTypes(includeOff) {
  const keys = HW_DEFAULTS.map(x => x.k);
  const extra = Object.keys((DB.settings || {}).hwTypes || {})
    .filter(k => keys.indexOf(k) === -1);
  /* وواجباتُ البرامج المضافة — لا تُولَّد إلّا لمن كُتبت له أيامُها */
  const fromPrg = prgCustomDutyKeys().filter(k => keys.indexOf(k) === -1 && extra.indexOf(k) === -1);
  return keys.concat(extra, fromPrg).map(hwType)
    .filter(t => includeOff || t.on)
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}

/* =========================================================================
   العلاقات بين الواجبات
   -------------------------------------------------------------------------
   المواصفات تذكر ثلاثاً:
     • الترتيب: واجبٌ يُقفل حتى يُسمَّع آخر (التلاوة تسبق الحفظ).
     • اللحاق: التثبيت يتحرّك خلف الحفظ بمسافة الدروس.
     • الارتباط بالنطاق: مراجعة تعود إلى أوّل نطاقها إذا بلغت آخره.
   ========================================================================= */
/* =========================================================================
   المنع البرمجي — الواجب الذي يسبق
   -------------------------------------------------------------------------
   المواصفات: «خيار برمجي يمنع المعلم من تسميع الحفظ الجديد للطالب إذا تبيّن
   أن الطالب لم ينجح أو لم يسمّع المراجعة القريبة المحدّدة له أولاً».

   وكان asgBlocked يُنادى في بناء الصفّ وحده: يُلوّن الواجب ويقول «يسبقه
   كذا» ولا يمنع رصده. فالمعلّم يرى التحذير ويضغط ويرصد.

   وأسوأ منه أنّ after لا يكتبه شيء في النظام كلّه — يُقرأ ولا يُضبط، فلا
   معلّم ولا إدارة تستطيع أن تقول «التلاوة تسبق الحفظ». البناء قائمٌ
   والمفتاح مفقود.
   ========================================================================= */

/* =========================================================================
   (٦٥٩) «لا يُفتح إلا بعد» و«يمنع ما بعده» في «واجبات البرنامج»
   -------------------------------------------------------------------------
   «إذا حدّدتُ ما يُفتح إلّا بعد التثبيت يكون النظام يطبّق»: تُحفظ في سجلّ
   البرنامج (duties) ولا يقرؤها الحارس — كان يقرأ after من أنواع الواجبات
   العامّة وحدها. فصار يقرأ واجباتِ برنامج الطالب: يُحبس الواجبُ ما دام
   شرطُه (needsId) أو مانعٌ قبله في الترتيب (blocks) مولَّداً لليوم ولم
   يُنجَز. مفاتيحُ البرنامج (review · tathbit) غيرُ مفاتيح الواجب (rev · fix).
   ========================================================================= */
const PRG_DUTY_ASG = { hifz: "hifz", review: "rev", tathbit: "fix" };
function prgDutyAsgKind(k) { return PRG_DUTY_ASG[String(k)] || String(k); }
function prgDutyKeyOf(asgKind) {
  const k = String(asgKind || "").replace("_makeup", "");
  const hit = Object.keys(PRG_DUTY_ASG).find(x => PRG_DUTY_ASG[x] === k);
  return hit || k;
}
function prgOfStudentPlan(studentId, planId) {
  const pl = (cur("plans") || []).find(x => (planId && String(x.id) === String(planId)) ||
    (String(x.studentId) === String(studentId) && x.superseded !== true));
  const st = (cur("students") || []).find(x => String(x.id) === String(studentId)) || {};
  const ps = cur("programs") || [];
  return (pl && pl.programId && ps.find(x => String(x.id) === String(pl.programId))) ||
         ps.find(x => String(x.name) === String((pl && pl.program) || st.program || "")) || null;
}
let PRG_GATE_GEN = false;
function prgDutyGate(a) {
  if (!a || !a.studentId || !a.date) return "";
  const pg = prgOfStudentPlan(a.studentId, a.planId);
  if (!pg || !Array.isArray(pg.duties) || !pg.duties.length) return "";
  const list = prgDutiesOf(pg);
  const dk = prgDutyKeyOf(a.kind);
  const me = list.find(d => String(d.k) === dk);
  if (!me) return "";
  const need = [];
  if (me.needsId) { const n = list.find(d => String(d.k) === String(me.needsId)); if (n) need.push(n); }
  list.forEach(d => { if (d.blocks && Number(d.order) < Number(me.order) && need.indexOf(d) < 0 &&
                          String(d.k) !== dk) need.push(d); });
  for (let i = 0; i < need.length; i++) {
    const nk = prgDutyAsgKind(need[i].k);
    let prev = asgFind(a.date, a.studentId, nk);
    if (!prev && typeof generateAssignments === "function" && !PRG_GATE_GEN) {
      PRG_GATE_GEN = true;
      try { prev = (generateAssignments(a.studentId, a.date) || []).find(x => x &&
              String(x.kind || "").replace("_makeup", "") === nk) || null; }
      catch (e) { prev = null; } finally { PRG_GATE_GEN = false; }
    }
    if (!prev) continue;                         /* لم يُولَّد له اليوم: لا يُحبس عليه */
    if (prev.status === "done" || prev.status === "excused") continue;
    return (need[i].name || nk) + (prev.status === "failed" ? " (دون الحدّ)" : "");
  }
  return "";
}
window.prgDutyGate = prgDutyGate;

/* هل يُمنع رصد هذا الواجب الآن؟ يُرجَع اسم ما يسبقه، أو "" */
let ASG_GATE_GEN = false;
function asgGate(a) {
  if (!a) return "";
  /* (٦٥٩) واجباتُ برنامج الطالب أوّلاً */
  const _pgG = prgDutyGate(a);
  if (_pgG) return _pgG;

  /* «التلاوة تسبق الحفظ» قاعدةُ الترتيب في خطة الطالب: كانت تُعرض وتُحفظ
     ولا يقرؤها الحارس، فتُطفأ ويبقى المنعُ قائماً. */
  const plG = (cur("plans") || []).find(x =>
    (a.planId && String(x.id) === String(a.planId)) ||
    String(x.studentId) === String(a.studentId));
  if (plG && !planRuleOn(plG.id, "tilawah")) return "";

  const kind = String(a.kind).replace("_makeup", "");
  const before = hwBlockedBy(kind);
  if (!before) return "";

  let prev = asgFind(a.date, a.studentId, before);
  /* (E11) والسابقُ المولَّدُ لليوم ولم يُحفظ بعد يحبس كذلك — كان asgFind يقرأ المحفوظ وحده،
     فيُسمَّع الحفظُ قبل مراجعةٍ ظاهرةٍ في الشاشة لم تُفتح بعد */
  if (!prev && typeof generateAssignments === "function" && a.date && !ASG_GATE_GEN) {
    ASG_GATE_GEN = true;
    try { prev = (generateAssignments(a.studentId, a.date) || []).find(x => x && String(x.kind || "").replace("_makeup", "") === before) || null; }
    catch (e) { prev = null; } finally { ASG_GATE_GEN = false; }
  }
  if (!prev) return "";                    /* لم يُولَّد له: لا يُحبس عليه */

  /* «لم ينجح أو لم يسمّع» — نصّ المواصفات: الرسوب كالترك */
  if (prev.status === "done") return "";
  if (prev.status === "excused") return "";   /* بعذرٍ: لا يُعاقَب بحبس غيره */

  const t = hwType(before);
  return (t.h || before) + (prev.status === "failed" ? " (دون الحدّ)" : "");
}

/* الحارس: يُنادى قبل كلّ إغلاقٍ ورصدٍ جزئيّ */
function asgGateCheck(a, silent) {
  const g = asgGate(a);
  if (!g) return false;

  /* الإدارة تتجاوز — قد يكون للتقديم عذرٌ لا يعرفه النظام */
  const r = meUser().role || "";
  if (r === "owner" || r === "admin" || isMgrRole(r)) return false;

  if (!silent) {
    showToast("يسبقه «" + g + "» — سمّعه أولاً", "warn");
  }
  return true;
}

function hwBlockedBy(k) {
  const t = hwType(k);
  return t.after ? String(t.after) : "";     /* مفتاح الواجب الذي يسبقه */
}

/* عدد دروس التثبيت لطالب: ما حدّده له المعلّم، وإلا الافتراضي */
/* دروسُ التثبيت من خطة مسجد الطالب عند الجميع */
fixLessonsFor = (function (orig) {
  return function (studentId) {
    const self = this, args = arguments;
    return planForStudent(studentId, () => orig.apply(self, args));
  };
})(fixLessonsFor);

function fixLessonsFor(studentId) {
  /* (٧٤٠) «عددُ أيام التثبيت يُقرأ من الإعدادات الفعلية لخطة الطالب»: كان يُقرأ أوّلاً fixLessons من
     أوّل خطةٍ تُوجد للطالب — وقالبُ الخطط يكتبه ٥ افتراضاً — فما يضبطه المعلّمُ أو الإدارةُ في بطاقة
     الطالب (tatCount، وإليه يكتب المستوى عددَه) لا يصل المحرّكَ أبداً لمن أُنشئت خطتُه من القالب:
     يُضبط يومان فيبقى التثبيتُ خمسة. فالترتيبُ الآن: عددُ بطاقة الطالب، ثمّ عددُ خطته الحاليّة
     (planOfStudent لا أوّلُ خطةٍ قديمة)، ثمّ ركنُ التثبيت في الخطة الافتراضية، ثمّ الافتراضيّ العام. */
  const st = (cur("students") || []).find(x => String(x.id) === String(studentId));
  const tc = st && st.plan ? Number(st.plan.tatCount) : NaN;
  if (isFinite(tc) && tc > 0) return tc;
  const pl = (planOfStudent(st || { id: studentId })) ||
             (cur("plans") || []).find(p => String(p.studentId) === String(studentId));
  const n = pl && pl.fixLessons != null ? Number(pl.fixLessons) : NaN;
  if (isFinite(n) && n > 0) return n;
  /* ثمّ ما ضُبط لركن التثبيت في الخطة الافتراضية — كان يُتخطّى إلى
     الافتراضيّ العام فلا أثر لعدد الدروس المضبوط. */
  const pv = defPillar("fix");
  const pn = pv ? Number(pv.lessons) : NaN;
  if (isFinite(pn) && pn > 0) return pn;
  const t = hwType("fix");
  return Number(t.lessonsDefault) || 5;
}

/* =========================================================================
   إعدادات المحرّك
   ========================================================================= */
function planEngineCfg(mid) {
  const s = cfgFor(mid);
  return {
    /* دون هذا الحدّ يرسب الواجب ويُعاد غداً ويُمنع التقدّم */
    redo: Number(s.hwRedoBelow) > 0 ? Number(s.hwRedoBelow) : 60,

    /* التعويض */
    onAbsence: s.hwOnAbsence || "double",   /* double | drop */
    onExcuse:  s.hwOnExcuse  || "exempt",   /* exempt | double */
    onPartial: s.hwOnPartial || "carry"     /* carry  | drop */
  };
}

/* «أ يسبقه ب» و«ب يسبقه أ»: قفلٌ متبادلٌ لا يفتحه شيء — يُرصد قبل الحفظ.
   تُتبَّع السلسلةُ من الهدف: إن عادت إلى الواجب نفسه فهي دائرة. */
function hwAfterCycle(k, target) {
  const seen = new Set([String(k)]);
  let cur2 = String(target || "");
  let guard = 0;
  while (cur2 && guard++ < 50) {
    if (seen.has(cur2)) return true;
    seen.add(cur2);
    cur2 = String(hwType(cur2).after || "");
  }
  return false;
}

window.hwCfgSet = function (k, field, value) {
  const s = DB.settings || (DB.settings = {});
  if (!s.hwTypes) s.hwTypes = {};
  if (!s.hwTypes[k]) s.hwTypes[k] = {};

  if (field === "days") {
    s.hwTypes[k].days = Array.isArray(value) ? value : daysToArray(value);
  } else if (field === "qty" || field === "order" || field === "lessonsDefault") {
    s.hwTypes[k][field] = Number(value) || 0;
  } else if (field === "on") {
    s.hwTypes[k].on = !!value;
    s.hwTypes[k].off = !value;
  } else if (field === "after") {
    const v = String(value || "");
    if (v && hwAfterCycle(k, v)) {
      showToast("«" + (hwType(v).h || v) + "» يسبقه هذا الواجب — فيقفل كلٌّ منهما الآخر", "warn");
      mount();
      return;
    }
    s.hwTypes[k].after = v;
  } else if (field === "critical" || field === "split") {
    /* المنطقيّ يُحفظ منطقياً: الفرع العامّ يجعله نصّاً، و String(false)
       تُعطي "false" وهي صادقة — فيُشغَّل الخيار ولا يُطفأ أبداً. */
    s.hwTypes[k][field] = !!value;
  } else if (field === "scopeFrom" || field === "scopeTo" ||
             field === "scopeFromA" || field === "scopeToA") {
    s.hwTypes[k][field] = Number(value) || 0;
  } else {
    s.hwTypes[k][field] = String(value || "");
  }
};

/* خياران لا ثلاثة: الواجب مرتبطٌ بواجبٍ أو بنطاق — لا بهما معاً،
   فاجتماعهما يجعل موضعه غامضاً. اختيار أحدهما يمحو الآخر. */
window.hwLinkMode = function (k, mode) {
  const s = DB.settings || (DB.settings = {});
  if (!s.hwTypes) s.hwTypes = {};
  if (!s.hwTypes[k]) s.hwTypes[k] = {};

  if (mode === "task") {
    const other = hwTypes(true).find(x => x.k !== k);
    s.hwTypes[k].loopOf = other ? other.k : "";
    delete s.hwTypes[k].scopeFrom; delete s.hwTypes[k].scopeTo;
  } else if (mode === "scope") {
    s.hwTypes[k].scopeFrom = 2;      /* البقرة */
    s.hwTypes[k].scopeTo = 5;        /* المائدة — مثال المواصفات */
    delete s.hwTypes[k].loopOf;
  } else {
    delete s.hwTypes[k].loopOf;
    delete s.hwTypes[k].scopeFrom; delete s.hwTypes[k].scopeTo;
  }
  mount();
};

window.hwCfgSave = function () {
  const s = DB.settings || {};
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => {
      showToast(ok === false ? "تعذّر الحفظ" : "حُفظت أنواع الواجبات",
                ok === false ? "warn" : "success");
      mount();
    });
};

window.hwCfgReset = function () {
  const s = DB.settings || (DB.settings = {});
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  delete s.hwTypes;
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => { if (ok === false) { cfgUndo(_snap); mount(); return false; } showToast("أُعيدت الأنواع الافتراضية", "success"); mount(); return true; });
};

window.hwDaysToggle = function (k, day, on) {
  const t = hwType(k);
  const set = new Set(t.days || []);
  if (on) set.add(day); else set.delete(day);
  window.hwCfgSet(k, "days", [...set]);
};

/* لوحة أنواع الواجبات */
function hwTypesPanel() {
  const rows = hwTypes(true).map(t => {
    const days = new Set(t.days || []);
    return `<tr${t.on ? "" : ' style="opacity:.5"'}>
      <td><strong>${esc(t.h)}</strong>
        <div class="muted" style="font-size:11px">${esc(t.k)}${t.core ? " · أساسي" : ""}</div></td>

      <!-- الترتيب: يُفرز به صفُّ اليوم — التلاوةُ ثمّ الحفظُ ثمّ التثبيت.
           كان يُقرأ في hwTypes ولا سبيل إلى ضبطه. -->
      <td><input type="number" min="0" max="99" value="${esc(Number(t.order) || 0)}" style="width:56px"
        onchange="window.hwCfgSet('${jsAttr(t.k)}','order',this.value); mount()"></td>

      <td><input value="${esc(t.h)}" style="width:110px"
        onchange="window.hwCfgSet('${jsAttr(t.k)}','h',this.value)"></td>

      <td><select onchange="window.hwCfgSet('${jsAttr(t.k)}','unit',this.value)">
        ${HW_UNITS.map(u => `<option value="${esc(u.k)}"${
          t.unit === u.k ? " selected" : ""}>${esc(u.h)}</option>`).join("")}</select></td>

      <td>${t.fromLessons
        ? `<span class="muted" style="font-size:11.5px">من آخر
            <input type="number" min="1" max="30" value="${esc(t.lessonsDefault || 5)}" style="width:52px"
              onchange="window.hwCfgSet('${jsAttr(t.k)}','lessonsDefault',this.value)"> دروس</span>`
        : `<input type="number" min="0" step="0.5" value="${esc(t.qty)}" style="width:72px"
            onchange="window.hwCfgSet('${jsAttr(t.k)}','qty',this.value)">`}</td>

      <td><div class="hw-days">${WEEK_DAYS.map(d =>
        `<label class="hw-day${days.has(d) ? " on" : ""}" title="${esc(d)}">
          <input type="checkbox"${days.has(d) ? " checked" : ""}
            onchange="window.hwDaysToggle('${jsAttr(t.k)}','${jsAttr(d)}',this.checked);
                      this.closest('.hw-day').classList.toggle('on',this.checked)">
          <span>${esc(d.replace(/^ال/, "").slice(0, 3))}</span></label>`).join("")}</div></td>

      <td><label class="switch"><input type="checkbox"${t.on ? " checked" : ""}
        onchange="window.hwCfgSet('${jsAttr(t.k)}','on',this.checked)">
        <span class="slider"></span></label></td>

      <!-- المواصفات: «عند إضافة الواجب يظهر له خياران: مرتبط بواجب آخر،
           أو مرتبط بنطاق ويختار سور النطاق» -->
      <td><select onchange="window.hwLinkMode('${jsAttr(t.k)}',this.value)">
        <option value=""${!t.loopOf && !t.scopeFrom ? " selected" : ""}>بلا ارتباط</option>
        <option value="task"${t.loopOf ? " selected" : ""}>مرتبط بواجب</option>
        <option value="scope"${t.scopeFrom ? " selected" : ""}>مرتبط بنطاق</option>
      </select>

      ${t.loopOf !== undefined && t.loopOf ? `<div style="margin-top:6px">
        <select onchange="window.hwCfgSet('${jsAttr(t.k)}','loopOf',this.value)">
          ${hwTypes(true).filter(x => x.k !== t.k).map(x =>
            `<option value="${esc(x.k)}"${t.loopOf === x.k ? " selected" : ""}>${
              esc(x.h)}</option>`).join("")}
        </select></div>` : ""}

      ${t.scopeFrom ? `<div class="hw-scope">
        <select data-surah="" data-val="${esc(t.scopeFrom)}"
          onchange="window.hwCfgSet('${jsAttr(t.k)}','scopeFrom',this.value)">
          ${(typeof QSURAHS !== "undefined" && QSURAHS ? QSURAHS : []).map(x =>
            `<option value="${x.i}"${Number(t.scopeFrom) === x.i ? " selected" : ""}>${
              esc(x.n)}</option>`).join("")}
        </select>
        <input type="number" min="1" max="286" style="width:56px" title="آية البداية"
          value="${esc(Number(t.scopeFromA) || 1)}"
          onchange="window.hwCfgSet('${jsAttr(t.k)}','scopeFromA',this.value)">
        <span>→</span>
        <select data-surah="" data-val="${esc(t.scopeTo)}"
          onchange="window.hwCfgSet('${jsAttr(t.k)}','scopeTo',this.value)">
          ${(typeof QSURAHS !== "undefined" && QSURAHS ? QSURAHS : []).map(x =>
            `<option value="${x.i}"${Number(t.scopeTo) === x.i ? " selected" : ""}>${
              esc(x.n)}</option>`).join("")}
        </select>
        <input type="number" min="0" max="286" style="width:56px" title="آية النهاية — صفرٌ يعني آخر السورة"
          value="${esc(Number(t.scopeToA) || 0)}"
          onchange="window.hwCfgSet('${jsAttr(t.k)}','scopeToA',this.value)">
        </div>` : ""}
      </td>

      <!-- الواجب المصيري: تركه يقفل حفظ الغد -->
      <td><label class="switch"><input type="checkbox"${t.critical ? " checked" : ""}
        onchange="window.hwCfgSet('${jsAttr(t.k)}','critical',this.checked); mount()">
        <span class="slider"></span></label></td>

      <!-- يقبل التقسيم على جلسات: يظهر للمعلّم زرّ + -->
      <td><label class="switch"><input type="checkbox"${t.split ? " checked" : ""}
        onchange="window.hwCfgSet('${jsAttr(t.k)}','split',this.checked)">
        <span class="slider"></span></label></td>

      <!-- يسبقه: لا يُرصد هذا حتى يُسمَّع ذاك. المفتاح كان يُقرأ ولا يُكتب -->
      <td><select onchange="window.hwCfgSet('${jsAttr(t.k)}','after',this.value)">
        <option value="">— لا شيء —</option>
        ${hwTypes(true).filter(x => x.k !== t.k).map(x =>
          `<option value="${esc(x.k)}"${t.after === x.k ? " selected" : ""}>${
            esc(x.h)}</option>`).join("")}
      </select></td>

      <td>${t.custom ? `<button class="row-btn cp-danger"
        onclick="window.hwDelType('${jsAttr(t.k)}')" title="حذف">${ic("trash", 14)}</button>`
        : `<span class="muted" style="font-size:11px">أساسي</span>`}</td>
    </tr>`;
  }).join("");

  return `<div class="card" style="margin-top:18px">
    <div class="fac-toolbar">
      <div><strong style="font-size:15px">أنواع الواجبات</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          اسم كل واجب ووحدة قياسه ومقداره وأيام جدولته في الأسبوع</div></div>
      <button class="fac-tbtn add" onclick="window.hwAddType()" title="نوع جديد"
        style="margin-inline-start:auto">+</button>
    </div>

    ${noteCard(`التثبيت لا مقدار ثابت له: يُشتقّ من آخر دروس الحفظ المنجزة،
      وعدد الدروس يحدّده المعلّم لكل طالب في خطته.`)}

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>الواجب</th><th title="ترتيبه في صفّ اليوم">الترتيب</th>
        <th>الاسم المعروض</th><th>الوحدة</th>
        <th>المقدار</th><th>أيام الأسبوع</th><th>مفعّل</th>
        <th>الارتباط</th><th title="تركه يقفل حفظ الغد">مصيري</th>
        <th title="يظهر للمعلّم زرّ + لتقسيمه">قابل للتقسيم</th>
        <th title="لا يُرصد حتى يُسمَّع ما قبله">يسبقه</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div></div>

    <div style="display:flex;gap:8px;padding:14px 16px">
      <button class="btn btn-primary btn-sm" onclick="window.hwCfgSave()">حفظ الأنواع</button>
      <button class="btn btn-ghost btn-sm" onclick="window.hwCfgReset()">القيم الافتراضية</button>
    </div>
  </div>`;
}

/* =========================================================================
   محرّك الخطط — التوليد والقواعد
   -------------------------------------------------------------------------
   الواجب يُولَّد ولا يُكتب: لكلّ طالبٍ في كل يوم دوامٍ واجباتٌ تُشتقّ من
   خطته وجدولة نوعها واتجاه برنامجه. ومعرّفه ثابت (تاريخ + طالب + نوع) فلا
   يتضاعف مهما أُعيد التوليد.

   والقواعد الأربع التي كانت نصوصاً معروضة في صفحة الخطة صارت تعمل:
     • التثبيت يُشتقّ من آخر دروس الحفظ المنجزة، بعددٍ يحدّده المعلّم.
     • الرسوب دون ٦٠٪ يعيد الواجب غداً ويمنع التقدّم.
     • الغياب يضاعف واجب الغد، والاستئذان يُعفي، والناقص يُرحَّل.
     • واجبٌ سابقٌ لم يُسمَّع يقفل ما بعده.
   ========================================================================= */

/* =========================================================================
   عرض واجبات اليوم
   ========================================================================= */
const ASG_TINT = { pending: "b-amber", done: "b-green", failed: "b-red",
                   missed: "b-gray", excused: "b-blue" };
const ASG_TEXT = { pending: "بانتظار التسميع", done: "أُنجز", failed: "دون الحدّ",
                   missed: "فات", excused: "بعذر" };

/* بطاقة واجبات طالبٍ في يوم — تُعرض للمعلّم وللطالب */
/* =========================================================================
   واجب يدوي لعدّة طلاب
   -------------------------------------------------------------------------
   المحرّك يولّد واجبات اليوم من الخطة والجدولة، وذلك يكفي اليوم المعتاد.
   لكنّ المواصفات تتيح «إضافة نوع واجب إضافي للطالب اليوم خارج نطاق خطته
   الأساسية» — تلاوةٌ استثنائية أو مراجعةٌ قبل اختبار أو سردُ سورة.

   وإعطاؤه لطالبٍ واحد في المرة يعني عشرين نقرةً لحلقةٍ واحدة، فالإسناد هنا
   لمجموعةٍ دفعةً واحدة، ولكلّ طالبٍ واجبه المستقلّ يُسمَّع ويُقيَّم وحده.
   ========================================================================= */

const MANU = { kind: "", qty: 1, unit: "وجه", date: "", note: "",
               fromS: 0, fromA: 1, toS: 0, toA: 0,
               /* اتجاهُ المراجعة في هذه النافذة: الفراغُ يعني «كما في خطته» */
               dir: "",
               circle: "", q: "", picked: {}, sameRange: true };

window.manuSet = function (k, v) {
  MANU[k] = (k === "qty" || k === "fromS" || k === "fromA" || k === "toS" || k === "toA")
    ? (Number(v) || 0) : String(v || "");
  if (k === "circle" || k === "q") manuRender();
};

window.manuPick = function (id, on) { MANU.picked[String(id)] = !!on; };

window.manuAll = function (on) {
  manuCandidates().forEach(s => { MANU.picked[String(s.id)] = !!on; });
  manuRender();
};

window.manuToggleRange = function (on) { MANU.sameRange = !!on; manuRender(); };

function manuCandidates() {
  let list = (cur("students") || []).filter(s => s && s.status !== "متوقف");
  if (MANU.circle) {
    list = list.filter(s => String(s.circleId) === String(MANU.circle) ||
                            String(s.circle) === String(MANU.circle));
  }
  if (MANU.q) list = list.filter(s => String(s.name || "").indexOf(MANU.q) > -1);
  return list;
}

window.manuAssign = function (preCircle) {
  const types = hwTypes(true);
  MANU.kind = MANU.kind || (types[0] && types[0].k) || "hifz";
  MANU.date = MANU.date || attDate();
  if (preCircle != null) MANU.circle = String(preCircle);
  MANU.picked = {};
  manuRender();
};

window.manuRefresh = function () {
  const t = hwType(MANU.kind);
  if (t) { MANU.qty = Number(t.qty) || 1; MANU.unit = t.unit || "وجه"; }
  manuRender();
};

function manuRender() {
  const types = hwTypes(true);
  const t = hwType(MANU.kind) || types[0] || { h: "واجب" };
  const cands = manuCandidates();
  const n = cands.filter(s => MANU.picked[String(s.id)]).length;
  const circles = cur("circles") || [];
  const surahs = typeof QSURAHS !== "undefined" && QSURAHS ? QSURAHS : [];

  const rows = cands.map(s => {
    const has = (cur("assignments") || []).some(a =>
      String(a.studentId) === String(s.id) &&
      String(a.date) === String(MANU.date) &&
      String(a.kind).indexOf(MANU.kind) === 0);
    return `<tr>
      <td class="pt-check"><label class="switch">
        <input type="checkbox"${MANU.picked[String(s.id)] ? " checked" : ""}
          onchange="window.manuPick('${jsAttr(s.id)}',this.checked)">
        <span class="slider"></span></label></td>
      <td><strong>${esc(s.name || "—")}</strong></td>
      <td class="muted">${esc(s.circle || "—")}</td>
      <td>${has ? `<span class="pt-badge off">له ${esc(t.h)} اليوم</span>`
                : '<span class="muted">—</span>'}</td>
    </tr>`;
  }).join("");

  const surahOpts = sel => surahs.map(x =>
    `<option value="${x.i}"${Number(sel) === x.i ? " selected" : ""}>${esc(x.n)}</option>`).join("");

  openModal("واجب لعدّة طلاب", "واجبٌ إضافيّ خارج الجدولة — لكلّ طالبٍ نسخته",
    `<div class="form-grid">
       <div class="field"><label>نوع الواجب</label>
         <select onchange="window.manuSet('kind',this.value); window.manuRefresh()">
           ${types.map(x => `<option value="${esc(x.k)}"${
             MANU.kind === x.k ? " selected" : ""}>${esc(x.h)}</option>`).join("")}
         </select></div>

       <div class="field"><label>اليوم</label>
         <input type="date" value="${esc(MANU.date)}"
           onchange="window.manuSet('date',this.value)"></div>

       <div class="field"><label>المقدار</label>
         <input type="number" min="0" step="0.5" value="${esc(MANU.qty)}" dir="ltr"
           onchange="window.manuSet('qty',this.value)"></div>

       <div class="field"><label>الوحدة</label>
         <select onchange="window.manuSet('unit',this.value)">
           ${HW_UNITS.map(u => `<option value="${esc(u.k)}"${
             MANU.unit === u.k ? " selected" : ""}>${esc(u.h)}</option>`).join("")}
         </select></div>

       <!-- اتجاهُ المراجعة: لركن المراجعة والتلاوة وحدَهما، و«كما في خطته»
            يُبقي اختيارَ الخطة (plan.revDirection) على حاله -->
       ${(MANU.kind === "rev" || MANU.kind === "tilawah") ? `
       <div class="field"><label>اتجاه المراجعة</label>
         <select onchange="window.manuSet('dir',this.value)">
           <option value=""${MANU.dir ? "" : " selected"}>كما في خطته</option>
           <option value="من الفاتحة"${MANU.dir === "من الفاتحة" ? " selected" : ""
             }>من الفاتحة إلى الناس</option>
           <option value="من الناس"${MANU.dir === "من الناس" ? " selected" : ""
             }>من الناس إلى الفاتحة</option>
         </select></div>` : ""}
     </div>

     <label class="manu-same">
       <input type="checkbox"${MANU.sameRange ? " checked" : ""}
         onchange="window.manuToggleRange(this.checked)">
       <span>الموضع نفسه للجميع</span>
       <small>أطفئه ليبدأ كلٌّ من حيث انتهى في خطته</small>
     </label>

     ${MANU.sameRange && surahs.length ? `<div class="form-grid">
       <div class="field"><label>من سورة</label>
         <select onchange="window.manuSet('fromS',this.value)">
           <option value="0">— اختر —</option>${surahOpts(MANU.fromS)}</select></div>
       <div class="field"><label>من آية</label>
         <input type="number" min="1" value="${esc(MANU.fromA || 1)}" dir="ltr"
           onchange="window.manuSet('fromA',this.value)"></div>
       <div class="field"><label>إلى سورة</label>
         <select onchange="window.manuSet('toS',this.value)">
           <option value="0">— تُحسب من المقدار —</option>${surahOpts(MANU.toS)}</select></div>
       <div class="field"><label>إلى آية</label>
         <input type="number" min="0" value="${esc(MANU.toA || "")}" dir="ltr"
           placeholder="تلقائي" onchange="window.manuSet('toA',this.value)"></div>
     </div>` : ""}

     <div class="form-grid">
       <div class="field full"><label>ملاحظة</label>
         <input value="${esc(MANU.note)}" placeholder="تظهر للطالب — اختياري"
           onchange="window.manuSet('note',this.value)"></div>
       <div class="field"><label>تصفية بالحلقة</label>
         <select onchange="window.manuSet('circle',this.value)">
           <option value="">كل الحلقات</option>
           ${circles.map(c => `<option value="${esc(c.id)}"${
             MANU.circle === String(c.id) ? " selected" : ""}>${esc(c.name)}</option>`).join("")}
         </select></div>
       <div class="field"><label>بحث</label>
         <input value="${esc(MANU.q)}" placeholder="اسم الطالب"
           oninput="window.manuSet('q',this.value)"></div>
     </div>

     <div style="display:flex;gap:8px;margin:10px 0;align-items:center">
       <button class="btn btn-ghost btn-sm" onclick="window.manuAll(true)">تحديد الكل</button>
       <button class="btn btn-ghost btn-sm" onclick="window.manuAll(false)">إلغاء الكل</button>
       <span class="muted" style="margin-inline-start:auto;font-size:12.5px">
         ${toArabicDigits(n)} من ${toArabicDigits(cands.length)}</span>
     </div>

     <div class="pt-wrap" style="max-height:280px;overflow:auto">
       <table class="ptable"><thead><tr><th></th><th>الطالب</th>
         <th>الحلقة</th><th>اليوم</th></tr></thead>
         <tbody>${rows || '<tr><td colspan="4" class="muted" style="text-align:center;padding:20px">لا طلاب</td></tr>'}</tbody>
       </table></div>`,

    `<button class="btn btn-primary" onclick="window.manuAssignDo()">
       إسناد لـ${toArabicDigits(n)} طالباً</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}

window.manuAssignDo = function () {
  const ids = Object.keys(MANU.picked).filter(k => MANU.picked[k]);
  if (!ids.length) { showToast("لم تحدّد طلاباً", "warn"); return; }

  const t = hwType(MANU.kind);
  const d = MANU.date || attDate();
  let made = 0, skipped = 0;
  const items = [];

  if (!Array.isArray(DB.assignments)) DB.assignments = [];

  ids.forEach((sid, i) => {
    const st = (cur("students") || []).find(x => String(x.id) === String(sid));
    if (!st) return;

    /* نسخةٌ ثانية من النوع نفسه في اليوم نفسه: تُتخطّى ويُقال العدد */
    const dup = (cur("assignments") || []).some(a =>
      String(a.studentId) === String(sid) && String(a.date) === String(d) &&
      String(a.kind) === String(MANU.kind) && a.manual);
    if (dup) { skipped++; return; }

    /* معرّف مستقلّ عن المولَّد: الواجب اليدوي يُضاف ولا يستبدل ما جدولته
       الخطة — قد يكون للطالب حفظٌ مجدول وسردٌ استثنائي في اليوم نفسه. */
    const id = "as_" + d + "_" + sid + "_" + MANU.kind + "_m" + Date.now() + i;
    const plan = (cur("plans") || []).find(p => String(p.studentId) === String(sid));

    const rec = {
      id, date: d,
      studentId: String(sid), student: st.name || "",
      circleId: st.circleId || "", planId: plan ? plan.id : "",
      kind: MANU.kind, kindName: t ? t.h : MANU.kind,
      unit: MANU.unit, qty: Number(MANU.qty) || 0,
      status: "pending", score: null,
      manual: true,
      by: meUser().name || "",
      note: MANU.note || "واجب إضافي",
      /* =================================================================
         «اجعل اتجاه المراجعة مستقلًّا عن اتجاه الحفظ»
         -----------------------------------------------------------------
         كان اتجاهُ كلّ واجبٍ يُؤخذ من plan.direction — وهو اتجاهُ الحفظ —
         فيرث واجبُ المراجعة جهةَ الحفظ وإن كانت خطتُه تقول غيرَها.
         فصار يُقرأ بالقارئ الذي يعرف الأركان (planDirOf): المراجعةُ
         والتلاوةُ من plan.revDirection إن ضُبط، وما سواهما من اتجاه
         الخطة كما كان. وما اختاره المعلّمُ في هذه النافذة يعلو عليهما.
         ================================================================= */
      direction: MANU.dir
        ? spDirKey(MANU.dir)
        : (plan && typeof planDirOf === "function"
            ? planDirOf(plan, MANU.kind)
            : (plan ? dirOf(plan.direction) : "forward")),
      termId: activeTermId(),
      ts: Date.now()
    };

    if (MANU.sameRange && MANU.fromS) {
      rec.fromS = MANU.fromS; rec.fromA = MANU.fromA || 1;
      if (MANU.toS) { rec.toS = MANU.toS; rec.toA = MANU.toA || 0; }
    } else {
      /* كلٌّ من حيث انتهى: آخر ما سُمّع من نوعه، وإلا موضع خطته */
      const last = (cur("assignments") || [])
        .filter(a => String(a.studentId) === String(sid) &&
                     String(a.kind).indexOf(MANU.kind) === 0 &&
                     a.status === "done" && a.toS)
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
      /* التقدّم بالاتجاه: الجمع تصاعدٌ دائماً فتفترق المراجعة عن الحفظ */
      if (last) { const nx = stepFrom(last.toS, last.toA, rec.direction);
                  rec.fromS = nx.s; rec.fromA = nx.a; }
      /* =================================================================
         «لا تجعل المراجعةَ ترث موضعَ الحفظ الجديد»
         -----------------------------------------------------------------
         كان المرجعُ عند غياب سابقةٍ هو plan.hifzFromS دائماً، فيبتدئ
         واجبُ المراجعة من موضع الحفظ — وهو ما يحذّر منه الطلب صراحةً.
         فصار لكلّ ركنٍ مبتدؤه: المراجعةُ والتلاوةُ من plan.revFromS وهو
         الحقلُ الذي يقرؤه المولّدُ نفسُه، فإن لم يُضبط فمن بداية ركنه في
         الخطة الافتراضية، فإن غابت فمن موضع الحفظ كما كان.
         ================================================================= */
      else {
        const kb = String(MANU.kind || "").replace("_makeup", "");
        const isR = kb === "rev" || kb === "tilawah";
        const ps = planForStudent(sid, () => pillarStartOf(kb));
        if (isR && plan && Number(plan.revFromS) > 0) {
          rec.fromS = Number(plan.revFromS); rec.fromA = Number(plan.revFromA) || 1;
        } else if (isR && ps > 0) {
          rec.fromS = ps; rec.fromA = planForStudent(sid, () => pillarStartAyahOf(kb)) || 1;
        } else if (plan && plan.hifzFromS) {
          rec.fromS = plan.hifzFromS; rec.fromA = plan.hifzFromA || 1;
        }
      }
    }

    DB.assignments.push(rec);
    items.push([rec, () => { const k = DB.assignments.indexOf(rec); if (k > -1) DB.assignments.splice(k, 1); }]);
  });

  /* (٦٠٠) «أُسند» بعد قبول الخادم — وما رُفض يخرج من الذاكرة وتبقى النافذة */
  return saveManyOrUndo("assignments", items).then(res => {
    made = res.ok;
    /* النهايات تُترجم من جدول المصحف لمن لم تُحدَّد نهايته */
    try {
      if (window.fillAsgRanges && made) {
        window.fillAsgRanges((cur("assignments") || []).filter(a => a.manual && a.date === d));
      }
    } catch (e) {}
    if (res.bad) { mount(); return false; }

    closeModal();
    showToast("أُسند الواجب لـ" + toArabicDigits(made) + " طالباً" +
              (skipped ? " · تُخطّي " + toArabicDigits(skipped) + " له مثله" : ""), "success");
    mount();
    return true;
  });
};

/* حذف واجبٍ يدويّ — المولَّد لا يُحذف، إذ يُعاد توليده */
window.asgDelete = function (id) {
  const a = (cur("assignments") || []).find(x => String(x.id) === String(id));
  if (!a) return;

  openModal("حذف الواجب", a.student || "",
    noteCard(`سيُحذف <strong>${esc(a.kindName || a.kind)}</strong> من واجبات
      ${esc(a.date)}.` + (a.status === "done"
        ? " <strong>وقد سُمِّع بالفعل</strong> — تسميعه المرصود يبقى في سجله." : "")),
    `<button class="btn btn-danger" onclick="window.asgDeleteDo('${jsAttr(id)}')">حذف</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.asgDeleteDo = function (id) {
  const i = (DB.assignments || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.assignments.splice(i, 1); persistDelete("assignments", id); }
  closeModal();
  showToast("حُذف الواجب", "success");
  mount();
};

/* =========================================================================
   تقسيم الواجب على أكثر من جلسة
   -------------------------------------------------------------------------
   المواصفات: «إمكانية تقسيم الطالب لمراجعته في أكثر من جلسة (وجود علامة +
   عند المعلم)».

   وكان الواجب يُغلق بأول تسميع مهما نقص: من طُلبت منه أربعة أوجه فسمّع
   وجهين أُغلق واجبه ناقصاً، ورُحّل الفارق تعويضاً لليوم التالي — وهو لم
   يتخلّف، إنما قسّم مراجعته كما تقتضي الحلقة.

   الآن: التسميع الجزئي يُبقي الواجب مفتوحاً، ويُسجَّل ما سُمّع في جلساته.
   يُغلق حين يكتمل المقدار، أو حين يقرّر المعلّم إغلاقه بما تحقّق.
   ========================================================================= */

/* الجلسات المرصودة على واجب */
function asgParts(a) {
  return Array.isArray(a && a.parts) ? a.parts : [];
}

function asgDoneQty(a) {
  return asgParts(a).reduce((n, p) => n + (Number(p.qty) || 0), 0);
}

function asgRemain(a) {
  return Math.max(0, (Number(a && a.qty) || 0) - asgDoneQty(a));
}

/* هل يقبل هذا الواجب التقسيم؟ يُضبط في نوعه */
function asgSplittable(a) {
  if (!a) return false;
  const t = hwType(String(a.kind).replace("_makeup", ""));
  return t && t.split === true;
}

/* =========================================================================
   رصد جلسة جزئية
   ========================================================================= */
window.asgPart = function (asgIdStr) {
  const a = (cur("assignments") || []).find(x => String(x.id) === String(asgIdStr));
  if (!a) return;

  const done = asgDoneQty(a);
  const left = asgRemain(a);
  const parts = asgParts(a);

  openModal("جلسة من " + (a.kindName || "الواجب"), a.student || "",
    `<input type="hidden" id="pt_id" value="${esc(a.id)}">

     <div class="part-sum">
       <div><b>${toArabicDigits(a.qty || 0)}</b><span>المطلوب</span></div>
       <div><b>${toArabicDigits(done)}</b><span>سُمّع</span></div>
       <div class="${left ? "left" : "ok"}"><b>${toArabicDigits(left)}</b><span>الباقي</span></div>
     </div>

     ${parts.length ? `<div class="part-log">
       ${parts.map((p, i) => `<div class="part-row">
         <span>الجلسة ${toArabicDigits(i + 1)}</span>
         <strong>${toArabicDigits(p.qty)} ${esc(a.unit || "وجه")}</strong>
         <small>${esc(p.date || "")}${p.score != null
           ? " · " + toArabicDigits(p.score) + "٪" : ""}</small>
         <button class="row-btn cp-danger" onclick="window.asgPartDrop('${jsAttr(a.id)}',${i})"
           title="حذف">${ic("x", 13)}</button>
       </div>`).join("")}
     </div>` : ""}

     <div class="form-grid" style="margin-top:12px">
       <div class="field"><label>ما سُمّع الآن</label>
         <input id="pt_qty" type="number" min="0.5" step="0.5" dir="ltr"
           value="${esc(left || a.qty || 1)}"></div>
       <div class="field"><label>التقييم ٪</label>
         <input id="pt_score" type="number" min="0" max="100" dir="ltr" placeholder="اختياري"></div>
       <div class="field full"><label>ملاحظة</label>
         <input id="pt_note" placeholder="اختياري"></div>
     </div>

     ${noteCard(`إن بقي شيءٌ من المقدار ظلّ الواجب مفتوحاً لجلسةٍ أخرى، ولم
       يُحتسب على الطالب تخلّفٌ ولا تعويض.`)}`,

    `<button class="btn btn-primary" onclick="window.asgPartDo(false)">حفظ الجلسة</button>
     ${left ? `<button class="btn btn-ghost" onclick="window.asgPartDo(true)">
       حفظ وإغلاق بما تحقّق</button>` : ""}
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.asgPartDo = function (closeIt) {
  const a = (cur("assignments") || []).find(x => String(x.id) === String(val("#pt_id")));
  if (!a) return;

  if (asgGateCheck(a)) return;

  const qty = Number(val("#pt_qty"));
  if (!isFinite(qty) || qty <= 0) { showToast("اكتب ما سُمّع", "warn"); return; }

  const scoreRaw = val("#pt_score");
  const score = scoreRaw === "" ? null : Math.max(0, Math.min(100, Number(scoreRaw)));

  /* (٥٩٦) الجلسةُ تُحفظ أوّلاً؛ فإن رفضها الخادمُ عاد الواجبُ كما كان ولم يُغلق،
     وبقيت النافذةُ بأرقامها — ولا يُعلن «سُجّلت/اكتمل» */
  const _snap = JSON.parse(JSON.stringify(a));
  if (!Array.isArray(a.parts)) a.parts = [];
  a.parts.push({
    qty, score,
    note: val("#pt_note") || "",
    date: attDate(),
    by: meUser().name || "",
    ts: Date.now()
  });

  const done = asgDoneQty(a);
  const left = asgRemain(a);

  a.doneQty = done;
  a.shortQty = left;

  let _close = false, _closeAvg = null;
  if (left <= 0 || closeIt) {
    /* المتوسّط المرجَّح بالمقدار: جلسةٌ من ثلاثة أوجه أثقل من نصف وجه */
    const scored = a.parts.filter(p => p.score != null);
    const avg = scored.length
      ? Math.round(scored.reduce((n, p) => n + p.score * (Number(p.qty) || 1), 0) /
                   scored.reduce((n, p) => n + (Number(p.qty) || 1), 0))
      : null;

    /* الإغلاق بما تحقّق: يُسوّى فلا يولّد تعويضاً — قسّم ولم يتخلّف */
    if (left > 0) { a.settled = true; a.closedShort = true; }
    _closeAvg = avg; _close = true;
  }

  return saveOrUndo("assignments", a, () => recRestore(a, _snap)).then(ok => {
    if (!ok) return false;
    if (_close) window.asgClose(a.id, _closeAvg);
    closeModal();
    showToast(left > 0 && !closeIt
      ? "سُجّلت الجلسة — بقي " + toArabicDigits(left) + " " + (a.unit || "وجه")
      : "اكتمل الواجب", "success");
    mount();
    return true;
  });
};

window.asgPartDrop = function (asgIdStr, i) {
  if (!needDelOk("هذا الجزء من الواجب",
    function () { window.asgPartDrop(asgIdStr, i); })) return;
  const a = (cur("assignments") || []).find(x => String(x.id) === String(asgIdStr));
  if (!a || !Array.isArray(a.parts)) return;
  a.parts.splice(i, 1);
  a.doneQty = asgDoneQty(a);
  a.shortQty = asgRemain(a);
  persistSet("assignments", a);
  window.asgPart(asgIdStr);      /* تُعاد النافذة بحالتها الجديدة */
};

/* =========================================================================
   حساب النصاب · المقرأة (التسميع عن بُعد)
   -------------------------------------------------------------------------
   النصاب — المواصفات: «كيفية حساب الأوجه إذا انتهى من نصابه (أنجز ١٥ ووصل
   لحفظه وبقي له ٥ أوجه من المراجعة)».

   أي: للطالب نصابٌ يوميّ أو أسبوعيّ من الأوجه موزّعٌ على أنواع الواجبات.
   وقد يُتمّ حفظه ويبقى عليه مراجعة، فيُعرف ما أنجز وما بقي لكلّ نوع لا
   مجموعاً واحداً يُخفي الفرق.

   المقرأة — المواصفات: «تفعيل التسميع عن بُعد: زر يتيح لإدارة المسجد تفعيل
   ميزة الغرف الافتراضية (تكامل مع زوم/قوقل ميت)، وظهور زر الدخول المباشر
   في لوحة طالبهم».
   ========================================================================= */

/* ---------------------------------------------------------------
   النصاب
   --------------------------------------------------------------- */
function quotaCfg(plan) {
  if (!plan) return null;

  /* النصاب من الخطة، وإلا من مجموع مقادير أنواع الواجبات المجدولة */
  const own = Number(plan.quota) || 0;
  const period = plan.quotaPeriod === "week" ? "week" : "day";

  if (own > 0) return { total: own, period, unit: plan.quotaUnit || "وجه" };

  const sum = hwTypes().reduce((n, t) => n + (Number(t.qty) || 0), 0);
  return sum > 0 ? { total: sum, period: "day", unit: "وجه", derived: true } : null;
}

/* مدى الفترة المحسوبة */
function quotaRange(period, dateISO) {
  const d = dateISO || attDate();
  if (period !== "week") return { from: d, to: d };

  const dt = new Date(d + "T00:00:00");
  const back = dt.getDay() === 6 ? 0 : dt.getDay() + 1;   /* الأسبوع يبدأ السبت */
  const from = new Date(dt); from.setDate(dt.getDate() - back);
  const to = new Date(from); to.setDate(from.getDate() + 6);
  /* (N2) بالتاريخ المحلّيّ: toISOString بتوقيت غرينتش كانت تُرجع كلَّ يومٍ يوماً شرقَ غرينتش،
     فيبدأ أسبوعُ النصاب الجمعةَ وينتهي الخميس */
  const loc = x => new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return { from: loc(from), to: loc(to) };
}

/* المنجز والباقي — لكلّ نوعٍ على حدة */
function quotaState(studentId, dateISO) {
  const plan = (cur("plans") || []).find(p => String(p.studentId) === String(studentId));
  /* السردُ بلا مقدار (٤٦٤): كان النصابُ يأخذ لكلّ نوعٍ لا واجبَ له مقدارَه الافتراضيّ،
     فيُعرض لطالب السرد «حفظ ٠/١ · مراجعة ٠/٢» — نصابٌ ليس من برنامجه */
  if (plan && typeof planIsSard === "function" && planIsSard(plan)) return null;
  const cfg = quotaCfg(plan);
  if (!cfg) return null;

  const r = quotaRange(cfg.period, dateISO);
  const mine = asgTermOf(studentId).filter(a =>
    String(a.date) >= r.from && String(a.date) <= r.to);
  /* (C14) المقدارُ الافتراضيّ للنوع بديلٌ عن واجباتٍ لم تُولَّد بعد — يصحّ لمدىً فيه اليومُ أو ما
     بعده. أمّا مدىً مضى كلُّه بلا واجبات فلم يُطلب فيه شيء: كان يُعرض نصابٌ مطلوبٌ و٠٪ ليومٍ
     لا واجبَ فيه (إجازةٌ أو يومٌ ليس من أيّام خطته) */
  const _fb = String(r.to) >= (todayISO());

  const byKind = {};
  hwTypes().forEach(t => {
    const list = mine.filter(a => String(a.kind).indexOf(t.k) === 0);
    /* المنجز: ما سُمّع فعلاً — الجلسات الجزئية تُحسب بمقدارها */
    const done = list.reduce((n, a) => {
      /* (E12) المنجَزُ بالمعيار الواحد asgDone كعلامات الحلقة */
      if (typeof asgDone === "function" ? asgDone(a) : a.status === "done") return n + (Number(a.doneQty) || Number(a.qty) || 0);
      return n + (Number(a.doneQty) || 0);        /* جلساتٌ جزئية على واجبٍ مفتوح */
    }, 0);
    const need = list.reduce((n, a) => n + (Number(a.qty) || 0), 0) || (_fb ? Number(t.qty) || 0 : 0);

    if (!need && !done) return;
    byKind[t.k] = { h: t.h, unit: t.unit || cfg.unit, need, done,
                    left: Math.max(0, need - done), color: t.color };
  });

  const totalNeed = Object.keys(byKind).reduce((n, k) => n + byKind[k].need, 0) || (_fb ? cfg.total : 0);
  const totalDone = Object.keys(byKind).reduce((n, k) => n + byKind[k].done, 0);

  return {
    period: cfg.period, unit: cfg.unit, from: r.from, to: r.to,
    need: totalNeed, done: totalDone,
    left: Math.max(0, totalNeed - totalDone),
    pct: totalNeed ? Math.min(100, Math.round(totalDone * 100 / totalNeed)) : 0,
    byKind,
    /* «أتمّ حفظه وبقيت مراجعته»: يُعرف من أيّ نوعٍ بقي */
    remaining: Object.keys(byKind).filter(k => byKind[k].left > 0)
                     .map(k => byKind[k].h + " " + toArabicDigits(byKind[k].left) +
                               " " + byKind[k].unit)
  };
}

/* بطاقة النصاب — تُعرض للطالب وللمعلّم */
function quotaCard(studentId, dateISO) {
  const q = quotaState(studentId, dateISO);
  if (!q || !q.need) return "";

  const bars = Object.keys(q.byKind).map(k => {
    const x = q.byKind[k];
    const p = x.need ? Math.min(100, Math.round(x.done * 100 / x.need)) : 0;
    return `<div class="qta-row">
      <span class="qta-name" style="border-color:${esc(x.color || "#4bdee4")}">${esc(x.h)}</span>
      <div class="qta-bar"><i style="width:${p}%;background:${esc(x.color || "#4bdee4")}"></i></div>
      <span class="qta-n">${toArabicDigits(x.done)}/${toArabicDigits(x.need)}</span>
    </div>`;
  }).join("");

  return `<div class="qta">
    <div class="qta-head">
      <strong>نصاب ${q.period === "week" ? "الأسبوع" : "اليوم"}</strong>
      <span class="${q.left ? "" : "ok"}">${toArabicDigits(q.done)} من ${
        toArabicDigits(q.need)} ${esc(q.unit)}${q.left ? "" : " — اكتمل"}</span>
    </div>
    ${bars}
    ${q.remaining.length
      ? `<div class="qta-left">بقي: ${esc(q.remaining.join(" · "))}</div>` : ""}
  </div>`;
}

/* ---------------------------------------------------------------
   المقرأة — التسميع عن بُعد
   --------------------------------------------------------------- */
/* =========================================================================
   وضع كبار السن
   -------------------------------------------------------------------------
   المواصفات تعدّه في «أمور أخرى مهمة»: «وضع المقرأة بالنسبة لكبار السن».

   والمقرأة بُنيت للجميع سواء. وكبار السنّ يختلفون في أمرين: خطٌّ أكبر
   وأزرارٌ أوسع تُقرأ وتُضغط بلا عناء، وواجبٌ لا يُحاسَبون عليه بالتأخير
   والإعادة كما يُحاسَب الصغار — فمن جاء يقرأ في آخر عمره لا يُقفل عليه
   حفظُه لأنه لم يسمّع مراجعة أمس.
   ========================================================================= */

/* الطالب في وضع كبار السن: بعلامةٍ في ملفّه، أو بعمرٍ يتجاوز الحدّ */
function isElder(st) {
  if (!st) return false;
  if (st.elderly === true) return true;
  if (st.elderly === false) return false;          /* استثناءٌ صريح */

  const cfg = Number((DB.settings || {}).elderlyAge) || 0;
  if (!cfg || !st.birth) return false;
  try {
    const age = ageFromBirth(st.birth);
    return age != null && age >= cfg;
  } catch (e) { return false; }
}

/* هل تُرفع عنه القيود؟ */
function elderEased(st) {
  if (!isElder(st)) return false;
  return (DB.settings || {}).elderlyEase !== false;   /* مفعّلٌ افتراضاً */
}

/* الصنف يُحقن في جسم الصفحة فيكبر الخطّ وتتّسع الأزرار */
function elderClass(st) { return isElder(st) ? " elder-mode" : ""; }

window.elderlySet = function (studentId, on) {
  const st = (cur("students") || []).find(x => String(x.id) === String(studentId));
  if (!st) return;
  /* (٥٨٩) «فُعّل/أُلغي» بعد قبول الخادم — وإن رُفض بقي الوضعُ كما كان */
  const had = Object.prototype.hasOwnProperty.call(st, "elderly"), prev = st.elderly;
  st.elderly = !!on;
  return saveOrUndo("students", st, () => { if (had) st.elderly = prev; else delete st.elderly; }).then(ok => {
    if (!ok) return false;
    showToast(on ? "فُعّل وضع كبار السن — خطٌّ أكبر وقيودٌ أخفّ"
                  : "أُلغي وضع كبار السن", "success");
    mount();
    return true;
  });
};

window.elderlyCfgSet = function (field, v) {
  const s = DB.settings || (DB.settings = {});
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  if (field === "age") s.elderlyAge = Math.max(0, Number(v) || 0);
  else s.elderlyEase = !!v;
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => { if (ok === false) { cfgUndo(_snap); mount(); return false; } showToast("حُفظ", "success"); mount(); return true; });
};

function maqraahCfg(mosqueId) {
  const m = (cur("mosques") || []).find(x => String(x.id) === String(mosqueId));
  const s = DB.settings || {};

  /* إعداد المسجد أولى، وإلا العام */
  const on = m && m.maqraahOn !== undefined ? m.maqraahOn === true : s.maqraahOn === true;
  const url = (m && m.maqraahUrl) || s.maqraahUrl || "";
  return { on, url: String(url) };
}

/* رابط الغرفة لحلقة: رابط الحلقة إن خُصّص، وإلا رابط المسجد */
/* =========================================================================
   رابطُ الحلقة نفسُه تفعيلٌ لمقرأتها
   -------------------------------------------------------------------------
   «وضعتُ رابط قوقل ميت في إعدادات الحلقة وفعّلته، والمفروض تظهر المقرأةُ
   للمعلّم وطلابه — لكن ما ظهرت».

   والسببُ أنّ البوّابة كانت من إعداد المسجد أو العامّ وحدَه (cfg.on)، ورابطُ
   الحلقة لا يُقرأ إلّا بعد عبورها. فمن ضبط رابطاً لحلقةٍ بعينها لا يرى
   شيئاً ما لم يُفعّل المقرأةَ للمسجد كلِّه.

   وضبطُ رابطٍ لحلقةٍ قصدٌ صريحٌ من الإدارة لهذه الحلقة: فهو تفعيلٌ لها.
   والبوّابةُ العامّةُ تبقى حاكمةً للرابط العامّ وحدَه — فلا يُفتح بهذا ما
   أُغلق عمداً، وإنّما يُفتح ما ضُبط بعينه.
   ========================================================================= */
/* =========================================================================
   رابطٌ بلا بروتوكول لا يفتح شيئاً
   -------------------------------------------------------------------------
   «رابط المقرأة لا يعمل»: من لصق «meet.google.com/abc-defg-hij» بلا
   https:// يقرؤه المتصفّحُ نسبيّاً، فيفتح
   mirath-72e2f.web.app/meet.google.com/... — صفحةً لا وجودَ لها.

   فيُسوّى الرابطُ عند القراءة: ما بدأ بـ http أو https يمضي كما هو، وما
   بدأ ببروتوكولٍ آخرَ يُردّ (لا javascript: ولا data: في زرٍّ يُضغط)،
   وما لا بروتوكولَ له يُلبَس https. ولا تُكتب بياناتٌ: التسويةُ عند
   القراءة وحدَها، والمحفوظُ في السجلّ كما كتبته الإدارة.
   ========================================================================= */
function maqraahUrlOf(raw) {
  const u = String(raw || "").trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  if (/^[a-z][a-z0-9+.\-]*:/i.test(u)) return "";   /* بروتوكولٌ آخرُ: لا يُفتح */
  return "https://" + u.replace(/^\/+/, "");
}

function maqraahLink(circle) {
  if (!circle) return "";
  const own = maqraahUrlOf(circle.maqraahUrl);
  if (own) return own;                 /* رابطُ الحلقة: قصدٌ صريحٌ لا يحتاج إذناً عامّاً */
  const cfg = maqraahCfg(circle.mosqueId);
  if (!cfg.on) return "";
  return maqraahUrlOf(cfg.url);
}

window.maqraahJoin = function (circleId) {
  const c = (cur("circles") || []).find(x => String(x.id) === String(circleId));
  const url = maqraahLink(c);
  if (!url) { showToast("لا رابط غرفةٍ مضبوط لهذه الحلقة", "warn"); return; }
  /* ومانعُ النوافذ في الجوّال يردّ window.open فيظنّ المعلّمُ الزرَّ معطّلاً:
     فإن رُدّ فُتحت في اللسان نفسِه. */
  let w = null;
  try { w = window.open(url, "_blank", "noopener"); } catch (e) { w = null; }
  if (!w) { try { window.location.href = url; } catch (e) {
    showToast("تعذّر فتحُ المقرأة — افتح الرابطَ من إعدادات الحلقة", "warn"); } }
};

/* زرّ الدخول — يظهر في لوحة الطالب ولوحة المعلّم */
function maqraahBtn(circle) {
  const url = maqraahLink(circle);
  if (!url) return "";
  return `<button class="btn btn-primary btn-sm maq-btn"
    onclick="window.maqraahJoin('${jsAttr(circle.id)}')">
    ${ic("chat", 15)} دخول المقرأة</button>`;
};

/* إعدادات المقرأة — تُلحق بإعدادات المصحف */
window.maqSave = function () {
  const s = DB.settings || (DB.settings = {});
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  s.maqraahOn = !!document.getElementById("mq_on").checked;
  s.maqraahUrl = val("#mq_url") || "";
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => { if (ok === false) { cfgUndo(_snap); mount(); return false; } showToast("حُفظت إعدادات المقرأة", "success"); mount(); return true; });
};

window.offDutySet = function (mode) {
  const s = DB.settings || (DB.settings = {});
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  s.offDutyMode = mode === "split" ? "split" : "dim";
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => {
      if (ok === false) { cfgUndo(_snap); mount(); return false; }
      showToast(mode === "split"
        ? "سيُعزل من ليس اليوم يوم دوامه في قسمٍ مستقل"
        : "سيظهر من ليس اليوم يوم دوامه باهتاً في القائمة", "success");
      mount();
    });
};

function maqraahPanel() {
  const s = DB.settings || {};
  const linked = (cur("circles") || []).filter(c => c && c.maqraahUrl);

  return `<div class="card" style="margin-top:18px">
    <div class="fac-toolbar">
      <div><strong style="font-size:15px">المقرأة — التسميع عن بُعد</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          غرفةٌ افتراضية يدخلها الطالب من لوحته</div></div>
      <label class="switch" style="margin-inline-start:auto">
        <input type="checkbox" id="mq_on"${s.maqraahOn ? " checked" : ""}>
        <span class="slider"></span></label>
    </div>

    <div class="form-grid" style="padding:0 16px 16px">
      <div class="field full"><label>رابط الغرفة الافتراضي</label>
        <input id="mq_url" dir="ltr" value="${esc(s.maqraahUrl || "")}"
          placeholder="https://meet.google.com/... أو https://zoom.us/j/...">
        <small style="font-size:11px;color:var(--text-faint)">
          يُستعمل لكلّ حلقةٍ لم يُخصَّص لها رابط</small></div>
    </div>

    ${noteCard(`زوم أو قوقل ميت أو غيرهما — يكفي رابط الغرفة.
      ولتخصيص رابطٍ لحلقةٍ بعينها، عدّلها من صفحة الحلقات.`)}

    <div class="fac-toolbar" style="border-top:1px solid var(--border-soft)">
      <div><strong style="font-size:14.5px">وضع كبار السن</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          خطٌّ أكبر وأزرارٌ أوسع — وقيودٌ أخفّ</div></div>
    </div>
    <div class="form-grid" style="padding:0 16px 16px">
      <div class="field"><label>يُفعَّل تلقائياً من عمر</label>
        <input type="number" min="0" max="120" dir="ltr"
          value="${esc((DB.settings || {}).elderlyAge || 0)}"
          onchange="window.elderlyCfgSet('age',this.value)">
        <small style="font-size:11px;color:var(--text-faint)">
          صفرٌ يعني التفعيل اليدويّ لكلّ طالب</small></div>
      <div class="field"><label>رفع قيود الإعادة والقفل</label>
        <label class="switch" style="margin-top:6px">
          <input type="checkbox"${(DB.settings || {}).elderlyEase !== false ? " checked" : ""}
            onchange="window.elderlyCfgSet('ease',this.checked)">
          <span class="slider"></span></label>
        <small style="font-size:11px;color:var(--text-faint)">
          لا يُقفل حفظُهم لمتأخّرة ولا يُعاد واجبهم</small></div>
    </div>

    ${linked.length ? `<div style="padding:0 16px 16px">
      <div class="muted" style="font-size:12px;margin-bottom:6px">
        ${toArabicDigits(linked.length)} حلقة لها رابطٌ خاص:</div>
      ${linked.map(c => `<div class="kv"><span>${esc(c.name)}</span>
        <strong dir="ltr" style="font-size:11px">${esc(String(c.maqraahUrl).slice(0, 40))}…</strong>
      </div>`).join("")}
    </div>` : ""}

    <div style="padding:0 16px 16px">
      <button class="btn btn-primary btn-sm" onclick="window.maqSave()">حفظ</button>
    </div>
  </div>`;
}

function asgCard(studentId, dateISO, forTeacher) {
  const d = dateISO || attDate();

  /* الملاحظة الصحية تُعرض للمعلّم قبل التسميع: تسجيلُها بلا إظهارٍ في وقتها
     كتابةٌ في دفترٍ مغلق. */
  const stRec = (cur("students") || []).find(x => String(x.id) === String(studentId));
  const healthBox = (forTeacher && stRec && stRec.health)
    ? `<div class="health-bar">${ic("alert", 15)}
        <div><strong>ملاحظة صحية:</strong> ${esc(stRec.health)}</div></div>`
    : "";
  const list = todayAssignments(studentId, d, true);
  const debts = asgDebts(studentId).filter(a => String(a.date) !== String(d));

  /* القفل يُقال صراحةً: بدونه يرى المعلّم الحفظ غائباً ولا يعرف السبب */
  const lk = hifzLocked(studentId, d);
  const lockNote = lk
    ? `<div class="asg-lockbar">${ic("lock", 15)}
        <div><strong>الحفظ الجديد مقفل</strong>
        <small>${esc(lk.text)} — يُفتح بإغلاقها.</small></div></div>`
    : "";

  if (!list.length && !debts.length) {
    return `${healthBox}${lockNote}<div class="asg-empty">لا واجب اليوم — ليس من أيام دوامه أو لا خطة له.</div>`;
  }

  const row = a => {
    const t = hwType(a.kind.replace("_makeup", ""));
    const blocked = asgBlocked(a);
    const range = a.fromS
      ? `${esc(surahName(a.fromS))} ${toArabicDigits(asgAyahShown(a.fromS, a.fromA, true))}` +
        (a.toS ? ` — ${esc(surahName(a.toS))} ${toArabicDigits(asgAyahShown(a.toS, a.toA))}` : "")
      : "";

    return `<div class="asg-row ${esc(a.status)}">
      <span class="asg-dot" style="background:${esc(t.color || "#4bdee4")}"></span>
      <div class="asg-body">
        <strong>${esc(a.kindName || t.h)}</strong>
        ${a.isRepeat ? `<span class="rep-badge">إعادة ${
          toArabicDigits(a.round || 1)}/${toArabicDigits(a.ofRounds || 1)}</span>` : ""}
        ${a.qty ? `<span class="asg-qty">${toArabicDigits(a.qty)} ${esc(a.unit || "وجه")}</span>` : ""}
        ${asgParts(a).length ? `<span class="part-chip">${
          toArabicDigits(asgDoneQty(a))} من ${toArabicDigits(a.qty)} · ${
          toArabicDigits(asgParts(a).length)} جلسة</span>` : ""}
        ${range ? `<div class="asg-range">${range}</div>` : ""}
        ${a.note ? `<div class="asg-note">${esc(a.note)}</div>` : ""}
        ${blocked ? `<div class="asg-lock">مقفل حتى يُسمَّع «${esc(blocked)}»</div>` : ""}
      </div>
      <span class="chip ${ASG_TINT[a.status] || ""}">${esc(ASG_TEXT[a.status] || a.status)}${
        a.score != null ? " · " + toArabicDigits(a.score) + "٪" : ""}</span>
      ${forTeacher && a.status === "pending" && asgSplittable(a)
        ? `<button class="row-btn part-btn" onclick="window.asgPart('${jsAttr(a.id)}')"
            title="تقسيمه على جلسات">+</button>` : ""}
      ${a.manual && forTeacher ? `<button class="row-btn cp-danger"
        onclick="window.asgDelete('${jsAttr(a.id)}')" title="حذف">${ic("trash", 13)}</button>` : ""}
    </div>`;
  };

  /* النصاب فوق الواجبات: يُعرف ما أُنجز وما بقي لكلّ نوع قبل التسميع */
  return `${healthBox}${quotaCard(studentId, d)}<div class="asg-card">
    <div class="asg-head">واجبات اليوم
      ${forTeacher ? `<button class="asg-add" onclick="window.manuAssign()"
        title="واجب إضافي لعدّة طلاب">${ic("plus", 14)} واجب إضافي</button>` : ""}
    </div>
    ${list.map(row).join("")}

    ${debts.length ? `<div class="asg-head debt">متأخّرات (${toArabicDigits(debts.length)})</div>
      ${debts.slice(0, 5).map(row).join("")}
      ${debts.length > 5 ? `<div class="asg-more">و${toArabicDigits(debts.length - 5)} غيرها</div>` : ""}` : ""}
  </div>`;
}

function surahName(i) {
  try {
    return (QSURAHS.find(x => x.i === Number(i)) || {}).n || "";
  } catch (e) { return ""; }
}

/* =========================================================================
   ترجمة المقدار إلى مدى · الاتجاه
   -------------------------------------------------------------------------
   المواصفات: «يُربط النظام بجدول المصحف الرقمي لترجمة هذه المقادير إلى
   (من آية كذا سورة كذا .. إلى آية كذا سورة كذا)».
   و«يدعم النظام الاتجاه التصاعدي أو التنازلي، ويجب الانتقال بين السور
   برمجياً تلقائياً بناءً على هذا الاتجاه».

   كان الواجب يحمل بدايةً بلا نهاية: «من البقرة ١» ولا يُعرف أين يقف.
   و direction يُحفظ في عشرين موضعاً ولا تقرؤه دالة التوليد، فالتنازلي
   لا يعمل والنظام يمشي إلى الأمام دائماً.

   Quran.advance موجودة وتقبل الاتجاه — تُستعمل ولا تُبنى من جديد.
   ========================================================================= */

/* وحدات المشروع بأسماء المصحف الرقمي */
const UNIT_Q = {
  "وجه": "face", "صفحة": "face", "آية": "ayah", "سطر": "line",
  "ثمن": "quarter", "حزب": "hizb", "جزء": "juz", "سورة": "surah"
};

function unitQ(u) { return UNIT_Q[String(u || "وجه")] || "face"; }

/* =========================================================================
   قياسُ المقدار بأسطر المصحف
   -------------------------------------------------------------------------
   «اخترتُ للطالب نصفَ وجهٍ فأعطاني ثلاثةَ أسطر، والمفترَضُ بين ستّةٍ
    وثمانيةٍ على حسب نهاية الآية» · «واخترتُ وجهاً يبدأ من آخر آيةٍ في
    وجهٍ آخرَ فأعطاني وجهين وزيادة» · «والكمّياتُ بالأسطر لا تعمل».

   وجذرُها واحد: كلُّ القياس كان بعدد الآيات. والآياتُ تتفاوت طولاً
   تفاوتاً شديداً — إحدى عشرةَ آيةً من أوّل مريم تقع في ثلاثة عشرَ سطراً،
   وخمسُ آياتٍ من أوّل البقرة تقع فيها كذلك. فنصفُ «عددِ الآيات» ليس
   نصفَ الوجه في عين الحافظ، وهو يرى الورقةَ أسطراً لا آيات.

   ووحدةُ السطر لم تكن في المحرّك أصلاً: Quran.advance تعرف الآيةَ والوجهَ
   والثمنَ والحزبَ والجزء، و«أسطر» تسقط في فرع الأجزاء — فاختيارُ «ثلاثة
   أسطر» كان يتقدّم ثلاثةَ أجزاء. ثمّ حرسها rangeEnd بتقريبٍ أفسدَ الأمرَ
   من جهةٍ أخرى: ceil(n/15) — فثلاثةُ أسطرٍ تصير وجهاً كاملاً.

   والبياناتُ موجودةٌ في المشروع ولم تكن تُستعمل في الحساب:
   quran/lines.json — ٦٠٤ صفحةً، كلُّ صفحةٍ أسطرُها، وكلُّ سطرٍ مقاطعُه
   [سورة، آية، من كلمة، إلى كلمة]. وهو الملفُّ الذي يرسم به مصحفُ
   المشروع أوراقَه خمسةَ عشرَ سطراً. فالقياسُ منه، لا بجدولٍ يُختلق.

   وعنوانُ السورة والبسملةُ ليسا نصّاً يُحفظ، فلا يُعدّان سطراً: صفحةُ
   مريم ثلاثةَ عشرَ سطراً نصّيّاً لا خمسةَ عشر، وصفحةُ ٦٠٤ تسعةٌ.

   والنهايةُ تُسوّى إلى نهاية آية: «على حسب نهاية الآية». فالمدى ينتهي
   عند آخر آيةٍ تمامُها داخلَ الأسطر المطلوبة؛ فإن لم تتمّ فيها آيةٌ
   امتدَّ إلى أوّل آيةٍ تتمّ بعدها، فلا يقف واجبٌ في منتصف آية.

   وحدودُ الصفحات تبقى لـ pagemeta.json كما كانت: هو حَكَمُ أوّل الصفحة
   وآخرِها، ويوافقه lines.json في ٥٧٩ صفحةً من ٦٠٤، والخمسُ والعشرون
   الباقيةُ آياتٌ تنقسم بين ورقتين. فالوجهُ الكاملُ من رأس صفحةٍ يبقى
   محسوباً بـ pagemeta حرفاً بحرف — فلا يتبدّل شيءٌ من المدى المعتمَد —
   والأسطرُ لما دون الصفحة ولما ابتدأ من وسطها.
   ========================================================================= */

/* ملفُّ الأسطر وعداً: QLINES و qlinesLoad قائمتان للمصحف، وهذه تنتظره */
function qlinesReady() {
  if (typeof QLINES !== "undefined" && QLINES) return Promise.resolve(QLINES);
  const base = location.pathname.indexOf("/admin/") > -1 ? "../" : "";
  return fetch(base + "quran/lines.json")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { QLINES = j || {}; return QLINES; })
    .catch(function () { QLINES = QLINES || {}; return QLINES; });
}

/* أسطرُ صفحةٍ النصّيّةُ وحدَها — بلا عنوانِ سورةٍ ولا بسملة */
function qTextLines(p) {
  const v = (typeof QLINES !== "undefined" && QLINES) ? QLINES[String(p)] : null;
  if (!v || !v.length) return [];
  return v.filter(function (l) { return l && l[0] === 0 && l[1] && l[1].length; })
          .map(function (l) { return l[1]; });
}
function qLineCount(p) { return qTextLines(p).length; }

/* =========================================================================
   المشيُ على أسطر المصحف
   -------------------------------------------------------------------------
   مَسلكٌ واحدٌ لكلّ قياس: يُبنى جدولُ الأسطر من صفحة الابتداء وما بعدها،
   ويُعرف موضعُ آية الابتداء فيه، ثمّ يُقصد سطرُ النهاية — إمّا بعددٍ من
   الأسطر («أسطر») وإمّا بإزاحةٍ صفحةً صفحةً («وجه»).

   وإزاحةُ الصفحة لا تُجمع بأسطرٍ مسطّحة: أسطرُ الصفحات النصّيّةُ تتفاوت
   (عنوانُ السورة والبسملةُ يأكلان سطرين أو أكثر)، فجمعُ «أسطر صفحتين»
   ومشيُها مسطّحةً يتجاوز الصفحتين. فالوجهُ يُنقل بالموضع: من كان في
   السطر الأوّل من صفحته صار في السطر الأوّل من الصفحة التالية، فينتهي
   مداه عند آخر سطرٍ في الصفحة التي قبلها — وهو آخرُ الوجه بعينه.

   والنهايةُ تُسوّى إلى أقربِ نهاية آية: «على حسب نهاية الآية». تُقاس
   المسافةُ إلى تمام الآية الواقعة على سطر النهاية، وإلى تمام الآية التي
   قبلها، ويُؤخذ الأقرب — فلا يقف واجبٌ في منتصف آية، ولا يُنقص المدى
   سطرين وبينه وبين تمام الآية سطرٌ واحد.
   ========================================================================= */

/* جدولُ الأسطر حول صفحةٍ: {flat, start, pageFirst} — flat أسطرٌ نصّيّةٌ
   متوالية، و pageFirst أوّلُ سطرٍ فيه آيةٌ تُسنَد لكلّ صفحة.
   و back يقول: ابنِ ما قبلَ الصفحة لا ما بعدَها — فالتنازليُّ يمشي إلى
   الوراء، ولا تُقاس أسطرُه إلّا على صفحاتٍ سابقة. */
function qLineTable(P, s, a, pages, back) {
  const flat = [], pageFirst = {};
  let start = -1;
  const lo = back ? Math.max(1, P - pages) : P;
  const hi = back ? P : Math.min(604, P + pages);
  for (let p = lo; p <= hi; p++) {
    const L = qTextLines(p);
    if (!L.length) { if (p === P) return null; continue; }
    /* أوّلُ سطرٍ فيه آيةٌ تُسنَد: سطرُ البسملة في الفاتحة ليس آيةً على
       عدّ صاحب النظام (skipBasmala)، فلا يُعدُّ أوّلَ الصفحة — ولولا هذا
       لخرج وجهُ الفاتحة إلى البقرة بآية. وسائرُ الصفحات لا يتبدّل فيها
       شيءٌ: ليس فيها سطرٌ كلُّه آيةٌ مُسقَطة. */
    let head = flat.length;
    for (let i = 0; i < L.length; i++) {
      const own = L[i].some(function (g) {
        return (skipBasmala(Number(g[0]), Number(g[1])) === Number(g[1]));
      });
      if (own) { head = flat.length + i; break; }
    }
    pageFirst[p] = head;
    for (let i = 0; i < L.length; i++) flat.push({ segs: L[i], p: p });
  }
  /* وموضعُ آية الابتداء: أوّلُ سطرٍ فيه مقطعٌ منها */
  for (let k = 0; k < flat.length; k++) {
    if (flat[k].segs.some(function (g) {
      return Number(g[0]) === s && Number(g[1]) === a; })) { start = k; break; }
  }
  if (start < 0) return null;
  return { flat: flat, start: start, pageFirst: pageFirst };
}

/* آخرُ سطرٍ فيه مقطعٌ لكلّ آية — به يُعرف أين تتمّ */
function qAyahEnds(flat) {
  const endAt = {};
  flat.forEach(function (ln, i) {
    ln.segs.forEach(function (g) { endAt[g[0] + ":" + g[1]] = i; });
  });
  return endAt;
}

/* وأوّلُ سطرٍ فيه مقطعٌ لكلّ آية — به يُعرف أين تبتدئ (للتنازليّ) */
function qAyahStarts(flat) {
  const at = {};
  for (let i = flat.length - 1; i >= 0; i--) {
    flat[i].segs.forEach(function (g) { at[g[0] + ":" + g[1]] = i; });
  }
  return at;
}

/* تسويةُ النهاية إلى أقربِ تمامِ آيةٍ من سطرٍ مقصود (تصاعداً) */
function qSnapToAyah(flat, start, last) {
  const endAt = qAyahEnds(flat);
  last = Math.max(start, Math.min(last, flat.length - 1));

  /* آخرُ آيةٍ تتمّ عند السطر المقصود أو قبله (داخلَ المدى) */
  let back = null;
  for (let i = start; i <= last; i++) {
    flat[i].segs.forEach(function (g) {
      const k = Number(g[0]), v = Number(g[1]), e = endAt[k + ":" + v];
      if (e <= last && (!back || e > back.at ||
          (e === back.at && (k > back.surah || (k === back.surah && v > back.ayah))))) {
        back = { surah: k, ayah: v, page: flat[e].p, at: e };
      }
    });
  }
  /* وأوّلُ آيةٍ تتمّ بعده */
  let fwd = null;
  for (let i = last + 1; i < flat.length && !fwd; i++) {
    flat[i].segs.forEach(function (g) {
      const k = Number(g[0]), v = Number(g[1]);
      if (!fwd && endAt[k + ":" + v] === i) {
        fwd = { surah: k, ayah: v, page: flat[i].p, at: i };
      }
    });
  }
  if (!back) return fwd;
  if (!fwd) return back;
  /* الأقرب — وإن تساويا فالأقصرُ أولى حتى لا يُزاد على المطلوب */
  return (last - back.at) <= (fwd.at - last) ? back : fwd;
}

/* =========================================================================
   وتسويةُ التنازليّ إلى أقربِ ابتداءِ آية
   -------------------------------------------------------------------------
   «الاتجاه من الناس إلى الفاتحة لا يعمل»: الخطةُ التنازليّةُ تمشي إلى
   الوراء، فنهايةُ الواجب قبلَ بدايته في ترتيب المصحف. ولا يُقال «تمامُ
   آية» هنا بل «ابتداؤها»: الواجبُ يقف عند أوّل آيةٍ تامّةٍ في المدى، لا
   في منتصف آيةٍ سبقت.
   ========================================================================= */
function qSnapToAyahBack(flat, start, first, fromS, fromA) {
  const stAt = qAyahStarts(flat);
  first = Math.min(start, Math.max(first, 0));
  /* ولا تكون النهايةُ آيةَ الابتداء نفسَها ما دام المطلوبُ مدًى: آيةٌ
     طويلةٌ تسبقها قد تمنع أن تبتدئ أخرى داخلَ الأسطر المطلوبة، فيعود
     المدى إلى موضعه فيصير «من الناس ٦ إلى الناس ٦». فتُستثنى حينئذٍ
     ويُؤخذ ما قبلَها. */
  const skipSelf = first < start && Number(fromS) > 0;

  /* أوّلُ آيةٍ تبتدئ عند السطر المقصود أو بعده (داخلَ المدى) */
  let inside = null;
  for (let i = start; i >= first; i--) {
    flat[i].segs.forEach(function (g) {
      const k = Number(g[0]), v = Number(g[1]), e = stAt[k + ":" + v];
      if (skipSelf && k === Number(fromS) && v === Number(fromA)) return;
      if (e >= first && (!inside || e < inside.at ||
          (e === inside.at && (k < inside.surah || (k === inside.surah && v < inside.ayah))))) {
        inside = { surah: k, ayah: v, page: flat[e].p, at: e };
      }
    });
  }
  /* وآخرُ آيةٍ تبتدئ قبله */
  let out = null;
  for (let i = first - 1; i >= 0 && !out; i--) {
    flat[i].segs.forEach(function (g) {
      const k = Number(g[0]), v = Number(g[1]);
      if (!out && stAt[k + ":" + v] === i) {
        out = { surah: k, ayah: v, page: flat[i].p, at: i };
      }
    });
  }
  if (!inside) return out;
  if (!out) return inside;
  return (inside.at - first) <= (first - out.at) ? inside : out;
}

/* =========================================================================
   أسطرُ مدًى بين موضعين — متزامنةٌ ما دامت بياناتُ الأسطر واصلة
   -------------------------------------------------------------------------
   تُستعمل حيث يُراد طولُ مدًى قائمٍ لا موضعُ نهايته: كإعادة حساب المقدار
   في asgCapToSurah. وترجع صفراً إن لم تصل البيانات، فيُرجَع إلى ما كان.
   ========================================================================= */
function qSpanLines(s1, a1, s2, a2) {
  if (typeof QLINES === "undefined" || !QLINES) return 0;
  const lo = (Number(s1) < Number(s2) ||
             (Number(s1) === Number(s2) && Number(a1) <= Number(a2)))
             ? [Number(s1), Number(a1)] : [Number(s2), Number(a2)];
  const hi = (lo[0] === Number(s1) && lo[1] === Number(a1))
             ? [Number(s2), Number(a2)] : [Number(s1), Number(a1)];
  let first = -1, last = -1, idx = 0;
  for (let p = 1; p <= 604; p++) {
    const L = qTextLines(p);
    for (let i = 0; i < L.length; i++, idx++) {
      for (let j = 0; j < L[i].length; j++) {
        const k = Number(L[i][j][0]), v = Number(L[i][j][1]);
        if (k === lo[0] && v === lo[1] && first < 0) first = idx;
        if (k === hi[0] && v === hi[1]) last = idx;
      }
    }
    /* لا حاجةَ إلى ما بعد صفحة النهاية */
    if (last >= 0 && first >= 0 && idx > last + 20) break;
  }
  return (first >= 0 && last >= first) ? (last - first + 1) : 0;
}

/* مقدارٌ بالأسطر: يُمشى بعددها ثمّ يُسوّى إلى حدّ آية */
function qWalkByLines(fromS, fromA, nLines, dir) {
  const s = Number(fromS) || 0, a = Number(fromA) || 0;
  const want = Math.max(1, Math.round(Number(nLines) || 1));
  const back = dir === -1;
  if (!s || !a || typeof Quran === "undefined" || !Quran.locate) {
    return Promise.resolve(null);
  }
  return qlinesReady().then(function () {
    return Promise.resolve(Quran.locate(s, a)).then(function (loc) {
      if (!loc || !loc.page) return null;
      /* صفحاتٌ زائدةٌ: المدى قد يعبرها، وحدُّ الآية قد يقع بعدها */
      const t = qLineTable(Number(loc.page), s, a,
                           Math.ceil(want / 8) + 2, back);
      if (!t) return null;
      const r = back ? qSnapToAyahBack(t.flat, t.start, t.start - want + 1, s, a)
                     : qSnapToAyah(t.flat, t.start, t.start + want - 1);
      return r ? { surah: r.surah, ayah: r.ayah, page: r.page } : null;
    });
  }).catch(function () { return null; });
}

/* مقدارٌ بالأوجه من غير رأس الصفحة، أو بكسرِ وجه: إزاحةٌ صفحةً صفحة */
function qWalkByFaces(fromS, fromA, n, dir) {
  const s = Number(fromS) || 0, a = Number(fromA) || 0;
  const q = Number(n) || 0;
  const back = dir === -1;
  if (!s || !a || !(q > 0) || typeof Quran === "undefined" || !Quran.locate) {
    return Promise.resolve(null);
  }
  return qlinesReady().then(function () {
    return Promise.resolve(Quran.locate(s, a)).then(function (loc) {
      if (!loc || !loc.page) return null;
      const P = Number(loc.page);
      const full = Math.floor(q), frac = q - full;
      const t = qLineTable(P, s, a, full + 3, back);
      if (!t) return null;

      /* إزاحةُ البداية في صفحتها */
      const k = t.start - (t.pageFirst[P] || 0);
      let edge;
      if (back) {
        /* إلى الوراء: صفحةُ الوصول قبلَ صفحة الابتداء بعدد الأوجه */
        if (P - full < 1) {
          edge = 0;                      /* بلغ أوّلَ المصحف */
        } else {
          const target = P - full;
          let base = t.pageFirst[target];
          if (base === undefined) base = 0;
          edge = base + k;
          if (frac > 0) {
            const L = qLineCount(target) || qLineCount(P);
            edge -= Math.max(1, Math.round(frac * L));
          }
        }
      } else {
        if (P + full > 604) {
          /* المقدارُ يتجاوز آخرَ المصحف: يقف عند آخر سطرٍ فيه */
          edge = t.flat.length - 1;
        } else {
          const target = P + full;
          let base = t.pageFirst[target];
          if (base === undefined) base = t.flat.length;
          edge = base + k - 1;
          if (frac > 0) {
            const L = qLineCount(target) || qLineCount(P);
            edge += Math.max(1, Math.round(frac * L));
          }
        }
      }
      const r = back ? qSnapToAyahBack(t.flat, t.start, edge, s, a)
                     : qSnapToAyah(t.flat, t.start, edge);
      return r ? { surah: r.surah, ayah: r.ayah, page: r.page } : null;
    });
  }).catch(function () { return null; });
}

/* =========================================================================
   كسرُ الوجه بعدد الآيات — المسلكُ الذي كان في rangeEnd، نُقل إلى هنا
   -------------------------------------------------------------------------
   لم يُحذف: صار حارساً يُنادى في حالين — واجبٌ اتجاهُه تنازليٌّ (والأسطرُ
   تُمشى تصاعداً)، وبياناتُ الأسطر لم تصل بعد. وما دامت واصلةً والاتجاهُ
   تصاعديّاً فالقياسُ بالأسطر لا بهذا.

   وكان نصُّه: «ولا علامةَ في المصحف لنصف الوجه، فالقسمةُ بآياته» — وهو
   أقربُ ما كان يُقال قبل أن يُستعمل quran/lines.json في الحساب.
   ========================================================================= */
function rangeEndFaceFrac(fromS, fromA, n, d) {
  const whole = Math.floor(n);
  const frac = n - whole;
  return Promise.resolve()
    .then(function () {
      return whole > 0
        ? Quran.advance(fromS, fromA, whole, "face", d)
        : { surah: Number(fromS), ayah: Number(fromA) };
    })
    .then(function (lo) {
      return Quran.advance(fromS, fromA, Math.ceil(n), "face", d).then(function (hi) {
        if (!lo || !hi) return hi || lo || null;
        const A = d === 1 ? lo : hi, B = d === 1 ? hi : lo;
        if (!Quran.measure) return hi;
        return Quran.measure(A.surah, A.ayah, B.surah, B.ayah).then(function (m) {
          const span = Math.max(1, (Number(m && m.ayahs) || 1) - 1);
          const steps = Math.max(1, Math.round(span * frac));
          return Quran.advance(lo.surah, lo.ayah, steps + 1, "ayah", d);
        }).catch(function () { return hi; });
      });
    })
    .catch(function () { return null; });
}

/* موضع النهاية من البداية والمقدار — وعدٌ لأن جدول المصحف يُجلب */
function rangeEnd(fromS, fromA, qty, unit, dir, rev) {
  const n = Number(qty) || 1;
  const d = dirOf(dir) === "backward" ? -1 : 1;
  const u = unitQ(unit);

  if (typeof Quran === "undefined" || !Quran.advance) return Promise.resolve(null);

  /* «من الناس»: السورُ تنازلاً والآياتُ في السورة تصاعداً (descWalk).
     والمشيُ العكسيُّ في ترتيب المصحف (rev) باقٍ لمن يمشي إلى الوراء في
     التصاعديّ — كالتثبيت قبل الحفظ. */
  if (d === -1 && !rev) {
    if (u === "ayah" || u === "surah") return descWalk(fromS, fromA, n, u, false);
    /* ما بقي داخل سورة الابتداء يُقاس كالتصاعديّ بصفحاته (الآياتُ فيها
       تصاعدٌ في الجهتين)، وما عبرها يُمشى على الأسطر إلى التي قبلها */
    /* عددُ آيات السورة من جدول المصحف نفسِه، يُنتظر (٤٥٩): كان من فهرسٍ لا يُحمَّل
       إلّا إن فتحت شاشةٌ ما سورَها، فإن لم يصل كان صفراً فسقط القياسُ بالصفحة إلى
       المشي بالأسطر — فوجهٌ من أوّل النبأ (صفحة ٥٨٢: ١–٣٠) صار «النبأ ١–٣٥»،
       يُكتب في الواجب ولا يُعاد حسابُه. فاختلف المدى نفسُه باختلاف ما فُتح قبله. */
    const cntP = (Quran.ayahCount ? Promise.resolve(Quran.ayahCount(fromS)).catch(function () { return 0; })
                                  : Promise.resolve(0));
    return Promise.all([rangeEnd(fromS, fromA, n, unit, "forward"), cntP]).then(function (r) {
      const e = r[0];
      /* داخلَ السورة حقّاً: لا عند آخرها (فقد يكون المشيُ وقف عند آخر المصحف) */
      const c0 = Number(r[1]) || Number(ayahCountOf(fromS)) || 0;
      if (e && Number(e.surah) === Number(fromS) && c0 > 0 && Number(e.ayah) < c0) return e;
      return descWalk(fromS, fromA, n, u, false);
    }).catch(function () { return descWalk(fromS, fromA, n, u, false); });
  }

  /* =======================================================================
     السطرُ وحدةٌ قائمةٌ بنفسها — من quran/lines.json
     -----------------------------------------------------------------------
     كان يُقارَب بالأوجه: ceil(n/15) — فثلاثةُ أسطرٍ تصير وجهاً كاملاً،
     وهو «الكمّياتُ بالأسطر لا تعمل». وصار يُقاس سطراً سطراً.

     والتنازليُّ مثلُه: «الاتجاه من الناس إلى الفاتحة لا يعمل» — كان
     ceil(n/15) يُعطي وجهاً كاملاً إلى الوراء لثلاثة أسطر. فصار يُمشى
     بالأسطر في الجهتين.
     ======================================================================= */
  if (u === "line") {
    return qWalkByLines(fromS, fromA, n, d).then(function (e) {
      if (e) return e;
      /* بياناتُ الأسطر لم تصل: المسلكُ القديمُ حارسٌ لا يُحذف */
      const faces = Math.max(1, Math.ceil(n / 15));
      return Quran.advance(fromS, fromA, faces, "face", d).catch(() => null);
    }).catch(() => null);
  }

  /* =======================================================================
     الوجهُ من غير رأس الصفحة، وكسرُ الوجه: كلاهما بالأسطر
     -----------------------------------------------------------------------
     «اخترتُ وجهاً يبدأ من آخر آيةٍ في وجهٍ آخرَ فأعطاني وجهين وزيادة»:
     كان الكسرُ والوجهُ يُقاسان بعدد الآيات، والآياتُ متفاوتةُ الطول.

     والوجهُ الكاملُ من رأس الصفحة يبقى بـ pagemeta كما كان حرفاً بحرف —
     فلا يتبدّل مدًى معتمَدٌ ولا واجبٌ مولَّدٌ في سلسلةٍ تبدأ من رؤوس
     الصفحات. وما ابتدأ من وسط الصفحة يُقاس بأسطرها.
     ======================================================================= */
  if (u === "face" && n > 0) {
    /* «أرأسُ الصفحةِ هو؟» (أو ذيلُها في التنازليّ) يُسأل pagemeta لا
       lines.json: الملفّان يوافقان في ٥٧٩ صفحةً ويفترقان في خمسٍ
       وعشرين — آياتٌ تنقسم بين ورقتين. فلو سُئلت الأسطرُ لخرجت تلك
       الخمسُ والعشرون من مسلكها المعتمَد.
       و advance(…,1,"face",±1) يردُّ طرفَ صفحة الابتداء من جهة المشي. */
    return Promise.resolve(Quran.advance(fromS, fromA, 1, "face", d === 1 ? -1 : 1))
      .then(function (head) {
        const atEdge = !!(head && Number(head.surah) === Number(fromS) &&
                                  Number(head.ayah) === Number(fromA));
        /* طرفُ الصفحةِ ووجهٌ صحيحٌ: حَكَمُه pagemeta كما كان */
        if (atEdge && n % 1 === 0) {
          return Quran.advance(fromS, fromA, n, "face", d).catch(() => null);
        }
        return qWalkByFaces(fromS, fromA, n, d);
      }).then(function (e) {
      /* لم تصل بياناتُ الأسطر: المسلكُ القديمُ كما هو */
      if (e) return e;
      if (n % 1 !== 0) return rangeEndFaceFrac(fromS, fromA, n, d);
      return Quran.advance(fromS, fromA, n, "face", d).catch(() => null);
    }).catch(() => null);
  }

  /* =======================================================================
     الكسرُ من الوجه: نصفُه وثلثُه وربعُه
     -----------------------------------------------------------------------
     «ولو نصفَ وجهٍ وحدّدتُ من آية كذا تكون الآيةُ التي في نصف الوجه».

     ومحرّكُ المصحف يعدّ بالصفحات الصحيحة: advance(face, 0.5) كان يطلب
     صفحةً كسريّةً فلا يجدها في الجدول ويعطب — فتعود النهايةُ فارغةً. وهذا
     لم يكن في هذه الشاشة وحدَها: كلُّ خطةٍ مقدارُها «نصف وجه» كان واجبُها
     يُولَّد بلا «إلى» للسبب نفسِه.

     ولا علامةَ في المصحف لنصف الوجه، فالقسمةُ بآياته: يُؤخذ مدى الوجه
     الكامل من موضع الابتداء، ثمّ يُمشى فيه بنسبة الكسر من آياته. فنصفُ
     وجهٍ نصفُ آياته من حيث ابتدأ — وهو أقربُ ما يُقال بالبيانات نفسِها
     بلا جدولٍ يُختلق.
     ======================================================================= */
  if (u === "face" && n % 1 !== 0 && n > 0) {
    return rangeEndFaceFrac(fromS, fromA, n, d);
  }

  /* السورة: يُقفز إلى آخر السورة المستهدفة */
  if (u === "surah") {
    return Quran.ayahCount(Number(fromS) + (d * (n - 1)))
      .then(c => ({ surah: Number(fromS) + (d * (n - 1)), ayah: c }))
      .catch(() => null);
  }

  return Quran.advance(fromS, fromA, n, u, d).catch(() => null);
}

/* الموضع التالي بعد نهاية واجب — يحترم الاتجاه */
/* =========================================================================
   التقدّم المتزامن بالاتجاه
   -------------------------------------------------------------------------
   nextAfter صحيحةٌ لكنها وعدٌ: تجلب جدول المصحف لتعرف عدد آيات السورة.
   ومواضع توليد الواجبات متزامنة، فتجاوزتها إلى الجمع المباشر:

     rec.fromA = Number(last.toA) + 1;

   والجمع تصاعدٌ دائماً. فطالبٌ اتجاهه تنازليّ يمضي حفظه إلى الفلق وتمضي
   مراجعته إلى «الناس ٧» — آيةٌ لا وجود لها. ينكسر المدى بصمت ويرى الطالب
   واجباً بلا معنى.

   هنا تقدّمٌ متزامنٌ يحترم الاتجاه داخل السورة، وعبورُها يُصحَّح لاحقاً
   في fillAsgRanges حين يُجلب الجدول.
   ========================================================================= */
/* =========================================================================
   اتجاهُ «من الناس»: السورُ تنازلاً، والآياتُ في كلّ سورةٍ من أوّلها
   -------------------------------------------------------------------------
   «الطالبُ يقرأ كلَّ سورةٍ من أوّلها إلى آخرها، وينتقل منها إلى التي قبلها
   في المصحف»: حفظُ وجهٍ ونصفٍ من المرسلات ١ هو المرسلاتُ ١ ← ٥٠ ثمّ
   الإنسانُ ١ ← ٤، والتلاوةُ بعده من الإنسان ٥. وكان المحرّكُ يمشي في
   «من الناس» عكسَ المصحف آيةً آية (المرسلاتُ ١ ثمّ الإنسانُ ٣١ نزولاً)،
   وهو ما لا يقرؤه أحد. وجدولُ مستويات البرنامج كان على الترتيب الصحيح
   أصلاً (lvbOrd)، فاتّفق المحرّكُ معه.

   progRank ترتيبُ الموضع في جهة السير، وprogPrev ما قبله فيها، وdescWalk
   المشيُ بالمقدار على أسطر المصحف (quran/lines.json) في هذا الترتيب.
   ========================================================================= */
function progRank(s, a, dir) {
  const sv = Number(s) || 0, av = Number(a) || 0;
  return (dirOf(dir) === "backward" ? (115 - sv) : sv) * 1000 + av;
}
function progPrev(s, a, dir) {
  s = Number(s) || 0; a = Number(a) || 0;
  if (!(s > 0)) return null;
  if (a > 1) return { s: s, a: a - 1 };
  const back = dirOf(dir) === "backward";
  const ps = back ? s + 1 : s - 1;
  if (ps < 1 || ps > 114) return null;
  const c = Number(ayahCountOf(ps)) || 0;
  if (!(c > 0)) {
    try { reciteLoadSurahs(); } catch (e) {}
    return null;
  }
  return { s: ps, a: c };
}

/* أسطرُ كلّ سورةٍ بترتيبها في المصحف — تُبنى مرّةً من quran/lines.json */
let QL_BY_SURAH = null;
let QL_HDR = null;               /* (٧٤٦) أسطرُ العنوان والبسملة لكلّ سورة */
function qlBySurah() {
  if (QL_BY_SURAH) return QL_BY_SURAH;
  if (typeof QLINES === "undefined" || !QLINES || !Object.keys(QLINES).length) return null;
  const out = {};
  for (let p = 1; p <= 604; p++) {
    qTextLines(p).forEach(function (segs) {
      const by = {};
      segs.forEach(function (g) { const k = Number(g[0]); (by[k] = by[k] || []).push(g); });
      Object.keys(by).forEach(function (k) { (out[k] = out[k] || []).push({ segs: by[k], p: p }); });
    });
  }
  QL_BY_SURAH = out;
  return out;
}

/* المشيُ في «من الناس» بمقدار — إلى الأمام (back=false) أو إلى الوراء.
   يُرجِع طرفَ المدى البعيد {surah, ayah}، مُسوّىً إلى حدّ آية. */
function descWalk(fromS, fromA, n, u, back) {
  const s0 = Number(fromS) || 0, a0 = Math.max(1, Number(fromA) || 1);
  if (!(s0 > 0)) return Promise.resolve(null);
  const cnt = function (sv) {
    return Promise.resolve(typeof Quran !== "undefined" && Quran.ayahCount ? Quran.ayahCount(sv) : ayahCountOf(sv))
      .then(function (c) { return Number(c) || 0; }).catch(function () { return 0; });
  };
  /* بالآية: تُعدّ آيةً آية في جهة السير */
  if (u === "ayah") {
    let s = s0, a = a0, left = Math.max(0, Math.round(n) - 1);
    const step = function () {
      if (left <= 0) return Promise.resolve({ surah: s, ayah: a });
      left--;
      if (!back) {
        return cnt(s).then(function (c) {
          if (c && a < c) a++;
          else if (s > 1) { s--; a = 1; }
          else { left = 0; }
          return step();
        });
      }
      if (a > 1) { a--; return step(); }
      if (s >= 114) { left = 0; return step(); }
      s++;
      return cnt(s).then(function (c) { a = c || 1; return step(); });
    };
    return step();
  }
  /* بالسورة: إلى آخر السورة المستهدفة (أو أوّلِها إلى الوراء) */
  if (u === "surah") {
    const k = Math.max(1, Math.round(n));
    const ts = back ? Math.min(114, s0 + (k - 1)) : Math.max(1, s0 - (k - 1));
    return back ? Promise.resolve({ surah: ts, ayah: 1 })
                : cnt(ts).then(function (c) { return { surah: ts, ayah: c || 1 }; });
  }
  const per = u === "line" ? 1 : u === "quarter" ? 37.5 : u === "hizb" ? 150 : u === "juz" ? 300 : 15;
  const want = Math.max(1, Math.round(n * per));
  return qlinesReady().then(function () {
    const by = qlBySurah();
    if (!by) return null;
    /* تيّارُ الأسطر في جهة المشي: سورةُ الابتداء من سطر آيتها، ثمّ ما يليها */
    const flat = [];
    /* (٧٤٦) «الخطةُ وجهٌ ويظهر للطالب وجهان»: الوجهُ خمسةَ عشرَ سطراً من سطور الصفحة، وكان يُعدّ
       من أسطر الآيات وحدَها — فعنوانُ السورة وبسملتُها لا يُحسبان، وفي قصار السور (صفحةُ ٦٠٣ تسعةُ
       أسطرِ آياتٍ وستّةُ عناوين) يمتدّ «الوجه» إلى وجهين تقريباً. فتُحسب أسطرُ العنوان والبسملة
       لكلّ سورةٍ يعبرها المشيُ (لا لسورة الابتداء إذا كانت قبل موضعه). ووحدةُ «السطر» على حالها. */
    const hdr = per === 1 ? 0 : -1;
    const hdrN = function (sv) {
      if (hdr === 0 || typeof QLINES === "undefined" || !QLINES) return 0;
      if (!QL_HDR) {
        QL_HDR = {};
        Object.keys(QLINES).forEach(function (pg) {
          (QLINES[pg] || []).forEach(function (l) {
            if (l && (l[0] === "h" || l[0] === "b")) QL_HDR[Number(l[1])] = (QL_HDR[Number(l[1])] || 0) + 1;
          });
        });
      }
      return QL_HDR[Number(sv)] || 0;
    };
    let s = s0, first = true;
    while (s >= 1 && s <= 114 && flat.length < want + 60) {
      const L = (by[s] || []).slice();
      /* وسورةُ الابتداء من أوّلها: عنوانُها من وجهها كما في المصحف («وجهٌ من الناس ١» = الصفحةُ كلُّها) */
      const H = (!first || back || a0 === 1) ? hdrN(s) : 0;
      if (!back) for (let h = 0; h < H; h++) flat.push({ segs: [], p: 0 });
      if (back) L.reverse();
      let k0 = 0;
      if (first) {
        k0 = L.findIndex(function (ln) { return ln.segs.some(function (g) { return Number(g[1]) === a0; }); });
        if (k0 < 0) return null;
      }
      for (let i = k0; i < L.length; i++) {
        /* سطرُ الابتداء يحمل ما قبل الآية (أو بعدها إلى الوراء): لا يُحسب منها */
        const segs = first && i === k0
          ? L[i].segs.filter(function (g) { return back ? Number(g[1]) <= a0 : Number(g[1]) >= a0; })
          : L[i].segs;
        flat.push({ segs: segs, p: L[i].p });
      }
      if (back) for (let h = 0; h < H; h++) flat.push({ segs: [], p: 0 });
      first = false;
      s = back ? s + 1 : s - 1;
    }
    if (!flat.length) return null;
    const last = Math.min(want - 1, flat.length - 1);
    /* طرفُ كلّ آيةٍ في التيّار: آخرُ سطرٍ يحملها في جهة المشي */
    const endAt = {};
    flat.forEach(function (ln, i) { ln.segs.forEach(function (g) { endAt[g[0] + ":" + g[1]] = i; }); });
    let pre = null, post = null;
    flat.forEach(function (ln, i) {
      /* (٧٤٦) وإلى الوراء: أبعدُ آيات السطر في جهة المشي أصغرُها — فيُقرأ السطرُ معكوساً (كان المدى يقف
         عند «الناس ٣» والسطرُ يبدأ بـ«الناس ١») */
      (back ? ln.segs.slice().reverse() : ln.segs).forEach(function (g) {
        const e = endAt[g[0] + ":" + g[1]];
        if (e !== i) return;
        if (i <= last) { if (!pre || i >= pre.at) pre = { surah: Number(g[0]), ayah: Number(g[1]), at: i }; }
        else if (!post) post = { surah: Number(g[0]), ayah: Number(g[1]), at: i };
      });
    });
    const r = !pre ? post : !post ? pre : ((last - pre.at) <= (post.at - last) ? pre : post);
    return r ? { surah: r.surah, ayah: r.ayah } : null;
  }).catch(function () { return null; });
}

function stepFrom(toS, toA, dir) {
  const back = dirOf(dir) === "backward";
  const s = Number(toS) || 0;
  const a = Number(toA) || 0;

  /* =======================================================================
     التصاعديُّ يعبر السورةَ كما يعبرها التنازليّ
     -----------------------------------------------------------------------
     «تبقى التصاعديُّ»: كان الجمعُ a + 1 بلا نظرٍ إلى عدد آيات السورة.
     فواجبٌ انتهى عند آخر الفاتحة (٧) يُولِّد غداً بدايةً من «الفاتحة ٨» —
     آيةٌ لا وجودَ لها، فلا يُحسب لها مدًى ويقف الطالبُ عند حدّ كلّ سورة.
     والتنازليُّ كان قد عولج (الآيةُ صفرٌ ثمّ fixBackwardStarts)، وبقي
     التصاعديُّ على حاله.

     فإن كان عددُ آيات السورة معلوماً عُبرت إلى أوّل التالية. وإن لم يكن
     (الفهرسُ لم يصل) تُعلَّم needEnd ليُصحَّحها fixForwardStarts حين يصل،
     كما يفعل التنازليُّ بالصفر.
     ======================================================================= */
  if (!back) {
    const cnt = (Number(ayahCountOf(s)) || 0);
    if (cnt > 0) {
      if (a < cnt) return { s, a: a + 1 };
      if (s >= 114) return { s: 114, a: cnt };   /* بلغ آخرَ المصحف: يقف */
      return { s: s + 1, a: 1 };                 /* أوّلُ السورة التالية */
    }
    return { s, a: a + 1, needEnd: true };       /* يُصحَّح حين يصل الفهرس */
  }

  /* «من الناس»: الآيةُ التالية في السورة، فإن تمّت فأوّلُ السورة التي
     قبلها في المصحف. وبلا فهرسٍ تُعلَّم needEnd كالتصاعديّ (fixForwardStarts). */
  const cb = (Number(ayahCountOf(s)) || 0);
  if (cb > 0) {
    if (a < cb) return { s, a: a + 1 };
    if (s <= 1) return { s: 1, a: cb };         /* بلغ الفاتحة: يقف */
    return { s: s - 1, a: 1 };
  }
  return { s, a: a + 1, needEnd: true };
}

/* =========================================================================
   تصحيحُ بداياتِ التصاعديِّ التي تجاوزت سورتَها
   -------------------------------------------------------------------------
   stepFrom تجمعُ واحداً حين لا يصل الفهرس، فقد تقع البدايةُ خارجَ سورتها.
   وهذه تردّها إلى أوّل السورة التالية حين يصل الجدول — كأختِها
   fixBackwardStarts في الجهة الأخرى.
   ========================================================================= */
window.fixForwardStarts = function (list) {
  const need = (list || []).filter(a => a && a.fromS && Number(a.fromA) > 0);
  if (!need.length || typeof Quran === "undefined" || !Quran.ayahCount) {
    return Promise.resolve(0);
  }
  return Promise.all(need.map(a =>
    Promise.resolve(Quran.ayahCount(a.fromS)).then(c => {
      const cnt = Number(c) || 0;
      if (!cnt || Number(a.fromA) <= cnt) return 0;
      /* «من الناس» تعبر إلى السورة التي قبلها، والتصاعديُّ إلى التي بعدها */
      const bk = dirOf(a.direction) === "backward";
      if (bk ? Number(a.fromS) <= 1 : Number(a.fromS) >= 114) { a.fromA = cnt; }
      else { a.fromS = Number(a.fromS) + (bk ? -1 : 1); a.fromA = 1; }
      /* والمدى يُعاد حسابُه من الموضع المصحَّح */
      a.toS = null; a.toA = null;
      persistSet("assignments", a);
      return 1;
    }).catch(() => 0)
  )).then(r => r.reduce((x, y) => x + y, 0));
};

/* تصحيح ما عُلّم needEnd — يُنادى مع تعبئة المدى */
window.fixBackwardStarts = function (list) {
  const need = (list || []).filter(a => a && a.fromA === 0 && a.fromS);
  if (!need.length || typeof Quran === "undefined" || !Quran.ayahCount) {
    return Promise.resolve(0);
  }

  /* الصفرُ علامةٌ قديمةٌ على «آخر السورة» في المشي العكسيّ. و«من الناس»
     تبدأ السورةَ من أوّلها — فيصير آيتَها الأولى */
  return Promise.all(need.map(a =>
    Promise.resolve().then(() => {
      a.fromA = 1;
      persistSet("assignments", a);
      return 1;
    }).catch(() => 0)
  )).then(r => r.reduce((x, y) => x + y, 0));
};

function nextAfter(toS, toA, dir) {
  const d = dirOf(dir) === "backward" ? -1 : 1;

  if (typeof Quran === "undefined" || !Quran.ayahCount) {
    /* بلا جدول المصحف: تقدّم بسيط داخل السورة — والآياتُ تصاعدٌ في الجهتين */
    return Promise.resolve({ surah: Number(toS), ayah: Number(toA) + 1 });
  }

  if (d === 1) {
    return Quran.ayahCount(toS).then(c => {
      if (Number(toA) < c) return { surah: Number(toS), ayah: Number(toA) + 1 };
      return Number(toS) < 114 ? { surah: Number(toS) + 1, ayah: 1 }
                               : { surah: Number(toS), ayah: c };   /* بلغ الختام */
    }).catch(() => ({ surah: Number(toS), ayah: Number(toA) + 1 }));
  }

  /* «من الناس»: الآيةُ التالية في السورة، فإن تمّت فأوّلُ التي قبلها */
  return Quran.ayahCount(toS).then(c => {
    if (Number(toA) < c) return { surah: Number(toS), ayah: Number(toA) + 1 };
    return Number(toS) > 1 ? { surah: Number(toS) - 1, ayah: 1 }
                           : { surah: Number(toS), ayah: c };
  }).catch(() => ({ surah: Number(toS), ayah: Number(toA) + 1 }));
}

/* =========================================================================
   المدى لا يتعدّى السورةَ التي ابتدأ منها
   -------------------------------------------------------------------------
   «هنا أنا حدّدتُ سورة النحل من أوّلها إلى آخرها، ولمّا عملتُ اعتماداً
   رجعتُ لقيتُ حاجةً غير اللي أنا عملتها»: الخطةُ لا تحفظ «إلى» أصلاً —
   تحفظ بدايةً ومقداراً، والنهايةُ تُحسب بالمشي في جدول المصحف بمقدار
   الواجب. فمقدارٌ خمسةٌ وخمسون وجهاً يمشي من النحل ١ فيقف عند طه ١٣٥،
   ويبتلع سوراً لم يخترها أحد.

   فصار المدى يقف عند آخر آيةٍ في سورة ابتدائه مهما كان المقدار. وما بقي
   من المقدار يُؤجَّل إلى الغد: الموضعُ يتقدّم بعد الاعتماد إلى أوّل
   السورة التالية (advancePlanAfter للحفظ، و stepFrom للمراجعة)، فيأخذ
   واجبُ الغد مقدارَه من هناك.

   والمقدارُ يُصحَّح على المدى المقصور، وإلّا بقي الواجبُ ناقصاً أبداً:
   asgRemain يطرح المُسمَّع من المقدار، فخمسةٌ وخمسون وجهاً على مدىً طولُه
   خمسةَ عشرَ لا تُغلَق جلساتُه قطّ. والمقدارُ المخطَّط لا يُحذف — يُنقل
   إلى qtyPlan ليُعرف أنّ هناك بقيّةً، ويُكتب في الملاحظة سببُ الوقوف.

   ومقدارٌ وحدتُه «سورة» مستثنىً: من قال «ثلاث سور» أراد تعدّيَها.
   والتنازليُّ يقف عند الآية الأولى من سورته.
   ========================================================================= */
function hwUnitLines(u) {
  const r = (typeof HW_UNITS !== "undefined" ? HW_UNITS : [])
    .find(x => x && x.k === String(u || "وجه"));
  return r ? Number(r.lines) || 0 : 15;
}

/* =========================================================================
   القصرُ على السورة رُفع — المقدارُ يُوفّى ويعبر
   -------------------------------------------------------------------------
   «طالبٌ خطتُه من الناس ومقدارُه وجه: الناسُ أربعةُ أسطرٍ فلا تسعُ وجهاً»
   — واخترتَ: «وجهاً كاملاً يعبر إلى الفلق والإخلاص».

   وكان القصرُ يُوقف المدى عند حدّ سورة الابتداء (رقعة ٢٤٣)، فطالبُ السور
   القصار يأخذ أربعةَ أسطرٍ باسم وجه، ويُكتب مقدارُه ٠٫٢٧ — وهو
   «الكمّياتُ غير دقيقةٍ بنسبةٍ عالية».

   وصحيفةُ الواجب تعبر السورةَ منذ المواصفة الأخيرة، فاتّفق المولِّدُ معها
   ولم تعد الإدارةُ تُري غيرَ ما يُري المعلّم.

   والدالّةُ لم تُحذف: جسمُها كما هو في asgCapToSurahStrict أسفلَه، ومن
   أراد القصرَ ردَّ نداءَها. وهذه تمرّ بالمدى كما حسبه جدولُ المصحف.
   ========================================================================= */
function asgCapToSurah(a, end) {
  return Promise.resolve(end);
}

/* =========================================================================
   «المراجعةُ لا تتجاوز التثبيتَ والحفظ» — بندٌ مهمّ
   -------------------------------------------------------------------------
   كانت المراجعةُ تمضي في المصحف بمقدارها لا يحدُّها شيء، فيُطالَب الطالبُ
   بمراجعة ما لم يحفظه بعد: حفظُه في البقرة ومراجعتُه في طه. وهذا عبثٌ
   بالخطة: لا يُراجَع إلّا ما حُفظ.

   والحدُّ هو مدى ما اعتُمد من الحفظ: أبعدُ موضعٍ بلغه في واجبات حفظٍ
   مُنجَزة (أصلاً أو فارقاً). والتثبيتُ داخلَه أصلاً — مداه من آخر الدروس
   المحفوظة — فحدُّ الحفظ هو الحادُّ.

   وحارسان لا ثالثَ لهما:
     • المبتدأ: إن وقع بعد حدّ الحفظ عاد إلى أوّل ما حُفظ (أو إلى ابتداء
       المراجعة الذي اختارته الإدارةُ إن كان داخلَ المحفوظ).
     • والمنتهى: يُقصَر على الحدّ، فلا يعبره المقدارُ ولو اتّسع.

   وما لم يُعتمد للطالب حفظٌ قطّ فلا حدَّ يُقاس عليه — فتُترك المراجعةُ
   كما ضبطتها الإدارة (طالبٌ ملتحقٌ بمحفوظٍ سابق). ولا تُكتب بياناتٌ هنا
   ولا يُمَسُّ ارتباط: حسابٌ محض.
   ========================================================================= */
function hifzSpanOf(studentId, dir, beforeDate) {
  const list = asgOf(studentId);
  /* (٧٣٥) ما حُفظ قبل يوم الواجب وحدَه — حفظُ اليوم نفسِه لم يُحفظ بعدُ فلا يُراجَع فيه */
  const _bd = beforeDate ? String(beforeDate) : "";
  let lo = null, hi = null;
  /* الطرفان في جهة السير: «من الناس» السورُ تنازلاً والآياتُ تصاعداً */
  const R = p => progRank(p[0], p[1], dir || "forward");
  (list || []).forEach(function (a) {
    if (!a || String(a.kind || "").replace("_makeup", "") !== "hifz") return;
    if (a.status !== "done") return;
    if (_bd && a.date && String(a.date) >= _bd) return;
    const fS = Number(a.fromS) || 0, fA = Number(a.fromA) || 1;
    const tS = Number(a.toS) || fS,  tA = Number(a.toA) || fA;
    [[fS, fA], [tS, tA]].forEach(function (p) {
      if (!(p[0] > 0)) return;
      if (!lo || R(p) < R(lo)) lo = p;
      if (!hi || R(p) > R(hi)) hi = p;
    });
  });
  return (lo && hi) ? { lo: { s: lo[0], a: lo[1] }, hi: { s: hi[0], a: hi[1] } } : null;
}

/* =========================================================================
   وإذا بلغت المراجعةُ حدَّها عادت من البداية — تلقائياً بلا ضبطٍ بشريّ
   -------------------------------------------------------------------------
   «إذا كان فيه مراجعةٌ وحفظٌ: المراجعةُ إذا وصلت الحفظَ ترجع. وكذلك لو في
   تثبيتٌ ومراجعة: المراجعةُ إذا وصلت للتثبيت ترجع من البداية».

   فالترتيبُ في المصحف: الحفظُ في المقدّمة، ويليه التثبيتُ على آخر دروسه،
   وخلفَهما المراجعةُ في القديم المتمكّن. فحدُّ المراجعة هو **أقربُ
   الحاجزين إليها**:
     • فإن كان التثبيتُ مضبوطاً في خطة الطالب فحدُّها طرفُ مدى التثبيت —
       ولا تبلغه: تقف قبله (حدٌّ مستثنىً).
     • وإلّا فمنتهى ما حُفظ — تبلغه ولا تتجاوزه.
   وإذا بلغت الحدَّ عادت من أوّل ما حُفظ من تلقائها، فتدور في المحفوظ
   دورةً بعد دورة. ولا إعدادَ يُضبط ولا تدخّلَ بشريّ: الحدُّ يتقدّم وحدَه
   كلّما تقدّم الحفظُ والتثبيت.
   ========================================================================= */
function revFixBound(a) {
  try {
    const st = (cur("students") || []).find(x =>
      String(x.id) === String(a && a.studentId));
    const plan = (st && typeof planOfStudent === "function")
      ? planOfStudent(st) : null;
    if (!plan) return null;
    /* بالحارسين نفسِهما اللذين يولّدان التثبيت: ركنٌ مضبوطٌ في خطة هذا
       الطالب، وقاعدتُه غيرُ مُطفأة. فمن لا تثبيتَ له لا يحدُّ مراجعتَه
       تثبيتٌ لا وجودَ له. */
    if (!planHasPillar(plan, "fix")) return null;
    if (!planRuleOn(plan.id, "fixation")) return null;
    return fixRangeFor(a.studentId);
  } catch (e) { return null; }
}

/* الحدُّ في جهة السير: التصاعديُّ يقف عند أبعد ما حُفظ، والتنازليُّ عند
   أقربِه — و«أوّلُ المحفوظ» هو الطرفُ الآخر، إليه يعود الدوران. */
/* =========================================================================
   ما حُفظ قبل بداية الحفظ في الخطة — لمن لم يُعتمد له حفظٌ بعد (٤٦٥)
   -------------------------------------------------------------------------
   «المراجعةُ لا تتجاوز الحفظ — إذا وصلت للحفظ ترجع من الأول خالص من حيث
   تبدأ المراجعة». وكان الحدُّ يُقاس بواجبات الحفظ المنجَزة وحدَها، فمن لم
   يُنجز حفظاً بعد (طالبٌ جديد) لا حدَّ له: تمضي مراجعتُه «من الناس إلى
   النصر» وحفظُه لم يبلغ الإخلاص.
   فالمحفوظُ عندئذٍ ما قبل بداية حفظه في جهة السير (من التحق بمحفوظٍ سابق):
   منتهاه الآيةُ التي قبل البداية. وبدايةُ الحفظ بالترتيب الذي يولّده المحرّك
   نفسُه: الموضعُ المحمول، ثمّ بدايةُ المستوى، ثمّ بدايةُ الخطة.
   وإن كانت البدايةُ أوّلَ المصحف في جهته فلا محفوظَ يُراجَع: "none".
   وإن لم يصل فهرسُ السور بعدُ يُرجَع null فيبقى السلوكُ كما كان (لا تُسقَط
   مراجعةٌ بالخطأ). حسابٌ محض: لا كتابة. */
function revPriorSpan(a, dir) {
  try {
    const st = (cur("students") || []).find(x => String(x.id) === String(a && a.studentId));
    const plan = (st && typeof planOfStudent === "function") ? planOfStudent(st) : null;
    if (!plan) return null;
    let ps = 0, pa = 1;
    const cp = (plan.carryPos || {}).hifz;
    if (cp && Number(cp.s) > 0) { ps = Number(cp.s); pa = Number(cp.a) || 1; }
    else {
      let p0 = 0;
      try { p0 = (Number(pillarStartOf("hifz")) || 0); } catch (e) { p0 = 0; }
      if (p0 > 0) { ps = p0; pa = Number(pillarStartAyahOf("hifz")) || 1; }
      else if (Number(plan.hifzFromS) > 0) { ps = Number(plan.hifzFromS); pa = Number(plan.hifzFromA) || 1; }
    }
    if (!(ps > 0)) return null;
    const back = dir === "backward";
    let prev;
    if (pa > 1) prev = { s: ps, a: pa - 1 };
    else {
      const q = back ? ps + 1 : ps - 1;
      if (q < 1 || q > 114) return "none";
      const c = Number(ayahCountOf(q)) || 0;
      if (!(c > 0)) {
        try { reciteLoadSurahs(); } catch (e) {}
        return null;
      }
      prev = { s: q, a: c };
    }
    return { lo: back ? { s: 114, a: 1 } : { s: 1, a: 1 }, hi: prev };
  } catch (e) { return null; }
}

function hifzLimitFor(a) {
  const dir = dirOf(a && a.direction) === "backward" ? "backward" : "forward";
  /* =======================================================================
     (٧٤٣) «اتجاهُ المراجعة»: المراجعةُ في اتجاهٍ غيرِ اتجاه الحفظ (يحفظ من الناس ويراجع من الفاتحة)
     كانت تُقاس حدودُها بترتيب اتجاهها هي، فأوّلُ المحفوظ في ذلك الترتيب هو أحدثُه — أي التثبيت —
     فتبدأ المراجعةُ داخل التثبيت (الكافرون) وحدُّها فيما لم يُحفظ بعد (الماعون). فتُحسب حدودُ المحفوظ
     خارجَ التثبيت بترتيب الحفظ نفسِه، ثمّ يُقرأ هذا المدى نفسُه بترتيب اتجاه المراجعة: من طرفه الأقرب
     في اتجاهها إلى الأبعد — «الإخلاص ← الناس» تصاعداً لمن حفظ الناسَ إلى الإخلاص.
     ======================================================================= */
  if (a && !a._revConv) {
    let hd = "";
    try {
      const pl = planOfStudent({ id: a.studentId });
      hd = pl && typeof planDirOf === "function" ? planDirOf(pl, "hifz") : "";
    } catch (e) { hd = ""; }
    if (hd && hd !== dir) {
      const Lh = hifzLimitFor(Object.assign({}, a, { direction: hd, _revConv: true }));
      const back0 = dir === "backward";
      if (!Lh) return null;
      if (Lh.none) return { none: true, dir: dir, back: back0 };
      const A = { s: Number(Lh.home.s), a: Number(Lh.home.a) || 1 };
      let B = { s: Number(Lh.lim.s), a: Number(Lh.lim.a) || 1 };
      if (Lh.excl) {
        const pv = progPrev(B.s, B.a, hd);
        if (!pv || !(Number(pv.s) > 0) || !(Number(pv.a) > 0) ||
            progRank(pv.s, pv.a, hd) < progRank(A.s, A.a, hd)) return { none: true, dir: dir, back: back0 };
        B = { s: Number(pv.s), a: Number(pv.a) };
      }
      let home, lim;
      if (A.s === B.s) { home = { s: A.s, a: Math.min(A.a, B.a) }; lim = { s: A.s, a: Math.max(A.a, B.a) }; }
      else {
        const c = Number(ayahCountOf(A.s)) || 0;
        home = { s: B.s, a: 1 };
        lim = { s: A.s, a: c > 0 ? c : A.a };
      }
      return { lim: lim, excl: false, home: home, back: back0, dir: dir };
    }
  }
  /* (٧٣٥) «في اليوم الأوّل لا يكون له مراجعة — كيف يسمّع مرّتين نفسَ الكمّ؟»: كان حفظُ اليوم
     المنجَزُ يُعدّ محفوظاً فتُعطى المراجعةُ مداه نفسَه (حفظ: الناس ١–الإخلاص ٣، ومراجعة: الناس ١–
     الفلق ٥). فالمحفوظُ ما سُمِّع قبل يوم الواجب. */
  let sp = hifzSpanOf(a && a.studentId, dir, a && a.date);
  if (!sp) {
    const pr = revPriorSpan(a, dir);
    if (pr === "none") return { none: true, dir: dir, back: dir === "backward" };
    sp = pr;
  }
  if (!sp) return null;
  const back = dir === "backward";
  const R = q => progRank(q.s, q.a, dir);
  let lim = sp.hi;                      /* أبعدُ ما حُفظ في جهة السير */
  let excl = false;                     /* حدٌّ مستثنىً: يُوقَف قبلَه لا عندَه */
  /* =======================================================================
     ولا تدخل المراجعةُ السورةَ التي يحفظ فيها (٤٦٦)
     -----------------------------------------------------------------------
     «المراجعةُ من الناس يسير الطالبُ حتى يصل إلى سورة النبأ التي يحفظ فيها،
     فيرجع تلقائياً يراجع من الناس». وكان الحدُّ آخرَ آيةٍ سُمِّعت من الحفظ،
     فتدخل المراجعةُ النبأَ إلى موضعه منها. فالحدُّ آخرُ ما قبل سورة الحفظ
     الحاليّة — بموضع الحفظ نفسِه الذي يحدُّ به التثبيتُ (fixUpTo) وبحدّه
     نفسِه (fixSurahBefore)، فالثلاثةُ على ترتيبٍ واحد: الحفظُ ثمّ التثبيتُ
     ثمّ المراجعة. وإن كانت سورةُ الحفظ أوّلَ المصحف في جهته فلا ما يُراجَع. */
  try {
    const up = fixUpTo(a && a.studentId);
    if (up && Number(up.s) > 0) {
      const ps0 = back ? Number(up.s) + 1 : Number(up.s) - 1;
      if (ps0 < 1 || ps0 > 114) return { none: true, dir: dir, back: back };
      const bnd = fixSurahBefore(up.s, back);
      if (bnd && R(bnd) < R(lim)) lim = bnd;
    }
  } catch (e) { console.warn("حدّ المراجعة:", e); }
  const fx = revFixBound(a);
  if (fx && Number(fx.fromS) > 0 && Number(fx.toS) > 0) {
    /* طرفُ التثبيت الذي يستقبل المراجعة: أوّلُه في جهة السير */
    const e1 = { s: Number(fx.fromS), a: Number(fx.fromA) || 1 };
    const e2 = { s: Number(fx.toS), a: Number(fx.toA) || 1 };
    const p = R(e1) <= R(e2) ? e1 : e2;
    const nearer = R(p) < R(lim);
    /* وما لم يتجاوز المحفوظُ مدى التثبيت بعدُ فلا موضعَ قبله تُراجَع فيه:
       يُترك حدُّ التثبيت ويعود الحدُّ إلى منتهى الحفظ، فلا تسقط المراجعةُ
       عن المبتدئ ولا تدور في الفراغ. */
    const room = R(sp.lo) < R(p);
    if (nearer && room) { lim = p; excl = true; }
    /* (٤٦٩ب) «التثبيتُ يسبق المراجعة ولا تكون بينهما آيةٌ مشتركة»: وكان
       التثبيتُ إذا غطّى المحفوظَ كلَّه يُترك حدُّه فتُعطى المراجعةُ المدى
       نفسَه («تثبيت: من الناس ١ إلى الفلق ٥» و«مراجعة: من الناس ١ إلى الفلق
       ٥»). فلا مراجعةَ حتى يتجاوز المحفوظُ مدى التثبيت. */
    /* (٦٩٠) «ثلاثةُ واجباتٍ أساسية لا أكثر ولا أقلّ» — وهو أحدثُ من (٤٦٩ب): فإن غطّى التثبيتُ
       المحفوظَ كلَّه بقيت المراجعةُ على المحفوظ من أوّله بمقدارها، ولا تسقط. وكان سقوطُها هنا
       هو ما يُري المعلّمَ ثلاثةَ واجباتٍ ثمّ اثنين: التثبيتُ بالمقدار يُحسب بعد لحظة، فإذا وصل
       وغطّى المحفوظَ سقطت المراجعة. */
    /* (٧٣٥) «المراجعةُ من المحفوظ خارجَ التثبيت، وإن لم يبقَ شيءٌ فلا مراجعة»: وهو أحدثُ من (٦٩٠).
       كان التثبيتُ إذا غطّى المحفوظَ كلَّه تُعطى المراجعةُ المدى نفسَه — أو ما بعده في غير ترتيب
       السير («مراجعة: من الشمس ٨ إلى الفلق ٥» والطالبُ لم يحفظ إلّا الناسَ إلى الإخلاص). فلا
       مراجعة حتى يتجاوز المحفوظُ مدى التثبيت، وتبقى بعدها في جهة الخطة نفسِها. */
    else if (nearer && !room) return { none: true, dir: dir, back: back };
  }
  return { lim: lim, excl: excl, home: sp.lo, back: back, dir: dir };
}

/* أبلغَ الموضعُ حدَّه؟ — والمستثنى يُعدّ بالغاً ببلوغه لا بتجاوزه */
function revPastLimit(L, s, a) {
  if (!L || L.none || !(Number(s) > 0)) return false;
  const dir = L.dir || (L.back ? "backward" : "forward");
  const r = progRank(s, Number(a) || 1, dir), l = progRank(L.lim.s, L.lim.a, dir);
  return L.excl ? r >= l : r > l;
}

function asgCapToHifz(a, end) {
  if (!a || !end) return Promise.resolve(end);
  if (String(a.kind || "").replace("_makeup", "") !== "rev") {
    return Promise.resolve(end);
  }
  const L = hifzLimitFor(a);
  if (!L || L.none) return Promise.resolve(end);
  const eS = Number(end.surah) || 0, eA = Number(end.ayah) || 1;
  if (!eS) return Promise.resolve(end);
  if (!revPastLimit(L, eS, eA)) return Promise.resolve(end);
  a.capped = true;
  if (!L.excl) {
    a.note = "وقف عند حدّ الحفظ — المراجعةُ لا تتجاوز ما حُفظ";
    return Promise.resolve({ surah: L.lim.s, ayah: L.lim.a, capped: true });
  }
  /* حدُّ التثبيت لا يُبلَغ: يقف الموضعُ قبله بآية */
  a.note = "وقف قبل التثبيت — المراجعةُ لا تبلغ التثبيت";
  /* الآيةُ التي قبل الحدّ في جهة السير */
  const back0 = progPrev(L.lim.s, L.lim.a, L.dir || (L.back ? "backward" : "forward"));
  if (!back0 || !(Number(back0.s) > 0)) {
    return Promise.resolve({ surah: L.lim.s, ayah: L.lim.a, capped: "fix" });
  }
  if (Number(back0.a) > 0) {
    return Promise.resolve({ surah: back0.s, ayah: back0.a, capped: "fix" });
  }
  /* الصفرُ علامةُ «آخرِ السورة السابقة» — يُجلب رقمُها من جدول المصحف */
  if (typeof Quran === "undefined" || !Quran.ayahCount) {
    return Promise.resolve({ surah: back0.s, ayah: 1, capped: "fix" });
  }
  return Quran.ayahCount(back0.s)
    .then(function (c) {
      return { surah: back0.s, ayah: Number(c) || 1, capped: "fix" };
    })
    .catch(function () { return { surah: back0.s, ayah: 1, capped: "fix" }; });
}

/* ومبتدأُ المراجعة لا يقع خارجَ المحفوظ أصلاً */
function revClampStart(rec, plan) {
  if (!rec || String(rec.kind || "").replace("_makeup", "") !== "rev") return rec;
  const L = hifzLimitFor(rec);
  if (!L) return rec;
  /* لا محفوظَ بعد يُراجَع (٤٦٥): لا تُولَّد مراجعةٌ حتى يُنجَز أوّلُ حفظ */
  if (L.none) { rec._noRev = true; return rec; }
  const s = Number(rec.fromS) || 0, a = Number(rec.fromA) || 1;
  if (!s) return rec;
  /* (٧٤٣) ومبتدأٌ قبل أوّل المحفوظ في اتجاه المراجعة (الفاتحةُ لمن حفظ من الناس) خارجُه كذلك */
  const _beforeHome = !!(L.home && L.dir && progRank(s, a, L.dir) < progRank(L.home.s, L.home.a, L.dir));
  const _wrap = rec._wrapHome === true; delete rec._wrapHome;
  if (!_wrap && !_beforeHome && !revPastLimit(L, s, a)) return rec;
  /* ابتداءُ المراجعة الذي اختارته الإدارةُ أولى — إن كان داخلَ المحفوظ */
  const rS = Number(plan && plan.revFromS) || 0;
  const rA = Number(plan && plan.revFromA) || 1;
  const inSpan = rS > 0 && !revPastLimit(L, rS, rA) &&
    !(L.home && L.dir && progRank(rS, rA, L.dir) < progRank(L.home.s, L.home.a, L.dir));
  rec.fromS = inSpan ? rS : L.home.s;
  rec.fromA = inSpan ? rA : L.home.a;
  rec.toS = null; rec.toA = null;        /* يُعاد حسابُ المنتهى من المبتدإ الجديد */
  rec.note = L.excl
    ? "عاد من البداية — المراجعةُ لا تبلغ التثبيت"
    : "عاد إلى أوّل ما حُفظ — المراجعةُ لا تتجاوز الحفظ";
  return rec;
}

function asgCapToSurahStrict(a, end) {
  if (!end || !a) return Promise.resolve(end);
  const fs = Number(a.fromS) || 0;
  if (!fs || Number(end.surah) === fs) return Promise.resolve(end);
  if (unitQ(a.unit) === "surah") return Promise.resolve(end);
  if (typeof Quran === "undefined") return Promise.resolve(end);

  const back = dirOf(a.direction) === "backward";
  const stop = back
    ? Promise.resolve({ surah: fs, ayah: 1 })
    : (Quran.ayahCount
        ? Quran.ayahCount(fs).then(c => (c ? { surah: fs, ayah: Number(c) } : null))
        : Promise.resolve(null));

  return stop.then(p => {
    if (!p || !p.ayah) return end;
    /* المقدارُ على المدى المقصور — يُقاس بمحرّك المصحف لا بالتقدير */
    const fA = Number(a.fromA) || 1;
    const m1 = back ? [fs, p.ayah, fs, fA] : [fs, fA, fs, p.ayah];
    if (!Quran.measure) { a.capped = true; return p; }
    return Quran.measure(m1[0], m1[1], m1[2], m1[3]).then(m => {
      if (m) {
        const u = String(a.unit || "وجه");
        const ln = hwUnitLines(u);
        /* =================================================================
           المقدارُ المقصورُ يُقاس بأسطر المدى لا بعدد صفحاته
           -----------------------------------------------------------------
           «الكمّياتُ ما زالت غير دقيقةٍ بنسبةٍ عالية»: كان m.faces عددَ
           الصفحات التي يمسُّها المدى، وهو واحدٌ ولو كان المدى ثلاثةَ
           أسطر. فمدًى طولُه ثلاثةُ أسطرٍ في الناس يُكتب في السجلّ
           «خمسةَ عشرَ سطراً» — خمسةَ أضعافِ ما هو.

           فيُقاس بالأسطر الحقيقيّة من quran/lines.json، ولا يُرجَع إلى
           الصفحات إلّا إن لم تصل بياناتُها.
           ================================================================= */
        let q = 0;
        if (u === "آية") {
          q = Number(m.ayahs) || 0;
        } else if (ln > 0) {
          const lines = qSpanLines(m1[0], m1[1], m1[2], m1[3]);
          q = lines > 0 ? lines / ln
                        : (Number(m.faces) || 0) * 15 / ln;
        }
        if (q > 0) {
          a.qtyPlan = Number(a.qty) || 0;          /* المخطَّطُ لا يُحذف */
          a.qty = Math.round(q * 100) / 100;
        }
      }
      a.capped = true;
      return p;
    }).catch(() => { a.capped = true; return p; });
  }).catch(() => end);
}

/* =========================================================================
   إتمام مدى الواجبات
   -------------------------------------------------------------------------
   التوليد متزامن ولا ينتظر جدول المصحف، فتُولَّد الواجبات ببدايتها ثم
   تُكمَّل نهاياتها هنا وتُحفظ. الطالب يرى «من — إلى» بعد لحظة، ولو تعذّر
   جلب الجدول بقيت البداية وحدها ولم يتعطّل شيء.
   ========================================================================= */
window.fillAsgRanges = function (list) {
  const need = (list || []).filter(a =>
    a && a.fromS && !a.toS && Number(a.qty) > 0 && a.kind !== "fix" &&
    !a.aheadKind);                 /* تلاوةُ الجديد يُحسب مداها من حفظها */
  if (!need.length) return Promise.resolve(0);

  return Promise.all(need.map(a =>
    rangeEnd(a.fromS, a.fromA, a.qty, a.unit, a.direction)
      .then(end => asgCapToSurah(a, end))
      .then(end => asgCapToHifz(a, end))
      .then(end => {
      if (!end) return 0;
      a.toS = end.surah; a.toA = end.ayah;
      /* سببُ القِصَر يُكتب، ولا يُطمس ما كُتب قبله */
      if (a.capped && !a.note) a.note = "وقف عند آخر السورة — بقيّةُ المقدار لغدٍ";
      persistSet("assignments", a);
      return 1;
    }).catch(() => 0)
  )).then(r => {
    const n = r.reduce((x, y) => x + y, 0);
    if (n) mount();
    return n;
  });
};

/* الموضع التالي للحفظ بعد إغلاق واجب — يُكتب في الخطة فيُبنى عليه الغد */
/* =========================================================================
   بلوغُ سورةٍ جديدةٍ يُبلَّغ إلى الإدارة
   -------------------------------------------------------------------------
   «الطالب براء السيد سمّع سورة الناس واعتمد المعلّمُ تسميعَه، فتصير خطةُ
   غدٍ الفلق — ويُبلَّغ الإدارةَ أنّ براء السيد في سورة الفلق».

   تقدُّمُ الموضع كان يجري في صمت: يُكتب في سجلّ الخطة فيبنى عليه واجبُ
   الغد، ولا يعلم به أحدٌ في الإدارة حتى يفتح بطاقةَ الطالب بنفسه. فلا
   سبيلَ إلى متابعة الطلاب إلّا بتفقّدهم واحداً واحداً.

   فيُكتب الآن تنبيهٌ عند **تبدُّل السورة** وحدَه — لا عند كلّ آيةٍ تُطوى،
   وإلّا امتلأ الجرسُ بما لا يُقرأ. ومفتاحُه من الطالب والسورة، فلا يتكرّر
   ولو أُعيد الحساب مرّات.

   ويحمل منشأةَ الطالب وحلقتَه ليصل إلى مدير مسجده ومجمّعه كما يصل إلى
   المدير العامّ — والتنبيهُ سجلٌّ جديدٌ لا تعديلَ لارتباطِ أحد.
   ========================================================================= */
function advNotify(plan, fromS, toS) {
  try {
    if (!toS || Number(fromS) === Number(toS)) return;
    
    const nm = surahName(toS);
    if (!nm) return;                       /* فهرسُ السور لم يصل: لا تنبيهَ ناقص */
    const st = (cur("students") || []).find(x =>
      String(x.id) === String(plan.studentId)) || {};
    const who = st.name || plan.student || "طالب";
    pushNotif({
      key: "adv|" + String(plan.studentId || "") + "|" + String(toS),
      toRole: "admin", auto: false, byUser: true,
      studentId: String(plan.studentId || ""),
      mosqueId: st.mosqueId || plan.mosqueId || "",
      complexId: st.complexId || plan.complexId || "",
      circleId: st.circleId || plan.circleId || "",
      title: "تقدُّمٌ في الحفظ",
      text: who + " بلغ سورة " + nm,
      type: "success", label: "الحفظ"
    });
  } catch (e) { console.warn("advNotify:", e); }
}

/* =========================================================================
   من أين يُستأنَف السيرُ بعد واجبٍ سُمِّع — وفي أيّ جهة
   -------------------------------------------------------------------------
   «يكون واجبُ الغد تكملةَ ما سمّعه أمسِ ليُكمل السورةَ كاملة»: سمّع
   البقرة ١٨←٢٤ فجاءه الغدُ «من ٢٣ إلى ١٥» — رجوعٌ إلى داخل ما حفظه.

   وسببُه أمران: اتجاهُ السير كان يُؤخذ من الخطة وحدَها، وخطةُ هذا الطالب
   لا اتجاهَ صريحاً فيها فيعلو عليها افتراضُ الركن العامّ (تنازليّ) وإن
   كانت واجباتُه كلُّها تمشي تصاعداً؛ ثمّ يُخطى من منتهى المدى في جهةٍ
   تخالفه فيقع الموضعُ داخل المحفوظ نفسِه.

   فالقاعدتان هنا، ومنهما تقرأ nextHifzFrom و advancePlanAfter معاً:
     • اتجاهُ ما سُمِّع فعلاً أولى من افتراضٍ عامّ — إلّا أن تكون الإدارةُ
       اختارت لخطته اتجاهاً صريحاً (dirSet) فاختيارُها حكم.
     • ولا يقع الموضعُ التالي داخل ما سُمِّع: يُخطى من طرف المدى الموافق
       لجهة السير — منتهاه إن وافقه، ومبتدئه إن خالفه.
   ولا تكتب شيئاً: حسابٌ محض.
   ========================================================================= */
function asgStepEdge(plan, asg, hwKey) {
  const k = String(hwKey || "hifz");
  const planDir = planDirOf(plan, k);
  const fS = Number(asg && asg.fromS) || 0, fA = Number(asg && asg.fromA) || 0;
  const tS = Number(asg && asg.toS) || 0,   tA = Number(asg && asg.toA) || 0;
  /* =======================================================================
     جهةُ السير تُقرأ من المدى المسمَّع نفسِه
     -----------------------------------------------------------------------
     مدى الواجب المسمَّع يقول جهتَه بلا لبس: مبتدؤه قبل منتهاه فتصاعديّ،
     وبعدَه فتنازليّ. وهذا أصدقُ من حقل direction — فكثيرٌ من الواجبات
     القديمة بلا حقلٍ أصلاً — وأصدقُ من حقل الخطة: خطةُ هذا الطالب تحمل
     «تنازليّ» وكلُّ واجباته تمشي تصاعداً (البقرة ١٨ ← ٢٤)، فكان النظامُ
     يرتدّ به إلى ما قبل مبتدئه.

     فالترتيب: اختيارُ الإدارة الصريحُ لخطته (dirSet) حكمٌ لا يُنازَع، ثمّ
     جهةُ المدى المسمَّع، ثمّ حقلُ اتجاه الواجب، ثمّ اتجاهُ الخطة.
     ======================================================================= */
  /* وفي السورة الواحدة الآياتُ تصاعدٌ في الجهتين («من الناس» تقرأ السورةَ
     من أوّلها) — فلا تدلّ على جهة. وتدلّ السورتان: الأكبرُ رقماً أوّلاً «من الناس» */
  const rangeDir = (fS && tS && tS !== fS) ? (tS > fS ? "forward" : "backward") : "";
  const dir = (plan && plan.dirSet) ? planDir
    : (rangeDir
       || (String((asg && asg.direction) || "").trim() ? dirOf(asg.direction) : "")
       || (String((plan && plan.direction) || "").trim() ? dirOf(plan.direction) : "")
       || planDir);
  /* طرفُ الاستئناف: منتهى المدى في جهة السير — إلّا أن يكون المدى مكتوباً
     بالمقلوب فيُؤخذ أبعدُ طرفيه فيها */
  const edge = (!fS || progRank(tS, tA, dir) >= progRank(fS, fA, dir))
    ? { s: tS, a: tA } : { s: fS, a: fA };
  return { s: edge.s, a: edge.a, dir: dir };
}

window.advancePlanAfter = function (asg) {
  if (!asg || !asg.toS) return Promise.resolve(false);
  /* الخطةُ تُقرأ كما يقرؤها المولّد: cur() يمرُّ بحصر المنشأة فقد يحجبها،
     فلا يتقدّم الموضعُ بعد الاعتماد ويبدأ الغدُ من بداية الركن — سورةٍ
     أخرى. وهو العطلُ نفسُه الذي عولج في generateAssignments. */
  const plan = (planOfStudent({ id: asg.studentId })) ||
    (cur("plans") || []).find(p => String(p.id) === String(asg.planId) ||
                                   String(p.studentId) === String(asg.studentId)) ||
    dbArr("plans").find(p =>
      String(p.id) === String(asg.planId) ||
      String(p.studentId) === String(asg.studentId));
  if (!plan) return Promise.resolve(false);
  /* الموضعُ قبل التقدّم — عليه يُعرف تبدُّلُ السورة */
  const wasS = Number(plan.hifzFromS) || 0;

  /* طرفُ الاستئناف وجهتُه — بالقاعدة نفسِها التي يقرأ بها المولّد */
  const _e = asgStepEdge(plan, asg, "hifz");
  return nextAfter(_e.s, _e.a, _e.dir).then(nx => {
    if (!nx) return false;
    plan.hifzFromS = nx.surah;
    /* والبسملةُ لا تكون موضعَ الغد: تُتجاوَز إلى ﴿الحمد لله ربّ العالمين﴾ */
    plan.hifzFromA = skipBasmala(nx.surah, nx.ayah);
    /* والنصُّ يتبع الموضعَ المكتوب لا الخام، وإلّا قال «الفاتحة ١» والموضعُ ٢ */
    plan.current = (surahName(nx.surah)) +
                   " " + toArabicDigits(plan.hifzFromA);
    persistSet("plans", plan);
    advNotify(plan, wasS, nx.surah);
    return true;
  }).catch(() => false);
};

/* =========================================================================
   الشرط اليومي للتجاوز · الارتباط بنطاق
   -------------------------------------------------------------------------
   المواصفات: «تحديد واجبات (مهمة مصيرية كالمراجعة مثلاً)؛ إذا غادر الطالب
   الحلقة اليوم دون تسميعها، يقوم النظام تلقائياً بـ(تجميد الخطة للغد)،
   وفي اليوم التالي تُقفل شاشة الطالب ولا يُسمح للمعلم برصد أي حفظ جديد له
   حتى يتم إغلاق متأخرات أمس أولاً».

   و«إمكانية إضافة مراجعة مرتبطة بنطاق وليس بواجب آخر مثل (من البقرة إلى
   المائدة) بحيث إذا انتهى يعود للبقرة».

   القفل هنا ليس عقوبة: هو ما يمنع تراكم الدَّين. من ترك مراجعته أمس ثم
   حفظ اليوم، ضاعف ما عليه وهو لا يشعر.
   ========================================================================= */

/* واجبات مصيرية: تركها يقفل الغد */
function criticalKinds() {
  return hwTypes(true).filter(t => t.critical).map(t => t.k);
}

/* متأخّرات أمس المصيرية لطالب — سبب القفل */
function criticalDebt(studentId, dateISO) {
  /* الموسومُ بالتوقّف دَينٌ ولو لم يكن نوعُه مصيريّاً، فلا يُنصرَف
     لخلوّ قائمة المصيريّة. */
  const crit = criticalKinds();

  const y = prevDay(dateISO);
  if (!y) return [];

  return asgTermOf(studentId).filter(a =>
    String(a.date) <= String(y) &&
    (crit.indexOf(String(a.kind).replace("_makeup", "")) > -1 || a.holdPlan === true) &&
    (a.status === "missed" || a.status === "failed" || a.status === "pending") &&
    !a.settled);
}

/* هل يُمنع رصد الحفظ الجديد اليوم؟ */
function hifzLocked(studentId, dateISO) {
  /* كبار السنّ لا يُقفل عليهم حفظُهم لمتأخّرةٍ: جاؤوا يقرؤون في آخر أعمارهم
     لا ليُحاسَبوا كالصغار. */
  const stE = (cur("students") || []).find(x => String(x.id) === String(studentId));
  if (elderEased(stE)) return null;

  /* قاعدةُ الخطة تحكم: من أُطفئت عنده «التعويض المفتوح يمنع التقدّم»
     لا يُقفل حفظُه بمتأخّرة. وكان القفلُ يعمّ كلَّ خطةٍ فلا أثرَ للقاعدة. */
  const plL = (cur("plans") || []).find(x => String(x.studentId) === String(studentId));
  if (plL && !planRuleOn(plL.id, "openBlocks")) return null;

  const d = dateISO || attDate();
  const debt = criticalDebt(studentId, d);
  if (!debt.length) return null;

  const names = [...new Set(debt.map(a => a.kindName || a.kind))];
  return {
    count: debt.length,
    names,
    text: "متأخّرات " + names.join(" و") + " من " +
          [...new Set(debt.map(a => a.date))].slice(0, 2).join(" و")
  };
}

/* =========================================================================
   الارتباط بنطاق: مراجعة تدور في مدى فإذا بلغت آخره عادت إلى أوّله
   ========================================================================= */
/* مدى الواجب من مستوى الطالب (plan.lvScope) — يُضبط أثناء التوليد */
let PLAN_SCOPE_CTX = null;
function scopeOf(kind) {
  const lv = PLAN_SCOPE_CTX && PLAN_SCOPE_CTX[kind];
  if (lv && Number(lv.fromS) && Number(lv.toS)) {
    return { fromS: Number(lv.fromS), fromA: Number(lv.fromA) || 1,
             toS: Number(lv.toS), toA: Number(lv.toA) || 0 };
  }
  const t = hwType(kind);
  if (!t.scopeFrom || !t.scopeTo) return null;
  return {
    fromS: Number(t.scopeFrom), fromA: Number(t.scopeFromA) || 1,
    toS: Number(t.scopeTo), toA: Number(t.scopeToA) || 0
  };
}

/* الموضع التالي داخل النطاق — يلفّ إلى بدايته عند بلوغ آخره */
function scopeNext(kind, lastToS, lastToA, dir) {
  const sc = scopeOf(kind);
  if (!sc) return null;

  const rank = (s, a) => (Number(s) || 0) * 1000 + (Number(a) || 0);

  /* النطاق يُقرأ بالاتجاه: «من البقرة إلى المائدة» تصاعدياً تبدأ بالبقرة
     وتلفّ عند المائدة، وتنازلياً تبدأ بالمائدة وتلفّ عند البقرة.

     وكان يبدأ بالبقرة ويلفّ عند المائدة في الحالين: فالطالبُ التنازليّ
     يبدأ من أوّل النطاق ثمّ يمضي إلى ما قبله فيخرج منه أوّلَ يومٍ ولا
     يعود إليه أبداً. */
  /* «من الناس»: يبدأ النطاقُ من أوّل سورته الأخيرة في المصحف ويلفّ عند آخر
     الأولى — السورُ تنازلاً والآياتُ تصاعداً */
  const back = dirOf(dir) === "backward";
  const startS = back ? sc.toS : sc.fromS;
  const startA = back ? 1 : sc.fromA;
  const endS = back ? sc.fromS : sc.toS;
  const endA = back ? 0 : (Number(sc.toA) || 0);

  /* لا موضع سابق: يبدأ من مبتدأ النطاق بحسب اتجاهه */
  if (!lastToS) return { surah: startS, ayah: startA, looped: false };

  /* بلغ منتهاه: يعود من مبتدئه.
     المقارنة بالسورة حين لا تُحدَّد آية النهاية — إذ لا يُعرف عدد آياتها
     هنا، وأخذُ ٩٩٩ يجعل الشرط لا يتحقّق أبداً فلا يلفّ. */
  const reached = endA
    ? progRank(lastToS, lastToA, dir) >= progRank(endS, endA, dir)
    : (back ? Number(lastToS) < Number(endS) ||
              (Number(lastToS) === Number(endS) && Number(ayahCountOf(endS)) > 0 &&
               Number(lastToA) >= Number(ayahCountOf(endS)))
            /* (E15) والتصاعديُّ كذلك: سورةُ النهاية تُراجع إلى آخر آياتها — كان يلفّ بمجرّد
               دخولها («حتى المائدة» يلفّ عند المائدة ١٠، فلا تُراجع ١١–١٢٠ أبداً) */
            : Number(lastToS) > Number(endS) ||
              (Number(lastToS) === Number(endS) && (!(Number(ayahCountOf(endS)) > 0) ||
               Number(lastToA) >= Number(ayahCountOf(endS)))));

  if (reached) return { surah: startS, ayah: startA, looped: true };
  /* داخل النطاق يمضي بالاتجاه: التنازليّ يعود القهقرى فيه كذلك */
  const nx = stepFrom(lastToS, lastToA, dir);
  return { surah: nx.s, ayah: nx.a, looped: false };
}

/* الواجب المرتبط بواجبٍ آخر: إذا بلغ موضعَه عاد من بدايته */
function linkedNext(kind, studentId, dir) {
  const t = hwType(kind);
  if (!t.loopOf) return null;

  const mine = asgTermOf(studentId)
    .filter(a => String(a.kind).replace("_makeup", "") === kind &&
                 a.status === "done" && a.toS)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];

  const other = asgTermOf(studentId)
    .filter(a => String(a.kind).replace("_makeup", "") === String(t.loopOf) &&
                 a.status === "done" && a.toS)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];

  if (!mine) return null;
  if (!other) { const nx = stepFrom(mine.toS, mine.toA, dir);
                return { surah: nx.s, ayah: nx.a, looped: false }; }

  const rank = (s, a) => (Number(s) || 0) * 1000 + (Number(a) || 0);

  /* اللحاق يُقاس بالاتجاه: كانت المقارنة تصاعديةً دائماً، فطالبٌ تنازليّ
     مراجعتُه الكبرى عند «الناس» ومراجعته القريبة عند «البقرة» يُحسب لاحقاً
     لها — ورقمُه أكبر — وهو لم يبلغها بعد، فتعود من بدايتها كلّ يوم ولا
     تتقدّم أبداً. في التنازليّ الأصغرُ رقماً هو الأسبقُ موضعاً. */
  const caught = progRank(mine.toS, mine.toA, dir) >= progRank(other.toS, other.toA, dir);

  if (caught) {
    const first = asgTermOf(studentId)
      .filter(a => String(a.kind).replace("_makeup", "") === kind && a.fromS)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
    return first
      ? { surah: first.fromS, ayah: first.fromA, looped: true }
      /* فرعٌ لم يُصلَح بينما أُصلح أخواه في الدالة نفسها */
      : (function () { const b = stepFrom(mine.toS, mine.toA, dir);
                       return { surah: b.s, ayah: b.a, looped: false }; })();
  }

  const nx2 = stepFrom(mine.toS, mine.toA, dir);
  return { surah: nx2.s, ayah: nx2.a, looped: false };
}

function asgId(dateISO, studentId, kind) {
  return "as_" + dateISO + "_" + studentId + "_" + kind;
}



/* واجبات الفترة النشطة وحدها.
   بدون هذا الفرز تظهر واجبات الفترة السابقة مع الجديدة بعد الترحيل،
   وتُحتسب متأخّراتُ دورةٍ انتهت على دورةٍ لم تبدأ. */
/* =========================================================================
   واجباتُ طالبٍ بعينه — من السجلّ لا من المصفّاة
   -------------------------------------------------------------------------
   «مينفعش في الإدارة تكون بيانات وفي المعلّم بيانات، والطالب هيحصل
   مشكلة»: المحرّكُ يبني واجبَ اليوم على تاريخ الطالب — آخرِ ما سُمّع،
   ودروسِه الناجحة، وختماتِه، ومتأخّراتِه. وكانت هذه كلُّها تُقرأ عبر
   cur("assignments") وهي مصفّاةٌ بنطاق المنشأة. فسجلٌّ بلا بصمةِ مسجدٍ أو
   مجمّع — أو ببصمةٍ لا تطابق نطاقَ الناظر — يُرى من جهةٍ ويُحجب عن أخرى،
   فيختلف المولَّدُ بين الإدارة والمعلّم، ويرى الطالبُ ثالثاً.

   والطالبُ نفسُه مرَّ بالتصفية قبل أن نسأل عن واجباته، فمن رآه فله أن يرى
   تاريخَه. ولا تُفتح بهذا قائمةٌ يتصفّحها أحد: هاتان لا تُجيبان إلا عن
   طالبٍ بعينه، والتصفيةُ على القوائم العامّة باقيةٌ كما هي.
   ========================================================================= */
/* تجميعُ الواجبات بالطالب مرّةً لكلّ حالٍ من المصفوفة (٤٥٩): تقدّمُ الخطة صار
   يُحسب في كلّ صفٍّ من الجداول، والفرزُ الكاملُ لكلّ طالبٍ يُبطئها. يُعاد
   التجميعُ متى تبدّلت المصفوفةُ أو طولُها؛ والعناصرُ مراجعُها نفسُها فيظهر
   تغيّرُ الحالة فوراً. ويُرجَع نسخةٌ فلا يمسّ المنادي التجميع. */
let ASG_BY = { arr: null, n: -1, map: null };
function asgOf(studentId) {
  const sid = String(studentId || "");
  if (!sid) return [];
  const arr = dbArr("assignments");
  if (ASG_BY.arr !== arr || ASG_BY.n !== arr.length) {
    const map = {};
    arr.forEach(a => { if (!a) return; const k = String(a.studentId); (map[k] = map[k] || []).push(a); });
    ASG_BY = { arr, n: arr.length, map };
  }
  return (ASG_BY.map[sid] || []).filter(a => a && String(a.studentId) === sid);
}

/* =========================================================================
   تقدّمُ خطة الطالب — مصدرٌ واحدٌ لكلّ الشاشات والأدوار (٤٥٩)
   -------------------------------------------------------------------------
   كان المعلّمُ وبطاقةُ الطالب يحسبانه من أوجه الحفظ المغلقة في مستواه
   (levelProgress)، وجداولُ الطلاب والخطط وصفحةُ «تقدم الخطة» للطالب ووليّ
   أمره تقرأ حقلَ progress المخزَّن — وهو لا يُحدَّث من العمل أبداً (يُنشأ
   صفراً ويُعدَّل يدوياً فقط). فرأى المعلّمُ ٤٠٪ والطالبُ ٠٪ للخطة نفسِها.
   فالرقمُ من levelProgress حيث للمستوى مقدار، وإلّا فالمخزَّنُ كما كان.
   ========================================================================= */
function planPctOf(plan, st) {
  let lp = null;
  try { lp = plan && typeof levelProgress === "function" ? levelProgress(plan) : null; } catch (e) {}
  if (lp) return Number(lp.pct) || 0;
  return Number(plan && plan.progress) || Number(st && st.progress) || 0;
}
/* للطالب: خطتُه ثمّ تقدّمُها */
function stuPctOf(st) {
  return planPctOf(st && typeof planOfStudent === "function" ? planOfStudent(st) : null, st);
}

/* واجباتُ طالبٍ في الفترة النشطة — بالفرز نفسِه الذي في asgTermList */
function asgTermOf(studentId) {
  const t = activeTermId();
  const list = asgOf(studentId);
  if (!t) return list;
  return list.filter(a => {
    if (a.termId) return String(a.termId) === String(t);
    return (termOfDate(a.date) === String(t));
  });
}

function asgTermList() {
  const t = activeTermId();
  const list = cur("assignments") || [];
  if (!t) return list;
  return list.filter(a => {
    if (a.termId) return String(a.termId) === String(t);
    /* الواجبات القديمة بلا وسم تُنسب إلى فترة تاريخها */
    return (termOfDate(a.date) === String(t));
  });
}

function asgFind(dateISO, studentId, kind) {
  /* المفتاحُ يحمل الطالبَ واليومَ والنوعَ — فلا توسيعَ في البحث، وإنّما
     رفعُ حجبٍ كان يجعل الواجبَ الواحدَ يُرى من جهةٍ ويُولَّد من أخرى. */
  const key = asgId(dateISO, studentId, kind);
  return dbArr("assignments")
    .find(a => a && String(a.id) === key);
}

/* آخر دروس الحفظ المنجزة — «الدرس» جلسة يومٍ واحد سُمّعت بنجاح */
function lastLessons(studentId, n, keep) {
  const cfg = planEngineCfg();
  const want = Math.max(1, Number(n) || 5);

  /* من كلّ سجلّه لا من فترته النشطة وحدها: «آخر خمسة دروس ناجحة» وصفٌ
     لتاريخ الطالب لا لدورةٍ بعينها. وكان يعود من الترحيل بلا دروسٍ فلا
     يُولَّد له تثبيتٌ أسبوعاً حتى تتراكم خمسةٌ جديدة. */
  const done = asgOf(studentId)
    /* (٦٨٦) الدرسُ حفظٌ منجَز لم تُرصد له درجةٌ دون حدّ الإعادة — كعدِّ الدروس في fixRangeFor.
       كان يُشترط رصدُ درجة، فمن يُعتمد حفظُه بلا درجةٍ (علامةُ ✓) لا دروسَ له أبداً ولا تثبيت:
       فيأتي التثبيتُ لطالبٍ ويغيب عن آخر. */
    .filter(a => String(a.kind).indexOf("hifz") === 0 && a.status === "done" &&
                 !(a.score != null && a.score !== "" && Number(a.score) < cfg.redo) && (!keep || keep(a)))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  /* الدرس يومٌ لا واجب — نصّ المواصفات: «كلّ مقدارٍ رُصد وسُمّع بنجاح في
     خانة الحفظ الجديد خلال جلسة يومٍ واحد، بغضّ النظر عن حجمه».

     وكان القصّ بعدد الواجبات: يومٌ فيه واجبان يُعدّ درسين، فمن سُمّع له
     مرّتين في يوم يُثبَّت على أربعة أيامٍ بدل خمسة — ويضيع يومٌ من مراجعته
     كلّما تكرّر. */
  const byDay = [];
  const seen = new Set();
  for (const a of done) {
    const d = String(a.date);
    if (!seen.has(d)) {
      if (seen.size >= want) break;
      seen.add(d);
    }
    byDay.push(a);
  }
  return byDay;
}

/* =========================================================================
   التثبيتُ يلحق الحفظ ولا يسبقه — دروسٌ قبل موضع الحفظ مباشرةً
   -------------------------------------------------------------------------
   «إذا حدّدنا ٤ دروس والحفظُ من الهمزة يكون التثبيتُ: العصر · التكاثر ·
   القارعة · العاديات. وإذا غيّرنا الحفظَ إلى سورةٍ أخرى يكون التثبيتُ على
   حسب مقداره قبل الحفظ مباشرةً.»

   والدرسُ ما سُمِّع فعلاً في يوم. فالتثبيتُ يُبنى من موضع الحفظ إلى الوراء:
   الآيةُ التي قبل الحفظ مباشرةً، فالدرسُ المنجزُ الذي يحويها، فالآيةُ التي
   قبل أوّله، فالدرسُ الذي يحويها … حتى يتمّ العدد. فلا يقع فيه شيءٌ بعد
   الحفظ، ولا درسٌ بعيدٌ عنه لا يتّصل به.

   فإن لم يتّصل بالحفظ درسٌ منجز (غُيِّرت السورة) فبالمقدار: عددُ الدروس ×
   مقدارُ الحفظ اليوميّ، يُقاس بالأوجه من الآية التي قبل الحفظ مباشرةً —
   بمحرّك المصحف نفسِه (rangeEnd)، ويُعاد الرسمُ حين يصل الحساب.

   «قبل» في جهة سير الحفظ: التصاعديُّ ما قبله في ترتيب المصحف، والتنازليُّ
   ما بعده — كما تمضي stepFrom في الجهتين.
   ========================================================================= */
function fixUpTo(studentId, dateISO) {
  try {
    const plan = planOfStudent({ id: studentId });
    if (!plan || typeof nextHifzFrom !== "function") return null;
    const f = nextHifzFrom(plan, dateISO || todayISO());
    return f && Number(f.s) > 0 ? { s: Number(f.s), a: Number(f.a) || 1, dir: f.dir || planDirOf(plan, "hifz"),
      qty: planQtyOf(plan, "hifz") || pillarQtyOf("hifz") || 1 } : null;
  } catch (e) { return null; }
}

/* الآيةُ التي قبل (s,a) في جهة السير — أو null عند طرف المصحف أو قبل وصول الفهرس */
function fixPrevAyah(s, a, back) {
  s = Number(s) || 0; a = Number(a) || 0;
  if (!(s > 0)) return null;
  /* فهرسُ السور لم يصل: يُطلب، ويُعاد الرسمُ حين يصل (reciteLoadSurahs) */
  if (!(Number(ayahCountOf(s)) > 0)) {
    try { reciteLoadSurahs(); } catch (e) {}
  }
  /* ما قبلها في جهة السير — و«من الناس» تعود في السورة آيةً آية ثمّ إلى
     آخر السورة التي بعدها في المصحف (progPrev) */
  return progPrev(s, a, back ? "backward" : "forward");
}

const FIX_BY_AMOUNT = {};

/* =========================================================================
   «التثبيتُ دائماً قبل الحفظ الجديد بسورة»
   -------------------------------------------------------------------------
   كان التثبيتُ يبدأ من الآية التي قبل الحفظ مباشرةً — فيقع في سورة الحفظ
   نفسِها («الحفظ من المرسلات ١، والتثبيت من المرسلات ٢ إلى ٤٨»). فصار
   يبدأ من آخر ما قبل سورة الحفظ في جهة السير: التصاعديُّ آخرُ السورة التي
   قبلها في المصحف، والتنازليُّ أوّلُ السورة التي بعدها — ثمّ يمضي إلى
   الوراء بدروسه أو بمقداره كما كان.
   ========================================================================= */
function fixSurahBefore(s, back) {
  s = Number(s) || 0;
  if (!(s > 0)) return null;
  const ps = back ? s + 1 : s - 1;
  if (ps < 1 || ps > 114) return null;
  const c = Number(ayahCountOf(ps)) || 0;
  if (!(c > 0)) {
    try { reciteLoadSurahs(); } catch (e) {}
    return null;
  }
  return { s: ps, a: c };
}

function fixRangeFor(studentId, upTo, beforeDate) {
  const up = upTo === undefined ? fixUpTo(studentId) : upTo;
  const want = Math.max(1, Number(fixLessonsFor(studentId)) || 1);
  /* (٦٤٨) «عندما ننقل طالباً إلى برنامجٍ جديد، أو أوّلَ يومٍ له، لا يكون له تثبيتٌ حتى يأتي اليومُ
     الذي يصل فيه إلى المحدَّد في البرنامج». التثبيتُ لدروس الحفظ الجديد التي سُمّعت؛ فما لم يتمّ
     للطالب من الدروس الناجحة — في برنامجه الحاليّ منذ دخله — العددُ المحدَّد (fixLessonsFor) فلا
     تثبيت. وكان يُعطى تثبيتاً من أوّل يوم «بالمقدار» قبل موضع الحفظ: من محفوظٍ سابقٍ لم يُدرَس
     في هذا البرنامج */
  {
    const _pl = (cur("plans") || []).find(p => p && p.superseded !== true && String(p.studentId) === String(studentId));
    const _since = _pl && _pl.programSince ? String(_pl.programSince) : "";
    /* الدرسُ يومُ حفظٍ منجز؛ ولا يُستبعد منه إلّا ما رُصدت درجتُه دون حدّ الإعادة — فما أُنجز بلا درجةٍ
       مرصودةٍ درسٌ كذلك (وإلّا لم يأتِ التثبيتُ أبداً لمن لا تُرصد درجاتُه) */
    const _redo = (planEngineCfg() || {}).redo || 60;
    const _n = new Set(asgOf(studentId).filter(a => a && String(a.kind || "").indexOf("hifz") === 0 &&
        a.status === "done" && !(a.score != null && a.score !== "" && Number(a.score) < _redo) &&
        (!_since || String(a.date || "") >= _since) &&
        /* (٦٧١) «أوّلُ يومٍ لا يكون له تثبيت» — المنقولُ إلى برنامجٍ والمضافُ حديثاً: درسُ اليوم نفسِه
           لا يُعدّ لتثبيتِ يومِه، وإلّا جاءه التثبيتُ في يومه الأوّل حالما سُمّع حفظُه */
        (!beforeDate || String(a.date || "") < String(beforeDate))).map(a => String(a.date))).size;
    /* (٦٨٣) «الواجباتُ ليس لها مقياس — يومٌ فيه تثبيتٌ ويومٌ بلا» — اختار (أ): التثبيتُ من اليوم
       الثاني على ما حُفظ حتى الآن، لا ينتظر اكتمالَ العدد؛ فكلُّ يومٍ بأركان خطته إلّا اليومَ الأوّل.
       (والعددُ المحدَّد يبقى سقفَ ما يُثبَّت: آخرُ N دروس.) */
    /* (٦٨٩) «الواجباتُ الأساسيةُ حفظٌ ومراجعةٌ وتثبيت — ما عدا أوّلَ يومٍ في الخطة لا يكون له
       تثبيت»: الحكمُ بيومِ بدء الخطة لا بعدد الدروس — كان من لم يُسمِّع في يومه الأوّل يبقى بلا
       تثبيتٍ أيّاماً. يومُ البدء: دخولُه البرنامج (programSince) ثمّ إسنادُ الخطة (assignedAt) ثمّ
       إنشاؤها (_o). وإن لم يُعرف يومُ البدء بقي الحكمُ القديم: لا تثبيتَ بلا درسٍ سابق. */
    const _isoOf = ts => { const n = Number(ts) || 0; if (!n) return "";
      const d = new Date(n); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
    const _start = _since || (_pl ? (_isoOf(_pl.assignedAt) || _isoOf(_pl._o)) : "");
    const _day = String(beforeDate || (todayISO()));
    if (_start && _day) { if (_day <= _start) return null; }
    else if (_n < 1) return null;
  }
  const rank = (sv, av) => (Number(sv) || 0) * 1000 + (Number(av) || 0);
  const span = list => {
    let lo = null, hi = null;
    list.forEach(x => {
      if (!x.fromS || !x.toS) return;
      const a = rank(x.fromS, x.fromA), b = rank(x.toS, x.toA);
      const l = a <= b ? { r: a, s: x.fromS, a: x.fromA } : { r: b, s: x.toS, a: x.toA };
      const h = a <= b ? { r: b, s: x.toS, a: x.toA } : { r: a, s: x.fromS, a: x.fromA };
      if (lo === null || l.r < lo.r) lo = l;
      if (hi === null || h.r > hi.r) hi = h;
    });
    return lo && hi ? { fromS: lo.s, fromA: lo.a, toS: hi.s, toA: hi.a } : null;
  };

  /* بلا موضع حفظٍ معلوم: آخرُ الدروس المنجزة كما كان */
  if (!up || !(Number(up.s) > 0)) {
    const lessons = lastLessons(studentId, want);
    const r = lessons.length ? span(lessons) : null;
    return r ? Object.assign(r, { lessons: lessons.length }) : null;
  }

  let back = dirOf(up.dir) === "backward";
  /* (٧٣٨) «في التثبيت بعض الطلاب تُضبط معهم وبعضهم لا» (حماده: الحفظ الليل ١، والتثبيت الشمس ٣–١٣ —
     درسٌ من أسبوعٍ قبل أن يُنقل موضعُ حفظه): الدرسُ الذي سبق نقلَ موضع الحفظ يدويّاً (hifzPosTs) ليس
     «ما سمعه أمس» ولا يدلّ على جهة السير — فلا يُبنى عليه التثبيت، ويبقى حكمُ النقل: قبل الحفظ مباشرةً. */
  const _plM = planOfStudent({ id: studentId });
  const _movedTs = Number(_plM && _plM.hifzPosTs) || 0;
  const _afterMove = a => !_movedTs || (Number(a && (a.closedAt || a.ts)) || 0) > _movedTs;
  /* (٧٣٥) «التثبيتُ هنا تجاوز الحفظ» (حفظ: الليل ١–١٦، وتثبيت: الشمس ٣–١٣): الطالبُ يحفظ من الناس
     نزولاً (الضحى ثمّ الليل) واتجاهُ الخطة المسجَّلُ تصاعديّ، فحُسب «ما قبل الحفظ» في الجهة الأخرى —
     الشمس، ولم يحفظها. فجهةُ التثبيت من سير الطالب نفسِه: آخرُ درس حفظٍ منجزٍ قبل اليوم في سورةٍ
     بعد سورة الحفظ في المصحف = تنازليّ، وقبلها = تصاعديّ. وإن كان في سورة الحفظ بقيت جهةُ الخطة. */
  try {
    const _d3 = String(beforeDate || (todayISO()));
    const _lh = asgOf(studentId).filter(a => a && String(a.kind || "").indexOf("hifz") === 0 &&
        a.status === "done" && Number(a.toS) > 0 && (!_d3 || String(a.date || "") < _d3) && _afterMove(a))
      .sort((x, y) => String(y.date || "").localeCompare(String(x.date || "")) || (Number(y.ts) || 0) - (Number(x.ts) || 0))[0];
    if (_lh) {
      const _ls = Number(_lh.toS), _us = Number(up.s);
      if (_ls > _us) back = true; else if (_ls < _us) back = false;
    }
  } catch (e) { console.warn("جهة التثبيت:", e); }
  /* ترتيبُ السير (progRank): «من الناس» السورُ تنازلاً والآياتُ تصاعداً */
  const pr = (sv, av) => progRank(sv, av, back ? "backward" : "forward");
  /* المدى من أوّله في جهة السير إلى آخره */
  const spanP = list => {
    let lo = null, hi = null;
    list.forEach(x => {
      if (!x.fromS || !x.toS) return;
      [[x.fromS, x.fromA], [x.toS, x.toA]].forEach(q => {
        const r = pr(q[0], q[1]);
        if (lo === null || r < lo.r) lo = { r: r, s: q[0], a: q[1] };
        if (hi === null || r > hi.r) hi = { r: r, s: q[0], a: q[1] };
      });
    });
    return lo && hi ? { fromS: lo.s, fromA: lo.a, toS: hi.s, toA: hi.a } : null;
  };
  /* (٧٣٥) «في اليوم التالي يكون التثبيتُ هو ما سمعه أمس — الحفظُ الجديدُ الخاصُّ بيوم أمس يكون تاني
     يوم تثبيت». كان التثبيتُ يبدأ من السورة التي قبل سورة الحفظ، فإن كان حفظُ الأمس في سورة الحفظ
     نفسِها (النبأ ١–٥ والحفظُ اليومَ من النبأ ٦) لم يُوجد درسٌ هناك فأُعطي بالمقدار من سورةٍ لم تُدرس
     في البرنامج (المرسلات كلُّها). فالتثبيتُ الآن آخرُ الدروس المنجزة في البرنامج قبل اليوم — بعددها
     المحدَّد — ولا يبلغ موضعَ حفظ اليوم. ومن لا درسَ له في البرنامج بعدُ يبقى على الحكم السابق. */
  {
    const _pl2 = (cur("plans") || []).find(p => p && p.superseded !== true && String(p.studentId) === String(studentId));
    const _since2 = _pl2 && _pl2.programSince ? String(_pl2.programSince) : "";
    const _day2 = String(beforeDate || (todayISO()));
    const recent = lastLessons(studentId, want, a =>
      (!_since2 || String(a.date || "") >= _since2) && (!_day2 || String(a.date || "") < _day2) && _afterMove(a));
    const r = recent.length ? spanP(recent) : null;
    /* والدروسُ متّصلةٌ بموضع الحفظ: منتهاها في سورة الحفظ أو التي قبلها. فإن نُقل الحفظُ إلى سورةٍ
       أخرى بقي الحكمُ السابق: «التثبيتُ على حسب مقداره قبل الحفظ مباشرةً» */
    /* (٧٤٠) «التثبيتُ يعتمد على آخر N أيام حفظٍ مكتملة قبل اليوم»: كان يُشترط أن تتّصل الدروسُ بموضع
       الحفظ (منتهاها في سورته أو التي قبلها)، فإن لم يُنجز الطالبُ حفظَ يومٍ (الإخلاص) انقطع الاتّصالُ
       وحُسب التثبيتُ بالمقدار فدخله ما لم يُحفظ. ونقلُ الموضع يدويّاً يحكمه الآن _afterMove (٧٣٨)، فلا
       حاجةَ إلى شرط الاتّصال: آخرُ N أيامٍ منجزةٍ هي التثبيت. */
    if (r) {
      let okR = true;
      if (pr(r.toS, r.toA) >= pr(up.s, up.a)) {
        const pv = fixPrevAyah(up.s, up.a, back);
        if (pv && Number(pv.s) > 0 && Number(pv.a) > 0 && pr(pv.s, pv.a) >= pr(r.fromS, r.fromA)) { r.toS = pv.s; r.toA = pv.a; }
        else okR = false;
      }
      if (okR) return Object.assign(r, { lessons: new Set(recent.map(x => String(x.date))).size });
    }
  }

  /* =======================================================================
     (٧٣٩) معاييرُ التثبيت الثابتة — «لا أريد أن تختلف المعايير مرّةً أخرى»
     -----------------------------------------------------------------------
     ثلاثةُ أحكامٍ لا رابعَ لها، لكلّ الطلاب (موثّقةٌ في CLAUDE.md ومقفلةٌ باختبار t-criteria):
       ١) أوّلُ يومٍ في البرنامج: لا تثبيت (أعلاه).
       ٢) له دروسُ حفظٍ ناجحةٌ قبل اليوم في البرنامج، بعد آخر نقلٍ يدويٍّ لموضعه، متّصلةٌ بموضع
          الحفظ: التثبيتُ آخرُ N منها، ولا يبلغ حفظَ اليوم (أعلاه).
       ٣) وإلّا: N × مقدارِ الحفظ «قبل الحفظ مباشرةً» — من الآية التي تسبق موضعَ الحفظ في جهة
          السير، إلى الوراء (اختيارُ صاحب المشروع: سلوم في الكافرون ٢ ← تثبيتُه الكافرون ١ فما قبلها).
     وكان بين (٢) و(٣) حكمٌ رابع — دروسٌ قديمةٌ متّصلةٌ بما «قبل سورة الحفظ» ومن أيّ برنامج — وكان
     الحكمُ (٣) يبدأ من السورة التي قبل سورة الحفظ لا من الآية التي قبله؛ فاختلفت النتيجةُ من طالبٍ
     لآخر بحسب تاريخه. أُزيلا. */
  let start = fixPrevAyah(up.s, up.a, back);
  if (start && Number(start.s) > 0 && !(Number(start.a) > 0)) {
    const _c = Number(ayahCountOf(start.s)) || 0;
    start = _c > 0 ? { s: Number(start.s), a: _c } : null;
  }
  if (!start || !(Number(start.s) > 0) || !(Number(start.a) > 0)) return null;

  /* ٢) لا درسَ متّصلٌ بالحفظ: بالمقدار — الدروسُ × مقدارِ الحفظ، قبل الحفظ مباشرةً */
  const total = want * (Number(up.qty) || 1);
  const key = [start.s, start.a, total, back ? "b" : "f"].join("|");
  /* (٦٩٠) «لا أكثر ولا أقلّ»: الحسابُ بالمقدار وعدٌ (جدولُ المصحف)، فكان التثبيتُ يغيب لحظةً ثمّ
     يظهر — يرى المعلّمُ واجبين ثمّ ثلاثة. فقيدَ الحساب يُعرض مدًى مؤقّتٌ: السورةُ التي قبل
     الحفظ — ثمّ يُستبدل بالمحسوب حين يصل (mount). ولا مؤقّتَ إن لم يكن قبل الحفظ شيء. */
  const prov = start ? { fromS: start.s, fromA: 1, toS: start.s, toA: start.a, lessons: want, byAmount: true, provisional: true } : null;
  if (Object.prototype.hasOwnProperty.call(FIX_BY_AMOUNT, key)) {
    const c = FIX_BY_AMOUNT[key];
    if (c === null) return prov ? Object.assign({}, prov) : null;
    return c ? Object.assign({}, c, { lessons: want, byAmount: true }) : null;
  }
  FIX_BY_AMOUNT[key] = null;                      /* قيدَ الحساب */
  /* إلى الوراء في جهة السير: التصاعديُّ عكسُ المصحف، و«من الناس» تعود
     في السورة ثمّ إلى التي بعدها (descWalk إلى الوراء) */
  Promise.resolve(back ? descWalk(start.s, start.a, total, "face", true)
                       : rangeEnd(start.s, start.a, total, "وجه", "backward", true))
    .then(function (e) {
      if (!e || !(Number(e.surah) > 0)) { FIX_BY_AMOUNT[key] = 0; return; }
      FIX_BY_AMOUNT[key] = spanP([{ fromS: Number(e.surah), fromA: Number(e.ayah) || 1, toS: start.s, toA: start.a }]);
      mount();
    })
    .catch(function () { FIX_BY_AMOUNT[key] = 0; });
  return prov ? Object.assign({}, prov) : null;
  return null;
}

/* موضع الحفظ التالي: من حيث انتهى آخر حفظٍ منجز، وإلا من بداية الخطة */
/* =========================================================================
   التكرار — إعادة السورة أو المستوى قبل التجاوز
   -------------------------------------------------------------------------
   المواصفات: «عدد التكرارات — كم مرة يعيد السورة بعد الانتهاء منها».

   قاعدةٌ تُفرض لا عدّادٌ يُعرض: الإدارة تحدّد العدد، والمحرّك يلزم به فلا
   يتجاوز الطالب سورةً حتى يتمّ تكرارها.

   والعدّ بالسورة كاملة لا بالجلسة: من سمّع البقرة على خمس عشرة جلسة يُعدّ
   له ختمُها مرةً واحدة. وإعادةُ كلّ جلسةٍ ثلاثاً تبطّئ الحفظ بلا فائدة.

   وضعان تختار الإدارة بينهما في البرنامج:
     • بالسورة  — تُعاد كلّ سورة قبل الانتقال إلى ما بعدها.
     • بالمستوى — تُعاد سور المستوى كلّها من أوّله بعد بلوغ آخره.
   ========================================================================= */

const REPEAT_MODES = [
  { k: "",       h: "بلا تكرار" },
  { k: "surah",  h: "تكرار كلّ سورة" },
  { k: "level",  h: "تكرار المستوى كاملاً" }
];

/* =========================================================================
   ترجمة الاتجاه
   -------------------------------------------------------------------------
   النموذج القديم كان يحفظ الاتجاه نصّاً عربياً «تصاعدي/تنازلي»، والمحرّك
   يقرأ forward/backward. فمن أنشأ برنامجه من الشاشة القديمة لم يعمل له
   التنازلي أبداً: يُقارَن «تنازلي» بـ backward فلا يتساويان، فيمضي النظام
   إلى الأمام دائماً.

   تُقرأ الصيغتان هنا، ولا تُغيَّر البيانات القديمة في مكانها — تصحيحُ ما
   حُفظ يُترك لحفظٍ لاحق، والقراءة المتسامحة تكفي.
   ========================================================================= */
/* =========================================================================
   مرجعٌ واحدٌ لاتجاه الخطة — يفهم كلَّ ما يكتبه المشروع
   -------------------------------------------------------------------------
   «ما زال الاتجاهُ تنازليّاً فقط»: كان الاتجاهُ يُكتب بثلاث لغات في ثلاثة
   مواضع — "forward"/"backward" في الواجبات، و«تصاعدي»/«تنازلي» في
   البرامج (PRG_DIRS وبنّاءُ البرنامج)، و«من الفاتحة»/«من الناس» في بطاقة
   الطالب (PLAN_DIR) — ويقرؤها ثلاثُ دوالَّ كلٌّ عمياءُ عن لغة الأخرى:

     dirOf("من الناس")    → forward   (وهي تنازليّة!)
     spDirKey("تنازلي")   → forward   (وهي تنازليّة!)
     pillarDirOf("تصاعدي") → ""       (فلا يُعرف اتجاهٌ أصلاً)

   فالخطةُ المحفوظةُ بكلمةٍ تُقرأ بالدالّة الأخرى تنقلب أو تضيع، ويقع
   الطالبُ على اتجاهٍ لم يُختَر له.

   فصارت dirOf مرجعاً واحداً يفهم الكلماتِ الستَّ، وأحالت إليها أختاها.
   ولم تُحذف دالّةٌ ولا تبدّلت قيمةٌ محفوظة: التحويلُ عند القراءة وحدَها.
   ========================================================================= */
function dirOf(v) {
  const d = String(v || "").trim();
  if (d === "backward" || d === "تنازلي") return "backward";
  /* ولغةُ بطاقة الطالب: «من الناس» تنازليّةٌ وإن لم تُسمَّ بذلك */
  if (d.indexOf("الناس") > -1) return "backward";
  return "forward";                       /* «حسب الطالب» يمضي إلى الأمام */
}

/* إعداد التكرار: من البرنامج، ويجوز تخصيصه في خطة الطالب */
function repeatCfg(plan) {
  if (!plan) return { mode: "", times: 0 };

  /* خطة الطالب أولى: قد يُعفى منه أو يُزاد عليه.
     والفراغ ملتبس — يعني «غير محدَّد» و«بلا تكرار» معاً — فالإعفاء يُصرَّح
     به بـ repeatOff، وإلا وُرث إعداد البرنامج. */
  if (plan.repeatOff === true) return { mode: "", times: 0 };

  if (plan.repeatMode) {
    return { mode: String(plan.repeatMode), times: Math.max(1, Number(plan.repeatTimes) || 1) };
  }

  /* (٦٤٣) ثمّ المستوى: بنّاءُ المستويات يكتب التكرارَ المخصَّصَ للمستوى في ovr — وكان لا يُقرأ */
  const _pg0 = (cur("programs") || []).find(p =>
    String(p.id) === String(plan.programId) || String(p.name) === String(plan.program));
  const _lv = plan.levelId ? (cur("levels") || []).find(x => String(x.id) === String(plan.levelId)) : null;
  const _o = _lv && _lv.ovr ? _lv.ovr : null;
  if (_o && Object.prototype.hasOwnProperty.call(_o, "repeatMode")) {
    if (!_o.repeatMode) return { mode: "", times: 0 };
    const _t = Object.prototype.hasOwnProperty.call(_o, "repeatTimes") ? _o.repeatTimes : (_pg0 && _pg0.repeatTimes);
    return { mode: String(_o.repeatMode), times: Math.max(1, Number(_t) || 1) };
  }
  if (_o && Object.prototype.hasOwnProperty.call(_o, "repeatTimes") && _pg0 && _pg0.repeatMode) {
    return { mode: String(_pg0.repeatMode), times: Math.max(1, Number(_o.repeatTimes) || 1) };
  }

  const pg = (cur("programs") || []).find(p =>
    String(p.id) === String(plan.programId) || String(p.name) === String(plan.program));
  if (pg && pg.repeatMode) {
    return { mode: String(pg.repeatMode), times: Math.max(1, Number(pg.repeatTimes) || 1) };
  }
  return { mode: "", times: 0 };
}

/* ختمات السورة: كم مرةً بلغ الطالب آخرها في واجبات الحفظ المنجزة */
function surahRounds(studentId, surah) {
  if (!surah) return 0;
  /* من كلّ سجلّه لا من فترته النشطة: الترحيل يطوي واجبات الفترة السابقة،
     فيعود عدُّ الختمات إلى الصفر ويُعاد على الطالب ما أتمّ تكرارَه. */
  return asgOf(studentId).filter(a =>
    String(a.kind).indexOf("hifz") === 0 &&
    a.status === "done" &&
    Number(a.toS) === Number(surah) &&
    asgSurahEnded(a)).length;
}

/* ختمات المستوى: كم مرةً بلغ آخر سورةٍ فيه */
function levelRounds(plan) {
  if (!plan || !plan.levelId) return 0;
  const lv = (cur("levels") || []).find(x => String(x.id) === String(plan.levelId));
  if (!lv || !lv.toSurah) return 0;
  return surahRounds(plan.studentId, lv.toSurah);
}

/* هل بلغ الواجب آخر سورته؟ يُحسم بعدد آياتها من جدول المصحف */
function markSurahEnd(asg) {
  if (!asg || !asg.toS) return Promise.resolve(false);
  if (typeof Quran === "undefined" || !Quran.ayahCount) return Promise.resolve(false);

  return Quran.ayahCount(asg.toS).then(cnt => {
    const end = Number(asg.toA) >= Number(cnt);
    /* يُثبَّت النفيُ أيضاً: بغيره يبقى الواجبُ بلا وسمٍ فيُعاد فحصُه
       كلَّ مرّة، ولا يُفرَّق بين «فُحص فلم يبلغ» و«لم يُفحص بعد». */
    if (asg.surahEnd !== end) {
      asg.surahEnd = end;
      persistSet("assignments", asg);
    }
    return end;
  }).catch(() => false);
}

/* =========================================================================
   القرار: أيُعاد أم يُتجاوز؟
   -------------------------------------------------------------------------
   يُنادى عند تحديد موضع الحفظ التالي. يُرجع موضع الإعادة إن لزمت، وإلا
   null فيمضي المحرّك إلى ما بعدها.
   ========================================================================= */
function repeatNext(plan, lastAsg) {
  const cfg = repeatCfg(plan);
  if (!cfg.mode || !lastAsg || !lastAsg.toS) return null;

  /* (٦٤٣) مستوىً من بنّاء المستويات: المدى من ركن الحفظ — تكرارُ المستوى من مبتدئه */
  if (cfg.mode === "level") {
    const _lvR = (cur("levels") || []).find(x => String(x.id) === String(plan.levelId));
    const _rg = _lvR && !_lvR.toSurah ? lvRangeOf(_lvR) : null;
    if (_rg) {
      if (!lvReachedEnd(_rg, lastAsg)) return null;
      const done = lvEndRounds(plan, _rg);
      if (done > cfg.times) return null;       /* الختمةُ الأولى ليست إعادة */
      return { s: _rg.start.s, a: _rg.start.a, repeat: true, round: done, of: cfg.times,
               note: "إعادة المستوى " + toArabicDigits(done) + " من " + toArabicDigits(cfg.times) };
    }
  }

  if (!asgSurahEnded(lastAsg)) return null;    /* لم يبلغ آخر السورة بعد */

  if (cfg.mode === "surah") {
    /* «عدد المرات» عددُ الإعادات بعد الختمة الأولى: الختمةُ الأولى تُحصى
       في surahRounds، فكان «مرّة واحدة» يُطابق الحدَّ فوراً ولا يُعاد شيء. */
    const done = surahRounds(plan.studentId, lastAsg.toS);
    if (done > cfg.times) return null;         /* أتمّ تكرارها: يتجاوز */

    /* يعود إلى مبتدأ السورة بحسب الاتجاه: التصاعديّ إلى أوّلها، والتنازليّ
       إلى آخرها — والصفر علامةُ أن رقم الآية يُجلب من جدول المصحف. */
    /* «من الناس» تقرأ السورةَ من أوّلها كذلك */
    return { s: Number(lastAsg.toS), a: 1, repeat: true,
             round: done, of: cfg.times,
             note: "إعادة " + toArabicDigits(done) + " من " + toArabicDigits(cfg.times) };
  }

  if (cfg.mode === "level") {
    const lv = (cur("levels") || []).find(x => String(x.id) === String(plan.levelId));
    if (!lv || !lv.toSurah) return null;
    /* بلوغُ نهاية المستوى يُقاس بالسورة والآية معاً: مستوىً ينتهي عند
       آيةٍ في وسط سورةٍ كان يُعَدّ منتهياً ببلوغ أوّلها، فيُعاد قبل تمامه.
       toAyah اختياريّ — إن لم يُحدَّد فآخرُ السورة كما كان. */
    if (Number(lastAsg.toS) !== Number(lv.toSurah)) return null;
    const _end = lvEndPos(lv);
    if (_end && _end.a && Number(lastAsg.toA) && Number(lastAsg.toA) < _end.a) return null;

    const done = levelRounds(plan);
    if (done > cfg.times) return null;         /* الختمةُ الأولى ليست إعادة */

    /* مبتدأ المستوى بحسب الاتجاه: التنازليّ يعود من آخر سورةٍ فيه */
    const backLv = dirOf(plan.direction) === "backward";
    const startS = backLv
      ? (Number(lv.toSurah) || Number(lastAsg.toS))
      : (Number(lv.fromSurah) || Number(lastAsg.toS));

    /* مبتدأ الإعادة يحترم آيةَ البداية المحدَّدة للمستوى */
    const _st = lvStartPos(lv);
    const startA = backLv ? 1 : ((_st && _st.a) || 1);
    return { s: startS, a: startA, repeat: true,
             round: done, of: cfg.times,
             note: "إعادة المستوى " + toArabicDigits(done) + " من " + toArabicDigits(cfg.times) };
  }

  return null;
}

/* حالة التكرار لعرضها في الخطة */
function repeatState(plan) {
  const cfg = repeatCfg(plan);
  if (!cfg.mode) return null;

  const last = asgTermOf(plan.studentId)
    .filter(a => String(a.kind).indexOf("hifz") === 0 && a.status === "done" && a.toS)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];

  /* الختماتُ تشمل الأولى، والمعروضُ عددُ الإعادات بعدها — كما في repeatNext */
  const cur_ = Math.max(0, (cfg.mode === "level" ? levelRounds(plan)
             : (last ? surahRounds(plan.studentId, last.toS) : 0)) - 1);

  return {
    mode: cfg.mode, times: cfg.times, done: cur_,
    modeAr: (REPEAT_MODES.find(m => m.k === cfg.mode) || {}).h || "",
    surah: last && typeof surahName === "function" ? surahName(last.toS) : ""
  };
}

/* =========================================================================
   البسملةُ ليست آيةً تُحفظ ولا تُسمَّع
   -------------------------------------------------------------------------
   «الفاتحة أوّلها ﴿ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِینَ﴾ — لا تَحسب البسملةَ آية».

   وبياناتُ المصحف عندنا على العدّ الكوفيّ الذي طُبع به المصحفُ المدنيُّ
   برواية حفص: البسملةُ هي الآيةُ الأولى من الفاتحة. وأرقامُ الآيات التي
   يراها الطالبُ على الصفحة مرسومةٌ في خطّ المصحف (qcf4) لا في بياناتنا،
   فلا تُغيَّر بتغيير ملفّ — ولو رقّمنا من جديد لخالف ما يقرؤه بعينه.

   فالذي يُنفَّذ هنا هو مرادُ الطلب بلا تناقض: البسملةُ لا تكون أوّلَ
   موضعٍ يُطلب من الطالب حفظُه ولا تسميعُه. فمتى وقع مبتدأُ الحفظ على
   «الفاتحة ١» نُقل إلى «الفاتحة ٢» — وهي ﴿ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِینَ﴾.
   ولا يُمسّ نصٌّ ولا ترتيبٌ ولا سجلٌّ محفوظ.
   ========================================================================= */
function skipBasmala(s, a) {
  const n = Number(a) || 1;
  return (Number(s) === 1 && n <= 1) ? 2 : n;
}
window.skipBasmala = skipBasmala;

/* =========================================================================
   ترقيمُ الفاتحة في العرض — ﴿ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِینَ﴾ هي الآيةُ ١
   -------------------------------------------------------------------------
   «خليت الحمد لله الآية رقم ٢، أنا عايزها رقم ١».

   بياناتُ المصحف على العدّ الكوفيّ: البسملةُ آيةُ الفاتحة الأولى. وعلى
   العدّ الذي اختاره صاحبُ النظام — وهو عدُّ البصريّين والمكّيّين، وعليه
   أكثرُ المالكيّة والحنفيّة — البسملةُ ليست منها، فأوّلُها الحمد لله.

   فالتخزينُ يبقى كما المصحفُ حرفاً بحرف (لا يُكسر مدًى محفوظٌ ولا سجلُّ
   تسميع)، والإزاحةُ في العرض وحدَه: ما يُقرأ يُنقص واحداً، وما يُكتب
   يُزاد واحداً. والفاتحةُ وحدَها — سائرُ السور لا تُمسّ.
   ========================================================================= */
function ayahShow(s, a) {
  const n = Number(a) || 0;
  return (Number(s) === 1 && n > 1) ? n - 1 : n;
}
function ayahStore(s, shown) {
  const n = Number(shown) || 0;
  return (Number(s) === 1 && n >= 1) ? n + 1 : n;
}
window.ayahShow = ayahShow;
window.ayahStore = ayahStore;

/* =========================================================================
   رقمُ آيةِ الواجب كما تُعرض — موضعٌ واحدٌ تقرؤه الشاشاتُ كلُّها
   -------------------------------------------------------------------------
   «يجب الواجبُ الذي يحدّده المعلّمُ يصل الطالبَ كما هو بالضبط: أن تكون
   البياناتُ نفسَها، بياناتٌ موحَّدة».

   وكان الواجبُ الواحدُ يُقرأ برقمين: صحيفةُ التفاصيل التي يعدّل فيها
   المعلّمُ تُظهره بعدّ صاحب النظام (﴿ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِینَ﴾ هي الآيةُ
   ١، والبسملةُ لا تُعدّ)، وسطرُ بطاقةِ المعلّم وشاشةُ واجبات الإدارة
   وبطاقةُ الطالب وصفحةُ واجباته وتقريرُه تُظهره بالعدّ المخزون كما
   المصحف. فيحدّد المعلّمُ «الفاتحة ١ إلى ٦» ويقرأ الطالبُ «الفاتحة ٢ إلى
   ٧» — واجبٌ واحدٌ بوجهين، والطالبُ يحفظ غيرَ ما طُلب منه.

   فالعرضُ كلُّه يمرُّ بهذه: المبتدأُ تُتجاوَز فيه البسملةُ كما في الصحيفة
   (skipBasmala)، ثمّ يُزاح العدُّ (ayahShow). والمخزونُ لا يُمسّ — يبقى
   كما المصحفُ حرفاً بحرف — ولا حقلٌ يُغيَّر ولا سجلٌّ يُكتب.
   ========================================================================= */
function asgAyahShown(s, a, isStart) {
  const n = Number(a) || 0;
  const raw = (isStart && typeof skipBasmala === "function")
    ? skipBasmala(s, n || 1) : n;
  return ayahShow(s, raw);
}
window.asgAyahShown = asgAyahShown;

/* بدايةُ الحفظ من خطة مسجد الطالب عند الجميع — انظر planForStudent */
nextHifzFrom = (function (orig) {
  return function (plan) {
    const self = this, args = arguments;
    return planForStudent(plan && plan.studentId, () => orig.apply(self, args));
  };
})(nextHifzFrom);

function nextHifzFrom(plan, forDate) {
  /* من الفترة النشطة: بعد الترحيل يبدأ الطالب من نقطة انطلاقٍ محدَّدة
     في خطته لا من حيث انتهى في دورةٍ مؤرشفة. */
  /* =======================================================================
     التعويضُ من الحفظ لا من غيره: «يمشي على السياق ولا يتجاوزه»
     -----------------------------------------------------------------------
     «الطالبُ سمّع من البقرة ١٨ إلى ٢٤، والمفترضُ أن يكمل غداً من ٢٤ — أمّا
     الآن فيضع سورةً مختلفةً تماماً».

     والسببُ أنّ الواجبَ المسمَّعَ كان «حفظ جديد (فارق)» — تعويضُ فارقِ
     أمسِ، ونوعُه في السجلّ hifz_makeup. وهذه كانت تقرأ النوعَ حرفياً
     (kind === "hifz") فلا ترى التعويضَ أصلاً، فتبني على آخر حفظٍ عاديٍّ
     قبله — وهو موضعٌ أقدمُ في سورةٍ أخرى.

     فالموضعُ يُبنى على آخر ما سُمِّع من ركن الحفظ أيّاً كان: أصلاً أو
     فارقاً. والترتيبُ باليوم ثمّ بوقت الكتابة، فآخرُ ما اعتُمد هو
     المنتهى — ولا يُقدَّم أصلٌ على فارقٍ سُمِّع بعده.
     ======================================================================= */
  /* =======================================================================
     «يوم السبت يبدأ ما بعد آية ٨» — الجدولُ يُرصَف متتابعاً
     -----------------------------------------------------------------------
     كان المرجعُ ما سُمِّع وحدَه (status === "done"). فواجبُ الخميس الذي لم
     يُسمَّع بعدُ لا يُحرّك شيئاً، فيُعرض السبتُ والأحدُ وما بعدهما بالمدى
     نفسِه: «الأنفال ١ ← ٨» في كلّ يوم.

     فصار المرجعُ: ما سُمِّع، أو واجبٌ مجدولٌ **قبل** اليوم المطلوب أيّاً
     كانت حالتُه — فاليومُ التالي يبتدئ بعد منتهى سابقِه ويمضي بمقداره.
     وواجبُ اليومِ نفسِه لا يُحرّكه: الشرطُ «قبل» لا «حتى».
     ======================================================================= */
  const _day = String(forDate || (todayISO()));
  /* (E2 · Q2) الحفظُ الراسبُ أو الفائتُ ولم يُسوَّ ليس تقدّماً: يُعاد من بدايته في يوم الحفظ
     التالي — القاعدةُ المكتوبة. كان يُعدّ مرجعاً فيبدأ الغدُ بعد منتهاه (2:6 بعد راسب 2:1–2:5) */
  const _bad = a => a && (a.status === "failed" || a.status === "missed") && a.settled !== true;
  const hifzDone = function (list) {
    return (list || [])
      .filter(a => a && String(a.kind || "").replace("_makeup", "") === "hifz" &&
                   a.toS && !_bad(a) &&
                   (a.status === "done" || (_day && String(a.date) < _day)))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) ||
                      (Number(b.ts) || 0) - (Number(a.ts) || 0))[0];
  };
  /* والبحثُ على ثلاث مراتب، لئلّا يُفلت المنتهى فيُبتدأ من سورةٍ أخرى:
       ١· واجباتُ الفترة النشطة — وهي الأصل.
       ٢· فإن لم تُرجع شيئاً (وسمُ فترةٍ مفقودٌ أو مختلفٌ) فواجباتُه كلُّها.
       ٣· فإن لم يُغلَق الواجبُ أصلاً وله تسميعٌ مسجَّل، فآخرُ تسميعِ حفظٍ
          في السجلّ — فالتسميعُ هو الواقعُ الذي بلغه الطالب. */
  let done = hifzDone(asgTermOf(plan.studentId));
  if (!done && typeof asgOf === "function") done = hifzDone(asgOf(plan.studentId));
  if (!done) {
    const rec = dbArr("recitations")
      .filter(r => r && String(r.studentId) === String(plan.studentId) &&
                   String(r.kind || "").indexOf("حفظ") > -1 && r.toS)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) ||
                      (Number(b.ts) || 0) - (Number(a.ts) || 0))[0];
    if (rec) done = { toS: rec.toS, toA: rec.toA, date: rec.date, kind: "hifz" };
  }

  /* =========================================================================
     ٤· وموضعٌ وضعه المعلّمُ بيده في واجبٍ لم يُسمَّع بعد
     -------------------------------------------------------------------------
     «حفظُ اليوم من البقرة ١ إلى ٥، واليومُ الذي عليه حفظٌ بعد ذلك جاء
     بسورةٍ أخرى تماماً — لازم يكمل السورة إلى نهايتها».

     والسببُ أنّ الأيّامَ القادمة تُبنى على موضع الخطة، وموضعُها ما يزال
     حيث كان (طه)، فتعديلُ المعلّمِ غيّر الواجبَ ولم يُغيّر الخطة — ولا
     يجوز أن يُغيّرها النظامُ من تلقائه. فيبقى اليومُ البقرةَ وما بعده طه:
     قولان متناقضان في طالبٍ واحد.

     فالموضعُ المرجعيُّ صار يُقرأ من قولِ المعلّم نفسِه: آخرُ واجبِ حفظٍ
     **لم يُسمَّع** وسَمه بيده هو موضعُ الطالب الآن، فتُبنى عليه أيّامُه
     القادمة. ولا يُكتب في الخطة شيء — حسابٌ محضٌ عند العرض — ولا تتغيّر
     بياناتُ الطالب ولا ارتباطُه.

     ولا تُتجاوَز آياتُه: المأخوذُ **مبتدأُ** الواجب لا ما بعد منتهاه، فلا
     يُحسب محفوظاً ما لم يُسمَّع — والتقدّمُ إلى ما بعده يبقى بالاعتماد
     وحدَه (advancePlanAfter) كما كان.
     ========================================================================= */
  /* ولا يحكم تعديلُ يومٍ على يومٍ قبله: المرجعُ ما كان تاريخُه في اليوم
     المطلوب أو قبله — وإلّا جرّ واجبُ غدٍ موضعَ اليومِ إليه. */
  const edDay = String(forDate || (todayISO()));
  const edPend = (asgOf(plan.studentId))
    .filter(a => a && String(a.kind || "").replace("_makeup", "") === "hifz" &&
                 a.status === "pending" && a.edited && Number(a.fromS) > 0 &&
                 /* ليومِه هو لا لما بعده: اليومُ التالي يبتدئ بعد
                    منتهاه لا عند مبتدئه — وذلك تتولّاه مرتبةُ الجدول */
                 (!edDay || String(a.date) === edDay) &&
                 /* وتعديلٌ سبقه التسميعُ فسقط وسمُه لا يكون مرجعاً:
                    حُكمُ asgEditStale واحدٌ هنا وهناك */
                 !(asgEditStale(a)))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) ||
                    (Number(b.editedTs) || 0) - (Number(a.editedTs) || 0))[0];
  /* موضعُ الخطة إن كان أحدثَ من كلّ قولٍ قبله — تعديلِ معلّمٍ أو تسميع */
  const _posTs = Number(plan.hifzPosTs) || 0;
  if (_posTs && Number(plan.hifzFromS) > 0) {
    const _dTs = done ? (Number(done.closedAt) || Number(done.ts) || 0) : 0;
    const _eTs = edPend ? (Number(edPend.editedTs) || 0) : 0;
    if (_posTs > _dTs && _posTs > _eTs) {
      return { s: Number(plan.hifzFromS),
               a: skipBasmala(Number(plan.hifzFromS), Number(plan.hifzFromA) || 1),
               after: false, byPlan: true, dir: dirOf(plan.direction) };
    }
  }

  if (edPend) {
    /* ولا يعلو على تسميعٍ جاء بعده: الأحدثُ منهما هو القول */
    const newer = !done ||
      String(edPend.date) >= String(done.date || "") ||
      (Number(edPend.editedTs) || 0) > (Number(done.closedAt) || 0);
    if (newer) {
      return { s: Number(edPend.fromS),
               a: skipBasmala(Number(edPend.fromS), Number(edPend.fromA) || 1),
               after: false, byTeacher: true,
               dir: dirOf(edPend.direction) };
    }
  }

  /* (E2) آخرُ حفظٍ قبل اليوم راسبٌ أو فائت: يُعاد من مبتدئه */
  {
    const _all = (asgTermOf(plan.studentId) || []).concat(asgOf(plan.studentId));
    const _last = _all.filter(a => a && String(a.kind || "").replace("_makeup", "") === "hifz" &&
                    Number(a.fromS) > 0 && _day && String(a.date) < _day)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || (Number(b.ts) || 0) - (Number(a.ts) || 0))[0];
    if (_last && _bad(_last) && (!done || String(_last.date) >= String(done.date || ""))) {
      return { s: Number(_last.fromS), a: skipBasmala(Number(_last.fromS), Number(_last.fromA) || 1),
               after: false, retry: true, dir: dirOf(_last.direction || plan.direction) };
    }
  }

  if (done && done.toS) {
    /* بلغ آخر السورة ولم يتمّ تكرارها: يعود إلى أوّلها لا إلى ما بعدها */
    const rep = repeatNext(plan, done);
    if (rep) return { s: rep.s, a: skipBasmala(rep.s, rep.a), after: true,
                      repeat: true, round: rep.round, of: rep.of, note: rep.note };

    /* الآية التالية لآخر ما أُنجز بحسب الاتجاه.
       كان التعليق يقول «الاتجاه يحكم» والكود يجمع دائماً: طالبٌ تنازليّ
       أنهى «الناس ١-٦» يبدأ حفظه التالي من «الناس ٧» — آيةٌ لا وجود لها.
       و advancePlanAfter تصلحه لاحقاً، لكنّ الطالب يرى الموضع الباطل
       بينهما، ويبقى كما هو إن تعذّر جلب جدول المصحف. */
    /* طرفُ الاستئناف وجهتُه — asgStepEdge تشرح القاعدة، ولا يقع الموضعُ
       التالي داخل ما سُمِّع، ولا يعلو افتراضُ الركن على ما مشى عليه */
    const _e = asgStepEdge(plan, done, "hifz");
    const nx = stepFrom(_e.s, _e.a, _e.dir);
    /* والصفرُ علامةُ «آخرِ السورة السابقة» في التنازليّ تترجمها
       fixBackwardStarts من جدول المصحف. وكانت skipBasmala تمحوها فتصير
       الآيةَ الأولى: فطالبٌ تنازليٌّ عبر حدَّ سورته يرتدّ إلى أوّلها لا
       إلى آخرها — ولا يجد fixBackwardStarts علامةً يصحّحها. */
    return { s: nx.s, a: nx.a === 0 ? 0 : skipBasmala(nx.s, nx.a),
             after: true, dir: _e.dir };
  }
  /* بلا سجلٍّ سابق: بدايةُ خطته، وإلا سورةُ بداية ركن الحفظ من الخطة
     الافتراضية، وإلا موضعُه الحالي. */
  const ps = pillarStartOf("hifz");
  const _s0 = Number(plan.hifzFromS) || ps || Number(plan.currentS) || 0;
  const _pa = !Number(plan.hifzFromS) && ps && typeof pillarStartAyahOf === "function" ? pillarStartAyahOf("hifz") : 0;
  return { s: _s0,
           a: skipBasmala(_s0, Number(plan.hifzFromA) || _pa || Number(plan.currentA) || 1),
           after: false };
}

/* =========================================================================
   أثرُ الخطة الافتراضية في واجب اليوم
   -------------------------------------------------------------------------
   كانت أركانُ «خطة التسميع الافتراضية» تُضبط ولا يقرأ منها المولّدُ إلا
   التشغيلَ والاسمَ وحدَّ الاجتياز: فاتجاهُ كلّ ركنٍ وبدايتُه وكمّيتُه حبرٌ
   على ورق. والأسوأُ أن المراجعة والتلاوة كانتا تأخذان اتجاهَ الحفظ
   وبدايتَه من سجلّ الخطة — فلا استقلالَ لركنٍ عن ركن.

   القاعدةُ هنا: ما ضُبط للركن يحكم واجبَه. و«تخصيصي» تعني أن الركن لا
   يفرض اتجاهاً فيُترك لخطة الطالب، وكذلك الحقلُ الفارغ.
   ========================================================================= */
const HW_PILLAR = { hifz: "hifz", fix: "tathbit", rev: "review", tilawah: "tilawah" };

function defPillar(hwKey) {
  const k = HW_PILLAR[String(hwKey)];
  if (!k) return null;
  return (sysPrgCfg("sys_default").pillars || {})[k] || null;
}

/* «من الفاتحة» تصاعدٌ و«من الناس» تنازل — وما عداهما لا يفرض شيئاً */
/* =========================================================================
   ترجيحُ اتجاه الطالب على افتراض الركن
   -------------------------------------------------------------------------
   «ما زال الاتجاهُ تنازليّاً فقط» — والسببُ هنا:

     plan.dirSet ? dirOf(plan.direction)
                 : (pillarDirOf(t.k) || dirOf(plan.direction))

   فاختيارُ المعلّم لا يُقرأ إلّا إن حملت الخطةُ علامةَ dirSet. وهذه
   العلامةُ تُكتب في spSyncEnginePlan وحدَها، أي عند حفظ بطاقة الطالب بعد
   إضافتها. فكلُّ خطةٍ أُنشئت قبلها — أو أُنشئت من مسارٍ آخر (بنّاءُ
   البرنامج، الاستيراد، الترحيل) — تحمل direction صحيحاً بلا dirSet،
   فيعلو عليها افتراضُ الركن ويحكم مكانَ اختيار المعلّم. وإن كان افتراضُ
   الركن «من الناس» صار كلُّ طلّاب هذه الخطط تنازليّين مهما اختِير لهم،
   والبطاقةُ تعرض اختيارَهم بينما يُولَّد الواجبُ بغيره.

   والقاعدةُ الآن: خطةٌ تحمل اتجاهاً مكتوباً فقد اختير لها — بعلامةٍ أو
   بغيرها. والافتراضُ لمن لا اتجاهَ له أصلاً. ولا تُكتب بياناتٌ ولا
   تُرحَّل: الترجيحُ عند القراءة وحدَها.
   ========================================================================= */
/* =========================================================================
   (٧٤٧) «خطةُ الطالب تصاعديّة، وتفاصيلُ واجب المراجعة تقول: من الناس إلى الفاتحة»
   -------------------------------------------------------------------------
   بطاقةُ الطالب تعرض اتجاهَ المراجعة من bplOf: ما حُفظ في بطاقته، ولطالب الخطة الافتراضية
   ما في الخطة، وإلّا «من الفاتحة». والمحرّكُ كان يقرأ planDirOf: revDirection في سجلّ الخطة،
   فإن غاب (لم تُحفظ البطاقةُ قطّ، أو أخذ الطالبُ قيمَها من الخطة الافتراضية) فاتجاهُ **الحفظ** —
   فطالبٌ يحفظ «من الناس» تُولَّد مراجعتُه تنازليّةً والبطاقةُ تقول تصاعديّة.
   فاتجاهُ المراجعة: ما اختير في البطاقة، ثمّ ما في الخطة الافتراضية لطالبها، وإلّا كما كان (planDirOf) —
   والبطاقةُ تعرض ما لم يُحدَّد بالاتجاه نفسِه (bplRevDirShown). خاصٌّ بالمراجعة: planDirOf على حاله.
   ========================================================================= */
function revDirFor(plan, st) {
  try {
    const p0 = (st && st.plan) || {};
    /* ما اختير في بطاقته صراحةً */
    if (String(p0.revDir || "").trim()) return dirOf(p0.revDir);
    /* وطالبُ الخطة الافتراضية: اتجاهُ مراجعتها إن حُدّد فيها فعلاً (خطة مسجده إن كانت) — لا الافتراضيُّ
       المبنيُّ في sysPrgCfg («من الفاتحة») الذي لم يختره أحد */
    if (st && typeof stuOnDefaultPlan === "function" && stuOnDefaultPlan(st)) {
      const d = defRevDirStored(st);
      if (d) return dirOf(d);
    }
    /* وما لم يُحدَّد فكما كان (مثالُ القبول: «من الناس» يراجع من الناس) */
    return planDirOf(plan, "rev");
  } catch (e) {
    console.warn("revDirFor:", e);
    return planDirOf(plan, "rev");
  }
}
/* اتجاهُ المراجعة كما حُفظ في الخطة الافتراضية (العامّة ثمّ طبقةُ مسجد الطالب) — فراغٌ إن لم يُضبط */
function defRevDirStored(st) {
  try {
    const pick = c => { const v = ((((c || {}).sys_default || {}).pillars || {}).review || {}).dirRev;
                        return v && String(v) !== "تخصيص" && String(v) !== "تخصيصي" ? String(v) : ""; };
    let v = pick((DB.settings || {}).sysPrgCfg);
    const mv = planForStudent(st && st.id, () => { const mq = planCfgMosque(); return mq ? pick(mq.planCfg) : ""; });
    return mv || v;
  } catch (e) { console.warn("defRevDirStored:", e); return ""; }
}
/* ومقدارُها: لطالب الخطة الافتراضية ما في بطاقته فوق الخطة — كان يُؤخذ من الخطة وحدَها
   (٧٤٦) فيُستبدل مقدارُ الطالب. وغيرُه على حاله (planQtyOf). */
function revQtyFor(st, q0) {
  try {
    if (st && typeof stuOnDefaultPlan === "function" && stuOnDefaultPlan(st)) {
      /* ما في بطاقته، ثمّ ما ضُبط في الخطة — بلا «وجه» مفترضٍ لم يضبطه أحد */
      const dv = (sysDefaultPlanVals(st)) || {};
      const n = Number(PLAN_QTY_NUM[String(((st.plan || {}).revQty) || dv.revQty || "")]) || 0;
      if (n > 0) return n;
    }
  } catch (e) { console.warn("revQtyFor:", e); }
  return q0;
}

function planDirOf(plan, hwKey) {
  if (!plan) return "forward";
  /* واجبُ برنامجٍ مضاف: اتجاهُه من مستوى الطالب */
  if (plan.lvDir && plan.lvDir[hwKey]) return dirOf(plan.lvDir[hwKey]);
  /* المراجعةُ والتلاوةُ لهما اتجاهُهما إن ضُبط */
  if (plan.revDirection && (hwKey === "rev" || hwKey === "tilawah")) {
    return dirOf(plan.revDirection);
  }
  if (plan.dirSet) return dirOf(plan.direction);
  /* اتجاهٌ مكتوبٌ في الخطة = اختيارٌ، وإن غابت العلامة */
  if (String(plan.direction || "").trim()) return dirOf(plan.direction);
  return (pillarDirOf(hwKey)) || "forward";
}

function pillarDirOf(hwKey) {
  const v = defPillar(hwKey);
  const d = v ? String(v.dirRev || v.dir || "").trim() : "";
  /* الفراغُ يعني «لم يُحدَّد» فيُترك لخطة الطالب — وما سواه يُترجم بالمرجع،
     فكان «تصاعدي» و«تنازلي» يُردّان فراغاً كأنّهما لم يُختارا */
  if (!d || d === "تخصيصي" || d === "حسب الطالب") return "";
  return dirOf(d);
}

function pillarStartOf(hwKey) {
  const v = defPillar(hwKey);
  const n = v ? Number(v.start) : 0;
  return isFinite(n) && n > 0 ? n : 0;
}
/* آيةُ الابتداء مع سورة البداية (من «الخيارات») — صفرٌ إن لم تُضبط أو كانت
   الأولى، فيبقى الحكمُ القائم كما هو (الأولى صعوداً، والأخيرةُ نزولاً) */
function pillarStartAyahOf(hwKey) {
  const v = defPillar(hwKey);
  if (!v || !(Number(v.start) > 0)) return 0;
  const a = Number(v.startAyah) || 0;
  return a > 1 ? a : 0;
}

/* نصُّ الكمية مقداراً بالأوجه — بترتيب PLAN_QTY نفسِه */
const PLAN_QTY_NUM = {
  "ربع وجه": 0.25, "نصف وجه": 0.5, "ثلاثة أرباع وجه": 0.75,
  "وجه": 1, "وجهان": 2, "ثلاثة أوجه": 3, "أربعة أوجه": 4,
  "خمسة أوجه": 5, "ستة أوجه": 6, "ثمانية أوجه": 8, "عشرة أوجه": 10,

  /* الكمياتُ الجديدة بالأوجه كذلك، وإلا قرأها المحرّكُ صفراً فلم يولّد
     واجباً. والجزءُ عشرون وجهاً كما في نصّ القائمة، والحزبُ نصفُه. */
  "سُدس وجه": 1 / 6, "خُمس وجه": 0.2, "ثلث وجه": 1 / 3, "ثلثي وجه": 2 / 3,
  "وجه ونصف": 1.5, "وجهين": 2, "وجهين ونصف": 2.5,
  "سبعة أوجه": 7, "تسعة أوجه": 9, "١٢ وجه": 12, "١٥ وجه": 15,
  "جزء ( ٢٠ وجه )": 20, "جزء ونصف ( ٣٠ وجه )": 30, "جزأين ( ٤٠ وجه )": 40,

  "ربع حزب": 2.5, "نصف حزب": 5, "ثلاثة أرباع حزب": 7.5, "حزب كامل": 10,
  "حزب وربع": 12.5, "حزب ونصف": 15, "حزبين": 20, "حزبين ونصف": 25,
  "ثلاثة أحزاب": 30, "أربعة أحزاب": 40, "خمسة أحزاب": 50, "ستة أحزاب": 60,
  "سبعة أحزاب": 70, "ثمانية أحزاب": 80, "تسعة أحزاب": 90, "عشرة أحزاب": 100
};

function pillarQtyOf(hwKey) {
  const v = defPillar(hwKey);
  if (!v) return 0;
  const n = Number(v.qtyNum);
  if (isFinite(n) && n > 0) return n;
  return PLAN_QTY_NUM[String(v.qty || "")] || 0;
}

/* مقدارُ بطاقة هذا الطالب — يكتبه spSyncEnginePlan من st.plan وحدَه، فإن
   لم تُضبط بطاقتُه عاد صفراً ومضى المحرّكُ على ما كان. */
function planQtyOf(plan, hwKey) {
  if (!plan) return 0;
  const k = String(hwKey || "");
  /* (٧٤٦) «الخطةُ الافتراضية وجهٌ ويظهر للطالب وجهان»: سجلُّ خطة الطالب قد يحمل مقداراً قديماً
     (lvQty من مستوى برنامجٍ سابق، أو hifzQtyNum لم يُزامَن لأنّ بطاقتَه كانت على قيم الخطة فلم يُكتب
     لها شيءٌ عند السريان) — والبطاقةُ تعرض مقدارَ الخطة الافتراضية. فطالبُ الخطة الافتراضية مقدارُ حفظه
     ومراجعته منها هي (خطة مسجده إن كانت — sysDefaultPlanVals)، وما لم يُترجَم إلى أوجهٍ يبقى كما كان. */
  if (k === "hifz" || k === "rev") {
    try {
      const st1 = dbArr("students")
        .find(x => x && String(x.id) === String(plan.studentId));
      if (st1 && typeof stuOnDefaultPlan === "function" && stuOnDefaultPlan(st1) &&
          typeof sysDefaultPlanVals === "function") {
        const dv = sysDefaultPlanVals(st1) || {};
        const dn = Number(PLAN_QTY_NUM[String(k === "hifz" ? dv.hifzQty : dv.revQty || "")]) || 0;
        if (dn > 0) return dn;
      }
    } catch (e) { console.warn("planQtyOf/default:", e); }
  }
  /* واجبُ برنامجٍ مضاف: مقدارُه من مستوى الطالب */
  if (plan.lvQty && Number(plan.lvQty[k]) > 0) return Number(plan.lvQty[k]);
  /* مقدارُ البرنامج الثابت يعلو ما في البطاقة لركن الحفظ */
  if (k === "hifz") {
    let pn = String(plan.program || "");
    try {
      const st0 = dbArr("students")
        .find(x => x && String(x.id) === String(plan.studentId));
      if (st0 && st0.program) pn = String(st0.program);
    } catch (e) {}
    const fq = prgFixedQty(pn);
    const fn = fq && typeof PLAN_QTY_NUM !== "undefined" ? Number(PLAN_QTY_NUM[fq]) : 0;
    if (fn > 0) return fn;
  }
  const n = (k === "hifz") ? Number(plan.hifzQtyNum)
          : (k === "rev" || k === "tilawah") ? Number(plan.revQtyNum)
          : 0;
  return (isFinite(n) && n > 0) ? n : 0;
}

/* =========================================================================
   التوليد
   ========================================================================= */
/* =========================================================================
   «يولّد ما وضعه المعلّمُ أو الإدارةُ لليوم — والنظامُ لا يضع شيئاً من خياله»
   -------------------------------------------------------------------------
   كان ركنُ الواجب يُولَّد متى كان مفعَّلاً في إعدادات النظام العامّة
   (hwTypes) وكان اليومُ من أيامه الافتراضية — ولو لم تضبط الإدارةُ لهذا
   الطالب بعينه شيئاً من ذلك الركن. فيرى المعلّمُ عند الطالب تثبيتاً
   ومراجعةً لم يضعهما أحد، ويزيد عددُ واجباته من تلقاء النظام.

   فصار الركنُ لا يُولَّد إلّا بأثرٍ من الإدارة أو المعلّم في خطة هذا
   الطالب بعينها:

     • جدولُ أيامٍ ضُبط لهذا الركن في خطته (plan.hwDays[kind]) — أيّاً كان،
       فضبطُه قصدٌ صريح.
     • أو مقدارٌ ضُبط له في بطاقته (hifzQtyNum · revQtyNum · amount).
     • أو سورةُ ابتداءٍ ضُبطت له (hifzFromS · revFromS).
     • والتثبيتُ خاصّةً: قاعدتُه في خطة الطالب مضبوطةٌ صراحةً (fixation=true)
       — لا بافتراضٍ عامّ.

   وما لم يُضبط له شيءٌ لا يُولَّد، ولا يُحذف من النظام ركنٌ ولا إعداد:
   hwTypes وافتراضاتُها باقيةٌ كما هي، وتُقرأ في المقدار والجدولة لمن ضُبط
   له الركنُ أصلاً.
   ========================================================================= */
/* =========================================================================
   مفاتيحُ الأركان في بطاقة الطالب تُطاع
   -------------------------------------------------------------------------
   «أضفتُ للطالب أربعةَ واجباتٍ فظهر له وللإدارة ثلاثة»: مفاتيحُ الحفظ
   والمراجعة والتثبيت في بطاقة الطالب تُحفظ في st.plan (hifzOn · revOn ·
   tatOn) ولا يقرؤها المحرّك — فالتثبيتُ المفعَّلُ لا يُولَّد، والمراجعةُ
   المطفأةُ تبقى تُولَّد. فما تراه الإدارةُ في البطاقة غيرُ ما يجده المعلّمُ
   والطالب.

   فيُقرأ المفتاحُ هنا: المطفأُ صراحةً لا يُولَّد، والتثبيتُ المفعَّلُ صراحةً
   يُولَّد (من آخر الدروس المنجزة كما كان). وما لم يُضبط في البطاقة أصلاً
   يمضي على القاعدة السابقة كما هو.
   ========================================================================= */
function stuPillarToggle(plan, k) {
  try {
    const st = dbArr("students")
      .find(x => x && String(x.id) === String(plan.studentId));
    const p = (st && st.plan) || {};
    const key = k === "hifz" ? "hifzOn" : k === "rev" ? "revOn" : k === "fix" ? "tatOn" : "";
    if (!key || typeof p[key] !== "boolean") return null;
    return p[key];
  } catch (e) { return null; }
}

/* =========================================================================
   برنامجُ المراجعة: مراجعةٌ فقط
   -------------------------------------------------------------------------
   «في المراجعة يعرض لي المراجعة فقط — لا يوجد بها حفظ». البرنامجُ الذي
   اسمُه مراجعة لا يُولَّد فيه حفظٌ جديد ولا ما يتفرّع من الحفظ (التثبيت
   وتلاوة الدرس الجديد)، وبطاقةُ الطالب تعرض قسمَ المراجعة وحدَه. ولا يُحذف
   من إعدادات الحفظ شيء: تُخفى، وتعود إن انتقل الطالبُ إلى برنامجٍ آخر.
   ========================================================================= */
function progIsRev(name) {
  const n = String(name || "").trim();
  if (!n || n === "—") return false;
  if (spIsSardProg(n)) return false;
  return n.indexOf("مراجع") > -1;
}
/* =========================================================================
   برنامجٌ مقدارُه في اسمه — «برنامج نصف وجه مقاديرُه نصفُ وجهٍ فقط»
   -------------------------------------------------------------------------
   إن حمل اسمُ البرنامج مقداراً من قائمة الكميات (نصف وجه · وجه · وجهان …)
   فذاك مقدارُ الحفظ فيه لا غير: بطاقةُ الطالب لا تعرض غيرَه، والمحرّكُ لا
   يولّد غيرَه — عند الإدارة والمعلّم والطالب سواء. والأطولُ مطابقةً يُقدَّم
   («نصف وجه» لا «وجه»). وما لم يحمل اسمُه مقداراً يبقى كما كان.
   ========================================================================= */
function prgFixedQty(name) {
  let n = String(name || "").replace(/(^|\s)نص(\s+وجه)/g, "$1نصف$2");
  if (!n || n === "—") return "";
  let best = "";
  (typeof PLAN_QTY !== "undefined" ? PLAN_QTY : []).forEach(q => {
    if (n.indexOf(q) > -1 && q.length > best.length) best = q;
  });
  return best;
}

function planIsRevOnly(plan) {
  if (!plan) return false;
  try {
    const st = dbArr("students")
      .find(x => x && String(x.id) === String(plan.studentId));
    return progIsRev((st && st.program) || plan.program);
  } catch (e) { return false; }
}

function planHasPillar(plan, kind) {
  if (!plan) return false;
  const k = String(kind || "").replace("_makeup", "");
  if (k !== "rev" && planIsRevOnly(plan)) return false;   /* برنامجُ مراجعة: لا غيرها */
  const tg = stuPillarToggle(plan, k);
  if (tg === false) return false;                 /* مطفأٌ في بطاقة الطالب */
  if (tg === true && k === "fix") return true;     /* التثبيتُ مفعَّلٌ فيها */
  /* جدولُ أيامٍ مضبوطٌ لهذا الركن في خطته: قصدٌ صريحٌ مهما كانت أيامُه */
  const days = plan.hwDays && plan.hwDays[k];
  if (Array.isArray(days)) return true;
  if (k === "hifz") {
    return Number(plan.hifzFromS) > 0 || Number(plan.hifzQtyNum) > 0 ||
           Number(plan.amount) > 0;
  }
  if (k === "rev") {
    if (Number(plan.revFromS) > 0 || Number(plan.revQtyNum) > 0 || Number(plan.rAmount) > 0) return true;
    /* (٦٨٩) المراجعةُ ركنٌ أساسيٌّ كالحفظ والتثبيت: من له حفظٌ له مراجعة — إلّا ما أُطفئ في بطاقته */
    return planHasPillar(plan, "hifz");
  }
  if (k === "fix") {
    const r = (cur("planRules") || []).find(x => String(x.planId) === String(plan.id));
    if (r && r.rules && r.rules.fixation === true) return true;
    /* (٦٨٦) «الحفظُ يتقدّم ويحفظ الجديد، والتثبيتُ موجود، والمراجعةُ كما في الخطة»: كان
       التثبيتُ لا يُولَّد إلّا بتفعيلٍ صريح (مفتاحُ البطاقة · جدولُ أيامه · قاعدةُ الخطة)، فيأتي
       لطالبٍ ويغيب عن آخر. صار يتبع الحفظَ: من له حفظٌ له تثبيت — إلّا ما أُطفئ صراحةً
       (مفتاحُ البطاقة أعلاه، أو قاعدةُ «التثبيت يلحق الحفظ» مطفأة). */
    if (r && r.rules && r.rules.fixation === false) return false;
    return planHasPillar(plan, "hifz");
  }
  /* التلاوةُ وما تضيفه الإدارةُ من أنواع: لا تُولَّد إلّا بجدولٍ مضبوطٍ لها */
  return false;
}

/* =========================================================================
   واجبُ السرد — واحدٌ في اليوم
   -------------------------------------------------------------------------
   «سرد المحفوظ يكون واجباً واحداً: إعدادُه سورةٌ وآيةٌ من وإلى، والاتجاه».
   يُضبط من «تغيير البرنامج والمستوى» ويُخزَّن في الخطة (sardFromS … sardDir)،
   فيُولَّد منه واجبٌ وحيدٌ كلَّ يوم دوام. وما لم يُضبط له واجبٌ من طلاب
   البرنامج يمضي كما كان — لا يتغيّر عليه شيء.
   ========================================================================= */
/* =========================================================================
   السردُ بلا مقدارٍ ولا مدًى مسبَق (٤٦٤)
   -------------------------------------------------------------------------
   «في السرد يُحدَّد بدون بداية ونهاية — البدايةُ والنهايةُ يحدّدها المعلّم،
   ولا يكون به مقدار مثل ما في الحفظ وجه وغيره». وكان طالبُ السرد الذي لم
   يُضبط له مدًى في بطاقته يسقط إلى توليد الحفظ والمراجعة بمقدارهما (وجه ·
   وجهان) — واجباتٌ ليست من برنامجه. فلطالب السرد واجبٌ واحدٌ كلَّ يوم بلا
   مقدار؛ مداه ما يُدخله المعلّمُ عند التسميع (نوع «السرد» في شاشة التسميع،
   وبدايتُه تُملأ من حيث انتهى). والمدى المضبوطُ مسبقاً من البطاقة يبقى كما
   هو لمن ضُبط له، بلا مقدار.
   ========================================================================= */
function sardDutyOf(plan, st, studentId, dateISO) {
  if (!planIsSard(plan)) return null;
  const fS = Number(plan.sardFromS) || 0, tS = Number(plan.sardToS) || 0;
  const preset = fS > 0 && tS > 0;
  const k = "sard";
  const exists = asgFind(dateISO, studentId, k);
  const dir = sardDirOfPlan(plan);
  /* بعد أوّل يوم: البدايةُ ما بعد آخر جلسةٍ قبل هذا اليوم، والنهايةُ للمعلّم (٤٦٧) */
  const auto = sardStart(studentId, dir, dateISO);
  const rec = {
    id: asgId(dateISO, studentId, k), date: dateISO,
    studentId: String(studentId), student: st.name || "",
    circleId: st.circleId || "", planId: plan.id || "",
    kind: k, kindName: SARD_KIND, unit: "", levelId: "",
    qty: 0,
    fromS: auto ? auto.s : preset ? fS : 0,
    fromA: auto ? auto.a : preset ? Math.max(1, Number(plan.sardFromA) || 1) : 0,
    toS: auto ? 0 : preset ? tS : 0, toA: auto ? 0 : preset ? Math.max(1, Number(plan.sardToA) || 1) : 0,
    direction: dir,
    status: "pending", score: null,
    termId: (activeTermId() || ""),
    ts: Date.now()
  };
  return [exists ? asgPlanMerge(exists, rec) : rec];
}

/* المحرّكُ يقرأ خطةَ مسجدِ الطالب أيّاً كان من فتح النظام — انظر
   planCfgMosque. «-» طالبٌ بلا مسجد: الخطةُ المثبَّتة وحدها عند الجميع.
   الدالّةُ تُغلَّف هنا لا في جسمها: لها مخارجُ كثيرة، والإسنادُ يجري بعد
   رفع التصريح فيحلّ محلّه في كلّ استدعاء. */
generateAssignments = (function (orig) {
  return function (studentId, dateISO) {
    const prev = PLAN_MQ_CTX, prevSc = PLAN_SCOPE_CTX;
    PLAN_MQ_CTX = planStudentMosqueId(studentId) || "-";
    try {
      const st0 = dbArr("students")
        .find(x => x && String(x.id) === String(studentId));
      const pl0 = st0 && typeof planOfStudent === "function" ? planOfStudent(st0) : null;
      PLAN_SCOPE_CTX = (pl0 && pl0.lvScope) || null;
    } catch (e) { PLAN_SCOPE_CTX = null; }
    try { return orig.apply(this, arguments); }
    finally { PLAN_MQ_CTX = prev; PLAN_SCOPE_CTX = prevSc; }
  };
})(generateAssignments);

function generateAssignments(studentId, dateISO) {
  const st = (cur("students") || []).find(x => String(x.id) === String(studentId));
  if (!st) return [];

  /* لا واجب في يومٍ ليس يوم دوامه — القاعدة نفسها التي يحترمها التحضير */
  if (!isDutyDay(st, dateISO)) return [];

  /* «تحضير فقط»: يُحضَّر ولا يُسمَّع — ولو بقيت في سجلّه خطةٌ من قبل */
  if (st.attOnly) return [];

  /* (٦٩٣) «من ينتهي من المستوى المحدَّد له لا يوضع له أيُّ واجب» — لا حفظ ولا تثبيت ولا
     مراجعة حتى يُختبر أو ينقله المشرف (والإشعارُ بجانب اسمه — ٦٩٢) */
  if (stuLvDone(st)) return [];

  /* (E13 · Q5) يومُ إجازة الحلقة لا يولّد واجبات — القاعدةُ المكتوبة. كان isHoliday لا يُسأل
     إلّا في الترحيل، فتُولَّد واجباتُ يومٍ أُعلن إجازة */
  if ((st.circleId != null) && st.circleId !== "" &&
      isHoliday(String(st.circleId), dateISO)) return [];

  /* =======================================================================
     الخطةُ تُقرأ كما تقرؤها شاشاتُ العرض — لا عبر cur()
     -----------------------------------------------------------------------
     «لا واجبات» عند المعلّم والطالب وخطةُ الطالب مضبوطة: cur("plans")
     يمرُّ بحصر المنشأة، وسجلُّ الخطة يُنشأ ببصمة المجمّع وحدَها بلا مسجد.
     ومعلّمُ المسجد نطاقُه مسجدُه، فلا يوسّعه المجمّع — فتسقط الخطةُ من
     قائمته ويُنتج المحرّكُ صفراً من الواجبات، بينما تعرضها بطاقةُ الطالب
     لأنها تقرأ planOfStudent من DB.plans مباشرةً.

     فاختلف المحرّكُ عن العرض في المصدر. وهنا يُوحَّدان: الطالبُ نفسُه
     مرَّ بـ cur("students") أعلاه، فمن رآه فله أن يرى خطتَه — ولا تُفتح
     بهذا رؤيةٌ زائدة. ولا كتابةَ هنا ألبتّة. */
  const plan = planOfStudent(st);
  if (!plan) return [];
  if (planIsFrozen(plan)) return [];          /* خطة مجمَّدة: لا توليد */

  /* برنامجُ سرد المحفوظ بواجبه المضبوط: واجبٌ واحدٌ لا غير */
  const sardOut = sardDutyOf(plan, st, studentId, dateISO);
  if (sardOut) return sardOut;

  const day = dayNameOf(dateISO);
  const out = [];

  /* الشرط اليومي: من ترك واجباً مصيرياً أمس لا يُولَّد له حفظٌ جديد
     اليوم حتى يُغلق متأخّراته — وإلا تراكم الدَّين وهو لا يشعر. */
  let lock = hifzLocked(studentId, dateISO);
  /* (E3) دَينٌ هو الحفظُ نفسُه (راسبٌ «يتوقّف حتى يجتاز») لا يمنع الحفظ: كان القفلُ يمنع
     توليدَه فلا يُعاد فلا يُجتاز أبداً — قفلٌ دائم. الحفظُ المولَّدُ يومَئذٍ هو إعادتُه
     (nextHifzFrom يبدأ من مبتدأ الراسب) */
  if (lock) {
    const _dbt = criticalDebt(studentId, dateISO);
    if (_dbt.length && _dbt.every(x => String(x.kind || "").replace("_makeup", "") === "hifz")) lock = null;
  }

  hwTypes().forEach(t => {
    /* الجدولة: هذا اليوم من أيام هذا الواجب؟
       إلا المصيريَّ حين يكون على الطالب دَينٌ منه — يُولَّد ليُقضى، وإلا
       بقي القفل قائماً بلا سبيلٍ إلى فكّه: مراجعةٌ يومَ الخميس تُترك،
       فيُقفل الحفظ بقيّة الأسبوع ولا تُتاح مراجعةٌ تُغلق الدَّين. */
    /* جدولة الخطة تُرجَّح: طالبٌ متقدّم يحفظ ستّة أيام وآخر ثلاثة */
    /* (٦٨٦) الحفظُ والتثبيتُ كلَّ يوم دوام (isDutyDay أعلاه) — والمراجعةُ وسائرُ الأنواع بأيامها في الخطة */
    /* (٦٨٩) والمراجعةُ كذلك: الأركانُ الثلاثةُ كلَّ يوم دوام */
    const myDays = (t.k === "hifz" || t.k === "fix" || t.k === "rev") ? null : planPillarDays(t.k, plan, studentId);
    const offDay = myDays && myDays.length && day && myDays.indexOf(day) === -1;
    const owed = lock && t.critical;
    if (offDay && !owed) return;

    /* الحفظ الجديد وحده يُمنع — المصيري نفسه يُولَّد ليُقضى */
    if (lock && t.k === "hifz" && !t.critical) return;

    /* أتمّ مستواه وينتظر الاعتماد: يُوقَف حفظُه الجديد حتى يُرقّى — وكانت
       العلامةُ تُرفع وتُبلَّغ الإدارة ولا يتوقّف شيء، فيمضي الطالبُ في
       مستوىً لم يُعتمد له. وسائرُ واجباته تُولَّد ليُتمّ ما عليه. */
    if (plan.awaitingPromotion && t.k === "hifz" && !t.critical) return;

    const id = asgId(dateISO, studentId, t.k);
    const exists = asgFind(dateISO, studentId, t.k);
    /* =====================================================================
       الواجبُ المثبَّتُ الذي لم يُمسَّ يتبع الخطةَ إن تحرّك موضعُها
       ---------------------------------------------------------------------
       «عند التسميع لطالبٍ ويأتي اليومُ الذي بعده أرى أنّ نفس الواجب لا
       يتغيّر — المفترضُ أنّ الخطة تسير كما وضعتها الإدارة».

       والسببُ أنّ واجبَ اليوم كان يُثبَّت في السجلّ أوّلَ ما يُفتح يومُه
       (todayAssignments بـ persist)، ثمّ لا يُعاد حسابُه أبداً: «لا يُعاد
       توليدُ ما وُلّد». فإن أُثبت قبل أن يُعتمد واجبُ أمسِ بقي على الموضع
       القديم وإن تقدّمت الخطةُ بعده — فيرى المعلّمُ الواجبَ نفسَه في يومين.

       فصار المثبَّتُ الذي لم يمسَّه أحدٌ يُعاد حسابُ موضعِه من الخطة:
       لا حالتُه ولا تقييمُه ولا ارتباطاتُه — الموضعُ والمقدارُ وحدَهما.
       ولا يُمَسُّ ما مسَّته يد: ما سُمّع، أو قُسّم جلساتٍ، أو عدّله
       المعلّمُ بنفسه (edited)، أو خرج عن «بانتظار».
       ===================================================================== */
    const follows = exists && asgFollowsPlan(exists);
    if (exists && !follows) { out.push(exists); return; }   /* لا يُعاد توليد ما وُلّد */

    /* ولا يُولَّد ركنٌ لم تضعه الإدارةُ أو المعلّمُ في خطة هذا الطالب —
       والمحفوظُ لا يُمَسُّ: ما كُتب في السجلّ يبقى ويُعرض كما هو، فإنّما
       المنعُ عن إنشاءِ ما لم يطلبه أحد. */
    if (!planHasPillar(plan, t.k)) { if (exists) out.push(exists); return; }

    const rec = {
      id, date: dateISO,
      studentId: String(studentId), student: st.name || "",
      circleId: st.circleId || "", planId: plan.id || "",
      kind: t.k, kindName: t.h, unit: t.unit,
      /* المستوى يُوسَم على الواجب: بدونه تُحسب واجبات مستوىً سابق في
         تقدّم اللاحق، فيبدأ الطالب مرقّىً بعشرين وجهاً لم يعملها. */
      levelId: plan.levelId || "",
      /* كمّيةُ الركن من خطته الافتراضية، وإلا مقدارُ نوع الواجب العام */
      /* مقدارُ بطاقة هذا الطالب أوّلاً — هو ما يراه المعلّمُ والإدارةُ
         والطالب. فإن لم تُضبط بطاقتُه فكمّيةُ ركنه من البرنامج، وإلا
         مقدارُ نوع الواجب العامّ. (planQtyOf لا تُرجع شيئاً إلا من بطاقةٍ
         ضُبطت، فخططُ الطلاب القديمةُ لا يتبدّل لها مقدار.) */
      qty: planQtyOf(plan, t.k) || pillarQtyOf(t.k) || Number(t.qty) || 0,
      status: "pending",          /* pending · done · failed · missed */
      score: null,
      termId: (activeTermId() || ""),
      ts: Date.now()
    };

    if (t.fromLessons) {
      /* قاعدة «التثبيت يلحق الحفظ» معطَّلة: لا يُولَّد */
      if (!planRuleOn(plan.id, "fixation")) return;
      /* التثبيت: مداه من آخر الدروس لا من مقدارٍ ثابت — ما قبل حفظ هذا اليوم */
      const _h = out.find(x => x && String(x.kind || "") === "hifz" && Number(x.fromS) > 0);
      const r = fixRangeFor(studentId, _h
        ? { s: Number(_h.fromS), a: Number(_h.fromA) || 1, dir: _h.direction, qty: Number(_h.qty) || 1 }
        : fixUpTo(studentId, dateISO), dateISO);
      if (!r) return;                          /* لا دروس بعد: لا تثبيت */
      rec.fromS = r.fromS; rec.fromA = r.fromA;
      rec.toS = r.toS; rec.toA = r.toA;
      rec.lessons = r.lessons;
      rec.note = r.byAmount ? ("بمقدار " + r.lessons + " دروس قبل الحفظ") : ("من آخر " + r.lessons + " دروس");
    } else if (t.k === "hifz") {
      const from = nextHifzFrom(plan, dateISO);
      /* (٦٤٣) أتمّ مدى مستواه ولا تكرارَ عليه: لا حفظَ من سور المستوى التالي قبل الانتقال
         (اختبارٌ أو اعتمادٌ أو تلقائيّ) — والمحفوظُ قبلُ لا يُمسّ */
      if (!from.repeat) {
        const _rgG = lvGuardRange(plan, st);
        if (_rgG && Number(from.s) > 0 && lvKey(_rgG.dir, from.s, from.a || 1) > lvKey(_rgG.dir, _rgG.end.s, _rgG.end.a || 999)) {
          /* (٦٧٦) وواجبُ اليوم المحفوظُ قبلُ من خارج المستوى لا يُعرض ما لم يُسمَّع */
          if (exists && exists.status === "done") out.push(exists);
          return;
        }
      }
      rec.fromS = from.s; rec.fromA = from.a;
      /* اختيارُ المعلّم لهذا الطالب يعلو افتراضَ البرنامج — لا خلطَ بين
         خطة الطالب وخطة البرنامج العامة.
         واتجاهُ السير الذي حُسم في nextHifzFrom هو نفسُه هنا، وإلّا حُسب
         المدى في جهةٍ ويُبتدأ من طرفِ جهةٍ أخرى. */
      rec.direction = from.dir || planDirOf(plan, "hifz");
      if (from.repeat) {
        rec.isRepeat = true; rec.round = from.round; rec.ofRounds = from.of;
        rec.note = from.note;
      }
      /* النهاية تُحسب من جدول المصحف بعد التوليد — fillAsgRanges */
    } else {
      /* النطاق أوّلاً: مراجعةٌ تدور في مدى تعود إلى أوّله إذا بلغت آخره */
      /* واجبُ البرنامج المضاف يمشي باتجاه مستواه (plan.lvDir)، وما عداه كما كان */
      const planDir = t.k === "rev" ? revDirFor(plan, st)          /* (٧٤٧) اتجاهُ مراجعة الطالب من خطته */
        : plan.lvDir && plan.lvDir[t.k] ? dirOf(plan.lvDir[t.k]) : dirOf(plan.direction);
      const scNext = scopeNext(t.k, null, null, planDir) ? (function () {
        const lastSc = asgTermOf(studentId)
          .filter(a => String(a.kind).replace("_makeup", "") === t.k &&
                       a.status === "done" && a.toS)
          .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
        return scopeNext(t.k, lastSc ? lastSc.toS : null,
                         lastSc ? lastSc.toA : null, planDir);
      })() : null;

      const lkNext = scNext ? null : linkedNext(t.k, studentId, planDir);
      const jump = scNext || lkNext;

      if (jump) {
        rec.fromS = jump.surah; rec.fromA = jump.ayah;
        rec.direction = planDir;
        if (t.k === "rev") rec.qty = revQtyFor(st, rec.qty);
        if (jump.looped) rec.note = "عاد من بداية نطاقه";
        revClampStart(rec, plan);          /* لا تتجاوز المراجعةُ ما حُفظ */
        if (rec._noRev) {                  /* (٤٦٥) لا محفوظَ يُراجَع بعد */
          delete rec._noRev;
          const touched = exists && (exists.status !== "pending" || exists.edited ||
                                     (Array.isArray(exists.parts) && exists.parts.length));
          if (!touched) return;
        }
        out.push(exists ? asgPlanMerge(exists, rec) : rec);
        return;
      }

      /* الاتجاهُ يُحسم قبل التقدّم لا بعده: كان يُسنَد في آخر السطور،
         و stepFrom تقرؤه قبل إسناده فتمضي تصاعداً دائماً. */
      rec.direction = t.k === "rev" ? revDirFor(plan, st) : planDirOf(plan, t.k);
      /* (٧٤٧) ومقدارُ مراجعته ما في بطاقته — لطالب الخطة الافتراضية: بطاقتُه فوق الخطة */
      if (t.k === "rev") rec.qty = revQtyFor(st, rec.qty);

      /* المراجعة والتلاوة تبدآن من حيث انتهى آخرُ ما سُمّع من نوعها —
         والفارقُ من نوعها كذلك، كما في الحفظ سواءً بسواء */
      const lastOf = function (list) {
        return (list || [])
          /* كالحفظ: ما سُمِّع، أو مجدولٌ قبل هذا اليوم — «وكذلك المراجعة» */
          .filter(a => a && String(a.kind || "").replace("_makeup", "") === t.k &&
                       a.toS &&
                       (a.status === "done" || String(a.date) < String(dateISO)))
          .sort((a, b) => String(b.date).localeCompare(String(a.date)) ||
                          (Number(b.ts) || 0) - (Number(a.ts) || 0))[0];
      };
      /* والمرتبتان كما في الحفظ: الفترةُ النشطة ثمّ واجباتُه كلُّها */
      const last = lastOf(asgTermOf(studentId)) ||
                   (lastOf(asgOf(studentId)));

      /* وموضعُ الخطة للمراجعة كالحفظ: الأحدثُ هو القول */
      const _rPos = Number(plan.revPosTs) || 0;
      const _rNew = (t.k === "rev" || t.k === "tilawah") && _rPos &&
        Number(plan.revFromS) > 0 &&
        _rPos > (last ? (Number(last.closedAt) || Number(last.ts) || 0) : 0);

      if (_rNew) {
        rec.fromS = Number(plan.revFromS);
        rec.fromA = Math.max(1, Number(plan.revFromA) || 1);
      } else if (last) {
        const nx = stepFrom(last.toS, last.toA, rec.direction);
        rec.fromS = nx.s; rec.fromA = nx.a;
        /* (٧٤٣) آخرُ المصحف في اتجاه المراجعة لا بعدَه شيء (stepFrom يقف عنده): تعود إلى أوّل المحفوظ */
        if (t.k === "rev" && Number(nx.s) === Number(last.toS) && Number(nx.a) === Number(last.toA)) rec._wrapHome = true;
      } else {
        /* أوّلُ واجبٍ من نوعه: سورةُ بداية ركنه هو. وكان يبدأ من
           hifzFromS — بدايةِ الحفظ — فتُنسخ بدايةُ ركنٍ على ركن.
           والآيةُ صفرٌ في التنازليّ: يترجمها fixBackwardStarts إلى
           آخر آيةٍ في السورة. */
        /* موضعٌ محمولٌ من فترةٍ سابقة أولى من بداية الركن: الطالبُ بلغه
           فعلاً وإن طُويت واجباتُ فترته. */
        const cp = (plan.carryPos || {})[t.k];
        const ps = pillarStartOf(t.k);
        /* سورةُ ابتداء المراجعة المختارة للطالب أوّلاً */
        const rv = (t.k === "rev" || t.k === "tilawah") && plan.revFromS
          ? { s: Number(plan.revFromS), a: Number(plan.revFromA) || 1 } : null;
        if (cp && cp.s) { rec.fromS = cp.s; rec.fromA = cp.a || 1; }
        else if (rv) { rec.fromS = rv.s; rec.fromA = rv.a; }
        else if (ps) { rec.fromS = ps; rec.fromA = pillarStartAyahOf(t.k) || 1; }
        else if (plan.hifzFromS) { rec.fromS = plan.hifzFromS; rec.fromA = plan.hifzFromA || 1; }
      }
      revClampStart(rec, plan);            /* لا تتجاوز المراجعةُ ما حُفظ */
      delete rec._wrapHome;
    }

    /* لا محفوظَ يُراجَع بعد (٤٦٥): لا مراجعة — إلّا ما مسّه المعلّمُ اليوم فيبقى */
    if (rec._noRev) {
      delete rec._noRev;
      const touched = exists && (exists.status !== "pending" || exists.edited ||
                                 (Array.isArray(exists.parts) && exists.parts.length));
      if (!touched) return;
    }

    out.push(exists ? asgPlanMerge(exists, rec) : rec);
  });

  /* تلاوةُ الدرس الجديد — تتبع حفظَ هذا اليوم وتسبقه بمقداره */
  try { asgTilNew(out, plan, st, studentId, dateISO); } catch (e) { console.warn("asgTilNew:", e); }

  /* (٧٤٠) «لا يجوز إدراجُ الدرس نفسِه في أكثر من واجبٍ في اليوم الواحد تحت أيّ ظرف» */
  try { asgNoOverlap(out); } catch (e) { console.warn("asgNoOverlap:", e); }

  return out;
}

/* =========================================================================
   (٧٤٠) منعُ التداخل بين الحفظ الجديد والتثبيت والمراجعة — بنطاق الآيات لا باسم السورة
   -------------------------------------------------------------------------
   المحرّكُ يحدّ التثبيتَ بما قبل الحفظ (fixRangeFor) والمراجعةَ بما قبل التثبيت (hifzLimitFor)،
   وهذا حارسٌ أخير على الناتج نفسِه: الأولويةُ للحفظ ثمّ التثبيت ثمّ المراجعة؛ فالواجبُ الأدنى إن
   دخل نطاقَ أعلى منه قُصّ عند الآية التي تسبقه في جهة سيره، وإن بدأ داخلَه سقط. ولا يُمسّ واجبٌ
   سمّعه المعلّمُ أو عدّله أو بدأه — ذاك سجلٌّ لا توزيع.
   ========================================================================= */
function asgNoOverlap(out) {
  if (!Array.isArray(out) || out.length < 2) return out;
  const ORDER = ["hifz", "fix", "rev"];
  const base = a => String((a && a.kind) || "").replace("_makeup", "");
  const has = a => a && Number(a.fromS) > 0;
  const dirK = a => (dirOf(a.direction));
  /* النطاقُ متّصلٌ في ترتيب جهة سيره لا في ترتيب المصحف: «الناس ١ ← الإخلاص ٣» تنازلاً يضمّ الناس
     كلَّها والفلق كلَّها ومطلعَ الإخلاص — فيُقاس بالرتبة في الجهة نفسِها */
  const span = (a, dir) => {
    const f = progRank(a.fromS, a.fromA || 1, dir);
    const t = Number(a.toS) > 0 ? progRank(a.toS, a.toA || 1, dir) : f;
    return [Math.min(f, t), Math.max(f, t)];
  };
  const free = a => a.status === "pending" && !a.edited && !(Array.isArray(a.parts) && a.parts.length);
  const drop = new Set();
  ORDER.forEach((k, i) => {
    out.filter(a => base(a) === k && has(a) && free(a)).forEach(a => {
      const dir = dirK(a);
      for (const hk of ORDER.slice(0, i)) {
        for (const o of out) {
          if (drop.has(o) || base(o) !== hk || !has(o)) continue;
          if (dirK(o) !== dir) continue;          /* جهتان مختلفتان: لا يُقاس بالرتبة — يبقى على حدود المحرّك */
          const A = span(a, dir), O = span(o, dir);
          if (A[1] < O[0] || O[1] < A[0]) continue;                       /* لا تداخل */
          if (A[0] < O[0]) {
            const f0 = progRank(o.fromS, o.fromA || 1, dir) === O[0] ? [o.fromS, o.fromA || 1] : [o.toS, o.toA || 1];
            const pv = progPrev(f0[0], f0[1], dir);
            if (pv && Number(pv.s) > 0 && Number(pv.a) > 0 && progRank(pv.s, pv.a, dir) >= A[0]) {
              console.warn("(٧٤٠) قُصّ «" + k + "» عند تداخله مع «" + hk + "»", a.fromS + ":" + a.fromA, "→", pv.s + ":" + pv.a);
              a.toS = pv.s; a.toA = pv.a; a.ovTrim = true;
              continue;
            }
          }
          console.warn("(٧٤٠) سقط «" + k + "» لدخوله نطاقَ «" + hk + "»", a.fromS + ":" + a.fromA);
          drop.add(a);
          return;
        }
      }
    });
  });
  if (drop.size) for (let i = out.length - 1; i >= 0; i--) if (drop.has(out[i])) out.splice(i, 1);
  return out;
}

/* =========================================================================
   تلاوةُ الدرس الجديد — تسبق الحفظ بمقداره
   -------------------------------------------------------------------------
   «تلاوةُ الجديد تكون سابقةَ الحفظ: إذا كان حفظُه وجهاً تكون تلاوةُ الجديد
   تسبق الحفظ بوجه. وإذا تخلّف الطالبُ عن تسميع اليوم يكون الواجبُ نفسُه
   غداً لا يتغيّر.»

   فلا موضعَ لها ولا مقدارَ في الخطة: تُشتقّ من واجب الحفظ في يومها —
   مقدارُها مقدارُه، واتجاهُها اتجاهُه، ومبتدؤها الآيةُ التي بعد منتهاه.
   فهي درسُ الغد يُتلى اليوم. ولأنها تتبع الحفظ، فإن لم يُسمِّع الطالبُ
   بقي حفظُ الغد هو حفظُ اليوم (rollForward) وبقيت تلاوتُه هي هي.

   ومنتهى الحفظ يُحسب من جدول المصحف (rangeEnd) — وهو غير متزامن، فيُحفظ
   في ذاكرةٍ مؤقّتةٍ للعرض ويُعاد الرسمُ حين يصل، كما تفعل
   asgProjectStarts. ولا تُكتب الخطةُ ولا يُمَسُّ موضعُ الحفظ.
   ========================================================================= */
const TIL_AHEAD = {};

function tilAheadRange(h, qty) {
  /* «التلاوةُ بعد الحفظ على نفس المقدار الموضوع له في خطة الطالب»: تبدأ بعد
     منتهى الحفظ كما هو في الواجب (إن كان له منتهًى)، ومقدارُها مقدارُ خطته */
  const q = Number(qty) > 0 ? Number(qty) : Number(h && h.qty);
  if (!h || !(Number(h.fromS) > 0) || !(Number(h.fromA) > 0) || !(q > 0)) return null;
  
  const dir = dirOf(h.direction);
  const hasEnd = Number(h.toS) > 0 && Number(h.toA) > 0;
  const key = [h.fromS, h.fromA, hasEnd ? h.toS + ":" + h.toA : "", h.qty, q, h.unit || "", dir].join("|");
  if (Object.prototype.hasOwnProperty.call(TIL_AHEAD, key)) return TIL_AHEAD[key] || null;
  TIL_AHEAD[key] = null;                              /* قيدَ الحساب */
  const qAy = function (nx) {
    if (Number(nx.a) > 0) return Promise.resolve(nx);
    if (typeof Quran === "undefined" || !Quran.ayahCount) return Promise.resolve(null);
    return Promise.resolve(Quran.ayahCount(Number(nx.s))).then(function (c) {
      return Number(c) > 0 ? { s: Number(nx.s), a: Number(c) } : null; });
  };
  Promise.resolve(hasEnd ? { surah: Number(h.toS), ayah: Number(h.toA) }
                         : rangeEnd(Number(h.fromS), Number(h.fromA), Number(h.qty), h.unit, dir))
    .then(function (e) {
      if (!e || !(Number(e.surah) > 0)) return null;
      const nx = stepFrom(Number(e.surah), Number(e.ayah), dir);
      return nx && Number(nx.s) > 0 ? qAy(nx) : null;
    })
    .then(function (st0) {
      if (!st0) { TIL_AHEAD[key] = 0; return null; }
      return Promise.resolve(rangeEnd(st0.s, st0.a, q, h.unit, dir)).then(function (e2) {
        TIL_AHEAD[key] = [st0.s, st0.a,
          e2 && Number(e2.surah) > 0 ? Number(e2.surah) : 0,
          e2 && Number(e2.surah) > 0 ? Number(e2.ayah) : 0];
        mount();
      });
    })
    .catch(function () { TIL_AHEAD[key] = 0; });
  return null;
}

/* تُطابَق التلاوةُ على حفظ قائمتها — بعد التوليد وبعد رصف الأيّام القادمة */
function asgTilFollow(list) {
  if (!Array.isArray(list)) return;
  const h = list.find(x => x && String(x.kind || "") === "hifz");
  list.forEach(function (a) {
    if (!a || a.aheadKind !== "hifz") return;
    if (a.status && a.status !== "pending") return;   /* ما سُمِّع لا يُمَسّ */
    if (a.edited) return;                              /* ولا ما عدّله المعلّم */
    if (!h) return;
    let pq = 0;
    try {
      const pl = planOfStudent({ id: a.studentId || h.studentId });
      pq = pl ? Number(planQtyOf(pl, "hifz")) || 0 : 0;
    } catch (e) { pq = 0; }
    const r = tilAheadRange(h, pq);
    a.qty = pq || Number(h.qty) || a.qty; a.unit = h.unit || a.unit; a.direction = h.direction || a.direction;
    if (r) { a.fromS = r[0]; a.fromA = r[1]; if (r[2]) { a.toS = r[2]; a.toA = r[3]; } delete a.pendingAhead; }
  });
}

function asgTilNew(out, plan, st, studentId, dateISO) {
  if (!plan || plan.tilNew !== true) return;
  if (planIsRevOnly(plan)) return;            /* برنامجُ مراجعة: لا تلاوةَ لحفظٍ لا يُولَّد */
  const h = out.find(x => x && String(x.kind || "") === "hifz");
  const id = asgId(dateISO, studentId, "tilawah");
  const exists = asgFind(dateISO, studentId, "tilawah");
  /* تلاوةٌ أنتجها مسارُ الأنواع العامّ تُرفع: هذه هي تلاوةُ الطالب */
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i] && String(out[i].kind || "") === "tilawah") out.splice(i, 1);
  }
  if (exists && !asgFollowsPlan(exists)) { out.push(exists); return; }
  if (!h) { if (exists) out.push(exists); return; }   /* لا حفظَ اليوم: لا تلاوةَ له */

  const rec = {
    id, date: dateISO,
    studentId: String(studentId), student: st.name || "",
    circleId: st.circleId || "", planId: plan.id || "",
    kind: "tilawah", kindName: "تلاوة الدرس الجديد",
    aheadKind: "hifz",
    unit: h.unit, qty: Number(h.qty) || 0, direction: h.direction,
    levelId: plan.levelId || "",
    fromS: h.fromS, fromA: h.fromA,
    status: "pending", score: null,
    termId: (activeTermId() || ""),
    ts: Date.now()
  };
  const one = [h, rec];
  asgTilFollow(one);
  /* ولا يُعرض مبتدأٌ لم يُحسب بعد على أنه مبتدأ: إلى أن يصل منتهى الحفظ
     يُترك المدى فارغاً فلا يُقرأ «من حيث يبدأ الحفظ» */
  if (rec.fromS === h.fromS && rec.fromA === h.fromA) { rec.pendingAhead = true; rec.toS = 0; rec.toA = 0; }
  out.push(exists ? asgPlanMerge(exists, rec) : rec);
}

/* =========================================================================
   أيُّ واجبٍ مثبَّتٍ يتبع الخطةَ، وأيُّ حقولِه تُؤخذ منها
   -------------------------------------------------------------------------
   يتبعها ما كان «بانتظار» ولم يمسَّه أحد. ولا تُؤخذ منها إلّا حقولُ
   الموضع والمقدار: فلا حالةٌ ولا تقييمٌ ولا تاريخٌ ولا معرّف، ولا حقلُ
   ارتباطٍ البتّة — لا طالبٌ ولا حلقةٌ ولا مسجدٌ ولا مجمّعٌ ولا برنامجٌ
   ولا خطةٌ ولا مستوى.
   ========================================================================= */
/* حقولُ المصدر: ما تُمليه الخطةُ ويُقاس عليه الاختلاف */
const ASG_PLAN_FIELDS = ["fromS", "fromA", "qty", "unit",
                         "direction", "isRepeat", "round", "ofRounds", "lessons"];

/* =========================================================================
   وتعديلُ المعلّمِ يُحترم حتى يسبقَه ما حُفظ فعلاً
   -------------------------------------------------------------------------
   «وفي واجب الغد لا يعطيني نفسَ مقدارِ الذي سمّعه الطالبُ اليوم — يُكمل
   على السورة من حيث انتهى أمسِ، من الآية التي بعده».

   وواجبُ الغد قد يكون مثبَّتاً في السجلّ قبل تسميعِ اليوم؛ فإن مسّه
   المعلّمُ بتعديلٍ وُسم edited — والوسمُ يُخرجه من متابعة الخطة أبداً.
   فيُسمَّع اليومُ ويتقدّم موضعُ الخطة، وواجبُ الغد جامدٌ على المدى الذي
   سُمِّع بعينه: يُطلب من الطالب أن يحفظ ما حفظه أمسِ.

   فحدُّ احترامِ التعديل: أن لا يكون ما حُفظ قد جاوز مبتدأَه. فتعديلُ
   المعلّمِ قرارٌ في «ما يُحفظ بعدُ» لا أمرٌ بإعادةِ ما فُرغ منه؛ ومتى بلغ
   المحفوظُ مبتدأَ الواجب المعدَّل سقط الوسمُ وعاد يتبع الخطةَ كأخواته.

   وهذا لركن الحفظ وحدَه: المراجعةُ والتثبيتُ مدارُهما في المحفوظ أصلاً،
   فلا يُنقض تعديلُهما بوقوعه داخله. والتعويضُ (_makeup) مستثنىً قبلَها
   بسطرٍ: له موضعُه الذي أُنشئ له.
   ========================================================================= */
function asgEditStale(a) {
  if (!a || !a.edited) return false;
  if (String(a.kind || "").replace("_makeup", "") !== "hifz") return false;
  const fS = Number(a.fromS) || 0, fA = Number(a.fromA) || 0;
  if (!(fS > 0 && fA > 0)) return false;
  /* =======================================================================
     ولا يُنقض التعديلُ إلّا بتسميعٍ جاء بعده
     -----------------------------------------------------------------------
     «عدّلتُ الحفظَ البقرة ١ إلى ٥ فجاءني غيرُ الذي وضعتُه»: طالبٌ بلغ
     حفظُه طه، فأعاده معلّمُه إلى البقرة عمداً — وكان مجرّدُ وقوع المدى في
     المحفوظ يُسقط التعديلَ فيرتدّ الواجبُ إلى موضع الخطة (طه). وذلك نقضُ
     قرارِ معلّمٍ بالظنّ: إعادةُ موضعٍ ضعيفٍ أمرٌ مقصودٌ لا خطأ.

     فالميزانُ الزمن: الوسمُ لا يسقط إلّا إذا أُغلق واجبُ حفظٍ **بعد**
     التعديل وتجاوز المحفوظُ مبتدأَه — وتلك هي صورةُ «واجبِ غدٍ مسّه
     المعلّمُ قبل تسميع اليوم فجمد على ما سُمِّع». وما لا وقتَ لتعديله
     (سجلٌّ قديمٌ قبل هذه الرقعة) يُحترم ولا يُنقض.
     ======================================================================= */
  const ed = Number(a.editedTs) || 0;
  if (!ed) return false;
  let last = 0;
  (asgOf(a.studentId)).forEach(function (x) {
    if (!x || String(x.kind || "").replace("_makeup", "") !== "hifz") return;
    if (x.status !== "done") return;
    const t = Number(x.closedAt) || Number(x.ts) || 0;
    if (t > last) last = t;
  });
  if (!(last > ed)) return false;
  const _dir = dirOf(a.direction) === "backward" ? "backward" : "forward";
  const span = hifzSpanOf(a.studentId, _dir);
  if (!span) return false;
  const edge = span.hi;                  /* أبعدُ ما حُفظ في جهة السير */
  if (!(edge && Number(edge.s) > 0)) return false;
  /* مبتدأُ الواجب داخلَ ما حُفظ أو على طرفه: التعديلَ سبقه الواقع */
  return progRank(edge.s, Number(edge.a) || 1, _dir) >= progRank(fS, fA, _dir);
}

/* =========================================================================
   موضعُ الخطة الأحدثُ من تعديل المعلّم يُتبَع
   -------------------------------------------------------------------------
   «الإدارةُ وضعت الأنعام ١ والمعلّمُ والطالبُ يريان الفاتحة ٥»: واجبُ اليوم
   عدّله المعلّمُ قبلُ فوُسم edited، ثمّ غيّرت الإدارةُ موضعَ الخطة — فبقي
   الواجبُ على تعديل المعلّم وتعرض البطاقةُ موضعَ الإدارة.

   والقاعدةُ في هذا النظام «الأحدثُ هو القول» (spSyncEnginePlan): فإن
   كُتب موضعُ الخطة بعد تعديل المعلّم اتُّبع، وإن عدّل المعلّمُ بعده بقي
   تعديلُه. ولا يُمسّ واجبٌ سُمِّع أو قُسِّم — يحرسه ما بعد هذا السطر.
   ========================================================================= */
function asgPlanNewer(a) {
  try {
    const k = String(a.kind || "").replace("_makeup", "");
    const plan = planOfStudent({ id: a.studentId });
    if (!plan) return false;
    const pos = Number(k === "hifz" ? plan.hifzPosTs
                     : (k === "rev" || k === "tilawah") ? plan.revPosTs : 0) || 0;
    const ed = Number(a.editedTs) || Number(a.ts) || 0;
    return pos > 0 && ed > 0 && pos > ed;
  } catch (e) { return false; }
}

function asgFollowsPlan(a) {
  if (!a || a.status !== "pending") return false;
  if (a.edited && !asgEditStale(a) && !asgPlanNewer(a)) return false;   /* عدّله المعلّمُ بيده */
  if (a.settled) return false;
  if (Array.isArray(a.parts) && a.parts.length) return false;
  if (Number(a.doneQty) > 0) return false;
  if (String(a.kind || "").indexOf("_makeup") > -1) return false;   /* تعويضٌ له موضعُه */
  /* وله تسميعٌ مسجَّل: يُقرأ من السجلّ كلِّه لا من المصفّى — فحجبُ نطاقٍ
     لا يجعل الواجبَ بكراً فيُزاح موضعُه وقد سُمّع فعلاً. */
  const recs = dbArr("recitations");
  if (recs.some(function (r) { return r && String(r.asgId) === String(a.id); })) return false;
  if (typeof asgDone === "function" && asgDone(a)) return false;
  return true;
}

/* ويُطابَق حقلاً حقلاً: المختلفُ وحدَه يُؤخذ.

   ولا يُستبدل قائمٌ بفراغ: المولّدُ قد يعجز عن الموضع — خطةٌ لم تُضبط
   بداياتُها، أو ركنٌ بلا سورة ابتداء، أو جدولُ المصحف لم يصل — فيعود
   بموضعٍ خالٍ (fromS صفرٌ أو لا شيء). وكانت هذه الحالُ تمحو مدى الواجب
   المحفوظ: «الحفظ كان من آل عمران ١ إلى ٦ فصار من ١ إلى ١»، و«المراجعة
   اختفت» — لأنّ موضعَها صار فراغاً فلم يبقَ ما يُعرض.

   فالقاعدةُ: لا يُؤخذ من المولّد إلّا موضعٌ صحيحٌ (سورةٌ وآيةٌ موجبتان)،
   ولا مقدارٌ إلّا موجباً، ولا وحدةٌ ولا اتجاهٌ إلّا غيرَ فارغين. وما عجز
   عنه المولّدُ يبقى في السجلّ كما هو. */
function asgPlanDiff(exists, rec) {
  if (!(Number(rec.fromS) > 0 && Number(rec.fromA) > 0)) return null;
  const out = {};
  let diff = false;
  const empty = function (k, v) {
    if (k === "qty") return !(Number(v) > 0);
    if (k === "unit" || k === "direction") return !String(v || "").trim();
    if (k === "fromS" || k === "fromA") return !(Number(v) > 0);
    return v === undefined || v === null || v === "";
  };
  ASG_PLAN_FIELDS.forEach(function (k) {
    const v = rec[k] === undefined ? null : rec[k];
    const o = exists[k] === undefined ? null : exists[k];
    /* الفارغُ لا يُكتب فوق قائمٍ — ويُكتب إن كان القائمُ فارغاً مثلَه */
    if (empty(k, v) && !empty(k, o)) return;
    if (String(o) !== String(v)) { out[k] = v; diff = true; }
  });
  /* المنتهى يُؤخذ إن أملته الخطةُ (التثبيت)، وإلّا فُرّغ ليُعاد حسابُه من
     المقدار حين يتبدّل المبتدأ — ولا يُفرَّغ بلا سبب، وإلّا دارت الكتابةُ
     بلا نهاية: يُفرَّغ فيملؤه fillAsgRanges فيُفرَّغ ثانيةً. */
  const hasEnd = rec.toS != null && rec.toA != null;
  if (hasEnd) {
    if (String(exists.toS) !== String(rec.toS) || String(exists.toA) !== String(rec.toA)) {
      out.toS = rec.toS; out.toA = rec.toA; diff = true;
    }
  } else if (diff && (out.fromS !== undefined || out.fromA !== undefined)) {
    if (exists.toS != null || exists.toA != null) { out.toS = null; out.toA = null; }
  }
  /* والملاحظةُ المولَّدةُ تُنقل إن وُجدت، ولا تُمحى ملاحظةٌ قائمةٌ بفراغ */
  if (rec.note && String(rec.note) !== String(exists.note || "")) {
    out.note = rec.note; diff = true;
  }
  return diff ? out : null;
}

/* نسخةٌ للعرض: الأصلُ لا يُمَسُّ هنا — الكتابةُ موضعُها todayAssignments */
function asgPlanMerge(exists, rec) {
  if (!exists) return rec;
  if (!asgFollowsPlan(exists)) return exists;
  const d = asgPlanDiff(exists, rec);
  return d ? Object.assign({}, exists, d) : exists;
}

/* =========================================================================
   ما لم يُولَّد اليومَ ولماذا — بالحرّاس أنفسِهم لا بتخمين
   -------------------------------------------------------------------------
   «إذا وضعتُ لطالبٍ حفظاً ومراجعةً وتثبيتاً تظهر ثلاثةُ واجباتٍ لا واجبٌ
   واحد». وحين يغيب نوعٌ كان يغيب صامتاً، فلا يعرف المعلّمُ ولا الإدارةُ
   أسقط أم لم يحن يومُه أم ينقصه شرطُه. فيُكتب السببُ في موضعه.

   وهي تمرّ على الحرّاس نفسِها التي في generateAssignments بترتيبها، فلا
   تقول إلّا ما وقع فعلاً. ولا تكتب شيئاً ولا تولّد واجباً.
   ========================================================================= */
function asgSkipWhy(studentId, dateISO) {
  const out = [];
  try {
    const st = (cur("students") || []).find(x => String(x.id) === String(studentId));
    if (!st) return out;
    if (!isDutyDay(st, dateISO)) return out;
    if (st.attOnly) return out;
    const plan = planOfStudent(st);
    if (!plan || planIsFrozen(plan)) return out;
    /* طالبُ السرد بواجبه المضبوط: واجبُه واحدٌ — لا يُقال عن غيره «لم يُضبط» */
    if (planIsSard(plan)) return out;   /* (٤٦٤) واجبُه السردُ وحدَه، مضبوطاً أو لا */

    const day = dayNameOf(dateISO);
    const lock = hifzLocked(studentId, dateISO);

    const revOnly = planIsRevOnly(plan);
    hwTypes().forEach(t => {
      if (revOnly && t.k !== "rev") return;               /* برنامجُ مراجعة: لا يُسأل عن غيرها */
      if (asgFind(dateISO, studentId, t.k)) return;      /* مولَّدٌ فعلاً */
      /* «المراجعة 2 موجودةٌ في البرامج لا في الخطة الافتراضية»: واجبُ برنامجٍ
         مضافٌ لم يُطبَّق مستواه على هذا الطالب ليس من خطته أصلاً — فلا يُذكر
         عنده «لم يُضبط». ويُذكر سببُه إن كان من خطته (له أيامٌ فيها). */
      if (t.prgDuty && !(plan.hwDays && Array.isArray(plan.hwDays[t.k]))) return;
      /* وبالحارس نفسِه الذي في المولّد: ركنٌ لم يُضبط لهذا الطالب.
         والتثبيتُ المطفأُ صراحةً يُقال بلفظه كما كان، فلا يختلط المُطفأُ
         بما لم يُضبط أصلاً. */
      if (!planHasPillar(plan, t.k)) {
        const pr = (cur("planRules") || []).find(x => String(x.planId) === String(plan.id));
        const off = t.fromLessons && pr && pr.rules && pr.rules.fixation === false;
        const tgOff = stuPillarToggle(plan, t.k) === false;
        out.push({ h: t.h, why: tgOff
          ? "مُطفأٌ في خطة الطالب"
          : off
          ? "قاعدةُ «التثبيت يلحق الحفظ» مُطفأةٌ في خطته"
          : "لم يُضبط هذا الركنُ في خطة الطالب" });
        return;
      }
      const myDays = (t.k === "hifz" || t.k === "fix" || t.k === "rev") ? null : planPillarDays(t.k, plan, studentId);   /* (٦٨٦ · ٦٨٩) */
      const offDay = myDays && myDays.length && day && myDays.indexOf(day) === -1;
      if (offDay && !(lock && t.critical)) {
        out.push({ h: t.h, why: "ليس يومَه في جدولة هذا الطالب" }); return;
      }
      if (lock && t.k === "hifz" && !t.critical) {
        out.push({ h: t.h, why: "موقوفٌ حتى تُغلق متأخّراتُ أمس" }); return;
      }
      if (plan.awaitingPromotion && t.k === "hifz" && !t.critical) {
        out.push({ h: t.h, why: "بانتظار اعتماد ترقية المستوى" }); return;
      }
      if (t.fromLessons) {
        if (!planRuleOn(plan.id, "fixation")) {
          out.push({ h: t.h, why: "قاعدةُ «التثبيت يلحق الحفظ» مُطفأةٌ في خطته" }); return;
        }
        if (!fixRangeFor(studentId, fixUpTo(studentId, dateISO), dateISO)) {
          out.push({ h: t.h, why: "أوّلُ يومٍ في الخطة، أو لا محفوظَ قبل موضع الحفظ يُثبَّت" }); return;   /* (٦٨٩) */
        }
      }
    });
  } catch (e) { console.warn("asgSkipWhy:", e); }
  return out;
}
window.asgSkipWhy = asgSkipWhy;

/* واجبات اليوم مولَّدةً ومحفوظةً — تُحفظ عند أول عرض فتصير سجلاً يُتابَع */
function todayAssignments(studentId, dateISO, persist) {
  const d = dateISO || (attDate());
  const list = generateAssignments(studentId, d);

  if (persist) {
    if (!Array.isArray(DB.assignments)) DB.assignments = [];
    list.forEach(a => {
      /* تلاوةٌ لم يُحسب مبتدؤها بعد لا تُثبَّت: تُثبَّت في الرسم التالي بمداها */
      if (a && a.pendingAhead) return;
      const old = (cur("assignments") || []).find(x => String(x.id) === String(a.id));
      if (!old) {
        DB.assignments.push(a);
        persistSet("assignments", a);
        return;
      }
      /* وما تحرّك موضعُه بتقدّم الخطة يُكتب — إن كان يتبعها أصلاً.
         والكتابةُ هنا وحدَها: العرضُ (persist=false) لا يكتب شيئاً. */
      if (a !== old && typeof asgFollowsPlan === "function" && asgFollowsPlan(old)) {
        const d = asgPlanDiff(old, a);
        if (d) {
          Object.keys(d).forEach(function (k) { old[k] = d[k]; });
          persistSet("assignments", old);
        }
      }
    });
    /* النهاية تُترجم من جدول المصحف: «وجه» تصير «من البقرة ١ إلى ٧» */
    try {
      if (window.fillAsgRanges) window.fillAsgRanges(list);
      /* البدايات المعلَّمة بالصفر: آيتها آخر السورة — تُجلب من الجدول */
      if (window.fixBackwardStarts) window.fixBackwardStarts(list).then(n => { if (n) mount(); });
      /* والتصاعديُّ كذلك: بدايةٌ تجاوزت سورتَها تُردُّ إلى التالية */
      if (window.fixForwardStarts) {
        window.fixForwardStarts(list).then(n => {
          if (n && window.fillAsgRanges) window.fillAsgRanges(list);
          if (n) mount();
        });
      }

      /* وسمُ بلوغ آخر السورة قد يفوت وقتَ الإغلاق — جدولُ المصحف يُجلب
         من الشبكة وقد لا يكون حاضراً — فيبقى الواجبُ بلا وسمٍ ولا يقع
         التكرارُ أبداً. يُعاد الفحصُ على آخر حفظٍ منجَزٍ لم يُوسَم. */
      const unmarked = (cur("assignments") || [])
        .filter(a => String(a.studentId) === String(studentId) &&
                     String(a.kind).indexOf("hifz") === 0 &&
                     a.status === "done" && a.toS && a.surahEnd === undefined)
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
      if (unmarked && typeof markSurahEnd === "function") {
        markSurahEnd(unmarked).then(v => { if (v) mount(); });
      }
    } catch (e) {}
  }
  /* =======================================================================
     ويرى الثلاثةُ ما يراه الآخر: الإدارةُ والمعلّمُ والطالب
     -----------------------------------------------------------------------
     «كلُّ شيءٍ موجودٍ عند أيٍّ منهم يجب أن يكون موحَّداً»: هذه كانت تردّ
     المولَّدَ وحدَه، وبطاقةُ المعلّم تردّ المحفوظَ مع المولَّد بقاعدة
     asgMergeByKind. فواجبٌ مثبَّتٌ لا يولّده المحرّكُ — كالفارق
     (hifz_makeup)، أو ركنٍ أُخرج من خطته بعد أن كُتب واجبُه — يراه
     المعلّمُ ولا تراه الإدارةُ ولا الطالب.

     فصار المخرجُ واحداً من موضعٍ واحد: المحفوظُ أولى بنوعه، وما لم
     يُثبَّت بعدُ يُكمَّل من المولّد. والكتابةُ أعلاه على المولَّد وحدَه
     كما كانت — لا تُكتب هنا حروفٌ جديدة.
     ======================================================================= */
  {
    const saved = (cur("assignments") || []).filter(a => a &&
      String(a.studentId) === String(studentId) && String(a.date) === String(d));
    return asgMergeByKind(saved, list);
  }
  return list;
}

/* =========================================================================
   القواعد
   ========================================================================= */

/* واجبٌ سابقٌ يقفل ما بعده حتى يُسمَّع */
function asgBlocked(a) {
  if (!a) return "";
  /* (٦٥٩) ويُلوَّن بما تشترطه واجباتُ البرنامج */
  const _pgB = prgDutyGate(a);
  if (_pgB) return _pgB;
  const before = hwBlockedBy(a.kind);
  if (!before) return "";
  const prev = asgFind(a.date, a.studentId, before);
  if (!prev || prev.status === "done") return "";
  return hwType(before).h;
}

/* متأخّرات الطالب: ما لم يُسمَّع ولم يُعوَّض */
function asgDebts(studentId) {
  /* من الفترة النشطة وحدها: متأخّرات دورةٍ انتهت لا تُطالَب في دورةٍ جديدة */
  return asgTermOf(studentId).filter(a =>
    (a.status === "failed" || a.status === "missed") &&
    !a.settled);
}

/* إغلاق الواجب بنتيجة التسميع */
window.asgClose = function (asgIdStr, score, recitationId) {
  const a = (cur("assignments") || []).find(x => String(x.id) === String(asgIdStr));
  if (!a) return null;

  /* الحارس في الإغلاق لا في العرض: التلوين يُنبِّه والمنع يمنع */
  if (asgGateCheck(a)) return null;

  /* سجلُّ فترةٍ مؤرشفة لا يُكتب — ولو فُتح يومُها */
  if (recLocked(a)) {
    showToast("فترةٌ مؤرشفة — سجلُّها للقراءة لا للتعديل", "warn");
    return null;
  }

  const cfg = planEngineCfg();
  /* بلا تقييم (null أو فراغ) لا يُحسب صفراً: Number(null) = 0 كان يُسقط
     الواجبَ «راسباً» حين يُغلق بجلساتٍ لم يُرصد لها تقييم — والتقييمُ فيها
     اختياريّ في نموذجها. */
  const sc = (score == null || score === "") ? NaN : Number(score);
  a.score = isFinite(sc) ? sc : null;
  a.recitationId = recitationId || "";
  a.closedAt = Date.now();

  /* دون الحدّ: رسوبٌ يُعاد غداً ويمنع التقدّم */
  const pl = (cur("plans") || []).find(p => String(p.studentId) === String(a.studentId));
  const redoOn = pl ? planRuleOn(pl.id, "lowEval") : true;
  /* الإعادة تُرفع عن كبار السن: التقييم يُرصد ولا يُعاد الواجب */
  const stEl = (cur("students") || []).find(x => String(x.id) === String(a.studentId));
  const easeEl = elderEased(stEl);

  /* =====================================================================
     حدُّ الاجتياز وما يُفعل دونه — من إعداد الركن نفسِه
     ---------------------------------------------------------------------
     كان الحدُّ واحداً لكلّ الأركان (hwRedoBelow)، و«إن لم يجتز» يُضبط في
     خطة التسميع الافتراضية ولا يقرؤه أحد: pillarRule معرَّفةٌ ولا تُنادى.
     فالرسوبُ إعادةٌ دائماً، ولا «توقّفٌ حتى يجتاز» ولا «يمضي ويُسجَّل
     عجزاً». حدُّ الركن من عشرة فيُضرب في عشرة ليُقاس بالمئة.
     ===================================================================== */
  const pKind = String(a.kind).replace("_makeup", "");
  const pv = defPillar(pKind);
  const pPass = pv ? Number(pv.pass) : 0;
  const bar = (isFinite(pPass) && pPass > 0) ? pPass * 10 : cfg.redo;
  const onFail = (pv && pv.onFail) || "repeat";

  const below = !easeEl && redoOn && isFinite(sc) && sc < bar;
  a.status = (below && onFail !== "pass") ? "failed" : "done";

  /* «يمضي ويُسجَّل عجزاً»: يُغلق ناجحاً ويُوسَم بالعجز فلا يضيع الخبر */
  if (below && onFail === "pass") a.belowPass = true; else delete a.belowPass;
  /* «تتوقّف الخطة حتى يجتاز»: يُحسب دَيناً مصيريّاً مهما كان نوعه،
     فيُقفل الحفظُ الجديد حتى يُغلق — ولا يُجمَّد سجلُّ الخطة، إذ المجمَّدُ
     لا يُولَّد له واجبٌ أصلاً فلا يجد سبيلاً إلى الاجتياز. */
  if (below && onFail === "hold") a.holdPlan = true; else delete a.holdPlan;

  persistSet("assignments", a);

  /* (E3) إغلاقُ التعويض أو الإعادة ناجحاً يسوّي الأصل: كان الأصلُ يبقى دَيناً مفتوحاً،
     فيبقى القفلُ قائماً بعد أن عُوّض. التعويضُ بمعرّف أصله (makeupOf)، وإعادةُ الحفظ
     الراسب بمبتدئه نفسِه في يومٍ لاحق */
  if (a.status === "done") {
    const _settle = o => { if (!o || o === a || o.settled === true) return;
      o.settled = true; o.settledBy = String(a.id); o.settledAt = Date.now(); persistSet("assignments", o); };
    const _all = dbArr("assignments");
    if (a.makeupOf) _settle(_all.find(o => o && String(o.id) === String(a.makeupOf)));
    if (String(a.kind || "").replace("_makeup", "") === "hifz" && Number(a.fromS) > 0) {
      _all.filter(o => o && o !== a && String(o.studentId) === String(a.studentId) &&
          String(o.kind || "").replace("_makeup", "") === "hifz" &&
          (o.status === "failed" || o.status === "missed") && o.settled !== true &&
          String(o.date) < String(a.date) &&
          Number(o.fromS) === Number(a.fromS) && (Number(o.fromA) || 1) === (Number(a.fromA) || 1))
        .forEach(_settle);
    }
  }

  /* بلوغ آخر السورة يُرصد هنا: عليه يقوم عدّ التكرار */
  if (a.status === "done" && String(a.kind).indexOf("hifz") === 0) {
    try { markSurahEnd(a); } catch (e) {}
  }

  /* بلوغ المقدار يُفحص بعد كلّ إنجاز: التلقائي يُرقّي، والمشروط يُجمّد ويُبلّغ */
  if (a.status === "done") {
    try { autoPromoteCheck(a.studentId); } catch (e) {}
  }

  /* النجاح يقدّم موضع الخطة بحسب الاتجاه — الرسوب يُبقيه فلا تقدّم.
     والفارقُ (hifz_makeup) حفظٌ سُمِّع، فيقدّم الموضعَ كأصله: وإلّا سمّع
     الطالبُ فارقَ أمسِ ثمّ بدأ غداً من موضعٍ أقدمَ في سورةٍ أخرى. */
  if (a.status === "done" && String(a.kind || "").replace("_makeup", "") === "hifz") {
    try { if (window.advancePlanAfter) window.advancePlanAfter(a); } catch (e) {}
  }

  if (below) {
    const head = "دون " + toArabicDigits(bar) + "٪ — ";
    showToast(head + (onFail === "hold"
        ? "تتوقّف الخطة حتى يجتاز: لا حفظ جديد قبل إغلاقه"
        : onFail === "pass"
          ? "يمضي ويُسجَّل عجزاً"
          : "يُعاد الواجب غداً ويتوقّف التقدّم"),
      onFail === "pass" ? "info" : "warn");
  }
  return a;
};
/* حدُّ الاجتياز وما يُفعل عند الإخفاق من خطة مسجد الطالب عند الجميع */
window.asgClose = (function (orig) {
  return function (asgIdStr) {
    const self = this, args = arguments;
    const a = dbArr("assignments")
      .find(x => x && String(x.id) === String(asgIdStr));
    /* (٧٤٥) واجباتُ اليوم تثبت عند أوّل اعتمادٍ فيه — لا يظهر بعده واجبٌ جديد */
    try { if (a && a.daySnap !== true) asgDaySnap(a); } catch (e) { console.warn("asgDaySnap:", e); }
    return planForStudent(a && a.studentId, () => orig.apply(self, args));
  };
})(window.asgClose);

/* ترحيل واجبات يومٍ فات: يُنادى عند فتح يومٍ جديد */
function rollForward(studentId, fromDate, toDate) {
  /* (٦٩٣) من أنهى مستواه لا واجبَ له، فلا تعويضَ يُرحَّل إليه */
  try {
    const _st = (cur("students") || []).find(x => String(x.id) === String(studentId));
    if (_st && typeof stuLvDone === "function" && stuLvDone(_st)) return 0;
  } catch (e) {}
  /* لا ترحيلَ من يومٍ في فترةٍ مؤرشفة: حسابُها أُقفل */
  try {
    if (termArchived(termOfDate(fromDate))) return 0;
  } catch (e) {}

  /* سياسةُ التعويض من مسجد الطالب */
  const cfg = planEngineCfg(((cur("students") || []).find(x => String(x.id) === String(studentId)) || {}).mosqueId);
  const att = (cur("attendance") || []).find(r =>
    String(r.studentId) === String(studentId) && String(r.date) === String(fromDate));
  let status = att ? String(att.status) : "";
  /* أثرُ الحالة المخصّصة: «يُعفى» كالاستئذان المُعفي، و«عجز» كحاضرٍ لم يسمّع */
  const attEffect = att && att.kind ? ((attCustomOf(att.kind) || {}).effect || "base") : "base";
  if (attEffect === "deficit") status = "";

  /* يوم إجازة الحلقة لا يُحاسَب عليه الطالب — نصّت المواصفات:
     «لكي لا يتأثّر الطلاب ولا تُحسب عليهم متأخّرات تعويضية» */
  const stRec = (cur("students") || []).find(x => String(x.id) === String(studentId));
  if (stRec && typeof isHoliday === "function" &&
      isHoliday(stRec.circleId || "", fromDate)) {
    (cur("assignments") || []).forEach(a => {
      if (String(a.studentId) !== String(studentId)) return;
      if (String(a.date) !== String(fromDate) || a.status !== "pending") return;
      a.status = "excused"; a.settled = true; a.note = "إجازة اضطرارية للحلقة";
      persistSet("assignments", a);
    });
    return 0;
  }

  /* (E6 · Q3) من لم تُفتح شاشتُه يومَها لم تُحفظ واجباتُه، فكان لا يُعوَّض: تعويضُ الغائب يجري
     على الجميع — القاعدةُ المكتوبة. فإن لم يُحفظ لذلك اليوم شيءٌ ثُبّتت واجباتُه المولَّدة
     أوّلاً (ما يفعله فتحُ الشاشة نفسُه)، ثمّ تُعامَل كغيرها. ولا يعمل بأثرٍ رجعيّ: الترحيلُ
     يومٌ بيوم من حين يُنادى */
  if (!(cur("assignments") || []).some(a => a && String(a.studentId) === String(studentId) &&
        String(a.date) === String(fromDate)) && typeof todayAssignments === "function") {
    try { todayAssignments(studentId, fromDate, true); } catch (e) { console.warn("rollForward/gen:", e); }
  }
  const pend = (cur("assignments") || []).filter(a =>
    String(a.studentId) === String(studentId) &&
    String(a.date) === String(fromDate) &&
    a.status === "pending");

  let carried = 0;

  /* (٧٤٢) «في الخطة الافتراضية لا حفظَ بتعويض — إذا كان له واجبان لا يزيد عن واجبين»: طالبُ الخطة
     الافتراضية لا يُرحَّل إليه تعويضٌ ولا فارق. ما فاته يُحسب فائتاً (يدخل العجزَ في التقارير)
     والخطةُ تحمله: الحفظُ يبدأ غداً من آخر ما سُمّع. */
  const _noMk = !!(stRec && typeof stuOnDefaultPlan === "function" && stuOnDefaultPlan(stRec));

  /* (٧٤٣) «درجةُ الالتزام تعمل بالشكل المطلوب»: كانت تُضبط في الخطة وفي بطاقة الطالب ولا يقرؤها شيء
     (stuCommitOf بلا مستدعٍ) — فيُطالَب الجميعُ بالشيء نفسِه أيّاً كانت. وهي «متى يُطالَب الطالبُ بما فاته»
     (SYS_COMMIT)، فتحكم هنا قبل غيرها:
       none           لا مطالبةَ بعجز: ما فاته معفًى ولا يُحسب عجزاً
       present        يُطالَب حالَ الحضور وحدَه: الغيابُ والاستئذانُ معفَيان
       presentAbsent  حالَ الحضور والغياب: الاستئذانُ معفًى (الافتراضيّ — كما كان)
       withExcuse     حالَ الحضور والغياب والاستئذان: الاستئذانُ لا يُعفي
       short          حالَ تسميعِ أقلَّ من المطلوب: الغيابُ والاستئذانُ معفَيان، والناقصُ يُرحَّل */
  let _cm = "presentAbsent";
  try { if (stRec && typeof stuCommitOf === "function") _cm = String(stuCommitOf(stRec) || "presentAbsent"); } catch (e) {}
  const _cmExempt = (a, why) => { a.status = "excused"; a.settled = true; a.note = "درجة الالتزام: " + why; persistSet("assignments", a); };

  /* قواعد هذه الخطة: المعطَّلة منها لا تعمل — كانت تُعرض ولا تُقرأ */
  const plan = (cur("plans") || []).find(p => String(p.studentId) === String(studentId));
  const rules = plan ? planRulesOf(plan.id) : {};

  /* =====================================================================
     التسميع الناقص: الفارقُ يُرحَّل إلى الغد
     ---------------------------------------------------------------------
     carryPartial كانت تكتب shortQty على الواجب فيُحسب عجزاً في التقارير،
     ولا يُنشأ للفارق واجبٌ يقضيه — فالمواصفة «رُحّل الفارق إلى الجلسة
     القادمة» بلا أثر. يُنشأ له تعويضٌ بمقدار الفارق وحدَه، ويُسوَّى
     الأصلُ فلا يُحسب العجزُ مرّتين.
     ===================================================================== */
  if (cfg.onPartial === "carry" && rules.partial !== false && !_noMk && _cm !== "none") {
    (cur("assignments") || []).forEach(a => {
      if (String(a.studentId) !== String(studentId)) return;
      if (String(a.date) !== String(fromDate)) return;
      const short = Number(a.shortQty) || 0;
      if (short <= 0 || a.settled === true) return;

      const cid = asgId(toDate, studentId, a.kind + "_makeup");
      if (!(cur("assignments") || []).some(x => String(x.id) === String(cid))) {
        const rec = Object.assign({}, a, {
          id: cid, date: toDate, status: "pending", score: null,
          qty: short, doneQty: 0, shortQty: 0,
          /* جلساتُ الأصل لا تُنسخ: بنسخها يبدأ الفارقُ وقد سُمّع كلُّه
             فلا يقبل جلسةً جديدة ويبدو مكتملاً وهو لم يُسمَّع. */
          parts: [],
          makeupOf: a.id, settled: false,
          /* «شيل كلمة فارق»: الاسمُ يبقى اسمَ الركن بلا لاحقة. والتمييزُ
             لم يَضِع — النوعُ hifz_makeup، و makeupOf يشير إلى أصله،
             والملاحظةُ أدناه تقول «فارقُ <تاريخ الأصل>». */
          kindName: String(a.kindName || "").replace(/\s*\(فارق\)\s*$/, ""),
          note: "فارقُ " + a.date,
          ts: Date.now()
        });
        if (!Array.isArray(DB.assignments)) DB.assignments = [];
        DB.assignments.push(rec);
        persistSet("assignments", rec);
        carried++;

        /* =================================================================
           «عدم تكرار الآية: إذا كان من آية ١ لا تتكرّر ١ في الذي يبتدئ
           من بعدها، واحسب حفظَ التعديلات التي يضعها المعلّم»
           -----------------------------------------------------------------
           الفارقُ كان يُنسخ من أصله بمداه كلِّه (Object.assign)، فيبتدئ من
           حيث ابتدأ الأصلُ — فيُعيد الطالبُ ما سُمّعه بالأمس. ورآه صاحبُ
           النظام «الأنفال ٧٥ ← الأنفال ٧٥».

           فيُزاح مبتدؤه إلى ما بعد المسمَّع: يُحسب منتهى المقدار المسمَّع
           من مبتدأ الأصل، ثمّ تُؤخذ الآيةُ التي بعده (stepFrom — تعبر
           السورةَ ولا تقف عند حدّها)، ثمّ يُحسب منتهى الفارق من هناك
           بمقداره هو.

           والمبتدأُ المقروءُ هو ما في السجلّ الآن — أي تعديلُ المعلّم
           المحفوظُ إن كان عدّله، لا موضعُ الخطة.

           والحسبةُ وعدٌ (جدولُ المصحف)، والسجلُّ مكتوبٌ قبلها: فيُحدَّث
           حين تصل. وإن تعذّرت بقي المدى كما كان — لا ينكسر الواجب.
           ================================================================= */
        (function (orig, mk, left) {
          const recited = Math.max(0, (Number(orig.qty) || 0) - left);
          if (!(recited > 0) || !(Number(orig.fromS) > 0)) return;
          
          rangeEnd(orig.fromS, orig.fromA, recited, orig.unit, orig.direction)
            .then(function (e) {
              if (!e || !(Number(e.surah) > 0)) return null;
              const nx = stepFrom(e.surah, e.ayah, orig.direction);
              if (!nx || !(Number(nx.s) > 0) || !(Number(nx.a) > 0)) return null;
              mk.fromS = Number(nx.s); mk.fromA = Number(nx.a);
              return rangeEnd(mk.fromS, mk.fromA, left, mk.unit, mk.direction);
            })
            .then(function (e2) {
              if (e2 && Number(e2.surah) > 0) {
                mk.toS = Number(e2.surah); mk.toA = Number(e2.ayah);
              }
              if (Number(mk.fromS) > 0) persistSet("assignments", mk);
            })
            .catch(function () {});
        })(a, rec, short);
      }
      a.settled = true;
      persistSet("assignments", a);
    });
  }

  /* من غادر بعد بلوغ الحدّ يُعفى ممّا لم يُسمَّع: حضر أكثر الحلقة ولم
     يتخلّف. ومن غادر قبله يُحتسب عليه — لا يُعفى من انصرف في أوّلها. */
  const leftShare = (att && att.leftAt && typeof attendedShare === "function")
    ? attendedShare(stRec, att, fromDate) : null;

  pend.forEach(a => {
    /* (٦٩٠) تعويضُ ركنٍ أساسيٍّ لا يُرحَّل ثانيةً إن سُمّع ركنُه في يومه (فقد حملته الخطة)،
       ولا تعويضٌ من خطةٍ سابقة — وإلّا تراكم سلسلةً يوماً بعد يوم وهو لا يُعرض. */
    const _bk = String(a.kind || "").replace("_makeup", "");
    if (ASG_BASIC.indexOf(_bk) > -1 && asgIsMakeup(a)) {
      const _sat = (cur("assignments") || []).some(x => x !== a && String(x.studentId) === String(studentId) &&
        String(x.date) === String(fromDate) && String(x.kind || "").replace("_makeup", "") === _bk && x.status === "done");
      if (_sat || asgMkStale(a, studentId)) {
        a.status = "excused"; a.settled = true;
        a.note = _sat ? "سُمّع ركنُه في يومه" : "تعويضٌ من خطةٍ سابقة";
        persistSet("assignments", a);
        return;
      }
    }
    if (leftShare && leftShare.exempt) {
      a.status = "excused"; a.settled = true;
      a.note = "غادر بعد " + toArabicDigits(leftShare.pct) + "٪ من الحلقة";
      persistSet("assignments", a);
      return;
    }

    if (attEffect === "exempt") {
      a.status = "excused"; a.settled = true;
      a.note = "حالة الحضور: " + attLabel(att.status, att.kind);
      persistSet("assignments", a);
      return;
    }

    /* (٧٤٣) درجةُ الالتزام أوّلاً */
    if (_cm === "none") { _cmExempt(a, "عدم المطالبة بعجز"); return; }
    if (status === "غائب" && (_cm === "present" || _cm === "short")) { _cmExempt(a, "لا مطالبةَ حالَ الغياب"); return; }
    if (status === "مستأذن" && _cm !== "withExcuse") { _cmExempt(a, "لا مطالبةَ حالَ الاستئذان"); return; }

    /* الاستئذان يُعفي — والإعفاء قرارٌ لا إهمال */
    if (status === "مستأذن" && _cm !== "withExcuse" && cfg.onExcuse === "exempt" && rules.excuse !== false) {
      a.status = "excused"; a.settled = true;
      persistSet("assignments", a);
      return;
    }

    /* الغياب: يُضاعف على الغد أو يسقط */
    if (status === "غائب" && (cfg.onAbsence === "drop" || rules.absence === false)) {
      a.status = "missed"; a.settled = true;
      persistSet("assignments", a);
      return;
    }

    a.status = "missed";
    if (_noMk) { a.settled = true; persistSet("assignments", a); return; }
    persistSet("assignments", a);

    /* يُنشأ واجب تعويض في اليوم التالي */
    const cid = asgId(toDate, studentId, a.kind + "_makeup");
    if (!(cur("assignments") || []).some(x => String(x.id) === String(cid))) {
      const rec = Object.assign({}, a, {
        id: cid, date: toDate, status: "pending", score: null,
        makeupOf: a.id, settled: false,
        /* (٦٨٨) لا يتكرّر الوسم: تعويضُ التعويض كان يُكتب «(تعويض) (تعويض) (تعويض)» */
        kindName: String(a.kindName || "").replace(/(\s*\(تعويض\))+\s*$/, "") + " (تعويض)",
        note: "تعويض عن " + a.date,
        ts: Date.now()
      });
      if (!Array.isArray(DB.assignments)) DB.assignments = [];
      DB.assignments.push(rec);
      persistSet("assignments", rec);
      carried++;
    }
  });

  return carried;
}

/* =========================================================================
   معدَّل العجز التراكمي للطالب
   -------------------------------------------------------------------------
   المواصفات: «أيُّ مقدارِ واجبٍ لم يُسمَّع — بغيابٍ أو تقصير — ولم يُفعَّل
   للتعويض، يُحتسب ويُجمَّع في التقارير تحت معدَّل العجز التراكمي، لتعرف
   الإدارةُ مقدارَ تأخّر الطالب عن خطته بالصفحات والأيام».

   لا حقلَ جديد ولا مجموعةَ جديدة: كلُّ ما يلزم مسجَّلٌ في assignments —
   qty و doneQty و shortQty و status و makeupOf و settled. فالعجزُ يُقرأ
   ولا يُخزَّن، فلا يتناقض مع مصدره ولا يحتاج إعادةَ حساب.

   ما يُحتسب عجزاً:
     • واجبٌ فات يومُه ولم يُسمَّع ولم يُنشأ له تعويض   → مقدارُه كلُّه
     • واجبٌ سُمِّع ناقصاً ولم يُرحَّل الفارق             → shortQty
   ولا يُحتسب ما أُنشئ له تعويضٌ: ذاك مطلوبٌ لا ضائع.
   ========================================================================= */
function deficitOf(studentId, sinceISO) {
  const all = dbArr("assignments")
    .filter(a => a && String(a.studentId) === String(studentId));
  const today = todayISO();

  /* الواجباتُ التي أُنشئ لها تعويضٌ لا تُعَدّ ضائعة */
  const madeUp = {};
  all.forEach(a => { if (a.makeupOf) madeUp[String(a.makeupOf)] = 1; });

  let faces = 0, days = 0;
  all.forEach(a => {
    if (sinceISO && String(a.date) < String(sinceISO)) return;
    if (String(a.date) >= today) return;          /* اليومُ وما بعده لم يفت */
    if (madeUp[String(a.id)]) return;             /* له تعويضٌ قائم */
    if (a.settled === true) return;

    const qty = Number(a.qty) || 0;

    /* سُمِّع ناقصاً: الفارقُ وحده */
    if (Number(a.shortQty) > 0) { faces += Number(a.shortQty); days++; return; }

    /* لم يُسمَّع أصلاً */
    const done = Number(a.doneQty) || 0;
    const scored = a.status === "done" || Number(a.score) > 0;
    if (!scored && done <= 0 && qty > 0) { faces += qty; days++; }
  });

  /* الوجهُ نصفُ صفحة في المصحف — والوحدةُ في المشروع «وجه» */
  const pages = Math.round((faces / 2) * 10) / 10;
  return { faces: Math.round(faces * 10) / 10, pages, days };
}

/* نصٌّ مختصر للعرض في التقارير والبطاقات */
function deficitText(studentId, sinceISO) {
  const d = deficitOf(studentId, sinceISO);
  if (!d.faces && !d.days) return "لا عجز";
  return toArabicDigits(d.faces) + " وجه · " +
         toArabicDigits(d.pages) + " صفحة · " +
         toArabicDigits(d.days) + " يوم";
}
window.deficitOf = deficitOf;

/* الفارق حين يُسمَّع أقلّ من المطلوب */
function carryPartial(a, doneQty) {
  const cfg = planEngineCfg();
  if (cfg.onPartial !== "carry") return 0;

  const pl = (cur("plans") || []).find(p => String(p.studentId) === String(a.studentId));
  if (pl && !planRuleOn(pl.id, "partial")) return 0;

  const short = (Number(a.qty) || 0) - (Number(doneQty) || 0);
  if (short <= 0) return 0;

  a.doneQty = Number(doneQty) || 0;
  a.shortQty = short;
  persistSet("assignments", a);
  return short;
}

/* =========================================================================
   محرّك الخطط — المرحلة الثانية
   -------------------------------------------------------------------------
   rollForward كانت مبنيّة ولا يناديها شيء: الواجبات الفائتة تبقى «معلَّقة»
   إلى الأبد، ولا تتحوّل تعويضاً، فتنام سياسات الغياب والاستئذان والنقص
   التي بُنيت. تُنادى الآن عند فتح يومٍ جديد — مرةً واحدة لكل يوم.

   ومعها ما بقي: قواعد الخطة تنتقل من الذاكرة إلى قاعدة البيانات، والخطة
   تُجمَّد وتُفكّ، والطالب يُرقّى إذا أنهى مستواه.
   ========================================================================= */

/* ---------------------------------------------------------------
   الترحيل اليومي
   --------------------------------------------------------------- */
function lastRollDate() {
  try { return localStorage.getItem("mirath_roll") || ""; } catch (e) { return ""; }
}
function setRollDate(d) {
  try { localStorage.setItem("mirath_roll", d); } catch (e) {}
}

/* اليوم السابق لتاريخ */
/* و«أمسِ» كذلك: بالإزاحة المحليّة كان يعود اليومَ نفسَه في المناطق
   الموجبة، فلا تُرى متأخّراتُ أمسِ ولا يُرحَّل فارقُها */
function prevDay(dateISO) {
  const d = new Date(String(dateISO) + "T12:00:00Z");
  if (isNaN(d.getTime())) return "";
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/* يُنادى عند الإقلاع: يرحّل واجبات أمس المعلَّقة إلى اليوم.
   يُنفَّذ مرةً لكل يوم — والعلامة في المتصفح لا في قاعدة البيانات، فلا
   يعطّل مستخدماً آخر إن سبقه إليه. */
window.runDailyRoll = function (force) {
  const today = todayISO();
  if (!force && lastRollDate() === today) return 0;

  /* لا يُرحَّل إلا بعد اكتمال التحميل، وإلا رُحّل على بيانات ناقصة */
  if (!FB_LOADED) return 0;

  const yest = prevDay(today);
  if (!yest) return 0;

  /* (E14) الأيّامُ منذ آخر ترحيلٍ كلُّها لا الأمسُ وحدَه — كان واجبُ الخميس لا يُرحَّل أبداً إن
     كانت الجمعةُ عطلةً لم يُفتح فيها التطبيق. سبعةُ أيّامٍ حدٌّ، ومن آخر ترحيلٍ فقط (لا بأثرٍ
     رجعيّ قبل أوّل تشغيل). والتعويضُ بمعرّفٍ ثابت فلا يتكرّر إن رحّل جهازان */
  const days = [yest];
  const last = String(lastRollDate() || "");
  if (last && last < yest) {
    let d = prevDay(yest);
    for (let i = 0; i < 6 && d && d > last; i++) { days.unshift(d); d = prevDay(d); }
  }

  let total = 0;
  (cur("students") || []).forEach(st => {
    if (st.status === "متوقف") return;
    days.forEach(dd => { try { total += rollForward(st.id, dd, today) || 0; } catch (e) { console.warn("ترحيلُ " + dd + " للطالب " + st.id + " تعذّر:", e); } });
  });

  setRollDate(today);
  if (total) {
    showToast("رُحّل " + toArabicDigits(total) + " واجباً فائتاً إلى اليوم", "info");
  }
  return total;
};

/* ---------------------------------------------------------------
   قواعد الخطة — من الذاكرة إلى قاعدة البيانات
   ---------------------------------------------------------------
   PLAN_EXTRA كان كائناً في الذاكرة: كل قاعدة تُضبط تضيع مع إعادة التحميل،
   وصفحة الخطة تعرض قيماً ثابتة مكتوبة في الكود لا حال الطالب.
   --------------------------------------------------------------- */
const PLAN_RULE_DEFS = [
  { k: "tilawah",  h: "التلاوة تسبق الحفظ",
    d: "لا يُفتح تسميع الحفظ حتى تُسمَّع التلاوة." },
  { k: "fixation", h: "التثبيت يلحق الحفظ",
    d: "يُشتقّ مدى التثبيت من آخر دروس الحفظ المنجزة." },
  { k: "lowEval",  h: "الإعادة عند الرسوب",
    d: "دون حدّ الاعتماد يُعاد الواجب غداً ويتوقّف التقدّم." },
  { k: "absence",  h: "التعويض عند الغياب",
    d: "الواجب الفائت يُضاف إلى واجب اليوم التالي." },
  { k: "excuse",   h: "الإعفاء عند الاستئذان",
    d: "المستأذن يُعفى من تعويض ما فاته." },
  { k: "partial",  h: "ترحيل الناقص",
    d: "من سمّع أقلّ من مقداره رُحّل الفارق إلى الجلسة القادمة." },
  /* كانت في باني الخطط توجَّل ولا تُعرَّف هنا: لا تُعرض في قواعد الخطة
     ولا يقرؤها المحرّك — فالقفلُ يقع على كلّ خطةٍ بلا استثناء. */
  { k: "openBlocks", h: "التعويض المفتوح يمنع التقدّم",
    d: "لا يُولَّد حفظٌ جديد ما دامت متأخّرةٌ مصيريّة مفتوحة." }
];

function planRulesOf(planId) {
  const rec = (cur("planRules") || []).find(r => String(r.planId) === String(planId));
  const saved = rec ? (rec.rules || {}) : {};
  const out = {};
  PLAN_RULE_DEFS.forEach(r => { out[r.k] = saved[r.k] !== false; });
  return out;
}

/* كتابةُ مجموعةِ قواعدَ دفعةً واحدة على خطة */
function planRulesSeedFrom(planId, rules) {
  if (!rules || typeof rules !== "object") return;
  if (!Array.isArray(DB.planRules)) DB.planRules = [];
  let rec = DB.planRules.find(r => String(r.planId) === String(planId));
  if (!rec) { rec = { id: "pr_" + planId, planId: String(planId), rules: {} };
              DB.planRules.push(rec); }
  const keep = {};
  PLAN_RULE_DEFS.forEach(d => { if (rules[d.k] != null) keep[d.k] = !!rules[d.k]; });
  rec.rules = Object.assign({}, rec.rules || {}, keep);
  rec.ts = Date.now();
  persistSet("planRules", rec);
}

function planRuleOn(planId, key) {
  return planRulesOf(planId)[key] !== false;
}

window.planRuleToggle = function (planId, key, on) {
  if (!Array.isArray(DB.planRules)) DB.planRules = [];
  let rec = DB.planRules.find(r => String(r.planId) === String(planId));
  const _isNew = !rec;
  if (!rec) {
    rec = { id: "pr_" + planId, planId: String(planId), rules: {} };
    DB.planRules.push(rec);
  }
  /* (٥٨٩) «فُعّلت/عُطّلت» بعد قبول الخادم — وإن رُفض عادت القاعدةُ كما كانت */
  const _snap = JSON.parse(JSON.stringify(rec));
  if (!rec.rules) rec.rules = {};
  rec.rules[key] = !!on;
  rec.ts = Date.now();
  return saveOrUndo("planRules", rec, () => {
    if (_isNew) { const k = DB.planRules.indexOf(rec); if (k > -1) DB.planRules.splice(k, 1); }
    else recRestore(rec, _snap);
  }).then(ok => {
    if (!ok) return false;
    showToast((on ? "فُعّلت: " : "عُطّلت: ") +
      ((PLAN_RULE_DEFS.find(x => x.k === key) || {}).h || key), "success");
    return true;
  });
};

/* نسخُ قواعد البرنامج إلى خطةٍ جديدة. لا يُكتب شيءٌ إن لم يضبط البرنامجُ

   قواعده، فتبقى الافتراضاتُ العامة كما كانت. */

function prgSeedPlanRules(planId, programName) {

  const pr = (cur("programs") || []).find(x => String(x.name) === String(programName));

  if (!pr || !pr.defRules) return;

  if (!Array.isArray(DB.planRules)) DB.planRules = [];

  let rec = DB.planRules.find(r => String(r.planId) === String(planId));

  if (!rec) {

    rec = { id: "pr_" + planId, planId: String(planId), rules: {} };

    DB.planRules.push(rec);

  }

  rec.rules = Object.assign({}, pr.defRules, rec.rules || {});

  rec.ts = Date.now();

  persistSet("planRules", rec);

}



/* ---------------------------------------------------------------
   تجميد الخطة
   --------------------------------------------------------------- */
window.planFreeze = function (planId) {
  const p = (cur("plans") || []).find(x => String(x.id) === String(planId));
  if (!p) return;

  if (planIsFrozen(p)) {
    openModal("فكّ التجميد", p.student || "",
      noteCard(`الخطة مجمَّدة منذ ${esc(p.frozenAt ? new Date(p.frozenAt).toLocaleDateString("ar-EG") : "—")}
        ${p.freezeReason ? `<br>السبب: <strong>${esc(p.freezeReason)}</strong>` : ""}
        <br>فكّ التجميد يعيد توليد الواجبات من الغد.`),
      `<button class="btn btn-primary" onclick="window.planFreezeDo('${jsAttr(planId)}',false)">فكّ التجميد</button>
       <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
    return;
  }

  openModal("تجميد الخطة", p.student || "",
    `<div class="form-grid"><div class="field full"><label>السبب</label>
       <select id="pf_reason">
         ${["سفر", "مرض", "انقطاع مؤقت", "إجراء تأديبي", "سبب آخر"]
           .map(r => `<option>${r}</option>`).join("")}</select></div></div>
     ${noteCard(`تجميد الخطة يوقف توليد الواجبات، فلا يُطالَب الطالب بشيء
       ولا تُحتسب عليه متأخّرات. سجلّه السابق يبقى كما هو.`)}`,
    `<button class="btn btn-danger" onclick="window.planFreezeDo('${jsAttr(planId)}',true)">تجميد</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.planFreezeDo = function (planId, on) {
  const p = (cur("plans") || []).find(x => String(x.id) === String(planId));
  if (!p) return;

  /* (٥١٠) الخطةُ تُحفظ أوّلاً، وتسويةُ واجبات اليوم و«جُمّدت» بعد قبول الخادم —
     كانت الواجباتُ تُعفى والرسالةُ تظهر ولو رُفض تجميدُ الخطة. وإن رُفض تعود كما كانت */
  const _snap = JSON.parse(JSON.stringify(p));
  p.frozen = !!on;
  if (on) {
    p.frozenAt = Date.now();
    p.freezeReason = val("#pf_reason") || "";
    p.frozenBy = meUser().name || "";
  } else {
    p.unfrozenAt = Date.now();
    p.frozen = false;
  }

  return Promise.resolve(persistSet("plans", p)).then(ok => {
    if (ok === false) {
      Object.keys(p).forEach(k => { if (!Object.prototype.hasOwnProperty.call(_snap, k)) delete p[k]; });
      Object.assign(p, _snap);
      mount(); return false;
    }
    if (on) {
      /* الواجبات المعلَّقة اليوم تُسوَّى: التجميد إعفاء لا تأجيل */
      const d = attDate();
      (DB.assignments || []).forEach(a => {
        if (String(a.studentId) !== String(p.studentId)) return;
        if (String(a.date) !== String(d) || a.status !== "pending") return;
        a.status = "excused"; a.settled = true; a.note = "الخطة مجمَّدة";
        persistSet("assignments", a);
      });
    }
    closeModal();
    showToast(on ? "جُمّدت الخطة" : "فُكّ التجميد — تُولَّد الواجبات من الغد", "success");
    mount();
    return true;
  });
};

/* ---------------------------------------------------------------
   الانتقال بين المستويات
   ---------------------------------------------------------------
   عند بلوغ الطالب مقدار مستواه يتوقّف تقدّمه وينتظر قراراً: ترقيةً مباشرة
   أو اختباراً، حسب إعداد المستوى.
   --------------------------------------------------------------- */
function levelProgress(plan) {
  if (!plan) return null;
  const lv = (cur("levels") || []).find(x => String(x.id) === String(plan.levelId));
  /* (٦٤٣) مستوىً بلا مقدارٍ ومداه في ركن الحفظ: إتمامُه ببلوغ نهاية مداه، وبعد ما ضُبط من تكرار */
  if (lv && !Number(lv.qty)) {
    const rg = lvRangeOf(lv);
    if (!rg) return null;
    const list = lvHifzDone(plan);
    const span = Math.max(1, lvKey(rg.dir, rg.end.s, rg.end.a || 999) - lvKey(rg.dir, rg.start.s, rg.start.a));
    const far = list.reduce((m, a) => Math.max(m, lvKey(rg.dir, a.toS, a.toA)), lvKey(rg.dir, rg.start.s, rg.start.a));
    /* (٦٥٢) بلغ النهايةَ إن كان آخرُ ما أنجزه عندها أو بعدها — لا أيُّ واجبٍ قديم: من أُعيد إلى
       أوّل المستوى للتكرار ليس مكتملاً حتى يختمه من جديد */
    const _ld = lvLastDone(plan);
    const reached = !!(_ld && lvReachedEnd(rg, _ld));
    const pend = reached && lvRepeatPending(plan, rg);
    const pct = reached ? 100 : Math.max(0, Math.min(99, Math.round((far - lvKey(rg.dir, rg.start.s, rg.start.a)) * 100 / span)));
    return { level: lv, done: pct, need: 100, pct, complete: reached && !pend, byRange: true, repeatPending: pend };
  }
  if (!lv || !Number(lv.qty)) return null;

  /* المنجز: أوجه الحفظ المغلقة بنجاح في هذا المستوى وحده.
     وكان يجمع كلّ حفظ الطالب بلا فرزٍ بالمستوى، فمن رُقّي وجد عشرين وجهاً
     محسوبةً له في الجديد بلا عمل — وقد يُرقّى مرّةً أخرى في يومه.
     والتعويض hifz_makeup كان يسقط لأن المقارنة بالتساوي لا بالبدء. */
  const done = asgTermOf(plan.studentId).filter(a =>
    String(a.kind).indexOf("hifz") === 0 && a.status === "done" &&
    /* بلا وسمٍ: واجبٌ قديمٌ سبق الوسم — يُنسب إلى المستوى الحالي كما كان */
    (!a.levelId || String(a.levelId) === String(plan.levelId)));

  /* =====================================================================
     رصيدُ ما أُنجز قبل الترحيل
     ---------------------------------------------------------------------
     asgTermList ترشّح بالفترة النشطة، والترحيل يطوي واجبات السابقة — فمن
     أنجز ثمانية عشر وجهاً من عشرين في مستواه يعود إلى الصفر مع الدورة
     الجديدة ويُعيد مستواه كلَّه. يُلتقط رصيدُه عند الترحيل ويُضاف هنا ما
     دام في المستوى نفسِه، ويسقط بمجرّد ترقيته. */
  const cy = plan.levelDoneCarry || null;
  const carried = (cy && String(cy.levelId) === String(plan.levelId))
    ? (Number(cy.qty) || 0) : 0;

  const qty = done.reduce((n, a) => n + (Number(a.doneQty) || Number(a.qty) || 0), 0) + carried;
  const need = Number(lv.qty);

  return {
    level: lv, done: qty, need,
    pct: Math.min(100, Math.round(qty * 100 / need)),
    complete: qty >= need
  };
}

function nextLevelOf(plan) {
  const lv = (cur("levels") || []).find(x => String(x.id) === String(plan.levelId));
  if (!lv) return null;
  const sibs = (cur("levels") || [])
    .filter(x => String(x.programId) === String(lv.programId) && x.status !== "موقوف")
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  const i = sibs.findIndex(x => String(x.id) === String(lv.id));
  return i > -1 ? (sibs[i + 1] || null) : null;
}

/* =========================================================================
   نوع الانتقال بين المستويات
   -------------------------------------------------------------------------
   المواصفات: «التحكم في نوع الانتقال بناءً على إعدادات المستوى المحدَّدة
   مسبقاً:
     • انتقال مباشر تلقائي: يفتح النظام المستوى التالي فوراً.
     • انتقال مشروط (إجراء إداري/اختبار): تظلّ خطة الطالب مجمّدة في انتظار
       رصد المشرف لدرجة الاختبار الإداري الكبير والضغط على (اعتماد الترقية)».

   وكان الانتقال يدويّاً دائماً: من بلغ مقداره يُرقّى بنقرةٍ وإن لم يُختبر،
   ومن يلزمه اختبارٌ يتجاوزه بالنقرة نفسها. فالمستوى الذي بُني ليُصان
   باختبارٍ لا يصونه شيء.
   ========================================================================= */

const LV_TRANSITIONS = [
  { k: "auto",    h: "تلقائي مباشر",
    d: "يُفتح المستوى التالي فور بلوغ المقدار" },
  { k: "approve", h: "باعتماد المشرف",
    d: "بلا اختبار — تُجمَّد الخطة ويظهر طلبٌ للمشرف، وينقله المشرفُ أو الإدارة وحدهم لا المعلّم" },
  { k: "exam",    h: "باختبار",
    d: "تُجمَّد حتى تُرصد درجةٌ ناجحة في اختبارٍ معتمد" }
];

/* الوصف يتبع الاختيار، وحقل الدرجة يظهر للاختبار وحده */
window.lvxTransChanged = function () {
  const sel = document.getElementById("lvxTrans");
  const hint = document.getElementById("lvxTransHint");
  const wrap = document.getElementById("lvxPassWrap");
  if (!sel) return;
  const t = LV_TRANSITIONS.find(x => x.k === sel.value) || LV_TRANSITIONS[1];
  if (hint) hint.textContent = t.d;
  if (wrap) wrap.style.display = sel.value === "exam" ? "" : "none";
};

/* (٦٨٠) «إذا وصل الطالبُ نهايةَ مستواه (الناس ← النبأ) لا ينتقل إلى المستوى الآخر إلّا باختبارٍ أو
   بنقل المشرف له — لا المعلّم»: «تلقائي مباشر» كان ينقله وحدَه حالما يُسمِّع المعلّمُ آخرَ درس.
   فلا انتقالَ تلقائيّاً بعد اليوم: ما ضُبط «تلقائياً» يُعامَل «باعتماد المشرف» (يقف وينتظر،
   ويُبلَّغ المشرف)، ولا يُعرض الخيارُ في القوائم. القيمةُ المحفوظة لا تُمحى. */
const LV_TRANS_SHOWN = LV_TRANSITIONS.filter(x => x.k !== "auto");
function lvTransition(lv) {
  /* (٦٤٣) بنّاءُ المستويات يكتب الانتقالَ المخصَّصَ في ovr.defTransition، والموروثَ من البرنامج
     (defTransition) — وكان لا يُقرأ إلّا transitionType من النموذج القديم */
  const _pg = lv && lv.programId ? (cur("programs") || []).find(p => String(p.id) === String(lv.programId)) : null;
  let k = (lv && lv.ovr && lv.ovr.defTransition) || (lv && lv.transitionType) || (_pg && _pg.defTransition);
  if (k === "auto") k = "approve";
  return LV_TRANSITIONS.find(x => x.k === k) || LV_TRANSITIONS[1];
}

/* درجة النجاح المطلوبة — من المستوى، وإلا العامّة */
function lvPassMark(lv) {
  const n = lv && Number(lv.passMark);
  if (isFinite(n) && n > 0) return n;
  const s = Number((DB.settings || {}).examPass);
  return isFinite(s) && s > 0 ? s : 80;
}

/* حال الطالب من شرط الانتقال */
function promoteGate(plan) {
  if (!plan) return null;

  const lv = (cur("levels") || []).find(x => String(x.id) === String(plan.levelId));
  if (!lv) return null;

  const t = lvTransition(lv);
  const need = lvPassMark(lv);

  const exams = (cur("exams") || []).filter(e =>
    e && String(e.studentId) === String(plan.studentId) &&
    (!e.levelId || String(e.levelId) === String(lv.id)));

  const approved = exams.filter(e =>
    e.stage === "approved" || e.stage === "done" || e.approvedAt);

  const best = approved.reduce((n, e) => {
    const sc = Number(e.score);
    return isFinite(sc) && sc > n ? sc : n;
  }, -1);

  const passed = best >= need;

  return {
    level: lv, type: t.k, typeAr: t.h, need,
    exams: exams.length, approved: approved.length,
    best: best < 0 ? null : best,
    passed,
    open: t.k === "auto" || t.k === "approve" || passed,
    waiting: t.k === "exam" && !passed
      ? (approved.length ? "درجةٌ دون " + toArabicDigits(need) + "٪"
         : exams.length ? "اختبارٌ لم يُعتمد بعد" : "لم يُختبر بعد")
      : ""
  };
}

/* الترقية التلقائية — تُنادى بعد إغلاق واجبٍ ناجح */
function autoPromoteCheck(studentId) {
  /* (٦٨٠) الخطةُ المعتمدة لا أوّلُ خطةٍ للطالب (قد تكون مستبدَلة) */
  const plan = (cur("plans") || []).find(p => p && p.superseded !== true && String(p.studentId) === String(studentId));
  if (!plan || planIsFrozen(plan)) return false;

  let prog = null;
  try { prog = levelProgress(plan); } catch (e) {}
  if (!prog || !prog.complete) return false;

  const gate = promoteGate(plan);
  if (!gate) return false;

  /* المشروط: تُجمَّد وتُبلَّغ الإدارة — لا تُرقّى من تلقائها */
  if (gate.type !== "auto") {
    if (!plan.awaitingPromotion) {
      plan.awaitingPromotion = true;
      plan.awaitSince = Date.now();
      persistSet("plans", plan);

      try {
        pushNotif({
          key: "promo|" + plan.id + "|" + plan.levelId,
          toRole: "supervisor",
          title: "طالب أنهى مستواه",
          text: (plan.student || "طالب") + " أتمّ «" + (gate.level.name || "") + "» — " +
                (gate.type === "exam"
                  ? "ينتظر اختباراً بدرجة " + toArabicDigits(gate.need) + "٪"
                  : "ينتظر اعتماد الترقية"),
          type: "info", label: "ترقية"
        });
      } catch (e) {}
    }
    return false;
  }

  /* التلقائي: يُفتح التالي فوراً */
  let next = null;
  try { next = nextLevelOf(plan); } catch (e) {}

  /* أتمّ آخر مستوىً في برنامجه: كان يُنصرَف صامتاً فيمضي في حفظٍ بلا
     مستوىً يحويه ولا يعلم أحد. يُوقَف ويُبلَّغ كالمشروط. */
  if (!next) {
    if (!plan.awaitingPromotion) {
      plan.awaitingPromotion = true;
      plan.awaitSince = Date.now();
      persistSet("plans", plan);
      try {
        pushNotif({
          key: "promo-end|" + plan.id + "|" + plan.levelId,
          toRole: "supervisor",
          title: "طالب أنهى آخر مستوياته",
          text: (plan.student || "طالب") + " أتمّ «" + (gate.level.name || "") +
                "» ولا مستوى بعده في برنامجه — يحتاج برنامجاً جديداً أو اعتماداً.",
          type: "info", label: "ترقية"
        });
      } catch (e) {}
    }
    return false;
  }

  const from = plan.level || "";
  const _snapP = JSON.parse(JSON.stringify(plan));
  plan.levelId = String(next.id);
  plan.level = next.name;
  plan.promotedAt = Date.now();
  plan.promotedFrom = from;
  plan.promotedBy = "النظام — انتقال تلقائي";
  plan.awaitingPromotion = false;
  delete plan.levelDoneCarry;      /* رصيدُ المستوى السابق لا يُورَّث */
  /* (٦٠٣) الخطةُ تُحفظ أوّلاً؛ فإن رفضها الخادمُ عادت كما كانت، ولم يُنقل سجلُّ الطالب
     ولم تُرسل رسالةُ الانتقال ولا يُعلن «انتقل» */
  Promise.resolve(persistSet("plans", plan)).then(ok => {
    if (ok === false) { recRestore(plan, _snapP); mount(); return; }
    const st = (cur("students") || []).find(x => String(x.id) === String(plan.studentId));
    if (st) { st.levelId = plan.levelId; st.level = plan.level; persistSet("students", st); }

    try {
      if (st) msgFire("promote", { student: st, level: next.name });
    } catch (e) {}

    showToast((plan.student || "الطالب") + " انتقل تلقائياً إلى " + next.name, "success");
  });
  return true;
}

/* بطاقة الشرط — تُعرض في صفحة الخطة */
function gateCard(plan) {
  const g = promoteGate(plan);
  if (!g) return "";

  const cls = g.type === "auto" ? "auto" : g.passed ? "ok" : "wait";

  return `<div class="gate ${cls}">
    <div class="gate-head">
      <strong>${esc(g.typeAr)}</strong>
      ${g.type === "exam" ? `<span>درجة النجاح ${toArabicDigits(g.need)}٪</span>` : ""}
    </div>
    ${g.type === "exam"
      ? `<div class="gate-body">
          ${g.best != null
            ? `أعلى درجة معتمدة: <strong>${toArabicDigits(g.best)}٪</strong>${
                g.passed ? " — اجتاز" : ""}`
            : "لم تُرصد درجةٌ معتمدة بعد"}
          ${g.waiting ? `<div class="gate-wait">${esc(g.waiting)}</div>` : ""}
        </div>`
      : `<div class="gate-body">${esc(lvTransition(g.level).d)}</div>`}
  </div>`;
}

/* (٦٦٥) «انتقالٌ إلى المستوى التالي بدون اختبار، لكن من قِبل المشرف فقط وليس المعلّم»:
   الترقيةُ اليدويةُ للمشرف ومدير المسجد/المجمّع والإدارة. المعلّمُ يرى الطلبَ ولا
   يملك تنفيذَه — كانت planPromoteDo بلا حارسِ دور. (الانتقالُ التلقائيُّ باقٍ كما هو.) */
function canPromoteLevel() {
  const r = meUser().role || "";
  return r === "admin" || r === "owner" || isMgrRole(r);
}
window.canPromoteLevel = canPromoteLevel;

window.planPromote = function (planId) {
  const p = (cur("plans") || []).find(x => String(x.id) === String(planId));
  if (!p) return;
  if (!canPromoteLevel()) { showToast("الانتقال إلى المستوى التالي باعتماد المشرف — اطلبه من مشرفك", "warn"); return; }

  const prog = levelProgress(p);
  const next = nextLevelOf(p);

  openModal("الانتقال إلى المستوى التالي", p.student || "",
    (prog
      ? noteCard(`أنجز <strong>${toArabicDigits(prog.done)}</strong> من
          <strong>${toArabicDigits(prog.need)}</strong> ${esc(prog.level.unit || "وجه")}
          في «${esc(prog.level.name)}» — ${toArabicDigits(prog.pct)}٪.` +
          (prog.complete ? "" : `<br><strong>لم يكتمل المستوى بعد.</strong>
            الترقية قبل الإتمام قرارٌ استثنائي.`))
      : noteCard("لا مقدار محدَّد لهذا المستوى، فلا تُقاس نسبة إنجازه.")) +
    (next
      ? `<div class="form-grid" style="margin-top:12px"><div class="field full">
          <label>المستوى التالي</label>
          <div class="uv-row"><span>ينتقل إلى</span><strong>${esc(next.name)}</strong></div>
        </div></div>`
      : noteCard("لا مستوى تالٍ في هذا البرنامج — أضِفه من الإعدادات أولاً.")),
    (next
      ? `<button class="btn btn-primary" onclick="window.planPromoteDo('${jsAttr(planId)}','${jsAttr(next.id)}')">
          ترقية إلى ${esc(next.name)}</button>` : "") +
    `<button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.planPromoteDo = function (planId, levelId) {
  const p = (cur("plans") || []).find(x => String(x.id) === String(planId));
  const lv = (cur("levels") || []).find(x => String(x.id) === String(levelId));
  if (!p || !lv) return;
  if (!canPromoteLevel()) { showToast("الانتقال إلى المستوى التالي باعتماد المشرف — اطلبه من مشرفك", "warn"); return; }

  /* شرط المستوى يُفحص هنا لا في الزرّ: المستوى الذي بُني ليُصان باختبارٍ
     كان يُتجاوز بنقرةٍ كغيره. والمالك يتجاوزه استثناءً موثَّقاً. */
  const gate = promoteGate(p);
  if (gate && !gate.open) {
    /* (٧٣٣) ومديرُ المنشأة يملك التجاوزَ الموثَّقَ في منشأته — بلا رجوعٍ إلى مدير النظام */
    if (!isTopAdmin() && ["mosqueManager", "complexManager"].indexOf(myRoleNow()) < 0) {
      showToast("انتقال هذا المستوى " + gate.typeAr + " — " + gate.waiting, "warn");
      return;
    }
    p.promoteOverride = true;      /* تجاوزٌ يبقى في السجل */
  }

  /* (٥١١) الخطةُ أوّلاً، وسجلُّ الطالب ورسالةُ الترقية و«رُقّي» بعد قبول الخادم —
     وإن رُفض تعود الخطةُ كما كانت ولا يُمسّ سجلُّ الطالب */
  const _snap = JSON.parse(JSON.stringify(p));
  const from = p.level || "";
  p.levelId = String(lv.id);
  p.level = lv.name;
  p.promotedAt = Date.now();
  p.promotedFrom = from;
  p.promotedBy = meUser().name || "";
  p.awaitingPromotion = false;
  delete p.levelDoneCarry;         /* رصيدُ المستوى السابق لا يُورَّث */
  return Promise.resolve(persistSet("plans", p)).then(ok => {
    if (ok === false) {
      Object.keys(p).forEach(k => { if (!Object.prototype.hasOwnProperty.call(_snap, k)) delete p[k]; });
      Object.assign(p, _snap);
      mount(); return false;
    }

    /* سجلّ الطالب يتبع خطته وإلا اختلف المستوى بين الشاشتين */
    const st = (cur("students") || []).find(x => String(x.id) === String(p.studentId));
    if (st) { st.levelId = p.levelId; st.level = p.level; persistSet("students", st); }

    try {
      if (st) msgFire("promote", { student: st, level: lv.name });
    } catch (e) {}

    closeModal();
    showToast("رُقّي إلى " + lv.name, "success");
    mount();
    /* (٧٣٥) بطاقةُ الطالب المفتوحة تُعاد بالمستوى الجديد — mount لا يرسمها فبقيت على القديم */
    try { if (st && document.querySelector(".sp-page") && typeof panelStudent === "function") panelStudent(st.id, true); } catch (e) {}
    return true;
  });
};

/* =========================================================================
   نافذة التنبيهات الذكية والإجراءات التدرّجية
   -------------------------------------------------------------------------
   المواصفات: «اكتشاف المشكلات التعليمية والإدارية للطالب تلقائياً عبر
   النظام، وتوليد بطاقات تنبيهية ذكية للمشرفين، وإلزامهم باتخاذ إجراءات
   تدرجية وموثقة مسبقاً، مع تمكين الإدارة العليا من مراقبة كفاءة أداء
   المشرفين».

   وشرط التدرّج صريح: «يمنع النظام المشرف من اختيار الإجراء الأول، ويجبره
   على اختيار الإجراء الثاني... وهكذا يتدرج النظام مع المشرف برمجياً».

   جدولان كما طلبت المصفوفة: sysAlerts (تنبيهات النظام) و procedures
   (دليل الإجراءات). وكل إجراء يُربط باسم المشرف الفعلي ووقته.
   ========================================================================= */

/* ---------------------------------------------------------------
   دليل الإجراءات — قابل للتعريف من الإعدادات
   --------------------------------------------------------------- */
const PROC_DEFAULTS = {
  edu: [
    { n: 1, h: "جلسة استماع وتوجيه شفهي مع الطالب" },
    { n: 2, h: "خطة علاجية وتخفيض مقدار الحفظ اليومي" },
    { n: 3, h: "تكليف معلّم مساند ومتابعة أسبوعية" },
    { n: 4, h: "إعادة تقييم المستوى وتعديل الخطة" }
  ],
  adm: [
    { n: 1, h: "رسالة تحذيرية آلية لولي الأمر" },
    { n: 2, h: "اتصال هاتفي بولي الأمر وتوثيق التعهّد" },
    { n: 3, h: "استدعاء رسمي لولي الأمر" },
    { n: 4, h: "إيقاف مؤقت لحساب الطالب" }
  ]
};

function procList(track, mid) {
  const saved = (((cfgFor(mid)) || {}).procedures || {})[track];
  if (Array.isArray(saved) && saved.length) {
    return saved.map((x, i) => ({ n: i + 1, h: String(x.h || x) }));
  }
  return PROC_DEFAULTS[track] || [];
}

/* ---------------------------------------------------------------
   شروط التنبيه — كما نصّت المواصفات
   --------------------------------------------------------------- */
function alertCfg(mid) {
  const s = cfgFor(mid);
  return {
    noReciteDays: Number(s.alNoRecite) > 0 ? Number(s.alNoRecite) : 3,
    partialDays:  Number(s.alPartial)  > 0 ? Number(s.alPartial)  : 3,
    monthMisses:  Number(s.alMonthMiss) > 0 ? Number(s.alMonthMiss) : 3,
    absRun:       Number(s.alAbsRun)   > 0 ? Number(s.alAbsRun)   : 2,
    absSpread:    Number(s.alAbsSpread) > 0 ? Number(s.alAbsSpread) : 3,
    spreadDays:   Number(s.alSpreadDays) > 0 ? Number(s.alSpreadDays) : 14,
    /* مؤقّت المتابعة: المهلةُ بالساعات قبل أن يُعدّ المشرف مقصّراً —
       المواصفات: «٢٤ أو ٤٨ ساعة» من إعدادات المسجد. كانت ٤٨ محفورةً في
       ثلاثة مواضع لا تُضبط. */
    timerHours:   Number(s.alTimerHours) > 0 ? Number(s.alTimerHours) : 48
  };
}

/* فترةُ إجراءٍ مسجَّل: وسمُه، وإلا فترةُ يوم تسجيله (السجلات القديمة) */
function procTermOf(x) {
  if (x && x.termId) return String(x.termId);
  const d = x && x.ts ? isoLocal(new Date(x.ts)) : "";
  return termOfDate(d);
}

/* تنبيهاتُ الفترة المعروضة وحدها — لا تختلط بطاقاتُ فصلٍ بفصل */
function alertInView(a) {
  const v = viewTermId();
  if (!v || !a || !a.termId) return true;
  return String(a.termId) === String(v);
}

/* تنبيهٌ للإدارة العليا في لوحتها: تنبيهاتٌ تجاوزت مؤقّت المتابعة */
function alertLateBanner() {
  const r = meUser().role || "";
  if (["owner", "admin", "complexManager"].indexOf(r) < 0 || STATE.page !== "dashboard") return "";
  const late = (cur("sysAlerts") || []).filter(a => alertInView(a) && alertLate(a));
  if (!late.length) return "";
  return `<div class="trm-viewbar" role="status" style="background:var(--danger-soft);border-color:#f3c9c9;color:#8a2323">
    ${ic("alert", 16)}
    <span><strong>${toArabicDigits(late.length)}</strong> تنبيهاً تجاوز مهلة المتابعة (${
      toArabicDigits(alertCfg().timerHours)} ساعة) دون إجراء.</span>
    <button type="button" class="btn btn-soft btn-sm" data-action="nav" data-page="proc-report">تقرير الكفاءة</button>
  </div>`;
}

/* تجاوز المهلة؟ */
function alertLate(a) {
  return a && a.status === "open" && hoursOpen(a) >= alertCfg(a.mosqueId).timerHours;
}

function daysAgo(n) {
  return isoLocal(new Date(Date.now() - n * 86400000));
}

/* أيام حضورٍ متتالية انطبق عليها شرط — تُقاس على أيام الحضور لا التقويم،
   فمن غاب الخميس لم ينقطع تتابعه. */
function runOfDays(records, test, need) {
  const sorted = records.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  let run = 0;
  for (const r of sorted) {
    if (test(r)) { run++; if (run >= need) return true; }
    else break;
  }
  return false;
}

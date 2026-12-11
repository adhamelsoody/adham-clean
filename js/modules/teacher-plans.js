/* =========================================================================
   ذات القرآنية — خطط الطلاب عند المعلّم · الواجبات · الاعتماد التلقائيّ
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   نطاقُه خاصّ (٧٥٩): ما يُستعمل خارجَه يُصدَّر إلى window في آخره، والباقي لا يراه غيرُه.
   ========================================================================= */
"use strict";
/* (٧٥٩) نطاقٌ خاصّ: ما لا يُستعمل خارجَ هذا الملف لا يصير عامّاً. والمُصدَّرُ في آخره */
(function () {

/* =========================================================================
   خطط الطلاب عند المعلم — عرض وتعديل الواجب
   -------------------------------------------------------------------------
   كانت الصفحة تعرض أول خطة في القائمة للقراءة فقط: لا اختيار للطالب،
   ولا تعديل لموضع الواجب أو مقداره، فلا يملك المعلم وسيلة لوضع واجب
   لطالبه رغم أن ذلك أصل عمله اليومي.

   ولأن الوثيقة تجعل تعديل مسار الخطة صلاحية قابلة للتعطيل لكل معلم،
   تُقرأ هنا من حساب المستخدم: perms.editPlan — وغيابها يعني السماح
   (السلوك الافتراضي حتى تُبنى مصفوفة الصلاحيات كاملة).
   ========================================================================= */

function teacherCan(k) {
  const u = (STATE && STATE.user) || {};
  /* (S17) والمالكُ كالمدير العامّ — كان يُعامَل معاملةَ المعلّم فتُحجب عنه أفعالٌ بصلاحيات المعلّمين */
  if (u.role === "admin" || u.role === "owner" || isMgrRole(u.role)) return true;
  const p = u.perms || {};
  /* ما ضُبط في بطاقة المعلّم صراحةً يغلب، وما لم يُضبط يرث الافتراضيَّ
     العامَّ من «إدارة الصلاحيات»، وما لم يُذكر في الاثنين فمسموح. */
  if (p[k] !== undefined) return p[k] !== false;
  const g = permsDefaults();
  if (g[k] !== undefined) return g[k] !== false;
  return permDefOn(k);
}
/* (٦٧٩) «إذا كتبتُ غائباً ثمّ اعتمدتُ التحضير لا يمكن أن أغيّر شيئاً في ذلك اليوم»: صلاحياتٌ
   افتراضُها الإطفاء ما لم تفعّلها الإدارةُ صراحةً (في بطاقة المعلّم أو «إدارة الصلاحيات»).
   والقاعدةُ على الخادم تقرأ الافتراضَ نفسَه (attEditOk في firestore.rules). */
const PERM_DEFAULT_OFF = ["attEdit"];
function permDefOn(k) { return PERM_DEFAULT_OFF.indexOf(String(k)) < 0; }

/* حقول الواجب التي كانت تُحفظ في خانة الانتظار */
const DUTY_FIELDS = ["current","hFromS","hFromA","hToS","hToA","hFaces","start",
  "rFromS","rFromA","rToS","rToA","rFaces","amount","unit","rAmount","rUnit","program","level","progress","note"];

/* دمج أي بيانات عالقة في خانة الانتظار — طابور الاعتماد أُلغي، فما بقي
   منه في السجلات القديمة يُطبَّق عند أول قراءة ولو تعذّرت الكتابة. */
function normalizePlan(p) {
  if (!p || !p.pending) return p;
  const d = p.pending;
  DUTY_FIELDS.forEach(k => { if (d[k] !== undefined) p[k] = d[k]; });
  p.pending = null;
  if (p.status === "بانتظار الاعتماد") p.status = "نشطة";
  /* الدمجُ في الذاكرة يكفي للعرض، والكتابةُ تلحق أوّلَ حفظٍ مشروعٍ لهذه
     الخطة. وكانت تُكتب هنا — أي عند أوّل قراءةٍ من أيّ شاشة. */
  return p;
}

/* =========================================================================
   موضعُ الخطة نصّاً حين لم يُكتب نصُّه بعد
   -------------------------------------------------------------------------
   «عند وضع الخطة لا تظهر للمعلّم ولا للطالب»: ضبطُ البرنامج والمستوى
   وموضعِ البداية من بطاقة الطالب يمرُّ بـ spSyncEnginePlan، وهي تكتب في
   الخطة حقولَ المحرّك (hifzFromS/hifzFromA و revFromS/revFromA) ولا تكتب
   نصَّي العرض (current/start). وبطاقةُ المعلّم وشاشةُ الطالب تقرآن النصَّين
   وحدَهما، فتقولان «لم يُحدَّد بعد» والموضعُ محفوظٌ في الخطة فعلاً.

   فيُشتقُّ النصُّ هنا من حقول المحرّك عند العرض. ولا كتابةَ ألبتة: بياناتُ
   الخطة لا تتغيّر إلا بإجراءٍ صريحٍ من مسؤول، وأوّلُ حفظٍ للواجب يكتب
   النصَّ كما كان.
   ========================================================================= */
function planPosText(p, which) {
  if (!p) return "";
  const txt = which === "rev" ? p.start : p.current;
  if (txt) return String(txt);
  const s = Number(which === "rev" ? p.revFromS : p.hifzFromS) || 0;
  const a = Number(which === "rev" ? p.revFromA : p.hifzFromA) || 1;
  if (!s) return "";
  const nm = surahName(s);
  if (!nm) {
    /* فهرسُ السور لم يصل بعد — وهو لا يُحمَّل في شاشات الخطة أصلاً، فكانت
       هذه الدالّةُ تعود فارغةً فيُقال «لم يُحدَّد» والموضعُ محدَّدٌ في الخطة.
       فيُطلب الفهرسُ الآن (reciteLoadSurahs تُعيد الرسمَ حين يصل)، ويُعرض
       الموضعُ برقم سورته ريثما يصل — لا فراغاً. */
    try { reciteLoadSurahs(); } catch (e) { softFail("planPosText", e); }
    return "سورة " + s + " · آية " + a;
  }
  return "من " + nm + " " + a;
}

function planOfStudent(st) {
  if (!st) return null;
  /* تُسوّى الهمزات والمسافات كذلك — لا يكفي تسوية المسافات وحدها */
  const sid = String(st.id), sname = nameKey(st.name);
  /* الخطةُ المستبدَلة (superseded) ليست خطتَه — آخرُ ما أُسند هو المعتمَد */
  const plans = dbArr("plans");
  /* (D8) بالمعرّف أوّلاً. والاسمُ لخطةٍ قديمةٍ لا معرّفَ فيها وحدَها، وبشرط ألّا يشارك
     الطالبَ اسمَه طالبٌ آخر — كان طالبٌ في مسجدٍ آخر يحمل الاسمَ نفسَه يأخذ خطةَ غيره */
  /* (٧١١) لكلّ فترةٍ خطتُها: خطةُ الفترة المعروضة أوّلاً. والفترةُ التي تبدأ خاليةً لا خطةَ
     فيها إلّا ما وُسم بها — فمن رُحِّل «بدون خطة» لا تتبعه القديمة. والفترةُ القديمةُ غيرُ
     الموسومة تقرأ خطتَه غيرَ الموسومة قبل نسخةٍ أُنشئت لفترةٍ بعدها */
  let mine = plans.filter(x => x && x.superseded !== true &&
    x.studentId != null && x.studentId !== "" && String(x.studentId) === sid);
  try {
    const _tid = viewTermId();
    const _tv = _tid ? trmById(_tid) : null;
    if (_tid && (mine.length > 1 || termIsFresh(_tv))) {
      const inT = mine.filter(x => recInTerm(x, _tid));
      if (inT.length) mine = inT;
      else if (termIsFresh(_tv)) mine = [];
      else {
        const un = mine.filter(x => !x.termId && !(Array.isArray(x.termIds) && x.termIds.length));
        if (un.length) mine = un;
      }
    }
  } catch (e) { softFail("planOfStudent", e); }
  let p = mine[0] || null;
  if (!p && sname) {
    const cand = plans.filter(x => x && x.superseded !== true &&
      (x.studentId == null || x.studentId === "") && nameKey(x.student) === sname);
    const twins = dbArr("students").filter(x => x && nameKey(x.name) === sname).length;
    if (cand.length === 1 && twins <= 1) p = cand[0];
  }

  /* =======================================================================
     قراءةٌ محضة — لا ترميمَ ولا كتابة
     -----------------------------------------------------------------------
     كانت تكتب معرّفَ هذا الطالب في أيّ خطةٍ وجدتها باسمه. وهي تُنادى من
     عشرين موضعاً أثناء الرسم. فمتشابها الاسمِ كان أحدُهما ينتزع خطةَ
     الآخر — ببرنامجها ومستواها وموضعها — بمجرّد فتح الشاشة، وهو ما رآه
     العميل: «الخطة والبرنامج تغيّرا بلا أن يغيّرهما أحد».
     والترميمُ باقٍ ولم يُحذف: زرّ «ربط الخطط بأصحابها» (fix-plan-links)
     يفعله بإجراءٍ صريحٍ من المسؤول.
     ======================================================================= */
  return normalizePlan(p);
}

function tpStudent() {
  const list = cur("students");
  if (!list.length) return null;
  if (STATE.tpStudent) {
    const k = list.find(x => String(x.id) === String(STATE.tpStudent));
    if (k) return k;
  }
  return list[0];
}

window.tpPick = function (id) { STATE.tpStudent = String(id || ""); mount(); };

/* نافذة تعديل الواجب */
/* =========================================================================
   منتقي مدى الواجب — سورة وآية بدل النص الحر
   -------------------------------------------------------------------------
   كان موضع الواجب حقلاً نصياً يكتبه المعلّم بيده، فيختلف شكله بين معلّم
   وآخر ولا يمكن للنظام قياسه ولا الانتقال به. صار اختياراً من فهرس السور،
   ويقيس المحرّك الأوجه والآيات تلقائياً كما في صفحة التسميع.

   يُخزَّن المدى بحقلين معاً: نصّ للعرض (current) ومعرّفات للحساب
   (fromS/fromA/toS/toA) — فتبقى الشاشات القديمة تعمل ويصير المدى قابلاً
   للقياس البرمجي في محرك الخطط لاحقاً.
   ========================================================================= */

function rangePicker(pre, label, v) {
  if (!QSURAHS) return `<div class="field full"><label>${esc(label)}</label>
    <div class="muted" style="padding:10px">جارٍ تحميل فهرس السور…</div></div>`;

  const opt = sel => QSURAHS.map(x =>
    `<option value="${x.i}" ${Number(sel) === x.i ? "selected" : ""}>${x.i}. ${esc(x.n)}</option>`).join("");

  return `<div class="field full"><label>${esc(label)}</label>
      <div class="rp-grid">
        <select id="${pre}_fS" onchange="window.rpChange('${pre}','f')">${opt(v.fromS || 1)}</select>
        <input id="${pre}_fA" type="number" min="1" dir="ltr" value="${esc(String(v.fromA || 1))}"
          placeholder="من آية" oninput="window.rpMeasure('${pre}')">
        <span class="rp-sep">إلى</span>
        <select id="${pre}_tS" onchange="window.rpChange('${pre}','t')">${opt(v.toS || v.fromS || 1)}</select>
        <input id="${pre}_tA" type="number" min="1" dir="ltr" value="${esc(String(v.toA || ""))}"
          placeholder="إلى آية" oninput="window.rpMeasure('${pre}')">
      </div>
      <div class="chip-list rp-out" id="${pre}_out"></div>
    </div>`;
}

window.rpChange = function (pre, which) {
  if (!QSURAHS) return;
  const id = Number(val("#" + pre + "_" + which + "S"));
  const sur = QSURAHS.find(x => x.i === id);
  const inp = document.getElementById(pre + "_" + which + "A");
  if (sur && inp) {
    inp.max = sur.a;
    inp.placeholder = "١ — " + sur.a;
    if (which === "t" && !inp.value) inp.value = sur.a;
    if (which === "f" && !inp.value) inp.value = 1;
  }
  window.rpMeasure(pre);
};

window.rpMeasure = function (pre) {
  const box = document.getElementById(pre + "_out");
  if (!box || typeof window.Quran === "undefined") return;
  const fS = Number(val("#" + pre + "_fS")), fA = Number(val("#" + pre + "_fA"));
  const tS = Number(val("#" + pre + "_tS")), tA = Number(val("#" + pre + "_tA"));
  if (!fS || !fA || !tS || !tA) { box.innerHTML = ""; return; }

  if (!window.Quran.before(fS, fA, tS, tA)) {
    box.innerHTML = `<span class="chip t-red">نهاية المدى قبل بدايته</span>`;
    box.dataset.faces = ""; return;
  }
  window.Quran.measure(fS, fA, tS, tA).then(m => {
    if (!m) { box.innerHTML = `<span class="chip t-red">مدى غير صالح</span>`; return; }
    box.innerHTML = `<span class="chip t-green">${m.faces} وجه</span>
      <span class="chip t-blue">${m.ayahs} آية</span>
      <span class="chip">صفحة ${m.from.page} — ${m.to.page}</span>`;
    box.dataset.faces = m.faces;
  }).catch(() => {});
};

/* قراءة المدى: نصٌّ للعرض ومعرّفات للحساب */
function rangeValue(pre) {
  const nm = id => (QSURAHS ? (QSURAHS.find(x => x.i === Number(id)) || {}).n || "" : "");
  const fS = Number(val("#" + pre + "_fS")), fA = Number(val("#" + pre + "_fA"));
  const tS = Number(val("#" + pre + "_tS")), tA = Number(val("#" + pre + "_tA"));
  if (!fS || !fA || !tS || !tA) return { text: "", fromS: 0, fromA: 0, toS: 0, toA: 0, faces: 0 };
  const box = document.getElementById(pre + "_out");
  return {
    text: nm(fS) + " " + fA + " — " + nm(tS) + " " + tA,
    fromS: fS, fromA: fA, toS: tS, toA: tA,
    faces: Number((box && box.dataset.faces) || 0)
  };
}

/* =========================================================================
   نافذةُ الواجب: بابٌ للحفظ وبابٌ للمراجعة
   -------------------------------------------------------------------------
   «أريد أن يكون تحديدُ الحفظ من زرّ وتحديدُ المراجعة من زرّ»: كانت
   النافذةُ تجمع البابين في شاشةٍ طويلة. و focus يحصرها في بابٍ واحد:
   "hifz" أو "rev". وتركُه فارغاً يُبقيها جامعةً كما كانت — فالشاشاتُ
   الأخرى التي تفتحها (الزرُّ العائم · واجبُ الغد · جدولُ الخطط) لم تتغيّر.
   ========================================================================= */
function modalDuty(studentId, focus) {
  reciteLoadSurahs();
  focus = (focus === "hifz" || focus === "rev") ? focus : "";

  /* الفهرسُ لم يصل بعد: تُفتح النافذةُ بما فيها، وتُعاد وحدَها حين يصل
     — إن كانت ما تزال مفتوحةً على الطالب نفسِه. */
  if (!QSURAHS) {
    QSURAHS_WAIT.push(function () {
      const h = document.getElementById("dt_sid");
      if (h && String(h.value) === String(studentId)) modalDuty(studentId, focus);
    });
  }
  const st = DB.students.find(x => String(x.id) === String(studentId));
  if (!st) { showToast("الطالب غير موجود", "warn"); return; }
  if (!teacherCan("editPlan")) { showToast("لا تملك صلاحية تعديل الخطة", "warn"); return; }

  const p = planOfStudent(st) || {};
  const UNITS = ["وجه", "سطر", "آية", "ثمن", "جزء"];

  /* أنواع الواجب: ما عرّفته الإدارة، وإلا الافتراضية */
  /* المطفأُ في إعداد الخطة لا يُعرض: الإيقافُ منعُ توليدٍ لا إخفاءُ زرّ */
  const kinds = ((Array.isArray(DB.dutyTypes) && DB.dutyTypes.length)
    ? DB.dutyTypes.filter(x => x.active !== false).map(x => x.name)
    : ["حفظ جديد", "سرد", "مراجعة", "تثبيت", "تلاوة"])
    .filter(k => pillarOn(k));

  const curKind = p.kind || kinds[0];
  const forDay = STATE.dutyDay === "tomorrow" ? "tomorrow" : "today";
  const pathLocks = ["planStart", "planQty", "planEnd"].filter(k => !teacherCan(k))
    .map(k => ({ planStart: "موضع البداية", planQty: "المقدار", planEnd: "موضع النهاية" })[k]);

  const headT = focus === "hifz" ? "حفظ " + (st.name || "")
              : focus === "rev"  ? "مراجعة " + (st.name || "")
              : "واجب " + (st.name || "");
  const headS = focus === "hifz" ? "حدّد موضعَ الحفظ الجديد ومقدارَه"
              : focus === "rev"  ? "حدّد موضعَ المراجعة ومقدارَها"
              : "حدّد نوع الواجب وموضعه من المصحف";

  openModal(headT, headS,
    `<input type="hidden" id="dt_sid" value="${esc(String(st.id))}">
     <input type="hidden" id="dt_day" value="${forDay}">
     <input type="hidden" id="dt_focus" value="${esc(focus)}">

     ${pathLocks.length ? noteCard("لا تملك تغيير: <strong>" + esc(pathLocks.join(" · ")) +
       "</strong> — تبقى كما برمجتها الإدارة.") : ""}
     <div class="form-grid">

      <div class="field full">
        <label>اليوم المستهدف</label>
        <div class="dutypick">
          <button type="button" class="dutypick-b ${forDay === "today" ? "on" : ""}"
            onclick="window.dutyDay('today')">${ic("book", 15)} اليوم</button>
          <button type="button" class="dutypick-b ${forDay === "tomorrow" ? "on" : ""}"
            onclick="window.dutyDay('tomorrow')">${ic("calendar", 15)} الغد</button>
        </div>
        <div class="hint">واجب الغد يظهر للطالب في صفحة «واجب الغد» ليستعدّ له.</div>
      </div>

      <div class="field full">
        <label>نوع الواجب <span class="req">*</span></label>
        <div class="dutypick" id="dt_kinds">
          ${kinds.map(k => {
            /* المغلقُ يُعرض مغلقاً بسببه: المنعُ يُفهم قبل أن يُصطدم به */
            const lk = dutyUnlocked(st.id, k);
            return `<button type="button" class="dutypick-b ${k === curKind ? "on" : ""}${lk.open ? "" : " dp-locked"}"
              data-kind="${esc(k)}" onclick="window.dutyKind(this)"
              title="${lk.open ? "" : esc(lk.why || "")}">${esc(pillarLabel(k))}${
                lk.open ? "" : ` <span class="dp-lock">${ic("lock", 12)}</span>`}</button>`;
          }).join("")}
        </div>
        <input type="hidden" id="dt_kind" value="${esc(curKind)}">
      </div>

      ${focus === "rev" ? "" : `
      <div class="dtsec dtsec-h">
        <div class="dtsec-t">${ic("book", 16)} <span>الحفظ الجديد</span>
          <span class="dtsec-n">ما يحفظه الطالب جديداً</span></div>
        ${rangePicker("dth", "من الآية — إلى الآية", {
          fromS: p.hFromS, fromA: p.hFromA, toS: p.hToS, toA: p.hToA })}
        <div class="dtsec-g">
          <div class="field"><label>مقدار الحفظ</label>
            <input id="dt_amount" type="number" min="0" step="0.5" dir="ltr" value="${esc(String(p.amount || ""))}"
              placeholder="يُحسب تلقائياً"></div>
          <div class="field"><label>وحدة قياس الحفظ</label>
            <select id="dt_unit">${UNITS.map(u2 =>
              `<option ${u2 === (p.unit || "وجه") ? "selected" : ""}>${u2}</option>`).join("")}</select></div>
        </div>
      </div>`}

      ${focus === "hifz" ? "" : `
      <div class="dtsec dtsec-r">
        <div class="dtsec-t">${ic("list", 16)} <span>المراجعة والسرد</span>
          <span class="dtsec-n">اختياريّ — ما يراجعه ممّا حفظ</span></div>
        ${rangePicker("dtr", "من الآية — إلى الآية", {
          fromS: p.rFromS, fromA: p.rFromA, toS: p.rToS, toA: p.rToA })}
        <div class="dtsec-g">
          <div class="field"><label>مقدار المراجعة</label>
            <input id="dt_ramount" type="number" min="0" step="0.5" dir="ltr" value="${esc(String(p.rAmount || ""))}"
              placeholder="يُحسب تلقائياً"></div>
          <div class="field"><label>وحدة قياس المراجعة</label>
            <select id="dt_runit">${UNITS.map(u2 =>
              `<option ${u2 === (p.rUnit || "وجه") ? "selected" : ""}>${u2}</option>`).join("")}</select></div>
        </div>
      </div>`}

      <div class="field"><label>البرنامج</label>
        ${(() => {
          /* القيمةُ المحفوظةُ تبقى في القائمة ومختارةً (٤٣١): كان البرنامجُ أو
             المستوى الذي لا يطابق خياراً يُستبدل بأوّل الخيارات عند حفظ
             الواجب — فتتغيّر خطةُ الطالب بلا قصد. ويُكتبان عند تغييرهما فقط. */
          const keepIn = (arr, v) => (v && arr.indexOf(v) === -1) ? [v].concat(arr) : arr;
          const pv = String(p.program || ""), lv = String(p.level || "");
          const prgs = keepIn(prgPickList(p.program).map(x => x.name), pv);
          const lvls = keepIn(["المستوى الأول", "المستوى الثاني", "المستوى الثالث", "مخصص"], lv);
          const opt = (arr, v) => (v ? "" : `<option value="" selected>—</option>`) +
            arr.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("");
          return `<select id="dt_program" data-orig="${esc(pv)}">${opt(prgs, pv)}</select></div>
      <div class="field"><label>المستوى</label>
        <select id="dt_level" data-orig="${esc(lv)}">${opt(lvls, lv)}</select></div>`;
        })()}

      <div class="field full"><label>نسبة الإنجاز (٪)</label>
        <input id="dt_progress" type="number" min="0" max="100" dir="ltr" value="${esc(String(p.progress || 0))}"></div>

      <div class="field full"><label>ملاحظة للطالب</label>
        <input id="dt_note" value="${esc(p.note || "")}" placeholder="تظهر في صفحة واجبه"></div>
     </div>`,
    `<button class="btn btn-primary" data-action="save-student-duty">${ic("check", 16)} حفظ الواجب</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);

  setTimeout(function () {
    if (document.getElementById("dth_fS")) window.rpMeasure("dth");
    if (document.getElementById("dtr_fS")) window.rpMeasure("dtr");
  }, 80);
}

window.dutyKind = function (btn) {
  const box = document.getElementById("dt_kinds");
  if (box) Array.prototype.forEach.call(box.querySelectorAll(".dutypick-b"),
    b => b.classList.toggle("on", b === btn));
  const h = document.getElementById("dt_kind");
  if (h) h.value = btn.dataset.kind || "";
};

window.dutyDay = function (d) {
  STATE.dutyDay = d;
  const h = document.getElementById("dt_day");
  if (h) h.value = d;
  const segs = document.querySelectorAll(".form-grid .dutypick .dutypick-b");
  if (segs.length >= 2) {
    segs[0].classList.toggle("on", d === "today");
    segs[1].classList.toggle("on", d === "tomorrow");
  }
};

function saveDuty() {
  const sid = val("#dt_sid");
  const st = DB.students.find(x => String(x.id) === String(sid));
  if (!st) { showToast("الطالب غير موجود", "warn"); return; }

  if (!Array.isArray(DB.plans)) DB.plans = [];
  let p = planOfStudent(st);
  const isNew = !p;
  if (!p) {
    /* بصمةُ المنشأة كاملةً عند الإنشاء: كان المجمّعُ وحدَه يُكتب، فيسقط
       السجلُّ من نطاق معلّم المسجد — ومن نطاق الطالب — فلا يراه مَن
       أنشأه. والبصمُ هنا عند الإنشاء وحدَه ومن سجلّ الطالب نفسِه، فلا
       يُحدَّث ارتباطٌ قائمٌ ولا يُنقل أحدٌ من منشأةٍ إلى أخرى. */
    p = { id: Date.now(), studentId: String(st.id), student: st.name || "",
          complexId: st.complexId || "", mosqueId: st.mosqueId || "",
          circleId: st.circleId || "", circle: st.circle || "",
          delays: 0, status: "نشطة" };
    DB.plans.unshift(p);
  }

  /* البابُ المفتوح: الغائبُ عن الشاشة لا تُقرأ حقولُه ولا تُمحى.
     لولا هذا لأعادت نافذةُ «تحديد الحفظ» أصفارَ المراجعةِ فوق ما ضُبط. */
  const onH = !!document.getElementById("dth_fS");
  const onR = !!document.getElementById("dtr_fS");
  const rh = onH ? rangeValue("dth") : null;
  const rr = onR ? rangeValue("dtr") : null;
  const amt = val("#dt_amount", "");
  const ramt = val("#dt_ramount", "");

  /* الحقول المقترحة — تُطبَّق مباشرةً أو تُحفظ بانتظار الاعتماد */
  const draft = {
    kind: val("#dt_kind", "حفظ جديد"),
    day: val("#dt_day", "today"),
    progress: Math.max(0, Math.min(100, Number(val("#dt_progress", 0)) || 0)),
    note: val("#dt_note", "")
  };
  /* البرنامجُ والمستوى يُكتبان إن غيّرهما المستخدمُ وحدَه (٤٣١) */
  ["program", "level"].forEach(k => {
    const el = document.getElementById("dt_" + k);
    if (el && String(el.value || "") !== String(el.dataset.orig || "")) draft[k] = String(el.value || "");
  });

  if (onH) {
    draft.current = rh.text;
    draft.hFromS = rh.fromS; draft.hFromA = rh.fromA;
    draft.hToS = rh.toS; draft.hToA = rh.toA; draft.hFaces = rh.faces;
    draft.amount = amt || (rh.faces ? String(rh.faces) : "");
    draft.unit = amt ? val("#dt_unit", "وجه") : (rh.faces ? "وجه" : val("#dt_unit", "وجه"));
  }
  if (onR) {
    draft.start = rr.text;
    draft.rFromS = rr.fromS; draft.rFromA = rr.fromA;
    draft.rToS = rr.toS; draft.rToA = rr.toA; draft.rFaces = rr.faces;
    /* مقدارُ المراجعة مستقلٌّ عن مقدار الحفظ: المعلّم يحدّد كلًّا منهما */
    draft.rAmount = ramt || (rr.faces ? String(rr.faces) : "");
    draft.rUnit = ramt ? val("#dt_runit", "وجه") : (rr.faces ? "وجه" : val("#dt_runit", "وجه"));
  }

  /* الترتيبُ التراتبيّ يُطبَّق هنا لا في الواجهة وحدها: إسنادُ واجبٍ لم
     يُستوفَ شرطُه يُردّ بسببه، فلا يُتجاوَز الترتيبُ المنطقيّ بضغطة زرّ.
     ويُستثنى واجبُ الغد: شرطُه يُقاس على يومه لا على اليوم. */
  /* المطفأُ لا يُسنَد ولو بلغ الحفظُ بطريقٍ آخر: المنعُ في المحرّك */
  if (!pillarOn(draft.kind)) {
    showToast("«" + pillarLabel(draft.kind) + "» موقوفٌ في إعداد الخطة", "warn");
    return;
  }

  if (val("#dt_day", "today") !== "tomorrow") {
    const _sid = val("#dt_sid", "");
    const _lock = dutyUnlocked(_sid, draft.kind);
    if (!_lock.open) {
      showToast("لا يُفتح «" + draft.kind + "» بعد — " + (_lock.why || "شرطٌ سابق"), "warn");
      return;
    }
  }

  const u = (STATE && STATE.user) || {};
  const isAdmin = u.role === "admin" || isMgrRole(u.role);

  /* الصلاحياتُ الفرعية لمسار الخطة — تُفحص على ما تغيّر فعلاً لا على النموذج
     كلّه، فمن مُنع تغيير البداية يستطيع كتابة ملاحظة أو تحديد النوع */
  if (!isNew && u.role === "teacher") {
    const same = (a, b) => String(a == null ? "" : a) === String(b == null ? "" : b);
    const blocked = [];
    if (onH && !teacherCan("planStart") && !(same(draft.hFromS, p.hFromS) && same(draft.hFromA, p.hFromA))) blocked.push("موضع البداية");
    if (onH && !teacherCan("planQty") && !(same(draft.amount, p.amount) && same(draft.unit, p.unit || "وجه"))) blocked.push("المقدار");
    if (onH && !teacherCan("planEnd") && !(same(draft.hToS, p.hToS) && same(draft.hToA, p.hToA))) blocked.push("موضع النهاية");
    if (blocked.length) {
      showToast("لا تملك صلاحية تغيير: " + blocked.join(" · ") + " — الخطة كما برمجتها الإدارة", "warn");
      return;
    }
  }

  /* الأصل أن يعتمد المعلّم واجبه بنفسه. ومن أرادت الإدارة إخضاعه للمراجعة
     عطّلت له صلاحية «اعتماد الواجب بنفسه» من شاشة المستخدمين، فتمرّ
     واجباته وحده بالاعتماد دون بقية المعلمين. */
  /* =======================================================================
     الواجب يُعتمد من واضعه مباشرةً
     -----------------------------------------------------------------------
     كان يمرّ بمرحلة انتظار اعتماد الإدارة، ثم رُبط ذلك بصلاحية قابلة
     للتعطيل — وبقيت الحسابات التي حُفظت والصلاحية عندها معطّلة عالقة في
     الانتظار. أُزيل المسار كلّه: لا خانة انتظار ولا شرط، فلا يمكن لأي
     إعداد أو بيانات قديمة أن تعيد الواجب إلى الطابور.
     ======================================================================= */
  p.studentId = String(st.id);
  Object.assign(p, draft);
  p.pending = null;
  p.status = "نشطة";
  p.updatedBy = u.email || "";
  p.updatedAt = Date.now();

  /* =======================================================================
     الحفظ ينتظر وصول الكتابة قبل إغلاق النافذة
     -----------------------------------------------------------------------
     كانت النافذة تُغلق فوراً والرسالة تظهر لاحقاً، فيظن المعلّم أن الواجب
     وصل ثم لا يجده الطالب. الزر الآن يتحوّل إلى «جارٍ الحفظ…» ولا تُغلق
     النافذة إلا بعد تأكيد الكتابة، ويبقى مفتوحاً عند الفشل ليعيد المحاولة.

     ومهلة عشر ثوانٍ: عند انقطاع الشبكة يعلّق Firestore الكتابة بلا رد،
     فيبقى الزر معلّقاً إلى الأبد لولا هذه المهلة.
     ======================================================================= */
  const btn = document.querySelector('[data-action="save-student-duty"]');
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ الحفظ…"; }

  const timeout = new Promise(res => setTimeout(() => res("timeout"), 10000));

  Promise.race([Promise.resolve(persistSet("plans", p)), timeout]).then(function (r) {
    if (r === true) {
      closeModal(); mount();
      showToast(isNew ? "أُنشئت خطة " + (st.name || "") : "حُفظ واجب " + (st.name || "") + " — سيراه الآن");
      return;
    }

    if (btn) { btn.disabled = false; btn.innerHTML = ic("check", 16) + " إعادة المحاولة"; }
    mount();

    if (r === "timeout") {
      showToast("لم يستجب الخادم — تحقّق من الاتصال ثم أعد المحاولة", "warn");
    } else {
      showToast("لم يصل الواجب إلى قاعدة البيانات — لن يراه الطالب", "warn");
    }
  });
}

/* ================= اعتماد الواجبات ================= */

function pendingDuties() {
  return dbArr("plans")
    .filter(p => p && p.pending && p.pending.status === "pending");
}

function decideDuty(planId, ok) {
  const p = (DB.plans || []).find(x => String(x.id) === String(planId));
  if (!p || !p.pending) { showToast("الطلب غير موجود", "warn"); return; }

  const u = (STATE && STATE.user) || {};
  const _undo = objUndo(p);
  let _msg;
  if (ok) {
    const d = p.pending;
    ["current","hFromS","hFromA","hToS","hToA","hFaces","start","rFromS","rFromA",
     "rToS","rToA","rFaces","amount","unit","rAmount","rUnit","program","level","progress","note"]
      .forEach(k => { p[k] = d[k]; });
    p.status = "نشطة";
    p.approvedBy = u.email || "";
    p.approvedAt = Date.now();
    p.updatedBy = d.by || "";
    p.updatedAt = d.at || Date.now();
    p.pending = null;
    _msg = ["اعتُمد واجب " + (p.student || "")];
  } else {
    p.rejected = { by: u.email || "", at: Date.now(), of: p.pending };
    p.pending = null;
    if (p.status === "بانتظار الاعتماد") p.status = "مرفوضة";
    _msg = ["رُفض الواجب وأُبلغ المعلم", "warn"];
  }
  /* (٧٢٥) يُعلن القرارُ بعد قبول الحفظ، والمرفوضُ يعود طلباً معلّقاً — كان يُعلن قبل الحفظ */
  mount();
  return saveOrUndo("plans", p, _undo).then(saved => { if (saved) showToast.apply(null, _msg); return saved; });
}

function adminDutyApprovals() {
  const all = pendingDuties();
  /* محصورة بنطاق المشرف كبقية الشاشات */
  const ids = new Set(cur("students").map(x => String(x.id)));
  const list = all.filter(p => !p.studentId || ids.has(String(p.studentId)));

  if (!list.length) {
    return `<div class="page">
      ${pageHead("اعتماد الواجبات", "واجبات بانتظار موافقتك")}
      <div class="card">${emptyState("لا توجد واجبات بانتظار الاعتماد",
        "كل ما أرسله المعلمون تمّ البتّ فيه.")}</div></div>`;
  }

  const cards = list.map(p => {
    const d = p.pending;
    const cmp = (label, oldV, newV) => {
      const same = String(oldV || "") === String(newV || "");
      if (!newV && !oldV) return "";
      return `<div class="apv-diff ${same ? "same" : ""}">
        <span class="apv-k">${esc(label)}</span>
        ${same ? `<span class="apv-new">${esc(String(newV || "—"))}</span>`
          : `<span class="apv-old">${esc(String(oldV || "—"))}</span>
             <span class="apv-arrow">←</span>
             <span class="apv-new">${esc(String(newV || "—"))}</span>`}
      </div>`;
    };

    return `<div class="card">
      <div class="section-head">
        <h3>${esc(p.student || "—")}</h3>
        <span class="badge b-gold">${esc(p.circle || "—")}</span>
      </div>
      <div class="muted" style="font-size:12px;margin-bottom:12px">
        أرسله ${esc(d.byName || d.by || "المعلم")} — ${new Date(d.at).toLocaleString("ar-EG")}
      </div>

      ${cmp("الحفظ الجديد", p.current, d.current)}
      ${cmp("المراجعة والسرد", p.start, d.start)}
      ${cmp("مقدار الحفظ", (p.amount || "") + " " + (p.unit || ""), (d.amount || "") + " " + (d.unit || ""))}
      ${cmp("مقدار المراجعة", (p.rAmount || "") + " " + (p.rUnit || ""), (d.rAmount || "") + " " + (d.rUnit || ""))}
      ${cmp("المستوى", p.level, d.level)}
      ${cmp("نسبة الإنجاز", (p.progress || 0) + "%", (d.progress || 0) + "%")}
      ${d.note ? `<div class="apv-diff"><span class="apv-k">ملاحظة</span>
        <span class="apv-new">${esc(d.note)}</span></div>` : ""}
      ${d.hFaces ? `<div class="chip-list" style="margin-top:10px">
        <span class="chip t-green">${d.hFaces} وجه حفظ</span>
        ${d.rFaces ? `<span class="chip t-blue">${d.rFaces} وجه مراجعة</span>` : ""}
      </div>` : ""}

      <div class="row-actions" style="justify-content:flex-end;margin-top:14px">
        <button class="btn btn-ghost btn-sm" data-action="duty-reject" data-id="${esc(String(p.id))}">${ic("x", 15)} رفض</button>
        <button class="btn btn-primary btn-sm" data-action="duty-approve" data-id="${esc(String(p.id))}">${ic("check", 15)} اعتماد</button>
      </div>
    </div>`;
  }).join("");

  return `<div class="page">
    ${pageHead("اعتماد الواجبات", "واجبات بانتظار موافقتك")}
    ${noteCard(`<strong>${toArabicDigits(list.length)} ${list.length === 1 ? "واجب" : "واجبات"} بانتظار الاعتماد.</strong>
      لا يظهر الواجب في حساب الطالب حتى تعتمده.`)}
    <div style="height:16px"></div>
    <div class="grid g-2" style="align-items:start">${cards}</div>
  </div>`;
}



/* =========================================================================
   زر الإجراء السريع للمعلم
   -------------------------------------------------------------------------
   وضع الواجب كان يتطلّب الانتقال إلى صفحة الخطط ثم اختيار الطالب ثم فتح
   النافذة — ثلاث خطوات في كل مرة. هذا الزر يطفو على جانب الشاشة في كل
   صفحات المعلم فيفتح النافذة مباشرة، ويعرض عدد من لا خطة له كتنبيه.
   ========================================================================= */

function fabRender() {
  const old = document.getElementById("teacherFab");
  if (old) old.remove();

  const u = (STATE && STATE.user) || {};
  const isTeacher = STATE.iface === "teacher" &&
                    (!u.role || u.role === "teacher" || u.role === "admin" || isMgrRole(u.role));
  if (!isTeacher || !teacherCan("editPlan")) return;
  /* الزرُّ العائمُ أُزيل من واجهة المعلّم بطلبٍ صريح: كان يفتح شاشاتٍ
     أُخرجت من قائمته (الواجبات · الخطط · التحضير · التسميع)، وقد طلب
     أربعَ نوافذَ لا تزيد. والدالّةُ باقيةٌ لمن سواه. */
  if (String(u.role || "") === "teacher") return;

  const studs = cur("students");
  if (!studs.length) return;
  const noPlan = studs.filter(x => !x.attOnly && !planOfStudent(x)).length;

  const el = document.createElement("div");
  el.id = "teacherFab";
  el.className = "fab-wrap";
  el.innerHTML = `
    <div class="fab-menu" id="fabMenu">
      <button type="button" class="fab-item" data-action="fab-duty">
        ${ic("plan", 17)} تحديد واجب لطالب
        ${noPlan ? `<span class="fab-n">${noPlan}</span>` : ""}
      </button>
      <button type="button" class="fab-item" data-action="nav" data-page="plans">
        ${ic("list", 17)} كل الخطط
      </button>
      <button type="button" class="fab-item" data-action="nav" data-page="attendance">
        ${ic("attend", 17)} التحضير اليومي
      </button>
      <button type="button" class="fab-item" data-action="nav" data-page="recite">
        ${ic("pen", 17)} تسجيل تسميع
      </button>
    </div>
    <button type="button" class="fab" id="fabBtn" aria-label="إجراء سريع"
      title="تحديد واجب لطالب">
      ${ic("plus", 24)}
      ${noPlan ? `<span class="fab-badge">${noPlan}</span>` : ""}
    </button>`;

  document.body.appendChild(el);

  const btn = document.getElementById("fabBtn");
  const menu = document.getElementById("fabMenu");
  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    el.classList.toggle("open");
  });
  document.addEventListener("click", function (e) {
    if (!el.contains(e.target)) el.classList.remove("open");
  });
  menu.addEventListener("click", function () { el.classList.remove("open"); });
}

/* اختيار الطالب ثم فتح نافذة الواجب */
function fabDuty() {
  const studs = cur("students");
  if (!studs.length) { showToast("لا يوجد طلاب في حلقاتك", "warn"); return; }

  /* من لا خطة له أولاً — وهو الأحوج */
  const sorted = studs.slice().sort((a, b) =>
    (planOfStudent(a) ? 1 : 0) - (planOfStudent(b) ? 1 : 0));

  openModal("تحديد واجب", "اختر الطالب",
    `<div class="fab-pick">
      ${sorted.map(x => {
        const p = planOfStudent(x);
        return `<button type="button" class="tp-row" data-action="fab-pick" data-id="${esc(String(x.id))}">
          <span class="mini-avatar">${initials(x.name)}</span>
          <span class="tp-name">${esc(x.name)}
            <span class="tp-sub">${p ? esc(p.current || "بلا موضع محدَّد")
              : x.attOnly ? "تحضير فقط — بلا واجبات" : "بلا خطة"}</span></span>
          ${p ? `<span class="chip t-green">${planPctOf(p, x)}%</span>`
              : x.attOnly ? `<span class="chip t-blue">تحضير فقط</span>`
              : `<span class="chip t-amber">تحتاج خطة</span>`}
        </button>`;
      }).join("")}
    </div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}

/* =========================================================================
   الواجبات — جدول واحد لكل طلاب الحلقة
   -------------------------------------------------------------------------
   صفحة «خطط الطلاب» تعرض طالباً واحداً بتفصيله، وهذه تعرضهم جميعاً في
   جدول واحد: موضع الحفظ والمراجعة والمقدار وحالة تسميع اليوم، مع تعديل
   مباشر لكل صف. فيرى المعلّم حلقته كلها بلمحة بدل التنقّل بين الطلاب.
   ========================================================================= */
/* =========================================================================
   تحديد الطلاب في جدول الواجبات
   -------------------------------------------------------------------------
   وضع واجب لكل طالب على حدة يعني فتح النافذة بعدد الطلاب. التحديد يتيح
   وضع واجب واحد لمجموعة دفعةً واحدة — وهو الغالب في الحلقة الواحدة.
   ========================================================================= */

function dutySel() {
  if (!STATE.dutySel) STATE.dutySel = {};
  return STATE.dutySel;
}

window.dutyToggle = function (id) {
  const s2 = dutySel(); const k = String(id);
  if (s2[k]) delete s2[k]; else s2[k] = 1;
  mount();
};

window.dutyToggleAll = function () {
  const list = cur("students");
  const s2 = dutySel();
  const allOn = list.length && list.every(x => s2[String(x.id)]);
  STATE.dutySel = {};
  if (!allOn) list.forEach(x => { STATE.dutySel[String(x.id)] = 1; });
  mount();
};

function dutySelected() {
  const s2 = dutySel();
  return cur("students").filter(x => s2[String(x.id)]);
}

/* واجب واحد لعدة طلاب */
function modalBulkDuty() {
  const list = dutySelected();
  if (!list.length) { showToast("حدّد طلاباً أولاً", "warn"); return; }
  if (!teacherCan("editPlan")) { showToast("لا تملك صلاحية تعديل الخطة", "warn"); return; }
  reciteLoadSurahs();

  /* المطفأُ في إعداد الخطة لا يُعرض: الإيقافُ منعُ توليدٍ لا إخفاءُ زرّ */
  const kinds = ((Array.isArray(DB.dutyTypes) && DB.dutyTypes.length)
    ? DB.dutyTypes.filter(x => x.active !== false).map(x => x.name)
    : ["حفظ جديد", "سرد", "مراجعة", "تثبيت", "تلاوة"])
    .filter(k => pillarOn(k));

  const bkDay = STATE.dutyDay === "tomorrow" ? "tomorrow" : "today";

  openModal("واجب " + (bkDay === "tomorrow" ? "الغد " : "") + "لـ " + toArabicDigits(list.length) + " طلاب",
    "يُطبَّق الواجب نفسه على المحدَّدين",
    `<div class="form-grid">
      <div class="field full">
        <div class="chip-list">${list.map(x => `<span class="chip t-teal">${esc(x.name)}</span>`).join("")}</div>
      </div>

      <div class="field full"><label>اليوم المستهدف</label>
        <div class="dutypick">
          <button type="button" class="dutypick-b ${bkDay === "today" ? "on" : ""}"
            onclick="window.bulkDay(this,'today')">${ic("book", 15)} اليوم</button>
          <button type="button" class="dutypick-b ${bkDay === "tomorrow" ? "on" : ""}"
            onclick="window.bulkDay(this,'tomorrow')">${ic("calendar", 15)} الغد</button>
        </div>
        <input type="hidden" id="bk_day" value="${bkDay}">
      </div>

      <div class="field full"><label>نوع الواجب</label>
        <div class="dutypick" id="bk_kinds">
          ${kinds.map((k, i) => `<button type="button" class="dutypick-b ${i === 0 ? "on" : ""}"
            data-kind="${esc(k)}" onclick="window.bulkKind(this)">${esc(k)}</button>`).join("")}
        </div>
        <input type="hidden" id="bk_kind" value="${esc(kinds[0])}">
      </div>

      ${rangePicker("bkh", "من الآية — إلى الآية", {})}

      <div class="field"><label>المقدار</label>
        <input id="bk_amount" type="number" min="0" step="0.5" dir="ltr" placeholder="يُحسب تلقائياً"></div>
      <div class="field"><label>وحدة القياس</label>
        <select id="bk_unit">${["وجه", "سطر", "آية", "ثمن", "جزء"].map(u2 => `<option>${u2}</option>`).join("")}</select></div>

      <div class="field full"><label>ملاحظة للطلاب</label>
        <input id="bk_note" placeholder="تظهر في صفحة واجبهم"></div>
     </div>`,
    `<button class="btn btn-primary" data-action="save-bulk-duty">${ic("check", 16)} حفظ للجميع</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);

  setTimeout(function () { window.rpMeasure("bkh"); }, 80);
}

window.bulkKind = function (btn) {
  const box = document.getElementById("bk_kinds");
  if (box) Array.prototype.forEach.call(box.querySelectorAll(".dutypick-b"), b => b.classList.toggle("on", b === btn));
  const h = document.getElementById("bk_kind"); if (h) h.value = btn.dataset.kind || "";
};

window.bulkDay = function (btn, d) {
  const segs = btn.parentElement.querySelectorAll(".dutypick-b");
  Array.prototype.forEach.call(segs, b => b.classList.toggle("on", b === btn));
  const h = document.getElementById("bk_day"); if (h) h.value = d;
};

async function saveBulkDuty() {
  const list = dutySelected();
  if (!list.length) { showToast("حدّد طلاباً أولاً", "warn"); return; }

  const rh = rangeValue("bkh");
  if (!rh.text) { showToast("حدّد المدى كاملاً", "warn"); return; }

  const amt = val("#bk_amount", "");
  const u = (STATE && STATE.user) || {};
  const draft = {
    current: rh.text,
    hFromS: rh.fromS, hFromA: rh.fromA, hToS: rh.toS, hToA: rh.toA, hFaces: rh.faces,
    amount: amt || (rh.faces ? String(rh.faces) : ""),
    unit: val("#bk_unit", "وجه"),
    kind: val("#bk_kind", "حفظ جديد"),
    day: val("#bk_day", "today"),
    note: val("#bk_note", "")
  };

  const btn = document.querySelector('[data-action="save-bulk-duty"]');
  const _btnHtml = btn ? btn.innerHTML : "";
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ الحفظ…"; }

  if (!Array.isArray(DB.plans)) DB.plans = [];
  let ok = 0, fail = 0;

  for (const st of list) {
    let p = planOfStudent(st);
    /* (٥٩٨) الخطةُ المرفوضة تعود كما كانت (والجديدةُ تخرج)، ولا يُكتب لها واجبٌ —
       كان الواجبُ يُكتب والخطةُ مرفوضة */
    const _pSnap = p ? JSON.parse(JSON.stringify(p)) : null;
    if (!p) {
      /* =================================================================
         الخطةُ الجديدةُ تُختم بنطاق صاحبها وإلا لم يرَها من أنشأها
         -------------------------------------------------------------------
         «عند إضافة واجبٍ لا يثبت — أخرج وأدخل كأنّي لم أحدّد شيئاً»:
         الخطةُ كانت تُنشأ بـ complexId وحدَه بلا mosqueId ولا circleId،
         و cur() تحصر بالمنشأة، فتُكتب الخطةُ في قاعدة البيانات ثمّ لا
         يراها المعلّمُ الذي أنشأها عند أوّل قراءةٍ بعد الخروج — فيبدو
         الواجبُ كأنّه لم يُحفظ. قِيس: cur('plans') تردُّ صفراً بعد الحفظ.
         والختمُ عند الإنشاء وحدَه، والقيمةُ من سجلّ الطالب نفسِه، فلا
         نقلَ لطالبٍ بين مسجدٍ وحلقةٍ وأخرى — linkGuard يحرس القائم.
         وهو الختمُ نفسُه المعمولُ به في إنشاء الخطة من بطاقة الطالب.
         ================================================================= */
      p = { id: Date.now() + Math.floor(Math.random() * 1000), studentId: String(st.id),
            student: st.name || "", complexId: st.complexId || "",
            mosqueId: st.mosqueId || "", circleId: st.circleId || "",
            circle: st.circle || "", progress: 0, delays: 0, status: "نشطة" };
      DB.plans.unshift(p);
    }
    Object.assign(p, draft);
    p.studentId = String(st.id);
    p.pending = null;
    p.updatedBy = u.email || "";
    p.updatedAt = Date.now();
    const r = await Promise.resolve(persistSet("plans", p));
    if (r) ok++; else {
      fail++;
      if (_pSnap) recRestore(p, _pSnap);
      else { const k = DB.plans.indexOf(p); if (k > -1) DB.plans.splice(k, 1); }
      continue;
    }

    /* =====================================================================
       «عايز أيَّ واجبٍ يُضاف يظهر في هذه الخانة»
       ---------------------------------------------------------------------
       كان الزرُّ يحفظ في الخطة وحدَها، ثمّ يُترك الأمرُ لمحرّك التوليد:
       فإن لم يكن اليومُ يومَ دوامِ الحلقة، أو لم يكن للنوع درسٌ في جدول
       ذلك اليوم، لم يُولَّد شيءٌ وبقيت الخانةُ خاليةً — والمعلّمُ قد أضاف.

       والواجبُ المُضاف يدوياً قرارُ معلّمٍ لا نتيجةُ جدولة، فيُكتب سجلّاً
       لذلك اليوم كما تفعل شاشةُ «الواجب اليدويّ» — فيظهر في خانته فوراً
       ولا ينتظر شرطاً. والخطةُ تُحدَّث كما كانت، فمسارُ الطالب لا يتغيّر.

       ولا يُكرَّر: نوعٌ واحدٌ في يومٍ واحدٍ يُحدَّث ولا يُضاعف.
       ===================================================================== */
    try {
      const base = (typeof TSTU !== "undefined" && TSTU && String(TSTU.id) === String(st.id))
        ? tstuDay()
        : (attDate());
      const dAsg = draft.day === "tomorrow"
        ? (tstuDayShift(base, 1))
        : base;

      const tp = (hwTypes(true))
        .find(x => x && (x.h === draft.kind || x.k === draft.kind));
      const kKey  = tp ? tp.k : String(draft.kind || "hifz");
      const kName = tp ? tp.h : String(draft.kind || "واجب");

      if (!Array.isArray(DB.assignments)) DB.assignments = [];
      let a = DB.assignments.find(x => x &&
        String(x.studentId) === String(st.id) && String(x.date) === String(dAsg) &&
        String(x.kind) === String(kKey) && x.manual);
      const isNew = !a;
      if (!a) {
        a = { id: "as_" + dAsg + "_" + st.id + "_" + kKey + "_m" + Date.now(),
              date: dAsg, studentId: String(st.id), manual: true,
              status: "pending", score: null };
        DB.assignments.push(a);
      }
      a.student   = st.name || "";
      a.circleId  = st.circleId || "";
      a.mosqueId  = st.mosqueId || "";
      a.complexId = st.complexId || "";
      a.planId    = p.id || "";
      a.kind = kKey; a.kindName = kName;
      a.unit = draft.unit || "وجه";
      a.qty  = Number(draft.amount) || Number(draft.hFaces) || 0;
      a.fromS = draft.hFromS || 0; a.fromA = draft.hFromA || 0;
      a.toS   = draft.hToS   || 0; a.toA   = draft.hToA   || 0;
      a.note  = draft.note || "";
      a.by    = u.email || "";
      a.termId = (activeTermId() || "");
      if (isNew) a.ts = Date.now();
      persistSet("assignments", a);
    } catch (e) { console.warn("saveBulkDuty:asg", e); }
  }

  if (fail && !ok) {
    if (btn) { btn.disabled = false; btn.innerHTML = _btnHtml; }
    mount(); return false;
  }
  STATE.dutySel = {};
  closeModal(); mount();
  showToast(fail ? "وصل " + toArabicDigits(ok) + " ولم يصل " + toArabicDigits(fail)
                 : "حُفظ الواجب لـ " + toArabicDigits(ok) + " طلاب — سيرونه الآن",
            fail ? "warn" : "success");
}

/* ربط خطة يتيمة بطالب يدوياً — حين تختلف الأسماء تماماً */
function modalLinkPlan() {
  const orphan = dbArr("plans").filter(x => x && !x.studentId && x.student);
  if (!orphan.length) { showToast("لا توجد خطط غير مرتبطة"); return; }
  const studs = cur("students");

  openModal("ربط الخطط بالطلاب", "الأسماء غير متطابقة — اختر صاحب كل خطة",
    `<div class="form-grid">
      ${orphan.map((p, i) => `<div class="field full lp-row">
        <label>خطة باسم «${esc(p.student)}»
          ${p.current ? `<span class="muted" style="font-weight:500"> — ${esc(p.current)}</span>` : ""}</label>
        <select id="lp_${i}" data-plan="${esc(String(p.id))}">
          <option value="">— تجاهل —</option>
          ${studs.map(x => `<option value="${esc(String(x.id))}">${esc(x.name)}${x.circle ? " — " + esc(x.circle) : ""}</option>`).join("")}
        </select>
      </div>`).join("")}
     </div>
     ${noteCard("الخطة التي تتركها «تجاهل» تبقى كما هي دون ربط.")}`,
    `<button class="btn btn-primary" data-action="save-link-plans">${ic("check", 16)} ربط المحدَّد</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}

function saveLinkPlans() {
  const rows = document.querySelectorAll(".lp-row select");
  /* (٥٨٧) «رُبطت» بعد قبول الخادم — وما رُفض يعود بلا ربط وتبقى النافذةُ باختياراتها */
  const items = [];
  Array.prototype.forEach.call(rows, sel => {
    const sid = sel.value;
    if (!sid) return;
    const p = (DB.plans || []).find(x => String(x.id) === String(sel.dataset.plan));
    const st = (DB.students || []).find(x => String(x.id) === String(sid));
    if (!p || !st) return;
    const snap = JSON.parse(JSON.stringify(p));
    p.studentId = String(st.id);
    p.student = st.name || p.student;
    p.circle = st.circle || p.circle;
    items.push([p, () => recRestore(p, snap)]);
  });
  if (!items.length) { closeModal(); mount(); showToast("لم تختر أي طالب", "warn"); return; }
  return saveManyOrUndo("plans", items).then(res => {
    if (res.bad) { mount(); return false; }
    closeModal(); mount();
    showToast("رُبطت " + toArabicDigits(res.ok) + " خطة", "success");
    return true;
  });
}

const DCHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';

/* =========================================================================
   واجب الغد — تحضير جلسة الغد قبل موعدها
   -------------------------------------------------------------------------
   صفحة «الواجبات» تعرض واجب اليوم. هذه مخصّصة لما بعده: يرى المعلّم من
   حُدِّد له واجب غدٍ ومن لم يُحدَّد، ويضعه للجميع دفعةً واحدة أو فرادى.

   واجب الغد يُميَّز بالحقل day = "tomorrow" في الخطة، ويظهر للطالب في
   صفحة «واجب الغد» ليستعدّ له قبل الجلسة.
   ========================================================================= */
function teacherTomorrow() {
  const studs = cur("students");
  const canEdit = teacherCan("editPlan");
  const sel = dutySel();
  const selN = studs.filter(x => sel[String(x.id)]).length;
  const allOn = studs.length && studs.every(x => sel[String(x.id)]);

  if (!studs.length) {
    return `<div class="page">
      ${pageHead("واجب الغد", "حضّر جلسة الغد قبل موعدها")}
      <div class="card">${emptyState("لا يوجد طلاب في حلقاتك",
        "حسابك غير مرتبط بحلقة، أو الحلقة بلا طلاب. راجع الإدارة.")}</div></div>`;
  }

  const ready   = studs.filter(x => { const p = planOfStudent(x); return p && p.day === "tomorrow"; });
  const pending = studs.filter(x => { const p = planOfStudent(x); return !p || p.day !== "tomorrow"; });

  const rows = studs.map(x => {
    const p = planOfStudent(x);
    const isTom = p && p.day === "tomorrow";
    const on = !!sel[String(x.id)];

    return `<tr class="${isTom ? "" : "row-todo"}">
      <td class="pt-check"><button class="pt-box ${on ? "on" : ""}"
        onclick="window.dutyToggle('${jsAttr(String(x.id))}')" aria-label="تحديد">${DCHK}</button></td>

      <td><div class="td-name"><div class="mini-avatar">${initials(x.name)}</div>
        <div><div class="td-strong">${esc(x.name)}</div>
        <div class="muted" style="font-size:11.5px">${esc(x.circle || "—")}</div></div></div></td>

      <td>${isTom
        ? `<span class="duty-cell">${esc(p.current || "بلا موضع")}</span>`
        : `<span class="pt-muted">لم يُحدَّد للغد</span>`}</td>

      <td>${isTom && p.kind ? `<span class="chip t-blue">${esc(p.kind)}</span>` : `<span class="pt-muted">—</span>`}</td>

      <td class="pt-num">${isTom && p.amount ? esc(p.amount) + " " + esc(p.unit || "") : "—"}</td>

      <td>${isTom
        ? `<span class="chip t-green">${ic("checkCircle", 13)} جاهز</span>`
        : `<span class="chip t-amber">بانتظار التحديد</span>`}</td>

      <td class="pt-actions">
        ${canEdit ? `<button class="row-btn" data-action="tomorrow-duty" data-id="${esc(String(x.id))}"
          title="${isTom ? "تعديل واجب الغد" : "تحديد واجب الغد"}">${ic(isTom ? "edit" : "plus", 14)}</button>` : ""}
      </td>
    </tr>`;
  }).join("");

  return `<div class="page">
    ${pageHead("واجب الغد", "حضّر جلسة الغد قبل موعدها")}
    ${canEdit ? "" : noteCard("صلاحية تعديل الواجبات معطّلة لحسابك — العرض فقط.")}

    ${pending.length ? noteCard(`<strong>${toArabicDigits(pending.length)} ${pending.length === 1 ? "طالب" : "طلاب"} بلا واجب للغد.</strong>
      حدّد لهم الآن ليجدوه في حساباتهم استعداداً للجلسة.`) : ""}
    ${pending.length ? `<div style="height:16px"></div>` : ""}

    <div class="section">
      ${selN ? `<div class="att-bulk">
        <strong>${toArabicDigits(selN)} محدَّد</strong>
        <button class="btn btn-primary btn-sm" data-action="bulk-tomorrow">${ic("calendar", 15)} واجب غدٍ واحد للجميع</button>
        <button class="btn btn-ghost btn-sm" onclick="window.dutyToggleAll()">إلغاء التحديد</button>
      </div>` : ""}

      <div class="section-head" style="align-items:center">
        <h3>جلسة الغد</h3>
        <div class="chip-list">
          <span class="chip t-green">جاهز: ${toArabicDigits(ready.length)}</span>
          <span class="chip t-amber">بانتظار: ${toArabicDigits(pending.length)}</span>
          <span class="chip">الإجمالي: ${toArabicDigits(studs.length)}</span>
        </div>
      </div>

      <div class="table-wrap"><div class="table-scroll"><table class="data" style="min-width:760px">
        <thead><tr>
          <th class="pt-check"><button class="pt-box ${allOn ? "on" : ""}"
            onclick="window.dutyToggleAll()" aria-label="تحديد الكل">${DCHK}</button></th>
          <th style="width:210px">الطالب</th>
          <th>موضع الغد</th>
          <th>النوع</th>
          <th>المقدار</th>
          <th>الحالة</th>
          <th style="width:70px">إجراء</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table></div></div>
    </div>
  </div>`;
}

function teacherDuties() {
  const studs = cur("students");
  const canEdit = teacherCan("editPlan");
  const sel = dutySel();
  const selN = studs.filter(x => sel[String(x.id)]).length;
  const allOn = studs.length && studs.every(x => sel[String(x.id)]);

  if (!studs.length) {
    return `<div class="page">
      ${pageHead("الواجبات", "واجب كل طالب في حلقاتك")}
      <div class="card">${emptyState("لا يوجد طلاب في حلقاتك",
        "حسابك غير مرتبط بحلقة، أو الحلقة بلا طلاب. راجع الإدارة.")}</div></div>`;
  }

  const today = todayISO();
  const recs = dbArr("recitations")
    .filter(r => String(r.date) === today);

  const noPlan = studs.filter(x => !x.attOnly && !planOfStudent(x));

  const rows = studs.map(x => {
    const p = planOfStudent(x);
    const did = recs.filter(r => String(r.studentId) === String(x.id));
    const kinds = [...new Set(did.map(r => r.kind))];

    const on = !!dutySel()[String(x.id)];
    return `<tr class="${p ? "" : "row-todo"}">
      <td class="pt-check"><button class="pt-box ${on ? "on" : ""}"
        onclick="window.dutyToggle('${jsAttr(String(x.id))}')" aria-label="تحديد">${DCHK}</button></td>
      <td><div class="td-name"><div class="mini-avatar">${initials(x.name)}</div>
        <div><div class="td-strong">${esc(x.name)}</div>
        <div class="muted" style="font-size:11.5px">${esc(x.circle || "—")}</div></div></div></td>

      <td>${p && p.current
        ? `<span class="duty-cell">${esc(p.current)}</span>`
        : `<span class="pt-muted">لم يُحدَّد</span>`}
        </td>

      <td>${p && p.start
        ? `<span class="duty-cell">${esc(p.start)}</span>`
        : `<span class="pt-muted">—</span>`}</td>

      <td class="pt-num">${p && p.amount ? esc(p.amount) + " " + esc(p.unit || "") : "—"}</td>

      <td>${kinds.length
        ? kinds.map(k => `<span class="chip t-green">${esc(k)}</span>`).join(" ")
        : `<span class="chip t-amber">لم يُسمِّع</span>`}</td>

      <td>${!p ? `<span class="pt-muted">—</span>`
        : (p.studentId ? `<span class="chip t-green">${ic("checkCircle", 13)} وصل</span>`
                       : `<span class="chip t-red" title="الخطة غير مرتبطة بمعرّف الطالب">لم يصل</span>`)}</td>

      <td style="min-width:110px">${progressRow(p ? planPctOf(p, x) : 0)}</td>

      <td class="pt-actions">
        <button class="row-btn" data-action="msg-to" data-id="${esc(String(x.uid || x.id))}"
          data-name="${esc(x.name || "")}" title="مراسلة الطالب">${ic("chat", 14)}</button>
        ${canEdit ? `<button class="row-btn" data-action="modal-student-duty" data-id="${esc(String(x.id))}"
          title="${p ? "تعديل الواجب" : "إنشاء خطة"}">${ic(p ? "edit" : "plus", 14)}</button>` : ""}
        <button class="row-btn" data-action="nav" data-page="recite" title="تسجيل تسميع">${ic("pen", 14)}</button>
      </td>
    </tr>`;
  }).join("");

  /* خطط محفوظة بلا معرّف طالب — لا تصل صاحبها */
  const orphan = dbArr("plans").filter(x => x && !x.studentId && x.student);
  const orphanBox = orphan.length
    ? noteCard(`<strong>${toArabicDigits(orphan.length)} خطة غير مرتبطة بطالب</strong> — لن يراها أصحابها.
        <button class="btn btn-primary btn-sm" data-action="fix-plan-links"
          style="margin-inline-start:10px">${ic("refresh", 15)} ربط تلقائي</button>
        <button class="btn btn-ghost btn-sm" data-action="link-plans"
          style="margin-inline-start:6px">${ic("swap", 15)} ربط يدوي</button>`)
    : "";

  /* (D3) خططٌ وواجباتٌ معلّقة بقيت في مسجد الطالب القديم بعد نقله قبل الإصلاح — تقريرٌ وزرٌّ
     صريحٌ لمدير النظام، لا تحديثٌ تلقائيّ */
  const movedN = (isTopAdmin())
    ? movedStrays().length : 0;
  const movedBox = movedN
    ? noteCard(`<strong>${toArabicDigits(movedN)} خطةٍ وواجبٍ معلّق</strong> لطلابٍ نُقلوا ما زالت في مسجدهم القديم — لا يراها مديرُ مسجدهم الجديد.
        <button class="btn btn-primary btn-sm" data-action="fix-moved-records"
          style="margin-inline-start:10px">${ic("refresh", 15)} انقلها مع أصحابها</button>`)
    : "";

  const warn = noPlan.length
    ? noteCard(`<strong>${toArabicDigits(noPlan.length)} ${noPlan.length === 1 ? "طالب" : "طلاب"} بلا خطة:</strong>
        ${esc(noPlan.slice(0, 6).map(x => x.name).join(" · "))}${noPlan.length > 6 ? " …" : ""}
        — لن يظهر لهم واجب في حساباتهم حتى تُحدِّده.`)
    : "";

  const doneN = studs.filter(x => recs.some(r => String(r.studentId) === String(x.id))).length;

  return `<div class="page">
    ${pageHead("الواجبات", "واجب كل طالب في حلقاتك")}
    ${canEdit ? "" : noteCard("صلاحية تعديل الواجبات معطّلة لحسابك — العرض فقط.")}
    ${orphanBox ? orphanBox + `<div style="height:16px"></div>` : ""}
    ${movedBox ? movedBox + `<div style="height:16px"></div>` : ""}
    ${warn ? warn + `<div style="height:16px"></div>` : ""}

    <div class="section">
      ${selN ? `<div class="att-bulk">
        <strong>${toArabicDigits(selN)} محدَّد</strong>
        <button class="btn btn-primary btn-sm" data-action="bulk-duty">${ic("plan", 15)} واجب واحد للجميع</button>
        <button class="btn btn-ghost btn-sm" onclick="window.dutyToggleAll()">إلغاء التحديد</button>
      </div>` : ""}

      <div class="section-head" style="align-items:center">
        <h3>واجبات اليوم</h3>
        <div class="chip-list">
          <span class="chip t-green">سُمِّع: ${toArabicDigits(doneN)}</span>
          <span class="chip t-amber">لم يُسمِّع: ${toArabicDigits(studs.length - doneN)}</span>
          <span class="chip">الإجمالي: ${toArabicDigits(studs.length)}</span>
        </div>
      </div>

      <div class="table-wrap"><div class="table-scroll"><table class="data" style="min-width:820px">
        <thead><tr>
          <th class="pt-check"><button class="pt-box ${allOn ? "on" : ""}"
            onclick="window.dutyToggleAll()" aria-label="تحديد الكل">${DCHK}</button></th>
          <th style="width:210px">الطالب</th>
          <th>الحفظ الجديد</th>
          <th>المراجعة</th>
          <th>المقدار</th>
          <th>تسميع اليوم</th>
          <th>وصل للطالب</th>
          <th>الإنجاز</th>
          <th style="width:90px">إجراءات</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table></div></div>
    </div>
  </div>`;
}

function teacherPlans() {
  const studs = cur("students");
  if (!studs.length) {
    return `<div class="page">
      ${pageHead("خطط الطلاب", "حدّد واجب كل طالب وتابع تقدمه")}
      <div class="card">${emptyState("لا يوجد طلاب في حلقاتك",
        "حسابك غير مرتبط بحلقة، أو الحلقة بلا طلاب. راجع الإدارة.")}</div></div>`;
  }

  const st = tpStudent();
  const p  = planOfStudent(st);
  const canEdit = teacherCan("editPlan");

  /* قائمة الطلاب مع حالة الخطة */
  const rows = studs.map(x => {
    const px = planOfStudent(x);
    const on = st && String(st.id) === String(x.id);
    return `<button type="button" class="tp-row ${on ? "on" : ""}" onclick="window.tpPick('${jsAttr(String(x.id))}')">
      <span class="mini-avatar">${initials(x.name)}</span>
      <span class="tp-name">${esc(x.name)}
        <span class="tp-sub">${px ? esc(px.current || "بلا موضع محدَّد") : "بلا خطة"}</span></span>
      ${px ? `<span class="chip t-green">${planPctOf(px, x)}%</span>`
           : `<span class="chip t-amber">تحتاج خطة</span>`}
    </button>`;
  }).join("");

  const detail = !st ? "" : (p ? `
    <div class="section-head"><h3>خطة ${esc(st.name)}</h3>
      ${canEdit ? `<button class="btn btn-primary btn-sm" data-action="modal-student-duty" data-id="${esc(String(st.id))}">${ic("edit", 15)} تعديل الواجب</button>` : ""}</div>

    <div class="duty-grid">
      ${dutyCard("hifz", "t-green", "book", "الحفظ الجديد",
        planPosText(p, "hifz") ? `<strong class="duty-range">${esc(planPosText(p, "hifz"))}</strong>
          ${p.amount ? `<div class="duty-sum">المقدار: ${esc(p.amount)} ${esc(p.unit || "")}</div>` : ""}`
        : `<span class="muted">لم يُحدَّد بعد.</span>`)}
      ${dutyCard("rev", "t-blue", "list", "المراجعة",
        planPosText(p, "rev") ? `<strong class="duty-range">${esc(planPosText(p, "rev"))}</strong>
          ${p.rAmount ? `<div class="duty-sum">المقدار: ${esc(p.rAmount)} ${esc(p.rUnit || "")}</div>` : ""}`
          : `<span class="muted">لم تُحدَّد بعد.</span>`)}
      ${dutyCard("fix", "t-amber", "target", "المستوى",
        `<strong class="duty-range">${esc(p.level || "—")}</strong>
         <div class="duty-sum">${esc(p.program || "—")}</div>`)}
    </div>

    <div style="height:16px"></div>
    <div><span class="muted" style="font-size:12px">نسبة الإنجاز</span>${progressRow(planPctOf(p, st))}</div>
    ${p.note ? `<div style="height:12px"></div>${noteCard("<strong>ملاحظة للطالب:</strong> " + esc(p.note))}` : ""}
    ${p.updatedAt ? `<div class="muted" style="font-size:11.5px;margin-top:12px">آخر تعديل: ${new Date(p.updatedAt).toLocaleString("ar-EG")} — ${esc(p.updatedBy || "")}</div>` : ""}`
  : `
    <div class="section-head"><h3>${esc(st.name)}</h3></div>
    ${emptyState("لا توجد خطة لهذا الطالب",
      canEdit ? "اضغط «إنشاء خطة» لتحديد واجبه اليومي."
              : "لم تُسنَد له خطة بعد، ولا تملك صلاحية إنشائها.")}
    ${canEdit ? `<div class="row-actions" style="justify-content:center">
      <button class="btn btn-primary" data-action="modal-student-duty" data-id="${esc(String(st.id))}">${ic("plus", 16)} إنشاء خطة</button>
    </div>` : ""}`);

  return `<div class="page">
    ${pageHead("خطط الطلاب", "حدّد واجب كل طالب وتابع تقدمه")}
    ${canEdit ? "" : noteCard("صلاحية تعديل الخطط معطّلة لحسابك — العرض فقط.")}
    <div class="grid g-2" style="align-items:start">
      <div class="card">
        <div class="section-head"><h3>طلابي</h3>
          <span class="badge b-gold">${studs.length}</span></div>
        <div class="tp-list">${rows}</div>
      </div>
      <div class="card">${detail}</div>
    </div>
  </div>`;
}


function teacherDelays() {
  const rows = cur("delays").map(d => `<tr>
    <td><div class="td-name"><div class="mini-avatar">${initials(d.student)}</div><div class="td-strong">${esc(d.student)}</div></div></td>
    <td>${badge(d.reason, "b-amber")}</td>
    <td style="font-size:12.5px">${esc(d.duty)}</td>
    <td>${statusBadge(d.status)}</td>
  </tr>`).join("");
  return `<div class="page">
    ${pageHead("المتأخرات والتعويض", "الطلاب الذين عليهم تعويض")}
    <div class="table-wrap"><div class="table-scroll"><table class="data">
      <thead><tr><th>الطالب</th><th>السبب</th><th>الواجب المطلوب</th><th>الحالة</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="4" class="muted" style="text-align:center;padding:26px">لا توجد متأخرات.</td></tr>`}</tbody>
    </table></div></div>
  </div>`;
}

/* =========================================================================
   اعتماد الحلقة
   -------------------------------------------------------------------------
   يوثّق المعلّم إغلاق جلسة اليوم بعد استيفاء شروطها. السجل في مجموعة
   workflow — كانت معرَّفة في COLLECTIONS وفي القواعد بلا أي استعمال.

     workflow/<التاريخ>__<معرّف الحلقة>
     { id · type:"session" · date · circleId/circle · mosqueId · complexId
       students · present · absent · late · excused · recited
       by · byName · ts · status:"معتمدة" }

   المعرّف مركّب من التاريخ والحلقة، فالاعتماد المكرر يستبدل ولا يضاعف.
   والاعتماد يقفل التحضير: تعديل الحضور بعده يحتاج فتح الاعتماد أولاً،
   وهذا ما يمنع تغيير الحضور بأثر رجعي بلا أثر موثّق.
   ========================================================================= */

function sessionKey(dateISO, circleId) { return String(dateISO) + "__" + String(circleId); }

function sessionOf(dateISO, circleId) {
  const id = sessionKey(dateISO, circleId);
  return dbArr("workflow")
    .find(x => x && x.type === "session" && String(x.id) === id) || null;
}

/* هل حلقة الطالب معتمدة اليوم؟ يُستعمل لقفل شاشة التحضير */
function studentSessionLocked(st, dateISO) {
  if (!st) return false;
  const cid = st.circleId || idByName("circles", st.circle || "");
  if (!cid) return false;
  return !!sessionOf(dateISO || attDate(), cid);
}

function circleStudentsOf(c) {
  return circleMembers(c);
}

/* حساب جاهزية الحلقة للاعتماد */
function sessionCheck(c, dateISO) {
  const studs = circleStudentsOf(c);
  /* جلسةُ هذه الحلقة وحدها: تحضيرُ الفجر لا يُكمل جلسةَ العصر، وتسميعُه
     لا يُحسب فيها — لكلّ فترةٍ شاشتُها وجلستُها */
  const att = attMap(dateISO, c.id);
  const marked = studs.filter(s => att[String(s.id)]);
  const present = marked.filter(s => {
    const st = att[String(s.id)].status;
    return st === "حاضر" || st === "متأخر";
  });

  const recs = dbArr("recitations")
    .filter(r => String(r.date) === String(dateISO) &&
                 (!r.circleId || String(r.circleId) === String(c.id)));
  const recited = present.filter(s => recs.some(r => String(r.studentId) === String(s.id)));

  return {
    students: studs.length,
    marked: marked.length,
    present: present.length,
    absent:  studs.filter(s => (att[String(s.id)] || {}).status === "غائب").length,
    late:    studs.filter(s => (att[String(s.id)] || {}).status === "متأخر").length,
    excused: studs.filter(s => (att[String(s.id)] || {}).status === "مستأذن").length,
    recited: recited.length,
    attDone: studs.length > 0 && marked.length === studs.length,
    recDone: present.length === 0 || recited.length === present.length,
    empty: studs.length === 0
  };
}

/* =========================================================================
   الاعتماد التلقائيّ للمشرف
   -------------------------------------------------------------------------
   المشرفُ يعتمد بنفسه، فلا معنى لأن يحضّر ثمّ يضغط زرّاً ليعتمد ما حضّره.
   تُعتمد جلستُه من تلقائها متى اكتمل تحضيرُ طلابها.

   والمعلّمُ يبقى على حاله: يضغط الزرّ قصداً — لأن الاعتماد إقرارٌ منه أن
   يومه انتهى، وما بعده لا يُعدَّل إلا بفتحٍ من مشرفه.
   ========================================================================= */
window.autoApproveSet = function (on) {
  const st = DB.settings || (DB.settings = {});
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  st.autoApprove = !!on;
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, st)))
    .then(ok => {
      if (ok === false) { cfgUndo(_snap); mount(); return false; }
      showToast(on ? "ستُعتمد الجلسات تلقائياً عند اكتمال التحضير"
                   : "الاعتماد يدويٌّ الآن", "success");
      mount();
    });
};

function autoApproveOn() {
  const r = meUser().role || "";
  if (!isMgrRole(r) && r !== "admin" && r !== "owner") return false;
  return (DB.settings || {}).autoApprove !== false;      /* مفعّلٌ افتراضاً */
}

/* يُنادى بعد كلّ رصد حضور: إن اكتمل تحضيرُ الحلقة اعتُمدت */
function autoApproveCheck(circleId) {
  if (!autoApproveOn() || !circleId) return false;

  const day = attDate();
  if (sessionOf(day, circleId)) return false;  /* معتمدةٌ سلفاً */

  const c = (cur("circles") || []).find(x => String(x.id) === String(circleId));
  if (!c) return false;

  let k = null;
  try { k = sessionCheck(c, day); } catch (e) { return false; }
  if (!k || k.empty || !k.attDone) return false;

  approveSession(circleId, true);
  return true;
}

function approveSession(circleId, auto) {
  const dateISO = attDate();
  const c = DB.circles.find(x => String(x.id) === String(circleId));
  if (!c) { showToast("الحلقة غير موجودة", "warn"); return; }

  const k = sessionCheck(c, dateISO);
  /* التلقائيُّ يصمت: النداءُ يجري بعد كلّ رصدٍ، فالتنبيهُ يتكرّر بلا داعٍ */
  if (k.empty)    { if (!auto) showToast("لا يوجد طلاب في هذه الحلقة", "warn"); return; }
  if (!k.attDone) { if (!auto) showToast("أكمل تحضير جميع الطلاب أولاً", "warn"); return; }

  const u = (STATE && STATE.user) || {};
  const rec = {
    id: sessionKey(dateISO, c.id),
    type: "session",
    date: dateISO,
    circleId: String(c.id), circle: c.name || "",
    mosqueId: c.mosqueId || "", complexId: c.complexId || STATE.complexId,
    students: k.students, present: k.present, absent: k.absent,
    late: k.late, excused: k.excused, recited: k.recited,
    by: u.email || "", byName: u.name || "", ts: Date.now(),
    status: "معتمدة",
    auto: !!auto                       /* يُعرف في السجلّ أنه اعتمادٌ تلقائيّ */
  };

  if (!Array.isArray(DB.workflow)) DB.workflow = [];
  const i = DB.workflow.findIndex(x => String(x.id) === rec.id);
  const _old = i > -1 ? DB.workflow[i] : null;
  if (i > -1) DB.workflow[i] = rec; else DB.workflow.push(rec);
  /* (٥٩١) «اعتُمدت» بعد قبول الخادم — وإن رُفض عادت الجلسةُ غيرَ معتمدة */
  return saveOrUndo("workflow", rec, () => {
    const k = DB.workflow.indexOf(rec);
    if (k > -1) { if (_old) DB.workflow[k] = _old; else DB.workflow.splice(k, 1); }
  }).then(ok => {
    if (!ok) return false;
    mount();
    showToast(auto ? "اكتمل التحضير — اعتُمدت حلقة " + (c.name || "") + " تلقائياً"
                   : "اعتُمدت حلقة " + (c.name || ""),
              auto ? "success" : undefined);
    return true;
  });
}

/* =========================================================================
   فتح الاعتماد
   -------------------------------------------------------------------------
   كان يُفتح بنقرةٍ بلا حارس: أيّ معلّمٍ يفتح جلسةً معتمدة ويعدّلها، ولا
   يُعرف من فتحها ولا لماذا. والاعتماد الذي يُفتح بنقرة ليس اعتماداً.

   الفتح الآن للإدارة، بسببٍ يُذكر، ويُرصد في سجل العمليات. والمعلّم يطلبه
   ولا يملكه — فمن أغلق جلسته لا يفتحها ليصحّح ما بدا له بعد يوم.
   ========================================================================= */
function canReopenSession() {
  const r = meUser().role || "";
  return r === "owner" || r === "admin" || isMgrRole(r);
}

function unapproveSession(circleId) {
  if (!canReopenSession()) {
    showToast("فتح الاعتماد للإدارة — راجع مشرفك", "warn");
    return;
  }

  const c = (cur("circles") || []).find(x => String(x.id) === String(circleId));
  const sess = sessionOf(attDate(), circleId);
  if (!sess) { showToast("لا اعتماد مفتوحاً لهذه الحلقة", "warn"); return; }

  openModal("فتح اعتماد الجلسة", (c && c.name) || "",
    `<input type="hidden" id="uas_cid" value="${jsAttr(circleId)}">
     ${noteCard(`اعتُمدت هذه الجلسة بواسطة <strong>${esc(sess.byName || sess.by || "—")}</strong>.
       <br>فتحها يتيح تعديل التحضير والتسميع — ويُرصد باسمك وسببه.`)}
     <div class="form-grid">
       <div class="field full"><label>سبب الفتح <span class="req">*</span></label>
         <input id="uas_why" placeholder="مثال: خطأ في تحضير طالب"></div>
     </div>`,
    `<button class="btn btn-danger" onclick="window.unapproveSessionDo()">فتح الاعتماد</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}

window.unapproveSessionDo = function () {
  const circleId = val("#uas_cid");
  const why = (val("#uas_why") || "").trim();
  if (!why) { showToast("السبب مطلوب — يُرصد مع الفتح", "warn"); return; }

  const id = sessionKey(attDate(), circleId);
  const sess = sessionOf(attDate(), circleId);
  const c = (cur("circles") || []).find(x => String(x.id) === String(circleId));

  /* (٥٩٢) يُحذف الاعتمادُ أوّلاً؛ فإن رفضه الخادمُ بقيت الجلسةُ معتمدةً ولم يُرصد الفتح
     ولا يُعلن «فُتح» */
  const _wfOld = dbArr("workflow");
  DB.workflow = _wfOld.filter(x => String(x.id) !== id);
  return Promise.resolve(persistDelete("workflow", id)).then(ok => {
    if (ok === false) { DB.workflow = _wfOld; mount(); return false; }

    /* الفتح يُرصد بنصٍّ صريح: من فتح ومتى ولماذا وماذا كانت أرقامه */
    try {
      const me = (STATE && STATE.user) || {};
      const rec = {
        id: "lg" + Date.now() + "-uas",
        ts: Date.now(), byUid: String(meUser().uid || ""), act: "delete", coll: "workflow", collAr: "اعتماد الجلسات",
        docId: id, subject: (c && c.name) || "",
        by: me.name || me.email || "—",
        role: logRoleAr(me.role),
        changes: [{ k: "status", h: "الاعتماد", from: "معتمدة", to: "مفتوحة" }],
        text: "فتح " + ((logRoleAr(me.role)) || "") +
              " (" + (me.name || "—") + ") اعتمادَ حلقة «" + ((c && c.name) || "") +
              "» — السبب: " + why +
              (sess ? " · كانت: حاضر " + (sess.present || 0) + " · غائب " + (sess.absent || 0) : "")
      };
      if (!Array.isArray(DB.auditLog)) DB.auditLog = [];
      DB.auditLog.push(rec);
      const db = FDB();
      if (db) db.collection("auditLog").doc(rec.id).set(rec).catch(e => sideFail("auditLog", e));
    } catch (e) { softFail("unapproveSessionDo", e); }

    closeModal();
    showToast("فُتح الاعتماد — التعديل متاح الآن", "info");
    mount();
    return true;
  });
};

function teacherApprove() {
  const dateISO = attDate();
  const isToday = dateISO === todayISO();
  const circles = cur("circles");

  if (!circles.length) {
    return `<div class="page">
      ${pageHead("اعتماد الحلقة", "راجع قائمة التحقق قبل اعتماد جلسة اليوم")}
      <div class="card">${emptyState("لا توجد حلقات مسندة لحسابك",
        "راجع الإدارة لربط حسابك بحلقة.")}</div></div>`;
  }

  const cards = circles.map(c => {
    const k = sessionCheck(c, dateISO);
    const done = sessionOf(dateISO, c.id);

    const item = (ok, label, detail) => `<div class="apv-item ${ok ? "ok" : "no"}">
      <span class="apv-tick">${ic(ok ? "checkCircle" : "alert", 17)}</span>
      <div><strong>${esc(label)}</strong>
        <div class="muted" style="font-size:12px">${esc(detail)}</div></div>
    </div>`;

    const checks = k.empty
      ? `<div class="muted" style="padding:12px">لا يوجد طلاب في هذه الحلقة.</div>`
      : item(k.attDone, "تحضير جميع الطلاب",
             k.attDone ? "سُجّل " + k.marked + " من " + k.students
                       : "باقٍ " + (k.students - k.marked) + " طالباً بلا حالة حضور") +
        item(k.recDone, "تسميع الحاضرين",
             k.present === 0 ? "لا يوجد حاضرون اليوم"
             : k.recDone ? "سُجّل تسميع " + k.recited + " من " + k.present
                         : "باقٍ " + (k.present - k.recited) + " من الحاضرين بلا تسميع");

    const stats = k.empty ? "" : `<div class="apv-stats">
      <span class="chip t-green">حاضر: ${k.present}</span>
      <span class="chip t-amber">متأخر: ${k.late}</span>
      <span class="chip t-blue">مستأذن: ${k.excused}</span>
      <span class="chip t-red">غائب: ${k.absent}</span>
      <span class="chip">تسميع: ${k.recited}</span>
    </div>`;

    const foot = done
      ? `<div class="apv-done">
          <div>${ic("checkCircle", 18)}
            <strong>اعتُمدت</strong>
            <span class="muted">${esc(done.byName || done.by || "")} — ${new Date(done.ts).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}</span>
          </div>
          <button class="btn btn-ghost btn-sm" data-action="sess-open" data-id="${esc(String(c.id))}">فتح الاعتماد</button>
        </div>`
      : `<div class="row-actions" style="justify-content:flex-end">
          ${!k.attDone && !k.empty ? `<button class="btn btn-ghost btn-sm" data-action="nav" data-page="attendance">${ic("attend", 15)} أكمل التحضير</button>` : ""}
          ${!k.recDone && k.attDone ? `<button class="btn btn-ghost btn-sm" data-action="nav" data-page="recite">${ic("pen", 15)} سجّل التسميع</button>` : ""}
          <button class="btn btn-primary btn-sm" data-action="sess-approve" data-id="${esc(String(c.id))}"
            ${k.attDone && !k.empty ? "" : "disabled"}>${ic("check", 15)} اعتماد الحلقة</button>
        </div>`;

    return `<div class="card apv-card ${done ? "approved" : ""}">
      <div class="section-head">
        <h3>${esc(c.name || "—")}</h3>
        <span class="badge ${done ? "b-green" : "b-gold"}">${done ? "معتمدة" : "بانتظار الاعتماد"}</span>
      </div>
      <div class="muted" style="font-size:12.5px;margin-bottom:12px">${esc(c.mosque || "—")} — ${k.students} طالب</div>
      ${stats}
      <div class="apv-checks">${checks}</div>
      ${foot}
    </div>`;
  }).join("");

  const nDone = circles.filter(c => sessionOf(dateISO, c.id)).length;

  return `<div class="page">
    ${pageHead("اعتماد الحلقة", "راجع قائمة التحقق قبل اعتماد جلسة اليوم")}
    <div class="section-head" style="align-items:center">
      <h3>${isToday ? "جلسة اليوم" : "جلسة " + esc(dateISO)}</h3>
      <div class="row-actions">
        <span class="badge b-gold">${nDone} من ${circles.length} معتمدة</span>
        <button class="btn btn-ghost btn-sm" data-action="att-shift" data-days="-1">اليوم السابق</button>
        <button class="btn btn-ghost btn-sm" data-action="att-shift" data-days="1" ${isToday ? "disabled" : ""}>اليوم التالي</button>
      </div>
    </div>
    <div class="grid g-2" style="align-items:start">${cards}</div>
  </div>`;
}


/* =========================================================
   STUDENT INTERFACE
   ========================================================= */

  /* ما يُستعمل خارجَ هذا الملف: الأجزاءُ الأخرى والصفحاتُ والأزرارُ (onclick) */
  Object.assign(window, {
    teacherCan,
    permDefOn,
    planPosText,
    planOfStudent,
    modalDuty,
    saveDuty,
    decideDuty,
    adminDutyApprovals,
    fabRender,
    fabDuty,
    dutySel,
    modalBulkDuty,
    saveBulkDuty,
    modalLinkPlan,
    saveLinkPlans,
    teacherTomorrow,
    teacherDuties,
    teacherPlans,
    teacherDelays,
    sessionKey,
    sessionOf,
    circleStudentsOf,
    autoApproveCheck,
    approveSession,
    canReopenSession,
    unapproveSession,
    teacherApprove
  });
})();

/* =========================================================================
   ذات القرآنية — المصحف: الدرجة · الضبط · الصفحات والعرض
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";
let QLINES = null, QLINES_WAIT = false;

/* (٧٥٩) نطاقٌ خاصّ: ما لا يُستعمل خارجَ هذا الملف لا يصير عامّاً. والمُصدَّرُ في آخره */
(function () {

/* =========================================================================
   حساب الدرجة
   -------------------------------------------------------------------------
   الخطأ الواحد لا يُقاس بمقدار ثابت: خطأٌ في وجهٍ واحد أثقل من خطأ في
   عشرة. فتُحسب الأخطاء لكل وجه، ويُخصم منها. وأخطاء التجويد أخفّ وزناً
   من أخطاء الحفظ لأنها لا تُبطل الحفظ.
   القيم قابلة للضبط من الإعدادات، وتسقط على هذه الافتراضات.
   ========================================================================= */
function reciteWeights() {
  const s = DB.settings || {};
  /* الأوزان من لوحة ألوان المصحف: مصدرٌ واحد للوزن بدل مفتاحين منفصلين
     يمكن أن يتناقضا. */
  return {
    hifz:    musWeight("نسيان"),
    tajweed: musWeight("تجويد"),
    tashkil: musWeight("تشكيل"),
    /* الحد الأدنى لاعتماد الجلسة */
    pass:    Number(s.recPass)          > 0 ? Number(s.recPass)          : 60
  };
}

function computeReciteScore(errHifz, errTajweed, faces, errTashkil) {
  const w = reciteWeights();
  const f = Math.max(1, Number(faces) || 1);

  const eh = Number(errHifz) || 0, et = Number(errTajweed) || 0;
  const ek = Number(errTashkil) || 0;

  /* الخصم من شقّين:
       ثابتٌ لكل خطأ مهما طال المُسمَّع — فالخطأ خطأ،
       ونسبيٌّ بكثافته في الأوجه — فخمسة أخطاء في وجه أثقل من خمسة في عشرة.
     الاكتفاء بالنسبي وحده كان يجعل خطأين في عشرة أوجه ٩٩٪ — تساهلٌ لا
     يصف حفظاً. */
  const raw = eh * w.hifz + et * w.tajweed + ek * (w.tashkil || 0);
  const flat = raw * 0.6;
  const dense = (raw / f) * 2;

  return Math.max(0, Math.min(100, Math.round(100 - flat - dense)));
}

/* التقدير النصّي من النسبة — يتبع عتبات الإعدادات نفسها */
function scoreToGrade(score) {
  if (score == null) return "";
  const w = reciteWeights();
  if (score < w.pass) return "إعادة";
  {
    const g = kpiGrade(score);
    /* kpiGrade تُرجع «يحتاج متابعة» عند الضعف — تُقابل «إعادة» هنا */
    return g === "يحتاج متابعة" ? "إعادة" : g;
  }
  return score >= 85 ? "ممتاز" : score >= 70 ? "جيد جداً" : "جيد";
}

/* يُنادى من الشاشة كلما تغيّر مدى أو خطأ: يملأ الحقول ويعرض الحساب */
window.reciteSync = function () {
  const box = document.getElementById("r_measure");
  const st = (cur("students") || []).find(x => String(x.id) === String((STATE.recite || {}).student));
  const out = document.getElementById("r_calc");
  if (!out) return;

  const faces = Number((box && box.dataset.faces) || 0);
  const fS = Number(val("#r_fromS")), fA = Number(val("#r_fromA"));
  const tS = Number(val("#r_toS")),   tA = Number(val("#r_toA"));

  /* الأخطاء من المصحف إن وُجدت علامات، وإلا من الحقلين اليدويين */
  let hifz = Number(val("#r_errors") || 0);
  let tajweed = Number(val("#r_tajweed") || 0);
  let tashkil = 0;
  let fromMushaf = false;

  if (st && fS && tS) {
    const marks = marksInRange(st.id, fS, fA, tS, tA, attDate());
    if (marks.length) {
      const c = markCounts(marks);
      hifz = c.hifz; tajweed = c.tajweed; tashkil = c.tashkil;
      fromMushaf = true;
      const e1 = document.getElementById("r_errors");
      const e2 = document.getElementById("r_tajweed");
      if (e1) e1.value = hifz;
      if (e2) e2.value = tajweed;
    }
  }

  const score = computeReciteScore(hifz, tajweed, faces, tashkil);
  const grade = scoreToGrade(score);
  const w = reciteWeights();

  /* التقدير المحسوب يُقترح ولا يُفرض: للمعلّم أن يخالفه بعلمه */
  out.className = "rec-calc " + (score >= w.pass ? "ok" : "low");
  out.innerHTML =
    `<div class="rec-score"><b>${toArabicDigits(score)}</b><span>٪</span></div>
     <div class="rec-meta">
       <strong>${esc(grade)}</strong>
       <small>${toArabicDigits(hifz)} حفظ · ${tashkil ? toArabicDigits(tashkil) + " تشكيل · " : ""}${toArabicDigits(tajweed)} تجويد ·
         ${toArabicDigits(faces)} وجه${fromMushaf ? " · من المصحف" : ""}</small>
     </div>
     ${score < w.pass ? `<span class="rec-warn">دون حدّ الاعتماد (${toArabicDigits(w.pass)}٪)</span>` : ""}`;

  /* يُقرأ عند الحفظ */
  out.dataset.score = String(score);
  out.dataset.grade = grade;
  out.dataset.fromMushaf = fromMushaf ? "1" : "";
};

/* حذف جلسة تسميع — كانت تُحفظ ولا تُحذف، فجلسةٌ سُجّلت بالخطأ تبقى في
   تقارير الطالب أبداً وتُفسد متوسّطه. */
window.reciteDelete = function (id) {
  const r = (DB.recitations || []).find(x => String(x.id) === String(id));
  if (!r) return;
  if (!teacherCan("recite")) {
    showToast("حذفُ التسميع غيرُ متاحٍ في صلاحياتك — راجع الإدارة", "warn"); return;
  }

  openModal("حذف جلسة التسميع", "",
    noteCard(`ستُحذف جلسة <strong>${esc(r.student || "")}</strong> بتاريخ ${esc(r.date)}
      (${esc(r.fromName || "")} — ${esc(r.kind || "")}) نهائياً.
      علامات المصحف لا تُحذف معها.`),
    `<button class="btn btn-danger" onclick="window.reciteDeleteDo('${jsAttr(id)}')">حذف</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.reciteDeleteDo = function (id) {
  if (!teacherCan("recite")) {
    closeModal(); showToast("حذفُ التسميع غيرُ متاحٍ في صلاحياتك — راجع الإدارة", "warn"); return;
  }
  const i = (DB.recitations || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.recitations.splice(i, 1); persistDelete("recitations", id); }
  closeModal();
  showToast("حُذفت الجلسة", "success");
  mount();
};

function reciteForm() {
  if (!STATE.recite) STATE.recite = { grade: "ممتاز", kind: "حفظ" };
  return STATE.recite;
}

/* قياس المدى وعرضه حيّاً كلما تغيّر حقل */
window.reciteMeasure = function () {
  const box = document.getElementById("r_measure");
  if (!box || typeof window.Quran === "undefined") return;
  const fS = Number(val("#r_fromS")), fA = Number(val("#r_fromA"));
  const tS = Number(val("#r_toS")),   tA = Number(val("#r_toA"));
  if (!fS || !fA || !tS || !tA) { box.innerHTML = '<span class="muted">حدّد المدى كاملاً</span>'; return; }
  if (!window.Quran.before(fS, fA, tS, tA)) {
    box.innerHTML = '<span class="chip t-red">نهاية المدى قبل بدايته</span>';
    return;
  }
  box.innerHTML = '<span class="muted">جارٍ الحساب…</span>';
  window.Quran.measure(fS, fA, tS, tA).then(m => {
    if (!m) { box.innerHTML = '<span class="chip t-red">مدى غير صالح</span>'; return; }
    box.innerHTML =
      `<span class="chip t-green">الأوجه: ${m.faces}</span>` +
      `<span class="chip t-blue">الآيات: ${m.ayahs}</span>` +
      `<span class="chip">من صفحة ${m.from.page} إلى ${m.to.page}</span>` +
      `<span class="chip">الجزء ${m.from.juz}${m.from.juz !== m.to.juz ? " — " + m.to.juz : ""}</span>`;
    box.dataset.faces = m.faces;
    box.dataset.ayahs = m.ayahs;
    /* المدى تغيّر: تُعاد قراءة علامات المصحف داخله وتُحسب الدرجة */
    try { if (window.reciteSync) window.reciteSync(); } catch (er) { softFail("reciteMeasure", er); }
  }).catch(e => { box.innerHTML = '<span class="chip t-red">تعذّر الحساب</span>'; console.warn(e); });
};

/* تعبئة أقصى آية تلقائياً عند اختيار سورة */
window.reciteSurahChange = function (which) {
  if (!QSURAHS) return;
  const id = Number(val("#r_" + which + "S"));
  const s = QSURAHS.find(x => x.i === id);
  const inp = document.getElementById("r_" + which + "A");
  if (s && inp) {
    inp.max = s.a;
    inp.placeholder = "1 — " + s.a;
    if (which === "to" && !inp.value) inp.value = s.a;
    if (which === "from" && !inp.value) inp.value = 1;
  }
  window.reciteMeasure();
};

/* جلسةٌ جديدةٌ في اليوم نفسه: تُحفظ الحاليّةُ أوّلاً — فلا تُفقد — ثم يُفتح
   نموذجٌ فارغٌ يبدأ من نهايتها. والسجلّاتُ تبقى منفصلةً كلٌّ بمعرّفه ووقته. */
function reciteAgain() {
  const tS = Number(val("#r_toS")), tA = Number(val("#r_toA"));
  /* (٧٢٥) الحفظُ ينتظر الخادم: النموذجُ الجديدُ يُفتح بعد قبول السابقة لا قبله */
  return Promise.resolve(reciteSave()).then(ok => {
  if (ok === false) return false;

  const f = reciteForm();
  f.nextFrom = (tS ? { s: tS, a: tA || 1 } : null);
  mount();

  requestAnimationFrame(() => {
    const n = reciteForm().nextFrom;
    if (!n) return;
    const fS = document.getElementById("r_fromS");
    const fA = document.getElementById("r_fromA");
    if (fS) fS.value = n.s;
    if (fA) fA.value = n.a;
    const tSel = document.getElementById("r_toS");
    const tAyah = document.getElementById("r_toA");
    if (tSel)  tSel.value = "";
    if (tAyah) tAyah.value = "";
    reciteForm().nextFrom = null;
    if (typeof window.reciteMeasure === "function") window.reciteMeasure();
    showToast("جلسةٌ جديدة — تبدأ من نهاية السابقة", "success");
  });
  return true;
  });
}

function reciteSave() {
  /* صلاحيةُ «تسجيل التسميع» تُفحص في بوّابة الحفظ لا في الأزرار وحدَها (٤٣٢):
     شاشةُ التسميع كانت تحفظ لمعلّمٍ أطفأتها الإدارةُ عنه */
  if (!teacherCan("recite")) {
    showToast("صلاحيةُ التسميع غيرُ مفعَّلةٍ لحسابك", "warn"); return false;
  }
  const sid = val("#r_student");
  if (!sid) { showToast("اختر الطالب", "warn"); return false; }
  const st = DB.students.find(x => String(x.id) === String(sid));
  if (!st) { showToast("الطالب غير موجود", "warn"); return false; }

  /* الشرطُ الأساسيّ في وثيقة المتطلبات: «لا يستطيع المعلم تسجيل تسميع
     للطالب إلا بعد تسجيل حالته في التحضير». يُفحص هنا — في بوّابة الحفظ
     — لا في الزرّ وحدَه، فلا يُتجاوز بنداءٍ مباشر. */
  if (!attRecordedFor(st.id)) {
    const why2 = attWhyMissing(st.id);
    showToast("سجّل حالةَ «" + (st.name || "الطالب") + "» في التحضير أوّلاً" +
              (why2 ? " — " + why2 : ""), "warn");
    return false;
  }


  const fS = Number(val("#r_fromS")), fA = Number(val("#r_fromA"));
  const tS = Number(val("#r_toS")),   tA = Number(val("#r_toA"));
  if (!fS || !fA || !tS || !tA) { showToast("حدّد المدى كاملاً", "warn"); return false; }
  if (typeof window.Quran !== "undefined" && !window.Quran.before(fS, fA, tS, tA)) {
    showToast("نهاية المدى قبل بدايته", "warn"); return false;
  }

  const box = document.getElementById("r_measure");
  const nm = id => (QSURAHS ? (QSURAHS.find(x => x.i === Number(id)) || {}).n || "" : "");
  const u = (STATE && STATE.user) || {};

  /* حلقةُ الجلسة: المختارةُ إن كان الطالب فيها — تسميعُ العصر لا يُنسب للفجر */
  const rCid = recCircleOf(st, attCircle());
  const rCirc = (cur("circles") || []).find(x => String(x.id) === String(rCid));
  /* (٧٥٥) التسميعُ يُربط بواجبه من أوّل حفظه: بلا asgId كان الواجبُ يُعدّ بكراً (asgFollowsPlan)
     فيُكتب فوقه درسُ الغد وهو يُغلق — «من البقرة ٦» بلا منتهى في الخادم، وما سُمِّع يضيع */
  const _asg = reciteAsgOf(attDate(), st.id, val("#r_kind", "حفظ"));
  const rec = {
    id: "r" + Date.now(),
    date: attDate(),
    studentId: String(st.id), student: st.name || "",
    circleId: rCid,
    circle: (rCirc && rCirc.name) || st.circle || "",
    complexId: st.complexId != null ? st.complexId : STATE.complexId,
    /* نطاقُ المسجد: بدونه يسقط السجلُّ من cur() فلا يُحسب في التقارير */
    mosqueId: st.mosqueId || "",
    kind:  val("#r_kind", "حفظ"),
    asgId: _asg ? String(_asg.id) : "",

    fromS: fS, fromA: fA, toS: tS, toA: tA,
    fromName: nm(fS), toName: nm(tS),
    faces: Number((box && box.dataset.faces) || 0),
    ayahs: Number((box && box.dataset.ayahs) || 0),
    /* التقدير النصّي يبقى لأن التقارير تقرؤه، ويُضاف score رقماً
       فتُبنى عليه الحسابات بلا سلّم تحويل خارجي. */
    grade: reciteForm().grade || "ممتاز",
    score: (function () {
      const c = document.getElementById("r_calc");
      const v = c && c.dataset.score !== undefined ? Number(c.dataset.score) : NaN;
      if (isFinite(v)) return v;
      /* لا حساب معروض: تُشتقّ من التقدير المختار */
      return reciteScore({ grade: reciteForm().grade });
    })(),
    errors:  Number(val("#r_errors")  || 0),
    tajweed: Number(val("#r_tajweed") || 0),
    /* مصدر الأخطاء: من المصحف أم إدخالاً يدوياً */
    errSource: (function () {
      const c = document.getElementById("r_calc");
      return c && c.dataset.fromMushaf ? "mushaf" : "manual";
    })(),
    note: val("#r_note") || "",
    termId: activeTermId() || termOfDate(attDate()),   /* (٧١١) بمعرّف الفترة النشطة لا بالتاريخ */
    by: u.email || "", ts: Date.now()
  };

  /* (٧٢٥) الواجبُ لا يُغلق ولا يُعلن «سُجّل» قبل قبول التسميع: كان التسميعُ المرفوضُ يُغلق
     واجبَه ويُعلن نجاحَه، فيضيع ولا يُرحَّل تعويضاً. والمرفوضُ يُرفع من الذاكرة.
     وحفظٌ ينتظر الخادمَ لا يُكرَّر بنقرةٍ ثانية */
  if (reciteSave.busy) return false;
  reciteSave.busy = true;
  if (!Array.isArray(DB.recitations)) DB.recitations = [];
  DB.recitations.push(rec);
  return Promise.resolve(persistSet("recitations", rec)).then(ok => {
    reciteSave.busy = false;
    if (ok === false) {
      const j = DB.recitations.indexOf(rec); if (j > -1) DB.recitations.splice(j, 1);
      mount(); return false;
    }
    reciteSaveAfter(rec, st);
    return true;
  }, e => { reciteSave.busy = false; throw e; });
}
/* واجبُ اليوم الذي يُغلقه تسميعٌ من هذا النوع */
function reciteAsgOf(date, studentId, kind) {
  /* «السرد» يُغلق واجبَ السرد (٤٦٤): كان يسقط إلى hifz فلا يُغلق واجبُه أبداً */
  const kindMap = { "حفظ": "hifz", "تثبيت": "fix", "مراجعة": "rev", "تلاوة": "tilawah", "السرد": "sard" };
  const hk = kindMap[kind] || "hifz";
  return asgFind(date, studentId, hk) || asgFind(date, studentId, hk + "_makeup");
}
function reciteSaveAfter(rec, st) {
  /* إغلاق واجب اليوم من نوع هذا التسميع: بدونه يبقى الواجب معلَّقاً
     فيُرحَّل تعويضاً وقد سُمّع فعلاً. */
  try {
    const asg = reciteAsgOf(rec.date, rec.studentId, rec.kind);
    /* =================================================================
       جلسةٌ ثانيةٌ في اليوم نفسِه — الفجرُ ثمّ العصر
       -----------------------------------------------------------------
       واجبُ اليوم واحدٌ لكلّ نوع، فإذا أُغلق في الفجر لم تجد جلسةُ العصر
       ما تُغلقه، فيبقى منتهى اليوم عند موضع الفجر — ويبدأ الغدُ من حيث
       انتهى الفجرُ لا العصر، فيُعاد ما سُمّع. يُمدّ منتهى الواجب هنا.
       ================================================================= */
    if (asg && asg.status !== "pending" && rec.toS) {
      const ahead = progRank(rec.toS, rec.toA, asg.direction) > progRank(asg.toS, asg.toA, asg.direction);
      if (ahead) {
        asg.toS = rec.toS; asg.toA = rec.toA;
        asg.extraSessions = (Number(asg.extraSessions) || 0) + 1;
        asg.note = (asg.note ? asg.note + " · " : "") + "جلسة إضافية في اليوم نفسه";
        persistSet("assignments", asg);
      }
    }

    if (asg && asg.status === "pending") {
      /* المدى المُسمَّع يُثبَّت في الواجب ليُبنى عليه التثبيت والحفظ التالي */
      asg.toS = rec.toS; asg.toA = rec.toA;
      if (!asg.fromS) { asg.fromS = rec.fromS; asg.fromA = rec.fromA; }
      /* =================================================================
         الجلسةُ الناقصة على واجبٍ يقبل التقسيم تُسجَّل ولا تُغلق
         -----------------------------------------------------------------
         كان كلُّ تسميعٍ يُغلق واجبَه مهما نقص: من طُلبت منه أربعة أوجه
         فسمّع وجهين أُغلق واجبُه ورُحّل الفارقُ تعويضاً — وهو لم يتخلّف،
         إنّما قسّم مراجعتَه على جلستين كما تقتضي الحلقة. آليةُ الجلسات
         (asgParts) كانت مبنيّةً ولا يبلغها إلا زرٌّ جانبيّ، والتسميعُ
         الفعليّ يمرّ من فوقها.
         ================================================================= */
      const faces = Number(rec.faces) || 0;
      const already = asgDoneQty(asg);
      const left = asgRemain(asg);

      if (asgSplittable(asg) &&
          faces > 0 && left > 0 && faces < left) {
        if (!Array.isArray(asg.parts)) asg.parts = [];
        asg.parts.push({
          qty: faces, score: rec.score, note: rec.note || "",
          date: rec.date, recitationId: rec.id,
          by: meUser().name || "", ts: Date.now()
        });
        asg.doneQty = asgDoneQty(asg);
        asg.shortQty = asgRemain(asg);
        persistSet("assignments", asg);
        showToast("جلسة مسجَّلة — بقي " + toArabicDigits(asg.shortQty) +
                  " " + (asg.unit || "وجه") + " من " + (asg.kindName || "الواجب"), "info");
      } else {
        /* الجلسةُ الأخيرة: المُنجَزُ جلساتُه كلُّها لا هذه وحدها، وإلا
           حُسب الفارقُ من الصفر فرُحّل ما سُمّع فعلاً. */
        /* (٧٥٥) مقدارٌ لم يُقَس بعدُ (صفر) ليس «لم يُسمَّع شيء»: لا يُكتب عجزاً */
        if (faces > 0) carryPartial(asg, already + faces);
        window.asgClose(asg.id, rec.score, rec.id);
      }
    }
  } catch (e) { console.warn("asgClose:", e); }

  /* رسالة التميّز أو التقييم الضعيف */
  try {
    const stRec = (cur("students") || []).find(x => String(x.id) === String(rec.studentId));
    const cut = planEngineCfg().redo;
    if (stRec && rec.score != null) {
      if (rec.score < cut) {
        msgFire("lowScore", { student: stRec, date: rec.date, score: rec.score });
      } else if (rec.score >= 95) {
        msgFire("excel", { student: stRec, date: rec.date, score: rec.score, task: rec.kind });
      }
    }
  } catch (e) { softFail("reciteSaveAfter", e); }

  /* نُبقي الطالب والنوع لتسلسل التسميع، ونصفّر المدى والملاحظة */
  STATE.recite = { grade: "ممتاز", kind: rec.kind, lastStudent: String(st.id) };
  mount();
  showToast("سُجّل تسميع " + (st.name || ""));
}

/* =========================================================================
   المصحف التفاعلي
   -------------------------------------------------------------------------
   يعرض صفحة من 604 معتمداً على محرّك quran.js. لا يُحمَّل المصحف كاملاً:
   الصفحة الواحدة ملف مستقل يُجلب عند طلبه ويُخزَّن في ذاكرة المحرّك، ثم
   في كاش المتصفح سنةً كاملة حسب firebase.json.

   «التفاعلي» هنا يعني: النقر على كلمة يعلّمها بلون التنبيه، فيستعمله
   المعلّم أثناء التسميع ليؤشّر مواضع الخطأ ثم يقرأ عددها في الأسفل،
   وينقلها إلى نموذج التسميع بضغطة.
   ========================================================================= */

/* أنواع الخطأ — اللون يميّزها في الصفحة وفي العدّاد أسفلها */
/* =========================================================================
   لوحة ألوان المصحف وأوزان الخصم
   -------------------------------------------------------------------------
   كانت أنواع الأخطاء وألوانها محفورة في الكود:
     const musMarks() = [{ k: "نسيان", cls: "m-forget", ... }, ...]
   وألوانها في ستة مواضع من ملف التنسيق. فلا تستطيع الإدارة تسمية خطأ ولا
   تلوينه ولا تحديد وزنه في الخصم — والمواصفات تطلب «لوحة الألوان التفاعلية
   وتحديد وزن كل خطأ في الخصم تلقائياً».

   الأنواع الثلاثة تبقى ثابتة المفاتيح (نسيان · تشكيل · تجويد) لأن السجلات
   المحفوظة تحملها، ويُضاف الرابع «تميّز» بلا خصم. القابل للتخصيص: الاسم
   المعروض واللون والوزن.
   ========================================================================= */

const MUS_DEFAULTS = {
  "نسيان": { h: "نسي الآية",      color: "#c62f2f", weight: 6 },
  "تشكيل": { h: "خطأ في التشكيل", color: "#d97a17", weight: 4 },
  "تجويد": { h: "خطأ في التجويد", color: "#1bbac0", weight: 3 },
  "تميّز": { h: "أداء متميّز",     color: "#19898d", weight: 0 }
};

/* إعداد نوعٍ واحد: المحفوظ إن وُجد، وإلا الافتراضي */
function musCfg(k) {
  const d = MUS_DEFAULTS[k] || MUS_DEFAULTS["نسيان"];
  const saved = ((DB.settings || {}).musMarks || {})[k] || {};
  return {
    k,
    h: String(saved.h || d.h),
    color: String(saved.color || d.color),
    /* الصفر وزنٌ مقصود — لا يُستبدل بالافتراضي */
    weight: saved.weight != null && saved.weight !== "" ? Number(saved.weight) : d.weight,
    on: saved.on !== false
  };
}

function musKinds() {
  return Object.keys(MUS_DEFAULTS).map(musCfg).filter(x => x.on);
}

/* الألوان تُحقن متغيّراتٍ في الصفحة: التنسيق يقرؤها فلا تُكرَّر في ستة
   مواضع، ويتغيّر اللون بلا إعادة تحميل. */
function musColorVars() {
  const map = { "نسيان": "forget", "تشكيل": "tashkil", "تجويد": "tajweed", "تميّز": "excel" };
  return `<style>:root{${Object.keys(MUS_DEFAULTS)
    .map(k => `--mus-${map[k]}:${musCfg(k).color}`).join(";")}}</style>`;
}

/* وزن الخطأ في الخصم — يقرؤه حساب درجة التسميع */
function musWeight(kind) {
  const c = musCfg(String(kind || "نسيان"));
  return Number(c.weight) || 0;
}

/* =========================================================================
   شاشة الضبط — تُلحق بإعدادات المصحف
   ========================================================================= */
window.musCfgSet = function (k, field, value) {
  const s = DB.settings || (DB.settings = {});
  if (!s.musMarks) s.musMarks = {};
  if (!s.musMarks[k]) s.musMarks[k] = {};
  s.musMarks[k][field] = field === "weight" ? (Number(value) || 0)
                       : field === "on" ? !!value : String(value);
  /* يُحفظ عند الضغط لا مع كل حرف */
};

window.musCfgSave = function () {
  const s = DB.settings || {};
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => {
      showToast(ok === false ? "تعذّر الحفظ" : "حُفظت لوحة الألوان",
                ok === false ? "warn" : "success");
      mount();
    });
};

window.musCfgReset = function () {
  const s = DB.settings || (DB.settings = {});
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  delete s.musMarks;
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => { if (ok === false) { cfgUndo(_snap); mount(); return false; } showToast("أُعيدت الألوان الافتراضية", "success"); mount(); return true; });
};

function musCfgPanel() {
  const rows = Object.keys(MUS_DEFAULTS).map(k => {
    const c = musCfg(k);
    const d = MUS_DEFAULTS[k];
    return `<tr>
      <td><strong>${esc(k)}</strong>
        <div class="muted" style="font-size:11px">${esc(d.h)}</div></td>
      <td><input value="${esc(c.h)}" style="width:100%"
        onchange="window.musCfgSet('${jsAttr(k)}','h',this.value)"></td>
      <td><input type="color" value="${esc(c.color)}" class="mus-color"
        onchange="window.musCfgSet('${jsAttr(k)}','color',this.value)"></td>
      <td><input type="number" min="0" max="50" value="${esc(c.weight)}" style="width:72px"
        onchange="window.musCfgSet('${jsAttr(k)}','weight',this.value)"></td>
      <td><label class="switch"><input type="checkbox"${c.on ? " checked" : ""}
        onchange="window.musCfgSet('${jsAttr(k)}','on',this.checked)">
        <span class="slider"></span></label></td>
    </tr>`;
  }).join("");

  return `<div class="card" style="margin-top:18px">
    <div class="fac-toolbar">
      <div><strong style="font-size:15px">لوحة ألوان المصحف</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          اسم كل خطأ ولونه ووزنه في خصم درجة التسميع</div></div>
    </div>

    ${noteCard(`الوزن يُخصم لكل خطأ من مئة، ويثقل كلّما قصُر المُسمَّع.
      «تميّز» وزنه صفر فلا يُخصم — يُؤشَّر به الإحسان لا الخطأ.`)}

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>النوع</th><th>الاسم المعروض</th><th>اللون</th>
        <th>الوزن</th><th>مفعّل</th></tr></thead>
      <tbody>${rows}</tbody></table></div></div>

    <div style="display:flex;gap:8px;padding:14px 16px">
      <button class="btn btn-primary btn-sm" onclick="window.musCfgSave()">حفظ اللوحة</button>
      <button class="btn btn-ghost btn-sm" onclick="window.musCfgReset()">القيم الافتراضية</button>
    </div>
  </div>`;
}

/* كانت مصفوفة ثابتة؛ صارت تُبنى من لوحة الألوان في الإعدادات.
   المفاتيح ثابتة لأن السجلات المحفوظة تحملها، والمعروض قابل للتغيير. */
const MUS_CLASS = { "نسيان": "m-forget", "تشكيل": "m-tashkil",
                    "تجويد": "m-tajweed", "تميّز": "m-excel" };
const MUS_TINT  = { "نسيان": "t-red", "تشكيل": "t-amber",
                    "تجويد": "t-blue", "تميّز": "t-green" };

/* دالة لا ثابت: القيمة تُقرأ عند كل استعمال، فتغيير اللوحة يسري فوراً.
   والثابت كان يُجمَّد وقت التحميل فيُبطل الغرض. */
function musMarks() {
  return musKinds().map(c => ({
    k: c.k, h: c.h, color: c.color, weight: c.weight,
    cls: MUS_CLASS[c.k] || "m-forget",
    tint: MUS_TINT[c.k] || "t-red"
  }));
}
function musMark(k) {
  const list = musMarks();
  return list.find(x => x.k === k) || list[0];
}

/* =========================================================================
   المصحف الشخصي التاريخي
   -------------------------------------------------------------------------
   كان التلوين يعيش في الذاكرة ويموت بتغيير الصفحة، فلا يتكوّن للطالب
   «مصحف شخصي تراكمي» وهو أهم ما في واجهته حسب الوثيقة.

     mushafMarks/<studentId>__<سورة:آية:كلمة>
     { id · studentId · student · key · s/a/w · kind · date · by · ts }

   المعرّف مركّب من الطالب والموضع، فتأشير الموضع نفسه مرتين يستبدل النوع
   ولا ينشئ سجلاً ثانياً. والتلوين يُحفظ على الطالب الذي يجري تسميعه —
   لذلك يلزم اختياره قبل التأشير، وإلا بقي التأشير محلياً كما كان.
   ========================================================================= */

function markId(studentId, key) { return String(studentId) + "__" + String(key); }

/* الطالب الذي يُسمَّع له الآن: المعلّم يختاره، والطالب هو نفسه */
function mushafStudent() {
  const u = (STATE && STATE.user) || {};
  if (u.role === "student" || u.role === "parent") {
    const st = activeStudent();
    return st ? st : null;
  }
  if (!STATE.musStudent) return null;
  return DB.students.find(x => String(x.id) === String(STATE.musStudent)) || null;
}

window.pickMusStudent = function (id) {
  STATE.musStudent = String(id || "");
  STATE.mushaf = STATE.mushaf || {};
  STATE.mushaf.marks = {};      /* تُعاد التعبئة من سجلات الطالب المختار */
  mount();
};

/* أخطاء الطالب المحفوظة — خريطة موضع -> نوع */
/* =========================================================================
   المزامنة اللحظية لمصحف الطالب
   -------------------------------------------------------------------------
   المواصفات: «إذا كان الطالب يُسمع عن بُعد يرى الكلمة تتلوّن بالأحمر في
   الثواني نفسها التي ضغط فيها المعلم». كانت البيانات تُقرأ مرّةً عند الفتح،
   فلا يرى الطالبُ التأشير حتى يعيد التحميل.

   يُفتح مستمعٌ على علامات الطالب المعروض وحده (where studentId) ما دامت
   صفحةُ المصحف مفتوحة، ويُغلق حين يغادرها — فلا تكلفة قراءةٍ على بقية النظام.
   ========================================================================= */
const MUS_LIVE = { sid: "", off: null };

function musLiveStop() {
  try { if (MUS_LIVE.off) MUS_LIVE.off(); } catch (e) { softFail("musLiveStop", e); }
  MUS_LIVE.off = null; MUS_LIVE.sid = "";
}

function musLiveSync(sid) {
  const db = FDB();
  if (!db || !sid) { musLiveStop(); return; }
  if (MUS_LIVE.sid === String(sid) && MUS_LIVE.off) return;
  musLiveStop();
  try {
    let q = db.collection("mushafMarks").where("studentId", "==", String(sid));
    /* المعلّمُ ومديرُ المسجد يقرآن تأشيرَ مسجدهم وحدَه (٤٤٧): القاعدةُ لا تقبل
       الاستعلامَ بالطالب وحده منهم، فيُقيَّد بمسجد الطالب نفسِه */
    const _u = (STATE && STATE.user) || {};
    if (["teacher", "mosqueManager", "supervisor"].indexOf(_u.role) > -1 &&
        (_u.mosqueId || (_u.scopeIds || []).some(k => String(k).indexOf("mosque:") === 0))) {
      const st = (DB.students || []).find(x => x && String(x.id) === String(sid));
      const m = st && st.mosqueId ? String(st.mosqueId) : String(_u.mosqueId || "");
      if (m) q = q.where("mosqueId", "==", m);
    }
    if (!q || typeof q.onSnapshot !== "function") return;
    MUS_LIVE.sid = String(sid);
    MUS_LIVE.off = q.onSnapshot(snap => {
      const incoming = [];
      snap.forEach(d => incoming.push(Object.assign({ id: d.id }, d.data() || {})));
      const mine = x => x && String(x.studentId) === String(sid);
      const sig = list => list.filter(mine).map(x => x.key + "=" + x.kind).sort().join("|");
      const before = sig(DB.mushafMarks || []);
      DB.mushafMarks = (DB.mushafMarks || []).filter(x => !mine(x)).concat(incoming);
      if (sig(DB.mushafMarks) === before) return;          /* لا جديد */
      if (STATE.page !== "mushaf") return;
      /* إعادة الرسم مع حفظ موضع التمرير — التأشير يتتابع أثناء القراءة */
      const root = document.getElementById("pageContent");
      const y = root ? root.scrollTop : 0, wy = window.scrollY;
      mount();
      if (root) root.scrollTop = y;
      try { window.scrollTo(0, wy); } catch (e) { softFail("musLiveSync", e); }
    }, err => { console.warn("musLive:", err); musLiveStop(); });
  } catch (e) { console.warn("musLive:", e); musLiveStop(); }
}

function studentMarks(st) {
  const out = {};
  if (!st) return out;
  const f = musFilter();
  dbArr("mushafMarks").forEach(r => {
    if (!r || String(r.studentId) !== String(st.id)) return;
    if (f.kind && r.kind !== f.kind) return;
    if (f.duty && String(r.asgKind || "") !== String(f.duty)) return;
    if (f.since && String(r.date) < f.since) return;
    out[r.key] = r.kind;
  });
  return out;
}

function musFilter() {
  if (!STATE.musFilter) STATE.musFilter = { kind: "", duty: "", since: "" };
  if (STATE.musFilter.duty === undefined) STATE.musFilter.duty = "";
  return STATE.musFilter;
}

/* أنواعُ الواجبات كما ضبطتها الإدارةُ — «خطأ حفظ · خطأ تثبيت · خطأ مراجعة».
   تُقرأ من hwTypes() نفسِها لا من قائمةٍ ثانيةٍ محفورةٍ هنا، فإن سمّت
   الإدارةُ واجباً باسمٍ آخر أو أضافت واجباً تبعه الفلترُ بلا تعديل. */
function musDutyKinds() {
  const list = hwTypes();
  return list.map(t => ({ k: String(t.k), h: String(t.h || t.k),
                          color: String(t.color || "") }));
}

window.musFilterSet = function (field, v) {
  const f = musFilter();
  f[field] = v || "";
  mount();
};

/* حفظ التأشير على الطالب */
function saveMark(st, key, kind) {
  if (!st) return;
  const u = (STATE && STATE.user) || {};
  const parts = String(key).split(":");
  const id = markId(st.id, key);
  if (!Array.isArray(DB.mushafMarks)) DB.mushafMarks = [];

  /* تأشيرُ يومٍ مضى لا يُعدَّل ولا يُزال بلا صلاحية «تعديل أخطاء المصحف
     السابقة» (editMarks) — كانت تُعرض في البطاقة ولا يقرؤها شيء (٤٣٢).
     والقاعدةُ على الخادم تفحص المفتاحَ نفسَه بتاريخ الخادم. */
  const prevMk = DB.mushafMarks.find(x => String(x.id) === id);
  if (prevMk && prevMk.date && String(prevMk.date) !== todayISO() &&
      u.role === "teacher" && !teacherCan("editMarks")) {
    showToast("تأشيرُ يومٍ مضى لا يُعدَّل — الصلاحيةُ غيرُ مفعَّلةٍ لحسابك", "warn");
    return;
  }

  if (!kind) {
    DB.mushafMarks = DB.mushafMarks.filter(x => String(x.id) !== id);
    persistDelete("mushafMarks", id);
    return;
  }

  const rec = {
    id: id, studentId: String(st.id), student: st.name || "",
    key: String(key), s: Number(parts[0]), a: Number(parts[1]), w: Number(parts[2]),
    kind: kind, date: attDate(),
    /* نوعُ الواجب الذي جرى التسميعُ عليه — به يُلوَّن الخطأ إن حدّدت
       الإدارةُ لوناً لركنه. يُوسَم متى فُتح المصحفُ من واجبٍ بعينه. */
    asgKind: (typeof MUSD !== "undefined" && MUSD.kind) ? String(MUSD.kind) : "",
    asgId:   (typeof MUSD !== "undefined" && MUSD.asgId) ? String(MUSD.asgId) : "",
    /* وسم الدورة: بدونه تختلط أخطاء فصلٍ بفصل، ولا تُفرز شهادةُ دورةٍ قديمة */
    termId: (activeTermId() || termOfDate(attDate())),   /* (٧١١) */
    complexId: st.complexId || "", mosqueId: st.mosqueId || "",
    by: u.email || "", ts: Date.now()
  };
  const i = DB.mushafMarks.findIndex(x => String(x.id) === id);
  if (i > -1) DB.mushafMarks[i] = rec; else DB.mushafMarks.push(rec);
  persistSet("mushafMarks", rec);
}

const MUSHAF_CACHE = {};        /* رقم الصفحة -> صفوف الآيات */
let MUSHAF_LOADING = 0;

function mushaf() {
  if (!STATE.mushaf) STATE.mushaf = { page: 1, marks: {}, mode: "نسيان" };
  if (!STATE.mushaf.mode) STATE.mushaf.mode = "نسيان";
  return STATE.mushaf;
}

function mushafLoad(n) {
  n = Math.min(604, Math.max(1, Number(n) || 1));
  if (MUSHAF_CACHE[n] || MUSHAF_LOADING === n) return;
  if (typeof window.Quran === "undefined") return;
  MUSHAF_LOADING = n;
  window.Quran.page(n)
    .then(rows => { MUSHAF_CACHE[n] = rows; MUSHAF_LOADING = 0; mount(); })
    .catch(e => { MUSHAF_LOADING = 0; console.warn("تعذّر تحميل الصفحة:", e); showToast("تعذّر تحميل الصفحة " + n, "warn"); });
}

function mushafGo(n) {
  const m = mushaf();
  m.page = Math.min(604, Math.max(1, Number(n) || 1));
  m.marks = {};                 /* التأشير خاص بكل صفحة */
  m.hl = "";                    /* تظليلُ آية البدء لصفحتها وحدها */
  mount();
}

window.mushafJump = function (v) { mushafGo(v); };

/* =========================================================================
   تقليبُ الورقة بالسحب — وبسهمَي لوحة المفاتيح
   -------------------------------------------------------------------------
   «وانا اقلب من بين الازرار»: الأزرارُ باقيةٌ كما هي ولم يُمسّ منها شيء،
   وإنّما أُضيف السحبُ إليها. واتجاهُه كاتجاه أزرار التنقّل نفسِها
   (← السابق · → التالي): سحبُ الإصبع يميناً يُقدّم الورقة كما تُقلَّب في
   المصحف المفتوح، ويساراً يُرجعها. وعلى الشاشة العريضة يتقدّم بورقتين
   لأنّ الفرشة ورقتان.

   وحدُّ السحب خمسةٌ وأربعون بكسلاً مع ميلٍ أفقيٍّ غالب: فالنقرةُ على
   الكلمة تبقى نقرةً تؤشّر، والتمريرُ الرأسيُّ يبقى تمريراً. وتُبتلع
   النقرةُ التي تعقب السحبَ مباشرةً لئلّا يُؤشَّر على كلمةٍ بلا قصد.
   ========================================================================= */
const MUSW = { x: 0, y: 0, t: 0, on: false, sw: 0 };

function musStep() {
  return (typeof window !== "undefined" && window.matchMedia &&
          !window.matchMedia("(max-width: 900px)").matches) ? 2 : 1;
}

/* +١ التالي · −١ السابق */
function musFlip(dir) {
  const to = mushaf().page + (dir > 0 ? 1 : -1) * musStep();
  if (to < 1 || to > 604) return;
  mushafGo(to);
}
window.musFlip = musFlip;

(function () {
  function spreadOf(e) {
    const t = e && e.target;
    return t && t.closest ? t.closest(".mus-spread") : null;
  }
  function inMushaf() {
    try {
      return !!(STATE && STATE.page === "mushaf") &&
             !document.querySelector("#modalRoot .modal");
    } catch (e) { return false; }
  }
  function start(e) {
    MUSW.on = false;
    if (!inMushaf() || !spreadOf(e)) return;
    const t = e.touches ? e.touches[0] : e;
    if (!t) return;
    MUSW.x = t.clientX; MUSW.y = t.clientY; MUSW.t = Date.now(); MUSW.on = true;
  }
  function end(e) {
    if (!MUSW.on) return;
    MUSW.on = false;
    const t = (e.changedTouches && e.changedTouches[0]) || e;
    if (!t) return;
    const dx = t.clientX - MUSW.x, dy = t.clientY - MUSW.y;
    if (Date.now() - MUSW.t > 900) return;        /* ضغطةٌ مطوَّلةٌ لا سحب */
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    MUSW.sw = Date.now();
    musFlip(dx > 0 ? 1 : -1);
  }
  try {
    document.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchend", end, { passive: true });
  } catch (e) { softFail("mushaf:814", e); }
  /* النقرةُ الناتجةُ عن السحب تُبتلع قبل أن تبلغ الكلمة */
  try {
    document.addEventListener("click", function (e) {
      if (!MUSW.sw || Date.now() - MUSW.sw > 400) return;
      if (!spreadOf(e)) return;
      e.stopPropagation(); e.preventDefault();
    }, true);
  } catch (e) { softFail("mushaf:822", e); }
  /* سهما لوحة المفاتيح — للحاسوب */
  try {
    document.addEventListener("keydown", function (e) {
      if (!inMushaf() || e.ctrlKey || e.altKey || e.metaKey) return;
      const a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName || "")) return;
      if (e.key === "ArrowRight") { musFlip(1); e.preventDefault(); }
      else if (e.key === "ArrowLeft") { musFlip(-1); e.preventDefault(); }
    });
  } catch (e) { softFail("mushaf:832", e); }
})();

/* الانتقال إلى أول صفحة في سورة */
/* =========================================================================
   فهرسُ السور — بدلاً من قائمةٍ منسدلةٍ بمئةٍ وأربعَ عشرةَ سطراً
   -------------------------------------------------------------------------
   كان اختيارُ السورة من <select> يفتح عموداً واحداً يُمرَّر فيه الطالبُ
   طويلاً ليبلغ «الناس»، ولا بحثَ فيه ولا جزءَ ولا رقمَ صفحة. هنا فهرسٌ
   يُفتح في بطاقة: بحثٌ بالاسم أو بالرقم، وتبويبُ «السور» و«الأجزاء»،
   وكلُّ سورةٍ بطاقةٌ فيها رقمُها واسمُها وعددُ آياتها وصفحتُها.

   ومواضعُ الأجزاء الثلاثين مستخرجةٌ من صفحات المصحف نفسِها التي في
   quran/pages (حقل j في كلّ آية) — لا من ذاكرةٍ ولا تقدير. */

/* [رقمُ الجزء، صفحتُه، سورتُه، آيتُه، اسمُ سورته] */
const QJUZ = [
  [1, 1, 1, 1, "الفاتحة"],
  [2, 22, 2, 142, "البقرة"],
  [3, 42, 2, 253, "البقرة"],
  [4, 62, 3, 93, "آل عمران"],
  [5, 82, 4, 24, "النساء"],
  [6, 102, 4, 148, "النساء"],
  [7, 121, 5, 82, "المائدة"],
  [8, 142, 6, 111, "الأنعام"],
  [9, 162, 7, 88, "الأعراف"],
  [10, 182, 8, 41, "الأنفال"],
  [11, 201, 9, 93, "التوبة"],
  [12, 222, 11, 6, "هود"],
  [13, 242, 12, 53, "يوسف"],
  [14, 262, 15, 1, "الحجر"],
  [15, 282, 17, 1, "الإسراء"],
  [16, 302, 18, 75, "الكهف"],
  [17, 322, 21, 1, "الأنبياء"],
  [18, 342, 23, 1, "المؤمنون"],
  [19, 362, 25, 21, "الفرقان"],
  [20, 382, 27, 56, "النمل"],
  [21, 402, 29, 46, "العنكبوت"],
  [22, 422, 33, 31, "الأحزاب"],
  [23, 442, 36, 28, "يس"],
  [24, 462, 39, 32, "الزمر"],
  [25, 482, 41, 47, "فصلت"],
  [26, 502, 46, 1, "الأحقاف"],
  [27, 522, 51, 31, "الذاريات"],
  [28, 542, 58, 1, "المجادلة"],
  [29, 562, 67, 1, "الملك"],
  [30, 582, 78, 1, "النبأ"]
];

const SIDX = { tab: "surah", q: "" };

/* تسويةُ النصّ للبحث: التشكيلُ والهمزاتُ و«ال» لا تمنع المطابقة */
function qNorm(s) {
  return String(s || "")
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "ا")
    .replace(/\u0649/g, "ي").replace(/\u0629/g, "ه")
    .replace(/^ال/, "").trim();
}

function sidxRows() {
  const q  = qNorm(SIDX.q);
  const qd = String(SIDX.q || "").replace(/[^0-9٠-٩]/g, "");
  const num = qd ? Number(qd.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))) : 0;

  if (SIDX.tab === "juz") {
    const list = QJUZ.filter(j => !SIDX.q ||
      (num && j[0] === num) || qNorm(j[4]).indexOf(q) > -1);
    if (!list.length) return `<div class="sidx-none">لا جزءَ بهذا الاسم أو الرقم</div>`;
    return `<div class="sidx-juz">${list.map(j => `<button type="button" class="sidx-jrow"
      onclick="window.sidxGoPage(${j[1]})">
      <span class="sidx-jnum">${toArabicDigits(j[0])}</span>
      <span class="sidx-jmid"><strong>الجزء ${toArabicDigits(j[0])}</strong>
        <small>يبدأ من ${esc(j[4])} ${toArabicDigits(j[3])}</small></span>
      <span class="sidx-jpg">صفحة ${toArabicDigits(j[1])}</span>
    </button>`).join("")}</div>`;
  }

  const all = (typeof QSURAHS !== "undefined" && QSURAHS) ? QSURAHS : [];
  const cur = ((mushaf() || {}).page) || 0;
  const here = all.filter(x => Number(x.p) <= Number(cur)).slice(-1)[0] || null;

  const list = all.filter(x => !SIDX.q ||
    (num && Number(x.i) === num) || qNorm(x.n).indexOf(q) > -1);
  if (!list.length) return `<div class="sidx-none">لا سورةَ بهذا الاسم أو الرقم</div>`;

  return `<div class="sidx-grid">${list.map(x => {
    const on = here && Number(here.i) === Number(x.i);
    return `<button type="button" class="sidx-card${on ? " on" : ""}"
      onclick="window.sidxGoSurah(${x.i})">
      <span class="sidx-n">${toArabicDigits(x.i)}</span>
      <strong class="sidx-nm">${esc(x.n)}</strong>
      <small class="sidx-meta">${toArabicDigits(x.a)} آية · ص ${toArabicDigits(x.p)}</small>
    </button>`;
  }).join("")}</div>`;
}

/* القائمةُ وحدَها تُعاد رسمَها عند البحث: إعادةُ البطاقة كلِّها تُفقد
   التركيزَ في حقل البحث فينقطع الكتابة. */
function sidxPaint() {
  const box = document.getElementById("sidxList");
  if (box) box.innerHTML = sidxRows();
  const tabs = document.querySelectorAll("#sidxTabs .sidx-tab");
  Array.prototype.forEach.call(tabs, function (b) {
    b.classList.toggle("on", b.dataset.k === SIDX.tab);
  });
}

window.sidxSearch = function (v) { SIDX.q = String(v || ""); sidxPaint(); };
window.sidxTab = function (k) { SIDX.tab = k === "juz" ? "juz" : "surah"; sidxPaint(); };
window.sidxGoSurah = function (i) {
  closeModal();
  if (typeof window.mushafSurah === "function") window.mushafSurah(i);
};
window.sidxGoPage = function (p) {
  closeModal();
  mushafGo(Number(p));
};

window.sidxOpen = function () {
  reciteLoadSurahs();
  SIDX.q = "";
  openModal("فهرس المصحف", "ابحث بالاسم أو بالرقم",
    `<div class="sidx">
      <div class="sidx-search">${ic("search", 16)}
        <input id="sidxQ" type="search" autocomplete="off"
          placeholder="اسمُ السورة أو رقمُها…" oninput="window.sidxSearch(this.value)">
      </div>
      <div class="sidx-tabs" id="sidxTabs">
        <button type="button" class="sidx-tab on" data-k="surah"
          onclick="window.sidxTab('surah')">السور</button>
        <button type="button" class="sidx-tab" data-k="juz"
          onclick="window.sidxTab('juz')">الأجزاء</button>
      </div>
      <div class="sidx-list" id="sidxList">${sidxRows()}</div>
    </div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
  try { setTimeout(function () {
    const e = document.getElementById("sidxQ"); if (e) e.focus();
    const on = document.querySelector("#sidxList .sidx-card.on");
    if (on && on.scrollIntoView) on.scrollIntoView({ block: "center" });
  }, 60); } catch (e) { softFail("sidxOpen", e); }
};

window.mushafSurah = function (id) {
  if (!QSURAHS) return;
  const s = QSURAHS.find(x => x.i === Number(id));
  if (s && s.p) mushafGo(s.p);
};

window.mushafMark = function (key) {
  /* وضعُ الاستماع يسبق التأشير: النقرةُ تُشغّل آيةَ الكلمة ولا تُغيّر
     علامةً. وبإغلاقه يعود التأشيرُ كما كان بلا فرق. */
  try {
    if (MUSA.on) {
      const p = String(arguments[0] || "").split(":");
      if (p.length >= 2) { window.qaAyahPlay(Number(p[0]), Number(p[1])); return; }
    }
  } catch (e) { softFail("mushafMark", e); }

  const m = mushaf();
  const st = mushafStudent();
  const u = (STATE && STATE.user) || {};

  /* الطالب وولي الأمر يقرآن مصحفهما ولا يعدّلانه */
  if (u.role === "student" || u.role === "parent") {
    showToast("هذا مصحفك التاريخي — التأشير من المعلم", "info");
    return;
  }
  if (!st) { showToast("اختر الطالب أولاً ليُحفظ التأشير في مصحفه", "warn"); return; }

  /* الضغط بنفس النوع يلغي التأشير، وبنوع آخر يبدّله */
  const kind = m.marks[key] === m.mode ? "" : m.mode;
  if (kind) m.marks[key] = kind; else delete m.marks[key];

  saveMark(st, key, kind);
  mount();
};

window.mushafMode = function (k) { mushaf().mode = k; mount(); };

function mushafClear() { mushaf().marks = {}; mount(); }

/* مواضعُ أرباع الأحزاب الـ٢٤٠: "سورة:آية" ← [الحزب، الربعُ داخله ١..٤].
   مستخرجةٌ من quran/pages في المشروع (حقلا h و q) لا من ذاكرةٍ ولا تقدير. */
const QRUB = {
  "1:1": [1, 1],
  "2:26": [1, 2],
  "2:44": [1, 3],
  "2:60": [1, 4],
  "2:75": [2, 1],
  "2:92": [2, 2],
  "2:106": [2, 3],
  "2:124": [2, 4],
  "2:142": [3, 1],
  "2:158": [3, 2],
  "2:177": [3, 3],
  "2:189": [3, 4],
  "2:203": [4, 1],
  "2:219": [4, 2],
  "2:233": [4, 3],
  "2:243": [4, 4],
  "2:253": [5, 1],
  "2:263": [5, 2],
  "2:272": [5, 3],
  "2:283": [5, 4],
  "3:15": [6, 1],
  "3:33": [6, 2],
  "3:52": [6, 3],
  "3:75": [6, 4],
  "3:93": [7, 1],
  "3:113": [7, 2],
  "3:133": [7, 3],
  "3:153": [7, 4],
  "3:171": [8, 1],
  "3:186": [8, 2],
  "4:1": [8, 3],
  "4:12": [8, 4],
  "4:24": [9, 1],
  "4:36": [9, 2],
  "4:58": [9, 3],
  "4:74": [9, 4],
  "4:88": [10, 1],
  "4:100": [10, 2],
  "4:114": [10, 3],
  "4:135": [10, 4],
  "4:148": [11, 1],
  "4:163": [11, 2],
  "5:1": [11, 3],
  "5:12": [11, 4],
  "5:27": [12, 1],
  "5:41": [12, 2],
  "5:51": [12, 3],
  "5:67": [12, 4],
  "5:82": [13, 1],
  "5:97": [13, 2],
  "5:109": [13, 3],
  "6:13": [13, 4],
  "6:36": [14, 1],
  "6:59": [14, 2],
  "6:74": [14, 3],
  "6:95": [14, 4],
  "6:111": [15, 1],
  "6:127": [15, 2],
  "6:141": [15, 3],
  "6:151": [15, 4],
  "7:1": [16, 1],
  "7:31": [16, 2],
  "7:47": [16, 3],
  "7:65": [16, 4],
  "7:88": [17, 1],
  "7:117": [17, 2],
  "7:142": [17, 3],
  "7:156": [17, 4],
  "7:171": [18, 1],
  "7:189": [18, 2],
  "8:1": [18, 3],
  "8:22": [18, 4],
  "8:41": [19, 1],
  "8:61": [19, 2],
  "9:1": [19, 3],
  "9:19": [19, 4],
  "9:34": [20, 1],
  "9:46": [20, 2],
  "9:60": [20, 3],
  "9:75": [20, 4],
  "9:93": [21, 1],
  "9:111": [21, 2],
  "9:122": [21, 3],
  "10:11": [21, 4],
  "10:26": [22, 1],
  "10:53": [22, 2],
  "10:71": [22, 3],
  "10:90": [22, 4],
  "11:6": [23, 1],
  "11:24": [23, 2],
  "11:41": [23, 3],
  "11:61": [23, 4],
  "11:84": [24, 1],
  "11:108": [24, 2],
  "12:7": [24, 3],
  "12:30": [24, 4],
  "12:53": [25, 1],
  "12:77": [25, 2],
  "12:101": [25, 3],
  "13:5": [25, 4],
  "13:19": [26, 1],
  "13:35": [26, 2],
  "14:10": [26, 3],
  "14:28": [26, 4],
  "15:1": [27, 1],
  "15:50": [27, 2],
  "16:1": [27, 3],
  "16:30": [27, 4],
  "16:51": [28, 1],
  "16:75": [28, 2],
  "16:90": [28, 3],
  "16:111": [28, 4],
  "17:1": [29, 1],
  "17:23": [29, 2],
  "17:50": [29, 3],
  "17:70": [29, 4],
  "17:99": [30, 1],
  "18:17": [30, 2],
  "18:32": [30, 3],
  "18:51": [30, 4],
  "18:75": [31, 1],
  "18:99": [31, 2],
  "19:22": [31, 3],
  "19:59": [31, 4],
  "20:1": [32, 1],
  "20:55": [32, 2],
  "20:83": [32, 3],
  "20:111": [32, 4],
  "21:1": [33, 1],
  "21:29": [33, 2],
  "21:51": [33, 3],
  "21:83": [33, 4],
  "22:1": [34, 1],
  "22:19": [34, 2],
  "22:38": [34, 3],
  "22:60": [34, 4],
  "23:1": [35, 1],
  "23:36": [35, 2],
  "23:75": [35, 3],
  "24:1": [35, 4],
  "24:21": [36, 1],
  "24:35": [36, 2],
  "24:53": [36, 3],
  "25:1": [36, 4],
  "25:21": [37, 1],
  "25:53": [37, 2],
  "26:1": [37, 3],
  "26:52": [37, 4],
  "26:111": [38, 1],
  "26:181": [38, 2],
  "27:1": [38, 3],
  "27:27": [38, 4],
  "27:56": [39, 1],
  "27:82": [39, 2],
  "28:12": [39, 3],
  "28:29": [39, 4],
  "28:51": [40, 1],
  "28:76": [40, 2],
  "29:1": [40, 3],
  "29:26": [40, 4],
  "29:46": [41, 1],
  "30:1": [41, 2],
  "30:31": [41, 3],
  "30:54": [41, 4],
  "31:22": [42, 1],
  "32:11": [42, 2],
  "33:1": [42, 3],
  "33:18": [42, 4],
  "33:31": [43, 1],
  "33:51": [43, 2],
  "33:60": [43, 3],
  "34:10": [43, 4],
  "34:24": [44, 1],
  "34:46": [44, 2],
  "35:15": [44, 3],
  "35:41": [44, 4],
  "36:28": [45, 1],
  "36:60": [45, 2],
  "37:22": [45, 3],
  "37:83": [45, 4],
  "37:145": [46, 1],
  "38:21": [46, 2],
  "38:52": [46, 3],
  "39:8": [46, 4],
  "39:32": [47, 1],
  "39:53": [47, 2],
  "40:1": [47, 3],
  "40:21": [47, 4],
  "40:41": [48, 1],
  "40:66": [48, 2],
  "41:9": [48, 3],
  "41:25": [48, 4],
  "41:47": [49, 1],
  "42:13": [49, 2],
  "42:27": [49, 3],
  "42:51": [49, 4],
  "43:24": [50, 1],
  "43:57": [50, 2],
  "44:17": [50, 3],
  "45:12": [50, 4],
  "46:1": [51, 1],
  "46:21": [51, 2],
  "47:10": [51, 3],
  "47:33": [51, 4],
  "48:18": [52, 1],
  "49:1": [52, 2],
  "49:14": [52, 3],
  "50:27": [52, 4],
  "51:31": [53, 1],
  "52:24": [53, 2],
  "53:26": [53, 3],
  "54:9": [53, 4],
  "55:1": [54, 1],
  "56:1": [54, 2],
  "56:75": [54, 3],
  "57:16": [54, 4],
  "58:1": [55, 1],
  "58:14": [55, 2],
  "59:11": [55, 3],
  "60:7": [55, 4],
  "62:1": [56, 1],
  "63:4": [56, 2],
  "65:1": [56, 3],
  "66:1": [56, 4],
  "67:1": [57, 1],
  "68:1": [57, 2],
  "69:1": [57, 3],
  "70:19": [57, 4],
  "72:1": [58, 1],
  "73:20": [58, 2],
  "75:1": [58, 3],
  "76:19": [58, 4],
  "78:1": [59, 1],
  "80:1": [59, 2],
  "82:1": [59, 3],
  "84:1": [59, 4],
  "87:1": [60, 1],
  "90:1": [60, 2],
  "94:1": [60, 3],
  "100:9": [60, 4]
};

/* =========================================================================
   تفضيلاتُ القراءة في المصحف
   -------------------------------------------------------------------------
   كانت الصفحةُ تُرسم بشكلٍ واحدٍ لا يملك القارئُ منه شيئاً. هنا تفضيلاتٌ
   تُحفظ في جهازه (localStorage) كالسمة تماماً — لا في Firestore: هي شأنُ
   جهازِه لا بياناتِ النظام، ولا مجموعةَ جديدةَ ولا قاعدةَ تُمسّ.

   وما لم يُبنَ بعدُ لنقصِ بياناتٍ في المشروع — التفسيرُ ومعاني الغريب
   وتعريفُ السورة والقرّاءُ — لم يُوضع له زرٌّ ميّت. */
const MUSP_DEFAULTS = { orn: true, thick: false, size: 21, top: true, marks: true };

function muspCfg() {
  let v = {};
  try { v = JSON.parse(localStorage.getItem("mus_prefs") || "{}") || {}; } catch (e) { softFail("muspCfg", e); }
  const out = Object.assign({}, MUSP_DEFAULTS, v);
  out.size = Math.max(16, Math.min(34, Number(out.size) || MUSP_DEFAULTS.size));
  return out;
}
window.muspSet = function (k, v) {
  const c = muspCfg();
  c[k] = v;
  try { localStorage.setItem("mus_prefs", JSON.stringify(c)); } catch (e) { softFail("muspSet", e); }
  mount();
};
window.muspSize = function (d) {
  const c = muspCfg();
  window.muspSet("size", Math.max(16, Math.min(34, (Number(c.size) || 21) + Number(d))));
};
window.muspReset = function () {
  try { localStorage.removeItem("mus_prefs"); } catch (e) { softFail("muspReset", e); }
  showToast("أُعيدت التفضيلاتُ إلى أصلها", "success");
  mount();
};

/* صفُّ مفتاحٍ في لوحة التفضيلات */
function muspRow(k, h, d) {
  const on = !!muspCfg()[k];
  return `<label class="msp-row">
    <span class="msp-t"><strong>${esc(h)}</strong>${d ? `<small>${esc(d)}</small>` : ""}</span>
    <span class="sy-sw"><input type="checkbox"${on ? " checked" : ""}
      onchange="window.muspSet('${jsAttr(k)}', this.checked)"><span></span></span>
  </label>`;
}

window.muspOpen = function () {
  const c = muspCfg();
  const dark = (document.documentElement.getAttribute("data-theme") === "dark");
  openModal("التفضيلات", "ما تختاره يُحفظ في هذا الجهاز",
    `<div class="msp">
      ${muspRow("orn",   "إطار الصفحة المزخرف", "الزخرفةُ حول النصّ")}
      ${muspRow("thick", "نصٌّ قرآنيٌّ سميك",    "خطٌّ أثقلُ أوضحُ في الشمس")}
      ${muspRow("top",   "رأسُ الصفحة",          "اسمُ السورة والجزء أعلى الورقة")}
      ${muspRow("marks", "علاماتُ الأحزاب",      "الحزبُ وأرباعُه في حاشية الصفحة")}
      <div class="msp-row">
        <span class="msp-t"><strong>حجم الخطّ</strong><small>${
          toArabicDigits(c.size)} نقطة</small></span>
        <span class="msp-size">
          <button type="button" onclick="window.muspSize(-1)">−</button>
          <button type="button" onclick="window.muspSize(1)">+</button>
        </span>
      </div>
      <label class="msp-row">
        <span class="msp-t"><strong>وضعُ القراءة الليليّة</strong>
          <small>يسري على التطبيق كلِّه</small></span>
        <span class="sy-sw"><input type="checkbox"${dark ? " checked" : ""}
          onchange="window.musNight(this.checked)"><span></span></span>
      </label>
    </div>`,
    `<button class="btn btn-ghost" onclick="window.muspReset()">${
      ic("refresh", 15)} إعادة الضبط</button>
     <button class="btn btn-primary" data-action="close-modal">تمّ</button>`);
};

/* الوضعُ الليليُّ من المصحف — السمةُ نفسُها التي في التطبيق لا سمةٌ ثانية */
window.musNight = function (on) {
  try {
    const t = on ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", t);
    localStorage.setItem("mirath_theme", t);
  } catch (e) { softFail("musNight", e); }
};

/* =========================================================================
   تكبيرُ المصحف — ملءَ الشاشة
   -------------------------------------------------------------------------
   طلبُ ملء الشاشة يُوجَّه إلى جذرِ الصفحة لا إلى الورقة نفسِها: الورقةُ
   يُعاد رسمُها عند التأشير والتنقّل، ولو كان الطلبُ عليها لخرجنا من ملء
   الشاشة مع كلّ إعادةِ رسم. وإلى جانبه صنفٌ على اللفافة يُثبّتها على
   الشاشة كلِّها، فيعمل التكبيرُ حتى في متصفّحٍ يمنع واجهةَ ملء الشاشة.
   ويُعاد ضبطُ الأسطر بعد التغيير لأنّ عرضَ العمود تبدّل.
   ========================================================================= */
let MUS_FS = false;

function musFullSync() {
  try {
    const b = document.querySelector(".mus-bfull");
    if (!b) return;
    b.innerHTML = ic(MUS_FS ? "shrink" : "expand", 20);
    b.setAttribute("title", MUS_FS ? "إنهاء التكبير" : "تكبير المصحف ملءَ الشاشة");
    b.classList.toggle("on", MUS_FS);
  } catch (e) { softFail("musFullSync", e); }
}

window.musFull = function (on) {
  MUS_FS = (on == null) ? !MUS_FS : !!on;
  try {
    const w = document.querySelector(".mus-page-wrap");
    if (w) w.classList.toggle("mus-fs", MUS_FS);
    document.documentElement.classList.toggle("mus-fs-on", MUS_FS);
  } catch (e) { softFail("musFull", e); }
  try {
    const el = document.documentElement;
    if (MUS_FS) {
      const rq = el.requestFullscreen || el.webkitRequestFullscreen;
      if (rq) { const p = rq.call(el); if (p && p.catch) p.catch(function () {}); }
    } else if (document.fullscreenElement || document.webkitFullscreenElement) {
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) { const p = ex.call(document); if (p && p.catch) p.catch(function () {}); }
    }
  } catch (e) { softFail("musFull", e); }
  musFullSync();
  /* مساري الرسم كلاهما: ورقةُ خطوط الصفحات (qv2Fit) والورقةُ القائمة (musFit) */
  try {
    requestAnimationFrame(function () {
      try { qv2Fit(); } catch (e) { softFail("musFull", e); }
      try { musFit(); } catch (e) { softFail("musFull", e); }
    });
  } catch (e) { softFail("musFull", e); }
};

/* خروجُ المستخدم بمفتاح Escape: تُرفع آثارُ التكبير ولا يبقى الصنفُ معلّقاً */
(function () {
  const sync = function () {
    const real = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (!real && MUS_FS) window.musFull(false);
  };
  try { document.addEventListener("fullscreenchange", sync); } catch (e) { softFail("mushaf:1396", e); }
  try { document.addEventListener("webkitfullscreenchange", sync); } catch (e) { softFail("mushaf:1397", e); }
})();

/* فتحُ لوحةِ الاستماع وإغلاقُها من زرّ التشغيل في الشريط السفليّ */
window.musaPanel = function () {
  MUSA.panel = !(MUSA.panel || MUSA.on);
  if (!MUSA.panel && MUSA.on) window.musaToggleOn();
  else mount();
};

/* =========================================================================
   تفسيرُ الآية ومعاني كلماتها
   -------------------------------------------------------------------------
   لا نصَّ تفسيرٍ في المشروع، فيُجلب عند الطلب من واجهة Quran.com العامّة
   (api.quran.com/api/v4) — بطلبٍ صريحٍ منك باختيار «خدمةٍ خارجيّة».

   والعنوانُ ورقمُ التفسير في إعدادات الإدارة لا في الشيفرة: إن غيّرت
   الخدمةُ ترقيمَها، أو أردتَ تفسيراً آخر، فالضبطُ من هناك بلا رقعة.
   ولا يُحفظ شيءٌ من التفسير في قاعدتك: يُجلب ويُعرض ويُنسى. */
const TAFSIR_DEFAULT = {
  on: true,
  name: "التفسير الميسّر",
  /* {key} = «سورة:آية» · {id} = رقم التفسير في الخدمة */
  url: "https://api.quran.com/api/v4/quran/tafsirs/{id}?verse_key={key}",
  id: 16,
  /* معاني الكلمات: التفسيرُ المختصرُ لكلمات الآية في الخدمة نفسِها */
  wordsUrl: "https://api.quran.com/api/v4/verses/by_key/{key}?words=true&word_fields=text_uthmani&translation_fields=text&language=ar",
  credit: "المصدر: Quran.com"
};

function tafsirCfg() {
  const s = (DB.settings || {}).tafsir;
  const out = Object.assign({}, TAFSIR_DEFAULT);
  if (s && typeof s === "object") Object.keys(out).forEach(k => {
    if (s[k] !== undefined && s[k] !== "") out[k] = s[k];
  });
  return out;
}

const TAF = { key: "", text: "", state: "" };

function tafsirStrip(h) {
  try {
    const d = document.createElement("div");
    d.innerHTML = String(h || "");
    return (d.textContent || "").replace(/\s+/g, " ").trim();
  } catch (e) { return String(h || ""); }
}

window.musAyahOpen = function (sv, av) {
  const key = String(sv) + ":" + String(av);
  const c = tafsirCfg();
  const rows = MUSHAF_CACHE[mushaf().page] || [];
  const v = rows.find(x => String(x.s) === String(sv) && String(x.a) === String(av));
  const txt = v ? v.w.join(" ") : "";
  const nm = surahName(sv);

  TAF.key = key; TAF.state = c.on ? "load" : "off"; TAF.text = "";

  openModal(esc(nm || "الآية") + " " + toArabicDigits(av), "",
    `<div class="taf">
      <div class="taf-ayah" dir="rtl">${esc(txt)}</div>
      <div class="taf-h">${esc(c.name)}</div>
      <div class="taf-body" id="tafBody">${c.on
        ? `<div class="taf-wait">${ic("refresh", 15)} جارٍ جلب التفسير…</div>`
        : `<div class="taf-wait">التفسيرُ موقوفٌ من إعدادات الإدارة.</div>`}</div>
      ${c.credit ? `<div class="taf-src">${esc(c.credit)}</div>` : ""}
    </div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);

  if (!c.on) return;
  const url = String(c.url).replace("{id}", String(c.id)).replace("{key}", key);
  fetch(url, { headers: { "Accept": "application/json" } })
    .then(r => r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status)))
    .then(j => {
      const t = j && j.tafsir ? j.tafsir.text
              : (j && j.tafsirs && j.tafsirs[0] ? j.tafsirs[0].text : "");
      const box = document.getElementById("tafBody");
      if (!box) return;
      const clean = tafsirStrip(t);
      box.innerHTML = clean
        ? `<p dir="rtl">${esc(clean)}</p>`
        : `<div class="taf-wait">لم تُرجع الخدمةُ تفسيراً لهذه الآية.</div>`;
    })
    .catch(e => {
      const box = document.getElementById("tafBody");
      if (box) box.innerHTML = `<div class="taf-err">${ic("alert", 15)}
        تعذّر جلبُ التفسير — تأكّد من الاتصال، أو راجع عنوانَ الخدمة في
        الإعدادات. <small>${esc(String(e && e.message || e))}</small></div>`;
    });
};

/* =========================================================================
   توزيعُ أسطر المصحف المدنيّ
   -------------------------------------------------------------------------
   كان النصُّ يتدفّق ويُبرَّر فتختلف نهاياتُ الأسطر عن المصحف المطبوع، فلا
   يستقيم للحافظ ما حفظه بالصفحة. هنا تُرسم الصفحةُ خمسةَ عشرَ سطراً كما
   في مصحف المدينة، وكلُّ سطرٍ يُبرَّر إلى عرض الورقة.

   وملفُّ المواضع quran/lines.json مشتقٌّ من بياناتِ صفٍّ مفتوحةِ المصدر
   (QCF v4 · رخصة MIT)، وطُوبقت على نصّ المشروع نفسِه فطابقت ٦١٦٦ آيةً من
   ٦٢٣٦ حرفاً بحرف، والباقي آياتٌ تنقسم بين صفحتين وتُجلب صفحتُها الثانية
   عند الحاجة. والنصُّ المعروضُ نصُّ المشروع لا نصٌّ مستورد. */
/* QLINES · QLINES_WAIT خارجَ النطاق الخاصّ (أعلاه): حالةٌ مشتركةٌ تُقرأ وتُسند من خارج الملف */

function qlinesLoad() {
  if (QLINES || QLINES_WAIT) return;
  QLINES_WAIT = true;
  fetch("quran/lines.json")
    .then(r => r.ok ? r.json() : null)
    .then(j => { QLINES = j || {}; QLINES_WAIT = false; mount(); })
    .catch(() => { QLINES = {}; QLINES_WAIT = false; });
}

/* كلماتُ الصفحة مفهرسةً بـ«سورة:آية» — ومعها الصفحةُ المجاورة للآيات
   التي تنقسم بين ورقتين. */
function musWordIndex(n) {
  const out = {};
  [n - 1, n, n + 1].forEach(p => {
    (MUSHAF_CACHE[p] || []).forEach(v => {
      const k = v.s + ":" + v.a;
      if (!out[k]) out[k] = { s: v.s, a: v.a, w: [] };
      out[k].w = out[k].w.concat(v.w);
    });
  });
  return out;
}

/* رسم صفحة واحدة داخل الفرشة — تُستعمل لليمنى واليسرى معاً */
const QNAME = ["", "الحزب", "ربع الحزب", "نصف الحزب", "ثلاثة أرباع الحزب"];

/* ترتيبُ الجزء كما يُكتب في رأس الورقة: «الجزء الرابع» لا «الجزء ٤» */
const JUZ_ORD = ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس",
  "السابع", "الثامن", "التاسع", "العاشر", "الحادي عشر", "الثاني عشر",
  "الثالث عشر", "الرابع عشر", "الخامس عشر", "السادس عشر", "السابع عشر",
  "الثامن عشر", "التاسع عشر", "العشرون", "الحادي والعشرون", "الثاني والعشرون",
  "الثالث والعشرون", "الرابع والعشرون", "الخامس والعشرون", "السادس والعشرون",
  "السابع والعشرون", "الثامن والعشرون", "التاسع والعشرون", "الثلاثون"];
function juzOrd(j) {
  const n = Number(j) || 0;
  return JUZ_ORD[n] || (n ? toArabicDigits(n) : "—");
}

/* =========================================================================
   السطرُ الواحدُ في الورقة سطرٌ واحدٌ على الشاشة
   -------------------------------------------------------------------------
   المواصفات: «يكون نفسَ ترتيب آيات مصحف المدينة». ومواضعُ الأسطر كانت
   صحيحةً في quran/lines.json، لكنّ السطرَ كان يُبرَّر بـ text-align:justify
   فإن ضاق العمودُ عن طوله انكسر إلى سطرين على الشاشة — فيرى الطالبُ
   ثلاثين سطراً حيث في ورقته خمسةَ عشر، ويختلّ ما حفظه بالصفحة.

   فصار السطرُ nowrap ويُقاس بعد الرسم: إن قصُر وُزّع فراغُه على مواضع
   الكلمات كما يفعل التبرير، وإن طال ضُمّ أفقياً كما يُضَمّ في الطبع.
   والقياسُ بـ Range لأنّ scrollWidth لعنصرٍ كتليٍّ لا ينزل عن عرض الصندوق.
   ========================================================================= */
function musLineW(ln) {
  try {
    const r = document.createRange();
    r.selectNodeContents(ln);
    return r.getBoundingClientRect().width;
  } catch (e) { return ln.scrollWidth || 0; }
}

function musFit(root) {
  const host = root && root.querySelectorAll ? root : document;
  const boxes = host.querySelectorAll(".mus-lines");
  if (!boxes.length) return;

  /* التضييقُ والتوسيعُ الأفقيُّ للحروف — كالكشيدة في الطبع، والفراغُ بين
     الكلمات آخرُ ما يُلجأ إليه لا أوّلُه.
     MIN_S هدفٌ لا حدٌّ: يُقاس عليه الخطُّ، فإن بقي سطرٌ أعرضَ من الورقة
     ضُيِّق دونه — فالخروجُ عن الورقة لا يُحتمل. و MAX_S حدٌّ قاطعٌ للتوسيع.
     وما عجز عنه التوسيعُ يُوزَّع فراغاً بسقفٍ، وما زاد تُرك السطرُ قصيراً
     ولا يُمطّ — فالمطُّ أقبحُ من القِصَر. */
  const MIN_S = 0.90, MAX_S = 1.12, WS_CAP = 0.22;

  boxes.forEach(box => {
    const C = box.clientWidth;
    if (!C) return;
    const lines = [].slice.call(box.querySelectorAll(".mus-line"));
    if (!lines.length) return;

    const base = Math.max(9, Number(box.getAttribute("data-size")) || 21);
    box.style.fontSize = base + "px";
    lines.forEach(ln => { ln.style.wordSpacing = ""; ln.style.transform = ""; });

    if (box.classList.contains("mus-first")) return;   /* الفاتحةُ متوسّطة */

    /* الأسطرُ التي تُقاس: ما عدا سطورَ الختام القصيرة */
    const meas = lines.filter(ln => !ln.classList.contains("mus-short"));
    let wide = 0;
    meas.forEach(ln => { const w = musLineW(ln); if (w > wide) wide = w; });
    if (!wide) return;

    /* أكبرُ خطٍّ يسع أعرضَ سطرٍ بعد تضييقه إلى حدّه — فيكبُر الخطُّ
       ويقلّ الفراغ معاً، بدل تصغيره حتى يسع أعرضَ سطرٍ بلا تضييق. */
    /* وكان الخطُّ لا يكبُر فوق مقاس التفضيلات، فعلى الشاشة العريضة يقصُر
       كلُّ سطرٍ عن الورقة ويُملأ فراغاً بين الكلمات. الورقةُ المطبوعةُ يملأ
       السطرُ عرضَها، فيكبُر الخطُّ هنا حتى يملأه (بسقفٍ يمنع الشطط). */
    const f = Math.min(2.2, (C / (wide * MIN_S)));
    const size = Math.max(8.5, base * f);
    box.style.fontSize = size.toFixed(2) + "px";

    lines.forEach(ln => {
      if (ln.classList.contains("mus-short")) return;
      /* القياسُ بعد التحويل لا قبله: Range يُرجع إحداثياتِ الشاشة، فعرضُه
         يحمل مقياسَ السطر أصلاً. ولذلك يُقاس أوّلاً بلا تحويل، ثمّ يُقاس
         المرسومُ ويُقارَن بعرض الورقة مباشرةً. */
      const w0 = musLineW(ln);
      if (!w0) return;
      /* أقصرُ من نصف الورقة: سطرُ ختامٍ — يُتوسَّط ولا يُمطّ */
      if (w0 < C * 0.55) { ln.classList.add("mus-short"); return; }

      let sc = Math.min(MAX_S, C / w0);      /* بلا حدٍّ أدنى: يسع دائماً */
      if (Math.abs(sc - 1) > 0.002) ln.style.transform = "scaleX(" + sc.toFixed(4) + ")";

      /* ما بقي بعد التوسيع يُوزَّع على مواضع الكلمات بسقف. والمباعدةُ
         تُضرب في مقياس السطر، فتُقسَّم عليه هنا. */
      const gaps = Math.max(1,
        ln.querySelectorAll(".mus-w, .mus-num, .mus-hizb").length - 1);
      const cap = WS_CAP * size;
      /* المباعدةُ تُضاف على أساس السطر في التنسيق (سالبٌ يضيّق فراغ الأميريّ)
         لا تحلّ محلّه — وإلّا عاد الفراغُ واسعاً في السطر الذي تُضاف إليه. */
      let ws0 = 0;
      try { ws0 = parseFloat(getComputedStyle(ln).wordSpacing) || 0; } catch (e) { softFail("musFit", e); }
      let w1 = musLineW(ln);
      if (C - w1 > 0.5) {
        let ws = Math.min(cap, (C - w1) / (gaps * sc));
        ln.style.wordSpacing = (ws0 + ws).toFixed(3) + "px";
        w1 = musLineW(ln);
        if (ws < cap - 0.01 && C - w1 > 0.5) {
          ws = Math.min(cap, ws + (C - w1) / (gaps * sc));
          ln.style.wordSpacing = (ws0 + ws).toFixed(3) + "px";
          w1 = musLineW(ln);
        }
      }
      /* ضمانٌ أخير: ما تجاوز الورقةَ يُضيَّق إلى عرضها بالضبط، فلا يخرج
         حرفٌ عن الإطار ولا يظهر تمريرٌ أفقيّ. */
      if (w1 > C + 0.5) {
        sc = sc * (C / w1);
        ln.style.transform = "scaleX(" + sc.toFixed(4) + ")";
      }
    });
  });
}
window.musFit = musFit;

/* القياسُ يتغيّر بتغيّر العرض وبوصول الخطّ: الأمِيريّ يُحمَّل بعد الرسم
   فتتبدّل أعراضُ الكلمات، ولو لم يُعَد الضبطُ بقيت الأسطرُ على قياس خطٍّ
   احتياطيّ. */
(function () {
  let t = 0;
  const again = () => { clearTimeout(t); t = setTimeout(() => musFit(), 80); };
  try { window.addEventListener("resize", again); } catch (e) { softFail("mushaf:1650", e); }
  try { window.addEventListener("orientationchange", again); } catch (e) { softFail("mushaf:1651", e); }
  try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(again); } catch (e) { softFail("mushaf:1652", e); }
})();

/* =========================================================================
   خطوطُ صفحات مجمع الملك فهد (QPC V2) — مسارُ الرسم المطابق للورقة
   -------------------------------------------------------------------------
   الأسطرُ كانت تُرسم بالأميريّ، وعرضُ السطر الطبيعيّ به يتفاوت ربعاً بين
   أسطر الصفحة الواحدة، فكان musFit يمطّ ويضغط ويباعد ولا يستقيم السطر.
   هنا تُرسم كلُّ كلمةٍ بحرفها في خطّ صفحتها، فيمتلئ السطرُ بطبيعته.

   ورموزُ الكلمات تُجلب من الدالة quranPage (وسيطٌ إلى Quran Foundation)
   وتُحفظ عند المستخدم أسبوعاً على الأكثر كما تشترط شروطُهم، والخطُّ من
   مستودعهم الرسميّ. ولا يتغيّر شيءٌ ممّا يُحفظ: كلُّ كلمةٍ span يحمل
   data-k نفسَه «سورة:آية:كلمة» — فالتأشيرُ والصوتُ والتفسيرُ كما هي.

   وأيُّ صفحةٍ لا تطابق فيها كلماتُ المصدر نصَّ المشروع وأسطرَه كلمةً
   كلمة، أو تعذّر جلبُها أو خطُّها، تُرسم بالمسار القائم كما كانت.
   ========================================================================= */
const QV2 = { data: {}, wait: {}, fail: {}, font: {}, bad: {}, size: 0 };
const QV2_TTL = 7 * 24 * 3600 * 1000;
const QV2_FONT = n => "https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p" + n + ".woff2";

function qv2Remount() {
  try { if (STATE && STATE.page === "mushaf") mount(); } catch (e) { softFail("qv2Remount", e); }
}

function qv2Font(n) {
  if (QV2.font[n]) return;
  if (typeof FontFace === "undefined" || !document.fonts) { QV2.font[n] = "fail"; return; }
  QV2.font[n] = "wait";
  try {
    const ff = new FontFace("qpc-p" + n, "url(" + QV2_FONT(n) + ") format('woff2')", { display: "block" });
    ff.load()
      .then(f => { document.fonts.add(f); QV2.font[n] = "ok"; qv2Remount(); })
      .catch(e => { QV2.font[n] = "fail"; console.warn("المصحف: تعذّر تحميل خطّ الصفحة " + n, e); });
  } catch (e) { QV2.font[n] = "fail"; }
}

function qv2Load(n) {
  if (QV2.data[n] || QV2.wait[n] || QV2.fail[n]) { if (QV2.data[n]) qv2Font(n); return; }
  /* المحفوظُ عند المستخدم — لا يُستعمل بعد أسبوع */
  try {
    const raw = localStorage.getItem("qv2:" + n);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && Array.isArray(o.w) && o.t && Date.now() - o.t < QV2_TTL) {
        QV2.data[n] = o.w; qv2Font(n); return;
      }
      localStorage.removeItem("qv2:" + n);
    }
  } catch (e) { softFail("qv2Load", e); }
  
  QV2.wait[n] = 1;
  spCallFn("quranPage", { page: n })
    .then(r => {
      const w = r && Array.isArray(r.w) ? r.w : null;
      if (!w || !w.length) throw new Error("لا كلمات");
      QV2.data[n] = w;
      try { localStorage.setItem("qv2:" + n, JSON.stringify({ t: Date.now(), w: w })); } catch (e) { softFail("qv2Load", e); }
      qv2Font(n);
    })
    .catch(e => {
      QV2.fail[n] = 1; console.warn("المصحف: تعذّر جلب الصفحة " + n + " بخطّها", e);
      /* كان الرجوعُ إلى الخطّ الاحتياطيّ صامتاً (٤٤٠): يُقال مرّةً في الجلسة،
         والنصُّ نفسُه لا يتغيّر — هو من quran/ في الحالين. */
      try {
        if (!sessionStorage.getItem("zat.qv2Note")) {
          sessionStorage.setItem("zat.qv2Note", "1");
          showToast("يُعرض المصحف بالخطّ الاحتياطيّ — تعذّر جلب خطّ الصفحات", "info");
        }
      } catch (x) { softFail("qv2Load", x); }
    })
    .then(() => { QV2.wait[n] = 0; });
}

/* مطابقةُ كلمات المصدر بأسطر المشروع كلمةً كلمة. ما لم يطابق لا يُرسم به */
function qv2Layout(n, L, idx) {
  if (QV2.bad[n]) return null;
  const W = QV2.data[n];
  const bad = why => {
    QV2.bad[n] = why;
    console.warn("المصحف: الصفحة " + n + " تُعرض بالخطّ الاحتياطيّ — " + why);
    return null;
  };
  const byLine = {};
  W.forEach(w => { (byLine[w.l] = byLine[w.l] || []).push(w); });
  const nums = Object.keys(byLine).map(Number).sort((a, b) => a - b);
  const textSlots = [];
  L.forEach((x, i) => { if (x[0] !== "h" && x[0] !== "b") textSlots.push(i); });
  if (nums.length !== textSlots.length) return bad("عددُ الأسطر " + nums.length + " لا " + textSlots.length);

  const slots = {};
  for (let k = 0; k < nums.length; k++) {
    const api = byLine[nums[k]];
    const ln = L[textSlots[k]];
    const exp = [];
    (ln[1] || []).forEach(sg => { for (let p = sg[2]; p <= sg[3]; p++) exp.push(sg[0] + ":" + sg[1] + ":" + p); });
    const got = api.filter(w => w.t === "w").map(w => w.s + ":" + w.a + ":" + w.p);
    if (exp.join("|") !== got.join("|")) return bad("كلماتُ السطر " + (k + 1));
    for (let i = 0; i < api.length; i++) {
      const w = api[i];
      if (!w.c) return bad("رمزٌ فارغ " + w.s + ":" + w.a);
      const sv = idx[w.s + ":" + w.a];
      if (!sv) {                      /* صفحةٌ مجاورةٌ لم تُحمَّل بعد — لا حكمَ قبلها */
        mushafLoad(w.s === ((MUSHAF_CACHE[n] || [])[0] || {}).s ? n - 1 : n + 1);
        return null;
      }
      if (w.t === "w" && w.p > sv.w.length) return bad("كلمةٌ زائدة " + w.s + ":" + w.a);
      /* علامةُ الآية: آخرُ كلمةٍ قبلها آخرُ كلمات الآية في المشروع */
      if (w.t === "e") {
        const prev = W.filter(x => x.t === "w" && x.s === w.s && x.a === w.a);
        const last = prev.length ? prev[prev.length - 1].p : 0;
        if (last !== sv.w.length) return bad("عددُ كلمات " + w.s + ":" + w.a);
      }
    }
    slots[textSlots[k]] = api;
  }
  return slots;
}

/* ضبطُ الصفحة: خطٌّ واحدٌ يسع أعرضَ سطرٍ، ثمّ يُوزَّع الباقي القليلُ بين
   الكلمات. والأسطرُ القصيرة (ختامُ سورة) تُتوسَّط ولا تُمطّ. */
function qv2Fit(root) {
  const host = root && root.querySelectorAll ? root : document;
  const boxes = [].slice.call(host.querySelectorAll(".qv-lines"));
  if (!boxes.length) return;
  const REF = 40;
  const plan = [];
  boxes.forEach(box => {
    const C = box.clientWidth;
    if (!C) return;
    const lines = [].slice.call(box.querySelectorAll(".qv-line.qv-t"));
    box.style.fontSize = REF + "px";
    lines.forEach(ln => { ln.classList.remove("qv-j", "qv-c"); });
    const ws = lines.map(musLineW);
    const wide = Math.max.apply(null, ws.concat([0]));
    if (!wide) return;
    plan.push({ box, C, lines, ws, wide, size: REF * (C / wide) * 0.995, first: box.classList.contains("qv-first") });
  });
  /* الورقتان المتقابلتان بخطٍّ واحد — أصغرُ ما تحتاجه إحداهما */
  const normal = plan.filter(x => !x.first).map(x => x.size);
  const common = normal.length ? Math.min.apply(null, normal) : 0;
  if (common) QV2.size = common;
  plan.forEach(x => {
    /* الفاتحةُ وأوّلُ البقرة أسطرُها قصيرةٌ في الوسط — بخطّ الصفحات العاديّة */
    const size = x.first ? Math.min(x.size, QV2.size || x.size * 0.7) : common;
    x.box.style.fontSize = size.toFixed(2) + "px";
    /* ارتفاعُ الصفّ من عرض الورقة: نسبةُ مساحة النصّ في المطبوع ١٥ صفّاً
       إلى عرضٍ واحدٍ ≈ ١٫٥٨ — فلا يطول الوجهُ ولا يقصُر بتغيّر الخطّ */
    x.box.style.setProperty("--qv-row", Math.max(x.C * 0.105, size * 1.7).toFixed(2) + "px");
    x.lines.forEach((ln, i) => {
      ln.classList.add(!x.first && x.ws[i] >= x.wide * 0.8 ? "qv-j" : "qv-c");
    });
  });
}
window.qv2Fit = qv2Fit;

(function () {
  let t = 0;
  const again = () => { clearTimeout(t); t = setTimeout(() => qv2Fit(), 80); };
  try { window.addEventListener("resize", again); } catch (e) { softFail("mushaf:1812", e); }
  try { window.addEventListener("orientationchange", again); } catch (e) { softFail("mushaf:1813", e); }
})();

/* =========================================================================
   المصحف المدنيّ ١٤٤١هـ بخطوط صفحاته (QCF4) — الطبقةُ المطابقة للمطبوع
   -------------------------------------------------------------------------
   «لا تعيد رسم صفحات المصحف بـ CSS» — فهنا لا يُوزِّع المتصفّحُ شيئاً:
   كلُّ كلمةٍ حرفٌ واحدٌ في خطّ صفحتها، ومواضعُها وأسطرُها كما في المطبوع.

   التخطيطُ في quran/qcf4.json: لكلّ صفحةٍ خمسةَ عشرَ سطراً، ولكلّ عنصرٍ
   رمزُه. مصدرُه MohamadHajjRabee/quran-qcf4 وبياناتُه برخصة MIT.
   والخطوطُ لا تُنسخ إلى المشروع — رخصتُها تمنع إعادةَ التوزيع — بل
   تُحمَّل من مستودعها عبر jsDelivr، كما يُفعل بالتلاوات.

   ولا يُكتب هنا حرفٌ من نصّ القرآن: الكلماتُ من quran/pages كما هي،
   وسطورُها من quran/lines.json. وأيُّ صفحةٍ لا يُطابق تخطيطُها عددَ
   كلماتها في المشروع تُرسم بالمسار القائم ويُسجَّل السبب.

   وعقدُ الكلمة لم يتغيّر: span يحمل data-k «سورة:آية:كلمة» وonclick
   نفسَه — فالتأشيرُ والصوتُ والتفسيرُ تعمل كما كانت.
   ========================================================================= */
const Q4 = { d: null, wait: false, fail: false, font: {}, bad: {}, try: {}, wn: {} };
const Q4_TRIES = 3;                 /* انقطاعةٌ عابرةٌ لا تُسقط الخطَّ للأبد */
const Q4_KIND = { w: "w", e: "e", q: "q", j: "j" };

function q4Remount() {
  try { if (STATE && STATE.page === "mushaf") mount(); } catch (e) { softFail("q4Remount", e); }
}

function q4Load() {
  if (Q4.d || Q4.wait || Q4.fail) return;
  Q4.wait = true;
  fetch("quran/qcf4.json")
    .then(r => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
    .then(o => {
      if (!o || !o.p || !Array.isArray(o.f) || !o.cdn) throw new Error("بنيةٌ غيرُ متوقّعة");
      Q4.d = o; q4Remount();
    })
    .catch(e => { Q4.fail = true; console.warn("المصحف: تعذّر تحميل تخطيط الصفحات", e); })
    .then(() => { Q4.wait = false; });
}

/* خطُّ الصفحة يُحمَّل عند الحاجة، ثمّ تُعاد الورقةُ لتُرسم به */
function q4Font(stem) {
  const st = Q4.font[stem];
  if (st === "ok" || st === "wait") return st;
  if (st === "fail" && (Q4.try[stem] || 0) >= Q4_TRIES) return "fail";
  if (typeof FontFace === "undefined" || !document.fonts) { Q4.font[stem] = "fail"; return "fail"; }
  Q4.font[stem] = "wait";
  Q4.try[stem] = (Q4.try[stem] || 0) + 1;
  try {
    const ff = new FontFace("q4-" + stem,
      "url(" + Q4.d.cdn + stem + ".woff2) format('woff2')", { display: "block" });
    ff.load()
      .then(f => { document.fonts.add(f); Q4.font[stem] = "ok"; q4Remount(); })
      .catch(e => {
        Q4.font[stem] = "fail";
        console.warn("المصحف: تعذّر خطُّ " + stem +
          " (محاولة " + Q4.try[stem] + " من " + Q4_TRIES + ")", e);
      });
  } catch (e) { Q4.font[stem] = "fail"; }
  return Q4.font[stem];
}

/* فكُّ سلسلة الصفحة: أسطرٌ، كلُّ سطرٍ عناصرُه { t, c, f } */
function q4Decode(n) {
  const row = Q4.d.p[String(n)];
  if (!row) return null;
  const i1 = row.indexOf(";"), i2 = row.indexOf(";", i1 + 1);
  if (i1 < 0 || i2 < 0) return null;
  const pf = Q4.d.f[Number(row.slice(0, i1))];
  const qb = Q4.d.f[Q4.d.qb], bs = Q4.d.f[Q4.d.bs];
  let prev = Number(row.slice(i1 + 1, i2)) - 1;
  return row.slice(i2 + 1).split("|").map(line => {
    if (!line) return [];
    return line.split(",").map(it => {
      const t = it[0], rest = it.slice(1);
      if (t === "h") return { t: "h", c: 61695 + parseInt(rest, 36), f: qb };
      if (t === "b") return { t: "b", c: parseInt(rest, 36), f: bs };
      prev += rest ? parseInt(rest, 36) : 1;
      return { t: Q4_KIND[t] || "x", c: prev, f: pf };
    });
  });
}

function q4Glyph(c) { return String.fromCharCode(c); }

/* =========================================================================
   عنوانُ السورة والبسملة — حرفان مفردان في خطَّيهما
   -------------------------------------------------------------------------
   عرضُهما الطبيعيُّ لا علاقةَ له بمقاس سطر النصّ: فإن تُركا على مقاسه
   خرجا عن الورقة فظهرا شريطين ممدودين لا يُقرأ منهما اسمٌ، أو صغُرا حتى
   يضيع الاسم. فيُقاسان هنا ويُضبط مقاسُهما ليشغلا من عرض الورقة ما
   يشغلانه في المطبوع: العنوانُ يملؤه تقريباً، والبسملةُ نحوَ نصفِه.
   ========================================================================= */
const Q4_BAN = 0.34, Q4_REF = 40;
const Q4_BAN_H = 0.66;          /* اسمُ السورة لا يتجاوز صفَّه ارتفاعاً */
/* والبسملةُ مقاسُها في التنسيق — رسمٌ لا حرف، فلا تحتاج قياساً */

function q4FitBanner(root) {
  const host = root && root.querySelectorAll ? root : document;
  [].slice.call(host.querySelectorAll(".qv-lines")).forEach(function (box) {
    const C = box.clientWidth;
    if (!C) return;
    let row = 0;
    try { row = parseFloat(getComputedStyle(box).getPropertyValue("--qv-row")) || 0; } catch (e) { softFail("q4FitBanner", e); }
    [[".qv-h .qv-ban", Q4_BAN, Q4_BAN_H]].forEach(function (p) {
      const e = box.querySelector(p[0]);
      if (!e) return;
      e.style.fontSize = Q4_REF + "px";
      let w = 0;
      try {
        const r = document.createRange(); r.selectNodeContents(e);
        w = r.getBoundingClientRect().width;
      } catch (x) { w = e.getBoundingClientRect().width; }
      if (!w) { e.style.fontSize = ""; return; }
      let size = Q4_REF * (C * p[1] / w);
      /* سقفٌ بالارتفاع: حرفُ الاسم عريضُ الرسم، فلو ضُبط بالعرض وحدَه
         طال على صفّه وركب ما تحته. */
      if (p[2] && row) size = Math.min(size, row * p[2]);
      e.style.fontSize = Math.max(8, size).toFixed(2) + "px";
    });
  });
}

function q4Fit(root) {
  try { qv2Fit(root); } catch (e) { softFail("q4Fit", e); }
  try { q4FitBanner(root); } catch (e) { softFail("q4Fit", e); }
}
window.q4Fit = q4Fit;

/* العرضُ يتغيّر فيتغيّر مقاسُهما معه */
(function () {
  let t = 0;
  const again = () => { clearTimeout(t); t = setTimeout(function () { q4FitBanner(); }, 90); };
  try { window.addEventListener("resize", again); } catch (e) { softFail("mushaf:1948", e); }
  try { window.addEventListener("orientationchange", again); } catch (e) { softFail("mushaf:1949", e); }
  try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(again); } catch (e) { softFail("mushaf:1950", e); }
})();

/* (٧٦١) رأسُ صفحة المصحف فوق الإطار: الجزءُ وسورةُ أوّل الصفحة (إن طُلب الرأس P.top).
   كان منسوخاً في الخطوط الثلاثة (q4Sheet · qv2Sheet · mushafSheet) */
function musPageTop(P, first, sName) {
  return P.top ? `<div class="mus-ptop">
      <span>الجزء ${esc(juzOrd(first.j))}</span>
      <span>سُورَةُ ${esc(sName(first.s))}</span>
    </div>` : "";
}

/* الورقةُ بخطوط صفحتها — أو "" ليُرسم ما بعدَها */
function q4Sheet(n, L, idx, wordHTML, first, P, sName) {
  if (Q4.fail || Q4.bad[n]) return "";
  if (!Q4.d) { q4Load(); return ""; }
  const rows = q4Decode(n);
  const bad = why => {
    Q4.bad[n] = why;
    console.warn("المصحف: الصفحة " + n + " تُعرض بالمسار القائم — " + why);
    return "";
  };
  if (!rows) return bad("لا تخطيطَ لها");
  if (rows.length !== L.length) return bad("أسطرٌ " + rows.length + " لا " + L.length);

  /* الخطوطُ المطلوبة. خطُّ الصفحة والبسملةِ شرطٌ لا بدّ منه، أمّا خطُّ
     عناوين السور (QBSML) فإن تعذّر كُتب اسمُ السورة نصّاً ولم تُحجب
     الورقةُ كلُّها — فالاسمُ يظهر على كلّ حال. */
  const stems = {};
  rows.forEach(r => r.forEach(x => {
    if (x.t === "h" || x.t === "b") return;      /* العنوانُ والبسملةُ لهما مخرجٌ آخر */
    stems[x.f] = 1;
  }));
  let ready = true;
  Object.keys(stems).forEach(s => { if (q4Font(s) !== "ok") ready = false; });
  if (!ready) return "";                     /* ريثما يصل الخطّ */
  const qbStem = Q4.d.f[Q4.d.qb];
  const qbOk = q4Font(qbStem) === "ok";

  let cur = null;                            /* آخرُ آيةٍ مرّت — لعلامة الآية */
  const linesHTML = [];
  for (let li = 0; li < L.length; li++) {
    const ln = L[li], items = rows[li];

    if (ln[0] === "h") {
      if (items.length !== 1 || items[0].t !== "h") return bad("عنوانُ السطر " + (li + 1));
      const nm = esc(sName(ln[1]) || ln[1]);
      linesHTML.push(qbOk
        ? `<div class="qv-line qv-h"><div class="mus-surah"
            ><span class="qv-ban" style="font-family:'q4-${esc(items[0].f)}'"
              title="سُورَةُ ${nm}">${q4Glyph(items[0].c)}</span></div></div>`
        : `<div class="qv-line qv-h"><div class="mus-surah qv-txt"
            ><span>سُورَةُ ${nm}</span></div></div>`);
      continue;
    }
    if (ln[0] === "b") {
      if (items.length !== 1 || items[0].t !== "b") return bad("بسملةُ السطر " + (li + 1));
      /* البسملةُ رسمُها من المصحف المطبوع لا حرفٌ من خطّ الصفحة: فهي
         واحدةٌ في الصفحات كلِّها مهما تعثّر خطٌّ أو اختلف متصفّح، وتأخذ
         لونَ النصّ فتصلح في الوضعين النهاريّ والليليّ. */
      linesHTML.push(`<div class="qv-line qv-b"><span class="mus-basmala qv-bsm"
        role="img" aria-label="بسم الله الرحمن الرحيم"
        title="بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ"></span></div>`);
      continue;
    }

    /* كلماتُ السطر كما يحدّدها المشروع — هي المرجع، لا المصدر */
    const want = [];
    (ln[1] || []).forEach(sg => {
      for (let p = sg[2]; p <= sg[3]; p++) want.push({ s: sg[0], a: sg[1], p: p });
    });
    if (items.filter(x => x.t === "w").length !== want.length) {
      return bad("كلماتُ السطر " + (li + 1));
    }

    let wi = 0, html = "";
    for (let k = 0; k < items.length; k++) {
      const x = items[k];
      if (x.t === "w") {
        const w = want[wi++];
        const sv = idx[w.s + ":" + w.a];
        if (!sv) {
          /* آيةٌ من صفحةٍ مجاورةٍ لم تُحمَّل بعد: تُطلب الجارتان معاً —
             mushafLoad يحمّل واحدةً في المرّة ويُعيد الرسم، فتصل الثانية
             في الدورة التالية. وإن لم تصل بعد محاولاتٍ فالمسارُ القائم. */
          Q4.wn[n] = (Q4.wn[n] || 0) + 1;
          if (Q4.wn[n] > 8) return bad("آيةٌ من صفحةٍ مجاورةٍ لم تصل: " + w.s + ":" + w.a);
          mushafLoad(n - 1); mushafLoad(n + 1);
          return "";
        }
        if (w.p > sv.w.length) return bad("كلمةٌ زائدة " + w.s + ":" + w.a);
        cur = w;
        html += wordHTML(sv, w.p - 1, q4Glyph(x.c));
      } else if (x.t === "e") {
        if (!cur) return bad("علامةُ آيةٍ بلا آية");
        const hl = ((mushaf().hl === cur.s + ":" + cur.a))
          ? " mus-hl" : "";
        html += `<span class="mus-num qv-end tap${hl}" title="تفسير الآية"
          onclick="window.musAyahOpen(${cur.s},${cur.a})">${q4Glyph(x.c)}</span>`;
      } else {
        /* علامةُ الربع أو السجدة — حرفٌ من الخطّ لا يُؤشَّر عليه */
        html += `<span class="qv-x${x.t === "j" ? " qv-sajda" : ""}"${
          x.t === "j" ? ' title="موضعُ سجدة"' : ""}>${q4Glyph(x.c)}</span>`;
      }
    }
    linesHTML.push(`<div class="qv-line qv-t">${html}</div>`);
  }

  try { requestAnimationFrame(function () { q4Fit(); }); } catch (e) { softFail("q4Sheet", e); }

  const pf = Q4.d.f[Number(String(Q4.d.p[String(n)]).split(";")[0])];
  return `<div class="mus-page">
    ${musPageTop(P, first, sName)}
    <div class="mus-orn${P.orn ? "" : " plain"}">
      <div class="mus-inner">
        <div class="mus-text qv-lines${P.thick ? " thick" : ""}${n <= 2 ? " qv-first" : ""}"
          dir="rtl" style="font-family:'q4-${esc(pf)}'">${linesHTML.join("")}</div>
      </div>
    </div>
    <div class="mus-pfoot">${toArabicDigits(n)}</div>
  </div>`;
}

/* الورقةُ بخطّ صفحتها — أو "" ليُرسم المسارُ القائم */
function qv2Sheet(n, L, idx, wordHTML, first, P, sName) {
  qv2Load(n);
  if (!QV2.data[n] || QV2.font[n] !== "ok") return "";
  const lay = qv2Layout(n, L, idx);
  if (!lay) return "";
  const m = mushaf();

  const linesHTML = L.map((ln, li) => {
    if (ln[0] === "h") {
      return `<div class="qv-line qv-h"><div class="mus-surah"><span>سُورَةُ ${esc(sName(ln[1]) || ln[1])}</span></div></div>`;
    }
    if (ln[0] === "b") {
      return `<div class="qv-line qv-b"><span class="mus-basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span></div>`;
    }
    const h = (lay[li] || []).map(w => {
      if (w.t === "w") return wordHTML(idx[w.s + ":" + w.a], w.p - 1, esc(w.c));
      if (w.t === "e") {
        const hl = m.hl && m.hl === w.s + ":" + w.a ? " mus-hl" : "";
        return `<span class="mus-num qv-end tap${hl}" title="تفسير الآية"
          onclick="window.musAyahOpen(${w.s},${w.a})">${esc(w.c)}</span>`;
      }
      return `<span class="qv-x">${esc(w.c)}</span>`;
    }).join("");
    return `<div class="qv-line qv-t">${h}</div>`;
  }).join("");

  try { requestAnimationFrame(function () { qv2Fit(); }); } catch (e) { softFail("qv2Sheet", e); }

  return `<div class="mus-page">
    ${musPageTop(P, first, sName)}
    <div class="mus-orn${P.orn ? "" : " plain"}">
      <div class="mus-inner">
        <div class="mus-text qv-lines${P.thick ? " thick" : ""}${n <= 2 ? " qv-first" : ""}"
          dir="rtl" style="font-family:'qpc-p${n}'">${linesHTML}</div>
      </div>
    </div>
    <div class="mus-pfoot">${toArabicDigits(n)}</div>
  </div>`;
}

/* علامةُ الوقف في آخر الكلمة (ۖ ۗ ۚ ۛ …) — الأميريُّ يرسمها بين ١٫٣٢
   و١٫٧٦ من الخطّ فوق السطر، فتقع في فراغ السطر السابق وتُقرأ كأنها تحت
   كلمةٍ أخرى (كـ«ج» تحت علامة الربع). لا تُحذف — هي من رسم المصحف —
   بل تُفصل في عنصرٍ يُنزَّل إلى موضعها فوق آخر كلمتها كما في المطبوع.
   والنصُّ المحفوظ والبحثُ والتفسير لا يمسّها شيء: هذا عرضٌ فقط. */
function musWaqfHTML(w) {
  const raw = String(w == null ? "" : w);
  const mw = raw.match(/[\u06D6-\u06DC]+$/);
  if (!mw || mw[0].length === raw.length) return esc(raw);
  return esc(raw.slice(0, -mw[0].length)) +
    `<span class="mus-waqf">\u00A0${esc(mw[0])}</span>`;
}

function mushafSheet(n) {
  const rows = MUSHAF_CACHE[n];
  const m = mushaf();
  const sName = id => (QSURAHS ? (QSURAHS.find(x => x.i === Number(id)) || {}).n || "" : "");

  if (!rows) {
    mushafLoad(n);
    return `<div class="mus-page"><div class="mus-orn"><div class="mus-inner">
      <div class="mus-loading">جارٍ تحميل الصفحة ${toArabicDigits(n)}…</div>
    </div></div></div>`;
  }

  const first = rows[0] || {};
  const P = muspCfg();
  qlinesLoad();

  /* الكلمةُ الواحدة: لونُها من تأشير الأخطاء كما كان، ومفتاحُها لم يتغيّر */
  /* inner: ما يُعرض داخل الكلمة — حرفُها في خطّ الصفحة متى رُسمت به */
  const wordHTML = (sv, i, inner) => {
    const key = sv.s + ":" + sv.a + ":" + i;
    const k = m.marks[key];
    const cls = k ? " marked " + musMark(k).cls : "";
    const dk = k ? (m.dkind || {})[key] : "";
    const dc = dk ? musDutyColor(dk) : "";
    const sty = dc ? ` style="background:${esc(dc)}"` : "";
    const ttl = k ? ` title="${esc(musMark(k).h + (dk && MUSD.name && String(MUSD.kind) === String(dk)
      ? " — " + MUSD.name : ""))}"` : "";
    return `<span class="mus-w${cls}" data-k="${esc(key)}"${ttl}${sty} onclick="window.mushafMark('${key}')">${
      inner != null ? inner : musWaqfHTML(sv.w[i])}</span>`;
  };

  /* المسارُ المطابقُ للمصحف المطبوع متى وصل ملفُّ الأسطر */
  const L = QLINES && QLINES[String(n)];
  if (L && L.length) return musLinedSheet(n, L, wordHTML, first, P, sName, m);

  /* وإلى أن يصل ملفُّ الأسطر: التدفّقُ كما كان — لا شاشةَ فارغة */
  let body = "", lastSurah = null;


  rows.forEach(v => {
    if (v.ss || v.s !== lastSurah) {
      body += `<div class="mus-surah"><span>سُورَةُ ${esc(sName(v.s) || v.s)}</span></div>`;
      if (v.ss && v.s !== 1 && v.s !== 9) {
        body += `<div class="mus-basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>`;
      }
      lastSurah = v.s;
    }
    /* الكلمةُ نفسُها في المسار المطابق (wordHTML) — والداخلُ نصُّها المهرَّب كما كان (٧٦٢).
       ولونُ الخطأ بحسب نوع الواجب متى حدّدته الإدارةُ لركنه، وإلّا فلونُ نوع الخطأ كما هو. */
    const words = v.w.map((w, i) => wordHTML(v, i, esc(w))).join(" ");
    /* علامةُ الربع/الحزب قبل الآية التي يبدأ عندها. وموضعُها من جدولٍ
       مستخرجٍ من صفحات المشروع نفسِها (حقلا h و q)، لا من المقارنة داخل
       الصفحة — فالربعُ الذي يبدأ بأوّل آيةٍ في الورقة كان يسقط. */
    if (P.marks) {
      const rb = QRUB[v.s + ":" + v.a];
      if (rb) {
        const h = rb[1] === 1 ? "الحزب " + toArabicDigits(rb[0]) : QNAME[rb[1]];
        body += `<span class="mus-hizb" title="${esc(h)}">${esc(h)}</span>`;
      }
    }

    const hl = m.hl && m.hl === v.s + ":" + v.a ? " mus-hl" : "";
    body += `<span class="mus-ayah${hl}">${words} <span class="mus-num tap"
      title="تفسير الآية" onclick="window.musAyahOpen(${v.s},${v.a})">${
      toArabicDigits(v.a)}</span></span> `;
  });

  return `<div class="mus-page">
    <div class="mus-orn${P.orn ? "" : " plain"}">
      <div class="mus-inner">
        ${P.top ? `<div class="mus-head">
          <span>${esc(sName(first.s))}</span>
          <span>الجزء ${toArabicDigits(first.j || "—")}</span>
        </div>` : ""}
        <div class="mus-text${P.thick ? " thick" : ""}" dir="rtl"
          style="font-size:${Number(P.size) || 21}px">${body}</div>
        <div class="mus-pagenum">${toArabicDigits(n)}</div>
      </div>
    </div>
  </div>`;
}

/* جزءٌ من mushafSheet — مستخرَجٌ بلا تغيير (٧٦٢) */
function musLinedSheet(n, L, wordHTML, first, P, sName, m) {
  const idx = musWordIndex(n);
  /* بخطّ الصفحة متى وصلت كلماتُها وخطُّها وطابقت — وإلّا فالمسارُ القائم.
     الترتيب: تخطيطُ المصحف المدنيّ (QCF4) أوّلاً فهو محليٌّ لا يحتاج
     دالّةَ سحابة، ثمّ مسارُ QPC V2، ثمّ الرسمُ القائم. */
  const q4 = q4Sheet(n, L, idx, wordHTML, first, P, sName);
  if (q4) return q4;
  const qv = qv2Sheet(n, L, idx, wordHTML, first, P, sName);
  if (qv) return qv;
  /* موضعُ آخر سطرٍ فيه كلام — ما بعده ليس سطرَ نصّ */
  let lastTextIdx = -1;
  L.forEach((x, i) => { if (x[0] !== "h" && x[0] !== "b") lastTextIdx = i; });
  const linesHTML = L.map((ln, li) => {
    const last = li === lastTextIdx;
    let wc = 0;
    if (ln[0] !== "h" && ln[0] !== "b") {
      (ln[1] || []).forEach(sg => { wc += Math.max(0, Number(sg[3]) - Number(sg[2]) + 1); });
    }
    if (ln[0] === "h") {
      return `<div class="mus-surah"><span>سُورَةُ ${esc(sName(ln[1]) || ln[1])}</span></div>`;
    }
    if (ln[0] === "b") {
      return `<div class="mus-basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>`;
    }
    let html = "";
    (ln[1] || []).forEach(seg => {
      const sv = idx[seg[0] + ":" + seg[1]];
      if (!sv) { mushafLoad(seg[0] === (first.s || 0) ? n - 1 : n + 1); return; }
      const rb = P.marks ? QRUB[seg[0] + ":" + seg[1]] : null;
      if (rb && seg[2] === 1) {
        const h = rb[1] === 1 ? "الحزب " + toArabicDigits(rb[0]) : QNAME[rb[1]];
        /* في الورقة المطبوعة علامةُ الحزب نجمةٌ صغيرةٌ لا كلمةٌ في
           صدر السطر — والكلمةُ كانت تُطيل السطرَ فيُضَمّ ما بعدها. */
        html += `<span class="mus-hizb" title="${esc(h)}">۞</span> `;
      }
      for (let p = seg[2]; p <= seg[3] && p <= sv.w.length; p++) {
        html += wordHTML(sv, p - 1) + " ";
      }
      /* رقمُ الآية عند آخر كلمةٍ منها */
      if (seg[3] >= sv.w.length) {
        const hl = m.hl && m.hl === seg[0] + ":" + seg[1] ? " mus-hl" : "";
        html += `<span class="mus-num tap${hl}" title="تفسير الآية"
          onclick="window.musAyahOpen(${seg[0]},${seg[1]})">${
          toArabicDigits(seg[1])}</span> `;
      }
    });
    /* سطرُ الصفحة الأخيرُ إن قصُر لا يُمطّ: في المصحف المطبوع يُتوسَّط،
       وتمطيطُه يباعد بين كلماته الثلاث أو الأربع عرضَ الورقة كلَّه.
       والفراغُ الأخيرُ يُقصّ لأنّ القياسَ في musFit يحسبه عرضاً. */
    return `<div class="mus-line${wc > 0 && wc <= 5 && last ? " mus-short" : ""}">${
      html.replace(/\s+$/, "")}</div>`;
  }).join("");

  /* الضبطُ بعد الرسم لا قبله: يُجدوَل هنا فيقع بعد وضع الورقة في
     الصفحة مهما كان مَن استدعى الرسم. */
  try { requestAnimationFrame(function () { musFit(); }); } catch (e) { softFail("mushafSheet", e); }

  /* الرأسُ فوق الإطار والرقمُ تحته — هكذا هما في المصحف المطبوع،
     وكانا داخل الإطار. */
  return `<div class="mus-page">
    ${musPageTop(P, first, sName)}
    <div class="mus-orn${P.orn ? "" : " plain"}">
      <div class="mus-inner">
        <div class="mus-text mus-lines${P.thick ? " thick" : ""}${
          n === 1 ? " mus-first" : ""}" dir="rtl"
          data-size="${Number(P.size) || 21}"
          style="font-size:${Number(P.size) || 21}px">${linesHTML}</div>
      </div>
    </div>
    <div class="mus-pfoot">${toArabicDigits(n)}</div>
  </div>`;
}

function mushafPage() {
  reciteLoadSurahs();
  const m = mushaf();
  const n = m.page;
  const u = (STATE && STATE.user) || {};
  const isReader = u.role === "student" || u.role === "parent";

  /* المصحف المعروض هو مصحف الطالب المختار — تُقرأ علاماته المحفوظة */
  const musSt = mushafStudent();
  try { musLiveSync(musSt ? musSt.id : ""); } catch (e) { softFail("mushafPage", e); }
  m.marks = musSt ? studentMarks(musSt) : (isReader ? {} : m.marks);
  /* نوعُ الواجب لكلّ علامة — ليُلوَّن الخطأُ بلون ركنه حين تحدّده الإدارة */
  m.dkind = musSt ? studentMarkDuty(musSt) : {};

  /* الفرشة: الصفحة اليمنى هي الأقدم رقماً لأن القراءة من اليمين لليسار،
     تماماً كالمصحف الورقي المفتوح. الشاشات الضيقة تعرض صفحة واحدة. */
  const wide = !(typeof window !== "undefined" && window.matchMedia &&
                 window.matchMedia("(max-width: 900px)").matches);
  const right = n;
  const left  = wide && n < 604 ? n + 1 : 0;

  if (typeof window.Quran === "undefined") {
    return `<div class="page">${pageHead("المصحف التفاعلي", "")}
      <div class="card"><div class="muted" style="padding:40px;text-align:center">
        محرّك القرآن غير محمَّل (quran.js).</div></div></div>`;
  }

  const marks = Object.keys(m.marks).length;
  const countOf = k => Object.keys(m.marks).filter(x => m.marks[x] === k).length;

  const step = wide ? 2 : 1;
  const juz = (MUSHAF_CACHE[n] && MUSHAF_CACHE[n][0] && MUSHAF_CACHE[n][0].j) || "—";

  /* اسمُ السورة التي تبدأ هذه الصفحةُ أو ما قبلَها — يُكتب على زرّ الفهرس */
  const curSurahName = (typeof QSURAHS !== "undefined" && QSURAHS)
    ? ((QSURAHS.filter(x => Number(x.p) <= Number(n)).slice(-1)[0] || {}).n || "")
    : "";

  /* ---- الشريط العلوي ---- */
  const top = musTopHtml(curSurahName, n, juz);

  /* ---- شريطُ الاستماع بالآية ----
     انتقل من فوقِ الفرشة إلى داخلِ شريطِ القارئ السفليّ (readBar أدناه)،
     يفتحه زرُّ التشغيل فيه: «وعايز اخلي الصوتيات ايضا بداخلها».
     ولم يُحذف منه شيء — القارئُ والتكرارُ و«من أول الصفحة» والإيقافُ كما هي. */
  const audBar = ((MUSA.panel || MUSA.on))
    ? musaBar() : "";

  /* ---- الفرشة ---- */
  /* =======================================================================
     ترتيبُ الورقتين — الأقدمُ رقماً على اليمين
     -----------------------------------------------------------------------
     الفرشةُ شبكةٌ (grid) في سياقٍ من اليمين لليسار، فأوّلُ عنصرٍ فيها يقع
     في العمود الأيمن. وكان يُرسم left (وهو n+1) أوّلاً، فتقع الصفحةُ
     الأحدثُ رقماً يميناً والأقدمُ يساراً — عكسَ المصحف المطبوع: فتُفتح
     الصفحةُ الأولى فتظهر «البقرة» يميناً و«الفاتحة» يساراً.
     ======================================================================= */
  const spread = `<div class="mus-spread ${left ? "two" : "one"}">
    ${mushafSheet(right)}
    ${left ? mushafSheet(left) : ""}
  </div>`;

  /* ---- التنقّل ---- */
  const navBar = musNavHtml(n, step, left, right);

  /* ---- اختيار الطالب (للمعلم) والفلاتر الزمنية ---- */
  const studs = isReader ? [] : cur("students");
  const picker = musPickerHtml(isReader, studs, musSt);

  /* فلاتر المراجعة الذكية — نص الوثيقة */
  const f = musFilter();
  const since30 = (() => { const d = new Date(); d.setDate(d.getDate() - 30);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); })();
  const since7 = (() => { const d = new Date(); d.setDate(d.getDate() - 7);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); })();

  /* «عرض الأخطاء» صار بأنواع الواجبات التي ضبطتها الإدارةُ وحدَها —
     خطأ حفظ · خطأ تثبيت · خطأ مراجعة — بأسمائها وألوانها كما سمّتها.
     وأزرارُ أنواع الخطأ (نسي الآية · التشكيل · التجويد · أداء متميّز)
     رُفعت من هذا الصفّ بطلبٍ صريح، وحلّت أنواعُ الواجبات محلَّها.
     ومنطقُ الفلترة بنوع الخطأ (f.kind) باقٍ في studentMarks لم يُحذف،
     وشريطُ التأشير أدناه لا يزال يعرض الأنواعَ الأربعةَ للتأشير بها. */
  /* وهذا الصفُّ للقارئ وحدَه — الطالبِ ووليِّ أمره: «أريد أن أزيل تعريفاتِ
     الألوان من المعلّم ونخلّيها عند الطالب فقط».
     المعلّمُ يؤشّر ويقرأ تأشيرَه في حينه، فالتعريفاتُ والفلاترُ عنده حشوٌ
     فوق شريط التأشير الذي تحتها وفيه الأنواعُ نفسُها بألوانها. والطالبُ
     لا يؤشّر، فهذه نافذتُه الوحيدةُ إلى معنى الألوان في مصحفه.
     ولا يُفقَد شيء: منطقُ الفلترة باقٍ في studentMarks، وشريطُ التأشير
     وإحصاءُ مواضع الضعف عند المعلّم بحالهما. */
  const dutyKinds = musDutyKinds();
  const filters = musFiltersHtml(isReader, f, dutyKinds, since30, since7);

  /* ألوان اللوحة تُحقن متغيّراتٍ فيقرؤها التنسيق بلا تكرار */
  const colorVars = musColorVars();

  /* ---- شريط أدوات التأشير ---- */
  const tools = musToolsHtml(isReader, marks, m, countOf);

  /* إحصاء الأخطاء في مصحف الطالب كاملاً لا في الصفحة وحدها */
  const allMarks = musSt ? studentMarks(musSt) : m.marks;
  const totalOf = k => Object.keys(allMarks).filter(x => allMarks[x] === k).length;
  const stats = musStatsHtml(allMarks, isReader, totalOf);

  /* شريطُ الواجب: فُتح المصحفُ من واجبٍ بعينه، فمنه يُعتمد تسميعُه */
  const dutyBar = musDutyBarHtml();

  /* شريطُ القارئ السفليّ: التفضيلاتُ والوضعُ الليليُّ والفهرسُ ورقمُ الصفحة
     وزرُّ الاستماع وزرُّ البحث وزرُّ التكبير ملءَ الشاشة. ولوحةُ الاستماع
     تُفتح فوقَه من زرّ التشغيل، فالصوتياتُ داخلَ الشريط لا في سطرٍ مستقلّ. */
  const readBar = musReadBarHtml(audBar, n);

  return `${colorVars}<div class="page mus-page-wrap${MUS_FS ? " mus-fs" : ""}">
    ${top}
    ${dutyBar}
    ${picker}
    ${filters}
    ${spread}
    ${navBar}
    ${Object.keys(Q4.font).some(k => Q4.font[k] === "ok")
      ? `<div class="qv-credit">خطُّ المصحف المدنيّ (١٤٤١هـ) بخطّ عثمان طه —
          <a href="https://qurancomplex.gov.sa/" target="_blank" rel="noopener"
            >مجمّع الملك فهد لطباعة المصحف الشريف</a></div>`
      : Object.keys(QV2.font).some(k => QV2.font[k] === "ok")
      ? `<div class="qv-credit">خطوط المصحف مقدَّمة من
          <a href="https://quran.foundation/" target="_blank" rel="noopener">Quran Foundation</a></div>` : ""}
    ${readBar}
    ${tools}
    ${stats}
  </div>`;
}

/* جزءٌ من mushafPage — مستخرَجٌ بلا تغيير (٧٦٢) */
function musReadBarHtml(audBar, n) {
  return `<div class="mus-barwrap${MUSA.on ? " aud" : ""}">
    ${audBar}
    <div class="mus-bar">
      <button type="button" class="mus-bbtn" title="التفضيلات"
        onclick="window.muspOpen()">${ic("settings", 20)}</button>
      <button type="button" class="mus-bbtn" title="الوضع الليليّ"
        onclick="window.musNight(document.documentElement.getAttribute('data-theme') !== 'dark')"
        >${ic("eye", 20)}</button>
      <button type="button" class="mus-bbtn mus-bpage" title="فهرس المصحف"
        onclick="window.sidxOpen()">${ic("book", 20)}
        <b>${toArabicDigits(n)}</b></button>
      ${stuAppOn("show.audio") ? `<button type="button" class="mus-bbtn mus-baud${
        MUSA.on ? " on" : ""}" title="${MUSA.on ? "إغلاق الاستماع" : "الاستماع بالآية"}"
        onclick="window.musaPanel()">${ic(MUSA.on ? "pause" : "play", 20)}</button>` : ""}
      <button type="button" class="mus-bbtn" title="ابحث عن سورة"
        onclick="window.sidxOpen()">${ic("search", 20)}</button>
      <button type="button" class="mus-bbtn mus-bfull${MUS_FS ? " on" : ""}"
        title="${MUS_FS ? "إنهاء التكبير" : "تكبير المصحف ملءَ الشاشة"}"
        onclick="window.musFull()">${ic(MUS_FS ? "shrink" : "expand", 20)}</button>
    </div>
  </div>`;
}

/* جزءٌ من mushafPage — مستخرَجٌ بلا تغيير (٧٦٢) */
function musDutyBarHtml() {
  return (function () {
    if (typeof MUSD === "undefined" || !MUSD.asgId) return "";
    const a = tstuAsgById(MUSD.asgId);
    if (!a) return "";
    const stn = (cur("students") || []).find(x => String(x.id) === String(a.studentId));
    return `<div class="mus-duty">
      <span class="mus-duty-h">${ic("book", 15)} ${esc(a.kindName || MUSD.name || "واجب")}
        — ${esc((stn && stn.name) || "")}</span>
      ${a.fromS ? `<span class="muted">${esc(tstuRange(a))}</span>` : ""}
      ${a.status === "pending" && teacherCan("recite")
        ? `<button type="button" class="btn btn-primary btn-sm"
            onclick="window.recvOpen('${jsAttr(a.id)}')">${ic("check", 15)} ${
            String(a.kind || "").replace("_makeup", "") === "sard" && !(Number(a.toS) > 0)
              ? "تحديد النهاية والاعتماد" : "تقييم واعتماد التسميع"}</button>`
        : `<span class="chip t-green">معتمد</span>`}
    </div>`;
  })();
}

/* جزءٌ من mushafPage — مستخرَجٌ بلا تغيير (٧٦٢) */
function musStatsHtml(allMarks, isReader, totalOf) {
  return Object.keys(allMarks).length ? `<div class="mus-tools">
    <span class="mus-tools-lbl">${isReader ? "مواضع ضعفك" : "مواضع الضعف"}</span>
    ${musMarks().filter(t => totalOf(t.k)).map(t =>
      `<span class="mus-cnt ${t.cls}">${esc(t.h)}: ${toArabicDigits(totalOf(t.k))}</span>`).join("")}
    <span class="mus-sp"></span>
    <span class="muted" style="font-size:12px">في المصحف كاملاً</span>
  </div>` : "";
}

/* جزءٌ من mushafPage — مستخرَجٌ بلا تغيير (٧٦٢) */
function musToolsHtml(isReader, marks, m, countOf) {
  return isReader ? "" : `<div class="mus-tools">
    <span class="mus-tools-lbl">نوع الخطأ</span>
    ${musMarks().map(t => `<button type="button" class="mus-mode ${t.cls} ${m.mode === t.k ? "on" : ""}"
      onclick="window.mushafMode('${t.k}')"><i></i>${esc(t.h)}</button>`).join("")}
    <span class="mus-sp"></span>
    ${musMarks().filter(t => countOf(t.k)).map(t =>
      `<span class="mus-cnt ${t.cls}">${esc(t.h)}: ${toArabicDigits(countOf(t.k))}</span>`).join("")}
    ${marks ? `<button class="mus-btn sm" data-action="mus-clear">مسح التأشير (${toArabicDigits(marks)})</button>` : ""}
  </div>`;
}

/* جزءٌ من mushafPage — مستخرَجٌ بلا تغيير (٧٦٢) */
function musFiltersHtml(isReader, f, dutyKinds, since30, since7) {
  return isReader ? `<div class="mus-tools">
    <span class="mus-tools-lbl">عرض الأخطاء</span>
    <button type="button" class="mus-mode ${!f.duty ? "on" : ""}"
      onclick="window.musFilterSet('duty','')">الكل</button>
    ${dutyKinds.map(t => `<button type="button" class="mus-mode mus-duty-f ${
      f.duty === t.k ? "on" : ""}"${t.color ? ` style="--mus-dk:${esc(t.color)}"` : ""}
      onclick="window.musFilterSet('duty','${jsAttr(t.k)}')"><i></i>خطأ ${esc(t.h)}</button>`).join("")}
    <span class="mus-sp"></span>
    <button type="button" class="mus-mode ${!f.since ? "on" : ""}" onclick="window.musFilterSet('since','')">كل الفترات</button>
    <button type="button" class="mus-mode ${f.since === since30 ? "on" : ""}" onclick="window.musFilterSet('since','${since30}')">آخر شهر</button>
    <button type="button" class="mus-mode ${f.since === since7 ? "on" : ""}" onclick="window.musFilterSet('since','${since7}')">هذا الأسبوع</button>
  </div>` : "";
}

/* جزءٌ من mushafPage — مستخرَجٌ بلا تغيير (٧٦٢) */
function musPickerHtml(isReader, studs, musSt) {
  return isReader ? "" : `<div class="mus-tools">
    <span class="mus-tools-lbl">الطالب</span>
    <select class="mus-sel" onchange="window.pickMusStudent(this.value)">
      <option value="">— اختر الطالب —</option>
      ${studs.map(x => `<option value="${esc(String(x.id))}" ${musSt && String(musSt.id) === String(x.id) ? "selected" : ""}>${esc(x.name)}</option>`).join("")}
    </select>
    ${musSt ? `<span class="mus-cnt m-forget">مصحف ${esc(musSt.name)}</span>`
            : `<span class="muted" style="font-size:12.5px">اختر الطالب ليُحفظ التأشير في مصحفه</span>`}
  </div>`;
}

/* جزءٌ من mushafPage — مستخرَجٌ بلا تغيير (٧٦٢) */
function musNavHtml(n, step, left, right) {
  return `<div class="mus-nav">
    <button class="mus-btn" data-action="mus-go" data-page="${n - step}" ${n <= 1 ? "disabled" : ""}>
      السابق ←</button>
    <span class="mus-count">${left ? toArabicDigits(right) + " — " + toArabicDigits(left) : toArabicDigits(n)} من ٦٠٤</span>
    <button class="mus-btn" data-action="mus-go" data-page="${n + step}" ${n + step > 604 ? "disabled" : ""}>
      → التالي</button>
  </div>`;
}

/* جزءٌ من mushafPage — مستخرَجٌ بلا تغيير (٧٦٢) */
function musTopHtml(curSurahName, n, juz) {
  return `<div class="mus-top">
    <div class="mus-top-r">
      ${ic("book", 18)}<strong>المصحف التفاعلي</strong>
    </div>
    <div class="mus-top-l">
      ${stuAppOn("show.audio") ? `<button type="button" class="mus-sel mus-aud"
        title="القرآن الكريم المسموع" onclick="window.go('audio')">
        ${ic("play", 14)}<span>المسموع</span></button>` : ""}
      <button type="button" class="mus-sel mus-idx" onclick="window.sidxOpen()">
        ${ic("list", 15)}<span>${esc(curSurahName || "فهرس المصحف")}</span>
        ${ic("arrowDown", 13)}</button>
      <input class="mus-jump" type="number" min="1" max="604" value="${n}" dir="ltr"
        onchange="window.mushafJump(this.value)" title="اذهب إلى صفحة">
      <span class="mus-juz">الجزء ${toArabicDigits(juz)}</span>
    </div>
  </div>`;
}

/* أرقام الآيات بالأرقام العربية الهندية كما في المصحف */
function toArabicDigits(n) {
  const d = "٠١٢٣٤٥٦٧٨٩";
  /* تُدرج نتيجتُها في الصفحة مباشرةً في أكثر من خمسمئة موضع، وكثيرٌ منها
     حقولٌ من السجلّ (المقدار والدرجة ودقائق التأخّر) يكتبها المعلّم. فقيمةٌ
     نصّيّةٌ فيها وسمٌ تُنفَّذ في متصفّح المدير. فتُعطَّل رموزُ HTML هنا —
     والأرقامُ والتواريخُ والأوقاتُ لا تحمل شيئاً منها فلا يتغيّر عرضُها. */
  return String(n).replace(/[0-9]/g, c => d[Number(c)])
    .replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* رابطُ مرفقٍ أو صورة: http(s) أو صورةٌ مضمَّنة (data:image) أو blob أو
   مسارٌ داخليّ — وما سواه (javascript: ونحوه) يُرفض فلا يُنفَّذ بالنقر */
function safeUrl(u) {
  const v = String(u == null ? "" : u).trim();
  if (!v) return "";
  if (/^(https?:|blob:)/i.test(v)) return v;
  if (/^data:image\/(png|jpe?g|gif|webp);/i.test(v)) return v;
  if (/^data:(audio|application\/pdf)[^,]*,/i.test(v)) return v;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return "";
  return v;                                   /* مسارٌ نسبيّ */
}

/* =========================================================================
   موضعُ البدء لحظيّاً بين الفترات
   -------------------------------------------------------------------------
   المواصفات: «إذا حضر الطالب فترة الفجر وسمّع الوجه الأول، يقرأ النظام هذا
   الإنجاز فوراً، وعند فتح شاشته في العصر — المعلّمُ نفسُه أو غيرُه — يبدأ
   من الوجه الثاني مباشرة دون تداخلٍ أو تكرار». كان النموذجُ يبدأ من الفاتحة
   آية ١ في كلّ مرّة، فيُدخل المعلّمُ الموضعَ بيده ويُحتمل أن يُعاد ما سُمّع.
   الخطةُ واحدة: يُقرأ تسميعُ اليوم من الحلقات كلّها لا من حلقة الجلسة.
   ========================================================================= */
const RECITE_KIND_KEY = { "حفظ": "hifz", "تثبيت": "fix", "مراجعة": "rev", "تلاوة": "tilawah" };

function reciteNorm(pos, dir) {
  if (!pos || !pos.s) return null;
  const list = typeof QSURAHS !== "undefined" && QSURAHS ? QSURAHS : null;
  const cnt = s2 => { const x = list && list.find(q => q.i === Number(s2)); return x ? Number(x.a) : 0; };
  let s2 = Number(pos.s), a2 = Number(pos.a) || 0;
  if (dirOf(dir) === "backward") {
    /* «من الناس»: بعد آخر السورة أوّلُ التي قبلها */
    if (!a2) a2 = 1;
    if (cnt(s2) && a2 > cnt(s2)) {
      if (s2 <= 1) return { s: 1, a: cnt(1) };
      s2 -= 1; a2 = 1;
    }
  } else if (cnt(s2) && a2 > cnt(s2)) {
    if (s2 >= 114) return { s: 114, a: cnt(114) };
    s2 += 1; a2 = 1;
  }
  return { s: s2, a: Math.max(1, a2) };
}

function reciteNextFrom(sid, kindAr) {
  if (!sid) return null;
  const hk = RECITE_KIND_KEY[kindAr] || "";
  const d = attDate();
  let asg = hk ? (asgFind(d, sid, hk) || asgFind(d, sid, hk + "_makeup")) : null;
  /* واجبُ اليوم لم يُحفظ بعد (يُحفظ عند أوّل عرضٍ لبطاقته): يُقرأ من المولّد */
  if (!asg && hk) {
    try { asg = (generateAssignments(sid, d) || []).find(x => x && x.kind === hk) || null; } catch (e) { asg = null; }
  }
  const plan = (cur("plans") || []).find(p => String(p.studentId) === String(sid));
  const dir = (asg && asg.direction) || (plan && plan.direction) || "forward";
  const mine = (cur("recitations") || [])
    .filter(r => String(r.studentId) === String(sid) && String(r.kind) === String(kindAr) && r.toS)
    .sort((x, y) => (String(x.date) + String(x.ts || 0)).localeCompare(String(y.date) + String(y.ts || 0)));

  /* سُمّع منه اليوم في فترةٍ سابقة: يبدأ بعده */
  const today = mine.filter(r => String(r.date) === d);
  if (today.length) {
    const l = today[today.length - 1];
    return reciteNorm(stepFrom(l.toS, l.toA, dir), dir);
  }
  /* واجبُ اليوم: من بدايته */
  if (asg && asg.fromS) return { s: Number(asg.fromS), a: Number(asg.fromA) || 1 };
  /* وإلا فبعد آخر تسميعٍ من نوعه */
  if (mine.length) {
    const l = mine[mine.length - 1];
    return reciteNorm(stepFrom(l.toS, l.toA, dir), dir);
  }
  return null;
}

/* =========================================================================
   زرّ «أوّل آية من الواجب» — يفتح وجه المصحف المطلوب مباشرة
   -------------------------------------------------------------------------
   المواصفات: «ظهور زرّ اختصار بالآية الأولى من واجب الطالب، بمجرّد الضغط
   عليه يفتح وجه المصحف المطلوب مباشرة» — فلا يبحث المعلّم عن الصفحة بيده.
   ويُختار الطالبُ في المصحف ليُحفظ تأشيرُ أخطائه في مصحفه، وتُظلَّل الآية.
   ========================================================================= */
window.reciteOpenMushaf = function (sid, s, a) {
  if (typeof window.Quran === "undefined" || !window.Quran.locate) {
    showToast("محرّك المصحف غير متاح", "warn"); return;
  }
  window.Quran.locate(Number(s), Number(a)).then(loc => {
    if (!loc) { showToast("تعذّر تحديد صفحة الآية", "warn"); return; }
    STATE.musStudent = String(sid || "");
    const m = mushaf();
    m.page = loc.page; m.marks = {}; m.hl = Number(s) + ":" + Number(a);
    STATE.page = "mushaf";
    mount();
  }).catch(() => showToast("تعذّر تحميل موضع الآية", "warn"));
};

window.reciteStudentPick = function (sid) {
  const f = reciteForm();
  f.lastStudent = String(sid || "");
  f.studentId = String(sid || "");
  mount();
};

function teacherRecite() {
  reciteLoadSurahs();

  const students = inWorkCircle(cur("students"));
  if (!students.length) {
    return `<div class="page">
      ${pageHead("التسميع والتقييم", "تسجيل تسميع الطلاب")}
      <div class="card">${emptyState("لا يوجد طلاب في حلقاتك",
        "حسابك غير مرتبط بحلقة، أو الحلقة بلا طلاب. راجع الإدارة.")}</div></div>`;
  }

  if (!QSURAHS) {
    return `<div class="page">
      ${pageHead("التسميع والتقييم", "تسجيل تسميع الطلاب")}
      <div class="card"><div class="muted" style="padding:26px;text-align:center">
        ${QSURAHS_LOADING || typeof window.Quran !== "undefined"
          ? "جارٍ تحميل فهرس السور…"
          : "تعذّر تحميل محرّك القرآن (quran.js). راجع الإدارة."}
      </div></div></div>`;
  }

  const f = reciteForm();
  /* الطالبُ المعروض ونقطةُ بدئه — السردُ يُملأ من معالجه الخاص */
  const curSid = students.some(x => String(x.id) === String(f.lastStudent || ""))
    ? String(f.lastStudent) : String((students[0] || {}).id || "");
  /* السرد: البدايةُ ما بعد آخر جلسة (٤٦٧)، وفي أوّل يومٍ يُدخلها المعلّم */
  const nextFrom = ((f.kind === SARD_ID_KIND()))
    ? (sardStart(curSid)) : reciteNextFrom(curSid, f.kind || "حفظ");
  const surahOpts = sel => QSURAHS.map(s =>
    `<option value="${s.i}" ${String(sel) === String(s.i) ? "selected" : ""}>${s.i}. ${esc(s.n)}</option>`).join("");

  const studentOpts = students.map(s =>
    `<option value="${esc(String(s.id))}" ${curSid === String(s.id) ? "selected" : ""}>${esc(s.name)}</option>`).join("");

  /* المطفأُ لا يُعرض، والاسمُ المعروض ما سمّاه المشرف — والمفتاحُ الداخليّ
     في data-kind كما هو، فلا تنكسر السجلاتُ ولا المنطق. */
  const kindChips = recKindChips(f);

  const gradeChips = RECITE_GRADES.map(g =>
    `<button type="button" class="chip ${f.grade === g ? "active " + GRADE_TINT[g] : ""}"
      data-action="recite-grade" data-grade="${esc(g)}" style="border:none;cursor:pointer">${esc(g)}</button>`).join("");

  const form = recFormHtml(f, studentOpts, kindChips, nextFrom, curSid, surahOpts, gradeChips);

  /* ---- سجل اليوم ---- */
  const today = (cur("recitations") || []).filter(r => String(r.date) === String(attDate()))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));

  /* واجبات الطالب المختار: كان المعلّم يسمّع بلا مرجعٍ لما هو مطلوب */
  /* الجلسة المعتمدة تُقال قبل الرصد: من رصد ثمّ رُفض ضاع عمله */
  const recLock = recLockNote();

  const asgBox = (STATE.recite && STATE.recite.student)
    ? asgCard(STATE.recite.student, attDate(), true) : "";

  const logRows = recLogRows(today);

  const byGrade = RECITE_GRADES.map(g =>
    `<span class="chip ${GRADE_TINT[g]}">${esc(g)}: ${today.filter(r => r.grade === g).length}</span>`).join("");
  const faces = today.reduce((n, r) => n + (Number(r.faces) || 0), 0);

  return `<div class="page">
    ${pageHead("التسميع والتقييم", "تسجيل تسميع الطلاب وتقييمه")}
    <div style="margin-bottom:14px"><button class="btn btn-primary btn-sm"
      onclick="window.manuAssign()">${ic("plus", 15)} إسناد واجب لعدّة طلاب</button></div>
    <div class="grid g-2" style="align-items:start">
      <div>${recLock}${asgBox}${form}</div>
      <div class="card">
        <div class="section-head"><h3>سجل اليوم</h3>
          <span class="badge b-gold">${today.length} تسميع · ${faces} وجه</span></div>
        <div class="chip-list" style="margin-bottom:10px">${byGrade}</div>
        <div class="list-card">${logRows}</div>
      </div>
    </div>
  </div>`;
}

/* جزءٌ من teacherRecite — مستخرَجٌ بلا تغيير (٧٦٢) */
function recLockNote() {
  return (function () {
    const sid = STATE.recite && STATE.recite.student;
    if (!sid) return "";
    const st = (cur("students") || []).find(x => String(x.id) === String(sid));
    if (!st || !st.circleId) return "";
    const sess = sessionOf(attDate(), st.circleId);
    if (!sess) return "";
    if (canReopenSession()) {
      return `<div class="ro-bar">${ic("info", 15)}
        <span>جلسة «${esc(sess.circle || "")}» معتمدة — رصدُك بعدها يُوثَّق في السجل.</span></div>`;
    }
    return `<div class="asg-lockbar">${ic("lock", 15)}
      <div><strong>الجلسة معتمدة</strong>
      <small>لا يُرصد تسميعٌ بعد الاعتماد — اطلب فتحها من مشرفك.</small></div></div>`;
  })();
}

/* جزءٌ من teacherRecite — مستخرَجٌ بلا تغيير (٧٦٢) */
function recKindChips(f) {
  return reciteKindsFor(f.studentId || f.student)
    .filter(k => pillarOn(k))
    .map(k => {
      /* علامةُ الجلسات: يرى المعلّم قبل أن يبدأ أنّ لهذا النوع جلسةً
         سابقةً اليوم وكم بقي منه — نصّ المواصفات: «مع علامة عند المعلّم». */
      let mark = "";
      try {
        const sid = (STATE.recite && STATE.recite.lastStudent) ||
                    (f && f.studentId) || "";
        const hk = { "حفظ": "hifz", "تثبيت": "fix", "مراجعة": "rev", "تلاوة": "tilawah" }[k] || "";
        const aa = sid && hk ? (asgFind(attDate(), sid, hk) ||
                                asgFind(attDate(), sid, hk + "_makeup")) : null;
        if (aa && aa.status === "pending" && asgParts(aa).length) {
          mark = `<span class="part-chip">${toArabicDigits(asgDoneQty(aa))} من ${
            toArabicDigits(aa.qty || 0)} · ${toArabicDigits(asgParts(aa).length)} جلسة</span>`;
        }
      } catch (e) { softFail("teacherRecite", e); }
      return `<button type="button" class="chip ${f.kind === k ? "active t-blue" : ""}"
      data-action="recite-kind" data-kind="${esc(k)}" style="border:none;cursor:pointer">${
        esc(pillarLabel(k))}${mark}</button>`;
    }).join("");
}

/* جزءٌ من teacherRecite — مستخرَجٌ بلا تغيير (٧٦٢) */
function recLogRows(today) {
  return today.length ? today.map(r => `<div class="list-row">
      <div class="mini-avatar">${initials(r.student)}</div>
      <div style="flex:1">
        <strong style="font-size:13.5px">${esc(r.student)}</strong>
        <div class="muted" style="font-size:12px">
          ${esc(r.kind)} — ${esc(r.fromName)} ${toArabicDigits(r.fromA)} إلى ${esc(r.toName)} ${toArabicDigits(r.toA)}
          ${r.faces ? " · " + r.faces + " وجه" : ""}
          ${r.errors || r.tajweed ? " · أخطاء " + toArabicDigits(r.errors || 0) + "/" + toArabicDigits(r.tajweed || 0) : ""}
        </div>
        ${r.note ? `<div class="muted" style="font-size:11.5px">${esc(r.note)}</div>` : ""}
      </div>
      <span class="chip ${GRADE_TINT[r.grade] || ""}">${esc(r.grade || "—")}${
        r.score != null && r.score !== "" ? " · " + toArabicDigits(r.score) + "٪" : ""}</span>
      <button class="row-btn" data-action="recite-del" data-id="${esc(String(r.id))}" title="حذف">${ic("x", 15)}</button>
    </div>`).join("")
    : `<div class="muted" style="padding:14px;text-align:center">لم يُسجَّل تسميع اليوم بعد.</div>`;
}

/* جزءٌ من teacherRecite — مستخرَجٌ بلا تغيير (٧٦٢) */
function recFormHtml(f, studentOpts, kindChips, nextFrom, curSid, surahOpts, gradeChips) {
  return `<div class="card">
    <div class="section-head"><h3>تسجيل تسميع</h3><span class="badge b-gold">${esc(attDate())}</span></div>
    <input type="hidden" id="r_kind" value="${esc(f.kind || "حفظ")}">
    <div class="form-grid">
      <div class="field full"><label>الطالب <span class="req">*</span></label>
        <select id="r_student" onchange="window.reciteStudentPick(this.value)">${studentOpts}</select></div>

      <div class="field full"><label>نوع التسميع</label>
        <div class="chip-list">${kindChips}</div></div>

      ${nextFrom && curSid ? `<div class="field full">
        <button type="button" class="btn btn-soft btn-sm" style="justify-self:start"
          onclick="window.reciteOpenMushaf('${jsAttr(curSid)}', ${Number(nextFrom.s)}, ${Number(nextFrom.a)})">
          ${ic("book", 15)} أوّل آية: ${esc((QSURAHS.find(x => x.i === Number(nextFrom.s)) || {}).n || "")} ${toArabicDigits(nextFrom.a)} — افتح في المصحف</button></div>` : ""}

      <div class="field"><label>من سورة</label>
        <select id="r_fromS" onchange="window.reciteSurahChange('from')">${surahOpts(nextFrom ? nextFrom.s : (f.fromS || 1))}</select></div>
      <div class="field"><label>من آية</label>
        <input id="r_fromA" type="number" min="1" dir="ltr" value="${nextFrom ? nextFrom.a : 1}" oninput="window.reciteMeasure()"></div>

      <div class="field"><label>إلى سورة</label>
        <select id="r_toS" onchange="window.reciteSurahChange('to')">${surahOpts(nextFrom ? nextFrom.s : (f.toS || 1))}</select></div>
      <div class="field"><label>إلى آية</label>
        <input id="r_toA" type="number" min="1" dir="ltr" oninput="window.reciteMeasure()"></div>

      <div class="field full"><label>المقدار المحسوب</label>
        <div class="chip-list" id="r_measure"><span class="muted">حدّد المدى كاملاً</span></div></div>

      <div class="field full"><label>التقييم</label>
        <div class="chip-list">${gradeChips}</div></div>

      <div class="field"><label>أخطاء الحفظ</label>
        <input id="r_errors" type="number" min="0" dir="ltr" value="0"
          oninput="window.reciteSync()"></div>
      <div class="field"><label>أخطاء التجويد</label>
        <input id="r_tajweed" type="number" min="0" dir="ltr" value="0"
          oninput="window.reciteSync()"></div>

      <!-- الحساب حيّاً: كان المعلّم يقدّر الدرجة بلا مرجع، وأخطاؤه
           المؤشَّرة في المصحف لا تصل إلى هنا -->
      <div class="field full"><div id="r_calc" class="rec-calc"></div></div>

      <div class="field full"><label>ملاحظة</label>
        <input id="r_note" placeholder="ملاحظة للمعلم أو لولي الأمر"></div>
    </div>
    <div class="row-actions" style="margin-top:14px">
      <button class="btn btn-primary" data-action="recite-save">${ic("check", 16)} حفظ التسميع</button>
      <!-- جلسةٌ ثانيةٌ في اليوم نفسه: يحفظ الحاليّة ثم يفتح نموذجاً
           جديداً يبدأ من حيث انتهت — والسابقةُ تبقى سجلاً مستقلّاً. -->
      <button class="btn btn-soft" data-action="recite-again">${ic("plus", 16)} إضافة تسميع جديد</button>
    </div>
  </div>`;
}

  /* ما يُستعمل خارجَ هذا الملف: الأجزاءُ الأخرى والصفحاتُ والأزرارُ (onclick) */
  Object.assign(window, {
    reciteWeights,
    reciteForm,
    reciteAgain,
    reciteSave,
    reciteSaveAfter,
    musColorVars,
    musCfgPanel,
    musMarks,
    markId,
    MUS_LIVE,
    musLiveStop,
    musLiveSync,
    saveMark,
    MUSHAF_CACHE,
    mushaf,
    mushafGo,
    QJUZ,
    mushafClear,
    muspCfg,
    musFullSync,
    qlinesLoad,
    juzOrd,
    musFit,
    QV2,
    qv2Remount,
    qv2Load,
    Q4,
    q4Remount,
    q4FitBanner,
    q4Fit,
    q4Sheet,
    qv2Sheet,
    mushafSheet,
    mushafPage,
    toArabicDigits,
    safeUrl,
    reciteNorm,
    teacherRecite
  });
})();

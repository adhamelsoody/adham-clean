/* =========================================================================
   ذات القرآنية — التنبيهات · النقاط والمتجر · مسيّرات الرواتب
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   نطاقُه خاصّ (٧٥٩): ما يُستعمل خارجَه يُصدَّر إلى window في آخره، والباقي لا يراه غيرُه.
   ========================================================================= */
"use strict";
function canEditMotivation() {
  const r = meUser().role || "";
  return r === "owner" || r === "admin" || isMgrRole(r);
}

/* (٧٥٩) نطاقٌ خاصّ: ما لا يُستعمل خارجَ هذا الملف لا يصير عامّاً. والمُصدَّرُ في آخره */
(function () {

/* =========================================================================
   توليد التنبيهات
   ========================================================================= */
function scanAlerts() {
  /* التنبيهاتُ كتابةٌ إداريّة (٤٤٠): كانت تجري لكلّ دور، والقواعدُ تردّ
     كتابةَ المعلّم والطالب — وصار الطالبُ ووليُّه لا يقرآنها أصلاً، فكان
     كلُّ فحصٍ يعيد إنشاءَ ما لا يراه. تجري من جلسةِ من يملكها وحدَه. */
  if (!maySysWrite()) return 0;
  const out = [];
  const today = todayISO();

  /* السجلّاتُ تُجمَّع لكلّ طالبٍ مرّةً واحدةً قبل الدوران: كانت تُقرأ
     وتُصفّى كاملةً لكلّ طالبٍ على حدة (طلابٌ × سجلّات)، فتتعلّق الصفحةُ
     ثوانيَ عند كلّ فتحٍ كلّما كبرت البيانات. والنتيجةُ هي نفسُها بترتيبها. */
  const scanGroup = (arr, keep) => {
    const m = new Map();
    (arr || []).forEach(x => {
      if (keep && !keep(x)) return;
      const k = String(x.studentId);
      let a = m.get(k);
      if (!a) { a = []; m.set(k, a); }
      a.push(x);
    });
    return m;
  };
  const ATT_BY = scanGroup(cur("attendance"), a => !a.staffId);
  const REC_BY = scanGroup(cur("recitations"));
  const ASG_BY = scanGroup(cur("assignments"));

  (cur("students") || []).forEach(st => {
    if (!st || st.status === "متوقف") return;
    const sid = String(st.id);
    /* شروطُ مسجد الطالب — لكلّ مسجدٍ عتباتُه */
    const cfg = alertCfg(st.mosqueId);
    /* «تحضير فقط» لا يُسمَّع قصداً: لا تُولَّد له تنبيهاتٌ تعليمية */
    const eduOn = !st.attOnly;

    const att = ATT_BY.get(sid) || [];
    const recs = REC_BY.get(sid) || [];
    const hasRec = d => recs.some(r => String(r.date) === String(d));

    /* ---------- تعليمي: حضر ولم يُسمَّع له ---------- */
    const present = att.filter(a => a.status === "حاضر" || a.status === "متأخر");

    if (eduOn && runOfDays(present, a => !hasRec(a.date), cfg.noReciteDays)) {
      out.push({ track: "edu", kind: "noRecite", studentId: sid, student: st.name, mosqueId: st.mosqueId || "",
        title: "حضر بلا تسميع",
        text: `${cfg.noReciteDays} أيام حضور متتالية دون تسجيل تسميع.` });
    }

    /* ---------- تعليمي: تسميع غير كامل متتالٍ ----------
       كان يعدّ الجلساتِ الناقصةَ كلَّها على مدى السجلّ ولو فصلت بينها
       جلساتٌ تامّة، فيُنبَّه على من تحسّن. واليومُ الناقص: تسميعٌ ضعيف،
       أو واجبٌ أُغلق بعجز (shortQty) أو رسب — «عجز وتراجع». */
    const redo = planEngineCfg().redo;
    const asgs = ASG_BY.get(sid) || [];
    const recDays = [...new Set(recs.map(r => String(r.date)))].map(d => ({ date: d }));
    const partialDay = d => recs.some(r => String(r.date) === d.date &&
        (r.grade === "إعادة" || (r.score != null && Number(r.score) < redo))) ||
      asgs.some(x => String(x.date) === d.date && (Number(x.shortQty) > 0 || x.status === "failed"));
    if (eduOn && runOfDays(recDays, partialDay, cfg.partialDays)) {
      out.push({ track: "edu", kind: "partial", studentId: sid, student: st.name, mosqueId: st.mosqueId || "",
        title: "تسميع غير كامل",
        text: `${cfg.partialDays} جلسات متتالية بعجزٍ أو تراجع.` });
    }

    /* ---------- تعليمي: مرات متفرّقة خلال شهر ---------- */
    const monthAgo = daysAgo(30);
    const missedMonth = present.filter(a =>
      String(a.date) >= monthAgo && !hasRec(a.date)).length;
    if (eduOn && missedMonth >= cfg.monthMisses) {
      out.push({ track: "edu", kind: "monthMiss", studentId: sid, student: st.name, mosqueId: st.mosqueId || "",
        title: "تكرار عدم التسميع",
        text: `${missedMonth} أيام حضورٍ بلا تسميع خلال شهر.` });
    }

    /* ---------- إداري: غياب يومين متتاليين بلا عذر ---------- */
    const abs = att.filter(a => a.status === "غائب" && !a.excuse && !a.reason);
    if (runOfDays(att.filter(a => a.status === "غائب" || a.status === "حاضر" || a.status === "متأخر"),
                  a => a.status === "غائب" && !a.excuse && !a.reason, cfg.absRun)) {
      out.push({ track: "adm", kind: "absRun", studentId: sid, student: st.name, mosqueId: st.mosqueId || "",
        title: "غياب متتالٍ",
        text: `${cfg.absRun} أيام غياب متتالية بلا عذر.` });
    }

    /* ---------- إداري: غياب متفرّق خلال أسبوعين ---------- */
    const since = daysAgo(cfg.spreadDays);
    const spread = abs.filter(a => String(a.date) >= since).length;
    if (spread >= cfg.absSpread) {
      out.push({ track: "adm", kind: "absSpread", studentId: sid, student: st.name, mosqueId: st.mosqueId || "",
        title: "غياب متفرّق",
        text: `${spread} أيام غياب خلال ${cfg.spreadDays} يوماً.` });
    }
  });

  /* الحفظ: مفتاح ثابت لكل حالةٍ من نوعها لطالبٍ بعينه، فلا تتضاعف
     البطاقة كل فحص. وعدّاد الوقت يبدأ من أول توليد. */
  if (!Array.isArray(DB.sysAlerts)) DB.sysAlerts = [];
  let made = 0;

  const tid = activeTermId();
  out.forEach(a => {
    const key = a.track + "|" + a.kind + "|" + a.studentId;
    /* المفتوحُ في فترةٍ أخرى لا يحجب تنبيهَ هذه الفترة */
    const open = DB.sysAlerts.find(x => String(x.key) === key && x.status === "open" &&
      (!x.termId || !tid || String(x.termId) === String(tid)));
    if (open) return;

    const rec = Object.assign({}, a, {
      id: "al" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      key, status: "open", openedAt: Date.now(),
      step: procStepOf(a.studentId, a.track),   /* الخطوة التالية في التدرّج */
      termId: tid
    });
    DB.sysAlerts.push(rec);
    persistSet("sysAlerts", rec);
    made++;
  });

  return made;
}

/* الخطوة التالية: عدد الإجراءات المتخذة سابقاً + ١ — هذا هو التدرّج */
function procStepOf(studentId, track, termId) {
  /* التدرّجُ داخل الفترة: فصلٌ جديدٌ يبدأ من الإجراء الأول، ولا يُحسب عليه
     ما اتُّخذ في دورةٍ مؤرشفة */
  const t = termId != null ? String(termId)
          : (activeTermId());
  const done = (cur("procLog") || []).filter(x =>
    String(x.studentId) === String(studentId) && x.track === track &&
    (!t || procTermOf(x) === t)).length;
  return done + 1;
}

/* =========================================================================
   اتخاذ الإجراء
   ========================================================================= */
window.alertOpen = function (alertId) {
  const a = (cur("sysAlerts") || []).find(x => String(x.id) === String(alertId));
  if (!a) return;

  const list = procList(a.track, a.mosqueId);
  const aTerm = a.termId || (activeTermId());
  const step = procStepOf(a.studentId, a.track, aTerm);
  const prev = (cur("procLog") || []).filter(x =>
    String(x.studentId) === String(a.studentId) && x.track === a.track &&
    (!aTerm || procTermOf(x) === String(aTerm)))
    .sort((x, y) => (y.ts || 0) - (x.ts || 0));

  /* المواصفات: يُمنع اختيار الإجراء المخفَّف إن تكرّرت المخالفة، و«يجبره
     على اختيار الإجراء رقم ٢» — فالمتاحُ التالي وحده: لا رجوعَ إلى ما اتُّخذ
     ولا قفزَ فوق ما لم يُتَّخذ. */
  const opts = list.map(p => {
    const locked = p.n < step, ahead = p.n > step;
    return `<label class="proc-opt${locked ? " locked" : ""}${ahead ? " locked" : ""}${p.n === step ? " next" : ""}">
      <input type="radio" name="procPick" value="${p.n}"${
        p.n !== step ? " disabled" : ""}${p.n === step ? " checked" : ""}>
      <span class="proc-n">${toArabicDigits(p.n)}</span>
      <span class="proc-h">${esc(p.h)}</span>
      ${locked ? `<span class="proc-lock">اتُّخذ سابقاً</span>` : ""}
      ${ahead ? `<span class="proc-lock">بعد الإجراء ${toArabicDigits(step)}</span>` : ""}
    </label>`;
  }).join("");
  const hrs = hoursOpen(a), lim = alertCfg(a.mosqueId).timerHours;

  const hist = prev.length
    ? `<div class="proc-hist"><strong>ما اتُّخذ سابقاً</strong>
        ${prev.map(x => `<div class="proc-hrow">
          <span>${toArabicDigits(x.step)}. ${esc(x.title)}</span>
          <small>${esc(x.by || "—")} · ${esc(new Date(x.ts).toLocaleDateString("ar-EG"))}</small>
        </div>`).join("")}</div>`
    : "";

  openModal(a.title + " — " + (a.student || ""), a.text,
    `<input type="hidden" id="al_id" value="${esc(a.id)}">
     ${step > list.length
       ? noteCard(`استُنفدت إجراءات هذا المسار (${toArabicDigits(list.length)}).
           راجع الإدارة العليا لاتخاذ قرارٍ استثنائي.`)
       : `<div class="proc-list">${opts}</div>`}
     ${hist}
     <div class="${hrs >= lim ? "proc-warn" : "muted"}" style="margin-top:10px;font-size:12.5px">
       مفتوح منذ ${hrs < 1 ? "أقل من ساعة" : toArabicDigits(hrs) + " ساعة"} · مهلة المتابعة ${
       toArabicDigits(lim)} ساعة${hrs >= lim ? " — تجاوزها" : ""}</div>
     <div class="form-grid" style="margin-top:12px">
       <div class="field full"><label>السبب وما تمّ <span class="req">*</span></label>
         <input id="al_note" placeholder="ما تمّ فعلاً ولماذا — يُوثَّق باسمك ووقتك"></div>
     </div>`,
    (step > list.length ? "" :
      `<button class="btn btn-primary" onclick="window.alertAct()">تسجيل الإجراء</button>`) +
    `<button class="btn btn-ghost" onclick="window.alertDismiss('${jsAttr(a.id)}')">صرف النظر</button>
     <button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

window.alertAct = function () {
  const id = val("#al_id");
  const a = (cur("sysAlerts") || []).find(x => String(x.id) === String(id));
  if (!a) return;

  const el = document.querySelector('input[name="procPick"]:checked');
  if (!el) { showToast("اختر الإجراء", "warn"); return; }

  const n = Number(el.value);
  const aTerm = a.termId || (activeTermId());
  const step = procStepOf(a.studentId, a.track, aTerm);
  /* الحارسُ في الدالة لا في الزرّ: تعطيلُ الخيار لا يمنع نداءها */
  if (n !== step) { showToast("الإجراء المتاح هو رقم " + toArabicDigits(step) + " — لا تخطّي ولا رجوع", "warn"); return; }
  const note = String(val("#al_note") || "").trim();
  if (!note) { showToast("اكتب السبب وما تمّ — يُوثَّق مع الإجراء", "warn"); return; }
  const p = procList(a.track, a.mosqueId).find(x => x.n === n);
  const u = (STATE && STATE.user) || {};

  /* التوثيق باسم المشرف الفعلي ووقته وسببه — نصّت عليه المصفوفة */
  const rec = {
    id: "pl" + Date.now(),
    studentId: String(a.studentId), student: a.student || "",
    track: a.track, step: n, title: p ? p.h : "",
    alertId: a.id, alertKind: a.kind,
    reason: a.text || a.title || "",
    note: note,
    openedAt: a.openedAt || null,
    respHours: hoursOpen(a),
    late: alertLate(a),
    by: u.name || u.email || "—", byUid: String(u.uid || u.id || ""),
    ts: Date.now(),
    termId: aTerm
  };

  if (!Array.isArray(DB.procLog)) DB.procLog = [];
  DB.procLog.push(rec);

  /* (٥٧٤) يُغلق التنبيهُ ويُعلن «سُجّل» بعد قبول الخادم للإجراء — وإن رُفض خرج الإجراءُ
     وبقي التنبيهُ مفتوحاً والنافذةُ بنصّها */
  return saveOrUndo("procLog", rec, () => {
    const k = DB.procLog.indexOf(rec); if (k > -1) DB.procLog.splice(k, 1);
  }).then(ok => {
    if (!ok) return false;
    a.status = "closed";
    a.closedAt = Date.now();
    a.closedBy = rec.by;
    a.procStep = n;
    persistSet("sysAlerts", a);

    closeModal();
    showToast("سُجّل الإجراء " + toArabicDigits(n) + " باسمك", "success");
    mount();
    return true;
  });
};

window.alertDismiss = function (alertId) {
  const a = (cur("sysAlerts") || []).find(x => String(x.id) === String(alertId));
  if (!a) return;
  const u = (STATE && STATE.user) || {};
  const why = String(val("#al_note") || "").trim();
  if (!why) { showToast("اكتب سبب صرف النظر — يُوثَّق باسمك", "warn"); return; }
  const _ua = objUndo(a);
  a.status = "dismissed";
  a.closedAt = Date.now();
  a.closedBy = u.name || u.email || "";
  a.closeNote = why;
  /* (٧٣٢) بعد قبول الخادم — وإن رُفض بقي التنبيهُ مفتوحاً والنافذة */
  return saveOrUndo("sysAlerts", a, _ua).then(ok => {
    if (!ok) return false;
    closeModal();
    showToast("صُرف النظر عن التنبيه", "info");
    mount(); return true;
  });
};

/* =========================================================================
   الشاشتان
   ========================================================================= */
function alertsOf(track) {
  return (cur("sysAlerts") || [])
    .filter(a => a.track === track && a.status === "open" && alertInView(a))
    .sort((a, b) => (a.openedAt || 0) - (b.openedAt || 0));
}

/* «يبدأ عدّاد زمني خلفي باحتساب الوقت» */
function hoursOpen(a) {
  return Math.floor((Date.now() - (a.openedAt || Date.now())) / 3600000);
}

function alertCards(track) {
  const list = alertsOf(track);
  if (!list.length) {
    return `<div class="card">${emptyState("لا تنبيهات مفتوحة",
      "يفحص النظام سجلات الطلاب تلقائياً، وتظهر هنا الحالات المتعثّرة فور اكتشافها.")}</div>`;
  }

  return `<div class="alert-grid">${list.map(a => {
    const h = hoursOpen(a);
    const late = alertLate(a);  /* مؤقّت المتابعة من الإعدادات */
    return `<button type="button" class="alert-card ${track}${late ? " late" : ""}"
      onclick="window.alertOpen('${jsAttr(a.id)}')">
      <div class="alert-card-top">
        <strong>${esc(a.student || "—")}</strong>
        <span class="alert-age${late ? " on" : ""}">${
          h < 1 ? "الآن" : "منذ " + toArabicDigits(h) + " ساعة"}</span>
      </div>
      <div class="alert-card-title">${esc(a.title)}</div>
      <div class="alert-card-text">${esc(a.text)}</div>
      <div class="alert-card-step">الإجراء التالي: ${
        toArabicDigits(procStepOf(a.studentId, a.track, a.termId))}${late ? " · تجاوز المهلة" : ""}</div>
    </button>`;
  }).join("")}</div>`;
}

function adminProcEdu() {
  return `<div class="page">
    ${pageHead("الإجراءات التعليمية", "طلاب متعثّرون في التسميع — يفحصهم النظام تلقائياً")}
    ${alertCards("edu")}
  </div>`;
}

function adminProcAdm() {
  return `<div class="page">
    ${pageHead("الإجراءات الإدارية", "انضباط الطلاب ودوامهم — من دفتر التحضير")}
    ${alertCards("adm")}
  </div>`;
}

/* =========================================================================
   تقرير كفاءة معالجة الإجراءات — رقابة المشرف العام
   ========================================================================= */
function adminProcReport() {
  const lim = alertCfg().timerHours;
  const open = (cur("sysAlerts") || []).filter(a => a.status === "open" && alertInView(a));
  const closed = (cur("sysAlerts") || []).filter(a => a.status === "closed" && alertInView(a));

  const byTrack = t => {
    const o = open.filter(a => a.track === t);
    const late = o.filter(alertLate);
    const oldest = o.length ? Math.max(...o.map(hoursOpen)) : 0;
    return { open: o.length, late: late.length, oldest };
  };

  const edu = byTrack("edu"), adm = byTrack("adm");

  /* من عالج وكم — يُقاس المشرف بما أنجز لا بما وُكّل إليه */
  const byUser = {};
  (cur("procLog") || []).forEach(p => {
    if (!alertInView({ termId: procTermOf(p) })) return;   /* الفترة المعروضة */
    const k = p.by || "—";
    byUser[k] = (byUser[k] || 0) + 1;
  });
  const users = Object.keys(byUser).sort((a, b) => byUser[b] - byUser[a]);

  const card = (t, name) => `<div class="card">
    <div class="section-head"><h3>${name}</h3></div>
    <div class="proc-nums">
      <div><b>${toArabicDigits(t.open)}</b><span>مفتوحة</span></div>
      <div class="${t.late ? "bad" : ""}"><b>${toArabicDigits(t.late)}</b><span>تجاوزت ${toArabicDigits(lim)} ساعة</span></div>
      <div><b>${t.oldest ? toArabicDigits(t.oldest) + " س" : "—"}</b><span>أقدم تنبيه</span></div>
    </div>
    ${t.late ? `<div class="proc-warn">${toArabicDigits(t.late)} تنبيهاً معلَّقاً
      منذ أكثر من ${toArabicDigits(lim)} ساعة لم يُتَّخذ فيها إجراء.</div>` : ""}
  </div>`;

  return `<div class="page">
    ${pageHead("تقرير كفاءة معالجة الإجراءات",
      "كم تنبيهاً فُتح ولم يُتَّخذ بشأنه إجراء — ومنذ متى",
      pdfBtn("تقرير كفاءة معالجة الإجراءات"))}

    <div class="grid g-2" style="align-items:start">
      ${card(edu, "الإجراءات التعليمية")}
      ${card(adm, "الإجراءات الإدارية")}
    </div>

    ${(() => {
      /* التفصيل: من تأخّر وأين — «المشرف الإداري لديه ٥ تنبيهات معلقة منذ ٤٨ ساعة» */
      const lateList = open.filter(alertLate).sort((x, y) => hoursOpen(y) - hoursOpen(x));
      if (!lateList.length) return "";
      const whereOf = a => {
        const st = (cur("students") || []).find(x => String(x.id) === String(a.studentId)) || {};
        const m = (cur("mosques") || []).find(x => String(x.id) === String(st.mosqueId || ""));
        return [st.circle, m && m.name].filter(Boolean).join(" · ") || "—";
      };
      return `<div class="card" style="margin-top:18px">
        <div class="section-head"><h3>التنبيهات المتأخرة</h3>
          <span class="badge b-red">${toArabicDigits(lateList.length)}</span></div>
        <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
          <thead><tr><th>الطالب</th><th>التنبيه</th><th>المسار</th><th>الحلقة · المسجد</th><th>مفتوح منذ</th><th>الإجراء التالي</th></tr></thead>
          <tbody>${lateList.map(a => `<tr>
            <td><strong>${esc(a.student || "—")}</strong></td>
            <td>${esc(a.title || "")}</td>
            <td>${a.track === "edu" ? "تعليمي" : "إداري"}</td>
            <td class="muted">${esc(whereOf(a))}</td>
            <td class="pt-num pay-bad">${toArabicDigits(hoursOpen(a))} س</td>
            <td class="pt-num">${toArabicDigits(procStepOf(a.studentId, a.track, a.termId))}</td>
          </tr>`).join("")}</tbody></table></div></div>
      </div>`;
    })()}

    <div class="card" style="margin-top:18px">
      <div class="section-head"><h3>ما عولج</h3>
        <span class="badge b-teal">${toArabicDigits(closed.length)} تنبيهاً مغلقاً</span></div>
      ${users.length
        ? `<div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
            <thead><tr><th>المشرف</th><th>الإجراءات المتخذة</th></tr></thead>
            <tbody>${users.map(u => `<tr><td><strong>${esc(u)}</strong></td>
              <td class="pt-num">${toArabicDigits(byUser[u])}</td></tr>`).join("")}</tbody>
          </table></div></div>`
        : `<div class="muted" style="padding:18px;text-align:center">لم تُتّخذ إجراءات بعد.</div>`}
    </div>
  </div>`;
}

/* =========================================================================
   إعدادات دليل الإجراءات
   ========================================================================= */
window.procSet = function (track, i, v) {
  const s = DB.settings || (DB.settings = {});
  if (!s.procedures) s.procedures = {};
  if (!Array.isArray(s.procedures[track])) {
    s.procedures[track] = procList(track).map(x => ({ h: x.h }));
  }
  if (!s.procedures[track][i]) s.procedures[track][i] = { h: "" };
  s.procedures[track][i].h = String(v || "");
};

window.procAdd = function (track) {
  const s = DB.settings || (DB.settings = {});
  if (!s.procedures) s.procedures = {};
  if (!Array.isArray(s.procedures[track])) {
    s.procedures[track] = procList(track).map(x => ({ h: x.h }));
  }
  s.procedures[track].push({ h: "إجراء جديد" });
  mount();
};

window.procDel = function (track, i) {
  if (!needDelOk("هذا الإجراء", function () { window.procDel(track, i); })) return;
  const s = DB.settings || {};
  if (!s.procedures || !Array.isArray(s.procedures[track])) return;
  s.procedures[track].splice(i, 1);
  mount();
};

window.procSave = function () {
  const s = DB.settings || {};
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => {
      showToast(ok === false ? "تعذّر الحفظ" : "حُفظ دليل الإجراءات",
                ok === false ? "warn" : "success");
      mount();
    });
};

function setPanelProcedures() {
  const cfg = alertCfg();

  /* =======================================================================
     «خلّي الشكل بروفيشنال أكتر»: كلُّ مسارٍ بطاقةٌ برأسٍ (أيقونةٌ وعنوانٌ
     ووصفٌ وعددُ الخطوات وزرُّ «إضافة إجراء» بنصّه)، والخطواتُ سُلَّمٌ مرقّمٌ
     متّصلٌ يقول إنّها تدرّج. والدوالُّ كما هي: procAdd · procSet · procDel ·
     procSaveAll، ومعرّفاتُ شروط التنبيه كما هي (al_*).
     ======================================================================= */
  const track = (t, name, hint, icon, tone) => {
    const list = procList(t);
    return `<section class="pr-card pr-${tone}">
    <header class="pr-head">
      <span class="pr-ic">${ic(icon, 19)}</span>
      <div class="pr-ttl"><h3>${name}</h3><p>${hint}</p></div>
      <span class="pr-count">${toArabicDigits(list.length)} خطوات</span>
      <button type="button" class="pr-add" onclick="window.procAdd('${t}')">${ic("plus", 15)}<span>إضافة إجراء</span></button>
    </header>
    <ol class="pr-steps">
      ${list.length ? list.map((p, i) => `<li class="pr-step">
        <span class="pr-n">${toArabicDigits(p.n)}</span>
        <input class="pr-in" value="${esc(p.h)}" aria-label="الإجراء ${toArabicDigits(p.n)}"
          onchange="window.procSet('${t}',${i},this.value)">
        <button type="button" class="pr-del" onclick="window.procDel('${t}',${i})"
          title="حذف الإجراء" aria-label="حذف الإجراء">${ic("trash", 15)}</button>
      </li>`).join("") : `<li class="pr-empty">لا إجراءات بعد — أضف أوّل خطوة</li>`}
    </ol>
  </section>`;
  };
  const cond = (id, label, v, unit, hint) => `<div class="pr-cond">
      <label for="${id}">${label}</label>
      <div class="pr-num"><input id="${id}" type="number" min="1" value="${esc(v)}"><span>${unit}</span></div>
      ${hint ? `<small>${hint}</small>` : ""}
    </div>`;

  return `<div class="lv-wrap pr-pro">
    <div class="pr-note">${ic("info", 17)}<p>الترتيب هو التدرّج: لا يستطيع المشرف اختيار إجراءٍ سبق اتخاذه مع
      الطالب نفسه، فينتقل النظام به إلى الخطوة التالية تلقائياً.</p></div>

    ${track("edu", "الإجراءات التعليمية", "تعثّر التسميع — يتّخذها المشرف التعليمي", "book", "edu")}
    ${track("adm", "الإجراءات الإدارية", "الغياب والانضباط — يتّخذها المشرف الإداري", "shield", "adm")}

    <section class="pr-card">
      <header class="pr-head">
        <span class="pr-ic">${ic("bell", 19)}</span>
        <div class="pr-ttl"><h3>شروط التنبيه</h3><p>متى يولّد النظام بطاقة تنبيه</p></div>
      </header>
      <div class="pr-conds">
        ${cond("al_nr", "أيام حضورٍ بلا تسميع", cfg.noReciteDays, "يوم")}
        ${cond("al_pt", "جلسات ناقصة متتالية", cfg.partialDays, "جلسة")}
        ${cond("al_mm", "مرات عدم التسميع شهرياً", cfg.monthMisses, "مرة")}
        ${cond("al_ar", "أيام غياب متتالية", cfg.absRun, "يوم")}
        ${cond("al_as", "أيام غياب متفرّقة", cfg.absSpread, "يوم")}
        ${cond("al_sd", "خلال كم يوماً", cfg.spreadDays, "يوم")}
        ${cond("al_tm", "مؤقّت المتابعة", cfg.timerHours, "ساعة", "بعدها يُعدّ التنبيه متأخّراً ويظهر للإدارة العليا")}
      </div>
      <footer class="pr-foot">
        <button type="button" class="pr-save" onclick="window.procSaveAll()">${ic("check", 17)}<span>حفظ الكل</span></button>
      </footer>
    </section>
  </div>`;
}

window.procSaveAll = function () {
  const s = DB.settings || (DB.settings = {});
  const num = (id, cur) => { const v = Number(val(id)); return v > 0 ? v : cur; };
  const c = alertCfg();
  s.alNoRecite  = num("#al_nr", c.noReciteDays);
  s.alPartial   = num("#al_pt", c.partialDays);
  s.alMonthMiss = num("#al_mm", c.monthMisses);
  s.alAbsRun    = num("#al_ar", c.absRun);
  s.alAbsSpread = num("#al_as", c.absSpread);
  s.alSpreadDays = num("#al_sd", c.spreadDays);
  s.alTimerHours = num("#al_tm", c.timerHours);
  window.procSave();
};

/* =========================================================================
   النقاط والتحفيز · متجر الجوائز الرقمي
   -------------------------------------------------------------------------
   المواصفات: «منح الطالب نقاطاً مكافئة بناءً على تميّزهم في الحفظ أو
   الحضور، وإدارة متجر الجوائز الاستبدالي الخاص بالمسجد».

   وللمتجر تفصيل صريح:
     • رصيد النقاط الحالي بارزاً أعلى الشاشة.
     • الجوائز المتاحة وتحتها عدد النقاط المطلوبة.
     • عند «شراء» تُخصم النقاط تلقائياً، ويُرسل طلبُ استلامٍ إلى لوحة
       الإدارة ليسلّمها المشرف يدوياً ويغيّر الحالة إلى «تم التسليم».

   الحقلان points و balance كانا موجودين على الطالب بلا شاشةٍ تمنحهما
   ولا تعرضهما: نظام تحفيزٍ معلَنٌ ولم يُبنَ.
   ========================================================================= */

/* points: الرصيد القابل للإنفاق. balance: المكتسب الكلّي — لا ينقص بالشراء،
   فيبقى سجلّ تميّز الطالب مهما أنفق. */
/* الرصيدُ المتاح: المحفوظُ ناقصاً طلباتِ المتجر المعلَّقةَ التي لم تُخصم بعد
   (debited:false — يُنشئها الطالب، ويُخصم ثمنُها عند اعتماد الإدارة) (٤٣٢) */
var PTS_HOLD_MEMO = null, PTS_HOLD_VER = 0;
function ptsHeld(sid) {
  const arr = dbArr("storeOrders");
  if (!PTS_HOLD_MEMO || PTS_HOLD_MEMO.arr !== arr || PTS_HOLD_MEMO.n !== arr.length || PTS_HOLD_MEMO.v !== PTS_HOLD_VER) {
    const map = {};
    arr.forEach(o => {
      if (o && o.debited === false && (o.status === "pending" || o.status === "approved")) {
        const k = String(o.studentId);
        map[k] = (map[k] || 0) + (Number(o.cost) || 0);
      }
    });
    PTS_HOLD_MEMO = { arr, n: arr.length, v: PTS_HOLD_VER, map };
  }
  return PTS_HOLD_MEMO.map[String(sid)] || 0;
}
function ptsOf(st) { return (Number((st || {}).points) || 0) - (st ? ptsHeld(st.id) : 0); }
/* (D1) الرصيدُ المحفوظ كما هو — ptsOf تطرح منه المحجوزَ للطلبات المعلّقة للعرض وللفحص.
   والكتابةُ تُبنى على المحفوظ: كان المنحُ يكتب (المحفوظ − المحجوز + n)، ثمّ يطرح الاعتمادُ
   المحجوزَ ثانيةً، فيُخصم الطلبُ مرّتين (100 محجوز 30 +5 ← 45 بدل 75) */
function ptsStored(st) { return Number((st || {}).points) || 0; }
/* (D2) تصفيرُ النقاط بالنقل — القاعدةُ المكتوبة باقية — يُسجَّل في سجلّ النقاط ويُلغي طلباتِ
   المتجر المعلّقة التي لم تُخصم: كان الرصيدُ يُصفَّر بلا أثرٍ في السجلّ، ويبقى الطلبُ معلّقاً
   يُخصم من رصيدٍ صار صفراً. يُنادى بعد قبول الخادم نقلَ الطالب */
function ptsMoveReset(st, prev, why) {
  if (!st) return;
  const p0 = Number(prev) || 0;
  const u = (STATE && STATE.user) || {};
  if (p0 !== 0) {
    const plog = { id: "pt" + Date.now() + "-" + st.id, studentId: String(st.id), student: st.name || "",
      n: -p0, why: why || "تصفير بالنقل", by: u.name || u.email || "—",
      ts: Date.now(), date: todayISO(), after: 0,
      mosqueId: st.mosqueId || "", complexId: st.complexId != null ? st.complexId : "",
      termId: activeTermId() };
    if (!Array.isArray(DB.pointsLog)) DB.pointsLog = [];
    DB.pointsLog.push(plog);
    persistSet("pointsLog", plog);
  }
  dbArr("storeOrders").forEach(o => {
    if (!o || String(o.studentId) !== String(st.id) || o.status !== "pending" || o.debited !== false) return;
    o.status = "canceled"; o.canceledAt = Date.now(); o.cancelWhy = why || "تصفير بالنقل";
    persistSet("storeOrders", o);
  });
  PTS_HOLD_VER++;
}
function ptsTotal(st) { return Number((st || {}).balance) || 0; }

/* أسباب المنح الجاهزة — تُختصر على المعلّم كتابةَ السبب كل مرة */
const PTS_REASONS = [
  { k: "excel",   h: "تسميع متميّز",      v: 10 },
  { k: "full",    h: "إتمام واجب اليوم",  v: 5  },
  { k: "attend",  h: "مواظبة على الحضور", v: 5  },
  { k: "level",   h: "إنهاء مستوى",       v: 50 },
  { k: "exam",    h: "اجتياز اختبار",     v: 30 },
  { k: "help",    h: "مساعدة زملائه",     v: 5  },
  { k: "custom",  h: "سبب آخر",           v: 0  }
];

/* =========================================================================
   منح النقاط وسحبها
   ========================================================================= */
window.ptsGrant = function (studentId) {
  const st = (cur("students") || []).find(x => String(x.id) === String(studentId));
  if (!st) return;
  /* «قابلةٌ للتحكم من خلال صلاحيات الإدارة»: المفتاحُ points في إدارة
     الصلاحيات — والإداريُّ لا تلزمه، teacherCan تُرجع له السماح. */
  if (!teacherCan("points")) {
    showToast("صلاحيةُ إضافة النقاط غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }

  openModal("منح نقاط — " + (st.name || ""),
    "الرصيد الحالي: " + toArabicDigits(ptsOf(st)) + " نقطة",
    `<input type="hidden" id="pg_sid" value="${esc(st.id)}">
     <div class="pts-reasons">
       ${PTS_REASONS.map(r => `<button type="button" class="pts-reason"
         onclick="window.ptsPick('${jsAttr(r.k)}',${r.v},this)">
         <strong>${esc(r.h)}</strong>${r.v ? `<span>+${toArabicDigits(r.v)}</span>` : ""}
       </button>`).join("")}
     </div>
     <div class="form-grid" style="margin-top:12px">
       <div class="field"><label>عدد النقاط</label>
         <input id="pg_n" type="number" value="10" dir="ltr"></div>
       <div class="field"><label>السبب</label>
         <input id="pg_why" placeholder="يظهر للطالب"></div>
     </div>
     ${noteCard("النقاط الموجبة تُضاف إلى رصيده والمكتسب الكلّي معاً. والسالبة تُخصم من الرصيد وحده، فلا يُمحى سجلّ تميّزه السابق.")}`,
    `<button class="btn btn-primary" onclick="window.ptsGrantDo()">منح</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);

  setTimeout(() => {
    const f = document.querySelector(".pts-reason");
    if (f) f.click();
  }, 30);
};

window.ptsPick = function (k, v, el) {
  const r = PTS_REASONS.find(x => x.k === k);
  const n = document.getElementById("pg_n");
  const w = document.getElementById("pg_why");
  if (n && v) n.value = v;
  if (w && r && k !== "custom") w.value = r.h;
  document.querySelectorAll(".pts-reason").forEach(x => x.classList.remove("on"));
  if (el) el.classList.add("on");
};

window.ptsGrantDo = function () {
  const sid = val("#pg_sid");
  const st = (cur("students") || []).find(x => String(x.id) === String(sid));
  if (!st) return;
  if (!teacherCan("points")) {
    showToast("صلاحيةُ إضافة النقاط غيرُ مفعَّلةٍ لحسابك", "warn"); return;
  }

  const n = Math.round(Number(val("#pg_n")));
  if (!isFinite(n) || n === 0) { showToast("اكتب عدداً غير الصفر", "warn"); return; }

  const why = (val("#pg_why") || "").trim();
  if (!why) { showToast("السبب مطلوب — يظهر للطالب", "warn"); return; }

  const u = (STATE && STATE.user) || {};

  /* (٥٩٠) الرصيدُ يُحفظ أوّلاً؛ فإن رفضه الخادمُ عاد كما كان، ولم يُكتب سجلُّ النقاط
     ولم يُبلَّغ الطالب، وبقيت النافذةُ — ولا يُعلن «مُنح» */
  const _pts = { had: Object.prototype.hasOwnProperty.call(st, "points"), p: st.points,
                 hadB: Object.prototype.hasOwnProperty.call(st, "balance"), b: st.balance };
  st.points = ptsStored(st) + n;
  /* المكتسب الكلّي لا ينقص: هو سجلّ التميّز لا رصيد الإنفاق */
  if (n > 0) st.balance = ptsTotal(st) + n;
  if (st.points < 0) st.points = 0;
  /* الرصيدُ والمكتسبُ وحدَهما (٤٣٥): القاعدةُ تُجيز للمعلّم هذين الحقلين في
     سجلّ الطالب لا السجلَّ كلَّه — فكان الرصيدُ يُردّ ويُكتب سجلُّ النقاط وحده */
  const _w = meUser().role === "teacher"
    ? persistPatch("students", st, ["points", "balance"]) : persistSet("students", st);
  return Promise.resolve(_w).then(ok => {
    if (ok === false) {
      if (_pts.had) st.points = _pts.p; else delete st.points;
      if (_pts.hadB) st.balance = _pts.b; else delete st.balance;
      mount();
      return false;
    }

    const rec = {
      id: "pt" + Date.now(), studentId: String(st.id), student: st.name || "",
      n, why, by: u.name || u.email || "—", ts: Date.now(),
      date: todayISO(), after: st.points,
      /* نطاقُ السجلّ من نطاق الطالب: بدونه يسقط من cur() عند كلّ حسابٍ
         محصورٍ بمسجد — فيُمنح المعلّمُ نقاطاً لا يراها هو ولا مديرُ مسجده. */
      mosqueId: st.mosqueId || "", complexId: st.complexId != null ? st.complexId : "",
      termId: activeTermId()
    };
    if (!Array.isArray(DB.pointsLog)) DB.pointsLog = [];
    DB.pointsLog.push(rec);
    persistSet("pointsLog", rec);

    /* الطالب يرى سبب نقاطه فور منحها */
    try {
      pushNotif({
        key: "pts|" + rec.id,
        toId: String(st.uid || st.id),
        title: n > 0 ? "نقاط جديدة" : "خصم نقاط",
        text: (n > 0 ? "+" : "") + n + " نقطة — " + why,
        type: n > 0 ? "success" : "warn", label: "نقاط"
      });
    } catch (e) { softFail("ptsGrantDo", e); }

    closeModal();
    showToast((n > 0 ? "مُنح " : "خُصم ") + toArabicDigits(Math.abs(n)) +
              " نقطة — الرصيد " + toArabicDigits(st.points), "success");
    mount();
    return true;
  });
};

/* =========================================================================
   الجوائز — تعريفها من الإدارة
   ========================================================================= */
/* =========================================================================
   استحقاق الجائزة — لمن تُتاح
   -------------------------------------------------------------------------
   كانت الجائزة تُعرض لكلّ طالبٍ في النظام: صغيرُها وكبيرُها، المبتدئُ
   والمتقدّم، وطالبُ مسجدٍ يرى جائزةَ مسجدٍ لم يتبرّع له أحد. فمن جمع نقاطه
   يشتري ما لم يُوضع له.

   الاستحقاق هنا بأربعة قيود تجتمع: المنشأة، والحلقات، والمستوى، والعمر.
   وكلّها اختيارية — الفارغ يعني «للجميع».
   ========================================================================= */

/* =========================================================================
   منتقي الطلاب للجائزة
   -------------------------------------------------------------------------
   القائمة قد تبلغ مئاتٍ، فالبحث والتصفية لازمان — واختيارُ ثلاثةٍ من مئتين
   بالتمرير عناءٌ لا يُحتمل.

   والمختارون يبقَون ظاهرين وإن صُفّيت القائمة عنهم: من اختار طالباً ثمّ
   بدّل الحلقة لا يفقد اختياره بلا أثر.
   ========================================================================= */
const RWDP = { q: "", circle: "", picked: [] };

window.rwdPickSet = function (k, v) { RWDP[k] = String(v || ""); rwdPickRender(); };

window.rwdPickOne = function (id, on) {
  const i = RWDP.picked.indexOf(String(id));
  if (on && i === -1) RWDP.picked.push(String(id));
  if (!on && i > -1) RWDP.picked.splice(i, 1);
  rwdPickRender();
};

window.rwdPickAll = function (on) {
  rwdPickList().forEach(st => {
    const i = RWDP.picked.indexOf(String(st.id));
    if (on && i === -1) RWDP.picked.push(String(st.id));
    if (!on && i > -1) RWDP.picked.splice(i, 1);
  });
  rwdPickRender();
};

function rwdPickList() {
  let l = (cur("students") || []).filter(x => x && x.status !== "متوقف");
  if (RWDP.circle) l = l.filter(x => String(x.circleId) === String(RWDP.circle));
  if (RWDP.q) l = l.filter(x => String(x.name || "").indexOf(RWDP.q) > -1);
  return l;
}

function rwdPickRender() {
  const box = document.getElementById("rwPickBox");
  const cnt = document.getElementById("rwPickCount");
  if (!box) return;

  const list = rwdPickList();

  /* المختارون خارج التصفية يُضافون آخراً فلا يختفي اختيارٌ صامتاً */
  const shown = new Set(list.map(x => String(x.id)));
  const extra = RWDP.picked
    .filter(id => !shown.has(id))
    .map(id => (cur("students") || []).find(x => String(x.id) === String(id)))
    .filter(Boolean);

  box.innerHTML = (list.concat(extra).map(st => {
    const on = RWDP.picked.indexOf(String(st.id)) > -1;
    const off = !shown.has(String(st.id));
    return `<label class="pick${on ? " on" : ""}${off ? " out" : ""}"
        title="${off ? "خارج التصفية الحالية" : ""}">
        <input type="checkbox"${on ? " checked" : ""}
          onchange="window.rwdPickOne('${jsAttr(st.id)}',this.checked)">
        <span>${esc(st.name || "—")}</span></label>`;
  }).join("")) || '<span class="muted">لا طلاب</span>';

  if (cnt) {
    cnt.textContent = RWDP.picked.length
      ? toArabicDigits(RWDP.picked.length) + " محدَّد"
      : "بلا تحديد — للجميع";
  }
}

function rwdEligible(r, st) {
  if (!r || !st) return false;
  if (r.status === "موقوفة") return false;
  if (r.qty === 0) return false;                    /* نفدت */

  /* طلابٌ بأعيانهم: إن حُدّدوا فهم وحدهم — لا يُنظر إلى نطاقٍ بعدهم.
     فمن أراد جائزةً لثلاثة طلاب بأسمائهم لا يلزمه حصرُ مسجدٍ ولا مستوى. */
  if (Array.isArray(r.studentIds) && r.studentIds.length) {
    return r.studentIds.indexOf(String(st.id)) > -1;
  }

  /* المنشأة: جائزةُ مسجدٍ لا تُعرض لغير طلابه */
  if (r.mosqueId && String(st.mosqueId || "") !== String(r.mosqueId)) {
    /* قد لا يحمل الطالب المسجد فيُنسب عبر حلقته */
    const c = (cur("circles") || []).find(x => String(x.id) === String(st.circleId));
    if (!c || String(c.mosqueId || "") !== String(r.mosqueId)) return false;
  }

  /* حلقاتٌ بعينها */
  if (Array.isArray(r.circleIds) && r.circleIds.length &&
      r.circleIds.indexOf(String(st.circleId || "")) === -1) return false;

  /* المستوى */
  if (Array.isArray(r.levelIds) && r.levelIds.length &&
      r.levelIds.indexOf(String(st.levelId || "")) === -1) return false;

  /* العمر */
  const age = (st.birth) ? ageFromBirth(st.birth) : null;
  if (age != null) {
    if (r.minAge && age < Number(r.minAge)) return false;
    if (r.maxAge && age > Number(r.maxAge)) return false;
  }

  /* حدّ المرّات: من نالها مرّاتِها لا يراها ثانيةً */
  if (r.perStudent) {
    const had = (cur("storeOrders") || []).filter(o =>
      o && String(o.rewardId) === String(r.id) &&
      String(o.studentId) === String(st.id) &&
      o.status !== "ملغي").length;
    if (had >= Number(r.perStudent)) return false;
  }

  return true;
}

/* جوائز الطالب — تُنادى في المتجر */
function rwdFor(st) {
  return (cur("rewards") || []).filter(r => rwdEligible(r, st));
}

/* وصف الاستحقاق نصّاً — يُعرض للإدارة في جدول الجوائز */
function rwdScopeText(r) {
  if (Array.isArray(r.studentIds) && r.studentIds.length) {
    const names = r.studentIds
      .map(id => (cur("students") || []).find(x => String(x.id) === String(id)))
      .filter(Boolean).map(x => x.name);
    return names.length <= 3
      ? names.join(" · ")
      : names.slice(0, 2).join(" · ") + " و" + toArabicDigits(names.length - 2) + " غيرهم";
  }

  const out = [];
  if (r.mosqueId) {
    const m = (cur("mosques") || []).find(x => String(x.id) === String(r.mosqueId));
    out.push(m ? m.name : "مسجد");
  }
  if (Array.isArray(r.circleIds) && r.circleIds.length) {
    out.push(toArabicDigits(r.circleIds.length) + " حلقة");
  }
  if (Array.isArray(r.levelIds) && r.levelIds.length) {
    out.push(toArabicDigits(r.levelIds.length) + " مستوى");
  }
  if (r.minAge || r.maxAge) {
    out.push("العمر " + (r.minAge ? toArabicDigits(r.minAge) : "") +
             (r.minAge && r.maxAge ? "–" : "") + (r.maxAge ? toArabicDigits(r.maxAge) : "+"));
  }
  if (r.perStudent) out.push("مرّة" + (Number(r.perStudent) > 1
    ? " ×" + toArabicDigits(r.perStudent) : "") + " لكلّ طالب");

  return out.length ? out.join(" · ") : "للجميع";
}

window.rwdForm = function (id) {
  const r = id ? (cur("rewards") || []).find(x => String(x.id) === String(id)) : null;

  /* حالة المنتقي تُهيّأ من الجائزة: فتحُ نموذجٍ بعد آخر لا يرث اختياره */
  RWDP.q = ""; RWDP.circle = "";
  RWDP.picked = (r && Array.isArray(r.studentIds)) ? r.studentIds.map(String) : [];

  openModal(r ? "تعديل الجائزة" : "جائزة جديدة", "",
    `<input type="hidden" id="rw_id" value="${r ? esc(r.id) : ""}">
     <div class="form-grid">
       <div class="field full"><label>اسم الجائزة <span class="req">*</span></label>
         <input id="rw_name" value="${r ? esc(r.name || "") : ""}"
           placeholder="مثال: مصحف فاخر"></div>
       <div class="field"><label>النقاط المطلوبة <span class="req">*</span></label>
         <input id="rw_cost" type="number" min="1" dir="ltr"
           value="${r ? esc(r.cost || "") : "100"}"></div>
       <div class="field"><label>الكمية المتاحة</label>
         <input id="rw_qty" type="number" min="0" dir="ltr"
           value="${r ? esc(r.qty != null ? r.qty : "") : ""}" placeholder="بلا حد"></div>
       <div class="field full"><label>وصف مختصر</label>
         <input id="rw_desc" value="${r ? esc(r.desc || "") : ""}"></div>
       ${photoField("rw_photo", r ? (r.photo || "") : "", "صورة الجائزة")}
       <div class="field"><label>الحالة</label>
         <select id="rw_status">
           <option value="متاحة"${!r || r.status !== "موقوفة" ? " selected" : ""}>متاحة</option>
           <option value="موقوفة"${r && r.status === "موقوفة" ? " selected" : ""}>موقوفة</option>
         </select></div>

       <div class="field"><label>الحجم / الفئة</label>
         <select id="rw_size">${["صغيرة", "متوسطة", "كبيرة", "كبرى"].map(x =>
           `<option${(r ? r.size : "متوسطة") === x ? " selected" : ""}>${x}</option>`).join("")}</select>
         <small style="font-size:11px;color:var(--text-faint)">
           للتصنيف والعرض — لا يُغيّر النقاط</small></div>

       <!-- الاستحقاق: الفارغ يعني «للجميع» -->
       <div class="field full" style="margin-top:6px">
         <div class="fld-sep">لمن تُتاح</div></div>

       <div class="field"><label>المسجد</label>
         <select id="rw_mosque">
           <option value="">— كلّ المساجد —</option>
           ${(cur("mosques") || []).map(m => `<option value="${esc(m.id)}"${
             r && String(r.mosqueId) === String(m.id) ? " selected" : ""}>${esc(m.name)}</option>`).join("")}
         </select></div>

       <div class="field"><label>مرّات لكلّ طالب</label>
         <input id="rw_per" type="number" min="0" dir="ltr" placeholder="بلا حدّ"
           value="${r && r.perStudent ? esc(r.perStudent) : ""}"></div>

       <div class="field"><label>من عمر</label>
         <input id="rw_minage" type="number" min="0" max="120" dir="ltr" placeholder="—"
           value="${r && r.minAge ? esc(r.minAge) : ""}"></div>

       <div class="field"><label>إلى عمر</label>
         <input id="rw_maxage" type="number" min="0" max="120" dir="ltr" placeholder="—"
           value="${r && r.maxAge ? esc(r.maxAge) : ""}"></div>

       <div class="field full"><label>طلابٌ بأعيانهم</label>
         <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
           <select class="mig-dest" onchange="window.rwdPickSet('circle',this.value)"
             style="max-width:170px">
             <option value="">كلّ الحلقات</option>
             ${(cur("circles") || []).filter(c => c.status !== "متوقف").map(c =>
               `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}
           </select>
           <input class="mig-dest" placeholder="ابحث بالاسم" style="max-width:150px"
             oninput="window.rwdPickSet('q',this.value)">
           <button type="button" class="btn btn-ghost btn-sm"
             onclick="window.rwdPickAll(true)">تحديد الظاهر</button>
           <button type="button" class="btn btn-ghost btn-sm"
             onclick="window.rwdPickAll(false)">إلغاء</button>
           <span id="rwPickCount" class="muted"
             style="font-size:12px;align-self:center;margin-inline-start:auto"></span>
         </div>
         <div class="pick-box" id="rwPickBox"></div>
         <small style="font-size:11px;color:var(--text-faint)">
           بلا تحديد: تُتاح لكلّ طالبٍ يستوفي القيود أدناه</small></div>

       <div class="field full"><label>حلقاتٌ بعينها</label>
         <div class="pick-box">${(cur("circles") || []).filter(c => c.status !== "متوقف")
           .map(c => {
             const on = r && Array.isArray(r.circleIds) && r.circleIds.indexOf(String(c.id)) > -1;
             return `<label class="pick${on ? " on" : ""}">
               <input type="checkbox" class="rw-circle" value="${esc(c.id)}"${on ? " checked" : ""}
                 onchange="this.closest('.pick').classList.toggle('on',this.checked)">
               <span>${esc(c.name)}</span></label>`;
           }).join("") || '<span class="muted">لا حلقات</span>'}</div></div>

       <div class="field full"><label>مستوياتٌ بعينها</label>
         <div class="pick-box">${(cur("levels") || []).filter(l => l.status !== "موقوف")
           .map(l => {
             const on = r && Array.isArray(r.levelIds) && r.levelIds.indexOf(String(l.id)) > -1;
             return `<label class="pick${on ? " on" : ""}">
               <input type="checkbox" class="rw-level" value="${esc(l.id)}"${on ? " checked" : ""}
                 onchange="this.closest('.pick').classList.toggle('on',this.checked)">
               <span>${esc(l.name)}</span></label>`;
           }).join("") || '<span class="muted">لا مستويات</span>'}</div></div>
     </div>`,
    `<button class="btn btn-primary" onclick="window.rwdSave()">${r ? "حفظ" : "إضافة"}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);

  /* المنتقي يُرسم بعد فتح النافذة: عناصره غير موجودةٍ قبلها */
  setTimeout(rwdPickRender, 0);
};

window.rwdSave = function () {
  if (!canEditMotivation()) { showToast("إدارة الجوائز للمدير", "warn"); return; }

  const id = val("#rw_id");
  const name = (val("#rw_name") || "").trim();
  if (!name) { showToast("اسم الجائزة مطلوب", "warn"); return; }

  const cost = Math.round(Number(val("#rw_cost")));
  if (!isFinite(cost) || cost < 1) { showToast("النقاط المطلوبة رقم موجب", "warn"); return; }

  const qtyRaw = val("#rw_qty");
  const old = id ? (cur("rewards") || []).find(x => String(x.id) === String(id)) : null;

  const rec = Object.assign({}, old || {}, {
    id: id || "rw" + Date.now(),
    name, cost,
    /* الفراغ يعني بلا حدّ — والصفر يعني نفادها */
    qty: qtyRaw === "" ? null : Math.max(0, Math.round(Number(qtyRaw)) || 0),
    desc: val("#rw_desc") || "",
    /* صورةُ الجائزة: يراها الطالبُ في المتجر — تُصغَّر كبقيّة الصور */
    photo: photoVal("rw_photo", old ? (old.photo || "") : ""),
    status: val("#rw_status") || "متاحة",
    size: val("#rw_size") || "متوسطة",

    /* الاستحقاق: الفارغ يعني «للجميع» فلا يُحفظ صفراً يُفهم قيداً */
    mosqueId: val("#rw_mosque") || "",
    perStudent: Number(val("#rw_per")) || 0,
    minAge: Number(val("#rw_minage")) || 0,
    maxAge: Number(val("#rw_maxage")) || 0,
    /* الطلاب المعيَّنون: إن حُدّدوا فهم وحدهم */
    studentIds: RWDP.picked.slice(),
    circleIds: [...document.querySelectorAll(".rw-circle:checked")].map(x => String(x.value)),
    levelIds: [...document.querySelectorAll(".rw-level:checked")].map(x => String(x.value)),

    complexId: STATE.complexId || "",
    ts: Date.now()
  });

  if (!Array.isArray(DB.rewards)) DB.rewards = [];
  const i = DB.rewards.findIndex(x => String(x.id) === String(rec.id));
  /* (٥٠٩) «حُدّثت/أُضيفت» بعد قبول الخادم — وإن رُفض تعود الجائزةُ كما كانت أو تُرفع */
  const _old = i > -1 ? DB.rewards[i] : null;
  if (i > -1) DB.rewards[i] = rec; else DB.rewards.push(rec);
  return Promise.resolve(persistSet("rewards", rec)).then(ok => {
    if (ok === false) {
      const j = DB.rewards.indexOf(rec);
      if (j > -1) { if (_old) DB.rewards[j] = _old; else DB.rewards.splice(j, 1); }
      mount(); return false;
    }
    closeModal();
    showToast(id ? "حُدّثت الجائزة" : "أُضيفت الجائزة", "success");
    mount();
    return true;
  });
};

window.rwdDelete = function (id) {
  const r = (cur("rewards") || []).find(x => String(x.id) === String(id));
  if (!r) return;
  const orders = (cur("storeOrders") || []).filter(o => String(o.rewardId) === String(id)).length;

  openModal("حذف الجائزة", "",
    noteCard(`ستُحذف <strong>${esc(r.name)}</strong> نهائياً.` +
      (orders ? ` وطلبات استلامها (${toArabicDigits(orders)}) تبقى في السجل.` : "")),
    `<button class="btn btn-danger" onclick="window.rwdDeleteDo('${jsAttr(id)}')">حذف</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.rwdDeleteDo = function (id) {
  if (!canEditMotivation()) { showToast("حذف الجوائز للمدير", "warn"); return; }

  const i = (DB.rewards || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.rewards.splice(i, 1); persistDelete("rewards", id); }
  closeModal();
  showToast("حُذفت الجائزة", "success");
  mount();
};

/* =========================================================================
   الشراء — من واجهة الطالب
   ========================================================================= */
window.storeBuy = function (rewardId) {
  const st = activeStudent();
  const r = (cur("rewards") || []).find(x => String(x.id) === String(rewardId));
  if (!st || !r) return;

  const have = ptsOf(st), need = Number(r.cost) || 0;

  if (have < need) {
    openModal("رصيدك لا يكفي", r.name || "",
      noteCard(`تحتاج <strong>${toArabicDigits(need - have)}</strong> نقطة أخرى.
        رصيدك الآن <strong>${toArabicDigits(have)}</strong> من <strong>${toArabicDigits(need)}</strong>.
        <br>واصل تسميعك وحضورك — النقاط تُمنح على التميّز.`),
      `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
    return;
  }

  if (r.qty === 0) { showToast("نفدت هذه الجائزة", "warn"); return; }

  openModal("تأكيد الاستبدال", r.name || "",
    noteCard(`ستُخصم <strong>${toArabicDigits(need)}</strong> نقطة من رصيدك،
      ويصل طلبك إلى المشرف ليسلّمك الجائزة في المسجد.
      <br>رصيدك بعد الاستبدال: <strong>${toArabicDigits(have - need)}</strong> نقطة.`),
    `<button class="btn btn-primary" onclick="window.storeBuyDo('${jsAttr(rewardId)}')">تأكيد</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.storeBuyDo = function (rewardId) {
  const st = activeStudent();
  const r = (cur("rewards") || []).find(x => String(x.id) === String(rewardId));
  if (!st || !r) return;

  const need = Number(r.cost) || 0;
  /* يُعاد التحقّق عند التنفيذ: قد تكون النقاط أُنفقت في نافذةٍ أخرى */
  if (ptsOf(st) < need) { showToast("رصيدك لم يعد يكفي", "warn"); closeModal(); return; }
  if (r.qty === 0) { showToast("نفدت هذه الجائزة", "warn"); closeModal(); return; }

  /* الحارس في الشراء لا في العرض: إخفاء البطاقة لا يمنع نداءها */
  if (!rwdEligible(r, st)) {
    showToast("هذه الجائزة ليست متاحةً لك", "warn"); closeModal(); return;
  }

  /* =====================================================================
     الطالبُ يطلب، والإدارةُ تخصم (٤٣٢)
     ---------------------------------------------------------------------
     كان الشراءُ يكتب رصيدَ الطالب وكميّةَ الجائزة وسجلَّ النقاط من جلسة
     الطالب — والقواعدُ لا تُجيز له ذلك (لو أجازته لزاد رصيدَه بيده)، فيُردّ
     كلُّه على الخادم ويبقى الخصمُ في جهازه وحده. فيُكتب الطلبُ وحدَه معلَّقاً
     لم يُخصم (debited:false) بسعر الجائزة كما هو، ويُطرح من رصيده المعروض
     حتى تعتمده الإدارة فيُخصم فعلاً. ومن الإدارة نفسِها يبقى كما كان.
     ===================================================================== */
  const _role = meUser().role || "";
  const selfBuy = _role === "student" || _role === "parent";

  if (!selfBuy) {
    st.points = ptsStored(st) - need;
    persistSet("students", st);
    if (r.qty != null && r.qty > 0) { r.qty = r.qty - 1; persistSet("rewards", r); }
  }

  const order = {
    id: "so" + Date.now(),
    studentId: String(st.id), student: st.name || "",
    circleId: st.circleId || "", mosqueId: st.mosqueId || "",
    rewardId: String(r.id), reward: r.name || "", cost: r.cost != null ? r.cost : need,
    status: "pending",            /* pending · delivered · canceled */
    debited: !selfBuy,
    ts: Date.now(), date: todayISO(),
    termId: activeTermId()
  };
  if (!Array.isArray(DB.storeOrders)) DB.storeOrders = [];
  DB.storeOrders.push(order);
  PTS_HOLD_VER++;
  /* الطلبُ من الطالب يُكتب بحقوله وحدَها — لا ختمَ نطاقٍ ولا ترتيب: القاعدةُ
     تفحص شكلَه، والمسجدُ فيه من سجلّ الطالب نفسِه */
  /* (٤٨٧) طلبُ الطالب: «تم الاستبدال» وتنبيهُ المشرف بعد ردّ الخادم — كانا يسبقانه،
     فيُبشَّر الطالبُ ويُنبَّه المشرفُ بطلبٍ رُفض (والطلبُ نفسُه كان يُرفع إن رُفض) */
  if (selfBuy) {
    return Promise.resolve(persistPatch("storeOrders", order, Object.keys(order).filter(k => k !== "id")))
      .then(ok => {
        if (ok === false) {
          const i = DB.storeOrders.indexOf(order);
          if (i > -1) DB.storeOrders.splice(i, 1);
          PTS_HOLD_VER++;
          mount();
          return false;
        }
        _finish();
        return true;
      });
  } else {
    persistSet("storeOrders", order);
  }

  /* سحبٌ مسجَّل في دفتر النقاط: لا يُخصم رصيد بلا أثر */
  if (!selfBuy) {
    const plog = {
      id: "pt" + Date.now(), studentId: String(st.id), student: st.name || "",
      n: -need, why: "استبدال: " + (r.name || ""), by: "المتجر",
      ts: Date.now(), date: todayISO(), after: st.points, orderId: order.id
    };
    if (!Array.isArray(DB.pointsLog)) DB.pointsLog = [];
    DB.pointsLog.push(plog);
    persistSet("pointsLog", plog);
  }

  _finish();

  function _finish() {
    try {
      pushNotif({
        key: "order|" + order.id, toRole: "supervisor",
        title: "طلب استلام جائزة",
        text: (st.name || "طالب") + " استبدل " + toArabicDigits(need) +
              " نقطة بـ«" + (r.name || "") + "» — بانتظار التسليم.",
        type: "info", label: "متجر"
      });
    } catch (e) { softFail("_finish", e); }

    closeModal();
    showToast("تم الاستبدال — راجع المشرف لاستلام جائزتك", "success");
    mount();
  }
};

/* =========================================================================
   تسليم الطلبات — لوحة الإدارة
   ========================================================================= */
window.orderDeliver = function (orderId) {
  if (!canEditMotivation()) { showToast("تسليم الجوائز للمدير", "warn"); return; }

  const o = (cur("storeOrders") || []).find(x => String(x.id) === String(orderId));
  if (!o) return;
  const u = (STATE && STATE.user) || {};
  /* (٥٧٢) يُفحص الرصيد، ثمّ يُحفظ التسليم، ولا يُخصم إلا بعد قبوله */
  const _need = o.debited === false;
  const _st = _need ? orderDebitCheck(o) : null;
  if (_need && !_st) return;
  const _snap = JSON.parse(JSON.stringify(o));
  o.status = "delivered";
  o.deliveredAt = Date.now();
  o.deliveredBy = u.name || u.email || "";
  if (_need) o.debited = true;
  return saveOrUndo("storeOrders", o, () => recRestore(o, _snap)).then(ok => {
    if (!ok) return false;
    if (_need) orderDebitApply(o, _st);
    showToast("سُجّل تسليم " + (o.reward || "") + " لـ" + (o.student || ""), "success");
    mount();
    return true;
  });
};

window.orderCancel = function (orderId) {
  const o = (cur("storeOrders") || []).find(x => String(x.id) === String(orderId));
  if (!o || o.status !== "pending") return;

  openModal("إلغاء الطلب", o.student || "",
    noteCard(`ستُعاد <strong>${toArabicDigits(o.cost)}</strong> نقطة إلى رصيد الطالب،
      وتعود الجائزة إلى المتجر.`),
    `<button class="btn btn-danger" onclick="window.orderCancelDo('${jsAttr(orderId)}')">إلغاء الطلب</button>
     <button class="btn btn-ghost" data-action="close-modal">تراجع</button>`);
};

/* خصمُ طلبٍ أنشأه الطالب ولم يُخصم بعد — عند الاعتماد أو التسليم (٤٣٢).
   يُرجع false إن لم يكفِ الرصيد، فلا يُعتمد الطلب. */
function orderDebit(o) {
  if (!o || o.debited !== false) return true;
  const st = orderDebitCheck(o);
  if (!st) return false;
  orderDebitApply(o, st);
  return true;
}
/* (٥٧٢) الخصمُ قسمان: فحصُ الرصيد بلا كتابة، ثمّ الكتابة. الاعتمادُ والتسليمُ يفحصان
   أوّلاً، ثمّ يحفظان الطلبَ، ولا يُخصم إلا بعد قبول الخادم للطلب — كان الخصمُ يُكتب قبل
   حفظ الطلب، فإن رُفض الطلبُ بقي «معلّقاً غيرَ مخصوم» على الخادم والنقاطُ مخصومة،
   فيخصمها الاعتمادُ التالي ثانيةً */
function orderDebitCheck(o) {
  const st = (cur("students") || []).find(x => String(x.id) === String(o.studentId));
  const cost = Number(o.cost) || 0;
  if (!st) { showToast("لم يُعثر على سجلّ الطالب", "warn"); return null; }
  const saved = Number(st.points) || 0;
  if (saved < cost) {
    showToast("رصيدُ " + (st.name || "الطالب") + " (" + toArabicDigits(saved) + ") لا يكفي لهذا الطلب (" +
              toArabicDigits(cost) + ") — ارفضه أو انتظر", "warn");
    return null;
  }
  return st;
}
function orderDebitApply(o, st) {
  const cost = Number(o.cost) || 0;
  const saved = Number(st.points) || 0;
  st.points = saved - cost;
  persistSet("students", st);
  const r = (cur("rewards") || []).find(x => String(x.id) === String(o.rewardId));
  if (r && r.qty != null && r.qty > 0) { r.qty = r.qty - 1; persistSet("rewards", r); }
  const plog = {
    id: "pt" + Date.now(), studentId: String(st.id), student: st.name || "",
    n: -cost, why: "استبدال: " + (o.reward || ""), by: "المتجر",
    ts: Date.now(), date: todayISO(), after: st.points, orderId: o.id
  };
  if (!Array.isArray(DB.pointsLog)) DB.pointsLog = [];
  DB.pointsLog.push(plog);
  persistSet("pointsLog", plog);
  o.debited = true;
  PTS_HOLD_VER++;
  return true;
}

/* ردُّ نقاط الطلب وإعادةُ الجائزة إلى المتجر — للإلغاء وللرفض سواء */
function orderGiveBack(o, why) {
  /* طلبٌ لم يُخصم بعد لا يُردّ له شيء — لم يُؤخذ منه شيء (٤٣٢) */
  if (o && o.debited === false) { PTS_HOLD_VER++; return; }
  const st = (cur("students") || []).find(x => String(x.id) === String(o.studentId));
  if (st) {
    /* تُردّ النقاط: الإلغاء لا يُضيع رصيد الطالب */
    st.points = ptsStored(st) + (Number(o.cost) || 0);
    persistSet("students", st);

    const plog = {
      id: "pt" + Date.now(), studentId: String(st.id), student: st.name || "",
      n: Number(o.cost) || 0, why: why + (o.reward || ""),
      by: meUser().name || "—",
      ts: Date.now(), date: todayISO(), after: st.points
    };
    if (!Array.isArray(DB.pointsLog)) DB.pointsLog = [];
    DB.pointsLog.push(plog);
    persistSet("pointsLog", plog);
  }

  const r = (cur("rewards") || []).find(x => String(x.id) === String(o.rewardId));
  if (r && r.qty != null) { r.qty = (Number(r.qty) || 0) + 1; persistSet("rewards", r); }
}

window.orderCancelDo = function (orderId) {
  if (!canEditMotivation()) { showToast("إلغاء الطلبات للمدير", "warn"); return; }

  const o = (cur("storeOrders") || []).find(x => String(x.id) === String(orderId));
  if (!o) return;

  /* (٥١٢) حالةُ الطلب تُحفظ أوّلاً، وردُّ النقاط والكميّة و«أُلغي» بعد قبول الخادم —
     كانت النقاطُ تُردّ والطلبُ باقٍ معلَّقاً إن رُفض. وإن رُفض يعود الطلبُ كما كان */
  const _snap = JSON.parse(JSON.stringify(o));
  o.status = "canceled";
  o.canceledAt = Date.now();
  return Promise.resolve(persistSet("storeOrders", o)).then(ok => {
    if (ok === false) {
      Object.keys(o).forEach(k => { if (!Object.prototype.hasOwnProperty.call(_snap, k)) delete o[k]; });
      Object.assign(o, _snap);
      PTS_HOLD_VER++;
      mount(); return false;
    }
    orderGiveBack(o, "إلغاء استبدال: ");
    closeModal();
    showToast("أُلغي الطلب ورُدّت النقاط", "success");
    mount();
    return true;
  });
};

/* الموافقةُ على الطلب: خطوةٌ بين الطلب والتسليم يراها الطالبُ في شاشته */
window.orderApprove = function (orderId) {
  if (!canEditMotivation()) { showToast("اعتماد الطلبات للمدير", "warn"); return; }
  const o = (cur("storeOrders") || []).find(x => String(x.id) === String(orderId));
  if (!o || o.status !== "pending") return;
  const u = (STATE && STATE.user) || {};
  /* (٥٧٢) يُفحص الرصيد، ثمّ يُحفظ الاعتماد، ولا يُخصم ولا يُبلَّغ الطالب إلا بعد قبوله */
  const _need = o.debited === false;
  const _st = _need ? orderDebitCheck(o) : null;
  if (_need && !_st) return;
  const _snap = JSON.parse(JSON.stringify(o));
  o.status = "approved";
  o.approvedAt = Date.now();
  o.approvedBy = u.name || u.email || "";
  if (_need) o.debited = true;
  return saveOrUndo("storeOrders", o, () => recRestore(o, _snap)).then(ok => {
    if (!ok) return false;
    if (_need) orderDebitApply(o, _st);
    try {
      pushNotif({
        key: "ordok|" + o.id, studentId: String(o.studentId),
        title: "تمت الموافقة على طلبك",
        text: "طلبُك «" + (o.reward || "") + "» اعتُمد — راجع مشرفك لاستلامه.",
        type: "success", label: "المتجر"
      });
    } catch (e) { softFail("orderApprove", e); }
    showToast("اعتُمد طلب " + (o.student || ""), "success");
    mount();
    return true;
  });
};

/* الرفض: تُردّ النقاط كما في الإلغاء، ويُسجَّل السببُ ليراه الطالب */
window.orderReject = function (orderId) {
  const o = (cur("storeOrders") || []).find(x => String(x.id) === String(orderId));
  if (!o || !ordIsOpen(o)) return;

  openModal("رفض الطلب", o.student || "",
    noteCard(`ستُعاد <strong>${toArabicDigits(o.cost)}</strong> نقطة إلى رصيد الطالب،
      وتعود الجائزة إلى المتجر.`) +
    `<div class="field full"><label>سبب الرفض (يراه الطالب)</label>
      <input id="ord_why" placeholder="مثال: الجائزة غير متوفّرة حالياً"></div>`,
    `<button class="btn btn-danger" onclick="window.orderRejectDo('${jsAttr(orderId)}')">رفض الطلب</button>
     <button class="btn btn-ghost" data-action="close-modal">تراجع</button>`);
};

window.orderRejectDo = function (orderId) {
  if (!canEditMotivation()) { showToast("رفض الطلبات للمدير", "warn"); return; }

  const o = (cur("storeOrders") || []).find(x => String(x.id) === String(orderId));
  if (!o) return;

  /* (٥١٣) حالةُ الطلب تُحفظ أوّلاً، وردُّ النقاط وتنبيهُ الطالب و«رُفض» بعد قبول الخادم */
  const _snap = JSON.parse(JSON.stringify(o));
  const u = (STATE && STATE.user) || {};
  o.status = "rejected";
  o.rejectedAt = Date.now();
  o.rejectedBy = u.name || u.email || "";
  o.rejectWhy = (val("#ord_why") || "").trim();
  return Promise.resolve(persistSet("storeOrders", o)).then(ok => {
  if (ok === false) {
    Object.keys(o).forEach(k => { if (!Object.prototype.hasOwnProperty.call(_snap, k)) delete o[k]; });
    Object.assign(o, _snap);
    PTS_HOLD_VER++;
    mount(); return false;
  }
  orderGiveBack(o, "رفض استبدال: ");

  try {
    pushNotif({
      key: "ordno|" + o.id, studentId: String(o.studentId),
      title: "طلبك لم يُقبل",
      text: "طلبُك «" + (o.reward || "") + "» رُفض" +
            (o.rejectWhy ? " — " + o.rejectWhy : "") + "، ورُدّت نقاطُك.",
      type: "warn", label: "المتجر"
    });
  } catch (e) { softFail("orderRejectDo", e); }

  closeModal();
  showToast("رُفض الطلب ورُدّت النقاط", "success");
  mount();
  return true;
  });
};

/* =========================================================================
   شاشتا النقاط: لوحة الإدارة ومتجر الطالب
   ========================================================================= */

const PTS = { tab: "students", q: "" };
window.ptsTab = function (t) { PTS.tab = t; mount(); };
window.ptsSearch = function (v) { PTS.q = String(v || "").trim(); mount(); };

function ptsRank() {
  return (cur("students") || [])
    .filter(s => s && s.status !== "متوقف")
    .sort((a, b) => ptsTotal(b) - ptsTotal(a));
}

/* =========================================================================
   حالاتُ طلب الاستبدال
   -------------------------------------------------------------------------
   كانت ثلاثاً (معلَّق · سُلّمت · أُلغيت) فلا يعرف الطالبُ أنُظر في طلبه أم
   لا. صارت سلسلةً يفهمها: قيد المراجعة ← تمت الموافقة ← تم تسليم الجائزة،
   ويقطعها الرفضُ أو الإلغاء. والقديمُ باقٍ كما هو: pending و delivered و
   canceled لم تتغيّر دلالتُها، وما تُحدثه الإدارةُ من حالاتٍ أخرى يُعرض
   باسمه كما هو ولا يسقط من الشاشة.
   ========================================================================= */
const ORD_STATUS = {
  pending:   { h: "قيد المراجعة",    t: "wait" },
  approved:  { h: "تمت الموافقة",     t: "ok"   },
  rejected:  { h: "تم رفض الطلب",     t: "bad"  },
  delivered: { h: "تم تسليم الجائزة", t: "done" },
  canceled:  { h: "أُلغي الطلب",      t: "bad"  }
};
/* الحالتان اللتان ما زال الطلبُ فيهما عند الإدارة */
const ORD_OPEN = ["pending", "approved"];

function ordStatus(s) {
  const k = String(s || "pending");
  return ORD_STATUS[k] || { h: k, t: "wait" };
}
function ordIsOpen(o) {
  return ORD_OPEN.indexOf(String((o || {}).status || "pending")) > -1;
}

function pendingOrders() {
  return (cur("storeOrders") || []).filter(ordIsOpen)
    .sort((a, b) => (a.ts || 0) - (b.ts || 0));
}

/* لوحة «النقاط والتحفيز» — للإدارة والمشرف والمعلّم */
function adminPoints() {
  /* التحفيز تربويّ: يراه المعلّم والمشرف. وإدارة الجوائز والطلبات للإدارة
     والمشرف — لا للمعلّم، لئلّا يُنشئ جوائز أو يمنح رصيداً بلا حدّ. */
  const finRO = !canEditMotivation();
  const seeFin = canEditMotivation();

  const pend = pendingOrders();
  const tabs = [
    ["students", "الطلاب والنقاط", ptsRank().length],
    ...(seeFin ? [
      ["orders", "طلبات الاستلام", pend.length],
      ["rewards", "الجوائز", (cur("rewards") || []).length]
    ] : []),
    ["log", "سجل النقاط", (cur("pointsLog") || []).length]
  ];

  /* تبويبٌ مالي مفتوحٌ لمن لا يراه: يُردّ إلى الطلاب */
  if (!seeFin && (PTS.tab === "orders" || PTS.tab === "rewards")) PTS.tab = "students";

  const bar = `<div class="fx-tabs">${tabs.map(t =>
    `<button class="fx-tab${PTS.tab === t[0] ? " on" : ""}"
      onclick="window.ptsTab('${t[0]}')"><span>${esc(t[1])}</span>
      <b>${toArabicDigits(t[2])}</b></button>`).join("")}</div>`;

  return `<div class="page">
    ${pageHead("النقاط والتحفيز", "منح النقاط على التميّز، وإدارة متجر الجوائز")}
    ${bar}
    ${PTS.tab === "orders" ? ptsOrdersPanel()
      : PTS.tab === "rewards" ? ptsRewardsPanel()
      : PTS.tab === "log" ? ptsLogPanel()
      : ptsStudentsPanel()}
  </div>`;
}

function ptsStudentsPanel() {
  let list = ptsRank();
  if (PTS.q) list = list.filter(s => String(s.name || "").indexOf(PTS.q) > -1);

  const rows = list.length ? list.map((s, i) => `<tr>
      <td class="pt-num">${i < 3 && ptsTotal(s) > 0
        ? `<span class="pts-medal m${i + 1}">${toArabicDigits(i + 1)}</span>`
        : toArabicDigits(i + 1)}</td>
      <td><div class="td-name"><div class="mini-avatar">${initials(s.name)}</div>
        <div><div class="td-strong">${esc(s.name || "—")}</div>
        <div class="muted" style="font-size:11.5px">${esc(s.circle || "—")}</div></div></div></td>
      <td class="pt-num"><strong style="font-size:15px">${toArabicDigits(ptsOf(s))}</strong></td>
      <td class="pt-num muted">${toArabicDigits(ptsTotal(s))}</td>
      <td class="pt-actions">
        <button class="btn btn-primary btn-sm" onclick="window.ptsGrant('${jsAttr(s.id)}')">
          منح نقاط</button></td>
    </tr>`).join("")
    : `<tr><td colspan="5" style="text-align:center;padding:26px" class="muted">
        ${PTS.q ? "لا نتائج للبحث." : "لا طلاب."}</td></tr>`;

  return `<div class="card">
    <div class="fac-toolbar">
      <div class="fac-searchbox">${ic("search", 17)}
        <input placeholder="ابحث باسم الطالب"
        value="${esc(PTS.q)}" oninput="window.ptsSearch(this.value)"></div>
    </div>
    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th style="width:56px">#</th><th>الطالب</th>
        <th>الرصيد</th><th>المكتسب الكلّي</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div></div>
  </div>`;
}

function ptsOrdersPanel() {
  const pend = pendingOrders();
  const done = (cur("storeOrders") || []).filter(o => !ordIsOpen(o))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 30);

  const row = (o, isPend) => `<tr>
    <td><strong>${esc(o.student || "—")}</strong></td>
    <td>${esc(o.reward || "—")}</td>
    <td class="pt-num">${toArabicDigits(o.cost || 0)}</td>
    <td class="muted" style="font-size:12px">${esc(o.date || "")}</td>
    <td><span class="pt-badge ord-${ordStatus(o.status).t}">${
      esc(ordStatus(o.status).h)}</span></td>
    <td class="pt-actions">${isPend
      ? `${o.status === "pending"
            ? `<button class="btn btn-ghost btn-sm" onclick="window.orderApprove('${jsAttr(o.id)}')">
                موافقة</button>` : ""}
         <button class="btn btn-primary btn-sm" onclick="window.orderDeliver('${jsAttr(o.id)}')">
          تم التسليم</button>
         <button class="row-btn cp-danger" onclick="window.orderReject('${jsAttr(o.id)}')"
           title="رفض">${ic("x", 14)}</button>
         <button class="row-btn" onclick="window.orderCancel('${jsAttr(o.id)}')"
           title="إلغاء">${ic("trash", 14)}</button>`
      : `<span class="muted" style="font-size:11.5px">${
          esc(o.deliveredBy || o.rejectedBy || "")}</span>`}</td>
  </tr>`;

  return `<div class="card">
    <div class="fac-toolbar"><div><strong style="font-size:15px">طلبات قيد المعالجة</strong>
      <div class="muted" style="font-size:11.5px;margin-top:2px">
        وافق على الطلب ثمّ سلّم الجائزة في المسجد وسجّل التسليم هنا</div></div></div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>الطالب</th><th>الجائزة</th><th>النقاط</th>
        <th>التاريخ</th><th>الحالة</th><th></th></tr></thead>
      <tbody>${pend.length ? pend.map(o => row(o, true)).join("")
        : `<tr><td colspan="6" style="text-align:center;padding:26px" class="muted">
            لا طلبات معلَّقة.</td></tr>`}</tbody>
    </table></div></div>

    ${done.length ? `<div class="fac-toolbar" style="border-top:1px solid var(--border-soft)">
        <strong style="font-size:14px">السجل</strong></div>
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
        <tbody>${done.map(o => row(o, false)).join("")}</tbody></table></div></div>` : ""}
  </div>`;
}

function ptsRewardsPanel() {
  const list = cur("rewards") || [];

  const rows = list.length ? list.map(r => `<tr${r.status === "موقوفة" ? ' style="opacity:.55"' : ""}>
      <td><div class="td-name">
        <div class="rwd-thumb">${r.photo
          ? `<img src="${esc(r.photo)}" alt="">` : ic("gift", 16)}</div>
        <div><div class="td-strong">${esc(r.name || "—")}</div>
        ${r.desc ? `<div class="muted" style="font-size:11.5px">${esc(r.desc)}</div>` : ""}
        </div></div></td>
      <td class="pt-num"><strong>${toArabicDigits(r.cost || 0)}</strong></td>
      <td>${r.qty == null ? '<span class="muted">بلا حد</span>'
        : r.qty === 0 ? '<span class="pt-badge off">نفدت</span>'
        : toArabicDigits(r.qty)}</td>
      <td class="muted" style="font-size:11.5px">${esc(rwdScopeText(r))}</td>
      <td class="muted" style="font-size:11.5px">${esc(r.size || "—")}</td>
      <td><span class="pt-badge ${r.status === "موقوفة" ? "off" : "on"}">${
        esc(r.status || "متاحة")}</span></td>
      <td class="pt-actions">
        <button class="row-btn" onclick="window.rwdForm('${jsAttr(r.id)}')"
          title="تعديل">${ic("edit", 14)}</button>
        <button class="row-btn cp-danger" onclick="window.rwdDelete('${jsAttr(r.id)}')"
          title="حذف">${ic("trash", 14)}</button></td>
    </tr>`).join("")
    : `<tr><td colspan="7" style="text-align:center;padding:26px" class="muted">
        لا جوائز بعد — أضِف جائزةً ليظهر المتجر للطلاب.</td></tr>`;

  return `<div class="card">
    <div class="fac-toolbar">
      <div><strong style="font-size:15px">جوائز المتجر</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          ما يستبدله الطالب بنقاطه</div></div>
      <button class="fac-tbtn add" onclick="window.rwdForm()" title="إضافة جائزة"
        style="margin-inline-start:auto">+</button>
    </div>
    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>الجائزة</th><th>النقاط</th><th>المتاح</th>
        <th>لمن تُتاح</th><th>الحجم</th><th>الحالة</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div></div>
  </div>`;
}

function ptsLogPanel() {
  const log = (cur("pointsLog") || []).slice()
    .sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 100);

  return `<div class="card">
    <div class="fac-toolbar"><div><strong style="font-size:15px">سجل النقاط</strong>
      <div class="muted" style="font-size:11.5px;margin-top:2px">
        كل منحٍ وخصمٍ موثّقٌ بسببه ومانحه</div></div></div>
    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>الطالب</th><th>النقاط</th><th>السبب</th>
        <th>الرصيد بعدها</th><th>بواسطة</th><th>التاريخ</th></tr></thead>
      <tbody>${log.length ? log.map(p => `<tr>
        <td><strong>${esc(p.student || "—")}</strong></td>
        <td class="pt-num"><span class="pts-delta ${p.n > 0 ? "up" : "down"}">${
          p.n > 0 ? "+" : ""}${toArabicDigits(p.n)}</span></td>
        <td>${esc(p.why || "—")}</td>
        <td class="pt-num muted">${toArabicDigits(p.after != null ? p.after : "—")}</td>
        <td class="muted" style="font-size:12px">${esc(p.by || "—")}</td>
        <td class="muted" style="font-size:12px">${esc(p.date || "")}</td>
      </tr>`).join("")
        : `<tr><td colspan="6" style="text-align:center;padding:26px" class="muted">
            لم تُمنح نقاط بعد.</td></tr>`}</tbody>
    </table></div></div>
  </div>`;
}

/* =========================================================================
   متجر الطالب
   ========================================================================= */
/* شاشةُ المتجر أو شاشةُ الطلبات — زرٌّ مستقلٌّ ينقل بينهما */
const STORE = { view: "store" };
window.storeView = function (v) { STORE.view = v === "orders" ? "orders" : "store"; mount(); };

/* طلباتُ الطالب من الأحدث */
function stuOrders(st) {
  return (cur("storeOrders") || [])
    .filter(o => o && String(o.studentId) === String((st && st.id) || ""))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

/* شاشةُ «طلبات الاستبدال»: الجاري والسابق بحالة كلٍّ منها */
function stuOrdersPage(st) {
  const mine = stuOrders(st);
  const open = mine.filter(ordIsOpen);
  const past = mine.filter(o => !ordIsOpen(o));

  const row = o => {
    const s = ordStatus(o.status);
    return `<div class="sor-row">
      <div class="sor-top">
        <strong>${esc(o.reward || "—")}</strong>
        <span class="sor-badge ord-${s.t}">${esc(s.h)}</span>
      </div>
      <div class="sor-meta">
        <span>${ic("star", 12)} ${toArabicDigits(o.cost || 0)} نقطة</span>
        <span>${ic("calendar", 12)} ${esc(o.date || "—")}</span>
      </div>
      ${o.status === "rejected" && o.rejectWhy
        ? `<div class="sor-why">${ic("info", 12)} ${esc(o.rejectWhy)}</div>` : ""}
      ${o.status === "delivered" && o.deliveredBy
        ? `<div class="sor-why">${ic("check", 12)} سلّمها ${esc(o.deliveredBy)}</div>` : ""}
    </div>`;
  };

  const group = (h, rows) => rows.length
    ? `<div class="card" style="margin-top:14px">
        <div class="section-head"><h3>${esc(h)}</h3>
          <span class="muted" style="font-size:11.5px">${toArabicDigits(rows.length)}</span></div>
        <div class="sor-list">${rows.map(row).join("")}</div>
      </div>` : "";

  return `<div class="page">
    ${pageHead("طلبات الاستبدال", "حالةُ كلّ طلبٍ قدّمته")}
    <button type="button" class="btn btn-ghost btn-sm" style="margin-bottom:10px"
      onclick="window.storeView('store')"><span class="sor-back">${
        ic("arrowLeft", 15)}</span> عودة إلى المتجر</button>
    ${mine.length
      ? group("طلباتٌ جارية", open) + group("طلباتٌ سابقة", past)
      : `<div class="card">${emptyState("لا طلباتِ استبدالٍ بعد",
          "حين تستبدل نقاطك بجائزة يظهر طلبُك هنا وتتابع حالته.")}</div>`}
  </div>`;
}

function studentStore() {
  const st = activeStudent();
  if (!st) return noKidPage("متجر الجوائز", "");

  if (STORE.view === "orders") return stuOrdersPage(st);

  const have = ptsOf(st);
  /* المستحقّ وحده: من جمع نقاطه لا يشتري ما لم يُوضع له */
  const list = rwdFor(st);
  const mine = stuOrders(st);

  /* الرصيد بارزاً أعلى الشاشة — نصّت عليه المواصفات */
  const head = `<div class="store-bal">
    <div class="store-bal-n"><b>${toArabicDigits(have)}</b><span>نقطة</span></div>
    <div class="store-bal-t">رصيدك القابل للاستبدال
      <small>المكتسب الكلّي: ${toArabicDigits(ptsTotal(st))} نقطة</small></div>
  </div>`;

  /* زرُّ الطلبات مستقلٌّ تحت الرصيد، وعليه عددُ ما هو قيد المعالجة */
  const openN = mine.filter(ordIsOpen).length;
  const ordBtn = `<button type="button" class="store-orders-btn"
    onclick="window.storeView('orders')">
    <span class="sob-i">${ic("list", 17)}</span>
    <span class="sob-t">طلبات الاستبدال
      <small>تابِع حالة طلباتك الجارية والسابقة</small></span>
    ${openN ? `<b class="sob-n">${toArabicDigits(openN)}</b>` : ""}
    <span class="sob-go">${ic("arrowLeft", 15)}</span>
  </button>`;

  const cards = list.length ? `<div class="store-grid">${list.map(r => {
    const cost = Number(r.cost) || 0;
    const out  = r.qty === 0;
    const can  = have >= cost && !out;
    const short = cost - have;
    return `<div class="store-item${can ? "" : " off"}">
      <div class="store-ico${r.photo ? " has-img" : ""}">${r.photo
        ? `<img src="${esc(r.photo)}" alt="${esc(r.name || "")}">`
        : ic("gift", 26)}</div>
      <strong>${esc(r.name || "")}</strong>
      ${r.desc ? `<small>${esc(r.desc)}</small>` : ""}
      <div class="store-cost">${toArabicDigits(cost)} نقطة</div>
      ${out
        ? `<span class="store-out">نفدت</span>`
        : can
          ? `<button class="btn btn-primary btn-sm"
              onclick="window.storeBuy('${jsAttr(r.id)}')">استبدال</button>`
          : `<span class="store-need">${ic("lock", 12)} رصيدك لا يكفي —
              ينقصك ${toArabicDigits(short)} نقطة</span>`}
    </div>`;
  }).join("")}</div>`
    : `<div class="card">${emptyState("لا جوائز بعد",
        "لم تُضَف جوائز إلى متجر مسجدك حتى الآن.")}</div>`;

  return `<div class="page">
    ${pageHead("متجر الجوائز", "استبدل نقاطك بما تحب")}
    ${kidSwitcher()}
    ${head}
    ${ordBtn}
    ${stuPointsLog(st)}
    <div class="tsc-h" style="margin-top:18px">الجوائز المتاحة</div>
    ${cards}
  </div>`;
}

/* =========================================================================
   مسيّرات الرواتب
   -------------------------------------------------------------------------
   المواصفات: «واجهة تعرض مسيّرات رواتب الموظفين وتُولَّد بياناتها برمجياً
   بشكل تلقائي، ويُحفظ كل مسيّر على حدة».

   الأعمدة العشرة منصوصة: الاسم · المسمّى · بداية الفترة ونهايتها · الراتب
   الأساسي · أيام الحضور والغياب · دقائق التأخّر · مجموع الخصم · الصافي ·
   الملاحظات · التوقيع.

   والحساب يقرأ سجلات الدوام التي بُنيت في محور الدوام: inTime و lateMin
   محسوبان من وقت بداية الحلقة، فلا يُعاد حسابهما هنا.
   ========================================================================= */

/* حالات الحضور ونسبة خصم كلٍّ من اليومية — تُضبط من إعدادات المسيّر */
const PAY_STATUS_DEFAULTS = [
  { k: "حاضر",   h: "حاضر",            cut: 0   },
  { k: "متأخر",  h: "متأخر",           cut: 0   },   /* يُخصم بالدقائق لا باليوم */
  { k: "مستأذن", h: "غياب بعذر",       cut: 0   },
  { k: "غائب",   h: "غياب بدون عذر",   cut: 100 }
];

function payStatuses() {
  const saved = (DB.settings || {}).payStatuses;
  if (!Array.isArray(saved) || !saved.length) return PAY_STATUS_DEFAULTS;
  return saved.map(x => ({
    k: String(x.k || ""), h: String(x.h || x.k || ""),
    cut: Number(x.cut) || 0
  }));
}

function payCutOf(status) {
  const s = payStatuses().find(x => x.k === String(status));
  return s ? Number(s.cut) || 0 : 0;
}

function payCfg() {
  const s = DB.settings || {};
  return {
    /* أيام العمل في الشهر — تُقسم عليها الراتب لاستخراج اليومية */
    monthDays: Number(s.payMonthDays) > 0 ? Number(s.payMonthDays) : 26,
    /* ساعات اليوم — لاستخراج قيمة الساعة من اليومية */
    dayHours:  Number(s.payDayHours)  > 0 ? Number(s.payDayHours)  : 4,
    /* سماح التأخير بالدقائق قبل الخصم */
    grace:     Number(s.payGrace)     >= 0 ? Number(s.payGrace)    : 10
  };
}

/* قيمة اليوم وقيمة الساعة والدقيقة لموظف */
function payRates(staff) {
  const c = payCfg();
  const monthly = Number(staff.salary) || 0;
  /* الأجر قد يُدخل شهرياً أو يومياً — wage اليومي له الأولوية */
  const hourSet = Number(staff.hourRate) > 0 ? Number(staff.hourRate) : 0;

  /* اليومية من أقرب مصدرٍ صرّح به: الأجر اليومي، وإلا الشهريّ مقسوماً،
     وإلا قيمة الساعة مضروبةً في ساعات اليوم.
     وكان المصدر الأخير مفقوداً، فمن أجره بالساعة تُحسب يوميّته صفراً
     ولا يُحتسب له يوم حضورٍ واحد. */
  const daily = Number(staff.wage) > 0 ? Number(staff.wage)
              : (monthly > 0 ? monthly / c.monthDays
              : (hourSet > 0 ? hourSet * c.dayHours : 0));

  const hour = hourSet > 0 ? hourSet : (daily > 0 ? daily / c.dayHours : 0);
  return { daily, hour, minute: hour / 60, monthly };
}

/* الموظفون: المعلمون والمشرفون — نفس منطق شاشة الدوام */
function payStaff() {
  const out = [];
  (cur("teachers") || []).forEach(t => {
    if (t.active === false) return;
    out.push({ id: String(t.id), uid: String(t.uid || t.id), name: t.name || "—",
      role: "معلم", rec: t, coll: "teachers",
      salary: t.salary, wage: t.wage, hourRate: t.hourRate });
  });
  (cur("users") || []).forEach(u => {
    if (!isMgrRole(u.role) || u.active === false) return;
    if (out.some(x => x.uid === String(u.uid || u.id))) return;
    out.push({ id: String(u.uid || u.id), uid: String(u.uid || u.id), name: u.name || "—",
      role: "مشرف", rec: u, coll: "users",
      salary: u.salary, wage: u.wage, hourRate: u.hourRate });
  });
  return out;
}

/* =========================================================================
   الحساب
   ------------------------------------------------------------------------- */
/* كسرُ الأشهر في الفترة: شهرٌ كاملٌ = ١، ونصفُه = ٠٫٥ — ليُصرف الراتب
   الشهريّ كاملاً عن شهره أيّاً كان عددُ أيامه، ويُقسَّط لفترةٍ جزئية */
function payMonthsIn(from, to) {
  const a = new Date(String(from) + "T00:00:00"), b = new Date(String(to) + "T00:00:00");
  if (isNaN(a) || isNaN(b) || b < a) return 0;
  let n = 0;
  const d = new Date(a);
  while (d <= b) {
    const y = d.getFullYear(), m = d.getMonth();
    const dim = new Date(y, m + 1, 0).getDate();
    const endM = new Date(y, m, dim);
    const last = endM < b ? endM : b;
    n += (Math.round((last - d) / 86400000) + 1) / dim;
    d.setTime(new Date(y, m + 1, 1).getTime());
  }
  return Math.round(n * 10000) / 10000;
}

/* =========================================================================
   صفُّ الموظّف في المسيّر
   -------------------------------------------------------------------------
   • الأيام تُعدّ بالتاريخ لا بالسجلّ: للمعلّم سجلٌّ في كلّ حلقة (الفجر
     والعصر)، واليومُ يومٌ واحد — والتأخّرُ يُجمع من الحلقتين.
   • الغيابُ المستنتَج: يومٌ حُضّر فيه طلابُ حلقته الأصيلة ولا سجلَّ له —
     حضر الطلابُ وغاب معلّمُهم. ويومٌ لا تحضيرَ فيه لأحدٍ إجازةٌ لا غياب
     (المواصفات: «الإجازة التلقائية للحلقة»).
   • الأساسي: الشهريُّ يُصرف بكسر أشهر الفترة ويُخصم منه الغياب باليومية؛
     واليوميُّ والساعيّ بعدد الأيام ثم تُطبَّق نسبُ الخصم بحالة كلّ يوم.
   ========================================================================= */
function payRowOf(staff, from, to) {
  const r = payRates(staff);
  const c = payCfg();
  const F = String(from), T = String(to);

  const recs = (cur("attendance") || []).filter(a =>
    a && a.staffId && String(a.staffId) === String(staff.id) &&
    String(a.date) >= F && String(a.date) <= T);

  /* يومٌ واحدٌ وإن تعدّدت حلقاتُه */
  const byDate = {};
  recs.forEach(a => { (byDate[String(a.date)] = byDate[String(a.date)] || []).push(a); });

  /* الغيابُ المستنتَج — للمعلّم وحده، من حلقاته الأصيلة */
  let inferred = 0;
  if (staff.coll === "teachers") {
    const myC = (cur("circles") || []).filter(x => x &&
      (x.teacherId ? String(x.teacherId) === String(staff.id)
                   : String(x.teacher || "") === String(staff.name || ""))).map(x => String(x.id));
    const studDays = {};
    if (myC.length) {
      (cur("attendance") || []).forEach(a => {
        if (!a || a.staffId || !a.studentId) return;
        const d = String(a.date);
        if (d < F || d > T || myC.indexOf(String(a.circleId || "")) === -1) return;
        studDays[d] = true;
      });
    }
    Object.keys(studDays).forEach(d => {
      if (!byDate[d]) { byDate[d] = [{ status: "غائب", inferred: true, date: d }]; inferred++; }
    });
  }

  let present = 0, absent = 0, excused = 0, lateDays = 0, lateMin = 0, cutLate = 0, cutDays = 0;
  Object.keys(byDate).forEach(d => {
    const list = byDate[d];
    const has = st => list.some(a => String(a.status || "") === st);
    const st = has("متأخر") ? "متأخر" : has("حاضر") ? "حاضر" : has("مستأذن") ? "مستأذن" : "غائب";
    if (st === "غائب") absent++;
    else if (st === "مستأذن") excused++;
    else present++;

    if (has("متأخر")) {
      lateDays++;
      list.forEach(a => {
        if (String(a.status) !== "متأخر") return;
        const m = Number(a.lateMin) || 0;
        lateMin += m;
        /* خصمٌ قرّرته «إعدادات الدوام» لمسجده يُؤخذ كما سُجّل مع التحضير */
        if (a.dutyDeduct != null && isFinite(Number(a.dutyDeduct))) cutLate += Number(a.dutyDeduct);
        else cutLate += Math.max(0, m - c.grace) * r.minute;     /* السماحُ في كلّ حلقة */
      });
    }

    const pct = payCutOf(st);
    if (pct > 0) cutDays += r.daily * (pct / 100);
  });

  const days = Object.keys(byDate).length;
  const months = payMonthsIn(F, T);
  const monthlyPay = !(Number(staff.wage) > 0) && Number(staff.salary) > 0;
  const payType = Number(staff.wage) > 0 ? "daily"
               : (Number(staff.salary) > 0 ? "monthly" : (Number(staff.hourRate) > 0 ? "hourly" : ""));
  const base = monthlyPay ? r.monthly * months : r.daily * days;
  const cut = cutLate + cutDays;
  const R2 = v => Math.round(v * 100) / 100;

  return {
    id: staff.id, name: staff.name, role: staff.role,
    from: F, to: T, payType,
    salary: Number(staff.salary) || 0,
    daily: r.daily, hour: R2(r.hour),
    days, present, absent, excused, lateDays, inferredAbsent: inferred,
    lateMin,
    cutLate: R2(cutLate), cutDays: R2(cutDays),
    cut: R2(cut),
    base: R2(base),
    bonus: 0, note: "",
    net: R2(base - cut)
  };
}

/* =========================================================================
   حالة الشاشة
   ------------------------------------------------------------------------- */
/* الشهر الجاري مبدأً: الفترة الفارغة تعني شاشةً خاوية، والمستخدم يريد
   مسيّر شهره غالباً — فيُملأ له ويُعدَّل إن أراد غيره. */
function payMonthRange() {
  const d = new Date();
  const p2 = n => String(n).padStart(2, "0");
  const y = d.getFullYear(), m = d.getMonth();
  const last = new Date(y, m + 1, 0).getDate();
  return { from: y + "-" + p2(m + 1) + "-01", to: y + "-" + p2(m + 1) + "-" + p2(last) };
}

const PAY = Object.assign({
  from: "", to: "", role: "", q: "",
  rows: null,            /* مسوّدة قابلة للتحرير قبل الحفظ */
  sheetId: ""            /* مسيّر محفوظ معروض */
}, payMonthRange());

function payDefaultRange() {
  const d = new Date();
  const from = isoLocal(new Date(d.getFullYear(), d.getMonth(), 1));
  const to = isoLocal(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  return { from, to };
}

window.paySet = function (k, v) {
  PAY[k] = String(v || "");
  if (k === "from" || k === "to") { PAY.rows = null; PAY.sheetId = ""; }   /* الفترة تغيّرت: يُعاد الحساب */

  /* الحساب يجري من تلقائه متى اكتملت الفترة: كان المستخدم يختار المسمّى
     فلا يرى شيئاً حتى يضغط «حساب المسيّر» — وهو زرٌّ لا يُفهم لزومه، إذ
     البيانات كلّها حاضرة. والحساب من الذاكرة لا يكلّف شيئاً. */
  if (PAY.from && PAY.to && !PAY.rows && !PAY.sheetId) {
    try { PAY.rows = payStaff().map(x => payRowOf(x, PAY.from, PAY.to)); } catch (e) { softFail("paySet", e); }
  }

  mount();
};

/* =========================================================================
   تفصيل أيام الموظّف · تحرير المبلغ الأساسي
   -------------------------------------------------------------------------
   كان المسيّر يعرض المجاميع: حضورٌ كذا وغيابٌ كذا. فمن أراد أن يعرف أيّ يومٍ
   غاب فيه معلّمُه أو متى تأخّر لم يجد سبيلاً إلا فتح شاشة الدوام وتصفّح
   الشهر يوماً يوماً.

   والأساسي كان محسوباً لا يُمَسّ: من أراد أن يقرّر لمعلّمٍ مبلغاً غير أجره
   المسجَّل — لظرفٍ أو اتّفاق — لم يستطع إلا بمكافأةٍ تُشوّه القراءة.
   ========================================================================= */

/* أيام الموظّف في الفترة — مرتّبةً بحالتها */
function payDays(staffId, from, to) {
  return (cur("attendance") || [])
    .filter(a => a && a.staffId && String(a.staffId) === String(staffId) &&
                 String(a.date) >= String(from) && String(a.date) <= String(to))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

window.payDetail = function (staffId) {
  const row = (PAY.rows || []).find(x => String(x.id) === String(staffId));
  if (!row) return;

  const days = payDays(staffId, PAY.from, PAY.to);
  const TINT = { "حاضر": "on", "متأخر": "warn", "غائب": "off", "مستأذن": "info" };

  const rows = days.length ? days.map(a => {
    const dn = dayNameOf(a.date);
    return `<tr>
      <td class="pt-num" dir="ltr" style="font-size:12px">${esc(a.date)}</td>
      <td class="muted" style="font-size:12px">${esc(dn)}</td>
      <td><span class="pt-badge ${TINT[a.status] || "off"}">${esc(a.status || "—")}</span></td>
      <td class="pt-num" dir="ltr">${esc(a.inTime || "—")}</td>
      <td class="pt-num${a.lateMin ? " pay-warn" : ""}">${
        a.lateMin ? toArabicDigits(a.lateMin) + " د" : "—"}</td>
      <td class="muted" style="font-size:11.5px">${esc(a.reason || "")}</td>
    </tr>`;
  }).join("")
    : `<tr><td colspan="6" style="text-align:center;padding:22px" class="muted">
        لا سجلّ دوامٍ في هذه الفترة — لم يُحضَّر له.</td></tr>`;

  openModal("أيام " + (row.name || ""), PAY.from + " ← " + PAY.to,
    `<div class="attv-sum">
       <div><b>${toArabicDigits(row.present || 0)}</b><span>حضور</span></div>
       <div><b>${toArabicDigits(row.absent || 0)}</b><span>غياب</span></div>
       <div><b>${toArabicDigits(row.excused || 0)}</b><span>بعذر</span></div>
       <div><b>${toArabicDigits(row.lateMin || 0)}</b><span>دقيقة تأخّر</span></div>
     </div>

     <div class="pt-wrap" style="max-height:340px;overflow:auto">
       <table class="ptable"><thead><tr>
         <th>التاريخ</th><th>اليوم</th><th>الحالة</th>
         <th>الحضور</th><th>التأخّر</th><th>السبب</th>
       </tr></thead><tbody>${rows}</tbody></table>
     </div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

/* =========================================================================
   الاعتماد
   -------------------------------------------------------------------------
   كان «الحفظ» يُنشئ مسيّراً جديداً كلّ مرّة — فتعديلُ مسيّرٍ مفتوحٍ ثم حفظُه
   يترك نسختين بالفترة نفسها — ولا حالة تفرّق المسودّة من المعتمد.
   المسودّةُ تُحدَّث في مكانها، والمعتمدُ يُقفل: لا تعديل ولا حذف إلا بفكّ
   اعتماده من المالك. والمسيّراتُ القديمة بلا حالة تُعدّ معتمدة، إذ كان
   حفظُها هو «اعتماد المسيّر».
   ========================================================================= */
function paySheetOf(id) {
  return (cur("paySheets") || []).find(x => String(x.id) === String(id || "")) || null;
}
function payApproved(sheet) {
  return !!sheet && sheet.status !== "draft";
}
function payLocked(silent) {
  const sh = paySheetOf(PAY.sheetId);
  if (payApproved(sh)) {
    if (!silent) showToast("المسيّر معتمد — لا يُعدَّل إلا بفكّ اعتماده", "warn");
    return true;
  }
  return false;
}

/* فترةُ المسيّر الدراسية: التي تقع فيها بدايتُه — لا النشطةُ وقت الحفظ،
   فمسيّرُ شهرٍ مضى يُحفظ في دورته ولو حُفظ بعد انتقال النظام لغيرها */
function payTermOf(from, to) {
  return ((termOfDate(from) || termOfDate(to))) ||
         (activeTermId());
}

window.payApprove = function () {
  if (!canEditFinance()) { showToast("اعتماد المسيّر للمدير", "warn"); return; }
  if (!PAY.rows || !PAY.rows.length) { showToast("لا مسيّر لاعتماده", "warn"); return; }
  let sh = paySheetOf(PAY.sheetId);
  if (payApproved(sh)) { showToast("المسيّر معتمد سلفاً", "info"); return; }
  if (!sh) { window.paySave(true); sh = paySheetOf(PAY.sheetId); }
  if (!sh) return;
  const u = (STATE && STATE.user) || {};
  const prev = { status: sh.status, approvedBy: sh.approvedBy, approvedAt: sh.approvedAt };
  sh.status = "approved";
  sh.approvedBy = u.name || u.email || "—";
  sh.approvedAt = Date.now();
  Promise.resolve(persistSet("paySheets", sh)).then(ok => {
    if (ok === false) { Object.assign(sh, prev); showToast("تعذّر اعتماد المسيّر", "warn"); }
    else showToast("اعتُمد المسيّر — الإجمالي " + toArabicDigits(sh.total), "success");
    mount();
  });
};

/* فكُّ الاعتماد: للمالك وحده — تصحيحُ خطأٍ في مسيّرٍ صُرف */
window.payUnapprove = function () {
  const r = meUser().role || "";
  if (r !== "owner") { showToast("فكّ اعتماد المسيّر للمالك", "warn"); return; }
  const sh = paySheetOf(PAY.sheetId);
  if (!payApproved(sh)) return;
  /* (٥٧٥) «فُكّ» بعد قبول الخادم — وإن رُفض بقي معتمداً */
  const _snap = JSON.parse(JSON.stringify(sh));
  sh.status = "draft";
  sh.unapprovedAt = Date.now();
  return saveOrUndo("paySheets", sh, () => recRestore(sh, _snap)).then(ok => {
    if (!ok) return false;
    showToast("فُكّ اعتماد المسيّر — صار مسودّة", "info");
    mount();
    return true;
  });
};

window.payBuild = function () {
  if (!PAY.from || !PAY.to) { showToast("حدّد الفترة", "warn"); return; }
  if (payLocked()) return;
  PAY.rows = payStaff().map(s => payRowOf(s, PAY.from, PAY.to));
  PAY.sheetId = "";
  showToast("حُسب المسيّر لـ" + toArabicDigits(PAY.rows.length) + " موظفاً", "success");
  mount();
};

/* تحرير سريع في الجدول — كخلايا الإكسل */
window.payEdit = function (id, field, v) {
  /* الحارس في الدالة لا في الزرّ: إخفاء الزرّ لا يمنع نداءه */
  if (!canEditFinance()) { showToast("تعديل المسيّر للمدير", "warn"); return; }

  if (!PAY.rows) return;
  if (payLocked()) { mount(); return; }
  const r = PAY.rows.find(x => String(x.id) === String(id));
  if (!r) return;

  if (field === "note") { r.note = String(v || ""); return; }

  const n = Number(v);
  r[field] = isFinite(n) ? n : 0;
  r.net = Math.round((r.base + (Number(r.bonus) || 0) - (Number(r.cut) || 0)) * 100) / 100;

  const cell = document.querySelector('[data-net="' + id + '"]');
  if (cell) cell.textContent = toArabicDigits(r.net);
};

/* الإجراءات الجماعية — «مكافأة أو خصم لجميع الموظفين بنسبة معينة» */
window.payBulk = function () {
  if (!PAY.rows || !PAY.rows.length) { showToast("احسب المسيّر أولاً", "warn"); return; }
  if (payLocked()) return;

  openModal("إجراء جماعي", "يُطبَّق على " + toArabicDigits(PAY.rows.length) + " موظفاً",
    `<div class="form-grid">
       <div class="field"><label>النوع</label>
         <select id="pb_kind">
           <option value="bonus">مكافأة</option>
           <option value="cut">خصم</option>
         </select></div>
       <div class="field"><label>الطريقة</label>
         <select id="pb_mode">
           <option value="pct">نسبة من الأساسي ٪</option>
           <option value="fix">مبلغ ثابت</option>
           <option value="hours">عدد ساعات</option>
         </select></div>
       <div class="field full"><label>القيمة</label>
         <input id="pb_val" type="number" min="0" step="0.5" dir="ltr" value="5"></div>
     </div>
     ${noteCard("الساعات تُحسب بقيمة الساعة الخاصة بكل موظف، فيختلف الأثر باختلاف أجره.")}`,
    `<button class="btn btn-primary" onclick="window.payBulkDo()">تطبيق</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.payBulkDo = function () {
  /* الحارس في الدالة لا في الزرّ: إخفاء الزرّ لا يمنع نداءه */
  if (!canEditFinance()) { showToast("الإجراءات الجماعية للمدير", "warn"); return; }

  if (payLocked()) { closeModal(); return; }
  const kind = val("#pb_kind"), mode = val("#pb_mode");
  const v = Number(val("#pb_val"));
  if (!isFinite(v) || v <= 0) { showToast("القيمة رقم موجب", "warn"); return; }

  PAY.rows.forEach(r => {
    let amt = 0;
    if (mode === "pct") amt = r.base * (v / 100);
    else if (mode === "hours") amt = (Number(r.hour) || 0) * v;
    else amt = v;

    amt = Math.round(amt * 100) / 100;
    if (kind === "bonus") r.bonus = (Number(r.bonus) || 0) + amt;
    else r.cut = Math.round(((Number(r.cut) || 0) + amt) * 100) / 100;

    r.net = Math.round((r.base + (Number(r.bonus) || 0) - (Number(r.cut) || 0)) * 100) / 100;
  });

  closeModal();
  showToast((kind === "bonus" ? "أُضيفت مكافأة" : "طُبّق خصم") + " على الجميع", "success");
  mount();
};

/* =========================================================================
   الحفظ والسجل
   ------------------------------------------------------------------------- */
window.paySave = function (quiet) {
  /* الحارس في الدالة لا في الزرّ: إخفاء الزرّ لا يمنع نداءه */
  if (!canEditFinance()) { showToast("حفظ المسيّر للمدير", "warn"); return; }

  if (!PAY.rows || !PAY.rows.length) { showToast("لا مسيّر لحفظه", "warn"); return; }
  if (payLocked()) return;

  const u = (STATE && STATE.user) || {};
  const total = PAY.rows.reduce((n, r) => n + (Number(r.net) || 0), 0);
  const fields = {
    from: PAY.from, to: PAY.to,
    rows: PAY.rows.map(r => Object.assign({}, r)),   /* نسخة لا مرجع */
    count: PAY.rows.length,
    total: Math.round(total * 100) / 100,
    by: u.name || u.email || "—",
    ts: Date.now(),
    complexId: STATE.complexId || "",
    termId: payTermOf(PAY.from, PAY.to),
    status: "draft"
  };

  /* المسودّةُ المفتوحةُ تُحدَّث في مكانها — لا نسخةَ ثانيةً بالفترة نفسها */
  if (!Array.isArray(DB.paySheets)) DB.paySheets = [];
  let sheet = paySheetOf(PAY.sheetId);
  /* (٥٧٥) «حُفظ» بعد قبول الخادم — وإن رُفض عادت المسودّةُ كما كانت (والجديدةُ تخرج) */
  const _prevId = PAY.sheetId;
  let _undo;
  if (sheet && sheet.status === "draft") {
    const _snap = JSON.parse(JSON.stringify(sheet)), _s = sheet;
    Object.assign(sheet, fields);
    _undo = () => recRestore(_s, _snap);
  } else {
    sheet = Object.assign({ id: "ps" + Date.now() }, fields); DB.paySheets.push(sheet);
    const _s = sheet;
    _undo = () => { const k = DB.paySheets.indexOf(_s); if (k > -1) DB.paySheets.splice(k, 1); PAY.sheetId = _prevId; };
  }

  PAY.sheetId = sheet.id;
  return saveOrUndo("paySheets", sheet, _undo).then(ok => {
    if (!ok) return false;
    if (!quiet) showToast("حُفظ المسيّر مسودّةً — الإجمالي " + toArabicDigits(sheet.total), "success");
    mount();
    return true;
  });
};

window.payOpen = function (id) {
  const s = (cur("paySheets") || []).find(x => String(x.id) === String(id));
  if (!s) return;
  PAY.from = s.from; PAY.to = s.to;
  PAY.rows = (s.rows || []).map(r => Object.assign({}, r));
  PAY.sheetId = s.id;
  mount();
};

window.payDelete = function (id) {
  const s = (cur("paySheets") || []).find(x => String(x.id) === String(id));
  if (!s) return;
  openModal("حذف المسيّر", "",
    noteCard(`سيُحذف مسيّر <strong>${esc(s.from)} — ${esc(s.to)}</strong> نهائياً.
      سجلات الدوام لا تُحذف، ويمكن إعادة حسابه منها.`),
    `<button class="btn btn-danger" onclick="window.payDeleteDo('${jsAttr(id)}')">حذف</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.payDeleteDo = function (id) {
  /* الحارس في الدالة لا في الزرّ: إخفاء الزرّ لا يمنع نداءه */
  if (!canEditFinance()) { showToast("حذف المسيّر للمدير", "warn"); return; }
  if (payApproved(paySheetOf(id))) { closeModal(); showToast("المسيّر المعتمد لا يُحذف", "warn"); return; }

  const i = (DB.paySheets || []).findIndex(x => String(x.id) === String(id));
  if (i > -1) { DB.paySheets.splice(i, 1); persistDelete("paySheets", id); }
  if (PAY.sheetId === id) { PAY.sheetId = ""; PAY.rows = null; }
  closeModal();
  showToast("حُذف المسيّر", "success");
  mount();
};

/* =========================================================================
   الطباعة — «بالكامل أو لموظف محدد»
   ------------------------------------------------------------------------- */
window.payPrint = function (onlyId) {
  if (!PAY.rows || !PAY.rows.length) { showToast("لا مسيّر للطباعة", "warn"); return; }
  const rows = onlyId ? PAY.rows.filter(r => String(r.id) === String(onlyId)) : PAY.rows;
  if (!rows.length) return;

  const org = (DB.settings || {}).orgName || "";
  const total = rows.reduce((n, r) => n + (Number(r.net) || 0), 0);

  const w = window.open("", "_blank");
  if (!w) { showToast("اسمح بالنوافذ المنبثقة للطباعة", "warn"); return; }

  const shP = paySheetOf(PAY.sheetId);
  const f2 = v => (Number(v) || 0).toFixed(2);
  const tds = rows.map((r, i) => `<tr>
    <td>${i + 1}</td><td>${esc(r.name)}</td><td>${esc(r.role)}</td>
    <td>${f2(r.base)}</td><td>${f2(r.hour)}</td><td>${r.present}</td><td>${r.absent}</td>
    <td>${r.lateMin}</td><td>${f2(r.bonus)}</td>
    <td>${f2(r.cut)}</td><td><b>${f2(r.net)}</b></td>
    <td>${esc(r.note || "")}</td><td class="sig"></td>
  </tr>`).join("");

  w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
    <title>مسيّر الرواتب ${esc(PAY.from)} — ${esc(PAY.to)}</title><style>
    body{font-family:"Segoe UI",Tahoma,sans-serif;margin:24px;color:#111}
    h1{font-size:19px;margin:0 0 4px}
    .sub{font-size:12.5px;color:#555;margin-bottom:16px}
    table{width:100%;border-collapse:collapse;font-size:11.5px}
    th,td{border:1px solid #bbb;padding:6px 5px;text-align:center}
    th{background:#eef2f2;font-weight:700}
    td.sig{width:90px;height:34px}
    tfoot td{background:#f6f8f8;font-weight:800}
    .foot{margin-top:26px;display:flex;gap:70px;font-size:12px}
    .foot span{border-top:1px solid #999;padding-top:6px;min-width:170px;text-align:center}
    @media print{.no-print{display:none}body{margin:10mm}}
    .no-print{margin-bottom:14px;display:flex;gap:8px}
    .no-print button{padding:9px 18px;border:0;border-radius:8px;background:#4bdee4;
      color:#fff;font:inherit;font-weight:600;cursor:pointer}
    </style></head><body>
    <div class="no-print"><button onclick="window.print()">طباعة</button>
      <button onclick="window.close()" style="background:#777">إغلاق</button></div>

    <h1>مسيّر الرواتب${org ? " — " + esc(org) : ""}</h1>
    <div class="sub">الفترة: ${esc(PAY.from)} إلى ${esc(PAY.to)} ·
      عدد الموظفين: ${rows.length} · تاريخ الطباعة: ${new Date().toLocaleDateString("ar-EG")} ·
      ${payApproved(shP) ? "معتمد" + (shP.approvedBy ? " من " + esc(shP.approvedBy) : "") +
        (shP.approvedAt ? " في " + new Date(shP.approvedAt).toLocaleDateString("ar-EG") : "")
        : "<b>مسودّة غير معتمدة</b>"}</div>

    <table><thead><tr>
      <th>#</th><th>اسم الموظف</th><th>المسمّى</th><th>الراتب الأساسي</th><th>قيمة الساعة</th>
      <th>أيام الحضور</th><th>الغياب</th><th>دقائق التأخّر</th>
      <th>مكافأة</th><th>الخصم</th><th>الصافي</th><th>ملاحظات</th><th>التوقيع</th>
    </tr></thead>
    <tbody>${tds}</tbody>
    <tfoot><tr><td colspan="10">الإجمالي</td><td>${total.toFixed(2)}</td><td colspan="2"></td></tr></tfoot>
    </table>

    <div class="foot">
      <span>المحاسب</span><span>المدير</span><span>الاعتماد</span>
    </div>
    </body></html>`);
  w.document.close();
};

/* =========================================================================
   شاشة مسيّرات الرواتب
   ========================================================================= */
/* =========================================================================
   التفريق بين الجانب التعليمي والجانب المالي
   -------------------------------------------------------------------------
   المواصفات تفصل بينهما في ثلاثة مواضع:

     • مشرف المجمّع: «[قراءة وكتابة] للجانب التعليمي، و[قراءة فقط] للجانب
       المالي».
     • داعم المجمّع: «[قراءة فقط]... التقارير المالية الخاصة بالتبرعات
       والمصروفات».
     • المعلّم: «ليس له أي صلاحية لرؤية بيانات حلقات أخرى أو بيانات المسجد
       المالية».

   وكان المشرف يكتب في المسيّرات كالمدير سواءً بسواء، والمعلّم يستطيع فتح
   شاشة الرواتب بالعنوان المباشر. فراتب زميله مكشوفٌ له وقابلٌ للتعديل.

   المالُ يُقرأ ولا يُكتب إلا لمن يملكه: المدير والمالك.
   ========================================================================= */

/* ما يُعدّ مالياً — تُحصر به قواعد هذا الباب */
const FINANCE_AREAS = ["payroll", "rewards", "store", "donations", "revenue"];

/* من يرى المال: الإدارة والمشرف والداعم — لا المعلّم ولا الطالب */
function canSeeFinance() {
  const r = meUser().role || "";

  /* الشؤون المالية صارت بنداً في قائمة مدير المجمّع ومدير المسجد بقرار
     الإدارة: كلٌّ يرى مالَ منشأته وحدها — الحصرُ بالنطاق في cur().
     والداعمُ يرى تقارير دعمه في لوحته المستقلّة لا هنا، والمعلّمُ ممنوع. */
  return r === "owner" || r === "admin" ||
         r === "complexManager" || r === "mosqueManager";
}

/* =========================================================================
   التحفيز شأنٌ تربويّ لا ماليّ
   -------------------------------------------------------------------------
   كانت النقاط والجوائز في باب المال، فحُرم منها المشرف والمعلّم. وهي من
   عملهما: المعلّم يمنح النقاط على التسميع، والمشرف يتابع تحفيز حلقاته.
   والذي يخصّ المال حقّاً هو المسيّرات — وقد فُصلت إلى بابها.
   ========================================================================= */
function canSeeMotivation() {
  const r = meUser().role || "";
  return r === "owner" || r === "admin" || isMgrRole(r) || r === "teacher";
}

/* منح النقاط وإدارة الجوائز: الإدارة والمشرف — لا المعلّم، لئلّا يُنشئ
   جوائز أو يمنح رصيداً بلا حدّ. والمنح المحدود متاحٌ له من شاشة التسميع. */
/* canEditMotivation خارجَ النطاق الخاصّ (أعلاه): تُرقَّع من خارج فيجب أن يراها النداءُ الداخليُّ مرقَّعةً */

/* من يكتب فيه: المدير والمالك وحدهما.
   المشرف يقرأ ويتابع ولا يعتمد صرفاً، والداعم يرى ثمرة دعمه ولا يمسّه. */
function canEditFinance() {
  const r = meUser().role || "";
  return r === "owner" || r === "admin";
}

/* بطاقةٌ تُعرض بدل الشاشة حين تُمنع */
/* شاشةُ المنع — تُستعمل للمالِ ولغيره، فيُقال سببُ المنع لا سببٌ واحد */
function financeDenied(what, why) {
  const r = meUser().role || "";
  const who = r === "teacher" ? "المعلّم"
            : r === "student" ? "الطالب"
            : r === "complexManager" ? "مدير المجمّع"
            : r === "mosqueManager" ? "مدير المسجد"
            : r === "supervisor" ? "المشرف"
            : r === "parent" ? "وليّ الأمر"
            : r === "donor" ? "الداعم" : "دورك";

  /* السببُ يُشتقّ من العنوان إن لم يُذكر: قولُ «البيانات المالية» لمن
     مُنع من إدارة الحسابات لا يفسّر له شيئاً. */
  const reason = why || (/حساب|مستخدم|صلاحي/.test(String(what || ""))
    ? "إدارةُ الحسابات والصلاحيات من عمل مدير النظام."
    : "لا يطّلع على البيانات المالية.");

  return `<div class="page">
    ${pageHead(what || "بيانات مالية", "")}
    <div class="card">
      <div class="deny">
        <div class="deny-ico">${ic("lock", 30)}</div>
        <strong>هذه الشاشة خارج صلاحيتك</strong>
        <p>${esc(who)} ${esc(reason)}
          راجع الإدارة إن كنت تحتاجها.</p>
      </div>
    </div>
  </div>`;
}

/* شريطٌ يُعلن أن العرض للقراءة — أوضح من أزرارٍ تُضغط فتُرفض */


function adminPayroll() {
  /* المعلّم والطالب لا يريان رواتب أحد — نصّت المواصفات على منعهما */
  if (!canSeeFinance()) return financeDenied("مسيّرات الرواتب");

  /* أوّل فتحةٍ: تُحسب الفترة الجارية فيرى الموظّفين فوراً */
  if (PAY.from && PAY.to && !PAY.rows && !PAY.sheetId) {
    try { PAY.rows = payStaff().map(x => payRowOf(x, PAY.from, PAY.to)); } catch (e) { softFail("adminPayroll", e); }
  }

  const curSheet = paySheetOf(PAY.sheetId);
  const approved = payApproved(curSheet);
  const finRO = !canEditFinance() || approved;     /* المشرف والداعم، والمعتمدُ: قراءة فقط */

  if (!PAY.from || !PAY.to) {
    const d = payDefaultRange();
    PAY.from = d.from; PAY.to = d.to;
  }

  let rows = PAY.rows || [];
  if (PAY.role) rows = rows.filter(r => r.role === PAY.role);
  if (PAY.q) rows = rows.filter(r => String(r.name || "").indexOf(PAY.q) > -1);

  const saved = (cur("paySheets") || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const total = rows.reduce((n, r) => n + (Number(r.net) || 0), 0);
  const cutAll = rows.reduce((n, r) => n + (Number(r.cut) || 0), 0);

  /* شريط الأدوات: الفترة والفلترة والإجراءات */
  const bar = `<div class="card" style="margin-bottom:16px">
    <div class="form-grid" style="padding:16px 16px 8px">
      <div class="field"><label>من تاريخ</label>
        <input type="date" value="${esc(PAY.from)}"
          onchange="window.paySet('from',this.value)"></div>
      <div class="field"><label>إلى تاريخ</label>
        <input type="date" value="${esc(PAY.to)}"
          onchange="window.paySet('to',this.value)"></div>
      <div class="field"><label>المسمّى</label>
        <select onchange="window.paySet('role',this.value)">
          <option value="">الكل</option>
          <option value="معلم"${PAY.role === "معلم" ? " selected" : ""}>معلم</option>
          <option value="مشرف"${PAY.role === "مشرف" ? " selected" : ""}>مشرف</option>
        </select></div>
      <div class="field"><label>بحث</label>
        <input value="${esc(PAY.q)}" placeholder="اسم الموظف"
          oninput="window.paySet('q',this.value)"></div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;padding:0 16px 16px">
      <button class="btn btn-ghost btn-sm" onclick="window.payBuild()"
        title="يُعاد الحساب من سجلات الدوام — يمحو ما عدّلته يدوياً">
        ${ic("refresh", 14)} إعادة الحساب</button>
      ${PAY.rows ? `
        ${finRO ? "" : `<button class="btn btn-ghost btn-sm" onclick="window.payBulk()">إجراء جماعي</button>`}
        <button class="btn btn-ghost btn-sm" onclick="window.payPrint()">طباعة</button>
        ${finRO ? "" : `<button class="btn btn-ghost btn-sm" onclick="window.paySave()">حفظ مسودّة</button>
          <button class="btn btn-primary btn-sm" onclick="window.payApprove()">${ic("check", 14)} اعتماد المسيّر</button>`}
        ${approved ? `<span class="pt-badge on" style="align-self:center">معتمد${curSheet.approvedBy ? " — " + esc(curSheet.approvedBy) : ""}</span>
          ${meUser().role === "owner"
            ? `<button class="btn btn-ghost btn-sm" onclick="window.payUnapprove()">فكّ الاعتماد</button>` : ""}` : ""}` : ""}
    </div>
  </div>`;

  if (!PAY.rows) {
    /* مسيّراتُ الرواتب ميلاديةٌ بطلب الإدارة — data-greg يمنع التحويل */
    return `<div class="page" data-greg="1">
      ${pageHead("مسيّرات الرواتب", "تُولَّد من سجلات الدوام تلقائياً")}
      ${bar}
      <div class="card">${emptyState("لم يُحسب مسيّر بعد",
        "حدّد الفترة ثم اضغط «حساب المسيّر» — يقرأ النظام حضور الموظفين وانصرافهم ودقائق تأخّرهم.")}</div>
      ${paySavedPanel(saved)}
    </div>`;
  }

  /* الجدول — تحرير سريع في الخلايا */
  const tds = rows.length ? rows.map(r => `<tr>
    <td><strong>${esc(r.name)}</strong></td>
    <td class="muted">${esc(r.role)}</td>
    <td class="pt-num">${toArabicDigits(Math.round(r.daily))}</td>
    <td class="pt-num">${toArabicDigits(Math.round((Number(r.hour) || 0) * 100) / 100)}</td>
    <td class="pt-num">${toArabicDigits(r.present)}</td>
    <td class="pt-num${r.absent ? " pay-bad" : ""}"${r.inferredAbsent
      ? ` title="منها ${toArabicDigits(r.inferredAbsent)} يوم حُضّر فيه طلابه بلا حضورٍ له"` : ""}>${toArabicDigits(r.absent)}</td>
    <td class="pt-num">${toArabicDigits(r.excused)}</td>
    <td class="pt-num${r.lateMin ? " pay-warn" : ""}">${toArabicDigits(r.lateMin)}</td>
    <td>${finRO ? `<span class="pt-num">${toArabicDigits(Math.round(r.base))}</span>`
      : `<input class="pay-cell strong" type="number" step="1" dir="ltr"
          value="${Math.round(r.base)}"
          onchange="window.payEdit('${jsAttr(r.id)}','base',this.value)"
          title="المحسوب من أجره ودوامه — عدّله إن اتّفقتم على غيره">`}</td>
    <td>${finRO ? `<span class="pt-num">${toArabicDigits(r.bonus || 0)}</span>`
      : `<input class="pay-cell" type="number" step="0.5" dir="ltr" value="${r.bonus || 0}"
        onchange="window.payEdit('${jsAttr(r.id)}','bonus',this.value)">`}</td>
    <td>${finRO ? `<span class="pt-num">${toArabicDigits(r.cut || 0)}</span>`
      : `<input class="pay-cell" type="number" step="0.5" dir="ltr" value="${r.cut || 0}"
        onchange="window.payEdit('${jsAttr(r.id)}','cut',this.value)">`}</td>
    <td class="pt-num"><strong data-net="${esc(r.id)}">${toArabicDigits(r.net)}</strong></td>
    <td>${finRO ? `<span class="muted">${esc(r.note || "—")}</span>`
      : `<input class="pay-cell wide" value="${esc(r.note || "")}" placeholder="—"
        onchange="window.payEdit('${jsAttr(r.id)}','note',this.value)">`}</td>
    <td class="pt-actions"><button class="row-btn"
      onclick="window.payDetail('${jsAttr(r.id)}')"
      title="تفصيل الأيام">${ic("calendar", 14)}</button></td>
    <td class="pt-actions">
      <button class="row-btn" title="طباعة قسيمته"
        onclick="window.payPrint('${jsAttr(r.id)}')">${ic("download", 14)}</button></td>
  </tr>`).join("")
    : `<tr><td colspan="14" style="text-align:center;padding:26px" class="muted">
        لا نتائج للفلترة.</td></tr>`;

  /* مسيّراتُ الرواتب ميلاديةٌ بطلب الإدارة — data-greg يمنع التحويل */
  return `<div class="page" data-greg="1">
    ${pageHead("مسيّرات الرواتب",
      approved ? "مسيّر معتمد — للقراءة والطباعة" : PAY.sheetId ? "مسودّة محفوظة — تُحدَّث بالحفظ وتُقفل بالاعتماد" : "مسوّدة غير محفوظة")}
    ${bar}

    <div class="pay-sum">
      <div><b>${toArabicDigits(rows.length)}</b><span>موظف</span></div>
      <div><b>${toArabicDigits(Math.round(cutAll))}</b><span>مجموع الخصم</span></div>
      <div class="net"><b>${toArabicDigits(Math.round(total))}</b><span>إجمالي المستحق</span></div>
    </div>

    <div class="card">
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable pay-table">
        <thead><tr>
          <th>الموظف</th><th>المسمّى</th><th>اليومية</th><th>قيمة الساعة</th>
          <th>حضور</th><th>غياب</th><th>بعذر</th><th>دقائق التأخّر</th>
          <th title="المحسوب — قابلٌ للتعديل">الأساسي</th>
          <th>مكافأة</th><th>خصم</th><th>الصافي</th>
          <th>ملاحظات</th><th title="تفصيل الأيام"></th><th></th>
        </tr></thead>
        <tbody>${tds}</tbody>
      </table></div></div>
    </div>

    ${paySavedPanel(saved)}
  </div>`;
}

function paySavedPanel(saved) {
  if (!saved.length) return "";
  return `<div class="card" style="margin-top:18px">
    <div class="fac-toolbar"><div><strong style="font-size:15px">المسيّرات المحفوظة</strong>
      <div class="muted" style="font-size:11.5px;margin-top:2px">
        كل مسيّر محفوظ بأرقامه وقت اعتماده — لا يتغيّر بتغيّر السجلات بعده</div></div></div>
    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>الفترة</th><th>الموظفون</th><th>الإجمالي</th><th>الحالة</th>
        <th>بواسطة</th><th>التاريخ</th><th></th></tr></thead>
      <tbody>${saved.map(s => `<tr${PAY.sheetId === s.id ? ' style="background:var(--brand-soft)"' : ""}>
        <td dir="ltr" class="pt-num">${esc(s.from)} → ${esc(s.to)}</td>
        <td class="pt-num">${toArabicDigits(s.count || 0)}</td>
        <td class="pt-num"><strong>${toArabicDigits(Math.round(s.total || 0))}</strong></td>
        <td>${payApproved(s) ? '<span class="pt-badge on">معتمد</span>' : '<span class="pt-badge off">مسودّة</span>'}</td>
        <td class="muted" style="font-size:12px">${esc(s.by || "—")}</td>
        <td class="muted" style="font-size:12px">${esc(new Date(s.ts).toLocaleDateString("ar-EG"))}</td>
        <td class="pt-actions">
          <button class="btn btn-ghost btn-sm" onclick="window.payOpen('${jsAttr(s.id)}')">فتح</button>
          ${payApproved(s) ? "" : `<button class="row-btn cp-danger" onclick="window.payDelete('${jsAttr(s.id)}')"
            title="حذف">${ic("trash", 14)}</button>`}</td>
      </tr>`).join("")}</tbody>
    </table></div></div>
  </div>`;
}

/* =========================================================================
   إعدادات المسيّر
   ========================================================================= */
window.payStatSet = function (i, field, v) {
  const s = DB.settings || (DB.settings = {});
  if (!Array.isArray(s.payStatuses)) {
    s.payStatuses = payStatuses().map(x => ({ k: x.k, h: x.h, cut: x.cut }));
  }
  if (!s.payStatuses[i]) return;
  s.payStatuses[i][field] = field === "cut" ? (Number(v) || 0) : String(v || "");
};

window.paySaveCfg = function () {
  const s = DB.settings || (DB.settings = {});
  const n = (id, cur) => { const v = Number(val(id)); return v >= 0 ? v : cur; };
  const c = payCfg();
  s.payMonthDays = n("#pc_days", c.monthDays) || c.monthDays;
  s.payDayHours  = n("#pc_hours", c.dayHours) || c.dayHours;
  s.payGrace     = n("#pc_grace", c.grace);

  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => {
      showToast(ok === false ? "تعذّر الحفظ" : "حُفظت إعدادات المسيّر",
                ok === false ? "warn" : "success");
      mount();
    });
};

function setPanelPayroll() {
  const c = payCfg();
  const st = payStatuses();

  /* إعداداتُ المسيّر ميلاديةٌ كالمسيّر نفسِه */
  return `<div class="lv-wrap" data-greg="1">
    <div class="card" style="margin-bottom:18px">
      <div class="fac-toolbar"><div><strong style="font-size:15px">قواعد الحساب</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          منها تُشتقّ قيمة اليوم والساعة والدقيقة</div></div></div>
      <div class="form-grid" style="padding:0 16px 16px">
        <div class="field"><label>أيام العمل في الشهر</label>
          <input id="pc_days" type="number" min="1" max="31" value="${esc(c.monthDays)}">
          <small style="font-size:11px;color:var(--text-faint)">
            الراتب الشهري ÷ هذا العدد = اليومية</small></div>
        <div class="field"><label>ساعات اليوم</label>
          <input id="pc_hours" type="number" min="1" max="12" value="${esc(c.dayHours)}">
          <small style="font-size:11px;color:var(--text-faint)">
            اليومية ÷ هذا العدد = قيمة الساعة</small></div>
        <div class="field"><label>سماح التأخير (دقيقة)</label>
          <input id="pc_grace" type="number" min="0" value="${esc(c.grace)}">
          <small style="font-size:11px;color:var(--text-faint)">
            لا يُخصم قبلها</small></div>
      </div>
      <div style="padding:0 16px 16px">
        <button class="btn btn-primary btn-sm" onclick="window.paySaveCfg()">حفظ</button>
      </div>
    </div>

    <div class="card">
      <div class="fac-toolbar"><div><strong style="font-size:15px">حالات الحضور والخصم</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          نسبة ما يُخصم من اليومية لكل حالة</div></div></div>

      ${noteCard(`«متأخر» يُخصم بالدقائق لا باليوم: دقائق تأخّره × قيمة الدقيقة،
        بعد طرح مدة السماح.`)}

      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
        <thead><tr><th>الحالة</th><th>الاسم المعروض</th><th>الخصم من اليومية ٪</th></tr></thead>
        <tbody>${st.map((x, i) => `<tr>
          <td><strong>${esc(x.k)}</strong></td>
          <td><input value="${esc(x.h)}" style="width:100%"
            onchange="window.payStatSet(${i},'h',this.value)"></td>
          <td><input type="number" min="0" max="100" value="${esc(x.cut)}" style="width:80px"
            onchange="window.payStatSet(${i},'cut',this.value)"></td>
        </tr>`).join("")}</tbody>
      </table></div></div>

      <div style="padding:14px 16px">
        <button class="btn btn-primary btn-sm" onclick="window.paySaveCfg()">حفظ الحالات</button>
      </div>
    </div>
  </div>`;
}

  /* ما يُستعمل خارجَ هذا الملف: الأجزاءُ الأخرى والصفحاتُ والأزرارُ (onclick) */
  Object.assign(window, {
    scanAlerts,
    hoursOpen,
    adminProcEdu,
    adminProcAdm,
    adminProcReport,
    setPanelProcedures,
    ptsOf,
    ptsMoveReset,
    rwdEligible,
    adminPoints,
    STORE,
    studentStore,
    PAY,
    canSeeFinance,
    canSeeMotivation,
    financeDenied,
    adminPayroll,
    setPanelPayroll
  });
})();

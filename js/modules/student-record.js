/* =========================================================================
   ذات القرآنية — سجلّ الطالب · الداعم · بطاقة الطالب · نهاية الواجب
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================================
   سجلّ الطالب
   -------------------------------------------------------------------------
   المواصفات: «سجل الطالب في ملفه (تواريخ انتقاله — انضمامه — الإنذارات إلخ)».

   وكل هذه الأحداث مسجَّلة بالفعل ومتفرّقة في ستّ مجموعات: القبول في
   admissions، والانضمام في joinedAt، والانتقال في moveLog، والإنذارات في
   procLog، والترقيات في الخطة، والنقاط في pointsLog. فما ينقص ليس بياناتٍ
   تُجمع بل خطٌّ زمنيٌّ يُقرأ.

   ولذلك لا مجموعة جديدة هنا: تُشتقّ من مصادرها فلا تتناقض نسختان، ولا
   يحتاج ماضي الطلاب ترحيلاً.
   ========================================================================= */

const LOG_ICONS = {
  join: "user", admission: "check", move: "swap", promote: "trophy",
  warn: "alert", points: "star", exam: "exam", stop: "pause",
  plan: "plan", freeze: "freeze", message: "chat"
};

const LOG_TINT = {
  join: "t-green", admission: "t-teal", move: "t-blue", promote: "t-gold",
  warn: "t-red", points: "t-purple", exam: "t-blue", stop: "t-red",
  plan: "t-teal", freeze: "t-amber", message: "t-blue"
};

function stuTimeline(studentId) {
  const st = (cur("students") || []).find(x => String(x.id) === String(studentId));
  if (!st) return [];

  const out = [];
  const add = (ts, kind, title, text, by) => {
    if (!ts) return;
    out.push({ ts: Number(ts), kind, title, text: text || "", by: by || "" });
  };

  /* ---------- القبول والالتحاق ---------- */
  const adm = (cur("admissions") || []).find(a =>
    String(a.studentId) === String(st.id) || String(a.id) === String(st.admissionId));
  if (adm) {
    add(adm.ts, "admission", "سُجّل طلب التحاقه",
      adm.mosque ? "المسجد المطلوب: " + adm.mosque : "");
    if (adm.ivAt) {
      add(adm.ivAt, "admission", "أُجريت مقابلته",
        [adm.ivLevel && "يحفظ: " + adm.ivLevel, adm.ivRead && "التلاوة: " + adm.ivRead,
         adm.ivNote].filter(Boolean).join(" · "), adm.ivBy);
    }
    if (adm.rejectedAt) add(adm.rejectedAt, "stop", "اعتُذر عن طلبه", "");
  }

  add(st.joinedAt, "join", "التحق بالحلقة",
    st.circle ? "حلقة " + st.circle + (st.teacher ? " — " + st.teacher : "") : "");

  /* لا joinedAt للطلاب القدامى: يُنسب انضمامه إلى أوّل أثرٍ له */
  if (!st.joinedAt) {
    const first = (cur("attendance") || [])
      .filter(a => a && !a.staffId && String(a.studentId) === String(st.id))
      .map(a => a.date).sort()[0];
    if (first) {
      add(new Date(first + "T08:00:00").getTime(), "join", "أوّل حضورٍ مسجَّل له",
        "لا تاريخ انضمامٍ موثَّق — هذا أقدم أثرٍ في سجلّه");
    }
  }

  /* ---------- الانتقال بين الحلقات ---------- */
  (cur("moveLog") || []).forEach(m => {
    if (String(m.studentId) !== String(st.id)) return;
    add(m.ts || (m.date ? new Date(m.date).getTime() : 0), "move",
      "نُقل بين الحلقات",
      [m.from && "من " + m.from, m.to && "إلى " + m.to, m.reason].filter(Boolean).join(" · "),
      m.by);
  });

  /* ---------- الإنذارات والإجراءات ---------- */
  (cur("procLog") || []).forEach(p => {
    if (String(p.studentId) !== String(st.id)) return;
    add(p.ts, "warn",
      "إجراء " + (p.track === "edu" ? "تعليمي" : "إداري") + " — الخطوة " +
        toArabicDigits(p.step || 1),
      [p.title, p.note].filter(Boolean).join(" · "), p.by);
  });

  /* ---------- الخطة: إنشاؤها وترقيتها وتجميدها ---------- */
  (cur("plans") || []).forEach(p => {
    if (String(p.studentId) !== String(st.id)) return;
    add(p.ts, "plan", "أُسندت له خطة",
      [p.program, p.level].filter(Boolean).join(" — "));
    if (p.promotedAt) {
      add(p.promotedAt, "promote", "رُقّي إلى " + (p.level || "مستوى جديد"),
        p.promotedFrom ? "من " + p.promotedFrom : "", p.promotedBy);
    }
    if (p.frozenAt) add(p.frozenAt, "freeze", "جُمّدت خطته",
      p.freezeReason || "", p.frozenBy);
    if (p.unfrozenAt) add(p.unfrozenAt, "plan", "فُكّ تجميد خطته", "");
  });

  /* ---------- الاختبارات ---------- */
  (cur("exams") || []).forEach(e => {
    if (String(e.studentId) !== String(st.id)) return;
    if (e.stage !== "approved" && !e.approvedAt) return;
    add(e.approvedAt || e.ts, "exam", "اجتاز اختباراً",
      [e.level, e.score != null ? toArabicDigits(e.score) + "٪" : ""].filter(Boolean).join(" · "));
  });

  /* ---------- النقاط: الكبيرة منها فقط ---------- */
  (cur("pointsLog") || []).forEach(p => {
    if (String(p.studentId) !== String(st.id)) return;
    /* الصغيرة اليومية تُغرق الخطّ الزمني — تُعرض المؤثّرة وحدها */
    if (Math.abs(Number(p.n) || 0) < 20) return;
    add(p.ts, "points", (p.n > 0 ? "مُنح " : "خُصم ") + toArabicDigits(Math.abs(p.n)) + " نقطة",
      p.why || "", p.by);
  });

  /* ---------- الإيقاف ---------- */
  add(st.stoppedAt, "stop", "أُوقف قيده", st.stoppedReason || "");

  return out.sort((a, b) => b.ts - a.ts);
}

/* عرض السجلّ */
window.stuLog = function (studentId) {
  const st = (cur("students") || []).find(x => String(x.id) === String(studentId));
  if (!st) { showToast("لم يُعثر على الطالب", "warn"); return; }

  const items = stuTimeline(studentId);

  const when = ts => {
    const d = new Date(ts);
    return d.toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" });
  };

  const body = items.length
    ? `<div class="tl">${items.map(x => `<div class="tl-item">
        <span class="tl-dot ${esc(LOG_TINT[x.kind] || "t-teal")}">${
          ic(LOG_ICONS[x.kind] || "info", 14)}</span>
        <div class="tl-body">
          <div class="tl-head"><strong>${esc(x.title)}</strong>
            <small>${esc(when(x.ts))}</small></div>
          ${x.text ? `<div class="tl-text">${esc(x.text)}</div>` : ""}
          ${x.by ? `<div class="tl-by">${esc(x.by)}</div>` : ""}
        </div>
      </div>`).join("")}</div>`
    : emptyState("لا أحداث مسجَّلة",
        "يُبنى السجلّ من أحداث الطالب: التحاقه وانتقاله وترقياته وإجراءاته.");

  openModal("سجلّ " + (st.name || "الطالب"),
    items.length ? toArabicDigits(items.length) + " حدثاً" : "",
    body,
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

/* =========================================================================
   لوحة شرف الطلاب — واجهة الداعم
   -------------------------------------------------------------------------
   المواصفات: «داعم المسجد — الصلاحية: [قراءة فقط]. العمليات: الاطّلاع على
   لوحة شرف الطلاب، تقارير الحضور والإنجاز الخاصة بطلاب هذا المسجد تحديداً،
   وتقارير صرف الدعم المالي (إن وجد) دون صلاحية للتعديل».

   والدور لم يكن موجوداً أصلاً في USER_ROLES، فلا حساب يُنشأ به ولا واجهة
   يراها. ومن أنفق على مسجدٍ من حقّه أن يرى ثمرة إنفاقه.

   والقراءة هنا محضة: لا زرّ يعدّل ولا يحذف، والنطاق محصورٌ بمسجده — فلا
   يرى طلاب غيره.
   ========================================================================= */

/* مسجد الداعم: من ملفّه، وإلا كلّ ما يتبع مجمّعه */
function donorMosques() {
  const u = (STATE && STATE.user) || {};
  const all = cur("mosques") || [];

  if (u.mosqueId) return all.filter(m => String(m.id) === String(u.mosqueId));
  if (Array.isArray(u.mosqueIds) && u.mosqueIds.length) {
    return all.filter(m => u.mosqueIds.indexOf(String(m.id)) > -1);
  }
  if (u.complexId) return all.filter(m => String(m.complexId) === String(u.complexId));
  return all;
}

/* طلاب نطاقه — مباشرةً أو عبر حلقات مساجده */
function donorStudents() {
  const ids = donorMosques().map(m => String(m.id));
  if (!ids.length) return [];

  const cids = (cur("circles") || [])
    .filter(c => ids.indexOf(String(c.mosqueId)) > -1)
    .map(c => String(c.id));

  return (cur("students") || []).filter(s =>
    s && s.status !== "متوقف" &&
    (ids.indexOf(String(s.mosqueId)) > -1 || cids.indexOf(String(s.circleId)) > -1));
}

/* =========================================================================
   الترتيب
   -------------------------------------------------------------------------
   لا يُرتَّبون بالنقاط وحدها: النقاط تُمنح يدوياً فقد تتحيّز. الترتيب من
   ثلاثة يقيسها النظام نفسه: الحفظ المنجز، والمواظبة، وجودة التسميع.
   ========================================================================= */
const HONOR_SORTS = [
  { k: "score",   h: "الأفضل عموماً" },
  { k: "hifz",    h: "الأكثر حفظاً" },
  { k: "attend",  h: "الأكثر مواظبة" },
  { k: "quality", h: "الأعلى تقييماً" },
  { k: "points",  h: "الأكثر نقاطاً" }
];

const HONOR = { sort: "score", days: 30, mosque: "" };
window.honorSet = function (k, v) {
  HONOR[k] = (k === "days") ? (Number(v) || 30) : String(v || "");
  mount();
};

function honorRows() {
  const since = isoLocal(new Date(Date.now() - HONOR.days * 86400000));
  let studs = donorStudents();

  if (HONOR.mosque) {
    const cids = (cur("circles") || [])
      .filter(c => String(c.mosqueId) === String(HONOR.mosque)).map(c => String(c.id));
    studs = studs.filter(s => String(s.mosqueId) === String(HONOR.mosque) ||
                              cids.indexOf(String(s.circleId)) > -1);
  }

  const rows = studs.map(s => {
    const recs = (cur("recitations") || []).filter(r =>
      String(r.studentId) === String(s.id) && String(r.date) >= since);

    const faces = recs.reduce((n, r) => n + (Number(r.faces) || 0), 0);

    const scored = recs.map(r => reciteScore(r))
                       .filter(v => v != null);
    const quality = scored.length
      ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : 0;

    const att = (cur("attendance") || []).filter(a =>
      a && !a.staffId && String(a.studentId) === String(s.id) && String(a.date) >= since);
    const present = att.filter(a => a.status === "حاضر" || a.status === "متأخر").length;
    const attend = attPctOf(att);

    /* الدرجة العامّة: الحفظ نصفها، والمواظبة والجودة ربعان.
       الحفظ يُقاس بالأوجه، ويُسقَف عند الثلاثين وجهاً في الشهر لئلّا يطغى
       من سمّع كثيراً على من أتقن. */
    const hifzPct = Math.min(100, Math.round((faces / 30) * 100));
    const score = Math.round(hifzPct * 0.5 + attend * 0.25 + quality * 0.25);

    return {
      st: s, faces, quality, attend, score,
      /* (٧١١) نقاطُ الفترة المعروضة: ما اكتسبه فيها — والرصيدُ في محفظته يبقى للمتجر */
      points: ptsTermEarned(s),
      sessions: recs.length
    };
  }).filter(r => r.faces || r.sessions || r.points);

  const key = HONOR.sort === "hifz" ? "faces"
            : HONOR.sort === "attend" ? "attend"
            : HONOR.sort === "quality" ? "quality"
            : HONOR.sort === "points" ? "points" : "score";

  return rows.sort((a, b) => (b[key] || 0) - (a[key] || 0));
}

function donorHonor() {
  /* قواعدُ الخادم لا تُجيز للداعم قراءةَ بيانات الطلاب بعد — يُقال ذلك صراحةً (٤٢٩) */
  if ((window.__READ_DENIED || []).indexOf("students") > -1 && !(cur("students") || []).length)
    return `<div class="page">${pageHead("لوحة الشرف", "")}<div class="card">${emptyState("لا تتوفّر البيانات لحسابك بعد",
      "صلاحيةُ الداعم لقراءة بيانات الطلاب لم تُفعَّل في قواعد النظام. راجع الإدارة لتفعيلها.")}</div></div>`;
  const rows = honorRows();
  const mosques = donorMosques();
  const top = rows.slice(0, 3);
  const rest = rows.slice(3, 30);

  const medal = i => ["🥇", "🥈", "🥉"][i] || "";

  const card = (r, i) => `<div class="hn-top hn-${i + 1}">
    <div class="hn-medal">${medal(i)}</div>
    <div class="hn-avatar">${initials(r.st.name)}</div>
    <strong>${esc(r.st.name || "—")}</strong>
    <small>${esc(r.st.circle || "—")}</small>
    <div class="hn-score">${toArabicDigits(r.score)}</div>
    <div class="hn-meta">
      <span>${toArabicDigits(r.faces)} وجه</span>
      <span>${toArabicDigits(r.attend)}٪ حضور</span>
      ${r.quality ? `<span>${toArabicDigits(r.quality)}٪ تقييم</span>` : ""}
    </div>
  </div>`;

  return `<div class="page">
    ${pageHead("لوحة شرف الطلاب",
      "المتميّزون في الحفظ والمواظبة وجودة التسميع")}

    <div class="hn-bar">
      ${mosques.length > 1 ? `<select class="filter-sel"
        onchange="window.honorSet('mosque',this.value)">
        <option value="">كلّ المساجد</option>
        ${mosques.map(m => `<option value="${esc(m.id)}"${
          HONOR.mosque === String(m.id) ? " selected" : ""}>${esc(m.name)}</option>`).join("")}
      </select>` : ""}

      <select class="filter-sel" onchange="window.honorSet('sort',this.value)">
        ${HONOR_SORTS.map(x => `<option value="${esc(x.k)}"${
          HONOR.sort === x.k ? " selected" : ""}>${esc(x.h)}</option>`).join("")}
      </select>

      <select class="filter-sel" onchange="window.honorSet('days',this.value)">
        ${[[7, "آخر أسبوع"], [30, "آخر شهر"], [90, "آخر ثلاثة أشهر"], [365, "آخر سنة"]]
          .map(d => `<option value="${d[0]}"${HONOR.days === d[0] ? " selected" : ""}>${
            esc(d[1])}</option>`).join("")}
      </select>
    </div>

    ${top.length
      ? `<div class="hn-podium">${top.map(card).join("")}</div>`
      : `<div class="card">${emptyState("لا بيانات بعد",
          "تظهر اللوحة حين يُرصد تسميع الطلاب وحضورهم.")}</div>`}

    ${rest.length ? `<div class="card">
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
        <thead><tr><th style="width:52px">#</th><th>الطالب</th><th>الحلقة</th>
          <th>الأوجه</th><th>الحضور</th><th>التقييم</th><th>الدرجة</th></tr></thead>
        <tbody>${rest.map((r, i) => `<tr>
          <td class="pt-num">${toArabicDigits(i + 4)}</td>
          <td><div class="td-name"><div class="mini-avatar">${initials(r.st.name)}</div>
            <div class="td-strong">${esc(r.st.name || "—")}</div></div></td>
          <td class="muted">${esc(r.st.circle || "—")}</td>
          <td class="pt-num">${toArabicDigits(r.faces)}</td>
          <td class="pt-num">${toArabicDigits(r.attend)}٪</td>
          <td class="pt-num">${r.quality ? toArabicDigits(r.quality) + "٪" : "—"}</td>
          <td class="pt-num"><strong>${toArabicDigits(r.score)}</strong></td>
        </tr>`).join("")}</tbody>
      </table></div></div>
    </div>` : ""}
  </div>`;
}

/* =========================================================================
   لوحة الداعم — نظرةٌ عامة على ثمرة إنفاقه
   ========================================================================= */
function donorDashboard() {
  /* قواعدُ الخادم لا تُجيز للداعم قراءةَ بيانات الطلاب بعد — يُقال ذلك صراحةً (٤٢٩) */
  if ((window.__READ_DENIED || []).indexOf("students") > -1 && !(cur("students") || []).length)
    return `<div class="page">${pageHead("لوحة الداعم", "")}<div class="card">${emptyState("لا تتوفّر البيانات لحسابك بعد",
      "صلاحيةُ الداعم لقراءة بيانات الطلاب لم تُفعَّل في قواعد النظام. راجع الإدارة لتفعيلها.")}</div></div>`;
  const studs = donorStudents();
  const mosques = donorMosques();
  const since = isoLocal(new Date(Date.now() - 30 * 86400000));

  const sids = studs.map(s => String(s.id));
  const recs = (cur("recitations") || []).filter(r =>
    sids.indexOf(String(r.studentId)) > -1 && String(r.date) >= since);
  const faces = recs.reduce((n, r) => n + (Number(r.faces) || 0), 0);

  const att = (cur("attendance") || []).filter(a =>
    a && !a.staffId && sids.indexOf(String(a.studentId)) > -1 && String(a.date) >= since);
  const present = att.filter(a => a.status === "حاضر" || a.status === "متأخر").length;
  const attPct = attPctOf(att);

  const circles = (cur("circles") || []).filter(c =>
    mosques.some(m => String(m.id) === String(c.mosqueId)));
  const teachers = new Set(circles.map(c => String(c.teacherId)).filter(Boolean)).size;

  const kpis = [
    { tint: "t-teal",  icon: "users",  num: studs.length,  label: "طالب" },
    { tint: "t-green", icon: "book",   num: faces,         label: "وجه في الشهر" },
    { tint: "t-blue",  icon: "check",  num: attPct,        label: "٪ حضور" },
    { tint: "t-gold",  icon: "teacher", num: teachers,     label: "معلّم" },
    { tint: "t-purple", icon: "grid",  num: circles.length, label: "حلقة" },
    { tint: "t-amber", icon: "mosque", num: mosques.length, label: "مسجد" }
  ].map(k => Object.assign(k, { dir: "flat", trend: "" }));

  const topThree = honorRows().slice(0, 3);

  return `<div class="page">
    ${pageHead("لوحة الداعم",
      mosques.length === 1 ? mosques[0].name : "نظرةٌ على أثر دعمك")}

    <div class="section"><div class="grid g-3 stagger">${kpis.map(kpiCard).join("")}</div></div>

    ${topThree.length ? `<div class="section">
      <div class="section-head"><h3>المتصدّرون هذا الشهر</h3></div>
      <div class="list-card">${topThree.map((r, i) => `<div class="list-row">
        <div class="hn-rank">${toArabicDigits(i + 1)}</div>
        <div style="flex:1"><strong style="font-size:13.5px">${esc(r.st.name)}</strong>
          <div class="muted" style="font-size:11.5px">${esc(r.st.circle || "—")} · ${
            toArabicDigits(r.faces)} وجه</div></div>
        <span class="badge b-teal">${toArabicDigits(r.score)}</span>
      </div>`).join("")}</div>
    </div>` : ""}

    ${noteCard(`ما تراه هنا للقراءة فقط — بيانات طلاب ${
      mosques.length === 1 ? "مسجدك" : "مساجدك"} وحدهم.`)}
  </div>`;
}

function modalCircle() {
  openModal("إضافة حلقة جديدة", "أدخل بيانات الحلقة",
    `<div class="form-grid">
      ${formField("اسم الحلقة", "full", "مثال: حلقة الإتقان", "c_name")}
      ${/* شعارُ الحلقة: تحدّده الإدارة ويظهر على بطاقتها في تطبيق المعلّم */ ""}
      ${photoField("c_photo", "", "شعار الحلقة أو صورتها")}
      ${facTwoFields("c_cx", "c_mosque", "", "")}
      ${formField("المعلم المسؤول", "select", cur("teachers").length ? cur("teachers").map(t => t.name) : ["—"], "c_teacher")}
      ${formField("نوع الحلقة", "select", circleTypeOptions("", STATE.complexId), "c_type")}
      <!-- الحلقة تُربط بأذانٍ فيتحرّك وقتها معه، أو بوقتٍ ثابت -->
      <div class="field full"><label>توقيت الحلقة</label>
        <select id="c_mode" onchange="window.circleTimeMode('c',this.value)">
          <option value="fixed">وقت ثابت</option>
          <option value="anchor">مرتبط بأذان</option>
        </select></div>

      <div class="field" id="c_fixedA">${formField("وقت البداية", "time", "16:30", "c_start")}</div>
      <div class="field" id="c_fixedB">${formField("وقت النهاية", "time", "18:00", "c_end")}</div>

      <div class="field" id="c_anchA" style="display:none"><label>تبدأ بعد</label>
        <select id="c_anchor">${PRAYERS.map(p2 =>
          `<option value="${esc(p2.k)}"${p2.k === "Asr" ? " selected" : ""}>${esc(p2.h)}</option>`).join("")}</select></div>
      <div class="field" id="c_anchB" style="display:none"><label>بـ (دقيقة)</label>
        <input id="c_offset" type="number" min="0" max="180" value="15" dir="ltr"></div>
      <div class="field" id="c_anchC" style="display:none"><label>تنتهي بأذان</label>
        <select id="c_endAnchor"><option value="">— بلا —</option>${PRAYERS.map(p2 =>
          `<option value="${esc(p2.k)}"${p2.k === "Maghrib" ? " selected" : ""}>${esc(p2.h)}</option>`).join("")}</select></div>
      <div class="field"><label>الحد الأقصى للطلاب</label>
        <input id="c_cap" type="number" min="0" placeholder="بلا حد"></div>
      ${(() => {
        const t = (cur("terms") || []).filter(x => x.status !== "منتهية");
        return t.length ? `<div class="field"><label>الفترة الدراسية</label>
          <select id="c_term"><option value="">— بلا فترة —</option>
          ${t.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}
          </select></div>` : "";
      })()}
      ${daysPicker("c_days", "")}
    </div>`,
    `<button class="btn btn-primary" data-action="save-circle">${ic("check", 16)} حفظ الحلقة</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
/* =========================================================================
   صورة الشخص — منتقٍ مشترك للطالب والمعلم والمستخدم
   -------------------------------------------------------------------------
   Firebase Storage غير مفعّل على المشروع، والصور في هذا النظام تُخزَّن
   base64 داخل مستند Firestore (كما في شعارات المنشآت). وحدّ المستند
   ميغابايت واحد، ولأن loadAllData تنزّل المجموعات كاملة على كل جهاز فإن
   حجم الصورة يُضرب في عدد الأشخاص. لذلك تُصغَّر إلى 160 بكسل بجودة 0.72،
   فيبقى الملف نحو 6–9 كيلوبايت لا 300.
   ========================================================================= */

const PHOTO_MAX = 160;
const PHOTO_Q   = 0.72;

function photoField(id, current, label) {
  const src = current || "";
  return `<div class="field full pf-field">
    <label>${esc(label || "الصورة الشخصية")}</label>
    <div class="pf-row">
      <div class="pf-avatar" id="${id}_av">${src
        ? `<img src="${esc(src)}" alt="">`
        : `<span class="pf-ph">${ic("user", 24)}</span>`}</div>
      <div class="pf-actions">
        <button type="button" class="btn btn-ghost btn-sm"
          onclick="document.getElementById('${id}_input').click()">${ic("plus", 15)} اختر صورة</button>
        <button type="button" class="btn btn-ghost btn-sm" id="${id}_del"
          onclick="window.photoClear('${jsAttr(id)}')" ${src ? "" : 'style="display:none"'}>${ic("x", 15)} إزالة</button>
        <div class="muted" style="font-size:11.5px">JPG أو PNG — تُصغَّر تلقائياً</div>
      </div>
    </div>
    <input type="file" id="${id}_input" accept="image/*" style="display:none"
      onchange="window.photoPick(this, '${jsAttr(id)}')">
  </div>`;
}

/* الصور المختارة في النموذج الحالي، تُقرأ عند الحفظ */
const PHOTO_BUF = {};

window.photoPick = function (input, id) {
  const f = input.files && input.files[0];
  if (!f) return;
  if (!/^image\//.test(f.type)) { showToast("اختر ملف صورة صالحاً", "warn"); input.value = ""; return; }
  if (f.size > 6 * 1024 * 1024) { showToast("حجم الصورة كبير — أقصى 6 ميغابايت", "warn"); input.value = ""; return; }

  const reader = new FileReader();
  reader.onerror = function () { showToast("تعذّرت قراءة الصورة", "warn"); };
  reader.onload = function (e) {
    const img = new Image();
    img.onerror = function () { showToast("الملف ليس صورة صالحة", "warn"); };
    img.onload = function () {
      /* قصّ مربع من الوسط ثم تصغير — فلا تتشوّه الصور الطولية */
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2, sy = (img.height - side) / 2;
      const cv = document.createElement("canvas");
      cv.width = PHOTO_MAX; cv.height = PHOTO_MAX;
      cv.getContext("2d").drawImage(img, sx, sy, side, side, 0, 0, PHOTO_MAX, PHOTO_MAX);

      const data = cv.toDataURL("image/jpeg", PHOTO_Q);
      PHOTO_BUF[id] = data;

      const av = document.getElementById(id + "_av");
      if (av) av.innerHTML = '<img src="' + data + '" alt="">';
      const del = document.getElementById(id + "_del");
      if (del) del.style.display = "";
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(f);
};

window.photoClear = function (id) {
  PHOTO_BUF[id] = "";
  const av = document.getElementById(id + "_av");
  if (av) av.innerHTML = '<span class="pf-ph">' + ic("user", 24) + '</span>';
  const del = document.getElementById(id + "_del");
  if (del) del.style.display = "none";
  const inp = document.getElementById(id + "_input");
  if (inp) inp.value = "";
};

/* قيمة الصورة عند الحفظ: المختارة إن وُجدت، وإلا القديمة */
function photoVal(id, current) {
  return PHOTO_BUF[id] !== undefined ? PHOTO_BUF[id] : (current || "");
}

function photoReset(id) { delete PHOTO_BUF[id]; }

/* =========================================================================
   حقلا المنشأة — المجمع ثم المسجد
   -------------------------------------------------------------------------
   القائمة الموحّدة السابقة كانت تخلط المستويين في خانة واحدة، فلا يظهر
   للإدارة أي مجمع ينتمي إليه الطالب إلا بالاستنتاج. صارا حقلين مرتبطين:
   اختيار المجمع يحصر المساجد المعروضة على مساجده، ويبقى خيار «بلا مسجد»
   لمن يتبع المجمع مباشرة.
   ========================================================================= */

/* المسجدُ الذي لا اختيارَ فيه: من دخل مسجداً بعينه، أو من لا مسجدَ له
   سواه لأن دورَه مديرُ مسجد. سؤالُه عن المسجد سؤالٌ عمّا يعرفه النظام. */
function facLockedMosqueId() {
  try {
    var c = facCtx();
    if (c && c.coll === "mosques" && c.id) return String(c.id);
  } catch (e) { softFail("facLockedMosqueId", e); }
  var u = (typeof STATE !== "undefined" && STATE.user) || {};
  /* المشرفُ كمدير المسجد: مسجدُه واحدٌ لا يختار غيره، فلا يُسأل عنه */
  var r = String(u.role || "");
  if ((r === "mosqueManager" || r === "supervisor") && u.mosqueId) return String(u.mosqueId);
  return "";
}

function facTwoFields(idCx, idMq, curCxId, curMqId) {
  const cx = cur("complexes"), mq = cur("mosques");

  /* المسجدُ محسومٌ: يُكتب في حقلٍ مخفيّ ويُعرض اسمُه للعلم لا للاختيار.
     الحقلُ المخفيّ ضروريٌّ لأن الحفظَ يقرأ القيمةَ بـ val("#id"). */
  const lockMq = facLockedMosqueId();
  if (lockMq) {
    const lm = mq.find(x => String(x.id) === lockMq) || {};
    return `<input type="hidden" id="${idCx}" value="${esc(String(lm.complexId || ""))}">
      <input type="hidden" id="${idMq}" value="${esc(lockMq)}">
      <div class="field" style="grid-column:1/-1"><label>المسجد</label>
        <div class="kv" style="border-bottom:0;padding:9px 0">
          <strong>${esc(lm.name || "—")}</strong>
          <span class="muted" style="font-size:12px">يُنسب تلقائياً</span>
        </div></div>`;
  }

  /* المجمع الحالي: المصرَّح به، أو المشتقّ من المسجد */
  let cxId = String(curCxId || "");
  if (!cxId && curMqId) {
    const m = mq.find(x => String(x.id) === String(curMqId));
    if (m) cxId = String(m.complexId || "");
  }

  /* والمجمّعُ كذلك: مجمّعٌ خارجَ نطاق الرؤية لا يُمحى بفتح النموذج */
  let cxList = cx.slice();
  if (cxId && !cxList.some(c => String(c.id) === cxId)) {
    const ownCx = dbArr("complexes")
      .find(c => String(c.id) === cxId);
    if (ownCx) cxList = cxList.concat([ownCx]);
  }
  const cxOpts = `<option value="">— بلا مجمع (مستقل) —</option>` +
    cxList.map(c => `<option value="${esc(String(c.id))}" ${String(c.id) === cxId ? "selected" : ""}>${esc(c.name || "—")}</option>`).join("");

  let inCx = cxId ? mq.filter(m => String(m.complexId || "") === cxId) : mq;
  /* =======================================================================
     المسجدُ الحالي يبقى في القائمة ولو خالف مجمَّعه
     -----------------------------------------------------------------------
     القائمةُ تُحصر بمساجد المجمّع المختار. فسجلٌّ قديمٌ مسجدُه بلا مجمّع،
     أو مسجدُه في مجمّعٍ آخر، لا يجد قيمتَه في القائمة فتُقرأ فارغةً —
     ويُمحى مسجدُه بمجرّد فتح النموذج وحفظه. تُضاف قيمتُه الحالية دائماً.
     ======================================================================= */
  if (curMqId && !inCx.some(m => String(m.id) === String(curMqId))) {
    const own = mq.find(m => String(m.id) === String(curMqId));
    if (own) inCx = inCx.concat([own]);
  }
  const mqOpts = `<option value="">— بلا مسجد —</option>` +
    inCx.map(m => `<option value="${esc(String(m.id))}" ${String(m.id) === String(curMqId || "") ? "selected" : ""}>${esc(m.name || "—")}</option>`).join("");

  return `<div class="field"><label>المجمع التعليمي</label>
      <select id="${idCx}" onchange="window.facCxChange('${idCx}','${idMq}')">${cxOpts}</select></div>
    <div class="field"><label>المسجد</label>
      <select id="${idMq}">${mqOpts}</select>
      <div class="hint" id="${idMq}_hint"></div></div>`;
}

/* =========================================================================
   حلقةٌ فيها طلابٌ لا تُحذف
   -------------------------------------------------------------------------
   كان الحذفُ يمحو الحلقةَ ويترك طلابَها مرتبطين بمعرّفٍ لا وجودَ له: تختفي
   الحلقةُ عند المعلّم فيختفي معها طلابُها من تحضيره، ويبقون في جدول الإدارة
   بحلقةٍ محذوفة. ولا يُنقل أحدٌ تلقائياً — فيُردّ الحذفُ ويُقال السبب،
   وينقلهم المخوَّلُ بنفسه أوّلاً ثمّ يحذف.
   ========================================================================= */
function circleDelBlocked(cid) {
  /* (D11) ومن ضُمّ إليها من حلقةٍ أخرى (circleIds) والموقوفُ كذلك: كانوا لا يُعدّون، فتُحذف
     الحلقةُ ويبقى في سجلّاتهم معرّفُ حلقةٍ لا وجود لها. ويُسمّى المتأثّرون، ولا يُحذف تابعٌ تلقائياً */
  const k = String(cid);
  const hit = (DB.students || []).filter(s => s && (String(s.circleId || "") === k ||
    (Array.isArray(s.circleIds) && s.circleIds.map(String).indexOf(k) > -1)));
  if (!hit.length) return false;
  const nm = hit.slice(0, 5).map(s => s.name || "—").join("، ") + (hit.length > 5 ? "…" : "");
  showToast("لا تُحذف الحلقة وفيها " + toArabicDigits(hit.length) +
    " طالباً (" + nm + ") — انقلهم إلى حلقةٍ أخرى أوّلاً", "warn");
  return true;
}

/* تغيير المجمع يعيد بناء قائمة مساجده */
window.facCxChange = function (idCx, idMq) {
  const cxSel = document.getElementById(idCx);
  const mqSel = document.getElementById(idMq);
  const hint  = document.getElementById(idMq + "_hint");
  if (!cxSel || !mqSel) return;

  const cxId = cxSel.value;
  const list = (cur("mosques") || []).filter(m => !cxId || String(m.complexId || "") === String(cxId));

  mqSel.innerHTML = `<option value="">— بلا مسجد —</option>` +
    list.map(m => `<option value="${esc(String(m.id))}">${esc(m.name || "—")}</option>`).join("");

  if (hint) {
    hint.textContent = cxId && !list.length
      ? "لا مساجد في هذا المجمع بعد — سيتبع الطالب المجمع مباشرةً."
      : "";
  }
};

/* قراءة الحقلين عند الحفظ */
function facTwoValue(idCx, idMq) {
  const cxId = val("#" + idCx) || "";
  const mqId = val("#" + idMq) || "";
  const m = mqId ? (cur("mosques") || []).find(x => String(x.id) === String(mqId)) : null;
  return {
    mosqueId: mqId,
    mosque: m ? (m.name || "—") : "—",
    /* المجمع المصرَّح به، وإلا مجمع المسجد المختار */
    complexId: cxId || (m ? (m.complexId || "") : "")
  };
}

/* =========================================================================
   مستويات البرنامج · تاريخ الميلاد · أيام الحلقة
   -------------------------------------------------------------------------
   نموذج الطالب كان يعرض أربعة نصوص ثابتة للمستوى لا صلة لها ببرنامجه،
   ويحفظ العمر رقماً جامداً يشيخ معه الطالب ولا يشيخ، وأيام الحضور نصاً
   حراً بينما الحلقة تحمل أيامها منظّمة.
   ========================================================================= */

/* مستويات برنامجٍ بالاسم — النموذج يعرف اسم البرنامج لا معرّفه */
function lvOptionsFor(programName, selId) {
  const pg = (cur("programs") || []).find(x => String(x.name) === String(programName));
  if (!pg) return [];
  return (cur("levels") || [])
    .filter(x => String(x.programId) === String(pg.id) && x.status !== "موقوف")
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}

/* حقل المستوى: يتبع البرنامج المختار ويُحدَّث بتغيّره */
function levelField(id, programName, currentId, currentName, allowNone) {
  const lv = lvOptionsFor(programName);
  if (!lv.length) {
    return `<div class="field"><label>المستوى</label>
      <select id="${id}"><option value="">— لا مستويات لهذا البرنامج —</option></select>
      <small style="font-size:11px;color:var(--text-faint)">عرّفها من الإعدادات ← البرامج والمستويات</small>
    </div>`;
  }
  /* في التعديل (allowNone): طالبٌ بلا مستوى يبقى «—» ولا يُسنَد إلى أوّل
     مستوى تلقائياً بأيّ حفظ (٤٣١) */
  const isSel = x => String(currentId) === String(x.id) ||
                     (!currentId && String(currentName) === String(x.name));
  const none = allowNone && !lv.some(isSel);
  return `<div class="field"><label>المستوى</label><select id="${id}">
    ${none ? `<option value="" selected>—</option>` : ""}${lv.map(x => {
      const sel = isSel(x);
      return `<option value="${esc(x.id)}"${sel ? " selected" : ""}>${esc(x.name)}${
        x.qty ? " — " + toArabicDigits(x.qty) + " " + esc(x.unit || "وجه") : ""}</option>`;
    }).join("")}</select></div>`;
}

/* تبديل البرنامج يعيد بناء قائمة المستوى: مستوى من برنامج آخر ربطٌ خاطئ */
/* حقولُ الخطّة لا تُعرض لمن سُجّل للتحضير وحده: عرضُها يوهم بأنها مطلوبة. */
window.stuEnrollChanged = function () {
  var v = val("#s_enroll", "");
  var show = v === "plan";
  ["s_progWrap", "s_levelWrap"].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.style.display = show ? "" : "none";
  });
};

window.stuProgChanged = function (progSel, lvlSel) {
  const pEl = document.getElementById(progSel), lEl = document.getElementById(lvlSel);
  if (!pEl || !lEl) return;
  const lv = lvOptionsFor(pEl.value);
  lEl.innerHTML = lv.length
    ? lv.map(x => `<option value="${esc(x.id)}">${esc(x.name)}${
        x.qty ? " — " + toArabicDigits(x.qty) + " " + esc(x.unit || "وجه") : ""}</option>`).join("")
    : '<option value="">— لا مستويات لهذا البرنامج —</option>';
};

/* الاسم من المعرّف — يُحفظ الاثنان: المعرّف للربط والاسم ليبقى مقروءاً */
/* =========================================================================
   اسمُ المستوى والبرنامج: جوابٌ واحدٌ لكلّ سائل
   -------------------------------------------------------------------------
   «في المعلّم جايبلي إنّه في المستوى الأول، والإدارة ما ذاكرة مستوى»:
   كانت بطاقةُ الإدارة تقرأ st.level (نصّاً محفوظاً في سجلّ الطالب)، وبطاقةُ
   المعلّم تقرأ plan.level (نصّاً في سجلّ الخطة). فإن كُتب أحدُهما ولم
   يُكتب الآخرُ اختلف القولان في الطالب الواحد.

   و lvNameById كانت تقرأ عبر cur("levels") — وهي مصفّاةٌ بنطاق المنشأة.
   فمستوىً بلا بصمةِ مسجدٍ أو مجمّع يسقط عن بعض الحسابات فتُعرض «—» وهو
   موجود. والطالبُ نفسُه مرَّ بالتصفية قبلَ أن نسأل عن مستواه، فمن رآه فله
   أن يرى اسمَ مستواه — ولا تُفتح بهذا رؤيةٌ زائدة ولا كتابةَ هنا ألبتّة.
   ========================================================================= */
function lvNameById(id) {
  const all = dbArr("levels");
  const l = all.find(x => x && String(x.id) === String(id));
  return l ? (l.name || "") : "";
}

function prgNameById(id) {
  if (!id) return "";
  const all = dbArr("programs")
    .concat((sysPrograms() || []));
  const p = all.find(x => x && String(x.id) === String(id));
  return p ? (p.name || "") : "";
}

/* مستوى الطالب كما يقوله النظامُ كلُّه: نصُّه المحفوظ، فإن لم يكن
   فاسمُ مستواه بمعرّفه، فإن لم يكن فما في سجلّ خطته. */
/* =========================================================================
   (٦٧٧) مستوى الطالب — مصدرٌ واحد: خطتُه المعتمدة
   -------------------------------------------------------------------------
   «الطالبُ في جزء قد سمع في المستويات، ويظهر لي جزء عم — أريد حلّاً نهائياً».
   كان للمستوى مصدران: خطةُ الطالب (plan.levelId — يقرؤها المحرّكُ وصفحةُ المستويات)
   ونصٌّ في سجلّه (st.level — تقرؤه البطاقاتُ والجداول). وكانت stuLevelName تقدّم
   نصَّ السجلّ، وتأخذ أوّلَ خطةٍ للطالب ولو كانت مستبدَلة. فإذا نُقل المستوى في
   الخطة (ترقيةٌ أو اعتمادٌ أو باني الخطط) وبقي نصُّ السجلّ القديم، ظهر المستوى القديم.
   فصار: الخطةُ المعتمدة (غيرُ المستبدَلة) أوّلاً — معرّفُها ثمّ اسمُها — ثمّ السجلّ.
   ويُسوّى سجلُّ الطالب في الذاكرة على خطته عند كلّ رسم (stuLevelAlign) فتتّفق كلُّ
   الشاشات التي تقرأ st.level مباشرة — بلا كتابةٍ إلى قاعدة البيانات.
   ========================================================================= */
function stuActivePlanOf(st) {
  if (!st) return null;
  /* (٧١٥) planOfStudent يعرف الفترة: «لا خطة» في فترته جوابٌ لا فراغٌ يُملأ بخطة فترةٍ أخرى.
     كان الرجوعُ إلى أوّل خطةٍ له في أيّ فترة يجعل مستواه وبرنامجه يتبعان خطةَ الفترة السابقة
     حين يُرحَّل «بدون خطة» — فتتغيّر بياناتُه بالنقل */
  try { return planOfStudent(st) || null; } catch (e) { softFail("stuActivePlanOf", e); }
  return dbArr("plans")
    .find(p => p && p.superseded !== true && String(p.studentId) === String(st.id)) || null;
}
function stuLevelName(st) {
  if (!st) return "";
  const pl = stuActivePlanOf(st) || {};
  return lvNameById(pl.levelId)
      || String(pl.level || "").trim()
      || lvNameById(st.levelId)
      || String(st.level || "").trim()
      || "";
}
function stuLevelAlign() {
  /* (٧١٥) فترةٌ سابقةٌ معروضة: السجلُّ الحيُّ لفترة العمل — لا يُسوّى على خطة الفترة المعروضة */
  if (viewReadOnly()) return 0;
  const studs = dbArr("students");
  if (!studs.length || !Array.isArray(DB.plans) || !DB.plans.length) return 0;
  let n = 0;
  studs.forEach(st => {
    if (!st || st.attOnly) return;
    const pl = stuActivePlanOf(st);
    if (!pl) return;
    const id = pl.levelId != null && pl.levelId !== "" ? String(pl.levelId) : "";
    const nm = (id && lvNameById(id)) || String(pl.level || "").trim();
    if (!nm) return;
    if (String(st.level || "").trim() !== nm || (id && String(st.levelId || "") !== id)) {
      st.level = nm; if (id) st.levelId = id; n++;
    }
  });
  return n;
}
window.stuLevelAlign = stuLevelAlign;

/* =========================================================================
   (٦٨٥) «أوّلُ شيءٍ أن نحدّد المستوى: جزءُ عمّ أو أيُّ جزءٍ هو يحفظ فيه»
   -------------------------------------------------------------------------
   المستوى يُعرف من موضع حفظ الطالب نفسِه: آخرُ ما سمّعه من الحفظ (أو موضعُ
   البدء الذي ضُبط له إن كان أحدثَ أو لم يُسمِّع بعد)، ثمّ المستوى الذي يحوي
   هذا الموضعَ بين مستويات برنامجه (مدى ركن الحفظ أو من سورة/إلى سورة).

   والتصحيحُ لا يقع تلقائياً: تُعرض قائمةُ المختلفين على المشرف/الإدارة
   ويعتمد ما يراه (canPromoteLevel) — والمعلّمُ لا يرى الأداةَ ولا يملكها.
   ونهايةُ المستوى لا تنقله: الموضعُ آخرُ ما سمّعه، فيبقى في مستواه حتى
   يرقّيه المشرف (planPromote) — الحارسُ والترقيةُ كما هما.
   ========================================================================= */
function lvRangeAny(lv, dirHint) {
  if (!lv) return null;
  const rg = lvRangeOf(lv);
  if (rg) return rg;
  const fs = Number(lv.fromSurah), ts = Number(lv.toSurah);
  if (!(fs > 0 && ts > 0)) return null;
  const dir = fs > ts ? "backward" : (fs < ts ? "forward" : (dirHint === "backward" ? "backward" : "forward"));
  return { start: { s: fs, a: Math.max(1, Number(lv.fromAyah) || 1) },
           end: { s: ts, a: Number(lv.toAyah) > 0 ? Number(lv.toAyah) : 0 }, dir };
}
function lvRangeHas(rg, pos) {
  if (!rg || !pos || !(Number(pos.s) > 0)) return false;
  const k = lvKey(rg.dir, pos.s, Number(pos.a) || 1);
  return k >= lvKey(rg.dir, rg.start.s, rg.start.a) && k <= lvKey(rg.dir, rg.end.s, rg.end.a || 999);
}
/* موضعُ حفظ الطالب: آخرُ حفظٍ منجَز، أو موضعُ البدء المضبوط إن كان أحدث */
function stuHifzPos(plan) {
  if (!plan) return null;
  const done = (asgOf(plan.studentId)).filter(a => a &&
    String(a.kind || "").indexOf("hifz") === 0 && a.status === "done" && Number(a.toS) > 0)
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")) ||
      ((Number(a.closedAt) || Number(a.ts) || 0) - (Number(b.closedAt) || Number(b.ts) || 0))).pop() || null;
  const fs = Number(plan.hifzFromS) || 0;
  const posTs = Number(plan.hifzPosTs) || 0;
  const dTs = done ? (Number(done.closedAt) || Number(done.ts) || 0) : 0;
  if (fs > 0 && (!done || (posTs && posTs > dTs))) return { s: fs, a: Number(plan.hifzFromA) || 1, by: "start" };
  if (done) return { s: Number(done.toS), a: Number(done.toA) || 1, by: "done" };
  return null;
}
function stuLevelDetect(st) {
  if (!st || st.attOnly) return null;
  const plan = stuActivePlanOf(st);
  if (!plan) return null;
  const pos = stuHifzPos(plan);
  if (!pos) return null;
  const L = cur("levels") || [];
  let saved = plan.levelId ? L.find(x => String(x.id) === String(plan.levelId)) : null;
  const pid = String(plan.programId || (saved && saved.programId) || st.programId || "");
  if (!pid) return null;
  const dh = dirOf(plan.direction);
  const sibs = L.filter(x => x && String(x.programId) === pid && x.status !== "موقوف")
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  const hits = sibs.filter(x => lvRangeHas(lvRangeAny(x, dh), pos));
  if (!hits.length) return { st, plan, pos, saved, lv: null, same: true };
  const lv = (saved && hits.find(x => String(x.id) === String(saved.id))) || hits[0];
  return { st, plan, pos, saved, lv, same: !!(saved && String(saved.id) === String(lv.id)) };
}
window.stuLevelDetect = stuLevelDetect;
function stuLevelMismatches() {
  return (cur("students") || []).map(st => { try { return stuLevelDetect(st); } catch (e) { return null; } })
    .filter(x => x && x.lv && !x.same);
}
window.stuLevelMismatches = stuLevelMismatches;

window.lvAlignOpen = function () {
  if (!canPromoteLevel()) { showToast("تحديدُ المستوى للمشرف والإدارة", "warn"); return; }
  const list = stuLevelMismatches();
  const posTxt = p => (surahName(p.s)) +
    " " + toArabicDigits(p.a) + (p.by === "start" ? " (موضعُ البدء)" : " (آخرُ ما سمّعه)");
  openModal("تحديد المستوى من موضع الحفظ", toArabicDigits(list.length) + " طالباً مستواه المسجَّل لا يحوي موضعَ حفظه",
    list.length
      ? `<div class="lva-list">${list.map(x => `<label class="lva-row">
          <input type="checkbox" class="lva-ck" value="${esc(String(x.st.id))}" checked>
          <span class="lva-name"><strong>${esc(x.st.name || "—")}</strong>
            <small class="pt-muted">يحفظ في: ${esc(posTxt(x.pos))}</small></span>
          <span class="lva-lv"><span class="pt-muted">${esc((x.saved && x.saved.name) || x.plan.level || "بلا مستوى")}</span>
            ← <strong>${esc(x.lv.name || "—")}</strong></span>
        </label>`).join("")}</div>` + noteCard("لا يُعدَّل شيءٌ إلّا ما تعتمده هنا. ونهايةُ المستوى لا تنقل الطالب — الانتقالُ للمشرف أو بالاختبار.")
      : noteCard("مستوى كلِّ طالبٍ يوافق موضعَ حفظه."),
    (list.length ? `<button class="btn btn-primary" onclick="window.lvAlignDo()">${ic("check", 15)} اعتماد المحدَّد</button>` : "") +
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};
window.lvAlignDo = function (ids) {
  if (!canPromoteLevel()) { showToast("تحديدُ المستوى للمشرف والإدارة", "warn"); return Promise.resolve(0); }
  const pick = Array.isArray(ids) ? ids.map(String)
    : Array.from(document.querySelectorAll(".lva-ck:checked")).map(x => String(x.value));
  if (!pick.length) { showToast("حدّد طالباً واحداً على الأقل", "warn"); return Promise.resolve(0); }
  const who = meUser().name || "";
  const rows = stuLevelMismatches().filter(x => pick.indexOf(String(x.st.id)) > -1);
  return rows.reduce((pr, x) => pr.then(n => {
    const snapP = JSON.parse(JSON.stringify(x.plan));
    x.plan.levelId = String(x.lv.id); x.plan.level = x.lv.name || "";
    x.plan.levelAlignedAt = Date.now(); x.plan.levelAlignedBy = who;
    /* تغييرُ المستوى ارتباطٌ: إجراءٌ صريحٌ اعتمده المشرف (linkChange) لا مزامنةٌ تلقائية */
    const _lk = fn => typeof window.linkChange === "function" ? window.linkChange(fn) : fn();
    return _lk(() => saveOrUndo("plans", x.plan, () => recRestore(x.plan, snapP))).then(ok => {
      if (!ok) return n;
      const snapS = JSON.parse(JSON.stringify(x.st));
      x.st.levelId = String(x.lv.id); x.st.level = x.lv.name || "";
      return _lk(() => saveOrUndo("students", x.st, () => recRestore(x.st, snapS))).then(() => n + 1);
    });
  }), Promise.resolve(0)).then(n => {
    try { closeModal(); } catch (e) { softFail("lvAlignDo", e); }
    showToast("حُدِّد مستوى " + toArabicDigits(n) + " طالباً من موضع حفظه" +
      (n < rows.length ? " — ورفض الخادمُ " + toArabicDigits(rows.length - n) : ""), n ? "success" : "warn");
    mount();
    return n;
  });
};

function stuProgramName(st) {
  if (!st) return "";
  const pl = dbArr("plans")
    .find(p => p && String(p.studentId) === String(st.id)) || {};
  return String(st.program || "").trim()
      || prgNameById(st.programId)
      || String(pl.program || "").trim()
      || prgNameById(pl.programId)
      || "";
}

/* العمر من تاريخ الميلاد: القيمة المحفوظة تشيخ مع صاحبها */
function ageFromBirth(birth) {
  if (!birth) return null;
  const d = new Date(birth);
  if (isNaN(d.getTime())) return null;
  const n = Math.floor((Date.now() - d.getTime()) / 31557600000);
  return n >= 0 && n < 120 ? n : null;
}

/* أيام الحلقة — الطالب يرثها بدل كتابتها نصاً حراً */
function circleDaysOf(circleName) {
  /* من السجلّ لا من المصفّاة — للعلّة نفسِها التي في studentCircleDays */
  const c = dbArr("circles")
    .find(x => x && String(x.name) === String(circleName));
  if (!c) return "";
  const d = c.days || c.circleDays;
  return Array.isArray(d) ? d.join(" · ") : String(d || "");
}

function modalStudent() {
  openModal("إضافة طالب جديد", "أدخل بيانات الطالب وخطته",
    `<div class="form-grid">
      ${photoField("s_photo", "", "صورة الطالب")}
      ${formField("اسم الطالب", "text", "الاسم الكامل", "s_name")}
      <div class="field"><label>تاريخ الميلاد</label>
        <input id="s_birth" type="date">
        <small style="font-size:11px;color:var(--text-faint)">العمر يُحسب منه فلا يشيخ الرقم وحده</small></div>
      ${phoneBox("رقم ولي الأمر", "s_parent", "", "+966", "field")}
      ${facTwoFields("s_cx", "s_mosque", "", "")}
      ${formField("الحلقة", "select", cur("circles").length ? cur("circles").map(c => c.name) : ["—"], "s_circle")}
      ${formField("نوع الدوام", "select", ["دوام كامل", "دوام جزئي"], "s_attType")}
      <div class="field"><label>أيام الحضور</label>
        <input id="s_days" placeholder="تُملأ من أيام الحلقة إن تُركت فارغة"></div>
      <!-- نوعُ التسجيل: الطالبُ إمّا يُنسب إلى خطّةٍ فيُتابَع تسميعُه، وإمّا
           يُسجَّل للتحضير وحده. كان يُضاف بلا تحديد فيبقى بلا خطّةٍ ولا
           أحدَ يدري أمقصودٌ ذلك أم سهوٌ — فصار الاختيارُ إلزامياً. -->
      <div class="field"><label>نوع التسجيل <span style="color:#e04b4b">*</span></label>
        <select id="s_enroll" onchange="window.stuEnrollChanged()">
          <option value="">— اختر —</option>
          <option value="plan">تُنسب لخطة</option>
          <option value="attend">تحضير فقط</option>
        </select></div>

      ${formField("البرنامج القرآني", "select", programsForPick().length ? programsForPick().map(p => p.name) : ["—"], "s_program")
        .replace("<select", `<select onchange="window.stuProgChanged('s_program','s_level')"`)
        .replace('class="field"', 'class="field" id="s_progWrap"')}
      ${levelField("s_level", (DB.programs[0] || {}).name || "", "", "")
        .replace('class="field"', 'class="field" id="s_levelWrap"')}
      ${formField("الحالة", "select", ["نشط", "متوقف"], "s_status")}

      <!-- بياناتٌ شخصية: المواصفات تُلزم بها ملفّ الطالب، ولم يكن في
           النظام موضعٌ لها فتُكتب على الورق خارجه أو تُنسى. -->
      <div class="field full" style="margin-top:6px">
        <div class="fld-sep">البيانات الشخصية</div></div>

      <div class="field"><label>رقم الهوية</label>
        <input id="s_idno" dir="ltr" inputmode="numeric" maxlength="10"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
      ${/* (٦٦٦) حسابُ الدخول يُنشأ مع الإضافة برقم الهوية */
        canGrantRole("student") ? `<div class="field full"><label class="chk-line" style="display:flex;gap:8px;align-items:center;font-weight:600">
          <input type="checkbox" id="s_login" checked>
          إنشاء حساب دخول للطالب برقم هويته — تظهر كلمة المرور المبدئية بعد الحفظ لتسلّمها له</label></div>` : ""}

      <div class="field"><label>الجنسية</label>
        <input id="s_nat" placeholder="سعودي"></div>

      <div class="field"><label>المدرسة</label>
        <input id="s_school" placeholder="اسم المدرسة"></div>

      <div class="field"><label>الصف الدراسي</label>
        <select id="s_grade">${["—"].concat(
          ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس"].map(x => x + " ابتدائي"),
          ["الأول", "الثاني", "الثالث"].map(x => x + " متوسط"),
          ["الأول", "الثاني", "الثالث"].map(x => x + " ثانوي"),
          ["جامعي", "خرّيج"]
        ).map(x => `<option>${x}</option>`).join("")}</select></div>

      <div class="field"><label>جوال الطالب</label>
        <input id="s_phone" type="tel" inputmode="numeric" placeholder="اختياري"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>

      <div class="field"><label>صلة ولي الأمر</label>
        <select id="s_rel">${["الأب", "الأم", "الأخ", "الجد", "العم", "الوصي", "أخرى"]
          .map(x => `<option>${x}</option>`).join("")}</select></div>

      <div class="field full"><label>العنوان / الحيّ</label>
        <input id="s_addr" placeholder="اختياري"></div>

      <!-- ملاحظةٌ صحية: يراها المعلّم في وقتها، ومكانها ليس ورقةً في جيب -->
      <div class="field full"><label>ملاحظات صحية</label>
        <input id="s_health" placeholder="حساسية · دواء · ما يلزم معلّمه معرفته">
        <small style="font-size:11px;color:var(--text-faint)">
          تظهر لمعلّمه في ملفّ الطالب</small></div>
    </div>`,
    `<button class="btn btn-primary" data-action="save-student">${ic("check", 16)} حفظ الطالب</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
function modalEditStudent(id) {
  const s = DB.students.find(x => x.id == id);
  if (!s) { showToast("الطالب غير موجود", "warn"); return; }
  openModal("تعديل بيانات الطالب", "عدّل بيانات الطالب ثم احفظ",
    `<div class="form-grid">
      ${photoField("es_photo", s.photo || "", "صورة الطالب")}
      <div class="field"><label>اسم الطالب</label><input id="es_name" value="${esc(s.name)}"></div>
      <div class="field"><label>تاريخ الميلاد</label>
        <input id="es_birth" type="date" value="${esc(s.birth || "")}">
        ${s.birth ? `<small style="font-size:11px;color:var(--text-faint)">العمر: ${
          toArabicDigits(ageFromBirth(s.birth) ?? "—")} سنة</small>` : ""}</div>
      ${phoneBox("رقم ولي الأمر", "es_parent", s.parent === "—" ? "" : s.parent, s.parentCC, "field")}
      ${facTwoFields("es_cx", "es_mosque", s.complexId || "", s.mosqueId || "")}
      <div class="field"><label>الحلقة</label><select id="es_circle">${stuCircleOpts(s)}</select></div>
      <div class="field"><label>نوع الدوام</label><select id="es_attType"><option ${s.attType === "دوام كامل" ? "selected" : ""}>دوام كامل</option><option ${s.attType === "دوام جزئي" ? "selected" : ""}>دوام جزئي</option></select></div>
      <div class="field"><label>حلقات إضافية</label>
        <select id="es_circles" multiple size="3">
          ${(cur("circles") || []).map(c => {
            const on = (studentCircleIds(s))
              .indexOf(String(c.id)) > -1;
            return `<option value="${esc(c.id)}"${on ? " selected" : ""}>${esc(c.name)}</option>`;
          }).join("")}
        </select>
        <small class="muted" style="font-size:11px">تحضيرُه مستقلٌّ في كلّ حلقة، وخطتُه ومصحفُه واحد</small></div>
      <div class="field"><label>وضع الطالب</label>
        <select id="es_mode">
          <option value=""${s.attOnly ? "" : " selected"}>بخطة تسميع</option>
          <option value="att"${s.attOnly ? " selected" : ""}>تحضير فقط — بلا خطة</option>
        </select></div>
      <div class="field"><label>أيام الحضور</label><input id="es_days" value="${esc(s.days)}"></div>
      <div class="field"><label>البرنامج القرآني</label>
        <select id="es_program" onchange="window.stuProgChanged('es_program','es_level')">${
          (() => {
            /* برنامجُ الطالب يبقى مختاراً ولو لم يكن في القائمة، و«—» لمن لا
               برنامجَ له (٤٣١): كان يُختار أوّلُ برنامجٍ فيُسنَد إليه بأيّ حفظ */
            const pl = prgPickList(s.program).map(p => p.name);
            const sv = (s.program && s.program !== "—") ? String(s.program) : "";
            const arr = sv && pl.indexOf(sv) === -1 ? [sv].concat(pl) : pl;
            return (sv ? "" : `<option value="—" selected>—</option>`) +
              arr.map(n => `<option ${n === sv ? "selected" : ""}>${esc(n)}</option>`).join("");
          })()}</select></div>
      ${levelField("es_level", s.program, s.levelId || "", s.level || "", true)}
      <div class="field"><label>الحالة</label><select id="es_status">${statusOpts(s.status)}</select></div>

      <div class="field full" style="margin-top:6px">
        <div class="fld-sep">البيانات الشخصية</div></div>

      <div class="field"><label>رقم الهوية</label>
        <input id="es_idno" dir="ltr" inputmode="numeric" maxlength="10"
          value="${esc(s.idNo || "")}"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>

      <div class="field"><label>الجنسية</label>
        <input id="es_nat" value="${esc(s.nationality || "")}" placeholder="سعودي"></div>

      <div class="field"><label>المدرسة</label>
        <input id="es_school" value="${esc(s.school || "")}" placeholder="اسم المدرسة"></div>

      <div class="field"><label>الصف الدراسي</label>
        <select id="es_grade">${["—"].concat(
          ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس"].map(x => x + " ابتدائي"),
          ["الأول", "الثاني", "الثالث"].map(x => x + " متوسط"),
          ["الأول", "الثاني", "الثالث"].map(x => x + " ثانوي"),
          ["جامعي", "خرّيج"]
        ).map(x => `<option${s.grade === x ? " selected" : ""}>${x}</option>`).join("")}</select></div>

      <div class="field"><label>جوال الطالب</label>
        <input id="es_phone" type="tel" inputmode="numeric" value="${esc(s.phone || "")}"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>

      <div class="field"><label>صلة ولي الأمر</label>
        <select id="es_rel">${["الأب", "الأم", "الأخ", "الجد", "العم", "الوصي", "أخرى"]
          .map(x => `<option${s.parentRel === x ? " selected" : ""}>${x}</option>`).join("")}</select></div>

      <div class="field full"><label>العنوان / الحيّ</label>
        <input id="es_addr" value="${esc(s.address || "")}"></div>

      <div class="field"><label>وضع كبار السن</label>
        <label class="switch" style="margin-top:6px">
          <input type="checkbox"${s.elderly === true ? " checked" : ""}
            onchange="window.elderlySet('${jsAttr(s.id)}',this.checked)">
          <span class="slider"></span></label>
        <small style="font-size:11px;color:var(--text-faint)">
          خطٌّ أكبر وقيودٌ أخفّ في شاشته</small></div>

      <div class="field full"><label>ملاحظات صحية</label>
        <input id="es_health" value="${esc(s.health || "")}"
          placeholder="حساسية · دواء · ما يلزم معلّمه معرفته">
        <small style="font-size:11px;color:var(--text-faint)">
          تظهر لمعلّمه في ملفّ الطالب</small></div>
    </div>`,
    `<button class="btn btn-primary" data-action="save-edit-student" data-id="${id}">${ic("check", 16)} حفظ التعديلات</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
/* =========================================================================
   أجر المعلّم
   -------------------------------------------------------------------------
   المسيّرات تقرأ ثلاثة حقول: salary شهرياً، و wage يومياً، و hourRate
   للساعة — ولم يكن في النظام حقلٌ يكتبها، فيحسب المسيّر أصفاراً مهما عمل
   المعلّم. وكان الاستنتاج من مبلغٍ واحدٍ غامضاً: أهو شهريّ أم يوميّ؟

   هنا يُصرَّح بنوع الأجر، فيُكتب في حقله ويُمحى ما سواه — فلا يجتمع
   راتبان لموظّفٍ واحد ويختلف حسابه باختلاف ما يُقرأ أوّلاً.
   ========================================================================= */
function payFields(type, amount) {
  const n = Number(amount) || 0;
  const out = { payType: String(type || "monthly"),
                salary: 0, wage: 0, hourRate: 0 };

  if (out.payType === "volunteer" || n <= 0) return out;
  if (out.payType === "daily") out.wage = n;
  else if (out.payType === "hourly") out.hourRate = n;
  else out.salary = n;
  return out;
}

/* حقل المبلغ يُخفى للمتطوّع: مبلغٌ لمتطوّعٍ تناقض */
window.teacherPayType = function (pre) {
  const sel = document.getElementById(pre + "_payType");
  const wrap = document.getElementById(pre + "_payWrap");
  if (!sel || !wrap) return;
  wrap.style.display = sel.value === "volunteer" ? "none" : "";
};

function modalTeacher() {
  /* يُصفَّر عند كل فتح: من فتح النموذج من صفحة المعلّمين لا يلزمه ما يلزم
     من فتحه من داخل مجمّع. و facAddTeacher ترفعه بعد النداء. */
  window.__facTeacherNeedsMosque = false;
  openModal("إضافة معلم جديد", "أدخل بيانات المعلم",
    `<div class="form-grid">
      ${photoField("t_photo", "", "صورة المعلم")}
      ${formField("اسم المعلم", "full", "مثال: الشيخ سعد العتيبي", "t_name")}
      ${formField("رقم التواصل", "tel", "05xxxxxxxx", "t_phone")}
      ${facTwoFields("t_cx", "t_mosque", "", "")}
      ${formField("الحلقة المسؤولة", "select", ["—"].concat(cur("circles").map(c => c.name)), "t_circle")}
      <div class="field">
        <label>البريد الإلكتروني <span class="req">*</span></label>
        <div style="display:flex;align-items:center;gap:0">
          <input id="t_user" placeholder="اسم الجيميل" dir="ltr" style="border-top-left-radius:0;border-bottom-left-radius:0"
                 oninput="this.value=this.value.replace(/[^a-zA-Z0-9._-]/g,'').toLowerCase()">
          <span style="padding:0 10px;height:40px;display:flex;align-items:center;background:var(--cream);border:1px solid var(--border,#e6eaea);border-right:none;border-top-left-radius:8px;border-bottom-left-radius:8px;color:var(--text-muted);font-size:13px;white-space:nowrap" dir="ltr">@gmail.com</span>
        </div>
      </div>
      ${formField("الحالة", "select", ["نشط", "متوقف"], "t_status")}

      <!-- بيانات وظيفية: المسيّرات تقرأ salary و wage و hourRate، ولم يكن
           في النظام حقلٌ يكتبها — فيُحسب المسيّر أصفاراً مهما عمل المعلّم. -->
      <div class="field full" style="margin-top:6px">
        <div class="fld-sep">البيانات الوظيفية والأجر</div></div>

      ${facLockedMosqueId()
        ? `<input type="hidden" id="t_staffrole" value="teacher">`
        : `<div class="field"><label>النوع</label>
        <select id="t_staffrole">
          <option value="teacher">معلّم</option>
          <option value="manager">مدير منشأة</option>
        </select></div>`}

      <div class="field"><label>المؤهل</label>
        <select id="t_qual">${["—", "دكتوراه", "ماجستير", "بكالوريوس", "دبلوم", "ثانوية", "إجازة قرآنية"]
          .map(x => `<option>${x}</option>`).join("")}</select></div>

      <div class="field"><label>التخصص</label>
        <input id="t_spec" placeholder="مثال: قراءات · تجويد"></div>

      <div class="field"><label>نوع الأجر</label>
        <select id="t_payType" onchange="window.teacherPayType('t')">
          <option value="monthly">راتب شهري</option>
          <option value="daily">أجر يومي</option>
          <option value="hourly">أجر بالساعة</option>
          <option value="volunteer">متطوّع — بلا أجر</option>
        </select></div>

      <div class="field" id="t_payWrap"><label>المبلغ</label>
        <input id="t_pay" type="number" min="0" step="50" dir="ltr" placeholder="0">
        <small style="font-size:11px;color:var(--text-faint)">
          يُبنى عليه حساب المسيّر والخصم</small></div>

      <div class="field"><label>تاريخ المباشرة</label>
        <input id="t_start" type="date"></div>

      <div class="field"><label>رقم الهوية</label>
        <input id="t_idno" dir="ltr" inputmode="numeric" maxlength="10"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
    </div>`,
    `<button class="btn btn-primary" data-action="save-teacher">${ic("check", 16)} حفظ المعلم</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
function modalEditTeacher(id) {
  const t = DB.teachers.find(x => x.id == id);
  if (!t) { showToast("المعلم غير موجود", "warn"); return; }
  /* البريدُ يُعرض جزؤه قبل @gmail.com إن كان جيميلاً وحدَه (٤٣١): كان يُنزع
     اللاحقُ من أيّ بريد فيبقى «x@outlook.com» في الحقل، ثمّ يُحفظ
     «x@outlook.com@gmail.com» — ولو لم يُلمس الحقل. وغيرُ الجيميل يُعرض
     تحت الحقل كما هو، ويبقى محفوظاً ما لم يُكتب بدلُه. */
  const tUser = String(t.username || "");
  const isGmail = /@gmail\.com$/i.test(tUser);
  const gmailUser = isGmail ? tUser.replace(/@gmail\.com$/i, "") : "";
  const otherMail = !isGmail && tUser && tUser !== "—" ? tUser : "";
  /* الحلقةُ بمعرّفها، ومعها «—»: كانت القائمةُ بلا خيارٍ فارغ، فمعلّمٌ بلا
     حلقة تُختار له أوّلُ حلقةٍ تلقائياً، ويُحفظ مُسنَداً إليها بأيّ تعديلٍ
     آخر — تغييرُ ارتباطٍ لم يقصده أحد (٤٣١). */
  const tOwnC = (DB.circles || []).find(c => c && c.teacherId != null && c.teacherId !== "" &&
                                         String(c.teacherId) === String(t.id));
  const tCid0 = String(t.circleId ||
    (t.circle && t.circle !== "—" ? (idByName("circles", t.circle) || "") : "") ||
    (Array.isArray(t.circleIds) && t.circleIds.length ? t.circleIds[0] : "") ||
    (tOwnC ? tOwnC.id : ""));
  /* الحلقةُ المعروضة حلقتُه فعلاً: كان سجلُّ المعلّم يذكر حلقةً صار معلّمُها غيرَه (نُقلت من صفحة
     الحلقات) فتظهر هنا «الحلقة المسؤولة» وهو لا يراها عند دخوله — «لا حلقات في نطاق حسابك».
     فإن كان للحلقة المذكورة معلّمٌ آخر عُرضت حلقتُه هو (أو «—») ونُبِّه إلى ذلك */
  const tC0 = tCid0 ? (DB.circles || []).find(c => c && String(c.id) === tCid0) : null;
  const tStale = !!(tC0 && tC0.teacherId != null && tC0.teacherId !== "" && String(tC0.teacherId) !== String(t.id) &&
    (DB.teachers || []).some(x => x && String(x.id) === String(tC0.teacherId)));
  const tCid = tStale ? (tOwnC ? String(tOwnC.id) : "") : tCid0;
  const tStaleNote = tStale ? `<div class="field full">${noteCard("سجلُّ المعلّم يذكر حلقة «" + esc(tC0.name || "—") +
    "»، ومعلّمُها الآن «" + esc(((DB.teachers || []).find(x => String(x.id) === String(tC0.teacherId)) || {}).name || "—") +
    "» — فلا يراها هذا المعلّمُ عند دخوله. لإسنادها إليه غيّر معلّمَ الحلقة من صفحة الحلقات.")}</div>` : "";
  const tCircleOpts = `<option value="" ${tCid ? "" : "selected"}>—</option>` +
    cur("circles").map(c => `<option value="${esc(String(c.id))}" ${String(c.id) === tCid ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  openModal("تعديل بيانات المعلم", "عدّل بيانات المعلم ثم احفظ",
    `<div class="form-grid">
      ${photoField("et_photo", t.photo || "", "صورة المعلم")}
      <div class="field full"><label>اسم المعلم</label><input id="et_name" value="${esc(t.name)}"></div>
      <div class="field"><label>رقم التواصل</label><input id="et_phone" type="tel" inputmode="numeric" value="${esc(t.phone || "")}" oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
      ${facTwoFields("et_cx", "et_mosque", t.complexId || "", t.mosqueId || "")}
      <div class="field"><label>الحلقة المسؤولة</label><select id="et_circle" data-orig="${esc(tCid)}"
        onchange="window.etCircleChk(this,'${jsAttr(t.id)}')">${tCircleOpts}</select></div>
      <div class="field full" id="et_takeWrap" style="display:none">
        <label style="display:flex;gap:8px;align-items:center;cursor:pointer">
          <input type="checkbox" id="et_take"> <span id="et_takeTxt"></span></label></div>
      ${tStaleNote}
      <div class="field"><label>البريد الإلكتروني</label>
        <div style="display:flex;align-items:center;gap:0">
          <input id="et_user" dir="ltr" value="${esc(gmailUser)}" placeholder="اسم الجيميل" style="border-top-left-radius:0;border-bottom-left-radius:0" oninput="this.value=this.value.replace(/[^a-zA-Z0-9._-]/g,'').toLowerCase()">
          <span style="padding:0 10px;height:40px;display:flex;align-items:center;background:var(--cream);border:1px solid var(--border,#e6eaea);border-right:none;border-top-left-radius:8px;border-bottom-left-radius:8px;color:var(--text-muted);font-size:13px;white-space:nowrap" dir="ltr">@gmail.com</span>
        </div>
        ${otherMail ? `<small class="muted" style="display:block;margin-top:4px">المحفوظ حالياً: <span dir="ltr">${esc(otherMail)}</span> — يبقى ما لم تكتب بدلَه</small>` : ""}
      </div>
      <div class="field"><label>الحالة</label><select id="et_status">${statusOpts(t.status)}</select></div>

      <div class="field full" style="margin-top:6px">
        <div class="fld-sep">البيانات الوظيفية والأجر</div></div>

      <div class="field"><label>النوع</label>
        <select id="et_staffrole">
          <option value="teacher"${!isStaffManager(t) ? " selected" : ""}>معلّم</option>
          <option value="manager"${isStaffManager(t) ? " selected" : ""}>مدير منشأة</option>
        </select></div>

      <div class="field"><label>المؤهل</label>
        <select id="et_qual">${["—", "دكتوراه", "ماجستير", "بكالوريوس", "دبلوم", "ثانوية", "إجازة قرآنية"]
          .map(x => `<option${t.qual === x ? " selected" : ""}>${x}</option>`).join("")}</select></div>

      <div class="field"><label>التخصص</label>
        <input id="et_spec" value="${esc(t.spec || "")}" placeholder="مثال: قراءات · تجويد"></div>

      <div class="field"><label>نوع الأجر</label>
        <select id="et_payType" onchange="window.teacherPayType('et')">
          ${[["monthly", "راتب شهري"], ["daily", "أجر يومي"],
             ["hourly", "أجر بالساعة"], ["volunteer", "متطوّع — بلا أجر"]]
            .map(x => `<option value="${x[0]}"${
              (t.payType || "monthly") === x[0] ? " selected" : ""}>${x[1]}</option>`).join("")}
        </select></div>

      <div class="field" id="et_payWrap"${t.payType === "volunteer" ? ' style="display:none"' : ""}>
        <label>المبلغ</label>
        <input id="et_pay" type="number" min="0" step="50" dir="ltr"
          value="${esc(t.salary || t.wage || t.hourRate || "")}">
        <small style="font-size:11px;color:var(--text-faint)">
          يُبنى عليه حساب المسيّر والخصم</small></div>

      <div class="field"><label>تاريخ المباشرة</label>
        <input id="et_start" type="date" value="${esc(t.startDate || "")}"></div>

      <div class="field"><label>رقم الهوية</label>
        <input id="et_idno" dir="ltr" inputmode="numeric" maxlength="10"
          value="${esc(t.idNo || "")}"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"></div>
    </div>`,
    `<button class="btn btn-primary" data-action="save-edit-teacher" data-id="${id}">${ic("check", 16)} حفظ التعديلات</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
/* =========================================================================
   نموذج البرنامج — واحدٌ لا اثنان
   -------------------------------------------------------------------------
   كان في النظام نموذجان متوازيان للبرنامج نفسه: هذا في صفحة البرامج،
   و prgForm في الإعدادات. والقديم لا يحفظ وحدة القياس ولا التكرار، ويحفظ
   الاتجاه نصّاً «تصاعدي» بينما يقرأ المحرّك forward/backward.

   فمن أنشأ برنامجه من الشاشة الأظهر خرج برنامجه ناقصاً، ولم يعمل له
   التكرار، ولم يمشِ التنازلي.

   النموذجان يصيران واحداً: هذا يُحيل إلى ذاك، فلا تفترق نسختان من شيءٍ
   واحد ولا يُنسى تعديلٌ في إحداهما.
   ========================================================================= */
function modalProgram() {
  if (typeof window.prgForm === "function") { window.prgForm(); return; }
  showToast("تعذّر فتح نموذج البرنامج", "warn");
}

function modalEditProgram(id) {
  /* التعديل يمرّ بالنموذج الموحَّد كذلك: نموذجان للتعديل يعني حقولاً
     تُحفظ من أحدهما وتُمحى من الآخر. */
  if (typeof window.prgForm === "function") { window.prgForm(id); return; }
  showToast("تعذّر فتح نموذج البرنامج", "warn");
}
function modalLevel() {
  openModal("إضافة مستوى", "حدّد نطاق المستوى",
    `<div class="form-grid">
      ${formField("اسم المستوى", "full", "مثال: المستوى الرابع")}
      ${formField("سورة البداية", "text", "مثال: الفجر")}
      ${formField("سورة النهاية", "text", "مثال: النبأ")}
    </div>`,
    `<button class="btn btn-primary" data-action="save-level">${ic("check", 16)} حفظ المستوى</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
/* =========================================================================
   الارتباط التراتبي بين الواجبات
   -------------------------------------------------------------------------
   كان في نوع الواجب حقلٌ واحد: blocks — «يمنع الواجب التالي» أو لا. وهو
   يمنع التاليَ كائناً ما كان، فلا يُعرف أيُّ واجبٍ يسبق أيّاً، ولا يُقال
   «لا يُفتح التسميع حتى تُسمَّع التلاوة» بعينها.

   يُضاف حقلان يبنيان سلسلةً حقيقية:
     • order   — ترتيبٌ تصاعديٌّ بالألزم. الأصغرُ يُطلب أوّلاً.
     • needsId — معرّفُ الواجب الذي يشترطه هذا الواجب. فارغٌ = لا شرط.

   والفتحُ يُحسب في dutyUnlocked: يُغلق الواجبُ إن كان شرطُه غيرَ منجزٍ
   اليوم، أو إن سبقه في الترتيب واجبٌ مانعٌ (blocks) لم يُنجز بعد.
   المنطقُ في المحرّك لا في الواجهة: الواجهةُ تقرؤه ولا تقرّره.
   ========================================================================= */
function dutyTypesOrdered() {
  return dbArr("dutyTypes")
    .filter(x => x && x.active !== false)
    .slice()
    .sort((a, b) => (Number(a.order) || Number(a._o) || 0) - (Number(b.order) || Number(b._o) || 0));
}

function dutyTypeByName(name) {
  return dbArr("dutyTypes")
    .find(x => x && String(x.name) === String(name)) || null;
}

/* أُنجز واجبٌ من هذا النوع للطالب في اليوم؟ يُقرأ من الواجبات المسجّلة. */
function dutyDoneToday(studentId, typeName, dateISO) {
  const d = dateISO || todayISO();
  return dbArr("assignments").some(a =>
    a && String(a.studentId) === String(studentId) &&
    String(a.date) === String(d) &&
    String(a.kind || a.type || "") === String(typeName) &&
    (a.done === true || a.status === "منجز" || Number(a.score) > 0));
}

/* هل هذا الواجب مفتوح اليوم؟ يعيد السبب حين يكون مغلقاً. */
function dutyUnlocked(studentId, typeName, dateISO) {
  const t = dutyTypeByName(typeName);
  if (!t) return { open: true };

  /* شرطٌ صريح: واجبٌ بعينه يسبقه */
  if (t.needsId) {
    const need = (DB.dutyTypes || []).find(x => String(x.id) === String(t.needsId));
    if (need && !dutyDoneToday(studentId, need.name, dateISO)) {
      return { open: false, why: "يسبقه: " + (need.name || "واجب آخر") };
    }
  }

  /* ترتيبٌ تصاعديّ: كلُّ مانعٍ أدنى ترتيباً يجب أن يُنجَز أوّلاً */
  const mine = Number(t.order) || Number(t._o) || 0;
  const blocker = dutyTypesOrdered().find(x => {
    if (String(x.id) === String(t.id)) return false;
    if (x.blocks !== true) return false;
    const o = Number(x.order) || Number(x._o) || 0;
    if (o >= mine) return false;
    return !dutyDoneToday(studentId, x.name, dateISO);
  });
  if (blocker) return { open: false, why: "يسبقه: " + (blocker.name || "واجب مانع") };

  return { open: true };
}
window.dutyUnlocked = dutyUnlocked;

/* كانت تحمل اسم modalDuty نفسَه، فتطغى — لأنها الأخيرة — على نافذة «واجب
   الطالب» (modalDuty(studentId)): زرُّ واجب الطالب وواجبُ الغد والزرُّ العائم
   كانت تفتح نافذةَ «إضافة نوع واجب» بدلها، فلا يصل المعلّم إلى مسار الخطة. */
function modalDutyType() {
  openModal("إضافة نوع واجب جديد", "عرّف نوع واجب وسلوكه في الخطة",
    `<div class="form-grid">
      ${formField("اسم الواجب", "full", "مثال: سرد", "d_name")}
      ${formField("اللون", "select", ["تركوازي", "ذهبي", "أحمر", "أزرق", "بنفسجي"], "d_color")}
      ${formField("الحالة", "select", ["مفعّل", "غير مفعّل"], "d_active")}
      ${formField("إلزامي أم اختياري", "select", ["إلزامي", "اختياري"], "d_req")}
      ${formField("يمنع الواجب التالي؟", "select", ["نعم", "لا"], "d_blocks")}
      <!-- الترتيبُ والاشتراط: بهما تُبنى السلسلة، وبدونهما المنعُ أعمى -->
      <div class="field"><label>الترتيب (الأصغر يُطلب أولاً)</label>
        <input id="d_order" type="number" min="1"
          value="${(Array.isArray(DB.dutyTypes) ? DB.dutyTypes.length : 0) + 1}"></div>
      <div class="field"><label>لا يُفتح إلا بعد</label>
        <select id="d_needs">
          <option value="">— بلا شرط —</option>
          ${dbArr("dutyTypes")
            .filter(x => x && x.active !== false)
            .map(x => `<option value="${esc(String(x.id))}">${esc(x.name || "—")}</option>`).join("")}
        </select></div>
    </div>`,
    `<button class="btn btn-primary" data-action="save-duty">${ic("check", 16)} حفظ نوع الواجب</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
function modalDailyDuties(id) {
  const pl = getPlan(id) || (DB.plans[0] ? getPlan(DB.plans[0].id) : null);
  if (!pl) { showToast("لا توجد خطة لعرض واجباتها", "warn"); return; }
  openModal(`واجبات ${pl.student}`, `مولّدة آلياً من خطة ${pl.program}`,
    dailyDutiesContent(pl),
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
}
function modalEditPath(id) {
  const pl = getPlan(id);
  if (!pl) { showToast("الخطة غير موجودة", "warn"); return; }
  openModal(`تعديل مسار خطة ${pl.student}`, "أي تعديل يُسجّل في سجل تغييرات الخطة",
    `<div class="form-grid">
      <div class="field"><label>الموضع الحالي</label><input id="ep_current" value="${esc(pl.current)}"></div>
      <div class="field"><label>المقدار اليومي</label><input id="ep_amount" value="${esc(pl.amount)}"></div>
      <div class="field"><label>وحدة المقدار</label><select id="ep_unit">${["أسطر", "أوجه", "صفحات", "أثمان", "أجزاء"].map(u => `<option ${u === pl.unit ? "selected" : ""}>${u}</option>`).join("")}</select></div>
      <div class="field"><label>نهاية المسار</label><input id="ep_end" value="${esc(pl.end)}"></div>
      <div class="field full"><label>سبب التعديل <span class="req">*</span></label><input id="ep_reason" placeholder="مثال: تخفيف الحمل"></div>
    </div>`,
    `<button class="btn btn-primary" data-action="edit-path-save" data-id="${id}">${ic("check", 16)} حفظ التعديل</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
function modalFreeze(id) {
  const pl = getPlan(id);
  if (!pl) { showToast("الخطة غير موجودة", "warn"); return; }
  const frozen = pl.ext.health === "frozen";
  openModal(frozen ? `إعادة تفعيل خطة ${pl.student}` : `تجميد خطة ${pl.student}`,
    frozen ? "ستُستأنف الواجبات اليومية فور إعادة التفعيل" : "يُوقف التجميد توليد الواجبات",
    `<div class="field"><label>السبب <span class="req">*</span></label>
       <textarea id="fz_reason" rows="3" placeholder="اكتب السبب..."></textarea></div>`,
    `<button class="btn ${frozen ? "btn-primary" : "btn-gold"}" data-action="freeze-confirm" data-id="${id}">${ic(frozen ? "play" : "freeze", 16)} ${frozen ? "إعادة التفعيل" : "تأكيد التجميد"}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
function modalAddComp(id) {
  const pl = getPlan(id);
  if (!pl) { showToast("الخطة غير موجودة", "warn"); return; }
  openModal(`إضافة تعويض — ${pl.student}`, "يُضاف الواجب كتعويض ضمن واجبات الطالب",
    `<div class="form-grid">
      <div class="field"><label>سبب التعويض</label><select id="ac_reason">${["غياب", "لم يسمّع", "تسميع ناقص", "تقييم منخفض"].map(o => `<option>${o}</option>`).join("")}</select></div>
      <div class="field"><label>نوع الواجب</label><select id="ac_duty">${["حفظ جديد", "مراجعة", "تثبيت", "تلاوة"].map(o => `<option>${o}</option>`).join("")}</select></div>
      <div class="field"><label>من (سورة/آية)</label><input id="ac_from" placeholder="مثال: الشمس 1"></div>
      <div class="field"><label>إلى (سورة/آية)</label><input id="ac_to" placeholder="مثال: الشمس 10"></div>
      <div class="field full"><label>تاريخ الاستحقاق</label><input id="ac_date" type="text" placeholder="مثال: اليوم" dir="rtl"></div>
    </div>
    <div style="margin-top:4px">${toggleRow("يمنع تقدم الخطة حتى الإغلاق", "", true, "ac_blocks")}</div>`,
    `<button class="btn btn-primary" data-action="comp-save" data-id="${id}">${ic("plus", 16)} إضافة التعويض</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
function modalPromote(id) {
  const pl = getPlan(id);
  if (!pl) { showToast("الخطة غير موجودة", "warn"); return; }
  const nx = nextLevelOf(pl);
  openModal(`اعتماد ترقية ${pl.student}`, `الترقية من ${pl.level || "—"} إلى ${nx ? nx.name : "المستوى التالي"}`,
    noteCard(nx ? "سيُنقل الطالب وخطته إلى «" + esc(nx.name) + "» ويُسجّل ذلك في سجل التغييرات."
                : "لا مستوى تالٍ في برنامج الطالب — أضِفه من الإعدادات أولاً."),
    `<button class="btn btn-gold" data-action="promote-confirm" data-id="${id}">${ic("trophy", 16)} اعتماد الترقية</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
function modalReport(name) {
  const rows = cur("students").slice(0, 10).map(s => `<tr>
    <td class="td-strong">${esc(s.name)}</td><td>${esc(s.circle)}</td><td style="font-size:12.5px">${esc(s.program)}</td>
    <td>${progressRow(stuPctOf(s))}</td>
    <td class="center">${s.delays > 0 ? badge(s.delays, "b-red") : badge("0", "b-gray")}</td><td>${statusBadge(s.status)}</td>
  </tr>`).join("");
  openModal(name, "عرض التقرير",
    `<div class="table-scroll"><table class="data" style="min-width:560px">
      <thead><tr><th>الطالب</th><th>الحلقة</th><th>البرنامج</th><th>تقدم الخطة</th><th>المتأخرات</th><th>الحالة</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="6" class="muted" style="text-align:center;padding:22px">لا توجد بيانات لعرضها.</td></tr>`}</tbody></table></div>`,
    `<button class="btn btn-primary" data-action="export-report" data-name="${esc(name)}">${ic("download", 16)} تصدير</button>
     <button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
}

/* ---- تصدير التقارير كملف CSV ---- */
function exportReportCSV(name) {
  if (!cur("students").length) { showToast("لا توجد بيانات للتصدير", "warn"); return; }

  const headers = ["المجمع", "الطالب", "العمر", "المسجد", "الحلقة", "المعلم", "نوع الدوام", "البرنامج", "المستوى", "تقدم الخطة", "المتأخرات", "الحالة"];
  const rows = cur("students").map(s => [
    complexName(s.complexId), s.name, s.age, s.mosque, s.circle, s.teacher,
    s.attType, s.program, s.level, (s.progress || 0) + "%", s.delays || 0, s.status
  ]);

  csvDownload([headers, ...rows], (name || "تقرير") + ".csv");

  showToast("تم تصدير التقرير بنجاح");
}

/* ---- side panels ---- */
function panelComplex(id) {
  const cx = DB.complexes.find(x => x.id == id);
  /* كان return صامتاً: لو لم يُطابق المعرّف لا يفتح شيء ولا يظهر سبب. */
  if (!cx) { showToast("تعذّر العثور على المجمع (" + id + ")", "warn"); return; }
  /* (D12) الأعدادُ من الدوالّ نفسِها التي تعدّ بها بطاقةُ المجمّع وصفحتُه (cur وfacility*) */
  const mosques = (cur("mosques") || []).filter(m => m && m.complexId == cx.id);
  const _mids = new Set(mosques.map(m => String(m.id)));
  const _cxCircles = (cur("circles") || []).filter(c => c && (c.complexId == cx.id || _mids.has(String(c.mosqueId || ""))));
  openPanel(`<div class="panel-back" data-action="close-panel"></div>
    <aside class="side-panel" data-stop>
      <div class="panel-head"><div><h3>${esc(cx.name)}</h3><div class="ph-sub">${esc(cx.region || "—")}</div></div>
        <button class="modal-close" data-action="close-panel">${ic("x", 18)}</button></div>
      <div class="panel-body">
        <div class="panel-block"><div class="grid g-3" style="gap:9px">
          <div class="stat-pill"><b>${mosques.length}</b><span>مساجد</span></div>
          <div class="stat-pill"><b>${_cxCircles.length}</b><span>حلقات</span></div>
          <div class="stat-pill"><b>${facilityStudents("complex", cx.id).length}</b><span>طلاب</span></div>
        </div></div>
        <div class="panel-block"><h4>${ic("user", 15)} البيانات الأساسية</h4>
          <div class="kv"><span>المشرف العام</span><strong>${esc(cx.manager || "—")}</strong></div>
          <div class="kv"><span>رقم التواصل</span><strong dir="ltr">${esc(cx.phone || "—")}</strong></div>
          <div class="kv"><span>الحالة</span><strong>${statusBadge(cx.status)}</strong></div>
          <div class="kv"><span>المعلمون</span><strong>${facilityTeachers("complex", cx.id).length}</strong></div>
          <div class="kv"><span>البرامج القرآنية</span><strong>${DB.programs.filter(p => p.complexId == cx.id).length}</strong></div>
        </div>
        <div class="panel-block"><h4>${ic("graph", 15)} المؤشرات</h4>
          <div style="margin-bottom:12px"><span class="muted" style="font-size:12px">نسبة الحضور</span>${progressRow(cx.attendance || 0, "green")}</div>
          <div><span class="muted" style="font-size:12px">إنجاز الخطط</span>${progressRow(cx.plan || 0, "gold")}</div>
        </div>
        <div class="panel-block"><h4>${ic("mosque", 15)} مساجد المجمع</h4>
          ${mosques.map(m => `<div class="kv"><span>${esc(m.name)}</span><strong>${esc(m.region || "—")}</strong></div>`).join("") || '<div class="muted" style="font-size:13px">لا توجد مساجد في هذا المجمع بعد.</div>'}
        </div>
       <div class="panel-block"><div class="panel-actions">
          <button class="btn btn-ghost btn-sm" data-action="edit-complex" data-id="${cx.id}">${ic("edit", 15)} تعديل البيانات</button>
          ${cx.id == STATE.complexId
            ? `<button class="btn btn-soft btn-sm" disabled>${ic("check", 15)} مفتوح حالياً</button>`
            : `<button class="btn btn-primary btn-sm" data-action="switch-complex" data-id="${cx.id}">${ic("swap", 15)} التبديل إلى هذا المجمع</button>`}
        </div></div>
      </div>
    </aside>`);
  requestAnimationFrame(() => runAnimations($("#panelRoot")));
}
function panelMosque(id) {
  const m = DB.mosques.find(x => x.id == id);
  if (!m) { showToast("تعذّر العثور على المسجد (" + id + ")", "warn"); return; }
  openPanel(`<div class="panel-back" data-action="close-panel"></div>
    <aside class="side-panel" data-stop>
      <div class="panel-head"><div><h3>${esc(m.name)}</h3><div class="ph-sub">${esc(m.region)}</div></div>
        <button class="modal-close" data-action="close-panel">${ic("x", 18)}</button></div>
      <div class="panel-body">
        <div class="panel-block"><h4>${ic("user", 15)} البيانات الأساسية</h4>
          <div class="kv"><span>المجمع</span><strong>${esc(complexName(m.complexId))}</strong></div>
          <div class="kv"><span>المدير</span><strong>${esc(m.manager || "—")}</strong></div>
          <div class="kv"><span>رقم التواصل</span><strong dir="ltr">${esc(m.phone || "—")}</strong></div>
        </div>
        <div class="panel-block"><h4>${ic("book", 15)} حلقات المسجد</h4>
          ${(cur("circles") || []).filter(c => c && (c.mosqueId ? String(c.mosqueId) === String(m.id) : c.mosque === m.name)).map(c => `<div class="kv"><span>${esc(c.name)}</span><strong>${toArabicDigits(circleCount(c))} طالب</strong></div>`).join("") || '<div class="muted">لا توجد حلقات.</div>'}
        </div>
        <div class="panel-block"><div class="panel-actions">
          <button class="btn btn-ghost btn-sm" data-action="edit-mosque" data-id="${m.id}">${ic("edit", 15)} تعديل البيانات</button>
          <button class="btn btn-primary btn-sm" data-action="toggle-mosque" data-id="${m.id}">${ic(m.status === "نشط" ? "pause" : "play", 15)} ${m.status === "نشط" ? "إيقاف" : "تشغيل"}</button>
        </div></div>
      </div>
    </aside>`);
  requestAnimationFrame(() => runAnimations($("#panelRoot")));
}
function panelCircle(id) {
  const c = DB.circles.find(x => x.id == id);
  if (!c) return;
  /* بالمعرّف أوّلاً — والاسمُ لسجلٍّ قديمٍ بلا معرّف (٤٣٠). و(٧٢٧) عبر cur: المؤرشَفُ لا يُعدّ
     من طلاب الحلقة، كما في جدول الطلاب */
  const studs = cur("students").filter(s => s.circleId
    ? String(s.circleId) === String(c.id)
    : s.circle === c.name);
  openPanel(`<div class="panel-back" data-action="close-panel"></div>
    <aside class="side-panel" data-stop>
      <div class="panel-head"><div><h3>${esc(c.name)}</h3><div class="ph-sub">${esc(c.mosque)} — ${esc(c.teacher)}</div></div>
        <button class="modal-close" data-action="close-panel">${ic("x", 18)}</button></div>
      <div class="panel-body">
        <div class="panel-block"><div style="display:flex;gap:7px;flex-wrap:wrap">${statusBadge(c.status)} ${badge(c.type, "b-teal")}</div></div>
        <div class="panel-block"><h4>${ic("clock", 15)} حالة الجلسة</h4>
          <div class="kv"><span>المجمع</span><strong>${esc(complexName(c.complexId))}</strong></div>
          <div class="kv"><span>الوقت</span><strong>${esc(c.start)} — ${esc(c.end)}</strong></div>
          <div class="kv"><span>الأيام</span><strong>${esc(c.days)}</strong></div>
        </div>
        <div class="panel-block"><h4>${ic("users", 15)} طلاب الحلقة (${studs.length})</h4>
          ${studs.map(s => `<div class="kv"><span>${esc(s.name)}</span><strong>${s.delays > 0 ? badge(s.delays + " متأخر", "b-red") : badge("منتظم", "b-green")}</strong></div>`).join("") || '<div class="muted">لا يوجد طلاب.</div>'}
        </div>
      </div>
    </aside>`);
}
/* =========================================================================
   بطاقة الطالب — صفحةٌ كاملةٌ قابلةٌ للتحرير
   -------------------------------------------------------------------------
   كانت لوحةً للعرض فقط: من أراد تصحيحَ رقمٍ أغلقها وفتح نموذجَ التعديل.
   صارت الصفحةَ نفسَها: ترويسةٌ بالاسم وشاراتِه، وتبويبان — بياناتُ الطالب
   ومستواه وخطّتُه — والحقولُ تُحرَّر في مكانها وتُحفظ بزرٍّ واحدٍ أسفلها.

   الحقولُ كلُّها موجودةٌ في سجلّ الطالب أصلاً: idNo و nationality و birth
   و phone و parent و email... فلا حقلَ جديدٌ يُخترع ولا بيانٌ يُفقد.
   ========================================================================= */
function stuTab() { return STATE.stuTab === "plan" ? "plan" : "info"; }

/* =========================================================================
   مسوّدةُ بطاقة الطالب — التنقّل بين التبويبين لا يُضيّع ما كُتب
   -------------------------------------------------------------------------
   كان stuTabSet يعيد رسمَ البطاقة من سجلّ الطالب، فكلُّ ما حُرِّر في التبويب
   المعروض ولم يُحفَظ يُمحى بمجرّد الانتقال إلى الآخر ثم العودة. و stuSave
   تقرأ ما هو معروضٌ وحدَه، فحقولُ التبويب الغائب لا تُحفظ أصلاً.

   تُلتقط الحقولُ المعروضة في مسوّدةٍ مربوطةٍ بمعرّف الطالب قبل كلّ انتقال،
   وتُدمج عند الرسم وعند الحفظ. ومعرّفُ الطالب شرطٌ في المسوّدة، فلا تُعرض
   بيانات طالبٍ في بطاقة غيره.
   ========================================================================= */
const STU_DRAFT = { id: "", stu: {}, plan: {} };

function stuDraftFor(id) {
  if (String(STU_DRAFT.id) !== String(id)) return { stu: {}, plan: {} };
  return { stu: STU_DRAFT.stu || {}, plan: STU_DRAFT.plan || {} };
}

function stuDraftReset(id) {
  STU_DRAFT.id = String(id || "");
  STU_DRAFT.stu = {}; STU_DRAFT.plan = {};
  /* صورةٌ اختِيرت لطالبٍ ثمّ فُتح غيرُه لا تنتقل إليه */
  try { photoReset("sp_photo"); } catch (e) { softFail("stuDraftReset", e); }
}

/* يُلتقط ما هو معروضٌ الآن — الحقلُ الغائب لا يُكتب فلا يُمحى بفراغ */
function stuCollect() {
  const out = { stu: {}, plan: {} };
  const g = sel => { const el = document.querySelector(sel); return el ? el.value : null; };
  const put = (sel, key) => { const v = g(sel); if (v != null) out.stu[key] = v; };

  put("#sp_name", "name");       put("#sp_idno", "idNo");
  put("#sp_nameEn", "nameEn");   put("#sp_class", "classification");
  put("#sp_fileName_v", "fileName"); put("#sp_fileData_v", "fileData");
  put("#sp_nat", "nationality"); put("#sp_gender", "gender");
  put("#sp_birth", "birth");     put("#sp_rel", "parentRel");
  put("#sp_email", "email");     put("#sp_school", "school");
  put("#sp_grade", "grade");     put("#sp_addr", "address");
  put("#sp_notes", "notes");     put("#sp_attType", "attType");
  put("#sp_status", "status");   put("#sp_health", "health");

  /* الحلقةُ والمنشأةُ ووضعُ التسجيل — كانت في نموذج التعديل القديم وحدَه.
     تُجمع هنا كسائر الحقول لتعيش في المسوّدة وتُحفظ مع البطاقة. */
  if (document.querySelector("#sp_cx") || document.querySelector("#sp_mosque")) {
    const f = facTwoValue("sp_cx", "sp_mosque");
    out.stu.mosque = f.mosque; out.stu.mosqueId = f.mosqueId; out.stu.complexId = f.complexId;
  }
  put("#sp_circle", "circle");
  put("#sp_attType2", "attType");        /* بطاقةُ الحلقة تكتب نوعَ الدوام كذلك */
  if (g("#sp_mode") != null) out.stu.attOnly = g("#sp_mode") === "att";
  /* (٦٥٥) درجةُ الالتزام للطالب نفسِه — فارغةٌ = ما في خيارات برنامجه */
  /* ولا يُكتب الحقلُ ما لم يُختر شيءٌ ولم يكن له قيمة — فحفظُ البطاقة لا يمسّ سجلّاً لم يتغيّر فيه */
  if (g("#sp_commit") != null) {
    const _cm = g("#sp_commit") || "";
    const _was = (DB.students || []).find(x => String(x.id) === String((typeof STU_DRAFT !== "undefined" && STU_DRAFT.id) || ""));
    if (_cm || (_was && _was.commit)) out.stu.commit = _cm;
  }
  const _cir = document.querySelector("#sp_circles");
  if (_cir) out.stu.circleIds = [].slice.call(_cir.selectedOptions).map(o => String(o.value));
  /* الصورةُ تُكتب إن اختِيرت أو أُزيلت وحدَها: photoVal بقيمةٍ حاليةٍ
     فارغةٍ كانت تمحو صورةَ من لم يمسّ الحقل. */
  if (typeof PHOTO_BUF !== "undefined" && PHOTO_BUF["sp_photo"] !== undefined) {
    out.stu.photo = PHOTO_BUF["sp_photo"];
  }

  /* الهاتفُ يُجمع بمفتاحه: الرقمُ بلا مفتاحٍ لا يُتّصل به من خارج البلد */
  [["sp_phone", "phoneCC", "phone"], ["sp_parent", "parentCC", "parent"]].forEach(function (t) {
    const r = phoneRead(t[0]);
    if (!r) return;
    out.stu[t[1]] = r.cc;
    out.stu[t[2]] = r.full;
  });

  if (g("#spHifzQty") != null) {
    const dayBox = document.querySelector(".sp-days");
    out.plan = {
      hifzOn:   g("#spHifzOn") === "1",
      hifzType: g("#spHifzType"), hifzQty: g("#spHifzQty"), hifzDir: g("#spHifzDir"),
      hifzSura: g("#spHifzSura"), hifzAyah: Number(g("#spHifzAyah")) || 1,
      revOn:    g("#spRevOn") === "1",
      revType:  g("#spRevType"), revQty: g("#spRevQty"), revDir: g("#spRevDir"),
      revSura:  g("#spRevSura"), revAyah: Number(g("#spRevAyah")) || 1,
      tatOn:    g("#spTatOn") === "1",
      tatCount: Number(g("#spTatCount")) || 0,
      /* تلاوةُ الدرس الجديد — تُقرأ إن كان مفتاحُها في النافذة */
      ...(g("#spTilOn") != null ? { tilOn: g("#spTilOn") === "1" } : {}),
      /* تقييمُ الأداء يُحفظ مع الخطة: هو حكمٌ عليها لا على الطالب وحده */
      scoreHifz: Math.min(10, Number(g("#spScoreHifz")) || 0),
      scoreRev:  Math.min(10, Number(g("#spScoreRev"))  || 0)
    };
    if (dayBox) out.plan.days = [].slice.call(dayBox.querySelectorAll(".sp-day.on")).map(b => b.textContent.trim());
  }
  /* واجبُ السرد — يُقرأ إن كان قسمُه معروضاً */
  if (g("#spSardFromSura") != null) {
    /* (٦٤٥) قائمةُ السور لم تُملأ بعد ورقمُ البداية القادمة معلّق: يُؤخذ اسمُه من رقمه، لا الاسمُ المؤقّت */
    const _fe = document.querySelector("#spSardFromSura");
    const _sx = _fe && _fe.dataset && _fe.dataset.sidx ? Number(_fe.dataset.sidx) : 0;
    const _nm = _sx ? surahName(_sx) : "";
    out.plan.sardFromSura = _sx ? (_nm || g("#spSardFromSura")) : g("#spSardFromSura");
    SP_SARD_PENDING = !!(_sx && !_nm);
    out.plan.sardFromAyah = Number(g("#spSardFromAyah")) || 1;
    out.plan.sardToSura   = g("#spSardToSura");
    out.plan.sardToAyah   = Number(g("#spSardToAyah")) || 1;
    out.plan.sardDir      = g("#spSardDir") || "من الناس";
  }
  return out;
}

/* (٦٤٥) «من» في السرد لم تُعرف سورتُها بعد (الفهرسُ لم يصل): لا يُعدّ حفظُها إرجاعاً */
let SP_SARD_PENDING = false;

/* يُنادى قبل كلّ إعادة رسمٍ للبطاقة نفسِها */
function stuDraftKeep(id) {
  if (!document.querySelector(".sp-page")) return;
  if (String(STU_DRAFT.id) !== String(id)) stuDraftReset(id);
  const c = stuCollect();
  STU_DRAFT.stu = Object.assign({}, STU_DRAFT.stu, c.stu);
  if (Object.keys(c.plan).length) STU_DRAFT.plan = Object.assign({}, STU_DRAFT.plan, c.plan);
}

/* =====================================================================
   التنقّلُ بين التبويبين بلا إعادة رسم
   ---------------------------------------------------------------------
   كان كلُّ نقرةٍ تُعيد بناء البطاقة كلِّها: الترويسةُ والرابطُ والتبويبان
   وقسماهما معاً — ومنه اللاجُّ المحسوس. والقسمان يُرسمان الآن مرّةً
   واحدةً عند الفتح، والنقرةُ تُظهر أحدَهما وتُخفي الآخر، فلا حسابَ
   ولا إعادةَ بناءٍ ولا فقدانَ لما كُتب في الحقول.
   ===================================================================== */
window.stuTabSet = function (k, id) {
  const prev = STATE.stuTab;
  const want = k === "plan" ? "plan" : "info";
  try {
    const info = document.getElementById("spSecInfo");
    const plan = document.getElementById("spSecPlan");
    /* إن لم يكن القسمان مرسومين (بطاقةٌ قديمةٌ في الصفحة) فالرسمُ سبيلُنا */
    if (!info || !plan) { stuDraftKeep(id); STATE.stuTab = want; panelStudent(id); return; }

    STATE.stuTab = want;
    info.classList.toggle("off", want !== "info");
    plan.classList.toggle("off", want !== "plan");

    const tabs = document.querySelectorAll(".sp-tabs .sp-tab");
    if (tabs.length === 2) {
      tabs[0].classList.toggle("on", want === "info");
      tabs[1].classList.toggle("on", want === "plan");
    }
    /* الجسمُ يعود إلى أعلاه كما لو فُتح التبويبُ من جديد */
    const body = document.querySelector("#panelRoot .sp-body");
    if (body) { try { body.scrollTop = 0; } catch (e2) { softFail("stuTabSet", e2); } }
  } catch (e) {
    STATE.stuTab = prev;
    try { showToast("تعذّر فتح التبويب: " + ((e && e.message) || e), "warn"); } catch (e2) { softFail("stuTabSet", e2); }
    try { console.error("stuTabSet:", e); } catch (e2) { softFail("stuTabSet", e2); }
    try { panelStudent(id, true); } catch (e2) { softFail("stuTabSet", e2); }
  }
};

function spField(label, id, value, type, req) {
  return `<div class="sp-field">
    <label for="${id}">${esc(label)}${req ? ' <span class="sp-req">*</span>' : ""}</label>
    <input id="${id}" type="${type || "text"}" value="${esc(String(value == null ? "" : value))}"
      ${type === "tel" || type === "number" ? 'dir="ltr"' : ""}>
  </div>`;
}

function spSelect(label, id, value, opts) {
  return `<div class="sp-field">
    <label for="${id}">${esc(label)}</label>
    <select id="${id}">${opts.map(o =>
      `<option${String(o) === String(value) ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>
  </div>`;
}

/* حقلُ هاتفٍ بمفتاح دولة: الرقمُ يُخزَّن كاملاً بمفتاحه، فلا يُقرأ ناقصاً

   في تقريرٍ أو رسالة. */

/* الجنسياتُ المعروضةُ في قائمة الهوية. السعوديةُ أوّلُها لأنّها الافتراضُ
   في سائر شاشات النظام، وما لم يُذكر هنا يُضاف من سجلّ الطالب نفسِه. */
const SP_NATS = [
  "المملكة العربية السعودية", "مصر", "اليمن", "السودان", "سوريا", "الأردن",
  "فلسطين", "الإمارات العربية المتحدة", "الكويت", "قطر", "البحرين", "عُمان",
  "العراق", "لبنان", "ليبيا", "تونس", "الجزائر", "المغرب", "موريتانيا",
  "الصومال", "جيبوتي", "جزر القمر", "تشاد", "باكستان", "الهند", "بنغلاديش",
  "إندونيسيا", "نيجيريا", "تركيا", "أفغانستان", "أخرى"
];

const SP_CC = ["+966", "+20", "+971", "+965", "+974", "+973", "+968", "+962", "+970", "+249", "+967"];



/* أوّلُ رقمٍ يحدّد المفتاح: الخمسةُ سعوديّة. والصفرُ لم يعد يحوّل إلى مصر
   لأنّه صار صفرَ الصيغة المحليّة (٠٥…) يُسقَط ويُقبل ما بعده، فتحويلُه
   يُفسد رقمَ من كتب ٠٥. وما سوى الخمسة يُترك لاختيار المستخدم. */
const SP_CC_BY1 = { "5": "+966" };
/* طولُ الجوّال السعوديّ تسعةٌ: خمسةٌ وثمانيةٌ بعدها. وغيرُه يُترك أوسعَ
   قليلاً — رقمُ مصرَ أحدَ عشرَ بصفره — فلا يُقصّ رقمٌ صحيحٌ لبلدٍ آخر. */
const SP_PHONE_MAX = 9;
const SP_PHONE_MAX_OTHER = 11;
function phoneMax(cc) { return String(cc) === "+966" ? SP_PHONE_MAX : SP_PHONE_MAX_OTHER; }

/* =========================================================================
   حقلُ الهاتف — بانٍ واحدٌ للبطاقة والنماذج
   -------------------------------------------------------------------------
   كان «رقم ولي الأمر» في نموذجَي الإضافة والتعديل حقلاً عارياً بلا مفتاح
   دولة، فيُحفظ رقمٌ لا يُعرف بلدُه ولا تنطبق عليه قاعدةُ الخمسة. صار
   الثلاثةُ من هذا الباني، فقاعدةٌ واحدةٌ تحكمها جميعاً.
   ========================================================================= */
function phoneBox(label, id, value, cc, wrap) {
  const v = String(value == null ? "" : value);
  const inVal = SP_CC.filter(c => v.indexOf(c) === 0)[0] || "";
  const code = inVal || cc || SP_CC[0];
  const bare = (inVal ? v.slice(inVal.length) : v).replace(/\D+/g, "");
  const w = wrap || "sp-field";
  return `<div class="${w}">
    <label for="${id}">${esc(label)}</label>
    <div class="sp-phone">
      <select id="${id}_cc" class="sp-cc">${SP_CC.map(c =>
        `<option${c === code ? " selected" : ""}>${c}</option>`).join("")}</select>
      <input id="${id}" type="tel" dir="ltr" inputmode="numeric" maxlength="${phoneMax(code)}"
        placeholder="${code === "+966" ? "5XXXXXXXX" : ""}"
        value="${esc(bare)}" oninput="window.spPhoneIn(this,'${id}_cc')"
        onfocus="window.spPhoneFocus(this,'${id}_cc')">
    </div>
  </div>`;
}

/* قراءةُ الحقل: الرقمُ بمفتاحه، و«٥» وحدَها ليست رقماً */
function phoneRead(id) {
  const el = document.querySelector("#" + id);
  if (!el) return null;
  const cc = document.querySelector("#" + id + "_cc");
  let bare = String(el.value || "").trim();
  if (bare.replace(/\D+/g, "").length < 2) bare = "";
  return { cc: cc ? String(cc.value || "") : "",
           full: bare ? (cc ? cc.value + " " : "") + bare : "" };
}

/* المفتاحُ المكتوبُ في القيمة أصدقُ من الحقل المنفصل، والمحفوظُ لا يُقصّ
   عند العرض — الحدُّ على الإدخال الجديد لا على المخزون. */
function spPhone(label, id, value, cc) { return phoneBox(label, id, value, cc, "sp-field"); }

/* أرقامٌ فقط، وعشرةٌ لا تزيد، والمفتاحُ يتبع أوّلَ رقم.
   لا تُكتب القيمةُ إلا إن تغيّرت: كتابتُها في كلّ ضغطةٍ تقفز بالمؤشّر
   إلى آخر الحقل، فيتعذّر التصحيحُ في وسط الرقم. */
/* اسمُ المستخدم: عشرةُ محارفَ لا تزيد — يُقصّ اللصقُ الأطول ولا يُرفض */
window.spIdnoIn = function (el) {
  if (!el) return;
  const clean = String(el.value || "").slice(0, 10);
  if (clean !== el.value) el.value = clean;
};

/* أُلغي بذرُ الخمسة في الحقل الفارغ: الحقلُ يبدأ فارغاً ويكتب المستخدمُ
   رقمَه كما هو. تُترك الدالةُ موجودةً لأنّ الحقول تستدعيها في onfocus. */
window.spPhoneFocus = function () {};

/* =========================================================================
   حقلُ الكمية في بطاقة الطالب — شكلُه يتبع نوعَها
   -------------------------------------------------------------------------
   قائمةٌ للأنواع ذاتِ القوائم، وحقلُ رقمٍ لِما كميتُه عددٌ («عدد أوجه»
   و«أسطر» و«أجزاء»). والمعرّفُ واحدٌ في الحالتين، فما يقرأ القيمةَ عند
   الحفظ لا يتغيّر. والقيمةُ المحفوظةُ تبقى مختارةً إن كانت في القائمة،
   وتُضاف إليها إن لم تكن — فلا تضيع خطةٌ قديمة.
   ========================================================================= */
function spQtyCtl(id, val, type) {
  const v = String(val == null ? "" : val);
  if (qtyIsNum(type)) {
    return `<label for="${id}">${esc(qtyNumLabel(type))}</label>
      <div class="sp-step">
        <button type="button" onclick="window.spNum('${jsAttr(id)}', 1)">+</button>
        <input id="${id}" type="number" min="0" value="${esc(v.replace(/\D+/g, "")) || 0}">
        <button type="button" onclick="window.spNum('${jsAttr(id)}', -1)">−</button>
      </div>`;
  }
  const list = qtyListFor(type).slice();
  if (v && list.indexOf(v) < 0) list.unshift(v);
  return `<label for="${id}">الكمية</label>
    <select id="${id}" class="sp-sel">
      <option value=""${v ? "" : " selected"}>— غير محدَّدة —</option>
      ${list.map(o => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
}

/* مقدارُ البرنامج الثابت: خيارٌ واحدٌ لا غير */
function spQtyFixed(id, q) {
  return `<label for="${id}">الكمية</label>
    <select id="${id}" class="sp-sel"><option selected>${esc(q)}</option></select>
    <small class="muted" style="font-size:11px">مقدارُ البرنامج — لا يتغيّر</small>`;
}

/* تغييرُ النوع يُعيد بناء حقل الكمية وحدَه — لا البطاقة كلَّها */
window.spQtyType = function (sel, qtyId) {
  const box = document.getElementById(qtyId + "Box");
  if (!box || !sel) return;
  const old = document.getElementById(qtyId);
  const keep = old ? String(old.value || "") : "";
  const type = String(sel.value || "");
  /* تُستبقى القيمةُ إن كانت صالحةً في النوع الجديد، وإلا بُدئ فارغاً */
  const ok = qtyIsNum(type) ? /^\d/.test(keep) : qtyListFor(type).indexOf(keep) > -1;
  box.innerHTML = spQtyCtl(qtyId, ok ? keep : "", type);
};

window.spPhoneIn = function (el, ccId) {
  if (!el) return;
  const sel = ccId && document.getElementById(ccId);
  let v = String(el.value || "").replace(/\D+/g, "");

  /* =====================================================================
     الصفرُ البادئ يُسقَط ويُقبل ما بعده
     ---------------------------------------------------------------------
     الصفرُ في أوّل الجوّال صيغةٌ محليّة (٠٥…) لا تُكتب مع المفتاح الدوليّ.
     فيُسقَط وحدَه ويبقى ما بعده كما هو: من كتب ٠٥ دخل رقمُه ٥ مباشرةً.
     ولا تُثبَّت الخمسةُ ولا يُقحَم رقمٌ لم يكتبه المستخدم — يكتب رقمَه
     كما هو، والمفتاحُ يختاره من القائمة متى شاء.
     ===================================================================== */
  v = v.replace(/^0+/, "");

  /* المفتاحُ يتبع أوّلَ رقمٍ بعد إسقاط الصفر: الخمسةُ سعوديّة، وما سواها
     يُترك لاختيار المستخدم فلا يُخمَّن ما لا قرينةَ عليه. */
  if (v && sel) {
    const c = SP_CC_BY1[v.charAt(0)];
    if (c && SP_CC.indexOf(c) > -1) sel.value = c;
  }
  const cc = sel ? String(sel.value || "") : SP_CC[0];

  v = v.slice(0, phoneMax(cc));
  /* الحدُّ في السمة يتبع المفتاح كذلك، وإلا منع المتصفّحُ ما تسمح به
     القاعدةُ حين يتحوّل المفتاح بعد الكتابة. */
  try { el.setAttribute("maxlength", String(phoneMax(cc))); } catch (e) { softFail("spPhoneIn", e); }

  if (v !== el.value) {
    /* المؤشّرُ إلى آخر الحقل متى تغيّر أوّلُه، وإلا قفز موضعُ الكتابة */
    el.value = v;
    try { el.setSelectionRange(v.length, v.length); } catch (e) { softFail("spPhoneIn", e); }
  }
};



/* شارةُ الكاميرا تفتح منتقي الصورة — وهو في تبويب البيانات، فيُنتقل
   إليه أوّلاً إن كان المعروضُ تبويبَ الخطة. */
window.spPhotoPick = function (id) {
  const inp = document.getElementById("sp_photo_input");
  if (inp) { inp.click(); return; }
  /* لم يعد للصورة حقلٌ في البطاقات، فمنتقيها في الترويسة. وهذا المسارُ
     احتياطٌ لو رُسمت بطاقةٌ قديمةٌ لا ترويسةَ فيها. */
  try { window.stuTabSet("info", id); } catch (e) { return; }
  setTimeout(function () {
    const i2 = document.getElementById("sp_photo_input");
    if (i2) i2.click();
  }, 80);
};

/* حبّةُ التصنيف: عرضُ المختار وإزالتُه — والقائمةُ هي المصدر عند الحفظ */
window.spClassPick = function (sel) {
  const chip = document.getElementById("sp_classChip");
  if (!chip || !sel) return;
  const v = String(sel.value || "");
  const span = chip.querySelector("span");
  if (span) span.textContent = v;
  const set = (v && v !== "—");
  chip.style.display = set ? "" : "none";
  /* النصُّ البديل يظهر حين لا تصنيفَ — فلا يبقى الصندوقُ خالياً بلا معنى */
  const ph = document.getElementById("sp_classPh");
  if (ph) ph.style.display = set ? "none" : "";
};
window.spClassClear = function () {
  const sel = document.getElementById("sp_class");
  if (sel) { sel.value = "—"; window.spClassPick(sel); }
};

/* ---- أفعالُ ترويسة بطاقة الطالب ---- */

window.spCopy = function (txt) {

  const done = () => showToast("نُسخ الرابط", "success");

  if (navigator.clipboard && navigator.clipboard.writeText) {

    navigator.clipboard.writeText(txt).then(done).catch(() => spCopyFallback(txt, done));

  } else spCopyFallback(txt, done);

};

function spCopyFallback(txt, done) {

  const t = document.createElement("textarea");

  t.value = txt; t.style.position = "fixed"; t.style.opacity = "0";

  document.body.appendChild(t); t.select();

  try { document.execCommand("copy"); done(); } catch (e) { showToast("تعذّر النسخ", "warn"); }

  document.body.removeChild(t);

}



/* رمزُ QR يُولَّد من خدمةٍ عامّة عند الطلب: لا مكتبةَ في المشروع، ولا

   يُحمَّل شيءٌ ما لم يُضغط الزرّ. */

/* رمزُ QR يُولَّد في المتصفّح بمكتبةٍ محلّية (js/qrcode.js) تُحمَّل عند الضغط
   وحدَه (٤٤٢): كان الرابطُ يُرسَل إلى خدمةٍ عامّةٍ خارجية (api.qrserver.com)
   فيصلها رابطُ صفحة الطالب، ولا يظهر الرمزُ إن لم تستجب. وإن تعذّر تحميلُ
   المكتبة نفسِها قيل ذلك، والرابطُ تحته يُنسخ. */
function spQrLib() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  if (spQrLib.p) return spQrLib.p;
  const base = location.pathname.indexOf("/admin/") > -1 ? "../" : "./";
  spQrLib.p = new Promise(function (res, rej) {
    const sc = document.createElement("script");
    sc.src = base + "js/qrcode.js";
    sc.onload = function () { window.qrcode ? res(window.qrcode) : rej(new Error("qrcode")); };
    sc.onerror = function () { spQrLib.p = null; rej(new Error("qrcode")); };
    document.head.appendChild(sc);
  });
  return spQrLib.p;
}

window.spQr = function (link) {
  openModal("رمز QR للطالب", "امسح الرمز لفتح صفحة الطالب",
    `<div style="text-align:center;padding:6px 0">
      <div id="spQrBox" style="width:240px;height:240px;margin:0 auto;border-radius:14px;background:#fff;display:flex;align-items:center;justify-content:center">
        <span class="muted">جارٍ التوليد…</span></div>
      <div class="muted" style="font-size:12px;margin-top:12px;word-break:break-all">${esc(link)}</div>
    </div>`, "");
  spQrLib().then(function (qr) {
    const box = document.getElementById("spQrBox");
    if (!box) return;
    try { qr.stringToBytes = qr.stringToBytesFuncs["UTF-8"]; } catch (e) { softFail("spQr", e); }
    const q = qr(0, "M");
    q.addData(String(link || ""));
    q.make();
    const n = q.getModuleCount();
    const cell = Math.max(2, Math.floor(224 / (n + 8)));
    box.innerHTML = q.createSvgTag(cell, cell * 4);
    const svg = box.querySelector("svg");
    if (svg) { svg.setAttribute("width", "240"); svg.setAttribute("height", "240"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "رمز QR"); }
  }).catch(function () {
    const box = document.getElementById("spQrBox");
    if (box) box.innerHTML = '<div class="muted" style="padding:24px 8px">تعذّر توليد الرمز — لم تُحمَّل مكتبتُه (لا اتصال؟). انسخ الرابط أدناه وأرسله.</div>';
  });
};



window.spMove = function (id) {

  try { sessionStorage.setItem("__moveIds", JSON.stringify([String(id)])); } catch (e) { softFail("spMove", e); }

  closePanel();

  go("bulk-move");

};



window.spMsg = function (id) {

  const st = DB.students.find(x => String(x.id) === String(id));

  const num = st ? String(st.parent || "").replace(/\D/g, "") : "";

  if (!num) { showToast("لا رقم لولي الأمر", "warn"); return; }

  window.open("https://wa.me/" + num, "_blank");

};



/* المرفق: يُخزَّن كنصٍّ base64 كما تُخزَّن الصور، بحدٍّ للحجم — الملفُّ

   الكبير يُثقل السجلَّ ويُبطّئ كلَّ قراءةٍ له. */

window.spFilePick = function (input) {

  const f = input.files && input.files[0];

  if (!f) return;

  if (f.size > 400 * 1024) { showToast("الحد الأقصى ٤٠٠ كيلوبايت", "warn"); input.value = ""; return; }

  const rd = new FileReader();

  rd.onload = function () {

    const n = document.getElementById("sp_fileName_v");

    const d = document.getElementById("sp_fileData_v");

    const lbl = document.getElementById("sp_fileName");

    if (n) n.value = f.name;

    if (d) d.value = String(rd.result || "");

    if (lbl) lbl.textContent = f.name;

    /* الصندوقُ يعلن حالتَه فوراً: مشبكٌ ونصٌّ وزرُّ إزالةٍ بدل زرِّ الإضافة */
    const box = document.getElementById("sp_fileBox");
    if (box) box.classList.add("sp-has");
    const hint = document.getElementById("sp_fileHint");
    if (hint) hint.textContent = "اضغط للاستبدال";

  };

  rd.readAsDataURL(f);

};



window.spFileClear = function () {

  const n = document.getElementById("sp_fileName_v");

  const d = document.getElementById("sp_fileData_v");

  const lbl = document.getElementById("sp_fileName");

  if (n) n.value = ""; if (d) d.value = "";

  if (lbl) lbl.textContent = "أرفق الملف";

  const box = document.getElementById("sp_fileBox");
  if (box) box.classList.remove("sp-has");
  const hint = document.getElementById("sp_fileHint");
  if (hint) hint.textContent = "اضغط لإرفاق ملف";

  const inp = document.getElementById("sp_fileIn");
  if (inp) { try { inp.value = ""; } catch (e) { softFail("spFileClear", e); } }

};



/* =========================================================================
   (٧٥٧) عناصرُ نموذج الخطة — مشتركةٌ بين بطاقة الطالب (panelStudent) وخطة الطالب
   عند المعلّم (tstuPlanBox). كانت منسوخةً حرفياً داخل الدالّتين.
   ========================================================================= */
function spQtySel(id, val, opts, onch) {
  return `<select id="${id}" class="sp-sel"${
      onch ? ` onchange="${onch}"` : ""}>
      ${opts.map(o => `<option${o === val ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
}

/* اللفظُ على الزرّ بعُرف صاحب النظام، والقيمةُ المخزَّنةُ كما هي.
   handler: دالّةُ النافذة التي يناديها الزرّ — spDir في البطاقة، و tstuDirSet عند المعلّم */
function spDirBtns(name, val, opts, handler) {
  const fn = handler || "spDir";
  return `<div class="sp-seg">
      ${opts.map(o => `<button type="button" class="sp-segb${o === val ? " on" : ""}"
        onclick="window.${fn}(this,'${name}','${jsAttr(o)}')">${esc(o)}${
          planDirHint(o) ? ` <small>(${esc(planDirHint(o))})</small>` : ""}</button>`).join("")}
      <input type="hidden" id="${name}" value="${esc(val)}">
    </div>`;
}

/* =======================================================================
   موضعُ الابتداء يتبع ما بلغه الطالبُ فعلاً
   -----------------------------------------------------------------------
   «الطالبُ حفظ سورة الناس وسجّلها المعلّمُ تمّ التسميع، فتصير خطةُ غدٍ
   الفلق — فليظهر ذلك في موقع الإدارة لتتابعَ الطلاب».

   والمسارُ كان ذا اتجاهٍ واحد: هذه البطاقةُ تقرأ وتكتب st.plan.hifzSura
   (اسمَ السورة في ملفّ الطالب)، و spSyncEnginePlan تترجمه إلى حقل
   المحرّك plans.hifzFromS. وعند إغلاق واجبِ حفظٍ تُقدّم advancePlanAfter
   حقلَ المحرّك إلى الموضع التالي — ولا يعود شيءٌ إلى st.plan. فيبقى في
   البطاقة أوّلُ ما كُتب فيها («الفاتحة») مهما تقدّم الطالب.

   فيُقرأ الموضعُ هنا من سجلّ الخطة نفسِه — وهو الذي يعمل عليه المحرّك —
   ويُرجَع إلى ملفّ الطالب إن لم يكن في السجلّ موضع. قراءةٌ محضةٌ عند
   الرسم: لا تكتب شيئاً، ولا تمسّ ارتباطاً، ولا تغيّر حكمَ المحرّك.
   ======================================================================= */
function spLivePos(st, which) {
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
    if (!nm) { try { reciteLoadSurahs(); } catch (e) { softFail("spLivePos", e); } }
    return { sura: nm, sidx: n,
             ayah: Math.max(1, Number(which === "rev" ? rec.revFromA : rec.hifzFromA) || 1) };
  } catch (e) { return null; }
}

/* حقلُ السورة والآية لموضعٍ في السرد («من» / «إلى») */
function spSardRow(pfx, label, sura, ayah, sidx) {
  return `
    <div class="sp-start">
      <label>${ic("target", 13)} ${esc(label)} — السورة والآية</label>
      <div class="sp-startrow">
        <select id="${pfx}Sura" class="sp-sel sp-sura" data-cur="${esc(sura || "الناس")}"${sidx ? ` data-sidx="${Number(sidx)}"` : ""}
          onchange="window.ayahCap('${pfx}Ayah','${pfx}Sura')">
          <option>${esc(sura || "الناس")}</option>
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
}

/* سورةُ الابتداء: افتراضُها أوّلُ سورةٍ في الاتجاه المختار —
   «من الفاتحة» تبدأ بالفاتحة، و«من الناس» تبدأ بالناس. */
function spStartRow(pfx, sura, ayah, dirId, dirVal, sidx) {
  return `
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
}

/* حقولُ ركنٍ من أركان الخطة (الحفظ أو المراجعة): نوعُ الكمية والكمية والاتجاه وموضعُ الابتداء.
   واحدةٌ لبطاقة الطالب وخطته عند المعلّم (٧٥٧)؛ وما يختلف بينهما دالّتا الأزرار وحدَهما.
   k: "hifz" | "rev" · pos: الموضعُ الحيّ (spLivePos) · sp: st.plan
   h: { fxQ: مقدارُ البرنامج الثابت (للحفظ) · qtyFn: spQtyType | tstuQtyType · dirFn: spDir | tstuDirSet } */
function spPlanFieldsHtml(k, pl, pos, sp, h) {
  h = h || {};
  sp = sp || {};
  const K = k === "rev" ? "Rev" : "Hifz";
  const fxQ = k === "rev" ? "" : h.fxQ;
  const qtyFn = h.qtyFn || "spQtyType";
  return `
      <div class="sp-grid">
        <div class="sp-field"><label>نوع الكمية</label>${spQtySel("sp" + K + "Type", pl[k + "Type"],
          fxQ ? [PLAN_QTY_TYPE[0]] : PLAN_QTY_TYPE, fxQ ? "" : "window." + qtyFn + "(this,'sp" + K + "Qty')")}</div>
        <div class="sp-field" id="sp${K}QtyBox">${fxQ ? spQtyFixed("sp" + K + "Qty", fxQ) : spQtyCtl("sp" + K + "Qty", pl[k + "Qty"], pl[k + "Type"])}</div>
        <div class="sp-field"><label>${k === "rev" ? "اتجاه المراجعة" : "الاتجاه"}</label>${spDirBtns("sp" + K + "Dir", pl[k + "Dir"], k === "rev" ? PLAN_DIR_REV : PLAN_DIR, h.dirFn)}</div>
      </div>
      ${spStartRow("sp" + K, (pos && pos.sura) || sp[k + "Sura"], (pos && pos.ayah) || sp[k + "Ayah"], "sp" + K + "Dir", pl[k + "Dir"], pos && pos.sidx)}`;
}

/* شارةُ معلومةٍ في رأس بطاقة الطالب — لا تُرسم إن خلت */
function spChip(icon, text) {
  return text ? `<span class="sp-chip">${ic(icon, 14)}${esc(String(text))}</span>` : "";
}

/* بطاقةُ إحصاءٍ في تبويب الخطة */
function spStatCard(label, value, sub, icon, cls) {
  return `
    <div class="sp-stat ${cls || ""}">
      <div class="sp-stat-top"><span>${esc(label)}</span>${ic(icon, 16)}</div>
      <strong>${value}</strong>
      ${sub ? `<div class="sp-stat-sub">${sub}</div>` : ""}
    </div>`;
}

function panelStudent(id, keepDraft) {
  /* (٧١٥) فترةٌ سابقةٌ معروضة: تفاصيلُ الطالب كما كانت فيها (لقطتُها) — كانت البطاقةُ تقرأ
     سجلَّه الحيَّ فتعرض في الفصل الأوّل حلقتَه وخطتَه في الثاني */
  const _raw = DB.students.find(x => x.id == id);
  const rec = (viewReadOnly() && _raw)
    ? ((cur("students") || []).find(x => x && x.id == id) || _raw) : _raw;
  if (!rec) { showToast("الطالب غير موجود", "warn"); return; }
  /* فتحةٌ جديدةٌ لطالبٍ آخر تبدأ بمسوّدةٍ نظيفة */
  if (!keepDraft && String(STU_DRAFT.id) !== String(rec.id)) {
    stuDraftReset(rec.id);
    STATE.stuTab = "info";          /* طالبٌ جديد يُفتح على بياناته لا على تبويبٍ سابق */
  }

  /* نسخةُ عرضٍ فوقها المسوّدة — سجلُّ الطالب لا يُمَسّ قبل الحفظ */
  const d = stuDraftFor(rec.id);
  const s = Object.assign({}, rec, d.stu);
  s.plan = Object.assign({}, rec.plan || {}, d.plan);

  const tab = stuTab();
  /* من السجلّ كلِّه لا من نطاق العرض: حلقتُه في مجمّعٍ غيرِ المختار تُعدّ */
  const circlesN = (function () {
    const ids = new Set((studentCircleIds(s))
      .concat(s.circleId ? [String(s.circleId)] : []).map(String));
    return dbArr("circles").filter(c => ids.has(String(c.id))).length;
  })();


  /* مؤشّرُ الالتزام: موضعُه بطاقةُ إحصاءٍ في تبويب الخطة كما في التصميم */
  const lateN = Number(s.delays) || 0;

  const head = spHeadHtml(s, circlesN);

  /* رابطُ الطالب: صفحتُه العامّة يُشاركها وليُّ أمره. تُبنى من عنوان
     الموقع ومعرّفه، فلا تُخزَّن ولا تحتاج حقلاً. */
  const pubLink = `${location.origin}/index.html?s=${encodeURIComponent(s.id)}`;
  const linkRow = `<div class="sp-link">
    <span class="sp-link-ico">${ic("layers", 17)}</span>
    <div class="sp-link-txt">
      <small>رابط الطالب العام</small>
      <strong>رابط خاص بالطالب — انسخه أو امسح رمز QR للمشاركة</strong>
    </div>
    <div class="sp-link-btns">
      <button type="button" class="btn btn-ghost btn-sm"
        onclick="window.spQr('${jsAttr(pubLink)}')">${ic("grid", 15)} رمز QR</button>
      <button type="button" class="btn btn-ghost btn-sm"
        onclick="window.spCopy('${jsAttr(pubLink)}')">${ic("doc", 15)} نسخ الرابط</button>
      <button type="button" class="btn btn-ghost btn-sm" title="فتح موقع الطالب وحسابه"
        onclick="window.spLocate('${jsAttr(s.id)}')">${ic("arrowUp", 15)} فتح</button>
    </div>
  </div>`;

  const tabs = `<div class="sp-tabs">
    <button type="button" class="sp-tab${tab === "info" ? " on" : ""}"
      onclick="window.stuTabSet('info','${jsAttr(s.id)}')">${ic("user", 16)} بيانات الطالب</button>
    <button type="button" class="sp-tab${tab === "plan" ? " on" : ""}"
      onclick="window.stuTabSet('plan','${jsAttr(s.id)}')">${ic("book", 16)} المستوى وخطة التسميع
      ${circlesN ? `<span class="sp-tabnum">${toArabicDigits(circlesN)}</span>` : ""}</button>
  </div>`;

  const secInfo = spInfoSecHtml(s);

  /* ---- تبويب المستوى وخطة التسميع ---- */
  const pl = bplOf(s);
  /* برنامجٌ مقدارُه ثابت: لا يُعرض غيرُه */
  const _fxQ = prgFixedQty(s.program);
  if (_fxQ) { pl.hifzType = PLAN_QTY_TYPE[0]; pl.hifzQty = _fxQ; }
  /* المعروضُ هو المحكومُ به: stuDutyDays تُرجّح أيامَ الخطة المحفوظة ثمّ
     أيامَه ثمّ أيامَ حلقته — فلا تُضيء البطاقةُ يوماً يقول المحرّكُ إنّه
     ليس يومَ دوامه. */
  const days = stuDutyDays(s);

  /* حضورُ الطالب من سجلّاته لا من رقمٍ مكتوب — (٧٢٧) من الفترة المعروضة عبر cur كبطاقة
     المعلّم وتطبيق الطالب: كانت تجمع الفترات كلَّها فتختلف نسبتُه هنا عنها هناك */
  const recs = (cur("attendance") || [])
    .filter(r => r && !r.staffId && String(r.studentId) === String(s.id));
  const cnt = k => recs.filter(r => r.status === k).length;
  const nPresent = cnt("حاضر"), nLate = cnt("متأخر"), nExc = cnt("مستأذن"), nAbs = cnt("غائب");
  const totalRec = recs.length;
  const attPct = attPctCounts(nPresent, nLate, nAbs);
  const prog = stuPctOf(s);
  /* تاريخُ بداية الخطة: من الخطة إن سُجّل، وإلا يومُ انضمام الطالب */
  const startDate = (s.plan || {}).startDate ||
    (s.joinedAt ? isoLocal(new Date(s.joinedAt)) : "");


  const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const dayBtns = DAYS.map(d => `<button type="button" class="sp-day${days.indexOf(d) > -1 ? " on" : ""}"
      onclick="window.spDay(this,'${jsAttr(d)}')">${esc(d)}</button>`).join("");



  const spHifzPos = spLivePos(s, "hifz");
  const spRevPos  = spLivePos(s, "rev");

  /* =======================================================================
     برنامجُ سرد المحفوظ: واجبُه مكانَ أقسام الخطة الافتراضية
     -----------------------------------------------------------------------
     «السردُ بياناتُه برّا — مكانَ الخطة الافتراضية». واجبٌ واحد: سورةٌ وآيةٌ
     من وإلى، والاتجاه. وأقسامُ الحفظ والمراجعة تُخفى ولا تُحذف — قيمُها
     باقيةٌ في ملفّ الطالب وتعود إن رجع إلى برنامجٍ آخر.
     ======================================================================= */
  const spSard = spIsSardProg(s.program);
  /* برنامجُ المراجعة: قسمُ المراجعة وحدَه — والحفظُ يُخفى ولا يُحذف */
  const spRevOnly = !spSard && progIsRev(s.program);
  const sp0 = s.plan || {};
  const secSard = spSardSecHtml(spSard, s, sp0);


  const secPlan = `
    ${spPlanHeadHtml(s)}

    ${spCircleCardHtml(s)}
    ${spLevelCardHtml(s)}

    <div class="sp-stats sp-wide2">
      ${spStatCard("مؤشر الالتزام", lateN ? "متأخر" : "منتظم",
        `<span class="sp-late${lateN ? " on" : ""}">${lateN ? toArabicDigits(lateN) + " يوم" : "لا تأخير"}</span>`,
        "clock", lateN ? "warn" : "ok")}
      ${spStatCard("مؤشر الإنجاز", prog + "%", `<div class="progress green"><span data-pct="${prog}"></span></div>`, "graph")}
      ${spStatCard("تقرير الحضور", attPct + "%",
        `<span class="sp-dot g">${nPresent} حضور</span> <span class="sp-dot a">${nLate} تأخر</span>
         <span class="sp-dot b">${nExc} استئذان</span> <span class="sp-dot r">${nAbs} غياب</span>`, "calendar")}
      ${spStatCard("المستوى", esc(stuLevelName(s) || "—"),
        startDate ? "تاريخ البداية: " + esc(startDate) : esc(stuProgramName(s)), "flag")}
    </div>

    ${spEvalCardHtml(s)}

    <span id="spDaysHome" hidden></span>
    <section class="sp-card sp-wide2" id="spDaysCard">
      <div class="sp-cardhead">${ic("calendar", 17)}
        <div><h3 id="spDaysTitle">أيام الخطة الأسبوعية</h3><p id="spDaysSub">الأيام التي يُسمّع فيها الطالب خطته</p></div>
        <span class="sp-count" id="spDaysCount">${days.length} أيام</span></div>
      <div class="sp-days">${dayBtns}</div>
    </section>

    ${secSard}
    ${spSard ? `<div style="display:none">` : ""}
    ${spRevOnly ? `<div style="display:none">` : ""}
    ${spHifzCardHtml(pl, _fxQ, spHifzPos, s)}

    ${spRevOnly ? `</div>` : ""}
    ${spRevCardHtml(pl, spRevPos, s)}
    ${spLevelDutiesHtml(s, true)}

    ${spSard ? `</div>` : ""}

    <!-- قسمُ التلاوة المستقلّ رُفع: مفتاحُها صار جنبَ التثبيت في قسم الحفظ -->

`;

  openPanel(`<div class="panel-back" data-action="close-panel"></div>
    <aside class="side-panel sp-page" data-stop>
      ${head}
      ${linkRow}
      ${tabs}
      <div class="panel-body sp-body">
        <div class="sp-sec${tab === "info" ? "" : " off"}" id="spSecInfo">${secInfo}</div>
        <div class="sp-sec${tab === "plan" ? "" : " off"}" id="spSecPlan">${secPlan}</div>
      </div>
      <div class="sp-foot">
        <button class="btn btn-primary sp-save" onclick="window.stuSave('${jsAttr(s.id)}')">
          ${ic("check", 16)} حفظ التعديلات</button>
      </div>
    </aside>`);
  requestAnimationFrame(() => {
    runAnimations($("#panelRoot"));
    spFillSurahs($("#panelRoot"));
    try { window.spDaysPlace(); } catch (e) { console.warn("أيام الدوام الجزئي:", e); }
  });
}

/* جزءٌ من panelStudent — مستخرَجٌ بلا تغيير (٧٥٧) */
function spSardSecHtml(spSard, s, sp0) {
  return spSard ? `
    <div class="sp-ghead sp-wide2">${ic("book", 17)}<h3>السرد</h3></div>

    <section class="sp-card sp-wide2 sp-hifz">
      <div class="sp-plrow">
        <span class="sp-pldot"></span><b>واجب السرد</b>
        <span class="sp-plsum">واجبٌ واحدٌ كلَّ يوم دوام</span>
      </div>
      ${spSardProgress(s)}
      ${(function () {
        /* (٦٤٥) بعد أوّل جلسة: «من» هي البدايةُ القادمة نفسُها — من حيث وقف، أو ما أُرجع إليه.
           فتغييرُها إرجاعٌ للطالب إلى ما تختار، وتركُها كما هي لا يغيّر شيئاً */
        const _nx = sardLast(s.id)
          ? sardStart(s.id, sardDirOfPlan(planOfStudent(s))) : null;
        return _nx ? spSardRow("spSardFrom", "من", sp0.sardFromSura, _nx.a, _nx.s)
                   : spSardRow("spSardFrom", "من", sp0.sardFromSura, sp0.sardFromAyah);
      })()}
      ${spSardRow("spSardTo", "إلى", sp0.sardToSura, sp0.sardToAyah)}
      <div class="sp-grid">
        <div class="sp-field"><label>الاتجاه</label>${spDirBtns("spSardDir",
          sp0.sardDir === "من الفاتحة" ? "من الفاتحة" : "من الناس", ["من الناس", "من الفاتحة"])}</div>
      </div>
    </section>` : "";
}

/* جزءٌ من panelStudent — مستخرَجٌ بلا تغيير (٧٥٧) */
function spHeadHtml(s, circlesN) {
  return `<div class="sp-head">
    <div class="sp-id">
      <div class="sp-avwrap">
        <div class="avatar sp-avatar" id="sp_photo_av">${s.photo
          ? `<img src="${esc(s.photo)}" alt="">` : initials(s.name)}</div>
        <button type="button" class="sp-avcam" title="تغيير صورة الطالب"
          onclick="window.spPhotoPick('${jsAttr(s.id)}')">${ic("eye", 13)}</button>
        <!-- منتقي الصورة في الترويسة نفسِها: لا يعتمد على بطاقةٍ قد تُنقل أو تُحذف -->
        <input type="file" id="sp_photo_input" accept="image/*" style="display:none"
          onchange="window.photoPick(this, 'sp_photo')">
      </div>
      <div class="sp-idtext">
        <h2>${esc(s.name || "—")}</h2>
        <div class="sp-chips">
          ${spChip("user", s.idNo || s.id)}
          ${spChip("flag", s.nationality)}
          ${spChip("book", circlesN + " حلقات")}
        </div>
      </div>
    </div>
    <div class="sp-acts">
      ${badgeMay()
        ? `<button class="sp-act" title="شارات الطالب — المنح اليدويّ"
            onclick="window.spBadges('${jsAttr(s.id)}')">${ic("trophy", 17)}</button>` : ""}
      <button class="sp-act sp-act-del" title="حذف الطالب" aria-label="حذف الطالب"
        data-action="delete-student" data-id="${s.id}">${ic("trash", 17)}</button>
      <button class="sp-act" title="نقل الطالب"
        onclick="window.spMove('${jsAttr(s.id)}')">${ic("swap", 17)}</button>
      <button class="sp-act" title="مراسلة ولي الأمر"
        onclick="window.spMsg('${jsAttr(s.id)}')">${ic("chat", 17)}</button>
      <button class="sp-act" title="${s.status === "متوقف" ? "تفعيل" : "إيقاف مؤقت"}"
        data-action="toggle-student" data-id="${s.id}">${ic(s.status === "متوقف" ? "play" : "pause", 17)}</button>
      ${/* «سجلّ الطالب» (stuLog) كان مبنيّاً بلا زرّ يفتحه (٤٢٨) */ ""}<button class="sp-act" title="سجلّ الطالب"
        onclick="window.stuLog('${jsAttr(s.id)}')">${ic("clock", 17)}</button>
      ${/* «شيل علامة الإعدادات في صفحة الطالب» — رُفع زرُّها. والخطةُ تُضبط من
           «الخيارات» في بطاقة الخطة الافتراضية، و spPlanSettings باقيةٌ بلا زرّ. */ ""}
      <button class="modal-close" data-action="close-panel">${ic("x", 18)}</button>
    </div>
  </div>`;
}

/* جزءٌ من panelStudent — مستخرَجٌ بلا تغيير (٧٥٧) */
function spInfoSecHtml(s) {
  return `
    <section class="sp-card sp-soft sp-idcard">
      <div class="sp-cardhead">${ic("user", 17)}
        <div><h3>الهوية الأساسية</h3><p>بيانات الطالب الشخصية — مشتركة بين كل الحلقات</p></div></div>
      <div class="sp-grid">
        <div class="sp-field sp-full">
          <label for="sp_name">اسم الطالب/ة <span class="sp-req">*</span></label>
          <input id="sp_name" type="text" value="${esc(String(s.name == null ? "" : s.name))}">
        </div>
        <div class="sp-field sp-full">
          <label for="sp_idno">اسم المستخدم <span class="sp-req">*</span></label>
          <div class="sp-verify">
            <input id="sp_idno" type="text" dir="ltr" inputmode="numeric" maxlength="10"
              value="${esc(String(s.idNo || ""))}" oninput="window.spIdnoIn(this)">
            <span class="sp-badge${s.idNo ? " ok" : ""}">${ic("checkCircle", 14)}${s.idNo ? "موثّق" : "غير موثّق"}</span>
          </div>
        </div>
        <div class="sp-field sp-full">
          <label for="sp_nameEn">الاسم بالإنجليزي</label>
          <input id="sp_nameEn" type="text" value="${esc(String(s.nameEn == null ? "" : s.nameEn))}">
        </div>
        ${(function () {
          /* الجنسيةُ قائمةٌ لا حقلٌ حرّ. وجنسيةُ الطالب المحفوظةُ تُضاف إن
             لم تكن في القائمة — فلا يُمحى ما في السجلّ عند الحفظ. */
          const list = SP_NATS.slice();
          const curN = String(s.nationality || "").trim() || SP_NATS[0];
          if (list.indexOf(curN) < 0) list.unshift(curN);
          return `<div class="sp-field">
            <label for="sp_nat">الجنسية</label>
            <select id="sp_nat">${list.map(o =>
              `<option${o === curN ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>
          </div>`;
        })()}
        ${spSelect("الجنس", "sp_gender", s.gender || "ذكر", ["ذكر", "أنثى"])}
        <div class="sp-field sp-full">
          <label for="sp_birth">تاريخ الميلاد</label>
          <input id="sp_birth" type="date" value="${esc(String(s.birth == null ? "" : s.birth))}">
        </div>
      </div>
    </section>

    <section class="sp-card sp-soft sp-contact">
      <div class="sp-cardhead">${ic("phone", 17)}
        <div><h3>معلومات التواصل</h3><p>أرقام التواصل والبريد</p></div></div>
      <div class="sp-grid">
        ${spPhone("رقم الواتس", "sp_phone", s.phone, s.phoneCC)}
        ${spPhone("رقم واتس ولي الأمر", "sp_parent", s.parent === "—" ? "" : s.parent, s.parentCC)}
        ${spSelect("صلة ولي الأمر", "sp_rel", s.parentRel || "الأب", ["الأب", "الأم", "الأخ", "العم", "الخال", "أخرى"])}
        ${spField("البريد الإلكتروني", "sp_email", s.email, "email")}
        ${spField("العنوان", "sp_addr", s.address, "text")}
      </div>
    </section>


    <section class="sp-card sp-soft sp-clsf">
      <div class="sp-cardhead">${ic("tag", 17)}
        <div><h3>التصنيف والمرفقات</h3><p>تصنيف الطالب وملاحظاته وملفاته</p></div></div>

      <div class="sp-field sp-wide" style="margin-top:0">
        <label for="sp_class">تصنيف الطالب</label>
        ${(function () {
          const opts = ["—", "أول ابتدائي", "ثاني ابتدائي", "ثالث ابتدائي", "رابع ابتدائي",
            "خامس ابتدائي", "سادس ابتدائي", "أول متوسط", "ثاني متوسط", "ثالث متوسط",
            "أول ثانوي", "ثاني ثانوي", "ثالث ثانوي", "جامعي", "موظف"];
          const cur2 = s.classification || s.grade || "—";
          /* الحبّةُ تعرض المختار ويُزال بنقرة، والقائمةُ خلفها كما هي —
             فلا يتغيّر ما يُقرأ عند الحفظ ولا تُكسر البيانات القديمة. */
          const set2 = cur2 && cur2 !== "—";
          return `<div class="sp-chipsel">
            <select id="sp_class" class="sp-sel" onchange="window.spClassPick(this)">${opts.map(o =>
              `<option${o === cur2 ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>
            <span class="sp-chipval" id="sp_classChip" style="${set2 ? "" : "display:none"}">
              <span>${esc(cur2)}</span>
              <button type="button" title="إزالة التصنيف"
                onclick="event.stopPropagation();window.spClassClear()">${ic("x", 12)}</button>
            </span>
            <span class="sp-chipph" id="sp_classPh"
              style="${set2 ? "display:none" : ""}">اختر تصنيف الطالب</span>
          </div>`;
        })()}
      </div>

      <div class="sp-field sp-wide">
        <label for="sp_notes">ملاحظات</label>
        <textarea id="sp_notes" rows="4" placeholder="أي ملاحظات حول الطالب…">${esc(s.notes || "")}</textarea>
      </div>

      <div class="sp-field sp-wide">
        <label>ملف مرفق للطالب</label>
        <div class="sp-file${s.fileName ? " sp-has" : ""}" id="sp_fileBox"
          onclick="document.getElementById('sp_fileIn').click()">
          <span class="sp-fileico">${ic("clip", 17)}</span>
          <div class="sp-filetxt">
            <strong id="sp_fileName">${esc((s.fileName || "أرفق الملف"))}</strong>
            <small id="sp_fileHint">${s.fileName ? "اضغط للاستبدال" : "اضغط لإرفاق ملف"}</small>
          </div>
          <button type="button" class="sp-filebtn sp-fadd" title="إرفاق ملف"
            onclick="event.stopPropagation();document.getElementById('sp_fileIn').click()">${ic("plus", 16)}</button>
          <button type="button" class="sp-filebtn sp-fdel" title="إزالة الملف"
            onclick="event.stopPropagation();window.spFileClear()">${ic("x", 15)}</button>
        </div>
        <input type="file" id="sp_fileIn" style="display:none" onchange="window.spFilePick(this)">
        <input type="hidden" id="sp_fileName_v" value="${esc(s.fileName || "")}">
        <input type="hidden" id="sp_fileData_v" value="${esc(s.fileData || "")}">
      </div>
    </section>

    ${spSafe(() => spProcCard(s), "الإجراءات المسجَّلة على الطالب")}`;
}

/* جزءٌ من panelStudent — مستخرَجٌ بلا تغيير (٧٥٧) */
function spPlanHeadHtml(s) {
  return `
    <section class="sp-card sp-wide2">
      <div class="sp-cardhead" style="border-bottom:0;padding-bottom:0;margin-bottom:0">
        ${ic("grid", 17)}
        <div>
          <p style="margin:0">الحلقة الحالية</p>
          <h3 style="margin-top:2px">${esc(s.circle || "بلا حلقة")}
            ${statusBadge(s.status || "نشط")}</h3>
        </div>
        <div class="sp-headside">
          <span class="sp-pill sp-pill-soft"><span class="sp-pldot"></span>${esc(s.circle || "بلا حلقة")}</span>
          ${s.teacher && s.teacher !== "—"
            ? `<span class="sp-pill sp-pill-soft">${esc(s.teacher)}</span>` : ""}
        </div>
      </div>
    </section>`;
}

/* جزءٌ من panelStudent — مستخرَجٌ بلا تغيير (٧٥٧) */
function spCircleCardHtml(s) {
  return `
    <section class="sp-card sp-soft sp-wide2">
      <div class="sp-cardhead">${ic("grid", 17)}
        <div><h3>الحلقة</h3><p>حلقةُ الطالب وحلقاتُه الإضافية ووضعُ تسجيله</p></div></div>
      <div class="sp-grid">
        <div class="field"><label for="sp_circle">الحلقة</label>
          <select id="sp_circle">${stuCircleOpts(s)}</select></div>
        <div class="field"><label for="sp_attType2">نوع الدوام</label>
          <select id="sp_attType2" onchange="window.spDaysPlace()">${["دوام كامل", "دوام جزئي"].map(o =>
            `<option${o === (s.attType || "دوام كامل") ? " selected" : ""}>${esc(o)}</option>`).join("")}</select></div>
        <div class="field"><label for="sp_mode">وضع الطالب</label>
          <select id="sp_mode">
            <option value=""${s.attOnly ? "" : " selected"}>بخطة تسميع</option>
            <option value="att"${s.attOnly ? " selected" : ""}>تحضير فقط — بلا خطة</option>
          </select></div>
        ${/* (٦٥٥) «الالتزام: حالةُ الحضور والغياب تكون عند كلّ طالب» — درجةُ الالتزام لهذا الطالب،
             وبلا اختيارٍ يتبع ما في خيارات برنامجه */ (function () {
          const _pg = (cur("programs") || []).concat(sysPrograms())
            .find(x => String(x.name) === String(s.program));
          const _def = _pg ? dedCommitOf(_pg) : "presentAbsent";
          const _defH = ((typeof SYS_COMMIT !== "undefined" ? SYS_COMMIT : []).find(x => x.k === _def) || {}).h || "—";
          return `<div class="field"><label for="sp_commit">درجة الالتزام</label>
            <select id="sp_commit">
              <option value=""${s.commit ? "" : " selected"}>حسب البرنامج — ${esc(_defH)}</option>
              ${(typeof SYS_COMMIT !== "undefined" ? SYS_COMMIT : []).map(x =>
                `<option value="${esc(x.k)}"${x.k === s.commit ? " selected" : ""}>${esc(x.h)}</option>`).join("")}
            </select></div>`;
        })()}
      </div>
      <div id="spDaysPart" class="sp-wide"></div>
      <div class="sp-field sp-wide">
        <label for="sp_circles">حلقات إضافية</label>
        <select id="sp_circles" multiple size="3">
          ${(cur("circles") || []).map(c => {
            const on = (studentCircleIds(s))
              .indexOf(String(c.id)) > -1;
            return `<option value="${esc(c.id)}"${on ? " selected" : ""}>${esc(c.name)}</option>`;
          }).join("")}
        </select>
        <small class="muted" style="font-size:11px">تحضيرُه مستقلٌّ في كلّ حلقة، وخطتُه ومصحفُه واحد</small>
      </div>
    </section>`;
}

/* جزءٌ من panelStudent — مستخرَجٌ بلا تغيير (٧٥٧) */
function spLevelCardHtml(s) {
  return `
    <section class="sp-card sp-wide2">
      <div class="sp-cardhead" style="border-bottom:0;padding-bottom:0;margin-bottom:0">
        ${ic("book", 17)}
        <div><h3>البرنامج والمستوى</h3>
          <p>تغيير البرنامج أو المستوى يُعيد توليد الخطة لهذه الحلقة</p></div>
        <div class="sp-headside">
          <div class="sp-box"><small>البرنامج</small><strong>${esc(stuProgramName(s) || "—")}</strong></div>
          <div class="sp-box"><small>المستوى</small><strong>${esc(stuLevelName(s) || "—")}</strong></div>
          <button class="btn btn-ghost btn-sm"
            onclick="window.spProgLevel('${jsAttr(s.id)}')">${ic("edit", 14)} تغيير</button>
          ${(() => {
            /* (٧٣٥) «زرّ لنقل الطالب إلى المستوى الآخر عند انتهائه من مرحلته»: كانت الترقيةُ في صفحة
               الخطط و«قرارات الانتقال» وحدهما. هنا الزرُّ نفسُه (planPromote ← planPromoteDo) بحارسه
               وشرطِ المستوى؛ يظهر لمن يملك الترقية (المشرف ومدير المسجد/المجمّع والإدارة) متى كان
               للطالب مستوى تالٍ، ويُبرَز حين يُتمّ مستواه. */
            try {
              if (!canPromoteLevel()) return "";
              const _pl = planOfStudent(s);
              const _nx = _pl && _pl.levelId ? nextLevelOf(_pl) : null;
              if (!_nx) return "";
              const _pg = levelProgress(_pl);
              const _done = !!((_pg && _pg.complete) || _pl.awaitingPromotion);
              return `<button class="btn ${_done ? "btn-primary" : "btn-ghost"} btn-sm sp-promote"
                onclick="window.planPromote('${jsAttr(_pl.id)}')"
                title="ينتقل إلى ${esc(_nx.name)}">${ic("swap", 14)} ${_done ? "أنهى المستوى — " : ""}نقل إلى ${esc(_nx.name)}</button>`;
            } catch (e) { console.warn("sp-promote:", e); return ""; }
          })()}
        </div>
      </div>
    </section>`;
}

/* جزءٌ من panelStudent — مستخرَجٌ بلا تغيير (٧٥٧) */
function spEvalCardHtml(s) {
  return `
    <!-- تقييمُ الأداء: درجةٌ من عشرة لكلّ ركن، تُسجَّل هنا وتُحفظ مع الخطة -->
    <section class="sp-card sp-wide2 sp-evalcard">
      <div class="sp-cardhead">${ic("star", 17)}
        <div><h3>تقييم الأداء</h3><p>لكل ركن من ١٠</p></div></div>
      <div class="sp-evals">
        <div class="sp-eval">
          <label for="spScoreHifz">حفظ</label>
          <div class="sp-step">
            <button type="button" onclick="window.spNum('spScoreHifz', 1)">+</button>
            <input id="spScoreHifz" type="number" min="0" max="10" step="0.1" value="${Number((s.plan || {}).scoreHifz) || 0}">
            <button type="button" onclick="window.spNum('spScoreHifz', -1)">−</button>
          </div>
        </div>
        <div class="sp-eval">
          <label for="spScoreRev">مراجعة</label>
          <div class="sp-step">
            <button type="button" onclick="window.spNum('spScoreRev', 1)">+</button>
            <input id="spScoreRev" type="number" min="0" max="10" step="0.1" value="${Number((s.plan || {}).scoreRev) || 0}">
            <button type="button" onclick="window.spNum('spScoreRev', -1)">−</button>
          </div>
        </div>
      </div>
    </section>`;
}

/* جزءٌ من panelStudent — مستخرَجٌ بلا تغيير (٧٥٧) */
function spHifzCardHtml(pl, _fxQ, spHifzPos, s) {
  return `
    <div class="sp-ghead sp-wide2">${ic("doc", 17)}<h3>الحفظ</h3></div>

    <section class="sp-card sp-wide2 sp-hifz${pl.hifzOn ? "" : " sp-off"}">
      <div class="sp-plrow">
        <span class="sp-pldot"></span><b>الحفظ</b>
        <span class="sp-plsum">${esc(pl.hifzQty)} · ${esc(pl.hifzDir)}</span>
        <button type="button" class="bpl-tog${pl.hifzOn ? " on" : ""}" id="spHifzTog"
          onclick="window.spTog(this,'spHifzOn')"><span class="bpl-knob"></span></button>
        <input type="hidden" id="spHifzOn" value="${pl.hifzOn ? 1 : 0}">
      </div>
      ${spPlanFieldsHtml("hifz", pl, spHifzPos, s.plan, { fxQ: _fxQ })}
      ${/* (٦٦٨) */ s && s.id && !String(s.id).startsWith("new") ? planBackBtn(s.id) : ""}
      <div class="sp-klabel">${ic("layers", 14)} أركان متفرّعة من الحفظ</div>
      <div class="sp-kidrow">
        <button type="button" class="bpl-tog${pl.tatOn ? " on" : ""}"
          onclick="window.spTog(this,'spTatOn')"><span class="bpl-knob"></span><b>تثبيت</b></button>
        <input type="hidden" id="spTatOn" value="${pl.tatOn ? 1 : 0}">
        <div class="sp-step">
          <button type="button" onclick="window.spNum('spTatCount', 1)">+</button>
          <input id="spTatCount" type="number" min="0" value="${pl.tatCount}">
          <button type="button" onclick="window.spNum('spTatCount', -1)">−</button>
        </div>
        <span class="muted" style="font-size:12.5px">دروس</span>
        <!-- «عايز التلاوة جنب زرّ التثبيت»: مفتاحُ التلاوة انتقل من قسمه إلى هنا
             بحقله نفسه (spTilOn → st.plan.tilOn) -->
        <span class="po-kidsep"></span>
        <button type="button" class="bpl-tog${pl.tilOn ? " on" : ""}"
          onclick="window.spTog(this,'spTilOn')" title="تلاوة الدرس الجديد — تسبق الحفظ بمقداره"
          ><span class="bpl-knob"></span><b>تلاوة</b></button>
        <input type="hidden" id="spTilOn" value="${pl.tilOn ? 1 : 0}">
      </div>
    </section>`;
}

/* جزءٌ من panelStudent — مستخرَجٌ بلا تغيير (٧٥٧) */
function spRevCardHtml(pl, spRevPos, s) {
  return `
    <div class="sp-ghead sp-wide2 g-rev">${ic("refresh", 17)}<h3>المراجعة</h3></div>

    <section class="sp-card sp-wide2 sp-rev${pl.revOn ? "" : " sp-off"}">
      <div class="sp-plrow">
        <span class="sp-pldot"></span><b>مراجعة</b>
        <span class="sp-plsum">${esc(pl.revQty)} · ${esc(pl.revDir)}</span>
        <button type="button" class="bpl-tog${pl.revOn ? " on" : ""}"
          onclick="window.spTog(this,'spRevOn')"><span class="bpl-knob"></span></button>
        <input type="hidden" id="spRevOn" value="${pl.revOn ? 1 : 0}">
      </div>
      ${spPlanFieldsHtml("rev", pl, spRevPos, s.plan)}
    </section>`;
}

/* (٦٤٧) «دوام جزئي»: اختيارُ الأيام تحت نوع الدوام مباشرةً، لا في آخر تبويب الخطة. البطاقةُ
   نفسُها تُنقل (لا تُنسخ) — فيبقى في البطاقة مكانٌ واحدٌ للأيام يقرؤه الحفظ (.sp-days). وبالدوام
   الكامل تعود إلى مكانها في تبويب الخطة */
window.spDaysPlace = function () {
  const sel = document.getElementById("sp_attType2");
  const card = document.getElementById("spDaysCard");
  const part = document.getElementById("spDaysPart");
  const home = document.getElementById("spDaysHome");
  if (!sel || !card || !part || !home) return;
  const isPart = String(sel.value) === "دوام جزئي";
  const t = document.getElementById("spDaysTitle"), sub = document.getElementById("spDaysSub");
  if (isPart) {
    if (card.parentNode !== part) part.appendChild(card);
    card.classList.add("sp-days-part");
    if (t) t.textContent = "أيام الدوام الجزئي";
    if (sub) sub.textContent = "الأيام التي يحضر فيها الطالب ويُسمّع خطته";
  } else {
    if (card.previousElementSibling !== home) home.parentNode.insertBefore(card, home.nextSibling);
    card.classList.remove("sp-days-part");
    if (t) t.textContent = "أيام الخطة الأسبوعية";
    if (sub) sub.textContent = "الأيام التي يُسمّع فيها الطالب خطته";
  }
  /* (٦٦٩) الدوامُ الكامل يتبع أيامَ حلقته: تُعرض أيامُها مقفلةً، ولأيامٍ خاصّةٍ يُختار «دوام جزئي» */
  try {
    const sid = (typeof STU_DRAFT !== "undefined" && STU_DRAFT && STU_DRAFT.id) || "";
    const st = (DB.students || []).find(x => String(x.id) === String(sid));
    const cDays = WEEK_DAYS.slice();          /* (٦٧٥) الدوامُ الكامل: الأسبوعُ كلُّه */
    const lock = !isPart && !!st;
    card.classList.toggle("sp-days-locked", lock);
    if (lock) {
      card.querySelectorAll(".sp-day").forEach(b => b.classList.toggle("on", cDays.indexOf(b.textContent.trim()) > -1));
      const cnt = document.getElementById("spDaysCount");
      if (cnt) cnt.textContent = cDays.length + " أيام";
      if (sub) sub.textContent = "دوامٌ كامل: أيامُ الأسبوع كلُّها — لأيامٍ خاصّةٍ اختر «دوام جزئي»";
    }
  } catch (e) { console.warn("أيام الدوام:", e); }
};

/* الحفظُ يكتب ما عُرض فقط: الحقولُ غيرُ المعروضة في التبويب الحالي لا
   تُقرأ، فلا تُمحى قيمتُها بفراغ. */
/* ---- تفاعلاتُ تبويب الخطة ---- */
window.spDay = function (btn, day) {
  btn.classList.toggle("on");
  const box = btn.parentElement;
  const n = box ? box.querySelectorAll(".sp-day.on").length : 0;
  /* عدّادُ الأيام بعينه: القسمان معروضان معاً، و«أوّلُ sp-count» كان
     يقع على عدّاد الإجراءات فيكتب فيه «٣ أيام». */
  const c = document.getElementById("spDaysCount")
         || (box && box.closest(".sp-card") ? box.closest(".sp-card").querySelector(".sp-count") : null);
  if (c) c.textContent = n + " أيام";
};

window.spTog = function (btn, hiddenId) {
  btn.classList.toggle("on");
  const on = btn.classList.contains("on");
  const h = document.getElementById(hiddenId);
  if (h) h.value = on ? 1 : 0;
  /* الركنُ المطفأ تُطوى تفاصيلُه: حقولٌ لا أثرَ لها تُربك القارئ.
     والطيُّ لزرّ رأس البطاقة وحدَه (sp-plrow) — كان زرُّ التثبيت أو التلاوة
     في «أركان متفرّعة من الحفظ» يطوي بطاقةَ الحفظ كلَّها. */
  const card = btn.closest(".sp-plrow") ? btn.closest(".sp-card") : null;
  if (card) card.classList.toggle("sp-off", !on);
};

window.spDir = function (btn, hiddenId, value) {
  const box = btn.parentElement;
  if (box) box.querySelectorAll(".sp-segb").forEach(b => b.classList.remove("on"));
  btn.classList.add("on");
  const h = document.getElementById(hiddenId);
  if (h) h.value = value;

  /* الاتجاهُ يحكم ترتيبَ السور وسورةَ الابتداء معاً: «من الناس» يعرضها
     الناس ← الفلق ← … ← الفاتحة ويبدأ منها، و«من الفاتحة» بالعكس. */
  const sel = document.querySelector('select.sp-sura[data-dir="' + hiddenId + '"]');
  if (sel) {
    sel.dataset.cur = spDirKey(value) === "backward" ? "الناس" : "الفاتحة";
    spFillSurahs(sel.closest(".sp-page") || document);
  }
};

window.spNum = function (id, delta) {
  const el = document.getElementById(id);
  if (!el) return;
  el.value = Math.max(0, (Number(el.value) || 0) + delta);
};

/* =========================================================================
   خانةُ الآية لا تخرج عن عدد آيات سورتها
   -------------------------------------------------------------------------
   «لو في سورة عدد آياتها ١٠ يخلّيني أحدّد بين العشرة دول، مَينفعش أكتب ١١».

   العددُ من فهرس المصحف نفسِه: quran/surahs.json يحمل لكلّ سورةٍ {i,n,a,p}
   و a عددُ آياتها. فلا جدولَ ثانٍ يُكتب هنا ولا رقمَ محفور، ويصحُّ على
   السور كلِّها لا على مثال. وإن تأخّر الفهرسُ فلا تُقيَّد الخانةُ بالظنّ:
   تبقى كما هي حتى يصل.

   والخانةُ تبقى خانةً بزرّيها كما أَلِفتَها — إنّما لها حدٌّ أعلى الآن:
   الكتابةُ فوق العدد تُرَدُّ إلى آخر آيةٍ في السورة، و«+» لا يتجاوزها،
   و«−» لا ينزل دون الأولى. وتبديلُ السورة يُعيد الحدَّ ويَقصُر ما زاد.
   ========================================================================= */
/* (٧٢٩) عددُ آيات كلّ سورة — ثابتٌ منقولٌ من quran/surahs.json. كان ayahCountOf يُرجع صفراً
   قبل أن يُحمَّل جدولُ السور، فيعجز حدُّ المراجعة (revPriorSpan) عن معرفة آخر المحفوظ، فتُولَّد
   مراجعةٌ تبدأ من موضع الحفظ الجديد (ما لم يُحفظ بعد) في أوّل فتحٍ للصفحة. */
const AYAH_COUNTS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
function ayahCountOf(v) {
  const s = String(v == null ? "" : v).trim();
  if (!s) return 0;
  const from = (typeof SP_SURAHS !== "undefined" && SP_SURAHS) ? SP_SURAHS
             : (typeof QSURAHS !== "undefined" && QSURAHS) ? QSURAHS : null;
  if (!from || !from.length) {
    const k = Number(s);
    return (isFinite(k) && k >= 1 && k <= 114) ? AYAH_COUNTS[k - 1] : 0;
  }
  const n = Number(s);
  const rec = (isFinite(n) && n > 0)
    ? from.find(x => x && Number(x.i) === n)      /* قائمةٌ بأرقام السور */
    : from.find(x => x && String(x.n) === s);     /* قائمةٌ بأسماء السور */
  return rec ? (Number(rec.a) || 0) : 0;
}
window.ayahCountOf = ayahCountOf;

window.ayahCap = function (ayahId, suraId) {
  const el = document.getElementById(ayahId);
  if (!el) return;
  const sid = suraId || el.dataset.sura || "";
  const src = sid ? document.getElementById(sid) : null;
  let cnt = ayahCountOf(src ? src.value : "");
  if (!cnt) return;                /* الفهرسُ لم يصل: لا تُقيَّد بالظنّ */
  /* خانةٌ تعرض بعدّ صاحب النظام (ayahShow) حدُّها بذلك العدّ لا بعدّ
     المصحف: الفاتحةُ سبعٌ في المصحف وستٌّ في العرض، فلا يُسمح بسابعةٍ
     تُخزَّن ثامنةً لا وجودَ لها. */
  if (el.dataset && el.dataset.shown === "1") {
    cnt = ayahShow(Number(src ? src.value : 0) || 0, cnt) || cnt;
  }
  /* =======================================================================
     خانةُ «إلى» تبدأ بعد آية البداية لا عندها
     -----------------------------------------------------------------------
     «إذا أضفتُ حفظاً جديداً من آية واحد يجيبلي على طول ما بعد الآية اللي
     بدأتُ بيها؛ مينفعش أقول من آية ١ إلى آية ١ — يجيبلي في اختيارات
     «إلى» رقم ما بعد الواحد».

     فحدُّها الأدنى آيةُ الابتداء زائداً واحدة، ما دامت السورتان واحدة.
     فإن اختلفتا فالمدى يعبر السورةَ، وأوّلُها الآيةُ الأولى كما كان.
     وإن كانت البدايةُ آخرَ آيةٍ في سورتها فلا شيءَ بعدها فيها — يبقى
     الحدُّ عندها ولا يُدفع إلى رقمٍ لا وجودَ له.
     ======================================================================= */
  let lo = 1;
  const aft = el.dataset ? el.dataset.after : "";
  if (aft) {
    const fA = document.getElementById(aft);
    const fS = el.dataset.afterSura ? document.getElementById(el.dataset.afterSura) : null;
    const same = !fS || !src || String(fS.value) === String(src.value);
    if (same && fA) {
      const v = Number(fA.value) || 0;
      if (v > 0) lo = Math.min(cnt, v + 1);
    }
  }

  el.max = String(cnt);
  el.min = String(lo);
  const n = Number(el.value) || 0;
  const pick = n > cnt ? cnt : (n < lo ? lo : n);

  /* =======================================================================
     قائمةُ آياتٍ لا حقلٌ مفتوح
     -----------------------------------------------------------------------
     «إذا كانت السورة ٥٠ آية فالاختياراتُ لا تتعدّى ٥٠ — ميكونش فيها ٥١.
     وطبّق ده على كلّ السور».

     والحدُّ وحدَه لا يكفي: حقلُ الأرقام يقبل ما يُكتب فيه ثمّ يُرَدُّ،
     فيرى الكاتبُ ٥١ لحظةً. والقائمةُ لا تملك إلا ما فيها — فلا سبيلَ إلى
     رقمٍ لا وجودَ له أصلاً.

     والخياراتُ بين الحدّين: من آية الابتداء زائداً واحدة (في «إلى») إلى
     آخر آيةٍ في السورة. وتُعاد بناءً كلّما تبدّلت السورةُ أو البداية.
     وأرقامُها عربيةٌ كعُرف المشروع، وقيمتُها لاتينيةٌ كما يقرؤها الحفظ.
     ======================================================================= */
  if (el.tagName === "SELECT") {
    const want = String(pick);
    if (el.dataset.lo !== String(lo) || el.dataset.hi !== String(cnt) ||
        el.options.length !== (cnt - lo + 1)) {
      let html = "";
      for (let i = lo; i <= cnt; i++) {
        html += '<option value="' + i + '"' + (i === pick ? ' selected' : '') +
                '>' + toArabicDigits(i) + '</option>';
      }
      el.innerHTML = html;
      el.dataset.lo = String(lo); el.dataset.hi = String(cnt);
    }
    el.value = want;
    return;
  }

  if (n > cnt) el.value = String(cnt);
  else if (n < lo) el.value = String(lo);
};

/* =========================================================================
   المدى يُحسب من المقدار وموضعِ الابتداء
   -------------------------------------------------------------------------
   «أريد في تفاصيل الواجب أن أحدّد الواجب وجهاً أو نصفَ وجه؛ ولو حدّدتُ
   وجهاً من البقرة فتحديدُ الآيات يشوف الصفحةَ اللي حدّدتُها دي من آيةٍ
   إلى آية. ولو نصفَ وجهٍ وحدّدتُ من آية كذا تكون الآيةُ التي في نصف
   الوجه».

   فالمقدارُ صار يقود المدى: يُختار «وجه» أو «نصف وجه» (أو غيرُهما من
   كميّات المشروع)، فيُحسب موضعُ الانتهاء بمحرّك المصحف نفسِه (rangeEnd →
   Quran.advance) من موضع الابتداء — لا بتقديرٍ ولا بجدولٍ يُكتب هنا.

   ويبقى المدى داخلَ سورته كما استقرَّ في رقعة ٢٤٣: إن تجاوزها المقدارُ
   وقف عند آخر آيةٍ فيها.

   والعدُّ المعروضُ غيرُ المخزون: الابتداءُ يُقرأ من الشاشة بعدّ صاحب
   النظام فيُحوَّل بـ ayahStore قبل الحساب، ثمّ تُعاد النتيجةُ بـ ayahShow.
   ولا كتابةَ هنا: العرضُ يتغيّر، والحفظُ بزرّه كما كان.
   ========================================================================= */
/* =========================================================================
   calculateHomeworkEnd — نهايةُ الواجب من صفحات المصحف
   -------------------------------------------------------------------------
   دالّةٌ مركزيّةٌ واحدة، تُستعمل من نافذة تفاصيل الواجب ومن غيرها إن احتيج.

   مصدرُ البيانات: quran/pagemeta.json في المشروع نفسِه — ٦٠٤ صفحة، لكلّ
   صفحةٍ أوّلُ آيةٍ فيها وآخرُها {p, f:[سورة,آية], l:[سورة,آية]}. وهي طبعةُ
   مصحف المدينة النبويّة برواية حفصٍ عن عاصم، وعليها يقوم مصحفُ المشروع
   التفاعليُّ نفسُه (quran/pages/N.json لكلّ صفحة). فلا جدولَ ثانٍ يُنشأ
   ولا رقمَ يُخمَّن ولا متوسّطَ آياتٍ للصفحة.

   معنى «الوجه» ثابتٌ ومعلن: الوجهُ الأوّلُ ينتهي عند آخر آيةٍ في الصفحة
   التي تقع فيها آيةُ الابتداء — ولو بدأ من منتصفها — والثاني عند آخر
   الصفحة التالية، وهكذا. ومحرّكُ المشروع (Quran.advance بوحدة face) يفعل
   هذا بعينه: targetPage = صفحةُ البداية + (المقدار − ١).

   والكسرُ (نصفُ وجهٍ وربعُه) لا علامةَ له في المصحف، فيُقسَم بآيات الوجه:
   يُؤخذ مدى الوجه الكامل ثمّ يُمشى فيه بنسبة الكسر من آياته.

   وتعبر السورةَ إن عبرتها الصفحة: نهايةُ الصفحة قد تكون في سورةٍ تالية،
   فتُرجَع كما هي — سورةً وآيةً معاً.

   ولا تتجاوز آخرَ المصحف: ما بعد الصفحة ٦٠٤ يقف عند آخر آيةٍ في الناس.

   ترجع: {surah, ayah, page, fromPage} أو {error: "..."} إن نقصت البيانات.
   ========================================================================= */
window.calculateHomeworkEnd = function (startSurah, startAyah, amountInPages, mushafEdition, direction) {
  const s = Number(startSurah) || 0;
  const a = Number(startAyah) || 0;
  const n = Number(amountInPages) || 0;

  if (!(s >= 1 && s <= 114)) {
    return Promise.resolve({ error: "رقمُ السورة خارج المصحف: " + startSurah });
  }
  if (!(a >= 1)) {
    return Promise.resolve({ error: "رقمُ آية الابتداء غير صحيح: " + startAyah });
  }
  if (!(n > 0)) {
    return Promise.resolve({ error: "المقدار غير صحيح: " + amountInPages });
  }
  if (typeof Quran === "undefined" || !Quran.locate || !Quran.page) {
    return Promise.resolve({ error: "بياناتُ المصحف لم تُحمَّل بعد" });
  }
  /* طبعةٌ واحدةٌ في المشروع: ما في quran/. وأيُّ اسمٍ آخرَ يُعلَن ولا يُخمَّن */
  if (mushafEdition && String(mushafEdition) !== "madinah-hafs") {
    return Promise.resolve({ error: "طبعةٌ غيرُ متوفّرة في المشروع: " + mushafEdition });
  }

  return Promise.resolve(Quran.ayahCount(s)).then(function (cnt) {
    if (cnt && a > Number(cnt)) {
      return { error: "الآيةُ " + a + " خارجَ سورةِ " + s + " (آياتُها " + cnt + ")" };
    }
    /* locate وعدٌ لا قيمةٌ — جدولُ المواضع يُجلب عند الحاجة */
    return Promise.resolve(Quran.locate(s, a)).then(function (from) {
      if (!from || !from.page) return { error: "تعذّر تحديدُ صفحة الآية" };

      const P = Number(from.page);

      /* ---------------------------------------------------------------
         المقدارُ يُقاس بأسطر المصحف — المسلكُ نفسُه الذي في rangeEnd
         ---------------------------------------------------------------
         «اخترتُ نصفَ وجهٍ فأعطاني ثلاثةَ أسطر، والمفترَضُ بين ستّةٍ
          وثمانيةٍ على حسب نهاية الآية».

         فلا قياسَ بعدد الآيات: الآياتُ متفاوتةُ الطول، وثلاثةَ عشرَ
         سطراً من أوّل مريم فيها إحدى عشرةَ آية، ومثلُها من أوّل البقرة
         فيها خمس. والحافظُ يرى الورقةَ أسطراً.

         ووجهٌ كاملٌ من رأس الصفحة يبقى بـ pagemeta حرفاً بحرف، كما في
         rangeEnd — فلا يتبدّل مدًى راجعتَه.
         --------------------------------------------------------------- */
      /* الاتجاهُ اختياريٌّ: ما لم يُمرَّر فتصاعديٌّ كما كان */
      const dir = (typeof direction === "undefined" || !direction)
        ? "forward" : dirOf(direction);
      return Promise.resolve(rangeEnd(s, a, n, "وجه", dir)).then(function (end) {
        if (!end || !end.surah) {
          return { error: "تعذّر حسابُ نهاية الواجب — بياناتُ أسطر المصحف لم تُحمَّل" };
        }
        let eS = Number(end.surah), eA = Number(end.ayah) || 1;
        /* لا يتجاوز آخرَ المصحف */
        if (eS > 114) { eS = 114; eA = 6; }
        return Promise.resolve(end.page ? end.page : Quran.locate(eS, eA))
          .then(function (pg) {
            const pNum = typeof pg === "number" ? pg : ((pg && pg.page) || 0);
            return { surah: eS, ayah: eA, page: pNum, fromPage: P };
          });
      });
    });
  }).catch(function (e) {
    return { error: "عطبٌ في حساب نهاية الواجب: " + ((e && e.message) || e) };
  });
};

/* =========================================================================
   (٧٤٤) «في الخارج من الإخلاص ١ إلى الإخلاص ٣، وعندما أدخل على الطالب تتغيّر»
   -------------------------------------------------------------------------
   بطاقةُ الواجب تعرض المدى بعد قصّه عند حدّ الحفظ (asgCapToHifz)، أمّا
   صحيفةُ التفاصيل فكانت تُعيد حسابَ «إلى» من المقدار وحدَه عند الفتح، فتعبر
   ما لم يُحفظ (الإخلاص ١ ← العاديات ٢). فصار:
   • المدى المقصوصُ يُوسَم يدويّاً عند الفتح كالمُعدَّل — يُعرض كما في البطاقة؛
   • وكلُّ إعادةِ حسابٍ (تبديل «من» أو الاتجاه) تمرّ بالقصّ نفسِه.
   ========================================================================= */
function tsdCappedShown(a) {
  if (!a) return false;
  if (a.capped) return true;
  return /^وقف (عند حدّ الحفظ|قبل التثبيت)/.test(String(a.note || ""));
}
function tsdCapEnd(r, fS, fA, dir) {
  const a = window.__tsdA;
  if (!r || r.error || !a || typeof asgCapToHifz !== "function") return r;
  if (String(a.kind || "").replace("_makeup", "") !== "rev") return r;
  const probe = Object.assign({}, a, { fromS: fS, fromA: fA, direction: dir });
  delete probe.capped; delete probe.note;
  return Promise.resolve(asgCapToHifz(probe, { surah: r.surah, ayah: r.ayah }))
    .then(function (e) {
      if (!e || !e.surah) return r;
      return Object.assign({}, r, { surah: Number(e.surah), ayah: Number(e.ayah) || 1 });
    })
    .catch(function (err) {
      console.warn("tsdCapEnd: تعذّر قصُّ المدى عند حدّ الحفظ", err);
      return r;
    });
}

window.tsdQtyRange = function (force) {
  const fSel = document.getElementById("tsd_fS");
  const fAEl = document.getElementById("tsd_fA");
  const qEl  = document.getElementById("tsd_qty");
  const tSel = document.getElementById("tsd_tS");
  const tAEl = document.getElementById("tsd_tA");
  if (!fSel || !fAEl || !qEl || !tSel || !tAEl) return;

  /* «لا تمسح تعديلات المستخدم دون سبب»: من حرّر «إلى» بيده يبقى تحريرُه
     حتى يُبدّل سورةَ الابتداء أو آيتَه أو المقدار — فتُستأنف الحسبة. */
  if (!force && tAEl.dataset && tAEl.dataset.manual === "1") return;

  const fS = Number(fSel.value) || 0;
  const shown = Number(fAEl.value) || 0;
  const q = Number(qEl.value) || 0;
  if (!fS || !shown || !(q > 0)) return;

  const fA = ayahStore(fS, shown);
  /* واتجاهُ هذه الصحيفة: من زرِّها إن وُجد، وإلّا فتصاعديٌّ كما كان */
  const dEl = document.getElementById("tsd_dir");
  const dir = dEl && dEl.value ? dirOf(dEl.value) : "forward";

  window.calculateHomeworkEnd(fS, fA, q, "madinah-hafs", dir).then(function (r) {
    return tsdCapEnd(r, fS, fA, dir);
  }).then(function (r) {
    if (!r || r.error) {
      /* «أظهر خطأً واضحاً إن نقصت البيانات، بدل نهايةٍ خاطئة» */
      if (r && r.error) showToast(r.error, "warn");
      return;
    }
    /* النهايةُ سورةً وآيةً معاً — وقد تقع في سورةٍ تالية إن عبرتها الصفحة */
    tSel.value = String(r.surah);
    /* وهذا حدثُ النظامِ لا حدثُ يدٍ: يُعلَم لئلّا يُوسَم تعديلاً للمعلّم */
    window.__tsdSys = 1;
    try { tSel.dispatchEvent(new Event("change", { bubbles: true })); }
    finally { window.__tsdSys = 0; }
    const want = ayahShow(r.surah, r.ayah);
    window.ayahCap("tsd_tA");
    tAEl.value = String(want);
    window.ayahCap("tsd_tA");
    if (tAEl.dataset) tAEl.dataset.manual = "";
    /* ومهما حسب المقدارُ: المنتهى لا يقف عند الابتداء — يعبر السورة */
    try { window.tsdEndMin(); } catch (e) { softFail("tsdQtyRange", e); }
  }).catch(function () {});
};

/* =========================================================================
   زرُّ الاتجاه في صحيفة الواجب
   -------------------------------------------------------------------------
   يُبدّل اتجاهَ هذا الواجب وحدَه، ويُعيد حسابَ «إلى» في الحال — فالمدى
   يُقاس من المقدار والاتجاه وموضع الابتداء معاً. ولا يُكتب في السجلّ حتى
   تُضغط «حفظ التعديلات»، ولا تُمسُّ خطةُ الطالب ولا واجباتُه الأخرى.
   ========================================================================= */
window.tsdDirSet = function (btn, val) {
  const box = document.getElementById("tsd_dirseg");
  const inp = document.getElementById("tsd_dir");
  if (!box || !inp) return;
  if (typeof window.tsdTouch === "function") window.tsdTouch();
  Array.prototype.forEach.call(box.querySelectorAll(".tsd-dirb"), function (b) {
    b.classList.remove("on");
  });
  if (btn && btn.classList) btn.classList.add("on");
  inp.value = spDirKey(val);
  /* والصحيفةُ تحمل الاتجاهَ في بياناتها — منها يقرؤه الحاسب */
  const sheet = box.closest(".tsd-sheet");
  if (sheet && sheet.dataset) sheet.dataset.dir = inp.value;
  if (typeof window.tsdQtyRange === "function") window.tsdQtyRange(1);
};

/* =========================================================================
   «إلى» لا تقف عند «من» — تعبر السورة
   -------------------------------------------------------------------------
   «إذا بدأت من آية ٧٥ يبدأ في الخانة التي تحت ما بعد الآية ٧٥، يعني من
   آية ٧٦ وهكذا».

   وحدُّ ayahCap الأدنى لخانة «إلى» هو آيةُ الابتداء زائداً واحدة ما دامت
   السورةُ واحدة — فإن كان الابتداءُ آخرَ آيةٍ في سورتها (الأنفال ٧٥)
   انكمش الحدُّ إلى الآية نفسِها، فيُقرأ المدى «من الأنفال ٧٥ إلى الأنفال
   ٧٥»: واجبٌ بآيةٍ واحدةٍ لا معنى له.

   فيُدفع المنتهى إلى الموضع الذي يلي الابتداءَ فعلاً بـ stepFrom — وهي
   تعبر السورةَ (الأنفال ٧٥ ← التوبة ١) وتحترم الاتجاه. ولا تُنادى إلّا
   إن كان المنتهى عند الابتداء أو قبله: فمدًى صحيحٌ لا يُمَسّ.

   والكتابةُ هنا كتابةُ نظامٍ لا يدِ معلّمٍ، فتُحاط بـ __tsdSys لئلّا
   تُوسَم تعديلاً. ولا تُكتب في السجلّ: الحفظُ بزرّه كما كان.
   ========================================================================= */
window.tsdEndMin = function () {
  const fS = document.getElementById("tsd_fS");
  const fA = document.getElementById("tsd_fA");
  const tS = document.getElementById("tsd_tS");
  const tA = document.getElementById("tsd_tA");
  if (!fS || !fA || !tS || !tA) return;

  const fs = Number(fS.value) || 0, fav = Number(fA.value) || 0;
  const ts = Number(tS.value) || 0, tav = Number(tA.value) || 0;
  if (!fs || !fav || !ts) return;

  /* المقارنةُ بعدّ المصحف لا بعدّ العرض: الفاتحةُ تفترق بينهما */
  const st = ayahStore;
  const sh = ayahShow;
  const faS = st(fs, fav), taS = st(ts, tav);

  const dEl = document.getElementById("tsd_dir");
  const dir = dirOf(dEl && dEl.value ? dEl.value : "forward");

  /* التنازليُّ خارجَ هذه الدالّة عمداً: حدُّ ayahCap الأدنى لخانة «إلى»
     مبنيٌّ على التصاعد (آيةُ الابتداء زائداً واحدة) — وهو يبني خياراتِ
     القائمة بين ذلك الحدّ وآخر السورة. فدفعُ المنتهى إلى ما قبل الابتداء
     يصطدم بخياراتٍ لا تحويه، فتُردّ القيمةُ إلى الحدّ. وإصلاحُ ذلك يمسّ
     ayahCap وكلَّ ما يستعملها — ولم يُطلب. فيبقى التنازليُّ على ما كان
     يفعله محرّكُ المدى، ولا تُغيَّر له حسبة. */
  if (dir === "backward") return;

  /* أمامَ الابتداء فعلاً؟ */
  if (ts > fs || (ts === fs && taS > faS)) return;

  
  const nx = stepFrom(fs, faS, dir);
  if (!nx || !(Number(nx.s) > 0) || !(Number(nx.a) > 0)) return;
  /* بلغ طرفَ المصحف فلا موضعَ بعده: يُترك كما هو ولا يُفتعل */
  if (Number(nx.s) === fs && Number(nx.a) === faS) return;

  window.__tsdSys = 1;
  try {
    if (String(tS.value) !== String(nx.s)) {
      tS.value = String(nx.s);
      tS.dispatchEvent(new Event("change", { bubbles: true }));
    }
    window.ayahCap("tsd_tA");
    tA.value = String(sh(Number(nx.s), Number(nx.a)) || 1);
    window.ayahCap("tsd_tA");
    tA.dispatchEvent(new Event("change", { bubbles: true }));
  } finally { window.__tsdSys = 0; }
};

/* تحريرٌ يدويٌّ لـ«إلى» يُوسَم فيُحترم حتى تتبدّل مدخلاتُ الحساب */
window.tsdToManual = function () {
  const el = document.getElementById("tsd_tA");
  if (el && el.dataset) el.dataset.manual = "1";
};

/* بعد ملء قائمة السور: كلُّ خانةِ آيةٍ تأخذ حدَّ سورتها */
window.ayahCapAll = function (root) {
  const box = root || document;
  /* القائمةُ والحقلُ سواءٌ: كلُّ ما وُسم بسورته */
  Array.prototype.forEach.call(box.querySelectorAll("[data-sura]"),
    function (e) { if (e.id) window.ayahCap(e.id); });
};

window.spAyah = function (pfx, delta) {
  window.spNum(pfx + "Ayah", delta);
  window.ayahCap(pfx + "Ayah", pfx + "Sura");
};

/* قائمةُ السور تُملأ من ملفّ المصحف بعد الرسم: مئةٌ وأربعَ عشرةَ سورةً
   لا تُكتب في الكود، والملفُّ موجودٌ في /quran ويُحمَّل مرّةً ويُخزَّن. */
function spFillSurahs(root) {
  const sels = (root || document).querySelectorAll("select.sp-sura");
  if (!sels.length || !window.Quran || typeof Quran.surahs !== "function") return;
  Quran.surahs().then(function (list) {
    /* ملفُّ الفهرس يحمل {i,n,a,p} — وكان يُقرأ x.name فيعود undefined،
       فيسقط على String(x) = "[object Object]" مئةً وأربعَ عشرةَ مرة. */
    SP_SURAHS = (list || []).filter(x => x && x.i && x.n);
    let names = (list || []).map(x => (x && (x.n || x.name || x.nameAr)) || "").filter(Boolean);
    if (!names.length) return;
    sels.forEach(function (sel) {
      /* الترتيبُ يتبع الاتجاه: «من الناس» يعرضها معكوسةً كما يمضي التسميع */
      const dirEl = sel.dataset.dir ? document.getElementById(sel.dataset.dir) : null;
      const back = dirEl && String(dirEl.value || "").indexOf("الناس") > -1;
      const list2 = back ? names.slice().reverse() : names;
      /* رقمُ سورة الابتداء من سجلّ المحرّك يعلو الاسمَ المكتوب في الوسم */
      const bySidx = sel.dataset.sidx
        ? ((SP_SURAHS || []).find(x => Number(x.i) === Number(sel.dataset.sidx)) || {}).n : "";
      const cur = bySidx || sel.dataset.cur || sel.value || list2[0];
      /* مرّةً واحدة: بعدها يحكم ما يختاره المستخدم (data-cur) لا سجلُّ المحرّك */
      if (bySidx) { sel.dataset.cur = bySidx; delete sel.dataset.sidx; }
      sel.innerHTML = list2.map(n =>
        '<option' + (n === cur ? ' selected' : '') + '>' + esc(n) + '</option>').join("");
    });
    /* الفهرسُ وصل: كلُّ خانةِ آيةٍ تأخذ حدَّ سورتها الآن */
    try { window.ayahCapAll(root || document); } catch (e) { softFail("spFillSurahs", e); }
  }).catch(function () {});
}

/* فهرسُ السور للبحث عن رقم سورة الابتداء — يُملأ مع قائمة السور */
let SP_SURAHS = null;

/* من طُلب له الفهرسُ مرّةً فلا يُطلب له ثانية — حرزٌ من دورةٍ لا تنتهي */
const SP_SURA_RETRY = {};

function spSurahIdx(name) {
  const n = String(name || "").trim();
  if (!n) return 0;
  /* =======================================================================
     الفهرسُ الاحتياطيّ — وإلّا ضاعت سورةُ الابتداء بلا خبر
     -----------------------------------------------------------------------
     SP_SURAHS لا تُملأ إلا من spFillSurahs، وهي تنصرف إن لم تكن قوائمُ
     السور مرسومةً في الصفحة، وتملؤها بعد ردِّ الشبكة. فمن حفظ بطاقةَ
     الطالب قبل ذلك عادت هذه الدالّةُ صفراً، فلم يُكتب hifzFromS ولا
     revFromS، فخلت الخطةُ من موضعها ولم يظهر للمعلّم ولا للطالب شيء —
     بلا رسالةِ خطأ. والفهرسُ العامُّ QSURAHS حاضرٌ متى حُمّل من أيّ شاشة،
     فيُسأل عند غياب الأوّل.
     ======================================================================= */
  const hit = Array.isArray(SP_SURAHS) ? SP_SURAHS.find(x => String(x.n) === n) : null;
  if (hit) return Number(hit.i);
  if (typeof QSURAHS !== "undefined" && Array.isArray(QSURAHS)) {
    const q = QSURAHS.find(x => String(x.n) === n);
    if (q) return Number(q.i);
  }
  return 0;
}

/* =========================================================================
   خطةُ الطالب الفعلية — لا خطةٌ ثانيةٌ بجوارها
   -------------------------------------------------------------------------
   بطاقةُ الطالب كانت تكتب اتجاهَها وسورةَ ابتدائها في student.plan وحدَه،
   ولا يقرؤه المحرّك: يولّد الواجبَ من سجلّ plans (direction و hifzFromS).
   فالمعلّم يختار «من الناس» فلا يتغيّر شيء، ويختار سورةَ ابتداءٍ فلا تُقرأ.

   يُكتب المختارُ هنا في سجلّ الخطة نفسِه، فيسري على التسميع اليوميّ وعلى
   الانتقال إلى السورة التالية. ولا تُنشأ خطةٌ لمن سُجّل للتحضير وحده.
   ========================================================================= */
/* (D10) opts.keys: حقولُ البطاقة التي عُدّلت فعلاً (المحرّرُ الجماعيّ). الموضعُ لا يُكتب من
   البطاقة إلّا إن كان منها — كان تعديلُ المقدار وحدَه يُرجع موضعَ الحفظ إلى ما في البطاقة
   القديم (٥:١٠ ← ١:١) بعد أن قدّمه المحرّك. وبلا opts يبقى كما كان (حفظُ البطاقة نفسِها) */
function spSyncEnginePlan(st, opts) {
  const _only = opts && Array.isArray(opts.keys) ? opts.keys.map(String) : null;
  const _may = k => !_only || _only.indexOf(k) > -1;
  if (!st || st.attOnly) return null;
  const p = st.plan || {};
  let rec = planOfStudent(st);

  if (!rec) {
    if (!Array.isArray(DB.plans)) DB.plans = [];
    rec = { id: "pl" + Date.now(), studentId: String(st.id), student: st.name || "",
            /* من ملفّ الطالب لا من الشاشة المفتوحة */
            complexId: st.complexId || "", mosqueId: st.mosqueId || "",
            circle: st.circle || "", delays: 0, status: "نشطة" };
    DB.plans.push(rec);
  }

  rec.student = st.name || rec.student;
  /* (٦٤٨) يومُ دخول البرنامج: منه تُعدّ دروسُ التثبيت (fixRangeFor) — فلا تثبيتَ لمنقولٍ حتى يُتمّ
     فيه عددَ الدروس المحدَّد */
  if (st.program && rec.program && String(rec.program) !== String(st.program)) rec.programSince = todayISO();
  if (st.program) rec.program = st.program;
  if (st.levelId) rec.levelId = st.levelId;
  if (st.level)   rec.level = st.level;
  const pg = (cur("programs") || []).concat(sysPrograms())
    .find(x => String(x.name) === String(st.program));
  if (pg) rec.programId = pg.id;

  /* اتجاهُ الحفظ اختيارُ المعلّم لهذا الطالب: يعلو افتراضَ البرنامج */
  if (p.hifzDir) { rec.direction = spDirKey(p.hifzDir); rec.dirSet = true; }
  if (p.revDir)  { rec.revDirection = spDirKey(p.revDir); }

  /* =======================================================================
     «أريد أن تُطبَّق الخطةُ على الطالب كما هي في الخطة بالضبط»
     -----------------------------------------------------------------------
     المحرّكُ كان يقدّم ما سُمِّع على موضع الخطة دائماً — وهو حقٌّ في سياقٍ
     ماضٍ، لكنّه يجعل تعديلَ الإدارة للموضع بلا أثر: تكتب «البقرة ١» فيبقى
     الطالبُ حيث انتهى.

     فيُوسَم وقتُ تغيير الموضع. والقاعدةُ: **الأحدثُ هو القول** — كما هي
     قاعدةُ تعديل المعلّم مع التسميع سواءً بسواء. فإن كتبتَ موضعاً بعد آخر
     تسميعٍ ابتدأ منه، وإن سمّع بعد كتابتك مضى من حيث انتهى.

     والوسمُ لا يقع إلّا إن تغيّر الموضعُ فعلاً: حفظُ الخطة لتبديل مقدارٍ
     أو يومٍ لا يُرجِع الطالبَ إلى الوراء. */
  /* =======================================================================
     فهرسُ السور قد لا يكون وصل وقتَ الحفظ — ولا يُصمَت على ضياع السورة
     -----------------------------------------------------------------------
     spSurahIdx تقرأ SP_SURAHS (تملؤها spFillSurahs بعد ردِّ الشبكة) ثمّ
     QSURAHS (يملؤها reciteLoadSurahs). وكلاهما null عند أوّل فتحةٍ لصحيفة
     الخطة، فمن حفظ قبل وصول أحدِهما عادت الدالّةُ صفراً فسقط شرطُ
     `if (hs)` بلا خبر: بقي hifzFromS على قيمته القديمة (الفاتحة) وبطاقةُ
     الطالب تقول «الناس». وهو بعينه ما ظهر في بيانات صاحب النظام:
     st.plan.hifzSura = 'الناس' و plans.hifzFromS = 1 — والمقدارُ مترجَمٌ
     صحيحاً لأنّه لا يسأل فهرساً.

     فيُطلب الفهرسُ من مصدره (Quran.surahs — ملفُّ المصحف نفسُه، لا جدولُ
     أسماءٍ يُكتب في الكود)، ويُعاد الجسرُ مرّةً واحدةً حين يصل. والكتابةُ
     الأولى تمضي كما كانت فلا يتعطّل حفظٌ ولا يُحجب، والثانيةُ تصحّح الموضع.
     ======================================================================= */
  if ((p.hifzSura && !spSurahIdx(p.hifzSura)) ||
      (p.revSura && !spSurahIdx(p.revSura))) {
    const _k = String(st.id);
    if (!SP_SURA_RETRY[_k] && window.Quran && typeof Quran.surahs === "function") {
      SP_SURA_RETRY[_k] = 1;
      Quran.surahs().then(function (list) {
        const _l = (list || []).filter(x => x && x.i && x.n);
        if (!_l.length) return;
        SP_SURAHS = _l;
        /* ولا يُعاد الجسرُ إلّا إن صار للاسم رقمٌ — وإلّا فالاسمُ ليس سورة */
        if (spSurahIdx(p.hifzSura) || spSurahIdx(p.revSura)) spSyncEnginePlan(st, opts);
      }).catch(function () { delete SP_SURA_RETRY[_k]; });
    }
  }

  const hs = (_may("hifzSura") || _may("hifzAyah")) ? spSurahIdx(p.hifzSura) : 0;
  if (hs) {
    const _hA = Math.max(1, Number(p.hifzAyah) || 1);
    if (Number(rec.hifzFromS) !== hs || Number(rec.hifzFromA) !== _hA) {
      rec.hifzPosTs = Date.now();
    }
    rec.hifzFromS = hs; rec.hifzFromA = _hA;
  }
  /* تلاوةُ الدرس الجديد: وسمٌ على الخطة يقرؤه المولّد */
  if (p.tilOn !== undefined) rec.tilNew = p.tilOn === true;

  const rs = (_may("revSura") || _may("revAyah")) ? spSurahIdx(p.revSura) : 0;
  if (rs) {
    const _rA = Math.max(1, Number(p.revAyah) || 1);
    if (Number(rec.revFromS) !== rs || Number(rec.revFromA) !== _rA) {
      rec.revPosTs = Date.now();
    }
    rec.revFromS = rs; rec.revFromA = _rA;
  }

  /* =======================================================================
     المقدارُ يُترجَم كذلك — «أريد الخطة أن تكون متوافقة في موقع الإدارة
     والمعلّم والطالب»
     -----------------------------------------------------------------------
     كانت البطاقةُ عند الإدارة والمعلّم تقول «نصف وجه»، وصفحةُ الطالب «تقدّم
     خطتي» تقول «١ وجه» أو «—»، والمحرّكُ يولّد مقداراً ثالثاً. لأنّ هذه
     الدالّةَ كانت تترجم الاتجاهَ والموضعَ ولا تترجم المقدار، فبقي مقدارُ
     البطاقة في st.plan وحدَه لا يراه أحدٌ غيرُها.

     فتُكتب ثلاثُ صورٍ للمقدار الواحد، كلٌّ لقارئها، ولا يُحذف حقلٌ قائم:
       • amount / unit  رقماً ووحدةً — صورةُ السجلّ القديمة التي تقرؤها
         شاشاتُ الإدارة و modalDuty عدداً (Number(draft.amount)).
       • amountText     نصُّ البطاقة كما اختاره المعلّم — ليقرأه الطالبُ
         بلفظه لا بكسرٍ عشريّ.
       • hifzQtyNum / revQtyNum  للمحرّك: لا يُكتبان إلا من بطاقةٍ ضُبطت،
         فخططُ الطلاب القديمةُ تمضي بما كانت عليه ولا يتبدّل لها مقدار.
     ======================================================================= */
  const qn = t => (typeof PLAN_QTY_NUM !== "undefined" && PLAN_QTY_NUM)
    ? Number(PLAN_QTY_NUM[String(t || "")]) || 0 : 0;

  if (p.hifzQty) {
    const n = qn(p.hifzQty);
    rec.amountText = String(p.hifzQty);
    if (n > 0) { rec.hifzQtyNum = n; rec.amount = String(n); rec.unit = "وجه"; }
  }
  if (p.revQty) {
    const n = qn(p.revQty);
    rec.rAmountText = String(p.revQty);
    if (n > 0) { rec.revQtyNum = n; rec.rAmount = String(n); rec.rUnit = "وجه"; }
  }

  /* واجبُ السرد من بطاقة الطالب إلى خطته — يقرؤه المحرّك (sardDutyOf) */
  if (p.sardFromSura && p.sardToSura) {
    const sfS = spSurahIdx(p.sardFromSura), stS = spSurahIdx(p.sardToSura);
    if (sfS && stS) {
      const sfA = Math.max(1, Number(p.sardFromAyah) || 1), stA = Math.max(1, Number(p.sardToAyah) || 1);
      const changed = rec.sardFromS !== sfS || rec.sardFromA !== sfA || rec.sardToS !== stS || rec.sardToA !== stA;
      /* (٦٤٥) بعد أوّل جلسة: بدايةٌ غيرُ البداية القادمة إرجاعٌ صريحٌ للطالب — يُوسَم وقتُه فتعلو
         المتابعةَ من حيث وقف (sardStart). وتركُ «من» كما عُرضت لا يُوسَم */
      if (!SP_SARD_PENDING && sardLast(st.id)) {
        const _nx = sardStart(st.id, sardDirOfPlan(rec));
        if (_nx && (Number(_nx.s) !== sfS || Math.max(1, Number(_nx.a) || 1) !== sfA)) rec.sardPosTs = Date.now();
      }
      rec.sardFromS = sfS; rec.sardFromA = sfA;
      rec.sardToS = stS;   rec.sardToA = stA;
      rec.sardDir = spDirKey(p.sardDir) === "forward" ? "forward" : "backward";
      /* مقدارُ الواجب بالأوجه من محرّك المصحف — يلحق حين يُحسب */
      if ((changed || !rec.sardQty) && window.Quran && typeof Quran.measure === "function") {
        const lo = (sfS < stS || (sfS === stS && sfA <= stA)) ? [sfS, sfA, stS, stA] : [stS, stA, sfS, sfA];
        Quran.measure(lo[0], lo[1], lo[2], lo[3]).then(function (m) {
          if (m && Number(m.faces) > 0 && rec.sardFromS === sfS && rec.sardToS === stS) {
            rec.sardQty = Number(m.faces); persistSet("plans", rec);
          }
        }).catch(function () {});
      }
    }
  }

  persistSet("plans", rec);
  return rec;
}

/* =========================================================================
   بطاقةُ الطالب — الإجراءات المسجَّلة · الخطة الفعلية · البرنامج والمستوى
   -------------------------------------------------------------------------
   ثلاثةُ أقسامٍ تقرأ من الأنظمة القائمة ولا تُنشئ لها نظيراً:
     • الإجراءات من procLog و sysAlerts (نظام التنبيهات والإجراءات التدرّجية).
     • الخطة من سجلّ plans ومن واجبات اليوم — لا من student.plan وحدَه.
     • البرامج والمستويات من programsForPick و levels.
   ========================================================================= */

/* ---- الإجراءات المسجَّلة على هذا الطالب وحدَه ---- */
/* بطاقةٌ تعطبُ لا تُسقط البطاقةَ كلَّها: يُعلَن عطبُها في مكانها وبتنبيه،
   وسائرُ الأقسام تُرسم. كان الخطأُ قبلَها يمنع فتحَ البطاقة أصلاً. */
function spSafe(fn, name) {
  try { return fn(); }
  catch (e) {
    try { showToast("تعذّر فتح التبويب: " + ((e && e.message) || e), "warn"); } catch (e2) { softFail("spSafe", e2); }
    try { console.error("panelStudent/" + name + ":", e); } catch (e2) { softFail("spSafe", e2); }
    return `<section class="sp-card sp-wide2">
      <div class="sp-cardhead">${ic("alert", 17)}
        <div><h3>${esc(name)}</h3><p>تعذّر عرضُ هذا القسم</p></div></div>
      ${noteCard("حدث عطبٌ أثناء بناء هذا القسم: " + esc(String((e && e.message) || e)))}
    </section>`;
  }
}

function spProcCard(s) {
  const sid = String(s.id);
  const rows = (cur("procLog") || [])
    .filter(x => x && String(x.studentId) === sid)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const open = (cur("sysAlerts") || [])
    .filter(a => a && String(a.studentId) === sid && a.status === "open");

  const trackAr = t => t === "edu" ? "تعليمي" : t === "adm" ? "إداري" : "—";
  const dt = ts => { try { return new Date(ts).toLocaleDateString("ar-EG"); } catch (e) { return ""; } };

  const body = rows.length
    ? `<div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
        <thead><tr><th>التاريخ</th><th>المسار</th><th>الإجراء</th><th>السبب</th><th>بواسطة</th></tr></thead>
        <tbody>${rows.map(x => `<tr>
          <td class="pt-num" style="font-size:12px">${esc(dt(x.ts))}</td>
          <td>${esc(trackAr(x.track))}</td>
          <td><strong>${toArabicDigits(Number(x.step) || 0)}. ${esc(x.title || "—")}</strong>${
            x.note ? `<div class="muted" style="font-size:11.5px">${esc(x.note)}</div>` : ""}</td>
          <td class="muted" style="font-size:12px">${esc(x.reason || "—")}</td>
          <td class="muted" style="font-size:12px">${esc(x.by || "—")}</td>
        </tr>`).join("")}</tbody></table></div></div>`
    : `<div class="muted" style="padding:16px;text-align:center">لا إجراءات مسجَّلة على هذا الطالب.</div>`;

  return `<section class="sp-card sp-wide2">
    <div class="sp-cardhead">${ic("flag", 17)}
      <div><h3>الإجراءات المسجَّلة على الطالب</h3>
        <p>ما اتُّخذ معه من إجراءاتٍ تعليميةٍ وإدارية</p></div>
      <span class="sp-count">${toArabicDigits(rows.length)}</span></div>
    ${open.length ? noteCard(`<strong>${toArabicDigits(open.length)}</strong> تنبيهاً مفتوحاً لم يُتَّخذ فيه إجراءٌ بعد: ` +
      esc(open.map(a => a.title).join(" · "))) : ""}
    ${body}
  </section>`;
}

/* ---- الخطة الفعلية للطالب: من سجلّ الخطة وواجبات اليوم ---- */
function spPlanLiveCard(s) {
  const rec = planOfStudent(s);
  if (s.attOnly) {
    return `<section class="sp-card sp-wide2">
      <div class="sp-cardhead">${ic("book", 17)}
        <div><h3>خطة الطالب الحالية</h3><p>وضعُ الطالب: تحضير فقط</p></div></div>
      <div class="muted" style="padding:16px;text-align:center">
        هذا الطالب مسجَّلٌ للتحضير وحدَه — لا خطةَ تسميعٍ له.</div></section>`;
  }
  if (!rec) {
    return `<section class="sp-card sp-wide2">
      <div class="sp-cardhead">${ic("book", 17)}
        <div><h3>خطة الطالب الحالية</h3><p>لا خطةَ مرتبطةً بهذا الطالب بعد</p></div></div>
      ${noteCard(`لم تُنشأ خطةٌ لهذا الطالب. اختر له البرنامج والمستوى ثم احفظ إعدادات
        الحفظ والمراجعة أدناه — تُنشأ خطتُه ويبدأ توليدُ واجباته اليومية.`)}</section>`;
  }

  const surah = i => (surahName(i)) || (i ? "سورة " + toArabicDigits(i) : "—");
  const pos = typeof nextHifzFrom === "function" ? nextHifzFrom(rec) : null;
  const lp = levelProgress(rec);
  const tally = planTally(rec);
  const dirAr = dirOf(rec.direction) === "backward" ? "من الناس" : "من الفاتحة";

  /* واجباتُ اليوم كما يراها المحرّك — بلا كتابةٍ في قاعدة البيانات */
  let duties = [];
  try { duties = generateAssignments(s.id, todayISO()) || []; } catch (e) { duties = []; }
  const stAr = { done: "أُنجز", pending: "معلَّق", failed: "لم يجتز", missed: "فات", excused: "معذور" };
  const stCls = { done: "on", pending: "", failed: "off", missed: "off", excused: "" };

  const dutyRows = duties.length
    ? duties.map(a => `<tr>
        <td><strong>${esc(a.kindName || a.kind)}</strong></td>
        <td class="muted" style="font-size:12px">${a.fromS
          ? esc(surah(a.fromS)) + " " +
            toArabicDigits(asgAyahShown(a.fromS, a.fromA || 1, true)) +
            (a.toS ? " — " + esc(surah(a.toS)) + " " +
                     toArabicDigits(asgAyahShown(a.toS, a.toA || 1)) : "")
          : "—"}</td>
        <td class="pt-num">${toArabicDigits(a.qty || 0)} ${esc(a.unit || "وجه")}</td>
        <td><span class="pt-badge ${stCls[a.status] || ""}">${esc(stAr[a.status] || a.status || "—")}</span>${
          Number(a.doneQty) ? ` <span class="muted" style="font-size:11px">سُمّع ${toArabicDigits(a.doneQty)}</span>` : ""}</td>
      </tr>`).join("")
    : `<tr><td colspan="4" class="muted" style="text-align:center;padding:14px">
        لا واجبَ اليوم — إمّا ليس يومَ دوامه أو الخطة موقوفة.</td></tr>`;

  const kv = (k, v) => `<div class="sp-field"><label>${esc(k)}</label>
    <div class="sp-ro">${v == null || v === "" ? "—" : v}</div></div>`;

  return `<section class="sp-card sp-wide2">
    <div class="sp-cardhead">${ic("book", 17)}
      <div><h3>خطة الطالب الحالية</h3>
        <p>الخطة المرتبطة بهذا الطالب — تتحدّث مع تسميعه اليومي</p></div>
      ${rec.status ? `<span class="sp-count">${esc(rec.status)}</span>` : ""}</div>
    <div class="sp-grid">
      ${kv("البرنامج", esc(rec.program || s.program || "—"))}
      ${kv("المستوى", esc(rec.level || s.level || "—"))}
      ${kv("اتجاه التسميع", esc(dirAr))}
      ${kv("الموضع التالي", pos && pos.s ? esc(surah(pos.s)) + " — آية " + toArabicDigits(pos.a || 1) : "—")}
      ${lp ? kv("إنجاز المستوى", toArabicDigits(lp.done) + " من " + toArabicDigits(lp.need) +
        ` <div class="progress green" style="margin-top:6px"><span data-pct="${Math.min(100, lp.pct || 0)}"></span></div>`) : ""}
      ${tally ? kv("المُسمَّع (الفترة الحالية)",
        "حفظ " + toArabicDigits(tally.hifzDone) + " · مراجعة " + toArabicDigits(tally.revDone)) : ""}
    </div>

    <div class="sp-cardhead" style="margin-top:16px">${ic("list", 16)}
      <div><h3 style="font-size:15px">واجبات اليوم</h3><p>حالتُها تتغيّر مع تسجيل التسميع</p></div></div>
    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <thead><tr><th>الواجب</th><th>المدى</th><th>المقدار</th><th>الحالة</th></tr></thead>
      <tbody>${dutyRows}</tbody></table></div></div>
  </section>`;
}

/* ---- تغيير البرنامج والمستوى: من مصدر البيانات نفسِه ---- */
window.spProgLevel = function (id) {
  const s = DB.students.find(x => x.id == id);
  if (!s) return;
  if (!teacherCan("planProgram")) {
    showToast("نسبُ الطالب إلى برنامجٍ غيرُ مفعَّلٍ لحسابك", "warn"); return;
  }
  stuDraftKeep(id);                      /* لا يضيع ما حُرِّر قبل فتح النافذة */

  const progs = (programsForPick())
    .filter(x => x && x.name);
  if (!progs.length) {
    openModal("تغيير البرنامج والمستوى", s.name || "",
      noteCard("لا برامج معرَّفةٌ في النظام — عرّفها من الإعدادات ← البرامج والمستويات."),
      `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
    return;
  }

  const curP = progs.find(x => String(x.name) === String(s.program)) || progs[0];
  openModal("تغيير البرنامج والمستوى", s.name || "",
    `<input type="hidden" id="pgl_sid" value="${esc(String(s.id))}">
     <div class="form-grid">
       <div class="field"><label>البرنامج</label>
         <select id="pgl_prog" onchange="window.spProgLevelFill()">
           ${progs.map(x => `<option value="${esc(x.name)}"${x.name === curP.name ? " selected" : ""}>${esc(x.name)}</option>`).join("")}
         </select></div>
       <div class="field"><label>المستوى</label>
         <select id="pgl_level"></select>
         <small id="pgl_hint" style="font-size:11px;color:var(--text-faint)"></small></div>
     </div>
     ${noteCard("تغييرُ البرنامج أو المستوى يُحدِّث خطة الطالب، ويظهر أثرُه في بطاقته مباشرةً.")}`,
    `<button class="btn btn-primary" onclick="window.spProgLevelSave()">${ic("check", 16)} حفظ</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
  window.spProgLevelFill(s.levelId || "", s.level || "");
};

/* (٦٣٧) ما بلغه طالبُ السرد في بطاقته — كما يراه المعلّم: آخرُ موضعٍ سُرد (sardLast من جلسات
   التسميع) والبدايةُ التالية (sardStart) وعددُ الجلسات. كانت البطاقةُ لا تعرض إلّا حقلَي «من/إلى»،
   وهما المدى المضبوطُ مسبقاً لا التقدّم، فيبقيان «الناس ١» والمعلّمُ يرى الطالبَ قد بلغ الماعون.
   للعرض وحدَه — لا يُكتب منه شيء */
function spSardProgress(s) {
  if (!s || s.id == null) return "";
  const nameOf = i => { const L = (Array.isArray(SP_SURAHS) && SP_SURAHS.length) ? SP_SURAHS :
    (typeof QSURAHS !== "undefined" && Array.isArray(QSURAHS) ? QSURAHS : []);
    return (L.find(x => Number(x.i) === Number(i)) || {}).n || ""; };
  const pos = (o) => o && o.s ? (nameOf(o.s) || "سورة " + toArabicDigits(o.s)) + (o.a ? " — آية " + toArabicDigits(o.a) : "") : "";
  const last = sardLast(s.id);
  const pl = planOfStudent(s);
  const next = last ? sardStart(s.id, sardDirOfPlan(pl)) : null;
  const rows = dbArr("recitations").filter(r => r &&
    String(r.studentId) === String(s.id) && String(r.kind || "") === SARD_KIND);
  const lastDate = rows.map(r => String(r.date || "")).sort().pop() || "";
  const box = (k, v, o, x) => `<div class="sp-field"><label>${esc(k)}</label><div class="sp-ro"${o && o.s ?
    ` data-spsard-s="${Number(o.s)}" data-spsard-a="${Number(o.a) || 0}"` : ""}${x || ""}>${esc(v)}</div></div>`;
  /* أسماءُ السور إن لم يصل الفهرسُ بعد: تُعرض بالرقم ثم تُبدَّل بأسمائها حين يصل */
  /* والبدايةُ التالية تحتاج الفهرسَ حين تعبر إلى سورةٍ أخرى (آخرُ آيات السابقة) — تُحسب حين يصل */
  if (((last && !nameOf(last.s)) || (next && !nameOf(next.s)) || (last && !next)) && window.Quran && typeof Quran.surahs === "function") {
    Quran.surahs().then(list => {
      const L = (list || []).filter(x => x && x.i && x.n); if (!L.length) return;
      if (!(Array.isArray(SP_SURAHS) && SP_SURAHS.length)) SP_SURAHS = L;
      if (!QSURAHS) QSURAHS = list;
      if (last && !next) {
        const nx = sardStart(s.id, sardDirOfPlan(pl));
        const el = document.querySelector('[data-spsard-next="' + String(s.id).replace(/"/g, "") + '"]');
        if (nx && nx.s && el) { el.setAttribute("data-spsard-s", nx.s); el.setAttribute("data-spsard-a", nx.a || 0); }
      }
      document.querySelectorAll("[data-spsard-s]").forEach(el => {
        const n = (L.find(x => Number(x.i) === Number(el.getAttribute("data-spsard-s"))) || {}).n;
        const a = Number(el.getAttribute("data-spsard-a")) || 0;
        if (n) el.textContent = n + (a ? " — آية " + toArabicDigits(a) : "");
      });
    }).catch(e => console.warn("فهرس السور:", e));
  }
  return `<div class="sp-grid">
      ${box("وصل إلى", last ? pos(last) : "لم يبدأ بعد", last)}
      ${box("يبدأ الجلسةَ القادمة من", next ? pos(next) : last ? "…" : "يحدّده المعلّم", next,
        last && !next ? ` data-spsard-next="${esc(String(s.id))}"` : "")}
      ${box("جلسات السرد", rows.length ? toArabicDigits(rows.length) + " جلسة · آخرها " + toArabicDigits(lastDate) : "لا جلسات بعد")}
    </div>
    ${last ? `<div class="sp-sard-back">
      <button type="button" class="btn btn-light btn-sm" onclick="window.sardBackOpen('${jsAttr(String(s.id))}')">
        ${ic("refresh", 14)} إرجاع الطالب إلى سورة…</button>
    </div>` : ""}`;
}

/* =========================================================================
   (٦٥١) إرجاعُ طالب السرد بضغطة — «لو بأرجع الطالب من سورة الناس لأيّ سبب، كيف أرجعه؟
   عايز طريقة سهلة وسلسة». نافذةٌ صغيرة: زرُّ «من البداية» (الناس ١ أو الفاتحة ١ بحسب
   اتجاهه) أو أيُّ سورةٍ وآية — وتُحفظ فوراً. الحفظُ هو نفسُه ما يفعله تغييرُ «من» في البطاقة
   (٦٤٥): بدايةٌ موسومةٌ بوقتها تعلو المتابعةَ من حيث وقف، وما يُسرد بعدها يمضي منه
   ========================================================================= */
window.sardBackOpen = function (sid) {
  const st = (DB.students || []).find(x => String(x.id) === String(sid));
  if (!st) return;
  const pl = planOfStudent(st);
  const dir = sardDirOfPlan(pl);
  const startS = dir === "forward" ? 1 : 114;
  const L = (typeof QSURAHS !== "undefined" && Array.isArray(QSURAHS) && QSURAHS.length) ? QSURAHS
    : (Array.isArray(SP_SURAHS) ? SP_SURAHS : []);
  const ordered = dir === "forward" ? L.slice() : L.slice().reverse();
  const opts = ordered.map(x => `<option value="${Number(x.i)}"${Number(x.i) === startS ? " selected" : ""}>${esc(x.n)}</option>`).join("");
  const startName = (L.find(x => Number(x.i) === startS) || {}).n || (startS === 114 ? "الناس" : "الفاتحة");
  openModal("إرجاع الطالب في السرد", st.name || "",
    `<p class="muted" style="margin:0 0 12px">تبدأ جلستُه القادمةُ من حيث تختار، ثمّ يتابع البرنامجُ من حيث ينتهي كالمعتاد. ولا يُمحى شيءٌ من جلساته السابقة.</p>
     <button type="button" class="btn btn-primary" style="width:100%;margin-bottom:14px" onclick="window.sardBackSave('${jsAttr(String(sid))}', ${startS}, 1)">
       ${ic("refresh", 16)} من البداية — ${esc(startName)} ١</button>
     <div class="sp-grid">
       <div class="field"><label for="sbSura">أو من سورة</label>
         <select id="sbSura" onchange="window.ayahCap && window.ayahCap('sbAyah','sbSura')">${opts || `<option value="${startS}">${esc(startName)}</option>`}</select></div>
       <div class="field"><label for="sbAyah">الآية</label><input id="sbAyah" type="number" min="1" value="1"></div>
     </div>`,
    `<button class="btn btn-light" data-action="close-modal">إلغاء</button>
     <button class="btn btn-primary" onclick="window.sardBackSave('${jsAttr(String(sid))}')">${ic("check", 16)} حفظ</button>`);
  if (!L.length && window.Quran && typeof Quran.surahs === "function") {
    Quran.surahs().then(list => { if (!QSURAHS) QSURAHS = list; window.sardBackOpen(sid); }).catch(e => console.warn("فهرس السور:", e));
  }
};
window.sardBackSave = function (sid, sS, aA) {
  const st = (DB.students || []).find(x => String(x.id) === String(sid));
  if (!st) return;
  const S = Number(sS) || Number((document.getElementById("sbSura") || {}).value) || 0;
  let A = Number(aA) || Number((document.getElementById("sbAyah") || {}).value) || 1;
  const cnt = (Number(ayahCountOf(S)) || 0);
  if (!(S >= 1 && S <= 114)) { showToast("اختر السورة", "warn"); return; }
  if (cnt && A > cnt) A = cnt;
  A = Math.max(1, A);
  const pl = planOfStudent(st);
  if (!pl) { showToast("لا خطةَ لهذا الطالب", "warn"); return; }
  const name = surahName(S);
  pl.sardFromS = S; pl.sardFromA = A; pl.sardPosTs = Date.now();
  st.plan = Object.assign({}, st.plan || {}, name ? { sardFromSura: name, sardFromAyah: A } : {});
  Promise.all([persistSet("plans", pl), persistSet("students", st)]).then(r => {
    if (r[0] === false) { showToast("لم يُحفظ الإرجاع — راجع الصلاحيات", "warn"); return; }
    closeModal();
    showToast("سيبدأ " + (st.name || "الطالب") + " جلستَه القادمة من " + (name || ("سورة " + toArabicDigits(S))) + " " + toArabicDigits(A), "success");
    try { if (document.querySelector(".sp-page")) panelStudent(st.id); else mount(); } catch (e) { softFail("sardBackSave", e); }
  });
};

/* =========================================================================
   (٦٦٨) «إرجاعُ الطالب إلى سورة — كما فعلناها في برنامج السرد — على كلّ البرامج»
   -------------------------------------------------------------------------
   النافذةُ نفسُها للحفظ في أيّ برنامج: «من البداية» (بدايةُ مستواه إن كان له مدى،
   وإلّا الناس ١ أو الفاتحة ١ بحسب اتجاهه) أو أيُّ سورةٍ وآية. والحفظُ هو ما يفعله
   تغييرُ «الابتداء» في البطاقة: موضعُ الخطة hifzFromS/A موسومٌ بوقته (hifzPosTs)
   فيعلو ما قبله، وواجبُ اليوم غيرُ المسمَّع يتبعه (asgFollowsPlan)، ثمّ يمضي منه.
   لا يُمحى شيءٌ من سجلّه.
   ========================================================================= */
function planBackStart(pl) {
  try {
    const lv = pl && pl.levelId ? (cur("levels") || []).find(x => String(x.id) === String(pl.levelId)) : null;
    const rg = lv ? lvRangeOf(lv) : null;
    if (rg && rg.start && Number(rg.start.s) > 0) return { s: Number(rg.start.s), a: Number(rg.start.a) || 1, lv: lv.name };
  } catch (e) { softFail("planBackStart", e); }
  return dirOf(pl && pl.direction) === "backward" ? { s: 114, a: 1 } : { s: 1, a: 1 };
}
window.planBackOpen = function (sid) {
  const st = (DB.students || []).find(x => String(x.id) === String(sid));
  if (!st) return;
  const pl = planOfStudent(st);
  if (!pl) { showToast("لا خطةَ لهذا الطالب", "warn"); return; }
  if (planIsSard(pl)) { window.sardBackOpen(sid); return; }
  const r0 = meUser().role || "";
  if (r0 === "teacher" && !teacherCan("editPlan")) {
    showToast("تعديلُ موضع الخطة غيرُ متاحٍ في صلاحياتك", "warn"); return;
  }
  const dir = dirOf(pl.direction);
  const b = planBackStart(pl);
  const L = (typeof QSURAHS !== "undefined" && Array.isArray(QSURAHS) && QSURAHS.length) ? QSURAHS
    : (Array.isArray(SP_SURAHS) ? SP_SURAHS : []);
  const ordered = dir === "forward" ? L.slice() : L.slice().reverse();
  const opts = ordered.map(x => `<option value="${Number(x.i)}"${Number(x.i) === b.s ? " selected" : ""}>${esc(x.n)}</option>`).join("");
  const bName = (L.find(x => Number(x.i) === b.s) || {}).n || (b.s === 114 ? "الناس" : b.s === 1 ? "الفاتحة" : "سورة " + toArabicDigits(b.s));
  openModal("إرجاع الطالب في الحفظ", st.name || "",
    `<p class="muted" style="margin:0 0 12px">يبدأ حفظُه القادمُ من حيث تختار، ثمّ يتابع البرنامجُ منه كالمعتاد. ولا يُمحى شيءٌ من سجلّه.</p>
     <button type="button" class="btn btn-primary" style="width:100%;margin-bottom:14px" onclick="window.planBackSave('${jsAttr(String(sid))}', ${b.s}, ${b.a})">
       ${ic("refresh", 16)} من البداية — ${esc(bName)} ${toArabicDigits(b.a)}${b.lv ? " (بداية «" + esc(b.lv) + "»)" : ""}</button>
     <div class="sp-grid">
       <div class="field"><label for="sbSura">أو من سورة</label>
         <select id="sbSura" onchange="window.ayahCap && window.ayahCap('sbAyah','sbSura')">${opts || `<option value="${b.s}">${esc(bName)}</option>`}</select></div>
       <div class="field"><label for="sbAyah">الآية</label><input id="sbAyah" type="number" min="1" value="1"></div>
     </div>`,
    `<button class="btn btn-light" data-action="close-modal">إلغاء</button>
     <button class="btn btn-primary" onclick="window.planBackSave('${jsAttr(String(sid))}')">${ic("check", 16)} حفظ</button>`);
  if (!L.length && window.Quran && typeof Quran.surahs === "function") {
    Quran.surahs().then(list => { if (!QSURAHS) QSURAHS = list; window.planBackOpen(sid); }).catch(e => console.warn("فهرس السور:", e));
  }
};
window.planBackSave = function (sid, sS, aA) {
  const st = (DB.students || []).find(x => String(x.id) === String(sid));
  if (!st) return;
  const S = Number(sS) || Number((document.getElementById("sbSura") || {}).value) || 0;
  let A = Number(aA) || Number((document.getElementById("sbAyah") || {}).value) || 1;
  const cnt = (Number(ayahCountOf(S)) || 0);
  if (!(S >= 1 && S <= 114)) { showToast("اختر السورة", "warn"); return; }
  if (cnt && A > cnt) A = cnt;
  A = Math.max(1, A);
  const pl = planOfStudent(st);
  if (!pl) { showToast("لا خطةَ لهذا الطالب", "warn"); return; }
  const name = surahName(S);
  const snap = { s: pl.hifzFromS, a: pl.hifzFromA, t: pl.hifzPosTs };
  pl.hifzFromS = S; pl.hifzFromA = A; pl.hifzPosTs = Date.now();
  if (name) st.plan = Object.assign({}, st.plan || {}, { hifzSura: name, hifzAyah: A });
  Promise.resolve(persistSet("plans", pl)).then(ok => {
    if (ok === false) {
      pl.hifzFromS = snap.s; pl.hifzFromA = snap.a; pl.hifzPosTs = snap.t;
      showToast("لم يُحفظ الإرجاع — راجع الصلاحيات", "warn"); return;
    }
    if (name) persistSet("students", st);
    try { if (typeof CUR_MEMO !== "undefined" && CUR_MEMO) Object.keys(CUR_MEMO).forEach(k => delete CUR_MEMO[k]); } catch (e) { softFail("planBackSave", e); }
    closeModal();
    showToast("سيبدأ " + (st.name || "الطالب") + " حفظَه القادم من " + (name || ("سورة " + toArabicDigits(S))) + " " + toArabicDigits(A), "success");
    try { if (document.querySelector(".sp-page")) panelStudent(st.id); else mount(); } catch (e) { softFail("planBackSave", e); }
  });
};
function planBackBtn(sid) {
  return `<div class="sp-sard-back">
      <button type="button" class="btn btn-light btn-sm" onclick="window.planBackOpen('${jsAttr(String(sid))}')">
        ${ic("refresh", 14)} إرجاع الطالب إلى سورة…</button>
    </div>`;
}

/* (٦٣٩) «نظام إنجازي» اسمُ نظامٍ آخر بقي في بيانات البرامج القديمة (owner) — لا يُعرض: يُعرض مكانه اسمُ
   الجهة من الإعدادات. القيمةُ المحفوظة لا تُمسّ، وتبقى المقارنةُ بها في الكود لتمييز برامج النظام */
function prgOwnerShown(owner) {
  const o = String(owner || "");
  if (o === "نظام إنجازي") return ((DB.settings || {}).orgName || "النظام").trim() || "النظام";
  return o;
}

/* برنامجُ سرد المحفوظ — بمعرّفه المثبَّت أو باسمه */
function spIsSardProg(name) {
  const n = String(name || "");
  if (!n) return false;
  const all = (programsForPick());
  const pg = all.find(x => x && String(x.name) === n);
  return (pg && String(pg.id) === SARD_ID) || n === "برنامج سرد المحفوظ";
}

/* خطةٌ على برنامج السرد */
function planIsSard(plan) {
  return !!plan && (String(plan.programId || "") === SARD_ID ||
                    String(plan.program || "") === "برنامج سرد المحفوظ");
}

/* مستوياتُ البرنامج المختار — المثبَّتُ والمُعرَّفُ سواء */
function spLevelsOfProgram(name) {
  const all = (programsForPick());
  const pg = all.find(x => x && String(x.name) === String(name));
  if (!pg) return [];
  return (cur("levels") || [])
    .filter(x => x && String(x.programId) === String(pg.id) && x.status !== "موقوف")
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}

window.spProgLevelFill = function (curId, curName) {
  const pEl = document.getElementById("pgl_prog"), lEl = document.getElementById("pgl_level");
  const hint = document.getElementById("pgl_hint");
  if (!pEl || !lEl) return;
  const lv = spLevelsOfProgram(pEl.value);
  if (!lv.length) {
    lEl.innerHTML = '<option value="">— لا مستويات لهذا البرنامج —</option>';
    if (hint) hint.textContent = "عرّف مستوياته من الإعدادات ← البرامج والمستويات";
    return;
  }
  if (hint) hint.textContent = "";
  lEl.innerHTML = lv.map(x => {
    const sel = (curId && String(curId) === String(x.id)) ||
                (!curId && curName && String(curName) === String(x.name));
    return `<option value="${esc(x.id)}"${sel ? " selected" : ""}>${esc(x.name)}${
      x.qty ? " — " + toArabicDigits(x.qty) + " " + esc(x.unit || "وجه") : ""}</option>`;
  }).join("");
};

/* =========================================================================
   واجباتُ المستوى المضافة في بطاقة الطالب («مراجعة رقم 2» …)
   -------------------------------------------------------------------------
   «يظهر كلُّ شكلها الذي في الإعدادات»: البطاقةُ كانت تعرض الحفظَ والتثبيتَ
   والمراجعةَ وحدها، فالواجبُ المضاف في المستوى لا يراه المعلّمُ ولا المدير
   في بطاقة الطالب. يُعرض هنا كما ضُبط في المستوى — مداه ومقدارُه واتجاهُه —
   ويُضبط من صفحة البرنامج لا من البطاقة. وإن لم يُطبَّق المستوى على خطة
   الطالب بعد قيل ذلك صراحةً. */
function spLevelDutiesHtml(st, wide) {
  if (!st || !st.levelId) return "";
  const lv = dbArr("levels").find(x => x && String(x.id) === String(st.levelId));
  if (!lv || !lv.pillars) return "";
  const keys = prgCustomDutyKeys();
  const on = keys.filter(k => lv.pillars[k] && lv.pillars[k].on === true);
  if (!on.length) return "";
  const pl = planOfStudent(st);
  const nm = i => (lvbSurahName(i));
  const dirH = d => ((typeof PRG_DIRS !== "undefined" ? PRG_DIRS : []).find(x => String(x.k) === String(d)) || {}).h || "—";
  return on.map(k => {
    const v = lv.pillars[k];
    const d = (prgCustomDuty(k)) || {};
    const applied = !!(pl && pl.lvScope && pl.lvScope[k]);
    const q = (qtyIsNum(v.qtyType))
      ? toArabicDigits(Number(v.qty) || 1) + " " + (QTY_NUM_LABEL[v.qtyType] || v.qtyType)
      : String(v.qty || "—");
    return `<div class="sp-ghead${wide ? " sp-wide2" : ""}">${ic("refresh", 17)}<h3>${esc(d.name || "واجب")}</h3></div>
    <section class="sp-card${wide ? " sp-wide2" : ""} sp-lvduty"${d.color ? ` style="--lvd:${esc(d.color)}"` : ""}>
      <div class="sp-plrow">
        <span class="sp-pldot"></span><b>${esc(d.name || "واجب")}</b>
        <span class="sp-plsum">${esc(q)} · ${esc(dirH(v.dir))}</span>
      </div>
      <div class="sp-lvd-grid">
        <div><small>يبدأ من</small><strong>${esc(nm(v.fromS))} : ${toArabicDigits(Number(v.fromA) || 1)}</strong></div>
        <div><small>ينتهي بـ</small><strong>${esc(nm(v.toS))} : ${toArabicDigits(Number(v.toA) || 1)}</strong></div>
        <div><small>المقدار</small><strong>${esc(q)}</strong></div>
        <div><small>الاتجاه</small><strong>${esc(dirH(v.dir))}</strong></div>
      </div>
      <p class="sp-lvd-note${applied ? "" : " warn"}">${applied
        ? "من إعدادات المستوى «" + esc(lv.name || "") + "» — يُعدَّل من صفحة البرنامج"
        : "لم يُطبَّق على خطة الطالب بعد — اضغط «تغيير» في البرنامج والمستوى ثمّ «حفظ»"}</p>
    </section>`;
  }).join("");
}

/* =========================================================================
   المستوى يُطبَّق على الطالب كما ضُبط في الإعدادات
   -------------------------------------------------------------------------
   «أريد كلَّ هذه البيانات حين أحدّد للطالب خطةَ الحفاظ — يظهر كلُّ شكلها
   الذي في الإعدادات». كان اختيارُ المستوى يكتب اسمَه ومعرّفَه وحسب، وأركانُه
   المضبوطة في محرِّر المستويات (المدى والمقدار والاتجاه والتثبيت والمراجعة
   والواجبات المضافة) لا يقرؤها شيءٌ في النظام. فتُكتب الآن في خطة الطالب
   بالحقول نفسِها التي تكتبها بطاقتُه، ثمّ يترجمها spSyncEnginePlan للمحرّك
   كما يترجم البطاقة — فيراها المعلّمُ والطالبُ والإدارةُ سواءً.
   ما لم يُضبط في المستوى لا يُمسّ من خطة الطالب. */
function lvQtyFaces(type, qty) {
  const t = String(type || ""), n = Number(qty);
  if (qtyIsNum(t)) {
    if (!(n > 0)) return 0;
    if (t === "أسطر") return n / 15;
    if (t === "أجزاء") return n * 20;
    return n;                                   /* عدد أوجه */
  }
  return (typeof PLAN_QTY_NUM !== "undefined" && Number(PLAN_QTY_NUM[String(qty || "")])) || 0;
}
function lvApplyToStudent(st, lv) {
  if (!st || !lv || !lv.pillars) return false;
  const P = lv.pillars;
  const dirTxt = d => d === "backward" ? PLAN_DIR[1] : d === "forward" ? PLAN_DIR[0] : "";
  const nm = i => (surahName(i)) || "";
  const plan = Object.assign({}, st.plan || {});
  const setMain = (v, pre) => {
    plan[pre + "On"] = v.on === true;
    if (v.on !== true) return;
    if (v.qtyType) plan[pre + "Type"] = String(v.qtyType);
    if (v.qty !== undefined && v.qty !== null && v.qty !== "") plan[pre + "Qty"] = String(v.qty);
    const dt = dirTxt(String(v.dir || "")); if (dt) plan[pre + "Dir"] = dt;
    const sn = nm(v.fromS);
    if (sn) { plan[pre + "Sura"] = sn; plan[pre + "Ayah"] = Math.max(1, Number(v.fromA) || 1); }
  };
  if (P.hifz) {
    setMain(P.hifz, "hifz");
    const kids = P.hifz.kids || {}, kc = P.hifz.kidsCfg || {};
    if (P.hifz.on === true) {
      plan.tatOn = !!kids.tathbit;
      if (kids.tathbit && kc.tathbit && Number(kc.tathbit.lessons) > 0) plan.tatCount = Number(kc.tathbit.lessons);
      plan.tilOn = !!kids.tilawahNext;
    }
  }
  /* التثبيتُ ركناً مستقلّاً في المستوى (عددُ دروس) */
  if (P.tathbit && P.tathbit.on === true) {
    plan.tatOn = true;
    if (Number(P.tathbit.lessons) > 0) plan.tatCount = Number(P.tathbit.lessons);
  }
  if (P.review) setMain(P.review, "rev");
  /* وما ليس في المستوى لا يبقى من الخطة القديمة: يمشي على ما في البرنامج وحدَه */
  if (!P.hifz) { plan.hifzOn = false; if (!(P.tathbit && P.tathbit.on === true)) plan.tatOn = false; plan.tilOn = false; }
  if (!P.review) plan.revOn = false;
  st.plan = plan;
  return true;
}
/* الواجباتُ المضافة: أيامُها ومداها ومقدارُها واتجاهُها في سجلّ الخطة */
function lvApplyCustom(rec, st, lv) {
  if (!rec) return;
  const P = (lv && lv.pillars) || {};
  const keys = prgCustomDutyKeys();
  const days = Array.isArray((st.plan || {}).days) && st.plan.days.length
    ? st.plan.days.slice() : null;
  rec.hwDays = Object.assign({}, rec.hwDays || {});
  rec.lvScope = Object.assign({}, rec.lvScope || {});
  rec.lvQty = Object.assign({}, rec.lvQty || {});
  rec.lvDir = Object.assign({}, rec.lvDir || {});
  keys.forEach(k => {
    const v = P[k];
    if (v && v.on === true) {
      rec.hwDays[k] = days || (hwType(k).days || []).slice();
      rec.lvScope[k] = { fromS: Number(v.fromS) || 1, fromA: Number(v.fromA) || 1,
                         toS: Number(v.toS) || 1, toA: Number(v.toA) || 0 };
      const f = lvQtyFaces(v.qtyType, v.qty);
      if (f > 0) rec.lvQty[k] = f; else delete rec.lvQty[k];
      if (v.dir === "forward" || v.dir === "backward") rec.lvDir[k] = v.dir; else delete rec.lvDir[k];
    } else {
      /* ليس في هذا المستوى (أو أُطفئ): لا يبقى من مستوىً سابق */
      delete rec.hwDays[k]; delete rec.lvScope[k]; delete rec.lvQty[k]; delete rec.lvDir[k];
    }
  });
}

window.spProgLevelSave = function () {
  const s = DB.students.find(x => x.id == val("#pgl_sid"));
  if (!s) return;
  /* أسماءُ السور تلزم لكتابة الابتداء: يُحمَّل الفهرسُ أوّلاً مرّةً واحدة */
  if ((typeof QSURAHS === "undefined" || !QSURAHS) && !window.__pglSurWait &&
      window.Quran && typeof Quran.surahs === "function") {
    window.__pglSurWait = true;
    Quran.surahs().then(function (l) { QSURAHS = l; })
      .catch(function () {})
      .then(function () { window.spProgLevelSave(); window.__pglSurWait = false; });
    return;
  }
  const prog = val("#pgl_prog", "");
  const lvId = val("#pgl_level", "");
  const lvEl = document.getElementById("pgl_level");
  const lvName = lvEl && lvEl.selectedIndex >= 0
    ? String(lvEl.options[lvEl.selectedIndex].text).split(" — ")[0] : "";
  /* (٦٨٠) نقلُ الطالب إلى مستوىً آخر في برنامجه للمشرف والإدارة لا للمعلّم */
  if (!canPromoteLevel()) {
    const _pl0 = stuActivePlanOf(s);
    const _curLv = String((_pl0 && _pl0.levelId) || s.levelId || "");
    if (String(prog) === String(s.program || "") && _curLv && lvId && String(lvId) !== _curLv) {
      showToast("نقلُ الطالب إلى مستوىً آخر للمشرف — اطلبه من مشرفك", "warn");
      return;
    }
  }

  /* (٤٨٦) «حُفظ البرنامج» بعد ردّ الخادم: كان يظهر وتُكتب الخطةُ على برنامجٍ لم يُحفظ
     ويبقى في الشاشة. يُحفظ سجلُّ الطالب كما كان ليُعاد إن رُفض، ولا تُمسّ الخطة
     (رسالةُ الرفض من persistFail) */
  const _snap = JSON.parse(JSON.stringify(s));
  const _undo = () => {
    Object.keys(s).forEach(k => { if (!Object.prototype.hasOwnProperty.call(_snap, k)) delete s[k]; });
    Object.assign(s, _snap);
    mount();
    return false;
  };

  /* برنامجُ سرد المحفوظ بلا مستويات: لا يبقى عليه مستوى برنامجٍ سابق.
     وواجبُه يُضبط في بطاقة الطالب مكانَ أقسام الخطة الافتراضية. */
  if (spIsSardProg(prog)) {
    const _sdChg = String(s.program || "") !== String(prog || "");
    s.program = prog; s.levelId = ""; s.level = "";
    return Promise.resolve(persistSet("students", s)).then(ok => {
    if (!ok) return _undo();
    try {
      const rec = spSyncEnginePlan(s);
      if (rec) {
        rec.levelId = ""; rec.level = ""; delete rec.levelDoneCarry;
        if (_sdChg) planAssigned(rec);
        persistSet("plans", rec);
      }
    } catch (e) { console.warn("spProgLevel/sard:", e); }
    closeModal();
    showToast("حُفظ البرنامج — اضبط واجبَ السرد في خطة الطالب", "success");
    spProgLevelAfter(s);
    return true;
    });
  }

  /* تغيّر البرنامجُ أو المستوى؟ فهو منهجُه الجديد (stuCurriculumWins) */
  const _chg = String(s.program || "") !== String(prog || "") ||
               (lvId && String(s.levelId || "") !== String(lvId));
  s.program = prog;
  if (lvId) { s.levelId = lvId; s.level = lvName; }
  /* (٧٤٣) «عند وضع الطالب في الخطة الافتراضية من صفحته تنتقل إعداداتُها إلى صفحته»: كان النسبُ يكتب
     اسمَ البرنامج وحدَه، فتبقى بطاقتُه على مقدارها وتثبيتها القديمين. فتُكتب قيمُ الخطة الافتراضية
     (خطة مسجده إن كانت) في بطاقته عند النسب إليها، وتتبعها درجةُ الالتزام. وموضعُه لا يُمسّ. */
  try {
    if (stuOnDefaultPlan(s)) {
      s.plan = Object.assign({}, s.plan || {}, sysDefaultPlanVals(s));
      delete s.commit;
    }
  } catch (e) { console.warn("spProgLevel/default:", e); }
  const _lv = lvId ? (DB.levels || []).find(x => String(x.id) === String(lvId)) : null;
  const _applied = _lv ? lvApplyToStudent(s, _lv) : false;
  /* برنامجٌ مقدارُه في اسمه: مقدارُ حفظ الطالب يتبعه */
  { const _fq = prgFixedQty(prog);
    if (_fq) s.plan = Object.assign({}, s.plan || {}, { hifzType: PLAN_QTY_TYPE[0], hifzQty: _fq }); }
  return Promise.resolve(persistSet("students", s)).then(ok => {
  if (!ok) return _undo();

  /* الخطةُ نفسُها تتبع الاختيار — لا تبقى على مستوىً هُجر */
  try {
    const rec = spSyncEnginePlan(s);
    if (rec && lvId) {
      rec.levelId = lvId; rec.level = lvName;
      delete rec.levelDoneCarry;                 /* رصيدُ مستوىً آخر لا يُحسب هنا */
      lvApplyCustom(rec, s, _lv);
      if (_chg) stuCurriculumWins(rec, _lv);
      persistSet("plans", rec);
    }
  } catch (e) { console.warn("spProgLevel:", e); }

  closeModal();
  showToast(_applied ? "حُفظ البرنامج والمستوى — وطُبِّقت إعداداتُه على خطة الطالب"
                     : "حُفظ البرنامج والمستوى", "success");
  /* مسوّدةُ البطاقة القديمة لا تغطّي ما طُبِّق من المستوى */
  try { stuDraftReset(String(s.id)); } catch (e) { softFail("spProgLevelSave", e); }
  spProgLevelAfter(s);
  return true;
  });
};

/* (٤٧٦) بعد النسب: المعلّمُ يبقى في صفحة طالبه، والإدارةُ في بطاقته كما كانت */
function spProgLevelAfter(s) {
  const r = meUser().role || "";
  if (r === "teacher") { mount(); return; }
  panelStudent(s.id, true);
}

/* =========================================================================
   المنهجُ المُسنَد هو ما يمشي عليه الطالب
   -------------------------------------------------------------------------
   «عايز لما أضيف لأيّ طالبٍ خطةً أو برنامجاً يكون هذا منهجَه — وإن كان
   مرتبطاً بسورةٍ دون خطةٍ أو برنامج تُلغى ويمشي على المُسنَد له».

   كان المحرّكُ يقدّم آخرَ ما سمّعه الطالبُ (أو عدّله المعلّم) على موضع
   الخطة ما لم يتغيّر رقمُ الموضع نفسُه. فمن أُسند له مستوىً أو خطةٌ مضى
   على سورته القديمة. وكان الإسنادُ من غير نافذة «البرنامج والمستوى»
   (التعديل الجماعيّ · نقلُ الأجزاء · تعديلُ بيانات الطالب · اعتمادُ
   التسجيل) يكتب اسمَ المستوى وحدَه ولا يطبّق إعداداتِه.

   فصار الإسنادُ الصريحُ — وحدَه، حين يتغيّر فعلاً — يطبّق إعداداتِ المستوى
   ويجعل ابتداءَه هو القولَ الأحدث: يبدأ منه الطالبُ وما سمّعه بعدُ يمضي
   به كالعادة. وما لم يضبطه المستوى (لا سورةَ ابتداءٍ فيه) لا يُمسّ، فلا
   يُرَدّ طالبٌ إلى الوراء. ولا يُغيَّر حلقةٌ ولا مسجدٌ ولا ارتباط.
   ========================================================================= */
/* «شيل أيَّ خطةٍ قديمة واعتمد آخرَ خطةٍ أو برنامجٍ وضعتُه»: ما سواها من
   خطط الطالب يُوسَم «مستبدَلة» ولا يُحذف — فلا يقرؤه المحرّكُ ولا الشاشات،
   ويبقى في قاعدة البيانات أثراً يُرجَع إليه. */
function planSupersedeOthers(rec) {
  if (!rec || rec.studentId == null || !Array.isArray(DB.plans)) return;
  const sid = String(rec.studentId), now = Date.now();
  DB.plans.forEach(function (o) {
    if (!o || String(o.id) === String(rec.id) || o.superseded === true) return;
    if (String(o.studentId == null ? "" : o.studentId) !== sid) return;
    o.superseded = true; o.supersededBy = String(rec.id); o.supersededAt = now;
    if (typeof PLAN_EXTRA !== "undefined" && PLAN_EXTRA[o.id]) persistPlan(o.id);
    else persistSet("plans", o);
  });
}
function planAssigned(rec) {
  if (!rec) return;
  rec.assignedAt = Date.now();          /* وقتُ الإسناد: ما قبله من واجباتٍ بكرٍ لا يُعرض */
  delete rec.superseded; delete rec.supersededBy; delete rec.supersededAt;
  planSupersedeOthers(rec);
}
/* خطةٌ من «باني الخطة» منهجُ الطالب: موضعُها ومقدارُها وأيامُ حفظها
   حقولاً يقرؤها المحرّك، وبطاقتُه تتبعها، وما ليس فيها من القديم يُطفأ */
function builderAdopt(st, rec, B, _waited) {
  if (!st || !rec || !B) return;
  const fS = spSurahIdx(B.startS);
  /* فهرسُ السور لم يصل (شاشةُ الخطط لا تحمّله): يُطلب من المصحف ثمّ يُعاد */
  if (!fS && B.startS && !_waited && window.Quran && typeof Quran.surahs === "function") {
    const B2 = JSON.parse(JSON.stringify(B));
    Quran.surahs().then(function (l) { QSURAHS = l; }).catch(function () {})
      .then(function () {
        builderAdopt(st, rec, B2, true);
        persistPlan(rec.id);
      });
    return;
  }
  const tS = spSurahIdx(B.endS);
  if (fS) {
    rec.hifzFromS = fS; rec.hifzFromA = Math.max(1, Number(B.startA) || 1);
    rec.direction = (tS && tS < fS) ? "backward" : "forward"; rec.dirSet = true;
  }
  const q = Number((typeof PLAN_QTY_NUM !== "undefined" && PLAN_QTY_NUM[String(B.amount || "")]) || 0);
  if (q > 0) { rec.hifzQtyNum = q; rec.amountText = String(B.amount); }
  const sch = B.sched || {}, map = { "حفظ جديد": "hifz", "تثبيت": "fix" };
  rec.hwDays = Object.assign({}, rec.hwDays || {});
  Object.keys(map).forEach(function (h) {
    const d = daysToArray(sch[h] || []);
    if (d.length) rec.hwDays[map[h]] = d;
  });
  if (B.levelId) rec.levelId = String(B.levelId);
  /* بصمةُ المنشأة عند الإنشاء من سجلّ الطالب نفسِه — وإلّا لم يرَ الخطةَ معلّمُه */
  if (!rec.mosqueId && st.mosqueId) rec.mosqueId = st.mosqueId;
  if (!rec.circleId && st.circleId) rec.circleId = st.circleId;
  if (!rec.complexId && st.complexId) rec.complexId = st.complexId;
  stuCurriculumWins(rec, null);
  /* الطالبُ يتبع خطتَه: برنامجُها ومستواها، وبطاقتُه على موضعها ومقدارها */
  if (B.program) st.program = B.program;
  if (B.levelId) { st.levelId = String(B.levelId); st.level = B.level || st.level; }
  const sp = Object.assign({}, st.plan || {});
  sp.revOn = false;                     /* لا مراجعةَ في هذه الخطة: لا تبقى من القديمة */
  if (B.rules && B.rules.fixation === false) sp.tatOn = false;
  if (q > 0 && typeof PLAN_QTY !== "undefined" && PLAN_QTY.indexOf(String(B.amount)) > -1) {
    sp.hifzType = PLAN_QTY_TYPE[0]; sp.hifzQty = String(B.amount);
  }
  st.plan = sp;
  persistSet("students", st);
  stuCardFollowPlan(st, rec);
}
function stuCurriculumWins(rec, lv) {
  if (!rec) return;
  const P = (lv && lv.pillars) || null, now = Date.now();
  planAssigned(rec);
  const has = v => !!(v && v.on === true && Number(v.fromS) > 0);
  /* بلا مستوى (خطةٌ منسوخة): موضعُها هو المُسنَد */
  if (P ? has(P.hifz) : Number(rec.hifzFromS) > 0) rec.hifzPosTs = now;
  if (P ? has(P.review) : Number(rec.revFromS) > 0) rec.revPosTs = now;
}
/* بطاقةُ الطالب تتبع موضعَ الخطة المُسنَدة — وأسماءُ السور من فهرس المصحف */
function stuCardFollowPlan(st, rec, _waited) {
  if (!st || !rec || !(Number(rec.hifzFromS) > 0)) return;
  const nmS = surahName(Number(rec.hifzFromS));
  if (!nmS) {
    if (!_waited && window.Quran && typeof Quran.surahs === "function") {
      Quran.surahs().then(function (l) { QSURAHS = l; }).catch(function () {})
        .then(function () { stuCardFollowPlan(st, rec, true); });
    }
    return;
  }
  st.plan = Object.assign({}, st.plan || {}, {
    hifzOn: true, hifzSura: nmS, hifzAyah: Math.max(1, Number(rec.hifzFromA) || 1),
    hifzDir: rec.direction === "backward" ? PLAN_DIR[1] : PLAN_DIR[0] });
  persistSet("students", st);
  try { stuDraftReset(String(st.id)); } catch (e) { softFail("stuCardFollowPlan", e); }
}
function stuAdoptLevel(s, _waited) {
  if (!s || s.attOnly || !s.levelId) return;
  if (spIsSardProg(s.program)) return;
  const lv = (DB.levels || []).find(x => String(x.id) === String(s.levelId));
  if (!lv) return;
  /* مستوى بلا منهجٍ (pillars): لا يُطبَّق منهج، لكنّ خطتَه تتبع المستوى (٤٥٩).
     كانت تبقى على المستوى القديم، فيُعرض للطالب مستوى ويُحسب تقدّمُه
     (levelProgress) بمقدار مستوى آخر — في كلّ مسارات تغيير المستوى الخمسة. */
  if (!lv.pillars) {
    const rec0 = planOfStudent(s);
    if (rec0 && String(rec0.levelId || "") !== String(s.levelId)) {
      rec0.levelId = String(s.levelId); rec0.level = s.level || lv.name || rec0.level;
      delete rec0.levelDoneCarry;
      persistSet("plans", rec0);
    }
    return;
  }
  /* أسماءُ السور تلزم لكتابة الابتداء — كما في spProgLevelSave */
  if (!_waited && (typeof QSURAHS === "undefined" || !QSURAHS) &&
      window.Quran && typeof Quran.surahs === "function") {
    Quran.surahs().then(function (l) { QSURAHS = l; }).catch(function () {})
      .then(function () { stuAdoptLevel(s, true); });
    return;
  }
  try {
    lvApplyToStudent(s, lv);
    const fq = prgFixedQty(s.program);
    if (fq) s.plan = Object.assign({}, s.plan || {}, { hifzType: PLAN_QTY_TYPE[0], hifzQty: fq });
    persistSet("students", s);
    const rec = spSyncEnginePlan(s);
    if (rec) {
      rec.levelId = String(s.levelId); rec.level = s.level || rec.level;
      delete rec.levelDoneCarry;
      lvApplyCustom(rec, s, lv);
      stuCurriculumWins(rec, lv);
      persistSet("plans", rec);
    }
    try { stuDraftReset(String(s.id)); } catch (e) { softFail("stuAdoptLevel", e); }
  } catch (e) { console.warn("stuAdoptLevel:", e); }
}

/* =========================================================================
   رقمُ الهوية هو هويةُ الدخول — فتغييرُه يلزمه تغييرُ الحساب
   -------------------------------------------------------------------------
   الدخولُ يبني بريدَه من رقم الهوية: {الهوية}@mirath.id. وصفحةُ الدخول لا
   تستطيع سردَ users قبل الدخول (القواعد تمنعه)، فلا تجد بريداً بديلاً
   وتبني الاصطناعيَّ دائماً.

   وكان تغييرُ رقم الهوية في بطاقة الطالب يكتب students.idNo وحدَه، ولا
   يمسّ بريدَ الحساب في Firebase Auth ولا users.username. فيصير الطالبُ
   برقمٍ جديدٍ وحسابُه على القديم — ويُردّ عند الدخول بالرقمين كليهما:
   الجديدُ لا حسابَ له، والقديمُ لم يعد ظاهراً لأحد.

   تُنادى الآن الدالةُ السحابية updateUserLogin — وهي موجودةٌ ومنشورةٌ في
   functions/ وتفعل هذا بعينه: تبدّل بريدَ Auth وتكتب username و
   loginEmail. فيمشي الرقمُ الجديد على الطالب وحسابه معاً.
   ========================================================================= */
const SP_FN_REGION = "europe-west1";        /* كما في functions/ و accounts.js */
const SP_FN_SDK = "https://www.gstatic.com/firebasejs/10.12.2/firebase-functions-compat.js";

/* مكتبةُ الدوال غيرُ مربوطةٍ بصفحات الإدارة — تُحمَّل عند الحاجة وحدَها،
   فلا يُضاف طلبٌ إلى كلّ فتحةٍ ولا تُعدَّل سبعَ عشرةَ صفحةً لأجل نداءٍ نادر. */
let SP_FN_LOADING = null;
function spFnReady() {
  if (typeof firebase === "undefined" || !firebase.apps || !firebase.apps.length) {
    return Promise.reject(new Error("فايربيس غير مهيّأ"));
  }
  if (typeof firebase.app === "function" && firebase.app().functions) return Promise.resolve();
  if (SP_FN_LOADING) return SP_FN_LOADING;
  SP_FN_LOADING = new Promise(function (res, rej) {
    const sc = document.createElement("script");
    sc.src = SP_FN_SDK;
    sc.onload = function () {
      if (typeof firebase.app === "function" && firebase.app().functions) res();
      else rej(new Error("تعذّر تحميل مكتبة الدوال"));
    };
    sc.onerror = function () { rej(new Error("تعذّر تحميل مكتبة الدوال — تحقّق من الاتصال")); };
    document.head.appendChild(sc);
  });
  return SP_FN_LOADING;
}

function spCallFn(name, data) {
  return spFnReady().then(function () {
    return firebase.app().functions(SP_FN_REGION).httpsCallable(name)(data || {})
      .then(r => r.data)
      .catch(function (e) {
        const c = (e && e.code) || "";
        if (c === "functions/not-found" || c === "not-found") {
          throw new Error("الدالّةُ غير منشورة — النشرُ يحتاج خطة Blaze، " +
                          "ثمّ: firebase deploy --only functions");
        }
        throw e;
      });
  });
}

function spSyncLoginId(s, before) {
  const oldId = String((before && before.idNo) || "");
  const newId = String((s && s.idNo) || "");
  if (!newId || newId === oldId) return;                 /* لم يتغيّر */

  const acc = spAccountOf(s);
  const uid = acc ? String(acc.uid || acc.id || "") : "";
  if (!uid) return;                                      /* لا حسابَ له بعد */

  if (newId.replace(/\D/g, "").length !== 10) {
    showToast("رقمُ الهوية عشرةُ أرقام — لم يُحدَّث دخولُ الطالب", "warn");
    return;
  }

  spCallFn("updateUserLogin", { uid: uid, username: newId })
    .then(function (r) {
      if (acc) { acc.username = newId; acc.loginEmail = (r && r.loginEmail) || acc.loginEmail; }
      showToast("حُدّث دخولُ الطالب — يدخل الآن برقم " + newId, "success");
    })
    .catch(function (e) {
      const m = (e && e.message) || "سببٌ غير معروف";
      console.warn("updateUserLogin:", e);
      showToast("حُفظ الرقم في ملفّ الطالب، لكن لم يُحدَّث دخولُه: " + m +
                " — عدّله من صفحة الحسابات", "warn");
    });
}

window.stuSave = function (id) {
  const s = DB.students.find(x => x.id == id);
  if (!s) return;

  /* صورةُ السجلّ قبل أيّ تعديل — يُردّ إليها إن لم تقع الكتابة */
  let before = null;
  try { before = JSON.parse(JSON.stringify(s)); } catch (e) { before = null; }

  /* المعروضُ الآن فوق مسوّدة التبويب الآخر: يُحفظ التبويبان معاً */
  const d = stuDraftFor(s.id);
  const c = stuCollect();
  const stu = Object.assign({}, d.stu, c.stu);
  const plan = Object.assign({}, d.plan, c.plan);
  /* نسخةٌ سليمةٌ للمسوّدة: plan تُنزع منها days بعد قليل */
  const keepStu = Object.assign({}, stu);
  const keepPlan = Object.assign({}, plan);

  /* واجبُ السرد: الترتيبُ على الاتجاه — التصاعديُّ من الفاتحة إلى الناس،
     والتنازليُّ بالسور من الناس إلى الفاتحة، وفي السورة الواحدة بترتيب آياتها */
  if (plan.sardFromSura != null && spIsSardProg(stu.program != null ? stu.program : s.program)) {
    const fS = spSurahIdx(plan.sardFromSura), tS = spSurahIdx(plan.sardToSura);
    const fA = Number(plan.sardFromAyah) || 1, tA = Number(plan.sardToAyah) || 1;
    const fwd = spDirKey(plan.sardDir) === "forward";
    if (!fS || !tS) { showToast("اختر سورتَي البداية والنهاية لواجب السرد", "warn"); return false; }
    const ok = fS === tS ? fA <= tA : (fwd ? fS < tS : fS > tS);
    if (!ok) {
      showToast(fwd ? "السرد التصاعديّ: النهايةُ بعد البداية في ترتيب المصحف"
                    : "السرد التنازليّ: سورةُ النهاية قبل سورة البداية في ترتيب المصحف", "warn");
      return false;
    }
  }

  Object.keys(stu).forEach(k => { s[k] = stu[k]; });

  /* الحلقةُ تُختار باسمها: يُزامَن معرّفُها ومعلّمُها وإلا تناقض الاسمُ
     والمعرّف — وهو ما كان يفعله نموذجُ التعديل القديم. */
  if (stu.circle !== undefined) {
    /* =====================================================================
       «العددُ الأقصى إذا حُدِّد ١٢ وأردنا طالباً زيادةً يُرفض ويُقال مكتمل»
       ---------------------------------------------------------------------
       حارسُ السعة كان على بابَي النموذج القديم والنقل الجماعيّ، وهذا البابُ
       — بطاقةُ الطالب — أوسعُها استعمالاً ولم يكن عليه حارس. فيُنقل الطالبُ
       إلى حلقةٍ مكتملةٍ من حيث لا يمرّ.
       ===================================================================== */
    const _cRec0 = stuCircleRec(before || s, s.circle);
    const _newCid = _cRec0 ? String(_cRec0.id) : "";
    if (_newCid && String(_newCid) !== String(s.circleId || "") && circleCapBlock(_newCid, s.id)) {
      /* ويُردُّ السجلُّ إلى ما كان: اسمُ الحلقة كُتب في الذاكرة قبل الحارس،
         فلو تُرك بقي الاسمُ الجديدُ مع معرّفٍ قديمٍ — تناقضٌ بلا حفظ. */
      if (before) {
        Object.keys(s).forEach(function (k) { delete s[k]; });
        Object.assign(s, before);
      }
      try { mount(); } catch (e) { softFail("stuSave", e); }
      return false;                       /* الرسالةُ قيلت في الحارس */
    }
    s.circleId = _newCid || s.circleId || "";
    const cRec = _cRec0;
    if (cRec) stuTeacherFromCircle(s, cRec);   /* (٧٥٠) */
    if (!s.days || s.days === "—") s.days = circleDaysOf(s.circle) || s.days;
  }

  if (Object.keys(plan).length) {
    const dys = plan.days;
    delete plan.days;
    /* =====================================================================
       «أيامُ الحلقة إذا حُدِّدت تتفعّل»
       ---------------------------------------------------------------------
       أزرارُ «أيام الخطة الأسبوعية» تُضاء من stuDutyDays، وهي لمن لا أيامَ
       له ترجعُ أيامَ حلقته. فكان كلُّ حفظٍ للبطاقة — ولو لم يمسّ المستخدمُ
       يوماً واحداً — يَنسخ أيامَ الحلقة إلى الطالب ويُثبّتها فيه. فإذا
       بدّلت الإدارةُ أيامَ الحلقة بعدها لم يتغيّر شيء: كلُّ طالبٍ يحمل
       صورةً مجمَّدةً من أيامها القديمة، فتبدو الأيامُ «لا تعمل».

       فما كان نسخةً من أيام الحلقة ولم يكن للطالب اختيارٌ سابقٌ خاصٌّ به
       لا يُكتب: يبقى تابعاً لحلقته فتسري عليه كلُّ تغييرٍ فيها. وما اختاره
       المستخدمُ مخالفاً لحلقته يُكتب ويُحترم كما كان.
       ===================================================================== */
    let pin = dys;
    try {
      if (Array.isArray(dys)) {
        const cDays = studentCircleDays(s) || [];
        const same = cDays.length === dys.length &&
                     cDays.every(function (x) { return dys.indexOf(x) > -1; });
        const hadOwn = Array.isArray((s.plan || {}).days) && (s.plan.days || []).length > 0;
        if (same && !hadOwn) pin = null;      /* تابعٌ لحلقته لا نسخةٌ منها */
      }
    } catch (e) { softFail("stuSave", e); }
    s.plan = Object.assign({}, s.plan || {}, plan);
    if (pin) { s.plan.days = pin; if (pin.length) s.days = pin.join(" · "); }
    else if (Array.isArray(dys)) { delete s.plan.days; }
    /* الاتجاهُ وسورةُ الابتداء يُكتبان في خطة الطالب الفعلية أيضاً */
    try { spSyncEnginePlan(s); } catch (e) { softFail("stuSave", e); }
  }

  if (s.birth) {
    const a = ageFromBirth(s.birth);
    if (a != null) s.age = String(a);
  }
  s.active = s.status !== "متوقف";

  /* =======================================================================
     لا يُعلَن الحفظُ قبل أن يقع
     -----------------------------------------------------------------------
     كانت الرسالةُ تُعرض والبطاقةُ تُغلق قبل أن تُعرف نتيجةُ الكتابة. فإن
     ردّها حارسُ الفترة المؤرشفة أو رفضتها قواعدُ الخادم، رأى المستخدم
     «حُفظت» ثمّ وجد القديم بعد التحديث ولا يدري لماذا.

     وعند الفشل يُردّ السجلّ إلى ما كان — فلا تبقى في الذاكرة قيمةٌ ليست
     في قاعدة البيانات — وتبقى البطاقةُ مفتوحةً بما كُتب فيها.
     ======================================================================= */
  Promise.resolve(persistSet("students", s)).then(function (saved) {
    if (saved) {
      /* رقمُ الهوية هو هويةُ الدخول: إن تغيّر تبعه حسابُ الطالب */
      try { spSyncLoginId(s, before); } catch (e) { softFail("stuSave", e); }
      /* «تغيير بيانات الطالب» — إشعارٌ تلقائيٌّ لمعلّم حلقته، كما نصّت
         الوثيقةُ على أنّ كلَّ إجراءٍ إداريٍّ مهمٍّ يولّد إشعاراً. */
      try {
        const _c = (DB.circles || []).find(x => String(x.id) === String(s.circleId || ""));
        const _me = String(meUser().id || "");
        if (_c && _c.teacherId && String(_c.teacherId) !== _me) {
          notifyUser(_c.teacherId, "studentEdited",
            "حُدِّثت بياناتُ الطالب «" + (s.name || "") + "» في حلقة «" + (_c.name || "") + "».");
        }
      } catch (e) { softFail("stuSave", e); }
      stuDraftReset("");
      try { photoReset("sp_photo"); } catch (e) { softFail("stuSave", e); }
      showToast("حُفظت بيانات " + (s.name || "الطالب"), "success");
      closePanel();
      mount();
      return;
    }
    if (before) { Object.keys(s).forEach(k => { delete s[k]; }); Object.assign(s, before); }
    /* ما كُتب يعود إلى المسوّدة، فتُعاد البطاقةُ بما كتبه لا بما في السجلّ */
    try {
      STU_DRAFT.id = String(s.id);
      STU_DRAFT.stu = Object.assign({}, STU_DRAFT.stu, keepStu);
      if (Object.keys(keepPlan).length) STU_DRAFT.plan = Object.assign({}, STU_DRAFT.plan, keepPlan);
    } catch (e) { softFail("stuSave", e); }
    showToast("لم تُحفظ التعديلات — راجع التنبيه أعلاه، وما كتبتَه ما زال في البطاقة", "warn");
    try { panelStudent(s.id, true); } catch (e) { softFail("stuSave", e); }
  });
};

function panelTeacher(id) {
  const t = DB.teachers.find(x => x.id == id);
  if (!t) { showToast("المعلم غير موجود", "warn"); return; }
  /* (٧٢٧) عبر cur: المؤرشَفُ لا يُعدّ من طلاب المعلّم */
  const studs = cur("students").filter(s => s.teacher === t.name);
  openPanel(`<div class="panel-back" data-action="close-panel"></div>
    <aside class="side-panel" data-stop>
      <div class="panel-head"><div style="display:flex;gap:11px;align-items:center"><div class="avatar" style="width:46px;height:46px">${initials(t.name)}</div>
        <div><h3>${esc(t.name)}</h3><div class="ph-sub">${esc(t.mosque || "—")}${isStaffManager(t) ? "" : " — " + esc(t.circle || "—")}</div></div></div>
        <button class="modal-close" data-action="close-panel">${ic("x", 18)}</button></div>
      <div class="panel-body">
        <div class="panel-block"><div style="display:flex;gap:7px;flex-wrap:wrap">${statusBadge(t.status)}</div></div>
        <div class="panel-block"><h4>${ic("user", 15)} البيانات الأساسية</h4>
          <div class="kv"><span>المجمع</span><strong>${esc(complexName(t.complexId))}</strong></div>
          <div class="kv"><span>رقم التواصل</span><strong dir="ltr">${esc(t.phone || "—")}</strong></div>
          <div class="kv"><span>البريد الإلكتروني</span><strong dir="ltr">${esc(t.username || "—")}</strong></div>
        </div>
        ${isStaffManager(t) ? "" : `
        <div class="panel-block"><h4>${ic("graph", 15)} مؤشرات الأداء</h4>
          <div style="margin-bottom:10px"><span class="muted" style="font-size:12px">اكتمال التسميع</span>${progressRow(t.recite || 0)}</div>
          <div class="kv"><span>متأخرات الطلاب</span><strong>${t.late || 0}</strong></div>
        </div>
        ${canRateTeacher() ? `<div class="panel-block"><h4>${ic("star", 15)} تقييم الإدارة</h4>
          ${(function () {
            const r = rateOf(t.id);
            const a = rateAvg(r);
            return r
              ? `<div class="kv"><span>${esc(toArabicDigits(r.period || ""))}</span>
                   <strong>${a != null ? toArabicDigits(a) + " / ١٠" : "—"}</strong></div>` +
                (r.note ? `<div class="muted" style="font-size:12.5px;margin-top:4px">${esc(r.note)}</div>` : "")
              : `<div class="muted" style="font-size:13px">لم يُقيَّم هذا الشهر بعد.</div>`;
          })()}
          <div style="margin-top:9px"><button class="btn btn-ghost btn-sm"
            onclick="window.tchRateOpen('${jsAttr(t.id)}')">${ic("star", 14)} تقييم هذا الشهر</button></div>
        </div>` : ""}
        <div class="panel-block"><h4>${ic("users", 15)} طلاب المعلم (${studs.length})</h4>
          ${studs.map(s => `<div class="kv"><span>${esc(s.name)}</span><strong>${s.delays > 0 ? badge(s.delays + " متأخر", "b-red") : badge("منتظم", "b-green")}</strong></div>`).join("") || '<div class="muted" style="font-size:13px">لا يوجد طلاب مرتبطون بهذا المعلم.</div>'}
        </div>`}
      </div>
    </aside>`);
  requestAnimationFrame(() => runAnimations($("#panelRoot")));
}
function panelProgram(id) {
  const p = DB.programs.find(x => x.id == id);
  if (!p) return;
  const levelList = Array.isArray(p.levelList) ? p.levelList : [];
  openPanel(`<div class="panel-back" data-action="close-panel"></div>
    <aside class="side-panel" data-stop>
      <div class="panel-head"><div><h3>${esc(p.name)}</h3><div class="ph-sub">${p.levels} مستوى</div></div>
        <button class="modal-close" data-action="close-panel">${ic("x", 18)}</button></div>
      <div class="panel-body">
        <div class="panel-block"><div style="display:flex;gap:7px;flex-wrap:wrap">
          ${badge("اتجاه: " + p.direction, "b-teal")} ${badge(p.type, "b-blue")} ${badge("انتقال: " + p.transition, "b-amber")}</div></div>
        <div class="panel-block"><h4>${ic("layers", 15)} البيانات</h4>
          <div class="kv"><span>المجمع</span><strong>${esc(complexName(p.complexId))}</strong></div>
          <div class="kv"><span>الوصف</span><strong>${esc(p.desc || "—")}</strong></div>
        </div>
        <div class="panel-block"><div style="display:flex;gap:8px">
          <button class="btn btn-ghost btn-sm" data-action="edit-program" data-id="${p.id}">${ic("edit", 14)} تعديل البرنامج</button>
          <button class="btn btn-danger btn-sm" data-action="toggle-program" data-id="${p.id}">${ic(p.status === "نشط" ? "pause" : "play", 14)} ${p.status === "نشط" ? "إيقاف" : "تشغيل"}</button>
        </div></div>
      </div>
    </aside>`);
  requestAnimationFrame(() => runAnimations($("#panelRoot")));
}

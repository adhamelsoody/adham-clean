/* =========================================================================
   ذات القرآنية — واجهة الطالب ووليّ الأمر
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================================
   واجهة الطالب / ولي الأمر
   -------------------------------------------------------------------------
   كانت ست شاشات من سبع بطاقة «قريباً». هذه بنيتها حسب وثيقة المتطلبات:
   الواجب اليومي · واجب الغد · تقدم الخطة · سجل الحضور · نتائج التسميع.

   حساب ولي الأمر قد يضم أكثر من ابن، فيظهر له مبدّل بينهم في أعلى الصفحة
   (myStudents تُرجع كل من ارتبط بالحساب)، ولا يظهر المبدّل لابن واحد.
   ========================================================================= */

/* الطالب المعروض حالياً — الأول افتراضاً، ويبدّله وليّ الأمر */
function activeStudent() {
  const { ids } = myStudents();
  const list = dbArr("students")
    .filter(s => ids.has(String(s.id)));
  if (!list.length) return null;
  if (STATE.kid) {
    const k = list.find(s => String(s.id) === String(STATE.kid));
    if (k) return k;
  }
  return list[0];
}

window.pickKid = function (id) { STATE.kid = String(id); mount(); };
window.resFilter = function (v) { STATE.resFilter = v || ""; mount(); };

function kidSwitcher() {
  const { ids } = myStudents();
  const list = dbArr("students").filter(s => ids.has(String(s.id)));
  if (list.length < 2) return "";
  const cur2 = activeStudent();
  return `<div class="kid-bar">
    <span class="kid-lbl">الابن</span>
    ${list.map(s => `<button type="button" class="kid-chip ${cur2 && String(cur2.id) === String(s.id) ? "on" : ""}"
      onclick="window.pickKid('${jsAttr(String(s.id))}')">
      <span class="kid-av">${initials(s.name)}</span>${esc(s.name)}</button>`).join("")}
  </div>`;
}

/* رسالة موحّدة عند غياب الربط */
function noKidPage(title, sub) {
  return `<div class="page">${pageHead(title, sub)}
    <div class="card">${emptyState("لا يوجد طالب مرتبط بحسابك",
      "لم تربط الإدارة حسابك بملف طالب بعد. راجع إدارة المجمع أو المسجد.")}</div></div>`;
}

/* خطة الطالب النشطة */
/* نسخة الطالب من البحث عن الخطة كانت مستقلة عن planOfStudent ولا تدمج
   بيانات الانتظار القديمة، فيرى المعلّم الواجب مطبَّقاً ولا يراه الطالب.
   صارت الدالتان واحدة. */
function studentPlan(st) { return planOfStudent(st); }

/* تسميعات الطالب مرتبة من الأحدث */
function studentRecs(st) {
  if (!st) return [];
  return dbArr("recitations")
    .filter(r => String(r.studentId) === String(st.id))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

/* حضور الطالب في شهر بعينه */
function studentAtt(st, ym) {
  if (!st) return [];
  return dbArr("attendance")
    .filter(r => String(r.studentId) === String(st.id) &&
                 (!ym || String(r.date).slice(0, 7) === ym));
}

/* ==================== ١) الواجب اليومي / لوحة الطالب ==================== */

function dutyCard(kind, tint, icon, title, body, extra) {
  return `<div class="duty ${tint}">
    <div class="duty-top"><span class="duty-ico">${ic(icon, 20)}</span>
      <strong>${esc(title)}</strong></div>
    <div class="duty-body">${body}</div>
    ${extra || ""}
  </div>`;
}

/* =========================================================================
   واجبات الطالب — من المحرّك لا من حسابٍ موازٍ
   -------------------------------------------------------------------------
   كانت هذه الدالة تحسب الواجبات بمنطقها الخاص: تقرأ التسميعات وتأخذ آخر
   خمسة دروس للتثبيت، وتعدّ «أياماً حضر فيها بلا تسميع» متأخّرات.

   والمعلّم يرى assignments المولَّدة من المحرّك. فنظامان متوازيان لشيء
   واحد: الطالب يرى واجباً والمعلّم يرى آخر، وقواعد الخطة كلها — التعويض
   والإعادة والتجميد وعدد دروس التثبيت لكلّ طالب — لا تصل الطالب إطلاقاً.

   الشكل باقٍ كما هو (بطاقات duty-grid)؛ المصدر وحده تغيّر.
   ========================================================================= */
function studentDuties(st, forTomorrow) {
  const p = studentPlan(st);
  if (!p) {
    /* تشخيص صريح بدل رسالة عامة: هل المشكلة أنه لا خطة أصلاً، أم أن
       خطةً موجودة باسم قريب ولم تُربَط؟ */
    const near = dbArr("plans")
      .filter(x => x && !x.studentId && x.student);
    const hint = near.length
      ? `<div class="muted" style="font-size:12.5px;margin-top:10px">
           توجد ${toArabicDigits(near.length)} خطة غير مرتبطة بطالب — أبلغ معلمك ليعيد حفظها.
         </div>` : "";
    return `<div class="card">${emptyState("لا توجد خطة قرآنية بعد",
      "لم تُسند لك خطة حتى الآن. راجع معلمك.")}${hint}</div>`;
  }

  /* الخطة المجمَّدة لا واجب فيها — وهذا ما لم يكن الطالب يعلمه */
  if (p.frozen) {
    return `<div class="card">${emptyState("خطتك متوقّفة مؤقتاً",
      "أوقف معلمك خطتك" + (p.freezeReason ? " بسبب: " + p.freezeReason : "") +
      ". لا واجب عليك حتى تُستأنف.")}</div>`;
  }

  const today = todayISO();
  const day = forTomorrow ? nextDayISO(today) : today;

  /* واجبات اليوم من المصدر نفسِه الذي يراه المعلّمُ والإدارة: المحفوظُ
     المثبَّتُ مع المولَّد بقاعدة الجمع الواحدة (dutiesOfDay).
     وكانت تولّد وحدَها، فيغيب عن الطالب واجبٌ مثبَّتٌ لا يولّده المحرّك —
     كالفارق — ويراه معلّمُه. لا تُحفظ من شاشة الطالب: العرض لا يكتب. */
  let list = [];
  try {
    list = (dutiesOfDay(st.id, day) || []);
  } catch (e) { list = []; }

  /* =======================================================================
     «احرص أن تكون الخطة متوافقةً بين الإدارة والمعلّم والطالب»
     -----------------------------------------------------------------------
     كان المدى يُتَمُّ للمعلّم والإدارة ولا يُتَمُّ للطالب: شاشتُه تُولّد
     الواجبَ ولا تحسب منتهاه، فيقرأ «مريم ١٢ فما بعدها» بينما يقرأ معلّمُه
     «من مريم ١٢ إلى مريم ٢٥» — واجبٌ واحدٌ بوجهين.

     فصارت تمرُّ بالحاسب نفسِه (tstuPreEnds): حسابٌ للعرض في ذاكرةٍ مؤقّتة،
     لا كتابةَ فيه ولا تبديلَ لسجلّ — فيرى الثلاثةُ ما يراه الآخر.
     ======================================================================= */
  try { tstuPreEnds(list); } catch (e) {}

  const TINT = { hifz: "t-green", fix: "t-amber", rev: "t-blue", tilawah: "t-purple" };
  const ICON = { hifz: "book", fix: "refresh", rev: "list", tilawah: "book" };

  const rangeText = a => {
    if (!a.fromS) return "";
    const from = surahName(a.fromS) + " " +
      toArabicDigits(asgAyahShown(a.fromS, a.fromA, true));
    if (!a.toS) return from + " فما بعدها";
    return from + " — " + surahName(a.toS) + " " +
      toArabicDigits(asgAyahShown(a.toS, a.toA));
  };

  /* القفل يُقال للطالب أيضاً — هو صاحب الدَّين */
  const stLock = hifzLocked(st.id, day);
  const stLockBox = stLock
    ? `<div class="duty late" style="margin-bottom:14px">
        <div class="duty-top"><span class="duty-ico">${ic("lock", 20)}</span>
          <strong>حفظك الجديد متوقّف</strong></div>
        <div class="duty-body"><div class="duty-sum">${esc(stLock.text)}.</div>
          <div class="duty-sum" style="margin-top:6px">
            سمّع ما فاتك ليُفتح لك الحفظ الجديد.</div></div></div>`
    : "";

  const cards = list.length ? list.map(a => {
    const base = String(a.kind).replace("_makeup", "");
    const range = rangeText(a);

    const body = range
      ? `<strong class="duty-range">${esc(range)}</strong>` +
        (a.qty ? `<div class="duty-sum">المقدار: ${toArabicDigits(a.qty)} ${esc(a.unit || "")}</div>` : "") +
        (a.note ? `<div class="duty-sum">${esc(a.note)}</div>` : "")
      : (a.note
          ? `<span class="muted">${esc(a.note)}</span>`
          : `<span class="muted">لم يُحدَّد موضعه بعد — يحدّده معلمك.</span>`);

    const extra = (a.status === "done"
      ? `<span class="duty-done">${ic("checkCircle", 15)} سُمِّع${
          a.score != null ? " · " + toArabicDigits(a.score) + "٪" : ""}</span>`
      : a.status === "failed"
        ? `<span class="duty-done" style="color:#b3261e">${ic("alert", 15)} يُعاد غداً</span>`
        : "") +
      /* زرُّ الاستماع على الواجب نفسِه: ضغطةٌ واحدةٌ تُسمعه موضعَه بلا
         بحثٍ عن السورة — وبواجب الغد كذلك ليستعدّ له. */
      (a.fromS && stuAppOn("show.audio")
        ? `<button type="button" class="duty-listen" onclick="window.qaPlayDuty(${
            Number(a.fromS)},${Math.max(1, Number(a.fromA) || 1)},${
            Number(a.toS) || Number(a.fromS)},${Number(a.toA) || 0})">${
            ic("play", 14)} استمع لواجبك</button>`
        : "");

    return dutyCard(base, TINT[base] || "t-teal", ICON[base] || "book",
      (forTomorrow ? "غداً: " : "") + (a.kindName || base) +
      (a.isRepeat ? " — إعادة " + toArabicDigits(a.round || 1) + "/" +
                    toArabicDigits(a.ofRounds || 1) : ""),
      body, extra);
  }).join("")
    : `<div class="card" style="grid-column:1/-1">${emptyState(
        forTomorrow ? "لا واجب غداً" : "لا واجب اليوم",
        "ليس من أيام دوامك، أو لم تُجدوَل لك واجبات في هذا اليوم.")}</div>`;

  /* المتأخّرات من المحرّك: ما لم يُسمَّع ولم يُسوَّ */
  let debts = [];
  try { debts = asgDebts(st.id).filter(a => String(a.date) !== String(day)); } catch (e) {}

  const lateBox = debts.length
    ? `<div class="duty late">
        <div class="duty-top"><span class="duty-ico">${ic("alert", 20)}</span>
          <strong>مطلوب منك تعويضه</strong></div>
        <div class="duty-body">
          <div class="duty-sum">${toArabicDigits(debts.length)} ${
            debts.length === 1 ? "واجب" : "واجبات"} لم تُسمَّع بعد:</div>
          <div class="duty-list">${debts.slice(0, 6).map(a =>
            `<span class="duty-item">${esc(a.kindName || a.kind)} · ${esc(a.date)}</span>`).join("")}</div>
          ${debts.length > 6 ? `<div class="duty-sum">و${toArabicDigits(debts.length - 6)} غيرها</div>` : ""}
          <div class="duty-sum" style="margin-top:8px">لن تتقدّم خطتك حتى تُنجزها.</div>
        </div>
      </div>`
    : "";

  const noteBox = p.note
    ? `<div style="height:14px"></div>${noteCard("<strong>ملاحظة معلمك:</strong> " + esc(p.note))}` : "";

  /* ثلاثةٌ تُعرض قبل الواجبات:
       • قفل الحفظ إن كان على الطالب دَينٌ مصيريّ — وإلا حار لِمَ لا حفظ له.
       • النصاب: ما أُنجز وما بقي لكلّ نوع.
       • زرّ المقرأة إن فُعّلت لحلقته. */
  const stCircle = (cur("circles") || []).find(c =>
    String(c.id) === String(st.circleId) || String(c.name) === String(st.circle));
  const maqBox = (stCircle && typeof maqraahBtn === "function") ? maqraahBtn(stCircle) : "";

  /* خطٌّ أكبر وأزرارٌ أوسع — الصنف يُحقن على الحاوية */
  const elderCls = elderClass(st);

  return `<div class="duty-wrap${elderCls}">${stLockBox}${quotaCard(st.id, day)}${
    maqBox ? `<div style="margin-bottom:14px">${maqBox}</div>` : ""
  }<div class="duty-grid">${cards}</div>${noteBox}${
    lateBox ? `<div style="height:14px"></div>${lateBox}` : ""}</div>`;
}

/* تاريخ الغد */
/* =========================================================================
   «غدٌ» في المناطق الموجبة كان يعود اليومَ نفسَه
   -------------------------------------------------------------------------
   الإزاحةُ كانت بالتوقيت المحليّ ثمّ toISOString تُرجع إلى UTC، فمن كان
   في توقيتٍ موجبٍ (القاهرة +٣) يصير «غدٌ» عنده هو اليومَ نفسَه: شاشةُ
   «واجب الغد» تعرض واجبَ اليوم، والإدارةُ تُبلَّغ بواجبِ غدٍ وهو واجبُ
   اليوم. والحسابُ هنا بتوقيت UTC وظهراً — كما في tstuDayShift سواءً.
   ========================================================================= */
function nextDayISO(dateISO) {
  const d = new Date(String(dateISO) + "T12:00:00Z");
  if (isNaN(d.getTime())) return dateISO;
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
/* (E18 · Q7) «الدرسُ القادم» يومُ الواجب التالي لا الغدُ التقويميّ — القاعدةُ المكتوبة: يومَ
   الخميس والجمعةُ عطلة يكون السبت. كان يُعرض «لا واجبات» للجمعة. أسبوعٌ حدٌّ، ثمّ الغد */
function nextLessonDay(sid, fromISO) {
  let d = nextDayISO(fromISO);
  for (let i = 0; i < 7; i++) {
    try { if (sid && (dutiesOfDay(sid, d) || []).length) return d; } catch (e) { break; }
    d = nextDayISO(d);
  }
  return nextDayISO(fromISO);
}
window.nextLessonDay = nextLessonDay;


function studentToday() {
  const st = activeStudent();
  if (!st) return noKidPage("واجب اليوم", "");
  return `<div class="page">${(STATE.user||{}).role === "parent" ? kidsBar() : ""}
    ${pageHead("واجب اليوم", esc(st.name) + " — " + esc(st.circle || "بلا حلقة"))}
    ${kidSwitcher()}
    ${studentDuties(st, false)}
    <div style="height:16px"></div>
    <div class="row-actions">
      <button class="btn btn-ghost btn-sm" data-action="nav" data-page="mushaf">${ic("book", 15)} افتح المصحف</button>
      <button class="btn btn-ghost btn-sm" data-action="nav" data-page="results">${ic("report", 15)} نتائج تسميعي</button>
      <button class="btn btn-ghost btn-sm" data-action="nav" data-page="tomorrow">${ic("calendar", 15)} واجب الغد</button>
    </div>
  </div>`;
}

function studentTomorrow() {
  const st = activeStudent();
  if (!st) return noKidPage("واجب الغد", "");
  return `<div class="page">
    ${pageHead("واجب الغد", "استعد لجلسة الغد")}
    ${kidSwitcher()}
    ${noteCard("واجب الغد مبنيٌّ على جدولة خطتك، وقد يتغيّر بحسب تقييم اليوم: دون حدّ الاعتماد يُعاد الواجب نفسه.")}
    <div style="height:14px"></div>
    ${studentDuties(st, true)}
    <div style="height:16px"></div>
    <div class="row-actions">
      <button class="btn btn-ghost btn-sm" data-action="nav" data-page="today">${ic("book", 15)} واجب اليوم</button>
      <button class="btn btn-ghost btn-sm" data-action="nav" data-page="progress">${ic("target", 15)} تقدم خطتي</button>
    </div>
  </div>`;
}

/* ==================== ٢) لوحة الطالب ==================== */

/* =========================================================================
   واجهة وليّ الأمر
   -------------------------------------------------------------------------
   متابعةٌ لا إدارة: يرى ابنه ولا يعدّل شيئاً من خطّته ولا حضوره.

   وشاشاتُ الطالب تُعاد هنا بمنظورٍ آخر: البياناتُ واحدةٌ والمخاطَبُ مختلف.
   فلا تُكتب مرّتين ولا تفترقان بتعديلٍ في إحداهما.
   ========================================================================= */

/* أبناء وليّ الأمر — من ربط الحساب بالطلاب */
function myKids() {
  const { ids } = myStudents();
  return dbArr("students")
    .filter(s => ids.has(String(s.id)));
}

/* شريط تبديل الأبناء — kidSwitcher مبنيّةٌ من قبل، فلا تُكتب ثانيةً:
   نسختان لشيءٍ واحد تفترقان بأوّل تعديلٍ في إحداهما. */
function kidsBar() {
  return kidSwitcher();
}

/* لوحة وليّ الأمر: بطاقةٌ لكلّ ابنٍ فيها حاله اليوم */
function parentDashboard() {
  const kids = myKids();

  if (!kids.length) {
    return `<div class="page">
      ${pageHead("متابعة الأبناء", "")}
      <div class="card">${emptyState("لم يُربط بك طالبٌ بعد",
        "راجع إدارة الحلقة لربط حسابك بأبنائك.")}</div>
    </div>`;
  }

  const day = todayISO();

  const cards = kids.map(k => {
    const att = (cur("attendance") || []).find(a =>
      !a.staffId && String(a.studentId) === String(k.id) && String(a.date) === day);

    /* عرضٌ لا كتابة (٤٤١): وليُّ الأمر لا يملك كتابةَ الواجبات، فكان كلُّ
       فتحٍ للوحته يُنشئ واجباتِ اليوم ويردّها الخادم. يكتبها المعلّم في حلقته */
    const asgs = todayAssignments(k.id, day, false) || [];
    const done = asgs.filter(a => a.status === "done").length;

    const pl = (cur("plans") || []).find(p => String(p.studentId) === String(k.id));
    let prog = null;
    try { prog = pl && typeof levelProgress === "function" ? levelProgress(pl) : null; } catch (e) {}

    const debts = (asgDebts(k.id)).length;

    const TINT = { "حاضر": "b-green", "متأخر": "b-amber",
                   "غائب": "b-red", "مستأذن": "b-blue" };

    return `<div class="card kid-card">
      <div class="kid-head">
        <div class="mini-avatar lg">${initials(k.name)}</div>
        <div>
          <strong>${esc(k.name || "—")}</strong>
          <div class="muted" style="font-size:12px">
            ${esc(k.circle || "بلا حلقة")}${k.level ? " · " + esc(k.level) : ""}</div>
        </div>
        ${att ? badge(esc(att.status), TINT[att.status] || "b-gray")
              : badge("لم يُحضَّر بعد", "b-gray")}
      </div>

      <div class="kid-stats">
        <div><b>${toArabicDigits(done)} / ${toArabicDigits(asgs.length)}</b>
          <span>واجبات اليوم</span></div>
        <div><b>${prog ? toArabicDigits(prog.pct) + "٪" : "—"}</b>
          <span>تقدّم المستوى</span></div>
        <div class="${debts ? "warn" : ""}"><b>${toArabicDigits(debts)}</b>
          <span>متأخّرات</span></div>
      </div>

      ${att && att.leftAt
        ? `<div class="left-tag">غادر ${esc(att.leftAt)}${
            att.attendedPct != null ? " · حضر " + toArabicDigits(att.attendedPct) + "٪" : ""}</div>`
        : ""}

      <div class="kid-acts">
        <button class="btn btn-soft btn-sm"
          onclick="window.pickKid('${jsAttr(k.id)}');window.go('today')">واجب اليوم</button>
        <button class="btn btn-ghost btn-sm"
          onclick="window.pickKid('${jsAttr(k.id)}');window.go('results')">نتائجه</button>
      </div>
    </div>`;
  }).join("");

  return `<div class="page">
    ${pageHead("متابعة الأبناء",
      toArabicDigits(kids.length) + (kids.length === 1 ? " ابن" : " أبناء"))}
    <div class="grid g-2" style="align-items:start">${cards}</div>
  </div>`;
}

/* مراسلة المعلّم — قناةٌ واحدةٌ موثّقة بدل الجوّال */
function parentMessages() {
  const st = activeStudent();
  if (!st) return `<div class="page">${pageHead("مراسلة المعلّم", "")}
    <div class="card">${emptyState("لم يُربط بك طالب", "")}</div></div>`;

  const tName = st.teacher || "معلّم الحلقة";
  const list = myMessages();

  const rows = list.length ? list.slice(0, 30).map(m => `<div class="msg-row${
      m.read ? "" : " unread"}">
      <div class="msg-top">
        <strong>${esc(m.title || m.fromName || "رسالة")}</strong>
        <span class="muted">${timeAgo(m.ts)}</span>
      </div>
      <div class="msg-body">${esc(m.text || "")}</div>
      ${msgMediaHTML(m)}
    </div>`).join("")
    : emptyState("لا رسائل بعد", "ما يصلك من معلّم ابنك أو الإدارة يظهر هنا.");

  /* المراسلةُ إذنٌ من الإدارة، والجهاتُ المسموحةُ منها كذلك — وكانت
     مفتوحةً دائماً وإلى المعلّم والإدارة معاً بلا خيار. */
  const targets = stuChatTargets();
  const toSel = targets.length > 1
    ? `<div class="field full"><label>إلى</label>
        <select id="pmTo">${targets.map(t =>
          `<option value="${esc(t.k)}">${esc(t.h)}</option>`).join("")}</select></div>`
    : "";
  const toName = targets.length === 1 ? targets[0].h : tName;

  return `<div class="page">
    ${pageHead("مراسلة المعلّم", esc(st.name || ""))}
    ${kidsBar()}

    ${!targets.length ? `<div class="card">${emptyState("المراسلةُ موقوفة",
        "أوقفت الإدارةُ المراسلةَ من التطبيق. راجع إدارةَ مجمّعك.")}</div>` : `
    <div class="card">
      <div class="fac-toolbar">
        <div><strong style="font-size:15px">إلى ${esc(toName)}</strong>
          <div class="muted" style="font-size:11.5px;margin-top:2px">
            ${esc(targets.map(t => t.h).join(" · "))}</div></div>
      </div>
      <div class="form-grid" style="padding:0 16px 16px">
        ${toSel}
        <div class="field full"><label>الرسالة</label>
          <textarea id="pmText" rows="3"
            placeholder="استفسارٌ عن حفظه · اعتذارٌ عن يوم · طلب موعد"></textarea></div>
      </div>
      <div class="pnl-actions">
        <button class="btn btn-primary" onclick="window.parentSend()">إرسال</button>
      </div>
    </div>`}

    <div class="card" style="margin-top:16px">
      <div class="fac-toolbar">
        <div><strong style="font-size:15px">ما وصلك</strong></div>
      </div>
      <div style="padding:0 16px 16px">${rows}</div>
    </div>
  </div>`;
}

window.parentSend = function () {
  const st = activeStudent();
  const txt = (val("#pmText") || "").trim();
  if (!txt) { showToast("اكتب رسالتك أولاً", "warn"); return; }
  if (!st) return;

  /* الحارسُ في الإرسال لا في العرض وحدَه: إخفاءُ النموذج لا يمنع نداءه */
  const allow = stuChatTargets();
  if (!allow.length) { showToast("المراسلةُ موقوفةٌ من الإدارة", "warn"); return; }
  const pick = String(val("#pmTo") || (allow[0] || {}).k || "teacher");
  const to = allow.some(x => x.k === pick) ? pick : allow[0].k;

  const u = (STATE && STATE.user) || {};
  const rec = {
    id: "pm" + Date.now(),
    kind: "parent",
    fromUid: String(u.uid || u.id || ""),
    /* قاعدةُ site_messages تشترط على وليّ الأمر بريدَه مرسِلاً — كانت الرسالةُ تُردّ بدونه */
    fromEmail: String(u.email || "").toLowerCase(),
    fromName: u.name || "وليّ الأمر",
    toId: to === "teacher" ? String(st.teacherId || "") : "",
    toWhom: to,
    toEmail: "",
    title: "رسالة من وليّ أمر " + (st.name || ""),
    text: txt,
    studentId: String(st.id),
    student: st.name || "",
    circleId: String(st.circleId || ""),
    ts: Date.now(), read: false
  };

  if (!Array.isArray(DB.site_messages)) DB.site_messages = [];
  DB.site_messages.push(rec);

  Promise.resolve(persistSet("site_messages", rec)).then(ok => {
    /* (٥٠٥) «وصلت رسالتك» وتنبيهُ الإدارة بعد قبول الخادم: كانا يظهران لرسالةٍ رُفضت،
       وتبقى في الشاشة ويُمحى نصُّها. إن رُفضت تُرفع ويبقى النصّ ليُعاد إرساله */
    if (ok === false) {
      const i = DB.site_messages.indexOf(rec); if (i > -1) DB.site_messages.splice(i, 1);
      mount();
      const tx = document.getElementById("pmText"); if (tx) tx.value = txt;
      return;
    }
    /* تُرسَل للإدارة كذلك: المعلّم قد لا يفتح النظام اليوم — إلا أن
       تكون الإدارةُ غيرَ مسموحةٍ جهةً، فتُترك لصاحبها وحده. */
    try {
      if (to === "admin" || allow.some(x => x.k === "admin")) {
      pushNotif({
        key: "pmsg|" + rec.id,
        toRole: "supervisor",
        title: "رسالة من وليّ أمر",
        text: (u.name || "وليّ أمر") + " بشأن " + (st.name || "") + ": " +
              txt.slice(0, 60) + (txt.length > 60 ? "…" : ""),
        type: "info", label: "رسالة"
      });
      }
    } catch (e) {}

    const t = document.getElementById("pmText");
    if (t) t.value = "";
    showToast("وصلت رسالتك", "success");
    mount();
  });
};

/* =========================================================================
   الملفّ التعريفيّ للطالب
   -------------------------------------------------------------------------
   نظامُ الصور مبنيٌّ في ملفّات الإدارة، والطالبُ لا يملك رفعَ صورته: يراها
   في ملفّه وقد وضعتها الإدارة، أو لا يرى شيئاً.

   يرفعها بنفسه هنا — وصورتُه وحدها. أمّا اسمُه وحلقتُه ومستواه فعرضٌ لا
   تعديل: بياناتٌ تُسند إليه ولا يُسندها لنفسه.
   ========================================================================= */
/* =========================================================================
   موقعُ الطالب — نافذةُ التقارير ونافذةُ الإعدادات
   -------------------------------------------------------------------------
   المواصفات: «يحتوي الموقع على خمس نوافذ رئيسية تظهر في شريط التنقل
   السفلي: الرئيسية · القرآن الكريم · التقارير · المتجر · الإعدادات».
   وكان الشريطُ أربعاً بلا قرآنٍ ولا تقاريرَ ولا إعدادات، والمصحفُ لا
   يُبلَغ إلا من القائمة الجانبية، ولا شاشةَ إعداداتٍ للطالب أصلاً.

   والشاشتان الجديدتان تجمعان ما هو مبثوثٌ في النظام ولا تُنشئان بياناتٍ
   جديدة: التقاريرُ من سجلّات الحضور والتسميع والخطة، والإعداداتُ من ملفّ
   الطالب نفسِه.
   ========================================================================= */

/* تاريخُ انضمام الطالب — أوّلُ ما سُجِّل له في النظام */
function stuJoinDate(st) {
  if (!st) return "";
  if (st.joined) return String(st.joined);
  const all = []
    .concat((cur("attendance") || []).filter(a => a && String(a.studentId) === String(st.id)))
    .concat((cur("recitations") || []).filter(r => r && String(r.studentId) === String(st.id)))
    .map(x => String(x.date || "")).filter(Boolean).sort();
  return all[0] || "";
}

/* إحصاءُ الطالب كاملاً — رقمٌ واحدٌ لكلّ بندٍ في المواصفات */
function stuStats(st) {
  const recs = studentRecs(st);
  /* (C9 · K01) الحضورُ من مصدر المعلّم نفسِه (tstuAttStats): cur يحصره في الفترة النشطة ويُسقط
     سجلّاتِ الدوام — كان الطالبُ ووليُّه يريان كلَّ الفترات فتختلف النسبةُ عمّا يراه المعلّم */
  const att  = (typeof cur === "function" && st)
    ? (cur("attendance") || []).filter(a => a && !a.staffId && String(a.studentId) === String(st.id))
    : (studentAtt(st));
  const plan = studentPlan(st);
  const lp = (plan && typeof levelProgress === "function") ? levelProgress(plan) : null;

  const n = s => att.filter(r => r && r.status === s).length;
  const days = new Set(recs.map(r => String(r.date || ""))).size;

  return {
    joined:  stuJoinDate(st),
    recs:    recs.length,
    perDay:  days ? Math.round(recs.length / days * 10) / 10 : 0,
    present: n("حاضر"), absent: n("غائب"), late: n("متأخر"), excused: n("مستأذن"),
    total:   att.length,
    faces:   recs.reduce((a, r) => a + (Number(r.faces) || 0), 0),
    review:  recs.filter(r => String(r.kind || "").indexOf("مراجع") > -1).length,
    levels:  Number(st && st.levelsDone) || 0,
    pct:     planPctOf(plan, st),
    level:   (lp && lp.level && lp.level.name) || (plan && plan.level) || "—"
  };
}

/* =========================================================================
   خريطة التقدّم في القرآن — قسمٌ تحفيزيٌّ في تقارير الطالب
   -------------------------------------------------------------------------
   كان الطالب يرى تقدّمه رقماً («تقدّمه في المستوى ٤٠٪») لا موضعاً، فلا
   يعرف أين هو من المصحف ولا كم بقي أمامه. هنا تُرسم سورُ القرآن كلُّها
   مرتّبةً على مسار حفظه هو: ما أنجزه مضيءٌ، وما لم يبلغه خافت، وموقعُه
   الحاليُّ معلَّمٌ بينهما. والمسار يتقدّم وحدَه كلّما أُنجزت سورة.
   ========================================================================= */

/* عددُ آيات السورة من فهرس المصحف المحمَّل */
function qmpAyahs(i) {
  if (typeof QSURAHS === "undefined" || !QSURAHS) return 0;
  const s = QSURAHS.find(x => Number(x.i) === Number(i));
  return s ? Number(s.a) || 0 : 0;
}

/* اتجاهُ المسار: اختيارُ خطّة الطالب أوّلاً، فإن خلت فاتجاهُ آخرِ واجبِ
   حفظٍ أُنجز — فهو ما سار عليه فعلاً — وإلا فالتصاعديُّ وهو افتراضُ
   النظام في dirOf. */
function qmpDir(st, plan) {
  if (plan && plan.direction) return dirOf(plan.direction);
  const last = (cur("assignments") || [])
    .filter(a => a && st && String(a.studentId) === String(st.id) &&
                 String(a.kind || "").indexOf("hifz") === 0 && a.direction)
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))[0];
  return last ? dirOf(last.direction) : "forward";
}

/* السورُ المنجَزة: من كلّ سجلّ الطالب لا من فترته النشطة — الترحيلُ يطوي
   واجباتِ الفترة السابقة فيضيع من الخريطة ما حفظه قبلها، كما في
   surahRounds. وتُجمع مدَياتُ الواجبات ثمّ تُدمج: السورةُ منجَزةٌ متى
   غُطّيت آياتُها كلُّها من أوّلها، فلا يُحتسب بلوغُ آخرِها وحدَه إنجازاً. */
function qmpDone(st) {
  const cov = {};                       /* رقمُ السورة ← مدَياتُ آياتها */
  if (!st) return {};

  (cur("assignments") || []).forEach(a => {
    if (!a || String(a.studentId) !== String(st.id)) return;
    if (String(a.kind || "").indexOf("hifz") !== 0) return;   /* الحفظُ وقضاؤه */
    if (a.status !== "done") return;

    const s1 = Number(a.fromS) || 0, s2 = Number(a.toS) || 0;
    const e2 = Number(a.toA) || 0;
    /* بلا نهايةٍ محدَّدة لا يُحتسب المدى: fillAsgRanges تملؤها بعد التوليد،
       وتخمينُها هنا يزعم للطالب إنجازاً لم يتمّه. */
    if (!s1 || !s2 || !e2) return;

    const e1 = Number(a.fromA) || 1;
    /* «من الناس»: المدى من سورةٍ إلى ما قبلها — أوّلُها من آيتها إلى آخرها،
       وما بينهما كاملاً، والأخيرةُ من أوّلها إلى آيتها */
    if (s1 > s2) {
      for (let s = s1; s >= s2; s--) {
        const n = qmpAyahs(s); if (!n) continue;
        const from = s === s1 ? Math.max(1, e1) : 1;
        const to   = s === s2 ? Math.min(n, e2) : n;
        if (to >= from) (cov[s] = cov[s] || []).push([from, to]);
      }
      return;
    }
    let bs = s1, ba = e1, es = s2, ea = e2;
    if (s1 === s2 && e1 > e2) { ba = e2; ea = e1; }

    for (let s = bs; s <= es; s++) {
      const n = qmpAyahs(s); if (!n) continue;
      const from = s === bs ? Math.max(1, ba) : 1;
      const to   = s === es ? Math.min(n, ea) : n;
      if (to >= from) (cov[s] = cov[s] || []).push([from, to]);
    }
  });

  const done = {};
  Object.keys(cov).forEach(k => {
    const n = qmpAyahs(k); if (!n) return;
    const list = cov[k].slice().sort((x, y) => x[0] - y[0]);
    let reach = 0;
    for (let i = 0; i < list.length; i++) {
      if (list[i][0] > reach + 1) break;      /* ثغرةٌ في الحفظ: ما بعدها لا يُحتسب */
      if (list[i][1] > reach) reach = list[i][1];
    }
    if (reach >= n) done[k] = true;
  });
  return done;
}

/* موقعُ الطالب الآن: مؤشّرُ خطّته، فإن خلا فآخرُ سورةٍ بلغها في واجبٍ أُنجز */
function qmpNow(st, plan) {
  const p = Number(plan && plan.hifzFromS) || 0;
  if (p) return p;
  const last = (cur("assignments") || [])
    .filter(a => a && st && String(a.studentId) === String(st.id) &&
                 String(a.kind || "").indexOf("hifz") === 0 &&
                 a.status === "done" && Number(a.toS))
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))[0];
  return last ? Number(last.toS) : 0;
}

/* بطاقةُ الخريطة. فهرسُ السور يُجلب من الشبكة فقد لا يكون حاضراً وقت
   الرسم، فيُطلب هنا وتُعاد الصفحةُ رسمَها عند وصوله — كما في المصحف. */
function quranMapCard(st) {
  reciteLoadSurahs();

  if (typeof QSURAHS === "undefined" || !QSURAHS || !QSURAHS.length) {
    return `<div class="card trp-card">${
      emptyState("جارٍ تحميل فهرس المصحف…", "تظهر الخريطة فور وصوله.")}</div>`;
  }

  const plan = studentPlan(st);
  const back = qmpDir(st, plan) === "backward";
  const done = qmpDone(st);
  const now  = Number(qmpNow(st, plan)) || 0;

  const list = QSURAHS.slice().sort((a, b) =>
    back ? Number(b.i) - Number(a.i) : Number(a.i) - Number(b.i));

  const all  = list.length;
  const nd   = Object.keys(done).length;
  const pct  = all ? Math.round(nd * 100 / all) : 0;
  const left = Math.max(0, all - nd);

  const cells = list.map(s => {
    const i    = Number(s.i);
    const on   = !!done[i];
    const here = !!now && i === now;
    const cls  = here ? "qmp-s qmp-here" : (on ? "qmp-s qmp-on" : "qmp-s qmp-off");
    const tip  = s.n + (on ? " — أُنجزت" : here ? " — موقعك الآن" : " — لم تصل إليها بعد");
    return `<span class="${cls}"${here ? ' id="qmpHere"' : ""} title="${esc(tip)}">
      <b class="qmp-i">${toArabicDigits(i)}</b>
      <span class="qmp-n">${esc(s.n)}</span>
      ${on ? `<i class="qmp-tick">${ic("check", 11)}</i>` : ""}
      ${here ? `<i class="qmp-flag">${ic("flag", 11)}</i>` : ""}
    </span>`;
  }).join("");

  /* كلمةٌ تتبع حاله: لا بدايةَ بعد · في الطريق · أتمّ المصحف */
  const first = list[0] ? list[0].n : "";
  const msg = !nd && !now
    ? `رحلتُك تبدأ بسورة ${first} — أوّلُ سورةٍ في مسارك.`
    : (left ? `أحسنت! بقيت ${toArabicDigits(left)} سورة لتُتمّ المصحف. واصِل.`
            : "ما شاء الله — أتممتَ المصحف كلَّه. نسأل الله أن يثبّته في صدرك.");

  /* تمريرُ الخريطة إلى موضعه: الخانةُ الحاليةُ تُتوسَّط بعد الرسم */
  try {
    setTimeout(function () {
      const e = document.getElementById("qmpHere");
      const t = e && e.parentNode;
      if (!e || !t || !t.classList || !t.classList.contains("qmp-track")) return;
      /* بالمستطيلات لا بـ offsetTop: المسارُ غيرُ مُموضَعٍ فيُنسب الإزاحةُ
         إلى جَدٍّ آخر فتهبط الخريطةُ على سورةٍ لا صلةَ لها بموقعه. */
      const er = e.getBoundingClientRect(), tr = t.getBoundingClientRect();
      t.scrollTop = Math.max(0, t.scrollTop + (er.top - tr.top)
                                - (tr.height / 2 - er.height / 2));
    }, 60);
  } catch (e) {}

  return `<div class="card trp-card qmp">
    <div class="qmp-head">
      <span class="qmp-box">
        <small>موقعك الآن</small>
        <strong>${now ? esc(surahName(now) || "—") : "لم تبدأ بعد"}</strong>
      </span>
      <span class="qmp-box qmp-box-e">
        <small>سورٌ أُنجزت</small>
        <strong>${toArabicDigits(nd)}<em> من ${toArabicDigits(all)}</em></strong>
      </span>
    </div>

    <div class="qmp-bar"><i style="width:${pct}%"></i></div>
    <div class="qmp-pct">${ic("star", 12)} ${toArabicDigits(pct)}٪ من رحلة الحفظ</div>

    <div class="qmp-key">
      <span><i class="qmp-k qmp-k-on"></i> أُنجزت</span>
      <span><i class="qmp-k qmp-k-here"></i> موقعك الآن</span>
      <span><i class="qmp-k qmp-k-off"></i> لم تصل إليها</span>
    </div>

    <div class="qmp-track">${cells}</div>
    <div class="qmp-msg">${esc(msg)}</div>
  </div>`;
}

/* =========================================================================
   شروطُ الشارات — المدَدُ التي تُقاس عليها
   -------------------------------------------------------------------------
   هذه الشروطُ هي ما تُقاس به الشاراتُ آلياً: كلُّ شارةٍ في المكتبة تختار
   شرطاً منها ومدّتَه، فتُنال متى تحقّق في سجلّ الطالب — في أيّ وقتٍ لا في
   شهرٍ بعينه. تُحسب من سجلّات الحضور والتسميع المحفوظة ولا تُخزَّن — فلا
   مجموعةَ جديدةَ في القاعدة ولا كتابةَ من جهاز الطالب.

   والشروطُ ستّةٌ: انضباطُ الحضور · عدمُ التأخّر · انضباطُ التسميع ·
   بلا أخطاء · تقديرٌ عالٍ · تسميعُ كلّ الواجبات. ومعها اليدويُّ الذي
   يمنحه مديرُ النظام بنفسه (شارةٌ بلا شرطٍ آليّ).
   والمدّةُ أيامٌ متتاليةٌ من أيام الطالب المسجَّلة — لا أياماً متفرّقةً —
   لأنّ المطلوب «انضباطٌ» لا مجرَّدَ عدد.
   والشروطُ القديمة (minDays · maxAbsent · minScore) لم تُحذف: سجلّاتٌ
   محفوظةٌ تحملها، وتُقرأ لتهيئة مدّة الحضور لمن لم يضبط الجديدَ بعد. */
const BADGE_RULES = [
  { k: "att",    h: "انضباط حضور",       d: "أيامٌ متتاليةٌ حضرها بلا غياب" },
  { k: "ontime", h: "عدم التأخّر",       d: "أيامٌ متتاليةٌ حضرها في موعدها بلا تأخّر" },
  { k: "rec",    h: "انضباط تسميع",      d: "أيامٌ متتاليةٌ سمّع في كلٍّ منها" },
  { k: "noerr",  h: "بدون أخطاء",        d: "أيامُ تسميعٍ متتاليةٌ بلا خطأ حفظٍ ولا تجويد" },
  { k: "score",  h: "تقدير عالٍ",        d: "أيامُ تسميعٍ متتاليةٌ بلغ تقديرُها الحدَّ الأدنى" },
  { k: "asg",    h: "تسميع كل الواجبات", d: "أيامٌ متتاليةٌ أدّى فيها واجباتِ يومه كلَّها" }
];
const BADGE_DEFAULTS = {
  on: true,
  att:    { on: true,  days: 8 },
  ontime: { on: false, days: 8 },
  rec:    { on: false, days: 8 },
  noerr:  { on: false, days: 8 },
  score:  { on: false, days: 8 },
  asg:    { on: false, days: 8 },
  manual: true,
  minDays: 8, maxAbsent: 0, minScore: 80, note: ""
};

/* الشروطُ: ما ضبطه مديرُ النظام عامّاً، ثمّ ما وضعه معلّمُ الحلقة لحلقته —
   فلكلّ حلقةٍ شرطُها إن أذنت له الإدارة، وإلّا سرى شرطُ النظام. ويُحفظ في
   سجلّ الحلقة نفسِه (badgeRules) لا في مجموعةٍ جديدة. */
function badgeCfg(st) {
  /* ما حُفظ فعلاً — لا يُخلط بالافتراضيّ، وإلّا لم يُعرف ما ضُبط ممّا لم
     يُضبط، فلا تُعرف السجلّاتُ القديمةُ التي لا تحمل إلا minDays. */
  const raw = {};
  const put = o => {
    if (!o || typeof o !== "object") return;
    Object.keys(o).forEach(k => {
      const v = o[k];
      if (v === undefined || v === "") return;
      if (v && typeof v === "object" && !Array.isArray(v)) {
        raw[k] = Object.assign({}, raw[k], v);
      } else raw[k] = v;
    });
  };
  put((DB.settings || {}).badges);
  /* ما ضبطه مديرُ المنشأة في مستند المكتبة يعلو على الإعداد القديم */
  const lb = badgeLib();
  if (lb) put({ on: lb.on, note: lb.note });

  const cid = st && st.circleId;
  if (cid) {
    const c = (cur("circles") || []).find(x => String(x.id) === String(cid));
    put(c && c.badgeRules);
  }

  const out = JSON.parse(JSON.stringify(BADGE_DEFAULTS));
  out.on     = raw.on !== undefined ? !!raw.on : BADGE_DEFAULTS.on;
  out.manual = raw.manual !== undefined ? !!raw.manual : BADGE_DEFAULTS.manual;
  out.note   = String(raw.note !== undefined ? raw.note : BADGE_DEFAULTS.note);

  /* مَن لم يضبط الشروطَ الجديدةَ بعدُ تسري عليه مدّتُه القديمة (minDays) */
  const legacy = Math.max(1, Math.min(31, Number(raw.minDays) || BADGE_DEFAULTS.minDays));
  BADGE_RULES.forEach(r => {
    const v = raw[r.k] && typeof raw[r.k] === "object" ? raw[r.k] : null;
    const dflt = r.k === "att" ? legacy : BADGE_DEFAULTS[r.k].days;
    out[r.k] = {
      on: v && v.on !== undefined ? !!v.on : !!BADGE_DEFAULTS[r.k].on,
      days: Math.max(1, Math.min(31, (v && Number(v.days)) || dflt))
    };
  });
  out.minDays   = legacy;
  out.maxAbsent = Math.max(0, Number(raw.maxAbsent) || 0);
  out.minScore  = Math.max(1, Math.min(100, Number(raw.minScore) || BADGE_DEFAULTS.minScore));
  return out;
}

/* الشروطُ المفعَّلةُ آلياً — إن لم يُفعَّل شيءٌ فلا شارةَ إلا باليد */
function badgeOnRules(c) { return BADGE_RULES.filter(r => c[r.k] && c[r.k].on); }

/* الشاراتُ الممنوحةُ يدوياً: على سجلّ الطالب نفسِه، لا مجموعةً جديدة.
   { "2026-03": true } */
function badgeGranted(st, ym) {
  const g = st && st.badgeGrants;
  return !!(g && typeof g === "object" && g[String(ym)]);
}

const BADGE_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
                      "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
/* أيقوناتُ الشارات — تختار الإدارةُ منها لكلّ شارةٍ أيقونتَها.
   «clock» مضافةٌ لشارة «عدم التأخّر على الدرس»؛ وما قبلها باقٍ كما كان. */
const BADGE_ICONS  = ["star", "book", "target", "trophy", "flag", "shield",
                      "graph", "check", "pen", "layers", "gift", "calendar",
                      "clock"];
/* أسماؤها عربيّةً في قائمة الاختيار — المفاتيحُ إنجليزيةٌ لأنّها مفاتيحُ ICONS */
const BADGE_ICON_AR = {
  star: "نجمة", book: "كتاب", target: "هدف", trophy: "كأس", flag: "راية",
  shield: "درع", graph: "رسمٌ بيانيّ", check: "علامةُ صحّ", pen: "قلم",
  layers: "طبقات", gift: "هديّة", calendar: "تقويم", clock: "ساعة"
};

/* تقديرُ التسميع رقماً: الدرجةُ المحفوظة إن وُجدت، وإلا فمن التقدير النصّيّ */
const GRADE_SCORE = { "ممتاز": 95, "جيد جداً": 85, "جيد": 75, "إعادة": 50 };
function badgeScoreOf(r) {
  const n = Number(r && r.score);
  if (isFinite(n) && n > 0) return n;
  const g = String((r && r.grade) || "");
  return GRADE_SCORE[g] != null ? GRADE_SCORE[g] : 0;
}

/* أيامُ الطالب في الشهر مرتَّبةً، ولكلِّ يومٍ حالُه في الشروط الأربعة.
   وأيامُه هي أيامُ حضوره المسجَّلة — فهي أيامُ حلقته لا أيامُ التقويم. */
function badgeDays(st, ym) {
  /* بلا ym: سجلُّ الطالب كلُّه — الشاراتُ لم تعُد متعلّقةً بالأشهر */
  const inM = d => !ym || String(d || "").slice(0, 7) === ym;
  const att = (studentAtt(st, ym))
    .filter(r => r && r.status && r.date);
  const recs = (studentRecs(st))
    .filter(r => r && inM(r.date));
  const asgs = (cur("assignments") || []).filter(a => a &&
    String(a.studentId) === String(st && st.id) && inM(a.date));

  /* (٧١١) الشاراتُ «مرتبطةٌ بالفترة»: تُحسب من سجلّات الفترة المعروضة وحدَها — فلا يحمل
     الطالبُ شارةَ الفصل الأوّل إلى الدورة الرمضانية، ولا تُحسب سلسلتُه عبر فترتين.
     والسجلُّ بلا فترةٍ معروفة يبقى محسوباً كما في termViewFilter */
  const _tv = viewTermId();
  if (_tv) {
    const inT = r => { const t = recordTerm(r); return !t || String(t) === String(_tv); };
    for (const arr of [att, recs, asgs]) { for (let i = arr.length - 1; i >= 0; i--) if (!inT(arr[i])) arr.splice(i, 1); }
  }
  const byDate = {};
  att.forEach(r => {
    const d = String(r.date);
    if (!byDate[d]) byDate[d] = { date: d, absent: false, late: false, recs: [], asgs: [] };
    if (String(r.status) === "غائب") byDate[d].absent = true;
    if (String(r.status) === "متأخر") byDate[d].late = true;
  });
  const touch = d => {
    if (!byDate[d]) byDate[d] = { date: d, absent: false, late: false, recs: [], asgs: [] };
    return byDate[d];
  };
  recs.forEach(r => touch(String(r.date)).recs.push(r));
  asgs.forEach(a => touch(String(a.date)).asgs.push(a));

  const minScore = badgeCfg(st).minScore;
  return Object.keys(byDate).sort().map(d => {
    const x = byDate[d];
    const errs = x.recs.reduce((n, r) =>
      n + (Number(r.errors) || 0) + (Number(r.tajweed) || 0), 0);
    const sc = x.recs.map(badgeScoreOf).filter(v => v > 0);
    const avg = sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : 0;
    return {
      date: d,
      att:    !x.absent,
      ontime: !x.absent && !x.late,
      rec:    x.recs.length > 0,
      noerr:  x.recs.length > 0 && errs === 0,
      score:  sc.length > 0 && avg >= minScore,
      /* «تسميعُ كلّ الواجبات»: ألّا يبقى من واجبات يومه معلَّق */
      asg:    x.asgs.length > 0 && x.asgs.every(a => String(a.status) === "done")
    };
  });
}

/* أطولُ سلسلةٍ متتاليةٍ تحقّق فيها الشرط — هي معنى «المدّة» */
function badgeRun(days, key) {
  let best = 0, run = 0;
  days.forEach(d => { if (d[key]) { run++; if (run > best) best = run; } else run = 0; });
  return best;
}

/* حالُ شهرٍ بعينه: "ym" على هيئة 2026-03 */
function badgeMonth(st, ym) {
  const c = badgeCfg(st);
  const days = badgeDays(st, ym);
  const on = badgeOnRules(c);

  const parts = BADGE_RULES.map(r => {
    const need = c[r.k].days, run = badgeRun(days, r.k);
    return { k: r.k, h: r.h, on: !!c[r.k].on, need, run, ok: run >= need };
  });

  const manual = badgeGranted(st, ym);
  const autoOk = on.length > 0 && parts.every(p => !p.on || p.ok);
  const earned = manual || autoOk;

  /* سببُ عدم النيل — يُقال للطالب بدل أن يبقى يخمّن */
  let why = "";
  if (!earned) {
    if (!on.length) why = "لا شرطَ مفعَّلٌ — الشارةُ تُمنح يدوياً";
    else if (!days.length) why = "لا سجلَّ لهذا الشهر بعد";
    else {
      const miss = parts.filter(p => p.on && !p.ok)[0];
      why = miss ? miss.h + ": " + toArabicDigits(miss.run) + " من " +
            toArabicDigits(miss.need) + " يوماً" : "";
    }
  }

  /* الأرقامُ القديمةُ تبقى في الناتج: شاشاتٌ ورسائلُ تقرؤها */
  const attRecs = (studentAtt(st, ym))
    .filter(r => r && r.status);
  const scores = (studentRecs(st))
    .filter(r => r && String(r.date || "").slice(0, 7) === ym)
    .map(badgeScoreOf).filter(x => x > 0);
  const avg = scores.length
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  return {
    earned, manual, parts, why,
    days: attRecs.length,
    absent: attRecs.filter(r => String(r.status) === "غائب").length,
    avg
  };
}

/* =========================================================================
   مكتبةُ الشارات — تضعها الإدارةُ بنفسها، ولا علاقةَ لها بالشهور
   -------------------------------------------------------------------------
   المواصفات: «الشاراتُ ليست متعلّقةً بالأشهر؛ من الممكن أن يحصل في الشهر
   على ثلاث شاراتٍ مثلاً: للحضور المنتظم، والتقييم العالي في الحفظ، وعدم
   التأخّر على الدرس. اجعل الشاراتِ مفتوحةً للإدارة تحدّدها بنفسها: تحدّد
   اسمها وتحدّد متطلّبات الإنجاز يدوياً».

   فالشارةُ الآن سجلٌّ مستقلٌّ: اسمٌ ونصُّ متطلّبٍ وأيقونة. ولها طريقان:
     • يدويّ: يمنحها مديرُ النظام من بطاقة الطالب متى رآه أهلاً لها.
     • آليّ اختياريّ: شرطٌ من الشروط الستّة بمدّته، يُقاس على سجلّ الطالب
       كلِّه لا على شهرٍ بعينه — فيُنال في أيّ وقت، وتُنال ثلاثٌ في شهرٍ
       واحدٍ إن تحقّقت.
   والشاراتُ تُحفظ في settings/general، والممنوحُ يدوياً في سجلّ الطالب —
   بلا مجموعةٍ جديدةٍ في القاعدة.
   ========================================================================= */
/* مَن يملك ضبطَ الشارات: مديرُ المسجد ومديرُ المجمّع والمشرف.
   ومديرُ النظام ومالكُه لا يَضبطان ولا يريان القسمَ أصلاً — بطلبٍ صريح:
   «يتحكّم بها مشرفٌ أو مديرُ المسجد أو مشرفٌ أو مديرُ المجمّع وشِلْها من
   مدير النظام». */
function badgeMay() {
  const r = meUser().role || "";
  return isMgrRole(r);
}
window.badgeMay = badgeMay;
const BADGE_DENY_MSG = "ضبطُ الشارات من صلاحية مدير المسجد أو مدير المجمّع";

/* المكتبةُ تُحفظ في مستندٍ مستقلٍّ (settings/badges) لا يحمل إلا مفتاحَها،
   على منوال settings/teacherPerms: قاعدةُ الخادم تفتح هذا المستندَ وحدَه
   لمدير المنشأة، فلو كُتبت كتلةُ الإعدادات كلُّها لداس بها النظامَ كلَّه.
   والمفتاحُ badgeLib جديدٌ لا يصطدم بما في settings/general — فالدمجُ في
   loadSettings بترتيب المعرّفات، وما حُفظ قديماً في badgeList يبقى يُقرأ
   احتياطياً فلا يضيع. */
function badgeLib() {
  const l = (DB.settings || {}).badgeLib;
  return l && typeof l === "object" ? l : null;
}

const BADGE_SEED = [
  { id: "b-att",   name: "الحضور المنتظم",       icon: "check",
    req: "حضورٌ متّصلٌ بلا غيابٍ ثمانيةَ أيامٍ متتالية.",
    rule: "att",    days: 8, on: true },
  { id: "b-score", name: "التقييم العالي في الحفظ", icon: "star",
    req: "تقديرٌ عالٍ في التسميع خمسةَ أيامٍ متتالية.",
    rule: "score",  days: 5, on: true },
  { id: "b-time",  name: "عدم التأخّر على الدرس",  icon: "clock",
    req: "حضورٌ في الموعد بلا تأخّرٍ عشرةَ أيامٍ متتالية.",
    rule: "ontime", days: 10, on: true }
];

function badgeNorm(b, i) {
  const o = b && typeof b === "object" ? b : {};
  const rk = BADGE_RULES.some(r => r.k === o.rule) ? String(o.rule) : "";
  return {
    id:   String(o.id || ("bg" + (i + 1))),
    name: String(o.name || "شارة"),
    req:  String(o.req || ""),
    icon: BADGE_ICONS.indexOf(String(o.icon)) > -1 ? String(o.icon) : "trophy",
    rule: rk,
    days: Math.max(1, Math.min(365, Number(o.days) || 8)),
    on:   o.on !== false
  };
}

/* الشاراتُ المعرَّفة — ما ضبطته الإدارةُ، وإلا ثلاثُ شاراتٍ ابتدائيةٌ
   تُعدَّل أو تُحذف. */
function badgeRaw() {
  const l = badgeLib();
  if (l && Array.isArray(l.list)) return l.list;
  const old = (DB.settings || {}).badgeList;     /* ما حُفظ قبل الفصل */
  return Array.isArray(old) ? old : BADGE_SEED;
}
function badgeList() {
  return badgeRaw().map(badgeNorm).filter(b => b.on);
}
function badgeListAll() {
  return badgeRaw().map(badgeNorm);
}
window.badgeList = badgeList;

/* ما مُنح للطالب يدوياً: { "b-att": {ts, by} } في سجلّه */
function badgeAwards(st) {
  const g = st && st.badgeAwards;
  return g && typeof g === "object" ? g : {};
}
function badgeAwarded(st, id) { return !!badgeAwards(st)[String(id)]; }

/* حالُ شارةٍ لطالب: مُنحت يدوياً، أو تحقّق شرطُها في سجلّه كلِّه */
function badgeState(st, b) {
  const manual = badgeAwarded(st, b.id);
  if (!b.rule) {
    return { earned: manual, manual, run: 0, need: 0,
             why: manual ? "" : "تُمنح من الإدارة" };
  }
  const days = badgeDays(st);                 /* السجلُّ كلُّه لا شهرٌ بعينه */
  const run = badgeRun(days, b.rule);
  const earned = manual || run >= b.days;
  const rl = BADGE_RULES.find(r => r.k === b.rule);
  return {
    earned, manual, run, need: b.days,
    why: earned ? "" : (rl ? rl.h + ": " + toArabicDigits(run) + " من " +
         toArabicDigits(b.days) + " يوماً" : "")
  };
}
window.badgeState = badgeState;

/* السنواتُ التي للطالب فيها سجلّ — من الأحدث */
function badgeYears(st) {
  const ys = {};
  (studentAtt(st)).forEach(r => {
    const y = String(r.date || "").slice(0, 4); if (y) ys[y] = 1;
  });
  (studentRecs(st)).forEach(r => {
    const y = String(r.date || "").slice(0, 4); if (y) ys[y] = 1;
  });
  const now = String(new Date().getFullYear());
  ys[now] = 1;
  return Object.keys(ys).sort().reverse();
}

window.badgeWhy = function (id) {
  const st = activeStudent();
  if (!st) return;
  const b = badgeList().find(x => String(x.id) === String(id));
  if (!b) return;
  const s = badgeState(st, b);
  const c = badgeCfg(st);
  const rl = b.rule ? BADGE_RULES.find(r => r.k === b.rule) : null;

  openModal("شارة " + b.name, s.earned ? "نلتَها — أحسنت" : "لم تُنَل بعد",
    `${noteCard(s.manual
      ? "منحَكَ إيّاها مديرُ النظام تقديراً لك."
      : (s.earned ? "أتممتَ متطلّبَ هذه الشارة — أحسنت."
                  : (b.req || "تُمنح من الإدارة متى رأتك أهلاً لها.")))}
     <div class="bdg-rule">
       ${b.req ? `<div class="kv"><span>المتطلَّب</span><strong>${esc(b.req)}</strong></div>` : ""}
       ${rl ? `<div class="kv"><span>${esc(rl.h)}</span>
         <strong class="${s.run >= s.need ? "bdg-ok" : "bdg-no"}">${
           toArabicDigits(s.run)} من ${toArabicDigits(s.need)} يوماً</strong></div>`
            : `<div class="kv"><span>طريقةُ النيل</span><strong>تُمنح يدوياً</strong></div>`}
       ${c.note ? `<div class="kv"><span>شرطُ معلّمك</span><strong>${
         esc(c.note)}</strong></div>` : ""}
     </div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

/* بطاقةُ الشارات في تقارير الطالب */
function badgeCard(st) {
  if (!st || !badgeCfg(st).on) return "";
  const list = badgeList();
  if (!list.length) return "";

  /* شارةٌ لكلّ تعريفٍ وضعته الإدارة — والمنالُ في أيّ وقتٍ لا في شهرٍ
     بعينه، فقد يَنال ثلاثاً في شهرٍ واحد. */
  const cells = list.map(b => {
    const s = badgeState(st, b);
    return `<button type="button" class="bdg${s.earned ? " on" : ""}"
      onclick="window.badgeWhy('${jsAttr(b.id)}')"
      title="${esc(s.earned ? "نلتَها" : (s.why || b.req))}">
      <span class="bdg-c">${ic(b.icon, 26)}</span>
      <span class="bdg-m">${esc(b.name)}</span>
    </button>`;
  }).join("");
  const got = list.filter(b => badgeState(st, b).earned).length;

  const c0 = badgeCfg(st);
  return `<div class="card trp-card bdg-wrap">
    <div class="bdg-top">${ic("trophy", 16)}
      <span>${toArabicDigits(got)} من ${toArabicDigits(list.length)} شارة.
      اضغطْ على أيّ شارةٍ لتعرف متطلّبَها وما بلغتَه منه.</span></div>
    ${c0.note ? `<div class="bdg-note">${ic("flag", 14)}
      <span><strong>شرطُ معلّمك:</strong> ${esc(c0.note)}</span></div>` : ""}
    <div class="bdg-year"><div class="bdg-grid">${cells}</div></div>
  </div>`;
}

/* =========================================================================
   نتائجُ الاختبارات عند الطالب ووليّ أمره (٤٣٢)
   -------------------------------------------------------------------------
   مسارُ الاختبار يمضي من المعلّم إلى المشرف إلى المدير، ثمّ لا شاشةَ عند
   الطالب تعرض نتيجتَه. فتُعرض هنا نتائجُه المعتمدةُ والموثَّقة وحدَها —
   ما لم يُعتمد بعدُ لا يُعرض درجةً قد تتغيّر.
   ========================================================================= */
function stuExamResults(st) {
  const done = (cur("exams") || []).filter(e => e && String(e.studentId) === String(st.id) &&
                                               (e.stage === "approved" || e.stage === "documented"))
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const pending = (cur("exams") || []).filter(e => e && String(e.studentId) === String(st.id) &&
                                                  e.stage !== "approved" && e.stage !== "documented" &&
                                                  e.stage !== "incomplete").length;
  const rows = done.map(e => `<tr>
      <td>${esc(e.part || e.title || "—")}</td>
      <td class="pt-num">${esc(e.date ? toArabicDigits(e.date) : "—")}</td>
      <td class="pt-num">${e.score == null || e.score === "" ? "—" : toArabicDigits(e.score)}</td>
      <td>${esc(e.result || "—")}</td></tr>`).join("");
  return `<div class="tsc-h">نتائج الاختبارات</div>
    <div class="card trp-card">${done.length
      ? `<div class="pt-scroll"><table class="ptable"><thead><tr><th>الاختبار</th><th>التاريخ</th><th>الدرجة</th><th>التقدير</th></tr></thead>
          <tbody>${rows}</tbody></table></div>`
      : `<div class="muted" style="padding:10px 4px;font-size:13px">لا نتائج معتمدة بعد.</div>`}
      ${pending ? `<div class="muted" style="padding:6px 4px;font-size:12.5px">${toArabicDigits(pending)} اختبارٌ قيد الإجراء — تظهر نتيجتُه بعد اعتمادها.</div>` : ""}
    </div>`;
}

function studentReports() {
  const st = activeStudent();
  if (!st) return noKidPage("تقاريري", "");

  const s = stuStats(st);
  const p = v => s.total ? Math.round(v / s.total * 100) : 0;

  const card = (h, v, t, sub) => `<div class="tsc-card ${t || ""}">
    <span class="tsc-lbl">${esc(h)}</span>
    <b class="tsc-val">${v}</b>
    ${sub ? `<span class="tsc-sub">${sub}</span>` : ""}
  </div>`;

  const attCards = [
    card(attLabel("حاضر"),   toArabicDigits(s.present), "tsc-ok",   toArabicDigits(p(s.present)) + "٪"),
    card(attLabel("غائب"),   toArabicDigits(s.absent),  "tsc-bad",  toArabicDigits(p(s.absent)) + "٪"),
    card(attLabel("متأخر"),  toArabicDigits(s.late),    "tsc-warn", toArabicDigits(p(s.late)) + "٪"),
    card(attLabel("مستأذن"), toArabicDigits(s.excused), "tsc-lvl",  toArabicDigits(p(s.excused)) + "٪")
  ].join("");

  const perfCards = [
    card("التسميعات",      toArabicDigits(s.recs),   "tsc-ok"),
    card("تسميعاتٌ باليوم", toArabicDigits(s.perDay), "tsc-lvl"),
    card("أوجهٌ محفوظة",    toArabicDigits(s.faces),  "tsc-ok"),
    card("مراجعات",        toArabicDigits(s.review), "tsc-warn")
  ].join("");

  const pathCards = [
    card("المستوى الحالي", esc(String(s.level)), "tsc-lvl"),
    card("تقدّمه فيه",     toArabicDigits(s.pct) + "٪", "tsc-ok"),
    card("مستوياتٌ أُنجزت", toArabicDigits(s.levels), "tsc-lvl"),
    card("تاريخ الانضمام", s.joined ? toArabicDigits(s.joined) : "—", "tsc-lvl")
  ].join("");

  return `<div class="page">
    ${pageHead("تقاريري", esc(st.name || ""), pdfBtn("تقاريري — " + (st.name || "")))}
    ${kidSwitcher()}

    ${stuAppOn("reports.att") ? `<div class="tsc-h">إحصاء الحضور</div>
    <div class="card trp-card"><div class="tsc-four">${attCards}</div></div>` : ""}

    ${stuAppOn("reports.perf") ? `<div class="tsc-h">إحصاء التسميع</div>
    <div class="card trp-card"><div class="tsc-four">${perfCards}</div></div>` : ""}

    ${stuAppOn("reports.path") ? `<div class="tsc-h">المسار</div>
    <div class="card trp-card"><div class="tsc-four">${pathCards}</div></div>` : ""}

    ${stuAppOn("reports.exams") ? stuExamResults(st) : ""}

    ${stuAppOn("reports.qmap") ? `<div class="tsc-h">خريطة التقدم في القرآن</div>
    ${quranMapCard(st)}` : ""}

    ${stuAppOn("reports.badges") && badgeCfg(st).on
      ? `<div class="tsc-h">الشارات</div>${badgeCard(st)}` : ""}
  </div>`;
}

/* نافذةُ الإعدادات: بياناتُه وما يملك تعديلَه منها، ثمّ كلمةُ المرور والخروج */
function studentSettings() {
  const st = activeStudent();
  const u = (STATE && STATE.user) || {};

  /* شكلُ «المزيد» المطلوب: ترويسةٌ خضراء، ثمّ مجموعاتُ صفوفٍ لكلٍّ أيقونتُها
     وسهمُها، ثمّ الخروجُ أحمرَ في صفٍّ مستقلّ، ثمّ رقمُ الإصدار. */
  const place = st ? [st.mosque || "", (complexName(st.complexId))].filter(Boolean).join(" · ") : "";

  const row = (icon, label, act) => `<button type="button" class="mre-row" ${act}>
    <span class="mre-ic">${ic(icon, 17)}</span>
    <span class="mre-lbl">${esc(label)}</span>
    <span class="mre-go">${ic("arrowLeft", 15)}</span>
  </button>`;

  const group = (title, rows) => `<div class="mre-h">${esc(title)}</div>
    <div class="card mre-card">${rows}</div>`;

  return `<div class="page mre-page">
    <div class="mre-hero">
      <span class="mre-av">${st && st.photo
        ? `<img src="${esc(st.photo)}" alt="">` : ic("user", 22)}</span>
      <span class="mre-who">
        <strong>${esc((st && st.name) || u.name || "—")}</strong>
        ${place ? `<small>${esc(place)}</small>` : ""}
      </span>
    </div>

    ${group("الحساب",
      row("user", "الملف الشخصي", `onclick="window.stuProfileOpen()"`) +
      row("lock", "تغيير كلمة المرور", `onclick="window.stuPassReset()"`))}

    ${group("التعلّم",
      (stuAppOn("show.mushaf") ? row("book", "المصحف التفاعلي", `data-action="nav" data-page="mushaf"`) : "") +
      (stuAppOn("show.reports") ? row("report", "تقاريري", `data-action="nav" data-page="reports"`) : "") +
      (stuAppOn("show.store") ? row("gift", "المتجر", `data-action="nav" data-page="store"`) : ""))}

    <div class="card mre-card">
      <button type="button" class="mre-row mre-out"
        onclick="window.tchLogout && window.tchLogout()">
        <span class="mre-lbl">${ic("lock", 16)} تسجيل الخروج</span>
      </button>
    </div>

    <div class="mre-ver">الإصدار ${toArabicDigits(String(
      (typeof APP_BUILD !== "undefined" && APP_BUILD) || ""))}</div>
  </div>`;
}

/* جهةُ التعديل: بياناتُ الطالب الأساسيةُ من إدارة المجمّع، فيُدَلُّ عليها
   باسمها ومديرِها وجوّالِه إن سُجّل — لا بعبارةٍ عامّةٍ لا تُرشد إلى أحد. */
function stuAdminContact(st) {
  const cx = (cur("complexes") || []).find(x =>
    String(x.id) === String((st && st.complexId) != null ? st.complexId : "")) || null;
  const nm  = (cx && cx.name) || (complexName(st && st.complexId)) || "";
  const mgr = cx && cx.manager && cx.manager !== "—" ? String(cx.manager) : "";
  const tel = cx && cx.phone   && cx.phone   !== "—" ? String(cx.phone)   : "";

  const bits = [];
  if (nm)  bits.push(`<div class="kv"><span>الجهة</span><strong>${esc(nm)}</strong></div>`);
  if (mgr) bits.push(`<div class="kv"><span>المسؤول</span><strong>${esc(mgr)}</strong></div>`);
  if (tel) bits.push(`<div class="kv"><span>الجوال</span>
    <strong><a class="stp-tel" href="tel:${esc(tel.replace(/[^\d+]/g, ""))}"
      dir="ltr">${esc(toArabicDigits(tel))}</a></strong></div>`);

  return `<div class="card stp-help">
    <div class="stp-help-h">${ic("info", 15)} تعديلُ بقيّة البيانات</div>
    <p class="stp-help-p">الاسمُ ورقمُ الهوية والحلقةُ والمسجدُ والمجمّع تُدار من
      إدارة المجمّع، فلا تُعدَّل من هنا حفظاً لسلامة السجلّ. ولتعديل أيٍّ منها
      راجِع إدارةَ مجمّعك${mgr || tel ? " على ما يلي" : ""}، أو كلّم معلّمَ حلقتك
      ليرفع طلبَك إليها.</p>
    ${bits.length ? `<div class="stp-help-kv">${bits.join("")}</div>` : ""}
  </div>`;
}

/* الملفُّ الشخصيّ: بياناتُه وما يملك تعديلَه — الصورةُ والبريدُ وحدَهما */
window.stuProfileOpen = function () {
  const st = activeStudent();
  if (!st) { showToast("لا طالبَ مفتوح", "warn"); return; }
  const u = (STATE && STATE.user) || {};

  const rows = [
    ["الاسم",      st.name || u.name || "—"],
    /* الأرقامُ عربيةٌ في كلّ الواجهة — ورقمُ الهوية كان يُعرض لاتينياً */
    ["رقم الهوية", toArabicDigits(String(st.nid || st.id || "—"))],
    ["الحلقة",     st.circle || "—"],
    ["المسجد",     st.mosque || "—"],
    ["المجمّع",    (complexName(st.complexId)) || "—"]
  ].map(([h, v]) => `<div class="kv stp-ro"><span>${esc(h)}</span>
      <strong>${esc(String(v))} <i class="stp-lock" title="لا يُعدَّل من هنا">${
        ic("lock", 11)}</i></strong></div>`).join("");

  openModal("الملف الشخصي", esc(st.name || ""),
    `${studentProfileCard(st)}
     <div class="card trp-card">${rows}
       <div class="field full" style="margin-top:12px">
         <label>البريد الإلكتروني</label>
         <input id="stuMail" type="email" dir="ltr"
           value="${esc(String(st.email || u.email || ""))}">
       </div>
       ${noteCard("الصورةُ والبريدُ وحدَهما يُعدَّلان — وما سواهما معروضٌ للاطّلاع.")}
     </div>
     ${stuAdminContact(st)}`,
    `<button class="btn btn-primary" onclick="window.stuMailSave()">${
      ic("check", 16)} حفظ البريد</button>
     <button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

window.stuMailSave = function () {
  const st = activeStudent();
  if (!st) { showToast("لا طالبَ مفتوح", "warn"); return; }
  const v = String(val("#stuMail") || "").trim().toLowerCase();
  if (v && v.indexOf("@") < 1) { showToast("بريدٌ غير صحيح", "warn"); return; }
  st.email = v;
  /* البريدُ وحدَه: القواعدُ لا تجيز للطالب ووليّه غيرَه في السجلّ، وكان
     النجاحُ يُعلن قبل أن يُعرف مصيرُ الكتابة (٤٣٠) */
  Promise.resolve(persistPatch("students", st, ["email"])).then(ok => {
    if (ok === false) return;               /* رُفض: رسالتُه من persistPatch */
    showToast("حُفظ بريدُك", "success");
    mount();
  });
};

/* تغييرُ كلمة المرور: بصفحة الاستعادة نفسِها التي يستعملها المعلّم */
window.stuPassReset = function () {
  openModal("تغيير كلمة المرور", "",
    noteCard("تُغيَّر كلمةُ المرور من صفحة الاستعادة بالتحقّق من جوّالك أو بريدك."),
    `<a class="btn btn-primary" href="reset.html">${ic("lock", 16)} فتح صفحة التغيير</a>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

/* سجلُّ نقاط الطالب — المقدار والتاريخ والسبب، نصّت عليه المواصفات */
function stuPointsLog(st) {
  const list = (cur("pointsLog") || [])
    .filter(x => x && String(x.studentId) === String((st && st.id) || ""))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));

  if (!list.length) return `<div class="card" style="margin-top:18px">
    <div class="section-head"><h3>سجلّ نقاطي</h3></div>
    ${emptyState("لا حركاتٍ بعد", "كلّ نقطةٍ تُمنح لك أو تُخصم تظهر هنا بسببها وتاريخها.")}
  </div>`;

  const shown = list.slice(0, 100);
  return `<div class="card" style="margin-top:18px">
    <div class="section-head"><h3>سجلّ نقاطي</h3>
      <span class="muted" style="font-size:11.5px">${toArabicDigits(list.length)} حركة</span></div>
    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
      <tbody>${shown.map(x => {
        const n = Number(x.n) || 0;
        /* السببُ يُكتب في why عند المنح والخصم — وكان لا يُقرأ فيظهر «—» */
        const why = x.why || x.reason || x.note || "—";
        return `<tr>
          <td class="pt-num"><strong class="${n < 0 ? "pts-minus" : "pts-plus"}">${
            (n < 0 ? "−" : "+") + toArabicDigits(Math.abs(n))}</strong>
            <small class="pts-unit">نقاط</small></td>
          <td>${esc(why)}</td>
          <td class="muted" style="font-size:12px">${esc(x.date || "")}</td>
        </tr>`;
      }).join("")}</tbody></table></div></div>
    ${list.length > shown.length
      ? `<div class="muted" style="font-size:11.5px;text-align:center;padding:8px">
          تُعرض آخر ${toArabicDigits(shown.length)} حركة</div>` : ""}
  </div>`;
}

/* =========================================================================
   موقعُ الطالب — الشكلُ المطلوب
   -------------------------------------------------------------------------
   الرئيسيةُ كما في الصورة: ترويسةٌ خضراءُ داكنةٌ فيها تحيّةُ الوقت وصورتُه
   واسمُه ومسجدُه ومجمّعُه وجرسٌ ومحادثات، ثمّ «استريكاتي» ثلاثَ بطاقاتٍ
   داخل الترويسة، ثمّ بطاقةُ «مهام اليوم» بتبويباتها الثلاثة.

   والستريكاتُ من المواصفات: «مؤشرات تحفيزية تعتمد على استمرار الطالب دون
   انقطاع»، و«إذا سجّلت الإدارةُ الطالبَ مستأذنًا فلا ينقطع الستريك».
   تُحسب من سجلّات الحضور والتسميع المحفوظة ولا تُخزَّن.
   ========================================================================= */

/* تحيّةُ الوقت */
function stuGreet() {
  const h = new Date().getHours();
  if (h < 12) return "صباح الخير";
  if (h < 17) return "طاب يومك";
  return "مساء الخير";
}

/* يومٌ قبل يوم */
function stuPrevDay(iso, n) {
  const d = new Date(String(iso || todayISO()) + "T12:00:00");
  d.setDate(d.getDate() - (Number(n) || 1));
  return d.toISOString().slice(0, 10);
}

/* =========================================================================
   الستريكات — ثلاثٌ: الحضور · التسميع · التسميع بلا أخطاء
   -------------------------------------------------------------------------
   تُعدّ من اليوم إلى الوراء: يومٌ مُرضٍ يزيد، ويومُ الاستئذان يُتخطّى ولا
   يقطع، وأوّلُ يومٍ مخالفٍ أو بلا سجلٍّ يوقف العدّ.
   ========================================================================= */
function stuStreaks(st) {
  const att = (studentAtt(st)) || [];
  const recs = (studentRecs(st)) || [];

  const byDay = {};
  att.forEach(a => { if (a && a.date) byDay[String(a.date)] = String(a.status || ""); });

  const recDays = {}, cleanDays = {};
  recs.forEach(r => {
    if (!r || !r.date) return;
    const d = String(r.date);
    recDays[d] = (recDays[d] || 0) + 1;
    const e = Number(r.errors) || 0;
    if (cleanDays[d] !== false) cleanDays[d] = (e === 0);
    if (e > 0) cleanDays[d] = false;
  });

  const run = ok => {
    let n = 0, d = todayISO();
    for (let i = 0; i < 400; i++) {
      const s = byDay[d];
      if (s === "مستأذن") { d = stuPrevDay(d, 1); continue; }   /* لا يقطع */
      if (!ok(d, s)) break;
      n++; d = stuPrevDay(d, 1);
    }
    return n;
  };

  return {
    att:   run((d, s) => s === "حاضر" || s === "متأخر"),
    recite: run(d => !!recDays[d]),
    clean: run(d => !!recDays[d] && cleanDays[d] === true)
  };
}

/* ترويسةُ الطالب وستريكاتُه — كتلةٌ واحدةٌ خضراءُ في صدر الرئيسية */
function stuHero(st) {
  const u = (STATE && STATE.user) || {};
  const s = stuStreaks(st);
  const place = [st.mosque || "", (complexName(st.complexId))].filter(Boolean).join(" · ");

  const kids = (myKids()) || [];
  const many = u.role === "parent" && kids.length > 1;

  const cards = [
    ["استمرارية الحضور",  s.att],
    ["استمرارية التسميع", s.recite],
    ["التسميع بلا أخطاء", s.clean]
  ].map(([h, n]) => `<div class="shx-card">
      <span class="shx-fire">${ic("star", 15)}</span>
      <b class="shx-num">${toArabicDigits(n)}</b>
      <span class="shx-day">يوم</span>
      <span class="shx-lbl">${esc(h)}</span>
    </div>`).join("");

  const streaks = stuAppOn("home.streaks");
  return `<div class="shx">
    <div class="shx-top">
      <span class="shx-btns">
        <button type="button" class="shx-ic" title="التنبيهات"
          data-action="nav" data-page="notifications">${ic("bell", 18)}</button>
        ${stuAppOn("chat") ? `<button type="button" class="shx-ic" title="المحادثات"
          onclick="window.openMsgPanel && window.openMsgPanel()">${ic("chat", 18)}</button>` : ""}
      </span>
      <span class="shx-who">
        <small class="shx-greet">${esc(stuGreet())}</small>
        <strong class="shx-name"${many ? ` role="button" onclick="window.kidPickOpen && window.kidPickOpen()"` : ""}>${
          esc(st.name || "—")}${many ? " " + ic("arrowDown", 14) : ""}</strong>
        ${place ? `<small class="shx-place">${ic("mosque", 12)} ${esc(place)}</small>` : ""}
      </span>
      <span class="shx-av">${st.photo
        ? `<img src="${esc(st.photo)}" alt="">`
        : ic("user", 22)}</span>
    </div>

    ${streaks ? `<div class="shx-h">${ic("star", 14)} استريكاتي</div>
    <div class="shx-cards">${cards}</div>` : ""}
  </div>`;
}

/* قائمةُ الأبناء لوليّ الأمر — تُفتح بالضغط على الاسم */
window.kidPickOpen = function () {
  const kids = (myKids()) || [];
  if (!kids.length) return;
  openModal("أبنائي", "",
    `<div class="tat-list">${kids.map(k => `<button type="button" class="tat-row"
      style="width:100%;cursor:pointer;text-align:start"
      onclick="window.pickKid && window.pickKid('${jsAttr(k.id)}'); window.closeModal && closeModal();">
      <span class="tat-av">${k.photo ? `<img src="${esc(k.photo)}" alt="">` : ic("user", 16)}</span>
      <span class="tat-name">${esc(k.name || "—")}</span>
    </button>`).join("")}</div>`, "");
};

/* =========================================================================
   مهامُّ اليوم — الدرسُ السابق ودرسُ اليوم والدرسُ القادم
   -------------------------------------------------------------------------
   المواصفات: «قسم بعنوان الدرس وفيه ثلاثة خيارات… يمكن للطالب التنقل بينها
   والاطلاع على تفاصيل كل درس»، وكلُّ واجبٍ في شريطٍ مستقلٍّ بنوعه ونطاقه
   وحالة تسميعه.
   ========================================================================= */
const SLSN = { tab: "today" };
window.stuLessonTab = function (k) { SLSN.tab = String(k || "today"); mount(); };

function stuLessonDate() {
  const t = todayISO();
  if (SLSN.tab === "next") {
    const _st = activeStudent();
    const _sid = (_st && _st.id) || meUser().studentId || "";
    return _sid && typeof nextLessonDay === "function" ? nextLessonDay(_sid, t) : stuPrevDay(t, -1);
  }
  return SLSN.tab === "prev" ? stuPrevDay(t, 1) : t;
}

function stuLessonRows(st) {
  const d = stuLessonDate();
  const list = dutiesOfDay(st.id, d);
  /* «يجب أن يكون من آيةٍ وإلى آية»: هذه الشاشةُ كانت تعرض المبتدأ وحدَه
     — «حفظ جديد: من الفاتحة (٧)» — لأنّ منتهى الواجب يُحسب من المقدار
     ولا يُكتب في السجلّ قبل تثبيته، وسائرُ الشاشات تمرّ بالحاسب
     (tstuPreEnds) وهذه لا تمرّ. فصارت تمرّ به كأخواتها: حسابٌ للعرض في
     ذاكرةٍ مؤقّتة، لا كتابةَ فيه ولا تبديلَ لسجلّ. */
  try { tstuPreEnds(list); } catch (e) {}

  if (!list.length) {
    return `<div class="ntf-empty">${SLSN.tab === "next"
      ? "لا واجباتٍ مقرّرةٌ للدرس القادم بعد"
      : "لا واجباتِ هذا اليوم"}</div>`;
  }

  return `<div class="sls-list">${list.map(a => {
    /* المقياسُ نفسُه عند المعلّم: شاشتان لا تختلفان على واجبٍ واحد */
    const done = asgDone(a);
    const t = hwType(String(a.kind || "").replace("_makeup", ""));
    const rng = stuRangeText(a);
    /* الحالةُ على حقيقتها: «دون الحدّ» و«فات» و«بعذر» كانت تُعرض كلُّها
       «في انتظار التسميع»، فيقرأ الطالبُ أنه لم يُسمِّع بعدُ وقد سمَّع. */
    const stx = done ? "سُمِّع"
      : (a.status && a.status !== "pending" && typeof ASG_TEXT !== "undefined"
         && ASG_TEXT[a.status]) || "في انتظار التسميع";
    /* الصفُّ زرٌّ يفتح المصحفَ على أوّل آيةٍ من الواجب — إن كان له موضع */
    const can = !!a.fromS;
    return `<${can ? "button type=\"button\"" : "div"} class="sls-row${done ? " on" : ""}"
        style="--sls-k:${esc(t.color || "#0b7f83")}"${can
        ? ` onclick="window.stuOpenDuty('${jsAttr(String(a.id))}')"
            title="افتح المصحفَ على موضع هذا الواجب"` : ""}>
      <span class="sls-tick${done ? " on" : ""}"
        role="img" aria-label="${done ? "سُمِّع" : "لم يُسمَّع بعد"}">${ic("check", 14)}</span>
      <span class="sls-mid">
        <span class="sls-line"><strong>${esc(a.kindName || t.h || a.kind || "واجب")}:</strong>${
          rng ? ` <span class="sls-rng">${esc(rng)}</span>` : ""}</span>
        <small class="sls-st${done ? " on" : ""}">${esc(stx)}</small>
      </span>
      ${can ? `<span class="sls-go" aria-hidden="true">${ic("arrowLeft", 16)}</span>` : ""}
    </${can ? "button" : "div"}>`;
  }).join("")}</div>`;
}

/* =========================================================================
   ضغطُ الطالب على واجبه يفتح المصحفَ على موضعه
   -------------------------------------------------------------------------
   «يفتح له الواجبَ على المصحف من أماكن الآيات المحدَّدة بالضبط في الواجب
   من حيث كان، وحفظٌ أو مراجعة»: يُحسب وجهُ أوّل آيةٍ من الواجب ويُفتح
   عليه مباشرةً، وتُظلَّل الآية. ولا يُكتب شيء: الصفُّ بابٌ إلى المصحف لا
   إقرارٌ بالتسميع — والتسميعُ وتقديرُه يبقيان بيد المعلّم.
   ========================================================================= */
window.stuOpenDuty = function (id) {
  const sid = meUser().studentId || "";
  /* (E10) المعروضُ أوّلاً: ما تعرضه الشاشةُ (dutiesOfDay — بموضعه المحدَّث) يسبق المحفوظ —
     كان المحفوظُ القديمُ يسبقه، فيُعرض «٣:١٠» ويُفتح «٢:١» */
  const list = dutiesOfDay(sid, stuLessonDate()).concat(cur("assignments") || []);
  const a = list.find(x => x && String(x.id) === String(id));
  if (!a) { showToast("الواجب غير موجود", "warn"); return; }
  if (!a.fromS) { showToast("لا موضعَ محدَّدٌ لهذا الواجب", "warn"); return; }
  if (typeof window.Quran === "undefined" || !window.Quran.locate) {
    showToast("محرّك المصحف غير متاح", "warn"); return;
  }
  window.Quran.locate(Number(a.fromS), Number(a.fromA) || 1).then(loc => {
    if (!loc) { showToast("تعذّر تحديد صفحة الآية", "warn"); return; }
    const m = mushaf();
    m.page = loc.page;
    m.marks = {};
    m.hl = Number(a.fromS) + ":" + (Number(a.fromA) || 1);
    STATE.page = "mushaf";
    mount();
  }).catch(() => showToast("تعذّر تحميل موضع الآية", "warn"));
};

/* نطاقُ الواجب بصيغة «من سورة (آية) إلى سورة (آية)» — كما طُلب في بطاقة
   الطالب. وتبقى tstuRange على صيغتها لشاشات المعلّم التي تستعملها. */
function stuRangeText(a) {
  /* واجبُ السرد قبل تسميعه: مداه يُدخله المعلّم (٤٦٤) */
  if (a && String(a.kind || "").replace("_makeup", "") === "sard" && !a.fromS) return "البدايةُ والنهايةُ يحدّدهما المعلّم";
  if (!a || !a.fromS) return "";
  /* «اسمُ السورة يظهر في البيانات الخارجيّة»: كان السطرُ يقول «سورة 8».
     وفهرسُ المصحف يُجلب عند أوّل حاجةٍ إليه، ولم يكن أحدٌ يطلبه في هذه
     الشاشة — فيبقى الاسمُ رقماً أبداً. فيُطلب هنا (الطلبُ لا يتكرّر:
     reciteLoadSurahs تعود فوراً إن كان محمَّلاً أو قيد التحميل)، وهي
     تُنادي mount() حين يصل فيُعاد الرسمُ بالاسم. */
  const nm = s => {
    const n = (surahName(s)) || "";
    if (n) return n;
    try { reciteLoadSurahs(); } catch (e) {}
    return "سورة " + toArabicDigits(s);
  };
  /* بالعدّ المعروضِ نفسِه الذي يحدّده المعلّمُ في صحيفة الواجب */
  const one = (s, y, st) => nm(s) + " (" +
    toArabicDigits(asgAyahShown(s, y || 1, !!st)) + ")";
  const from = "من " + one(a.fromS, a.fromA, true);
  if (!a.toS && String(a.kind || "").replace("_makeup", "") === "sard") return from + " — النهايةُ يحدّدها المعلّم";
  return a.toS ? from + " إلى " + one(a.toS, a.toA) : from;
}

function stuTasksCard(st) {
  const d = stuLessonDate();
  const tabs = [["prev", "الدرس السابق"], ["today", "درس اليوم"], ["next", "الدرس القادم"]]
    .map(([k, h]) => `<button type="button" class="sls-tab${SLSN.tab === k ? " on" : ""}"
      onclick="window.stuLessonTab('${k}')">${esc(h)}</button>`).join("");

  const pts = Number(st.points) || 0;

  return `<div class="card sls-card">
    <div class="sls-head">
      <strong>${ic("book", 17)} مهام اليوم</strong>
      <span class="sls-date">${ic("calendar", 13)} ${toArabicDigits(d)}</span>
    </div>
    <div class="sls-tabs">${tabs}</div>
    <div class="sls-pts">النقاط: <b>${toArabicDigits(pts)}</b></div>
    ${stuLessonRows(st)}
  </div>`;
}

function studentProfileCard(st) {
  if (!st) return "";

  const me = (STATE && STATE.user) || {};
  /* وليُّ الأمر يرفع لأبنائه كذلك — هو من يملك صورَهم غالباً */
  const canEdit = me.role === "student" || me.role === "parent";

  const pl = (cur("plans") || []).find(p => String(p.studentId) === String(st.id));
  const bits = [
    ["الحلقة",  st.circle  || "—"],
    ["المعلّم", st.teacher || "—"],
    ["البرنامج", (pl && pl.program) || st.program || "—"],
    ["المستوى", (pl && pl.level) || st.level || "—"]
  ];

  return `<div class="card stp-card">
    <div class="stp-top">
      <div class="stp-av" id="stp_av">${st.photo
        ? `<img src="${esc(st.photo)}" alt="">`
        : `<span>${initials(st.name)}</span>`}</div>

      <div class="stp-id">
        <strong>${esc(st.name || "—")}</strong>
        <div class="muted">${esc(st.mosque || st.circle || "")}</div>
        ${canEdit ? `<div class="stp-acts">
          <button class="btn btn-soft btn-sm"
            onclick="document.getElementById('stp_input').click()">
            ${ic("plus", 14)} ${st.photo ? "تغيير الصورة" : "إضافة صورة"}</button>
          ${st.photo ? `<button class="btn btn-ghost btn-sm"
            onclick="window.pfClear('students','${jsAttr(st.id)}')">${ic("x", 14)} إزالة</button>` : ""}
        </div>` : ""}
      </div>
    </div>

    <div class="stp-bits">
      ${bits.map(([h, v]) => `<div><span>${esc(h)}</span><b>${esc(v)}</b></div>`).join("")}
    </div>

    ${canEdit ? `<input type="file" id="stp_input" accept="image/*" style="display:none"
      onchange="window.pfPick(this, 'students', '${jsAttr(st.id)}')">` : ""}
  </div>`;
}

/* رفعُ صورة الطالب صار في pfPick المشتركة مع المعلّم: نسختان لشيءٍ
   واحد تفترقان بأوّل تعديلٍ في إحداهما. */

function studentDashboard() {
  const st = activeStudent();
  if (!st) return noKidPage("لوحة الطالب", "");

  const recs = studentRecs(st);
  const att  = studentAtt(st);
  const p    = studentPlan(st);

  const n = s => att.filter(r => r.status === s).length;
  const present = n("حاضر"), late = n("متأخر"), excused = n("مستأذن"), absent = n("غائب");
  const total = att.length;
  const pct = v => total ? Math.round(v / total * 100) : 0;

  const faces = recs.reduce((a, r) => a + (Number(r.faces) || 0), 0);
  const prog = p ? planPctOf(p, st) : 0;

  /* صفوفُ الحضور رُفعت من صدر اللوحة بطلبٍ صريح وحلّ محلَّها «واجب اليوم».
     وسجلُّ الحضور كاملاً باقٍ في شاشة «سجل الحضور» وفي «تقاريري»، وهذه
     الحسبةُ باقيةٌ هنا لأنّ attRows قد يُستعمل من خارجها. */
  const attRows = [
    /* الأسماءُ من attLabel: ما سمّته الإدارةُ في «حالات التحضير» يظهر
       للطالب كما يظهر للمعلّم — وكانت مكتوبةً هنا فلا يتبع أحدُهما الآخر. */
    { cls: "att-present", ico: "check", label: attLabel("حاضر"),  num: present, pct: pct(present), head: true },
    { cls: "att-late",    ico: "eye",   label: attLabel("متأخر"),  num: late,    pct: pct(late) },
    { cls: "att-excused", ico: "eye",   label: attLabel("مستأذن"), num: excused, pct: pct(excused) },
    { cls: "att-absent",  ico: "x",     label: attLabel("غائب"),   num: absent,  pct: pct(absent) }
  ].map(attRowHtml).join("");

  const cards = [
    { tint: "t-green",  icon: "book",   num: faces,        label: "أوجه محفوظة", page: "results" },
    { tint: "t-blue",   icon: "pen",    num: recs.length,  label: "جلسات تسميع", page: "results" },
    { tint: "t-purple", icon: "target", num: prog,         label: "% من الخطة",  page: "progress" },
    { tint: "t-amber",  icon: "star",   num: Number(st.points) || 0, label: "نقاطي", page: "progress",
      off: !stuAppOn("home.points") }
  ].filter(f => !f.off).map(f => factCardHtml(f)).join("");

  const donut = `<div class="donut-wrap">
    ${donutSvg(prog, (prog) + "%")}
    <div class="donut-label">إنجاز الخطة</div>
  </div>`;

  const last = recs.slice(0, 5);
  const lastRows = last.length ? last.map(r => `<div class="list-row">
      <div class="mini-avatar">${ic("pen", 15)}</div>
      <div style="flex:1"><strong style="font-size:13.5px">${esc(r.kind)} — ${esc(r.fromName)} ${toArabicDigits(r.fromA)}</strong>
        <div class="muted" style="font-size:12px">${esc(r.date)}${r.faces ? " · " + r.faces + " وجه" : ""}</div></div>
      <span class="chip ${GRADE_TINT[r.grade] || ""}">${esc(r.grade || "—")}</span>
    </div>`).join("")
    : `<div class="muted" style="padding:14px;text-align:center">لا تسميعات مسجَّلة بعد.</div>`;

  /* الشكلُ المطلوب: الترويسةُ والستريكاتُ ثمّ «مهام اليوم»، وما كان من
     ملخّصاتٍ وبطاقاتٍ باقٍ تحتها لم يُحذف منه شيء. */
  return `<div class="page stu-home">
    ${stuHero(st)}
    ${kidSwitcher()}
    ${/* «وفي موقع الطالب يبيّن عنده أنّه غاب اليوم» */
      (attAbsentBar(st.id, todayISO(), true))}
    ${stuAppOn("home.tasks") ? stuTasksCard(st) : ""}
    <div style="height:16px"></div>
    <div class="dash-top">
      ${stuAppOn("home.duty") ? `<div class="card dtw">
        <div class="section-head"><h3>واجب اليوم</h3>
          <button class="btn btn-ghost btn-sm" data-action="nav" data-page="today">التفاصيل</button></div>
        <div class="dtw-body">${studentDuties(st, false)}</div>
      </div>` : ""}
      <div class="card facility-wrap"><div class="facility-grid">${cards}</div></div>
      <div class="card gauge-wrap">${donut}</div>
    </div>
    <div style="height:16px"></div>
    <div class="grid g-1" style="align-items:start">
      <div class="card">
        <div class="section-head"><h3>آخر التسميعات</h3>
          <span class="badge b-gold">${recs.length}</span></div>
        <div class="list-card">${lastRows}</div>
      </div>
    </div>
  </div>`;
}

/* ==================== ٣) تقدم الخطة ==================== */

function studentProgress() {
  const st = activeStudent();
  if (!st) return noKidPage("تقدم الخطة", "");

  const p = studentPlan(st);
  const recs = studentRecs(st);

  if (!p) {
    return `<div class="page">${(STATE.user||{}).role === "parent" ? kidsBar() : ""}${pageHead("تقدم الخطة", "")}${kidSwitcher()}
      <div class="card">${emptyState("لا توجد خطة بعد", "راجع معلمك لإسناد خطة قرآنية.")}</div></div>`;
  }

  const prog = planPctOf(p, st);
  const faces = recs.reduce((a, r) => a + (Number(r.faces) || 0), 0);

  /* منحنى التطور: أوجه كل أسبوع في آخر ثمانية أسابيع */
  const weeks = [];
  for (let i = 7; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i * 7);
    const end = new Date(d); const start = new Date(d); start.setDate(start.getDate() - 6);
    const iso = x => new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const a = iso(start), b = iso(end);
    weeks.push({
      label: b.slice(5),
      n: recs.filter(r => r.date >= a && r.date <= b).reduce((t, r) => t + (Number(r.faces) || 0), 0)
    });
  }
  const maxW = Math.max(1, ...weeks.map(w => w.n));

  const chart = `<div class="sp-chart">${weeks.map(w => `<div class="sp-col">
      <div class="sp-bar" style="height:${Math.round(w.n / maxW * 100)}%" title="${w.n} وجه"></div>
      <span class="sp-x">${esc(w.label)}</span>
    </div>`).join("")}</div>`;

  const byGrade = RECITE_GRADES.map(g => ({ g, n: recs.filter(r => r.grade === g).length }));

  /* المقدارُ بلفظ البطاقة التي ضبطها معلّمُه — «نصف وجه» لا «0.5 وجه».
     و amountText يكتبه spSyncEnginePlan من st.plan، فإن لم يكن فالرقمُ
     والوحدةُ كما كانا. وهكذا يقرأ الطالبُ ما يقرؤه المعلّمُ والإدارة. */
  const qtyTxt = (txt, num, unit) => txt ? String(txt)
    : (num ? (String(num) + " " + String(unit || "")) : "—");
  const info = [
    ["البرنامج", p.program || "—"], ["المستوى", p.level || "—"],
    /* الاسمُ يتبع ما يُعرض: هذا موضعُ ابتداء المراجعة لا بدايةُ الخطة */
    ["ابتداء المراجعة", planPosText(p, "rev") || "—"],
    ["الموضع الحالي", planPosText(p, "hifz") || "—"],
    ["نهاية الخطة", p.end || "—"],
    ["مقدار الحفظ اليومي", qtyTxt(p.amountText, p.amount, p.unit)],
    ["مقدار المراجعة اليومي", qtyTxt(p.rAmountText, p.rAmount, p.rUnit)]
  ].map(r => `<div class="kv"><span>${esc(r[0])}</span><strong>${esc(String(r[1]))}</strong></div>`).join("");

  return `<div class="page">
    ${pageHead("تقدم الخطة", esc(st.name))}
    ${kidSwitcher()}
    <div class="grid g-2" style="align-items:start">
      <div class="card">
        <div class="section-head"><h3>إنجاز المستوى</h3>
          <span class="badge b-gold">${prog}%</span></div>
        ${progressRow(prog, prog >= 75 ? "green" : prog >= 40 ? "blue" : "amber")}
        <div style="height:14px"></div>
        ${info}
      </div>
      <div class="card">
        <div class="section-head"><h3>تطور الحفظ</h3>
          <div class="row-actions">
            <span class="badge b-gold">${faces} وجه</span>
            <button class="btn btn-ghost btn-sm" data-action="nav" data-page="results">${ic("report", 15)} التفاصيل</button>
          </div></div>
        ${chart}
        <div class="chip-list" style="margin-top:14px">
          ${byGrade.filter(x => x.n).map(x => `<span class="chip ${GRADE_TINT[x.g]}">${esc(x.g)}: ${x.n}</span>`).join("")
            || `<span class="muted">لا تقييمات بعد.</span>`}
        </div>
      </div>
    </div>
  </div>`;
}

/* ==================== ٤) سجل الحضور — رزنامة شهرية ==================== */

function attMonth() {
  if (!STATE.attMonth) STATE.attMonth = todayISO().slice(0, 7);
  return STATE.attMonth;
}
window.shiftMonth = function (d) {
  const [y, m] = attMonth().split("-").map(Number);
  const dt = new Date(y, m - 1 + Number(d), 1);
  STATE.attMonth = dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0");
  mount();
};

function studentAttendance() {
  const st = activeStudent();
  if (!st) return noKidPage("سجل الحضور", "");

  const ym = attMonth();
  const [Y, M] = ym.split("-").map(Number);
  const recs = studentAtt(st, ym);
  const map = {};
  recs.forEach(r => { map[String(r.date)] = r; });

  const first = new Date(Y, M - 1, 1);
  const days = new Date(Y, M, 0).getDate();
  const lead = first.getDay();          /* الأحد = 0، وهو أول أيام الأسبوع عربياً */

  const TINT = { "حاضر": "d-green", "متأخر": "d-amber", "مستأذن": "d-blue", "غائب": "d-red" };
  const NAMES = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];

  let cells = "";
  for (let i = 0; i < lead; i++) cells += `<div class="cal-cell empty"></div>`;
  for (let d = 1; d <= days; d++) {
    const iso = Y + "-" + String(M).padStart(2, "0") + "-" + String(d).padStart(2, "0");
    const r = map[iso];
    /* الأيام خارج جدول الطالب تظهر محايدة ولا تُحسب — نص الوثيقة */
    const cls = r ? TINT[r.status] || "" : (iso > todayISO() ? "future" : "none");
    /* رقمُ الخانة هجريٌّ كعنوان الشهر فوقها، وإلّا قرأ الطالبُ عنواناً
       هجرياً فوق أرقامٍ ميلادية. والخاناتُ هي هي والأيامُ هي هي — إنما
       تغيّر ما يُكتب فيها لا ما تمثّله. */
    const dh = hijriParts(Y, M, d);
    cells += `<div class="cal-cell ${cls}" title="${esc(hijriOf(iso) || iso)}${r ? " — " + esc(r.status) : ""}">
      <span class="cal-n">${toArabicDigits(dh.d)}</span>
      ${r && r.reason ? `<span class="cal-dot"></span>` : ""}
    </div>`;
  }

  const c = s => recs.filter(r => r.status === s).length;
  const marked = recs.length;
  const rate = attPctCounts(c("حاضر"), c("متأخر"), c("غائب"));

  const monthName = new Date(Y, M - 1, 1).toLocaleDateString("ar-EG", { month: "long", year: "numeric" });

  return `<div class="page">${(STATE.user||{}).role === "parent" ? kidsBar() : ""}
    ${pageHead("سجل الحضور", "انضباطك شهراً بشهر")}
    ${kidSwitcher()}
    <div class="card">
      <div class="section-head" style="align-items:center">
        <h3>${esc(monthName)}</h3>
        <div class="row-actions">
          <span class="badge b-gold">الانضباط ${rate}%</span>
          <button class="btn btn-ghost btn-sm" onclick="window.shiftMonth(-1)">الشهر السابق</button>
          <button class="btn btn-ghost btn-sm" onclick="window.shiftMonth(1)"
            ${ym >= todayISO().slice(0, 7) ? "disabled" : ""}>الشهر التالي</button>
        </div>
      </div>

      <div class="cal-head">${NAMES.map(n => `<span>${n}</span>`).join("")}</div>
      <div class="cal-grid">${cells}</div>

      <div class="chip-list" style="margin-top:16px">
        <span class="chip t-green">حاضر: ${c("حاضر")}</span>
        <span class="chip t-amber">متأخر: ${c("متأخر")}</span>
        <span class="chip t-blue">مستأذن: ${c("مستأذن")}</span>
        <span class="chip t-red">غائب: ${c("غائب")}</span>
      </div>
      <div class="muted" style="font-size:12px;margin-top:10px">
        الأيام الرمادية خارج جدولك ولا تُحسب غياباً ولا تؤثّر على نسبة الانضباط.
      </div>
    </div>
  </div>`;
}

/* ==================== ٥) نتائج التسميع ==================== */

function studentResults() {
  const st = activeStudent();
  if (!st) return noKidPage("نتائج التسميع", "");

  const recs = studentRecs(st);
  if (!recs.length) {
    return `<div class="page">${(STATE.user||{}).role === "parent" ? kidsBar() : ""}${pageHead("نتائج التسميع", esc(st.name))}${kidSwitcher()}
      <div class="card">${emptyState("لا نتائج بعد", "ستظهر هنا نتائج تسميعك فور رصد معلمك لها.")}</div></div>`;
  }

  /* فلترة بالنوع — كان الجدول يعرض كل شيء بلا وسيلة تصفية */
  const rf = STATE.resFilter || "";
  const shown = rf ? recs.filter(r => r.kind === rf) : recs;

  const filterBar = `<div class="chip-list" style="margin-bottom:12px">
    <button type="button" class="chip ${!rf ? "active t-blue" : ""}"
      onclick="window.resFilter('')" style="border:none;cursor:pointer">الكل (${toArabicDigits(recs.length)})</button>
    ${RECITE_KINDS.filter(k => recs.some(r => r.kind === k)).map(k =>
      `<button type="button" class="chip ${rf === k ? "active t-green" : ""}"
        onclick="window.resFilter('${k}')" style="border:none;cursor:pointer">${esc(k)} (${toArabicDigits(recs.filter(r => r.kind === k).length)})</button>`).join("")}
  </div>`;

  const rows = shown.map(r => `<tr>
    <td>${esc(r.date)}</td>
    <td><span class="chip">${esc(r.kind)}</span></td>
    <td>${esc(r.fromName)} ${toArabicDigits(r.fromA)} — ${esc(r.toName)} ${toArabicDigits(r.toA)}</td>
    <td class="pt-num">${r.faces || 0}</td>
    <td class="pt-num">${(r.errors || 0)} / ${(r.tajweed || 0)}</td>
    <td><span class="chip ${GRADE_TINT[r.grade] || ""}">${esc(r.grade || "—")}</span></td>
    <td class="muted" style="font-size:12px">${esc(r.note || "")}</td>
  </tr>`).join("");

  const faces = recs.reduce((a, r) => a + (Number(r.faces) || 0), 0);
  const errs  = recs.reduce((a, r) => a + (Number(r.errors) || 0), 0);
  const tajw  = recs.reduce((a, r) => a + (Number(r.tajweed) || 0), 0);

  return `<div class="page">
    ${pageHead("نتائج التسميع", esc(st.name))}
    ${kidSwitcher()}
    <div class="chip-list" style="margin-bottom:14px">
      <span class="chip t-green">${recs.length} جلسة</span>
      <span class="chip t-blue">${faces} وجه</span>
      <span class="chip t-red">أخطاء حفظ: ${errs}</span>
      <span class="chip t-amber">أخطاء تجويد: ${tajw}</span>
      ${RECITE_GRADES.filter(g => recs.some(r => r.grade === g)).map(g =>
        `<span class="chip ${GRADE_TINT[g]}">${esc(g)}: ${recs.filter(r => r.grade === g).length}</span>`).join("")}
    </div>
    ${filterBar}
    <div class="table-wrap"><div class="table-scroll"><table class="data" style="min-width:720px">
      <thead><tr><th>التاريخ</th><th>النوع</th><th>المدى</th><th>الأوجه</th>
        <th>أخطاء حفظ/تجويد</th><th>التقييم</th><th>ملاحظة المعلم</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div></div>
    ${shown.length ? "" : `<div class="muted" style="padding:20px;text-align:center">لا نتائج في هذا الفرز.</div>`}
    <div style="height:16px"></div>
    <div class="row-actions">
      <button class="btn btn-ghost btn-sm" data-action="nav" data-page="mushaf">${ic("book", 15)} مواضع أخطائي في المصحف</button>
      <button class="btn btn-ghost btn-sm" data-action="nav" data-page="progress">${ic("target", 15)} تقدم خطتي</button>
    </div>
  </div>`;
}

/* =========================================================================
   التنبيهات — كانت عرضاً جامداً بلا أي تفاعل
   -------------------------------------------------------------------------
   لا تمييز للمقروء من غيره، ولا فلترة، ولا وقت. صارت تُعلَّم مقروءة
   بالضغط، وتُفلتر بين الكل وغير المقروء، ويظهر وقت كل إشعار.
   ========================================================================= */

function notifFilter() {
  if (!STATE.notifFilter) STATE.notifFilter = "all";
  return STATE.notifFilter;
}

window.notifSetFilter = function (v) { STATE.notifFilter = v || "all"; mount(); };

/* =========================================================================
   حفظُ «مقروء» للتنبيه (٤٤١)
   -------------------------------------------------------------------------
   كان يُكتب التنبيهُ كاملاً لكلّ دور، والقاعدةُ لا تُجيز تعديلَ التنبيهات
   إلا للإدارة والمعلّم — فيُردّ للطالب ووليّ الأمر ويعود غيرَ مقروء.
   الإدارةُ والمعلّم كما كانا. والمستلِمُ غيرُهما يكتب حقلَ read وحدَه في
   تنبيهٍ موجَّهٍ إليه بعينه (toUid أو toEmail)، وتُجيزه قاعدةٌ تقصره عليه.
   والتنبيهُ العامّ (لدورٍ أو لمنشأة) يبقى مقروءاً في جلسته وحدها: مستندٌ
   واحدٌ يشترك فيه كثيرون لا يحمل «مقروءاً» لواحدٍ منهم.
   وتنبيهُ الطابور (offq) في الذاكرة وحدها، لا يُكتب أبداً.
   ========================================================================= */
function notifPersistRead(n) {
  if (!n || n.virtual || n.key === "offq") return;
  const u = (STATE && STATE.user) || {};
  const staff = u.role === "teacher" || (maySysWrite());
  if (staff) { persistSet("notifications", n); return; }
  const me = String(u.uid || u.id || ""), mail = String(u.email || "").toLowerCase();
  const mine = (me && String(n.toUid || "") === me) ||
               (mail && String(n.toEmail || "").toLowerCase() === mail);
  if (mine) persistPatch("notifications", n, ["read"]);
}

/* (٧٢٣) صفحةُ التنبيهات العامّة (myNotifs: الطالب ووليُّ الأمر والإدارة). كان اسمُها notifRead
   و notifReadAll — وهما اسما window.notifRead/notifReadAll لنافذة المعلّم (tchNotifs) المعرَّفتين
   قبلهما، والإسنادُ إلى window يغلب التصريحَ عند التحميل: فكانت الصفحةُ تنفّذ نسخةَ المعلّم —
   تعلّم قائمته لا ما يُعرض، وتكتب السجلَّ كلَّه فتردّه قاعدةُ المستلِم (read وحدَه) — ولم يعمل
   إصلاحُ ٤٤١ (notifPersistRead) يوماً. سُمّيتا باسمَيهما ونادتهما الصفحةُ وحدَها. */
function notifPageRead(id) {
  const n = (DB.notifications || []).find(x => String(x.id) === String(id));
  if (!n) return;
  n.read = !n.read;
  notifPersistRead(n);
  mount();
}

function notifPageReadAll() {
  const mine = myNotifs().filter(n => !n.read);   /* تنبيهاتي وحدها تُعلَّم */
  if (!mine.length) { showToast("لا توجد تنبيهات غير مقروءة"); return; }
  mine.forEach(n => { n.read = true; notifPersistRead(n); });
  mount();
  showToast("عُلّمت " + toArabicDigits(mine.length) + " تنبيهاً كمقروء");
}

function timeAgo(ts) {
  if (!ts) return "";
  const d = Math.floor((Date.now() - Number(ts)) / 1000);
  if (d < 60) return "الآن";
  if (d < 3600) return "قبل " + toArabicDigits(Math.floor(d / 60)) + " دقيقة";
  if (d < 86400) return "قبل " + toArabicDigits(Math.floor(d / 3600)) + " ساعة";
  if (d < 604800) return "قبل " + toArabicDigits(Math.floor(d / 86400)) + " يوم";
  return new Date(Number(ts)).toLocaleDateString("ar-EG");
}

/* تنبيهات المخاطَب وحده — كان يُعرض كلُّ ما في النظام، فيرى وليُّ الأمر
   تنبيهاتِ الإدارة عن طلابٍ لا يعرفهم. */
/* هل يقع التنبيهُ في نطاقي؟ يُقاس بحقوله كأيّ سجلّ. والتنبيهُ الذي لا
   نطاقَ له ليس تنبيهَ منشأةٍ بعينها، فلا يُنسب إلى مديرِ منشأة. */
function notifInMyScope(n) {
  if (!n) return false;
  if (!(n.mosqueId || n.complexId || n.circleId)) return false;
  try { return inScope(n, "circle"); } catch (e) { return false; }
}

function myNotifs() {
  const u = (STATE && STATE.user) || {};
  const role = String(u.role || "");
  const uid = String(u.uid || u.id || "");

  /* من يخصّونه: أبناؤه إن كان وليَّ أمر، أو نفسُه إن كان طالباً،
     أو طلابُ حلقاته إن كان معلّماً. */
  let mine = new Set();
  try {
    if (role === "teacher") {
      const cids = new Set((cur("circles") || [])
        .filter(c => c && (String(c.teacherId) === uid ||
          (Array.isArray(c.assistants) && c.assistants.indexOf(uid) > -1)))
        .map(c => String(c.id)));
      (cur("students") || []).forEach(st => {
        if (st && cids.has(String(st.circleId))) mine.add(String(st.id));
      });
    } else {
      mine = (myStudents() || {}).ids || new Set();
    }
  } catch (e) {}

  /* الإداريّ يقرأ ما وُجّه إلى «admin»: المشرفُ إداريٌّ في نطاقه */
  const isAdminSide = role === "admin" || role === "owner" || isMgrRole(role);

  return (cur("notifications") || []).filter(n => {
    if (!n) return false;

    /* موجَّهٌ إليه شخصياً */
    if (n.toUid && String(n.toUid) === uid) return true;
    if (n.toId && String(n.toId) === uid) return true;

    /* يخصّ من يتابعهم */
    if (n.studentId && mine.has(String(n.studentId))) return true;

    /* موجَّهٌ إلى دوره */
    if (n.toRole) {
      /* الدورُ وحده لا يكفي لمن أُسنِد إلى منشأة: تنبيهُ «admin» يُولَّد من
         أحداث النظام كلِّه، فكان مديرُ المسجد يقرأ في جرسه أخبارَ المساجد
         الأخرى. يلزمه أن يقع في نطاقه — والمالكُ والمديرُ بلا هذا القيد. */
      const wide = !userScopeOf();
      if (String(n.toRole) === role) return wide || notifInMyScope(n);
      if ((n.toRole === "admin" || n.toRole === "supervisor") && isAdminSide)
        return wide || notifInMyScope(n);
      return false;
    }

    /* بلا وجهةٍ أصلاً: يُعدّ إدارياً لا عامّاً.
       كان يُعدّ عامّاً فيصل الطالبَ ووليَّه كلُّ تنبيهٍ نُسي توجيهُه —
       ونسيانُ التوجيه أكثرُ من قصده. والعامُّ الحقيقيّ يُوسَم toAll. */
    if (n.toAll === true) return true;

    /* بلا وجهةٍ ولا نطاق: إداريٌّ عامٌّ — للمالك والمدير وحدهما */
    if (!n.toUid && !n.toId && !n.studentId)
      return isAdminSide && (!userScopeOf() || notifInMyScope(n));

    return false;
  }).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

function studentNotifications() {
  const all = myNotifs();
  const f = notifFilter();
  const unread = all.filter(n => !n.read).length;
  const list = f === "unread" ? all.filter(n => !n.read) : all;

  const kb = (STATE.user || {}).role === "parent" && typeof kidsBar === "function"
    ? kidsBar() : "";

  const bar = `<div class="chip-list" style="margin-bottom:14px;align-items:center">
    <button type="button" class="chip ${f === "all" ? "active t-blue" : ""}"
      onclick="window.notifSetFilter('all')" style="border:none;cursor:pointer">الكل (${toArabicDigits(all.length)})</button>
    <button type="button" class="chip ${f === "unread" ? "active t-amber" : ""}"
      onclick="window.notifSetFilter('unread')" style="border:none;cursor:pointer">غير مقروء (${toArabicDigits(unread)})</button>
    ${unread ? `<span style="flex:1"></span>
      <button class="btn btn-ghost btn-sm" data-action="notif-read-all">${ic("check", 15)} تعليم الكل كمقروء</button>` : ""}
  </div>`;

  if (!all.length) {
    return `<div class="page">
      ${pageHead("التنبيهات", "آخر الإشعارات الخاصة بك")}
      ${kidSwitcher()}
      <div class="card">${emptyState("لا توجد تنبيهات", "ستظهر إشعاراتك هنا فور صدورها.")}</div></div>`;
  }

  const tint = { success: "t-green", warn: "t-amber", info: "t-blue" };
  const items = list.length ? list.map(n => `<button type="button"
      class="alert-item nt ${n.read ? "read" : ""}"
      data-action="notif-read" data-id="${esc(String(n.id))}"
      title="${n.read ? "تعليم كغير مقروء" : "تعليم كمقروء"}">
      <div class="alert-ico ${tint[n.type] || "t-blue"}">${ic("info", 18)}</div>
      <div class="at">
        <strong>${esc(n.title || "تنبيه")}</strong>
        <small>${esc(n.text || n.body || "")}</small>
        <span class="nt-time">${esc(timeAgo(n.ts))}</span>
      </div>
      ${!n.read ? `<span class="nt-dot"></span>` : ""}
    </button>`).join("")
    : `<div class="muted" style="padding:20px;text-align:center">لا توجد تنبيهات غير مقروءة.</div>`;

  return `<div class="page">
    ${pageHead("التنبيهات", "آخر الإشعارات الخاصة بك")}
    ${kidSwitcher()}
    ${bar}
    <div class="nt-list">${items}</div>
  </div>`;
}

/* =========================================================
   COMPLEX SELECT (الشريط العلوي)
   ========================================================= */
function renderComplexSelect() {
  const sel = document.querySelector("#orgSelect");
  if (!sel) return;

  /* =======================================================================
     غير الإداريين: منشأة واحدة لا قائمة اختيار
     -----------------------------------------------------------------------
     كان المعلم يرى قائمة منسدلة بكل مجمعات النظام ويستطيع التنقّل بينها،
     وهذا تسريب لأسماء المنشآت الأخرى وإن حُصرت بياناتها. يعرض له الآن اسم
     مسجده — أو مجمعه إن لم يُربط بمسجد — نصاً واحداً غير قابل للتغيير.
     ======================================================================= */
  const u = (STATE && STATE.user) || {};
  const role = u.role || "";
  if (role && role !== "admin" && !isMgrRole(role)) {
    const lbl = document.querySelector(".org-label");
    let name = "—";

    /* يقرأ النطاق المشتقّ لا الحقلين المفردين، فيظهر اسم المنشأة حتى لو
       لم تُملأ في حساب المستخدم ما دام ملف الطالب أو المعلم مسنَداً. */
    const ids = userScopeIds(u);
    const mqId = (ids.filter(k => k.indexOf("mosque:")  === 0)[0] || "").split(":")[1];
    const cxId = (ids.filter(k => k.indexOf("complex:") === 0)[0] || "").split(":")[1];

    if (mqId) {
      const m = (DB.mosques || []).find(x => String(x.id) === String(mqId));
      if (m) { name = m.name || "—"; if (lbl) lbl.textContent = "المسجد"; }
    }
    if (name === "—" && cxId) {
      const c = (DB.complexes || []).find(x => String(x.id) === String(cxId));
      if (c) { name = c.name || "—"; if (lbl) lbl.textContent = "المجمع"; }
    }
    if (name === "—" && lbl) lbl.textContent = "المنشأة";
    if (name === "—") sel.title = "حسابك غير مرتبط بمنشأة — راجع الإدارة";
    if (cxId) STATE.complexId = cxId;

    sel.innerHTML = `<option>${esc(name)}</option>`;
    sel.disabled = true;
    sel.classList.add("org-fixed");
    return;
  }

  /* =======================================================================
     المجمّعات المعروضة: ما يراه صاحب الجلسة لا ما في النظام
     -----------------------------------------------------------------------
     كانت القائمة تُبنى من DB.complexes رأساً، والشرط أعلاه يستثني الإداريين
     كلَّهم — فمديرُ المسجد ومديرُ المجمّع يريان في الشريط العلويّ أسماءَ
     مجمّعات النظام كلِّها، ويبدّلان بينها بنقرة.

     وهو أظهرُ تسريبٍ في النظام: يقع في الشريط الذي لا يفارق الشاشة.
     ======================================================================= */
  const cxList = (typeof cur === "function" ? cur("complexes") : DB.complexes) || [];

  if (!cxList.length) {
    sel.innerHTML = `<option>لا توجد مجمعات — أضف مجمعاً</option>`;
    STATE.complexId = null;
    return;
  }

  /* المجمّع المحفوظ إن خرج عن النطاق لا يُبقى عليه: يُبدَّل إلى أوّل ما يُرى */
  if (!STATE.complexId || !cxList.some(x => x.id == STATE.complexId)) {
    STATE.complexId = cxList[0].id;
  }

  /* مجمّعٌ واحدٌ لا قائمةَ له: نصٌّ ثابتٌ كما لغير الإداريين */
  if (cxList.length === 1) {
    sel.innerHTML = `<option>${esc(cxList[0].name || "—")}</option>`;
    sel.disabled = true;
    sel.classList.add("org-fixed");
    return;
  }

  sel.innerHTML = cxList.map(cx =>
    `<option value="${cx.id}" ${cx.id == STATE.complexId ? "selected" : ""}>${esc(cx.name)}</option>`
  ).join("");

  if (!sel.dataset.bound) {
    sel.dataset.bound = "1";
    sel.addEventListener("change", () => {
      STATE.complexId = sel.value;
      STATE.planId = null;
      renderNav(); mount();
      showToast("تم التبديل إلى " + complexName(STATE.complexId), "info");
    });
  }
}

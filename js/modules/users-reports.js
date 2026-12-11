/* =========================================================================
   ذات القرآنية — متابعة الحضور · التقارير · المستخدمون والحسابات والصلاحيات
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================
   ADMIN — 8. ATTENDANCE OVERVIEW
   ========================================================= */
/* =========================================================================
   متابعة الحضور — الطلاب والمعلّمون
   -------------------------------------------------------------------------
   كانت الصفحة أصفاراً ثابتة مكتوبة في الكود:  num: 0
   ومعها ملاحظة تقول «تسجيل الحضور الفعلي لم يُبنَ بعد» — وقد بُني، فصار
   النصّ يكذّب النظام والأرقام تُخفي حقيقةً موجودة.

   وحضور المعلّمين مرصود في سجل الدوام ولا يظهر هنا، فتُتابَع غيبة الطالب
   ولا تُتابَع غيبة معلّمه.
   ========================================================================= */

const ATTV = { who: "students", date: "" };

window.attvSet = function (k, v) { ATTV[k] = String(v || ""); mount(); };

function attvDate() { return ATTV.date || (attDate()); }

/* حضور الطلاب في يوم: من سجلات الحضور لا من حقلٍ مخزَّن */
function attvStudents(dateISO) {
  const recs = (cur("attendance") || []).filter(a =>
    a && !a.staffId && String(a.date) === String(dateISO));

  const by = {};
  recs.forEach(r => { by[String(r.studentId)] = r; });

  const all = (cur("students") || []).filter(s => s && s.status !== "متوقف");
  /* من ليس اليوم يوم دوامه لا يُحسب غائباً — قاعدة الدوام الجزئي */
  const due = all.filter(s => {
    try { return isDutyDay(s, dateISO); }
    catch (e) { return true; }
  });

  const cnt = st => due.filter(s => (by[String(s.id)] || {}).status === st).length;
  const recited = due.filter(s =>
    (cur("recitations") || []).some(r =>
      String(r.studentId) === String(s.id) && String(r.date) === String(dateISO))).length;

  const present = cnt("حاضر") + cnt("متأخر");

  return {
    due: due.length, off: all.length - due.length,
    marked: due.filter(s => by[String(s.id)]).length,
    present: cnt("حاضر"), late: cnt("متأخر"),
    absent: cnt("غائب"), excused: cnt("مستأذن"),
    /* «حاضر ولم يسمّع»: حضر فعلاً ولا تسميع له — عجزٌ يترتّب على خطته */
    noRecite: Math.max(0, present - recited),
    recited, by
  };
}

/* حضور الموظفين: سجلات الدوام — a.staffId هو الفارق */
function attvStaff(dateISO) {
  const recs = (cur("attendance") || []).filter(a =>
    a && a.staffId && String(a.date) === String(dateISO));

  const by = {};
  recs.forEach(r => { by[String(r.staffId)] = r; });

  const staff = (cur("teachers") || []).filter(t => t && t.active !== false);
  const cnt = st => staff.filter(t => (by[String(t.id)] || {}).status === st).length;
  const lateMin = recs.reduce((n, r) => n + (Number(r.lateMin) || 0), 0);

  return {
    total: staff.length,
    marked: staff.filter(t => by[String(t.id)]).length,
    present: cnt("حاضر"), late: cnt("متأخر"),
    absent: cnt("غائب"), excused: cnt("مستأذن"),
    /* لم يسجّل حضوره أصلاً — غير الغائب المرصود */
    silent: staff.filter(t => !by[String(t.id)]).length,
    lateMin, staff, by
  };
}

/* =========================================================================
   الشاشة
   ========================================================================= */
function adminAttendance() {
  const d = attvDate();
  const isStu = ATTV.who !== "staff";

  const head = `<div class="attv-bar">
    <div class="attv-switch">
      <button class="attv-btn${isStu ? " on" : ""}"
        onclick="window.attvSet('who','students')">${ic("users", 15)} الطلاب</button>
      <button class="attv-btn${!isStu ? " on" : ""}"
        onclick="window.attvSet('who','staff')">${ic("teacher", 15)} المعلّمون</button>
    </div>
    <input type="date" class="filter-date" value="${esc(d)}"
      onchange="window.attvSet('date',this.value)" style="margin-inline-start:auto">
  </div>`;

  return `<div class="page">
    ${pageHead("متابعة الحضور",
      isStu ? "حضور الطلاب اليوم عبر المساجد والحلقات"
            : "حضور المعلّمين ودقائق تأخّرهم")}
    ${head}
    ${isStu ? attvStudentsView(d) : attvStaffView(d)}
  </div>`;
}

function attvStudentsView(d) {
  const s = attvStudents(d);
  const pct = attPctCounts(s.present, s.late, s.absent);

  const kpis = [
    { tint: "t-green",  icon: "check", num: s.present,  label: "حاضر" },
    { tint: "t-amber",  icon: "clock", num: s.late,     label: "متأخر" },
    { tint: "t-red",    icon: "x",     num: s.absent,   label: "غائب" },
    { tint: "t-blue",   icon: "info",  num: s.excused,  label: "مستأذن" },
    { tint: "t-purple", icon: "pen",   num: s.noRecite, label: "حاضر ولم يسمّع" },
    { tint: "t-gold",   icon: "users", num: s.due - s.marked, label: "لم يُحضَّر بعد" }
  ].map(k => Object.assign(k, { dir: "flat", trend: "" }));

  /* الحضور حسب المسجد — محسوباً لا من حقلٍ جامد */
  const byMosque = (cur("mosques") || []).filter(m => m.status !== "متوقف").map(m => {
    const cids = (cur("circles") || [])
      .filter(c => String(c.mosqueId) === String(m.id) || c.mosque === m.name)
      .map(c => String(c.id));

    const mine = (cur("students") || []).filter(x =>
      x.status !== "متوقف" &&
      (String(x.mosqueId) === String(m.id) || cids.indexOf(String(x.circleId)) > -1));

    const here = mine.filter(x => {
      const r = s.by[String(x.id)];
      return r && (r.status === "حاضر" || r.status === "متأخر");
    }).length;
    const gone = mine.filter(x => (s.by[String(x.id)] || {}).status === "غائب").length;

    const p = attPctCounts(here, 0, gone);
    return `<div class="list-row">
      <div class="mini-avatar">${ic("mosque", 15)}</div>
      <div style="flex:1"><strong style="font-size:13.5px">${esc(m.name)}</strong>
        <div class="muted" style="font-size:11.5px">${toArabicDigits(here)} من ${
          toArabicDigits(here + gone)}</div></div>
      <div style="width:160px">${progressRow(p, p >= 80 ? "green" : p >= 50 ? "amber" : "red")}</div>
    </div>`;
  }).join("") || `<div class="muted" style="padding:14px">لا مساجد نشطة.</div>`;

  /* حلقات لم تُعتمد جلستها اليوم */
  const pending = (cur("circles") || []).filter(c => {
    try { return !sessionOf(d, c.id); } catch (e) { return c.status !== "معتمدة"; }
  });

  return `
    <div class="section"><div class="grid g-3 stagger">${kpis.map(kpiCard).join("")}</div></div>

    <div class="attv-sum">
      <div><b>${toArabicDigits(pct)}٪</b><span>نسبة الحضور</span></div>
      <div><b>${toArabicDigits(s.recited)}</b><span>سُمِّع لهم</span></div>
      <div><b>${toArabicDigits(s.due)}</b><span>مطلوب حضورهم</span></div>
      ${s.off ? `<div><b>${toArabicDigits(s.off)}</b><span>خارج جدول اليوم</span></div>` : ""}
    </div>

    <div class="section"><div class="section-head"><h3>الحضور حسب المسجد</h3></div>
      <div class="list-card">${byMosque}</div></div>

    <div class="section">
      <div class="section-head"><h3>حلقات لم تُعتمد جلستها اليوم</h3>
        <span class="badge ${pending.length ? "b-amber" : "b-green"}">${
          toArabicDigits(pending.length)}</span></div>
      <div class="list-card">
        ${pending.length ? pending.slice(0, 12).map(c => `<div class="list-row">
          <div class="alert-ico t-red">${ic("alert", 17)}</div>
          <div style="flex:1"><strong style="font-size:13.5px">${esc(c.name)}</strong>
            <div class="muted" style="font-size:12px">${esc(c.mosque || "—")} — ${
              esc(c.teacher || "بلا معلّم")}</div></div>
          ${statusBadge(c.status)}
        </div>`).join("") : `<div class="muted" style="padding:14px">كل الحلقات اعتُمدت.</div>`}
      </div>
    </div>`;
}

function attvStaffView(d) {
  const s = attvStaff(d);
  const pct = attPctCounts(s.present, s.late, s.absent);

  const kpis = [
    { tint: "t-green", icon: "check",   num: s.present, label: "حاضر" },
    { tint: "t-amber", icon: "clock",   num: s.late,    label: "متأخر" },
    { tint: "t-red",   icon: "x",       num: s.absent,  label: "غائب" },
    { tint: "t-blue",  icon: "info",    num: s.excused, label: "مستأذن" },
    { tint: "t-gold",  icon: "alert",   num: s.silent,  label: "لم يسجّل حضوره" },
    { tint: "t-purple", icon: "clock",  num: s.lateMin, label: "مجموع دقائق التأخّر" }
  ].map(k => Object.assign(k, { dir: "flat", trend: "" }));

  const STAT = { "حاضر": "on", "متأخر": "warn", "غائب": "off", "مستأذن": "info" };

  const rows = s.staff.length ? s.staff.map(t => {
    const r = s.by[String(t.id)];
    let cir = (cur("circles") || []).find(c =>
      String(c.teacherId) === String(t.id) || c.teacher === t.name);
    /* المساعد لا حلقة له باسمه — تُعرض التي يساعد فيها لئلّا يبدو بلا حلقة */
    let asstOf = "";
    if (!cir) {
      const a = (assistIn(t.id))[0];
      if (a) { cir = a; asstOf = a.name || ""; }
    }
    return `<tr>
      <td><div class="td-name"><div class="mini-avatar">${initials(t.name)}</div>
        <div><div class="td-strong">${esc(t.name || "—")}</div>
        <div class="muted" style="font-size:11.5px">${esc(t.mosque || "—")}</div></div></div></td>
      <td class="muted">${esc(cir ? cir.name : "—")}${asstOf
        ? ` <span class="asst-tag">مساعد</span>` : ""}</td>
      <td class="muted" style="font-size:12px">${esc(cir
        ? ((circleStartAt(cir, d) || cir.start || "—")) : "—")}</td>
      <td dir="ltr" class="pt-num">${esc(r && r.inTime ? r.inTime : "—")}</td>
      <td class="pt-num${r && r.lateMin ? " pay-warn" : ""}">${
        r && r.lateMin ? toArabicDigits(r.lateMin) + " د" : "—"}</td>
      <td>${r
        ? `<span class="pt-badge ${STAT[r.status] || "off"}">${esc(r.status)}</span>`
        : `<span class="pt-badge off">لم يسجّل</span>`}</td>
    </tr>`;
  }).join("")
    : `<tr><td colspan="6" style="text-align:center;padding:26px" class="muted">
        لا معلّمون نشطون.</td></tr>`;

  return `
    <div class="section"><div class="grid g-3 stagger">${kpis.map(kpiCard).join("")}</div></div>

    <div class="attv-sum">
      <div><b>${toArabicDigits(pct)}٪</b><span>نسبة الحضور</span></div>
      <div><b>${toArabicDigits(s.marked)}</b><span>سُجّل حضورهم</span></div>
      <div><b>${toArabicDigits(s.total)}</b><span>مجموع المعلّمين</span></div>
    </div>

    ${s.silent ? noteCard(`<strong>${toArabicDigits(s.silent)}</strong> معلّماً لم يسجّل
      حضوره اليوم. غير المسجَّل ليس غائباً بالضرورة — قد يكون يوم إجازة الحلقة.`) : ""}

    <div class="card">
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
        <thead><tr><th>المعلّم</th><th>الحلقة</th><th>موعد الحلقة</th>
          <th>وقت الحضور</th><th>التأخّر</th><th>الحالة</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div></div>
    </div>`;
}

/* =========================================================
   ADMIN — 9. REPORTS
   ========================================================= */

/* =========================================================
   صفحات جديدة: المشرفون · الإحصائيات · فروع التقارير
   ========================================================= */
function subParam(k) {
  const m = (typeof location !== "undefined" ? location.search : "").match(new RegExp("[?&]" + k + "=([\\w-]+)"));
  return m ? m[1] : "";
}


/* =========================================================
   بطاقات الأشخاص (مدراء المنشآت · المشرفون) — بنفس ستايل
   بطاقات المنشآت: رأس تيل، مربّعات أرقام، صفوف بيانات، زرّان.
   ========================================================= */
function personAvatar(p) {
  return p.photo ? `<img src="${esc(p.photo)}" alt="">`
    : `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="3.6"/><path d="M4.6 20c.6-3.8 3.7-6 7.4-6s6.8 2.2 7.4 6"/></svg>`;
}



var PT_FIRST = 120, PT_CHUNK = 300, PT_TOKEN = 0, PT_REST = null;
function ptBodyLive() {
  const b = document.getElementById("ptBody");
  return b && PT_REST && String(b.dataset.ptTok) === String(PT_REST.tok) ? b : null;
}
function ptDrip() {
  const b = ptBodyLive();
  if (!b) { PT_REST = null; return; }
  const part = PT_REST.items.splice(0, PT_CHUNK);
  b.insertAdjacentHTML("beforeend", part.map(PT_REST.build).join(""));
  if (PT_REST.items.length) (window.requestAnimationFrame || setTimeout)(() => setTimeout(ptDrip, 0));
  else PT_REST = null;
}
/* يُكمل الجدولَ كلَّه فوراً — قبل البحث والفرز والتحديد */
function ptFlush() {
  const b = ptBodyLive();
  if (!b) { PT_REST = null; return; }
  b.insertAdjacentHTML("beforeend", PT_REST.items.map(PT_REST.build).join(""));
  PT_REST = null;
}
window.ptFlush = ptFlush;

/* تحديد صف في الجدول */
window.ptToggle = function (btn) {
  btn.classList.toggle("on");
  const tr = btn.closest("tr");
  if (tr) tr.classList.toggle("sel");
};
window.ptToggleAll = function (btn) {
  ptFlush();
  const on = btn.classList.toggle("on");
  document.querySelectorAll("#ptBody .pt-box").forEach(b => {
    b.classList.toggle("on", on);
    const tr = b.closest("tr"); if (tr) tr.classList.toggle("sel", on);
  });
};

/* فتحُ ملفّ الشخص من الصفّ. يُتجاهل النقرُ على الأزرار والمدخلات داخله
   حتى لا يُفتح الملفُّ عند التحديد أو التعديل. */
window.ptRowOpen = function (ev, action, id) {
  var t = ev && ev.target;
  if (t && t.closest && t.closest("button, a, input, label, select")) return;
  if (action === "edit-teacher")  { modalEditTeacher(id); return; }
  if (action === "edit-circle")   { modalEditCircle(id);  return; }
  if (action === "panel-teacher") { panelTeacher(id); return; }
  /* صفوفُ المشرفين والمدراء حساباتٌ في users لا سجلّاتُ كادرٍ في teachers،
     فبطاقتُها بطاقةُ الحساب (userView) ومنها زرُّ التعديل. وكان صفُّ
     المشرف لا يُفتح أصلاً، وصفُّ المدير يُنادى له نموذجُ المعلّم فيقول
     «المعلم غير موجود» — فعلٌ خاطئٌ لا غيابُ فعل. */
  if (action === "panel-user") {
    if (typeof window.userView === "function") { window.userView(id); return; }
    showToast("بطاقةُ الحساب غير متاحة", "warn"); return;
  }
  panelStudent(id);
};

function personTable(opt) {
  const list = opt.list || [];
  if (!list.length) {
    return `<div class="page">${pageHead(opt.title, "", opt.addAction ? addBtn(opt.addLabel || "إضافة", opt.addAction) : "")}
      ${opt.overview || ""}
      <div class="card">${emptyState("لا توجد بيانات بعد", opt.empty || "")}</div></div>`;
  }
  const activeCount = list.filter(x => x.active !== false && x.status !== "متوقف").length;
  const cols = opt.cols;
  const CHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';

  const head = `<tr><th class="pt-check"><button class="pt-box" onclick="window.ptToggleAll(this)" aria-label="تحديد الكل">${CHK}</button></th>` +
    cols.map(c => `<th>${esc(c.h)}</th>`).join("") + `</tr>`;

  /* النقرُ على الصفّ يفتح ملفّ صاحبه: كان لا بدَّ من إصابة زرّ العين
     الصغير في آخر السطر. والزرُّ باقٍ لمن اعتاده.
     opt.rowPanel هو الفعلُ المسجَّل (panel-student / panel-teacher)،
     ويُتجاهل النقرُ إن وقع على زرٍّ أو مربّع تحديد داخل الصفّ. */
  const rowPanel = opt.rowPanel || "";
  const rowHtml = p2 => {
    const active = p2.active !== false && p2.status !== "متوقف";
    /* الصفُّ قد يحمل فعلَه الخاص (_rowPanel): تبويبُ المدراء يجمع حساباتٍ
       وسجلّاتِ كادر، ولكلٍّ نموذجُه (٤٣٢) */
    const rp = p2._rowPanel || rowPanel;
    return `<tr data-id="${p2.id}" data-name="${esc(p2.name || "")}" data-active="${active ? 1 : 0}"${
      rp ? ` class="pt-clickable" onclick="window.ptRowOpen(event,'${rp}','${jsAttr(p2.id)}')"` : ""}>
      <td class="pt-check"><button class="pt-box" onclick="window.ptToggle(this)" aria-label="تحديد">${CHK}</button></td>` +
      cols.map(c => c.cell(p2, active)).join("") + `</tr>`;
  };
  /* =====================================================================
     الجدولُ الكبير يُرسم على دفعات (٤٣٢)
     ---------------------------------------------------------------------
     بثلاثة آلاف طالب كان الجدولُ يُبنى صفّاً صفّاً دفعةً واحدة، فتتجمّد
     الصفحةُ ثوانيَ قبل أن تظهر. فيُرسم أوّلُ PT_FIRST صفّاً مع الصفحة، والباقي
     يُلحق في الخلفية دفعةً بعد دفعة، والشاشةُ تعمل. والبحثُ والفرزُ والتحديد
     يُكملون الرسمَ أوّلاً (ptFlush) فلا يعملون على جدولٍ ناقص. لا يتغيّر
     شيءٌ في شكل الجدول ولا في صفوفه.
     ===================================================================== */
  const ptTok = ++PT_TOKEN;
  const rows = list.slice(0, PT_FIRST).map(rowHtml).join("");
  PT_REST = list.length > PT_FIRST ? { tok: ptTok, items: list.slice(PT_FIRST), build: rowHtml } : null;
  if (PT_REST) setTimeout(ptDrip, 0);

  return `<div class="page">
    ${pageHead(opt.title + (opt.showCount ? ` (${list.length})` : ""), "", backArrow())}
    ${opt.overview || ""}
    ${opt.toolbar === "add" ? personToolbarAdd(opt, activeCount)
      : facToolbar("teachers", activeCount, { search: false, list: list,
          addAction: opt.addAction, addLabel: opt.addLabel })}
    <div class="pt-holder">
      ${opt.actionsPanel ? personActionsPanel() : ""}
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable">
        <thead>${head}</thead><tbody id="ptBody" data-pt-tok="${ptTok}" data-coll="${esc(opt.coll || "users")}">${rows}</tbody>
      </table></div></div>
    </div>
  </div>`;
}

/* شريط أدوات بزر إضافة نصّي + بحث + فلتر */
function personToolbarAdd(opt, activeCount) {
  const SR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></svg>';
  const CH = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const PL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8.2v7.6M8.2 12h7.6"/></svg>';
  /* الفرزُ أزرارٌ ظاهرةٌ بأعدادها بدل قائمةٍ منسدلة: الحالةُ أوّلُ ما
     يُنظر إليه في قائمة الأشخاص، وإخفاؤها خلف نقرةٍ يخفي العددَ معها.
     الأعدادُ تُحسب من السجلّات لا من صفوف الجدول، فلا تتأثّر بالبحث. */
  const L = opt.list || [];
  const isOn = x => x.active !== false && x.status !== "متوقف";
  const nAll = L.length, nOn = L.filter(isOn).length, nOff = nAll - nOn;
  const tab = (k, h, n) => `<button type="button" class="pt-tab${k === "on" ? " on" : ""}"
      data-ptfilter="${k}" onclick="window.ptFilter('${k}')">
      ${esc(h)} <b>(${n})</b></button>`;

  return `<div class="fac-toolbar">
    <div class="pt-tabs">
      ${tab("on", "فعال", nOn)}
      ${tab("off", "متوقف مؤقتاً", nOff)}
      ${tab("all", "الكل", nAll)}
    </div>
    <div class="fac-searchbox">${SR}<input placeholder="${esc(opt.searchHint || "ابحث..")}" oninput="window.ptSearch(this.value)"></div>
    ${opt.extraBtn || ""}
    <button class="pt-add" data-action="${opt.addAction || ""}">${esc(opt.addLabel || "إضافة")}${PL}</button>
  </div>`;
}

/* لوحة الإجراءات الجانبية */
function personActionsPanel() {
  const I = {
    msg:   '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6 8.5-6"/></svg>',
    bell:  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 10-12 0c0 6-2 7-2 7h16s-2-1-2-7M10.5 20a2 2 0 003 0"/></svg>',
    stop:  '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="12" cy="12" r="9"/><rect x="8.8" y="8.8" width="6.4" height="6.4" rx="1.2" fill="#fff"/></svg>',
    play:  '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="12" cy="12" r="9"/><path d="M10.2 8.3l6 3.7-6 3.7z" fill="#fff"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M9.4 3h5.2c.5 0 .9.4.9.9V5h4.1c.5 0 .9.4.9.9s-.4.9-.9.9h-.9v12.4c0 1-.8 1.8-1.8 1.8H7.1c-1 0-1.8-.8-1.8-1.8V6.8h-.9c-.5 0-.9-.4-.9-.9S3.9 5 4.4 5h4.1V3.9c0-.5.4-.9.9-.9z"/></svg>',
    edit:  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>',
    move:  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l-3 3 3 3M2 12h9M19 15l3-3-3-3M22 12h-9"/></svg>',
    key:   '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L19 4M16 4h3v3"/></svg>'
  };
  return `<aside class="pt-panel${ptPanelCollapsed() ? " collapsed" : ""}" id="ptPanel">
    <button class="pt-panel-toggle" onclick="window.ptPanelToggle()" aria-label="طيّ">&laquo;</button>
    <button class="pt-act a-msg"   onclick="window.ptAct('msg')">إرسال رسالة${I.msg}</button>
    <button class="pt-act a-bell"  onclick="window.ptAct('bell')">إرسال إشعار${I.bell}</button>
    <button class="pt-act a-stop"  onclick="window.ptAct('stop')">إيقاف مؤقت${I.stop}</button>
    <button class="pt-act a-play"  onclick="window.ptAct('play')">تفعيل${I.play}</button>
    ${String((STATE && STATE.page) || "") === "students"
      ? `<button class="pt-act a-move" onclick="window.ptAct('move')">نقل طالب${I.move}</button>` : ""}
    <button class="pt-act a-edit"  onclick="window.ptAct('edit')">تعديل${I.edit}</button>
    ${isTopAdmin()
      ? `<button class="pt-act a-key" onclick="window.ptAct('pwd')">تعيين كلمة مرور${I.key}</button>` : ""}
    <button class="pt-act a-del"   onclick="window.ptAct('delete')">حذف${I.trash}</button>
  </aside>`;
}

/* حالةُ اللوحة تُحفظ: كانت تُطوى ولا تُذكر، فمن طواها مرّةً وجدها مطويّةً
   أبداً ومن فتحها عادت تُطوى مع كلّ إعادة رسم. والافتراضُ مفتوحةٌ لأن
   إجراءاتِها هي عملُ الصفحة لا زينةً فيها. */
window.ptPanelToggle = function () {
  const el = document.getElementById("ptPanel");
  if (!el) return;
  const col = el.classList.toggle("collapsed");
  try { localStorage.setItem("ptPanelCollapsed", col ? "1" : "0"); } catch (e) { softFail("ptPanelToggle", e); }
};

function ptPanelCollapsed() {
  try { return localStorage.getItem("ptPanelCollapsed") === "1"; } catch (e) { return false; }
}
window.ptSearch = function (q) {
  ptFlush();
  const t = String(q || "").trim();
  document.querySelectorAll("#ptBody tr").forEach(tr => {
    tr.style.display = !t || (tr.dataset.name || "").indexOf(t) > -1 ? "" : "none";
  });
};
/* زر السهم بجوار عنوان الصفحة */
/* «رجوع» لا يُخرج من النظام (٤٦٠): الصفحةُ المفتوحةُ من رابطٍ مباشر بلا صفحةٍ قبلها
   كان «رجوع» فيها يخرج من الموقع إلى صفحةٍ فارغة. فيُرجَع إن كان قبلها شاشةٌ من
   النظام (قيدٌ دُفع في هذه الجلسة، أو جاء منها من صفحةٍ من الموقع نفسِه)، وإلّا
   فإلى الرئيسية. */
window.backOrHome = function () {
  let ref = "";
  try { ref = document.referrer ? new URL(document.referrer).origin : ""; } catch (e) { softFail("backOrHome", e); }
  if ((typeof NAV_PUSHED !== "undefined" && NAV_PUSHED > 0) || ref === location.origin) { history.back(); return; }
  location.href = /\/admin\//.test(location.pathname) ? "dashboard.html" : "index.html";
};
function backArrow() {
  return `<button class="pt-arrow" onclick="window.backOrHome()" title="رجوع">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button>`;
}

/* الصفوف المحدَّدة */
function ptSelected() {
  return [...document.querySelectorAll("#ptBody tr.sel")].map(tr => tr.dataset.id);
}

/* تصفية حسب الحالة */
window.ptFilter = function (mode) {
  ptFlush();
  document.querySelectorAll("#ptBody tr").forEach(tr => {
    const on = tr.dataset.active === "1";
    tr.style.display = mode === "all" ? "" : (mode === "on" ? (on ? "" : "none") : (on ? "none" : ""));
  });
  /* الزرُّ المختار يُبرَز، والبحثُ يبقى مطبَّقاً فوق الفرز */
  document.querySelectorAll(".pt-tab").forEach(b => {
    b.classList.toggle("on", b.dataset.ptfilter === mode);
  });
};
/* فرزُ بطاقات المنشآت بالحالة — نظيرُ ptFilter في الجداول */
window.facFilter = function (mode) {
  document.querySelectorAll("#facGrid .fac-card").forEach(function (c) {
    var on = c.getAttribute("data-active") !== "0";
    c.style.display = mode === "all" ? "" : (mode === "on" ? (on ? "" : "none") : (on ? "none" : ""));
  });
  document.querySelectorAll(".pt-tab").forEach(function (b) {
    b.classList.toggle("on", b.dataset.ptfilter === mode);
  });
};

window.ptFilterOpen = function (btn) {
  const pan = document.getElementById("ptFilterPanel");
  if (pan) pan.style.display = pan.style.display === "block" ? "none" : "block";
};

/* تحديث حالة مجموعة مستخدمين */
function ptSetActive(ids, val) {
  let n = 0;
  ids.forEach(id => {
    const u = DB.users && DB.users.find(x => String(x.id) === String(id));
    if (u) { u.active = val; persistSet("users", u); n++; }
  });
  return n;
}

/* إجراءات لوحة الجانب — كلها تعمل فعلياً */
/* حسابُ الدخول الموافقُ لصفٍّ في الجدول: صفوفُ الكادر والمشرفين حساباتٌ
   في users بنفسها، وصفوفُ الطلاب والمعلّمين سجلّاتٌ في مجموعاتها لها
   حسابٌ منفصل — فيُبحث عن الحساب ولا يُفترض أنّ معرّف الصفّ هو معرّفُه. */
function ptAcctOf(id) {
  const users = dbArr("users");
  const sid = String(id);
  const eq  = (a, b) => a && b && String(a).trim() === String(b).trim();
  const eqi = (a, b) => a && b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

  let u = users.find(x => x && String(x.id) === sid);
  if (u) return u;

  const st = dbArr("students")
    .find(x => x && String(x.id) === sid);
  if (st) { u = spAccountOf(st); if (u) return u; }

  const t = dbArr("teachers")
    .find(x => x && String(x.id) === sid);
  if (t) {
    u = users.find(x => x && eq(x.teacherId, t.id)) ||
        users.find(x => x && x.role === "teacher" && eq(x.uid, t.uid)) ||
        users.find(x => x && x.role === "teacher" && eqi(x.email, t.email)) ||
        (t.idNo ? users.find(x => x && (eq(x.username, t.idNo) || eq(x.idNo, t.idNo))) : null) ||
        users.find(x => x && x.role === "teacher" && eq(x.name, t.name)) || null;
    if (u) return u;
  }
  return null;
}

/* =========================================================================
   أزرارُ اللوحة تعمل على سجلّات الصفحة نفسِها (٤٧٣)
   -------------------------------------------------------------------------
   «هذه الأزرار كلّها لا تعمل عند التحديد، والحذفُ لا يحذف». كانت كلُّها
   تبحث عن المحدَّدين في users وحدَها — وصفوفُ صفحات الطلاب والمعلّمين
   والحلقات سجلّاتٌ في مجموعاتها لا حسابات. فالإيقافُ يقول «٠ مستخدم»،
   والحذفُ «لم يُحدَّد مستخدم»، والرسالةُ لا تصل أحداً.
   فصار الجدولُ يحمل مجموعتَه (data-coll)، وكلُّ زرٍّ يعمل عليها:
     • الإيقافُ والتفعيل: على السجلّ نفسِه (active + status) كزرّ الصفّ.
     • الحذف: بحرّاس الحذف الفرديّ نفسِها — حلقةٌ فيها طلاب، ومعلّمٌ له
       حلقات لا يُحذفان، ورقمُ هوية الطالب يُخلى من الفهرس.
     • الرسالةُ والإشعار: إلى حساب دخول كلِّ سجلّ، وللحلقة إلى معلّمها.
   وصفحاتُ الحسابات (المستخدمون والمشرفون والمدراء) كما كانت.
   ========================================================================= */
function ptColl() {
  const b = document.getElementById("ptBody");
  return String((b && b.dataset.coll) || "users");
}
function ptRecs(ids) {
  const coll = ptColl();
  const list = Array.isArray(DB[coll]) ? DB[coll] : [];
  return ids.map(id => list.find(x => x && String(x.id) === String(id))).filter(Boolean);
}
/* حساباتُ الدخول لمن حُدِّد — ومن لا حسابَ له يُعدّ ولا يُخترع له */
function ptRecipients(ids) {
  const coll = ptColl();
  const out = [], seen = {};
  let none = 0;
  ptRecs(ids).forEach(r => {
    let u = null;
    if (coll === "users") u = r;
    else if (coll === "circles") u = r.teacherId ? ptAcctOf(r.teacherId) : null;
    else u = ptAcctOf(r.id);
    if (!u) { none++; return; }
    const k = String(u.id);
    if (!seen[k]) { seen[k] = 1; out.push(u); }
  });
  return { users: out, none: none };
}

window.ptAct = function (kind) {
  const ids = ptSelected();
  if (!ids.length) { showToast("حدّد صفاً واحداً على الأقل", "warn"); return; }
  const coll = ptColl();
  const recs = ptRecs(ids);
  const people = (DB.users || []).filter(u => ids.indexOf(String(u.id)) > -1);
  const names = (coll === "users" ? people : recs).map(u => u.name || u.email || "—").join("، ");

  if (kind === "msg" || kind === "bell") {
    const isMsg = kind === "msg";
    const rc = ptRecipients(ids);
    if (!rc.users.length) {
      showToast(coll === "circles" ? "لا حسابَ دخولٍ لمعلّمي الحلقات المحدَّدة"
        : "لا حسابَ دخولٍ لمن حُدِّد — أنشئ له حساباً أوّلاً", "warn");
      return;
    }
    openModal(
      isMsg ? "إرسال رسالة" : "إرسال إشعار",
      `إلى ${rc.users.length} حساب: ${rc.users.map(u => u.name || u.email || "—").join("، ")}` +
        (rc.none ? ` — و${rc.none} بلا حساب دخول` : ""),
      `<div class="form-grid">
        <div class="field full"><label>العنوان <span class="req">*</span></label>
          <input id="ptMsgTitle" placeholder="${isMsg ? "عنوان الرسالة" : "عنوان الإشعار"}"></div>
        <div class="field full"><label>النص <span class="req">*</span></label>
          <textarea id="ptMsgBody" rows="4" placeholder="اكتب النص هنا"></textarea></div>
      </div>`,
      `<button class="btn btn-primary" data-action="pt-send-${kind}">إرسال</button>
       <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`
    );
    return;
  }

  /* التعديلُ من اللوحة: صفٌّ واحدٌ لا غير — تعديلُ عشرةٍ معاً لا معنى له */
  /* النقلُ يفتح شاشةَ نقل الطلاب المبنيّة أصلاً، محمّلاً المحدَّدين */
  if (kind === "move") {
    try { sessionStorage.setItem("__moveIds", JSON.stringify(ids)); } catch (e) { softFail("ptAct", e); }
    go("move-students");
    return;
  }

  if (kind === "edit") {
    if (ids.length !== 1) { showToast("حدّد صفاً واحداً للتعديل", "warn"); return; }
    const pg = String((STATE && STATE.page) || "");
    if (pg === "circles")      { modalEditCircle(ids[0]);  return; }
    if (pg === "teachers")     { modalEditTeacher(ids[0]); return; }
    if (pg === "students")     { modalEditStudent(ids[0]); return; }
    showToast("التعديل غير متاح في هذه الشاشة", "warn");
    return;
  }

  /* تعيينُ كلمةِ مرورٍ جديدة — لا عرضُ القديمة.
     القديمةُ لا تُعرض لأنّها لا توجد عندنا: فايربيس يحفظها مُلبَّدةً
     ولا يُرجعها لأحد، وملفُّ المستخدم في Firestore لا يحمل منها شيئاً
     (انظر createAuthUser: «لا تُخزَّن ولا تُسجَّل»). وخزنُها نصّاً ظاهراً
     يجعل كلَّ من قرأ المجموعةَ مالكاً لحسابات النظام كلِّها. فسبيلُ
     الإدارة إلى تسليم حسابٍ ضاعت كلمتُه: تعيينُ جديدةٍ تُعرض مرّةً
     واحدةً ثمّ تُسلَّم لصاحبها. */
  if (kind === "pwd") {
    if (!isTopAdmin() && ["mosqueManager", "complexManager"].indexOf(myRoleNow()) < 0) {
      showToast("تعيين كلمة المرور للإدارة ومدير المنشأة", "warn"); return;
    }
    if (ids.length !== 1) { showToast("حدّد صفاً واحداً لتعيين كلمة مروره", "warn"); return; }
    const acc = ptAcctOf(ids[0]);
    if (!acc) {
      showToast("لا حساب دخولٍ لهذا السجلّ — أنشئ له حساباً أوّلاً", "warn");
      return;
    }
    /* (٧٣٣) ومديرُ المنشأة لحسابات منشأته وحدها */
    if (!mgrMayAccount(acc)) { showToast("هذا الحسابُ خارج منشأتك أو في دورٍ لا تملك إدارتَه", "warn"); return; }
    const uid0 = String(acc.uid || acc.id || "");
    if (!uid0) { showToast("لم يُعرف معرّفُ حساب الدخول", "warn"); return; }
    window.__ptPwdUid  = uid0;
    window.__ptPwdName = String(acc.name || "");
    /* بريدٌ حقيقيٌّ أم بريدُ هويةٍ اصطناعيّ؟ الفارقُ عمليٌّ لا شكليّ:
       {الهوية}@mirath.id لا تصله رسالةٌ أبداً، فلا رابطَ تعيينٍ يُرسل إليه.
       وإرسالُ الرابطِ يعمل على الخطّة المجّانيّة، وتعيينُ الكلمةِ بيد
       الإدارةِ لا يعمل إلا بنشر الدوالّ (Admin SDK) — فيُعرض الطريقان
       ويُقال لكلٍّ شرطُه، ولا يُترك المديرُ يضغط زرّاً لا يعمل بلا بيان. */
    const mail0 = String(acc.loginEmail || acc.email || "").trim();
    const realMail = mail0 && mail0.indexOf("@mirath.id") < 0 ? mail0 : "";
    window.__ptPwdEmail = realMail;
    const gen = randomPassword(14);
    openModal("كلمة مرور الحساب", esc(acc.name || ""),
      noteCard("كلمةُ المرور الحاليّة <strong>لا تُعرض</strong>: فايربيس يحفظها " +
               "مُلبَّدةً ولا يُرجعها لأحد، والمشروعُ لا يخزّنها. " +
               "فالسبيلُ إمّا رابطُ تعيينٍ يفتحه صاحبُ الحساب، " +
               "وإمّا كلمةٌ تعيّنها الإدارةُ وتُسلّمها بيدها.") +
      (realMail
        ? noteCard("<strong>١· رابطُ تعيينٍ إلى بريده</strong> — يُرسل إلى " +
                   "<b>" + esc(realMail) + "</b>، ويعمل الآن بلا شرط.") +
          `<div style="margin:8px 0 14px">
             <button type="button" class="btn btn-primary"
               data-action="pt-pwd-link">إرسال الرابط إليه</button></div>`
        : noteCard("<strong>لا رابطَ يُرسل:</strong> هذا الحساب يدخل برقم الهوية " +
                   "(<span dir=\"ltr\">" + esc(mail0 || "—") + "</span>) " +
                   "وبريدُ الهوية الاصطناعيُّ لا تصله رسائل.")) +
      noteCard((realMail ? "<strong>٢· " : "<strong>") +
               "كلمةٌ تعيّنها الإدارةُ الآن</strong> — تُعرض مرّةً واحدةً " +
               "لتسلّمها لصاحبها، وتُقطع جلساتُه القائمة. " +
               "وهذه <strong>تحتاج نشرَ الدوالّ على الخادم</strong> " +
               "(خطة Blaze) — فتغييرُ كلمةِ مرورِ غيرِك لا يقدر عليه المتصفّح.") +
      `<div class="form-grid" style="margin-top:12px">
        <div class="field full"><label>كلمة المرور الجديدة <span class="req">*</span></label>
          <input id="ptPwdVal" dir="ltr" value="${esc(gen)}" onclick="this.select()"></div>
        <div class="field full">
          <button type="button" class="btn btn-ghost"
            onclick="(function(){var e=document.getElementById('ptPwdVal');
              if(e){e.value=window.randomPassword?window.randomPassword(14):e.value;e.select();}})()"
            >توليد كلمة أخرى</button></div>
      </div>`,
      `<button class="btn btn-primary" data-action="pt-set-pwd">تعيين الآن</button>
       <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
    return;
  }

  if (kind === "stop" || kind === "play") {
    const val2 = kind === "play";
    /* (٥٥٢) «تم تفعيل/إيقاف» بعد قبول الخادم — وما رُفض يعود كما كان ولا يُعلن نجاح */
    const list = coll !== "users" ? recs
      : ids.map(id => DB.users && DB.users.find(x => String(x.id) === String(id))).filter(Boolean);
    const items = list.map(r => {
      const snap = JSON.parse(JSON.stringify(r));
      r.active = val2;
      /* على السجلّ نفسِه كزرّ الصفّ: active والحالةُ معاً */
      if (coll !== "users") r.status = val2 ? "نشط" : "متوقف";
      return [r, () => recRestore(r, snap)];
    });
    return saveManyOrUndo(coll !== "users" ? coll : "users", items).then(res => {
      mount();
      if (res.bad) return false;
      const what = coll !== "users" ? ({ students: "طالب", teachers: "معلّم", circles: "حلقة" }[coll] || "سجلّ") : "مستخدم";
      showToast(`${val2 ? "تم تفعيل" : "تم إيقاف"} ${res.ok} ${what}`, "success");
      return true;
    });
  }

  if (kind === "delete") {
    const what = { students: "طالب", teachers: "معلّم", circles: "حلقة" }[coll] || "مستخدم";
    const n = coll === "users" ? ids.length : recs.length;
    openModal("تأكيد الحذف", "",
      noteCard(`سيتم حذف <strong>${n}</strong> ${what} نهائياً: ${esc(names)}. لا يمكن التراجع.`) +
      (coll !== "users" ? noteCard("تبقى بعد الحذف خططُهم وحضورُهم وتسميعُهم وحساباتُ دخولهم سجلّاً — " +
        "وما لا يُحذف فرادى لا يُحذف هنا: الحلقةُ التي فيها طلاب، والمعلّمُ المسؤولُ عن حلقة. " +
        "إن أردتَ حفظَ كلِّ شيء فأوقِفهم بدل حذفهم.") : ""),
      `<button class="btn btn-danger" data-action="pt-delete">حذف نهائي</button>
       <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`
    );
  }
};

/* إرسالُ رابطِ تعيينٍ إلى بريد صاحب الحساب — يعمل على الخطّة المجّانيّة:
   الإرسالُ عمليةٌ على مستوى المشروع لا على مستوى الجلسة، فلا يُخرج المديرَ
   من حسابه ولا يحتاج خادماً. ومن لا بريدَ حقيقيَّ له لا يُعرض له هذا. */
window.ptPwdLink = function () {
  const em = String(window.__ptPwdEmail || "");
  if (!em) { showToast("لا بريدَ حقيقيّاً لهذا الحساب — لا رابطَ يُرسل", "warn"); return; }
  const a = window.__auth ||
            ((typeof firebase !== "undefined" && firebase.auth) ? firebase.auth() : null);
  if (!a || typeof a.sendPasswordResetEmail !== "function") {
    showToast("خدمةُ البريد غير متاحة الآن", "warn"); return;
  }
  const btn = document.querySelector('[data-action="pt-pwd-link"]');
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ الإرسال.."; }
  a.sendPasswordResetEmail(em)
    .then(function () {
      try { closeModal(); } catch (e) { softFail("ptPwdLink", e); }
      showToast("أُرسل رابطُ التعيين إلى " + em, "success");
    })
    .catch(function (e) {
      if (btn) { btn.disabled = false; btn.textContent = "إرسال الرابط إليه"; }
      showToast("تعذّر الإرسال: " + ((e && e.message) || ""), "warn");
    });
};

/* تنفيذُ تعيين كلمة المرور — عبر الدالة السحابية updateUserLogin:
   تغييرُ كلمةِ مرورِ غيرك لا يقدر عليه عميلُ المتصفّح، فهو من عملِ
   Admin SDK على الخادم وحده. */
window.ptPwdSave = function () {
  const uid = String(window.__ptPwdUid || "");
  const el  = document.getElementById("ptPwdVal");
  const pw  = el ? String(el.value || "") : "";
  if (!uid) { showToast("لم يُعرف الحساب", "warn"); return; }
  if (pw.length < 8) { showToast("كلمة المرور ثمانية أحرف على الأقل", "warn"); return; }
  const btn = document.querySelector('[data-action="pt-set-pwd"]');
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ التعيين.."; }
  spCallFn("updateUserLogin", { uid: uid, password: pw })
    .then(function () {
      try { closeModal(); } catch (e) { softFail("ptPwdSave", e); }
      openModal("كلمة المرور الجديدة", esc(window.__ptPwdName || ""),
        noteCard("تُغيَّرت كلمةُ المرور وقُطعت الجلساتُ القائمة. " +
                 "سلّم هذه الكلمةَ لصاحبها — <strong>لن تظهر مرّةً أخرى</strong>.") +
        `<div class="form-grid" style="margin-top:12px">
          <div class="field full"><label>كلمة المرور</label>
            <input dir="ltr" readonly value="${esc(pw)}" onclick="this.select()"></div>
        </div>`,
        `<button class="btn btn-primary" data-action="close-modal">تم</button>`);
      window.__ptPwdUid = "";
    })
    .catch(function (e) {
      if (btn) { btn.disabled = false; btn.textContent = "تعيين"; }
      showToast(String((e && e.message) || "تعذّر تعيين كلمة المرور"), "warn");
    });
};

/* تنفيذ الإرسال والحذف بعد التأكيد */
window.ptSend = function (kind) {
  const title = (val("#ptMsgTitle") || "").trim();
  const text  = (val("#ptMsgBody") || "").trim();
  if (!title || !text) { showToast("العنوان والنص مطلوبان", "warn"); return; }
  const ids = ptSelected();
  /* (٤٧٣) إلى حسابات من حُدِّد في أيّ صفحة — لا إلى users وحدَها */
  const people = ptRecipients(ids).users;
  const coll = kind === "msg" ? "site_messages" : "notifications";
  if (!Array.isArray(DB[coll])) DB[coll] = [];
  /* (٥٥٣) «تم الإرسال» بعد قبول الخادم — وما رُفض لا يبقى في الشاشة، وتبقى النافذةُ بنصّها */
  const items = people.map(u => {
    const rec = { id: Date.now() + "-" + u.id, title, text, ts: Date.now(),
                  toEmail: loginMailOf(u), toId: u.id, read: false,
                  type: kind === "msg" ? "info" : "warn" };
    DB[coll].push(rec);
    return [rec, () => { const i = DB[coll].indexOf(rec); if (i > -1) DB[coll].splice(i, 1); }];
  });
  return saveManyOrUndo(coll, items).then(res => {
    if (res.bad) return false;
    closeModal();
    showToast(`تم الإرسال إلى ${res.ok} مستخدم`, "success");
    return true;
  });
};

/* =========================================================================
   حذفُ المستخدم — المستندُ وحسابُ الدخول معاً (٤٣٠)
   -------------------------------------------------------------------------
   كان يُحذف مستندُ users وحدَه ويبقى حسابُ الدخول في Authentication قائماً،
   فإذا دخل به صاحبُه لم تجد صفحةُ الدخول له ملفّاً فأنشأت طلبَ انضمامٍ جديداً
   — فيعود المحذوفُ إلى قائمة الطلبات.

   فيُحذف عبر الدالّة السحابية deleteUserFully (للمدير وحدَه): تحذف الحسابَ
   والمستندَ معاً، وتمنع حذفَ آخر مدير وحذفَ المرءِ نفسَه. فإن لم تكن منشورةً
   أو تعذّر بلوغُها حُذف المستندُ كما كان، ويُبلَّغ المديرُ أنّ حسابَ الدخول
   باقٍ. وما ترفضه الدالّةُ رفضاً صريحاً لا يُحذف من طريقٍ آخر.
   ========================================================================= */
const PT_DEL_HARD_REFUSE = ["functions/permission-denied", "permission-denied",
                            "functions/failed-precondition", "failed-precondition",
                            "functions/invalid-argument", "invalid-argument",
                            "functions/unauthenticated", "unauthenticated"];

window.ptDelete = async function () {
  /* (٤٧٣) صفحاتُ السجلّات تُحذف سجلّاتُها بحرّاس الحذف الفرديّ نفسِها */
  if (ptColl() !== "users") { ptDeleteRecs(); return; }
  const ids = ptSelected().filter(id => (DB.users || []).some(x => String(x.id) === String(id)));
  closeModal();
  if (!ids.length) { showToast("لم يُحدَّد مستخدمٌ للحذف", "warn"); return; }

  const me = (STATE && STATE.user) || {};
  /* (٧٣٣) ومديرُ المنشأة: الدالّةُ تحذف حسابَ الدخول لحسابات منشأته (requireAdminOrScopedManager) */
  const canFn = (me.role === "admin" || me.role === "owner" || me.role === "mosqueManager" ||
                 me.role === "complexManager") && typeof spCallFn === "function";
  let full = 0, docOnly = 0;
  const refused = [];

  /* =====================================================================
     لا يحذف المديرُ نفسَه، ولا يُحذف آخرُ مديرٍ للنظام (٤٣٢)
     ---------------------------------------------------------------------
     الدالّةُ السحابية ترفض الحالتين، لكنها غيرُ منشورة — فكان المسارُ
     البديلُ يحذف مستندَ الحساب بلا سؤال: يحذف المديرُ نفسَه فيُقفل خارج
     النظام، أو يحذف آخرَ مديرٍ فلا يبقى من يدير. فيُمنعان هنا قبل أيّ
     طريق، ويُقال السبب.
     ===================================================================== */
  const myIds = [String(me.uid || ""), String(me.id || "")].filter(Boolean);
  const isTop = x => x && (x.role === "admin" || x.role === "owner") && x.active !== false;
  const topLeft = (DB.users || []).filter(x => isTop(x) && ids.indexOf(String(x.id)) === -1).length;
  const guarded = [];
  for (const id of ids.slice()) {
    const u = (DB.users || []).find(x => String(x.id) === String(id));
    if (!u) continue;
    if (myIds.indexOf(String(u.id)) > -1 || myIds.indexOf(String(u.uid || "")) > -1) {
      guarded.push((u.name || "حسابك") + ": لا تحذف حسابك أنت — يحذفه مديرٌ آخر");
      ids.splice(ids.indexOf(id), 1);
    } else if (isTop(u) && topLeft === 0) {
      guarded.push((u.name || "المدير") + ": آخرُ مديرٍ للنظام لا يُحذف — أنشئ مديراً آخر أوّلاً");
      ids.splice(ids.indexOf(id), 1);
    }
  }
  if (guarded.length) showToast("لم يُحذف: " + guarded.join(" · "), "warn");
  if (!ids.length) { mount(); return; }

  for (const id of ids) {
    const u = (DB.users || []).find(x => String(x.id) === String(id));
    if (!u) continue;
    const uid = String(u.uid || u.id);
    let viaFn = false;
    if (canFn) {
      try {
        await spCallFn("deleteUserFully", { uid: uid });
        viaFn = true;
      } catch (e) {
        const code = String((e && e.code) || "");
        if (PT_DEL_HARD_REFUSE.indexOf(code) > -1) {
          refused.push((u.name || uid) + ": " + ((e && e.message) || code));
          continue;                       /* رفضٌ صريح: لا يُحذف من طريقٍ آخر */
        }
        console.warn("deleteUserFully:", e);
      }
    }
    /* (S2) الملفُّ المصدرُ الذي رُبط منه الحساب (linkedFrom) يُحذف معه — كان يبقى بلا uid فيعود
       الحسابُ المحذوف عند دخوله التالي بدوره ونطاقه القديمَين (login.html يجده ويربطه ثانيةً).
       ولا يُحذف مصدرٌ ربطه حسابٌ آخر (uid غيرُ هذا) */
    const _src = String(u.linkedFrom || "");
    const _srcRecs = (DB.users || []).filter(x => x && String(x.id) !== String(id) && (
      (_src && String(x.id) === _src) || (String(x.uid || "") === uid && String(x.id) !== uid) ||
      /* وربطٌ قديمٌ سبق حفظَ linkedFrom: الملفُّ بلا uid بالهويّة نفسِها أو بريدِ الدخول نفسِه */
      (!_src && !x.uid && u.username && String(x.username || "") === String(u.username)) ||
      (!_src && !x.uid && u.loginEmail && String(x.loginEmail || "").toLowerCase() === String(u.loginEmail).toLowerCase())))
      .filter(x => !x.uid || String(x.uid) === uid);
    const i = (DB.users || []).findIndex(x => String(x.id) === String(id));
    if (i > -1) DB.users.splice(i, 1);
    _srcRecs.forEach(x => {
      const k = (DB.users || []).indexOf(x); if (k > -1) DB.users.splice(k, 1);
      persistDelete("users", x.id);
    });
    if (viaFn) {
      full++;
      /* الدالّةُ حذفت users/{uid}؛ ويُحذف المستندُ بمعرّفه إن اختلف عن uid */
      if (String(id) !== uid) persistDelete("users", id);
      else { try { auditDrop("users", id); } catch (e) { softFail("ptDelete", e); } }
    } else {
      docOnly++;
      persistDelete("users", id);
    }
  }

  if (full) showToast(`حُذف ${toArabicDigits(full)} مستخدم مع حساب الدخول`, "success");
  if (docOnly) {
    showToast(`حُذف ${toArabicDigits(docOnly)} مستخدم من النظام — وحسابُ الدخول باقٍ في ` +
              "Authentication: يُحذف من Firebase Console أو بنشر الدوالّ السحابية", "warn");
  }
  if (refused.length) showToast("لم يُحذف: " + refused.join(" · "), "warn");
  mount();
};


function ptDeleteRecs() {
  const coll = ptColl();
  const recs = ptRecs(ptSelected());
  closeModal();
  if (!recs.length) { showToast("لم يُحدَّد سجلٌّ للحذف", "warn"); return; }
  let done = 0;
  const kept = [];
  recs.forEach(r => {
    const id = r.id;
    if (coll === "circles") {
      const n = (DB.students || []).filter(s => s && String(s.circleId || "") === String(id)).length;
      if (n) { kept.push((r.name || "حلقة") + ": فيها " + toArabicDigits(n) + " طالباً"); return; }
    }
    if (coll === "teachers") {
      const tc = (DB.circles || []).filter(c => c && c.teacherId != null && c.teacherId !== "" &&
                   String(c.teacherId) === String(id));
      if (tc.length) { kept.push((r.name || "معلّم") + ": مسؤولٌ عن " + toArabicDigits(tc.length) + " حلقة"); return; }
    }
    DB[coll] = (DB[coll] || []).filter(x => String(x.id) !== String(id));
    persistDelete(coll, id);
    if (coll === "students" && r.idNo) {
      try { idIdxDrop(r.idNo, id); } catch (e) { console.warn("idIdxDrop:", e); }
    }
    done++;
  });
  const what = { students: "طالب", teachers: "معلّم", circles: "حلقة" }[coll] || "سجلّ";
  if (done) showToast("حُذف " + toArabicDigits(done) + " " + what, "success");
  if (kept.length) showToast("لم يُحذف: " + kept.join(" · ") + " — انقل أو أسنِد أوّلاً", "warn");
  renderNav(); mount();
}

/* ---- أعمدة الجداول ---- */
function colPhoto() { return { h: "الصورة", cell: p2 => `<td class="pt-photo"><span class="pt-avatar">${personAvatar(p2)}</span></td>` }; }
function colName()  { return { h: "الاسم",  cell: p2 => `<td class="pt-name">${esc(p2.name || "—")}</td>` }; }
function colState() { return { h: "الحالة", cell: (p2, a) => `<td><span class="pt-badge ${a ? "on" : "off"}">${a ? "فعال" : "متوقف"}</span></td>` }; }
function colPhone() { return { h: "رقم الواتس", cell: p2 => `<td dir="ltr" class="pt-num">${esc(p2.phone || p2.whatsapp || "—")}</td>` }; }
function colNat()   { return { h: "الجنسية", cell: p2 => `<td>${esc(p2.nationality || "المملكة العربية السعودية")}</td>` }; }

/* =========================================================================
   رقمُ الهوية في جداول الأشخاص
   -------------------------------------------------------------------------
   «أريد أن يظهر لي في بيانات المعلّم أو المدير أو المشرف أو الطالب رقمُ
   الهوية».

   وهو رقمُ الدخول نفسُه: حسابُ المستخدم يحمله في username، وسجلُّ الكادر
   والطالب في idNo. فيُقرأ من أيّهما وُجد، ولا يُخترع له حقلٌ جديد.
   ========================================================================= */
function colIdNo()  {
  return { h: "رقم الهوية", cell: p2 => {
    const v = String((p2 && (p2.idNo || p2.username || p2.idNumber)) || "").trim();
    return `<td dir="ltr" class="pt-num${v ? "" : " pt-muted"}">${esc(v || "—")}</td>`;
  } };
}

/* تبويبا صفحة الكادر: المعلّمون والمدراء في مجموعةٍ واحدة، وقد صار
   بينهما فارقٌ مخزَّن (staffRole) — فيُفصلان في العرض أيضاً، وإلا فما
   فائدةُ التمييز. الافتراضُ المعلّمون: هم غالبُ المجموعة. */
/* مشرفو النطاق الحالي: حساباتُ الإدارة في users داخل ما يراه المستخدم.

   المعلّمون سجلّاتٌ في teachers، والمشرفون حساباتُ دخولٍ في users —

   مجموعتان مختلفتان، فيُجمعان هنا ليُعرضا في جدولٍ واحدٍ بتبويبين. */

function scopeSupervisors() {

  var u = (typeof STATE !== "undefined" && STATE.user) || {};

  var mq = facLockedMosqueId();

  if (mq) return facilitySupervisors("mosque", mq);

  var cx = facCtxComplexId() || u.complexId || (typeof STATE !== "undefined" ? STATE.complexId : "");

  if (cx) return facilitySupervisors("complex", cx);

  return dbArr("users").filter(function (x) {

    return x && isMgrRole(x.role);

  });

}



/* (٦٦٢) «عايز مشرفين ومعلمين ولا أريد مدراء — ألغِها»: تبويبُ «المدراء» أُلغي من
   الصفحة لكلّ الأدوار، وتُفتح على المعلّمين. حساباتُ المدراء نفسُها لا تُمسّ —
   تُدار من صفحة المستخدمين والحسابات. والجدولُ (_mgrAcct) باقٍ في الكود: إعادةُ
   التبويب بتغيير هذه الدالّة وحدها. */
function staffMgrTabOn() { return false; }

function staffTabCur() {
  var v = String(STATE.staffTab || "");
  if (v === "managers" && !staffMgrTabOn()) v = "";
  if (v === "managers" || v === "sups" || v === "teachers") return v;
  /* =========================================================================
     الصفحةُ تُفتح على ما يقوله اسمُها
     -------------------------------------------------------------------------
     «في مدراء المنشآت أريد أن يكون بداخلها المدراء والمشرفين».

     واسمُ الصفحة عند مدير النظام «مدراء المنشآت»، وكانت تُفتح على تبويب
     المعلّمين — فيبحث عن المدراء في صفحةٍ تحمل اسمَهم ولا يجدهم. فتُفتح
     عنده على تبويب المدراء، ويبقى التبويبان الآخران إلى جانبه.

     ولمن دونه — مديرِ المسجد والمجمّع — تبقى على المعلّمين كما كانت: هم
     شأنُه اليوميّ، ومديرُه واحدٌ لا يتغيّر.
     ========================================================================= */
  try {
    var r = meUser().role || "";
    if ((r === "admin" || r === "owner") && staffMgrTabOn()) return "managers";
  } catch (e) { softFail("staffTabCur", e); }
  return "teachers";
}

window.staffTabSet = function (k) {
  const v = ((k === "managers" && staffMgrTabOn()) || k === "sups") ? k : "teachers";
  if (staffTabCur() === v) return;
  STATE.staffTab = v;
  mount();
};

function staffTabsBar(nTeach, nMgr, nSup) {
  const t = staffTabCur();
  const items = [["teachers", "المعلمين", nTeach, "teacher"]];
  if (nSup != null) items.push(["sups", "المشرفين", nSup, "person"]);
  if (nMgr != null && staffMgrTabOn()) items.push(["managers", "المدراء", nMgr, "person"]);
  return `<div class="fac-tabs">
    ${items.map(([k, h, n, i]) =>
      `<button type="button" class="fac-tab${t === k ? " on" : ""}"
        onclick="window.staffTabSet('${k}')">
        ${ic(i, 17)}<span>${esc(h)}</span>
        <b>${n}</b>
      </button>`).join("")}
  </div>`;
}

function adminManagers() {
  /* الصفحةُ واحدةٌ واسمُها يتبع الناظر: مديرُ المسجد يرى فيها معلّميه
     ومشرفيه، ومديرُ النظام يرى مدراءَ المنشآت. والقائمةُ الجانبية تسمّيها
     بالاسم نفسه في shell.js، فلا يختلف البندُ عن العنوان. */
  const _r = meUser().role || "";
  const _all  = cur("teachers");
  /* سجلاتُ الكادر المعلَّمة «مدير» لم تعد تُعرض في تبويبٍ: المدراء
     حساباتٌ في users لا سجلاتُ كادر. والحقلُ باقٍ فلا يُفقد تمييز. */
  const _tchs = _all.filter(x => !isStaffManager(x));
  /* مديرُ النظام يرى المدراءَ وحدهم: الصفحةُ اسمُها «مدراء المنشآت»،
     والمعلّمون شأنُ مديري المساجد لا شأنُه. ولمن دونه يبقى التبويبان. */
  /* مديرُ النظام يرى المدراءَ وحدهم، ومديرُ المسجد يرى معلّميه وحدهم —
     المديرُ عنده واحدٌ لا يتغيّر فلا معنى لصفحةٍ له. والتبويبان يبقيان
     لمن يحتاج الاثنين. */
  /* المشرفون حساباتُ إدارةٍ في users لا سجلّاتٍ في teachers، فيُقرآن من
     مصدرهما ويُعرضان في تبويبٍ ثالث بالجدول نفسه. */
  /* الحساباتُ الإداريةُ في النطاق تُقسَم: تبويبُ «المشرفين» للمشرفين
     وحدهم، وتبويبُ «المدراء» لمديري المساجد والمجمّعات. كانت الدالّةُ
     تُرجعهم جميعاً فيظهر مديرُ المسجد في تبويب المشرفين. */
  const _acctMap = u => ({
    id: u.id, name: u.name || u.email || "—",
    photo: u.photo || "", phone: u.phone || u.whatsapp || "",
    /* رقمُ الهوية هو رقمُ الدخول: username في حساب المستخدم */
    idNo: u.username || u.idNo || "",
    nationality: u.nationality || "", status: u.active === false ? "متوقف" : "نشط",
    active: u.active !== false, _isSup: true,
    /* نطاقُ الحساب نصّاً: أيَّ منشأةٍ يدير — وإلا فالصفُّ اسمٌ بلا موضع */
    scopeName: (facScopeLabel(u)),
    roleAr: u.role === "complexManager" ? "مدير مجمّع"
          : u.role === "mosqueManager"  ? "مدير مسجد" : "مشرف"
  });

  const _accts   = scopeSupervisors();
  const _sups    = _accts.filter(u => String(u.role) === "supervisor").map(_acctMap);
  /* =====================================================================
     وسجلّاتُ الكادر المعلَّمة «مدير منشأة» في تبويب المدراء (٤٣٢)
     ---------------------------------------------------------------------
     كانت تُستبعد من المعلّمين ولا تُضاف إلى المدراء، فتختفي من الصفحة كلّها
     — ورسالةُ التبويب الفارغ نفسُها تطلب تعيين هذا النوع. فتُعرض مع حسابات
     المدراء، ويفتح صفُّها نموذجَ الكادر لا بطاقةَ الحساب. ومن له حسابٌ
     مربوطٌ بسجلّه (uid) لا يُكرَّر.
     ===================================================================== */
  const _acctIds = {};
  _accts.forEach(u => { _acctIds[String(u.id)] = 1; if (u.uid) _acctIds[String(u.uid)] = 1; });
  const _staffMgr = _all.filter(isStaffManager)
    .filter(t => !(t.uid && _acctIds[String(t.uid)]))
    .map(t => Object.assign({}, t, {
      _rowPanel: "edit-teacher", roleAr: "مدير منشأة",
      scopeName: (facScopeLabel(t))
    }));
  const _mgrAcct = _accts.filter(u => String(u.role) !== "supervisor").map(_acctMap).concat(_staffMgr);

  /* «مدراء المنشآت» عند مدير النظام: حساباتُ المدراء في users، لا سجلّاتُ
     الكادر في teachers. مديرُ المسجد يُنشأ حسابُه من صفحة المستخدمين
     ويُربط بمسجده، ولا يُكتب له سجلٌّ في teachers — فكانت الصفحةُ تعدّ
     المجموعة الخطأ وتقول «صفر» وإن كان للمساجد مدراء. */
  /* داخل منشأةٍ بعينها يرى مديرُ النظام التبويبين: مدراؤها ومعلّموها.
     وخارجها تبقى الصفحةُ «مدراء المنشآت» فحسب — وهو معناها عنده. */
  const _inFac   = !!facCtx();
  /* التبويبان يظهران للجميع: مديرُ النظام يحتاج المعلّمين كما يحتاج
     المدراء، وإخفاؤهما عنه كان يجعل الصفحةَ نصفَ صفحة. */
  const _onlyMgr = false;
  const _tab  = staffTabCur();
  const _list = _tab === "managers" ? _mgrAcct
              : (_tab === "sups" ? _sups : _tchs);

  const _title = _tab === "managers" ? "المدراء"
    : (_tab === "sups" ? "المشرفين" : "المعلمين");

  return personTable({
    list: _list, title: _title, toolbar: "circles", actionsPanel: true,
    coll: _tab === "teachers" ? "teachers" : "users",
    /* صفُّ المشرف والمديرِ يفتح بطاقةَ حسابه: هما حسابان في users لا
       سجلّا كادرٍ في teachers، فنموذجُ المعلّم لا يجدهما. والمعلّمون
       وحدهم يفتحون نموذجَهم. */
    rowPanel: _tab === "teachers" ? "edit-teacher" : "panel-user",
    /* «في مدراء المنشآت أريد أن يكون بداخلها المدراء والمشرفين»: تبويبُ
       المدراء كان يُمرَّر null فلا يُرسم أصلاً — فتُسمّى الصفحةُ «مدراء
       المنشآت» وليس فيها تبويبٌ للمدراء. فيُرسَم بعددهم كأخويه،
       والمعلّمون باقون في تبويبهم لمن يحتاجهم. */
    overview: _onlyMgr ? "" : staffTabsBar(_tchs.length, _mgrAcct.length, _sups.length),
    addAction: "modal-teacher",
    empty: _tab === "managers"
      ? "لا مدراء بعد — عيّن «النوع: مدير منشأة» في بيانات من هو مدير."
      : (_tab === "sups"
        ? "لا مشرفين في نطاقك — تُنشأ حساباتهم من صفحة المستخدمين والحسابات."
        : "أضف معلماً من زر الإضافة في شريط الأدوات."),
    /* عمودُ «المنشآت» حُذف: يُملأ من m.managerId وهو حقلٌ لا يُكتب في
       النظام، فيقول «لا يوجد منشآت» في كلّ سطرٍ أبداً — عمودٌ بلا خبر.
       وعمودُ «الإجراءات» حُذف: التعديلُ بالنقر على الصفّ، والباقي في
       لوحة الإجراءات جانباً، فلا يتكرّر الفعلُ في موضعين. */
    cols: (_tab === "teachers")
      ? [ colPhoto(), colName(), colState(), colIdNo(), colPhone(), colNat() ]
      : [ colPhoto(), colName(), colState(),
          { h: "الدور",   cell: p2 => `<td>${esc(p2.roleAr || "—")}</td>` },
          { h: "المنشأة", cell: p2 => `<td class="${p2.scopeName ? "" : "pt-muted"}">${esc(p2.scopeName || "غير مربوط")}</td>` },
          colIdNo(), colPhone() ]
  });
}


/* =========================================================================
   نافذة إضافة/تعديل مستخدم (مشرف · مدير · معلم)
   كانت data-action="modal-user" مشار إليها بلا معالج، فكان الزر لا يفعل شيئاً.
   ========================================================================= */
/* كان الطالب وولي الأمر غائبَين عن القائمة رغم أن النظام يتعامل بهما
   في كل مكان: الصلاحيات والواجهات والتنبيهات. فلا يُعتمد حسابُ طالبٍ
   سجّل دخوله لأن دوره غير معروض أصلاً. */
const USER_ROLES = [
  { k: "complexManager", h: "مدير مجمّع" },
  { k: "mosqueManager",  h: "مدير مسجد" },
  /* المشرف: يعمل في مسجدٍ واحد على الطلاب والحلقات والإجراءات والنقاط */
  { k: "supervisor",     h: "مشرف" },
  { k: "admin",      h: "مدير" },
  { k: "teacher",    h: "معلم / ة" },
  { k: "student",    h: "طالب / ة" },
  { k: "parent",     h: "ولي أمر" },
  /* داعم المسجد: قراءةٌ فقط — لوحة الشرف وتقارير مسجده */
  { k: "donor",      h: "داعم" },

  /* مالك النظام: صلاحيةٌ مطلقة بلا نطاق ولا قيد. لا يُمنح إلا من مالكٍ
     قائم — ولذلك يُرشَّح من القائمة بـ assignableRoles. */
  { k: "owner",      h: "مالك النظام" }
];

/* =========================================================================
   من يُمنح أيّ دور
   -------------------------------------------------------------------------
   منح owner يعني تجاوز كلّ حصرٍ في النظام: النطاق والمالي والهرمية معاً.
   فلو أتيح للمدير رقّى نفسه بنقرة. ولا يمنحه إلا مالكٌ قائم — وهذا ما
   تفرضه قواعد Firestore أيضاً، فالمنع في الواجهة تنبيهٌ لا حماية.
   ========================================================================= */
/* =========================================================================
   المالك والمدير العام سواء
   -------------------------------------------------------------------------
   كان المالك يتفرّد بستّ صلاحيات: رؤية كلّ المجمّعات، وفتح الدورات
   المؤرشفة، وتجاوز شرط الترقية، ومنح دور المالك، وتعديل حسابه، والمالية.
   والتفريق كان يعطّل المدير العام في نظامٍ لا مالك فيه غيره.

   وقد سُوِّي بينهما بطلب الإدارة. والأثر الرقابي يبقى: كلّ حركةٍ خطيرة
   تُرصد في سجل العمليات باسم فاعلها، فالتساوي في الصلاحية لا يعني
   التساوي في الغُفلان.

   ⚠ ما يترتّب على هذا: من ملك حساب مديرٍ ملك النظام كلّه — يمنح نفسه
   دور المالك ويعزل غيره. فحماية حسابات المديرين صارت حماية النظام.
   ========================================================================= */
/* خياراتُ «الحالة» في نافذتَي تعديل الطالب والمعلّم (٤٤٩): كان كلُّ ما ليس
   «نشط» يُختار «متوقف» — ومنه السجلُّ بلا حالة، وهو في الجداول والعدّ نشط
   (status !== "متوقف"). فالحفظُ بلا تغييرٍ كان يوقف السجلَّ بصمت. صار الغائبُ
   «نشط» كما يُعرض، والقيمةُ المحفوظةُ خارج القائمة تُضاف إليها ولا تُبدَّل. */
function statusOpts(st) {
  const v = String(st == null ? "" : st).trim();
  const sel = v === "متوقف" ? "متوقف" : (v === "" || v === "نشط" ? "نشط" : v);
  const opts = ["نشط", "متوقف"];
  if (opts.indexOf(sel) < 0) opts.push(sel);
  return opts.map(o => `<option ${o === sel ? "selected" : ""}>${esc(o)}</option>`).join("");
}

function isTopAdmin(u) {
  const r = ((u || (STATE && STATE.user) || {}).role) || "";
  return r === "owner" || r === "admin";
}

function assignableRoles(keep) {
  const r = meUser().role || "";
  if (isTopAdmin()) return USER_ROLES;          /* المالك والمدير سواء */
  /* ما لا يملك منحَه لا يُعرض عليه (٤٣٩): كانت القائمةُ تعرض على مدير المجمّع
     «مدير مجمّع» و«مدير»، فيختاره ثمّ يردّه userSave وقواعدُ الخادم. ويبقى
     دورُ الحساب المفتوح للتعديل ظاهراً (keep) كي لا يتبدّل بصمتٍ عند الحفظ. */
  return USER_ROLES.filter(x => x.k !== "owner" && (canGrantRole(x.k) || (keep && x.k === keep)));
}

/* المالك لا يُعدَّل ولا يُوقَف إلا من مالك — وإلا عُزل صاحب النظام بنقرة */
function canEditUser(u) {
  const me = meUser().role || "";
  if (isTopAdmin()) return true;                /* كلاهما يعدّل الآخر */
  return !u || u.role !== "owner";
}

/* =========================================================================
   إنشاء حساب دخول في Firebase Auth — دالة واحدة يستدعيها كل مسارات الإضافة
   -------------------------------------------------------------------------
   كان لدينا مساران متباعدان: صفحة «المستخدمون والحسابات» تُنشئ حساب دخول
   حقيقياً، وصفحة «المشرفين / ات» تكتب مستند Firestore فقط — فالمشرف المُضاف
   منها لا يستطيع الدخول إطلاقاً لأن لا حساب Auth له.

   التحصينات المطبَّقة هنا:
   • تطبيق Firebase ثانوي معزول، فجلسة المدير في التطبيق الأساسي لا تتأثر.
   • persistence = NONE فلا يلمس التطبيق الثانوي تخزين المتصفح أصلاً، ثم
     يُحذف بعد الاستخدام (كان يبقى قائماً ويشارك التخزين).
   • كلمة المرور تُولَّد عشوائياً بـ crypto لا يخترعها المدير.
   • البريد الحقيقي: يُرسَل رابط تعيين ولا تُكشف كلمة المرور إطلاقاً.
     بريد الهوية الاصطناعي {id}@mirath.id لا تصله رسائل، فتُعاد كلمة المرور
     مرة واحدة ليسلّمها المدير.
   • معرّف المستند = uid الحقيقي، فتعمل القواعد والدخول بالمطابقة المباشرة.
   ========================================================================= */
const AUTH_HELPER_APP = "userCreator";

function randomPassword(len) {
  /* بلا أحرف متشابهة (0/O · 1/l/I) لتسهيل التسليم اليدوي */
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*";
  const n = len || 20;
  let out = "";
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const buf = new Uint32Array(n);
    crypto.getRandomValues(buf);
    for (let i = 0; i < n; i++) out += abc[buf[i] % abc.length];
  } else {
    for (let i = 0; i < n; i++) out += abc[Math.floor(Math.random() * abc.length)];
  }
  return out;
}

function authErrMsg(err) {
  const c = String((err && err.code) || "");
  if (c.indexOf("email-already-in-use") > -1) return "لهذا البريد أو رقم الهوية حساب دخول بالفعل";
  if (c.indexOf("invalid-email") > -1)        return "صيغة البريد الإلكتروني غير صحيحة";
  if (c.indexOf("weak-password") > -1)        return "كلمة المرور ضعيفة";
  if (c.indexOf("operation-not-allowed") > -1)
    return "التسجيل بالبريد وكلمة المرور معطّل — فعّله من Firebase Console ← Authentication";
  if (c.indexOf("network") > -1)              return "تعذّر الاتصال بالشبكة";
  return "تعذّر إنشاء حساب الدخول" + (c ? " (" + c + ")" : "");
}

/* يُرجع { uid, loginEmail, resetSent, tempPassword } — أو يرمي خطأً واضحاً */
/* =========================================================================
   مزامنة حساب المستخدم مع سجل المعلم
   -------------------------------------------------------------------------
   المجموعتان منفصلتان في هذا المشروع: users فيها حسابات الدخول وأدوارها،
   و teachers فيها سجلات المعلمين التي تُربط بها الحلقات. وإنشاء حساب بدور
   «معلم» كان يكتب في users وحدها، فلا يظهر صاحبه في صفحة «مدراء المنشآت»
   ولا في قائمة «المعلم المسؤول» عند إضافة حلقة، وترجع myTeacherRecord()
   فارغة فلا تُعرف حلقاته. هذه الدالة تسدّ الفجوة عند الحفظ.
   ========================================================================= */
/* =========================================================================
   مزامنة حساب المستخدم مع ملف الطالب
   -------------------------------------------------------------------------
   نفس فجوة المعلمين: users فيها حسابات الدخول، و students فيها ملفات
   الطلاب التي تُربط بها الحلقات والحضور والتسميع. الموافقة على طالب كانت
   تفعّل حسابه فقط، فلا يظهر في صفحة الطلاب ولا تجد له myStudents ملفاً،
   فتبقى واجهته فارغة تماماً.

   وتُكتب studentId في حساب المستخدم ليصير الربط بالمعرّف لا بالاسم.
   ========================================================================= */
/* =========================================================================
   معرّفٌ رقميٌّ لا يتكرّر (٤٣٠)
   -------------------------------------------------------------------------
   كان السجلُّ الجديد يأخذ Date.now() وحدَه. والمزامنةُ تُنشئ عدّةَ سجلّاتٍ
   في حلقةٍ واحدة، فيقع اثنان في الملّي ثانية نفسِها ويأخذان الرقمَ نفسَه،
   فيُكتب الثاني فوق الأوّل في المستند ذاته ويضيع سجلّ صاحبه.

   فيُضمن هنا أن يكون كلُّ رقمٍ أكبرَ من سابقه في الجلسة، وألّا يطابق
   معرّفاً قائماً في المجموعة. يبقى رقماً كما كان فلا يتغيّر شكلُ المعرّفات.
   ========================================================================= */
/* معرّفُ المستند كما يُقرأ: كان Number(d.id) يحوّل كلَّ نصٍّ رقميّ، فـ"0123"
   يصير 123 و"1e3" يصير 1000 و"" يصير 0 — ثمّ يُكتب السجلُّ إلى مستندٍ غير
   مستنده فيتكرّر. يُحوَّل هنا الرقمُ الصريحُ وحدَه (بلا أصفارٍ بادئة، وفي
   حدود الدقّة)، وما سواه يبقى نصّاً كما هو في الخادم (٤٣٠). */
function docIdOf(raw) {
  const s = String(raw);
  if (/^(0|[1-9][0-9]{0,15})$/.test(s)) {
    const n = Number(s);
    if (Number.isSafeInteger(n) && String(n) === s) return n;
  }
  return raw;
}

let FRESH_ID_LAST = 0;
function freshNumId(coll) {
  let n = Date.now();
  if (n <= FRESH_ID_LAST) n = FRESH_ID_LAST + 1;
  const list = coll && Array.isArray(DB[coll]) ? DB[coll] : [];
  while (list.some(x => x && String(x.id) === String(n))) n++;
  FRESH_ID_LAST = n;
  return n;
}

/* حساباتُ طلابٍ تشير إلى سجلٍّ غير موجود — تُعرض ولا تُصلَح تلقائياً (٤٤٣).
   byUid: سجلُّ طالبٍ موجودٌ يحمل uid الحساب نفسه (أنشأته المزامنةُ قبل ٤٤٣) */
const STU_LINK_ISSUES = [];
window.studentLinkIssues = function () { return STU_LINK_ISSUES.slice(); };

function syncStudentRecord(u) {
  if (!u || u.role !== "student") return null;
  if (!Array.isArray(DB.students)) DB.students = [];

  /* (٧٢٨) بالأولوية لا بأوّل تطابق: الطالبُ المربوطُ بمعرّفه لا يسبقه طالبٌ آخر
     بالاسم نفسه، والاسمُ وحدَه لا يأخذ سجلّاً يملكه حسابٌ آخر */
  const _tiers = [
    x => u.studentId && String(x.id) === String(u.studentId),
    x => u.uid && String(x.uid || "") === String(u.uid),
    x => u.email && String(x.email || "").toLowerCase() === String(u.email).toLowerCase(),
    x => u.name && String(x.name || "").trim() === String(u.name).trim() &&
         (!x.uid || String(x.uid) === String(u.uid || ""))
  ];
  let st;
  for (const f of _tiers) { st = DB.students.find(x => x && f(x)); if (st) break; }

  /* =====================================================================
     حسابٌ يشير إلى سجلّ طالبٍ غير موجود (٤٤٣)
     ---------------------------------------------------------------------
     المزامنةُ التلقائيةُ عقب كلّ تحميلٍ للإدارة (syncAllTeachers) كانت
     تُنشئ لهذا الحساب سجلَّ طالبٍ جديداً فارغاً ثمّ تحاول نقلَ studentId
     إليه — فيمنع حارسُ الارتباط النقلَ، ويبقى السجلُّ الجديد، وتتكرّر
     المحاولةُ مع كلّ فتحة (رُصدت على الإنتاج: users/… studentId). والربطُ
     بسجلٍّ آخر قرارٌ لا يُتّخذ تلقائياً. فالتلقائيُّ هنا لا يُنشئ ولا ينقل:
     يُسجَّل الحسابُ في studentLinkIssues() ليراجعه مدير النظام بنفسه.
     ومساراتُ الاعتماد والإضافة الصريحة باقيةٌ كما هي. */
  const autoRun = typeof LINK_AUTO === "number" && LINK_AUTO > 0;
  const dangling = !!u.studentId &&
    !DB.students.some(x => x && String(x.id) === String(u.studentId));
  if (autoRun && dangling) {
    const k = String(u.uid || u.id || "");
    if (!STU_LINK_ISSUES.some(x => x.uid === k)) {
      STU_LINK_ISSUES.push({ uid: k, studentId: String(u.studentId),
                             byUid: st && st.uid && String(st.uid) === k ? String(st.id) : "" });
      console.warn("[ربط الطالب] الحساب users/" + k + " يشير إلى سجلّ طالبٍ غير موجود (" +
                   u.studentId + ") — لم يُنشأ سجلٌّ ولم يُنقل الربط. اطبع studentLinkIssues() لتفصيله.");
    }
    return st || null;
  }

  /* المطابقةُ بالاسم تُعرض ولا يُكتب بها: متشابها الاسمِ كانا يتبادلان
     المنشأةَ والحسابَ حين تُوجد الصلةُ بالاسم ثمّ تُكتب. */
  const byId = x =>
       (u.studentId && String(x.id) === String(u.studentId))
    || (u.uid && String(x.uid || "") === String(u.uid))
    || (u.email && String(x.email || "").toLowerCase() === String(u.email).toLowerCase());
  const matchedById = !!(st && byId(st));
  const byNameOnly  = !!st && !matchedById;
  const mq = dbArr("mosques");
  const fields = {
    name: u.name || "—",
    uid: u.uid || "",
    email: u.email || "",
    phone: u.phone || "—",
    photo: u.photo || "",
    gender: u.gender || "ذكر",
    nationality: u.nationality || "",
    /* لا STATE.complexId هنا: هو المجمّعُ المفتوحُ على الشاشة، وكتابتُه
       تُسكن الطالبَ مجمَّعَ مَن صادف أن حمّل الصفحة. الفارغُ يبقى فارغاً. */
    complexId: u.complexId || "",
    mosqueId: u.mosqueId || "",
    mosque: u.mosqueId ? ((mq.find(m => String(m.id) === String(u.mosqueId)) || {}).name || "—") : "—",
    status: u.active === false ? "متوقف" : "نشط"
  };

  if (st) {
    /* =====================================================================
       المزامنة تملأ ولا تدهس
       ---------------------------------------------------------------------
       كانت تنسخ حقولَ الحساب فوق ملفّ الطالب كلَّما اختلفا، وهي تجري بعد
       كلّ تحميلٍ للبيانات (syncAllTeachers). فمن عدّل اسم الطالب في بطاقته
       رآه محفوظاً، ثمّ أعاد التحميل فعاد الاسمُ القديم — لأن اسمَ الحساب
       لم يتغيّر، فدهس المُعدَّل وكُتب في قاعدة البيانات. وكذلك الجوّال
       والجنسية والحالة.

       الحسابُ يملك ما لا يُعدَّل في البطاقة: uid وحدَه. وما عداه يُملأ إن
       كان فارغاً في الملفّ — وهو مقصدُ المزامنة الأصليّ: ملفٌّ ناقصٌ
       يُكمَّل — ولا يُمَسّ إن كان مكتوباً.
       ===================================================================== */
    const BLANK = ["", "—", "-", "null", "undefined"];
    const empty = v => BLANK.indexOf(String(v == null ? "" : v).trim()) > -1;
    const OWNED = ["uid"];               /* للحساب وحدَه: ليس في أيّ نموذج */
    const patch = {};
    Object.keys(fields).forEach(k => {
      const nv = fields[k];
      if (OWNED.indexOf(k) > -1) { if (String(st[k] || "") !== String(nv || "")) patch[k] = nv; return; }
      if (empty(st[k]) && !empty(nv)) patch[k] = nv;
    });
    if (!matchedById) return st;          /* طوبق بالاسم وحدَه: لا يُكتب فيه */
    if (Object.keys(patch).length) { Object.assign(st, patch); persistSet("students", st); }
  } else {
    /* طالب جديد بلا حلقة — تُسنده الإدارة لاحقاً من صفحة الطلاب */
    st = Object.assign({
      id: freshNumId("students"), circle: "—", circleId: "", teacher: "—", teacherId: "",
      age: "—", parent: "—", attType: "دوام كامل", days: "يومياً",
      program: "—", level: "—", progress: 0, delays: 0, points: 0
    }, fields);
    DB.students.push(st);
    persistSet("students", st);
  }

  /* الربطُ بالمعرّف في حساب المستخدم — لِما طوبق بالمعرّف أو أُنشئ الآن،
     لا لِما وُجد بالاسم: ذاك ربطٌ بالظنّ يُسلّم حسابَ هذا لذاك. */
  if (matchedById || !byNameOnly) {
    if (String(u.studentId || "") !== String(st.id)) {
      u.studentId = String(st.id);
      persistSet("users", u);
    }
  }
  return st;
}

function syncTeacherRecord(u) {
  if (!u || u.role !== "teacher") return null;
  /* (D5) سجلُّه حُذف عمداً: لا يُعاد إنشاؤه تلقائياً (يُضاف من صفحة المعلّمين إن أُريد) */
  const _rm = !!u.teacherRemovedAt;
  if (!Array.isArray(DB.teachers)) DB.teachers = [];

  /* (٧٢٨) بالأولوية: سجلُّ معلّمٍ آخر بالاسم نفسه لا يسبق سجلَّ الحساب */
  let t = teacherRecOf(u, DB.teachers);
  const mq = dbArr("mosques");

  /* =======================================================================
     منشأةُ المعلّم: الفارغُ لا يمسح المملوء
     -----------------------------------------------------------------------
     كانت هذه الدالّةُ تنسخ mosqueId من مستند users إلى سجلّ المعلّم نسخاً
     أعمى. فإذا نُقل المعلّمُ إلى مسجدٍ آخرَ بتعديل سجلّه، أعادت المزامنةُ
     التاليةُ المسجدَ القديمَ من مستند users — أو كتبت فراغاً إن لم يكن فيه
     مسجدٌ أصلاً، فيُمحى مسجدُ المعلّم من سجلّه.

     ونتيجتُها ما رآه: userScopeIds لا تجد له منشأةً فيُحرَم، وتظهر «حسابك
     غير مرتبط بمنشأة» ولا يرى حلقةً ولا طالباً.

     القاعدةُ الآن: ما في مستند users يُقدَّم إن كان مملوءاً، وإلا بقي ما في
     سجلّ المعلّم كما هو. ولا يُمحى حقلٌ بفراغٍ أبداً.
     ======================================================================= */
  /* =======================================================================
     سجلُّ المعلّم هو مصدرُ الحقيقة في منشأته — لا مستندُ users
     -----------------------------------------------------------------------
     كان هنا ثلاثةُ أعطابٍ في سطرين، وهي سببُ «النظام نقل المعلّم بنفسه»:

     ١) cid0 كان ينتهي بـ || STATE.complexId — والمجمّعُ في STATE هو
        المفتوحُ على شاشة مَن يحمّل الصفحة. فمعلّمٌ بلا مجمّعٍ يُكتب له
        مجمَّعُ المدير الذي صادف أن فتح الموقع، ويختلف بين مديرٍ وآخر.
        نُزع نهائياً: الفارغُ يبقى فارغاً حتى تُسنده الإدارة قصداً.

     ٢) u.mosqueId كان يغلب دائماً، ثمّ Object.assign يدهس السجلَّ كلَّه.
        فمن نقل معلّماً من صفحة المعلّمين رآه ينتقل، ثمّ أعادت المزامنةُ
        التاليةُ مسجدَه القديم من مستند users. الآن: حقولُ الارتباط لا
        تُنسخ من users إلى سجلّ المعلّم البتّة — الاتجاهُ الوحيد هو
        سجلُّ المعلّم ← users، وتتولّاه syncMyScope.

     ٣) المطابقةُ بالاسم كانت تُنشئ الصلة ثمّ تكتب. الآن: ما طوبق بالاسم
        وحدَه يُعرض ولا يُكتب فيه شيء — فلا يأخذ متشابها الاسمِ منشأةَ
        بعضهما.
     ======================================================================= */
  const byId = x =>
       (u.uid && String(x.uid || "") === String(u.uid))
    || (u.username && String(x.username || "") === String(u.username))
    || (u.email && String(x.username || "").toLowerCase() === String(u.email).toLowerCase());
  const matchedById = !!(t && byId(t));

  const mid0 = String((t && t.mosqueId) || u.mosqueId || "");
  const cid0 = String((t && t.complexId) || u.complexId || "");

  const fields = {
    name: u.name || "—",
    uid: u.uid || "",
    username: u.username || u.email || u.loginEmail || "—",
    phone: u.phone || "—",
    complexId: cid0,
    mosqueId: mid0,
    mosque: mid0 ? ((mq.find(m => String(m.id) === String(mid0)) || {}).name
                    || (t && t.mosque) || "—") : ((t && t.mosque) || "—"),
    status: u.active === false ? "متوقف" : "نشط"
  };

  if (t) {
    /* ما طوبق بالاسم وحدَه: يُعاد كما هو بلا كتابة */
    if (!matchedById) return t;

    /* المزامنةُ تملأ ولا تدهس — كما في سجلّ الطالب سواءً بسواء */
    const BLANK = ["", "—", "-", "null", "undefined"];
    const empty = v => BLANK.indexOf(String(v == null ? "" : v).trim()) > -1;
    const OWNED = ["uid"];               /* للحساب وحدَه */
    const patch = {};
    Object.keys(fields).forEach(k => {
      const nv = fields[k];
      if (OWNED.indexOf(k) > -1) { if (String(t[k] || "") !== String(nv || "")) patch[k] = nv; return; }
      if (empty(t[k]) && !empty(nv)) patch[k] = nv;
    });
    if (!Object.keys(patch).length) return t;
    Object.assign(t, patch);
  } else {
    if (_rm) return null;
    t = Object.assign({ id: freshNumId("teachers"), circle: "—", circleId: "", students: 0,
                        session: "لم تعتمد", attDone: false, recite: 0, late: 0 }, fields);
    DB.teachers.push(t);
  }
  persistSet("teachers", t);
  return t;
}

/* مزامنة كل حسابات المعلمين دفعة واحدة — تُستدعى بعد تحميل البيانات،
   فتُنشئ سجلات المعلمين للحسابات التي أُضيفت قبل وجود هذه المزامنة. */
function syncAllTeachers() {
  const users = dbArr("users");
  let n = 0;
  users.filter(u => u && u.role === "teacher").forEach(u => {
    const before = dbArr("teachers").length;
    const t = syncTeacherRecord(u);
    if (t && (dbArr("teachers").length > before)) n++;
  });
  /* والطلاب كذلك — حسابات فُعّلت قبل وجود هذه المزامنة */
  users.filter(u => u && u.role === "student" && u.active !== false).forEach(u => {
    const before = dbArr("students").length;
    syncStudentRecord(u);
    if (dbArr("students").length > before) n++;
  });
  return n;
}

/* =========================================================================
   (٧٥٣) أُلغيت خزنةُ كلمات المرور (pwVault · ٦٩٦): كانت تحفظ كلمةَ مرور كلِّ مستخدمٍ نصّاً
   مكشوفاً، فمن أخذ حسابَ مديرٍ واحدٍ أخذ كلماتِ الجميع. سبيلُ الإدارة إلى حسابٍ ضاعت كلمتُه
   «تعيين كلمة مرور» جديدة (updateUserLogin) لا عرضُ القديمة. وما حُفظ فيها قبلُ يُمحى عند
   أوّل دخولٍ لمدير النظام (القاعدةُ تُجيز له السردَ والحذفَ وحدَهما، ولا كتابةَ لأحد).
   ========================================================================= */
(function pwVaultPurge() {
  let tries = 0;
  const t = setInterval(function () {
    if (++tries > 40) { clearInterval(t); return; }
    const u = (typeof STATE !== "undefined" && STATE && STATE.user) || null;
    if (!u || !window.__db || typeof isTopAdmin !== "function") return;
    clearInterval(t);
    if (!isTopAdmin()) return;
    window.__db.collection("pwVault").limit(400).get().then(function (snap) {
      if (snap.empty) return;
      const b = window.__db.batch();
      snap.forEach(function (d) { b.delete(d.ref); });
      return b.commit().then(function () { console.info("pwVault: مُحيت " + snap.size + " كلمة مرور محفوظة"); });
    }).catch(function (e) { console.warn("pwVault purge:", e && (e.code || e.message)); });
  }, 3000);
})();

/* (٧٠١) خروجٌ تلقائيٌّ لجلسات الإدارة الخاملة: الجلسةُ الإداريّةُ
   المتروكةُ مفتوحةً على جهازٍ مشترك أخطرُ ثغرة. بعد ثلاثين دقيقةً بلا حركةٍ ولا نقرٍ ولا
   كتابة يُنبَّه، وبعد دقيقةٍ يخرج. للأدوار الإدارية وحدها؛ المعلّمُ والطالبُ كما هما. */
(function () {
  const IDLE = 30 * 60 * 1000, WARN = 60 * 1000;
  let last = Date.now(), warned = false;
  const mark = () => { last = Date.now(); warned = false; };
  ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "wheel"].forEach(ev =>
    window.addEventListener(ev, mark, { passive: true, capture: true }));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) idleTick(); });
  function adminRole() {
    const r = String((((typeof STATE !== "undefined" && STATE) || {}).user || {}).role || "");
    return ["admin", "owner", "complexManager", "mosqueManager", "supervisor", "manager"].indexOf(r) > -1;
  }
  function idleTick() {
    if (!adminRole() || !window.__auth || !window.__auth.currentUser) return;
    const gone = Date.now() - last;
    if (gone >= IDLE + WARN) {
      try { sessionStorage.setItem("zat_idle_out", "1"); } catch (e) { softFail("idleTick", e); }
      window.__auth.signOut().finally(() => { location.href = "/login.html"; });
    } else if (gone >= IDLE && !warned) {
      warned = true;
      try { showToast("خروجٌ تلقائيٌّ بعد دقيقة لعدم النشاط — حرّك الفأرة أو اضغط أيَّ زرّ للبقاء", "warn"); } catch (e) { softFail("idleTick", e); }
    }
  }
  setInterval(idleTick, 15000);
  window.__zatIdle = { tick: idleTick, set: ms => { last = Date.now() - ms; } };
})();
/* (٧٢٢) «كلمةُ المرور لأيّ حسابٍ جديد من ١ إلى ٨»: المبدئيةُ ثابتةٌ 12345678 لكلّ حسابٍ تُنشئه
   الإدارة (معلّماً أو طالباً أو غيرَهما) — تُعرض في شاشة بيانات الدخول، ويغيّرها صاحبُها بعد دخوله.
   وما كُتب صراحةً (opts.password) يغلب. والتسجيلُ الذاتيّ يختار كلمتَه بنفسه كما كان. */
const DEFAULT_NEW_PASSWORD = "12345678";
async function createAuthUser(opts) {
  opts = opts || {};
  if (typeof firebase === "undefined" || !firebase.initializeApp)
    throw new Error("Firebase SDK غير محمّل");

  const username   = String(opts.username || "").replace(/[^0-9]/g, "");
  const realEmail  = String(opts.email || "").trim();
  /* (٧٢١) «رقمُ الهوية اسمُ المستخدم الأساسيّ وليس البريد — للكلّ»: حسابُ الدخول برقم
     الهوية متى وُجد ({رقم}@mirath.id)، والبريدُ الحقيقيّ يبقى في الملفّ بياناتِ تواصل.
     والبريدُ وحدَه حين لا رقمَ هويةٍ أصلاً. وقاعدةُ الملفّ الذاتيّ تعرف هذا الشكل (firestore.rules) */
  const loginEmail = username ? username + "@mirath.id" : realEmail;
  if (!loginEmail) throw new Error("يلزم بريد إلكتروني أو رقم هوية");

  const password = opts.password || DEFAULT_NEW_PASSWORD;
  const cfg = firebase.app().options;

  let secondary = firebase.apps.find(a => a.name === AUTH_HELPER_APP);
  if (!secondary) secondary = firebase.initializeApp(cfg, AUTH_HELPER_APP);

  try {
    try {
      await secondary.auth().setPersistence(firebase.auth.Auth.Persistence.NONE);
    } catch (e) { console.warn("setPersistence:", e); }

    const cred = await secondary.auth().createUserWithEmailAndPassword(loginEmail, password);
    const uid = cred.user.uid;

    let resetSent = false;
    /* رابطُ تعيين كلمة المرور يُرسل إلى بريد حساب الدخول — فلا يُرسل إلا إن كان هو البريدَ الحقيقيّ */
    if (realEmail && loginEmail === realEmail) {
      /* الإرسال من التطبيق الأساسي — عملية على مستوى المشروع لا الجلسة */
      try { await firebase.auth().sendPasswordResetEmail(realEmail); resetSent = true; }
      catch (e) { console.warn("sendPasswordResetEmail:", e); }
    }
    /* كانت تُطرح كلمة المرور متى أُرسل رابط التعيين، فإن لم تصل الرسالة
       (تأخير · مجلد مهملات · بريد خاطئ) بقي الحساب بلا أي طريقة دخول.
       تُعاد الآن دائماً كخطة بديلة تُعرض للمدير مرة واحدة. */
    return { uid, loginEmail, username, resetSent, tempPassword: password };
  } finally {
    try { await secondary.auth().signOut(); } catch (e) { softFail("createAuthUser", e); }
    try { await secondary.delete(); } catch (e) { softFail("createAuthUser", e); }
  }
}

/* تُعرض كلمة المرور المبدئية مرة واحدة فقط — لا تُخزَّن ولا تُسجَّل */
function showCredentials(res, name) {
  const creds = `<div class="form-grid" style="margin-top:12px">
        <div class="field"><label>${res.username && /@mirath\.id$/i.test(String(res.loginEmail || "")) ? "اسم المستخدم (رقم الهوية)" : "بريد الدخول"}</label>
          <input dir="ltr" readonly value="${esc(res.username && /@mirath\.id$/i.test(String(res.loginEmail || "")) ? res.username : res.loginEmail)}" onclick="this.select()"></div>
        <div class="field"><label>كلمة المرور المبدئية</label>
          <input dir="ltr" readonly value="${esc(res.tempPassword || "—")}" onclick="this.select()"></div>
      </div>`;
  const body = res.resetSent
    ? noteCard("أُنشئ حساب الدخول، وأُرسل <strong>رابط تعيين كلمة المرور</strong> إلى " +
               esc(res.loginEmail) + ". والأفضل أن يضبطها المستخدم بنفسه من الرابط.<br>" +
               "وإن لم تصل الرسالة، سلّمه البيانات التالية — <strong>لن تظهر مرة أخرى</strong>.") + creds
    : noteCard("أُنشئ حساب الدخول. بريد الهوية الاصطناعي <strong>لا تصله رسائل</strong>، " +
               "فسلّم هذه البيانات للمستخدم الآن — لن تظهر مرة أخرى.") + creds;
  openModal("حساب " + esc(name || "") + " جاهز", "", body,
    `<button class="btn btn-primary" data-action="close-modal">تم</button>`);
}

/* =========================================================================
   (٦٦٦) حسابُ دخول الطالب من صفحته — «إذا أضفتُ طالباً كيف يدخل ولا كلمة مرور؟»
   -------------------------------------------------------------------------
   إضافةُ الطالب تكتب سجلَّه وحده، ولا حسابَ دخولٍ له؛ وصفحةُ المستخدمين لا
   تربط حسابَ الطالب بسجلّه (studentId). فيُنشأ الحسابُ هنا برقم هويته:
   الدخولُ برقم الهوية، وكلمةُ مرورٍ مبدئيةٌ تُولَّد وتُعرض مرّةً واحدة
   (showCredentials) ليسلّمها المشرف — ولا تُخزَّن. والحسابُ مربوطٌ بسجلّه
   (studentId) وبمنشأته. لمن يملك منحَ دور الطالب (canGrantRole) وحده.
   ========================================================================= */
function stuLoginOf(st) {
  if (!st) return null;
  const us = dbArr("users");
  return us.find(u => u && u.role === "student" && String(u.studentId || "") === String(st.id)) ||
         us.find(u => u && st.uid && String(u.uid || u.id) === String(st.uid)) || null;
}
window.stuCreateLogin = async function (sid, quiet) {
  const st = (DB.students || []).find(x => String(x.id) === String(sid));
  if (!st) { showToast("الطالب غير موجود", "warn"); return false; }
  if (!canGrantRole("student")) {
    showToast("إنشاءُ حساب دخول الطالب للمشرف والإدارة", "warn"); return false;
  }
  if (stuLoginOf(st)) { if (!quiet) showToast("لهذا الطالب حسابُ دخولٍ بالفعل", "info"); return false; }
  const idNo = toLatinDigitsSafe(String(st.idNo || "")).replace(/[^0-9]/g, "");
  if (!idNo) { showToast("أدخل رقم هوية الطالب في بياناته أوّلاً — به يدخل", "warn"); return false; }
  if ((DB.users || []).some(x => String(x.username || "") === idNo)) {
    showToast("رقم الهوية " + idNo + " مسجَّلٌ لحسابٍ آخر — راجع «المستخدمون والحسابات»", "warn"); return false;
  }
  let res;
  try { res = await createAuthUser({ username: idNo }); }
  catch (err) { console.warn("stuCreateLogin:", err); showToast(authErrMsg(err), "warn"); return false; }
  const mq = st.mosqueId ? String(st.mosqueId) : "", cx = st.complexId ? String(st.complexId) : "";
  const u = { id: res.uid, uid: res.uid, loginEmail: res.loginEmail, username: idNo, email: "",
    name: st.name || "", role: "student", studentId: String(st.id), active: true,
    phone: String(st.phone || "").replace(/[^0-9]/g, ""), gender: st.gender || "ذكر",
    mosqueId: mq, complexId: cx, mosqueIds: mq ? [mq] : [], complexIds: cx ? [cx] : [],
    scopeIds: [].concat(mq ? ["mosque:" + mq] : [], cx ? ["complex:" + cx] : []),
    createdAt: Date.now() };
  if (!Array.isArray(DB.users)) DB.users = [];
  DB.users.push(u);
  const ok = await Promise.resolve(persistSet("users", u));
  if (ok === false) {
    const i = DB.users.indexOf(u); if (i > -1) DB.users.splice(i, 1);
    showToast("أُنشئ حساب الدخول ورفض الخادمُ حفظَ ملفّه — يحذفه مديرُ النظام من Firebase Console ← Authentication (" + (res.loginEmail || "") + ")", "warn");
    return false;
  }
  st.uid = res.uid;
  /* (٧٣٢) ربطُ السجلّ بالحساب يُنتظر: إن رُفض بقي الحسابُ عاملاً بملفّه، ويُنبَّه أنّ السجلّ لم يُربط */
  const _linked = await Promise.resolve(persistSet("students", st));
  if (_linked === false) showToast("أُنشئ الحساب، ولم يُحفظ ربطُه بسجلّ الطالب — أعد المحاولة من بطاقته", "warn");
  mount();
  showCredentials(res, st.name);
  return true;
};

/* =========================================================================
   (٧٢٢) حسابُ دخول المعلّم مع إضافته — «يُفعَّل مباشرةً»
   -------------------------------------------------------------------------
   إضافةُ المعلّم من صفحة المعلّمين كانت تكتب سجلَّه وحده بلا حساب دخول، فلا يدخل
   حتى يُنشأ له حسابٌ من «المستخدمون والحسابات». صار الحسابُ يُنشأ معه كالطالب
   (stuCreateLogin): برقم هويته، مفعَّلاً، مربوطاً بسجلّه (uid) وبمسجده — ولمن
   يملك منحَ دور المعلّم (canGrantRole) وحده، وقاعدةُ الخادم تحرسه كذلك.
   ========================================================================= */
window.tchCreateLogin = async function (tid, quiet) {
  const t = (DB.teachers || []).find(x => String(x.id) === String(tid));
  if (!t) { showToast("المعلّم غير موجود", "warn"); return false; }
  if (!canGrantRole("teacher")) { if (!quiet) showToast("إنشاءُ حساب دخول المعلّم للإدارة", "warn"); return false; }
  if (t.uid && (DB.users || []).some(u => String(u.uid || u.id) === String(t.uid))) {
    if (!quiet) showToast("لهذا المعلّم حسابُ دخولٍ بالفعل", "info"); return false;
  }
  const idNo = toLatinDigitsSafe(String(t.idNo || "")).replace(/[^0-9]/g, "");
  if (!idNo) { showToast("أدخل رقم هوية المعلّم — به يدخل", "warn"); return false; }
  if ((DB.users || []).some(x => String(x.username || "") === idNo)) {
    showToast("رقم الهوية " + idNo + " مسجَّلٌ لحسابٍ آخر — راجع «المستخدمون والحسابات»", "warn"); return false;
  }
  let res;
  try { res = await createAuthUser({ username: idNo }); }
  catch (err) { console.warn("tchCreateLogin:", err); showToast(authErrMsg(err), "warn"); return false; }
  const mq = t.mosqueId ? String(t.mosqueId) : "", cx = t.complexId ? String(t.complexId) : "";
  const mail = String(t.username || "").indexOf("@") > 0 ? String(t.username) : "";
  const u = { id: res.uid, uid: res.uid, loginEmail: res.loginEmail, username: idNo, email: mail,
    name: t.name || "", role: "teacher", active: true, pending: false,
    phone: String(t.phone || "").replace(/[^0-9]/g, ""), gender: t.gender || "ذكر",
    mosqueId: mq, complexId: cx, mosqueIds: mq ? [mq] : [], complexIds: cx ? [cx] : [],
    scopeIds: [].concat(mq ? ["mosque:" + mq] : [], cx ? ["complex:" + cx] : []),
    createdByName: meUser().name || "الإدارة", createdAt: Date.now() };
  if (!Array.isArray(DB.users)) DB.users = [];
  DB.users.push(u);
  const ok = await Promise.resolve(persistSet("users", u));
  if (ok === false) {
    const i = DB.users.indexOf(u); if (i > -1) DB.users.splice(i, 1);
    showToast("أُنشئ حساب الدخول ورفض الخادمُ حفظَ ملفّه — يحذفه مديرُ النظام من Firebase Console ← Authentication (" + (res.loginEmail || "") + ")", "warn");
    return false;
  }
  t.uid = res.uid;
  /* (٧٣٢) ربطُ السجلّ بالحساب يُنتظر: إن رُفض بقي الحسابُ عاملاً بملفّه، ويُنبَّه أنّ السجلّ لم يُربط */
  const _linked = await Promise.resolve(persistSet("teachers", t));
  if (_linked === false) showToast("أُنشئ الحساب، ولم يُحفظ ربطُه بسجلّ المعلّم — أعد المحاولة من بطاقته", "warn");
  mount();
  showCredentials(res, t.name);
  return true;
};

/* =========================================================================
   أماكن الإشراف — منشأة واحدة لم تعد تكفي
   -------------------------------------------------------------------------
   كان الحقل قائمة مفردة تكتب complexId أو mosqueId، فالمشرف على مسجدين
   يُسجَّل على أحدهما ولا يرى الآخر. صار الحقل متعدّد الاختيار يكتب
   scopeIds[]، مع إبقاء complexId/mosqueId للتوافق مع السجلات القديمة
   وللمرشد البصري في بقية الشاشات.

   scopeIds عناصرها بصيغة "نوع:معرّف" — مثل "mosque:17" و"complex:3" —
   لأن المعرّفات قد تتكرر بين المجموعتين ولا يصح الاعتماد على الرقم وحده.
   ========================================================================= */

function facKey(kind, id) { return kind + ":" + String(id); }

function userScopeIds(u) {
  if (!u) return [];
  if (Array.isArray(u.scopeIds) && u.scopeIds.length) return u.scopeIds.map(String);

  /* نطاقُ المعلّم يتبع سجلَّه في teachers، لا الحقلَ المفردَ في حسابه:
     ذاك أثرُ مزامنةٍ قديمةٍ يركد على المسجد الأوّل، فإذا نُقل المعلّمُ بقي
     محصوراً في مسجدٍ لا يعمل فيه فلا يرى حلقاته. والمملوءُ من سجلّه يسبق،
     وإن خلا سجلُّه عاد إلى الحقل المفرد كما كان. */
  if ((u.role || "") === "teacher") {
    const mine = teacherRecOf(u);   /* (٧٢٨) بالأولوية */
    if (mine && (mine.mosqueId || mine.complexId)) {
      const o = [];
      if (mine.mosqueId)  o.push(facKey("mosque",  mine.mosqueId));
      if (mine.complexId) o.push(facKey("complex", mine.complexId));
      return o;
    }
  }

  /* السجلات القديمة: حقل مفرد */
  if (u.mosqueId)  return [facKey("mosque", u.mosqueId)];
  if (u.complexId) return [facKey("complex", u.complexId)];

  /* =======================================================================
     الاشتقاق من السجل المرتبط
     -----------------------------------------------------------------------
     كان النظام يفرض إدخال المنشأة مرتين: في ملف الطالب/المعلم، وفي حساب
     المستخدم. ونسيان الثانية يترك الحساب بلا نطاق فيظهر «—» ولا يرى شيئاً
     رغم أن ملفه مسنَد لمسجد. تُشتقّ المنشأة الآن من السجل نفسه.
     ======================================================================= */
  const out = [];
  const push = r => {
    if (!r) return;
    if (r.mosqueId  && out.indexOf(facKey("mosque",  r.mosqueId))  < 0) out.push(facKey("mosque",  r.mosqueId));
    if (r.complexId && out.indexOf(facKey("complex", r.complexId)) < 0) out.push(facKey("complex", r.complexId));
  };

  const role = u.role || "";
  const students = dbArr("students");
  const teachers = dbArr("teachers");
  const mail = String(u.email || "").toLowerCase();

  if (role === "student" || role === "parent") {
    /* (٧٢٨) المطابقةُ بالاسم احتياطٌ لمن لا رابطَ له: لا تُضاف إلى روابطه فتمنحه
       منشأةَ طالبٍ آخر يحمل الاسمَ نفسه، ولا تأخذ سجلَّ طالبٍ يملكه حسابٌ آخر */
    const byId = st =>
         (u.studentId && String(st.id) === String(u.studentId))
      || (Array.isArray(u.studentIds) && u.studentIds.map(String).indexOf(String(st.id)) > -1)
      || (u.uid && String(st.uid || "") === String(u.uid))
      || (mail && String(st.email || "").toLowerCase() === mail)
      || (mail && String(st.guardianEmail || "").toLowerCase() === mail);
    const byName = st =>
         (role === "parent"  && u.name && String(st.parent || "") === String(u.name))
      || (role === "student" && u.name && String(st.name   || "") === String(u.name) &&
          (!st.uid || String(st.uid) === String(u.uid || "")));
    const ids = students.filter(st => st && byId(st));
    (ids.length ? ids : students.filter(st => st && byName(st))).forEach(push);
  } else if (role === "teacher") {
    teacherRecsOf(u, teachers).forEach(push);   /* (٧٢٨) بالأولوية */
  }

  return out;
}

function facPickField(id, u) {
  const sel = userScopeIds(u);
  const cx = cur("complexes"), mq = cur("mosques");
  const row = (kind, f) => {
    const k = facKey(kind, f.id);
    const on = sel.indexOf(k) > -1;
    return `<label class="fp-item ${on ? "on" : ""}${kind === "complex" ? " fp-cx" : ""}">
      <input type="checkbox" value="${esc(k)}" ${on ? "checked" : ""}
        onchange="window.facPickToggle(this)">
      <span class="fp-ico">${ic(kind === "mosque" ? "mosque" : "building", 15)}</span>
      <span class="fp-name">${esc(f.name || "—")}</span>
      <span class="fp-kind">${kind === "mosque" ? "مسجد" : "مجمع"}</span>
    </label>`;
  };

  if (!cx.length && !mq.length) {
    return `<div class="muted" style="padding:10px">لا توجد منشآت بعد — أضف مجمعاً أو مسجداً أولاً.</div>`;
  }

  return `<div class="fp-box" id="${id}">
    ${cx.length ? `<div class="fp-group fp-cx">المجمعات</div>${cx.map(f => row("complex", f)).join("")}` : ""}
    ${mq.length ? `<div class="fp-group">المساجد</div>${mq.map(f => row("mosque", f)).join("")}` : ""}
  </div>`;
}

window.facPickToggle = function (cb) {
  const lb = cb.closest(".fp-item");
  if (lb) lb.classList.toggle("on", cb.checked);
};

function facPickValue(id) {
  const box = document.getElementById(id);
  if (!box) return [];
  return Array.prototype.slice.call(box.querySelectorAll("input:checked")).map(x => x.value);
}

/* =========================================================================
   مصفوفة صلاحيات المعلم
   -------------------------------------------------------------------------
   تُضبط لكل معلّم على حدة كما تنص الوثيقة. تُخزَّن في users/{uid}.perms
   على هيئة { المفتاح: true/false }، ويقرأها teacherCan.

   الغياب يعني السماح: الحسابات القائمة قبل هذه الشاشة تبقى عاملة كما هي،
   ولا يُفاجأ معلّم بقفل صلاحية لم تُعطَّل صراحةً.
   ========================================================================= */

const TEACHER_PERMS = [
  /* الطلاب — مجموعةٌ أُضيفت بطلب الإدارة. و«إضافة طالب» نُقلت إليها من
     «إدارة الحلقة» ليجتمع ما يخصُّ الطالب في موضعٍ واحد، ومفتاحُها
     addStudent كما هو فلا ينكسر ما حُفظ في الحسابات. */
  { g: "الطلاب" },
  { k: "addStudent",  h: "إضافة طالب",
    d: "ضمُّ طالبٍ جديد للحلقة دون الرجوع لقسم القبول والتسجيل" },
  { k: "editStudent", h: "تعديل بيانات الطالب",
    d: "الاسم وبيانات التواصل وما يتبعها" },
  { k: "moveStudent", h: "حذف الطالب أو نقله",
    d: "إذا اعتمدت الإدارة ذلك" },
  { k: "viewStudent", h: "الاطلاع على بيانات الطالب",
    d: "تعطيلُها يحجب بطاقةَ الطالب عن المعلّم" },

  { g: "التحضير والتعديل" },
  { k: "attLate",     h: "التحضير بعد انتهاء وقت الحلقة",
    d: "تعطيلها يمنع فتح شاشة التحضير بعد وقت الحلقة الرسمي" },
  { k: "attEdit",     h: "تعديل التحضير بعد اعتماد الحلقة",
    d: "تعطيلها يقفل حالة الحضور نهائياً بعد الاعتماد" },

  { g: "الخطة والواجبات" },
  { k: "editPlan",    h: "وضع الواجبات وتعديل مسار الخطة",
    d: "تحديد موضع الحفظ والمراجعة والمقدار لكل طالب" },
  /* المواصفات: «تغيير مسار خطة الطالب — وتشمل ثلاث صلاحيات فرعية» */
  { k: "planStart",   h: "تعديل «آية من»", d: "موضعُ بداية الواجب — فرعيّةٌ من تعديل المسار" },
  { k: "planQty",     h: "تغيير عدد الأوجه أو الأسطر المحددة", d: "فرعيّةٌ من تعديل المسار" },
  { k: "planEnd",     h: "تعديل «آية إلى»", d: "موضعُ نهاية الواجب — تعطيلُ الثلاث: المعلّم ملتزمٌ حرفياً بالخطة المبرمجة" },
  /* (٤٧٦) «زرٌّ يحدّد انتسابَ الطالب لخطةٍ يحدّدها المعلّمُ أو الإدارة» */
  { k: "planProgram", h: "نسب الطالب إلى برنامج أو خطة",
    d: "إلحاقُ طالب حلقته ببرنامجٍ ومستوى — كسرد المحفوظ بدل المقدار اليدويّ" },
  { k: "viewPlan",    h: "الاطلاع على الخطة",
    d: "تعطيلُها يحجب مسارَ الخطة عن المعلّم ويُبقي التحضير" },
  { k: "recite",      h: "تسجيل التسميع", d: "رصدُ ما سمّعه الطالب وأخطائه" },
  { k: "splitDuty",   h: "تقسيم واجب لأكثر من جلسة",
    d: "توزيعُ الواجب الواحد على جلستين أو أكثر" },
  { k: "extraDuty",   h: "إضافة واجبات وتسميعات طارئة",
    d: "خارج نطاق الخطة الأساسية للطالب" },

  { g: "المصحف والتقييم" },
  { k: "editMarks",   h: "تعديل أخطاء المصحف السابقة",
    d: "تعطيلها يجعل تأشير الأيام الماضية غير قابل للتغيير" },

  { g: "إدارة الحلقة" },
  /* «ضمّ طالب جديد» نُقل إلى مجموعة «الطلاب» في صدر القائمة بالمفتاح نفسِه */
  { k: "freezeStudent", h: "إيقاف أو تجميد طالب",
    d: "لأسباب تأديبية أو انقطاع" },
  { k: "circleSettings", h: "تعديل إعدادات الحلقة",
    d: "الاسم ووقت البداية والنهاية" },

  { g: "التواصل" },
  { k: "room",        h: "إنشاء غرفة تسميع عن بُعد", d: "" },
  { k: "chat",        h: "إرسال إشعارات ومحادثات", d: "" },
  { k: "msgStudents", h: "مراسلة الطلاب", d: "رسالةٌ خاصّةٌ لطالبٍ أو لوليّ أمره" },
  { k: "msgAdmin",    h: "مراسلة الإدارة", d: "مخاطبةُ المشرف أو مدير المسجد" },
  { k: "msgCircle",   h: "إرسال رسالة عامة للحلقة", d: "تصل طلابَ الحلقة جميعاً" },

  { g: "التحفيز" },
  { k: "points",      h: "إضافة نقاط للطلاب", d: "منحُ نقاط التحفيز والمكافآت" },
  { k: "badgeRules",  h: "وضع شروط الشارات",
    d: "يضع المعلّمُ شرطَ شارات حلقته — وإلّا سرت شروطُ الإدارة" },

  { g: "الاختبارات" },
  { k: "examRequest", h: "طلب اختبار", d: "رفعُ طلب اختبارٍ لطالبٍ أنهى مقرَّره" },

  { g: "التقارير" },
  { k: "viewReports", h: "الاطلاع على تقارير معينة", d: "تقاريرُ حلقته وطلابه" },
  { k: "viewRating",  h: "الاطلاع على تقييم الإدارة", d: "ما رصدته الإدارةُ من تقييمٍ لأدائه" },

  { g: "الحساب" },
  { k: "editPhoto",   h: "تغيير الصورة الشخصية", d: "رفعُ صورته أو إزالتها من إعداداته" },
  { k: "changePass",  h: "تغيير كلمة المرور", d: "طلبُ رابط تعيينٍ جديدٍ إلى بريده" }
];

/* =========================================================================
   الافتراضيُّ العامُّ للصلاحيات — شاشة «إدارة الصلاحيات» في الإعدادات
   -------------------------------------------------------------------------
   كانت الصلاحياتُ تُضبط في بطاقة كلّ معلّمٍ وحدَها، فمن أراد قاعدةً تسري
   على الجميع فتحها واحداً واحداً.

   تُحفظ هنا في settings.teacherPerms، ويقرأها teacherCan بعد صلاحية
   الحساب نفسِه: ما ضُبط في بطاقة المعلّم صراحةً يغلب، وما لم يُضبط يرث
   هذا الافتراضيَّ، وما لم يُذكر في الاثنين فمسموح — فلا يُفاجأ معلّمٌ قائم
   بقفل صلاحيةٍ لم تُعطَّل.
   ========================================================================= */
function permsDefaults() {
  return ((DB.settings || {}).teacherPerms) || {};
}

/* صلاحيةُ الضبط: مديرُ النظام، والمعلّمُ بطلبٍ صريح من الإدارة.
   -------------------------------------------------------------------------
   وهي مطابقةٌ لقاعدة الخادم حرفاً بحرف (firestore.rules ← match /settings):
     allow write: if isAdmin();
     allow write: if docId == "teacherPerms" && isTeacher() && …
   ومديرُ المسجد والمشرف خارجَهما عمداً: لو فُتحت لهما هنا وحدَهما لرأيا
   رسالةَ نجاحٍ ثمّ يردّ الخادمُ الكتابةَ فتعود القيمةُ كما كانت — وشاشةٌ
   تكذب أسوأُ من شاشةٍ تمنع. توسيعُها إليهما يبدأ من القاعدة لا من هنا. */
function canPermsSetup() {
  if (isTopAdmin()) return true;
  /* «مديرُ المسجد له صلاحياتُ مسجده فقط، ومديرُ المجمّع مساجدُ مجمّعه فقط»: الافتراضيُّ العامّ
     لصلاحيات المعلّمين يضبطه مديرُ النظام للنظام، ومديرُ المسجد لمسجده (طبقةُ المسجد · ٦٢٩).
     وكان مديرُ المجمّع يكتب الافتراضيَّ العامّ فيسري على معلّمي المجمّعات كلِّها — فلا يضبطه،
     ويبقى له ضبطُ صلاحيات كلِّ معلّمٍ من معلّمي مجمّعه في بطاقته */
  return cfgCanEdit();
  const r = myRoleNow();
  if (isMgrRole(r)) return true;
  /* (S3) المعلّمُ لا يضبط الافتراضيَّ العامّ لصلاحيات المعلّمين — قاعدةُ الخادم صارت
     لمدير المنشأة وحده، فكان سيرى الشاشةَ ثمّ يُردّ حفظُه */
  return false;
}

function permsField(u, hidden) {
  const p = (u && u.perms) || {};
  /* (٦٧٩) غيرُ المضبوط في البطاقة يُعرض بما يسري فعلاً: الافتراضيُّ العامّ ثمّ افتراضُ الصلاحية */
  const _g = permsDefaults();
  const on = k => p[k] !== undefined ? p[k] !== false : (_g[k] !== undefined ? _g[k] !== false : permDefOn(k));

  return `<div class="field full perm-wrap"${hidden ? ' style="display:none"' : ""}>
    <label>صلاحيات المعلم</label>
    <div class="perm-box">
      ${TEACHER_PERMS.map(item => {
        if (item.g) return `<div class="perm-group">${esc(item.g)}</div>`;
        return `<label class="perm-row ${on(item.k) ? "on" : ""}">
          <input type="checkbox" data-perm="${esc(item.k)}" ${on(item.k) ? "checked" : ""}
            onchange="window.permToggle(this)">
          <span class="perm-txt">
            <strong>${esc(item.h)}</strong>
            ${item.d ? `<span class="perm-d">${esc(item.d)}</span>` : ""}
          </span>
          <span class="perm-state">${on(item.k) ? "مفعّلة" : "معطّلة"}</span>
        </label>`;
      }).join("")}
    </div>
    <div class="hint">الصلاحيات المفعّلة افتراضياً — عطّل ما لا تريد إتاحته لهذا المعلم.</div>
  </div>`;
}

window.permToggle = function (cb) {
  const row = cb.closest(".perm-row");
  if (!row) return;
  row.classList.toggle("on", cb.checked);
  const st = row.querySelector(".perm-state");
  if (st) st.textContent = cb.checked ? "مفعّلة" : "معطّلة";
};

function permsValue() {
  const out = {};
  const box = document.querySelector(".perm-box");
  if (!box) return null;                 /* الحقل غير معروض: لا تُمسّ القيم */
  Array.prototype.forEach.call(box.querySelectorAll("input[data-perm]"), function (cb) {
    out[cb.dataset.perm] = !!cb.checked;
  });
  return out;
};

/* إظهار الحقل عند اختيار دور «معلم» وإخفاؤه لغيره */
window.roleChanged = function (selEl) {
  const wrap = document.querySelector(".perm-wrap");
  if (wrap) wrap.style.display = selEl.value === "teacher" ? "" : "none";
  /* (٧٣٥) عنوانُ حقل المنشآت يتبع الدور: «مسجد المعلّم» للمعلّم، و«أماكن الإشراف» لغيره */
  try {
    const t = selEl.value === "teacher";
    const fw = document.getElementById("usFacWrap");
    if (fw) fw.classList.toggle("us-fac-tch", t);
    const fl = document.getElementById("usFacLbl");
    if (fl) fl.textContent = t ? "مسجد المعلّم" : "أماكن الإشراف";
    const fh = document.getElementById("usFacHint");
    if (fh) fh.innerHTML = t ? "المسجد الذي يعمل فيه المعلّم — ومنه يرى حلقاته وطلابه."
                             : "اختر منشأة أو أكثر. ترك الاختيار فارغاً يعني <strong>كل المنشآت</strong>.";
  } catch (e) { console.warn("roleChanged/fac:", e); }

  /* حقلُ «الأبناء» يحلّ محلّ «أماكن الإشراف» لوليّ الأمر، وهما يُبنيان
     مع النموذج. فتبديلُ الدور يستلزم إعادةَ بنائه — وإلا بقي الحقلُ
     الأوّل ظاهراً ولم يجد المستخدمُ موضعاً يربط به الأبناء. */
  const wasParent = !!document.getElementById("usKidBox");
  /* (٦٩٥) والطالبُ كوليّ الأمر: حقلُ ملفّه يحلّ محلّ أماكن الإشراف — ويُعاد البناء إن تبدّل نوعُ الحقل */
  const nowParent = selEl.value === "parent" || selEl.value === "student";
  const kindSame = (selEl.value === "student") === !!document.getElementById("usKidOne");
  if (wasParent === nowParent && (!nowParent || kindSame)) return;

  const id = val("#usId");
  const keep = {
    name: val("#usName"), phone: val("#usPhone"),
    email: val("#usEmail"), nat: val("#usNat"), gender: val("#usGender")
  };

  window.userForm(id, selEl.value);

  /* ما كُتب لا يضيع بتبديل الدور */
  setTimeout(function () {
    const set = (k, v) => { const e = document.getElementById(k); if (e && v) e.value = v; };
    set("usName", keep.name); set("usPhone", keep.phone);
    set("usEmail", keep.email); set("usNat", keep.nat); set("usGender", keep.gender);
    const r = document.getElementById("usRole");
    if (r) r.value = selEl.value;
  }, 0);
};

window.userForm = function (id, presetRole) {
  const u = id ? (cur("users") || []).find(x => String(x.id) === String(id)) : null;
  const facs = cur("complexes").concat(cur("mosques"));
  /* (٦٩٥) الدورُ المختار عند التبديل يحكم النموذج — ولو لحسابٍ قائم */
  const role = presetRole || (u ? u.role : "mosqueManager");

  /* حالة منتقي الأبناء تُهيّأ من الحساب: المفتوحُ بعد آخرَ لا يرث اختياره.
     ويُبدأ بما رُبط فعلاً، فإن لم يُربط بعدُ فبما رُجّح من طلب تسجيله. */
  USK.q = ""; USK.circle = "";
  USK.picked = (u && Array.isArray(u.studentIds) && u.studentIds.length)
    ? u.studentIds.map(String)
    : (u && u.studentId ? [String(u.studentId)] : []);

  if (!USK.picked.length && u && Array.isArray(u.kidsRequested)) {
    u.kidsRequested.forEach(k => {
      const g = matchKid(k);
      if (g) USK.picked.push(String(g.id));
    });
  }
  openModal(u ? "تعديل بيانات المستخدم" : "إضافة مشرف", "",
    `<input type="hidden" id="usId" value="${u ? esc(u.id) : ""}">
     <div class="form-grid">
      ${photoField("us_photo", u ? (u.photo || "") : "", "الصورة الشخصية")}
      <div class="field full"><label>الاسم <span class="req">*</span></label>
        <input id="usName" value="${u ? esc(u.name || "") : ""}" placeholder="الاسم الكامل"></div>
      <div class="field"><label>رقم الهوية <span class="req">*</span></label>
        <input id="usUser" inputmode="numeric" maxlength="10" dir="ltr" placeholder="1110071212"
          value="${u ? esc(u.username || "") : ""}"
          oninput="this.value = this.value.replace(/[^0-9]/g, '').slice(0,10)"></div>
      <div class="field"><label>البريد الإلكتروني</label>
        <div class="us-mail">
          <input id="usEmail" dir="ltr" placeholder="name@domain"
            value="${u ? esc(String(u.email || "").replace(/\.com$/i, "")) : ""}">
          <span class="us-suffix">.com</span>
        </div></div>
      <div class="field"><label>رقم الواتس</label>
        <input id="usPhone" inputmode="numeric" dir="ltr" placeholder="9665xxxxxxxx" maxlength="15"
          value="${u ? esc(u.phone || "") : ""}"
          oninput="this.value = this.value.replace(/[^0-9]/g, '').slice(0,15)"></div>
      <div class="field"><label>الجنسية</label>
        <input id="usNat" value="${u ? esc(u.nationality || "المملكة العربية السعودية") : "المملكة العربية السعودية"}"></div>
      <div class="field"><label>الجنس</label>
        <select id="usGender">
          <option value="ذكر"${!u || u.gender !== "أنثى" ? " selected" : ""}>ذكر</option>
          <option value="أنثى"${u && u.gender === "أنثى" ? " selected" : ""}>أنثى</option>
        </select></div>
      <div class="field"><label>الدور <span class="req">*</span></label>
        <select id="usRole" onchange="window.roleChanged(this)">${assignableRoles(u && u.role).map(r =>
          `<option value="${r.k}"${r.k === role ? " selected" : ""}>${esc(r.h)}</option>`).join("")}
        ${role === "supervisor" ? `<option value="supervisor" selected>مشرف / ة (دور قديم)</option>` : ""}</select></div>
      ${permsField(u, role !== "teacher")}
      <!-- أجر المشرف: المسيّرات تقرأ salary من ملفّه، ولم يكن له حقلٌ
           يكتبه — فيُحسب مسيّره صفراً وإن عمل الشهر كلّه. -->
      ${isMgrRole(role) || role === "admin" ? `
      <div class="field"><label>نوع الأجر</label>
        <select id="usPayType" onchange="window.teacherPayType('us')">
          ${[["monthly", "راتب شهري"], ["daily", "أجر يومي"],
             ["hourly", "أجر بالساعة"], ["volunteer", "متطوّع — بلا أجر"]]
            .map(x => `<option value="${x[0]}"${
              ((u && u.payType) || "monthly") === x[0] ? " selected" : ""}>${x[1]}</option>`).join("")}
        </select></div>
      <div class="field" id="us_payWrap"${
        u && u.payType === "volunteer" ? ' style="display:none"' : ""}>
        <label>المبلغ</label>
        <input id="usPay" type="number" min="0" step="50" dir="ltr"
          value="${u ? esc(u.salary || u.wage || u.hourRate || "") : ""}"></div>` : ""}

      ${role === "parent" || role === "student" ? `
      <!-- وليُّ الأمر لا يشرف على منشأة: يتابع أبناءه. وحقلُ «أماكن الإشراف»
           كان يظهر له بلا معنى، ولا يجد موضعاً يربط به أولاده.
           (٦٩٥) والطالبُ كذلك: حسابُه بلا ملفّ طالبٍ يفتح «لا يوجد طالب مرتبط بحسابك» -->
      <div class="field full"><label>${role === "student" ? "ملفّ الطالب المرتبط بهذا الحساب" : "الأبناء المتابَعون"} <span class="req">*</span></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
          <select class="mig-dest" onchange="window.usKidFilter(this.value)" style="max-width:170px">
            <option value="">كلّ الحلقات</option>
            ${(cur("circles") || []).filter(c => c.status !== "متوقف").map(c =>
              `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}
          </select>
          <input class="mig-dest" placeholder="ابحث بالاسم" style="max-width:150px"
            oninput="window.usKidSearch(this.value)">
          <span id="usKidCount" class="muted"
            style="font-size:12px;align-self:center;margin-inline-start:auto"></span>
        </div>
        <div class="pick-box" id="usKidBox"></div>${role === "student" ? `<span id="usKidOne" hidden></span>` : ""}
        <div class="hint">${role === "student" ? "اختر ملفَّ الطالب نفسه — به يرى واجباته وتقاريره." : "اختر ابناً أو أكثر. ومن لم تختره لن يظهر لوليّه."}</div>
      </div>

      ${Array.isArray(u && u.kidsRequested) && u.kidsRequested.length ? `
      <div class="field full">
        ${noteCard("طلب عند التسجيل: " +
          u.kidsRequested.map(k => esc(k.name) + (k.idNo ? " · " + esc(k.idNo) : "")).join(" · "))}
      </div>` : ""}
      ` : `
      <!-- (٧٣٥) «المعلّم عند انضمامه يظهر لي أنه مشرف»: الحقلُ عنوانُه «أماكن الإشراف» ومجمّعُ مسجده
           مؤشَّرٌ فيه — فيبدو المعلّمُ مشرفاً على المجمّع. للمعلّم: «مسجد المعلّم»، ويُخفى قسمُ المجمّعات
           عرضاً فقط (يبقى ما فيه مختاراً ويُحفظ كما كان، فلا يتغيّر نطاقُه) -->
      <div class="field full${role === "teacher" ? " us-fac-tch" : ""}" id="usFacWrap"><label id="usFacLbl">${role === "teacher" ? "مسجد المعلّم" : "أماكن الإشراف"}</label>
        ${facPickField("usFacs", u)}
        <div class="hint" id="usFacHint">${role === "teacher" ? "المسجد الذي يعمل فيه المعلّم — ومنه يرى حلقاته وطلابه." : "اختر منشأة أو أكثر. ترك الاختيار فارغاً يعني <strong>كل المنشآت</strong>."}</div>
      </div>`}
      <div class="field full">
        <div class="toggle-row"><div class="tr-text"><strong>الحساب فعّال</strong>
          <small>عند الإيقاف لا يستطيع المستخدم تسجيل الدخول</small></div>
          <label class="switch"><input type="checkbox" id="usActive" ${!u || u.active !== false ? "checked" : ""}>
            <span class="slider"></span></label></div>
      </div>
     </div>`,
    `<button class="btn btn-primary" data-action="user-save">${u ? "حفظ" : "إضافة"}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);

  /* المنتقي يُرسم بعد فتح النافذة: عناصره غير موجودةٍ قبلها */
  setTimeout(function () { usKidRender(); }, 0);
};

window.userSave = function () {
  /* منح owner من نموذج المستخدم يمرّ من هنا: يُحرس كما يُحرس الاعتماد */
  if (val("#usRole") === "owner" && !isTopAdmin()) {
    showToast("دور المالك لا يمنحه إلا مالكٌ قائم", "warn"); return;
  }

  const name = (val("#usName") || "").trim();
  if (!name) { showToast("الاسم مطلوب", "warn"); return; }
  const uid = (val("#usUser") || "").replace(/[^0-9]/g, "");
  if (!uid) { showToast("رقم الهوية مطلوب (أرقام فقط)", "warn"); return; }
  if (uid.length !== 10) { showToast("رقم الهوية يجب أن يكون 10 أرقام", "warn"); return; }
  let email = (val("#usEmail") || "").trim().replace(/\.com$/i, "");
  if (email && email.indexOf("@") < 1) { showToast("البريد الإلكتروني غير صحيح", "warn"); return; }
  if (email) email += ".com";

  if (!Array.isArray(DB.users)) DB.users = [];
  const id = val("#usId");
  const el = x => document.getElementById(x);
  const scopeIds = facPickValue("usFacs");
  /* أول مسجد وأول مجمع يُكتبان في الحقلين المفردين للتوافق الخلفي */
  const firstMq = scopeIds.filter(k => k.indexOf("mosque:") === 0)[0];
  const firstCx = scopeIds.filter(k => k.indexOf("complex:") === 0)[0];
  /* =======================================================================
     القائمتان الجمعيّتان: بهما وحدَهما يعرف الخادمُ نطاقَ الحساب كاملاً
     -----------------------------------------------------------------------
     كان يُكتب scopeIds (وهو ما يقرؤه المتصفّح) والحقلان المفردان وحدَهما.
     و firestore.rules لا تقرأ scopeIds أصلاً: نطاقُها
     mosqueIds + complexIds + الحقلان المفردان. فمن أُسنِد إلى مسجدين
     يرى الاثنين ولا يكتب إلا في الأوّل — يفتح الطالبَ ويحرّره ثمّ يُردّ
     عند الحفظ. تُكتب القائمتان الآن، فيتطابق ما يراه بما يكتبه.
     ولا توسيعَ في الصلاحية: هي عينُ ما أُسنِد في scopeIds لا غير.
     ======================================================================= */
  const mosqueIds  = scopeIds.filter(k => k.indexOf("mosque:")  === 0).map(k => k.split(":")[1]);
  const complexIds = scopeIds.filter(k => k.indexOf("complex:") === 0).map(k => k.split(":")[1]);
  const u0 = id ? DB.users.find(x => String(x.id) === String(id)) : null;

  /* لا يُمنح دورٌ أعلى من دور المانح — وإلّا أنشأ مديرُ المجمّع مديرَ
     نظامٍ ودخل به. حارسٌ في الواجهة، ومثلُه في قواعد Firestore. */
  const wantRole = val("#usRole") || "mosqueManager";
  if (wantRole === "student" && !USK.picked.length) {
    showToast("اختر ملفَّ الطالب المرتبط بهذا الحساب — بدونه يرى «لا يوجد طالب مرتبط بحسابك»", "warn"); return;
  }
  if (!canGrantRole(wantRole)) {
    showToast("لا تملك منح هذا الدور", "warn"); return;
  }
  const data = {
    name, username: uid, email,
    /* (٧٢٢) الدخولُ برقم الهوية: الحسابُ الجديد يُنشأ بـ {رقم}@mirath.id (createAuthUser) — فلا
       يُكتب البريدُ هنا بريدَ دخول. والتعديلُ لا يمسّ بريدَ الدخول المحفوظ (القاعدة تمنع تغييره) */
    ...(u0 ? (u0.loginEmail ? { loginEmail: u0.loginEmail } : {}) : { loginEmail: uid + "@mirath.id" }),
    phone: (val("#usPhone") || "").replace(/[^0-9]/g, ""), nationality: val("#usNat") || "المملكة العربية السعودية",
    gender: val("#usGender") || "ذكر", role: val("#usRole") || "mosqueManager",

    /* أبناءُ وليّ الأمر: يُكتبان معاً — المتعدّد للاستعمال، والمفرد
       للتوافق مع ما بُني قبل تعدّد الأبناء. */
    ...((val("#usRole") || "") === "parent" ? {
      studentIds: USK.picked.slice(),
      studentId: USK.picked.length === 1 ? USK.picked[0] : ""
    } : {}),
    /* (٦٩٥) حسابُ الطالب يُربط بملفّه — studentId هو ما تقرأ به لوحةُ الطالب والقواعد */
    ...((val("#usRole") || "") === "student" ? { studentId: USK.picked[0] || "", studentIds: [] } : {}),
    /* أجر المشرف — payFields تكتبه في حقله وحده */
    ...(document.getElementById("usPayType")
      ? payFields(val("#usPayType", "monthly"), val("#usPay")) : {}),
    photo: photoVal("us_photo", u0 ? (u0.photo || "") : ""),
    perms: (function () {
      const pv = permsValue();
      /* الحقل يظهر للمعلم وحده، فلا تُمسّ صلاحيات غيره */
      return pv || (u0 && u0.perms) || {};
    })(),
    scopeIds: scopeIds,
    mosqueId:  firstMq ? firstMq.split(":")[1] : "",
    complexId: firstCx ? firstCx.split(":")[1] : "",
    mosqueIds: mosqueIds, complexIds: complexIds,
    active: !!(el("usActive") && el("usActive").checked)
  };


  /* الحسابُ الذي يُنشأ موقوفاً طلبٌ ينتظر الاعتماد: يُعلَّم بـ pending
     فيظهر في «طلبات إضافة مستخدم»، وكان يُكتب موقوفاً فلا يراه أحد.
     والتفعيلُ يمحو العلامة فلا يعود الموقوفُ بعدها «طلباً». */
  data.pending = !data.active;
  data.createdByName = meUser().name ||
                       meUser().email || "الإدارة";

  /* ---- تعديل: لا مساس بحساب الدخول ---- */
  if (id) {
    const u = DB.users.find(x => String(x.id) === String(id));
    /* (٥٠٨) «حُفظت» ومزامنةُ سجلَّي المعلّم والطالب وتنبيهُ صاحب الحساب بعد قبول الخادم —
       كانت كلُّها تقع ولو رُفض الحفظ. وإن رُفض يعود الحسابُ كما كان وتبقى النافذة */
    if (!u) { photoReset("us_photo"); showToast("حُفظت البيانات", "success"); closeModal(); mount(); return; }
    const _snap = JSON.parse(JSON.stringify(u));
    Object.assign(u, data);
    return Promise.resolve(persistSet("users", u)).then(ok => {
      if (ok === false) {
        Object.keys(u).forEach(k => { if (!Object.prototype.hasOwnProperty.call(_snap, k)) delete u[k]; });
        Object.assign(u, _snap);
        mount(); return false;
      }
      syncTeacherRecord(u); window.linkChange(() => syncStudentRecord(u));   /* (٦٩٥) */
      /* «تم تعديل بيانات حسابك» — لصاحب الحساب لا لمن عدّله */
      try {
        const meId = String(meUser().id || "");
        if (String(u.id) !== meId) notifyUser(u.id, "accountEdited",
          "عدّلت الإدارةُ بياناتِ حسابك.");
      } catch (e) { softFail("userSave", e); }
      photoReset("us_photo");
      showToast("حُفظت البيانات", "success");
      closeModal(); mount();
      return true;
    });
  }

  /* ---- إضافة: يُنشأ حساب دخول حقيقي، ومعرّف المستند = uid ---- */
  /* مديرُ المنشأة لا يُنشئ معلّماً أو مديراً «لكلّ المنشآت» (٤٣٥): الحسابُ بلا
     نطاقٍ يكتب في كلّ منشأة، والقاعدةُ تردّ ملفَّه — بعد أن يكون حسابُ الدخول
     قد أُنشئ فيبقى يتيماً. فيُطلب الاختيارُ قبل الإنشاء. */
  if (!isTopAdmin() && !scopeIds.length && ["student", "parent"].indexOf(data.role) === -1) {
    showToast("اختر في «أماكن الإشراف» منشأةً واحدةً على الأقلّ من منشآتك", "warn"); return;
  }
  if (DB.users.some(x => String(x.username) === uid)) { showToast("رقم الهوية مسجَّل بالفعل", "warn"); return; }
  const dup = DB.users.some(x => data.email && String(x.email).toLowerCase() === data.email.toLowerCase());
  if (dup) { showToast("البريد الإلكتروني مستخدم بالفعل", "warn"); return; }

  const btn = document.querySelector('[data-action="user-save"]');
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ إنشاء الحساب…"; }

  createAuthUser({ email: data.email, username: uid })
    .then(res => {
      const u = Object.assign({ id: res.uid, uid: res.uid, loginEmail: res.loginEmail, createdAt: Date.now() }, data);
      DB.users.push(u);
      /* رفضُ الملفّ بعد إنشاء حساب الدخول يُقال بعينه (٤٣٥): يبقى حسابُ دخولٍ
         بلا ملفّ. وشاشةُ «الحسابات اليتيمة» في js/accounts.js غيرُ محمَّلة،
         فيُدلّ على الموضع الذي يُحذف منه فعلاً، باسم الحساب (٤٤٠). */
      /* (٥٠٨) وفي الإضافة: «أُضيف» والمزامنةُ وبياناتُ الدخول بعد قبول الخادم ملفَّ الحساب —
         وإن رُفض يُرفع الملفُّ من الذاكرة ويُقال عن حساب الدخول اليتيم بعينه */
      return Promise.resolve(persistSet("users", u)).then(ok => {
        if (ok === false) {
          const i = DB.users.indexOf(u); if (i > -1) DB.users.splice(i, 1);
          showToast("أُنشئ حساب الدخول ورفض الخادمُ حفظَ ملفّه — يبقى حسابُ دخولٍ بلا ملفّ: يحذفه مديرُ النظام من Firebase Console ← Authentication (" + (res.loginEmail || "") + ")", "warn");
          if (btn) { btn.disabled = false; btn.textContent = "إضافة"; }
          mount(); return false;
        }
        syncTeacherRecord(u);   /* يظهر فوراً في صفحة المعلمين وقوائم الحلقات */
        /* (٦٩٥) «أضفتُ طالباً فرأى: لا يوجد طالب مرتبط بحسابك»: ربطُ الحساب بملفّه (studentId)
           يُكتب بعد إنشاء حساب الدخول — وقد يتجاوز ذلك نافذةَ اللمسة (٨ ثوانٍ) على جوّالٍ بطيء،
           فيردّه حارسُ الارتباط صامتاً: يبقى الملفُّ يحمل الحسابَ والحسابُ بلا ملف. وهو إجراءٌ
           صريحٌ من الإدارة، فيُحاط بـ linkChange. */
        window.linkChange(() => syncStudentRecord(u));   /* وكذلك الطالب في صفحة الطلاب */
        closeModal(); mount();
        showToast("أُضيف " + (USER_ROLES.find(r => r.k === data.role) || {}).h, "success");
        showCredentials(res, data.name);
        return true;
      });
    })
    .catch(err => {
      console.warn("createAuthUser:", err);
      showToast(authErrMsg(err), "warn");
      if (btn) { btn.disabled = false; btn.textContent = "إضافة"; }
    });
};

/* =========================================================================
   المستخدمون والحسابات
   -------------------------------------------------------------------------
   الصفحة كانت بلا دالة أصلاً: admin/users.html موجودة، ولا مفتاح لها في
   PAGES ولا دالة تبنيها — فتُفتح فارغة. وكانت تُحمّل admin/users.js وهو
   نسخة قديمة كاملة من app.js (٦٣٥ كيلوبايت) تُحمَّل بعده فتلغي دواله.

   لا شيء جديد هنا: personTable و USER_ROLES و userForm و createAuthUser
   كلها قائمة وتعمل — ينقص الجدول الذي يجمعها.
   ========================================================================= */
/* =========================================================================
   بطاقة المستخدم — عرض كامل وتعديل
   -------------------------------------------------------------------------
   صفوف الجدول كانت بلا نقر: البيانات تُعرض مبتورة في أعمدة، ومن أراد
   البقية أو التعديل لم يجد له سبيلاً. userForm للتعديل موجودة أصلاً،
   وينقص عرضٌ يجمع كل الحقول قبلها.
   ========================================================================= */
/* =========================================================================
   بطاقة الحساب في الشريط العلوي
   -------------------------------------------------------------------------
   كانت عرضاً جامداً: اسم وبريد ودور بلا نقر، فمن أراد ملفّه لم يجد سبيلاً.
   تُربط هنا لا في ملفات HTML الستة عشر، فالربط واحد يكفيها كلّها.
   ========================================================================= */
window.myProfile = function () {
  const u = (STATE && STATE.user) || {};
  const uid = String(u.uid || u.id || "");
  const mail = String(u.email || "").toLowerCase();

  /* الحساب قد يُسجَّل بمعرّف Auth أو بمعرّف المستند — يُلتمس بالاثنين ثم بالبريد */
  const rec = (cur("users") || []).find(x =>
    String(x.uid || "") === uid || String(x.id) === uid ||
    (mail && String(x.email || "").toLowerCase() === mail));

  if (rec) { window.userView(rec.id); return; }

  /* لا مستند: تُعرض بيانات الجلسة بدل رسالة خطأ لا تفيد */
  /* الدور بمستواه: «مدير المسجد» لا «مدير» — الفرق بينهما صلاحيّات */
  const role = roleTitle(u) || (USER_ROLES.find(r => r.k === u.role) || {}).h || u.role || "—";
  openModal(u.name || "حسابي", role,
    `<div class="uv">
      <div class="uv-top">
        <span class="uv-avatar">${esc((u.name || "؟").trim()[0] || "؟")}</span>
        <div class="uv-id"><strong>${esc(u.name || "—")}</strong>
        <span class="pt-badge on">فعال</span></div>
      </div>
      <div class="uv-body">
        <div class="uv-row"><span>الدور</span><strong>${esc(role)}</strong></div>
        ${u.email ? `<div class="uv-row"><span>البريد</span>
          <strong dir="ltr">${esc(u.email)}</strong></div>` : ""}
      </div>
      <div class="note-card" style="margin-top:12px"><p>حسابك غير مرتبط بسجل في
      «المستخدمون والحسابات»، فلا تظهر بياناته كاملة. أبلغ الإدارة لربطه.</p></div>
    </div>`,
    '<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>');
};

/* =========================================================================
   صورة الحساب في الشريط العلوي
   -------------------------------------------------------------------------
   applyUserToTopbar في auth.js تضع الحرف الأول من الاسم فقط:
     avEl.textContent = initials(ctx.name);
   ولا تقرأ حقل photo أصلاً، فالصورة تُحفظ ولا تظهر. وهي تعمل قبل تحميل
   المستخدمين من قاعدة البيانات، فلا سبيل لها إلى الصورة وقتها.

   تُقرأ هنا بعد اكتمال التحميل، وتُعاد عند كل رسم لأن مغادرة الصفحة
   قد تُعيد بناء الشريط.
   ========================================================================= */
window.refreshTopbarPhoto = function () {
  const av = document.querySelector(".user-chip .avatar");
  if (!av) return;

  const u = (STATE && STATE.user) || {};
  const uid = String(u.uid || u.id || "");
  const mail = String(u.email || "").toLowerCase();

  const rec = (cur("users") || []).find(x =>
    String(x.uid || "") === uid || String(x.id) === uid ||
    (mail && String(x.email || "").toLowerCase() === mail));

  const photo = (rec && rec.photo) || u.photo || "";

  if (!photo) {
    /* لا صورة: يبقى الحرف الأول كما وضعته auth.js */
    if (av.querySelector("img")) {
      av.innerHTML = "";
      av.textContent = (typeof initials === "function")
        ? initials(u.name || "") : String(u.name || "؟").trim()[0] || "؟";
    }
    return;
  }

  const img = av.querySelector("img");
  if (img) { if (img.getAttribute("src") !== photo) img.setAttribute("src", photo); return; }

  av.textContent = "";
  const el = document.createElement("img");
  el.src = photo;
  el.alt = "";
  /* صورة تالفة أو رابط منقطع: يعود الحرف الأول بدل مربّع فارغ */
  el.onerror = function () {
    av.innerHTML = "";
    av.textContent = (typeof initials === "function")
      ? initials(u.name || "") : String(u.name || "؟").trim()[0] || "؟";
  };
  av.appendChild(el);
};

/* بطاقة الشريط تُرسم في HTML قبل تحميل الحساب، فتُربط بعد الإقلاع */
(function bindUserChip() {
  const tries = { n: 0 };
  const t = setInterval(function () {
    const chip = document.querySelector(".user-chip");
    if (chip && !chip.dataset.bound) {
      chip.dataset.bound = "1";
      chip.setAttribute("role", "button");
      chip.setAttribute("tabindex", "0");
      chip.setAttribute("title", "ملفي الشخصي");
      chip.addEventListener("click", function () { window.myProfile(); });
      window.refreshTopbarPhoto();
      chip.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); window.myProfile(); }
      });
      clearInterval(t);
      return;
    }
    if (++tries.n > 60) clearInterval(t);   /* ثلاثون ثانية ثم يتوقف */
  }, 500);
})();

/* =========================================================================
   اعتماد الحساب من بطاقته
   -------------------------------------------------------------------------
   كان الاعتماد في شاشة الطلبات وحدها، وهي تشترط الحقل selfSignup:
     .filter(u => u && u.selfSignup && u.active === false)
   فالحساب الذي تُنشئه الإدارة لا يحمله، ولا يظهر في الطلبات، ولا سبيل
   لاعتماده — يبقى «بانتظار الاعتماد» أبداً ولا يستطيع صاحبه الدخول.
   ========================================================================= */
/* ترجيحُ طالبٍ لاسمٍ كتبه وليُّ الأمر: رقمُ الهوية يحسم، ثمّ المطابقةُ
   التامّة للاسم، ثمّ تطابقُ الاسم الأوّل والأخير. */
function matchKid(k) {
  if (!k || !k.name) return null;
  const list = (cur("students") || []).filter(x => x && x.status !== "متوقف");

  if (k.idNo) {
    const byId = list.find(x => String(x.idNo || "") === String(k.idNo));
    if (byId) return byId;
  }

  const norm = t => String(t || "").replace(/\s+/g, " ").trim();
  const exact = list.find(x => norm(x.name) === norm(k.name));
  if (exact) return exact;

  /* الأوّل والأخير: «محمد أحمد السالم» يطابق «محمد السالم» */
  const p = norm(k.name).split(" ").filter(Boolean);
  if (p.length >= 2) {
    const first = p[0], last = p[p.length - 1];
    const near = list.filter(x => {
      const q = norm(x.name).split(" ").filter(Boolean);
      return q.length >= 2 && q[0] === first && q[q.length - 1] === last;
    });
    /* واحدٌ فقط يُرجَّح: التعدّدُ التباسٌ تحسمه الإدارة */
    if (near.length === 1) return near[0];
  }
  return null;
}

/* =========================================================================
   منتقي أبناء وليّ الأمر
   -------------------------------------------------------------------------
   كالمنتقي في الجوائز: بحثٌ وتصفيةٌ لأن القائمة قد تبلغ مئات، والمختارُ
   يبقى ظاهراً وإن صُفّيت القائمة عنه — فمن اختار ابناً ثمّ بدّل الحلقة
   لا يفقد اختياره بلا أثر.
   ========================================================================= */
const USK = { q: "", circle: "", picked: [] };

window.usKidFilter = function (v) { USK.circle = String(v || ""); usKidRender(); };
window.usKidSearch = function (v) { USK.q = String(v || ""); usKidRender(); };

window.usKidPick = function (id, on) {
  /* (٦٩٥) حسابُ الطالب لملفٍّ واحد: الاختيارُ يحلّ محلّ ما قبله */
  if (on && (val("#usRole") || "") === "student") USK.picked = [];
  const i = USK.picked.indexOf(String(id));
  if (on && i === -1) USK.picked.push(String(id));
  if (!on && i > -1) USK.picked.splice(i, 1);
  usKidRender();
};

function usKidList() {
  let l = (cur("students") || []).filter(x => x && x.status !== "متوقف");
  if (USK.circle) l = l.filter(x => String(x.circleId) === String(USK.circle));
  if (USK.q) l = l.filter(x => String(x.name || "").indexOf(USK.q) > -1);
  return l;
}

function usKidRender() {
  const box = document.getElementById("usKidBox");
  const cnt = document.getElementById("usKidCount");
  if (!box) return;

  const list = usKidList();
  const shown = new Set(list.map(x => String(x.id)));

  /* المختارون خارج التصفية يُلحقون آخراً موسومين */
  const extra = USK.picked
    .filter(id => !shown.has(id))
    .map(id => (cur("students") || []).find(x => String(x.id) === String(id)))
    .filter(Boolean);

  box.innerHTML = (list.concat(extra).map(st => {
    const on = USK.picked.indexOf(String(st.id)) > -1;
    const out = !shown.has(String(st.id));
    return `<label class="pick${on ? " on" : ""}${out ? " out" : ""}"
        title="${out ? "خارج التصفية الحالية" : esc(st.circle || "")}">
        <input type="checkbox"${on ? " checked" : ""}
          onchange="window.usKidPick('${jsAttr(st.id)}',this.checked)">
        <span>${esc(st.name || "—")}</span></label>`;
  }).join("")) || '<span class="muted">لا طلاب</span>';

  if (cnt) {
    cnt.textContent = USK.picked.length
      ? toArabicDigits(USK.picked.length) + " ابناً"
      : "لم يُختر أحد";
  }
}

function canApproveUsers() {
  const r = meUser().role || "";
  return r === "admin" || r === "owner" || isMgrRole(r);
}

window.userApprove = function (id) {
  if (!canApproveUsers()) { showToast("الاعتماد للإدارة", "warn"); return; }
  const u = (DB.users || []).find(x => String(x.id) === String(id));
  if (!u) { showToast("لم يُعثر على الحساب", "warn"); return; }

  const roles = assignableRoles().map(r =>
    `<option value="${esc(r.k)}"${(u.requestedRole || u.role) === r.k ? " selected" : ""}>${esc(r.h)}</option>`).join("");

  /* أبناءُ وليّ الأمر المطلوب ربطُهم: يُقترح لكلٍّ طالبٌ يطابقه، وتُراجع
     الإدارة. وبلا هذا الربط يدخل الحسابُ ولا يجد شيئاً. */
  const kidsReq = Array.isArray(u.kidsRequested) ? u.kidsRequested : [];
  const kidsBlock = kidsReq.length ? `
    <div class="field full" style="margin-top:6px">
      <div class="fld-sep">أبناؤه — اربط كلّاً بطالبه</div></div>
    ${kidsReq.map((k, i) => {
      const guess = matchKid(k);
      return `<div class="field full">
        <label>${esc(k.name)}${k.idNo ? " · " + esc(k.idNo) : ""}</label>
        <select id="ua_kid${i}">
          <option value="">— لم يُربط —</option>
          ${(cur("students") || []).filter(x => x.status !== "متوقف").map(x =>
            `<option value="${esc(x.id)}"${
              guess && String(guess.id) === String(x.id) ? " selected" : ""}>${
              esc(x.name)}${x.circle ? " · " + esc(x.circle) : ""}</option>`).join("")}
        </select>
        ${guess ? `<small style="font-size:11px;color:var(--brand-dark)">
          رُجّح: ${esc(guess.name)}${guess.circle ? " · " + esc(guess.circle) : ""}</small>`
          : `<small style="font-size:11px;color:#a8302f">
          لم يُعثر على مطابقٍ — اختر يدوياً</small>`}
      </div>`;
    }).join("")}` : "";

  openModal("اعتماد الحساب", u.name || "",
    `<div class="form-grid">
       <div class="field full"><label>الدور</label>
         <select id="ua_role">${roles}</select></div>
       ${kidsBlock}
     </div>
     ${noteCard(`بعد الاعتماد يصير الحساب فعّالاً ويستطيع
       <strong>${esc(u.name || "صاحبه")}</strong> الدخول فوراً بالدور المختار.` +
       (kidsReq.length ? `<br>ومن لم تربطه لن يراه.` : ""))}`,
    `<button class="btn btn-primary" onclick="window.userApproveDo('${jsAttr(id)}')">اعتماد</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.userApproveDo = function (id) {
  const u = (DB.users || []).find(x => String(x.id) === String(id));
  if (!u) return;

  const wanted = val("#ua_role") || u.requestedRole || u.role || "student";

  /* الحارس في الدالة لا في القائمة: ترشيح الخيارات لا يمنع نداءها،
     ومنح owner تجاوزٌ لكلّ حصرٍ في النظام. */
  if (wanted === "owner" && !isTopAdmin()) {
    showToast("دور المالك لا يمنحه إلا مالكٌ قائم", "warn"); return;
  }
  if (!canEditUser(u)) {
    showToast("حساب المالك لا يُعدَّل إلا من مالك", "warn"); return;
  }

  /* (٥٦١) لقطةٌ قبل التعديل: إن رفض الخادمُ الاعتمادَ عاد الحسابُ كما كان،
     ولا يُرصد منحُ المالك ولا يُنشأ سجلُّ المعلّم أو الطالب ولا يُعلن «اعتُمد» */
  const _snap = JSON.parse(JSON.stringify(u));
  const _toOwner = wanted === "owner" && u.role !== "owner";
  const _ownerLog = () => {
  /* منح دور المالك حركةٌ مصيرية: تُرصد بنصٍّ صريح لا كتعديل حقلٍ عاديّ */
  if (_toOwner) {
    try {
      const me = (STATE && STATE.user) || {};
      const rec = {
        id: "lg" + Date.now() + "-own",
        ts: Date.now(), byUid: String(meUser().uid || ""), act: "update", coll: "users", collAr: "المستخدمون",
        docId: String(u.id), subject: u.name || "",
        by: me.name || me.email || "—", role: logRoleAr(me.role),
        changes: [{ k: "role", h: "الدور", from: _snap.role || "—", to: "مالك النظام" }],
        text: "منح " + (logRoleAr(me.role) || "") + " (" + (me.name || "—") +
              ") دورَ مالك النظام لـ(" + (u.name || "") + ")"
      };
      if (!Array.isArray(DB.auditLog)) DB.auditLog = [];
      DB.auditLog.push(rec);
      const db = FDB();
      if (db) db.collection("auditLog").doc(rec.id).set(rec).catch(e => sideFail("auditLog", e));
    } catch (e) { softFail("_ownerLog", e); }
  }
  };

  /* ربطُ الأبناء عند الاعتماد: بدونه يدخل وليُّ الأمر ولا يجد شيئاً */
  if (Array.isArray(u.kidsRequested) && u.kidsRequested.length) {
    const picked = [];
    u.kidsRequested.forEach((k, i) => {
      const sel = val("#ua_kid" + i);
      if (sel) picked.push(String(sel));
    });
    u.studentIds = picked;
    if (picked.length === 1) u.studentId = picked[0];
    u.kidsLinkedAt = Date.now();

    if (!picked.length) {
      showToast("لم تُربط أبناؤه — سيدخل ولا يجد شيئاً", "warn");
    }
  }

  u.role = wanted;
  u.active = true;
  u.pending = false;
  /* المنشأةُ المطلوبةُ تُنشأ ويُسنَد إليها كما في شاشة الطلبات (٤٣٢) */
  try { urqApplyFacility(u); } catch (e) { console.warn("userApprove facility:", e); }
  u.approvedAt = Date.now();
  u.approvedBy = meUser().email || "";
  delete u.selfSignup;          /* يخرج من قائمة الطلبات بعد البتّ */
  delete u.requestedRole;
  /* الاعتمادُ إجراءٌ صريحٌ يُسنِد المنشأة — يُعلَن لحارس الارتباط (٤٣٢) */
  return window.linkChange(() => saveOrUndo("users", u, () => recRestore(u, _snap))).then(ok => {
    if (!ok) return false;
    _ownerLog();

    /* سجلّا المعلّم والطالب يُنشآن هنا كما في مسار الطلبات، وإلا صار
       الحساب فعّالاً بلا سجلٍّ يربطه بحلقة أو خطة. */
    try { syncTeacherRecord(u); } catch (e) { softFail("userApproveDo", e); }
    try { syncStudentRecord(u); } catch (e) { softFail("userApproveDo", e); }

    closeModal();
    showToast("اعتُمد حساب " + (u.name || "") + " — يستطيع الدخول الآن", "success");
    mount();
    return true;
  });
};

window.userReject = function (id) {
  if (!canApproveUsers()) return;
  const u = (DB.users || []).find(x => String(x.id) === String(id));
  if (!u) return;

  openModal("رفض الحساب", u.name || "",
    noteCard(`سيبقى حساب <strong>${esc(u.name || "")}</strong> موقوفاً فلا يستطيع الدخول.
      لا يُحذف، ويمكن اعتماده لاحقاً.`),
    `<button class="btn btn-danger" onclick="window.userRejectDo('${jsAttr(id)}')">رفض</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.userRejectDo = function (id) {
  const u = (DB.users || []).find(x => String(x.id) === String(id));
  if (!u) return;
  const _uu = objUndo(u);
  u.active = false;
  u.pending = false;
  u.rejectedAt = Date.now();
  delete u.selfSignup;
  /* (٧٣٢) «رُفض» بعد قبول الخادم — وإن رُفض الحفظُ عاد الطلبُ معلّقاً */
  return saveOrUndo("users", u, _uu).then(ok => {
    if (!ok) return false;
    closeModal();
    showToast("رُفض الحساب", "info");
    mount(); return true;
  });
};

window.userView = function (id) {
  const u = (cur("users") || []).find(x => String(x.id) === String(id));
  if (!u) { showToast("لم يُعثر على المستخدم", "warn"); return; }

  /* الدور بمستواه: «مدير المسجد» لا «مدير» — الفرق بينهما صلاحيّات */
  const role = roleTitle(u) || (USER_ROLES.find(r => r.k === u.role) || {}).h || u.role || "—";
  const login = u.email || u.loginEmail ||
    (u.username ? u.username + "@mirath.id" : "");

  /* أسماء المنشآت من معرّفاتها — المعرّف وحده لا يقول شيئاً للقارئ */
  const facName = fid => {
    const f = cur("complexes").concat(cur("mosques"))
      .find(x => String(x.id) === String(fid));
    return f ? (f.name || "") : "";
  };

  const row = (label, val, dir) => val
    ? `<div class="uv-row"><span>${esc(label)}</span>
       <strong${dir ? ' dir="ltr"' : ""}>${esc(val)}</strong></div>`
    : "";

  const pending = u.pending || (u.active === false && !u.approvedAt);
  const active = u.active !== false;

  openModal(u.name || "المستخدم", role,
    `<div class="uv">
      <div class="uv-top">
        <span class="uv-avatar">${personAvatar(u)}</span>
        <div class="uv-id">
          <strong>${esc(u.name || "—")}</strong>
          <span class="pt-badge ${pending ? "off" : active ? "on" : "off"}">
            ${pending ? "بانتظار الاعتماد" : active ? "فعال" : "متوقف"}</span>
        </div>
      </div>

      <div class="uv-body">
        ${row("الدور", role)}
        ${row("بريد الدخول", login, 1)}
        ${row("رقم الهوية", u.username, 1)}
        ${row("الجوال", u.phone, 1)}
        ${row("الجنس", u.gender)}
        ${row("المجمع", facName(u.complexId))}
        ${row("المسجد", facName(u.mosqueId))}
        ${row("التصنيف", u.category)}
        ${row("تاريخ الإنشاء", u.createdAt
            ? new Date(u.createdAt).toLocaleDateString("ar-EG") : "")}
        ${row("اعتمده", u.approvedBy)}
        ${row("ملاحظات", u.note)}
      </div>

      ${login ? "" : `<div class="note-card" style="margin-top:12px">
        <p>لا بريد دخول لهذا الحساب، فلا يستطيع تسجيل الدخول. 
        أضِف بريداً أو رقم هوية من التعديل.</p></div>`}
    </div>`,

    `${pending && canApproveUsers() ? `<button class="btn btn-primary"
        onclick="window.userApprove('${jsAttr(u.id)}')">اعتماد الحساب</button>
       <button class="btn btn-danger" onclick="window.userReject('${jsAttr(u.id)}')">رفض</button>` : ""}
     <button class="btn btn-${pending ? 'ghost' : 'primary'}" onclick="window.userForm('${jsAttr(u.id)}')">
       تعديل البيانات</button>
     <button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

function adminUsers() {
  const list = cur("users");

  const roleName = u => (USER_ROLES.find(r => r.k === u.role) || {}).h || (u.role || "—");

  /* بريد الدخول: الحقيقي إن وُجد، وإلا الاصطناعي من رقم الهوية */
  const loginOf = u => u.email || u.loginEmail ||
    (u.username ? u.username + "@mirath.id" : "");

  return personTable({
    list, title: "المستخدمون والحسابات", showCount: true,
    toolbar: "add", addLabel: "إضافة مستخدم", addAction: "modal-user",
    searchHint: "إبحث بالاسم أو البريد", actionsPanel: true,
    empty: "لا حسابات بعد. أضِف مستخدماً ليُنشأ له حساب دخول.",
    cols: [
      colPhoto(),
      /* الاسم زرّ يفتح البطاقة — أقرب ما تصل إليه يد القارئ */
      { h: "الاسم", cell: u => `<td class="pt-name"><button class="uv-link"
          onclick="window.userView('${jsAttr(u.id)}')">${esc(u.name || "—")}</button></td>` },
      colState(),
      { h: "الدور", cell: u => `<td>${esc(roleName(u))}</td>` },
      { h: "بريد الدخول", cell: u => {
          const m = loginOf(u);
          return `<td dir="ltr" style="font-size:12px">${m ? esc(m)
            : '<span class="muted">بلا حساب دخول</span>'}</td>`;
        } },
      { h: "رقم الهوية", cell: u => `<td dir="ltr" class="pt-num">${esc(u.username || "—")}</td>` },
      { h: "الحالة", cell: u => {
          /* الحساب المعلّق ينتظر اعتماد الإدارة، ولا يستطيع الدخول */
          if (u.pending || (u.active === false && !u.approvedAt))
            return '<td><span class="pt-badge off">بانتظار الاعتماد</span></td>';
          return `<td><span class="pt-badge on">معتمد</span></td>`;
        } },
      colPhone(),
      { h: "", cell: u => `<td class="pt-actions">
          <button class="row-btn" onclick="window.userView('${jsAttr(u.id)}')"
            title="عرض البيانات">${ic("eye", 15)}</button>
          <button class="row-btn" onclick="window.userForm('${jsAttr(u.id)}')"
            title="تعديل">${ic("pen", 15)}</button>
          ${(u.pending || (u.active === false && !u.approvedAt)) && canApproveUsers()
            ? `<button class="row-btn ok" onclick="window.userApprove('${jsAttr(u.id)}')"
                title="اعتماد الحساب">${ic("check", 15)}</button>` : ""}</td>` }
    ]
  });
}

/* =========================================================================
   مدراءُ المساجد في عين مدير المجمّع: مساجدُ مجمّعِه وحدَها
   -------------------------------------------------------------------------
   «أكِّد أنّ مدراء المساجد الذين عنده يكونون التابعين للمجمّع الذي هو
   مديرُه فقط.»

   والقراءةُ المصفّاة (cur) كانت تُبقي في القائمة كلَّ دورٍ إداريٍّ في
   نطاقه: نفسَه، ومديرَ مجمّعٍ آخرَ يشاركه المجمّع، ومن أُسنِد إلى المجمّع
   كلِّه لا إلى مسجدٍ منه. فيُحصر هنا صراحةً — لا على النطاق وحده:
     • الدورُ مديرُ مسجد (أو «مشرف» القديم الذي يُقرأ مديرَ مسجد)
     • ومسجدُه من مساجد مجمّعِ مدير المجمّع
   ولا يُمَسّ حسابٌ ولا نطاق: هذا عرضٌ لا كتابة.
   ========================================================================= */
function cxMgrMosqueIds() {
  const me = (STATE && STATE.user) || {};
  const cxs = [];
  (userScopeIds(me)).forEach(k => {
    const p = String(k).split(":");
    if (p[0] === "complex" && p[1]) cxs.push(String(p[1]));
  });
  if (me.complexId && cxs.indexOf(String(me.complexId)) < 0) cxs.push(String(me.complexId));
  if (Array.isArray(me.complexIds)) me.complexIds.forEach(c => {
    if (c && cxs.indexOf(String(c)) < 0) cxs.push(String(c)); });
  return dbArr("mosques")
    .filter(m => m && cxs.indexOf(String(m.complexId || "")) > -1)
    .map(m => String(m.id));
}
function cxMgrOwnsMosqueMgr(u) {
  if (!u || !isMosqueMgr(u.role)) return false;
  const me = (STATE && STATE.user) || {};
  const myId = String(me.id || me.uid || "");
  if (myId && (String(u.id) === myId || String(u.uid || "") === myId)) return false;
  const mine = cxMgrMosqueIds();
  if (!mine.length) return false;
  const theirs = [];
  if (u.mosqueId) theirs.push(String(u.mosqueId));
  (Array.isArray(u.mosqueIds) ? u.mosqueIds : []).forEach(x => theirs.push(String(x)));
  (userScopeIds(u)).forEach(k => {
    const p = String(k).split(":");
    if (p[0] === "mosque" && p[1]) theirs.push(String(p[1]));
  });
  return theirs.some(x => mine.indexOf(x) > -1);
}

function adminSupervisors() {
  /* الفترةُ المعروضةُ تحصر القائمة إن كانت فترةً تبدأ خالية */
  let list = trmSupsIn(cur("users").filter(u => isMgrRole(u.role)));
  /* ومديرُ المجمّع لا يرى إلّا مدراءَ مساجد مجمّعِه */
  const _r = meUser().role || "";
  if (isComplexMgr(_r)) list = list.filter(cxMgrOwnsMosqueMgr);
  return personTable({
    list, title: "المشرفين / ات", showCount: true,
    toolbar: "add", addLabel: "إضافة مشرف", addAction: "modal-user",
    searchHint: "إبحث عن مشرف", actionsPanel: true,
    /* النقرُ على الصفّ يفتح بطاقةَ الحساب — كانت الصفحةُ بلا مدخلٍ إلى
       التفاصيل أصلاً، فلا بطاقةَ ولا تعديلَ إلا من صفحةِ المستخدمين. */
    rowPanel: "panel-user",
    empty: "المشرف هو مستخدم دوره «مشرف». أضِفه من صفحة المستخدمون والحسابات.",
    cols: [ colPhoto(), colName(), colState(),
      { h: "عدد الطلاب/ات", cell: p2 => `<td class="pt-num">${cur("students").filter(st => String(st.supervisorId) === String(p2.id)).length}</td>` },
      { h: "عدد الحلقات",  cell: p2 => `<td class="pt-num">${cur("circles").filter(c => String(c.supervisorId) === String(p2.id)).length}</td>` },
      { h: "الجنس", cell: p2 => `<td>${esc(p2.gender || "ذكر")}</td>` },
      colPhone()
    ]
  });
}

const SOON_TITLES = {
  "admissions": "القبول والتسجيل", "library": "مكتبة الخطط والمناهج", "points": "النقاط والتحفيز",
  "payroll": "مسيّرات الرواتب", "proc-edu": "الإجراءات التعليمية",
  "proc-adm": "الإجراءات الإدارية", "proc-report": "كفاءة معالجة الإجراءات",
  "audit": "سجل العمليات", "outbox": "رسائل أولياء الأمور",
  /* شاشاتٌ في قائمة المنشأة لم تُبنَ بعد — الاسمُ يظهر في صفحة «قريباً»
     بدل «صفحة جديدة»، فيعرف الناظرُ أيَّ شاشةٍ طلب. */
  "pts-students": "تقرير نقاط الطلاب / ات",
  "pts-student":  "تقرير نقاط طالب / ة",
  "pts-redeem":   "الاستبدال من المتجر",
  "pts-settings": "إعدادات النقاط",
  "bulk-plans":   "تعديل خطط التسميع",
  "bulk-levels":  "تعديل المستويات",
  "bulk-move":      "نقل الطلاب",
  "bulk-movelevel": "تعديل البرامج والمستويات",
  "exams-home": "الاختبارات — لوحة التحكم",
  "exams-record": "رصد الاختبارات",
  "exams-sheet": "كشف اختبارات الطلاب / ات",
  "exams-log": "سجل اختبارات الطلاب / ات",
  "exams-rewards": "كشوف المكافآت",
  "exams-settings": "إعدادات الاختبارات",
  "move-students": "نقل الطلاب",
  "move-circles": "نقل الحلقات",
  "move-requests": "طلبات إضافة مستخدم",
  "reg-multi": "تسجيل الطلاب المتعدد",
  "reg-excel": "تسجيل الطلاب من ملف اكسل",
  "reg-links": "روابط تسجيل الطلاب",
  "duty-home": "إدارة الدوام — لوحة التحكم",
  "duty-settings": "إعدادات الدوام",
  "duty-report": "تقرير الدوام",
  "duty-staff": "تقرير الموظفين",
  "duty-staff-one": "تقرير الموظف"
};

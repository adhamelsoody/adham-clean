/* =========================================================================
   ذات القرآنية — إدارة الدوام وتقاريره
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================================
   إدارة الدوام — لوحة التحكم
   كل أيقونة زر فعلي يفتح قائمة الموظفين ضمن حالتها.
   ========================================================================= */
const DTY = { unit: "" };

const DTY_STATES = [
  { k: "full",    h: "حضور مكتمل",     bg: "#e7fbfc", c: "#1a999d" },
  { k: "noout",   h: "لم يسجل انصراف", bg: "#f3f6f6", c: "#6d7d7e" },
  { k: "late",    h: "تأخر",           bg: "#faeffc", c: "#a318d2" },
  { k: "early",   h: "خروج مبكر",      bg: "#fbf4e8", c: "#e98a1d" },
  { k: "excused", h: "غياب بعذر",      bg: "#fbf1ee", c: "#dc491d" },
  { k: "absent",  h: "غياب",           bg: "#fbebeb", c: "#ce1616" }
];

const DTY_ICONS = {
  full:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.6 2.6L16.4 9"/></svg>',
  noout:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5L21.5 20H2.5z"/><path d="M12 9.6v4.2M12 17h.01"/></svg>',
  late:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.8v3.7l2.4 1.6M9 2.5h6M12 2.5V6"/></svg>',
  early:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a1.5 1.5 0 00-1.5 1.5v15A1.5 1.5 0 006 21h8"/><path d="M17.5 8.5L21 12l-3.5 3.5M21 12h-9"/></svg>',
  excused:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="1.6"/><path d="M9 2.6h6v3H9zM8.6 11h6.8M8.6 15h4.4"/></svg>',
  absent:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>',
  units:'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.6 6.4l8.4 6 8.4-6"/></svg>',
  staff:'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.6 20v-1.2c0-2.7 2.9-4.6 6.4-4.6s6.4 1.9 6.4 4.6V20"/><circle cx="17.6" cy="8.6" r="2.4"/><path d="M17 14.4c2.6.3 4.4 1.9 4.4 4V20"/></svg>',
  req:'<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="1.6"/><path d="M9 2.6h6v3H9zM8.6 11h6.8M8.6 15h4.4"/></svg>',
  pin:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 17V7H7M17 7L6 18"/></svg>',
  back:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>'
};

function dtyUnits() { return cur("dutyTypes"); }
function dtyStaff() {
  const all = cur("teachers");
  if (!DTY.unit) return all;
  return all.filter(t => String(t.unitId || t.mosqueId || t.complexId) === String(DTY.unit));
}
/* (٧٥٤) سجلُّ حضور الموظف اليوم، وموظفو حالةٍ منه — المصدرُ الواحد للعدّ وللقائمة */
function dtyTodayRec() {
  const today = todayISO();
  const att = (cur("attendance") || []).filter(a => a.date === today && a.staffId);
  return id => att.find(a => String(a.staffId) === String(id));
}
function dtyStaffIn(k, rec) {
  rec = rec || dtyTodayRec();
  return dtyStaff().filter(t => {
    const a = rec(t.id);
    if (k === "absent")  return !a || a.status === "غائب";
    if (!a) return false;
    if (k === "excused") return a.status === "مستأذن";
    if (k === "late")    return a.status === "متأخر";
    if (k === "early")   return !!a.early;
    if (k === "noout")   return !!a.in && !a.out;
    if (k === "full")    return !!a.in && !!a.out && a.status === "حاضر" && !a.early;
    return false;
  });
}
/* توزيع الموظفين على الحالات من سجل الحضور اليوم */
function dtyCount(k) { return dtyStaffIn(k).length; }
/* المتواجد الآن = سجّل حضوره ولم يسجّل انصرافه بعد */
function dtyPresent() {
  const today = todayISO();
  const att = (cur("attendance") || []).filter(a => a.date === today && a.staffId);
  return dtyStaff().filter(t => {
    const a = att.find(x => String(x.staffId) === String(t.id));
    return a && a.in && !a.out;
  }).length;
}
const dtyRequests = () => (cur("userRequests") || []).filter(r => (r.status || "pending") === "pending").length
  + selfSignupRequests().length;

window.dtyUnit = function (v) { DTY.unit = v; mount(); };
window.dtyGo = function (page) {
  const map = { report: "duty-report", staff: "duty-staff", one: "duty-staff-one", req: "move-requests" };
  const target = map[page];
  /* مسارٌ مطلق كنظائره: الاسمُ النسبيّ يُحلّ بالنسبة إلى عنوان الصفحة */
  if (target) { location.href = "/admin/soon.html?p=" + target; }
};
window.dtyState = function (k) {
  const st = DTY_STATES.find(x => x.k === k) || {};
  const rec = dtyTodayRec();
  const list = dtyStaffIn(k, rec);
  openModal(st.h || "", list.length + " موظف",
    list.length ? `<div class="pt-scroll"><table class="ptable"><thead><tr>
        <th>الاسم</th><th>الحضور</th><th>الانصراف</th></tr></thead>
      <tbody>${list.map(t => { const a = rec(t.id) || {};
        return `<tr><td class="pt-name">${esc(t.name || "—")}</td>
          <td class="pt-num">${esc(a.in || "—")}</td><td class="pt-num">${esc(a.out || "—")}</td></tr>`;
      }).join("")}</tbody></table></div>`
    : `<div class="qg-empty">لا يوجد موظفون ضمن هذه الحالة اليوم</div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

function dtyMini(label, val, total, icon, target) {
  const pct = total ? Math.round(val * 100 / total) : 0;
  return `<div class="dty-mini">
    <div class="dty-mini-top">
      <button type="button" class="dty-mini-ico" onclick="window.dtyGo('${target}')" title="${esc(label)}">${DTY_ICONS[icon]}</button>
      <div class="dty-mini-txt"><strong>${esc(label)}</strong><span>${val} / ${total}</span></div>
    </div>
    <div class="dty-bar"><i style="width:${pct}%"></i></div>
    <button type="button" class="dty-more" onclick="window.dtyGo('${target}')">${DTY_ICONS.back}<span>التفاصيل</span></button>
  </div>`;
}

function adminDutyHome() {
  const units = dtyUnits();
  const staff = dtyStaff();
  const reqs = dtyRequests();
  const present = dtyPresent();
  const CH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';

  /* دوامُ الموظفين مستثنى من التحويل الهجريّ بطلب الإدارة */
  return `<div class="page" data-greg="1">
    ${pageHead("لوحة تحكم إدارة الدوام", "",
      `<button type="button" class="btn btn-primary dty-set-btn" onclick="location.href='/admin/soon.html?p=duty-settings'">${ic("settings", 16)} الإعدادات</button>` + backArrow())}

    <div class="card dty-head">
      <div class="lg-pick">
        <label>الوحدات (${units.length})</label>
        <div class="lg-sel"><select onchange="window.dtyUnit(this.value)">
          <option value="">إختر</option>
          ${units.map(u => `<option value="${u.id}"${String(u.id) === DTY.unit ? " selected" : ""}>${esc(u.name || "—")}</option>`).join("")}
        </select>${CH}</div>
      </div>
    </div>

    <div class="dty-top">
      ${dtyMini("وحدات الدوام", units.length, units.length, "units", "report")}
      ${dtyMini("الموظفين", staff.length, staff.length, "staff", "staff")}
      <div class="dty-req">
        <button type="button" class="dty-req-ico" onclick="window.dtyGo('req')" title="طلبات جديدة">${DTY_ICONS.req}</button>
        <strong>طلبات جديدة (${reqs})</strong>
        <button type="button" class="dty-more light" onclick="window.dtyGo('req')">${DTY_ICONS.back}<span>عرض الطلبات</span></button>
      </div>
    </div>

    <div class="dty-grid">
      <section class="card dty-states">
        <div class="dty-title">حالات الحضور و الانصراف</div>
        <div class="dty-cards">${DTY_STATES.map(st => {
          const n = dtyCount(st.k);
          return `<div class="dty-state" style="--sb:${st.bg};--sc:${st.c}">
            <button type="button" class="dty-state-ico" onclick="window.dtyState('${st.k}')" title="${esc(st.h)}">${DTY_ICONS[st.k]}</button>
            <span class="dty-state-lab">${esc(st.h)}</span>
            <span class="dty-state-n"><b>${n}</b> موظف</span>
            <button type="button" class="dty-pin" onclick="window.dtyState('${st.k}')" aria-label="عرض">${DTY_ICONS.pin}</button>
          </div>`;
        }).join("")}</div>
      </section>

      <section class="card dty-now">
        <div class="dty-title">المتواجدون الآن
          <button type="button" class="dty-pin" onclick="window.dtyState('full')" aria-label="عرض">${DTY_ICONS.pin}</button>
        </div>
        <div class="dty-now-num"><b>${present}</b> / ${staff.length}</div>
        <div class="dty-now-lab">موظف متواجد الآن</div>
      </section>
    </div>
  </div>`;
}


/* =========================================================================
   إعداداتُ الدوام على نطاق المسجد
   -------------------------------------------------------------------------
   «زرُّ الإعدادات في الصفحة الرئيسية لإدارة الدوام: نطاقُ المسجد فلا يحضّر
   المعلّمُ نفسَه إلّا داخله · بصمةٌ لئلّا يحضّره غيرُه · التحضيرُ في أيّامه
   المحدَّدة فقط · التأخيرُ بعد ١٠ دقائق · وكم يُخصم من راتبه عليه».

   أين تُحفظ:
     • إعداداتُ المسجد في سجلّه: mosques/{id}.dutyCfg — يكتبها مديرُه عبر
       persistSet كما يكتب بقيّةَ سجلّ مسجده، ويقرؤها المعلّمُ مع مسجده.
     • أيّامُ دوام المعلّم وبصمتُه المعتمدة في سجلّه: teachers/{id}.dutyDays
       و teachers/{id}.bioCred — يكتبهما المدير، ولا يكتبهما المعلّم.
     • وما يكتبه المعلّمُ سجلُّ حضوره وحده (attendance) كما كان، ومعه
       موقعُه ونتيجةُ البصمة والتأخيرُ والخصم.

   البصمة: WebAuthn — قفلُ الجهاز البيومتريّ (الوجه أو الإصبع) بطلب
   userVerification: "required". أوّلُ تحضيرٍ يُنشئ مفتاحَ الجهاز ويُرسله
   مع السجلّ، ولا يُعتمد حتى يعتمده المدير من هذه الشاشة؛ ثمّ لا يُقبل
   تحضيرٌ إلّا من ذلك الجهاز بعد التحقّق الحيويّ.
   ========================================================================= */
const DCFG_DEF = { geoOn: false, lat: "", lng: "", radius: 100,
                   faceOn: false, daysOn: false, lateAfter: 10,
                   dedAmount: 0, dedMode: "perLate" };
const DCFG_MODES = [["perLate", "عن كلّ مرّة تأخير"], ["perMin", "عن كلّ دقيقة تأخير بعد السماح"]];

function dcfgOf(m) { return Object.assign({}, DCFG_DEF, (m && m.dutyCfg) || {}); }
function dcfgMosques() { return (cur("mosques") || []).filter(m => m && m.status !== "متوقف"); }
function dcfgMosqueId() {
  const ms = dcfgMosques();
  const pick = String(STATE.dcfgMosque || "");
  if (pick && ms.some(m => String(m.id) === pick)) return pick;
  const own = String(meUser().mosqueId || "");
  if (own && ms.some(m => String(m.id) === own)) return own;
  return ms[0] ? String(ms[0].id) : "";
}
function dcfgTeachers(mqId) {
  return (cur("teachers") || []).filter(t => t && t.active !== false && t.status !== "متوقف" &&
    !(isStaffManager(t)) &&
    (!mqId || String(t.mosqueId || "") === String(mqId) ||
     (cur("circles") || []).some(c => c && String(c.mosqueId || "") === String(mqId) &&
       String(c.teacherId || "") === String(t.id))));
}
/* أيّامُ المعلّم: ما حُدّد له، وإلّا أيّامُ حلقاته */
function dcfgTeacherDays(t) {
  if (t && Array.isArray(t.dutyDays) && t.dutyDays.length) return daysToArray(t.dutyDays);
  const set = new Set();
  (cur("circles") || []).forEach(c => {
    if (c && t && String(c.teacherId || "") === String(t.id)) daysToArray(c.days).forEach(d => set.add(d));
  });
  return WEEK_DAYS.filter(d => set.has(d));
}
/* آخرُ بصمةٍ أرسلها جهازُ المعلّم ولم تُعتمد بعد */
function dcfgPendingBio(t) {
  const recs = (DB.attendance || []).filter(a => a && a.staffId && String(a.staffId) === String(t.id) && a.bioCredNew)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const r = recs[0];
  if (!r) return null;
  if (t.bioCred && String(t.bioCred.id) === String(r.bioCredNew)) return null;
  return r;
}

function adminDutySettings() {
  const ms = dcfgMosques();
  const mqId = dcfgMosqueId();
  const m = ms.find(x => String(x.id) === mqId);
  if (!m) return `<div class="page">${pageHead("إعدادات الدوام", "", backArrow())}
    <div class="card">${emptyState("لا مسجد", "لا مسجدَ في نطاقك لضبط دوامه.")}</div></div>`;
  const c = dcfgOf(m);
  const ts = dcfgTeachers(mqId);
  const sw = (id, on) => `<label class="switch"><input type="checkbox" id="${id}" ${on ? "checked" : ""}
      onchange="window.dcfgPaint()"><span class="slider"></span></label>`;
  const bioRow = t => {
    const p = dcfgPendingBio(t);
    const st = t.bioCred ? `<span class="dcfg-tag ok">${ic("checkCircle", 14)} معتمدة</span>`
      : p ? `<span class="dcfg-tag wait">${ic("clock", 14)} بانتظار اعتمادك</span>`
      : `<span class="dcfg-tag none">لم تُسجَّل بعد</span>`;
    const act = p ? `<button type="button" class="btn btn-primary btn-sm" onclick="window.dcfgBioOk('${jsAttr(t.id)}')">اعتماد</button>` : "";
    const rst = (t.bioCred || p) ? `<button type="button" class="btn btn-ghost btn-sm" onclick="window.dcfgBioReset('${jsAttr(t.id)}')">إعادة التسجيل</button>` : "";
    return `<div class="dcfg-bio"><b>${esc(t.name || "—")}</b>${st}<span class="dcfg-bio-a">${act}${rst}</span></div>`;
  };
  const dayRow = t => {
    const on = dcfgTeacherDays(t);
    return `<div class="dcfg-dayrow" data-tid="${esc(String(t.id))}"><b>${esc(t.name || "—")}</b>
      <div class="dcfg-days">${WEEK_DAYS.map(d => `<button type="button" class="chip${on.indexOf(d) > -1 ? " day-on" : ""}"
        data-day="${esc(d)}" onclick="this.classList.toggle('day-on')">${esc(d)}</button>`).join("")}</div></div>`;
  };
  const map = (c.lat && c.lng) ? `<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener"
      href="https://www.google.com/maps?q=${esc(String(c.lat))},${esc(String(c.lng))}">${ic("eye", 15)} عرض على الخريطة</a>` : "";
  return `<div class="page dcfg" data-greg="1">
    ${pageHead("إعدادات الدوام", "تُطبَّق على تحضير المعلّمين لأنفسهم في هذا المسجد", backArrow())}
    ${ms.length > 1 ? `<div class="reg-mq"><label>المسجد</label><select onchange="STATE.dcfgMosque=this.value; mount();">
      ${ms.map(x => `<option value="${esc(String(x.id))}" ${String(x.id) === mqId ? "selected" : ""}>${esc(x.name || "—")}</option>`).join("")}</select></div>` : ""}

    <section class="card dcfg-sec">
      <div class="dcfg-h"><span class="dcfg-ico">${ic("target", 20)}</span>
        <div><h3>نطاق المسجد</h3><p>لا يُقبل تحضيرُ المعلّم لنفسه إلّا وهو داخل هذا النطاق</p></div>${sw("dcGeo", c.geoOn)}</div>
      <div class="dcfg-body${c.geoOn ? " on" : ""}" data-for="dcGeo">
        <div class="dcfg-grid">
          <div class="field"><label>خطّ العرض</label><input id="dcLat" dir="ltr" inputmode="decimal" value="${esc(String(c.lat || ""))}" placeholder="24.7136"></div>
          <div class="field"><label>خطّ الطول</label><input id="dcLng" dir="ltr" inputmode="decimal" value="${esc(String(c.lng || ""))}" placeholder="46.6753"></div>
          <div class="field"><label>نصفُ قطر النطاق (متر)</label><input id="dcRad" type="number" min="20" max="5000" dir="ltr" value="${esc(String(c.radius || 100))}"></div>
        </div>
        <div class="dcfg-acts">
          <button type="button" class="btn btn-primary btn-sm" onclick="window.dcfgHere()">${ic("target", 15)} موقعي الحالي هو موقع المسجد</button>
          ${map}
          <span class="muted" id="dcGeoMsg">افتح هذه الشاشة وأنت في المسجد ثمّ اضغط الزرّ</span>
        </div>
      </div>
    </section>

    <section class="card dcfg-sec">
      <div class="dcfg-h"><span class="dcfg-ico">${ic("shield", 20)}</span>
        <div><h3>بصمة المعلّم</h3><p>يتحقّق الجهازُ من وجه المعلّم أو إصبعه قبل التحضير، فلا يحضّره غيرُه</p></div>${sw("dcFace", c.faceOn)}</div>
      <div class="dcfg-body${c.faceOn ? " on" : ""}" data-for="dcFace">
        ${noteCard("أوّلُ تحضيرٍ للمعلّم يسجّل بصمةَ جهازه وتظهر هنا «بانتظار اعتمادك». بعد الاعتماد لا يُقبل تحضيرُه إلّا من ذلك الجهاز وبعد التحقّق من وجهه أو إصبعه. إن غيّر جهازَه فاضغط «إعادة التسجيل».")}
        <div class="dcfg-bios">${ts.length ? ts.map(bioRow).join("") : `<div class="muted">لا معلّمين في هذا المسجد</div>`}</div>
      </div>
    </section>

    <section class="card dcfg-sec">
      <div class="dcfg-h"><span class="dcfg-ico">${ic("calendar", 20)}</span>
        <div><h3>أيّام الدوام</h3><p>لا يُقبل التحضيرُ إلّا في الأيّام المحدَّدة لكلّ معلّم</p></div>${sw("dcDays", c.daysOn)}</div>
      <div class="dcfg-body${c.daysOn ? " on" : ""}" data-for="dcDays">
        <div class="muted" style="margin-bottom:8px">المضاءُ أوّلاً أيّامُ حلقاته — عدّلها لكلّ معلّم</div>
        ${ts.length ? ts.map(dayRow).join("") : `<div class="muted">لا معلّمين في هذا المسجد</div>`}
      </div>
    </section>

    <section class="card dcfg-sec">
      <div class="dcfg-h"><span class="dcfg-ico">${ic("clock", 20)}</span>
        <div><h3>التأخير والخصم</h3><p>يُحسب التأخيرُ من وقت بداية حلقته</p></div></div>
      <div class="dcfg-body on">
        <div class="dcfg-grid">
          <div class="field"><label>يُحسب متأخّراً بعد (دقيقة)</label>
            <input id="dcLate" type="number" min="0" max="120" dir="ltr" value="${esc(String(c.lateAfter))}"></div>
          <div class="field"><label>قيمة الخصم من الراتب</label>
            <input id="dcDed" type="number" min="0" step="0.5" dir="ltr" value="${esc(String(c.dedAmount || 0))}"></div>
          <div class="field"><label>تُخصم</label><select id="dcMode">
            ${DCFG_MODES.map(([v, t]) => `<option value="${v}" ${c.dedMode === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
        </div>
        <div class="muted">صفرٌ يعني: لا خصمَ من هذه الشاشة، ويبقى حسابُ مسيّر الرواتب كما كان.</div>
      </div>
    </section>

    <div class="reg-foot"><button type="button" class="btn btn-primary" id="dcSave" onclick="window.dcfgSave()">${ic("check", 16)} حفظ الإعدادات</button></div>
  </div>`;
}

window.dcfgPaint = function () {
  document.querySelectorAll(".dcfg-body[data-for]").forEach(b => {
    const s = document.getElementById(b.dataset.for);
    b.classList.toggle("on", !!(s && s.checked));
  });
};

window.dcfgHere = function () {
  const msg = document.getElementById("dcGeoMsg");
  if (!navigator.geolocation) { showToast("المتصفّح لا يتيح الموقع", "warn"); return; }
  if (msg) msg.textContent = "جارٍ تحديد الموقع…";
  navigator.geolocation.getCurrentPosition(function (p) {
    const la = document.getElementById("dcLat"), ln = document.getElementById("dcLng");
    if (la) la.value = p.coords.latitude.toFixed(6);
    if (ln) ln.value = p.coords.longitude.toFixed(6);
    if (msg) msg.textContent = "حُدّد الموقع بدقّة " + toArabicDigits(Math.round(p.coords.accuracy)) + " متر — اضغط «حفظ الإعدادات»";
  }, function (e) {
    if (msg) msg.textContent = "تعذّر تحديد الموقع — اسمح للمتصفّح بالوصول إلى موقعك";
    showToast("تعذّر تحديد الموقع", "warn");
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
};

window.dcfgSave = function () {
  const m = dcfgMosques().find(x => String(x.id) === dcfgMosqueId());
  if (!m) return;
  const g = id => (document.getElementById(id) || {}).value;
  const on = id => !!(document.getElementById(id) || {}).checked;
  const lat = String(g("dcLat") || "").trim(), lng = String(g("dcLng") || "").trim();
  const cfg = {
    geoOn: on("dcGeo"), lat, lng, radius: Math.max(20, Number(g("dcRad")) || 100),
    faceOn: on("dcFace"), daysOn: on("dcDays"),
    lateAfter: Math.max(0, Number(g("dcLate")) || 0),
    dedAmount: Math.max(0, Number(g("dcDed")) || 0),
    dedMode: g("dcMode") === "perMin" ? "perMin" : "perLate"
  };
  if (cfg.geoOn && !(isFinite(Number(lat)) && isFinite(Number(lng)) && lat && lng &&
      Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180)) {
    showToast("حدّد موقع المسجد أوّلاً — اضغط «موقعي الحالي هو موقع المسجد»", "warn"); return;
  }
  const jobs = [];
  m.dutyCfg = cfg;
  jobs.push(Promise.resolve(persistSet("mosques", m)));
  /* أيّامُ كلّ معلّمٍ تُكتب إن تغيّرت وحدَها */
  document.querySelectorAll(".dcfg-dayrow").forEach(row => {
    const t = (DB.teachers || []).find(x => String(x.id) === String(row.dataset.tid));
    if (!t) return;
    const days = [].map.call(row.querySelectorAll(".chip.day-on"), b => b.dataset.day);
    const now = JSON.stringify(days);
    const saved = Array.isArray(t.dutyDays) ? JSON.stringify(daysToArray(t.dutyDays)) : null;
    if (saved === now) return;
    /* لم يُحدَّد له شيءٌ ولم تتغيّر أيّامُ حلقاته المعروضة: لا كتابة */
    if (saved === null && now === JSON.stringify(dcfgTeacherDays(t))) return;
    t.dutyDays = days;
    jobs.push(Promise.resolve(persistSet("teachers", t)));
  });
  const b = document.getElementById("dcSave");
  if (b) { b.disabled = true; b.textContent = "جارٍ الحفظ…"; }
  Promise.all(jobs).then(r => {
    const bad = r.filter(x => x === false).length;
    showToast(bad ? "لم يُحفظ " + toArabicDigits(bad) + " — تحقّق من الاتصال" : "حُفظت إعدادات الدوام", bad ? "warn" : "success");
    mount();
  });
};

window.dcfgBioOk = function (tid) {
  const t = (DB.teachers || []).find(x => String(x.id) === String(tid));
  const p = t && dcfgPendingBio(t);
  if (!p) return;
  const u = (STATE && STATE.user) || {};
  /* (٥٠٢) «اعتُمدت» بعد قبول الخادم — وإن رُفض تعود البصمةُ كما كانت */
  const _had = Object.prototype.hasOwnProperty.call(t, "bioCred"), _prev = t.bioCred;
  t.bioCred = { id: String(p.bioCredNew), ts: Date.now(), by: u.name || "" };
  Promise.resolve(persistSet("teachers", t)).then(ok => {
    if (ok === false) { if (_had) t.bioCred = _prev; else delete t.bioCred; mount(); return; }
    showToast("اعتُمدت بصمة " + (t.name || ""), "success"); mount(); });
};
window.dcfgBioReset = function (tid) {
  const t = (DB.teachers || []).find(x => String(x.id) === String(tid));
  if (!t) return;
  openModal("إعادة تسجيل البصمة", t.name || "",
    noteCard("تُلغى البصمةُ المعتمدة، وأوّلُ تحضيرٍ تالٍ للمعلّم يسجّل بصمةَ جهازه من جديد وينتظر اعتمادك."),
    `<button class="btn btn-danger" id="dcfgRst">إلغاء البصمة</button>
     <button class="btn btn-ghost" data-action="close-modal">رجوع</button>`);
  const b = document.getElementById("dcfgRst");
  if (b) b.onclick = function () {
    /* (٥٠٣) «أُلغيت» بعد قبول الخادم — وإن رُفض تعود البصمةُ كما كانت */
    const _hc = Object.prototype.hasOwnProperty.call(t, "bioCred"), _pc = t.bioCred;
    const _hr = Object.prototype.hasOwnProperty.call(t, "bioReset"), _pr = t.bioReset;
    delete t.bioCred;
    t.bioReset = Date.now();
    Promise.resolve(persistSet("teachers", t)).then(ok => {
      if (ok === false) {
        if (_hc) t.bioCred = _pc; if (_hr) t.bioReset = _pr; else delete t.bioReset;
        mount(); return;
      }
      closeModal(); showToast("أُلغيت البصمة", "success"); mount(); });
  };
};

/* ---------- عند تحضير المعلّم نفسَه ---------- */
function dcfgDist(a1, o1, a2, o2) {
  const R = 6371000, r = x => x * Math.PI / 180;
  const dA = r(a2 - a1), dO = r(o2 - o1);
  const h = Math.sin(dA / 2) ** 2 + Math.cos(r(a1)) * Math.cos(r(a2)) * Math.sin(dO / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
function dcfgB64(buf) {
  const a = new Uint8Array(buf); let s = "";
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function dcfgUnB64(s) {
  const t = String(s).replace(/-/g, "+").replace(/_/g, "/");
  const b = atob(t + "===".slice((t.length + 3) % 4));
  const a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
}
function dcfgRand() { const a = new Uint8Array(32); crypto.getRandomValues(a); return a; }

/* بصمةُ الجهاز: تحقّقٌ بمفتاحٍ معتمد، أو تسجيلُ مفتاحٍ جديدٍ ينتظر الاعتماد */
function dcfgBio(t) {
  if (!window.PublicKeyCredential || !navigator.credentials) {
    return Promise.reject(new Error("جهازك أو متصفّحك لا يدعم البصمة — استعمل هاتفاً يدعم بصمة الوجه أو الإصبع"));
  }
  const rpId = location.hostname;
  if (t.bioCred && t.bioCred.id) {
    return navigator.credentials.get({ publicKey: {
      challenge: dcfgRand(), rpId, timeout: 60000, userVerification: "required",
      allowCredentials: [{ type: "public-key", id: dcfgUnB64(t.bioCred.id) }] } })
      .then(cr => {
        if (!cr || dcfgB64(cr.rawId) !== String(t.bioCred.id)) throw new Error("البصمة لا تطابق جهازك المعتمد");
        const ad = new Uint8Array(cr.response.authenticatorData || new ArrayBuffer(0));
        if (ad.length > 32 && !(ad[32] & 0x04)) throw new Error("لم يتحقّق الجهازُ من هويّتك");
        return { bio: "verified" };
      });
  }
  const te = new TextEncoder();
  return navigator.credentials.create({ publicKey: {
    challenge: dcfgRand(), rp: { name: "ذات القرآنية", id: rpId },
    user: { id: te.encode(String(t.id)).slice(0, 64), name: String(t.name || t.id), displayName: String(t.name || "معلّم") },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
    timeout: 60000, attestation: "none" } })
    .then(cr => ({ bio: "enroll", bioCredNew: dcfgB64(cr.rawId) }));
}

function dcfgGeo(c) {
  return new Promise(function (res, rej) {
    if (!navigator.geolocation) { rej(new Error("المتصفّح لا يتيح تحديد موقعك")); return; }
    navigator.geolocation.getCurrentPosition(function (p) {
      const d = dcfgDist(Number(c.lat), Number(c.lng), p.coords.latitude, p.coords.longitude);
      const geo = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6),
                    acc: Math.round(p.coords.accuracy), dist: Math.round(d) };
      if (d > Number(c.radius || 100)) {
        rej(new Error("أنت خارج نطاق المسجد — تبعد " + toArabicDigits(Math.round(d)) + " متراً والنطاقُ " +
          toArabicDigits(Number(c.radius || 100)) + " متراً"));
        return;
      }
      res(geo);
    }, function () { rej(new Error("تعذّر تحديد موقعك — اسمح للمتصفّح بالوصول إلى الموقع ثمّ أعد المحاولة")); },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  });
}

/* التأخيرُ والخصمُ من بداية الحلقة */
function dcfgLate(c, circle, dateISO, hhmm) {
  const start = circleStartAt(circle, dateISO);
  const s = hhmmToMin(start), n = hhmmToMin(hhmm);
  if (s == null || n == null) return { lateMin: 0, late: false, deduction: 0, start: start || "" };
  const lateMin = Math.max(0, n - s);
  const late = lateMin > (Number(c.lateAfter) || 0);
  let deduction = 0;
  if (late && Number(c.dedAmount) > 0) {
    deduction = c.dedMode === "perMin"
      ? (lateMin - (Number(c.lateAfter) || 0)) * Number(c.dedAmount)
      : Number(c.dedAmount);
  }
  return { lateMin: late ? lateMin : 0, late, deduction: Math.round(deduction * 100) / 100, start: start || "" };
}

/* الفحوصُ قبل الكتابة — تُرجع ما يُضاف إلى السجلّ، أو ترفض بسببٍ مقروء */
function dcfgCheck(circle) {
  const t = myTeacherRecord();
  const mqId = String((circle && circle.mosqueId) || (t && t.mosqueId) || "");
  const m = (DB.mosques || []).find(x => String(x.id) === mqId);
  if (!m || !m.dutyCfg) return Promise.resolve(null);       /* لا إعدادات: كما كان */
  const c = dcfgOf(m);
  const today = todayISO();
  if (c.daysOn && t) {
    const days = dcfgTeacherDays(t);
    const dn = dayNameOf(today);
    if (days.length && dn && days.indexOf(dn) < 0) {
      return Promise.reject(new Error("اليوم (" + dn + ") ليس من أيّام دوامك: " + days.join("، ")));
    }
  }
  const extra = { dutyMosqueId: mqId };
  let p = Promise.resolve();
  if (c.geoOn && c.lat && c.lng) p = p.then(() => dcfgGeo(c)).then(g => { extra.geo = g; extra.kind = "geo"; });
  if (c.faceOn) p = p.then(() => {
    if (!t) throw new Error("حسابك غير مرتبط بسجلّ معلّم — راجع الإدارة");
    return dcfgBio(t);
  }).then(b => { Object.assign(extra, b); if (!extra.kind) extra.kind = "bio"; });
  return p.then(() => {
    const L = dcfgLate(c, circle, today, nowHHMM());
    extra.inTime = nowHHMM();
    extra.lateMin = L.lateMin;
    extra.lateAfter = Number(c.lateAfter) || 0;
    extra.circleStart = L.start;
    extra.status = L.late ? "متأخر" : "حاضر";
    if (Number(c.dedAmount) > 0) extra.dutyDeduct = L.deduction;
    return extra;
  });
}

/* =========================================================================
   تقرير الدوام — حضور الموظفين لكل منشأة عبر الأيام
   ========================================================================= */
const DRP = { tab: "fac", unit: "", range: "day" };

const DRP_LEGEND = [
  { k: "geo",    h: "الموقع الجغرافي", c: "#178d91" },
  { k: "bio",    h: "السمات الحيوية",  c: "#128c90" },
  { k: "flex",   h: "حضور مرن",        c: "#15a8ad" },
  { k: "fixed",  h: "حضور ثابت",       c: "#a71114" },
  { k: "notime", h: "بدون تحديد وقت",  c: "#128c90" }
];
const DRP_LEG_ICONS = {
  geo:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-5.7 7-11a7 7 0 10-14 0c0 5.3 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>',
  bio:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4.5 11a7.5 7.5 0 0115 0M7.5 12.5a4.5 4.5 0 019 0v1.5M10.5 13a1.5 1.5 0 013 0v4M7.5 16.5V19M16.5 17v2.5"/></svg>',
  flex:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.4 2"/></svg>',
  fixed:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8.5 3v4M15.5 3v4M9 15l2 2 4-4"/></svg>',
  notime:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="12" r="8"/><path d="M11 7.5V12l3 1.8"/><path d="M17.5 17.5l4 4M21.5 17.5l-4 4"/></svg>'
};

const DRP_DAYS = ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];

function drpDates() {
  const out = [], now = new Date();
  const n = DRP.range === "week" ? 7 : DRP.range === "month" ? 30 : 1;
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    out.push({ iso: isoLocal(d), day: DRP_DAYS[d.getDay()] });
  }
  return out;
}
function drpFacs()  { return cur("complexes").concat(cur("mosques")); }
function drpStaff() {
  const all = cur("teachers");
  if (!DRP.unit) return all;
  return all.filter(t => String(t.unitId || t.mosqueId || t.complexId) === String(DRP.unit));
}
function drpCell(staffId, iso) {
  const a = (cur("attendance") || []).find(x => x.date === iso && String(x.staffId) === String(staffId));
  if (!a) return { t: "—", c: "#9eacad", k: "" };
  if (a.status === "غائب")   return { t: "غياب", c: "#a71114", k: "fixed" };
  if (a.status === "مستأذن") return { t: "بعذر", c: "#e98a1d", k: "fixed" };
  const kind = a.kind || (a.in && a.out ? "fixed" : "flex");
  const lg = DRP_LEGEND.find(x => x.k === kind) || DRP_LEGEND[2];
  return { t: (a.in || "—") + (a.out ? " / " + a.out : ""), c: lg.c, k: kind };
}

window.drpTab   = function (k) { DRP.tab = k; mount(); };
window.drpUnit  = function (v) { DRP.unit = v; mount(); };
window.drpRange = function (r) { DRP.range = r; mount(); };
window.drpPrint = function () {
  if (!drpStaff().length) { showToast("لا يوجد موظفون في هذا النطاق", "warn"); return; }
  window.pdfPrint();
};

function adminDutyReport() {
  const facs = drpFacs(), units = dtyUnits(), staff = drpStaff(), dates = drpDates();
  const fac = facs.find(f => String(f.id) === String(DRP.unit)) || facs[0];
  const CH  = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const CAL = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  const BLD = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 21h17M5 21V5.6A1.6 1.6 0 016.6 4h5.8A1.6 1.6 0 0114 5.6V21M14 10.4h3.4A1.6 1.6 0 0119 12v9M7.6 7.6h3.8M7.6 11h3.8M7.6 14.4h3.8"/></svg>';
  const PDFI= '<svg viewBox="0 0 32 32" width="24" height="24" fill="none"><path d="M7 3.6h11.4L25 10.2V27a1.4 1.4 0 01-1.4 1.4H7A1.4 1.4 0 015.6 27V5A1.4 1.4 0 017 3.6z" fill="#fff" stroke="#d64541" stroke-width="1.7"/><path d="M18.4 3.6V10h6.6" stroke="#d64541" stroke-width="1.7" stroke-linejoin="round"/><rect x="4" y="16.4" width="20" height="8" rx="1.6" fill="#d64541"/><text x="14" y="22.6" font-size="6" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">PDF</text></svg>';

  const today = new Date();
  const pill = (k, h) => `<button class="rep-pill${DRP.range === k ? " on" : ""}" onclick="window.drpRange('${k}')"><span>${esc(h)}</span>${DRP.range === k ? CH : ""}</button>`;

  /* تقريرُ دوام الموظفين مستثنى من التحويل الهجريّ */
  return `<div class="page" data-greg="1">
    ${pageHead("تقرير الدوام", "", backArrow())}

    <div class="xct-tabs drp-tabs">
      <button type="button" class="xct-tab${DRP.tab === "fac" ? " on" : ""}" onclick="window.drpTab('fac')">منشآت</button>
      <button type="button" class="xct-tab${DRP.tab === "teacher" ? " on" : ""}" onclick="window.drpTab('teacher')">المعلم</button>
    </div>

    <div class="rep-filters">
      ${pill("day", DRP_DAYS[today.getDay()] + "، " + (today.getMonth() + 1) + "/" + today.getDate())}
      ${pill("week", "الأسبوع")}
      ${pill("month", "الشهر")}
      ${pill("period", "الفترة")}
      ${pill("year", "السنوات")}
    </div>

    <div class="card drp-unit">
      <div class="lg-pick">
        <label>إختر الوحدة</label>
        <div class="lg-sel"><select onchange="window.drpUnit(this.value)">
          <option value="">إختر</option>
          ${facs.map(f => `<option value="${f.id}"${String(f.id) === DRP.unit ? " selected" : ""}>${esc(f.name || "—")}</option>`).join("")}
          ${units.map(u => `<option value="${u.id}"${String(u.id) === DRP.unit ? " selected" : ""}>${esc(u.name || "—")}</option>`).join("")}
        </select>${CH}</div>
      </div>
    </div>

    <div class="card drp-fac">
      <span class="drp-fac-ico">${BLD}</span>
      <strong>${esc(fac ? fac.name : "لا توجد منشآت")}</strong>
    </div>

    <div class="card drp-report">
      <div class="drp-head">
        <button type="button" class="rep-exp e-pdf" onclick="window.drpPrint()" title="تصدير PDF">${PDFI}</button>
        <strong>تقرير الدوام</strong>
      </div>

      <div class="drp-legend">${DRP_LEGEND.map((l, i) => `
        ${i ? '<span class="drp-sep">|</span>' : ""}
        <span class="drp-leg" style="--lc:${l.c}">${esc(l.h)}${DRP_LEG_ICONS[l.k]}</span>`).join("")}</div>

      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable drp-table">
        <thead><tr><th class="drp-name">${DRP.tab === "teacher" ? "الموظف" : "المعلم"}</th>
          ${dates.map(d => `<th>${esc(d.day)}<span class="drp-date">${esc(d.iso.split("-").reverse().join("-"))}</span></th>`).join("")}
        </tr></thead>
        <tbody>${staff.length ? staff.map(t => `<tr>
          <td class="pt-name drp-name">${esc(t.name || "—")}</td>
          ${dates.map(d => { const c = drpCell(t.id, d.iso);
            return `<td class="drp-cell" style="color:${c.c}">${esc(c.t)}</td>`; }).join("")}
        </tr>`).join("")
        : `<tr><td colspan="${dates.length + 1}" class="rep-empty">
            ${noDataIcon(50)}
            <span>لا توجد بيانات</span></td></tr>`}
        </tbody></table></div></div>
    </div>
  </div>`;
}


/* =========================================================================
   تقرير الموظفين
   ========================================================================= */
const SRP = { unit: "", q: "" };

const SRP_COLS = [
  { k: "name",     h: "الاسم" },
  { k: "username", h: "اسم المستخدم" },
  { k: "nationality", h: "الجنسية" },
  { k: "phone",    h: "رقم الجوال" },
  { k: "email",    h: "البريد الإلكتروني" },
  { k: "gender",   h: "الجنس" },
  { k: "title",    h: "المسمى الوظيفي" }
];

function srpStaff() {
  let list = cur("teachers");
  if (SRP.unit) list = list.filter(t => String(t.unitId || t.mosqueId || t.complexId) === String(SRP.unit));
  return list.map(t => ({
    id: t.id,
    name: t.name || "—",
    username: t.username || t.email || "—",
    nationality: t.nationality || "المملكة العربية السعودية",
    phone: t.phone || "—",
    email: t.email || "—",
    gender: t.gender || "ذكر",
    title: t.title || t.job || "معلم"
  }));
}
function srpRows() {
  const q = SRP.q;
  const list = srpStaff();
  return q ? list.filter(x => String(x.name).indexOf(q) > -1 || String(x.username).indexOf(q) > -1) : list;
}

window.srpUnit   = function (v) { SRP.unit = v; mount(); };
window.srpSearch = function (v) { SRP.q = String(v || "").trim(); mount(); };
window.srpPrint  = function () {
  if (!srpRows().length) { showToast("لا يوجد موظفون في هذا النطاق", "warn"); return; }
  window.pdfPrint();
};
window.srpExport = function () {
  const rows = srpRows();
  if (!rows.length) { showToast("لا توجد بيانات للتصدير", "warn"); return; }
  csvDownload([SRP_COLS.map(c => c.h)].concat(rows.map(r => SRP_COLS.map(c => r[c.k]))), "تقرير-الموظفين-" + todayISO() + ".csv");
  showToast("تم تنزيل الملف", "success");
};

function adminStaffReport() {
  const facs = drpFacs(), units = dtyUnits();
  const all = srpStaff(), rows = srpRows();
  const CH  = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const SR  = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></svg>';
  const PDFI= '<svg viewBox="0 0 32 32" width="24" height="24" fill="none"><path d="M7 3.6h11.4L25 10.2V27a1.4 1.4 0 01-1.4 1.4H7A1.4 1.4 0 015.6 27V5A1.4 1.4 0 017 3.6z" fill="#fff" stroke="#d64541" stroke-width="1.7"/><path d="M18.4 3.6V10h6.6" stroke="#d64541" stroke-width="1.7" stroke-linejoin="round"/><rect x="4" y="16.4" width="20" height="8" rx="1.6" fill="#d64541"/><text x="14" y="22.6" font-size="6" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">PDF</text></svg>';

  /* توزيع الموظفين حسب المسمى الوظيفي */
  const byTitle = statGroup(all, x => x.title, "معلم");
  const cols = ["#4bdee4", "#48c8cc", "#cd6141", "#a318d2", "#1a999d", "#e98a1d"];
  const parts = byTitle.map(([l, v], i) => ({ l, v, c: cols[i % cols.length] }));

  /* تقريرُ دوام الموظفين مستثنى من التحويل الهجريّ */
  return `<div class="page" data-greg="1">
    <div class="ex-head">
      ${pageHead("تقرير الموظفين", "", backArrow())}
      <button type="button" class="rep-exp e-pdf srp-pdf" onclick="window.srpPrint()" title="تصدير PDF">${PDFI}</button>
    </div>

    <div class="card drp-unit">
      <div class="lg-pick">
        <label>إختر الوحدة</label>
        <div class="lg-sel"><select onchange="window.srpUnit(this.value)">
          <option value="">إختر</option>
          ${facs.map(f => `<option value="${f.id}"${String(f.id) === SRP.unit ? " selected" : ""}>${esc(f.name || "—")}</option>`).join("")}
          ${units.map(u => `<option value="${u.id}"${String(u.id) === SRP.unit ? " selected" : ""}>${esc(u.name || "—")}</option>`).join("")}
        </select>${CH}</div>
      </div>
    </div>

    <div class="card srp-chart">
      ${all.length ? sDonut(parts, all.length, 210)
        : `<div class="qg-empty">لا يوجد موظفون لعرض التوزيع</div>`}
    </div>

    <div class="card srp-list">
      <div class="srp-head">
        <div class="sh-search srp-search">${SR}<input value="${esc(SRP.q)}"
          placeholder="إبحث من هنا" onchange="window.srpSearch(this.value)"></div>
        <strong>تفاصيل الموظفين${all.length ? ` (${rows.length})` : ""}</strong>
      </div>

      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable rec-table">
        <thead><tr>${SRP_COLS.map(c => `<th>${esc(c.h)}</th>`).join("")}<th>إجراءات</th></tr></thead>
        <tbody id="srpBody">${rows.length ? rows.map(r => `<tr data-id="${r.id}">
          ${SRP_COLS.map(c => `<td class="${c.k === "name" ? "pt-name" : (c.k === "phone" || c.k === "username") ? "pt-num" : ""}"
            ${c.k === "phone" || c.k === "email" ? 'dir="ltr"' : ""}>${esc(r[c.k])}</td>`).join("")}
          <td class="pt-actions">
            <button class="row-btn" onclick="window.srpExport()" title="تصدير">${ic("download", 14)}</button>
          </td></tr>`).join("")
        : `<tr><td colspan="${SRP_COLS.length + 1}" class="rep-empty">
            ${noDataIcon(50)}
            <span>${SRP.q ? "لا نتائج للبحث" : "لا توجد بيانات"}</span></td></tr>`}
        </tbody></table></div></div>
    </div>
  </div>`;
}


/* =========================================================================
   تقرير الموظف — بطاقة موظف واحد وتفصيل دوامه
   ========================================================================= */
const ORP = { unit: "", staff: "" };

const ORP_FIXED = [
  { k: "wait",    h: "قيد الانتظار",     bg: "#fbdcc8", c: "#d97706", i: "userCheck" },
  { k: "full",    h: "حضور مكتمل",       bg: "#d2f8f9", c: "#149b9f", i: "check" },
  { k: "noout",   h: "لم يسجل انصراف",   bg: "#fdecc8", c: "#d97706", i: "userClock" },
  { k: "late",    h: "تأخر",             bg: "#fdecc8", c: "#e08a1e", i: "clockAlert" },
  { k: "early",   h: "خروج مبكر",        bg: "#fdecc8", c: "#e98a1d", i: "exit" },
  { k: "absent",  h: "غياب",             bg: "#fcd9d9", c: "#dc2626", i: "userX" },
  { k: "excused", h: "غياب بعذر",        bg: "#fbdce8", c: "#db2777", i: "docCheck" },
  { k: "permit",  h: "مستأذن",           bg: "#fbdce8", c: "#db2777", i: "userOut" }
];
const ORP_FLEX = [
  { k: "hours",   h: "عدد الساعات",         bg: "#e4fbfc", c: "#40e2e7", i: "clock" },
  { k: "sess",    h: "عدد الجلسات",         bg: "#d2f8f9", c: "#149b9f", i: "people" },
  { k: "longest", h: "أطول جلسة",           bg: "#fdecc8", c: "#e08a1e", i: "up" },
  { k: "shortest",h: "أقل جلسة",            bg: "#fcd9d9", c: "#dc2626", i: "down" },
  { k: "left",    h: "عدد الساعات المتبقية", bg: "#dbeafe", c: "#3bd0d5", i: "hourglass" }
];

const ORP_ICONS = {
  userCheck:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7.5" r="3.4"/><path d="M2.6 20v-1.3c0-2.8 2.9-4.7 6.4-4.7 1 0 2 .2 2.9.4"/><path d="M15 17.4l1.8 1.8 3.6-3.6"/></svg>',
  check:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.6 2.6L16.4 9"/></svg>',
  userClock:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7.5" r="3.4"/><path d="M2.6 20v-1.3c0-2.8 2.9-4.7 6.4-4.7"/><circle cx="17.4" cy="16.4" r="4.2"/><path d="M17.4 14.4v2.2l1.4.9"/></svg>',
  clockAlert:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="12" r="8"/><path d="M11 7.6V12l2.8 1.8"/><path d="M20.6 9v4M20.6 16.4h.01"/></svg>',
  exit:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a1.5 1.5 0 00-1.5 1.5v15A1.5 1.5 0 006 21h8"/><path d="M17.5 8.5L21 12l-3.5 3.5M21 12h-9"/></svg>',
  userX:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7.5" r="3.4"/><path d="M2.6 20v-1.3c0-2.8 2.9-4.7 6.4-4.7"/><path d="M15.4 15.4l5 5M20.4 15.4l-5 5"/></svg>',
  docCheck:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13.4 3H7a1.6 1.6 0 00-1.6 1.6v14.8A1.6 1.6 0 007 21h10a1.6 1.6 0 001.6-1.6V8.2z"/><path d="M13.4 3v5.2h5.2M9 13.6l1.6 1.6 3.4-3.4"/></svg>',
  userOut:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7.5" r="3.4"/><path d="M2.6 20v-1.3c0-2.8 2.9-4.7 6.4-4.7"/><path d="M14.6 17.6h6M18 15l2.6 2.6L18 20.2"/></svg>',
  clock:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.4 2"/></svg>',
  people:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.6 20v-1.2c0-2.7 2.9-4.6 6.4-4.6s6.4 1.9 6.4 4.6V20"/><circle cx="17.6" cy="8.6" r="2.4"/><path d="M17 14.4c2.6.3 4.4 1.9 4.4 4V20"/></svg>',
  up:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 16.4V8M8.4 11.6L12 8l3.6 3.6"/></svg>',
  down:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.6V16M8.4 12.4L12 16l3.6-3.6"/></svg>',
  hourglass:'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10M7 21h10M8 3v3.5c0 2 4 3.4 4 5.5s-4 3.5-4 5.5V21M16 3v3.5c0 2-4 3.4-4 5.5s4 3.5 4 5.5V21"/></svg>'
};

function orpStaffList() {
  let list = cur("teachers");
  if (ORP.unit) list = list.filter(t => String(t.unitId || t.mosqueId || t.complexId) === String(ORP.unit));
  return list;
}
function orpRecords() {
  if (!ORP.staff) return [];
  return (cur("attendance") || []).filter(a => String(a.staffId) === String(ORP.staff))
    .slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
function orpFixed(k) {
  /* أقسام «الدوام الثابت» تحسب سجلات الدوام الثابت وحده — لا المرن ولا المفتوح */
  return orpFixedList(k).length;
}
function orpMins(a) {
  if (!a.in || !a.out) return 0;
  const p = t => { const x = String(t).split(":"); return (+x[0] || 0) * 60 + (+x[1] || 0); };
  return Math.max(0, p(a.out) - p(a.in));
}
function orpFlex(k, kind) {
  const recs = orpRecords().filter(a => (a.kind || "fixed") === kind);
  const mins = recs.map(orpMins).filter(m => m > 0);
  if (k === "hours")    return Math.round(mins.reduce((x, y) => x + y, 0) / 60);
  if (k === "sess")     return recs.length;
  if (k === "longest")  return mins.length ? Math.round(Math.max.apply(null, mins) / 60 * 10) / 10 : 0;
  if (k === "shortest") return mins.length ? Math.round(Math.min.apply(null, mins) / 60 * 10) / 10 : 0;
  if (k === "left") {
    const target = Number((DB.settings || {}).monthlyHours) || 160;
    return Math.max(0, target - Math.round(mins.reduce((x, y) => x + y, 0) / 60));
  }
  return 0;
}

window.orpUnit  = function (v) { ORP.unit = v; ORP.staff = ""; mount(); };
window.orpStaff = function (v) { ORP.staff = v; mount(); };
window.orpPrint = function () {
  if (!ORP.staff) { showToast("اختر الموظف أولاً", "warn"); return; }
  window.pdfPrint();
};
window.orpFilter = function () {
  const recs = orpRecords();
  if (!recs.length) { showToast("لا توجد سجلات دوام لهذا الموظف", "warn"); return; }
  showToast("عرض " + recs.length + " سجلاً", "info");
};


/* ---- قوائم السجلات خلف كل بطاقة ---- */
function orpFixedList(k) {
  const recs = orpRecords().filter(a => (a.kind || "fixed") === "fixed");
  return recs.filter(a => {
    if (k === "absent")  return a.status === "غائب";
    if (k === "excused") return a.status === "مستأذن" && a.excuse;
    if (k === "permit")  return a.status === "مستأذن" && !a.excuse;
    if (k === "late")    return a.status === "متأخر";
    if (k === "early")   return !!a.early;
    if (k === "noout")   return !!a.in && !a.out;
    if (k === "wait")    return !a.in && a.status !== "غائب" && a.status !== "مستأذن";
    if (k === "full")    return !!a.in && !!a.out && a.status === "حاضر" && !a.early;
    return false;
  });
}
function orpMinsTxt(m) {
  if (!m) return "—";
  const h = Math.floor(m / 60), mm = m % 60;
  return (h ? h + " ساعة" : "") + (h && mm ? " و" : "") + (mm ? mm + " دقيقة" : "");
}

window.orpShowFixed = function (k) {
  if (!ORP.staff) { showToast("اختر الموظف أولاً", "warn"); return; }
  const def = ORP_FIXED.find(x => x.k === k) || {};
  const list = orpFixedList(k);
  openModal(def.h || "", list.length + " يوم",
    list.length ? `<div class="pt-scroll"><table class="ptable"><thead><tr>
        <th>اليوم</th><th>حالة التحضير</th><th>الحضور</th><th>الانصراف</th><th>المدة</th>
      </tr></thead><tbody>${list.map(a => `<tr>
        <td class="pt-name">${esc(a.date || "—")}</td><td>${esc(a.status || "—")}</td>
        <td class="pt-num">${esc(a.in || "—")}</td><td class="pt-num">${esc(a.out || "—")}</td>
        <td class="pt-num">${esc(orpMinsTxt(orpMins(a)))}</td></tr>`).join("")}</tbody></table></div>`
      : `<div class="qg-empty">لا توجد أيام ضمن هذه الحالة</div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

window.orpShowFlex = function (k, kind) {
  if (!ORP.staff) { showToast("اختر الموظف أولاً", "warn"); return; }
  const def = ORP_FLEX.find(x => x.k === k) || {};
  const kindAr = kind === "flex" ? "دوام مرن" : "دوام مفتوح";
  let list = orpRecords().filter(a => (a.kind || "fixed") === kind);

  if (k === "longest" || k === "shortest") {
    const mins = list.map(orpMins).filter(m => m > 0);
    if (mins.length) {
      const target = k === "longest" ? Math.max.apply(null, mins) : Math.min.apply(null, mins);
      list = list.filter(a => orpMins(a) === target);
    } else list = [];
  }
  if (k === "left") {
    const target = Number((DB.settings || {}).monthlyHours) || 160;
    const done = Math.round(list.map(orpMins).reduce((x, y) => x + y, 0) / 60);
    openModal(def.h, kindAr,
      `<div class="form-grid">
        <div class="field"><label>الساعات المطلوبة شهرياً</label><input value="${target}" readonly></div>
        <div class="field"><label>المنفَّذ</label><input value="${done}" readonly></div>
        <div class="field full"><label>المتبقي</label><input value="${Math.max(0, target - done)}" readonly></div>
      </div>`,
      `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
    return;
  }

  openModal(def.h || "", kindAr + " — " + list.length + " جلسة",
    list.length ? `<div class="pt-scroll"><table class="ptable"><thead><tr>
        <th>اليوم</th><th>البداية</th><th>النهاية</th><th>المدة</th>
      </tr></thead><tbody>${list.map(a => `<tr>
        <td class="pt-name">${esc(a.date || "—")}</td>
        <td class="pt-num">${esc(a.in || "—")}</td><td class="pt-num">${esc(a.out || "—")}</td>
        <td class="pt-num">${esc(orpMinsTxt(orpMins(a)))}</td></tr>`).join("")}</tbody></table></div>`
      : `<div class="qg-empty">لا توجد جلسات ضمن هذا النوع</div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

function orpCard(def, val, unitAr, onclick) {
  return `<div class="orp-card" style="--cb:${def.bg};--cc:${def.c}">
    <button type="button" class="orp-ico" onclick="${onclick}" title="عرض ${esc(def.h)}">${ORP_ICONS[def.i]}</button>
    <button type="button" class="orp-lab" onclick="${onclick}">${esc(def.h)}</button>
    <span class="orp-val"><b>${val}</b>${unitAr ? " " + unitAr : ""}</span>
  </div>`;
}

function adminStaffOne() {
  const facs = drpFacs(), units = dtyUnits(), staff = orpStaffList();
  const t = cur("teachers").find(x => String(x.id) === String(ORP.staff));
  const unitName = t ? ((facs.concat(units).find(f => String(f.id) === String(t.unitId || t.mosqueId || t.complexId)) || {}).name || "- -") : "- -";
  const recs = orpRecords();
  const present = recs.filter(a => a.in).length;
  const CH  = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const AV  = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="3.6"/><path d="M4.6 20c.6-3.8 3.7-6 7.4-6s6.8 2.2 7.4 6"/></svg>';
  const SLD = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>';
  const PDFI= '<svg viewBox="0 0 32 32" width="24" height="24" fill="none"><path d="M7 3.6h11.4L25 10.2V27a1.4 1.4 0 01-1.4 1.4H7A1.4 1.4 0 015.6 27V5A1.4 1.4 0 017 3.6z" fill="#fff" stroke="#d64541" stroke-width="1.7"/><path d="M18.4 3.6V10h6.6" stroke="#d64541" stroke-width="1.7" stroke-linejoin="round"/><rect x="4" y="16.4" width="20" height="8" rx="1.6" fill="#d64541"/><text x="14" y="22.6" font-size="6" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">PDF</text></svg>';

  const flexBlock = (title, kind) => `
    <div class="card orp-sec">
      <div class="orp-title">${esc(title)}</div>
      <div class="orp-cards">${ORP_FLEX.filter(f => kind === "flex" || f.k !== "left")
        .map(f => orpCard(f, orpFlex(f.k, kind), "", "window.orpShowFlex('" + f.k + "','" + kind + "')")).join("")}</div>
    </div>`;

  /* سجلُّ دوام الموظف مستثنى من التحويل الهجريّ */
  return `<div class="page" data-greg="1">
    <div class="ex-head">
      ${pageHead("تقرير الموظف", "", backArrow())}
      <button type="button" class="rep-exp e-pdf srp-pdf" onclick="window.orpPrint()" title="تصدير PDF">${PDFI}</button>
    </div>

    <div class="card orp-picks">
      <div class="lg-pick"><label>إختر الوحدة</label>
        <div class="lg-sel"><select onchange="window.orpUnit(this.value)">
          <option value="">إختر</option>
          ${facs.map(f => `<option value="${f.id}"${String(f.id) === ORP.unit ? " selected" : ""}>${esc(f.name || "—")}</option>`).join("")}
          ${units.map(u => `<option value="${u.id}"${String(u.id) === ORP.unit ? " selected" : ""}>${esc(u.name || "—")}</option>`).join("")}
        </select>${CH}</div></div>
      <div class="lg-pick"><label>إختر الموظف</label>
        <div class="lg-sel"><select onchange="window.orpStaff(this.value)">
          <option value="">إختر</option>
          ${staff.map(x => `<option value="${x.id}"${String(x.id) === ORP.staff ? " selected" : ""}>${esc(x.name || "—")}</option>`).join("")}
        </select>${CH}</div></div>
    </div>

    <div class="card orp-profile">
      <div class="orp-cell"><span class="orp-k">اسم الموظف</span><strong>${esc(t ? t.name : "-")}</strong></div>
      <span class="orp-avatar">${t && t.photo ? `<img src="${esc(t.photo)}" alt="">` : AV}</span>
      <div class="orp-cell"><span class="orp-k">المسمى الوظيفي</span><strong>${esc(t ? (t.title || t.job || "معلم") : "-")}</strong></div>
      <div class="orp-cell"><span class="orp-k">اسم الوحدة</span><strong>${esc(unitName)}</strong></div>
      <div class="orp-cell"><span class="orp-k">الحضور</span><strong>${present} / ${recs.length}</strong></div>
    </div>

    <div class="card orp-sec">
      <div class="orp-title">دوام ثابت</div>
      <div class="orp-cards">${ORP_FIXED.map(f => orpCard(f, orpFixed(f.k), "يوم", "window.orpShowFixed('" + f.k + "')")).join("")}</div>
    </div>

    ${flexBlock("دوام مرن", "flex")}
    ${flexBlock("دوام مفتوح", "open")}

    <div class="card orp-detail">
      <div class="orp-head">
        <button type="button" class="orp-filter" onclick="window.orpFilter()" title="خيارات">${SLD}</button>
        <strong>تفاصيل الدوام</strong>
      </div>
      <div class="pt-wrap"><div class="pt-scroll"><table class="ptable rec-table">
        <thead><tr><th>اليوم</th><th>حالة التحضير</th><th>الحضور</th><th>الانصراف</th><th>بدء الدوام</th><th>نهاية الدوام</th></tr></thead>
        <tbody id="orpBody">${recs.length ? recs.map(a => `<tr>
          <td class="pt-name">${esc(a.date || "—")}</td>
          <td>${esc(a.status || "—")}</td>
          <td class="pt-num">${esc(a.in || "—")}</td>
          <td class="pt-num">${esc(a.out || "—")}</td>
          <td class="pt-num">${esc(a.start || a.in || "—")}</td>
          <td class="pt-num">${esc(a.end || a.out || "—")}</td>
        </tr>`).join("")
        : `<tr><td colspan="6" class="rep-empty">
            ${noDataIcon(54)}
            <span>لا توجد بيانات</span></td></tr>`}
        </tbody></table></div></div>
    </div>
  </div>`;
}

/* =========================================================
   ذات القرآنية — نظام إدارة الحلقات القرآنية
   ---------------------------------------------------------
   المرحلة 1 من نظام تعدد المجمعات:
   • مجموعة "complexes" في قاعدة البيانات
   • صفحة "المجمعات" (إضافة / تعديل / حذف / تفعيل / إيقاف)
   • ربط القائمة المنسدلة العلوية بالمجمعات الحقيقية + التبديل بينها
   ملاحظة: فلترة بقية الصفحات حسب المجمع تأتي في المرحلة 2 و 3.
   ========================================================= */
"use strict";

/* ---------------------------------------------------------
   ICONS (inline SVG)
--------------------------------------------------------- */
const ICONS = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  building: 'M3.5 21h17M5 21V5.6A1.6 1.6 0 016.6 4h5.8A1.6 1.6 0 0114 5.6V21M14 10.4h3.4A1.6 1.6 0 0119 12v9M7.6 7.6h3.8M7.6 11h3.8M7.6 14.4h3.8M7.6 17.8h3.8M16 13.6h1.4M16 16.8h1.4',
  doc: 'M6.4 3h11.2A1.4 1.4 0 0119 4.4v15.2a1.4 1.4 0 01-1.4 1.4H6.4A1.4 1.4 0 015 19.6V4.4A1.4 1.4 0 016.4 3zM8.6 8h6.8M8.6 12h6.8M8.6 16h4',
  exam: 'M8.6 4H6.4A1.4 1.4 0 005 5.4v14.2A1.4 1.4 0 006.4 21h11.2a1.4 1.4 0 001.4-1.4V5.4A1.4 1.4 0 0017.6 4h-2.2M9 2.6h6v3H9zM8.4 11.4l1.2 1.2 2-2M13.4 12h3M8.4 16.4l1.2 1.2 2-2M13.4 17h3',
  swap: 'M4 8.5h13.5M14.5 5l3.5 3.5-3.5 3.5M20 15.5H6.5M9.5 12L6 15.5 9.5 19',
  chart: 'M3 21h18M6 17V9M11 17V5M16 17v-6M21 17v-9',
  mosque: 'M12 2l3 4H9l3-4zM5 9c0-1.5 7-3 7-3s7 1.5 7 3M5 9v12M19 9v12M5 21h14M9 21v-5a3 3 0 016 0v5M3 21h18',
  book: 'M4 5a2 2 0 012-2h12v18H6a2 2 0 01-2-2zM18 3v18M8 7h6M8 11h6',
  users: 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM22 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8',
  teacher: 'M22 10v6M2 10l10-5 10 5-10 5zM6 12v5c3 3 9 3 12 0v-5',
  program: 'M9 11l3 3 8-8M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11',
  plan: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M9 12h6M9 16h4',
  attend: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zM9 16l2 2 4-4',
  report: 'M3 3v18h18M7 16l4-5 3 3 5-7',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z',
  plus: 'M12 5v14M5 12h14',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 15a3 3 0 100-6 3 3 0 000 6z',
  edit: 'M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4z',
  pause: 'M10 4H6v16h4zM18 4h-4v16h4z',
  play: 'M5 3l14 9-14 9z',
  search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3',
  check: 'M20 6L9 17l-5-5',
  checkCircle: 'M22 11.08V12a10 10 0 11-5.93-9.14M22 4L12 14.01l-3-3',
  x: 'M18 6L6 18M6 6l12 12',
  bell: 'M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0',
  alert: 'M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01',
  trophy: 'M6 9a6 6 0 0012 0V3H6zM6 5H3v2a3 3 0 003 3M18 5h3v2a3 3 0 01-3 3M9 21h6M12 15v6',
  clock: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2',
  calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z',
  arrowDown: 'M12 5v14M19 12l-7 7-7-7',
  arrowUp: 'M12 19V5M5 12l7-7 7 7',
  arrowLeft: 'M19 12H5M12 19l-7-7 7-7',
  /* نظيرُه للاتجاه الآخر — كان ic يردّ أيقونةَ info لغيابه */
  arrowRight: 'M5 12h14M12 5l7 7-7 7',
  info: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 16v-4M12 8h.01',
  /* سلّةُ الحذف: لم تكن في القائمة، فكان ic("trash") يسقط على info —
     فيظهر زرُّ الحذف دائرةً لا سلّة. */
  trash: 'M3.6 6h16.8M9 6V4.6A1.6 1.6 0 0 1 10.6 3h2.8A1.6 1.6 0 0 1 15 4.6V6M18 6v13.4A1.6 1.6 0 0 1 16.4 21H7.6A1.6 1.6 0 0 1 6 19.4V6M10.2 10.4v6.2M13.8 10.4v6.2',
  refresh: 'M21 12a9 9 0 11-3-6.7L21 8M21 3v5h-5',
  layers: 'M12 2l9 5-9 5-9-5zM3 12l9 5 9-5M3 17l9 5 9-5',
  target: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 18a6 6 0 100-12 6 6 0 000 12zM12 14a2 2 0 100-4 2 2 0 000 4z',
  pen: 'M12 19l7-7 3 3-7 7-3 0zM18 13l-1.5-7.5L2 2l3.5 14.5L13 18zM2 2l7.586 7.586M11 13a2 2 0 100-4 2 2 0 000 4z',
  chat: 'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z',
  gift: 'M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z',
  graph: 'M3 3v18h18M18.7 8l-5.1 5.2-2.8-2.7L7 14',
  flag: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  filter: 'M22 3H2l8 9.46V19l4 2v-8.54z',
  download: 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3',
  star: 'M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14l-5-4.87 6.91-1.01z',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  user: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z',
  phone: 'M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.13.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0122 16.92z',
  freeze: 'M12 2v20M2 12h20M5 5l14 14M19 5L5 19',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  lock: 'M5 11h14a2 2 0 012 2v7a2 2 0 01-2 2H5a2 2 0 01-2-2v-7a2 2 0 012-2zM7 11V7a5 5 0 0110 0v4',
  toggle: 'M16 7H8a5 5 0 000 10h8a5 5 0 000-10zM16 17a5 5 0 100-10 5 5 0 000 10z',
  /* بطاقةُ التصنيف والمرفقات — بطاقةُ تصنيفٍ ومشبكُ ورق */
  tag: 'M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82zM7 7h.01',
  clip: 'M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48',
  /* شريطُ كتابة المحادثة: ميكروفونٌ وكاميرا، وعلامةُ قراءةٍ مزدوجة */
  mic: 'M12 2a3 3 0 013 3v6a3 3 0 01-6 0V5a3 3 0 013-3zM19 10v1a7 7 0 01-14 0v-1M12 18v4M8 22h8',
  camera: 'M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2zM12 17a4 4 0 100-8 4 4 0 000 8z',
  checkDouble: 'M1 12l5 5L17 6M9 17l1.5 1.5L22 7',
  /* تكبيرُ المصحف ملءَ الشاشة وإنهاؤه — سهمانِ خارجانِ وآخرانِ داخلان */
  expand: 'M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7',
  shrink: 'M4 10h6V4M20 14h-6v6M10 10L4 4M14 14l6 6'
};
/* أيقونات مصمتة — تُرسم بالتعبئة لا بالحد */
const ICONS_SOLID = {
  /* لوحة التحكم — رسم دائري مقسّم */
  pie: 'M11 3.06A9 9 0 1020.94 13H11V3.06zM13 3.06V11h7.94A9 9 0 0013 3.06z',
  /* مدراء المنشآت / المشرفون — شخص مصمت */
  person: 'M12 11.6a3.8 3.8 0 100-7.6 3.8 3.8 0 000 7.6zM12 13.4c-4.2 0-7.6 2.4-7.6 5.4V20h15.2v-1.2c0-3-3.4-5.4-7.6-5.4z',
  /* الإحصائيات الشاملة — أعمدة بيانية */
  bars: 'M3 21h3.2v-7.6H3V21zM8.4 21h3.2V6.4H8.4V21zM13.8 21H17v-10.4h-3.2V21zM19.2 21h3.2V3.4h-3.2V21z'
};

function ic(name, size) {
  const s = size || 24;
  if (ICONS_SOLID[name]) {
    return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="currentColor" stroke="none"><path d="${ICONS_SOLID[name]}"/></svg>`;
  }
  const d = ICONS[name] || ICONS.info;
  return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
}

/* ---------------------------------------------------------
   SECURITY HELPER — منع XSS
--------------------------------------------------------- */
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

/* تهريب مزدوج لقيمة تُوضع داخل نصّ JS داخل سمة HTML:  onclick="fn('...')"
   esc() وحدها لا تكفي هنا: المتصفح يفكّ ترميز السمة قبل أن يقرأها محرّك JS،
   فتعود ' كما هي ويخرج المهاجم من النصّ. لذا نهرّب لـ JS أولاً ثم لـ HTML. */
function jsAttr(s) {
  return esc(String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
}
function val(sel, def) {
  const el = document.querySelector(sel);
  return el && el.value != null && el.value.trim() !== "" ? el.value.trim() : (def || "");
}

/* ---------------------------------------------------------
   DATA STORE
--------------------------------------------------------- */

/* assignments: واجب اليوم لكل طالب — قلب محرّك الخطط.
   planRules: قواعد كل خطة، بدل PLAN_EXTRA الذي كان كائناً في الذاكرة. */
const COLLECTIONS = ["assignments", "planRules", "sysAlerts", "procLog", "pointsLog", "storeOrders", "paySheets", "auditLog", "msgOutbox", "admissions", "complexes", "mosques", "teachers", "circles", "students", "programs", "levels", "supCats", "terms", "plans", "delays", "reviews", "dutyTypes", "workflow", "notifications", "recitations", "exams", "rewards", "examPaths", "rewardRules", "questions", "questionGroups", "examSupervisors", "examCommittees", "examRouting", "certTemplates", "moveLog", "userRequests", "users", "attendance", "mushafMarks", "site_messages", "termEnroll"];

/* مجموعات لا يمسّها زر «حذف كل البيانات».
   users مستثناة عمداً: حذفها يمحو ملفات كل الحسابات ويقفل الجميع خارج النظام. */
const CLEAR_KEEP = ["users"];

const DB = {};
/* (٧٥٣) مرآةُ مجموعةٍ مصفوفةً دائماً — بدل «Array.isArray(DB.x) ? DB.x : []» المنسوخة في ١٤٣ موضعاً */
function dbArr(c) { return Array.isArray(DB[c]) ? DB[c] : []; }
COLLECTIONS.forEach(c => DB[c] = []);
/* settings كائن لا مصفوفة — تُحمَّل بدالة مستقلة (loadSettings) */
DB.settings = {};
let FB_READY = false;
let FB_LOADED = false;

/* ---------------------------------------------------------
   STATE
--------------------------------------------------------- */
const STATE = { iface: "admin", page: "dashboard", tab: {}, planId: null, complexId: null };
/* (٧٥٣) حسابُ الجلسة أو كائنٌ فارغ — بدل «((STATE && STATE.user) || {})» المنسوخة في 112 موضعاً */
function meUser() { return STATE.user || {}; }
const ROLE_LABEL = { admin: "مدير النظام", teacher: "معلم الحلقة", student: "طالب / ولي أمر" };
const USER_NAME = { admin: "محمد بن عبداللطيف الفريدي", teacher: "الشيخ أحمد محمد", student: "يوسف علي (ولي الأمر)" };

/* ---------------------------------------------------------
   SMALL HELPERS
--------------------------------------------------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const initials = (n) => esc(String(n || "").replace(/^(الشيخ|الأستاذ)\s+/, "").trim().charAt(0));

function badge(text, cls) { return `<span class="badge ${cls}">${esc(text)}</span>`; }

function statusBadge(s) {
  const map = {
    "نشط": "b-green", "نشطة": "b-green", "معتمدة": "b-green", "تم التعويض": "b-green",
    "متوقف": "b-gray", "متوقفة": "b-gray", "مؤجل": "b-amber", "قيد العمل": "b-amber",
    "لم تعتمد": "b-red", "مفتوح": "b-red", "تحتاج مراجعة": "b-amber", "مكتملة": "b-blue",
    "مرنة": "b-teal", "مقيدة": "b-gray", "لا يوجد": "b-gray"
  };
  return badge(s, map[s] || "b-teal");
}

function kpiCard(o) {
  const arrow = o.dir === "up" ? "▲" : o.dir === "down" ? "▼" : "•";
  return `<div class="kpi ${o.tint}">
    <div class="kpi-top"><div class="kpi-ico">${ic(o.icon, 21)}</div></div>
    <div class="kpi-num" data-count="${o.num}" data-suffix="${o.suffix || ""}">0${o.suffix || ""}</div>
    <div class="kpi-label">${esc(o.label)}</div>
    ${o.trend ? `<div class="kpi-trend ${o.dir || "flat"}">${arrow} ${esc(o.trend)}</div>` : ""}
  </div>`;
}

function progressRow(pct, color) {
  return `<div class="progress-row"><div class="progress ${color || ""}"><span data-pct="${pct}"></span></div><span class="progress-val">${pct}%</span></div>`;
}

function toggleRow(title, sub, on, id) {
  return `<label class="toggle-row">
    <div class="tr-text"><strong>${esc(title)}</strong>${sub ? `<small>${esc(sub)}</small>` : ""}</div>
    <span class="switch"><input type="checkbox" ${on ? "checked" : ""} ${id ? `data-toggle="${id}"` : ""}><span class="slider"></span></span>
  </label>`;
}

function emptyState(title, text, action) {
  return `<div class="empty">
    <div class="empty-mark">${archMark()}</div>
    <h4>${esc(title)}</h4><p>${esc(text)}</p>
    ${action || ""}
  </div>`;
}

/* =========================================================================
   علامة النظام — كلمة «ذات»
   -------------------------------------------------------------------------
   كانت رسمة محراب عامة لا صلة لها بالهوية، تظهر في الحالات الفارغة وشاشة
   التحميل. استُبدلت بحروف «ذات» مأخوذةً من logo-mark.svg، وأُعيد رسم
   المسارات بمقياس صغير يليق بحجم 48 بكسل بدل الأصل البالغ 12540 وحدة.

   تَرِث اللون من عنصرها (currentColor) فتتبع لون كل سياق تظهر فيه.
   ========================================================================= */
function archMark() {
  return `<svg viewBox="0 0 1254 1254" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ذات">
    <g transform="translate(0,1254) scale(0.1,-0.1)" fill="currentColor" stroke="none">
      <path d="M7124 8208 c-298 -301 -281 -236 -274 -1003 3 -324 5 -934 4 -1355 0 -790 -6 -951 -43 -1132 -10 -51 -13 -88 -8 -88 20 0 214 209 265 285 136 205 218 454 242 735 7 83 10 570 8 1438 l-3 1313 -191 -193z"/>
      <path d="M8261 7600 c-112 -120 -203 -221 -203 -225 0 -4 96 -104 213 -222 l214 -214 60 63 c125 131 355 382 355 388 0 4 -98 101 -218 217 l-219 211 -202 -218z"/>
      <path d="M3971 7328 l-171 -182 57 -61 c163 -171 289 -295 299 -295 6 0 33 24 60 53 26 28 101 108 167 176 l119 124 174 -179 174 -179 175 180 c96 99 175 185 175 191 0 6 -80 89 -177 184 l-177 173 -173 -179 -173 -179 -173 178 c-94 97 -175 177 -179 177 -4 0 -83 -82 -177 -182z"/>
      <path d="M6263 6717 c-132 -134 -176 -185 -199 -232 l-29 -60 4 -421 c3 -458 -1 -505 -54 -585 -73 -111 -312 -192 -670 -229 -346 -34 -1019 -34 -1300 1 -647 80 -985 370 -985 844 0 176 34 311 125 503 30 61 51 112 48 112 -3 0 -28 -18 -57 -40 -654 -515 -628 -1433 52 -1788 294 -154 532 -187 1332 -187 677 0 881 18 1135 100 419 135 696 459 759 887 13 83 16 216 16 682 1 318 -1 580 -3 582 -2 2 -80 -74 -174 -169z"/>
      <path d="M8336 6644 c-97 -163 -143 -250 -136 -254 7 -4 44 -10 83 -14 337 -31 729 -201 936 -405 141 -139 200 -254 208 -406 7 -121 -21 -179 -115 -241 -176 -116 -427 -152 -1133 -161 l-466 -6 -152 -254 c-84 -140 -150 -258 -147 -261 4 -3 248 -8 544 -10 880 -7 1112 18 1364 147 481 247 687 867 447 1344 -146 288 -445 524 -840 662 -117 41 -308 90 -391 100 l-55 7 -147 -248z"/>
    </g>
  </svg>`;
}

function noteCard(html) {
  return `<div class="note-card">${ic("info", 22)}<div>${html}</div></div>`;
}

/* =========================================================================
   تأكيدُ الحذف — بوابةٌ واحدةٌ لكلّ زرّ حذفٍ كان يحذف بنقرة
   -------------------------------------------------------------------------
   بعضُ أزرار الحذف كانت تسأل، وبعضُها يحذف فوراً — والنقرةُ الخاطئة تُذهب
   واجباً أو مستوىً أو قاعدةً بلا رجعة. تُوضع هنا بوابةٌ واحدة: يُستدعى
   المعالجُ نفسُه مرّةً ثانيةً بعد التأكيد، فلا يُعاد كتابةُ منطق الحذف.
   ========================================================================= */
let DEL_ASK = null;      /* الفعلُ المنتظر تأكيده */
let DEL_OK  = false;     /* صحيحٌ أثناء التنفيذ بعد التأكيد وحدَه */

function askDelete(what, again) {
  DEL_ASK = function () {
    DEL_OK = true;
    try { again(); } finally { DEL_OK = false; }
  };
  openModal("تأكيد الحذف", "",
    noteCard(`سيتم حذف <strong>${esc(String(what || "هذا العنصر"))}</strong> نهائياً.`),
    `<button class="btn btn-danger" data-action="del-ask-yes">حذف نهائي</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}

/* يُوضع أوّلَ كلّ معالجِ حذف: يسأل ثمّ يُعيد النداء، أو يمضي إن أُكِّد */
function needDelOk(what, again) {
  if (DEL_OK) return true;
  askDelete(what, again);
  return false;
}

window.delAskYes = function () {
  const f = DEL_ASK; DEL_ASK = null;
  try { closeModal(); } catch (e) { softFail("delAskYes", e); }
  if (typeof f === "function") f();
};


/* =========================================================
   NAVIGATION CONFIG
   ========================================================= */
const NAV = {
  /* الداعم: صفحتان لا غير — قراءةٌ محضة كما نصّت المواصفات */
  donor: [
    { id: "dashboard", label: "لوحة الداعم", icon: "graph" },
    { id: "honor", label: "لوحة الشرف", icon: "trophy" }
  ],
  admin: [
    { id: "dashboard", label: "لوحة التحكم", icon: "graph" },
    { id: "complexes", label: "المنشآت التعليمية", icon: "layers", count: () => cur("complexes").length },
    { id: "managers", label: "مدراء المنشآت", icon: "user" },
    { id: "supervisors", label: "المشرفين / ات", icon: "users" },
    { id: "reports", label: "التقارير", icon: "report" },
    { id: "stats", label: "الإحصائيات الشاملة", icon: "graph" },
    { id: "exams", label: "الاختبارات", icon: "report" },
    { id: "transport", label: "إدارة النقل والتسجيل", icon: "refresh" },
    { id: "worktime", label: "إدارة الدوام", icon: "clock" },
    { id: "settings", label: "الإعدادات", icon: "settings" }
  ],
  /* =======================================================================
     قائمةُ المعلّم الجانبية — خمسةٌ بطلبٍ صريح
     -----------------------------------------------------------------------
     «كل ما أريده في الصفحات الجانبية للمعلم: حلقاتي · المصحف التفاعلي ·
     الإعدادات · طلبات الاختبارات · تسجيل الخروج».
     وما خرج من القائمة لم يُحذف: شاشاتُ حلقة اليوم والتحضير والتسميع
     والواجبات وخطط الطلاب والمتأخرات واعتماد الحلقة باقيةٌ في PAGES
     ويصلها المعلّمُ من تطبيقه (بطاقةُ الحلقة ← الطالب ← الواجب).
     ======================================================================= */
  teacher: [
    { id: "dashboard", label: "حلقاتي", icon: "book" },
    { id: "mushaf", label: "المصحف التفاعلي", icon: "book" },
    { id: "exams", label: "طلبات الاختبارات", icon: "exam" },
    { id: "settings", label: "الإعدادات", icon: "settings" },
    /* بندٌ بفعلٍ لا بشاشة: الخروجُ كان في ذيل الشريط الجانبيّ وحدَه */
    { id: "logout", label: "تسجيل الخروج", icon: "lock", act: "tchLogout" }
  ],
  student: [
    { id: "dashboard", label: "لوحة الطالب", icon: "grid" },
    { id: "today", label: "واجب اليوم", icon: "book" },
    { id: "tomorrow", label: "واجب الغد", icon: "calendar" },
    { id: "progress", label: "تقدم الخطة", icon: "target" },
    { id: "attendance", label: "سجل الحضور", icon: "attend" },
    { id: "results", label: "نتائج التسميع", icon: "report" },
    { id: "mushaf", label: "المصحف التفاعلي", icon: "book" },
    { id: "notifications", label: "التنبيهات", icon: "bell" }
  ],

  /* =====================================================================
     ولي الأمر
     ---------------------------------------------------------------------
     يرى ولا يكتب: متابعةٌ لا إدارة. فليس له تحضيرٌ ولا تسميعٌ ولا تعديلُ
     خطة — وإنما يطّلع على ابنه ويراسل معلّمه.

     ومن كان له أكثرُ من ابنٍ بدّل بينهم من شريطٍ أعلى الشاشة.
     ===================================================================== */
  parent: [
    { id: "dashboard",   label: "متابعة الأبناء", icon: "grid" },
    { id: "today",       label: "واجب اليوم",     icon: "book" },
    { id: "attendance",  label: "سجل الحضور",     icon: "attend" },
    { id: "results",     label: "نتائج التسميع",  icon: "report" },
    { id: "progress",    label: "تقدّم الخطة",    icon: "target" },
    { id: "messages",    label: "مراسلة المعلّم", icon: "chat" },
    { id: "notifications", label: "التنبيهات",    icon: "bell" }
  ]
};

/* =========================================================================
   أدوار الإدارة
   -------------------------------------------------------------------------
   كان الدورُ الإداريُّ واحداً — «مشرف» — ونطاقُه وحده هو ما يفرّق بين من
   يدير مجمّعاً ومن يدير مسجداً. فصار لكلٍّ دورُه باسمه:

     complexManager — مدير المجمّع: مجمّعُه ومساجدُه ومدراؤها
     mosqueManager  — مدير المسجد: مسجدُه وحلقاتُه لا غير

   و supervisor يبقى معترفاً به: حساباتُ العملاء القائمة تحمله، وحذفُه من
   الفحوص يقطع الكتابةَ عن أصحابها في اللحظة التي يُنشر فيها هذا الملف.
   يُقرأ كمدير مسجدٍ حتى يُرحَّل، ولا يُعرض في قائمة الأدوار للحسابات
   الجديدة — فلا يزيد عددُه بعد اليوم.

   وكلُّ فحصٍ كان يقول role === "supervisor" صار يقول isMgrRole(role):
   الأدوارُ الثلاثة إداريّة، والذي يفرّق بينها هو canDo لا هذه الفحوص.
   ========================================================================= */
const MGR_ROLES = ["supervisor", "complexManager", "mosqueManager"];

function isMgrRole(r) {
  return MGR_ROLES.indexOf(String(r || "")) > -1;
}

/* الدورُ الإداريُّ ومستواه — يُقرأ من الدور لا من النطاق وحده */
function isComplexMgr(r) { return String(r || "") === "complexManager"; }
function isMosqueMgr(r)  {
  const s = String(r || "");
  return s === "mosqueManager" || s === "supervisor";
}

/* =========================================================
   PAGE HEADER HELPER
   ========================================================= */
function pageHead(title, sub, actions) {
  return `<div class="page-head"><div><h2>${esc(title)}</h2>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}</div>${actions ? `<div class="page-head-actions">${actions}</div>` : ""}</div>`;
}
function addBtn(label, action) { return `<button class="btn btn-primary" data-action="${action}">${ic("plus", 16)} ${esc(label)}</button>`; }

/* =========================================================================
   تصديرُ أيِّ تقريرٍ إلى PDF
   -------------------------------------------------------------------------
   المواصفات: «أريد جعل أي تقارير من السهل أن تكون PDF».
   لا مكتبةَ PDF في المشروع ولا خطوةَ بناءٍ تُضيفها، فالتصديرُ عبر مطبعة
   المتصفّح: «حفظ كـ PDF» في نافذة الطباعة — وهي تُخرج نصاً عربياً حقيقياً
   يُبحث فيه ويُنسخ، بخلاف صورةٍ تُلتقط للصفحة.
   وكانت أزرارُ PDF الموجودةُ تستدعي window.print مباشرةً بلا ورقةِ طباعةٍ
   عامّةٍ في المشروع، فتُطبع معها القائمةُ الجانبيةُ والشريطان والأزرار.
   فأُضيفت الورقةُ في styles.css، وهذا المساعدُ يضع ترويسةَ التقرير فوقه
   (اسمُ النظام والعنوانُ والمنشأةُ وتاريخُ الإصدار هجرياً) ثمّ ينزعها بعد
   الطباعة فلا يراها أحدٌ على الشاشة.
   ========================================================================= */
const PDF_ICON = '<svg viewBox="0 0 32 32" width="26" height="26" fill="none">' +
  '<path d="M7 3.6h11.4L25 10.2V27a1.4 1.4 0 01-1.4 1.4H7A1.4 1.4 0 015.6 27V5A1.4 1.4 0 017 3.6z" fill="#fff" stroke="#d64541" stroke-width="1.7"/>' +
  '<path d="M18.4 3.6V10h6.6" stroke="#d64541" stroke-width="1.7" stroke-linejoin="round"/>' +
  '<rect x="4" y="16.4" width="20" height="8" rx="1.6" fill="#d64541"/>' +
  '<text x="14" y="22.6" font-size="6" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">PDF</text>' +
  '</svg>';
/* (٧٦١) الأيقونةُ نفسُها بقياس ٢٤ لأشرطة أدوات التقارير — كانت منسوخةً في خمس شاشات (PDFI) */
const PDF_ICON_24 = PDF_ICON.replace('width="26" height="26"', 'width="24" height="24"');

/* زرُّ التصدير — واحدٌ لكلّ الشاشات، بالشكل المعتمد في تقارير الإدارة */
function pdfBtn(title) {
  return `<button class="rep-exp e-pdf" title="تصدير PDF"
    onclick="window.pdfPrint('${jsAttr(title || "")}')">${PDF_ICON}</button>`;
}
window.pdfBtn = pdfBtn;

window.pdfPrint = function (title) {
  const root = document.getElementById("pageContent") || document.body;
  let t = String(title || "");
  if (!t) {
    const h = root.querySelector(".page-head h2");
    t = h ? h.textContent.trim() : "تقرير";
  }
  let fac = "";
  try {
    const c = currentComplex();
    fac = c ? String(c.name || "") : "";
  } catch (e) { softFail("pdfPrint", e); }

  const old = document.getElementById("pdfHead");
  if (old) { try { old.remove(); } catch (e) { softFail("pdfPrint", e); } }
  const oldS = document.getElementById("pdfPage");
  if (oldS) { try { oldS.remove(); } catch (e) { softFail("pdfPrint", e); } }

  /* الجداولُ العريضةُ لا تسع الورقةَ قائمةً: تُقلب الورقةُ عرضياً ثمّ
     يُصغَّر المحتوى بقدر ما يُدخله في عرضها. وبلا هذا كان الجدولُ يُقصّ
     عند حافّة الورقة فتضيع أعمدتُه بلا إشعار. العرضُ المطبوعُ من A4:
     ١٩٠مم قائمةً و٢٧٧مم عرضيةً، وهي بالبكسل ٧١٨ و١٠٤٧ تقريباً. */
  let wide = 0;
  try {
    root.querySelectorAll("table").forEach(function (tb) {
      wide = Math.max(wide, tb.scrollWidth || 0, tb.offsetWidth || 0);
    });
  } catch (e) { softFail("pdfPrint", e); }
  const land = wide > 718;
  const fitW = land ? 1047 : 718;
  const fit = wide > fitW ? Math.round(fitW / wide * 100) / 100 : 1;
  /* ولا يُصغَّر إلى ما لا يُقرأ: دون ذلك يُقصّ الجدولُ ويُنبَّه صاحبُه
     ليُقلّل الأعمدةَ من «الأعمدة» — خيرٌ من ورقةٍ لا يُقرأ سطرُها. */
  const zoom = Math.max(0.4, fit);
  if (fit < 0.4) {
    try { showToast("الجدولُ أعرضُ من الورقة — قلّل الأعمدة من «الأعمدة» ليظهر كاملاً", "warn"); } catch (e) { softFail("pdfPrint", e); }
  }
  const st = document.createElement("style");
  st.id = "pdfPage";
  st.textContent = "@page{size:A4 " + (land ? "landscape" : "portrait") +
    ";margin:10mm 8mm}" +
    (zoom < 1 ? "@media print{#pageContent{zoom:" + zoom + "}}" : "");
  document.head.appendChild(st);

  const head = document.createElement("div");
  head.id = "pdfHead";
  head.className = "pdf-head";
  head.innerHTML =
    `<div class="pdfh-top"><strong>ذات القرآنية</strong>
       <span>نظام إدارة الحلقات القرآنية</span></div>
     <div class="pdfh-title">${esc(t)}</div>
     <div class="pdfh-meta">${fac ? esc(fac) + " · " : ""}تاريخ الإصدار: ${
       esc((hijriOf(todayISO(), true) || todayISO()))}</div>`;
  root.insertBefore(head, root.firstChild);

  const done = function () {
    try { head.remove(); } catch (e) { softFail("done", e); }
    try { st.remove(); } catch (e) { softFail("done", e); }
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  /* مهلةٌ قصيرةٌ ليُرسم العنصرُ قبل فتح نافذة الطباعة، ونزعٌ احتياطيٌّ
     بعدها لمتصفّحٍ لا يُطلق afterprint. */
  setTimeout(function () {
    try { window.print(); } catch (e) { softFail("pdfPrint", e); }
    setTimeout(done, 1200);
  }, 40);
};

/* =========================================================
   COMPLEXES HELPERS (المجمعات)
   ========================================================= */
function currentComplex() {
  return DB.complexes.find(x => x.id == STATE.complexId) || null;
}
/* =========================================================================
   أسماءُ ارتباط الطالب من معرّفاته (٤٥٥)
   -------------------------------------------------------------------------
   جدولُ الطلاب كان يعرض المسجدَ والحلقةَ والمعلّمَ من الحقول النصّية
   (mosque · circle · teacher): فالطالبُ الذي يحمل mosqueId بلا اسمٍ نصّيّ
   يظهر «بلا مسجد» — ومنهم من أُكمل مسجدُه بالمعرّف — وبعد تغيير اسم المسجد
   أو الحلقة يبقى الاسمُ القديمُ معروضاً. والقاعدةُ في المشروع «الربطُ
   بالمعرّفات لا بالنصوص». يُقرأ الاسمُ من السجلّ المرتبط، وإلا فالنصُّ كما كان.
   للعرض وحده: لا يُكتب شيء.
   ========================================================================= */
/* =========================================================================
   الحلقةُ ومعلّمُها من الجهتين (٤٦٠)
   -------------------------------------------------------------------------
   المعلّمُ يحمل حلقتَه (circleId) والحلقةُ تحمل معلّمَها (teacherId)، وشاشاتُ
   المعلّم تجمع الاثنين (myCircles). وكان نموذجا إضافة المعلّم وتعديله يكتبان
   جهةَ المعلّم وحدَها: فإن اختير له حلقةٌ لها معلّمٌ آخر صار للحلقة معلّمان
   أصيلان عند المعلّم، وجدولُ الحلقات يقول غيرَ ما يقوله جدولُ المعلّمين.
   فلا يُسنَد معلّمٌ إلى حلقةٍ لها معلّمٌ آخر من هنا (ذاك من صفحة الحلقات،
   ولا يُغيَّر إسنادُ معلّمٍ تلقائياً)، والحلقةُ الخالية تُكتب له من جهتها.
   ========================================================================= */
function tCircleClash(c, t) {
  if (!c || !t) return "";
  const cur0 = c.teacherId;
  if (cur0 == null || cur0 === "" || String(cur0) === String(t.id)) return "";
  const other = (DB.teachers || []).find(x => x && String(x.id) === String(cur0));
  if (!other) return "";                       /* أثرُ معلّمٍ محذوف: الحلقةُ خالية */
  return "حلقة «" + (c.name || "—") + "» معلّمُها «" + (other.name || "—") +
         "» — غيّر معلّمَ الحلقة من صفحة الحلقات أولاً";
}
/* =========================================================================
   (٧٤٩) ما يتبع تغييرَ معلّم الحلقة — بعد أن يقبل الخادمُ الحلقة
   -------------------------------------------------------------------------
   كان لنقل الحلقة إلى معلّمٍ آخر تنفيذان: «تعديل الحلقة» و tCircleTake من نموذج المعلّم،
   وإصلاحُ الترتيب (٧٣٢: الحلقةُ أوّلاً ولا يُمسّ تابعٌ قبل قبولها) في الأوّل وحده — فكان رفضُ
   الحلقة من نموذج المعلّم يترك طلابها منسوبين إلى معلّمٍ لم تُسنَد إليه. صار التابعُ هنا
   كما كان في «تعديل الحلقة» حرفياً: سجلّا المعلّمَين (٤٦٠) · نطاقاهما · تنبيههما · طلابُ الحلقة
   بمعرّفها (٤٣١). يُرجع عددَ الطلاب المنقولين. لا يُستدعى إلّا بعد قبول الحلقة.
   ========================================================================= */
/* =========================================================================
   (٧٥٠) قاعدةٌ واحدة: معلّمُ الطالب هو معلّمُ حلقته
   -------------------------------------------------------------------------
   كانت مساراتُ نقل الطالب تكتب المعلّمَ «إن كان للحلقة معلّم» وإلا تركت القديم —
   فالطالبُ في حلقةٍ بلا معلّم يبقى منسوباً إلى معلّمٍ ليس له، ويراه ذلك المعلّم.
   وإفراغُ الحلقة من معلّمها وإسنادُها لمعلّمٍ لم يكونا يمسّان طلابَها. الآن:
   حلقةٌ لها معلّم ← معلّمُها؛ حلقةٌ بلا معلّم ← لا معلّم. والاسمُ القديمُ للمعلّم
   (حلقةٌ بالاسم وحدَه) يُحلّ بـ idByName كما كانت بطاقةُ الطالب تفعل.
   ========================================================================= */
function stuTeacherFromCircle(st, c) {
  if (!st || !c) return;
  let tid = c.teacherId != null && c.teacherId !== "" ? String(c.teacherId) : "";
  if (!tid && c.teacher) tid = idByName("teachers", c.teacher) || "";
  const tRec = tid ? (DB.teachers || []).find(x => x && String(x.id) === tid) : null;
  st.teacherId = tid;
  st.teacher = tid ? (c.teacher || (tRec && tRec.name) || "") : "";
}
/* طلابُ الحلقة يتبعون معلّمَها — لا يُستدعى إلّا بعد قبول الخادم الحلقة. يُرجع عددَهم. */
function circleStudentsFollow(c) {
  let n = 0;
  if (!c) return 0;
  (DB.students || []).forEach(st => {
    if (!st) return;
    /* طالبُ الحلقة بمعرّفها؛ والاسمُ لمن لا معرّفَ له وحدَه — فلا يُمسّ
       طالبٌ في حلقةٍ أخرى تحمل الاسمَ نفسَه في مسجدٍ آخر (٤٣١) */
    const inIt = st.circleId ? String(st.circleId) === String(c.id)
                             : String(st.circle) === String(c.name);
    if (!inIt) return;
    stuTeacherFromCircle(st, c);
    persistSet("students", st); n++;
  });
  return n;
}
function circleTeacherFollow(c, oldId, newT) {
  let synced = 0;
  if (!c || !newT) return 0;
  oldId = oldId == null ? "" : String(oldId);
  /* وسجلّا المعلّمَين من جهتهما (٤٦٠): كان سجلُّ القديم يبقى على اسم الحلقة
     (circle)، وشاشاتُ المعلّم تنسب الحلقةَ باسمها (myCircles) — فيبقى يراها
     بعد نقلها عنه. القديمُ يُخلى منها إن كانت حلقتَه، والجديدُ يُكتب له إن
     لم تكن له حلقة. */
  try {
    const _oldT = oldId ? (DB.teachers || []).find(x => String(x.id) === String(oldId)) : null;
    if (_oldT && String(_oldT.id) !== String(newT.id) &&
        (String(_oldT.circleId || "") === String(c.id) || String(_oldT.circle || "") === String(c.name || ""))) {
      _oldT.circleId = ""; _oldT.circle = "—"; persistSet("teachers", _oldT);
    }
    if (!newT.circleId && (!newT.circle || newT.circle === "—")) {
      newT.circleId = String(c.id); newT.circle = c.name || "—"; persistSet("teachers", newT);
    }
  } catch (e) { console.warn("سجلّا المعلّمَين:", e); }

  /* نطاق المعلّمَين يتغيّر: القديم يفقد الحلقة والجديد يكسبها.
     بدونه يبقى القديم قادراً على الكتابة فيها والجديد ممنوعاً. */
  try {
    if (typeof syncTeacherScope === "function") {
      if (oldId) syncTeacherScope(oldId);
      if (c.teacherId) syncTeacherScope(c.teacherId);
    }
  } catch (e) { softFail("circleTeacherFollow", e); }

  /* تنبيهُ المعلّمَين: «تم نقلك إلى حلقة أخرى» في وثيقة المتطلبات */
  try {
    if (oldId) notifyUser(oldId, "circleMoved",
      "لم تعد حلقةُ «" + (c.name || "") + "» مسنَدةً إليك.");
    if (c.teacherId) notifyUser(c.teacherId, "circleMoved",
      "أُسنِدت إليك حلقةُ «" + (c.name || "") + "».");
  } catch (e) { softFail("circleTeacherFollow", e); }
  synced = circleStudentsFollow(c);
  return synced;
}

function tCircleClaim(c, t) {
  if (!c || !t || String(c.teacherId == null ? "" : c.teacherId) === String(t.id)) return;
  /* (٧٤٩) إن رُفضت الحلقةُ عادت في الذاكرة كما كانت */
  const undo = objUndo(c);
  c.teacherId = t.id; c.teacher = t.name || c.teacher || "";
  /* (٧٥٠) وطلابُها يُنسبون إليه بعد قبولها */
  return saveOrUndo("circles", c, undo).then(ok => { if (ok) circleStudentsFollow(c); return ok; });
}
/* «الحلقة المسؤولة» لمعلّمٍ والحلقةُ لغيره: خيارُ نقلِها إليه من معلّمها — كان الحفظُ يُرفض
   بتنبيهٍ («غيّر معلّمَ الحلقة من صفحة الحلقات أولاً») فيظنّ المديرُ أنّه حفظ، ولا يراها المعلّم */
window.etCircleChk = function (sel, tid) {
  const w = document.getElementById("et_takeWrap"), tx = document.getElementById("et_takeTxt"),
        cb = document.getElementById("et_take");
  if (!w) return;
  const c = sel && sel.value ? (DB.circles || []).find(x => String(x.id) === String(sel.value)) : null;
  const other = c && c.teacherId != null && c.teacherId !== "" && String(c.teacherId) !== String(tid)
    ? (DB.teachers || []).find(x => x && String(x.id) === String(c.teacherId)) : null;
  w.style.display = other ? "" : "none";
  if (cb) cb.checked = !!other;
  if (tx && other) tx.textContent = "حلقة «" + (c.name || "—") + "» معلّمُها الآن «" + (other.name || "—") +
    "» — انقلها إلى هذا المعلّم (يُرفع منها «" + (other.name || "—") + "» ويُنسب طلابُها إليه)";
};
/* نقلُ الحلقة من معلّمها إلى معلّمٍ آخر — بما يفعله «تعديل الحلقة» حين يُغيَّر معلّمُها:
   سجلُّ القديم يُخلى منها، وطلابُها يُنسبون إلى الجديد، ونطاقا الحسابين يُحدَّثان */
function tCircleTake(c, t) {
  if (!c || !t) return Promise.resolve(0);
  /* (٧٤٩) كـ«تعديل الحلقة» تماماً: الحلقةُ أوّلاً عبر saveOrUndo، ثمّ ما يتبعها بعد قبولها */
  const oldId = c.teacherId == null ? "" : String(c.teacherId);
  const undo = objUndo(c);
  c.teacherId = String(t.id); c.teacher = t.name || "";
  if (Array.isArray(c.assistants)) c.assistants = c.assistants.filter(x => String(x) !== String(t.id));
  return saveOrUndo("circles", c, undo).then(ok => ok ? circleTeacherFollow(c, oldId, t) : 0);
}
function tCircleRelease(c, t) {
  if (!c || !t || String(c.teacherId == null ? "" : c.teacherId) !== String(t.id)) return;
  const undo = objUndo(c);
  c.teacherId = ""; c.teacher = "";
  /* (٧٥٠) وطلابُها بلا معلّم بعد قبولها — لا يبقون منسوبين إلى من غادرها */
  return saveOrUndo("circles", c, undo).then(ok => { if (ok) circleStudentsFollow(c); return ok; });
}

function stuLinkName(st) {
  const s = st || {};
  const txt = v => (v && v !== "—" ? String(v) : "");
  const byId = (c, id) => (id == null || id === "") ? null
    : (Array.isArray(DB[c]) ? DB[c] : []).find(x => x && String(x.id) === String(id)) || null;
  const cRec = byId("circles", s.circleId);
  const mRec = byId("mosques", s.mosqueId) || (cRec ? byId("mosques", cRec.mosqueId) : null);
  const tRec = byId("teachers", s.teacherId) || (cRec ? byId("teachers", cRec.teacherId) : null);
  return {
    mosque:  (mRec && mRec.name) || txt(s.mosque),
    circle:  (cRec && cRec.name) || txt(s.circle),
    teacher: (tRec && tRec.name) || (cRec && txt(cRec.teacher)) || txt(s.teacher)
  };
}
function complexName(id) {
  const cx = DB.complexes.find(x => x.id == id);
  return cx ? cx.name : "—";
}

/* =========================================================================
   حلّ الاسم إلى معرّف — أساس الربط بالمفاتيح لا بالنصوص
   -------------------------------------------------------------------------
   قوائم النماذج (المسجد · الحلقة · المعلم) تُبنى من الأسماء وتُرجع أسماءً،
   فكانت السجلات تُربط بنصّ الاسم وحده. أي تعديل لاسم مسجد أو حلقة كان يقطع
   الرابط بصمت. الآن نحلّ الاسم إلى معرّف ونخزّن الاثنين معاً:
   المعرّف هو المرجع، والاسم يبقى للعرض وللتوافق مع السجلات القديمة.
   ========================================================================= */
function recByName(coll, name) {
  const list = Array.isArray(DB[coll]) ? DB[coll] : [];
  const n = String(name == null ? "" : name).trim();
  if (!n || n === "—") return null;
  return list.find(x => String(x.name || "").trim() === n) || null;
}
function idByName(coll, name) {
  const rec = recByName(coll, name);
  return rec ? String(rec.id) : "";
}

/* (٧٦٢) المساجدُ العاملة، والمسجدُ المختار منها: المختارُ إن كان منها، وإلّا مسجدُ الحساب، وإلّا أوّلُها.
   كانت منسوخةً في إعدادات الدوام (dcfg*) وفي القبول والتسجيل (reg*) */
function mosquesActive() { return (cur("mosques") || []).filter(m => m && m.status !== "متوقف"); }
function mosqueIdPicked(pick0) {
  const ms = mosquesActive();
  const pick = String(pick0 || "");
  if (pick && ms.some(m => String(m.id) === pick)) return pick;
  const own = String(meUser().mosqueId || "");
  if (own && ms.some(m => String(m.id) === own)) return own;
  return ms[0] ? String(ms[0].id) : "";
}

/* =========================================================================
   حلقةُ الطالب في قائمة الاختيار — حلقتُه هو لا أوّلُ القائمة
   -------------------------------------------------------------------------
   «عدمُ التطابق بين المعلّم والمدير»: قائمةُ الحلقات في بطاقة الطالب تُبنى
   من حلقات نطاق العرض (cur)، فإن لم تكن حلقةُ الطالب فيه — مجمّعٌ آخرُ
   مختارٌ في الأعلى مثلاً — لم تُعلَّم، فظهرت أوّلُ حلقةٍ في القائمة مختارةً
   («النور» والطالبُ في «الإخلاص»)، والبطاقةُ تقول «٠ حلقات». فإن حُفظت
   البطاقةُ نُقل الطالبُ إلى تلك الحلقة بلا قصد — وذلك نقلٌ تلقائيٌّ ممنوع.

   فحلقتُه تُضاف إلى القائمة إن غابت، وتُعلَّم بمعرّفها لا باسمها (فلا
   يلتبس اسمان متشابهان في مسجدين). ومن لا حلقةَ له يُعرض له «— بلا
   حلقة —» مختاراً، فلا يُسند إلى أوّل حلقةٍ بحفظ البطاقة.
   ========================================================================= */
function stuCircleOpts(st) {
  const list = (cur("circles") || []).slice();
  const own = st && st.circleId
    ? dbArr("circles").find(c => String(c.id) === String(st.circleId)) : null;
  if (own && !list.some(c => String(c.id) === String(own.id))) list.unshift(own);
  const isSel = c => own ? String(c.id) === String(own.id)
                         : !!(st && st.circle && st.circle !== "—" && c.name === st.circle);
  const any = list.some(isSel);
  return (any ? "" : `<option value="—" selected>— بلا حلقة —</option>`) +
    list.map(c => `<option${isSel(c) ? " selected" : ""}>${esc(c.name)}</option>`).join("");
}

/* سجلُّ الحلقة المختارة باسمها — حلقةُ الطالب نفسُه أوّلاً إن كان الاسمُ اسمَها */
function stuCircleRec(st, name) {
  const n = String(name == null ? "" : name).trim();
  if (!n || n === "—") return null;
  const own = st && st.circleId
    ? dbArr("circles").find(c => String(c.id) === String(st.circleId)) : null;
  if (own && String(own.name || "").trim() === n) return own;
  return (cur("circles") || []).find(c => String(c.name || "").trim() === n) || recByName("circles", n);
}

/* =========================================================================
   قوالبُ العرض والتصدير المشتركة (٧٥٤) — تستعملها شاشاتُ الأجزاء كلِّها
   ========================================================================= */
/* (٧٥٤) تصديرُ الجداول — كان منسوخاً في ثماني شاشات. الخليّةُ التي تبدأ بـ = + - @ تُسبَق بـ '
   فلا يُنفّذها Excel معادلةً (حقنُ CSV: اسمُ طالبٍ يبدأ بـ «=» كان يُفتح أمراً في جهاز المدير) */
function csvCell(v) {
  let t = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+([.,]\d+)?%?$/.test(t)) t = "'" + t;
  return '"' + t.replace(/"/g, '""') + '"';
}
function csvDownload(table, fileName) {
  const csv = "\uFEFF" + table.map(r => r.map(csvCell).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = /\.csv$/i.test(fileName) ? fileName : fileName + ".csv";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/* نسخُ جدولٍ (الصفُّ الأوّل عناوين) إلى الحافظة مفصولاً بـ Tab — يُلصق في Excel أعمدةً */
function tsvCopy(table) {
  const txt = table.map(r => r.map(v => v == null ? "" : String(v)).join("\t")).join("\n");
  const done = () => showToast("نُسخ " + (table.length - 1) + " صفاً", "success");
  const fail = () => showToast("تعذّر النسخ", "warn");
  if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(done).catch(fail); return; }
  const ta = document.createElement("textarea");
  ta.value = txt; document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); done(); } catch (e) { fail(); }
  ta.remove();
}
/* (٧٥٤) أيقونةُ «لا توجد بيانات» في الجداول الفارغة — كانت مكتوبةً يدوياً في كلّ جدول */
function noDataIcon(size) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <ellipse cx="10" cy="5.5" rx="7" ry="2.8"/><path d="M3 5.5v5c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-5"/>
            <path d="M3 10.5v5c0 1.5 3.1 2.8 7 2.8 .6 0 1.2 0 1.8-.1"/>
            <circle cx="17.5" cy="17" r="4.6" fill="currentColor" stroke="none"/>
            <path d="M16 15.5l3 3M19 15.5l-3 3" stroke="#fff" stroke-width="1.7"/></svg>`;
}
/* (٧٥٤) حلقةُ النسبة في لوحات التحكّم — كانت منسوخةً في خمس لوحات. pct للقوس، وtext ما يُكتب وسطَها */
function donutSvg(pct, text) {
  const circ = 2 * Math.PI * 52;
  return `<svg class="donut" viewBox="0 0 130 130">
      <circle cx="65" cy="65" r="52" fill="none" stroke="var(--border-soft)" stroke-width="12"/>
      <circle cx="65" cy="65" r="52" fill="none" stroke="var(--brand-main)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - (Number(pct) || 0) / 100)).toFixed(1)}" transform="rotate(-90 65 65)"/>
      <text class="donut-num" x="65" y="72" text-anchor="middle">${text}</text>
    </svg>`;
}
/* صفُّ الحضور وبطاقةُ العدد في لوحات التحكّم — قالبٌ واحدٌ لكلّ اللوحات (٧٥٣).
   كانا منسوخَين حرفياً في أربع لوحات (المنشأة · نظرة الطلاب · المعلّم · الطالب). */
function attRowHtml(r) {
  return `<div class="att-row ${r.cls}${r.head ? " att-row-head" : ""}">
      <div class="ar-right"><span class="ar-ico">${ic(r.ico, r.head ? 22 : 20)}</span><span class="ar-label">${r.label}</span><span class="ar-count">(${r.num})</span></div>
      <span class="ar-pct">${r.pct}%</span>
    </div>`;
}
/* title اختياريّ ويُهرَّب هنا */
function factCardHtml(f, title) {
  return `<button type="button" class="facility-card ${f.tint}" data-action="nav" data-page="${f.page}"${title ? ` title="${esc(title)}"` : ""}>
      <div class="fc-num">${f.num}</div>
      <div class="fc-body"><span class="fc-ico">${ic(f.icon, 22)}</span><span class="fc-label">${f.label}</span></div>
    </button>`;
}

/* =========================================================================
   (٧٥٦) الخطأُ المتوقَّع لا يُبتلع بصمت
   -------------------------------------------------------------------------
   كانت كتلُ catch فارغةً في ٣٨١ موضعاً: يقع العطلُ فلا يُرى ولا يُشخَّص. وما يُتوقَّع
   فشلُه (تخزينٌ محجوب · عنصرٌ أُزيل من الشاشة · صوتٌ لا يُشغَّل) لا يوقف الشاشة ولا
   يُزعج المستخدم — لكنّه يُسجَّل باسم موضعه في الكونسول بمستوى «التفاصيل» (debug)،
   فيظهر لمن يشخّص وحدَه.
   ========================================================================= */
function softFail(where, e) {
  try { console.debug("[" + where + "]", e && e.message ? e.message : e); } catch (_) { /* لا كونسول */ }
}

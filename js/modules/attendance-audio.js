/* =========================================================================
   ذات القرآنية — الحضور اليومي · القرآن المسموع · نقل الطالب · التاريخ المختار
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";
/* (٧٥٩) نطاقٌ خاصّ: ما لا يُستعمل خارجَ هذا الملف لا يصير عامّاً. والمُصدَّرُ في آخره */
(function () {

/* =========================================================================
   الحضور اليومي — نموذج البيانات والدوال المساعدة
   -------------------------------------------------------------------------
   لم يكن في المشروع أي كتابة لمجموعة attendance؛ صفحة الإدارة نفسها كانت
   تعلن ذلك في ملاحظتها. فهذا هو النموذج المعتمَد من الآن:

     مجموعة: attendance
     معرّف المستند: "<التاريخ>__<معرّف الطالب>"   مثال: 2026-07-30__1712
     الحقول:
       id         نفس معرّف المستند (يلزم لأن persistSet يستخدم obj.id)
       date       "YYYY-MM-DD" ميلادي — نفس ما تستعمله بقية الصفحات
       studentId  معرّف الطالب
       student    اسم الطالب      (النموذج مزدوج: معرّفات وأسماء معاً)
       circleId   معرّف الحلقة
       circle     اسم الحلقة
       complexId  معرّف المجمع
       status     حاضر · غائب · متأخر · مستأذن
       by         بريد المعلم الذي سجّل
       ts         ختم زمني

   المعرّف مركّب من التاريخ والطالب عمداً: تسجيل نفس اليوم مرتين يستبدل
   السجل ولا ينشئ ثانياً، فلا تتكرر السجلات مهما ضغط المعلم.
   ========================================================================= */

const ATT_STATES = ["حاضر", "متأخر", "مستأذن", "غائب"];
const ATT_TINT   = { "حاضر": "t-green", "متأخر": "t-amber", "مستأذن": "t-blue", "غائب": "t-red" };

/* حالاتُ الاختيار في شاشة التحضير: «غائب» ليست منها بطلبٍ صريح — لا أحدَ
   يجلس يختار الغيابَ طالباً طالباً. المعلّمُ يسجّل من حضر، ومن بقي بلا
   حالةٍ يُعلَّم غائباً دفعةً واحدةً بزرّ «الباقي غائب».

   والقيمةُ «غائب» نفسُها باقيةٌ في ATT_STATES كما هي ولم تُحذف: العدّاداتُ
   والتقاريرُ ورسائلُ أولياء الأمور وشاشاتُ الإدارة لم يتغيّر فيها شيء. */
const ATT_PICK = ATT_STATES.filter(x => x !== "غائب");

/* =========================================================================
   إعدادات التحضير — جهةُ التحضير · مهلةُ التعديل · تسميةُ الحالات
   -------------------------------------------------------------------------
   المواصفات:
     • «يتيح النظام خياراً في إعدادات كل حلقة لتحديد من يملك صلاحية تحضير
       الطلاب: المعلم فقط، أم المشرف/الإدارة فقط، أم كلا الطرفين».
     • «بعد حفظ المعلم للتحضير يمنحه النظام مهلة يحددها مدير النظام (٣٠
       دقيقة أو ساعة)، بعدها تُقفل شاشة التحضير ولا يعدّل إلا عن طريق الإدارة».
     • «إضافة أو تعديل أو إعادة تسمية حالات الحضور، وربط كل مسمّى بحالته
       التقنية الأساسية — مثلاً: حاضر ولم يسمّع = [حاضر] في الدوام، ويترتّب
       عليه [عجز وتأخّر] في الخطط».

   الحالةُ المحفوظة تبقى إحدى الأربع (قاعدة attendance لا تقبل غيرها، وكلُّ
   التقارير تقرؤها)، ويُضاف إليها kind حين تكون مسمّىً مخصّصاً.
   ========================================================================= */
const ATT_WHO = [
  { k: "both",    h: "المعلم والمشرف معاً" },
  { k: "teacher", h: "المعلم فقط" },
  { k: "staff",   h: "المشرف / الإدارة فقط" }
];
const ATT_EFFECTS = [
  { k: "base",    h: "كالحالة الأساسية" },
  { k: "deficit", h: "يُحسب عجزاً ويُعوَّض غداً" },
  { k: "exempt",  h: "يُعفى من واجب اليوم" }
];

function attCfg(mid) {
  const s = cfgFor(mid);
  return {
    who: ATT_WHO.some(x => x.k === s.attWho) ? s.attWho : "both",
    editMin: Math.max(0, Number(s.attEditMin) || 0),
    labels: s.attLabels || {},
    custom: Array.isArray(s.attCustom) ? s.attCustom.filter(x => x && x.k) : []
  };
}

function attCustomOf(kind) {
  if (!kind) return null;
  return attCfg().custom.find(x => String(x.k) === String(kind)) || null;
}

/* الاسمُ المعروض: المسمّى المخصّص، وإلا ما سُمّيت به الحالة، وإلا اسمُها */
function attLabel(status, kind) {
  const c = attCustomOf(kind);
  if (c) return c.h;
  const l = attCfg().labels[String(status || "")];
  return l ? String(l) : String(status || "");
}
window.attLabel = attLabel;

/* جهةُ التحضير: إعدادُ الحلقة، وإلا الإعدادُ العام */
function attWhoOf(circleId) {
  const c = (cur("circles") || []).find(x => String(x.id) === String(circleId || "")) ||
            (DB.circles || []).find(x => String(x.id) === String(circleId || ""));
  const v = c && c.attWho;
  return ATT_WHO.some(x => x.k === v) ? v : attCfg(c && c.mosqueId).who;
}

/* =========================================================================
   حالةُ حضور الطالب في يومٍ — ومنها يُعرف أغائبٌ هو
   -------------------------------------------------------------------------
   «عندما يضع المعلّمُ أنّ الطالب غائبٌ لا يُسمِّع له، ويكون على اسمه علامةٌ
   تبيّن أنّه غائبٌ أو مستأذن». فتُقرأ الحالةُ من سجلّ الحضور مرّةً واحدةً
   وتُستعمل في الحارس وفي العلامات — قراءةٌ محضة.
   ========================================================================= */
function attStatusOf(studentId, dateISO) {
  const d = String(dateISO || (attDate()));
  const r = dbArr("attendance")
    .filter(x => x && String(x.studentId) === String(studentId) && String(x.date) === d)
    .sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0))[0];
  return r ? { status: String(r.status || ""), kind: r.kind || "", rec: r } : null;
}

/* الغيابُ وأخواتُه: ما لا يكون الطالبُ فيه حاضراً في الحلقة */
function attIsAbsent(status) {
  const v = String(status || "");
  return v === "غائب" || v === "مستأذن" || v === "معذور";
}

/* علامةُ الغياب: شريطٌ ظاهرٌ على بطاقة الطالب وفي صفحته هو */
function attAbsentBar(studentId, dateISO, forStudent) {
  const a = attStatusOf(studentId, dateISO);
  if (!a || !attIsAbsent(a.status)) return "";
  const lbl = attLabel(a.status, a.kind);
  const ico = attStateIcon(a.status);
  return `<div class="att-bar ${esc((typeof ATT_TINT !== "undefined" &&
      ATT_TINT[a.status]) || "t-amber")}">
    ${ic(ico, 16)}<strong>${esc(forStudent ? ("سُجِّلتَ اليومَ: " + lbl)
      : ("مُسجَّلٌ اليومَ: " + lbl))}</strong>
    <small>${esc(forStudent ? "لا تسميعَ لك اليوم — راجع معلّمك إن حضرت"
      : "لا تسميعَ له اليوم حتى يُبدَّل تحضيرُه")}</small></div>`;
}

/* هل يُسمَّع لهذا الطالب اليوم؟ الغائبُ لا يُسمَّع له */
function attBlocksRecite(studentId, dateISO, silent) {
  const a = attStatusOf(studentId, dateISO);
  if (!a || !attIsAbsent(a.status)) return false;
  if (!silent) {
    showToast("الطالبُ مُسجَّلٌ اليومَ «" +
      (attLabel(a.status, a.kind)) +
      "» — لا تسميعَ له. غيّر تحضيرَه إن حضر.", "warn");
  }
  return true;
}

/* هل يحضّر هذا المستخدم في هذه الحلقة؟ المالكُ يبقى مخرجاً للطوارئ */
function attMayTake(circleId, silent) {
  const r = meUser().role || "";
  if (r === "owner") return true;
  const mode = attWhoOf(circleId);
  const isT = r === "teacher";
  const ok = mode === "both" || (mode === "teacher" ? isT : !isT);
  if (!ok && !silent) {
    showToast(mode === "teacher" ? "تحضير هذه الحلقة للمعلم وحده"
                                 : "تحضير هذه الحلقة للمشرف والإدارة وحدهم", "warn");
  }
  return ok;
}

/* مهلةُ التعديل: للمعلّم وحده، من أوّل حفظٍ للسجلّ — والإدارةُ تعدّل بعدها */
function attEditOpen(rec, silent) {
  if (!rec) return true;
  const r = meUser().role || "";
  if (r !== "teacher") return true;
  /* صلاحيةُ البطاقة «تعديل التحضير بعد اعتماد الحلقة» (attEdit) — كانت
     تُعرض في بطاقة المعلّم ولا يقرؤها شيء، فيعدّل من أطفأتها الإدارة (٤٣٢).
     والقاعدةُ على الخادم تقرأ المفتاحَ نفسَه. */
  if (!teacherCan("attEdit")) {
    if (!silent) showToast("تعديلُ التحضير المحفوظ غيرُ متاحٍ في صلاحياتك — التعديل من الإدارة", "warn");
    return false;
  }
  const m = attCfg().editMin;
  if (!m) return true;
  const t0 = Number(rec.firstTs || rec.ts) || 0;
  const open = !t0 || (Date.now() - t0) <= m * 60000;
  if (!open && !silent) {
    showToast("انتهت مهلة التعديل (" + toArabicDigits(m) + " دقيقة) — التعديل من الإدارة", "warn");
  }
  return open;
}

/* ---------------- الضبط ---------------- */
function attCfgPersist(msg) {
  const s = DB.settings || (DB.settings = {});
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => { showToast(ok === false ? "تعذّر الحفظ" : (msg || "حُفظت إعدادات التحضير"),
                            ok === false ? "warn" : "success"); mount(); });
}
window.attCfgSave = function () {
  if (!cfgCanEdit()) { showToast("إعدادات التحضير للإدارة العليا ومدير المسجد", "warn"); return; }
  const s = DB.settings || (DB.settings = {});
  const who = val("#ac_who");
  if (ATT_WHO.some(x => x.k === who)) s.attWho = who;
  const m = Number(val("#ac_min"));
  s.attEditMin = isFinite(m) && m >= 0 ? Math.round(m) : 0;
  const labels = {};
  ATT_STATES.forEach((st, i) => {
    const v = String(val("#ac_l" + i) || "").trim();
    if (v && v !== st) labels[st] = v;
  });
  s.attLabels = labels;
  /* المسمّياتُ المخصّصة: الاسمُ مطلوب، والأساسيةُ من الأربع */
  const rows = [...document.querySelectorAll(".ac-custom")];
  const out = [];
  for (const row of rows) {
    const h = String((row.querySelector(".ac-h") || {}).value || "").trim();
    const b = (row.querySelector(".ac-b") || {}).value;
    const e = (row.querySelector(".ac-e") || {}).value;
    if (!h) { showToast("اكتب اسم كلّ حالةٍ مخصّصة أو احذفها", "warn"); return; }
    if (ATT_STATES.indexOf(b) < 0) return;
    out.push({ k: row.dataset.k, h, base: b, effect: ATT_EFFECTS.some(x => x.k === e) ? e : "base" });
  }
  s.attCustom = out;
  attCfgPersist();
};
window.attCustomAdd = function () {
  if (!cfgCanEdit()) return;
  const s = DB.settings || (DB.settings = {});
  const list = Array.isArray(s.attCustom) ? s.attCustom.slice() : [];
  list.push({ k: "c" + Date.now(), h: "", base: "حاضر", effect: "deficit" });
  s.attCustom = list;
  mount();
};
window.attCustomDel = function (k) {
  if (!needDelOk("هذه الحالة", function () { window.attCustomDel(k); })) return;
  if (!cfgCanEdit()) return;
  const s = DB.settings || (DB.settings = {});
  s.attCustom = (s.attCustom || []).filter(x => String(x.k) !== String(k));
  mount();
};

function setPanelAttCfg() {
  const c = attCfg();
  const ro = !cfgCanEdit();
  return `<div class="card" style="margin-top:18px">
    <div class="fac-toolbar">
      <div><strong style="font-size:15px">إعدادات التحضير</strong>
        <div class="muted" style="font-size:11.5px;margin-top:2px">
          من يحضّر، ومهلةُ تعديل المعلّم، وأسماءُ حالات الحضور</div></div>
    </div>
    <div class="form-grid" style="padding:0 16px 12px">
      <div class="field"><label>جهة التحضير (افتراضياً)</label>
        <select id="ac_who"${ro ? " disabled" : ""}>${ATT_WHO.map(x =>
          `<option value="${x.k}"${x.k === c.who ? " selected" : ""}>${esc(x.h)}</option>`).join("")}</select>
        <small style="font-size:11px;color:var(--text-faint)">ويُخصَّص لكلّ حلقةٍ من تعديل بياناتها</small></div>
      <div class="field"><label>مهلة تعديل المعلّم (دقيقة)</label>
        <input id="ac_min" type="number" min="0" dir="ltr" value="${esc(c.editMin)}"${ro ? " disabled" : ""}>
        <small style="font-size:11px;color:var(--text-faint)">٠ = بلا حدّ · تبدأ من أوّل حفظ، وبعدها التعديل للإدارة</small></div>
    </div>
    <div style="padding:0 16px 6px"><strong style="font-size:13px">أسماء الحالات الأساسية</strong></div>
    <div class="form-grid" style="padding:0 16px 10px">
      ${ATT_STATES.map((st, i) => `<div class="field"><label>${esc(st)}</label>
        <input id="ac_l${i}" value="${esc(c.labels[st] || st)}"${ro ? " disabled" : ""}></div>`).join("")}
    </div>
    <div style="padding:0 16px 6px;display:flex;align-items:center;gap:8px">
      <strong style="font-size:13px">حالات مخصّصة</strong>
      <small class="muted">مثال: «حاضر ولم يسمّع» ← أساسيّتها «حاضر» · أثرها «عجز يُعوَّض»</small>
      ${ro ? "" : `<button class="fac-tbtn add" onclick="window.attCustomAdd()" title="إضافة حالة"
        style="margin-inline-start:auto">+</button>`}
    </div>
    <div style="padding:0 16px 12px">
      ${c.custom.length ? c.custom.map(x => `<div class="ac-custom proc-edit" data-k="${esc(x.k)}">
        <input class="ac-h" value="${esc(x.h)}" placeholder="اسم الحالة"${ro ? " disabled" : ""}>
        <select class="ac-b"${ro ? " disabled" : ""}>${ATT_STATES.map(b =>
          `<option${b === x.base ? " selected" : ""}>${esc(b)}</option>`).join("")}</select>
        <select class="ac-e"${ro ? " disabled" : ""}>${ATT_EFFECTS.map(e =>
          `<option value="${e.k}"${e.k === (x.effect || "base") ? " selected" : ""}>${esc(e.h)}</option>`).join("")}</select>
        ${ro ? "" : `<button class="row-btn cp-danger" onclick="window.attCustomDel('${jsAttr(x.k)}')" title="حذف">${ic("trash", 14)}</button>`}
      </div>`).join("") : `<div class="muted" style="font-size:12.5px">لا حالات مخصّصة.</div>`}
    </div>
    ${ro ? "" : `<div style="padding:0 16px 16px">
      <button class="btn btn-primary btn-sm" onclick="window.attCfgSave()">حفظ إعدادات التحضير</button></div>`}
  </div>`;
}

/* =========================================================================
   القرآنُ الكريم المسموع — أربعةُ قرّاءٍ بأصواتهم
   -------------------------------------------------------------------------
   المواصفات: «أريد إضافة نظام متكامل للقرآن الكريم المسموع… المنشاوي ←
   ١١٤ سورة بصوته وحدَه… لا تخلط أصوات القرّاء… لا تكتب ٤٥٦ رابطاً يدوياً».

   • مصدرُ الصوت: المكتبة الصوتية للقرآن الكريم (MP3Quran.net). تحقّقتُ من
     صفحات القرّاء الأربعة: كلٌّ منهم ١١٤ سورةً كاملة، والملفُّ باسمٍ من
     ثلاثة أرقامٍ بأصفارٍ بادئة. والموقعُ ينشر API للمطوّرين فالبثُّ منه
     مقصودٌ مأذونٌ به — ولا ينشر ترخيصاً يبيح إعادةَ الاستضافة، فلا تُنسخ
     ملفاتُه إلى Firebase Storage ولا يُعرض زرُّ تحميل. والمفتاحُ
     allowDownload يفتحه في سطرٍ متى حصلت الإدارةُ على إذنٍ خطّيّ.

   • الصور: لم يُوجد مصدرٌ بترخيصٍ واضحٍ لصور المشايخ، فالبطاقةُ بهويّة
     المشروع — حرفُ الاسم في إطارٍ مزخرف. وحقلُ image يقبل صورةً مرخَّصةً
     متى وُجدت بلا تغييرٍ آخر.

   • السور: تُقرأ من quran/surahs.json القائم (QSURAHS) — لا قائمةَ ثانية.
     ولا يُولَّد رابطٌ إلا عند الحاجة، ولا يُحمَّل صوتٌ إلا عند الضغط على
     «تشغيل».
   ========================================================================= */
const QA_RECITERS = [
  { id: "minshawi", name: "محمد صديق المنشاوي", nameEn: "Al-Minshawi",
    riwaya: "حفص عن عاصم — مرتَّل", letter: "م",
    desc: "من أعلام التلاوة المصرية، صاحبُ الصوت الخاشع والأداء المتمهّل.",
    base: "https://cdn.mp3quran.net/download/audio/muhammad-minshawi/r1/", image: "",
    /* التلاوةُ آيةً آية من everyayah.com — تحقّقتُ من مجلَّد كلِّ قارئٍ
       بعينه. ومعرّفُ Quran.com (ayahApi) باقٍ مسلكاً احتياطياً لمن لا
       مجلَّدَ له، ولا يُستعمل ما دام للقارئ ayahBase. */
    ayahApi: 9, ayahBase: "https://everyayah.com/data/Minshawy_Murattal_128kbps/" },
  { id: "husary", name: "محمود خليل الحصري", nameEn: "Al-Husary",
    riwaya: "حفص عن عاصم — مرتَّل", letter: "ح",
    desc: "شيخُ عموم المقارئ المصرية، وأضبطُ التلاوات المسجَّلة أداءً للتجويد.",
    /* نقل المصدرُ ملفَّاته إلى cdn.mp3quran.net، فسقط server13 القديم.
       الرابطُ أدناه هو ما تعرضه صفحةُ القارئ في mp3quran.net نفسِها. */
    base: "https://cdn.mp3quran.net/download/audio/mahmoud-husary/r1/",
    image: "", ayahApi: 6,
    ayahBase: "https://everyayah.com/data/Husary_128kbps/" },
  { id: "hudhaify", name: "علي بن عبدالرحمن الحذيفي", nameEn: "Al-Hudhaify",
    riwaya: "حفص عن عاصم", letter: "ع",
    desc: "إمامُ المسجد النبويّ، تلاوةٌ هادئةٌ واضحةُ المخارج.",
    base: "https://cdn.mp3quran.net/download/audio/ali-hudhaifi/r1/", image: "",
    /* لا تلاوةَ له آيةً آية في Quran.com — تحقّقتُ من فهرس التلاواتِ هناك
       فوجدتُه بالسورة وحدَها. وله في everyayah.com ملفُّ كلِّ آيةٍ على حدة،
       فيُبثّ منه بثّاً ولا يُنسخ إلى خوادمنا. واسمُ الملفّ: سورةٌ ثلاثُ
       خاناتٍ ثمّ آيةٌ ثلاثُ خانات. */
    ayahApi: 0, ayahBase: "https://everyayah.com/data/Hudhaify_128kbps/" },
  { id: "tunaiji", name: "خليفة الطنيجي", nameEn: "Al-Tunaiji",
    riwaya: "حفص عن عاصم", letter: "خ",
    desc: "قارئٌ إماراتيٌّ معاصر، تلاوةٌ نديّةٌ مطمئنّة.",
    base: "https://cdn.mp3quran.net/download/audio/khalifa-tunaiji/r1/", image: "",
    ayahApi: 161, ayahBase: "https://everyayah.com/data/khalefa_al_tunaiji_64kbps/" }
];
/* زرُّ التحميل: أذنت به الإدارةُ صراحةً. والرابطُ هو رابطُ التحميل الذي
   يعرضه المصدرُ نفسُه لزوّاره — لا نسخةَ في خوادمنا ولا إعادةَ استضافة. */
const QA_ALLOW_DOWNLOAD = true;

/* أسماءُ السور بالإنجليزية — ما ينقص surahs.json وحدَه، بلا تكرارِ سواه */
const QA_EN = ("Al-Fatihah,Al-Baqarah,Aal-Imran,An-Nisa,Al-Ma'idah,Al-An'am,Al-A'raf,Al-Anfal," +
"At-Tawbah,Yunus,Hud,Yusuf,Ar-Ra'd,Ibrahim,Al-Hijr,An-Nahl,Al-Isra,Al-Kahf,Maryam,Ta-Ha," +
"Al-Anbiya,Al-Hajj,Al-Mu'minun,An-Nur,Al-Furqan,Ash-Shu'ara,An-Naml,Al-Qasas,Al-Ankabut," +
"Ar-Rum,Luqman,As-Sajdah,Al-Ahzab,Saba,Fatir,Ya-Sin,As-Saffat,Sad,Az-Zumar,Ghafir,Fussilat," +
"Ash-Shura,Az-Zukhruf,Ad-Dukhan,Al-Jathiyah,Al-Ahqaf,Muhammad,Al-Fath,Al-Hujurat,Qaf," +
"Adh-Dhariyat,At-Tur,An-Najm,Al-Qamar,Ar-Rahman,Al-Waqi'ah,Al-Hadid,Al-Mujadilah,Al-Hashr," +
"Al-Mumtahanah,As-Saff,Al-Jumu'ah,Al-Munafiqun,At-Taghabun,At-Talaq,At-Tahrim,Al-Mulk," +
"Al-Qalam,Al-Haqqah,Al-Ma'arij,Nuh,Al-Jinn,Al-Muzzammil,Al-Muddaththir,Al-Qiyamah,Al-Insan," +
"Al-Mursalat,An-Naba,An-Nazi'at,Abasa,At-Takwir,Al-Infitar,Al-Mutaffifin,Al-Inshiqaq," +
"Al-Buruj,At-Tariq,Al-A'la,Al-Ghashiyah,Al-Fajr,Al-Balad,Ash-Shams,Al-Layl,Ad-Duha," +
"Ash-Sharh,At-Tin,Al-Alaq,Al-Qadr,Al-Bayyinah,Az-Zalzalah,Al-Adiyat,Al-Qari'ah,At-Takathur," +
"Al-Asr,Al-Humazah,Al-Fil,Quraysh,Al-Ma'un,Al-Kawthar,Al-Kafirun,An-Nasr,Al-Masad," +
"Al-Ikhlas,Al-Falaq,An-Nas").split(",");

/* صورُ المشايخ: لا يُشحن مع النظام شيءٌ منها — ترخيصُها غيرُ معلوم.
   وتضبطها الإدارةُ بروابطَ تملكها، فتُحفظ في settings/general وتعلو
   الفارغَ في التعريف. */
function qaImages() {
  const s = (DB.settings || {}).qaImages;
  return s && typeof s === "object" ? s : {};
}
function qaReciter(id) {
  const r = QA_RECITERS.find(x => x.id === String(id));
  if (!r) return null;
  const img = qaImages()[r.id];
  return img ? Object.assign({}, r, { image: String(img) }) : r;
}

/* رقمُ السورة ← اسمُ الملفّ: ثلاثةُ أرقامٍ بأصفارٍ بادئة */
function qaPad3(n) {
  const v = Math.max(1, Math.min(114, Number(n) || 0));
  return (v < 10 ? "00" : v < 100 ? "0" : "") + v;
}

/* ترقيمُ الآية ثلاثَ خانات — بلا حدِّ السور (١١٤)، فأطولُ سورةٍ ٢٨٦ آية.
   قياسُه على qaPad3 كان يقصُّ كلَّ آيةٍ بعد الرابعةَ عشرةَ بعد المئة. */
function qaPad3a(n) {
  const v = Math.max(1, Math.min(999, Number(n) || 0));
  return (v < 10 ? "00" : v < 100 ? "0" : "") + v;
}

/* الرابطُ يُولَّد ولا يُكتب: ٤٥٦ رابطاً من أربعة تعريفات */
function qaUrl(reciterId, surahNumber) {
  const r = qaReciter(reciterId);
  if (!r) return "";
  const n = Number(surahNumber);
  if (!(n >= 1 && n <= 114)) return "";
  return r.base + qaPad3(n) + ".mp3";
}
window.qaUrl = qaUrl;

/* سورُ قارئٍ بعينه — من فهرس المشروع نفسِه لا من قائمةٍ ثانية */
function getReciterSurahs(reciterId) {
  const r = qaReciter(reciterId);
  if (!r) return [];
  const list = (typeof QSURAHS !== "undefined" && QSURAHS) ? QSURAHS : [];
  if (!list.length) return [];
  return list.map(s => ({
    reciterId: r.id,
    surahNumber: Number(s.i),
    name: s.n,
    englishName: QA_EN[Number(s.i) - 1] || "",
    ayahs: Number(s.a) || 0,
    page: Number(s.p) || 0,
    audioUrl: qaUrl(r.id, s.i),
    status: "ok"
  }));
}
window.getReciterSurahs = getReciterSurahs;

/* =========================================================================
   التلاوةُ آيةً آية داخل المصحف التفاعليّ
   -------------------------------------------------------------------------
   المواصفات: «أريد أن يستطيع المستخدم فتح المصحف واختيار القارئ وتشغيل
   التلاوة والاستماع أثناء قراءة الآيات… تحديدُ الآية الحالية وتمييزُها
   والانتقالُ إليها وتكرارُها».

   المصدر: واجهةُ Quran.com (`/recitations/{id}/by_chapter/{n}`) وهي توثّق
   ناتجَها `{ audio_files: [{ verse_key, url }] }`. ولا يُخمَّن شيء: ما
   يعود مطلقاً يُستعمل كما هو، وما يعود نسبياً يُسبق بمضيف الملفّات. ومن
   لا تلاوةَ آيةٍ له عند المصدر (الحذيفي) لا يُشغَّل بالآية ويُقال ذلك
   صراحةً، ولا يُصطنع له مصدر.

   وتمييزُ الآية بسمة data-k التي تحمل «سورة:آية:كلمة» في كلّ كلمة.
   ========================================================================= */
const QA_AYAH_API  = "https://api.quran.com/api/v4/recitations/";
const QA_AYAH_HOST = "https://verses.quran.com/";
const QA_AYAH_CACHE = {};          /* "rid|surah" → [{s,a,url}] */

/* هل لهذا القارئ تلاوةٌ آيةً آية؟ مصدران: فهرسُ Quran.com (ayahApi)،
   وملفّاتُ everyayah.com (ayahBase). ومن لا مصدرَ له لا يُشغَّل بالآية. */
function qaHasAyah(r) { return !!(r && (r.ayahApi || r.ayahBase)); }
window.qaHasAyah = qaHasAyah;

/* عددُ آيات سورةٍ من قائمة السور القائمة — لا جدولَ ثانٍ.
   وقد يُفتح المصحفُ قبل تحميل الفهرس، فيُحمَّل هنا مرّةً ويُنتظر. */
async function qaAyahCount(surah) {
  const n = Number(surah) || 0;
  if (!n) return 0;
  if (!QSURAHS && typeof window.Quran !== "undefined" && window.Quran.surahs) {
    try { QSURAHS = await window.Quran.surahs(); } catch (e) { return 0; }
  }
  if (!QSURAHS) return 0;
  const x = QSURAHS.find(y => Number(y.i) === n);
  return x ? Number(x.a) || 0 : 0;
}

function qaAyahAbs(u) {
  const s = String(u || "");
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return QA_AYAH_HOST + s.replace(/^\/+/, "");
}

/* آياتُ سورةٍ بصوت قارئ — تُجلب مرّةً وتُحفظ، ولا تُجلب قبل الطلب */
async function qaAyahLoad(rid, surah) {
  const r = qaReciter(rid);
  if (!qaHasAyah(r)) return null;
  const key = rid + "|" + surah;
  if (QA_AYAH_CACHE[key]) return QA_AYAH_CACHE[key];

  /* مصدرٌ باسمِ ملفٍّ منتظم: تُبنى الروابطُ من عدد آيات السورة، فلا طلبَ
     شبكةٍ لفهرسٍ ولا انتظار. ولا يُنسخ ملفٌّ — البثُّ من المصدر نفسِه. */
  if (r.ayahBase) {
    const cnt = await qaAyahCount(surah);
    if (!cnt) return null;
    const out = [];
    for (let a = 1; a <= cnt; a++) {
      out.push({ s: Number(surah), a: a,
                 url: r.ayahBase + qaPad3(surah) + qaPad3a(a) + ".mp3" });
    }
    QA_AYAH_CACHE[key] = out;
    return out;
  }

  const url = QA_AYAH_API + r.ayahApi + "/by_chapter/" + Number(surah) +
              "?per_page=300";
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const j = await res.json();
    const arr = (j && j.audio_files ? j.audio_files : []).map(function (f) {
      const vk = String(f.verse_key || "").split(":");
      return { s: Number(vk[0]) || Number(surah), a: Number(vk[1]) || 0,
               url: qaAyahAbs(f.url || f.audio_url) };
    }).filter(x => x.a > 0 && x.url);
    if (!arr.length) throw new Error("لا آياتٍ في الناتج");
    QA_AYAH_CACHE[key] = arr;
    return arr;
  } catch (e) {
    console.warn("تلاوةُ الآيات:", rid, surah, e);
    return null;
  }
}
window.qaAyahLoad = qaAyahLoad;

/* حالُ الاستماع داخل المصحف */
/* panel: لوحةُ الاستماع مفتوحةٌ داخلَ شريطِ القارئ السفليّ */
const MUSA = { on: false, rid: "", s: 0, a: 0, list: null, i: -1, repeat: false,
               busy: false, lim: null, panel: false };
window.MUSA = MUSA;

function qaAyahHi(s, a) {
  try {
    document.querySelectorAll(".mus-w.mus-now").forEach(e => e.classList.remove("mus-now"));
    if (!s || !a) return;
    const sel = '.mus-w[data-k^="' + s + ':' + a + ':"]';
    const els = document.querySelectorAll(sel);
    els.forEach(e => e.classList.add("mus-now"));
    if (els[0] && els[0].scrollIntoView) {
      els[0].scrollIntoView({ block: "center", behavior: "smooth" });
    }
  } catch (e) { softFail("qaAyahHi", e); }
}

/* تشغيلُ آيةٍ بعينها ثمّ ما بعدها — أو تكرارُها إن طُلب */
window.qaAyahPlay = async function (s, a) {
  if (!MUSA.rid) { showToast("اختر القارئ أولاً", "warn"); return; }
  const r = qaReciter(MUSA.rid);
  if (!qaHasAyah(r)) {
    showToast("هذا القارئ لا تتوفّر له تلاوةٌ بالآية — استمع إليه بالسورة من «المسموع»", "warn");
    return;
  }
  if (MUSA.busy) return;
  MUSA.busy = true;
  try {
    if (MUSA.s !== Number(s) || !MUSA.list) {
      const list = await qaAyahLoad(MUSA.rid, s);
      if (!list) {
        showToast("تعذّر جلبُ تلاوة الآيات — تحقّق من اتصالك", "warn");
        MUSA.busy = false; return;
      }
      MUSA.list = list; MUSA.s = Number(s);
    }
  } finally { MUSA.busy = false; }

  const i = MUSA.list.findIndex(x => Number(x.a) === Number(a));
  if (i < 0) { showToast("لم تُوجد هذه الآية عند هذا القارئ", "warn"); return; }
  MUSA.i = i; MUSA.a = Number(a);

  const au = qaAudio();
  au.src = MUSA.list[i].url;
  au.playbackRate = qaPrefs().rate;
  au.volume = qaPrefs().vol;
  QA.rid = ""; QA.n = 0;              /* وضعُ الآية لا وضعُ السورة */
  const pr = au.play();
  if (pr && pr.catch) pr.catch(function () {
    showToast("المتصفّح منع التشغيل — اضغط «استماع» مرّةً أخرى", "warn");
  });
  qaAyahHi(MUSA.s, MUSA.a);
  musaBarSync();
};

/* نهايةُ الآية: تُكرَّر أو تُتبع بالتي بعدها — وبصوت القارئ نفسِه */
function qaAyahEnded() {
  if (!MUSA.on || !MUSA.list || MUSA.i < 0) return false;
  if (MUSA.repeat) { window.qaAyahPlay(MUSA.s, MUSA.a); return true; }

  /* حدُّ الواجب: يقف عند آخر آيةٍ منه لا عند آخر السورة */
  const lim = MUSA.lim;
  if (lim && lim.a && Number(MUSA.s) === Number(lim.s) && Number(MUSA.a) >= Number(lim.a)) {
    MUSA.i = -1; MUSA.lim = null; qaAyahHi(0, 0); musaBarSync();
    try { showToast("انتهى واجبك — أحسنت", "success"); } catch (e) { softFail("qaAyahEnded", e); }
    return true;
  }

  const nx = MUSA.list[MUSA.i + 1];
  if (!nx) {
    /* واجبٌ يمتدّ إلى السورة التالية: تُجلب ويُستأنف منها */
    if (lim && Number(lim.s) > Number(MUSA.s)) {
      const ns = Number(MUSA.s) + 1;
      MUSA.list = null;
      window.qaAyahPlay(ns, 1);
      return true;
    }
    MUSA.i = -1; qaAyahHi(0, 0); musaBarSync();
    return true;
  }
  window.qaAyahPlay(MUSA.s, nx.a);
  return true;
}

window.musaPick = function (rid) {
  MUSA.rid = String(rid || "");
  MUSA.list = null; MUSA.s = 0; MUSA.i = -1;
  musaBarSync();
};
window.musaToggleOn = function () {
  MUSA.on = !MUSA.on;
  if (!MUSA.on) { try { qaAudio().pause(); } catch (e) { softFail("musaToggleOn", e); } qaAyahHi(0, 0); }
  showToast(MUSA.on ? "اضغط على أيّ آيةٍ لتبدأ التلاوةُ منها" : "أُغلق وضعُ الاستماع", "info");
  mount();
};
window.musaRepeat = function (on) { MUSA.repeat = !!on; musaBarSync(); };
window.musaStop = function () {
  try { qaAudio().pause(); } catch (e) { softFail("musaStop", e); }
  MUSA.i = -1; MUSA.lim = null; qaAyahHi(0, 0); musaBarSync();
};
/* من أوّل آيةٍ في الصفحة المعروضة */
window.musaFromPage = function () {
  const m = mushaf();
  const rows = MUSHAF_CACHE[m.page] || [];
  const first = rows.find(v => v && v.s && v.a);
  if (!first) { showToast("انتظر حتى تُحمَّل الصفحة", "warn"); return; }
  MUSA.on = true;
  window.qaAyahPlay(first.s, first.a);
};
function musaBarSync() {
  try {
    const b = document.querySelector(".musa-state");
    if (b) b.textContent = MUSA.a
      ? "الآية " + toArabicDigits(MUSA.a) : (MUSA.on ? "اختر آية" : "");
  } catch (e) { softFail("musaBarSync", e); }
}

/* شريطُ الاستماع في المصحف — يُدرج داخلَ شريطِ القارئ السفليّ فوقَ أزراره،
   يفتحه زرُّ التشغيل هناك (window.musaPanel) */
function musaBar() {
  if (!stuAppOn("show.audio")) return "";
  const r = MUSA.rid ? qaReciter(MUSA.rid) : null;
  const noAyah = r && !qaHasAyah(r);
  return `<div class="musa-bar${MUSA.on ? " on" : ""}">
    <button type="button" class="musa-btn${MUSA.on ? " on" : ""}" onclick="window.musaToggleOn()">
      ${ic(MUSA.on ? "pause" : "play", 15)} ${MUSA.on ? "إغلاق الاستماع" : "استماع بالآية"}</button>
    <select class="musa-sel" onchange="window.musaPick(this.value)">
      <option value="">— اختر القارئ —</option>
      ${QA_RECITERS.map(x => `<option value="${esc(x.id)}"${
        MUSA.rid === x.id ? " selected" : ""}>${esc(x.name)}${
        qaHasAyah(x) ? "" : " (بالسورة فقط)"}</option>`).join("")}
    </select>
    ${MUSA.on ? `<button type="button" class="musa-btn" onclick="window.musaFromPage()">
        ${ic("book", 14)} من أول الصفحة</button>
      <label class="musa-rep"><input type="checkbox" ${MUSA.repeat ? "checked" : ""}
        onchange="window.musaRepeat(this.checked)"> تكرار الآية</label>
      <button type="button" class="musa-btn" onclick="window.musaStop()">${ic("x", 14)} إيقاف</button>
      <span class="musa-state"></span>` : ""}
    ${noAyah ? `<span class="musa-note">${ic("info", 13)}
      لا تتوفّر تلاوةٌ بالآية لهذا القارئ — استمع إليه بالسورة من «المسموع».</span>` : ""}
  </div>`;
}

/* =========================================================================
   تفضيلاتُ الاستماع — آخرُ موضعٍ والمفضَّلة
   -------------------------------------------------------------------------
   في localStorage كتفضيلات المصحف (mus_prefs): كتابةُ الطالب في فايرستور
   يردّها الخادمُ بقواعده، فلا تُحفظ هناك.
   ========================================================================= */
const QA_PREFS_KEY = "qa_prefs";
let QA_PREFS = null;
function qaPrefs() {
  if (QA_PREFS) return QA_PREFS;
  let o = {};
  try { o = JSON.parse(localStorage.getItem(QA_PREFS_KEY) || "{}") || {}; } catch (e) { softFail("qaPrefs", e); }
  QA_PREFS = { last: o.last || null, fav: Array.isArray(o.fav) ? o.fav : [],
               rate: Number(o.rate) || 1, vol: o.vol == null ? 1 : Number(o.vol),
               auto: o.auto !== false };
  return QA_PREFS;
}
function qaPrefsSave() {
  try { localStorage.setItem(QA_PREFS_KEY, JSON.stringify(qaPrefs())); } catch (e) { softFail("qaPrefsSave", e); }
}
function qaFavKey(rid, n) { return rid + ":" + n; }
function qaIsFav(rid, n) { return qaPrefs().fav.indexOf(qaFavKey(rid, n)) > -1; }
window.qaFavToggle = function (rid, n) {
  const p = qaPrefs(), k = qaFavKey(rid, String(n)), i = p.fav.indexOf(k);
  if (i > -1) p.fav.splice(i, 1); else p.fav.push(k);
  qaPrefsSave();
  showToast(i > -1 ? "أُزيلت من المفضّلة" : "أُضيفت إلى المفضّلة", "success");
  mount();
};

/* =========================================================================
   المشغّل — عنصرُ صوتٍ واحدٌ للنظام كلِّه
   -------------------------------------------------------------------------
   واحدٌ لا أكثر: فلا يختلط صوتُ قارئٍ بآخر مهما تنقّل المستخدم، لأن
   الثاني يوقف الأول بالضرورة. وكلُّ تشغيلٍ يحمل reciterId صاحبَه.
   ========================================================================= */
const QA = { el: null, rid: "", n: 0, playing: false, dur: 0, pos: 0, ready: false };

function qaAudio() {
  if (QA.el) return QA.el;
  const a = new Audio();
  a.preload = "none";                 /* لا يُحمَّل شيءٌ قبل الضغط على تشغيل */
  a.addEventListener("timeupdate", function () {
    QA.pos = a.currentTime || 0; qaBarSync();
    /* آخرُ موضعٍ يُحفظ كلَّ خمس ثوانٍ لا مع كلّ إطار */
    if (Math.floor(QA.pos) % 5 === 0) qaRemember();
  });
  a.addEventListener("loadedmetadata", function () {
    QA.dur = a.duration || 0; QA.ready = true; qaBarSync();
  });
  a.addEventListener("ended", function () {
    try { if (qaAyahEnded()) return; } catch (e) { softFail("qaAudio", e); }
    qaEnded();
  });
  a.addEventListener("error", function () {
    QA.playing = false;
    /* قولُ ما سقط بعينه: سقط مرّتين ولم يُعرف أهو ملفُّ السورة أم الآية.
       واسمُ القارئ معه لأنّ مصدرَ كلِّ قارئٍ على حدة. */
    const inAyah = typeof MUSA !== "undefined" && MUSA.rid && MUSA.a;
    const r = inAyah ? qaReciter(MUSA.rid) : (QA.rid ? qaReciter(QA.rid) : null);
    const who = r ? (r.name || "") : "";
    showToast(inAyah
      ? "تعذّر تشغيل الآية" + (who ? " بصوت " + who : "") + " — تحقّقْ من اتصالك"
      : "تعذّر تشغيل السورة" + (who ? " بصوت " + who : "") + " — تحقّقْ من اتصالك",
      "warn");
    try { console.warn("تعذّر الصوت:", a.src); } catch (e) { softFail("qaAudio", e); }
    qaBarSync();
  });
  a.addEventListener("play",  function () { QA.playing = true;  qaBarSync(); });
  a.addEventListener("pause", function () { QA.playing = false; qaBarSync(); });
  QA.el = a;
  return a;
}

function qaRemember() {
  if (!QA.rid || !QA.n) return;
  const p = qaPrefs();
  p.last = { rid: QA.rid, n: QA.n, t: Math.floor(QA.pos || 0) };
  qaPrefsSave();
}

window.qaPlay = function (rid, n, seek) {
  const url = qaUrl(rid, n);
  if (!url) { showToast("لم يُعثر على هذه السورة", "warn"); return; }
  const a = qaAudio();
  const same = QA.rid === String(rid) && Number(QA.n) === Number(n);
  if (!same) {
    QA.rid = String(rid); QA.n = Number(n);
    QA.dur = 0; QA.pos = 0; QA.ready = false;
    a.src = url;                      /* المصدرُ يُسند الآن لا قبلُ */
  }
  const p = qaPrefs();
  a.playbackRate = p.rate; a.volume = p.vol;
  if (seek != null) { try { a.currentTime = Number(seek) || 0; } catch (e) { softFail("qaPlay", e); } }
  qaBarMount();
  const pr = a.play();
  if (pr && pr.catch) pr.catch(function () {
    showToast("المتصفّح منع التشغيل التلقائيّ — اضغط «تشغيل» مرّةً أخرى", "warn");
  });
  qaRemember();
  qaBarSync();
};
window.qaToggle = function () {
  if (!QA.el || !QA.rid) return;
  if (QA.playing) QA.el.pause(); else window.qaPlay(QA.rid, QA.n);
};
window.qaStop = function () {
  if (!QA.el) return;
  QA.el.pause();
  try { QA.el.currentTime = 0; } catch (e) { softFail("qaStop", e); }
  QA.pos = 0; qaBarSync();
};
/* التالي والسابق — داخل القارئ نفسِه لا غير */
window.qaStep = function (d) {
  if (!QA.rid) return;
  const n = Number(QA.n) + Number(d);
  if (n < 1 || n > 114) { showToast(n < 1 ? "هذه أولى السور" : "هذه آخر السور", "info"); return; }
  window.qaPlay(QA.rid, n);
  mount();
};
window.qaSeek = function (v) {
  if (!QA.el || !QA.dur) return;
  try { QA.el.currentTime = (Number(v) / 100) * QA.dur; } catch (e) { softFail("qaSeek", e); }
};
window.qaRate = function (v) {
  const p = qaPrefs(); p.rate = Number(v) || 1; qaPrefsSave();
  if (QA.el) QA.el.playbackRate = p.rate;
  qaBarSync();
};
window.qaVol = function (v) {
  const p = qaPrefs(); p.vol = Math.max(0, Math.min(1, Number(v) / 100)); qaPrefsSave();
  if (QA.el) QA.el.volume = p.vol;
};
window.qaAuto = function (on) {
  const p = qaPrefs(); p.auto = !!on; qaPrefsSave();
  showToast(p.auto ? "سيتابع إلى السورة التالية" : "سيتوقّف عند نهاية السورة", "info");
};
function qaEnded() {
  QA.playing = false;
  const p = qaPrefs();
  if (p.auto && QA.n < 114) { window.qaPlay(QA.rid, Number(QA.n) + 1); mount(); return; }
  qaBarSync();
}
window.qaResume = function () {
  const l = qaPrefs().last;
  if (!l) return;
  window.qaPlay(l.rid, l.n, l.t);
  QAV.rid = l.rid; mount();
};

function qaClock(s) {
  const t = Math.max(0, Math.floor(Number(s) || 0));
  const m = Math.floor(t / 60), x = t % 60;
  return toArabicDigits((m < 10 ? "0" : "") + m + ":" + (x < 10 ? "0" : "") + x);
}

/* ارتفاعُ الشريط السفليّ يُقاس ولا يُقدَّر: ارتفاعُه من محتواه ومن
   safe-area-inset في الهواتف، فأيُّ رقمٍ ثابتٍ يجعل المشغّلَ يحجبه. */
function qaLift() {
  try {
    const tb = document.querySelector(".tabbar");
    if (!tb) return 0;
    if (getComputedStyle(tb).display === "none") return 0;
    return Math.round(tb.getBoundingClientRect().height || 0);
  } catch (e) { return 0; }
}

/* وعرضُ الشريط الجانبيّ كذلك: في الشاشات العريضة يبدأ المشغّلُ بعده فلا
   يغطّي قائمةَ التنقّل — والقياسُ لا التقدير، فعرضُه متغيّرٌ في المتغيّرات. */
function qaSideGap() {
  try {
    const sb = document.querySelector(".sidebar");
    if (!sb) return 0;
    const st = getComputedStyle(sb);
    if (st.display === "none" || st.position !== "fixed") return 0;
    const r = sb.getBoundingClientRect();
    /* المثبَّتُ خارجَ الشاشة (قائمةُ الهاتف المنزلقة) لا يُزاح له */
    if (r.right <= 0 || r.left >= window.innerWidth) return 0;
    return Math.round(r.width || 0);
  } catch (e) { return 0; }
}

/* شريطُ المشغّل يُحدَّث في مكانه لا بإعادة رسم الصفحة — وإلا انقطع الصوت */
function qaBarSync() {
  try {
    const bar = document.getElementById("qaBar");
    if (!bar) return;
    bar.style.bottom = qaLift() + "px";
    bar.style.insetInlineStart = qaSideGap() + "px";
    const r = qaReciter(QA.rid);
    const nm = (typeof QSURAHS !== "undefined" && QSURAHS)
      ? ((QSURAHS.find(x => Number(x.i) === Number(QA.n)) || {}).n || "") : "";
    bar.classList.toggle("on", !!QA.rid);
    const t = bar.querySelector(".qab-title");
    if (t) t.textContent = nm ? nm + " — " + (r ? r.name : "") : "";
    const pb = bar.querySelector(".qab-range");
    if (pb) pb.value = QA.dur ? String(Math.round(QA.pos / QA.dur * 100)) : "0";
    const tm = bar.querySelector(".qab-time");
    if (tm) tm.textContent = qaClock(QA.pos) + " / " + qaClock(QA.dur);
    const pl = bar.querySelector(".qab-play");
    if (pl) pl.innerHTML = ic(QA.playing ? "pause" : "play", 20);
  } catch (e) { softFail("qaBarSync", e); }
}
window.qaBarSync = qaBarSync;

/* =========================================================================
   الواجهة — بطاقاتُ القرّاء ثمّ صفحةُ القارئ
   ========================================================================= */
const QAV = { rid: "", q: "", fav: false };
window.qaOpen = function (rid) { QAV.rid = String(rid || ""); QAV.q = ""; QAV.fav = false; mount(); };
window.qaSearch = function (v) {
  QAV.q = String(v || "").trim();
  const box = document.getElementById("qaList");
  if (box) qaPaintList(box);
};
window.qaFavView = function (on) { QAV.fav = !!on; mount(); };

function qaNorm(s) {
  return String(s || "").replace(/[ً-ْٰ]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/\s+/g, " ").trim();
}

function qaRowsHTML(rid) {
  const all = getReciterSurahs(rid);
  const q = qaNorm(QAV.q);
  const rows = all.filter(s => {
    if (QAV.fav && !qaIsFav(rid, s.surahNumber)) return false;
    if (!q) return true;
    return qaNorm(s.name).indexOf(q) > -1 ||
           String(s.surahNumber) === QAV.q ||
           qaNorm(s.englishName).toLowerCase().indexOf(q.toLowerCase()) > -1;
  });
  if (!rows.length) {
    return `<div class="qa-empty">${ic("search", 22)}
      <span>${QAV.fav ? "لا سورةَ في مفضّلتك بعد" : "لا سورةَ بهذا الاسم"}</span></div>`;
  }
  return rows.map(s => {
    const on = Number(QA.n) === s.surahNumber && QA.rid === rid;
    return `<div class="qa-row${on ? " on" : ""}">
      <button type="button" class="qa-rplay" title="تشغيل"
        onclick="window.qaPlay('${jsAttr(rid)}',${s.surahNumber}); window.qaBarSync();">
        ${ic(on && QA.playing ? "pause" : "play", 16)}</button>
      <span class="qa-rnum">${toArabicDigits(s.surahNumber)}</span>
      <span class="qa-rname">${esc(s.name)}<small>${esc(s.englishName)}</small></span>
      <span class="qa-rayat">${toArabicDigits(s.ayahs)} آية</span>
      <button type="button" class="qa-rfav${qaIsFav(rid, s.surahNumber) ? " on" : ""}"
        title="المفضّلة" onclick="window.qaFavToggle('${jsAttr(rid)}',${s.surahNumber})">
        ${ic("star", 15)}</button>
      ${QA_ALLOW_DOWNLOAD ? `<a class="qa-rdl" title="تحميل" download
        href="${esc(safeUrl(s.audioUrl))}">${ic("download", 15)}</a>` : ""}
    </div>`;
  }).join("");
}
function qaPaintList(box) { box.innerHTML = qaRowsHTML(QAV.rid); }

/* بطاقةُ القارئ — بهويّة المشروع، بلا صورةٍ مجهولةِ الترخيص */
function qaCard(r) {
  return `<button type="button" class="qa-card" onclick="window.qaOpen('${jsAttr(r.id)}')">
    <span class="qa-ava">${r.image
      ? `<img src="${esc(r.image)}" alt="${esc(r.name)}">`
      : `<i>${esc(r.letter)}</i>`}</span>
    <strong class="qa-cname">${esc(r.name)}</strong>
    <small class="qa-cen">${esc(r.nameEn)}</small>
    <span class="qa-criw">${esc(r.riwaya)}</span>
    <span class="qa-clisten">${ic("play", 14)} استماع</span>
  </button>`;
}

function qaudioPage() {
  reciteLoadSurahs();
  const ready = typeof QSURAHS !== "undefined" && QSURAHS && QSURAHS.length;

  /* ---- صفحةُ قارئٍ بعينه ---- */
  if (QAV.rid) {
    const r = qaReciter(QAV.rid);
    if (!r) { QAV.rid = ""; return qaudioPage(); }
    return `<div class="page qa-page">
      ${pageHead("القرآن الكريم المسموع", r.name, backArrow())}
      <div class="card qa-hero">
        <span class="qa-ava big">${r.image
          ? `<img src="${esc(r.image)}" alt="${esc(r.name)}">` : `<i>${esc(r.letter)}</i>`}</span>
        <div class="qa-hero-t">
          <strong>${esc(r.name)}</strong>
          <small>${esc(r.nameEn)} · ${esc(r.riwaya)}</small>
          <p>${esc(r.desc)}</p>
        </div>
      </div>

      <div class="qa-tools">
        <div class="qa-search">${ic("search", 16)}
          <input placeholder="ابحث عن سورة" oninput="window.qaSearch(this.value)"
            value="${esc(QAV.q)}"></div>
        <button type="button" class="qa-chip${QAV.fav ? " on" : ""}"
          onclick="window.qaFavView(${QAV.fav ? "false" : "true"})">
          ${ic("star", 14)} المفضّلة</button>
        <label class="qa-chip qa-auto"><input type="checkbox" ${qaPrefs().auto ? "checked" : ""}
          onchange="window.qaAuto(this.checked)"> تشغيلٌ تلقائيٌّ للتالية</label>
      </div>

      ${ready ? `<div class="card qa-list" id="qaList">${qaRowsHTML(r.id)}</div>`
              : `<div class="card"><div class="qa-empty">${ic("book", 22)}
                   <span>يُحمَّل فهرسُ السور…</span></div></div>`}
    </div>`;
  }

  /* ---- شبكةُ القرّاء ---- */
  const last = qaPrefs().last;
  const lastR = last ? qaReciter(last.rid) : null;
  const lastN = last && typeof QSURAHS !== "undefined" && QSURAHS
    ? ((QSURAHS.find(x => Number(x.i) === Number(last.n)) || {}).n || "") : "";

  return `<div class="page qa-page">
    ${pageHead("القرآن الكريم المسموع", "اختر القارئ ثمّ السورة")}
    ${qaDutyBox()}
    ${lastR && lastN ? `<button type="button" class="card qa-resume" onclick="window.qaResume()">
      <span class="qa-res-ico">${ic("play", 18)}</span>
      <span class="qa-res-t"><strong>متابعة الاستماع</strong>
        <small>${esc(lastN)} — ${esc(lastR.name)} · ${qaClock(last.t)}</small></span>
    </button>` : ""}
    <div class="qa-grid">${QA_RECITERS.map(x => qaCard(qaReciter(x.id))).join("")}</div>
    <div class="qa-note">${ic("info", 14)}
      <span>التلاواتُ تُبثّ من المكتبة الصوتية للقرآن الكريم (MP3Quran.net)،
      ولا تُنسخ إلى خوادم النظام.</span></div>
    ${(isTopAdmin()) ? `<div class="qa-admin">
      <button type="button" class="btn btn-ghost btn-sm" onclick="window.qaCheckRun()">
        ${ic("check", 15)} فحصُ روابط القرّاء الأربعة</button>
      <span class="muted" style="font-size:11.5px">٤٥٦ رابطاً — يُفحص عند الطلب وحدَه</span>
      <div id="qaCheckOut" class="qa-chk"></div></div>` : ""}
  </div>`;
}

/* =========================================================================
   الاستماعُ إلى الواجب مباشرةً — بلا بحثٍ عن السورة
   -------------------------------------------------------------------------
   المواصفات: «إذا وُجّه إلى الطالب واجبُ سورة آل عمران مثلاً أو تثبيت،
   يدخل على الاستماع فيذهب مباشرةً إلى الواجب المطلوب لسماعه دون البحث عنه».

   الواجباتُ من محرّك الخطط نفسِه الذي يراه المعلّم (generateAssignments)،
   لا من قائمةٍ ثانية. والاستماعُ بالآية متى توفّر للقارئ — من أوّل آيةٍ
   في الواجب إلى آخرها ثمّ يقف، لا إلى آخر السورة. وإن لم تتوفّر تلاوةُ
   آيةٍ لذلك القارئ شُغّلت السورةُ كاملةً وقيل له ذلك.
   ========================================================================= */
function qaDuties(st) {
  if (!st) return [];
  let list = [];
  try { list = generateAssignments(st.id, todayISO()) || []; } catch (e) { list = []; }
  return list.filter(a => a && a.fromS).map(a => {
    const fromS = Number(a.fromS), fromA = Math.max(1, Number(a.fromA) || 1);
    const toS = Number(a.toS) || fromS, toA = Number(a.toA) || 0;
    const nm = i => (surahName(i));
    /* اسمُ السورة مرّةً واحدةً إن لم يتغيّر: «آل عمران ١ — ١٠» لا
       «آل عمران ١ — آل عمران ١٠» */
    const range = !(toS && toA)
      ? nm(fromS) + " " + toArabicDigits(fromA) + " فما بعدها"
      : (toS === fromS
          ? nm(fromS) + " " + toArabicDigits(fromA) + " — " + toArabicDigits(toA)
          : nm(fromS) + " " + toArabicDigits(fromA) + " — " + nm(toS) + " " + toArabicDigits(toA));
    return { kind: String(a.kind).replace("_makeup", ""),
             kindName: a.kindName || a.kind, fromS, fromA, toS, toA,
             range, done: a.status === "done" };
  });
}

/* القارئُ المختار: آخرُ مَن استُمع إليه، وإلا أوّلُ من له تلاوةُ آية */
function qaDutyReciter() {
  if (MUSA.rid) return MUSA.rid;
  const l = qaPrefs().last;
  if (l && l.rid && qaReciter(l.rid)) return l.rid;
  const r = QA_RECITERS.find(qaHasAyah);
  return r ? r.id : QA_RECITERS[0].id;
}

window.qaDutyPick = function (rid) {
  MUSA.rid = String(rid || "");
  const p = qaPrefs();
  p.last = Object.assign({ n: 1, t: 0 }, p.last || {}, { rid: MUSA.rid });
  qaPrefsSave();
  mount();
};

/* تشغيلُ الواجب: من أوّل آيةٍ فيه، ويقف عند آخرها */
window.qaPlayDuty = async function (fromS, fromA, toS, toA) {
  const rid = qaDutyReciter();
  MUSA.rid = rid;
  const r = qaReciter(rid);
  const s = Number(fromS), a = Math.max(1, Number(fromA) || 1);

  if (qaHasAyah(r)) {
    MUSA.on = true;
    MUSA.lim = { s: Number(toS) || s, a: Number(toA) || 0 };
    await window.qaAyahPlay(s, a);
    showToast("تلاوةُ واجبك — " + (r.name || ""), "success");
    mount();
    return;
  }
  /* بلا تلاوةِ آية: السورةُ كاملةً وقولُ السبب — لا تخمين */
  MUSA.lim = null;
  window.qaPlay(rid, s);
  showToast((r ? r.name : "") + ": لا تتوفّر تلاوةٌ بالآية — شُغّلت السورةُ كاملة", "info");
  QAV.rid = rid; mount();
};

/* بطاقةُ «استمع إلى واجبك» في أعلى شاشة المسموع */
function qaDutyBox() {
  const u = (STATE && STATE.user) || {};
  if (u.role !== "student" && u.role !== "parent") return "";
  const st = activeStudent();
  if (!st) return "";
  const duties = qaDuties(st);
  if (!duties.length) return "";

  const rid = qaDutyReciter();
  const ICON = { hifz: "book", fix: "refresh", rev: "list", tilawah: "book" };

  return `<div class="card qa-duty">
    <div class="qa-duty-head">${ic("target", 17)}
      <strong>استمع إلى واجبك اليوم</strong>
      <select class="musa-sel" onchange="window.qaDutyPick(this.value)">
        ${QA_RECITERS.map(x => `<option value="${esc(x.id)}"${
          rid === x.id ? " selected" : ""}>${esc(x.name)}${
          qaHasAyah(x) ? "" : " (بالسورة)"}</option>`).join("")}
      </select>
    </div>
    <div class="qa-duty-list">${duties.map(d => `<button type="button"
      class="qa-duty-row${d.done ? " done" : ""}"
      onclick="window.qaPlayDuty(${d.fromS},${d.fromA},${d.toS},${d.toA})">
      <span class="qa-duty-ico">${ic(ICON[d.kind] || "book", 16)}</span>
      <span class="qa-duty-t"><strong>${esc(d.kindName)}</strong>
        <small>${esc(d.range)}</small></span>
      <span class="qa-duty-go">${ic("play", 15)} استماع</span>
    </button>`).join("")}</div>
  </div>`;
}

/* شريطُ المشغّل الثابت — يُركَّب مرّةً فوق الشريط السفليّ ولا يحجبه */
function qaBarMount() {
  try {
    if (document.getElementById("qaBar")) { qaBarSync(); return; }
    const p = qaPrefs();
    const bar = document.createElement("div");
    bar.id = "qaBar";
    bar.className = "qa-bar";
    bar.innerHTML =
      `<div class="qab-head">
         <strong class="qab-title"></strong>
         <button type="button" class="qab-x" title="إغلاق المشغّل"
           onclick="window.qaStop(); document.getElementById('qaBar').classList.remove('on');">
           ${ic("x", 15)}</button>
       </div>
       <input class="qab-range" type="range" min="0" max="100" value="0"
         oninput="window.qaSeek(this.value)">
       <div class="qab-row">
         <span class="qab-time">٠٠:٠٠ / ٠٠:٠٠</span>
         <div class="qab-ctrl">
           <button type="button" class="qab-b qab-prev" title="السابقة" onclick="window.qaStep(-1)">${ic("arrowLeft", 17)}</button>
           <button type="button" class="qab-b qab-play" title="تشغيل / إيقاف مؤقت" onclick="window.qaToggle()">${ic("play", 20)}</button>
           <button type="button" class="qab-b" title="إيقاف" onclick="window.qaStop()">${ic("x", 17)}</button>
           <button type="button" class="qab-b" title="التالية" onclick="window.qaStep(1)">${ic("arrowLeft", 17)}</button>
         </div>
         <div class="qab-more">
           <select class="qab-rate" title="سرعة التشغيل" onchange="window.qaRate(this.value)">
             ${[0.75, 1, 1.25, 1.5, 2].map(v =>
               `<option value="${v}"${v === p.rate ? " selected" : ""}>${toArabicDigits(v)}×</option>`).join("")}
           </select>
           <span class="qab-vol">${ic("mic", 14)}
             <input type="range" min="0" max="100" value="${Math.round(p.vol * 100)}"
               oninput="window.qaVol(this.value)" title="الصوت"></span>
         </div>
       </div>`;
    document.body.appendChild(bar);
    /* ويُعاد القياسُ عند تغيّر العرض: الشريطُ السفليُّ يظهر ويختفي بالمقاس */
    if (!window.__qaResize) {
      window.__qaResize = true;
      window.addEventListener("resize", function () { qaBarSync(); });
    }
    qaBarSync();
  } catch (e) { softFail("qaBarMount", e); }
}
window.qaBarMount = qaBarMount;

/* =========================================================================
   التحقّقُ من الروابط — أداةُ تطوير، لا تعمل عند فتح الصفحة
   -------------------------------------------------------------------------
   المواصفات: «لا تجعل التطبيق يفحص ٤٥٦ ملفاً عند كل فتح». تُنادى من
   الطرفية عند تجهيز المصادر وحدَها. والفحصُ بـ HEAD لا يُنزّل الملف.
   ========================================================================= */
/* الفحصُ من زرٍّ في الشاشة — لمدير النظام وحدَه، وبطلبه لا تلقائياً */
window.qaCheckRun = async function () {
  if (!(isTopAdmin())) {
    showToast("الفحصُ من صلاحية مدير النظام", "warn"); return;
  }
  const box = document.getElementById("qaCheckOut");
  if (box) box.innerHTML = `<div class="qa-chk-run">${ic("refresh", 14)} جارٍ فحصُ ٤٥٦ رابطاً…</div>`;
  const rows = await window.validateReciterAudioSources();
  const by = {};
  rows.forEach(function (r) {
    by[r.reciterId] = by[r.reciterId] || { name: r.reciter, ok: 0, bad: 0, unk: 0, first: "" };
    if (r.status === "ok") by[r.reciterId].ok++;
    else if (r.status === "unknown") { by[r.reciterId].unk++; if (!by[r.reciterId].first) by[r.reciterId].first = r.error || ""; }
    else { by[r.reciterId].bad++; if (!by[r.reciterId].first) by[r.reciterId].first = "سورة " + r.surah + " — " + (r.error || ""); }
  });
  if (!box) return;
  box.innerHTML = `<table class="ptable"><thead><tr>
      <th>القارئ</th><th>السور</th><th>المتاح</th><th>غير المتاح</th><th>مجهول</th><th>النتيجة</th>
    </tr></thead><tbody>${Object.keys(by).map(function (k) {
      const v = by[k];
      const good = v.ok === 114;
      return `<tr><td class="pt-name">${esc(v.name)}</td>
        <td class="pt-num">${toArabicDigits(v.ok + v.bad + v.unk)}</td>
        <td class="pt-num">${toArabicDigits(v.ok)}</td>
        <td class="pt-num">${toArabicDigits(v.bad)}</td>
        <td class="pt-num">${toArabicDigits(v.unk)}</td>
        <td>${good ? '<span class="pt-badge on">سليم</span>'
                   : `<span class="pt-badge off">${esc(v.first || "راجع الطرفية")}</span>`}</td></tr>`;
    }).join("")}</tbody></table>
    <div class="muted" style="font-size:11.5px;margin-top:6px">
      «مجهول» يعني أنّ المصدر منع الطلبَ الآليَّ أو حجب CORS — ولا يعني أنّ الرابط معطوب.
      التفصيلُ الكامل في الطرفية عبر <code>window.__qaValidation</code>.</div>`;
};

window.validateReciterAudioSources = async function (opts) {
  opts = opts || {};
  const only = opts.reciter ? [opts.reciter] : QA_RECITERS.map(r => r.id);
  const nums = opts.surahs || Array.from({ length: 114 }, (_, i) => i + 1);
  const out = [];
  for (const rid of only) {
    const r = qaReciter(rid);
    for (const n of nums) {
      const url = qaUrl(rid, n);
      const row = { reciter: r ? r.name : rid, reciterId: rid, surah: n, url: url, status: "" };
      if (!url) { row.status = "unavailable"; row.error = "تعذّر توليد الرابط"; out.push(row); continue; }
      try {
        const res = await fetch(url, { method: "HEAD", mode: "cors" });
        row.status = res.ok ? "ok" : "unavailable";
        if (!res.ok) row.error = "HTTP " + res.status;
      } catch (e) {
        /* المصدرُ قد يمنع الطلبَ الآليَّ أو يحجب CORS — لا يُتحايل عليه */
        row.status = "unknown"; row.error = String(e && e.message || e);
      }
      out.push(row);
    }
  }
  /* ومصدرُ التلاوة بالآية: أوّلُ آيةٍ من أوّل سورةٍ تكفي للحكم على المصدر */
  for (const rid of only) {
    const r = qaReciter(rid);
    if (!qaHasAyah(r)) continue;
    const row = { reciter: (r ? r.name : rid) + " — بالآية", reciterId: rid,
                  surah: 1, url: "", status: "" };
    try {
      const list = await qaAyahLoad(rid, 1);
      row.url = (list && list[0] && list[0].url) || "";
      if (!row.url) { row.status = "unavailable"; row.error = "لا رابطَ للآية"; }
      else {
        const res = await fetch(row.url, { method: "HEAD", mode: "cors" });
        row.status = res.ok ? "ok" : "unavailable";
        if (!res.ok) row.error = "HTTP " + res.status;
      }
    } catch (e) {
      row.status = "unknown"; row.error = String(e && e.message || e);
    }
    out.push(row);
  }

  const bad = out.filter(x => x.status !== "ok");
  console.table(out.slice(0, 20));
  console.log("المجموع: " + out.length + " · سليم: " + (out.length - bad.length) +
              " · غير متاح/مجهول: " + bad.length);
  if (bad.length) console.table(bad.slice(0, 40));
  window.__qaValidation = out;
  return out;
};

/* (٧٥٣) اليومُ بتوقيت الجهاز من تاريخٍ أو طابعٍ زمنيّ — toISOString يُرجع يومَ غرينتش، فتاريخٌ محلّيٌّ
   عند منتصف الليل (أوّلُ الشهر مثلاً) يصير أمسَه في السعودية، وما بين ١٢ و٣ فجراً يُعدّ من اليوم السابق */
function isoLocal(d) {
  const x = d instanceof Date ? d : new Date(d);
  if (isNaN(x.getTime())) return "";
  return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
}
function todayISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/* =========================================================================
   التواريخُ الهجرية — طبقةُ عرضٍ لا طبقةُ تخزين
   -------------------------------------------------------------------------
   المواصفات: «أريد جعل التواريخ كلها بالهجري، ما عدا مسيّرات الرواتب في
   موقع الإدارة وما يتعلق بتحضير المعلمين».
   المخزونُ في فايرستور يبقى ميلادياً كما هو — لا يُمسّ منه حرفٌ، فالفلاترُ
   والمقارناتُ والمسيّراتُ كلُّها تقرأ ISO — وإنما يُحوَّل ما يُعرض على
   الشاشة وحدَه. ولذلك جُعل التحويلُ بعد الرسم لا داخلَه: فالتواريخُ تُطبع
   في المشروع بعشرات الصيغ (ISO خاماً، وtoArabicDigits، وtoLocaleDateString)
   في مئات الموضعِ، فتعديلُها موضعاً موضعاً يمسّ ما لا علاقة له بالطلب.
   والاستثناءُ يُؤشَّر بـ data-greg على جذر الشاشة، فيمرّ المحوّلُ عنها
   ولا يلمس شيئاً في داخلها — ونوافذُها ولوحاتُها ترث تأشيرَها.
   ========================================================================= */
const HIJ_MONTHS = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى",
  "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
/* أسماءُ الشهور الميلادية كما يطبعها المتصفّحُ بالعربية — بها نتعرّف عليها */
const GRG_MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

/* ميلادي → هجري: تقويمُ أمّ القرى من المتصفّح، وإن تعذّر فحسابٌ تقويميّ */
function hijriParts(y, m, d) {
  try {
    const f = new Intl.DateTimeFormat("en-US-u-ca-islamic-umalqura",
      { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
    const p = {};
    f.formatToParts(new Date(Date.UTC(y, m - 1, d, 12))).forEach(x => { p[x.type] = x.value; });
    const hy = parseInt(p.year, 10), hm = parseInt(p.month, 10), hd = parseInt(p.day, 10);
    if (hy > 1200 && hy < 1700 && hm >= 1 && hm <= 12 && hd >= 1 && hd <= 30) {
      return { y: hy, m: hm, d: hd };
    }
  } catch (e) { softFail("hijriParts", e); }
  return hijriCivil(y, m, d);
}

/* البديلُ عند غياب التقويم من المتصفّح — الحسابيُّ عبر اليوم اليوليانيّ */
function hijriCivil(y, m, d) {
  const a = Math.floor((14 - m) / 12), y2 = y + 4800 - a, m2 = m + 12 * a - 3;
  const jd = d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4)
    - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor(50 * l / 17719)
    + Math.floor(l / 5670) * Math.floor(43 * l / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor(17719 * j / 50)
    - Math.floor(j / 16) * Math.floor(15238 * j / 43) + 29;
  const hm = Math.floor(24 * l / 709);
  return { y: 30 * n + j - 30, m: hm, d: l - Math.floor(709 * hm / 24) };
}

/* ١٤/٠٤/١٤٤٨هـ */
function hijriShort(y, m, d) {
  const h = hijriParts(y, m, d), p = n => (n < 10 ? "0" : "") + n;
  return toArabicDigits(p(h.d) + "/" + p(h.m) + "/" + h.y) + "هـ";
}
/* ١٤ ربيع الآخر ١٤٤٨هـ */
function hijriLong(y, m, d) {
  const h = hijriParts(y, m, d);
  return toArabicDigits(h.d) + " " + HIJ_MONTHS[h.m - 1] + " " + toArabicDigits(h.y) + "هـ";
}
/* شهرٌ ميلاديٌّ كاملٌ بلا يوم: لا يقابله شهرٌ هجريٌّ واحدٌ غالباً، فيُكتب
   مدى الشهور التي يقع فيها — «ربيع الأول – ربيع الآخر ١٤٤٨هـ» — ولا يُنسب
   إلى أحدهما فيُوهم أنّ الصفحةَ شهرٌ هجريٌّ كامل. */
function hijriMonthName(y, m) {
  const days = new Date(y, m, 0).getDate();
  const a = hijriParts(y, m, 1), b = hijriParts(y, m, days);
  if (a.m === b.m && a.y === b.y) return HIJ_MONTHS[a.m - 1] + " " + toArabicDigits(a.y) + "هـ";
  if (a.y === b.y) {
    return HIJ_MONTHS[a.m - 1] + " – " + HIJ_MONTHS[b.m - 1] + " " + toArabicDigits(a.y) + "هـ";
  }
  return HIJ_MONTHS[a.m - 1] + " " + toArabicDigits(a.y) + "هـ – " +
         HIJ_MONTHS[b.m - 1] + " " + toArabicDigits(b.y) + "هـ";
}

/* تاريخٌ مخزَّنٌ (ISO أو طابعٌ زمنيّ) → نصٌّ هجريٌّ للعرض */
function hijriOf(v, long) {
  if (v == null || v === "") return "";
  const s = String(v), iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  let y, m, d;
  if (iso) { y = +iso[1]; m = +iso[2]; d = +iso[3]; }
  else {
    const n = Number(v), dt = new Date(s === String(n) ? n : s);
    if (isNaN(dt.getTime())) return "";
    y = dt.getFullYear(); m = dt.getMonth() + 1; d = dt.getDate();
  }
  if (!(y > 1900 && y < 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return "";
  return long ? hijriLong(y, m, d) : hijriShort(y, m, d);
}
window.hijriOf = hijriOf;
window.hijriMonthName = hijriMonthName;
window.hijriParts = hijriParts;

/* ---- التعرّفُ على التواريخ في النصّ المعروض ---- */
const HIJ_D = "[0-9٠-٩]";               /* رقمٌ لاتينيٌّ أو عربيّ */
const HIJ_W = "[0-9٠-٩A-Za-z_]";        /* ما لا يصحّ أن يحدّ تاريخاً */
/* علامةُ الاتجاه التي يحشرها المتصفّحُ بين أجزاء التاريخ العربيّ */
const HIJ_RL = "[\\u200f\\u200e]?";
function hijLatin(s) {
  return String(s).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 0x660));
}
/* والشَّرطةُ قبلَه أو بعدَه تُخرجه: «ref-2026-10-06» معرِّفٌ لا تاريخ */
const HIJ_RE_ISO = new RegExp(
  "(^|[^" + HIJ_W.slice(1, -1) + "-])(" + HIJ_D + "{4})-(" + HIJ_D + "{1,2})-(" + HIJ_D +
  "{1,2})(?![" + HIJ_W.slice(1, -1) + "-])", "g");
const HIJ_RE_SLASH = new RegExp(
  "(^|[^" + HIJ_W.slice(1) + ")(" + HIJ_D + "{1,4})" + HIJ_RL + "/" + HIJ_RL +
  "(" + HIJ_D + "{1,2})" + HIJ_RL + "/" + HIJ_RL + "(" + HIJ_D + "{1,4})(?!" + HIJ_W + ")", "g");
const HIJ_RE_LONG = new RegExp(
  "(^|[^" + HIJ_W.slice(1) + ")(" + HIJ_D + "{1,2})\\s+(" + GRG_MONTHS_AR.join("|") +
  ")\\s+(" + HIJ_D + "{4})(?!" + HIJ_W + ")", "g");
const HIJ_RE_MONTH = new RegExp(
  "(^|[^\\u0621-\\u064aA-Za-z])(" + GRG_MONTHS_AR.join("|") + ")\\s+(" + HIJ_D +
  "{4})(?!" + HIJ_W + ")", "g");

function hijValid(y, m, d) {
  return y > 1900 && y < 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31;
}

/* يُبدّل كلَّ تاريخٍ ميلاديٍّ في النصّ بمقابله الهجريّ، ويترك ما ليس تاريخاً.
   والنتيجةُ لا تُطابق هذه الأنماطَ من جديد (سنتُها هجريةٌ ومختومةٌ بـ هـ)،
   فإعادةُ التمرير على النصّ نفسه لا تُغيّره. */
function hijriText(s) {
  let t = String(s);
  if (!/[0-9٠-٩]/.test(t)) return t;
  t = t.replace(HIJ_RE_ISO, function (all, pre, a, b, c) {
    const y = +hijLatin(a), m = +hijLatin(b), d = +hijLatin(c);
    return hijValid(y, m, d) ? pre + hijriShort(y, m, d) : all;
  });
  t = t.replace(HIJ_RE_LONG, function (all, pre, a, mon, c) {
    const d = +hijLatin(a), y = +hijLatin(c), m = GRG_MONTHS_AR.indexOf(mon) + 1;
    return hijValid(y, m, d) ? pre + hijriLong(y, m, d) : all;
  });
  t = t.replace(HIJ_RE_SLASH, function (all, pre, a, b, c) {
    const x = +hijLatin(a), m = +hijLatin(b), z = +hijLatin(c);
    /* السنةُ هي الجزءُ رباعيُّ الأرقام: ٢٠٢٦/١٠/٠٦ أو ٠٦/١٠/٢٠٢٦ */
    if (String(hijLatin(c)).length === 4 && hijValid(z, m, x)) return pre + hijriShort(z, m, x);
    if (String(hijLatin(a)).length === 4 && hijValid(x, m, z)) return pre + hijriShort(x, m, z);
    return all;
  });
  t = t.replace(HIJ_RE_MONTH, function (all, pre, mon, c) {
    const y = +hijLatin(c), m = GRG_MONTHS_AR.indexOf(mon) + 1;
    return y > 1900 && y < 2200 ? pre + hijriMonthName(y, m) : all;
  });
  return t;
}
window.hijriText = hijriText;

/* ---- المرورُ على الشاشة بعد رسمها ---- */
const HIJ_SKIP_TAGS = {
  INPUT: 1, TEXTAREA: 1, SELECT: 1, OPTION: 1, OPTGROUP: 1,
  SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXT: 1, TSPAN: 1
};

/* هل هذا الموضعُ من المستثنى؟ مسيّراتُ الرواتب وشاشاتُ دوام الموظفين
   تُؤشَّر بـ data-greg، وشريطُ الفلاتر الأعلى هجريٌّ أصلاً. */
function hijExcluded(el) {
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    if (n.hasAttribute && n.hasAttribute("data-greg")) return true;
    if (n.id === "topFilters") return true;
    if (n.classList && n.classList.contains("topbar-filters")) return true;
  }
  return false;
}
/* نافذةٌ تُفتح فوق شاشةٍ مستثناةٍ ترث استثناءها — فنوافذُ «دوام الموظفين»
   في duty-plus.js تبقى ميلاديةً بلا تعديلٍ في ملفّها. */
function hijGregHere() {
  try {
    const r = document.getElementById("pageContent");
    return !!(r && (r.hasAttribute("data-greg") || r.querySelector("[data-greg]")));
  } catch (e) { return false; }
}
window.hijGregHere = hijGregHere;

function hijriSweep(root) {
  if (!root || !window.__hijOn) return;
  try {
    if (root.nodeType === 3) {
      const v = root.nodeValue, p0 = root.parentElement;
      if (!v || v.length < 5 || !p0 || HIJ_SKIP_TAGS[p0.tagName]) return;
      if (!hijExcluded(p0)) {
        const o = hijriText(v);
        if (o !== v) root.nodeValue = o;
      }
      return;
    }
    if (root.nodeType !== 1) return;
    if (HIJ_SKIP_TAGS[root.tagName] || hijExcluded(root)) return;
    const hits = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const v = t.nodeValue;
      if (!v || v.length < 5 || !/[0-9٠-٩]/.test(v)) continue;
      const p = t.parentElement;
      if (!p || HIJ_SKIP_TAGS[p.tagName] || p.isContentEditable) continue;
      if (p.ownerSVGElement || p.tagName === "svg") continue;
      if (hijExcluded(p)) continue;
      hits.push(t);
    }
    hits.forEach(function (t) {
      const o = hijriText(t.nodeValue);
      if (o !== t.nodeValue) t.nodeValue = o;
    });
  } catch (e) { softFail("hijriSweep", e); }
}
window.hijriSweep = hijriSweep;

/* المراقبُ: يمرّ على ما يُضاف إلى الصفحة وحدَه لا على الصفحة كلّها، فيلحق
   كلَّ مسارات الرسم — mount والنوافذ واللوحات وملفّات الإدارة المستقلّة —
   بلا تعديلٍ في أيٍّ منها. وتغييرُنا نصَّ عقدةٍ قائمةٍ لا يُشعله: هو لا
   يراقب characterData. */
function hijriWatch() {
  if (window.__hijMo || !document.body) return;
  window.__hijOn = true;
  try {
    const mo = new MutationObserver(function (recs) {
      for (let i = 0; i < recs.length; i++) {
        const a = recs[i].addedNodes;
        for (let j = 0; j < a.length; j++) hijriSweep(a[j]);
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    window.__hijMo = mo;
  } catch (e) { softFail("hijriWatch", e); }
  hijriSweep(document.body);
}
window.hijriWatch = hijriWatch;
if (typeof window !== "undefined" && typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { hijriWatch(); });
  } else setTimeout(hijriWatch, 0);
}

/* =========================================================================
   الطالبُ في أكثر من حلقة
   -------------------------------------------------------------------------
   المواصفات: «الطالب قد يكون في أكثر من حلقة — الفجر والعصر — وتحضيرُه
   مستقلٌّ في كلٍّ منهما، وخطتُه القرآنية واحدةٌ ومصحفُه واحد».
   حقلُ circleId مفردٌ لا يسع إلا واحدة، فأُضيف circleIds ويُقرآن معاً.
   ========================================================================= */
function studentCircleIds(st) {
  if (!st) return [];
  const out = [];
  if (Array.isArray(st.circleIds)) st.circleIds.forEach(x => {
    if (x && out.indexOf(String(x)) < 0) out.push(String(x));
  });
  if (st.circleId && out.indexOf(String(st.circleId)) < 0) out.push(String(st.circleId));
  return out;
}
window.studentCircleIds = studentCircleIds;

/* =========================================================================
   (D3) نقلُ الطالب: حلقاتُه وخطتُه وواجباتُه المعلّقة تتبعه
   -------------------------------------------------------------------------
   كان النقلُ يغيّر circleId وحده: تبقى الحلقةُ القديمة في circleIds فيُعدّ
   الطالبُ فيها، وتبقى خطتُه وواجباتُه بمسجدها القديم — والقراءةُ لكلّ مسجد،
   فلا يرى مديرُ المسجد الجديد خطتَه. stuCircleSwap قبل حفظ الطالب، و
   stuMoveFollow بعد قبول الخادم له. الواجبُ المنجَز سجلٌّ تاريخيٌّ لا يُمسّ.
   ========================================================================= */
function stuCircleSwap(st, oldCid, newCid) {
  if (!st || !Array.isArray(st.circleIds)) return;
  const o = String(oldCid == null ? "" : oldCid), n = String(newCid == null ? "" : newCid);
  const out = [];
  st.circleIds.forEach(x => { const v = String(x) === o ? n : String(x); if (v && out.indexOf(v) < 0) out.push(v); });
  st.circleIds = out;
}
/* ما بقي بعد نقلٍ قديم: خطةٌ أو واجبٌ معلّق مسجدُه غيرُ مسجد صاحبه */
function movedStrays() {
  const byId = {};
  dbArr("students").forEach(st => { if (st && st.mosqueId) byId[String(st.id)] = st; });
  const out = [];
  dbArr("plans").forEach(p => {
    const st = p && p.superseded !== true && byId[String(p.studentId)];
    if (st && p.mosqueId && String(p.mosqueId) !== String(st.mosqueId)) out.push(st);
  });
  dbArr("assignments").forEach(a => {
    const st = a && a.status !== "done" && a.deleted !== true && byId[String(a.studentId)];
    if (st && a.mosqueId && String(a.mosqueId) !== String(st.mosqueId)) out.push(st);
  });
  return out;
}
window.movedStrays = movedStrays;
function stuMoveFollow(st) {
  if (!st) return;
  const f = { mosqueId: st.mosqueId || "", complexId: st.complexId != null ? st.complexId : "",
              circleId: st.circleId != null ? String(st.circleId) : "" };
  const diff = r => r && (String(r.mosqueId || "") !== String(f.mosqueId) ||
                          String(r.complexId || "") !== String(f.complexId || "") ||
                          (r.circleId != null && r.circleId !== "" && String(r.circleId) !== f.circleId));
  const put = (coll, r) => { r.mosqueId = f.mosqueId; r.complexId = f.complexId;
                             if (r.circleId != null && r.circleId !== "") r.circleId = f.circleId;
                             /* نقلٌ بإجراءٍ صريحٍ من المستخدم: يُعلَن لحارس الارتباط وإن جاء بعد ردّ الخادم */
                             window.linkChange(() => persistSet(coll, r)); };
  /* (٧١٥) النقلُ في فترة العمل لا يمسّ سجلّاتِ فتراته الأخرى: كانت خططُه كلُّها ومعلّقاتُه
     في كلّ فترةٍ تُنقل إلى الحلقة الجديدة — فتتغيّر خطةُ الدورة الرمضانية حين يُنقل في الفصل */
  const _wt = workTermId();
  const _wtT = _wt ? trmById(_wt) : null;
  const _inWork = r => !_wt || recInTerm(r, _wt) ||
    (!termIsFresh(_wtT) && !(r.termId || (Array.isArray(r.termIds) && r.termIds.length)));
  dbArr("plans").forEach(p => {
    if (p && p.superseded !== true && String(p.studentId) === String(st.id) && _inWork(p) && diff(p)) put("plans", p);
  });
  dbArr("assignments").forEach(a => {
    if (a && String(a.studentId) === String(st.id) && a.status !== "done" && a.deleted !== true && _inWork(a) && diff(a)) put("assignments", a);
  });
}

/* =========================================================================
   (D13 · N7) أعضاءُ الحلقة — تعريفٌ واحدٌ لكلّ الشاشات
   -------------------------------------------------------------------------
   كانت أربعُ دوالّ تعدّ أعضاء الحلقة بأربع قواعد: بالحلقة الأساسية وحدها،
   أو بها وبالحلقات المضمومة، أو بالاسم، مع الموقوف أو بدونه — فتقول البطاقة
   ٨ والقائمة ٩ وشاشةُ المعلّم ٨، ولا يظهر طالبُ الحلقتين في حلقته الثانية.
   العضوُ: غيرُ موقوف، وحلقتُه هذه بمعرّفها (أساسيةً أو مضمومة)، أو — لسجلٍّ
   قديمٍ لا معرّفَ حلقةٍ فيه — باسمها.
   ========================================================================= */
function circleMembers(c, withStopped) {
  if (!c) return [];
  const cid = String(c.id == null ? "" : c.id), cname = String(c.name || "");
  return (cur("students") || []).filter(s => {
    if (!s || (!withStopped && s.status === "متوقف")) return false;
    const ids = studentCircleIds(s);
    if (ids.length) return ids.indexOf(cid) > -1;
    return !!cname && String(s.circle || "") === cname;
  });
}
window.circleMembers = circleMembers;

/* طلابُ حلقةٍ بعينها — يشمل من كانت إحدى حلقاته */
function circleStudents(circleId) {
  const cid = String(circleId || "");
  if (!cid) return [];
  const c = dbArr("circles").find(x => x && String(x.id) === cid);
  if (c) return circleMembers(c);
  return (cur("students") || []).filter(x => x && x.status !== "متوقف" && studentCircleIds(x).indexOf(cid) > -1);
}
window.circleStudents = circleStudents;

/* مفتاحُ سجلّ الحضور: بالحلقة إن حُدِّدت، وإلا كما كان — فسجلّاتُ ما مضى
   تبقى مقروءةً ولا يُكسر ما بُني عليها. */
function attId(dateISO, studentId, circleId) {
  const base = String(dateISO) + "__" + String(studentId);
  return circleId ? base + "__" + String(circleId) : base;
}

/* حضورُ طالبٍ في يومٍ وحلقةٍ بعينها — وإلا فأيُّ سجلٍّ له في ذلك اليوم */
function attOf(studentId, dateISO, circleId) {
  const all = (cur("attendance") || []).filter(r =>
    String(r.studentId) === String(studentId) && String(r.date) === String(dateISO));
  if (!circleId) return all[0] || null;
  return all.find(r => String(r.circleId || "") === String(circleId)) || null;
}
window.attOf = attOf;

/* سجلات يوم واحد لطلاب النطاق الحالي، على هيئة خريطة studentId -> سجل */
/* الحلقةُ المعروضة في شاشة التحضير — الفجرُ أو العصر، ولكلٍّ سجلُّه */
function attCircle() {
  if (STATE.attCircle === undefined) workCircleInit();
  return String(STATE.attCircle || "");
}
window.attCircleSet = function (cid) {
  /* تحضيرٌ لم يُحفظ يُحفظ في حلقته قبل الانتقال — وإلا كُتب على الأخرى */
  if (Object.keys(STATE.attDraft || {}).length) {
    showToast("احفظ التحضير أولاً قبل الانتقال إلى حلقة أخرى", "warn"); return;
  }
  STATE.attCircle = String(cid || "");
  const u = (STATE && STATE.user) || {};
  try { localStorage.setItem(ATT_CIRCLE_KEY + ":" + (u.uid || u.email || ""), STATE.attCircle || "*"); } catch (e) { softFail("attCircleSet", e); }
  mount();
};
/* =========================================================================
   حلقةُ العمل للمعلّم — يختارها فتتبعها الشاشات كلُّها
   -------------------------------------------------------------------------
   المواصفات: «عند تسجيل المعلم دخوله تظهر له قائمة بجميع الحلقات المسندة
   إليه، وبمجرد اختيار الحلقة تتغير شاشة التحضير وقائمة الطلاب فوراً».
   كان الاختيارُ في شاشة التحضير وحدها، ويضيع مع كلّ تحميل، والتسميعُ يعرض
   طلاب الحلقات كلّها ويُسجَّل على الحلقة الأولى للطالب أيّاً كانت الجلسة.
   ========================================================================= */
const ATT_CIRCLE_KEY = "mirath_att_circle";

/* حلقاتُ طلاب النطاق (للمعلّم: حلقاتُه) — [معرّف، اسم] */
function workCircles() {
  const set = new Map();
  (cur("students") || []).forEach(s2 => studentCircleIds(s2).forEach(cid => {
    if (!cid || set.has(cid)) return;
    const c = (cur("circles") || []).find(x => String(x.id) === cid);
    set.set(cid, (c && c.name) || s2.circle || cid);
  }));
  return [...set.entries()];
}

/* الحلقةُ الأقربُ وقتاً الآن — اختيارٌ أوّل حين يدخل المعلّم ولم يختر */
function workCircleByTime(list) {
  const toMin = t => { const m = String(t || "").match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
  const now = toMin(nowHHMM());
  let best = null, bestGap = Infinity;
  list.forEach(([cid]) => {
    const c = (cur("circles") || []).find(x => String(x.id) === cid);
    const st = c ? toMin(circleStartAt(c, todayISO())) : null;
    if (st == null || now == null) return;
    const gap = Math.abs(now - st);
    if (gap < bestGap) { bestGap = gap; best = cid; }
  });
  return best || (list[0] ? list[0][0] : "");
}

/* يُضبط مرّةً عند أوّل رسم: المحفوظُ إن بقي صالحاً، وإلا الأقربُ وقتاً */
function workCircleInit() {
  if (STATE.attCircle !== undefined) return;
  const u = (STATE && STATE.user) || {};
  const list = workCircles();
  let saved = "";
  try { saved = localStorage.getItem(ATT_CIRCLE_KEY + ":" + (u.uid || u.email || "")) || ""; } catch (e) { softFail("workCircleInit", e); }
  if (saved === "*" ) { STATE.attCircle = ""; return; }
  if (saved && list.some(([cid]) => cid === saved)) { STATE.attCircle = saved; return; }
  STATE.attCircle = (u.role === "teacher" && list.length > 1) ? workCircleByTime(list) : "";
}

/* شريطُ الحلقات — واحدٌ تتقاسمه الشاشات */
function workCircleBar(withAll) {
  const list = workCircles();
  if (list.length < 2) return "";
  return `<div class="amount-preview" style="margin-bottom:10px">
    ${withAll ? `<button class="chip${attCircle() ? "" : " day-on"}"
      style="border:none" onclick="window.attCircleSet('')">كل الحلقات</button>` : ""}
    ${list.map(([cid, nm]) => `<button class="chip${attCircle() === cid ? " day-on" : ""}"
      style="border:none" onclick="window.attCircleSet('${jsAttr(cid)}')">${esc(nm)}</button>`).join("")}
  </div>`;
}

/* طلابُ الحلقة المختارة — ومنهم من له حلقةٌ أخرى */
function inWorkCircle(list) {
  const cid = attCircle();
  if (!cid) return list;
  return list.filter(s2 => studentCircleIds(s2).indexOf(cid) > -1);
}

/* معرّفُ سجلّ اليوم إن وُجد — يُعاد استعماله فلا يتكرّر سجلٌّ لليوم نفسه
   بمفتاحين (قديمٍ بلا حلقة وجديدٍ بها). ذو الحلقة الواحدة سجلٌّ واحدٌ ليومه،
   وذو الحلقتين سجلٌّ لكلّ حلقة. */
function attExistingId(dateISO, sid, cid, multi) {
  const r = (DB.attendance || []).find(x => x && !x.staffId &&
    String(x.date) === String(dateISO) && String(x.studentId) === String(sid) &&
    (!multi || String(x.circleId || "") === String(cid)));
  return r ? String(r.id) : "";
}

/* حلقةُ السجلّ: المختارةُ إن كان الطالب فيها، وإلا أولى حلقاته */
function recCircleOf(st, preferred) {
  const cids = studentCircleIds(st);
  const p = String(preferred || "");
  if (p && cids.indexOf(p) > -1) return p;
  return cids[0] || (st && st.circleId != null ? String(st.circleId) : "");
}


function attMap(dateISO, circleId) {
  const m = {};
  const cid = circleId != null ? String(circleId) : "";
  cur("attendance").forEach(function (r) {
    if (r && r.staffId) return;              /* حضورُ المعلّم ليس سجلَّ طالب */
    if (String(r.date) !== String(dateISO)) return;
    /* بحلقةٍ محدَّدة: سجلُّها وحدَه — وإلا خلط تحضيرُ الفجر بالعصر.
       والسجلُّ القديم بلا حلقةٍ يُقبل فلا يضيع ما سُجّل قبل الفصل. */
    if (cid) {
      const rc = String(r.circleId || "");
      if (rc && rc !== cid) return;
      /* سجلٌّ قديمٌ بلا حلقة لطالبٍ في حلقتين لا يُنسب لإحداهما — وإلا
         سرى غيابُ الفجر على العصر */
      if (!rc) {
        const st0 = (DB.students || []).find(x => String(x.id) === String(r.studentId));
        if (st0 && studentCircleIds(st0).length > 1) return;
      }
    } else if (m[String(r.studentId)]) {
      /* «كل الحلقات»: سجلُّ الحلقة الأولى للطالب يُقدَّم */
      const st0 = (DB.students || []).find(x => String(x.id) === String(r.studentId));
      const first = st0 ? studentCircleIds(st0)[0] : "";
      if (String(m[String(r.studentId)].circleId || "") === String(first)) return;
    }
    m[String(r.studentId)] = r;
  });
  return m;
}

/* التاريخ المعروض في صفحة التحضير — يبدأ باليوم ويتغيّر بأسهم التنقل */
function attDate() {
  if (!STATE.attDate) STATE.attDate = viewDateSaved() || todayISO();
  return STATE.attDate;
}

/* =========================================================================
   «تحديد تاريخ» في الشريط العلويّ يعرض بياناتِ ذلك اليوم (٤٧٢)
   -------------------------------------------------------------------------
   «عندما أرجع بالتاريخ إلى يوم أمس يظهر لي بياناتُ أمس، وعشرة أيامٍ إلى
   الوراء بياناتُ ما قبل عشرة أيام». وكان الشريطُ يبدّل عنوانَه وحدَه ولا
   يُخبر النظام. واليومُ المعروضُ في النظام واحدٌ أصلاً: attDate — تقرؤه
   لوحاتُ المدراء والتحضيرُ وحلقةُ المعلّم وبطاقةُ الطالب. فالشريطُ يكتبه.
   ويُحفظ في الجلسة (sessionStorage) لأنّ صفحاتِ الإدارة تُحمَّل من جديد
   مع كلّ انتقال فيبدأ STATE فارغاً؛ ويُنسى بإغلاق التبويب فيعود اليوم.
   ولا مستقبل: ما بعد اليوم يُردّ إلى اليوم كما في أسهم التحضير.
   ========================================================================= */
const VIEW_DATE_KEY = "zat.viewDate";
function viewDateSaved() {
  try {
    const v = sessionStorage.getItem(VIEW_DATE_KEY) || "";
    return /^\d{4}-\d{2}-\d{2}$/.test(v) && v < todayISO() ? v : "";
  } catch (e) { return ""; }
}
function viewDateKeep(iso) {
  try {
    if (iso && iso < todayISO()) sessionStorage.setItem(VIEW_DATE_KEY, iso);
    else sessionStorage.removeItem(VIEW_DATE_KEY);
  } catch (e) { softFail("viewDateKeep", e); }
  try { if (typeof window.tbDateSync === "function") window.tbDateSync(iso || todayISO()); } catch (e) { softFail("viewDateKeep", e); }
}
window.viewDateSet = function (iso) {
  const v = String(iso || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
  /* اختيارُ يومٍ بعينه يُنهي اختيارَ الشهر والأسبوع (٤٧٥) */
  if (viewRangeSaved()) {
    try { sessionStorage.removeItem(VIEW_RANGE_KEY); } catch (e) { softFail("viewDateSet", e); }
    try { if (typeof window.tbRangeSync === "function") window.tbRangeSync(null); } catch (e) { softFail("viewDateSet", e); }
    const d0 = v > todayISO() ? todayISO() : v;
    STATE.attDate = d0;
    try { if (typeof TSTU !== "undefined" && TSTU) TSTU.day = ""; } catch (e) { softFail("viewDateSet", e); }
    viewDateKeep(d0); mount(); return;
  }
  const d = v > todayISO() ? todayISO() : v;
  if (d === attDate()) { viewDateKeep(d); return; }
  STATE.attDate = d;
  /* بطاقةُ الطالب تتبع اليومَ المعروض لا يوماً اختاره سابقاً */
  try { if (typeof TSTU !== "undefined" && TSTU) TSTU.day = ""; } catch (e) { softFail("viewDateSet", e); }
  viewDateKeep(d);
  mount();
};

/* =========================================================================
   «الشهر» و«الأسبوع» في الشريط العلويّ (٤٧٥)
   -------------------------------------------------------------------------
   «عايز لما أغيّر التاريخ الإحصائيات دي تتغيّر على حسب بيانات اليوم أو
   الشهر اللي أنا مختاره». كانت القائمتان تبدّلان عنوانَيهما وحدَهما. فصار
   اختيارُ شهرٍ هجريٍّ (من سنة القائمة) مدىً من أوّل يومه إلى آخره، والأسبوعُ
   سبعةَ أيّامٍ منه (الرابعُ إلى آخر الشهر). ويُحفظ في الجلسة كاليوم.
   واليومُ المعروضُ في سائر الصفحات (attDate) آخرُ يومٍ في المدى لم يأتِ
   بعده — فالتحضيرُ وحلقةُ المعلّم يعرضان يوماً واحداً كما كانا.
   ========================================================================= */
const VIEW_RANGE_KEY = "zat.viewRange";
const HIJRI_MONTHS = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة",
  "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
const HM_CACHE = {};
/* أوّلُ يومٍ ميلاديٍّ وآخرُه لشهرٍ هجريّ — بالمحوّل نفسِه الذي تُعرض به التواريخ */
function hijriMonthRange(hy, hm) {
  const k = hy + "-" + hm;
  if (HM_CACHE[k]) return HM_CACHE[k];
  /* بدايةُ البحث: تقديرٌ بطول السنة الهجرية، ثمّ يُمشى يوماً يوماً */
  const est = new Date(Date.UTC(622, 6, 16) + ((hy - 1) * 354.367 + (hm - 1) * 29.53) * 86400000);
  const iso = t => new Date(t).toISOString().slice(0, 10);
  let from = "", to = "";
  for (let i = -40; i <= 70; i++) {
    const t = est.getTime() + i * 86400000, dt = new Date(t);
    const h = hijriParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    if (h.y === hy && h.m === hm) { if (!from) from = iso(t); to = iso(t); }
    else if (from) break;
  }
  return (HM_CACHE[k] = from ? { from: from, to: to } : null);
}
function viewRangeSaved() {
  try {
    const o = JSON.parse(sessionStorage.getItem(VIEW_RANGE_KEY) || "null");
    return o && /^\d{4}-\d{2}-\d{2}$/.test(o.from) && /^\d{4}-\d{2}-\d{2}$/.test(o.to) ? o : null;
  } catch (e) { return null; }
}
/* المدى المعروض: الشهرُ أو الأسبوعُ المختار، وإلّا اليومُ المختار */
function viewRange() {
  const r = viewRangeSaved();
  if (r) return Object.assign({}, r, { toCap: r.to > todayISO() ? todayISO() : r.to });
  const d = attDate();
  return { kind: "day", from: d, to: d, toCap: d, label: "" };
}
window.viewRange = viewRange;
/* {y, m, w}: سنةٌ هجريّةٌ وشهرٌ (١–١٢) وأسبوعٌ اختياريّ (١–٤) */
window.viewRangeSet = function (sel) {
  if (!sel || !(Number(sel.y) > 0) || !(Number(sel.m) >= 1 && Number(sel.m) <= 12)) return;
  const mr = hijriMonthRange(Number(sel.y), Number(sel.m));
  if (!mr) { showToast("تعذّر حسابُ الشهر", "warn"); return; }
  let from = mr.from, to = mr.to;
  const w = Number(sel.w) || 0;
  const add = (iso, n) => new Date(new Date(iso + "T12:00:00Z").getTime() + n * 86400000).toISOString().slice(0, 10);
  if (w >= 1 && w <= 4) { from = add(mr.from, (w - 1) * 7); to = w === 4 ? mr.to : add(from, 6); }
  if (from > todayISO()) { showToast("هذا " + (w ? "الأسبوع" : "الشهر") + " لم يأتِ بعد", "warn"); return; }
  const label = (w ? "الأسبوع " + toArabicDigits(w) + " من " : "") + "شهر " + HIJRI_MONTHS[Number(sel.m) - 1] +
    " " + toArabicDigits(sel.y) + "هـ";
  const r = { kind: w ? "week" : "month", y: Number(sel.y), m: Number(sel.m), w: w, from: from, to: to, label: label };
  try { sessionStorage.setItem(VIEW_RANGE_KEY, JSON.stringify(r)); } catch (e) { softFail("viewRangeSet", e); }
  const end = to > todayISO() ? todayISO() : to;
  STATE.attDate = end;
  try { if (typeof TSTU !== "undefined" && TSTU) TSTU.day = ""; } catch (e) { softFail("viewRangeSet", e); }
  viewDateKeep(end);
  mount();
};

function attShift(days) {
  const d = new Date(attDate() + "T12:00:00");
  d.setDate(d.getDate() + Number(days || 0));
  const iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  /* لا تسجيل للمستقبل */
  STATE.attDate = iso > todayISO() ? todayISO() : iso;
  /* والشريطُ العلويُّ يتبع الأسهم (٤٧٢) */
  viewDateKeep(STATE.attDate);
  mount();
}


/* =========================================================================
   مسوّدة التحضير — التسجيل يُجمَّع ثم يُحفظ بضغطة واحدة
   -------------------------------------------------------------------------
   كان كل ضغط على حالة يكتب في Firestore فوراً: عشرون طالباً = عشرون كتابة،
   وأي خطأ يحتاج كتابة أخرى لتصحيحه. صار التغيير يُجمَّع في STATE.attDraft
   ثم يُكتب دفعة واحدة عند «حفظ التحضير»، فيرى المعلّم ما سجّله قبل أن
   يلتزم به، ويقدر يعدّل بلا أثر.
   ========================================================================= */

function attDraft() {
  if (!STATE.attDraft) STATE.attDraft = {};
  return STATE.attDraft;
}
function attSel() {
  if (!STATE.attSel) STATE.attSel = {};
  return STATE.attSel;
}

/* الحالة المعروضة لطالب: المسوّدة أولاً ثم المحفوظ */
function attCurrent(studentId, saved) {
  const d = attDraft()[String(studentId)];
  if (d) return d;
  const r = saved[String(studentId)];
  return r ? { status: r.status, reason: r.reason || "", kind: r.kind || "" } : null;
}

function attDraftCount() { return Object.keys(attDraft()).length; }

/* attDraftSet حُذفت: نسخةٌ يتيمة لم يكن يناديها شيء، والمستعمَل attSet
   وهي تحفظ مباشرةً فيمسكها حارس persistSet. وبقاؤها يوهم أن القفل فيها. */

/* «مستأذن» يلزمه سبب — تُفتح نافذة صغيرة قبل التسجيل */
function attExcuseAsk(studentId, forSelected) {
  const ids = forSelected ? Object.keys(attSel()).filter(k => attSel()[k]) : [String(studentId)];
  if (!ids.length) return;

  const names = ids.map(id => {
    const st = DB.students.find(x => String(x.id) === String(id));
    return st ? st.name : id;
  });
  const prev = (attDraft()[ids[0]] || {}).reason || "";

  openModal("سبب الاستئذان", names.length === 1 ? names[0] : names.length + " طلاب",
    `<div class="form-grid">
      <div class="field full"><label>السبب <span class="req">*</span></label>
        <input id="attReason" value="${esc(prev)}" placeholder="مثال: ظرف عائلي · مراجعة طبية"></div>
      <div class="field full"><div class="chip-list">
        ${["ظرف عائلي", "مراجعة طبية", "سفر", "عذر دراسي"].map(r =>
          `<button type="button" class="chip" onclick="document.getElementById('attReason').value='${jsAttr(r)}'">${esc(r)}</button>`).join("")}
      </div></div>
    </div>`,
    `<button class="btn btn-primary" data-action="att-excuse-save" data-ids="${esc(ids.join(","))}">${ic("check", 16)} تسجيل الاستئذان</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
  setTimeout(() => { const el = document.getElementById("attReason"); if (el) el.focus(); }, 60);
}

function attExcuseSave(idsCsv) {
  const reason = (val("#attReason") || "").trim();
  if (!reason) { showToast("اكتب سبب الاستئذان", "warn"); return; }
  String(idsCsv || "").split(",").filter(Boolean).forEach(id => {
    attDraft()[String(id)] = { status: "مستأذن", reason: reason };
  });
  closeModal(); mount();
}

/* تعيين حالة لكل المحدَّدين دفعة واحدة */
function attBulk(status) {
  const ids = Object.keys(attSel()).filter(k => attSel()[k]);
  if (!ids.length) { showToast("حدّد طلاباً أولاً", "warn"); return; }
  if (status === "مستأذن") { attExcuseAsk(null, true); return; }
  ids.forEach(id => { attDraft()[String(id)] = { status: status, reason: "" }; });
  mount();
}

window.attToggleSel = function (id) {
  const s = attSel(); const k = String(id);
  if (s[k]) delete s[k]; else s[k] = 1;
  mount();
};
window.attToggleAll = function () {
  const list = cur("students");
  const s = attSel();
  const allOn = list.length && list.every(x => s[String(x.id)]);
  STATE.attSel = {};
  if (!allOn) list.forEach(x => { STATE.attSel[String(x.id)] = 1; });
  mount();
};

/* الحفظ النهائي — كتابة واحدة لكل طالب تغيّرت حالته */
function attSaveAll() {
  const draft = attDraft();
  const ids = Object.keys(draft);
  if (!ids.length) { showToast("لا يوجد تغيير لحفظه", "warn"); return; }

  const dateISO = attDate();
  const u = (STATE && STATE.user) || {};
  if (!Array.isArray(DB.attendance)) DB.attendance = [];

  let n = 0, blocked = 0, refused = 0;
  const touched = [];      /* حلقاتُ ما حُضّر — تُفحص للاعتماد التلقائيّ */
  /* (٥٩٧) كلُّ سجلٍّ يُحفظ وينتظر الخادم: المرفوضُ يعود كما كان ويبقى في المسوّدة،
     ولا تخرج رسالةُ وليّ الأمر ولا يُحضَّر المعلّمُ ولا يُعتمد تلقائياً إلا لما قُبل —
     كانت رسالةُ «غائب» تخرج والتحضيرُ مرفوض */
  const jobs = [], keepDraft = {};
  ids.forEach(sid => {
    const st = DB.students.find(x => String(x.id) === String(sid));
    if (!st) return;
    const d = draft[sid];
    /* حلقةُ التحضير المختارة، كما في attSet — كان المفتاحُ بلا حلقة فيمحو
       حفظُ المسوّدة في العصر تحضيرَ الفجر */
    const cid = recCircleOf(st, attCircle());
    const multi = studentCircleIds(st).length > 1;
    const id = attExistingId(dateISO, sid, cid, multi) || attId(dateISO, sid, multi ? cid : "");
    const cRec = (cur("circles") || []).find(x => String(x.id) === String(cid));
    /* جهةُ التحضير ومهلةُ التعديل: يُتخطّى الممنوعُ ويُذكر عددُه */
    const prevRec = (DB.attendance || []).find(r => String(r.id) === id);
    if (!attMayTake(cid, true) || (prevRec && !attEditOpen(prevRec, true))) { blocked++; return; }
    const rec = {
      id: id, date: dateISO,
      kind: prevRec && prevRec.status === d.status ? (prevRec.kind || "") : "",
      firstTs: prevRec ? (Number(prevRec.firstTs || prevRec.ts) || Date.now()) : Date.now(),
      studentId: String(st.id), student: st.name || "",
      circleId: cid,
      circle: (cRec && cRec.name) || st.circle || "",
      complexId: st.complexId != null ? st.complexId : STATE.complexId,
      status: d.status, reason: d.reason || "",
      /* وقت وصول الطالب لا وقت الحفظ: كان ts وحده، فحالة «متأخر» بلا
         مقدار — خمس دقائق أم ساعة؟ ولا تُقاس بوقت بداية الحلقة. */
      inTime: (d.status === "حاضر" || d.status === "متأخر") ? (d.inTime || nowHHMM()) : "",
      lateMin: d.status === "متأخر" ? lateMinutesOf(st, d.inTime || nowHHMM(), dateISO) : 0,
      /* اليوم من أيام دوامه؟ يُحفظ ليُقرأ في التقارير بلا إعادة حساب */
      onDuty: isDutyDay(st, dateISO),
      /* وسم الفترة: بدونه لا يُعرف السجل من أي دورة، ولا تُفرَز التقارير
         بينها، ولا تُؤرشف فترة دون أن تختلط ببقيّتها. */
      termId: activeTermId() || termOfDate(dateISO),   /* (٧١١) */
      by: u.email || "", ts: Date.now()
    };

    const i = DB.attendance.findIndex(r => String(r.id) === id);
    const _old = i > -1 ? DB.attendance[i] : null;
    if (i > -1) DB.attendance[i] = rec; else DB.attendance.push(rec);
    jobs.push(Promise.resolve(persistSet("attendance", rec)).then(ok => {
      if (ok === false) {
        const k = DB.attendance.indexOf(rec);
        if (k > -1) { if (_old) DB.attendance[k] = _old; else DB.attendance.splice(k, 1); }
        keepDraft[sid] = d; refused++;
        return;
      }
      /* رسالة ولي الأمر عند الاعتماد — «تخرج الرسالة فوراً» */
      try {
        if (d.status === "غائب" && !d.reason) {
          msgFire("absent", { student: st, date: dateISO });
        } else if (d.status === "متأخر") {
          msgFire("late", { student: st, date: dateISO, minutes: rec.lateMin || 0 });
        }
      } catch (e) { softFail("attSaveAll", e); }
      if (rec.circleId) touched.push(String(rec.circleId));
      n++;
    }));
  });

  return Promise.all(jobs).then(() => {
    STATE.attDraft = keepDraft;
    STATE.attSel = {};

    /* حضورُ المعلّم في كلّ حلقةٍ حُضّر طلابُها */
    try { [...new Set(touched)].forEach(cid => staffAutoIn(cid, dateISO)); } catch (e) { softFail("attSaveAll", e); }

    /* حلقاتُ ما حُضّر: تُفحص كلُّها فقد يشمل الحفظُ أكثرَ من حلقة */
    try {
      [...new Set(touched)].forEach(cid => autoApproveCheck(cid));
    } catch (e) { softFail("attSaveAll", e); }

    mount();
    if (refused) return false;
    showToast("حُفظ تحضير " + n + " طالباً" + (blocked
      ? " · تُخطّي " + toArabicDigits(blocked) + " (خارج صلاحيتك أو بعد مهلة التعديل)" : ""),
      blocked ? "warn" : "success");
    return true;
  });
}

/* حذف سجل حضور — كان يُعدَّل ولا يُحذف، فسجلٌ سُجّل بالخطأ لطالب
   ليس في الحلقة يبقى في تقاريره أبداً. */
window.attClear = function (studentId) {
  /* كان يحذف تحضيرَ اليوم بنقرة — يمرّ الآن ببوابة التأكيد (٤٢٨) */
  if (!needDelOk("تحضير هذا الطالب لهذا اليوم", function () { window.attClear(studentId); })) return;
  const dateISO = attDate();
  const stC = (DB.students || []).find(x => String(x.id) === String(studentId));
  const multiC = stC && studentCircleIds(stC).length > 1;
  const cidC = stC ? recCircleOf(stC, attCircle()) : "";
  const id = attExistingId(dateISO, studentId, cidC, multiC) || attId(dateISO, studentId, multiC ? cidC : "");
  const i = (DB.attendance || []).findIndex(r => String(r.id) === id);
  if (i < 0) { showToast("لا سجل لهذا اليوم", "info"); return; }

  const st = (DB.students || []).find(x => String(x.id) === String(studentId));
  DB.attendance.splice(i, 1);
  try { persistDelete("attendance", id); } catch (e) { console.warn("persistDelete:", e); }

  /* المسودّة تُنظَّف أيضاً وإلا أُعيد السجل عند أول حفظ */
  const d = attDraft();
  if (d && d[String(studentId)]) delete d[String(studentId)];

  showToast("حُذف تحضير " + ((st && st.name) || "الطالب") + " لهذا اليوم", "success");
  mount();
};

/* تسجيل حالة طالب — يكتب محلياً ثم في Firestore */
/* =========================================================================
   الحضور الجزئي — المغادرة قبل انتهاء الحلقة
   -------------------------------------------------------------------------
   كان الطالب يُسجَّل حاضراً أو غائباً لا ثالث: فمن حضر نصف ساعةً ثمّ انصرف
   يُحسب حاضراً كاملاً، فتُحتسب له جلسةٌ لم يتمّها، ولا يُعرف من ينصرف
   مبكراً باستمرار.

   يُرصد وقت المغادرة، وتُحسب منه نسبةُ ما حضر من الحلقة. وأثرُه على
   الواجبات بحسب المدّة: من غادر بعد الحدّ يُعفى ممّا لم يُسمّعه، ومن غادر
   قبله يُحتسب عليه كالغياب — إذ لا يُعفى من انصرف في أوّلها.
   ========================================================================= */

/* حدّ الإعفاء: نسبةُ ما يجب حضوره ليُعفى ممّا لم يُسمَّع */
window.partialPctSet = function (v) {
  const s = DB.settings || (DB.settings = {});
  const _snap = JSON.stringify(DB.settings || {});   /* (٤٩٠) لقطةٌ لإعادتها إن رُفض الحفظ */
  s.partialExemptPct = Math.max(1, Math.min(100, Number(v) || 50));
  Promise.resolve(persistSet("settings", Object.assign({ id: "general" }, s)))
    .then(ok => { if (ok === false) { cfgUndo(_snap); mount(); return false; } showToast("حُفظ حدّ الإعفاء", "success"); return true; });
};

function leaveCfg() {
  const s = DB.settings || {};
  const n = Number(s.partialExemptPct);
  return { pct: isFinite(n) && n > 0 ? n : 50 };
}

/* ما حضره الطالب من الحلقة — نسبةً ودقائق */
function attendedShare(st, rec, dateISO) {
  if (!rec || !rec.leftAt) return null;

  const c = (cur("circles") || []).find(x =>
    String(x.id) === String(st && st.circleId) ||
    String(x.name) === String(st && st.circle));
  if (!c) return null;

  const startT = circleStartAt(c, dateISO);
  const endT = circleEndAt(c, dateISO);

  const s0 = hhmmToMin(startT), e0 = hhmmToMin(endT);
  const inM = hhmmToMin(rec.inTime) , outM = hhmmToMin(rec.leftAt);
  if (s0 == null || e0 == null || outM == null || e0 <= s0) return null;

  const from = inM != null && inM > s0 ? inM : s0;    /* المتأخّر يُحسب من حضوره */
  const total = e0 - s0;
  const был = Math.max(0, Math.min(total, outM - from));

  return {
    minutes: был, total,
    pct: Math.round(был * 100 / total),
    exempt: (был * 100 / total) >= leaveCfg().pct
  };
}

/* رصد المغادرة */
window.attLeave = function (studentId) {
  const st = (cur("students") || []).find(x => String(x.id) === String(studentId));
  if (!st) return;

  const rec = (cur("attendance") || []).find(a =>
    !a.staffId && String(a.studentId) === String(studentId) &&
    String(a.date) === String(attDate()));

  if (!rec || (rec.status !== "حاضر" && rec.status !== "متأخر")) {
    showToast("يُرصد لمن حضر — حضّره أولاً", "warn"); return;
  }

  const cfg = leaveCfg();

  openModal("مغادرة قبل انتهاء الحلقة", st.name || "",
    `<input type="hidden" id="lv_sid" value="${jsAttr(studentId)}">
     <div class="form-grid">
       <div class="field"><label>وقت المغادرة</label>
         <input id="lv_time" type="time" value="${esc(nowHHMM())}"></div>
       <div class="field full"><label>السبب</label>
         <input id="lv_why" placeholder="اختياري — يظهر في سجلّه"></div>
     </div>
     ${noteCard(`من حضر <strong>${toArabicDigits(cfg.pct)}٪</strong> من الحلقة فأكثر
       يُعفى ممّا لم يُسمَّع له، ومن غادر قبل ذلك تُرحَّل واجباته تعويضاً.
       <br>الحدّ يُضبط من الإعدادات.`)}`,
    `<button class="btn btn-primary" onclick="window.attLeaveDo()">رصد المغادرة</button>
     ${rec.leftAt ? `<button class="btn btn-ghost" onclick="window.attLeaveClear('${jsAttr(studentId)}')">
       إلغاء المغادرة</button>` : ""}
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.attLeaveDo = function () {
  const sid = val("#lv_sid");
  const t = val("#lv_time");
  if (!t) { showToast("وقت المغادرة مطلوب", "warn"); return; }

  const st = (cur("students") || []).find(x => String(x.id) === String(sid));
  const rec = (cur("attendance") || []).find(a =>
    !a.staffId && String(a.studentId) === String(sid) &&
    String(a.date) === String(attDate()));
  if (!rec) return;

  /* (٥٨٨) «رُصدت» بعد قبول الخادم — وإن رُفض عاد السجلُّ كما كان وبقيت النافذة */
  const _snap = JSON.parse(JSON.stringify(rec));
  rec.leftAt = t;
  rec.leaveReason = val("#lv_why") || "";

  const sh = attendedShare(st, rec, attDate());
  if (sh) { rec.attendedPct = sh.pct; rec.attendedMin = sh.minutes; }

  return saveOrUndo("attendance", rec, () => recRestore(rec, _snap)).then(ok => {
    if (!ok) return false;
    closeModal();

    showToast(sh
      ? "حضر " + toArabicDigits(sh.pct) + "٪ من الحلقة — " +
        (sh.exempt ? "يُعفى ممّا لم يُسمَّع" : "تُرحَّل واجباته تعويضاً")
      : "رُصدت المغادرة", "success");
    mount();
    return true;
  });
};

window.attLeaveClear = function (studentId) {
  const rec = (cur("attendance") || []).find(a =>
    !a.staffId && String(a.studentId) === String(studentId) &&
    String(a.date) === String(attDate()));
  if (!rec) return;
  /* (٤٨٥) «أُلغيت» بعد ردّ الخادم: كان يظهر وتختفي المغادرةُ من الشاشة ولو رُفض الحفظ.
     تُحفظ الحقولُ لتُعاد إن رُفض (رسالةُ الرفض من persistFail) */
  const _keys = ["leftAt", "leaveReason", "attendedPct", "attendedMin"];
  const _prev = {}; _keys.forEach(k => { if (Object.prototype.hasOwnProperty.call(rec, k)) _prev[k] = rec[k]; });
  delete rec.leftAt; delete rec.leaveReason;
  delete rec.attendedPct; delete rec.attendedMin;
  return Promise.resolve(persistSet("attendance", rec)).then(ok => {
    if (!ok) {
      Object.keys(_prev).forEach(k => { rec[k] = _prev[k]; });
      mount();
      return false;
    }
    closeModal();
    showToast("أُلغيت المغادرة — حضورٌ كامل", "success");
    mount();
    return true;
  });
};

function attSet(studentId, status, circleId, kind) {
  const dateISO = attDate();
  const st = DB.students.find(function (s) { return String(s.id) === String(studentId); });
  if (!st) return;

  const u = (STATE && STATE.user) || {};
  /* الحالةُ المخصّصة تُحفظ على أساسيّتها — والأساسيّةُ وحدها تقبلها القاعدة */
  const cst = attCustomOf(kind);
  if (cst) status = cst.base;
  if (ATT_STATES.indexOf(status) < 0) return;
  /* جهةُ التحضير ومهلةُ التعديل — في الدالة لا في الزرّ */
  if (!attMayTake(recCircleOf(st, circleId || attCircle()))) return;
  /* حلقةُ التحضير: المحدَّدةُ في الشاشة، وإلا أولى حلقات الطالب. وبها
     يُبنى المفتاح، فتحضيرُ الفجر لا يمحو تحضيرَ العصر. */
  const cids = studentCircleIds(st);
  const cid = recCircleOf(st, circleId || attCircle());
  const id = attExistingId(dateISO, studentId, cid, cids.length > 1) ||
             attId(dateISO, studentId, cids.length > 1 ? cid : "");
  const prevRec = (DB.attendance || []).find(function (r) { return String(r.id) === id; });
  if (prevRec && !attEditOpen(prevRec)) return;
  const rec = {
    id: id,
    date: dateISO,
    kind: cst ? String(cst.k) : "",
    firstTs: prevRec ? (Number(prevRec.firstTs || prevRec.ts) || Date.now()) : Date.now(),
    studentId: String(st.id),
    student: st.name || "",
    circleId: cid || (st.circleId != null ? String(st.circleId) : ""),
    circle: (function () {
      const c = (cur("circles") || []).find(x => String(x.id) === String(cid));
      return (c && c.name) || st.circle || "";
    })(),
    complexId: st.complexId != null ? st.complexId : STATE.complexId,
    status: status,
    inTime: (status === "حاضر" || status === "متأخر") ? nowHHMM() : "",
    lateMin: status === "متأخر" ? lateMinutesOf(st, nowHHMM(), dateISO) : 0,
    onDuty: isDutyDay(st, dateISO),
    termId: activeTermId() || termOfDate(dateISO),   /* (٧١١) */
    by: u.email || "",
    ts: Date.now()
  };

  if (!Array.isArray(DB.attendance)) DB.attendance = [];
  const i = DB.attendance.findIndex(function (r) { return String(r.id) === id; });
  const _old = i > -1 ? DB.attendance[i] : null;
  if (i > -1) DB.attendance[i] = rec; else DB.attendance.push(rec);

  /* (٧٢٥) رُفض الحفظ؟ تعود الحالةُ كما كانت — كانت تبقى في الشاشة «محفوظةً» حتى إعادة التحميل.
     ورسالةُ الرفض من persistFail أو من الحارس نفسِه */
  saveOrUndo("attendance", rec, () => {
    const j = DB.attendance.indexOf(rec);
    if (j > -1) { if (_old) DB.attendance[j] = _old; else DB.attendance.splice(j, 1); }
  });

  /* اكتمالُ التحضير يعتمد الجلسةَ من تلقائه للمشرف — بلا زرٍّ يُضغط */
  /* أوّلُ طالبٍ يُحضَّر يُثبت حضورَ معلّمه في الحلقة */
  try { if (rec.circleId) staffAutoIn(rec.circleId, dateISO); } catch (e) { softFail("attSet", e); }
  try { autoApproveCheck(rec.circleId); } catch (e) { softFail("attSet", e); }

  mount();
}

/* تعليم كل من لم يُسجَّل بعد حاضراً — أكثر الحالات شيوعاً */
function attMarkRest() {
  const saved = attMap(attDate(), attCircle());
  const rest = inWorkCircle(cur("students")).filter(s => !attCurrent(s.id, saved));
  if (!rest.length) { showToast("كل الطلاب لهم حالة"); return; }
  rest.forEach(s => { attDraft()[String(s.id)] = { status: "حاضر", reason: "" }; });
  mount();
  /* بالأرقام العربية كنظيرتها «الباقي غائب» (٤٥٣) */
  showToast("عُلّم " + toArabicDigits(rest.length) + " طالباً حاضراً — اضغط حفظ التحضير");
}

/* «الباقي غائب» — نظيرةُ «الباقي حاضر»: من بقي بلا حالةٍ يُعلَّم غائباً
   دفعةً واحدة، فلا يختار المعلّمُ الغيابَ طالباً طالباً.

   وتُحصر في أهل دوام اليوم وحدَهم، خلافاً لـ attMarkRest: الحضورُ لا يَظلم
   أحداً، أمّا الغيابُ فيُحتسب على الطالب — ومن ليس اليوم يومَ دوامه لا
   يُسجَّل عليه غياب. */
function attMarkRestAbsent() {
  const d0 = attDate();
  const saved = attMap(d0, attCircle());
  const rest = inWorkCircle(cur("students")).filter(s =>
    !attCurrent(s.id, saved) && isDutyDay(s, d0));
  if (!rest.length) { showToast("لا يوجد طالبٌ بلا حالةٍ في دوام اليوم"); return; }
  rest.forEach(s => { attDraft()[String(s.id)] = { status: "غائب", reason: "" }; });
  mount();
  showToast("عُلّم " + toArabicDigits(rest.length) + " طالباً غائباً — اضغط حفظ التحضير", "warn");
}
window.attMarkRestAbsent = attMarkRestAbsent;

/* =========================================================================
   شاشةُ الحلقة بالتصميم المطلوب
   -------------------------------------------------------------------------
   الشكلُ المطلوب: شريطٌ أخضرُ باسم الحلقة ومسجدها ورجوعٌ و«+»، ثمّ
   «إحصائيات الحضور» أربعَ بطاقاتٍ في صفّ، ثمّ «مؤشّر الإنجاز» بشريطه
   وتحته «حُضِّروا كذا من كذا»، ثمّ بطاقتا «النقاط المتاحة» و«واجبات
   متبقية»، ثمّ «الطلاب/ات» بصورةٍ واسمٍ وعلاماتِ واجباتٍ وحالةِ حضور،
   وشريطُ «اعتماد التحضير» و«إضافة طالب» ثابتٌ في الأسفل.

   ولم يسقط رقمٌ كان ظاهراً في الشكل القديم: عددُ الطلاب صار في عنوان
   قائمتهم، و«حُضِّروا» سطراً تحت مؤشّر الإنجاز، و«إنجاز الحلقة» هو
   المؤشّرُ نفسُه بشريطه.

   وكلُّ ما تناديه هذه الدالّةُ مَحميٌّ بـ typeof: إن غابت دالّةٌ مساعدةٌ
   في نسخةٍ ما لم تنكسر الشاشةُ ولم تُفرَّغ، بل سقط ذلك الجزءُ وحدَه.
   ========================================================================= */
function tcrcView() {
  const c = tcrcCircle();
  if (!c) {
    return `<div class="page">${pageHead("الحلقة", "")}
      <div class="card">${emptyState("لا حلقةَ مفتوحة", "اختر حلقةً من لوحتك.")}</div></div>`;
  }

  const studs = (tcrcStudents(c) || []);

  const d = attDate();
  const map = attMap(d, String(c.id));

  /* «الواجباتُ المتبقية ٢ والحقيقةُ ٧» (٤٧٨): كان العدُّ من الواجبات المحفوظة
     وحدَها، وواجبُ اليوم المولَّدُ من الخطة لا يُحفظ حتى يُعمل عليه —
     والعلاماتُ تحت الأسماء من tcrcDuties (المحفوظُ والمولَّدُ معاً). فصار العدُّ
     من المصدر نفسِه: الرماديُّ متبقٍّ والأخضرُ منجَز. */
  const asg = [];
  studs.forEach(s => {
    try { ((tcrcDuties(s.id) || [])).forEach(a => asg.push(a)); }
    catch (e) { console.warn("tcrcDuties:", e); }
  });
  /* (E12 · E20) «منجَز» بالمعيار الواحد asgDone، والمستأذنُ المُعفى ليس متبقّياً ولا مطلوباً —
     كان المستأذنُ يُعدّ متبقّياً، والمنجَزُ يُقرأ بالحالة وحدها هنا وبغيرها هناك */
  const _req = asg.filter(a => a && a.status !== "excused");
  const left = _req.filter(a => !(asgDone(a))).length;
  const pct = _req.length ? Math.round((_req.length - left) / _req.length * 100) : 0;
  const marked = studs.filter(s => map[String(s.id)]).length;
  const attPct = studs.length ? Math.round(marked / studs.length * 100) : 0;

  const attCount = st => studs.filter(s => {
    const r = map[String(s.id)];
    return !!r && String(r.status) === st;
  }).length;

  const nPresent = attCount("حاضر"), nLate = attCount("متأخر");
  const nExcused = attCount("مستأذن"), nAbsent = attCount("غائب");

  const ptsOn = canDo("points");
  const pts = ptsOn ? (cur("pointsLog") || []).filter(p => p &&
    studs.some(s => String(s.id) === String(p.studentId)))
    .reduce((n, p) => n + (Number(p.n) || 0), 0) : 0;

  const mayAdd = teacherCan("addStudent");

  const attCards = tcrcAttCards(nPresent, nLate, nExcused, nAbsent);

  const twoCards = tcrcTwoCards(ptsOn, pts, left);

  /* «وعندما لا يكون يومه يكون أسفل القائمة ومكتوبٌ عليه (ليس يومه)
     باللون الأصفر»: الترتيبُ الأبجديُّ يبقى داخل كلّ مجموعة، ومن ليس
     يومُه يُؤخَّر إلى آخرها جميعاً. */
  const _noDay = {};
  studs.forEach(s => { _noDay[String(s.id)] = tcrcNotHisDay(s.id, d); });
  const _offWhy = sid => {
    let w = "";
    try { w = tcrcNoneWhy(sid, d); } catch (e) { console.warn("tcrcNoneWhy:", e); }
    return !w || w === "ليس يومَ دوامه" ? "ليس يومه" : w;
  };
  const studsOrd = studs.slice().sort((a2, b2) => {
    const x = _noDay[String(a2.id)] ? 1 : 0, y = _noDay[String(b2.id)] ? 1 : 0;
    return x !== y ? x - y : 0;        /* الأبجديُّ محفوظٌ داخل المجموعة */
  });

  const rows = tcrcRowsHtml(studsOrd, _noDay, _offWhy);

  return `<div class="page tcl-page">
    ${tcrcDayBar(studs, d)}
    <div class="tcl-hero">
      <button type="button" class="tcl-back" data-action="nav" data-page="dashboard"
        title="رجوع">${ic("arrowLeft", 20)}</button>
      <span class="tcl-who">
        <strong>${esc(c.name || "الحلقة")}</strong>
        <small>${esc(c.mosque || (complexName(c.complexId)) || "")}</small>
      </span>
      ${mayAdd ? `<button type="button" class="tcl-plus"
        onclick="window.tcrcAddOpen && window.tcrcAddOpen()"
        title="إضافة طالب">${ic("plus", 20)}</button>` : ""}
    </div>

    <h3 class="tcl-h">إحصائيات الحضور</h3>
    <div class="tcl-stats">${attCards}</div>

    <h3 class="tcl-h">مؤشّر الإنجاز</h3>
    <div class="tcl-prog">
      <div class="tcl-bar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>
      <div class="tcl-prow">
        <span>إنجاز الواجبات ${toArabicDigits(pct)}٪ <small class="muted">(${
          toArabicDigits(asg.length - left)} من ${toArabicDigits(asg.length)})</small></span>
        <span class="muted">حُضِّروا ${toArabicDigits(marked)} من ${toArabicDigits(studs.length)} · ${toArabicDigits(attPct)}٪</span>
      </div>
    </div>

    ${twoCards}

    ${/* شارةُ الاعتماد: تظهر متى سُجّلت حالاتُ الطلاب كلِّهم في هذا اليوم */""}
    ${(studs.length && marked >= studs.length)
      ? `<div class="tcl-ok">${ic("checkCircle", 17)} تمّ اعتماد تحضير اليوم</div>` : ""}

    <h3 class="tcl-h">الطلاب/ات <span class="tcl-cnt">${toArabicDigits(studs.length)}</span></h3>
    <div class="tq-list">${rows || `<div class="ntf-empty">لا طلابَ في هذه الحلقة</div>`}</div>

    ${/* زرّان في الأسفل كما في الصورة. و«إضافة طالب» لم يُحذف — هو زرُّ «+»
          في الشريط الأخضر أعلى الشاشة. */""}
    <div class="tcl-act">
      <button type="button" class="btn btn-primary tcl-main"
        onclick="window.tcrcAttOpen && window.tcrcAttOpen()">
        ${ic("attend", 16)} اعتماد التحضير</button>
      <button type="button" class="btn btn-soft tcl-sec"
        onclick="window.tcrcAttLater && window.tcrcAttLater()">
        ${ic("clock", 16)} التحضير لاحقاً</button>
      ${/* =================================================================
           «رابطُ قوقل ميت لا يظهر للمعلّم الخاصّ بالحلقة»
           -----------------------------------------------------------------
           وُضع الزرُّ في teacherCircle، وهي ليست الشاشةَ المعروضة: مفتاحُ
           PAGES["teacher/circle"] مستبدَلٌ بـ tcrcView الأحدث. فالزرُّ
           كان يُبنى في شاشةٍ لا تُرسم. وموضعُه الصحيحُ هنا — مع زرّي
           التحضير اللذين يراهما المعلّم.
           ================================================================= */
        (maqraahBtn(c))}
    </div>
  </div>`;
}

/* جزءٌ من tcrcView — مستخرَجٌ بلا تغيير (٧٦٢) */
function tcrcAttCards(nPresent, nLate, nExcused, nAbsent) {
  return [
    ["حضور",      nPresent, "tcl-g"],
    ["تأخّر",      nLate,    "tcl-a"],
    ["غياب بعذر", nExcused, "tcl-b"],
    ["غياب",      nAbsent,  "tcl-r"]
  ].map(([h, n, t]) => `<div class="tcl-stat ${t}">
      <span class="tcl-slbl">${esc(h)}</span>
      <b class="tcl-snum">${toArabicDigits(n)}</b>
    </div>`).join("");
}

/* جزءٌ من tcrcView — مستخرَجٌ بلا تغيير (٧٦٢) */
function tcrcTwoCards(ptsOn, pts, left) {
  return `<div class="tcl-two">
    ${ptsOn ? `<div class="tcl-card">
      <span class="tcl-ico">${ic("star", 16)}</span>
      <span class="tcl-clbl">النقاط المتاحة</span>
      <b class="tcl-cnum">${toArabicDigits(pts)}</b>
    </div>` : ""}
    <div class="tcl-card">
      <span class="tcl-ico">${ic("book", 16)}</span>
      <span class="tcl-clbl">واجبات متبقية</span>
      <b class="tcl-cnum">${toArabicDigits(left)}</b>
    </div>
  </div>`;
}

/* جزءٌ من tcrcView — مستخرَجٌ بلا تغيير (٧٦٢) */
function tcrcRowsHtml(studsOrd, _noDay, _offWhy) {
  return studsOrd.map(s => {
    const off = _noDay[String(s.id)];
    return `<div class="tq-row tq-click${off ? " tq-off" : ""}"
      onclick="window.tcrcOpenStudent && window.tcrcOpenStudent('${jsAttr(s.id)}')">
      <div class="mini-avatar">${initials(s.name)}</div>
      <div class="tq-name"><strong>${esc(s.name || "—")}</strong>
        ${tcrcSubLine(s)}</div>
      ${/* «حدّدتُ جميعَ الأيّام لجميع الطلاب فلِمَ يظهر ليس يومه؟»: الشارةُ تظهر لمن لا واجبَ له
            اليوم، وكانت تقول «ليس يومه» أيّاً كان السبب — وقد يكون اليومُ يومَه والسببُ غيرُه (لا خطةَ
            له · خطتُه لا دروسَ فيها هذا اليوم · تحضيرٌ فقط · إجازةُ الحلقة). فتقول الآن سببَها الفعليّ،
            و«ليس يومه» حين يكون اليومُ خارجَ أيّام دوامه وحدَه */""}
      ${off ? `<span class="tq-noday">${esc(_offWhy(s.id))}</span>` : ""}
      <div class="tq-marks">${tcrcMarks(s.id)}</div>
      ${/* شارةُ حالة الحضور («لم يُسجَّل» / «حاضر» …) رُفعت بطلب صاحب
            المشروع. حالُ التحضير يبقى في بطاقات الإحصاء أعلى الشاشة
            («حُضِّروا كذا من كذا») وفي «اعتماد التحضير» أسفلها. */""}
      ${/* أيقونتا يسار الصفّ (السهم وزرُّ تعديل الحالة) رُفعتا بطلب صاحب
            المشروع. الصفُّ كلُّه يبقى مضغوطاً يفتح صفحةَ الطالب، وتعديلُ
            حالةِ طالبٍ بعينه يبقى من «اعتماد التحضير» أسفل الشاشة —
            ودالّتُه tcrcAttOne باقيةٌ في مكانها لم تُحذف. */""}
    </div>`;
  }).join("");
}
window.tcrcView = tcrcView;

/* =========================================================
   EVENT DELEGATION
   ========================================================= */
/* (٧٦٢) مجموعاتُ إجراءات النقر بترتيبها — انظر clickNavMsgAtt وما بعدها أسفلَ المستمع */
const CLICK_ACTS = [clickNavMsgAtt, clickDutyRecite, clickOpsComplex, clickMosqueModal, clickCircle, clickStudent, clickStudentState, clickTeacher, clickProgramData, clickSaveFacility, clickSavePeople, clickSaveBuilder, clickBuilderCreate, clickPathRequests];
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-action]");
  if (!t) return;
  const a = t.dataset.action;
  if ((a === "close-modal" || a === "close-panel") &&
      (t.classList.contains("modal-back") || t.classList.contains("panel-back")) &&
      e.target !== t) {
    return;
  }
  /* (٧٦٢) المحوِّلُ مقسومٌ مجموعاتٍ بترتيب حالاته: أوّلُ مجموعةٍ فيها الإجراءُ تنفّذه */
  CLICK_ACTS.some(fn => fn(e, t, a));
});

/* (٧٦٢) إجراءاتُ النقر: التنقّل والمنشأة المفتوحة والرسائل والحضور — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickNavMsgAtt(e, t, a) {
  switch (a) {
    case "nav": /* فرزُ المساجد يُمرَّر مع الانتقال: بطاقةُ «مساجد تابعة» كانت تفتح
       الصفحة بكلّ المساجد، فيبدو الرقمُ غيرَ مطابقٍ لما فُتح. الفرزُ
       يُحفظ في الجلسة لأن STATE يبدأ من جديد مع كلّ صفحة. */
    if (t.dataset.mq) { try { sessionStorage.setItem("__mqFilter", t.dataset.mq); } catch (e) { softFail("attendance-audio:2474", e); } }
    go(t.dataset.page);
    break;
    case "fac-open": var _fcoll = t.dataset.coll || "complexes";
    var _fid   = t.dataset.id;
    /* كلُّ دخولٍ يبدأ من الطلاب: التبويبُ حالةُ عرضٍ لا تُورَّث بين منشأتين */
    STATE.facTab = "students"; STATE.facStuQ = "";
    /* البطاقةُ قد تكون في لوحة التحكم، وهي لا ترسم تفاصيل المنشأة.
       كان الزرُّ يضبط الحالة ثمّ يعيد الرسم فلا يتغيّر شيء ويبدو معطّلاً.
       الآن ينتقل إلى صفحة المنشآت أو المساجد حاملاً المنشأة المطلوبة. */
    /* سياقُ المنشأة يُحفظ في الجلسة لا في STATE وحده: القائمةُ الجانبية
       تُبنى في كلّ صفحة، و STATE يبدأ من جديد مع كلّ انتقال — فلولا
       الجلسةُ لعادت قائمةُ النظام أوّلَ ما ينتقل داخل المنشأة. */
    try { sessionStorage.setItem("__facCtx", JSON.stringify({ coll: _fcoll, id: _fid })); } catch (e) { softFail("attendance-audio:2487", e); }
    if (STATE.page !== "complexes" && STATE.page !== "mosques") {
      try { sessionStorage.setItem("__facView", JSON.stringify({ coll: _fcoll, id: _fid })); } catch (e) { softFail("attendance-audio:2489", e); }
      closePanel(); go(_fcoll === "mosques" ? "mosques" : "complexes");
      break;
    }
    STATE.facilityView = { coll: _fcoll, id: _fid };
    STATE.facTab = "dashboard";
    closePanel(); mount();
    /* القائمةُ الجانبية تُبدَّل بنافذة المنشأة */
    if (typeof window.__adminBuildNav === "function") window.__adminBuildNav();
    break;
    case "fac-back": STATE.facilityView = null; STATE.facTab = "dashboard";
    try { sessionStorage.removeItem("__facCtx"); } catch (e) { softFail("attendance-audio:2500", e); }
    /* الرجوع من صفحةٍ أخرى داخل المنشأة يعود إلى صفحة المنشآت نفسها */
    if (STATE.page !== "complexes" && STATE.page !== "mosques") { go("complexes"); break; }
    mount();
    /* وتعود القائمةُ العامّة مكانَ قائمة المنشأة */
    if (typeof window.__adminBuildNav === "function") window.__adminBuildNav();
    break;
    case "notif-read":     notifPageRead(t.dataset.id); break;
    case "msg-open":     msgOpen(t.dataset.id); break;
    case "msg-new":      closeModal(); window.msgCompose(); break;
    case "msg-inbox":    closeModal(); window.openMsgPanel(); break;
    case "contacts":     window.openContacts(); break;
    case "wa-open": {
      /* الرابط داخل نافذة منبثقة قد يُحجَب فتحه، فيُفتح برمجياً مع
         بديل يستبدل الصفحة إن مُنع، ورسالة تشرح السبب عند الفشل. */
      const url = t.dataset.url;
      if (!url) { showToast("لا يوجد رقم واتساب لهذه الجهة", "warn"); break; }
      let w = null;
      try { w = window.open(url, "_blank", "noopener"); } catch (e) { softFail("attendance-audio:2518", e); }
      if (!w) {
        showToast("سُمح بفتح واتساب — إن لم يفتح فالمتصفح يحجب النوافذ", "info");
        location.href = url;
      }
      break;
    }
    case "msg-to":       window.msgCompose(t.dataset.id, t.dataset.name); break;
    case "msg-send":     msgSend(); break;
    case "msg-back":     closeModal(); window.openMsgPanel(); break;
    case "msg-reply":    msgReply(); break;
    case "msg-read-all": msgReadAll(); break;
    case "notif-read-all": notifPageReadAll(); break;
    case "mq-filter": {
      const f = mqFilter();
      f.kind = t.dataset.kind || "all";
      f.complexId = f.kind === "one" ? (t.dataset.id || "") : "";
      const pan = document.getElementById("mqFilterPanel");
      if (pan) pan.style.display = "none";
      mount();
      break;
    }
    case "att-set":  attSet(t.dataset.student, t.dataset.status, t.dataset.circle || "", t.dataset.kind || ""); break;
    case "att-shift": attShift(t.dataset.days); break;
    case "att-rest": attMarkRest(); break;
    case "att-rest-absent": attMarkRestAbsent(); break;
    case "att-excuse": attExcuseAsk(t.dataset.student, false); break;
    case "att-excuse-save": attExcuseSave(t.dataset.ids); break;
    case "att-bulk": attBulk(t.dataset.status); break;
    case "att-save": attSaveAll(); break;
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: الواجبات والتسميع والمستخدم والتبويبات — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickDutyRecite(e, t, a) {
  switch (a) {
    case "modal-student-duty": modalDuty(t.dataset.id, t.dataset.focus || ""); break;
    case "fab-duty":   fabDuty(); break;
    case "fab-pick":   closeModal(); modalDuty(t.dataset.id); break;
    case "save-student-duty": saveDuty(); break;
    case "bulk-duty":       modalBulkDuty(); break;
    case "bulk-tomorrow":   STATE.dutyDay = "tomorrow"; modalBulkDuty(); break;
    case "tomorrow-duty":   STATE.dutyDay = "tomorrow"; modalDuty(t.dataset.id); break;
    case "save-bulk-duty":  saveBulkDuty(); break;
    case "link-plans":      modalLinkPlan(); break;
    case "save-link-plans": saveLinkPlans(); break;
    case "fix-moved-records": {
      if (!isTopAdmin()) { showToast("لمدير النظام وحده", "warn"); break; }
      const _list = movedStrays();
      const _sts = [...new Set(_list)];
      _sts.forEach(st => stuMoveFollow(st));
      showToast("نُقلت " + toArabicDigits(_list.length) + " خطةً وواجباً مع " + toArabicDigits(_sts.length) + " طالباً", "info");
      mount();
      break;
    }
    case "fix-plan-links": {
      /* يربط كل خطة بلا معرّف بالطالب صاحب الاسم نفسه */
      const studs = cur("students");
      /* (٦٠٦) «رُبطت» بعد قبول الخادم — وما رُفض يعود بلا ربط */
      const _fx = [];
      (DB.plans || []).forEach(pl => {
        if (pl.studentId) return;
        const stx = studs.find(x => nameKey(x.name) === nameKey(pl.student));
        if (stx) {
          const had = Object.prototype.hasOwnProperty.call(pl, "studentId"), prev = pl.studentId;
          pl.studentId = String(stx.id);
          _fx.push([pl, () => { if (had) pl.studentId = prev; else delete pl.studentId; }]);
        }
      });
      if (!_fx.length) { mount(); showToast("لا توجد خطة يمكن ربطها — الأسماء غير متطابقة", "warn"); break; }
      saveManyOrUndo("plans", _fx).then(res => {
        mount();
        if (res.bad) return;
        showToast("رُبطت " + toArabicDigits(res.ok) + " خطة بأصحابها", "success");
      });
      break;
    }
    case "duty-approve": decideDuty(t.dataset.id, true); break;
    case "duty-reject":  decideDuty(t.dataset.id, false); break;
    case "sess-approve": approveSession(t.dataset.id); break;
    case "sess-open":    unapproveSession(t.dataset.id); break;
    case "recite-kind": reciteForm().kind = t.dataset.kind;
    /* السردُ يبدأ من حيث انتهى أمس: يُملأ الموضعُ ولا يُسأل عنه.
       وفي أوّل يومٍ لا موضعَ سابق، فيُترك للمعلّم يُدخله. */
    if (t.dataset.kind === SARD_ID_KIND()) {
      const sid = val("#r_student", "");
      const st = sardStart(sid);
      if (st && st.s) {
        const fS = document.getElementById("r_fromS");
        const fA = document.getElementById("r_fromA");
        if (fS) fS.value = st.s;
        if (fA) fA.value = Math.max(1, Number(st.a) || 1);
        if (typeof window.reciteMeasure === "function") window.reciteMeasure();
      }
    }
    mount(); break;
    case "recite-grade": reciteForm().grade = t.dataset.grade; mount(); break;
    case "recite-save":  reciteSave(); break;
    case "recite-again": reciteAgain(); break;
    case "recite-del":   reciteDelete(t.dataset.id); break;
    case "mus-go":    mushafGo(t.dataset.page); break;
    case "mus-clear": mushafClear(); break;
    case "modal-user": window.userForm(t.dataset.id || "", t.dataset.role || (t.dataset.id ? "" : "mosqueManager")); break;
    case "user-save":  window.userSave(); break;
    case "iface": setIface(t.dataset.iface); break;
    case "tab": STATE.tab[t.dataset.group] = t.dataset.tab;
    if (t.dataset.group === "plans") {
      $$(".tabs .tab").forEach(x => x.classList.toggle("active", x.dataset.tab === t.dataset.tab));
      const panel = $("#plansPanel");
      if (panel) { panel.innerHTML = plansTab(t.dataset.tab); runAnimations(panel); }
    }
    break;
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: نوافذُ التأكيد العامّة والمجمّعات — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickOpsComplex(e, t, a) {
  switch (a) {
    /* ---- إجراءات جدول الأشخاص ---- */
    case "mvs-run-do":      window.mvsRunDo();       break;
    case "mvc-run-do":      window.mvcRunDo();       break;
    case "trm-save":        window.trmSave();        break;
    case "trm-del":         window.trmDelete(t.dataset.id); break;
    case "sct-save":        window.sctSave();        break;
    case "sct-supers-save": window.sctSupersSave();  break;
    case "sct-del-do":      window.sctDeleteDo();    break;
    case "prg-save":        window.prgSave();        break;
    case "del-ask-yes":     window.delAskYes();      break;
    case "prg-del-do":      window.prgDeleteDo();    break;
    case "xct-save":        window.xctSave();        break;
    case "xsup-save":       window.xsupSave();       break;
    case "xs-path-save":    window.xsPathSave();     break;
    case "xs-path-del-do":  window.xsPathDeleteDo();  break;
    case "sheet-send-do":   window.sheetSendDo();   break;
    case "rec-save":        window.recSave();       break;
    case "rec-transfer-do": window.recTransferDo(); break;
    case "rec-delete-do":   window.recDeleteDo();   break;
    case "pt-send-msg":  window.ptSend("msg");  break;
    case "pt-send-bell": window.ptSend("bell"); break;
    case "pt-delete":    window.ptDelete();     break;
    case "pt-set-pwd":   window.ptPwdSave();    break;
    case "pt-pwd-link":  window.ptPwdLink();    break;

    /* ---- المجمعات ---- */
    case "panel-complex": panelComplex(t.dataset.id); break;
    case "modal-complex":
      if (!mayCreateComplex()) { showToast("إنشاءُ المجمّعات لمدير النظام", "warn"); break; }
      modalComplex(); break;
    case "save-complex": {
      if (!mayCreateComplex()) { showToast("إنشاءُ المجمّعات لمدير النظام", "warn"); break; }
      const name = val("#cx_name");
      if (!name) { showToast("اسم المجمع مطلوب", "warn"); break; }
      const o = {
        id: Date.now(), name,
        region: val("#cx_region", "—"),
        manager: val("#cx_manager", "—"),
        phone: val("#cx_phone", "—"),
        status: val("#cx_status", "نشط")
      };
      DB.complexes.push(o);
      /* (٧٢٩) «أُضيف» بعد قبول الخادم — وإن رُفض لا يبقى في القائمة وتبقى النافذة */
      saveOrUndo("complexes", o, () => { const k = DB.complexes.indexOf(o); if (k > -1) DB.complexes.splice(k, 1); }).then(ok => {
        if (!ok) return;
        if (!STATE.complexId) STATE.complexId = o.id;
        closeModal(); renderComplexSelect(); renderNav(); mount();
        showToast("تمت إضافة المجمع وحفظه في قاعدة البيانات");
      });
      break;
    }
    case "edit-complex": if (!mayEditComplex(DB.complexes.find(x => x.id == t.dataset.id))) { showToast("تعديلُ المجمّع لمدير النظام ومدير المجمّع", "warn"); break; }
    modalEditComplex(t.dataset.id); break;
    case "save-edit-complex": {
      const cx = DB.complexes.find(x => x.id == t.dataset.id);
      if (!cx) { showToast("المجمع غير موجود", "warn"); break; }
      if (!mayEditComplex(cx)) { showToast("تعديلُ المجمّع لمدير النظام ومدير المجمّع", "warn"); break; }
      const name = val("#ecx_name", cx.name);
      if (!name) { showToast("اسم المجمع مطلوب", "warn"); break; }
      const _ucx = objUndo(cx);
      cx.name = name;
      cx.manager = val("#ecx_manager", cx.manager || "");
      cx.facType = val("#ecx_factype", cx.facType || "");
      cx.facClass = val("#ecx_facclass", cx.facClass || "");
      cx.circleTypes = Array.isArray(window.__editTypes) ? window.__editTypes.slice() : (cx.circleTypes || []);
      if (window.__editPhoto) cx.photo = window.__editPhoto;
      cx.region = val("#ecx_region", cx.region || "");
      cx.phone = val("#ecx_phone", cx.phone || "");
      cx.status = val("#ecx_status", cx.status);
      /* (٧٢٩) «تم الحفظ» بعد قبول الخادم — وإن رُفض عاد المجمّعُ وبقيت النافذة */
      saveOrUndo("complexes", cx, _ucx).then(ok => {
        if (!ok) return;
        closeModal(); renderComplexSelect(); mount();
        showToast("تم حفظ تعديلات المجمع");
      });
      break;
    }
    case "toggle-complex": {
      const cx = DB.complexes.find(x => x.id == t.dataset.id);
      if (!cx) { showToast("المجمع غير موجود", "warn"); break; }
      if (!mayEditComplex(cx)) { showToast("تعديلُ المجمّع لمدير النظام ومدير المجمّع", "warn"); break; }
      const _ucx = objUndo(cx);
      cx.status = cx.status === "نشط" ? "متوقف" : "نشط";
      /* (٧٢٩) بعد قبول الخادم — وإن رُفض عادت الحالة */
      saveOrUndo("complexes", cx, _ucx).then(ok => {
        if (!ok) return;
        mount();
        showToast(cx.status === "نشط" ? "تم تشغيل المجمع" : "تم إيقاف المجمع");
      });
      break;
    }
    case "switch-complex": STATE.complexId = t.dataset.id;
    STATE.planId = null;
    renderComplexSelect(); renderNav(); mount();
    closePanel();
    showToast("المجمع النشط الآن: " + complexName(STATE.complexId), "info");
    break;
    case "delete-complex": {
      const cx = DB.complexes.find(x => x.id == t.dataset.id);
      if (!cx) { showToast("المجمع غير موجود", "warn"); break; }
      if (!mayCreateComplex()) { showToast("حذفُ المجمّعات لمدير النظام", "warn"); break; }
      openModal("حذف المجمع", "تأكيد الحذف",
        `${noteCard("سيتم حذف مجمع <strong>" + esc(cx.name) + "</strong> نهائياً من قاعدة البيانات. <strong>لن تُحذف</strong> بياناته (المساجد والطلاب) تلقائياً، لكنها ستصبح بلا مجمع. لا يمكن التراجع.")}`,
        `<button class="btn btn-danger" data-action="delete-complex-confirm" data-id="${cx.id}">${ic("x", 16)} نعم، احذف المجمع</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
      break;
    }
    case "delete-complex-confirm": {
      if (!mayCreateComplex()) { showToast("حذفُ المجمّعات لمدير النظام", "warn"); break; }
      const id = t.dataset.id;
      DB.complexes = DB.complexes.filter(x => x.id != id);
      persistDelete("complexes", id);
      if (STATE.complexId == id) STATE.complexId = DB.complexes[0] ? DB.complexes[0].id : null;
      closeModal(); renderComplexSelect(); renderNav(); mount();
      showToast("تم حذف المجمع");
      break;
    }
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: المساجد واللوحات والنوافذ والإغلاق — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickMosqueModal(e, t, a) {
  switch (a) {
    /* ---- المساجد ---- */
    case "delete-mosque": {
      const mq = DB.mosques.find(x => x.id == t.dataset.id);
      if (!mq) { showToast("المسجد غير موجود", "warn"); break; }
      const nC = DB.circles.filter(c => String(c.mosqueId || "") === String(mq.id)).length;
      const nS = DB.students.filter(x => String(x.mosqueId || "") === String(mq.id)).length;
      openModal("حذف المسجد", "تأكيد الحذف",
        `${noteCard("سيتم حذف مسجد <strong>" + esc(mq.name) + "</strong> نهائياً من قاعدة البيانات." +
          (nC || nS ? " ويتبعه <strong>" + nC + "</strong> حلقة و<strong>" + nS + "</strong> طالباً — <strong>لن تُحذف</strong> معه لكنها ستصبح بلا مسجد." : "") +
          " لا يمكن التراجع.")}`,
        `<button class="btn btn-danger" data-action="delete-mosque-confirm" data-id="${mq.id}">${ic("x", 16)} نعم، احذف المسجد</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
      break;
    }
    case "delete-mosque-confirm": {
      const id = t.dataset.id;
      DB.mosques = DB.mosques.filter(x => x.id != id);
      persistDelete("mosques", id);
      closeModal(); renderNav(); mount();
      showToast("تم حذف المسجد");
      break;
    }
    case "panel-mosque": panelMosque(t.dataset.id); break;
    case "toggle-mosque": {
      const m = DB.mosques.find(x => x.id == t.dataset.id);
      if (!m) { showToast("المسجد غير موجود", "warn"); break; }
      const _um = objUndo(m);
      m.status = m.status === "نشط" ? "متوقف مؤقت" : "نشط";
      /* (٧٢٩) الفهرسُ والإعلانُ بعد قبول الخادم — وإن رُفض عادت الحالة */
      saveOrUndo("mosques", m, _um).then(ok => {
        if (!ok) return;
        /* الفهرسُ العلنيّ يتبع الحالة فوراً (٤٣٢) — كان لا يُحدَّث إلا مع حفظ النموذج */
        if (typeof window.pubMosqueIndexSync === "function") window.pubMosqueIndexSync();
        mount();
        showToast(m.status === "نشط" ? "تم تشغيل المسجد" : "تم إيقاف المسجد مؤقتاً");
      });
      break;
    }
    case "edit-mosque": modalEditMosque(t.dataset.id); break;
    case "save-edit-mosque": {
      const m = DB.mosques.find(x => x.id == t.dataset.id);
      if (!m) { showToast("المسجد غير موجود", "warn"); break; }
      const name = val("#ecx_name", m.name);
      if (!name) { showToast("اسم المسجد مطلوب", "warn"); break; }
      const emOldName = m.name;
      const _um = objUndo(m);
      m.name = name;
      m.manager = val("#ecx_manager", m.manager || "");
      m.facType = val("#ecx_factype", m.facType || "");
      m.facClass = val("#ecx_facclass", m.facClass || "");
      m.circleTypes = Array.isArray(window.__editTypes) ? window.__editTypes.slice() : (m.circleTypes || []);
      if (window.__editPhoto) m.photo = window.__editPhoto;
      m.region = val("#ecx_region", m.region || "");
      m.phone = val("#ecx_phone", m.phone || "");
      m.status = val("#ecx_status", m.status);
      /* (٧٢٩) المسجدُ يُحفظ أوّلاً؛ ونقلُ اسمه إلى ما يتبعه والفهرسُ و«تم الحفظ» بعد قبول
         الخادم — وإن رُفض عاد المسجدُ كما كان وبقيت النافذة */
      saveOrUndo("mosques", m, _um).then(ok => {
      if (!ok) return;
      /* =================================================================
         الاسمُ المكرَّرُ يتبع الأصل (٤٣٠)
         -----------------------------------------------------------------
         الحلقاتُ والطلابُ والمعلّمون يحملون اسمَ مسجدهم نصّاً بجوار
         معرّفه، وكان تغييرُ الاسم يُبقيه قديماً فيها — وبعضُ اللوحات تطابق
         بالاسم. فيُحدَّث النصُّ وحدَه لمن ارتبط بهذا المسجد بمعرّفه وكان
         يحمل اسمَه القديم بعينه؛ والمعرّفُ mosqueId لا يُمسّ — كما في
         تغيير اسم الحلقة.
         ================================================================= */
      if (String(emOldName || "") !== String(m.name || "")) {
        ["circles", "students", "teachers"].forEach(cl => {
          (DB[cl] || []).forEach(r => {
            if (!r || String(r.mosqueId || "") !== String(m.id)) return;
            if (String(r.mosque || "") !== String(emOldName || "")) return;
            r.mosque = m.name;
            persistSet(cl, r);
          });
        });
      }
      /* وفهرسُ صفحة التسجيل يتبع الاسمَ والحالة */
      try { if (window.pubMosqueIndexSync) window.pubMosqueIndexSync(); } catch (e) { softFail("attendance-audio:2822", e); }
      closeModal(); mount();
      showToast("تم حفظ تعديلات المسجد");
      });
      break;
    }

    case "panel-circle": panelCircle(t.dataset.id); break;
    case "panel-student": panelStudent(t.dataset.id); break;
    case "panel-program": panelProgram(t.dataset.id); break;
    case "panel-teacher": panelTeacher(t.dataset.id); break;

    case "modal-mosque": modalMosque(); break;
    case "modal-circle": modalCircle(); break;
    case "modal-student": modalStudent(); break;
    case "modal-teacher": modalTeacher(); break;
    case "modal-program": modalProgram(); break;
    case "modal-level": modalLevel(); break;
    case "modal-duty": modalDutyType(); break;
    case "modal-daily-duties": modalDailyDuties(t.dataset.id); break;
    case "modal-report": modalReport(t.dataset.name); break;
    case "export-report": exportReportCSV(t.dataset.name); break;
    case "modal-edit-path": modalEditPath(t.dataset.id); break;
    case "modal-freeze": modalFreeze(t.dataset.id); break;
    case "modal-add-comp": modalAddComp(t.dataset.id); break;
    case "modal-promote": modalPromote(t.dataset.id); break;
    case "plan-open": { const _op = planOfDs(t.dataset.id); STATE.planId = _op ? _op.id : t.dataset.id; mount(); break; }
    case "plan-back": STATE.planId = null; mount(); break;
    case "close-modal":
      /* النقرُ على الخلفية وحدها لا يُسقط تعديلاتٍ لم تُحفظ (٤٢٩) */
      if (t.classList.contains("modal-back") && e.target === t && modalDirty()) { modalDirtyWarn(); break; }
      closeModal(); break;
    case "close-panel": closePanel(); break;
    case "toast": showToast(t.dataset.msg || "تم التنفيذ", t.dataset.type || "success"); break;
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: الحلقات — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickCircle(e, t, a) {
  switch (a) {
    /* ---- الحلقات ---- */
    case "edit-circle": modalEditCircle(t.dataset.id); break;
    case "save-edit-circle": {
      const c = DB.circles.find(x => x.id == t.dataset.id);
      const _uc = c ? objUndo(c) : null;
      if (!c) { showToast("الحلقة غير موجودة", "warn"); break; }
      const name = val("#ec_name", c.name);
      if (!name) { showToast("اسم الحلقة مطلوب", "warn"); break; }
      /* الوقتُ الثابت ساعةٌ صحيحة: 00:00 إلى 23:59 */
      if (val("#ec_mode", c.anchor ? "anchor" : "fixed") !== "anchor") {
        const _s = val("#ec_start", ""), _e = val("#ec_end", "");
        if ((_s && !clockValid(_s)) || (_e && !clockValid(_e))) {
          showToast("الوقت غير صحيح — الساعة من 00 إلى 23 والدقائق من 00 إلى 59", "warn"); break;
        }
      }
      const ecOldName = c.name;
      c.name = name;
      c.photo = photoVal("ec_photo", c.photo || "");   /* شعارُ الحلقة */
      photoReset("ec_photo");
      c.type = val("#ec_type", c.type);
      c.days = daysValue("ec_days");
      c.start = val("#ec_start", c.start);
      c.end = val("#ec_end", c.end);
      const ecMode = val("#ec_mode", c.anchor ? "anchor" : "fixed");
      c.anchor = ecMode === "anchor" ? val("#ec_anchor", "Asr") : "";
      c.offset = ecMode === "anchor" ? (Number(val("#ec_offset")) || 0) : 0;
      c.endAnchor = ecMode === "anchor" ? val("#ec_endAnchor", "") : "";
      c.status = val("#ec_status", c.status);
      c.capacity = Number(val("#ec_cap")) || 0;
      c.termId = val("#ec_term", c.termId || "");
      /* =================================================================
         «إذا أضفتُ رابطاً لجوجل ميت وأردتُ أن أُزيله بعد ذلك يُزال معي»
         -----------------------------------------------------------------
         val تردُّ القيمةَ القديمة حين يكون الحقلُ فارغاً، وهو حارسٌ في
         محلِّه: حقلٌ غائبٌ عن النموذج لا يُمحى بفراغ. لكنّ هذا الحقل
         مرسومٌ أمام صاحبه، وإفراغُه قصدٌ لا سهو — فكان الرابطُ لا يُمحى
         أبداً، ومقرأةُ الحلقة تُفتَّح بوجوده وحدَه فلا سبيلَ إلى إطفائها.

         فيُقرأ من الحقل نفسِه متى كان مرسوماً، فإن غاب بقي ما في السجلّ
         كما هو. ولا يُمسّ حقلٌ آخر.
         ================================================================= */
      { const elMaq = document.getElementById("ec_maq");
        if (elMaq) c.maqraahUrl = String(elMaq.value || "").trim();
        else c.maqraahUrl = c.maqraahUrl || ""; }
      { const aw = val("#ec_attwho", ""); if (ATT_WHO.some(x => x.k === aw)) c.attWho = aw; else delete c.attWho; }

      const ecFac = facTwoValue("ec_cx", "ec_mosque");
      if (ecFac.complexId) { c.complexId = ecFac.complexId; c.mosque = ecFac.mosque; c.mosqueId = ecFac.mosqueId; }

      /* تغيير معلّم الحلقة يسري على طلابها: الطالب يرث معلّمه منها،
         وتركه بلا مزامنة يُبقيهم منسوبين لمعلّم غادر. */
      /* يُغيَّر المعلّمُ إن غيّره المستخدمُ في القائمة وحدَه، ولمعلّمٍ بعينه (٤٣١) */
      const ecTEl = document.getElementById("ec_teacher");
      const ecTId = ecTEl ? String(ecTEl.value || "") : "";
      const ecTRec = ecTId ? (DB.teachers || []).find(t2 => String(t2.id) === ecTId) : null;
      const ecT = ecTRec ? ecTRec.name : "";
      let synced = 0;
      const oldTeacherId = c.teacherId || "";
      const ecTChg = !!(ecTEl && ecTRec && ecTId !== String(ecTEl.dataset.orig || ""));
      if (ecTChg) {
        c.teacher = ecT;
        c.teacherId = String(ecTRec.id);
        /* المعلّم الجديد لا يبقى مساعداً لنفسه */
        if (Array.isArray(c.assistants) && c.teacherId) {
          c.assistants = c.assistants.filter(x => String(x) !== String(c.teacherId));
        }
      }
      /* =================================================================
         (٧٣٢) الحلقةُ تُحفظ أوّلاً، ثمّ ما يتبعها
         -----------------------------------------------------------------
         كان طلابُ الحلقة وسجلّا المعلّمَين ونطاقُهما يُكتبون قبل الحلقة، فإن رُفضت
         الحلقةُ بقي الطلابُ منسوبين إلى معلّمٍ لم تُسنَد إليه حلقتُهم. الآن لا
         يُمسّ شيءٌ تابعٌ حتى يقبل الخادمُ الحلقة، وإن رُفضت عادت كما كانت.
         ================================================================= */
      saveOrUndo("circles", c, _uc).then(ok => {
      if (!ok) return;
      /* (٧٤٩) ما يتبع تغييرَ معلّم الحلقة في دالّةٍ واحدة يشاركها نموذجُ المعلّم (tCircleTake) */
      if (ecTChg) synced = circleTeacherFollow(c, oldTeacherId, ecTRec);

      /* =================================================================
         اسمُ الحلقة الجديدُ يظهر عند الجميع
         -----------------------------------------------------------------
         سجلُّ الطالب والمعلّم يحمل اسمَ حلقته نصّاً (circle) تقرؤه جداولُ
         الإدارة وتقاريرُها، فكان تغييرُ اسم الحلقة يظهر للمعلّم ويبقى
         الاسمُ القديمُ في جدول الطلاب. يُحدَّث النصُّ وحدَه لمن هم فيها
         بمعرّفها — والمعرّفُ circleId لا يُمسّ، فلا نقلَ ولا تبديلَ حلقة.
         ================================================================= */
      if (String(ecOldName || "") !== String(c.name || "")) {
        ["students", "teachers"].forEach(cl => {
          (DB[cl] || []).forEach(r => {
            if (!r || String(r.circleId || "") !== String(c.id)) return;
            if (String(r.circle || "") !== String(ecOldName || "")) return;
            r.circle = c.name;
            persistSet(cl, r);
          });
        });
      }

      /* (٧٢٩) التنبيهُ و«تم الحفظ» بعد قبول الخادم الحلقةَ — وإن رُفضت عادت الحلقةُ كما كانت
         وبقيت النافذة، ورسالةُ الرفض من persistFail */
      /* «تم تعديل أو تحديث بيانات الحلقة» — تنبيهٌ لمعلّمها الحاليّ */
      try {
        if (c.teacherId) notifyUser(c.teacherId, "circleEdited",
          "حُدِّثت بياناتُ حلقة «" + (c.name || "") + "».");
      } catch (e) { softFail("attendance-audio:2961", e); }
      if (synced) showToast("نُقل " + toArabicDigits(synced) + " طالباً إلى المعلّم الجديد", "info");
      closeModal(); mount();
      showToast("تم حفظ تعديلات الحلقة");
      });
      break;
    }
    case "delete-circle": {
      const c = DB.circles.find(x => x.id == t.dataset.id);
      if (!c) { showToast("الحلقة غير موجودة", "warn"); break; }
      if (circleDelBlocked(c.id)) break;
      openModal("حذف الحلقة", "تأكيد الحذف",
        `${noteCard("سيتم حذف حلقة <strong>" + esc(c.name) + "</strong> نهائياً من قاعدة البيانات. لا يمكن التراجع.")}`,
        `<button class="btn btn-danger" data-action="delete-circle-confirm" data-id="${c.id}">${ic("x", 16)} نعم، احذف الحلقة</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
      break;
    }
    case "delete-circle-confirm": {
      const id = t.dataset.id;
      if (circleDelBlocked(id)) { closeModal(); break; }
      DB.circles = DB.circles.filter(x => x.id != id);
      persistDelete("circles", id);
      closeModal(); renderNav(); mount();
      showToast("تم حذف الحلقة");
      break;
    }
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: تعديلُ الطالب — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickStudent(e, t, a) {
  switch (a) {
    /* ---- الطلاب ---- */
    /* «تعديل» يفتح بطاقةَ الطالب: هي الشاشةُ الكاملة بتبويبَيها، والنموذجُ
       القديم كان يعرض نصفَ الحقول في قائمةٍ طويلة. وما كان فيه وحدَه —
       الصورةُ والمنشأةُ والحلقةُ والحلقاتُ الإضافية ووضعُ التسجيل
       والملاحظاتُ الصحية ووضعُ كبار السن — أُضيف إلى البطاقة فلا يضيع. */
    case "edit-student": panelStudent(t.dataset.id); break;
    case "save-edit-student": {
      const s = DB.students.find(x => x.id == t.dataset.id);
      if (!s) { showToast("الطالب غير موجود", "warn"); break; }
      /* (٦٠٦) لقطةٌ قبل التعديل: إن رفض الخادمُ الحفظ — أو رُدّ الحفظُ قبل الكتابة لسعة
         الحلقة أو رقم الهوية — عاد السجلُّ في الشاشة كما كان، ولا يُعلن «تم الحفظ» */
      const _esSnap = JSON.parse(JSON.stringify(s));
      const name = val("#es_name", s.name);
      if (!name) { showToast("اسم الطالب مطلوب", "warn"); break; }
      s.name = name;
      s.photo = photoVal("es_photo", s.photo || "");
      /* العمر محسوب من الميلاد: القيمة المكتوبة كانت تشيخ مع الطالب ولا تتغيّر */
      s.birth = val("#es_birth", s.birth || "");
      const esAge = ageFromBirth(s.birth);
      if (esAge != null) s.age = String(esAge);
      /* الرقمُ بمفتاحه، والمفتاحُ يُحفظ ليُقرأ الحقلُ صحيحاً في كلّ نموذج */
      const _ep = phoneRead("es_parent");
      if (_ep) { s.parent = _ep.full; s.parentCC = _ep.cc; }
      else s.parent = val("#es_parent", s.parent || "");
      const esFac = facTwoValue("es_cx", "es_mosque");
      s.mosque    = esFac.mosque;
      s.mosqueId  = esFac.mosqueId;
      s.complexId = esFac.complexId;
      /* والسعةُ تُحترم هنا كما في نموذج الإضافة: من ينتقل إلى حلقةٍ
         ممتلئةٍ يُردّ، ومن هو فيها أصلاً يُحفظ كما كان */
      {
        const _newCir = val("#es_circle", s.circle);
        const _esRec0 = stuCircleRec(s, _newCir);
        const _newId  = _esRec0 ? String(_esRec0.id) : "";
        if (_newId && String(_newId) !== String(s.circleId || "") && circleCapBlock(_newId, s.id)) { recRestore(s, _esSnap); break; }
      }
      let esCircleRec = stuCircleRec(s, val("#es_circle", s.circle));
      /* (D16) الحلقةُ من المسجد المختار: إن كانت باسمها حلقةٌ فيه فهي هي، وإلّا رُدّ الحفظ —
         كان يُحفظ الطالبُ في مسجدٍ وحلقتُه في مسجدٍ آخر */
      if (esCircleRec && s.mosqueId && esCircleRec.mosqueId != null && esCircleRec.mosqueId !== "" &&
          String(esCircleRec.mosqueId) !== String(s.mosqueId)) {
        const _n = String(val("#es_circle", s.circle) || "").trim();
        const _inMq = dbArr("circles").find(c => c &&
          String(c.name || "").trim() === _n && String(c.mosqueId || "") === String(s.mosqueId));
        if (!_inMq) {
          recRestore(s, _esSnap);
          showToast("حلقة «" + _n + "» ليست في المسجد المختار — اختر حلقةً منه أو غيّر المسجد", "warn");
          break;
        }
        esCircleRec = _inMq;
      }
      s.circle = val("#es_circle", s.circle);
      /* مزامنة معرّف الحلقة مع الاسم الجديد — بدونها يتناقض الاثنان */
      s.circleId = esCircleRec ? String(esCircleRec.id) : (s.circleId || "");
      if (esCircleRec) stuTeacherFromCircle(s, esCircleRec);   /* (٧٥٠) */
      s.attType = val("#es_attType", s.attType);
      /* «تحضير فقط»: يُحضَّر ويُتابَع حضورُه ولا خطةَ له ولا واجب — وضعٌ
         مقصودٌ لا نقصٌ في البيانات، فلا يُعدّ في «طلاب بلا خطة». */
      s.attOnly = val("#es_mode", "") === "att";
      try {
        const selEl = document.querySelector("#es_circles");
        if (selEl) s.circleIds = [].slice.call(selEl.selectedOptions).map(o => String(o.value));
      } catch (e) { softFail("attendance-audio:3050", e); }
      s.days = val("#es_days", "") || circleDaysOf(s.circle) || s.days;
      const esPrg0 = String(s.program || ""), esLv0 = String(s.levelId || "");
      { const _pv = val("#es_program", s.program);
        /* «—» لمن لا برنامجَ له يُبقي الحقلَ كما كان، فلا يُعدّ تغييراً (٤٣١) */
        s.program = (_pv === "—" && (!esPrg0 || esPrg0 === "—")) ? esPrg0 : _pv; }
      /* المستوى بمعرّفه: تغيير اسمه لاحقاً يصل الطالب */
      const esLv = val("#es_level", "");
      if (esLv) { s.levelId = esLv; s.level = lvNameById(esLv) || s.level; }
      const esChg = String(s.program || "") !== esPrg0 || String(s.levelId || "") !== esLv0;
      s.status = val("#es_status", s.status);

      /* البيانات الشخصية */
      { const eIdErr = stuIdNoError(val("#es_idno", s.idNo || ""), s.id);
        if (eIdErr && String(val("#es_idno", "") || "") !== String(s.idNo || "")) { recRestore(s, _esSnap); showToast(eIdErr, "warn"); break; } }
      { const _oldId = s.idNo;
        s.idNo = toLatinDigitsSafe(val("#es_idno", s.idNo || "")).trim();
        /* الرقمُ القديمُ يُخلى في الفهرس بين المساجد (٤٥٦) */
        if (_oldId && idIdxNorm(_oldId) !== idIdxNorm(s.idNo)) idIdxDrop(_oldId, s.id); }
      s.nationality = val("#es_nat", s.nationality || "");
      s.school = val("#es_school", s.school || "");
      s.grade = val("#es_grade", s.grade || "");
      s.phone = val("#es_phone", s.phone || "");
      s.parentRel = val("#es_rel", s.parentRel || "");
      s.address = val("#es_addr", s.address || "");
      s.health = val("#es_health", s.health || "");

      saveOrUndo("students", s, () => recRestore(s, _esSnap)).then(ok => {
        if (!ok) return;
        /* برنامجٌ أو مستوىً أُسند هنا: منهجُه الذي يمشي عليه */
        if (esChg) stuAdoptLevel(s);
        closeModal(); mount();
        showToast("تم حفظ تعديلات الطالب");
      });
      break;
    }
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: إيقافُ الطالب وحذفُه — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickStudentState(e, t, a) {
  switch (a) {
    /* زرُّ الحالة يتبدّل بحالة الطالب: إيقافٌ للفعّال وتفعيلٌ للموقوف */
    case "toggle-student": {
      const st = DB.students.find(x => String(x.id) === String(t.dataset.id));
      if (!st) break;
      const wasOn = st.active !== false && st.status !== "متوقف";
      /* (٦٠٦) «أُوقف/فُعّل» بعد قبول الخادم — وإن رُفض بقي على حاله */
      const _tgSnap = { a: st.active, s: st.status, ha: Object.prototype.hasOwnProperty.call(st, "active") };
      st.active = !wasOn;
      st.status = wasOn ? "متوقف" : "نشط";
      saveOrUndo("students", st, () => {
        if (_tgSnap.ha) st.active = _tgSnap.a; else delete st.active;
        st.status = _tgSnap.s;
      }).then(ok => {
        if (!ok) return;
        showToast(wasOn ? "أُوقف " + (st.name || "الطالب") : "فُعّل " + (st.name || "الطالب"), "success");
        mount();
      });
      break;
    }

    case "delete-student": {
      const s = DB.students.find(x => x.id == t.dataset.id);
      if (!s) { showToast("الطالب غير موجود", "warn"); break; }
      /* ما يبقى بعد الحذف يُقال قبله (٤٣٠): سجلُّ الطالب وحدَه يُحذف، وخططُه
         وحضورُه وتسميعُه تبقى سجلّاً تاريخياً، وحسابُ دخوله يبقى — فكانت
         تبقى يتيمةً ولا يعلم بها الحاذف. والحذفُ الجماعيُّ لها لا يُفعل
         تلقائياً. والإيقافُ بديلٌ يحفظ كلَّ شيء. */
      const sLinks = delLinkedCounts("studentId", s.id);
      const sAcc = (DB.users || []).filter(u => u && (String(u.studentId || "") === String(s.id) ||
                     (s.uid && String(u.uid || u.id) === String(s.uid)))).length;
      openModal("حذف الطالب", "تأكيد الحذف",
        `${noteCard("سيتم حذف الطالب <strong>" + esc(s.name) + "</strong> نهائياً من قاعدة البيانات. لا يمكن التراجع.")}
         ${delLinkedNote(sLinks, sAcc)}`,
        `<button class="btn btn-danger" data-action="delete-student-confirm" data-id="${s.id}">${ic("trash", 16)} نعم، احذف الطالب</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
      break;
    }
    case "delete-student-confirm": {
      const id = t.dataset.id;
      const _gone = DB.students.find(x => x.id == id);
      DB.students = DB.students.filter(x => x.id != id);
      persistDelete("students", id);
      /* رقمُ هويته يُخلى في الفهرس بين المساجد (٤٥٦) */
      if (_gone && _gone.idNo) idIdxDrop(_gone.idNo, id);
      closeModal(); renderNav(); mount();
      showToast("تم حذف الطالب");
      break;
    }
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: المعلّمون — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickTeacher(e, t, a) {
  switch (a) {
    /* ---- المعلمون ---- */
    case "edit-teacher": modalEditTeacher(t.dataset.id); break;
    case "save-edit-teacher": {
      const tc = DB.teachers.find(x => x.id == t.dataset.id);
      if (!tc) { showToast("المعلم غير موجود", "warn"); break; }
      const name = val("#et_name", tc.name);
      if (!name) { showToast("اسم المعلم مطلوب", "warn"); break; }
      const gmailUser = val("#et_user", "");
      /* بلا جيميل: يبقى البريدُ المحفوظ (غيرُ الجيميل أو بريدُ رقم الهوية)،
         ولا يُمنع تعديلُ بقيّة البيانات بسببه (٤٣١). */
      const keepMail = String(tc.username || "");
      if (!gmailUser && (!keepMail || keepMail === "—")) { showToast("البريد الإلكتروني مطلوب", "warn"); break; }
      /* الحلقةُ الجديدة: لا تُنتزع من معلّمها — يُفحص قبل أيّ تغيير (٤٦٠) */
      let _etOld = null, _etNew = null, _etChg = false, _etTake = false;
      { const elC0 = document.getElementById("et_circle");
        if (elC0 && String(elC0.value || "") !== String(elC0.dataset.orig || "")) {
          _etChg = true;
          _etOld = (DB.circles || []).find(x => String(x.id) === String(elC0.dataset.orig || "")) || null;
          _etNew = elC0.value ? (DB.circles || []).find(x => String(x.id) === String(elC0.value)) || null : null;
          const _cl = tCircleClash(_etNew, tc);
          const _tk = document.getElementById("et_take");
          if (_cl && !(_tk && _tk.checked)) { showToast(_cl, "warn"); break; }
          if (_cl) _etTake = true; } }
      tc.name = name;
      tc.photo = photoVal("et_photo", tc.photo || "");
      tc.phone = val("#et_phone", tc.phone || "");
      const etFac  = facTwoValue("et_cx", "et_mosque");
      tc.mosque    = etFac.mosque;
      tc.mosqueId  = etFac.mosqueId;
      tc.complexId = etFac.complexId || tc.complexId || "";
      /* الحلقةُ بمعرّفها من القائمة، و«—» يرفع الإسناد صراحةً (٤٣١) */
      /* ولا يُكتب إلّا إن غُيّر فعلاً: الحقلُ الذي لم يُلمس لا يُعيد كتابةَ ما في السجلّ */
      { const elC = document.getElementById("et_circle");
        if (elC && String(elC.value || "") !== String(elC.dataset.orig || "")) {
          const cid = String(elC.value || "");
          const cc = cid ? (DB.circles || []).find(x => String(x.id) === cid) : null;
          tc.circleId = cc ? String(cc.id) : "";
          tc.circle = cc ? (cc.name || "—") : "—";
        } }
      if (gmailUser) tc.username = gmailUser + "@gmail.com";
      tc.status = val("#et_status", tc.status);
      tc.active = tc.status === "نشط";

      tc.staffRole = val("#et_staffrole", tc.staffRole || "teacher");
      tc.qual = val("#et_qual", tc.qual || "");
      tc.spec = val("#et_spec", tc.spec || "");
      tc.startDate = val("#et_start", tc.startDate || "");
      tc.idNo = val("#et_idno", tc.idNo || "");

      /* الأجر في حقله وحده: تغيير النوع يمحو ما سواه فلا يجتمع راتبان */
      Object.assign(tc, payFields(val("#et_payType", tc.payType || "monthly"),
                                  val("#et_pay")));

      /* والحلقتان من جهتهما: القديمةُ تُخلى منه، والجديدةُ تُكتب له (٤٦٠) —
         (٧٤٩) بعد قبول الخادم سجلَّ المعلّم، فلا تُنسب حلقةٌ إلى سجلٍّ رُفض */
      Promise.resolve(persistSet("teachers", tc)).then(_ok => {
        if (_ok === false || !_etChg) return;
        tCircleRelease(_etOld, tc);
        if (_etTake) {
          tCircleTake(_etNew, tc).then(_n => {
            if (_etNew && String(_etNew.teacherId) === String(tc.id))
              showToast("نُقلت حلقة «" + ((_etNew && _etNew.name) || "") + "» إلى " + (tc.name || "المعلّم") +
                (_n ? " ومعها " + toArabicDigits(_n) + " طالباً" : ""), "info");
            mount();
          });
        } else Promise.resolve(tCircleClaim(_etNew, tc)).then(() => {
          /* نطاقُه بعد أن صارت الحلقةُ له (كان يُحسب بعد الإسناد في الترتيب القديم) */
          try { if (typeof syncTeacherScope === "function") syncTeacherScope(tc.id); } catch (e) { softFail("attendance-audio:3202", e); }
          mount();
        });
      });

      /* نطاق المعلّم قد يتغيّر بتغيّر حلقته أو مسجده */
      try { if (typeof syncTeacherScope === "function") syncTeacherScope(tc.id); } catch (e) { softFail("attendance-audio:3208", e); }

      closeModal(); mount();
      showToast("تم حفظ تعديلات المعلم");
      break;
    }
    case "delete-teacher": {
      const tc = DB.teachers.find(x => x.id == t.dataset.id);
      if (!tc) { showToast("المعلم غير موجود", "warn"); break; }
      /* معلّمٌ له حلقاتٌ لا يُحذف حتى تُسند لغيره (٤٣٠): كان يُحذف فتبقى
         حلقاتُه تشير إلى معلّمٍ لا وجود له، ويرث طلابُها معلّماً محذوفاً.
         ولا تُفرَّغ الحلقاتُ تلقائياً — فذاك تغييرُ ارتباطٍ بلا قصد. */
      const tCircles = (DB.circles || []).filter(c => c && c.teacherId != null && c.teacherId !== "" &&
                         String(c.teacherId) === String(tc.id));
      if (tCircles.length) {
        openModal("حذف المعلم", "لا يمكن الحذف الآن",
          noteCard("المعلم <strong>" + esc(tc.name) + "</strong> مسؤولٌ عن " +
            toArabicDigits(tCircles.length) + " حلقة: <strong>" +
            tCircles.map(c => esc(c.name || "—")).join("، ") +
            "</strong>. أسنِد هذه الحلقات إلى معلّمٍ آخر من صفحة الحلقات أولاً، ثمّ احذفه — أو أوقِفه بدل حذفه."),
          `<button class="btn btn-ghost" data-action="close-modal">حسناً</button>`);
        break;
      }
      const tLinks = delLinkedCounts("teacherId", tc.id);
      const tAcc = (DB.users || []).filter(u => u && (String(u.teacherId || "") === String(tc.id) ||
                     (tc.uid && String(u.uid || u.id) === String(tc.uid)))).length;
      openModal("حذف المعلم", "تأكيد الحذف",
        `${noteCard("سيتم حذف المعلم <strong>" + esc(tc.name) + "</strong> نهائياً من قاعدة البيانات. لا يمكن التراجع.")}
         ${delLinkedNote(tLinks, tAcc)}`,
        `<button class="btn btn-danger" data-action="delete-teacher-confirm" data-id="${tc.id}">${ic("x", 16)} نعم، احذف المعلم</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
      break;
    }
    case "delete-teacher-confirm": {
      const id = t.dataset.id;
      const _tr = (DB.teachers || []).find(x => x.id == id);
      const _was = (DB.teachers || []).slice();
      DB.teachers = DB.teachers.filter(x => x.id != id);
      /* حذفٌ ينتظر الخادم: إن رُفض عاد المعلّمُ ولا يُعلن «حُذف» */
      Promise.resolve(persistDelete("teachers", id)).then(ok => {
        if (ok === false) { DB.teachers = _was; mount(); return; }
        /* (D5) حسابُ المعلّم يُعلَّم بأنّ سجلَّه حُذف عمداً، فلا تُعيد المزامنةُ (syncAllTeachers)
           إنشاءَه بمعرّفٍ جديد عند كلّ تحميل — كان المعلّمُ المحذوف يعود */
        if (_tr) dbArr("users").forEach(u => {
          if (!u || u.role !== "teacher") return;
          const same = (_tr.uid && String(u.uid || u.id) === String(_tr.uid)) ||
            (u.teacherId != null && u.teacherId !== "" && String(u.teacherId) === String(_tr.id)) ||
            (!_tr.uid && u.username && String(_tr.username || "") === String(u.username));
          if (same) { u.teacherRemovedAt = Date.now(); persistSet("users", u); }
        });
        closeModal(); renderNav(); mount();
        showToast("تم حذف المعلم");
      });
      break;
    }
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: البرامج وإعادةُ التحميل ومسحُ البيانات — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickProgramData(e, t, a) {
  switch (a) {
    /* ---- البرامج ---- */
    case "edit-program": modalEditProgram(t.dataset.id); break;
    case "toggle-program": {
      const p = DB.programs.find(x => x.id == t.dataset.id);
      if (!p) { showToast("البرنامج غير موجود", "warn"); break; }
      const _up = objUndo(p);
      p.status = p.status === "نشط" ? "متوقف" : "نشط";
      /* (٧٢٩) بعد قبول الخادم — وإن رُفض عادت الحالة */
      saveOrUndo("programs", p, _up).then(ok => {
        if (!ok) return;
        closePanel(); mount();
        showToast(p.status === "نشط" ? "تم تشغيل البرنامج" : "تم إيقاف البرنامج");
      });
      break;
    }
    case "delete-program": {
      const p = DB.programs.find(x => x.id == t.dataset.id);
      if (!p) { showToast("البرنامج غير موجود", "warn"); break; }
      openModal("حذف البرنامج", "تأكيد الحذف",
        `${noteCard("سيتم حذف برنامج <strong>" + esc(p.name) + "</strong> نهائياً من قاعدة البيانات. لا يمكن التراجع.")}`,
        `<button class="btn btn-danger" data-action="delete-program-confirm" data-id="${p.id}">${ic("x", 16)} نعم، احذف البرنامج</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
      break;
    }
    case "delete-program-confirm": {
      const id = t.dataset.id;
      DB.programs = DB.programs.filter(x => x.id != id);
      persistDelete("programs", id);
      closeModal(); renderNav(); mount();
      showToast("تم حذف البرنامج");
      break;
    }

    /* ---- Data management ---- */
    case "reload-data": showToast("جارٍ إعادة التحميل من قاعدة البيانات…", "info");
    reloadAndRender().then(() => showToast("تم تحديث البيانات")).catch(err => { console.warn(err); showToast("تعذّر التحميل", "warn"); });
    break;
    /* =====================================================================
       «حذف كل البيانات» بتأكيدٍ مزدوج ولمدير النظام وحدَه (٤٣٢)
       ---------------------------------------------------------------------
       كان نقرٌ واحدٌ على «نعم» يمحو المجموعاتِ كلَّها، ولا يُفحص الدورُ في
       clearAllData نفسِها. الآن: الأوّلُ كتابةُ العبارة حرفاً بحرف، والثاني
       تأكيدٌ أخيرٌ يذكر عددَ ما سيُحذف — ثمّ الحذف.
       ===================================================================== */
    case "clear-data": if (!isTopAdmin()) { showToast("حذفُ كل البيانات لمدير النظام وحدَه", "warn"); break; }
    openModal("حذف كل البيانات", "الخطوة ١ من ٢ — سيُحذف كل المحتوى من قاعدة البيانات",
      `${noteCard("سيتم حذف <strong>جميع المجمعات</strong> والمساجد والحلقات والطلاب والمعلمين والبرامج والخطط نهائياً. لا يمكن التراجع.")}
       <div class="field full" style="margin-top:12px"><label for="clr_phrase">اكتب: <strong>${CLEAR_PHRASE}</strong></label>
         <input id="clr_phrase" autocomplete="off" placeholder="${CLEAR_PHRASE}"></div>`,
      `<button class="btn btn-danger" data-action="clear-confirm">${ic("x", 16)} متابعة</button>
       <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
    break;
    case "clear-confirm": {
      if (!isTopAdmin()) { closeModal(); showToast("حذفُ كل البيانات لمدير النظام وحدَه", "warn"); break; }
      if (String(val("#clr_phrase", "") || "").trim() !== CLEAR_PHRASE) {
        showToast("اكتب العبارة كما هي للمتابعة", "warn"); break;
      }
      const nAll = COLLECTIONS.filter(c => CLEAR_KEEP.indexOf(c) === -1)
        .reduce((n, c) => n + (Array.isArray(DB[c]) ? DB[c].length : 0), 0);
      closeModal();
      openModal("تأكيد أخير", "الخطوة ٢ من ٢",
        noteCard("سيُحذف <strong>" + toArabicDigits(nAll) + "</strong> سجلاً من " +
                 toArabicDigits(COLLECTIONS.length - CLEAR_KEEP.length) +
                 " مجموعة نهائياً، وتبقى حساباتُ المستخدمين. هل أنت متأكد؟"),
        `<button class="btn btn-danger" data-action="clear-final">${ic("x", 16)} نعم، احذف نهائياً</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
      break;
    }
    case "clear-final": if (!isTopAdmin()) { closeModal(); showToast("حذفُ كل البيانات لمدير النظام وحدَه", "warn"); break; }
    closeModal();
    showToast("جارٍ حذف البيانات…", "info");
    clearAllData().then(() => {
      STATE.planId = null; STATE.complexId = null;
      renderComplexSelect(); renderNav(); updateConnBadge(); mount();
      showToast("تم حذف كل البيانات");
    }).catch(err => { console.warn(err); showToast("تعذّر حذف البيانات", "warn"); });
    break;

    /* (٧١٩) «حذف جميع البيانات» من لوحة التحكم: عبارةٌ تُكتب ثمّ تأكيدٌ بالأعداد ثمّ الحذف */
    case "wipe-all": if (!isTopAdmin()) { showToast("حذفُ جميع البيانات لمدير النظام وحدَه", "warn"); break; }
    openModal("حذف جميع البيانات", "الخطوة ١ من ٢ — يبقى حسابُك وحسابات مديري النظام والإعدادات العامة",
      `${noteCard("سيُحذف نهائياً: المجمعات والمساجد والحلقات والطلاب والمعلمون والفترات والبرامج والخطط والواجبات والتسميع والحضور والسجلات، وكلُّ الحسابات عدا مديري النظام. <strong>لا يمكن التراجع.</strong>")}
       <div class="field full" style="margin-top:12px"><label for="wipe_phrase">اكتب: <strong>${WIPE_PHRASE}</strong></label>
         <input id="wipe_phrase" autocomplete="off" placeholder="${WIPE_PHRASE}"></div>`,
      `<button class="btn btn-danger" data-action="wipe-confirm">${ic("x", 16)} متابعة</button>
       <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
    break;
    case "wipe-confirm": {
      if (!isTopAdmin()) { closeModal(); break; }
      if (String(val("#wipe_phrase", "") || "").trim() !== WIPE_PHRASE) { showToast("اكتب العبارة كما هي للمتابعة", "warn"); break; }
      const me = String(meUser().uid || "");
      const nRec = COLLECTIONS.filter(c => WIPE_SKIP.indexOf(c) === -1)
        .reduce((n, c) => n + (Array.isArray(DB[c]) ? DB[c].length : 0), 0);
      const nUsr = dbArr("users").filter(u => String(u.id) !== me && ["admin", "owner"].indexOf(String(u.role || "")) === -1).length;
      closeModal();
      openModal("تأكيد أخير", "الخطوة ٢ من ٢",
        noteCard("سيُحذف نحو <strong>" + toArabicDigits(nRec) + "</strong> سجلاً و<strong>" + toArabicDigits(nUsr) +
                 "</strong> حساباً نهائياً. يبقى حسابُك ومديرو النظام والإعدادات العامة. هل أنت متأكد؟"),
        `<button class="btn btn-danger" data-action="wipe-final">${ic("x", 16)} نعم، احذف نهائياً</button>
         <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
      break;
    }
    case "wipe-final": if (!isTopAdmin()) { closeModal(); break; }
    closeModal();
    openModal("جارٍ حذف البيانات…", "لا تغلق الصفحة",
      `<div id="wipe_step" class="muted" style="padding:10px 0">يبدأ الحذف…</div>`, "");
    wipeAllExceptAdmin(s => { const el = document.getElementById("wipe_step"); if (el) el.textContent = s; }).then(res => {
      STATE.planId = null; STATE.complexId = null;
      closeModal();
      renderComplexSelect(); renderNav(); updateConnBadge(); mount();
      const notes = [];
      notes.push("حُذف <strong>" + toArabicDigits(res.total) + "</strong> سجلاً، منها " + toArabicDigits(res.usersDeleted) + " حساباً.");
      notes.push("حسابات دخول حُذفت: " + toArabicDigits(res.authDeleted) +
        (res.authSkipped ? " — وبقي " + toArabicDigits(res.authSkipped) + " حساب دخولٍ بلا ملفّ (لا يدخل النظام): " + esc(res.authNote) : ""));
      notes.push("بقي: " + esc(res.usersKept.join("، ")) + "، والإعدادات العامة، وسجلّ التدقيق (قواعد الحماية تمنع حذفه).");
      if (res.fromMemory.length) notes.push("⚠ تعذّرت القراءة من الخادم لـ: " + esc(res.fromMemory.join("، ")) + " — حُذف ما كان محمّلاً في الصفحة، فقد يبقى منها شيء. أعد الحذف بعد عودة القراءة.");
      if (res.failed.length) notes.push("⚠ تعذّر: " + esc(res.failed.join(" ؛ ")));
      openModal("انتهى الحذف", res.failed.length || res.fromMemory.length ? "مع ملاحظات" : "تمّ بنجاح",
        noteCard(notes.join("<br>")), `<button class="btn btn-primary" data-action="close-modal">حسناً</button>`);
    }).catch(err => {
      closeModal(); console.warn(err);
      showToast("تعذّر حذف البيانات: " + ((err && err.message) || ""), "warn");
    });
    break;
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: حفظُ المسجد والحلقة — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickSaveFacility(e, t, a) {
  switch (a) {
    /* ---- Save handlers ---- */
    case "save-mosque": {
      const name = val("#m_name");
      if (!name) { showToast("اسم المسجد مطلوب", "warn"); break; }

      /* كان المسجد يُجبَر على تبعية المجمع النشط، فيتعذّر إنشاء مسجد مستقل
         رغم أن الوثيقة تنص على وجوده. التبعية الآن اختيار صريح. */
      /* داخل مجمّع: الحقلُ غيرُ معروض، فالتبعيةُ من السياق لا من النموذج */
      const _ctxCx = facCtxComplexId();
      let mCx = "";
      if (_ctxCx) {
        mCx = _ctxCx;
      } else {
        const parent = val("#m_parent", "");
        if (parent && parent !== MOSQUE_INDEP) {
          const c = recByName("complexes", parent);
          mCx = c ? c.id : "";
        }
      }

      const o = { id: Date.now(), complexId: mCx, name, region: val("#m_region", "—"),
        manager: val("#m_manager", "—"), phone: val("#m_phone", "—"),
        /* لا تُخزَّن أعداد: كانت أصفاراً جامدة تُفضَّل على الحساب فتحجبه */
        status: val("#m_status", "نشط"), attendance: 0, plan: 0 };
      DB.mosques.push(o);
      /* (٧٢٩) «أُضيف» والفهرسُ بعد قبول الخادم — وإن رُفض لا يبقى في القائمة وتبقى النافذة */
      saveOrUndo("mosques", o, () => { const k = DB.mosques.indexOf(o); if (k > -1) DB.mosques.splice(k, 1); }).then(ok => {
        if (!ok) return;
        try { if (window.pubMosqueIndexSync) window.pubMosqueIndexSync(); } catch (e) { softFail("attendance-audio:3417", e); }
        closeModal(); renderNav(); mount();
        showToast(mCx ? "أُضيف المسجد إلى " + complexName(mCx) : "أُضيف المسجد كمسجد مستقل");
      });
      break;
    }
    case "save-circle": {
      const name = val("#c_name");
      if (!name) { showToast("اسم الحلقة مطلوب", "warn"); break; }
      if (!STATE.complexId) { showToast("أضف مجمعاً أولاً من صفحة المجمعات", "warn"); break; }
      const cFac     = facTwoValue("c_cx", "c_mosque");
      const cTeacher = val("#c_teacher", (DB.teachers[0] || {}).name || "—");
      if (!cFac.complexId) { showToast("اختر مسجداً أو مجمعاً للحلقة", "warn"); break; }
      if (val("#c_mode") !== "anchor") {
        const _s = val("#c_start", ""), _e = val("#c_end", "");
        if ((_s && !clockValid(_s)) || (_e && !clockValid(_e))) {
          showToast("الوقت غير صحيح — الساعة من 00 إلى 23 والدقائق من 00 إلى 59", "warn"); break;
        }
      }
      const o = { id: Date.now(), complexId: cFac.complexId, name,
        mosque: cFac.mosque, mosqueId: cFac.mosqueId,
        teacher: cTeacher, teacherId: idByName("teachers", cTeacher),
        type: val("#c_type", "مبتدئين"),
        /* مصفوفة لا نصّ: يُحسب عليها ويرثها الطلاب بلا لبس */
        days: daysValue("c_days"),
        start: val("#c_start", "16:30"), end: val("#c_end", "18:00"),
        /* المرتبطة بأذان: يُحسب وقتها يومياً من المواقيت */
        anchor: val("#c_mode") === "anchor" ? val("#c_anchor", "Asr") : "",
        offset: val("#c_mode") === "anchor" ? (Number(val("#c_offset")) || 0) : 0,
        endAnchor: val("#c_mode") === "anchor" ? val("#c_endAnchor", "") : "",
        capacity: Number(val("#c_cap")) || 0,
        termId: val("#c_term", ""),
        /* شعارُ الحلقة — يظهر على بطاقتها في تطبيق المعلّم */
        photo: photoVal("c_photo", ""),
        status: "لم تعتمد", last: "—" };
      photoReset("c_photo");
      /* students لم يعد يُخزَّن: كان يُكتب صفراً ولا يُحدَّث أبداً بينما
         الطلاب مرتبطون بـ circleId — يُحسب الآن بـ circleCount. */
      DB.circles.push(o);
      /* (٧٢٩) «أُضيفت» بعد قبول الخادم — وإن رُفضت لا تبقى في القائمة وتبقى النافذة */
      saveOrUndo("circles", o, () => { const k = DB.circles.indexOf(o); if (k > -1) DB.circles.splice(k, 1); }).then(ok => {
        if (!ok) return;
        closeModal(); renderNav(); mount(); showToast("تمت إضافة الحلقة");
      });
      break;
    }
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: حفظُ الطالب والمعلّم — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickSavePeople(e, t, a) {
  switch (a) {
    case "save-student": {
      const name = val("#s_name");
      if (!name) { showToast("اسم الطالب مطلوب", "warn"); break; }
      /* الاختيارُ إلزاميّ: إمّا خطّةٌ يُتابَع عليها، وإمّا تحضيرٌ وحده */
      const sEnroll = val("#s_enroll", "");
      if (!sEnroll) { showToast("اختر نوع التسجيل: تُنسب لخطة أم تحضير فقط", "warn"); break; }
      const sIdErr = stuIdNoError(val("#s_idno", ""), null);
      if (sIdErr) { showToast(sIdErr, "warn"); break; }

      /* كان الشرطُ STATE.complexId، وهو فارغٌ عند مدير المسجد المستقلّ:
         لا مجمّعَ في نطاقه فتُردّ إضافةُ الطالب ويُقال له «أضف مجمعاً» —
         وليس ذلك من عمله. المطلوبُ منشأةٌ يُنسب إليها الطالب: مسجدٌ أو
         مجمّع، أيُّهما كان. والمسجدُ المستقلُّ يكفي وحده. */
      const sFac    = facTwoValue("s_cx", "s_mosque");
      if (!sFac.mosqueId && !sFac.complexId && !STATE.complexId) {
        showToast("اختر المسجد أو المجمع الذي يُنسب إليه الطالب", "warn"); break;
      }
      const sCircle = val("#s_circle", "—");
      /* نموذج الطالب لا يحوي حقل معلم، وكان الكود يسند «أول معلم في النظام»
         أياً كانت الحلقة. المعلم الصحيح هو معلم الحلقة المختارة. */
      /* (D9) الحلقةُ باسمها في المسجد المختار أوّلاً ثمّ في المجمّع — كانت أوّلَ حلقةٍ بالاسم
         في النظام كلِّه، فيُنسب الطالبُ إلى «حلقة أ» في مسجدٍ آخر. ولا حلقةَ افتراضيّة */
      const sCircleRec = (function () {
        const n = String(sCircle || "").trim();
        if (!n || n === "—") return null;
        const all = dbArr("circles").filter(c => c && String(c.name || "").trim() === n);
        return (sFac.mosqueId && all.find(c => String(c.mosqueId || "") === String(sFac.mosqueId)))
            || (!sFac.mosqueId && sFac.complexId && all.find(c => String(c.complexId || "") === String(sFac.complexId)))
            || (!sFac.mosqueId && !sFac.complexId ? all[0] : null) || null;
      })();
      if (sCircle && sCircle !== "—" && !sCircleRec) {
        showToast("حلقة «" + sCircle + "» ليست في المسجد المختار — اختر حلقةً منه", "warn"); break;
      }
      /* السعة كانت بلا أثر: الحلقة تقبل بلا سقف مهما حُدّد لها */
      if (sCircleRec && circleFull(sCircleRec)) {
        showToast("حلقة " + sCircle + " مكتملة (" +
          toArabicDigits(sCircleRec.capacity) + " طالباً) — اختر حلقة أخرى أو ارفع الحد", "warn");
        break;
      }
      /* ومعلّمُه معلّمُ تلك الحلقة — لا «أوّلُ معلّمٍ في النظام» */
      const sTeacher   = sCircleRec && sCircleRec.teacher ? sCircleRec.teacher : "—";
      const sTeacherId = sCircleRec && sCircleRec.teacherId != null && sCircleRec.teacherId !== "" ? String(sCircleRec.teacherId) : "";
      /* المجمّعُ من المسجد إن وُجد، وإلا من المجمّع الحالي — والمسجدُ
         المستقلُّ يبقى بلا مجمّع، وهو صحيحٌ لا نقص. */
      const o = { id: Date.now(), complexId: sFac.complexId || STATE.complexId || "", name,
        photo: photoVal("s_photo", ""),
        mosque: sFac.mosque, mosqueId: sFac.mosqueId,
        circle: sCircleRec ? sCircle : "—",   circleId:  sCircleRec ? String(sCircleRec.id) : "",
        teacher: sTeacher, teacherId: sTeacherId,
        parent: (function () { const r = phoneRead("s_parent"); return r ? (r.full || "—") : val("#s_parent", "—"); })(),
        parentCC: (function () { const r = phoneRead("s_parent"); return r ? r.cc : ""; })(),
        attType: val("#s_attType", "دوام كامل"),
        /* الأيام تُرَث من الحلقة إن تُركت فارغة بدل نصّ "يومياً" الافتراضي */
        days: val("#s_days", "") || circleDaysOf(sCircle) || "يومياً",
        birth: val("#s_birth", ""),
        age: (function () {
          /* يبقى age لأن التقارير تقرؤه، لكنه محسوب لا مكتوب */
          const a = ageFromBirth(val("#s_birth", ""));
          return a == null ? "—" : String(a);
        })(),
        /* «تحضير فقط» بلا برنامجٍ ولا مستوى (٤٣٢): حقلاهما مخفيّان عنده،
           وكانت تُقرأ قيمتاهما الافتراضيتان فيُنسب إلى أوّل برنامجٍ ومستوى */
        program: sEnroll === "attend" ? "" : val("#s_program", (DB.programs[0] || {}).name || "—"),
        /* المعرّف للربط والاسم ليبقى مقروءاً في التقارير */
        levelId: sEnroll === "attend" ? "" : val("#s_level", ""),
        level: sEnroll === "attend" ? "" : lvNameById(val("#s_level", "")),
        /* نوعُ التسجيل يُحفظ في السجلّ: التقاريرُ تحتاج تمييزَ من يُتابَع
           على خطّةٍ ممّن سُجّل للتحضير وحده. */
        enrollType: sEnroll,
        progress: 0, delays: 0, status: val("#s_status", "نشط"),

        /* البيانات الشخصية: تُحفظ في ملفّه لا على ورقةٍ خارجه */
        idNo: toLatinDigitsSafe(val("#s_idno", "")).trim(), nationality: val("#s_nat", ""),
        school: val("#s_school", ""), grade: val("#s_grade", ""),
        phone: val("#s_phone", ""), parentRel: val("#s_rel", "الأب"),
        address: val("#s_addr", ""), health: val("#s_health", ""),
        joinedAt: Date.now() };
      const _wantLogin = !!(document.getElementById("s_login") || {}).checked && !!o.idNo;
      DB.students.push(o);
      /* (٦٦٦) الحسابُ بعد قبول الخادم سجلَّ الطالب */
      Promise.resolve(persistSet("students", o)).then(ok => {
        if (ok !== false && _wantLogin) window.stuCreateLogin(o.id, true);
      });
      photoReset("s_photo");
      /* «تم إضافة طالب جديد إلى الحلقة» — تنبيهٌ لمعلّمها */
      try {
        const _c = (DB.circles || []).find(x => String(x.id) === String(o.circleId || ""));
        if (_c && _c.teacherId) notifyUser(_c.teacherId, "studentAdded",
          "أُضيف الطالبُ «" + (o.name || "") + "» إلى حلقة «" + (_c.name || "") + "».");
      } catch (e) { softFail("attendance-audio:3552", e); }
      closeModal(); renderNav(); mount(); showToast("تمت إضافة الطالب"); break;
    }
    case "save-teacher": {
      const name = val("#t_name");
      if (!name) { showToast("اسم المعلم مطلوب", "warn"); break; }
      const gmailUser = val("#t_user");
      if (!gmailUser) { showToast("البريد الإلكتروني مطلوب", "warn"); break; }
      if (!STATE.complexId) { showToast("أضف مجمعاً أولاً من صفحة المجمعات", "warn"); break; }
      /* (٧٢٢) به يدخل المعلّمُ — والحسابُ يُنشأ مع الإضافة */
      const _tIdNo = toLatinDigitsSafe(val("#t_idno", "")).replace(/[^0-9]/g, "");
      if (canGrantRole("teacher") && _tIdNo.length !== 10) { showToast("رقم هوية المعلّم مطلوب (10 أرقام) — به يدخل", "warn"); break; }
      if (_tIdNo && (DB.users || []).some(x => String(x.username || "") === _tIdNo)) {
        showToast("رقم الهوية " + _tIdNo + " مسجَّلٌ لحسابٍ آخر", "warn"); break;
      }
      const email = gmailUser + "@gmail.com";
      const tFac    = facTwoValue("t_cx", "t_mosque");
      /* فُتح النموذجُ من مجمّع: المسجدُ لازمٌ وإلّا عُلّق المعلّمُ بلا موضع */
      if (window.__facTeacherNeedsMosque && !tFac.mosqueId) {
        showToast("اختر المسجد الذي سيعمل فيه المعلم", "warn"); break;
      }
      /* «—» أوّلُ الخيارات: لا يُسند المعلّمُ الجديدُ إلى أوّل حلقةٍ تلقائياً (٤٣١) */
      const tCircle = val("#t_circle", "—");
      const o = { id: Date.now(), complexId: tFac.complexId || STATE.complexId, name, phone: val("#t_phone", "—"),
        photo: photoVal("t_photo", ""),
        mosque: tFac.mosque, mosqueId: tFac.mosqueId,
        circle: tCircle, circleId: tCircle === "—" ? "" : (idByName("circles", tCircle) || ""),
        username: email, students: 0, session: "لم تعتمد", attDone: false, recite: 0, late: 0,
        status: val("#t_status", "نشط"),
        staffRole: val("#t_staffrole", "teacher"),
        qual: val("#t_qual", ""), spec: val("#t_spec", ""),
        startDate: val("#t_start", ""), idNo: _tIdNo || val("#t_idno", ""),
        active: val("#t_status", "نشط") === "نشط" };

      /* الأجر في حقله وحده — المسيّر يقرؤه منه */
      Object.assign(o, payFields(val("#t_payType", "monthly"), val("#t_pay")));
      /* الحلقةُ من جهتها أيضاً، ولا تُنتزع من معلّمها (٤٦٠) */
      const _tcC = o.circleId ? (DB.circles || []).find(x => String(x.id) === String(o.circleId)) : null;
      { const _cl = tCircleClash(_tcC, o); if (_cl) { showToast(_cl, "warn"); break; } }
      DB.teachers.push(o); photoReset("t_photo");
      /* (٧٢٢) حسابُ الدخول بعد قبول الخادم سجلَّ المعلّم — مفعَّلاً مباشرةً */
      Promise.resolve(persistSet("teachers", o)).then(ok => {
        if (ok !== false && _tIdNo && canGrantRole("teacher")) window.tchCreateLogin(o.id, true);
        /* (٧٤٩) الحلقةُ تُكتب له بعد قبول سجلّه — لا تشير حلقةٌ إلى معلّمٍ لم يُحفظ */
        if (ok !== false) Promise.resolve(tCircleClaim(_tcC, o)).then(() => mount());
      });
      window.__facTeacherNeedsMosque = false;
      closeModal(); renderNav(); mount(); showToast("تمت إضافة المعلم"); break;
    }
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: حفظُ البرنامج والمستوى والواجب ومعالجُ الخطط — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickSaveBuilder(e, t, a) {
  switch (a) {
    /* save-program و save-edit-program صارا ميتين: النموذجان يُحيلان إلى
       prgForm/prgSave. تُركا مُحيلَين لا محذوفَين، لأن نداءً قديماً من
       شاشةٍ لم تُحدَّث سيقع عليهما فيصمت بلا أثر لو حُذفا. */
    case "save-program":
    case "save-edit-program":
      if (typeof window.prgSave === "function") window.prgSave();
      break;

    case "save-level": closeModal(); showToast("تمت إضافة المستوى للبرنامج"); break;
    case "save-duty": {
      const name = val("#d_name");
      if (!name) { showToast("اسم الواجب مطلوب", "warn"); break; }
      const colorMap = { "تركوازي": "var(--brand-main)", "ذهبي": "var(--gold)", "أحمر": "var(--danger)", "أزرق": "var(--info)", "بنفسجي": "var(--purple)" };
      const o = { id: Date.now(), complexId: STATE.complexId, name, color: colorMap[val("#d_color", "تركوازي")] || "var(--brand-main)", active: val("#d_active", "مفعّل") === "مفعّل", required: val("#d_req", "إلزامي") === "إلزامي", blocks: val("#d_blocks", "لا") === "نعم",
        order: Number(val("#d_order")) || (DB.dutyTypes.length + 1),
        needsId: val("#d_needs", ""),
        _o: DB.dutyTypes.length };
      DB.dutyTypes.push(o);
      /* (٧٢٩) بعد قبول الخادم — وإن رُفض لا يبقى في القائمة */
      saveOrUndo("dutyTypes", o, () => { const k = DB.dutyTypes.indexOf(o); if (k > -1) DB.dutyTypes.splice(k, 1); }).then(ok => {
        if (!ok) return;
        closeModal(); mount(); showToast("تمت إضافة نوع الواجب");
      });
      break;
    }

    /* ---- Plan Builder ---- */
    case "b-scope": {
      const k = t.dataset.scope || "student";

      /* الرجوعُ إلى «طالب واحد» يحفظ النطاقَ المختار: من اختار مسجداً ثمّ
         عدل إلى طالبٍ منه لا يبحث عنه بين طلاب النظام كلِّهم. */
      if (k === "student") {
        if (builderState.scope !== "student" && builderState.scopeId) {
          builderState.scopeKind = builderState.scope;
        }
      } else {
        builderState.scopeKind = "";
        if (builderState.scope !== k) builderState.scopeId = "";
      }

      builderState.scope = k;
      builderState.student = "";
      mount();
      break;
    }

    case "b-scope-pick": builderState.scopeId = String(t.dataset.id || "");
    mount();
    break;

    case "builder-next": readBuilderStep(builderState.step);
    if (builderState.step === 0) {
      const B0 = builderState;
      if (B0.scope === "student" && !B0.student) {
        showToast("اختر الطالب أولاً", "warn"); break;
      }
      if (B0.scope !== "student" && !B0.scopeId) {
        showToast("اختر " + (B0.scope === "mosque" ? "المسجد" : "المجمّع") + " أولاً", "warn"); break;
      }
      if (B0.scope !== "student") {
        const kids0 = facilityStudents(B0.scope, B0.scopeId);
        if (!kids0.length) { showToast("لا طلاب في هذا النطاق", "warn"); break; }
      }
    }
    if (builderState.step === 1 && !builderState.program) { showToast("اختر البرنامج أولاً", "warn"); break; }
    builderState.step = Math.min(builderState.step + 1, BUILDER_STEPS.length - 1);
    rerenderPlansPanel(); break;
    case "builder-prev": readBuilderStep(builderState.step);
    builderState.step = Math.max(builderState.step - 1, 0);
    rerenderPlansPanel(); break;
    case "builder-goto": {
      const target = +t.dataset.step;
      if (target <= builderState.step) { readBuilderStep(builderState.step); builderState.step = target; rerenderPlansPanel(); }
      break;
    }
    case "builder-pick": readBuilderStep(builderState.step);
    builderState[t.dataset.key] = t.dataset.val;
    rerenderPlansPanel(); break;
    case "builder-sched": {
      const dt = t.dataset.duty, day = t.dataset.day;
      const arr = builderState.sched[dt] || (builderState.sched[dt] = []);
      const idx = arr.indexOf(day);
      if (idx >= 0) arr.splice(idx, 1); else arr.push(day);
      rerenderPlansPanel(); break;
    }
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: إنشاءُ الخطط من المعالج — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickBuilderCreate(e, t, a) {
  switch (a) {
    case "builder-create": {
      const B = builderState;
      if (!B.program) { showToast("أكمل اختيار البرنامج", "warn"); break; }

      /* =================================================================
         الاعتماد — واحدٌ أو نطاقٌ كامل
         -----------------------------------------------------------------
         الخطةُ تُنسَخ لكلّ طالبٍ في النطاق: لكلٍّ سجلُّه وتقدّمُه
         ومتأخّراتُه. ومن له خطّةٌ قائمةٌ تُترك — لا تُستبدل خطّةُ طالبٍ
         بلا قصدٍ من صاحبها.
         ================================================================= */
      let targets = [];
      if (B.scope === "student") {
        if (!B.student) { showToast("أكمل اختيار الطالب", "warn"); break; }
        const one = DB.students.find(x => x.name === B.student);
        if (one) targets = [one];
      } else {
        if (!B.scopeId) { showToast("اختر النطاق أوّلاً", "warn"); break; }
        targets = facilityStudents(B.scope, B.scopeId);
      }

      if (!targets.length) { showToast("لا طلاب في هذا النطاق", "warn"); break; }

      const skipped = [];
      let made = 0, lastId = null;

      targets.forEach((st, k) => {
        /* من له خطّةٌ قائمة يُترك */
        const has = (DB.plans || []).some(p =>
          String(p.studentId || "") === String(st.id) ||
          (p.student && p.student === st.name));
        if (has && B.scope !== "student") { skipped.push(st.name); return; }

        const preview = builderToPlan(st);
        const id = Date.now() + k;
        lastId = id;

        DB.plans.unshift({
          id, complexId: STATE.complexId,
          studentId: String(st.id), student: st.name,
          circle: preview.circle, program: B.program, level: B.level,
          start: preview.start, current: preview.current, end: preview.end,
          amount: B.amount, unit: B.unit,
          fixLessons: Math.max(1, Number(B.fixLessons) || 5),
          progress: 0, delays: 0, status: "نشطة"
        });

        PLAN_EXTRA[id] = {
          health: "healthy", healthReason: "خطة جديدة أُنشئت عبر باني الخطط.",
          healthAction: "تابع أول جلسة تسميع.",
          sched: preview.ext.sched, rules: B.rules,
          /* قواعدُ البرنامج تُنسخ إلى planRules عند الإنشاء: البرنامجُ يضبط
             البداية، والخطةُ تملك تعديلَها بعد ذلك. */
          transition: { mode: B.transition === "تلقائي" ? "automatic" : "supervisor",
                        test: false, noDelays: true, minScore: 7 },
          history: [{ by: USER_NAME[STATE.iface] || "الإدارة", role: "مدير النظام",
                      dt: "الآن", field: "إنشاء الخطة", before: "—",
                      after: preview.start + " ← " + preview.end,
                      reason: B.scope === "student" ? "إنشاء عبر باني الخطط"
                            : "إنشاءٌ جماعيّ لنطاق " + (B.scope === "mosque" ? "مسجد" : "مجمّع") }],
          requests: [], today: preview.ext.today, tomorrow: preview.ext.tomorrow
        };

        /* الخطةُ الجديدةُ منهجُه، والقديمةُ تُستبدل */
        try { builderAdopt(st, DB.plans.find(x => x.id === id), B); } catch (e) { console.warn("builderAdopt:", e); }
        persistPlan(id);
        prgSeedPlanRules(id, B.program);
        /* توجيلاتُ الباني تعلو افتراضيَّ البرنامج: كانت تُحفظ في الذاكرة
           (PLAN_EXTRA) ولا تبلغ planRules، فيُطفئ المشرف قاعدةً وتبقى. */
        try { planRulesSeedFrom(id, B.rules); } catch (e) { softFail("attendance-audio:3756", e); }
        made++;
      });

      builderState.step = 0; builderState.student = "";
      builderState.program = ""; builderState.scopeId = "";
      STATE.tab.plans = "active";
      STATE.planId = (B.scope === "student") ? lastId : null;
      renderNav(); mount();

      showToast(made === 1 ? "تم إنشاء الخطة وحفظها"
        : "أُنشئت " + toArabicDigits(made) + " خطة" +
          (skipped.length ? " · تُركت " + toArabicDigits(skipped.length) + " خطّةً قائمة" : ""),
        "success");
      break;
    }
    default: return false;
  }
  return true;
}

/* (٧٦٢) إجراءاتُ النقر: المسار والتجميد والإكمال والترقية والطلبات — حالاتُ المحوِّل القديم بترتيبها بلا تغيير. يُرجع false إن لم يكن الإجراءُ منها */
function clickPathRequests(e, t, a) {
  switch (a) {
    /* ---- Plan actions ---- */
    case "edit-path-save": {
      const p = planOfDs(t.dataset.id), id = p ? p.id : t.dataset.id, pl = p ? getPlan(id) : null;
      if (!p || !pl) { showToast("الخطة غير موجودة", "warn"); break; }
      const reason = val("#ep_reason", "تعديل يدوي");
      const newCurrent = val("#ep_current", p.current), newAmount = val("#ep_amount", p.amount), newUnit = val("#ep_unit", p.unit), newEnd = val("#ep_end", p.end);
      const ext = PLAN_EXTRA[id] || (PLAN_EXTRA[id] = pl.ext);
      if (newAmount && newAmount !== p.amount) ext.history.unshift({ by: USER_NAME[STATE.iface], role: "مدير النظام", dt: "الآن", field: "المقدار اليومي", before: p.amount, after: newAmount, reason });
      if (newCurrent && newCurrent !== p.current) ext.history.unshift({ by: USER_NAME[STATE.iface], role: "مدير النظام", dt: "الآن", field: "الموضع الحالي", before: p.current, after: newCurrent, reason });
      p.current = newCurrent || p.current; p.amount = newAmount || p.amount; p.unit = newUnit || p.unit; p.end = newEnd || p.end;
      persistPlan(id); closeModal(); mount(); showToast("تم حفظ تعديل المسار");
      break;
    }
    case "freeze-confirm": {
      const p = planOfDs(t.dataset.id), id = p ? p.id : t.dataset.id, pl = p ? getPlan(id) : null;
      if (!p || !pl) { showToast("الخطة غير موجودة", "warn"); break; }
      const ext = PLAN_EXTRA[id] || (PLAN_EXTRA[id] = pl.ext);
      const reason = val("#fz_reason", "—");
      const _upl = objUndo(p), _uext = objUndo(ext);
      const wasFrozen = ext.health === "frozen";
      ext.health = wasFrozen ? "healthy" : "frozen";
      ext.healthReason = wasFrozen ? "أُعيد تفعيل الخطة." : "الخطة مجمّدة بقرار إداري.";
      ext.healthAction = wasFrozen ? "تابع أول جلسة بعد العودة." : "أعد التفعيل عند جاهزية الطالب.";
      p.status = wasFrozen ? "نشطة" : "متوقفة";
      /* الحقل المحفوظ هو ما يقرؤه محرّك الواجبات: بدونه يُجمَّد في الشاشة
         ويظلّ المحرّك يولّد له واجبات كل يوم. */
      p.frozen = !wasFrozen;
      if (!wasFrozen) { p.frozenAt = Date.now(); p.freezeReason = reason; }
      else { p.unfrozenAt = Date.now(); }
      ext.history.unshift({ by: USER_NAME[STATE.iface], role: "مدير النظام", dt: "الآن", field: "حالة الخطة", before: wasFrozen ? "مجمدة" : "نشطة", after: wasFrozen ? "نشطة" : "مجمدة", reason });
      /* (٧٢٩) «جُمّدت/أُعيدت» بعد قبول الخادم — وإن رُفض عادت الخطةُ وسجلُّها كما كانا */
      saveOrUndo("plans", p, () => { _upl(); _uext(); }).then(ok => {
        if (!ok) return;
        persistPlan(id); closeModal(); mount(); showToast(wasFrozen ? "تم إعادة تفعيل الخطة" : "تم تجميد الخطة");
      });
      break;
    }
    case "comp-save": {
      const p = planOfDs(t.dataset.id), id = p ? p.id : t.dataset.id, pl = p ? getPlan(id) : null;
      if (!p || !pl) { showToast("الخطة غير موجودة", "warn"); break; }
      const ext = PLAN_EXTRA[id] || (PLAN_EXTRA[id] = pl.ext);
      const reason = val("#ac_reason", "غياب");
      const duty = val("#ac_duty", "حفظ جديد");
      const from = val("#ac_from", ""), to = val("#ac_to", "");
      const blocksEl = document.querySelector('[data-toggle="ac_blocks"]');
      const blocks = blocksEl ? blocksEl.checked : true;
      p.delays = (p.delays || 0) + 1;
      const dly = { id: Date.now(), complexId: STATE.complexId, student: p.student, circle: p.circle, reason, duty: `${duty}${from ? " (" + from + (to ? " → " + to : "") + ")" : ""}`, date: val("#ac_date", "اليوم"), blocks, status: "مفتوح" };
      DB.delays.unshift(dly); persistSet("delays", dly);
      ext.history.unshift({ by: USER_NAME[STATE.iface], role: "مدير النظام", dt: "الآن", field: "تعويض", before: "—", after: "تعويض مفتوح", reason: "إضافة تعويض يدوي" });
      persistPlan(id); closeModal(); mount(); showToast("تمت إضافة التعويض");
      break;
    }
    case "promote-confirm": {
      const p = planOfDs(t.dataset.id), id = p ? p.id : t.dataset.id, pl = p ? getPlan(id) : null;
      if (!p || !pl) { showToast("الخطة غير موجودة", "warn"); break; }
      /* =================================================================
         الترقيةُ إلى المستوى التالي فعلاً (٤٣٢)
         -----------------------------------------------------------------
         كانت تبدّل كلمةَ «الأول» بـ«الثاني» في نصّ المستوى وحده: levelId
         باقٍ، ومستوى الطالب لا يتغيّر، ومحرّكُ الواجبات يمضي على القديم.
         الآن تمرّ بالمسار نفسِه الذي في صفحة الخطة (planPromoteDo): المستوى
         التالي في برنامجه بترتيبه، وشرطُ الانتقال، وسجلُّ الطالب معه.
         ================================================================= */
      const ext = PLAN_EXTRA[id] || (PLAN_EXTRA[id] = pl.ext);
      const nextLv = nextLevelOf(p);
      if (!nextLv) { showToast("لا مستوى تالٍ في برنامج الطالب — أضِفه من الإعدادات ← البرامج والمستويات أولاً", "warn"); break; }
      const fromLv = p.level || "";
      window.linkChange(() => window.planPromoteDo(p.id, nextLv.id));
      if (String(p.levelId) === String(nextLv.id)) {
        ext.history.unshift({ by: USER_NAME[STATE.iface], role: "مدير النظام", dt: "الآن", field: "المستوى", before: fromLv, after: nextLv.name, reason: "اعتماد ترقية" });
        ext.health = "healthy";
        persistPlan(id);
      }
      closeModal(); mount();
      break;
    }
    case "req-approve":
    case "req-reject": {
      const _rp = planOfDs(t.dataset.id), id = _rp ? _rp.id : t.dataset.id, i = +t.dataset.i, pl = _rp ? getPlan(id) : null;
      if (!pl) { showToast("الخطة غير موجودة", "warn"); break; }
      const ext = PLAN_EXTRA[id] || (PLAN_EXTRA[id] = pl.ext);
      const req = ext.requests[i];
      if (!req) break;
      /* (٦٠٧) «تمت الموافقة/تم الرفض» بعد قبول الخادم — وإن رُفض بقي الطلبُ معلّقاً */
      const _rqPrev = req.status;
      req.status = a === "req-approve" ? "approved" : "rejected";
      persistPlan(id).then(ok => {
        if (ok === false) { req.status = _rqPrev; mount(); return; }
        mount(); showToast(a === "req-approve" ? "تمت الموافقة" : "تم الرفض", a === "req-approve" ? "success" : "warn");
      });
      break;
    }

    case "set-att": {
      const wrap = t.parentElement;
      $$(".chip", wrap).forEach(c => c.classList.remove("day-on"));
      t.classList.add("day-on");
      break;
    }
    default: return false;
  }
  return true;
}

  /* ما يُستعمل خارجَ هذا الملف: الأجزاءُ الأخرى والصفحاتُ والأزرارُ (onclick) */
  Object.assign(window, {
    workCircles,
    ATT_STATES,
    ATT_TINT,
    ATT_PICK,
    ATT_WHO,
    attCfg,
    attCustomOf,
    attLabel,
    attWhoOf,
    attStatusOf,
    attAbsentBar,
    attBlocksRecite,
    attMayTake,
    attEditOpen,
    setPanelAttCfg,
    QA_RECITERS,
    qaImages,
    MUSA,
    qaAyahHi,
    qaAyahEnded,
    musaBarSync,
    musaBar,
    qaPrefs,
    qaPrefsSave,
    QA,
    qaAudio,
    qaBarSync,
    qaudioPage,
    qaBarMount,
    isoLocal,
    todayISO,
    hijriParts,
    hijriOf,
    hijGregHere,
    hijriSweep,
    hijriWatch,
    studentCircleIds,
    stuCircleSwap,
    movedStrays,
    stuMoveFollow,
    circleMembers,
    circleStudents,
    attCircle,
    workCircleByTime,
    workCircleInit,
    workCircleBar,
    inWorkCircle,
    recCircleOf,
    attMap,
    attDate,
    viewDateKeep,
    HIJRI_MONTHS,
    hijriMonthRange,
    viewRange,
    attShift,
    attDraft,
    attSel,
    attCurrent,
    attDraftCount,
    attSaveAll,
    attendedShare,
    attSet,
    tcrcView
  });
})();

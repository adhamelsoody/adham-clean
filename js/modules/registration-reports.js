/* =========================================================================
   ذات القرآنية — القبول والتسجيل · تقرير المنشآت · إحصاء الخطة
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================================
   القبولُ والتسجيل عند مدير المسجد — ثلاثةُ أبواب
   -------------------------------------------------------------------------
   «تسجيل الطلاب المتعدد · تسجيل الطلاب من ملف اكسل · روابط تسجيل الطلاب».

   البابان الأوّلان يكتبان طلاباً في مسجد صاحبها: السجلُّ نفسُه الذي يكتبه
   نموذجُ «إضافة طالب» (save-student) — المسجدُ والمجمّعُ والحلقةُ ومعلّمُها
   بالمعرّفات، وأيّامُ الحلقة، ونوعُ التسجيل — عبر persistSet وحدَها.
   والحلقةُ من حلقات نطاقه (cur)، ورقمُ الهويّة المكرَّرُ لا يُكتب مرّتين.
   والثالثُ روابطُ إلى signup.html مُعبّأةٌ بالمسجد، فيصل الطلبُ إلى
   «طلبات إضافة مستخدم» ويُعتمد من هناك كما يُعتمد غيرُه.
   ========================================================================= */
const REG_COLS = [
  { k: "name",   h: "اسم الطالب",      req: true },
  { k: "idNo",   h: "رقم الهوية" },
  { k: "phone",  h: "جوال الطالب" },
  { k: "parent", h: "جوال ولي الأمر" },
  { k: "circle", h: "الحلقة",           req: true },
  { k: "enroll", h: "نوع التسجيل",      req: true }
];
const REG_ENROLL = [["plan", "تُنسب لخطة"], ["attend", "تحضير فقط"]];

/* «في خانة التنسيب لخطة خياران: برنامج أو خطة افتراضية — البرنامجُ تظهر
   مستوياتُه، والخطةُ الافتراضية لا مستوياتَ لها وتظهر الخططُ الافتراضية».
   أعمدةٌ للتسجيل المتعدد وحده — REG_COLS (أعمدةُ ملف الإكسل) لا تُمسّ. */
const REG_MULTI_EXTRA = [{ h: "التنسيب" }, { h: "البرنامج / الخطة" }, { h: "المستوى" }];
const REG_PKIND = [["prog", "برنامج"], ["sys", "خطة افتراضية"]];
/* البرامجُ الفعّالة التي وضعها المدير، أو الخططُ الافتراضية (برامجُ النظام) */
function regProgList(kind) {
  if (kind === "sys") return sysPrograms().filter(x => x.status === "فعال");
  if (kind === "prog") return (cur("programs") || []).filter(x => !/^sys_/.test(String(x.id)) && (x.status || "فعال") === "فعال");
  return [];
}
function regProgOpts(kind, sel) {
  const l = regProgList(kind);
  return `<option value="">${kind ? "— اختر —" : "—"}</option>` +
    l.map(p => `<option value="${esc(String(p.id))}" ${String(sel || "") === String(p.id) ? "selected" : ""}>${esc(p.name || "—")}</option>`).join("");
}
function regLevelOpts(kind, pid, sel) {
  if (kind !== "prog" || !pid) return `<option value="">—</option>`;
  const l = lvxOf(pid);
  return `<option value="">${l.length ? "— اختر —" : "لا مستويات"}</option>` +
    l.map(x => `<option value="${esc(String(x.id))}" ${String(sel || "") === String(x.id) ? "selected" : ""}>${esc(x.name || "—")}</option>`).join("");
}

function regMosques() { return (cur("mosques") || []).filter(m => m && m.status !== "متوقف"); }
function regMosqueId() {
  const ms = regMosques();
  const pick = String(STATE.regMosque || "");
  if (pick && ms.some(m => String(m.id) === pick)) return pick;
  const own = String(meUser().mosqueId || "");
  if (own && ms.some(m => String(m.id) === own)) return own;
  return ms[0] ? String(ms[0].id) : "";
}
function regCircles(mqId) {
  return (cur("circles") || []).filter(c => c && c.status !== "متوقف" &&
    (!mqId || String(c.mosqueId || "") === String(mqId)));
}
function regMosqueBar(onchange) {
  const ms = regMosques();
  if (ms.length < 2) return "";
  const cur0 = regMosqueId();
  return `<div class="reg-mq"><label>المسجد</label>
    <select onchange="STATE.regMosque=this.value; ${onchange}">
      ${ms.map(m => `<option value="${esc(String(m.id))}" ${String(m.id) === cur0 ? "selected" : ""}>${esc(m.name || "—")}</option>`).join("")}
    </select></div>`;
}

/* مطابقةُ الحلقة باسمها أو معرّفها — من حلقات المسجد وحدَه */
function regCircleOf(v, mqId) {
  const t = String(v == null ? "" : v).trim();
  if (!t) return null;
  const cs = regCircles(mqId);
  return cs.find(c => String(c.id) === t) ||
    cs.find(c => nameKey(c.name) === nameKey(t)) || null;
}
function regEnrollOf(v) {
  const t = String(v == null ? "" : v).trim();
  if (t === "plan" || t === "attend") return t;
  if (/تحضير/.test(t)) return "attend";
  if (/خط/.test(t)) return "plan";
  return "";
}

/* =========================================================================
   رقمُ هوية الطالب في نماذج الإضافة والتعديل (٤٣٢)
   -------------------------------------------------------------------------
   كان التسجيلُ المتعدّدُ وحده يفحص الرقم (regRowError)، ونموذجا الإضافة
   والتعديل يحفظان المكرَّرَ والناقص ويقولان «تمت الإضافة». فيُفحص هنا
   بالقاعدة نفسِها: عشرةُ أرقام، ولا يتكرّر لطالبٍ آخر. والفارغُ مقبول —
   الحقلُ اختياريّ. يُرجع نصَّ الخطأ أو "".
   ========================================================================= */
function stuIdNoError(raw, selfId) {
  const t = String(raw == null ? "" : raw).trim();
  if (!t) return "";
  const id = toLatinDigitsSafe(t).replace(/\s+/g, "");
  if (!/^[0-9]{10}$/.test(id)) return "رقم الهوية عشرة أرقام";
  const dup = (DB.students || []).find(x => x && String(x.id) !== String(selfId == null ? "" : selfId) &&
                                             toLatinDigitsSafe(String(x.idNo || "")).replace(/\s+/g, "") === id);
  if (dup) return "رقم الهوية مسجَّلٌ للطالب «" + (dup.name || "—") + "»";
  /* وبين المساجد: ما لا يراه هذا الحساب في DB.students (٤٥٦) */
  return idIdxError(id, selfId);
}
function toLatinDigitsSafe(v) {
  return String(v == null ? "" : v).replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
                                   .replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

/* =========================================================================
   فهرسُ أرقام الهوية بين المساجد (٤٥٦)
   -------------------------------------------------------------------------
   فحصُ التكرار كان في DB.students وحدها، ومديرُ المسجد لا يقرأ منها إلّا
   طلابَ مسجده (قواعد ٤٤٧) — فيُسجَّل الرقمُ نفسُه في مسجدين ولا يُنبَّه أحد.
   فلكلّ رقمٍ مستندٌ في idIndex: معرّفُه بصمةُ SHA-256 للرقم (لا يُكتب الرقمُ
   نفسُه)، وفيه studentId و mosqueId فقط. يُقرأ بمعرّفه (get) ولا تُسرد
   المجموعة. الفحصُ قبل الحفظ متزامن، فيُجلب الجوابُ مسبقاً عند كتابة الرقم
   ويُحفظ في ID_IDX؛ وإن لم يصل بعد قيل «جارٍ التحقق» ولم يُكتب شيء.
   وإن تعذّرت القراءة (بلا اتصال، أو قبل نشر القواعد) بقي الفحصُ المحليُّ
   وحده كما كان، ويُكتب السببُ في الـ Console — لا يُمنع التسجيل.
   ========================================================================= */
const ID_IDX = {};                 /* رقم ← { state, hit, t, p } */
const ID_IDX_TTL = 5 * 60 * 1000;
function idIdxNorm(v) {
  const id = toLatinDigitsSafe(v).replace(/\D+/g, "");
  return /^[0-9]{10}$/.test(id) ? id : "";
}
function idIdxKey(id) {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode("zat-id:" + id))
    .then(b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""));
}
function idIdxLookup(raw) {
  const id = idIdxNorm(raw);
  if (!id) return Promise.resolve(null);
  const old = ID_IDX[id];
  if (old && (old.state === "pending" || Date.now() - old.t < ID_IDX_TTL)) return old.p;
  const db = FDB();
  const e = ID_IDX[id] = { state: "pending", hit: null, t: Date.now(), p: null };
  if (!db || !(window.crypto && crypto.subtle) || (!isOnline())) {
    e.state = "error"; e.p = Promise.resolve(null); return e.p;
  }
  e.p = idIdxKey(id)
    .then(k => db.collection("idIndex").doc(k).get())
    .then(s => { e.hit = s.exists ? (s.data() || null) : null; e.state = "done"; e.t = Date.now(); return e.hit; })
    .catch(err => {
      console.warn("[فهرس الهوية] تعذّر فحصُ الرقم بين المساجد — بقي الفحصُ المحليّ:", (err && err.code) || err);
      e.state = "error"; e.t = Date.now(); return null;
    });
  return e.p;
}
function idIdxPrefetch(list) {
  return Promise.all((list || []).map(idIdxLookup));
}
function idIdxReady(list) {
  return (list || []).every(v => { const id = idIdxNorm(v); const e = id && ID_IDX[id];
    return !id || (e && e.state !== "pending" && Date.now() - e.t < ID_IDX_TTL); });
}
/* "" إن لم يُسجَّل الرقم لطالبٍ آخر في مسجدٍ آخر، وإلّا نصُّ الخطأ */
function idIdxError(raw, selfId) {
  const id = idIdxNorm(raw);
  if (!id) return "";
  const e = ID_IDX[id];
  if (!e || (e.state !== "pending" && Date.now() - e.t >= ID_IDX_TTL)) { idIdxLookup(id); return "جارٍ التحقق من رقم الهوية في المساجد الأخرى — أعد المحاولة بعد لحظة"; }
  if (e.state === "pending") return "جارٍ التحقق من رقم الهوية في المساجد الأخرى — أعد المحاولة بعد لحظة";
  const h = e.hit;
  if (!h || !h.studentId || String(h.studentId) === String(selfId == null ? "" : selfId)) return "";
  /* المستندُ يشير إلى طالبٍ أراه وقد تغيّر رقمُه أو حُذف: أثرٌ قديم لا يمنع */
  const mine = (DB.students || []).find(s => s && String(s.id) === String(h.studentId));
  if (mine && idIdxNorm(mine.idNo) !== id) return "";
  const m = (DB.mosques || []).find(x => x && String(x.id) === String(h.mosqueId || ""));
  return "رقم الهوية مسجَّلٌ لطالبٍ في " + (m && m.name ? "«" + m.name + "»" : "مسجدٍ آخر");
}
/* بعد حفظ الطالب: مستندُ رقمه يشير إليه (مرّةً لكلّ رقمٍ ومسجدٍ في الجلسة) */
const ID_IDX_PUT = {};
function idIdxPut(st) {
  const id = idIdxNorm(st && st.idNo), db = FDB();
  if (!id || !db || st.id == null || !(window.crypto && crypto.subtle)) return;
  const sig = String(st.id) + "|" + String(st.mosqueId || "");
  if (ID_IDX_PUT[id] === sig) return;
  const e = ID_IDX[id];
  /* مسجَّلٌ لغيره (رقمٌ قديمٌ حُفظ قبل الفهرس): لا يُنتزع، ويبقى لصاحبه */
  if (e && e.state === "done" && e.hit && e.hit.studentId && String(e.hit.studentId) !== String(st.id) &&
      idIdxError(id, st.id)) return;
  ID_IDX_PUT[id] = sig;
  const rec = { studentId: String(st.id), mosqueId: String(st.mosqueId || ""), ts: Date.now() };
  idIdxKey(id).then(k => db.collection("idIndex").doc(k).set(rec))
    .then(() => { ID_IDX[id] = { state: "done", hit: rec, t: Date.now(), p: Promise.resolve(rec) }; })
    .catch(err => { delete ID_IDX_PUT[id];
      console.warn("[فهرس الهوية] لم يُكتب مستندُ الرقم:", (err && err.code) || err); });
}
/* رقمٌ تُرك (حُذف الطالب أو تغيّر رقمُه): يُحذف مستندُه إن كان له وحدَه */
function idIdxDrop(raw, studentId) {
  const id = idIdxNorm(raw), db = FDB();
  if (!id || !db || studentId == null || !(window.crypto && crypto.subtle)) return;
  delete ID_IDX_PUT[id]; delete ID_IDX[id];
  idIdxKey(id).then(k => { const ref = db.collection("idIndex").doc(k);
    return ref.get().then(s => s.exists && String((s.data() || {}).studentId) === String(studentId) ? ref.delete() : null); })
    .catch(err => console.warn("[فهرس الهوية] لم يُحذف مستندُ الرقم:", (err && err.code) || err));
}
window.idIdxLookup = idIdxLookup;
/* الجلبُ المسبق: ما إن يكتمل الرقمُ في حقلٍ من حقول هوية الطالب يُسأل عنه */
if (typeof document !== "undefined" && document.addEventListener) {
  ["input", "change"].forEach(ev => document.addEventListener(ev, function (e) {
    const t = e.target;
    if (!t || !t.matches || !t.matches("#s_idno, #es_idno, #tsa_idno, .rg-idNo")) return;
    if (idIdxNorm(t.value)) idIdxLookup(t.value);
  }, true));
}

/* فحصُ صفٍّ واحد: ما يمنع كتابتَه، أو لا شيء */
function regRowError(r, mqId, seenIds) {
  if (String(r.name || "").trim().length < 2) return "الاسم مطلوب";
  if (!regCircleOf(r.circle, mqId)) return r.circle ? "الحلقة «" + r.circle + "» ليست في هذا المسجد" : "اختر الحلقة";
  if (!regEnrollOf(r.enroll)) return "نوع التسجيل: خطة أو تحضير فقط";
  const id = String(r.idNo || "").replace(/\D+/g, "");
  if (r.idNo && id.length !== 10) return "رقم الهوية عشرة أرقام";
  if (id) {
    if ((DB.students || []).some(s => s && String(s.idNo || "") === id)) return "رقم الهوية مسجَّلٌ لطالبٍ آخر";
    if (seenIds && seenIds[id]) return "رقم الهوية مكرَّرٌ في القائمة";
    { const xe = idIdxError(id, null); if (xe) return xe; }   /* وبين المساجد (٤٥٦) */
    if (seenIds) seenIds[id] = true;
  }
  /* التنسيب (التسجيلُ المتعدد وملفُّ الإكسل): المنسوبُ لخطةٍ يُختار له برنامجٌ أو
     خطةٌ افتراضية — يُفحص أخيراً فتظهر قبله أخطاءُ الاسم والحلقة والهوية */
  if ("pkind" in r && regEnrollOf(r.enroll) === "plan") {
    if (!r.pkind) return "اختر التنسيب: برنامج أو خطة افتراضية";
    if (!regProgList(r.pkind).some(p => String(p.id) === String(r.prog)))
      return r.pkind === "sys" ? "اختر الخطة الافتراضية" : "اختر البرنامج";
  }
  return "";
}

/* سجلُّ الطالب — حقولُ save-student نفسُها */
function regStudentRec(r, mqId, n) {
  const m = regMosques().find(x => String(x.id) === String(mqId)) || {};
  const c = regCircleOf(r.circle, mqId);
  const prog = (programsForPick())[0] || (DB.programs || [])[0] || {};
  /* التنسيبُ المختار في التسجيل المتعدد (regPlacement) يعلو هذا الافتراض */
  return Object.assign({
    id: Date.now() + (n || 0),
    complexId: m.complexId || STATE.complexId || "",
    name: String(r.name).trim().replace(/\s+/g, " "),
    photo: "",
    mosque: m.name || "—", mosqueId: String(mqId || ""),
    circle: c.name, circleId: String(c.id),
    teacher: c.teacher || "—", teacherId: c.teacherId ? String(c.teacherId) : "",
    parent: String(r.parent || "").trim() || "—", parentCC: "",
    attType: "دوام كامل",
    days: (circleDaysOf(c.name)) || "يومياً",
    birth: "", age: "—",
    program: regEnrollOf(r.enroll) === "attend" ? "" : (prog.name || "—"), levelId: "", level: "",
    enrollType: regEnrollOf(r.enroll),
    progress: 0, delays: 0, status: "نشط",
    idNo: String(r.idNo || "").replace(/\D+/g, ""), nationality: "",
    school: "", grade: "",
    phone: String(r.phone || "").replace(/[^\d+]/g, ""), parentRel: "الأب",
    address: "", health: "",
    joinedAt: Date.now()
  }, regPlacement(r));
}
/* البرنامجُ أو الخطةُ الافتراضية والمستوى — لمن نُسب لخطةٍ واختير له تنسيب */
function regPlacement(r) {
  if (!r || !("pkind" in r) || regEnrollOf(r.enroll) !== "plan" || !r.pkind) return {};
  const p = regProgList(r.pkind).find(x => String(x.id) === String(r.prog));
  if (!p) return {};
  const lv = r.pkind === "prog" && r.level ? (lvxOf(p.id) || []).find(x => String(x.id) === String(r.level)) : null;
  return { program: p.name || "—", levelId: lv ? String(lv.id) : "", level: lv ? (lv.name || "") : "" };
}

/* الكتابة: صفٌّ صفٌّ عبر persistSet، وسعةُ الحلقة تُحترم عند كلّ صف */
function regWrite(rows, mqId) {
  const out = { ok: 0, skipped: [] };
  const seen = {};
  const jobs = [];
  rows.forEach((r, i) => {
    const err = regRowError(r, mqId, seen);
    if (err) { out.skipped.push({ i, name: r.name || "", err }); return; }
    const c = regCircleOf(r.circle, mqId);
    if (circleFull(c)) {
      out.skipped.push({ i, name: r.name, err: "حلقة «" + c.name + "» مكتملة" }); return;
    }
    const o = regStudentRec(r, mqId, i);
    DB.students.push(o);
    jobs.push(Promise.resolve(persistSet("students", o)).catch(() => false));
    try {
      if (c.teacherId) notifyUser(c.teacherId, "studentAdded",
        "أُضيف الطالبُ «" + o.name + "» إلى حلقة «" + (c.name || "") + "».");
    } catch (e) { softFail("regWrite", e); }
    out.ok++;
  });
  return Promise.all(jobs).then(res => { out.failed = res.filter(x => x === false).length; return out; });
}

function regResultHTML(r) {
  if (!r) return "";
  return `<div class="reg-result ${r.skipped.length ? "warn" : "ok"}">
    <b>${ic("checkCircle", 18)} سُجِّل ${toArabicDigits(r.ok)} طالباً</b>
    ${r.failed ? `<div>لم يُحفظ ${toArabicDigits(r.failed)} على الخادم — تحقّق من الاتصال</div>` : ""}
    ${r.skipped.length ? `<div class="reg-skip"><b>لم يُسجَّل ${toArabicDigits(r.skipped.length)}:</b>
      <ul>${r.skipped.map(x => `<li>صفّ ${toArabicDigits(x.i + 1)}${x.name ? " — " + esc(x.name) : ""}: ${esc(x.err)}</li>`).join("")}</ul></div>` : ""}
  </div>`;
}

/* ---------- ١) تسجيل الطلاب المتعدد ---------- */
function regRowHTML(i, mqId, r) {
  r = r || {};
  const cs = regCircles(mqId);
  return `<tr class="reg-tr">
    <td class="reg-n">${toArabicDigits(i + 1)}</td>
    <td><input class="rg-name" placeholder="الاسم ثلاثياً" value="${esc(r.name || "")}"></td>
    <td><input class="rg-idNo" dir="ltr" inputmode="numeric" maxlength="10" value="${esc(r.idNo || "")}"
      oninput="this.value=this.value.replace(/[^0-9]/g,'')"></td>
    <td><input class="rg-phone" dir="ltr" inputmode="numeric" maxlength="${SP_PHONE_MAX_OTHER}" value="${esc(r.phone || "")}"
      oninput="window.regPhoneIn(this)"></td>
    <td><input class="rg-parent" dir="ltr" inputmode="numeric" maxlength="${SP_PHONE_MAX_OTHER}" value="${esc(r.parent || "")}"
      oninput="window.regPhoneIn(this)"></td>
    <td><select class="rg-circle"><option value="">— اختر —</option>
      ${cs.map(c => `<option value="${esc(String(c.id))}" ${String(r.circle || "") === String(c.id) ? "selected" : ""}>${esc(c.name || "—")}</option>`).join("")}</select></td>
    <td><select class="rg-enroll" onchange="window.regEnrollCh(this)"><option value="">— اختر —</option>
      ${REG_ENROLL.map(([v, t]) => `<option value="${v}" ${r.enroll === v ? "selected" : ""}>${t}</option>`).join("")}</select></td>
    <td><select class="rg-pkind" onchange="window.regKindCh(this)"${r.enroll === "plan" ? "" : " disabled"}><option value="">— اختر —</option>
      ${REG_PKIND.map(([v, t]) => `<option value="${v}" ${r.pkind === v ? "selected" : ""}>${t}</option>`).join("")}</select></td>
    <td><select class="rg-prog" onchange="window.regProgCh(this)"${r.enroll === "plan" && r.pkind ? "" : " disabled"}>${regProgOpts(r.pkind, r.prog)}</select></td>
    <td><select class="rg-level"${r.enroll === "plan" && r.pkind === "prog" && r.prog ? "" : " disabled"}>${regLevelOpts(r.pkind, r.prog, r.level)}</select></td>
    <td><button type="button" class="reg-del" title="حذف الصفّ" onclick="window.regDelRow(this)">${ic("trash", 16)}</button></td>
  </tr>`;
}

/* «إضافةُ الأرقام تُتيح أرقاماً بلا نهاية — أريدها أرقاماً فقط لا أكثر»:
   الجوّالان بقاعدة بطاقة الطالب (spPhoneIn) نفسِها — أرقامٌ فقط، والصفرُ
   البادئ يُسقط، والسعوديُّ (يبدأ بالخمسة) تسعةُ أرقام، وغيرُه حتى ١١. */
window.regPhoneIn = function (el) {
  if (!el) return;
  let v = String(el.value || "").replace(/\D+/g, "").replace(/^0+/, "");
  const cc = SP_CC_BY1[v.charAt(0)] || "";
  v = v.slice(0, phoneMax(cc));
  try { el.setAttribute("maxlength", String(phoneMax(cc))); } catch (e) { softFail("regPhoneIn", e); }
  if (v !== el.value) {
    el.value = v;
    try { el.setSelectionRange(v.length, v.length); } catch (e) { softFail("regPhoneIn", e); }
  }
};

function regMultiRead() {
  return [].map.call(document.querySelectorAll("#regBody .reg-tr"), tr => {
    const g = c => ((tr.querySelector(".rg-" + c) || {}).value || "").trim();
    return { name: g("name"), idNo: g("idNo"), phone: g("phone"), parent: g("parent"),
             circle: g("circle"), enroll: g("enroll"),
             pkind: g("pkind"), prog: g("prog"), level: g("level") };
  });
}
/* نوعُ التسجيل: «تحضير فقط» لا تنسيبَ له — تُفرَّغ خاناتُه وتُعطَّل */
window.regEnrollCh = function (sel) {
  const tr = sel && sel.closest("tr"); if (!tr) return;
  const k = tr.querySelector(".rg-pkind");
  const plan = regEnrollOf(sel.value) === "plan";
  if (k) { k.disabled = !plan; if (!plan) k.value = ""; window.regKindCh(k); }
};
/* التنسيب: «برنامج» يُظهر برامجَ المدير، و«خطة افتراضية» خططَ النظام — والمستوى للبرنامج وحده */
window.regKindCh = function (sel) {
  const tr = sel && sel.closest("tr"); if (!tr) return;
  const kind = sel.disabled ? "" : sel.value;
  const p = tr.querySelector(".rg-prog");
  if (p) { p.innerHTML = regProgOpts(kind, ""); p.disabled = !kind; window.regProgCh(p); }
};
window.regProgCh = function (sel) {
  const tr = sel && sel.closest("tr"); if (!tr) return;
  const k = tr.querySelector(".rg-pkind");
  const kind = k && !k.disabled ? k.value : "";
  const pid = sel.disabled ? "" : sel.value;
  const l = tr.querySelector(".rg-level");
  if (l) { l.innerHTML = regLevelOpts(kind, pid, ""); l.disabled = !(kind === "prog" && pid); }
};
function regRenumber() {
  document.querySelectorAll("#regBody .reg-n").forEach((td, i) => { td.textContent = toArabicDigits(i + 1); });
  const n = document.getElementById("regCount");
  if (n) n.textContent = toArabicDigits(document.querySelectorAll("#regBody .reg-tr").length);
}

function adminRegMulti() {
  const mqId = regMosqueId();
  const cs = regCircles(mqId);
  const rows = [0, 1, 2, 3, 4].map(i => regRowHTML(i, mqId)).join("");
  return `<div class="page reg-page">
    ${pageHead("تسجيل الطلاب المتعدد", "سجّل عدّة طلابٍ دفعةً واحدة في حلقات مسجدك")}
    ${regMosqueBar("mount();")}
    ${cs.length ? "" : noteCard("لا حلقاتَ في هذا المسجد بعد — أضف حلقةً أوّلاً ثمّ سجّل طلابها.")}
    <div class="card reg-card">
      <div class="reg-tools">
        <div class="reg-fill">
          <label>تعبئة الكلّ:</label>
          <select id="regAllCircle"><option value="">الحلقة…</option>
            ${cs.map(c => `<option value="${esc(String(c.id))}">${esc(c.name || "—")}</option>`).join("")}</select>
          <select id="regAllEnroll"><option value="">نوع التسجيل…</option>
            ${REG_ENROLL.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>
          <button type="button" class="btn btn-ghost btn-sm" onclick="window.regFillAll()">تطبيق على الصفوف</button>
        </div>
        <span class="reg-cnt">الصفوف: <b id="regCount">${toArabicDigits(5)}</b></span>
      </div>
      <div class="reg-scroll"><table class="reg-table">
        <thead><tr><th>#</th>${REG_COLS.map(c => `<th>${c.h}${c.req ? ' <span class="req">*</span>' : ""}</th>`).join("")}${REG_MULTI_EXTRA.map(c => `<th>${c.h}</th>`).join("")}<th></th></tr></thead>
        <tbody id="regBody">${rows}</tbody></table></div>
      <div class="reg-add">
        <button type="button" class="btn btn-ghost" onclick="window.regAddRows(1)">${ic("plus", 16)} صفّ</button>
        <button type="button" class="btn btn-ghost" onclick="window.regAddRows(5)">${ic("plus", 16)} ٥ صفوف</button>
      </div>
      <div id="regOut"></div>
      <div class="reg-foot">
        <button type="button" class="btn btn-primary" id="regSave" onclick="window.regMultiSave()">${ic("check", 16)} تسجيل الطلاب</button>
        <span class="muted">الصفوفُ الفارغةُ تُتجاهل</span>
      </div>
    </div>
  </div>`;
}

window.regAddRows = function (n) {
  const body = document.getElementById("regBody");
  if (!body) return;
  const mqId = regMosqueId();
  for (let k = 0; k < n; k++) body.insertAdjacentHTML("beforeend", regRowHTML(body.children.length, mqId));
  regRenumber();
};
window.regDelRow = function (btn) {
  const tr = btn.closest("tr");
  if (tr) tr.remove();
  if (!document.querySelector("#regBody .reg-tr")) window.regAddRows(1);
  regRenumber();
};
window.regFillAll = function () {
  const c = (document.getElementById("regAllCircle") || {}).value || "";
  const e = (document.getElementById("regAllEnroll") || {}).value || "";
  document.querySelectorAll("#regBody .reg-tr").forEach(tr => {
    if (c) tr.querySelector(".rg-circle").value = c;
    if (e) { tr.querySelector(".rg-enroll").value = e; window.regEnrollCh(tr.querySelector(".rg-enroll")); }
  });
};
window.regMultiSave = function () {
  const mqId = regMosqueId();
  const all = regMultiRead();
  const rows = all.filter(r => r.name || r.idNo || r.phone || r.parent);
  if (!rows.length) { showToast("اكتب اسمَ طالبٍ واحدٍ على الأقلّ", "warn"); return; }
  /* أرقامُ الهوية تُسأل بين المساجد أوّلاً، ثمّ يُعاد الحفظ بالجواب (٤٥٦) */
  { const ids = rows.map(r => r.idNo);
    if (!idIdxReady(ids)) { idIdxPrefetch(ids).then(() => window.regMultiSave()); return; } }
  /* لا يُكتب شيءٌ وفي القائمة خطأ: يُعلَّم الصفُّ ويُقال سببُه */
  const seen = {};
  let bad = 0;
  const trs = [].slice.call(document.querySelectorAll("#regBody .reg-tr"));
  trs.forEach((tr, i) => {
    const r = all[i];
    tr.classList.remove("reg-bad"); tr.removeAttribute("title");
    if (!(r.name || r.idNo || r.phone || r.parent)) return;
    const err = regRowError(r, mqId, seen);
    if (err) { bad++; tr.classList.add("reg-bad"); tr.title = err;
      const n = tr.querySelector(".reg-n"); if (n) n.setAttribute("data-err", err); }
  });
  if (bad) { showToast("صحّح " + toArabicDigits(bad) + " صفّاً معلَّماً بالأحمر — مرّر عليه لترى السبب", "warn"); return; }
  const btn = document.getElementById("regSave");
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ التسجيل…"; }
  regWrite(rows, mqId).then(res => {
    showToast("سُجِّل " + toArabicDigits(res.ok) + " طالباً", res.skipped.length || res.failed ? "warn" : "success");
    mount();
    setTimeout(() => {
      const o = document.getElementById("regOut");
      if (o) o.innerHTML = regResultHTML(res);
    }, 0);
  });
};

/* ---------- ٢) تسجيل الطلاب من ملف اكسل ----------
   يُقرأ ملفُّ xlsx في المتصفّح بلا مكتبة: هو أرشيفُ zip فيه XML، يُفكّ
   بـ DecompressionStream ويُحلَّل بـ DOMParser. ويُقبل CSV كذلك. */
let REG_X = { rows: [], file: "", enroll: "", pkind: "", prog: "", level: "" };

/* «في الإكسل إذا نقرتُ تنسيب لخطة يظهر لي الخطط أختار منها»: تنسيبٌ واحدٌ
   لكلّ صفٍّ منسوبٍ لخطة — برنامجٌ ومستواه أو خطةٌ افتراضية — بالقوائم نفسها
   التي في التسجيل المتعدد (regProgOpts · regLevelOpts) */
function regXRow(r) {
  const rr = Object.assign({}, r, { enroll: r.enroll || REG_X.enroll });
  if (regEnrollOf(rr.enroll) === "plan") Object.assign(rr, { pkind: REG_X.pkind, prog: REG_X.prog, level: REG_X.level });
  return rr;
}
function regXHasPlan() {
  return REG_X.enroll === "plan" || REG_X.rows.some(r => regEnrollOf(r.enroll) === "plan");
}
function regXPlaceHTML() {
  if (!regXHasPlan()) return "";
  return `<label>التنسيب لمن نُسب لخطة:</label>
    <select id="regXKind" onchange="window.regXSet('pkind', this.value)"><option value="">— التنسيب —</option>
      ${REG_PKIND.map(([v, t]) => `<option value="${v}" ${REG_X.pkind === v ? "selected" : ""}>${t}</option>`).join("")}</select>
    <select id="regXProg" onchange="window.regXSet('prog', this.value)"${REG_X.pkind ? "" : " disabled"}>${regProgOpts(REG_X.pkind, REG_X.prog)}</select>
    ${REG_X.pkind === "prog" ? `<select id="regXLevel" onchange="window.regXSet('level', this.value)"${REG_X.prog ? "" : " disabled"}>${regLevelOpts("prog", REG_X.prog, REG_X.level)}</select>` : ""}`;
}
window.regXSet = function (k, v) {
  REG_X[k] = String(v || "");
  if (k === "pkind") { REG_X.prog = ""; REG_X.level = ""; }
  if (k === "prog") REG_X.level = "";
  const b = document.getElementById("regXPlace"); if (b) b.innerHTML = regXPlaceHTML();
  window.regPaintPrev();
};

function regU16(b, o) { return b[o] | (b[o + 1] << 8); }
function regU32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

function regUnzip(buf) {
  const b = new Uint8Array(buf);
  let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (regU32(b, i) === 0x06054b50) { e = i; break; }
  }
  if (e < 0) return Promise.reject(new Error("ليس ملفَّ Excel صالحاً"));
  const count = regU16(b, e + 10);
  let p = regU32(b, e + 16);
  const files = {};
  const td = new TextDecoder("utf-8");
  for (let k = 0; k < count; k++) {
    if (regU32(b, p) !== 0x02014b50) break;
    const method = regU16(b, p + 10), csize = regU32(b, p + 20);
    const nlen = regU16(b, p + 28), xlen = regU16(b, p + 30), clen = regU16(b, p + 32);
    const loc = regU32(b, p + 42);
    const name = td.decode(b.subarray(p + 46, p + 46 + nlen));
    const start = loc + 30 + regU16(b, loc + 26) + regU16(b, loc + 28);
    files[name] = { method, data: b.subarray(start, start + csize) };
    p += 46 + nlen + xlen + clen;
  }
  return Promise.resolve(files);
}
function regInflate(f) {
  if (!f) return Promise.resolve("");
  if (f.method === 0) return Promise.resolve(new TextDecoder("utf-8").decode(f.data));
  if (typeof DecompressionStream === "undefined") return Promise.reject(new Error("المتصفّح لا يدعم فكَّ الملف — حدّثه أو احفظ الملف CSV"));
  const ds = new DecompressionStream("deflate-raw");
  const stream = new Blob([f.data]).stream().pipeThrough(ds);
  return new Response(stream).text();
}
function regColIdx(ref) {
  const m = String(ref || "").match(/^[A-Z]+/);
  if (!m) return -1;
  let n = 0;
  for (const ch of m[0]) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}
function regXlsxTable(buf) {
  return regUnzip(buf).then(files => {
    const names = Object.keys(files).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
      .sort((a, b) => (parseInt(a.replace(/\D+/g, ""), 10) || 0) - (parseInt(b.replace(/\D+/g, ""), 10) || 0));
    if (!names.length) throw new Error("لا ورقةَ في الملف");
    return Promise.all([regInflate(files["xl/sharedStrings.xml"]), regInflate(files[names[0]])]);
  }).then(([ss, sh]) => {
    const dp = new DOMParser();
    const strs = [];
    if (ss) {
      const sd = dp.parseFromString(ss, "application/xml");
      [].forEach.call(sd.getElementsByTagName("si"), si => {
        strs.push([].map.call(si.getElementsByTagName("t"), t => t.textContent).join(""));
      });
    }
    const d = dp.parseFromString(sh, "application/xml");
    const table = [];
    [].forEach.call(d.getElementsByTagName("row"), row => {
      const line = [];
      [].forEach.call(row.getElementsByTagName("c"), c => {
        const idx = regColIdx(c.getAttribute("r"));
        const t = c.getAttribute("t") || "";
        let v = "";
        if (t === "inlineStr") v = [].map.call(c.getElementsByTagName("t"), x => x.textContent).join("");
        else {
          const vv = c.getElementsByTagName("v")[0];
          v = vv ? vv.textContent : "";
          if (t === "s") v = strs[Number(v)] || "";
        }
        line[idx < 0 ? line.length : idx] = String(v);
      });
      table.push(line.map(x => x == null ? "" : x));
    });
    return table;
  });
}
function regCsvTable(text) {
  const out = []; let row = [], cell = "", q = false;
  const s = String(text || "").replace(/^﻿/, "");
  const sep = (s.split("\n")[0].split(";").length > s.split("\n")[0].split(",").length) ? ";" : ",";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); out.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, "")); out.push(row); }
  return out;
}

/* العناوين تُطابَق بمعناها لا بحرفها: «الاسم» و«اسم الطالب» سواء */
const REG_HEAD = {
  name: /اسم|الاسم|name/i, idNo: /هوي|إقام|اقام|id/i, parent: /ولي|والد|parent/i,
  phone: /جوال|هاتف|رقم الطالب|phone|mobile/i, circle: /حلق|circle/i, enroll: /نوع|تسجيل|enroll/i
};
function regMapRows(table) {
  const rows = (table || []).filter(r => r && r.some(x => String(x || "").trim()));
  if (!rows.length) return [];
  const head = rows[0].map(x => String(x || "").trim());
  const col = {};
  /* ولي الأمر قبل الجوال: «جوال ولي الأمر» فيه «جوال» أيضاً */
  ["parent", "idNo", "name", "phone", "circle", "enroll"].forEach(k => {
    const i = head.findIndex((h, j) => h && REG_HEAD[k].test(h) && Object.values(col).indexOf(j) < 0);
    if (i > -1) col[k] = i;
  });
  if (col.name == null) throw new Error("لم يُعثر على عمود «اسم الطالب» في الصفّ الأوّل");
  return rows.slice(1).map(r => {
    const g = k => col[k] == null ? "" : String(r[col[k]] == null ? "" : r[col[k]]).trim();
    return { name: g("name"), idNo: g("idNo"), phone: g("phone"), parent: g("parent"),
             circle: g("circle"), enroll: g("enroll") };
  }).filter(r => r.name || r.idNo);
}

function regPreviewHTML() {
  if (!REG_X.rows.length) return "";
  /* أرقامٌ لم يصل جوابُها بين المساجد: تُسأل ثمّ تُعاد المعاينة بها (٤٥٦) */
  { const ids = REG_X.rows.map(r => regXRow(r).idNo);
    if (!idIdxReady(ids)) idIdxPrefetch(ids).then(() => { if (window.regPaintPrev) window.regPaintPrev(); }); }
  const mqId = regMosqueId();
  const seen = {};
  let okN = 0;
  const trs = REG_X.rows.map((r, i) => {
    const rr = regXRow(r);
    const err = regRowError(rr, mqId, seen);
    if (!err) okN++;
    const c = regCircleOf(rr.circle, mqId);
    return `<tr class="${err ? "reg-bad" : ""}">
      <td>${toArabicDigits(i + 1)}</td><td>${esc(r.name)}</td><td dir="ltr">${esc(r.idNo)}</td>
      <td dir="ltr">${esc(r.phone)}</td><td dir="ltr">${esc(r.parent)}</td>
      <td>${esc(c ? c.name : r.circle)}</td>
      <td>${esc(((REG_ENROLL.find(x => x[0] === regEnrollOf(rr.enroll)) || [])[1]) || rr.enroll || "—")}${
        regEnrollOf(rr.enroll) === "plan" && regPlacement(rr).program ? `<small class="muted" style="display:block">${esc(regPlacement(rr).program)}${regPlacement(rr).level ? " · " + esc(regPlacement(rr).level) : ""}</small>` : ""}</td>
      <td>${err ? `<span class="reg-st bad">${esc(err)}</span>` : `<span class="reg-st ok">${ic("check", 14)} جاهز</span>`}</td></tr>`;
  }).join("");
  return `<div class="reg-prev-head"><b>${esc(REG_X.file)}</b>
      <span>${toArabicDigits(REG_X.rows.length)} صفّاً · <span class="ok">${toArabicDigits(okN)} جاهز</span>
      ${REG_X.rows.length - okN ? ` · <span class="bad">${toArabicDigits(REG_X.rows.length - okN)} فيه خطأ</span>` : ""}</span></div>
    <div class="reg-scroll"><table class="reg-table reg-prev">
      <thead><tr><th>#</th>${REG_COLS.map(c => `<th>${c.h}</th>`).join("")}<th>الحالة</th></tr></thead>
      <tbody>${trs}</tbody></table></div>
    <div class="reg-foot">
      <button type="button" class="btn btn-primary" id="regImport" ${okN ? "" : "disabled"} onclick="window.regImport()">
        ${ic("download", 16)} استيراد ${toArabicDigits(okN)} طالباً</button>
      <span class="muted">الصفوفُ التي فيها خطأٌ لا تُستورد — صحّحها في الملف وارفعه ثانيةً</span>
    </div>`;
}

function adminRegExcel() {
  const mqId = regMosqueId();
  const cs = regCircles(mqId);
  return `<div class="page reg-page">
    ${pageHead("تسجيل الطلاب من ملف اكسل", "ارفع ملفّاً فيه أسماءُ الطلاب وحلقاتُهم فيُسجَّلون دفعةً واحدة")}
    ${regMosqueBar("mount();")}
    <div class="card reg-card">
      <div class="reg-steps">
        <div class="reg-step"><span>١</span><div><b>نزّل النموذج</b><small>أعمدةٌ جاهزة: ${REG_COLS.map(c => c.h).join(" · ")}</small>
          <button type="button" class="btn btn-ghost btn-sm" onclick="window.regTemplate()">${ic("download", 15)} نموذج Excel</button></div></div>
        <div class="reg-step"><span>٢</span><div><b>املأه</b><small>الحلقة باسمها كما في النظام: ${cs.length ? cs.map(c => esc(c.name)).join("، ") : "لا حلقات بعد"}</small></div></div>
        <div class="reg-step"><span>٣</span><div><b>ارفعه وراجِع ثمّ استورد</b><small>xlsx أو csv</small></div></div>
      </div>
      <label class="reg-drop" id="regDrop">
        <input type="file" id="regFile" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          onchange="window.regFilePick(this.files && this.files[0])">
        ${ic("download", 30)}<b>اضغط لاختيار الملف أو اسحبه هنا</b><small>‎.xlsx · ‎.csv</small>
      </label>
      <div class="reg-fill"><label>نوع التسجيل لمن لم يُحدَّد له في الملف:</label>
        <select onchange="REG_X.enroll=this.value; var b=document.getElementById('regXPlace'); if (b) b.innerHTML=regXPlaceHTML(); window.regPaintPrev();">
          <option value="">— اختر —</option>
          ${REG_ENROLL.map(([v, t]) => `<option value="${v}" ${REG_X.enroll === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="reg-fill" id="regXPlace">${regXPlaceHTML()}</div>
      <div id="regPrev">${regPreviewHTML()}</div>
      <div id="regOut"></div>
    </div>
  </div>`;
}

window.regPaintPrev = function () { const b = document.getElementById("regPrev"); if (b) b.innerHTML = regPreviewHTML(); };
window.regFilePick = function (f) {
  if (!f) return;
  const isCsv = /\.csv$/i.test(f.name) || f.type === "text/csv";
  const rd = isCsv ? f.text() : f.arrayBuffer();
  rd.then(x => isCsv ? regCsvTable(x) : regXlsxTable(x))
    .then(t => {
      REG_X.rows = regMapRows(t); REG_X.file = f.name;
      if (!REG_X.rows.length) showToast("الملفُّ بلا صفوفِ طلاب", "warn");
      const pb = document.getElementById("regXPlace"); if (pb) pb.innerHTML = regXPlaceHTML();
      window.regPaintPrev();
      const o = document.getElementById("regOut"); if (o) o.innerHTML = "";
    })
    .catch(e => { REG_X.rows = []; window.regPaintPrev(); showToast((e && e.message) || "تعذّرت قراءةُ الملف", "warn"); });
};
window.regImport = function () {
  const rows = REG_X.rows.map(regXRow);
  /* أرقامُ الهوية تُسأل بين المساجد أوّلاً (٤٥٦) */
  { const ids = rows.map(r => r.idNo);
    if (!idIdxReady(ids)) { idIdxPrefetch(ids).then(() => window.regImport()); return; } }
  const mqId = regMosqueId();
  const seen = {};
  const good = rows.filter(r => !regRowError(r, mqId, seen));
  if (!good.length) return;
  const btn = document.getElementById("regImport");
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ الاستيراد…"; }
  regWrite(good, mqId).then(res => {
    const left = rows.length - good.length;
    REG_X.rows = [];
    showToast("استُورد " + toArabicDigits(res.ok) + " طالباً", res.skipped.length || left ? "warn" : "success");
    window.regPaintPrev();
    const o = document.getElementById("regOut");
    if (o) o.innerHTML = regResultHTML(res) +
      (left ? `<div class="reg-result warn">لم يُستورد ${toArabicDigits(left)} صفّاً فيه خطأ — صحّحه في الملف وارفعه ثانيةً</div>` : "");
  });
};

/* نموذجُ Excel: xlsx حقيقيٌّ يُكتب في المتصفّح — zip «مخزَّن» بلا ضغط */
function regCrc32(u8) {
  let c, crc = 0xFFFFFFFF;
  for (let i = 0; i < u8.length; i++) {
    c = (crc ^ u8[i]) & 0xFF;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function regZip(files) {
  const te = new TextEncoder();
  const parts = [], cen = [];
  let off = 0;
  const le = (n, w) => { const a = []; for (let i = 0; i < w; i++) a.push((n >>> (8 * i)) & 0xFF); return a; };
  files.forEach(([name, text]) => {
    const nb = te.encode(name), data = te.encode(text), crc = regCrc32(data);
    const head = [].concat(le(0x04034b50, 4), le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2),
      le(crc, 4), le(data.length, 4), le(data.length, 4), le(nb.length, 2), le(0, 2));
    parts.push(new Uint8Array(head), nb, data);
    cen.push([[].concat(le(0x02014b50, 4), le(20, 2), le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2),
      le(crc, 4), le(data.length, 4), le(data.length, 4), le(nb.length, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2),
      le(0, 4), le(off, 4)), nb]);
    off += head.length + nb.length + data.length;
  });
  let csize = 0;
  const cparts = [];
  cen.forEach(([h, nb]) => { cparts.push(new Uint8Array(h), nb); csize += h.length + nb.length; });
  const end = new Uint8Array([].concat(le(0x06054b50, 4), le(0, 2), le(0, 2), le(files.length, 2), le(files.length, 2),
    le(csize, 4), le(off, 4), le(0, 2)));
  return new Blob(parts.concat(cparts, [end]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
function regXmlEsc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function regTemplateBlob() {
  const cs = regCircles(regMosqueId());
  const ex = ["عبدالله محمد أحمد", "1234567890", "0500000000", "0550000000", (cs[0] && cs[0].name) || "حلقة", "تُنسب لخطة"];
  const cell = (col, r, v) => `<c r="${col}${r}" t="inlineStr"><is><t>${regXmlEsc(v)}</t></is></c>`;
  const L = "ABCDEF";
  const row = (r, vals) => `<row r="${r}">${vals.map((v, i) => cell(L[i], r, v)).join("")}</row>`;
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>
<cols><col min="1" max="1" width="28" customWidth="1"/><col min="2" max="6" width="18" customWidth="1"/></cols>
<sheetData>${row(1, REG_COLS.map(c => c.h))}${row(2, ex)}</sheetData></worksheet>`;
  return regZip([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="الطلاب" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ["xl/worksheets/sheet1.xml", sheet]
  ]);
}
window.regTemplate = function () {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(regTemplateBlob());
  a.download = "نموذج-تسجيل-الطلاب.xlsx";
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
};

/* ---------- ٣) روابط تسجيل الطلاب ---------- */
function regLinkOf(mqId, role) {
  const base = (location.origin && location.origin !== "null") ? location.origin : "";
  return base + "/signup.html?role=" + encodeURIComponent(role || "student") + "&mosque=" + encodeURIComponent(String(mqId));
}
function adminRegLinks() {
  /* رابطٌ مسمّى مفتوح: صفحةُ طلباته بتبويباتها الثلاثة */
  if (REGL.open) return reglPage();
  /* «إضافة رابط جديد» / تعديلُه */
  if (RLB.cfg) return rlbPage();
  const ms = regMosques();
  const card = m => {
    const id = String(m.id);
    const row = (role, title, sub) => {
      const url = regLinkOf(id, role);
      return `<div class="reg-link">
        <div class="reg-link-h"><b>${title}</b><small>${sub}</small></div>
        <div class="reg-link-url"><input readonly dir="ltr" value="${esc(url)}" onclick="this.select()"></div>
        <div class="reg-link-btns">
          <button type="button" class="btn btn-primary btn-sm" onclick="window.regCopy('${jsAttr(url)}')">${ic("doc", 15)} نسخ</button>
          <a class="btn btn-ghost btn-sm reg-wa" target="_blank" rel="noopener"
            href="https://wa.me/?text=${esc(encodeURIComponent(title + " — " + (m.name || "") + "\n" + url))}">${ic("phone", 15)} مشاركة واتساب</a>
          <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="${esc(url)}">${ic("eye", 15)} فتح</a>
        </div></div>`;
    };
    return `<div class="card reg-lcard"><div class="reg-lcard-h">${ic("mosque", 20)} <b>${esc(m.name || "—")}</b></div>
      ${row("student", "رابط تسجيل طالب", "يفتح نموذجَ التسجيل وقد اختير فيه مسجدُك وصفةُ «طالب»")}
      ${row("parent", "رابط تسجيل وليّ أمر", "لوليّ الأمر يسجّل أبناءه في مسجدك")}
      <div class="regl-named">
        <div class="reg-link-h"><b>روابط التسجيل المسمّاة</b><small>رابطٌ باسمٍ (مثل «التسجيل لعام ١٤٤٧ الفصل الأول») تُفرز طلباتُه: طلاب جدد · مسجّلون سابقاً · يحتاج إلى موافقة</small></div>
        ${reglLinks(m).map(l => {
          const url = reglUrl(id, l.id), sp = reglSplit(l.id, id);
          const n = sp.new.length + sp.prev.length + sp.appr.length;
          return `<div class="reg-link">
            <div class="reg-link-h"><b>${esc(l.name)}</b><small>${toArabicDigits(n)} طلب</small></div>
            <div class="reg-link-url"><input readonly dir="ltr" value="${esc(url)}" onclick="this.select()"></div>
            <div class="reg-link-btns">
              <button type="button" class="btn btn-primary btn-sm" onclick="window.reglOpen('${jsAttr(id)}','${jsAttr(l.id)}')">${ic("users", 15)} الطلبات (${toArabicDigits(n)})</button>
              <button type="button" class="btn btn-ghost btn-sm" onclick="window.rlbStart('${jsAttr(id)}','${jsAttr(l.id)}')">${ic("edit", 15)} تعديل</button>
              <button type="button" class="btn btn-ghost btn-sm" onclick="window.regCopy('${jsAttr(url)}')">${ic("doc", 15)} نسخ</button>
              <a class="btn btn-ghost btn-sm reg-wa" target="_blank" rel="noopener"
                href="https://wa.me/?text=${esc(encodeURIComponent(l.name + " — " + (m.name || "") + "\n" + url))}">${ic("phone", 15)} واتساب</a>
            </div></div>`;
        }).join("")}
        <div class="regl-new"><button type="button" class="btn btn-primary btn-sm" onclick="window.rlbStart('${jsAttr(id)}')">${ic("plus", 15)} إضافة رابط جديد</button></div>
      </div>
    </div>`;
  };
  return `<div class="page reg-page">
    ${pageHead("روابط تسجيل الطلاب", "شارك الرابط فيسجّل الطالبُ نفسَه — ويصلك طلبُه في «طلبات إضافة مستخدم» لتعتمده")}
    ${ms.map(m => (ms.length > 1 ? `<div class="regl-topname">${ic("mosque", 16)} ${esc(m.name || "—")}</div>` : "") + reglTopCards(m)).join("")}
    ${ms.length ? ms.map(card).join("") : emptyState("لا مسجد", "لا مسجدَ في نطاقك بعد.")}
  </div>`;
}
/* =========================================================================
   روابطُ التسجيل المسمّاة وطلباتُها
   -------------------------------------------------------------------------
   «أريد الصفحات التي في روابط تسجيل الطلاب بالشكل الذي في الصورة»:
   لكلّ مسجدٍ روابطُ بأسماء («التسجيل لعام ١٤٤٧ الفصل الأول») تُحفظ في سجلّه
   (mosques.regLinks). ومن سجّل من الرابط حمل طلبُه معرّفَه (users.regLinkId)
   ورقمَ هويته، فتُفرز طلباتُ الرابط ثلاثاً برقم الهوية:
     · طلاب جدد — لا طالبَ بهذه الهوية: يُضافون مباشرةً بحلقةٍ وبرنامج.
     · مسجّلون في المنشأة سابقاً — طالبٌ بهذه الهوية في هذا المسجد: يُفعَّل
       أو ينضمّ إلى حلقةٍ أو يُنقل — كلٌّ بزرٍّ صريح.
     · يحتاج إلى موافقة — طالبٌ بهذه الهوية في مسجدٍ آخر: يُرسل إليه طلب،
       ولا يُنقل من منشأته بغير إذنه.
   والاعتمادُ بالطريق القائم نفسه (urqDecide) فلا يُنشأ حسابٌ ثانٍ.
   ========================================================================= */
const REGL = { open: "", mq: "", tab: "new", cols: {}, cAll: "", pAll: "", sel: {}, rowC: {}, rowP: {}, showData: false };
const REGL_COLS = [
  { k: "nameEn", h: "الاسم بالانجليزية" }, { k: "gender", h: "الجنس" },
  { k: "whatsapp", h: "رقم الواتس" }, { k: "parentWhatsapp", h: "واتس ولي الامر" },
  { k: "birth", h: "تاريخ الميلاد" }, { k: "nationality", h: "الجنسية" }
];
function reglLinks(m) { return Array.isArray(m && m.regLinks) ? m.regLinks : []; }
function reglUrl(mqId, linkId) { return regLinkOf(mqId, "student") + "&link=" + encodeURIComponent(String(linkId)); }
/* «*»: كلُّ طلبات تسجيل الطلاب للمسجد — من رابطٍ مسمّى أو من الرابط العامّ —
   وهي ما تعرضه الأزرارُ الثلاثة أعلى «روابط تسجيل الطلاب» */
function reglReqs(linkId, mqId) {
  const m = (DB.mosques || []).find(x => String(x.id) === String(mqId));
  const mine = reglLinks(m).map(l => String(l.id));
  return (cur("users") || DB.users || []).filter(u => u && u.active === false &&
    (u.selfSignup === true || u.pending === true) &&
    (String(linkId) === "*"
      ? String(u.requestedRole || u.role || "student") === "student" &&
        (String(u.requestedMosqueId || "") === String(mqId) || mine.indexOf(String(u.regLinkId || "")) > -1)
      : String(u.regLinkId || "") === String(linkId)));
}
function reglStudentOf(u) {
  const id = String((u && u.idNo) || "").replace(/\D+/g, "");
  return id ? (DB.students || []).find(s => s && String(s.idNo || "") === id) || null : null;
}
function reglSplit(linkId, mqId) {
  const out = { new: [], prev: [], appr: [] };
  reglReqs(linkId, mqId).forEach(u => {
    const st = reglStudentOf(u);
    if (!st) out.new.push({ u });
    else if (String(st.mosqueId || "") === String(mqId)) out.prev.push({ u, st });
    else out.appr.push({ u, st });
  });
  return out;
}

window.reglCreate = function (mqId) {
  const inp = document.getElementById("reglName_" + mqId);
  const name = String((inp || {}).value || "").trim();
  if (name.length < 3) { showToast("اكتب اسمَ الرابط", "warn"); return; }
  const m = (DB.mosques || []).find(x => String(x.id) === String(mqId));
  if (!m) return;
  /* (٥٢٢) «أُنشئ الرابط» بعد قبول الخادم — وإن رُفض لا يبقى رابطٌ لم يُحفظ */
  const _had = Object.prototype.hasOwnProperty.call(m, "regLinks"), _prev = m.regLinks;
  m.regLinks = reglLinks(m).concat([{ id: "rl" + Date.now(), name, at: Date.now() }]);
  return Promise.resolve(persistSet("mosques", m)).then(ok => {
    if (ok === false) { if (_had) m.regLinks = _prev; else delete m.regLinks; mount(); return false; }
    showToast("أُنشئ الرابط «" + name + "»", "success");
    mount();
    return true;
  });
};
window.reglOpen = function (mqId, linkId, tab) {
  Object.assign(REGL, { open: String(linkId || ""), mq: String(mqId || ""), tab: tab || "new", sel: {}, rowC: {}, rowP: {}, cAll: "", pAll: "" });
  mount();
};
/* «أريد أزرار: طلاب جدد · مسجلين في المنشأة سابقاً · يحتاج إلى موافقة» أعلى
   الصفحة — بطاقاتُ صفحة الطلبات نفسُها بأعدادها، وكلٌّ يفتح تبويبَه */
function reglTopCards(m) {
  const id = String(m.id), sp = reglSplit("*", id);
  const T = [
    { k: "new",  t: "طلاب جدد", d: "يمكن إضافتهم مباشرة", icon: "check" },
    { k: "prev", t: "مسجلين في المنشأة سابقا", d: "النشط في نفس الحلقة يتخطى، والمتوقف يُفعّل مع التسجيل", icon: "building" },
    { k: "appr", t: "يحتاج إلى موافقة", d: "يجب ارسال طلب موافقة للطالب", icon: "user" }
  ];
  return `<div class="regl-tabs regl-top">${T.map(t => `<button type="button" class="regl-tab" onclick="window.reglOpen('${jsAttr(id)}','*','${t.k}')">
      <span class="regl-ti">${ic(t.icon, 22)}</span>
      <span class="regl-tt"><b>${esc(t.t)} (${toArabicDigits(sp[t.k].length)})</b><small>${esc(t.d)}</small></span>
      <span class="regl-radio"></span></button>`).join("")}</div>`;
}
window.reglTab = function (t) { REGL.tab = t; REGL.sel = {}; mount(); };
window.reglCol = function (k) { REGL.cols[k] = !REGL.cols[k]; mount(); };
window.reglSel = function (uid, on) { if (on) REGL.sel[uid] = 1; else delete REGL.sel[uid]; reglSyncBtns(); };
window.reglSelAll = function (on, ids) {
  REGL.sel = {};
  if (on) String(ids || "").split(",").filter(Boolean).forEach(i => { REGL.sel[i] = 1; });
  document.querySelectorAll(".regl-table tbody input.regl-ck").forEach(c => { c.checked = !!on; });
  reglSyncBtns();
};
function reglSyncBtns() {
  const n = Object.keys(REGL.sel).length;
  document.querySelectorAll(".regl-bulk").forEach(b => { b.disabled = !n; });
}
window.reglSetAll = function (k, v) {
  if (k === "c") { REGL.cAll = String(v || ""); REGL.rowC = {}; }
  else { REGL.pAll = String(v || ""); REGL.rowP = {}; }
  mount();
};
window.reglRow = function (k, uid, v) { (k === "c" ? REGL.rowC : REGL.rowP)[uid] = String(v || ""); };

/* الحلقةُ تُكتب في ملفّ الطالب بحقولها كلِّها — كما يكتبها blkApply */
function reglPutCircle(st, c) {
  st.circleId = String(c.id); st.circle = c.name || "—";
  stuTeacherFromCircle(st, c);   /* (٧٥٠) */
  if (c.mosqueId) {
    st.mosqueId = String(c.mosqueId);
    const mq = (DB.mosques || []).find(x => String(x.id) === String(c.mosqueId));
    if (mq) { st.mosque = mq.name || st.mosque; if (mq.complexId) st.complexId = String(mq.complexId); }
  }
}

/* طلاب جدد: يُعتمد الحساب ثمّ يُكمَّل ملفُّه بالحلقة والبرنامج وبياناتِ الرابط */
window.reglRegisterNew = function () {
  const sp = reglSplit(REGL.open, REGL.mq);
  const rows = sp.new.map(x => x.u);
  const ready = [], miss = [];
  rows.forEach(u => {
    const cid = REGL.rowC[u.id] || REGL.cAll || (u.regPick || {}).circleId;
    if (regCircleOf(cid, REGL.mq)) ready.push(u); else miss.push(u);
  });
  if (!ready.length) { showToast("اختر الحلقة للطلاب أوّلاً", "warn"); return; }
  const plan = {};
  ready.forEach(u => { const pk = u.regPick || {};
    plan[u.id] = { cid: REGL.rowC[u.id] || REGL.cAll || pk.circleId, pid: REGL.rowP[u.id] || REGL.pAll || pk.programId,
                   lid: pk.levelId || "", cat: pk.category || "" }; });
  /* يُعيَّن المسجدُ المطلوب للرابط قبل الاعتماد، فيُكتب انتماؤه بالطريق القائم */
  ready.forEach(u => { if (!u.requestedMosqueId) u.requestedMosqueId = REGL.mq; });
  /* (٦٠١) يُسجَّل في الحلقة مَن قَبِل الخادمُ اعتمادَه وحدَه — ولا يُعلن «سُجِّل» لغيره */
  return Promise.resolve(window.urqDecide("approved", ready.map(u => "self:" + u.id))).then(acc => {
    const okIds = new Set(Array.isArray(acc) ? acc : []);
    let done = 0;
    ready.forEach(u => {
      if (!okIds.has("self:" + u.id)) return;
      const st = (DB.students || []).find(s => s && ((u.uid && String(s.uid || "") === String(u.uid)) ||
                                                     (u.studentId && String(s.id) === String(u.studentId))));
      if (!st) return;
      const c = regCircleOf(plan[u.id].cid, REGL.mq);
      if (c) reglPutCircle(st, c);
      const pr = (programsForPick()).find(p => String(p.id) === String(plan[u.id].pid));
      if (pr) st.program = pr.name || st.program;
      /* المستوى الذي اختاره الطالبُ — إن كان من البرنامج المسجَّل فيه */
      const lv = pr && plan[u.id].lid && !/^sys_/.test(String(pr.id)) ? lvxOf(pr.id).find(x => String(x.id) === String(plan[u.id].lid)) : null;
      if (lv) { st.levelId = String(lv.id); st.level = lv.name || ""; }
      if (plan[u.id].cat && !st.category) st.category = plan[u.id].cat;
      if (u.notes && !st.notes) st.notes = u.notes;
      if (Array.isArray(u.regAnswers) && u.regAnswers.length && !st.regAnswers) st.regAnswers = u.regAnswers;
      st.enrollType = st.enrollType || "plan";
      if (u.idNo) st.idNo = String(u.idNo);
      ["nameEn", "birth", "whatsapp", "parentWhatsapp"].forEach(k => { if (u[k] && !st[k]) st[k] = u[k]; });
      if (u.parentWhatsapp && (!st.parent || st.parent === "—")) st.parent = u.parentWhatsapp;
      st.status = "نشط";
      persistSet("students", st);
      /* المستوى الذي سُجّل فيه منهجُه من أوّل يوم */
      if (lv) stuAdoptLevel(st);
      done++;
    });
    if (okIds.size < ready.length) { mount(); return false; }
    showToast("سُجِّل " + toArabicDigits(done) + " طالباً" + (miss.length ? " · " + toArabicDigits(miss.length) + " بلا حلقة لم يُسجَّلوا" : ""),
              miss.length ? "warn" : "success");
    mount();
    return true;
  });
};

/* المسجّلون سابقاً: يُربط حسابُ الطلب بملفّه القائم (studentId) ثمّ يُعتمد —
   وكلُّ إجراءٍ زرٌّ صريح: تفعيل · انضمامٌ إلى حلقة · نقلٌ إلى حلقة */
function reglPrevApply(kind, uids, cid) {
  const sp = reglSplit(REGL.open, REGL.mq);
  const c = cid ? regCircleOf(cid, REGL.mq) : null;
  if (kind !== "activate" && !c) { showToast("اختر الحلقة", "warn"); return; }
  let n = 0, skip = 0, refused = 0;
  /* (٦٠١) ملفُّ الطالب يُحفظ أوّلاً؛ المرفوضُ يعود كما كان (حلقتُه وحالُه) ولا يُعتمد
     حسابُه، ولا يُعلن «فُعّل/انضمّ/نُقل» إلا بعد قبول الخادم */
  const jobs = [];
  sp.prev.forEach(({ u, st }) => {
    if (uids.indexOf(String(u.id)) < 0) return;
    if (kind === "activate" && st.status !== "متوقف" && st.circleId) skip++;   /* النشطُ يتخطّى */
    const _snapS = JSON.parse(JSON.stringify(st));
    const _hadSid = Object.prototype.hasOwnProperty.call(u, "studentId"), _sid = u.studentId;
    u.studentId = String(st.id);
    if (kind !== "activate") reglPutCircle(st, c);
    st.status = "نشط";
    jobs.push(Promise.resolve(persistSet("students", st)).then(ok => {
      if (ok === false) {
        recRestore(st, _snapS);
        if (_hadSid) u.studentId = _sid; else delete u.studentId;
        refused++; return null;
      }
      n++;
      return "self:" + u.id;
    }));
  });
  return Promise.all(jobs).then(rs => {
    const ids = rs.filter(Boolean);
    return Promise.resolve(ids.length ? window.urqDecide("approved", ids) : []).then(acc => {
      const okN = Array.isArray(acc) ? acc.length : 0;
      if (refused || okN < ids.length) { mount(); return false; }
      closeModal();
      showToast((kind === "activate" ? "فُعّل " : kind === "join" ? "انضمّ " : "نُقل ") + toArabicDigits(n) + " طالباً" +
                (skip ? " · " + toArabicDigits(skip) + " نشطٌ في حلقته أصلاً" : ""), n ? "success" : "warn");
      mount();
      return true;
    });
  });
}
window.reglPrev = function (kind, uid) {
  const uids = uid ? [String(uid)] : Object.keys(REGL.sel);
  if (!uids.length) { showToast("حدّد طالباً أوّلاً", "warn"); return; }
  if (kind === "activate") { reglPrevApply("activate", uids, ""); return; }
  const cs = regCircles(REGL.mq);
  openModal(kind === "join" ? "الانضمام إلى حلقة جديدة" : "نقل إلى حلقة أخرى", toArabicDigits(uids.length) + " طالباً",
    `<div class="field full"><label>الحلقة</label>
      <select id="reglCircle"><option value="">— اختر —</option>
        ${cs.map(c => `<option value="${esc(String(c.id))}">${esc(c.name || "—")}</option>`).join("")}</select></div>`,
    `<button class="btn btn-primary" onclick="window.reglPrevGo('${kind}','${jsAttr(uids.join(","))}')">تنفيذ</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.reglPrevGo = function (kind, uids) {
  reglPrevApply(kind, String(uids || "").split(",").filter(Boolean), (document.getElementById("reglCircle") || {}).value || "");
};

/* يحتاج إلى موافقة: يُرسل إشعارٌ إلى حساب الطالب في منشأته — ولا يُنقل */
window.reglAsk = function () {
  const sp = reglSplit(REGL.open, REGL.mq);
  const m = (DB.mosques || []).find(x => String(x.id) === String(REGL.mq)) || {};
  /* (٥٨٠) يُحفظ الطلبُ أوّلاً، ولا يُبلَّغ صاحبُ الحساب ولا يُعلن «أُرسل» إلا بعد قبول الخادم */
  const jobs = [];
  sp.appr.forEach(({ u, st }) => {
    if (!REGL.sel[String(u.id)]) return;
    const acc = (DB.users || []).find(x => x && x !== u && x.active !== false &&
      ((x.studentId && String(x.studentId) === String(st.id)) || (st.uid && String(x.uid || "") === String(st.uid))));
    const had = Object.prototype.hasOwnProperty.call(u, "transferAsked"), prev = u.transferAsked;
    u.transferAsked = Date.now();
    jobs.push(Promise.resolve(persistSet("users", u)).then(ok => {
      if (ok === false) { if (had) u.transferAsked = prev; else delete u.transferAsked; return false; }
      try {
        if (acc)
          notifyUser(acc.id, "regTransfer", "طلبُ تسجيلٍ في «" + (m.name || "مسجد") + "» برقم هويتك — راجع إدارتك للموافقة.", "طلب موافقة");
      } catch (e) { softFail("reglAsk", e); }
      return true;
    }));
  });
  if (!jobs.length) { showToast("حدّد طالباً أوّلاً", "warn"); mount(); return; }
  return Promise.all(jobs).then(rs => {
    const n = rs.filter(x => x === true).length;
    if (rs.some(x => x === false)) { mount(); return false; }
    REGL.sel = {};
    showToast("أُرسل " + toArabicDigits(n) + " طلب", "success");
    mount();
    return true;
  });
};
window.reglReject = function (uid) {
  window.urqDecide("rejected", ["self:" + uid]);
};
window.reglShowData = function (on) { REGL.showData = !!on; mount(); };

function reglPage() {
  const m = (DB.mosques || []).find(x => String(x.id) === String(REGL.mq)) || {};
  const link = String(REGL.open) === "*" ? { id: "*", name: "كل طلبات التسجيل" }
    : reglLinks(m).find(l => String(l.id) === String(REGL.open));
  if (!link) { REGL.open = ""; return adminRegLinks(); }
  const sp = reglSplit(link.id, m.id);
  const cs = regCircles(m.id);
  const progs = programsForPick();
  const tabs = [
    { k: "new",  t: "طلاب جدد", d: "يمكن إضافتهم مباشرة", icon: "check" },
    { k: "prev", t: "مسجلين في المنشأة سابقا", d: "النشط في نفس الحلقة يتخطى، والمتوقف يُفعّل مع التسجيل", icon: "building" },
    { k: "appr", t: "يحتاج إلى موافقة", d: "يجب ارسال طلب موافقة للطالب", icon: "user" }
  ];
  const card = t => `<button type="button" class="regl-tab${REGL.tab === t.k ? " on" : ""}" onclick="window.reglTab('${t.k}')">
      <span class="regl-ti">${ic(t.icon, 22)}</span>
      <span class="regl-tt"><b>${esc(t.t)} (${toArabicDigits(sp[t.k].length)})</b><small>${esc(t.d)}</small></span>
      <span class="regl-radio">${REGL.tab === t.k ? ic("check", 13) : ""}</span></button>`;
  const ids = sp[REGL.tab].map(x => String(x.u.id)).join(",");
  const allCk = `<input type="checkbox" class="regl-ckall" onchange="window.reglSelAll(this.checked,'${jsAttr(ids)}')">`;
  const trash = uid => `<button type="button" class="regl-del" title="رفض الطلب" onclick="window.reglReject('${jsAttr(uid)}')">${ic("trash", 16)}</button>`;
  const empty = n => `<tr><td colspan="${n}" class="regl-empty">${ic("doc", 34)}<div>لا توجد بيانات</div></td></tr>`;
  let body = "";

  if (REGL.tab === "new") {
    const on = [];
    /* «شيل دول»: رُفع شريطُ أزرار الأعمدة الإضافية — والجدولُ بأعمدته الأساسية */
    body = `<div class="pt-wrap"><div class="pt-scroll"><table class="ptable regl-table">
      <thead><tr><th>الطلاب (${toArabicDigits(sp.new.length)}/${toArabicDigits(sp.new.length)})</th><th>اسم المستخدم</th>
        ${on.map(c => `<th>${esc(c.h)}</th>`).join("")}
        <th><select class="regl-hsel" onchange="window.reglSetAll('c', this.value)"><option value="">إختر حلقة للجميع</option>
          ${cs.map(c => `<option value="${esc(String(c.id))}"${REGL.cAll === String(c.id) ? " selected" : ""}>${esc(c.name || "—")}</option>`).join("")}</select></th>
        <th><select class="regl-hsel" onchange="window.reglSetAll('p', this.value)"><option value="">إختر برنامج للجميع</option>
          ${progs.map(p => `<option value="${esc(String(p.id))}"${REGL.pAll === String(p.id) ? " selected" : ""}>${esc(p.name || "—")}</option>`).join("")}</select></th>
      </tr></thead>
      <tbody>${sp.new.length ? sp.new.map(({ u }) => {
        /* ما اختاره الطالبُ في الرابط (regPick) يُعرض مبدئياً — والمديرُ يغيّره */
        const pk = u.regPick || {};
        const uc = REGL.rowC[u.id] || REGL.cAll || pk.circleId || "", up = REGL.rowP[u.id] || REGL.pAll || pk.programId || "";
        return `<tr><td class="pt-name">${trash(u.id)} ${esc(u.name || "—")}</td>
          <td dir="ltr">${esc(u.idNo || "—")}</td>
          ${on.map(c => `<td>${esc(u[c.k] || "—")}</td>`).join("")}
          <td><select class="regl-rsel" onchange="window.reglRow('c','${jsAttr(u.id)}',this.value)"><option value="">إختر الحلقة</option>
            ${cs.map(c => `<option value="${esc(String(c.id))}"${String(uc) === String(c.id) ? " selected" : ""}>${esc(c.name || "—")}</option>`).join("")}</select></td>
          <td><select class="regl-rsel" onchange="window.reglRow('p','${jsAttr(u.id)}',this.value)"><option value="">إختر البرنامج</option>
            ${progs.map(p => `<option value="${esc(String(p.id))}"${String(up) === String(p.id) ? " selected" : ""}>${esc(p.name || "—")}</option>`).join("")}</select></td></tr>`;
      }).join("") : empty(4 + on.length)}</tbody></table></div></div>
    <button type="button" class="btn btn-primary regl-go" onclick="window.reglRegisterNew()"${sp.new.length ? "" : " disabled"}>تسجيل الطلاب</button>`;
  } else if (REGL.tab === "prev") {
    body = `<div class="regl-acts">
        <button type="button" class="regl-b b-join regl-bulk" disabled onclick="window.reglPrev('join')">الانضمام إلى حلقة جديدة</button>
        <button type="button" class="regl-b b-move regl-bulk" disabled onclick="window.reglPrev('move')">نقل إلى حلقة أخرى</button></div>
    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable regl-table">
      <thead><tr><th class="regl-ckh">${allCk}</th><th>اسم الطالب</th><th>اسم المستخدم</th><th>إجراءات</th></tr></thead>
      <tbody>${sp.prev.length ? sp.prev.map(({ u, st }) => `<tr>
          <td><input type="checkbox" class="regl-ck" onchange="window.reglSel('${jsAttr(u.id)}', this.checked)"></td>
          <td class="pt-name">${trash(u.id)} ${esc(st.name || u.name || "—")}</td>
          <td dir="ltr">${esc(u.idNo || "—")}</td>
          <td><div class="regl-acts">
            <button type="button" class="regl-b b-join" onclick="window.reglPrev('join','${jsAttr(u.id)}')">الانضمام إلى حلقة جديدة</button>
            <button type="button" class="regl-b b-act" onclick="window.reglPrev('activate','${jsAttr(u.id)}')">تفعيل لحلقة سابقة</button>
            <button type="button" class="regl-b b-move" onclick="window.reglPrev('move','${jsAttr(u.id)}')">نقل إلى حلقة أخرى</button></div></td>
        </tr>`).join("") : empty(4)}</tbody></table></div></div>`;
  } else {
    const lvName = st => st.level || "—";
    body = `${noteCard("سيتم إرسال طلبات للطلاب المحددين")}
      <label class="regl-sw"><span>عرض البيانات الموجودة في رابط التسجيل</span>
        <input type="checkbox"${REGL.showData ? " checked" : ""} onchange="window.reglShowData(this.checked)"><i></i></label>
    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable regl-table">
      <thead><tr><th class="regl-ckh">${allCk}</th><th>الطلاب (${toArabicDigits(sp.appr.length)}/${toArabicDigits(sp.appr.length)})</th><th>اسم المستخدم</th>
        ${REGL.showData ? "<th>الجوال</th><th>الجنسية</th>" : ""}<th>اسم الحلقة</th><th>اسم البرنامج</th><th>اسم المستوى</th></tr></thead>
      <tbody>${sp.appr.length ? sp.appr.map(({ u, st }) => `<tr>
          <td><input type="checkbox" class="regl-ck" onchange="window.reglSel('${jsAttr(u.id)}', this.checked)"></td>
          <td class="pt-name">${esc(st.name || u.name || "—")}${u.transferAsked ? ` <small class="regl-sent">أُرسل الطلب</small>` : ""}</td>
          <td dir="ltr">${esc(u.idNo || "—")}</td>
          ${REGL.showData ? `<td dir="ltr">${esc(u.phone || "—")}</td><td>${esc(u.nationality || "—")}</td>` : ""}
          <td>${esc(st.circle || "—")}</td><td>${esc(st.program || "—")}</td><td>${esc(lvName(st))}</td></tr>`).join("")
        : empty(REGL.showData ? 8 : 6)}</tbody></table></div></div>
    <button type="button" class="btn btn-primary regl-go regl-bulk" disabled onclick="window.reglAsk()">إرسال الطلبات</button>`;
  }

  return `<div class="page reg-page regl-page">
    <div class="regl-head"><button type="button" class="regl-back" onclick="window.reglOpen('','')">${ic("arrowRight", 20)}</button>
      <h2>${link.id === "*" ? "طلبات التسجيل" + (m.name ? " — " + esc(m.name) : "") : "اسم الرابط : " + esc(link.name)}</h2></div>
    <div class="regl-tabs">${tabs.map(card).join("")}</div>
    ${body}
  </div>`;
}

/* =========================================================================
   «إضافة رابط جديد» — مُنشئُ رابط التسجيل
   -------------------------------------------------------------------------
   «عايز كل التفاصيل دي في روابط تسجيل الطلاب»: أجزاءٌ تُطوى وتُفتح، في كلٍّ
   عناصرُ تُشغَّل وتُطفأ وتُرتَّب بالسحب والإفلات:
     معلومات تعريفية · البيانات الأساسية (بنصٍّ ظاهرٍ مخصَّص) · البيانات
     التفصيلية · اختيار من قائمة · الاختيارات الإضافية · الأسئلة الإضافية
   ثمّ «النص بعد إرسال طلب التسجيل» و«اسم الرابط (لا يظهر للمستخدمين)».

   يُحفظ الرابطُ في سجلّ المسجد (mosques.regLinks) كما كان، وتُنشر نسختُه
   العلنيّة — بلا شيءٍ خاصّ — في publicIndex/mosques تحت links.<id> بدمجٍ
   لا يمسّ قائمةَ المساجد، فتقرؤها صفحةُ التسجيل لمن لا حسابَ له.
   ========================================================================= */
const RLB_SECS = [
  { k: "intro", h: "معلومات تعريفية", note: "(يمكنك تخصيص النص الذي سيظهر للمستخدم مثل \"اسم المركز\" بدلاً من \"اسم المنشأة\")",
    items: [{ k: "title", h: "عنوان الرابط", text: 1 }, { k: "welcome", h: "النص الترحيبي", text: 2 },
            { k: "facility", h: "اسم وشعار المنشأة التعليمية" }, { k: "extLink", h: "رابط خارجي", text: 1, url: 1 },
            { k: "ad", h: "الإعلان", text: 2 }] },
  { k: "basic", h: "البيانات الأساسية", fixed: 1,
    items: [{ k: "username", h: "اسم المستخدم" }, { k: "name", h: "اسم الطالب" }] },
  { k: "detail", h: "البيانات التفصيلية",
    items: [{ k: "whatsapp", h: "رقم الواتس" }, { k: "parentWhatsapp", h: "واتس ولي الأمر" },
            { k: "email", h: "البريد الألكتروني" }, { k: "nameEn", h: "الاسم باللغة الإنجليزية" }, { k: "notes", h: "ملحوظات" }] },
  { k: "lists", h: "اختيار من قائمة",
    items: [{ k: "gender", h: "الجنس" }, { k: "nationality", h: "الجنسية" }, { k: "birth", h: "تاريخ الميلاد" }] },
  { k: "extra", h: "الاختيارات الإضافية",
    items: [{ k: "circle", h: "الحلقة" }, { k: "program", h: "البرنامج" }, { k: "level", h: "المستوى" }, { k: "category", h: "تصنيف الطلاب" }] }
];
function rlbBlank() {
  const c = { name: "", doneText: "", questions: [] };
  RLB_SECS.forEach(s => { c[s.k] = s.items.map(it => ({ k: it.k, on: !!s.fixed, text: "", url: "", label: "" })); });
  return c;
}
/* إعدادٌ محفوظٌ يُكمَّل بما استجدّ من عناصر — ولا يُسقط ترتيبَه */
function rlbNorm(cfg) {
  const c = Object.assign(rlbBlank(), JSON.parse(JSON.stringify(cfg || {})));
  RLB_SECS.forEach(s => {
    const have = (Array.isArray(c[s.k]) ? c[s.k] : []).filter(x => s.items.some(it => it.k === x.k));
    s.items.forEach(it => { if (!have.some(x => x.k === it.k)) have.push({ k: it.k, on: !!s.fixed, text: "", url: "", label: "" }); });
    c[s.k] = have;
  });
  if (!Array.isArray(c.questions)) c.questions = [];
  return c;
}
const RLB = { mq: "", id: "", cfg: null, open: { intro: 1 } };

window.rlbStart = function (mqId, linkId) {
  const m = (DB.mosques || []).find(x => String(x.id) === String(mqId)) || {};
  const l = linkId ? reglLinks(m).find(x => String(x.id) === String(linkId)) : null;
  Object.assign(RLB, { mq: String(mqId || ""), id: l ? String(l.id) : "", cfg: rlbNorm(l || {}), open: { intro: 1 } });
  mount();
};
window.rlbBack = function () { RLB.cfg = null; mount(); };
/* ما في الحقول يُقرأ إلى الحالة قبل كلّ إعادة رسم */
function rlbRead() {
  const c = RLB.cfg; if (!c) return;
  document.querySelectorAll("[data-rlb]").forEach(el => {
    const [sec, i, f] = el.dataset.rlb.split(".");
    if (sec === "q") { const q = c.questions[Number(i)]; if (q) q[f] = el.type === "checkbox" ? el.checked : el.value; return; }
    if (sec === "top") { c[f] = el.value; return; }
    const it = (c[sec] || [])[Number(i)]; if (!it) return;
    it[f] = el.type === "checkbox" ? el.checked : el.value;
  });
}
window.rlbTog = function (sec, i, on) { rlbRead(); const it = RLB.cfg[sec][i]; if (it) it.on = !!on; mount(); };
window.rlbSec = function (k) { rlbRead(); RLB.open[k] = !RLB.open[k]; mount(); };
window.rlbAddQ = function () { rlbRead(); RLB.cfg.questions.push({ id: "q" + Date.now(), text: "", required: false }); RLB.open.questions = 1; mount(); };
window.rlbDelQ = function (i) { rlbRead(); RLB.cfg.questions.splice(i, 1); mount(); };

/* السحبُ والإفلات داخل الجزء الواحد */
let RLB_DRAG = null;
window.rlbDragStart = function (e, sec, i) { RLB_DRAG = { sec, i }; try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", sec + "." + i); } catch (x) { softFail("rlbDragStart", x); } };
window.rlbDragOver = function (e, sec) { if (RLB_DRAG && RLB_DRAG.sec === sec) { e.preventDefault(); } };
window.rlbDrop = function (e, sec, to) {
  e.preventDefault();
  if (!RLB_DRAG || RLB_DRAG.sec !== sec) return;
  rlbMove(sec, RLB_DRAG.i, to); RLB_DRAG = null;
};
function rlbMove(sec, from, to) {
  rlbRead();
  const arr = sec === "q" ? RLB.cfg.questions : RLB.cfg[sec];
  if (!arr || from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return;
  const [x] = arr.splice(from, 1); arr.splice(to, 0, x);
  mount();
}
window.rlbMove = rlbMove;

/* النسخةُ العلنيّة: ما تحتاجه صفحةُ التسجيل وحدَه — والقوائمُ المطلوبةُ فقط */
function rlbPublic(m, l) {
  const on = (sec, k) => (l[sec] || []).some(x => x.k === k && x.on);
  const pub = { mosque: String(m.name || ""), mosqueId: String(m.id),
    intro: l.intro, basic: l.basic, detail: l.detail, lists: l.lists, extra: l.extra,
    questions: (l.questions || []).filter(q => String(q.text || "").trim()), doneText: l.doneText || "", ts: Date.now() };
  const ch = {};
  if (on("extra", "circle")) ch.circles = regCircles(m.id).map(c => ({ id: String(c.id), name: c.name || "" }));
  if (on("extra", "program") || on("extra", "level")) {
    ch.programs = (programsForPick()).map(p => ({
      id: String(p.id), name: p.name || "",
      levels: on("extra", "level") && !/^sys_/.test(String(p.id)) ? lvxOf(p.id).map(x => ({ id: String(x.id), name: x.name || "" })) : [] }));
  }
  pub.choices = ch;
  return pub;
}
function rlbPublish(m, l) {
  try {
    const db = FDB();
    if (!db) return Promise.resolve(false);
    const links = {}; links[String(l.id)] = rlbPublic(m, l);
    /* دمجٌ في links وحدَها: قائمةُ المساجد (items) لا تُمسّ */
    return db.collection("publicIndex").doc("mosques").set({ links }, { merge: true }).then(() => true).catch(() => false);
  } catch (e) { return Promise.resolve(false); }
}
window.rlbPublish = rlbPublish;

window.rlbSave = function () {
  rlbRead();
  const c = RLB.cfg;
  if (!String(c.doneText || "").trim()) { showToast("اكتب النصَّ الذي يظهر بعد إرسال طلب التسجيل", "warn"); return; }
  if (String(c.name || "").trim().length < 3) { showToast("اكتب اسمَ الرابط", "warn"); return; }
  const m = (DB.mosques || []).find(x => String(x.id) === String(RLB.mq));
  if (!m) return;
  const links = reglLinks(m).slice();
  const rec = Object.assign({}, c, { id: RLB.id || "rl" + Date.now(), name: String(c.name).trim(),
    at: RLB.id ? ((links.find(x => String(x.id) === RLB.id) || {}).at || Date.now()) : Date.now() });
  const i = links.findIndex(x => String(x.id) === String(rec.id));
  if (i > -1) links[i] = rec; else links.push(rec);
  /* (٧٢٩) «أُنشئ/حُدِّث» والنشرُ لصفحة التسجيل بعد قبول الخادم — وإن رُفض عادت روابطُ المسجد كما كانت */
  const _hadL = Object.prototype.hasOwnProperty.call(m, "regLinks"), _oldL = m.regLinks;
  m.regLinks = links;
  return saveOrUndo("mosques", m, () => { if (_hadL) m.regLinks = _oldL; else delete m.regLinks; }).then(ok => {
    if (!ok) return false;
    rlbPublish(m, rec).then(ok2 => { if (ok2 === false) showToast("حُفظ الرابط — وتعذّر نشرُ إعداده لصفحة التسجيل الآن", "warn"); });
    showToast((RLB.id ? "حُدِّث" : "أُنشئ") + " الرابط «" + rec.name + "»", "success");
    RLB.cfg = null;
    mount();
    return true;
  });
};

function rlbPage() {
  const c = RLB.cfg;
  const sw = (sec, i, on) => `<label class="rlb-sw"><input type="checkbox"${on ? " checked" : ""} onchange="window.rlbTog('${sec}',${i},this.checked)"><i></i></label>`;
  const grip = `<span class="rlb-grip" title="اسحب لإعادة الترتيب">⋮⋮</span>`;
  const dnd = (sec, i) => `draggable="true" ondragstart="window.rlbDragStart(event,'${sec}',${i})" ondragover="window.rlbDragOver(event,'${sec}')" ondrop="window.rlbDrop(event,'${sec}',${i})"`;
  const sec = s => {
    const open = !!RLB.open[s.k];
    const rows = c[s.k].map((it, i) => {
      const def = s.items.find(x => x.k === it.k) || {};
      if (s.fixed) return `<div class="rlb-row rlb-basic" ${dnd(s.k, i)}>${grip}
          <span class="rlb-l">${esc(def.h)}</span><span class="rlb-arrow">⟸</span>
          <div class="rlb-cust"><label>تخصيص النص الظاهر</label>
            <input data-rlb="${s.k}.${i}.label" value="${esc(it.label || "")}" placeholder="${esc(def.h)}"></div></div>`;
      return `<div class="rlb-row${it.on ? " on" : ""}" ${dnd(s.k, i)}>
          <div class="rlb-rh">${grip}<span class="rlb-l">${esc(def.h)}</span>${sw(s.k, i, it.on)}</div>
          ${it.on && def.text ? `<div class="rlb-more">
            ${def.url ? `<input data-rlb="${s.k}.${i}.url" dir="ltr" value="${esc(it.url || "")}" placeholder="https://…">` : ""}
            ${def.text === 2 ? `<textarea data-rlb="${s.k}.${i}.text" rows="3" placeholder="${esc(def.h)}">${esc(it.text || "")}</textarea>`
              : `<input data-rlb="${s.k}.${i}.text" value="${esc(it.text || "")}" placeholder="${esc(def.url ? "نصّ الرابط" : def.h)}">`}</div>` : ""}
          ${it.on && s.k === "intro" && it.k === "facility" ? `<div class="rlb-more"><small class="muted">يظهر اسمُ المسجد وشعارُ النظام أعلى صفحة التسجيل</small></div>` : ""}
        </div>`;
    }).join("");
    return `<section class="rlb-sec${open ? " open" : ""}">
      <button type="button" class="rlb-sh" onclick="window.rlbSec('${s.k}')"><b>${esc(s.h)}</b>${BDD_CHEV}</button>
      ${open ? `${s.note ? `<p class="rlb-note">${esc(s.note)}</p>` : ""}<div class="rlb-rows">${rows}</div>` : ""}
    </section>`;
  };
  const qOpen = !!RLB.open.questions;
  const qs = `<section class="rlb-sec${qOpen ? " open" : ""}">
      <button type="button" class="rlb-sh" onclick="window.rlbSec('questions')"><b>الأسئلة الاضافية</b>${BDD_CHEV}</button>
      ${qOpen ? `<div class="rlb-rows">${c.questions.map((q, i) => `<div class="rlb-row on" ${dnd("q", i)}>
          <div class="rlb-rh">${grip}<input class="rlb-q" data-rlb="q.${i}.text" value="${esc(q.text || "")}" placeholder="نصّ السؤال">
            <label class="rlb-req"><input type="checkbox" data-rlb="q.${i}.required"${q.required ? " checked" : ""}> مطلوب</label>
            <button type="button" class="regl-del" title="حذف السؤال" onclick="window.rlbDelQ(${i})">${ic("trash", 16)}</button></div></div>`).join("")}
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.rlbAddQ()">${ic("plus", 15)} إضافة سؤال</button></div>` : ""}
    </section>`;
  return `<div class="page reg-page rlb-page">
    <div class="regl-head"><button type="button" class="regl-back" onclick="window.rlbBack()">${ic("arrowRight", 20)}</button>
      <h2>${RLB.id ? "تعديل الرابط" : "إضافة رابط جديد"}</h2></div>
    ${noteCard("يمكنك إعادة ترتيب العناصر بالسحب والإفلات داخل كل جزء")}
    ${RLB_SECS.map(sec).join("")}
    ${qs}
    <div class="rlb-final">
      <label>النص بعد إرسال طلب التسجيل <span class="req">*</span></label>
      <textarea data-rlb="top.0.doneText" rows="4">${esc(c.doneText || "")}</textarea>
      <label>اسم الرابط (لن يظهر للمستخدمين) <span class="req">*</span></label>
      <input data-rlb="top.0.name" value="${esc(c.name || "")}">
      <div class="rlb-btns">
        <button type="button" class="btn btn-primary" onclick="window.rlbSave()">${RLB.id ? "حفظ الرابط" : "إنشاء الرابط"}</button>
        <button type="button" class="btn btn-ghost" onclick="window.rlbBack()">رجوع</button>
      </div>
    </div>
  </div>`;
}

window.regCopy = function (url) {
  const done = () => showToast("نُسخ الرابط", "success");
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done).catch(() => msgCopyFallback(url, done));
  else msgCopyFallback(url, done);
};

function adminSoon() {
  const key = subParam("p");
  if (key === "exams-home")   return adminExamsHome();
  if (key === "exams-record") return adminExamsRecord();
  if (key === "exams-sheet")  return adminExamsSheet();
  if (key === "exams-log")    return adminExamsLog();
  if (key === "exams-rewards")  return adminExamsRewards();
  if (key === "exams-settings") return adminExamsSettings();
  if (key === "move-students")  return adminMoveStudents();
  if (key === "bulk-levels")    return adminBulkLevels();
  if (key === "bulk-move")      return adminBulkMove();
  if (key === "bulk-plans")     return adminBulkPlans();
  if (key === "bulk-movelevel") return adminBulkMoveLevel();
  if (key === "move-circles")   return adminMoveCircles();
  if (key === "move-requests")  return adminUserRequests();
  if (key === "duty-approvals") return adminDutyApprovals();
  /* أبوابُ «القبول والتسجيل» عند مدير المسجد */
  /* والحارسُ هنا لا في القائمة: إخفاءُ البند لا يمنع كتابةَ العنوان */
  if (/^reg-(multi|excel|links)$/.test(key)) {
    const rr = meUser().role || "";
    if (!(rr === "admin" || rr === "owner" || isMgrRole(rr))) return financeDenied("القبول والتسجيل");
  }
  if (key === "reg-multi")      return adminRegMulti();
  if (key === "reg-excel")      return adminRegExcel();
  if (key === "reg-links")      return adminRegLinks();
  if (key === "duty-home")      return adminDutyHome();
  if (key === "duty-settings") {
    const rr = meUser().role || "";
    if (!(rr === "admin" || rr === "owner" || isMgrRole(rr))) return financeDenied("إعدادات الدوام");
    return adminDutySettings();
  }
  if (key === "duty-report")    return adminDutyReport();
  if (key === "duty-staff")     return adminStaffReport();
  if (key === "duty-staff-one") return adminStaffOne();

  /* شاشات بُنيت ولم تُسجَّل هنا، فكان الموزّع يقع على «المحتوى لم يُبنَ بعد»
     وهي مبنيّة كاملة — الباب موجود في القائمة والغرفة قائمة ولا صلة بينهما. */
  if (key === "admissions")   return adminAdmissions();
  if (key === "library")      return planLibrary();
  /* الشاشات المالية لا تُفتح بالعنوان المباشر: إخفاء البند من القائمة
     تنظيمٌ، والحارس هنا هو المنع. */
  if (key === "points")       return canSeeMotivation() ? adminPoints() : financeDenied("النقاط والتحفيز");
  if (key === "payroll")      return canSeeFinance() ? adminPayroll() : financeDenied("مسيّرات الرواتب");
  if (key === "proc-edu")     return adminProcEdu();
  if (key === "proc-adm")     return adminProcAdm();
  if (key === "proc-report")  return adminProcReport();
  if (key === "audit")        return adminAudit();
  if (key === "outbox")       return adminOutbox();
  /* المحادثاتُ في واجهة الإدارة تمرّ بالموزّع: شاشاتُها ملفّاتٌ مستقلّة
     (SHELL_MODE)، فكان go("messages") يبحث عن messages.html فلا يجده
     ويقول «لم يُعثر على شاشة». ولا ملفَّ جديداً: soon.html هي البابُ. */
  if (key === "messages")     return teacherMessages();
  if (key === "chat")         return teacherChat();

  const title = SOON_TITLES[key] || "صفحة جديدة";
  setDocTitle(title);
  return `<div class="page">${pageHead(title, "")}
    <div class="soon-card">
      <h4>${esc(title)}</h4>
      <p>الاسم مضبوط في القائمة، والمحتوى لم يُبنَ بعد.<br>
         حدِّد ما تريده داخل هذه الصفحة وسنبنيها.</p>
    </div></div>`;
}


/* ---- الإحصائيات ---- */



/* =========================================================================
   الإحصائية الشاملة — 23 قسماً قابلاً للاختيار والطي
   ========================================================================= */
const STAT_DEFS = [
  { k: "general",   h: "إحصائية الإنجازات العامة" },
  { k: "enrolled",  h: "الطلاب المسجلين" },
  { k: "facAchieve",h: "إنجازات المنشـآت" },
  { k: "attendance",h: "إحصائية الحضور" },
  { k: "risk",      h: "الطلاب الأكثر غياباً وتعثراً" },
  { k: "exams",     h: "إحصائية الاختبارات" },
  { k: "points",    h: "إحصائية النقاط" },
  { k: "store",     h: "إحصائية المتجر و الجوائز" },
  { k: "byNat",     h: "الطلاب حسب الجنسيات" },
  { k: "byProgram", h: "الطلاب حسب البرامج التعليمية" },
  { k: "byAge",     h: "الطلاب حسب الفئة العمرية" },
  { k: "faces",     h: "حساب الأوجه المنجزة" },
  { k: "byTime",    h: "إحصائية حسب الأوقات" },
  { k: "byCircle",  h: "إحصائية حسب أنواع الحلقات" },
  { k: "byGender",  h: "الطلاب حسب الجنس" },
  { k: "byFacType", h: "إحصائية حسب أنواع المنشآت التعليمية" },
  { k: "byFacCat",  h: "الإحصائيات حسب تصنيف المنشآت" },
  { k: "dayRev",    h: "رصد يومي لأوجه المراجعة" },
  { k: "dayHifz",   h: "رصد يومي لأوجه الحفظ" },
  { k: "dayAtt",    h: "رصد يومي للحضور" },
  { k: "dayAch",    h: "رصد يومي لمؤشر الإنجاز" },
  { k: "dayFac",    h: "رصد يومي لعدد المنشآت التعليمية" },
  { k: "dayCircles",h: "رصد يومي لعدد الحلقات القرآنية" }
];

/* أقسام إحصائيات المنشآت — نفس مكوّنات الإحصائية الشاملة */
/* أقسام إحصائية المنشآت: بيانات المنشآت وحدها.
   نُقلت منها أقسامٌ تخصّ الحلقات والطلاب (الأوقات · أنواع الحلقات ·
   الأوجه المنجزة · الحضور العام · الرصد اليومي للحضور والإنجاز والحلقات)
   وهي قائمة في «الإحصائية الشاملة» و«إحصائية الحلقات». */
const STAT_FAC_DEFS = [
  { k: "facGeneral",  h: "إحصائية الإنجازات العامة" },
  { k: "facRegister", h: "المنشآت المسجلة" },
  { k: "facAchieve",  h: "إنجازات المنشـآت" },
  { k: "facCircles",  h: "الحلقات حسب المنشأة" },
  { k: "facStudents", h: "الطلاب حسب المنشأة" },
  { k: "facTeachers", h: "المعلمون حسب المنشأة" },
  { k: "facAttend",   h: "الحضور حسب المنشأة" },
  { k: "byFacType",   h: "إحصائية حسب أنواع المنشآت التعليمية" },
  { k: "byFacCat",    h: "الإحصائيات حسب تصنيف المنشآت" },
  { k: "facPlan",     h: "نسب إنجاز الخطط حسب المنشأة" },
  { k: "dayFac",      h: "رصد يومي لعدد المنشآت التعليمية" }
];

/* أدوات مساعدة لأقسام المنشآت */
/* حسابُ مسجد: نطاقُه مسجدٌ أو مساجد، وليس مديرَ مجمّعٍ ولا مديرَ النظام — بالشرط نفسِه الذي
   يمنع في facilityFilter توسيعَ رؤيته إلى المجمّع. تقاريرُه وإحصائيّاتُه لمسجده وحدَه: كان
   المجمّعُ يظهر في «إختر المنشأة» وفي إحصائيّات المنشآت (طلبُ العميل: «اخفاء أيّ تقرير لا يخصّ المسجد») */
function mqOnlyUser() {
  try {
    const sc = userScopeOf();
    if (!sc || sc.deny) return false;
    const mqs = (sc.mosqueIds && sc.mosqueIds.length) ? sc.mosqueIds : (sc.mosqueId ? [sc.mosqueId] : []);
    const r = meUser().role || "";
    return mqs.length > 0 && !isComplexMgr(r) && !isTopAdmin();
  } catch (e) { console.warn("mqOnlyUser:", e); return false; }
}
/* مجمّعاتُ التقارير والإحصائيّات: لا شيء لحساب المسجد */
function repComplexes() { return mqOnlyUser() ? [] : cur("complexes"); }

function facScope() {
  const cx = repComplexes(), mq = cur("mosques"), ci = cur("circles"), st = cur("students");
  return [].concat(cx, mq).map(f => {
    const cs = ci.filter(c => String(c.mosqueId) === String(f.id) || String(c.complexId) === String(f.id));
    const ids = cs.map(c => String(c.id));
    return { f, circles: cs, ids, students: st.filter(x => ids.indexOf(String(x.circleId)) > -1) };
  });
}
function sBarsH(pairs, tone) {
  const max = Math.max(1, ...pairs.map(p => p[1]));
  if (!pairs.length) return `<div class="s-empty"><span>لا توجد بيانات</span></div>`;
  return `<div class="s-hbars">${pairs.map(([l, v]) =>
    `<div class="s-hbar"><span class="s-hbar-l">${esc(l)}</span>
      <span class="s-hbar-t"><i style="width:${Math.round(v * 100 / max)}%;background:${tone || "#50c3c7"}"></i></span>
      <span class="s-hbar-v">${v}</span></div>`).join("")}</div>`;
}

/* أقسام إحصائيات الحلقات */
/* أقسام إحصائية الحلقات: ما يتجمّع بالحلقة أو يصف الحلقات وحده.
   نُقلت منها أقسام الطلاب (الجنسيات · البرامج · الفئة العمرية · الجنس ·
   المسجلين) وأقسام أنظمة أخرى (الاختبارات · النقاط · المتجر) والأقسام
   العامة (الحضور · الأوجه المنجزة · الرصد اليومي للحفظ والمراجعة
   والحضور والإنجاز) — وكلها قائمة في «الإحصائية الشاملة». */
const STAT_CIR_DEFS = [
  { k: "cirGeneral",  h: "إحصائية الإنجازات العامة" },
  { k: "cirAchieve",  h: "إنجازات الحلقات" },
  { k: "cirAttend",   h: "الحضور حسب الحلقة" },
  { k: "byTime",      h: "إحصائية حسب الأوقات" },
  { k: "byCircle",    h: "إحصائية حسب أنواع الحلقات" },
  { k: "cirStudents", h: "الطلاب حسب الحلقة" },
  { k: "cirPlan",     h: "نسب إنجاز الخطط حسب الحلقة" },
  { k: "dayCircles",  h: "رصد يومي لعدد الحلقات القرآنية" }
];

const STAT_STATE = { off: {}, closed: {}, hidFac: {}, hidCir: {} };

window.statToggle = function (k) { STAT_STATE.closed[k] = !STAT_STATE.closed[k]; mount(); };
window.statRemove = function (k) { STAT_STATE.off[k] = true; mount(); };
window.statAddAll = function () { STAT_STATE.off = {}; mount(); };
window.statHideFac = function (id) { STAT_STATE.hidFac[id] = true; mount(); };
window.statHideCir = function (id) { STAT_STATE.hidCir[id] = true; mount(); };

/* ---- خريطة العالم والأعلام ---- */
const NAT_ISO = {
  "المملكة العربية السعودية":"sa","السعودية":"sa","اليمن":"ye","سوريا":"sy","سورية":"sy",
  "مصر":"eg","السودان":"sd","الأردن":"jo","الاردن":"jo","فلسطين":"ps","الكويت":"kw",
  "الإمارات":"ae","الامارات":"ae","قطر":"qa","البحرين":"bh","عمان":"om","سلطنة عمان":"om",
  "العراق":"iq","لبنان":"lb","ليبيا":"ly","المغرب":"ma","الجزائر":"dz","تونس":"tn",
  "موريتانيا":"mr","الصومال":"so","جيبوتي":"dj","جزر القمر":"km","تشاد":"td","النيجر":"ne",
  "مالي":"ml","نيجيريا":"ng","إثيوبيا":"et","اريتريا":"er","تركيا":"tr","إيران":"ir",
  "أفغانستان":"af","باكستان":"pk","الهند":"in","بنغلاديش":"bd","إندونيسيا":"id",
  "ماليزيا":"my","الفلبين":"ph","بورما":"mm","تركمانستان":"tm","أوزبكستان":"uz"
};
/* أسماء الدول بالعربية حسب رمز ISO — للتلميح على الخريطة */
const ISO_AR = {
  sa:"المملكة العربية السعودية", ye:"اليمن", sy:"سوريا", eg:"مصر", sd:"السودان",
  jo:"الأردن", ps:"فلسطين", kw:"الكويت", ae:"الإمارات", qa:"قطر", bh:"البحرين",
  om:"عُمان", iq:"العراق", lb:"لبنان", ly:"ليبيا", ma:"المغرب", dz:"الجزائر",
  tn:"تونس", mr:"موريتانيا", so:"الصومال", dj:"جيبوتي", km:"جزر القمر",
  td:"تشاد", ne:"النيجر", ml:"مالي", ng:"نيجيريا", et:"إثيوبيا", er:"إريتريا",
  tr:"تركيا", ir:"إيران", af:"أفغانستان", pk:"باكستان", in:"الهند",
  bd:"بنغلاديش", id:"إندونيسيا", my:"ماليزيا", ph:"الفلبين", mm:"ميانمار",
  us:"الولايات المتحدة", gb:"بريطانيا", fr:"فرنسا", de:"ألمانيا", it:"إيطاليا",
  es:"إسبانيا", ru:"روسيا", cn:"الصين", jp:"اليابان", kr:"كوريا الجنوبية",
  br:"البرازيل", ca:"كندا", au:"أستراليا", za:"جنوب أفريقيا", ke:"كينيا",
  tz:"تنزانيا", ug:"أوغندا", gh:"غانا", sn:"السنغال", cm:"الكاميرون",
  az:"أذربيجان", kz:"كازاخستان", uz:"أوزبكستان", tm:"تركمانستان", tj:"طاجيكستان",
  th:"تايلاند", vn:"فيتنام", lk:"سريلانكا", np:"نيبال", al:"ألبانيا",
  bа:"البوسنة", gr:"اليونان", nl:"هولندا", be:"بلجيكا", se:"السويد",
  no:"النرويج", dk:"الدنمارك", ch:"سويسرا", at:"النمسا", pl:"بولندا",
  ua:"أوكرانيا", ro:"رومانيا", pt:"البرتغال", ie:"أيرلندا", nz:"نيوزيلندا",
  mx:"المكسيك", ar:"الأرجنتين", cl:"تشيلي", co:"كولومبيا", pe:"بيرو"
};

/* أعلام مبسّطة مرسومة بالكود — لا صور خارجية */
const FLAGS = {
  sa:'<rect width="24" height="16" fill="#0c5d60"/><path d="M5 9h14M6.5 11.5h11" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>',
  ye:'<rect width="24" height="5.34" fill="#ce1126"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#000"/>',
  sy:'<rect width="24" height="5.34" fill="#ce1126"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#000"/><path d="M8 8.2l.5 1.4h1.5l-1.2.9.5 1.4-1.3-.9-1.3.9.5-1.4-1.2-.9h1.5zM16 8.2l.5 1.4h1.5l-1.2.9.5 1.4-1.3-.9-1.3.9.5-1.4-1.2-.9h1.5z" fill="#0d696d"/>',
  eg:'<rect width="24" height="5.34" fill="#ce1126"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#000"/><circle cx="12" cy="8" r="1.8" fill="#c09300"/>',
  sd:'<rect width="24" height="5.34" fill="#d21034"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#000"/><path d="M0 0l8 8-8 8z" fill="#0d6265"/>',
  jo:'<rect width="24" height="5.34" fill="#000"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#0d696d"/><path d="M0 0l9 8-9 8z" fill="#ce1126"/>',
  ps:'<rect width="24" height="5.34" fill="#000"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#0d696d"/><path d="M0 0l9 8-9 8z" fill="#ce1126"/>',
  kw:'<rect width="24" height="5.34" fill="#0d696d"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#ce1126"/><path d="M0 0l7 5.34v5.32L0 16z" fill="#000"/>',
  ae:'<rect width="24" height="5.34" fill="#0d6366"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#000"/><rect width="6" height="16" fill="#ce1126"/>',
  qa:'<rect width="24" height="16" fill="#8a1538"/><rect width="8" height="16" fill="#fff"/>',
  bh:'<rect width="24" height="16" fill="#ce1126"/><rect width="8" height="16" fill="#fff"/>',
  om:'<rect width="24" height="5.34" fill="#fff"/><rect y="5.34" width="24" height="5.32" fill="#db161b"/><rect y="10.66" width="24" height="5.34" fill="#008000"/><rect width="7" height="16" fill="#db161b"/>',
  iq:'<rect width="24" height="5.34" fill="#ce1126"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#000"/>',
  lb:'<rect width="24" height="16" fill="#fff"/><rect width="24" height="4" fill="#ed1c24"/><rect y="12" width="24" height="4" fill="#ed1c24"/><path d="M12 5l2.4 5.6h-4.8z" fill="#128f94"/>',
  ly:'<rect width="24" height="4" fill="#e70013"/><rect y="4" width="24" height="8" fill="#000"/><rect y="12" width="24" height="4" fill="#1f9da2"/>',
  ma:'<rect width="24" height="16" fill="#c1272d"/><path d="M12 5.4l1.5 4.4-3.8-2.7h4.6l-3.8 2.7z" fill="none" stroke="#0b5557" stroke-width="1"/>',
  dz:'<rect width="24" height="16" fill="#fff"/><rect width="12" height="16" fill="#0b5557"/><circle cx="13" cy="8" r="3.2" fill="#d21034"/><circle cx="14.2" cy="8" r="2.7" fill="#fff"/>',
  tn:'<rect width="24" height="16" fill="#e70013"/><circle cx="12" cy="8" r="4.4" fill="#fff"/><circle cx="12.8" cy="8" r="3.2" fill="#e70013"/><circle cx="13.6" cy="8" r="2.6" fill="#fff"/>',
  so:'<rect width="24" height="16" fill="#52c8cc"/><path d="M12 5l1.2 3.6-3-2.2h3.7l-3 2.2z" fill="#fff"/>',
  tr:'<rect width="24" height="16" fill="#e30a17"/><circle cx="9" cy="8" r="3.4" fill="#fff"/><circle cx="10.4" cy="8" r="2.7" fill="#e30a17"/>',
  pk:'<rect width="24" height="16" fill="#07393b"/><rect width="6" height="16" fill="#fff"/>',
  in:'<rect width="24" height="5.34" fill="#ff9933"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#138808"/><circle cx="12" cy="8" r="1.8" fill="none" stroke="#0e6f72" stroke-width=".8"/>',
  bd:'<rect width="24" height="16" fill="#0c5c5e"/><circle cx="10.5" cy="8" r="4" fill="#f42a41"/>',
  id:'<rect width="24" height="8" fill="#ce1126"/><rect y="8" width="24" height="8" fill="#fff"/>',
  et:'<rect width="24" height="5.34" fill="#107c80"/><rect y="5.34" width="24" height="5.32" fill="#fcdd09"/><rect y="10.66" width="24" height="5.34" fill="#da121a"/>',
  td:'<rect width="8" height="16" fill="#0b5659"/><rect x="8" width="8" height="16" fill="#fecb00"/><rect x="16" width="8" height="16" fill="#c60c30"/>',
  ne:'<rect width="24" height="5.34" fill="#e05206"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#15a3a8"/><circle cx="12" cy="8" r="1.8" fill="#e05206"/>',
  ng:'<rect width="8" height="16" fill="#0f7578"/><rect x="8" width="8" height="16" fill="#fff"/><rect x="16" width="8" height="16" fill="#0f7578"/>',
  ml:'<rect width="8" height="16" fill="#16aeb3"/><rect x="8" width="8" height="16" fill="#fcd116"/><rect x="16" width="8" height="16" fill="#ce1126"/>',
  mr:'<rect width="24" height="16" fill="#0b5557"/><path d="M12 6.4a4 4 0 108 0z" fill="#ffc400"/>',
  dj:'<rect width="24" height="8" fill="#65e7ec"/><rect y="8" width="24" height="8" fill="#15a5aa"/><path d="M0 0l9 8-9 8z" fill="#fff"/>',
  er:'<rect width="24" height="8" fill="#15a5aa"/><rect y="8" width="24" height="8" fill="#52c8cc"/><path d="M0 0l16 8L0 16z" fill="#ea0437"/>',
  km:'<rect width="24" height="16" fill="#3d8e33"/><rect width="24" height="4" fill="#ffc61e"/><rect y="12" width="24" height="4" fill="#49b1b5"/>',
  ir:'<rect width="24" height="5.34" fill="#1f9ea3"/><rect y="5.34" width="24" height="5.32" fill="#fff"/><rect y="10.66" width="24" height="5.34" fill="#da0000"/>',
  af:'<rect width="8" height="16" fill="#000"/><rect x="8" width="8" height="16" fill="#d32011"/><rect x="16" width="8" height="16" fill="#0d696d"/>',
  my:'<rect width="24" height="16" fill="#cc0001"/><rect y="2" width="24" height="2" fill="#fff"/><rect y="6" width="24" height="2" fill="#fff"/><rect y="10" width="24" height="2" fill="#fff"/><rect y="14" width="24" height="2" fill="#fff"/><rect width="12" height="9" fill="#0b585b"/>',
  ph:'<rect width="24" height="8" fill="#129196"/><rect y="8" width="24" height="8" fill="#ce1126"/><path d="M0 0l10 8-10 8z" fill="#fff"/>'
};
function natFlag(name) {
  const iso = NAT_ISO[String(name).trim()];
  const body = iso && FLAGS[iso];
  return `<svg class="s-flag" viewBox="0 0 24 16" width="26" height="18">
    ${body || '<rect width="24" height="16" fill="#e4eded"/>'}
    <rect width="24" height="16" fill="none" stroke="rgba(0,0,0,.14)" stroke-width="1"/></svg>`;
}

/* الخريطة تُحمَّل مرة واحدة ثم تُلوَّن الدول التي بها طلاب */
window.__worldMap = null;
function natMap(rows, total) {
  const tones = ["#41c7cb", "#c86ee0", "#f2913f", "#f2b880", "#afdfe1"];
  const marks = rows.slice(0, 5).map(([n], i) => {
    const iso = NAT_ISO[String(n).trim()];
    return iso ? `#worldMapSvg #${iso}{fill:${tones[i]}}` : "";
  }).join("");
  const top = rows[0];
  return `<div class="s-map" id="sMap">
    <style>${marks}</style>
    ${top ? `<div class="s-map-tip">${natFlag(top[0])}<strong>${esc(top[0])}</strong><span>${top[1]} طالب</span></div>` : ""}
    <div class="s-map-holder">جارٍ تحميل الخريطة…</div>
  </div>`;
}
window.loadWorldMap = function (counts) {
  const holder = document.querySelector("#sMap .s-map-holder");
  if (!holder) return;
  if (counts) window.__natCounts = counts;
  const draw = svg => { holder.innerHTML = svg; wireMapHover(); };
  if (window.__worldMap) return draw(window.__worldMap);
  const base = location.pathname.indexOf("/admin/") > -1 ? "../" : "";
  fetch(base + "world-map.svg").then(r => r.ok ? r.text() : "").then(t => {
    if (!t) { holder.textContent = "تعذّر تحميل الخريطة"; return; }
    window.__worldMap = t; draw(t);
  }).catch(() => { holder.textContent = "تعذّر تحميل الخريطة"; });
};

/* تلميح يتبع المؤشر: علم الدولة واسمها وعدد طلابها */
function wireMapHover() {
  const box = document.getElementById("sMap");
  const svg = box && box.querySelector("#worldMapSvg");
  if (!svg || svg.dataset.hoverReady) return;
  svg.dataset.hoverReady = "1";

  let tip = box.querySelector(".s-map-hover");
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "s-map-hover";
    box.appendChild(tip);
  }

  const counts = window.__natCounts || {};
  let last = null;

  svg.addEventListener("mousemove", e => {
    const path = e.target.closest("path");
    if (!path || !path.id) { hide(); return; }

    if (path.id !== last) {
      last = path.id;
      if (svg.__on) svg.__on.classList.remove("hovered");
      path.classList.add("hovered");
      svg.__on = path;

      const iso = path.id.toLowerCase();
      const name = ISO_AR[iso] || path.id.toUpperCase();
      const n = counts[iso] || 0;
      tip.innerHTML = `${natFlag(name)}<div><strong>${esc(name)}</strong>
        <span>${n ? n + " طالب" : "لا يوجد طلاب"}</span></div>`;
      tip.classList.toggle("has", n > 0);
    }

    const r = box.getBoundingClientRect();
    let x = e.clientX - r.left, y = e.clientY - r.top;
    tip.style.display = "flex";
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.max(6, Math.min(x - tw / 2, r.width - tw - 6)) + "px";
    tip.style.top  = Math.max(6, y - th - 14) + "px";
  });

  function hide() {
    tip.style.display = "none";
    if (svg.__on) { svg.__on.classList.remove("hovered"); svg.__on = null; }
    last = null;
  }
  svg.addEventListener("mouseleave", hide);
}

/* ---- مساعدات العرض ---- */
const SC = { blue:"#498f92", indigo:"#5bc4c8", teal:"#17b3b8", cyan:"#20dae1",
             green:"#129196", orange:"#f2733f", purple:"#41c7cb", violet:"#3fc0c4",
             gold:"#e8a317", pink:"#ee5f9a", dark:"#366567", gray:"#7f9495", red:"#e04b4b" };

/* بطاقة إحصائية: أيقونة وتسمية ملوّنة يميناً، الرقم يساراً */
function sCard(label, val, colour, icon, wide) {
  return `<div class="s-card${wide ? " wide" : ""}" style="--sc:${colour}">
    <div class="s-card-top"><span class="s-val">${val}</span>
      <span class="s-lab">${esc(label)}${ic(icon || "users", 19)}</span></div></div>`;
}
function sGrid(cards, cols) { return `<div class="s-grid" style="--n:${cols || 3}">${cards.join("")}</div>`; }

/* حلقة مجوّفة */
function sDonut(parts, total, size) {
  const R = 54, C = 2 * Math.PI * R;
  let off = 0;
  const segs = parts.filter(p => p.v > 0).map(p => {
    const frac = total > 0 ? p.v / total : 0;
    const d = `<circle class="s-seg" cx="70" cy="70" r="${R}" fill="none" stroke="${p.c}" stroke-width="30"
      stroke-dasharray="${(frac * C).toFixed(2)} ${C}" stroke-dashoffset="${(-off * C).toFixed(2)}"
      transform="rotate(-90 70 70)"></circle>`;
    off += frac; return d;
  }).join("");
  const big = parts.filter(p => p.v > 0).sort((x, y) => y.v - x.v)[0];
  return `<div class="s-donut-wrap">
    <svg viewBox="0 0 140 140" width="${size || 200}" height="${size || 200}">
      <circle cx="70" cy="70" r="${R}" fill="none" stroke="#eff4f4" stroke-width="30"></circle>
      ${segs}
      <text x="70" y="76" text-anchor="middle" font-size="15" font-weight="600" fill="#385657">${total}</text>
    </svg>
    ${big ? `<div class="s-donut-pct" style="color:${big.c}">${total ? (big.v * 100 / total).toFixed(1) : "0.0"}%</div>` : ""}
    <div class="s-legend">${parts.map(p =>
      `<span><i style="background:${p.c}"></i>${esc(p.l)} : <b>${p.v}</b></span>`).join("")}</div>
  </div>`;
}

/* أعمدة رأسية */
function sBarChart(pairs, colour) {
  const max = Math.max(1, ...pairs.map(p => p[1]));
  return `<div class="s-bars"><div class="s-bars-plot">${pairs.map(([l, v]) =>
      `<div class="s-bar-col"><span class="s-bar-v">${v}</span>
        <span class="s-bar" style="height:${Math.max(4, Math.round(v * 160 / max))}px;background:${colour || SC.teal}"></span>
        <span class="s-bar-l">${esc(l)}</span></div>`).join("")}</div></div>`;
}

/* مؤشر دائري */
function sGauge(pctVal, label) {
  const R = 46, C = 2 * Math.PI * R, v = Math.max(0, Math.min(100, Number(pctVal) || 0));
  return `<div class="s-gauge"><strong>${esc(label)}</strong>
    <svg viewBox="0 0 120 120" width="130" height="130">
      <circle cx="60" cy="60" r="${R}" fill="none" stroke="#e4eded" stroke-width="9"></circle>
      <circle cx="60" cy="60" r="${R}" fill="none" stroke="${SC.green}" stroke-width="9" stroke-linecap="round"
        stroke-dasharray="${(v / 100 * C).toFixed(1)} ${C}" transform="rotate(-90 60 60)"></circle>
      <text x="60" y="66" text-anchor="middle" font-size="15" font-weight="700" fill="#385657">${v}%</text>
    </svg></div>`;
}

function sGroupRow(title, cards) {
  return `<div class="s-group"><div class="s-group-t">${esc(title)}</div>${sGrid(cards, 4)}</div>`;
}
function statGroup(items, keyFn, fallback) {
  const m = {};
  items.forEach(x => { const k = keyFn(x) || fallback; m[k] = (m[k] || 0) + 1; });
  return Object.keys(m).map(k => [k, m[k]]).sort((a, b) => b[1] - a[1]);
}
function sDailyBlock(title, total, days, top) {
  return `<div class="s-daily">
    <div class="s-daily-row"><span>${esc(title)} : <b>${total}</b></span>
      <span>الأيام الفعلية : <b>${days} يوم</b></span></div>
    <div class="s-daily-top">أعلى يوم في ${esc(title)} : ${top}</div>
    <div class="s-daily-key">
      <span><i style="background:#0f767a"></i>الأعلى</span><span><i style="background:#24a8ad"></i>وسط مرتفع</span>
      <span><i style="background:#5dd3d7"></i>وسط</span><span><i style="background:#c1eff0"></i>الأقل</span>
    </div>
    ${total === 0 ? `<div class="s-empty">
      ${noDataIcon(46)}
      <span>لا توجد بيانات</span></div>` : ""}
  </div>`;
}

function statBody(k) {
  const st = cur("students"), ci = cur("circles"), te = cur("teachers"),
        cx = repComplexes(), mq = cur("mosques"), pl = cur("plans"),
        att = cur("attendance") || [], pr = cur("programs");
  const facs = [].concat(cx, mq);
  const sum = (a, f) => a.reduce((x, y) => x + (Number(f(y)) || 0), 0);
  const days = [...new Set(att.map(a => a.date))].length;
  /* الحقول المحفوظة فارغةٌ دائماً — تُشتقّ من الواجبات */
  const tally = x => (Number(x.hifzDone) || Number(x.revDone) || Number(x.fixDone))
    ? x : Object.assign({}, x, planTally(x));
  const plT = (pl || []).map(tally);
  const hifzD = sum(plT, x => x.hifzDone), revD = sum(plT, x => x.revDone), fixD = sum(plT, x => x.fixDone);
  const totAll = sum(pl, x => (Number(x.hifzTotal)||0)+(Number(x.revTotal)||0)+(Number(x.fixTotal)||0));
  /* (C1 · Q8) «مؤشر الإنجاز» متوسّطُ تقدّم الخطط من مصدره الواحد planPctOf كبطاقة المعلّم وقائمة
     الخطط — كان المنجزُ يُشتقّ من الواجبات والمطلوبُ يُقرأ من حقولٍ مخزَّنة لا يكتبها شيء، فيبقى ٠٪ */
  const ppOf = ps => { const v = (ps || []).filter(y => y && y.studentId)
      .map(y => planPctOf(y));
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0; };
  const ach = ppOf(pl);
  const cnt = s2 => att.filter(a => a.status === s2).length;

  const SCOPE = facScope();
  switch (k) {
    case "cirGeneral":
      return `<div class="s-split">
        ${sGauge(ach, "مؤشر الإنجاز")}
        <div class="s-split-main">${sGrid([
          sCard("عدد الحلقات", ci.length, SC.blue, "grid"),
          sCard("الطلاب", st.length, SC.indigo, "users"),
          sCard("المعلمين/ات", te.length, SC.teal, "teacher"),
          sCard("أوجه الحفظ", hifzD, SC.orange, "book"),
          sCard("أوجه المراجعة", revD, SC.blue, "book"),
          sCard("الأيام الفعلية", days, SC.purple, "calendar")
        ], 2)}</div></div>`;

    case "cirAchieve": return ci.map(c => {
        const ss = st.filter(x => String(x.circleId) === String(c.id));
        const ps = pl.filter(y => ss.some(z => String(z.id) === String(y.studentId)));
        return sGroupRow(c.name || "—", [
          sCard("الطلاب", ss.length, SC.blue, "users"),
          sCard("أوجه الحفظ", sum(ps.map(y => Object.assign({}, y, planTally(y))), y => y.hifzDone), SC.blue, "book"),
          /* (C2) المراجعةُ من الواجبات كالحفظ — كانت تُقرأ من حقلٍ مخزَّن لا يكتبه شيء */
          sCard("أوجه المراجعة", sum(ps.map(tally), y => y.revDone), SC.blue, "book"),
          sCard("الأيام الفعلية", days, SC.blue, "calendar")]);
      }).join("");

    case "cirStudents": return sBarsH(ci.map(c =>
        [c.name || "—", st.filter(x => String(x.circleId) === String(c.id)).length]), "#129196");

    case "cirAttend": return sBarsH(ci.map(c =>
        [c.name || "—", att.filter(a => String(a.circleId) === String(c.id) && a.status === "حاضر").length]), "#17b3b8");

    case "cirPlan": return ci.map(c => {
        const ss = st.filter(x => String(x.circleId) === String(c.id));
        const ps = pl.filter(y => ss.some(z => String(z.id) === String(y.studentId)));
        const t2 = sum(ps, y => (Number(y.hifzTotal)||0)+(Number(y.revTotal)||0)+(Number(y.fixTotal)||0));
        const d2 = sum(ps.map(y => Object.assign({}, y, planTally(y))), y => (Number(y.hifzDone)||0)+(Number(y.revDone)||0)+(Number(y.fixDone)||0));
        return sGroupRow(c.name || "—", [
          /* (C1 · Q8) كالمؤشر العامّ: متوسّطُ planPctOf، والمراجعةُ والتثبيتُ من الواجبات */
          sCard("مؤشر الإنجاز", ppOf(ps) + " %", SC.green, "graph"),
          sCard("أوجه الحفظ", sum(ps.map(y => Object.assign({}, y, planTally(y))), y => y.hifzDone), SC.orange, "book"),
          sCard("أوجه المراجعة", sum(ps.map(tally), y => y.revDone), SC.blue, "book"),
          sCard("أوجه التثبيت", sum(ps.map(tally), y => y.fixDone), SC.gray, "target")]);
      }).join("");

    case "facGeneral":
      return `<div class="s-split">
        ${sGauge(ach, "مؤشر الإنجاز")}
        <div class="s-split-main">${sGrid([
          sCard("عدد المنشآت", facs.length, SC.teal, "building"),
          ...(mqOnlyUser() ? [] : [sCard("المجمعات", cx.length, SC.indigo, "layers")]),
          sCard("المساجد", mq.length, SC.green, "mosque"),
          sCard("الحلقات", ci.length, SC.blue, "grid"),
          sCard("الطلاب", st.length, SC.indigo, "users"),
          sCard("المعلمين/ات", te.length, SC.purple, "teacher")
        ], 2)}</div></div>`;

    case "facRegister": {
      const onF = facs.filter(x => x.status === "نشط").length;
      return sCard("المنشآت المسجلة حالياً", facs.length, SC.green, "building", true) +
        sGrid([ sCard("فعّالة", onF, SC.green, "check"),
                sCard("متوقفة", facs.length - onF, SC.red, "pause"),
                sCard("بلا حلقات", SCOPE.filter(x => !x.circles.length).length, SC.orange, "alert") ], 3);
    }

    case "facCircles":  return sBarsH(SCOPE.map(x => [x.f.name || "—", x.circles.length]), "#50c3c7");
    case "facStudents": return sBarsH(SCOPE.map(x => [x.f.name || "—", x.students.length]), "#129196");
    case "facTeachers": return sBarsH(facs.map(f => [f.name || "—",
        te.filter(t => String(t.mosqueId) === String(f.id) || String(t.complexId) === String(f.id)).length]), "#41c7cb");

    case "facAttend": return sBarsH(SCOPE.map(x => [x.f.name || "—",
        att.filter(a => x.ids.indexOf(String(a.circleId)) > -1 && a.status === "حاضر").length]), "#17b3b8");

    case "facPlan": return SCOPE.map(x => {
        const ps = pl.filter(p2 => x.students.some(y => String(y.id) === String(p2.studentId)));
        const t2 = sum(ps, y => (Number(y.hifzTotal)||0)+(Number(y.revTotal)||0)+(Number(y.fixTotal)||0));
        const d2 = sum(ps.map(y => Object.assign({}, y, planTally(y))), y => (Number(y.hifzDone)||0)+(Number(y.revDone)||0)+(Number(y.fixDone)||0));
        return sGroupRow(x.f.name || "—", [
          /* (C1 · Q8) كالمؤشر العامّ: متوسّطُ planPctOf، والمراجعةُ والتثبيتُ من الواجبات */
          sCard("مؤشر الإنجاز", ppOf(ps) + " %", SC.green, "graph"),
          sCard("أوجه الحفظ", sum(ps.map(y => Object.assign({}, y, planTally(y))), y => y.hifzDone), SC.orange, "book"),
          sCard("أوجه المراجعة", sum(ps.map(tally), y => y.revDone), SC.blue, "book"),
          sCard("أوجه التثبيت", sum(ps.map(tally), y => y.fixDone), SC.gray, "target")]);
      }).join("");

    case "general":
      return `<div class="s-split">
        ${sGauge(ach, "مؤشر الإنجاز")}
        <div class="s-split-main">${sGrid([
          sCard("الطلاب", st.length, SC.indigo, "users"),
          sCard("المعلمين/ات", te.length, SC.teal, "teacher"),
          sCard("الحلقات", ci.length, SC.green, "grid"),
          sCard("أوجه الحفظ", hifzD, SC.orange, "book"),
          sCard("أوجه المراجعة", revD, SC.blue, "book"),
          sCard("الأيام الفعلية", days, SC.purple, "calendar"),
          sCard("عدد المنشآت", facs.length, SC.teal, "building")
        ], 2)}</div></div>`;

    case "enrolled": {
      const nw = st.filter(x => x.joined && String(x.joined).slice(0, 7) === new Date().toISOString().slice(0, 7)).length;
      return sCard("الطلاب المسجلين حالياً", st.length, SC.green, "users", true) +
        `<div class="s-sub">الطلاب المسجلين جدد (${nw})</div>` +
        sGrid([ sCard("مواطن", st.filter(x => !x.nationality || x.nationality.indexOf("السعود") > -1).length, SC.indigo, "shield"),
                sCard("مقيم", st.filter(x => x.nationality && x.nationality.indexOf("السعود") === -1).length, SC.indigo, "list") ], 2);
    }

    case "facAchieve":
      return `<div class="s-fac-title">إنجازات المنشـآت | ${facs.length} |</div>` +
        facs.map(f => {
          const cs = ci.filter(c => String(c.mosqueId) === String(f.id) || String(c.complexId) === String(f.id));
          const ids = cs.map(c => String(c.id));
          const ss = st.filter(x => ids.indexOf(String(x.circleId)) > -1);
          const ps = pl.filter(x => ss.some(y => String(y.id) === String(x.studentId)));
          return sGroupRow(f.name || "—", [
            sCard("الطلاب", ss.length, SC.blue, "users"),
            sCard("الحلقات", cs.length, SC.blue, "grid"),
            sCard("أوجه الحفظ", sum(ps, x => x.hifzDone), SC.blue, "book"),
            sCard("أوجه المراجعة", sum(ps, x => x.revDone), SC.blue, "book"),
            sCard("الأيام الفعلية", days, SC.blue, "calendar")
          ]);
        }).join("");

    case "attendance": return sGrid([
      sCard("عدد الحضور", cnt("حاضر"), SC.green, "checkCircle"),
      sCard("عدد الغياب", cnt("غائب"), SC.red, "x"),
      sCard("عدد الاستئذان", cnt("مستأذن"), SC.indigo, "list"),
      sCard("عدد التأخر", cnt("متأخر"), SC.gray, "clock")], 3);

    /* المواصفات: «الطلاب الأكثر غياباً أو تعثراً في الحفظ» — من الفترة
       المعروضة (cur يفرز الحضور بها)، وفي نطاق المستخدم. */
    case "risk": {
      const nm = sid => (st.find(x => String(x.id) === String(sid)) || {});
      const absBy = {};
      att.forEach(a => {
        if (!a || a.staffId || a.status !== "غائب") return;
        const k2 = String(a.studentId);
        absBy[k2] = absBy[k2] || { n: 0, noEx: 0, last: "" };
        absBy[k2].n++;
        if (!a.reason && !a.excuse) absBy[k2].noEx++;
        if (String(a.date) > absBy[k2].last) absBy[k2].last = String(a.date);
      });
      const topAbs = Object.keys(absBy).filter(k2 => nm(k2).id)
        .sort((x, y) => absBy[y].n - absBy[x].n).slice(0, 10);
      const tId = activeTermId();
      const asgs = (cur("assignments") || []).filter(a => !tId || !a.termId || String(a.termId) === tId);
      const weak = {};
      asgs.forEach(a => {
        const bad = a.status === "failed" || (a.status === "missed" && !a.settled) || Number(a.shortQty) > 0;
        if (!bad) return;
        const k2 = String(a.studentId);
        weak[k2] = (weak[k2] || 0) + 1;
      });
      const topWeak = Object.keys(weak).filter(k2 => nm(k2).id)
        .sort((x, y) => weak[y] - weak[x]).slice(0, 10);
      const tbl = (head, rows) => rows.length
        ? `<div class="pt-wrap"><div class="pt-scroll"><table class="ptable"><thead><tr>${head}</tr></thead>
            <tbody>${rows.join("")}</tbody></table></div></div>`
        : `<div class="muted" style="padding:14px;text-align:center">لا بيانات في هذه الفترة.</div>`;
      return `<div class="s-sub">الأكثر غياباً</div>` +
        tbl("<th>#</th><th>الطالب</th><th>الحلقة</th><th>أيام الغياب</th><th>بلا عذر</th><th>آخر غياب</th>",
          topAbs.map((k2, i) => `<tr><td class="pt-num">${toArabicDigits(i + 1)}</td>
            <td><strong>${esc(nm(k2).name || "—")}</strong></td><td class="muted">${esc(nm(k2).circle || "—")}</td>
            <td class="pt-num pay-bad">${toArabicDigits(absBy[k2].n)}</td><td class="pt-num">${toArabicDigits(absBy[k2].noEx)}</td>
            <td class="pt-num" dir="ltr">${esc(absBy[k2].last)}</td></tr>`)) +
        `<div class="s-sub" style="margin-top:14px">الأكثر تعثراً في الحفظ</div>` +
        tbl("<th>#</th><th>الطالب</th><th>الحلقة</th><th>واجبات راسبة أو فائتة أو ناقصة</th>",
          topWeak.map((k2, i) => `<tr><td class="pt-num">${toArabicDigits(i + 1)}</td>
            <td><strong>${esc(nm(k2).name || "—")}</strong></td><td class="muted">${esc(nm(k2).circle || "—")}</td>
            <td class="pt-num pay-bad">${toArabicDigits(weak[k2])}</td></tr>`));
    }

    case "exams": return sGrid([
      sCard("عدد الاختبارات", 0, SC.dark, "list"),
      sCard("طلاب لديهم اختبارات", 0, SC.green, "users"),
      sCard("حلقات لديها اختبارات", 0, SC.dark, "grid"),
      sCard("منشآت لديها اختبارات", 0, SC.dark, "building"),
      sCard("معلمين لدى طلابهم اختبارات", 0, SC.indigo, "teacher"),
      sCard("إجمالي الأجزاء", 0, SC.orange, "book"),
      sCard("نسبة النجاح", "0 %", SC.dark, "check"),
      sCard("متوسط الدرجات", "0 %", SC.violet, "graph")], 3);

    case "points": return sGrid([
      sCard("إجمالي النقاط", 0, SC.gold, "star"),
      sCard("طلاب لديهم نقاط", 0, SC.purple, "users"),
      sCard("حلقات لدى طلابها نقاط", 0, SC.dark, "grid"),
      sCard("منشآت لدى طلابها نقاط", 0, SC.green, "building")], 3);

    case "store": return sGrid([
      sCard("إجمالي الجوائز المستبدلة", 0, SC.dark, "gift"),
      sCard("إجمالي النقاط المستبدلة", 0, SC.dark, "refresh"),
      sCard("طلاب استبدلوا من المتجر", 0, SC.purple, "users"),
      sCard("حلقات استبدلت", 0, SC.dark, "grid"),
      sCard("منشآت استبدلت", 0, SC.green, "building")], 3);

    case "byNat": {
      const g = statGroup(st, x => x.nationality, "المملكة العربية السعودية");
      const byIso = {};
      g.forEach(([n, v]) => { const iso = NAT_ISO[String(n).trim()]; if (iso) byIso[iso] = (byIso[iso] || 0) + v; });
      setTimeout(() => window.loadWorldMap(byIso), 0);
      return natMap(g, st.length) +
        `<div class="s-nat-count">عدد الجنسيات : <b>${g.length} جنسية</b></div>
        <div class="s-nat">${g.map(([n, v]) => `<div class="s-nat-item">
          <div class="s-nat-name">${natFlag(n)}<span>${esc(n)}</span></div>
          <div class="s-nat-v"><b>${v} طالب</b> | ${st.length ? (v * 100 / st.length).toFixed(1) : "0.0"} %</div>
        </div>`).join("")}</div>`;
    }

    case "byProgram": {
      const g = statGroup(st, x => { const p2 = pl.find(y => String(y.studentId) === String(x.id));
        const q = p2 && pr.find(z => String(z.id) === String(p2.programId)); return q ? q.name : null; }, "بدون برنامج");
      const cols = [SC.green, "#9eb6b6", "#a3195b", SC.orange, SC.indigo];
      return sDonut(g.map(([l, v], i) => ({ l, v, c: cols[i % cols.length] })), st.length);
    }

    case "byAge": {
      const bands = ["0-5","6-9","10-12","13-15","16-18","19-23","24-30","31-50","51 فأكثر"];
      const m = {}; bands.forEach(b => m[b] = 0);
      st.forEach(x => { if (!x.birth) return;
        const a = Math.floor((Date.now() - new Date(x.birth).getTime()) / 31557600000);
        const b = a <= 5 ? "0-5" : a <= 9 ? "6-9" : a <= 12 ? "10-12" : a <= 15 ? "13-15" :
                  a <= 18 ? "16-18" : a <= 23 ? "19-23" : a <= 30 ? "24-30" : a <= 50 ? "31-50" : "51 فأكثر";
        m[b]++; });
      return sBarChart(bands.slice().reverse().map(b => [b, m[b]]), "#38a1a5");
    }

    case "faces": {
      const parts = [{ l: "الحفظ", v: hifzD, c: SC.violet }, { l: "المراجعة", v: revD, c: SC.orange }, { l: "التثبيت", v: fixD, c: SC.gray }];
      return `<div class="s-faces"><div class="s-faces-sum"><span>المجموع</span><strong>${hifzD + revD + fixD}</strong></div>
        <div class="s-faces-key">${parts.map(p2 => `<div><span><i style="background:${p2.c}"></i>${p2.l} : <b>${p2.v}</b></span>
          <small>الاجزاء : ${Math.floor(p2.v / 20)}</small></div>`).join("")}</div></div>`;
    }

    case "byTime": {
      const g = statGroup(ci, x => x.time, "غير محدد");
      return g.map(([t]) => {
        const cs = ci.filter(c => (c.time || "غير محدد") === t);
        const ids = cs.map(c => String(c.id));
        return sGroupRow(t, [
          sCard("طالب", st.filter(x => ids.indexOf(String(x.circleId)) > -1).length, SC.teal, "users"),
          sCard("حلقات", cs.length, SC.teal, "grid")]);
      }).join("");
    }

    case "byCircle": {
      const g = statGroup(ci, x => x.type, "حلقة تحفيظ");
      const cols = [SC.green, SC.indigo, SC.orange, SC.purple];
      return sDonut(g.map(([l, v], i) => {
        const ids = ci.filter(c => (c.type || "حلقة تحفيظ") === l).map(c => String(c.id));
        return { l, v: st.filter(x => ids.indexOf(String(x.circleId)) > -1).length, c: cols[i % cols.length] };
      }), st.length);
    }

    case "byGender": {
      const m = st.filter(x => (x.gender || "ذكر") === "ذكر").length, f = st.length - m;
      return sDonut([{ l: "ذكر", v: m, c: SC.cyan }, { l: "أنثى", v: f, c: SC.pink }], st.length) +
        `<div class="s-gender">
          <span style="color:${SC.cyan}"><b>${m}</b> ذكر | ${st.length ? Math.round(m * 100 / st.length) : 0} %</span>
          <span style="color:${SC.pink}"><b>${f}</b> أنثى | ${st.length ? Math.round(f * 100 / st.length) : 0} %</span>
        </div>`;
    }

    case "byFacType": case "byFacCat": {
      const key = k === "byFacType" ? "type" : "category";
      /* كان الاحتياطيّ واحداً على جنبَي الشرط:
           k === "byFacType" ? "مدرسه قرأنية" : "مدرسه قرأنية"
         فالمنشآت التي بلا نوع ولا تصنيف تقع على الاسم نفسه، ويظهر
         القسمان مجموعةً واحدة متطابقة تبدو تكراراً. */
      const fb = k === "byFacType" ? "غير محدد النوع" : "غير محدد التصنيف";
      const g = statGroup(facs, x => x[key], fb);

      /* تجميعٌ بحقل لم يُملأ في أي منشأة لا يقول شيئاً: مجموعة واحدة
         اسمها «غير محدد» تكرّر أرقام القسم السابق. يُشرح بدل أن يُعرض. */
      const filled = facs.filter(x => String(x[key] || "").trim()).length;
      if (!filled) {
        return `<div class="s-hint">لم يُحدَّد ${key === "type" ? "نوع" : "تصنيف"} 
          لأي منشأة، فلا تجميع يُعرض. حدّده من بيانات المنشأة ليظهر هذا القسم.</div>`;
      }

      return g.map(([n]) => {
        const fs = facs.filter(x => (x[key] || fb) === n);
        const ids = fs.map(x => String(x.id));
        const cs = ci.filter(c => ids.indexOf(String(c.mosqueId)) > -1 || ids.indexOf(String(c.complexId)) > -1);
        const cids = cs.map(c => String(c.id));
        return sGroupRow(n, [
          sCard("منشاة", fs.length, SC.blue, "building"),
          sCard("حلقة", cs.length, SC.blue, "grid"),
          sCard("طالب", st.filter(x => cids.indexOf(String(x.circleId)) > -1).length, SC.blue, "users")]);
      }).join("");
    }

    case "dayRev":     return sDailyBlock("أوجه المراجعة", revD, days, 0);
    case "dayHifz":    return sDailyBlock("أوجه الحفظ", hifzD, days, 0);
    case "dayAtt":     return sDailyBlock("الحضور", cnt("حاضر"), days, 0);
    case "dayAch":     return sDailyBlock("مؤشر الإنجاز", ach, days, 0);
    case "dayFac":     return sDailyBlock("عدد المنشآت التعليمية", facs.length, days, facs.length);
    case "dayCircles": return sDailyBlock("عدد الحلقات القرآنية", ci.length, days, ci.length);

  }
  return "";
}

function adminStatsAll(cfg) {
  cfg = cfg || {};
  const DEFS = cfg.defs || STAT_DEFS;
  const on = DEFS.filter(d => !STAT_STATE.off[d.k]);
  const today = new Date();
  const dayName = ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"][today.getDay()];
  const dt = isoLocal(today).replace(/-/g, "/");
  const CH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const CAL = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  const UP = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>';

  return `<div class="page">
    ${pageHead(cfg.title || "الإحصائية الشاملة", "", backArrow())}


    <div class="stat-top">
      <button class="rep-exp e-pdf" onclick="window.pdfPrint()" title="تصدير PDF">
        <svg viewBox="0 0 32 32" width="26" height="26" fill="none">
          <path d="M7 3.6h11.4L25 10.2V27a1.4 1.4 0 01-1.4 1.4H7A1.4 1.4 0 015.6 27V5A1.4 1.4 0 017 3.6z" fill="#fff" stroke="#d64541" stroke-width="1.7"/>
          <path d="M18.4 3.6V10h6.6" stroke="#d64541" stroke-width="1.7" stroke-linejoin="round"/>
          <rect x="4" y="16.4" width="20" height="8" rx="1.6" fill="#d64541"/>
          <text x="14" y="22.6" font-size="6" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">PDF</text>
        </svg></button>
      <input class="stat-title" value="${esc(cfg.docTitle || "تقرير الإحصائية الشاملة")}" />
    </div>

    <div class="stat-picks">
      <div class="stat-pickrow">
        <label>المنشآت</label>
        <div class="stat-chips">${repComplexes().concat(cur("mosques"))
          .filter(f => !STAT_STATE.hidFac[f.id])
          .map(f => `<span class="stat-chip">${esc(f.name || "—")}<button onclick="window.statHideFac('${jsAttr(f.id)}')" aria-label="إزالة">&times;</button></span>`).join("")
          || '<span class="stat-none">لا توجد منشآت</span>'}</div>
      </div>
      <div class="stat-pickrow">
        <label>الحلقات</label>
        <div class="stat-chips">${cur("circles")
          .filter(c => !STAT_STATE.hidCir[c.id])
          .map(c => `<span class="stat-chip">${esc(c.name || "—")}<button onclick="window.statHideCir('${jsAttr(c.id)}')" aria-label="إزالة">&times;</button></span>`).join("")
          || '<span class="stat-none">لا توجد حلقات</span>'}</div>
      </div>
    </div>

    <div class="stat-pickrow">
      <label>الإحصائيات (${on.length} / ${DEFS.length})</label>
      <div class="stat-chips">
        ${on.map(d => `<span class="stat-chip">${esc(d.h)}<button onclick="window.statRemove('${d.k}')" aria-label="إزالة">&times;</button></span>`).join("")}
        ${on.length < DEFS.length ? `<button class="stat-addall" onclick="window.statAddAll()">إظهار الكل</button>` : ""}
      </div>
    </div>

    <div class="stat-header">
      <div class="sh-logo"><img src="/logo-mark.svg" alt="" onerror="this.remove()"></div>
      <div class="sh-mid"><strong>${esc(cfg.docTitle || "تقرير الإحصائية الشاملة")}</strong><span>${esc(complexName(STATE.complexId) || "كل المجمعات")}</span></div>
      <div class="sh-date"><strong>تاريخ بداية ونهاية التقرير</strong><span>${dt}</span><span>${dt}</span></div>
    </div>

    ${on.map(d => `<section class="stat-sec${STAT_STATE.closed[d.k] ? " closed" : ""}">
      <button class="stat-sec-head" onclick="window.statToggle('${d.k}')">
        <span>${esc(d.h)}</span>${UP}
      </button>
      <div class="stat-sec-body">${statBody(d.k)}</div>
    </section>`).join("")}
  </div>`;
}

function adminStatistics() {
  const view = subParam("s") || "all";
  if (view === "facilities")
    return adminStatsAll({ title: "إحصائيات " + facWordAl(),
                           docTitle: "تقرير إحصائيات " + facWordAl(), defs: STAT_FAC_DEFS });
  if (view === "circles")
    return adminStatsAll({ title: "إحصائية الحلقات", docTitle: "تقرير إحصائية الحلقات", defs: STAT_CIR_DEFS });
  return adminStatsAll();
}


/* =========================================================================
   تقرير المنشآت — جدول واسع بأعمدة قابلة للفرز والتصفية والتصدير
   ========================================================================= */
const REP_STATE = { sort: null, dir: 1, filters: {}, page: 1, size: 10, cols: null, rows: null };

/* تعريف الأعمدة: k المفتاح · h العنوان · t النوع (n رقمي · p نسبة) · f قابل للتصفية */
const REP_FAC_COLS = [
  { k: "name",      h: "اسم المنشأة",   s: 1 },
  { k: "branch",    h: "اسم الفرع",     f: 1 },
  { k: "type",      h: "نوع المنشأة",   f: 1 },
  { k: "category",  h: "تصنيف المنشأة", f: 1 },
  { k: "manager",   h: "اسم المدير",    f: 1 },
  { k: "phone",     h: "جوال المدير" },
  { k: "circles",   h: "عدد الحلقات",   s: 1, t: "n" },
  { k: "teachers",  h: "عدد المعلمين",  s: 1, t: "n" },
  { k: "students",  h: "عدد الطلاب",    s: 1, t: "n" },
  { k: "activeStudents", h: "عدد الطلاب الفعالين", s: 1, t: "n" },
  { k: "attend",    h: "عدد الحضور",        s: 1, t: "n" },
  { k: "realDays",  h: "عدد الأيام الفعلية", s: 1, t: "n" },
  { k: "attendPct", h: "نسبة الحضور",   s: 1, t: "p" },
  { k: "minAttend", h: "أقل حضور",      s: 1, t: "n" },
  { k: "maxAttend", h: "أعلى حضور",     s: 1, t: "n" },
  { k: "hifz",      h: "أوجه الحفظ",            s: 1, t: "n" },
  { k: "hifzDone",  h: "أوجه الحفظ المنجزة",    s: 1, t: "n" },
  { k: "fix",       h: "أوجه التثبيت",          s: 1, t: "n" },
  { k: "fixDone",   h: "أوجه التثبيت المنجزة",  s: 1, t: "n" },
  { k: "rev",       h: "أوجه المراجعة",         s: 1, t: "n" },
  { k: "revDone",   h: "أوجه المراجعة المنجزة", s: 1, t: "n" },
  { k: "revTotal",  h: "إجمالي أوجه المراجعة المنجزة (تثبيت + مراجعة)", s: 1, t: "n" },
  { k: "achieve",   h: "مؤشر الإنجاز",              s: 1, t: "p" },
  { k: "planAvg",   h: "متوسط نسبة إنجاز الخطة",    s: 1, t: "p" },
  { k: "planHifz",  h: "نسبة إنجاز خطة الحفظ",      s: 1, t: "p" },
  { k: "planRev",   h: "نسبة إنجاز خطة المراجعة",   s: 1, t: "p" },
  { k: "planFix",   h: "نسبة إنجاز خطة التثبيت",    s: 1, t: "p" },
  { k: "pillars",     h: "عدد الأركان المطلوبة", s: 1, t: "n" },
  { k: "pillarsDone", h: "عدد الأركان المنجزة",  s: 1, t: "n" },
  { k: "quality",     h: "تقييم جودة الأداء",    s: 1, t: "n" },
  { k: "qualityText", h: "تقدير جودة الأداء",    f: 1 },
  { k: "exams",        h: "عدد الاختبارات",        s: 1, t: "n" },
  { k: "examStudents", h: "عدد الطلاب المختبرين",  s: 1, t: "n" },
  { k: "examCircles",  h: "عدد الحلقات المختبرة",  s: 1, t: "n" },
  { k: "examParts",    h: "إجمالي أجزاء الاختبارات", s: 1, t: "n" },
  { k: "examPass",     h: "نسبة نجاح الاختبارات",  s: 1, t: "p" },
  { k: "points",         h: "إجمالي عدد النقاط",   s: 1, t: "n" },
  { k: "pointStudents",  h: "طلاب لديهم نقاط",     s: 1, t: "n" },
  { k: "pointCircles",   h: "حلقات لديها نقاط",    s: 1, t: "n" },
  { k: "pointsUsed",     h: "النقاط المستخدمة",    s: 1, t: "n" },
  { k: "prizesWaiting",  h: "الجوائز في انتظار الاستبدال", s: 1, t: "n" },
  { k: "prizesAvail",    h: "عدد الجوائز المتاحة", s: 1, t: "n" },
  { k: "prizeStudents",  h: "عدد الطلاب لديهم جوائز", s: 1, t: "n" },
  { k: "prizeCircles",   h: "عدد الحلقات لديها جوائز", s: 1, t: "n" },
  { k: "prizesUsed",     h: "إجمالي عدد الجوائز المستبدلة", s: 1, t: "n" }
];

/* بناء صف بيانات لكل منشأة من قاعدة البيانات */
function repFacRows() {
  const out = [];
  const push = (item, kind) => {
    const cid = kind === "mosques" ? item.complexId : item.id;
    const circles  = cur("circles").filter(c => String(kind === "mosques" ? c.mosqueId : c.complexId) === String(item.id));
    const cIds     = circles.map(c => String(c.id));
    const students = cur("students").filter(st => cIds.indexOf(String(st.circleId)) > -1);
    const teachers = cur("teachers").filter(t => String(kind === "mosques" ? t.mosqueId : t.complexId) === String(item.id));
    const plans    = cur("plans").filter(pl => students.some(st => String(st.id) === String(pl.studentId)));

    const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
    const hifz = sum(plans, x => x.hifzTotal), hifzDone = sum(plans, x => x.hifzDone);
    const fix  = sum(plans, x => x.fixTotal),  fixDone  = sum(plans, x => x.fixDone);
    const rev  = sum(plans, x => x.revTotal),  revDone  = sum(plans, x => x.revDone);
    const pct  = (d, t) => t > 0 ? Math.round(d * 100 / t) : null;

    const att = cur("attendance") || [];
    const mine = att.filter(a => cIds.indexOf(String(a.circleId)) > -1);
    const present = mine.filter(a => a.status === "حاضر").length;
    const days = new Set(mine.map(a => a.date)).size;
    const perDay = {};
    mine.forEach(a => { if (a.status === "حاضر") perDay[a.date] = (perDay[a.date] || 0) + 1; });
    const vals = Object.values(perDay);

    const planAvg = pct(hifzDone + fixDone + revDone, hifz + fix + rev);

    out.push({
      _id: item.id, _kind: kind,
      name: item.name || "—",
      branch: kind === "mosques" ? (complexName(cid) || "—") : (item.name || "—"),
      type: item.type || "مدرسة قرآنية",
      category: item.category || "حلقات رجالية",
      manager: item.manager || "—",
      phone: item.phone || item.managerPhone || "—",
      circles: circles.length, teachers: teachers.length, students: students.length,
      activeStudents: students.filter(st => st.active !== false && st.status !== "متوقف").length,
      /* النسبةُ بالحاضر والمتأخّر كسائر النظام (٤٥٩) */
      attend: present, realDays: days,
      attendPct: pct(present + mine.filter(a => a.status === "متأخر").length, mine.length),
      minAttend: vals.length ? Math.min.apply(null, vals) : 0,
      maxAttend: vals.length ? Math.max.apply(null, vals) : 0,
      hifz, hifzDone, fix, fixDone, rev, revDone, revTotal: fixDone + revDone,
      achieve: planAvg, planAvg,
      planHifz: pct(hifzDone, hifz), planRev: pct(revDone, rev), planFix: pct(fixDone, fix),
      pillars: circles.length * 5, pillarsDone: 0,
      quality: planAvg == null ? 0 : planAvg,
      qualityText: kpiGrade(planAvg),
      exams: 0, examStudents: 0, examCircles: 0, examParts: 0, examPass: null,
      points: 0, pointStudents: 0, pointCircles: 0, pointsUsed: 0,
      prizesWaiting: 0, prizesAvail: 0, prizeStudents: 0, prizeCircles: 0, prizesUsed: 0
    });
  };
  repComplexes().forEach(x => push(x, "complexes"));
  cur("mosques").forEach(x => push(x, "mosques"));
  return out;
}

function repFmt(v, t) {
  if (v == null || v === "") return t === "p" ? "(-)" : "—";
  if (t === "p") return v + "%";
  return String(v);
}

/* تطبيق التصفية والفرز */
/* =========================================================================
   إخفاء الأعمدة
   -------------------------------------------------------------------------
   تقاريرُ الطلاب والمنشآت تحمل عشرين عموداً وأكثر، ولا يحتاجها أحدٌ كلَّها
   في وقتٍ واحد: من يريد الحضورَ لا يعنيه اسمُ الأب الإنجليزيّ.

   ما يُخفى يُحفظ لكلّ تقريرٍ على حدة — فالمنشآتُ لا ترث اختيارَ الطلاب.
   والعمودُ الأوّل لا يُخفى: بلا الاسم لا يُعرف السطرُ لمن.
   ========================================================================= */
const REP_HIDDEN = {};                    /* { تقرير: [مفاتيح] } */

function repKey() { return String(REP_STATE.title || "rep"); }

function repHidden() {
  const k = repKey();
  if (!REP_HIDDEN[k]) {
    try {
      const raw = localStorage.getItem("rep_hidden_" + k);
      REP_HIDDEN[k] = raw ? JSON.parse(raw) : [];
    } catch (e) { REP_HIDDEN[k] = []; }
  }
  return REP_HIDDEN[k];
}

function repSaveHidden() {
  try {
    localStorage.setItem("rep_hidden_" + repKey(), JSON.stringify(repHidden()));
  } catch (e) { softFail("repSaveHidden", e); }
}

/* (٦٤١) اللوحةُ تبقى مفتوحةً بعد كلّ اختيار: كانت إعادةُ الرسم تُغلقها مع كلّ عمود، فيُفتح لكلّ عمودٍ
   من جديد، والعمودُ المخفيّ في آخر الجدول العريض لا يُرى أثرُه — فتبدو الأعمدةُ كأنها لا تعمل.
   ويُحفظ موضعُ التمرير في القائمة كي لا تقفز إلى أوّلها */
let REP_COLS_KEEP = null;                 /* { scroll } ما دامت اللوحةُ مفتوحة */
function repColsKeep() {
  const l = document.querySelector(".rep-cols-panel .rcp-list");
  REP_COLS_KEEP = { scroll: l ? l.scrollTop : 0 };
}
function repColsRestore() {
  if (!REP_COLS_KEEP) return;
  const p = document.querySelector(".rep-cols-panel");
  if (!p) return;
  p.style.display = "block";
  const l = p.querySelector(".rcp-list");
  if (l) l.scrollTop = REP_COLS_KEEP.scroll || 0;
}

/* (٦٥٣) «عند الضغط … يرجع إلى الوراء — عايزه لمّا يحدّث يجيلي مكانَ ما أنا كنت واقف»: إعادةُ رسم
   التقرير (اختيارُ عمود، ترتيب، تصفية، حجمُ الصفحة) تُبقي مواضعَ التمرير كلَّها — الصفحة والجدول
   أفقياً وعمودياً — كما كانت. تُحفظ مواضعُ كلِّ ما كان مُمرَّراً بمفتاحه (الوسم والصنف وترتيبه)
   وتُردّ بعد الرسم */
function repScrollKeep() {
  const out = [];
  const keyOf = el => el.tagName + "." + String(el.className || "").trim().split(/\s+/).slice(0, 3).join(".");
  const seen = {};
  const all = [document.scrollingElement || document.documentElement].concat([].slice.call(document.querySelectorAll("body *")));
  all.forEach(el => {
    if (!el) return;
    const k = keyOf(el); seen[k] = (seen[k] || 0) + 1;
    if (el.scrollTop || el.scrollLeft) out.push({ k, i: seen[k], t: el.scrollTop, l: el.scrollLeft });
  });
  return out;
}
function repScrollRestore(list) {
  if (!list || !list.length) return;
  const keyOf = el => el.tagName + "." + String(el.className || "").trim().split(/\s+/).slice(0, 3).join(".");
  const seen = {}, map = {};
  list.forEach(x => { map[x.k + "#" + x.i] = x; });
  const all = [document.scrollingElement || document.documentElement].concat([].slice.call(document.querySelectorAll("body *")));
  all.forEach(el => {
    const k = keyOf(el); seen[k] = (seen[k] || 0) + 1;
    const x = map[k + "#" + seen[k]];
    if (x) { el.scrollTop = x.t; el.scrollLeft = x.l; }
  });
}
function repRemount() {
  const keep = repScrollKeep();
  if (REP_COLS_KEEP || document.querySelector('.rep-cols-panel[style*="block"]')) repColsKeep();
  mount();
  /* (٦٦٧) «عند الضغط على أيٍّ من الأزرار يختفي نصفُ النافذة ثمّ يظهر»: إعادةُ الرسم تُعيد
     حركةَ دخول الصفحة (.page pageIn و.stagger) فتومض اللوحةُ وما تحتها مع كلّ نقرة.
     فتُنهى تلك الحركاتُ فوراً على حالها الأخير — إعادةُ رسمٍ لا دخولُ صفحة. */
  try {
    document.querySelectorAll(".page, .page *").forEach(el => {
      if (el.getAnimations) el.getAnimations().forEach(an => { try { an.finish(); } catch (e) { softFail("repRemount", e); } });
    });
  } catch (e) { softFail("repRemount", e); }
  repColsRestore();
  repScrollRestore(keep);
  /* وما يُرسَم بعد إطارٍ (الرسومُ والعدّاداتُ المتحرّكة) لا يُزيح الموضع */
  requestAnimationFrame(() => repScrollRestore(keep));
}

window.repColToggle = function (k) {
  const h = repHidden();
  const i = h.indexOf(k);
  if (i > -1) h.splice(i, 1); else h.push(k);
  repSaveHidden();
  repColsKeep();
  repRemount();
};

window.repColsAll = function (on) {
  const all = REP_STATE.cols || [];
  REP_HIDDEN[repKey()] = on ? [] : all.slice(1).map(c => c.k);
  repSaveHidden();
  repColsKeep();
  repRemount();
};

/* الأعمدة المعروضة — يمرّ بها العرضُ والتصديرُ والطباعة */
function repCols() {
  const all = REP_STATE.cols || REP_FAC_COLS;
  const hid = repHidden();
  if (!hid.length) return all;
  /* الأوّل يبقى دائماً: بلا الاسم لا يُعرف السطرُ لمن */
  return all.filter((c, i) => i === 0 || hid.indexOf(c.k) === -1);
}

/* لوحة اختيار الأعمدة */
function repColsPanel() {
  const all = REP_STATE.cols || [];
  if (!all.length) return "";

  const hid = repHidden();
  const shown = all.length - hid.length;

  return `<div class="rep-cols-wrap">
    <button type="button" class="rep-cols-btn${hid.length ? " on" : ""}"
      onclick="window.repColsOpen(this)">
      ${ic("layers", 15)}
      <span>الأعمدة</span>
      <b>${toArabicDigits(shown)}/${toArabicDigits(all.length)}</b>
    </button>

    <div class="rep-cols-panel" style="display:${REP_COLS_KEEP ? "block" : "none"}">
      <div class="rcp-head">
        <button type="button" onclick="window.repColsAll(true)">إظهار الكل</button>
        <button type="button" onclick="window.repColsAll(false)">إخفاء الكل</button>
      </div>
      <div class="rcp-list">
        ${all.map((c, i) => {
          const on = i === 0 || hid.indexOf(c.k) === -1;
          return `<label class="rcp-row${on ? " on" : ""}${i === 0 ? " lock" : ""}">
            <input type="checkbox"${on ? " checked" : ""}${i === 0 ? " disabled" : ""}
              onchange="window.repColToggle('${jsAttr(c.k)}')">
            <span>${esc(c.h)}</span>
            ${i === 0 ? '<small>ثابت</small>' : ""}
          </label>`;
        }).join("")}
      </div>
    </div>
  </div>`;
}

window.repColsOpen = function (btn) {
  const p = btn.parentElement.querySelector(".rep-cols-panel");
  if (!p) return;
  const open = p.style.display !== "none";
  /* لوحاتٌ أخرى مفتوحة تُغلق: لا تتراكم فوق بعضها */
  document.querySelectorAll(".rep-cols-panel, .rep-fpanel").forEach(x => {
    x.style.display = "none";
  });
  p.style.display = open ? "none" : "block";
  REP_COLS_KEEP = open ? null : { scroll: 0 };
};

function repApply(rows) {
  let r = rows.slice();
  Object.keys(REP_STATE.filters).forEach(k => {
    const v = REP_STATE.filters[k];
    if (v) r = r.filter(x => String(x[k]) === v);
  });
  if (REP_STATE.sort) {
    const col = repCols().find(c => c.k === REP_STATE.sort) || {};
    r.sort((a, b) => {
      let x = a[REP_STATE.sort], y = b[REP_STATE.sort];
      if (col.t === "n" || col.t === "p") { x = Number(x) || 0; y = Number(y) || 0; return (x - y) * REP_STATE.dir; }
      return String(x == null ? "" : x).localeCompare(String(y == null ? "" : y), "ar") * REP_STATE.dir;
    });
  }
  return r;
}

window.repSort = function (k) {
  if (REP_STATE.sort === k) REP_STATE.dir = -REP_STATE.dir;
  else { REP_STATE.sort = k; REP_STATE.dir = 1; }
  repRemount();
};
window.repFilterOpen = function (k, btn) {
  document.querySelectorAll(".rep-fpanel").forEach(p2 => { if (p2.dataset.k !== k) p2.style.display = "none"; });
  const pan = document.querySelector('.rep-fpanel[data-k="' + k + '"]');
  if (pan) pan.style.display = pan.style.display === "block" ? "none" : "block";
};
window.repFilterSet = function (k, v) {
  if (v === "__all__") delete REP_STATE.filters[k]; else REP_STATE.filters[k] = v;
  REP_STATE.page = 1; repRemount();
};
window.repSize = function (n) { REP_STATE.size = Number(n) || 10; REP_STATE.page = 1; repRemount(); };
window.repPage = function (n) { REP_STATE.page = n; repRemount(); };

/* التصدير */
window.repExport = function (kind) {
  const rows = repApply((REP_STATE.rows || repFacRows)());
  if (kind === "print") { window.pdfPrint(); return; }

  if (kind === "copy") { tsvCopy([repCols().map(c => c.h)].concat(rows.map(r => repCols().map(c => r[c.k])))); return; }
  const head = repCols().map(c => c.h);
  const body = rows.map(r => repCols().map(c => {
    const v = r[c.k];
    return v == null ? "" : String(v);
  }));
  csvDownload([head].concat(body), (REP_STATE.title || "تقرير") + "-" + todayISO() + ".csv");
  showToast("تم تنزيل الملف", "success");
};

/* =========================================================================
   خياراتُ التقرير تبقى بعد التحديث
   -------------------------------------------------------------------------
   «المفروض يحدّث وتبقى الخيارات موجودة عشان ما أرجع كل شوي من البداية»:
   كانت المنشآتُ والحلقاتُ المختارة والتصفيةُ والفرزُ وعددُ الصفوف تعود إلى
   «الكلّ» مع كلّ تحديثٍ للصفحة (الأعمدةُ وحدها كانت تُحفظ). تُحفظ الآن في
   متصفّح المستخدم — لكلّ تقريرٍ تصفيتُه وفرزُه وعددُ صفوفه، والمنشآتُ
   والحلقاتُ المختارة للتقارير كلّها — ولكلّ حسابٍ على حدة.
   ========================================================================= */
function repLsKey(name) {
  const u = (STATE && STATE.user) || {};
  return "rep_" + name + "_" + String(u.uid || u.id || "");
}
function repLsGet(name) {
  try { const v = localStorage.getItem(repLsKey(name)); return v ? JSON.parse(v) : null; }
  catch (e) { return null; }
}
function repLsSet(name, v) {
  try { localStorage.setItem(repLsKey(name), JSON.stringify(v)); }
  catch (e) { /* التخزينُ محجوبٌ في هذا المتصفّح: تبقى الخياراتُ للجلسة وحدها */ }
}
function repStateSync() {
  const k = repKey();
  if (REP_STATE._loaded !== k) {
    REP_STATE._loaded = k;
    const v = repLsGet("view_" + k) || {};
    REP_STATE.filters = v.filters && typeof v.filters === "object" ? v.filters : {};
    REP_STATE.sort = v.sort || null; REP_STATE.dir = v.dir === -1 ? -1 : 1;
    REP_STATE.size = Number(v.size) || REP_STATE.size || 10; REP_STATE.page = 1;
  }
  if (!REP_PICK._loaded) {
    REP_PICK._loaded = true;
    const pk = repLsGet("pick") || {};
    if (pk.fac && typeof pk.fac === "object") REP_PICK.fac = pk.fac;
    if (pk.cir && typeof pk.cir === "object") REP_PICK.cir = pk.cir;
  }
  repLsSet("view_" + k, { filters: REP_STATE.filters, sort: REP_STATE.sort, dir: REP_STATE.dir, size: REP_STATE.size });
  repLsSet("pick", { fac: REP_PICK.fac, cir: REP_PICK.cir });
}

function repRender(cfg) {
  /* (٦٤١) تقريرٌ آخر: لا تُفتح له لوحةُ أعمدةِ التقرير السابق */
  if (REP_COLS_KEEP && String(REP_STATE.title || "") !== String(cfg.title || "")) REP_COLS_KEEP = null;
  REP_STATE.cols = cfg.cols; REP_STATE.rows = cfg.rows; REP_STATE.title = cfg.title;
  repStateSync();

  /* المعروضةُ وحدها تُرسم — والكاملةُ باقيةٌ في REP_STATE للوحة الاختيار */
  const COLS = repCols();
  const all = cfg.rows();
  const rows = repApply(all);
  const size = REP_STATE.size;
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(REP_STATE.page, pages);
  const view = rows.slice((page - 1) * size, page * size);

  const SORT = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3"/></svg>';
  const FUN  = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>';
  const CH   = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const CAL  = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';

  const head = COLS.map(c => {
    let tools = "";
    if (c.s) tools += `<button class="rep-ic${REP_STATE.sort === c.k ? " on" : ""}" onclick="window.repSort('${c.k}')" title="فرز">${SORT}</button>`;
    if (c.f) {
      const vals = [...new Set(all.map(r => String(r[c.k])))].filter(v => v && v !== "null" && v !== "undefined").sort();
      tools += `<button class="rep-ic${REP_STATE.filters[c.k] ? " on" : ""}" onclick="window.repFilterOpen('${c.k}',this)" title="تصفية">${FUN}</button>
        <div class="rep-fpanel" data-k="${c.k}" style="display:none">
          <div class="tb-opt" onclick="window.repFilterSet('${c.k}','__all__')">الكل</div>
          ${vals.map(v => `<div class="tb-opt${REP_STATE.filters[c.k] === v ? " sel" : ""}" onclick="window.repFilterSet('${c.k}','${jsAttr(v)}')">${esc(v)}</div>`).join("")}
        </div>`;
    }
    let agg = "";
    if (c.t === "p") {
      const vals = all.map(r => r[c.k]).filter(v => v != null && v !== "");
      agg = `<span class="rep-agg">(${vals.length ? Math.round(vals.reduce((a, b) => a + Number(b), 0) / vals.length) + "%" : "-"})</span>`;
    }
    return `<th><span class="rep-th">${tools}<span>${esc(c.h)}${agg}</span></span></th>`;
  }).join("");

  const body = view.length
    ? view.map(r => `<tr>${COLS.map(c =>
        `<td class="${c.t === "n" || c.t === "p" ? "pt-num" : ""}">${esc(repFmt(r[c.k], c.t))}</td>`).join("")}</tr>`).join("")
    : `<tr><td colspan="${COLS.length}" class="rep-empty">
        ${noDataIcon(54)}
        <span>لا توجد بيانات</span>
      </td></tr>`;

  const pager = pages > 1 ? `<div class="rep-pager">
      ${Array.from({ length: pages }, (_, i) => i + 1).map(n =>
        `<button class="rep-pg${n === page ? " on" : ""}" onclick="window.repPage(${n})">${n}</button>`).join("")}
    </div>` : "";

  const today = new Date();
  const dayName = ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"][today.getDay()];

  const picks = (cfg.picks || []).map(p2 => `<div class="rep-pick">
      <label>${esc(p2.label)} (${p2.count})</label>
      <button type="button" class="rep-pill wide"${p2.k ? ` onclick="window.repPickOpen('${p2.k}')"` : ""}><span>${esc(p2.value)}</span>${CH}</button>
    </div>`).join("");

  return `<div class="page">
    ${pageHead(cfg.title, "", backArrow())}
    ${repTermBar()}


    ${picks ? `<div class="rep-picks">${picks}</div>` : ""}

    <div class="rep-tools">
      ${repColsPanel()}
      <button class="rep-exp e-pdf" onclick="window.repExport('print')" title="تصدير PDF / طباعة">
        <svg viewBox="0 0 32 32" width="26" height="26" fill="none">
          <path d="M7 3.6h11.4L25 10.2V27a1.4 1.4 0 01-1.4 1.4H7A1.4 1.4 0 015.6 27V5A1.4 1.4 0 017 3.6z" fill="#fff" stroke="#d64541" stroke-width="1.7"/>
          <path d="M18.4 3.6V10h6.6" stroke="#d64541" stroke-width="1.7" stroke-linejoin="round"/>
          <rect x="4" y="16.4" width="20" height="8" rx="1.6" fill="#d64541"/>
          <text x="14" y="22.6" font-size="6" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">PDF</text>
          <circle cx="25.4" cy="6.6" r="4" fill="#d64541"/>
          <path d="M25.4 4.6v2.6M25.4 8.6h.02" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>
        </svg></button>
      <button class="rep-exp e-excel" onclick="window.repExport('csv')" title="تصدير Excel">
        <svg viewBox="0 0 32 32" width="26" height="26" fill="none">
          <path d="M9 3.6h10.4L26 10.2V27a1.4 1.4 0 01-1.4 1.4H9A1.4 1.4 0 017.6 27V5A1.4 1.4 0 019 3.6z" fill="#fff" stroke="#1c7578" stroke-width="1.7"/>
          <path d="M19.4 3.6V10H26" stroke="#1c7578" stroke-width="1.7" stroke-linejoin="round"/>
          <rect x="3" y="11" width="14" height="14" rx="2" fill="#1c7578"/>
          <path d="M7 14.6l6 6.8M13 14.6l-6 6.8" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>
        </svg></button>
      <button class="rep-exp e-copy" onclick="window.repExport('copy')" title="نسخ الجدول">
        <svg viewBox="0 0 32 32" width="26" height="26" fill="none">
          <rect x="5.4" y="4.6" width="9.6" height="22.8" rx="2.4" fill="#fff" stroke="#239fa3" stroke-width="1.8"/>
          <rect x="16.4" y="4.6" width="9.6" height="22.8" rx="2.4" fill="#e7fbfc" stroke="#239fa3" stroke-width="1.8"/>
          <path d="M25.6 15.4l4.2 4.2-6.4 6.4-4.4.4.4-4.4z" fill="#239fa3"/>
        </svg></button>
      <select class="rep-size" onchange="window.repSize(this.value)">
        ${[10, 25, 50, 100].map(n => `<option value="${n}"${n === size ? " selected" : ""}>${n}</option>`).join("")}
      </select>
      <span class="rep-count">${rows.length} ${esc(cfg.unit || "سجل")}</span>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable rep-table">
      <thead><tr>${head}</tr></thead><tbody>${body}</tbody>
    </table></div></div>
    ${pager}
  </div>`;
}

const REP_STU_COLS = [
  { k: "name", h: "الاسم", s: 1 },
  { k: "nameEn", h: "الاسم الانجليزي" },
  { k: "facility", h: "اسم المنشأة", f: 1 },
  { k: "facType", h: "نوع المنشأة", f: 1 },
  { k: "circleCat", h: "تصنيف الحلقة", f: 1 },
  { k: "gender", h: "الجنس", f: 1 },
  { k: "nationality", h: "الجنسية", f: 1 },
  { k: "birth", h: "تاريخ الميلاد" },
  { k: "age", h: "العمر", s: 1, t: "n" },
  { k: "username", h: "اسم المستخدم" },
  { k: "phone", h: "رقم الجوال" },
  { k: "guardianPhone", h: "جوال ولي الأمر" },
  /* العجزُ التراكمي: ما لم يُسمَّع ولم يُعوَّض — بالأوجه والصفحات والأيام */
  { k: "deficitFaces", h: "العجز (وجه)", t: "n" },
  { k: "deficitPages", h: "العجز (صفحة)", t: "n" },
  { k: "deficitDays", h: "أيام التأخّر", t: "n" },
  { k: "joined", h: "تاريخ الانضمام" },
  { k: "category", h: "تصنيف الطالب", f: 1 },
  { k: "state", h: "حالة الطالب", f: 1 },
  { k: "circle", h: "الحلقة", f: 1 },
  { k: "circleType", h: "نوع الحلقة", f: 1 },
  { k: "teacher", h: "اسم المعلم", f: 1 },
  { k: "circleTime", h: "وقت الحلقة" },
  { k: "circleDays", h: "أيام الحلقة" },
  { k: "recitePlan", h: "خطة التسميع" },
  { k: "hifzStart", h: "ابتداء الحفظ" },
  { k: "revStart", h: "ابتداء المراجعة" },
  { k: "program", h: "البرنامج", f: 1 },
  { k: "level", h: "المستوى", f: 1 },
  { k: "progress", h: "نسبة التقدم", s: 1, t: "p" },
  { k: "hifzPart", h: "جزء الحفظ" },
  { k: "revPart", h: "جزء المراجعة" },
  { k: "hifzDir", h: "إتجاه الحفظ" },
  { k: "revDir", h: "إتجاه المراجعة" },
  { k: "levelStart", h: "تاريخ بدء المستوى" },
  { k: "levelsDone", h: "المستويات المنجزة", s: 1, t: "n" },
  { k: "planAvg", h: "متوسط إنجاز الخطة", s: 1, t: "p" },
  { k: "daysLeft", h: "الأيام المتبقية", s: 1, t: "n" },
  { k: "levelPct", h: "نسبة إنجاز المستوى", s: 1, t: "p" },
  { k: "planHifz", h: "نسبة إنجاز خطة الحفظ", s: 1, t: "p" },
  { k: "planRev", h: "نسبة إنجاز خطة المراجعة", s: 1, t: "p" },
  { k: "planFix", h: "نسبة إنجاز خطة التثبيت", s: 1, t: "p" },
  { k: "hifz", h: "ع أوجه الحفظ", s: 1, t: "n" },
  { k: "hifzPages", h: "أرقام صفحات الحفظ" },
  { k: "rev", h: "ع أوجه المراجعة", s: 1, t: "n" },
  { k: "revPages", h: "أرقام صفحات المراجعة" },
  { k: "fix", h: "ع أوجه التثبيت", s: 1, t: "n" },
  { k: "hifzDone", h: "ع. أوجه الحفظ المنجزة", s: 1, t: "n" },
  { k: "fixDone", h: "ع. أوجه التثبيت المنجزة", s: 1, t: "n" },
  { k: "revDone", h: "ع. أوجه المراجعة المنجزة", s: 1, t: "n" },
  { k: "recHifz", h: "تسميعات الحفظ", s: 1, t: "n" },
  { k: "recRev", h: "تسميعات المراجعة", s: 1, t: "n" },
  { k: "recFix", h: "تسميعات التثبيت", s: 1, t: "n" },
  { k: "recNone", h: "عدد لم يتم التسميع", s: 1, t: "n" },
  { k: "recRepeat", h: "عدد إعادة التسميع", s: 1, t: "n" },
  { k: "pillars", h: "عدد الأركان المطلوبة", s: 1, t: "n" },
  { k: "pillarsDone", h: "عدد الأركان المنجزة", s: 1, t: "n" },
  { k: "lessonsHifz", h: "دروس الحفظ", s: 1, t: "n" },
  { k: "lessonsRev", h: "دروس المراجعة", s: 1, t: "n" },
  { k: "qPerf", h: "تقييم جودة الأداء", s: 1, t: "n" },
  { k: "qPerfText", h: "تقدير جودة الأداء", f: 1 },
  { k: "qHifz", h: "تقييم جودة الحفظ", s: 1, t: "n" },
  { k: "qHifzText", h: "تقدير جودة الحفظ", f: 1 },
  { k: "qRev", h: "تقييم جودة المراجعة", s: 1, t: "n" },
  { k: "qRevText", h: "تقدير جودة المراجعة", f: 1 },
  { k: "qFix", h: "تقييم جودة التثبيت", s: 1, t: "n" },
  { k: "qFixText", h: "تقدير جودة التثبيت", f: 1 },
  { k: "errors", h: "عدد الأخطاء", s: 1, t: "n" },
  { k: "attTotal", h: "إجمالي الحضور", s: 1, t: "n" },
  { k: "attDays", h: "ع ايام الحضور", s: 1, t: "n" },
  { k: "lateDays", h: "ع ايام التأخير", s: 1, t: "n" },
  { k: "absNoExcuse", h: "ع أيام غ بدون عذر", s: 1, t: "n" },
  { k: "absExcuse", h: "ع ايام غ بعذر", s: 1, t: "n" },
  { k: "attPct", h: "نسبة الحضور", s: 1, t: "p" },
  { k: "cardGold", h: "البطاقة الذهبية", s: 1, t: "n" },
  { k: "cardSilver", h: "البطاقة الفضية", s: 1, t: "n" },
  { k: "cardBronze", h: "البطاقة البرونزية", s: 1, t: "n" },
  { k: "cardGreen", h: "البطاقة الخضراء", s: 1, t: "n" },
  { k: "cardBlue", h: "البطاقة الزرقاء", s: 1, t: "n" },
  { k: "cardWhite", h: "البطاقة البيضاء", s: 1, t: "n" },
  { k: "cardYellow", h: "الكرت الأصفر", s: 1, t: "n" },
  { k: "cardOrange", h: "الكرت البرتقالي", s: 1, t: "n" },
  { k: "cardRed", h: "الكرت الأحمر", s: 1, t: "n" },
  { k: "cardBlack", h: "الكرت الأسود", s: 1, t: "n" },
  { k: "points", h: "النقاط", s: 1, t: "n" },
  { k: "balance", h: "الرصيد المتاح", s: 1, t: "n" },
  { k: "rank", h: "الترتيب", s: 1, t: "n" },
];

/* =========================================================================
   إحصاء الخطة — يُشتقّ من الواجبات
   -------------------------------------------------------------------------
   التقارير تقرأ hifzTotal و hifzDone و revTotal... من الخطة، ولا يكتبها شيءٌ
   في النظام كلّه: صفر مواضع. فالنِّسَب أصفارٌ دائماً وشاشات التقارير
   والإحصاءات تعرض جداول فارغةً وإن عمل الطالب شهراً.

   تُشتقّ هنا من الواجبات المرصودة — مصدرٌ واحد لا نسختان تتناقضان.
   ========================================================================= */
function planTally(plan, rng) {
  const out = { hifzTotal: 0, hifzDone: 0, revTotal: 0, revDone: 0,
                fixTotal: 0, fixDone: 0 };
  if (!plan || !plan.studentId) return out;

  /* (٦٤٤) مدىً اختياريّ {from, toCap}: واجباتُ تلك الأيّام وحدَها — للوحة التحكم حين يُختار يومٌ أو مدى */
  const mine = rng && rng.from
    ? (asgOf(plan.studentId)).filter(a => a && String(a.date) >= String(rng.from) &&
        String(a.date) <= String(rng.toCap || rng.to || rng.from))
    : asgTermOf(plan.studentId);

  mine.forEach(a => {
    const k = String(a.kind).replace("_makeup", "");
    const bucket = k.indexOf("hifz") === 0 ? "hifz"
                 : k.indexOf("fix") === 0 ? "fix"
                 : k.indexOf("rev") === 0 || k.indexOf("tilawah") === 0 ? "rev"
                 : "rev";                       /* الأنواع المخصَّصة مراجعةٌ حكماً */

    const want = Number(a.qty) || 0;
    /* المنجز: ما سُمّع فعلاً — الجلسات الجزئية بمقدارها لا بمطلوبها */
    const got = a.status === "done"
      ? (a.doneQty != null ? Number(a.doneQty) : want)
      : (Number(a.doneQty) || 0);

    out[bucket + "Total"] += want;
    out[bucket + "Done"] += got;
  });

  return out;
}

/* =========================================================================
   اختيارُ المنشآت والحلقات في التقارير (٤٢٧)
   -------------------------------------------------------------------------
   زرّا «إختر المنشأة» و«إختر الحلقة» كانا بشكل قائمةٍ منسدلة ولا يفعلان
   شيئاً، والتقريرُ يشمل الجميعَ دائماً. يفتح كلٌّ منهما الآن قائمةً
   بالخانات، ويُرشَّح التقريرُ بما يُختار. المحفوظُ هو المُستبعَد، فالأصلُ
   «الكلّ» كما كان، ويعود إليه بإعادة فتح الصفحة.
   ========================================================================= */
const REP_PICK = { fac: {}, cir: {} };
function repFacList() {
  return repComplexes().map(x => ({ k: "c:" + x.id, n: x.name }))
    .concat(cur("mosques").map(x => ({ k: "m:" + x.id, n: x.name })));
}
function repCirOk(c) {
  if (!c || REP_PICK.cir[String(c.id)]) return false;
  const m = cur("mosques").find(x => String(x.id) === String(c.mosqueId));
  if (m && REP_PICK.fac["m:" + m.id]) return false;
  const cx = c.complexId || (m && m.complexId);
  if (cx != null && cx !== "" && REP_PICK.fac["c:" + cx]) return false;
  return true;
}
function repStuOk(st) {
  const c = cur("circles").find(x => String(x.id) === String(st && st.circleId));
  if (c) return repCirOk(c);
  /* طالبٌ بلا حلقة يظهر ما دام لا ترشيح */
  return !Object.keys(REP_PICK.fac).length && !Object.keys(REP_PICK.cir).length;
}
function repPicks(facs, cirs) {
  const fOn = repFacList().filter(f => !REP_PICK.fac[f.k]).length;
  const cOn = cur("circles").filter(repCirOk).length;
  return [
    { k: "fac", label: "إختر المنشأة", count: facs, value: "المنشآت المختارة (" + fOn + ")" },
    { k: "cir", label: "إختر الحلقة",  count: cirs, value: "الحلقات المختارة (" + cOn + ")" }
  ];
}
window.repPickOpen = function (kind) {
  const isFac = kind === "fac";
  const list = isFac ? repFacList()
    : cur("circles").map(c => ({ k: String(c.id), n: c.name, off: !repCirOk(Object.assign({}, c, { id: "\u0000" })) }));
  const hid = REP_PICK[isFac ? "fac" : "cir"];
  const rows = list.map(it => `<label class="rep-pk-row${it.off ? " off" : ""}">
      <input type="checkbox" data-rp-item="${esc(it.k)}"${hid[it.k] ? "" : " checked"}>
      <span>${esc(it.n || "—")}</span>${it.off ? `<small>منشأتُها غير مختارة</small>` : ""}</label>`).join("");
  const body = list.length
    ? `<label class="rep-pk-row rep-pk-all"><input type="checkbox"${Object.keys(hid).length ? "" : " checked"}
         onchange="document.querySelectorAll('[data-rp-item]').forEach(b => { b.checked = this.checked; })">
         <span>تحديد الكل</span></label><div class="rep-pk-list">${rows}</div>`
    : emptyState(isFac ? "لا توجد منشآت" : "لا توجد حلقات", "");
  openModal(isFac ? "إختر المنشأة" : "إختر الحلقة", "يُرشَّح التقرير بما تختاره", body,
    `<button type="button" class="btn btn-primary" onclick="window.repPickApply('${isFac ? "fac" : "cir"}')">تطبيق</button>
     <button type="button" class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};
window.repPickApply = function (kind) {
  const boxes = Array.from(document.querySelectorAll("[data-rp-item]"));
  if (boxes.length && !boxes.some(b => b.checked)) { showToast("اختر واحداً على الأقلّ", "warn"); return; }
  const hid = {};
  boxes.forEach(b => { if (!b.checked) hid[b.dataset.rpItem] = true; });
  REP_PICK[kind === "fac" ? "fac" : "cir"] = hid;
  try { closeModal(); } catch (e) { softFail("repPickApply", e); }
  mount();
};

function repStuRows() {
  const zero = 0;
  return cur("students").filter(repStuOk).map(st => {
    const c  = cur("circles").find(x => String(x.id) === String(st.circleId)) || {};
    const t  = cur("teachers").find(x => String(x.id) === String(c.teacherId)) || {};
    const fac = cur("mosques").find(m => String(m.id) === String(c.mosqueId))
             || repComplexes().find(m => String(m.id) === String(c.complexId)) || {};
    const pl = cur("plans").find(x => String(x.studentId) === String(st.id)) || {};
    const pr = cur("programs").find(x => String(x.id) === String(pl.programId)) || {};
    const pct = (d, tt) => tt > 0 ? Math.round((Number(d) || 0) * 100 / tt) : null;

    /* المحفوظ في الخطة إن وُجد، وإلا المشتقّ من الواجبات — والثاني هو
       الواقع، إذ لا شيء يكتب الأوّل. */
    const ty = planTally(pl);
    const hifz = Number(pl.hifzTotal) || ty.hifzTotal, hifzDone = Number(pl.hifzDone) || ty.hifzDone;
    const rev  = Number(pl.revTotal)  || ty.revTotal,  revDone  = Number(pl.revDone)  || ty.revDone;
    const fix  = Number(pl.fixTotal)  || ty.fixTotal,  fixDone  = Number(pl.fixDone)  || ty.fixDone;
    const avg  = pct(hifzDone + revDone + fixDone, hifz + rev + fix);
    /* (C3 · K02 · Q8) تقدّمُ الخطة من مصدره الواحد planPctOf كقائمة الخطط وبطاقة المعلّم —
       كان هنا نسبةَ الواجبات المنجزة، فاختلف الرقمُ بين التقرير والقائمة للخطة نفسِها */
    const _pp = pl.studentId ? planPctOf(pl, st) : null;
    /* العجزُ يُقرأ من الواجبات لا من حقلٍ مخزَّن، فلا يتناقض مع مصدره */
    const _def = deficitOf(st.id);

    const att  = (cur("attendance") || []).filter(a => String(a.studentId) === String(st.id));
    const cnt  = k => att.filter(a => a.status === k).length;
    const present = cnt("حاضر"), late = cnt("متأخر"), exc = cnt("مستأذن"), abs = cnt("غائب");

    const age = st.birth ? Math.max(0, Math.floor((Date.now() - new Date(st.birth).getTime()) / 31557600000)) : null;
    const grade = v => kpiGrade(v);

    return {
      name: st.name || "—", nameEn: st.nameEn || "--",
      facility: fac.name || "—", facType: fac.type || "مدرسة قرآنية",
      circleCat: c.category || "بدون تصنيف",
      gender: st.gender || "ذكر", nationality: st.nationality || "المملكة العربية السعودية",
      birth: st.birth || "—", age: age, username: st.username || st.email || "—",
      phone: st.phone || "—", guardianPhone: st.guardianPhone || "—",
      deficitFaces: _def.faces, deficitPages: _def.pages, deficitDays: _def.days,
      joined: st.joined || st.createdAt || "—",
      category: st.category || "بدون تصنيف",
      state: st.active === false || st.status === "متوقف" ? "متوقف" : "فعال",
      circle: c.name || "—", circleType: c.type || "حلقة تحفيظ", teacher: t.name || "—",
      circleTime: c.time || "—", circleDays: Array.isArray(c.days) ? c.days.join("، ") : (c.days || "—"),
      recitePlan: pl.reciteMode || "—", hifzStart: pl.hifzFrom || "—", revStart: pl.revFrom || "—",
      program: pr.name || "—", level: pl.level || "—", progress: _pp,
      hifzPart: pl.hifzPart || "—", revPart: pl.revPart || "—",
      hifzDir: pl.hifzDir || "—", revDir: pl.revDir || "—",
      levelStart: pl.levelStart || "—", levelsDone: Number(pl.levelsDone) || zero,
      planAvg: _pp, daysLeft: Number(pl.daysLeft) || zero, levelPct: pct(pl.levelDone, pl.levelTotal),
      planHifz: pct(hifzDone, hifz), planRev: pct(revDone, rev), planFix: pct(fixDone, fix),
      hifz, hifzPages: pl.hifzPages || "—", rev, revPages: pl.revPages || "—", fix,
      hifzDone, fixDone, revDone,
      recHifz: zero, recRev: zero, recFix: zero, recNone: zero, recRepeat: zero,
      pillars: zero, pillarsDone: zero, lessonsHifz: zero, lessonsRev: zero,
      qPerf: avg == null ? zero : avg, qPerfText: grade(avg),
      qHifz: pct(hifzDone, hifz) || zero, qHifzText: grade(pct(hifzDone, hifz)),
      qRev: pct(revDone, rev) || zero,   qRevText: grade(pct(revDone, rev)),
      qFix: pct(fixDone, fix) || zero,   qFixText: grade(pct(fixDone, fix)),
      errors: zero,
      attTotal: att.length, attDays: present, lateDays: late,
      /* النسبةُ بالحاضر والمتأخّر كسائر النظام — كانت بالحاضر وحده (٤٥٩) */
      absNoExcuse: abs, absExcuse: exc, attPct: pct(present + late, present + late + abs),
      cardGold: zero, cardSilver: zero, cardBronze: zero, cardGreen: zero,
      cardBlue: zero, cardWhite: zero, cardYellow: zero, cardOrange: zero,
      cardRed: zero, cardBlack: zero,
      points: zero, balance: zero, rank: zero
    };
  });
}

function adminRepStudents() {
  const facs = repComplexes().length + cur("mosques").length;
  return repRender({
    title: "تقرير الطلاب", unit: "طالب/ة", cols: REP_STU_COLS, rows: repStuRows,
    picks: repPicks(facs, cur("circles").length)
  });
}

const REP_CIR_COLS = [
  { k: "name", h: "اسم الحلقة", s: 1 },
  { k: "facility", h: "اسم المنشأة", s: 1, f: 1 },
  { k: "branch", h: "اسم الفرع", s: 1, f: 1 },
  { k: "manager", h: "اسم المدير", f: 1 },
  { k: "managerPhone", h: "جوال المدير" },
  { k: "teacher", h: "اسم المعلم", f: 1 },
  { k: "time", h: "وقت الحلقة" },
  { k: "days", h: "أيام الحلقة" },
  { k: "daysCount", h: "ع.أيام الحلقة", s: 1, t: "n" },
  { k: "cap", h: "الحد الأعلى", s: 1, t: "n" },
  { k: "type", h: "نوع الحلقة", f: 1 },
  { k: "category", h: "تصنيف الحلقة", f: 1 },
  { k: "enrolled", h: "المسجلين حالياً", s: 1, t: "n" },
  { k: "attend", h: "الحضور", s: 1, t: "n" },
  { k: "attendAvg", h: "متوسط الحضور", s: 1, t: "n" },
  { k: "attendPct", h: "نسبة الحضور", s: 1, t: "p" },
  { k: "late", h: "التأخر", s: 1, t: "n" },
  { k: "absent", h: "الغياب", s: 1, t: "n" },
  { k: "excused", h: "الاستئذان", s: 1, t: "n" },
  { k: "realDays", h: "ع.الأيام الفعلية", s: 1, t: "n" },
  { k: "workDays", h: "ع.أيام العمل", s: 1, t: "n" },
  { k: "lastAtt", h: "تاريخ آخر تحضير" },
  { k: "hifz", h: "أوجه الحفظ", s: 1, t: "n" },
  { k: "hifzDone", h: "أوجه الحفظ المنجزة", s: 1, t: "n" },
  { k: "fix", h: "أوجه التثبيت", s: 1, t: "n" },
  { k: "fixDone", h: "أوجه التثبيت المنجزة", s: 1, t: "n" },
  { k: "rev", h: "أوجه المراجعة", s: 1, t: "n" },
  { k: "revDone", h: "أوجه المراجعة المنجزة", s: 1, t: "n" },
  { k: "revTotal", h: "إجمالي أوجه المراجعة المنجزة (تثبيت + مراجعة)", s: 1, t: "n" },
  { k: "achieve", h: "مؤشر الإنجاز", s: 1, t: "p" },
  { k: "planAvg", h: "متوسط نسبة إنجاز الخطة", s: 1, t: "p" },
  { k: "planHifz", h: "نسبة إنجاز خطة الحفظ", s: 1, t: "p" },
  { k: "planRev", h: "نسبة إنجاز خطة المراجعة", s: 1, t: "p" },
  { k: "planFix", h: "نسبة إنجاز خطة التثبيت", s: 1, t: "p" },
  { k: "recHifz", h: "تسميع الحفظ", s: 1, t: "n" },
  { k: "recRev", h: "تسميع المراجعة", s: 1, t: "n" },
  { k: "recFix", h: "تسميع التثبيت", s: 1, t: "n" },
  { k: "recNone", h: "عدد لم يتم التسميع", s: 1, t: "n" },
  { k: "recRepeat", h: "عدد إعادة التسميع", s: 1, t: "n" },
  { k: "levelsDone", h: "ع.المستويات المنجزة", s: 1, t: "n" },
  { k: "programs", h: "ع.البرامج التعليمية", s: 1, t: "n" },
  { k: "levels", h: "ع.المستويات", s: 1, t: "n" },
  { k: "quality", h: "تقييم جودة الأداء", s: 1, t: "n" },
  { k: "qualityText", h: "تقدير جودة الأداء", f: 1 },
  { k: "errors", h: "عدد الأخطاء", s: 1, t: "n" },
  { k: "exams", h: "عدد الاختبارات", s: 1, t: "n" },
  { k: "examStudents", h: "عدد الطلاب المختبرين", s: 1, t: "n" },
  { k: "examParts", h: "إجمالي أجزاء الاختبارات", s: 1, t: "n" },
  { k: "examAvg", h: "متوسط درجات الاختبارات", s: 1, t: "n" }
];

function repCirRows() {
  const zero = 0;
  return cur("circles").filter(repCirOk).map(c => {
    const mosque = cur("mosques").find(m => String(m.id) === String(c.mosqueId));
    const cx = repComplexes().find(x => String(x.id) === String(c.complexId || (mosque && mosque.complexId)));
    const fac = mosque || cx || {};
    const t = cur("teachers").find(x => String(x.id) === String(c.teacherId)) || {};
    const students = cur("students").filter(st => String(st.circleId) === String(c.id));
    const plans = cur("plans").filter(pl => students.some(st => String(st.id) === String(pl.studentId)));

    const sum = (a, f) => a.reduce((x, y) => x + (Number(f(y)) || 0), 0);
    /* (C3) الحقولُ المخزَّنة لا يكتبها شيء — المشتقُّ من الواجبات حيث تكون فارغةً، كتقرير الطلاب */
    const tl = plans.map(x => (Number(x.hifzTotal) || Number(x.revTotal) || Number(x.fixTotal))
      ? x : Object.assign({}, x, planTally(x)));
    const hifz = sum(tl, x => x.hifzTotal), hifzDone = sum(tl, x => x.hifzDone);
    const fix  = sum(tl, x => x.fixTotal),  fixDone  = sum(tl, x => x.fixDone);
    const rev  = sum(tl, x => x.revTotal),  revDone  = sum(tl, x => x.revDone);
    const pct  = (d, tt) => tt > 0 ? Math.round(d * 100 / tt) : null;
    const avg  = pct(hifzDone + fixDone + revDone, hifz + fix + rev);
    /* (C3 · Q8) متوسّطُ تقدّم خطط الحلقة من planPctOf — الرقمُ نفسُه في تقرير الطلاب والقائمة */
    const _ppv = plans.filter(x => x.studentId).map(x => planPctOf(x));
    const _pp = _ppv.length ? Math.round(_ppv.reduce((a, b) => a + b, 0) / _ppv.length) : null;

    const att = (cur("attendance") || []).filter(a => String(a.circleId) === String(c.id));
    const cnt = k => att.filter(a => a.status === k).length;
    const present = cnt("حاضر");
    const dates = [...new Set(att.map(a => a.date))].sort();
    const grade = v => kpiGrade(v);
    const days = Array.isArray(c.days) ? c.days : (c.days ? String(c.days).split(/[،,]/) : []);

    return {
      name: c.name || "—",
      facility: fac.name || "—",
      branch: cx ? cx.name : (fac.name || "—"),
      manager: fac.manager || "—",
      managerPhone: fac.phone || fac.managerPhone || "—",
      teacher: t.name || "—",
      time: c.time || "—",
      days: days.length ? days.join("، ") : "—",
      daysCount: days.length,
      cap: Number(c.capacity || c.max) || zero,
      type: c.type || "حلقة تحفيظ",
      category: c.category || "بدون تصنيف",
      enrolled: students.length,
      attend: present,
      attendAvg: dates.length ? Math.round(present / dates.length) : zero,
      /* النسبةُ بالحاضر والمتأخّر كسائر النظام (٤٥٩) */
      attendPct: pct(present + att.filter(a => a.status === "متأخر").length, att.length),
      late: cnt("متأخر"), absent: cnt("غائب"), excused: cnt("مستأذن"),
      realDays: dates.length, workDays: days.length * 4,
      lastAtt: dates.length ? dates[dates.length - 1] : "—",
      hifz, hifzDone, fix, fixDone, rev, revDone, revTotal: fixDone + revDone,
      achieve: avg, planAvg: _pp,
      planHifz: pct(hifzDone, hifz), planRev: pct(revDone, rev), planFix: pct(fixDone, fix),
      recHifz: zero, recRev: zero, recFix: zero, recNone: zero, recRepeat: zero,
      levelsDone: sum(plans, x => x.levelsDone),
      programs: [...new Set(plans.map(x => x.programId).filter(Boolean))].length,
      levels: [...new Set(plans.map(x => x.level).filter(Boolean))].length,
      quality: avg == null ? zero : avg, qualityText: grade(avg),
      errors: zero, exams: zero, examStudents: zero, examParts: zero, examAvg: zero
    };
  });
}

function adminRepCircles() {
  const facs = repComplexes().length + cur("mosques").length;
  const cir = cur("circles").length;
  return repRender({
    title: "تقرير الحلقات", unit: "حلقة", cols: REP_CIR_COLS, rows: repCirRows,
    picks: repPicks(facs, cir)
  });
}

const REP_REC_COLS = [
  { k: "student", h: "اسم الطالب", s: 1, f: 1 },
  { k: "level", h: "المستوى", s: 1, f: 1 },
  { k: "progress", h: "نسبة التقدم", s: 1, t: "p" },
  { k: "attDays", h: "ع.أيام الحضور", s: 1, t: "n" },
  { k: "lateDays", h: "ع.أيام التأخير", s: 1, t: "n" },
  { k: "excDays", h: "ع.أيام الاستئذان", s: 1, t: "n" },
  { k: "absDays", h: "ع.أيام الغياب", s: 1, t: "n" },
  { k: "attTotal", h: "إجمالي الحضور", s: 1, t: "n" },
  { k: "lastAtt", h: "آخر تاريخ حضور" },
  { k: "hifz", h: "أوجه الحفظ", s: 1, t: "n" },
  { k: "hifzDone", h: "أوجه الحفظ المنجزة", s: 1, t: "n" },
  { k: "fix", h: "أوجه التثبيت", s: 1, t: "n" },
  { k: "fixDone", h: "أوجه التثبيت المنجزة", s: 1, t: "n" },
  { k: "rev", h: "أوجه المراجعة", s: 1, t: "n" },
  { k: "revDone", h: "أوجه المراجعة المنجزة", s: 1, t: "n" },
  { k: "revTotal", h: "إجمالي أوجه المراجعة المنجزة (تثبيت + مراجعة)", s: 1, t: "n" },
  { k: "planHifz", h: "نسبة إنجاز خطة الحفظ", s: 1, t: "p" },
  { k: "planRev", h: "نسبة إنجاز خطة المراجعة", s: 1, t: "p" },
  { k: "planFix", h: "نسبة إنجاز خطة التثبيت", s: 1, t: "p" },
  { k: "planAvg", h: "متوسط نسبة إنجاز الخطة", s: 1, t: "p" },
  { k: "lessons", h: "عدد الدروس المسجلة", s: 1, t: "n" },
  { k: "perf", h: "تقييم الأداء", s: 1, t: "n" },
  { k: "quality", h: "تقييم جودة الأداء", s: 1, t: "n" },
  { k: "qualityText", h: "تقدير جودة الأداء", s: 1, f: 1 },
  { k: "levelsDone", h: "المستويات المنجزة", s: 1, t: "n" }
];

/* =========================================================================
   عتبات التقدير
   -------------------------------------------------------------------------
   كانت ٨٥ و ٧٠ و ٥٠ مكتوبة بخطّ اليد في أربعة مواضع، فلا تستطيع الإدارة
   تغييرها. تُقرأ الآن من الإعدادات، وتسقط على القيم الأصلية إن لم تُضبط.
   ========================================================================= */
function kpiThreshold(k, d) {
  const v = (typeof DB !== "undefined" && DB.settings) ? Number(DB.settings[k]) : NaN;
  return isFinite(v) && v > 0 && v <= 100 ? v : d;
}

function kpiGrade(v) {
  if (v == null || v === "") return "—";
  v = Number(v);
  if (!isFinite(v)) return "—";
  return v >= kpiThreshold("kpiTop", 85)  ? "ممتاز"
       : v >= kpiThreshold("kpiGood", 70) ? "جيد جداً"
       : v >= kpiThreshold("kpiFair", 50) ? "جيد" : "يحتاج متابعة";
}

/* =========================================================================
   درجة التسميع: نصّاً كانت أو رقماً
   -------------------------------------------------------------------------
   شاشة التسميع تحفظ الدرجة تقديراً نصّياً:  grade: "ممتاز"
   وتقرير «سجل التسميع» كان يقرؤها رقماً:   Number(r.grade) → NaN
   فتُفلتر كل الدرجات ويبقى عمود الأداء صفراً مهما رُصد من جلسات.

   السلّم هنا يحوّل التقدير إلى نسبة. والتقدير غير المعروف يُهمل ولا
   يُحتسب صفراً، كي لا يهبط متوسط الطالب بسبب تقدير لم نفهمه.
   ========================================================================= */
const RECITE_SCALE = {
  "ممتاز مرتفع": 98, "ممتاز": 95, "متقن": 95,
  "جيد جداً": 80, "جيد جدا": 80,
  "جيد": 65, "مقبول": 55, "ناجح": 70,
  "ضعيف": 35, "غير متقن": 40,
  "لم يسمّع": 0, "لم يسمع": 0, "راسب": 0
};

function reciteScore(r) {
  if (!r) return null;

  /* حقل score الرقمي إن وُجد، وإلا grade — وقد يكون رقماً أيضاً */
  const raw = r.score != null && r.score !== "" ? r.score : r.grade;
  const n = Number(raw);
  if (isFinite(n) && String(raw).trim() !== "") return n;

  const w = String(r.grade || "").trim();
  return RECITE_SCALE[w] != null ? RECITE_SCALE[w] : null;
}

/* =========================================================================
   فلتر الفترة في التقارير
   -------------------------------------------------------------------------
   التقارير كانت تجمع كل السجلات مهما تباعدت فتراتها، فيختلط إنجاز فصلٍ
   بفصل ويظهر متوسّط لا يصف شيئاً. الفراغ يعني «كل الفترات» عمداً — فمن
   أراد المجموع التراكمي وجده.
   ========================================================================= */
const REPT = { term: "" };

window.repTermSet = function (v) { REPT.term = String(v || ""); mount(); };

/* يُنادى من التقارير: يُرشِّح أي قائمة سجلات بالفترة المختارة */
function byTerm(list) {
  if (!REPT.term) return list || [];
  return (list || []).filter(r => inTerm(r, REPT.term));
}

/* شريط الاختيار — يُعرض فوق التقرير */
function repTermBar() {
  const terms = cur("terms") || [];
  if (terms.length < 2) return "";     /* فترة واحدة: لا معنى للفرز */

  const act = activeTerm();
  return `<div class="rep-terms">
    <span class="rep-terms-lbl">الفترة</span>
    <button type="button" class="rep-term${!REPT.term ? " on" : ""}"
      onclick="window.repTermSet('')">الكل</button>
    ${terms.map(t => `<button type="button" class="rep-term${
      String(REPT.term) === String(t.id) ? " on" : ""}"
      onclick="window.repTermSet('${jsAttr(t.id)}')">${esc(t.name)}${
      act && String(act.id) === String(t.id) ? " ●" : ""}</button>`).join("")}
  </div>`;
}

function repRecRows() {
  /* الفترة المختارة وحدها: كان التقرير يجمع كل الفترات فيختلط إنجاز
     فصلٍ بفصل ويظهر متوسّط لا يصف شيئاً. */
  const recs = byTerm(curAll("recitations"));
  return cur("students").filter(repStuOk).map(st => {
    const pl = cur("plans").find(x => String(x.studentId) === String(st.id)) || {};
    const mine = recs.filter(r => String(r.studentId) === String(st.id));
    const pct = (d, t) => t > 0 ? Math.round((Number(d) || 0) * 100 / t) : null;

    /* (C3) المخزَّنُ إن وُجد وإلّا المشتقُّ من الواجبات — كتقرير الطلاب؛ كان يُقرأ المخزَّنُ وحده فيظهر «—» */
    const ty = planTally(pl);
    const hifz = Number(pl.hifzTotal) || Number(ty.hifzTotal) || 0, hifzDone = Number(pl.hifzDone) || Number(ty.hifzDone) || 0;
    const rev  = Number(pl.revTotal)  || Number(ty.revTotal)  || 0, revDone  = Number(pl.revDone)  || Number(ty.revDone)  || 0;
    const fix  = Number(pl.fixTotal)  || Number(ty.fixTotal)  || 0, fixDone  = Number(pl.fixDone)  || Number(ty.fixDone)  || 0;
    const avg  = pct(hifzDone + revDone + fixDone, hifz + rev + fix);
    /* (C3 · Q8) تقدّمُ الخطة من planPctOf كتقرير الطلاب والقائمة */
    const _pp = pl.studentId ? planPctOf(pl, st) : null;

    const att = byTerm(curAll("attendance") || []).filter(a => String(a.studentId) === String(st.id));
    const cnt = k => att.filter(a => a.status === k).length;
    const dates = att.filter(a => a.status === "حاضر").map(a => a.date).sort();
    const grade = v => kpiGrade(v);
    /* كان: Number(r.grade) — والدرجة نصّ، فتُفلتر كلها ويبقى الأداء صفراً */
    const marks = mine.map(reciteScore).filter(v => v != null);
    const perf = marks.length ? Math.round(marks.reduce((a, b) => a + b, 0) / marks.length) : null;

    return {
      student: st.name || "—", level: pl.level || "—", progress: _pp,
      attDays: cnt("حاضر"), lateDays: cnt("متأخر"), excDays: cnt("مستأذن"), absDays: cnt("غائب"),
      attTotal: att.length, lastAtt: dates.length ? dates[dates.length - 1] : "—",
      hifz, hifzDone, fix, fixDone, rev, revDone, revTotal: fixDone + revDone,
      planHifz: pct(hifzDone, hifz), planRev: pct(revDone, rev),
      planFix: pct(fixDone, fix), planAvg: _pp,
      lessons: mine.length,
      perf: perf == null ? 0 : perf,
      quality: avg == null ? 0 : avg, qualityText: grade(avg),
      levelsDone: Number(pl.levelsDone) || 0
    };
  });
  /* كان هنا فلتر يحذف كل طالب بلا تسميع ولا خطة ولا حضور، فإن كان
     الجميع كذلك ظهر الجدول فارغاً بلا سبب. الصفر المكتوب يُقرأ،
     والصفّ المحذوف لا يُفرّق بين «لا بيانات» و«لا طلاب». */
}

function adminRepRecitation() {
  const facs = repComplexes().length + cur("mosques").length;
  const cir = cur("circles");
  return repRender({
    title: "سجل التسميع", unit: "طالب/ة", cols: REP_REC_COLS, rows: repRecRows,
    picks: repPicks(facs, cir.length)
  });
}

/* =========================================================================
   تسميةُ المنشآت في عين الناظر
   -------------------------------------------------------------------------
   «غيّر اسم تقارير المنشآت إلى تقارير المساجد وإحصائيات المنشآت إلى
   إحصائيات المساجد — واحرص أن يكون ذلك في مدير المجمّعات فقط.»

   فمديرُ المجمّع لا يرى «منشآت» وإنّما مساجدَ مجمّعِه، ومديرُ النظام يرى
   المنشآتِ كلَّها على اختلافها. والشاشةُ واحدةٌ والبياناتُ واحدة: الاسمُ
   وحدَه يتبع الدور، ولا يتغيّر عند غيره.
   ========================================================================= */
function facWordAl() {
  const r = meUser().role || "";
  return (isComplexMgr(r)) ? "المساجد" : "المنشآت";
}
function facWordOne() {
  const r = meUser().role || "";
  return (isComplexMgr(r)) ? "مسجد" : "منشأة";
}

function adminRepFacilities() {
  return repRender({ title: "تقرير " + facWordAl(), unit: facWordOne(),
                     cols: REP_FAC_COLS, rows: repFacRows });
}

function adminReports() {
  /* الفرع المطلوب من القائمة الجانبية: facilities | students | circles | recitation */
  const R = subParam("r");
  if (R === "facilities") return adminRepFacilities();
  if (R === "students")   return adminRepStudents();
  if (R === "circles")    return adminRepCircles();
  if (R === "recitation") return adminRepRecitation();
  const R_TITLE = { facilities: "تقارير " + facWordAl(), students: "تقارير الطلاب / ات",
                    circles: "تقارير الحلقات", recitation: "سجل التسميع" };
  const R_KEEP = { facilities: ["المنشآت","المجمع","الحلقات"], students: ["الطلاب","الطالب"],
                   circles: ["الحلقات","الحلقة"], recitation: ["التسميع","الحفظ","المتأخرين"] };
  const reports = [
    { name: "تقرير الحضور اليومي", desc: "ملخص حضور وغياب الطلاب لليوم الحالي", date: "اليوم", ico: "attend", t: "t-teal" },
    { name: "تقرير تقدم الخطط", desc: "نسب إنجاز الخطط حسب البرنامج والمستوى", date: "اليوم", ico: "plan", t: "t-gold" },
    { name: "تقرير الطلاب المتأخرين", desc: "متأخرات الحفظ والتعويض المفتوحة", date: "اليوم", ico: "clock", t: "t-amber" },
    { name: "تقرير أداء المعلمين", desc: "الجلسات المعتمدة ومعدل الإنجاز", date: "هذا الأسبوع", ico: "teacher", t: "t-purple" },
    { name: "تقرير الحلقات", desc: "أداء الحلقات ونسب حضورها", date: "أمس", ico: "book", t: "t-teal" },
    { name: "تقرير الطلاب حسب البرنامج", desc: "توزيع الطلاب على البرامج القرآنية", date: "اليوم", ico: "layers", t: "t-blue" }
  ];

  const shown = R && R_KEEP[R]
    ? reports.filter(x => R_KEEP[R].some(k => (x.name + " " + x.desc).indexOf(k) > -1))
    : reports;
  const cards = shown.map(r => `<div class="card">
    <div style="display:flex;gap:11px;align-items:center;margin-bottom:11px">
      <div class="kpi-ico ${r.t}" style="margin:0">${ic(r.ico, 20)}</div>
      <div><strong style="font-size:14.5px">${esc(r.name)}</strong><div class="muted" style="font-size:11.5px">آخر إصدار: ${esc(r.date)}</div></div>
    </div>
    <p class="muted" style="font-size:13px;margin-bottom:14px">${esc(r.desc)}</p>
    <div class="row-actions">
      <button class="btn btn-soft btn-sm" data-action="modal-report" data-name="${esc(r.name)}">${ic("eye", 15)} عرض التقرير</button>
      <button class="btn btn-ghost btn-sm" data-action="export-report" data-name="${esc(r.name)}">${ic("download", 15)} تصدير</button>
    </div>
  </div>`).join("");
  return `<div class="page">
    ${pageHead(R_TITLE[R] || "التقارير والإحصائيات", "تقارير دورية وتفصيلية عن الحلقات والطلاب")}
    <div class="grid g-3 stagger">${cards}</div>
  </div>`;
}

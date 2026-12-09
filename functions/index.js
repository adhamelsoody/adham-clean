/* =========================================================================
   functions/index.js — إدارة حسابات الدخول
   -------------------------------------------------------------------------
   خمس عمليات لا يستطيع المتصفح تنفيذها، لأن عميل Firebase لا يملك صلاحية
   على حسابات غير حسابه. كلها تتحقق من هوية المنادي وصلاحيته أولاً.

     deleteUserFully   حذف المستند وحساب الدخول معاً — كان الحساب يبقى
                       قادراً على الدخول بعد حذف المستخدم من النظام.
     updateUserLogin   تعديل البريد أو رقم الهوية في المستند وفي Authentication
                       معاً — كان المستخدم يجد نفسه يدخل بالبريد القديم.
                       ويعيّن كلمةَ مرورٍ جديدةً للمدير وحده: القديمةُ لا
                       تُقرأ ولا تُخزَّن، فالتسليمُ بتعيينِ جديدةٍ لا بعرضها.
     resetPasswordSMS  إعادة تعيين كلمة المرور بعد التحقق من الجوال برمز SMS.
     listOrphans       كشف الحسابات اليتيمة في الاتجاهين.
     approveUser       اعتماد حساب معلّق وتفعيله بدور محدَّد.

   يتطلب خطة Blaze. النشر:  firebase deploy --only functions
   ========================================================================= */
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();
const auth = admin.auth();

const REGION = "europe-west1";
const opts = { region: REGION, cors: true };

/* ------------------------------------------------------------------
   أدوات مشتركة
   ------------------------------------------------------------------ */
async function profileOf(uid) {
  if (!uid) return null;
  const s = await db.doc(`users/${uid}`).get();
  return s.exists ? s.data() : null;
}

/** المنادي مدير فعّال؟ */
async function requireAdmin(req) {
  const uid = req.auth && req.auth.uid;
  if (!uid) throw new HttpsError("unauthenticated", "سجّل الدخول أولاً.");
  const p = await profileOf(uid);
  if (!p || p.active === false) throw new HttpsError("permission-denied", "حسابك موقوف.");
  if (p.role !== "admin" && p.role !== "owner") {
    throw new HttpsError("permission-denied", "هذه العملية للمدير وحده.");
  }
  return { uid, profile: p };
}

/* (٧٣٣) مديرُ المسجد ومديرُ المجمّع يديران حساباتِ منشأتهما بلا رجوعٍ إلى مدير النظام:
   تعيينُ كلمة المرور وحذفُ الحساب — للأدوار التي يملكان منحَها (كـ grantableRoles في
   firestore.rules و GRANTABLE في app.js)، ولحسابٍ داخل منشأتهما وحدَها. */
const MGR_GRANTABLE = {
  complexManager: ["mosqueManager", "supervisor", "teacher", "parent", "student", "donor"],
  mosqueManager:  ["supervisor", "teacher", "parent", "student"]
};
function listOf(p, one, many) {
  return [].concat(p && p[one] ? [String(p[one])] : [], (p && Array.isArray(p[many]) ? p[many] : []).map(String))
    .filter(Boolean);
}
/** المنادي مديرُ نظامٍ، أو مديرُ منشأةٍ والحسابُ المستهدَف من منشأته وفي دورٍ يملك منحَه؟ */
async function requireAdminOrScopedManager(req, target) {
  const uid = req.auth && req.auth.uid;
  if (!uid) throw new HttpsError("unauthenticated", "سجّل الدخول أولاً.");
  const p = await profileOf(uid);
  if (!p || p.active === false) throw new HttpsError("permission-denied", "حسابك موقوف.");
  if (p.role === "admin" || p.role === "owner") return { uid, profile: p, isAdmin: true };
  const may = MGR_GRANTABLE[p.role];
  if (!may) throw new HttpsError("permission-denied", "هذه العملية للإدارة وحدها.");
  if (!target) throw new HttpsError("not-found", "المستخدم غير موجود.");
  const role = String(target.role || target.requestedRole || "");
  if (may.indexOf(role) === -1) throw new HttpsError("permission-denied", "لا تملك إدارةَ حسابٍ بدور «" + role + "».");
  const myMq = listOf(p, "mosqueId", "mosqueIds"), myCx = listOf(p, "complexId", "complexIds");
  const tMq = listOf(target, "mosqueId", "mosqueIds"), tCx = listOf(target, "complexId", "complexIds");
  const inMq = tMq.some(m => myMq.indexOf(m) > -1);
  const inCx = p.role === "complexManager" && tCx.some(c => myCx.indexOf(c) > -1);
  if (!inMq && !inCx) throw new HttpsError("permission-denied", "هذا الحسابُ خارج منشأتك.");
  return { uid, profile: p, isAdmin: false };
}

/** آخرُ مديرٍ فعّال لا يُحذف — وإلّا بقي النظامُ بلا مالك.
    (٧٥٣) والمالكُ owner مديرٌ كذلك: كان العدُّ بـ admin وحدَه فيُحذف آخرُ مالك. */
async function assertNotLastAdmin(target) {
  if (!target || (target.role !== "admin" && target.role !== "owner")) return;
  const admins = await db.collection("users")
    .where("role", "in", ["admin", "owner"]).where("active", "==", true).limit(2).get();
  if (admins.size <= 1) {
    throw new HttpsError("failed-precondition", "هذا آخر مدير فعّال — عيّن مديراً غيره أولاً.");
  }
}

/** سجل تدقيق — يُكتب مع كل عملية حساسة */
/* (٧٥٣) دورُ المنفّذ الفعليّ: كان يُكتب «admin» دائماً ولو نفّذها مديرُ مسجد */
async function audit(actorUid, actorName, action, target, detail, actorRole) {
  try {
    const id = "a" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
    await db.doc(`auditLog/${id}`).set({
      id, ts: Date.now(),
      uid: actorUid, actor: actorName || "—", role: actorRole || "admin",
      action: "update", coll: "users", collAr: "المستخدمون",
      docId: target, label: detail || action,
      changes: [{ k: action, kh: action, from: "—", to: detail || "—" }],
      via: "server"
    });
  } catch (e) { console.warn("audit:", e.message); }
}

/** توحيد صيغة الجوال إلى E.164 — الرقم المحلي يبدأ بصفر ويُستبدل برمز الدولة */
function e164(raw, cc) {
  let n = String(raw == null ? "" : raw).replace(/[^\d+]/g, "");
  if (!n) return "";
  if (n.startsWith("+")) return n;
  if (n.startsWith("00")) return "+" + n.slice(2);
  if (n.startsWith("0")) return "+" + (cc || "966") + n.slice(1);
  return n.length >= 11 ? "+" + n : "+" + (cc || "966") + n;
}

async function countryCode() {
  try {
    const s = await db.doc("settings/general").get();
    const d = s.exists ? s.data() : {};
    const cc = String(d.waCountryCode || d.countryCode || "").replace(/\D/g, "");
    return cc || "966";
  } catch (e) { return "966"; }
}

/* =========================================================================
   ١) حذف المستخدم كاملاً
   ========================================================================= */
exports.deleteUserFully = onCall(opts, async (req) => {
  const uid = String((req.data && req.data.uid) || "").trim();
  if (!uid) throw new HttpsError("invalid-argument", "معرّف المستخدم مطلوب.");
  const target = await profileOf(uid);
  /* (٧٣٣) والمديرُ لحسابات منشأته */
  const me = await requireAdminOrScopedManager(req, target);
  if (uid === me.uid) throw new HttpsError("failed-precondition", "لا تحذف حسابك أنت.");

  await assertNotLastAdmin(target);

  let authDeleted = false;
  try { await auth.deleteUser(uid); authDeleted = true; }
  catch (e) { if (e.code !== "auth/user-not-found") throw new HttpsError("internal", e.message); }

  await db.doc(`users/${uid}`).delete().catch(() => {});
  await audit(me.uid, me.profile.name, "حذف حساب",
              uid, (target && target.name) || uid, me.profile.role);

  return { ok: true, authDeleted, name: (target && target.name) || "" };
});

/* =========================================================================
   ٢) تعديل بيانات الدخول — للمدير أو لصاحب الحساب
   ========================================================================= */
exports.updateUserLogin = onCall(opts, async (req) => {
  const callerUid = req.auth && req.auth.uid;
  if (!callerUid) throw new HttpsError("unauthenticated", "سجّل الدخول أولاً.");

  const uid = String((req.data && req.data.uid) || callerUid).trim();
  const caller = await profileOf(callerUid);
  if (!caller || caller.active === false) throw new HttpsError("permission-denied", "حسابك موقوف.");

  const isAdmin = caller.role === "admin" || caller.role === "owner";
  const isSelf  = callerUid === uid;

  const target = await profileOf(uid);
  if (!target) throw new HttpsError("not-found", "المستخدم غير موجود.");

  /* (٧٣٣) ومديرُ المنشأة لحساباتها — بالشرط نفسِه الذي يحذف به (requireAdminOrScopedManager) */
  let isMgr = false;
  if (!isAdmin && !isSelf) {
    await requireAdminOrScopedManager(req, target);
    isMgr = true;
  }

  let email    = String((req.data && req.data.email) || "").trim().toLowerCase();
  let username = String((req.data && req.data.username) || "").replace(/\D/g, "");

  /* كلمةُ المرور لا تُقرأ من فايربيس ولا تُخزَّن في المشروع: الخادمُ يحفظها
     مُلبَّدةً (hash) ولا يُرجعها لأحد، وملفُّ المستخدم لا يحمل منها شيئاً.
     فسبيلُ الإدارة إلى تسليم حسابٍ ضاعت كلمتُه تعيينُ جديدةٍ لا عرضُ
     القديمة — وهذا ما يفعله هذا الحقل، لمدير النظام وحده. */
  const password = String((req.data && req.data.password) || "");

  if (!email && !username && !password)
    throw new HttpsError("invalid-argument", "لا جديد للحفظ.");
  if (password) {
    if (!isAdmin && !isMgr) throw new HttpsError("permission-denied", "تعيينُ كلمة المرور للإدارة وحدها.");
    if (password.length < 8)
      throw new HttpsError("invalid-argument", "كلمة المرور ثمانية أحرف على الأقل.");
  }
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw new HttpsError("invalid-argument", "صيغة البريد غير صحيحة.");
  }
  if (username && username.length !== 10) {
    throw new HttpsError("invalid-argument", "رقم الهوية عشرة أرقام.");
  }

  /* لا تكرار في رقم الهوية */
  if (username && username !== target.username) {
    const dup = await db.collection("users").where("username", "==", username).limit(1).get();
    if (!dup.empty && dup.docs[0].id !== uid) {
      throw new HttpsError("already-exists", "رقم الهوية مسجَّل لمستخدم آخر.");
    }
  }

  /* بريد الدخول: الحقيقي إن وُجد، وإلا الاصطناعي من رقم الهوية */
  const newUsername = username || target.username || "";
  const loginEmail  = email || (newUsername ? newUsername + "@mirath.id" : target.loginEmail);

  /* بريدُ الدخول لا يُمسّ إن كان النداءُ لتعيين كلمة المرور وحدها —
     وإلا أُعيد emailVerified إلى false بلا سبب. */
  if (loginEmail && (email || username)) {
    try {
      await auth.updateUser(uid, { email: loginEmail, emailVerified: false });
    } catch (e) {
      if (e.code === "auth/email-already-exists") {
        throw new HttpsError("already-exists", "هذا البريد مستعمل في حساب آخر.");
      }
      if (e.code !== "auth/user-not-found") throw new HttpsError("internal", e.message);
    }
  }

  if (password) {
    await auth.updateUser(uid, { password });
    /* إبطالُ الجلسات القائمة: من بيده الكلمةُ القديمة يخرج فوراً */
    await auth.revokeRefreshTokens(uid).catch(() => {});
    await audit(callerUid, caller.name, "تعيين كلمة مرور", uid, target.name || uid, caller.role);
  }

  const patch = {};
  if (loginEmail && (email || username)) patch.loginEmail = loginEmail;
  if (email)      patch.email    = email;
  if (username)   patch.username = username;
  if (Object.keys(patch).length) await db.doc(`users/${uid}`).set(patch, { merge: true });

  if (email || username) {
    await audit(callerUid, caller.name, "تعديل بيانات الدخول", uid,
                (target.name || uid) + " ← " + loginEmail, caller.role);
  }

  return { ok: true, loginEmail, passwordSet: !!password };
});

/* =========================================================================
   ٣) إعادة تعيين كلمة المرور برمز جوال
   -------------------------------------------------------------------------
   المنادي هنا جلسةُ هاتفٍ موثَّقة أنشأها المتصفح عبر Firebase Phone Auth،
   فرقم الجوال في رمزه محقَّق من فايربيس نفسه لا من كلامنا. نطابقه بالرقم
   المسجَّل في ملف المستخدم، فلا يُعيد أحدٌ كلمة مرور غيره.
   ========================================================================= */
exports.resetPasswordSMS = onCall(opts, async (req) => {
  const t = req.auth && req.auth.token;
  const phoneVerified = t && t.phone_number;
  if (!phoneVerified) {
    throw new HttpsError("unauthenticated", "لم يُتحقّق من الجوال.");
  }

  const username = String((req.data && req.data.username) || "").replace(/\D/g, "");
  const password = String((req.data && req.data.password) || "");

  if (!username) throw new HttpsError("invalid-argument", "رقم الهوية مطلوب.");
  if (password.length < 8) throw new HttpsError("invalid-argument", "كلمة المرور ثمانية أحرف على الأقل.");

  /* (٧٠٠) رسالةٌ واحدةٌ لكلّ إخفاق: لا يُعرف منها هل الرقمُ مسجَّلٌ أم لا (منعُ تعداد الحسابات) */
  const NOPE = "تعذّر التحقّق: تأكّد من رقم الهوية ومن أنّ الجوال هو المسجَّل للحساب، أو راجع الإدارة.";
  const q = await db.collection("users").where("username", "==", username).limit(1).get();
  if (q.empty) throw new HttpsError("permission-denied", NOPE);

  const doc = q.docs[0];
  const u = doc.data();
  if (u.active === false) throw new HttpsError("permission-denied", NOPE);

  const cc = await countryCode();
  const stored = e164(u.phone, cc);
  if (!stored || stored !== phoneVerified) throw new HttpsError("permission-denied", NOPE);

  const targetUid = String(u.uid || doc.id);
  await auth.updateUser(targetUid, { password });

  /* إبطال الجلسات القائمة — من سرق كلمة المرور القديمة يخرج فوراً */
  await auth.revokeRefreshTokens(targetUid).catch(() => {});
  await audit(targetUid, u.name, "إعادة تعيين كلمة المرور بالجوال", targetUid, u.name || "", u.role);

  return { ok: true, name: u.name || "" };
});

/* =========================================================================
   ٤) كشف الحسابات اليتيمة
   ========================================================================= */
exports.listOrphans = onCall(opts, async (req) => {
  const me = await requireAdmin(req);

  /* حسابات الدخول */
  const authUsers = [];
  let page;
  do {
    const res = await auth.listUsers(1000, page);
    res.users.forEach(u => authUsers.push({
      uid: u.uid,
      email: u.email || "",
      phone: u.phoneNumber || "",
      disabled: u.disabled,
      created: u.metadata.creationTime,
      lastSignIn: u.metadata.lastSignInTime || ""
    }));
    page = res.pageToken;
  } while (page);

  /* المستندات */
  const snap = await db.collection("users").get();
  const docs = {};
  snap.forEach(d => { docs[d.id] = d.data(); });

  const authIds = new Set(authUsers.map(a => a.uid));   /* (٧٥٣) بحثٌ ثابتُ الكلفة بدل مسحِ القائمة لكلّ ملفّ */
  const noDoc = authUsers.filter(a => !docs[a.uid]);
  const noAuth = Object.keys(docs)
    .filter(id => !authIds.has(id))
    .map(id => ({
      uid: id,
      name: docs[id].name || "",
      role: docs[id].role || "",
      username: docs[id].username || "",
      email: docs[id].email || docs[id].loginEmail || "",
      active: docs[id].active !== false
    }));

  await audit(me.uid, me.profile.name, "كشف الحسابات اليتيمة", "—",
              noDoc.length + " بلا ملف · " + noAuth.length + " بلا حساب");

  return {
    ok: true,
    totals: { auth: authUsers.length, docs: Object.keys(docs).length },
    noDoc, noAuth
  };
});

/* =========================================================================
   ٥) اعتماد حساب معلّق
   ========================================================================= */
exports.approveUser = onCall(opts, async (req) => {
  const me = await requireAdmin(req);
  const uid = String((req.data && req.data.uid) || "").trim();
  const role = String((req.data && req.data.role) || "teacher");
  const reject = !!(req.data && req.data.reject);

  if (!uid) throw new HttpsError("invalid-argument", "معرّف المستخدم مطلوب.");
  if (["teacher", "parent", "student", "supervisor"].indexOf(role) === -1) {
    throw new HttpsError("invalid-argument", "دور غير مسموح.");
  }

  const target = await profileOf(uid);
  if (!target) throw new HttpsError("not-found", "الطلب غير موجود.");

  if (reject) {
    /* (٧٥٣) الرفضُ لطلبٍ معلَّقٍ وحدَه: كان يحذف أيَّ حسابٍ يُمرَّر معرّفُه — ولو مديراً فعّالاً */
    if (target.active !== false || target.role === "admin" || target.role === "owner") {
      throw new HttpsError("failed-precondition", "هذا الحسابُ ليس طلباً معلَّقاً — احذفه من إدارة المستخدمين.");
    }
    try { await auth.deleteUser(uid); }
    catch (e) { if (e.code !== "auth/user-not-found") throw new HttpsError("internal", e.message); }
    await db.doc(`users/${uid}`).delete().catch(() => {});
    await audit(me.uid, me.profile.name, "رفض طلب حساب", uid, target.name || uid);
    return { ok: true, rejected: true };
  }

  await db.doc(`users/${uid}`).set(
    { role, active: true, pending: false, approvedBy: me.profile.name || "", approvedAt: Date.now() },
    { merge: true }
  );
  await audit(me.uid, me.profile.name, "اعتماد حساب", uid, (target.name || uid) + " ← " + role);

  return { ok: true, role };
});

/* =========================================================================
   ٦) صفحةُ المصحف بخطوط مجمع الملك فهد (QPC V2) — وسيطٌ إلى Quran Foundation
   -------------------------------------------------------------------------
   المصحفُ التفاعليّ يرسم كلَّ كلمةٍ بحرفها في خطّ صفحتها، فيطابق السطرُ
   الورقةَ المطبوعة بلا مطٍّ ولا مباعدة. ورموزُ الكلمات (code_v2) ومواضعُ
   أسطرها تُجلب من Content API الرسميّ، وهو يشترط مفتاحاً سرّياً لا يجوز
   أن يصل إلى المتصفّح — فيُجلب هنا ويُعاد إلى المتصفّح المختصرُ وحده.

   الشروط (Quran Foundation Developer Terms): لا تُحفظ البياناتُ في المشروع،
   ولا تُخزَّن عند المستخدم أكثرَ من أسبوع، ويُذكر المصدرُ في الواجهة.

   الأسرار تُضبط مرّةً من جهازك:
     firebase functions:secrets:set QF_CLIENT_ID
     firebase functions:secrets:set QF_CLIENT_SECRET
   ثمّ:  firebase deploy --only functions:quranPage
   ========================================================================= */
const { defineSecret } = require("firebase-functions/params");
const QF_CLIENT_ID = defineSecret("QF_CLIENT_ID");
const QF_CLIENT_SECRET = defineSecret("QF_CLIENT_SECRET");
const QF_OAUTH = "https://oauth2.quran.foundation/oauth2/token";
const QF_API = "https://apis.quran.foundation/content/api/v4";

/* الرمزُ صالحٌ ساعةً — يُحفظ في ذاكرة النسخة ويُجدَّد قبل انتهائه بدقيقة */
let QF_TOKEN = { v: "", exp: 0 };

async function qfToken(force) {
  if (!force && QF_TOKEN.v && Date.now() < QF_TOKEN.exp - 60000) return QF_TOKEN.v;
  const id = QF_CLIENT_ID.value(), secret = QF_CLIENT_SECRET.value();
  if (!id || !secret) throw new HttpsError("failed-precondition", "مفاتيح Quran Foundation غير مضبوطة.");
  const r = await fetch(QF_OAUTH, {
    method: "POST",
    headers: {
      "Authorization": "Basic " + Buffer.from(id + ":" + secret).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials&scope=content"
  });
  if (!r.ok) throw new HttpsError("unavailable", "تعذّر الحصول على رمز الدخول (" + r.status + ").");
  const j = await r.json();
  QF_TOKEN = { v: j.access_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  return QF_TOKEN.v;
}

async function qfGet(path) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const tok = await qfToken(attempt > 0);
    const r = await fetch(QF_API + path, {
      headers: { "x-auth-token": tok, "x-client-id": QF_CLIENT_ID.value(), "Accept": "application/json" }
    });
    if (r.status === 401 && attempt === 0) continue;       /* رمزٌ منتهٍ: يُجدَّد مرّةً */
    if (!r.ok) throw new HttpsError("unavailable", "تعذّر جلب الصفحة من المصدر (" + r.status + ").");
    return r.json();
  }
  throw new HttpsError("unavailable", "رُفض الدخول إلى المصدر.");
}

exports.quranPage = onCall(
  Object.assign({}, opts, { secrets: [QF_CLIENT_ID, QF_CLIENT_SECRET] }),
  async (req) => {
    if (!req.auth || !req.auth.uid) throw new HttpsError("unauthenticated", "سجّل الدخول أولاً.");
    const n = Number(req.data && req.data.page);
    if (!Number.isInteger(n) || n < 1 || n > 604) {
      throw new HttpsError("invalid-argument", "رقم صفحة خارج المدى.");
    }

    /* mushaf=1 تخطيطُ QCF V2 — رقمُ الصفحة والسطر لكلّ كلمةٍ بحسبه */
    const out = [];
    for (let pg = 1, guard = 0; pg && guard < 10; guard++) {
      const j = await qfGet("/verses/by_page/" + n + "?mushaf=1&words=true&per_page=50&page=" + pg +
        "&word_fields=code_v2,line_number,page_number&fields=verse_key");
      (j.verses || []).forEach(v => {
        const k = String(v.verse_key || "").split(":");
        const s = Number(k[0]), a = Number(k[1]);
        (v.words || []).forEach(w => {
          if (Number(w.page_number) !== n) return;
          out.push({
            s, a,
            p: Number(w.position),
            t: w.char_type_name === "word" ? "w" : w.char_type_name === "end" ? "e" : "x",
            c: String(w.code_v2 || ""),
            l: Number(w.line_number)
          });
        });
      });
      pg = j.pagination && j.pagination.next_page ? Number(j.pagination.next_page) : 0;
    }
    if (!out.length) throw new HttpsError("not-found", "لا كلماتٍ لهذه الصفحة عند المصدر.");
    return { page: n, w: out };
  }
);

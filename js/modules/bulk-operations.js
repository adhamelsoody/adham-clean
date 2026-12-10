/* =========================================================================
   ذات القرآنية — العمليات الجماعية: نقل الطلاب والحلقات · طلبات الانضمام
   -------------------------------------------------------------------------
   جزءٌ من التطبيق، يُحمَّل بعد js/app.js بالترتيب المكتوب في الصفحات (٧٥٤).
   الدوالُّ عامّةٌ مشتركةٌ بين الأجزاء كلِّها كما كانت في الملف الواحد.
   ========================================================================= */
"use strict";

/* =========================================================================
   نقل الطلاب — من منشأة/حلقة إلى أخرى، مع سجل عمليات
   ========================================================================= */
const MVS = { fromFac: "", fromCir: "", toFac: "", toCir: "", sel: {}, busy: false };

function mvsFacs() { return cur("complexes").concat(cur("mosques")); }
function mvsCircles(facId) {
  const all = cur("circles");
  if (!facId) return [];
  return all.filter(c => String(c.mosqueId) === String(facId) || String(c.complexId) === String(facId));
}
function mvsStudents() {
  const all = cur("students");
  if (MVS.fromCir) return all.filter(x => String(x.circleId) === String(MVS.fromCir));
  if (MVS.fromFac) {
    const ids = mvsCircles(MVS.fromFac).map(c => String(c.id));
    return all.filter(x => ids.indexOf(String(x.circleId)) > -1);
  }
  return [];
}

window.mvsPick = function (k, v) {
  MVS[k] = v;
  if (k === "fromFac") { MVS.fromCir = ""; MVS.sel = {}; }
  if (k === "fromCir") { MVS.sel = {}; }
  if (k === "toFac")   { MVS.toCir = ""; }
  mount();
};
window.mvsToggle = function (btn, id) {
  btn.classList.toggle("on");
  const on = btn.classList.contains("on");
  if (on) MVS.sel[id] = true; else delete MVS.sel[id];
  const tr = btn.closest("tr"); if (tr) tr.classList.toggle("sel", on);
  const c = document.getElementById("mvsCount");
  if (c) c.textContent = Object.keys(MVS.sel).length;
};
window.mvsToggleAll = function (btn) {
  const on = btn.classList.toggle("on");
  MVS.sel = {};
  document.querySelectorAll("#mvsBody tr[data-id]").forEach(tr => {
    const b = tr.querySelector(".pt-box");
    if (b) { b.classList.toggle("on", on); tr.classList.toggle("sel", on); }
    if (on) MVS.sel[tr.dataset.id] = true;
  });
  const c = document.getElementById("mvsCount");
  if (c) c.textContent = Object.keys(MVS.sel).length;
};
const mvsSel = () => Object.keys(MVS.sel);

window.mvsBackup = function () {
  const list = mvsStudents();
  if (!list.length) { showToast("لا يوجد طلاب للتنزيل", "warn"); return; }
  const head = ["الاسم", "الحلقة", "النقاط", "الرصيد"];
  const body = list.map(x => {
    const c = cur("circles").find(y => String(y.id) === String(x.circleId));
    return [x.name || "", c ? c.name : "", x.points == null ? 0 : x.points, x.balance == null ? 0 : x.balance];
  });
  csvDownload([head].concat(body), "أرصدة-الطلاب-" + todayISO() + ".csv");
  showToast("نُزّلت نسخة من أرصدة الطلاب", "success");
};

window.mvsRun = function () {
  const ids = mvsSel();
  if (!MVS.toFac) { showToast("اختر المنشأة التي سيتم النقل إليها", "warn"); return; }
  if (!MVS.toCir) { showToast("اختر الحلقة التي سيتم النقل إليها", "warn"); return; }
  if (!ids.length) { showToast("حدّد طالباً واحداً على الأقل", "warn"); return; }
  if (String(MVS.fromCir) === String(MVS.toCir)) { showToast("الحلقة المصدر والوجهة متطابقتان", "warn"); return; }

  const toC = cur("circles").find(c => String(c.id) === String(MVS.toCir));
  const frC = cur("circles").find(c => String(c.id) === String(MVS.fromCir));
  /* يُسمّى المنقولُ منه وإليه: «من مسجد النور إلى مسجد الأمل» — لا عددٌ
     مجرَّدٌ لا يُعرف منه ما يُغيَّر. */
  const frFac = frC ? (frC.mosque || complexName(frC.complexId) || "—") : "—";
  const toFac = toC ? (toC.mosque || complexName(toC.complexId) || "—") : "—";
  openModal("تأكيد نقل الطلاب", ids.length + " طالب",
    noteCard(`هل أنت متأكد من نقل <strong>${ids.length}</strong> طالب
      من حلقة <strong>${esc(frC ? frC.name : "—")}</strong> (${esc(frFac)})
      إلى حلقة <strong>${esc(toC ? toC.name : "—")}</strong> (${esc(toFac)})؟
      و<strong>ستُحذف جميع النقاط والأرصدة</strong>. تأكد من تحميل نسخة قبل التنفيذ.`),
    `<button class="btn btn-danger" data-action="mvs-run-do">تنفيذ النقل</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.mvsRunDo = function () {
  const ids = mvsSel();
  const toC = cur("circles").find(c => String(c.id) === String(MVS.toCir));
  const fromC = cur("circles").find(c => String(c.id) === String(MVS.fromCir));
  const names = [];
  let full = 0;
  /* (٥٦٧) يُنقل الطلابُ ويُصفَّر رصيدُهم في الذاكرة ثمّ يُحفظون معاً: من رفضه الخادمُ
     عاد كما كان (حلقتُه ونقاطُه)، ولا يُسجَّل في سجلّ النقل، ولا يُعلن «نُقل» إلا للمقبول */
  const items = [], refused = new Set(), refusedSt = new Set(), resets = [];
  ids.forEach(id => {
    const st = (DB.students || []).find(x => String(x.id) === String(id));
    if (!st) return;
    /* ولا يتجاوز النقلُ الجماعيُّ سعةَ الحلقة: يُنقل ما تسعه وتُقال البقيّة */
    if (circleCapBlock(MVS.toCir, st.id, true)) {
      full++; return;
    }
    const _snap = JSON.parse(JSON.stringify(st)), _nm = st.name || id;
    names.push(_nm);
    stuCircleSwap(st, st.circleId, MVS.toCir);
    st.circleId = MVS.toCir;
    /* اسمُ الحلقة ومعلّمُها يتبعان المعرّف (٤٣٢): كان يُغيَّر circleId وحده،
       فيبقى اسمُ الحلقة القديمة والمعلّمُ القديم في السجلّ والتقارير */
    if (toC) {
      st.mosqueId = toC.mosqueId || ""; st.complexId = toC.complexId || "";
      st.circle = toC.name || "—";
      stuTeacherFromCircle(st, toC);
      if (toC.mosque) st.mosque = toC.mosque;
      else if (toC.mosqueId) { const _m = (DB.mosques || []).find(m => String(m.id) === String(toC.mosqueId)); if (_m) st.mosque = _m.name || st.mosque; }
    }
    st.points = 0; st.balance = 0;
    items.push([st, () => { recRestore(st, _snap); refused.add(_nm); refusedSt.add(st); }]);
    resets.push([st, _snap.points]);
  });
  return saveManyOrUndo("students", items).then(res => {
    resets.forEach(([st, p0]) => { if (!refusedSt.has(st)) { ptsMoveReset(st, p0, "تصفير بالنقل إلى " + (toC ? toC.name : "حلقة أخرى")); stuMoveFollow(st); } });
    const moved = names.filter(n => !refused.has(n));
    if (!moved.length) { mount(); return false; }
    if (!Array.isArray(DB.moveLog)) DB.moveLog = [];
    const log = { id: "mv" + Date.now(), kind: "students", ts: Date.now(),
                  from: fromC ? fromC.name : "كل الحلقات", to: toC ? toC.name : "—",
                  count: moved.length, names: moved.slice(0, 50) };
    DB.moveLog.push(log); persistSet("moveLog", log);

    if (res.bad) { mount(); return false; }
    MVS.sel = {}; closeModal();
    showToast("نُقل " + moved.length + " طالب إلى " + (toC ? toC.name : ""), "success");
    mount();
    return true;
  });
};

window.mvsHistory = function () {
  const rows = (cur("moveLog") || []).slice().sort((a, b) => b.ts - a.ts);
  openModal("سجل العمليات", rows.length + " عملية",
    rows.length ? `<div class="pt-scroll"><table class="ptable"><thead><tr>
        <th>التاريخ</th><th>النوع</th><th>من</th><th>إلى</th><th>العدد</th>
      </tr></thead><tbody>${rows.map(r => `<tr>
        <td class="pt-num">${new Date(r.ts).toLocaleString("ar-EG")}</td>
        <td>${r.kind === "circles" ? "حلقات" : "طلاب"}</td>
        <td>${esc(r.from)}</td><td class="pt-name">${esc(r.to)}</td>
        <td class="pt-num">${r.count}${r.students ? " حلقة / " + r.students + " طالب" : ""}</td></tr>`).join("")}</tbody></table></div>`
      : `<div class="qg-empty">لم تُنفَّذ أي عملية نقل بعد</div>`,
    `<button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

/* =========================================================================
   العمليات الجماعية
   -------------------------------------------------------------------------
   ثلاثُ شاشاتٍ ببنيةٍ واحدة: جدولٌ بكلّ طلاب النطاق، لكلّ صفٍّ حالتُه
   الراهنة وقائمةٌ يُختار منها الجديد، وزرٌّ واحدٌ أسفل الصفحة يحفظ الكلَّ
   دفعةً واحدة. بُنيت من مولّدٍ واحدٍ لأن الفرق بينها أعمدةٌ لا منطق.

   الاختياراتُ تبقى في BLK حتى الضغط على زرّ الحفظ، فلا يُكتب في السجلّات
   إلا بأمرٍ صريح، ومن تُرك بلا اختيارٍ لا يُمَسّ.
   ========================================================================= */
const BLK = { circle: {}, level: {}, q: "", from: "", fromLv: "" };

function blkReset() { BLK.circle = {}; BLK.level = {}; }

window.blkPick = function (kind, id, value) {
  const map = kind === "circle" ? BLK.circle : BLK.level;
  if (value) map[String(id)] = String(value); else delete map[String(id)];
  blkSyncBtn();
};

function blkCount() {
  const ids = {};
  Object.keys(BLK.circle).forEach(k => ids[k] = 1);
  Object.keys(BLK.level).forEach(k => ids[k] = 1);
  return Object.keys(ids).length;
}

function blkSyncBtn() {
  const btn = document.getElementById("blkApply");
  if (!btn) return;
  const n = blkCount();
  btn.disabled = !n;
  btn.textContent = btn.dataset.label + (n ? " (" + n + ")" : "");
}

window.blkSearch = function (q) {
  BLK.q = String(q || "").trim();
  blkFilter();
};

/* الصفوفُ الظاهرة: كلمةُ البحث، والحلقةُ الحاليةُ المختارةُ من رأس الجدول */
function blkFilter() {
  let n = 0;
  document.querySelectorAll("#blkBody tr[data-name]").forEach(function (tr) {
    const okQ = !BLK.q || (tr.dataset.name || "").indexOf(BLK.q) > -1;
    /* الحلقةُ الحاليةُ لا تصفّي إلّا في شاشةٍ لها رأسُها («نقل الطلاب») */
    const okC = !BLK.from || !document.getElementById("blkFromSel") || String(tr.dataset.cid || "") === BLK.from;
    /* والمستوى الحاليُّ كذلك — في شاشةٍ لها رأسُه («نقل وتعديل المستوى») */
    const okL = !BLK.fromLv || !document.getElementById("blkFromLvSel") || String(tr.dataset.lid || "") === BLK.fromLv;
    /* والطلابُ المختارون من رأس «اسم الطالب» في «تعديل الخطة الافتراضية» */
    const okP = !BPL.pick || !document.getElementById("bplPickBtn") || !!BPL.pick[String(tr.dataset.sid || "")];
    tr.style.display = okQ && okC && okL && okP ? "" : "none";
    if (okQ && okC && okL && okP) n++;
  });
  const out = document.getElementById("blkShown");
  if (out) out.textContent = toArabicDigits(n) + " طالباً";
  return n;
}

/* =========================================================================
   «نقل الطلاب»: الحلقةُ الحاليةُ قائمةٌ تُظهر طلابَها وحدَهم، والحلقةُ
   المنقولُ إليها قائمةٌ تُطبَّق على الظاهرين كلِّهم. والكتابةُ لا تقع
   إلّا بزرّ «نقل الطلاب» كما كانت — بالطريق نفسه (blkApply).
   ========================================================================= */
/* =========================================================================
   القائمةُ المنسدلةُ في رأس الجدول — «خلِّ النافذة التي تُفتح بروفيشنال»
   -------------------------------------------------------------------------
   زرٌّ بعنوان الخانة، يفتح لوحةً عائمةً تحته: بحثٌ، وعناصرُ بعدد طلاب كلٍّ
   وعلامةِ المختار، وما لا يصحّ اختيارُه معطَّلٌ ظاهرٌ. وتُغلق بالنقر خارجها
   أو Esc أو التمرير. والاختيارُ يمرّ بالدوالّ نفسها (blkFrom · blkToAll ·
   blkFromLv · blkToAllLv) فلا يتغيّر من السلوك شيء.
   ========================================================================= */
const BDD_CHEV = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
const BDD_TICK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';

function bddSpec(kind) {
  /* قوائمُ «نقل وتعديل المستوى» — صفوفُها مستوياتٌ لا طلاب */
  if (kind === "lvProg" || kind === "lvTo" || kind === "lvSt") return lvmSpec(kind);
  if (kind === "jzFrom" || kind === "jzTo" || kind === "jzLv" || kind === "jzCircle") return jzmSpec(kind);
  const studs = cur("students") || [];
  const cirs = cur("circles") || [];
  const lvls = DB.levels || [];
  const cntC = id => studs.filter(st => String(st.circleId || "") === String(id)).length;
  const cntL = id => studs.filter(st => String(st.levelId || "") === String(id)).length;
  const nm = (arr, id) => ((arr.find(x => String(x.id) === String(id)) || {}).name) || "";
  if (kind === "from") return {
    title: "الحلقة الحالية", head: "الحلقة الحالية (" + toArabicDigits(cirs.length) + ")",
    cur: BLK.from, curName: nm(cirs, BLK.from), reset: "إلغاء التصفية",
    items: cirs.map(c => ({ v: String(c.id), t: c.name || "—", n: cntC(c.id) })), pick: window.blkFrom };
  if (kind === "to") return {
    title: "انقل الطلاب الظاهرين إلى", head: "تعديل الحلقة إلى (" + toArabicDigits(cirs.length) + ")",
    items: cirs.map(c => ({ v: String(c.id), t: c.name || "—", n: cntC(c.id), dis: String(c.id) === BLK.from })), pick: window.blkToAll };
  if (kind === "fromLv") return {
    title: "المستوى الحالي", head: "المستوى الحالي (" + toArabicDigits(lvls.length) + ")",
    cur: BLK.fromLv, curName: nm(lvls, BLK.fromLv), reset: "إلغاء التصفية",
    items: lvls.map(l => ({ v: String(l.id), t: l.name || "—", n: cntL(l.id) })), pick: window.blkFromLv };
  return {
    title: "عدّل مستوى الطلاب الظاهرين إلى", head: "تعديل المستوى إلى",
    items: lvls.map(l => ({ v: String(l.id), t: l.name || "—", n: cntL(l.id), dis: String(l.id) === BLK.fromLv })), pick: window.blkToAllLv };
}

function bddBtn(id, kind, ph) {
  const sp = bddSpec(kind);
  /* ph: نصٌّ بديلٌ للعنوان حين يكون اسمُ الخانة في صفٍّ فوقه («إختر») */
  const txt = sp.curName || ph || sp.head;
  return `<button type="button" class="bdd-btn${sp.curName ? " on" : ""}" id="${id}" data-dd="${kind}"${ph ? ` data-ph="${esc(ph)}"` : ""}
      aria-haspopup="listbox" onclick="window.bddOpen(this)"><span class="bdd-lbl">${esc(txt)}</span>${BDD_CHEV}</button>`;
}
function bddLabel(id) {
  const b = document.getElementById(id);
  if (!b) return;
  const sp = bddSpec(b.dataset.dd);
  const l = b.querySelector(".bdd-lbl");
  if (l) l.textContent = sp.curName || b.dataset.ph || sp.head;
  b.classList.toggle("on", !!sp.curName);
}

function bddClose() {
  const p = document.getElementById("bddPop");
  if (p) p.remove();
  document.querySelectorAll(".bdd-btn.open").forEach(b => b.classList.remove("open"));
  document.removeEventListener("mousedown", bddOutside, true);
  window.removeEventListener("scroll", bddClose, true);
  document.removeEventListener("keydown", bddKey, true);
}
function bddOutside(e) {
  const p = document.getElementById("bddPop");
  if (p && !p.contains(e.target) && !(e.target.closest && e.target.closest(".bdd-btn.open"))) bddClose();
}
function bddKey(e) { if (e.key === "Escape") bddClose(); }

window.bddOpen = function (btn, sp0) {
  const was = btn.classList.contains("open");
  bddClose();
  if (was) return;
  const sp = sp0 || bddSpec(btn.dataset.dd);
  btn.classList.add("open");
  const pop = document.createElement("div");
  pop.id = "bddPop";
  pop.className = "bdd-pop";
  pop.setAttribute("role", "listbox");
  const item = it => `<button type="button" class="bdd-item${it.v === sp.cur ? " on" : ""}" data-v="${esc(it.v)}"
      data-t="${esc(it.t)}"${it.dis ? " disabled" : ""}>
      <span class="bdd-tick">${it.v === sp.cur ? BDD_TICK : ""}</span>
      <span class="bdd-t">${esc(it.t)}</span>
      ${it.dis && it.why !== "" ? `<small class="bdd-why">${esc(it.why || "الحالية")}</small>`
        : it.n != null ? `<span class="bdd-n">${toArabicDigits(it.n)}</span>` : ""}</button>`;
  pop.innerHTML = `<div class="bdd-head">${esc(sp.title)}</div>
    ${sp.items.length > 6 ? `<div class="bdd-search">${ic("search", 16)}<input placeholder="ابحث…" oninput="window.bddFind(this.value)"></div>` : ""}
    <div class="bdd-list">
      ${sp.reset && sp.cur ? `<button type="button" class="bdd-item bdd-reset" data-v="">${ic("x", 14)}<span class="bdd-t">${esc(sp.reset)}</span></button>` : ""}
      ${sp.items.length ? sp.items.map(item).join("") : `<div class="bdd-empty">لا عناصر</div>`}
    </div>`;
  document.body.appendChild(pop);
  const r = btn.getBoundingClientRect();
  const w = Math.max(r.width, 240);
  pop.style.width = w + "px";
  const place = function () {
    const q = btn.getBoundingClientRect();
    pop.style.top = (q.bottom + 6 + window.scrollY) + "px";
    pop.style.left = Math.max(8, Math.min(q.right - w, window.innerWidth - w - 8) + window.scrollX) + "px";
  };
  place();
  pop.addEventListener("click", function (e) {
    const b = e.target.closest && e.target.closest(".bdd-item");
    if (!b || b.disabled) return;
    const v = b.dataset.v || "";
    bddClose();
    if (typeof sp.pick === "function") sp.pick(v);
  });
  setTimeout(() => {
    document.addEventListener("mousedown", bddOutside, true);
    /* كان تمريرُ الصفحة يُغلقها — والتمريرُ داخل القائمة إذا بلغ آخرَها
       ينتقل إلى الصفحة، فتُغلق القائمةُ أثناء النزول في الأجزاء. فالآن
       تبقى مفتوحةً وتتبع زرَّها، ولا تُغلق إلّا بالنقر خارجها أو Esc. */
    window.addEventListener("scroll", function sc(e) {
      if (!document.body.contains(pop)) { window.removeEventListener("scroll", sc, true); return; }
      if (pop.contains(e.target)) return;
      if (!document.body.contains(btn)) { window.removeEventListener("scroll", sc, true); bddClose(); return; }
      place();
    }, true);
    document.addEventListener("keydown", bddKey, true);
    const q = pop.querySelector(".bdd-search input");
    if (q) q.focus();
  }, 0);
};
/* =========================================================================
   «خلِّ كلَّ النوافذ بروفيشنال» — قوائمُ الصفوف بالشكل نفسه
   -------------------------------------------------------------------------
   كلُّ <select class="blk-sel"> في جداول العمليات الجماعية (نقل الطلاب ·
   نقل وتعديل المستوى · تعديل الخطة الافتراضية) يُلبَس زرّاً يفتح اللوحةَ
   نفسَها. والقائمةُ الأصليةُ تبقى في الصفحة مخفيّةً: هي حاملةُ القيمة،
   والاختيارُ يكتب فيها ويُطلق change فيعمل onchange القائمُ كما هو
   (blkPick · bplSet · bplAll …). والكتابةُ البرمجيّةُ فيها تُعكَس على الزرّ
   بـ bddSyncAll.
   ========================================================================= */
function bddSelText(sel) {
  const o = sel.options[sel.selectedIndex];
  return o ? (o.textContent || "").trim() : "";
}
function bddSyncSel(sel) {
  const b = sel && sel.nextElementSibling;
  if (!b || !b.classList.contains("bdd-row")) return;
  const l = b.querySelector(".bdd-lbl");
  if (l) l.textContent = bddSelText(sel) || "إختر";
  b.classList.toggle("on", !!sel.value && !sel.classList.contains("bpl-hsel"));
}
function bddSyncAll() { document.querySelectorAll("select.bdd-src").forEach(bddSyncSel); }
window.bddSyncAll = bddSyncAll;

function bddEnhance(root) {
  (root || document).querySelectorAll("select.blk-sel:not(.bdd-src)").forEach(function (sel) {
    sel.classList.add("bdd-src");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "bdd-btn bdd-row" + (sel.classList.contains("bpl-hsel") ? " bdd-hrow" : "");
    b.innerHTML = '<span class="bdd-lbl"></span>' + BDD_CHEV;
    b.title = sel.title || "";
    sel.insertAdjacentElement("afterend", b);
    bddSyncSel(sel);
    b.addEventListener("click", function () {
      /* قائمةُ السور تُملأ عند الفتح أوّلَ مرّة */
      const fill = sel.classList.contains("bpl-sura") && typeof window.bplSuraFill === "function"
        ? window.bplSuraFill(sel) : null;
      Promise.resolve(fill).then(function () {
        const th = sel.closest("th");
        /* data-head: عنوانُ الخانة حين يكون الرأسُ صفَّين فلا يطابق موضعُ العمود */
        const head = sel.dataset.head ? sel.dataset.head : sel.classList.contains("bpl-hsel") ? (sel.options[0] ? sel.options[0].textContent : "")
          : (th ? th.textContent : "") ||
            ((sel.closest("table") && sel.closest("td"))
              ? ((sel.closest("table").querySelectorAll("thead th")[sel.closest("td").cellIndex] || {}).textContent || "") : "");
        const items = [].map.call(sel.options, o => ({ v: o.value, t: (o.textContent || "").trim(), dis: o.disabled, why: "" }))
          .filter(it => it.v !== "");
        window.bddOpen(b, {
          title: String(head || "اختر").trim(),
          cur: sel.value,
          reset: sel.querySelector('option[value=""]') && !sel.classList.contains("bpl-hsel") ? "بدون اختيار" : "",
          items,
          pick: function (v) {
            sel.value = v;
            sel.dispatchEvent(new Event("change", { bubbles: true }));
            bddSyncSel(sel);
          }
        });
      });
    });
  });
}
/* كلُّ رسمٍ جديدٍ للجداول يُلبَس تلقائياً */
(function () {
  try {
    const mo = new MutationObserver(function (list) {
      for (const m of list) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.matches && n.matches("select.blk-sel")) { bddEnhance(n.parentNode); continue; }
          if (n.querySelector && n.querySelector("select.blk-sel:not(.bdd-src)")) bddEnhance(n);
        }
      }
    });
    const start = () => mo.observe(document.body, { childList: true, subtree: true });
    if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
  } catch (e) {}
})();

window.bddFind = function (q) {
  const t = String(q || "").trim();
  document.querySelectorAll("#bddPop .bdd-item:not(.bdd-reset)").forEach(b => {
    b.style.display = !t || String(b.dataset.t || "").indexOf(t) > -1 ? "" : "none";
  });
};

window.blkFrom = function (cid) {
  BLK.from = String(cid || "");
  /* الاختياراتُ السابقة تُرفع (الحلقةُ والمستوى): لا يُعدَّل طالبٌ لا يظهر في القائمة */
  BLK.circle = {}; BLK.level = {};
  document.querySelectorAll("#blkBody select[data-k=circle], #blkBody select[data-k=level]").forEach(s => { s.value = ""; });
  const n = blkFilter();
  blkSyncBtn();
  bddLabel("blkFromSel");
  bddSyncAll();
  if (BLK.from && !n) showToast("لا طلابَ في هذه الحلقة", "warn");
};
/* «نقل وتعديل المستوى»: المستوى الحاليُّ قائمةٌ تصفّي، و«تعديل المستوى إلى»
   قائمةٌ تُطبَّق على الظاهرين كلِّهم — كقائمتَي الحلقة */
window.blkFromLv = function (lid) {
  BLK.fromLv = String(lid || "");
  BLK.circle = {}; BLK.level = {};
  document.querySelectorAll("#blkBody select[data-k=circle], #blkBody select[data-k=level]").forEach(s => { s.value = ""; });
  const n = blkFilter();
  blkSyncBtn();
  bddLabel("blkFromLvSel");
  bddSyncAll();
  if (BLK.fromLv && !n) showToast("لا طلابَ في هذا المستوى", "warn");
};
window.blkToAllLv = function (lid) {
  const target = String(lid || "");
  if (!target) return;
  let n = 0;
  document.querySelectorAll("#blkBody tr[data-name]").forEach(function (tr) {
    if (tr.style.display === "none") return;
    const sel = tr.querySelector("select[data-k=level]");
    if (!sel) return;
    if (String(tr.dataset.lid || "") === target) return;            /* في المستوى أصلاً */
    sel.value = target;
    BLK.level[String(sel.dataset.sid)] = target;
    n++;
  });
  blkSyncBtn();
  bddSyncAll();
  const lbl = ((document.getElementById("blkApply") || {}).dataset || {}).label || "تعديل المستوى";
  showToast(n ? "اختير المستوى لـ" + toArabicDigits(n) + " طالباً — اضغط «" + lbl + "» للتنفيذ"
              : "لا طالبَ يُعدَّل — كلُّهم في هذا المستوى", n ? "success" : "warn");
};

window.blkToAll = function (cid) {
  const target = String(cid || "");
  if (!target) return;
  let n = 0, same = 0;
  document.querySelectorAll("#blkBody tr[data-name]").forEach(function (tr) {
    if (tr.style.display === "none") return;
    const sel = tr.querySelector("select[data-k=circle]");
    if (!sel) return;
    if (String(tr.dataset.cid || "") === target) { same++; return; }   /* في الحلقة أصلاً */
    sel.value = target;
    BLK.circle[String(sel.dataset.sid)] = target;
    n++;
  });
  blkSyncBtn();
  bddSyncAll();
  const lbl = ((document.getElementById("blkApply") || {}).dataset || {}).label || "نقل الطلاب";
  showToast(n ? "اختيرت الحلقةُ لـ" + toArabicDigits(n) + " طالباً — اضغط «" + lbl + "» للتنفيذ"
              : "لا طالبَ يُنقل — كلُّهم في هذه الحلقة", n ? "success" : "warn");
};

/* =========================================================================
   معاينةٌ ثمّ تأكيدٌ ثمّ سجلّ (٤٣٢)
   -------------------------------------------------------------------------
   كان زرُّ التنفيذ يكتب فوراً بلا عرضٍ لما سيتغيّر ولا سؤال، ولا يبقى للنقل
   أثرٌ في سجلّ النقل (moveLog) كما يبقى لنقل الطلاب من شاشته. فيُعرض أوّلاً
   كلُّ طالبٍ وما سيتغيّر له (الحلقة والمستوى من ← إلى)، ثمّ يُنفَّذ بالتأكيد،
   ويُسجَّل ما نُفِّذ.
   ========================================================================= */
function blkPlan() {
  const all = {};
  Object.keys(BLK.circle).forEach(k => { if (BLK.circle[k]) all[k] = 1; });
  Object.keys(BLK.level).forEach(k => { if (BLK.level[k]) all[k] = 1; });
  const cirs = cur("circles") || [];
  return Object.keys(all).map(sid => {
    const st = (DB.students || []).find(x => String(x.id) === String(sid));
    if (!st) return null;
    const cid = BLK.circle[sid], lid = BLK.level[sid];
    const c = cid ? cirs.find(x => String(x.id) === String(cid)) : null;
    const row = { st: st, name: st.name || "—" };
    if (c && String(st.circleId || "") !== String(c.id)) { row.cFrom = st.circle || "بلا حلقة"; row.cTo = c.name || "—"; }
    if (lid && String(st.levelId || "") !== String(lid)) { row.lFrom = st.level || "بلا مستوى"; row.lTo = lvNameById(lid) || "—"; }
    return (row.cTo || row.lTo) ? row : null;
  }).filter(Boolean);
}

window.blkApply = function () {
  const n = blkCount();
  if (!n) { showToast("لم تختر تعديلاً لأحد", "warn"); return; }
  const plan = blkPlan();
  if (!plan.length) { showToast("لا تغيير — كلُّ من اخترتَهم في الحلقة والمستوى المختارَين أصلاً", "warn"); return; }
  const lbl = ((document.getElementById("blkApply") || {}).dataset || {}).label || "تنفيذ";
  const rows = plan.slice(0, 100).map((r, i) => `<tr>
      <td class="pt-num">${toArabicDigits(i + 1)}</td><td>${esc(r.name)}</td>
      <td>${r.cTo ? esc(r.cFrom) + " ← <strong>" + esc(r.cTo) + "</strong>" : "—"}</td>
      <td>${r.lTo ? esc(r.lFrom) + " ← <strong>" + esc(r.lTo) + "</strong>" : "—"}</td></tr>`).join("");
  openModal("معاينة قبل التنفيذ", toArabicDigits(plan.length) + " طالباً",
    noteCard("هذا ما سيتغيّر — لا يُكتب شيءٌ قبل «تأكيد التنفيذ»، ويُسجَّل التنفيذ في سجلّ النقل.") +
    `<div class="pt-scroll" style="max-height:52vh"><table class="ptable">
      <thead><tr><th>#</th><th>الطالب</th><th>الحلقة</th><th>المستوى</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`,
    `<button class="btn btn-primary" onclick="window.linkChange(function(){ window.blkApplyDo(); })">تأكيد التنفيذ: ${esc(lbl)}</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.blkApplyDo = function () {
  const n = blkCount();
  if (!n) { closeModal(); showToast("لم تختر تعديلاً لأحد", "warn"); return; }
  const planned = blkPlan();
  const logRows = [];
  let done = 0, blkFull = 0, refused = 0;
  /* (٥٩٣) كلُّ طالبٍ يُحفظ وينتظر الخادم: من رُفض عاد كما كان، ولا يُطبَّق عليه
     المستوى ولا يدخل سجلَّ النقل، ولا يُعلن «عُدّل» إلا لما قُبل */
  const jobs = [];
  const all = {};
  Object.keys(BLK.circle).forEach(k => all[k] = 1);
  Object.keys(BLK.level).forEach(k => all[k] = 1);

  Object.keys(all).forEach(function (sid) {
    const st = DB.students.find(x => String(x.id) === String(sid));
    if (!st) return;
    const _snap = JSON.parse(JSON.stringify(st));

    const cid = BLK.circle[sid];
    if (cid) {
      const c = (cur("circles") || []).find(x => String(x.id) === String(cid));
      /* والمكتملةُ لا تُدخَل ولو جماعةً: يُتخطّى ويُعدّ ويُقال */
      if (c && typeof circleCapBlock === "function" &&
          circleCapBlock(c.id, st.id, true)) { blkFull++; return; }
      if (c) {
        stuCircleSwap(st, st.circleId, c.id);
        st.circleId = c.id;
        st.circle   = c.name || "—";
        /* المعلّمُ يتبع الحلقة: نقلُ الطالب دون معلّمه يترك سجلَّه متناقضاً */
        stuTeacherFromCircle(st, c);   /* (٧٥٠) */
        if (c.mosqueId)  { st.mosqueId = c.mosqueId; st.mosque = c.mosque || st.mosque; }
      }
    }

    const lid = BLK.level[sid];
    const lvChg = lid && String(st.levelId || "") !== String(lid);
    if (lid) { st.levelId = lid; st.level = lvNameById(lid); }

    jobs.push(Promise.resolve(persistSet("students", st)).then(ok => {
      if (ok === false) { recRestore(st, _snap); refused++; return; }
      if (cid) stuMoveFollow(st);
      /* المستوى المُسنَد منهجُه: تُطبَّق إعداداتُه ويبدأ من ابتدائه */
      if (lvChg && typeof stuAdoptLevel === "function") stuAdoptLevel(st);
      done++;
      const pr = planned.find(r => String(r.st.id) === String(sid));
      if (pr) logRows.push(pr);
    }));
  });

  return Promise.all(jobs).then(() => {
    /* سجلُّ النقل: ما نُفِّذ فعلاً، بأسماء الحلقات والمستويات من ← إلى */
    if (logRows.length) {
      if (!Array.isArray(DB.moveLog)) DB.moveLog = [];
      const pg = String((STATE && STATE.page) || "");
      const log = { id: "mvb" + Date.now(), kind: "bulk", ts: Date.now(),
                    screen: pg, from: "تعديل جماعي", to: ((document.getElementById("blkApply") || {}).dataset || {}).label || "تعديل جماعي",
                    count: logRows.length,
                    names: logRows.slice(0, 50).map(r => r.name),
                    changes: logRows.slice(0, 100).map(r => ({
                      studentId: String(r.st.id), name: r.name,
                      circleFrom: r.cFrom || "", circleTo: r.cTo || "",
                      levelFrom: r.lFrom || "", levelTo: r.lTo || "" })),
                    by: meUser().name || "" };
      DB.moveLog.push(log); persistSet("moveLog", log);
    }

    if (refused) { mount(); return false; }
    closeModal();
    blkReset();
    showToast("عُدّل " + done + " طالباً" +
      (blkFull ? " · تُخطّي " + toArabicDigits(blkFull) + " لامتلاء حلقتهم" : ""),
      blkFull && !done ? "warn" : "success");
    mount();
    return true;
  });
};

/* مولّدُ الشاشات: cols تحدّد ما يُعرض وما يُختار */
function blkScreen(opt) {
  const studs  = cur("students");
  const cirs   = cur("circles") || [];
  const lvls   = DB.levels || [];
  const progOf = function (lvId) {
    const l = lvls.find(x => String(x.id) === String(lvId));
    if (!l) return "—";
    const pr = (cur("programs") || []).find(x => String(x.id) === String(l.programId));
    return pr ? (pr.name || "—") : "—";
  };

  const selCircle = function (st) {
    return `<select class="blk-sel" data-head="تعديل الحلقة إلى" data-k="circle" data-sid="${esc(String(st.id))}" onchange="window.blkPick('circle','${jsAttr(st.id)}', this.value)">
      <option value="">إختر</option>
      ${cirs.map(c => `<option value="${esc(String(c.id))}"${String(BLK.circle[st.id]) === String(c.id) ? " selected" : ""}>${esc(c.name || "—")}</option>`).join("")}
    </select>`;
  };
  const selLevel = function (st) {
    return `<select class="blk-sel" data-head="تعديل المستوى إلى" data-k="level" data-sid="${esc(String(st.id))}" onchange="window.blkPick('level','${jsAttr(st.id)}', this.value)">
      <option value="">إختر</option>
      ${lvls.map(l => `<option value="${esc(String(l.id))}"${String(BLK.level[st.id]) === String(l.id) ? " selected" : ""}>${esc(l.name || "—")}</option>`).join("")}
    </select>`;
  };

  const COL = {
    curCircle: { h: "الحلقة الحالية (" + cirs.length + ")", cls: "blk-now",
      cell: st => `<span class="${st.circle && st.circle !== "—" ? "blk-val" : "pt-muted"}">${esc(st.circle || "بلا حلقة")}</span>` },
    toCircle:  { h: "تعديل الحلقة إلى (" + cirs.length + ")", cls: "blk-to", cell: selCircle },
    curLevel:  { h: "المستوى الحالي (" + lvls.length + ")", cls: "blk-now",
      cell: st => `<span class="${st.level ? "blk-val" : "pt-muted"}">${esc(st.level || "بلا مستوى")}</span>` },
    toLevel:   { h: "تعديل المستوى إلى", cls: "blk-to", cell: selLevel },
    program:   { h: "المنهج", cls: "", cell: st => `<span class="pt-muted">${esc(progOf(st.levelId))}</span>` }
  };
  const cols = opt.cols.map(k => COL[k]);

  /* رؤوسُ القوائم: زرٌّ يفتح قائمةً منسدلةً مصمَّمة (bddOpen) — لا قائمةَ
     المتصفّح الرماديّة. «نقل الطلاب»: الحلقتان، و«نقل وتعديل المستوى»:
     الحلقتان والمستويان. */
  /* twoRow («نقل وتعديل المستوى»): أسماءُ الخانات صفٌّ ثابت، وتحته صفُّ
     «تحديد ما سيُعدَّل» بقوائمَ تبدأ بـ«إختر» */
  const PH = opt.twoRow ? "إختر" : "";
  if (opt.circleHead) {
    if (BLK.from && !cirs.some(c => String(c.id) === BLK.from)) BLK.from = "";
    COL.curCircle.head = bddBtn("blkFromSel", "from", PH);
    COL.toCircle.head  = bddBtn("blkToAll", "to", PH);
  }
  if (opt.levelHead) {
    if (BLK.fromLv && !lvls.some(l => String(l.id) === BLK.fromLv)) BLK.fromLv = "";
    COL.curLevel.head = bddBtn("blkFromLvSel", "fromLv", PH);
    COL.toLevel.head  = bddBtn("blkToAllLv", "toLv", PH);
  }
  const hideRow = st => (opt.circleHead && BLK.from && String(st.circleId || "") !== BLK.from) ||
                        (opt.levelHead && BLK.fromLv && String(st.levelId || "") !== BLK.fromLv);

  const rows = studs.length
    ? studs.map((st, i) => `<tr data-name="${esc(st.name || "")}" data-cid="${esc(String(st.circleId || ""))}" data-lid="${esc(String(st.levelId || ""))}"${
        hideRow(st) ? ' style="display:none"' : ""}>
        <td class="pt-num blk-idx">${i + 1}</td>
        <td class="pt-name">${esc(st.name || "—")}</td>
        ${cols.map(c => `<td class="${c.cls}">${c.cell(st)}</td>`).join("")}
      </tr>`).join("")
    : `<tr><td colspan="${cols.length + 2}" class="pt-muted" style="text-align:center;padding:22px">لا طلاب في نطاقك.</td></tr>`;

  const n = blkCount();

  return `<div class="page">
    ${pageHead(opt.title, "", backArrow())}
    <div class="blk-note">${ic("info", 15)} يمكن تعديل حتى ١٠٠ طالب في المرة الواحدة</div>

    <div class="fac-toolbar" style="margin-bottom:12px">
      <div class="fac-searchbox">
        <input placeholder="إبحث عن طالب" oninput="window.blkSearch(this.value)">
      </div>
      <span class="muted" id="blkShown" style="font-size:12.5px;margin-inline-start:auto">
        ${(opt.circleHead && BLK.from) || (opt.levelHead && BLK.fromLv) ? toArabicDigits(studs.filter(st => !hideRow(st)).length) : studs.length} طالباً</span>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable blk-table">
      <thead>${opt.twoRow ? `<tr class="blk-titles">
        <th class="blk-idx" rowspan="2">#</th>
        <th rowspan="2">اسم الطالب (${studs.length})</th>
        ${cols.map(c => `<th class="${c.cls}"${c.head ? "" : ' rowspan="2"'}>${esc(c.h)}</th>`).join("")}
      </tr>
      <tr class="blk-ctl">${cols.filter(c => c.head).map(c => `<th class="${c.cls}">${c.head}</th>`).join("")}</tr>` : `<tr>
        <th class="blk-idx">#</th>
        <th>اسم الطالب (${studs.length})</th>
        ${cols.map(c => `<th class="${c.cls}">${c.head || esc(c.h)}</th>`).join("")}
      </tr>`}</thead>
      <tbody id="blkBody">${rows}</tbody>
    </table></div></div>

    <div class="blk-foot">
      <button class="btn btn-primary blk-apply" id="blkApply" data-label="${esc(opt.action)}"
        onclick="window.blkApply()"${n ? "" : " disabled"}>${esc(opt.action)}${n ? " (" + n + ")" : ""}</button>
    </div>
  </div>`;
}

/* =========================================================================
   العمليات الجماعية — تعديل خطط التسميع
   -------------------------------------------------------------------------
   ثلاثةُ أقسامٍ في صفٍّ واحد: الحفظ والمراجعة والتثبيت. لكلٍّ مفتاحُ
   تشغيلٍ وحقولُه؛ فإن أُطفئ لم تُقرأ حقولُه ولم تُكتب.

   القيمُ تُحفظ في student.plan — حقلٌ جديدٌ في سجلّ الطالب، لأن هذه
   البيانات لم تكن تُخزَّن أصلاً. ولا يُمَسّ من لم يُغيَّر له شيء.

   والقوائمُ أعلى الصفحة تُظهر الأعمدةَ وتُخفيها: أربعةَ عشرَ عموداً في
   شاشةٍ واحدةٍ تُرهق العين، فيُبقي كلٌّ ما يعمل عليه.
   ========================================================================= */
/* نوعُ الكمية في بطاقة الطالب وجدول الخطط. «مرنة» و«ثابتة» تبقيان أوّلاً
   لأنّهما المحفوظتان في الخطط القائمة، وبعدهما وحداتُ المقدار. وهي
   القائمةُ نفسُها المعروضة في شاشة خطة البرنامج (SYS_QTY_TYPES). */
const PLAN_QTY_TYPE = ["كمية مرنة", "كمية ثابتة",
                       "عدد أوجه", "أوجه", "أسطر", "أحزاب", "أجزاء"];
const PLAN_QTY = ["ربع وجه", "نصف وجه", "ثلاثة أرباع وجه", "وجه", "وجهان",
                  "ثلاثة أوجه", "أربعة أوجه", "خمسة أوجه", "ستة أوجه",
                  "ثمانية أوجه", "عشرة أوجه"];
/* =========================================================================
   الكمياتُ تتبع نوعَها
   -------------------------------------------------------------------------
   لكلّ نوعِ كميةٍ قائمتُه: «كمية مرنة» أوسعُها، و«أوجه» أضيقُ منها،
   و«أحزاب» بالأحزاب. و«عدد أوجه» و«أسطر» و«أجزاء» أرقامٌ يكتبها
   المستخدم فلا قائمةَ لها. وما لا نوعَ له — «كمية ثابتة» والخططُ
   القديمة — يبقى على PLAN_QTY فلا يُكسر محفوظ.
   ========================================================================= */
const QTY_FLEX = [
  "سُدس وجه", "خُمس وجه", "ربع وجه", "ثلث وجه", "نصف وجه", "ثلثي وجه",
  "وجه", "وجه ونصف", "وجهين", "وجهين ونصف",
  "ثلاثة أوجه", "أربعة أوجه", "خمسة أوجه", "ستة أوجه", "سبعة أوجه",
  "ثمانية أوجه", "تسعة أوجه", "عشرة أوجه", "١٢ وجه", "١٥ وجه",
  "جزء ( ٢٠ وجه )", "جزء ونصف ( ٣٠ وجه )", "جزأين ( ٤٠ وجه )"
];
const QTY_PAGES = [
  "ثلث وجه", "نصف وجه", "ثلثي وجه", "وجه", "وجه ونصف", "وجهين",
  "ثلاثة أوجه", "أربعة أوجه", "خمسة أوجه", "ستة أوجه", "سبعة أوجه",
  "ثمانية أوجه", "عشرة أوجه", "١٢ وجه", "١٥ وجه",
  "جزء ( ٢٠ وجه )", "جزء ونصف ( ٣٠ وجه )", "جزأين ( ٤٠ وجه )"
];
const QTY_HIZB = [
  "ربع حزب", "نصف حزب", "ثلاثة أرباع حزب", "حزب كامل",
  "حزب وربع", "حزب ونصف", "حزبين", "حزبين ونصف",
  "ثلاثة أحزاب", "أربعة أحزاب", "خمسة أحزاب", "ستة أحزاب",
  "سبعة أحزاب", "ثمانية أحزاب", "تسعة أحزاب", "عشرة أحزاب"
];
const QTY_BY_TYPE = { "كمية مرنة": QTY_FLEX, "أوجه": QTY_PAGES, "أحزاب": QTY_HIZB };
const QTY_NUMERIC = ["عدد أوجه", "أسطر", "أجزاء"];

function qtyIsNum(t) { return QTY_NUMERIC.indexOf(String(t || "")) > -1; }
function qtyListFor(t) { return QTY_BY_TYPE[String(t || "")] || PLAN_QTY; }

/* عنوانُ الحقل الرقميّ باسم وحدته، فلا يبقى «الكمية» مبهماً أمام عدّاد */
const QTY_NUM_LABEL = { "عدد أوجه": "عدد الأوجه", "أسطر": "عدد الأسطر", "أجزاء": "عدد الأجزاء" };
function qtyNumLabel(t) { return QTY_NUM_LABEL[String(t || "")] || "الكمية"; }

const PLAN_DIR = ["من الفاتحة", "من الناس"];

/* =========================================================================
   تسميةُ الاتجاه بعُرف صاحب النظام
   -------------------------------------------------------------------------
   «عايزك تعمل زرّ من الفاتحة أم من الناس، بحيث المعلّم يحدّد: من الفاتحة
    يكون تنازليّاً والعكس».

   وكان المشروعُ يسمّي «من الفاتحة إلى الناس» تصاعديّاً (بترتيب أرقام
   السور)، وصاحبُ النظام يسمّيها تنازليّاً (نزولاً في المصحف من أوّله).
   فاختُلف اللفظُ على معنًى واحد، فالتبس على المعلّم ما يختار.

   والتسميةُ هنا عرضٌ محضٌ: المفاتيحُ المخزَّنة (forward / backward ·
   «من الفاتحة» / «من الناس» · «تصاعدي» / «تنازلي») لا تُمسّ، ولا تُرحَّل
   خطةٌ ولا يتبدّل سلوك. يُقرأ المفتاحُ كما كان، ويُعرض بلفظ صاحب النظام.
   ========================================================================= */
const DIR_LABEL = { forward: "تنازلي", backward: "تصاعدي" };

/* لفظُ الاتجاه للعرض — من أيّ قيمةٍ محفوظة */
function dirLabel(v) { return DIR_LABEL[dirOf(v)] || DIR_LABEL.forward; }

/* ولفظُه بجانب زرِّ «من الفاتحة» / «من الناس» */
const PLAN_DIR_HINT = { "من الفاتحة": "تنازلي", "من الناس": "تصاعدي" };
function planDirHint(o) { return PLAN_DIR_HINT[String(o).trim()] || ""; }
/* أُلغي «تخصيصي» من اتجاه المراجعة: الاتجاهُ صار يحكم ترتيبَ السور فعلاً،
   فالخيارُ الثالث لا معنى له. والخططُ القديمة المحفوظة عليه تُقرأ كما هي
   ولا تُمَسّ بياناتُها — يُعامَل «تخصيصي» معاملةَ «من الفاتحة» عند العرض. */
const PLAN_DIR_REV = ["من الفاتحة", "من الناس"];

/* اتجاهُ الخطة نصّاً إلى اتجاه المحرّك */
function spDirKey(v) {
  /* مرجعُها dirOf: كانت تعرف «الناس» وحدَها، فتقرأ «تنازلي» تصاعديّاً */
  return dirOf(v);
}

/* النصُّ المعروض: القديمُ «تخصيصي» يظهر على «من الفاتحة» فلا يبقى زرٌّ معلَّق */
function spDirText(v) {
  const t = String(v || "");
  return PLAN_DIR.indexOf(t) > -1 ? t : (t.indexOf("الناس") > -1 ? "من الناس" : PLAN_DIR[0]);
}

/* الأعمدةُ بترتيب الصورة المرجعيّة؛ والأربعةُ الأخيرةُ ركائزُ الخطة الافتراضية
   (لا حقلَ لها في خطة الطالب) فتُعرض حالتُها منها ولا تُعدَّل هنا.
   pick: الطلابُ المعروضون من رأس «اسم الطالب» — null = كلُّهم */
const BPL = { edit: {}, pick: null,
  cols: { tilawah: 1, hifz: 1, review: 1, tathbit: 1,
          tathbitCum: 0, tilawahNext: 0, reviewExtra: 0, reviewCum: 0 } };

/* =========================================================================
   مفتاحُ «تلاوة الدرس الجديد» — جنبَ التثبيت في الأركان المتفرّعة من الحفظ
   -------------------------------------------------------------------------
   «تلاوةُ الجديد تسبق الحفظ: إن كان حفظُه وجهاً فتلاوةُ الجديد تسبق الحفظ
   بوجه». فهي ركنٌ تابعٌ للحفظ لا مقدارَ له ولا موضعَ: مقدارُه مقدارُ
   الحفظ، وموضعُه ما بعد حفظ اليوم — أي درسُ الغد يُتلى اليوم.
   والمفتاحُ نفسُه في بطاقة الإدارة وبطاقة المعلّم، يكتب st.plan.tilOn.
   ========================================================================= */
function spTilToggle(on) {
  return `<button type="button" class="bpl-tog${on ? " on" : ""}"
      onclick="window.spTog(this,'spTilOn')" title="تلاوة الدرس الجديد تسبق الحفظ بمقداره"
      ><span class="bpl-knob"></span><b>تلاوة الدرس الجديد</b></button>
    <input type="hidden" id="spTilOn" value="${on ? 1 : 0}">
    <span class="muted" style="font-size:12px">تسبق الحفظ بمقداره</span>`;
}

function bplOf(st) {
  const p0 = st.plan || {};
  /* (٧٤١) طالبُ الخطة الافتراضية: ما لم يُحفظ في بطاقته يُعرض من الخطة الافتراضية (خطة مسجده إن كانت)،
     لا «نصف وجه» ثابتاً في الكود — فكان حفظُ البطاقة يكتبه فيخالف الخطةَ أبداً */
  let p = p0;
  try {
    if (stuOnDefaultPlan(st)) {
      const d = sysDefaultPlanVals(st);
      /* (٧٤٧) اتجاهُ المراجعة من الخطة الافتراضية إن ضُبط فيها فعلاً، وإلّا ما تُولَّد به (bplRevDirShown) */
      if (!defRevDirStored(st)) delete d.revDir;
      p = Object.assign({}, d, Object.keys(p0).reduce((o, k) => { if (p0[k] !== undefined && p0[k] !== "") o[k] = p0[k]; return o; }, {}));
    }
  } catch (e) { console.warn("bplOf/default:", e); }
  return {
    hifzOn:   p.hifzOn   !== false,
    hifzType: p.hifzType || PLAN_QTY_TYPE[0],
    hifzQty:  p.hifzQty  || "نصف وجه",
    hifzDir:  spDirText(p.hifzDir || PLAN_DIR[0]),
    revOn:    p.revOn    !== false,
    revType:  p.revType  || PLAN_QTY_TYPE[0],
    revQty:   p.revQty   || "وجه",
    /* (٧٤٧) وما لم يُحدَّد يُعرض بالاتجاه الذي تُولَّد به المراجعةُ فعلاً (revDirFor) — كان يُعرض «من الفاتحة»
       والمراجعةُ تُولَّد باتجاه الحفظ */
    revDir:   spDirText(p.revDir || bplRevDirShown(st) || PLAN_DIR[0]),
    tatOn:    !!p.tatOn,
    tatCount: Number(p.tatCount) || 0,
    /* تلاوةُ الدرس الجديد: ركنٌ متفرّعٌ من الحفظ يسبقه بمقداره */
    tilOn:    !!p.tilOn,
    /* الابتداء — السورةُ والآية (الحقولُ نفسُها التي تكتبها بطاقةُ الطالب) */
    hifzSura: p.hifzSura || "", hifzAyah: Number(p.hifzAyah) || 1,
    revSura:  p.revSura  || "", revAyah:  Number(p.revAyah)  || 1
  };
}

function bplRevDirShown(st) {
  try {
    if (!st || st.id == null || typeof revDirFor !== "function") return "";
    const pl = planOfStudent(st);
    if (!pl) return "";
    return revDirFor(pl, st) === "backward" ? PLAN_DIR[1] : PLAN_DIR[0];
  } catch (e) { console.warn("bplRevDirShown:", e); return ""; }
}

function bplTouch(id) {
  const k = String(id);
  if (!BPL.edit[k]) {
    const st = DB.students.find(x => String(x.id) === k);
    BPL.edit[k] = bplOf(st || {});
  }
  return BPL.edit[k];
}

window.bplSet = function (id, key, value) {
  const e = bplTouch(id);
  e[key] = value;
  bplSyncBtn();
};

window.bplToggle = function (id, key, btn) {
  const e = bplTouch(id);
  e[key] = !e[key];
  if (btn) btn.classList.toggle("on", e[key]);
  bplSyncBtn();
};

window.bplStep = function (id, delta) {
  const e = bplTouch(id);
  e.tatCount = Math.max(0, (Number(e.tatCount) || 0) + delta);
  const out = document.getElementById("bplN" + id);
  if (out) out.textContent = e.tatCount;
  bplSyncBtn();
};

window.bplCols = function (key, on) {
  BPL.cols[key] = on ? 1 : 0;
  mount();
};

function bplSyncBtn() {
  const btn = document.getElementById("bplApply");
  if (!btn) return;
  const n = Object.keys(BPL.edit).length;
  btn.disabled = !n;
  btn.textContent = "تعديل الخطة" + (n ? " (" + n + ")" : "");
}

window.bplApply = function () {
  const ids = Object.keys(BPL.edit);
  if (!ids.length) { showToast("لم تعدّل خطة أحد", "warn"); return; }
  const rows = ids.map(sid => {
    const st = DB.students.find(x => String(x.id) === String(sid));
    if (!st) return null;
    const ch = BPL.edit[sid] || {};
    const text = Object.keys(ch).map(k => k + ": " + (typeof ch[k] === "object" ? JSON.stringify(ch[k]) : String(ch[k]))).join(" · ");
    return { id: st.id, name: st.name, text: text, change: esc(text || "—") };
  }).filter(Boolean);
  BPL.__rows = rows;
  bulkConfirm("تعديل الخطة", rows, "window.bplApplyDo();");
};

window.bplApplyDo = function () {
  const ids = Object.keys(BPL.edit);
  if (!ids.length) { closeModal(); showToast("لم تعدّل خطة أحد", "warn"); return; }
  const planned = BPL.__rows || [];
  /* (٥٥٧) المحرّكُ لا يُزامَن إلا لمن قُبل حفظُ خطته، و«عُدّلت» بعد قبول الخادم لهم كلِّهم —
     ومن رُفض تعود خطتُه كما كانت وتبقى النافذةُ بتعديلاته */
  const done = [];
  const jobs = ids.map(function (sid) {
    const st = DB.students.find(x => String(x.id) === String(sid));
    if (!st) return Promise.resolve(null);
    const had = Object.prototype.hasOwnProperty.call(st, "plan"), prev = st.plan;
    const _ek = Object.keys(BPL.edit[sid] || {});
    st.plan = Object.assign({}, st.plan || {}, BPL.edit[sid]);
    return Promise.resolve(persistSet("students", st)).then(ok => {
      if (ok === false) { if (had) st.plan = prev; else delete st.plan; return false; }
      /* وتصل الخطةُ إلى المحرّك كما يصلها حفظُ بطاقة الطالب (spSyncEnginePlan)
         — وإلّا بقي الابتداءُ والمقدارُ في st.plan لا يقرؤهما مولّدُ الواجبات.
         ومن سُجّل «تحضير فقط» لا تُنشأ له خطة. */
      if (st.enrollType !== "attend") {
        try { spSyncEnginePlan(st, { keys: _ek }); } catch (e) { console.warn("bplApply/sync:", e); }
      }
      done.push(String(sid));
      return true;
    });
  });
  return Promise.all(jobs).then(r => {
    if (done.length) bulkLog("bulk-plans", "تعديل الخطة", planned.filter(x => done.indexOf(String(x.id)) > -1));
    if (r.some(x => x === false)) {
      done.forEach(sid => { delete BPL.edit[sid]; });
      mount(); return false;
    }
    closeModal();
    BPL.edit = {}; BPL.__rows = null;
    showToast("عُدّلت خطة " + done.length + " طالباً", "success");
    mount();
    return true;
  });
};

/* =========================================================================
   رأسُ الجدول يعمل على الطلاب كلِّهم
   -------------------------------------------------------------------------
   «الأزرارُ التي فوق تكون تفعيلَ وعدمَ تفعيل الكلّ، وأيُّ اختيارٍ منها
   يكون على كلّ الطلاب». فمفتاحُ الرأس يقلب الركنَ للجميع، وقائمتُه تضع
   قيمتَها في صفّ كلّ طالب. والكتابةُ لا تقع إلّا بزرّ «تعديل الخطة».
   ========================================================================= */
/* رأسُ الجدول يعمل على الطلاب الظاهرين (البحثُ واختيارُ «اسم الطالب») */
function bplAllIds() {
  const rows = document.querySelectorAll("#blkBody tr[data-sid]");
  if (rows.length) return [].filter.call(rows, tr => tr.style.display !== "none").map(tr => String(tr.dataset.sid));
  return (cur("students") || []).map(x => String(x.id));
}

/* ركيزةٌ من الخطة الافتراضية: مفعّلةٌ أم موقوفة (بطبقة المسجد) */
function bplSysOn(k) {
  try { return ((sysPrgCfg("sys_default").pillars || {})[k] || {}).on === true; } catch (e) { return false; }
}

/* ---------- «اسم الطالب (١٥ / ١١٦)»: اختيارُ الطلاب المعروضين ---------- */
function bplPickCount() {
  const all = (cur("students") || []).length;
  const n = BPL.pick ? Object.keys(BPL.pick).length : all;
  return toArabicDigits(n) + " / " + toArabicDigits(all);
}
window.bplPickOpen = function (btn) {
  const was = btn.classList.contains("open");
  bddClose();
  if (was) return;
  btn.classList.add("open");
  const studs = cur("students") || [];
  const on = id => !BPL.pick || !!BPL.pick[String(id)];
  const pop = document.createElement("div");
  pop.id = "bddPop"; pop.className = "bdd-pop bpl-pickpop";
  pop.innerHTML = `<div class="bdd-head">الطلاب المعروضون</div>
    <div class="bdd-search">${ic("search", 16)}<input placeholder="ابحث…" oninput="window.bddFind(this.value)"></div>
    <div class="bpl-pickbar">
      <button type="button" onclick="window.bplPickAll(true)">تحديد الكل</button>
      <button type="button" onclick="window.bplPickAll(false)">إلغاء التحديد</button>
    </div>
    <div class="bdd-list">${studs.map(st => `<label class="bdd-item bpl-pickit" data-t="${esc(st.name || "")}">
      <input type="checkbox" value="${esc(String(st.id))}" ${on(st.id) ? "checked" : ""} onchange="window.bplPickOne(this)">
      <span class="bdd-t">${esc(st.name || "—")}</span></label>`).join("")}</div>`;
  document.body.appendChild(pop);
  const r = btn.getBoundingClientRect();
  const w = Math.max(r.width, 260);
  pop.style.width = w + "px";
  pop.style.top = (r.bottom + 6 + window.scrollY) + "px";
  pop.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8) + window.scrollX) + "px";
  setTimeout(() => {
    document.addEventListener("mousedown", bddOutside, true);
    document.addEventListener("keydown", bddKey, true);
    const q = pop.querySelector(".bdd-search input"); if (q) q.focus();
  }, 0);
};
function bplPickPaint() {
  const b = document.getElementById("bplPickBtn");
  if (b) { const l = b.querySelector(".bdd-lbl"); if (l) l.textContent = "اسم الطالب (" + bplPickCount() + ")"; }
  blkFilter();
}
window.bplPickOne = function (cb) {
  const studs = cur("students") || [];
  if (!BPL.pick) { BPL.pick = {}; studs.forEach(st => { BPL.pick[String(st.id)] = true; }); }
  if (cb.checked) BPL.pick[cb.value] = true; else delete BPL.pick[cb.value];
  if (Object.keys(BPL.pick).length === studs.length) BPL.pick = null;
  bplPickPaint();
};
window.bplPickAll = function (on) {
  BPL.pick = on ? null : {};
  document.querySelectorAll("#bddPop .bpl-pickit input").forEach(c => { c.checked = !!on; });
  bplPickPaint();
};

function bplPaintKey(key, value) {
  document.querySelectorAll('#blkBody [data-k="' + key + '"]').forEach(function (el) {
    if (el.classList.contains("bpl-tog")) { el.classList.toggle("on", !!value); return; }
    if (el.tagName === "SELECT") {
      if (![].some.call(el.options, o => o.value === String(value))) {
        el.insertAdjacentHTML("beforeend", "<option>" + esc(String(value)) + "</option>");
      }
      el.value = String(value);
      return;
    }
    if (el.tagName === "INPUT") { el.value = String(value); return; }
    el.textContent = String(value);                         /* عدّادُ التثبيت */
  });
  bddSyncAll();
}

window.bplAll = function (key, value) {
  if (value === "" || value == null) return;
  const ids = bplAllIds();
  ids.forEach(id => { bplTouch(id)[key] = value; });
  bplPaintKey(key, value);
  bplSyncBtn();
  showToast("طُبّق على " + toArabicDigits(ids.length) + " طالباً — اضغط «تعديل الخطة» للحفظ", "success");
};

window.bplAllTog = function (key, btn) {
  const ids = bplAllIds();
  if (!ids.length) return;
  /* إن كان فيهم من هو مطفأ فالتشغيلُ للجميع، وإلّا فالإطفاء */
  const anyOff = ids.some(id => !(BPL.edit[id] || bplOf(DB.students.find(x => String(x.id) === id) || {}))[key]);
  ids.forEach(id => { bplTouch(id)[key] = anyOff; });
  bplPaintKey(key, anyOff);
  if (btn) btn.classList.toggle("on", anyOff);
  bplSyncBtn();
};

/* قائمةُ السور تُملأ عند فتحها — ١١٤ خياراً في كلّ صفٍّ تُثقل الجدول */
window.bplSuraFill = function (sel) {
  if (!sel || sel.dataset.filled || !window.Quran || typeof Quran.surahs !== "function") return;
  sel.dataset.filled = "1";
  return Quran.surahs().then(function (list) {
    const names = (list || []).map(x => (x && (x.n || x.name)) || "").filter(Boolean);
    if (!names.length) { delete sel.dataset.filled; return; }
    const cur0 = sel.value;
    const head = sel.querySelector('option[value=""]');
    sel.innerHTML = (head ? head.outerHTML : "") +
      names.map(n => "<option" + (n === cur0 ? " selected" : "") + ">" + esc(n) + "</option>").join("");
    if (cur0) sel.value = cur0;
  }).catch(function () { delete sel.dataset.filled; });
};

/* الخطةُ المنسوبةُ إلى الطالب — قراءةٌ محضة من سجلّ خطته (planOfStudent) */
function bplPlanCell(st) {
  if (st && st.enrollType === "attend") return `<span class="bpl-pl none">تحضير فقط</span>`;
  const p = planOfStudent(st);
  if (!p) return `<span class="bpl-pl none">بلا خطة</span>`;
  const ok = v => v && v !== "—";
  const nm = p.templateName || [p.program, p.level].filter(ok).join(" — ") || "خطة";
  const off = p.status && p.status !== "نشطة";
  return `<span class="bpl-pl${off ? " off" : ""}" title="${esc(nm)}">${esc(nm)}${off ? ` <small>(${esc(p.status)})</small>` : ""}</span>`;
}

function adminBulkPlans() {
  const studs = cur("students");
  /* مديرُ المسجد يسمّيها «تعديل الخطة الافتراضية» — وغيرُه كما كان */
  const bplTitle = (meUser().role === "mosqueManager") ? "تعديل الخطة الافتراضية" : "تعديل خطط التسميع";
  const C = BPL.cols;

  const sel = (id, key, value, opts) =>
    `<select class="blk-sel" data-k="${key}" onchange="window.bplSet('${jsAttr(id)}','${key}', this.value)">
      ${opts.map(o => `<option${o === value ? " selected" : ""}>${esc(o)}</option>`).join("")}
    </select>`;

  const tog = (id, key, on, label) =>
    `<button type="button" class="bpl-tog${on ? " on" : ""}" data-k="${key}"
      onclick="window.bplToggle('${jsAttr(id)}','${key}', this)">
      <span class="bpl-knob"></span><b>${esc(label)}</b></button>`;

  /* الابتداء: السورةُ (تُملأ عند الفتح) والآية */
  const start = (id, sk, ak, sura, ayah) => `<div class="bpl-start">
      <select class="blk-sel bpl-sura" data-k="${sk}" onfocus="window.bplSuraFill(this)" onmousedown="window.bplSuraFill(this)"
        onchange="window.bplSet('${jsAttr(id)}','${sk}', this.value)">
        <option value="">— لم يُحدَّد —</option>${sura ? `<option selected>${esc(sura)}</option>` : ""}</select>
      <input type="number" min="1" class="bpl-ayah" data-k="${ak}" value="${Number(ayah) || 1}" title="الآية"
        onchange="window.bplSet('${jsAttr(id)}','${ak}', Math.max(1, Number(this.value) || 1))">
    </div>`;

  /* ركائزُ الخطة الافتراضية: حالتُها منها، تُضبط من «الإعدادات» في بطاقة الطالب */
  const sysCell = k => `<td class="bpl-sys"><span class="bpl-pl${bplSysOn(k) ? "" : " none"}">${bplSysOn(k) ? "مفعّل" : "موقوف"}</span></td>`;
  if (BPL.pick) Object.keys(BPL.pick).forEach(id => { if (!studs.some(st => String(st.id) === id)) delete BPL.pick[id]; });

  const rows = studs.length ? studs.map(function (st, i) {
    const e = BPL.edit[String(st.id)] || bplOf(st);
    const hide = BPL.pick && !BPL.pick[String(st.id)];
    return `<tr data-name="${esc(st.name || "")}" data-sid="${esc(String(st.id))}"${hide ? ' style="display:none"' : ""}>
      <td class="pt-num blk-idx">${i + 1}</td>
      <td class="pt-name">${esc(st.name || "—")}</td>
      <td class="bpl-plc">${bplPlanCell(st)}</td>
      ${C.hifz ? `
        <td class="bpl-sw">${tog(st.id, "hifzOn", e.hifzOn, "الحفظ")}</td>
        <td>${sel(st.id, "hifzType", e.hifzType, PLAN_QTY_TYPE)}</td>
        <td>${sel(st.id, "hifzQty",  e.hifzQty,  PLAN_QTY)}</td>
        <td>${sel(st.id, "hifzDir",  e.hifzDir,  PLAN_DIR)}</td>
        <td>${start(st.id, "hifzSura", "hifzAyah", e.hifzSura, e.hifzAyah)}</td>` : ""}
      ${C.review ? `
        <td class="bpl-sw">${tog(st.id, "revOn", e.revOn, "المراجعة")}</td>
        <td>${sel(st.id, "revType", e.revType, PLAN_QTY_TYPE)}</td>
        <td>${sel(st.id, "revQty",  e.revQty,  PLAN_QTY)}</td>
        <td>${sel(st.id, "revDir",  e.revDir,  PLAN_DIR)}</td>
        <td>${start(st.id, "revSura", "revAyah", e.revSura, e.revAyah)}</td>` : ""}
      ${C.tathbit ? `
        <td class="bpl-sw">${tog(st.id, "tatOn", e.tatOn, "التثبيت")}</td>
        <td class="bpl-step">
          <button type="button" onclick="window.bplStep('${jsAttr(st.id)}', 1)">+</button>
          <span id="bplN${esc(String(st.id))}" data-k="tatCount">${e.tatCount}</span>
          <button type="button" onclick="window.bplStep('${jsAttr(st.id)}', -1)">−</button>
        </td>` : ""}
      ${C.tathbitCum ? sysCell("tathbitCum") : ""}
      ${C.tilawah ? `<td class="bpl-sw">${tog(st.id, "tilOn", e.tilOn, "التلاوة")}</td>` : ""}
      ${C.tilawahNext ? sysCell("tilawahNext") : ""}
      ${C.reviewExtra ? sysCell("reviewExtra") : ""}
      ${C.reviewCum ? sysCell("reviewCum") : ""}
    </tr>`;
  }).join("") : `<tr><td colspan="20" class="pt-muted" style="text-align:center;padding:22px">لا طلاب في نطاقك.</td></tr>`;

  const colBox = (key, label) =>
    `<label class="bpl-chk"><input type="checkbox" ${C[key] ? "checked" : ""}
      onchange="window.bplCols('${key}', this.checked)"><span>${esc(label)}</span></label>`;

  const n = Object.keys(BPL.edit).length;

  /* ---------- رأسُ الجدول: كلُّ عنصرٍ فيه يعمل على الطلاب كلِّهم ---------- */
  const allOn = key => studs.length > 0 && studs.every(st => !!(BPL.edit[String(st.id)] || bplOf(st))[key]);
  const hTog = (key, label) => `<button type="button" class="bpl-tog bpl-htog${allOn(key) ? " on" : ""}"
      title="تفعيل / إلغاء ${esc(label)} للجميع" onclick="window.bplAllTog('${key}', this)">
      <span class="bpl-knob"></span><b>${esc(label)}</b></button>`;
  const hSel = (key, label, opts) => `<select class="blk-sel bpl-hsel" title="${esc(label)} — للجميع"
      onchange="window.bplAll('${key}', this.value); this.selectedIndex = 0;">
      <option value="">${esc(label)}</option>${opts.map(o => `<option>${esc(o)}</option>`).join("")}</select>`;
  const hStart = (sk, ak, label) => `<div class="bpl-start">
      <select class="blk-sel bpl-hsel bpl-sura" title="${esc(label)} — للجميع"
        onfocus="window.bplSuraFill(this)" onmousedown="window.bplSuraFill(this)"
        onchange="window.bplAll('${sk}', this.value); this.selectedIndex = 0;">
        <option value="">${esc(label)}</option></select>
      <input type="number" min="1" class="bpl-ayah bpl-hayah" placeholder="آية" title="آيةُ الابتداء — للجميع"
        onchange="if (this.value) { window.bplAll('${ak}', Math.max(1, Number(this.value) || 1)); this.value = ''; }">
    </div>`;
  const hNum = (key, label) => `<input type="number" min="0" class="bpl-ayah bpl-hayah" placeholder="${esc(label)}"
      title="${esc(label)} — للجميع" onchange="if (this.value !== '') { window.bplAll('${key}', Math.max(0, Number(this.value) || 0)); this.value = ''; }">`;

  return `<div class="page">
    ${pageHead(bplTitle, "", backArrow())}
    <div class="blk-note">${ic("info", 15)} يمكن تعديل حتى ١٠٠ طالب في المرة الواحدة — وما تختاره في رأس الجدول يُطبَّق على الطلاب الظاهرين</div>

    <!-- «شيل هذه العلامات»: رُفع شريطُ مربّعات الأعمدة — والأعمدةُ على افتراضها (BPL.cols) -->

    <div class="fac-toolbar" style="margin-bottom:12px">
      <div class="fac-searchbox">
        <input placeholder="إبحث عن طالب" oninput="window.blkSearch(this.value)">
      </div>
      <span class="muted" style="font-size:12.5px;margin-inline-start:auto">${studs.length} طالباً</span>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable blk-table bpl-table">
      <thead><tr>
        <th class="blk-idx">#</th>
        <th class="bpl-nameh"><button type="button" class="bdd-btn" id="bplPickBtn" onclick="window.bplPickOpen(this)"
          title="اختر الطلاب المعروضين"><span class="bdd-lbl">اسم الطالب (${bplPickCount()})</span>${BDD_CHEV}</button></th>
        <th>الخطة المنسوبة</th>
        ${C.hifz ? `<th class="bpl-h">${hTog("hifzOn", "الحفظ")}</th>
          <th class="bpl-h">${hSel("hifzType", "نوع كمية الحفظ", PLAN_QTY_TYPE)}</th>
          <th class="bpl-h">${hSel("hifzQty", "كمية الحفظ", PLAN_QTY)}</th>
          <th class="bpl-h">${hSel("hifzDir", "اتجاه الحفظ", PLAN_DIR)}</th>
          <th class="bpl-h">${hStart("hifzSura", "hifzAyah", "ابتداء الحفظ")}</th>` : ""}
        ${C.review ? `<th class="bpl-r">${hTog("revOn", "المراجعة")}</th>
          <th class="bpl-r">${hSel("revType", "نوع كمية المراجعة", PLAN_QTY_TYPE)}</th>
          <th class="bpl-r">${hSel("revQty", "كمية المراجعة", PLAN_QTY)}</th>
          <th class="bpl-r">${hSel("revDir", "اتجاه المراجعة", PLAN_DIR)}</th>
          <th class="bpl-r">${hStart("revSura", "revAyah", "ابتداء المراجعة")}</th>` : ""}
        ${C.tathbit ? `<th class="bpl-t">${hTog("tatOn", "التثبيت")}</th>
          <th class="bpl-t">${hNum("tatCount", "عدد دروس التثبيت")}</th>` : ""}
        ${C.tathbitCum ? `<th class="bpl-t bpl-sysh">التثبيت التراكمي<small>من الخطة الافتراضية</small></th>` : ""}
        <!-- «التلاوة»: مفتاحُ «تلاوة الدرس الجديد» (st.plan.tilOn) نفسُه الذي في
             بطاقة الطالب — ومفتاحُ الرأس يقلبه للظاهرين -->
        ${C.tilawah ? `<th class="bpl-l">${hTog("tilOn", "التلاوة")}</th>` : ""}
        ${C.tilawahNext ? `<th class="bpl-l bpl-sysh">تلاوة الدرس القادم<small>من الخطة الافتراضية</small></th>` : ""}
        ${C.reviewExtra ? `<th class="bpl-r bpl-sysh">المراجعة الإضافية<small>من الخطة الافتراضية</small></th>` : ""}
        ${C.reviewCum ? `<th class="bpl-r bpl-sysh">المراجعة التراكمية<small>من الخطة الافتراضية</small></th>` : ""}
      </tr></thead>
      <tbody id="blkBody">${rows}</tbody>
    </table></div></div>

    <div class="blk-foot">
      <button class="btn btn-primary blk-apply" id="bplApply"
        onclick="window.bplApply()"${n ? "" : " disabled"}>تعديل الخطة${n ? " (" + n + ")" : ""}</button>
    </div>
  </div>`;
}

function adminBulkMove()      { return blkScreen({ title: "نقل الطلاب", action: "نقل الطلاب",
                                  cols: ["curCircle", "toCircle"], circleHead: true }); }
function adminBulkLevels()    { return blkScreen({ title: "تعديل المستويات المتعدد", action: "تعديل المستوى",
                                  cols: ["curCircle", "curLevel", "toLevel", "program"] }); }
/* «نقل وتعديل المستوى هي تعديلُ ونقلُ المستويات وليس الطلاب» — فصفوفُه
   المستوياتُ نفسُها (lvmScreen). وخياراتُ blkScreen للطلاب باقيةٌ كما هي. */
/* «تعديل البرامج والمستويات» — بشكل الجدول المرسَل:
   م · اسم الطالب · اسم الحلقة · البرنامج الحالي · نقل إلى برنامج · اختيار المستوى
   وكلُّ عنوانٍ «فلتر»، أي تحديدُ الكلّ: اسمُ الطالب قائمةُ تحديد، والحلقةُ
   والبرنامجُ الحاليّ يحصران الصفوف، و«نقل إلى برنامج» و«اختيار المستوى»
   يُطبَّقان على الظاهرين كلِّهم. وزرُّ «حفظ التعديل» أسفلَ الجدول. */
function adminBulkMoveLevel() { return jzmScreen(); }

/* =========================================================================
   «تعديل البرامج والمستويات»
   -------------------------------------------------------------------------
   الصفوف: طلابُ النطاق المسندون إلى برنامج — من على «الخطة الافتراضية»
   لا يظهرون.

   «البرنامج» في هذه الشاشة هو الجزء (جزء عمّ · جزء تبارك …) كما في
   الجدول المرسَل. والجزءُ لا حقلَ له في السجلّات: يُستخرج من حدود المستوى
   (fromSurah · fromAyah) بفهرس QJUZ. و«اختيار المستوى» ترتيبُه في ذلك
   الجزء (الأول … الخامس) — من مستويات برنامج الطالب فيه أوّلاً.

   والكتابةُ عند «حفظ التعديل» المستوى وحدَه — st.levelId و st.level —
   بالطريق الذي كتبته blkApply. ولا يُمسّ برنامجٌ ولا حلقةٌ ولا خطة.
   ========================================================================= */
/* pick: الطلابُ المحدَّدون من عنوان «اسم الطالب» — null = كلُّهم
   circle / from: تصفيةُ الحلقة والبرنامج الحالي · to / lv: الاختيارات */
const JZM = { pick: null, circle: "", from: "", to: {}, lv: {}, cset: null, fset: null };

/* أسماءُ الأجزاء بعُرف الحلقات: بأوّل كلمةٍ منه، والأواخرُ بسورتها
   («جزء عمّ · جزء تبارك …»). أسماءٌ للعرض فحسب — لا تُكتب في سجلّ. */
const JZM_NAMES = ["", "الم", "سيقول", "تلك الرسل", "لن تنالوا", "والمحصنات",
  "لا يحب الله", "وإذا سمعوا", "ولو أننا", "قال الملأ", "واعلموا",
  "يعتذرون", "وما من دابة", "وما أبرئ", "ربما", "سبحان",
  "قال ألم", "اقترب", "قد أفلح", "وقال الذين", "أمّن خلق",
  "اتل ما أوحي", "ومن يقنت", "وما لي", "فمن أظلم", "إليه يرد",
  "الأحقاف", "الذاريات", "قد سمع", "تبارك", "عمّ"];
/* «نقل إلى برنامج»: الأجزاءُ الخمسة — عمّ · تبارك · قد سمع · الذاريات · الأحقاف */
const JZM_ADD = [30, 29, 28, 27, 26];
/* «اختيار المستوى»: الأول حتى الخامس */
const JZM_ADD_LV = [1, 2, 3, 4, 5];
function jzmAddName(n) { return "المستوى " + juzOrd(n); }
function jzmName(j) {
  const n = Number(j) || 0;
  if (!n) return "";
  return JZM_NAMES[n] ? "جزء " + JZM_NAMES[n] : "الجزء " + juzOrd(n);
}
/* الجزءُ الذي يقع فيه موضعٌ (سورة · آية) */
function jzmJuzAt(s, a) {
  s = Number(s) || 0; a = Number(a) || 1;
  if (!s || typeof QJUZ === "undefined") return 0;
  let j = 0;
  QJUZ.forEach(r => { if (s > r[2] || (s === r[2] && a >= r[3])) j = r[0]; });
  return j;
}
function jzmLvJuz(l) { return l ? jzmJuzAt(l.fromSurah, l.fromAyah || 1) : 0; }
function jzmPlan(st) { try { return planOfStudent(st) || {}; } catch (e) { return {}; } }
function jzmProgId(st) { return String(jzmPlan(st).programId || st.programId || ""); }
/* على الخطة الافتراضية: لا برنامجَ مسند، أو برنامجٌ من برامج النظام */
function jzmOnDefault(st) { const p = jzmProgId(st); return !p || /^sys_/.test(p); }
function jzmStudents() { return (cur("students") || []).filter(st => !jzmOnDefault(st)); }
/* الجزءُ الحاليّ: جزءُ مستواه، وإلّا جزءُ موضعه في الخطة */
function jzmCurJuz(st) {
  const l = (DB.levels || []).find(x => String(x.id) === String(st.levelId || ""));
  const j = jzmLvJuz(l);
  if (j) return j;
  const p = jzmPlan(st);
  return jzmJuzAt(p.currentS || p.hifzFromS, p.currentA || p.hifzFromA);
}
/* مستوياتُ الجزء — بحدودها لا بأسمائها */
function jzmLevels(j) {
  j = Number(j) || 0;
  return (cur("levels") || []).filter(l => j && jzmLvJuz(l) === j)
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}
/* «نقل إلى برنامج» برامجُ المدير الموجودة — لا الأجزاء — ما عدا البرنامجَ
   الذي يُنقل منه الطالب. و«اختيار المستوى» ترتيبُ المستوى في البرنامج
   المنقول إليه (أو في برنامجه إن لم يُنقل): الأول … الخامس. */
function jzmProgList() {
  return (cur("programs") || []).filter(x => !/^sys_/.test(String(x.id)) && (x.status || "فعال") === "فعال");
}
function jzmProgById(pid) { return (cur("programs") || []).find(x => String(x.id) === String(pid)) || null; }
/* المستوى رقم n في البرنامج pid */
function jzmTarget(st, pid, n) {
  return pid ? (lvxOf(pid)[(Number(n) || 0) - 1] || null) : null;
}
/* برنامجُ الصفّ: المنقولُ إليه إن اختير، وإلّا برنامجُه الحالي */
function jzmRowJuz(st) { return JZM.to[String(st.id)] || jzmProgId(st); }
function jzmCircleKey(st) { return String(st.circleId || st.circle || ""); }

function jzmShownOk(st, i) {
  const sid = String(st.id);
  /* «غيّر الفلاتر لزرّ تحديد الكل» — الحلقةُ والبرنامجُ الحاليّ قائمتا تحديدٍ
     بمربّعات كاسم الطالب: cset · fset (null = الكلّ) */
  return (!JZM.pick || !!JZM.pick[sid]) &&
         (!JZM.cset || !!JZM.cset[jzmCircleKey(st)]) &&
         (!JZM.fset || !!JZM.fset[jzmProgId(st)]) &&
         (!JZM.circle || jzmCircleKey(st) === JZM.circle) &&
         (!JZM.from || String(jzmCurJuz(st)) === JZM.from);
}

function jzmSpec(kind) {
  const studs = jzmStudents();
  if (kind === "jzCircle") {
    const seen = {}, items = [];
    studs.forEach(st => {
      const k = jzmCircleKey(st); if (!k || seen[k]) return;
      seen[k] = 1;
      items.push({ v: k, t: st.circle || "—", n: studs.filter(x => jzmCircleKey(x) === k).length });
    });
    const curName = (items.find(it => it.v === JZM.circle) || {}).t || "";
    return { title: "اسم الحلقة", head: "اسم الحلقة", cur: JZM.circle, curName,
             reset: "كلُّ الحلقات", items, pick: window.jzmCircle };
  }
  if (kind === "jzFrom") {
    const js = {};
    JZM_ADD.forEach(j => { js[j] = 1; });
    studs.forEach(st => { const j = jzmCurJuz(st); if (j) js[j] = 1; });
    const list = Object.keys(js).map(Number).sort((a, b) => b - a);
    return { title: "البرنامج الحالي", head: "البرنامج الحالي", cur: JZM.from, curName: jzmName(JZM.from),
             reset: "كلُّ البرامج",
             items: list.map(j => ({ v: String(j), t: jzmName(j), n: studs.filter(st => jzmCurJuz(st) === j).length })),
             pick: window.jzmFrom };
  }
  if (kind === "jzTo") {
    /* ما عدا البرنامجَ الذي كلُّ الظاهرين فيه — منه يُنقلون */
    const shown = studs.filter(st => jzmShownOk(st)).map(jzmProgId);
    const same = shown.length && shown.every(x => x === shown[0]) ? shown[0] : "";
    return { title: "انقل الطلاب الظاهرين إلى", head: "نقل إلى برنامج",
      items: jzmProgList().filter(p => String(p.id) !== same)
        .map(p => ({ v: String(p.id), t: p.name || "—", n: lvxOf(p.id).length })), pick: window.jzmToAll };
  }
  return {
    title: "اختر المستوى للطلاب الظاهرين", head: "اختيار المستوى",
    items: JZM_ADD_LV.map(k => ({ v: String(k), t: jzmAddName(k) })), pick: window.jzmLvAll };
}

function jzmCount() { return Object.keys(Object.assign({}, JZM.to, JZM.lv)).length; }
function jzmSyncBtn() {
  const b = document.getElementById("jzmApply");
  if (!b) return;
  const n = jzmCount();
  b.disabled = !n;
  b.textContent = "حفظ التعديل" + (n ? " (" + toArabicDigits(n) + ")" : "");
}
function jzmFilter() {
  let n = 0;
  document.querySelectorAll("#jzmBody tr[data-sid]").forEach(tr => {
    const st = (DB.students || []).find(x => String(x.id) === String(tr.dataset.sid));
    const ok = !!st && jzmShownOk(st);
    tr.style.display = ok ? "" : "none";
    if (ok) n++;
  });
  const o = document.getElementById("jzmShown");
  if (o) o.textContent = toArabicDigits(n) + " طالباً";
  return n;
}
/* خياراتُ المستوى في الصفّ تتبع برنامجَه (الجزء): ما لا وجودَ له فيه معطَّل */
function jzmRowLevels(tr) {
  const sid = String(tr.dataset.sid);
  const st = (DB.students || []).find(x => String(x.id) === sid);
  const sel = tr.querySelector('select[data-k="lv"]');
  if (!st || !sel) return;
  const j = jzmRowJuz(st);
  [].forEach.call(sel.options, o => { if (o.value) o.disabled = !jzmTarget(st, j, o.value); });
  if (JZM.lv[sid] && !jzmTarget(st, j, JZM.lv[sid])) { delete JZM.lv[sid]; sel.value = ""; }
  bddSyncSel(sel);
}
/* تغييرُ ما يظهر يرفع الاختيارات: لا يُعدَّل طالبٌ لا يظهر */
function jzmClearPicks() {
  JZM.to = {}; JZM.lv = {};
  document.querySelectorAll("#jzmBody tr[data-sid]").forEach(tr => {
    tr.querySelectorAll("select.blk-sel").forEach(s => { s.value = ""; });
    jzmRowLevels(tr);
  });
  bddSyncAll();
}

window.jzmPickTo = function (sid, v, el) {
  if (v) JZM.to[String(sid)] = String(v); else delete JZM.to[String(sid)];
  const tr = el && el.closest ? el.closest("tr") : null;
  if (tr) jzmRowLevels(tr);
  jzmSyncBtn();
};
window.jzmPickLv = function (sid, v) {
  if (v) JZM.lv[String(sid)] = String(v); else delete JZM.lv[String(sid)];
  jzmSyncBtn();
};
window.jzmCircle = function (k) {
  JZM.circle = String(k || "");
  jzmClearPicks(); jzmFilter(); jzmSyncBtn(); bddLabel("jzmCircleSel");
};
window.jzmFrom = function (j) {
  JZM.from = String(j || "");
  jzmClearPicks(); const n = jzmFilter(); jzmSyncBtn(); bddLabel("jzmFromSel");
  if (JZM.from && !n) showToast("لا طلابَ في هذا البرنامج", "warn");
};
function jzmEachShown(fn) {
  document.querySelectorAll("#jzmBody tr[data-sid]").forEach(tr => {
    if (tr.style.display === "none") return;
    const st = (DB.students || []).find(x => String(x.id) === String(tr.dataset.sid));
    if (st) fn(st, tr);
  });
}
window.jzmToAll = function (j) {
  const v = String(j || ""); if (!v) return;
  let n = 0;
  jzmEachShown((st, tr) => {
    const s = tr.querySelector('select[data-k="to"]'); if (!s) return;
    if (jzmProgId(st) === v) return;              /* هو فيه أصلاً — لا يُنقل إليه */
    s.value = v; JZM.to[String(st.id)] = v; jzmRowLevels(tr); n++;
  });
  jzmSyncBtn(); bddSyncAll();
  showToast(n ? "اختير " + ((jzmProgById(v) || {}).name || "") + " لـ" + toArabicDigits(n) + " طالباً — اضغط «حفظ التعديل»" : "لا طالبَ يُنقل — كلُّهم فيه",
            n ? "success" : "warn");
};
window.jzmLvAll = function (k) {
  const v = String(k || ""); if (!v) return;
  let n = 0, miss = 0;
  jzmEachShown((st, tr) => {
    const s = tr.querySelector('select[data-k="lv"]'); if (!s) return;
    if (!jzmTarget(st, jzmRowJuz(st), v)) { miss++; return; }
    s.value = v; JZM.lv[String(st.id)] = v; n++;
  });
  jzmSyncBtn(); bddSyncAll();
  showToast(n ? "اختير " + jzmAddName(v) + " لـ" + toArabicDigits(n) + " طالباً — اضغط «حفظ التعديل»" +
                (miss ? " · " + toArabicDigits(miss) + " ليس في برنامجه " + jzmAddName(v) : "")
              : "لا " + jzmAddName(v) + " في برامج الطلاب الظاهرين", n ? "success" : "warn");
};

/* العناوينُ الثلاثة (اسم الطالب · اسم الحلقة · البرنامج الحالي) قائمةُ تحديدٍ
   بمربّعات — «تحديد الكل / إلغاء التحديد» — كزرّ «اسم الطالب» في «تعديل
   الخطة الافتراضية». والمختارون وحدَهم يظهرون. */
const JZM_SETS = { name: "pick", circle: "cset", from: "fset" };
const JZM_HEADS = { name: "اسم الطالب", circle: "اسم الحلقة", from: "البرنامج الحالي" };
const JZM_BTNS = { name: "jzmPickBtn", circle: "jzmCircleBtn", from: "jzmFromBtn" };
function jzmItems(kind) {
  const studs = jzmStudents();
  if (kind === "name") return studs.map(st => ({ v: String(st.id), t: st.name || "—" }));
  if (kind === "circle") {
    const seen = {}, out = [];
    studs.forEach(st => {
      const k = jzmCircleKey(st);
      if (seen[k] != null) { out[seen[k]].n++; return; }
      seen[k] = out.length;
      out.push({ v: k, t: st.circle || "بلا حلقة", n: 1 });
    });
    return out;
  }
  /* «البرنامج الحالي يعرض البرامج الموجودة التي وضعتُها — لا اسمَ بالتخمين»:
     برامجُ الإعدادات نفسُها (cur("programs")) بعدد طلاب كلٍّ، لا الأجزاء
     المستخرجة من حدود المستويات */
  return (cur("programs") || []).filter(pr => !/^sys_/.test(String(pr.id)))
    .map(pr => ({ v: String(pr.id), t: pr.name || "—",
                  n: studs.filter(st => jzmProgId(st) === String(pr.id)).length }));
}
function jzmProgName(st) {
  const pr = (cur("programs") || []).find(x => String(x.id) === jzmProgId(st));
  return pr ? (pr.name || "") : "";
}
function jzmSetLabel(kind) {
  const all = jzmItems(kind).length, set = JZM[JZM_SETS[kind]];
  const n = set ? Object.keys(set).length : all;
  return JZM_HEADS[kind] + " (" + toArabicDigits(n) + " / " + toArabicDigits(all) + ")";
}
function jzmNameLabel() { return jzmSetLabel("name"); }

window.jzmPickOpen = function (btn, kind) {
  kind = kind || "name";
  const was = btn.classList.contains("open");
  bddClose();
  if (was) return;
  btn.classList.add("open");
  const items = jzmItems(kind), set = JZM[JZM_SETS[kind]];
  const on = v => !set || !!set[String(v)];
  const pop = document.createElement("div");
  pop.id = "bddPop"; pop.className = "bdd-pop bpl-pickpop";
  pop.innerHTML = `<div class="bdd-head">${esc(JZM_HEADS[kind])}</div>
    ${items.length > 6 ? `<div class="bdd-search">${ic("search", 16)}<input placeholder="ابحث…" oninput="window.bddFind(this.value)"></div>` : ""}
    <div class="bpl-pickbar">
      <button type="button" onclick="window.jzmPickAll(true,'${kind}')">تحديد الكل</button>
      <button type="button" onclick="window.jzmPickAll(false,'${kind}')">إلغاء التحديد</button>
    </div>
    <div class="bdd-list">${items.map(it => `<label class="bdd-item bpl-pickit" data-t="${esc(it.t)}">
      <input type="checkbox" value="${esc(it.v)}" ${on(it.v) ? "checked" : ""} onchange="window.jzmPickOne(this,'${kind}')">
      <span class="bdd-t">${esc(it.t)}</span>${it.n != null ? `<span class="bdd-n">${toArabicDigits(it.n)}</span>` : ""}</label>`).join("")}</div>`;
  document.body.appendChild(pop);
  const r = btn.getBoundingClientRect();
  const w = Math.max(r.width, 260);
  pop.style.width = w + "px";
  pop.style.top = (r.bottom + 6 + window.scrollY) + "px";
  pop.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8) + window.scrollX) + "px";
  setTimeout(() => {
    document.addEventListener("mousedown", bddOutside, true);
    document.addEventListener("keydown", bddKey, true);
    const q = pop.querySelector(".bdd-search input"); if (q) q.focus();
  }, 0);
};
function jzmPickPaint() {
  Object.keys(JZM_BTNS).forEach(k => {
    const b = document.getElementById(JZM_BTNS[k]);
    if (b) { const l = b.querySelector(".bdd-lbl"); if (l) l.textContent = jzmSetLabel(k); }
  });
  jzmFilter();
  /* من خرج من الظاهرين تُرفع اختياراتُه: لا يُعدَّل طالبٌ لا يظهر */
  document.querySelectorAll("#jzmBody tr[data-sid]").forEach(tr => {
    if (tr.style.display !== "none") return;
    const sid = String(tr.dataset.sid);
    if (JZM.to[sid] || JZM.lv[sid]) {
      delete JZM.to[sid]; delete JZM.lv[sid];
      tr.querySelectorAll("select.blk-sel").forEach(x => { x.value = ""; });
      jzmRowLevels(tr);
    }
  });
  bddSyncAll(); jzmSyncBtn();
}
window.jzmPickOne = function (cb, kind) {
  kind = kind || "name";
  const key = JZM_SETS[kind], items = jzmItems(kind);
  if (!JZM[key]) { JZM[key] = {}; items.forEach(it => { JZM[key][it.v] = true; }); }
  if (cb.checked) JZM[key][cb.value] = true; else delete JZM[key][cb.value];
  if (Object.keys(JZM[key]).length === items.length) JZM[key] = null;
  jzmPickPaint();
};
window.jzmPickAll = function (on, kind) {
  JZM[JZM_SETS[kind || "name"]] = on ? null : {};
  document.querySelectorAll("#bddPop .bpl-pickit input").forEach(c => { c.checked = !!on; });
  jzmPickPaint();
};

/* =========================================================================
   تأكيدُ العمليات الجماعية وسجلُّها (٤٣٢) — مشتركٌ بين شاشاتها الأربع
   ========================================================================= */
function bulkConfirm(title, rows, doJs) {
  const list = rows.slice(0, 100).map((r, i) => `<tr><td class="pt-num">${toArabicDigits(i + 1)}</td>
      <td>${esc(r.name || "—")}</td><td>${r.change}</td></tr>`).join("");
  openModal("معاينة قبل التنفيذ", title + " — " + toArabicDigits(rows.length) + " طالباً",
    noteCard("هذا ما سيتغيّر — لا يُكتب شيءٌ قبل «تأكيد التنفيذ»، ويُسجَّل التنفيذ في سجلّ النقل." +
             (rows.length > 100 ? "<br>يُعرض أوّلُ ١٠٠ من " + toArabicDigits(rows.length) + "." : "")) +
    `<div class="pt-scroll" style="max-height:52vh"><table class="ptable">
      <thead><tr><th>#</th><th>الطالب</th><th>التغيير</th></tr></thead><tbody>${list}</tbody></table></div>`,
    `<button class="btn btn-primary" onclick="window.linkChange(function(){ ${doJs} })">تأكيد التنفيذ</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
}
function bulkLog(kind, label, rows) {
  if (!rows.length) return;
  if (!Array.isArray(DB.moveLog)) DB.moveLog = [];
  const log = { id: "mvb" + Date.now(), kind: kind, ts: Date.now(),
                from: "تعديل جماعي", to: label, count: rows.length,
                names: rows.slice(0, 50).map(r => r.name || ""),
                changes: rows.slice(0, 100).map(r => ({ studentId: String(r.id), name: r.name || "",
                                                         change: String(r.text || "") })),
                by: meUser().name || "" };
  DB.moveLog.push(log); persistSet("moveLog", log);
}

window.jzmApply = function () {
  const ids = Object.keys(Object.assign({}, JZM.to, JZM.lv));
  if (!ids.length) { showToast("لم تختر تعديلاً لأحد", "warn"); return; }
  const rows = ids.map(sid => {
    const st = (DB.students || []).find(x => String(x.id) === String(sid));
    if (!st) return null;
    const pid = jzmRowJuz(st);
    const moved = !!JZM.to[sid] && JZM.to[sid] !== jzmProgId(st);
    const l = jzmTarget(st, pid, JZM.lv[sid] || 1);
    if (!l && !moved) return null;
    if (!moved && String(st.levelId || "") === String(l.id)) return null;
    const pr = moved ? jzmProgById(pid) : null;
    const text = (moved ? (jzmProgName(st) || "بلا برنامج") + " ← " + ((pr && pr.name) || "—") + " · " : "") +
                 (st.level || "بلا مستوى") + " ← " + (l ? lvNameById(l.id) : "—");
    return { id: st.id, name: st.name, text: text, change: esc(text) };
  }).filter(Boolean);
  if (!rows.length) { showToast("لا تغيير فيما اخترت", "warn"); return; }
  JZM.__rows = rows;
  bulkConfirm("تعديل البرامج والمستويات", rows, "window.jzmApplyDo();");
};

window.jzmApplyDo = function () {
  const ids = Object.keys(Object.assign({}, JZM.to, JZM.lv));
  if (!ids.length) { closeModal(); showToast("لم تختر تعديلاً لأحد", "warn"); return; }
  const planned = JZM.__rows || [];
  const logged = [];
  let done = 0, miss = 0, refused = 0;
  /* (٥٩٤) كلُّ طالبٍ يُحفظ وينتظر الخادم: من رُفض عاد كما كان، ولا تُزامَن خطتُه
     ولا يُطبَّق عليه المستوى ولا يدخل السجلّ — ولا يُعلن «حُفظ» إلا لما قُبل */
  const jobs = [];
  ids.forEach(sid => {
    const st = (DB.students || []).find(x => String(x.id) === String(sid));
    if (!st) return;
    const _snap = JSON.parse(JSON.stringify(st));
    const pid = jzmRowJuz(st);
    const moved = !!JZM.to[sid] && JZM.to[sid] !== jzmProgId(st);
    /* نُقل بلا اختيار مستوى: المستوى الأول من البرنامج المنقول إليه (إن كان له مستويات) */
    const l = jzmTarget(st, pid, JZM.lv[sid] || 1);
    if (!l && !moved) { miss++; return; }
    if (!moved && String(st.levelId || "") === String(l.id)) return;
    if (moved) { const pr = jzmProgById(pid); if (pr) st.program = pr.name || st.program; }
    st.levelId = l ? String(l.id) : ""; st.level = l ? lvNameById(l.id) : "";
    jobs.push(Promise.resolve(persistSet("students", st)).then(ok => {
      if (ok === false) { recRestore(st, _snap); refused++; return; }
      /* سجلُّ الخطة يتبع ملفَّ الطالب (البرنامج والمستوى) بالطريق القائم نفسِه */
      if (moved && typeof spSyncEnginePlan === "function") { try { spSyncEnginePlan(st); } catch (e) {} }
      /* والمستوى المُسنَد منهجُه: تُطبَّق إعداداتُه ويبدأ من ابتدائه */
      if (st.levelId && typeof stuAdoptLevel === "function") stuAdoptLevel(st);
      done++;
      const pr = planned.find(r => String(r.id) === String(st.id));
      if (pr) logged.push(pr);
    }));
  });
  return Promise.all(jobs).then(() => {
    bulkLog("bulk-movelevel", "تعديل البرامج والمستويات", logged);
    if (refused) { mount(); return false; }
    closeModal();
    JZM.to = {}; JZM.lv = {}; JZM.__rows = null;
    showToast("حُفظ تعديل " + toArabicDigits(done) + " طالباً" +
              (miss ? " · تُخطّي " + toArabicDigits(miss) + " لا يوجد المستوى في برنامجه" : ""), done ? "success" : "warn");
    mount();
    return true;
  });
};

function jzmScreen() {
  const studs = jzmStudents();
  const total = (cur("students") || []).length;
  if (JZM.pick) Object.keys(JZM.pick).forEach(k => { if (!studs.some(st => String(st.id) === k)) delete JZM.pick[k]; });
  JZM.circle = ""; JZM.from = "";       /* التصفيةُ الفرديّةُ القديمة حلّت محلَّها قائمتا التحديد */

  const rows = studs.length ? studs.map((st, i) => {
    const sid = String(st.id), rj = jzmRowJuz(st);
    return `<tr data-sid="${esc(sid)}" data-lid="${esc(String(st.levelId || ""))}"${jzmShownOk(st) ? "" : ' style="display:none"'}>
      <td class="pt-num blk-idx">${toArabicDigits(i + 1)}</td>
      <td class="pt-name">${esc(st.name || "—")}</td>
      <td><span class="${st.circle && st.circle !== "—" ? "blk-val" : "pt-muted"}">${esc(st.circle || "بلا حلقة")}</span></td>
      <td class="blk-now"><span class="${jzmProgName(st) ? "blk-val" : "pt-muted"}">${esc(jzmProgName(st) || "بلا برنامج")}</span></td>
      <td class="blk-to"><select class="blk-sel" data-head="نقل إلى برنامج" data-k="to" onchange="window.jzmPickTo('${jsAttr(sid)}',this.value,this)">
        <option value="">إختر</option>
        ${jzmProgList().filter(p => String(p.id) !== jzmProgId(st)).map(p => `<option value="${esc(String(p.id))}"${JZM.to[sid] === String(p.id) ? " selected" : ""}>${esc(p.name || "—")}</option>`).join("")}</select></td>
      <td class="blk-to"><select class="blk-sel" data-head="اختيار المستوى" data-k="lv" onchange="window.jzmPickLv('${jsAttr(sid)}',this.value)">
        <option value="">إختر</option>
        ${JZM_ADD_LV.map(k => `<option value="${k}"${JZM.lv[sid] === String(k) ? " selected" : ""}${
          jzmTarget(st, rj, k) ? "" : " disabled"}>${esc(jzmAddName(k))}</option>`).join("")}</select></td>
    </tr>`;
  }).join("")
    : `<tr><td colspan="6" class="pt-muted" style="text-align:center;padding:22px">لا طلابَ مسندين إلى برنامج في نطاقك — طلابُ الخطة الافتراضية لا يظهرون هنا.</td></tr>`;

  const shown = studs.filter(st => jzmShownOk(st)).length;
  const n = jzmCount();
  return `<div class="page">
    ${pageHead("تعديل البرامج والمستويات", "", backArrow())}
    <div class="blk-note">${ic("info", 15)} ${toArabicDigits(total - studs.length)} طالباً على الخطة الافتراضية لا يظهرون · ومن نُقل بلا اختيار مستوى يبدأ من المستوى الأول</div>

    <div class="fac-toolbar" style="margin-bottom:12px">
      <span class="muted" id="jzmShown" style="font-size:12.5px;margin-inline-start:auto">${toArabicDigits(shown)} طالباً</span>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable blk-table">
      <thead><tr>
        <th class="blk-idx">م</th>
        ${["name", "circle", "from"].map(k => `<th class="${k === "name" ? "bpl-nameh" : k === "from" ? "blk-now" : ""}"><button type="button" class="bdd-btn" id="${JZM_BTNS[k]}" onclick="window.jzmPickOpen(this,'${k}')"
          aria-haspopup="listbox"><span class="bdd-lbl">${esc(jzmSetLabel(k))}</span>${BDD_CHEV}</button></th>`).join("")}
        <th class="blk-to">${bddBtn("jzmToAll", "jzTo")}</th>
        <th class="blk-to">${bddBtn("jzmLvAll", "jzLv")}</th>
      </tr></thead>
      <tbody id="jzmBody">${rows}</tbody>
    </table></div></div>

    <div class="blk-foot">
      <button class="btn btn-primary blk-apply" id="jzmApply"
        onclick="window.jzmApply()"${n ? "" : " disabled"}>حفظ التعديل${n ? " (" + toArabicDigits(n) + ")" : ""}</button>
    </div>
  </div>`;
}

/* =========================================================================
   «نقل وتعديل المستوى» — المستوياتُ لا الطلاب
   -------------------------------------------------------------------------
   صفٌّ لكلّ مستوى: برنامجُه الحاليّ وقائمةُ «نقل إلى البرنامج»، وحالتُه
   وقائمةُ «تعديل الحالة إلى»، وعددُ طلابه، وزرُّ تعديلٍ يفتح نموذجَ
   المستوى القائم (lvxForm) بكلّ حقوله. ورأسُ الجدول صفّان كما طُلب:
   أسماءُ الخانات، وتحتها صفُّ التحديد («إختر») يطبَّق على الظاهرين.

   لا يُكتب شيءٌ إلّا بزرّ «تعديل المستويات». والمستوى الذي عليه طلابٌ
   أو خططٌ لا يُنقل إلى برنامجٍ آخر: خططُهم تحمل برنامجَه، ونقلُه وحده
   يقطع ارتباطَها، وتغييرُها تلقائياً ممنوع («بياناتُ الارتباط لا تتغيّر
   تلقائياً»). فيُتخطّى ويُذكر في الإشعار.
   ========================================================================= */
const LVM = { prog: "", q: "", to: {}, st: {} };
const LVM_ST = ["فعال", "موقوف"];

function lvmProgs() { return cur("programs") || []; }
function lvmLevels() {
  const pn = id => ((lvmProgs().find(p => String(p.id) === String(id)) || {}).name) || "";
  return (cur("levels") || []).slice().sort((a, b) =>
    pn(a.programId).localeCompare(pn(b.programId), "ar") ||
    (Number(a.order) || 0) - (Number(b.order) || 0));
}
/* الطلابُ المرتبطون: بالاسم داخل البرنامج (lvxStudents) أو بمعرّف المستوى */
function lvmLinked(l) {
  const s = new Set();
  (cur("plans") || []).forEach(p => {
    const byId = String(p.levelId || "") === String(l.id);
    const byName = String(p.programId) === String(l.programId) && String(p.level) === String(l.name);
    if ((byId || byName) && p.studentId) s.add(String(p.studentId));
  });
  (cur("students") || []).forEach(st => { if (String(st.levelId || "") === String(l.id)) s.add(String(st.id)); });
  return s.size;
}

function lvmSpec(kind) {
  const progs = lvmProgs(), lv = lvmLevels();
  const cnt = id => lv.filter(l => String(l.programId) === String(id)).length;
  const nm = id => ((progs.find(p => String(p.id) === String(id)) || {}).name) || "";
  if (kind === "lvProg") return {
    title: "البرنامج الحالي", head: "البرنامج الحالي",
    cur: LVM.prog, curName: nm(LVM.prog), reset: "إلغاء التصفية",
    items: progs.map(p => ({ v: String(p.id), t: p.name || "—", n: cnt(p.id) })), pick: window.lvmFrom };
  if (kind === "lvTo") return {
    title: "انقل المستويات الظاهرة إلى", head: "نقل إلى البرنامج",
    items: progs.map(p => ({ v: String(p.id), t: p.name || "—", n: cnt(p.id), dis: String(p.id) === LVM.prog })),
    pick: window.lvmToAll };
  return {
    title: "عدّل حالة المستويات الظاهرة إلى", head: "تعديل الحالة إلى",
    items: LVM_ST.map(t => ({ v: t, t: t, n: lv.filter(l => (l.status || "فعال") === t).length })),
    pick: window.lvmStAll };
}

function lvmCount() {
  const ids = {};
  Object.keys(LVM.to).forEach(k => ids[k] = 1);
  Object.keys(LVM.st).forEach(k => ids[k] = 1);
  return Object.keys(ids).length;
}
function lvmSyncBtn() {
  const b = document.getElementById("lvmApply");
  if (!b) return;
  const n = lvmCount();
  b.disabled = !n;
  b.textContent = "تعديل المستويات" + (n ? " (" + toArabicDigits(n) + ")" : "");
}
function lvmFilter() {
  let n = 0;
  document.querySelectorAll("#lvmBody tr[data-name]").forEach(tr => {
    const ok = (!LVM.q || (tr.dataset.name || "").indexOf(LVM.q) > -1) &&
               (!LVM.prog || String(tr.dataset.pid || "") === LVM.prog);
    tr.style.display = ok ? "" : "none";
    if (ok) n++;
  });
  const o = document.getElementById("lvmShown");
  if (o) o.textContent = toArabicDigits(n) + " مستوى";
  return n;
}

window.lvmSearch = function (q) { LVM.q = String(q || "").trim(); lvmFilter(); };
window.lvmPick = function (kind, id, v) {
  const m = kind === "to" ? LVM.to : LVM.st;
  if (v) m[String(id)] = String(v); else delete m[String(id)];
  lvmSyncBtn();
};
window.lvmFrom = function (pid) {
  LVM.prog = String(pid || "");
  /* لا يُعدَّل مستوىً لا يظهر في القائمة */
  LVM.to = {}; LVM.st = {};
  document.querySelectorAll("#lvmBody select.blk-sel").forEach(s => { s.value = ""; });
  const n = lvmFilter();
  lvmSyncBtn(); bddLabel("lvmFromSel"); bddSyncAll();
  if (LVM.prog && !n) showToast("لا مستويات في هذا البرنامج", "warn");
};
function lvmSetAll(k, v, same) {
  let n = 0;
  document.querySelectorAll("#lvmBody tr[data-name]").forEach(tr => {
    if (tr.style.display === "none") return;
    const sel = tr.querySelector('select[data-k="' + k + '"]');
    if (!sel || same(tr)) return;
    sel.value = v;
    (k === "to" ? LVM.to : LVM.st)[String(tr.dataset.lid)] = v;
    n++;
  });
  lvmSyncBtn(); bddSyncAll();
  return n;
}
window.lvmToAll = function (pid) {
  const v = String(pid || ""); if (!v) return;
  const n = lvmSetAll("to", v, tr => String(tr.dataset.pid || "") === v);
  showToast(n ? "اختير البرنامج لـ" + toArabicDigits(n) + " مستوى — اضغط «تعديل المستويات» للتنفيذ"
              : "لا مستوى يُنقل — كلُّها في هذا البرنامج", n ? "success" : "warn");
};
window.lvmStAll = function (t) {
  const v = String(t || ""); if (!v) return;
  const n = lvmSetAll("st", v, tr => String(tr.dataset.st || "") === v);
  showToast(n ? "اختيرت الحالة لـ" + toArabicDigits(n) + " مستوى — اضغط «تعديل المستويات» للتنفيذ"
              : "لا مستوى يُعدَّل — كلُّها على هذه الحالة", n ? "success" : "warn");
};

/* زرُّ التعديل: نموذجُ المستوى القائم نفسُه (الاسم · الترتيب · الحدود · الانتقال) */
window.lvmEdit = function (id) {
  const l = (DB.levels || []).find(x => String(x.id) === String(id));
  if (!l) return;
  LVX.prog = String(l.programId || "");
  window.lvxForm(id);
};

window.lvmApply = function () {
  const progs = lvmProgs();
  const ids = Object.keys(Object.assign({}, LVM.to, LVM.st));
  let linked = 0, clash = 0;
  /* (٥٦٨) «عُدّل» بعد قبول الخادم — وما رُفض من المستويات يعود كما كان */
  const items = [];
  ids.forEach(id => {
    const l = (DB.levels || []).find(x => String(x.id) === String(id));
    if (!l) return;
    const _snap = JSON.parse(JSON.stringify(l));
    let ch = false;
    const to = LVM.to[id];
    if (to && to !== String(l.programId)) {
      if (lvmLinked(l)) linked++;
      else if ((DB.levels || []).some(x => String(x.programId) === to && String(x.name) === String(l.name))) clash++;
      else {
        const pr = progs.find(p => String(p.id) === to);
        l.programId = to;
        l.program = pr ? (pr.name || "") : "";
        l.unit = (pr && pr.unit) || l.unit || "وجه";
        /* آخرَ مستويات البرنامج المنقول إليه */
        l.order = (DB.levels || []).filter(x => String(x.programId) === to && x !== l).length + 1;
        ch = true;
      }
    }
    const st = LVM.st[id];
    if (st && st !== (l.status || "فعال")) { l.status = st; ch = true; }
    if (ch) items.push([l, () => recRestore(l, _snap)]);
  });
  return saveManyOrUndo("levels", items).then(res => {
    if (res.bad) { mount(); return false; }
    const done = res.ok;
    LVM.to = {}; LVM.st = {};
    const skip = (linked ? " · تُخطّي " + toArabicDigits(linked) + " لارتباطه بطلاب" : "") +
                 (clash ? " · تُخطّي " + toArabicDigits(clash) + " لوجود مستوى بالاسم نفسه في البرنامج" : "");
    showToast("عُدّل " + toArabicDigits(done) + " مستوى" + skip, done ? "success" : "warn");
    mount();
    return true;
  });
};

function lvmScreen() {
  const progs = lvmProgs(), lv = lvmLevels();
  if (LVM.prog && !progs.some(p => String(p.id) === LVM.prog)) LVM.prog = "";
  const pName = id => ((progs.find(p => String(p.id) === String(id)) || {}).name) || "";
  const hide = l => LVM.prog && String(l.programId) !== LVM.prog;
  const ok = l => (!LVM.q || String(l.name || "").indexOf(LVM.q) > -1) && !hide(l);

  const rows = lv.length ? lv.map((l, i) => {
    const id = String(l.id), stNow = l.status || "فعال", n = lvmLinked(l);
    return `<tr data-name="${esc(l.name || "")}" data-lid="${esc(id)}" data-pid="${esc(String(l.programId || ""))}" data-st="${esc(stNow)}"${
        ok(l) ? "" : ' style="display:none"'}>
      <td class="pt-num blk-idx">${toArabicDigits(i + 1)}</td>
      <td class="pt-name">${esc(l.name || "—")}</td>
      <td class="blk-now"><span class="${pName(l.programId) ? "blk-val" : "pt-muted"}">${esc(pName(l.programId) || "بلا برنامج")}</span></td>
      <td class="blk-to"><select class="blk-sel" data-head="نقل إلى البرنامج" data-k="to" onchange="window.lvmPick('to','${jsAttr(id)}',this.value)">
        <option value="">إختر</option>
        ${progs.map(p => `<option value="${esc(String(p.id))}"${LVM.to[id] === String(p.id) ? " selected" : ""}${
          String(p.id) === String(l.programId) ? " disabled" : ""}>${esc(p.name || "—")}</option>`).join("")}</select></td>
      <td class="blk-now"><span class="blk-val">${esc(stNow)}</span></td>
      <td class="blk-to"><select class="blk-sel" data-head="تعديل الحالة إلى" data-k="st" onchange="window.lvmPick('st','${jsAttr(id)}',this.value)">
        <option value="">إختر</option>
        ${LVM_ST.map(t => `<option value="${t}"${LVM.st[id] === t ? " selected" : ""}${t === stNow ? " disabled" : ""}>${t}</option>`).join("")}</select></td>
      <td class="pt-num">${n ? toArabicDigits(n) : '<span class="pt-muted">٠</span>'}</td>
      <td><button type="button" class="btn btn-ghost btn-sm" onclick="window.lvmEdit('${jsAttr(id)}')">${ic("edit", 14)} تعديل</button></td>
    </tr>`;
  }).join("")
    : `<tr><td colspan="8" class="pt-muted" style="text-align:center;padding:22px">لا مستويات في نطاقك.</td></tr>`;

  const n = lvmCount();
  return `<div class="page">
    ${pageHead("نقل وتعديل المستوى", "", backArrow())}
    <div class="blk-note">${ic("info", 15)} المستوى المرتبط بطلاب لا يُنقل إلى برنامج آخر — انقل طلابه أولاً</div>

    <div class="fac-toolbar" style="margin-bottom:12px">
      <div class="fac-searchbox">
        <input placeholder="إبحث عن مستوى" value="${esc(LVM.q)}" oninput="window.lvmSearch(this.value)">
      </div>
      <span class="muted" id="lvmShown" style="font-size:12.5px;margin-inline-start:auto">${toArabicDigits(lv.filter(ok).length)} مستوى</span>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable blk-table">
      <thead><tr class="blk-titles">
        <th class="blk-idx" rowspan="2">#</th>
        <th rowspan="2">اسم المستوى (${toArabicDigits(lv.length)})</th>
        <th class="blk-now">البرنامج الحالي (${toArabicDigits(progs.length)})</th>
        <th class="blk-to">نقل إلى البرنامج</th>
        <th class="blk-now" rowspan="2">الحالة الحالية</th>
        <th class="blk-to">تعديل الحالة إلى</th>
        <th rowspan="2">الطلاب</th>
        <th rowspan="2"></th>
      </tr>
      <tr class="blk-ctl">
        <th class="blk-now">${bddBtn("lvmFromSel", "lvProg", "إختر")}</th>
        <th class="blk-to">${bddBtn("lvmToAll", "lvTo", "إختر")}</th>
        <th class="blk-to">${bddBtn("lvmStAll", "lvSt", "إختر")}</th>
      </tr></thead>
      <tbody id="lvmBody">${rows}</tbody>
    </table></div></div>

    <div class="blk-foot">
      <button class="btn btn-primary blk-apply" id="lvmApply"
        onclick="window.lvmApply()"${n ? "" : " disabled"}>تعديل المستويات${n ? " (" + toArabicDigits(n) + ")" : ""}</button>
    </div>
  </div>`;
}

function adminMoveStudents() {
  const facs = mvsFacs();
  const fromCirs = mvsCircles(MVS.fromFac), toCirs = mvsCircles(MVS.toFac);
  const studs = mvsStudents();
  const picked = mvsSel().length;
  const ready = MVS.toFac && MVS.toCir && picked > 0;

  const CH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const CHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  const HIST = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4v4h4"/><path d="M12 7.5V12l3 1.8"/></svg>';
  const BOX = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5L5.2 4h13.6L21 8.5V19a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 19z"/><path d="M3 8.5h6l1 2.6h4l1-2.6h6"/></svg>';
  const WARN = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.6v5M12 16.2h.01"/></svg>';
  const DL = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 10.5L12 15l4.5-4.5M4 20h16"/></svg>';

  const sel = (label, key, value, opts, ph) => `
    <div class="lg-pick"><label>${esc(label)}</label>
      <div class="lg-sel"><select onchange="window.mvsPick('${key}', this.value)">
        <option value="">${esc(ph)}</option>
        ${opts.map(o => `<option value="${o.id}"${String(o.id) === String(value) ? " selected" : ""}>${esc(o.name || "—")}</option>`).join("")}
      </select>${CH}</div></div>`;

  return `<div class="page">
    <div class="ex-head">
      ${pageHead("نقل الطلاب", "", backArrow())}
      <button type="button" class="mvs-hist" onclick="window.mvsHistory()">سجل العمليات${HIST}</button>
    </div>

    <div class="mvs-grid">
      <!-- المصدر -->
      <section class="mvs-col">
        <div class="mvs-head">${sel("نقل من منشأة", "fromFac", MVS.fromFac, facs, "إختر")}</div>
        <div class="mvs-body">
          ${MVS.fromFac ? sel("من حلقة", "fromCir", MVS.fromCir, fromCirs, "كل الحلقات") : ""}
          ${studs.length ? `
            <div class="mvs-count">الطلاب: <b>${studs.length}</b> — محدَّد <b id="mvsCount">${picked}</b></div>
            <div class="pt-wrap"><div class="pt-scroll" style="max-height:320px"><table class="ptable">
              <thead><tr><th class="pt-check"><button class="pt-box" onclick="window.mvsToggleAll(this)" aria-label="تحديد الكل">${CHK}</button></th>
                <th>اسم الطالب</th><th>الحلقة</th><th>النقاط</th></tr></thead>
              <tbody id="mvsBody">${studs.map(x => {
                const c = cur("circles").find(y => String(y.id) === String(x.circleId));
                return `<tr data-id="${x.id}">
                  <td class="pt-check"><button class="pt-box" onclick="window.mvsToggle(this,'${jsAttr(x.id)}')" aria-label="تحديد">${CHK}</button></td>
                  <td class="pt-name">${esc(x.name || "—")}</td>
                  <td>${esc(c ? c.name : "—")}</td>
                  <td class="pt-num">${esc(x.points == null ? 0 : x.points)}</td></tr>`;
              }).join("")}</tbody></table></div></div>
            <button type="button" class="mvs-dl" onclick="window.mvsBackup()">تحميل نسخة من الأرصدة${DL}</button>`
          : `<div class="mvs-hint">${BOX}<span>${MVS.fromFac ? "لا يوجد طلاب في هذا النطاق" : "إختر المنشأة والحلقة التي سيتم نقل الطلاب منها"}</span></div>`}
        </div>
      </section>

      <!-- الوجهة -->
      <section class="mvs-col">
        <div class="mvs-head">${sel("نقل إلى منشأة", "toFac", MVS.toFac, facs, "إختر")}</div>
        <div class="mvs-body">
          ${MVS.toFac ? sel("إلى حلقة", "toCir", MVS.toCir, toCirs, "إختر الحلقة") : ""}
          <div class="mvs-hint">${BOX}<span>إختر المنشأة والحلقة التي سيتم نقل الطلاب اليها</span></div>
          <div class="mvs-warn">${WARN}<span>سيتم حذف جميع النقاط و الأرصدة للطلاب ، نأمل التأكد و المراجعة و
            تحميل نسخة من ارصدة الطلاب قبل تنفيذ عملية النقل</span></div>
          <button type="button" class="mvs-go${ready ? " ready" : ""}" onclick="window.mvsRun()">نقل الطلاب</button>
        </div>
      </section>
    </div>
  </div>`;
}


/* =========================================================================
   نقل الحلقات — تنقل الحلقة بكامل طلابها إلى منشأة أخرى
   ========================================================================= */
const MVC = { fromFac: "", toFac: "", q: "", sel: {} };

function mvcCircles() {
  if (!MVC.fromFac) return [];
  const list = mvsCircles(MVC.fromFac);
  const q = MVC.q;
  return q ? list.filter(c => String(c.name || "").indexOf(q) > -1) : list;
}
function mvcStudentsOf(cids) {
  return cur("students").filter(x => cids.indexOf(String(x.circleId)) > -1);
}

window.mvcPick = function (k, v) {
  MVC[k] = v;
  if (k === "fromFac") { MVC.sel = {}; MVC.q = ""; }
  mount();
};
window.mvcSearch = function (v) { MVC.q = String(v || "").trim(); mount(); };
window.mvcToggle = function (id) {
  if (MVC.sel[id]) delete MVC.sel[id]; else MVC.sel[id] = true;
  mount();
};
window.mvcAll = function () {
  const list = mvcCircles();
  const on = Object.keys(MVC.sel).length < list.length;
  MVC.sel = {};
  if (on) list.forEach(c => { MVC.sel[c.id] = true; });
  mount();
};
const mvcSel = () => Object.keys(MVC.sel);

window.mvcBackup = function () {
  const cids = mvcSel();
  const list = cids.length ? mvcStudentsOf(cids) : mvcStudentsOf(mvcCircles().map(c => String(c.id)));
  if (!list.length) { showToast("لا يوجد طلاب في الحلقات المحددة", "warn"); return; }
  const head = ["الاسم", "الحلقة", "النقاط", "الرصيد"];
  const body = list.map(x => {
    const c = cur("circles").find(y => String(y.id) === String(x.circleId));
    return [x.name || "", c ? c.name : "", x.points == null ? 0 : x.points, x.balance == null ? 0 : x.balance];
  });
  csvDownload([head].concat(body), "أرصدة-حلقات-" + todayISO() + ".csv");
  showToast("نُزّلت نسخة من الأرصدة", "success");
};

window.mvcRun = function () {
  const ids = mvcSel();
  if (!MVC.toFac) { showToast("اختر المنشأة التي سيتم النقل إليها", "warn"); return; }
  if (!ids.length) { showToast("حدّد حلقة واحدة على الأقل", "warn"); return; }
  if (String(MVC.fromFac) === String(MVC.toFac)) { showToast("المنشأة المصدر والوجهة متطابقتان", "warn"); return; }
  const to = mvsFacs().find(f => String(f.id) === String(MVC.toFac));
  const fr = mvsFacs().find(f => String(f.id) === String(MVC.fromFac));
  const studs = mvcStudentsOf(ids).length;
  openModal("تأكيد نقل الحلقات", ids.length + " حلقة",
    noteCard(`هل أنت متأكد من نقل <strong>${ids.length}</strong> حلقة بكامل طلابها
      (<strong>${studs}</strong> طالب) من <strong>${esc(fr ? fr.name : "—")}</strong>
      إلى <strong>${esc(to ? to.name : "—")}</strong>؟
      و<strong>ستُحذف جميع النقاط والأرصدة</strong>.`),
    `<button class="btn btn-danger" data-action="mvc-run-do">تنفيذ النقل</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.mvcRunDo = function () {
  const ids = mvcSel();
  const to = mvsFacs().find(f => String(f.id) === String(MVC.toFac));
  const from = mvsFacs().find(f => String(f.id) === String(MVC.fromFac));
  const isMosque = (cur("mosques") || []).some(m => String(m.id) === String(MVC.toFac));
  /* (٥٥٨) الحلقةُ تُحفظ أوّلاً، وطلابُها لا يُمسّون إلا بعد قبول الخادم نقلَها — كانوا يُنقلون
     وتُصفَّر نقاطُهم ولو رُفض نقلُ الحلقة. وما رُفض يعود كما كان، و«نُقلت» بعد قبول الجميع */
  let nStud = 0, nCir = 0, bad = 0;
  const jobs = ids.map(id => {
    const c = (DB.circles || []).find(x => String(x.id) === String(id));
    if (!c) return Promise.resolve(null);
    const cs = JSON.parse(JSON.stringify(c));
    /* واسمُ المسجد النصّيّ يتبع معرّفَه (٤٣٢): كان يبقى القديمُ فتعرض
       الشاشاتُ الحلقةَ وطلابَها في مسجدهم السابق */
    if (isMosque) { c.mosqueId = MVC.toFac; c.complexId = to && to.complexId ? to.complexId : ""; c.mosque = (to && to.name) || c.mosque || ""; }
    else { c.complexId = MVC.toFac; c.mosqueId = ""; c.mosque = ""; }
    return Promise.resolve(persistSet("circles", c)).then(ok => {
      if (ok === false) { recRestore(c, cs); bad++; return false; }
      nCir++;
      const items = [], resets = [];
      (DB.students || []).forEach(st => {
        if (String(st.circleId) !== String(id)) return;
        const ss = JSON.parse(JSON.stringify(st));
        st.mosqueId = c.mosqueId || ""; st.complexId = c.complexId || ""; st.mosque = c.mosque || "";
        st.points = 0; st.balance = 0;
        items.push([st, () => { recRestore(st, ss); st.__mvRef = 1; }]);
        resets.push([st, ss.points]);
      });
      return saveManyOrUndo("students", items).then(r => {
        /* (D2) */
        resets.forEach(([st, p0]) => { if (st.__mvRef) delete st.__mvRef; else { ptsMoveReset(st, p0, "تصفير بنقل الحلقة"); stuMoveFollow(st); } });
        nStud += r.ok; bad += r.bad; return true;
      });
    });
  });

  return Promise.all(jobs).then(() => {
    if (nCir) {
      if (!Array.isArray(DB.moveLog)) DB.moveLog = [];
      const log = { id: "mvc" + Date.now(), kind: "circles", ts: Date.now(),
                    from: from ? from.name : "—", to: to ? to.name : "—",
                    count: nCir, students: nStud };
      DB.moveLog.push(log); persistSet("moveLog", log);
    }
    if (bad) { mount(); return false; }
    MVC.sel = {}; closeModal();
    showToast("نُقلت " + nCir + " حلقة و" + nStud + " طالب", "success");
    mount();
    return true;
  });
};

function adminMoveCircles() {
  const facs = mvsFacs();
  const list = mvcCircles();
  const picked = mvcSel().length;
  const allOn = list.length > 0 && picked === list.length;
  const ready = MVC.toFac && picked > 0;

  const CH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const TICK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  const HIST = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4v4h4"/><path d="M12 7.5V12l3 1.8"/></svg>';
  const BOX = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5L5.2 4h13.6L21 8.5V19a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 19z"/><path d="M3 8.5h6l1 2.6h4l1-2.6h6"/></svg>';
  const WARN = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.6v5M12 16.2h.01"/></svg>';
  const DL = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 10.5L12 15l4.5-4.5M4 20h16"/></svg>';
  const SR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></svg>';

  const sel = (label, key, value, ph) => `
    <div class="lg-pick"><label>${esc(label)}</label>
      <div class="lg-sel"><select onchange="window.mvcPick('${key}', this.value)">
        <option value="">${esc(ph)}</option>
        ${facs.map(f => `<option value="${f.id}"${String(f.id) === String(value) ? " selected" : ""}>${esc(f.name || "—")}</option>`).join("")}
      </select>${CH}</div></div>`;

  return `<div class="page">
    <div class="ex-head">
      ${pageHead("نقل الحلقات", "", backArrow())}
      <button type="button" class="mvs-hist" onclick="window.mvsHistory()">سجل العمليات${HIST}</button>
    </div>

    <div class="mvs-grid">
      <section class="mvs-col">
        <div class="mvs-head">${sel("نقل من منشأة", "fromFac", MVC.fromFac, "إختر")}</div>
        <div class="mvs-body">
          ${MVC.fromFac ? `
            <div class="mvc-bar">
              <div class="sh-search mvc-search">${SR}<input value="${esc(MVC.q)}"
                placeholder="بحث عن حلقة" onchange="window.mvcSearch(this.value)"></div>
              <button type="button" class="mvc-all" onclick="window.mvcAll()">
                <span class="mvc-box${allOn ? " on" : ""}">${allOn ? TICK : ""}</span>تحديد الكل</button>
              <span class="mvc-picked">الحلقات المختارة : (${picked})</span>
            </div>
            ${list.length ? `<div class="mvc-grid">${list.map(c => `
              <button type="button" class="mvc-card${MVC.sel[c.id] ? " on" : ""}" onclick="window.mvcToggle('${jsAttr(c.id)}')">
                <span class="mvc-box${MVC.sel[c.id] ? " on" : ""}">${MVC.sel[c.id] ? TICK : ""}</span>
                <span class="mvc-name">${esc(c.name || "—")}</span>
              </button>`).join("")}</div>
              <button type="button" class="mvs-dl" onclick="window.mvcBackup()">تحميل نسخة من الأرصدة${DL}</button>`
            : `<div class="mvs-hint">${BOX}<span>${MVC.q ? "لا نتائج للبحث" : "لا توجد حلقات في هذه المنشأة"}</span></div>`}`
          : `<div class="mvs-hint">${BOX}<span>إختر المنشأة التي سيتم نقل الحلقات منها</span></div>`}
        </div>
      </section>

      <section class="mvs-col">
        <div class="mvs-head">${sel("نقل إلى منشأة", "toFac", MVC.toFac, "إختر")}</div>
        <div class="mvs-body">
          <div class="mvs-hint">${BOX}<span>إختر المنشأة التي سيتم نقل الحلقات اليها</span></div>
          <div class="mvs-warn">${WARN}<span>سيتم حذف جميع النقاط و الأرصدة للطلاب ، نأمل التأكد و المراجعة و
            تحميل نسخة من ارصدة الطلاب قبل تنفيذ عملية النقل</span></div>
          <button type="button" class="mvs-go${ready ? " ready" : ""}" onclick="window.mvcRun()">نقل الحلقات</button>
        </div>
      </section>
    </div>
  </div>`;
}


/* =========================================================================
   طلبات إضافة مستخدم
   ========================================================================= */
const URQ = { tab: "approve", status: "pending", size: 10, sel: {}, auto: false };

const URQ_TABS   = [{ k: "mine", h: "طلباتي" }, { k: "approve", h: "الموافقات على طلب الإضافة" }];
const URQ_STATUS = [
  { k: "",         h: "الكل" },
  { k: "pending",  h: "بانتظار الموافقة" },
  { k: "approved", h: "تمت الموافقة" },
  { k: "rejected", h: "مرفوض" },
  { k: "expired",  h: "منتهي" }
];
const URQ_COLS = [
  { k: "name",     h: "الاسم" },
  { k: "username", h: "اسم المستخدم" },
  { k: "as",       h: "تسجيل كـ" },
  { k: "facility", h: "اسم المنشأة" },
  { k: "by",       h: "مقدم الطلب" },
  { k: "date",     h: "تاريخ الطلب" },
  { k: "expires",  h: "تاريخ الانتهاء" },
  { k: "left",     h: "الوقت المتبقي" },
  { k: "statusAr", h: "الحالة" }
];

function urqLeft(r) {
  if ((r.status || "pending") !== "pending") return "—";
  const ms = (r.expiresAt || 0) - Date.now();
  if (ms <= 0) return "منتهي";
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000);
  return d > 0 ? d + " يوم" + (h ? " و" + h + " ساعة" : "") : h + " ساعة";
}
/* =========================================================================
   طلبات التسجيل الذاتي
   -------------------------------------------------------------------------
   صفحة signup.html تكتب الحساب مباشرة في users بـ active:false، بينما هذه
   الشاشة كانت تقرأ مجموعة userRequests وحدها — فلا يظهر المسجَّل ذاتياً في
   أي شاشة إدارية ويبقى معلّقاً إلى الأبد. تُعرض الآن الحسابات المعلّقة
   كطلبات، ويميّزها الحقل selfSignup.
   ========================================================================= */
/* تاريخٌ قصيرٌ للجدول — والفارغُ شَرطة لا «1970» */
function urqDate(ts) {
  const n = Number(ts) || 0;
  if (!n) return "—";
  try { return toArabicDigits(isoLocal(new Date(n))); }
  catch (e) { return "—"; }
}

/* =========================================================================
   المنشأةُ المطلوبةُ في طلب انضمام مديرٍ أو مشرف
   -------------------------------------------------------------------------
   «إذا كان طلبُ الانضمام لمدير مسجدٍ أو مجمّعٍ أو مشرفٍ فليملأ بياناتِه
   كاملةً وبياناتِ المجمّع أو المسجد، وإذا قبل مديرُ النظام الطلبَ أُنشئ
   المسجدُ أو المجمّعُ حسب الاختيار.»

   والبياناتُ تُحفظ في ملفّ الطلب وحدَه (reqFacility) ولا تصير منشأةً
   بالتسجيل الذاتيّ — قاعدةُ النظام: لا ارتباطَ يُكتب ولا منشأةَ تُنشأ إلّا
   بإجراءٍ صريحٍ من مخوَّل.
   ========================================================================= */
function reqFacOf(u) {
  const f = u && u.reqFacility;
  if (!f || !String(f.name || "").trim()) return null;
  return {
    kind: String(f.kind || "mosque") === "complex" ? "complex" : "mosque",
    name: String(f.name || "").trim(),
    region: String(f.region || "").trim(),
    phone: String(f.phone || "").trim(),
    cxName: String(f.cxName || "").trim()
  };
}
function reqFacLabel(f) {
  if (!f) return "";
  return (f.kind === "complex" ? "طلبُ إنشاء مجمّع: " : "طلبُ إنشاء مسجد: ") + f.name;
}

/* اسمُ منشأة الحساب — مسجدُه وإلا مجمّعُه */
function urqFacName(u) {
  /* المنشأةُ المطلوبُ إنشاؤها تُقال أوّلاً: هي موضوعُ الطلب */
  const rf = reqFacOf(u);
  if (rf && !(u && (u.mosqueId || u.complexId))) return reqFacLabel(rf);
  const m = (DB.mosques || []).find(x => String(x.id) === String((u && u.mosqueId) || ""));
  if (m) return m.name || "—";
  const c = (DB.complexes || []).find(x => String(x.id) === String((u && u.complexId) || ""));
  if (c) return c.name || "—";
  /* ولمن لم يُسنَد بعد: المسجدُ الذي اختاره بنفسه عند التسجيل — يُقال
     إنّه طلبٌ لا انتماء، فلا يُحسب المسجّلُ عضواً قبل الاعتماد. */
  const rq = (DB.mosques || []).find(x =>
    String(x.id) === String((u && u.requestedMosqueId) || ""));
  return rq ? ("طلب: " + (rq.name || "—")) : "—";
}

function selfSignupRequests() {
  return (cur("users") || [])
    /* كان الشرطُ selfSignup وحدَه، فالحسابُ الذي تُنشئه الإدارةُ وتترك
       «فعّال» بلا تأشير يبقى موقوفاً ولا يظهر في أيّ شاشة — لا يُعتمد
       ولا يُعلم به. وعلامةُ pending تُكتب عند الإنشاء الموقوف وتُمحى عند
       البتّ، فلا يعود الموقوفُ بعد تفعيلٍ «طلباً». */
    .filter(u => u && u.active === false && (u.selfSignup === true || u.pending === true))
    /* =======================================================================
       «ومدير النظام يكون هو المسؤول عن طلبات المعلّمين والمديرين والمشرفين»
       -----------------------------------------------------------------------
       فطلبُ الطالب ووليِّ الأمر يبتّ فيه مديرُ المسجد الذي اختاره (ومديرُ
       مجمّعه)، وطلبُ المعلّم والمدير والمشرف لا يراه إلّا مديرُ النظام.
       ولا يُحجب عن مدير النظام شيء: هو يرى الجميع.
       ======================================================================= */
    .filter(u => {
      if (isTopAdmin()) return true;
      const rk = String(u.requestedRole || u.role || "student");
      /* (٧٣٣) بطلب صاحب المشروع: «إذا طلب معلّمٌ أو طالبٌ الانضمامَ لمسجد النور يعتمده مديرُ
         مسجد النور لا مديرُ النظام» — فيرى مديرُ المنشأة كلَّ طلبٍ بدورٍ يملك منحَه (GRANTABLE)،
         لا الطالبَ ووليَّ الأمر وحدَهما. وطلباتُ مديري المساجد تبقى لمن فوقهم */
      return rk === "student" || rk === "parent" ||
             (canGrantRole(rk));
    })
    .map(u => {
      const roleAr = (USER_ROLES.find(x => x.k === (u.requestedRole || u.role)) || {}).h ||
              (u.requestedRole === "parent" ? "ولي أمر" :
               u.requestedRole === "student" ? "طالب" : "—");
      return {
        id: "self:" + u.id,
        userId: u.id,
        selfSignup: true,
        name: u.name || "—",
        username: u.username || u.email || u.loginEmail || "—",
        phone: u.phone || "—",
        email: u.email || "",
        roleKey: u.requestedRole || u.role || "student",
        roleAr: roleAr,
        facId: u.complexId || u.mosqueId || "",
        requestedMosqueId: u.requestedMosqueId || "",
        /* بياناتُ المنشأة التي طلبها مديرٌ أو مشرف — تُعرض وتُنشأ عند الاعتماد */
        reqFacility: u.reqFacility || null,
        /* أعمدةُ الجدول: كانت تُقرأ من مفاتيحَ لا وجودَ لها هنا فتظهر
           شَرَطاتٍ في كلّ صفّ — تُملأ الآن بأسمائها. */
        as: roleAr,
        facility: urqFacName(u),
        by: u.selfSignup === true ? "تسجيل ذاتي" : (u.createdByName || "الإدارة"),
        date: urqDate(u.createdAt),
        expires: "—",
        status: "pending",
        createdAt: u.createdAt || 0,
        mine: false
      };
    });
}

/* =========================================================================
   بطاقةُ الطلب — البياناتُ كاملةً قبل البتّ
   -------------------------------------------------------------------------
   كان الجدولُ يعرض اسماً ودوراً وتاريخاً، فيُعتمد طلبُ إدارةٍ أو إشرافٍ
   بلا أن يرى مديرُ النظام جوّالَ صاحبه ولا بريدَه ولا جنسيّتَه، ولا
   بياناتِ المنشأة التي يطلبها. فتُعرض هنا كلُّها، ومنها يُبَتّ.
   ========================================================================= */
window.urqView = function (id) {
  const uid = String(id || "").indexOf("self:") === 0 ? String(id).slice(5) : "";
  const u = uid ? (DB.users || []).find(x => String(x.id) === String(uid)) : null;
  if (!u) { showToast("تعذّر العثور على الطلب", "warn"); return; }

  const roleAr = (USER_ROLES.find(x => x.k === (u.requestedRole || u.role)) || {}).h || "—";
  const row = (k, v) => v ? `<tr><td class="muted">${esc(k)}</td><td><strong>${esc(v)}</strong></td></tr>` : "";
  const rf = reqFacOf(u);
  const rqM = (DB.mosques || []).find(x => String(x.id) === String(u.requestedMosqueId || ""));

  openModal("طلب انضمام", u.name || "",
    `<div class="urq-view">
      <div class="urq-sec">بيانات مقدّم الطلب</div>
      <table class="ptable urq-kv"><tbody>
        ${row("الاسم", u.name)}
        ${row("الدور المطلوب", roleAr)}
        ${row("الجوال", u.phone)}
        ${row("البريد", u.email || u.loginEmail)}
        ${row("اسم الدخول", u.username)}
        ${row("رقم الهوية", u.idNo || u.nationalId)}
        ${row("الجنسية", u.nationality)}
        ${row("الجنس", u.gender)}
        ${row("تاريخ الطلب", urqDate(u.createdAt))}
        ${row("مصدر الطلب", u.selfSignup === true ? "تسجيل ذاتيّ" : (u.createdByName || "الإدارة"))}
      </tbody></table>

      ${rf ? `<div class="urq-sec">${rf.kind === "complex"
            ? "بيانات المجمّع المطلوب" : "بيانات المسجد المطلوب"}</div>
        <table class="ptable urq-kv"><tbody>
          ${row("نوع المنشأة", rf.kind === "complex" ? "مجمّع" : "مسجد")}
          ${row("الاسم", rf.name)}
          ${row("المدينة / المنطقة", rf.region)}
          ${row("الهاتف", rf.phone)}
          ${rf.kind === "mosque"
            ? row("المجمّع التابع له", rf.cxName || "مسجد مستقلّ") : ""}
        </tbody></table>
        ${noteCard(`عند الموافقة يُنشَأ ${rf.kind === "complex" ? "المجمّع" : "المسجد"}
          <strong>«${esc(rf.name)}</strong>» ويُسنَد إليه مقدّمُ الطلب بدوره المطلوب،
          فيظهر في قائمة المديرين والمشرفين. ولا يُنشَأ شيءٌ قبل ذلك.${
          rf.kind === "mosque" && rf.cxName
            ? ` وإن لم يوجد مجمّعٌ باسم «${esc(rf.cxName)}» أُنشئ المسجدُ مستقلّاً
                ويُربط لاحقاً من صفحة المساجد.` : ""}`)}`
      : rqM ? `<div class="urq-sec">المسجد المطلوب الانضمام إليه</div>
        <table class="ptable urq-kv"><tbody>
          ${row("المسجد", rqM.name)}
          ${row("المجمّع", complexName(rqM.complexId) || "مسجد مستقلّ")}
        </tbody></table>`
      : ""}

      ${Array.isArray(u.kidsRequested) && u.kidsRequested.length
        ? `<div class="urq-sec">الأبناء المطلوب ربطهم</div>
           <table class="ptable urq-kv"><tbody>${u.kidsRequested.map(k =>
             `<tr><td class="muted">${esc(k.name || "—")}</td>
                  <td dir="ltr">${esc(k.idNo || "—")}</td></tr>`).join("")}
           </tbody></table>` : ""}
     </div>`,
    `<button class="btn btn-primary" onclick="window.urqDecide('approved',['self:${jsAttr(u.id)}'])"
       >${ic("check", 15)} موافقة</button>
     <button class="btn btn-danger" onclick="window.urqDecide('rejected',['self:${jsAttr(u.id)}'])"
       >${ic("x", 15)} رفض</button>
     <button class="btn btn-ghost" data-action="close-modal">إغلاق</button>`);
};

function urqRows() {
  /* «طلباتي» تُشتقّ من مقدّم الطلب لا من حقلٍ مخزَّن: لو خُزِّن mine:true
     لصار الطلبُ «طلبي» في عين كلّ من يفتح الشاشة. */
  const me = String(meUser().id ||
                    meUser().uid || "");
  let list = (cur("userRequests") || []).slice()
    .map(r => Object.assign({}, r, {
      mine: r.byId ? (String(r.byId) === me) : !!r.mine
    }))
    .concat(selfSignupRequests());
  list = list.filter(r => URQ.tab === "mine" ? r.mine : !r.mine);
  if (URQ.status) list = list.filter(r => {
    const st = (r.status || "pending");
    if (URQ.status === "expired") return st === "pending" && (r.expiresAt || 0) < Date.now();
    return st === URQ.status;
  });
  return list.map(r => Object.assign({}, r, {
    left: urqLeft(r),
    statusAr: (URQ_STATUS.find(x => x.k === (r.status || "pending")) || {}).h || "بانتظار الموافقة"
  }));
}

window.urqTab    = function (k) { URQ.tab = k; URQ.sel = {}; mount(); };
window.urqStatus = function (v) { URQ.status = v; URQ.sel = {}; mount(); };
window.urqSize   = function (n) { URQ.size = Number(n) || 10; mount(); };
/* =========================================================================
   القبولُ التلقائيّ يعمل فعلاً (٤٣٢)
   -------------------------------------------------------------------------
   كان الزرُّ يحفظ الإعدادَ ولا يقرؤه شيء، فيبقى الطلبُ معلَّقاً. الآن: ما دام
   مفعَّلاً يُعتمد كلُّ طلبِ إضافةٍ معلَّقٍ لم تنتهِ مدّتُه ومنشأتُه في نطاق
   من يملك الاعتماد — عند تفعيله، وعند إرسال طلبٍ جديد، وعند فتح الشاشة.
   وطلباتُ التسجيل الذاتيّ (self:) خارجَه: تلك تُراجَع بياناتُها يدوياً.
   ========================================================================= */
function urqAutoOn() { return !!((DB.settings || {}).autoAcceptRequests); }
function urqMayDecide() {
  const r = meUser().role || "";
  return r === "admin" || r === "owner" || (isMgrRole(r));
}
let URQ_AUTO_BUSY = false;
function urqAutoRun() {
  if (URQ_AUTO_BUSY || !urqAutoOn() || !urqMayDecide()) return 0;
  const mine = {};
  (cur("mosques") || []).concat(cur("complexes") || []).forEach(f => { if (f) mine[String(f.id)] = 1; });
  const ids = (cur("userRequests") || []).filter(r => r && (r.status || "pending") === "pending" &&
      !(r.expiresAt && r.expiresAt < Date.now()) &&
      (!r.facId || mine[String(r.facId)])).map(r => String(r.id));
  if (!ids.length) return 0;
  URQ_AUTO_BUSY = true;
  try { window.linkChange(() => window.urqDecide("approved", ids, true)); }
  finally { URQ_AUTO_BUSY = false; }
  return ids.length;
}
window.urqAutoRun = urqAutoRun;

/* تفعيلُ القبول التلقائي يعتمد كلَّ الطلبات المعلّقة فوراً (urqAutoRun) — بضغطةٍ واحدةٍ كان
   (٤٥٤). فيُسأل قبل التفعيل بعدد ما سيُعتمد، والإيقافُ بلا سؤال. */
window.urqAuto   = function () {
  if (!URQ.auto) {
    const mine = {};
    (cur("mosques") || []).concat(cur("complexes") || []).forEach(f => { if (f) mine[String(f.id)] = 1; });
    const n = (cur("userRequests") || []).filter(r => r && (r.status || "pending") === "pending" &&
      !(r.expiresAt && r.expiresAt < Date.now()) && (!r.facId || mine[String(r.facId)])).length;
    openModal("تفعيل القبول التلقائي", "تأكيد",
      noteCard(`<p>سيُعتمد من الآن كلُّ طلب إضافةٍ يصل في نطاقك دون مراجعة.</p>
        <p style="margin-top:8px">و<strong>${toArabicDigits(n)}</strong> طلباً معلّقاً الآن ${n ? "ستُعتمد فوراً" : "— لا شيء يُعتمد الآن"}.</p>`),
      `<button class="btn btn-primary" onclick="window.urqAutoDo()">نعم، فعّل القبول التلقائي</button>
       <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
    return;
  }
  window.urqAutoDo();
};
window.urqAutoDo = function () {
  closeModal();
  /* (٥٣٧) «فُعِّل/أُوقف» وتشغيلُ القبول التلقائي بعد قبول الخادم — وإن رُفض يعود كما كان */
  const _snap = JSON.stringify(DB.settings || {}), _was = URQ.auto;
  URQ.auto = !URQ.auto;
  if (!DB.settings) DB.settings = {};
  DB.settings.autoAcceptRequests = URQ.auto;
  return Promise.resolve(persistSet("settings", Object.assign({ id: "exams" }, DB.settings))).then(ok => {
    if (ok === false) { URQ.auto = _was; cfgUndo(_snap); mount(); return false; }
    showToast(URQ.auto ? "فُعِّل القبول التلقائي" : "أُوقف القبول التلقائي", "success");
    if (URQ.auto) urqAutoRun();
    mount();
    return true;
  });
};
window.urqToggle = function (btn, id) {
  btn.classList.toggle("on");
  const on = btn.classList.contains("on");
  if (on) URQ.sel[id] = true; else delete URQ.sel[id];
  const tr = btn.closest("tr"); if (tr) tr.classList.toggle("sel", on);
  mount();
};
window.urqToggleAll = function (btn) {
  const on = btn.classList.toggle("on");
  URQ.sel = {};
  if (on) document.querySelectorAll("#urqBody tr[data-id]").forEach(tr => { URQ.sel[tr.dataset.id] = true; });
  mount();
};
const urqSel = () => Object.keys(URQ.sel);

/* =========================================================================
   المنشأةُ المطلوبةُ والمسجدُ المختار — عند الاعتماد (٤٣٢: مشتركةٌ)
   -------------------------------------------------------------------------
   كانت في مسار شاشة الطلبات (urqDecide) وحدَه، فاعتمادُ الحساب نفسِه من
   صفحة المستخدمين (userApproveDo) يُفعّل مديراً بلا منشأة ويُبقي طلبَه
   (reqFacility) معلَّقاً. فأُفردت هنا ويناديها المساران.
   ========================================================================= */
function urqApplyFacility(u) {
  const _rf = reqFacOf(u);
  if (_rf && !u.mosqueId && !u.complexId) {
    try {
      if (_rf.kind === "complex") {
        if (!Array.isArray(DB.complexes)) DB.complexes = [];
        let cx = DB.complexes.find(x => x && nameKey(x.name) === nameKey(_rf.name));
        if (!cx) {
          cx = { id: freshNumId("complexes"), name: _rf.name,
                 region: _rf.region || "—", manager: u.name || "—",
                 phone: _rf.phone || "—", status: "نشط" };
          DB.complexes.push(cx);
          persistSet("complexes", cx);
        }
        u.complexId = String(cx.id);
        u.complex = cx.name || "";
      } else {
        if (!Array.isArray(DB.mosques)) DB.mosques = [];
        let mq = DB.mosques.find(x => x && nameKey(x.name) === nameKey(_rf.name));
        if (!mq) {
          const cxHit = _rf.cxName
            ? (DB.complexes || []).find(x => x && nameKey(x.name) === nameKey(_rf.cxName))
            : null;
          mq = { id: freshNumId("mosques"), complexId: cxHit ? String(cxHit.id) : "",
                 name: _rf.name, region: _rf.region || "—",
                 manager: u.name || "—", phone: _rf.phone || "—",
                 status: "نشط", attendance: 0, plan: 0 };
          DB.mosques.push(mq);
          persistSet("mosques", mq);
          try { if (window.pubMosqueIndexSync) window.pubMosqueIndexSync(); } catch (e) {}
        }
        u.mosqueId = String(mq.id);
        u.mosque = mq.name || "";
        if (mq.complexId) u.complexId = String(mq.complexId);
      }
    } catch (e) { console.warn("urq facility:", e); }
  }
  delete u.reqFacility;

  const rqId = String(u.requestedMosqueId || "");
  if (rqId && !u.mosqueId) {
    const mq0 = (DB.mosques || []).find(x => String(x.id) === rqId);
    if (mq0) {
      u.mosqueId = String(mq0.id);
      u.mosque = mq0.name || "";
      if (mq0.complexId && !u.complexId) u.complexId = String(mq0.complexId);
    }
  }
  delete u.requestedMosqueId;

  /* مديرُ المنشأة يعتمد إلى منشأته (٤٣٥): من لم يطلب منشأةً ولم يختر مسجداً
     يُسنَد إلى نطاق من اعتمده — وإلّا بقي حساباً بلا نطاقٍ يكتب في كلّ منشأة،
     والقاعدةُ تردّه. ومديرُ النظام يُسند من بطاقة الحساب كما كان. */
  const me = (STATE && STATE.user) || {};
  if (!u.mosqueId && !u.complexId && !isTopAdmin(me)) {
    if (me.mosqueId) {
      u.mosqueId = String(me.mosqueId);
      const mq1 = (DB.mosques || []).find(x => String(x.id) === String(me.mosqueId));
      if (mq1) { u.mosque = mq1.name || ""; if (mq1.complexId) u.complexId = String(mq1.complexId); }
    } else if (me.complexId) {
      u.complexId = String(me.complexId);
    }
  }
}

window.urqDecide = function (to, ids, auto) {
  ids = ids || urqSel();
  if (!ids.length) { showToast("حدّد طلباً واحداً على الأقل", "warn"); return; }
  let n = 0, refused = 0;
  /* (٦٠١) كلُّ طلبٍ يُحفظ وينتظر الخادم: المرفوضُ يعود كما كان (معلّقاً)، ولا يُنشأ له
     سجلُّ معلّمٍ أو طالب ولا حساب، ولا يُعدّ في «ووفق/رُفض». والوعدُ يحمل معرّفاتِ
     ما قُبل لمن ينتظره (صفحةُ روابط التسجيل) */
  const jobs = [], accepted = [];
  const later = fn => auto ? window.linkChange(fn) : fn();
  ids.forEach(id => {
    /* طلب تسجيل ذاتي: الحساب موجود في users، فيُفعَّل ويُرفع دوره المطلوب.
       إنشاء مستخدم جديد هنا كان سينتج حساباً ثانياً بلا معرّف Firebase،
       فلا يستطيع صاحبه الدخول أصلاً. */
    if (String(id).indexOf("self:") === 0) {
      const uid = String(id).slice(5);
      const u = (DB.users || []).find(x => String(x.id) === String(uid));
      if (!u) return;
      const _snapU = JSON.parse(JSON.stringify(u));
      if (to === "approved") {
        u.active = true;
        u.pending = false;
        if (u.requestedRole) u.role = u.requestedRole;
        /* =================================================================
           هنا — وهنا وحدَه — يصير الطلبُ انتماءً
           -----------------------------------------------------------------
           المسجدُ الذي اختاره المسجّلُ بنفسه بقي طلباً (requestedMosqueId)
           ولم يُكتب في ارتباطه. فإذا اعتمده مسؤولٌ مخوَّلٌ بإجراءٍ صريحٍ
           داخل النظام — وهو هذا الزرّ — كُتب مسجدُه ومجمّعُه.

           ولا يُدهس ارتباطٌ قائم: من أسندته الإدارةُ إلى مسجدٍ قبل البتّ
           يبقى على ما أُسنِد.
           ================================================================= */
        /* =================================================================
           والمنشأةُ المطلوبةُ تُنشأ هنا — بيد مدير النظام وحدَه
           -----------------------------------------------------------------
           «وإذا قبل مديرُ النظام الطلبَ أنشأ مسجداً أو مجمّعاً حسب
           الاختيار، والمديرُ ينتقل مباشرةً إلى المدراء.»

           والإنشاءُ لا يقع إلّا من مدير النظام: هو وحدَه يرى طلبات
           المديرين والمشرفين (selfSignupRequests)، وقواعدُ الخادم تحصر
           كتابةَ المساجد والمجمّعات في الإدارة.

           ولا تُكرَّر منشأة: إن وُجدت بالاسم نفسِه رُبط بها ولم تُنشأ
           ثانية. ومسجدُ المجمّع يُربط باسمه إن وُجد، وإلّا بقي مستقلّاً
           ويُربط من صفحة المساجد — ولا يُخترع مجمّعٌ لم يُطلب.
           ================================================================= */
        urqApplyFacility(u);
        u.approvedAt = Date.now();
        u.approvedBy = meUser().email || "";
      } else {
        u.active = false;
        u.pending = false;
        u.rejectedAt = Date.now();
      }
      delete u.selfSignup;          /* يخرج من قائمة الطلبات بعد البتّ */
      jobs.push(Promise.resolve(persistSet("users", u)).then(ok => {
        if (ok === false) { recRestore(u, _snapU); refused++; return; }
        if (to === "approved") later(() => { syncTeacherRecord(u); syncStudentRecord(u); });
        n++; accepted.push(String(id));
      }));
      return;
    }

    const r = (DB.userRequests || []).find(x => String(x.id) === String(id));
    if (!r || (r.status || "pending") !== "pending") return;
    const _prevR = { status: r.status, decidedAt: r.decidedAt };
    r.status = to; r.decidedAt = Date.now();
    jobs.push(Promise.resolve(persistSet("userRequests", r)).then(ok => {
      if (ok === false) { r.status = _prevR.status; r.decidedAt = _prevR.decidedAt; refused++; return; }
      n++; accepted.push(String(id));
      if (to === "approved") later(() => {
        if (!Array.isArray(DB.users)) DB.users = [];
        /* المنشأةُ المطلوبة في حقلها: المسجدُ في mosqueId ومجمّعُه في complexId — كان معرّفُ المسجد
           يُكتب في complexId فيُردّ الملفُّ على الخادم لغير مدير النظام (ليس في نطاقه مجمّعٌ بهذا
           المعرّف)، ويُحسب الحسابُ في مجمّعٍ لا وجودَ له */
        const _fm = (DB.mosques || []).find(x => x && String(x.id) === String(r.facId || ""));
        const u = { id: "u" + Date.now() + n, name: r.name, username: r.username,
                    role: r.roleKey || "teacher", active: true,
                    mosqueId: _fm ? String(_fm.id) : "",
                    complexId: _fm ? String(_fm.complexId || "") : (r.facId || "") };
        DB.users.push(u); persistSet("users", u);
      });
    }));
  });
  return Promise.all(jobs).then(() => {
    if (!refused) URQ.sel = {};
    if (n || !refused) {
      showToast(n ? (auto ? "قُبل تلقائياً " : (to === "approved" ? "ووفق على " : "رُفض ")) + n + " طلب"
                  : "لا توجد طلبات معلّقة ضمن المحدَّد",
                n ? "success" : "warn");
    }
    if (!auto || refused) mount();
    return accepted;
  });
};

/* =========================================================================
   إرسالُ طلبِ إضافة مستخدم
   -------------------------------------------------------------------------
   الشاشةُ كانت تبتُّ في طلباتٍ لا سبيلَ إلى إنشائها: لا موضعَ في المشروع
   كلِّه يكتب في userRequests — فتبويبُ «طلباتي» فارغٌ أبداً، والموافقاتُ
   لا تأتي إلا من تسجيلٍ ذاتيّ.

   هنا يُرسَل الطلب: يُكتب بحالة pending ومهلةٍ تنتهي، ويبتُّ فيه من يملك
   ذلك فيُنشأ الحساب (urqDecide يفعل ذلك أصلاً للطلب المعتمد).
   ========================================================================= */
const URQ_DAYS = 7;          /* مهلةُ الطلب قبل أن ينتهي */

window.urqForm = function () {
  const facs = (cur("mosques") || []).map(m => ({ id: m.id, name: m.name || "—" }))
    .concat((cur("complexes") || []).map(c => ({ id: c.id, name: c.name || "—" })));
  const roles = (typeof USER_ROLES !== "undefined" ? USER_ROLES : [])
    .filter(r => canGrantRole(r.k));

  openModal("طلب إضافة مستخدم", "يُرسل الطلب لمن يعتمده",
    `<div class="form-grid">
      <div class="field full"><label>الاسم <span class="req">*</span></label>
        <input id="urqName" placeholder="اسم المستخدم الكامل"></div>
      <div class="field"><label>اسم المستخدم / رقم الهوية <span class="req">*</span></label>
        <input id="urqUser" dir="ltr" inputmode="numeric" placeholder="1012345678"></div>
      <div class="field"><label>تسجيل كـ</label>
        <select id="urqRole">${roles.length
          ? roles.map(r => `<option value="${esc(r.k)}">${esc(r.h)}</option>`).join("")
          : `<option value="teacher">معلّم</option>`}</select></div>
      <div class="field full"><label>المنشأة</label>
        <select id="urqFac"><option value="">— بلا منشأة —</option>${
          facs.map(f => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join("")}</select></div>
      <div class="field full"><label>ملاحظة</label>
        <input id="urqNote" placeholder="اختياري"></div>
     </div>`,
    `<button class="btn btn-primary" onclick="window.urqSave()">إرسال الطلب</button>
     <button class="btn btn-ghost" data-action="close-modal">إلغاء</button>`);
};

window.urqSave = function () {
  const name = (val("#urqName") || "").trim();
  const user = (val("#urqUser") || "").trim();
  if (!name) { showToast("الاسم مطلوب", "warn"); return; }
  if (!user) { showToast("اسم المستخدم مطلوب", "warn"); return; }

  const roleKey = val("#urqRole", "teacher");
  const facId   = val("#urqFac", "");
  const u = (STATE && STATE.user) || {};
  const fac = (cur("mosques") || []).concat(cur("complexes") || [])
    .find(x => String(x.id) === String(facId));

  const now = Date.now();
  const r = {
    id: "ur" + now,
    name: name, username: user,
    roleKey: roleKey,
    as: (USER_ROLES.find(x => x.k === roleKey) || {}).h || "—",
    facId: facId, facility: fac ? (fac.name || "—") : "—",
    by: u.name || u.email || "—",
    byId: String(u.id || u.uid || ""),
    note: (val("#urqNote") || "").trim(),
    date: urqDate(now), createdAt: now,
    expiresAt: now + URQ_DAYS * 86400000,
    status: "pending"
  };
  r.expires = urqDate(r.expiresAt);

  if (!Array.isArray(DB.userRequests)) DB.userRequests = [];
  DB.userRequests.push(r);
  /* (٤٨٨) «أُرسل» بعد ردّ الخادم: كان يظهر ويبقى في «طلباتي» طلبٌ لم يُحفظ، ويُشغَّل عليه
     القبولُ التلقائي. إن رُفض يُرفع وتبقى النافذة (رسالةُ الرفض من persistFail) */
  return Promise.resolve(persistSet("userRequests", r)).then(ok => {
    if (!ok) {
      const i = DB.userRequests.indexOf(r); if (i > -1) DB.userRequests.splice(i, 1);
      mount();
      return false;
    }
    closeModal();
    /* «عندما يضيف مديرُ المسجد طالباً أو معلّماً جديداً يُفعَّل دون انتظار اعتماد مدير النظام»:
       طلبُ مدير المسجد (أو المشرف) لطالبٍ أو معلّمٍ في مسجده يُعتمد فورَ قبول الخادم حفظَه —
       وهو ممّن يملك البتَّ في طلبات مسجده أصلاً (urqMayDecide). وما سواه (دورٌ آخر أو منشأةٌ
       خارج مسجده) يبقى طلباً كما كان */
    const _me = meUser().role || "";
    const _myMq = (cur("mosques") || []).some(m => String(m.id) === String(r.facId));
    /* (٦٥٤) «إذا أضفتُ حلقةً جديدةً أو طالباً أو معلّماً وما إلى ذلك يُفعَّل على طول دون انتظار
       اعتماد الإدارة»: ومديرُ المجمّع كذلك في منشآت مجمّعه، ولوليّ الأمر والداعم كما للطالب
       والمعلّم، وللمشرف إن أضافه مديرٌ (لا مشرفٌ مثلُه). وأدوارُ الإدارة نفسُها (مدير نظام · مدير
       مجمّع · مدير مسجد) تبقى طلباً يعتمده مديرُ النظام — هي صلاحياتٌ لا حساباتُ عمل */
    const _myCx = _me === "complexManager" &&
      ((cur("complexes") || []).some(c => String(c.id) === String(r.facId)) || _myMq);
    const _roles = ["student", "teacher", "parent", "donor"].concat(_me === "supervisor" ? [] : ["supervisor"]);
    if ((((_me === "mosqueManager" || _me === "supervisor") && _myMq) || _myCx) &&
        _roles.indexOf(String(r.roleKey)) > -1 && typeof window.urqDecide === "function") {
      return Promise.resolve(window.urqDecide("approved", [String(r.id)], true)).then(acc => {
        const okd = Array.isArray(acc) && acc.indexOf(String(r.id)) > -1;
        showToast(okd ? "أُضيف " + (r.as || "") + " «" + r.name + "» وفُعِّل" : "أُرسل الطلب — تجده في «طلباتي»",
                  okd ? "success" : "info");
        URQ.tab = "mine"; URQ.status = okd ? "approved" : "pending";
        mount();
        return true;
      });
    }
    showToast("أُرسل الطلب — تجده في «طلباتي»", "success");
    URQ.tab = "mine"; URQ.status = "pending";
    if (urqAutoOn()) urqAutoRun();
    mount();
    return true;
  });
};

function adminUserRequests() {
  URQ.auto = !!((DB.settings || {}).autoAcceptRequests);
  /* المعلَّقُ ممّا وصل والقبولُ مفعَّل: يُعتمد بعد الرسم لا أثناءه */
  if (URQ.auto && !URQ_AUTO_BUSY && urqMayDecide()) {
    setTimeout(() => { if (urqAutoRun()) mount(); }, 0);
  }
  const all = urqRows();
  const rows = all.slice(0, URQ.size);
  const picked = urqSel().length;
  const CHK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  const CH  = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const DBL = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 13l4 4L14 8M11 15l1.6 1.6L21 8"/></svg>';
  const OK  = '<svg viewBox="0 0 24 24" width="20" height="20" fill="#139599"><circle cx="12" cy="12" r="10"/><path d="M8 12.3l2.7 2.7L16.2 9.4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const OFF = '<svg viewBox="0 0 24 24" width="20" height="20" fill="#cbd8d8"><circle cx="12" cy="12" r="10"/><path d="M8 12.3l2.7 2.7L16.2 9.4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const tone = st => st === "approved" ? "on" : st === "rejected" ? "off" : st === "expired" ? "off" : "warn";

  return `<div class="page">
    ${pageHead("طلبات إضافة مستخدم", "", backArrow())}

    <div class="xct-tabs urq-tabs">${URQ_TABS.map(t =>
      `<button type="button" class="xct-tab${URQ.tab === t.k ? " on" : ""}" onclick="window.urqTab('${t.k}')">${esc(t.h)}</button>`).join("")}</div>

    <button type="button" class="urq-auto${URQ.auto ? " on" : ""}" onclick="window.urqAuto()">
      ${URQ.auto ? OK : OFF}<span>القبول التلقائي لجميع طلبات الإضافة بين المنشآت التابعة لنا</span>
    </button>

    <div class="urq-bar">
      <div class="lg-pick urq-status">
        <label>حالة الطلب</label>
        <div class="lg-sel"><select onchange="window.urqStatus(this.value)">
          ${URQ_STATUS.map(x => `<option value="${x.k}"${x.k === URQ.status ? " selected" : ""}>${esc(x.h)}</option>`).join("")}
        </select>${CH}</div>
      </div>
      <div class="urq-acts">
        ${/* إرسالُ طلبِ إضافةِ مستخدم: كان تبويبُ «طلباتي» لا يمتلئ أبداً
             لأنّ شيئاً في النظام لا يكتب في userRequests — هذا هو الزرّ. */ ""}
        <button type="button" class="urq-new" onclick="window.urqForm()">${ic("plus", 15)} طلب إضافة مستخدم</button>
        <button type="button" class="urq-ok${picked ? " ready" : ""}" onclick="window.urqDecide('approved')">موافقة المحدد${DBL}</button>
        <select class="rep-size" onchange="window.urqSize(this.value)">
          ${[10, 25, 50, 100].map(n => `<option value="${n}"${n === URQ.size ? " selected" : ""}>${n}</option>`).join("")}
        </select>
      </div>
    </div>

    <div class="pt-wrap"><div class="pt-scroll"><table class="ptable rec-table">
      <thead><tr>
        <th class="pt-check"><button class="pt-box" onclick="window.urqToggleAll(this)" aria-label="تحديد الكل">${CHK}</button></th>
        ${URQ_COLS.map(c => `<th>${esc(c.h)}</th>`).join("")}
        ${URQ.tab === "approve" ? "<th>إجراءات</th>" : ""}
      </tr></thead>
      <tbody id="urqBody">${rows.length ? rows.map(r => `<tr data-id="${r.id}"${URQ.sel[r.id] ? ' class="sel"' : ""}>
        <td class="pt-check"><button class="pt-box${URQ.sel[r.id] ? " on" : ""}" onclick="window.urqToggle(this,'${jsAttr(r.id)}')" aria-label="تحديد">${CHK}</button></td>
        ${URQ_COLS.map(c => c.k === "statusAr"
          ? `<td><span class="pt-badge ${tone(r.status || "pending")}">${esc(r.statusAr)}</span></td>`
          : `<td class="${c.k === "name" ? "pt-name" : c.k === "left" ? "pt-num" : ""}">${esc(r[c.k] == null ? "—" : r[c.k])}</td>`).join("")}
        ${URQ.tab === "approve" ? `<td class="pt-actions">
          ${String(r.id).indexOf("self:") === 0
            ? `<button class="row-btn" onclick="window.urqView('${jsAttr(r.id)}')" title="عرض الطلب كاملاً">${ic("eye", 14)}</button>`
            : ""}
          <button class="row-btn" onclick="window.urqDecide('approved',['${jsAttr(r.id)}'])" title="موافقة">${ic("check", 14)}</button>
          <button class="row-btn danger" onclick="window.urqDecide('rejected',['${jsAttr(r.id)}'])" title="رفض">${ic("x", 14)}</button>
        </td>` : ""}
      </tr>`).join("")
      : `<tr><td colspan="${URQ_COLS.length + (URQ.tab === "approve" ? 2 : 1)}" class="rep-empty">
          ${noDataIcon(54)}
          <span>لا توجد بيانات</span></td></tr>`}
      </tbody></table></div></div>
  </div>`;
}

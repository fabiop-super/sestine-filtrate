(function () {
  "use strict";
  var KEY = "sestine-filtrate-v1";
  var TOTAL = 622614630, NS = 30000;
  var FILTERS = SF.FILTERS, metrics = SF.metrics, okOne = SF.okOne;
  var state = { draws: [], remote: [], remoteInfo: null, optLast: true, optAll: true, current: null, tried: false, f: {}, custom: { avoid: [], incl: [], inclMin: 1 } };
  var $ = function (id) { return document.getElementById(id); };

  function clamp(x, f) { return Math.max(f.min, Math.min(f.max, x)); }
  function load() {
    state.f = SF.defaults();
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (s && typeof s === "object") {
        if (Array.isArray(s.draws)) state.draws = s.draws.filter(validDraw);
        if (typeof s.optLast === "boolean") state.optLast = s.optLast;
        if (typeof s.optAll === "boolean") state.optAll = s.optAll;
        if (s.custom && typeof s.custom === "object") {
          state.custom.avoid = numList(s.custom.avoid);
          state.custom.incl = numList(s.custom.incl);
          if (isFinite(s.custom.inclMin)) state.custom.inclMin = Math.max(0, Math.min(6, s.custom.inclMin | 0));
        }
        if (s.f && typeof s.f === "object") FILTERS.forEach(function (f) {
          var c = s.f[f.id]; if (!c) return; var d = state.f[f.id];
          if (typeof c.on === "boolean") d.on = c.on;
          if (f.t === "range") { if (isFinite(c.lo)) d.lo = clamp(c.lo | 0, f); if (isFinite(c.hi)) d.hi = clamp(c.hi | 0, f); }
          else if (isFinite(c.v)) d.v = clamp(c.v | 0, f);
        });
      }
    } catch (e) {}
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ draws: state.draws, optLast: state.optLast, optAll: state.optAll, f: state.f, custom: state.custom })); } catch (e) {}
  }

  function numList(arr) {
    var out = [], seen = {};
    (Array.isArray(arr) ? arr : []).forEach(function (x) {
      x = parseInt(x, 10);
      if (x >= 1 && x <= 90 && !seen[x]) { seen[x] = 1; out.push(x); }
    });
    return out;
  }
  function validDraw(d) {
    if (!d || typeof d.d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.d) || !Array.isArray(d.n) || d.n.length !== 6) return false;
    var seen = {};
    for (var i = 0; i < 6; i++) {
      var x = d.n[i];
      if (!(Number.isInteger(x) && x >= 1 && x <= 90) || seen[x]) return false;
      seen[x] = 1;
    }
    return true;
  }
  // Estrazioni automatiche (data/draws.json) + quelle inserite a mano, senza doppioni, dalla piu' recente.
  function allDraws() {
    var seen = {}, out = [];
    state.remote.concat(state.draws).forEach(function (d) {
      var k = d.d + "|" + d.n.join("-");
      if (!seen[k]) { seen[k] = 1; out.push(d); }
    });
    out.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
    return out;
  }

  function passes(a) {
    var m = metrics(a);
    for (var i = 0; i < FILTERS.length; i++) {
      var f = FILTERS[i], c = state.f[f.id];
      if (c.on && !okOne(f, m, c)) return false;
    }
    return true;
  }
  function rnd(n) {
    var lim = Math.floor(4294967296 / n) * n, b = new Uint32Array(1);
    do { crypto.getRandomValues(b); } while (b[0] >= lim);
    return b[0] % n;
  }
  function pickFrom(pool, n) {
    pool = pool.slice();
    for (var k = 0; k < n; k++) { var j = k + rnd(pool.length - k), t = pool[k]; pool[k] = pool[j]; pool[j] = t; }
    return pool.slice(0, n);
  }
  function pick(excluded) {
    var pool = []; for (var i = 1; i <= 90; i++) if (!excluded[i]) pool.push(i);
    return pickFrom(pool, 6).sort(function (a, b) { return a - b; });
  }
  function generate() {
    var all = allDraws(), excl = {}, seen = {};
    if (state.optLast && all.length) all[0].n.forEach(function (x) { excl[x] = true; });
    if (state.optAll) all.forEach(function (d) { seen[d.n.join("-")] = true; });
    var avoid = {};
    state.custom.avoid.forEach(function (x) { avoid[x] = true; });
    var incl = state.custom.incl.filter(function (x) { return !avoid[x]; });
    incl.forEach(function (x) { delete excl[x]; });
    Object.keys(avoid).forEach(function (x) { excl[x] = true; });
    var need = Math.min(state.custom.inclMin, incl.length, 6);
    for (var tries = 0; tries < 200000; tries++) {
      var forced = pickFrom(incl, need), ex = {}, k;
      for (k in excl) ex[k] = true;
      forced.forEach(function (x) { ex[x] = true; });
      var pool = []; for (var i = 1; i <= 90; i++) if (!ex[i]) pool.push(i);
      if (pool.length < 6 - need) return null;
      var a = forced.concat(pickFrom(pool, 6 - need)).sort(function (x, y) { return x - y; });
      if (passes(a) && !seen[a.join("-")]) return a;
    }
    return null;
  }

  function ball(n) { var s = document.createElement("span"), i = document.createElement("i"); i.textContent = n; s.appendChild(i); s.className = "ball b" + (Math.floor((n - 1) / 30) + 1); return s; }
  function setBall(b, n, extra) { b.firstChild.textContent = n; b.className = "ball b" + (Math.floor((n - 1) / 30) + 1) + (extra ? " " + extra : ""); }
  function fillBalls(el, arr) { el.textContent = ""; arr.forEach(function (n) { el.appendChild(ball(n)); }); }

  var anim = null;
  // Estrazione "a macchinetta": le palline girano e si fermano una alla volta.
  function reveal(el, arr, done) {
    if (anim) { clearInterval(anim); anim = null; }
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { fillBalls(el, arr); done(); return; }
    el.textContent = "";
    var balls = [], i, start = Date.now();
    for (i = 0; i < 6; i++) { var b = ball(1 + rnd(90)); b.className += " spin"; el.appendChild(b); balls.push(b); }
    anim = setInterval(function () {
      var now = Date.now() - start, finished = true;
      balls.forEach(function (b, k) {
        if (now >= 500 + k * 220) { if (!b._set) { b._set = true; setBall(b, arr[k], "land"); } }
        else { finished = false; setBall(b, 1 + rnd(90), "spin"); }
      });
      if (finished) { clearInterval(anim); anim = null; done(); }
    }, 70);
  }
  function showCurrent(animate) {
    var el = $("current"), st = $("stats");
    if (anim) { clearInterval(anim); anim = null; }
    if (!state.current) {
      el.className = "sub";
      el.textContent = state.tried ? "Nessuna sestina trovata con queste opzioni. Prova a disattivare un filtro o un'opzione." : "Premi “Genera sestina” per ottenerne una.";
      st.textContent = ""; return;
    }
    el.className = "balls";
    st.textContent = "";
    var cur = state.current;
    function stats() {
      if (state.current !== cur) return;
      var m = metrics(cur);
      st.textContent = "";
      [["Somma", m.sum], ["Ampiezza", m.span], ["Pari", m.ev + " / " + (6 - m.ev)], ["Primi", m.pr]].forEach(function (p) {
        var d = document.createElement("div"); d.className = "stat";
        var b = document.createElement("b"); b.textContent = p[1];
        var s = document.createElement("span"); s.textContent = p[0] + (p[0] === "Pari" ? " / dispari" : "");
        d.appendChild(b); d.appendChild(s); st.appendChild(d);
      });
    }
    if (animate) reveal(el, cur, stats); else { fillBalls(el, cur); stats(); }
  }

  function fmtDate(s) { var p = s.split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : s; }
  function showSync() {
    var el = $("sync");
    if (state.remoteInfo) {
      var last = state.remote.length ? state.remote.slice().sort(function (a, b) { return a.d < b.d ? 1 : -1; })[0] : null;
      el.textContent = last
        ? "Estrazioni automatiche aggiornate all'ultima del " + fmtDate(last.d) + (last.c ? " (concorso n. " + last.c + ")" : "") + ". Se manca qualcosa, aggiungila qui sotto."
        : "Elenco automatico vuoto. Inserisci le estrazioni a mano.";
    } else {
      el.textContent = "Aggiornamento automatico non attivo qui: inserisci le estrazioni a mano.";
    }
  }
  function showHist() {
    var ul = $("hist"); ul.textContent = "";
    var all = allDraws();
    if (!all.length) {
      var li0 = document.createElement("li"); li0.className = "sub"; li0.textContent = "Nessuna estrazione salvata. Inserisci l'ultima per iniziare."; ul.appendChild(li0); return;
    }
    all.slice(0, 40).forEach(function (d, i) {
      var li = document.createElement("li"); li.className = "draw";
      var h = document.createElement("div"); h.className = "draw-head";
      var t = document.createElement("span");
      var isRemote = state.remote.some(function (r) { return r.d === d.d && r.n.join("-") === d.n.join("-"); });
      t.textContent = (i === 0 ? "Ultima, " : "") + fmtDate(d.d) + (d.c ? " - n. " + d.c : "");
      h.appendChild(t);
      if (!isRemote) {
        var del = document.createElement("button"); del.type = "button"; del.className = "link"; del.textContent = "Elimina";
        del.setAttribute("aria-label", "Elimina estrazione del " + fmtDate(d.d));
        del.addEventListener("click", function () {
          state.draws = state.draws.filter(function (x) { return !(x.d === d.d && x.n.join("-") === d.n.join("-")); });
          save(); showHist();
        });
        h.appendChild(del);
      }
      var b = document.createElement("div"); b.className = "balls small"; fillBalls(b, d.n);
      li.appendChild(h); li.appendChild(b); ul.appendChild(li);
    });
  }

  function buildInputs() {
    var box = $("inputs");
    for (var i = 0; i < 6; i++) {
      var inp = document.createElement("input");
      inp.type = "text"; inp.inputMode = "numeric"; inp.maxLength = 2; inp.id = "n" + i;
      inp.setAttribute("aria-label", "Numero " + (i + 1)); inp.placeholder = String(i + 1);
      inp.addEventListener("input", function (e) {
        e.target.value = e.target.value.replace(/\D/g, "").slice(0, 2);
        var idx = parseInt(e.target.id.slice(1), 10);
        if (e.target.value.length === 2 && idx < 5) $("n" + (idx + 1)).focus();
      });
      box.appendChild(inp);
    }
  }
  function saveDraw() {
    var msg = $("savemsg"); msg.className = "msg";
    var nums = [];
    for (var i = 0; i < 6; i++) nums.push(parseInt($("n" + i).value, 10));
    if (nums.some(function (x) { return !(x >= 1 && x <= 90); })) { msg.className = "msg err"; msg.textContent = "Inserisci sei numeri tra 1 e 90."; return; }
    if (new Set(nums).size !== 6) { msg.className = "msg err"; msg.textContent = "I numeri devono essere tutti diversi."; return; }
    var date = $("date").value;
    if (!date) { msg.className = "msg err"; msg.textContent = "Scegli la data dell'estrazione."; return; }
    nums.sort(function (a, b) { return a - b; });
    state.draws = state.draws.filter(function (d) { return !(d.d === date && d.n.join("-") === nums.join("-")); });
    state.draws.push({ d: date, n: nums });
    state.draws = state.draws.slice(-200);
    for (var j = 0; j < 6; j++) $("n" + j).value = "";
    save(); showHist();
    msg.textContent = "Estrazione salvata. Ora puoi generare la tua sestina.";
    state.current = null; state.tried = false; showCurrent();
  }

  // ---- Filtri a spunta con stima dell'effetto ----
  var SAMPLE = [];
  function buildSample() { for (var i = 0; i < NS; i++) SAMPLE.push(metrics(pick({}))); }
  function fmtCount(n) {
    if (n >= 1e6) { var v = n / 1e6; return v.toLocaleString("it-IT", { maximumFractionDigits: v >= 100 ? 0 : 1 }) + " milioni"; }
    if (n >= 1e3) { var w = n / 1e3; return w.toLocaleString("it-IT", { maximumFractionDigits: w >= 100 ? 0 : 1 }) + " mila"; }
    return String(Math.round(n));
  }
  var rows = {};
  function updateImpact() {
    var passAll = 0, i, j;
    for (j = 0; j < SAMPLE.length; j++) {
      var okAll = true;
      for (i = 0; i < FILTERS.length; i++) { var f = FILTERS[i], c = state.f[f.id]; if (c.on && !okOne(f, SAMPLE[j], c)) { okAll = false; break; } }
      if (okAll) passAll++;
    }
    var el = $("remain");
    if (passAll >= 20) el.textContent = "circa " + fmtCount(TOTAL * passAll / SAMPLE.length) + " su 622,6 milioni";
    else el.textContent = "pochissime: meno di " + fmtCount(TOTAL * 20 / SAMPLE.length) + " su 622,6 milioni";
    FILTERS.forEach(function (f) {
      var c = state.f[f.id], bad = 0;
      for (var j2 = 0; j2 < SAMPLE.length; j2++) if (!okOne(f, SAMPLE[j2], c)) bad++;
      var pct = 100 * bad / SAMPLE.length;
      rows[f.id].cut.textContent = pct < 0.05 ? "toglie quasi nulla" : "toglie circa " + (pct < 10 ? pct.toFixed(1) : String(Math.round(pct))).replace(".", ",") + "%";
      rows[f.id].row.classList.toggle("off", !c.on);
    });
  }
  function numInput(f, key, aria) {
    var inp = document.createElement("input");
    inp.type = "number"; inp.inputMode = "numeric"; inp.min = f.min; inp.max = f.max; inp.className = "num";
    inp.value = state.f[f.id][key]; inp.setAttribute("aria-label", aria + " - " + f.label);
    inp.addEventListener("change", function () {
      var x = parseInt(inp.value, 10);
      if (isNaN(x)) x = state.f[f.id][key];
      x = clamp(x, f); inp.value = x; state.f[f.id][key] = x; save(); updateImpact();
    });
    return inp;
  }
  function buildFilters() {
    var box = $("filters"); box.textContent = "";
    FILTERS.forEach(function (f) {
      var row = document.createElement("div"); row.className = "frow";
      var lab = document.createElement("label"); lab.className = "chk";
      var cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = state.f[f.id].on;
      cb.addEventListener("change", function () { state.f[f.id].on = cb.checked; save(); updateImpact(); });
      var sp = document.createElement("span"); sp.textContent = f.label;
      lab.appendChild(cb); lab.appendChild(sp);
      var ctl = document.createElement("div"); ctl.className = "ctl";
      if (f.t === "range") {
        ctl.appendChild(document.createTextNode("da ")); ctl.appendChild(numInput(f, "lo", "minimo"));
        ctl.appendChild(document.createTextNode(" a ")); ctl.appendChild(numInput(f, "hi", "massimo"));
      } else {
        ctl.appendChild(document.createTextNode(f.t === "max" ? "al massimo " : "almeno ")); ctl.appendChild(numInput(f, "v", "valore"));
      }
      var cut = document.createElement("span"); cut.className = "cut"; ctl.appendChild(cut);
      row.appendChild(lab); row.appendChild(ctl); box.appendChild(row);
      rows[f.id] = { row: row, cut: cut, cb: cb };
    });
  }

  function loadRemote() {
    if (typeof fetch !== "function") return;
    fetch("data/draws.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error("http")); })
      .then(function (j) {
        if (!j || !Array.isArray(j.draws)) return;
        state.remote = j.draws.filter(validDraw);
        state.remoteInfo = { updated: j.updated || null };
        showSync(); showHist();
      })
      .catch(function () {});
  }

  function init() {
    load();
    $("optLast").checked = state.optLast; $("optAll").checked = state.optAll;
    $("date").value = new Date().toISOString().slice(0, 10);
    buildInputs(); showSync(); showHist(); showCurrent();
    buildFilters(); buildSample(); updateImpact();
    $("avoid").value = state.custom.avoid.join(" ");
    $("incl").value = state.custom.incl.join(" ");
    $("inclMin").value = state.custom.inclMin;
    function readCustom() {
      var msg = $("custmsg"); msg.className = "msg";
      var av = numList($("avoid").value.split(/\D+/));
      var inc = numList($("incl").value.split(/\D+/));
      var both = inc.filter(function (x) { return av.indexOf(x) >= 0; });
      var note = "";
      if (both.length) { inc = inc.filter(function (x) { return both.indexOf(x) < 0; }); note = "Il " + both.join(", ") + (both.length > 1 ? " sono in entrambi gli elenchi: li ho tolti da quelli da includere. " : " è in entrambi gli elenchi: l'ho tolto da quelli da includere. "); }
      var mn = parseInt($("inclMin").value, 10); if (isNaN(mn)) mn = 0;
      mn = Math.max(0, Math.min(6, mn));
      if (mn > inc.length) { note += "Hai chiesto almeno " + mn + " numeri da includere ma ne hai indicati " + inc.length + ": ne userò " + inc.length + ". "; mn = inc.length; }
      if (av.length > 80) { msg.className = "msg err"; msg.textContent = "Troppi numeri da evitare."; return; }
      state.custom = { avoid: av, incl: inc, inclMin: mn }; save();
      msg.className = note ? "msg err" : "msg ok";
      msg.textContent = note || (av.length || inc.length ? "Salvato." : "");
    }
    ["avoid", "incl", "inclMin"].forEach(function (id) { $(id).addEventListener("change", readCustom); });
    $("resetf").addEventListener("click", function () { state.f = SF.defaults(); save(); buildFilters(); updateImpact(); });
    $("gen").addEventListener("click", function () { state.current = generate(); state.tried = true; showCurrent(true); $("copymsg").textContent = ""; });
    $("copy").addEventListener("click", function () {
      var m = $("copymsg");
      if (!state.current) { m.textContent = "Genera prima una sestina."; return; }
      var txt = state.current.join(" - ");
      try { navigator.clipboard.writeText(txt).then(function () { m.textContent = "Copiata: " + txt; }, function () { m.textContent = "Copia non riuscita. Sestina: " + txt; }); }
      catch (e) { m.textContent = "Copia non riuscita. Sestina: " + txt; }
    });
    $("save").addEventListener("click", saveDraw);
    $("optLast").addEventListener("change", function (e) { state.optLast = e.target.checked; save(); });
    $("optAll").addEventListener("change", function (e) { state.optAll = e.target.checked; save(); });
    loadRemote();
    try {
      if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(function () {});
    } catch (e) {}
  }
  init();
})();

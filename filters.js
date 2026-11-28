/*
 * Filtri delle Sestine Filtrate.
 * Questo file non tocca la pagina: contiene solo le misure e i filtri, cosi' si puo' testare da solo.
 * Per aggiungere un filtro: se serve una nuova misura, aggiungila in metrics(); poi aggiungi un oggetto a FILTERS.
 * Vedi il README, sezione "Aggiungere un filtro".
 */
(function (root) {
  "use strict";

  function isPrime(n) {
    if (n < 2) return false;
    for (var i = 2; i * i <= n; i++) if (n % i === 0) return false;
    return true;
  }
  function isSquare(n) { var r = Math.round(Math.sqrt(n)); return r * r === n; }
  var FIBO = { 1: 1, 2: 1, 3: 1, 5: 1, 8: 1, 13: 1, 21: 1, 34: 1, 55: 1, 89: 1 };

  function counts(arr) { var m = {}; arr.forEach(function (x) { m[x] = (m[x] || 0) + 1; }); return m; }
  function maxOf(m) { var r = 0; for (var k in m) if (m[k] > r) r = m[k]; return r; }
  function distinct(m) { return Object.keys(m).length; }

  // a = sei numeri diversi, da 1 a 90, in ordine crescente. Restituisce tutte le misure usate dai filtri.
  function metrics(a) {
    var sum = 0, ev = 0, pr = 0, m3 = 0, m5 = 0, m7 = 0, gem = 0, sq = 0, fib = 0;
    var pairs = 0, run = 1, mx = 1, gap = 0, parRun = 1, runPar = 1, ap = 0, i, j, k;
    for (i = 0; i < 6; i++) {
      var x = a[i];
      sum += x;
      if (x % 2 === 0) ev++;
      if (isPrime(x)) pr++;
      if (x % 3 === 0) m3++;
      if (x % 5 === 0) m5++;
      if (x % 7 === 0) m7++;
      if (x % 11 === 0 && x <= 88) gem++;
      if (isSquare(x)) sq++;
      if (FIBO[x]) fib++;
      if (i) {
        if (x === a[i - 1] + 1) { run++; pairs++; if (run > mx) mx = run; } else run = 1;
        if (x - a[i - 1] > gap) gap = x - a[i - 1];
        if (x % 2 === a[i - 1] % 2) { parRun++; if (parRun > runPar) runPar = parRun; } else parRun = 1;
      }
    }
    for (i = 0; i < 6; i++) for (j = i + 1; j < 6; j++) for (k = j + 1; k < 6; k++)
      if (a[j] - a[i] === a[k] - a[j]) ap++;
    var t = counts(a.map(function (x) { return x % 10; }));
    var d = counts(a.map(function (x) { return Math.floor((x - 1) / 10); }));
    var r = counts(a.map(function (x) { return Math.floor((x - 1) / 30); }));
    var ds = counts(a.map(function (x) { return Math.floor(x / 10) + (x % 10); }));
    return {
      sum: sum, ev: ev, pr: pr, m3: m3, m5: m5, m7: m7, gem: gem, sq: sq, fib: fib,
      pairs: pairs, mx: mx, gap: gap, runPar: runPar, ap: ap, span: a[5] - a[0],
      tMax: maxOf(t), tN: distinct(t), dMax: maxOf(d), dN: distinct(d), rMax: maxOf(r), dsMax: maxOf(ds)
    };
  }

  /*
   * Ogni filtro:
   *  id     nome breve, solo lettere e numeri, unico
   *  label  testo mostrato nell'app
   *  k      misura di metrics() su cui agisce
   *  t      "max" (al massimo), "min" (almeno) oppure "range" (da... a...)
   *  v      soglia predefinita (per "max" e "min"); lo/hi per "range"
   *  min,max limiti dei campi numerici nell'app
   *  off    true se deve essere spento di default
   */
  var FILTERS = [
    { id: "mx", label: "Numeri consecutivi di fila", k: "mx", t: "max", v: 3, min: 1, max: 6 },
    { id: "pairs", label: "Coppie di numeri consecutivi", k: "pairs", t: "max", v: 1, min: 0, max: 5 },
    { id: "ev", label: "Numeri pari", k: "ev", t: "range", lo: 2, hi: 4, min: 0, max: 6 },
    { id: "tMax", label: "Numeri con la stessa cifra finale", k: "tMax", t: "max", v: 2, min: 1, max: 6 },
    { id: "tN", label: "Cifre finali diverse", k: "tN", t: "min", v: 5, min: 1, max: 6 },
    { id: "rMax", label: "Numeri nella stessa fascia (1-30, 31-60, 61-90)", k: "rMax", t: "max", v: 4, min: 1, max: 6 },
    { id: "dMax", label: "Numeri nella stessa decina", k: "dMax", t: "max", v: 4, min: 1, max: 6 },
    { id: "dN", label: "Decine diverse", k: "dN", t: "min", v: 4, min: 1, max: 6 },
    { id: "sum", label: "Somma dei sei numeri", k: "sum", t: "range", lo: 210, hi: 340, min: 21, max: 535 },
    { id: "span", label: "Ampiezza (maggiore meno minore)", k: "span", t: "min", v: 55, min: 5, max: 89 },
    { id: "pr", label: "Numeri primi", k: "pr", t: "max", v: 3, min: 0, max: 6 },
    { id: "m3", label: "Multipli di 3", k: "m3", t: "max", v: 4, min: 0, max: 6 },
    { id: "m5", label: "Multipli di 5", k: "m5", t: "max", v: 3, min: 0, max: 6 },
    { id: "gem", label: "Numeri gemelli (11, 22 ... 88)", k: "gem", t: "max", v: 2, min: 0, max: 6 },
    { id: "ap", label: "Terne in progressione (come 10-20-30)", k: "ap", t: "max", v: 0, min: 0, max: 20 },
    { id: "gap", label: "Distanza massima tra due numeri vicini", k: "gap", t: "max", v: 35, min: 1, max: 89 },
    { id: "sq", label: "Numeri quadrati (1, 4, 9 ... 81)", k: "sq", t: "max", v: 1, min: 0, max: 6, off: true },
    { id: "fib", label: "Numeri di Fibonacci (1, 2, 3, 5, 8 ... 89)", k: "fib", t: "max", v: 1, min: 0, max: 6, off: true },
    { id: "dsMax", label: "Numeri con la stessa somma di cifre", k: "dsMax", t: "max", v: 2, min: 1, max: 6, off: true },
    { id: "m7", label: "Multipli di 7", k: "m7", t: "max", v: 2, min: 0, max: 6, off: true },
    { id: "runPar", label: "Numeri di fila con la stessa parita'", k: "runPar", t: "max", v: 3, min: 1, max: 6, off: true }
  ];

  // c = impostazioni correnti del filtro: {on, v} oppure {on, lo, hi}
  function okOne(f, m, c) {
    var x = m[f.k];
    if (f.t === "max") return x <= c.v;
    if (f.t === "min") return x >= c.v;
    return x >= c.lo && x <= c.hi;
  }

  function defaults() {
    var o = {};
    FILTERS.forEach(function (f) {
      o[f.id] = { on: !f.off };
      if (f.t === "range") { o[f.id].lo = f.lo; o[f.id].hi = f.hi; } else o[f.id].v = f.v;
    });
    return o;
  }

  var api = { FILTERS: FILTERS, metrics: metrics, okOne: okOne, defaults: defaults, isPrime: isPrime };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SF = api;
})(typeof window !== "undefined" ? window : globalThis);

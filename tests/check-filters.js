// Controllo automatico dei filtri. Esegui con: node tests/check-filters.js
// Non giudica se un filtro "e' utile" (in un'estrazione equa nessun filtro lo e'): controlla che sia ben fatto.
"use strict";
const SF = require("../filters.js");

let seed = 12345;
function rnd() { // mulberry32, risultati ripetibili
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function sestina() {
  const s = new Set();
  while (s.size < 6) s.add(1 + Math.floor(rnd() * 90));
  return [...s].sort((a, b) => a - b);
}

const N = 40000;
const sample = Array.from({ length: N }, () => sIn());
function sIn() { const a = sestina(); return { a, m: SF.metrics(a) }; }

const errors = [], warnings = [];
const ids = new Set();
const def = SF.defaults();

console.log("filtro".padEnd(8), "toglie da solo".padStart(15), " attivo di default");
SF.FILTERS.forEach((f) => {
  const where = "filtro '" + f.id + "': ";
  if (!/^[A-Za-z0-9]+$/.test(f.id || "")) errors.push(where + "id non valido (solo lettere e numeri)");
  if (ids.has(f.id)) errors.push(where + "id duplicato");
  ids.add(f.id);
  if (typeof f.label !== "string" || f.label.length < 3) errors.push(where + "manca la label");
  if (!["max", "min", "range"].includes(f.t)) errors.push(where + "t deve essere max, min o range");
  if (!(Number.isInteger(f.min) && Number.isInteger(f.max) && f.min < f.max)) errors.push(where + "min e max devono essere interi con min < max");
  const c = def[f.id];
  const vals = f.t === "range" ? [c.lo, c.hi] : [c.v];
  vals.forEach((v) => { if (!(Number.isInteger(v) && v >= f.min && v <= f.max)) errors.push(where + "soglia predefinita fuori da min e max"); });
  if (f.t === "range" && !(c.lo <= c.hi)) errors.push(where + "lo deve essere <= hi");

  let bad = 0, broken = false;
  for (const s of sample) {
    const x = s.m[f.k];
    if (!Number.isFinite(x)) { broken = true; break; }
    if (!SF.okOne(f, s.m, c)) bad++;
  }
  if (broken) { errors.push(where + "la misura '" + f.k + "' non e' un numero per tutte le sestine"); return; }
  const pct = (100 * bad) / N;
  console.log(f.id.padEnd(8), (pct.toFixed(2) + "%").padStart(15), "  ", f.off ? "no" : "si");
  if (pct > 95) errors.push(where + "con la soglia predefinita toglie piu' del 95% delle sestine");
  if (pct === 100) errors.push(where + "toglie tutte le sestine");
  if (pct < 0.1) warnings.push(where + "toglie meno dello 0,1%: quasi inutile");
});

let kept = 0;
for (const s of sample) {
  let ok = true;
  for (const f of SF.FILTERS) { const c = def[f.id]; if (c.on && !SF.okOne(f, s.m, c)) { ok = false; break; } }
  if (ok) kept++;
}
const keptPct = (100 * kept) / N;
console.log("\nCon i filtri attivi di default resta il " + keptPct.toFixed(1) + "% delle sestine (circa " + Math.round(622614630 * kept / N / 1e6) + " milioni).");
if (keptPct < 1) errors.push("con i filtri attivi di default resta meno dell'1% delle sestine");
if (kept === 0) errors.push("con i filtri attivi di default non resta nessuna sestina");

warnings.forEach((w) => console.log("ATTENZIONE: " + w));
if (errors.length) { errors.forEach((e) => console.log("ERRORE: " + e)); process.exit(1); }
console.log("Tutto a posto.");

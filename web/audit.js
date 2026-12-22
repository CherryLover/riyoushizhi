// Checks the chronicle against the computed eclipses, and lets the chronicle weigh the Earth's spin.
import { J2000, site, local, deltaT, lodRate, civilDay, localHour, calendar, jdnOf, ganzhi, ganzhiIndex, turnOf, centreLine } from "./eclipse.js";

export const QUFU = { lat: 35.6, lon: 116.99 };         // walls of the old Lu capital
export const Q = site(QUFU.lat, QUFU.lon);
export const cOf = ms => ms * 36525 / 2000;             // ms per century -> s per century^2
const find = (list, a, b) => list.filter(e => e.t > a && e.t < b);

// Everything about one eclipse as seen from Qufu for a given slowdown.
export function atQufu(e, c) {
  const dT = deltaT(e.t, c), L = local(e, Q, dT), day = civilDay(e.t + L.t / 24, dT, QUFU.lon);
  return { e, dT, L, day, gz: ganzhi(ganzhiIndex(day)), date: calendar(day), hour: localHour(e.t + L.t / 24, dT, QUFU.lon) };
}

// The record names a year (BC) and usually a day in the 60-day cycle. The old year began around
// the winter solstice and could slip, so look from mid November to early February.
export function check(rec, list, c) {
  const y = 1 - rec.bc, a = jdnOf(y - 1, 11, 15) - J2000, b = jdnOf(y + 1, 2, 10) - J2000;
  const all = find(list, a, b).map(e => atQufu(e, c)).sort((p, q) => p.e.t - q.e.t), seen = all.filter(x => x.L.mag > 0);
  let hit = null, verdict = "none";
  if (rec.gz) {
    hit = seen.find(x => x.gz === rec.gz); if (hit) verdict = "match";
    if (!hit) { hit = all.find(x => x.gz === rec.gz); if (hit) verdict = "elsewhere"; }
    if (!hit) { hit = seen.find(x => [1, 59].includes(((ganzhiIndex(x.day) - rec.gi) % 60 + 60) % 60)); if (hit) verdict = "offday"; }
  } else if (seen.length === 1) { hit = seen[0]; verdict = "restored"; }
  return { rec, hit, verdict, all, seen };
}

// Probability of at least k hits if every recorded day were random: exact Poisson-binomial tail.
// Each year offers seen/60 chances.
export function luck(results) {
  const p = results.filter(r => r.rec.gz).map(r => r.seen.length / 60); let P = [1];
  for (const q of p) { const n = new Array(P.length + 1).fill(0); P.forEach((v, i) => { n[i] += v * (1 - q); n[i + 1] += v * q; }); P = n; }
  const k = results.filter(r => r.verdict === "match").length;
  return { k, n: p.length, p: P.slice(k).reduce((a, b) => a + b, 0) };
}

// For which slowdowns (ms per century) can Qufu see this eclipse at all, or see it total?
export function allowed(e, day, { total = false, min = 0, lo = 0, hi = 3.4, step = 0.005 } = {}) {
  const out = []; let a = null, last = null;
  for (let ms = lo; ms <= hi + 1e-9; ms += step) {
    const dT = deltaT(e.t, cOf(ms)), L = local(e, Q, dT);
    const ok = total ? L.central && L.total && L.alt > 0 : L.mag > min && civilDay(e.t + L.t / 24, dT, QUFU.lon) === day;
    if (ok && a === null) a = ms; if (!ok && a !== null) { out.push([a, last]); a = null; } last = ms;
  }
  if (a !== null) out.push([a, hi]); return out;
}
export function overlap(ranges) { // intersection of single intervals
  return ranges.reduce(([a, b], r) => [Math.max(a, r[0]), Math.min(b, r[1])], [-Infinity, Infinity]);
}

// All eclipses Qufu could have seen in the years the chronicle covers.
export function visible(list, c, y0 = -721, y1 = -480) {
  return find(list, jdnOf(y0, 1, 1) - J2000, jdnOf(y1, 5, 1) - J2000).map(e => atQufu(e, c)).filter(x => x.L.mag > 0).sort((p, q) => p.e.t - q.e.t);
}

export function kmBetween(a, b) {
  const r = Math.PI / 180, s = Math.sin(a[0] * r) * Math.sin(b[0] * r) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.cos((a[1] - b[1]) * r);
  return 6371 * Math.acos(Math.max(-1, Math.min(1, s)));
}
// Distance from Qufu to the centre line, km.
export function miss(e, c) { return Math.min(...centreLine(e, deltaT(e.t, c), 0.01).map(p => kmBetween(p, [QUFU.lat, QUFU.lon]))); }
export { lodRate, deltaT, turnOf };

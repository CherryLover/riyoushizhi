// Checks the chronicle against the computed eclipses, and lets the chronicle weigh the Earth's spin.
import { J2000, site, local, lookAt, deltaT, civilDay, localHour, calendar, jdnOf, ganzhi, ganzhiIndex, ganzhiOf, centreLine } from "./eclipse.js";

export const MS = 1.77;                                 // the day grows by this many ms per century: what the book says
export const QUFU = { lat: 35.6, lon: 117.0 };          // inside the walls of the old Lu capital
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

// Slowdowns (ms per century, 0 to 3.4) for which Qufu sees this eclipse on that day, or sees it
// total. In every case that occurs here this is one unbroken stretch, so two bisections find it.
export function range(e, day, whole = false) {
  const ok = ms => {
    const dT = deltaT(e.t, cOf(ms)), L = local(e, Q, dT);
    return whole ? L.central && L.total && L.alt > 0 : L.mag > 0 && civilDay(e.t + L.t / 24, dT, QUFU.lon) === day;
  };
  let mid = ok(MS) ? MS : null; for (let ms = 0; mid === null && ms <= 3.4; ms += 0.01) if (ok(ms)) mid = ms;
  if (mid === null) return null;
  const edge = out => { if (ok(out)) return out; let a = mid, b = out; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (ok(m)) a = m; else b = m; } return a; };
  return [edge(0), edge(3.4)];
}
export function overlap(ranges) { // intersection of single intervals
  return ranges.reduce(([a, b], r) => [Math.max(a, r[0]), Math.min(b, r[1])], [-Infinity, Infinity]);
}

// All eclipses Qufu could have seen in the years the chronicle covers (at least 1% of the Sun's width).
export function visible(list, c, y0 = -721, y1 = -480) {
  return find(list, jdnOf(y0, 1, 1) - J2000, jdnOf(y1, 5, 1) - J2000).map(e => atQufu(e, c)).filter(x => x.L.mag >= 0.01).sort((p, q) => p.e.t - q.e.t);
}

// The same check for a solar system with something missing: which of the records given still agree (give
// the 29 that agree in the full one: others may come in by accident), and how far (hours) the eclipse of 17 July 709 BC has slipped and what became of it; null if none falls within ten days.
export const T709 = -988885.9801;
export function score(book, list, c) {
  const which = book.filter(b => b.gz && check({ ...b, gi: ganzhiOf(b.gz) }, list, c).verdict === "match").map(b => b.n);
  const near = list.filter(e => Math.abs(e.t - T709) < 10).sort((a, b) => Math.abs(a.t - T709) - Math.abs(b.t - T709))[0];
  return { hits: which.length, which, slip: near ? (near.t - T709) * 24 : null, e: near ?? null };
}

export function kmBetween(a, b) {
  const r = Math.PI / 180, s = Math.sin(a[0] * r) * Math.sin(b[0] * r) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.cos((a[1] - b[1]) * r);
  return 6371 * Math.acos(Math.max(-1, Math.min(1, s)));
}
// How far the ground where the Sun is covered whole passes from Qufu, km; 0 inside it, null if there is
// none. From the nearest point of the centre line, walk towards Qufu to the edge of the shadow.
export function miss(e, c) {
  const dT = deltaT(e.t, c), r = Math.PI / 180, q = [QUFU.lat, QUFU.lon]; let p = null, d = Infinity;
  if (local(e, Q, dT).central) return 0;
  for (const a of centreLine(e, dT, 0.01)) { const k = kmBetween(a, q); if (k < d) { d = k; p = a; } }
  if (!p) return null;
  const v = ([a, b]) => [Math.cos(a * r) * Math.cos(b * r), Math.cos(a * r) * Math.sin(b * r), Math.sin(a * r)], u = v(q), w = v(p);
  const at = f => { const [x, y, z] = u.map((k, i) => k + (w[i] - k) * f); return [Math.atan2(z, Math.hypot(x, y)) / r, Math.atan2(y, x) / r]; };
  let a = 0, b = 1; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (local(e, site(...at(m)), dT).central) b = m; else a = m; }
  return kmBetween(at(b), q);
}

// How the Sun looks from a place at time t (hours): the Moon's offset in units of the Sun's radius,
// right and up as the eye sees it with the horizon level, and the Moon's radius in the same units.
export function face(e, s, dT, t) {
  const q = lookAt(e, s, dT, t), k = 2 / (q.L1 + q.L2), sd = Math.sin(q.d), cd = Math.cos(q.d), sH = Math.sin(q.H), cH = Math.cos(q.H);
  const p = Math.atan2(sH * s.cf, s.sf * cd - s.cf * sd * cH), E = q.u * k, N = q.v * k; // p: from north to the zenith, through east
  return [-E * Math.cos(p) + N * Math.sin(p), E * Math.sin(p) + N * Math.cos(p), (q.L1 - q.L2) / (q.L1 + q.L2)];
}

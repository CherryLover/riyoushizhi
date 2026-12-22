// Eclipse geometry, calendar and ganzhi. Pure functions, no tables: everything is derived from
// the seven Sun/Moon positions that the engine hands over around each new moon.
// Used by the worker, by the page and by the tests, unchanged.

const TAU = 2 * Math.PI, DEG = Math.PI / 180;
const AU = 149597870.7, RE = 6378.1366, CLIGHT = 299792.458 * 86400 / AU; // km, km, AU/day
const FLAT = 1 / 298.25642;
const RSUN = 696000 / RE;          // Sun's radius in Earth radii
const K1 = 0.272508, K2 = 0.272281; // Moon's radius for the outer and the inner shadow (NASA canon)
export const J2000 = 2451545;
export const SPIN = 1.00273781191135448; // turns of the Earth per UT day

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mod = (a, n) => ((a % n) + n) % n;
export const poly = (p, t) => { let s = 0; for (let i = p.length - 1; i >= 0; i--) s = s * t + p[i]; return s; };
const dpoly = (p, t) => { let s = 0; for (let i = p.length - 1; i > 0; i--) s = s * t + i * p[i]; return s; };

const W7 = [1, -6, 15, -20, 15, -6, 1];

// Shadow axis at time t (days TT from J2000), in the frame of the Earth's own pole.
function shadow(ev, h, t) {
  const at = (off, t) => { // barycentric Lagrange through seven points
    let n0 = 0, n1 = 0, n2 = 0, d = 0;
    for (let i = 0; i < 7; i++) {
      const u = t - (ev[0] + (i - 3) * h);
      const o = 1 + i * 6 + off;
      if (Math.abs(u) < 1e-12) return [ev[o], ev[o + 1], ev[o + 2]];
      const w = W7[i] / u; n0 += w * ev[o]; n1 += w * ev[o + 1]; n2 += w * ev[o + 2]; d += w;
    }
    return [n0 / d, n1 / d, n2 / d];
  };
  const len = a => Math.sqrt(dot(a, a));
  let m = at(0, t), s = at(3, t);
  m = at(0, t - len(m) / CLIGHT); s = at(3, t - len(s) / CLIGHT); // we see both where they were
  const q = AU / RE; m = m.map(v => v * q); s = s.map(v => v * q);
  const g = [s[0] - m[0], s[1] - m[1], s[2] - m[2]], D = len(g), k = g.map(v => v / D);
  const p = [ev[43], ev[44], ev[45]], o = [ev[46], ev[47], ev[48]], o2 = cross(p, o);
  let i = cross(p, k); const il = len(i); i = i.map(v => v / il);
  const j = cross(k, i), z = dot(m, k);
  const s1 = (RSUN + K1) / D, s2 = (RSUN - K2) / D, c1 = Math.sqrt(1 - s1 * s1), c2 = Math.sqrt(1 - s2 * s2);
  return {
    x: dot(m, i), y: dot(m, j), d: Math.asin(dot(k, p)),
    mu: TAU * mod(0.779057273264 + SPIN * t, 1) - Math.atan2(dot(k, o2), dot(k, o)),
    l1: z * s1 / c1 + K1 / c1, l2: z * s2 / c2 - K2 / c2, f1: s1 / c1, f2: s2 / c2,
  };
}

function fit(ts, ys, deg) { // least squares, small and well conditioned (t in units of 4 h)
  const n = deg + 1, A = Array.from({ length: n }, () => new Float64Array(n + 1));
  ts.forEach((t, r) => { let a = 1; for (let i = 0; i < n; i++, a *= t) { let b = a; for (let j = 0; j < n; j++, b *= t) A[i][j] += b; A[i][n] += a * ys[r]; } });
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];
    for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]; }
  }
  return A.map((row, i) => row[n] / row[i] / 4 ** i); // back to hours
}

// Turn one engine event into Besselian elements: polynomials in hours from greatest eclipse.
// Returns null when the shadow misses the Earth altogether.
export function makeEclipse(ev, h) {
  let t = ev[0];
  for (let it = 0; it < 6; it++) { // minimise the distance of the axis from the geocentre
    const e = 0.02, a = shadow(ev, h, t - e), b = shadow(ev, h, t), c = shadow(ev, h, t + e);
    const r = q => q.x * q.x + q.y * q.y, r0 = r(a), r1 = r(b), r2 = r(c);
    const u = e * (r0 - r2) / (2 * (r0 - 2 * r1 + r2));
    t += Math.max(-0.1, Math.min(0.1, u));
    if (Math.abs(u) < 1e-9) break;
  }
  const g = shadow(ev, h, t), gamma = Math.sign(g.y) * Math.hypot(g.x, g.y);
  // The Earth is flattened: what matters is the distance to its rim in the direction of the shadow.
  const an = Math.atan2(g.y, g.x), rim = 1 - FLAT * (Math.sin(an) * Math.cos(g.d)) ** 2;
  if (Math.abs(gamma) > rim + g.l1) return null;
  const ts = [], S = [];
  for (let i = -8; i <= 8; i++) { ts.push(i / 8); S.push(shadow(ev, h, t + i / 8 * 4 / 24)); }
  const mu0 = S[8].mu; S.forEach(s => { s.mu = mu0 + mod(s.mu - mu0 + Math.PI, TAU) - Math.PI; });
  const P = (k, d) => fit(ts, S.map(s => s[k]), d);
  const e = { t, gamma, x: P("x", 4), y: P("y", 4), d: P("d", 2), mu: P("mu", 2), l1: P("l1", 2), l2: P("l2", 2), f1: g.f1, f2: g.f2 };
  // central, and how: size of the inner shadow where the axis touches the ground, and at the limb
  const off = Math.abs(gamma);
  if (off < rim) {
    const near = g.l2 - g.f2 * Math.sqrt(1 - (off / rim) ** 2);
    const half = Math.sqrt(rim * rim - off * off) / Math.hypot(dpoly(e.x, 0), dpoly(e.y, 0)); // the axis touches down and leaves at -half, +half hours
    e.type = near >= 0 ? "A" : Math.max(poly(e.l2, -half), g.l2, poly(e.l2, half)) > 0 ? "H" : "T";
  } else e.type = off < rim + Math.abs(g.l2) ? (g.l2 < 0 ? "T" : "A") : "P";
  return e;
}

// Observer constants; lat, lon in degrees, east positive.
export function site(lat, lon) {
  const f = lat * DEG, u = Math.atan((1 - FLAT) * Math.tan(f));
  return { lat, lon, rs: (1 - FLAT) * Math.sin(u), rc: Math.cos(u), sf: Math.sin(f), cf: Math.cos(f), la: lon * DEG };
}
export const turnOf = dT => dT / 86400 * SPIN * TAU; // radians the Earth lags after dT seconds

function look(e, s, lag, t) {
  const d = poly(e.d, t), H = poly(e.mu, t) - lag + s.la, sd = Math.sin(d), cd = Math.cos(d), sH = Math.sin(H), cH = Math.cos(H);
  const xi = s.rc * sH, eta = s.rs * cd - s.rc * sd * cH, zeta = s.rs * sd + s.rc * cd * cH;
  const u = poly(e.x, t) - xi, v = poly(e.y, t) - eta;
  const L1 = poly(e.l1, t) - zeta * e.f1, L2 = poly(e.l2, t) - zeta * e.f2;
  const m = Math.hypot(u, v), alt = Math.asin(sd * s.sf + cd * s.cf * cH);
  const az = mod(Math.atan2(-cd * sH, sd * s.cf - cd * s.sf * cH), TAU);
  return { u, v, m, L1, L2, alt, az, mag: (L1 - m) / (L1 + L2), rate: [dpoly(e.x, t) - s.rc * cH * dpoly(e.mu, t), dpoly(e.y, t) - s.rc * sd * sH * dpoly(e.mu, t)], H, d };
}
export const lookAt = (e, s, dT, t) => look(e, s, turnOf(dT), t);

const HOR = -0.5667 * DEG; // refraction lifts the Sun by about its own size at the horizon
function crossing(e, s, lag, from, side) { // the sunrise after `from` (side 1) or the sunset before it (-1); null if not within 3.2 hours
  let t = from;
  for (let i = 0; i < 4; i++) {
    const d = poly(e.d, t), c = (Math.sin(HOR) - Math.sin(d) * s.sf) / (Math.cos(d) * s.cf); if (Math.abs(c) >= 1) return null;
    const left = -side * Math.acos(c) - (poly(e.mu, t) - lag + s.la); // how far the Earth still has to turn
    t += (i ? mod(left + Math.PI, TAU) - Math.PI : side > 0 ? mod(left, TAU) : -mod(-left, TAU)) / e.mu[1]; if (Math.abs(t - from) > 3.2) return null;
  }
  return t;
}

// What can be seen from one place. mag is the largest magnitude reached with the Sun up (0 if none).
export function local(e, s, dT) {
  const lag = turnOf(dT);
  let t = 0;
  for (let i = 0; i < 12; i++) {
    const q = look(e, s, lag, t), n2 = q.rate[0] ** 2 + q.rate[1] ** 2, dt = -(q.u * q.rate[0] + q.v * q.rate[1]) / n2;
    t += Math.max(-1, Math.min(1, dt)); if (Math.abs(dt) < 1e-7) break;
  }
  t = Math.max(-4, Math.min(4, t));
  const best = look(e, s, lag, t);
  const out = { t, mag: 0, alt: best.alt / DEG, az: best.az / DEG, full: best.mag, central: false, dur: 0, horizon: "" };
  if (best.mag <= 0) return out;
  if (best.alt >= HOR) { out.mag = best.mag; }
  else { // the Sun is down at the deepest moment; away from it the bite only shrinks, so the best view is right at the horizon
    for (const side of [1, -1]) {
      const a = crossing(e, s, lag, t, side), q = a !== null && look(e, s, lag, a); if (!q || q.mag <= out.mag) continue;
      out.horizon = side > 0 ? "rise" : "set"; out.t = a; out.mag = q.mag; out.alt = q.alt / DEG; out.az = q.az / DEG;
    }
    if (!out.mag) return out;
  }
  const q = look(e, s, lag, out.t);
  if (q.m < Math.abs(q.L2)) {
    out.central = true; out.total = q.L2 < 0;
    const n = Math.hypot(...q.rate), del = Math.abs(q.u * q.rate[1] - q.v * q.rate[0]) / n;
    out.dur = 7200 * Math.sqrt(Math.max(0, q.L2 * q.L2 - del * del)) / n;
  }
  out.peak = t;
  return out;
}
// First and last touch, hours, whether or not the Sun is up: walk away from the middle, then halve.
export function contacts(e, s, dT, L) {
  const lag = turnOf(dT), bitten = t => look(e, s, lag, t).mag > 0;
  return [-0.1, 0.1].map(d => { let a = L.peak, b = a + d; while (bitten(b)) { a = b; b += d; } for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (bitten(m)) a = m; else b = m; } return a; });
}

// Where the shadow axis meets the ground at time t (hours): [lat, lon] in degrees or null.
export function axisPoint(e, dT, t) {
  const x = poly(e.x, t), y = poly(e.y, t), d = poly(e.d, t), sd = Math.sin(d), cd = Math.cos(d);
  // point = (x, y, z) in the shadow frame; rotate to equatorial, squash the polar axis, solve for z
  const q = 1 / (1 - FLAT), a = [x, -y * sd, y * cd * q], b = [0, cd, sd * q]; // (east, meridian, pole)
  const A = b[1] * b[1] + b[2] * b[2], B = a[1] * b[1] + a[2] * b[2], C = dot(a, a) - 1, D = B * B - A * C;
  if (D < 0) return null;
  const z = (-B + Math.sqrt(D)) / A, E = a[0], M = a[1] + z * b[1], Z = (a[2] + z * b[2]) / q;
  const lat = Math.atan2(Z, (1 - FLAT) ** 2 * Math.hypot(E, M)), H = Math.atan2(E, M);
  return [lat / DEG, mod((H - poly(e.mu, t) + turnOf(dT)) / DEG + 180, 360) - 180];
}

// Centre line as [lat, lon, t] triples, from the moment the axis first touches the ground to the moment
// it leaves. The shadow races at both ends, so the points crowd there and lie evenly on the map.
export function centreLine(e, dT, step = 0.02) {
  if (!axisPoint(e, dT, 0)) return []; // hour 0 is when the axis passes closest to the Earth's centre
  const end = d => { let t = 0; for (let i = 0; i < 30; i++, d /= 2) if (axisPoint(e, dT, t + d)) t += d; return t; };
  const a = end(-2), b = end(2), n = Math.max(2, Math.ceil(1.3 * (b - a) / step)), out = [];
  for (let i = 0; i <= n; i++) { const t = i === 0 ? a : i === n ? b : (a + b) / 2 - (b - a) / 2 * Math.cos(Math.PI * i / n); out.push([...axisPoint(e, dT, t), t]); }
  return out;
}

// ---- time and calendar --------------------------------------------------------------
// TT minus UT as the smooth parabola c * T^2, T in centuries from 1820; the page measures c.
export const deltaT = (t, c) => { const T = (t + 65744.5) / 36525; return c * T * T; }; // 1820-01-01 is JD 2385800.5
export const lodRate = c => 2 * c / 36525 * 1000; // ms per century

const GAN = "甲乙丙丁戊己庚辛壬癸", ZHI = "子丑寅卯辰巳午未申酉戌亥";
export const ganzhiIndex = jdn => mod(jdn + 49, 60);
export const ganzhi = i => GAN[mod(i, 10)] + ZHI[mod(i, 12)];
export const ganzhiOf = s => { for (let i = 0; i < 60; i++) if (ganzhi(i) === s) return i; return -1; };

// Day number at a given longitude, day beginning at local midnight.
export const civilDay = (t, dT, lon) => Math.floor(J2000 + t - dT / 86400 + lon / 360 + 0.5);
export const localHour = (t, dT, lon) => 24 * mod(J2000 + t - dT / 86400 + lon / 360 + 0.5, 1);

// Julian Day Number -> calendar date; Julian calendar before 1582-10-15. Astronomical year (0 = 1 BC).
export function calendar(jdn, gregorian = jdn >= 2299161) {
  let a = jdn + 32082, b = 0;
  if (gregorian) { const g = jdn + 32044; b = Math.floor((4 * g + 3) / 146097); a = g - Math.floor(146097 * b / 4); }
  const d = Math.floor((4 * a + 3) / 1461), e = a - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153);
  return { y: 100 * b + d - 4800 + Math.floor(m / 10), m: m + 3 - 12 * Math.floor(m / 10), d: e - Math.floor((153 * m + 2) / 5) + 1 };
}
export function jdnOf(y, m, d, gregorian = false) {
  const a = Math.floor((14 - m) / 12), Y = y + 4800 - a, M = m + 12 * a - 3;
  const j = d + Math.floor((153 * M + 2) / 5) + 365 * Y + Math.floor(Y / 4);
  return gregorian ? j - Math.floor(Y / 100) + Math.floor(Y / 400) - 32045 : j - 32083;
}

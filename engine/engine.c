// 日有食之 — a small solar system.
//
// Eleven point masses, Newton's law, and the four corrections the Moon can feel over
// 2,700 years: general relativity (1PN), the Earth's equatorial bulge, the Moon's own
// figure, and the ocean tides. The Earth's axis is not prescribed: it precesses because
// the Sun and Moon pull on the bulge, and we integrate that torque along with everything
// else.
//
// Units: AU, day (TDB), GM in AU^3/day^2. Axes: ICRF. Origin: solar-system barycentre.
// The Moon is carried relative to the Earth so that its motion keeps full precision.
//
// Integrator: Gauss-Jackson (summed Stormer-Cowell for positions, summed Adams for
// velocities and for the axis), fixed step, with compensated sums.
//
// Only + - * / sqrt are used in the stepping loop, so every IEEE-754 machine gets the
// same bits. Build without contraction (-ffp-contract=off) to keep it that way.

#define NB 11
enum { SUN, MER, VEN, EAR, MAR, JUP, SAT, URA, NEP, PLU, MOO };

#ifdef __wasm__
#define EXPORT __attribute__((visibility("default")))
#else
#define EXPORT
#endif

typedef double f64;
static inline f64 sq(f64 x) { return x * x; }
static inline f64 root(f64 x) { return __builtin_sqrt(x); }

// switches for the "what if" experiments
enum { F_GR = 1, F_BULGE = 2, F_MOONFIG = 4, F_TIDE = 8 };

#define AU_KM 149597870.7
static const f64 C2 = 173.1446326742403 * 173.1446326742403; // c^2, (AU/day)^2
// Radii, J2, C22 and the Moon's moment ratios: constants of JPL DE441 (header.441).
static const f64 RE = 6378.1366 / AU_KM;
static const f64 RM = 1738.0 / AU_KM;
static const f64 J2E = 0.00108262539;
static const f64 J2M = 0.000203214360135, C22M = 2.2380850528171017e-05;
static const f64 HDYN = 0.0032737949;              // (C-A)/C of the Earth
static const f64 OMEGA = 6.300388098984891;        // Earth's spin, rad/day
static const f64 LBET = 0.0006312204073791423, LGAM = 0.00022778898477433167; // (C-A)/B, (B-A)/C of the Moon

// ---- state -------------------------------------------------------------------------
#define NV (NB * 3)
static f64 GM[NB];
static int flags;
static f64 k2dt;                 // Love number times tidal lag, days
static f64 h, tnow;              // step (signed), current time in days from J2000
static f64 x[NV], v[NV];         // slot MOO holds Moon minus Earth
// Everything that turns, written in slowly varying quantities so that a multistep method stays stable:
//   0..2  Earth's pole            3..5  non-rotating origin on the Earth's equator (longitude zero-point)
//   6..8  Moon's pole             9..11 Moon's spin in its own principal axes
//   12    sine of the angle, on the Moon's equator, from the Earth's direction to the Moon's long axis
#define NQ 13
static f64 q[NQ];

// ---- forces ------------------------------------------------------------------------
static inline f64 dot(const f64 *a, const f64 *b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
static inline void cross(const f64 *a, const f64 *b, f64 *c) {
  c[0] = a[1] * b[2] - a[2] * b[1]; c[1] = a[2] * b[0] - a[0] * b[2]; c[2] = a[0] * b[1] - a[1] * b[0];
}

static void force(const f64 *X, const f64 *V, const f64 *Q, f64 *A, f64 *dQ) {
  f64 P[NV], W[NV], pot[NB], inv[NB][NB];
  for (int i = 0; i < NV; i++) { P[i] = X[i]; W[i] = V[i]; A[i] = 0; }
  for (int k = 0; k < 3; k++) { P[MOO * 3 + k] += X[EAR * 3 + k]; W[MOO * 3 + k] += V[EAR * 3 + k]; }
  for (int i = 0; i < NB; i++) pot[i] = 0;

  // Newton
  for (int i = 0; i < NB; i++)
    for (int j = i + 1; j < NB; j++) {
      f64 dx, dy, dz;
      if (i == EAR && j == MOO) { dx = X[MOO * 3]; dy = X[MOO * 3 + 1]; dz = X[MOO * 3 + 2]; }
      else { dx = P[j * 3] - P[i * 3]; dy = P[j * 3 + 1] - P[i * 3 + 1]; dz = P[j * 3 + 2] - P[i * 3 + 2]; }
      f64 r2 = dx * dx + dy * dy + dz * dz, ir = 1.0 / root(r2), ir3 = ir * ir * ir;
      inv[i][j] = inv[j][i] = ir;
      pot[i] += GM[j] * ir; pot[j] += GM[i] * ir;
      f64 a = GM[j] * ir3, b = GM[i] * ir3;
      A[i * 3] += a * dx; A[i * 3 + 1] += a * dy; A[i * 3 + 2] += a * dz;
      A[j * 3] -= b * dx; A[j * 3 + 1] -= b * dy; A[j * 3 + 2] -= b * dz;
    }

  // Einstein-Infeld-Hoffmann, for the pairs that matter: everything with the Sun, Earth with Moon
  if (flags & F_GR) {
    f64 N[NV], v2[NB];
    for (int i = 0; i < NV; i++) N[i] = A[i];
    for (int i = 0; i < NB; i++) v2[i] = dot(W + i * 3, W + i * 3);
    for (int m = 0; m < 2 * (NB - 1) + 2; m++) {
      int i, j; // acceleration of i caused by j
      if (m < NB - 1) { i = m + 1; j = SUN; }
      else if (m < 2 * (NB - 1)) { i = SUN; j = m - (NB - 1) + 1; }
      else if (m == 2 * (NB - 1)) { i = EAR; j = MOO; }
      else { i = MOO; j = EAR; }
      if (GM[j] == 0) continue;
      f64 d[3]; // r_i - r_j
      if (i == EAR && j == MOO) for (int k = 0; k < 3; k++) d[k] = -X[MOO * 3 + k];
      else if (i == MOO && j == EAR) for (int k = 0; k < 3; k++) d[k] = X[MOO * 3 + k];
      else for (int k = 0; k < 3; k++) d[k] = P[i * 3 + k] - P[j * 3 + k];
      const f64 *vi = W + i * 3, *vj = W + j * 3, *aj = N + j * 3;
      f64 ir = inv[i][j], g3 = GM[j] * ir * ir * ir;
      f64 s = -4 * pot[i] - pot[j] + v2[i] + 2 * v2[j] - 4 * dot(vi, vj)
              - 1.5 * sq(dot(d, vj) * ir) - 0.5 * dot(d, aj);
      f64 w = 4 * dot(d, vi) - 3 * dot(d, vj);
      f64 ka = -g3 * s / C2, kb = g3 * w / C2, kc = 3.5 * GM[j] * ir / C2;
      for (int k = 0; k < 3; k++) A[i * 3 + k] += ka * d[k] + kb * (vi[k] - vj[k]) + kc * aj[k];
    }
  }

  // Earth and Moon up close
  const f64 *r = X + MOO * 3, *u = V + MOO * 3;
  f64 ir = inv[EAR][MOO], ir2 = ir * ir, ir4 = ir2 * ir2;
  f64 g[3] = {0, 0, 0}; // extra acceleration of the Moon times GM_moon (action = -reaction)
  if (flags & F_BULGE) {
    f64 s = dot(r, Q) * ir, c = 1.5 * GM[EAR] * GM[MOO] * J2E * RE * RE * ir4;
    f64 a = c * (5 * s * s - 1) * ir, b = -2 * c * s;
    for (int k = 0; k < 3; k++) g[k] += a * r[k] + b * Q[k];
  }
  // The Moon as a rigid body: Earth and Sun twist it, which keeps it facing us with its librations.
  const f64 *lc = Q + 6, *lw = Q + 9;
  f64 la[3], lb[3], y[3];
  {
    f64 e[3], ar[3], br[3], S = Q[12], C = root(1 - S * S);
    for (int k = 0; k < 3; k++) e[k] = -r[k] * ir;
    y[2] = dot(e, lc);
    f64 cb = root(1 - y[2] * y[2]);
    for (int k = 0; k < 3; k++) ar[k] = (e[k] - y[2] * lc[k]) / cb;
    cross(lc, ar, br);
    for (int k = 0; k < 3; k++) { la[k] = C * ar[k] + S * br[k]; lb[k] = C * br[k] - S * ar[k]; }
    y[0] = C * cb; y[1] = -S * cb;
    f64 T = 3 * GM[EAR] * ir * ir * ir, t0 = T * y[1] * y[2], t1 = T * y[2] * y[0], t2 = T * y[0] * y[1];
    f64 is = inv[SUN][MOO], s[3];
    for (int k = 0; k < 3; k++) s[k] = (P[k] - P[MOO * 3 + k]) * is;
    f64 s0 = dot(s, la), s1 = dot(s, lb), s2 = dot(s, lc);
    T = 3 * GM[SUN] * is * is * is; t0 += T * s1 * s2; t1 += T * s2 * s0; t2 += T * s0 * s1;
    f64 ru = dot(r, u) * ir2, turn = 0; // how fast the Earth's direction runs along the Moon's equator
    for (int k = 0; k < 3; k++) {
      dQ[6 + k] = lw[1] * la[k] - lw[0] * lb[k];
      turn += (-(u[k] - ru * r[k]) * ir - y[2] * dQ[6 + k]) * br[k];
    }
    dQ[9] = (LBET - LGAM) / (1 - LBET * LGAM) * (t0 - lw[1] * lw[2]);
    dQ[10] = LBET * (lw[2] * lw[0] - t1);
    dQ[11] = LGAM * (t2 - lw[0] * lw[1]);
    dQ[12] = C * (lw[2] - turn / cb);
  }
  if (flags & F_MOONFIG) {
    f64 c = GM[EAR] * GM[MOO] * RM * RM * ir4;
    for (int k = 0; k < 3; k++) {
      f64 e = -r[k] * ir;
      f64 f = 1.5 * J2M * ((5 * y[2] * y[2] - 1) * e - 2 * y[2] * lc[k])
            + C22M * (6 * (y[0] * la[k] - y[1] * lb[k]) - 15 * (y[0] * y[0] - y[1] * y[1]) * e);
      g[k] -= c * f; // f pushes the Earth; the Moon gets the opposite push
    }
  }
  if (flags & F_TIDE) {
    // Mignard: the bulge raised by the Moon is carried ahead by the Earth's spin and tugs back.
    f64 K = 3 * GM[MOO] * GM[MOO] * RE * RE * RE * RE * RE * ir4 * ir4, rv = 2 * dot(r, u) * ir2, sp[3], om[3];
    for (int k = 0; k < 3; k++) om[k] = OMEGA * Q[k];
    cross(r, om, sp);
    for (int k = 0; k < 3; k++) g[k] -= K * (0.3 * r[k] + k2dt * (rv * r[k] + sp[k] + u[k]));
  }
  if (GM[MOO] > 0)
    for (int k = 0; k < 3; k++) { A[MOO * 3 + k] += g[k] / GM[MOO]; A[EAR * 3 + k] -= g[k] / GM[EAR]; }

  // Torque of Sun and Moon on the bulge turns the axis; relativity adds the geodetic drift.
  f64 dp[3] = {0, 0, 0};
  for (int m = 0; m < 2; m++) {
    f64 d[3], c[3], iq;
    if (m) { for (int k = 0; k < 3; k++) d[k] = r[k]; iq = ir; }
    else { for (int k = 0; k < 3; k++) d[k] = P[k] - P[EAR * 3 + k]; iq = inv[SUN][EAR]; }
    f64 w = 3 * GM[m ? MOO : SUN] * HDYN / OMEGA * iq * iq * iq * iq * iq * dot(d, Q);
    cross(d, Q, c);
    for (int k = 0; k < 3; k++) dp[k] += w * c[k];
  }
  {
    f64 d[3], w[3], l[3], c[3];
    for (int k = 0; k < 3; k++) { d[k] = P[EAR * 3 + k] - P[k]; w[k] = W[EAR * 3 + k] - W[k]; }
    cross(d, w, l);
    f64 s = 1.5 * GM[SUN] / C2 * inv[SUN][EAR] * inv[SUN][EAR] * inv[SUN][EAR];
    cross(l, Q, c);
    for (int k = 0; k < 3; k++) dp[k] += s * c[k];
  }
  f64 c = dot(Q + 3, dp);
  for (int k = 0; k < 3; k++) { dQ[k] = dp[k]; dQ[3 + k] = -c * Q[k]; }

  for (int k = 0; k < 3; k++) A[MOO * 3 + k] -= A[EAR * 3 + k]; // Moon relative to Earth
}

// ---- Gauss-Jackson -----------------------------------------------------------------
#define KMAX 16
static int K = 12;                                      // accelerations remembered
#define KQ 8                                            // and turning rates (lower order: wider stability)
static f64 cPx[KMAX], cCx[KMAX], cPv[KMAX], cCv[KMAX];  // predictor / corrector, ordinate form
static f64 cPq[KMAX], cCq[KMAX];
static f64 Ah[KMAX][NV], Qh[KMAX][NQ];                   // ring of accelerations and axis rates
static int head;
static f64 S1[NV], S2[NV], e1[NV], e2[NV];              // first and second sums with their round-off
static f64 T1[NQ], f1[NQ];
static int evals_per_step = 2;

// new-moon watch, see the end of the file
#define WN 7
#define EVN (1 + WN * 6 + 6)      // time of the middle point, WN x (Moon, Sun), pole, origin
#define EVMAX 512
static f64 ring[WN][13], ev[EVMAX][EVN];
static int rn, evn;
static int cnt_newmoon;

static void coefficients(void) {
  // power series in the backward difference: L = -ln(1-z)/z, then 1/L, 1/L^2, and times 1/(1-z)
  f64 L[KMAX + 2], a[KMAX + 2], b[KMAX + 2], pa[KMAX + 2], pb[KMAX + 2];
  int n = K + 2;
  for (int i = 0; i < n; i++) L[i] = 1.0 / (i + 1);
  for (int i = 0; i < n; i++) { f64 s = i == 0; for (int j = 1; j <= i; j++) s -= L[j] * a[i - j]; a[i] = s; }
  for (int i = 0; i < n; i++) { f64 s = 0; for (int j = 0; j <= i; j++) s += a[j] * a[i - j]; b[i] = s; }
  f64 sa = 0, sb = 0;
  for (int i = 0; i < n; i++) { sa += a[i]; sb += b[i]; pa[i] = sa; pb[i] = sb; }
  for (int m = 0; m < KMAX; m++) cPx[m] = cCx[m] = cPv[m] = cCv[m] = cPq[m] = cCq[m] = 0;
  for (int j = 0; j < K; j++) { // nabla^j f_n = sum_m (-1)^m C(j,m) f_{n-m}
    f64 bin = 1;
    for (int m = 0; m <= j; m++) {
      f64 s = (m & 1) ? -bin : bin;
      cPx[m] += pb[j + 2] * s; cCx[m] += b[j + 2] * s;
      cPv[m] += pa[j + 1] * s; cCv[m] += a[j + 1] * s;
      if (j < KQ) { cPq[m] += pa[j + 1] * s; cCq[m] += a[j + 1] * s; }
      bin = bin * (j - m) / (m + 1);
    }
  }
}

static inline void add(f64 *s, f64 *e, f64 d) { // Kahan
  f64 y = d - *e, t = *s + y;
  *e = (t - *s) - y; *s = t;
}

// Start-up: Gauss-Legendre collocation (8 nodes, order 16), iterated to convergence.
#define GN 8
static f64 gc[GN], gb[GN], gA[GN][GN];
static void gauss(void) {
  static const f64 z[4] = {0.18343464249564980494, 0.52553240991632898582, 0.79666647741362673959, 0.96028985649753623168};
  static const f64 w[4] = {0.36268378337836198297, 0.31370664587788728734, 0.22238103445337447054, 0.10122853629037625915};
  for (int i = 0; i < 4; i++) {
    gc[3 - i] = 0.5 - 0.5 * z[i]; gc[4 + i] = 0.5 + 0.5 * z[i];
    gb[3 - i] = gb[4 + i] = 0.5 * w[i];
  }
  for (int i = 0; i < GN; i++) for (int j = 0; j < GN; j++) {
    f64 s = 0; // integral of the j-th Lagrange polynomial over [0, c_i], by the same quadrature
    for (int m = 0; m < GN; m++) {
      f64 t = gc[i] * gc[m], l = 1;
      for (int n = 0; n < GN; n++) if (n != j) l *= (t - gc[n]) / (gc[j] - gc[n]);
      s += gb[m] * l;
    }
    gA[i][j] = gc[i] * s;
  }
}
static void collocate(f64 dt) {
  static f64 a[GN][NV], d[GN][NQ], vv[GN][NV];
  for (int i = 0; i < GN; i++) force(x, v, q, a[i], d[i]);
  for (int it = 0; it < 14; it++) {
    for (int i = 0; i < GN; i++) for (int n = 0; n < NV; n++) {
      f64 s = 0; for (int j = 0; j < GN; j++) s += gA[i][j] * a[j][n];
      vv[i][n] = v[n] + dt * s;
    }
    for (int i = 0; i < GN; i++) {
      f64 X[NV], Q[NQ];
      for (int n = 0; n < NV; n++) { f64 s = 0; for (int j = 0; j < GN; j++) s += gA[i][j] * (vv[j][n] - v[n]); X[n] = x[n] + dt * (gc[i] * v[n] + s); }
      for (int n = 0; n < NQ; n++) { f64 s = 0; for (int j = 0; j < GN; j++) s += gA[i][j] * d[j][n]; Q[n] = q[n] + dt * s; }
      force(X, vv[i], Q, a[i], d[i]);
    }
  }
  for (int n = 0; n < NV; n++) {
    f64 s = 0, p = 0;
    for (int j = 0; j < GN; j++) { s += gb[j] * a[j][n]; p += gb[j] * (vv[j][n] - v[n]); }
    x[n] += dt * (v[n] + p); v[n] += dt * s;
  }
  for (int n = 0; n < NQ; n++) { f64 s = 0; for (int j = 0; j < GN; j++) s += gb[j] * d[j][n]; q[n] += dt * s; }
}

EXPORT f64 *ptr_gm(void) { return GM; }
EXPORT f64 *ptr_x(void) { return x; }
EXPORT f64 *ptr_v(void) { return v; }
EXPORT f64 *ptr_q(void) { return q; }
EXPORT f64 time_now(void) { return tnow; }

// Set x, v (Moon absolute), q and GM through the pointers first.
EXPORT void begin(f64 step, int fl, f64 lag, int order, int evals) {
  h = step; flags = fl; k2dt = lag; K = order; evals_per_step = evals; tnow = 0; rn = evn = cnt_newmoon = 0;
  for (int k = 0; k < 3; k++) { x[MOO * 3 + k] -= x[EAR * 3 + k]; v[MOO * 3 + k] -= v[EAR * 3 + k]; }
  coefficients(); gauss();
  f64 x0[NV], v0[NV], q0[NQ];
  for (int n = 0; n < NV; n++) { x0[n] = x[n]; v0[n] = v[n]; }
  for (int n = 0; n < NQ; n++) q0[n] = q[n];
  // history lies on the other side of t = 0
  force(x, v, q, Ah[0], Qh[0]);
  for (int m = 1; m < K; m++) {
    for (int s = 0; s < 2; s++) collocate(-h / 2);
    force(x, v, q, Ah[m], Qh[m]);
  }
  for (int n = 0; n < NV; n++) { x[n] = x0[n]; v[n] = v0[n]; }
  for (int n = 0; n < NQ; n++) q[n] = q0[n];
  head = 0; // Ah[(head+m)%K] is m steps back
  for (int n = 0; n < NV; n++) { // choose the sums so the correctors reproduce x0, v0 at t = 0
    f64 sv = 0, sx = 0;
    for (int m = 0; m < K; m++) { sv += cCv[m] * Ah[m][n]; sx += cCx[m] * Ah[m][n]; }
    S1[n] = v[n] / h - sv; e1[n] = 0;
    S2[n] = x[n] / (h * h) - sx + S1[n]; e2[n] = 0; // corrector: S2 - S1 + ...
  }
  for (int n = 0; n < NQ; n++) { f64 s = 0; for (int m = 0; m < K; m++) s += cCq[m] * Qh[m][n]; T1[n] = q[n] / h - s; f1[n] = 0; }
}

static void step(void) {
  f64 px[NV], pv[NV], pq[NQ], a[NV], d[NQ];
  int H = head;
  for (int n = 0; n < NV; n++) { px[n] = 0; pv[n] = 0; }
  for (int n = 0; n < NQ; n++) pq[n] = 0;
  for (int m = K - 1; m >= 0; m--) {
    int i = H + m; if (i >= K) i -= K;
    const f64 *y = Ah[i], *z = Qh[i]; f64 a1 = cPx[m], b1 = cPv[m];
    for (int n = 0; n < NV; n++) { px[n] += a1 * y[n]; pv[n] += b1 * y[n]; }
    if (m < KQ) for (int n = 0; n < NQ; n++) pq[n] += cPq[m] * z[n];
  }
  for (int n = 0; n < NV; n++) { px[n] = h * h * (px[n] + S2[n]); pv[n] = h * (pv[n] + S1[n]); }
  for (int n = 0; n < NQ; n++) pq[n] = h * (pq[n] + T1[n]);
  force(px, pv, pq, a, d);
  for (int it = 1; ; it++) {
    // corrector with a at the new point
    f64 cx[NV], cv[NV], cq[NQ];
    for (int n = 0; n < NV; n++) { cx[n] = cCx[0] * a[n]; cv[n] = cCv[0] * a[n]; }
    for (int n = 0; n < NQ; n++) cq[n] = cCq[0] * d[n];
    for (int m = K - 1; m >= 1; m--) {
      int i = H + m - 1; if (i >= K) i -= K;
      const f64 *y = Ah[i], *z = Qh[i]; f64 a1 = cCx[m], b1 = cCv[m];
      for (int n = 0; n < NV; n++) { cx[n] += a1 * y[n]; cv[n] += b1 * y[n]; }
      if (m < KQ) for (int n = 0; n < NQ; n++) cq[n] += cCq[m] * z[n];
    }
    // S1' = S1 + a, S2' = S2 + S1', x = h^2 (S2' - S1' + ...) = h^2 (S2 + ...)
    for (int n = 0; n < NV; n++) { px[n] = h * h * (cx[n] + S2[n]); pv[n] = h * (cv[n] + (S1[n] + a[n])); }
    for (int n = 0; n < NQ; n++) pq[n] = h * (cq[n] + (T1[n] + d[n]));
    if (it >= evals_per_step) break;
    force(px, pv, pq, a, d);
  }
  head = H == 0 ? K - 1 : H - 1;
  for (int n = 0; n < NV; n++) { Ah[head][n] = a[n]; add(&S1[n], &e1[n], a[n]); add(&S2[n], &e2[n], S1[n]); x[n] = px[n]; v[n] = pv[n]; }
  for (int n = 0; n < NQ; n++) { Qh[head][n] = d[n]; add(&T1[n], &f1[n], d[n]); q[n] = pq[n]; }
  tnow += h;
}

// ---- new-moon watch ----------------------------------------------------------------
// Keep the last WN geocentric positions. When the Sun-Moon angle passes a minimum small enough
// for a solar eclipse, hand over the WN positions around it; seven points 0.2 day apart fix the
// path to a few metres, so everything about the eclipse can be worked out afterwards.

static void watch(void) {
  f64 *w = ring[rn % WN];
  for (int k = 0; k < 3; k++) { w[k] = x[MOO * 3 + k]; w[3 + k] = x[k] - x[EAR * 3 + k]; w[6 + k] = q[k]; w[9 + k] = q[3 + k]; }
  w[12] = tnow; rn++;
  if (rn < WN) return;
#define AT(i) ring[(rn - WN + (i)) % WN]
  f64 c[3];
  for (int i = 0; i < 3; i++) { const f64 *y = AT(WN / 2 - 1 + i); c[i] = dot(y, y + 3) / root(dot(y, y) * dot(y + 3, y + 3)); }
  if (c[1] < 0 || c[1] < c[0] || c[1] <= c[2]) return;
  cnt_newmoon++;
  if (c[1] < 0.99915 || evn >= EVMAX) return; // more than 2.36 degrees at the nearest step: no eclipse
  f64 *o = ev[evn++];
  *o++ = AT(WN / 2)[12];
  for (int i = 0; i < WN; i++) for (int k = 0; k < 6; k++) *o++ = AT(i)[k];
  for (int k = 0; k < 6; k++) *o++ = AT(WN / 2)[6 + k];
}

EXPORT f64 *ptr_events(void) { return ev[0]; }
EXPORT int event_size(void) { return EVN; }
EXPORT int new_moons(void) { return cnt_newmoon; }

// Advance n steps; returns how many eclipse candidates were written since the last call.
EXPORT int advance(int n) {
  evn = 0;
  for (int i = 0; i < n; i++) { step(); watch(); }
  return evn;
}

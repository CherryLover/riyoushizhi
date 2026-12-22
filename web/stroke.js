// A central eclipse as one brush stroke on a flat world map: a ribbon along the centre line,
// roughly as wide as the shadow (times `width`). v holds x (degrees, unwrapped), y (latitude), side (-1 or 1).
import { centreLine, poly } from "./eclipse.js";

export function stroke(e, dT, width = 1, step = 0.06) {
  const L = centreLine(e, dT, step), n = L.length; if (n < 3) return null;
  const half = width * Math.max(0.28, Math.min(1.2, Math.abs(poly(e.l2, 0)) * 57.3 * 1.15)), v = new Float32Array(n * 6), X = [];
  let off = 0, lo = 1e9, hi = -1e9;
  for (let i = 0; i < n; i++) {
    if (i) { const d = L[i][1] - L[i - 1][1]; if (d > 180) off -= 360; else if (d < -180) off += 360; }
    X.push(L[i][1] + off); lo = Math.min(lo, X[i]); hi = Math.max(hi, X[i]);
  }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), cl = Math.max(0.06, Math.cos(L[i][0] * Math.PI / 180));
    const dx = (X[b] - X[a]) * cl, dy = L[b][0] - L[a][0], q = Math.hypot(dx, dy) || 1, taper = Math.min(1, 0.35 + 4 * Math.min(i, n - 1 - i) / n);
    const ox = -dy / q * half * taper / cl, oy = dx / q * half * taper;
    v.set([X[i] + ox, L[i][0] + oy, 1, X[i] - ox, L[i][0] - oy, -1], i * 6);
  }
  return { v, lo, hi, total: e.type !== "A" };
}

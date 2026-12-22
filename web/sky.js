// What an eye at one place saw: the bitten Sun, the colour of the sky, the wall of Lu below.
// sunPath: what is left of the Sun as an SVG path. (x, y) is the Moon's offset and k its radius,
// all in units of the Sun's radius, y up.
export function sunPath(x, y, k, R = 1, cx = 0, cy = 0) {
  const d = Math.hypot(x, y), P = (a, r, ox, oy) => `${(cx + R * (ox + r * Math.cos(a))).toFixed(2)} ${(cy - R * (oy + r * Math.sin(a))).toFixed(2)}`;
  const disc = (r, ox, oy, sweep) => `M${P(0, r, ox, oy)}A${R * r} ${R * r} 0 1 ${sweep} ${P(Math.PI, r, ox, oy)}A${R * r} ${R * r} 0 1 ${sweep} ${P(0, r, ox, oy)}Z`;
  if (d >= 1 + k - 1e-3) return disc(1, 0, 0, 0); // at the very touch the two arcs would share one point and vanish
  if (d <= k - 1) return "";
  if (d <= 1 - k) return disc(1, 0, 0, 0) + disc(k, x, y, 1);
  const th = Math.atan2(y, x), a = Math.acos((1 + d * d - k * k) / (2 * d)), b = Math.acos((d * d + k * k - 1) / (2 * d * k));
  return `M${P(th + a, 1, 0, 0)}A${R} ${R} 0 ${a < Math.PI / 2 ? 1 : 0} 0 ${P(th - a, 1, 0, 0)}` // the untouched rim, the long way round
    + `A${R * k} ${R * k} 0 ${b > Math.PI / 2 ? 1 : 0} 1 ${P(th + a, 1, 0, 0)}Z`;                   // back along the Moon's edge
}
// Share of the Sun's disc that is covered.
export function covered(x, y, k) {
  const d = Math.hypot(x, y); if (d >= 1 + k) return 0; if (d <= Math.abs(k - 1)) return Math.min(1, k * k);
  const a = Math.acos((1 + d * d - k * k) / (2 * d)), b = Math.acos((d * d + k * k - 1) / (2 * d * k));
  return (a - Math.sin(2 * a) / 2 + k * k * (b - Math.sin(2 * b) / 2)) / Math.PI;
}
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = c => `rgb(${c.join()})`;
const DAY = [197, 48, 29], LOW = [168, 38, 24], NIGHT = [16, 11, 11], GLOW = [150, 40, 24], SUN = [255, 243, 234], INK = "#17100f";

// sun: {x, y, k} from audit.face, alt in degrees, u from 0 (first bite) to 1 (last)
export function drawSky(cv, { x, y, k, alt, u }) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const c = covered(x, y, k), total = Math.hypot(x, y) <= k - 1, dark = total ? 1 : Math.pow(c, 3.2) * 0.72, low = Math.max(0, 1 - Math.max(0, alt) / 25);
  const top = mix(mix(DAY, LOW, low), NIGHT, dark), ground = H * 0.9, R = Math.min(W, H) * 0.13;
  g.fillStyle = css(top); g.fillRect(0, 0, W, H);
  if (dark > 0.02) { // in totality the horizon still glows all the way round
    const s = g.createLinearGradient(0, ground - H * 0.34, 0, ground); s.addColorStop(0, `rgba(${GLOW},0)`); s.addColorStop(1, `rgba(${GLOW},${0.9 * dark})`); g.fillStyle = s; g.fillRect(0, ground - H * 0.34, W, H * 0.34);
    if (total) for (const [a, b, r] of [[.12, .14, 1.4], [.23, .42, .9], [.34, .1, 1], [.72, .2, 1.7], [.86, .36, 1], [.8, .08, .9], [.6, .5, .8], [.08, .5, 1]]) { g.fillStyle = "rgba(255,243,234,.85)"; g.beginPath(); g.arc(a * W, b * H, r, 0, 7); g.fill(); }
  }
  // height above the wall by altitude, left to right with the hours; refraction lifts the Sun at the horizon
  const seen = alt + 0.567, sx = W * (0.3 + 0.4 * u), sy = seen < 0.27 ? ground - R * seen / 0.27 : ground - R - (seen - 0.27) / 90 * (ground - 2.6 * R);
  if (total) {
    const s = g.createRadialGradient(sx, sy, R * 0.95, sx, sy, R * 2.6); s.addColorStop(0, "rgba(255,243,234,.95)"); s.addColorStop(.12, "rgba(255,232,218,.5)"); s.addColorStop(.45, "rgba(255,214,196,.13)"); s.addColorStop(1, "rgba(255,214,196,0)");
    g.fillStyle = s; g.beginPath(); g.arc(sx, sy, R * 2.6, 0, 7); g.fill(); g.fillStyle = "#0b0707"; g.beginPath(); g.arc(sx, sy, R, 0, 7); g.fill();
  } else { g.fillStyle = css(mix(SUN, [255, 214, 190], low)); g.fill(new Path2D(sunPath(x, y, k, R, sx, sy)), "evenodd"); }
  wall(g, W, H, ground);
}
function wall(g, W, H, y) { // rammed-earth wall and a gate tower, as a cut-out
  g.fillStyle = INK; g.fillRect(0, y, W, H - y);
  const s = Math.min(W, H * 1.25) / 480, x = W * 0.8, top = y + 26 * s;
  g.beginPath(); g.moveTo(0, y + 14 * s); g.lineTo(0, y); g.lineTo(W, y); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  const b = (a, h, w) => { g.beginPath(); g.moveTo(x - a * s, y); g.lineTo(x - (a - 7) * s, y - h * s); g.lineTo(x + (a - 7) * s, y - h * s); g.lineTo(x + a * s, y); g.fill(); };
  b(74, 22);
  const roof = (yy, w, h, lift) => { g.beginPath(); g.moveTo(x - w * s, yy); g.quadraticCurveTo(x - w * .62 * s, yy - lift * s, x - w * .5 * s, yy - h * s); g.lineTo(x + w * .5 * s, yy - h * s); g.quadraticCurveTo(x + w * .62 * s, yy - lift * s, x + w * s, yy); g.closePath(); g.fill(); };
  const p = (yy, h, w, n) => { for (let i = 0; i < n; i++) g.fillRect(x - w * s + i * (2 * w * s - 4 * s) / (n - 1), yy - h * s, 4 * s, h * s); };
  p(y - 22 * s, 17, 48, 6); roof(y - 39 * s, 66, 14, 5); g.fillRect(x - 33 * s, y - 60 * s, 66 * s, 8 * s); p(y - 53 * s, 14, 31, 4); roof(y - 66 * s, 47, 15, 5);
  g.fillRect(x - 25 * s, y - 84 * s, 50 * s, 4 * s);
}

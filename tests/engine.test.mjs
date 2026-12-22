// The integration against JPL's own answer (bits-*.test.mjs check that it is the same everywhere).
import test from "node:test"; import assert from "node:assert/strict";
import { engine } from "../tools/run.mjs"; import { J } from "./helpers.mjs";

const AS = 206264.806, ECL = [0, -Math.sin(23.4392911 / 57.29577951308232), Math.cos(23.4392911 / 57.29577951308232)];
const unit = a => { const n = Math.hypot(...a); return a.map(v => v / n); }, dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const along = (a, b) => { const A = unit(a), B = unit(b), e = unit(cross(ECL, B)); return dot(A.map((v, i) => v - B[i]), e) * AS; }; // difference in longitude, arc seconds

for (const [name, h, want] of [["past", -0.2, c => c < 0], ["future", 0.2, c => c > 0]])
  test(`Moon and Sun against DE441, ${name}`, async () => {
    const g = await engine({ h }); let done = 0;
    for (const r of J("data/de441_check.json").filter(r => want(r.cy)).sort((a, b) => Math.abs(a.cy) - Math.abs(b.cy))) {
      const n = Math.round(r.cy * 36525 / h); g.E.advance(n - done); done = n;
      const moon = along([...g.x.slice(30, 33)], r.moon), sun = along([0, 1, 2].map(i => g.x[i] - g.x[9 + i]), r.sun), T = Math.abs(r.cy);
      console.log(`${r.cy} centuries: Moon ${moon.toFixed(3)}", Sun ${sun.toFixed(3)}"`);
      assert.ok(Math.abs(moon) < 0.05 + 0.09 * T * T, `Moon off by ${moon}" at ${r.cy}`); assert.ok(Math.abs(sun) < 0.1 + 0.001 * T * T, `Sun off by ${sun}" at ${r.cy}`);
    }
  });

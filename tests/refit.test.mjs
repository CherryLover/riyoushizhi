// "调过起点": with the adjusted starts of data/refit.json the last 300 years come out right again, and
// 2,700 years ago Jupiter's absence hardly shows while the tide's still does.
import test from "node:test"; import assert from "node:assert/strict"; import { J } from "./helpers.mjs"; import { CASES } from "../web/cases.js";
import { eclipses } from "../tools/run.mjs"; import { sky, rms, optOf, hits } from "../tools/make_refit.mjs";
const R = J("data/refit.json");

test("a better start for a solar system without Jupiter, and for a Moon without tides", async () => {
  const full = await sky({});
  const lon = a => Math.atan2(a[1] * 0.91748 + a[2] * 0.39778, a[0]), bare = await sky(optOf(CASES.find(k => k.key === "jupiter"))), slip = lon(bare.slice(-6)) - lon(full.slice(-6)); // the Sun after 300 years, no new start
  const minutes = Math.abs(slip) / (2 * Math.PI) * 365.2564 * 1440 / 300; console.log(`without Jupiter a year is ${minutes.toFixed(1)} minutes shorter`); assert.ok(minutes > 11 && minutes < 12 && Math.round(minutes * 2709 / 1440 / 7) === 3, "将近十二分钟，三个星期");
  for (const key of ["jupiter", "tide"]) {
    const opt = { ...optOf(CASES.find(k => k.key === key)), shift: R[key].shift }, now = await sky(opt), off = rms(full.map((v, i) => v - now[i]));
    assert.deepEqual(off, R[key].after); for (const v of off) assert.ok(v < 30, `${key}: ${off} arc seconds from the full model`);
    const s = hits(await eclipses(-365.25 * 2723, opt)); console.log(key, off, s.hits, s.slip); assert.equal(s.hits, R[key].hits);
  }
});

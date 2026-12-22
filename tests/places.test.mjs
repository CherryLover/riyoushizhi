// What single places see: Swiss Ephemeris as the outside opinion (tools/make_swiss_check.py), and clocks on the wall.
import test from "node:test"; import assert from "node:assert/strict";
import { run, J, YEARS } from "./helpers.mjs"; import * as K from "../web/eclipse.js";

test("local eclipses agree with Swiss Ephemeris, 722 BC to AD 2100", async () => {
  const [back, on] = await Promise.all([run({ days: -YEARS * 2723 }), run({ days: YEARS * 101 })]), all = [...back.list, ...on.list];
  const worst = { old: { peak: 0, edge: 0, mag: 0, total: 0, n: 0 }, new: { peak: 0, edge: 0, mag: 0, total: 0, n: 0 } };
  for (const r of J("data/swiss_check.json")) {
    const e = all.find(e => Math.abs(e.t - r.t) < 0.5), s = K.site(r.lat, r.lon), L = K.local(e, s, r.dT), [t1, t4] = K.contacts(e, s, r.dT, L), w = worst[r.t < -36526 ? "old" : "new"], off = (e.t - r.t) * 24; // their times count from our listed instant
    if (r.mag < 0.05) { assert.ok(L.mag > 0); continue; } // a mere graze: seconds in the Moon's place move the touch by minutes
    w.n++; w.peak = Math.max(w.peak, Math.abs(L.t + off - r.peak) * 3600); w.edge = Math.max(w.edge, Math.abs(t1 + off - r.first) * 3600, Math.abs(t4 + off - r.last) * 3600); w.mag = Math.max(w.mag, Math.abs(L.mag - r.mag));
    if (r.total) { assert.ok(L.central, `${r.place} ${r.t} should be central`); w.total = Math.max(w.total, Math.abs(L.dur - r.total)); }
  }
  for (const k of ["old", "new"]) console.log(k, `${worst[k].n} cases, largest differences: middle ${worst[k].peak.toFixed(0)} s, first and last touch ${worst[k].edge.toFixed(0)} s, magnitude ${worst[k].mag.toFixed(4)}, length of totality ${worst[k].total.toFixed(1)} s`);
  assert.ok(worst.new.n > 400 && worst.new.peak < 30 && worst.new.edge < 20 && worst.new.mag < 0.002 && worst.new.total < 6);
  // 2,600 years back the Moon of this older theory runs about 150 s ahead of ours: it was fitted with another tidal braking.
  // NASA's list is 32 s away on one side, JPL DE441 up to 120 s on the other. 150 s is worth 0.013 ms per century on the page.
  assert.ok(worst.old.n > 50 && worst.old.peak < 220 && worst.old.edge < 230 && worst.old.mag < 0.01 && worst.old.total < 6);
});

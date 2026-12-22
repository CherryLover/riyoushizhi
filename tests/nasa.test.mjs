// Every solar eclipse from 724 BC to AD 3000 against NASA's Five Millennium Catalog.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "fs";
import { run, YEARS } from "./helpers.mjs"; import * as K from "../web/eclipse.js";

const rows = fs.readFileSync(new URL("../data/nasa.csv", import.meta.url), "utf8").trim().split("\n").slice(1).map(l => {
  const [y, m, d, clock, type, gamma] = l.split(","), [H, M, S] = clock.split(":").map(Number), greg = +y > 1582 || (+y === 1582 && +m > 10);
  return { y: +y, m: +m, d: +d, t: K.jdnOf(+y, +m, +d, greg) - 0.5 + (H + M / 60 + S / 3600) / 24 - K.J2000, type, gamma: +gamma };
});

test("no eclipse missing, none invented, times and geometry agree", async () => {
  const [back, on] = await Promise.all([run({ days: -YEARS * 2723 }), run({ days: YEARS * 1001 })]);
  const mine = [...back.list, ...on.list].sort((a, b) => a.t - b.t), lo = mine[0].t - 1, hi = mine.at(-1).t + 1;
  const canon = rows.filter(r => r.t > lo && r.t < hi).sort((a, b) => a.t - b.t), used = new Set(); let i = 0, dt = 0, dg = 0; const missing = [], kinds = [];
  for (const r of canon) {
    while (mine[i].t < r.t - 1) i++;
    const e = Math.abs(mine[i].t - r.t) < 1 ? mine[i] : null; if (!e) { missing.push(r); continue; }
    used.add(e); dt = Math.max(dt, Math.abs(e.t - r.t) * 86400); dg = Math.max(dg, Math.abs(e.gamma - r.gamma)); if (e.type !== r.type) kinds.push(`${r.y}-${r.m}-${r.d} NASA ${r.type}, here ${e.type}, gamma ${r.gamma}`);
  }
  const extra = mine.filter(e => !used.has(e));
  console.log(`${canon.length} in the canon, ${mine.length} here; largest time difference ${dt.toFixed(1)} s, largest gamma difference ${dg.toFixed(4)}`);
  console.log("only here:", extra.map(e => { const c = K.calendar(Math.round(K.J2000 + e.t)); return `${c.y}-${c.m}-${c.d} gamma ${e.gamma.toFixed(4)}`; }).join("; ")); console.log("other type:", kinds.join("; "));
  assert.equal(canon.length, 8869); assert.equal(missing.length, 0); assert.equal(extra.length, 1); assert.ok(Math.abs(extra[0].gamma) > 1.565);
  assert.ok(dt < 33, `time difference ${dt}`); assert.ok(dg < 0.0006, `gamma difference ${dg}`); assert.ok(kinds.length <= 3, kinds.join("; "));
});

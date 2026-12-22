// Runs the engine once and writes web/book.js: the records together with the results we expect.
// The page shows these at load and checks them against what the visitor's machine computes.
import fs from "fs"; import { simulate } from "../web/sim.js"; import { RECORDS } from "../data/chunqiu.mjs";
import * as K from "../web/eclipse.js"; import * as A from "../web/audit.js"; import { stroke } from "../web/stroke.js"; import { known } from "../web/rotation.js";
const all = await new Promise((ok, no) => { const a = []; simulate({ days: -365.25 * 2723 }, m => { a.push(...m.eclipses); if (m.end) ok(Object.assign(a, { moon: m.moon, steps: m.steps, moons: m.moons })); }).catch(no); });
const c = A.cOf(A.MS), r = (x, n) => +x.toFixed(n);
const book = RECORDS.map(([n, duke, y, bc, text, gz, note]) => {
  const rec = { n, duke, y, bc, text, gz, gi: gz ? K.ganzhiOf(gz) : -1, note }, q = A.check(rec, all, c), h = q.hit;
  const out = { n, duke, y, bc, text, gz, note, verdict: q.verdict };
  if (h) {
    out.day = [h.date.y, h.date.m, h.date.d]; out.on = h.gz; out.type = h.e.type; out.mag = r(h.L.mag, 2);
    if (h.L.mag > 0) { out.hour = r(h.hour, 3); out.alt = r(h.L.alt, 0); if (h.L.horizon) out.horizon = h.L.horizon; if (h.L.central) out.dur = Math.round(h.L.dur); out.face = A.face(h.e, A.Q, h.dT, h.L.t).map(v => r(v, 3)); }
    if (["match", "restored", "offday"].includes(q.verdict)) out.range = A.range(h.e, h.day).map(v => r(v, 3));
    if (/既/.test(text)) out.whole = (A.range(h.e, h.day, true) || []).map(v => r(v, 3));
  }
  return out;
});
const res = RECORDS.map(([n, , , bc, , gz]) => A.check({ n, bc, gz, gi: gz ? K.ganzhiOf(gz) : -1 }, all, c)), luck = A.luck(res), seen = A.visible(all, c);
const written = new Set(res.filter(x => x.hit && x.verdict !== "elsewhere").map(x => x.hit.e)), e709 = res[1].hit.e;
const missed = seen.map(s => ({ day: [s.date.y, s.date.m, s.date.d], mag: r(s.L.mag, 2), face: A.face(s.e, A.Q, s.dT, s.L.t).map(v => r(v, 3)), n: written.has(s.e) ? res.find(x => x.hit?.e === s.e).rec.n : 0 }));
const facts = {
  eclipses: all.length, steps: all.steps, strokes: all.filter(e => stroke(e, known(e.t))).length, moon: all.moon,
  tally: Object.fromEntries(["match", "restored", "offday", "elsewhere", "none"].map(k => [k, book.filter(b => b.verdict === k).length])),
  tosses: Math.round(-Math.log2(luck.p)), seen: seen.length, written: written.size,
  whole: book[1].whole, sight: A.overlap(book.filter(b => b.range).map(b => b.range)).map(v => r(v, 3)),
  without: JSON.parse(fs.readFileSync(new URL("../data/without.json", import.meta.url))), miss0: Math.round(A.miss(e709, 0) / 100) * 100, lag709: Math.round(K.deltaT(e709.t, c)),
};
const line = o => "  " + JSON.stringify(o);
fs.writeFileSync(new URL("../web/book.js", import.meta.url), `// Written by tools/make_book.mjs from data/chunqiu.mjs and one run of the engine.
// day, on (ganzhi), hour (Qufu local time), alt, mag, face (how the Sun looked) and range (ms per
// century for which Qufu sees it) are the expected results; the page recomputes and compares them.
export const BOOK = [\n${book.map(line).join(",\n")}\n];
// every eclipse Qufu could see in those years; n is the record that mentions it, 0 if none does
export const SEEN = [\n${missed.map(line).join(",\n")}\n];
export const FACTS = ${JSON.stringify(facts, null, 1).replace(/\[\s+([^\]{}]*?)\s+\]/g, (_, a) => `[${a.replace(/\s+/g, " ")}]`)};\n`);
console.log({ ...facts, without: undefined }); console.log("total at Qufu:", seen.filter(s => s.L.central && s.L.total).map(s => s.date.y + " " + s.L.dur.toFixed(0) + "s").join(", "));

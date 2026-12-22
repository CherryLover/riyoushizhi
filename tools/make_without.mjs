// What if something were missing from the solar system? One full run per line, results to data/without.json.
// The tide has two halves: it pushes the Moon and it slows the Earth. The case "tide" takes away the first;
// "both" counts the hits when the day never grew longer either. Only the records that agree in the full
// solar system are counted; "which" lists those that are left.
import { Worker, isMainThread, parentPort, workerData } from "worker_threads"; import fs from "fs"; import os from "os";
import { simulate } from "../web/sim.js"; import { RECORDS } from "../data/chunqiu.mjs"; import * as A from "../web/audit.js";
import { CASES } from "../web/cases.js";
const book = RECORDS.map(([n, , , bc, , gz]) => ({ n, bc, gz }));
if (!isMainThread) {
  const all = [], k = CASES[workerData], T = -365.25 * 2723;
  simulate({ days: T, drop: k.drop, flags: k.flags, after: 365.25 * 2470 }, m => { all.push(...m.eclipses); if (m.end) parentPort.postMessage({ key: k.key, ...A.score(book, all, A.cOf(A.MS)), both: k.key === "tide" ? A.score(book, all, 0).which : undefined, found: all.length }); });
} else {
  const out = {}, todo = CASES.map((_, i) => i), lanes = Math.max(1, Math.min(4, os.availableParallelism() - 1));
  const short = e => e && JSON.parse(JSON.stringify(e, (k, v) => typeof v === "number" ? +v.toPrecision(9) : v)); // the eclipse itself, to draw its path
  await Promise.all(Array.from({ length: lanes }, async () => { while (todo.length) { const i = todo.shift(); await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: i }); w.on("message", m => { out[m.key] = { which: m.which, slip: m.slip === null ? null : +m.slip.toFixed(4), both: m.both, e: short(m.e) }; }); w.on("error", no); w.on("exit", ok); }); } }));
  const real = out.none.which, left = w => w?.filter(n => real.includes(n)), count = m => ({ hits: left(m.which).length, which: left(m.which), slip: m.slip, both: left(m.both)?.length, e: m.e });
  for (const k of CASES) { const m = count(out[k.key]); console.log(k.key, m.hits, m.slip, m.both ?? "", out[k.key].which.filter(n => !real.includes(n)).map(n => `(record ${n} comes in)`).join("")); }
  fs.writeFileSync(new URL("../data/without.json", import.meta.url), JSON.stringify(Object.fromEntries(CASES.map(k => [k.key, count(out[k.key])])), null, 1).replace(/\[\s+([^\]]*?)\s+\]/g, (_, a) => `[${a.replace(/\s+/g, " ")}]`) + "\n");
}

// What if something were missing from the solar system? One full run per line, results to data/without.json.
import { Worker, isMainThread, parentPort, workerData } from "worker_threads"; import fs from "fs";
import { simulate } from "../web/sim.js"; import { RECORDS } from "../data/chunqiu.mjs"; import * as A from "../web/audit.js";
import { CASES } from "../web/cases.js";
const book = RECORDS.map(([n, , , bc, , gz]) => ({ n, bc, gz }));
if (!isMainThread) {
  const all = [], k = CASES[workerData], T = -365.25 * 2723;
  simulate({ days: T, drop: k.drop, flags: k.flags, after: 365.25 * 2470 }, m => { all.push(...m.eclipses); if (m.end) parentPort.postMessage({ key: k.key, ...A.score(book, all, A.cOf(A.MS)), found: all.length }); });
} else {
  const out = {}, todo = CASES.map((_, i) => i), lanes = 4;
  await Promise.all(Array.from({ length: lanes }, async () => { while (todo.length) { const i = todo.shift(); await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: i }); w.on("message", m => { out[m.key] = { hits: m.hits, slip: m.slip === null ? null : +m.slip.toFixed(4) }; console.log(m); }); w.on("error", no); w.on("exit", ok); }); } }));
  fs.writeFileSync(new URL("../data/without.json", import.meta.url), JSON.stringify(Object.fromEntries(CASES.map(k => [k.key, out[k.key]])), null, 1) + "\n");
}

// Is something that is missing really missed, or could a slightly different start make up for it? For
// each case the start of the Earth and the Moon is adjusted (least squares, 12 numbers) until the Sun
// and the Moon of the last 300 years stand as nearly as possible where the full model has them; then
// the 29 records that agree in the full model are checked again. Results, and the adjusted starts, go to data/refit.json. About a minute.
import { Worker, isMainThread, parentPort, workerData } from "worker_threads"; import fs from "fs"; import os from "os";
import { engine, eclipses, NAMES } from "./run.mjs"; import { RECORDS } from "../data/chunqiu.mjs"; import * as A from "../web/audit.js"; import { CASES } from "../web/cases.js";
const EVERY = 173, N = Math.round(300 * 365.25 / 0.2 / EVERY), AS = 206264.806, STEP = [1e-7, 1e-7, 1e-7, 1e-9, 1e-9, 1e-9, 1e-8, 1e-8, 1e-8, 1e-9, 1e-9, 1e-9];
const unit = a => { const n = Math.hypot(...a); return a.map(v => v / n); };
export async function sky(opt) { // directions of the Sun and the Moon from the Earth's centre, every 35 days for 300 years
  const g = await engine(opt), out = []; for (let i = 0; i < N; i++) { g.E.advance(EVERY); const x = g.x; out.push(...unit([x[0] - x[9], x[1] - x[10], x[2] - x[11]]), ...unit([x[30], x[31], x[32]])); } return out;
}
export const rms = r => [0, 3].map(o => { let s = 0; for (let i = o; i < r.length; i += 6) s += r[i] ** 2 + r[i + 1] ** 2 + r[i + 2] ** 2; return +(Math.sqrt(s / (r.length / 6)) * AS).toFixed(2); }); // arc seconds: Sun, Moon
export const optOf = k => ({ drop: k.drop.map(i => NAMES[i]), flags: k.flags });
const real = JSON.parse(fs.readFileSync(new URL("../data/without.json", import.meta.url), "utf8")).none.which; // the 29
export const book = RECORDS.map(([n, , , bc, , gz]) => ({ n, bc, gz })).filter(b => real.includes(b.n)), hits = list => A.score(book, list.filter(e => e.t < -365.25 * 2470), A.cOf(A.MS));
function solve(M, b) { // Gauss-Jordan with pivoting
  const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c < n; c++) M[r][c] -= f * M[i][c]; b[r] -= f * b[i]; } } return b.map((v, i) => v / M[i][i]);
}
if (!isMainThread) {
  const k = CASES[workerData], opt = optOf(k), full = await sky({}); let p = Array(12).fill(0), base = await sky(opt), first = rms(full.map((v, i) => v - base[i]));
  const D = []; for (let j = 0; j < 12; j++) { const q = [...p]; q[j] = STEP[j]; D.push((await sky({ ...opt, shift: q })).map((v, i) => (v - base[i]) / STEP[j])); }
  const size = D.map(d => Math.hypot(...[0, 1, 2, 3, 4, 5].map(o => { let s = 0; for (let i = o; i < d.length; i += 6) s += d[i] ** 2; return Math.sqrt(s); })));
  const M = D.map((a, i) => D.map((b, j) => { let s = 0; for (let n = 0; n < a.length; n++) s += a[n] * b[n]; return s / size[i] / size[j] + (i === j ? 1e-12 : 0); }));
  for (let it = 0; it < 7; it++) { const r = full.map((v, i) => v - base[i]), d = solve(M.map(m => [...m]), D.map((a, i) => { let s = 0; for (let n = 0; n < a.length; n++) s += a[n] * r[n]; return s / size[i]; })); p = p.map((v, i) => v + d[i] / size[i]); base = await sky({ ...opt, shift: p }); }
  const s = hits(await eclipses(-365.25 * 2723, { ...opt, shift: p }));
  parentPort.postMessage({ key: k.key, hits: s.hits, which: s.which, slip: s.slip === null ? null : +s.slip.toFixed(2), before: first, after: rms(full.map((v, i) => v - base[i])), shift: p });
} else if (process.argv[1]?.endsWith("make_refit.mjs")) {
  const out = {}, todo = CASES.map((_, i) => i).slice(1), lanes = Math.max(1, Math.min(4, os.availableParallelism() - 1));
  await Promise.all(Array.from({ length: lanes }, async () => { while (todo.length) { const i = todo.shift(); await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: i }); w.on("message", ({ key, ...m }) => { out[key] = m; console.log(key, m.hits, m.slip, "arc seconds off, before and after:", m.before.join(" "), "|", m.after.join(" ")); }); w.on("error", no); w.on("exit", ok); }); } }));
  fs.writeFileSync(new URL("../data/refit.json", import.meta.url), JSON.stringify(Object.fromEntries(CASES.slice(1).map(k => [k.key, out[k.key]])), null, 1).replace(/\[\s+([^\]]*?)\s+\]/g, (_, a) => `[${a.replace(/\s+/g, " ")}]`) + "\n");
}

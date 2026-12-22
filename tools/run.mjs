// Run the WASM engine in Node and return all eclipses. Shared by the tests and the analysis scripts.
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
import { makeEclipse } from "../web/eclipse.js";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const INIT = JSON.parse(fs.readFileSync(path.join(ROOT, "data/init.json")));
export const NAMES = ["sun", "mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "moon"];
// shift: move the start of the Earth-Moon pair (position, velocity) and of the Moon seen from the Earth: 12 numbers.
export async function engine({ h = -0.2, flags = 15, lag = INIT.k2dt, drop = [], shift = null, file = "engine.wasm" } = {}) {
  const { instance: { exports: E } } = await WebAssembly.instantiate(fs.readFileSync(path.join(ROOT, "engine", file)));
  const f = (p, n) => new Float64Array(E.memory.buffer, p, n);
  f(E.ptr_gm(), 11).set(NAMES.map(n => drop.includes(n) ? 0 : INIT.gm[n]));
  NAMES.forEach((n, i) => { f(E.ptr_x() + 24 * i, 3).set(INIT.state[n].slice(0, 3)); f(E.ptr_v() + 24 * i, 3).set(INIT.state[n].slice(3)); });
  f(E.ptr_q(), 13).set(INIT.axes);
  if (shift) for (const [p, d] of [[E.ptr_x(), 0], [E.ptr_v(), 3]]) {
    const s = f(p, 33), mu = INIT.gm.moon / (INIT.gm.earth + INIT.gm.moon);
    for (let k = 0; k < 3; k++) { s[9 + k] += shift[d + k] - mu * shift[6 + d + k]; s[30 + k] += shift[d + k] + (1 - mu) * shift[6 + d + k]; }
  }
  E.begin(h, flags, lag, 12, 1);
  return { E, h, x: f(E.ptr_x(), 33), v: f(E.ptr_v(), 33), q: f(E.ptr_q(), 13), size: E.event_size(), events: f(E.ptr_events(), 512 * E.event_size()) };
}
export async function eclipses(days, opt = {}) { // days < 0 runs into the past
  const g = await engine({ ...opt, h: Math.sign(days) * Math.abs(opt.h ?? 0.2) }), out = [];
  let left = Math.round(days / g.h);
  while (left > 0) {
    const n = Math.min(left, 20000), k = g.E.advance(n); left -= n;
    for (let i = 0; i < k; i++) { const e = makeEclipse(g.events.slice(i * g.size, (i + 1) * g.size), g.h); if (e) out.push(e); }
  }
  return out;
}

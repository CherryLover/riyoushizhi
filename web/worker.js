// Runs the solar system off the main thread and reports eclipses as it meets them.
import { GM, STATE, AXES, TIDE, WASM } from "./start.js";
import { makeEclipse } from "./eclipse.js";

const STEP = 0.2;            // days
const bytes = Uint8Array.from(atob(WASM), c => c.charCodeAt(0));
const mod = WebAssembly.compile(bytes);
let job = 0;

async function run({ id, days, drop = [], flags = 15, tide = TIDE, keepFrom = Infinity }) {
  const me = ++job, E = (await WebAssembly.instantiate(await mod, {})).exports;
  const f = (p, n) => new Float64Array(E.memory.buffer, p, n);
  f(E.ptr_gm(), 11).set(GM.map((g, i) => drop.includes(i) ? 0 : g));
  STATE.forEach((s, i) => { f(E.ptr_x() + 24 * i, 3).set(s.slice(0, 3)); f(E.ptr_v() + 24 * i, 3).set(s.slice(3)); });
  f(E.ptr_q(), 13).set(AXES);
  const h = days < 0 ? -STEP : STEP, total = Math.round(days / h), size = E.event_size();
  E.begin(h, flags, tide, 12, 1);
  let done = 0, out = [], last = performance.now(), busy = 0;
  while (done < total) {
    const t0 = performance.now(), n = Math.min(4000, total - done), k = E.advance(n); done += n;
    if (k) { const ev = f(E.ptr_events(), k * size); for (let i = 0; i < k; i++) if (Math.abs(ev[i * size]) < keepFrom) { const e = makeEclipse(ev.slice(i * size, (i + 1) * size), h); if (e) out.push(e); } }
    busy += performance.now() - t0;
    if (performance.now() - last > 40 || done === total) {
      const x = f(E.ptr_x(), 33);
      postMessage({ id, t: done * h, steps: done, part: done / total, moons: E.new_moons(), eclipses: out, end: done === total, ms: busy, moon: done === total ? [x[30], x[31], x[32]] : null });
      out = []; last = performance.now();
      await new Promise(r => setTimeout(r)); // let a newer request in
      if (me !== job) return;
    }
  }
}
onmessage = e => run(e.data).catch(err => postMessage({ id: e.data.id, error: String(err && err.message || err) }));

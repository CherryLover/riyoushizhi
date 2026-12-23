// Runs the solar system and reports eclipses as it meets them. Lives in worker.js; if a browser
// refuses the worker, runner.js calls it on the page instead.
import { GM, STATE, AXES, TIDE, SIMD, PLAIN } from "./start.js";
import { makeEclipse } from "./eclipse.js";
import { known } from "./rotation.js";
import { stroke } from "./stroke.js";

const STEP = 0.2; // days
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let engine; // both builds give the same bits; the first is about a third faster
const load = () => engine = engine || (b => WebAssembly.compile(WebAssembly.validate(b) ? b : bytes(PLAIN)))(bytes(SIMD));

// days: how far to go, negative for the past. drop: bodies whose mass is set to zero.
// flags: 1 relativity, 2 the Earth's bulge, 4 the Moon's figure, 8 tides.
// after: ignore eclipses nearer to 2000 than this many days. strokes: also prepare the paint.
export async function simulate({ days, drop = [], flags = 15, tide = TIDE, after = 0, strokes = false }, post, alive = () => true) {
  const E = (await WebAssembly.instantiate(await load(), {})).exports;
  const f = (p, n) => new Float64Array(E.memory.buffer, p, n);
  f(E.ptr_gm(), 11).set(GM.map((g, i) => drop.includes(i) ? 0 : g));
  STATE.forEach((s, i) => { f(E.ptr_x() + 24 * i, 3).set(s.slice(0, 3)); f(E.ptr_v() + 24 * i, 3).set(s.slice(3)); });
  f(E.ptr_q(), 13).set(AXES);
  const h = days < 0 ? -STEP : STEP, total = Math.round(days / h), size = E.event_size();
  E.begin(h, flags, tide, 12, 1);
  let done = 0, eclipses = [], paint = [], last = performance.now(), ms = 0, slice = 40; // ms of work between two reports
  while (done < total) {
    const t0 = performance.now(), n = Math.min(4000, total - done), k = E.advance(n); done += n;
    if (k) {
      const ev = f(E.ptr_events(), k * size);
      for (let i = 0; i < k; i++) {
        if (Math.abs(ev[i * size]) < after) continue;
        const e = makeEclipse(ev.slice(i * size, (i + 1) * size), h); if (!e) continue;
        eclipses.push(e); if (strokes) { const s = stroke(e, known(e.t)); if (s) paint.push(s); }
      }
    }
    ms += performance.now() - t0;
    if (performance.now() - last > slice || done === total) {
      const end = done === total, x = f(E.ptr_x(), 33);
      post({ t: done * h, steps: done, part: done / total, moons: E.new_moons(), eclipses, paint, end, ms, moon: end ? [x[30], x[31], x[32]] : null }, paint.map(s => s.v.buffer));
      eclipses = []; paint = [];
      const rest = performance.now(); await new Promise(r => setTimeout(r)); // let a newer request in, and the page draw
      if (!alive()) return;
      last = performance.now(); slice = Math.max(40, Math.min(250, last - rest)); // where drawing is slow, take turns evenly
    }
  }
}

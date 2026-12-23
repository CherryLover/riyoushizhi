// data/*.json and the compiled engine -> web/start.js and web/rotation.js
import fs from "fs";
const at = p => new URL("../" + p, import.meta.url), J = p => JSON.parse(fs.readFileSync(at(p))), I = J("data/init.json");
const b64 = p => fs.readFileSync(at(p)).toString("base64").replace(/.{1,120}/g, m => `  "${m}" +\n`).replace(/ \+\n$/, ";\n");
const B = ["sun", "mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "moon"];
fs.writeFileSync(at("web/start.js"), `// Written by build.sh. Everything the simulation starts from. The numbers are JPL's, except the
// Earth's pole and origin of longitude (IAU 2006/2000A, from ERFA) and TIDE (fitted here to DE441).
//
// Positions (au), velocities (au/day) and masses (GM, au^3/day^2) of eleven bodies on
// 2000-01-01 12:00 TDB, solar-system barycentre, ICRF axes: JPL DE441.
export const BODIES = ${JSON.stringify(B)};
export const GM = ${JSON.stringify(B.map(b => I.gm[b]))};
export const STATE = [
${B.map(b => `  ${JSON.stringify(I.state[b])}, // ${b}`).join("\n")}
];
// Earth's pole (3) and origin of longitude (3), the Moon's pole (3), its spin and three small
// quantities for its libration (4): all integrated along with the orbits.
export const AXES = ${JSON.stringify(I.axes)};
export const TIDE = ${I.k2dt}; // how strongly the tides brake the Moon: k2 times the lag of the bulge, days
// The engine (engine/engine.c), compiled twice: with and without SIMD.
export const SIMD =\n${b64("engine/engine.wasm")}export const PLAIN =\n${b64("engine/engine-scalar.wasm")}`);
const D = J("data/deltat.json");
fs.writeFileSync(at("web/rotation.js"), `// Written by build.sh from data/deltat.json.
// How far the turning Earth lags a perfect clock (Delta T, seconds), as published:
// ${D.source}.
// Used for the paint on the first globe and for "your sky"; the years of the chronicle use what this
// page measures there itself. The audit does not use the table.
import { deltaT } from "./eclipse.js";
import { MS, cOf } from "./audit.js";
const ROWS = [ // from year, to year, a0, a1, a2, a3
${D.rows.map(r => "  " + JSON.stringify(r)).join(",\n")}
];
const far = y => -320 + 32.5 * ((y - 1825) / 100) ** 2, NOW = 2026, NOW_S = 69.1, END = 2500; // long-term parabola (2016)
export function known(t) { // t in days from 2000-01-01 12:00
  const y = 2000 + (t + 0.5) / 365.25; if (y < -479) return deltaT(t, cOf(MS));
  if (y > END) return far(y);
  if (y > ROWS[ROWS.length - 1][1]) { // measured value today, eased into the parabola by 2500
    const u = Math.max(0, (y - NOW) / (END - NOW)), s = 0.65 * (END - 1825) / 100 * (END - NOW) / 100;
    return NOW_S * (2 * u ** 3 - 3 * u * u + 1) + far(END) * (3 * u * u - 2 * u ** 3) + s * (u ** 3 - u * u) * 100;
  }
  const r = ROWS.find(r => y <= r[1]), u = (y - r[0]) / (r[1] - r[0]);
  return r[2] + u * (r[3] + u * (r[4] + u * r[5]));
}
`);
console.log("start.js", fs.statSync(at("web/start.js")).size, "rotation.js", fs.statSync(at("web/rotation.js")).size);

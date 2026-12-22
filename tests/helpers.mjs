// The page's own simulation, run in Node.
import fs from "fs"; import { simulate } from "../web/sim.js";
export const J = p => JSON.parse(fs.readFileSync(new URL("../" + p, import.meta.url)));
export const run = opt => new Promise((ok, no) => { const all = []; simulate(opt, m => { all.push(...m.eclipses); if (m.end) ok({ eclipses: all, ...m, eclipses_last: undefined, list: all }); }).catch(no); });
export const YEARS = 365.25;

import { simulate } from "./sim.js";
let job = 0; // a newer request ends the older one
onmessage = ({ data }) => {
  const me = ++job;
  simulate(data, (m, move) => postMessage({ id: data.id, ...m }, move), () => me === job)
    .catch(err => postMessage({ id: data.id, error: String(err?.message || err) }));
};
postMessage({ ready: true });

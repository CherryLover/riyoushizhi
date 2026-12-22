// One lane for the engine: a worker where possible, the page itself where not.
export class Runner {
  constructor() {
    this.n = 0; this.on = null; this.ready = false; this.local = null;
    try {
      this.w = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
      this.w.onmessage = e => { if (e.data.ready) this.ready = true; else this.take(e.data); };
      this.w.onerror = () => { if (!this.ready) this.retreat(); else this.take({ id: this.n, error: "worker" }); };
      this.wait = setTimeout(() => { if (!this.ready) this.retreat(); }, 6000);
    } catch { this.retreat(); }
  }
  take(m) { if (m.id === this.n) this.on?.(m); }
  // on(message) gets parts until one says end or error; a new run cancels the one before
  run(job, on) { this.on = on; this.job = { ...job, id: ++this.n }; if (this.local) this.here(); else this.w.postMessage(this.job); }
  stop() { this.n++; this.on = null; this.w?.terminate(); this.w = null; clearTimeout(this.wait); }
  retreat() { if (this.local) return; this.w?.terminate(); this.w = null; this.local = import("./sim.js"); if (this.on) this.here(); }
  here() { const id = this.n; this.local.then(m => m.simulate(this.job, x => this.take({ id, ...x }), () => id === this.n)).catch(err => this.take({ id, error: String(err?.message || err) })); }
}

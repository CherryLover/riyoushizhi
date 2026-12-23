// A real browser for the page-*.test.mjs files.
import { before, after } from "node:test"; import { createRequire } from "module"; import { serve } from "../tools/serve.mjs";
const { chromium } = createRequire(import.meta.url)("playwright"); let web, browser, url;
before(async () => { web = await serve(); url = `http://localhost:${web.address().port}/`; browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }); });
after(async () => { await browser?.close(); web?.close(); });

export async function open(opt = {}, init, before) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 860 }, ...opt }), bad = []; p.bad = bad;
  p.on("pageerror", e => bad.push(e.message)); p.on("console", m => { if (m.type() === "error") bad.push(m.text()); }); p.on("requestfailed", r => bad.push("failed " + r.url()));
  if (init) await p.addInitScript(init); await before?.(p); await p.goto(url); return p;
}
export const text = (p, id) => p.textContent("#" + id), has = (p, id, re, ms = 90000) => p.waitForFunction(([id, s]) => new RegExp(s).test(document.getElementById(id).textContent), [id, re.source], { timeout: ms });
// Wait until the page has drawn n more frames. Never wait for seconds: a machine without a graphics card may draw only a few frames in each.
export const frames = (p, n) => p.waitForFunction(n => { const w = window.waited ??= { n: 0 }; if (++w.n < n) return false; delete window.waited; return true; }, n, { polling: "raf", timeout: 90000 });
export const slide = (p, id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); }, [id, v]);
export const see = (p, sel) => p.evaluate(s => document.querySelector(s).scrollIntoView({ behavior: "instant" }), sel);

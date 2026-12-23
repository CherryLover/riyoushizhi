// Things that happen to a page on a phone: the drawing surface is taken away and given back, the window changes its size, the page is reloaded with a slider already moved.
import test from "node:test"; import assert from "node:assert/strict"; import { open, text, has, see, slide, frames } from "./browser.mjs";

const look = async (p, sel) => { // the element as 48 x 48 pixels
  const png = (await p.locator(sel).screenshot()).toString("base64");
  return p.evaluate(async s => { const im = new Image(); im.src = "data:image/png;base64," + s; await im.decode(); const g = new OffscreenCanvas(48, 48).getContext("2d"); g.drawImage(im, 0, 0, 48, 48); return [...g.getImageData(0, 0, 48, 48).data]; }, png);
};
const apart = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;

test("the globe is painted again when the browser gives the drawing surface back", async () => {
  const p = await open({ reducedMotion: "reduce" }, () => { const g = HTMLCanvasElement.prototype.getContext; window.gl = {}; HTMLCanvasElement.prototype.getContext = function (k, ...a) { const c = g.call(this, k, ...a); if (k === "webgl2") window.gl[this.id] = c; return c; }; });
  const paint = async () => { const t = Date.now(); await frames(p, 120); return ((Date.now() - t) / 1000).toFixed(1); }; // all strokes, 500 in a frame, then 40 frames for them to dry, then the bright ones
  await has(p, "found", /倒完了/); const first = await paint(), before = await look(p, "#sun");
  await p.evaluate(() => { window.x = window.gl.sun.getExtension("WEBGL_lose_context"); window.x.loseContext(); }); await p.waitForSelector("#sun.flat"); assert.ok(apart(before, await look(p, "#sun")) > 8, "without the surface only a plain disc is left");
  await p.evaluate(() => window.x.restoreContext()); await p.waitForSelector("#sun:not(.flat)"); const second = await paint(), d = apart(before, await look(p, "#sun")); console.log(`difference after the return: ${d.toFixed(2)}; 120 frames took ${first} s, then ${second} s`); assert.ok(d < 1.5, `picture differs by ${d}`);
  await p.setViewportSize({ width: 700, height: 900 }); await see(p, "#shadow .stage"); await frames(p, 30); const fits = () => p.evaluate(() => { const c = document.getElementById("earth"); return Math.abs(c.width - c.clientWidth * Math.min(2, devicePixelRatio)) < 1.5; }); assert.ok(await fits());
  await p.setViewportSize({ width: 520, height: 900 }); await frames(p, 30); assert.ok(await fits(), "a globe follows the size of the window"); assert.deepEqual(p.bad, []); await p.close();
});

test("the slider and the text beside it agree from the first moment", async () => {
  const p = await open({ reducedMotion: "reduce" }); assert.match(await text(p, "miss"), /5,460 公里/); await slide(p, "rate", 1.77); assert.match(await text(p, "miss"), /曲阜全黑，3 分 41 秒/, "works before the run has got there"); assert.match(await p.getAttribute("#rate", "aria-valuetext"), /1\.77 毫秒，曲阜全黑/);
  assert.equal(await p.locator("#slips button[tabindex='0']").count(), 1); await p.focus("#r2"); await p.keyboard.press("ArrowLeft"); assert.equal(await p.evaluate(() => document.activeElement.id), "r3"); assert.match(await p.getAttribute("#r3", "aria-label"), /桓公十七年，公元前 695 年/);
  await p.focus("#swarm"); await p.keyboard.press("ArrowRight"); assert.match(await p.getAttribute("#swarm", "aria-valuetext"), /公元前/); await p.click("#next"); assert.match(await text(p, "say"), /庄公十八年/); assert.deepEqual(p.bad, []); await p.close();
});

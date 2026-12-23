// The page in a real browser: things taken away, and what the book left out.
import test from "node:test"; import assert from "node:assert/strict"; import { open, text, has, see } from "./browser.mjs";

test("take something away, and the eclipses nobody wrote down", async () => {
  const p = await open();
  await has(p, "found", /倒完了/);
  await see(p, "#without"); await has(p, "went", /拿掉木星.*没有落到地球上/, 20000); await p.click("#c-none .name"); assert.match(await text(p, "went"), /正好盖住曲阜/); await p.click("#c-tide .name"); assert.match(await text(p, "went"), /蒙古.*离曲阜 1,900 公里/); assert.equal(await p.getAttribute("#c-tide .name", "aria-pressed"), "true"); assert.ok((await p.getAttribute("#trace", "d")).length > 200, "the real path stays on the globe");
  await p.click("#c-gr .redo"); await p.waitForFunction(() => /秒/.test(document.querySelector("#c-gr .redo").textContent), null, { timeout: 90000 }); assert.match(await text(p, "went"), /老挝.*2,480 公里/); assert.equal(await p.textContent("#c-gr b"), "25"); assert.match(await p.textContent("#c-gr small"), /晚 3.0 小时/);
  await see(p, "#missing"); const b = await p.locator("#swarm").boundingBox(); await p.mouse.move(b.x + b.width - 20, b.y + b.height / 2); assert.match(await text(p, "which"), /全食。见/); await p.focus("#swarm"); await p.keyboard.press("ArrowLeft"); assert.match(await text(p, "which"), /缺了直径/);
  assert.deepEqual(p.bad, []); await p.close();
});

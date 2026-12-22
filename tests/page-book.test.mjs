// The page in a real browser: the book and the slider.
import test from "node:test"; import assert from "node:assert/strict"; import { open, text, has, slide, see } from "./browser.mjs";

test("the book, record by record, and the slowing Earth", async () => {
  const p = await open();
  assert.match(await text(p, "who"), /桓公三年/); assert.equal(await p.locator("#slips button").count(), 37);
  await has(p, "found", /倒完了/); assert.match(await text(p, "agree"), /答案一致/); assert.match(await text(p, "same"), /逐位相同/); assert.equal(await p.locator("#slips .differs, #slips .wait").count(), 0);
  await see(p, "#audit"); await p.click("#tally [data-kind=none]"); assert.equal(await p.locator("#slips .dim").count(), 33); assert.match(await text(p, "who"), /僖公十五年/); assert.match(await text(p, "facts"), /一次日食也看不到/);
  await p.click("#tally [data-kind=none]"); assert.equal(await p.locator("#slips .dim").count(), 0);
  await p.click("#r24"); assert.match(await text(p, "verdict"), /对上了/); assert.match(await text(p, "facts"), /公元前 549 年 6 月 19 日.*甲子.*黑了 5 分/s);
  await see(p, ".rec"); const y = await p.evaluate(() => scrollY); await p.click("#next"); assert.match(await text(p, "who"), /襄公二十四年/); await p.click("#prev"); await p.click("#prev"); assert.match(await text(p, "who"), /襄公二十三年/); assert.equal(await p.evaluate(() => scrollY), y, "stepping through records must not move the page");
  await p.click("#r2"); await p.keyboard.press("ArrowLeft"); assert.match(await text(p, "who"), /桓公十七年/); await see(p, "#slips"); await p.click("#r2"); await p.waitForTimeout(500); assert.match(await text(p, "clock"), /圆/, "the film waits until the picture can be seen"); await see(p, ".rec"); await has(p, "clock", /全黑/, 15000);
  for (const n of [1, 4, 8, 26, 35]) { await p.click("#r" + n); await slide(p, "when", 500); assert.equal((await text(p, "clock")).match(/\d+:\d+/)[0], (await text(p, "facts")).match(/约 (\d+:\d+)/)[1], `one clock for record ${n}`); } await p.click("#r2"); await slide(p, "when", 0); await slide(p, "when", 500); assert.match(await text(p, "clock"), /全黑/); await slide(p, "when", 0); assert.match(await text(p, "clock"), /圆/);
  await p.click("#old"); assert.match(await text(p, "who"), /庄公十八年/); assert.match(await text(p, "facts"), /公元前 676 年 4 月 15 日.*直径的 70%/s); await slide(p, "when", 1000); assert.match(await text(p, "clock"), /太阳已经落山/); await p.click("#r11"); assert.match(await text(p, "who"), /文公元年/);
  await see(p, "#shadow"); await p.click("#auto"); await has(p, "miss", /曲阜全黑，3 分 41 秒/, 20000); assert.equal(await text(p, "ms"), "1.77"); await slide(p, "rate", 0); assert.match(await text(p, "miss"), /5,460 公里/); assert.match(await text(p, "lu2"), /没有日食/);
  await slide(p, "rate", 1.77); assert.match(await text(p, "miss"), /全黑/); assert.match(await text(p, "agrees"), /32 条都看得见/); assert.ok(await p.evaluate(() => document.getElementById("shadow").classList.contains("whole"))); await slide(p, "rate", 1.9); assert.ok(!await p.evaluate(() => document.getElementById("shadow").classList.contains("whole")));
  assert.deepEqual(p.bad, []); await p.close();
});

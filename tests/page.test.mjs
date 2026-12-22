// The page in a real browser, every control.
import test from "node:test"; import assert from "node:assert/strict"; import { open, text, has, slide, see } from "./browser.mjs";

test("every control on a desktop", async () => {
  const p = await open(); assert.match(await text(p, "who"), /桓公三年/); assert.equal(await p.locator("#slips button").count(), 37);
  await has(p, "found", /倒完了/); assert.match(await text(p, "agree"), /答案一致/); assert.match(await text(p, "same"), /逐位相同/); assert.equal(await p.locator("#slips .differs, #slips .wait").count(), 0);
  await see(p, "#audit"); await p.click("#tally [data-kind=none]"); assert.equal(await p.locator("#slips .dim").count(), 33); assert.match(await text(p, "who"), /僖公十五年/); assert.match(await text(p, "facts"), /一次日食也看不到/);
  await p.click("#tally [data-kind=none]"); assert.equal(await p.locator("#slips .dim").count(), 0);
  await p.click("#r24"); assert.match(await text(p, "verdict"), /对上了/); assert.match(await text(p, "facts"), /公元前 549 年 6 月 19 日.*甲子.*黑了 5 分/s);
  await see(p, ".rec"); const y = await p.evaluate(() => scrollY); await p.click("#next"); assert.match(await text(p, "who"), /襄公二十四年/); await p.click("#prev"); await p.click("#prev"); assert.match(await text(p, "who"), /襄公二十三年/); assert.equal(await p.evaluate(() => scrollY), y, "stepping through records must not move the page");
  await p.click("#r2"); await p.keyboard.press("ArrowLeft"); assert.match(await text(p, "who"), /桓公十七年/); await p.click("#r2"); await has(p, "clock", /全黑/, 15000); await slide(p, "when", 0); await slide(p, "when", 500); assert.match(await text(p, "clock"), /全黑/); await slide(p, "when", 0); assert.match(await text(p, "clock"), /圆/);
  await see(p, "#shadow"); await slide(p, "rate", 0); assert.match(await text(p, "miss"), /5,830 公里/); assert.match(await text(p, "lu2"), /没有日食/);
  await slide(p, "rate", 1.77); assert.match(await text(p, "miss"), /全黑/); assert.match(await text(p, "agrees"), /32 条都看得见/); assert.ok(await p.evaluate(() => document.getElementById("shadow").classList.contains("whole"))); await slide(p, "rate", 1.9); assert.ok(!await p.evaluate(() => document.getElementById("shadow").classList.contains("whole")));
  await see(p, "#without"); await p.click("#c-gr button"); await p.waitForFunction(() => /秒/.test(document.querySelector("#c-gr button").textContent), null, { timeout: 45000 }); assert.equal(await p.textContent("#c-gr b"), "25"); assert.match(await p.textContent("#c-gr small"), /晚 3.0 小时/);
  await see(p, "#missing"); const b = await p.locator("#swarm").boundingBox(); await p.mouse.move(b.x + b.width - 20, b.y + b.height / 2); assert.match(await text(p, "which"), /全食。见/); await p.focus("#swarm"); await p.keyboard.press("ArrowLeft"); assert.match(await text(p, "which"), /缺了直径/);
  await see(p, "#here"); await has(p, "times", /北京一共能看到 \d+ 次/); assert.match(await text(p, "turnNext"), /2035 年 9 月 2 日.*8:33 起，全黑 1 分 3\d 秒/); assert.match(await text(p, "turnLast"), /1277 年 10 月 28 日.*元代/);
  await p.selectOption("#city", "上海"); assert.match(await text(p, "turnLast"), /2009 年 7 月 22 日.*9:3\d 起，全黑 (4 分 5\d 秒|5 分)/); await p.selectOption("#city", "开罗"); assert.match(await text(p, "spot"), /开罗/);
  await p.waitForTimeout(1200); await p.locator("#you").click({ position: { x: 260, y: 200 } }); assert.match(await text(p, "spot"), /这里/); assert.equal(await p.inputValue("#city"), "?"); assert.deepEqual(p.bad, []); await p.close();
});

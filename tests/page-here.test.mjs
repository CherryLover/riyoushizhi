// The page in a real browser: your own sky.
import test from "node:test"; import assert from "node:assert/strict"; import { open, text, has, see } from "./browser.mjs";

test("the next eclipse over a city or a spot on the globe", async () => {
  const p = await open();
  await see(p, "#here"); await has(p, "times", /北京有过 \d+ 次日全食。照现在推算，到公元 3000 年还有 \d 次/); assert.match(await text(p, "turnNext"), /2035 年 9 月 2 日.*8:33 起，全黑 1 分 3\d 秒/); assert.match(await text(p, "turnLast"), /1277 年 10 月 28 日.*元代/);
  await p.selectOption("#city", "上海"); assert.match(await text(p, "turnLast"), /2009 年 7 月 22 日.*9:3\d 起，全黑 (4 分 5\d 秒|5 分)/); await p.selectOption("#city", "开罗"); assert.match(await text(p, "spot"), /开罗/);
  await p.selectOption("#city", "曲阜"); assert.match(await text(p, "times"), /曲阜有过 9 次日全食.*还有 1 次，说不准/); assert.match(await p.getAttribute("#dark > b", "title"), /公元前 709 年 7 月 17 日/, "the total eclipse of the audit is in this list too");
  await p.selectOption("#city", "西宁"); assert.match(await text(p, "turnLast"), /1941 年 9 月 21 日.*当地太阳时 10:3\d 起/, "no single Chinese clock before 1949");
  await p.selectOption("#city", "太原"); assert.match(await text(p, "turnNext"), /2209 年 5 月 5 日说不准/, "a narrow miss or hit centuries ahead is not promised"); await p.selectOption("#city", "呼和浩特"); assert.match(await text(p, "soon"), /2035 年 9 月 2 日缺 99%/, "nearly total is not total");
  await p.selectOption("#city", "伦敦"); assert.match(await text(p, "turnLast"), /1715 年 5 月 3 日.*时当中国清代/);
  await p.waitForTimeout(1200); await p.locator("#you").click({ position: { x: 260, y: 200 } }); assert.match(await text(p, "spot"), /这里/); assert.equal(await p.inputValue("#city"), "?"); assert.ok(await p.locator(".near").isHidden());
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => document.getElementById("you").scrollIntoView({ block: "center", behavior: "instant" })); await p.waitForTimeout(900); const day = await p.textContent("#turnNext b"); await p.locator("#you").click({ position: { x: 90, y: 250 } });
  await p.waitForFunction(was => document.querySelector("#turnNext b").textContent !== was, day); const near = p.locator(".near"); assert.ok((await near.textContent()).includes(await p.textContent("#turnNext b"))); await near.evaluate(e => { const b = e.getBoundingClientRect(); if (!b.width || b.bottom > innerHeight) throw new Error("on a phone the date has to be in sight after a tap on the globe"); });
  await p.selectOption("#city", "北京"); assert.equal(await p.locator("#spotted").count(), 0, "the entry for a picked spot goes with it (Safari shows hidden options)");
  assert.deepEqual(p.bad, []); await p.close();
});

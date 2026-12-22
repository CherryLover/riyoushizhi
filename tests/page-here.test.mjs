// The page in a real browser: your own sky.
import test from "node:test"; import assert from "node:assert/strict"; import { open, text, has, see } from "./browser.mjs";

test("the next eclipse over a city or a spot on the globe", async () => {
  const p = await open();
  await see(p, "#here"); await has(p, "times", /北京一共能看到 \d+ 次/); assert.match(await text(p, "turnNext"), /2035 年 9 月 2 日.*8:33 起，全黑 1 分 3\d 秒/); assert.match(await text(p, "turnLast"), /1277 年 10 月 28 日.*元代/);
  await p.selectOption("#city", "上海"); assert.match(await text(p, "turnLast"), /2009 年 7 月 22 日.*9:3\d 起，全黑 (4 分 5\d 秒|5 分)/); await p.selectOption("#city", "开罗"); assert.match(await text(p, "spot"), /开罗/);
  await p.waitForTimeout(1200); await p.locator("#you").click({ position: { x: 260, y: 200 } }); assert.match(await text(p, "spot"), /这里/); assert.equal(await p.inputValue("#city"), "?");
  assert.deepEqual(p.bad, []); await p.close();
});

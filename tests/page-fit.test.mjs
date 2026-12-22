// Small screens: nothing sticks out, no text under 13 px, nothing to tap under 44 px.
import test from "node:test"; import assert from "node:assert/strict"; import { open } from "./browser.mjs";

for (const [width, height = 780] of [[320], [390], [768], [844, 390]]) test(`fits a screen ${width} px wide and ${height} high`, async () => {
  const p = await open({ viewport: { width, height }, hasTouch: true, deviceScaleFactor: 2, reducedMotion: "reduce" });
  const r = await p.evaluate(() => {
    const small = [], tight = []; for (const e of document.querySelectorAll("body *")) { const c = getComputedStyle(e), b = e.getBoundingClientRect(); if (!b.width || !e.childNodes.length) continue; if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(c.fontSize) < 13) small.push(e.tagName + "#" + e.id + " " + c.fontSize); }
    for (const e of document.querySelectorAll("button:not([hidden]), select, input, a.btn, nav a")) { const b = e.getBoundingClientRect(); if (b.height < 43.5 || b.width < 43.5) tight.push(`${e.id || e.textContent} ${b.width.toFixed(0)}x${b.height.toFixed(0)}`); }
    const odd = []; for (const r of document.querySelectorAll("#slips button")) { // the quotations: no line begins with a mark, 日有食之 stays in one piece
      r.click(); const q = document.getElementById("text"), lines = {}, t = document.createTreeWalker(q, NodeFilter.SHOW_TEXT), R = document.createRange();
      while (t.nextNode()) [...t.currentNode.data].forEach((c, i) => { R.setStart(t.currentNode, i); R.setEnd(t.currentNode, i + 1); const y = Math.round(R.getBoundingClientRect().top); lines[y] = (lines[y] ?? "") + c; });
      const L = Object.values(lines); if (L.some(l => /^[，。、]/.test(l)) || L.join("").includes("日有食之") && !L.some(l => l.includes("日有食之"))) odd.push(L.join("|"));
    }
    return { page: document.documentElement.scrollWidth, small, tight, odd };
  }); assert.ok(r.page <= width, `page is ${r.page} wide`); assert.deepEqual(r.small, []); assert.deepEqual(r.odd, []); assert.deepEqual(r.tight, []); assert.deepEqual(p.bad, []);
  if (height < 500) assert.ok(await p.evaluate(() => { const [t, s] = ["h1", ".say"].map(q => document.querySelector(q).getBoundingClientRect()); return t.bottom < innerHeight && s.left > t.right; }), "held sideways: the whole title on the first screen, the text beside it");
  await p.close();
});

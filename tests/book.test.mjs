// What the page says about the book is what the engine finds, and the sums behind the sentences hold.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "fs";
import { run, YEARS } from "./helpers.mjs"; import { BOOK, SEEN, FACTS } from "../web/book.js"; import { RECORDS } from "../data/chunqiu.mjs"; import * as K from "../web/eclipse.js"; import * as A from "../web/audit.js";
const C = A.cOf(A.MS), html = fs.readFileSync(new URL("../web/index.html", import.meta.url), "utf8"), says = s => assert.ok(html.includes(s), `the page should say: ${s}`);

test("37 records, each with its cyclical day in its own text", () => {
  assert.equal(RECORDS.length, 37); assert.deepEqual(BOOK.map(b => [b.n, b.duke, b.y, b.bc, b.text, b.gz, b.note]), RECORDS);
  for (const b of BOOK) { if (b.gz) assert.ok(b.text.includes(b.gz) && K.ganzhiOf(b.gz) >= 0, `record ${b.n}`); assert.match(b.text, /日有食之/); }
  const first = { 隐公: 722, 桓公: 711, 庄公: 693, 僖公: 659, 文公: 626, 宣公: 608, 成公: 590, 襄公: 572, 昭公: 541, 定公: 509, 哀公: 494 };
  for (const b of BOOK) assert.equal(b.bc, first[b.duke] - b.y + 1, `year of record ${b.n}`);
});

test("the day count: the first of the book, and days nobody disputes", () => {
  const day = (y, m, d, g) => K.ganzhi(K.ganzhiIndex(K.jdnOf(y, m, d, g)));
  assert.equal(day(1949, 10, 1, true), "甲子"); assert.equal(day(2000, 1, 1, true), "戊午"); assert.equal(day(-719, 2, 22), "己巳");
  for (const j of [1458085, 2299160, 2299161, 2451545]) { const c = K.calendar(j); assert.equal(K.jdnOf(c.y, c.m, c.d, j >= 2299161), j); }
});

test("a fresh run gives the answers written on the page", async () => {
  const { list, moon, steps } = await run({ days: -YEARS * 2723 }); assert.deepEqual(moon, FACTS.moon); assert.equal(steps, FACTS.steps); assert.equal(list.length, FACTS.eclipses);
  const res = BOOK.map(b => A.check({ ...b, gi: b.gz ? K.ganzhiOf(b.gz) : -1 }, list, C));
  res.forEach((r, i) => { const b = BOOK[i]; assert.equal(r.verdict, b.verdict, `record ${b.n}`); if (b.day) { assert.deepEqual([r.hit.date.y, r.hit.date.m, r.hit.date.d], b.day); assert.equal(r.hit.gz, b.on); assert.ok(Math.abs(r.hit.L.mag - b.mag) < 0.006); if (b.mag) assert.equal(Math.round(b.hour * 12), Math.round(r.hit.hour * 12), `clock of record ${b.n}`); } });
  const count = v => res.filter(r => r.verdict === v).length; assert.deepEqual([count("match"), count("restored"), count("offday"), count("elsewhere"), count("none")], [29, 2, 1, 1, 4]);

  // "一百五十多次硬币": by the reader's own sum (34 records, one chance in 60) and with each year's real chances
  const choose = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; }; let p = 0; for (let k = 29; k <= 34; k++) p += choose(34, k) * (1 / 60) ** k * (59 / 60) ** (34 - k);
  const naive = -Math.log2(p), fair = -Math.log2(A.luck(res).p); console.log(`coin tosses: ${naive.toFixed(1)} by hand, ${fair.toFixed(1)} year by year`); for (const x of [naive, fair]) assert.ok(x > 150 && x < 160); says("一百五十多次硬币");

  const e = res[1].hit.e, whole = A.range(e, res[1].hit.day, true); assert.deepEqual(whole.map(v => +v.toFixed(2)), [1.73, 1.81]); says("1.73 到 1.81"); says("1.77 ± 0.04");
  assert.ok(Math.abs(A.miss(e, 0) - 5830) < 15); says("5800 公里"); says("全食带离曲阜 5,830 公里");
  const lag = K.deltaT(e.t, C); assert.equal(`${Math.floor(lag / 3600)}小时${Math.floor(lag % 3600 / 60)}分`, "5小时44分"); says("五小时四十四分");
  assert.ok(Math.abs(A.MS / 1000 * 27.08 - 1 / 20) < 0.005); says("二十分之一秒");
  const at601 = A.range(res[12].hit.e, res[12].hit.day, true); assert.equal(at601[0].toFixed(2), "1.97"); says("1.97 毫秒以上"); assert.ok(res[12].hit.L.mag < 0.95 && res[12].hit.L.mag > 0.85);

  const seen = A.visible(list, C); assert.equal(seen.length, 96); assert.equal(SEEN.length, 96); assert.equal(SEEN.filter(s => s.n).length, 32); says("能看到 96 次日食，书上记了 32 次"); says("另外六十四次");
  const written = new Set(SEEN.filter(s => s.n).map(s => s.day.join())), share = (a, b) => { const g = seen.filter(s => s.L.mag >= a && s.L.mag < b); return `${g.filter(s => written.has([s.date.y, s.date.m, s.date.d].join())).length} / ${g.length}`; }; assert.equal(share(0, 0.25), "0 / 25"); assert.equal(share(0.9, 9), "6 / 8"); says("0 / 25"); says("6 / 8");
  assert.deepEqual(SEEN.filter(s => s.mag >= 0.9 && !s.n).map(s => 1 - s.day[0]), [653, 614]); says("653 年和 614 年");
});

test("without this or that: the shadow of 709 BC goes where the page says", () => {
  const c = A.cOf(A.MS), at = { // places named in cases.js, each somewhere under or beside the path
    none: [[40, -1], [52, 85], [46, 100], [35.6, 117]], bulge: [[25.5, -106], [31, -89], [10, -11]], tide: [[41, 76], [49, 96], [54, 115]], gr: [[52, -8], [36, 70], [31.5, 77], [15, 106]],
    saturn: [[58.5, 88], [48, 130], [41, 141]], mercury: [[42.5, 124], [40.5, 127], [35, 135]], figure: [[39.2, 117.2], [37, 120.5]], mars: [[39, 119.5], [34.5, 127], [32.5, 131]], outer: [[35.6, 117]] };
  for (const [key, places] of Object.entries(at)) { const e = FACTS.without[key].e, L = K.centreLine(e, K.deltaT(e.t, c), 0.01); for (const q of places) { const km = Math.min(...L.map(p => A.kmBetween(p, q))); assert.ok(km < 160, `${key}: ${Math.round(km)} km from ${q}`); } }
  assert.equal(FACTS.without.jupiter.e, null); const v = FACTS.without.venus.e; assert.equal(v.type, "P"); assert.equal(K.centreLine(v, 0, 0.05).length, 0);
  const bite = (lat, lon) => K.local(v, K.site(lat, lon), K.deltaT(v.t, c)).mag; let ground = 0, seas = 0;
  assert.ok(bite(-52, -72) > 0.3 && bite(-45, -110) > 0.3, "Patagonia and the South Pacific"); assert.equal(bite(-15, -75), 0); assert.equal(bite(-80, 0), 0);
  for (let lat = -88; lat < 90; lat += 4) for (let lon = -180; lon < 180; lon += 4) if (bite(lat, lon) > 0) lon > -140 && lon < -20 && lat < -18 && lat > -70 ? ground++ : seas++; assert.ok(ground > 200 && seas === 0, `inside ${ground}, outside ${seas}`);
});

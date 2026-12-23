// Everything the page does. The numbers written in index.html and book.js are there from the start;
// the engine then works them out again on this machine and the page compares the two.
import { BOOK, SEEN, FACTS } from "./book.js";
import { CASES } from "./cases.js";
import { CITIES, ERAS, eraOf } from "./places.js";
import { Globe } from "./globe.js";
import { Runner } from "./runner.js";
import { stroke } from "./stroke.js";
import { sunPath, drawSky } from "./sky.js";
import { known } from "./rotation.js";
import * as K from "./eclipse.js";
import * as A from "./audit.js";

const $ = id => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const C = A.cOf(A.MS), BACK = 365.25 * 2723, AHEAD = 365.25 * 1001;

// ---------- words and numbers
const num = n => n.toLocaleString("en-US"), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const han = n => n < 10 ? "零一二三四五六七八九"[n] : (n < 20 ? "" : han(Math.floor(n / 10))) + "十" + (n % 10 ? han(n % 10) : "");
const reign = b => `${b.duke}${b.y === 1 ? "元" : han(b.y)}年`;
const yearName = y => y <= 0 ? `公元前 ${1 - y} 年` : `公元 ${y} 年`;
const dateName = ([y, m, d]) => `${y < 1000 ? yearName(y) : y + " 年"} ${m} 月 ${d} 日`;
const clock = (h, step = 5) => { const m = Math.round(h * 60 / step) * step % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
const span = s => { s = Math.round(s); return s < 60 ? `${s} 秒` : `${Math.floor(s / 60)} 分${s % 60 ? ` ${s % 60} 秒` : "钟"}`; };
const cut = mag => Math.min(99, Math.round(mag * 100)) + "%", share = mag => "直径的 " + cut(mag); // 100% is for total eclipses only

// ---------- a small Sun with its bite; in totality only a ring is left
const gone = face => Math.hypot(face[0], face[1]) <= face[2] - 1;
const disc = (face, r = 1, x = 0, y = 0) => gone(face) ? `<circle class="ring" cx="${x}" cy="${y}" r="${r * 0.92}"/>` : `<path fill-rule="evenodd" d="${sunPath(...face, r, x, y)}"/>`;
const sun = (face = [3, 0, 1]) => `<svg class="face" viewBox="-1.15 -1.15 2.3 2.3" aria-hidden="true">${disc(face)}</svg>`;

// ---------- one drawing loop; a stage is made when it comes near and drawn while it is near
const stages = new Map();
const near = new IntersectionObserver(list => {
  for (const x of list) { const s = stages.get(x.target); s.on = x.isIntersecting; if (s.on && !s.made) { s.made = true; s.make?.(); } }
}, { root: document, rootMargin: "240px" }); // without a root the margin would not count inside a frame
const stage = (el, s) => { stages.set(el, s); near.observe(el); };
const land = new Image(); land.crossOrigin = "anonymous"; land.src = new URL("./land.png", import.meta.url).href;
const landed = land.decode().catch(() => null); let bare = false; // true where no globe can be drawn

function ball(id, options) { // null where WebGL2 is missing; the page then shows a plain disc
  const cv = $(id); let g = null;
  try { g = new Globe(cv, options); if (g.dead) g = null; } catch (err) { console.warn(err); }
  if (!g) { bare = true; cv.classList.add("flat"); return null; }
  landed.then(() => land.naturalWidth && g.setLand(land)); return g;
}
function pin(el, g, lat, lon) {
  const p = g.project(lat, lon); el.classList.toggle("flip", p.x > g.cv.clientWidth * 0.62);
  el.style.left = p.x.toFixed(1) + "px"; el.style.top = p.y.toFixed(1) + "px"; el.hidden = p.z < 0.05;
}

const fits = new Map(); // era strips: widths in proportion to years
const refit = new ResizeObserver(list => list.forEach(x => fits.get(x.target)?.()));
function eraStrip(el, from, to, extra = "") {
  const list = ERAS.map(([a, name], i) => ({ name, a: Math.max(a, from), b: Math.min(ERAS[i + 1]?.[0] ?? 2027, to) })).filter(e => e.b > e.a);
  if (to > 2027) list.push({ name: "以后", a: 2027, b: to });
  const pos = y => (y - from) / (to - from) * 100 + "%";
  el.innerHTML = list.map(e => `<span style="left:${pos(e.a)};width:calc(${pos(e.b)} - ${pos(e.a)})"><i>${e.name}</i></span>`).join("") + extra;
  const fit = () => { for (const s of el.querySelectorAll("span")) { const i = s.firstChild; i.hidden = false; i.className = ""; if (i.offsetWidth + 4 > s.offsetWidth) i.className = "up"; i.hidden = i.offsetWidth > s.offsetWidth || i.offsetHeight > s.clientHeight - parseFloat(getComputedStyle(s).paddingBottom); } }; // lying down, or else standing up, or else not at all
  fits.set(el, fit); refit.observe(el); fit();
}

// ---------- the long way back
const found = [], paint = [], dry = [], lane = new Runner(); // this run: its eclipses, strokes to paint and strokes painted
const all = [];                                        // every eclipse from 723 BC to AD 3000, once known
const trip = { at: 2000, shown: 2000, steps: 0, end: false, first: true, wet: 0, glow: [] };
let sunBall = null, broken = false;
eraStrip($("eras"), -722, 2000, "<b></b>");

function rewind() {
  found.length = paint.length = dry.length = 0; sunBall?.wipe();
  Object.assign(trip, { at: 2000, shown: 2000, end: false, wet: 0, glow: [], told: "" });
  lane.run({ days: -BACK, strokes: true }, m => {
    if (m.error) return trip.first ? refuse() : null;
    found.push(...m.eclipses); paint.push(...m.paint); trip.at = 2000 + m.t / 365.25; trip.steps = m.steps;
    if (trip.first) judge(m.end ? -Infinity : m.t);
    if (!m.end) return;
    trip.end = true; trip.ms = m.ms;
    if (trip.first) { trip.first = false; arrive(m); }
    trip.glow = shining();
  });
}
const shining = () => BOOK.map(b => live.get(b.n).hit).filter(Boolean).map(h => stroke(h.e, h.dT, 0.62, 0.015)).filter(Boolean); // the shadows the chronicle speaks of
function refuse() { // no engine: keep the results worked out beforehand and say so
  broken = true; for (const b of BOOK) mark(b, b.verdict); show(at.n, true);
  $("found").textContent = "你的浏览器没能运行计算程序。下面的对账是事先算好的。"; $("times").textContent = "";
  $("agree").textContent = "三十七条的结果是事先算好的，这次没能在你的设备上重算。"; $("print").textContent = "没有算成"; place();
  $("phases").parentElement.hidden = true; for (const b of rows.querySelectorAll(".redo")) b.disabled = true; // nothing here will ever move
}
stage($("top"), { // the whole first screen: on a phone the year goes on counting when the globe has scrolled away
  make() {
    sunBall = ball("sun", { ink: true, lat: 22, lon: 105, fit: 0.985 }); if (!sunBall) return;
    sunBall.drag({ onturn: () => { trip.held = true; } }); sunBall.onback = () => { paint.unshift(...dry.splice(0)); if (trip.end) trip.glow = shining(); };
  },
  draw() {
    trip.shown += (trip.at - trip.shown) * (trip.end ? 0.2 : 0.35); if (Math.abs(trip.at - trip.shown) < 0.6) trip.shown = trip.at;
    const y = Math.round(trip.shown), over = trip.end && trip.shown === trip.at, told = y + "|" + over;
    if (trip.told !== told) {
      trip.told = told; $("year").textContent = yearName(Math.max(y, -723)); $("era").textContent = eraOf(y); $("again").hidden = !over;
      $("eras").lastChild.style.width = clamp((2000 - trip.shown) / 2722, 0, 1) * 100 + "%";
      if (!broken) $("found").textContent = over ? `倒完了：${Math.round(trip.steps / 1e4)} 万步，遇到 ${num(found.length)} 次日食，用了 ${(trip.ms / 1000).toFixed(1)} 秒。${sunBall ? "球上每一道线，是一次日食的影子扫过的路；亮着的，是《春秋》写到的。" : ""}` : `已经倒了 ${num(trip.steps)} 步，每步五分之一天，遇到 ${num(found.length)} 次日食。`;
    }
    if (!sunBall) return;
    if (paint.length && !(calm && !trip.end)) { const some = paint.splice(0, 500); dry.push(...some); sunBall.paint(some, calm || trip.end ? 0 : 7); trip.wet = 40; } // not all at once: after a while in the background thousands may be waiting
    if (trip.wet > 0) { sunBall.fade(0.05); trip.wet--; }
    else if (over && trip.glow.length) sunBall.light(trip.glow.splice(0, calm ? 99 : 1)); // the chronicle's own shadows, one by one
    if (!trip.held && !calm && !over) { sunBall.lon = ((105 - 500 * clamp((trip.shown + 722) / 2722, 0, 1) + 900) % 360) - 180; sunBall.dirty = true; }
    sunBall.render();
  },
});
$("again").onclick = () => { const held = document.activeElement === $("again"); rewind(); if (held) $("top").querySelector(".btn").focus({ preventScroll: true }); }; // the button goes away until the run is over, and the focus must not go with it

// ---------- the book, one column per record, corrected in red
const live = new Map(), slips = $("slips"); // live: record -> result computed on this machine
const VERDICT = { match: "日子对上了", restored: "书上漏了日子，算出来补上", offday: "差一天", elsewhere: "日子对，曲阜看不见", none: "曲阜那时没有日食" };
const say = text => { $("say").textContent = text; }; // for screen readers
const inked = b => {
  if (b.verdict === "none") return `<s>${b.text}</s>`;
  if (b.verdict === "offday") return b.text.replace(b.gz, `<del>${b.gz}</del><ins>${b.on}</ins>`);
  if (b.verdict === "restored") return b.text.replace("月", `月<ins>${b.on}</ins>`);
  return b.text.replace(b.gz, `<mark>${b.gz}</mark>`);
};
slips.innerHTML = BOOK.map((b, i) => `<li style="--i:${i}"><button type="button" id="r${b.n}" class="wait ${b.verdict}" aria-pressed="false" aria-label="${reign(b)}，公元前 ${b.bc} 年，${b.text}${VERDICT[b.verdict]}">${sun(b.face)}<b>${b.bc}</b><span><i>${reign(b)}</i>${inked(b)}</span></button></li>`).join("");
const mark = (b, verdict) => { const c = $("r" + b.n).classList; c.remove("wait"); if (verdict !== b.verdict) c.add("differs"); };
const opened = new IntersectionObserver(([x]) => { // the red pen starts when the strip comes into view
  if (!x.isIntersecting) return; opened.disconnect(); slips.classList.add("open"); setTimeout(() => slips.classList.remove("pen"), 2600);
}, { threshold: 0.3 });
opened.observe(slips);

const sealed = b => K.jdnOf(-b.bc, 11, 15) - K.J2000 - 20; // once the run is past this day the record can be judged
function judge(t) {
  for (const b of BOOK) if (!live.has(b.n) && t < sealed(b)) {
    const q = A.check({ ...b, gi: b.gz ? K.ganzhiOf(b.gz) : -1 }, found, C);
    live.set(b.n, q); mark(b, q.verdict); if (b.n === at.n) show(at.n, true);
  }
}
function arrive(m) { // the first run has reached 723 BC
  all.push(...found);
  const agree = BOOK.every(b => live.get(b.n).verdict === b.verdict && (!b.on || live.get(b.n).hit.gz === b.on)), same = m.moon.every((v, i) => v === FACTS.moon[i]);
  $("agree").textContent = agree ? "三十七条都是刚才在你的设备上算的，和事先写在页面里的答案一致。" : "注意：你的设备算出来的，和事先写在页面里的答案不一样。";
  $("print").innerHTML = m.moon.map(v => `<span>${v}</span>`).join("");
  $("same").textContent = same ? "和写这一页时算出的逐位相同。" : "和写这一页时算出的不同，请以页面上写的为准。"; $("same").classList.toggle("bad", !same);
  rate(+$("rate").value); place();
  const on = new Runner(); on.run({ days: AHEAD }, m => { if (m.error) return; all.push(...m.eclipses); if (m.end) { trip.ahead = true; on.stop(); place(); } });
}

// ---------- one record: what was written, what was seen, where the shadow went
const at = { n: 2, t: 0, from: 0, peak: 0, to: 0, play: 0 }; let whereBall = null;
const timeAt = u => u < 0.5 ? at.from + (at.peak - at.from) * u * 2 : at.peak + (at.to - at.peak) * (u * 2 - 1); // the deepest moment sits in the middle of the strip
const placeOf = t => t < at.peak ? (t - at.from) / (at.peak - at.from) / 2 : 0.5 + (t - at.peak) / (at.to - at.peak) / 2;
const KIND = { T: "亮带里看到的是日全食，太阳整个被遮住。", A: "亮带里看到的是日环食，太阳只剩一圈光边。", H: "亮带里有的地方是日全食，有的地方是日环食。", P: "这一次，哪里都看不到全食。" };
const WAIT = () => broken ? "影子的位置要现场算，你的浏览器算不了。" : "正在往回倒，还没到这一年。", stored = b => b.mag > 0 && !live.has(b.n); // until the run gets there the picture stored with the page is shown
function show(n, quiet) {
  const b = BOOK[n - 1], q = live.get(n), h = q?.hit, rows = []; at.n = n;
  for (const x of slips.querySelectorAll("button")) { const on = x.id === "r" + n; x.setAttribute("aria-pressed", on); x.tabIndex = on ? 0 : -1; } // one stop for the Tab key, then the arrow keys
  $("who").textContent = `${reign(b)}，公元前 ${b.bc} 年`; $("text").innerHTML = b.text.replace(/[^，。、]+[，。、]/g, "<span>$&</span>"); $("verdict").textContent = VERDICT[b.verdict];
  $("note").textContent = b.note; $("note").hidden = !b.note;
  if (b.day) {
    const rise = b.horizon === "rise";
    rows.push(["日食那天", dateName(b.day)], ["干支", b.on]);
    if (b.mag > 0) rows.push(["曲阜时间", rise ? "日出时" : `约 ${clock(h?.hour ?? b.hour)}`], ["太阳高度", rise ? "刚出地平线" : `${b.alt}°`], ["缺了", b.dur && b.type !== "A" && b.mag >= 1 ? `全部，${b.n === 2 ? "最多" : ""}黑了 ${span(b.dur)}` : share(b.mag)]);
    else rows.push(["曲阜", "太阳整天都是圆的"]);
  } else {
    const s = q?.seen.filter(x => x.date.y === 1 - b.bc && x.L.mag >= 0.01) ?? [];
    rows.push(["那一年", !q ? broken ? "要现场算，你的浏览器算不了" : "正在算" : s.length ? `曲阜能看到的是 ${s.map(x => `${x.date.m} 月 ${x.date.d} 日，${x.gz}`).join("；")}` : "曲阜一次日食也看不到"]);
  }
  $("facts").innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");

  at.e = h?.e ?? null; at.dT = h?.dT ?? 0; at.seen = !!h && h.L.mag > 0; at.play = 0;
  $("when").disabled = !at.seen; $("phases").innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${q ? "" : "down"}">${sun(stored(b) && i === 4 ? b.face : undefined)}</i>`).join(""); // nine whole Suns are an answer; pale ones are still to come
  if (at.seen) {
    [at.from, at.to] = K.contacts(h.e, A.Q, h.dT, h.L); at.peak = h.L.t;
    $("phases").innerHTML = Array.from({ length: 9 }, (_, i) => {
      const t = timeAt(i / 8), up = K.lookAt(at.e, A.Q, at.dT, t).alt > -0.0099;
      return `<i class="${up ? "" : "down"}">${sun(A.face(at.e, A.Q, at.dT, t))}</i>`;
    }).join("");
    const go = !calm && !(quiet && at.played); at.t = go ? at.from : at.peak; if (go) at.play = at.played = 1;
  }
  moment();
  if (whereBall) { whereBall.e = at.e; whereBall.lag = K.turnOf(at.dT); whereBall.dirty = true; }
  $("path").textContent = bare ? "你的浏览器画不出地球仪，看不到影子走过的路。" : at.seen ? `月亮影子扫过的地方，越红缺得越多。${KIND[at.e.type]}细线圈住的，是此刻正看到日食的地方。` : at.e ? "月亮的影子从南边过去，没有碰到曲阜。"
    : !q ? WAIT() : b.gz ? "那一天，月亮的影子没有落到地球上。" : "那一年，月亮的影子没有到过曲阜。";
}
function moment() { // the sky, the clock and the shadow at time at.t
  at.moved = true;
  if (whereBall) { whereBall.t = at.seen ? at.t : -99; whereBall.dirty = true; }
  if (!at.seen) { const b = BOOK[at.n - 1]; $("clock").textContent = stored(b) ? `曲阜 ${clock(b.hour)}，${b.mag >= 1 && b.type !== "A" ? "全黑" : "缺了" + share(b.mag)}。这是事先算好的${broken ? "" : "，你的设备还没算到这一年"}。` : live.has(at.n) || broken ? "太阳是圆的。" : WAIT(); return; }
  const q = K.lookAt(at.e, A.Q, at.dT, at.t), alt = q.alt * 180 / Math.PI, h = K.localHour(at.e.t + at.t / 24, at.dT, A.QUFU.lon);
  $("when").value = placeOf(at.t) * 1000;
  $("clock").textContent = `曲阜 ${clock(h)}，${alt < -0.567 ? h < 12 ? "太阳还没出来" : "太阳已经落山" : q.L2 < 0 && q.m < -q.L2 ? "全黑" : q.mag >= 0.005 ? "缺了" + share(q.mag) : "太阳是圆的"}`; $("when").setAttribute("aria-valuetext", $("clock").textContent);
}
stage($("sky"), {
  draw(now) {
    if (at.play && at.open) { // from first contact to the deepest moment, slowing down towards it; it waits until most of the picture is on the screen
      const dt = Math.min(50, now - (at.last || now)), left = clamp((at.peak - at.t) / (at.peak - at.from), 0, 1);
      at.t += dt / 2600 * (at.peak - at.from + 0.02) * (0.35 + 1.3 * Math.sqrt(left)); if (at.t >= at.peak) { at.t = at.peak; at.play = 0; } moment();
    }
    at.last = now; const cv = $("sky"); if (!at.moved && cv.clientWidth === at.w) return; at.moved = false; at.w = cv.clientWidth;
    if (!at.seen) { const b = BOOK[at.n - 1], [x, y, k] = stored(b) ? b.face : [3, 0, 1]; return drawSky(cv, { x, y, k, alt: stored(b) ? b.alt : 55, u: 0.5 }); }
    const [x, y, k] = A.face(at.e, A.Q, at.dT, at.t);
    drawSky(cv, { x, y, k, alt: K.lookAt(at.e, A.Q, at.dT, at.t).alt * 180 / Math.PI, u: placeOf(at.t) });
  },
});
stage($("where"), {
  make() { whereBall = ball("where", { lat: 30, lon: 112, fit: 0.96 }); if (whereBall) { whereBall.drag(); whereBall.e = at.e; whereBall.lag = K.turnOf(at.dT); whereBall.t = at.seen ? at.t : -99; } else show(at.n, true); },
  draw() { if (whereBall?.render()) pin($("lu"), whereBall, A.QUFU.lat, A.QUFU.lon); },
});
const opens = new IntersectionObserver(([x]) => { at.open = x.intersectionRatio >= 0.6; at.last = 0; }, { threshold: [0, 0.6] }); opens.observe($("sky"));
$("when").oninput = e => { if (!at.seen) return; at.play = 0; at.t = timeAt(e.target.value / 1000); moment(); };

const centre = n => { // move only the strip, never the page
  const a = slips.getBoundingClientRect(), b = $("r" + n).getBoundingClientRect();
  slips.scrollBy({ left: b.left + b.width / 2 - a.left - a.width / 2, behavior: calm ? "auto" : "smooth" });
};
function only(kind) { // dim everything that is not of this kind
  slips.dataset.only = kind || "";
  for (const b of $("tally").querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.kind === kind);
  for (const b of BOOK) $("r" + b.n).classList.toggle("dim", !!kind && b.verdict !== kind);
}
const step = d => { only(null); show((at.n - 1 + d + 37) % 37 + 1); centre(at.n); };
const read = d => { step(d); say($("r" + at.n).getAttribute("aria-label")); }; $("prev").onclick = () => read(-1); $("next").onclick = () => read(1);
slips.onclick = e => { const b = e.target.closest("button"); if (b) show(+b.id.slice(1)); };
slips.onkeydown = e => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); step(d); $("r" + at.n).focus({ preventScroll: true }); } };
$("old").onclick = () => { only(null); show(4); centre(4); $("who").scrollIntoView({ behavior: calm ? "auto" : "smooth" }); };
$("tally").onclick = e => {
  const k = e.target.closest("button")?.dataset.kind; if (!k) return;
  if (slips.dataset.only === k) return only(null);
  only(k); const n = BOOK.find(b => b.verdict === k).n; show(n); centre(n);
};

// ---------- how much slower: the slider is also the axis of the chart below it
const TOP = 3.4, pct = ms => ms / TOP * 100 + "%", RANGES = BOOK.filter(b => b.range); let earthBall = null;
$("bars").innerHTML = RANGES.map(b => `<i title="${reign(b)}：${b.range.map(v => v.toFixed(2)).join(" 到 ")}" style="left:${pct(b.range[0])};width:${pct(b.range[1] - b.range[0])}"></i>`).join("")
  + `<u style="left:${pct(FACTS.whole[0])};width:${pct(FACTS.whole[1] - FACTS.whole[0])}"></u><b></b>`;
function rate(ms) {
  $("ms").textContent = ms.toFixed(2); $("bars").lastChild.style.left = pct(ms); let ok = 0;
  RANGES.forEach((b, i) => { const yes = ms >= b.range[0] && ms <= b.range[1]; ok += yes; $("bars").children[i].className = yes ? "" : "out"; });
  $("agrees").textContent = ok === RANGES.length ? `${RANGES.length} 条都看得见` : `${RANGES.length} 条里 ${ok} 条看得见`;
  const e = live.get(2)?.hit?.e ?? REAL; // until the run gets there, the one stored with the page
  const c = A.cOf(ms), dT = K.deltaT(e.t, c), L = K.local(e, A.Q, dT), whole = L.central && L.total;
  $("shadow").classList.toggle("whole", whole); // the section goes dark with the city
  $("miss").textContent = whole ? `曲阜全黑，${span(L.dur)}` : `全食带离曲阜 ${num(Math.round(A.miss(e, c) / 10) * 10)} 公里`;
  $("rate").setAttribute("aria-valuetext", `${ms.toFixed(2)} 毫秒，${$("miss").textContent}，${$("agrees").textContent}`);
  $("lu2").textContent = whole ? "曲阜：既" : L.mag > 0 ? `曲阜：缺 ${cut(L.mag)}` : "曲阜：没有日食";
  if (earthBall) { earthBall.e = e; earthBall.lag = K.turnOf(dT); earthBall.dirty = true; }
}
let ride = 0; // the page can drag the slider itself; a hand on it takes over
$("rate").oninput = e => { ride++; rate(+e.target.value); };
$("auto").onclick = () => {
  const el = $("rate"), from = Math.abs(el.value - A.MS) < 0.06 ? 0 : +el.value, t0 = performance.now(), me = ++ride, put = v => { el.value = v; rate(v); };
  $("earth").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: innerWidth < 900 ? "start" : "nearest" }); // on a phone the number and the slider sit below the globe
  if (calm) return put(A.MS);
  requestAnimationFrame(function go(now) { if (me !== ride) return; const u = clamp((now - t0) / 5200, 0, 1); put(from + (A.MS - from) * (1 - (1 - u) ** 2.4)); if (u < 1) requestAnimationFrame(go); });
};
stage($("earth"), {
  make() { earthBall = ball("earth", { lat: 34, lon: 76, fit: 0.985 }); earthBall?.drag(); rate(+$("rate").value); },
  draw() { if (earthBall?.render()) pin($("lu2"), earthBall, A.QUFU.lat, A.QUFU.lon); },
});

// ---------- take something away and run it all again
const slip = h => h === null ? "那个月没有日食" : Math.abs(h) < 0.01 ? "几乎没变" : `${h > 0 ? "晚" : "早"} ${Math.abs(h) < 1 ? Math.round(Math.abs(h) * 60) + " 分钟" : Math.abs(h).toFixed(1) + " 小时"}`;
const AGREED = BOOK.filter(b => b.verdict === "match"), BEST = AGREED.length, rows = $("cases"), REAL = FACTS.without.none.e, realLine = K.centreLine(REAL, K.deltaT(REAL.t, C), 0.05);
const fate = Object.fromEntries(CASES.map(k => [k.key, FACTS.without[k.key].e])); // what becomes of the eclipse of 709 BC
let altBall = null, spare = null, busy = false, slide = null, touched = false;
rows.innerHTML = CASES.map(k => {
  const w = FACTS.without[k.key], none = k.key === "none";
  return `<li id="c-${k.key}"><button type="button" class="name" aria-pressed="false">${k.name}</button><em><i style="width:${w.hits / BEST * 100}%"></i></em><b>${w.hits}</b><small>${none ? "真正的那一次" : slip(w.slip)}</small><button type="button" class="redo"><span class="vh">${none ? "" : "拿掉"}${k.name}，</span><span>重新算</span></button></li>`;
}).join("");
const wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const wound = e => { const turn = (e.t - REAL.t) * K.SPIN * 2 * Math.PI; return { ...e, mu: [REAL.mu[0] + turn + wrap(e.mu[0] - REAL.mu[0] - turn), e.mu[1], e.mu[2]] }; }; // full turns kept, so a late shadow slides west all the way round
const blend = (a, b, u) => Object.fromEntries(["x", "y", "d", "mu", "l1", "l2"].map(k => [k, a[k].map((v, i) => v + (b[k][i] - v) * u)]).concat([["f1", a.f1 + (b.f1 - a.f1) * u], ["f2", a.f2 + (b.f2 - a.f2) * u]]));
function aim(e) { // look at the middle of the path, and halfway to Qufu if that is not too far
  if (!e) return [34, 100];
  const near = Math.min(1, 0.97 / Math.abs(e.gamma)), p = K.axisPoint({ ...e, x: e.x.map(v => v * near), y: e.y.map(v => v * near) }, K.deltaT(e.t, C), 0), r = Math.PI / 180;
  const v = ([a, b]) => [Math.cos(a * r) * Math.cos(b * r), Math.cos(a * r) * Math.sin(b * r), Math.sin(a * r)], m = v(p), q = v([A.QUFU.lat, A.QUFU.lon]);
  const s = m[0] * q[0] + m[1] * q[1] + m[2] * q[2] > -0.1 ? m.map((x, i) => x + q[i]) : m; return [clamp(Math.atan2(s[2], Math.hypot(s[0], s[1])) / r, -58, 58), Math.atan2(s[1], s[0]) / r];
}
function take(key) { // where the shadow of 709 BC falls without this
  const k = CASES.find(k => k.key === key), e = fate[key], km = e && A.miss(e, C);
  for (const li of rows.children) { const on = li.id === "c-" + key; li.classList.toggle("on", on); li.firstChild.setAttribute("aria-pressed", on); }
  $("went").innerHTML = `<b>${key === "none" ? "" : "拿掉"}${k.name}</b>${k.went}${km === null ? "" : km === 0 ? `${key === "none" ? "正好" : "照样"}盖住曲阜。` : `最近处离曲阜 ${num(Math.round(km / 10) * 10)} 公里。`}`;
  if (!altBall) return;
  altBall.lag = K.turnOf(K.deltaT(REAL.t, C)); altBall.turnTo(...aim(e), calm); const to = e && wound(e), from = altBall.e;
  if (calm || !from) { altBall.e = to; altBall.show = 1; slide = null; } else slide = { from: altBall.show < 0.05 && to ? to : from, to: to ?? from, a: altBall.show, b: to ? 1 : 0, t0: performance.now() };
}
rows.onclick = e => {
  const li = e.target.closest("li"), btn = e.target.closest(".redo"); if (!li) return;
  const k = CASES.find(k => "c-" + k.key === li.id); touched = true; if (!li.classList.contains("on")) take(k.key);
  if (!btn || busy) return;
  const got = [], others = rows.querySelectorAll(".redo"), word = btn.lastChild, [bar, count, small] = ["i", "b", "small"].map(q => li.querySelector(q)), was = [bar.style.width, count.textContent, small.textContent];
  const put = (w, n, t) => { bar.style.width = w; count.textContent = n; small.textContent = t; }, tally = () => { const r = A.score(AGREED, got, C); return [r, r.hits / BEST * 100 + "%", r.hits]; };
  busy = true; spare = spare || new Runner(); li.classList.add("run"); word.textContent = "0%"; put(0, "…", "公元 2000 年"); for (const b of others) b.disabled = b !== btn;
  const done = text => { busy = false; li.classList.remove("run"); word.textContent = text; for (const b of others) b.disabled = false; setTimeout(() => { if (!li.classList.contains("run")) word.textContent = "重新算"; }, 4000); };
  spare.run({ days: -BACK, drop: k.drop, flags: k.flags, after: 365.25 * 2470 }, m => {
    if (m.error) { spare.stop(); spare = null; put(...was); return done("没算成"); } // the next try gets a new worker
    got.push(...m.eclipses); word.textContent = Math.floor(m.part * 100) + "%"; li.style.setProperty("--p", m.part);
    if (!m.end) return m.t > sealed(BOOK[BOOK.length - 1]) ? put(0, "…", yearName(Math.round(2000 + m.t / 365.25))) : put(...tally().slice(1), yearName(Math.round(2000 + m.t / 365.25))); // once in the book's own years the count goes up record by record
    const [r, w, n] = tally(); put(w, n, k.key === "none" ? was[2] : slip(r.slip)); fate[k.key] = r.e; done(`${(m.ms / 1000).toFixed(1)} 秒`); say(`${k.key === "none" ? "" : "拿掉"}${k.name}：对得上 ${r.hits} 条。`);
    if (li.classList.contains("on")) take(k.key);
  });
};
stage($("alter"), {
  make() {
    altBall = ball("alter", { lat: 47, lon: 96, fit: 0.985 }); altBall?.drag(); take(calm ? "jupiter" : "none");
    const watched = new IntersectionObserver(([x]) => { // first the real path, then Jupiter goes and the shadow with it
      if (!x.isIntersecting) return; watched.disconnect(); setTimeout(() => { if (!touched) take("jupiter"); }, 1300);
    }, { threshold: 0.7 }); if (!calm) watched.observe($("alter"));
  },
  draw(now) {
    if (!altBall) return; altBall.ease(0.07);
    if (slide) { const u = clamp((now - slide.t0) / 1500, 0, 1), k = u * u * (3 - 2 * u); altBall.e = blend(slide.from, slide.to, k); altBall.show = slide.a + (slide.b - slide.a) * k; altBall.dirty = true; if (u === 1) slide = null; }
    if (!altBall.render()) return; pin($("lu3"), altBall, A.QUFU.lat, A.QUFU.lon);
    let d = "", up = false; for (const p of realLine) { const q = altBall.project(p[0], p[1]); if (q.z < 0.02) { up = false; continue; } d += `${up ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; up = true; } $("trace").setAttribute("d", d);
  },
});

// ---------- what the book left out: one small Sun per eclipse, further right the more was eaten
const field = $("swarm"), SUNS = [...SEEN].sort((a, b) => a.mag - b.mag); let hot = -1;
const about = s => `${dateName(s.day)}，${s.mag >= 1 ? "全食" : `缺了${share(s.mag)}`}。${s.n ? `见${reign(BOOK[s.n - 1])}` : "书上没有"}。`;
function swarm() {
  const W = field.clientWidth; if (!W) return;
  const r = clamp(W / 66, 7, 18), gap = 2 * r + 2, pad = r + 2;
  SUNS.forEach((s, n) => { // nearest free place to the middle line
    s.x = pad + clamp(s.mag, 0, 1) * (W - 2 * pad);
    for (let k = 0; ; k++) { s.y = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * gap / 2; if (SUNS.slice(0, n).every(p => (p.x - s.x) ** 2 + (p.y - s.y) ** 2 >= gap * gap * 0.98)) break; }
  });
  const top = Math.min(...SUNS.map(s => s.y)) - r - 3, H = Math.max(...SUNS.map(s => s.y)) + r + 3 - top; for (const s of SUNS) s.y -= top;
  field.setAttribute("viewBox", `0 0 ${W} ${H}`); field.style.height = H + "px";
  const post = (m, t) => { const x = (pad + m * (W - 2 * pad)).toFixed(1); return `<line x1="${x}" x2="${x}" y1="0" y2="${(H + 6).toFixed(1)}"/><text x="${x}" y="${(H + 22).toFixed(1)}">${t}</text>`; }; // where the three numbers below draw their lines
  field.innerHTML = `<g>${post(0.25, "四分之一")}${post(0.9, "九成")}</g>` + SUNS.map((s, i) => `<g class="${s.n ? "yes" : "no"}${i === hot ? " hot" : ""}"><circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${r}"/>${gone(s.face) ? "" : disc(s.face, r * 0.86, s.x, s.y)}</g>`).join("");
}
const resized = new ResizeObserver(swarm); resized.observe(field);
function tell(i) { if (i === hot || i < 0) return; if (hot >= 0) field.children[hot + 1].classList.remove("hot"); hot = i; field.children[i + 1].classList.add("hot"); $("which").textContent = about(SUNS[i]); field.setAttribute("aria-valuenow", i + 1); field.setAttribute("aria-valuetext", about(SUNS[i])); }
field.onpointermove = field.onpointerdown = e => { // small targets, so take the nearest one
  const b = field.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = -1, d = 900;
  SUNS.forEach((s, i) => { const q = (s.x - x) ** 2 + (s.y - y) ** 2; if (q < d) { d = q; best = i; } }); tell(best);
};
field.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); tell(clamp(hot + d, 0, SUNS.length - 1)); } };
addEventListener("claude:export", e => e.detail.setRows("#slips", BOOK.map(b => ({ "哪一年": `${reign(b)}，公元前 ${b.bc} 年`, "原文": b.text, "结果": VERDICT[b.verdict], "日食那天": b.day ? `${dateName(b.day)}，${b.on}` : "", "曲阜食分": b.mag ?? "", "说明": b.note }))));
addEventListener("claude:export", e => e.detail.setRows("#swarm", SEEN.map(s => ({ "日期": dateName(s.day), "食分": s.mag, "《春秋》": s.n ? BOOK[s.n - 1].text : "没有写" }))));

// ---------- over your own head
const NOW = Date.now() / 86400000 + 2440587.5 - K.J2000, CHINA = /Shanghai|Hong_Kong|Macau|Taipei/; let youBall = null;
const slack = t => { const n = Math.max(0, (t - NOW) / 365.25); return 0.0508 * n ** 1.5 * Math.sqrt(1 + n / 2500); }; // how far (s) a forecast of the Earth's rotation may be off: one standard error, the formula NASA uses
const here = { name: "北京", lat: 39.91, lon: 116.40, zone: "Asia/Shanghai" };
$("city").innerHTML = Object.entries(CITIES).map(([g, list]) => `<optgroup label="${g}">${list.map(c => `<option value="${c[0]}"${c[0] === here.name ? " selected" : ""}>${c[0]}</option>`).join("")}</optgroup>`).join("");
const clocks = {}, clockOf = zone => clocks[zone] || (clocks[zone] = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }));
const legal = x => here.zone && x.e.t > (here.zone === "Asia/Shanghai" ? -18354.5 : -36525); // clocks on the wall since 1900 (one clock for all of China only since October 1949), the Sun before that and on open ground
function civil(x, shift = 0) { // local day and hour, `shift` hours after the deepest moment
  const ut = K.J2000 + x.e.t + (x.L.t + shift) / 24 - x.dT / 86400;
  if (legal(x)) { const p = {}; for (const q of clockOf(here.zone).formatToParts((ut - 2440587.5) * 864e5)) p[q.type] = +q.value; return { day: [p.year, p.month, p.day], hour: p.hour + p.minute / 60 + p.second / 3600 }; }
  const d = ut + here.lon / 360 + 0.5, c = K.calendar(Math.floor(d)); return { day: [c.y, c.m, c.d], hour: d % 1 * 24 };
}
function place() {
  $("spot").textContent = here.name; youBall?.turnTo(clamp(here.lat - 6, -60, 60), here.lon, calm);
  if (broken) { $("turnNext").textContent = $("turnLast").textContent = "这一节要现场算，你的浏览器算不了"; $("soon").innerHTML = ""; $("how").hidden = $("soon").previousElementSibling.hidden = true; return; }
  if (trip.first) return; // still on the way back
  const s = K.site(here.lat, here.lon), seen = all.map(e => { const dT = known(e.t); return { e, dT, L: K.local(e, s, dT) }; }).filter(x => x.L.mag >= 0.01).sort((a, b) => a.e.t - b.e.t);
  const dark = seen.filter(x => x.L.central && x.L.total), next = dark.find(x => x.e.t > NOW), last = dark.filter(x => x.e.t <= NOW).pop();
  const sure = x => x.e.t < NOW || [-1, 1].every(k => { const L = K.local(x.e, s, x.dT + k * slack(x.e.t)); return L.central && L.total; }); // would it still be total here if the Earth turned a little faster or slower?
  const era = x => (CHINA.test(here.zone) ? "" : "时当中国") + eraOf(civil(x).day[0]).replace(/^.$/, "$&代");
  const when = x => x.e.t > -36525 ? `${legal(x) ? "" : "当地太阳时 "}${clock(civil(x, -x.L.dur / 7200).hour, 1)} 起，` : `${era(x)}，`;
  const line = x => `<b>${dateName(civil(x).day)}</b><span>${!sure(x) ? "说不准：地球自转稍有快慢就会错过" : x.e.t > 54786.5 ? `全黑约 ${Math.max(1, Math.round(x.L.dur / 60))} 分钟` : `${when(x)}全黑 ${span(x.L.dur)}`}</span>`; // after 2150 the clock time is no longer good to the minute
  $("turnNext").innerHTML = next ? line(next) : trip.ahead ? "<b>公元 3000 年以前没有</b><span>照现在推算。地球自转稍有快慢，也可能有</span>" : "<b>正在往后算</b>";
  $("turnLast").innerHTML = last ? line(last) : "<b>春秋以来没有过</b>";
  const drawn = "，球上画的就是它的影子"; $("turnNext").previousElementSibling.textContent = "下一次日全食" + (next ? drawn : ""); $("turnLast").previousElementSibling.textContent = "上一次日全食" + (!next && last && trip.ahead ? drawn : "");
  $("soon").innerHTML = seen.filter(x => x.e.t > NOW).slice(0, 4).map(x => `<li>${sun(A.face(x.e, s, x.dT, x.L.t))}<span>${dateName(civil(x).day)}</span><small>${x.L.central ? x.L.total ? "全食" : "环食" : `缺 ${cut(x.L.mag)}`}</small></li>`).join("");
  const past = dark.filter(x => x.e.t <= NOW).length, ahead = dark.filter(x => x.e.t > NOW), loose = ahead.filter(x => !sure(x)).length;
  $("times").innerHTML = !trip.ahead ? "正在往后算到公元 3000 年。" : `${next ? `<span class="near">${here.name}的下一次日全食：${dateName(civil(next).day)}${sure(next) ? "" : "，说不准"}。</span>` : ""}从春秋到今天，${here.name}${past ? `有过 ${past} 次日全食` : "一次日全食也没有过"}。照现在推算，到公元 3000 年${ahead.length ? `还有 ${ahead.length} 次${loose ? `，${loose === ahead.length ? "" : `其中 ${loose} 次`}说不准，画成空心的` : ""}` : "一次也没有"}。`;
  eraStrip($("dark"), -722, 3000, dark.map(x => `<b class="${sure(x) ? "" : "maybe"}" title="${dateName(civil(x).day)}" style="left:clamp(9px, ${((x.e.t / 365.25 + 2722) / 3722 * 100).toFixed(2)}%, 100% - 9px)"></b>`).join(""));
  if (youBall) { const x = next || last; youBall.e = x?.e ?? null; if (x) youBall.lag = K.turnOf(x.dT); youBall.dirty = true; }
}
stage($("you"), {
  make() {
    youBall = ball("you", { lat: 30, lon: 105, fit: 0.985 });
    youBall?.drag({ onpick(lat, lon) { Object.assign(here, { name: "这里", lat, lon, zone: null }); if (!$("spotted")) $("city").insertAdjacentHTML("beforeend", `<option value="?" id="spotted">球上的这一点</option>`); $("city").value = "?"; place(); } }); $("tap").hidden = !youBall; place();
  },
  draw() { if (!youBall) return; youBall.ease(0.14); if (youBall.render()) pin($("spot"), youBall, here.lat, here.lon); },
});
$("city").onchange = e => { const c = Object.values(CITIES).flat().find(c => c[0] === e.target.value); if (c) { $("spotted")?.remove(); [here.name, here.lat, here.lon, here.zone] = c; place(); say(`${here.name}，下一次日全食：${$("turnNext").textContent}。上一次：${$("turnLast").textContent}。`); } };

$("soon").innerHTML = `<li>${sun()}<span>正在算</span><small>&nbsp;</small></li>`.repeat(4);
show(2); rate(+$("rate").value); swarm(); eraStrip($("dark"), -722, 3000); rewind();
addEventListener("pageshow", () => { rate(+$("rate").value); if ($("city").value !== here.name) $("city").onchange({ target: $("city") }); }); // on the way back Chrome refills the slider and the menu after this script has run, and tells nobody
requestAnimationFrame(function loop(now) { for (const s of stages.values()) if (s.on) s.draw?.(now); requestAnimationFrame(loop); });

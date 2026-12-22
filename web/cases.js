// Things the page can take out of the solar system. drop: bodies set to zero mass (index in
// start.js); flags: forces left on (1 relativity, 2 Earth's bulge, 4 Moon's figure, 8 tides).
export const CASES = [
  { key: "none", name: "什么都不拿", drop: [], flags: 15 },
  { key: "jupiter", name: "木星", drop: [5], flags: 15 },
  { key: "venus", name: "金星", drop: [2], flags: 15 },
  { key: "bulge", name: "地球赤道的鼓包", drop: [], flags: 13 },
  { key: "tide", name: "潮汐", drop: [], flags: 7 },
  { key: "gr", name: "广义相对论", drop: [], flags: 14 },
  { key: "saturn", name: "土星", drop: [6], flags: 15 },
  { key: "mercury", name: "水星", drop: [1], flags: 15 },
  { key: "figure", name: "月球不够圆的部分", drop: [], flags: 11 },
  { key: "mars", name: "火星", drop: [4], flags: 15 },
  { key: "outer", name: "天王星、海王星、冥王星", drop: [7, 8, 9], flags: 15 },
];

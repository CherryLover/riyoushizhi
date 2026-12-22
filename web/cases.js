// Things the page can take out of the solar system. drop: bodies set to zero mass (index in
// start.js); flags: forces left on (1 relativity, 2 Earth's bulge, 4 Moon's figure, 8 tides).
// (Without tides only their push on the Moon goes; the Earth still slows down as measured.)
// went: where the total eclipse of 709 BC then goes, read off the computed paths (data/without.json)
// against today's borders; the page adds how far that is from Qufu.
export const CASES = [
  { key: "none", name: "什么都不拿", drop: [], flags: 15,
    went: "从西班牙扫过西伯利亚和蒙古，" },
  { key: "jupiter", name: "木星", drop: [5], flags: 15,
    went: "那个月没有日食，月亮的影子没有落到地球上。" },
  { key: "venus", name: "金星", drop: [2], flags: 15,
    went: "月影只擦过南太平洋和南美洲南端，哪里都没有全食。" },
  { key: "bulge", name: "地球赤道的鼓包", drop: [], flags: 13,
    went: "影子落在地球另一面，从墨西哥和美国南部跨过大西洋，到了西非，" },
  { key: "tide", name: "潮汐推月亮的力", drop: [], flags: 7,
    went: "影子从中亚扫过蒙古和西伯利亚，" },
  { key: "gr", name: "广义相对论", drop: [], flags: 14,
    went: "影子从爱尔兰扫过阿富汗和印度，停在老挝，" },
  { key: "saturn", name: "土星", drop: [6], flags: 15,
    went: "影子扫过西伯利亚和黑龙江，从日本北部出海，" },
  { key: "mercury", name: "水星", drop: [1], flags: 15,
    went: "影子扫过吉林和朝鲜，到了日本，" },
  { key: "figure", name: "月球不够圆的部分", drop: [], flags: 11,
    went: "影子扫过天津，从胶东出海，" },
  { key: "mars", name: "火星", drop: [4], flags: 15,
    went: "影子扫过渤海，擦过韩国南端，到了九州，" },
  { key: "outer", name: "天王星、海王星、冥王星", drop: [7, 8, 9], flags: 15,
    went: "影子几乎没动，" },
];

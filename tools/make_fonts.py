"""Cut the two display faces down to the characters the page really sets in them.
usage: make_fonts.py NotoSerifSC-variable.ttf ZhuqueFangsong-Regular.ttf   -> web/fonts/song.woff2, fang.woff2
Body text uses the reader's own system face, so nothing else is needed."""
import re, sys, os
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
read = lambda p: open(os.path.join(root, p), encoding="utf-8").read()
html, places, book = read("web/index.html"), read("web/places.js"), read("data/chunqiu.mjs")
strip = lambda s: re.sub(r"<[^>]+>", "", s)
song = "".join(strip(m) for m in re.findall(r"<h[12]\b.*?</h[12]>|<b\b.*?</b>", html, re.S))
song += re.search(r"ERAS = (.*?);", places, re.S).group(1) + "公元前年月日以没有正在往后算春秋来过照现推0123456789.,±/%，…- "
fang = "".join(m for m in re.findall(r'\d+, "[^"]+", \d+, \d+, "([^"]*)"', book))
fang += "隐桓庄闵僖文宣成襄昭定哀公元一二三四五六七八九十年甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥，。、：；“”？！《》"

def cut(font, text, out, features):
    o = subset.Options(); o.flavor = "woff2"; o.layout_features = features; o.name_IDs = [0, 1, 2, 13, 14]; o.notdef_outline = True; o.hinting = False
    s = subset.Subsetter(o); s.populate(text=text); s.subset(font)
    have = set(font.getBestCmap()); lost = sorted({c for c in text if ord(c) > 32 and ord(c) not in have})
    path = os.path.join(root, "web/fonts", out); os.makedirs(os.path.dirname(path), exist_ok=True); subset.save_font(font, path, o)
    print(out, len(have), "glyphs", os.path.getsize(path), "bytes", "MISSING " + "".join(lost) if lost else "")

f = TTFont(sys.argv[1]); cut(instantiateVariableFont(f, {"wght": 900}), song, "song.woff2", ["kern", "liga", "locl"])
cut(TTFont(sys.argv[2]), fang, "fang.woff2", ["vert", "vrt2", "locl"])

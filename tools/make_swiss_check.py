"""An outside opinion on what each place saw: Swiss Ephemeris (its built-in Moshier theory, which
shares nothing with our engine), told to use the same Delta T.   -> data/swiss_check.json
usage: make_swiss_check.py eclipses.json   (our own eclipses, only for dates and Delta T), written by
node --input-type=module -e 'import { eclipses } from "./tools/run.mjs"; import fs from "fs"; fs.writeFileSync("eclipses.json", JSON.stringify([...await eclipses(-365.25*2723), ...await eclipses(365.25*1001)]))'
"""
import json, os, sys, swisseph as swe
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
E = sorted(json.load(open(sys.argv[1])), key=lambda e: e["t"]); C = 1.77 * 36525 / 2000  # the page's slowdown
QUFU = ("曲阜", 35.60, 117.00)
CITIES = [("北京", 39.91, 116.40), ("上海", 31.23, 121.47), ("乌鲁木齐", 43.83, 87.62), ("悉尼", -33.87, 151.21), ("开罗", 30.04, 31.24), ("纽约", 40.71, -74.01), ("布宜诺斯艾利斯", -34.60, -58.38), ("新加坡", 1.29, 103.85)]
out = []
def ask(e, place, dT):
    name, lat, lon = place; swe.set_delta_t_userdef(dT / 86400); ut = 2451545.0 + e["t"] - dT / 86400
    flag, t, a = swe.sol_eclipse_when_loc(ut - 1, (lon, lat, 0), swe.FLG_MOSEPH)
    if abs(t[0] - ut) > 0.3: return
    # only where the whole eclipse is above the horizon, so that both sides mean the same moment
    if not (flag & swe.ECL_MAX_VISIBLE and flag & swe.ECL_1ST_VISIBLE and flag & swe.ECL_4TH_VISIBLE): return
    tt = lambda x: round((x - ut) * 24, 5)  # hours from our greatest eclipse
    out.append({"t": round(e["t"], 4), "dT": round(dT, 2), "place": name, "lat": lat, "lon": lon, "mag": round(a[0], 4), "alt": round(a[5], 1),
                "peak": tt(t[0]), "first": tt(t[1]), "last": tt(t[4]), "total": round((t[3] - t[2]) * 86400, 1) if t[2] else 0})
for e in E:
    y = 2000 + e["t"] / 365.25
    if -722 < y < -479: ask(e, QUFU, C * ((e["t"] + 65744.5) / 36525) ** 2)
    if 1900 < y < 2100:
        for c in CITIES: ask(e, c, 65.0)
json.dump(out, open(os.path.join(ROOT, "data/swiss_check.json"), "w"), ensure_ascii=False, separators=(",", ":")); print(len(out), "local eclipses;", sum(o["place"] == "曲阜" for o in out), "at Qufu;", sum(o["total"] > 0 for o in out), "central")

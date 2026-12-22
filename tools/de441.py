"""Read JPL DE441 over HTTP range requests, without downloading the 3 GB file.

Only used for (1) the initial state at J2000 and (2) checking our own integration.
The web page never sees anything from here except the J2000 state and the masses.

  python de441.py init   out.json              states of 11 bodies at JD 2451545.0 TDB
  python de441.py sample out.json JD [JD ...]  same, at arbitrary dates
  python de441.py window out.bsp-like.npz JD0 JD1   Sun/EMB/Earth/Moon Chebyshev records
"""
import json, struct, sys, os, subprocess, tempfile
import numpy as np

URL = "https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de441.bsp"
AU = 149597870.700  # km
T0 = 2451545.0


def get_many(ranges):
    """Fetch many inclusive byte ranges with one curl process: parallel, connections reused."""
    ranges = list(ranges)
    out = [None] * len(ranges)
    todo = list(range(len(ranges)))
    for attempt in range(5):
        with tempfile.TemporaryDirectory() as d:
            cfg = os.path.join(d, "cfg")
            with open(cfg, "w") as f:
                f.write("\nnext\n".join(
                    f'silent\nfail\nmax-time = 50\nurl = "{URL}"\nrange = "{ranges[i][0]}-{ranges[i][1]}"\noutput = "{d}/{i}"'
                    for i in todo) + "\n")
            subprocess.run(["curl", "--parallel", "--parallel-max", "6", "-K", cfg], capture_output=True)
            for i in todo:
                p = os.path.join(d, str(i))
                if os.path.exists(p) and os.path.getsize(p) == ranges[i][1] - ranges[i][0] + 1:
                    out[i] = open(p, "rb").read()
        todo = [i for i in todo if out[i] is None]
        if not todo:
            return out
    raise IOError(f"{len(todo)} ranges failed, first {ranges[todo[0]]}")


def get(a, b):
    return get_many([(a, b)])[0]


class Remote:
    def __init__(self):
        head = get(0, 1023)
        assert head[:7] == b"DAF/SPK", head[:8]
        nd, ni = struct.unpack("<ii", head[8:16])
        fward = struct.unpack("<i", head[76:80])[0]
        self.segs = []
        rec = fward
        while rec:
            r = get((rec - 1) * 1024, rec * 1024 - 1)
            nxt, _, n = struct.unpack("<3d", r[:24])
            for i in range(int(n)):
                o = 24 + i * 8 * (nd + (ni + 1) // 2)
                et0, et1 = struct.unpack("<2d", r[o:o + 16])
                tgt, ctr, frame, typ, a0, a1 = struct.unpack("<6i", r[o + 16:o + 40])
                self.segs.append(dict(et0=et0, et1=et1, tgt=tgt, ctr=ctr, frame=frame, typ=typ, a0=a0, a1=a1))
            rec = int(nxt)
        for s, t in zip(self.segs, get_many([((s["a1"] - 4) * 8, s["a1"] * 8 - 1) for s in self.segs])):
            s["init"], s["intlen"], s["rsize"], s["n"] = struct.unpack("<4d", t)
            s["rsize"], s["n"] = int(s["rsize"]), int(s["n"])

    def seg(self, tgt, jd):
        et = (jd - T0) * 86400.0
        for s in self.segs:
            if s["tgt"] == tgt and s["et0"] <= et <= s["et1"]:
                return s
        raise KeyError((tgt, jd))

    def span(self, s, i0, i1):
        return ((s["a0"] - 1 + i0 * s["rsize"]) * 8, (s["a0"] - 1 + (i1 + 1) * s["rsize"]) * 8 - 1)

    def states(self, wanted):
        """[(target, jd)] -> [(km, km/s)] relative to each segment's centre"""
        spans, ets = [], []
        for tgt, jd in wanted:
            s = self.seg(tgt, jd)
            et = (jd - T0) * 86400.0
            i = min(int((et - s["init"]) // s["intlen"]), s["n"] - 1)
            spans.append(self.span(s, i, i)); ets.append(et)
        return [cheb(np.frombuffer(b, "<f8"), et) for b, et in zip(get_many(spans), ets)]


def cheb(rec, et):
    mid, rad = rec[0], rec[1]
    c = rec[2:].reshape(3, -1)
    x = (et - mid) / rad
    n = c.shape[1]
    T = np.zeros(n); U = np.zeros(n)
    T[0] = 1; T[1] = x; U[1] = 1
    for k in range(2, n):
        T[k] = 2 * x * T[k - 1] - T[k - 2]
        U[k] = 2 * x * U[k - 1] + 2 * T[k - 1] - U[k - 2]
    return c @ T, (c @ U) / rad


NAMES = ["sun", "mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "moon"]
SEG = [10, 1, 2, 399, 4, 5, 6, 7, 8, 9, 301]


def barycentric(rem, jds):
    tg = SEG + [3]
    got = rem.states([(t, jd) for jd in jds for t in tg])
    res = []
    for k, jd in enumerate(jds):
        st = dict(zip(tg, got[k * len(tg):(k + 1) * len(tg)]))
        out = {}
        for name, t in zip(NAMES, SEG):
            p, v = st[t]
            if t in (399, 301):
                p, v = p + st[3][0], v + st[3][1]
            out[name] = [*(p / AU), *(v / AU * 86400.0)]
        res.append(dict(jd=jd, bodies=out))
    return res


if __name__ == "__main__":
    cmd, out = sys.argv[1], sys.argv[2]
    rem = Remote()
    if cmd in ("init", "sample"):
        jds = [T0] if cmd == "init" else [float(x) for x in sys.argv[3:]]
        res = barycentric(rem, jds)
        json.dump(res[0] if cmd == "init" else res, open(out, "w"), indent=1)
        print("wrote", out, len(res), "epochs")
    elif cmd == "window":
        jd0, jd1 = float(sys.argv[3]), float(sys.argv[4])
        jobs = []
        for t in (10, 3, 399, 301):
            s = rem.seg(t, jd0)
            i0 = int(((jd0 - T0) * 86400.0 - s["init"]) // s["intlen"])
            i1 = int(((jd1 - T0) * 86400.0 - s["init"]) // s["intlen"])
            step = max(1, 1_000_000 // (s["rsize"] * 8))
            jobs += [(t, s, a, min(a + step - 1, i1)) for a in range(i0, i1 + 1, step)]
        got = get_many([rem.span(s, a, b) for _, s, a, b in jobs])
        arrays = {f"s{t}": np.concatenate([np.frombuffer(g, "<f8").reshape(-1, j[1]["rsize"]) for j, g in zip(jobs, got) if j[0] == t]) for t in (10, 3, 399, 301)}
        np.savez(out, **arrays)
        print("wrote", out, {k: v.shape for k, v in arrays.items()})

"""Drive the native build of engine.c from Python and compare with DE441."""
import ctypes, json, os, subprocess, sys, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.environ.get("DE441_REF", os.path.join(ROOT, "ref"))  # samples written by de441.py
NAMES = ["sun","mercury","venus","earth","mars","jupiter","saturn","uranus","neptune","pluto","moon"]
EMRAT = 81.30056822149722
GMB = 8.997011392947347e-10
GM = [0.00029591220828411956, 4.912500194889318e-11, 7.243452332644119e-10, GMB*EMRAT/(1+EMRAT), 9.549548829725812e-11,
      2.825345825225792e-07, 8.45970599337629e-08, 1.29202656496824e-08, 1.524357347885194e-08, 2.175096464893358e-12, GMB/(1+EMRAT)]
AS = 206264.80624709636

def build(tag="lab", extra=()):
    so = f"{ROOT}/{tag}.so"
    subprocess.check_call(["clang","-O3","-march=x86-64-v2","-ffp-contract=off","-shared","-fPIC","-o",so,f"{ROOT}/engine/engine.c",*extra])
    return so

class Engine:
    def __init__(self, so):
        # private copy so that several engines can run in one process
        L = self.L = ctypes.CDLL(so)
        P = ctypes.POINTER(ctypes.c_double)
        for f in ("ptr_gm","ptr_x","ptr_v","ptr_q"): getattr(L,f).restype = P
        L.time_now.restype = ctypes.c_double
        L.begin.argtypes = [ctypes.c_double, ctypes.c_int, ctypes.c_double, ctypes.c_int, ctypes.c_int]
        self.gm = np.ctypeslib.as_array(L.ptr_gm(), (11,)); self.x = np.ctypeslib.as_array(L.ptr_x(), (11,3))
        self.v = np.ctypeslib.as_array(L.ptr_v(), (11,3)); self.q = np.ctypeslib.as_array(L.ptr_q(), (13,))
    def begin(self, h=-0.2, flags=15, k2dt=2.1e-3, order=12, evals=1, gm=None, init=None):
        J = json.load(open(f"{ROOT}/data/init_de441.json")); d = init or J["bodies"]; ax = J["moon_axes"]
        import erfa
        self.gm[:] = GM if gm is None else gm
        for i,n in enumerate(NAMES): self.x[i] = d[n][:3]; self.v[i] = d[n][3:]
        X,Y,s = erfa.xys06a(2451545.0, 0.0)
        M = erfa.c2ixys(X,Y,s)               # rows: CIO x-axis, y, pole
        self.q[:3] = M[2]; self.q[3:6] = M[0]; 
        c = np.array(ax['pole']); la = np.array(ax['long_axis']); u = self.x[3]-self.x[10]; u = u/np.linalg.norm(u)
        ar = u-(u@c)*c; ar /= np.linalg.norm(ar)
        self.q[6:9] = c; self.q[9:12] = ax['spin_body']; self.q[12] = la@np.cross(c, ar)
        self.L.begin(h, flags, k2dt, order, evals); self.h = h
    def goto(self, t):
        self.L.advance(int(round((t - self.L.time_now()) / self.h)))
    def geo(self):
        return self.x[10].copy(), self.x[0]-self.x[3]   # Moon, Sun from Earth

def ref(name="back"):
    return {round(e["jd"]-2451545.0): {k: np.array(v) for k,v in e["bodies"].items()} for e in json.load(open(f"{REF}/{name}.json"))}

def lonlat_err(a, b, pole):
    """difference a-b as arcsec along / across the plane whose pole is given"""
    ua, ub = a/np.linalg.norm(a), b/np.linalg.norm(b)
    e = np.cross(pole, ub); e /= np.linalg.norm(e); n = np.cross(ub, e)
    return (ua-ub)@e*AS, (ua-ub)@n*AS, (np.linalg.norm(a)-np.linalg.norm(b))*149597870.7
ECL = np.array([0,-np.sin(np.radians(23.4392911)),np.cos(np.radians(23.4392911))])

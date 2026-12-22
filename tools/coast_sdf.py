"""Natural Earth 1:50m land (public domain, via world-atlas) -> signed distance field PNG.
128 = coastline; brighter is land. Distances are great-circle-ish: x is stretched by 1/cos(lat)."""
import json, sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt
src, out, W = sys.argv[1], sys.argv[2], int(sys.argv[3])
T = json.load(open(src)); sc, tr = T["transform"]["scale"], T["transform"]["translate"]
arcs = []
for a in T["arcs"]:
    p = np.cumsum(np.array(a), axis=0) * sc + tr; arcs.append(p)
def ring(ids):
    o = []
    for i in ids:
        p = arcs[i] if i >= 0 else arcs[~i][::-1]; o.extend(p[1:] if o else p)
    return np.array(o)
S = int(sys.argv[4]) if len(sys.argv) > 4 else 4; w, h = W * S, W // 2 * S
im = Image.new("L", (w, h), 0); d = ImageDraw.Draw(im)
geoms = T["objects"]["land"]["geometries"]; polys = []
for g in geoms: polys += g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]
def unwrap(q):
    """follow a ring across the date line; close it over the pole if it goes all the way round"""
    x = q[:, 0].copy(); jump = np.diff(x); x[1:] += np.cumsum(np.where(jump > 180, -360, np.where(jump < -180, 360, 0)))
    y = q[:, 1]
    if abs(x[-1] - x[0]) > 180:
        pole = -95 if y.mean() < 0 else 95
        x = np.concatenate([x, [x[-1], x[0]]]); y = np.concatenate([y, [pole, pole]])
    return x, y
for poly in polys:
    for k, r in enumerate(poly):
        x, y = unwrap(ring(r))
        for off in (-360, 0, 360):
            if x.max() + off < -180 or x.min() + off > 180: continue
            xy = list(zip((x + off + 180) / 360 * w, (90 - y) / 180 * h))
            if len(xy) > 2: d.polygon(xy, fill=0 if k else 255)
a = np.asarray(im) > 0
big = np.concatenate([a[:, -w // 8:], a, a[:, :w // 8]], 1)       # wrap in longitude
sd = distance_transform_edt(big) - distance_transform_edt(~big)
sd = sd[:, w // 8:w // 8 + w] / S                                  # in output pixels
sd = sd.reshape(h // S, S, w // S, S).mean((1, 3))
from scipy.ndimage import gaussian_filter
sd = gaussian_filter(sd, 0.6, mode=("nearest", "wrap"))              # take the raster stairs out of the line
R = 6.0                                                            # clamp, output pixels
Image.fromarray(np.clip(np.round((128 + sd / R * 127) / 4) * 4, 0, 255).astype("uint8")).save(out, optimize=True)
print(out, a.mean())

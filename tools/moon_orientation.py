"""Moon's principal axes and spin at J2000 from JPL's binary PCK (moon_pa_de440_200625.bpc)."""
import struct, sys, json, numpy as np
f = open(sys.argv[1], "rb").read()
nd, ni = struct.unpack("<ii", f[8:16]); rec = struct.unpack("<i", f[76:80])[0]
segs = []
while rec:
    r = f[(rec-1)*1024:rec*1024]; nxt, _, n = struct.unpack("<3d", r[:24])
    for i in range(int(n)):
        o = 24 + i*8*(nd+(ni+1)//2); et0, et1 = struct.unpack("<2d", r[o:o+16]); segs.append((et0, et1)+struct.unpack("<5i", r[o+16:o+36]))
    rec = int(nxt)
for et0, et1, body, frame, typ, a0, a1 in segs:
    if et0 <= 0 <= et1:
        init, ilen, rs, n = struct.unpack("<4d", f[(a1-4)*8:a1*8]); rs = int(rs)
        i = int((0-init)//ilen); d = np.frombuffer(f[(a0-1+i*rs)*8:(a0-1+(i+1)*rs)*8], "<f8")
        mid, rad = d[:2]; c = d[2:].reshape(3, -1); x = (0-mid)/rad; m = c.shape[1]
        T = np.polynomial.chebyshev.chebvander(x, m-1)[0]
        ang = c @ T; rate = np.array([np.polynomial.chebyshev.chebval(x, np.polynomial.chebyshev.chebder(ci)) for ci in c])/rad*86400
        print("segment", body, frame, typ, "angles", ang, "rates/day", rate)
        ph, th, ps = ang; dph, dth, dps = rate
        R3 = lambda a: np.array([[np.cos(a),np.sin(a),0],[-np.sin(a),np.cos(a),0],[0,0,1]])
        R1 = lambda a: np.array([[1,0,0],[0,np.cos(a),np.sin(a)],[0,-np.sin(a),np.cos(a)]])
        M = R3(ps) @ R1(th) @ R3(ph)
        w = [dph*np.sin(th)*np.sin(ps)+dth*np.cos(ps), dph*np.sin(th)*np.cos(ps)-dth*np.sin(ps), dph*np.cos(th)+dps]
        out = dict(long_axis=list(M[0]), pole=list(M[2]), spin_body=w)
        d = json.load(open(sys.argv[2])); d["moon_axes"] = out; json.dump(d, open(sys.argv[2], "w"), indent=1); print(out)
        e = np.array(d["bodies"]["earth"][:3]) - np.array(d["bodies"]["moon"][:3]); e /= np.linalg.norm(e)
        print("Earth seen from the Moon (principal axes), deg:", np.degrees(np.arctan2(M[1]@e, M[0]@e)), np.degrees(np.arcsin(M[2]@e)))

"""Moon and Sun longitude errors against DE441.  usage: check_de441.py -0.2 12 1 0.002184 1,9,18,27"""
import sys, time; import lab
h=float(sys.argv[1]); order=int(sys.argv[2]); ev=int(sys.argv[3]); lag=float(sys.argv[4]); cents=[int(c) for c in sys.argv[5].split(",")]
e=lab.Engine(lab.build(f"c{h}_{order}_{ev}_{lag}")); e.begin(h=h,order=order,evals=ev,k2dt=lag)
R=lab.ref(); t0=time.time(); out=[]
for c in cents:
    e.goto(-36525.0*c); m,s=e.geo(); r=R[-36525*c]
    dm=lab.lonlat_err(m, (r["moon"]-r["earth"])[:3], lab.ECL); ds=lab.lonlat_err(s, (r["sun"]-r["earth"])[:3], lab.ECL)
    out.append(f"  -{c:2d}cy moon dlon {dm[0]:9.3f}\" dlat {dm[1]:7.3f}\" dr {dm[2]:8.3f}km | sun dlon {ds[0]:7.3f}\" dlat {ds[1]:6.3f}\"")
print(f"h={h} order={order} evals={ev} lag={lag} time={time.time()-t0:.1f}s"); print("\n".join(out))

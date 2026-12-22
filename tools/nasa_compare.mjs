// Compare every solar eclipse we find with NASA's Five Millennium Canon (Espenak & Meeus).
import fs from "fs"; import * as K from "../web/eclipse.js";
const dir=process.argv[2], mine=JSON.parse(fs.readFileSync(process.argv[3]));
const MON={Jan:1,Feb:2,Mar:3,Apr:4,May:5,Jun:6,Jul:7,Aug:8,Sep:9,Oct:10,Nov:11,Dec:12};
const rows=[];
for(const f of fs.readdirSync(dir)) for(const line of fs.readFileSync(dir+"/"+f,"utf8").replace(/<[^>]*>/g,"").split("\n")){
  const m=line.match(/^\s*(\d{5})\s+(\d+)?\s*(-?\d{4})\s+(\w{3})\s+(\d{1,2})\s+(\d\d):(\d\d):(\d\d)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+([A-Z][a-z0-9+\-]?)\s+\S*\s*(-?\d\.\d+)\s+(\d\.\d+)/);
  if(!m) continue; const [,,,y,mo,d,H,M,S,dT,,,type,gamma,mag]=m;
  const j=K.jdnOf(+y,MON[mo],+d,+y>1582||(+y===1582&&MON[mo]>10)); rows.push({y:+y,mo,d:+d,t:j-0.5+(+H+M/60+S/3600)/24-K.J2000,dT:+dT,type:type[0],gamma:+gamma,mag:+mag});
}
const lo=Math.min(...mine.map(e=>e.t)), hi=Math.max(...mine.map(e=>e.t));
const R=rows.filter(r=>r.t>lo+1&&r.t<hi-1); const by={}; const used=new Set(); let miss=[];
for(const r of R){ const e=mine.find(e=>Math.abs(e.t-r.t)<0.5); if(!e){miss.push(r);continue;} used.add(e);
  const c=Math.floor(r.y/100)*100; (by[c]??=[]).push({dt:(e.t-r.t)*1440,dg:e.gamma-r.gamma,ty:e.type===r.type,r,e}); }
console.log("NASA eclipses in range",R.length,"missing from ours",miss.length, miss.map(r=>`${r.y} ${r.mo} ${r.d} ${r.type} g=${r.gamma}`).join("; "));
const cents=Object.keys(by).map(Number); const T0=rows.map(r=>r.t).sort((a,b)=>a-b); // only judge spans the NASA pages really cover
const covered=t=>rows.some(r=>r.t<t&&t-r.t<200)&&rows.some(r=>r.t>t&&r.t-t<200);
const extra=mine.filter(e=>!used.has(e)&&e.t>lo+1&&e.t<hi-1&&covered(e.t));
console.log("ours not in NASA",extra.length,extra.map(e=>`${(2000+e.t/365.25).toFixed(2)} g=${e.gamma.toFixed(4)}`).join("; "));
const med=a=>a.slice().sort((x,y)=>x-y)[a.length>>1];
for(const c of cents.sort((a,b)=>a-b)){const A=by[c]; console.log(`${String(c).padStart(5)}s n=${A.length} time diff median ${med(A.map(a=>a.dt)).toFixed(2)} min, max |${Math.max(...A.map(a=>Math.abs(a.dt))).toFixed(2)}|; gamma diff median ${med(A.map(a=>a.dg)).toFixed(4)}, max |${Math.max(...A.map(a=>Math.abs(a.dg))).toFixed(4)}|; type differs ${A.filter(a=>!a.ty).length} ${A.filter(a=>!a.ty).slice(0,4).map(a=>`${a.r.y} ${a.r.mo} ${a.r.d} NASA ${a.r.type} ours ${a.e.type} g=${a.r.gamma} mag=${a.r.mag}`).join(" | ")}`);}

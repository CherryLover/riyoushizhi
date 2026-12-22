// The lacquer globe. A single quad: every pixel finds its own latitude and longitude, and in
// eclipse mode solves the eclipse for that spot (Newton steps to the local maximum) from the
// Besselian polynomials. Nothing about a path is drawn; it appears where pixels say "total".

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uC; uniform float uR, uPx; uniform mat3 uM;
uniform sampler2D uLand, uInk, uFresh;
uniform int uMode; uniform float uX[5], uY[5]; uniform vec3 uD, uMu, uL1, uL2; uniform vec2 uF; uniform float uLag, uT, uShow;
uniform vec3 cBall, cLand, cLine, cInk, cHot; uniform float uGrid;
out vec4 o;
const float PI = 3.14159265;
float P(float a[5], float t){ return a[0]+t*(a[1]+t*(a[2]+t*(a[3]+t*a[4]))); }
float dP(float a[5], float t){ return a[1]+t*(2.*a[2]+t*(3.*a[3]+t*4.*a[4])); }
float Q(vec3 a, float t){ return a.x+t*(a.y+t*a.z); }
vec4 look(float t, float rs, float rc, float lon, out vec2 w, out vec2 v){ // magnitude, sin(altitude), L2-m
  float d=Q(uD,t), H=Q(uMu,t)-uLag+lon, sd=sin(d), cd=cos(d), sH=sin(H), cH=cos(H);
  w=vec2(P(uX,t)-rc*sH, P(uY,t)-(rs*cd-rc*sd*cH));
  v=vec2(dP(uX,t)-rc*cH*uMu.y, dP(uY,t)-rc*sd*sH*uMu.y);
  float z=rs*sd+rc*cd*cH, L1=Q(uL1,t)-z*uF.x, L2=Q(uL2,t)-z*uF.y, m=length(w);
  return vec4((L1-m)/(L1+L2), z, abs(L2)-m, L2);
}
void main(){
  vec2 p=(gl_FragCoord.xy-uC)/uR; float r=length(p), aa=1./uR;
  float a=1.-smoothstep(1.-aa,1.+aa,r);
  if(a<=0.){ o=vec4(0.); return; }
  float rr=min(r,.9999); p*=rr/max(r,1e-6);
  vec3 n=vec3(p, sqrt(1.-rr*rr)), g=n*uM;
  float lat=asin(clamp(g.z,-1.,1.)), lon=atan(g.y,g.x);
  vec2 uv=vec2(lon/(2.*PI)+.5, .5-lat/PI);
  // coastline from a distance field; its pixel scale follows from the map geometry, not from derivatives
  float sd=(textureLod(uLand,uv,0.).r*255.-128.)/127.*6.; // map pixels, land positive
  float mapPx=4096./(2.*PI)/uR;                       // map pixels per screen pixel at the centre
  float w=min(mapPx/max(n.z,.12),3.6);
  float land=smoothstep(-.6*w,.6*w,sd), lw=min(w,4.4/uPx); // the field only reaches 6 map pixels
  float line=1.-smoothstep(.35*lw,1.25*lw,abs(sd)/uPx);
  vec3 c=mix(cBall,cLand,land);
  if(uGrid>0.){
    vec2 q=vec2(lon,lat)*(180./PI)/30.; vec2 f=abs(fract(q-.5)-.5)*30./(180./PI); f.x*=cos(lat);
    float gw=.7*uPx/uR/max(n.z,.15); float gl=max(1.-smoothstep(gw*.6,gw*1.6,f.x),1.-smoothstep(gw*.6,gw*1.6,f.y));
    c=mix(c,cLine,gl*uGrid*(abs(lat)>1.4?0.:1.));
  }
  if(uMode==0){
    vec4 k=texture(uInk,uv); float d=1.-exp(-2.2*(k.r*1.2+k.g*.8));
    c=mix(c,cInk,d*.95); c=mix(c,cHot,smoothstep(.7,1.,d)*.22);
    c=mix(c,cLine,line*.6);
    c=mix(c,cHot,clamp(texture(uFresh,uv).r*1.4,0.,1.));
  } else {
    float u=atan((1.-1./298.25642)*tan(lat)), rs=(1.-1./298.25642)*sin(u), rc=cos(u);
    vec2 x,v; float t=0.;
    for(int i=0;i<6;i++){ look(t,rs,rc,lon,x,v); t+=clamp(-dot(x,v)/dot(v,v),-1.2,1.2); }
    t=clamp(t,-4.,4.); vec4 k=look(t,rs,rc,lon,x,v);
    float up=smoothstep(-.012,.004,k.y), mg=k.x;
    float e=max(fwidth(mg),1e-4)*.8; if(e>.2) e=.004;
    float b=.10*smoothstep(0.,e*2.,mg); // flat steps, like a woodcut
    b+=.13*smoothstep(.25-e,.25+e,mg)+.16*smoothstep(.5-e,.5+e,mg)+.20*smoothstep(.75-e,.75+e,mg);
    c=mix(c,cInk,b*up*uShow);
    float ew=max(fwidth(k.z),1e-6); if(ew>.05) ew=.002; float core=smoothstep(-ew,ew,k.z)*up*uShow;
    c=mix(c,k.w<0.?cHot:mix(cInk,cHot,.45),core);
    c=mix(c,cLine,line*(.75-.35*core));
    if(uT>-9.){ // the shadow as it is at this very moment
      vec4 s=look(uT,rs,rc,lon,x,v); float day=smoothstep(-.02,.02,s.y);
      float es=max(fwidth(s.x),1e-4); if(es>.2) es=.01;
      float ring=1.-smoothstep(es*.7,es*1.9,abs(s.x)); c=mix(c,cHot,ring*day*.9);
      c=mix(c,vec3(0.),clamp(s.x,0.,1.)*.45*day);
    }
  }
  // lacquer: one soft window of light, and the rim falling away
  vec3 l=normalize(vec3(-.52,.62,.59)); float s=max(dot(n,l),0.);
  c+=vec3(1.,.93,.88)*(pow(s,40.)*.16+pow(s,6.)*.035);
  c*=mix(.62,1.,smoothstep(0.,.42,n.z));
  o=vec4(c*a,a);
}`;

const SVS = `#version 300 es
in vec3 q; uniform float uK; out float k; void main(){ k=q.z; gl_Position=vec4(q.xy,0.,1.); }`;
const SFS = `#version 300 es
precision mediump float; in float k; uniform vec4 uCol; out vec4 o; void main(){ float e=1.-abs(k); o=uCol*smoothstep(0.,.55,e); }`;
const FFS = `#version 300 es
precision mediump float; uniform vec4 uCol; out vec4 o; void main(){ o=uCol; }`;

const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
export const LACQUER = { ball: "#17100f", land: "#2a1c19", line: "#f3ece4", ink: "#c8301c", hot: "#fff3ea" };

export class Globe {
  constructor(canvas, { colors = LACQUER, lat = 30, lon = 105, fit = 0.96, grid = 0.1, ink = false } = {}) {
    this.cv = canvas; this.lat = lat; this.lon = lon; this.fit = fit; this.grid = grid; this.colors = colors; this.painted = ink;
    this.e = null; this.lag = 0; this.t = -99; this.show = 1; this.setup(); if (this.dead) return;
    // a phone may take the drawing surface away while the page is in the background; when it is given back, everything is made again
    canvas.addEventListener("webglcontextlost", ev => { ev.preventDefault(); this.dead = true; canvas.classList.add("flat"); });
    canvas.addEventListener("webglcontextrestored", () => { canvas.classList.remove("flat"); this.setup(); if (this.img) this.setLand(this.img); this.onback?.(); });
  }
  setup() {
    const canvas = this.cv; this.dirty = true; this.dead = false;
    const gl = this.gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
    if (!gl) { this.dead = true; return; }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); return p; };
    this.pg = prog(VS, FS); this.u = {};
    for (let i = 0, n = gl.getProgramParameter(this.pg, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(this.pg, i).name; this.u[k.replace("[0]", "")] = gl.getUniformLocation(this.pg, k); }
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const tex = (w, h, d, fmt = gl.RGBA8) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.land = tex(1, 1, new Uint8Array([0, 0, 0, 255]));
    if (this.painted) {
      const target = (w, h) => { const t = tex(w, h, null), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h }; };
      this.ink = target(2048, 1024); this.fresh = target(2048, 1024); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.sp = prog(SVS, SFS); this.fp = prog(VS, FFS); this.sb = gl.createBuffer();
    } else { const z = tex(1, 1, new Uint8Array(4)); this.ink = this.fresh = { t: z }; }
  }

  setLand(img) {
    this.img = img; if (this.dead) return; const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.land); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img); this.dirty = true;
  }

  // ---- paint: strokes (stroke.js) go into a flat world map that the ball wears ----
  _strips(list, target, col) {
    const gl = this.gl, out = [];
    for (const s of list) for (let k = Math.floor((s.lo + 180 - 3) / 360); k <= Math.floor((s.hi + 180 + 3) / 360); k++) {
      const v = s.v, sx = -360 * k, put = i => out.push((v[i] + sx) / 180, -v[i + 1] / 90, v[i + 2]);
      if (out.length) { const j = out.length - 3; out.push(out[j], out[j + 1], out[j + 2]); put(0); }
      for (let i = 0; i < v.length; i += 3) put(i);
    }
    if (!out.length) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h);
    gl.useProgram(this.sp); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform4fv(gl.getUniformLocation(this.sp, "uCol"), col);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STREAM_DRAW);
    const q = gl.getAttribLocation(this.sp, "q"); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, out.length / 3); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  paint(list, wet = 8) { // wet: how many of the last ones still shine
    if (this.dead || !this.sp || !list.length) return;
    this._strips(list.filter(s => s.total), this.ink, [0.034, 0, 0, 0]); this._strips(list.filter(s => !s.total), this.ink, [0, 0.019, 0, 0]);
    if (wet) this._strips(list.slice(-wet), this.fresh, [0.6, 0, 0, 0]); this.dirty = true;
  }
  light(list) { // strokes that keep shining
    if (this.dead || !this.sp || !list.length) return; this._strips(list, this.fresh, [0.72, 0, 0, 0]); this.dirty = true;
  }
  fade(k) { // let the fresh strokes dry
    if (this.dead || !this.sp) return; const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fresh.f); gl.viewport(0, 0, this.fresh.w, this.fresh.h);
    gl.useProgram(this.fp); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform4f(gl.getUniformLocation(this.fp, "uCol"), k, k, k, k);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); const p = gl.getAttribLocation(this.fp, "p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.dirty = true;
  }
  wipe() { if (this.dead || !this.sp) return; const gl = this.gl; for (const f of [this.ink, this.fresh]) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.dirty = true; }

  // ---- view ----
  matrix() { // rows: screen right, screen up, towards the viewer, in Earth-fixed axes
    const a = this.lat * Math.PI / 180, b = this.lon * Math.PI / 180, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b);
    return [[-sb, cb, 0], [-sa * cb, -sa * sb, ca], [ca * cb, ca * sb, sa]];
  }
  size() {
    const d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(this.cv.clientWidth * d), h = Math.round(this.cv.clientHeight * d);
    if (w && h && (this.cv.width !== w || this.cv.height !== h)) { this.cv.width = w; this.cv.height = h; this.dirty = true; }
    this.dpr = d; this.R = Math.min(w, h) / 2 * this.fit; return [w, h];
  }
  project(lat, lon) { // CSS pixels inside the canvas; z > 0 means on the near side
    const a = lat * Math.PI / 180, b = lon * Math.PI / 180, p = [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)], M = this.matrix();
    const q = M.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);
    return { x: (this.cv.width / 2 + q[0] * this.R) / this.dpr, y: (this.cv.height / 2 - q[1] * this.R) / this.dpr, z: q[2] };
  }
  unproject(x, y) {
    const px = (x * this.dpr - this.cv.width / 2) / this.R, py = (this.cv.height / 2 - y * this.dpr) / this.R, r2 = px * px + py * py;
    if (r2 > 1) return null; const n = [px, py, Math.sqrt(1 - r2)], M = this.matrix(), g = [0, 1, 2].map(k => n[0] * M[0][k] + n[1] * M[1][k] + n[2] * M[2][k]);
    return [Math.asin(g[2]) * 180 / Math.PI, Math.atan2(g[1], g[0]) * 180 / Math.PI];
  }
  render() { // draws if anything has changed, and once more after that, because WebKit can lose a picture that is drawn only once; true if it drew
    if (this.dead) return false; const [w, h] = this.size(); if (!w || !h || !(this.dirty || this.again)) return false; this.again = this.dirty; this.dirty = false;
    const gl = this.gl, u = this.u, C = this.colors, e = this.e, M = this.matrix();
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.pg);
    gl.uniform2f(u.uC, w / 2, h / 2); gl.uniform1f(u.uR, this.R); gl.uniform1f(u.uPx, this.dpr);
    gl.uniformMatrix3fv(u.uM, false, new Float32Array([M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]]));
    for (const [k, n] of [["cBall", "ball"], ["cLand", "land"], ["cLine", "line"], ["cInk", "ink"], ["cHot", "hot"]]) gl.uniform3fv(u[k], hex(C[n]));
    gl.uniform1f(u.uGrid, this.grid); gl.uniform1i(u.uMode, e ? 1 : 0); gl.uniform1f(u.uShow, this.show);
    if (e) {
      gl.uniform1fv(u.uX, e.x); gl.uniform1fv(u.uY, e.y); gl.uniform3fv(u.uD, e.d); gl.uniform3fv(u.uMu, e.mu); gl.uniform3fv(u.uL1, e.l1); gl.uniform3fv(u.uL2, e.l2);
      gl.uniform2f(u.uF, e.f1, e.f2); gl.uniform1f(u.uLag, this.lag); gl.uniform1f(u.uT, this.t);
    }
    [this.land, this.ink.t, this.fresh.t].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i([u.uLand, u.uInk, u.uFresh][i], i); });
    gl.activeTexture(gl.TEXTURE0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); const p = gl.getAttribLocation(this.pg, "p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  }

  // drag to turn, one finger or the main button at a time; a click without movement calls onpick(lat, lon)
  drag({ onpick, onturn } = {}) {
    const c = this.cv; let id = null, last = null, moved = 0;
    c.addEventListener("pointerdown", e => {
      if (e.button) return; if (id !== null) { moved = 99; return; } // a second finger: no longer a click
      id = e.pointerId; last = [e.clientX, e.clientY]; moved = 0; c.setPointerCapture(id);
    });
    c.addEventListener("pointermove", e => {
      if (e.pointerId !== id) return; const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy);
      const k = 57.3 * this.dpr / this.R; this.lon = ((this.lon - dx * k / Math.max(0.35, Math.cos(this.lat / 57.3)) + 540) % 360) - 180; this.lat = Math.max(-85, Math.min(85, this.lat + dy * k)); this.goal = null; this.dirty = true; onturn?.();
    });
    const up = e => { if (e.pointerId !== id) return; id = null; if (moved < 6 && onpick && e.type === "pointerup") { const r = c.getBoundingClientRect(), p = this.unproject(e.clientX - r.left, e.clientY - r.top); if (p) onpick(...p); } };
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
  }
  turnTo(lat, lon, instant) { this.goal = instant ? null : [lat, lon]; if (instant) { this.lat = lat; this.lon = lon; } this.dirty = true; }
  ease(k = 0.12) { // returns true while still moving
    if (!this.goal) return false; const [a, b] = this.goal, dl = ((b - this.lon + 540) % 360) - 180, da = a - this.lat;
    this.lon = ((this.lon + dl * k + 540) % 360) - 180; this.lat += da * k; this.dirty = true;
    if (Math.abs(dl) + Math.abs(da) < 0.05) { this.lat = a; this.lon = b; this.goal = null; } return true;
  }
}

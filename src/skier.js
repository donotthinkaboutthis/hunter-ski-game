// The figure: skis planted on the snow, legs and arms solved from them, clothes skinned over the top.
import * as THREE from '../vendor/three.module.js';
import { material } from './light.js';
import { clamp, lerp, smooth } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
let shared = null;
export async function loadSkier() {
  const [meta, bin] = await Promise.all([fetch('assets/skier.json').then(r => r.json()), fetch('assets/skier.bin').then(r => r.arrayBuffer())]);
  const J = {}; for (const k in meta.joints) J[k] = V(...meta.joints[k]);
  const parts = meta.parts.map(m => { let o = m.off; const take = (C, n) => { const a = new C(bin, o, n); o += (n * C.BYTES_PER_ELEMENT + 3) & ~3; return a; }, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(take(Float32Array, m.nv * 3), 3)); g.setAttribute('aN', new THREE.BufferAttribute(take(Int8Array, m.nv * 3), 3, true)); g.setAttribute('aO', new THREE.BufferAttribute(take(Uint8Array, m.nv), 1, true)); g.setAttribute('aI', new THREE.BufferAttribute(take(Uint8Array, m.nv * 4), 4)); g.setAttribute('aW', new THREE.BufferAttribute(take(Uint8Array, m.nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(take(Uint16Array, m.nt * 3), 1)); return { name: m.name, g }; });
  const front = n => /foot/.test(n) ? V(0, 1, 0) : V(0, 0, 1);
  const rest = meta.bones.map(([n, a, b]) => frame(new THREE.Matrix4(), J[a], V().subVectors(J[b], J[a]), front(n)).invert());
  const pole = poleGeo(); shared = { J, parts, bones: meta.bones, rest, idx: Object.fromEntries(meta.bones.map((b, i) => [b[0], i])), pole };
}
const X = V(), Y = V(), Z = V();
function frame(m, o, y, z) { Y.copy(y).normalize(); Z.copy(z).addScaledVector(Y, -z.dot(Y)).normalize(); X.crossVectors(Y, Z); return m.makeBasis(X, Y, Z).setPosition(o); }
function poleGeo() { // grip at the origin, tip 1.18 m down
  const P = [], N = [], O = [], I = []; const ring = (r, y, c, seg = 8) => { const b = P.length / 3; for (let i = 0; i <= seg; i++) { const a = i / seg * 2 * PI; P.push(Math.cos(a) * r, y, Math.sin(a) * r); N.push(Math.cos(a), 0, Math.sin(a)); O.push(c); } return b; };
  const rows = [[.014, .06, .1], [.017, .02, .1], [.016, -.08, .1], [.0095, -.09, .6], [.0075, -1.06, .6], [.008, -1.07, .1], [.045, -1.085, .1], [.045, -1.093, .1], [.006, -1.10, .1], [.002, -1.18, .5]]; let p = -1; for (const r of rows) { const b = ring(...r); if (p >= 0) for (let i = 0; i < 8; i++) I.push(p + i, p + i + 1, b + i + 1, p + i, b + i + 1, b + i); p = b; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(O, 1)); g.setIndex(I); return g;
}
function ik(a, c, l1, l2, pole, out) { const d = V().subVectors(c, a), M = (l1 + l2) * .997; let L = d.length(); if (L > M) { c.copy(a).addScaledVector(d, M / L); d.subVectors(c, a); L = M; } L = Math.max(L, Math.abs(l1 - l2) + .03); d.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return out.copy(a).addScaledVector(d, x).addScaledVector(p, h); }

const SKIN = /* glsl */`in vec3 aN; in float aO; in vec4 aI,aW; uniform mat4 uB[16]; out vec3 vP,vN,vQ; out float vO;
void main(){ mat4 m=uB[int(aI.x)]*aW.x+uB[int(aI.y)]*aW.y+uB[int(aI.z)]*aW.z+uB[int(aI.w)]*aW.w; vec4 p=m*vec4(position,1.); vP=p.xyz; vN=mat3(m)*aN; vQ=position; vO=aO; gl_Position=projectionMatrix*viewMatrix*p; }`;
const RIGID = /* glsl */`in vec3 aN; in float aO; out vec3 vP,vN,vQ; out float vO; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*aN; vQ=position; vO=aO; gl_Position=projectionMatrix*viewMatrix*p; }`;
const CLOTH = /* glsl */`in vec3 vP,vN,vQ; in float vO; uniform vec3 uA,uA2; uniform float uKind,uSnowy; uniform sampler2D uSky;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z)*2.-1.; }
vec3 bump(vec3 n,vec3 p,float f,float a){ float e=.35,c=vn(p*f); vec3 g=vec3(vn(p*f+vec3(e,0,0))-c,vn(p*f+vec3(0,e,0))-c,vn(p*f+vec3(0,0,e))-c)/e; g-=n*dot(n,g); return normalize(n-g*a); }
${/* reflections for goggles, helmet and ski tops */''}
vec3 envm(vec3 d){ float y=d.y; vec3 s=mix(vec3(.62,.76,.98),vec3(.10,.24,.60),1.-exp(-max(y,0.)*3.)); return mix(vec3(1.5,1.5,1.55),s,smoothstep(-.06,.04,y))+SUNC*pow(max(dot(d,uSun),0.),300.)*6.; }
void main(){ vec3 V=vP-cameraPosition; float t=length(V); vec3 rd=V/t, N=normalize(vN), q=vQ, alb=uA; float spec=.03,gloss=10.,sheen=.10,wrap=.12,fr=0.; int k=int(uKind+.5); float fine=1.-smoothstep(8.,22.,t);
  if(k==0){ // jacket: shell with a dark yoke, taped seams and a zip
    float yoke=smoothstep(1.385,1.389,q.y+.05*abs(q.x)-(q.z<0.?.02:0.)); alb=mix(uA,uA2,yoke); alb*=.92+.12*vn(q*14.)+.08*vn(q*3.7);
    float hem=1.-smoothstep(.002,.006,abs(q.y-.885)); float seam=1.-smoothstep(.0015,.0045,abs(q.y+.05*abs(q.x)-(q.z<0.?.02:0.)-1.387)); alb*=1.-.35*max(hem,seam); if(q.z>0.&&abs(q.x)<.007) alb=mix(alb,vec3(.02),.8);
    N=bump(N,q,42.,.13*fine); N=bump(N,q,110.,.07*fine); spec=.035; sheen=.14; wrap=.16; }
  else if(k==1){ alb*=.85+.30*vn(q*11.); float s=1.-smoothstep(.002,.006,abs(abs(q.x)-.21)); alb*=1.-.3*s; N=bump(N,q,38.,.13*fine); spec=.04; sheen=.085; }
  else if(k==2){ alb*=.85+.35*vn(q*23.); N=bump(N,q,70.,.12*fine); spec=.065; gloss=18.; sheen=.06; }
  else if(k==3){ // boots: hard shell, pale buckles
    float b=step(.048,abs(abs(q.x)-.12))*step(.045,q.z)*step(.06,q.y); alb=mix(uA,vec3(.33,.34,.36),b*.9); if(q.y<.035) alb=vec3(.03); spec=.12; gloss=50.; sheen=.03; fr=.05; }
  else if(k==4){ spec=.12; gloss=46.; fr=.05; N=bump(N,q,160.,.02*fine); }
  else if(k==5){ alb=vec3(.02,.015,.01); fr=.35; spec=1.2; gloss=220.; sheen=0.; }
  else if(k==6){ alb=mix(uA,uA2,smoothstep(.25,.3,abs(fract(q.x*7.)-.5))); }
  else if(k==7){ alb*=.8+.4*vn(q*17.); N=bump(N,q,36.,.16*fine); alb=mix(alb,vec3(.11),.6*(1.-smoothstep(.002,.004,abs(q.y-1.30-.25*q.x*q.x)))); spec=.04; sheen=.07; }
  else if(k==8){ // ski: dark sidewall, printed top sheet
    if(vN.y>-.2||true){ float z=q.z; vec3 top=mix(uA,vec3(.93),smoothstep(.0,.01,sin((z+q.x*1.6)*11.)-.55)); top=mix(top,uA2,smoothstep(.0,.004,abs(q.x)-.024)); top=mix(top,vec3(.05),1.-smoothstep(.13,.135,abs(z+.02))); alb=q.y<.004?vec3(.05):top; } spec=.12; gloss=70.; fr=.045; }
  else { alb=vec3(mix(.03,.55,smoothstep(.3,.5,vO))); spec=.3; gloss=50.; fr=.08; }
  // blown snow caught in cloth, thickest low down
  float cl=uSnowy*(k==1?.42*smoothstep(.62,.12,q.y):k==3?.55:k==8?.42:k==0?.04:k==2?.08:0.); float dn=vn(q*31.)*.55+vn(q*95.)*.42+vn(q*260.)*.30*fine; float sn=smoothstep(.95-1.05*cl,1.35-1.0*cl,dn+.30*N.y+.25)*step(.001,cl); alb=mix(alb,SNOWA,.85*sn); fr*=1.-sn; spec*=1.-sn;
  float ao=k==9?1.:vO; float vis=liveShadow(vP+N*.018+uSun*.02,.0004); vis*=smoothstep(0.,.06,bakedWide(vP.xz)); 
  vec3 c=sunShade(N,alb,rd,wrap,sn,spec,gloss,sheen)*vis*mix(1.,ao,.35)+alb*snowAmb(N,.25+.6*vis)*ao; if(fr>0.){ float f=fr+(1.-fr)*pow(1.-max(dot(N,-rd),0.),5.)*.6; c=mix(c,envm(reflect(rd,N))*(k==5?vec3(1.0,.62,.30):vec3(1.)),f*mix(.4,1.,ao)); }
  outC=vec4(air(c,cameraPosition,rd,t),1.); }`;
const LOOK = { jacket: 0, pants: 1, gloves: 2, boots: 3, helmet: 4, goggles: 5, strap: 6, face: 2, pack: 7, packstraps: 2 };
export const OUTFITS = [
  { jacket: ['#d9480f', '#20242b'], pants: ['#1d1f25'], ski: ['#1971c2', '#14161a'], helmet: ['#16181d'], pack: true }, { jacket: ['#1c5d99', '#0e2740'], pants: ['#5c5346'], ski: ['#c92a2a', '#101010'], helmet: ['#dfe3e8'] }, { jacket: ['#7a9e2e', '#2f3d16'], pants: ['#23262d'], ski: ['#f08c00', '#101010'], helmet: ['#23262d'] },
  { jacket: ['#a61e4d', '#3b0d20'], pants: ['#d8d3c8'], ski: ['#0b7285', '#101010'], helmet: ['#a61e4d'] }, { jacket: ['#e8b016', '#33302a'], pants: ['#2b3a55'], ski: ['#e8e8e8', '#c92a2a'], helmet: ['#16181d'] }, { jacket: ['#3b3f46', '#14161a'], pants: ['#8a2b1d'], ski: ['#66a80f', '#101010'], helmet: ['#3b3f46'] }];
const col = s => new THREE.Color(s);
export class Skier {
  constructor(outfit = OUTFITS[0], main = true) {
    this.B = shared.bones.map(() => new THREE.Matrix4()); this.group = new THREE.Group(); this.shadow = new THREE.Group(); this.ready = false; const un = { uB: { value: this.B } };
    const mk = (kind, c, rigid) => material({ vert: rigid ? RIGID : SKIN, frag: CLOTH, side: kind === 0 || kind === 1 ? THREE.DoubleSide : THREE.FrontSide, uniforms: { ...un, uKind: { value: kind }, uA: { value: col(c[0]) }, uA2: { value: col(c[1] ?? c[0]) }, uSnowy: { value: 1 } } }), sh = r => material({ vert: r ? RIGID : SKIN, frag: 'void main(){ outC=vec4(1.); }', colorWrite: false, side: THREE.DoubleSide, uniforms: un }); const ssk = sh(false), srg = sh(true);
    const c = { jacket: outfit.jacket, pants: outfit.pants, gloves: ['#17181b'], boots: ['#2a2d33'], helmet: outfit.helmet, goggles: ['#000'], strap: ['#e8e8e8', outfit.jacket[0]], face: ['#1b1c20'], pack: ['#23252b'], packstraps: ['#1c1d21'] };
    for (const p of shared.parts) { if (p.name === 'ski' || (/pack/.test(p.name) && !outfit.pack)) continue; const m = new THREE.Mesh(p.g, mk(LOOK[p.name], c[p.name])); m.frustumCulled = false; this.group.add(m); const s = new THREE.Mesh(p.g, ssk); s.frustumCulled = false; this.shadow.add(s); }
    const sg = shared.parts.find(p => p.name === 'ski').g, sm = mk(8, outfit.ski, true), pm = mk(9, ['#888'], true); this.skis = [0, 1].map(() => this.rigid(sg, sm, srg)); this.poles = [0, 1].map(() => this.rigid(shared.pole, pm, srg)); this.hand = [V(), V()]; this.tip = [V(), V()]; this.foot = [V(), V()]; this.head = V(); this.t = Math.random() * 100;
  }
  rigid(g, m, s) { const a = new THREE.Mesh(g, m), b = new THREE.Mesh(g, s); a.matrixAutoUpdate = b.matrixAutoUpdate = false; b.matrix = a.matrix; a.frustumCulled = b.frustumCulled = false; this.group.add(a); this.shadow.add(b); return a; }
  // r is a Ride; dt eases the arms
  pose(r, w, dt) {
    const S = shared, J = S.J, t = this.t += dt, up = V(0, 1, 0), n = V(...r.n), yaw = r.dir + (r.air ? 0 : clamp(((r.yaw - r.dir + PI * 3) % (2 * PI)) - PI, -.6, .6) * .7) + r.spin, brake = r.air ? 0 : r.brake * smooth(1, 7, r.spd), hockey = brake * 1.05 * (this.bs = Math.abs(r.steer) > .15 ? -Math.sign(r.steer) : this.bs || 1), sy = yaw + hockey;
    const fw = V(Math.sin(sy), 0, Math.cos(sy)).addScaledVector(n, 0); fw.addScaledVector(n, -fw.dot(n)).normalize(); const rt = V().crossVectors(fw, n).normalize(), go = V(Math.sin(yaw), 0, Math.cos(yaw)), gr = V().crossVectors(go, up);
    const lean = r.lean + brake * -.45 * Math.sign(hockey) * 1, edge = clamp(r.edge + brake * -.55 * Math.sign(hockey), -1, 1), e = edge * .85, idle = r.state === 'ready' ? 1 : smooth(1.6, .2, r.spd) * (r.air ? 0 : 1), land = r.ground < 1.2 && !r.air ? r.land * (r.ground / .16) * Math.exp(1 - r.ground / .16) : 0, tuck = r.tuck * (r.air ? .4 : 1), air = r.air ? smooth(0, .18, r.airT) : 0, load = r.load, fl = r.flipN || Math.abs(r.flip) > .3 ? 1 : 0;
    const o = V(r.x, r.y - r.sink * (r.air ? 0 : 1), r.z), wide = .125 + .05 * Math.abs(lean) + .05 * r.snow.mogul * -1 * .4 + .03 * brake, grab = r.grab, ank = [], tn = -e * .0;
    // skis: right then left; the inside ski leads a little and both roll on edge together
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, lead = lean * s * .10 + .02 * s, p = o.clone().addScaledVector(rt, s * wide).addScaledVector(fw, lead); if (!r.air) p.y = Math.max(w.height(p.x, p.z) - r.sink, p.y - .22); else p.addScaledVector(n, .02 + .10 * grab + .12 * fl);
      const un = n.clone().applyAxisAngle(fw, e), f2 = fw.clone(); if (r.air) { f2.addScaledVector(n, -.10 + .16 * Math.exp(-r.airT * 5)); if (grab > 0) { f2.applyAxisAngle(n, s * .32 * grab); } f2.normalize(); } const side = V().crossVectors(un, f2).normalize(), u3 = V().crossVectors(f2, side).normalize();
      p.addScaledVector(u3, Math.abs(Math.sin(e)) * .035); this.foot[i].copy(p); this.skis[i].matrix.makeBasis(side, u3, f2).setPosition(p); this.skis[i].matrixWorld.copy(this.skis[i].matrix); ank.push({ p: p.clone().addScaledVector(u3, .118).addScaledVector(f2, -.03), u: u3, f: f2, side });
    }
    // hips ride inside the turn while the shoulders stay level and face down the hill
    let h = .80 - .15 * Math.abs(lean) - .17 * tuck - .16 * load - .20 * land + r.flex - .06 * brake + .05 * idle - .10 * grab * air - .24 * fl * air; h += .05 * Math.exp(-(r.pop ** 2) / .02); h = clamp(h, .44, .87); const ax = up.clone().multiplyScalar(.55).addScaledVector(n, .45).normalize().applyAxisAngle(go, 0); ax.addScaledVector(gr, Math.tan(clamp(lean, -.95, .95) * .82)).normalize();
    const mid = this.foot[0].clone().add(this.foot[1]).multiplyScalar(.5), hip = mid.clone().addScaledVector(ax, h).addScaledVector(fw, -.10 * (1 - idle) - .10 * tuck - .10 * land + .02), face = go.clone().addScaledVector(gr, lean * -.10).addScaledVector(fw, .45 * (1 - brake)).normalize();
    const fold = .42 + .62 * tuck + .30 * land + .25 * load + .12 * Math.abs(lean) - .30 * idle + .35 * fl * air + .25 * grab * air, cu = up.clone().multiplyScalar(.75).addScaledVector(ax, .30).addScaledVector(gr, -lean * .18).normalize().addScaledVector(face, fold).normalize(), cf = face.clone().addScaledVector(up, -.12 - .1 * tuck); cf.addScaledVector(cu, -cf.dot(cu)).normalize(); const cr = V().crossVectors(cf, cu), pu = ax.clone().add(cu.clone().multiplyScalar(.6)).normalize(), pf = cf.clone().multiplyScalar(.5).add(fw).normalize(), pr = V().crossVectors(pf, pu).normalize();
    const breathe = Math.sin(t * 1.7) * .006, hj = [], kn = []; for (let it = 0; it < 3; it++) for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, a = hip.clone().addScaledVector(pr, s * .09).addScaledVector(pu, -.03), d = ank[i].p.clone().sub(a), L = d.length(); if (L > .825) hip.addScaledVector(d, (L - .825) / L); if (L < .40) hip.addScaledVector(d, -(.40 - L) / L); }
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; hj.push(hip.clone().addScaledVector(pr, s * .09).addScaledVector(pu, -.03)); kn.push(ik(hj[i], ank[i].p, .410, .405, ank[i].f.clone().addScaledVector(rt, s * .10 + lean * .45), V())); }
    const m1 = hip.clone().addScaledVector(pu.clone().add(cu).normalize(), .19), chest = m1.clone().addScaledVector(cu, .20 + breathe), neck = chest.clone().addScaledVector(cu, .145).addScaledVector(cf, .01); const M = (n2, a, b, f) => frame(this.B[S.idx[n2]], a, V().subVectors(b, a), f).multiply(S.rest[S.idx[n2]]);
    // hands forward and wide; the outside hand reaches, a pole plants as each turn starts
    const wob = Math.sin(t * 2.3) * .015 * smooth(2, 12, r.spd), plant = this.pl = (this.pl ?? 0) * Math.exp(-dt * 5) + (Math.sign(r.steer) !== this.ps && Math.abs(r.steer) > .25 && !r.air ? 1 : 0); if (Math.abs(r.steer) > .25) this.ps = Math.sign(r.steer); const el = [], wr = [], sh = [];
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, a = chest.clone().addScaledVector(cr, s * .18).addScaledVector(cu, .09), inside = clamp(lean * s, 0, 1), out = clamp(-lean * s, 0, 1), pp = clamp(plant, 0, 1) * (this.ps === s ? 1 : 0);
      const q = chest.clone().addScaledVector(go, .38 + .06 * out).addScaledVector(gr, s * (.34 + .10 * inside + .16 * out)).addScaledVector(up, -.27 + .05 * inside + wob * s + .12 * land + r.flex * -.8); q.addScaledVector(go, .10 * pp).addScaledVector(up, .06 * pp);
      const tk = chest.clone().addScaledVector(cf, .36).addScaledVector(cr, s * .10).addScaledVector(cu, -.02); q.lerp(tk, tuck * .95 * (1 - air)); const id = chest.clone().addScaledVector(cr, s * .30).addScaledVector(go, .26).addScaledVector(up, -.34); q.lerp(id, idle);
      const fly = chest.clone().addScaledVector(gr, s * (.52 + .04 * Math.sin(t * 6))).addScaledVector(go, .22).addScaledVector(up, -.10); q.lerp(fly, air * (r.big ? .85 : .4) * (1 - .7 * fl)); if (grab > 0 && i === 0) q.lerp(ank[0].p.clone().addScaledVector(ank[0].side, -.10).addScaledVector(ank[0].f, -.06).addScaledVector(up, .06), grab); if (r.tumble > 0) q.lerp(chest.clone().addScaledVector(cr, s * .45).addScaledVector(cu, .3 * Math.sin(t * 15 + i * 2)), .8);
      if (!this.ready) this.hand[i].copy(q).sub(o); else this.hand[i].lerp(q.clone().sub(o), 1 - Math.exp(-dt * 13)); const w2 = this.hand[i].clone().add(o); sh.push(a); el.push(ik(a, w2, .295, .27, cu.clone().multiplyScalar(-.8).addScaledVector(cf, -.35 + .2 * tuck).addScaledVector(cr, s * .55), V())); wr.push(w2);
    }
    this.ready = true; const gz = go.clone().multiplyScalar(.9).addScaledVector(gr, r.steer * .45).addScaledVector(up, r.air ? -.35 : -.16).normalize(), hu = up.clone().multiplyScalar(.8).addScaledVector(cu, .35).addScaledVector(gr, lean * .15).normalize(), hd = neck.clone().addScaledVector(hu, .125).addScaledVector(gz, .03 + .03 * tuck);
    M('hips', hip, m1, pf); M('spine', m1, chest, cf.clone().add(pf)); M('chest', chest, neck, cf); { const y = V().subVectors(J.head, J.neck); const m = this.B[S.idx.head]; frame(m, hd, hu, gz); m.multiply(new THREE.Matrix4().makeTranslation(-J.head.x, -J.head.y, -J.head.z)); } this.head.copy(hd);
    ['R', 'L'].forEach((k, i) => { M('thigh' + k, hj[i], kn[i], ank[i].f.clone().add(pf)); M('shin' + k, kn[i], ank[i].p, ank[i].f); { const f = S.idx['foot' + k], jt = J['an' + k], m = this.B[f]; m.makeBasis(ank[i].side, ank[i].u, ank[i].f).setPosition(ank[i].p).multiply(new THREE.Matrix4().makeTranslation(-jt.x, -jt.y, -jt.z)); }
      const s = i ? -1 : 1, d = V().subVectors(wr[i], el[i]).normalize(), pd = up.clone().multiplyScalar(-1).addScaledVector(go, -.55 - .35 * smooth(3, 14, r.spd) - .9 * tuck + .9 * clamp(plant, 0, 1) * (this.ps === s ? 1 : 0) + .5 * idle).addScaledVector(gr, s * .16).normalize(), hf = pd.clone().multiplyScalar(-1).addScaledVector(d, .3); M('arm' + k, sh[i], el[i], cf.clone().addScaledVector(cu, .2)); M('fore' + k, el[i], wr[i], cf.clone().addScaledVector(up, .3)); const palm = V().crossVectors(d, pd).multiplyScalar(s).normalize(); M('hand' + k, wr[i], wr[i].clone().add(d), go.clone().addScaledVector(up, -.5));
      const g = wr[i].clone().addScaledVector(d, .085).addScaledVector(go, .04).addScaledVector(up, -.02), m = this.poles[i].matrix; frame(m, g, pd.clone().multiplyScalar(-1), go); this.poles[i].matrixWorld.copy(m); });
    if (Math.abs(r.flip) > .001 || r.tumble > 0) { const c = r.tumble > 0 ? o.clone().addScaledVector(up, .45) : hip, q = r.tumble > 0 ? 1 - r.tumble / 1.5 : 0, a = r.tumble > 0 ? 2 * PI * smooth(0, .75, q) : r.flip, m = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(new THREE.Matrix4().makeRotationAxis(gr, -a)).multiply(new THREE.Matrix4().makeRotationAxis(go, Math.sin(q * PI) * .8)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); for (const b of this.B) b.premultiply(m); for (const s of [...this.skis, ...this.poles]) { s.matrix.premultiply(m); s.matrixWorld.copy(s.matrix); } }
  }
}

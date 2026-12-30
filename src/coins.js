// The coin game: gold on every trail, in lines, curves and slaloms, over the jumps and along the rails. Off unless it is picked in the menu.
import * as THREE from '../vendor/three.module.js';
import { material } from './light.js';
import { M, clamp, smooth, W, H } from './world.js';
import { measure } from './park.js';

const MAX = 420, SEE = 300, SMALL = .44, BIG = .80, SPEED = { roller: 10, small: 11.5, medium: 13, large: 15, huge: 17 };

export class Coins {
  constructor(world) { this.w = world; this.on = false; this.all = []; this.hash = new Map(); this.seen = []; this.count = this.streak = 0; this.last = -9; this.near = 0; this.lay(); this.build(); }
  key(x, z) { return (x >> 3) + (z >> 3) * 4096; }
  around(x, z) { const o = []; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const l = this.hash.get((x >> 3) + i + ((z >> 3) + j) * 4096); if (l) o.push(...l); } return o; }
  put(x, y, z, big, set) { const c = { x, y, z, big, got: false, set }; this.all.push(c); const k = this.key(x, z), l = this.hash.get(k); l ? l.push(c) : this.hash.set(k, [c]); }
  // open snow with nothing standing in it, and no other coins close by
  free(x, z, set) { const w = this.w; return x > 75 && z > 75 && x < W - 75 && z < H - 75 && w.open(x, z) > .6 && w.park.height(x, z) < .05 && !w.obstacles(x, z, 2.4, []).some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] + 1.5) && !this.around(x, z).some(c => c.set !== set && Math.hypot(c.x - x, c.z - z) < 7); }
  // the same coins every time: a pattern of a few, a gap, the next pattern, and now and then a big one off to the side
  lay() {
    let s = 4711, set = 0; const w = this.w, rnd = () => (s = s * 16807 % 2147483647) / 2147483647, lift = .95;
    for (const t of w.info.trails) {
      if (!t.d) continue; const p = w.height(...t.p[0]) < w.height(...t.p.at(-1)) ? [...t.p].reverse() : t.p, m = measure(p); if (m.L < 100) continue; let at = 34 + 30 * rnd(), big = 160 + 200 * rnd();
      while (at < m.L - 40) {
        const k = rnd() * 4 | 0, side = rnd() < .5 ? -1 : 1, room = 3 + 4 * rnd(), n = [7, 10, 9, 6][k], gap = [4.5, 5.5, 5, 4.5][k], L = (n - 1) * gap, u0 = (rnd() - .5) * 7; set++;
        for (let i = 0; i < n; i++) { const d = at + i * gap; if (d > m.L - 12) break; const q = m.at(d), u = k === 0 ? u0 : k === 1 ? side * room * Math.sin(i * gap / 44 * 6.283) : k === 2 ? side * room * (1 - 2 * smooth(0, L, i * gap)) : u0 + side * i * .9, f = [1, .5, 0].find(f => this.free(q.x - q.dz * u * f, q.z + q.dx * u * f, set)); if (f === undefined) continue; const x = q.x - q.dz * u * f, z = q.z + q.dx * u * f; this.put(x, w.height(x, z) + lift, z, false, set); }
        at += L + 34 + 44 * rnd(); if (at > big) { big = at + 280 + 260 * rnd(); const q = m.at(Math.min(at - 16, m.L - 10)), u = [14, 11.5, 9, 7].flatMap(v => [v * side, -v * side]).find(u => this.free(q.x - q.dz * u, q.z + q.dx * u, -1)); if (u) { const x = q.x - q.dz * u, z = q.z + q.dx * u; this.put(x, w.height(x, z) + lift + .3, z, true, -1); } }
      }
    }
    // over a jump they hang where a rider at the right speed will fly
    for (const j of w.park.jumps) { const x0 = j.x + j.dx * j.R, z0 = j.z + j.dz * j.R, y0 = w.height(x0, z0), v = SPEED[j.kind], up = v * (y0 - w.height(x0 - j.dx * .7, z0 - j.dz * .7)) / .7 + 1.5; set++; let peak = null; for (let t = .16; t < 2.4; t += j.kind === 'huge' || j.kind === 'large' ? .22 : .2) { const x = x0 + j.dx * v * t, z = z0 + j.dz * v * t, y = y0 + up * t - 4.9 * t * t; if (y < w.height(x, z) + .35) break; this.put(x, y + 1, z, false, set); if (!peak || y > peak[1]) peak = [x, y, z]; } if (peak && /large|huge/.test(j.kind)) this.put(peak[0], peak[1] + 3.1, peak[2], true, set); }
    for (const b of w.park.turns) { set++; for (const [x, z] of b.line) this.put(x, w.height(x, z) + lift, z, false, set); }
    for (const f of w.park.rails) { set++; for (let d = 1; d < f.H; d += 1.9) this.put(f.p[0][0] + f.dx * d, w.park.top(f, d)[0] + 1.05, f.p[0][2] + f.dz * d, false, set); }
  }
  build() {
    // a coin with a raised rim: the profile from the middle of one face to the middle of the other, turned round
    const prof = [[0, .035], [.60, .035], [.78, .035], [.82, .062], [.95, .062], [1, .035], [1, -.035], [.95, -.062], [.82, -.062], [.78, -.035], [.60, -.035], [0, -.035]], N = 30, p = [], n = [];
    const at = ([r, z], a) => [Math.cos(a) * r, Math.sin(a) * r, z]; for (let k = 0; k + 1 < prof.length; k++) { const [a, b] = [prof[k], prof[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nr = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (let i = 0; i < N; i++) { const s = i / N * 6.2832, t = (i + 1) / N * 6.2832, nn = q => [Math.cos(q) * nr, Math.sin(q) * nr, nz]; for (const [q, w] of [[a, s], [b, s], [b, t], [a, s], [b, t], [a, t]]) { p.push(...at(q, w)); n.push(...nn(w)); } } }
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(n, 3)); this.C = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aC', this.C); g.instanceCount = 0;
    const vert = /* glsl */`in vec3 aN; in vec4 aC; uniform float uPix; out vec3 vP,vN,vQ; void main(){ float a=uTime*2.5+aC.x*.35+aC.z*.21,s=sin(a),c=cos(a),d=distance(cameraPosition,aC.xyz),k=min(aC.w*3.,max(aC.w,3.6*uPix*d)); vec3 p=position*k; vQ=position; vP=aC.xyz+vec3(c*p.x+s*p.z,p.y+.05*sin(uTime*2.2+aC.x),c*p.z-s*p.x); vN=vec3(c*aN.x+s*aN.z,aN.y,c*aN.z-s*aN.x); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
    const mat = material({ vert, side: THREE.DoubleSide, frag: /* glsl */`in vec3 vP,vN,vQ; vec3 room(vec3 d){ return mix(BNC1*1.05,mix(SKY0,SKY1,smoothstep(0.,.7,d.y)),smoothstep(-.08,.06,d.y)); }
      void main(){ vec3 V=vP-cameraPosition; float t=length(V); vec3 rd=V/t,N=normalize(vN); if(dot(N,rd)>0.) N=-N; float r=length(vQ.xy), a=atan(vQ.y,vQ.x), q=abs(mod(a+TAU/12.,TAU/6.)-TAU/12.), x=r*sin(q), y=r*cos(q); // a snowflake is struck into both faces
        float e=.018+uPix*t*.6, arm=smoothstep(e,0.,x-.030)*step(y,.64), twig=smoothstep(e,0.,abs(y-.36-x*1.1)-.030)*step(x,.17)+smoothstep(e,0.,abs(y-.54-x*1.1)-.026)*step(x,.11), f=step(r,.78)*sat(arm+twig)*(1.-smoothstep(20.,70.,t));
        vec3 gold=mix(vec3(1.25,.72,.14),vec3(1.35,.95,.36),f), R=reflect(rd,N); float vis=sunAt(vP,.0006); vec3 c=gold*(room(R)*(.72+.5*f)+SUNC*vis*(.10+.22*max(dot(N,uSun),0.)+1.5*pow(max(dot(R,uSun),0.),24.))+lamps(vP,N,1.)*.8)+vec3(1.,.58,.12)*(.05+.10*NIGHT); c*=mix(1.,.72,step(.78,r)*0.+step(r,.78)*(1.-f)*.45); outC=vec4(air(c,cameraPosition,rd,t),1.); }` });
    this.group = new THREE.Group(); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.group.add(this.mesh); if (M.polish) this.halo(g); this.shadow = new THREE.Mesh(g, material({ vert, side: THREE.DoubleSide, colorWrite: false, frag: 'in vec3 vP,vN,vQ; void main(){ outC=vec4(1.); }' })); this.shadow.frustumCulled = false; this.turn(false);
  }
  // a soft light round each coin that comes and goes, so that they stand out from the snow
  halo(g) {
    const h = this.hg = new THREE.InstancedBufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); h.setIndex([0, 1, 2, 0, 2, 3]); h.setAttribute('aC', this.C); h.instanceCount = 0;
    const m = new THREE.Mesh(h, material({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vert: /* glsl */`in vec4 aC; out vec2 u; out float a; void main(){ u=position.xy; vec3 q=aC.xyz+vec3(0.,.05*sin(uTime*2.2+aC.x),0.), R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),T=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); float d=distance(cameraPosition,q); a=(.55+.45*sin(uTime*3.1+aC.x*.7+aC.z*.4))*(1.-smoothstep(60.,150.,d))*smoothstep(3.,14.,d); vec4 p=vec4(q+(R*u.x+T*u.y)*aC.w*2.1+normalize(q-cameraPosition)*aC.w*1.1,1.); gl_Position=a>0.?projectionMatrix*viewMatrix*p:vec4(2.); }`,
      frag: 'in vec2 u; in float a; void main(){ float r=dot(u,u); if(r>1.) discard; outC=vec4(vec3(1.5,.95,.25)*(1.-r)*(1.-r)*a*mix(.62,.16,NIGHT),1.); }' })); m.frustumCulled = false; m.renderOrder = 40; this.group.add(m);
  }
  turn(on) { this.on = on; this.group.visible = this.shadow.visible = on; this.wait = 0; }
  reset() { for (const c of this.seen) c.got = false; for (const c of this.all) c.got = false; this.count = this.streak = this.value = 0; this.wait = 0; }
  // coins close enough to see, nearest first if there are too many
  update(dt, eye) {
    if (!this.on || (this.wait -= dt) > 0) return; this.wait = .2; const o = []; for (const c of this.all) { if (c.got) continue; const d = Math.abs(c.x - eye.x) + Math.abs(c.z - eye.z); if (d < SEE * 1.4) o.push([d, c]); } if (o.length > MAX) { o.sort((a, b) => a[0] - b[0]); o.length = MAX; }
    const a = this.C.array; o.forEach(([, c], i) => { a[i * 4] = c.x; a[i * 4 + 1] = c.y; a[i * 4 + 2] = c.z; a[i * 4 + 3] = c.big ? BIG : SMALL; }); this.g.instanceCount = o.length; if (this.hg) this.hg.instanceCount = o.length; this.C.needsUpdate = true;
  }
  // coins the rider touched, worth more the longer the row
  take(r, t) {
    if (!this.on || r.state !== 'ride') return null; let got = null; for (const c of this.around(r.x, r.z)) { if (c.got || Math.hypot(c.x - r.x, c.z - r.z) > (c.big ? 1.9 : 1.35) || Math.abs(c.y - r.y - 1) > (c.big ? 1.9 : 1.5)) continue; c.got = true; this.wait = 0; this.streak = t - this.last < 2.6 ? this.streak + 1 : 0; this.last = t; this.count++; const v = c.big ? 500 : 50 + 10 * Math.min(10, this.streak); this.value += v; r.score += v; (got ??= []).push({ c, v }); } return got;
  }
}

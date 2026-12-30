// The paintball game: a marker in the right hand, balls of paint that fly fast and drop a little, splats on snow, trunks and jackets, and riders
// who go down when they are hit. Nothing of this shows until the marker is taken out.
import * as THREE from '../vendor/three.module.js';
import { material } from './light.js';
import { M, clamp, lerp, smooth } from './world.js';
import { Builder, lin } from './build.js';
import { V } from './rider.js';
import { Doll, WAYS, way } from './doll.js';

const SPEED = 88, G = 9.81, DRAG = .22, BALLS = 40, SPLATS = 240, REACH = 210, SEEK = 115, DOLLS = 14;
// painted metal and plastic, and the same thing for the shadow map: for the marker and for the rocket
const BODY = 'in vec3 aN; in vec4 aC; out vec3 vP,vN,vC; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*aN; vC=aC.rgb; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }';
export const steel = () => material({ vert: BODY, side: THREE.DoubleSide, frag: 'in vec3 vP,vN,vC; void main(){ vec3 V=vP-cameraPosition; float t=length(V); vec3 rd=V/t,N=normalize(vN); if(dot(N,rd)>0.) N=-N; float vis=sunAt(vP+N*.02,.0006); outC=vec4(sunShade(N,vC,rd,.1,0.,.10,46.,0.)*vis+vC*snowAmb(N,.6)*1.1+vC*lamps(vP,N,1.)+mix(SKY0,SKY1,.5)*.05*pow(1.-max(dot(N,-rd),0.),4.)' + (M.polish ? '+envMap(reflect(rd,N),.25+.25*h21(floor(vP.xy*90.)))*uFx*(.07+.45*pow(1.-max(dot(N,-rd),0.),4.))' : '') + ',1.); }' }), solid = () => material({ vert: BODY, colorWrite: false, side: THREE.DoubleSide, frag: 'in vec3 vP,vN,vC; void main(){ outC=vec4(1.); }' });
export const PAINT = ['#ff5a00', '#00a8ff', '#6fd000', '#ff1f8f', '#ffc400', '#8a3cff'].map(lin);

export class Paint {
  constructor(world, people, crowd, spray) {
    Object.assign(this, { w: world, p: people, crowd, spray, on: false, out: false, up: 0, kick: 0, cool: 0, hits: 0, shots: 0, best: 0, balls: [], next: 0, lock: null, mine: null, lost: 0, wait: 0, aim: V(0, 0, 1), said: [], group: new THREE.Group() }); this.build();
  }
  build() {
    // the marker points along +z, the hand is at the middle
    const b = new Builder(), I = new THREE.Matrix4(), K = lin('#1d2025'), A = lin('#4a5059'), O = lin('#e8590c'), T = lin('#5d6670'); b.box(I, 0, .052, .07, .017, .027, .125, K); b.box(I, 0, .084, .06, .008, .006, .10, A); b.tube(I, [0, .056, .19], [0, .056, .47], .0125, .0115, K, 10); b.tube(I, [0, .056, .43], [0, .056, .475], .0165, .0165, A, 10); b.box(I, 0, -.022, -.005, .013, .050, .019, K); b.box(I, 0, -.008, .150, .012, .038, .014, K);
    const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z); b.tube(I, [0, .075, .075], [0, .125, .075], .015, .015, K, 12); b.lathe(at(0, .155, .03), [[-.056, .001], [-.054, .012], [-.046, .025], [-.032, .037], [-.012, .046], [.012, .052], [.038, .054], [.066, .052], [.092, .046], [.114, .036], [.130, .024], [.139, .012], [.141, .001]], O, 22); b.lathe(at(0, .155, .03), [[-.0585, .0135], [-.054, .0145], [-.052, .012]], K, 16);
    { const s = new THREE.Matrix4().makeRotationX(-.18), c = at(0, -.052, 0).multiply(s); b.lathe(c, [[-.045, .010], [-.050, .021], [-.074, .023], [-.076, .029], [-.090, .036], [-.105, .038], [-.170, .038], [-.236, .038], [-.252, .035], [-.266, .025], [-.274, .011], [-.276, .001]], T, 20); b.lathe(c, [[-.044, .013], [-.052, .024], [-.066, .024], [-.070, .018]], A, 16); }
    this.gun = new THREE.Mesh(b.geo(), steel()); this.gun.matrixAutoUpdate = false; this.gun.frustumCulled = false; this.gun.visible = false; this.shadow = new THREE.Mesh(this.gun.geometry, solid()); this.shadow.matrixAutoUpdate = false; this.shadow.frustumCulled = false; this.shadow.visible = false;
    // through the goggles the rider is not drawn, so the marker brings its own glove and sleeve
    const h = new Builder(), G0 = lin('#17191d'), G1 = lin('#2a2d33'), J = [1, 1, 1]; h.egg(I, .002, -.034, -.008, .040, .050, .044, G0); for (let i = 0; i < 4; i++) h.egg(I, -.004, .002 - i * .0225, .024 - i * .003, .037, .0125, .021, i % 2 ? G0 : G0, 0, 12); h.egg(new THREE.Matrix4().makeRotationZ(.35), -.030, .012, .004, .014, .017, .034, G0, 0, 12); h.egg(I, .034, -.030, -.012, .011, .032, .028, G1);
    { const w = new THREE.Vector3(.004, -.052, -.036), z = new THREE.Vector3(.20, -.56, -.80).normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), m = new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(w); h.lathe(m, [[-.012, .030], [.010, .038], [.040, .043], [.060, .047], [.092, .051], [.100, .049], [.102, .040]], G0, 20); h.lathe(m, [[.070, .036], [.074, .046], [.090, .054], [.112, .057], [.150, .060], [.200, .066], [.260, .071], [.330, .076], [.420, .080], [.520, .082]], J, 24, 1); }
    this.coat = { value: new THREE.Color() }; this.hand = new THREE.Mesh(h.geo(), material({ uniforms: { uCoat: this.coat }, side: THREE.DoubleSide, vert: 'in vec3 aN; in vec4 aC; out vec3 vP,vN,vL; out vec4 vC; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*aN; vC=aC; vL=position; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }', frag: `uniform vec3 uCoat; in vec3 vP,vN,vL; in vec4 vC; void main(){ vec3 V=vP-cameraPosition; float t=length(V); vec3 rd=V/t,N=normalize(vN); if(dot(N,rd)>0.) N=-N; float s=dot(vL,vec3(.20,-.56,-.80)), f=vC.a>.5?sin(s*92.+sin(vL.x*60.+vL.y*31.)*1.3)*.5+sin(s*41.+vL.x*44.)*.5:sin(vL.y*240.+vL.x*70.)*.25; vec3 T=normalize(vec3(.20,-.56,-.80)); N=normalize(N+mat3(viewMatrix)[0]*0.+T*f*(vC.a>.5?.17:.05)); vec3 alb=vC.a>.5?uCoat*(.93+.07*f):vC.rgb; float vis=sunAt(vP+N*.02,.0006); outC=vec4(sunShade(N,alb,rd,.45,0.,.03,14.,0.)*vis+alb*snowAmb(N,.6)*1.05+alb*lamps(vP,N,1.)+mix(SKY0,SKY1,.5)*.025*pow(1.-max(dot(N,-rd),0.),3.),1.); }` })); this.hand.matrixAutoUpdate = false; this.hand.frustumCulled = false; this.hand.visible = false;
    const quad = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), inst = (cap, names) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = { g }; for (const n of names) { o[n] = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, o[n]); } g.instanceCount = 0; return o; };
    // balls in flight are streaks as long as one exposure
    const B = this.B = inst(BALLS, ['aP', 'aV', 'aK']); const balls = new THREE.Mesh(B.g, material({ transparent: true, side: THREE.DoubleSide, vert: 'in vec4 aP,aV,aK; uniform float uPix; out vec2 u; out vec3 vC,vP; void main(){ u=position.xy; vC=aK.rgb; vec3 f=normalize(cameraPosition-aP.xyz), m=aV.xyz; float s=max(.030,1.5*uPix*distance(cameraPosition,aP.xyz)); vec3 w=aP.xyz+m*(position.y*.5-.5)+normalize(m)*s*position.y+normalize(cross(f,m))*position.x*s; vP=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', frag: 'in vec2 u; in vec3 vC,vP; void main(){ float r=u.x*u.x+pow(abs(u.y),6.); if(r>1.) discard; outC=vec4(vC*(SUNC*.55+AMB1+LAMPK)+vC*.10,smoothstep(1.,.5,r)*mix(.55,1.,smoothstep(-1.,.4,u.y))); }' })); balls.frustumCulled = false; balls.renderOrder = 62;
    // a splat: a blot with fingers and a few loose drops round it, glossy and a little thick
    const S = this.S = inst(SPLATS, ['aP', 'aN', 'aK']); const splats = new THREE.Mesh(S.g, material({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vert: 'in vec4 aP,aN,aK; out vec2 u; out vec3 vP,vN; flat out vec4 vC; void main(){ vec3 n=aN.xyz,t=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(n,t); u=position.xy*1.6; vC=vec4(aK.rgb,aN.w); vN=n; vP=aP.xyz+(t*u.x+b*u.y)*aP.w+n*.012; vec4 p=projectionMatrix*viewMatrix*vec4(vP,1.); p.z-=p.w*.00004; gl_Position=p; }',
      frag: /* glsl */`in vec2 u; in vec3 vP,vN; flat in vec4 vC; float H(vec2 p){ return h21(p+vC.w*17.); }
      float blot(vec2 u){ float a=atan(u.y,u.x)+vC.w*6.28, r=length(u); float e=.52+.10*sin(a*3.+vC.w*9.)+.09*sin(a*5.-vC.w*31.)+.13*pow(.5+.5*sin(a*8.+vC.w*50.),4.)+.18*pow(.5+.5*sin(a*5.+vC.w*77.),9.); float d=e-r; for(int i=0;i<7;i++){ float k=float(i),t=H(vec2(k,1.))*6.28,q=.85+.55*H(vec2(k,2.)); d=max(d,.030+.075*H(vec2(k,3.))-length(u-vec2(cos(t),sin(t))*q)); } return d; }
      void main(){ vec3 V=vP-cameraPosition; float t=length(V); vec3 rd=V/t; float d=blot(u), w=fwidth(d)+.012, a=smoothstep(-w,w,d); if(a<.01) discard; vec2 g=vec2(blot(u+vec2(.03,0.)),blot(u+vec2(0.,.03)))-d; vec3 n=vN,x=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),y=cross(n,x); float rim=1.-smoothstep(.0,.12,d); vec3 N=normalize(n-(x*g.x+y*g.y)*14.*rim); float vis=sunAt(vP+n*.03,.0006); vec3 alb=vC.rgb*mix(.80,1.,smoothstep(0.,.2,d));
        vec3 c=sunShade(N,alb,rd,.15,0.,.10,70.,0.)*vis+alb*snowAmb(N,.4+.5*vis)+alb*lamps(vP,N,1.); outC=vec4(air(c,cameraPosition,rd,t),a); }` })); splats.frustumCulled = false; splats.renderOrder = 20;
    this.group.add(this.gun, this.hand, balls, splats);
  }
  // take it out or put it away
  draw(out) { this.out = out; if (out) this.on = true; }
  reset() { this.hits = this.shots = this.best = 0; this.mine = null; this.balls.length = 0; this.up = this.out ? this.up : 0; }
  // everybody who can be hit: x, y, z, how fast, and whether they are in the air
  targets(eye, reach) { const o = []; for (const a of this.crowd.a) { if (a.doll || a.d > reach + 20) continue; const r = a.r, up = a.fly || r.rail; o.push({ a, x: r.x, y: up ? a.y : this.w.height(r.x, r.z), z: r.z, vx: r.vx, vy: a.fly ? a.fly.vy : (a.g?.x ?? 0) * r.vx + (a.g?.z ?? 0) * r.vz, vz: r.vz, air: !!a.fly, low: r.sit > .5 }); } for (const a of this.crowd.still) if (!a.doll && Math.abs(a.x - eye.x) + Math.abs(a.z - eye.z) < reach * 1.4) o.push({ a, x: a.x, y: a.y, z: a.z, vx: 0, vy: 0, vz: 0, still: true }); if (this.wild) o.push(...this.wild.targets()); return o; }
  // the line of sight through a point of the picture, and the rider closest to it
  sight(cam, mx, my, r, wide) {
    const o = cam.position, d = V(mx, my, .5).unproject(cam).sub(o).normalize(), list = this.targets(o, REACH); let best = null, score = wide; for (const t of list) { const q = V(t.x, t.y + (t.mid ?? (t.low ? .5 : 1.05)), t.z), v = q.clone().sub(o), L = v.length(); if (L > REACH || L < 2) continue; const a = Math.acos(clamp(v.dot(d) / L, -1, 1)), s = Math.max(0, a - .5 / L) + L * 1e-4; if (s < score && this.clear(o, q)) { score = s; best = { ...t, q, L }; } }
    this.easy = wide > .05; this.auto = false; return this.point(best, o, d, r);
  }
  // nothing to aim with: the marker finds the closest rider in the picture by itself, one in the middle before one at the side, and only where a ball
  // gets through. It stays with that rider until another is much closer, so that the box does not jump about
  seek(cam, mx, my, r, dt) {
    const o = cam.position, d = V(mx, my, .5).unproject(cam).sub(o).normalize(), m = this.muzzle(r), v = V(), list = []; for (const t of this.targets(o, SEEK)) { t.q = V(t.x, t.y + (t.mid ?? (t.low ? .5 : 1.05)), t.z); t.L = t.q.distanceTo(o); const mine = t.a === this.mine; if (t.L > SEEK * (mine ? 1.1 : 1) || t.L < 3) continue; v.copy(t.q).project(cam); const e = mine ? 1.04 : .94; if (v.z > 1 || Math.abs(v.x) > e || Math.abs(v.y) > e) continue; t.s = t.L * (1 + 1.1 * Math.acos(clamp(t.q.clone().sub(o).dot(d) / t.L, -1, 1))) * (mine ? .6 : 1) * (t.foe ? .2 : t.wild ? .7 : 1); list.push(t); }
    let t = list.find(t => t.a === this.mine); this.wait -= dt; if (this.wait <= 0 || !t && this.mine) { this.wait = .1; this.lost = t ? this.lost + .1 : 1; list.sort((a, b) => a.s - b.s); t = list.slice(0, 7).find(q => { const ok = this.through(m, q, r); if (q.a === this.mine) { if (ok) this.lost = 0; return this.lost < .3; } return ok; }) ?? null; if (t?.a !== this.mine) this.lost = 0; this.mine = t?.a ?? null; }
    this.easy = this.auto = true; return this.point(t ?? null, o, d, r);
  }
  // turn the marker so that the ball meets the rider, or whatever lies behind the middle of the ring
  point(t, o, d, r) {
    this.lock = t; let P = t?.q; if (!P) { let s = 3; for (; s < REACH; s += 1.5 + s * .02) if (o.y + d.y * s < this.w.height(o.x + d.x * s, o.z + d.z * s)) break; P = o.clone().addScaledVector(d, s); } this.lead(this.muzzle(r), t, P, r, this.aim); if (!Number.isFinite(this.aim.x + this.aim.y + this.aim.z)) this.aim.copy(d); return t;
  }
  // which way a ball has to leave to get to P, or to where the rider will be by then: thrown along with the player's own speed, slowed by the air and
  // pulled down. Returns how long it flies
  lead(m, t, P, r, n) {
    const p = P.clone(); let T = 0, E = 0; for (let i = 0; i < 6; i++) { if (t && !t.still) (t.wild ? this.wild : this.crowd).ahead(t.a, T, p).y += P.y - t.y; n.copy(p).sub(m); n.x -= r.vx * E; n.y += G / DRAG * (T - E) - r.vy * E; n.z -= r.vz * E; E = Math.min(3.2, n.length() / SPEED); T = -Math.log(1 - DRAG * E) / DRAG; } n.normalize(); this.end = p; return T;
  }
  // does the ball get there, or is there snow, a trunk, a post or the branches of a spruce in between?
  through(m, t, r) {
    const w = this.w, T = this.lead(m, t, t.q, r, V()), b = this.end, L = Math.hypot(b.x - m.x, b.z - m.z), dx = (b.x - m.x) / L, dz = (b.z - m.z) / L, o = this.near ??= []; for (let s = 2; s < L - 1; s += 3) {
      const k = s / L, x = m.x + dx * s, z = m.z + dz * s, y = lerp(m.y, b.y, k) + .5 * G * T * T * k * (1 - k); if (y < w.height(x, z) + .15) return false;
      for (const [ox, oz, rad, kind, id] of w.obstacles(x, z, 2.2, o)) { const u = (ox - m.x) * dx + (oz - m.z) * dz; if (u < .5 || u > L - .5 || Math.abs((ox - m.x) * dz - (oz - m.z) * dx) > (kind === 'tree' ? Math.max(rad + .1, M.woods[w.tree.k[id]].leaf ? 0 : .13 * (w.tree.y[id] + w.tree.h[id] - y)) : rad + .1)) continue; if (y < (kind === 'tree' ? w.tree.y[id] + w.tree.h[id] : w.height(ox, oz) + 6)) return false; } } return true;
  }
  clear(a, b) { const w = this.w; for (let k = .08; k < .95; k += .07) { const x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k), z = lerp(a.z, b.z, k); if (y < w.height(x, z)) return false; } return true; }
  muzzle(r) { return this.up > .5 && this.gun.visible ? V(0, .056, .475).applyMatrix4(this.gun.matrix) : V(r.x, r.y + 1.25, r.z); }
  // seen through the goggles: low on the right, coming up from below, always turned to where it aims
  hold(cam) {
    const m = cam.matrixWorld.elements, X = V(m[0], m[1], m[2]), Y = V(m[4], m[5], m[6]), F = V(-m[8], -m[9], -m[10]), k = smooth(0, 1, this.up), t = performance.now() / 1000, tall = Math.min(1, cam.aspect / 1.5), p = cam.position.clone().addScaledVector(X, .225 * tall).addScaledVector(Y, -.265 - .34 * (1 - k) + .004 * Math.sin(t * 1.7) + .012 * this.kick).addScaledVector(F, .50 - .055 * this.kick);
    const z = this.aim.clone().multiplyScalar(k).addScaledVector(F, 1 - k * .6).addScaledVector(Y, .035 * this.kick - .5 * (1 - k)).normalize(), x = Y.clone().cross(z).normalize(), y = z.clone().cross(x); this.gun.matrix.makeBasis(x, y, z).setPosition(p); this.gun.matrixWorldNeedsUpdate = true; this.hand.matrix.copy(this.gun.matrix); this.hand.matrixWorldNeedsUpdate = true; this.hand.visible = this.up > .02; this.shadow.visible = false;
  }
  fire(r) {
    if (!this.out || this.up < .8 || this.cool > 0 || r.state !== 'ride' || r.tumble > 0) return false; this.cool = .15; this.kick = 1; this.shots++; const m = this.muzzle(r), j = () => (Math.random() - .5) * .006, d = this.aim.clone().add(V(j(), j(), j())).normalize(), c = this.next = (this.next + 1) % PAINT.length; if (this.balls.length >= BALLS) this.balls.shift(); this.balls.push({ p: m, v: d.multiplyScalar(SPEED).add(V(r.vx, r.vy, r.vz)), t: 0, c, from: m.clone(), help: this.auto ? .55 + .005 * (this.lock?.L ?? 0) : this.easy ? .52 : .36 }); this.spray.drops(m, V(r.vx, r.vy, r.vz).addScaledVector(this.aim, 5), null, 5, .8, .07); return true;
  }
  splat(p, n, size, c) { const S = this.S, i = this.sn = ((this.sn ?? -1) + 1) % SPLATS, q = PAINT[c]; S.aP.array.set([p.x, p.y, p.z, size], i * 4); S.aN.array.set([n.x, n.y, n.z, Math.random()], i * 4); S.aK.array.set([...q, 0], i * 4); S.g.instanceCount = Math.min(SPLATS, Math.max(S.g.instanceCount, i + 1)); S.aP.needsUpdate = S.aN.needsUpdate = S.aK.needsUpdate = true; }
  update(dt, r, fig) {
    this.fig = fig; this.cool -= dt; this.kick *= Math.exp(-dt * 16); const want = this.out && r.tumble <= 0 && r.state === 'ride' ? 1 : 0; this.up = clamp(this.up + (want ? dt : -dt) / .25, 0, 1); fig.gun = smooth(0, 1, this.up); if (this.auto) fig.aim.lerp(this.aim, 1 - Math.exp(-dt * 18)).normalize(); else fig.aim.copy(this.aim); this.gun.visible = this.shadow.visible = this.up > .05; this.hand.visible = false;
    if (this.gun.visible && fig.now) { const z = fig.aim.clone(), x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), h = fig.now.wr[0].clone().addScaledVector(z, .075 - .05 * this.kick).addScaledVector(y, .035 + .015 * this.kick); this.gun.matrix.makeBasis(x, y, z).setPosition(h).multiply(new THREE.Matrix4().makeScale(1.12, 1.12, 1.12)); this.gun.matrixWorldNeedsUpdate = true; this.shadow.matrix.copy(this.gun.matrix); this.shadow.matrixWorldNeedsUpdate = true; }
    if (dt <= 0) return; const list = this.balls.length ? this.targets(r, 260) : null; this.balls = this.balls.filter(b => this.fly(b, dt, list)); const B = this.B; this.balls.forEach((b, i) => { B.aP.array.set([b.p.x, b.p.y, b.p.z, 0], i * 4); B.aV.array.set([(b.v.x - r.vx) * .011, (b.v.y - r.vy) * .011, (b.v.z - r.vz) * .011, 0], i * 4); B.aK.array.set([...PAINT[b.c], 0], i * 4); }); B.g.instanceCount = this.balls.length; if (this.balls.length) B.aP.needsUpdate = B.aV.needsUpdate = B.aK.needsUpdate = true;
    for (const a of this.down()) a.doll.step(dt);
  }
  down() { const o = []; for (const a of this.crowd.a) if (a.doll) o.push(a); for (const a of this.crowd.still) if (a.doll) o.push(a); return o; }
  // one ball for one frame: does the piece of its path meet a person, a trunk or the snow?
  fly(b, dt, list) {
    const w = this.w, a = b.p.clone(), v = b.v; b.t += dt; v.y -= G * dt / 2; v.multiplyScalar(1 - DRAG * dt / 2); b.p.addScaledVector(v, dt); v.y -= G * dt / 2; v.multiplyScalar(1 - DRAG * dt / 2); const e = b.p, dx = e.x - a.x, dz = e.z - a.z, L2 = dx * dx + dz * dz || 1; let u1 = 1, hit = null;
    for (const t of list) { if (t.wild) { const u = this.wild.struck(t.a, a, e, b.help); if (u !== null && u < u1) { u1 = u; hit = t; } continue; } const mx = t.x + t.vx * dt * 0, mz = t.z, u = clamp(((mx - a.x) * dx + (mz - a.z) * dz) / L2, 0, 1), y = lerp(a.y, e.y, u) - t.y; if (Math.hypot(a.x + dx * u - mx, a.z + dz * u - mz) < b.help && y > 0 && y < (t.low ? 1.15 : 1.86) && u < u1 && !t.a.doll) { u1 = u; hit = t; } }
    const at = a.clone().lerp(e, u1); if (hit) { this.strike(hit, at, b); return false; }
    for (const [ox, oz, rad, kind, id] of w.obstacles((a.x + e.x) / 2, (a.z + e.z) / 2, 2.4, [])) { const u = clamp(((ox - a.x) * dx + (oz - a.z) * dz) / L2, 0, 1), px = a.x + dx * u, pz = a.z + dz * u, y = lerp(a.y, e.y, u), D = Math.hypot(px - ox, pz - oz), top = kind === 'tree' ? w.tree.y[id] + w.tree.h[id] : w.height(ox, oz) + 6; if (y > top) continue; if (D < rad + .05) { const n = V(a.x - ox, 0, a.z - oz).normalize(), q = V(ox + n.x * (rad + .02), y, oz + n.z * (rad + .02)); this.splat(q, n, .10 + .05 * Math.random(), b.c); this.burst(q, v, b.c, 16); this.said.push({ type: 'splat', far: q.distanceTo(b.from) }); return false; } }
    if (e.y < w.height(e.x, e.z)) { let lo = 0, hi = 1; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2, q = a.clone().lerp(e, m); q.y < w.height(q.x, q.z) ? hi = m : lo = m; } const q = a.clone().lerp(e, hi), g = w.grad(q.x, q.z, .3, {}), n = V(-g.x, 1, -g.z).normalize(); q.y = w.height(q.x, q.z); this.splat(q, n, .13 + .09 * Math.random(), b.c); this.burst(q, v, b.c, 14); this.said.push({ type: 'splat', far: q.distanceTo(b.from) }); return false; }
    return b.t < 3.6;
  }
  burst(q, v, c, n) { this.spray.drops(q, V(v.x * -.02, 1, v.z * -.02), PAINT[c], n, 3, .26); }
  // paint on the jacket, and down they go
  strike(t, at, b) {
    if (t.wild) return this.wild.shot(t.a, at, b); const a = t.a, f = a.fig; if (!t.still) { a.r.y = t.y; f.pose(a.r, this.w, .05); this.p.write(a, f.B, t.x, t.y, t.z); a.age = 0; } // as they are at this very moment
    const base = V(t.x, t.y, t.z), dir = b.v.clone().normalize(), c = b.c; this.hits++; const far = at.distanceTo(b.from), mid = V(t.x, at.y, t.z), p = mid.addScaledVector(V(at.x - t.x, 0, at.z - t.z).addScaledVector(dir, -.3).setY(0).normalize(), .15); this.mark(a, p, base, c); this.burst(p, b.v, c, 34);
    let kind = way(Math.random()); if (t.low || a.bare && kind === 'goodbye' && Math.random() < .5) kind = 'flop'; if (t.air && kind === 'goodbye') kind = 'yard'; const doll = this.fell(t, V(t.vx, t.vy, t.vz), dir, kind), W = WAYS[kind], pts = Math.round((100 + Math.max(0, far - 10) * 2 + W.v + (t.air ? 150 : 0)) / 10) * 10; this.best = Math.max(this.best, far); this.said.push({ type: 'hit', kind, name: t.air ? 'Shot out of the air' : W.n, at: { x: t.x, y: t.y, z: t.z }, far, pts, doll });
  }
  // somebody goes down: v how fast they were going, dir where the push comes from
  fell(t, v, dir, kind) {
    const a = t.a, f = a.fig; if (a.age > 0 && a.r) { a.r.y = t.y; f.pose(a.r, this.w, .05); this.p.write(a, f.B, t.x, t.y, t.z); a.age = 0; } if (this.down().length >= DOLLS) { const old = this.down().sort((x, y) => y.doll.t - x.doll.t)[0]; if (old) old.doll.phase = 'done'; }
    return a.doll = new Doll(a, this.w, V(t.x, t.y, t.z), v, dir, kind, this.spray);
  }
  // where on the clothes: the hit goes back through the nearest bone to the figure it was made from
  mark(a, p, base, c) { const f = a.fig, h = p.y - base.y, i = h > 1.48 ? 3 : h > 1.12 ? 2 : h > .92 ? 1 : 0, q = p.clone().sub(base).add(V(...a.at)).applyMatrix4(f.B[i].clone().invert()); if (Number.isFinite(q.x)) this.p.stain(a, q, c); }
}

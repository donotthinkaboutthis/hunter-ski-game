// Wild animals. Now and then one comes out of the trees onto the trail ahead: a moose that charges and throws people with its antlers, a bear that
// mauls, a porcupine that shoots quills. Deep in the woods Sasquatch hunts the player and has to be fought off. All of them can be shot and kicked.
import * as THREE from '../vendor/three.module.js';
import { material } from './light.js';
import { M, clamp, lerp, smooth } from './world.js';
import { V } from './rider.js';
import { Beast, loadBeasts } from './beast.js';
import { wrap } from './ride.js';

const G = 9.81, UP = V(0, 1, 0), R = () => Math.random(), FLY = 120, STUCK = 90;
// life: how many balls it takes. long, wide, top: the body, from the middle. see: how close is too close. run, turn: metres and radians a second
const KIND = {
  moose: { life: 5, long: 1.15, wide: .42, top: 2.1, mid: 1.45, amble: 1.5, trot: 3.8, run: 13.5, turn: 1.8, see: 15, scale: 1, strands: 185, nose: [.060, 1.562, 1.868, .030], lip: [1.462, .24, 1.85, 1.60], tint: [2.0, 1.95, 1.9], pts: 500, call: 'Moose on the trail', note: 'Keep away or it charges', win: 'The moose has had enough' },
  bear: { life: 6, long: .85, wide: .42, top: 1.15, mid: .75, amble: 1.2, trot: 3.4, run: 12.6, turn: 2.4, see: 15, scale: 1.12, strands: 150, tint: M.bear ?? [2.0, 1.9, 1.8], pts: 600, call: 'Bear on the trail', note: 'Do not get close', win: 'The bear has had enough' },
  porcupine: { life: 2, long: .62, wide: .34, top: .80, mid: .42, amble: .6, trot: 1.1, run: 2.4, turn: 3.2, see: 19, scale: 1.35, strands: 230, blot: .085, tint: [1.7, 1.65, 1.6], pts: 250, call: 'Porcupine on the trail', note: 'It shoots its quills', win: 'The porcupine has had enough' },
  sasquatch: { life: 9, long: .30, wide: .45, top: 2.4, mid: 1.55, amble: 1.7, run: 9.5, turn: 3.4, see: 0, scale: 1, strands: 115, eyes: .9, nose: [.017, 2.172, .262, .010], tint: [2.1, 2.0, 1.9], pts: 1500, win: 'You fought off Sasquatch' } };

export class Wild {
  constructor(game) { Object.assign(this, { g: game, list: [], pool: {}, group: new THREE.Group(), shadow: new THREE.Group(), ready: false, said: [], known: new Set(), wins: 0, quills: [], stuck: [], obs: [], last: null }); this.needles(); this.reset(); }
  // all four are made while the mountain loads, so that none has to be when it steps out of the trees
  async load() { try { await loadBeasts(); for (const k in KIND) this.body(k).hide(); this.ready = true; } catch { } }
  reset() { for (const b of this.list) b.hide(); this.list.length = 0; this.quills.length = this.stuck.length = 0; this.next = 16 + 22 * R(); this.wood = this.calm = this.wins = this.pricks = 0; this.foe = null; }
  // quills in the air and quills stuck in jackets, snow and trunks, all in one mesh
  needles() {
    const g = new THREE.InstancedBufferGeometry(), n = FLY + STUCK; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, .8, 0, -1, .8, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); this.nP = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.nD = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.nP); g.setAttribute('aD', this.nD); g.instanceCount = 0;
    this.nm = new THREE.Mesh(g, material({ side: THREE.DoubleSide, vert: 'in vec3 aP,aD; uniform float uPix; out float y; out vec3 vP,vN; void main(){ y=position.y; vec3 p=aP+aD*(y-1.), f=normalize(cameraPosition-p), s=normalize(cross(aD,f)); vP=p+s*position.x*max(.0055,uPix*distance(cameraPosition,p)*.8)*(1.-.4*y); vN=normalize(f+s*position.x*.8); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }', frag: 'in float y; in vec3 vP,vN; void main(){ vec3 rd=normalize(vP-cameraPosition), a=mix(vec3(.62,.55,.42),vec3(.03,.022,.016),smoothstep(.62,.74,y)); outC=vec4(sunShade(normalize(vN),a,rd,.3,0.,.06,30.,.05)*sunAt(vP,.0008)+a*snowAmb(normalize(vN),.5)+a*lamps(vP,vec3(0.,1.,0.),1.),1.); }' })); this.nm.frustumCulled = false; this.group.add(this.nm);
  }
  body(kind) { const S = KIND[kind]; let b = this.pool[kind]; if (!b) { b = this.pool[kind] = new Beast(kind, S); this.group.add(b.group); this.shadow.add(b.cast); } b.clean(); Object.assign(b, S, { full: S.life, st: 0, state: 'come', prey: null, runs: 0, shots: 0, stun: 0, cool: 0, kindOf: S, looks: 0, seen: false }); return b; }

  // ------------------------------------------------ when and where they show up
  update(dt) {
    if (!this.ready || dt <= 0) return; const { ride: r, w } = this.g; this.calm -= dt; this.fly(dt); const riding = r.state === 'ride';
    if (riding && !this.list.some(b => b.kind !== 'sasquatch') && (this.next -= dt) < 0) { const all = ['moose', 'bear', 'porcupine'].filter(k => k !== this.last), k = all[R() * all.length | 0]; if (this.come(k)) { this.last = k; this.next = 45 + 55 * R(); } else this.next = 4; }
    // Sasquatch lives where the trees stand close together
    const deep = riding && !r.limp && w.open(r.x, r.z) < .42 && this.trees(r.x, r.z, 9) > 1; this.wood = clamp(this.wood + (deep ? dt : -1.5 * dt), 0, 4); if (this.wood > 1.6 && this.calm <= 0 && !this.foe) this.hunt();
    for (const b of [...this.list]) { b.st += dt; b.cool -= dt; b.stun -= dt; this[b.state === 'down' || b.state === 'flee' || b.state === 'leave' ? b.state : b.kind](b, dt); if (!this.list.includes(b)) continue; b.pose(w, dt); this.greet(b); if (Math.hypot(b.x - r.x, b.z - r.z) > 290) this.gone(b); }
  }
  trees(x, z, d) { let n = 0; for (const o of this.g.w.obstacles(x, z, d, this.obs)) if (o[3] === 'tree' && Math.hypot(o[0] - x, o[1] - z) < d) n++; return n; }
  // the first time each kind comes into sight, say what it is
  greet(b) { if (b.seen || b.kind === 'sasquatch') return; const g = this.g, d = Math.hypot(b.x - g.ride.x, b.z - g.ride.z); if (d > 95) return; const q = V(b.x, b.y + b.mid, b.z).project(g.cam); if (q.z > 1 || Math.abs(q.x) > .95 || Math.abs(q.y) > .95) return; b.seen = true; if (this.known.has(b.kind)) return; this.known.add(b.kind); this.said.push({ a: b.call, b: b.note, tone: 0 }); g.sound.beast(b.kind, 'call', d); }
  gone(b) { b.hide(); this.list = this.list.filter(q => q !== b); if (this.foe === b) this.foe = null; }
  // the trail so many metres on: where it is, which way it goes, and how far it is to the trees on the right and on the left
  place(far) {
    const { ride: r, w, routes, run } = this.g, P = routes[run].pts; let k = 0, b = 1e9, x, z, dir; for (let i = 0; i < P.length; i++) { const d = Math.hypot(P[i][0] - r.x, P[i][1] - r.z); if (d < b) { b = d; k = i; } }
    if (b < 70) { let L = far, i = k; for (; i < P.length - 1; i++) { const d = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); if (L <= d) break; L -= d; } if (i >= P.length - 1) return null; const [ax, az] = P[i], [bx, bz] = P[i + 1], d = Math.hypot(bx - ax, bz - az) || 1; dir = Math.atan2(bx - ax, bz - az); x = lerp(ax, bx, L / d); z = lerp(az, bz, L / d); } else { dir = r.dir; x = r.x + Math.sin(dir) * far; z = r.z + Math.cos(dir) * far; }
    const e = P.at(-1); if (Math.hypot(e[0] - x, e[1] - z) < 90 || w.open(x, z) < .5) return null; const side = s => { let d = 1; while (d < 44 && w.open(x - Math.cos(dir) * s * d, z + Math.sin(dir) * s * d) > .5) d += 1.5; return d; }; return { x, z, dir, r: side(1), l: side(-1) };
  }
  // is a point hidden behind the ground as seen from the camera
  hidden(x, z) { const c = this.g.cam.position, w = this.g.w, y = w.height(x, z) + 2; for (let i = 1; i < 16; i++) { const u = i / 16; if (w.height(lerp(c.x, x, u), lerp(c.z, z, u)) > lerp(c.y, y, u)) return true; } return false; }
  // it starts among the trees at the edge, or behind a rise where there are none, and hurries enough to be out there when the player comes by
  come(kind, far = clamp(62 + 5.4 * this.g.ride.spd, 72, 150)) {
    const p = this.place(far), w = this.g.w; if (!p) return null; const small = kind === 'porcupine', free = Math.min(p.r, p.l) >= 44; let s = R() < .5 ? 1 : -1; if ((s > 0 ? p.r : p.l) >= 44) s = -s; const edge = s > 0 ? p.r : p.l, at = d => [p.x - Math.cos(p.dir) * s * d, p.z + Math.sin(p.dir) * s * d]; let q = null;
    for (let i = 0; i < 14 && !q; i++) { const [x, z] = at(small ? Math.min(edge - .5, 9 + 5 * R()) : free ? 14 + 26 * R() : edge + 3 + 4 * R()), a = (R() - .5) * (free ? 50 : 8), X = x + Math.sin(p.dir) * a, Z = z + Math.cos(p.dir) * a; if (free && !small && i < 11 && !this.hidden(X, Z)) continue; if (!w.obstacles(X, Z, 3, this.obs).some(o => Math.hypot(o[0] - X, o[1] - Z) < o[2] + 1)) q = [X, Z]; } if (!q) return null;
    const b = this.body(kind), t = at((small ? 1 : -2) + 6 * R()), d = Math.hypot(t[0] - q[0], t[1] - q[1]), T = far / Math.max(this.g.ride.spd, 7); b.wake(q[0], q[1], Math.atan2(t[0] - q[0], t[1] - q[1])); b.pace = clamp(d / T * 1.15, b.amble, b.trot); b.to = t; this.list.push(b); return b;
  }
  // Sasquatch steps out from behind a tree somewhere ahead and roars
  hunt() {
    const { ride: r, w } = this.g; for (let i = 0; i < 24; i++) { const a = r.dir + (R() < .5 ? -1 : 1) * (.25 + .8 * R()), d = 19 + 11 * R(), x = r.x + Math.sin(a) * d, z = r.z + Math.cos(a) * d; if (w.open(x, z) > .5 || w.obstacles(x, z, 3, this.obs).some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] + .9)) continue; const b = this.body('sasquatch'); b.wake(x, z, Math.atan2(r.x - x, r.z - z)); b.state = 'rise'; b.squat = .5; b.wins = 0; b.out = 0; this.list.push(b); this.foe = b; this.g.sound.beast('sasquatch', 'call', d); this.said.push({ type: 'foe', b }); return b; } return null;
  }

  // ------------------------------------------------ moving about
  // turn towards a point and walk or run there, round the trunks
  go(b, tx, tz, want, dt, acc = 5) {
    const w = this.g.w; let a = Math.atan2(tx - b.x, tz - b.z); const s0 = Math.sin(b.dir), c0 = Math.cos(b.dir), near = w.obstacles(b.x + s0 * 2.4, b.z + c0 * 2.4, 3.6, this.obs), wd = b.wide * .8; let best = 9; for (const [ox, oz, rad] of near) { const dx = ox - b.x, dz = oz - b.z, f = dx * s0 + dz * c0, q = dz * s0 - dx * c0; if (f < -.2 || f > 5.5 || Math.abs(q) > rad + wd + .35 || f > best) continue; best = f; a = b.dir + (q > 0 ? 1 : -1) * clamp(2.6 / Math.max(f, .8), .5, 1.5); }
    const e = wrap(a - b.dir), t = clamp(e * 5, -b.turn, b.turn); b.dir = wrap(b.dir + t * dt); b.bend += (clamp(t * .22, -.4, .4) - b.bend) * (1 - Math.exp(-dt * 6)); if (b.stun > 0) want = Math.min(want, 1); b.v += clamp(want * (Math.abs(e) > 1.3 ? .35 : 1) - b.v, -11 * dt, acc * dt); b.x += Math.sin(b.dir) * b.v * dt; b.z += Math.cos(b.dir) * b.v * dt;
    for (const [ox, oz, rad] of near) { const dx = b.x - ox, dz = b.z - oz, d = Math.hypot(dx, dz), m = rad + wd * .7; if (d < m && d > .01) { b.x = ox + dx / d * m; b.z = oz + dz / d * m; } } return Math.hypot(tx - b.x, tz - b.z);
  }
  stand(b, dt, face) { b.v += clamp(-b.v, -9 * dt, 9 * dt); b.x += Math.sin(b.dir) * b.v * dt; b.z += Math.cos(b.dir) * b.v * dt; if (face !== undefined) b.dir = wrap(b.dir + clamp(wrap(face - b.dir) * 4, -b.turn * 1.2, b.turn * 1.2) * dt); b.bend *= Math.exp(-dt * 4); }
  // stay on top of somebody who is lying down, whichever way they slide
  over(b, dx, dz, e, face, dt) { b.dir = wrap(b.dir + clamp(wrap(face - b.dir) * 9, -7, 7) * dt); b.bend *= Math.exp(-dt * 4); const v = clamp((e - 1.15) * 7, 0, b.run); b.v += (v - b.v) * (1 - Math.exp(-dt * 14)); if (e > .1) { b.x += dx / e * b.v * dt; b.z += dz / e * b.v * dt; } }
  ease(b, dt, o, k = 6) { const q = 1 - Math.exp(-dt * k); for (const n in o) b[n] += (o[n] - b[n]) * q; }
  set(b, s) { b.state = s; b.st = 0; b.hit = false; b.n = 0; return b; }
  foot(a) { return a.fly || a.r.rail ? a.y : this.g.w.height(a.r.x, a.r.z); }
  you() { const { ride: r } = this.g; return { me: true, x: r.x, z: r.z, y: r.y, vx: r.vx, vz: r.vz }; }
  // whoever is close enough to bother it, or will be within a second
  close(b, see) {
    const { ride: r, crowd } = this.g, near = (x, z, vx, vz) => { x -= b.x; z -= b.z; let m = 1e9; for (const t of [0, .5, 1]) m = Math.min(m, Math.hypot(x + vx * t, z + vz * t)); return m / see; }; let out = null, m = 1; if (r.state === 'ride' && !r.limp && r.tumble <= 0 && r.safe <= 0) { const d = near(r.x, r.z, r.vx, r.vz); if (d < m) { m = d; out = this.you(); } }
    for (const a of crowd.a) { if (a.doll || a.d > 320) continue; const d = near(a.r.x, a.r.z, a.r.vx, a.r.vz); if (d < m) { m = d; out = { a, x: a.r.x, z: a.r.z, y: this.foot(a), vx: a.r.vx, vz: a.r.vz }; } } return out;
  }
  // where to run to meet somebody who keeps going as they are, at v metres a second
  meet(b, p, v) { const x = p.x - b.x, z = p.z - b.z, A = p.vx * p.vx + p.vz * p.vz - v * v, B = x * p.vx + z * p.vz, C = x * x + z * z, D = B * B - A * C; let T = Math.abs(A) < .1 ? -C / (2 * B) : D < 0 ? 1.5 : (-B - Math.sqrt(D)) / A; if (!(T > 0)) T = 1.5; T = Math.min(T, 1.5); return [p.x + p.vx * T, p.z + p.vz * T]; }
  // the same one again, a moment later
  still(p) { if (!p) return null; if (p.me) { const r = this.g.ride; return r.limp || r.tumble > 0 || r.state !== 'ride' ? null : this.you(); } const a = p.a; return a.doll ? null : { a, x: a.r.x, z: a.r.z, y: this.foot(a), vx: a.r.vx, vz: a.r.vz }; }
  far(b) { const r = this.g.ride; return Math.hypot(b.x - r.x, b.z - r.z); }
  // send somebody flying: v how fast, s how they spin
  toss(p, v, s, a, note, b) { const g = this.g; if (p.me) g.culprit = b; if (p.me) return g.hurl(v, s, a, note); const r = p.a.r, d = g.paint.fell({ a: p.a, x: r.x, y: this.foot(p.a), z: r.z }, V(r.vx, 0, r.vz), v, 'toss'); d.hurl(v, s); g.sound.drama('launch', this.far(b0(p))); return d; }

  // ------------------------------------------------ moose
  moose(b, dt) {
    const g = this.g, p = this.still(b.prey), run = b.state === 'charge';
    if (b.state === 'come' || b.state === 'stand') {
      if (b.state === 'come') { if (this.go(b, ...b.to, b.pace, dt, 2) < 1.2) this.set(b, 'stand'); this.ease(b, dt, { np: .06 * Math.sin(b.t), hp: 0, ny: .5 * Math.sin(b.t * .5) }, 3); } else { this.stand(b, dt); this.ease(b, dt, { ny: .8 * Math.sin(b.t * .55), np: b.st % 9 > 5 ? -.95 : .1, hp: b.st % 9 > 5 ? -.25 : 0 }, 2.2); if (b.st > 16) this.set(b, 'leave'); }
      if ((b.looks -= dt) < 0) { b.looks = .1; const q = this.close(b, b.see); if (q) { b.prey = q; this.set(b, 'warn'); if (this.far(b) < 120) g.sound.beast('moose', 'angry', this.far(b)); } }
    } else if (b.state === 'warn') { if (!p || b.st > .55) return void this.set(b, p ? 'charge' : 'leave'); this.stand(b, dt, Math.atan2(p.x - b.x, p.z - b.z)); this.ease(b, dt, { np: -.62, hp: -.55, ny: 0, jaw: .4 }, 9); }
    else if (run) {
      this.ease(b, dt, { np: -.72, hp: -.62, ny: 0, jaw: .2 }, 10); if (p) { this.go(b, ...this.meet(b, p, Math.max(7, b.v + 1)), b.run, dt, 15); } else this.go(b, b.x + Math.sin(b.dir) * 9, b.z + Math.cos(b.dir) * 9, b.run * .7, dt);
      if (this.gore(b)) return void this.set(b, 'lift'); const s = Math.sin(b.dir), c = Math.cos(b.dir), past = p && (p.x - b.x) * s + (p.z - b.z) * c < -1.5; if (b.st > 3.4 || past && b.st > .8 || !p && b.st > .6) this.set(b, 'slow');
    } else if (b.state === 'lift') { this.ease(b, dt, { np: .42, hp: .35, jaw: .7 }, 16); b.v *= Math.exp(-dt * 2.4); this.stand(b, dt); this.gore(b); if (b.st > .55) this.set(b, 'slow'); }
    else { this.ease(b, dt, { np: 0, hp: 0, jaw: 0 }, 3); this.go(b, b.x + Math.sin(b.dir) * 9, b.z + Math.cos(b.dir) * 9, 1.2, dt); if (b.st > 1.3) { const q = ++b.runs < 3 && this.close(b, b.see * 1.2); b.prey = q || null; this.set(b, q ? 'warn' : 'leave'); } }
  }
  // the antlers reach two metres ahead and a metre to each side
  gore(b) {
    const g = this.g, s = Math.sin(b.dir), c = Math.cos(b.dir), r = g.ride, in_ = (x, y, z, m) => { const dx = x - b.x, dz = z - b.z, f = dx * s + dz * c, q = Math.abs(dz * s - dx * c); return f > -.4 && f < 2.5 + m && q < 1.05 + m && Math.abs(y - b.y) < 2; }, v = () => V(s * (4 + b.v * .45) - c * (R() - .5) * 3, 7.6 + 2.2 * R(), c * (4 + b.v * .45) + s * (R() - .5) * 3), w = () => V(c * -(5 + 3 * R()), (R() - .5) * 5, s * (5 + 3 * R())); let hit = false;
    for (const a of g.crowd.a) if (!a.doll && a.d < 300 && in_(a.r.x, this.foot(a), a.r.z, .1)) { this.toss({ a }, v(), w()); this.thud({ x: a.r.x, y: this.foot(a) + 1, z: a.r.z }, b); hit = true; }
    if (r.state === 'ride' && !r.limp && !(r.safe > 0) && in_(r.x, r.y, r.z, .15) && this.toss({ me: true }, v().add(V(r.vx * .3, 0, r.vz * .3)), w(), 'Tossed by a moose', 'Shoot it, kick it or stay clear', b)) { this.thud({ x: r.x, y: r.y + 1, z: r.z }, b); hit = true; } return hit;
  }
  thud(p, b) { const g = this.g; g.sound.thud(this.far(b)); for (let i = 0; i < 46; i++) g.spray.put(p.x + (R() - .5), p.y - .6 * R(), p.z + (R() - .5), (R() - .5) * 7, 1 + R() * 4, (R() - .5) * 7, .10 + .14 * R(), .6 + .7 * R()); }

  // ------------------------------------------------ bear
  bear(b, dt) {
    const g = this.g, p = this.still(b.prey), d = this.far(b);
    if (b.state === 'come' || b.state === 'stand') {
      if (b.state === 'come') { if (this.go(b, ...b.to, b.pace, dt, 2) < 1) this.set(b, 'stand'); this.ease(b, dt, { np: -.10 + .08 * Math.sin(b.t), ny: .5 * Math.sin(b.t * .6), hp: 0 }, 3); } else { this.stand(b, dt); const up = b.st % 11 > 7 ? 1.05 : 0; this.ease(b, dt, { rear: up, up: up ? .75 : 0, paw: -.6 * up, np: up ? .1 : -.55, ny: .7 * Math.sin(b.t * .6), hp: 0 }, 3); if (b.st > 18) this.set(b, 'leave'); }
      if ((b.looks -= dt) < 0) { b.looks = .1; const q = this.close(b, b.see); if (q) { b.prey = q; this.set(b, 'warn'); if (d < 120) g.sound.beast('bear', 'angry', d); } }
    } else if (b.state === 'warn') { if (!p || b.st > .62) return void this.set(b, p ? 'charge' : 'leave'); this.stand(b, dt, Math.atan2(p.x - b.x, p.z - b.z)); this.ease(b, dt, { rear: .75, up: .9, paw: Math.sin(b.t * 14) * .4, jaw: 1, np: .1, ny: 0 }, 10); }
    else if (b.state === 'charge') {
      this.ease(b, dt, { rear: 0, up: 0, paw: 0, jaw: .5, np: -.05, ny: 0, hp: .1 }, 10); if (p) { const e = Math.hypot(p.x - b.x, p.z - b.z); this.go(b, ...this.meet(b, p, Math.max(7, b.v + 1)), b.run, dt, 14); if (e < 1.9 && Math.abs(p.y - b.y) < 2 && !(p.me && g.ride.safe > 0)) { const s = Math.sin(b.dir), c = Math.cos(b.dir); this.toss(p, V(s * 3.6 + p.vx * .25, 2.4, c * 3.6 + p.vz * .25), V(c * -4, 2 * (R() - .5), s * 4), 'Mauled by a bear', 'Shoot it or kick it before it gets to you', b); this.thud({ x: p.x, y: p.y + .8, z: p.z }, b); b.v *= .3; return void this.set(b, 'maul'); } } if (b.st > 4 || !p) this.set(b, 'slow');
    } else if (b.state === 'maul') {
      const D = b.prey.me ? g.me.doll : b.prey.a.doll; if (!D || D.phase !== 'fall' || b.st > 2.45) { if (D) D.hold = false; return void this.set(b, 'roar'); } D.hold = true; const dx = D.at.x - b.x, dz = D.at.z - b.z, e = Math.hypot(dx, dz), c = b.st % .72 / .72, face = Math.atan2(dx, dz); this.over(b, dx, dz, e, face, dt);
      const k = Math.sin(Math.PI * clamp(c / .62, 0, 1)); this.ease(b, dt, { rear: .80 * k, up: k, paw: Math.sin(b.t * 11) * .5, np: -.35 + .3 * k, hp: -.2, jaw: .5 + .5 * Math.sin(b.t * 17), ny: .3 * Math.sin(b.t * 13) }, 22); const n = b.st / .72 + .38 | 0; if (n > b.n && e < 2.4) { b.n = n; D.jolt(V((R() - .5) * 4, 2.4 + R(), (R() - .5) * 4), 2.5); this.thud({ x: D.at.x, y: D.at.y + .5, z: D.at.z }, b); if (d < 60) g.sound.beast('bear', n % 2 ? 'hit' : 'angry', d); if (b.prey.me) { g.c.shake = .8; g.pad.rumble(.9, .6, 150); } }
    } else if (b.state === 'roar') { this.stand(b, dt); const k = smooth(0, .3, b.st) * smooth(1.7, 1.35, b.st); this.ease(b, dt, { rear: 1.12 * k, up: .95 * k, paw: Math.sin(b.t * 8) * .3, jaw: k, np: .25 * k, hp: .2 * k, ny: 0 }, 12); if (!b.hit && b.st > .25) { b.hit = true; if (d < 120) g.sound.beast('bear', 'call', d); } if (b.st > 1.8) this.set(b, 'leave'); }
    else { this.ease(b, dt, { rear: 0, up: 0, np: 0, hp: 0, jaw: 0 }, 4); this.go(b, b.x + Math.sin(b.dir) * 9, b.z + Math.cos(b.dir) * 9, 1.4, dt); if (b.st > 1.1) { const q = ++b.runs < 3 && this.close(b, b.see * 1.2); b.prey = q || null; this.set(b, q ? 'warn' : 'leave'); } }
  }

  // ------------------------------------------------ porcupine: turns its back, bristles, and lets fly
  porcupine(b, dt) {
    const g = this.g, d = this.far(b); if (b.state === 'come' || b.state === 'stand') { this.ease(b, dt, { raise: .12, np: 0, ny: .5 * Math.sin(b.t) }, 4); if (b.state === 'come') { if (this.go(b, ...b.to, b.pace, dt, 2) < .5) this.set(b, 'stand'); } else { this.stand(b, dt); if (b.st > 26) this.set(b, 'leave'); } if ((b.looks -= dt) < 0) { b.looks = .1; const q = this.close(b, b.see); if (q) { b.prey = q; this.set(b, 'bristle'); b.cool = .42; if (d < 90) g.sound.beast('porcupine', 'angry', d); } } return; }
    const q = this.close(b, b.see * 1.5); if (q) { b.prey = q; b.idle = 0; } else b.idle = (b.idle ?? 0) + dt; const p = b.prey && this.still(b.prey); if (b.idle > 2.2 || b.shots > 7) { b.idle = 0; return void this.set(b, 'leave'); } this.stand(b, dt, p ? Math.atan2(b.x - p.x, b.z - p.z) : undefined); this.ease(b, dt, { raise: 1, np: -.3, squat: .04, ny: 0 }, 12);
    if (p && b.cool < 0 && Math.abs(wrap(Math.atan2(b.x - p.x, b.z - p.z) - b.dir)) < .9) { b.cool = 1.05 + .3 * R(); b.shots++; b.flinch = .8; this.volley(b, p); }
  }
  volley(b, p) {
    const g = this.g, o = V(b.x - Math.sin(b.dir) * .4, b.y + .55, b.z - Math.cos(b.dir) * .4), SP = 27, L = Math.hypot(p.x - o.x, p.z - o.z), T = L / SP; g.sound.beast('porcupine', 'shoot', this.far(b)); const t = V(p.x + p.vx * T, (p.me ? g.ride.y : g.w.height(p.x, p.z)) + .95 + .5 * G * T * T, p.z + p.vz * T).sub(o).normalize();
    for (let i = 0; i < 24; i++) { if (this.quills.length >= FLY) this.quills.shift(); const d = t.clone().add(V((R() - .5) * .16, (R() - .4) * .10, (R() - .5) * .16)).normalize(); this.quills.push({ p: o.clone().add(V((R() - .5) * .3, (R() - .5) * .2, (R() - .5) * .3)), v: d.multiplyScalar(SP * (.88 + .24 * R())), t: 0, b }); }
  }
  fly(dt) {
    const g = this.g, r = g.ride, w = g.w; if (this.quills.length) { const near = g.crowd.a.filter(a => !a.doll && a.d < 200); this.quills = this.quills.filter(q => {
      const a = q.p.clone(); q.t += dt; q.v.y -= G * dt; q.p.addScaledVector(q.v, dt); const m = a.lerp(q.p, .5), hit = (x, y, z) => Math.hypot(m.x - x, m.z - z) < .42 && m.y > y + .1 && m.y < y + 1.85; if (r.state === 'ride' && !r.limp && hit(r.x, r.y, r.z)) { this.stick(g.me, m, q.v); this.pricked(q); return false; }
      for (const a of near) if (!a.doll && hit(a.r.x, this.foot(a), a.r.z)) { this.stick(a, m, q.v); g.sound.drama('spin', a.d); g.paint.fell({ a, x: a.r.x, y: this.foot(a), z: a.r.z }, V(a.r.vx, 0, a.r.vz), q.v.clone().normalize(), R() < .5 ? 'spin' : 'launch'); return false; }
      if (q.p.y < w.height(q.p.x, q.p.z) - .05) { this.stick(null, q.p, q.v); return false; } return q.t < 2.2; }); }
  }
  // a quill in the jacket goes where the jacket goes
  stick(a, p, v) { if (this.stuck.length >= STUCK) this.stuck.shift(); const d = v.clone().normalize(); if (!a) return void this.stuck.push({ p: p.clone(), d }); const f = a.fig, h = p.y - (a.at?.[1] ?? p.y - 1.2), i = h > 1.48 ? 3 : h > 1.1 ? 2 : h > .9 ? 1 : 0, m = f.B[i].clone().invert(), at = a.at ?? [0, 0, 0], q = p.clone(); if (a !== this.g.me) q.add(V(at[0] - a.r.x, 0, at[2] - a.r.z)); this.stuck.push({ a, i, p: q.applyMatrix4(m), d: d.transformDirection(m) }); }
  pricked(q) { const g = this.g, r = g.ride; this.pricks++; r.spd *= .95; r.vx *= .95; r.vz *= .95; g.c.shake = Math.max(g.c.shake, .35); g.pad.rumble(.4, .6, 90); g.sound.beast('porcupine', 'prick', 0); g.culprit = q.b; if (this.pricks % 7 === 0) g.hurl(V(r.vx * .8 + q.v.x * .10, 4.4, r.vz * .8 + q.v.z * .10), V((R() - .5) * 6, 7 * (R() < .5 ? -1 : 1), (R() - .5) * 6), 'Full of quills', 'Shoot it from further away'); else if (this.pricks % 7 === 1) this.said.push({ a: 'Quills', b: 'Get out of range or shoot back', tone: 2 }); }

  // ------------------------------------------------ Sasquatch
  sasquatch(b, dt) {
    const g = this.g, r = g.ride, w = g.w, d = this.far(b), face = Math.atan2(r.x - b.x, r.z - b.z), open = w.open(r.x, r.z) > .6; if (r.state !== 'ride') { b.arm('run'); return void this.set(b, 'leave'); } b.out = open && !r.limp ? b.out + dt : 0;
    if (b.state === 'rise') { this.stand(b, dt, face); b.arm(b.st > .25 ? 'roar' : 'run'); this.ease(b, dt, { squat: 0, jaw: b.st > .25 ? 1 : 0, hp: b.st > .25 ? .28 : 0, lean: -.12, ny: 0 }, 9); if (b.st > .3 && !b.hit) { b.hit = true; g.c.shake = Math.max(g.c.shake, .5); g.pad.rumble(.5, .3, 500); } if (b.st > 1.25) this.set(b, 'hunt'); return; }
    if (b.state === 'hunt') {
      if (b.out > 3.4 || b.st > 40) { this.calm = 45; this.said.push({ a: 'Out of the woods', b: 'Sasquatch gives up', tone: 0 }); return void this.set(b, 'leave'); } if (r.limp) { this.stand(b, dt, face); return; }
      const v = clamp(Math.max(b.run, Math.hypot(r.vx, r.vz) * 1.12 + 1.6), b.run, 14.5), T = clamp(d / 14, 0, .8), e = this.go(b, r.x + r.vx * T, r.z + r.vz * T, d < 8 ? v : Math.min(v, b.run + .25 * d), dt, 9); this.ease(b, dt, { squat: .10, jaw: .35 + .3 * Math.sin(b.t * 7), hp: .05, lean: .10, ny: clamp(wrap(face - b.dir), -.9, .9) }, 7); b.arm(b.stun > 0 ? 'hurt' : d < 6.5 ? 'reach' : 'run');
      if (d < 1.55 && b.stun <= 0 && !(r.safe > 0) && Math.abs(r.y - b.y) < 2.2) { const s = Math.sin(b.dir), c = Math.cos(b.dir), q = R() < .5 ? -1 : 1; g.culprit = b; if (g.hurl(V(s * 6.5 - c * q * 2.5, 7.4, c * 6.5 + s * q * 2.5), V(c * -5, q * 4, s * 5), 'Thrown by Sasquatch', 'He comes back until you shoot him off')) { b.wins++; this.thud({ x: r.x, y: r.y + 1, z: r.z }, b); this.set(b, 'gloat'); b.arm('up'); g.sound.beast('sasquatch', 'angry', 1); } } return;
    }
    // after a throw he beats his chest, and waits until there is somebody to throw again
    this.stand(b, dt, face); b.arm(b.st < .5 ? 'up' : b.st < 2.4 ? 'beat' : 'run'); this.ease(b, dt, { squat: 0, jaw: b.st < 2.4 ? 1 : .1, hp: b.st < 2.4 ? .3 : 0, lean: -.1, ny: 0 }, 9); if (b.st > .6 && !b.hit) { b.hit = true; g.sound.beast('sasquatch', 'call', d); } if (b.st > 2.6 && !r.limp && !(r.safe > 0)) { if (b.wins > 2) { this.calm = 60; this.said.push({ a: 'Sasquatch wins', b: 'He goes back into the trees', tone: 2 }); this.set(b, 'leave'); } else this.set(b, 'hunt'); }
  }

  // ------------------------------------------------ what they all do
  // back into the trees, and out of the world once nobody can see it
  leave(b, dt, v = b.kind === 'sasquatch' ? 4.5 : b.amble * 1.25) {
    const { w } = this.g, d = this.far(b); this.ease(b, dt, { np: 0, hp: 0, ny: 0, jaw: 0, rear: 0, up: 0, raise: 0, squat: 0, lean: 0, roll: 0, stiff: 0 }, 4); if (b.kind === 'sasquatch') b.arm('run');
    if (!b.goal || b.st < dt * 1.5) { let best = 1e9; const a0 = R() * 6.28; for (let i = 0; i < 16; i++) { const a = a0 + i * .3927, away = Math.cos(wrap(a - Math.atan2(b.x - this.g.ride.x, b.z - this.g.ride.z))); for (let e = 3; e < 60; e += 3) { const x = b.x + Math.sin(a) * e, z = b.z + Math.cos(a) * e; if (w.open(x, z) < .4) { const s = e - 9 * away; if (s < best) { best = s; b.goal = [x + Math.sin(a) * 26, z + Math.cos(a) * 26]; } break; } } } b.goal ??= [b.x + Math.sin(b.dir) * 60, b.z + Math.cos(b.dir) * 60]; }
    const e = this.go(b, ...b.goal, v, dt, 4); if (e < 2 || b.st > 30 || d > 160 || d > 45 && w.open(b.x, b.z) < .3 && b.st > 5) { b.goal = null; this.gone(b); }
  }
  flee(b, dt) { this.leave(b, dt, b.run * .85); }
  // over it goes, legs in the air, and after a moment up again and away
  down(b, dt) { this.stand(b, dt); const up = b.kind === 'sasquatch' ? 2.6 : 2.3, k = b.st < up ? Math.min(1, (b.st / .55) ** 2) : 1 - smooth(up, up + .9, b.st); b.roll = k; b.stiff = Math.max(k, .001); this.ease(b, dt, { rear: 0, up: 0, np: .1, hp: .1, jaw: b.st < 1 ? .9 : .2, squat: 0, raise: b.st < up ? .7 : 0, lean: 0, ny: .3 * Math.sin(b.t * 5) }, 8); if (b.kind === 'sasquatch') b.arm(b.st < up ? 'roar' : 'run'); if (!b.hit && b.st > .5) { b.hit = true; this.thud({ x: b.x, y: b.y + .7, z: b.z }, b); if (this.far(b) < 40) this.g.c.shake = Math.max(this.g.c.shake, .5); } if (b.st > up + 1) { b.roll = b.stiff = 0; this.set(b, 'flee'); } }
  // hit by a ball or by a boot
  hurt(b, n, dir, how, far) {
    const g = this.g, d = this.far(b); if (b.state === 'down') { b.flinch = 1; return; } b.life -= n; b.flinch = 1; b.stun = b.kind === 'sasquatch' ? .34 : .15; b.v *= b.kind === 'sasquatch' ? .35 : .7; if (b.kind === 'sasquatch') { b.x += dir.x * .35; b.z += dir.z * .35; }
    if (b.life <= 0 && b.state !== 'flee') { this.free(b); this.wins++; b.side = R() < .5 ? 1 : -1; b.goal = null; this.set(b, 'down'); if (b === this.foe) { this.foe = null; this.calm = 75; this.wood = 0; } g.sound.beast(b.kind, 'beaten', d); return void this.said.push({ a: b.win, b: how === 'kick' ? 'With a kick' : `From ${Math.round(far * 3.28)} ft`, pts: b.pts, at: b, tone: 1 }); }
    g.sound.beast(b.kind, 'hit', d); this.said.push({ a: how === 'kick' ? 'Jump-kick' : 'Hit', b: b.kind === 'sasquatch' ? '' : `the ${b.kind}`, pts: how === 'kick' ? 150 : 50, at: b, tone: 1, small: how !== 'kick' });
    if (b.state === 'maul') { if (++b.runs > 1) { this.free(b); this.set(b, 'leave'); } } else if (b.kind === 'porcupine') { if (b.state !== 'bristle') { b.prey = this.you(); b.shots = 0; this.set(b, 'bristle'); b.cool = .4; } } else if (b.kind !== 'sasquatch' && !['warn', 'charge', 'lift'].includes(b.state)) { if (d < 48 && !g.ride.limp) { b.prey = this.you(); this.set(b, 'warn'); g.sound.beast(b.kind, 'angry', d); } else { b.goal = null; this.set(b, 'flee'); } }
  }
  free(b) { const D = b.prey?.me ? this.g.me.doll : b.prey?.a?.doll; if (D) D.hold = false; }
  shot(b, at, ball) { this.g.paint.burst(at, ball.v, ball.c, 40); b.stain(at, ball.c); this.said.push({ type: 'splat', far: at.distanceTo(ball.from) }); this.hurt(b, 1, ball.v.clone().setY(0).normalize(), 'ball', at.distanceTo(ball.from)); }
  // the marker sees them like anybody else
  targets() { return this.list.filter(b => b.state !== 'down').map(b => ({ a: b, wild: true, x: b.x, y: b.y, z: b.z, vx: Math.sin(b.dir) * b.v, vy: 0, vz: Math.cos(b.dir) * b.v, mid: b.mid + .55 * b.rear, top: b.top + .8 * b.rear, foe: b === this.foe })); }
  // does the way from p to q go through it? m is how much the body is widened
  struck(b, p, q, m) { const s = Math.sin(b.dir), c = Math.cos(b.dir); for (let i = 0; i <= 10; i++) { const u = i / 10, x = lerp(p.x, q.x, u) - b.x, z = lerp(p.z, q.z, u) - b.z, y = lerp(p.y, q.y, u) - b.y; if (Math.abs(x * s + z * c) < b.long + m * .6 && Math.abs(z * s - x * c) < b.wide + m * .6 && y > -.1 && y < b.top + .8 * b.rear + m * .3) return u; } return null; }
  ahead(b, T, o) { o.x = b.x + Math.sin(b.dir) * b.v * T; o.z = b.z + Math.cos(b.dir) * b.v * T; o.y = this.g.w.height(o.x, o.z); return o; }

  draw(cam, q) {
    for (const b of this.list) { b.draw(cam, q); const B = this.g.people.blob; if (B.n < B.cap && Math.hypot(b.x - this.g.ride.x, b.z - this.g.ride.z) > 27) { const i = B.n++, g = this.g.w.grad(b.x, b.z, .8, {}); B.T.array.set([b.x, b.y, b.z, b.top / 1.65], i * 4); B.R.array[i * 2] = g.x; B.R.array[i * 2 + 1] = g.z; } }
    let n = 0; const P = this.nP.array, D = this.nD.array, put = (p, d, L) => { P.set([p.x, p.y, p.z], n * 3); D.set([d.x * L, d.y * L, d.z * L], n * 3); n++; }; for (const o of this.quills) put(o.p, o.v.clone().normalize(), .25); for (const o of this.stuck) { if (!o.a) { put(o.p, o.d, .14); continue; } const a = o.a, m = a.fig.B[o.i], p = o.p.clone().applyMatrix4(m); if (a !== this.g.me && !a.doll) { const at = a.at; p.x += a.r.x - at[0]; p.y += this.foot(a) - at[1]; p.z += a.r.z - at[2]; } put(p, o.d.clone().transformDirection(m), .13); } this.nm.geometry.instanceCount = n; this.nm.visible = n > 0; if (n) this.nP.needsUpdate = this.nD.needsUpdate = true;
  }
}
const b0 = p => p.a ? { x: p.a.r.x, z: p.a.r.z } : p;

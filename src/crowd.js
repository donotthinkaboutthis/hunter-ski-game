// Other people: riders spread over every trail, busiest on the greens and quietest on the blacks, plus the ones on the lifts, in line and by the lodge.
import * as THREE from '../vendor/three.module.js';
import { Figure, V } from './rider.js';
import { clamp, lerp, smooth, H, W } from './world.js';

const PI = Math.PI, wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
const PER_KM = { easy: 48, intermediate: 22, advanced: 9, expert: 4 }; // riders on each kilometre of trail
const JACKETS = [['#c4431a', '#20242b'], ['#1c5d99', '#0e2740'], ['#6f8c33', '#2b3716'], ['#97254b', '#3b0d20'], ['#d8a51e', '#33302a'], ['#3b3f46', '#14161a'], ['#2c7a72', '#123431'], ['#b9b4a8', '#4a453c'], ['#5b3f8c', '#241a3b'], ['#8d2323', '#1b1c20'], ['#27425f', '#c98a1b'], ['#18191d', '#3b3f46'], ['#a5531f', '#2a211b'], ['#3f6c8f', '#d9d6cc'], ['#54606b', '#a33a1f'], ['#cfd4d6', '#27425f']];
const PANTS = ['#1b1d22', '#23262d', '#4c453a', '#2b3a55', '#6d6a60', '#1f2a24', '#3a2b24', '#15161a', '#70706c', '#46302a'], HATS = ['#17181c', '#8a2b1d', '#2f4b5e', '#b9b4a8', '#3c4a2c', '#c08a1c', '#55585e'], SKIN = ['#d9a68a', '#c98f6f', '#a86f4d', '#7d4e34', '#5a3826', '#e2b79c'], DECKS = [['#1f6f8b', '#e9e4d4'], ['#c2461f', '#16181c'], ['#17181c', '#c9a227'], ['#e6e2d6', '#2b3a55'], ['#3c5a3a', '#d8c9a2'], ['#5b3f8c', '#e8e2ea'], ['#8d2323', '#e9e4d4'], ['#26343f', '#7fa7b5']];
export const LOOKS = { // what the player wears
  ski: { jacket: ['#c9480f', '#20242b'], pants: '#1d1f25', ski: ['#1971c2', '#14161a'], helmet: '#16181d', pack: true, cut: 0, buff: '#22252b' }, board: { jacket: ['#2f6f78', '#1a2226'], pants: '#4a4338', ski: ['#c2461f', '#efe9da'], helmet: '#1a1c20', cut: 2, buff: '#b5491c', boots: '#2c2a28' } };
const rider = o => ({ x: 0, y: 0, z: 0, n: [0, 1, 0], dir: 0, yaw: 0, spin: 0, flip: 0, flipN: 0, air: false, airT: 0, brake: 0, spd: 0, steer: 0, lean: 0, edge: 0, ground: 9, land: 0, tuck: 0, load: 0, flex: 0, pop: 9, grab: 0, big: false, tumble: 0, sink: .02, skid: 0, snow: { mogul: 0, loose: .1 }, state: 'ride', sit: 0, sw: false, ...o });

export class Crowd {
  constructor(world, people, lines) {
    this.w = world; this.p = people; this.lines = lines; let s = 5; this.rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    this.trails = world.info.trails.filter(t => t.d && t.p.length > 2).map(t => this.trail(t)).filter(t => t.L > 60); for (const t of this.trails) t.next = this.follow(t);
    this.weight = this.trails.map(t => t.L / 1000 * PER_KM[t.d]); this.sum = this.weight.reduce((a, b) => a + b, 0); this.a = []; for (let i = 0; i < Math.min(700, Math.round(this.sum)); i++) this.a.push(this.make(i));
    this.still = []; this.gather(); this.sitters();
  }
  pick(a) { return a[this.rnd() * a.length | 0]; }
  look(kind) { const b = kind === 'board', hat = this.rnd() < (b ? .42 : .12), r = this.rnd(); return { jacket: this.pick(JACKETS), pants: this.pick(PANTS), ski: this.pick(DECKS), helmet: this.pick(HATS), hat: hat ? this.pick(HATS) : null, pack: !b && this.rnd() < .14, cut: r < .26 ? 0 : r < .44 ? 1 : r < .60 ? 2 : r < .84 ? 3 : b ? 4 : 0, buff: this.rnd() < .5 ? '#1b1c20' : this.pick(HATS), skin: this.pick(SKIN), boots: this.pick(['#3a3732', '#1c1d20', '#6b6458']) }; }
  // a trail as points every 6 m: x, z, heading, room to the left and right
  trail(t) {
    let p = t.p; const w = this.w; if (w.height(...p[0]) < w.height(...p.at(-1))) p = [...p].reverse(); for (let k = 0; k < 2; k++) { const q = [p[0]]; for (let i = 0; i + 1 < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1]; q.push([ax * .75 + bx * .25, az * .75 + bz * .25], [ax * .25 + bx * .75, az * .25 + bz * .75]); } q.push(p.at(-1)); p = q; }
    const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const L = c.at(-1), n = Math.max(2, Math.ceil(L / 6)), P = []; for (let i = 0, j = 0; i <= n; i++) { const s = i / n * L; while (j + 2 < c.length && c[j + 1] < s) j++; const u = (s - c[j]) / (c[j + 1] - c[j] || 1); P.push([lerp(p[j][0], p[j + 1][0], u), lerp(p[j][1], p[j + 1][1], u), 0, 0, 0]); }
    P.forEach((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)]; q[2] = Math.atan2(b[0] - a[0], b[1] - a[1]); for (const [k, sg] of [[3, -1], [4, 1]]) { let d = 0; while (d < 24) { const x = q[0] - Math.cos(q[2]) * sg * (d + 2), z = q[1] + Math.sin(q[2]) * sg * (d + 2); if (x < 20 || z < 20 || x > W - 20 || z > H - 20 || w.sample(0, x, z) < .55) break; d += 2; } q[k] = Math.max(1.2, d - 2.2); } });
    return { d: t.d, n: t.n, P, L, h: L / n };
  }
  follow(t) { const [x, z] = t.P.at(-1), y = this.w.height(x, z), o = []; for (const q of this.trails) if (q !== t) for (let i = 0; i < q.P.length - 6; i++) if (Math.hypot(q.P[i][0] - x, q.P[i][1] - z) < 26 && this.w.height(...q.P.at(-1)) < y - 6) { o.push([q, i * q.h]); break; } return o; }
  make(i) { const kind = this.rnd() < .36 ? 'board' : 'ski', a = { r: rider(), tick: i, wait: 0, fig: new Figure(kind, this.rnd() < .3), skill: this.rnd(), ph: this.rnd() * 6.28, v: 5, o: 0, oT: 0, age: 9, rest: 0, sit: 0, sitter: kind === 'board' && this.rnd() < .6 }; this.p.add(a, this.look(kind)); this.enter(a, false); return a; }
  enter(a, top) {
    let u = this.rnd() * this.sum, k = 0; while (k < this.trails.length - 1 && u > this.weight[k]) u -= this.weight[k++]; const t = a.t = this.trails[k]; a.s = top ? this.rnd() * 14 : this.rnd() * t.L * .97; a.pace = { easy: 4.6, intermediate: 7.4, advanced: 9.4, expert: 8.4 }[t.d] * (.72 + .62 * a.skill); a.wave = (24 + 26 * this.rnd()) * (t.d === 'easy' ? 1.25 : 1); a.sweep = (.55 + .75 * this.rnd()) * a.wave / 6.28; a.oT = a.o = (this.rnd() - .5) * 12; a.next = 90 + 520 * this.rnd(); a.rest = top ? 3 + 22 * this.rnd() : this.rnd() < .10 ? 20 * this.rnd() : 0; a.v = a.rest ? 0 : a.pace; a.h = null; a.gone = false; a.age = 9; a.fig.ready = false;
  }
  update(step, pl) {
    for (const a of this.a) {
      let dt = step; if (a.d > 600) { a.wait += step; if (++a.tick % 6) continue; dt = a.wait; } a.wait = 0; // the far side of the mountain moves on in bigger steps
      const t = a.t, r = a.r, i = clamp(a.s / t.h, 0, t.P.length - 1.001), k = i | 0, f = i - k, A = t.P[k], B = t.P[k + 1], th = A[2] + wrap(B[2] - A[2]) * f, room = Math.min(lerp(A[3], B[3], f), 20), roomR = Math.min(lerp(A[4], B[4], f), 20);
      // turns are a wave across the trail, as wide as there is room for
      const am = Math.min(a.sweep, (room + roomR) * .42), lo = -room + am, hi = roomR - am; a.o += (clamp(a.rest > 0 ? (a.oT > 0 ? hi + am : lo - am) : a.oT, a.rest > 0 ? -room : lo, a.rest > 0 ? roomR : hi) - a.o) * (1 - Math.exp(-dt * .45)); const kw = 6.283 / a.wave, slow = a.rest > 0 ? 0 : 1; a.amp = (a.amp ?? am) + (am * lerp(.25, 1, slow) - (a.amp ?? am)) * (1 - Math.exp(-dt * .7));
      const b = Math.atan(a.amp * kw * Math.cos(a.ph)), head = wrap(th - b), l = a.o + a.amp * Math.sin(a.ph), x = lerp(A[0], B[0], f) - Math.cos(th) * l, z = lerp(A[1], B[1], f) + Math.sin(th) * l, d = Math.hypot(x - pl.x, z - pl.z), goal = a.rest > 0 ? 0 : a.pace; a.v += clamp(goal - a.v, -3.2 * dt, 1.7 * dt); if (a.v < .05 && !slow) a.v = 0;
      const ds = a.v * Math.cos(b) * dt; a.s += ds; a.ph += kw * ds; a.next -= ds; if (a.rest > 0 && a.v < .1) a.rest -= dt; else if (a.next < 0 && a.rest <= 0) { a.rest = 6 + 26 * this.rnd(); a.next = 120 + 620 * this.rnd(); a.oT = this.rnd() < .5 ? -9 : 9; }
      if (d < 16 && slow) { const fx = Math.sin(th), fz = Math.cos(th), ahead = (pl.x - x) * fx + (pl.z - z) * fz, sd = (pl.x - x) * -fz + (pl.z - z) * fx; if (Math.abs(ahead) < 13 && Math.abs(sd) < 3.4) { a.o -= Math.sign(sd || 1) * dt * 4.2; a.oT = a.o; } }
      if (a.s >= t.L - 2) { const q = !a.gone && t.next.length && this.pick(t.next); if (q) { a.t = q[0]; a.s = q[1]; const P = q[0].P[Math.min(q[0].P.length - 1, Math.round(a.s / q[0].h))]; a.o = clamp((x - P[0]) * -Math.cos(P[2]) + (z - P[1]) * Math.sin(P[2]), -24, 24) - a.amp * Math.sin(a.ph); a.oT = (this.rnd() - .5) * 10; } else { a.s = t.L - 2; a.gone = true; a.rest = 1; a.off = (a.off ?? 0) + dt; if (d > 110 || (a.off > 6 && !a.seen)) { a.off = 0; this.enter(a, true); continue; } } }
      const rate = a.h === null || dt <= 0 ? 0 : wrap(head - a.h) / dt; a.h = head; a.w = (a.w ?? 0) + (rate - (a.w ?? 0)) * (1 - Math.exp(-dt * 6)); r.x = x; r.z = z; r.dir = r.yaw = head; r.spd = a.v; r.lean = clamp(Math.atan(-a.w * a.v / 9.81) / .82, -.86, .86); r.edge = clamp(r.lean * 1.25, -1, 1); r.steer = clamp(r.lean * 1.4, -1, 1); r.brake += ((!slow && a.v > .3 ? .75 : 0) - r.brake) * (1 - Math.exp(-dt * 4)); a.d = d; a.age += dt;
      const sit = a.sitter && !slow && a.v < .1 && a.rest > 1.6 ? 1 : 0; r.sit += clamp(sit - r.sit, -dt * 1.2, dt * 1.2);
    }
  }
  // stand, sit and slide: everyone close is posed each frame, the rest take turns
  draw(cam, pl, q) {
    const P = this.p, w = this.w, due = [], reach = P.far + 30; for (const a of this.a) {
      if (a.d > reach) { a.seen = false; continue; } const r = a.r; r.y = w.height(r.x, r.z); if (a.d < 60 || a.age > .3) { const g = w.grad(r.x, r.z, .6, a.g ??= { x: 0, z: 0 }), l = 1 / Math.hypot(g.x, 1, g.z); r.n[0] = -g.x * l; r.n[1] = l; r.n[2] = -g.z * l; r.snow.mogul = a.d < 60 ? w.sample(2, r.x, r.z) : 0; }
      a.seen = P.draw(a, r.x, r.y - .0, r.z, 0, a.g ? [a.g.x, a.g.z] : null); if (a.seen ? a.d < 36 : a.d < 14) due.push([1e9, a]); else if (a.seen || a.d < 48) due.push([a.age * 60 / a.d * (a.seen ? 1 : .4), a]); }
    due.sort((a, b) => b[0] - a[0]); let n = 0; for (const [s, a] of due) { if (s < 1e9 && ++n > 6 + 8 * q) break; a.fig.pose(a.r, w, Math.min(a.age, .25)); P.write(a, a.fig.B, a.r.x, a.r.y, a.r.z); a.age = 0; }
    for (const a of this.still) P.draw(a, a.x, a.y, a.z, a.yaw, a.g); this.riders(q);
  }
  stand(x, z, yaw, o = {}) {
    const kind = o.kind ?? (this.rnd() < .38 ? 'board' : 'ski'), g = this.w.grad(x, z, .6, {}), l = 1 / Math.hypot(g.x, 1, g.z), a = { fig: new Figure(kind, this.rnd() < .3), x, z, y: o.y ?? this.w.height(x, z), yaw: 0, g: o.y ? [0, 0] : [g.x, g.z] }, r = rider({ x, y: a.y, z, dir: yaw, yaw, n: o.y ? [0, 1, 0] : [-g.x * l, l, -g.z * l], state: 'ready', sit: o.sit ?? 0 }); this.p.add(a, this.look(kind));
    if (o.bare) a.fig.stroll(r, this.rnd()); else a.fig.pose(r, o.y ? { height: () => o.y } : this.w, 1); this.p.write(a, a.fig.B, a.x, a.y, a.z); this.still.push(a); return a;
  }
  gather() { // lift lines, and friends talking in front of the lodge
    const R = () => this.rnd() - .5; for (const l of this.lines) { const [x, y, z, yaw] = l.foot; if (x < 2300 || z > 1320) continue; const n = l.fast ? 20 : 9; for (let i = 0; i < n; i++) { const c = i % 4 - 1.5, b = 6.5 + (i / 4 | 0) * 2.25 + R() * .4, s = c * 1.15 + R() * .2, px = x - Math.sin(yaw) * b + Math.cos(yaw) * s, pz = z - Math.cos(yaw) * b - Math.sin(yaw) * s; if (px < W - 20 && this.w.posts.every(p => Math.hypot(p[0] - px, p[1] - pz) > p[2] + .5)) this.stand(px, pz, yaw + R() * .25, { kind: this.rnd() < .7 ? 'ski' : 'board' }); } }
    for (const [x, z, n] of [[2494, 1218, 3], [2508, 1229, 2], [2520, 1224, 4], [2536, 1238, 2], [2547, 1231, 3], [2561, 1245, 3], [2576, 1240, 2], [2589, 1252, 4], [2440, 1206, 2], [2475, 1226, 3], [2604, 1262, 2], [2640, 1236, 3]]) { const a0 = this.rnd() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + i * 6.283 / Math.max(3, n) + R() * .3, d = .75 + this.rnd() * .25, bare = this.rnd() < .62; this.stand(x + Math.sin(a) * d * (bare ? 1 : 1.5), z + Math.cos(a) * d * (bare ? 1 : 1.5), a + PI + R() * .5, bare ? { bare: true, kind: 'ski' } : { kind: 'ski' }); } }
  }
  sitters() { this.pool = []; for (let i = 0; i < 26; i++) { const kind = i % 3 === 2 ? 'board' : 'ski', a = { fig: new Figure(kind, i % 2 > 0) }; this.p.add(a, this.look(kind)); a.fig.seat(this.rnd()); this.p.write(a, a.fig.B, 0, 0, 0); this.pool.push(a); } }
  riders() { // about two chairs in three carry somebody uphill
    const c = this.chairs, P = this.p, e = P.cp; this.lines.forEach((l, k) => { for (let i = 0; i < l.n; i++) { if (!l.up[i]) continue; const o = (l.off + i) * 4, x = c[o], y = c[o + 1], z = c[o + 2], yaw = c[o + 3]; if (Math.hypot(x - e.x, z - e.z) / P.k > P.far) continue; const id = l.turn[i] * 131 + k * 17, h = Math.abs(Math.sin(id * 12.9898) * 43758.5453) % 1; if (h > (l.fast ? .74 : .55)) continue; const m = 1 + (h * 997 % 1) * (l.fast ? 4 : 2) | 0, s0 = -(m - 1) * .29 + ((h * 31 % 1) - .5) * Math.max(0, 2.2 - m * .58); for (let j = 0; j < m; j++) { const s = clamp(s0 + j * .58, -1.2, 1.2); P.draw(this.pool[(h * 7919 + j * 7) % this.pool.length | 0], x + Math.cos(yaw) * s, y, z - Math.sin(yaw) * s, yaw); } } });
  }
}

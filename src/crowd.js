// Other people: riders spread over every trail, busiest on the greens and quietest on the blacks, plus the ones on the lifts, in line and by the lodge.
import * as THREE from '../vendor/three.module.js';
import { Figure, V } from './rider.js';
import { M, clamp, lerp, smooth, H, W } from './world.js';

const PI = Math.PI, wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
const PER_KM = M.busy, ROAM = M.roam ?? 1e9; // riders on each kilometre of trail. On a big mountain only the trails within ROAM metres of the player are peopled, and whoever falls behind joins again further on
const JACKETS = [['#c4431a', '#20242b'], ['#1c5d99', '#0e2740'], ['#6f8c33', '#2b3716'], ['#97254b', '#3b0d20'], ['#d8a51e', '#33302a'], ['#3b3f46', '#14161a'], ['#2c7a72', '#123431'], ['#b9b4a8', '#4a453c'], ['#5b3f8c', '#241a3b'], ['#8d2323', '#1b1c20'], ['#27425f', '#c98a1b'], ['#18191d', '#3b3f46'], ['#a5531f', '#2a211b'], ['#3f6c8f', '#d9d6cc'], ['#54606b', '#a33a1f'], ['#cfd4d6', '#27425f']];
const PANTS = ['#1b1d22', '#23262d', '#4c453a', '#2b3a55', '#6d6a60', '#1f2a24', '#3a2b24', '#15161a', '#70706c', '#46302a'], HATS = ['#17181c', '#8a2b1d', '#2f4b5e', '#b9b4a8', '#3c4a2c', '#c08a1c', '#55585e'], SKIN = ['#d9a68a', '#c98f6f', '#a86f4d', '#7d4e34', '#5a3826', '#e2b79c'], DECKS = [['#1f6f8b', '#e9e4d4'], ['#c2461f', '#16181c'], ['#17181c', '#c9a227'], ['#e6e2d6', '#2b3a55'], ['#3c5a3a', '#d8c9a2'], ['#5b3f8c', '#e8e2ea'], ['#8d2323', '#e9e4d4'], ['#26343f', '#7fa7b5']];
export const LOOKS = { // what the player wears
  ski: { jacket: ['#c9480f', '#20242b'], pants: '#1d1f25', ski: ['#1971c2', '#14161a'], helmet: '#16181d', pack: true, cut: 0, buff: '#22252b' }, board: { jacket: ['#2f6f78', '#1a2226'], pants: '#4a4338', ski: ['#c2461f', '#efe9da'], helmet: '#1a1c20', cut: 2, buff: '#b5491c', boots: '#2c2a28' } };
const G = 9.81; export const rider = o => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rail: null, style: 0, press: 0, n: [0, 1, 0], dir: 0, yaw: 0, spin: 0, flip: 0, flipN: 0, air: false, airT: 0, brake: 0, spd: 0, steer: 0, lean: 0, edge: 0, ground: 9, land: 0, tuck: 0, load: 0, flex: 0, pop: 9, grab: 0, big: false, tumble: 0, sink: .02, skid: 0, snow: { mogul: 0, loose: .1 }, state: 'ride', sit: 0, sw: false, ...o });

export class Crowd {
  constructor(world, people, lines) {
    this.w = world; this.p = people; this.lines = lines; let s = 5; this.rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    this.trails = world.info.trails.filter(t => t.d && t.p.length > 2).map(t => this.trail(t)).filter(t => t.L > 60); for (const t of this.trails) { t.next = this.follow(t); if (t.park) t.f = this.features(t); }
    this.around({ x: M.runs ? world.home?.[0] ?? 0 : 0, z: world.home?.[1] ?? 0 }); this.a = []; for (let i = 0; i < (M.crowd ?? Math.min(700, Math.round(this.sum))); i++) this.a.push(this.make(i));
    this.still = []; this.gather(); this.sitters();
  }
  // the stretch of every trail that lies within reach, and how many riders it should hold
  around(p) {
    this.from = { x: p.x, z: p.z }; this.weight = this.trails.map(t => { t.a = 0; t.b = t.L; let q = t.L; if (ROAM < 1e9) { t.a = 1e9; t.b = -1; q = 0; t.P.forEach((e, i) => { if (Math.hypot(e[0] - p.x, e[1] - p.z) < ROAM) { t.a = Math.min(t.a, i * t.h); t.b = Math.max(t.b, i * t.h); q += t.h; } }); } return q / 1000 * PER_KM[t.park ? 'park' : t.d]; }); this.sum = this.weight.reduce((a, b) => a + b, 0);
  }
  // everybody moves to where the player starts
  move(p) { if (ROAM > 1e8) return; this.shy = null; this.around(p); for (const a of this.a) this.enter(a, false); }
  pick(a) { return a[this.rnd() * a.length | 0]; }
  look(kind) { const b = kind === 'board', hat = this.rnd() < (b ? .42 : .12), r = this.rnd(); return { jacket: this.pick(JACKETS), pants: this.pick(PANTS), ski: this.pick(DECKS), helmet: this.pick(HATS), hat: hat ? this.pick(HATS) : null, pack: !b && this.rnd() < .14, cut: r < .26 ? 0 : r < .44 ? 1 : r < .60 ? 2 : r < .84 ? 3 : b ? 4 : 0, buff: this.rnd() < .5 ? '#1b1c20' : this.pick(HATS), skin: this.pick(SKIN), boots: this.pick(['#3a3732', '#1c1d20', '#6b6458']) }; }
  // a trail as points every 6 m: x, z, heading, room to the left and right
  trail(t) {
    let p = t.p; const w = this.w; if (w.height(...p[0]) < w.height(...p.at(-1))) p = [...p].reverse(); for (let k = 0; k < 2; k++) { const q = [p[0]]; for (let i = 0; i + 1 < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1]; q.push([ax * .75 + bx * .25, az * .75 + bz * .25], [ax * .25 + bx * .75, az * .25 + bz * .75]); } q.push(p.at(-1)); p = q; }
    const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const L = c.at(-1), n = Math.max(2, Math.ceil(L / 6)), P = []; for (let i = 0, j = 0; i <= n; i++) { const s = i / n * L; while (j + 2 < c.length && c[j + 1] < s) j++; const u = (s - c[j]) / (c[j + 1] - c[j] || 1); P.push([lerp(p[j][0], p[j + 1][0], u), lerp(p[j][1], p[j + 1][1], u), 0, 0, 0]); }
    P.forEach((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)]; q[2] = Math.atan2(b[0] - a[0], b[1] - a[1]); for (const [k, sg] of [[3, -1], [4, 1]]) { let d = 0; while (d < 24) { const x = q[0] - Math.cos(q[2]) * sg * (d + 2), z = q[1] + Math.sin(q[2]) * sg * (d + 2); if (x < 20 || z < 20 || x > W - 20 || z > H - 20 || w.open(x, z) < .55) break; d += 2; } q[k] = Math.max(1.2, d - 2.2); } });
    return { d: t.d, n: t.n, park: t.park, P, L, h: L / n };
  }
  // the jumps and rails of the park in the measure of the trail: how far down they start and end, and how far to the right they stand
  features(t) {
    const at = (x, z) => { let b = 1e9, k = 0; t.P.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < b) { b = d; k = i; } }); const q = t.P[k], dx = x - q[0], dz = z - q[1]; return { s: k * t.h + dx * Math.sin(q[2]) + dz * Math.cos(q[2]), l: -dx * Math.cos(q[2]) + dz * Math.sin(q[2]), d: b }; }, park = this.w.park, o = [];
    for (const j of park.jumps) { const q = at(j.x, j.z); if (q.d < 24) o.push({ kind: 'jump', s0: q.s, lip: q.s + j.R, s1: q.s + j.len, l: q.l, w: j.w }); }
    for (const b of park.turns) { const q = at(...b.on); if (q.d < 24) o.push({ kind: 'turn', s0: q.s - 1, s1: q.s, l: q.l }); }
    for (const f of park.rails) { const q = at(f.p[0][0], f.p[0][2]); if (q.d < 24) o.push({ kind: 'rail', s0: q.s, lip: q.s, s1: q.s + f.H, l: q.l, rail: f }); } return o.sort((a, b) => a.s0 - b.s0);
  }
  // riders in the park look ahead, line up for something, or keep to a clear lane beside it
  line(a, t, room, roomR) {
    if (a.f && a.s < a.f.s1 + 3) return a.f; a.f = null; const near = t.f.filter(f => f.s0 > a.s + 9 && f.s0 < a.s + 62); if (!near.length) return a.turns = null; const row = near.filter(f => f.s0 < near[0].s0 + 14);
    // the banked slalom: all of its turns, or none of them and past it on the side with more room
    if (row[0].kind === 'turn') { a.turns ??= this.rnd() < .30 + .62 * a.skill; return a.f = a.turns ? { ...row[0], from: a.s, o: a.o } : { kind: null, s0: row[0].s0, s1: row[0].s1, l: room > 17 ? -19 : roomR > 17 ? 19 : 0 }; }
    a.turns = null; if (this.rnd() < .30 + .62 * a.skill) return a.f = this.pick(row); let best = 0, far = -1; for (let l = -room; l <= roomR; l += 2) { const d = Math.min(...row.map(f => Math.abs(f.l - l) - (f.w ?? 0))) - Math.abs(l) * .12; if (d > far) { far = d; best = l; } } return a.f = { kind: null, s0: row[0].s0, s1: Math.max(...row.map(f => f.s1)), l: best };
  }
  // off the lip: how long the flight will be decides what fits into it
  hop(a, x, z, th, vy, small) {
    const w = this.w, r = a.r, dx = Math.sin(th) * a.v, dz = Math.cos(th) * a.v; let T = 0, y = a.y, v = vy; while (T < 4) { T += .05; v -= G * .05; y += v * .05; if (y < w.height(x + dx * T, z + dz * T)) break; }
    a.fly = { t: 0, T, vy, spin: 0, flip: 0, from: r.spin }; r.air = true; r.airT = 0; r.pop = 0; r.big = T > .55; r.rail = null; if (small || T < .55) return; const board = a.fig.kind === 'board', k = this.rnd(), dir = this.rnd() < .5 ? -1 : 1; let n = Math.min(4, T * (.4 + 1.9 * a.skill) * (.5 + k) | 0); if (!board) n &= ~1;
    if (T > 1.1 && a.skill > .72 && this.rnd() < .3) { a.fly.flip = dir * 2 * PI; n = Math.min(n, 1) * (board ? 1 : 0); } a.fly.spin = n * PI * (this.rnd() < .5 ? -1 : 1); const g = this.rnd(); if (g < .55 + .3 * a.skill) { r.grabN = this.pick(board ? ['Indy', 'Mute', 'Melon', 'Method', 'Stalefish', 'Tail', 'Nose'] : ['Safety', 'Safety', 'Mute', 'Japan', 'Tail']); a.fly.grab = 1; } else if (!board) { r.styleN = this.pick(['Spread eagle', 'Daffy', 'Iron cross', 'Backscratcher']); a.fly.style = 1; }
  }
  soar(a, dt, x, z) {
    const f = a.fly, r = a.r; f.t += dt; f.vy -= G * dt; a.y += f.vy * dt; r.airT = f.t; r.vy = f.vy; const k = clamp(f.t / Math.max(.3, f.T - .08), 0, 1), on = smooth(.12, .34, f.t) * smooth(.10, .34, f.T - f.t); r.spin = f.spin ? f.from * (1 - k) + f.spin * smooth(0, 1, k) : f.from * Math.exp(-f.t * 8); r.flip = f.flip * smooth(.04, .96, k); r.flipN = f.flip ? 1 : 0; r.grab = f.grab ? on : 0; r.style = f.style ? on : 0;
    const g = this.w.height(x, z); if (a.y > g || f.t < .05) return; r.land = clamp((-f.vy - 1) / 11, 0, .9); r.ground = 0; if (Math.round(f.spin / PI) % 2) r.sw = !r.sw; r.spin = r.flip = r.flipN = r.grab = r.style = 0; r.air = r.big = false; a.fly = null;
  }
  follow(t) { const [x, z] = t.P.at(-1), y = this.w.height(x, z), o = []; for (const q of this.trails) if (q !== t) for (let i = 0; i < q.P.length - 6; i++) if (Math.hypot(q.P[i][0] - x, q.P[i][1] - z) < 26 && this.w.height(...q.P.at(-1)) < y - 6) { o.push([q, i * q.h]); break; } return o; }
  make(i) { const kind = this.rnd() < .36 ? 'board' : 'ski', a = { r: rider(), tick: i, wait: 0, fig: new Figure(kind, this.rnd() < .3), skill: this.rnd(), ph: this.rnd() * 6.28, v: 5, o: 0, oT: 0, age: 9, rest: 0, sit: 0, sitter: kind === 'board' && this.rnd() < .6 }; this.p.add(a, this.look(kind)); this.enter(a, false); return a; }
  enter(a, top) {
    this.p.clean(a); let u = this.rnd() * this.sum, k = 0; while (k < this.trails.length - 1 && u > this.weight[k]) u -= this.weight[k++]; const t = a.t = this.trails[k]; a.s = top && t.a < 14 ? this.rnd() * 14 : t.a + this.rnd() * (t.b - t.a) * .97; if (this.shy && ROAM < 1e9) for (let n = 0; n < 5; n++) { const q = t.P[Math.min(t.P.length - 1, a.s / t.h | 0)]; if (Math.hypot(q[0] - this.shy.x, q[1] - this.shy.z) > ROAM * .42) break; a.s = t.a + this.rnd() * (t.b - t.a) * .97; } a.pace = { easy: 4.6, intermediate: 7.4, advanced: 9.4, expert: 8.4 }[t.d] * (.72 + .62 * a.skill); a.wave = (24 + 26 * this.rnd()) * (t.d === 'easy' ? 1.25 : 1); a.sweep = (.55 + .75 * this.rnd()) * a.wave / 6.28; a.oT = a.o = (this.rnd() - .5) * 12; a.next = 90 + 520 * this.rnd(); a.rest = top ? 3 + 22 * this.rnd() : this.rnd() < .10 ? 20 * this.rnd() : 0; a.v = a.rest ? 0 : a.pace; a.h = null; a.gone = false; a.age = 9; a.fig.ready = false; a.f = a.fly = null; Object.assign(a.r, { air: false, big: false, rail: null, spin: 0, flip: 0, flipN: 0, grab: 0, style: 0 }); if (t.park) a.pace = 8.6 + 3.6 * a.skill;
  }
  update(step, pl) {
    if (ROAM < 1e9) { this.shy = pl; if (Math.hypot(pl.x - this.from.x, pl.z - this.from.z) > 160) this.around(pl); }
    for (const a of this.a) {
      if (a.d > ROAM * 1.3 && !a.doll) { a.d = 0; this.enter(a, false); }
      if (a.doll) { this.floored(a, pl); continue; } let dt = step; if (a.d > 600) { a.wait += step; if (++a.tick % 6) continue; dt = a.wait; } a.wait = 0; // the far side of the mountain moves on in bigger steps
      const t = a.t, r = a.r, i = clamp(a.s / t.h, 0, t.P.length - 1.001), k = i | 0, f = i - k, A = t.P[k], B = t.P[k + 1], th = A[2] + wrap(B[2] - A[2]) * f, room = Math.min(lerp(A[3], B[3], f), 20), roomR = Math.min(lerp(A[4], B[4], f), 20);
      // turns are a wave across the trail, as wide as there is room for
      const F = t.f && a.d < 460 && a.rest <= 0 ? this.line(a, t, room, roomR) : null, am = F ? 0 : Math.min(a.sweep, (room + roomR) * .42), lo = -room + am, hi = roomR - am, o0 = a.o; if (!F) { a.o += (clamp(a.rest > 0 ? (a.oT > 0 ? hi + am : lo - am) : a.oT, a.rest > 0 ? -room : lo, a.rest > 0 ? roomR : hi) - a.o) * (1 - Math.exp(-dt * .45)); } else if (!a.fly) { a.oT = F.l; if (F.kind === 'turn') a.o = lerp(F.o, F.l, smooth(F.from, F.s1, a.s)); else a.o += clamp((F.l - a.o) * 1.3, -.4 * a.v, .4 * a.v) * dt; } const kw = 6.283 / a.wave, slow = a.rest > 0 ? 0 : 1; a.wide = am * lerp(.25, 1, slow); a.amp = (a.amp ?? am) + (a.wide - (a.amp ?? am)) * (1 - Math.exp(-dt * .7));
      const b = Math.atan(a.amp * kw * Math.cos(a.ph) + (F && dt > 0 ? (a.o - o0) / dt / Math.max(4, a.v) : 0)), head = wrap(th - b), l = a.o + a.amp * Math.sin(a.ph), x = lerp(A[0], B[0], f) - Math.cos(th) * l, z = lerp(A[1], B[1], f) + Math.sin(th) * l, d = Math.hypot(x - pl.x, z - pl.z), goal = a.rest > 0 ? 0 : a.pace; a.v += clamp(goal - a.v, -3.2 * dt, 1.7 * dt); if (a.v < .05 && !slow) a.v = 0;
      const ds = a.v * Math.cos(b) * dt, s0 = a.s; a.s += ds; a.ph += kw * ds; a.next -= ds; if (a.rest > 0 && a.v < .1) a.rest -= dt; else if (a.next < 0 && a.rest <= 0 && !F && !a.fly) { a.rest = 6 + 26 * this.rnd(); a.next = 120 + 620 * this.rnd(); a.oT = this.rnd() < .5 ? -9 : 9; }
      if (d < 16 && slow && !a.fly && !r.rail) { const fx = Math.sin(th), fz = Math.cos(th), ahead = (pl.x - x) * fx + (pl.z - z) * fz, sd = (pl.x - x) * -fz + (pl.z - z) * fx; if (Math.abs(ahead) < 13 && Math.abs(sd) < 3.4) { a.o -= Math.sign(sd || 1) * dt * 4.2; a.oT = a.o; } } if (dt > 0) a.so = (a.o - o0) / dt;
      if (a.s >= t.L - 2) { const q = !a.gone && t.next.length && this.pick(t.next); if (q) { a.t = q[0]; a.s = q[1]; const P = q[0].P[Math.min(q[0].P.length - 1, Math.round(a.s / q[0].h))]; a.o = clamp((x - P[0]) * -Math.cos(P[2]) + (z - P[1]) * Math.sin(P[2]), -24, 24) - a.amp * Math.sin(a.ph); a.oT = (this.rnd() - .5) * 10; } else { a.s = t.L - 2; a.gone = true; a.rest = 1; a.off = (a.off ?? 0) + dt; if (d > 110 || (a.off > 6 && !a.seen)) { a.off = 0; this.enter(a, true); continue; } } }
      const rate = a.h === null || dt <= 0 ? 0 : wrap(head - a.h) / dt; a.h = head; a.w = (a.w ?? 0) + (rate - (a.w ?? 0)) * (1 - Math.exp(-dt * 6)); r.x = x; r.z = z; r.dir = r.yaw = head; r.spd = a.v; r.lean = clamp(Math.atan(-a.w * a.v / 9.81) / .82, -.86, .86); r.edge = clamp(r.lean * 1.25, -1, 1); r.steer = clamp(r.lean * 1.4, -1, 1); r.brake += ((!slow && a.v > .3 ? .75 : 0) - r.brake) * (1 - Math.exp(-dt * 4)); a.d = d; a.age += dt;
      r.ground += dt; r.pop += dt; r.vx = Math.sin(head) * a.v; r.vz = Math.cos(head) * a.v;
      // the park: up the ramp and off, or along the steel and off the end
      if (a.fly) this.soar(a, dt, x, z); else if (F?.kind && Math.abs(l - F.l) < (F.w ?? .34) && a.v > 4) {
        if (F.kind === 'jump' && s0 < F.lip && a.s >= F.lip) { a.y = this.w.height(x, z); const u = a.y - this.w.height(x - Math.sin(th), z - Math.cos(th)); this.hop(a, x, z, th, a.v * u + .3 + 1.7 * a.skill); }
        else if (F.kind === 'rail' && a.s >= F.s0 && s0 < F.s1) { const [y, m] = this.w.park.top(F.rail, Math.min(a.s, F.s1) - F.s0); if (!r.rail) a.side = F.rail.w < .2 && a.fig.kind === 'ski' || this.rnd() < .55 ? (this.rnd() < .5 ? -1 : 1) * PI / 2 : 0; r.rail = F.rail; a.y = y; r.vy = m * a.v; r.spin += (a.side - r.spin) * (1 - Math.exp(-dt * 9)); if (a.s >= F.s1) this.hop(a, x, z, th, m * a.v + .5, true); }
      } else if (r.rail) { a.y = this.w.height(x, z) + .3; this.hop(a, x, z, th, 0, true); }
      const sit = a.sitter && !slow && a.v < .1 && a.rest > 1.6 ? 1 : 0; r.sit += clamp(sit - r.sit, -dt * 1.2, dt * 1.2);
    }
  }
  // where a rider will be in T seconds, further down the same wave, for a marker that aims ahead
  ahead(a, T, o) {
    const t = a.t, kw = 6.283 / a.wave, goal = a.rest > 0 ? 0 : a.pace, n = Math.ceil(T / .15) || 1, h = T / n, so = a.so ?? 0; let s = a.s, ph = a.ph, v = a.v, m = a.amp ?? 0; for (let i = 0; i < n; i++) { v += clamp(goal - v, -3.2 * h, 1.7 * h); const d = v * Math.cos(Math.atan(m * kw * Math.cos(ph) + (a.f ? so / Math.max(4, v) : 0))) * h; s += d; ph += kw * d; m += (a.wide - m) * (1 - Math.exp(-h * .7)); }
    const i = clamp(s / t.h, 0, t.P.length - 1.001), k = i | 0, f = i - k, A = t.P[k], B = t.P[k + 1], th = A[2] + wrap(B[2] - A[2]) * f, l = a.o + so * T + m * Math.sin(ph); o.x = lerp(A[0], B[0], f) - Math.cos(th) * l; o.z = lerp(A[1], B[1], f) + Math.sin(th) * l; const g = this.w.height(o.x, o.z); o.y = a.fly ? Math.max(g, a.y + a.fly.vy * T - G * T * T / 2) : a.r.rail ? a.y : g; return o;
  }
  // hit by paint: the body lies where it fell. Once up again the rider goes on from there
  floored(a, pl) {
    const D = a.doll, r = a.r; r.x = D.at.x; r.z = D.at.z; a.d = Math.hypot(r.x - pl.x, r.z - pl.z); if (D.phase !== 'done' && a.d < 260) return; a.doll = null; const P = a.t.P; let b = 1e9, k = 0; P.forEach((q, i) => { const d = Math.hypot(q[0] - r.x, q[1] - r.z); if (d < b) { b = d; k = i; } }); const q = P[k], dx = r.x - q[0], dz = r.z - q[1]; a.s = clamp(k * a.t.h + dx * Math.sin(q[2]) + dz * Math.cos(q[2]), 0, a.t.L - 3); a.o = a.oT = -dx * Math.cos(q[2]) + dz * Math.sin(q[2]); a.amp = 0; a.ph = 0; a.v = 0; a.rest = .5; a.h = null; a.f = a.fly = null; a.sitter = false; Object.assign(r, { spin: 0, load: 0, flip: 0, state: 'ride', y: D.at.y }); a.age = 9; a.fig.ready = false;
  }
  // stand, sit and slide: everyone close is posed each frame, the rest take turns
  draw(cam, pl, q) {
    const P = this.p, w = this.w, due = [], reach = P.far + 30; for (const a of this.a) {
      if (a.d > reach) { a.seen = false; continue; } if (a.doll) { this.lying(a); continue; } const r = a.r, up = a.fly || r.rail; r.y = up ? a.y : w.height(r.x, r.z); if (up) { r.n[0] = r.n[2] = 0; r.n[1] = 1; } else if (a.d < 60 || a.age > .3) { const g = w.grad(r.x, r.z, .6, a.g ??= { x: 0, z: 0 }), l = 1 / Math.hypot(g.x, 1, g.z); r.n[0] = -g.x * l; r.n[1] = l; r.n[2] = -g.z * l; r.snow.mogul = a.d < 60 ? w.sample(2, r.x, r.z) : 0; }
      a.seen = P.draw(a, r.x, r.y, r.z, 0, a.g && !up ? [a.g.x, a.g.z] : null); if (a.seen ? a.d < 36 : a.d < 14) due.push([1e9, a]); else if (a.seen || a.d < 48) due.push([a.age * 60 / a.d * (a.seen ? 1 : .4), a]); }
    due.sort((a, b) => b[0] - a[0]); let n = 0; for (const [s, a] of due) { if (s < 1e9 && ++n > 6 + 8 * q) break; a.fig.pose(a.r, w, Math.min(a.age, .25)); P.write(a, a.fig.B, a.r.x, a.r.y, a.r.z); a.age = 0; }
    for (const a of this.still) { if (a.doll) { const D = a.doll; if (this.lying(a) && D.phase === 'done') { a.doll = null; a.x = D.at.x; a.y = D.at.y; a.z = D.at.z; const g = w.grad(a.x, a.z, .6, {}); a.g = [g.x, g.z]; } } else P.draw(a, a.x, a.y, a.z, a.yaw, a.g); } this.riders(q);
  }
  lying(a) { const p = a.doll.at; a.seen = this.p.draw(a, p.x, p.y, p.z, 0, null); this.p.write(a, a.fig.B, p.x, p.y, p.z); return true; }
  stand(x, z, yaw, o = {}) {
    const kind = o.kind ?? (this.rnd() < .38 ? 'board' : 'ski'), g = this.w.grad(x, z, .6, {}), l = 1 / Math.hypot(g.x, 1, g.z), a = { fig: new Figure(kind, this.rnd() < .3), x, z, y: o.y ?? this.w.height(x, z), yaw: 0, g: o.y ? [0, 0] : [g.x, g.z] }, r = rider({ x, y: a.y, z, dir: yaw, yaw, n: o.y ? [0, 1, 0] : [-g.x * l, l, -g.z * l], state: 'ready', sit: o.sit ?? 0 }); a.stance = r; a.bare = !!o.bare; this.p.add(a, this.look(kind));
    if (o.bare) a.fig.stroll(r, this.rnd()); else a.fig.pose(r, o.y ? { height: () => o.y } : this.w, 1); this.p.write(a, a.fig.B, a.x, a.y, a.z); this.still.push(a); return a;
  }
  gather() { // lift lines, and friends talking in front of the lodge
    const R = () => this.rnd() - .5, far = l => this.w.mine.reduce((b, p) => Math.min(b, Math.hypot(p[0] - l.foot[0], p[1] - l.foot[2])), 1e9); let left = this.p.room - 40 - M.friends.reduce((b, q) => b + q[2], 0); // a resort with fifty lifts has no room for fifty lines: those by the runs come first
    for (const l of this.lines.filter(l => !l.side && M.lines(l.foot[0], l.foot[2])).sort((a, b) => far(a) - far(b))) { const [x, y, z, yaw] = l.foot, n = Math.min(l.fast ? 20 : 9, left); left -= n; for (let i = 0; i < n; i++) { const c = i % 4 - 1.5, b = 6.5 + (i / 4 | 0) * 2.25 + R() * .4, s = c * 1.15 + R() * .2, px = x - Math.sin(yaw) * b + Math.cos(yaw) * s, pz = z - Math.cos(yaw) * b - Math.sin(yaw) * s; let clear = px < W - 20; this.w.near(px, pz, 3, p => { if (Math.hypot(p[0] - px, p[1] - pz) <= p[2] + .5) clear = false; }); if (clear) this.stand(px, pz, yaw + R() * .25, { kind: this.rnd() < .7 ? 'ski' : 'board' }); } }
    for (const [x, z, n] of M.friends) { const a0 = this.rnd() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + i * 6.283 / Math.max(3, n) + R() * .3, d = .75 + this.rnd() * .25, bare = this.rnd() < .62; this.stand(x + Math.sin(a) * d * (bare ? 1 : 1.5), z + Math.cos(a) * d * (bare ? 1 : 1.5), a + PI + R() * .5, bare ? { bare: true, kind: 'ski' } : { kind: 'ski' }); } }
  }
  sitters() { this.pool = []; for (let i = 0; i < 26; i++) { const kind = i % 3 === 2 ? 'board' : 'ski', a = { fig: new Figure(kind, i % 2 > 0) }; this.p.add(a, this.look(kind)); a.fig.seat(this.rnd()); this.p.write(a, a.fig.B, 0, 0, 0); this.pool.push(a); } if (M.packed) { this.tow = []; for (let i = 0; i < 6; i++) { const a = { fig: new Figure('ski', i % 2 > 0) }; this.p.add(a, this.look('ski')); a.fig.pose(rider({ state: 'ready' }), { height: () => 0 }, 1); this.p.write(a, a.fig.B, 0, 0, 0); this.tow.push(a); } } }
  riders() { // about two chairs in three carry somebody uphill
    const c = this.chairs, P = this.p, e = P.cp; this.lines.forEach((l, k) => { if (l.away || l.tram || l.kind === 'gondola') return; for (let i = 0; i < l.n; i++) { if (!l.up[i]) continue; const o = (l.off + i) * 4, x = c[o], y = c[o + 1], z = c[o + 2], yaw = c[o + 3]; if (Math.hypot(x - e.x, z - e.z) / P.k > P.far) continue; const id = l.turn[i] * 131 + k * 17, h = Math.abs(Math.sin(id * 12.9898) * 43758.5453) % 1; if (h > (l.fast ? .74 : .55)) continue; if (l.set.drag ??= /bar|platter|sling/.test(l.kind)) { const five = l.kind === 'slingshot', n = five ? l.seats : l.kind === 't-bar' ? 2 : 1, m = five && h < .3 ? n - 1 : n, back = five ? .38 : 0, g = this.w.grad(x, z, 1, this.gt ??= {}); for (let j = 0; j < m; j++) { const s = (j - (n - 1) / 2) * .8, px = x + Math.cos(yaw) * s - Math.sin(yaw) * back, pz = z - Math.sin(yaw) * s - Math.cos(yaw) * back; P.draw(this.tow[(h * 7919 + j * 5) % 6 | 0], px, this.w.height(px, pz), pz, yaw, [g.x, g.z]); } continue; } const m = 1 + (h * 997 % 1) * (l.fast ? l.seats : Math.min(2, l.seats)) | 0, wide = l.seats === 4 ? 1.2 : l.seats * .29, s0 = -(m - 1) * .29 + ((h * 31 % 1) - .5) * Math.max(0, 2 * wide - .2 - m * .58); for (let j = 0; j < m; j++) { const s = clamp(s0 + j * .58, -wide, wide); P.draw(this.pool[(h * 7919 + j * 7) % this.pool.length | 0], x + Math.cos(yaw) * s, y, z - Math.sin(yaw) * s, yaw); } } });
  }
}

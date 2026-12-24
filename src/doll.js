// A rider who has been hit: fifteen points held together by sticks and thrown about by speed, gravity and the slope. Some go down simply, some
// make a scene of it. When everything has come to rest they get up, brush it off and ride on.
import * as THREE from '../vendor/three.module.js';
import { V, rig, frame } from './rider.js';
import { clamp, lerp, smooth } from './world.js';

const HR = 0, HL = 1, SR = 2, SL = 3, HEAD = 4, ER = 5, EL = 6, WR = 7, WL = 8, KR = 9, KL = 10, AR = 11, AL = 12, TR = 13, TL = 14, N = 15, S = 1 / 120, G = 9.81, UP = V(0, 1, 0);
const THICK = [.13, .13, .11, .11, .13, .06, .06, .05, .05, .08, .08, .11, .11, .03, .03];
// how they go: chance, words for it, points, and whether skis and poles come off
export const WAYS = {
  flop: { p: .24, n: 'Down they go', v: 0 }, spin: { p: .14, n: 'Pirouette', v: 60 }, launch: { p: .16, n: 'Blown off their feet', v: 80 }, cartwheel: { p: .14, n: 'Cartwheels', v: 100, loose: .5 },
  yard: { p: .13, n: 'Yard sale', v: 150, loose: 1 }, goodbye: { p: .11, n: 'The long goodbye', v: 200 }, timber: { p: .08, n: 'Timber', v: 120 }, toss: { p: 0, n: 'Tossed', v: 0 } };
export function way(r) { for (const k in WAYS) if ((r -= WAYS[k].p) < 0) return k; return 'flop'; }

export class Doll {
  // a: the person, at: where they are now, vel: how fast they were going, shot: the way the ball flew
  constructor(a, world, at, vel, shot, kind, spray) {
    this.a = a; this.fig = a.fig; this.w = world; this.spray = spray; this.kind = kind; this.t = 0; this.acc = 0; this.phase = kind === 'goodbye' ? 'act' : 'fall'; this.quiet = 0; this.shot = shot.clone().setY(0).normalize(); this.vel = vel.clone(); this.at = at.clone(); this.board = a.fig.kind === 'board' && !a.bare; this.g = {}; this.heavy = kind === 'goodbye' ? .62 : 1; this.gear = [];
    this.off = a.bare; if (this.phase === 'fall') this.drop();
  }
  // from the pose they were in to points with a speed
  drop() {
    const f = this.fig, J = f.now, d = this.at.clone().sub(V(...f.p.at)), x = this.x = new Float64Array(N * 3), p = this.p = new Float64Array(N * 3), put = (i, v) => { const q = v.clone(); if (J.turn) q.applyMatrix4(J.turn); q.add(d); x[i * 3] = q.x; x[i * 3 + 1] = q.y; x[i * 3 + 2] = q.z; };
    [[HR, J.hj[0]], [HL, J.hj[1]], [SR, J.sh[0]], [SL, J.sh[1]], [HEAD, J.hd], [ER, J.el[0]], [EL, J.el[1]], [WR, J.wr[0]], [WL, J.wr[1]], [KR, J.kn[0]], [KL, J.kn[1]], [AR, J.ank[0].p], [AL, J.ank[1].p]].forEach(([i, v]) => put(i, v)); const way = WAYS[this.kind], loose = !this.board && !this.off && Math.random() < (way.loose ?? 0), foot = this.off || loose ? .17 : .52; this.foot = foot;
    if (this.board) { const z = V().setFromMatrixColumn(f.B[16], 2), c = V().setFromMatrixPosition(f.B[16]), b = J.ank[1].p.clone().sub(J.ank[0].p).normalize(); this.sign = Math.sign(b.dot(z)) || 1; put(TR, c.clone().addScaledVector(b, -.70).addScaledVector(V().setFromMatrixColumn(f.B[16], 1), .09)); put(TL, c.clone().addScaledVector(b, .70).addScaledVector(V().setFromMatrixColumn(f.B[16], 1), .09)); } else { put(TR, J.ank[0].p.clone().addScaledVector(J.ank[0].f, foot)); put(TL, J.ank[1].p.clone().addScaledVector(J.ank[1].f, foot)); }
    // sticks: 0 keeps the length, 1 keeps at least, 2 at most
    const k = this.k = [[HR, HL, .19, 0], [SR, SL, .376, 0], [HR, SR, .5086, 0], [HL, SL, .5086, 0], [HR, SL, .5745, 0], [HL, SR, .5745, 0], [HEAD, SR, .2725, 0], [HEAD, SL, .2725, 0], [HEAD, HR, .60, 1], [HEAD, HL, .60, 1], [SR, ER, .295, 0], [SL, EL, .295, 0], [ER, WR, .27, 0], [EL, WL, .27, 0], [SR, WR, .16, 1], [SL, WL, .16, 1], [HR, KR, .411, 0], [HL, KL, .411, 0], [KR, AR, .4055, 0], [KL, AL, .4055, 0], [HR, AR, .34, 1], [HL, AL, .34, 1], [KR, KL, .15, 1], [WR, HL, .12, 1], [WL, HR, .12, 1], [SR, KR, .30, 1], [SL, KL, .30, 1]];
    if (this.board) k.push([AR, AL, .524, 0], [AR, TR, .438, 0], [AL, TL, .438, 0], [AR, TL, .962, 0], [AL, TR, .962, 0], [TR, TL, 1.40, 0]); else { const h = Math.hypot(.4055, foot); k.push([AR, TR, foot, 0], [AL, TL, foot, 0], [KR, TR, h * .93, 1], [KR, TR, h * 1.10, 2], [KL, TL, h * .93, 1], [KL, TL, h * 1.10, 2], [AR, AL, .16, 1], [HR, AL, .34, 1], [HL, AR, .34, 1]); }
    if (this.kind === 'timber') { this.stiff = []; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) this.stiff.push([i, j, Math.hypot(x[i * 3] - x[j * 3], x[i * 3 + 1] - x[j * 3 + 1], x[i * 3 + 2] - x[j * 3 + 2]), 0]); }
    this.shove(); this.bones();
    // what comes off flies on by itself
    const R = () => Math.random() - .5, free = i => { const e = f.B[i], q = new THREE.Quaternion().setFromRotationMatrix(e), o = V().setFromMatrixPosition(e); if (Math.abs(e.determinant()) < .1) return; this.gear.push({ i, o, q, v: this.vel.clone().multiplyScalar(.75).add(V(R() * 5, 2.2 + Math.random() * 3.4, R() * 5)), s: V(R() * 16, R() * 10, R() * 16), pole: i > 17 }); };
    if (loose) { free(16); free(17); } if (!this.board && !this.off) { free(18); free(19); }
  }
  shove() {
    const { x, p, vel, shot, kind } = this, r = Math.random, c = V(), side = V().crossVectors(shot, UP).normalize(), way = vel.length() > 2 ? vel.clone().setY(0).normalize() : shot.clone(), over = V().crossVectors(UP, way).normalize(), v = vel.clone(), s = V(); for (let i = 0; i < N; i++) c.add(V(x[i * 3], x[i * 3 + 1], x[i * 3 + 2])); c.divideScalar(N);
    if (kind === 'flop') { v.multiplyScalar(.85).addScaledVector(shot, 1.3); s.copy(V().crossVectors(UP, shot)).multiplyScalar(1.6).add(V(0, r() * 3 - 1.5, 0)); }
    if (kind === 'spin') { v.multiplyScalar(.8).add(V(0, 2.4 + r(), 0)); s.set(0, (r() < .5 ? -1 : 1) * (13 + 5 * r()), 0).addScaledVector(side, 1.2); }
    if (kind === 'launch') { v.multiplyScalar(.35).addScaledVector(shot, 6 + 2 * r()).add(V(0, 4.2 + 1.6 * r(), 0)); s.copy(V().crossVectors(UP, shot)).multiplyScalar(5.5 + 3 * r()); }
    if (kind === 'cartwheel') { v.multiplyScalar(1.05).addScaledVector(way, 2.5).add(V(0, 3.6 + r(), 0)); s.copy(way).multiplyScalar((r() < .5 ? -1 : 1) * 1.5).addScaledVector(over, 9 + 2 * r()); }
    if (kind === 'yard') { v.multiplyScalar(1).addScaledVector(way, 2).add(V(0, 3.2 + r(), 0)); s.copy(over).multiplyScalar(8 + 3 * r()).add(V(0, r() * 8 - 4, 0)); }
    if (kind === 'goodbye') { v.multiplyScalar(.5).addScaledVector(shot, .8); s.copy(V().crossVectors(UP, shot)).multiplyScalar(1.1); }
    if (kind === 'timber') { v.multiplyScalar(.55); s.copy(V().crossVectors(UP, r() < .5 ? shot : side)).multiplyScalar(.9); c.y -= .8; }
    this.hurl(v, s, kind === 'timber' ? 0 : .7, c);
  }
  // all of it at one speed, turning about its middle, with a little of its own for every joint
  hurl(v, s, j = .7, c = null) { const { x, p } = this, r = Math.random; if (!x) return this; if (!c) { c = V(); for (let i = 0; i < N; i++) c.add(V(x[i * 3], x[i * 3 + 1], x[i * 3 + 2])); c.divideScalar(N); } for (let i = 0; i < N; i++) { const q = V().crossVectors(s, V(x[i * 3] - c.x, x[i * 3 + 1] - c.y, x[i * 3 + 2] - c.z)).add(v); p[i * 3] = x[i * 3] - (q.x + (r() - .5) * j) * S; p[i * 3 + 1] = x[i * 3 + 1] - (q.y + (r() - .5) * j) * S; p[i * 3 + 2] = x[i * 3 + 2] - (q.z + (r() - .5) * j) * S; } this.quiet = 0; return this; }
  // a blow on top of what it is doing
  jolt(v, j) { const { p } = this, r = Math.random; if (!p) return; for (let i = 0; i < N; i++) { p[i * 3] -= (v.x + (r() - .5) * j) * S; p[i * 3 + 1] -= (v.y + (r() - .5) * j) * S; p[i * 3 + 2] -= (v.z + (r() - .5) * j) * S; } this.quiet = 0; }
  // how high the hips are over the snow
  get hips() { return this.x ? (this.x[1] + this.x[4]) / 2 : this.at.y + .9; }
  tick() {
    const { x, p, w } = this, g = -G * S * S * this.heavy; let fast = 0; for (let i = 0; i < N * 3; i++) { const v = (x[i] - p[i]) * .9988; p[i] = x[i]; x[i] += v + (i % 3 === 1 ? g : 0); if (Math.abs(v) > fast) fast = Math.abs(v); } this.fast = fast / S;
    const up = this.lift; if (up > 0) { this.lift -= S; x[WR * 3 + 1] += (up > .35 ? 26 : 0) * S * S; x[ER * 3 + 1] += (up > .35 ? 12 : 0) * S * S; } // one last wave
    const e = w.grad(x[0], x[2], .7, this.g), l = 1 / Math.hypot(e.x, 1, e.z), nx = -e.x * l, ny = l, nz = -e.z * l, list = this.stiff && this.t < 1.5 ? this.stiff : this.k;
    for (let n = 0; n < 6; n++) {
      for (const [i, j, L, how] of list) { const a = i * 3, b = j * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.hypot(dx, dy, dz) || 1e-4; if (how === 1 ? d >= L : how === 2 && d <= L) continue; const k = (d - L) / d * .5; x[a] += dx * k; x[a + 1] += dy * k; x[a + 2] += dz * k; x[b] -= dx * k; x[b + 1] -= dy * k; x[b + 2] -= dz * k; }
      if (n % 2 === 0) continue; for (let i = 0; i < N; i++) { const a = i * 3, d = (w.height(x[a], x[a + 2]) + THICK[i] - x[a + 1]) * ny; if (d <= 0) continue; x[a] += nx * d; x[a + 1] += ny * d; x[a + 2] += nz * d; const ux = x[a] - p[a], uy = x[a + 1] - p[a + 1], uz = x[a + 2] - p[a + 2], un = ux * nx + uy * ny + uz * nz, tx = ux - un * nx, ty = uy - un * ny, tz = uz - un * nz, tl = Math.hypot(tx, ty, tz), lim = d * (i > 10 && !this.off && !this.gear.some(q => q.i < 18) ? .10 : .62) + 2e-6, f = tl <= lim ? 1 : lim / tl; x[a] -= tx * f; x[a + 1] -= ty * f; x[a + 2] -= tz * f; if (d > .02 && tl > .02 && Math.random() < .3) this.puff(x[a], x[a + 1], x[a + 2], ux / S, uz / S); }
    }
  }
  puff(x, y, z, vx, vz) { for (let k = 0; k < 7; k++) this.spray?.put(x, y, z, vx * .5 + (Math.random() - .5) * 3, .8 + Math.random() * 2.2, vz * .5 + (Math.random() - .5) * 3, .09 + Math.random() * .10, .5 + Math.random() * .6); }
  step(dt) {
    if (this.phase === 'done') return; this.t += dt;
    if (this.phase === 'act') { // staggers on a little, turning, hand on heart
      const k = Math.exp(-dt * 1.1); this.vel.multiplyScalar(k); this.at.addScaledVector(this.vel, dt); this.at.y = this.w.height(this.at.x, this.at.z); this.pose({ spd: 0, drama: this.t }); if (this.t > 2.5) { this.phase = 'fall'; this.t = 0; this.fig.drama = 0; this.drop(); } return;
    }
    if (this.phase === 'fall') { this.acc += dt; while (this.acc >= S) { this.acc -= S; this.tick(); this.tools(); } this.bones(); if (this.kind === 'goodbye' && !this.waved && this.t > 2.2 && this.fast < .7) { this.waved = 1; this.lift = 1.3; } this.quiet = this.fast < (this.quick ? 2.2 : .32) ? this.quiet + dt : 0; if ((this.quick ? this.quiet > .22 && this.t > .9 || this.t > 3 : this.quiet > 1.1 && this.t > 2 || this.t > 9) && !(this.lift > 0) && !this.hold) { this.phase = 'lie'; this.t = 0; this.stay = this.quick ? .1 : .5 + Math.random() * 1.8; } return; }
    if (this.phase === 'lie') { if (this.t > this.stay) { this.phase = 'rise'; this.t = 0; this.B0 = this.fig.B.map(b => b.clone()); this.up(); } return; }
    // up again, through a crouch
    const k = clamp(this.t / (this.quick ? .85 : 1.25), 0, 1), T = this.target(1 - smooth(.35, 1, k)), J = rig().rest[this.fig.kind], e = smooth(0, 1, k), a = V(), b = V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(); this.fig.B.forEach((m, i) => {
      const A = this.B0[i], B = T[i]; if (Math.abs(A.determinant()) < .1 || Math.abs(B.determinant()) < .1) return m.copy(k > .5 ? B : A); const j = i < 16 ? V().setFromMatrixPosition(J[i].clone().invert()) : V(); a.copy(j).applyMatrix4(A); b.copy(j).applyMatrix4(B); qa.setFromRotationMatrix(A); qb.setFromRotationMatrix(B); qa.slerp(qb, e); a.lerp(b, e); m.makeRotationFromQuaternion(qa); j.applyMatrix4(m); m.setPosition(a.sub(j)); });
    if (k >= 1) this.phase = 'done';
  }
  // skis and poles on their own: they tumble, then lie flat and slide to a stop
  tools() {
    for (const o of this.gear) { if (o.still) continue; o.v.y -= G * S; o.o.addScaledVector(o.v, S); const sp = o.s.length(); if (sp > .01) o.q.premultiply(new THREE.Quaternion().setFromAxisAngle(o.s.clone().divideScalar(sp), sp * S)); const g = this.w.height(o.o.x, o.o.z) + .02; if (o.o.y > g) continue; const e = this.w.grad(o.o.x, o.o.z, .5, {}), n = V(-e.x, 1, -e.z).normalize(), vn = o.v.dot(n); o.o.y = g; if (vn < 0) o.v.addScaledVector(n, -vn * 1.2); o.v.multiplyScalar(.965); o.s.multiplyScalar(.86);
      const axis = V(0, 1, 0).applyQuaternion(o.q), want = o.pole ? axis.clone().addScaledVector(n, -axis.dot(n)).normalize() : axis.dot(n) < 0 ? n.clone().negate() : n; o.q.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(axis, want), .10)); if (o.v.length() < .25 && sp < .3) o.still = true; }
    for (const o of this.gear) this.fig.B[o.i].makeRotationFromQuaternion(o.q).setPosition(o.o);
  }
  // sixteen bones from fifteen points
  bones() {
    const { x, fig } = this, P = i => V(x[i * 3], x[i * 3 + 1], x[i * 3 + 2]), hr = P(HR), hl = P(HL), sr = P(SR), sl = P(SL), hm = hr.clone().add(hl).multiplyScalar(.5), sm = sr.clone().add(sl).multiplyScalar(.5), u = sm.clone().sub(hm).normalize(), R = sr.clone().sub(sl).add(hr).sub(hl).normalize(), f = V().crossVectors(u, R).normalize(); if (!Number.isFinite(u.x + f.x)) return;
    const hip = hm.clone().addScaledVector(u, .03), m1 = hip.clone().addScaledVector(u, .19), ch = m1.clone().addScaledVector(u, .20), nk = ch.clone().addScaledVector(u, .15), hd = P(HEAD), hu = hd.clone().sub(nk).normalize(), J = rig().J[fig.kind].head; fig.bone('hips', hip, m1, f); fig.bone('spine', m1, ch, f); fig.bone('chest', ch, nk, f); frame(fig.B[3], hd, hu, f.clone().addScaledVector(hu, .01)).multiply(new THREE.Matrix4().makeTranslation(-J.x, -J.y, -J.z)); fig.head.copy(hd);
    const knee = [P(KR), P(KL)], ank = [P(AR), P(AL)], tip = [P(TR), P(TL)], hj = [hr, hl], el = [P(ER), P(EL)], wr = [P(WR), P(WL)], sh = [sr, sl]; let bt = null, bu, bz; if (this.board) { bz = tip[1].clone().sub(tip[0]).normalize(); bu = knee[0].clone().add(knee[1]).sub(ank[0]).sub(ank[1]); bu.addScaledVector(bz, -bu.dot(bz)).normalize(); bt = V().crossVectors(bz, bu); }
    ['R', 'L'].forEach((q, i) => {
      const toe = bt ? bt.clone() : tip[i].clone().sub(ank[i]).normalize(), bend = knee[i].clone().sub(hj[i].clone().add(ank[i]).multiplyScalar(.5)), front = bend.multiplyScalar(9).addScaledVector(toe, .35).addScaledVector(f, .25); fig.bone('thigh' + q, hj[i], knee[i], front); fig.bone('shin' + q, knee[i], ank[i], front);
      const uu = bt ? bu.clone() : knee[i].clone().sub(ank[i]); uu.addScaledVector(toe, -uu.dot(toe)).normalize(); const side = V().crossVectors(uu, toe), an = rig().J[fig.kind]['an' + q]; fig.B[rig().idx['foot' + q]].makeBasis(side, uu, toe).setPosition(ank[i]).multiply(new THREE.Matrix4().makeTranslation(-an.x, -an.y, -an.z));
      if (!bt && !this.off && !this.gear.some(o => o.i === 16 + i)) fig.B[16 + i].makeBasis(side, uu, toe).setPosition(ank[i].clone().addScaledVector(uu, -.118).addScaledVector(toe, .03));
      const d = wr[i].clone().sub(el[i]).normalize(), af = f.clone().addScaledVector(u, .2); fig.bone('arm' + q, sh[i], el[i], af); fig.bone('fore' + q, el[i], wr[i], af); fig.bone('hand' + q, wr[i], wr[i].clone().add(d), af);
    });
    if (bt) { const z = bz.clone().multiplyScalar(this.sign), sd = V().crossVectors(bu, z), mid = ank[0].clone().add(ank[1]).multiplyScalar(.5).addScaledVector(bu, -.127).addScaledVector(bt, .035); fig.B[16].makeBasis(sd, bu, z).setPosition(mid); }
    this.at.set(hm.x, this.w.height(hm.x, hm.z), hm.z);
  }
  // the figure's own way of standing, where the body came to rest
  pose(o) { const r = this.a.r ?? this.a.stance, f = this.fig; Object.assign(r, { x: this.at.x, y: this.at.y, z: this.at.z, spd: o.spd, air: false, rail: null, spin: o.drama ? 1.1 * Math.sin(o.drama * 1.3) + o.drama * .8 : 0, flip: 0, flipN: 0, grab: 0, style: 0, load: o.load ?? 0, lean: 0, edge: 0, steer: 0, brake: 0, sit: 0, ground: 9 }); const e = this.w.grad(r.x, r.z, .6, {}), l = 1 / Math.hypot(e.x, 1, e.z); r.n = [-e.x * l, l, -e.z * l]; f.drama = o.drama ?? 0; this.a.bare ? f.stroll(r, .3) : f.pose(r, this.w, .05); f.drama = 0; }
  up() { this.at.y = this.w.height(this.at.x, this.at.z); }
  target(low) { const keep = this.fig.B.map(b => b.clone()); this.pose({ spd: 0, load: low }); const T = this.fig.B.map(b => b.clone()); this.fig.B.forEach((b, i) => b.copy(keep[i])); return T; }
}

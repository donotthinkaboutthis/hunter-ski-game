// The ride: fixed 120 Hz ski simulation on the open mountain. Speed, grip, pop and landing rules started from
// Sim.h in Downhill by Ethan (MIT, see THIRD_PARTY.md) and were rebuilt for skis or a snowboard and no fixed course.
import { clamp, lerp, smooth, W, H } from './world.js';

export const DT = 1 / 120, G = 9.81, PI = Math.PI;
export const wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
const TRICK = [0, 250, 650, 1150, 1800, 2600];

export class Ride {
  constructor(world) { this.w = world; this.kind = 'ski'; this.goofy = false; this.g = { x: 0, z: 0 }; this.obs = []; this.g2 = { x: 0, z: 0 }; this.reset(915, 1597, 0); }
  reset(x, z, yaw) {
    const w = this.w; Object.assign(this, { x, z, y: w.height(x, z), vx: 0, vy: 0, vz: 0, spd: 0, dir: yaw, yaw, steer: 0, lean: 0, tuck: 0, brake: 0, load: 0, air: false, airT: 0, est: 0, big: false, spin: 0, spinRate: 0, flip: 0, flipRate: 0, flipN: 0, flipDir: 0, grab: 0, grabT: 0, ground: 9, land: 0, tumble: 0, safe: 1, skid: 0, prevJump: false, popped: false, pop: 9,
      sw: false, grabN: 'Indy', state: 'ready', clock: 0, top: 0, drop: 0, dist: 0, score: 0, falls: 0, near: 0, tricks: 0, bestAir: 0, bestTrick: null, hi: w.height(x, z), start: w.height(x, z), sink: .02, snow: w.snow(x, z), height: 0, events: [], stuck: 0, flex: 0, flexV: 0, vyl: 0, edge: 0, n: [0, 1, 0], gload: 1, passed: new Set() });
    this.normal(); return this;
  }
  say(type, a, b, tone = 0) { this.events.push({ type, a, b, tone }); }
  go() { if (this.state === 'ready') { this.state = 'ride'; this.spd = 2.5; } }
  normal() { const g = this.w.grad(this.x, this.z, .45, this.g), l = 1 / Math.hypot(g.x, 1, g.z); this.tn = [-g.x * l, l, -g.z * l]; }
  step(inp) {
    const dt = DT; if (this.state === 'ready') { this.normal(); this.settle(inp, dt); return; }
    if (this.state === 'ride') this.clock += dt;
    const live = this.state === 'ride' && this.tumble <= 0, i = live ? inp : { steer: 0, tuck: 0, brake: this.state === 'done' ? 1 : 0, jump: false, flip: 0 };
    this.steer += (i.steer - this.steer) * (1 - Math.exp(-dt * (Math.abs(i.steer) > Math.abs(this.steer) ? 7.5 : 10))); this.tuck += ((i.tuck && !i.brake ? 1 : 0) - this.tuck) * (1 - Math.exp(-dt * 6)); this.brake += (i.brake - this.brake) * (1 - Math.exp(-dt * 7));
    const ox = this.x, oz = this.z, oy = this.y;
    if (this.tumble > 0) { this.tumble -= dt; if (this.tumble <= 0) { this.safe = 1.2; this.spd = Math.max(this.spd, 1); } } if (this.safe > 0) this.safe -= dt;
    this.air ? this.fly(i, dt) : this.glide(i, dt);
    this.hit(); this.prevJump = i.jump; this.pop += dt; this.ground += this.air ? 0 : dt;
    this.x = clamp(this.x, 12, W - 12); this.z = clamp(this.z, 12, H - 12);
    this.dist += Math.hypot(this.x - ox, this.z - oz); if (this.y < oy) this.drop += oy - this.y; this.top = Math.max(this.top, this.spd); this.settle(i, dt);
  }
  glide(i, dt) {
    const w = this.w, g = w.grad(this.x, this.z, .45, this.g), sn = this.snow = w.snow(this.x, this.z), sd = Math.sin(this.dir), cd = Math.cos(this.dir), sl = g.x * sd + g.z * cd, c = 1 / Math.sqrt(1 + sl * sl);
    this.normal(); const v = this.spd, brd = this.kind === 'board', steep = Math.hypot(g.x, g.z), ice = this.ice = sn.groom * smooth(.30, .62, steep) * .55;
    this.sink += ((.012 + .15 * sn.loose / (1 + v * v / 160) + .03 * sn.loose * Math.abs(this.lean)) - this.sink) * Math.min(1, dt * 14);
    const slip = wrap(this.yaw - this.dir), hold = this.brake;
    let a = -G * sl * c - .24 - sn.loose * (.30 + 7. * this.sink * smooth(1, 9, v)) * (brd ? .74 : 1) - lerp(.0062, brd ? .0036 : .0029, this.tuck) * v * v * (1 - .12 * ice) - .55 * this.lean * this.lean - hold * (1 - .30 * ice) * (5.6 + .06 * v) - Math.abs(Math.sin(slip)) * v * .42;
    if (this.tumble > 0) a -= 2.6 * Math.max(0, v - 3); if (this.state === 'done') a -= 2;
    if (this.state === 'ride' && !i.brake && this.tumble <= 0 && v < 6.5) a += (1.5 + 2.2 * i.tuck) * (brd ? .8 : 1) * (1 - v / 6.5) + Math.max(0, G * sl * c) * (1 - v / 6.5) * .9; // skate and pole until gravity takes over
    this.spd = Math.max(0, v + a * dt); if (hold > .5 && this.spd < .4 && Math.abs(a) * dt < .4) this.spd *= .9;
    // edges: quick at low speed, long arcs at high speed
    let rate = lerp(2.15, .98, clamp((v - 4) / 24, 0, 1)) * lerp(1, .62, this.tuck) * lerp(1, 1.45, hold) * (1 - .12 * sn.loose); if (this.tumble > 0) rate *= .1;
    this.yaw -= this.steer * rate * dt;
    // the fall line pulls on flat skis, and hard on anyone who has almost stopped facing uphill
    if (steep > .02) { const fall = Math.atan2(-g.x, -g.z), d = wrap(fall - this.yaw), pull = (.32 * (1 - Math.abs(this.steer)) * steep * (1 - .7 * hold) + (v < 3 && sl > .03 ? 1.6 : 0)); this.yaw += clamp(d, -1, 1) * pull * dt; }
    const grip = 1 - .34 * ice - .10 * sn.loose, resp = lerp(9.5, 5.6, clamp(v / 28, 0, 1)) * lerp(1, .42, hold); this.dir += wrap(this.yaw - this.dir) * (1 - Math.exp(-resp * grip * dt));
    const side = g.x * cd - g.z * sd; this.dir -= side * G * c * (.05 + .10 * ice) / Math.max(6, v) * dt * smooth(1, 5, v) * (1 - .4 * Math.abs(this.steer)); // side slopes shave you downhill
    this.skid += ((Math.abs(slip) * 1.6 + hold * .9) * smooth(2, 9, v) - this.skid) * Math.min(1, dt * 10); this.yaw = wrap(this.yaw); this.dir = wrap(this.dir);
    const hs = this.spd * c, nx = this.x + Math.sin(this.dir) * hs * dt, nz = this.z + Math.cos(this.dir) * hs * dt, ny = w.height(nx, nz), vg = (ny - this.y) / dt, can = this.state === 'ride' && this.tumble <= 0;
    if (i.jump && can) this.load = Math.min(1, this.load + dt / .36);
    if (can && !i.jump && this.prevJump && this.load > 0 && v > 1.2) { const up = Math.max(vg, -2 + .9 * vg) + (2.3 + 2.3 * this.load) * (1 - .15 * sn.loose); this.load = 0; this.leave(hs, up); this.popped = true; this.advance(dt); this.y = Math.max(this.y, w.height(this.x, this.z) + .01); return; }
    // legs soak up small rolls; a real lip at speed lets go
    const cling = 6 + 9 * this.brake + (this.ground < .15 ? 30 * this.land : 0), drop = this.vy - vg;
    if (can && this.lift(nx, nz, hs, dt) && drop > (G + cling) * dt * .5 && v > 7) { const up = this.vy + (this.load > 0 ? 1.4 + 1.8 * this.load : 0); this.popped = this.load > 0; this.load = 0; this.leave(hs, up); this.advance(dt); return; }
    if (!i.jump) this.load = Math.max(0, this.load - dt * 6);
    this.gload += ((vg - this.vy) / dt / G * .5 + 1 - this.gload) * Math.min(1, dt * 12); this.x = nx; this.z = nz; this.y = ny; this.vx = Math.sin(this.dir) * hs; this.vz = Math.cos(this.dir) * hs; this.vy = vg; this.height = 0; this.spin *= Math.exp(-dt * (Math.abs(this.spin) > .8 ? 5 : 8)); this.flip *= Math.exp(-dt * 8);
    if (this.state === 'ride' && this.spd < .5 && !i.brake) { this.stuck += dt; } else this.stuck = 0;
  }
  // would a ballistic skier clear the snow over the next quarter second?
  lift(x, z, hs, dt) { const t = .22, vx = Math.sin(this.dir) * hs, vz = Math.cos(this.dir) * hs, y = this.y + this.vy * t - .5 * G * t * t; return y > this.w.height(x + vx * t, z + vz * t) + .16; }
  advance(dt) { this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; }
  leave(hs, up) {
    this.air = true; this.airT = 0; this.vx = Math.sin(this.dir) * hs; this.vz = Math.cos(this.dir) * hs; this.vy = up; this.spin = this.flip = this.spinRate = this.flipRate = 0; this.flipN = 0; this.grab = this.grabT = 0; this.est = this.predict(); this.big = this.est > .55; this.pop = 0; this.from = [this.x, this.z];
  }
  predict() { let { x, y, z, vx, vy, vz } = this; for (let t = .05; t < 5; t += .05) { vy -= G * .05; x += vx * .05; y += vy * .05; z += vz * .05; if (y < this.w.height(x, z)) return t; } return 5; }
  fly(i, dt) {
    this.airT += dt; this.vy -= G * dt; const k = 1 - .0016 * this.spd * dt; this.vx *= k; this.vz *= k; const rx = -Math.cos(this.dir), rz = Math.sin(this.dir), s = this.steer * (this.big ? 1.2 : 2.4) * dt; this.vx += rx * s; this.vz += rz * s; this.dir = Math.atan2(this.vx, this.vz); this.yaw += wrap(this.dir - this.yaw) * 5 * dt; this.advance(dt); this.spd = Math.hypot(this.vx, this.vy, this.vz);
    const gr = this.w.height(this.x, this.z), g = this.w.grad(this.x, this.z, .6, this.g); this.height = this.y - gr; const cl = g.x * this.vx + g.z * this.vz - this.vy, ttg = this.ttg = cl > .1 ? Math.max(0, this.height) / cl : 9; { const l = 1 / Math.hypot(g.x, 1, g.z), q = clamp(this.vy / Math.max(4, this.spd), -.7, .5) * .55; this.tn = [-Math.sin(this.dir) * q * .6 - g.x * l * .4, 1, -Math.cos(this.dir) * q * .6 - g.z * l * .4]; }
    if (this.big && this.tumble <= 0 && this.state === 'ride') {
      const tgt = Math.round((this.spin + this.spinRate * .2) / PI) * PI, set = !this.popped || Math.abs(i.steer) < .3 || (ttg < .24 && Math.abs(tgt - this.spin) < 1);
      if (set) this.spinRate += ((tgt - this.spin) * 62 - this.spinRate * 15) * dt; else if (this.airT > .08) this.spinRate += clamp(-i.steer * 6.4 - this.spinRate, -26 * dt, 26 * dt); this.spin += this.spinRate * dt;
      const gb = i.jump && this.airT > .18 && ttg > .16; if (gb && !this.grab) this.grabN = i.tuck ? 'Nose' : i.brake ? 'Tail' : i.steer * this.toes() < -.3 ? 'Melon' : 'Indy'; this.grab = clamp(this.grab + (gb ? dt : -dt) / .16, 0, 1); if (this.grab > .7) this.grabT += dt;
      const left = this.est - this.airT; if (i.flip && !this.flipN && left > .5) { this.flipN = 1; this.flipDir = i.flip; } if (this.flipN && i.flip === this.flipDir && this.flipN < 3) { const need = (2 * PI * (this.flipN + 1) - this.flip * this.flipDir) / 10.5 + .24; if (this.flip * this.flipDir - 2 * PI * (this.flipN - 1) > 4.2 && left > need) this.flipN++; }
      if (this.flipN) { const rem = 2 * PI * this.flipN - this.flip * this.flipDir, want = Math.min(10.5, Math.max(4.6, rem / Math.max(.06, left - .24)), rem * 7); let r = this.flipRate * this.flipDir; r += clamp(want - r, -120 * dt, 42 * dt); this.flipRate = r * this.flipDir; this.flip += this.flipRate * dt; }
    }
    if (this.y <= gr && this.airT > .02) { this.y = gr; this.touch(); }
  }
  touch() {
    const g = this.w.grad(this.x, this.z, .45, this.g), l = 1 / Math.hypot(g.x, 1, g.z), vg = g.x * this.vx + g.z * this.vz, imp = Math.max(0, (vg - this.vy) * l), str = clamp((imp - 1.2) / 9.5, 0, 1), hs = Math.hypot(this.vx, this.vz), tl = Math.hypot(hs, vg) || 1, s = (this.vx * this.vx + this.vz * this.vz + this.vy * vg) / tl;
    this.air = false; this.spd = Math.max(s, hs * .8) * (1 - .05 * str); this.vy = vg; this.ground = 0; this.land = str; this.height = 0; this.say('land', str);
    const halves = Math.round(Math.abs(this.spin) / PI), err = Math.abs(Math.abs(this.spin) - halves * PI), turns = Math.round(Math.abs(this.flip) / (2 * PI)), ferr = Math.abs(wrap(this.flip)), front = this.flip > 0, turned = this.spin; let name = this.trick(halves, turns, front, turned);
    // half turns: a board just carries on the other way round, a skier swings back to face downhill
    if (halves % 2 && this.kind === 'board') { this.sw = !this.sw; this.spin = wrap(turned - Math.sign(turned) * PI); } else this.spin = wrap(turned); this.flip = wrap(this.flip); this.spinRate = this.flipRate = 0; this.flipN = 0; this.grab = 0; this.load = 0;
    if (this.state !== 'ride' || this.tumble > 0) return; this.bestAir = Math.max(this.bestAir, this.airT);
    if (ferr > 1.05) return this.fall('Under-rotated'); if (err > 1.3) return this.fall('Caught an edge'); if (imp > 13.5) return this.fall('Too much air');
    if (!this.big || this.airT < .6) return;
    let pts = TRICK[Math.min(5, halves)] + [0, 900, 2600, 5200][turns] + Math.round(this.airT * 130), full = name;
    if (this.grabT > .2) { pts += 180 + Math.round(this.grabT * 340); full = this.kind !== 'board' ? name + ' with a safety grab' : halves || turns ? `${name} ${this.grabN}` : `${this.grabN} grab`; } name = full[0].toUpperCase() + full.slice(1); pts = Math.round(pts / 10) * 10; this.score += pts; this.tricks++; if (!this.bestTrick || pts > this.bestTrick[1]) this.bestTrick = [name, pts];
    this.say('trick', name, `${this.airT.toFixed(1)} s in the air, +${pts.toLocaleString('en-US')}`, 1);
  }
  // +1 when the toes point right of travel: a regular rider, or a goofy one riding switch
  toes() { return (this.goofy ? -1 : 1) * (this.sw ? -1 : 1); }
  trick(halves, turns, front, turned) {
    const deg = halves * 180, open = turned * this.toes() > 0; if (turns) return ['', '', 'Double ', 'Triple '][turns] + (front ? 'frontflip' : 'backflip') + (halves ? ' ' + deg : ''); if (!halves) return this.airT > 1.6 ? 'Huge air' : 'Clean air';
    if (this.kind !== 'board') return `${deg}`; if (open && this.sw) return halves === 1 ? 'Half Cab' : halves === 2 ? 'Cab' : `Cab ${deg}`; return `${this.sw ? 'Switch ' : ''}${open ? 'frontside' : 'backside'} ${deg}`;
  }
  fall(why) { if (this.tumble > 0 || this.state !== 'ride') return; this.tumble = 1.5; this.falls++; this.spd *= .45; this.vx *= .45; this.vz *= .45; this.load = 0; this.grab = 0; this.spin = this.flip = 0; this.big = false; this.say('fall', why, 'Back on your feet in a second', 2); }
  hit() {
    if (this.safe > 0 && this.tumble <= 0) return; const o = this.w.obstacles(this.x, this.z, 2.2, this.obs), fx = Math.sin(this.dir), fz = Math.cos(this.dir);
    for (const [ox, oz, r, kind, id] of o) {
      const dx = this.x - ox, dz = this.z - oz, d = Math.hypot(dx, dz), R = r + .28; if (this.air && this.height > (kind === 'tree' ? this.w.tree.h[id] * .9 : 7)) continue;
      if (d < R) { const lat = dx * -fz + dz * fx, sg = lat < 0 ? -1 : 1; this.x = ox + -fz * sg * (R + .1); this.z = oz + fx * sg * (R + .1); if (!this.air) this.y = this.w.height(this.x, this.z); if (this.tumble > 0 || this.state !== 'ride') { this.spd *= .5; continue; }
        if (Math.abs(lat) > R * .75 || this.spd < 4) { this.spd *= .7; this.yaw = this.dir -= sg * .15; this.safe = .4; this.say('bump', kind === 'tree' ? 'Brushed a trunk' : `Clipped a ${kind}`, '', 2); } else { this.dir = this.yaw = wrap(this.dir - sg * .5); this.fall(kind === 'tree' ? 'Hit a tree' : `Hit a ${kind}`); this.safe = 0; } return; }
      if (d < r + 1.3 && this.spd > 11 && !this.passed.has(id) && this.state === 'ride' && dx * fx + dz * fz > 0) { this.passed.add(id); this.near++; this.score += 100; if (kind === 'tree') this.say('near', 'Close one', '+100', 1); }
    }
  }
  // everything the picture eases rather than snaps
  settle(i, dt) {
    const v = this.spd, target = this.air ? this.steer * .10 : this.steer * lerp(.22, .92, clamp(v / 17, 0, 1)) * (1 - .45 * this.brake); this.lean += (target - this.lean) * (1 - Math.exp(-dt * 9)); this.edge += ((this.air ? 0 : clamp(this.lean * 1.15, -1, 1)) - this.edge) * (1 - Math.exp(-dt * 13));
    const k = 1 - Math.exp(-dt * (this.air ? 5 : 16)); let l = 0; for (let j = 0; j < 3; j++) { this.n[j] += (this.tn[j] - this.n[j]) * k; l += this.n[j] ** 2; } l = Math.sqrt(l); for (let j = 0; j < 3; j++) this.n[j] /= l;
    const q = !this.air && this.ground > .06 ? clamp((this.vy - this.vyl) / dt, -28, 28) : 0; this.vyl = this.vy; this.flexV += (-196 * this.flex - 17 * this.flexV - 1.2 * q) * dt; this.flex = clamp(this.flex + this.flexV * dt, -.14, .07);
  }
}

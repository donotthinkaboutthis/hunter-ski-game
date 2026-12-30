// The ride: a ski simulation in steps of about 1/120 s on the open mountain. Speed, grip, pop and landing rules started from
// Sim.h in Downhill by Ethan (MIT, see THIRD_PARTY.md) and were rebuilt for skis or a snowboard and no fixed course.
import { M, clamp, lerp, smooth, W, H } from './world.js';

export const DT = 1 / 120, G = 9.81, PI = Math.PI;
export const wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
const PUSH = 11, SPENT = 25; // the rocket: how hard it pushes from a standstill, and the speed at which it has nothing left to add
const EASY = !!M.polish, GRACE = .11, TAP = .3; // a jump pressed this many seconds too late still counts, and so does a short press that ends this long before the landing
const TRICK = [0, 250, 650, 1150, 1800, 2600], Q = PI / 2;
// Tricks are picked with what is held as they start. Rows: down, nothing, up. Columns: left, nothing, right for skis, and heels, nothing, toes for a board
const GRABS = { board: [['Stalefish', 'Tail', 'Crail'], ['Melon', 'Indy', 'Mute'], ['Method', 'Nose', 'Japan']], ski: [['Tail', 'Tail', 'Tail'], ['Mute', 'Safety', 'Japan'], ['Truck driver', 'Nose', 'Truck driver']] };
const STYLES = { board: [['Tail poke', 'Tail poke', 'Tail poke'], ['Shifty', 'Shifty', 'Shifty'], ['Nose poke', 'Nose poke', 'Nose poke']], ski: [['Backscratcher', 'Backscratcher', 'Backscratcher'], ['Iron cross', 'Spread eagle', 'Iron cross'], ['Daffy', 'Daffy', 'Daffy']] };
const WORTH = { Mute: 1.15, Nose: 1.25, Tail: 1.25, Stalefish: 1.35, Method: 1.45, Japan: 1.4, Crail: 1.5, 'Truck driver': 1.6, Daffy: 1.2, Backscratcher: 1.3, 'Iron cross': 1.15 };
const ON = { box: 'box', rail: 'rail', tube: 'tube', rainbow: 'rainbow rail', flatdown: 'flat-down box', kink: 'kink rail', wide: 'wide box' };

export class Ride {
  constructor(world) { this.w = world; this.kind = 'ski'; this.goofy = false; this.g = { x: 0, z: 0 }; this.obs = []; this.g2 = { x: 0, z: 0 }; this.reset(915, 1597, 0); }
  reset(x, z, yaw) {
    const w = this.w; Object.assign(this, { x, z, y: w.height(x, z), vx: 0, vy: 0, vz: 0, spd: 0, dir: yaw, yaw, steer: 0, lean: 0, tuck: 0, brake: 0, load: 0, air: false, airT: 0, est: 0, big: false, spin: 0, spinRate: 0, flip: 0, flipRate: 0, flipN: 0, flipDir: 0, grab: 0, grabT: 0, ground: 9, land: 0, tumble: 0, safe: 1, skid: 0, prevJump: false, popped: false, pop: 9,
      sw: false, grabN: 'Indy', state: 'ready', clock: 0, top: 0, drop: 0, dist: 0, score: 0, falls: 0, near: 0, tricks: 0, bestAir: 0, bestTrick: null, hi: w.height(x, z), start: w.height(x, z), sink: .02, snow: w.snow(x, z), height: 0, events: [], chain: 0, gate: 0, gateT: 0, thrust: 0, firing: false, last: -99, rail: null, wait: 0, free: false, press: 0, pressing: false, ask: false, tapT: 9, letT: 9, spun: 0, swT: 0, kickT: 9, limp: false, style: 0, styleN: 'Shifty', styleT: 0, stuck: 0, blow: 0, met: null, flex: 0, flexV: 0, vyl: 0, edge: 0, n: [0, 1, 0], gload: 1, passed: new Set() });
    this.normal(); return this;
  }
  say(type, a, b, tone = 0) { this.events.push({ type, a, b, tone }); }
  go() { if (this.state === 'ready') { this.state = 'ride'; this.spd = 2.5; } }
  normal() { const g = this.w.grad(this.x, this.z, .45, this.g), l = 1 / Math.hypot(g.x, 1, g.z); this.tn = [-g.x * l, l, -g.z * l]; }
  step(inp, dt = DT) {
    if (this.state === 'ready') { this.normal(); this.settle(inp, dt); return; }
    if (this.state === 'ride') this.clock += dt; if (this.limp) return; this.kickT += dt;
    const live = this.state === 'ride' && this.tumble <= 0, i = live ? inp : { steer: 0, tuck: 0, brake: this.state === 'done' ? 1 : 0, jump: false, flip: 0, style: false }, butter = this.pressing || this.rail;
    this.steer += (i.steer - this.steer) * (1 - Math.exp(-dt * (Math.abs(i.steer) > Math.abs(this.steer) ? 7.5 : 10))); this.tuck += ((i.tuck && !i.brake ? 1 : 0) - this.tuck) * (1 - Math.exp(-dt * 6)); this.brake += ((butter ? 0 : i.brake) - this.brake) * (1 - Math.exp(-dt * 7));
    const ox = this.x, oz = this.z, oy = this.y, up = this.air; if (EASY) this.timing(i, dt);
    if (this.tumble > 0) { this.tumble -= dt; if (this.tumble <= 0) { this.safe = 1.2; this.spd = Math.max(this.spd, 1); } } if (this.safe > 0) this.safe -= dt;
    if (live && i.kick && !this.kicking && this.kickT > .72 && !this.rail) this.lash(); this.kicking = !!i.kick; this.jet(live && i.boost && !i.brake && !this.air && !this.rail, dt); this.wait -= dt; this.air ? this.fly(i, dt) : this.rail ? this.grind(i, dt) : this.glide(i, dt);
    if (EASY && up && !this.air && !this.rail && live && this.tumble <= 0 && this.letT < GRACE && !this.grabT) this.ask = true; if (!this.rail) this.hit(); this.prevJump = i.jump; this.pop += dt; this.ground += this.air ? 0 : dt;
    this.x = clamp(this.x, 12, W - 12); this.z = clamp(this.z, 12, H - 12);
    for (const b of this.w.park.turns) if ((ox - b.x) * b.dx + (oz - b.z) * b.dz < 0 && (this.x - b.x) * b.dx + (this.z - b.z) * b.dz >= 0) this.pass(b);
    this.dist += Math.hypot(this.x - ox, this.z - oz); if (this.y < oy) this.drop += oy - this.y; this.top = Math.max(this.top, this.spd); this.settle(i, dt);
  }
  // how long ago the jump was pressed and let go. Just past a lip it can still be used
  timing(i, dt) {
    this.tapT += dt; this.letT += dt; if (i.jump && !this.prevJump) { this.tapT = 0; if (this.air && !this.popped && !this.free && this.airT < GRACE && this.state === 'ride' && this.tumble <= 0) { this.vy += 2.3; this.popped = true; this.pop = 0; this.est = this.airT + this.predict(); this.big = this.est > .55; this.say('leap', .3); } } if (!i.jump && this.prevJump) this.letT = this.air && this.tapT < TAP ? 0 : 9;
  }
  // the rocket burns while it is held, on the snow only. A hop does not put it out
  jet(on, dt) { if (on && !this.firing && this.thrust < .15) this.say('boost'); this.firing = !!on; this.thrust += ((on ? 1 : 0) - this.thrust) * (1 - Math.exp(-dt * (on ? 14 : 7))); if (this.thrust < .001) this.thrust = 0; }
  // a flying kick, off the snow if need be
  lash() { this.kickT = 0; if (!this.air) { const v = Math.hypot(this.vx, this.vz), hs = Math.max(4.6, v + 1.3), g = this.w.grad(this.x, this.z, .8, {}), up = (g.x * Math.sin(this.dir) + g.z * Math.cos(this.dir)) * hs + 3; this.load = 0; this.leave(hs, up); this.big = false; this.popped = true; } this.say('kick'); }
  // thrown about by something bigger: somebody else moves the body until it is up again
  fling() { this.limp = true; this.tumble = 9; this.air = this.big = this.free = this.pressing = false; this.rail = null; this.spd = this.vx = this.vy = this.vz = this.thrust = this.load = this.grab = this.style = this.press = this.spin = this.flip = this.skid = this.edge = this.lean = 0; this.kickT = 9; }
  getUp(x, z) { this.limp = false; this.tumble = 0; this.safe = 2.4; this.x = x; this.z = z; this.y = this.w.height(x, z); this.spd = 1.2; this.yaw = this.dir; this.steer = this.tuck = this.brake = 0; this.ground = 9; this.normal(); }
  glide(i, dt) {
    const w = this.w, g = w.grad(this.x, this.z, .45, this.g), sn = this.snow = w.snow(this.x, this.z), sd = Math.sin(this.dir), cd = Math.cos(this.dir), sl = g.x * sd + g.z * cd, c = 1 / Math.sqrt(1 + sl * sl);
    this.normal(); const v = this.spd, brd = this.kind === 'board', steep = Math.hypot(g.x, g.z), ice = this.ice = sn.groom * smooth(.30, .62, steep) * .55;
    this.sink += ((.012 + .15 * sn.loose / (1 + v * v / 160) + .03 * sn.loose * Math.abs(this.lean)) - this.sink) * Math.min(1, dt * 14);
    const slip = wrap(this.yaw - this.dir), hold = this.brake;
    let a = -G * sl * c - .24 - sn.loose * (.30 + 7. * this.sink * smooth(1, 9, v)) * (brd ? .74 : 1) - lerp(.0062, brd ? .0036 : .0029, this.tuck) * v * v * (1 - .12 * ice) - .55 * this.lean * this.lean - hold * (1 - .30 * ice) * (5.6 + .06 * v) - Math.abs(Math.sin(slip)) * v * .42;
    a += this.thrust * PUSH * Math.max(0, 1 - v / SPENT); if (this.tumble > 0) a -= 2.6 * Math.max(0, v - 3); if (this.state === 'done') a -= 2;
    if (this.state === 'ride' && !i.brake && this.tumble <= 0 && v < 6.5) a += (1.5 + 2.2 * i.tuck) * (brd ? .8 : 1) * (1 - v / 6.5) + Math.max(0, G * sl * c) * (1 - v / 6.5) * .9; // skate and pole until gravity takes over
    this.spd = Math.max(0, v + a * dt); if (hold > .5 && this.spd < .4 && Math.abs(a) * dt < .4) this.spd *= .9;
    // edges: quick at low speed, long arcs at high speed
    let rate = lerp(2.15, .98, clamp((v - 4) / 24, 0, 1)) * lerp(1, .62, this.tuck) * lerp(1, 1.45, hold) * (1 - .12 * sn.loose); if (this.tumble > 0) rate *= .1;
    // a butter: the weight goes over one end, the other end lifts, and the turn spins the rider instead of the track
    const can = this.state === 'ride' && this.tumble <= 0, press = can && i.style && v > 2.5; if (press && !this.pressing) { this.nose = i.brake ? -1 : 1; this.spun = 0; } if (!press && this.pressing) this.unpress(); this.pressing = press; this.press += ((press ? this.nose : 0) - this.press) * (1 - Math.exp(-dt * 8));
    if (press) { this.spinRate += (-i.steer * 5.4 - this.spinRate) * (1 - Math.exp(-dt * 8)); this.spin += this.spinRate * dt; this.spun += this.spinRate * dt; rate *= .16; } else this.spinRate = 0;
    if (brd) this.swT = 0; else if (this.sw && !press && (this.swT += dt) > (i.tuck ? .3 : 2.6) && Math.abs(this.spin) < .3) { this.sw = false; this.swT = 0; this.spin = PI * (this.steer > 0 ? -1 : 1); } // skiers swing back to face the way they go
    this.yaw -= this.steer * rate * dt;
    // the fall line pulls on flat skis, and hard on anyone who has almost stopped facing uphill
    if (steep > .02) { const fall = Math.atan2(-g.x, -g.z), d = wrap(fall - this.yaw), pull = (.32 * (1 - Math.abs(this.steer)) * steep * (1 - .7 * hold) + (v < 3 && sl > .03 && this.thrust < .3 ? 1.6 : 0)); this.yaw += clamp(d, -1, 1) * pull * dt; }
    const grip = 1 - .34 * ice - .10 * sn.loose, resp = lerp(9.5, 5.6, clamp(v / 28, 0, 1)) * lerp(1, .42, hold); this.dir += wrap(this.yaw - this.dir) * (1 - Math.exp(-resp * grip * dt));
    const side = g.x * cd - g.z * sd; this.dir -= side * G * c * (.05 + .10 * ice) / Math.max(6, v) * dt * smooth(1, 5, v) * (1 - .4 * Math.abs(this.steer)); // side slopes shave you downhill
    this.skid += ((Math.abs(slip) * 1.6 + hold * .9) * smooth(2, 9, v) - this.skid) * Math.min(1, dt * 10); this.yaw = wrap(this.yaw); this.dir = wrap(this.dir);
    const hs = this.spd * c, nx = this.x + Math.sin(this.dir) * hs * dt, nz = this.z + Math.cos(this.dir) * hs * dt, ny = w.height(nx, nz), vg = (ny - this.y) / dt, pk = w.park.height(nx, nz);
    // where the snow of a park turns up, the part of the speed that points into it is lost: a foot that is let out costs next to nothing, an edge some of it. Nobody falls over a slope
    if (pk > .05 && vg > this.vy && hs > .5) this.spd *= Math.cos(Math.min(1.2, Math.atan(vg / hs) - Math.atan(this.vy / hs)));
    if (can && pk > .1 && this.wait <= 0) { const q = w.park.near(nx, ny, nz, .25); if (q && q.s < 1 && ny > q.y - .24 && this.along(q.f) > .86) return this.mount(q); }
    if (this.ask) { this.ask = false; if (can && v > 1.2) { this.leave(hs, Math.max(vg, -2 + .9 * vg) + 2.6 * (1 - .15 * sn.loose)); this.popped = true; this.say('leap', .3); this.advance(dt); this.y = Math.max(this.y, w.height(this.x, this.z) + .01); return; } }
    if (i.jump && can) this.load = Math.min(1, this.load + dt / .36);
    if (can && !i.jump && this.prevJump && this.load > 0 && v > 1.2) { const up = Math.max(vg, -2 + .9 * vg) + (2.3 + 2.3 * this.load) * (1 - .15 * sn.loose); if (EASY) this.say('leap', this.load); this.load = 0; this.leave(hs, up); this.popped = true; this.advance(dt); this.y = Math.max(this.y, w.height(this.x, this.z) + .01); return; }
    // legs soak up small rolls; a real lip at speed lets go
    const cling = 6 + 9 * this.brake + (this.ground < .15 ? 30 * this.land : 0), drop = this.vy - vg;
    if (can && this.lift(nx, nz, hs, dt) && drop > (G + cling) * dt * .5 && v > 7) { const up = this.vy + (this.load > 0 ? 1.4 + 1.8 * this.load : 0); this.popped = this.load > 0; this.load = 0; this.leave(hs, up); this.advance(dt); return; }
    if (!i.jump) this.load = Math.max(0, this.load - dt * 6);
    this.gload += ((vg - this.vy) / dt / G * .5 + 1 - this.gload) * Math.min(1, dt * 12); this.x = nx; this.z = nz; this.y = ny; this.vx = Math.sin(this.dir) * hs; this.vz = Math.cos(this.dir) * hs; this.vy = vg; this.height = 0; if (!press) this.spin *= Math.exp(-dt * (Math.abs(this.spin) > .8 ? 5 : 8)); this.flip *= Math.exp(-dt * 8);
    if (this.state === 'ride' && this.spd < .5 && !i.brake) { this.stuck += dt; } else this.stuck = 0;
  }
  // would a ballistic skier clear the snow over the next quarter second?
  lift(x, z, hs, dt) { const t = .22, vx = Math.sin(this.dir) * hs, vz = Math.cos(this.dir) * hs, y = this.y + this.vy * t - .5 * G * t * t; return y > this.w.height(x + vx * t, z + vz * t) + .16; }
  advance(dt) { this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; }
  leave(hs, up) {
    if (this.pressing) this.unpress(); this.air = true; this.airT = 0; this.vx = Math.sin(this.dir) * hs; this.vz = Math.cos(this.dir) * hs; this.vy = up; this.square(); this.flip = this.spinRate = this.flipRate = 0; this.flipN = 0; this.grab = this.grabT = this.style = this.styleT = 0; this.free = this.pressing = false; this.press = 0; this.est = this.predict(); this.big = this.est > .55; this.pop = 0; if (EASY) this.flexV += .7; this.from = [this.x, this.z];
  }
  predict() { let { x, y, z, vx, vy, vz } = this; for (let t = .05; t < 5; t += .05) { vy -= G * .05; x += vx * .05; y += vy * .05; z += vz * .05; if (y < this.w.height(x, z)) return t; } return 5; }
  fly(i, dt) {
    this.airT += dt; this.vy -= G * dt; const k = 1 - .0016 * this.spd * dt; this.vx *= k; this.vz *= k; const rx = -Math.cos(this.dir), rz = Math.sin(this.dir), s = this.steer * (this.big ? 1.2 : 2.4) * dt; this.vx += rx * s; this.vz += rz * s; this.dir = Math.atan2(this.vx, this.vz); this.yaw += wrap(this.dir - this.yaw) * 5 * dt; this.advance(dt); this.spd = Math.hypot(this.vx, this.vy, this.vz); const hsp = Math.hypot(this.vx, this.vz);
    const gr = this.w.height(this.x, this.z), g = this.w.grad(this.x, this.z, .6, this.g); this.height = this.y - gr; const cl = g.x * this.vx + g.z * this.vz - this.vy, ttg = this.ttg = cl > .1 ? Math.max(0, this.height) / cl : 9; { const l = 1 / Math.hypot(g.x, 1, g.z), q = clamp(this.vy / Math.max(4, this.spd), -.7, .5) * .55; this.tn = [-Math.sin(this.dir) * q * .6 - g.x * l * .4, 1, -Math.cos(this.dir) * q * .6 - g.z * l * .4]; }
    if (this.wait <= 0 && this.tumble <= 0 && this.state === 'ride') { const q = this.w.park.near(this.x, this.y, this.z, .42), d = q ? this.y - q.y : 1; if (d < .12 && d > -.5 && this.vy < q.m * hsp + .9 && this.along(q.f) > .8) return this.mount(q); }
    if ((this.big || this.free) && this.tumble <= 0 && this.state === 'ride') {
      const tgt = Math.round((this.spin + this.spinRate * .2) / PI * .97) * PI, set = !this.popped || Math.abs(i.steer) < .3 || (ttg < .24 && Math.abs(tgt - this.spin) < 1);
      if (set) this.spinRate += ((tgt - this.spin) * 62 - this.spinRate * 15) * dt; else if (this.airT > .08) this.spinRate += clamp(-i.steer * 6.4 - this.spinRate, -26 * dt, 26 * dt); this.spin += this.spinRate * dt;
      const gb = i.jump && this.big && this.airT > .18 && ttg > .16; if (gb && !this.grab) this.grabN = this.pick(GRABS, i); this.grab = clamp(this.grab + (gb ? dt : -dt) / .16, 0, 1); if (this.grab > .7) this.grabT += dt;
      const st = i.style && !gb && this.big && this.airT > .12 && ttg > .2; if (st && !this.style) this.styleN = this.pick(STYLES, i); this.style = clamp(this.style + (st ? dt : -dt) / .2, 0, 1); if (this.style > .7) this.styleT += dt;
      const left = this.est - this.airT; if (i.flip && this.big && !this.flipN && left > .5) { this.flipN = 1; this.flipDir = i.flip; } if (this.flipN && i.flip === this.flipDir && this.flipN < 3) { const need = (2 * PI * (this.flipN + 1) - this.flip * this.flipDir) / 10.5 + .24; if (this.flip * this.flipDir - 2 * PI * (this.flipN - 1) > 4.2 && left > need) this.flipN++; }
      if (this.flipN) { const rem = 2 * PI * this.flipN - this.flip * this.flipDir, want = Math.min(10.5, Math.max(4.6, rem / Math.max(.06, left - .24)), rem * 7); let r = this.flipRate * this.flipDir; r += clamp(want - r, -120 * dt, 42 * dt); this.flipRate = r * this.flipDir; this.flip += this.flipRate * dt; }
    }
    if (this.y <= gr && this.airT > .02) { this.y = gr; this.touch(); }
  }
  touch() {
    const g = this.w.grad(this.x, this.z, .45, this.g), l = 1 / Math.hypot(g.x, 1, g.z), vg = g.x * this.vx + g.z * this.vz, imp = Math.max(0, (vg - this.vy) * l), str = clamp((imp - 1.2) / 9.5, 0, 1), hs = Math.hypot(this.vx, this.vz), tl = Math.hypot(hs, vg) || 1, s = (this.vx * this.vx + this.vz * this.vz + this.vy * vg) / tl;
    this.air = false; this.spd = Math.max(s, hs * .8) * (1 - .05 * str); this.vy = vg; this.ground = 0; this.land = str; this.height = 0; if (EASY) this.flexV -= 1.7 * str; this.say('land', str);
    const halves = Math.round(Math.abs(this.spin) / PI), err = Math.abs(Math.abs(this.spin) - halves * PI), turns = Math.round(Math.abs(this.flip) / (2 * PI)), ferr = Math.abs(wrap(this.flip)), front = this.flip > 0, turned = this.spin; let name = this.trick(halves, turns, front, turned);
    const sw = this.sw; this.square(); this.swT = 0; this.flip = wrap(this.flip); this.spinRate = this.flipRate = 0; this.flipN = 0; this.grab = this.style = 0; this.load = 0; this.free = false;
    if (this.state !== 'ride' || this.tumble > 0) return; this.bestAir = Math.max(this.bestAir, this.airT);
    if (ferr > 1.05) return this.fall('Under-rotated'); if (err > 1.3) return this.fall('Caught an edge'); if (imp > 13.5) return this.fall('Too much air');
    if (!this.big || this.airT < .6) return;
    let pts = TRICK[Math.min(5, halves)] + [0, 900, 2600, 5200][turns] + Math.round(this.airT * 130), full = name; const plain = !halves && !turns, k = t => WORTH[t] ?? 1; if (sw) pts *= 1.2;
    if (this.grabT > .2) { pts += (180 + this.grabT * 340) * k(this.grabN); full = plain ? `${this.grabN} grab` : `${name} ${this.grabN}`; } if (this.styleT > .2) { pts += (150 + this.styleT * 300) * k(this.styleN); if (this.grabT <= .2) full = plain ? this.styleN : `${this.styleN} ${name}`; }
    this.award(full, `${this.airT.toFixed(1)} s in the air`, pts);
  }
  // tricks in quick succession are worth more each time
  award(name, note, pts) {
    this.chain = this.clock - this.last < 5 ? Math.min(6, this.chain + 1) : 0; this.last = this.clock; const k = 1 + this.chain / 2; pts = Math.round(pts * k / 10) * 10; name = name[0].toUpperCase() + name.slice(1).toLowerCase(); this.score += pts; this.tricks++; if (!this.bestTrick || pts > this.bestTrick[1]) this.bestTrick = [name, pts];
    this.say('trick', name, `${note}, +${pts.toLocaleString('en-US')}${k > 1 ? ` (x${k})` : ''}`, 1);
  }
  pick(T, i) { const b = this.kind === 'board', far = Math.hypot(i.gx ?? 0, i.gy ?? 0) > .45, x = (far ? i.gx : i.steer) * (b ? this.toes() : 1), y = far ? -i.gy : i.tuck - (i.brake > .3); return T[b ? 'board' : 'ski'][y > .4 ? 2 : y < -.4 ? 0 : 1][x > .4 ? 2 : x < -.4 ? 0 : 1]; }
  // whole half turns become riding the other way round, only the rest is left to unwind
  square() { const n = Math.round(this.spin / PI); if (n % 2) this.sw = !this.sw; this.spin -= n * PI; }
  unpress() { const n = Math.round(Math.abs(this.spun) / PI), far = Math.abs(this.spun); this.square(); this.swT = 0; if (n) this.award(`${this.nose > 0 ? 'Nose' : 'Tail'} butter ${n * 180}`, 'On the snow', 130 * n + (n > 1 ? 60 * n : 0)); else if (far > .9) this.spin *= .9; }
  // +1 when the toes point right of travel: a regular rider, or a goofy one riding switch
  toes() { return (this.goofy ? -1 : 1) * (this.sw ? -1 : 1); }
  trick(halves, turns, front, turned) {
    const deg = halves * 180, brd = this.kind === 'board', open = turned * this.toes() > 0, sw = this.sw ? 'switch ' : '', N = ['', '', 'double ', 'triple '][turns]; if (!turns && !halves) return this.airT > 1.6 ? 'huge air' : 'clean air';
    if (turns && !halves) return sw + N + (brd ? front ? 'tamedog' : 'wildcat' : front ? 'frontflip' : 'backflip');
    if (turns) return `${brd ? open ? 'frontside ' : 'backside ' : sw}${N}${front ? 'misty' : halves === 1 ? 'rodeo' : 'cork'} ${turns * 360 + deg}`; // a flip and a spin at once
    if (!brd) return sw + deg; if (open && this.sw) return halves === 1 ? 'half cab' : halves === 2 ? 'cab' : `cab ${deg}`; return `${sw}${open ? 'frontside' : 'backside'} ${deg}`;
  }
  // ------------------------------------------------ boxes and rails
  along(f) { return Math.sin(this.dir) * f.dx + Math.cos(this.dir) * f.dz; }
  mount({ f, s, u, y, m }) {
    const v = this.vx * f.dx + this.vz * f.dz, on = Math.round(Math.abs(this.spin) / Q), hit = clamp((m * v - this.vy) / 8, 0, .8); if (this.pressing) this.unpress(); this.square(); if (!this.air) this.spinRate = 0; this.air = this.pressing = false; this.rail = f; this.rs = s; this.ru = u; this.rh = this.y - y; this.spd = Math.max(2.5, v); this.land = hit; this.ground = 0; this.flip = this.flipN = this.grab = this.style = this.load = 0; this.free = false;
    Object.assign(this, { railL: 0, slid: 0, pressed: 0, face: 0, ups: 0, on: on > 1 ? on * 90 : 0, quarter: null, side: Math.sign(this.spin || this.spinRate || -this.steer || 1) }); this.say('rail', hit);
  }
  // steel is quick and holds a line by itself, so all there is to do is turn, lean on one end and jump off
  grind(i, dt) {
    const f = this.rail, [, m] = this.w.park.top(f, this.rs), c = 1 / Math.sqrt(1 + m * m); this.spd = Math.max(1.8, this.spd + (-G * m * c - .3 - .004 * this.spd ** 2) * dt); const hs = this.spd * c, d = hs * dt, thin = f.w < .2 && this.kind === 'ski';
    this.rs += d; this.ru *= Math.exp(-dt * 10); this.rh *= Math.exp(-dt * 16); this.spinRate += Math.abs(i.steer) > .4 ? clamp(-i.steer * 6.2 - this.spinRate, -44 * dt, 44 * dt) : (((thin ? (Math.floor(this.spin / PI) + .5) * PI : Math.round((this.spin + this.spinRate * .1) / Q) * Q) - this.spin) * 95 - this.spinRate * 17) * dt; // skis cannot both lie along a thin rail, so they go across it
    if (thin && this.railL < .4 && Math.abs(this.spin) < .2) this.spinRate += this.side * 30 * dt; this.spin += this.spinRate * dt; const q = Math.round(this.spin / Q); if (this.railL > .8) { this.quarter ??= q; if (Math.abs(q - this.quarter) > 1) { this.ups++; this.quarter = q; } }
    this.press += ((i.style ? i.brake ? -1 : 1 : 0) - this.press) * (1 - Math.exp(-dt * 8)); this.railL += d; const across = Math.sin(this.spin); if (Math.abs(across) > .7) { this.slid += d; this.face += d * across * this.toes(); } if (Math.abs(this.press) > .5) this.pressed += d * Math.sign(this.press);
    const p = f.p[0], y = this.w.park.top(f, Math.min(this.rs, f.H))[0]; this.x = p[0] + f.dx * this.rs - f.dz * this.ru; this.z = p[2] + f.dz * this.rs + f.dx * this.ru; this.y = y + this.rh; this.dir = this.yaw = Math.atan2(f.dx, f.dz); this.vx = f.dx * hs; this.vz = f.dz * hs; this.vy = m * hs; this.tn = [-m * f.dx * c, c, -m * f.dz * c]; this.height = 0; this.skid = 0; this.gload = 1;
    if (i.jump) this.load = Math.min(1, this.load + dt / .3); const pop = !i.jump && this.prevJump && this.load > 0; if (pop || this.rs >= f.H) this.dismount(pop, hs);
  }
  dismount(pop, hs) {
    const f = this.rail, L = this.railL, brd = this.kind === 'board', slid = this.slid > .45 * L, pr = Math.abs(this.pressed) > .4 * L, nose = this.pressed > 0 ? 'nose' : 'tail', name = slid ? pr ? nose + 'slide' : brd ? `${this.face > 0 ? 'backside' : 'frontside'} boardslide` : f.w > .15 ? 'box slide' : 'rail slide' : pr ? nose + ' press' : brd ? '50-50' : 'straight slide', up = Math.max(this.vy, 0) + this.vy * .4 * (this.vy < 0) + (pop ? 2.2 + 2.2 * this.load : .5), on = this.on;
    this.rail = null; this.wait = .3; const s = this.spin, r = this.spinRate; this.load = 0; this.leave(hs, up); this.spin = s; this.spinRate = r; this.free = true; this.popped = pop; if (this.state !== 'ride' || L < 1.5) return;
    this.award((on ? `${on} on, ` : '') + name + (this.ups ? this.ups > 1 ? ` with ${this.ups} switch-ups` : ' with a switch-up' : ''), `${Math.round(L)} m of ${ON[f.kind]}`, 100 + L * (18 + 16 * slid + 16 * pr) + 160 * this.ups + on * .9);
  }
  // the banked slalom: round the outside of a gate counts, and more when none was missed
  pass(b) {
    const u = ((this.z - b.z) * b.dx - (this.x - b.x) * b.dz) * b.side, n = this.w.park.turns.length; if (Math.abs(u) > 12 || this.state !== 'ride' || this.passed.has(b)) return; this.passed.add(b); if (u < 0 || this.tumble > 0) { if (this.gate > 1 && u < 0) this.say('miss', 'Missed a gate', 'Ride round the outside of each one'); this.gate = 0; return; }
    if (!b.i) { this.gate = 0; this.gateT = this.clock; } this.gate = this.gate === b.i ? b.i + 1 : 0; if (this.gate === n) this.award('Clean banked slalom', `${n} gates in ${(this.clock - this.gateT).toFixed(1)} s`, 1500); else this.award('Banked turn', `Gate ${b.i + 1} of ${n}`, 120);
  }
  fall(why) { if (this.tumble > 0 || this.state !== 'ride') return; this.tumble = 1.5; this.falls++; this.spd *= .45; this.vx *= .45; this.vz *= .45; this.load = 0; this.grab = 0; this.spin = this.flip = 0; this.big = this.free = this.pressing = false; this.rail = null; this.press = this.style = 0; this.say('fall', why, 'Back on your feet in a second', 2); }
  hit() {
    if (this.safe > 0 && this.tumble <= 0) return; const o = this.w.obstacles(this.x, this.z, 2.2, this.obs), fx = Math.sin(this.dir), fz = Math.cos(this.dir);
    if (!this.air && this.tumble <= 0) { const q = this.w.park.near(this.x, this.y, this.z, .16); if (q && this.y < q.y - .26) { const f = q.f, s = q.u < 0 ? -1 : 1, d = f.w + .24 - Math.abs(q.u); this.x -= f.dz * s * d; this.z += f.dx * s * d; this.y = this.w.height(this.x, this.z); this.spd *= .7; this.yaw = this.dir = wrap(this.dir - s * .16 * Math.sign(this.along(f) || 1)); this.safe = .4; this.blow = s; this.say('bump', `Clipped the ${ON[f.kind]}`, '', 2); return; } }
    for (const q of o) {
      const [ox, oz, r, kind, id] = q;
      const dx = this.x - ox, dz = this.z - oz, d = Math.hypot(dx, dz), R = r + .28; if (this.air && this.height > (kind === 'tree' ? this.w.tree.h[id] * .9 : 7)) continue;
      if (d < R) { const lat = dx * -fz + dz * fx, sg = lat < 0 ? -1 : 1; this.x = ox + -fz * sg * (R + .1); this.z = oz + fx * sg * (R + .1); if (!this.air) this.y = this.w.height(this.x, this.z); if (this.tumble > 0 || this.state !== 'ride') { this.spd *= .5; continue; }
        this.blow = sg; this.met = kind === 'tree' ? q : null; if (Math.abs(lat) > R * .75 || this.spd < 4) { this.spd *= .7; this.yaw = this.dir -= sg * .15; this.safe = .4; this.say('bump', kind === 'tree' ? 'Brushed a trunk' : `Clipped a ${kind}`, '', 2); } else { this.dir = this.yaw = wrap(this.dir - sg * .5); this.fall(kind === 'tree' ? 'Hit a tree' : `Hit a ${kind}`); this.safe = 0; } return; }
      if (d < r + 1.3 && this.spd > 11 && !this.passed.has(id) && this.state === 'ride' && dx * fx + dz * fz > 0) { this.passed.add(id); this.near++; this.score += 100; if (kind === 'tree') this.say('near', 'Close one', '+100', 1); }
    }
  }
  // everything the picture eases rather than snaps
  settle(i, dt) {
    const v = this.spd, target = this.air || this.rail ? this.steer * .10 : this.steer * lerp(.22, .92, clamp(v / 17, 0, 1)) * (1 - .45 * this.brake); this.lean += (target - this.lean) * (1 - Math.exp(-dt * 9)); this.edge += ((this.air || this.rail ? 0 : clamp(this.lean * 1.15, -1, 1)) - this.edge) * (1 - Math.exp(-dt * 13));
    const k = 1 - Math.exp(-dt * (this.air ? 5 : 16)); let l = 0; for (let j = 0; j < 3; j++) { this.n[j] += (this.tn[j] - this.n[j]) * k; l += this.n[j] ** 2; } l = Math.sqrt(l); for (let j = 0; j < 3; j++) this.n[j] /= l;
    const q = !this.air && this.ground > .06 ? clamp((this.vy - this.vyl) / dt, -28, 28) : 0; this.vyl = this.vy; this.flexV += (-196 * this.flex - 17 * this.flexV - 1.2 * q) * dt; this.flex = clamp(this.flex + this.flexV * dt, -.14, .07);
  }
}

// The jump-kick: a hop, one ski or the whole board out in front, and whoever stands there goes down. It works with the paintball gun out or away.
import { V } from './rider.js';
import { WAYS } from './doll.js';
import { wrap } from './ride.js';
import { clamp } from './world.js';

const WAY = ['launch', 'launch', 'cartwheel', 'spin', 'yard', 'yard'];
export class Kick {
  constructor(game) { this.g = game; this.done = new Set(); this.aim = null; this.count = 0; }
  // a leap at somebody covers the gap in a third of a second, and one that finds nobody gives the extra speed back
  pace(v, up) { const r = this.g.ride, m = Math.hypot(r.vx, r.vz); if (m < .5 || (up ? v < m : v > m)) return; r.vx *= v / m; r.vz *= v / m; r.spd = v; }
  update(dt) {
    const g = this.g, r = g.ride; if (dt <= 0) return; if (r.kickT > .60 || r.limp || r.tumble > 0) { if (this.on && !this.done.size && r.tumble <= 0 && !r.limp) this.pace(this.v0); this.on = false; this.done.clear(); this.aim = null; return; } if (!this.on) { this.on = true; this.v0 = Math.hypot(r.vx, r.vz); } const T = g.paint.targets(r, 16), s = Math.sin(r.dir), c = Math.cos(r.dir);
    // the closest one in front draws the leap a little to the side, so that a kick that is nearly right lands
    if (!this.aim && r.kickT < .3) { let best = 1; for (const t of T) { const dx = t.x + t.vx * .25 - r.x, dz = t.z + t.vz * .25 - r.z, d = Math.hypot(dx, dz), a = Math.abs(wrap(Math.atan2(dx, dz) - r.dir)); if (d > 9 || a > .75 || Math.abs(t.y - r.y) > 3) continue; const q = d / 9 * .7 + a / .75 * .5; if (q < best) { best = q; this.aim = t.a; this.pace(clamp(t.vx * s + t.vz * c + Math.max(0, (t.x - r.x) * s + (t.z - r.z) * c - .9) / .30, this.v0, this.v0 + 9), true); } } }
    const m = this.aim && !this.done.has(this.aim) && T.find(t => t.a === this.aim); if (m && r.kickT < .46) { const dx = m.x + m.vx * .1 - r.x, dz = m.z + m.vz * .1 - r.z, e = clamp(wrap(Math.atan2(dx, dz) - r.dir), -3 * dt, 3 * dt), v = Math.hypot(r.vx, r.vz); r.dir = wrap(r.dir + e); r.yaw = wrap(r.yaw + e); r.vx = Math.sin(r.dir) * v; r.vz = Math.cos(r.dir) * v; }
    if (r.kickT < .05) return; const p = V(r.x, r.y + .8, r.z), q = V(r.x + s * 1.05, r.y + .85, r.z + c * 1.05); for (const t of T) { if (this.done.has(t.a)) continue; if (t.wild ? g.wild.struck(t.a, p, q, .5) !== null : Math.min(Math.hypot(t.x - q.x, t.z - q.z), Math.hypot(t.x - r.x - s * .45, t.z - r.z - c * .45)) < .52 && Math.abs(t.y - r.y) < 1.8) this.land(t, q, V(s, 0, c)); }
  }
  land(t, at, dir) {
    const g = this.g, r = g.ride; this.done.add(t.a); this.count++; g.c.shake = Math.max(g.c.shake, .7); g.juice?.stop(.05); g.juice?.push(.5, .5 * (Math.random() < .5 ? -1 : 1)); g.pad.rumble(.9, .7, 170); g.sound.thud(0); for (let i = 0; i < 26; i++) g.spray.put(at.x + (Math.random() - .5) * .5, at.y + (Math.random() - .5) * .6, at.z + (Math.random() - .5) * .5, r.vx * .6 + (Math.random() - .5) * 5, 1 + Math.random() * 2.5, r.vz * .6 + (Math.random() - .5) * 5, .05 + .08 * Math.random(), .3 + .5 * Math.random());
    if (t.wild) { g.wild.hurt(t.a, 3, dir, 'kick', 0); r.vx *= -.15; r.vz *= -.15; r.vy = Math.max(r.vy, 2.4); r.safe = Math.max(r.safe, .9); return; }
    const kind = WAY[Math.random() * WAY.length | 0], v = Math.hypot(r.vx, r.vz); g.paint.fell(t, V(t.vx * .2 + dir.x * (v * .95 + 2), t.vy + .8, t.vz * .2 + dir.z * (v * .95 + 2)), dir, kind); const n = 200 + WAYS[kind].v; r.score += n; g.juice?.points(`+${n}`, t.x, t.y + 1.9, t.z, true); r.vx *= .7; r.vz *= .7; r.vy = Math.max(r.vy, 1.4); g.sound.drama(kind, 4); g.toast('Jump-kick', `${WAYS[kind].n}, +${n}`, 1);
  }
}

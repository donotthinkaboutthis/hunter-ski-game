// The polish that a mountain switches on with polish: true in its mountain.js: a blow stops the picture for a blink and pushes the camera, steel throws
// sparks, trees drop their snow, and points rise from the place where they were earned. Everything lives in pools of a fixed size.
import * as THREE from '../vendor/three.module.js';
import { M, clamp } from './world.js';

const POOL = 12, LIFE = 1.05, GAP = .6, SPARK = [2.6, 1.25, .30], R = () => Math.random() - .5;
export class Juice {
  constructor(game, still) {
    this.g = game; this.still = still; this.t = 0; this.hold = 0; this.free = 0; this.next = 4; this.acc = 0; this.obs = []; this.v = new THREE.Vector3(); this.reset();
    const hud = document.getElementById('hud'); this.pool = Array.from({ length: POOL }, () => { const e = document.createElement('b'); e.className = 'rise'; e.hidden = true; e.setAttribute('aria-hidden', 'true'); hud.append(e); return { e, age: 9, x: 0, y: 0, z: 0, big: false }; }); this.at = 0; document.body.classList.add('polish');
  }
  reset() { this.dip = this.dipV = this.sway = this.swayV = this.hold = 0; for (const p of this.pool ?? []) { p.age = 9; p.e.hidden = true; } }
  // a pause of a few hundredths of a second, and never two in quick succession, because that would feel like a stutter
  stop(s) { if (this.still || this.free > 0) return; this.hold = s; this.free = GAP; }
  time(dt) { this.free -= dt; if (this.hold <= 0 || dt <= 0) return dt; const rest = Math.max(0, dt - this.hold); this.hold -= dt; return rest; }
  // which way the blow goes: down for a landing, to one side for a trunk
  push(down, side = 0) { if (this.still) return; this.dipV += down; this.swayV += side; }
  // damped springs, in steps short enough for a slow picture too
  camera(dt) { this.t += dt; for (let n = Math.ceil(dt / .017), h = dt / n, i = 0; i < n; i++) { this.dipV += (-190 * this.dip - 15 * this.dipV) * h; this.dip = clamp(this.dip + this.dipV * h, -.3, .3); this.swayV += (-190 * this.sway - 15 * this.swayV) * h; this.sway = clamp(this.sway + this.swayV * h, -.3, .3); } }

  // ------------------------------------------------ points that rise
  points(text, x, y, z, big = false) { const p = this.pool[this.at = (this.at + 1) % POOL]; p.age = 0; p.x = x; p.y = y; p.z = z; p.big = big; p.e.textContent = text; p.e.className = big ? 'rise big' : 'rise'; }
  rise(dt, cam) {
    for (const p of this.pool) {
      if (p.age > LIFE) { if (!p.e.hidden) p.e.hidden = true; continue; } p.age += dt; const k = Math.min(1, p.age / LIFE), v = this.v.set(p.x, p.y + 1.1 * (1 - (1 - k) ** 3), p.z).project(cam), out = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05; p.e.hidden = out; if (out) continue;
      const s = k < .16 ? .6 + .55 * k / .16 : 1.15 - .15 * Math.min(1, (k - .16) / .12); p.e.style.transform = `translate(${((v.x * .5 + .5) * innerWidth).toFixed(1)}px,${((.5 - v.y * .5) * innerHeight).toFixed(1)}px) translate(-50%,-100%) scale(${s.toFixed(3)})`; p.e.style.opacity = (k < .6 ? 1 : (1 - k) / .4).toFixed(2);
    }
  }

  // ------------------------------------------------ sparks and snow
  sparks(n, w) { const r = this.g.ride, s = this.g.spray, fx = Math.sin(r.dir), fz = Math.cos(r.dir); for (let i = 0; i < n; i++) s.put(r.x + R() * .3, r.y + .04, r.z + R() * .3, r.vx * .45 - fx * Math.random() * w + R() * w, .5 + Math.random() * w * .8, r.vz * .45 - fz * Math.random() * w + R() * w, .16 + .16 * Math.random(), .18 + .3 * Math.random(), SPARK); }
  // what lies on the branches comes down: a shower from a tree that was hit, a wisp from one the wind has shaken
  shed(o, n) {
    const { w, spray } = this.g, [x, z, , , id] = o, H = w.tree.h[id], y = w.tree.y[id]; for (let i = 0; i < n; i++) { const h = .25 + .5 * Math.random(), q = .13 * H * (1 - h) * Math.sqrt(Math.random()) + .15, a = Math.random() * 6.283; spray.put(x + Math.cos(a) * q, y + H * h, z + Math.sin(a) * q, R() * .7 + .25, -.4 - 1.2 * Math.random(), R() * .7 + .15, .10 + .16 * Math.random(), 1.1 + 1.2 * Math.random()); }
  }
  tree(x, z, reach) { const w = this.g.w; let best = null, near = reach; for (const o of w.obstacles(x, z, reach, this.obs)) { if (o[3] !== 'tree' || M.woods[w.tree.k[o[4]]].leaf) continue; const d = Math.hypot(o[0] - x, o[1] - z); if (d < near) { near = d; best = o; } } return best; }
  update(dt) {
    const r = this.g.ride; if (dt <= 0 || r.state !== 'ride') return; if (r.rail && r.rail.w < .2 && r.spd > 3) { this.acc += dt * (24 + 110 * Math.abs(Math.sin(r.spin))); const n = this.acc | 0; this.acc -= n; if (n) this.sparks(n, 2); }
    if ((this.next -= dt) < 0) { this.next = 1.6 + 3 * Math.random(); const a = r.dir + R() * 1.3, d = 16 + 26 * Math.random(), o = this.tree(r.x + Math.sin(a) * d, r.z + Math.cos(a) * d, 7); if (o) this.shed(o, 16); }
  }
}

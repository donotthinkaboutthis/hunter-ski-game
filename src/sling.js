// The slingshots of Portillo. A rope runs from a winch at the foot of a steep face to a wheel at its top, without a tower between that an avalanche
// could take. Two wide bars hang from it on long lines: while one pulls five skiers up side by side, the other comes down empty.
import * as THREE from '../vendor/three.module.js';
import { Builder, MAT, lin } from './build.js';

const I4 = new THREE.Matrix4(), STEEL = lin('#8d949b'), DARK = lin('#2b2f34'), CORNERS = 24;
export const SEATS = 5, GAP = .8; // skiers on a bar, and metres from one to the next
const HALF = 3, END = 5.6, LOW = 4.5; // half the distance between the ropes, height of the wheels, and how close to the snow the rope may come
const SPEED = 7.5, START = 4, STOP = 20, READY = 8; // metres a second, seconds until it runs that fast, seconds at each end, and how long before the start the next ones stand there
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = v => (v = clamp(v, 0, 1), v * v * (3 - 2 * v)), lerp = (a, b, t) => a + (b - a) * t;

export class Sling {
  constructor(w, l) {
    const a = l.p[0], b = l.p.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 9), x = this.x = (b[0] - a[0]) / L, z = this.z = (b[1] - a[1]) / L; this.w = w; this.yaw = Math.atan2(x, z);
    const at = (t, s) => [a[0] + x * L * t + z * s, a[1] + z * L * t - x * s], g = Array.from({ length: n + 1 }, (_, i) => Math.max(...[-4, 0, 4].map(s => w.height(...at(i / n, s)))));
    // it hangs through like any rope, but where the ground bulges it is held off the snow
    let y = g.map((v, i) => { const t = i / n; return Math.max(lerp(g[0], g[n], t) + END - .2 * L * t * (1 - t), v + LOW); }); for (let k = 0; k < 4; k++) y = y.map((v, i) => i && i < n ? Math.max((y[i - 1] + 2 * v + y[i + 1]) / 4, g[i] + LOW - .8) : v);
    this.ropes = [-HALF, HALF].map(s => { const p = y.map((v, i) => { const [u, q] = at(i / n, s); return [u, v, q]; }), c = [0]; for (let i = 1; i <= n; i++) c.push(c[i - 1] + Math.hypot(...[0, 1, 2].map(k => p[i][k] - p[i - 1][k]))); return { p, c }; });
    this.foot = [a[0], g[0], a[1], this.yaw]; this.top = [b[0], g[n], b[1], this.yaw]; this.go = (this.ropes[0].c[n] - 9) / SPEED + START; this.T = 2 * (this.go + STOP);
    const X = this.ropes.flatMap(r => r.p.map(p => p[0])), Z = this.ropes.flatMap(r => r.p.map(p => p[2])); this.box = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)];
  }
  // the ropes, and at each end a wheel on a frame of steel: below with the winch under it, above tied back to the rock
  build(at, tint) {
    for (const { p } of this.ropes) for (let i = 1; i < p.length; i++) at(p[i][0], p[i][2]).tube(I4, p[i - 1], p[i], .024, .024, DARK, 4);
    for (const [q, d] of [[this.foot, 1], [this.top, -1]]) {
      const m = new THREE.Matrix4().makeRotationY(this.yaw).setPosition(q[0], q[1], q[2]), B = at(q[0], q[2]), on = (r, t) => [Math.cos(t) * r, END, Math.sin(t) * r]; for (let i = 0; i < 20; i++) B.tube(m, on(HALF, i * .31416), on(HALF, (i + 1) * .31416), .08, .08, DARK, 6, MAT.metal); for (let i = 0; i < 6; i++) B.tube(m, on(.2, i * 1.0472), on(HALF, i * 1.0472), .05, .05, tint, 5, MAT.metal);
      B.tube(m, [0, END - .5, 0], [0, END + .35, 0], .24, .24, tint, 10, MAT.metal); for (const s of [-.9, .9]) { B.tube(m, [s, -1.4, .9 * d], [s * .25, END - .3, 0], .14, .11, STEEL, 8, MAT.metal); B.tube(m, [s, -1.4, -2.6 * d], [s * .25, END - .3, 0], .12, .10, STEEL, 8, MAT.metal); } B.box(m, 0, 1.6, -.85 * d, .8, .07, .07, STEEL, MAT.metal);
      if (d > 0) B.box(m, 0, 1.0, -.9, .62, .85, 1.0, tint, MAT.metal); else for (const s of [-1.6, 1.6]) B.tube(m, [s * .1, END - .2, 0], [s, -1, 6.5], .03, .03, DARK, 4);
    }
  }
  // what hangs on the rope: a bar with a disc for each skier, held at both ends by lines that meet above it
  static bar() {
    const b = new Builder(), w = (SEATS - 1) / 2 * GAP + .3; b.tube(I4, [-w, 0, 0], [w, 0, 0], .042, .042, STEEL, 7, MAT.metal); for (const s of [-w, w]) b.tube(I4, [s * .92, 0, 0], [0, 1.15, .9], .013, .013, DARK, 3);
    for (let i = 0; i < SEATS; i++) { const x = (i - (SEATS - 1) / 2) * GAP; b.tube(I4, [x, 0, 0], [x, -.30, -.26], .013, .013, DARK, 3); b.tube(I4, [x, -.30, -.25], [x, -.33, -.28], .03, .165, DARK, 9); b.tube(I4, [x, -.33, -.28], [x, -.36, -.31], .165, .03, DARK, 9); } return b.geo();
  }
  // the lines from the rope down to the bars of n lifts, moved about every frame
  static leads(n) { const b = new Builder(); for (let i = 0; i < n * 2; i++) b.tube(I4, [0, 0, 0], [0, 1, 0], .016, .016, DARK, 4); const g = b.geo(), p = g.attributes.position; p.setUsage(THREE.DynamicDrawUsage); return { g, p, from: p.array.slice() }; }
  // bar k at time t: puts its place into A from o on, says whether skiers hold on to it and the how manieth load they are, and lays its line, the i-th of the leads
  move(t, k, A, o, l, leads, i) {
    const { go, T, x, z, w } = this, s = t + k * T / 2, q = s % T, f = u => { const a = START / go, v = 1 / (1 - a); return u < a ? v * u * u / (2 * a) : u > 1 - a ? 1 - v * (1 - u) ** 2 / (2 * a) : v * (u - a / 2); };
    const way = q < T / 2 ? f(clamp(q / go, 0, 1)) : 1 - f(clamp((q - T / 2) / go, 0, 1)), down = q < T / 2 ? 1 - ease((q - go - 1) / 3) : ease((q - T / 2 - go - 1) / 3), next = q > T - READY; l.up[0] = q < go + 1 || next ? 1 : 0; l.turn[0] = Math.floor(s / T) + (next ? 1 : 0);
    const { p, c } = this.ropes[k], d = 4 + way * (c.at(-1) - 9); let j = Math.min(c.length - 2, l.seg ?? 0); while (j && c[j] > d) j--; while (j + 2 < c.length && c[j + 1] < d) j++; l.seg = j; const e = (d - c[j]) / (c[j + 1] - c[j]), gx = lerp(p[j][0], p[j + 1][0], e), gy = lerp(p[j][1], p[j + 1][1], e), gz = lerp(p[j][2], p[j + 1][2], e);
    // full it drags behind on the snow, empty it is pulled up under the rope
    const back = .9 + down * Math.min(6, .6 * Math.max(0, gy - w.height(gx, gz) - 2)), bx = gx - x * back, bz = gz - z * back, by = lerp(gy - 3.2, w.height(bx, bz) + 1, down); A[o] = bx; A[o + 1] = by; A[o + 2] = bz; A[o + 3] = this.yaw;
    const { p: P, from } = leads, rx = bx + x * .9, ry = by + 1.15, rz = bz + z * .9; for (let v = i * CORNERS * 3, n = v + CORNERS * 3; v < n; v += 3) { const h = from[v + 1]; P.array[v] = lerp(gx, rx, h) + from[v]; P.array[v + 1] = lerp(gy, ry, h); P.array[v + 2] = lerp(gz, rz, h) + from[v + 2]; } P.needsUpdate = true;
  }
}

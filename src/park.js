// Terrain parks: jumps shaped into the snow on a half metre grid that lies on top of the survey, and boxes and rails to ride.
// Each park is a line down a real trail with a list of features, see parks in mountains/<name>/mountain.js.
import * as THREE from '../vendor/three.module.js';
import { M } from '../mountain.js';
import { clamp, lerp, smooth } from './world.js';

const C = .5, SIZES = { // run up to the lip, height of the lip, flat top, half width
  roller: { R: 7, h: .95, T: 1.5, w: 4.5, round: 1 }, small: { R: 6, h: 1.05, T: 5, w: 3.4 }, medium: { R: 8, h: 1.75, T: 8.5, w: 4.2 }, large: { R: 10, h: 2.5, T: 13, w: 5 }, huge: { R: 12, h: 3.2, T: 17, w: 6 } };
const RAILS = { // clearance over the snow at the start, half width, what it is built from, and its shape
  box: { c: .42, w: .24 }, rail: { c: .55, w: .06 }, tube: { c: .50, w: .16 }, rainbow: { c: .35, w: .07, arc: 1.15 }, flatdown: { c: .45, w: .20, flat: .45 }, kink: { c: .55, w: .06, flat: .33, kink: 1 }, wide: { c: .30, w: .55 } };

// the side of a jump, k metres out from its edge: rounded at the top, straight, and let out at the foot, so that it can be ridden up from anywhere and thrown off at the top
const SIDE = .62, flank = (h, k) => { const q = Math.min(1, h / (SIDE * 1.45)), a = .7 * q, b = 2.2 * q, F = h / SIDE + (a + b) / 2; return k >= F ? 0 : k < a ? h - SIDE * k * k / (2 * a) : k < F - b ? h - SIDE * (k - a / 2) : SIDE * (F - k) ** 2 / (2 * b); };

// a banked slalom: how far its line swings out to each side, the radius of its turns, and the height of the wall round each of them
const TURN = { A: 6.5, R: 11, h: 1.7 };

export class Park {
  constructor(w) {
    this.w = w; this.layers = []; this.rails = []; this.jumps = []; this.gates = []; this.turns = []; const lines = [];
    for (const P of M.parks ?? []) {
      // a line is a list of points, or from where to where it runs down the trail of its name. d tells two trails of one name apart
      const p = { ...P, lines: P.lines.map(l => { if (l.p[0].length) return l; const t = w.info.trails.find(t => t.n === l.n && (l.d ? t.d === l.d : !t.more)), [a, b] = l.p; return { ...l, p: cut(t.p, a, b), on: l.on.map(([k, s, ...r]) => [k, s - a, ...r]), gate: l.gate && [(l.gate[0] ?? l.gate) - a, l.gate[1] ?? 0] }; }) };
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; const PAD = Math.max(26, ...p.lines.flatMap(l => l.on.map(f => Math.abs(f[2] ?? 0) + 15))); for (const [x, z] of p.lines.flatMap(l => l.p)) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
      x0 = Math.floor(x0 - PAD); z0 = Math.floor(z0 - PAD); const nx = Math.ceil((x1 + PAD - x0) / C), nz = Math.ceil((z1 + PAD - z0) / C), l = { x0, z0, nx, nz, h: new Float32Array(nx * nz), m: new Float32Array(nx * nz) }; this.layers.push(l); lines.push(...p.lines.map(q => ({ ...q, ...measure(q.p) })));
    }
    for (const q of lines) for (const f of q.on) if (f[0] === 'turn') this.turn(q, f); for (const q of lines) for (const f of q.on) if (SIZES[f[0]]) this.jump(q, f); for (const q of lines) for (const f of q.on) if (RAILS[f[0]]) this.rail(q, f);
    for (const q of lines) if (q.gate !== null) { const [s, o] = [q.gate ?? 14].flat(), g = q.at(s); if (o) { g.x -= g.dz * o; g.z += g.dx * o; } this.gates.push({ ...g, n: q.sign ?? q.n, w: q.wide ?? 9 }); }
    for (const f of this.rails) { f.cum = [0]; for (let i = 1; i < f.p.length; i++) f.cum.push(f.cum[i - 1] + Math.hypot(...f.p[i].map((v, k) => v - f.p[i - 1][k]))); f.L = f.cum.at(-1); const m = f.p[f.p.length >> 1]; f.mx = m[0]; f.mz = m[2]; }
  }
  layer(x, z) { for (const l of this.layers) if (x > l.x0 + 1 && z > l.z0 + 1 && x < l.x0 + l.nx * C - 1 && z < l.z0 + l.nz * C - 1) return l; return null; }
  height(x, z) { const l = this.layer(x, z); return l ? bil(l.h, l, x, z) : 0; }
  // a table top: a curved ramp up to the lip, a flat top a little lower, and a landing steeper than the hill
  jump(q, [kind, s, o = 0, scale = 1]) {
    const S = SIZES[kind], a = q.at(s), rx = -a.dz, rz = a.dx, ox = a.x + rx * o, oz = a.z + rz * o, R = S.R * scale, T = S.T * scale, hL = S.h * scale, W = S.w, base = t => this.w.nearH(ox + a.dx * t, oz + a.dz * t), m = (base(R + T + 12) - base(-4)) / (R + T + 16);
    const lip = base(R) + hL, deck = lerp(-.05, m, .42), mL = m - (S.round ? .30 : .29), knuckle = lip - .30 * (S.round ? 0 : 1) + deck * T, N = 220, D = .25, y = new Float32Array(N);
    for (let i = 0; i < N; i++) { const t = i * D, b = base(t); let Y; if (t <= R) Y = b + hL * (S.round ? smooth(0, R, t) : (t / R) ** 2.1); else if (t < R + T) Y = lip + deck * (t - R) - (S.round ? 0 : .30 * smooth(0, .9, t - R)); else { const u = t - R - T, r = 3.5; Y = knuckle + (u < r ? deck * u + (mL - deck) * u * u / (2 * r) : deck * r + (mL - deck) * r / 2 + mL * (u - r)); } const d = Y - b; y[i] = t <= R ? d : Math.max(0, (d + Math.sqrt(d * d + .05)) / 2 - .012) * (1 - smooth(42, 54, t)); } // where the hill falls away faster than the landing, it is let out all the same
    let end = N - 1; while (end > 40 && y[end] < .02) end--; const len = end * D;
    this.stamp(ox, oz, a, len, W + Math.max(...y) / SIDE + 2, (t, u) => { if (t < 0 || t > len) return 0; const i = Math.min(N - 2, t / D | 0), f = t / D - i, h = y[i] + (y[i + 1] - y[i]) * f, k = Math.abs(u) - W; return k < 0 ? h : flank(h, k); }, (t, u) => Math.abs(u) < W ? Math.max(t > R - .42 && t < R + .1 ? 1 : 0, Math.abs(t - R - T) < .3 && !S.round ? .55 : 0, Math.abs(Math.abs(u) - W + .22) < .2 && t > R * .45 && t < R ? .9 : 0) : 0);
    this.jumps.push({ kind, x: ox, z: oz, dx: a.dx, dz: a.dz, R, T, len, lip, w: W, h: hL });
  }
  // a turn of the banked slalom: a wall round the outside of an arc, blue dye along its foot, and a gate on the inside. side: 1 where the line swings to the right
  turn(q, [, s, side]) {
    const a = q.at(s), { A, R, h } = TURN, L = 15, foot = .9, top = 4.3, d = (t, u) => Math.hypot(t - L, side * u + R - A) - R, k = (t, u) => 1 - smooth(.62, 1.12, Math.atan2(Math.abs(t - L), side * u + R - A));
    this.stamp(a.x - a.dx * L, a.z - a.dz * L, a, 2 * L, A + 9, (t, u) => { const e = d(t, u); return e < foot ? 0 : h * k(t, u) * Math.max(0, e < top ? ((e - foot) / (top - foot)) ** 2 : 1 - Math.max(0, e - top - .6) * .42); }, (t, u) => Math.abs(d(t, u) - foot) < .22 ? .8 * k(t, u) : 0);
    const o = side * (A - 3.4), at = (v, w) => [a.x + a.dx * v - a.dz * w, a.z + a.dz * v + a.dx * w]; this.turns.push({ i: this.turns.length, side, x: at(0, o)[0], z: at(0, o)[1], dx: a.dx, dz: a.dz, on: at(0, side * (A + 2.8)), line: [-.6, -.3, 0, .3, .6].map(f => at(Math.sin(f) * (R + 2), side * (A - R + Math.cos(f) * (R + 2)))) });
  }
  // into every sheet it touches: the first sheet that holds a place is the one that counts there
  stamp(ox, oz, a, len, W, H, K) {
    for (const l of this.layers) { const c = [[-1, -W], [len + 1, -W], [-1, W], [len + 1, W]].map(([t, u]) => [ox + a.dx * t - a.dz * u, oz + a.dz * t + a.dx * u]), i0 = Math.max(1, Math.floor((Math.min(...c.map(q => q[0])) - l.x0) / C)), i1 = Math.min(l.nx - 2, Math.ceil((Math.max(...c.map(q => q[0])) - l.x0) / C)), j0 = Math.max(1, Math.floor((Math.min(...c.map(q => q[1])) - l.z0) / C)), j1 = Math.min(l.nz - 2, Math.ceil((Math.max(...c.map(q => q[1])) - l.z0) / C));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = l.x0 + (i + .5) * C - ox, z = l.z0 + (j + .5) * C - oz, t = x * a.dx + z * a.dz, u = z * a.dx - x * a.dz, k = j * l.nx + i, h = H(t, u); if (h > l.h[k]) { l.h[k] = h; } if (K) l.m[k] = Math.max(l.m[k], K(t, u)); } }
  }
  // a box or a rail with a small snow ramp in front of it
  rail(q, [kind, s, o = 0, L = 8, turn = 0]) {
    const S = RAILS[kind], a0 = q.at(s), ca = Math.cos(turn), sa = Math.sin(turn), a = { ...a0, dx: a0.dx * ca - a0.dz * sa, dz: a0.dz * ca + a0.dx * sa }, rx = -a.dz, rz = a.dx, ox = a.x + rx * o, oz = a.z + rz * o, g = t => this.w.height(ox + a.dx * t, oz + a.dz * t), RL = 2.8, y0 = g(RL) + S.c, slope = (g(RL + L) - g(RL)) / L;
    this.stamp(ox, oz, a, RL + .2, 2, (t, u) => t < 0 || t > RL ? 0 : Math.max(0, (S.c - .07) * (t / RL) ** 1.5 - Math.max(0, Math.abs(u) - .75) * .8)); const n = Math.round(L / .5); let p, up = 0, low = 1; // raised at the far end until all of it is clear of the snow
    for (let k = 0; k < 9 && low > 0; k++, up += low * 1.2) { p = []; low = -9; for (let i = 0; i <= n; i++) { const t = i / n * L; let y; if (S.arc) y = lerp(y0, g(RL + L) + S.c, t / L) + S.arc * Math.sin(t / L * Math.PI); else if (S.flat) { const f = S.flat * L, hold = slope * .25, end = g(RL + L) + S.c + up; if (S.kink) { const b = L - f, down = (end - y0 - hold * 2 * f) / (L - 2 * f); y = t < f ? y0 + hold * t : t < b ? y0 + hold * f + down * (t - f) : y0 + hold * f + down * (b - f) + hold * (t - b); } else y = t < f ? y0 + hold * t : lerp(y0 + hold * f, end, (t - f) / (L - f)); } else y = Math.max(y0 + slope * t, g(RL + t) + S.c * .8); p.push([ox + a.dx * (RL + t), y, oz + a.dz * (RL + t)]); if (S.flat && t > L * .3) low = Math.max(low, g(RL + t) + .22 - y); } }
    this.rails.push({ kind, p, H: L, w: S.w, arc: !!S.arc, dx: a.dx, dz: a.dz, tint: this.rails.length });
  }
  // the rail near a point: how far along, how far to the side, and the height of its top there
  near(x, y, z, r = 1) { let best = null; for (const f of this.rails) { if (Math.abs(f.mx - x) > f.L * .5 + 2 || Math.abs(f.mz - z) > f.L * .5 + 2) continue; const q = f.p[0], s = (x - q[0]) * f.dx + (z - q[2]) * f.dz, u = (z - q[2]) * f.dx - (x - q[0]) * f.dz; if (s < -.35 || s > f.H + .1 || Math.abs(u) > f.w + r) continue; const h = this.top(f, s); if (!best || Math.abs(u) < Math.abs(best.u)) best = { f, s: clamp(s, 0, f.H), u, y: h[0], m: h[1] }; } return best; }
  top(f, s) { const n = f.p.length - 1, u = clamp(s / f.H * n, 0, n - .001), i = u | 0, k = u - i, a = f.p[i][1], b = f.p[i + 1][1]; return [a + (b - a) * k, (b - a) / (f.H / n)]; }
  // one sheet for the graphics card: height, its slope both ways, and where the lips are marked with blue dye
  texture() {
    if (!this.layers.length) return null; const nx = Math.max(...this.layers.map(l => l.nx)), nz = this.layers.reduce((a, l) => a + l.nz, 0), d = new Uint16Array(nx * nz * 4), F = THREE.DataUtils.toHalfFloat; let o = 0; for (const l of this.layers) { l.v = o; for (let j = 1; j < l.nz - 1; j++) for (let i = 1; i < l.nx - 1; i++) { const k = j * l.nx + i, q = ((j + o) * nx + i) * 4, a = l.h; if (!(a[k] || a[k - 1] || a[k + 1] || a[k - l.nx] || a[k + l.nx])) continue; d[q] = F(a[k]); d[q + 1] = F(a[k + 1] - a[k - 1]); d[q + 2] = F(a[k + l.nx] - a[k - l.nx]); d[q + 3] = F(l.m[k]); } o += l.nz; }
    const t = new THREE.DataTexture(d, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { t, size: [nx, nz], box: this.layers.map(l => [l.x0, l.z0, l.nx * C, l.nz * C]), row: this.layers.map(l => l.v) };
  }
}
const bil = (h, l, x, z) => { const u = (x - l.x0) / C - .5, v = (z - l.z0) / C - .5, i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * l.nx + i; return lerp(lerp(h[k], h[k + 1], f), lerp(h[k + l.nx], h[k + l.nx + 1], f), g); };
// a polyline with a ruler along it
export function measure(p) { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { L: c.at(-1), at: s => { let i = 0; while (i + 2 < c.length && c[i + 1] < s) i++; const l = c[i + 1] - c[i] || 1, u = (s - c[i]) / l, a = p[i], b = p[i + 1]; return { x: lerp(a[0], b[0], u), z: lerp(a[1], b[1], u), dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }; } }; }
// the part of a polyline between two marks of its ruler
function cut(p, a, b) { const m = measure(p), f = s => { const q = m.at(s); return [q.x, q.z]; }; let c = 0; return [f(a), ...p.filter((q, i) => { if (i) c += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); return c > a + .5 && c < b - .5; }), f(b)]; }
// the same surface for the shaders. boxes are x0, z0, width, depth in metres
export const PARK = (() => { const P = M.parks ?? []; if (!P.length) return 'vec4 park(vec2 p){ return vec4(0.); }'; return `uniform sampler2D uPark; uniform vec4 uParkB[${P.length}]; uniform float uParkV[${P.length}]; uniform vec2 uParkS;
vec4 park(vec2 p){ for(int k=0;k<${P.length};k++){ vec4 b=uParkB[k]; vec2 q=p-b.xy; if(q.x>1.&&q.y>1.&&q.x<b.z-1.&&q.y<b.w-1.) return textureLod(uPark,(q/${C}+vec2(0.,uParkV[k]))/uParkS,0.); } return vec4(0.); }`; })();

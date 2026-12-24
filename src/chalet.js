// Mountain lodges and town houses put together from straight wings: gable roofs with deep eaves, cross gables with timber trusses,
// stone feet, boards, windows floor by floor, balconies, porches and chimneys.
import { Plan, MAT, SNOW, lin } from './build.js';

const { stone: STONE, lap: LAP, panel: PANEL, bare: BARE, metal: METAL, house: HOUSE } = MAT, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const ROCK = lin('#6f5b45'), GLAZE = lin('#2b2622'), IRON = lin('#26282b');

// colours of a building: low and high boards, trim round the windows, timber of trusses and rails, roof
export const look = o => ({ low: '#7a4a2e', high: '#4d4039', trim: '#cdbd9f', wood: '#6b4028', rail: '#5a3a28', roof: '#4b423b', stone: '#6f5b45', foot: 3, band: 2, bay: 4.3, ov: .95, end: .8, boards: LAP, ...o });
export const paint = o => { const q = { ...o }; for (const k of ['low', 'high', 'trim', 'wood', 'rail', 'roof', 'stone']) if (typeof q[k] === 'string') { const c = lin(q[k]), g = c[0] * .3 + c[1] * .59 + c[2] * .11; q[k] = c.map(v => lerp(v, g, .22)); } return q; }; // weathered a little: bare paint looks like plastic in the sun

// a wing along the line from a to b: l and r metres wide to the left and right of the ridge, with both eaves and the ridge as heights above the sea
export function wing(a, b, l, r, e0, e1, top, o = {}) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { o: a, x: (b[0] - a[0]) / L, z: (b[1] - a[1]) / L, s0: 0, s1: L, t0: -l, t1: r, m: 0, e0, e1, r: top, gab: [], ...o }; }
const local = (q, x, z) => { const u = x - q.o[0], v = z - q.o[1]; return [u * q.x + v * q.z, v * q.x - u * q.z]; };
const inside = (q, x, z, k = 0) => { const [s, t] = local(q, x, z); return s > q.s0 + k && s < q.s1 - k && t > q.t0 + k && t < q.t1 - k; };

// triangle of a gable with rake boards, tie beam, king post and struts, standing a little in front of the wall
export function truss(F, m, w, e, r, col, o = .72, deep = false) {
  const k = (r - e) / w, h = r - e, y = e + h * .34, half = (r - y) / k, P = (x, yy, d) => F.at(x, yy, d), beam = (x0, y0, x1, y1, th) => { const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * th, ny = (x1 - x0) / l * th; for (const d of [o, o - .24]) F.B.quad(P(x0 - nx, y0 - ny, d), P(x1 - nx, y1 - ny, d), P(x1 + nx, y1 + ny, d), P(x0 + nx, y0 + ny, d), col, undefined, BARE); F.B.quad(P(x0 - nx, y0 - ny, o - .24), P(x1 - nx, y1 - ny, o - .24), P(x1 - nx, y1 - ny, o), P(x0 - nx, y0 - ny, o), col, undefined, BARE); };
  for (const d of [-1, 1]) beam(m + d * (w + o * .5), e - k * o * .5 - .34, m, r - .34, .17); beam(m - half, y, m + half, y, .16); beam(m, y, m, r - .4, .14); if (w > 3.4) for (const d of [-1, 1]) beam(m + d * half * .52, y, m + d * .1, r - h * .30, .10); if (deep) for (const d of [-1, 1]) beam(m + d * (w - .1), e - 1.7, m + d * (w - .1), e - .2, .16);
}

// a stretch of wall: stone below, boards above in two colours, and one thing in each bay of each floor.
// base: so many floors keep the low colour and all above them take the high one; without it band counts the high ones from the top.
// plan: letters repeated along the wall. w two windows, W wide window, s small window, b balcony with a door, B wide balcony, g shop glass on the ground floor, . nothing
export function front(F, S, y0, lo, e, plan, hid = () => false, o = {}) {
  const L = F.L, n = Math.max(1, Math.round((e - y0) / 3.05)), h = (e - y0) / n, foot = Math.min(y0 + S.foot, e - .4), hi = S.base ? n > S.base ? y0 + S.base * h - .1 : 1e9 : n > 2 ? y0 + (n - S.band) * h - .1 : 1e9, fine = S.fine !== false, top = o.top ?? null, bd = S.boards;
  F.panel(0, L, lo, foot, S.stone, STONE, .06); if (hi > e) F.panel(0, L, foot, e, S.low, bd, 0, e + .1); else { F.panel(0, L, foot, hi, S.low, bd); F.panel(0, L, hi, e, S.high, bd, .03, e + .1); F.box(0, L, hi - .13, hi + .13, 0, .12, S.trim); }
  if (S.foot > 1.5) F.box(0, L, foot - .12, foot + .12, .02, .18, S.trim); if (!plan) return; for (const x of [0, L - .2]) F.box(x, x + .2, foot, e, 0, .07, S.trim);
  const N = Math.max(1, Math.round(L / S.bay)), bw = L / N, cols = plan.length > N ? plan.slice((plan.length - N) >> 1) : plan;
  for (let i = 0; i < N; i++) for (let j = 0; j < n; j++) {
    const m = (i + .5) * bw, y = y0 + j * h; let c = cols[i % cols.length]; const p = F.at(m, y + 1.5, 1.7); if (h < 2.35 || hid(p[0], p[2], y + 2)) continue; const cut = Math.min(1, (h - .55) / 2.4); if (j === 0 && S.foot > 1.5) c = S.shop && c !== '.' ? 'g' : c === 'b' || c === 'B' ? 'd' : c; const T = j >= n - S.band && n > 2 ? .10 : .07;
    if (c === 'w') { const ww = Math.min(1.15, bw * .27); for (const d of [-.86, .86]) F.glass(m + d - ww / 2, y + .85 * cut, ww, 1.5 * cut, 1, 2, S.trim, T); }
    else if (c === 'W') F.glass(m - 1.25, y + .75 * cut, 2.5, 1.65 * cut, 3, 1, S.trim, T); else if (c === 's') F.glass(m - .5, y + 1.05 * cut, 1, 1.25 * cut, 1, 1, S.trim, T); else if (c === 'g') F.glass(m - bw * .42, y + .15, bw * .84, Math.min(2.5, h - .5), 4, 2, S.wood, .1); else if (c === 'd') F.glass(m - 1, y + .1, 2, 2.2, 2, 1, S.wood, .1);
    else if (c === 'b' || c === 'B') { const wd = c === 'B' ? Math.min(bw * .96, 5.4) : Math.min(bw * .86, 3.6); F.glass(m - 1.05, y + .06, 2.1, 2.2, 2, 1, S.trim, T); if (c === 'B' && bw > 3.8) F.glass(m + 1.2, y + .8, .7, 1.45, 1, 1, S.trim, T); if (fine) { F.balcony(m - wd / 2, wd, y, 1.5, S.rail, .03); if (j === n - 1 || (S.foot > 1.5 && j === 1)) for (const x of [m - wd / 2, m + wd / 2 - .17]) F.box(x, x + .17, j === 1 ? y0 - .3 : y, j === n - 1 ? y + 2.5 : y, 1.36, 1.5, S.rail); if (j > 1 && j < n - 1) for (const x of [m - wd / 2, m + wd / 2 - .17]) F.box(x, x + .17, y - h, y, 1.36, 1.5, S.rail); } }
  }
}

// draws a whole building. S: its colours and habits, W: its wings, y0: height of the ground floor
export function lodge(B, w, S, W, y0, o = {}) {
  const wall = (q, s0, t0, s1, t1) => q.A.face(s0, t0, s1, t1), floor = F => { let lo = 1e9; for (let x = 0; x <= F.L; x += 3) { const p = F.at(Math.min(x, F.L), 0); lo = Math.min(lo, w.height(p[0], p[2])); } return Math.min(lo - .7, y0 - .5); };
  for (const q of W) q.A = Object.assign(new Plan(B, q.o, [q.o[0] + q.x, q.o[1] + q.z]));
  const hidden = me => (x, z, y) => W.some(q => q !== me && y < Math.max(q.e0, q.e1) + .4 && inside(q, x, z)) || me && me.gab.some(g => { const [s, t] = local(me, x, z); return Math.abs(s - g.s) < g.w / 2 + .5 && (g.side > 0 ? t > 0 && t < me.t1 + (g.out ?? 1) + 2 : t < 0 && t > me.t0 - (g.out ?? 1) - 2); });
  for (const q of W) {
    const { A, s0, s1, t0, t1, m, e0, e1, r } = q, hid = hidden(q), y = q.y ?? y0, plan = q.plan ?? S.plan ?? 'wbw', ep = q.endPlan ?? S.endPlan ?? 'w', flat = r - Math.min(e0, e1) < .35;
    const R = wall(q, s0, t1, s1, t1), Lf = wall(q, s1, t0, s0, t0), E1 = wall(q, s1, t1, s1, t0), E0 = wall(q, s0, t0, s0, t1);
    if (!q.open) { front(R, S, y, floor(R), e1, plan, hid); front(Lf, S, y, floor(Lf), e0, plan, hid); }
    for (const [F, k, ea, eb] of [[E1, t1 - m, e1, e0], [E0, m - t0, e0, e1]]) {
      if (q.open) continue; const e = Math.min(ea, eb), W2 = F.L, end = F === E0 ? 0 : 1; if (q.ends && !q.ends[end]) continue; front(F, S, y, floor(F), e, ep, hid); if (flat) continue;
      F.poly([[0, e], [W2, e], [W2, eb], [k, r - .1], [0, ea]], S.high, S.boards, .02); const p = F.at(k, e + 1, 1.5); if (hid(p[0], p[2], e + 1)) continue; const hgt = r - e;
      if (hgt > 3.6 && W2 > 8) F.glass(k - 1.5, e + .5, 3, Math.min(2.2, hgt * .4), 3, 2, S.trim, .1); else if (hgt > 2.2) F.glass(k - .55, e + .3, 1.1, 1.1, 1, 1, S.trim, .1); if (S.truss) truss(F, k, Math.min(k, W2 - k), Math.max(ea, eb), r, S.wood, S.end - .1);
    }
    if (flat) { const T = Math.max(e0, e1), v = .55; A.slab([[s0 - v, t0 - v, T + .1], [s1 + v, t0 - v, T + .1], [s1 + v, t1 + v, T + .1], [s0 - v, t1 + v, T + .1]], .55, S.trim, .25); continue; }
    const k0 = (r - e0) / Math.max(.5, m - t0), k1 = (r - e1) / Math.max(.5, t1 - m), a0 = s0 - (q.v0 ?? S.end), a1 = s1 + (q.v1 ?? S.end), sn = S.snow ?? .3;
    A.slab([[a0, t0 - S.ov, e0 - k0 * S.ov], [a1, t0 - S.ov, e0 - k0 * S.ov], [a1, m, r], [a0, m, r]], .34, S.roof, sn); A.slab([[a0, t1 + S.ov, e1 - k1 * S.ov], [a1, t1 + S.ov, e1 - k1 * S.ov], [a1, m, r], [a0, m, r]], .34, S.roof, sn);
    for (const g of q.gab) cross(q, g, S, y, k0, k1, floor, hid);
    for (const [s, t = 0, h = 1.7, big = 1] of q.stacks ?? []) { const y1 = r + h; A.box(s - .95 * big, s + .95 * big, m + t - .7 * big, m + t + .7 * big, Math.min(e0, e1), y1, S.stone, STONE); A.box(s - 1.12 * big, s + 1.12 * big, m + t - .87 * big, m + t + .87 * big, y1, y1 + .22, IRON, BARE); A.slab([[s - 1.1 * big, m + t - .85 * big, y1 + .24], [s + 1.1 * big, m + t - .85 * big, y1 + .24], [s + 1.1 * big, m + t + .85 * big, y1 + .24], [s - 1.1 * big, m + t + .85 * big, y1 + .24]], .02, S.roof, .16); }
  }
}

// a gable that stands out from the long side of a wing. s: its middle, w: its width, out: how far it stands out, h: height of its ridge, e: its eaves
function cross(q, g, S, y0, k0, k1, floor) {
  const { A, m } = q, R = g.side > 0, k = R ? k1 : k0, edge = R ? q.t1 : q.t0, ea = R ? q.e1 : q.e0, d = g.out ?? 1, sg = R ? 1 : -1, hw = g.w / 2, eave = g.e ?? ea, r = g.r ?? Math.min(q.r - .4, eave + hw * (g.k ?? Math.max(.8, k))), f = edge + sg * d, back = edge - sg * Math.min(Math.abs(edge - m) + 2, (r - ea) / k + .6);
  const F = R ? A.face(g.s - hw, f, g.s + hw, f) : A.face(g.s + hw, f, g.s - hw, f), lo = floor(F), none = () => false, y = g.y ?? y0, P = { ...S, bay: g.w / Math.max(1, (g.plan ?? 'wBw').length) };
  if (y > lo + 3) F.panel(0, g.w, y - .4, y, S.trim, BARE); front(F, P, y, g.y ? y - .4 : lo, eave, g.plan ?? (g.w > 9 ? 'wBw' : g.w > 6 ? 'Bw' : 'w'), none); for (const [a, b] of R ? [[[g.s - hw, edge], [g.s - hw, f]], [[g.s + hw, f], [g.s + hw, edge]]] : [[[g.s - hw, f], [g.s - hw, edge]], [[g.s + hw, edge], [g.s + hw, f]]]) { const C = A.face(a[0], a[1], b[0], b[1]); front(C, S, y, g.y ? y - .4 : lo, eave, '', none); }
  F.poly([[0, eave], [g.w, eave], [hw, r - .1]], S.high, S.boards, .02); if (r - eave > 2.6) F.glass(hw - Math.min(1.5, hw * .4), eave + .35, Math.min(3, hw * .8), Math.min(1.9, (r - eave) * .38), g.w > 6 ? 3 : 2, 1, S.trim, .1); if (S.truss) truss(F, hw, hw, eave, r, S.wood, S.end - .1, true);
  const kk = (r - eave) / hw, ov = S.ov * .8, fr = f + sg * S.end, sn = S.snow ?? .3; for (const c of [-1, 1]) A.slab([[g.s + c * (hw + ov), fr, eave - kk * ov], [g.s + c * (hw + ov), back, eave - kk * ov], [g.s, back, r], [g.s, fr, r]], .32, S.roof, sn);
}

// a low roof on posts along a wall line of plan A: from s0 to s1, between the wall at t and the posts at u
export function porch(A, S, s0, s1, t, u, y, hi, lo, step = 4.4) {
  const d = Math.sign(u - t), n = Math.max(1, Math.round((s1 - s0) / step)); A.slab([[s0 - .3, t, hi], [s1 + .3, t, hi], [s1 + .3, u + d * .6, lo], [s0 - .3, u + d * .6, lo]], .22, S.roof, .26); A.box(s0, s1, u - .13, u + .13, lo - .52, lo - .2, S.wood, BARE);
  for (let i = 0; i <= n; i++) { const s = lerp(s0 + .3, s1 - .3, i / n); A.post(s, u, y + .9, lo - .3, .14, S.wood); A.box(s - .38, s + .38, u - .38, u + .38, y - 1.2, y + .95, S.stone, STONE); }
}
// open gable on stone piers, as over a front door
export function gate(A, S, s0, s1, t0, t1, y, e, r) {
  const m = (t0 + t1) / 2, k = (r - e) / (m - t0), ov = .9; for (const c of [t0, t1]) { const v = c < m ? -ov : ov; A.slab([[s0 - .8, c + v, e - k * ov], [s1 + .4, c + v, e - k * ov], [s1 + .4, m, r], [s0 - .8, m, r]], .34, S.roof, .3); A.box(s0, s1, c - .18, c + .18, e - .6, e - .15, S.wood, BARE); for (const s of [s0 + .5, (s0 + s1) / 2, s1 - .5]) { A.box(s - .6, s + .6, c - .6, c + .6, y - 1.5, y + 1.7, S.stone, STONE); A.post(s, c, y + 1.7, e - .4, .22, S.wood); A.beam([s, c, e - 1.9], [s, c + (c < m ? 1.6 : -1.6), e - .3], .11, S.wood); } } truss(A.face(s0, t0, s0, t1), m - t0, m - t0, e, r, S.wood, .3);
}

// a town house or condo block from its measured wings: b.w holds tenths of a metre, see tools/breckenridge/ground.py
export function measured(b) {
  const [px, pz] = b.p[0]; return b.w.map(([a, s0, s1, t0, t1, r, e0, e1, m]) => { a /= 1000; const f = .1, T0 = t0 * f, T1 = t1 * f; return { o: [px, pz], x: Math.cos(a), z: Math.sin(a), s0: s0 * f, s1: s1 * f, t0: T0, t1: T1, m: lerp(T0, T1, m / 100), e0: b.y + e0 * f, e1: b.y + e1 * f, r: b.y + r * f, gab: [] }; });
}
// far from the runs a wing is only walls with painted windows and a roof
export function plain(B, w, S, W, lo) {
  for (const q of W) {
    const A = new Plan(B, q.o, [q.o[0] + q.x, q.o[1] + q.z]), { s0, s1, t0, t1, m, e0, e1, r } = q, flat = r - Math.min(e0, e1) < .35;
    const wall = (F, e) => { const n = Math.max(1, Math.round((e - lo - .95) / 3.05)), y = S.base && n > S.base ? lo + .95 + (e - lo - .95) / n * S.base : e; F.panel(0, F.L, lo, y, S.low, HOUSE); if (y < e) F.panel(0, F.L, y, e, S.high, HOUSE); }; wall(A.face(s0, t1, s1, t1), e1); wall(A.face(s1, t0, s0, t0), e0);
    for (const [F, k, ea, eb] of [[A.face(s1, t1, s1, t0), t1 - m, e1, e0], [A.face(s0, t0, s0, t1), m - t0, e0, e1]]) { const e = Math.min(ea, eb); wall(F, e); if (!flat) F.poly([[0, e], [F.L, e], [F.L, eb], [k, r - .1], [0, ea]], S.high, LAP); }
    if (flat) { A.slab([[s0 - .4, t0 - .4, e0 + .1], [s1 + .4, t0 - .4, e0 + .1], [s1 + .4, t1 + .4, e0 + .1], [s0 - .4, t1 + .4, e0 + .1]], .4, S.trim, .25); continue; }
    const k0 = (r - e0) / Math.max(.5, m - t0), k1 = (r - e1) / Math.max(.5, t1 - m), v = .7; A.slab([[s0 - v, t0 - v, e0 - k0 * v], [s1 + v, t0 - v, e0 - k0 * v], [s1 + v, m, r], [s0 - v, m, r]], .3, S.roof, .28); A.slab([[s0 - v, t1 + v, e1 - k1 * v], [s1 + v, t1 + v, e1 - k1 * v], [s1 + v, m, r], [s0 - v, m, r]], .3, S.roof, .28);
  }
}
export const snowTop = (A, s0, s1, t0, t1, y) => A.B.quad(A.P(s0, t0, y), A.P(s0, t1, y), A.P(s1, t1, y), A.P(s1, t0, y), SNOW, undefined, MAT.snow);
export { PANEL, LAP, STONE, BARE, METAL };

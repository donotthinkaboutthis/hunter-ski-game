// Breckenridge's buildings. Outlines come from OpenStreetMap, roof heights from the laser survey of 2016, colours, gables and windows by eye from photographs.
// What was built after 2016 (most of the Grand Colorado, Pioneer Crossing) has its real outline and heights by the number of floors.
import { Plan, MAT, lin } from '../../src/build.js';
import { look, paint, lodge, wing, porch, gate, measured, plain } from '../../src/chalet.js';
import { table, flag, rack } from '../../src/yard.js';

const { stone: STONE, lap: LAP, panel: PANEL, bare: BARE, metal: METAL } = MAT, P = o => paint(look(o));
// what the condos and houses round the slopes wear
const LOOKS = [
  { low: '#74492f', high: '#4b3d35', trim: '#c8b491', wood: '#6e3a26' }, { low: '#8d7050', high: '#6c5039', trim: '#ddd0b4', wood: '#5b3b28' }, { low: '#666b57', high: '#857c63', trim: '#d8cfb6', wood: '#5a4030' }, { low: '#66372c', high: '#564438', trim: '#cbb893', wood: '#4a2c20' },
  { low: '#6b6157', high: '#8a7c68', trim: '#d9d2c2', wood: '#54402f' }, { low: '#7f5c39', high: '#5a4430', trim: '#d6c39c', wood: '#6b4427' }, { low: '#55605f', high: '#76705f', trim: '#d5d0c0', wood: '#4d3a2c' }, { low: '#77583f', high: '#77583f', trim: '#e0d6bd', wood: '#4f3626' },
].map(q => P(q));
const BEAVER = P({ low: '#a08561', high: '#7d6146', trim: '#5b4635', wood: '#5b4635', rail: '#5b4635', plan: 'bw', endPlan: 'wbw', band: 1 }), VILLAGE = P({ low: '#a99273', high: '#8a7356', trim: '#5e4836', wood: '#5e4836', rail: '#5e4836', plan: 'bwb', endPlan: 'wbw' });

// wings that follow a bent ridge line, long enough at each bend for the outer corners to meet
function chain(p, half, e, r, gab = [], o = {}) {
  const n = p.length - 1, turn = i => { const [a, b, c] = [p[i - 1], p[i], p[i + 1]], q = Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]); return Math.abs(Math.atan2(Math.sin(q), Math.cos(q))); };
  return Array.from({ length: n }, (_, i) => { const q = wing(p[i], p[i + 1], half, half, e, e, r, { gab: gab[i] ?? [], ends: [i === 0, i === n - 1], ...o }); q.s0 = 0; for (const [k, j, sg] of [['s0', i, -1], ['s1', i + 1, 1]]) if (j > 0 && j < n) { const t = Math.tan(turn(j) / 2); q[k] += sg * half * t; q[k === 's0' ? 'v0' : 'v1'] = .95 * t; } return q; });
}
const G = (s, w, side, out = 1.2, o = {}) => ({ s, w, side, out, ...o });

// One Ski Hill Place at the foot of Peak 8: six floors in a bow round the plaza, dark boards over russet, red timber
function skiHill(B, w) {
  const S = P({ low: '#6b4431', high: '#443e3a', trim: '#a9977e', wood: '#6a3529', rail: '#653529', roof: '#4d443d', stone: '#7a6550', truss: true, band: 2, plan: 'wbw', endPlan: 'wBw', bay: 4.3, ov: 1.1, end: 1.1 }), y = 3033.6, e = 3052.2, r = 3059.6;
  const W = [
    wing([4331.4, 2446.2], [4371.2, 2441], 11.5, 11, e - .4, e - .4, r - .2, { gab: [G(9, 8.4, 1), G(24, 9, -1), G(9, 7, -1)], stacks: [[27, 1]] }), wing([4352.6, 2444], [4356.8, 2478], 11, 11, e, e, r - .4, { ends: [false, false], gab: [G(17, 8.6, 1, 1.6), G(16, 9, -1, 1.4)] }),
    ...chain([[4350.4, 2473.6], [4399, 2508.8]], 10.2, e, r, [[G(3.5, 9, 1, 2), G(17.5, 8, 1), G(29, 11, 1, 2.4), G(45, 8, 1), G(56, 8.6, 1, 1.6), G(10, 8, -1), G(50, 9, -1, 1.4)]], { ends: [false, false], stacks: [[12, 1.5], [39, -1.5]] }),
    wing([4395, 2505.2], [4431, 2500.4], 10.4, 10.4, e, e, r - .3, { ends: [false, false], gab: [G(11, 7.6, -1), G(12, 8, 1, 1.4)] }), wing([4425.4, 2485.2], [4430, 2519.6], 10.4, 10.4, e - .6, e - .6, r - .4, { gab: [G(17, 9, -1, 1.2)], stacks: [[12, 1]] }),
    wing([4341.6, 2430], [4340.2, 2411], 13, 13, 3034.6, 3034.6, 3034.8, { y: 3030.4, plan: 'g', endPlan: 'g' }),
  ];
  lodge(B, w, S, W, y);
  // tower with a steep cap on the ridge
  { const A = new Plan(B, [4371.5, 2489], [4379.6, 2494.9]), t = r + 4.2; A.box(-2.7, 2.7, -2.7, 2.7, r - 3, t, S.high, LAP); for (const F of [A.face(-2.7, 2.7, 2.7, 2.7), A.face(2.7, 2.7, 2.7, -2.7), A.face(2.7, -2.7, -2.7, -2.7), A.face(-2.7, -2.7, -2.7, 2.7)]) { F.glass(.6, r + 1.5, 4.2, 2.1, 4, 1, S.trim); F.box(0, 5.4, t - .25, t, 0, .14, S.wood); } const c = [[-3.5, -3.5], [3.5, -3.5], [3.5, 3.5], [-3.5, 3.5]]; c.forEach((a, i) => { const b = c[(i + 1) % 4]; A.slab([[a[0], a[1], t - .1], [b[0], b[1], t - .1], [0, 0, t + 5.2]], .12, S.roof, .16); }); B.tube(I, A.P(0, 0, t + 5), A.P(0, 0, t + 6.6), .05, .03, IRON, 5); }
  // the drive up to the front door goes under a gable on stone piers
  { const A = new Plan(B, [4396.8, 2463.6], [4383.5, 2482]); gate(A, S, 0, 21, -8.4, 8.4, 3029.8, 3036.2, 3041.8); }
  // low roof over the shops on the plaza, and the terrace with its fire pits
  { const A = new Plan(B, [4350.4, 2473.6], [4399, 2508.8]); porch(A, S, 22, 53, 10.2 + 1, 15.4, 3033.6, 3038.4, 3037); for (const [s, t] of [[6, 21], [10, 23], [14, 21], [24, 20], [28, 22], [32, 20], [36, 22]]) { const p = A.P(s, t, 0); table(A, s, t, w.height(p[0], p[2]) - .04); } for (let k = 0; k < 7; k++) { const s = -14 + k * 5.4, t = 29 + (k % 2) * 2, p = A.P(s, t, 0); rack(A, s, t, w.height(p[0], p[2]) - .02, k + 3); } for (const s of [2, 40]) { const p = A.P(s, 26, 0), g = w.height(p[0], p[2]); B.tube(I, A.P(s, 26, g - .5), A.P(s, 26, g + 10.5), .07, .045, STEEL, 8, METAL); if (s < 9) flag(A, s, 26, g + 10.2); else colorado(A, s, 26, g + 10.2); } }
}
// the flag of Colorado: a red C round a gold disc on blue and white
function colorado(A, s, t, y) { const P1 = (x, h) => A.P(s + x * .93, t + .22 * Math.sin(x * 3.1) + x * .25, y - h - x * .10), Bl = lin('#17386f'), Wh = [.82, .82, .84], R = lin('#a51c2c'), Au = lin('#d9a51e'); for (let k = 0; k < 9; k++) for (let i = 0; i < 12; i++) { const a = i * .2, h = k * .142, u = a + .1 - .92, v = h + .07 - .64, d = Math.hypot(u, v), c = d < .22 ? Au : d < .44 && !(u > .12 && Math.abs(v) < .16) ? R : k < 3 || k > 5 ? Bl : Wh; A.B.quad(P1(a, h), P1(a + .2, h), P1(a + .2, h + .142), P1(a, h + .142), c, undefined, BARE); } }

// the Grand Colorado on Peak 8: golden and red brown boards on tall stone feet
const GRAND = P({ low: '#7e5a37', high: '#4f382d', trim: '#bda581', wood: '#4a3227', rail: '#33302d', roof: '#403a36', stone: '#837059', truss: true, band: 2, plan: 'wbw', endPlan: 'wBw', bay: 4.2, ov: 1, end: 1 }), GRAND2 = { ...GRAND, low: lin('#6b3f2f'), high: lin('#81613b') };
function grandColorado(B, w, k) {
  if (k === 0) { // beside the lifts: the gable to the plaza carries the great windows
    const y = 3034, e = 3052.4, r = 3059.4; lodge(B, w, GRAND, [wing([4313.2, 2306.7], [4292.6, 2336], 10, 10, e, e, r, { ends: [true, false], gab: [G(10, 8, 1), G(24, 9, 1, 1.6), G(12, 9, -1)], stacks: [[6, 1]] }), wing([4293.4, 2331], [4293.4, 2380], 10.4, 10.4, e, e, r, { ends: [false, false], gab: [G(10, 8, 1), G(24, 11, 1, 2), G(38, 8, 1), G(20, 9, -1), G(34, 8, -1)], stacks: [[16, 1], [36, -1]] }), wing([4293.2, 2385.4], [4311, 2368], 12.2, 12.2, e, e, r + .8, { endPlan: 'wBBw', gab: [G(16, 8, -1)], stacks: [[8, 1.2]] })], y);
    const A = new Plan(B, [4293.4, 2331], [4293.4, 2380]); porch(A, GRAND, 1, 40, 11.4, 15.6, y, y + 4.7, y + 3.3); for (let i = 0; i < 5; i++) { const p = A.P(4 + i * 7, 20, 0); table(A, 4 + i * 7, 20, w.height(p[0], p[2]) - .04); }
  } else if (k === 1) lodge(B, w, GRAND2, [wing([4269, 2292], [4229, 2343.4], 10.4, 10.4, 3058.4, 3058.4, 3064.6, { gab: [G(8, 9, 1), G(24, 9, 1, 1.6), G(40, 9, 1), G(55, 8, 1), G(14, 9, -1, 1.6), G(34, 10, -1, 1.6), G(52, 8, -1)], stacks: [[18, 1], [46, -1]] }), wing([4217.5, 2349.6], [4243.4, 2349.2], 7.4, 7.8, 3055, 3055, 3060, { endPlan: 'BB', y: 3043.8 })], 3045.4);
  else if (k === 2) lodge(B, w, GRAND, chain([[4303.5, 2209.8], [4283, 2237.6], [4275, 2272.6]], 10.6, 3054, 3060, [[G(10, 9, 1, 1.4), G(26, 8, 1), G(12, 9, -1), G(27, 8, -1)], [G(12, 9, 1, 1.4), G(26, 8, 1), G(10, 8, -1), G(24, 9, -1, 1.5)]], { stacks: [[14, 1]] }), 3042.6);
  else lodge(B, w, GRAND2, chain([[4391.6, 2107.8], [4384, 2130], [4349.6, 2170.4], [4335.4, 2211]], 10.4, 3050.4, 3056.8, [[G(9, 8, 1), G(9, 8, -1)], [G(12, 9, 1, 1.5), G(28, 9, 1), G(42, 8, 1), G(14, 9, -1), G(32, 10, -1, 1.6)], [G(12, 9, 1), G(29, 9, 1, 1.5), G(20, 9, -1, 1.4)]], { stacks: [[17, 1]] }), 3035.8);
}

// Crystal Peak Lodge at the foot of Peak 7: one broad gable to the slope between two smaller ones, a stone stack beside it
function crystalPeak(B, w) {
  const S = P({ low: '#6d5040', high: '#6d5040', trim: '#8f7a64', wood: '#594032', rail: '#302c29', roof: '#4a4038', stone: '#806a52', truss: true, plan: 'wbw', endPlan: 'wBw', bay: 4.2, ov: 1, end: 1 }), y = 3051.2, e = 3062.6, r = 3071.8;
  lodge(B, w, S, [wing([4331, 1927.4], [4301, 1981.2], 10.6, 10.6, e, e, r, { gab: [G(30.8, 21, 1, 2.6, { plan: 'wbBBbw', e: e - .4, r: r - .5 }), G(6.2, 9, 1, 1.6), G(55.4, 9, 1, 1.6), G(16, 5, 1, .5, { y: 3059.4 }), G(45.6, 5, 1, .5, { y: 3059.4 }), G(12, 9, -1, 1.6), G(31, 14, -1, 2, { plan: 'wBBw' }), G(50, 9, -1, 1.6)], stacks: [[40, .8, 3.6, 1.5], [9, 1]] }), wing([4327, 1927.2], [4352.8, 1924.4], 10.6, 10.6, 3059.6, 3059.6, 3065.6, { ends: [false, true], gab: [G(14, 9, -1)] })], y);
  const A = new Plan(B, [4331, 1927.4], [4301, 1981.2]); for (const [a, b] of [[2, 19.6], [42, 60]]) porch(A, S, a, b, 11.6, 15.4, y, y + 4.4, y + 3.1); for (const s of [22.4, 39.2]) A.box(s - .9, s + .9, 13.4, 15.2, y - 1.5, y + 5.4, S.stone, STONE);
  for (let k = 0; k < 6; k++) { const s = 23 + (k % 3) * 5.4, t = 19 + (k / 3 | 0) * 2.8, p = A.P(s, t, 0); table(A, s, t, w.height(p[0], p[2]) - .04); } for (let k = 0; k < 8; k++) { const s = 3 + k * 6.4, p = A.P(s, 26, 0); rack(A, s, 26 + (k % 2) * 1.8, w.height(p[0], p[2]) - .02, k + 11); }
  { const p = A.P(30, 23.5, 0), g = w.height(p[0], p[2]); B.tube(I, [p[0], g - .5, p[2]], [p[0], g + 10.5, p[2]], .07, .045, STEEL, 8, METAL); flag(A, 30, 23.5, g + 10.2); }
}
// the Grand Lodge on Peak 7 winds along the road in two long bows
function grandSeven(B, w) {
  const S = P({ low: '#7d5438', high: '#605f49', trim: '#c4b595', wood: '#5b3a28', rail: '#43322a', roof: '#4b433c', stone: '#7d6a54', truss: true, plan: 'wbw', endPlan: 'wBw', bay: 4.2, ov: 1, end: 1 }), e = 3063.6, r = 3069.4;
  lodge(B, w, S, [...chain([[4292.3, 1694.4], [4285.6, 1727], [4299.4, 1751], [4295.6, 1782]], 9.8, e - .6, r - .8, [[G(9, 9, 1, 1.4), G(24, 9, 1), G(9, 9, -1), G(24, 9, -1, 1.4)], [G(14, 9, 1, 1.4), G(14, 9, -1)], [G(9, 8, 1), G(22, 9, 1, 1.4), G(12, 9, -1), G(24, 8, -1)]], { stacks: [[15, 1]] }),
    ...chain([[4255.6, 1816], [4281, 1815.4], [4306, 1812.6], [4331, 1829], [4329.4, 1868], [4342, 1896.6]], 10.6, e, r, [[G(13, 11, 1, 1.8)], [G(12, 9, 1, 1.4), G(12, 9, -1)], [G(15, 9, 1, 1.4), G(15, 10, -1, 1.6)], [G(11, 9, 1), G(26, 11, 1, 1.8), G(10, 9, -1), G(27, 9, -1, 1.4)], [G(14, 9, 1, 1.4), G(15, 9, -1)]], { stacks: [[10, 1.2]] }), wing([4342, 1819.6], [4358.6, 1810.6], 5.4, 5.4, 3055.6, 3055.6, 3058.6, { ends: [false, true], y: 3046.4 })], 3051);
}

// Vista Haus at the top of the Colorado chair: two sharp gables with a long low front between them
function vistaHaus(B, w) {
  const S = P({ low: '#5a463b', high: '#4b3a31', trim: '#a5562f', wood: '#a5562f', rail: '#5c3a2a', roof: '#4d2f2a', foot: .5, ov: .7, end: .8, truss: false }), A = new Plan(B, [2814.6, 3471.6], [2827.8, 3500.6]), y = 3422.4; // s along the front from the north, t downhill to the back is negative
  const F = A.face(0, 0, 32, 0), CED = lin('#a5562f'), low = y + 4.3;
  A.box(0, 32, -33.5, 0, 3413, low, S.low, LAP); A.slab([[-.6, .7, low + .1], [32.6, .7, low + .1], [32.6, -34, low + .1], [-.6, -34, low + .1]], .45, S.trim, .28); A.box(-9, 0, -13.5, -1.5, 3413, low - .5, S.low, LAP); A.slab([[-9.6, -1, low - .4], [0, -1, low - .4], [0, -14, low - .4], [-9.6, -14, low - .4]], .4, S.trim, .28);
  for (const [a, b, d] of [[3.4, 11.4, 16], [22.6, 30.6, 16]]) { const m = (a + b) / 2, h = y + 9.6, q = A.face(a, 1.4, b, 1.4); q.panel(0, b - a, y - 1.5, low + .3, S.high, LAP); A.face(a, -2, a, 1.4).panel(0, 3.4, y - 1.5, low + .3, S.high, LAP); A.face(b, 1.4, b, -2).panel(0, 3.4, y - 1.5, low + .3, S.high, LAP); q.poly([[0, low + .3], [b - a, low + .3], [m - a, h - .1]], S.high, LAP); q.glass(1.6, y + .1, 4.8, 2.3, 4, 1, CED); q.panel(1.5, 6.5, y + 2.5, y + 3.7, CED, LAP, .05); q.glass(2, low + .1, 4, [2.2, 2.2], 3, 2, CED, .08); q.box(m - a - .1, m - a + .1, low, h - .6, .05, .3, S.wood); for (const g of [-1, 1]) A.slab([[m + g * 4.9, 2.4, low - .75], [m + g * 4.9, -d, low - .75], [m, -d, h], [m, 2.4, h]], .3, S.roof, .26); const back = A.face(b, -d + .6, a, -d + .6); back.poly([[0, low], [b - a, low], [m - a, h - .1]], S.high, LAP); back.glass(2.5, low + .6, 3, 1.8, 2, 1, CED); }
  for (const [a, b] of [[12.2, 14.6], [14.9, 18], [18.4, 21.8]]) F.glass(a, y + .75, b - a, 2, 3, 1, CED); F.glass(.4, y + .75, 2.7, 2, 2, 1, CED); F.box(11.6, 22.4, y + 3.5, y + 3.7, 0, .1, CED);
  { const R = A.face(32, 0, 32, -33.5), Bk = A.face(32, -33.5, 0, -33.5); for (let k = 0; k < 6; k++) R.glass(1.4 + k * 5.4, y + .7, 3.6, 2, 3, 1, CED); for (let k = 0; k < 6; k++) Bk.glass(1 + k * 5.2, y - .3, 4.2, 3.4, 4, 2, CED); }
  // boards in front with tables, racks in two rows, the deck to the south
  { const D = lin('#7a5b44'), d = y + .06; A.box(3, 31, 0, 5.4, y - 3, d, D, BARE); A.box(32, 44, -20, -1, y - 5, d, D, BARE); for (const [a, b, c, e] of [[32, -20, 44, -20], [44, -20, 44, -1]]) { const E = A.face(c, e, a, b); E.rail(0, E.L, d, 1.05, 0, S.rail); } for (let k = 0; k < 4; k++) table(A, 13.4 + k * 2.6, 2.8, d); for (let k = 0; k < 9; k++) table(A, 34 + (k % 3) * 3.6, -4 - (k / 3 | 0) * 5.6, d); for (let k = 0; k < 7; k++) { const s = 2 + k * 5, t = 8.6 + (k % 2) * 1.7, p = A.P(s, t, 0); rack(A, s, t, w.height(p[0], p[2]) - .02, k + 21); } const p = A.P(33.5, 2.5, 0), g = w.height(p[0], p[2]); B.tube(I, [p[0], g - .5, p[2]], [p[0], g + 9.5, p[2]], .06, .04, STEEL, 8, METAL); flag(A, 33.5, 2.5, g + 9.2); }
}
// TenMile Station between Peak 9 and Peak 10: built like an old ore mill, a tall nave with lower aisles
function tenMile(B, w) {
  const S = P({ low: '#6f4532', high: '#6f4532', trim: '#3d2a21', wood: '#4d3226', rail: '#3b2c24', roof: '#74382c', foot: .5, ov: 1, end: 1.3, boards: PANEL, truss: true, plan: 'W', endPlan: '', bay: 4.6 }), y = 3120.1, c = [4960.2, 4390.8], d = [4978.6, 4366], T = lin('#3d2a21');
  lodge(B, w, S, [wing(c, [4972, 4374.8], 5, 5, y + 8.4, y + 8.4, y + 11.6, { plan: 's' }), wing([4970, 4377.6], d, 5, 5, y + 5.6, y + 5.6, y + 8.4, { plan: '', ends: [false, true] })], y);
  const A = new Plan(B, c, d), F = A.face(0, -5, 0, 5); F.glass(2.6, y + 5, 4.8, 3, 5, 2, T, .1); F.glass(2.2, y + .1, 5.6, 2.5, 5, 1, T, .1); F.panel(1.4, 8.6, y + 3.2, y + 4.1, lin('#2c2a28'), BARE, .16); for (let k = 0; k < 14; k++) F.panel(1.8 + k * .46, 2.12 + k * .46, y + 3.4, y + 3.9, lin('#d9b23c'), BARE, .19);
  for (const [sg, wd, lo] of [[-1, 14.6, 3.2], [1, 8.2, 3.4]]) { const t0 = sg * 5, t1 = sg * (5 + wd), hi = y + 6.1; A.slab([[2, t0, hi], [31, t0, hi], [31, t1 + sg, y + lo], [2, t1 + sg, y + lo]], .3, S.roof, .28); const O = sg > 0 ? A.face(2.6, t1, 30.4, t1) : A.face(30.4, t1, 2.6, t1); O.panel(0, 27.8, y - 6, y + lo + .1, S.low, PANEL); for (let k = 0; k < 6; k++) O.glass(.8 + k * 4.6, y + .8, 3.4, 1.9, 4, 2, T, .06); for (let k = 0; k < 7; k++) O.box(.1 + k * 4.6, .4 + k * 4.6, y - 4, y + lo, 0, .3, S.wood);
    for (const s of [2.6, 30.4]) { const E = (s < 9) === (sg > 0) ? A.face(s, t0, s, t1) : A.face(s, t1, s, t0), up = (s < 9) === (sg > 0); E.poly(up ? [[0, y - 6], [wd, y - 6], [wd, y + lo], [0, hi - .3]] : [[0, y - 6], [wd, y - 6], [wd, hi - .3], [0, y + lo]], S.low, PANEL); for (let k = 0; k < Math.floor(wd / 4.4); k++) E.glass(.8 + k * 4.4, y + .8, 3.2, 1.9, 4, 2, T, .06); } }
  // patio with tables and a fire pit, posts with lights
  for (let k = 0; k < 12; k++) { const s = -4 - (k % 3) * 4, t = -16 + (k / 3 | 0) * 5.4, p = A.P(s, t, 0); table(A, s, t, w.height(p[0], p[2]) - .04); } for (let k = 0; k < 5; k++) { const p = A.P(-16.5, -15 + k * 5.2, 0); const R = new Plan(B, [p[0], p[2]], [p[0] - A.z, p[2] + A.x]); rack(R, 0, 0, w.height(p[0], p[2]) - .02, k + 31); }
}
// Pioneer Crossing at the top of Peak 7: rusted steel and old boards like a mine building, glass to the east and a deck all along it
function pioneer(B, w) {
  const S = P({ low: '#6b5442', high: '#6b5442', trim: '#3a322d', wood: '#5e4433', rail: '#3a3430', roof: '#574b43', foot: 1.2, ov: 1.3, end: 1.2, boards: PANEL, plan: 'W', endPlan: 'WW', bay: 4.7 }), y = 3474.4, RUST = lin('#87502f'), T = S.trim;
  lodge(B, w, S, [wing([2008.6, 2213], [2006.4, 2267.6], 11.6, 11.2, y + 5.4, y + 5.4, y + 10.6, { gab: [G(27, 12, -1, 3, { r: y + 10.2, plan: 'WW' }), G(27, 10, 1, 1.6, { plan: 'WW' })], stacks: [[14, .6, 2.2, 1.5]] }), wing([2027.6, 2219.4], [2026.4, 2262], 7.8, 7.4, y + 4.8, y + 3.5, y + 5, { plan: 'g', endPlan: 'W' })], y);
  const A = new Plan(B, [2008.6, 2213], [2006.4, 2267.6]); { const F = A.face(54.6, -11.7, 0, -11.7); for (let k = 0; k < 3; k++) F.panel(1 + k * 6.4, 5 + k * 6.4, y + 3.2, y + 5.1, RUST, PANEL, .06); }
  { const D = lin('#75614f'), d = y + .1, C = new Plan(B, [2043.6, 2216], [2042, 2266]); C.box(0, 50, 0, 8, y - 4, d, D, BARE); const F = C.face(50, 0, 0, 0); F.rail(0, 50, d, 1.08, 0, S.rail); for (let k = 0; k < 16; k++) table(C, 3.4 + (k % 8) * 6.1, 2.6 + (k > 7 ? 3 : 0), d); } for (let k = 0; k < 7; k++) { const p = A.P(5 + k * 7, 17, 0); rack(A, 5 + k * 7, 17 + (k % 2) * 1.6, w.height(p[0], p[2]) - .02, k + 41); }
}
// The Overlook on top of Peak 9: long low roofs and a deck to the view
const OVER = P({ low: '#6a4a35', high: '#6a4a35', trim: '#c2ab84', wood: '#553828', rail: '#4d3527', roof: '#4b3b32', foot: .8, ov: 1.2, plan: 'W', endPlan: 'W', bay: 4.6 }), HUT = P({ low: '#6e4a33', high: '#6e4a33', trim: '#d2bf97', wood: '#5b3b28', roof: '#4b3b32', foot: .6, ov: 1, end: 1, truss: true, plan: 'W', endPlan: 'W' });
const BASE = ['#6b5040', '#5d4a3d', '#7a5c42'].map(lin); // ski school, tickets and the coaster at the foot of Peak 8
const I = { isMatrix4: true, elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }, STEEL = lin('#8d949b'), IRON = lin('#2b2f34');

const MAIN = { 'One Ski Hill Place': skiHill, 'Crystal Peak Lodge': crystalPeak, 'Grand Lodge on Peak 7': grandSeven, 'Vista House': vistaHaus, 'TenMile Station': tenMile, 'Pioneer Crossing': pioneer }, COLORADO = [[4301, 2342], [4249, 2325], [4285, 2248], [4363, 2160]];

// sheds and ticket huts are too small to be taken apart: one gable roof over the outline
function shed(b) {
  let L = 0, a = 0; b.p.forEach((p, i) => { const q = b.p[(i + 1) % b.p.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; a = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
  const c = Math.cos(a), s = Math.sin(a), [x, z] = b.p[0], u = b.p.map(p => (p[0] - x) * c + (p[1] - z) * s), v = b.p.map(p => (p[1] - z) * c - (p[0] - x) * s), U = [Math.min(...u), Math.max(...u)], V = [Math.min(...v), Math.max(...v)], half = (V[1] - V[0]) / 2;
  if (L > 13 || half > 5) return false; b.w = [[a * 1000, ...U.map(q => q * 10), ...V.map(q => q * 10), 26 + Math.min(half, 3) * 6.5, 26, 26, 50]]; return true;
}

export function lodges(at) {
  return {
    made(b) { return /Super|Gondola Stop|^Snowflake$|Coaster/.test(b.n ?? ''); },
    row(B, b, w, cx, cz, n, both) {
      const f = MAIN[b.n]; if (f) { f(B, w); return true; } const g = COLORADO.findIndex(q => !b.n && Math.hypot(q[0] - cx, q[1] - cz) < 14 && b.h > 7); if (g >= 0) { grandColorado(B, w, g); return true; }
      const h = Math.abs(Math.round(cx * 7 + cz * 13)), hut = !b.w?.length && shed(b); if (!b.w?.length) return false; const big = b.w.some(q => q[5] > 90 && q[2] - q[1] > 120), W = measured(b); let lo = 1e9; for (const [x, z] of b.p) lo = Math.min(lo, w.height(x, z));
      let S = { ...LOOKS[h % LOOKS.length], foot: big ? 3.1 : h % 3 ? .5 : 1.3, bay: big ? 4.4 : 3.9, plan: big ? ['wbw', 'wwb', 'bw', 'wbbw'][h % 4] : ['w', 'ws', 'W', 'wW'][h % 4], endPlan: big ? 'wbw' : 'ws', truss: big, ov: big ? 1 : .75, end: big ? .9 : .7, boards: h % 5 === 0 ? PANEL : LAP };
      if (/Beaver Run|Building 4/.test(b.n)) S = BEAVER; else if (cx > 5930 && cx < 6130 && cz > 2820 && cz < 3000 && b.h > 14) S = VILLAGE; else if (b.n === 'The Overlook') S = OVER; else if (hut) S = { ...HUT, low: BASE[h % 3], high: BASE[h % 3], truss: false, foot: .3, ov: .5, end: .5, bay: 3, plan: 'w', endPlan: 's' }; else if (/Hut|Patrol|Cabin/.test(b.n)) S = HUT; else if (Math.hypot(cx - 4340, cz - 2500) < 190) S = { ...HUT, low: BASE[h % 3], high: BASE[h % 3] }; else if (b.f > 110) { plain(B, w, S, W, lo - .6); return true; }
      const [near, far] = both(); lodge(near, w, S, W, lo + .35); plain(far, w, S, W, lo - .6); return true;
    },
  };
}

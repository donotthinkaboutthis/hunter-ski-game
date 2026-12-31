// Houses round the slopes of the mountains made with tools/hill. Their shapes come from the survey, or from the mapped outline where the laser never
// flew; what they wear comes from here. look: which set of colours, marks: [name, what is special about it], own: buildings drawn by the mountain itself.
import { MAT, lin } from './build.js';
import { look as dress, paint, lodge, measured, plain } from './chalet.js';

const { lap: LAP, panel: PANEL, bare: BARE, metal: METAL } = MAT, P = o => paint(dress(o)), PLASTER = 10;
const SETS = {
  // brown and grey boards on brown stone
  rockies: [{ low: '#74492f', high: '#4b3d35', trim: '#c8b491', wood: '#6e3a26' }, { low: '#8d7050', high: '#6c5039', trim: '#ddd0b4', wood: '#5b3b28' }, { low: '#666b57', high: '#857c63', trim: '#d8cfb6', wood: '#5a4030' }, { low: '#66372c', high: '#564438', trim: '#cbb893', wood: '#4a2c20' }, { low: '#6b6157', high: '#8a7c68', trim: '#d9d2c2', wood: '#54402f' }, { low: '#7f5c39', high: '#5a4430', trim: '#d6c39c', wood: '#6b4427' }, { low: '#55605f', high: '#76705f', trim: '#d5d0c0', wood: '#4d3a2c' }, { low: '#77583f', high: '#77583f', trim: '#e0d6bd', wood: '#4f3626' }],
  // darker boards and green roofs under tall firs
  sierra: [{ low: '#5f4632', high: '#47382c', trim: '#b9a888', wood: '#5b3a26', roof: '#3f4a41' }, { low: '#7a6148', high: '#5d4a38', trim: '#d2c6ab', wood: '#543a28', roof: '#4a443e' }, { low: '#5a5f54', high: '#6f6a58', trim: '#cfc8b2', wood: '#4c392b', roof: '#39423c' }, { low: '#6e3f2d', high: '#54392c', trim: '#c9b697', wood: '#4a2d20', roof: '#443d38' }, { low: '#6a6259', high: '#827666', trim: '#d6d0c2', wood: '#4f3d2e', roof: '#4b4640' }],
  // timber, stone and pale boards of the coast
  coast: [{ low: '#6d5a45', high: '#8d7a5d', trim: '#dcd3bd', wood: '#5a3d28', roof: '#4a4f4c' }, { low: '#5d6a63', high: '#7b8074', trim: '#dad5c6', wood: '#4f3a2a', roof: '#46504c' }, { low: '#8a6b4a', high: '#6d5138', trim: '#e0d3b6', wood: '#5d3d27', roof: '#4c443c' }, { low: '#a08f73', high: '#7d6b52', trim: '#e6decb', wood: '#5a4431', roof: '#3f5a52' }, { low: '#7a4a35', high: '#5c4436', trim: '#d0c0a0', wood: '#4b2f22', roof: '#4b4640' }],
  // painted boards of New England
  east: [{ low: '#8d8a80', high: '#8d8a80', trim: '#e9e6dd', wood: '#5b4a3c' }, { low: '#7c3b2f', high: '#7c3b2f', trim: '#e6dfd0', wood: '#4d3024' }, { low: '#c9c1ac', high: '#b9b09a', trim: '#f0ece1', wood: '#5f4c3c' }, { low: '#5f6b62', high: '#5f6b62', trim: '#e3dfd2', wood: '#4a3b30' }, { low: '#8a6d4e', high: '#7a5f43', trim: '#e2d8c2', wood: '#5a3e2a' }, { low: '#59616a', high: '#59616a', trim: '#e4e2dc', wood: '#46382d' }],
  // white plaster below, dark timber with balconies above, slabs of grey stone on the roof
  alps: [{ low: '#d9d3c6', high: '#4d3222', trim: '#e6dfd0', wood: '#3d271a', roof: '#6d6963' }, { low: '#cfc6b4', high: '#6a4529', trim: '#eee7d8', wood: '#50321f', roof: '#5f5b56' }, { low: '#e0dacd', high: '#3f2b1f', trim: '#e9e2d4', wood: '#332118', roof: '#74706a' }, { low: '#c4b9a5', high: '#7d5a38', trim: '#efe8da', wood: '#5b3c25', roof: '#5a5651' }, { low: '#ddd6c8', high: '#5a3b26', trim: '#e6dfd0', wood: '#472d1d', roof: '#67625c' }].map(q => ({ stone: '#a59f94', rail: q.wood, ...q })),
  // Niseko: grey and sand coloured panels and dark boards, few of them painted
  japan: [{ low: '#8f8a80', high: '#6b645b', trim: '#d6d1c6', wood: '#4a3a2e', roof: '#4a4c4f' }, { low: '#5a5048', high: '#453b34', trim: '#c9bfae', wood: '#3d2e24', roof: '#3f4144' }, { low: '#b3aa9a', high: '#8d8374', trim: '#e2ddd2', wood: '#5a4637', roof: '#53514e' }, { low: '#6f6a64', high: '#4f4a46', trim: '#cfcac0', wood: '#43352b', roof: '#44474b' }, { low: '#7b6248', high: '#54412f', trim: '#d8cdb8', wood: '#4a3425', roof: '#46433f' }, { low: '#a59d92', high: '#5b5148', trim: '#ded8cc', wood: '#463629', roof: '#4d4f52' }],
  // the Dolomites: plaster in white and cream up to the roof, honey coloured balconies
  ladin: [{ low: '#e2dccf', high: '#8a5f38', trim: '#efe9dc', wood: '#6f4a2b', roof: '#5a4a40' }, { low: '#ddd0b2', high: '#7a5230', trim: '#f0e8d6', wood: '#634026', roof: '#6b4a3a' }, { low: '#e8e3d8', high: '#e8e3d8', trim: '#d9cfbb', wood: '#7a5331', roof: '#54483f' }, { low: '#d6c39a', high: '#6d4a2d', trim: '#efe6d2', wood: '#5a3a24', roof: '#6a4537' }, { low: '#e0dbd0', high: '#a0754a', trim: '#f2ecdf', wood: '#7d5735', roof: '#4f463f' }].map(q => ({ stone: '#b7b0a2', rail: q.wood, ...q })),
};
const HUTS = ['#6b5040', '#5d4a3d', '#7a5c42'].map(lin);

// sheds and ticket huts are too small to be taken apart: one gable roof over the outline
export function shed(b) {
  let L = 0, a = 0; b.p.forEach((p, i) => { const q = b.p[(i + 1) % b.p.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; a = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
  const c = Math.cos(a), s = Math.sin(a), [x, z] = b.p[0], u = b.p.map(p => (p[0] - x) * c + (p[1] - z) * s), v = b.p.map(p => (p[1] - z) * c - (p[0] - x) * s), U = [Math.min(...u), Math.max(...u)], V = [Math.min(...v), Math.max(...v)], half = (V[1] - V[0]) / 2;
  if (L > 13 || half > 5) return false; b.w = [[a * 1000, ...U.map(q => q * 10), ...V.map(q => q * 10), 26 + Math.min(half, 3) * 6.5, 26, 26, 50]]; return true;
}

export const town = ({ look = 'rockies', marks = [], own = {}, made } = {}) => at => {
  const S0 = SETS[look].map(P), euro = look === 'alps' || look === 'ladin', M = marks.map(([n, o]) => [n, P(o), o]);
  return {
    made: b => !!b.n && !!made?.test(b.n),
    // the colour of a house that was not taken apart
    tone: (cx, cz, A) => { const h = Math.abs(Math.round(cx * 7 + cz * 13)), q = S0[h % S0.length]; return A < 55 ? HUTS[h % 3] : h % (euro ? 4 : 2) ? q.low : q.high; },
    row(B, b, w, cx, cz, n, both) {
      const f = own[b.n]; if (f) { f(B, w, b); return true; } const h = Math.abs(Math.round(cx * 7 + cz * 13)), hut = !b.w?.length && shed(b); if (!b.w?.length) return false;
      const big = b.w.some(q => q[5] > 90 && q[2] - q[1] > 120), W = measured(b); let lo = 1e9; for (const [x, z] of b.p) lo = Math.min(lo, w.height(x, z)); const m = M.find(q => q[0].test(b.n ?? ''));
      let S = euro ? { ...S0[h % S0.length], foot: .5, base: big && look === 'ladin' ? 2 : 1, bay: big ? 4 : 3.7, plan: big ? ['b', 'wb', 'bb', 'bwb'][h % 4] : ['wb', 'w', 'bw'][h % 3], endPlan: big ? 'bWb' : 'wb', truss: false, ov: 1.35, end: 1.5 }
        : { ...S0[h % S0.length], foot: big ? 3.1 : h % 3 ? .5 : 1.3, bay: big ? 4.4 : 3.9, plan: big ? ['wbw', 'wwb', 'bw', 'wbbw'][h % 4] : ['w', 'ws', 'W', 'wW'][h % 4], endPlan: big ? 'wbw' : 'ws', truss: big, ov: big ? 1 : .75, end: big ? .9 : .7, boards: h % 5 === 0 ? PANEL : LAP };
      if (m) S = { ...S, ...m[1], ...Object.fromEntries(Object.entries(m[2]).filter(([, v]) => typeof v !== 'string' || !v.startsWith('#'))) }; else if (hut) S = { ...S, low: HUTS[h % 3], high: HUTS[h % 3], truss: false, foot: .3, ov: .5, end: .5, bay: 3, plan: 'w', endPlan: 's' }; else if (b.f > 110 || !w.mine.some(q => Math.hypot(q[0] - cx, q[1] - cz) < 300)) { plain(B, w, S, W, lo - .6); return true; } // in full only where the runs of this mountain pass
      const [near, far] = both(); lodge(near, w, S, W, lo + .35); plain(far, w, S, W, lo - .6); return true;
    },
  };
};
export { LAP, PANEL, BARE, METAL, PLASTER };

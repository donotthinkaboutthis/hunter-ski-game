// The mountain: survey heights, trail and canopy masks, trees, lifts. Shared by the physics and the renderer.
// Game frame: x east, y up, z south, metres. The surveyed square has its north west corner at 0, 0. Its size and all that is
// special about one hill come from mountains/<name>/mountain.js.
import * as THREE from '../vendor/three.module.js';
import { M } from '../mountain.js';
import { Park } from './park.js';

export { M };
export const W = M.w, H = M.h, CELL = M.cell, NX = W / CELL, NZ = H / CELL, BELT = M.belt, FAR = M.far, MID = M.mid;
export const SUN = new THREE.Vector3(), sunTo = ([az, el]) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return SUN.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }; sunTo(M.sky.midday);

// PNG read by hand: some private browsers add noise to anything that comes back from a canvas, and noise in the heights is spikes in the snow
async function png(url) {
  const buf = await (await fetch(url)).arrayBuffer(); if (!('DecompressionStream' in window)) return pixels(url);
  const v = new DataView(buf), u = new Uint8Array(buf), part = []; let p = 8, w = 0, h = 0, ch = 0;
  while (p < u.length) { const n = v.getUint32(p), t = v.getUint32(p + 4); if (t === 0x49484452) { w = v.getUint32(p + 8); h = v.getUint32(p + 12); ch = [1, 0, 3, 0, 2, 0, 4][u[p + 17]]; } else if (t === 0x49444154) part.push(u.subarray(p + 8, p + 8 + n)); p += 12 + n; }
  const raw = new Uint8Array(await new Response(new Blob(part).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), L = w * ch, o = new Uint8Array(L * h);
  for (let j = 0, q = 0; j < h; j++) { // undo the row filters
    const f = raw[q++], a = j * L, b = a - L;
    if (f === 0) for (let i = 0; i < L; i++) o[a + i] = raw[q++];
    else if (f === 1) for (let i = 0; i < L; i++) o[a + i] = raw[q++] + (i >= ch ? o[a + i - ch] : 0);
    else if (f === 2) for (let i = 0; i < L; i++) o[a + i] = raw[q++] + (j ? o[b + i] : 0);
    else if (f === 3) for (let i = 0; i < L; i++) o[a + i] = raw[q++] + ((i >= ch ? o[a + i - ch] : 0) + (j ? o[b + i] : 0) >> 1);
    else for (let i = 0; i < L; i++) { const l = i >= ch ? o[a + i - ch] : 0, t = j ? o[b + i] : 0, c = i >= ch && j ? o[b + i - ch] : 0, e = l + t - c, A = Math.abs(e - l), B = Math.abs(e - t), C = Math.abs(e - c); o[a + i] = raw[q++] + (A <= B && A <= C ? l : B <= C ? t : c); }
  }
  if (ch !== 3) return { d: o, w, h, ch }; const d = new Uint8Array(w * h * 4); for (let i = 0, k = 0; i < d.length; i += 4) { d[i] = o[k++]; d[i + 1] = o[k++]; d[i + 2] = o[k++]; d[i + 3] = 255; } return { d, w, h, ch: 4 };
}
async function pixels(url) {
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  return { d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, ch: 4 };
}
// big mountains store what each cell adds to the plane through its three neighbours, high bytes above low ones
const plane = (p, lo, st) => { const { d, w } = p, h = p.h / 2, n = w * h, q = new Int32Array(n), o = new Float32Array(n); for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { const r = d[k] << 8 | d[n + k]; q[k] = (r & 1 ? -(r + 1 >> 1) : r >> 1) + (i ? q[k - 1] : 0) + (j ? q[k - w] - (i ? q[k - w - 1] : 0) : 0); o[k] = lo + q[k] * st; } return o; };
// four grey pictures in one: groomed snow, woods, bumps, and 255 less rock
const layers = async names => { const [a, b, c, e] = await Promise.all(names.map(n => pixels(M.data + n + '.webp'))), d = new Uint8Array(a.w * a.h * 4); for (let i = 0; i < d.length; i += 4) { d[i] = a.d[i]; d[i + 1] = b.d[i]; d[i + 2] = c.d[i]; d[i + 3] = 255 - e.d[i]; } return { d, w: a.w, h: a.h }; };
const unpack = (p, lo, st) => { if (M.packed) return plane(p, lo, st); const n = p.w * p.h, o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = lo + (p.d[i * 4] * 256 + p.d[i * 4 + 1]) * st; return o; };
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

export class World {
  async load(step) {
    const track = p => p.then(v => { step(); return v; });
    const [hp, mp, fp, rp, cp, tp, info] = await Promise.all([track(png(M.data + 'height.png')), track(M.packed ? layers(['groom', 'canopy', 'bumps', 'rock']) : png(M.data + 'mask.png')), ...['far_height.png', 'mid_height.png'].map(f => track(png(M.data + f))), track(pixels(M.data + 'cover.webp')), track(png(M.data + 'trees.png')), track(fetch(M.data + 'mountain.json').then(r => r.json()))]);
    this.h = unpack(hp, M.low, M.step); this.mask = mp.d; this.far = unpack(fp, 0, FAR.step); this.info = info; M.base ??= info.base; M.friends ??= info.friends; this.mine = M.runs.flatMap(q => q.path.flatMap(n => typeof n === 'string' ? info.trails.filter(t => t.n === n.split('#')[0]).flatMap(t => t.p.filter((_, i) => i % 5 === 0)) : n)); /* points along the runs */ if (M.packed) for (let j = 0, k = 0; j < rp.h; j++) for (let i = 0, a = 0; i < rp.w; i++, k++) rp.d[k] = a = a + rp.d[k] & 255; { const n = (M.parks ?? []).flatMap(p => p.lines); for (const t of info.trails) t.park = n.some(l => l.n === t.n && (!l.d || l.d === t.d)); }
    this.lanes();
    this.mid = rp.ch === 1 ? rp.d : rp.d.filter((_, i) => i % 4 === 0);
    // one sheet: tree cover at 10 m, then the tone of the woods at 20 m beside the cover of the outer square
    const R = MID.n, half = R / 2, cv = this.cover = new Uint8Array(R * R), tn = this.tone = new Uint8Array(half * half), fc = this.farCover = new Uint8Array(half * half); for (let i = 0; i < R * R; i++) cv[i] = cp.d[i * 4]; for (let j = 0; j < half; j++) for (let i = 0; i < half; i++) { const k = ((R + j) * R + i) * 4; tn[j * half + i] = cp.d[k]; fc[j * half + i] = cp.d[k + half * 4]; }
    // the surveyed trees, then a belt of others so that the woods do not stop at the edge of the survey
    const more = this.belt(), n0 = info.trees, n = this.nTree = n0 + more.length / 4, d = tp.d, T = this.tree = { x: new Float32Array(n), z: new Float32Array(n), y: new Float32Array(n), h: new Float32Array(n), k: new Uint8Array(n) };
    const at = i => d[((i / 3) | 0) * 4 + i % 3]; if (M.packed) this.unfold(tp, n0);
    for (let i = 0; i < n; i++) {
      if (i < n0 && M.packed) { T.y[i] = this.quick(T.x[i], T.z[i]); continue; } if (i < n0) { const o = i * 6; T.x[i] = (at(o) * 256 + at(o + 1)) / 20; T.z[i] = (at(o + 2) * 256 + at(o + 3)) / 20; T.h[i] = at(o + 4) / 6; T.k[i] = at(o + 5); }
      else { const o = (i - n0) * 4; T.x[i] = more[o]; T.z[i] = more[o + 1]; T.h[i] = more[o + 2]; T.k[i] = more[o + 3]; }
      T.y[i] = this.height(T.x[i], T.z[i]);
    }
    // the trees by squares of 8 m: where each square starts in one long list
    { const E = BELT + 16, nx = (W + 2 * E) / 8 + 2 | 0, nz = (H + 2 * E) / 8 + 2 | 0, at = new Uint32Array(nx * nz + 1), id = new Uint32Array(n), k = new Uint32Array(n); for (let i = 0; i < n; i++) at[(k[i] = (T.x[i] + E >> 3) + (T.z[i] + E >> 3) * nx) + 1]++; for (let i = 0; i < nx * nz; i++) at[i + 1] += at[i]; const o = at.slice(); for (let i = 0; i < n; i++) id[o[k[i]]++] = i; this.cells = { E, nx, nz, at, id }; }
    // no tree in a lift station, nor where its operator may have the hut
    for (const l of info.lifts) if (l.k !== 'magic_carpet') for (const [a, b] of [[l.p[0], l.p[1]], [l.p.at(-1), l.p.at(-2)]]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = (b[0] - a[0]) / L, v = (b[1] - a[1]) / L; this.trees(a[0] - 12, a[1] - 12, a[0] + 12, a[1] + 12, t => { const x = T.x[t] - a[0], z = T.z[t] - a[1], s = x * u + z * v, q = Math.abs(x * v - z * u); if (q < 9.4 && Math.abs(s) < 3 || q < 4.6 && s > -5 && s < 11) T.h[t] = .01; }); }
    this.posts = []; this.postAt = new Map(); // lift towers, guns and signs: x, z, radius
    this.fresh = 0; this.park = new Park(this);
    // the strips of trees between the runs are true to the survey now, so where a rail or a jump is only a guess, it wins
    if (M.polish) { const free = (x, z, dx, dz, a, b, r) => this.trees(Math.min(x + dx * a, x + dx * b) - r, Math.min(z + dz * a, z + dz * b) - r, Math.max(x + dx * a, x + dx * b) + r, Math.max(z + dz * a, z + dz * b) + r, t => { const u = T.x[t] - x, v = T.z[t] - z, s = u * dx + v * dz; if (s > a && s < b && Math.abs(u * dz - v * dx) < r) T.h[t] = .01; });
      for (const f of this.park.rails) free(f.p[0][0], f.p[0][2], f.dx, f.dz, -14, f.L + 12, 3.4); for (const f of this.park.jumps) free(f.x, f.z, f.dx, f.dz, -12, f.len + 4, f.w + 2.5); }
  }
  // the trees of a big mountain: how many stand in each square of 64 m, then for each its step south, its place east, and height with kind
  unfold(p, n) {
    const T = this.tree, S = 64, nx = (W / S | 0) + 1, nz = (H / S | 0) + 1; let o = 0; const take = n => { const a = p.d.subarray(o, o + n); o += Math.ceil(n / p.w) * p.w; return a; }, hi = take(nx * nz), lo = take(nx * nz), dz = take(n), x = take(n), hk = take(n);
    for (let t = 0, i = 0; t < nx * nz; t++) { const X = t % nx * S, Z = (t / nx | 0) * S; for (let k = hi[t] << 8 | lo[t], z = 0; k > 0; k--, i++) { z += dz[i]; T.x[i] = X + x[i] / 4; T.z[i] = Z + z / 4; T.h[i] = 1.5 + (hk[i] >> 2) * (M.tall ?? .5); T.k[i] = hk[i] & 3; } }
  }
  quick(x, z) { const u = clamp(x / CELL - .5, 0, NX - 1.001), v = clamp(z / CELL - .5, 0, NZ - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * NX + i, a = this.h; return lerp(lerp(a[k], a[k + 1], f), lerp(a[k + NX], a[k + NX + 1], f), g); }
  // every tree in the squares that touch a box
  trees(x0, z0, x1, z1, f) { const { E, nx, nz, at, id } = this.cells, a = Math.max(0, x0 + E >> 3), b = Math.min(nx - 1, x1 + E >> 3), c = Math.max(0, z0 + E >> 3), d = Math.min(nz - 1, z1 + E >> 3); for (let j = c; j <= d; j++) for (let k = at[j * nx + a], e = at[j * nx + b + 1]; k < e; k++) f(id[k]); }
  // 0 open snow, .5 bare hardwoods, 1 conifers, at 10 m; tone is below .1 where no trail can see the ground
  coverAt(x, z) { const i = clamp((x - MID.x0) / MID.r | 0, 0, MID.n - 1), j = clamp((z - MID.z0) / MID.r | 0, 0, MID.n - 1); const v = this.cover[j * MID.n + i] / 255; return M.rocky ? Math.max(0, v * 2 - 1) : v; }
  seen(x, z) { const i = clamp((x - MID.x0) / MID.r | 0, 0, MID.n - 1) >> 1, j = clamp((z - MID.z0) / MID.r | 0, 0, MID.n - 1) >> 1; return this.tone[j * MID.n / 2 + i] > 28; }
  belt() {
    const out = [], S = 6.4, E = BELT; let s = 77; const rnd = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296);
    for (let z = -E; z < H + E; z += S) for (let x = -E; x < W + E; x += S) {
      const px = x + rnd() * S, pz = z + rnd() * S, a = rnd(), b = rnd(), c = rnd(); if (px > -1 && px < W + 1 && pz > -1 && pz < H + 1) continue;
      const v = this.coverAt(px, pz) + (a - .5) * .12; if (v < .27 || !this.seen(px, pz)) continue; const [h, k] = M.grow(v, this.farH(px, pz), b, c); if (h) out.push(px, pz, h, k); }
    return out;
  }
  toneAt(x, z) { const i = clamp((x - MID.x0) / MID.r | 0, 0, MID.n - 1) >> 1, j = clamp((z - MID.z0) / MID.r | 0, 0, MID.n - 1) >> 1; return this.tone[j * MID.n / 2 + i] / 255; }
  dense(x, z) { return x > 0 && z > 0 && x < W && z < H ? this.sample(1, x, z) : smooth(.2, .4, this.coverAt(x, z)) * .85; }
  addPost(x, z, r, name) { const p = [x, z, r, name], k = (x >> 4) + (z >> 4) * 4096; this.posts.push(p); const a = this.postAt.get(k); if (a) a.push(p); else this.postAt.set(k, [p]); }
  near(x, z, r, f) { for (let j = z - r >> 4; j <= z + r >> 4; j++) for (let i = x - r >> 4; i <= x + r >> 4; i++) for (const p of this.postAt.get(i + j * 4096) ?? []) f(p); }
  // the part of a mogul trail without moguls: a lane down one side, and every few hundred metres a stretch without any, where the lane changes sides.
  // It changes the mask itself, so the picture, the skis and the other skiers all get the same.
  smoothWay(A) {
    const m = this.mask, D = this.lane, Q = this.across, I = this.laneId, of = new Map(); for (let k = 0; k < NX * NZ; k++) if (m[k * 4 + 2] && D[k] < 60) { const a = of.get(I[k]); if (a) a.push(k); else of.set(I[k], [k]); }
    // the side it takes (0: in turns), how far out, how wide, and if there are stretches without moguls
    const ways = [[0, 8.5, 4.2, 1], [1, 7, 4.2, 1], [-1, 7, 4.2, 1], [1, 9, 2.8, 0], [-1, 9, 2.8, 0], [1, 2, 3.2, 1], [1, 15, 4, 0], [-1, 15, 4, 0], [1, 1, 2, 0]];
    for (const [n, cells] of of) {
      const P = 230 + n * 37 % 90, left = ([to, out, wide, gaps], k) => {
        const s = A[k] + n * 61 % P, side = to || ((s / P | 0) + n & 1 ? 1 : -1), mid = side * (out + Math.min(2, out * .3) * Math.sin(A[k] * .045 + n)), half = wide + .24 * wide * Math.sin(A[k] * .031 + n * 2.);
        return smooth(half - 1.6, half + 2.2, Math.abs(Q[k] - mid)) * (gaps ? smooth(17, 27, Math.min(s % P, P - s % P) + 3 * Math.sin(Q[k] * .3 + n)) : 1);
      };
      // the first way that leaves between a quarter and a half of the trail smooth, or the one that comes closest
      let best = ways[0], miss = 9; for (const w of ways) { let a = 0, b = 0; for (const k of cells) { const v = m[k * 4 + 2]; if (v > 60) { a++; if (v * left(w, k) <= 60) b++; } } const e = a ? Math.max(0, Math.abs(b / a - .37) - .11) : 0; if (e < miss) { miss = e; best = w; } if (!e) break; }
      for (const k of cells) m[k * 4 + 2] *= left(best, k) * (.86 + .14 * Math.sin(A[k] * .07 + Q[k] * .05));
    }
  }
  // distance to the nearest trail line, which also tells the groomer which way to drive
  lanes() {
    const D = this.lane = new Float32Array(NX * NZ).fill(90), I = this.laneId = new Uint16Array(NX * NZ).fill(65535), C = this.comb = new Uint8Array(NX * NZ), Q = this.across = new Float32Array(NX * NZ).fill(90), A = new Float32Array(NX * NZ), R = Math.ceil((M.reach ?? 68) / CELL), c2 = CELL / 2;
    this.info.trails.forEach((t, id) => {
      let len = 0; // down the trail to here
      for (let s = 0; s + 1 < t.p.length; s++) {
        const [ax, az] = t.p[s], [bx, bz] = t.p[s + 1], ex = bx - ax, ez = bz - az, L = ex * ex + ez * ez || 1;
        const x0 = Math.max(0, (Math.min(ax, bx) / CELL | 0) - R), x1 = Math.min(NX - 1, (Math.max(ax, bx) / CELL | 0) + R), z0 = Math.max(0, (Math.min(az, bz) / CELL | 0) - R), z1 = Math.min(NZ - 1, (Math.max(az, bz) / CELL | 0) + R);
        for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
          const px = i * CELL + c2 - ax, pz = j * CELL + c2 - az, u = clamp((px * ex + pz * ez) / L, 0, 1), q = Math.hypot(px - ex * u, pz - ez * u), k = j * NX + i;
          if (q < D[k]) { D[k] = q; Q[k] = ex * pz < ez * px ? -q : q; I[k] = id; A[k] = len + u * Math.sqrt(L); C[k] = s === 0 && u === 0 || s + 2 === t.p.length && u === 1 ? 0 : 1; }
        }
        len += Math.sqrt(L);
      }
    });
    this.smoothWay(A);
    // across keeps the side of the line, so the ribs run straight over the middle. No ribs past the end of a trail or where two trails meet
    const G = new Uint8Array(NX * NZ); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i, g = Math.hypot(Q[k + 1] - Q[k - 1], Q[k + NX] - Q[k - NX]) / (2 * CELL); if (C[k] && D[k] < 40 && g > .82 && g < 1.15) G[k] = 1; } this.comb = G;
  }
  // uniform cubic B-spline over the survey grid: the same surface the vertex shader draws
  height(x, z) {
    const near = this.nearH(x, z), m = Math.min(x, z, W - x, H - z);
    if (m > 70) return near + this.mogul(x, z) + (this.park ? this.park.height(x, z) : 0);
    return lerp(this.farH(x, z), near, smooth(8, 70, m));
  }
  nearH(x, z) {
    const u = x / CELL - .5, v = z / CELL - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, h = this.h;
    const a0 = (1 - f) ** 3 / 6, a1 = (3 * f * f * f - 6 * f * f + 4) / 6, a3 = f * f * f / 6, a2 = 1 - a0 - a1 - a3;
    const b0 = (1 - g) ** 3 / 6, b1 = (3 * g * g * g - 6 * g * g + 4) / 6, b3 = g * g * g / 6, b2 = 1 - b0 - b1 - b3;
    const X = k => k < 0 ? 0 : k >= NX ? NX - 1 : k, Z = k => (k < 0 ? 0 : k >= NZ ? NZ - 1 : k) * NX, x0 = X(i - 1), x1 = X(i), x2 = X(i + 1), x3 = X(i + 2);
    const row = r => a0 * h[r + x0] + a1 * h[r + x1] + a2 * h[r + x2] + a3 * h[r + x3];
    return b0 * row(Z(j - 1)) + b1 * row(Z(j)) + b2 * row(Z(j + 1)) + b3 * row(Z(j + 2));
  }
  farH(x, z) {
    const u = clamp((x - FAR.x0) / FAR.size * FAR.n - .5, 0, FAR.n - 1.001), v = clamp((z - FAR.z0) / FAR.size * FAR.n - .5, 0, FAR.n - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, a = this.far, k = j * FAR.n + i;
    return lerp(lerp(a[k], a[k + 1], f), lerp(a[k + FAR.n], a[k + FAR.n + 1], f), g) + this.midR(x, z);
  }
  midR(x, z) { // what the 10 m survey adds to the coarse one
    const u = (x - MID.x0) / MID.r - .5, v = (z - MID.z0) / MID.r - .5, n = MID.n; if (u < 0 || v < 0 || u >= n - 1.1 || v >= n - 1.1) return 0; const i = u | 0, j = v | 0, f = u - i, g = v - j, a = this.mid, k = j * n + i;
    return (lerp(lerp(a[k], a[k + 1], f), lerp(a[k + n], a[k + n + 1], f), g) - 128) * MID.step;
  }
  sample(ch, x, z) {
    const u = clamp(x / CELL - .5, 0, NX - 1.001), v = clamp(z / CELL - .5, 0, NZ - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, m = this.mask, k = (j * NX + i) * 4 + ch;
    return lerp(lerp(m[k], m[k + 4], f), lerp(m[k + NX * 4], m[k + NX * 4 + 4], f), g) / 255;
  }
  // bumps on the steep ungroomed runs. Mirrored in GLSL as mogul().
  mogul(x, z) {
    const m = this.sample(2, x, z); if (m < .02) return 0;
    return m * mogulShape(x, z);
  }
  grad(x, z, e, o) { o.x = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e); o.z = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e); return o; }
  // loose, groomed: what the skis are standing on
  snow(x, z) { const g = this.sample(0, x, z) * (1 - .72 * this.fresh), m = this.sample(2, x, z); return { groom: g * (1 - m), mogul: m, loose: 1 - g * (1 - .35 * m) }; }
  trailAt(x, z) { const i = clamp(x / CELL | 0, 0, NX - 1), j = clamp(z / CELL | 0, 0, NZ - 1), k = j * NX + i; if (this.lane[k] < 32 && this.open(x, z) > .4) return this.info.trails[this.laneId[k]]; return this.bowl(x, z); }
  // open ground: groomed, or on a mountain with wild runs any snow without trees and rock
  open(x, z) { const g = this.sample(0, x, z); return M.rocky ? Math.max(g, 1 - 2.2 * this.sample(1, x, z) - 1.6 * (1 - this.sample(3, x, z))) : g; }
  bowl(x, z) { for (const b of this.info.bowls ?? []) { const [x0, z0, x1, z1] = b.box ??= [Math.min(...b.p.map(q => q[0])), Math.min(...b.p.map(q => q[1])), Math.max(...b.p.map(q => q[0])), Math.max(...b.p.map(q => q[1]))]; if (x < x0 || z < z0 || x > x1 || z > z1) continue; let c = false; for (let i = 0, j = b.p.length - 1; i < b.p.length; j = i++) { const [ax, az] = b.p[i], [bx, bz] = b.p[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } if (c) return b; } return null; }
  obstacles(x, z, r, out) {
    out.length = 0; const T = this.tree; this.trees(x - r, z - r, x + r, z + r, t => out.push([T.x[t], T.z[t], .10 + T.h[t] * .007, 'tree', t]));
    this.near(x, z, r, p => { if (Math.abs(p[0] - x) < r && Math.abs(p[1] - z) < r) out.push([p[0], p[1], p[2], p[3], p]); }); return out;
  }
}
// Each bump has its own height, and the spacing drifts, so that no two look alike. The same lines run in the shader (MOGUL): change both.
export function mogulShape(x, z) {
  const wx = x + 3.4 * Math.sin(z * .083 + x * .031) + 1.3 * Math.sin(z * .21) + .7 * Math.sin(x * .13 + z * .37), wz = z + 3.1 * Math.sin(x * .091 - z * .027 + 2.) + 1.1 * Math.sin(x * .17 + 1.) + .8 * Math.sin(z * .29 - x * .11);
  const a = wx * .80 + wz * .57, b = wz * .80 - wx * .57, s = Math.sin(a) * Math.sin(b);
  const r = .5 + .27 * Math.sin(a * .764 - b * .672) + .23 * Math.sin(a * .333 + b * .545 + 1.);
  return (.42 + 1.85 * r * r) * (.36 * s + .10 * Math.abs(s));
}
export const MOGUL = `float mogulShape(vec2 p){ float x=p.x,z=p.y; float wx=x+3.4*sin(z*.083+x*.031)+1.3*sin(z*.21)+.7*sin(x*.13+z*.37), wz=z+3.1*sin(x*.091-z*.027+2.)+1.1*sin(x*.17+1.)+.8*sin(z*.29-x*.11);
  float a=wx*.80+wz*.57, b=wz*.80-wx*.57, s=sin(a)*sin(b);
  float r=.5+.27*sin(a*.764-b*.672)+.23*sin(a*.333+b*.545+1.); return (.42+1.85*r*r)*(.36*s+.10*abs(s)); }`;
// ---------------------------------------------------------------- GPU copies
export function textures(world, renderer) {
  const tex = (d, w, h, fmt, type, o = {}) => { const t = new THREE.DataTexture(d, w, h, fmt, type); t.minFilter = o.min ?? THREE.NearestFilter; t.magFilter = o.mag ?? THREE.NearestFilter; t.generateMipmaps = !!o.mip; t.wrapS = t.wrapT = o.wrap ?? THREE.ClampToEdgeWrapping; t.anisotropy = o.ani ?? 1; t.needsUpdate = true; return t; };
  const LM = { min: THREE.LinearMipmapLinearFilter, mag: THREE.LinearFilter, mip: true, ani: Math.min(8, renderer.capabilities.getMaxAnisotropy()) };
  // the slope map must hold fine steps, so keep it as half floats
  const slopeHF = (h, w, n, c, k) => {
    const o = new Uint16Array(w * n * 4), g = (i, j) => h[clamp(j, 0, n - 1) * w + clamp(i, 0, w - 1)], F = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) {
      const q = (j * w + i) * 4, l = g(i - 1, j), r = g(i + 1, j), u = g(i, j - 1), d = g(i, j + 1);
      o[q] = F((r - l) / (2 * c)); o[q + 1] = F((d - u) / (2 * c)); o[q + 2] = F((g(i + k, j) + g(i - k, j) + g(i, j + k) + g(i, j - k) - 4 * g(i, j)) / (c * k)); o[q + 3] = F(1);
    } return o;
  };
  // distant hills: slope, tree cover and, filled in by hours.js, the shadow one hill throws on the next
  const hills = (h, n, c, cover) => {
    const o = new Uint8Array(n * n * 4), e = v => clamp(127.5 + v * 100, 0, 255), m = Math.round(Math.sqrt(cover.length)), g = m / n; // the outer cover has cells of its own size
    const at = (i, j) => { const u = clamp((i + .5) * g - .5, 0, m - 1.001), v = clamp((j + .5) * g - .5, 0, m - 1.001), x = u | 0, y = v | 0, k = y * m + x; return lerp(lerp(cover[k], cover[k + 1], u - x), lerp(cover[k + m], cover[k + m + 1], u - x), v - y); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, q = k * 4, a = i ? k - 1 : k, b = i < n - 1 ? k + 1 : k, u = j ? k - n : k, d = j < n - 1 ? k + n : k; o[q] = e((h[b] - h[a]) / (2 * c)); o[q + 1] = e((h[d] - h[u]) / (2 * c)); o[q + 2] = m === n ? cover[k] : at(i, j); o[q + 3] = 255; } return o; };
  const R = MID.n, mh = new Float32Array(R * R), h20 = world.h20 = new Float32Array(R * R / 4), tone = new Uint8Array(R * R / 2); for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) mh[j * R + i] = world.farH(MID.x0 + (i + .5) * MID.r, MID.z0 + (j + .5) * MID.r);
  for (let j = 0; j < R / 2; j++) for (let i = 0; i < R / 2; i++) { const k = (j * R + i) * 2; h20[j * R / 2 + i] = (mh[k] + mh[k + 1] + mh[k + R] + mh[k + R + 1]) / 4; }
  for (let i = 0; i < h20.length; i++) { tone[i * 2] = world.tone[i] < 50 ? 153 : world.tone[i]; tone[i * 2 + 1] = 255; }
  const laneHF = new Uint16Array(NX * NZ * 2); for (let i = 0; i < NX * NZ; i++) { laneHF[i * 2] = THREE.DataUtils.toHalfFloat(world.across[i]); laneHF[i * 2 + 1] = world.comb[i] ? 0x3c00 : 0; }
  const rgba = new Uint8Array(world.mask.buffer.slice(0));
  return {
    height: tex(world.h, NX, NZ, THREE.RedFormat, THREE.FloatType), farHeight: tex(world.far, FAR.n, FAR.n, THREE.RedFormat, THREE.FloatType), midHeight: tex(world.mid, R, R, THREE.RedFormat, THREE.UnsignedByteType),
    mid: tex(hills(mh, R, MID.r, world.cover), R, R, THREE.RGBAFormat, THREE.UnsignedByteType, LM), tone: tex(tone, R / 2, R / 2, THREE.RGFormat, THREE.UnsignedByteType, LM), farHills: tex(hills(world.far, FAR.n, FAR.size / FAR.n, world.farCover), FAR.n, FAR.n, THREE.RGBAFormat, THREE.UnsignedByteType, LM),
    slope: tex(slopeHF(world.h, NX, NZ, CELL, Math.round(8 / CELL)), NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType, LM),
    mask: tex(rgba, NX, NZ, THREE.RGBAFormat, THREE.UnsignedByteType, LM), lane: tex(laneHF, NX, NZ, THREE.RGFormat, THREE.HalfFloatType, { min: THREE.LinearFilter, mag: THREE.LinearFilter }),
    grain: tex(grain(512), 512, 512, THREE.RGBAFormat, THREE.UnsignedByteType, { ...LM, wrap: THREE.RepeatWrapping }),
  };
}
// tiling wind-worn snow: slope in rg, height in b, a second field in a
function grain(n) {
  let s = 1234567; const rnd = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296);
  const layer = f => { const v = new Float32Array(f * f); for (let i = 0; i < f * f; i++) v[i] = rnd() * 2 - 1; return (x, y) => { x *= f; y *= f; const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); const g = (p, q) => v[((q % f + f) % f) * f + (p % f + f) % f]; return lerp(lerp(g(i, j), g(i + 1, j), a), lerp(g(i, j + 1), g(i + 1, j + 1), a), b); }; };
  const A = [4, 8, 16, 32, 64, 128].map(layer), B = [6, 12, 24, 48].map(layer), h = new Float32Array(n * n), v = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n, w = .05 * A[0](x, y); let a = 0, k = .5; for (const l of A) { a += k * l(x + w, y + w * .5); k *= .56; } let b = 0; k = .55; for (const l of B) { b += k * l(x, y); k *= .55; } h[j * n + i] = a; v[j * n + i] = b; }
  const o = new Uint8Array(n * n * 4), g = (i, j) => h[((j + n) % n) * n + (i + n) % n];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = (j * n + i) * 4, K = 1100; o[q] = clamp(127.5 + (g(i + 1, j) - g(i - 1, j)) * K, 0, 255); o[q + 1] = clamp(127.5 + (g(i, j + 1) - g(i, j - 1)) * K, 0, 255); o[q + 2] = clamp(127.5 + h[j * n + i] * 130, 0, 255); o[q + 3] = clamp(127.5 + v[j * n + i] * 130, 0, 255); }
  return o;
}

// meshes travel as base64 text, because some hosts will not serve raw binary files
export const packed = async url => { const s = atob(await (await fetch(url)).text()), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };

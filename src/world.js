// The mountain: survey heights, trail and canopy masks, trees, lifts. Shared by the physics and the renderer.
// Game frame: x east, y up, z south, metres. The surveyed square is 3000 x 2400 m with its north west corner at 0, 0.
import * as THREE from '../vendor/three.module.js';

export const W = 3000, H = 2400, NX = 1500, NZ = 1200, CELL = 2;
export const FAR = { x0: 544000 - 562600, z0: 4674000 - 4692000, size: 40000, n: 1024 };
export const SUN = (() => { const a = 155 * Math.PI / 180, e = 29 * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); })();

async function pixels(url) {
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  return { d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
}
const unpack = (p, lo, st) => { const n = p.w * p.h, o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = lo + (p.d[i * 4] * 256 + p.d[i * 4 + 1]) * st; return o; };
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

export class World {
  async load(step) {
    const track = p => p.then(v => { step(); return v; });
    const [hp, mp, fp, tp, info] = await Promise.all([track(pixels('data/height.png')), track(pixels('data/mask.png')), track(pixels('data/far_height.png')), track(pixels('data/trees.png')), track(fetch('data/mountain.json').then(r => r.json()))]);
    this.h = unpack(hp, 400, .0125); this.mask = mp.d; this.far = unpack(fp, 0, .05); this.info = info;
    // trees, sorted into 100 m cells and into a fine hash for collisions
    const n = this.nTree = info.trees, d = tp.d, T = this.tree = { x: new Float32Array(n), z: new Float32Array(n), y: new Float32Array(n), h: new Float32Array(n), k: new Uint8Array(n) };
    const at = i => d[((i / 3) | 0) * 4 + i % 3];
    for (let i = 0; i < n; i++) {
      const o = i * 6; T.x[i] = (at(o) * 256 + at(o + 1)) / 20; T.z[i] = (at(o + 2) * 256 + at(o + 3)) / 20; T.h[i] = at(o + 4) / 6; T.k[i] = at(o + 5);
      T.y[i] = this.height(T.x[i], T.z[i]);
    }
    this.hash = new Map(); for (let i = 0; i < n; i++) { const k = (T.x[i] >> 3) + (T.z[i] >> 3) * 512; let a = this.hash.get(k); if (!a) this.hash.set(k, a = []); a.push(i); }
    this.posts = []; // lift towers, guns and signs: x, z, radius
    this.lanes();
  }
  addPost(x, z, r, name) { this.posts.push([x, z, r, name]); }
  // distance to the nearest trail line, which also tells the groomer which way to drive
  lanes() {
    const D = this.lane = new Float32Array(NX * NZ).fill(90), I = this.laneId = new Uint8Array(NX * NZ).fill(255), R = 34;
    this.info.trails.forEach((t, id) => {
      for (let s = 0; s + 1 < t.p.length; s++) {
        const [ax, az] = t.p[s], [bx, bz] = t.p[s + 1], ex = bx - ax, ez = bz - az, L = ex * ex + ez * ez || 1;
        const x0 = Math.max(0, (Math.min(ax, bx) >> 1) - R), x1 = Math.min(NX - 1, (Math.max(ax, bx) >> 1) + R), z0 = Math.max(0, (Math.min(az, bz) >> 1) - R), z1 = Math.min(NZ - 1, (Math.max(az, bz) >> 1) + R);
        for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
          const px = i * 2 + 1 - ax, pz = j * 2 + 1 - az, u = clamp((px * ex + pz * ez) / L, 0, 1), q = Math.hypot(px - ex * u, pz - ez * u), k = j * NX + i;
          if (q < D[k]) { D[k] = q; I[k] = id; }
        }
      }
    });
  }
  // uniform cubic B-spline over the 2 m grid: the same surface the vertex shader draws
  height(x, z) {
    const near = this.nearH(x, z), m = Math.min(x, z, W - x, H - z);
    if (m > 70) return near + this.mogul(x, z);
    return lerp(this.farH(x, z), near, smooth(8, 70, m));
  }
  nearH(x, z) {
    const u = x / 2 - .5, v = z / 2 - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, h = this.h;
    const a0 = (1 - f) ** 3 / 6, a1 = (3 * f * f * f - 6 * f * f + 4) / 6, a3 = f * f * f / 6, a2 = 1 - a0 - a1 - a3;
    const b0 = (1 - g) ** 3 / 6, b1 = (3 * g * g * g - 6 * g * g + 4) / 6, b3 = g * g * g / 6, b2 = 1 - b0 - b1 - b3;
    const X = k => k < 0 ? 0 : k >= NX ? NX - 1 : k, Z = k => (k < 0 ? 0 : k >= NZ ? NZ - 1 : k) * NX, x0 = X(i - 1), x1 = X(i), x2 = X(i + 1), x3 = X(i + 2);
    const row = r => a0 * h[r + x0] + a1 * h[r + x1] + a2 * h[r + x2] + a3 * h[r + x3];
    return b0 * row(Z(j - 1)) + b1 * row(Z(j)) + b2 * row(Z(j + 1)) + b3 * row(Z(j + 2));
  }
  farH(x, z) {
    const u = clamp((x - FAR.x0) / FAR.size * FAR.n - .5, 0, FAR.n - 1.001), v = clamp((z - FAR.z0) / FAR.size * FAR.n - .5, 0, FAR.n - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, a = this.far, k = j * FAR.n + i;
    return lerp(lerp(a[k], a[k + 1], f), lerp(a[k + FAR.n], a[k + FAR.n + 1], f), g);
  }
  sample(ch, x, z) {
    const u = clamp(x / 2 - .5, 0, NX - 1.001), v = clamp(z / 2 - .5, 0, NZ - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, m = this.mask, k = (j * NX + i) * 4 + ch;
    return lerp(lerp(m[k], m[k + 4], f), lerp(m[k + NX * 4], m[k + NX * 4 + 4], f), g) / 255;
  }
  // bumps on the steep ungroomed runs. Mirrored in GLSL as mogul().
  mogul(x, z) {
    const m = this.sample(2, x, z); if (m < .02) return 0;
    return m * mogulShape(x, z);
  }
  grad(x, z, e, o) { o.x = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e); o.z = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e); return o; }
  // loose, groomed: what the skis are standing on
  snow(x, z) { const g = this.sample(0, x, z), m = this.sample(2, x, z); return { groom: g * (1 - m), mogul: m, loose: 1 - g * (1 - .35 * m) }; }
  trailAt(x, z) { const i = clamp(x >> 1, 0, NX - 1), j = clamp(z >> 1, 0, NZ - 1), k = j * NX + i; return this.lane[k] < 32 && this.sample(0, x, z) > .4 ? this.info.trails[this.laneId[k]] : null; }
  obstacles(x, z, r, out) {
    out.length = 0; const a = (x - r) >> 3, b = (x + r) >> 3, c = (z - r) >> 3, d = (z + r) >> 3, T = this.tree;
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const l = this.hash.get(i + j * 512); if (l) for (const t of l) out.push([T.x[t], T.z[t], .10 + T.h[t] * .007, 'tree', t]); }
    for (const p of this.posts) if (Math.abs(p[0] - x) < r && Math.abs(p[1] - z) < r) out.push([p[0], p[1], p[2], p[3], p]);
    return out;
  }
}
export function mogulShape(x, z) {
  const wx = x + 1.3 * Math.sin(z * .21) + .7 * Math.sin(x * .13 + z * .37), wz = z + 1.1 * Math.sin(x * .17 + 1.) + .8 * Math.sin(z * .29 - x * .11);
  const s = Math.sin(wx * 1.02 + wz * .72) * Math.sin(wz * 1.02 - wx * .72);
  return .34 * s + .10 * Math.abs(s);
}
// ---------------------------------------------------------------- GPU copies
export function textures(world, renderer) {
  const tex = (d, w, h, fmt, type, o = {}) => { const t = new THREE.DataTexture(d, w, h, fmt, type); t.minFilter = o.min ?? THREE.NearestFilter; t.magFilter = o.mag ?? THREE.NearestFilter; t.generateMipmaps = !!o.mip; t.wrapS = t.wrapT = o.wrap ?? THREE.ClampToEdgeWrapping; t.anisotropy = o.ani ?? 1; t.needsUpdate = true; return t; };
  const LM = { min: THREE.LinearMipmapLinearFilter, mag: THREE.LinearFilter, mip: true, ani: Math.min(8, renderer.capabilities.getMaxAnisotropy()) };
  const slope = (h, w, n, c, k) => { // signed slope in two bytes plus curvature for soft occlusion
    const o = new Uint8Array(w * n * 4), g = (i, j) => h[clamp(j, 0, n - 1) * w + clamp(i, 0, w - 1)];
    for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) {
      const q = (j * w + i) * 4, a = (g(i + 1, j) - g(i - 1, j)) / (2 * c), b = (g(i, j + 1) - g(i, j - 1)) / (2 * c), cv = (g(i + k, j) + g(i - k, j) + g(i, j + k) + g(i, j - k) - 4 * g(i, j)) / (c * k);
      const enc = v => Math.sign(v) * Math.sqrt(Math.min(1, Math.abs(v) / 2.4));
      o[q] = 127.5 + 127.5 * enc(a); o[q + 1] = 127.5 + 127.5 * enc(b); o[q + 2] = clamp(128 - cv * 160, 0, 255); o[q + 3] = 255;
    } return o;
  };
  // the slope map must hold fine steps, so keep it as half floats
  const slopeHF = (h, w, n, c, k) => {
    const o = new Uint16Array(w * n * 4), g = (i, j) => h[clamp(j, 0, n - 1) * w + clamp(i, 0, w - 1)], F = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) {
      const q = (j * w + i) * 4, l = g(i - 1, j), r = g(i + 1, j), u = g(i, j - 1), d = g(i, j + 1);
      o[q] = F((r - l) / (2 * c)); o[q + 1] = F((d - u) / (2 * c)); o[q + 2] = F((g(i + k, j) + g(i - k, j) + g(i, j + k) + g(i, j - k) - 4 * g(i, j)) / (c * k)); o[q + 3] = F(1);
    } return o;
  };
  const laneHF = new Uint16Array(NX * NZ); for (let i = 0; i < laneHF.length; i++) laneHF[i] = THREE.DataUtils.toHalfFloat(world.lane[i]);
  const rgba = new Uint8Array(world.mask.buffer.slice(0));
  return {
    height: tex(world.h, NX, NZ, THREE.RedFormat, THREE.FloatType), farHeight: tex(world.far, FAR.n, FAR.n, THREE.RedFormat, THREE.FloatType),
    slope: tex(slopeHF(world.h, NX, NZ, 2, 4), NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType, LM), farSlope: tex(slopeHF(world.far, FAR.n, FAR.n, FAR.size / FAR.n, 2), FAR.n, FAR.n, THREE.RGBAFormat, THREE.HalfFloatType, LM),
    mask: tex(rgba, NX, NZ, THREE.RGBAFormat, THREE.UnsignedByteType, LM), lane: tex(laneHF, NX, NZ, THREE.RedFormat, THREE.HalfFloatType, { min: THREE.LinearFilter, mag: THREE.LinearFilter }),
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

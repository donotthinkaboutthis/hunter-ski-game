// Triangles with a colour and a material number, plus the small kit of walls, windows, roofs and rails that the lodges are made from.
import * as THREE from '../vendor/three.module.js';

export const lin = s => { const c = new THREE.Color(s); return [c.r, c.g, c.b]; };
export const SNOW = [.90, .93, .965], FREE = 99; // FREE: no eave above this wall
export const MAT = { plain: 0, house: 1, snow: 2, metal: 3, stone: 4, glass: 5, lap: 6, panel: 7, rail: 8, block: 9, bare: 10 };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], unit = n => { const l = Math.hypot(...n) || 1; return n.map(q => q / l); };
const UV0 = [[0, 0], [0, 0], [0, 0], [0, 0]], W0 = [FREE, 0, 0, 0];

const half = THREE.DataUtils.toHalfFloat, NONE = W0.map(half);

// The corners go straight into memory the way the graphics card reads them: a mountain with a town on it has millions, and as plain lists they
// would take several times the room and keep the browser busy tidying up
export class Builder {
  constructor(n = 192) { this.n = 0; this.P = new Float32Array(n * 3); this.N = new Int8Array(n * 4); this.C = new Uint16Array(n * 4); this.U = new Float32Array(n * 2); this.W = new Uint16Array(n * 4); this.ink = [0, 0, 0, 0]; }
  grow() { for (const k of 'PNCUW') { const a = new this[k].constructor(this[k].length * 2); a.set(this[k]); this[k] = a; } }
  dye(c, k) { const i = this.ink; i[0] = half(c[0]); i[1] = half(c[1]); i[2] = half(c[2]); i[3] = half(k); }
  corner(p, x, y, z, uv, w) {
    const i = this.n++; if (i * 2 >= this.U.length) this.grow(); const { P, N, C, U, W, ink } = this, a = i * 3, b = i * 4, c = i * 2; P[a] = p[0]; P[a + 1] = p[1]; P[a + 2] = p[2]; N[b] = Math.round(x * 127); N[b + 1] = Math.round(y * 127); N[b + 2] = Math.round(z * 127);
    C[b] = ink[0]; C[b + 1] = ink[1]; C[b + 2] = ink[2]; C[b + 3] = ink[3]; U[c] = uv[0]; U[c + 1] = uv[1]; if (w) for (let j = 0; j < 4; j++) W[b + j] = half(w[j]); else for (let j = 0; j < 4; j++) W[b + j] = NONE[j];
  }
  // w holds four numbers for each corner: for glass its width, height and panes, for everything else the distance below an eave
  tri(a, b, c, col, uv = UV0, k = 0, w = null, nn = null) { this.dye(col, k); this.face(a, b, c, uv[0], uv[1], uv[2], w && w[0], w && w[1], w && w[2], nn && nn[0], nn && nn[1], nn && nn[2]); }
  quad(a, b, c, d, col, uv = UV0, k = 0, w = null, nn = null) { this.dye(col, k); this.face(a, b, c, uv[0], uv[1], uv[2], w && w[0], w && w[1], w && w[2], nn && nn[0], nn && nn[1], nn && nn[2]); this.face(a, c, d, uv[0], uv[2], uv[3], w && w[0], w && w[2], w && w[3], nn && nn[0], nn && nn[2], nn && nn[3]); }
  face(a, b, c, ua, ub, uc, wa, wb, wc, na, nb, nc) {
    if (na) { this.corner(a, na[0], na[1], na[2], ua, wa); this.corner(b, nb[0], nb[1], nb[2], ub, wb); this.corner(c, nc[0], nc[1], nc[2], uc, wc); return; }
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l; this.corner(a, x, y, z, ua, wa); this.corner(b, x, y, z, ub, wb); this.corner(c, x, y, z, uc, wc);
  }
  box(m, x, y, z, hx, hy, hz, col, k = 0) { const P = (a, b, c) => { const v = new THREE.Vector3(x + a * hx, y + b * hy, z + c * hz).applyMatrix4(m); return [v.x, v.y, v.z]; }; for (const [a, b, c, d] of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]) this.quad(P(...a), P(...b), P(...c), P(...d), col, undefined, k); }
  tube(m, a, b, r1, r2, col, seg = 8, k = 0) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize(), x = new THREE.Vector3(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(), y = d.clone().cross(x), P = (o, r, t) => { const v = o.clone().addScaledVector(x, Math.cos(t) * r).addScaledVector(y, Math.sin(t) * r).applyMatrix4(m); return [v.x, v.y, v.z]; }; for (let i = 0; i < seg; i++) { const s = i / seg * 6.2832, t = (i + 1) / seg * 6.2832; this.quad(P(A, r1, s), P(A, r1, t), P(B, r2, t), P(B, r2, s), col, undefined, k); } }
  // a smooth solid of revolution round the z axis, moved into place by m: the outline is a list of [z, radius]
  lathe(m, pro, col, seg = 16, k = 0) {
    const nm = new THREE.Matrix3().getNormalMatrix(m), ring = pro.map(([z, r], i) => { const a = pro[Math.max(0, i - 1)], b = pro[Math.min(pro.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[0] - a[0]) / l, v = -(b[1] - a[1]) / l; return Array.from({ length: seg + 1 }, (_, j) => { const t = j / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), p = new THREE.Vector3(c * r, s * r, z).applyMatrix4(m), n = new THREE.Vector3(c * u, s * u, v).applyMatrix3(nm).normalize(); return [[p.x, p.y, p.z], [n.x, n.y, n.z]]; }); });
    for (let i = 0; i + 1 < ring.length; i++) for (let j = 0; j < seg; j++) { const a = ring[i][j], b = ring[i][j + 1], c = ring[i + 1][j + 1], d = ring[i + 1][j]; this.quad(a[0], b[0], c[0], d[0], col, undefined, k, null, [a[1], b[1], c[1], d[1]]); }
  }
  // an egg of any proportions
  egg(m, x, y, z, a, b, c, col, k = 0, seg = 14) { const q = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeScale(a, b, c)).premultiply(m), n = 9; this.lathe(q, Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI; return [-Math.cos(t), Math.max(.001, Math.sin(t))]; }), col, seg, k); }
  // done: hands the corners over and lets go of them
  geo() { const g = new THREE.BufferGeometry(), n = this.n, H = (a, k) => new THREE.Float16BufferAttribute(a.subarray(0, n * k), k); g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setAttribute('aN', new THREE.BufferAttribute(this.N.slice(0, n * 4), 4, true)); g.setAttribute('aC', H(this.C, 4)); g.setAttribute('uv', new THREE.BufferAttribute(this.U.slice(0, n * 2), 2)); g.setAttribute('aW', H(this.W, 4)); this.P = this.N = this.C = this.U = this.W = null; g.computeBoundingSphere(); return g; }
}

// A plan with its own axes: s runs along the building, t to the right of it (seen from above), y is height above the sea.
export class Plan {
  constructor(B, a, b) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); this.B = B; this.o = a; this.x = (b[0] - a[0]) / L; this.z = (b[1] - a[1]) / L; }
  P(s, t, y) { return [this.o[0] + s * this.x - t * this.z, y, this.o[1] + s * this.z + t * this.x]; }
  // a wall line walked with the outside on the right hand
  face(s0, t0, s1, t1) { const L = Math.hypot(s1 - s0, t1 - t0), ds = (s1 - s0) / L, dt = (t1 - t0) / L; return new Face(this, L, (x, y, o = 0) => this.P(s0 + ds * x - dt * o, t0 + dt * x + ds * o, y)); }
  // flat piece of roof or floor: corners as [s, t, y], th thick, with sn of snow on top
  slab(pts, th, col, sn = .24, k = 0) {
    const B = this.B, q = pts.map(p => this.P(...p)), n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))), up = n[1] < 0 ? n.map(v => -v) : n, lift = (p, h) => [p[0], p[1] + h, p[2]], N = q.length;
    for (let i = 1; i + 1 < N; i++) { const f = [q[0], q[i], q[i + 1]]; if (sn > 0) B.tri(...f.map(p => lift(p, sn)), SNOW, UV0, MAT.snow, null, [up, up, up]); else B.tri(...f, col, f.map(p => [p[0], p[2]]), k || MAT.bare, null, [up, up, up]); B.tri(...f.map(p => lift(p, -th)), col, UV0, MAT.bare, [[.3, 0, 0, 0], [.3, 0, 0, 0], [.3, 0, 0, 0]], [up, up, up].map(v => v.map(x => -x))); }
    for (let i = 0; i < N; i++) { const a = q[i], b = q[(i + 1) % N]; B.quad(lift(a, -th), lift(b, -th), b, a, col, UV0, MAT.bare); if (sn > 0) B.quad(a, b, lift(b, sn), lift(a, sn), SNOW, UV0, MAT.snow); }
  }
  // two slopes; along 's' or 't', a0..a1 is the ridge direction, b0..b1 the span, e the eave height at the wall line and r the ridge
  gable(ax, a0, a1, b0, b1, e, r, col, o = {}) {
    const ov = o.ov ?? .8, end = o.end ?? .7, m = o.m ?? (b0 + b1) / 2, Q = (a, b, y) => ax === 's' ? [a, b, y] : [b, a, y], k0 = (r - e) / (m - b0), k1 = (r - e) / (b1 - m), A0 = a0 - (o.e0 ?? end), A1 = a1 + (o.e1 ?? end);
    this.slab([Q(A0, b0 - ov, e - k0 * ov), Q(A1, b0 - ov, e - k0 * ov), Q(A1, m, r), Q(A0, m, r)], o.th ?? .32, col, o.sn); this.slab([Q(A0, b1 + ov, e - k1 * ov), Q(A1, b1 + ov, e - k1 * ov), Q(A1, m, r), Q(A0, m, r)], o.th ?? .32, col, o.sn);
  }
  box(s0, s1, t0, t1, y0, y1, col, k = 0) { this.face(s0, t1, s1, t1).panel(0, s1 - s0, y0, y1, col, k); this.face(s1, t0, s0, t0).panel(0, s1 - s0, y0, y1, col, k); this.face(s1, t1, s1, t0).panel(0, t1 - t0, y0, y1, col, k); this.face(s0, t0, s0, t1).panel(0, t1 - t0, y0, y1, col, k); this.B.quad(this.P(s0, t0, y1), this.P(s0, t1, y1), this.P(s1, t1, y1), this.P(s1, t0, y1), col, UV0, k === MAT.stone || k === MAT.block ? 0 : k); }
  post(s, t, y0, y1, r, col, k = MAT.bare) { this.box(s - r, s + r, t - r, t + r, y0, y1, col, k); }
  beam(a, b, r, col) { this.B.tube(new THREE.Matrix4(), this.P(...a), this.P(...b), r, r, col, 4, MAT.bare); }
}

export class Face {
  constructor(plan, L, at) { this.plan = plan; this.B = plan.B; this.L = L; this.at = at; }
  // y1 may be a pair of heights for a sloping top; eave is the height of the roof edge that shades the wall
  panel(x0, x1, y0, y1, col, k = MAT.lap, o = 0, eave = null) { const [h0, h1] = Array.isArray(y1) ? y1 : [y1, y1], [g0, g1] = Array.isArray(y0) ? y0 : [y0, y0], e = Array.isArray(eave) ? eave : [eave, eave], w = eave == null ? null : [[e[0] - g0, 0, 0, 0], [e[1] - g1, 0, 0, 0], [e[1] - h1, 0, 0, 0], [e[0] - h0, 0, 0, 0]]; this.B.quad(this.at(x0, g0, o), this.at(x1, g1, o), this.at(x1, h1, o), this.at(x0, h0, o), col, [[x0, g0], [x1, g1], [x1, h1], [x0, h0]], k, w); return this; }
  poly(pts, col, k = MAT.lap, o = 0) { const q = pts.map(p => this.at(p[0], p[1], o)); for (let i = 1; i + 1 < q.length; i++) this.B.tri(q[0], q[i], q[i + 1], col, [pts[0], pts[i], pts[i + 1]], k); return this; }
  // glazing with a frame all round and nx by ny panes; h may be a pair for a sloping head
  glass(x, y, w, h, nx, ny, col, o = .05) { const [h0, h1] = Array.isArray(h) ? h : [h, h]; this.B.quad(this.at(x, y, o), this.at(x + w, y, o), this.at(x + w, y + h1, o), this.at(x, y + h0, o), col, [[0, 0], [w, 0], [w, h1], [0, h0]], MAT.glass, [[w, h0, nx, ny], [w, h1, nx, ny], [w, h1, nx, ny], [w, h0, nx, ny]]); return this; }
  box(x0, x1, y0, y1, o0, o1, col, k = MAT.bare) {
    const A = this.at, B = this.B, u = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], d = o1 - o0; B.quad(A(x0, y0, o1), A(x1, y0, o1), A(x1, y1, o1), A(x0, y1, o1), col, u, k);
    B.quad(A(x0, y0, o0), A(x0, y0, o1), A(x0, y1, o1), A(x0, y1, o0), col, [[0, y0], [d, y0], [d, y1], [0, y1]], k); B.quad(A(x1, y0, o1), A(x1, y0, o0), A(x1, y1, o0), A(x1, y1, o1), col, [[0, y0], [d, y0], [d, y1], [0, y1]], k); const flat = k === MAT.stone || k === MAT.block ? 0 : k; B.quad(A(x0, y1, o1), A(x1, y1, o1), A(x1, y1, o0), A(x0, y1, o0), col, UV0, flat); B.quad(A(x0, y0, o0), A(x1, y0, o0), A(x1, y0, o1), A(x0, y0, o1), col, UV0, flat); return this;
  }
  rail(x0, x1, y, h, o, col) { const A = this.at, L = x1 - x0; this.B.quad(A(x0, y, o), A(x1, y, o), A(x1, y + h, o), A(x0, y + h, o), col, [[0, 0], [L, 0], [L, h], [0, h]], MAT.rail, [[h, 0, 0, 0], [h, 0, 0, 0], [h, 0, 0, 0], [h, 0, 0, 0]]); return this; }
  end(x, y, h, o0, o1, col) { const A = this.at, L = o1 - o0; this.B.quad(A(x, y, o0), A(x, y, o1), A(x, y + h, o1), A(x, y + h, o0), col, [[0, 0], [L, 0], [L, h], [0, h]], MAT.rail, [[h, 0, 0, 0], [h, 0, 0, 0], [h, 0, 0, 0], [h, 0, 0, 0]]); return this; }
  // hanging balcony with a slab, three rails and a snow cap
  balcony(x, w, y, d, col, o = 0) { this.box(x, x + w, y - .28, y, o, o + d, col); this.B.quad(this.at(x, y + .10, o + d), this.at(x + w, y + .10, o + d), this.at(x + w, y + .10, o), this.at(x, y + .10, o), SNOW, UV0, MAT.snow); this.rail(x, x + w, y, 1.08, o + d - .04, col); this.end(x + .03, y, 1.08, o, o + d, col); this.end(x + w - .03, y, 1.08, o, o + d, col); return this; }
}

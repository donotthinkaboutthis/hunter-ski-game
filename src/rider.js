// The figure: skis or a board planted on the snow, legs and arms solved from them. Every pose ends as twenty bone matrices.
import * as THREE from '../vendor/three.module.js';
import { packed, clamp, lerp, smooth } from './world.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
export const BONES = 20, KIND = { jacket: 0, pants: 1, gloves: 2, boots: 3, helmet: 4, goggles: 5, strap: 6, pack: 7, ski: 8, pole: 9, face: 10, board: 11, beanie: 12, bind: 13, packstraps: 14, bootsB: 15, jacketB: 0, pantsB: 1 };
let S = null; export const rig = () => S;
const wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };

export async function loadRiders() {
  const [meta, bin] = await Promise.all([fetch('assets/skier.json').then(r => r.json()), packed('assets/skier.txt')]);
  const joints = q => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, V(...v)])), J = { ski: joints(meta.joints), board: joints(meta.joints2) }, parts = {};
  for (const m of meta.parts) { let o = m.off; const take = (C, n) => { const a = new C(bin, o, n); o += (n * C.BYTES_PER_ELEMENT + 3) & ~3; return a; }; parts[m.name] = { nv: m.nv, p: take(Int16Array, m.nv * 3), n: take(Int8Array, m.nv * 3), o: take(Uint8Array, m.nv), i: take(Uint8Array, m.nv * 4), w: take(Uint8Array, m.nv * 4), f: take(Uint16Array, m.nt * 3) }; }
  const front = n => /foot/.test(n) ? V(0, 1, 0) : V(0, 0, 1), rest = {}; for (const k in J) rest[k] = meta.bones.map(([n, a, b]) => frame(new THREE.Matrix4(), J[k][a], V().subVectors(J[k][b], J[k][a]), front(n)).invert());
  parts.pole = pole(8); parts.pole1 = pole(4); S = { J, rest, bones: meta.bones, idx: Object.fromEntries(meta.bones.map((b, i) => [b[0], i])), geo: {} };
  for (const kind of ['ski', 'board']) for (const lod of [0, 1, 2]) S.geo[kind + lod] = merge(parts, kind, lod);
}
// one mesh per kind of rider and level of detail; the kind of cloth, metal or skin goes along with each vertex
function merge(parts, kind, lod) {
  const list = (kind === 'ski' ? ['jacket', 'pants', 'boots', 'ski', 'ski', 'pole', 'pole'] : ['jacketB', 'pantsB', 'bootsB', 'bind', 'board']).concat(['gloves', 'helmet', 'beanie', 'goggles', 'strap', 'face', 'pack', 'packstraps']), use = []; let sk = 16, po = 18;
  for (const n of list) { const q = n === 'pole' && lod === 2 ? null : parts[n + (lod ? n === 'pole' ? 1 : lod : '')] ?? null, bone = n === 'ski' || n === 'board' ? sk++ : n === 'pole' ? po++ : -1; if (q) use.push([q, KIND[n], bone]); }
  const nv = use.reduce((a, u) => a + u[0].nv, 0), nf = use.reduce((a, u) => a + u[0].f.length, 0), P = new Int16Array(nv * 4), N = new Int8Array(nv * 4), I = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4), F = new Uint16Array(nf); let v = 0, f = 0;
  for (const [q, k, bone] of use) { for (let i = 0; i < q.nv; i++) { const a = (v + i) * 4; for (let j = 0; j < 3; j++) { P[a + j] = q.p[i * 3 + j]; N[a + j] = q.n[i * 3 + j]; } P[a + 3] = k; N[a + 3] = q.o[i] >> 1; for (let j = 0; j < 4; j++) { I[a + j] = bone < 0 ? q.i[i * 4 + j] : j ? 0 : bone; W[a + j] = bone < 0 ? q.w[i * 4 + j] : j ? 0 : 255; } } for (let i = 0; i < q.f.length; i++) F[f + i] = q.f[i] + v; v += q.nv; f += q.f.length; }
  return { P, N, I, W, F };
}
function pole(seg) { // grip at the origin, tip 1.18 m down
  const p = [], n = [], o = [], f = [], rows = [[.014, .06, .1], [.017, .02, .1], [.016, -.08, .1], [.0095, -.09, .6], [.0075, -1.06, .6], [.008, -1.07, .1], [.045, -1.085, .1], [.045, -1.093, .1], [.006, -1.10, .1], [.002, -1.18, .5]].filter((_, i) => seg > 4 || i === 0 || i === 2 || i === 3 || i === 5 || i === 6 || i > 7); let last = -1;
  for (const [r, y, c] of rows) { const b = p.length / 3; for (let i = 0; i <= seg; i++) { const a = i / seg * 2 * PI; p.push(Math.cos(a) * r * 1e4, y * 1e4, Math.sin(a) * r * 1e4); n.push(Math.cos(a) * 127, 0, Math.sin(a) * 127); o.push(c * 255); } if (last >= 0) for (let i = 0; i < seg; i++) f.push(last + i, last + i + 1, b + i + 1, last + i, b + i + 1, b + i); last = b; }
  return { nv: p.length / 3, p, n, o, f };
}
const X = V(), Y = V(), Z = V();
export function frame(m, o, y, z) { Y.copy(y).normalize(); Z.copy(z).addScaledVector(Y, -z.dot(Y)).normalize(); X.crossVectors(Y, Z); return m.makeBasis(X, Y, Z).setPosition(o); }
function ik(a, c, l1, l2, pole, out) { const d = V().subVectors(c, a), M = (l1 + l2) * .997; let L = d.length(); if (L > M) { c.copy(a).addScaledVector(d, M / L); d.subVectors(c, a); L = M; } L = Math.max(L, Math.abs(l1 - l2) + .03); d.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return out.copy(a).addScaledVector(d, x).addScaledVector(p, h); }

export class Figure {
  constructor(kind = 'ski', goofy = false) { this.B = Array.from({ length: BONES }, () => new THREE.Matrix4()); this.hand = [V(), V()]; this.foot = [V(), V()]; this.head = V(); this.t = Math.random() * 100; this.wear(kind, goofy); }
  wear(kind, goofy) { this.kind = kind; this.goofy = goofy; this.ready = false; for (let i = 16; i < 20; i++) this.B[i].makeScale(0, 0, 0); }
  // r is a Ride or anything that looks like one; dt eases the arms
  pose(r, w, dt) { this.t += dt; this.kind === 'board' ? this.boarder(r, w, dt) : this.skier(r, w, dt); }
  bone(n, a, b, f) { frame(this.B[S.idx[n]], a, V().subVectors(b, a), f).multiply(S.rest[this.kind][S.idx[n]]); }
  // hips, chest and head from their axes, then the four limbs
  body(q) {
    const J = S.J[this.kind], { hip, pu, pf, cu, cf, ank, go, up } = q, pr = V().crossVectors(pf, pu).normalize(), cr = V().crossVectors(cf, cu), hj = [], kn = [], sh = [], el = [], wr = [], o = q.o, breathe = Math.sin(this.t * 1.7) * .006, legs = i => hip.clone().addScaledVector(pr, (i ? -1 : 1) * .095).addScaledVector(pu, -.03);
    for (let it = 0; it < 3; it++) for (let i = 0; i < 2; i++) { const d = ank[i].p.clone().sub(legs(i)), L = d.length(); if (L > .808) hip.addScaledVector(d, (L - .808) / L); if (L < .36) hip.addScaledVector(d, -(.36 - L) / L); }
    for (let i = 0; i < 2; i++) { hj.push(legs(i)); kn.push(ik(hj[i], ank[i].p, .411, .4055, q.knee(i), V())); }
    const m1 = hip.clone().addScaledVector(pu.clone().add(cu).normalize(), .19), chest = m1.clone().addScaledVector(cu, .20 + breathe), neck = chest.clone().addScaledVector(cu, .15);
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, a = chest.clone().addScaledVector(cr, s * .188).addScaledVector(cu, .080), h = q.reach(i, chest, cr); if (!this.ready) this.hand[i].copy(h).sub(o); else this.hand[i].lerp(h.clone().sub(o), 1 - Math.exp(-q.dt * 13)); const w2 = this.hand[i].clone().add(o);
      sh.push(a); el.push(ik(a, w2, .295, .27, cu.clone().multiplyScalar(-.8).addScaledVector(cf, -.35 + (q.elbow ?? 0)).addScaledVector(cr, s * .55), V())); wr.push(w2);
    }
    this.ready = true; const hd = neck.clone().addScaledVector(q.hu, .125).addScaledVector(q.gz, .03 + (q.crane ?? 0));
    this.bone('hips', hip, m1, pf); this.bone('spine', m1, chest, cf.clone().add(pf)); this.bone('chest', chest, neck, cf); frame(this.B[S.idx.head], hd, q.hu, q.gz).multiply(new THREE.Matrix4().makeTranslation(-J.head.x, -J.head.y, -J.head.z)); this.head.copy(hd);
    ['R', 'L'].forEach((k, i) => {
      this.bone('thigh' + k, hj[i], kn[i], ank[i].f.clone().add(pf)); this.bone('shin' + k, kn[i], ank[i].p, ank[i].f); const jt = J['an' + k]; this.B[S.idx['foot' + k]].makeBasis(ank[i].side, ank[i].u, ank[i].f).setPosition(ank[i].p).multiply(new THREE.Matrix4().makeTranslation(-jt.x, -jt.y, -jt.z));
      const d = V().subVectors(wr[i], el[i]).normalize(); this.bone('arm' + k, sh[i], el[i], cf.clone().addScaledVector(cu, .2)); this.bone('fore' + k, el[i], wr[i], cf.clone().addScaledVector(up, .3)); this.bone('hand' + k, wr[i], wr[i].clone().add(d), go.clone().addScaledVector(up, -.5)); q.hold?.(i, wr[i], d);
    });
    const r = q.r; if (Math.abs(r.flip) > .001 || r.tumble > 0) { const c = r.tumble > 0 ? o.clone().addScaledVector(up, .45) : hip, k = r.tumble > 0 ? 1 - r.tumble / 1.5 : 0, a = r.tumble > 0 ? 2 * PI * smooth(0, .75, k) : r.flip, m = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(new THREE.Matrix4().makeRotationAxis(q.gr, -a)).multiply(new THREE.Matrix4().makeRotationAxis(go, Math.sin(k * PI) * .8)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); for (const b of this.B) b.premultiply(m); }
  }
  // what the snow and the air ask of the body, shared by both kinds of rider
  feel(r) { const land = r.ground < 1.2 && !r.air ? r.land * (r.ground / .16) * Math.exp(1 - r.ground / .16) : 0; return { land, tuck: r.tuck * (r.air ? .4 : 1), air: r.air ? smooth(0, .18, r.airT) : 0, load: r.load, fl: r.flipN || Math.abs(r.flip) > .3 ? 1 : 0, idle: r.state === 'ready' ? 1 : smooth(1.6, .2, r.spd) * (r.air ? 0 : 1), grab: r.grab }; }
  skier(r, w, dt) {
    const t = this.t, up = V(0, 1, 0), n = V(...r.n), slip = r.air ? 0 : clamp(wrap(r.yaw - r.dir), -.6, .6) * .7, yaw = r.dir + slip + r.spin, brake = r.air ? 0 : r.brake * smooth(1, 7, r.spd), hockey = brake * 1.05 * (this.bs = Math.abs(r.steer) > .15 ? -Math.sign(r.steer) : this.bs || 1), sy = yaw + hockey;
    const fw = V(Math.sin(sy), 0, Math.cos(sy)); fw.addScaledVector(n, -fw.dot(n)).normalize(); const rt = V().crossVectors(fw, n).normalize(), go = V(Math.sin(yaw), 0, Math.cos(yaw)), gr = V().crossVectors(go, up), { land, tuck, air, load, fl, idle, grab } = this.feel(r);
    const lean = r.lean + brake * -.45 * Math.sign(hockey), e = clamp(r.edge + brake * -.55 * Math.sign(hockey), -1, 1) * .85, o = V(r.x, r.y - r.sink * (r.air ? 0 : 1), r.z), wide = .125 + .05 * Math.abs(lean) - .02 * r.snow.mogul + .03 * brake, ank = [];
    // skis: right then left; the inside ski leads a little, both roll on edge together and lie on the highest snow under them
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, p = o.clone().addScaledVector(rt, s * wide).addScaledVector(fw, lean * s * .10 + .02 * s); if (!r.air) { p.y -= .22; for (const k of [-.6, -.3, 0, .3, .64]) p.y = Math.max(p.y, w.height(p.x + fw.x * k, p.z + fw.z * k) - fw.y * k + .002 - Math.max(0, r.sink - .014) * .6); } else p.addScaledVector(n, .02 + .10 * grab + .12 * fl);
      const un = n.clone().applyAxisAngle(fw, e), f2 = fw.clone(); if (r.air) { f2.addScaledVector(n, -.10 + .16 * Math.exp(-r.airT * 5)); if (grab > 0) f2.applyAxisAngle(n, s * .32 * grab); f2.normalize(); } const side = V().crossVectors(un, f2).normalize(), u3 = V().crossVectors(f2, side).normalize();
      p.addScaledVector(u3, Math.abs(Math.sin(e)) * .035); this.foot[i].copy(p); this.B[16 + i].makeBasis(side, u3, f2).setPosition(p); ank.push({ p: p.clone().addScaledVector(u3, .118).addScaledVector(f2, -.03), u: u3, f: f2, side });
    }
    // hips ride inside the turn while the shoulders stay level and face down the hill
    const calm = 1 - smooth(6, 15, r.spd); // slow and easy means standing taller
    let h = .80 + .045 * calm - .15 * Math.abs(lean) - .17 * tuck - .16 * load - .20 * land + r.flex - .06 * brake + .06 * idle - .10 * grab * air - .24 * fl * air; h += .05 * Math.exp(-(r.pop ** 2) / .02); h = clamp(h, .44, .89); const ax = up.clone().multiplyScalar(.55).addScaledVector(n, .45).normalize().addScaledVector(gr, Math.tan(clamp(lean, -.95, .95) * .82)).normalize();
    const mid = this.foot[0].clone().add(this.foot[1]).multiplyScalar(.5), hip = mid.clone().addScaledVector(ax, h).addScaledVector(fw, (.025 * calm - .10) * (1 - idle) - .10 * tuck - .10 * land + .02), face = go.clone().addScaledVector(gr, lean * -.10).addScaledVector(fw, .45 * (1 - brake)).normalize();
    const fold = .42 - .08 * calm + .62 * tuck + .30 * land + .25 * load + .12 * Math.abs(lean) - .32 * idle + .35 * fl * air + .25 * grab * air, cu = up.clone().multiplyScalar(.75).addScaledVector(ax, .30).addScaledVector(gr, -lean * .18).normalize().addScaledVector(face, fold).normalize(), cf = face.clone().addScaledVector(up, -.12 - .1 * tuck); cf.addScaledVector(cu, -cf.dot(cu)).normalize();
    const pu = ax.clone().addScaledVector(cu, .6).normalize(), pf = cf.clone().multiplyScalar(.5).add(fw).normalize(); pf.addScaledVector(pu, -pf.dot(pu)).normalize();
    // hands forward and wide; the outside hand reaches, a pole plants as each turn starts
    const wob = Math.sin(t * 2.3) * .015 * smooth(2, 12, r.spd), plant = this.pl = (this.pl ?? 0) * Math.exp(-dt * 5) + (Math.sign(r.steer) !== this.ps && Math.abs(r.steer) > .25 && !r.air ? 1 : 0); if (Math.abs(r.steer) > .25) this.ps = Math.sign(r.steer);
    const reach = (i, chest, cr) => {
      const s = i ? -1 : 1, inside = clamp(lean * s, 0, 1), out = clamp(-lean * s, 0, 1), pp = clamp(plant, 0, 1) * (this.ps === s ? 1 : 0), q = chest.clone().addScaledVector(go, .38 + .06 * out).addScaledVector(gr, s * (.35 + .10 * inside + .16 * out)).addScaledVector(up, -.27 + .05 * inside + wob * s + .12 * land + r.flex * -.8); q.addScaledVector(go, .10 * pp).addScaledVector(up, .06 * pp);
      q.lerp(chest.clone().addScaledVector(cf, .38).addScaledVector(cr, s * .11).addScaledVector(cu, -.02), tuck * .95 * (1 - air)); q.lerp(chest.clone().addScaledVector(cr, s * .33).addScaledVector(go, .25).addScaledVector(up, -.35), idle);
      q.lerp(chest.clone().addScaledVector(gr, s * (.52 + .04 * Math.sin(t * 6))).addScaledVector(go, .22).addScaledVector(up, -.10), air * (r.big ? .85 : .4) * (1 - .7 * fl)); if (grab > 0 && i === 0) q.lerp(ank[0].p.clone().addScaledVector(ank[0].side, -.10).addScaledVector(ank[0].f, -.06).addScaledVector(up, .06), grab); if (r.tumble > 0) q.lerp(chest.clone().addScaledVector(cr, s * .45).addScaledVector(cu, .3 * Math.sin(t * 15 + i * 2)), .8); return q; };
    const hold = (i, wr, d) => { const s = i ? -1 : 1, pd = up.clone().multiplyScalar(-1).addScaledVector(go, -.55 - .35 * smooth(3, 14, r.spd) - .9 * tuck + .9 * clamp(plant, 0, 1) * (this.ps === s ? 1 : 0) + .5 * idle).addScaledVector(gr, s * .16).normalize(); frame(this.B[18 + i], wr.clone().addScaledVector(d, .085).addScaledVector(go, .04).addScaledVector(up, -.02), pd.multiplyScalar(-1), go); };
    this.body({ r, o, up, go, gr, ank, hip, pu, pf, cu, cf, reach, hold, dt, elbow: .2 * tuck, crane: .03 * tuck, knee: i => ank[i].f.clone().addScaledVector(rt, (i ? -1 : 1) * .10 + lean * .45), gz: go.clone().multiplyScalar(.9).addScaledVector(gr, r.steer * .45).addScaledVector(up, r.air ? -.35 : -.16).normalize(), hu: up.clone().multiplyScalar(.8).addScaledVector(cu, .35).addScaledVector(gr, lean * .15).normalize() });
  }
  // on foot, skis left at the rack
  stroll(r, u) {
    const up = V(0, 1, 0), go = V(Math.sin(r.dir), 0, Math.cos(r.dir)), gr = V().crossVectors(go, up), o = V(r.x, r.y, r.z), ank = [0, 1].map(i => { const s = i ? -1 : 1, f = go.clone().addScaledVector(gr, s * .28).normalize(); return { p: o.clone().addScaledVector(gr, s * .13).addScaledVector(go, i ? .07 * u : -.05 * u).addScaledVector(up, .108), u: up, f, side: V().crossVectors(up, f) }; }), k = u * 7 % 1;
    this.body({ r, o, up, go, gr, ank, hip: o.clone().addScaledVector(up, .925).addScaledVector(gr, (u - .5) * .07), pu: up.clone(), pf: go.clone(), cu: up.clone().addScaledVector(go, .05).normalize(), cf: go.clone().addScaledVector(gr, (k - .5) * .3).normalize(), dt: 1, knee: i => ank[i].f, gz: go.clone().addScaledVector(gr, (k - .5) * .7).addScaledVector(up, -.05).normalize(), hu: up,
      reach: (i, chest, cr) => { const s = i ? -1 : 1; return k < .4 ? chest.clone().addScaledVector(cr, s * .25).addScaledVector(go, .13).addScaledVector(up, -.46) : k < .7 && i === 0 ? chest.clone().addScaledVector(cr, .20).addScaledVector(go, .36).addScaledVector(up, -.10) : chest.clone().addScaledVector(cr, s * .23).addScaledVector(go, .20).addScaledVector(up, -.36); } });
  }
  // on a chair: the rope is the origin, +z is the way the lift goes
  seat(u) {
    const up = V(0, 1, 0), go = V(0, 0, 1), gr = V(-1, 0, 0), r = { flip: 0, tumble: 0 }, brd = this.kind === 'board', gf = this.goofy ? -1 : 1, ax = brd ? V(-gf * .55, -.10, .83).normalize() : go, tip = V(0, -.22 - .15 * u, .97).normalize();
    const ank = [0, 1].map(i => { const s = i ? -1 : 1, f = brd ? V(-gf * .80, -.18, -.55).normalize().multiplyScalar(-1).setX(-gf * .62).normalize() : tip.clone(), uu = up.clone().addScaledVector(f, -up.dot(f)).normalize(); return { p: V(-s * (brd ? .20 : .13), -3.40 + .03 * s * u, .50 + (brd ? -s * gf * .06 : .03 * s)), u: uu, f, side: V().crossVectors(uu, f).normalize(), s }; });
    if (brd) { const c = ank[0].p.clone().add(ank[1].p).multiplyScalar(.5), z = ank[1].p.clone().sub(ank[0].p).normalize(), y = ank[0].u, x = V().crossVectors(y, z).normalize(); z.crossVectors(x, y); this.B[16].makeBasis(x, y, z).setPosition(c.addScaledVector(y, -.127).addScaledVector(ank[0].f, .035)); } else for (const i of [0, 1]) this.B[16 + i].makeBasis(ank[i].side, ank[i].u, ank[i].f).setPosition(ank[i].p.clone().addScaledVector(ank[i].u, -.118).addScaledVector(ank[i].f, .03));
    const hold = brd ? null : (i, wr, d) => frame(this.B[18 + i], wr.clone().addScaledVector(d, .08), V(.04 * (i ? 1 : -1), .42, -.9).normalize(), up);
    this.body({ r, o: V(), up, go, gr, ank, hip: V(0, -2.86, .03), pu: V(0, 1, -.12).normalize(), pf: go, cu: V(0, 1, .06 - .16 * u).normalize(), cf: V((u - .5) * .3, 0, 1).normalize(), dt: 1, hold, knee: () => V(0, .5, 1), gz: V((u * 3 % 1 - .5) * 1.1, -.12, 1).normalize(), hu: up, reach: (i, chest) => chest.clone().add(V((i ? 1 : -1) * .15, -.40, .30)) });
  }
  boarder(r, w, dt) {
    // toes: +1 when they point right of travel, which is a regular rider or a goofy one riding switch
    const t = this.t, up = V(0, 1, 0), n = V(...r.n), ts = (this.goofy ? -1 : 1) * (r.sw ? -1 : 1), yaw = r.dir + (r.air ? 0 : clamp(wrap(r.yaw - r.dir), -.6, .6) * .7) + r.spin, { land, tuck, air, load, fl, idle, grab } = this.feel(r), brake = r.air ? 0 : r.brake * smooth(.8, 5, r.spd), sit = r.sit ?? 0;
    // a stop swings the board across the hill, heels down unless the rider is already on the toes; waiting riders stand the same way
    if (brake < .05) this.toe = r.steer * ts > .2 ? 1 : -1; const toe = idle > .5 ? -1 : this.toe, skid = Math.max(brake * 1.32, idle * 1.42), sy = yaw - toe * ts * skid, bank = Math.max(brake, idle * .35);
    const go = V(Math.sin(yaw), 0, Math.cos(yaw)), gr = V().crossVectors(go, up), fw = V(Math.sin(sy), 0, Math.cos(sy)), o = V(r.x, r.y - r.sink * (r.air ? 0 : 1), r.z), p = o.clone();
    if (!r.air) fw.y = (w.height(p.x + fw.x * .5, p.z + fw.z * .5) - w.height(p.x - fw.x * .5, p.z - fw.z * .5)) * 1; else fw.addScaledVector(n, -fw.dot(n)).addScaledVector(n, -.06 + .18 * Math.exp(-r.airT * 5)); fw.normalize();
    const e = clamp(r.edge * (1 - .8 * bank) + toe * ts * bank * .62, -1, 1) * .92, un = n.clone().applyAxisAngle(fw, e); let side = V().crossVectors(un, fw).normalize(), u = V().crossVectors(fw, side).normalize(); if (grab > 0) { fw.applyAxisAngle(u, .22 * grab * ts); side = V().crossVectors(u, fw).normalize(); }
    // the board rests on whatever part of the snow is highest under it, with the low edge cutting in
    if (!r.air) { p.y -= .3; for (const k of [-.52, 0, .52]) for (const s of [-.115, .115]) { const x = fw.x * k + side.x * s, z = fw.z * k + side.z * s; p.y = Math.max(p.y, w.height(p.x + x, p.z + z) - fw.y * k - side.y * s + .002 - Math.max(0, r.sink - .014) * .5 - .03 * Math.abs(Math.sin(e)) * (side.y * s < 0 ? 1 : 0)); } } else p.addScaledVector(n, Math.abs(Math.sin(e)) * .126 + .02 + .15 * grab + .12 * fl);
    const rt = side.clone().multiplyScalar(-1), T = rt.clone().multiplyScalar(ts), lead = ts > 0 ? 1 : 0; this.B[16].makeBasis(side, u, fw).setPosition(p);
    const ank = []; for (let i = 0; i < 2; i++) { const q = i === lead ? 1 : -1, a = (i === 1) === !this.goofy ? .27 : .14, f = T.clone().multiplyScalar(Math.cos(a)).addScaledVector(fw, q * Math.sin(a)); ank.push({ p: p.clone().addScaledVector(fw, q * .262).addScaledVector(T, -.035).addScaledVector(u, .127), u, f, side: V().crossVectors(u, f).normalize(), q }); this.foot[i].copy(p).addScaledVector(fw, q * .30).addScaledVector(rt, Math.sign(e) * .12 * Math.min(1, Math.abs(e) * 6)); }
    // toe side the hips come over the toes, heel side the rider sits back as if on a chair
    const lean = r.lean * (1 - .8 * bank), a = lean * ts, ht = Math.max(0, -a), tt = Math.max(0, a), Tf = V(T.x, 0, T.z).normalize(), Ff = V(fw.x, 0, fw.z).normalize();
    let h = .83 - .14 * Math.abs(lean) - .19 * tuck - .17 * load - .22 * land + r.flex - .10 * brake + .07 * idle - .34 * grab * air - .24 * fl * air; h += .06 * Math.exp(-(r.pop ** 2) / .02); h = clamp(h, lerp(.46, .40, grab * air), .92); const ax = up.clone().multiplyScalar(.6).addScaledVector(n, .4).normalize().addScaledVector(gr, Math.tan(clamp(lean, -.95, .95) * .80)).addScaledVector(Tf, toe * brake * .50).normalize();
    const hip = p.clone().addScaledVector(ax, h).addScaledVector(T, -.05 + .06 * tt - .13 * ht - .07 * tuck - .06 * load - .07 * land).addScaledVector(Ff, .03 * tuck), open = lerp(.62, .30, idle), cf0 = Tf.clone().multiplyScalar(.85).addScaledVector(Ff, open * (1 - .7 * brake)).normalize();
    const fold = .24 + .55 * tuck + .30 * land + .28 * load + .34 * ht + .05 * tt - .20 * idle + .22 * (toe < 0 ? brake : 0) + .32 * fl * air + .95 * grab * air, cu = up.clone().multiplyScalar(.8).addScaledVector(ax, .30).normalize().addScaledVector(cf0, fold).normalize(), cf = cf0.clone().addScaledVector(up, -.10); cf.addScaledVector(cu, -cf.dot(cu)).normalize();
    if (sit > 0) { hip.lerp(o.clone().addScaledVector(Tf, -.58).setY(w.height(o.x - Tf.x * .58, o.z - Tf.z * .58) + .13), sit); cu.lerp(up.clone().addScaledVector(Tf, -.05), sit).normalize(); cf.addScaledVector(cu, -cf.dot(cu)).normalize(); }
    const pu = ax.clone().addScaledVector(cu, .7 + 2 * sit).normalize(), pf = Tf.clone().multiplyScalar(.9).addScaledVector(Ff, .25 * (1 - sit)); pf.addScaledVector(pu, -pf.dot(pu)).normalize(); const wob = Math.sin(t * 2.1) * .02 * smooth(2, 12, r.spd);
    const reach = (i, chest, cr) => {
      const f = i === lead, s = i ? -1 : 1, q = chest.clone().addScaledVector(Ff, f ? .52 : -.47).addScaledVector(Tf, (f ? .14 : .11) - .18 * tt + .16 * ht).addScaledVector(up, (f ? -.31 : -.33) + .16 * tt + .10 * ht + wob * s + .14 * land); q.lerp(chest.clone().addScaledVector(Ff, f ? .30 : -.12).addScaledVector(Tf, .24).addScaledVector(up, f ? -.26 : -.36), tuck * (1 - air)); q.lerp(chest.clone().addScaledVector(cr, s * .30).addScaledVector(Tf, .17).addScaledVector(up, -.44), idle * (1 - sit));
      q.lerp(chest.clone().addScaledVector(Ff, (f ? .56 : -.56)).addScaledVector(Tf, .08).addScaledVector(up, (f ? 0 : .10) + .03 * Math.sin(t * 6 + i)), air * (r.big ? .9 : .4) * (1 - .7 * fl)); if (sit > 0) q.lerp(ank[i].p.clone().addScaledVector(up, .43).addScaledVector(Tf, -.13), sit);
      const g = { Indy: [0, .14, -.02], Melon: [1, -.14, .03], Nose: [1, .02, .66], Tail: [0, .02, -.66] }[r.grabN ?? 'Indy']; if (grab > 0 && f === !!g[0]) q.lerp(p.clone().addScaledVector(T, g[1]).addScaledVector(fw, g[2]).addScaledVector(u, .03), grab); if (r.tumble > 0) q.lerp(chest.clone().addScaledVector(cr, s * .45).addScaledVector(cu, .3 * Math.sin(t * 15 + i * 2)), .8); return q; };
    this.body({ r, o, up, go, gr, ank, hip, pu, pf, cu, cf, reach, dt, elbow: .1, knee: i => ank[i].f.clone().addScaledVector(fw, ank[i].q * .22).addScaledVector(up, .3 * sit), gz: go.clone().multiplyScalar(.95).addScaledVector(Tf, .30 + .3 * idle).addScaledVector(gr, r.steer * .35).addScaledVector(up, r.air ? -.30 : -.14).normalize(), hu: up.clone().multiplyScalar(.85).addScaledVector(cu, .30).addScaledVector(gr, lean * .12).normalize() });
  }
}

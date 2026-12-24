// Time of day and weather. Each hour has its own colours, clouds, snow and fog change them, and when the sun moves
// every shadow on the mountain is laid out again: hill on hill, the surveyed trees on the snow, and the lodges.
import * as THREE from '../vendor/three.module.js';
import { M, W, H, NX, NZ, CELL, MID, FAR, SUN, sunTo, clamp, lerp, smooth } from './world.js';
import { U, material, baseShadow } from './light.js';
import { ROW } from './forest.js';
import { Floods } from './props.js';

// sun; light from the ground and from the sky; light the snow throws back in shade and in sun, and from above; the blue of the air, mist,
// horizon, top of the sky, below the horizon, clouds. ev is how far the lens opens, sky how bright the hour is under cloud
const C = (sun, amb0, amb1, bnc0, bnc1, top, air, mist, sky0, sky1, low, cloud) => [sun, amb0, amb1, bnc0, bnc1, top, air, mist, sky0, sky1, low, cloud];
export const HOURS = {
  sunrise: { n: 'Sunrise', c: C([3.55, 2.02, .98], [.30, .30, .36], [.25, .33, .50], [.27, .32, .45], [1.02, .74, .53], [.22, .31, .52], [.46, .46, .60], [.66, .56, .60], [.82, .66, .62], [.075, .165, .42], [.66, .56, .60], [1.02, .68, .56]), ev: 1.30, sky: .44, tint: [1.06, .97, .95], mist: 1.9, glow: 1, night: 0, warm: .5 },
  midday: { n: 'Midday', c: C([4.05, 3.42, 2.70], [.42, .47, .56], [.385, .495, .700], [.42, .50, .66], [1.34, 1.24, 1.14], [.325, .475, .765], [.41, .58, .88], [.47, .60, .84], [.50, .70, .97], [.062, .185, .55], [.55, .68, .90], [.80, .90, 1.06]), ev: 1, sky: 1, tint: [.97, 1, 1.04], mist: 1, glow: 0, night: 0, warm: 0 },
  afternoon: { n: 'Afternoon', c: C([4.05, 3.05, 1.98], [.41, .43, .48], [.35, .44, .62], [.38, .45, .58], [1.30, 1.10, .90], [.30, .42, .66], [.44, .56, .78], [.56, .60, .74], [.60, .70, .88], [.066, .180, .50], [.60, .66, .80], [.94, .90, .92]), ev: 1.06, sky: .82, tint: [1, .99, 1], mist: 1.1, glow: .25, night: 0, warm: .15 },
  sunset: { n: 'Sunset', c: C([3.15, 1.38, .50], [.26, .24, .32], [.235, .275, .46], [.24, .27, .42], [.86, .54, .38], [.20, .26, .47], [.42, .37, .52], [.62, .44, .50], [.80, .52, .48], [.066, .125, .35], [.60, .45, .54], [1.08, .54, .42]), ev: 1.45, sky: .30, tint: [1.02, .96, 1.02], mist: 1.7, glow: 1.35, night: 0, warm: 1 },
  night: { n: 'Night', c: C([.150, .190, .265], [.016, .022, .038], [.019, .028, .052], [.020, .028, .048], [.052, .066, .092], [.016, .025, .047], [.013, .020, .038], [.020, .028, .046], [.024, .035, .062], [.0022, .0048, .0150], [.018, .026, .045], [.040, .050, .072]), ev: 2.9, sky: .035, tint: [.94, 1, 1.10], mist: 1.2, glow: 0, night: 1, warm: 3.2 },
};
// deck: how closed the clouds are, fog: what each metre of air hides, fall: snowflakes, fresh: new snow over the grooming
export const WEATHER = {
  clear: { n: 'Clear', deck: 0, fog: 0, fall: 0, wind: .12, fresh: 0 },
  cloudy: { n: 'Cloudy', deck: .90, fog: 7e-5, fall: 0, wind: .22, fresh: 0 },
  snow: { n: 'Snowing', deck: 1, fog: 1.15e-3, fall: .55, wind: .30, fresh: .55 },
  fog: { n: 'Fog', deck: .84, fog: 1.15e-2, fall: 0, wind: .06, fresh: .15 },
  storm: { n: 'Storm', deck: 1, fog: 8.2e-3, fall: 1, wind: 1, fresh: .9 },
};

// walk away from the sun line by line and carry the highest ray along. top0 gives the ray that comes in over the edge
function sweep(h, nx, nz, c, soft, top0, keep) {
  const swap = Math.abs(SUN.x) > Math.abs(SUN.z), n = swap ? nz : nx, m = swap ? nx : nz, main = swap ? SUN.x : SUN.z, a = Math.abs(main), sh = (swap ? SUN.z : SUN.x) / a, drop = SUN.y / a * c, lit = new Uint8Array(nx * nz), top = keep ? new Float32Array(nx * nz) : null;
  let up = new Float32Array(n), row = new Float32Array(n); const di = swap ? nx : 1, dj = swap ? 1 : nx, out = (i, j) => top0 ? swap ? top0(j, i) : top0(i, j) : -1e4, first = main > 0 ? m - 1 : 0, dir = main > 0 ? -1 : 1;
  for (let i = 0; i < n; i++) up[i] = out(i, first - dir);
  for (let q = 0; q < m; q++) { const j = first + dir * q; for (let i = 0; i < n; i++) { const p = i + sh, k = p | 0, s = (p < 0 || p > n - 1.001 ? top0 ? out(p, j - dir) : up[p < 0 ? 0 : n - 1] : up[k] + (up[k + 1] - up[k]) * (p - k)) - drop, o = i * di + j * dj, y = h[o]; lit[o] = 255 * smooth(soft[0], soft[1], y - s); row[i] = y > s ? y : s; if (top) top[o] = row[i]; } [up, row] = [row, up]; }
  return { lit, top };
}

export class Daylight {
  constructor(r, world, tex, forest, props) { Object.assign(this, { r, w: world, tex, f: forest, props, hour: null, sky: null, ev: 1, wind: .1, fall: 0 }); this.build(); }
  // the houses' shadows are polygons slid away from the sun, laid flat on the map
  build() {
    const p = []; for (const b of this.w.info.buildings) { const q = b.p, n = q.length, h = clamp(b.h, 3, 18); for (let i = 0; i < n; i++) { const [x, z] = q[i], [u, v] = q[(i + 1) % n]; p.push(x, z, 0, u, v, 0, u, v, h, x, z, 0, u, v, h, x, z, h); } for (const f of THREE.ShapeUtils.triangulateShape(q.map(e => new THREE.Vector2(...e)), [])) for (const i of f) p.push(...q[i], h); }
    const V = `vec2 clip(vec2 p){ return p/vec2(${W}.,${H}.)*2.-1.; } vec2 away(){ return -normalize(uSun.xz); } float tn(){ return uSun.y/length(uSun.xz); }\n`, flat = { depthTest: false, depthWrite: false, side: THREE.DoubleSide };
    const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.lit = new THREE.DataTexture(new Uint8Array(NX * NZ), NX, NZ, THREE.RedFormat, THREE.UnsignedByteType); this.lit.minFilter = this.lit.magFilter = THREE.LinearFilter;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    // a tree's shadow runs from its foot to where the light over its top meets the snow. Spruces are cones, bare hardwoods a thin veil high up
    const card = this.card = new THREE.InstancedBufferGeometry(); card.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); card.setIndex([0, 1, 2, 0, 2, 3]); const grid = M.sunGrid;
    const tree = material({ ...flat, uniforms: { uAt: { value: this.f.uAt }, uLook: { value: this.f.uLook } }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, vert: V + /* glsl */`in uint aI; uniform sampler2D uAt,uLook,uHeight; out vec2 q; flat out vec2 k;
      float gh(vec2 p){ return texelFetch(uHeight,clamp(ivec2(p/${CELL}.),ivec2(0),ivec2(${NX - 1},${NZ - 1})),0).r; }
      void main(){ int id=int(aI); ivec2 at=ivec2(id%${ROW},id/${ROW}); vec4 T=texelFetch(uAt,at,0); float leaf=texelFetch(uLook,at,0).x; vec2 u=away(); float e=tn(), t=T.w/e; for(int i=0;i<5;i++) t=mix(t,clamp((T.y+T.w-gh(T.xz+u*t))/e,.5,420.),.65);
        float R=leaf>.75?.20*T.w:${M.pine ?? 0 ? 'leaf>.3?.10*T.w+.5:' : ''}${M.cone ?? '.13*T.w+.35'}, w=max(R,.75*${grid.toFixed(2)}); q=vec2(position.x*w,position.y*1.03); k=vec2(R,leaf); gl_Position=vec4(clip(T.xz+u*q.y*t+vec2(-u.y,u.x)*q.x),0.,1.); }`,
      frag: /* glsl */`in vec2 q; flat in vec2 k; void main(){ float z=q.y, c=(z-.68)/.34, r=k.y>.75?k.x*sqrt(max(0.,1.-c*c)):${M.pine ? 'k.y>.3?max(k.x*pow(sat((1.-z)/.62),.7)*smoothstep(.36,.46,z),.14*step(z,.5)):' : ''}k.x*pow(sat((1.-z)/.90),.8)*smoothstep(.02,.10,z), x=abs(q.x), e=.5*${grid.toFixed(2)}; float s=smoothstep(r+e,r-e,x), l=2.*sqrt(max(0.,r*r-x*x))+.4*min(r,1.), od=(k.y>.75?.105:.46)*l/sqrt(1.-uSun.y*uSun.y)*s; outC=vec4(vec3(exp(-min(od,3.2))),1.); }` });
    const add = (geo, mat, order) => { const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; o.renderOrder = order; this.scene.add(o); return o; };
    add(quad, material({ ...flat, uniforms: { uLit: { value: this.lit } }, vert: 'out vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', frag: 'in vec2 u; uniform sampler2D uLit; void main(){ outC=vec4(texture(uLit,u).rrr,1.); }' }), 0); this.trees = add(card, tree, 1);
    add(g, material({ ...flat, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vert: V + 'void main(){ gl_Position=vec4(clip(position.xy+away()*min(position.z/tn(),90.)),0.,1.); }', frag: 'void main(){ outC=vec4(.12,.12,.12,1.); }' }), 2);
    this.rt = new THREE.WebGLRenderTarget(Math.round(W / grid), Math.round(H / grid), { depthBuffer: false, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8 }); U.uSunMap.value = this.rt.texture;
  }
  set(hour, sky) {
    if (!HOURS[hour]) hour = 'midday'; if (!WEATHER[sky]) sky = 'clear'; if (hour !== this.hour) this.shadows(hour); this.hour = hour; this.sky = sky;
    const h = HOURS[hour], w = WEATHER[sky], L = U.uL.value, d = w.deck, g = h.sky, grey = (k, q = 1) => h.tint.map((v, i) => v * k * g * [.985, 1, 1.025][i] ** q), over = [h.c[0].map(v => v * .045), grey(.62), grey(.86), grey(.60), grey(.74), grey(.84), grey(.72), grey(.74), grey(.88), grey(.72), grey(.86), grey(.88)];
    h.c.forEach((c, i) => L[i].set(...c.map((v, j) => lerp(i === 0 && M.sun ? v * M.sun[j] : v, over[i][j], d)))); L[12].set(...grey(.90, .6)); // fog
    const soft = lerp(1, 0, d); L[13].set(d, w.fog, h.mist * lerp(1, 1.5, d) * M.air); if (h.night && !this.floods) { const f = this.floods = new Floods(this.w, this.props.imat); U.uLamp.value = f.tex; this.props.group.add(f.group); } if (this.floods) this.floods.group.visible = !!h.night;
    L[14].set(soft, h.night, h.night ? .44 : 0); L[15].set(w.fresh, w.wind, M.air); L[16].set(h.glow * soft, h.warm + d * .25, 0);
    // under cloud the lens opens until the snow looks white again
    this.ev = lerp(h.ev, h.night ? h.ev * 1.15 : 1.14 * g ** -.74, d) * (M.ev ?? 1); this.wind = w.wind; this.fall = w.fall; this.fog = w.fog; this.night = h.night; this.w.fresh = w.fresh; this.reach = w.fog > 1e-3 ? 5.2 / w.fog : 1e9;
  }
  shadows(hour) {
    const { w, tex, r } = this, hi = (o, l) => { for (let i = 0; i < l.length; i++) o[i * this.st + this.ch] = l[i]; }; sunTo(M.sky[hour]); const n = MID.n / 2, c = MID.r * 2, mid = sweep(w.h20, n, n, c, [-16, 5], null, true), far = sweep(w.far, FAR.n, FAR.n, FAR.size / FAR.n, [-16, 5]);
    this.st = 2; this.ch = 1; hi(tex.tone.image.data, mid.lit); this.st = 4; this.ch = 3; hi(tex.farHills.image.data, far.lit); tex.tone.needsUpdate = tex.farHills.needsUpdate = true;
    const near = sweep(w.h, NX, NZ, CELL, [-3, 1], (i, j) => { const u = clamp(((i + .5) * CELL - MID.x0) / c - .5, 0, n - 1.001), v = clamp(((j + .5) * CELL - MID.z0) / c - .5, 0, n - 1.001), a = u | 0, b = v | 0, k = b * n + a, t = mid.top; return lerp(lerp(t[k], t[k + 1], u - a), lerp(t[k + n], t[k + n + 1], u - a), v - b) - 3; });
    this.lit.image.data.set(near.lit); this.lit.needsUpdate = true; const ids = this.f.inside(); this.card.setAttribute('aI', new THREE.InstancedBufferAttribute(ids, 1)); this.card.instanceCount = ids.length;
    const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.rt); r.setClearColor(0xffffff, 1); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(null); r.autoClear = ac; this.card.deleteAttribute('aI'); this.card.dispose();
    { const s = this.props.shadow, home = s.parent; this.props.cast.add(s); baseShadow(r, this.props.cast); if (home !== this.props.cast) home.add(s); }
  }
}

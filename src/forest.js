// The surveyed trees. Near ones are full branch models, the rest are photographs of those models lit by the real sun.
// Outside the survey the woods go on: single trees for the first 600 m, then whole stands on one card out to 6 km.
// Every card lives in one texture, so a frame draws each kind with a single call: only patches in view, the nearest first,
// so that whatever stands in front hides the rest before it costs anything.
import * as THREE from '../vendor/three.module.js';
import { material, U } from './light.js';
import { M, packed, W, H, MID, clamp, smooth } from './world.js';

const load = (url, srgb, mip = true) => new Promise((ok, no) => new THREE.TextureLoader().load(url, t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = mip; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; ok(t); }, undefined, no));
// INNER: on a big mountain single trees of the survey give way to stands from here on too
const NEAR = 62, FADE = 12, SIZE = 125, STANDS = 6200, SWAP = 560, INNER = M.inner ?? 0, WOODS = M.woods, ROWS = Math.max(...WOODS.map(k => k.row)) + 1;
const hand = M.polish ? H => `(${NEAR}.*clamp(${H}/18.,.5,1.))` : () => `${NEAR}.`; // small trees hand over to their cards sooner: they are many, and cost as much as the tall
export const ROW = 2048; // trees per line of the texture that holds them all
const TREELIT = /* glsl */`
vec3 treeLit(vec3 alb,vec3 N,vec3 P,vec3 rd,float hf,float shade,float leaf,float vis){
  float snow=smoothstep(.45,.75,dot(alb,vec3(.33))); float occ=mix(mix(1.,.38,shade),1.,smoothstep(.05,.85,hf));
  float lit=vis*mix(mix(1.,.22,shade),1.,smoothstep(.25,.95,hf)); float back=pow(max(dot(rd,uSun),0.),6.)*leaf;
  return sunShade(N,alb,rd,.35,snow*.8,0.,8.,.02)*lit+SUNC*alb*back*.8*lit+alb*snowAmb(N,.42+.3*lit)*occ*1.25+alb*lamps(P,N,hf*14.)*1.2${M.polish ? '+SUNC*alb*vec3(.86,.96,1.10)*(uFx*lit*(1.-leaf)*pow(max(dot(rd,uSun),0.),4.)*mix(.10,.55,snow)*(1.-max(dot(N,-rd),0.)*.6))' : ''}; }`; // and frost lets the low sun through

export class Forest {
  constructor(world) { this.w = world; this.group = new THREE.Group(); this.shadowGroup = new THREE.Group(); this.last = new THREE.Vector3(1e9, 0, 0); this.sets = []; this.chunks = []; this.n = 0; this.show = []; this.around = []; this.limit = 1e9; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sp = new THREE.Sphere(); }
  async load(step) {
    const tk = p => p.then(v => (step(), v));
    const [atlas, fc, fn, cc, cn, meta, bin] = await Promise.all([tk(load(M.trees + 'tree_atlas.webp', true)), tk(load(M.trees + 'forest_color.webp', true)), tk(load(M.trees + 'forest_normal.webp', false)), tk(load(M.trees + 'clump_color.webp', true)), tk(load(M.trees + 'clump_normal.webp', false)), fetch(M.trees + 'trees.json').then(r => r.json()), tk(packed(M.trees + 'trees.txt'))]);
    this.far(fc, fn); this.stands(cc, cn); this.pack(); this.near(atlas, meta, bin);
  }
  // cards that turn to face you, eight pictures to a row. o: rows, half width and pixel size of the atlas, distance at which the cards hand over
  card(fc, fn, o) {
    return material({ uniforms: { uC: { value: fc }, uNm: { value: fn }, uAt: { value: null }, uLook: { value: null }, uEye: { value: new THREE.Vector3() } }, alphaToCoverage: true, side: THREE.DoubleSide,
      vert: /* glsl */`in uint aI; uniform sampler2D uAt,uLook,uMid; uniform vec3 uEye; out vec2 vU; out vec3 vP,vR,vF; flat out vec4 vM; flat out float vT,vS; out float vHf;
      void main(){ int id=int(aI&0x1FFFFFu); ivec2 at=ivec2(id%${ROW},id/${ROW}); vec4 aT=texelFetch(uAt,at,0), aS=texelFetch(uLook,at,0); float grow=1.+float(aI>>21)*.001;
        vec3 b=aT.xyz; vec2 to=normalize(cameraPosition.xz-b.xz); vec3 r=vec3(to.y,0.,-to.x); float H=aT.w, seed=h21(b.xz);
        float tile=floor(seed*8.), flip=fract(seed*97.)<.5?-1.:1., row=floor(aS.x*${o.rows - 1}.+.5); float hv=position.y; vHf=hv;
        float wide=mix(1.12,1.,aS.x)*mix(${o.wide ?? '.92'},1.18,fract(seed*31.));
        // spruces turn a little towards you when seen from high above, so the crowns do not flatten
        vec3 P=b+r*position.x*${o.half}*H*grow*wide+vec3(0.,(hv*1.06-.02)*H,0.);
        float up=clamp((cameraPosition.y-P.y)/max(1.,distance(cameraPosition,b)),0.,.7); P.xz-=to*(hv-.35)*H*up*.35;
        float d=distance(uEye.xz,b.xz); vM=vec4(${o.leaf ?? 'aS.x'},${o.fade},aS.y,seed); vT=${o.gain ?? '1.'}*exp((aS.z-.6)*1.9); vS=aS.w*1.2;
        if(aS.w<.01){ vec2 sl=(textureLod(uMid,(b.xz-vec2(${MID.x0}.,${MID.z0}.))/${MID.n * MID.r}.,1.).xy-.5)*2.55; vS=clamp((.153+.55*max(0.,(uSun.y-sl.x*uSun.x-sl.y*uSun.z)/length(vec3(sl.x,1.,sl.y))))/.43,0.,1.2); } // beyond the survey only the lie of the land is known
        if(vM.y<=0.) P=vec3(0.,-1e5,0.);
        vP=P; vR=r*flip; vF=vec3(to.x,0.,to.y); vU=vec2((tile+.5+position.x*flip*.498)/8.,1.-(row+1.-hv*.998-.001)/${o.rows}.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
      frag: TREELIT + /* glsl */`in vec2 vU; in vec3 vP,vR,vF; flat in vec4 vM; flat in float vT,vS; in float vHf; uniform sampler2D uC,uNm;
      void main(){ vec4 c=texture(uC,vU); vec2 sz=vec2(${o.w}.,${o.h}.),dx=dFdx(vU)*sz,dy=dFdy(vU)*sz; float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
        float a=c.a*(1.+lod*mix(.22,${o.twig ?? '.13'},vM.x)); if(a<.12) discard; float w=max(fwidth(c.a),.0001);
        a=lod<1.?sat((a-.45)/max(w*1.5,.02)+.5):sat(a*1.25-.12); a*=vM.y; if(a<h21(gl_FragCoord.xy+vM.w)*.6) discard;
        vec3 q=texture(uNm,vU).xyz*2.-1.; vec3 N=normalize(vR*q.x+vec3(0.,1.,0.)*q.z-vF*q.y+vec3(0.,.05,0.));
        vec3 V=vP-cameraPosition; float t=length(V); vec3 rd=V/t; vec3 alb=c.rgb*vT*mix(vec3(1.),vec3(1.05,.98,.92),vM.w);${M.pale ? ' alb=mix(alb,mix(vec3(dot(alb,vec3(.36,.42,.22))),alb,.30)*vec3(1.42,1.43,1.45)+vec3(.022,.022,.023),vM.x*(1.-smoothstep(.30,.65,alb.g))); // birch' : ''}
        float bw=bakedWide(vP.xz), vis=smoothstep(.0,.10,bw+vHf*.12*smoothstep(.0,.04,bw)); // tops catch the sun, but not behind a mountain
        vis*=mix(vS,max(vS,.70),smoothstep(.70,1.,vHf)); // and where it only grazes the slope, each tree shades the next
        outC=vec4(air(treeLit(alb,N,vP,rd,vHf,vM.z${M.pale ? '*mix(1.,.30,vM.x)' : ''},vM.x,vis),cameraPosition,rd,t),sat(a)); }` });
  }
  // cards drawn with one material. reach: distance up to which every tree is shown; most: how far the rest may grow to fill in; from, to: where the kind is used
  set(mat, o) { const s = { mat, patches: [], n: 0, from: 0, to: 1e9, pad: 5, ...o }; this.sets.push(s); return s; }
  // at: x, y, z, height; look: kind, density, tone, how squarely the sun meets the slope
  patch(s, at, look) {
    const n = at.length / 4, box = new THREE.Box3(), v = new THREE.Vector3(); for (let k = 0; k < at.length; k += 4) { box.expandByPoint(v.set(at[k], at[k + 1], at[k + 2])); box.expandByPoint(v.set(at[k], at[k + 1] + at[k + 3], at[k + 2])); } box.expandByScalar(s.pad);
    const b = box.getBoundingSphere(new THREE.Sphere()); s.patches.push({ start: this.n, n, box, c: b.center, r: b.radius, d: 0 }); s.n += n; this.n += n; this.chunks.push([at, look]);
  }
  pack() {
    const h = Math.max(1, Math.ceil(this.n / ROW)), A = new Float32Array(ROW * h * 4), L = new Uint8Array(ROW * h * 4); let o = 0; for (const [at, look] of this.chunks) { A.set(at, o); L.set(look, o); o += at.length; } this.chunks = null;
    const tex = (d, type) => { const t = new THREE.DataTexture(d, ROW, h, THREE.RGBAFormat, type); t.needsUpdate = true; return t; }, uAt = tex(A, THREE.FloatType), uLook = tex(L, THREE.UnsignedByteType), pos = new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3), ix = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
    this.uAt = uAt; this.uLook = uLook; this.sets.forEach((s, i) => { s.mat.uniforms.uAt.value = uAt; s.mat.uniforms.uLook.value = uLook; const g = s.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pos); g.setIndex(ix); s.I = new THREE.InstancedBufferAttribute(new Uint32Array(s.n), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', s.I); s.mesh = new THREE.Mesh(g, s.mat); s.mesh.frustumCulled = false; s.mesh.renderOrder = 1 + i * .1; this.group.add(s.mesh); });
  }
  // the numbers of every surveyed tree, for the map of their shadows
  inside() { const o = new Uint32Array(this.near0.n); let k = 0; for (const p of this.near0.patches) for (let i = 0; i < p.n; i++) o[k++] = p.start + i; return o; }
  far(fc, fn) {
    const { w } = this, T = w.tree, cells = new Map(), out = (x, z) => x < 0 || z < 0 || x >= W || z >= H; let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < w.nTree; i++) { const x = T.x[i], z = T.z[i], k = out(x, z) ? 1e5 + ((x + 1000) / 280 | 0) + ((z + 1000) / 280 | 0) * 64 : (x / SIZE | 0) + (z / SIZE | 0) * 64; let a = cells.get(k); if (!a) cells.set(k, a = []); a.push(i); }
    const o = { rows: ROWS, half: '.265', leaf: M.leaf, w: 4096, h: 2048, fade: M.polish ? `smoothstep(${hand('H')}-${FADE}.,${hand('H')},d)` : `smoothstep(${NEAR - FADE}.,${NEAR}.,d)`, ...M.cards },
      near = this.near0 = this.set(this.card(fc, fn, INNER ? { ...o, fade: o.fade + `*(1.-smoothstep(${INNER + 40}.,${INNER + 160}.,d))` } : o), { reach: q => 420 + 480 * q, most: 2.6, to: INNER ? INNER + 160 : 1e9 }), belt = this.set(this.card(fc, fn, { ...o, fade: o.fade + `*(1.-smoothstep(${SWAP + 20}.,${SWAP + 90}.,d))` }), { reach: () => 900, most: 1, to: SWAP + 90 });
    for (const [key, a] of cells) {
      for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
      const t = new Float32Array(a.length * 4), s = new Uint8Array(a.length * 4); a.forEach((i, n) => { const x = T.x[i], z = T.z[i]; t.set([x, T.y[i], z, T.h[i]], n * 4); s.set([WOODS[T.k[i]].row / (ROWS - 1) * 255, w.dense(x, z) * 255, out(x, z) ? 255 * clamp(w.toneAt(x, z), .4, .8) : 153, out(x, z) ? 0 : 212], n * 4); });
      this.patch(key < 1e5 ? near : belt, t, s);
    }
  }
  stands(cc, cn) {
    const { w } = this, S = 20, C = 500; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, a = [], b = [];
    const set = this.set(this.card(cc, cn, { rows: 3, half: '1.06', w: 2048, h: 384, wide: '.62', gain: 'mix(1.25,2.0,aS.x)', twig: '.30', ...M.standCards, fade: `smoothstep(${SWAP}.,${SWAP + 70}.,d)*(1.-smoothstep(${STANDS - 900}.,${STANDS}.,d))` }), { reach: q => 1500 + 1500 * q, most: 2, from: SWAP, to: STANDS, pad: 20 });
    if (INNER) this.inner(this.set(this.card(cc, cn, { rows: 3, half: '1.06', w: 2048, h: 384, wide: '.62', twig: '.30', ...M.standCards, fade: `smoothstep(${INNER}.,${INNER + 120}.,d)*(1.-smoothstep(${STANDS - 900}.,${STANDS}.,d))` }), { reach: q => 2300 + 1500 * q, most: 2, from: INNER, to: STANDS, pad: 20 }), rnd);
    const x0 = Math.max(MID.x0 + 60, -STANDS), x1 = Math.min(MID.x0 + MID.n * MID.r - 60, W + STANDS), z0 = Math.max(MID.z0 + 60, -STANDS), z1 = Math.min(MID.z0 + MID.n * MID.r - 60, H + STANDS);
    for (let cz = z0; cz < z1; cz += C) for (let cx = x0; cx < x1; cx += C) {
      a.length = b.length = 0; const at = []; for (let z = cz; z < Math.min(z1, cz + C); z += S) for (let x = cx; x < Math.min(x1, cx + C); x += S) at.push(x, z);
      for (let i = at.length / 2 - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; for (const k of [0, 1]) [at[i * 2 + k], at[j * 2 + k]] = [at[j * 2 + k], at[i * 2 + k]]; }
      for (let i = 0; i < at.length; i += 2) {
        const x = at[i] + rnd() * S, z = at[i + 1] + rnd() * S, r = rnd(), o = Math.max(-x, x - W, -z, z - H); if (o < 4 || o > STANDS || !w.seen(x, z)) continue; const v = w.coverAt(x, z); if (v < .30 + .08 * r) continue;
        const y = w.farH(x, z), kind = M.stand ? M.stand(v, y, r) : v > .82 - .1 * r ? 0 : v > .60 - .08 * r ? 128 : 255; a.push(x, y - 1.2, z, (kind ? 18 : 16) * (kind ? .68 + .62 * rnd() : .80 + .42 * rnd()) * (1 - .36 * smooth(...M.line, y))); if (kind) a[a.length - 3] -= 4.5 * rnd(); b.push(kind, kind ? 110 : 200, 255 * clamp(w.toneAt(x, z) + .24 * (rnd() - .5), .30, .88), 0); }
      if (a.length) this.patch(set, new Float32Array(a), new Uint8Array(b));
    }
  }
  // the surveyed trees from afar: how many, how tall and what kind stand in each square of 20 m
  inner(set, rnd) {
    const { w } = this, T = w.tree, S = 20, C = 25, nx = Math.ceil(W / S), nz = Math.ceil(H / S), n = new Uint16Array(nx * nz), h = new Float32Array(nx * nz), k = new Uint16Array(nx * nz * 3); for (let i = 0; i < w.nTree; i++) { const x = T.x[i], z = T.z[i]; if (x < 0 || z < 0 || x >= W || z >= H) continue; const q = (z / S | 0) * nx + (x / S | 0); n[q]++; h[q] += T.h[i]; k[q * 3 + T.k[i]]++; }
    for (let cz = 0; cz < nz; cz += C) for (let cx = 0; cx < nx; cx += C) {
      const list = [], a = [], b = []; for (let j = cz; j < Math.min(nz, cz + C); j++) for (let i = cx; i < Math.min(nx, cx + C); i++) if (n[j * nx + i] > 1) list.push(j * nx + i); for (let i = list.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [list[i], list[j]] = [list[j], list[i]]; }
      for (const q of list) { if (n[q] < 7 && rnd() > n[q] / 7) continue; const x = (q % nx + rnd()) * S, z = ((q / nx | 0) + rnd()) * S, u = [0, 1, 2].map(i => k[q * 3 + i]), kind = u[2] > n[q] * .4 ? 255 : u[1] > u[0] ? 128 : 0; a.push(x, w.quick(clamp(x, 1, W - 1), clamp(z, 1, H - 1)) - 1.2, z, h[q] / n[q] * (1.10 + .35 * rnd()) * Math.min(1, .62 + n[q] / 26)); b.push(kind, 170 + 60 * rnd(), 153 + 40 * (rnd() - .5), 212); }
      if (a.length) this.patch(set, new Float32Array(a), new Uint8Array(b));
    }
  }
  near(atlas, meta, bin) {
    const vert = shadow => /* glsl */`in vec3 aN; in float aO; in vec4 aT; in vec4 aS; uniform float uGust; out vec2 vU; out vec3 vN,vP; out float vHf,vO; flat out vec4 vM;
      void main(){ float c=cos(aS.x*6.2832),s=sin(aS.x*6.2832); mat2 R=mat2(c,s,-s,c); vec3 p=position; float hf=p.y/aS.z; float k=aT.w/aS.z; p*=k; p.xz*=mix(.92,1.15,aS.w); p.xz=R*p.xz;
        float sway=sin(uTime*(1.3+1.1*uGust)+aS.x*40.+p.y*.3)*(.012+.030*uGust)*hf*hf*aT.w*.25+uGust*hf*hf*aT.w*.012; p.x+=sway; vP=p+aT.xyz; vN=aN; vN.xz=R*vN.xz; vHf=hf; vO=aO; vU=uv; float d=distance(uFocus.xz,aT.xz); vM=vec4(aS.y,1.-smoothstep(${M.polish ? hand('aT.w') + `-${FADE}.` : `${NEAR - FADE}.`},${hand('aT.w')},d),aS.w,0.);
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
    const mat = material({ uniforms: { uA: { value: atlas } }, side: THREE.DoubleSide, alphaToCoverage: true, vert: vert(false), frag: TREELIT + /* glsl */`in vec2 vU; in vec3 vN,vP; in float vHf,vO; flat in vec4 vM; uniform sampler2D uA;
      void main(){ if(1./gl_FragCoord.w<mix(1.4,6.,h21(gl_FragCoord.xy))) discard;  vec4 c=texture(uA,vU); vec2 dx=dFdx(vU)*2048.,dy=dFdy(vU)*2048.; float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); float a=c.a*(1.+lod*.22);
        a=lod<1.?sat((a-.42)/max(fwidth(c.a)*1.4,.02)+.5):sat(a*1.25-.12); a*=vM.y; if(a<h21(gl_FragCoord.xy)*.6||a<.05) discard;
        vec3 N=normalize(vN), V=vP-cameraPosition; float t=length(V); vec3 rd=V/t; vec3 alb=c.rgb*vO; bool bark=${M.bark ?? 'vU.y<.5'};${M.pale ? ` if(vM.x>.5){ alb=mix(alb,mix(vec3(dot(alb,vec3(.36,.42,.22))),alb,.30)*vec3(1.42,1.43,1.45)+vec3(.022,.022,.023),1.-smoothstep(.30,.65,alb.g)); if(bark){ float y=vP.y*7., a1=atan(vN.x,vN.z)*2.2, f=smoothstep(.72,.86,h21(floor(vec2(a1+h21(vec2(floor(y),3.))*4.,y))))*smoothstep(.0,.25,fract(y))*(1.-smoothstep(.45,.7,fract(y))); alb=mix(mix(alb,vec3(.47,.445,.41),.62),vec3(.075,.062,.052),f*.8/(1.+t*.05)); } }` : ''}
        if(bark){${M.polish ? ' vec2 q=vec2(atan(vN.x,vN.z)*3.,vP.y*2.2); float e=.04, b0=h21(floor(q*3.)), r0=sin(q.x*9.+2.5*sin(q.y*1.7)+b0*1.5); N=normalize(N+vec3(vN.z,0.,-vN.x)*cos(q.x*9.+2.5*sin(q.y*1.7))*.45*uFx/(1.+t*.12)); alb*=1.-.28*uFx*smoothstep(.2,.95,r0)/(1.+t*.08); /* furrows in the bark */' : ''} float sn=smoothstep(.42,.72,N.y)+smoothstep(.72,.95,dot(N,normalize(vec3(-.8,.2,-.5)))+.35*(c.r-.4))*.55*(1.-smoothstep(.0,.35,vHf)); alb=mix(alb,SNOWA,sat(sn)); }
        float vis=max(sunAt(vP+uSun*.35,.0015),.0); vis=mix(vis,1.,smoothstep(.55,1.,vHf)*.5);
        outC=vec4(air(treeLit(alb,N,vP,rd,vHf,vM.z${M.pale ? '*mix(1.,.30,vM.x)' : ''},vM.x,vis),cameraPosition,rd,t),sat(a)); }` });
    const sm = this.shadowMat = material({ uniforms: { uA: { value: atlas } }, side: THREE.DoubleSide, colorWrite: false, vert: vert(true), frag: `in vec2 vU; uniform sampler2D uA; void main(){ if(texture(uA,vU).a<.4) discard; outC=vec4(1.); }` });
    this.kinds = meta.map((m, k) => {
      let o = m.off; const pad = n => (n + 3) & ~3, take = (C, n) => { const a = new C(bin, o, n); o += pad(n * C.BYTES_PER_ELEMENT); return a; }, g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(take(Float32Array, m.nv * 3), 3)); g.setAttribute('aN', new THREE.BufferAttribute(take(Int8Array, m.nv * 3), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(take(Uint16Array, m.nv * 2), 2, true));
      const c = take(Uint8Array, m.nv), oc = new Float32Array(m.nv); for (let i = 0; i < m.nv; i++) oc[i] = c[i] / 200; g.setAttribute('aO', new THREE.BufferAttribute(oc, 1)); g.setIndex(new THREE.BufferAttribute(take(Uint16Array, m.nt * 3), 1));
      const draw = (m, to) => { const cap = 260, q = new THREE.InstancedBufferGeometry(), I = () => new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage), T = I(), S = I(), mesh = new THREE.Mesh(q, m); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(g.index); q.setAttribute('aT', T); q.setAttribute('aS', S); q.instanceCount = 0; mesh.frustumCulled = false; to.add(mesh); return { q, T, S, cap, mesh, n: 0 }; };
      return { H: m.h ?? WOODS.find(q => k >= q.from && k < q.from + 4).h, view: draw(mat, this.group), cast: draw(sm, this.shadowGroup) };
    });
  }
  // eye is the skier, light the camera that draws the shadows, q the quality level 0..1
  update(eye, cam, light, q) {
    const C = cam.position, fr = this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), show = this.show;
    for (const s of this.sets) {
      s.mat.uniforms.uEye.value.copy(eye); show.length = 0; const reach = s.reach(q), out = s.I.array; let k = 0;
      for (const p of s.patches) { const e = p.c.distanceTo(eye); if (e + p.r > s.from && e - p.r < s.to && e - p.r < this.limit && fr.intersectsBox(p.box)) { p.d = p.c.distanceTo(C); show.push(p); } } show.sort((a, b) => a.d - b.d);
      // far patches show a share of their trees, each grown a little to fill the gaps
      for (const p of show) { const d = p.d - p.r, f = d < reach ? 1 : Math.max(.10, (reach / d) ** 1.7), grow = Math.round((Math.min(s.most, f ** -.42) - 1) * 1000) << 21; for (let i = p.start, e = i + Math.ceil(p.n * f); i < e; i++) out[k++] = grow | i; }
      s.g.instanceCount = k; s.mesh.visible = k > 0; s.I.clearUpdateRanges(); s.I.addUpdateRange(0, k); s.I.needsUpdate = true;
    }
    this.close(eye, C, light);
  }
  // the trees within reach of the rider, looked up again every 3 m; each frame draws the ones in view and those whose shadows can reach the snow in front
  close(eye, C, light) {
    const T = this.w.tree, R = NEAR + 4, A = this.around;
    if (this.last.distanceToSquared(eye) > 9) {
      this.last.copy(eye); A.length = 0; this.w.trees(eye.x - R, eye.z - R, eye.x + R, eye.z + R, t => {
        const x = T.x[t], z = T.z[t]; if (Math.hypot(x - eye.x, z - eye.z) > (M.polish ? NEAR * clamp(T.h[t] / 18, .5, 1) + 4 : R)) return; const s = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; A.push({ x, y: T.y[t], z, h: T.h[t], turn: s * 7 % 1, leaf: WOODS[T.k[t]].leaf, dense: this.w.dense(x, z), kind: this.kinds[WOODS[T.k[t]].from + (s * 4 | 0)], d: 0 }); });
    }
    const L = light.matrixWorldInverse.elements, put = (o, t) => { if (o.n >= o.cap) return; const i = o.n++; o.T.setXYZW(i, t.x, t.y, t.z, t.h); o.S.setXYZW(i, t.turn, t.leaf, t.kind.H, t.dense); }, s = this.sp; for (const K of this.kinds) K.view.n = K.cast.n = 0;
    for (const t of A) t.d = Math.hypot(t.x - C.x, t.z - C.z); A.sort((a, b) => a.d - b.d);
    for (const t of A) { s.center.set(t.x, t.y + t.h * .5, t.z); s.radius = t.h * .62; if (this.fr.intersectsSphere(s)) put(t.kind.view, t); const c = s.center, r = s.radius + light.right; if (Math.abs(L[0] * c.x + L[4] * c.y + L[8] * c.z + L[12]) < r && Math.abs(L[1] * c.x + L[5] * c.y + L[9] * c.z + L[13]) < r) put(t.kind.cast, t); }
    for (const K of this.kinds) for (const o of [K.view, K.cast]) { o.q.instanceCount = o.n; o.mesh.visible = o.n > 0; if (!o.n) continue; for (const a of [o.T, o.S]) { a.clearUpdateRanges(); a.addUpdateRange(0, o.n * 4); a.needsUpdate = true; } }
  }
}

// 144,000 surveyed trees. Near ones are full branch models, the rest are photographs of those models lit by the real sun.
// Outside the survey the woods go on: single trees for the first 600 m, then whole stands on one card out to 6 km.
import * as THREE from '../vendor/three.module.js';
import { material, U } from './light.js';
import { packed, SUN, W, H, BELT, MID, clamp, smooth } from './world.js';

const load = (url, srgb, mip = true) => new Promise((ok, no) => new THREE.TextureLoader().load(url, t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = mip; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; ok(t); }, undefined, no));
const NEAR = 62, FADE = 12, SIZE = 125, STANDS = 6200, SWAP = 560;
const TREELIT = /* glsl */`
vec3 treeLit(vec3 alb,vec3 N,vec3 P,vec3 rd,float hf,float shade,float leaf,float vis){
  float snow=smoothstep(.45,.75,dot(alb,vec3(.33))); float occ=mix(mix(1.,.38,shade),1.,smoothstep(.05,.85,hf));
  float lit=vis*mix(mix(1.,.22,shade),1.,smoothstep(.25,.95,hf)); float back=pow(max(dot(rd,uSun),0.),6.)*leaf;
  return sunShade(N,alb,rd,.35,snow*.8,0.,8.,.02)*lit+SUNC*alb*back*.8*lit+alb*snowAmb(N,.42+.3*lit)*occ*1.25; }`;

export class Forest {
  constructor(world) { this.w = world; this.group = new THREE.Group(); this.shadowGroup = new THREE.Group(); this.last = new THREE.Vector3(1e9, 0, 0); }
  async load(step) {
    const tk = p => p.then(v => (step(), v));
    const [atlas, fc, fn, cc, cn, meta, bin] = await Promise.all([tk(load('assets/tree_atlas.webp', true)), tk(load('assets/forest_color.webp', true)), tk(load('assets/forest_normal.webp', false)), tk(load('assets/clump_color.webp', true)), tk(load('assets/clump_normal.webp', false)), fetch('assets/trees.json').then(r => r.json()), tk(packed('assets/trees.txt'))]);
    this.cells = []; this.far(fc, fn); this.stands(cc, cn); this.near(atlas, meta, bin);
  }
  // cards that turn to face you, eight pictures to a row. o: rows, half width and pixel size of the atlas, distance at which the cards hand over
  card(fc, fn, o) {
    return material({ uniforms: { uC: { value: fc }, uNm: { value: fn }, uGrow: { value: 1 }, uEye: { value: new THREE.Vector3() } }, alphaToCoverage: true, side: THREE.DoubleSide,
      vert: /* glsl */`in vec4 aT,aS; uniform float uGrow; uniform vec3 uEye; out vec2 vU; out vec3 vP,vR,vF; flat out vec4 vM; flat out float vT,vS; out float vHf;
      void main(){ vec3 b=aT.xyz; vec2 to=normalize(cameraPosition.xz-b.xz); vec3 r=vec3(to.y,0.,-to.x); float H=aT.w, seed=h21(b.xz);
        float tile=floor(seed*8.), flip=fract(seed*97.)<.5?-1.:1., row=aS.x*${o.rows - 1}.; float hv=position.y; vHf=hv;
        float wide=mix(1.12,1.,aS.x)*mix(${o.wide ?? '.92'},1.18,fract(seed*31.));
        // spruces turn a little towards you when seen from high above, so the crowns do not flatten
        vec3 P=b+r*position.x*${o.half}*H*uGrow*wide+vec3(0.,(hv*1.06-.02)*H,0.);
        float up=clamp((cameraPosition.y-P.y)/max(1.,distance(cameraPosition,b)),0.,.7); P.xz-=to*(hv-.35)*H*up*.35;
        float d=distance(uEye.xz,b.xz); vM=vec4(aS.x,${o.fade},aS.y,seed); vT=${o.gain ?? '1.'}*exp((aS.z-.6)*1.9); vS=aS.w*1.2;
        if(vM.y<=0.) P=vec3(0.,-1e5,0.);
        vP=P; vR=r*flip; vF=vec3(to.x,0.,to.y); vU=vec2((tile+.5+position.x*flip*.498)/8.,1.-(row+1.-hv*.998-.001)/${o.rows}.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
      frag: TREELIT + /* glsl */`in vec2 vU; in vec3 vP,vR,vF; flat in vec4 vM; flat in float vT,vS; in float vHf; uniform sampler2D uC,uNm;
      void main(){ vec4 c=texture(uC,vU); vec2 sz=vec2(${o.w}.,${o.h}.),dx=dFdx(vU)*sz,dy=dFdy(vU)*sz; float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
        float a=c.a*(1.+lod*mix(.22,${o.twig ?? '.13'},vM.x)); if(a<.12) discard; float w=max(fwidth(c.a),.0001);
        a=lod<1.?sat((a-.45)/max(w*1.5,.02)+.5):sat(a*1.25-.12); a*=vM.y; if(a<h21(gl_FragCoord.xy+vM.w)*.6) discard;
        vec3 q=texture(uNm,vU).xyz*2.-1.; vec3 N=normalize(vR*q.x+vec3(0.,1.,0.)*q.z-vF*q.y+vec3(0.,.05,0.));
        vec3 V=vP-cameraPosition; float t=length(V); vec3 rd=V/t; vec3 alb=c.rgb*vT*mix(vec3(1.),vec3(1.05,.98,.92),vM.w);
        float bw=bakedWide(vP.xz), vis=smoothstep(.0,.10,bw+vHf*.12*smoothstep(.0,.04,bw)); // tops catch the sun, but not behind a mountain
        vis*=mix(vS,max(vS,.70),smoothstep(.70,1.,vHf)); // and where it only grazes the slope, each tree shades the next
        outC=vec4(air(treeLit(alb,N,vP,rd,vHf,vM.z,vM.x,vis),cameraPosition,rd,t),sat(a)); }` });
  }
  // one draw call for a patch of cards. at: x, y, z, height; look: kind, density, tone, how squarely the sun meets the slope
  patch(mat, at, look, reach, most, from = 0, to = 1e9) {
    const g = new THREE.InstancedBufferGeometry(), n = at.length / 4, box = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { const k = i * 4; box.expandByPoint(v.set(at[k], at[k + 1], at[k + 2])); box.expandByPoint(v.set(at[k], at[k + 1] + at[k + 3], at[k + 2])); } box.expandByScalar(mat === this.standMat ? 20 : 5);
    this.quad ??= [new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3), new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1)]; g.setAttribute('position', this.quad[0]); g.setIndex(this.quad[1]);
    g.setAttribute('aT', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(look, 4, true)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.instanceCount = n;
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.userData = { n, c: box.getCenter(new THREE.Vector3()), r: g.boundingSphere.radius, grow: 1, reach, most, from, to }; m.renderOrder = 1; m.onBeforeRender = () => { mat.uniforms.uGrow.value = m.userData.grow; mat.uniformsNeedUpdate = true; }; this.group.add(m); this.cells.push(m);
  }
  graze(x, z) { const { w } = this, gx = (w.farH(x + 12, z) - w.farH(x - 12, z)) / 24, gz = (w.farH(x, z + 12) - w.farH(x, z - 12)) / 24, nl = Math.max(0, (SUN.y - gx * SUN.x - gz * SUN.z) / Math.hypot(gx, 1, gz)); return 255 * clamp((.153 + .55 * nl) / .43, 0, 1.2) / 1.2; }
  far(fc, fn) {
    const { w } = this, T = w.tree, cells = new Map(), out = (x, z) => x < 0 || z < 0 || x >= W || z >= H; let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < w.nTree; i++) { const x = T.x[i], z = T.z[i], k = out(x, z) ? 1e5 + ((x + 1000) / 280 | 0) + ((z + 1000) / 280 | 0) * 64 : (x / SIZE | 0) + (z / SIZE | 0) * 64; let a = cells.get(k); if (!a) cells.set(k, a = []); a.push(i); }
    const o = { rows: 2, half: '.265', w: 4096, h: 2048, fade: `smoothstep(${NEAR - FADE}.,${NEAR}.,d)` }; this.farMat = this.card(fc, fn, o); this.beltMat = this.card(fc, fn, { ...o, fade: o.fade + `*(1.-smoothstep(${SWAP + 20}.,${SWAP + 90}.,d))` });
    for (const [key, a] of cells) {
      for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
      const t = new Float32Array(a.length * 4), s = new Uint8Array(a.length * 4); a.forEach((i, n) => { const x = T.x[i], z = T.z[i]; t.set([x, T.y[i], z, T.h[i]], n * 4); s.set([T.k[i] ? 0 : 255, w.dense(x, z) * 255, out(x, z) ? 255 * clamp(w.toneAt(x, z), .4, .8) : 153, out(x, z) ? this.graze(x, z) : 212], n * 4); });
      key < 1e5 ? this.patch(this.farMat, t, s, q => 420 + 480 * q, 2.6) : this.patch(this.beltMat, t, s, () => 900, 1, 0, SWAP + 90);
    }
  }
  stands(cc, cn) {
    const { w } = this, S = 20, C = 500; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, a = [], b = [];
    this.standMat = this.card(cc, cn, { rows: 3, half: '1.06', w: 2048, h: 384, wide: '.62', gain: 'mix(1.25,2.0,aS.x)', twig: '.30', fade: `smoothstep(${SWAP}.,${SWAP + 70}.,d)*(1.-smoothstep(${STANDS - 900}.,${STANDS}.,d))` });
    const x0 = Math.max(MID.x0 + 60, -STANDS), x1 = Math.min(MID.x0 + MID.n * MID.r - 60, W + STANDS), z0 = Math.max(MID.z0 + 60, -STANDS), z1 = Math.min(MID.z0 + MID.n * MID.r - 60, H + STANDS);
    for (let cz = z0; cz < z1; cz += C) for (let cx = x0; cx < x1; cx += C) {
      a.length = b.length = 0; const at = []; for (let z = cz; z < Math.min(z1, cz + C); z += S) for (let x = cx; x < Math.min(x1, cx + C); x += S) at.push(x, z);
      for (let i = at.length / 2 - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; for (const k of [0, 1]) [at[i * 2 + k], at[j * 2 + k]] = [at[j * 2 + k], at[i * 2 + k]]; }
      for (let i = 0; i < at.length; i += 2) {
        const x = at[i] + rnd() * S, z = at[i + 1] + rnd() * S, r = rnd(), o = Math.max(-x, x - W, -z, z - H); if (o < 4 || o > STANDS || !w.seen(x, z)) continue; const v = w.coverAt(x, z); if (v < .30 + .08 * r) continue;
        const y = w.farH(x, z), kind = v > .82 - .1 * r ? 0 : v > .60 - .08 * r ? 128 : 255; a.push(x, y - 1.2, z, (kind ? 18 : 16) * (kind ? .68 + .62 * rnd() : .80 + .42 * rnd()) * (1 - .36 * smooth(880, 1120, y))); if (kind) a[a.length - 3] -= 4.5 * rnd(); b.push(kind, kind ? 110 : 200, 255 * clamp(w.toneAt(x, z) + .24 * (rnd() - .5), .30, .88), this.graze(x, z)); }
      if (a.length) this.patch(this.standMat, new Float32Array(a), new Uint8Array(b), q => 1500 + 1500 * q, 2, SWAP, STANDS);
    }
  }
  near(atlas, meta, bin) {
    const vert = shadow => /* glsl */`in vec3 aN; in float aO; in vec4 aT; in vec4 aS; out vec2 vU; out vec3 vN,vP; out float vHf,vO; flat out vec4 vM;
      void main(){ float c=cos(aS.x*6.2832),s=sin(aS.x*6.2832); mat2 R=mat2(c,s,-s,c); vec3 p=position; float hf=p.y/aS.z; float k=aT.w/aS.z; p*=k; p.xz*=mix(.92,1.15,aS.w); p.xz=R*p.xz;
        float sway=sin(uTime*1.3+aS.x*40.+p.y*.3)*.012*hf*hf*aT.w*.25; p.x+=sway; vP=p+aT.xyz; vN=aN; vN.xz=R*vN.xz; vHf=hf; vO=aO; vU=uv; float d=distance(uFocus.xz,aT.xz); vM=vec4(aS.y,1.-smoothstep(${NEAR - FADE}.,${NEAR}.,d),aS.w,0.);
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
    const mat = material({ uniforms: { uA: { value: atlas } }, side: THREE.DoubleSide, alphaToCoverage: true, vert: vert(false), frag: TREELIT + /* glsl */`in vec2 vU; in vec3 vN,vP; in float vHf,vO; flat in vec4 vM; uniform sampler2D uA;
      void main(){ if(1./gl_FragCoord.w<mix(1.4,6.,h21(gl_FragCoord.xy))) discard;  vec4 c=texture(uA,vU); vec2 dx=dFdx(vU)*2048.,dy=dFdy(vU)*2048.; float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); float a=c.a*(1.+lod*.22);
        a=lod<1.?sat((a-.42)/max(fwidth(c.a)*1.4,.02)+.5):sat(a*1.25-.12); a*=vM.y; if(a<h21(gl_FragCoord.xy)*.6||a<.05) discard;
        vec3 N=normalize(vN), V=vP-cameraPosition; float t=length(V); vec3 rd=V/t; vec3 alb=c.rgb*vO; bool bark=vU.y<.5;
        if(bark){ float sn=smoothstep(.42,.72,N.y)+smoothstep(.72,.95,dot(N,normalize(vec3(-.8,.2,-.5)))+.35*(c.r-.4))*.55*(1.-smoothstep(.0,.35,vHf)); alb=mix(alb,SNOWA,sat(sn)); }
        float vis=max(sunAt(vP+uSun*.35,.0015),.0); vis=mix(vis,1.,smoothstep(.55,1.,vHf)*.5);
        outC=vec4(air(treeLit(alb,N,vP,rd,vHf,vM.z,vM.x,vis),cameraPosition,rd,t),sat(a)); }` });
    const sm = this.shadowMat = material({ uniforms: { uA: { value: atlas } }, side: THREE.DoubleSide, colorWrite: false, vert: vert(true), frag: `in vec2 vU; uniform sampler2D uA; void main(){ if(texture(uA,vU).a<.4) discard; outC=vec4(1.); }` });
    this.kinds = meta.map((m, k) => {
      let o = m.off; const pad = n => (n + 3) & ~3, take = (C, n) => { const a = new C(bin, o, n); o += pad(n * C.BYTES_PER_ELEMENT); return a; }, g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(take(Float32Array, m.nv * 3), 3)); g.setAttribute('aN', new THREE.BufferAttribute(take(Int8Array, m.nv * 3), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(take(Uint16Array, m.nv * 2), 2, true));
      const c = take(Uint8Array, m.nv), oc = new Float32Array(m.nv); for (let i = 0; i < m.nv; i++) oc[i] = c[i] / 200; g.setAttribute('aO', new THREE.BufferAttribute(oc, 1)); g.setIndex(new THREE.BufferAttribute(take(Uint16Array, m.nt * 3), 1));
      const cap = 260, T = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), S = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); T.setUsage(THREE.DynamicDrawUsage); S.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', T); g.setAttribute('aS', S); g.instanceCount = 0;
      const me = new THREE.Mesh(g, mat), sh = new THREE.Mesh(g, sm); me.frustumCulled = sh.frustumCulled = false; me.renderOrder = 0; this.group.add(me); this.shadowGroup.add(sh); return { g, T, S, cap, H: k < 4 ? 18 : 22 };
    });
  }
  // eye is the skier; q is the quality level 0..1
  update(eye, cam, q) {
    for (const m of [this.farMat, this.beltMat, this.standMat]) m.uniforms.uEye.value.copy(eye);
    for (const m of this.cells) { const u = m.userData, d = Math.max(0, u.c.distanceTo(cam) - u.r), reach = u.reach(q), f = d < reach ? 1 : Math.max(.10, (reach / d) ** 1.7); m.geometry.instanceCount = Math.ceil(u.n * f); u.grow = Math.min(u.most, f ** -.42); const e = u.c.distanceTo(eye); m.visible = e + u.r > u.from && e - u.r < u.to; }
    if (this.last.distanceToSquared(eye) < 9) return; this.last.copy(eye);
    const T = this.w.tree, R = NEAR + 4, n = this.kinds.map(() => 0);
    for (let j = (eye.z - R) >> 3; j <= (eye.z + R) >> 3; j++) for (let i = (eye.x - R) >> 3; i <= (eye.x + R) >> 3; i++) {
      const l = this.w.hash.get(i + j * 4096); if (!l) continue;
      for (const t of l) { const d = Math.hypot(T.x[t] - eye.x, T.z[t] - eye.z); if (d > R) continue; const s = Math.abs(Math.sin(T.x[t] * 12.9898 + T.z[t] * 78.233) * 43758.5453) % 1, k = (T.k[t] ? 0 : 4) + (s * 4 | 0), K = this.kinds[k]; if (n[k] >= K.cap) continue;
        K.T.setXYZW(n[k], T.x[t], T.y[t], T.z[t], T.h[t]); K.S.setXYZW(n[k], s * 7 % 1, T.k[t] ? 0 : 1, K.H, this.w.dense(T.x[t], T.z[t])); n[k]++; }
    }
    this.kinds.forEach((K, k) => { K.g.instanceCount = n[k]; K.T.needsUpdate = K.S.needsUpdate = true; });
  }
}

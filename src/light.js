// Light, air and shadow shared by every material. Sun, ambient, aerial haze and the film curve follow
// Shaders.metal in Downhill by Ethan (MIT, see THIRD_PARTY.md).
import * as THREE from '../vendor/three.module.js';
import { M, SUN, MID, W, H } from './world.js';

export const U = { // uniforms shared by reference between all materials
  uSun: { value: SUN }, uL: { value: Array.from({ length: 18 }, () => new THREE.Vector3()) }, uTime: { value: 0 }, uSunMap: { value: null }, uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uFocus: { value: new THREE.Vector3() },
  uSlope: { value: null }, uMask: { value: null }, uLane: { value: null }, uGrain: { value: null }, uHeight: { value: null }, uFarHeight: { value: null }, uMidHeight: { value: null }, uMid: { value: null }, uTone: { value: null }, uFarHills: { value: null },
  uTrack: { value: null }, uTrackC: { value: new THREE.Vector4(0, 0, 41, 0) }, uSky: { value: null }, uPix: { value: .001 }, uBase: { value: null }, uBaseM: { value: new THREE.Matrix4() }, uLamp: { value: null }, uFire: { value: new THREE.Vector4() }, uGust: { value: 0 },
  uFx: { value: 1 }, uEnv: { value: null }, uMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, // see fx.js
  uPark: { value: null }, uParkB: { value: (M.parks ?? []).map(() => new THREE.Vector4()) }, uParkV: { value: (M.parks ?? []).map(() => 0) }, uParkS: { value: new THREE.Vector2(1, 1) },
};
// the light of the hour and the weather, filled in by hours.js. K holds switches and amounts
export const LIGHT = 'uniform vec3 uL[18];\n' + ['SUNC', 'AMB0', 'AMB1', 'BNC0', 'BNC1', 'TOP', 'AIR', 'MIST', 'SKY0', 'SKY1', 'LOW', 'CLOUD', 'FOG'].map((n, i) => `#define ${n} uL[${i}]\n`).join('') + ['DECK', 'FOGD', 'MISTK', 'DIRECT', 'NIGHT', 'LAMPK', 'FRESH', 'WIND', 'CLEAR', 'GLOW', 'WARM', 'PIXK'].map((n, i) => `#define ${n} uL[${13 + (i / 3 | 0)}].${'xyz'[i % 3]}\n`).join('');
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
${LIGHT}uniform vec3 uSun, uFocus; uniform vec4 uFire; uniform float uTime, uPix; uniform sampler2D uSunMap, uMask, uTone, uLamp; uniform sampler2DShadow uShadow, uBase; uniform mat4 uShadowM, uBaseM;
#define sat(x) clamp(x,0.,1.)
const vec3 SNOWA=vec3(.905,.935,.965); const float TAU=6.2831853;
${M.polish ? `uniform float uFx; uniform sampler2D uEnv; // what a surface sees of the sky: r 0 polished, 1 dull
vec3 envMap(vec3 d,float r){ return textureLod(uEnv,vec2(atan(d.x,d.z)/TAU+.5,.5+.5*d.y),r*6.).rgb; }
` : ''}float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 skyAmb(vec3 n){ return mix(AMB0,AMB1,.5+.5*n.y); }
vec3 snowAmb(vec3 n,float lit){ float u=.5+.5*n.y; vec3 lo=mix(BNC0,BNC1,lit); return mix(lo,TOP,smoothstep(0.,1.,u)*.75+.25*u); }
vec3 air(vec3 c,vec3 o,vec3 d,float t){
  vec3 T=exp(-t*CLEAR*vec3(2.3,3.3,5.2)*1e-5); float mu=max(dot(d,uSun),0.);
  c=c*T+(AIR+SUNC*(.03*mu*mu+.10*pow(mu,14.)))*(1.-T);
  float k=clamp(d.y*t/140.,-14.,14.), f=abs(k)<1e-3?1.:(1.-exp(-k))/k, pt=1.1e-4*MISTK*exp(-(o.y-${M.mist}.)/140.)*t*f*smoothstep(150.,900.,t);
  ${M.polish ? 'pt+=1.15e-4*smoothstep(30.,700.,t)*min(t,1600.)*(.55+.45*DIRECT)*exp(-max(d.y,0.)*6.); ' : ''}c=mix(c,MIST+SUNC*(.02+.08*mu*mu*mu*mu),1.-exp(-pt)); if(FOGD>0.) c=mix(c,FOG+SUNC*(.05+.40*pow(mu,6.)),1.-exp(-t*FOGD)); return c; }
// the flame of the rocket: where it is and how bright
vec3 fire(vec3 P,vec3 N){ if(uFire.w<=0.) return vec3(0.); vec3 d=uFire.xyz-P; float q=dot(d,d); return vec3(1.,.47,.15)*uFire.w*(.2+.8*max(0.,dot(N,d))*inversesqrt(q+.01))/(.6+q); }
// the floods on their poles: r how bright, gb where the light comes from
vec3 lamps(vec3 P,vec3 N,float up){ vec3 f=fire(P,N); if(LAMPK<=0.) return f; vec4 l=texture(uLamp,P.xz/vec2(${W}.,${H}.)); vec2 d=(l.gb-.5)*2.; vec3 L=normalize(vec3(d.x,.75,d.y)); return f+vec3(1.,.93,.84)*LAMPK*l.r*l.r*(.18+.82*max(0.,dot(N,L)))*exp(-max(0.,up-7.)*.35); }
// inside the survey the laser-scanned canopy shades the snow, outside only one hill shades the next
float hillSun(vec2 p){ return textureLod(uTone,(p-vec2(${MID.x0}.,${MID.z0}.))/${MID.n * MID.r}.,0.).g; }
float rim(vec2 p){ return min(min(p.x,${W}.-p.x),min(p.y,${H}.-p.y)); }
float bakedSun(vec2 p){ float e=rim(p); return e>=40.?texture(uSunMap,p/vec2(${W}.,${H}.)).r:mix(.75*hillSun(p),textureLod(uSunMap,p/vec2(${W}.,${H}.),0.).r,smoothstep(0.,40.,e)); }
float bakedWide(vec2 p){ float e=rim(p), a=textureLod(uSunMap,p/vec2(${W}.,${H}.),5.).r; return e>=60.?a:mix(.5*hillSun(p),a,smoothstep(0.,60.,e)); }
float liveShadow(vec3 P,float bias){
${M.polish ? `  if(uFx>.01){ // the further off what casts it, the softer the edge of a shadow. Four looks tell how far that is, eight more draw the edge
    vec4 s=uShadowM*vec4(P,1.); vec3 c=s.xyz*.5+.5; c.z-=bias; const float e=1./2048.; float a=TAU*h21(gl_FragCoord.xy), far=0., r=0.; vec2 d=vec2(cos(a),sin(a));
    for(int i=0;i<4;i++){ far+=2.-textureLod(uShadow,vec3(c.xy+d*e*5.,c.z-.0085),0.)-textureLod(uShadow,vec3(c.xy+d*e*3.,c.z-.032),0.); d=vec2(-d.y,d.x); }
    float w=1.1+uFx*(.30*far+1.6*DECK); c.z-=bias*.35*(w-1.1); for(int i=0;i<8;i++){ d=vec2(d.x*-.73737-d.y*.67549,d.x*.67549-d.y*.73737); r+=textureLod(uShadow,vec3(c.xy+d*e*w*sqrt((float(i)+.5)*.125),c.z),0.); } return r*.125; }
` : ''}  vec4 s=uShadowM*vec4(P,1.); vec3 c=s.xyz*.5+.5; c.z-=bias; float r=0.; const float e=1./2048.;
  float a=TAU*h21(gl_FragCoord.xy); mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a))*e*1.1;
  r+=texture(uShadow,vec3(c.xy+R*vec2(-.9,.35),c.z)); r+=texture(uShadow,vec3(c.xy+R*vec2(.8,.7),c.z)); r+=texture(uShadow,vec3(c.xy+R*vec2(.1,-1.),c.z)); r+=texture(uShadow,vec3(c.xy,c.z)); return r*.25; }
// one fixed map holds the shadows of the lodges at the foot of the hill
float baseSun(vec3 P,float bias){ vec3 c=(uBaseM*vec4(P,1.)).xyz*.5+.5; vec2 e=min(c.xy,1.-c.xy); if(min(e.x,e.y)<=0.||c.z>1.) return 1.; c.z-=bias; const vec2 k=vec2(1./4096.,1./1536.)*.8; float r=texture(uBase,vec3(c.xy+k*vec2(-.9,.4),c.z))+texture(uBase,vec3(c.xy+k*vec2(.8,.7),c.z))+texture(uBase,vec3(c.xy+k*vec2(.2,-1.),c.z))+texture(uBase,vec3(c.xy,c.z)); return mix(1.,r*.25,smoothstep(0.,.03,min(e.x,e.y))); }
// close to the skier shadows are cast live, further off they come from the laser-scanned canopy
float sunAt(vec3 P,float bias){
  float d=distance(P.xz,uFocus.xz), k=smoothstep(27.,38.,d); float far=k>0.?min(bakedSun(P.xz),baseSun(P,bias)):0.; if(k>=1.) return far;
  float n=liveShadow(P,bias)*smoothstep(0.,.05,bakedWide(P.xz)); return mix(n,far,k); }
vec3 sunShade(vec3 N,vec3 alb,vec3 rd,float wrap,float snow,float spec,float gloss,float sheen){
  float nl=dot(N,uSun), d=sat((nl+wrap)/(1.+wrap)), fwd=max(dot(rd,uSun),0.);
  vec3 tint=mix(vec3(1.),mix(vec3(.62,.80,1.12),vec3(1.),smoothstep(-.05,.30,nl)),snow);
  vec3 c=alb*d*tint*(1.+snow*.42*fwd*fwd*fwd*(1.-sat(-dot(N,rd))));
  float gz=1.-max(dot(N,-rd),0.); c+=sheen*(.4+1.6*fwd)*gz*gz*gz*sat(nl*2.+.35)*(.5+.5*alb/max(max(alb.x,max(alb.y,alb.z)),.02));
  if(nl>0.) c+=spec*pow(max(dot(N,normalize(uSun-rd)),0.),gloss)*(gloss+8.)*.04*nl;
  return c*SUNC; }
`;
export const SKYF = /* glsl */`
vec3 skyBase(vec3 d){ float y=max(d.y,0.), mu=max(dot(d,uSun),0.); vec3 c=mix(SKY0,SKY1,1.-exp(-y*3.5));
  float m2=mu*mu,m8=m2*m2*m2*m2; return c+SUNC*(.055*m8+.13*pow(mu,45.)+.50*pow(mu,420.)+3.4*pow(mu,3600.)); }`;

export function material(o) {
  const { vert, frag, uniforms = {}, ...rest } = o;
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, forceSinglePass: true, uniforms: { ...U, ...uniforms }, vertexShader: COMMON_V + vert, fragmentShader: COMMON + 'layout(location=0) out vec4 outC;\n' + frag, ...rest });
}
const COMMON_V = /* glsl */`precision highp sampler2D;
uniform float uTime; uniform vec3 uFocus, uSun; uniform mat4 uShadowM;
#define sat(x) clamp(x,0.,1.)
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
`;
// one crisp map around the skier, looking along the sun
export class Shadow {
  constructor() {
    const S = 2048; this.rt = new THREE.WebGLRenderTarget(S, S, { depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const d = new THREE.DepthTexture(S, S, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; this.rt.depthTexture = d;
    this.R = 40; this.cam = new THREE.OrthographicCamera(-this.R, this.R, this.R, -this.R, 1, 260); U.uShadow.value = d;
  }
  aim(p) {
    const c = this.cam, t = 2 * this.R / 2048; c.position.set(0, 0, 0); c.up.set(0, 1, 0); c.lookAt(-SUN.x, -SUN.y, -SUN.z); c.updateMatrixWorld();
    const q = p.clone().applyMatrix4(c.matrixWorldInverse.copy(c.matrixWorld).invert()); q.x = Math.round(q.x / t) * t; q.y = Math.round(q.y / t) * t; q.applyMatrix4(c.matrixWorld);
    c.position.copy(q).addScaledVector(SUN, 130); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    U.uShadowM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uFocus.value.copy(p);
  }
}

// the lodges and the snow round them, drawn once for each place of the sun: x0..x1, z0..z1 seen from the sun
let base = null;
export function baseShadow(r, scene) {
  const [x0, x1, z0, z1, y0, y1] = M.base, w = 4096, h = 1536;
  if (!base) { base = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; base.depthTexture = d; }
  // turn the view about the sun so that the long side of the strip runs along the map
  const z = SUN.clone(), x = new THREE.Vector3(...(M.baseAxis ?? (z1 - z0 > x1 - x0 ? [0, 0, 1] : [1, 0, 0]))); x.addScaledVector(z, -z.dot(x)).normalize(); const y = z.clone().cross(x), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const a of [x0, x1]) for (const b of [y0, y1]) for (const c of [z0, z1]) [x, y, z].forEach((q, i) => { const v = q.x * a + q.y * b + q.z * c; lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); });
  const c = new THREE.OrthographicCamera(lo[0], hi[0], hi[1], lo[1], 0, hi[2] - lo[2] + 40); c.matrixAutoUpdate = false; c.matrix.makeBasis(x, y, z).setPosition(z.clone().multiplyScalar(hi[2] + 20)); c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.updateProjectionMatrix(); r.setRenderTarget(base); r.setClearColor(0, 1); r.clear(); r.render(scene, c); r.setRenderTarget(null); U.uBase.value = base.depthTexture; U.uBaseM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
}

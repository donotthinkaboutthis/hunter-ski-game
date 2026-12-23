// Light, air and shadow shared by every material. Sun, ambient, aerial haze and the film curve follow
// Shaders.metal in Downhill by Ethan (MIT, see THIRD_PARTY.md).
import * as THREE from '../vendor/three.module.js';
import { SUN } from './world.js';

export const U = { // uniforms shared by reference between all materials
  uSun: { value: SUN }, uTime: { value: 0 }, uSunMap: { value: null }, uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uFocus: { value: new THREE.Vector3() },
  uSlope: { value: null }, uFarSlope: { value: null }, uMask: { value: null }, uLane: { value: null }, uGrain: { value: null }, uFarColor: { value: null }, uHeight: { value: null }, uFarHeight: { value: null },
  uTrack: { value: null }, uTrackC: { value: new THREE.Vector4(0, 0, 41, 0) }, uSky: { value: null }, uPix: { value: .001 },
};
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform vec3 uSun, uFocus; uniform float uTime, uPix; uniform sampler2D uSunMap, uMask; uniform sampler2DShadow uShadow; uniform mat4 uShadowM;
#define sat(x) clamp(x,0.,1.)
const vec3 SUNC=vec3(4.05,3.42,2.70), SNOWA=vec3(.905,.935,.965); const float TAU=6.2831853;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 skyAmb(vec3 n){ return mix(vec3(.40,.47,.58),vec3(.325,.475,.765),.5+.5*n.y); }
vec3 snowAmb(vec3 n,float lit){ float u=.5+.5*n.y; vec3 lo=mix(vec3(.42,.50,.66),vec3(1.34,1.24,1.14),lit); return mix(lo,vec3(.325,.475,.765),smoothstep(0.,1.,u)*.75+.25*u); }
vec3 air(vec3 c,vec3 o,vec3 d,float t){
  vec3 T=exp(-t*vec3(1.9,2.7,4.2)*1e-5); float mu=max(dot(d,uSun),0.);
  c=c*T+(vec3(.41,.58,.88)+SUNC*(.03*mu*mu+.10*pow(mu,14.)))*(1.-T);
  float k=clamp(d.y*t/140.,-14.,14.), f=abs(k)<1e-3?1.:(1.-exp(-k))/k, pt=1.1e-4*exp(-(o.y-470.)/140.)*t*f*smoothstep(150.,900.,t);
  return mix(c,vec3(.47,.60,.84)+SUNC*(.02+.08*mu*mu*mu*mu),1.-exp(-pt)); }
float bakedSun(vec2 p){ vec2 u=p/vec2(3000.,2400.); if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) return .75; float e=min(min(u.x,1.-u.x)*3000.,min(u.y,1.-u.y)*2400.); return mix(.75,texture(uSunMap,u).r,smoothstep(0.,40.,e)); }
float bakedWide(vec2 p){ return textureLod(uSunMap,p/vec2(3000.,2400.),5.).r; }
float liveShadow(vec3 P,float bias){
  vec4 s=uShadowM*vec4(P,1.); vec3 c=s.xyz*.5+.5; c.z-=bias; float r=0.; const float e=1./2048.;
  float a=TAU*h21(gl_FragCoord.xy); mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a))*e*1.1;
  r+=texture(uShadow,vec3(c.xy+R*vec2(-.9,.35),c.z)); r+=texture(uShadow,vec3(c.xy+R*vec2(.8,.7),c.z)); r+=texture(uShadow,vec3(c.xy+R*vec2(.1,-1.),c.z)); r+=texture(uShadow,vec3(c.xy,c.z)); return r*.25; }
// close to the skier shadows are cast live, further off they come from the laser-scanned canopy
float sunAt(vec3 P,float bias){
  float d=distance(P.xz,uFocus.xz), k=smoothstep(27.,38.,d); float far=k>0.?bakedSun(P.xz):0.; if(k>=1.) return far;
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
vec3 skyBase(vec3 d){ float y=max(d.y,0.), mu=max(dot(d,uSun),0.); vec3 c=mix(vec3(.50,.70,.97),vec3(.062,.185,.55),1.-exp(-y*3.5));
  float m2=mu*mu,m8=m2*m2*m2*m2; return c+SUNC*(.055*m8+.13*pow(mu,45.)+.50*pow(mu,420.)+3.4*pow(mu,3600.)); }`;

export function material(o) {
  const { vert, frag, uniforms = {}, ...rest } = o;
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...uniforms }, vertexShader: COMMON_V + vert, fragmentShader: COMMON + 'layout(location=0) out vec4 outC;\n' + frag, ...rest });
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

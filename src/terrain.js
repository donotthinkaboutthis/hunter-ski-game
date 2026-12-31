// Snow: a clipmap of nested grids that follows the skier. The vertex shader reads the same B-spline the physics rides on.
import * as THREE from '../vendor/three.module.js';
import { material, U } from './light.js';
import { M, FAR, MID, W, H, NX, NZ, CELL } from './world.js';
import { PARK } from './park.js';

export const HEIGHT = /* glsl */`
uniform sampler2D uHeight, uFarHeight, uMidHeight, uMask;
float bs(sampler2D T,vec2 p,ivec2 n){ vec2 i=floor(p),f=p-i; ivec2 b=ivec2(i); vec4 a,c; vec2 g=1.-f;
  a.x=g.x*g.x*g.x/6.; a.y=(3.*f.x*f.x*f.x-6.*f.x*f.x+4.)/6.; a.w=f.x*f.x*f.x/6.; a.z=1.-a.x-a.y-a.w; c.x=g.y*g.y*g.y/6.; c.y=(3.*f.y*f.y*f.y-6.*f.y*f.y+4.)/6.; c.w=f.y*f.y*f.y/6.; c.z=1.-c.x-c.y-c.w;
  float s=0.; for(int j=0;j<4;j++) for(int k=0;k<4;k++) s+=a[k]*c[j]*texelFetch(T,clamp(b+ivec2(k-1,j-1),ivec2(0),n-1),0).r; return s; }
float mogulShape(vec2 p){ float x=p.x,z=p.y; float wx=x+1.3*sin(z*.21)+.7*sin(x*.13+z*.37), wz=z+1.1*sin(x*.17+1.)+.8*sin(z*.29-x*.11); float s=sin(wx*1.02+wz*.72)*sin(wz*1.02-wx*.72); return .34*s+.10*abs(s); }
${PARK}
float farH(vec2 p){ vec2 u=clamp((p-vec2(${FAR.x0}.,${FAR.z0}.))/${FAR.size}.*${FAR.n}.-.5,vec2(0.),vec2(${FAR.n - 1}.-.001)); ivec2 i=ivec2(u); vec2 f=u-vec2(i);
  float h=mix(mix(texelFetch(uFarHeight,i,0).r,texelFetch(uFarHeight,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uFarHeight,i+ivec2(0,1),0).r,texelFetch(uFarHeight,i+ivec2(1,1),0).r,f.x),f.y);
  u=(p-vec2(${MID.x0}.,${MID.z0}.))/${MID.r}.-.5; if(min(u.x,u.y)<0.||max(u.x,u.y)>=${MID.n}.-1.1) return h; i=ivec2(u); f=u-vec2(i);
  return h+(mix(mix(texelFetch(uMidHeight,i,0).r,texelFetch(uMidHeight,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uMidHeight,i+ivec2(0,1),0).r,texelFetch(uMidHeight,i+ivec2(1,1),0).r,f.x),f.y)*255.-128.)*${MID.step}; }
float groundH(vec2 p,float cell){ float m=min(min(p.x,p.y),min(${W}.-p.x,${H}.-p.y)); if(m<8.) return farH(p);
  float h=cell>7.?texelFetch(uHeight,clamp(ivec2(p/${CELL}.),ivec2(0),ivec2(${NX - 1},${NZ - 1})),0).r:bs(uHeight,p/${CELL}.-.5,ivec2(${NX},${NZ}));
  if(m<70.) return mix(farH(p),h,smoothstep(8.,70.,m));
  if(cell<1.5) h+=textureLod(uMask,p/vec2(${W}.,${H}.),0.).b*mogulShape(p); if(cell<5.) h+=park(p).x; return h; }`;

const N = 96, C0 = .22, LEVELS = Math.ceil(Math.log2(FAR.size / 2 / (C0 * N))) + 1, CUT = 32, TURN = 2 * Math.PI, FIRST = 5, // FIRST: rings drawn before the trees, the others wait until the trees hide part of them
  FINE = M.jagged ?? 99; // from this ring on, twice as many triangles: sharp ridges need them
export class Terrain {
  constructor() {
    this.group = new THREE.Group(); this.lv = []; const near = this.grid(N, N / 2 - 1), far = FINE < LEVELS ? this.grid(2 * N, N - 3) : null;
    for (let l = 0; l < LEVELS; l++) {
      const fine = l >= FINE, k = fine ? far : near, cell = C0 * 2 ** l / (fine ? 2 : 1), m = material({ vert: VERT, frag: FRAG, uniforms: { uCell: { value: cell }, uN: { value: fine ? 2 * N : N }, uOrg: { value: new THREE.Vector2() }, uEye: { value: new THREE.Vector2() } } }), g = new THREE.BufferGeometry(); g.setAttribute('position', k.pos); g.setIndex(l ? k.ring : k.whole);
      const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = l < FIRST ? .5 + l * .01 : 2 + l; this.group.add(o); this.lv.push({ cell, m, g, at: k.at });
    }
  }
  // a square of n cells each way with a hole of q in the middle
  grid(N, q) {
    const s = 2 * N + 1, p = [], full = [], cut = Array.from({ length: CUT }, () => []); for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) p.push(i, 0, j);
    for (let j = 0; j < 2 * N; j++) for (let i = 0; i < 2 * N; i++) { const a = i - N, b = j - N, k = j * s + i, t = (i + j) & 1 ? [k, k + s, k + 1, k + 1, k + s, k + s + 1] : [k, k + s, k + s + 1, k, k + s + 1, k + 1]; full.push(...t); if (a >= -q && a < q && b >= -q && b < q) continue; cut[Math.floor((Math.atan2(a + .5, b + .5) / TURN + 1) * CUT) % CUT].push(...t); }
    // the ring's triangles sorted by bearing, twice round, so that any slice of it is one run of the index buffer
    const I = s * s > 65535 ? THREE.Uint32BufferAttribute : THREE.Uint16BufferAttribute, at = [0]; for (const c of [...cut, ...cut]) at.push(at.at(-1) + c.length); return { pos: new THREE.Int16BufferAttribute(p, 3), whole: N === 96 ? new I(full, 1) : null, ring: new I([...cut, ...cut].flat(), 1), at };
  }
  // of every ring only the slice between the bearings of the corners of the picture
  update(cam) {
    const p = cam.position, e = cam.matrixWorld.elements, ty = Math.tan(cam.fov * Math.PI / 360), tx = ty * cam.aspect, yaw = Math.atan2(-e[8], -e[10]); let lo = 0, hi = 0;
    for (const a of [-tx, tx]) for (const b of [-ty, ty]) { const d = Math.atan2(a * e[0] + b * e[4] - e[8], a * e[2] + b * e[6] - e[10]) - yaw, w = d - TURN * Math.round(d / TURN); lo = Math.min(lo, w); hi = Math.max(hi, w); }
    const k = Math.floor((yaw + lo - .08) / TURN * CUT), n = hi - lo > 2.8 ? CUT : Math.min(CUT, Math.ceil((yaw + hi + .08) / TURN * CUT) - k), i = ((k % CUT) + CUT) % CUT;
    this.lv.forEach((l, j) => { const s = l.cell * 2; l.m.uniforms.uOrg.value.set(Math.round(p.x / s) * s, Math.round(p.z / s) * s); l.m.uniforms.uEye.value.set(p.x, p.z); if (j) l.g.setDrawRange(l.at[i], l.at[i + n] - l.at[i]); });
  }
}
const VERT = HEIGHT + /* glsl */`
uniform float uCell, uN; uniform vec2 uOrg, uEye; out vec3 vP;
void main(){ vec2 g=position.xz, p=uOrg+g*uCell; vec2 q=abs(p-uEye)/(uCell*uN); float k=smoothstep(.72,.93,max(q.x,q.y));
  vec2 odd=mod(abs(g),2.); vec2 pe=p-odd*uCell*sign(g+.001); // slide odd vertices on to the coarser grid at the rim
  float h=groundH(p,uCell); if(k>0.){ h=mix(h,groundH(pe,uCell*2.),k); p=mix(p,pe,k); }
  vP=vec3(p.x,h,p.y); vec4 v=viewMatrix*vec4(vP,1.); gl_Position=projectionMatrix*v; }`;

// the high ridges: grey and rust brown gneiss that the wind keeps clean, snow in its cracks and on every ledge
const HILL = `float stp=length(sl), g=.5*n1*k1+.6*n2*k2+.45*n3, c=k.x+.10*n1*k1+.08*n2*k2, con=smoothstep(.62,.86,c), rock=(1.-smoothstep(.20,.44,c+.22*g-.10*smoothstep(.55,1.1,stp)))*(1.-con), opn=0., tone=k.y;${M.lakes ? ' float lake=1.-smoothstep(.030,.080,k.x);' : ''}`;
const ROCKY = /* glsl */`
float rockMask(vec2 p,float rk,float fp,float st,float cav){ float k0=ow(.5,fp), k1=ow(2.,fp), k2=ow(7.,fp); float n=(vn(p/.45)-.5)*k0*.55+(vn(p/1.7+3.)-.5)*k1*.9+(vn(vec2(.8*p.x+.6*p.y,-.6*p.x+.8*p.y)/6.3)-.5)*k2*.8; n+=(vn(p/19.+5.)-.5)*ow(19.,fp)*.55+(vn(p/47.+9.)-.5)*ow(47.,fp)*.35; float w=.07+.05*min(fp,4.); return smoothstep(.5-w,.5+w,rk*1.12+n*.62*(1.-abs(2.*rk-1.)*.55)-.04); }
vec3 rockLit(vec2 p,vec2 sl,vec3 rd,float t,float fp,float vis,float ao){
  float k0=ow(.35,fp), k1=ow(1.6,fp), k2=ow(6.,fp); vec2 w=vec2(.92*p.x+.39*p.y,-.39*p.x+.92*p.y); vec4 a=gr(p/3.1), b=gr(w/.83+.3), e=${M.coarse ? '.66*(gr(w.yx/11.+.7)+gr(vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y)/18.7))' : 'gr(w.yx/11.+.7)'};
  float cr=1.-smoothstep(.0,.10,abs(vn(p*vec2(.55,1.5)+3.*vn(p/2.6))-.5)), ck=1.-smoothstep(.0,.07,abs(vn(p.yx*vec2(1.9,.8)+7.)-.5)); vec2 s=sl+(a.xy*2.6*k1+b.xy*1.7*k0+e.xy*2.2*k2);
  vec3 N=normalize(vec3(-s.x,1.,-s.y)), alb=ROCKA(a.z*.9*k1+e.z*.8*k2+b.w*.4*k0); ${M.coarse ? 'cr*=.6*smoothstep(.42,.62,vn(p/2.1+13.)); ' : ''}alb*=1.-.55*max(cr*k1,ck*k0*.7); float dust=smoothstep(.62,.92,N.y+.16*b.z*k0+.08*a.w)*.75; alb=mix(alb,SNOWA*.95,dust);
  return sunShade(N,alb,rd,.02,dust,.03,14.,.004)*vis${M.polish ? '*mix(vec3(1.),COOL,sat(dust*1.35))' : ''}+alb*skyAmb(N)*ao*mix(.85,1.,dust); }
`;
const FRAG = /* glsl */`
in vec3 vP; ${M.polish ? `uniform sampler2D uMirror; uniform mat4 uMirrorM;
#define COOL mix(vec3(.70,.765,.895),vec3(.82,.85,.90),WARM/3.2)
` : ''}uniform sampler2D uSlope, uMid, uFarHills, uLane, uGrain, uTrack; uniform vec4 uTrackC;
${PARK}
float mogulShape(vec2 p){ float x=p.x,z=p.y; float wx=x+1.3*sin(z*.21)+.7*sin(x*.13+z*.37), wz=z+1.1*sin(x*.17+1.)+.8*sin(z*.29-x*.11); float s=sin(wx*1.02+wz*.72)*sin(wz*1.02-wx*.72); return .34*s+.10*abs(s); }
vec4 gr(vec2 u){ vec4 c=texture(uGrain,u); return vec4((c.xy-.5)*.9,c.zw*2.-1.); }
float ow(float l,float w){ return 1.-smoothstep(.25*l,.7*l,w); }
// ice facets: world-anchored cells sized to the pixel, two octaves cross-faded
float glitter(vec3 P,vec3 N,vec3 Hv,float fp){ float lv=log2(max(fp,.0016)/.0016),l0=floor(lv),f=lv-l0,s=0.;
  for(int k=0;k<2;k++){ float c=.0040*exp2(l0+float(k)); vec2 cell=mod(P.xz,64.)/c, i=floor(cell), u=fract(cell)-.5; float a=h21(i+l0*17.+float(k)*5.)*TAU, r=.85*sqrt(h21(i.yx*1.31+7.+l0));
    s+=(k==0?1.-f:f)*(1.-smoothstep(.02,.25,dot(u,u)))*smoothstep(.9975,.9998,dot(normalize(N+r*vec3(cos(a),.25*sin(a*3.),sin(a))),Hv)); } return s; }
${M.rocky ? `vec3 ROCKA(float n){ vec3 c=mix(vec3(${(M.stone?.[0] ?? [.080, .075, .071]).join()}),vec3(${(M.stone?.[1] ?? [.215, .198, .177]).join()}),sat(.5+.55*n)); return mix(c,vec3(${(M.stone?.[2] ?? [.19, .130, .085]).join()}),.30*smoothstep(.1,.8,-n)); }` : ''}
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y); }
// the hills beyond the survey. Where woods, spruce and fields are, and how light each stand is, comes from a Sentinel-2 view of 8 February 2026.
// The grain of the crowns is noise on a lattice that never repeats, and each octave leaves before it is finer than a pixel.
void hills(vec2 p,out vec2 sl,out vec4 kind,out float sun){
  vec2 um=(p-vec2(${MID.x0}.,${MID.z0}.))/${MID.n * MID.r}., uf=(p-vec2(${FAR.x0}.,${FAR.z0}.))/${FAR.size}., e=min(um,1.-um); float m=smoothstep(.004,.02,min(e.x,e.y));
  vec4 a=texture(uMid,um), b=texture(uFarHills,uf); vec2 t=texture(uTone,um).rg; sl=(mix(b.xy,a.xy,m)-.5)*2.55; sun=mix(b.w,t.y,m); kind=vec4(mix(b.z,a.z,m),mix(.5,(t.x-.2)*1.25,m),0.,0.); }
${M.lakes ? `// a wide lake: deep blue looking down, the sky and the sun on its ripples further out
vec3 water(vec2 p,vec3 rd,float t){ float fp=max(length(dFdx(p)),length(dFdy(p))); vec2 q=p+vec2(uTime*1.3,uTime*.6); float w1=vn(q*vec2(.021,.055))-.5, w2=vn(q*vec2(.13,.33)+7.)-.5, k=1.-smoothstep(2.,9.,fp); vec2 s=vec2(w1,w2*k)*.05; vec3 N=normalize(vec3(s.x,1.,s.y)), r=reflect(rd,N); r.y=abs(r.y)+.02; float F=.02+.98*pow(1.-sat(dot(N,-rd)),5.); F=min(F,.62);
  vec3 sky=mix(SKY0,SKY1,1.-exp(-r.y*3.2)), deep=vec3(.010,.062,.115)*(SUNC*max(uSun.y,0.)*.55+AMB1*1.1); vec3 c=mix(deep*(1.+.5*w1),sky,F); return c+SUNC*pow(max(dot(normalize(r),uSun),0.),90.)*.35*DIRECT; }
` : ''}vec3 hillLit(vec2 p,vec2 sl,vec4 k,float sun,float t,vec3 rd){
  float fp=max(length(dFdx(p)),length(dFdy(p))); vec2 sd=normalize(uSun.xz), q=vec2(dot(p,vec2(-sd.y,sd.x)),dot(p,sd));
  float n1=vn(p/7.3)-.5, n2=vn(vec2(.8*p.x+.6*p.y,-.6*p.x+.8*p.y)/19.)-.5, n3=vn(vec2(.6*p.x-.8*p.y,.8*p.x+.6*p.y)/67.)-.5, k0=1.-smoothstep(.6,3.,fp), k1=1.-smoothstep(2.5,10.,fp), k2=1.-smoothstep(7.,28.,fp);
  ${M.rocky ? HILL : `float c=k.x+.16*n1*k1+.14*n2*k2, con=smoothstep(.56,.84,c), opn=1.-smoothstep(.16,.34,c), tone=k.y;${M.lakes ? ' float lake=1.-smoothstep(.030,.080,k.x);' : ''}`}
  vec3 N=normalize(vec3(-sl.x,1.,-sl.y)); float nl=max(dot(N,uSun),0.); vec3 amb=skyAmb(N);
  vec3 snow=SNOWA*clamp(${M.rocky ? '.93*exp((tone-.5)*1.5),.30,1.' : M.lakes ? '.90*exp((tone-.5)*1.7),.25,1.' : '.74*exp((tone-.5)*2.4),.16,.98'})*(SUNC*nl*sun${M.polish ? '*COOL' : ''}+amb);
  // woods from afar are bark and needles, close by they are snow striped with the shadows of trunks
  vec3 wood=mix(vec3(${M.rocky ? '.062,.068,.064' : '.158,.143,.137'}),vec3(.036,.046,.041),con)*exp((tone-.5)*1.9+.9*n1*k1+.5*n2*k2+.35*n3); wood*=SUNC*mix(.34,nl,.55)*sun+amb*mix(2.1,.92,sun); // in shade the snow between the trunks does the lighting
  float dap=mix(.42,smoothstep(.40,.72,vn(vec2(q.x/1.5,q.y/16.))),k0)*mix(1.,.45,con); vec3 flr=SNOWA*mix(.86,.60,con)*(1.-.25*smoothstep(-.1,.4,n1))*(SUNC*nl*sun*dap${M.polish ? '*COOL' : ''}+amb*mix(.80,.55,con));
  ${M.rocky ? 'vec3 st=ROCKA(n1*k1+.6*n2*k2+n3)*exp((tone-.5)*1.4)*(SUNC*nl*sun+amb); snow=mix(snow,st,rock); vec3 all=mix(mix(flr,wood,smoothstep(300.,1200.,t)),snow,1.-con); ' + (M.lakes ? 'if(lake>0.) all=mix(all,water(p,rd,t),lake); ' : '') + 'return all; }' : `vec3 all=mix(mix(flr,wood,smoothstep(300.,1200.,t)),snow,opn); ${M.lakes ? 'if(lake>0.) all=mix(all,water(p,rd,t),lake); ' : ''}return all; }`}
float trk(vec2 p){ vec4 t=texture(uTrack,p/(2.*uTrackC.z)); return t.g*.05-t.r*.16; }
${M.rocky ? ROCKY : ''}void main(){
  vec3 V=vP-cameraPosition; float t=length(V); vec3 rd=V/t; vec2 p=vP.xz; float fp=t*uPix/max(.12,abs(rd.y)*.6+.4*.5);
  float edge=min(min(p.x,p.y),min(${W}.-p.x,${H}.-p.y)), ins=smoothstep(8.,70.,edge); vec2 u=p/vec2(${W}.,${H}.); vec2 hs; vec4 hk; float hsun; hills(p,hs,hk,hsun);
  vec3 sN=texture(uSlope,u).xyz, sl3=mix(vec3(hs,0.),sN,ins); vec2 sl=sl3.xy; vec3 mk=ins>0.?texture(uMask,u).rgb:vec3(0.,.6,0.); mk*=ins; float groom=mk.r*(1.-mk.b), can=mk.g;${M.roads ? ' float tar=can; can=0.;' : ''}
  vec3 col; float near=1.-smoothstep(900.,2600.,t);
  float vis=ins>0.?mix(.8,sunAt(vP+vec3(0.,.03,0.),.0006),ins):.8;
  if(mk.b>.01&&fp<1.){ float e=max(.12,fp); float h0=mogulShape(p); sl+=mk.b*vec2(mogulShape(p+vec2(e,0.))-h0,mogulShape(p+vec2(0.,e))-h0)/e; }
  vec4 pk=t<700.?park(p):vec4(0.); sl+=pk.yz;
  vec2 w=vec2(.8*p.x+.6*p.y,-.6*p.x+.8*p.y);
  vec4 d1=gr(w/12.),d2=gr(vec2(.45*w.x+.893*w.y,-.893*w.x+.45*w.y)/43.+.37),d3=gr(w.yx/2.3+.11),d4=gr(w/171.+.7),d5=gr(w/.47+.3);
  float g3=1.-smoothstep(.006,.03,fp), g5=1.-smoothstep(.0012,.005,fp), rough=mix(1.,.34,groom);
  vec2 det=.95*d1.xy+.7*d4.xy+.8*d2.xy+.75*g3*d3.xy+.55*g5*d5.xy; float cav=sat(.55+.30*d1.z+.18*d2.z+.16*d3.z*g3);
  // tracks cut by the skis
  float ds=0.,dep=0.; vec2 ts=vec2(0.); ${M.polish ? 'float tq=max(abs(p.x-uTrackC.x),abs(p.y-uTrackC.y))/uTrackC.z, tv=1.-smoothstep(.36,.94,tq);' : 'float tv=1.-smoothstep(uTrackC.z*.80,uTrackC.z*.94,max(abs(p.x-uTrackC.x),abs(p.y-uTrackC.y)));'}
  ${M.polish ? 'float inner=0.,lip=0.; ' : ''}if(tv>0.&&fp<.30){ float e=max(.045,fp)${M.polish ? '+.10*smoothstep(.30,.94,tq)' : ''}; float c0=trk(p); ts=vec2(trk(p+vec2(e,0.))-trk(p-vec2(e,0.)),trk(p+vec2(0.,e))-trk(p-vec2(0.,e)))/(2.*e)*tv; vec4 tt=texture(uTrack,p/(2.*uTrackC.z)); ds=max(tt.r,tt.b*sat(.25+1.1*cav+.5*d5.z))*tv; dep=sat(-c0/.12)*tv;${M.polish ? ` // a groove lies below the snow: the wall towards the sun is in shade and throws it across the floor, the crest on the far side shines
    vec2 sd=normalize(uSun.xz); float tn=uSun.y/max(length(uSun.xz),.05), wall=dot(ts,sd), hid=max(trk(p+sd*.07)-c0-.07*tn,trk(p+sd*.16)-c0-.16*tn); inner=max(smoothstep(.004,.035,hid),.8*sat(wall*1.5-.12)*smoothstep(.02,.35,dep))*tv; lip=tt.g*sat(.45-wall*1.4)*(1.-inner)*tv;` : ''} }
  // corduroy left by the groomer, ribs running down the trail
  vec2 lc=texture(uLane,u).rg; float lane=lc.x, comb=smoothstep(.55,.95,lc.y), across=lane+.10*d2.z+.05*d1.z; vec2 lg=vec2(dFdx(lane),dFdy(lane)); float lw=length(lg); vec2 gx=vec2(texture(uLane,u+vec2(1./${NX}.,0.)).r-lane,texture(uLane,u+vec2(0.,1./${NZ}.)).r-lane)*${1 / CELL}; gx/=max(length(gx),.2);
  float worn=smoothstep(-.55,.25,d4.w+.5*d2.w), rib=groom*comb*(1.-ds)*(1.-smoothstep(.006,.017,lw))*worn, ph=across*TAU/.085;
  float ps=abs(fract(lane/4.6)-.5)*4.6, seam=groom*comb*(1.-ds)*(1.-smoothstep(.03,.12,ps))*ow(.3,lw); float old=1.-.92*FRESH; rib*=old; seam*=old; // new snow fills the ribs
  sl+=det*rough*.95+clamp(ts,-2.2,2.2); sl+=gx*(.20*rib*sin(ph)+.22*seam*sign(fract(lane/4.6)-.5));
  ${M.polish ? `// what the wind has laid down: long low drifts with one steep side, ripples across it, and the grains themselves close to the eye. Groomed snow keeps little of it
  vec2 wd=vec2(.864,.503), wq=vec2(dot(p,wd),dot(p,vec2(-wd.y,wd.x))); float open=(1.-.80*groom*(1.-FRESH))*(1.-ds), blown=smoothstep(-.35,.55,d2.w+.6*d4.z)*open*(1.-.6*can);
  float a1=wq.x*TAU/5.6+2.6*d2.z+1.7*d4.w, a2=wq.x*TAU/.62+3.2*d1.z+2.2*d2.w+.9*d3.z*g3, k1=ow(5.6,fp), k2=ow(.62,fp);
  float drift=(sin(a1)+.38*sin(2.*a1+.9))*(.35+.65*smoothstep(-.45,.5,d1.w+.5*d2.w)), rip=(sin(a2)+.45*sin(2.*a2+.9))*k2*blown*smoothstep(-.5,.5,d1.w+.4*d3.w*g3); sl+=wd*(drift*k1*(.075+.085*open)+rip*.17*(.45+.55*open));
  float g6=1.-smoothstep(.0005,.0030,fp); vec4 d6=g6>0.?textureLod(uGrain,w/.115+.6,max(0.,log2(fp*4450.)))*2.-1.:vec4(0.); sl+=d6.xy*g6*.15*(1.-.3*rib); ` : ''}vec3 N=normalize(vec3(-sl.x,1.,-sl.y));
  float steep=length(sl3.xy), scrape=groom*smoothstep(.10,.75,d2.w*.7+d4.w*.8+steep*1.1-.35)*(1.-.5*rib)*old;
  float loose=1.-groom*.75*(1.-.8*FRESH), glaze=sat(.55*scrape+.35*ds*(1.-loose));
  vec3 alb=SNOWA*mix(vec3(1.),vec3(.90,.935,.98),smoothstep(-.2,.6,d1.w)*.7)*mix(vec3(.90,.94,.985),vec3(1.015),cav);
  alb*=mix(vec3(1.),vec3(.80,.88,.95),glaze); alb*=1.-vec3(.12,.07,.02)*ds*(.5+.5*dep); alb=mix(alb,vec3(.10,.27,.72),pk.w*(.62+.25*d3.w)*(1.-.75*FRESH)); // blue dye on the lips
  ${M.polish ? `alb*=mix(vec3(1.),vec3(.88,.905,.985),sat(.5-.5*drift*k1)*(.55+.45*open))*(1.+.035*d6.z*g6); alb=mix(alb,SNOWA*vec3(.72,.83,1.0),inner*.55); alb=mix(alb,vec3(1.12,1.13,1.14),lip*.9); ` : ''}float lit=mix(.55,1.,cav), ao=clamp(1.-sl3.z*.0-can*.42,0.,1.)*clamp(1.+sl3.z*-.55,.62,1.12)*(1.-.40*dep)*mix(.84,1.04,cav);
  // under the trees: litter, twigs and shade
  float lit2=can*(1.-groom); float bits=smoothstep(.50,.86,d3.w*.6+d1.w*.6+.35*d5.w*g5)*lit2; alb=mix(alb,vec3(.13,.095,.065),bits*.55*near);
  vec3 dl=vP-uFocus; ao*=1.-.42*exp(-dot(dl,dl)*2.6);
  vec3 c=sunShade(N,alb,rd,.05+.05*loose,1.,.012+.16*glaze,22.+90.*glaze,.022+.03*loose+.05*glaze)*vis${M.polish ? '*(1.-.82*inner)*COOL' : ''}+alb*skyAmb(N)*${M.polish ? 'mix(vec3(.865,.925,1.075),vec3(.93,.955,1.03),vis)' : 'vec3(.90,.95,1.)'}*ao+alb*lamps(vP,N,0.)*ao;
  if(t<70.) c+=SUNC*glitter(vP,N,normalize(uSun-rd),fp)*4.2*vis*(1.-smoothstep(38.,70.,t))*(.35+.9*cav);${M.polish ? `
  if(t<46.&&uFx>0.){ vec3 h=normalize(uSun-rd); float s=glitter(vP+7.3,N,h,fp*1.5)*(1.-smoothstep(26.,46.,t)), hue=h21(floor(p/.05)); c+=SUNC*uFx*s*(2.4+5.*lip)*vis*(1.-inner)*(.65+.35*cos(TAU*(hue+vec3(0.,.33,.67)))); } // now and then a larger crystal flashes in a colour
  c+=SNOWA*SUNC*lip*vis*.24;` : ''}
  ${M.polish ? `{ // light that went into the snow comes out again: blue where it had a long way, in cut tracks, in shade close to the sun and through thin crests
    float fw=max(dot(rd,uSun),0.), edge=vis*(1.-vis)*4., thin=sat(-dot(N,uSun)*2.+.35)*smoothstep(.0,.6,length(det)*rough+dep), gz=1.-max(dot(N,-rd),0.);
    c+=SNOWA*SUNC*uFx*(vec3(.006,.022,.050)*edge+vec3(.010,.040,.085)*dep*(.35+.65*vis)+vec3(.05,.095,.15)*thin*fw*fw*vis+vec3(.020,.026,.032)*pow(gz,3.)*fw*fw*fw*vis);
    // ice: how dull it is changes from place to place. Clear patches mirror the riders and trees near the plane under the skis, and the sky
    float ice=smoothstep(.16,.50,glaze)*(1.-FRESH)*(1.-smoothstep(60.,160.,t)); if(ice>0.&&uFx>0.){ float dull=sat(.40-.32*ice+.20*d3.w*g3+.16*d5.z*g5+.25*rib); vec3 Nr=normalize(vec3(-(sl3.xy+pk.yz+det*.10*rough+.35*ts).x,1.,-(sl3.xy+pk.yz+det*.10*rough+.35*ts).y)), rr=reflect(rd,Nr); rr.y=abs(rr.y); vec3 m=envMap(rr,dull); float F=min(.5,.02+.98*pow(1.-max(dot(Nr,-rd),0.),5.));
      vec4 q=uMirrorM*vec4(vP,1.); if(q.w>.1){ vec2 g=q.xy/q.w*.5+.5+(Nr.xz-normalize(vec3(-sN.x,1.,-sN.y)).xz)*.16; vec2 b=min(g,1.-g); vec4 z=textureLod(uMirror,g,dull*4.5); m=mix(m,z.rgb/max(z.a,.05),sat(z.a)*smoothstep(0.,.06,min(b.x,b.y))*(1.-smoothstep(9.,26.,length(dl)))); }
      c=mix(c,m,uFx*ice*(1.-dull)*(.12+.62*F)); } }
  ` : ''}col=c;
  ${M.rocky ? 'float rk=ins>0.?1.-texture(uMask,u).a:0.; if(rk>.02) col=mix(col,rockLit(p,sl3.xy,rd,t,fp,vis,ao),rockMask(p,rk,fp,length(sl3.xy),cav));' : ''}
  ${M.roads ? 'if(tar>.05){ float d=.6*d2.z+.5*d1.z+.35*d3.z*g3, on=smoothstep(.42,.62,tar+.10*d); vec3 T=normalize(vec3(-sl3.x,1.,-sl3.y)), a=mix(vec3(.052,.053,.057),vec3(.20,.195,.19),sat(.22+.5*d+.9*(1.-smoothstep(.55,.95,tar)))); col=mix(col,sunShade(T,a,rd,.02,0.,.03,20.,0.)*vis+a*skyAmb(T)+a*lamps(vP,T,0.),on); }' : ''} // tar, grey with salt and grit towards its edges
  float far=max(1.-ins,smoothstep(1500.,2700.,t)*sat(can*1.4)); ${M.lakes ? 'far=max(far,1.-smoothstep(.030,.080,hk.x)); ' : ''}if(far>0.) col=mix(col,hillLit(p,hs,hk,hsun,t,rd),far);
  if(WIND>.5&&t<260.){ vec2 q=vec2(dot(p,vec2(.86,.5))-uTime*11.,dot(p,vec2(-.5,.86))); float s=smoothstep(.45,.95,vn(q*vec2(.10,.9))*.6+vn(q*vec2(.33,2.7)+7.)*.5); col=mix(col,FOG*1.22,s*.60*smoothstep(3.,16.,t)*(1.-smoothstep(120.,260.,t))); } // snow blown along the ground
  outC=vec4(air(col,cameraPosition,rd,t),1.); }`;

// Ski tracks live in a scrolling map that wraps round the skier. r depth, g thrown up edge, b scraped snow
export class Tracks {
  constructor() {
    this.R = 41; this.N = 2048; this.rt = new THREE.WebGLRenderTarget(this.N, this.N, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    U.uTrack.value = this.rt.texture; U.uTrackC.value.z = this.R; this.q = []; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.c = null; this.max = 600;
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.max * 18), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aV', new THREE.BufferAttribute(new Float32Array(this.max * 24), 4).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
      vertexShader: 'in vec4 aV; out vec4 v; void main(){ v=aV; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'precision highp float; in vec4 v; layout(location=0) out vec4 o; void main(){ float x=abs(v.x); float in_=1.-smoothstep(v.w,v.w+.25,x); float lip=smoothstep(v.w,v.w+.18,x)*(1.-smoothstep(.72,1.,x)); o=vec4(in_*v.y,lip*' + (M.polish ? 'min(1.,v.y*(.75+.55*v.z)+.10*v.z)' : 'v.y') + ',in_*v.z,1.); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
  }
  // a..b in metres; w half width; depth 0..1; scrape 0..1
  add(ax, az, bx, bz, w, depth, scrape) { if (this.q.length < 90) this.q.push([ax, az, bx, bz, w, depth, scrape]); }
  render(r, p) {
    const S = 2 * this.R, px = S / this.N, cx = Math.round(p.x / 2) * 2, cz = Math.round(p.z / 2) * 2, old = r.getRenderTarget(), ac = r.autoClear; let dirty = false; this.rt.texture.generateMipmaps = (this.turn = (this.turn ?? -1) + 1) % 3 === 0; // the copies for further off need not be new in every picture
    r.setRenderTarget(this.rt); r.autoClear = false; r.setClearColor(0, 0);
    const wipe = (x0, x1, z0, z1) => { // clear a world rectangle, wrapped
      const N = this.N, f = (a, b) => { let i = Math.round(a / px), j = Math.round(b / px), o = []; while (i < j) { const m = ((i % N) + N) % N, n = Math.min(j - i, N - m); o.push([m, n]); i += n; } return o; };
      for (const [x, w] of f(x0, x1)) for (const [y, h] of f(z0, z1)) { this.rt.scissor.set(x, y, w, h); this.rt.scissorTest = true; r.setRenderTarget(this.rt); r.clear(true, false, false); } this.rt.scissorTest = false; r.setRenderTarget(this.rt); dirty = true; };
    if (!this.c || Math.abs(cx - this.c[0]) >= S || Math.abs(cz - this.c[1]) >= S) { r.clear(true, false, false); dirty = true; }
    else {
      const [ox, oz] = this.c, R = this.R;
      if (cx > ox) wipe(ox + R, cx + R, cz - R, cz + R); else if (cx < ox) wipe(cx - R, ox - R, cz - R, cz + R);
      if (cz > oz) wipe(cx - R, cx + R, oz + R, cz + R); else if (cz < oz) wipe(cx - R, cx + R, cz - R, oz - R);
    }
    this.c = [cx, cz]; U.uTrackC.value.x = cx; U.uTrackC.value.y = cz;
    const P = this.g.attributes.position, A = this.g.attributes.aV; let n = 0;
    const put = (x, z, a, d, s, c) => { P.setXYZ(n, x, z, 0); A.setXYZW(n, a, d, s, c); n++; };
    for (const [ax, az, bx, bz, w, d, s] of this.q) {
      const L = Math.hypot(bx - ax, bz - az); if (L < 1e-4) continue; const e = w * 2.1, nx = -(bz - az) / L * e, nz = (bx - ax) / L * e, ex = (bx - ax) / L * .03, ez = (bz - az) / L * .03;
      const X = v => (v / S - Math.floor(ax / S)) * 2 - 1, Z = v => (v / S - Math.floor(az / S)) * 2 - 1, c = [[X(ax - ex + nx), Z(az - ez + nz), 1], [X(ax - ex - nx), Z(az - ez - nz), -1], [X(bx + ex + nx), Z(bz + ez + nz), 1], [X(bx + ex - nx), Z(bz + ez - nz), -1]];
      const lo = Math.min(...c.map(q => q[0])), hi = Math.max(...c.map(q => q[0])), lz = Math.min(...c.map(q => q[1])), hz = Math.max(...c.map(q => q[1]));
      for (const ox of lo < -1 ? [0, 2] : hi > 1 ? [0, -2] : [0]) for (const oz of lz < -1 ? [0, 2] : hz > 1 ? [0, -2] : [0]) if (n < this.max * 6 - 6) for (const i of [0, 1, 2, 2, 1, 3]) put(c[i][0] + ox, c[i][1] + oz, c[i][2], d, s, .48);
    }
    if (n) { this.g.setDrawRange(0, n); P.needsUpdate = A.needsUpdate = true; r.render(this.scene, this.cam); dirty = true; } this.q.length = 0;
    r.setRenderTarget(old); r.autoClear = ac; return dirty;
  }
}

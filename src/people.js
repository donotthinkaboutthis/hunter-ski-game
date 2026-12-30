// Everyone on the hill, you included. One picture of all their bones lives in a texture, so a hundred riders cost a handful of draw calls.
import * as THREE from '../vendor/three.module.js';
import { material } from './light.js';
import { BONES, rig } from './rider.js';
import { M, lerp } from './world.js';

const COL = 72, ROWS = 1280, LODS = [0, 1, 2];
const VERT = /* glsl */`in vec4 aN,aI,aW; in vec4 aT; in vec2 aR; uniform highp sampler2D uT; out vec3 vP,vN,vQ; out float vO; flat out vec3 vA,vA2; flat out vec4 vK,vS0,vS1;
vec4 T(int x){ return texelFetch(uT,ivec2(x,int(aR.x+.5)),0); }
void main(){ int k=int(position4.w+.5); vec4 F=T(68); if((k==12&&F.x<.5)||((k==4||k==6)&&F.x>.5)||((k==7||k==14)&&F.y<.5)){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec4 v=vec4(position4.xyz*1e-4,1.),a=vec4(0.),b=a,c=a; for(int i=0;i<4;i++){ float w=aW[i]; if(w<=0.) continue; int j=int(aI[i]+.5)*3; a+=w*T(j); b+=w*T(j+1); c+=w*T(j+2); }
  vec3 p=vec3(dot(a,v),dot(b,v),dot(c,v)), n=vec3(dot(a.xyz,aN.xyz),dot(b.xyz,aN.xyz),dot(c.xyz,aN.xyz)); float s=sin(aT.w),q=cos(aT.w); p.xz=vec2(q*p.x+s*p.z,-s*p.x+q*p.z); n.xz=vec2(q*n.x+s*n.z,-s*n.x+q*n.z);
  vS0=T(70); vS1=T(71); vP=p+aT.xyz; vN=n; vQ=v.xyz; vO=aN.w*2.; vec4 c0=T(60),c1=T(61); vK=vec4(float(k),F.z,c0.w,aR.y);
  if(k==0){ vA=c0.rgb; vA2=c1.rgb; } else if(k==1){ vA=T(62).rgb; vA2=c0.rgb; } else if(k==4||k==12){ vA=T(63).rgb; vA2=c0.rgb; } else if(k==6){ vA=vec3(.75); vA2=c0.rgb; } else if(k==8||k==11){ vA=T(64).rgb; vA2=T(65).rgb; } else if(k==10){ vA=T(66).rgb; vA2=T(67).rgb; } else if(k==15){ vA=T(69).rgb; vA2=vA; } else { vA=k==3?vec3(.024,.027,.034):k==7?vec3(.018,.020,.025):vec3(.010,.011,.013); vA2=vA; }
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`.replace(/position4/g, 'aP').replace('in vec4 aN', 'in vec4 aP,aN');
const FRAG = /* glsl */`in vec3 vP,vN,vQ; in float vO; flat in vec3 vA,vA2; flat in vec4 vK,vS0,vS1;
const vec3 INK[6]=vec3[6](vec3(1.,.102,0.),vec3(0.,.392,1.),vec3(.159,.631,0.),vec3(1.,.014,.275),vec3(1.,.552,0.),vec3(.254,.045,1.));
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z)*2.-1.; }
vec3 bump(vec3 n,vec3 p,float f,float a){ float e=.35,c=vn(p*f); vec3 g=vec3(vn(p*f+vec3(e,0,0))-c,vn(p*f+vec3(0,e,0))-c,vn(p*f+vec3(0,0,e))-c)/e; g-=n*dot(n,g); return normalize(n-g*a); }
vec3 envm(vec3 d){ ${M.polish ? `if(uFx>.5) return envMap(d,.12)+SUNC*pow(max(dot(d,uSun),0.),300.)*4.; ` : ''}float y=d.y; vec3 s=mix(vec3(.62,.76,.98),vec3(.10,.24,.60),1.-exp(-max(y,0.)*3.)); return mix(vec3(1.5,1.5,1.55)*BNC1/vec3(1.34,1.24,1.14),s*AMB1/vec3(.385,.495,.700),smoothstep(-.06,.04,y))+SUNC*pow(max(dot(d,uSun),0.),300.)*6.; }
float line(float x,float w){ return 1.-smoothstep(w*.5,w*1.5,abs(x)); }
void main(){ vec3 V=vP-cameraPosition; float t=length(V); vec3 rd=V/t, N=normalize(vN), q=vQ, alb=vA; if(!gl_FrontFacing) N=-N; float spec=.03,gloss=10.,sheen=.10,wrap=.12,fr=0.,ao=vO; int k=int(vK.x+.5); float fine=1.-smoothstep(7.,20.,t), mid=1.-smoothstep(18.,50.,t);
  if(k==0){ int st=int(vK.y+.5); float sl=max(0.,abs(q.x)-.195), arm=sl/.616, cut=q.y+.05*abs(q.x)-(q.z<0.?.02:0.); // jacket: shell with taped seams, pockets and a zip
    if(st==0) alb=mix(vA,vA2,smoothstep(1.372,1.376,cut)); else if(st==1) alb=mix(vA,vA2,max(smoothstep(.0,.004,sl)*step(q.y,1.47),0.)); else if(st==2) alb=mix(vA,vA2,smoothstep(-.003,.003,1.17+.55*q.x-q.y)); else if(st==4){ vec2 g=vec2(q.x+.4*abs(q.z)+sl*.3,q.y)/.075; vec2 f=smoothstep(.46,.50,abs(fract(g)-.5)*2.); alb=vA*mix(1.,.36,f.x)*mix(1.,.36,f.y)+vA2*.25*f.x*f.y; }
    alb*=.93+.10*vn(q*14.)*fine+.08*vn(q*3.7);
    float front=step(.02,q.z)*step(abs(q.x),.19), seam=max(line(cut-1.374,.004)*step(float(st),.5),line(abs(q.x)-.195,.004)*step(1.2,q.y)); float hem=vK.z>.5?.735:.795; seam=max(seam,line(q.y-hem-.035,.004));
    float zip=line(q.x,.006)*step(.02,q.z)*step(q.y,1.60), pk=max(line(abs(q.x)-.125-.10*(1.02-q.y),.005)*step(.94,q.y)*step(q.y,1.09),line(q.y-1.335,.005)*step(.055,q.x)*step(q.x,.15))*front; alb*=1.-.45*mid*seam; alb=mix(alb,vec3(.012),.85*mid*max(zip,pk)); alb=mix(alb,vA2*.6,.8*mid*line(arm-.955,.045)*step(.2,sl));
    if(st==3){ float b=arm>.02?sl:q.y, ph=b/.062; float w=abs(fract(ph)-.5)*2.; vec3 ax=arm>.02?normalize(vec3(sign(q.x)*.62,-.78,0.)):vec3(0.,1.,0.); alb*=mix(.55,1.,smoothstep(.0,.22,1.-w)); N=normalize(N+ax*(fract(ph)-.5)*.9*mid); spec=.05; gloss=20.; } // quilted down
    float slope=vN.y; N=bump(N,q,26.,.07*mid); N=bump(N,q,120.,.05*fine); spec=max(spec,.018); sheen=.13; wrap=.16; }
  else if(k==1){ alb*=.90+.16*vn(q*11.)*fine; float s=line(abs(q.x)-.205-.35*max(0.,.8-q.y)*vK.z,.005)*step(abs(q.z),.05); alb*=1.-.35*s*mid; alb=mix(alb,alb*.45,mid*max(line(q.y-.70,.005)*step(.03,q.z),0.)*vK.z); N=bump(N,q,24.,.07*mid); N=bump(N,q,120.,.05*fine); spec=.02; sheen=.085; }
  else if(k==2||k==14){ alb*=.95+.15*vn(q*23.)*fine; N=bump(N,q,70.,.12*fine); spec=.065; gloss=18.; sheen=.06; }
  else if(k==3){ float b=step(.048,abs(abs(q.x)-.12))*step(.045,q.z)*step(.06,q.y); alb=mix(vA,vec3(.33,.34,.36),b*.9); if(q.y<.035) alb=vec3(.03); spec=.12; gloss=50.; sheen=.03; fr=.05; } // hard shell, pale buckles
  else if(k==15){ float sole=1.-smoothstep(.030,.034,q.y); alb=mix(vA*(.9+.2*vn(q*30.)*fine),vec3(.30),sole); alb*=1.-.5*mid*line(fract(q.y*18.)-.5,.16)*step(.10,q.z); spec=.05; gloss=16.; sheen=.07; N=bump(N,q,60.,.08*fine); }
  else if(k==4){ spec=.12; gloss=46.; fr=.05; N=bump(N,q,160.,.02*fine); }
  else if(k==12){ float r=sin(atan(q.x,q.z-.015)*34.); alb=mix(vA,vA2,smoothstep(.0,.004,.008-abs(q.y-1.668)))*(.80+.20*r*fine)*(.9+.2*vn(q*60.)*fine); spec=.0; sheen=.16; wrap=.25; }
  else if(k==5){ alb=vec3(.02,.015,.01); fr=.35; spec=1.2; gloss=220.; sheen=0.; }
  else if(k==6){ alb=mix(vA,vA2,smoothstep(.25,.3,abs(fract(q.x*7.)-.5))); }
  else if(k==7){ alb*=.95+.12*vn(q*17.)*fine; N=bump(N,q,36.,.16*fine); alb=mix(alb,vec3(.11),.6*line(q.y-1.30-.25*q.x*q.x,.003)); spec=.04; sheen=.07; }
  else if(k==10){ float g=smoothstep(1.572,1.576,q.y+.25*abs(q.x)); alb=mix(vA*(.85+.25*vn(q*40.)*fine),vA2,g); if(g>.5){ alb=mix(alb,vec3(.30,.07,.055),line(q.y-1.580,.005)*step(abs(q.x),.022)*step(.05,q.z)*.6); wrap=.35; sheen=.03; } }
  else if(k==13){ alb=mix(vec3(.022),vec3(.20),step(.5,fract(vK.w*7.))*.5); spec=.10; gloss=40.; fr=.03; }
  else if(k==8){ float z=q.z; vec3 top=mix(vA,vec3(.93),smoothstep(.0,.01,sin((z+q.x*1.6)*11.)-.55)); top=mix(top,vA2,smoothstep(.0,.004,abs(q.x)-.024)); top=mix(top,vec3(.05),1.-smoothstep(.13,.135,abs(z+.02))); alb=q.y<.004?vec3(.05):top; spec=.12; gloss=70.; fr=.045; ao=1.; }
  else if(k==11){ // board: base colour, a graphic that differs from rider to rider, pale edge
    vec2 p=q.xz; float m=fract(vK.w*3.7), d; if(m<.33) d=sin(p.y*7.+3.*sin(p.x*14.+vK.w*9.)); else if(m<.66) d=sin(length(vec2(p.x*1.6,p.y-.38))*46.)*step(.0,p.y)+sin((p.y+p.x*2.)*22.)*step(p.y,0.); else d=smoothstep(.02,.0,abs(fract((p.y+abs(p.x)*1.4)*3.4)-.5)-.16)*2.-1.; vec3 top=mix(vA,vA2,smoothstep(-.06,.06,d)); alb=N.y*0.+vQ.y<.0045+max(0.,1.75*pow(max(0.,abs(p.y)-.60),2.))?mix(vA2,vec3(.02),.35):top; spec=.14; gloss=80.; fr=.05; ao=1.-.35*smoothstep(.20,.05,abs(abs(p.y)-.262)); }
  else { alb=vec3(mix(.03,.55,smoothstep(.3,.5,vO))); spec=.3; gloss=50.; fr=.08; ao=1.; }
  if(!gl_FrontFacing&&(k==0||k==1)) alb*=.3;
  // blown snow caught in cloth, thickest low down
  float cl=k==1?.42*smoothstep(.62,.12,q.y):k==3||k==15?.5:k==8?.42:k==11?.36:k==13?.4:k==0?.04:k==2?.08:0.; float dn=vn(q*31.)*.55+vn(q*95.)*.42*mid+vn(q*260.)*.30*fine; float sn=smoothstep(.95-1.05*cl,1.35-1.0*cl,dn+.30*N.y+.25)*step(.001,cl); alb=mix(alb,SNOWA,.85*sn); fr*=1.-sn; spec*=1.-sn;
  // paint from the marker: a blot and a run below it
  for(int i=0;i<2;i++){ vec4 s=i==0?vS0:vS1; if(s.w<.5) continue; vec3 o=q-s.xyz; if(dot(o,o)>.12) continue; float w=.034*vn(q*38.+s.w)+.020*vn(q*90.), d=.092+w-length(o*vec3(1.,.9,.75)), run=min(.010+.004*sin(s.w*7.)-abs(o.x-.022-.006*sin(q.y*40.)),min(-o.y,o.y+.17))-step(.16,abs(o.z))*1.; float a2=smoothstep(-.004,.006,max(d,run)); alb=mix(alb,INK[int(s.w+.5)-1],a2); sn*=1.-a2; spec=mix(spec,.12,a2); gloss=mix(gloss,60.,a2); }
  float vis=sunAt(vP+N*.018+uSun*.02,.0004); if(distance(vP.xz,uFocus.xz)<38.) vis*=smoothstep(0.,.06,bakedWide(vP.xz)); vis*=mix(1.,smoothstep(-.02,.10,dot(N,uSun)),.5);
  vec3 c=sunShade(N,alb,rd,wrap,sn,spec,gloss,sheen)*vis*mix(1.,ao,.35)+alb*snowAmb(N,.25+.6*vis)*ao+alb*lamps(vP,N,1.)*ao; if(fr>0.){ float f=fr+(1.-fr)*pow(1.-max(dot(N,-rd),0.),5.)*.6; c=mix(c,envm(reflect(rd,N))*(k==5?mix(vec3(.20,.17,.17),vec3(.26,.40,.58),smoothstep(1.59,1.67,q.y)):vec3(1.)),f*mix(.4,1.,ao)); }
  ${M.polish ? `{ float e=pow(1.-max(dot(N,-rd),0.),3.); c+=(alb*.55+.05)*e*ao*(SUNC*vis*.42*smoothstep(-.2,.9,dot(rd,uSun))+SKY0*.40); if(k==10&&q.y+.25*abs(q.x)>1.574){ float d=dot(N,uSun); c+=alb*vec3(1.,.28,.14)*SUNC*uFx*.22*smoothstep(-.35,.05,d)*(1.-smoothstep(.05,.45,d)); } } /* light under the skin */ // light from behind draws the outline\n  ` : ''}outC=vec4(air(c,cameraPosition,rd,t),1.); }`;
const col = s => new THREE.Color(s);

export class People {
  constructor() {
    this.d = new Float32Array(COL * ROWS * 4); const t = this.tex = new THREE.DataTexture(this.d, COL, ROWS, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; t.onUpdate = () => { this.all = false; }; this.free = 0; this.group = new THREE.Group(); this.shadow = new THREE.Group(); this.set = {}; this.dirty = []; this.all = true;
    const un = { uT: { value: t } }, mat = material({ vert: VERT, frag: FRAG, side: THREE.DoubleSide, uniforms: un }), sh = material({ vert: VERT, frag: 'void main(){ outC=vec4(1.); }', colorWrite: false, side: THREE.DoubleSide, uniforms: un });
    for (const kind of ['ski', 'board']) for (const lod of LODS) {
      const q = rig().geo[kind + lod], base = { aP: new THREE.BufferAttribute(q.P, 4), aN: new THREE.BufferAttribute(q.N, 4, true), aI: new THREE.BufferAttribute(q.I, 4), aW: new THREE.BufferAttribute(q.W, 4, true) }, ix = new THREE.BufferAttribute(q.F, 1), mk = (m, cap, to) => { const g = new THREE.InstancedBufferGeometry(); for (const k in base) g.setAttribute(k, base[k]); g.setIndex(ix); const T = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage), R = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', T); g.setAttribute('aR', R); g.instanceCount = 0; const o = new THREE.Mesh(g, m); o.frustumCulled = false; to.add(o); return { g, T, R, cap, n: 0, o }; };
      this.set[kind + lod] = mk(mat, lod ? 320 : 8, this.group); if (lod < 2) this.set['s' + kind + lod] = mk(sh, lod ? 90 : 8, this.shadow);
    }
    // from afar a rider's shadow is a dark streak on the snow, pointing away from the sun
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const B = this.blob = { cap: 320, n: 0, g, T: new THREE.InstancedBufferAttribute(new Float32Array(320 * 4), 4).setUsage(THREE.DynamicDrawUsage), R: new THREE.InstancedBufferAttribute(new Float32Array(640), 2).setUsage(THREE.DynamicDrawUsage) }; g.setAttribute('aT', B.T); g.setAttribute('aR', B.R); g.instanceCount = 0;
    const m = new THREE.Mesh(g, material({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, vert: /* glsl */`in vec4 aT; in vec2 aR; out vec2 u; out vec3 vP; out float vD; void main(){ vec3 n=normalize(vec3(-aR.x,1.,-aR.y)), d=-uSun; d=d-n*dot(d,n)/max(.08,dot(-uSun,-n))*0.-n*dot(d,n); float L=min(5.5,1.65*aT.w*length(d)/max(.16,dot(uSun,n))); d=normalize(d); vec3 s=normalize(cross(n,d)); u=position.xy; vP=aT.xyz+n*.05+s*position.x*.62+d*(position.y*(L+.4)-.2); vD=distance(cameraPosition,vP); vec4 p=projectionMatrix*viewMatrix*vec4(vP,1.); p.z-=p.w*min(.0006,.00002*vD); gl_Position=p; }`,
      frag: /* glsl */`in vec2 u; in vec3 vP; in float vD; void main(){ float y=u.y, w=mix(.62,.34,smoothstep(.05,.16,y))*mix(1.,.55,smoothstep(.80,.98,y)), s=min(.25,vD*.004); float a=(1.-smoothstep(w-s-.1,w+s,abs(u.x)))*smoothstep(0.,.05,y)*(1.-smoothstep(.94,1.,y))*smoothstep(27.,38.,distance(vP.xz,uFocus.xz))*smoothstep(.1,.6,bakedSun(vP.xz))*(1.-smoothstep(300.,700.,vD)); outC=vec4(mix(vec3(1.),vec3(.30,.38,.55),a*.92*DIRECT*(FOGD>0.?exp(-vD*FOGD):1.)),1.); }` })); m.frustumCulled = false; m.renderOrder = 30; this.group.add(m); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sp = new THREE.Sphere(new THREE.Vector3(), 1.6);
  }
  get room() { return ROWS - this.free; }
  // a row in the texture for one more person
  add(p, look) { p.row = this.free++; p.kind = p.fig?.kind ?? p.kind; p.seed = (Math.sin(p.row * 91.7) * 43758.5) % 1; p.seed = Math.abs(p.seed); this.dress(p, look); return p; }
  dress(p, l) {
    const o = p.row * COL * 4, c = (i, s, w = 0, sat = 1) => { const q = col(s), l = (q.r + q.g + q.b) / 3, f = v => (l + (v - l) * sat) * lerp(.80, 1, sat); this.d.set([f(q.r), f(q.g), f(q.b), w], o + i * 4); }; p.kind = p.fig?.kind ?? p.kind;
    c(60, l.jacket[0], p.kind === 'board' ? 1 : 0, .62); c(61, l.jacket[1], 0, .62); c(62, l.pants, 0, .7); c(63, l.hat ?? l.helmet, 0, .7); c(64, l.ski[0], 0, .7); c(65, l.ski[1], 0, .7); c(66, l.buff ?? '#1b1c20', 0, .6); c(67, l.skin ?? '#c98f6f', 0, .72); this.d.set([l.hat ? 1 : 0, l.pack ? 1 : 0, l.cut ?? 0, 0], o + 68 * 4); c(69, l.boots ?? '#3a3732'); this.dirty.push(p.row);
  }
  // bones go in relative to where the rider stands, so a rider can glide on between two poses
  write(p, B, x, y, z) { const d = this.d, at = p.at ??= [0, 0, 0]; at[0] = x; at[1] = y; at[2] = z; if (p.fig) p.fig.p = p; let o = p.row * COL * 4; for (let i = 0; i < BONES; i++) { const e = B[i].elements; for (let r = 0; r < 3; r++) { d[o++] = e[r]; d[o++] = e[4 + r]; d[o++] = e[8 + r]; d[o++] = e[12 + r] - (r ? r === 1 ? y : z : x) * (e[15] ? 1 : 0); } } this.dirty.push(p.row); }
  // up to two blots of paint a person, the older one gives way
  stain(p, q, c) { const i = p.spot = ((p.spot ?? 1) + 1) % 2; this.d.set([q.x, q.y, q.z, c + 1], (p.row * COL + 70 + i) * 4); this.dirty.push(p.row); }
  clean(p) { if (p.spot === undefined) return; p.spot = undefined; this.d.fill(0, (p.row * COL + 70) * 4, (p.row * COL + 72) * 4); this.dirty.push(p.row); }
  begin(cam, eye, q) { for (const k in this.set) this.set[k].n = 0; this.blob.n = 0; this.eye = eye; this.cp = cam.position; this.k = 1 / Math.tan(cam.fov * Math.PI / 360) * .47; this.far = 420 + 420 * q; this.mid = 60 + 70 * q; this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
  put(s, p, x, y, z, a) { if (s.n >= s.cap) return; const i = s.n++; s.T.array.set([x, y, z, a], i * 4); s.R.array[i * 2] = p.row; s.R.array[i * 2 + 1] = p.seed; }
  // yaw turns people who were posed facing +z, like those on a chair
  draw(p, x, y, z, yaw = 0, slope = null, lod = null, ghost = false) {
    const c = this.cp, d = Math.hypot(x - c.x, y - c.y, z - c.z) / this.k; if (d > this.far) return false; this.sp.center.set(x, y + .8, z); const e = Math.hypot(x - this.eye.x, z - this.eye.z), l = lod ?? (d < 6.5 ? 0 : d < this.mid ? 1 : 2);
    if (e < 48) this.put(this.set['s' + p.kind + Math.min(l, 1)], p, x, y, z, yaw); if (ghost || !this.fr.intersectsSphere(this.sp)) return false; const s = this.set[p.kind + l]; if (l === 0 && s.n >= s.cap) this.put(this.set[p.kind + 1], p, x, y, z, yaw); else this.put(s, p, x, y, z, yaw);
    const b = this.blob; if (slope && e > 27 && b.n < b.cap) { const i = b.n++; b.T.array.set([x, y, z, 1], i * 4); b.R.array[i * 2] = slope[0]; b.R.array[i * 2 + 1] = slope[1]; } return true;
  }
  end() {
    for (const s of [...Object.values(this.set), this.blob]) { s.g.instanceCount = s.n; if (s.o) s.o.visible = s.n > 0; if (!s.n) continue; s.T.clearUpdateRanges(); s.T.addUpdateRange(0, s.n * 4); s.R.clearUpdateRanges(); s.R.addUpdateRange(0, s.n * 2); s.T.needsUpdate = s.R.needsUpdate = true; }
    if (!this.dirty.length) return; const rows = new Set(this.dirty); if (rows.size > 80) this.all = true; if (this.all) this.tex.clearUpdateRanges(); else for (const r of rows) this.tex.addUpdateRange(r * COL * 4, COL * 4); this.tex.needsUpdate = true; this.dirty.length = 0;
  }
}

// Lifts on their mapped lines, buildings on their real footprints, snow guns, trail signs and other skiers.
import * as THREE from '../vendor/three.module.js';
import { material } from './light.js';
import { clamp, H, W } from './world.js';
import { Skier, OUTFITS } from './skier.js';
import { Ride, DT, wrap } from './ride.js';
import { Builder, Plan, MAT, lin, SNOW } from './build.js';
import { lodges, row } from './lodges.js';

const FR = /* glsl */`in vec3 vP,vN; in vec4 vC,vW; in vec2 vU;
float vn2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 rubble(vec2 p,out float joint,out vec2 tilt){ p+=vec2(vn2(p*2.3),vn2(p*2.3+9.))*.16; vec2 q=p/vec2(.44,.23), i=floor(q), f=q-i; float a=9.,b=9.; vec2 id=i,c=vec2(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), n=i+g; float z=h21(n+91.); vec2 o=g+vec2(h21(n),h21(n+37.))*.9+.05-f; float d=(max(abs(o.x),abs(o.y))+.45*length(o))-.22*z; if(d<a){ b=a; a=d; id=n; c=o; } else b=min(b,d); }
  joint=smoothstep(.0,.09,b-a); tilt=c*(.4+.6*h21(id+19.))+(vec2(vn2(p*31.),vn2(p*31.+7.))-.5)*.8; float h=h21(id+11.), s=h21(id+3.); return mix(mix(vec3(.17,.135,.10),vec3(.36,.30,.23),h),mix(vec3(.24,.15,.10),vec3(.23,.225,.21),s),step(.55,s))*(.72+.45*h21(id+7.))*(.8+.4*vn2(p*24.)); }
void main(){ vec3 V=vP-cameraPosition; float t=length(V); vec3 rd=V/t,N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 alb=vC.rgb; float k=floor(vC.w+.5),spec=.05,gl=20.,sn=0.,A=1.,ao=1.; vec2 fw=fwidth(vU)+1e-5; vec3 add=vec3(0.); vec3 T=normalize(vec3(-N.z,0.,N.x)+vec3(1e-5,0.,0.));
  if(k==1.){ // town houses: boards and rows of windows
    float b=fract(vU.y/.28); alb*=mix(.80,1.,smoothstep(0.,.12,b)); vec2 q=vec2(fract(vU.x/3.2),fract(vU.y/3.)); vec2 e=abs(q-vec2(.5,.52)); float fr=step(max(e.x*3.2,e.y*3.),.80)*step(.9,vU.y), gs=step(max(e.x*3.2-.0,e.y*3.),.70)*step(.9,vU.y); float h=h21(floor(vec2(vU.x/3.2,vU.y/3.))+floor(vP.xz/40.));
    alb=mix(alb,vec3(.42),fr); if(gs>.5){ vec3 r=reflect(rd,N); alb=mix(vec3(.10,.15,.22),vec3(.34,.45,.60),sat(r.y*.8+.15)); alb=mix(alb,vec3(1.5,1.05,.55),step(.86,h)*.4); spec=.6; gl=200.; } }
  else if(k==2.) sn=1.;
  else if(k==3.) spec=.35;
  else if(k==4.){ float j,f=sat((max(fw.x,fw.y)-.05)*6.); vec2 q; vec3 s=rubble(vU,j,q); alb=mix(mix(vec3(.13,.12,.105),s,j),vec3(.225,.18,.135),f)*(vC.rgb/vec3(.159,.105,.060)); N=normalize(N-(T*q.x+vec3(0.,1.,0.)*q.y)*.42*(1.-f)); }
  else if(k==5.){ // glazing: frame, bars, dim rooms behind and the bright hill in front
    vec2 q=vU, e=min(q,vW.xy-q), c=(vW.xy-.2)/vW.zw, g=mod(q-.1,c), m=min(g,c-g); float f=max(fw.x,fw.y); float bar=max(1.-smoothstep(.09-f*.5,.09+f*.5,min(e.x,e.y)),(1.-smoothstep(.028-f*.4,.028+f,min(m.x,m.y)))/(1.+f*7.)); vec2 id=floor((q-.1)/c)+floor(vP.xz*.21)*3.; vec3 r=reflect(rd,N); r.xz+=(vec2(h21(id),h21(id+5.))-.5)*.012;
    float F=.05+.95*pow(1.-max(dot(N,-rd),0.),5.), ridge=.10+.05*sin(atan(r.x,r.z)*4.+1.)+.02*sin(atan(r.x,r.z)*17.); vec3 env=mix(vec3(1.9,1.85,1.8),vec3(.16,.17,.17),smoothstep(-.05,.01,r.y)); env=mix(env,mix(vec3(.62,.80,1.05),vec3(.14,.30,.68),sat(r.y*1.7)),smoothstep(ridge,ridge+.02,r.y)); env+=SUNC*pow(max(dot(r,uSun),0.),900.)*18.;
    float room=h21(floor(vP.xz*.23)+floor(vP.y*.31)*9.); vec3 in_=mix(vec3(.020,.019,.018),vec3(.085,.070,.052),room)*(1.+1.4*sat(q.y/vW.y-.3)); if(vW.y<1.8&&room>.45){ float d=smoothstep(.30,.26,abs(fract(q.x/vW.x)-.5)*-1.+.5)*.75; in_=mix(in_,vec3(.42,.40,.36),d); } in_+=vec3(1.0,.62,.28)*.55*step(.80,room)*smoothstep(.55,.9,q.y/vW.y); add=(in_*.8+env*F*1.15)*(1.-bar); alb=mix(vec3(0.),vC.rgb,bar); spec=.08; ao=mix(1.,.8,1.-bar); }
  else if(k==6.){ float b=fract(vU.y/.17), f=sat(fw.y*7.); alb*=mix(mix(.62,1.03,smoothstep(0.,.22,b)),.95,f)*(.94+.12*h21(vec2(floor(vU.y/.17),floor(vU.x/3.7+h21(vec2(floor(vU.y/.17),3.))*3.)))*(1.-f)); }
  else if(k==7.){ float b=abs(fract(vU.x/.32)-.5)*2., f=sat(fw.x*4.); alb*=mix(mix(.70,1.02,smoothstep(.04,.22,1.-b)),.95,f); }
  else if(k==8.){ // rail with uprights
    float h=vW.x, f=max(fw.x,fw.y), b=abs(fract(vU.x/.13)-.5)*.13; float up=mix(1.-smoothstep(.018-fw.x*.5,.018+fw.x*.5,b),.30,sat(fw.x*9.)), top=smoothstep(h-.10-fw.y,h-.10+fw.y,vU.y), lo=(1.-smoothstep(.13-fw.y,.13+fw.y,vU.y))*smoothstep(.07-fw.y,.07+fw.y,vU.y), p=1.-smoothstep(.055,.055+fw.x,abs(fract(vU.x/1.9+.5)-.5)*1.9); A=max(max(up*step(.1,vU.y),top),max(lo,p)); if(A<.04) discard; }
  else if(k==9.){ vec2 b=vU/vec2(.4,.2); b.x+=.5*floor(mod(b.y,2.)); vec2 g=abs(fract(b)-.5); float f=sat(max(fw.x*3.,fw.y*5.)); alb*=mix(mix(1.,.74,max(smoothstep(.46,.49,g.x),smoothstep(.42,.48,g.y)))*(.9+.2*h21(floor(b))),.95,f); }
  if(k!=5.&&k!=8.){ ao=mix(.42,1.,sat(vW.x/1.5+.0)); ao*=1.; }
  if(N.y>.55&&k<.5){ sn=smoothstep(.55,.8,N.y)*.9; alb=mix(alb,SNOWA,sn); }
  bool wall=k>.5&&k!=3.; float d=distance(vP.xz,uFocus.xz), q=smoothstep(27.,38.,d); float vis=q<1.?liveShadow(vP+N*.06,.0009):0.; if(q>0.) vis=mix(vis,wall?baseSun(vP+N*.12,.0006):min(bakedSun(vP.xz),baseSun(vP+N*.12,.0006)),q);
  vec3 c=sunShade(N,alb,rd,sn*.08,sn,spec,gl,.02)*vis+alb*snowAmb(N,.55)*mix(1.,.85,sn)*ao+add; outC=vec4(air(c,cameraPosition,rd,t),A); }`;
const VS = 'in vec3 aN; in vec4 aC,aW; out vec3 vP,vN; out vec4 vC,vW; out vec2 vU; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=aN; vC=aC; vU=uv; vW=aW; gl_Position=projectionMatrix*viewMatrix*p; }';
const VI = 'in vec3 aN; in vec4 aC,aW; in vec4 aT; out vec3 vP,vN; out vec4 vC,vW; out vec2 vU; void main(){ vW=aW; float c=cos(aT.w),s=sin(aT.w); vec3 q=vec3(position.x*c+position.z*s,position.y,-position.x*s+position.z*c); vP=q+aT.xyz; vN=vec3(aN.x*c+aN.z*s,aN.y,-aN.x*s+aN.z*c); vC=aC; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }';
const I4 = new THREE.Matrix4(), STEEL = lin('#8d949b'), DARK = lin('#2b2f34');

export class Props {
  constructor(world) {
    this.w = world; this.group = new THREE.Group(); this.shadow = new THREE.Group(); this.mat = material({ vert: VS, frag: FR, side: THREE.DoubleSide, alphaToCoverage: true }); this.imat = material({ vert: VI, frag: FR, side: THREE.DoubleSide }); this.smat = material({ vert: VS, frag: 'in vec3 vP; void main(){ outC=vec4(1.); }', colorWrite: false, side: THREE.DoubleSide });
    this.cells = new Map(); this.buildings(); this.lifts(); this.guns(); this.signs(); for (const b of this.cells.values()) this.mesh(b.geo());
  }
  at(x, z) { const k = (x / 400 | 0) + (z / 400 | 0) * 32; let b = this.cells.get(k); if (!b) this.cells.set(k, b = new Builder()); return b; }
  mesh(g, shadow = true) { const m = new THREE.Mesh(g, this.mat); this.group.add(m); if (shadow) this.shadow.add(new THREE.Mesh(g, this.smat)); return m; }
  buildings() {
    const w = this.w, pal = ['#6b4a34', '#8a8378', '#5c6a70', '#a89a83', '#7a3d2c', '#c9c2b4', '#3f4a44', '#8c6b45'].map(lin), SN = SNOW, made = lodges((x, z) => this.at(x, z)), ends = w.info.lifts.flatMap(l => [l.p[0], l.p.at(-1)]);
    for (const b of w.info.buildings) {
      let p = b.p, n = p.length, A = 0, cx = 0, cz = 0; for (let i = 0; i < n; i++) { const [x, z] = p[i], [u, v] = p[(i + 1) % n]; A += x * v - u * z; cx += x / n; cz += z / n; } if (A < 0) p = [...p].reverse(); A = Math.abs(A) / 2; let lo = 1e9; for (const [x, z] of p) lo = Math.min(lo, w.height(x, z)); lo -= .6; const B = this.at(cx, cz), col = b.n && /Lodge/.test(b.n) ? lin('#7b4f2e') : pal[Math.abs(Math.round(cx * 7 + cz * 13)) % pal.length], big = A > 500 || n > 8;
      if (!made(b) && !(n === 4 && ends.some(q => Math.hypot(q[0] - cx, q[1] - cz) < 8))) { if (cx > 2160 && cx < 2360 && cz > 1120 && cz < 1240 && n > 9) row(B, b, w, lin('#5d3826'), lin('#5b534c')); else this.house(B, b, p, n, lo, big, col, SN); }
      if (cz > 900 && cx > 800) for (let i = 0; i < n; i++) { const [x, z] = p[i], [u, v] = p[(i + 1) % n], L = Math.hypot(u - x, v - z); for (let t = 0; t < L; t += 1.6) w.addPost(x + (u - x) * t / L, z + (v - z) * t / L, .9, 'building'); }
    }
  }
  house(B, b, p, n, lo, big, col, SN) {
    let e = lo + .6 + (big ? Math.max(3.2, b.h - .5) : clamp(b.h * .62, 2.6, 9)), s = 0;
      for (let i = 0; i < n; i++) { const [x, z] = p[i], [u, v] = p[(i + 1) % n], L = Math.hypot(u - x, v - z); B.quad([x, lo, z], [u, lo, v], [u, e, v], [x, e, z], col, [[s, 0], [s + L, 0], [s + L, e - lo], [s, e - lo]], 1); s += L; }
      if (big) { const sh = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(...q)), []); for (const [a, c, d] of sh) B.tri([p[a][0], e + .35, p[a][1]], [p[c][0], e + .35, p[c][1]], [p[d][0], e + .35, p[d][1]], SN, undefined, 2); for (let i = 0; i < n; i++) { const [x, z] = p[i], [u, v] = p[(i + 1) % n]; B.quad([x, e, z], [u, e, v], [u, e + .35, v], [x, e + .35, z], SN, undefined, 2); } }
      else { // gable over the box that fits the longest wall
        let bi = 0, bl = 0; for (let i = 0; i < n; i++) { const L = Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1]); if (L > bl) { bl = L; bi = i; } } const ux = (p[(bi + 1) % n][0] - p[bi][0]) / bl, uz = (p[(bi + 1) % n][1] - p[bi][1]) / bl; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, z] of p) { const a = x * ux + z * uz, c = -x * uz + z * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, c); b1 = Math.max(b1, c); }
        const o = .45, r = e + (b1 - b0) * .36, Q = (a, y, c) => [a * ux - c * uz, y, a * uz + c * ux], m = (b0 + b1) / 2; for (const t of [0, .28]) { const c = t ? SN : DARK, k = t ? 2 : 0; B.quad(Q(a0 - o, e - .15 + t, b0 - o), Q(a1 + o, e - .15 + t, b0 - o), Q(a1 + o, r + t, m), Q(a0 - o, r + t, m), c, undefined, k); B.quad(Q(a1 + o, e - .15 + t, b1 + o), Q(a0 - o, e - .15 + t, b1 + o), Q(a0 - o, r + t, m), Q(a1 + o, r + t, m), c, undefined, k); }
        for (const a of [a0, a1]) B.tri(Q(a, e, b0), Q(a, e, b1), Q(a, r, m), col, undefined, 0); }
  }
  lifts() {
    const w = this.w; this.lines = []; const chair = new Builder();
    { const b = chair, S = 1.5; b.tube(I4, [0, 0, 0], [0, -2.1, 0], .035, .035, STEEL, 5); b.tube(I4, [-S, -2.1, 0], [S, -2.1, 0], .035, .035, STEEL, 5); b.box(I4, 0, -3.05, .12, S, .05, .24, DARK); b.box(I4, 0, -2.62, -.16, S, .32, .035, DARK); for (const x of [-S, S]) b.tube(I4, [x, -2.1, 0], [x, -3.05, -.05], .03, .03, STEEL, 5); }
    const cg = chair.geo(), all = [];
    for (const l of w.info.lifts) {
      const chairlift = l.p.length > 2; if (!chairlift || l.p[0][0] < 0) { if (l.p[0][0] < 0) { } else continue; } let pts = l.p.filter(q => q[0] > 6 && q[0] < W - 6 && q[1] > 6 && q[1] < H - 6); if (pts.length < 3) continue; const top = [];
      pts.forEach(([x, z], i) => {
        const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)], yaw = Math.atan2(bx - ax, bz - az), g = w.height(x, z), end = i === 0 || i === pts.length - 1; let h = 10.5; if (!end) for (const t of w.info.towers) if (Math.hypot(t[0] - x, t[1] - z) < 7) h = clamp(t[2] - .5, 8, 14); if (end) h = 5.2;
        const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, g, z), B = this.at(x, z); top.push([x, g + h, z, yaw]);
        if (end) { this.terminal(B, m, i ? -1 : 1, /Flyer|Express/.test(l.n), l.n === 'Kaatskill Flyer' ? '#3f5874' : l.n === 'Broadway Express' ? '#6d3a38' : '#4b6354'); for (const q of [-2.6, 2.6]) w.addPost(x + Math.sin(yaw) * q, z + Math.cos(yaw) * q, .5, 'lift tower'); w.addPost(x + Math.cos(yaw) * 6.2, z - Math.sin(yaw) * 6.2, 1.6, 'lift hut'); }
        else { B.tube(m, [0, -.6, 0], [0, h + .5, 0], .36, .26, STEEL, 12); B.box(m, 0, h + .35, 0, 3.5, .15, .16, STEEL); for (const s of [-3, 3]) { B.box(m, s, h + .1, 0, .07, .13, 1.5, DARK); for (let q = -3; q <= 3; q++) B.tube(m, [s - .05, h + .0, q * .42], [s + .05, h + .0, q * .42], .17, .17, DARK, 7); } B.tube(m, [0, -.2, 0], [0, 1.9, 0], .62, .62, lin(l.n === 'Kaatskill Flyer' ? '#1f5fa8' : '#c8641b'), 12); w.addPost(x, z, .62, 'lift tower'); }
      });
      // two sagging ropes and the chairs that ride them
      const path = []; for (const s of [-3, 3]) for (let i = 0; i + 1 < top.length; i++) { const [ax, ay, az, ya] = top[i], [bx, by, bz, yb] = top[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(L / 14)); let q = null; for (let k = 0; k <= n; k++) { const t = k / n, yw = ya, c = [ax + (bx - ax) * t + Math.cos(ya + (yb - ya) * t) * s, ay + (by - ay) * t - L * L * .00042 * 4 * t * (1 - t), az + (bz - az) * t - Math.sin(ya + (yb - ya) * t) * s]; if (q) this.at(c[0], c[2]).tube(I4, q, c, .028, .028, DARK, 4); q = c; if (s < 0 ? k < n || i + 2 === top.length : k < n || i + 2 === top.length) path.push([...c, s]); } }
      const up = path.filter(q => q[3] < 0), dn = path.filter(q => q[3] > 0).reverse(), loop = [...up, ...dn, up[0]], cum = [0]; for (let i = 1; i < loop.length; i++) cum.push(cum[i - 1] + Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1], loop[i][2] - loop[i - 1][2])); const tot = cum.at(-1), gap = 21, n = Math.floor(tot / gap); this.lines.push({ loop, cum, tot, n, gap: tot / n, speed: /Flyer|Express/.test(l.n) ? 4.8 : 2.4, off: all.length }); for (let i = 0; i < n; i++) all.push(0);
    }
    const g = new THREE.InstancedBufferGeometry(); for (const k in cg.attributes) g.setAttribute(k, cg.attributes[k]); this.chairs = new THREE.InstancedBufferAttribute(new Float32Array(all.length * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', this.chairs); g.instanceCount = all.length; const m = new THREE.Mesh(g, this.imat); m.frustumCulled = false; this.group.add(m);
  }
  // where a lift turns round. m looks along the line, d is the way to the first tower
  terminal(B, m, d, big, tint) {
    const T = lin(tint), PALE = lin('#c3c8cc'), W = [[-3.7, 4.75], [3.7, 4.75], [4.0, 5.3], [3.6, 6.5], [2.4, 7.15], [-2.4, 7.15], [-3.6, 6.5], [-4.0, 5.3]], P = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(m); return [v.x, v.y, v.z]; };
    if (big) { // long rounded cover of a fast lift, open below where the chairs pass
      const z = [-4.6, -3.4, 9.4, 10.6].map(q => q * d), k = [.72, 1, 1, .72], ring = j => W.map(([x, y]) => P(x * k[j], 5.7 + (y - 5.7) * (k[j] + 1) / 2, z[j])); for (let j = 0; j < 3; j++) { const a = ring(j), b = ring(j + 1); for (let i = 0; i < 8; i++) { const n = (i + 1) % 8, top = i > 2 && i < 6; B.quad(a[i], a[n], b[n], b[i], i === 0 ? DARK : j === 1 && i !== 2 && i !== 6 ? PALE : T, undefined, top ? 2 : 3); } } for (const j of [0, 3]) { const a = ring(j); for (let i = 1; i < 7; i++) B.tri(a[0], a[i], a[i + 1], T, undefined, 3); }
      for (const q of [.6, 7]) { B.tube(m, [0, -.6, q * d], [0, 4.8, q * d], .52, .46, STEEL, 12, 3); B.box(m, 0, 4.55, q * d, 2.9, .2, .35, STEEL, 3); } for (const s of [-3, 3]) for (let q = 0; q < 9; q++) B.tube(m, [s - .06, 4.68, (q * 1.3 - 1.6) * d], [s + .06, 4.68, (q * 1.3 - 1.6) * d], .24, .24, DARK, 7);
    } else { B.box(m, 0, 5.75, 1.2 * d, 1.5, .55, 2.6, T, 3); B.box(m, 0, 6.42, 1.2 * d, 1.7, .12, 2.8, SNOW, 2); for (const q of [-.4, 3]) B.tube(m, [0, -.6, q * d], [0, 5.3, q * d], .34, .30, STEEL, 10, 3); B.box(m, 0, 5.1, 2 * d, .22, .16, 4.4, STEEL, 3); }
    for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283, c = (k + 1) / 20 * 6.283; B.tube(m, [Math.cos(a) * 3, 4.62, Math.sin(a) * 3], [Math.cos(c) * 3, 4.62, Math.sin(c) * 3], .10, .10, DARK, 5); if (k % 4 === 0) B.tube(m, [0, 4.62, 0], [Math.cos(a) * 3, 4.62, Math.sin(a) * 3], .07, .07, STEEL, 5); } B.tube(m, [0, 4.3, 0], [0, 5, 0], .4, .4, DARK, 10);
    const O = new THREE.Vector3().setFromMatrixPosition(m), yaw = Math.atan2(m.elements[8], m.elements[10]), A = new Plan(B, [O.x + Math.cos(yaw) * 6.4, O.z - Math.sin(yaw) * 6.4], [O.x + Math.cos(yaw) * 6.4 + Math.sin(yaw), O.z - Math.sin(yaw) * 6.4 + Math.cos(yaw)]), g = O.y, c = lin('#7b6650'), tr = lin('#d9d3c4'); // the operator's hut
    for (const F of [A.face(-1.5, 1.3, 1.5, 1.3), A.face(1.5, 1.3, 1.5, -1.3), A.face(1.5, -1.3, -1.5, -1.3), A.face(-1.5, -1.3, -1.5, 1.3)]) { F.panel(0, F.L, g - .8, g + 2.6, c, MAT.lap); F.glass(.3, g + 1.05, F.L - .6, 1.25, 2, 1, tr); } A.gable('s', -1.5, 1.5, -1.3, 1.3, g + 2.6, g + 3.5, lin('#4a4038'), { ov: .45, end: .4, th: .14, sn: .2 }); for (const F of [A.face(1.5, 1.3, 1.5, -1.3), A.face(-1.5, -1.3, -1.5, 1.3)]) F.poly([[0, g + 2.6], [2.6, g + 2.6], [1.3, g + 3.4]], c, MAT.lap);
  }
  guns() { // tower guns down the edges of the main runs
    const w = this.w, done = []; for (const t of w.info.trails) { let acc = 20, side = 1; for (let i = 0; i + 1 < t.p.length; i++) { const [ax, az] = t.p[i], [bx, bz] = t.p[i + 1], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; for (; acc < L; acc += 52) { const x = ax + dx * acc, z = az + dz * acc; if (x < 700 || z < 700 || x > 2950) continue; let e = 5; while (e < 40 && w.sample(0, x - dz * e * side, z + dx * e * side) > .45) e += 1; if (e >= 40) continue; const px = x - dz * (e - .5) * side, pz = z + dx * (e - .5) * side; if (done.some(q => Math.hypot(q[0] - px, q[1] - pz) < 34)) continue; done.push([px, pz]);
      const m = new THREE.Matrix4().makeRotationY(Math.atan2(dz * side, -dx * side) + Math.PI / 2 + .4).setPosition(px, w.height(px, pz), pz), B = this.at(px, pz); B.tube(m, [0, -.4, 0], [0, 6.4, 0], .07, .055, STEEL, 6); B.tube(m, [0, 6.3, 0], [0, 7.5, 1.7], .045, .04, STEEL, 5); B.tube(m, [0, 7.4, 1.55], [0, 7.7, 2.1], .11, .13, DARK, 8); B.tube(m, [0, 0, 0], [0, 1.5, 0], .16, .16, lin('#e8a013'), 8); B.tube(m, [.35, -.3, 0], [.35, .9, 0], .09, .09, lin('#1f5fa8'), 7); w.addPost(px, pz, .2, 'snow gun'); side *= -1; } acc -= L; } }
  }
  signs() {
    const w = this.w, list = w.info.trails.filter(t => t.p[0][0] > 20 && t.p[0][1] > 20), cols = 4, cw = 512, ch = 128, c = document.createElement('canvas'); c.width = cols * cw; c.height = Math.ceil(list.length / cols) * ch; const g = c.getContext('2d'), P = [], N = [], T = [];
    list.forEach((t, i) => {
      const x = i % cols * cw, y = (i / cols | 0) * ch; g.fillStyle = '#1d4b38'; g.fillRect(x, y, cw, ch); g.strokeStyle = '#e9efe9'; g.lineWidth = 5; g.strokeRect(x + 8, y + 8, cw - 16, ch - 16); symbol(g, t.d, x + 62, y + 64, 27); g.fillStyle = '#fff'; g.textBaseline = 'middle'; let s = 58; do g.font = `600 ${s -= 2}px "Barlow Semi Condensed", Arial Narrow, sans-serif`; while (g.measureText(t.n).width > cw - 150); g.fillText(t.n, x + 118, y + 67);
      const [ax, az] = t.p[0], [bx, bz] = t.p[1], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; let e = 4; while (e < 22 && w.sample(0, ax + dx * 9 - dz * e, az + dz * 9 + dx * e) > .5) e += 1; const px = ax + dx * 9 - dz * (e - 1.5), pz = az + dz * 9 + dx * (e - 1.5), h = w.height(px, pz), rx = -dz, rz = dx, m = new THREE.Matrix4().makeRotationY(Math.atan2(dx, dz)).setPosition(px, h, pz), B = this.at(px, pz); for (const s2 of [-.95, .95]) B.box(m, s2, 1.1, 0, .06, 1.6, .06, lin('#5a4030')); B.box(m, 0, 2.12, .02, 1.25, .32, .03, lin('#173b2c')); w.addPost(px, pz, .5, 'trail sign');
      const q = (a, b) => [px + rx * a - dx * .035, h + 2.12 + b, pz + rz * a - dz * .035], u0 = x / c.width, u1 = (x + cw) / c.width, v1 = 1 - y / c.height, v0 = 1 - (y + ch) / c.height; for (const [p, u, v] of [[q(-1.2, -.3), u0, v0], [q(1.2, -.3), u1, v0], [q(1.2, .3), u1, v1], [q(-1.2, -.3), u0, v0], [q(1.2, .3), u1, v1], [q(-1.2, .3), u0, v1]]) { P.push(...p); N.push(-dx, 0, -dz); T.push(u, v); }
    });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('aN', new THREE.Float32BufferAttribute(N, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
    this.group.add(new THREE.Mesh(ge, material({ side: THREE.DoubleSide, uniforms: { uT: { value: tex } }, vert: 'in vec3 aN; out vec3 vP,vN; out vec2 vU; void main(){ vP=position; vN=aN; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', frag: 'in vec3 vP,vN; in vec2 vU; uniform sampler2D uT; void main(){ vec3 V=vP-cameraPosition; float t=length(V); vec3 rd=V/t, a=texture(uT,vU).rgb; vec3 c=sunShade(vN,a,rd,.1,0.,.05,20.,0.)*bakedSun(vP.xz)+a*snowAmb(vN,.7)*1.3; outC=vec4(air(c,cameraPosition,rd,t),1.); }' })));
  }
  update(t) {
    const A = this.chairs.array; let o = 0; for (const l of this.lines) { let j = 0; const s0 = (t * l.speed) % l.gap; for (let i = 0; i < l.n; i++) { const s = s0 + i * l.gap; while (j + 2 < l.cum.length && l.cum[j + 1] < s) j++; const a = l.loop[j], b = l.loop[j + 1], k = clamp((s - l.cum[j]) / (l.cum[j + 1] - l.cum[j] || 1), 0, 1); A[o++] = a[0] + (b[0] - a[0]) * k; A[o++] = a[1] + (b[1] - a[1]) * k; A[o++] = a[2] + (b[2] - a[2]) * k; A[o++] = Math.atan2(b[0] - a[0], b[2] - a[2]); } } this.chairs.needsUpdate = true;
  }
}
export function symbol(g, d, x, y, r) {
  g.save(); g.translate(x, y); g.lineWidth = r * .12; g.strokeStyle = '#fff'; const D = o => { g.beginPath(); g.moveTo(o, -r); g.lineTo(o + r * .8, 0); g.lineTo(o, r); g.lineTo(o - r * .8, 0); g.closePath(); g.fillStyle = '#0b0c0e'; g.fill(); g.stroke(); };
  if (d === 'easy') { g.beginPath(); g.arc(0, 0, r * .85, 0, 7); g.fillStyle = '#18a058'; g.fill(); g.stroke(); } else if (d === 'expert') { D(-r * .55); D(r * .55); } else if (d === 'advanced') D(0); else { g.fillStyle = '#1b6fd0'; g.fillRect(-r * .78, -r * .78, r * 1.56, r * 1.56); g.strokeRect(-r * .78, -r * .78, r * 1.56, r * 1.56); } g.restore();
}
// Other people on the hill. They follow the mapped trails with the same physics as you.
export class Crowd {
  constructor(world, n) { this.w = world; this.group = new THREE.Group(); this.shadow = new THREE.Group(); this.a = []; const T = world.info.trails.filter(t => t.p.length > 3 && t.p[0][0] > 700 && t.p.every(q => q[1] > 900 && q[0] < 2900)); for (let i = 0; i < n; i++) { const s = new Skier(OUTFITS[1 + i % (OUTFITS.length - 1)]); this.group.add(s.group); this.shadow.add(s.shadow); this.a.push({ s, r: new Ride(world), T, ph: i * 1.7, pace: 7 + (i * 37 % 10) * .7, on: false, acc: 0 }); } this.seed = 5; }
  rnd() { return (this.seed = this.seed * 16807 % 2147483647) / 2147483647; }
  place(a, p) { // somewhere down a trail near the player but out of sight of a sudden pop
    for (let k = 0; k < 14; k++) { const t = a.T[this.rnd() * a.T.length | 0], i = this.rnd() * (t.p.length - 1) | 0, u = this.rnd(), x = t.p[i][0] + (t.p[i + 1][0] - t.p[i][0]) * u, z = t.p[i][1] + (t.p[i + 1][1] - t.p[i][1]) * u, d = Math.hypot(x - p.x, z - p.z); if (d < 70 || d > 420) continue; if (this.w.sample(0, x, z) < .6) continue; a.t = t; a.i = i + 1; a.r.reset(x, z, Math.atan2(t.p[i + 1][0] - x, t.p[i + 1][1] - z)); a.r.state = 'ride'; a.r.spd = 6; a.side = (this.rnd() - .5) * 8; a.on = true; a.s.ready = false; return; } a.on = false;
  }
  update(dt, p, t) {
    for (const a of this.a) {
      const r = a.r, d = a.on ? Math.hypot(r.x - p.x, r.z - p.z) : 1e9; if (d > 480 || (a.on && r.stuck > 4)) this.place(a, p); a.s.group.visible = a.s.shadow.visible = a.on && d < 300; if (!a.on) continue;
      const g = a.t.p[a.i], ex = g[0] - r.x, ez = g[1] - r.z; if (Math.hypot(ex, ez) < 16) { if (++a.i >= a.t.p.length) { let best = null; for (const q of a.T) for (let i = 0; i + 1 < q.p.length; i++) if (q !== a.t && Math.hypot(q.p[i][0] - r.x, q.p[i][1] - r.z) < 32 && this.w.height(...q.p.at(-1)) < r.y - 4) { best = [q, i + 1]; break; } if (best) [a.t, a.i] = best; else { this.place(a, p); continue; } } }
      const want = Math.atan2(ex, ez) + Math.sin(t * .95 + a.ph) * .62, e = wrap(want - r.yaw), inp = { steer: clamp(-e * 1.6, -.85, .85), brake: clamp((r.spd - a.pace) * .16, 0, .7), tuck: 0, jump: false, flip: 0 }; if (d < 9) { const s = Math.sign((p.x - r.x) * -Math.cos(r.dir) + (p.z - r.z) * Math.sin(r.dir)) || 1; inp.steer = -s * .8; }
      a.acc = Math.min(.06, a.acc + dt); while (a.acc >= DT * 2) { r.step(inp); a.acc -= DT * 2; r.events.length = 0; r.step(inp); } r.safe = r.safe > 0 ? r.safe : 0; if (d < 300) a.s.pose(r, this.w, dt);
    }
  }
}

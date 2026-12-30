// Winter sky with high cirrus, painted once into a map, and the film pass that finishes each frame.
import * as THREE from '../vendor/three.module.js';
import { material, SKYF, COMMON, U } from './light.js';
import { M, SUN } from './world.js';
import { REL } from './fx.js';

const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
export class Sky {
  constructor(r) {
    const rt = this.rt = new THREE.WebGLRenderTarget(2048, 1024, { depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const m = material({ depthTest: false, vert: 'out vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', frag: /* glsl */`in vec2 u;
      vec2 g2(vec2 i,float s){ float a=TAU*h21(i+s*19.7); return vec2(cos(a),sin(a)); }
      float gn(vec2 p,float s){ vec2 i=floor(p),f=p-i,w=f*f*f*(f*(f*6.-15.)+10.); return 1.5*mix(mix(dot(g2(i,s),f),dot(g2(i+vec2(1,0),s),f-vec2(1,0)),w.x),mix(dot(g2(i+vec2(0,1),s),f-vec2(0,1)),dot(g2(i+vec2(1,1),s),f-vec2(1,1)),w.x),w.y); }
      void main(){ float az=(u.x-.5)*TAU,v=u.y,y=v*v,h=sqrt(max(0.,1.-y*y)); vec2 p=vec2(sin(az),cos(az))*h/(y+.11); p=vec2(p.x*.86+p.y*.5,-p.x*.5+p.y*.86);
        vec2 w=vec2(gn(p*.7,71.),gn(p*.7,72.)); p+=.32*w; float body=gn(p*vec2(.55,1.1),73.)+.35*gn(p*vec2(1.3,2.9),74.),f=0.,a=.5,sx=1.1,sy=6.5;
        for(int o=0;o<7;o++){ f+=a*gn(vec2(p.x*sx+.4*w.y*sy,p.y*sy),75.+float(o)); a*=.60; sx*=2.; sy*=2.1; }
        float n=0.,b=.55; vec2 q=vec2(az*7.,y*62.); for(int o=0;o<6;o++){ n+=b*gn(q,180.+float(o)); b*=.55; q*=2.05; }
        vec2 s=p*.62; float deck=.5+.34*gn(s+.5*w,31.)+.20*gn(s*2.2,32.)+.12*gn(s*4.6,33.)+.07*gn(s*9.7,34.); // a closed layer of cloud, seen from below
        float ci=smoothstep(-.05,.95,body+1.05*f)*smoothstep(0.,.09,y), bank=smoothstep(.02,.42,n+.12-abs(y-.045)*9.)*smoothstep(.003,.02,y);
        outC=vec4(max(.70*ci,.70*bank),sat(mix(.55+.7*f,.50+1.3*n,bank)),sat(deck),1.); }` });
    const s = new THREE.Scene(); s.add(new THREE.Mesh(quad(), m)); r.setRenderTarget(rt); r.render(s, new THREE.Camera()); r.setRenderTarget(null); U.uSky.value = rt.texture;
    this.mesh = new THREE.Mesh(quad(), material({ depthWrite: false, depthFunc: THREE.LessEqualDepth, uniforms: { uInv: { value: new THREE.Matrix4() } }, vert: 'uniform mat4 uInv; out vec3 vD; void main(){ vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-cameraPosition; gl_Position=vec4(position.xy,1.,1.); }',
      frag: SKYF + /* glsl */`in vec3 vD; uniform sampler2D uSky; float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
        vec3 stars(vec3 d){ vec3 s=vec3(0.); for(int k=0;k<2;k++){ vec3 q=d*(k==0?150.:310.), i=floor(q), f=fract(q)-.5; float h=h31(i); f-=(vec3(h31(i+7.),h31(i+13.),h31(i+29.))-.5)*.5; float b=smoothstep(k==0?.990:.985,1.,h); s+=mix(vec3(1.,.86,.70),vec3(.75,.86,1.1),h31(i+3.))*b*b*smoothstep(.17,.02,length(f))*(k==0?1.:.45); } return s; }
        void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); float hz=dot(normalize(d.xz+1e-5),normalize(uSun.xz)), y0=max(d.y,0.); vec3 sun1=normalize(SUNC);
        // a low sun: gold and rose along the horizon below it, a pink belt over the blue shadow of the earth on the other side
        if(GLOW>0.){ c=mix(c,sun1*1.55,GLOW*.55*pow(sat(.5+.5*hz),3.)*exp(-y0*7.)); c=mix(c,vec3(.80,.50,.58),GLOW*.50*smoothstep(.2,-.7,hz)*exp(-pow((y0-.17)/.085,2.))); c=mix(c,vec3(.30,.38,.58),GLOW*.55*smoothstep(.1,-.7,hz)*smoothstep(.10,.02,y0)); }
        if(NIGHT>0.){ c+=stars(normalize(vec3(d.x+uTime*2e-5,d.y,d.z)))*smoothstep(.0,.35,d.y)*(1.-DECK)*1.1; c+=vec3(1.5,1.55,1.6)*smoothstep(.99993,.99996,dot(d,uSun))*(1.-DECK); }
        if(d.y>.002){ float az=atan(d.x,d.z)/TAU+.5+uTime*.00012; vec2 uv=vec2(az,sqrt(d.y)); vec2 dx=vec2(dFdx(sqrt(max(d.y,0.))),0.); vec3 k=textureLod(uSky,uv,0.).xyz; float mu=max(dot(d,uSun),0.); c=mix(c,CLOUD*(.72+.62*k.y)+SUNC*(.10*pow(mu,6.)+.40*pow(mu,48.)),k.x*(1.-DECK)); c=mix(c,CLOUD*(.62+.62*k.z)*(1.+.25*d.y)+SUNC*2.*pow(mu,5.),DECK*smoothstep(.0,.10,d.y)); }
        c=mix(LOW+SUNC*.05*pow(max(dot(d,uSun),0.),4.),c,smoothstep(-.02,.10,d.y)); if(FOGD>0.) c=mix(c,FOG+SUNC*(.05+.40*pow(max(dot(d,uSun),0.),6.)),1.-exp(-FOGD*min(6000.,240./max(d.y,.02)))); outC=vec4(c,1.); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 50;
  }
  update(cam) { this.mesh.material.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); }
}
export class Film {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.mesh = new THREE.Mesh(quad()); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.cam = new THREE.Camera(); this.w = 0;
    const V = 'out vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', P = (frag, un) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: un, vertexShader: V, fragmentShader: 'precision highp float; in vec2 u; layout(location=0) out vec4 o;\n#define sat(x) clamp(x,0.,1.)\n' + frag });
    // uR: which part of the source holds the picture, and its last whole pixel
    this.down = P('uniform sampler2D A; uniform vec4 uR; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int j=0;j<2;j++) for(int i=0;i<2;i++) c+=min(texture(A,min(u*uR.xy+px*(vec2(i,j)*2.-1.),uR.zw)).rgb,vec3(24.)); o=vec4(c*.25,1.); }', { A: { value: null }, uR: { value: null }, px: { value: new THREE.Vector2() } });
    this.blur = P('uniform sampler2D A; uniform vec4 uR; uniform vec2 px; void main(){ vec3 c=vec3(0.); float s=0.; for(int i=-6;i<=6;i++){ float w=exp(-float(i*i)/14.); c+=w*texture(A,min(u*uR.xy+px*float(i),uR.zw)).rgb; s+=w; } o=vec4(c/s,1.); }', { A: { value: null }, uR: { value: null }, px: { value: new THREE.Vector2() } });
    this.final = P(/* glsl */`uniform sampler2D H,B1,B2; uniform vec4 uF,uH,uB1,uB2; uniform vec3 uS; uniform float uAsp${M.polish ? ',uG,uFx,uMb; uniform sampler2D uV; uniform mat4 uPrev; uniform vec3 uBody,uGr[3]; ' + REL.trim() + ' const float NOP=0.' : ''}; vec3 at(sampler2D s,vec2 p,vec4 r){ return texture(s,min(p*r.xy,r.zw)).rgb; }
      float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 film(vec3 c){ vec3 x=max(c,vec3(0.)),a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); float l=dot(x,vec3(.2126,.7152,.0722)),al=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14); return sat(1.08*mix(a,min(x*(al/max(l,1e-4)),vec3(1.)),.30)); }
      void main(){ const vec3 lw=vec3(.299,.587,.114); vec2 n=u*2.-1.; float r2=n.x*n.x+n.y*n.y/(uAsp*uAsp); vec3 v=at(H,u,uH);
        ${M.polish ? `if(uFx>0.){ // what moved past the lens while the shutter was open. The rider goes along with the lens and stays sharp
          vec3 P=rel(u); vec4 q=uPrev*vec4(P,1.); vec2 d=length(P-uBody)<1.7||q.w<.05?vec2(0.):(u-(q.xy/q.w*.5+.5))*uMb*uFx; d*=min(1.,.024/max(length(d),1e-6)); if(dot(d,d)>4e-7){ float j=h21(gl_FragCoord.xy+uF.z), w=1.; vec3 s=v; for(int i=0;i<6;i++){ vec2 g=u+d*((float(i)+j)/6.-.5); if(length(rel(g)-uBody)<1.7) continue; s+=min(textureLod(H,min(g*uH.xy,uH.zw),0.).rgb,vec3(12.)); w++; } v=s/w; }
          vec4 k=texture(uV,min(u*uH.xy,uH.zw)); v=v*mix(vec3(1.),pow(vec3(k.a),vec3(1.25,1.05,.85)),uFx)+k.rgb*uFx; } else ` : ''}if(uF.y>.01){ vec2 d=(u-vec2(.5,.47)); float k=uF.y*smoothstep(.10,.95,length(d*vec2(1.,.8)))*.045; float j=h21(gl_FragCoord.xy)-.5; vec3 s=v; for(int i=1;i<5;i++) s+=min(at(H,u-d*k*(float(i)+j)*.5,uH),vec3(12.)); v=s/5.; }
        vec3 b1=at(B1,u,uB1),b2=at(B2,u,uB2); v*=clamp(pow((dot(v,lw)+.06)/(dot(b1,lw)+.06),.11),.86,1.18);
        v=v*.965+.030*b1+vec3(.045,.038,.032)*b2;${M.polish ? ' v+=uG*max(b1.r-.15,0.)*smoothstep(.15,.32,b1.r)*vec3(1.,.70,.42); // lamps glow at night' : ''}
        if(uS.z>0.){ vec2 g=(n-uS.xy)*vec2(1.,1./uAsp); float gl=length(g)+1e-4; v+=vec3(1.,.86,.64)*uS.z*(.16*exp(-gl*5.)); }
        v*=1.-${M.polish ? '.17' : '.13'}*r2; vec3 c=film(v*uF.x); float lo=1.-dot(c,vec3(.2126,.7152,.0722)); c*=mix(vec3(1.),vec3(.93,.99,1.07),lo*lo); c=sat(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.12));
        c=mix(1.055*pow(max(c,vec3(1e-6)),vec3(1./2.4))-.055,c*12.92,lessThan(c,vec3(.0031308))); c=mix(c,c*c*(3.-2.*c),.16);${M.polish ? `{ float l=dot(c,vec3(.2126,.7152,.0722)); vec3 g=c*mix(vec3(1.),uGr[1],smoothstep(.15,.9,l))+uGr[0]*(1.-c)*(1.-smoothstep(.0,.55,l)); g=mix(vec3(l),g,uGr[2].x); g=mix(g,g*g*(3.-2.*g),uGr[2].y); c=mix(c,sat(g),uFx); }` : ''} c+=(h21(gl_FragCoord.xy+uF.z)+h21(gl_FragCoord.yx+uF.z+9.)-1.)*.006;
        o=vec4(sat(c)*uF.w,1.); }`, { H: { value: null }, B1: { value: null }, B2: { value: null }, uH: { value: null }, uB1: { value: null }, uB2: { value: null }, uF: { value: new THREE.Vector4(.41, 0, 0, 1) }, uS: { value: new THREE.Vector3() }, uAsp: { value: 1.7 }, uG: { value: 0 } });
  }
  // the memory for the picture and its glow. Making it again takes the graphics card a moment that can be seen, so this is for a new window size and for before a ride
  size(w, h, samples) {
    if (w === this.fw && h === this.fh && samples === this.s) return false; this.fw = w; this.fh = h; this.s = samples; for (const t of this.all ?? []) { t.depthTexture?.dispose(); t.dispose(); } this.all = [];
    const R = (k, o = {}) => { const a = Math.max(1, w / k | 0), b = Math.max(1, h / k | 0), t = new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false, ...o }); this.r.initRenderTarget(t); t.full = [a, b]; t.part = new THREE.Vector4(1, 1, 1, 1); this.all.push(t); return t; };
    if (M.polish) { this.v1 = R(2); this.v2 = R(2); } this.hdr = R(1, { ...(M.polish ? { depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) } : {}), depthBuffer: true, samples, resolveDepthBuffer: false, storeMultisampledDepthBuffer: false }); this.d1 = R(2); this.d2 = R(4); this.b1 = R(8); this.t1 = R(8); this.b2 = R(32); this.t2 = R(32); this.w = 0; return true;
  }
  // how sharp the next pictures are: the share of that memory they fill. This costs nothing, so it can happen at any time
  use(k) {
    const w = Math.round(this.fw * k); if (w === this.w) return; for (const t of this.all) { const [a, b] = t.full, x = t.width = Math.max(1, Math.round(a * k)), y = t.height = Math.max(1, Math.round(b * k)); t.viewport.set(0, 0, x, y); t.part.set(x / a, y / b, (x - .5) / a, (y - .5) / b); } this.w = this.hdr.width; this.h = this.hdr.height;
  }
  pass(m, dst, src, x, y) { if (src) { m.uniforms.A.value = src.texture; m.uniforms.uR.value = src.part; m.uniforms.px.value.set(x / src.full[0], y / src.full[1]); } this.mesh.material = m; this.r.setRenderTarget(dst); this.r.render(this.scene, this.cam); }
  finish(cam, speed, time, fade, occluded, ev = 1) {
    const { down, blur, final } = this; this.pass(down, this.d1, this.hdr, .5, .5); this.pass(down, this.d2, this.d1, .5, .5); this.pass(down, this.b1, this.d2, .5, .5); this.pass(blur, this.t1, this.b1, 1, 0); this.pass(blur, this.b1, this.t1, 0, 1); this.pass(down, this.b2, this.b1, 1, 1); this.pass(blur, this.t2, this.b2, 1, 0); this.pass(blur, this.b2, this.t2, 0, 1);
    const f = final.uniforms, s = SUN.clone().multiplyScalar(1e4).add(cam.position).project(cam); f.H.value = this.hdr.texture; f.B1.value = this.b1.texture; f.B2.value = this.b2.texture; f.uH.value = this.hdr.part; f.uB1.value = this.b1.part; f.uB2.value = this.b2.part; f.uF.value.set(.335 * ev, speed, time * 61 % 97, fade); f.uAsp.value = this.w / this.h;
    f.uS.value.set(s.x, s.y, s.z < 1 && Math.abs(s.x) < 1.3 && Math.abs(s.y) < 1.3 ? occluded : 0); this.pass(final, null);
  }
}

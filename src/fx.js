// The costly part of the light, for mountains with polish: true in their mountain.js. A panorama of the sky with its real brightness, from which wet and
// polished things take their reflections; a mirror in the plane of the snow for icy patches; and one pass at half size that finds, from the depth of
// the picture, the shade in corners and the shafts of light in the air. When the graphics card falls behind all of this fades out and costs nothing.
import * as THREE from '../vendor/three.module.js';
import { material, U } from './light.js';
import { W, H, CELL, clamp } from './world.js';

const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
const FLAT = 'out vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
// the way from the lens to what is seen at u, in metres
export const REL = 'uniform sampler2D uD; uniform vec4 uDR; uniform mat4 uInv; vec3 rel(vec2 u){ vec4 p=uInv*vec4(u*2.-1.,textureLod(uD,clamp(u*uDR.xy,vec2(0.),uDR.zw),0.).r*2.-1.,1.); return p.xyz/p.w; }\n';
// colour grade for each hour: colour laid into the shadows, colour of the lights, saturation, contrast
const GRADE = { sunrise: [[.010, .012, .034], [1.045, 1.0, .950], 1.08, .10], midday: [[.002, .008, .020], [1.018, 1.004, .985], 1.07, .12], afternoon: [[.006, .010, .024], [1.040, 1.004, .955], 1.09, .12], sunset: [[.016, .010, .040], [1.060, .990, .930], 1.12, .10], night: [[.002, .010, .030], [1.030, 1.0, .960], 1.04, .14] };

export class Fx {
  constructor(r, film, sky) {
    this.r = r; this.film = film; this.on = 1; this.k = 1; this.cam = new THREE.PerspectiveCamera(); this.flat = new THREE.Camera(); this.v = Array.from({ length: 6 }, () => new THREE.Vector3()); this.prev = new THREE.Matrix4(); this.was = new THREE.Vector3(1e9, 0, 0); this.m = new THREE.Matrix4();
    this.env = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); U.uEnv.value = this.env.texture;
    // the painted sky of the game itself, so that the mirror image fits the hour and the weather
    this.bakeMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: sky.uniforms, vertexShader: FLAT, fragmentShader: sky.fragmentShader.replace('in vec3 vD;', 'in vec2 u;').replace('vec3 d=normalize(vD);', 'float Y=u.y*2.-1., Z=sqrt(max(0.,1.-Y*Y)); vec3 d=vec3(sin((u.x-.5)*TAU)*Z,Y,cos((u.x-.5)*TAU)*Z);').replace(/outC=vec4\(c,1\.\); \}$/, 'c=mix(min(c,vec3(30.)),BNC1*.75,smoothstep(.0,-.12,d.y)); outC=vec4(c,1.); }') });
    this.mirror = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); U.uMirror.value = this.mirror.texture;
    const D = { uD: { value: null }, uDR: { value: null }, uInv: { value: this.inv = new THREE.Matrix4() } };
    this.veil = material({ depthTest: false, depthWrite: false, uniforms: { ...D, uHalf: { value: new THREE.Vector3() } }, vert: FLAT, frag: REL + /* glsl */`in vec2 u; uniform sampler2D uHeight; uniform vec3 uHalf; // size of a pixel, and how much of the picture a metre fills at one metre
      void main(){ vec3 P=rel(u); float t=length(P); vec3 rd=P/t; float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), ao=1.;
        if(t<60.){ vec2 e=uHalf.xy; vec3 a=rel(u+vec2(e.x,0.))-P,b=P-rel(u-vec2(e.x,0.)),c=rel(u+vec2(0.,e.y))-P,d=P-rel(u-vec2(0.,e.y)); vec3 N=normalize(cross(dot(a,a)<dot(b,b)?a:b,dot(c,c)<dot(d,d)?c:d)); if(dot(N,rd)>0.) N=-N;
          float R=.85, s=0., q=min(R*uHalf.z/t,.16), g=n*TAU; for(int i=0;i<9;i++){ float f=(float(i)+.3+.6*n)/9.; g+=2.39996; vec3 v=rel(u+vec2(cos(g)*e.x/e.y,sin(g))*q*f)-P; float l=dot(v,v); s+=max(0.,dot(v,N)-.025-.004*t)*sat(1.-l/(R*R))/(l+.015); }
          ao=mix(1./(1.+.30*s),1.,smoothstep(30.,60.,t)); }
        // light on its way through the frosty air: is the sun hidden there by a tree or a hill?
        float L=min(t,120.), dt=L/11., lit=0., lamp=0.; vec3 o=cameraPosition; vec2 S=uSun.xz/max(uSun.y,.08);
        for(int i=0;i<11;i++){ vec3 p=o+rd*dt*(float(i)+n); if(min(p.x,p.z)<4.||p.x>${W - 4}.||p.z>${H - 4}.){ lit+=.8; continue; } float h=max(0.,p.y-texelFetch(uHeight,ivec2(p.xz/${CELL}.),0).r); lit+=textureLod(uSunMap,(p.xz-S*min(h,28.))/vec2(${W}.,${H}.),0.).r; if(LAMPK>0.){ float l=textureLod(uLamp,p.xz/vec2(${W}.,${H}.),0.).r; lamp+=l*l*exp(-h*.16); } }
        float mu=max(dot(rd,uSun),0.); vec3 c=SUNC*(.035+.55*pow(mu,5.)+.75*pow(mu,40.))*lit*dt*(.00055+.00030*MISTK+.0009*GLOW)+vec3(1.,.90,.76)*LAMPK*lamp*dt*.0045; outC=vec4(c,ao); }` });
    // takes the grain out of it without crossing the edge of anything
    this.soft = material({ depthTest: false, depthWrite: false, uniforms: { ...D, uA: { value: null }, uHalf: this.veil.uniforms.uHalf }, vert: FLAT, frag: REL + /* glsl */`in vec2 u; uniform sampler2D uA; uniform vec3 uHalf; void main(){ float t=length(rel(u)); vec4 c=textureLod(uA,u*uDR.xy,0.)*1.2; float s=1.2;
        for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ if(i==0&&j==0) continue; vec2 q=u+vec2(i,j)*uHalf.xy*1.5; float w=exp(-9.*abs(length(rel(q))-t)/(.25+.06*t)); c+=w*textureLod(uA,min(q*uDR.xy,uDR.zw),0.); s+=w; } outC=c/s; }` });
    const f = film.final.uniforms; f.uD = D.uD; f.uDR = D.uDR; f.uInv = D.uInv; f.uFx = U.uFx; f.uV = { value: null }; f.uPrev = { value: new THREE.Matrix4() }; f.uMb = { value: 0 }; f.uBody = { value: new THREE.Vector3() }; f.uGr = { value: [new THREE.Vector3(), new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 0, 0)] }; this.f = f;
  }
  grade(hour) { const [a, b, s, c] = GRADE[hour] ?? GRADE.midday, g = this.f.uGr.value; g[0].set(...a); g[1].set(...b); g[2].set(s, c, 0); }
  run(m, to) { const { film: f, r } = this; f.mesh.material = m; r.setRenderTarget(to); r.render(f.scene, this.flat); }
  // the panorama changes only with the hour and the weather
  bake(hour) { this.grade(hour); const ac = this.r.autoClear; this.r.autoClear = false; this.run(this.bakeMat, this.env); this.r.setRenderTarget(null); this.r.autoClear = ac; }
  // fading in and out, so that nobody sees a switch
  step(dt) { this.k = clamp(this.k + (this.on ? dt : -dt) * .8, 0, 1); U.uFx.value = this.k; this.film.hdr && (this.film.hdr.resolveDepthBuffer = this.k > 0); }
  // riders, trees and huts once more, seen from below the snow. Only what lies near the plane under the skis can be right, so the snow uses it only there
  reflect(scene, cam, hide, p, n) {
    if (this.k <= 0) return; const { r, film, mirror, cam: c } = this, [e, q, d, up] = this.v, w = film.hdr.width >> 2, h = film.hdr.height >> 2; if (Math.abs(mirror.width - w) > 1 || Math.abs(mirror.height - h) > 1) mirror.setSize(w, h);
    const over = p2 => p2.addScaledVector(n, -2 * d.copy(p2).sub(p).dot(n)); over(e.copy(cam.position)); if (d.copy(cam.position).sub(p).dot(n) < .1) { U.uMirrorM.value.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); return; }
    const E = cam.matrixWorld.elements; over(q.set(E[12] - E[8] * 10, E[13] - E[9] * 10, E[14] - E[10] * 10)); up.set(E[4], E[5], E[6]); up.addScaledVector(n, -2 * up.dot(n)); c.position.copy(e); c.up.copy(up); c.lookAt(q); c.near = cam.near; c.far = cam.far; c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    U.uMirrorM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); const was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); r.setRenderTarget(mirror); r.setClearColor(0, 0); r.clear(); r.render(scene, c); hide.forEach((o, i) => { o.visible = was[i]; });
  }
  // after the picture is drawn: shade and shafts, and how far the view has turned and moved since the last picture
  finish(cam, body, dt, still) {
    const { film, f, m } = this; if (this.k <= 0) { this.was.x = 1e9; return; } const c = this.v[4]; m.copy(cam.matrixWorld).setPosition(0, 0, 0); this.inv.multiplyMatrices(m, cam.projectionMatrixInverse); f.uD.value = film.hdr.depthTexture; f.uDR.value = film.hdr.part;
    const h = this.veil.uniforms.uHalf.value; h.set(1 / film.v1.width, 1 / film.v1.height, .5 / Math.tan(cam.fov * Math.PI / 360)); this.run(this.veil, film.v1); this.soft.uniforms.uA.value = film.v1.texture; this.run(this.soft, film.v2); f.uV.value = film.v2.texture;
    const far = c.copy(cam.position).sub(this.was).length(); f.uMb.value = still || far > 4 || dt <= 0 ? 0 : clamp(.5 * (1 / 60) / Math.max(dt, .004), .1, 1); f.uPrev.value.copy(this.prev).multiply(m.makeTranslation(c.x, c.y, c.z)); // c: how far the lens has moved
    this.prev.copy(cam.matrixWorldInverse).setPosition(0, 0, 0); this.prev.premultiply(cam.projectionMatrix); this.was.copy(cam.position); f.uBody.value.copy(body).sub(cam.position);
  }
}

// The rocket on the back: two small motors that carry the rider across the flats. They unfold when they are lit and go again when they have been out
// for a while. The push itself is in ride.js, here are the motors, their flames, the light they throw and the snow they blow up.
import * as THREE from '../vendor/three.module.js';
import { material, U } from './light.js';
import { M, clamp, lerp, smooth } from './world.js';
import { Builder, lin } from './build.js';
import { V } from './rider.js';
import { steel, solid } from './paint.js';

const TILT = .50, SIDE = .080, MID = [1.275, -.128], TAIL = .222; // how far the motors lean out at the bottom, how far apart they sit, their middle, and how far below it the flame leaves
const CHEST = 2, UP = V(0, Math.cos(TILT), Math.sin(TILT)), mouth = s => V(s * SIDE, MID[0], MID[1]).addScaledVector(UP, -TAIL);

export class Rocket {
  constructor(world, spray) {
    Object.assign(this, { w: world, spray, out: 0, idle: 9, kick: 0, acc: 0, t: 0, group: new THREE.Group() }); const b = new Builder(), I = new THREE.Matrix4(), S = lin('#c9ced4'), R = lin('#d23c10'), K = lin('#22262c'), D = lin('#4b525b');
    b.box(I, 0, MID[0], -.018, .112, .118, .018, K); b.box(I, 0, MID[0] + .070, -.052, .125, .016, .022, K); b.box(I, 0, MID[0] - .055, -.090, .110, .014, .018, K);
    for (const s of [-1, 1]) { const m = new THREE.Matrix4().makeBasis(V(1, 0, 0), UP.clone().cross(V(1, 0, 0)), UP).setPosition(s * SIDE, ...MID); b.lathe(m, [[-.150, .030], [-.140, .046], [-.120, .055], [.095, .055]], S, 22); b.lathe(m, [[.095, .0565], [.118, .054], [.145, .045], [.168, .032], [.186, .016], [.194, .001]], R, 22); b.lathe(m, [[-.082, .0562], [-.046, .0562]], R, 22); b.lathe(m, [[.052, .0575], [.074, .0575]], K, 22); b.lathe(m, [[-TAIL, .049], [-.206, .044], [-.182, .031], [-.160, .023], [-.146, .024]], D, 20); }
    this.body = new THREE.Mesh(b.geo(), steel()); this.shadow = new THREE.Mesh(this.body.geometry, solid()); for (const m of [this.body, this.shadow]) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; }
    // a flame is a strip that turns to the camera, and a round glow at the mouth for when one looks up into it
    const g = new THREE.BufferGeometry(), p = [], q = [], ix = []; for (const k of [0, 1]) for (const glow of [0, 1]) { const o = p.length / 3; p.push(-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0); for (let i = 0; i < 4; i++) q.push(k, glow); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(ix);
    this.at = [V(), V()]; this.way = V(0, -1, 0); this.burn = new THREE.Vector2(0, 1);
    this.fire = new THREE.Mesh(g, material({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uAt: { value: this.at }, uWay: { value: this.way }, uBurn: { value: this.burn } },
      vert: /* glsl */`in vec2 aQ; uniform vec3 uAt[2], uWay; out vec2 u; flat out vec2 k; void main(){ vec3 a=uAt[int(aQ.x)], w; k=aQ; u=position.xy; if(aQ.y>.5){ u.y=u.y*2.-1.; vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),T=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); w=a+uWay*.12; w+=(R*u.x+T*u.y)*${M.polish ? '.62' : '.34'}+normalize(cameraPosition-w)*.05; } else { vec3 s=normalize(cross(uWay,normalize(cameraPosition-a-uWay*.5))); w=a+uWay*(position.y*1.04-.02)+s*u.x*.15; } gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      frag: /* glsl */`in vec2 u; flat in vec2 k; uniform vec2 uBurn; float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y); }
      void main(){ if(k.y>.5){ float r=dot(u,u); if(r>1.) discard; float a=${M.polish ? '(pow(1.-r,12.)+.30*(1.-r)*(1.-r))' : 'pow(1.-r,4.)'}*uBurn.x; outC=vec4(vec3(1.7,.72,.20)*a*uBurn.y,a*.10); return; }
        float s=u.y, x=abs(u.x)*.15, n=.6*vn(vec2(u.x*3.+k.x*7.3,s*5.-uTime*19.))+.4*vn(vec2(u.x*7.-k.x*3.1,s*12.-uTime*33.)), R=max(.002,mix(.044,.080,smoothstep(0.,.25,s))*pow(max(0.,1.-s),.55)*(.70+.60*n));
        float body=smoothstep(R,R*.25,x)*smoothstep(0.,.03,s), core=smoothstep(R*.60,0.,x)*smoothstep(.66,.05,s)*(.74+.26*cos(s*44.)); // the bright knots of a fast jet
        vec3 c=mix(vec3(4.4,.95,.13),vec3(6.4,3.1,.75),body*(1.-s))*body+vec3(5.2,5.8,7.6)*core; outC=vec4(c*uBurn.y,body*(.86-.50*s)); }` })); this.fire.frustumCulled = false; this.fire.renderOrder = 63; this.fire.visible = false; this.group.add(this.body, this.fire);
  }
  // r is the rider, fig the figure that wears it, ev how far the lens is open, seen whether the rider is in the picture at all
  update(dt, r, fig, ev, seen) {
    const j = r.thrust, on = j > .04; this.t += dt; this.kick *= Math.exp(-dt * 6); this.idle = r.firing ? 0 : this.idle + dt; this.out = clamp(this.out + (this.idle < 1.6 && r.tumble <= 0 ? dt : -dt) / .16, 0, 1); const up = smooth(0, 1, this.out); this.body.visible = this.shadow.visible = up > .02; if (!seen) this.body.visible = false;
    if (up > .02) { const m = this.body.matrix.copy(fig.B[CHEST]), z = fig.kind === 'ski' ? -.326 : -.192; m.multiply(new THREE.Matrix4().makeTranslation(0, MID[0] * (1 - up), z)).multiply(new THREE.Matrix4().makeScale(up, up, up)); this.body.matrixWorldNeedsUpdate = true; this.shadow.matrix.copy(m); this.shadow.matrixWorldNeedsUpdate = true; this.at[0].copy(mouth(-1)).applyMatrix4(m); this.at[1].copy(mouth(1)).applyMatrix4(m); }
    const F = U.uFire.value; this.fire.visible = on && seen; if (!on) { F.w = 0; return; } // the flame leaves along the motor, and the wind of the ride bends it back
    const flick = 1 + .07 * Math.sin(this.t * 71) + .06 * Math.sin(this.t * 113 + 1), L = (.25 + .72 * j) * flick * (1 + .55 * this.kick), v = r.spd / 45, d = this.way.copy(UP).negate().transformDirection(this.body.matrix); d.x -= Math.sin(r.dir) * v; d.z -= Math.cos(r.dir) * v; d.normalize(); this.burn.set(j, 1 / ev); const mid = this.at[0].clone().add(this.at[1]).multiplyScalar(.5).addScaledVector(d, .55 * L); F.set(mid.x, mid.y, mid.z, 1.5 * j * flick * (1 + this.kick) / ev); d.multiplyScalar(L);
    // where the jet meets the snow it digs up a cloud
    if (dt <= 0) return; this.acc += 300 * dt * j; const fx = Math.sin(r.dir), fz = Math.cos(r.dir), rn = () => Math.random() - .5; while (this.acc > 1) { this.acc--; const q = .9 + 1.2 * Math.random(), a = rn() * 2.4, x = r.x - fx * q + rn() * .5, z = r.z - fz * q + rn() * .5, k = 1.5 + 5.5 * Math.random(), c = Math.cos(a) * k, s = Math.sin(a) * k; this.spray.put(x, this.w.height(x, z) + .06, z, r.vx * .45 - fx * c - fz * s, .8 + 3.4 * Math.random() ** 1.6, r.vz * .45 - fz * c + fx * s, .10 + .16 * Math.random(), .5 + .8 * Math.random()); }
  }
}

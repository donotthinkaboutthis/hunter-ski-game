import * as THREE from '../vendor/three.module.js';
import { World, textures, SUN, clamp, lerp, smooth, W, H } from './world.js';
import { U, Shadow, baseShadow } from './light.js';
import { Terrain, Tracks } from './terrain.js';
import { Forest } from './forest.js';
import { Sky, Film } from './sky.js';
import { Ride, DT, wrap } from './ride.js';
import { loadRiders, Figure } from './rider.js';
import { People } from './people.js';
import { Crowd, LOOKS } from './crowd.js';
import { Props, symbol } from './props.js';
import { Pad, help, legend, hint } from './controls.js';
import { Spray } from './spray.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id), FT = 3.28084, MPH = 2.23694, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RUNS = [
  { n: 'Mossy Brook', d: 'easy', about: 'Gentle, and the busiest', path: ['Gateway', 'Mossy Brook'] },
  { n: 'Belt Parkway', d: 'intermediate', about: 'The long cruiser', path: ['Belt Parkway', 'The Battery'] },
  { n: 'Hellgate', d: 'advanced', about: 'Straight down the middle', path: ['Hellgate', 'Times Square', 'Broadway', 'Kennedy Drive', 'Fifth Avenue'] },
  { n: 'The Cliff', d: 'advanced', about: 'Over the ledges', path: ['The Cliff', 'Bleecker Street', "Racer's Edge", 'The Battery'] },
  { n: 'K27', d: 'expert', about: 'Moguls, and steep', path: ['Upper K27', 'Lower K27', 'Gateway', 'Park Avenue'] },
];
const store = { get(k) { try { return JSON.parse(localStorage.getItem('hunter-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('hunter-' + k, JSON.stringify(v)); } catch { } } };

class Game {
  async boot() {
    const canvas = $('view'); let r; try { r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); } catch { return this.fail('This game needs WebGL 2. Turn on hardware acceleration in your browser settings, then reload.'); }
    if (!r.extensions.has('EXT_color_buffer_float') && !r.extensions.has('EXT_color_buffer_half_float')) return this.fail('Your graphics card cannot run this game in the browser.');
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.fail('The graphics driver restarted. Reload the page to ski again.'); });
    let done = 0; const step = () => { $('load').firstElementChild.style.transform = `scaleX(${++done / 15})`; };
    const w = this.w = new World(); const sun = new THREE.TextureLoader().loadAsync('data/sun.jpg'); await w.load(step); const T = textures(w, r); for (const [k, v] of Object.entries({ uHeight: 'height', uFarHeight: 'farHeight', uMidHeight: 'midHeight', uMid: 'mid', uTone: 'tone', uFarHills: 'farHills', uSlope: 'slope', uMask: 'mask', uLane: 'lane', uGrain: 'grain' })) U[k].value = T[v];
    { const t = await sun; t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; U.uSunMap.value = t; }
    await Promise.all([loadRiders().then(step), document.fonts?.load('600 40px "Barlow Semi Condensed"').catch(() => 0)]); this.forest = new Forest(w); await this.forest.load(step);
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.cast = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .35, 42000); this.terrain = new Terrain(); this.tracks = new Tracks(); this.shadow = new Shadow(); this.sky = new Sky(r); this.film = new Film(r); this.props = new Props(w); { const s = new THREE.Scene(); s.add(this.props.shadow); baseShadow(r, s, 2040, 2740, 1130, 1290, 500, 556); } this.spray = new Spray(); this.sound = new Sound();
    this.ride = new Ride(w); this.people = new People(); this.me = this.people.add({ fig: new Figure() }, LOOKS.ski); this.crowd = new Crowd(w, this.people, this.props.lines); this.crowd.chairs = this.props.chairs.array; this.scene.add(this.terrain.group, this.forest.group, this.props.group, this.people.group, this.spray.group, this.sky.mesh); this.cast.add(this.forest.shadowGroup, this.props.shadow, this.people.shadow);
    this.input = { steer: 0, tuck: 0, brake: 0, jump: false, flip: 0 }; this.keys = new Set(); this.scale = 1; this.q = .6; this.fps = []; this.t = 0; this.acc = 0; this.c = { off: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, fov: 50, shake: 0, blend: 0, ry: 0, eye: false }; this.foot = [null, null]; this.last = 0; this.best = store.get('best') ?? {}; this.pad = new Pad(); this.device = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
    this.routes = RUNS.map(q => { const pts = []; for (const n of q.path) { let p = w.info.trails.find(t => t.n === n && t.p[0][0] > 0).p; if (pts.length) { let b = 1e9, j = 0, k = 0; const m = pts.length; pts.forEach((e, i) => p.forEach((a, q) => { const d = Math.hypot(a[0] - e[0], a[1] - e[1]) + .4 * (m - 1 - i) + .4 * q; if (d < b) { b = d; j = i; k = q; } })); pts.length = j + 1; p = p.slice(k); } pts.push(...p); } this.clear(pts); let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { ...q, pts, L, V: w.height(...pts[0]) - w.height(...pts.at(-1)) }; });
    this.drawMap(); this.menu(); this.bind(); this.rider(store.get('kind') ?? 'ski', store.get('goofy') ?? false); this.choose(Math.max(0, this.routes.findIndex(q => q.n === (store.get('trail') ?? 'Hellgate')))); legend($('keys'), this.device); $('load').hidden = true; $('ride').hidden = $('runs').hidden = $('go').hidden = $('keys').hidden = false; $('go').focus(); this.resize(); if (!this.manual) requestAnimationFrame(t => this.frame(t)); this.ready = true;
  }
  // start a route past the lift: walk down the line until no hut or tower is within reach of the rider or the camera
  clear(p) { const w = this.w, near = ([x, z]) => w.obstacles(x, z, 9, []).some(o => o[3] !== 'tree' && Math.hypot(o[0] - x, o[1] - z) - o[2] < 7.5); for (let gone = 0; gone < 60 && near(p[0]); gone += 2) { const [a, b] = p, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= 2) p.shift(); else p[0] = [lerp(a[0], b[0], 2 / d), lerp(a[1], b[1], 2 / d)]; } }
  fail(m) { $('fail').hidden = false; $('fail').textContent = m; }
  menu() {
    this.routes.forEach((q, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 72; symbol(c.getContext('2d'), q.d, 36, 36, 24); const n = document.createElement('span'), s = document.createElement('small'); n.textContent = q.n; s.textContent = `${(q.L * FT / 5280).toFixed(1)} mi, ${Math.round(q.V * FT / 10) * 10} ft drop`; n.title = q.about; b.append(c, n, s); b.onclick = e => { this.choose(i); this.focusGo(e); }; b.ondblclick = () => this.play(); $('runs').append(b); });
    $('go').onclick = () => this.play(); $('again').onclick = () => this.paused ? this.pause(false) : this.again(); $('other').onclick = () => { this.paused = false; this.choose(this.run); this.show('title'); }; $('bPause').onclick = () => this.pause(true); $('redo').onclick = () => this.again();
    for (const b of document.querySelectorAll('[data-kind]')) b.onclick = e => { this.rider(b.dataset.kind); this.focusGo(e); }; for (const b of $('stance').children) b.onclick = e => { this.rider('board', b.dataset.goofy === '1'); this.focusGo(e); };
  }
  // after a pick with the mouse, Enter drops in
  focusGo(e) { if (e.detail) $('go').focus({ focusVisible: false }); }
  // skis or a snowboard, and for a board which foot goes first
  rider(kind, goofy = this.ride.goofy) {
    const r = this.ride, f = this.me.fig; r.kind = kind; r.goofy = goofy; r.sw = false; store.set('kind', kind); store.set('goofy', goofy); f.wear(kind, goofy); this.people.dress(this.me, LOOKS[kind]); $('stance').hidden = kind !== 'board'; for (const b of document.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed', b.dataset.kind === kind); for (const b of $('stance').children) b.setAttribute('aria-pressed', (b.dataset.goofy === '1') === goofy);
  }
  again() { this.choose(this.run); this.play(); }
  // help follows whatever was touched last
  by(d) { if (d === this.device) return; this.device = d; legend($('keys'), d); if (this.hintT > 0) $('hint').textContent = hint(d); if (!$('help').hidden) help($('ctl'), $('tips'), d, this.ride.kind); }
  choose(i) {
    this.run = i = clamp(i, 0, this.routes.length - 1); store.set('trail', this.routes[i].n); [...$('runs').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); const p = this.routes[i].pts, [x, z] = p[0], n = p.find(q => Math.hypot(q[0] - x, q[1] - z) > 14) ?? p[1]; this.ride.reset(x, z, Math.atan2(n[0] - x, n[1] - z)); this.me.fig.ready = false; this.c.blend = 0; this.c.snap = true; this.foot = [null, null]; this.paused = false; this.trail = null; this.markMap();
  }
  play() { if (!this.ready) return; this.sound.start(); this.paused = false; if (this.ride.state !== 'ready') this.choose(this.run); this.ride.go(); $('menu').classList.add('off'); $('credit').classList.add('off'); $('hud').hidden = false; if (matchMedia('(pointer:coarse)').matches) $('touch').hidden = false; $('view').focus(); this.hintT = 7; this.pad.mute = true; $('hint').textContent = hint(this.device); $('hint').classList.add('on'); }
  show(k, full = false) { $('help').hidden = $('redo').hidden = !full; $('card').classList.toggle('wide', full); $('title').hidden = k !== 'title'; $('card').hidden = k !== 'card'; $('menu').classList.remove('off'); $('credit').classList.toggle('off', k === 'card'); $('hud').hidden = true; $('touch').hidden = true; (k === 'title' ? $('go') : $('again')).focus(); }
  pause(p) { if (this.ride.state !== 'ride' || p === this.paused) return; this.paused = p; this.sound.pause(p); if (p) { $('ch').textContent = 'Paused'; $('again').textContent = 'Keep riding'; this.stats(); help($('ctl'), $('tips'), this.device, this.ride.kind); this.show('card', true); } else { $('menu').classList.add('off'); $('hud').hidden = false; $('view').focus(); } }
  stats() { const r = this.ride, S = [['Time', this.fmt(r.clock)], ['Top speed', `${Math.round(r.top * MPH)} <small>mph</small>`], ['Vertical', `${Math.round(r.drop * FT).toLocaleString('en-US')} <small>ft</small>`], ['Distance', `${(r.dist * FT / 5280).toFixed(2)} <small>mi</small>`], ['Falls', r.falls], ['Score', r.score.toLocaleString('en-US')]]; if (r.bestTrick) S.push(['Best trick', `<small>${r.bestTrick[0]}, +${r.bestTrick[1].toLocaleString('en-US')}</small>`]); $('stats').innerHTML = S.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); }
  fmt(t) { return `${t / 60 | 0}:${(t % 60).toFixed(1).padStart(4, '0')}`; }
  finish() {
    const r = this.ride; r.state = 'done'; const q = this.routes[this.run], bonus = r.falls ? 0 : 1000; r.score += bonus; const old = this.best[q.n], rec = !old || r.clock < old; if (rec) { this.best[q.n] = r.clock; store.set('best', this.best); } this.sound.hit(.25, 300); setTimeout(() => { if (r.state !== 'done') return; $('ch').textContent = rec && old ? 'New best time' : 'Back at the lodge'; $('again').textContent = 'Ride back up'; this.stats(); if (!rec) $('stats').insertAdjacentHTML('beforeend', `<div><dt>Best on ${q.n}</dt><dd>${this.fmt(old)}</dd></div>`); this.show('card'); }, 2200);
  }
  bind() {
    const K = this.keys; addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const menu = !$('menu').classList.contains('off'); if (/^(Arrow|Space)/.test(e.code) && !menu) e.preventDefault(); if (e.repeat) return; K.add(e.code); this.by('keys'); this.sound.wake();
      if (menu && !$('title').hidden && /ArrowUp|ArrowDown/.test(e.code)) { e.preventDefault(); this.choose((this.run + (e.code === 'ArrowDown' ? 1 : -1) + this.routes.length) % this.routes.length); } if (menu && !$('title').hidden && /ArrowLeft|ArrowRight/.test(e.code)) this.rider(e.code === 'ArrowRight' ? 'board' : 'ski'); if (e.code === 'Enter' && menu && document.activeElement?.tagName !== 'BUTTON') $('title').hidden ? $('again').click() : this.play();
      if (e.code === 'Escape' || e.code === 'KeyP') this.pause(!this.paused); if (e.code === 'KeyR' && this.ride.state !== 'ready') this.again(); if (e.code === 'KeyM') this.toast(this.sound.toggle() ? 'Sound on' : 'Sound off', '', 0); if (e.code === 'KeyF') $('fps').hidden = !$('fps').hidden; if (e.code === 'KeyC') { this.c.eye = !this.c.eye; } });
    addEventListener('keyup', e => K.delete(e.code)); addEventListener('pointerdown', () => this.sound.wake()); addEventListener('gamepadconnected', () => this.toast('Controller ready', '', 0)); addEventListener('gamepaddisconnected', () => { if (this.device !== 'pad') return; this.by('keys'); this.pause(true); });
    addEventListener('blur', () => { K.clear(); this.pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && this.pause(true)); addEventListener('resize', () => this.resize());
    let id = null, x0 = 0; const v = $('view'); v.addEventListener('pointerdown', e => { v.focus(); if (e.pointerType !== 'mouse') { id = e.pointerId; x0 = e.clientX; this.by('touch'); } }); addEventListener('pointermove', e => { if (e.pointerId === id) this.drag = clamp((e.clientX - x0) / 70, -1, 1); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === id) { id = null; this.drag = 0; } }); this.held = {}; for (const b of $('touch').children) { b.onpointerdown = e => { b.setPointerCapture(e.pointerId); this.held[b.dataset.k] = 1; }; b.onpointerup = b.onpointercancel = () => { this.held[b.dataset.k] = 0; }; }
  }
  read() {
    const k = (...c) => c.some(q => this.keys.has(q)) ? 1 : 0, i = this.input, h = this.held; let st = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA') + (this.drag ?? 0), tu = k('ArrowUp', 'KeyW') || h.tuck, br = k('ArrowDown', 'KeyS') || h.brake, j = k('Space') || h.jump, f = k('KeyX') - k('KeyZ');
    i.steer = st; i.tuck = tu ? 1 : 0; i.brake = +br || 0; i.jump = !!j; i.flip = Math.sign(f); this.pad.ride(i); i.steer = clamp(i.steer, -1, 1); return i;
  }
  // the controller works the menus too
  pads(dt) {
    const p = this.pad.poll(dt); if (!p || !this.ready) return; const h = p.hit, n = this.routes.length; if (p.any || Math.abs(this.pad.now.axes[0]) > .5) this.by('pad'); if (!p.any) return;
    if ($('menu').classList.contains('off')) { if (h.menu) this.pause(true); else if (h.view) this.again(); else if (h.y) this.c.eye = !this.c.eye; return; }
    if (!$('title').hidden) { if (h.up || h.down) this.choose((this.run + (h.down ? 1 : n - 1)) % n); if (h.left || h.right) this.rider(h.right ? 'board' : 'ski'); if (h.x && this.ride.kind === 'board') this.rider('board', !this.ride.goofy); if (h.a || h.menu) this.play(); }
    else if (h.a || (h.menu && this.paused)) $('again').click(); else if (h.b) $('other').click(); else if (h.view) this.again();
  }
  toast(a, b, tone) { const t = $('toast'); t.children[0].textContent = a; t.children[1].textContent = b; t.className = 'on' + (tone === 2 ? ' bad' : ''); this.toastT = 1.9; }
  // ------------------------------------------------ one frame
  frame(now) { requestAnimationFrame(t => this.frame(t)); const dt = Math.min(.1, (now - this.last) / 1000 || .016); this.last = now; this.pads(dt); this.tune(dt); this.advance(this.paused ? 0 : Math.min(dt, .05)); this.draw(); }
  // trade resolution for smoothness, slowly and without flapping
  tune(dt) { if (document.hidden) return; const f = this.fps; f.push(dt); if (f.length < 75) return; const s = [...f].sort((a, b) => a - b), m = s[f.length >> 1]; f.length = 0; this.ms = m * 1000; $('fps').textContent = `${Math.round(1 / m)} fps, ${this.film.w} x ${this.film.h}`; let k = this.scale, q = this.q; if (m > .0205) { k *= m > .03 ? .82 : .91; q -= .15; } else if (m < .0145 || (m < .0174 && (this.good = (this.good ?? 0) + 1) > 4)) { k *= 1.07; q += .08; this.good = 0; } k = clamp(k, .5, 1); this.q = clamp(q, 0, 1); if (Math.abs(k - this.scale) > .03 || k === 1 && this.scale !== 1) { this.scale = k; this.resize(); } }
  resize() { const d = Math.min(devicePixelRatio || 1, 1.5), w = Math.max(320, innerWidth), h = Math.max(200, innerHeight); this.r.setPixelRatio(1); this.r.setSize(Math.round(w * d), Math.round(h * d), false); this.film.size(Math.round(w * d * this.scale), Math.round(h * d * this.scale), this.scale < .62 ? 2 : 4); this.cam.aspect = w / h; }
  advance(dt) {
    const r = this.ride, w = this.w; this.t += dt; U.uTime.value = this.t % 3600; const inp = this.read(); this.acc += dt;
    while (this.acc >= DT) { this.acc -= DT; r.step(inp); } for (const e of r.events) this.event(e); r.events.length = 0; const fig = this.me.fig; if (dt > 0) { fig.pose(r, w, dt); this.people.write(this.me, fig.B, r.x, r.y, r.z); } this.marks(r, fig, this.foot); for (const a of this.crowd.a) if (a.d < 34 && a.v > .3 && a.age === 0) this.marks(a.r, a.fig, a.foot ??= [null, null]);
    if (dt > 0) { this.crowd.update(dt, r); this.props.update(this.t); this.spray.emit(r, fig, dt); this.spray.update(dt, r); } this.sound.update(r, r.state === 'ready'); this.camera(dt); this.hud(dt);
    if (r.state === 'ride' && r.x > 2375 && r.z > 1130 && r.z < 1345) this.finish();
  }
  // what each rider leaves in the snow: two thin tracks, or a wide one that narrows on edge and smears when it slides
  marks(r, fig, F) {
    const sn = r.snow, e = Math.abs(r.edge), put = (i, x, z, w, depth, scrape) => { const p = F[i]; if (p) { const d = Math.hypot(x - p[0], z - p[1]); if (d < .10) return; if (d < 3) this.tracks.add(p[0], p[1], x, z, w, depth, scrape); } F[i] = [x, z]; };
    if (r.air || r.state === 'ready') { F[0] = F[1] = null; return; }
    if (fig.kind === 'board') { const m = fig.B[16].elements, fx = Math.sin(r.dir), fz = Math.cos(r.dir), sk = Math.abs(m[8] * -fz + m[10] * fx), c = Math.sqrt(Math.max(0, 1 - sk * sk)), off = Math.sign(r.edge) * .10 * smooth(.05, .4, e) * c; put(0, m[12] - fz * off, m[14] + fx * off, .70 * sk + .125 * c * lerp(1, .34, smooth(.05, .5, e)) + .35 * (r.tumble > 0), clamp(.12 + .60 * sn.loose + .55 * e * c, 0, 1) * (1 - .4 * sk), .30 + .65 * Math.max(e, sk)); return; }
    for (let i = 0; i < 2; i++) { const f = fig.foot[i], sk = clamp(r.brake * .9 + r.skid * .7, 0, 1); put(i, f.x, f.z, .055 + .26 * sk + .35 * (r.tumble > 0), clamp(.16 + .62 * sn.loose + .42 * e, 0, 1) * (1 - .4 * sk), .25 + .7 * Math.max(e, sk)); }
  }
  event(e) { const c = this.c; if (e.type === 'land') { if (e.a > .08) { this.pad.rumble(e.a * .9, .15 + .4 * e.a, 90 + 170 * e.a); this.spray.burst(this.ride, e.a); this.sound.hit(.25 + .75 * e.a); c.shake = Math.max(c.shake, e.a); } return; } if (e.type === 'fall') { this.pad.rumble(1, .8, 380); this.spray.burst(this.ride, .8); this.sound.hit(1, 70); c.shake = 1; } if (e.type === 'bump') { this.pad.rumble(.5, .6, 140); this.sound.hit(.6, 200); c.shake = .6; } this.toast(e.a, e.b, e.tone); }
  camera(dt) {
    const r = this.ride, c = this.c, cam = this.cam, w = this.w, ez = k => 1 - Math.exp(-dt * k), sp = clamp(r.spd / 30, 0, 1.1); if (c.snap) { c.yaw = r.dir; c.ry = r.y; c.off.set(-Math.sin(r.dir) * 5, 1.9, -Math.cos(r.dir) * 5); c.pitch = -.2; c.snap = false; }
    c.yaw += wrap(r.dir - c.yaw) * ez(r.air ? 1.6 : 3.6); const D = 4.7 + 1.5 * sp + .8 * (r.air ? 1 : 0), gr = w.grad(r.x, r.z, 3, {}), sl = gr.x * Math.sin(c.yaw) + gr.z * Math.cos(c.yaw), want = new THREE.Vector3(-Math.sin(c.yaw) * D, 1.72 + .25 * sp - sl * D * .80, -Math.cos(c.yaw) * D); c.off.lerp(want, ez(8)); c.ry += (r.y - c.ry) * ez(16); c.ry = clamp(c.ry, r.y - .4, r.y + .4);
    const P = new THREE.Vector3(r.x + c.off.x, c.ry + c.off.y, r.z + c.off.z); P.y = Math.max(P.y, w.height(P.x, P.z) + .75); const A = new THREE.Vector3(r.x + Math.sin(c.yaw) * (3.4 + 5 * sp), c.ry + 1.12 + sl * (3.4 + 5 * sp) * .72, r.z + Math.cos(c.yaw) * (3.4 + 5 * sp)), d = A.clone().sub(P); c.pitch += (Math.atan2(d.y, Math.hypot(d.x, d.z)) - c.pitch) * ez(7); let yaw = Math.atan2(d.x, d.z), pitch = c.pitch, fov = 47 + 15 * sp * sp + 3 * r.tuck; c.roll += (-r.lean * .16 * smooth(3, 14, r.spd) - c.roll) * ez(5); let roll = c.roll;
    c.shake *= Math.exp(-dt * 5); const j = reduce ? 0 : (.0016 * sp * (r.air ? .3 : 1) * (1 + 2 * r.snow.mogul) + .018 * c.shake), t = this.t; pitch += j * (Math.sin(t * 41) + Math.sin(t * 67 + 1)); yaw += j * .6 * Math.sin(t * 53 + 2);
    if (c.eye && r.state !== 'ready' && r.tumble <= 0) { P.copy(this.me.fig.head).addScaledVector(new THREE.Vector3(Math.sin(r.dir), .3, Math.cos(r.dir)), .16); yaw = r.dir + clamp(wrap(r.yaw - r.dir), -.4, .4) * .5; pitch = Math.atan(sl) * .75 - .10; fov = 68 + 10 * sp; roll = -r.lean * .34; }
    // opening shot: skier to the right, the valley beyond
    c.blend = r.state === 'ready' ? 0 : Math.min(1, c.blend + dt / 1.5); const q = smooth(0, 1, c.blend); if (q < 1) { const a = r.dir - .50 + .05 * Math.sin(t * .13), T = new THREE.Vector3(r.x - Math.sin(a) * 4.2, r.y + 1.75, r.z - Math.cos(a) * 4.2); T.y = Math.max(T.y, w.height(T.x, T.z) + 1.05); P.lerpVectors(T, P, q); const y0 = r.dir - .50 + .22 * Math.min(1, cam.aspect / 1.7); yaw = y0 + wrap(yaw - y0) * q; pitch = lerp(-.085, pitch, q); fov = lerp(46, fov, q); roll *= q; }
    if (r.state === 'done') { c.end = Math.min(1, (c.end ?? 0) + dt / 4); const e = smooth(0, 1, c.end), a = c.yaw + 2.4 * e, T = new THREE.Vector3(r.x - Math.sin(a) * 5, r.y + 1.5, r.z - Math.cos(a) * 5); T.y = Math.max(T.y, w.height(T.x, T.z) + .8); P.lerp(T, e); yaw += wrap(Math.atan2(r.x - P.x, r.z - P.z) + .25 - yaw) * e; pitch = lerp(pitch, .06, e); } else c.end = 0;
    if (this.debug) { P.set(...this.debug.p); yaw = this.debug.yaw; pitch = this.debug.pitch; fov = this.debug.fov ?? 50; roll = 0; }
    cam.fov = cam.aspect < 1 ? Math.min(92, fov * 1.35) : fov; cam.position.copy(P); cam.up.set(0, 1, 0); cam.lookAt(P.x + Math.sin(yaw) * Math.cos(pitch), P.y + Math.sin(pitch), P.z + Math.cos(yaw) * Math.cos(pitch)); cam.rotateZ(roll); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  draw() {
    const { r, cam, ride, film } = this, at = new THREE.Vector3(ride.x, ride.y, ride.z); U.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / film.h; r.info.reset(); if (!this.debug || this.debug.track) this.tracks.render(r, ride); const f = this.debug?.at ? new THREE.Vector3(...this.debug.at) : at; this.people.begin(cam, f, this.q); this.people.draw(this.me, ride.x, ride.y, ride.z, 0, null, 0); this.crowd.draw(cam, ride, this.q); this.people.end(); this.forest.update(f, cam.position, this.q); this.terrain.update(cam.position); this.sky.update(cam);
    const ahead = f.clone().add(new THREE.Vector3(Math.sin(this.c.yaw) * 9, 0, Math.cos(this.c.yaw) * 9)); this.shadow.aim(ahead); r.setRenderTarget(this.shadow.rt); r.setClearColor(0, 1); r.clear(); r.render(this.cast, this.shadow.cam); U.uFocus.value.copy(f); r.setRenderTarget(film.hdr); r.clear(); r.render(this.scene, cam); this.lens(); film.finish(cam, reduce ? 0 : .6 * smooth(14, 36, ride.spd) * (ride.state === 'ride' ? 1 : 0), this.t, 1, this.flare ?? 0);
  }
  // is anything between the lens and the sun? checked against the ground and trunks, eased so it never blinks
  lens() { const p = this.cam.position; let open = 1; for (let d = 4; d < 900 && open; d *= 1.25) if (p.y + SUN.y * d < this.w.height(p.x + SUN.x * d, p.z + SUN.z * d) + (d > 14 ? this.w.sample(1, clamp(p.x + SUN.x * d, 1, W - 1), clamp(p.z + SUN.z * d, 1, H - 1)) * 15 : 0)) open = 0; this.flare = lerp(this.flare ?? 0, open, .08); }
  // ------------------------------------------------ readouts
  hud(dt) {
    if ($('hud').hidden) return; const r = this.ride; $('mph').textContent = Math.round(r.spd * MPH); $('time').textContent = this.fmt(r.clock); $('alt').textContent = `${Math.round(r.y * FT).toLocaleString('en-US')} ft`; if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('toast').className = ''; if (this.hintT > 0 && (this.hintT -= dt) <= 0) $('hint').classList.remove('on'); if (r.stuck > 3 && this.hintT <= 0) { $('hint').textContent = 'Out of hill. Press R to ride back up'; $('hint').classList.add('on'); this.hintT = 2; }
    this.trT = (this.trT ?? 0) - dt; if (this.trT <= 0) { this.trT = .25; const t = this.w.trailAt(r.x, r.z); if (t && t !== this.trail) { this.trail = t; const g = $('sym').getContext('2d'); g.clearRect(0, 0, 64, 64); symbol(g, t.d, 32, 32, 22); $('tname').textContent = t.n; } $('trail').classList.toggle('on', !!t); this.dotMap(); }
  }
  drawMap() {
    const w = this.w, B = this.mb = { x0: 560, z0: 1080, x1: 2960, z1: 2260 }, cw = 580, k = cw / (B.x1 - B.x0), ch = Math.round((B.z1 - B.z0) * k), c = this.mapBase = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'), im = g.createImageData(cw, ch); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const x = B.x0 + i / k, z = B.z0 + j / k, gr = w.grad(x, z, 3, {}), n = 1 / Math.hypot(gr.x, 1, gr.z), l = clamp((-gr.x * -.55 + .75 - gr.z * -.35) * n, 0, 1.15), a = w.sample(1, x, z) * (1 - w.sample(0, x, z)), q = (j * cw + i) * 4; im.data[q] = lerp(236, 74, a) * l; im.data[q + 1] = lerp(242, 104, a) * l; im.data[q + 2] = lerp(250, 98, a) * l; im.data[q + 3] = 255; } g.putImageData(im, 0, 0); const at = this.mapAt = p => [(p[0] - B.x0) * k, (p[1] - B.z0) * k]; g.lineWidth = 2; g.strokeStyle = '#40474f'; for (const l of w.info.lifts) { g.beginPath(); l.p.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p))); g.stroke(); } $('map').width = cw; $('map').height = ch;
  }
  markMap() { const c = this.mapRun = document.createElement('canvas'); c.width = this.mapBase.width; c.height = this.mapBase.height; const g = c.getContext('2d'); g.drawImage(this.mapBase, 0, 0); for (const [lw, s] of [[9, '#ffffff'], [5, '#d9480f']]) { g.lineWidth = lw; g.strokeStyle = s; g.lineJoin = g.lineCap = 'round'; g.beginPath(); this.routes[this.run].pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...this.mapAt(p))); g.stroke(); } this.dotMap(); }
  dotMap() { const g = $('map').getContext('2d'), r = this.ride, [x, y] = this.mapAt([r.x, r.z]); g.drawImage(this.mapRun, 0, 0); g.save(); g.translate(x, y); g.rotate(Math.PI - r.dir); g.beginPath(); g.moveTo(0, -17); g.lineTo(12, 13); g.lineTo(0, 7); g.lineTo(-12, 13); g.closePath(); g.fillStyle = '#10233a'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); g.fill(); g.restore(); }
}
const game = window.game = new Game(); game.LOOKS = LOOKS; game.manual = location.hash === '#manual'; game.boot().catch(e => { console.error(e); game.fail('The mountain did not load. Check your connection and reload the page.'); });

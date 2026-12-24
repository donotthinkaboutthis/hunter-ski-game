import * as THREE from '../vendor/three.module.js';
import { M, World, textures, SUN, FAR, clamp, lerp, smooth, W, H } from './world.js';
import { U, Shadow } from './light.js';
import { Daylight, HOURS, WEATHER } from './hours.js';
import { Terrain, Tracks } from './terrain.js';
import { Forest } from './forest.js';
import { Sky, Film } from './sky.js';
import { Ride, DT, wrap } from './ride.js';
import { loadRiders, Figure } from './rider.js';
import { People } from './people.js';
import { Crowd, LOOKS, rider } from './crowd.js';
import { Props, symbol } from './props.js';
import { Coins } from './coins.js';
import { Paint } from './paint.js';
import { Rocket } from './rocket.js';
import { Wild } from './wild.js';
import { Kick } from './kick.js';
import { Doll } from './doll.js';
import { Pad, help, legend, hint, armed, push, lost, foe } from './controls.js';
import { Spray } from './spray.js';
import { Sound } from './sound.js';
import { Pace } from './pace.js';
import { warm, lighten } from './warm.js';

const $ = id => document.getElementById(id), FT = 3.28084, MPH = 2.23694, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(M.key + '-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(M.key + '-' + k, JSON.stringify(v)); } catch { } } };
// how fast this computer is holds for every mountain
const speed = { get() { try { return JSON.parse(localStorage.getItem('ski-pace')); } catch { return null; } }, set(v) { try { localStorage.setItem('ski-pace', JSON.stringify(v)); } catch { } } };

document.title = `${M.name} Ski and Snowboard`; document.querySelector('h1').textContent = M.name; $('lead').textContent = M.lead; $('owner').textContent = M.credit; if (M.ground) $('ground').textContent = M.ground;

class Game {
  async boot() {
    const canvas = $('view'); let r; try { r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); } catch { return this.fail('This game needs WebGL 2. Turn on hardware acceleration in your browser settings, then reload.'); }
    if (!r.extensions.has('EXT_color_buffer_float') && !r.extensions.has('EXT_color_buffer_half_float')) return this.fail('Your graphics card cannot run this game in the browser.');
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.fail('The graphics driver restarted. Reload the page to ski again.'); });
    // the bar: the files, then what is made of them, then what the graphics card has to get ready. Between the big pieces the page gets a moment to show it
    let done = 0; const bar = v => { $('load').firstElementChild.style.transform = `scaleX(${v.toFixed(3)})`; }, step = () => bar(.55 * Math.min(1, ++done / 14)), breath = v => { bar(v); return new Promise(q => setTimeout(q, 0)); }; r.debug.checkShaderErrors = !!this.manual;
    const w = this.w = new World(); await w.load(step); await breath(.55 * done / 14); const T = textures(w, r); w.across = null; for (const [k, v] of Object.entries({ uHeight: 'height', uFarHeight: 'farHeight', uMidHeight: 'midHeight', uMid: 'mid', uTone: 'tone', uFarHills: 'farHills', uSlope: 'slope', uMask: 'mask', uLane: 'lane', uGrain: 'grain' })) U[k].value = T[v]; { const q = w.park.texture(); if (q) { U.uPark.value = q.t; U.uParkS.value.set(...q.size); q.box.forEach((b, i) => { U.uParkB.value[i].set(...b); U.uParkV.value[i] = q.row[i]; }); } }
    await Promise.all([loadRiders().then(step), document.fonts?.load('600 40px "Barlow Semi Condensed"').catch(() => 0)]); this.forest = new Forest(w); await this.forest.load(step); await breath(.58);
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.cast = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .35, FAR.size > 5e4 ? 62000 : 42000); this.terrain = new Terrain(); this.tracks = new Tracks(); this.shadow = new Shadow(); this.sky = new Sky(r); this.film = new Film(r); this.props = new Props(w); await breath(.64); this.day = new Daylight(r, w, T, this.forest, this.props); this.spray = new Spray(); this.sound = new Sound();
    this.options(); this.weather(this.val('hour'), this.val('sky')); this.sound.on = this.val('sound'); await breath(.68);
    this.ride = new Ride(w); this.people = new People(); this.me = this.people.add({ fig: new Figure() }, LOOKS.ski); this.routes = this.plan(); { const v = this.routes.find(q => q.n === (store.get('trail') ?? M.first)) ?? this.routes[0]; w.home = v.pts[0]; } this.crowd = new Crowd(w, this.people, this.props.lines); this.crowd.chairs = this.props.chairs; this.coins = new Coins(w); this.coins.turn(this.val('coins')); this.paint = new Paint(w, this.people, this.crowd, this.spray); this.paint.draw(this.val('paint')); this.rocket = new Rocket(w, this.spray); this.wild = this.paint.wild = new Wild(this); await this.wild.load(); this.kick = new Kick(this); this.scene.add(this.wild.group, this.coins.group, this.paint.group, this.rocket.group, this.terrain.group, this.forest.group, this.props.group, this.people.group, this.spray.group, this.sky.mesh); this.cast.add(this.wild.shadow, this.forest.shadowGroup, this.props.shadow, this.people.shadow, this.coins.shadow, this.paint.shadow, this.rocket.shadow);
    this.input = { steer: 0, tuck: 0, brake: 0, jump: false, flip: 0, style: false, boost: false, fire: false, gx: 0, gy: 0 }; this.mx = this.ax = 0; this.my = this.ay = .1; this.keys = new Set(); this.q = .6; this.t = 0; this.maps = new Map(); this.c = { off: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, fov: 50, shake: 0, push: 0, blend: 0, ry: 0, view: store.get('view') ?? 0, far: 0, back: false }; this.c.eye = this.c.view === 2; this.foot = [null, null]; this.best = store.get('best') ?? {}; this.top = store.get('top') ?? {}; this.pad = new Pad(); this.device = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
    this.drawMap(); this.menu(); this.bind(); await breath(.70); { const v = this.val('ride'); this.rider(v === 'ski' ? 'ski' : 'board', v === 'goofy'); } this.choose(Math.max(0, this.routes.findIndex(q => q.n === (store.get('trail') ?? M.first)))); legend($('keys'), this.device, this.paint.out);
    // how sharp the picture was when this computer last had time to spare, or for the first visit a careful guess
    { const was = speed.get(), n = this.window(), p = this.pace = new Pace(r.getContext(), was); p.k = clamp(Math.sqrt((was?.px ?? (matchMedia('(pointer:coarse)').matches ? 1e6 : 2.1e6)) / n), .45, 1); p.q = p.goal(); this.sharpen(true); }
    $('load').lastElementChild.textContent = 'Getting the snow, the trees and the animals ready'; await breath(.71); if (!this.manual) await this.pace.listen(); await warm(this, v => bar(.72 + .24 * v)); lighten([...this.props.group.children, ...this.terrain.group.children], [T.height, T.farHeight, T.midHeight, T.mid, T.slope, T.mask, T.lane, T.grain, this.forest.uAt, this.forest.uLook]); await breath(1);
    $('load').hidden = true; $('pick').hidden = $('go').hidden = $('keys').hidden = false; $('go').focus(); this.fit(); this.pace.rest(700); this.loop = t => this.frame(t); if (!this.manual) requestAnimationFrame(this.loop); this.ready = true;
  }
  // the trails of a route as one line from the top to the bottom
  plan() {
    const w = this.w; return M.runs.map(q => { const pts = []; for (const n of q.path) { let p = typeof n === 'string' ? this.piece(n) : n; if (pts.length) { let b = 1e9, j = 0, k = 0; const m = pts.length; pts.forEach((e, i) => p.forEach((a, q) => { const d = Math.hypot(a[0] - e[0], a[1] - e[1]) + .4 * (m - 1 - i) + .4 * q; if (d < b) { b = d; j = i; k = q; } })); while (k + 1 < p.length && (p[k][0] - pts[j][0]) * (p[k + 1][0] - p[k][0]) + (p[k][1] - pts[j][1]) * (p[k + 1][1] - p[k][1]) < 0) k++; pts.length = j + 1; p = p.slice(k); } pts.push(...p); } this.clear(pts); let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { ...q, pts, L, V: w.height(...pts[0]) - w.height(...pts.at(-1)) }; });
  }
  // a trail by its name, or with #2 the second piece of that name
  piece(n) { const [q, k = 1] = n.split('#'); return this.w.info.trails.filter(t => t.n === q && t.p[0][0] > 0)[k - 1].p; }
  // start a route past the lift: walk down the line until no hut or tower is within reach of the rider or the camera
  clear(p) { const w = this.w, near = ([x, z]) => w.obstacles(x, z, 9, []).some(o => o[3] !== 'tree' && Math.hypot(o[0] - x, o[1] - z) - o[2] < 7.5); for (let gone = 0; gone < 60 && near(p[0]); gone += 2) { const [a, b] = p, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= 2) p.shift(); else p[0] = [lerp(a[0], b[0], 2 / d), lerp(a[1], b[1], 2 / d)]; } }
  // the hour and the weather change the light, how far one can see and how the snow rides
  weather(hour, sky) { const d = this.day; d.set(hour, sky); this.forest.limit = d.reach + 40; U.uGust.value = d.wind; this.spray.weather(d.fall, d.wind, d.sky === 'clear'); }
  fail(m) { $('fail').hidden = false; $('fail').textContent = m; }
  menu() {
    this.routes.forEach((q, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 72; symbol(c.getContext('2d'), q.d, 36, 36, 24); const n = document.createElement('span'), s = document.createElement('small'); n.textContent = q.n; s.innerHTML = `${(q.L * FT / 5280).toFixed(1)} mi, ${Math.round(q.V * FT / 10) * 10} ft<i> drop</i>`; n.title = q.about; b.append(c, n, s); b.onclick = e => { this.choose(i); this.focusGo(e); }; b.ondblclick = () => this.play(); $('runs').append(b); }); $('title').classList.toggle('many', this.routes.length > 7); document.fonts?.ready.then(() => this.fit());
    $('go').onclick = () => this.play(); $('again').onclick = () => this.paused ? this.pause(false) : this.again(); $('other').onclick = () => { this.paused = false; this.choose(this.run); this.show('title'); }; $('bPause').onclick = () => this.pause(true); $('redo').onclick = () => this.again();
  }
  // what can be set, on the title page and again when paused. The answers are kept for the next visit
  options() {
    const yes = [[false, 'Off'], [true, 'On']], names = o => Object.entries(o).map(([k, v]) => [k, v.n]), kind = store.get('kind') === 'board' ? store.get('goofy') ? 'goofy' : 'board' : 'ski';
    this.opts = [['ride', 'Ride', [['ski', 'Skis'], ['board', 'Snowboard'], ['goofy', 'Goofy board']], kind], ['hour', 'Time of day', names(HOURS), 'midday'], ['sky', 'Weather', names(WEATHER), 'clear'], ['coins', 'Coins', yes, false], ['paint', 'Paintball', yes, false], ['sound', 'Sound', yes, true]].map(([k, n, v, d]) => {
      const e = document.createElement('div'), s = document.createElement('span'), box = document.createElement('div'), l = document.createElement('button'), b = document.createElement('b'), r = document.createElement('button'), was = store.get(k), o = { k, v, e, b, at: v.some(q => q[0] === was) ? was : d }; e.className = 'opt'; s.textContent = n; l.setAttribute('aria-label', n + ', previous'); r.setAttribute('aria-label', n + ', next'); b.setAttribute('aria-live', 'polite'); box.append(l, b, r); e.append(s, box); e.onclick = q => { this.option(k, q.target === l ? -1 : 1); this.focusGo(q); }; $('opts').append(e); this.label(o); return o; });
  }
  val(k) { return this.opts.find(o => o.k === k).at; }
  label(o) { o.b.textContent = o.v.find(q => q[0] === o.at)[1]; o.b.className = o.at === false ? 'no' : ''; }
  option(k, step = 1, to) {
    const o = this.opts.find(o => o.k === k), i = o.v.findIndex(q => q[0] === o.at), v = o.at = to ?? o.v[(i + step + o.v.length) % o.v.length][0]; store.set(k, v); this.label(o);
    if (k === 'ride') this.rider(v === 'ski' ? 'ski' : 'board', v === 'goofy'); else if (k === 'hour' || k === 'sky') { const f = () => this.weather(this.val('hour'), this.val('sky')); clearTimeout(this.skyT); if (this.manual) f(); else this.skyT = setTimeout(f, 90); } /* new shadows take a moment, so not for each step on the way to the hour one wants */ else if (k === 'coins') { this.coins.turn(v); this.coins.reset(); } else if (k === 'paint') { this.paint.draw(v); legend($('keys'), this.device, v); } else if (this.sound.on !== v) this.sound.toggle();
  }
  // arrows and the controller walk down the trails and on into the options; paused there are only the options
  cursor(d) { const n = this.routes.length, m = this.opts.length, title = !$('title').hidden, i = this.cur ?? (title ? this.run : n - (d > 0)); this.point(title ? (i + d + n + m) % (n + m) : n + (i - n + d + m) % m); }
  point(i) { const n = this.routes.length; this.cur = i; this.opts.forEach((o, k) => o.e.classList.toggle('on', k === i - n)); if (i < n) this.choose(i); }
  across(d) { const n = this.routes.length, i = this.cur ?? this.run; if (i >= n) this.option(this.opts[i - n].k, d); else if (d > 0) this.point(n + Math.min(i, this.opts.length - 1)); }
  // after a pick with the mouse, Enter drops in
  focusGo(e) { if (e.detail) $('go').focus({ focusVisible: false }); }
  // skis or a snowboard, and for a board which foot goes first
  rider(kind, goofy = this.ride.goofy) {
    const r = this.ride, f = this.me.fig; r.kind = kind; r.goofy = goofy; r.sw = false; store.set('kind', kind); store.set('goofy', goofy); f.wear(kind, goofy); this.people.dress(this.me, LOOKS[kind]); this.paint.coat.value.set(LOOKS[kind].jacket[0]);
  }
  again() { this.choose(this.run); this.play(); }
  // help follows whatever was touched last
  by(d) { if (d === this.device) return; this.device = d; legend($('keys'), d, this.paint.out); if (this.hintT > 0) $('hint').textContent = this.paint.out ? armed(d) : hint(d); if (!$('help').hidden) help($('ctl'), $('tips'), d, this.ride.kind, this.w.park.turns.length); }
  choose(i) {
    this.run = i = clamp(i, 0, this.routes.length - 1); store.set('trail', this.routes[i].n); [...$('runs').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); const p = this.routes[i].pts, [x, z] = p[0], n = p.find(q => Math.hypot(q[0] - x, q[1] - z) > 14) ?? p[1]; this.ride.reset(x, z, Math.atan2(n[0] - x, n[1] - z)); this.me.fig.ready = false; this.c.blend = 0; this.c.snap = true; this.foot = [null, null]; this.paused = false; this.trail = null; this.mouse = false; this.purr = this.slow = 0; this.coins.reset(); this.crowd.move(this.ride); this.paint.reset(); this.me.doll = null; this.wild?.reset(); this.lend(false); this.mapRun = null; clearTimeout(this.mapT); this.mapT = setTimeout(() => this.dotMap(), 180); if (this.ready) { this.sharpen(true); this.pace.rest(600); }
  }
  play() { if (!this.ready) return; this.sound.start(); this.pace.rest(1200); this.paused = false; if (this.ride.state !== 'ready') this.choose(this.run); this.ride.go(); $('menu').classList.add('off'); $('credit').classList.add('off'); $('hud').hidden = false; $('touch').hidden = !matchMedia('(pointer:coarse)').matches; $('view').focus(); this.pad.mute = true; this.cur = null; this.point(this.run + 100); this.cur = null; this.tell(this.paint.out ? armed(this.device) : hint(this.device), 7); }
  show(k, full = false) { this.cur = null; this.opts.forEach(o => o.e.classList.remove('on')); (k === 'title' ? $('pick') : $('optsHere')).append($('opts')); $('optsHere').hidden = !full; $('aim').hidden = $('lock').hidden = true; $('help').hidden = $('redo').hidden = !full; $('card').classList.toggle('wide', full); $('title').hidden = k !== 'title'; $('card').hidden = k !== 'card'; $('menu').classList.remove('off'); $('credit').classList.toggle('off', k === 'card'); $('hud').hidden = true; $('touch').hidden = true; (k === 'title' ? $('go') : $('again')).focus(); this.fit(); }
  pause(p) { if (this.ride.state !== 'ride' || p === this.paused) return; this.paused = p; p ? this.keepPace() : this.pace.rest(500); this.sound.pause(p); if (p) { this.had = this.paint.out; $('ch').textContent = 'Paused'; $('again').textContent = 'Keep riding'; this.stats(); help($('ctl'), $('tips'), this.device, this.ride.kind, this.w.park.turns.length); this.show('card', true); } else { $('menu').classList.add('off'); $('hud').hidden = false; $('touch').hidden = !matchMedia('(pointer:coarse)').matches; $('view').focus(); if (this.paint.out && !this.had) this.tell(armed(this.device)); } }
  stats() { const r = this.ride, S = [['Time', this.fmt(r.clock)], ['Top speed', `${Math.round(r.top * MPH)} <small>mph</small>`], ['Vertical', `${Math.round(r.drop * FT).toLocaleString('en-US')} <small>ft</small>`], ['Distance', `${(r.dist * FT / 5280).toFixed(2)} <small>mi</small>`], ['Falls', r.falls], ['Score', r.score.toLocaleString('en-US')]]; if (this.coins.on || this.coins.count) S.push(['Coins', `${this.coins.count} <small>+${this.coins.value.toLocaleString('en-US')}</small>`]); if (this.wild.wins) S.push(['Animals', `${this.wild.wins} <small>beaten</small>`]); if (this.paint.shots) S.push(['Paintball', `${this.paint.hits} <small>of ${this.paint.shots} hit</small>`]); if (r.bestTrick) S.push(['Best trick', `<small>${r.bestTrick[0]}, +${r.bestTrick[1].toLocaleString('en-US')}</small>`]); $('stats').innerHTML = S.map(([a, b]) => `<div${a === 'Best trick' ? ' class="long"' : ''}><dt>${a}</dt><dd>${b}</dd></div>`).join(''); }
  fmt(t) { return `${t / 60 | 0}:${(t % 60).toFixed(1).padStart(4, '0')}`; }
  finish() {
    const r = this.ride; r.state = 'done'; this.keepPace(); const q = this.routes[this.run], bonus = r.falls ? 0 : 1000; r.score += bonus; const high = this.top[q.n] ?? 0; if (r.score > high) { this.top[q.n] = r.score; store.set('top', this.top); } const old = this.best[q.n], rec = !old || r.clock < old; if (rec) { this.best[q.n] = r.clock; store.set('best', this.best); } this.sound.hit(.25, 300); setTimeout(() => { if (r.state !== 'done') return; $('ch').textContent = rec && old ? 'New best time' : q.home ?? 'Back at the lodge'; $('again').textContent = 'Ride back up'; this.stats(); if (!rec) $('stats').insertAdjacentHTML('beforeend', `<div><dt>Best time here</dt><dd>${this.fmt(old)}</dd></div>`); if (high) $('stats').insertAdjacentHTML('beforeend', `<div><dt>${r.score > high ? 'Best score before' : 'Best score here'}</dt><dd>${high.toLocaleString('en-US')}</dd></div>`); this.show('card'); }, 2200);
  }
  bind() {
    const K = this.keys; addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const menu = !$('menu').classList.contains('off'); if (/^(Arrow|Space)/.test(e.code) && !menu) e.preventDefault(); if (e.repeat) return; K.add(e.code); this.by('keys'); this.sound.wake();
      if (menu && (!$('title').hidden || this.paused)) { if (/ArrowUp|ArrowDown/.test(e.code)) { e.preventDefault(); this.cursor(e.code === 'ArrowDown' ? 1 : -1); } if (/ArrowLeft|ArrowRight/.test(e.code)) this.across(e.code === 'ArrowRight' ? 1 : -1); } if (e.code === 'Enter' && menu && document.activeElement?.tagName !== 'BUTTON') $('title').hidden ? $('again').click() : this.play();
      if (e.code === 'Escape' || e.code === 'KeyP') this.pause(!this.paused); if (e.code === 'KeyR' && this.ride.state !== 'ready') this.again(); if (e.code === 'KeyM') { this.option('sound'); this.toast(this.sound.on ? 'Sound on' : 'Sound off', '', 0); } if (e.code === 'KeyG' && !menu) this.gun(); if (e.code === 'KeyN' && this.ready) { $('fps').hidden = !$('fps').hidden; this.told = 0; } if (e.code === 'KeyC' && !menu) this.view(); });
    addEventListener('keyup', e => K.delete(e.code)); addEventListener('pointerdown', () => this.sound.wake()); addEventListener('gamepadconnected', () => this.toast('Controller ready', '', 0)); addEventListener('gamepaddisconnected', () => { if (this.device !== 'pad') return; this.by('keys'); this.pause(true); });
    addEventListener('blur', () => { K.clear(); this.pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && this.pause(true)); addEventListener('resize', () => { this.fit(); clearTimeout(this.sizeT); if (this.manual) this.resize(); else this.sizeT = setTimeout(() => this.resize(), 140); }); /* once the window has come to rest, not at each step of the way */ addEventListener('pagehide', () => this.keepPace());
    let id = null, x0 = 0, y0 = 0; const v = $('view'); v.addEventListener('pointerdown', e => { v.focus(); if (e.pointerType !== 'mouse') { id = e.pointerId; x0 = e.clientX; y0 = e.clientY; this.by('touch'); } else if (e.button === 0) { this.trig = true; this.see(e); } }); addEventListener('pointermove', e => { if (e.pointerType === 'mouse') this.see(e); if (e.pointerId === id) { this.drag = clamp((e.clientX - x0) / 70, -1, 1); this.pull = Math.abs(e.clientY - y0) > 46 ? Math.sign(y0 - e.clientY) : 0; if (!this.ride.air) y0 = e.clientY; } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType === 'mouse') this.trig = false; if (e.pointerId === id) { id = null; this.drag = this.pull = 0; } }); this.held = {}; $('bView').onclick = () => this.view(); for (const b of [...$('touch').children, $('bBack')]) { const down = v => { this.held[b.dataset.k] = v; b.classList.toggle('on', !!v); }; b.onpointerdown = e => { b.setPointerCapture(e.pointerId); down(1); }; b.onpointerup = b.onpointercancel = () => down(0); }
  }
  read() {
    const k = (...c) => c.some(q => this.keys.has(q)) ? 1 : 0, i = this.input, h = this.held; let st = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA') + (this.drag ?? 0), tu = k('ArrowUp', 'KeyW') || h.tuck, br = k('ArrowDown', 'KeyS') || h.brake, j = k('Space') || h.jump, f = k('KeyX') - k('KeyZ') + (this.pull ?? 0);
    i.steer = st; i.tuck = tu ? 1 : 0; i.brake = +br || 0; i.jump = !!j; i.flip = Math.sign(f); i.style = !!(k('KeyV') || h.style); i.boost = !!(k('ShiftLeft', 'ShiftRight') || h.boost); i.back = !!(k('KeyB') || h.back); i.kick = !!(k('KeyE', 'KeyK') || h.kick); i.fire = !!(k('KeyF') || h.fire || this.trig); i.gx = i.gy = 0; this.pad.ride(i, this.paint.out, this.ride.air); if (this.paint.out) { this.sx = i.gx; this.sy = i.gy; i.gx = i.gy = 0; } i.steer = clamp(i.steer, -1, 1); return i;
  }
  // the controller works the menus too
  pads(dt) {
    const p = this.pad.poll(dt); if (!p || !this.ready) return; const h = p.hit, n = this.routes.length; if (p.any || Math.abs(this.pad.now.axes[0]) > .5) this.by('pad'); if (!p.any) return;
    if ($('menu').classList.contains('off')) { if (h.menu) this.pause(true); else if (h.view) this.again(); else if (h.y) this.view(); else if (h.gun) this.gun(); return; }
    if (!$('title').hidden || this.paused) { if (h.up || h.down) this.cursor(h.down ? 1 : -1); if (h.left || h.right) this.across(h.right ? 1 : -1); }
    if (!$('title').hidden) { if (h.lb) this.point(this.run); if (h.rb) this.point(n); if (h.a || h.menu) this.play(); }
    else if (h.a || (h.menu && this.paused)) $('again').click(); else if (h.b) $('other').click(); else if (h.view) this.again();
  }
  toast(a, b, tone) { const t = $('toast'); t.children[0].textContent = a; t.children[1].textContent = b; t.className = 'on' + (tone === 2 ? ' bad' : ''); this.toastT = 1.9; }
  // ------------------------------------------------ one frame
  frame(now) {
    requestAnimationFrame(this.loop); const p = this.pace, dt = p.due(now); if (!dt) return; p.start(); try { this.pads(dt); this.advance(this.paused ? 0 : Math.min(dt, .05)); } catch (e) { this.trip(e, now); } try { this.draw(); } catch (e) { this.trip(e, now); } p.stop();
    const riding = this.ride.state === 'ride' && !this.paused; if (p.judge(now, dt, riding)) this.sharpen(!riding); this.q = p.q; if (!$('fps').hidden && now - (this.told ?? 0) > 500) { this.told = now; this.tellPace(); }
  }
  // one mistake somewhere must never stop the picture: whoever is falling, flying or attacking is taken away, and if that is not enough the ride starts again
  trip(e, now) {
    this.trips = (this.trips ?? 0) + 1; if (this.trips < 20) console.error(e); const again = now - (this.tripT ?? -1e9) < 1500 ? ++this.row : this.row = 0; this.tripT = now; const r = this.ride, me = this.me;
    for (const a of [...this.crowd.a, ...this.crowd.still]) if (a.doll) { a.doll = null; a.fig.ready = false; } if (me.doll) { me.doll = null; me.fig.ready = false; r.getUp(...this.last); } this.paint.reset(); this.wild.reset(); this.lend(false); if (again === 4 && r.state === 'ride') { this.choose(this.run); this.play(); }
  }
  // nor may a number that is none, because it spreads from one part to the next and stays: back to the last place where all was well
  whole() {
    const r = this.ride, me = this.me; if (Number.isFinite(r.x + r.y + r.z + r.vx + r.vy + r.vz + r.dir + r.yaw)) { this.last = [r.x, r.z, r.dir]; return; } console.warn('The ride lost its place'); for (const k in r) if (Number.isNaN(r[k])) r[k] = 0;
    const [x, z, dir] = this.last ?? this.routes[this.run].pts[0].concat(0); r.dir = dir; r.vx = r.vz = r.vy = 0; r.rail = null; r.air = r.big = false; me.doll = null; me.fig.ready = false; r.getUp(x, z); this.c.snap = true;
  }
  // the canvas is as large as the window, no more than one and a half dots of it to each unit of the page
  window() { const d = Math.min(devicePixelRatio || 1, 1.5), w = Math.max(320, innerWidth), h = Math.max(200, innerHeight), W0 = Math.round(w * d), H0 = Math.round(h * d); this.cam.aspect = w / h; if (W0 !== this.cw || H0 !== this.ch) { this.cw = W0; this.ch = H0; this.r.setPixelRatio(1); this.r.setSize(W0, H0, false); } return W0 * H0; }
  resize() { const was = this.cw * this.ch, n = this.window(), p = this.pace; if (p && n !== was) { p.k = clamp(p.k * Math.sqrt(was / n), .45, 1); p.rest(700); this.film.fw = 0; this.sharpen(true); } this.fit(); }
  // the picture behind the canvas has as many dots as the pace allows. calm: nobody is riding, so the memory for it may be made again, with some room to grow
  sharpen(calm) {
    const p = this.pace, f = this.film; if (calm) { const A = p.k > .74 ? 1 : Math.min(1, p.k * 1.25), s = p.k < .6 ? 2 : p.k > .7 ? 4 : f.s ?? 4; if (!f.fw || Math.abs(A - p.top) > .07 || s !== f.s) { p.top = A; f.size(Math.round(this.cw * A), Math.round(this.ch * A), s); } } p.k = Math.min(p.k, p.top); f.use(p.k / p.top);
  }
  // N shows how it runs, and on what
  tellPace() {
    const p = this.pace, f = this.film; if (this.card === undefined) { const g = this.r.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), n = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; this.card = (/ANGLE \([^,]+, (.+?)(?: \(0x| Direct3D| OpenGL|,|\)$)/.exec(n)?.[1] ?? n).replace(/^ANGLE Metal Renderer: /, ''); }
    $('fps').textContent = `${Math.round(p.fps)} fps, ${f.w} x ${f.h}${p.card ? `, graphics card ${p.card.toFixed(1)} ms` : ''}, script ${(p.script ?? 0).toFixed(1)} ms a picture${p.stops.length ? `, ${p.stops.length} stops, longest ${Math.max(...p.stops)} ms` : ', no stops'}${this.card ? `. ${this.card}` : ''}`;
  }
  keepPace() { const p = this.pace; if (p && this.ready) speed.set({ px: Math.round(p.k * p.k * this.cw * this.ch), every: p.kept.every }); }
  // many trails in a small window: the rows give way until the name fits again, under the links at the top
  fit() {
    const t = $('title'), R = $('runs'), n = R.children.length; if (t.hidden || !n) return; R.classList.remove('tight'); t.scrollTop = 0; let row = Math.min(...[...R.children].map(b => b.offsetHeight));
    for (let i = 0; i < 4; i++) { const g = document.createRange(); g.selectNodeContents(document.querySelector('h1')); const h = g.getBoundingClientRect(), s = $('site').getBoundingClientRect(), over = Math.max(0, (s.width && s.left < h.right && s.right > h.left ? s.bottom : 2) - h.top) + Math.max(0, t.scrollHeight - t.clientHeight - 1); if (over <= 0) return; row = Math.max(24, row - Math.ceil(over / n)); R.style.setProperty('--row', `${row}px`); R.classList.add('tight'); }
  }
  advance(dt) {
    const r = this.ride, w = this.w; this.t += dt; U.uTime.value = this.t % 3600; const inp = this.read();
    // steps of about 1/120 s that end exactly when the picture is taken: left-over time would show as a stutter
    if (dt > 0) for (let n = Math.max(1, Math.round(dt / DT)), i = n; i > 0; i--) r.step(inp, dt / n); for (const e of r.events) this.event(e); r.events.length = 0; const fig = this.me.fig; if (dt > 0) { if (this.me.doll) this.flung(dt); this.whole(); if (!this.me.doll) fig.pose(r, w, dt); this.people.write(this.me, fig.B, r.x, r.y, r.z); } this.marks(r, fig, this.foot); for (const a of this.crowd.a) if (a.d < 34 && a.v > .3 && a.age === 0) this.marks(a.r, a.fig, a.foot ??= [null, null]);
    if (dt > 0) { this.crowd.update(dt, r); this.wild.update(dt); this.kick.update(dt); this.paint.update(dt, r, fig); this.news(); this.gold(dt); this.props.update(this.t, r, this.cam.position); this.spray.emit(r, fig, dt); this.rocket.update(dt, r, fig, this.day.ev, !this.c.eye || r.tumble > 0); this.spray.update(dt, r); if (r.thrust > .5 && (this.purr -= dt) < 0) { this.purr = .4; this.pad.rumble(.10, .20, 440); } } this.sound.update(r, r.state === 'ready', this.day.sky === 'storm' ? 1 : 0); this.camera(dt); this.arm(dt, inp); this.hud(dt);
    if (r.state === 'ride' && !r.limp && (M.done ? M.done(r.x, r.z) : this.home(r))) this.finish();
  }
  // thrown by an animal: the body falls by itself, and the rider gets up where it has come to rest
  hurl(v, s, a, b) {
    const r = this.ride, me = this.me; if (r.state !== 'ride' || r.limp) return false; const at = new THREE.Vector3(r.x, r.y, r.z), vel = new THREE.Vector3(r.vx, r.vy, r.vz); me.stance = rider({ x: r.x, y: r.y, z: r.z, dir: r.dir, yaw: r.dir, sw: r.sw, state: 'ride' }); const d = me.doll = new Doll(me, this.w, at, vel, v, 'toss', this.spray); d.quick = true; d.hurl(v, s); r.fling();
    this.toast(a, b ?? '', 2); this.pad.rumble(1, .9, 420); this.sound.hit(1, 70); this.c.shake = 1; return true;
  }
  flung(dt) { const r = this.ride, me = this.me, D = me.doll; D.step(dt); r.x = clamp(D.at.x, 12, W - 12); r.z = clamp(D.at.z, 12, H - 12); r.y = D.phase === 'fall' ? Math.max(D.at.y, D.hips - .9) : D.at.y; if (D.phase !== 'done') return; me.doll = null; me.fig.ready = false; r.getUp(r.x, r.z); me.fig.pose(r, this.w, dt); }
  // what the animals have to say for themselves
  news() {
    for (const e of this.wild.said) { if (e.type === 'splat') { this.sound.splat(e.far); continue; } if (e.type === 'foe') { this.lend(true); this.toast('Fight him off', '', 2); this.tell(foe(this.device), 6); continue; } if (e.pts) this.ride.score += e.pts; if (e.pts >= 250) this.pad.rumble(.6, .6, 260); if (e.small && this.toastT > .9 && !$('toast').classList.contains('small')) continue; this.toast(e.a, e.pts ? `${e.b ? e.b + ', ' : ''}+${e.pts.toLocaleString('en-US')}` : e.b, e.tone); $('toast').classList.toggle('small', !!e.small); } this.wild.said.length = 0; if (this.lent && !this.wild.foe) this.lend(false);
  }
  // whoever rides without the marker gets one for as long as Sasquatch is after them
  lend(on) { if (on === !!this.lent || on && this.paint.out) return; this.lent = on; this.paint.draw(on ? true : this.val('paint')); }
  // the end of the route
  home(r) { const p = this.routes[this.run].pts, [x, z] = p.at(-1); return Math.hypot(r.x - x, r.z - z) < 42; }
  // what each rider leaves in the snow: two thin tracks, or a wide one that narrows on edge and smears when it slides
  marks(r, fig, F) {
    const sn = r.snow, e = Math.abs(r.edge), put = (i, x, z, w, depth, scrape) => { const p = F[i]; if (p) { const d = Math.hypot(x - p[0], z - p[1]); if (d < .10) return; if (d < 3) this.tracks.add(p[0], p[1], x, z, w, depth, scrape); } F[i] = [x, z]; };
    if (r.air || r.rail || r.state === 'ready') { F[0] = F[1] = null; return; }
    if (fig.kind === 'board') { const m = fig.B[16].elements, fx = Math.sin(r.dir), fz = Math.cos(r.dir), sk = Math.abs(m[8] * -fz + m[10] * fx), c = Math.sqrt(Math.max(0, 1 - sk * sk)), off = Math.sign(r.edge) * .10 * smooth(.05, .4, e) * c; put(0, m[12] - fz * off, m[14] + fx * off, .70 * sk + .125 * c * lerp(1, .34, smooth(.05, .5, e)) + .35 * (r.tumble > 0), clamp(.12 + .60 * sn.loose + .55 * e * c, 0, 1) * (1 - .4 * sk), .30 + .65 * Math.max(e, sk)); return; }
    for (let i = 0; i < 2; i++) { const f = fig.foot[i], sk = clamp(r.brake * .9 + r.skid * .7, 0, 1); put(i, f.x, f.z, .055 + .26 * sk + .35 * (r.tumble > 0), clamp(.16 + .62 * sn.loose + .42 * e, 0, 1) * (1 - .4 * sk), .25 + .7 * Math.max(e, sk)); }
  }
  gold(dt) { const C = this.coins; C.update(dt, this.cam.position); for (const { c, v } of C.take(this.ride, this.t) ?? []) { this.sound.coin(C.streak, c.big); this.pad.rumble(c.big ? .5 : .12, .3, c.big ? 160 : 40); this.spray.drops({ x: c.x, y: c.y, z: c.z }, { x: this.ride.vx * .7, y: 1.5, z: this.ride.vz * .7 }, [1.6, .95, .22], c.big ? 60 : 14, c.big ? 4 : 2, c.big ? .16 : .11); if (c.big) this.toast('Big coin', `+${v}`, 1); } }
  tell(text, s = 6) { this.hintT = s; $('hint').textContent = text; $('hint').classList.add('on'); }
  gun() { if (this.lent) return; this.option('paint'); this.toast(this.paint.out ? 'Paintball gun out' : 'Paintball gun away', '', 0); if (this.paint.out) this.tell(armed(this.device)); else if (this.hintT > 0) $('hint').textContent = hint(this.device); }
  see(e) { this.mouse = true; this.px = e.clientX / innerWidth * 2 - 1; this.py = 1 - e.clientY / innerHeight * 2; }
  // the marker: where it points, who it has found, when it fires. A mouse has to be exact, a thumb gets help, and on a touch screen or with keys alone it finds the nearest rider by itself
  arm(dt, inp) {
    const p = this.paint, r = this.ride, on = p.out && r.state === 'ride' && !this.paused && !$('hud').hidden, by = this.device, free = by === 'touch' || by === 'keys' && !this.mouse; $('view').classList.toggle('armed', on); if ($('aim').hidden === on) { $('aim').hidden = !on; $('touch').querySelector('[data-k=fire]').hidden = !p.out; } if (!on) { $('lock').hidden = true; return; }
    const ez = 1 - Math.exp(-dt * (by === 'pad' ? 9 : 30)), tx = by === 'pad' ? this.sx * .85 : free ? 0 : this.px, ty = by === 'pad' ? .10 - this.sy * .6 : free ? .08 : this.py; this.mx += (tx - this.mx) * ez; this.my += (ty - this.my) * ez; const t = free ? p.seek(this.cam, this.mx, this.my, r, dt) : p.sight(this.cam, this.mx, this.my, r, by === 'pad' ? .11 : .032);
    // the ring stands where a mouse or a stick points. A marker that aims by itself puts it on the rider it found, and it glides over from the last one
    { const to = free && t ? t.q.clone().project(this.cam) : { x: this.mx, y: this.my }, who = free ? t?.a : this, k = free ? Math.exp(-dt * 13) : 0; if (who !== this.who) { this.who = who; this.gx = this.ax - to.x; this.gy = this.ay - to.y; } this.ax = to.x + (this.gx *= k); this.ay = to.y + (this.gy *= k); }
    if (dt > 0 && inp.fire && p.fire(r)) { this.sound.pop(); this.pad.rumble(.25, .5, 45); } const X = x => (x * .5 + .5) * innerWidth, Y = y => (.5 - y * .5) * innerHeight, L = $('lock'); $('aim').style.transform = `translate(${X(this.ax).toFixed(1)}px,${Y(this.ay).toFixed(1)}px)`; $('aim').className = (t ? 'lock' : '') + (free && t ? ' self' : '') + (p.kick > .5 ? ' fire' : ''); L.hidden = !t;
    if (t) { const a = new THREE.Vector3(t.x, t.y + (t.top ?? (t.low ? 1.1 : 1.95)), t.z).project(this.cam), b = new THREE.Vector3(t.x, t.y - .1, t.z).project(this.cam), h = Math.max(26, Y(b.y) - Y(a.y)), w = Math.max(20, h * (t.wild ? 1.05 : .62)); L.style.transform = `translate(${(X((a.x + b.x) / 2) - w / 2).toFixed(1)}px,${((Y(a.y) + Y(b.y)) / 2 - h / 2).toFixed(1)}px)`; L.style.width = w.toFixed(1) + 'px'; L.style.height = h.toFixed(1) + 'px'; }
    for (const e of p.said) { if (e.type === 'splat') { this.sound.splat(e.far); continue; } r.score += e.pts; this.sound.splat(e.far); this.sound.drama(e.kind, e.far); this.pad.rumble(.35, .5, 120); this.toast(e.name, `Hit from ${Math.round(e.far * FT)} ft, +${e.pts}`, 1); } p.said.length = 0;
  }
  event(e) { const c = this.c; if (e.type === 'boost') { this.flown = true; this.rocket.kick = 1; this.sound.ignite(); this.pad.rumble(.5, .7, 170); c.shake = Math.max(c.shake, .2); return; } if (e.type === 'kick') { this.sound.burst(700, 1900, .16, .5, .8); return; } if (e.type === 'rail') { this.pad.rumble(.3 + .4 * e.a, .6, 110); this.sound.clank(.4 + .6 * e.a); return; } if (e.type === 'land') { if (e.a > .08) { this.pad.rumble(e.a * .9, .15 + .4 * e.a, 90 + 170 * e.a); this.spray.burst(this.ride, e.a); this.sound.hit(.25 + .75 * e.a); c.shake = Math.max(c.shake, e.a); } return; } if (e.type === 'fall') { this.pad.rumble(1, .8, 380); this.spray.burst(this.ride, .8); this.sound.hit(1, 70); c.shake = 1; } if (e.type === 'bump') { this.pad.rumble(.5, .6, 140); this.sound.hit(.6, 200); c.shake = .6; } this.toast(e.a, e.b, e.tone); }
  // close behind, further back, through the goggles
  view() { const c = this.c; c.view = (c.view + 1) % 3; c.eye = c.view === 2; store.set('view', c.view); this.toast(['Close view', 'Far view', 'Goggle view'][c.view], '', 0); }
  camera(dt) {
    const r = this.ride, c = this.c, cam = this.cam, w = this.w, ez = k => 1 - Math.exp(-dt * k), sp = clamp(r.spd / 30, 0, 1.1); if (c.snap) { c.yaw = r.dir; c.ry = r.y; c.off.set(-Math.sin(r.dir) * 5, 1.9, -Math.cos(r.dir) * 5); c.pitch = -.2; c.snap = false; }
    // knocked down by an animal: turn so that both are in the picture
    const by = r.limp && this.by && Math.hypot(this.by.x - r.x, this.by.z - r.z) < 16 ? Math.atan2(this.by.x - r.x, this.by.z - r.z) : null, side = cam.aspect < 1 ? .4 : .7; if (by !== null) c.yaw += wrap(by + (wrap(c.yaw - by) < 0 ? -side : side) - c.yaw) * ez(2.4); else c.yaw += wrap(r.dir - c.yaw) * ez(r.air ? 1.6 : 3.6); c.push += (r.thrust - c.push) * ez(4); c.far += ((c.view === 1 ? 1 : 0) - c.far) * ez(5);
    // the far view pulls back as the rider leaves the start, where a hut or a lift may stand behind. Looking behind is a cut to the other side, not a swing
    const back = !!this.input.back && r.state === 'ride', cut = back !== c.back, far = c.far * smooth(0, 16, r.dist), a = c.yaw + (back ? Math.PI : 0), sa = Math.sin(a), ca = Math.cos(a); c.back = back;
    const D = lerp(4.7 + 1.5 * sp, 11.5 + 3.5 * sp, far) + .8 * (r.air ? 1 : 0) + .6 * c.push, gr = w.grad(r.x, r.z, 3, {}), sl = gr.x * sa + gr.z * ca, want = new THREE.Vector3(-sa * D, lerp(1.72 + .25 * sp, 3.9 + .7 * sp, far) + (back ? .35 : 0) - sl * D * .80, -ca * D); c.off.lerp(want, cut ? 1 : ez(8)); c.ry += (r.y - c.ry) * ez(16); c.ry = clamp(c.ry, r.y - .4, r.y + .4);
    const P = new THREE.Vector3(r.x + c.off.x, c.ry + c.off.y, r.z + c.off.z); P.y = Math.max(P.y, w.height(P.x, P.z) + .75 + .9 * far); const A = new THREE.Vector3(r.x + sa * (3.4 + 5 * sp), c.ry + 1.12 + sl * (3.4 + 5 * sp) * .72, r.z + ca * (3.4 + 5 * sp)), d = A.clone().sub(P); c.pitch += (Math.atan2(d.y, Math.hypot(d.x, d.z)) - c.pitch) * (cut ? 1 : ez(7)); let yaw = Math.atan2(d.x, d.z), pitch = c.pitch, fov = 47 + 15 * sp * sp + 3 * r.tuck + 7 * c.push; c.roll += (-r.lean * .16 * smooth(3, 14, r.spd) - c.roll) * ez(5); let roll = back ? -c.roll : c.roll;
    c.shake *= Math.exp(-dt * 5); const j = reduce ? 0 : (.0016 * sp * (r.air ? .3 : 1) * (1 + 2 * r.snow.mogul) + .0009 * r.thrust + .018 * c.shake), t = this.t; pitch += j * (Math.sin(t * 41) + Math.sin(t * 67 + 1)); yaw += j * .6 * Math.sin(t * 53 + 2);
    if (c.eye && r.state !== 'ready' && r.tumble <= 0) { P.copy(this.me.fig.head).addScaledVector(new THREE.Vector3(Math.sin(r.dir), back ? -.25 : .3, Math.cos(r.dir)), back ? -.62 : .16); yaw = r.dir + (back ? Math.PI : 0) + clamp(wrap(r.yaw - r.dir), -.4, .4) * .5; pitch = Math.atan(sl) * .75 - .10; fov = 68 + 10 * sp; roll = r.lean * (back ? .34 : -.34); }
    if (this.paint.up > 0) { const g = smooth(0, 1, this.paint.up); yaw -= this.mx * .46 * g; pitch += this.my * .20 * g; if (!c.eye) { P.x += -Math.cos(yaw) * .62 * g; P.z += Math.sin(yaw) * .62 * g; P.y = Math.max(P.y, w.height(P.x, P.z) + .75); } }
    // opening shot: skier to the right, the valley beyond
    c.blend = r.state === 'ready' ? 0 : Math.min(1, c.blend + dt / 1.5); const q = smooth(0, 1, c.blend); if (q < 1) { const a = r.dir - .50 + .05 * Math.sin(t * .13), T = new THREE.Vector3(r.x - Math.sin(a) * 4.2, r.y + 1.75, r.z - Math.cos(a) * 4.2); T.y = Math.max(T.y, w.height(T.x, T.z) + 1.05); P.lerpVectors(T, P, q); const y0 = r.dir - .50 + .22 * Math.min(1, cam.aspect / 1.7); yaw = y0 + wrap(yaw - y0) * q; pitch = lerp(-.085, pitch, q); fov = lerp(46, fov, q); roll *= q; }
    if (r.state === 'done') { c.end = Math.min(1, (c.end ?? 0) + dt / 4); const e = smooth(0, 1, c.end), a = c.yaw + 2.4 * e, T = new THREE.Vector3(r.x - Math.sin(a) * 5, r.y + 1.5, r.z - Math.cos(a) * 5); T.y = Math.max(T.y, w.height(T.x, T.z) + .8); P.lerp(T, e); yaw += wrap(Math.atan2(r.x - P.x, r.z - P.z) + .25 - yaw) * e; pitch = lerp(pitch, .06, e); } else c.end = 0;
    if (this.debug) { P.set(...this.debug.p); yaw = this.debug.yaw; pitch = this.debug.pitch; fov = this.debug.fov ?? 50; roll = 0; }
    if (!Number.isFinite(P.x + P.y + P.z + yaw + pitch + fov + roll)) { c.snap = true; c.roll = c.push = c.far = c.shake = 0; this.mx = 0; this.my = .1; if (!Number.isFinite(c.blend)) c.blend = 1; return; }
    cam.fov = cam.aspect < 1 ? Math.min(92, fov * 1.35) : fov; cam.position.copy(P); cam.up.set(0, 1, 0); cam.lookAt(P.x + Math.sin(yaw) * Math.cos(pitch), P.y + Math.sin(pitch), P.z + Math.cos(yaw) * Math.cos(pitch)); cam.rotateZ(roll); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (c.eye && this.paint.gun.visible && r.state === 'ride' && !this.debug) this.paint.hold(cam);
  }
  draw() {
    const { r, cam, ride, film } = this, at = new THREE.Vector3(ride.x, ride.y, ride.z); U.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / film.h; r.info.reset(); this.pace.watch(); if (!this.debug || this.debug.track) this.tracks.render(r, ride); const f = this.debug?.at ? new THREE.Vector3(...this.debug.at) : at; this.people.begin(cam, f, this.q); this.people.draw(this.me, ride.x, ride.y, ride.z, 0, null, 0, this.paint.hand.visible); // through the goggles with the marker out only their shadow shows
    this.crowd.draw(cam, ride, this.q); this.wild.draw(cam, this.q); this.people.end(); const way = this.c.back ? -9 : 9; this.shadow.aim(f.clone().add(new THREE.Vector3(Math.sin(this.c.yaw) * way, 0, Math.cos(this.c.yaw) * way))); this.forest.update(f, cam, this.shadow.cam, this.q); this.terrain.update(cam); this.props.lod(cam.position); this.sky.update(cam);
    r.setRenderTarget(this.shadow.rt); r.setClearColor(0, 1); r.clear(); r.render(this.cast, this.shadow.cam); U.uFocus.value.copy(f); r.setRenderTarget(film.hdr); r.clear(); r.render(this.scene, cam); this.lens(); film.finish(cam, reduce ? 0 : .6 * smooth(14, 36, ride.spd) * (ride.state === 'ride' ? 1 : 0), this.t, 1, (this.flare ?? 0) * U.uL.value[14].x * (1 - .85 * this.day.night), this.day.ev);
  }
  // is anything between the lens and the sun? checked against the ground and trunks, eased so it never blinks
  lens() { const p = this.cam.position; let open = 1; for (let d = 4; d < 900 && open; d *= 1.25) if (p.y + SUN.y * d < this.w.height(p.x + SUN.x * d, p.z + SUN.z * d) + (d > 14 ? this.w.sample(1, clamp(p.x + SUN.x * d, 1, W - 1), clamp(p.z + SUN.z * d, 1, H - 1)) * 15 : 0)) open = 0; this.flare = lerp(this.flare ?? 0, open, .08); }
  // ------------------------------------------------ readouts
  hud(dt) {
    if ($('hud').hidden) return; const r = this.ride; $('mph').textContent = Math.round(r.spd * MPH); $('time').textContent = this.fmt(r.clock); $('alt').textContent = `${Math.round(r.y * FT).toLocaleString('en-US')} ft`; this.tally('tScore', r.score); this.tally('tCoin', this.coins.on ? this.coins.count : 0); this.tally('tHit', this.paint.hits); if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('toast').className = ''; if (this.hintT > 0 && (this.hintT -= dt) <= 0) $('hint').classList.remove('on'); if (r.stuck > 3 && this.hintT <= 0) this.tell(lost(this.device), 3);
    // how much Sasquatch has left, and where he is when he is not in the picture
    { const f = this.wild.foe, e = $('foe'); if (e.hidden === !!f) e.hidden = !f; if (f) { e.querySelector('i').style.transform = `scaleX(${Math.max(0, f.life / f.full).toFixed(3)})`; const d = Math.hypot(f.x - r.x, f.z - r.z), a = wrap(Math.atan2(f.x - r.x, f.z - r.z) - this.c.yaw - (this.c.back ? Math.PI : 0)), s = Math.abs(a) > 2.2 ? 'behind you' : a > .75 ? 'to your left' : a < -.75 ? 'to your right' : 'ahead', n = r.limp ? '' : `${Math.round(d * FT / 5) * 5} ft ${s}`, q = e.lastElementChild; if (q.textContent !== n) q.textContent = n; } }
    // the first time a run goes flat somebody should mention the rocket
    this.slow = r.state === 'ride' && r.clock > 5 && r.spd < 5 && r.tumble <= 0 && !this.input.brake ? this.slow + dt : 0; if (this.slow > 1.5 && !this.flown && this.hintT <= 0) { this.flown = true; this.tell(push(this.device), 5); }
    this.trT = (this.trT ?? 0) - dt; if (this.trT <= 0) { this.trT = .25; const t = this.w.trailAt(r.x, r.z); if (t && t !== this.trail) { this.trail = t; const g = $('sym').getContext('2d'); g.clearRect(0, 0, 64, 64); const R = M.runs[this.run], own = R.d !== 'park' && R.path?.some(q => typeof q === 'string' && q.replace(/#.*/, '') === t.n); symbol(g, t.park && !own ? 'park' : t.d, 32, 32, 22); $('tname').textContent = t.n ?? ''; } $('trail').classList.toggle('on', !!t?.n); this.dotMap(); }
  }
  tally(id, n) { const e = $(id); if (e.n === n) return; e.n = n; e.hidden = !n; e.querySelector('b').textContent = n.toLocaleString('en-US'); }
  // the map in the corner: the whole hill, or on a big mountain the part round the chosen route
  drawMap(B = M.map) {
    if (!B) return; const w = this.w, cw = 580, k = cw / (B.x1 - B.x0), ch = Math.round((B.z1 - B.z0) * k), c = this.mapBase = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'), im = g.createImageData(cw, ch); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const x = B.x0 + i / k, z = B.z0 + j / k, gx = (w.quick(x + 3, z) - w.quick(x - 3, z)) / 6, gz = (w.quick(x, z + 3) - w.quick(x, z - 3)) / 6, n = 1 / Math.hypot(gx, 1, gz), l = clamp((-gx * -.55 + .75 - gz * -.35) * n, 0, 1.15), a = w.sample(1, x, z) * (1 - w.sample(0, x, z)), q = (j * cw + i) * 4; im.data[q] = lerp(236, 74, a) * l; im.data[q + 1] = lerp(242, 104, a) * l; im.data[q + 2] = lerp(250, 98, a) * l; im.data[q + 3] = 255; } g.putImageData(im, 0, 0); const at = this.mapAt = p => [(p[0] - B.x0) * k, (p[1] - B.z0) * k]; g.lineWidth = 2; g.strokeStyle = '#40474f'; for (const l of w.info.lifts) { g.beginPath(); l.p.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p))); g.stroke(); } $('map').width = cw; $('map').height = ch;
  }
  around(p) { const X = p.map(q => q[0]), Z = p.map(q => q[1]), m = 190; let x0 = Math.min(...X) - m, x1 = Math.max(...X) + m, z0 = Math.min(...Z) - m, z1 = Math.max(...Z) + m; const w = Math.max(x1 - x0, (z1 - z0) * .95), h = Math.max(z1 - z0, w / 1.7), cx = clamp((x0 + x1) / 2, w / 2, W - w / 2), cz = clamp((z0 + z1) / 2, h / 2, H - h / 2); return { x0: cx - w / 2, x1: cx + w / 2, z0: cz - h / 2, z1: cz + h / 2 }; }
  // drawn once for each trail, when it is first needed
  markMap() { const had = this.maps.get(this.run); if (had) { [this.mapRun, this.mapAt] = had; $('map').width = this.mapRun.width; $('map').height = this.mapRun.height; return; } if (!M.map) this.drawMap(this.around(this.routes[this.run].pts)); const c = this.mapRun = document.createElement('canvas'); c.width = this.mapBase.width; c.height = this.mapBase.height; const g = c.getContext('2d'); g.drawImage(this.mapBase, 0, 0); for (const [lw, s] of [[9, '#ffffff'], [5, '#d9480f']]) { g.lineWidth = lw; g.strokeStyle = s; g.lineJoin = g.lineCap = 'round'; g.beginPath(); this.routes[this.run].pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...this.mapAt(p))); g.stroke(); } this.maps.set(this.run, [c, this.mapAt]); }
  dotMap() { if (!this.mapRun) this.markMap(); const g = $('map').getContext('2d'), r = this.ride, [x, y] = this.mapAt([r.x, r.z]); g.drawImage(this.mapRun, 0, 0); g.save(); g.translate(x, y); g.rotate(Math.PI - r.dir); g.beginPath(); g.moveTo(0, -17); g.lineTo(12, 13); g.lineTo(0, 7); g.lineTo(-12, 13); g.closePath(); g.fillStyle = '#10233a'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); g.fill(); g.restore(); }
}
const game = window.game = new Game(); game.LOOKS = LOOKS; game.manual = location.hash === '#manual'; game.boot().catch(e => { console.error(e); game.fail('The mountain did not load. Check your connection and reload the page.'); });

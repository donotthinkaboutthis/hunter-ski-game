// Keeps the ride even. It listens for the rhythm of the screen, sees how long the graphics card works on a picture, and picks how sharp the picture
// can be with time to spare. A change costs nothing, is small, and is rare: what did not hold once is not tried again for a long while. When a picture
// is late for another reason, such as the browser tidying up or another program, the sharpness is left alone, because it would not help.
const LOW = .45, SPARE = .72, FAST = 11.2; // the least sharpness, the share of the time a card may be busy, and the ms between pictures that count as fast
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), at = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, a.length * q | 0)];

export class Pace {
  // was: what the last visit found out
  constructor(gl, was) {
    this.gl = gl; this.x = gl?.getExtension('EXT_disjoint_timer_query_webgl2') ?? null; this.idle = []; this.busy = []; this.n = 0; this.beat = 1000 / 60; this.top = 1; this.k = clamp(was?.k ?? .8, LOW, 1); this.every = was?.every ?? 1; this.known = !!was;
    this.ticks = []; this.last = this.drawn = 0; this.stops = []; this.fps = 60; this.card = 0; this.clear(); this.hold = 0; this.good = this.slow = 0; this.q = this.goal();
  }
  clear() { this.gaps = []; this.work = []; this.gpu = []; this.from = 0; }
  // the first moments of a ride or of a new window say nothing about the rest
  rest(ms) { this.mute = performance.now() + ms; this.clear(); }
  // how full the woods and the trails are goes with the sharpness, but so slowly that no tree pops up
  goal() { return clamp((this.k - .5) / .42, 0, 1) * (this.thin ?? 1); }
  // the screen's own rhythm, taken while nothing is being drawn
  async listen(n = 24) { const t = []; let a = 0, end = performance.now() + 900; for (let i = 0; i <= n && performance.now() < end; i++) { const b = await Promise.race([new Promise(r => requestAnimationFrame(r)), new Promise(r => setTimeout(r, 250))]); if (a && b) t.push(b - a); a = b; } const q = t.length > 5 ? at(t, .3) : 0; if (q > 2.5 && q < 36) this.beat = q; this.even(); }
  // no more than 144 pictures a second: twice the work for a gain nobody sees
  even() { this.least = Math.max(1, Math.ceil(6.9 / this.beat - .05)); this.every = Math.max(this.every, this.least); }
  get time() { return this.every * this.beat; }

  // called at every refresh. 0: leave this one out, otherwise the seconds since the last picture
  due(now) {
    const tick = now - this.last; this.last = now; if (tick > 0 && tick < 60) { this.ticks.push(tick); if (this.ticks.length > 160) this.ticks.shift(); } if (!this.drawn) { this.drawn = now; return 1 / 60; }
    const gap = now - this.drawn; if (gap < this.time - this.beat * .5) return 0; this.drawn = now; if (gap > 400) { this.crawl = (this.crawl ?? 0) + 1; this.fps = 1000 / gap; this.script = this.work.at(-1); this.clear(); return .1; } this.crawl = 0; this.gaps.push(gap); return Math.min(.1, gap / 1000);
  }
  // time the script, and in one picture out of three the graphics card
  start() { this.t0 = performance.now(); }
  watch() { if (!this.x || this.on || this.n++ % 3 || this.busy.length > 4) return; const q = this.idle.pop() ?? this.gl.createQuery(); this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, q); this.on = q; }
  stop() {
    const { gl, x } = this; this.work.push(performance.now() - this.t0); if (this.on) { gl.endQuery(x.TIME_ELAPSED_EXT); this.busy.push(this.on); this.on = null; }
    if (this.busy.length && gl.getQueryParameter(this.busy[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.busy.shift(), bad = gl.getParameter(x.GPU_DISJOINT_EXT); if (!bad) this.gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); this.idle.push(q); }
  }
  // the last second or so: was the picture late, and whose fault was it? riding: hold still unless there is a reason. Returns true when the sharpness has changed
  judge(now, dt, riding) {
    this.q += clamp(this.goal() - this.q, -.04 * dt, .04 * dt); if (now < this.mute) return this.clear(), false; if (!this.from) this.from = now; const n = this.gaps.length, t = now - this.from;
    if (this.crawl > 2) { this.crawl = 0; if (this.k <= LOW) return false; this.k = Math.max(LOW, this.k * .6); this.hold = now + 2e4; return true; } if (t < 900 || n < 40 && t < 2200 || n < 4) return false; // two pictures a second: no time to measure for long
    const T = this.time, late = this.gaps.filter(g => g > T + this.beat * .5).length / n, sum = this.gaps.reduce((a, b) => a + b, 0), gpu = this.gpu.length > 3 ? at(this.gpu, .75) : 0, cpu = at(this.work, .75), was = this.k, long = Math.max(...this.gaps); this.fps = 1000 * n / sum; this.card = gpu; this.script = cpu; if (riding && long > 90) this.stops.push(Math.round(long)); this.clear(); this.listenOn(now, gpu, late);
    // a card that is nearly always busy will be late before long, one that has time to spare is not the reason
    const heavy = gpu ? gpu > .66 * T && late > .12 || gpu > .92 * T && late > .04 : late > .15;
    if (heavy) { this.good = 0; if (++this.slow < (riding ? 2 : 1) && late < .4) return false; this.slow = 0; return this.down(now, T, gpu, late); }
    this.slow = 0; if (late > .15 && cpu > .6 * T) this.thin = Math.max(.2, (this.thin ?? 1) * .8); // the script is what takes so long: fewer people and trees to look after
    if (late > .05) { this.good = 0; return false; } this.good++;
    if (this.good < (riding ? 6 : 2) || now < this.hold) return false;
    if (this.k < this.top) { const s = gpu ? Math.min(riding ? 1.12 : 1.3, Math.sqrt(SPARE * .92 * T / gpu)) : 1.08; if (s < 1.03) return false; this.good = 0; this.tried = [was, now]; this.k = Math.min(this.top, this.k * s); return true; }
    // sharp, and still half asleep on a fast screen: twice as many pictures
    if (this.every > this.least && this.every * this.beat > FAST && !this.no && gpu && gpu < SPARE * .9 * (this.every - 1) * this.beat && cpu < .5 * (this.every - 1) * this.beat && !riding) { this.good = 0; this.every--; this.tried = null; } return false;
  }
  down(now, T, gpu, late) {
    // it was fine until the last step up: back to where it was, and leave it there
    if (this.tried && now - this.tried[1] < 15e3) { this.k = this.tried[0]; this.tried = null; this.hold = now + (this.wait = Math.min(6e5, (this.wait ?? 3e4) * 2)); return true; }
    // on a fast screen half the pictures at full sharpness look better than all of them blurred
    if (T < FAST && this.k < .82) { this.every *= 2; this.no = true; this.k = Math.min(this.top, this.k * 1.2); return true; }
    if (this.k <= LOW) { if (T < 15.5 && late > .25) { this.every++; this.no = true; } return false; } this.k = Math.max(LOW, this.k * (gpu ? clamp(Math.sqrt(SPARE * T / gpu), .72, .95) : .88)); this.hold = now + 12e3; return true;
  }
  // the window went to another screen, or the browser saves the battery: the rhythm is a different one now
  listenOn(now, gpu, late) {
    if (this.ticks.length < 100) return; const q = at(this.ticks, .2), b = this.beat, calm = at(this.ticks, .85) < q * 1.12; // a card that cannot keep up is late by fits and starts, a slower screen is regular
    if (q < b * .9 && q > 2.5) { if ((this.quick = (this.quick ?? 0) + 1) > 2) { this.every = Math.max(1, Math.round(this.time / q)); this.beat = q; this.quick = 0; this.even(); } } else this.quick = 0;
    if (calm && q > b * 1.3 && q < 36 && late > .8 && (gpu ? gpu < .6 * q : this.k <= LOW * 1.05)) { if ((this.lazy = (this.lazy ?? 0) + 1) > 5) { this.beat = q; this.every = 1; this.even(); this.lazy = 0; } } else this.lazy = 0;
  }
  get kept() { return { k: this.k, every: this.no ? this.every : 1 }; }
}

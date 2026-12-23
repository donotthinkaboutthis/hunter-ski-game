// All sound is synthesised: wind that rises with speed, the hiss and scrape of edges, landings, a pole tick.
export class Sound {
  constructor() { this.on = true; }
  start() {
    this.hush = false; if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(), n = c.sampleRate * 3, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; l += (w - l) * .5; d[i] = l * .8 + w * .25; } } this.b = b;
    this.master = c.createGain(); this.master.gain.value = this.on ? .8 : 0; const cp = c.createDynamicsCompressor(); this.master.connect(cp).connect(c.destination); const ch = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = Math.random(); const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(F).connect(g).connect(this.master); s.start(0, Math.random() * 2); return { F, g, s }; };
    this.wind = ch('bandpass', 400, .5); this.gust = ch('lowpass', 160, .4); this.glide = ch('bandpass', 1800, .6); this.carve = ch('bandpass', 900, .8); this.scrape = ch('highpass', 3200, .7);
  }
  set(k, g, f) { const t = this.c.currentTime; k.g.gain.setTargetAtTime(g, t, .06); if (f) k.F.frequency.setTargetAtTime(f, t, .08); }
  update(r, quiet) { if (!this.c) return; const v = Math.min(1.3, r.spd / 28), q = quiet ? .25 : 1, a = r.air ? 0 : 1, e = Math.abs(r.edge), w = .5 + .5 * Math.sin(this.c.currentTime * .7) * Math.sin(this.c.currentTime * .23); this.set(this.wind, (.02 + .42 * v * v) * q * (r.air ? 1.25 : 1), 260 + 900 * v); this.set(this.gust, (.10 + .12 * w + .3 * v) * q); this.set(this.glide, a * .10 * Math.min(1, r.spd / 8) * q, 1300 + 1600 * v + 500 * r.ice); this.set(this.carve, a * e * e * .50 * Math.min(1, r.spd / 10) * q, 520 + 900 * e + 500 * v); this.set(this.scrape, a * (.32 * r.brake + .22 * Math.min(1, r.skid)) * (.4 + (r.ice || 0)) * Math.min(1, r.spd / 7) * q); }
  hit(s, f = 130) { if (!this.c) return; const c = this.c, t = c.currentTime, n = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.b; F.type = 'lowpass'; F.frequency.setValueAtTime(900, t); F.frequency.exponentialRampToValueAtTime(f, t + .22); g.gain.setValueAtTime(.9 * s, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); n.connect(F).connect(g).connect(this.master); n.start(t, Math.random()); n.stop(t + .4); }
  toggle() { this.on = !this.on; if (this.master) this.master.gain.value = this.on ? .8 : 0; return this.on; }
  pause(p) { this.hush = p; if (this.c) p ? this.c.suspend() : this.c.resume(); }
  // browsers keep a page silent until a key or a click, and a run can start from a controller
  wake() { if (this.c?.state === 'suspended' && !this.hush) this.c.resume(); }
}

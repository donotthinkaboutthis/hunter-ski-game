// The game controller, and the words that explain every way to play.
export class Pad {
  constructor() { this.was = {}; this.mute = false; this.wait = 0; this.now = null; this.gun = this.held = this.fresh = false; this.loose = 9; }
  // the pad that was touched last, or null. hit holds what went down since the last call
  poll(dt) {
    let p = null; try { for (const q of navigator.getGamepads?.() ?? []) if (q?.connected && q.buttons.length > 9 && (!p || q.timestamp > p.timestamp)) p = q; } catch { } this.now = p; if (!p) return null;
    const b = n => p.buttons[n]?.value ?? 0, x = p.axes[0] ?? 0, y = p.axes[1] ?? 0, d = { a: b(0) > .5, b: b(1) > .5, x: b(2) > .5, y: b(3) > .5, view: b(8) > .5, menu: b(9) > .5, lb: b(4) > .5, rb: b(5) > .5, rt: b(7) > .3, gun: b(12) > .5, up: b(12) > .5 || y < -.6, down: b(13) > .5 || y > .6, left: b(14) > .5 || x < -.6, right: b(15) > .5 || x > .6 }, hit = {}; for (const k in d) hit[k] = d[k] && !this.was[k];
    const arrow = d.up || d.down; this.wait = arrow ? this.wait - dt : .38; if (arrow && this.wait < 0) { hit.up = d.up; hit.down = d.down; this.wait = .16; } this.was = d; this.loose = d.a ? 0 : this.loose + dt; if (!d.a) this.mute = false; return { hit, any: Object.values(hit).some(Boolean) };
  }
  // adds to what the keys say. The left stick turns and spins, forward it tucks, and in the air back and forward are flips. The bumpers light the rocket.
  // With the paintball gun out the right trigger fires instead of tucking
  ride(i, gun, air) {
    const p = this.now; if (!p) return; const b = n => p.buttons[n]?.value ?? 0, a = p.axes[0] ?? 0, up = -(p.axes[1] ?? 0), rt = b(7), dead = .12 + .10 * Math.max(0, up), far = Math.abs(up);
    if (gun !== this.gun) { this.gun = gun; this.held = rt > .1; } if (rt <= .1) this.held = false; // a trigger that was down as the gun came out or went away waits until it is let go
    if (far < .45) this.fresh = true; else if (!air && this.loose > .25) this.fresh = false; // a stick that was forward before the jump was held is a tuck, no flip until it has been back in the middle
    if (Math.abs(a) > dead) i.steer += Math.sign(a) * ((Math.abs(a) - dead) / (1 - dead)) ** 1.25; i.steer += (b(15) > .5) - (b(14) > .5); if (rt > .15 && !gun && !this.held || !air && up > .7 && Math.abs(a) < .6) i.tuck = 1; i.brake = Math.max(i.brake, b(6) > .05 ? b(6) : 0); i.jump = i.jump || (b(0) > .5 && !this.mute); i.boost = i.boost || b(4) > .5 || b(5) > .5; i.back = i.back || b(11) > .5 || b(13) > .5; i.flip = i.flip || (air && this.fresh && far > .65 && far > Math.abs(a) * .9 ? Math.sign(up) : 0); i.style = i.style || b(1) > .5; i.fire = i.fire || gun && rt > .3 && !this.held; i.kick = i.kick || b(2) > .5; const gx = p.axes[2] ?? 0, gy = p.axes[3] ?? 0; if (Math.hypot(gx, gy) > .16) { i.gx = gx; i.gy = gy; }
  }
  rumble(strong, weak, ms) { try { this.now?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => 0); } catch { } }
}
// what it does, on the keyboard, on a controller, on a touch screen. Square brackets are keys
const ROWS = [
  ['Turn', '[\u2190] [\u2192]', 'Left stick', 'Slide a finger sideways'], ['Tuck for speed', '[\u2191]', '[RT] or left stick forward', 'Hold [Tuck]'], ['Rocket for the flats', 'Hold [Shift]', 'Hold [LB] or [RB]', 'Hold [Rocket]'], ['Slow down and stop', '[\u2193]', '[LT]', 'Hold [Brake]'], ['Jump', 'Hold [Space] and let go', 'Hold [A] and let go', 'Hold [Jump] and let go'],
  ['Spin in the air', '[\u2190] [\u2192]', 'Left stick', 'Slide a finger sideways'], ['Backflip, frontflip', '[Z] [X]', 'Left stick back, forward', 'In the air, slide down or up'], ['Grab in the air', 'Hold [Space], add an arrow', 'Hold [A], add the right stick', 'Hold [Jump], add [Tuck] or [Brake]'], ['Style in the air', 'Hold [V], add an arrow', 'Hold [B], add the right stick', 'Hold [Style]'], ['Butter on the snow', 'Hold [V] and turn', 'Hold [B] and turn', 'Hold [Style] and turn'],
  ['Jump-kick', '[E]', '[X]', '[Kick]'], ['Paintball gun', '[G]', 'D-pad up', 'Pause, then Paintball'], ['Aim, fire', 'Mouse and click, or [F]', 'Right stick, [RT]', 'Aims by itself, hold [Fire]'], ['Close, far or goggle view', '[C]', '[Y]', '[View]'], ['Look behind', 'Hold [B]', 'Hold the right stick in, or D-pad down', 'Hold [Behind]'], ['Back to the top', '[R]', '[View]', 'Pause, then Start again'], ['Pause', '[Esc]', '[Menu]', '[II]'], ['Frame rate', '[N]', '', '']];
const TIPS = ['Point down the hill to go fast, turn across it to slow down. Groomed snow is quick, loose snow by the trees is slow.', 'Hold the jump before a roll or a lip and let go at the top. Spins only start from a jump.'];
const LAND = { ski: 'Let go of the turn to finish a spin. Forwards or backwards is fine, sideways is a fall.', board: 'Let go of the turn to finish a spin. A half turn is fine, you ride on with the other foot in front.' }, MORE = { ski: 'What you hold as you grab picks the grab: up for the tips, down for the tails, left for a mute, right for a Japan.', board: 'What you hold as you grab picks the grab: up for the nose, down for the tail, to the heels for a melon, up and to the heels for a method.' };
const PARK = 'In the park, ride up the small ramp in front of a box or rail to lock on. Turn to slide it sideways, jump to pop off. Tricks within 5 seconds of each other are worth more each time.';
const GATES = 'On the banked slalom ride round the outside of every gate.';
const WILD = 'A moose, a bear or a porcupine may walk out of the trees. Shoot it, kick it or give it room. Sasquatch lives in the woods.';
const END = 'The clock stops at the base lodge. A run without a fall adds 1,000 points.';
const keyed = (el, text) => { text.split(/\[(.+?)\]/).forEach((s, i) => { if (i % 2) { const k = document.createElement('kbd'); k.textContent = s; el.append(k); } else if (s.trim()) el.append(s); }); return el; }, make = (tag, ...kids) => { const e = document.createElement(tag); e.append(...kids); return e; };

export function help(table, tips, by, kind, gates) {
  const cols = by === 'touch' ? [3] : [1, 2]; table.replaceChildren(make('tr', make('th', ''), ...cols.map(c => make('th', ['', 'Keyboard', 'Xbox controller', 'Touch'][c]))), ...ROWS.filter(r => cols.some(c => r[c])).map(r => make('tr', make('td', r[0]), ...cols.map(c => keyed(document.createElement('td'), r[c])))));
  tips.replaceChildren(...[...TIPS, LAND[kind], MORE[kind], gates ? PARK + ' ' + GATES : PARK, WILD, END].filter(Boolean).map(t => make('li', t)));
}
// the short version under the trail list, and the line shown as a run starts
export function legend(list, by, gun) {
  const L = by === 'touch' ? [] : by === 'pad' ? gun ? [['Left stick', 'Turn, forward to tuck, spin and flip in the air'], ['Right stick', 'Aim'], ['[RT]', 'Fire'], ['[LB] [RB]', 'Rocket'], ['[LT]', 'Stop'], ['[A]', 'Hold, release to jump'], ['[X]', 'Jump-kick'], ['[Menu]', 'Pause and help'], ['D-pad', 'Pick and change']] : [['Left stick', 'Turn, spin and flip in the air'], ['[RT]', 'Tuck'], ['[LB] [RB]', 'Rocket'], ['[LT]', 'Stop'], ['[A]', 'Hold, release to jump'], ['[B]', 'Style'], ['[X]', 'Jump-kick'], ['[Menu]', 'Pause and help'], ['D-pad', 'Pick and change']] : [['[\u2190] [\u2192]', 'Turn'], ['[\u2191]', 'Tuck'], ['[Shift]', 'Rocket'], ['[\u2193]', 'Stop'], ['[Space]', 'Hold, release to jump'], ['[Z] [X]', 'Flip'], ['[V]', 'Style'], ['[E]', 'Jump-kick'], ['[Esc]', 'Pause and help']];
  list.replaceChildren(...L.map(([a, b]) => make('div', keyed(document.createElement('dt'), a), make('dd', b))));
}
export const hint = by => by === 'touch' ? 'Slide a finger left or right to turn' : by === 'pad' ? 'Left stick to turn, right trigger to tuck, A to jump' : 'Left and right to turn, up to tuck, space to jump';
// said when the run goes flat, and when the hill has run out
export const push = by => `Flat here? Hold ${by === 'touch' ? 'Rocket' : by === 'pad' ? 'LB or RB for the rocket' : 'Shift for the rocket'}`;
export const lost = by => by === 'touch' ? 'Out of hill. Hold Rocket to get going' : by === 'pad' ? 'Out of hill. Hold LB or RB for the rocket, View takes you back up' : 'Out of hill. Hold Shift for the rocket, R takes you back up';
export const foe = by => by === 'touch' ? 'Hold Fire to shoot him, or Kick when he is close' : by === 'pad' ? 'RT to shoot him, X to kick when he is close' : 'Click or press F to shoot him, E to kick when he is close';
export const armed = by => by === 'touch' ? 'The gun aims by itself, hold Fire to shoot' : by === 'pad' ? 'Right stick to aim, RT to fire, left stick forward to tuck, D-pad up to put it away' : 'Mouse to aim, click to fire, or just press F. G puts it away';

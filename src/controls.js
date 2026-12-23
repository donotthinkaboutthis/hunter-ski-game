// The game controller, and the words that explain every way to play.
export class Pad {
  constructor() { this.was = {}; this.mute = false; this.wait = 0; this.now = null; }
  // the pad that was touched last, or null. hit holds what went down since the last call
  poll(dt) {
    let p = null; try { for (const q of navigator.getGamepads?.() ?? []) if (q?.connected && q.buttons.length > 9 && (!p || q.timestamp > p.timestamp)) p = q; } catch { } this.now = p; if (!p) return null;
    const b = n => p.buttons[n]?.value ?? 0, x = p.axes[0] ?? 0, y = p.axes[1] ?? 0, d = { a: b(0) > .5, b: b(1) > .5, x: b(2) > .5, y: b(3) > .5, view: b(8) > .5, menu: b(9) > .5, up: b(12) > .5 || y < -.6, down: b(13) > .5 || y > .6, left: b(14) > .5 || x < -.6, right: b(15) > .5 || x > .6 }, hit = {}; for (const k in d) hit[k] = d[k] && !this.was[k];
    const arrow = d.up || d.down; this.wait = arrow ? this.wait - dt : .38; if (arrow && this.wait < 0) { hit.up = d.up; hit.down = d.down; this.wait = .16; } this.was = d; if (!d.a) this.mute = false; return { hit, any: Object.values(hit).some(Boolean) };
  }
  ride(i) { // adds to what the keys say
    const p = this.now; if (!p) return; const b = n => p.buttons[n]?.value ?? 0, a = p.axes[0] ?? 0; if (Math.abs(a) > .12) i.steer += Math.sign(a) * ((Math.abs(a) - .12) / .88) ** 1.25; i.steer += (b(15) > .5) - (b(14) > .5); if (b(7) > .15) i.tuck = 1; i.brake = Math.max(i.brake, b(6) > .05 ? b(6) : 0); i.jump = i.jump || (b(0) > .5 && !this.mute); i.flip = i.flip || (b(5) > .5) - (b(4) > .5);
  }
  rumble(strong, weak, ms) { try { this.now?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => 0); } catch { } }
}
// what it does, on the keyboard, on a controller, on a touch screen. Square brackets are keys
const ROWS = [
  ['Turn', '[\u2190] [\u2192]', 'Left stick', 'Slide a finger sideways'], ['Tuck for speed', '[\u2191]', '[RT]', 'Hold [Tuck]'], ['Slow down and stop', '[\u2193]', '[LT]', 'Hold [Brake]'], ['Jump', 'Hold [Space] and let go', 'Hold [A] and let go', 'Hold [Jump] and let go'], ['Spin in the air', '[\u2190] [\u2192]', 'Left stick', 'Slide a finger sideways'], ['Grab in the air', 'Hold [Space]', 'Hold [A]', 'Hold [Jump]'],
  ['Backflip, frontflip', '[Z] [X]', '[LB] [RB]', ''], ['Goggle view', '[C]', '[Y]', ''], ['Back to the top', '[R]', '[View]', 'Pause, then Start again'], ['Pause', '[Esc]', '[Menu]', '[II]'], ['Sound, frame rate', '[M] [F]', '', '']];
const TIPS = ['Pointing down the hill is what makes you fast. Turn across it to slow down.', 'Groomed snow is quick. Loose snow by the trees is slow.', 'Hold the jump before a roll and let go at the top. Spins only start from a jump.'];
const LAND = { ski: 'Let go of the turn to finish a spin. Land forwards or backwards, because sideways is a fall.', board: 'Let go of the turn to finish a spin. A half turn is fine, you ride on with the other foot in front.' }, MORE = { ski: null, board: 'Tuck as you grab for a nose grab, brake as you grab for a tail grab.' };
const END = 'The clock stops at the base lodge. A run without a fall adds 1,000 points.';
const keyed = (el, text) => { text.split(/\[(.+?)\]/).forEach((s, i) => { if (i % 2) { const k = document.createElement('kbd'); k.textContent = s; el.append(k); } else if (s.trim()) el.append(s); }); return el; }, make = (tag, ...kids) => { const e = document.createElement(tag); e.append(...kids); return e; };

export function help(table, tips, by, kind) {
  const cols = by === 'touch' ? [3] : [1, 2]; table.replaceChildren(make('tr', make('th', ''), ...cols.map(c => make('th', ['', 'Keyboard', 'Xbox controller', 'Touch'][c]))), ...ROWS.filter(r => cols.some(c => r[c])).map(r => make('tr', make('td', r[0]), ...cols.map(c => keyed(document.createElement('td'), r[c])))));
  tips.replaceChildren(...[...TIPS, LAND[kind], MORE[kind], END].filter(Boolean).map(t => make('li', t)));
}
// the short version under the trail list, and the line shown as a run starts
export function legend(list, by, kind) {
  const L = by === 'touch' ? [] : by === 'pad' ? [['Left stick', 'Turn'], ['[RT]', 'Tuck'], ['[LT]', 'Stop'], ['[A]', 'Hold, release to jump'], ['[LB] [RB]', 'Flip in the air'], ['[Menu]', 'Pause and help'], ['D-pad', 'Pick trail, skis or board']] : [['[\u2190] [\u2192]', 'Turn'], ['[\u2191]', 'Tuck'], ['[\u2193]', 'Stop'], ['[Space]', 'Hold, release to jump'], ['[Z] [X]', 'Flip in the air'], ['[Esc]', 'Pause and help']];
  list.replaceChildren(...L.map(([a, b]) => make('div', keyed(document.createElement('dt'), a), make('dd', b))));
}
export const hint = by => by === 'touch' ? 'Slide a finger left or right to turn' : by === 'pad' ? 'Left stick to turn, right trigger to tuck, A to jump' : 'Left and right to turn, up to tuck, space to jump';

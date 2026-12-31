// What the mountains made with tools/hill share unless one says otherwise. Its own file gives a mountain's place, runs, parks and colours.
import { town } from './town.js';

const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, B = 'mountains/breckenridge/trees/';
const CONIFER = { cards: { half: '(row>1.5?.240:.170)', w: 2624, h: 3072, leaf: 'step(.75,aS.x)' }, standCards: { leaf: 'step(.75,aS.x)', gain: 'mix(1.25,1.6,step(.75,aS.x))' }, bark: 'vU.y<.5&&vU.x<.5', pine: true, trees: B, rocky: true };
// the woods: which models stand for the three kinds of a survey (see kinds() in tools/hill/ground.py), what grows beyond it, and what the stands far off are made of
const WOODS = {
  rockies: q => ({ ...CONIFER, woods: [{ row: 0, from: 0, h: 18, leaf: 0 }, { row: 1, from: 4, h: 18, leaf: 0 }, { row: 2, from: 8, h: 14, leaf: 1 }], cone: '.085*T.w+.35',
    grow: (y, b, c, high) => { const k = b < (q.pines - y) / 190 ? 1 : 0; return [(k ? 11 + 9 * c : 10 + 11 * c) * (1 - .62 * high), k]; }, stand: (v, y, r) => r < (q.pines - y) / 190 ? 128 : 0 }),
  sierra: q => ({ ...CONIFER, woods: [{ row: 0, from: 0, h: 18, leaf: 0 }, { row: 1, from: 4, h: 18, leaf: 0 }, { row: 2, from: 8, h: 14, leaf: 1 }], cone: '.10*T.w+.35',
    grow: (y, b, c, high) => { const k = b < .12 + (q.pines - y) / 260 ? 1 : 0; return [(k ? 13 + 13 * c : 12 + 15 * c) * (1 - .6 * high), k]; }, stand: (v, y, r) => r < .1 + (q.pines - y) / 260 ? 128 : 0 }),
  coast: q => ({ ...CONIFER, woods: [{ row: 0, from: 0, h: 18, leaf: 0 }, { row: 0, from: 0, h: 18, leaf: 0 }, { row: 2, from: 8, h: 14, leaf: 1 }], cone: '.085*T.w+.35',
    grow: (y, b, c, high) => [(16 + 18 * c) * (1 - .66 * high), 0], stand: () => 0 }),
  alps: q => ({ ...CONIFER, woods: [{ row: 0, from: 0, h: 18, leaf: 0 }, { row: 1, from: 4, h: 18, leaf: 0 }, { row: 2, from: 8, h: 14, leaf: 1 }], cone: '.095*T.w+.35',
    grow: (y, b, c, high) => { const k = b < .10 + .30 * high ? 2 : b < .16 + .5 * high ? 1 : 0; return [(k === 2 ? 11 + 9 * c : 13 + 13 * c) * (1 - .55 * high), k]; }, stand: (v, y, r) => r < .16 ? 255 : 0 }),
  // spruce and fir, hemlock, and hardwoods without leaves: the trees of Hunter Mountain, and its way of reading the picture from space
  east: () => ({ trees: 'mountains/hunter/trees/', woods: [{ row: 0, from: 0, h: 18, leaf: 0 }, { row: 0, from: 0, h: 18, leaf: 0 }, { row: 1, from: 4, h: 22, leaf: 1 }],
    grow: (y, b, c, high, v) => { const con = v > .74 || b < .05; return [(con ? 9 + 10 * c : 12 + 9 * c) * (1 - .38 * high), con ? 0 : 2]; } }),
  // Hokkaido: Erman's birch, pale and without leaves, under a scatter of Sakhalin fir
  birch: q => ({ ...WOODS.east(q), pale: true, grow: (y, b, c, high, v) => { const con = v > .74 || b < .04; return [(con ? 9 + 10 * c : 11 + 8 * c) * (1 - .55 * high), con ? 0 : 2]; } }),
  // the high Andes, where nothing grows taller than the snow is deep: the map of the trees holds the roads instead. coarse: no laser has been there, so long cracks would stand out on smooth walls
  bare: () => ({ ...CONIFER, roads: true, coarse: true, woods: [{ row: 0, from: 0, h: 18, leaf: 0 }, { row: 1, from: 4, h: 18, leaf: 0 }, { row: 2, from: 8, h: 14, leaf: 1 }], grow: () => [0, 0], stand: () => 0 }),
};

export function hill(q) {
  const { town: look = {}, tints = {}, runs, line } = q, high = y => ease(line[0], line[1], y), mine = new Set(runs.flatMap(r => r.path).filter(n => typeof n === 'string').map(n => n.split('#')[0])), { grow, ...woods } = WOODS[q.woods](q);
  return {
    polish: true, data: `mountains/${q.key}/data/`, lodges: town(look), packed: true, soft: true, reach: 48, step: .03, cell: 3, sunGrid: Math.max(1, Math.round(Math.max(q.w, q.h) / 4200 * 20) / 20), belt: 480, block: 800, mist: q.low, air: .6, ev: .9, sun: [.955, 1, 1.13], jagged: 6, inner: 1400, chairs: 1700,
    ...woods, grow: (v, y, b, c) => y > line[1] + 40 ? [0, 0] : grow(y, b, c, high(y), v),
    // where the sun stands: degrees from north, degrees up. A clear day in the middle of March, when the slopes to the north have light again
    sky: { sunrise: [104, 9], midday: [160, 44], afternoon: [226, 31], sunset: [255, 9], night: [150, 46] },
    busy: { easy: 48, intermediate: 28, advanced: 13, expert: 6, park: 40 }, roam: 1000, crowd: 560, // riders on each kilometre of trail
    lines: () => true, stops: [], lit: t => mine.has(t.n) && t.g !== 0, flood: { gap: 44, out: 24, k: 1.55 }, guns: (x, z, t) => mine.has(t.n) && t.g !== 0, walls: (x, z, w) => w.lane[(z / q.cell | 0) * (q.w / q.cell) + (x / q.cell | 0)] < 60,
    ...q, woods: woods.woods, tints: { other: '#4a5157', top: '#a79c8b', pad: '#1f4f8a', pads: {}, cabin: '#33383d', ...tints },
  };
}
// a park run by its trail: what stands on it, metres down the trail, metres to the right of its middle, and length or scale. A long one is cut into stretches to keep its grid small
export const park = (n, p, on, gate = null, sign = n, d) => ({ n, lines: [{ n, d, sign, gate, wide: 10, p, on }] });
// a banked slalom from s on, n turns, side: 1 where the first one swings to the right
export const turns = (s, n, side) => Array.from({ length: n }, (_, i) => ['turn', s + 24 * i, i % 2 ? -side : side]);

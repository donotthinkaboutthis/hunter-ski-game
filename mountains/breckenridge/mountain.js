// Breckenridge, Colorado: Peaks 6 to 10 of the Tenmile Range, everything the engine needs to know about them.
import { lodges } from './lodges.js';

const LINE = [3330, 3590], high = y => { const t = Math.max(0, Math.min(1, (y - LINE[0]) / (LINE[1] - LINE[0]))); return t * t * (3 - 2 * t); }; // trees grow shorter between these heights
const RUNS = /^(Silverthorne|Pioneer|Bliss|Euphoria|Delirium|Lost Horizon|Cimarron|Flapjack|Imperial Ridge|Northstar|Claimjumper|Park Lane|Freeway.*|.*4 O'Clock)$/;

// Terrain parks where the resort builds them (its park guide and OpenStreetMap): Park Lane and Freeway on Peak 8, Highway 9 down Bonanza and El Dorado
// on Peak 9. What stands in them changes all winter, so the order and the sizes are a guess. A feature: kind, metres down the trail, metres to the right
// of its middle, then length for rails or scale for jumps. The middle stays free. A long park is cut into stretches to keep its grid small. Last, the gate
const PARKS = [
  ['Park Lane', [92, 235], [['box', 106, -5, 7], ['wide', 107, 5, 7], ['small', 152, -9.5], ['medium', 150, 10.5], ['rail', 214, -6, 9], ['rainbow', 215, 6, 8]], 96],
  ['Park Lane', [240, 405], [['large', 246, 11], ['medium', 251, 27], ['large', 312, 11], ['medium', 322, -12], ['flatdown', 384, -9, 10], ['tube', 385, -4.5, 8], ['kink', 386, 5, 12]]],
  ['Park Lane', [430, 585], [['huge', 436, -13], ['large', 440, 11], ['huge', 534, -13], ['large', 540, 11.5]]],
  ['Park Lane', [600, 790], [['rainbow', 608, -10, 9], ['rail', 609, -5, 12], ['wide', 610, 5, 8], ['tube', 611, 9.5, 8], ['huge', 666, -12, .9], ['large', 744, -11.5], ['medium', 748, 10.5]]],
  ['Park Lane', [800, 920], [['kink', 806, -8, 13], ['flatdown', 807, 4.5, 12], ['box', 808, 10, 9], ['medium', 854, -10.5], ['small', 855, 9], ['wide', 902, -5, 9], ['box', 903, 5, 7]]],
  ['Freeway Terrain Park & Pipe', [10, 150], [['large', 44, -12], ['medium', 48, 11], ['large', 107, -12, .95], ['medium', 111, 11]], 20, 'Freeway'],
  ['Freeway Terrain Park & Pipe', [170, 290], [['huge', 172, -14], ['large', 176, 12], ['kink', 262, -9, 12], ['flatdown', 263, 4.5, 11], ['rainbow', 264, 10, 9]]],
  ['Freeway Terrain Park & Pipe', [350, 510], [['large', 352, -12], ['medium', 355, 11], ['huge', 460, 13], ['large', 466, 33]]],
  ['Freeway Terrain Park & Pipe', [530, 635], [['large', 536, 11], ['box', 618, -5, 9], ['wide', 619, 5, 9]]],
  ['Bonanza', [1004, 1180], [['small', 1032, 9.5], ['box', 1034, -4.5, 8], ['medium', 1090, -9.5], ['rail', 1092, 5, 10], ['flatdown', 1160, -6, 10], ['wide', 1161, 5, 8]], 1010, 'Highway 9'],
  ['Bonanza', [1200, 1380], [['medium', 1202, -11], ['small', 1206, 9], ['medium', 1262, 10.5], ['rainbow', 1264, -5, 8], ['large', 1326, 11, .9], ['tube', 1330, -6, 7]]],
  ['El Dorado Terrain Park', [92, 245], [['roller', 108, 11], ['box', 136, 6, 6], ['wide', 137, 15, 6], ['small', 164, 11, .8], ['roller', 200, 11, .9], ['box', 226, 6, 7], ['rail', 227, 15, 6]], [96, 11], 'El Dorado'],
].map(([n, p, on, gate, sign]) => ({ n, lines: [{ n, sign, gate: gate ?? null, wide: 10, p, on }] }));

export const M = {
  key: 'breckenridge', name: 'Breckenridge', lodges, data: 'mountains/breckenridge/data/', trees: 'mountains/breckenridge/trees/',
  lead: 'Ride the real Peaks 6 to 10, from the highest chairlift in North America down to the town. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Breckenridge, Colorado, in your browser. Seven runs over Peaks 6 to 10, terrain parks and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2023. Not affiliated with Breckenridge Ski Resort.',
  // the surveyed box in metres, its grid, and how heights are packed
  packed: true, rocky: true, soft: true, w: 6600, h: 6090, cell: 3, low: 2850, step: .03, reach: 48,
  far: { x0: -36700, z0: -36900, size: 80000, n: 1600, step: 1 }, // the Tenmile Range, the Gore Range and the Continental Divide
  mid: { x0: -6940, z0: -7140, r: 10, n: 2048, step: .3 }, // finer heights, woods and rock for the 20 km round the resort
  sunGrid: 1.65, belt: 480, block: 800, line: LINE, mist: 2850, air: .6, ev: .90, sun: [.955, 1, 1.13], jagged: 6, inner: 1400, chairs: 1700,
  // spruce and fir high up, lodgepole pine below, aspen by the houses and on dry slopes
  woods: [{ row: 0, from: 0, h: 18, leaf: 0 }, { row: 1, from: 4, h: 18, leaf: 0 }, { row: 2, from: 8, h: 14, leaf: 1 }],
  cards: { half: '(row>1.5?.240:.170)', w: 2624, h: 3072, leaf: 'step(.75,aS.x)' }, standCards: { leaf: 'step(.75,aS.x)', gain: 'mix(1.25,1.6,step(.75,aS.x))' }, bark: 'vU.y<.5&&vU.x<.5', cone: '.085*T.w+.35', pine: true,
  grow: (v, y, b, c) => { const k = b < (3260 - y) / 190 ? 1 : 0; return [(k ? 11 + 9 * c : 10 + 11 * c) * (1 - .62 * high(y)) * (y > 3640 ? 0 : 1), k]; }, stand: (v, y, r) => r < (3260 - y) / 190 ? 128 : 0,
  // where the sun stands: degrees from north, degrees up. The slopes face east, so the range throws its shadow over them early
  sky: { sunrise: [112, 8], midday: [150, 32], afternoon: [214, 27], sunset: [240, 9], night: [150, 46] },
  runs: [
    { n: 'Silverthorne', d: 'easy', about: 'Peak 9: gentle all the way to the village', path: ['Silverthorne'], home: 'Down at Beaver Run' },
    { n: "Four O'Clock", d: 'intermediate', about: 'From the Vista Haus to the edge of town', path: ["4 O'Clock", "Lower 4 O'Clock", "Lowest 4 O'Clock"], home: 'Down in town' },
    { n: 'Pioneer', d: 'intermediate', about: 'Peak 7: rollers from top to bottom', path: ['Pioneer'], home: 'Down at Peak 7' },
    { n: 'Bliss', d: 'intermediate', about: 'Peak 6: above the trees, then into them', path: ['Bliss', 'Euphoria', 'Delirium', 'Lost Horizon'], home: 'Down at Zendo' },
    { n: 'Cimarron', d: 'advanced', about: 'Peak 10: steep and fast', path: ['Cimarron', 'Flapjack'], home: 'Down at the Falcon' },
    { n: 'Imperial Bowl', d: 'expert', about: 'Peak 8: from 12,840 ft down to the base', path: ['Imperial Ridge', [[2016, 3309], [2190, 3292], [2367, 3258]], 'Horseshoe Bowl North Exit', 'Columbine', 'Claimjumper'], home: 'Down at Peak 8' },
    { n: 'Park Lane', d: 'park', about: 'The terrain park: jumps, boxes and rails', path: ['Park Lane'], home: 'Down at Peak 8' },
  ],
  parks: PARKS,
  first: 'Pioneer',
  base: [4180, 4490, 1740, 2640, 3015, 3095], baseAxis: [0, 0, 1], // the box whose buildings cast one fixed shadow map
  busy: { easy: 48, intermediate: 28, advanced: 13, expert: 6, park: 40 }, roam: 1000, crowd: 560,
  lines: () => true,
  // x, z and how many stand there: Peak 8, Peak 7, the Vista Haus, TenMile Station, the foot of Peak 9 and Pioneer Crossing
  friends: [[4359, 2524, 2], [4320, 2495, 3], [4328, 2494, 3], [4320, 2487, 4], [4312, 2488, 2], [4310, 2460, 3], [4308, 2469, 2], [4345, 2509, 4], [4332, 2502, 2], [4365, 2518, 4], [4329, 2486, 2], [4345, 2499, 3], [4282, 2421, 2], [4268, 2381, 3], [4330, 2381, 3], [4324, 2376, 2], [4304, 2430, 2], [4290, 1932, 3], [4298, 1930, 4], [4287, 1983, 2], [4303, 1924, 4], [4285, 1949, 2], [4280, 1935, 4], [4294, 1994, 2], [2814, 3486, 2], [2855, 3462, 4], [2865, 3493, 3], [2846, 3452, 2], [2818, 3494, 2], [2851, 3456, 2], [4953, 4397, 2], [4968, 4403, 2], [4968, 4411, 3], [4943, 4421, 3], [4933, 4420, 3], [5743, 3241, 2], [5750, 3247, 2], [5761, 3190, 2], [5774, 3179, 3], [5797, 3214, 2], [5776, 3232, 2], [5789, 3167, 4], [5805, 3169, 3], [5774, 3246, 3], [2034, 2213, 3], [4949, 4424, 3], [4952, 4434, 2]],
  tints: { other: '#5a4a3f', 'Colorado SuperChair': '#5c2a2a', 'Rocky Mountain SuperChair': '#3d302a', 'Independence SuperChair': '#6d5a45', 'FIVE SuperChair': '#3c4650', 'BreckConnect Gondola': '#6f675c', top: '#a79c8b', tops: { '#5c2a2a': '#c9c5bb', '#3d302a': '#5b4d44' }, pad: '#1f4f8a', pads: {}, cabin: '#33383d' }, stops: [[5268, 1526], [4302, 2009]], fast: /SuperChair|Superchair|SuperConnect|Rip's|Gondola/,
  lit: t => RUNS.test(t.n), flood: { gap: 44, out: 24, k: 1.55 }, guns: (x, z, t) => RUNS.test(t.n) && x > 2000, walls: (x, z, w) => { const t = w.lane[(z / 3 | 0) * 2200 + (x / 3 | 0)]; return t < 60; },
};

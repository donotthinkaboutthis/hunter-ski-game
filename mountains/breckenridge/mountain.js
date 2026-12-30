// Breckenridge, Colorado: Peaks 6 to 10 of the Tenmile Range, everything the engine needs to know about them.
import { lodges } from './lodges.js';

const LINE = [3330, 3590], high = y => { const t = Math.max(0, Math.min(1, (y - LINE[0]) / (LINE[1] - LINE[0]))); return t * t * (3 - 2 * t); }; // trees grow shorter between these heights
const RUNS = /^(Silverthorne|Pioneer|Bliss|Euphoria|Delirium|Lost Horizon|Cimarron|Flapjack|Imperial Ridge|Northstar|Claimjumper|Park Lane|Freeway|American|.*4 O'Clock)$/;

// Terrain parks where the resort has had them since the winter of 2023 (its trail map of 2025-26): the big one on Freeway, a medium one down the lower half of
// American, a small one on El Dorado, and a banked slalom on Park Lane. What stands in them changes all winter, so the order and the sizes are a guess.
// A feature: kind, metres down the trail, metres to the right of its middle, then length for rails or scale for jumps. The middle stays free. A long park is
// cut into stretches to keep its grid small. Then the gate, what is written on it, and the grade where two trails share a name
const turns = (s, n, side) => Array.from({ length: n }, (_, i) => ['turn', s + 24 * i, i % 2 ? -side : side]);
const PARKS = [
  ['Freeway', [10, 150], [['box', 24, -5, 7], ['wide', 25, 5, 7], ['large', 44, -15], ['medium', 48, 12.5], ['large', 107, -13, .95], ['medium', 111, 12]], 18],
  ['Freeway', [170, 290], [['huge', 172, -17], ['large', 176, 14.5], ['kink', 262, -9, 12], ['flatdown', 263, 4.5, 11], ['rainbow', 264, 10, 9]]],
  ['Freeway', [300, 415], [['tube', 304, -8, 9], ['rail', 305, 5, 12], ['large', 352, -12.5, .85], ['medium', 355, 11.5]]],
  ['Freeway', [418, 520], [['flatdown', 422, -8, 11], ['kink', 423, 5, 13], ['huge', 460, 16.5], ['large', 466, 36.5]]],
  ['Freeway', [530, 635], [['large', 536, 14], ['box', 618, -5, 9], ['wide', 619, 5, 9]]],
  ['Freeway', [645, 700], [['medium', 650, 11], ['medium', 654, -11]]],
  ['American', [10, 175], [['box', 34, -5, 7], ['wide', 35, 5, 7], ['medium', 84, 11], ['small', 88, -10.5], ['medium', 142, -11.5], ['small', 146, 10.5]], 20, 'American', 'intermediate'],
  ['American', [186, 350], [['flatdown', 190, -5, 10], ['rail', 191, 6, 10], ['medium', 232, 11.5], ['medium', 236, -11], ['large', 292, 12.5, .9], ['medium', 296, -11]], null, null, 'intermediate'],
  ['American', [360, 500], [['rainbow', 364, -5, 8], ['tube', 365, 5.5, 8], ['medium', 412, 11], ['small', 416, -10], ['kink', 474, -5, 11], ['wide', 475, 5, 8]], null, null, 'intermediate'],
  ['El Dorado Terrain Park', [92, 245], [['roller', 108, 11], ['box', 136, 6, 6], ['wide', 137, 15, 6], ['small', 164, 11, .8], ['roller', 200, 11, .9], ['box', 226, 6, 7], ['rail', 227, 15, 6]], [96, 11], 'El Dorado'],
  ['Park Lane', [232, 384], turns(248, 6, 1), 232, 'Banked slalom'],
  ['Park Lane', [384, 532], turns(392, 6, 1), 530, 'Finish'],
].map(([n, p, on, gate, sign, d]) => ({ n, lines: [{ n, d, sign: sign ?? n, gate: gate ?? null, wide: 10, p, on }] }));

export const M = {
  key: 'breckenridge', name: 'Breckenridge', lodges, data: 'mountains/breckenridge/data/', trees: 'mountains/breckenridge/trees/',
  lead: 'Ride the real Peaks 6 to 10, from the highest chairlift in North America down to the town. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Breckenridge, Colorado, in your browser. Eight runs over Peaks 6 to 10, terrain parks and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2023. Not affiliated with Breckenridge Ski Resort.',
  // the surveyed box in metres, its grid, and how heights are packed
  polish: true, packed: true, rocky: true, soft: true, w: 6600, h: 6090, cell: 3, low: 2850, step: .03, reach: 48,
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
    { n: 'Freeway', d: 'park', about: 'The big terrain park on Peak 8: jumps, boxes and rails', path: ["Lower 4 O'Clock", 'Freeway'], home: 'Down at Peak 8' },
    { n: 'Park Lane', d: 'park', about: 'The banked slalom: twelve gates round banked turns', path: ['Park Lane'], home: 'Down at Peak 8' },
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

// Breckenridge, Colorado: Peaks 6 to 10 of the Tenmile Range, everything the engine needs to know about them.
import { lodges } from './lodges.js';

const LINE = [3330, 3590], high = y => { const t = Math.max(0, Math.min(1, (y - LINE[0]) / (LINE[1] - LINE[0]))); return t * t * (3 - 2 * t); }; // trees grow shorter between these heights
const RUNS = /^(Silverthorne|Pioneer|Bliss|Euphoria|Delirium|Lost Horizon|Cimarron|Flapjack|Imperial Ridge|Northstar|Claimjumper|Park Lane|Freeway.*|.*4 O'Clock)$/;

export const M = {
  key: 'breckenridge', name: 'Breckenridge', lodges, data: 'mountains/breckenridge/data/', trees: 'mountains/breckenridge/trees/',
  lead: 'Ride the real Peaks 6 to 10, from the highest chairlift in North America down to the town. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Breckenridge, Colorado, in your browser. Seven runs over Peaks 6 to 10, terrain parks and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2023. Not affiliated with Breckenridge Ski Resort.',
  // the surveyed box in metres, its grid, and how heights are packed
  packed: true, rocky: true, w: 6600, h: 6090, cell: 3, low: 2850, step: .03, reach: 48,
  far: { x0: -36700, z0: -36900, size: 80000, n: 1600, step: 1 }, // the Tenmile Range, the Gore Range and the Continental Divide
  mid: { x0: -6940, z0: -7140, r: 10, n: 2048, step: .3 }, // finer heights, woods and rock for the 20 km round the resort
  sunGrid: 1.65, belt: 480, line: LINE, mist: 2850, air: .6, ev: .90, sun: [.955, 1, 1.13], jagged: 6, inner: 1400, chairs: 1700,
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
    { n: 'Imperial Bowl', d: 'expert', about: 'Peak 8: from 12,840 ft down to the base', path: ['Imperial Ridge', [[2016, 3309], [2190, 3292], [2367, 3258]], 'Horseshoe Bowl North Exit', 'Northstar', 'Claimjumper'], home: 'Down at Peak 8' },
    { n: 'Park Lane', d: 'park', about: 'The terrain park: jumps, boxes and rails', path: ['Park Lane'], home: 'Down at Peak 8' },
  ],
  parks: [],
  first: 'Pioneer',
  base: [4180, 4490, 1740, 2640, 3015, 3095], baseAxis: [0, 0, 1], // the box whose buildings cast one fixed shadow map
  busy: { easy: 48, intermediate: 28, advanced: 13, expert: 6, park: 40 }, roam: 1000, crowd: 560,
  lines: () => true, friends: [],
  tints: { other: '#46565f', pad: '#1f4f8a', pads: {}, cabin: '#3c4a52' }, fast: /SuperChair|Superchair|SuperConnect|Rip's|Gondola/,
  lit: t => RUNS.test(t.n), guns: (x, z, t) => RUNS.test(t.n) && x > 2000, walls: (x, z, w) => { const t = w.lane[(z / 3 | 0) * 2200 + (x / 3 | 0)]; return t < 60; },
};

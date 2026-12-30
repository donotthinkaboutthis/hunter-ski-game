// Hunter Mountain, New York: everything the engine needs to know about this hill and no other.
import { lodges } from './lodges.js';

const LINE = [880, 1120], high = y => { const t = Math.max(0, Math.min(1, (y - LINE[0]) / (LINE[1] - LINE[0]))); return t * t * (3 - 2 * t); }; // trees grow shorter between these heights

export const M = {
  key: 'hunter', name: 'Hunter Mountain', lodges, data: 'mountains/hunter/data/', trees: 'mountains/hunter/trees/',
  lead: 'Ride the real front side, from the top of the Kaatskill Flyer to the base lodge. Every trail, lift and tree line comes from survey data.',
  about: 'Ski or snowboard the real Hunter Mountain, New York, in your browser. Six runs, a terrain park and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2026. Not affiliated with Hunter Mountain.',
  polish: true, // see src/juice.js
  // the surveyed square in metres, its grid, and how heights are packed
  w: 3000, h: 2400, cell: 2, low: 400, step: .0125,
  far: { x0: 544000 - 562600, z0: 4674000 - 4692000, size: 40000, n: 1024, step: .25 }, // the country round it
  mid: { x0: 553860 - 562600, z0: 4674000 - 4683040, r: 10, n: 2048, step: .25 }, // finer heights and tree cover for the 20 km round the hill
  sunGrid: 1, belt: 640, line: LINE, mist: 470, air: 1,
  // kinds of tree by their number in the survey: row of the card atlas, first of its four models, height of the models, 1 for bare branches
  woods: [{ row: 1, from: 4, h: 22, leaf: 1 }, { row: 0, from: 0, h: 18, leaf: 0 }],
  // a tree beyond the survey: height and kind, from how thick the woods look from space, the height of the ground and two throws of the dice
  grow: (v, y, b, c) => { const con = v > .74 || b < .05; return [(con ? 9 + 10 * c : 12 + 9 * c) * (1 - .38 * high(y)), con ? 1 : 0]; },
  // where the sun stands: degrees from north, degrees up. Night is the moon
  sky: { sunrise: [113, 7], midday: [155, 29], afternoon: [222, 19], sunset: [243, 4.5], night: [172, 44] },
  runs: [
    { n: 'Mossy Brook', d: 'easy', about: 'Gentle, and the busiest', path: ['Gateway', 'Mossy Brook'] },
    { n: 'Belt Parkway', d: 'intermediate', about: 'The long cruiser', path: ['Belt Parkway', 'The Battery'] },
    { n: 'Hellgate', d: 'advanced', about: 'Straight down the middle', path: ['Hellgate', 'Times Square', 'Broadway', 'Kennedy Drive', 'Fifth Avenue'] },
    { n: 'The Cliff', d: 'advanced', about: 'Over the ledges', path: ['The Cliff', 'Bleecker Street', "Racer's Edge", 'The Battery'] },
    { n: 'K27', d: 'expert', about: 'Moguls, and steep', path: ['Upper K27', 'Lower K27', 'Gateway', 'Park Avenue'] },
    { n: 'Park Avenue', d: 'park', about: 'The terrain park: jumps, boxes and rails', path: ['Park Avenue'] },
  ],
  // Both parks stand where the mountain runs them (huntermtn.com and OpenStreetMap). What stands in them changes all winter, so the order and the
  // sizes here are a guess. A feature: kind, metres down the line, metres to the right of it, then length for rails or scale for jumps
  parks: [{ n: 'Empire Terrain Parks', lines: [
    { n: 'Park Avenue', gate: 26, wide: 9, p: [[2122.7, 1751.8], [2141.5, 1732.3], [2170.1, 1702.6], [2492.9, 1308.5]], on: [
      ['box', 46, -4.5, 7], ['wide', 47, 3.5, 6], ['roller', 72, 0, 1], ['small', 92, -4], ['rail', 96, 7, 7], ['medium', 186, -8], ['small', 190, 7], ['rainbow', 228, 9, 8], ['large', 238, -10], ['medium', 262, 6],
      ['flatdown', 318, -9, 10], ['rail', 320, 2, 9], ['tube', 322, 11, 6], ['kink', 350, -4, 11], ['wide', 352, 7, 9], ['medium', 384, -9], ['small', 388, 6], ['rainbow', 430, 8, 9], ['box', 430, -3, 9], ['large', 456, -12, .9], ['medium', 462, 5], ['flatdown', 512, 4, 10], ['kink', 513, -6, 12]] },
    { n: 'Park Ave West', gate: 12, wide: 10, p: [[2225.7, 1571.6], [2305.7, 1477.4], [2344.2, 1425.9], [2448.6, 1285.9]], on: [
      ['huge', 34, 0], ['large', 92, 1], ['kink', 150, -5, 12], ['flatdown', 151, 3, 11], ['tube', 176, -9, 6], ['rail', 178, -2, 11], ['rainbow', 180, 6, 9], ['roller', 205, 0], ['medium', 224, -4], ['large', 268, 0, .95], ['wide', 322, -4, 8], ['box', 322, 4, 9]] }] }],
  first: 'Hellgate', done: (x, z) => x > 2375 && z > 1130 && z < 1345,
  base: [2040, 2740, 1130, 1290, 500, 556], // the box whose buildings cast one fixed shadow map
  map: { x0: 560, z0: 1080, x1: 2960, z1: 2260 },
  busy: { easy: 48, intermediate: 22, advanced: 9, expert: 4, park: 30 }, // riders on each kilometre of trail
  lines: (x, z) => x > 2300 && z < 1320, // lifts with people waiting
  friends: [[2494, 1218, 3], [2508, 1229, 2], [2520, 1224, 4], [2536, 1238, 2], [2547, 1231, 3], [2561, 1245, 3], [2576, 1240, 2], [2589, 1252, 4], [2440, 1206, 2], [2475, 1226, 3], [2604, 1262, 2], [2640, 1236, 3]],
  tints: { 'Kaatskill Flyer': '#3f5874', 'Broadway Express': '#6d3a38', other: '#4b6354', pad: '#c8641b', pads: { 'Kaatskill Flyer': '#1f5fa8' } }, fast: /Flyer|Express/,
  lit: t => t.d && t.d !== 'expert' && t.p[0][0] > 700, // runs with floods at night
  guns: (x, z) => x > 700 && z > 700 && x < 2950, walls: (x, z) => z > 900 && x > 800,
};

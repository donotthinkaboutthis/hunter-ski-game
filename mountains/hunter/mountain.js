// Hunter Mountain, New York: everything the engine needs to know about this hill and no other.
import { lodges } from './lodges.js';

export const M = {
  key: 'hunter', name: 'Hunter Mountain', lodges, data: 'mountains/hunter/data/', trees: 'mountains/hunter/trees/',
  lead: 'Ride the real front side, from the top of the Kaatskill Flyer to the base lodge. Every trail, lift and tree line comes from survey data.',
  // the surveyed square in metres, its grid, and how heights are packed
  w: 3000, h: 2400, cell: 2, low: 400, step: .0125,
  far: { x0: 544000 - 562600, z0: 4674000 - 4692000, size: 40000, n: 1024, step: .25 }, // the country round it
  mid: { x0: 553860 - 562600, z0: 4674000 - 4683040, r: 10, n: 2048, step: .25 }, // finer heights and tree cover for the 20 km round the hill
  sunGrid: 1, belt: 640, line: [880, 1120], mist: 470, air: 1,
  // kinds of tree by their number in the survey: row of the card atlas, first of its four models, height of the models, 1 for bare branches
  woods: [{ row: 1, from: 4, h: 22, leaf: 1 }, { row: 0, from: 0, h: 18, leaf: 0 }],
  // where the sun stands: degrees from north, degrees up. Night is the moon
  sky: { sunrise: [113, 7], midday: [155, 29], afternoon: [222, 19], sunset: [243, 4.5], night: [172, 44] },
  runs: [
    { n: 'Mossy Brook', d: 'easy', about: 'Gentle, and the busiest', path: ['Gateway', 'Mossy Brook'] },
    { n: 'Belt Parkway', d: 'intermediate', about: 'The long cruiser', path: ['Belt Parkway', 'The Battery'] },
    { n: 'Hellgate', d: 'advanced', about: 'Straight down the middle', path: ['Hellgate', 'Times Square', 'Broadway', 'Kennedy Drive', 'Fifth Avenue'] },
    { n: 'The Cliff', d: 'advanced', about: 'Over the ledges', path: ['The Cliff', 'Bleecker Street', "Racer's Edge", 'The Battery'] },
    { n: 'K27', d: 'expert', about: 'Moguls, and steep', path: ['Upper K27', 'Lower K27', 'Gateway', 'Park Avenue'] },
  ],
  first: 'Hellgate', done: (x, z) => x > 2375 && z > 1130 && z < 1345,
  base: [2040, 2740, 1130, 1290, 500, 556], // the box whose buildings cast one fixed shadow map
  map: { x0: 560, z0: 1080, x1: 2960, z1: 2260 },
  busy: { easy: 48, intermediate: 22, advanced: 9, expert: 4 }, // riders on each kilometre of trail
  lines: (x, z) => x > 2300 && z < 1320, // lifts with people waiting
  friends: [[2494, 1218, 3], [2508, 1229, 2], [2520, 1224, 4], [2536, 1238, 2], [2547, 1231, 3], [2561, 1245, 3], [2576, 1240, 2], [2589, 1252, 4], [2440, 1206, 2], [2475, 1226, 3], [2604, 1262, 2], [2640, 1236, 3]],
  tints: { 'Kaatskill Flyer': '#3f5874', 'Broadway Express': '#6d3a38', other: '#4b6354', pad: '#c8641b', pads: { 'Kaatskill Flyer': '#1f5fa8' } }, fast: /Flyer|Express/,
  lit: t => t.d && t.d !== 'expert' && t.p[0][0] > 700, // runs with floods at night
  guns: (x, z) => x > 700 && z > 700 && x < 2950, walls: (x, z) => z > 900 && x > 800,
};

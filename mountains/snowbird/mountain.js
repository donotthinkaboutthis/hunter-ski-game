// Snowbird, Utah: Hidden Peak and the bowls round it, from the top of Mineral Basin down to the lodges of Little Cottonwood Canyon.
import { hill, park } from '../../src/hill.js';
import { PLASTER } from '../../src/town.js';

const CONCRETE = { low: '#938c80', high: '#938c80', trim: '#5b544a', wood: '#5d4c3b', stone: '#8a8377', roof: '#6d6861', boards: PLASTER, foot: .5, plan: 'WWb', endPlan: 'W', truss: false, ov: .3, end: .3 };

export const M = hill({
  key: 'snowbird', name: 'Snowbird',
  lead: 'Ride the real Hidden Peak, 3,000 feet from the top of the tram to the canyon floor. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Snowbird, Utah, in your browser. Runs off the Aerial Tram, Mineral Basin, a terrain park and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2023. Not affiliated with Snowbird.', ground: 'Terrain: USGS 3DEP.',
  w: 5100, h: 4200, low: 2250, line: [2950, 3280], pines: 0, woods: 'rockies',
  far: { x0: -37450, z0: -37900, size: 80000, n: 1600, step: 1 }, mid: { x0: -7690, z0: -8140, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Big Emma', d: 'easy', about: 'From Mid-Gad: wide, smooth and easy', path: ['Upper Big Emma#2', 'Gad Valley Road#2', 'Upper Big Emma#3', 'Upper Big Emma', 'Middle Emma', 'Lower Emma'], home: 'Down at Creekside' },
    { n: 'Rothman Way', d: 'easy', about: 'The long way round to Creekside', path: ['Rothman Way', 'Gad Valley Road', "Madam Annie's"], home: 'Down at Creekside' },
    { n: "Chip's Run", d: 'intermediate', about: 'From the tram: 2.5 miles and 2,800 feet', path: ['Peruvian Gulch Road', "Upper Chip's Run", "Chip's Run", "Middle Chip's Run", 'Peruvian Gulch Trail', "Lower Chip's"], home: 'Down at the tram' },
    { n: 'Bassackwards', d: 'intermediate', about: 'Gad 2: the long blue through Gad Valley', path: ['Upper Bassackwards', 'Middle Bassackwards', 'Lower Bassackwards', 'Lowest Bassackwards'], home: 'Down at Creekside' },
    { n: 'Path to Paradise', d: 'intermediate', about: 'Over the back into Mineral Basin', path: ['Path To Paradise', "Junior's Powder Paradise"], home: 'Down in Mineral Basin' },
    { n: 'Regulator Johnson', d: 'advanced', about: 'The big open face, then all of Gad Valley', path: ['Regulator Johnson', 'Gad Valley Road#3', 'Lautrenoe', 'Gad Valley Road#2', 'Upper Big Emma#3', 'Upper Big Emma', 'Middle Emma', 'Lower Emma'], home: 'Down at Creekside' },
    { n: 'Primrose Path', d: 'advanced', about: 'Under the tram, top to bottom', path: ['Upper Primrose Path', 'Hot Lips Gully', 'Primrose Split', 'Lower Primrose Path', "Lower Chip's"], home: 'Down at the tram' },
    { n: 'Great Scott', d: 'expert', about: 'The steep chute off the Cirque', path: ['Great Scott', 'Middle Cirque', 'Lower Primrose Path', "Lower Chip's"], home: 'Down at the tram' },
    { n: 'Woodward Mountain Park', d: 'park', about: 'Jumps and rails under the Baldy Express', path: ['Claim Jumper', "Bird's Nest", 'Lupine Loop'], home: 'Down in Mineral Basin' },
  ],
  // Snowbird's park is at the Baldy Express. Which trail it takes and what stands in it are a guess, laid out by tools/hill/parks.py
  parks: [
    park('Claim Jumper', [10, 175], [['box', 24, -5.5, 7], ['wide', 25, 5.5, 7], ['flatdown', 66, -5.5, 10], ['rail', 67, 4.5, 10], ['medium', 92, -11.5], ['medium', 96, 8.6], ['rainbow', 148, -5.5, 9], ['tube', 149, 5.5, 8]], 18, 'Woodward Mountain Park'),
    park('Claim Jumper', [175, 307], [['kink', 190, -5.5, 12], ['wide', 191, 5.5, 9], ['large', 216, -14], ['large', 220, 14], ['tube', 288, -4.5, 9], ['box', 289, 5.5, 8]]),
    park('Claim Jumper', [307, 468], [['medium', 314, -11.5], ['medium', 358, -11.5], ['medium', 362, 11.5], ['rail', 406, -5.5, 11], ['flatdown', 407, 5.5, 11], ['small', 432, -9.5], ['small', 436, 9.5]]),
    park('Claim Jumper', [468, 546], [['box', 474, -5.5, 7], ['wide', 475, 4.5, 7], ['medium', 500, -8.6]]),
  ],
  first: "Chip's Run",
  tints: { other: '#46525b', Gadzoom: '#2f4a63', Peruvian: '#7a2b2b', 'Mineral Basin': '#2f4a63', pad: '#1f4f8a', trams: { 'Aerial Tram': ['#b3282d', '#1f4e9c'] } },
  town: { look: 'rockies', marks: [[/Cliff Lodge|Lodge at Snowbird|Inn at Snowbird|Iron Blosam|Snowbird Center/, CONCRETE]] },
});

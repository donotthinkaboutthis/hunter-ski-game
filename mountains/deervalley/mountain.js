// Deer Valley, Utah: Bald Eagle, Bald Mountain, Flagstaff and Empire, and the new slopes of Park Peak down to the East Village.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'deervalley', name: 'Deer Valley',
  lead: 'Ride the real Bald Mountain, Empire Canyon and the new slopes above the East Village. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Deer Valley, Utah, in your browser. Stein\u2019s Way, the Daly Chutes, the East Village and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2023. Not affiliated with Deer Valley Resort.', ground: 'Terrain: USGS 3DEP.',
  w: 8400, h: 6300, low: 1840, line: [2950, 3300], pines: 0, woods: 'rockies', lakes: true,
  far: { x0: -35800, z0: -36850, size: 80000, n: 1600, step: 1 }, mid: { x0: -6040, z0: -7090, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Homeward Bound', d: 'easy', about: 'Bald Mountain: the easy way to Silver Lake', path: ['Homeward Bound'], home: 'Down at Silver Lake' },
    { n: 'Green Monster', d: 'easy', about: 'Four miles from Park Peak to the East Village', path: ['Green Monster'], home: 'Down at the East Village' },
    { n: 'Solid Muldoon', d: 'intermediate', about: 'Bald Eagle: fast corduroy to Snow Park', path: ['Solid Muldoon', 'Wide West'], home: 'Down at Snow Park' },
    { n: 'Redemption', d: 'intermediate', about: 'Off the Revelator, long and winding', path: ['Redemption', 'Crown Prince'], home: 'Down at Vulcan Express' },
    { n: 'Stein\u2019s Way', d: 'advanced', about: 'The best known run on Bald Mountain', path: ["Stein's Way"], home: 'Down at Sultan Express' },
    { n: 'Champion', d: 'advanced', about: 'Where the World Cup mogul skiers race', path: ['Roamer', 'Champion', 'Wide West'], home: 'Down at Snow Park' },
    { n: 'Mayflower Bowl', d: 'advanced', about: 'Steep and shady under the Mayflower chair', path: ['Mayflower Bowl', 'Morning Star'], home: 'Down at Mayflower' },
    { n: 'Daly Chutes', d: 'expert', about: 'Empire: between the cliffs of Daly Canyon', path: ['Daly Chute 4', 'Daly Runout', 'Orion'], home: 'Down at Empire Lodge' },
    { n: 'Empire Canyon Park', d: 'park', about: 'Jumps and rails all the way down Orion', path: ['Orion'], home: 'Down at Empire Lodge' },
  ],
  // Deer Valley names no terrain park of its own, so this one on Orion is made up, laid out by tools/hill/parks.py
  parks: [
    park('Orion', [300, 462], [['box', 314, -5.5, 7], ['wide', 315, 5.5, 7], ['flatdown', 356, -5.5, 10], ['rail', 357, 5.5, 10], ['medium', 386, 8.6], ['small', 430, -9.5], ['small', 434, 8.6]], 308, 'Empire Canyon Park'),
    park('Orion', [462, 602], [['rainbow', 464, -5.5, 9], ['tube', 465, 5.5, 8], ['medium', 490, -7.6], ['medium', 534, -10.6], ['medium', 538, 11.5], ['kink', 582, -5.5, 12], ['wide', 583, 5.5, 9]]),
    park('Orion', [602, 790], [['small', 608, -9.5], ['small', 612, 7.6], ['small', 642, -6.6], ['tube', 672, -5.5, 9], ['box', 673, 5.5, 8], ['rail', 714, -5.5, 11], ['flatdown', 715, 5.5, 11], ['box', 756, -5.5, 7], ['wide', 757, 5.5, 7]]),
    park('Orion', [790, 962], [['small', 812, -9.5], ['small', 816, 9.5], ['flatdown', 846, -5.5, 10], ['rail', 847, 5.5, 10], ['medium', 872, -11.5], ['small', 876, 9.5]]),
    park('Orion', [962, 1124], [['rainbow', 1012, -5.5, 9], ['tube', 1013, 5.5, 8], ['wide', 1055, 5.5, 9], ['box', 1097, 5.5, 8]]),
  ],
  first: 'Stein\u2019s Way',
  tints: { other: '#3d4d43', pad: '#2f5d46' },
  town: { look: 'rockies' },
});

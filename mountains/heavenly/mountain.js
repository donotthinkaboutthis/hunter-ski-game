// Heavenly, California and Nevada: from Sky Express and the Dipper down both sides, with Lake Tahoe below.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'heavenly', name: 'Heavenly',
  lead: 'Ride the real California and Nevada sides, 10,000 feet up, with Lake Tahoe below. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Heavenly in your browser. Gunbarrel, Mott Canyon, the views over Lake Tahoe, a terrain park and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2023. Not affiliated with Heavenly Mountain Resort.', ground: 'Terrain: USGS 3DEP.',
  w: 6600, h: 6900, low: 1880, line: [2850, 3200], pines: 2450, tall: .65, woods: 'sierra', lakes: true,
  far: { x0: -36700, z0: -36550, size: 80000, n: 1600, step: 1 }, mid: { x0: -6940, z0: -6790, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Maggie\u2019s', d: 'easy', about: 'California: wide green turns off the Powderbowl', path: ["Maggie's"], home: 'Down at Powderbowl Express' },
    { n: 'Boulder Bowl', d: 'easy', about: 'Nevada: gentle and quiet', path: ['Boulder Bowl'], home: 'Down at Boulder Lodge' },
    { n: 'Ridge Run', d: 'intermediate', about: 'The top of Heavenly, with the lake below', path: ['Ridge Run'], home: 'Down at Sky Express' },
    { n: 'Olympic Downhill', d: 'intermediate', about: 'Nevada: 2,000 feet down to Stagecoach', path: ['Olympic Downhill', 'Lower Stagecoach'], home: 'Down at Stagecoach Lodge' },
    { n: 'Round-a-Bout', d: 'intermediate', about: 'The winding way home, right above the lake', path: ['Round-a-Bout', 'World Cup'], home: 'Down at California Lodge' },
    { n: 'Ellie\u2019s', d: 'advanced', about: 'Off Sky Express, open and fast', path: ["Ellie's", 'California Trail'], home: 'Down at Sky Express' },
    { n: 'Gunbarrel', d: 'expert', about: 'The Face and the bumps, straight at the lake', path: ['The Face', 'Gunbarrel'], home: 'Down at California Lodge' },
    { n: 'Mott Canyon', d: 'expert', about: 'Snake Eyes, one of the chutes behind the gates', path: ['Snake Eyes', 'Hully Gully'], home: 'Down at Mott Canyon' },
    { n: 'High Roller Park', d: 'park', about: 'Jumps and rails off the Canyon Express', path: ['Canyonland', "Liz's"], home: 'Down at Canyon Express' },
  ],
  // High Roller is off the Canyon Express. Which trail it takes and what stands in it are a guess, laid out by tools/hill/parks.py
  parks: [
    park('Canyonland', [20, 182], [['box', 34, -5.5, 7], ['wide', 35, 5.5, 7], ['large', 60, -8.6], ['small', 64, 6.6], ['large', 120, -14], ['large', 124, 14]], 28, 'High Roller Park'),
    park('Canyonland', [182, 337], [['flatdown', 184, -5.5, 10], ['rail', 185, 5.5, 10], ['large', 210, -14], ['medium', 214, 8.6], ['small', 270, -6.6], ['medium', 274, 7.6], ['rainbow', 318, -5.5, 9], ['tube', 319, 5.5, 8]]),
    park('Canyonland', [337, 472], [['medium', 344, -9.6], ['small', 348, 9.5], ['large', 388, -9.6], ['large', 392, 14], ['kink', 452, -5.5, 12], ['wide', 453, 5.5, 9]]),
    park('Canyonland', [472, 544], [['medium', 478, -8.6], ['large', 482, 14]]),
  ],
  first: 'Ridge Run',
  tints: { other: '#47504c', pad: '#2c5a41' },
  town: { look: 'sierra' },
});

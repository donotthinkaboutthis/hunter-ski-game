// Lake Louise, Alberta: the front side above the Whitehorn gondola, the Back Bowls and the Larch area.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'lakelouise', name: 'Lake Louise',
  lead: 'Ride the real front side, the Back Bowls and Larch, high above the Bow Valley. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Lake Louise, Alberta, in your browser. The Men\u2019s Downhill, the Back Bowls, a terrain park and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2023. Not affiliated with Lake Louise Ski Resort.', ground: 'Terrain: Natural Resources Canada.',
  w: 5400, h: 4800, low: 1550, line: [2080, 2340], pines: 1900, woods: 'rockies',
  far: { x0: -37300, z0: -37600, size: 80000, n: 1600, step: 1 }, mid: { x0: -7540, z0: -7840, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Wiwaxy', d: 'easy', about: 'The long green from mid mountain to the lodge', path: ['Upper Wiwaxy', 'Wiwaxy'], home: 'Down at the Lodge of the Ten Peaks' },
    { n: 'Pika', d: 'easy', about: 'Round the back to Temple Lodge', path: ['Pika'], home: 'Down at Temple Lodge' },
    { n: 'Home Run', d: 'intermediate', about: 'Top of the World to the base, 2,800 feet down', path: ['Home Run', 'Upper Wiwaxy', 'Upper Juniper', 'Juniper', 'Juniper Jungle'], home: 'Down at the Lodge of the Ten Peaks' },
    { n: 'Larch', d: 'intermediate', about: 'Quiet blue cruising through the larches', path: ['Larch'], home: 'Down at Temple Lodge' },
    { n: 'Boomerang', d: 'intermediate', about: 'From the Summit into the Back Bowls', path: ['Boomerang', 'Saddleback Bowl', 'Pika'], home: 'Down at Temple Lodge' },
    { n: 'Men\u2019s Downhill', d: 'advanced', about: 'The World Cup downhill course', path: ['Home Run Chutes', 'Home Run', 'Upper Wiwaxy', "Men's Downhill", 'Juniper', 'Juniper Jungle'], home: 'Down at the Lodge of the Ten Peaks' },
    { n: 'Exhibition', d: 'advanced', about: 'Short and steep, right under the chair', path: ['Exhibition'], home: 'Down at Glacier Express' },
    { n: 'A Gully', d: 'expert', about: 'The Whitehorn II chutes, off the Summit', path: ['A Gully', 'Saddleback Bowl', 'Pika'], home: 'Down at Temple Lodge' },
    { n: 'Easy Street Park', d: 'park', about: 'Jumps and rails all the way to the base', path: ['Easy Street'], home: 'Down at the Lodge of the Ten Peaks' },
  ],
  // The real parks stand beside Easy Street. What stands in them is a guess, laid out by tools/hill/parks.py
  parks: [
    park('Easy Street', [40, 197], [['box', 54, -5.5, 7], ['wide', 55, 5.5, 7], ['small', 80, -9.5], ['small', 84, 9.5], ['small', 114, -9.5], ['small', 118, 9.5], ['flatdown', 148, -5.5, 10], ['rail', 149, 5.5, 10]], 48, 'Easy Street Park'),
    park('Easy Street', [197, 358], [['kink', 232, -3.5, 12], ['tube', 274, -5.5, 9], ['box', 275, 5.5, 8], ['large', 300, -10.6], ['medium', 304, 7.6]]),
    park('Easy Street', [358, 498], [['medium', 360, -8.6], ['medium', 364, 11.5], ['rail', 408, -5.5, 11], ['flatdown', 409, 5.5, 11], ['medium', 434, -8.6], ['large', 438, 13.6]]),
    park('Easy Street', [498, 664], [['medium', 502, 11.5], ['box', 546, -5.5, 7], ['wide', 547, 5.5, 7], ['large', 572, -8.6], ['medium', 576, 8.6], ['small', 632, -9.5], ['small', 636, 7.6]]),
    park('Easy Street', [664, 819], [['flatdown', 666, -5.5, 10], ['rail', 667, 5.5, 10], ['medium', 692, -11.5], ['medium', 696, 8.6], ['large', 740, -14], ['medium', 744, 11.5], ['rainbow', 800, -5.5, 9], ['tube', 801, 5.5, 8]]),
    park('Easy Street', [819, 982], [['large', 826, -14], ['medium', 830, 11.5], ['huge', 886, -17], ['huge', 890, 17], ['kink', 962, -5.5, 12], ['wide', 963, 5.5, 9]]),
    park('Easy Street', [982, 1154], [['large', 988, -14], ['large', 992, 14], ['medium', 1052, -11.5], ['small', 1056, 9.5], ['tube', 1096, -5.5, 9], ['box', 1097, 5.5, 8], ['small', 1122, -9.5], ['small', 1126, 9.5]]),
    park('Easy Street', [1154, 1250], [['small', 1156, -9.5], ['small', 1160, 9.5], ['rail', 1190, -5.5, 11], ['flatdown', 1191, 5.5, 11], ['small', 1216, -9.5], ['small', 1220, 9.5]]),
  ],
  first: 'Home Run',
  tints: { other: '#4a4f52', pad: '#8a2f2c' },
  // log and timber lodges with green roofs
  town: { look: 'sierra' },
});

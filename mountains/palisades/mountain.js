// Palisades Tahoe, California: KT-22, High Camp and the bowls above Olympic Valley, and the Alpine side across the ridge.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'palisades', name: 'Palisades Tahoe',
  lead: 'Ride the real KT-22, High Camp, Siberia Bowl and the Alpine side above Lake Tahoe. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Palisades Tahoe in your browser. KT-22, the 1960 Olympic downhill, two terrain parks and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2023. Not affiliated with Palisades Tahoe.', ground: 'Terrain: USGS 3DEP.',
  w: 6900, h: 8100, low: 1860, line: [2480, 2800], pines: 2250, tall: .65, woods: 'sierra', lakes: true,
  far: { x0: -36550, z0: -35950, size: 80000, n: 1600, step: 1 }, mid: { x0: -6790, z0: -6190, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Gold Coast', d: 'easy', about: 'Wide and gentle, up at 8,400 feet', path: ['Gold Coast'], home: 'Down at Gold Coast Express' },
    { n: 'Riviera', d: 'easy', about: 'High Camp: the sunny way to Big Blue', path: ['Riviera'], home: 'Down at Siberia Express' },
    { n: 'Mountain Run', d: 'intermediate', about: 'High Camp to the village, two miles', path: ['Mountain Run'], home: 'Down in the village' },
    { n: 'Werner\u2019s Schuss', d: 'intermediate', about: 'Alpine: from the Roundhouse to the lodge', path: ["Werner's Schuss", "Sandy's Corner"], home: 'Down at Alpine Lodge' },
    { n: 'Sherwood Run', d: 'intermediate', about: 'Over the back of Alpine, into the sun', path: ['Sherwood Run'], home: 'Down at Sherwood Express' },
    { n: 'Siberia Bowl', d: 'advanced', about: 'High, open and windblown', path: ['Siberia Bowl'], home: 'Down at Gold Coast Express' },
    { n: 'Women\u2019s Downhill', d: 'advanced', about: 'Off KT-22 on the Olympic course of 1960', path: ["Women's Downhill", 'Easy Street'], home: 'Down in the village' },
    { n: 'West Face', d: 'expert', about: 'KT-22: Moseley\u2019s, the big bumps', path: ["Moseley's", 'Home Run'], home: 'Down at KT-22 Express' },
    { n: 'Gold Coast Park', d: 'park', about: 'Emigrant Gully and Gold Coast, jump after jump', path: ['Emigrant Gully', 'Gold Coast'], home: 'Down at Gold Coast Express' },
  ],
  // The two parks are up at Gold Coast and in Emigrant Gully. What stands in them is a guess, laid out by tools/hill/parks.py
  parks: [
    park('Emigrant Gully', [30, 182], [['box', 44, -5.5, 7], ['wide', 45, 5.5, 7], ['medium', 70, -11.5], ['small', 74, 9.5], ['medium', 114, -11.5], ['medium', 118, 11.5], ['flatdown', 162, -5.5, 10], ['rail', 163, 5.5, 10]], 38, 'Emigrant Gully Park'),
    park('Emigrant Gully', [182, 358], [['large', 188, -14], ['large', 192, 14], ['small', 252, -9.5], ['small', 256, 9.5], ['rainbow', 286, -5.5, 9], ['tube', 287, 5.5, 8], ['medium', 312, -11.5], ['small', 316, 9.5]]),
    park('Emigrant Gully', [358, 500], [['wide', 365, 5.5, 9], ['medium', 390, -7.6], ['small', 394, 6.6], ['tube', 442, -4.5, 9], ['box', 443, 4.5, 8], ['small', 468, -9.5], ['small', 472, 9.5]]),
    park('Gold Coast', [420, 592], [['box', 434, -5.5, 7], ['wide', 435, 5.5, 7], ['medium', 460, -11.5], ['medium', 464, 11.5], ['large', 508, -14], ['large', 512, 14], ['flatdown', 572, -5.5, 10], ['rail', 573, 5.5, 10]], 428, 'Gold Coast Park'),
    park('Gold Coast', [592, 752], [['medium', 598, -7.6], ['small', 602, 6.6], ['rainbow', 650, -5.5, 9], ['tube', 651, 5.5, 8], ['small', 676, -9.5], ['medium', 706, -11.5], ['medium', 710, 9.6]]),
    park('Gold Coast', [752, 914], [['kink', 754, -5.5, 12], ['wide', 755, 5.5, 9], ['small', 780, -9.5], ['small', 784, 6.6], ['tube', 822, -5.5, 9], ['box', 823, 5.5, 8], ['small', 848, -9.5], ['small', 852, 9.5], ['small', 882, -9.5], ['small', 886, 9.5]]),
    park('Gold Coast', [914, 975], [['rail', 916, -3.5, 11], ['flatdown', 917, 5.5, 11], ['box', 958, -5.5, 7], ['wide', 959, 5.5, 7]]),
  ],
  first: 'Mountain Run',
  tints: { other: '#474e54', pad: '#23507c' },
  town: { look: 'sierra' },
});

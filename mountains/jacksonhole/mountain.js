// Jackson Hole, Wyoming: Rendezvous and Apres Vous mountains, from the top of the tram 4,100 feet down to Teton Village.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'jacksonhole', name: 'Jackson Hole',
  lead: 'Ride the real Rendezvous Mountain, from the tram and Corbet\u2019s Couloir to Teton Village. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Jackson Hole, Wyoming, in your browser. The Hobacks, Corbet\u2019s Couloir, Bronco Park and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2021. Not affiliated with Jackson Hole Mountain Resort.', ground: 'Terrain: USGS 3DEP.',
  w: 4800, h: 4800, low: 1850, line: [2850, 3180], pines: 2500, woods: 'rockies',
  far: { x0: -37600, z0: -37600, size: 80000, n: 1600, step: 1 }, mid: { x0: -7840, z0: -7840, r: 10, n: 2048, step: .3 },
  runs: [
    { n: "Eagle's Rest", d: 'easy', about: 'The first slope above the village', path: ["Eagle's Rest"], home: 'Down in Teton Village' },
    { n: 'Lower Werner', d: 'easy', about: 'Teewinot: smooth and gentle', path: ['Lower Werner#2', 'Lower Werner'], home: 'Down at Teewinot' },
    { n: 'Werner', d: 'intermediate', about: 'All of Apres Vous in one go', path: ['Upper Werner', 'Werner', 'Lower Werner'], home: 'Down at Teewinot' },
    { n: 'Gros Ventre', d: 'intermediate', about: 'From the Bridger Gondola to the village', path: ['Gros Ventre', 'Lower Sundance'], home: 'Down in Teton Village' },
    { n: 'Rendezvous Bowl', d: 'advanced', about: 'From the tram, 4,000 feet to the bottom', path: ['Rendezvous Bowl#2', 'Rendezvous Trail', 'South Pass Traverse', 'Gros Ventre', 'Lower Sundance'], home: 'Down at the tram' },
    { n: 'The Hobacks', d: 'advanced', about: 'Deep, open and a long way down', path: ['Rendezvous Bowl', 'Rendezvous Trail', 'North Hoback', 'Union Pass Traverse', 'Way Home'], home: 'Down at Moose Creek' },
    { n: "Corbet's Couloir", d: 'expert', about: 'Over the cornice between the rocks', path: ["Corbet's Couloir", 'Tensleep Bowl', 'Tensleep', 'Downhill', 'Snag Tree', 'Cirque Gully', 'Amphitheater', 'Gros Ventre', 'Lower Sundance'], home: 'Down at the tram' },
    { n: 'Bronco Terrain Park', d: 'park', about: 'Jumps and rails beside Teewinot', path: ['Bronco', 'Lower Teewinot'], home: 'Down in Teton Village' },
  ],
  // Jackson Hole's parks (jacksonhole.com): Bronco Park beside the Teewinot lift, a small one on Antelope Flats, and the Stash parks of wood and logs in the
  // trees under Casper and on Ashley Ridge. What stands in them is a guess laid out by tools/hill/parks.py
  parks: [
    park('Bronco', [10, 174], [['box', 24, -5.5, 7], ['wide', 25, 5.5, 7], ['flatdown', 66, -5.5, 10], ['rail', 67, 5.5, 10], ['rainbow', 108, -4.5, 9], ['tube', 109, 3.5, 8], ['wide', 151, 3.5, 9]], 18, 'Bronco Terrain Park'),
    park('Bronco', [174, 346], [['small', 184, -9.5], ['small', 188, 6.6], ['tube', 218, -5.5, 9], ['box', 219, 5.5, 8], ['small', 248, 9.5], ['flatdown', 287, 4.5, 11], ['box', 328, -4.5, 7], ['wide', 329, 5.5, 7]]),
    park('Bronco', [346, 515], [['medium', 354, -11.5], ['small', 358, 7.6], ['small', 398, -9.5], ['small', 402, 9.5], ['flatdown', 432, -4.5, 10], ['rail', 433, 5.5, 10], ['small', 458, -7.6], ['tube', 497, 5.5, 8]]),
    park('Bronco', [515, 602], [['medium', 522, -11.5], ['small', 526, 7.6], ['small', 566, -9.5], ['small', 570, 9.5]]),
    park('Antelope Flats', [330, 504], [['box', 344, -5.5, 7], ['wide', 345, 5.5, 7], ['small', 370, -9.5], ['small', 374, 6.6], ['flatdown', 412, -5.5, 10], ['rail', 413, 5.5, 10], ['small', 438, -9.5], ['small', 442, 9.5], ['roller', 472, -9.5], ['small', 476, 9.5]], 338, 'Antelope Flats Park'),
    park('Antelope Flats', [504, 602], [['rainbow', 506, -3.5, 9], ['tube', 507, 5.5, 8], ['kink', 548, -5.5, 12], ['small', 574, -9.5]]),
    park('The Stash', [10, 185], [['box', 24, -5.5, 7], ['wide', 25, 5.5, 7], ['small', 50, -9.5], ['small', 54, 9.5], ['roller', 88, 9.5], ['flatdown', 116, -5.5, 10], ['rail', 117, 5.5, 10], ['rainbow', 158, -5.5, 9], ['tube', 159, 5.5, 8]], 18, 'The Stash'),
    park('The Stash', [185, 308], [['kink', 200, -5.5, 12], ['tube', 242, -5.5, 9], ['box', 243, 4.5, 8], ['small', 276, -6.6]]),
  ],
  first: 'Gros Ventre',
  tints: { other: '#46525b', 'Bridger Gondola': '#2f4a63', pad: '#8a2b2b', trams: { 'Aerial Tram': ['#c3272e', '#c3272e'] } },
  town: { look: 'rockies' },
});

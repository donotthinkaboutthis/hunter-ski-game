// Brighton, Utah: the head of Big Cottonwood Canyon, from Clayton Peak and Mount Millicent down to the lakes.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'brighton', name: 'Brighton', data: 'mountains/brighton/data/',
  lead: 'Ride the real bowls at the top of Big Cottonwood Canyon, off Great Western, Snake Creek, Crest and Milly. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Brighton, Utah, in your browser. Eight runs, the parks under Crest and Majestic and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2023. Not affiliated with Brighton Resort.', ground: 'Terrain: USGS 3DEP.',
  w: 4500, h: 3600, low: 2550, line: [3000, 3300], pines: 2700, woods: 'rockies',
  far: { x0: -37750, z0: -38200, size: 80000, n: 1600, step: 1 }, mid: { x0: -7990, z0: -8440, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Mary Back', d: 'easy', about: 'Under Majestic: the easy way round', path: ['Mary Back', 'Lost Maid', 'Lower Mary'], home: 'Down at Brighton Center' },
    { n: 'Sunshine', d: 'easy', about: 'Snake Creek: the long way down from the pass', path: ['Sunshine', 'Scout', 'Hawkeye Access'], home: 'Down at Brighton Center' },
    { n: 'Thor', d: 'intermediate', about: 'Great Western: 2 miles from the top', path: ['Western Trail', 'Clayton Peak Trail', 'Thor'], home: 'Down at Great Western' },
    { n: 'Pioneer', d: 'intermediate', about: 'Snake Creek: rollers through the aspens', path: ['Pioneer', 'Scout', 'Hawkeye Access'], home: 'Down at Brighton Center' },
    { n: 'Wrangler', d: 'advanced', about: 'Straight down under Great Western', path: ['Wrangler', 'Thor'], home: 'Down at Great Western' },
    { n: 'Elk Park Ridge', d: 'advanced', about: 'Along the ridge, then over its edge', path: ['Elk Park', 'Elk Park Ridge', 'Thor'], home: 'Down at Great Western' },
    { n: 'Lone Pine', d: 'expert', about: 'Millicent: steep, wild and full of snow', path: ['Lone Pine', 'Canyon'], home: 'Down at Milly' },
    { n: 'Top to bottom park', d: 'park', about: 'My-O-My, Candyland and the big line under Majestic', path: ['Thunder Road', 'My oh My', 'Candyland', 'Terrain Park#2', 'Terrain Park', 'Hawkeye Access'], home: 'Down at Brighton Center' },
  ],
  // Terrain parks where Brighton has them (skiutah.com and OpenStreetMap): My-O-My and Candyland off the Crest Express, the big line under Majestic and an easy one
  // on Pee Wee. What stands in them changes all winter, so the order and the sizes are a guess laid out by tools/hill/parks.py
  parks: [
    park('My oh My', [10, 152], [['box', 24, -5.5, 7], ['wide', 25, 5.5, 7], ['small', 54, 9.5], ['small', 84, -6.6], ['medium', 88, 8.6], ['flatdown', 132, -5.5, 10], ['rail', 133, 5.5, 10]], 18, 'My-O-My'),
    park('My oh My', [152, 258], [['small', 158, -7.6], ['medium', 162, 8.6], ['small', 206, -9.5], ['small', 210, 6.6], ['rainbow', 240, -5.5, 9], ['tube', 241, 5.5, 8]]),
    park('Candyland', [10, 153], [['box', 46, -5.5, 7], ['wide', 47, 5.5, 7], ['small', 76, 7.6], ['small', 110, 6.6]], 18),
    park('Candyland', [153, 250], [['small', 170, 9.5], ['medium', 200, -11.5], ['medium', 204, 11.5]]),
    park('Terrain Park', [20, 182], [['box', 34, -5.5, 7], ['wide', 35, 5.5, 7], ['large', 60, -9.6], ['large', 120, -14], ['large', 124, 13.6]], 28, 'Majestic Terrain Park', 'advanced'),
    park('Terrain Park', [182, 356], [['flatdown', 184, -5.5, 10], ['rail', 185, 5.5, 10], ['medium', 210, -11.5], ['medium', 214, 11.5], ['small', 258, -9.5], ['small', 262, 7.6], ['rainbow', 292, -5.5, 9], ['tube', 293, 5.5, 8], ['kink', 334, -5.5, 12], ['wide', 335, 5.5, 9]]),
    park('Terrain Park', [356, 493], [['medium', 364, 10.6], ['medium', 408, -7.6], ['large', 412, 10.6], ['tube', 472, -5.5, 9], ['box', 473, 5.5, 8]]),
    park('Terrain Park', [493, 662], [['medium', 502, 9.6], ['medium', 546, -11.5], ['small', 550, 7.6], ['rail', 590, -5.5, 11], ['flatdown', 591, 5.5, 11], ['small', 616, -6.6], ['medium', 620, 8.6]]),
    park('Terrain Park', [662, 741], [['large', 664, -14], ['medium', 668, 11.5], ['box', 724, -5.5, 7], ['wide', 725, 5.5, 7]]),
    park('Pee Wee', [10, 175], [['box', 24, -5.5, 7], ['wide', 25, 5.5, 7], ['small', 50, -9.5], ['small', 54, 9.5], ['flatdown', 114, -5.5, 10], ['rail', 115, 5.5, 10], ['rainbow', 156, -5.5, 9], ['tube', 157, 5.5, 8]], 18),
    park('Pee Wee', [347, 419], [['small', 354, -6.6], ['small', 358, 9.5], ['roller', 388, -8.6], ['roller', 392, 9.5]]),
  ],
  first: 'Thor',
  tints: { other: '#3d4a55', 'Crest Express': '#7a2b2b', 'Great Western Express': '#2f4a63', 'Milly Express': '#33573f', pad: '#c8641b' },
  town: { look: 'rockies' },
});

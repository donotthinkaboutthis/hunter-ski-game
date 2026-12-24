// Stratton, Vermont: the north side of the mountain, from the summit gondola down to the village and to the Sun Bowl.
import { hill, park, turns } from '../../src/hill.js';

export const M = hill({
  key: 'stratton', name: 'Stratton',
  lead: 'Ride the real mountain in southern Vermont, from the spruce on the summit down to the village and the Sun Bowl. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Stratton, Vermont, in your browser. Nine runs from the summit, the terrain parks under the American Express and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2021 and 2022. Not affiliated with Stratton Mountain Resort.', ground: 'Terrain: USGS 3DEP.',
  w: 3900, h: 3600, low: 470, line: [1120, 1400], woods: 'east',
  far: { x0: -38050, z0: -38200, size: 80000, n: 1600, step: 1 }, mid: { x0: -8290, z0: -8440, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Wanderer', d: 'easy', about: 'The long easy way from the summit to the village', path: ["Mike's Way", 'Upper West Meadow', 'Lower West Meadow', 'Lower Wanderer'], home: 'Down at the village' },
    { n: 'Middlebrook', d: 'easy', about: 'The quiet side of the Sun Bowl', path: ['Lower Middlebrook', 'Lower Kidderbrook'], home: 'Down at the Sun Bowl' },
    { n: 'Black Bear', d: 'intermediate', about: 'Off the back of the summit to the Ursa', path: ['Black Bear', 'Old Number 8'], home: 'Down at Ursa Express' },
    { n: 'Sunriser Supertrail', d: 'intermediate', about: 'Wide and fast down the Sun Bowl', path: ['Sunriser Supertrail'], home: 'Down at the Sun Bowl' },
    { n: 'Standard', d: 'advanced', about: 'Straight from the summit to the village', path: ['Upper Standard', 'Lower Standard'], home: 'Down at the village' },
    { n: 'Kidderbrook', d: 'advanced', about: 'The longest drop, around the edge of the mountain', path: ['Upper Kidderbrook', 'Lower Kidderbrook'], home: 'Down at the Sun Bowl' },
    { n: 'Spruce', d: 'expert', about: 'The steep line above the Snow Bowl', path: ['Upper Spruce', 'Lower Spruce'], home: 'Down at Snow Bowl Express' },
    { n: 'Grizzly Bear', d: 'expert', about: 'Bumps through the spruce, then wide open', path: ['Upper Grizzly Bear', 'Bear Bottom'], home: 'Down at Ursa Express' },
    { n: 'East Byrnes Side', d: 'park', about: 'The big jumps and rails above the village', path: ['Lower Standard', 'East Byrnes Side Park', 'Lower Wanderer'], home: 'Down at the village' },
  ],
  // Terrain parks where Stratton has them (stratton.com and OpenStreetMap): the big one on East Byrnes Side, Betwixt under the American Express, Tyrolienne for beginners
  // and the boardercross on Big Ben. What stands in them changes all winter, so the order and the sizes are a guess laid out by tools/hill/parks.py
  parks: [
    park('East Byrnes Side Park', [0, 171], [['box', 14, -5.5, 7], ['wide', 15, 5.5, 7], ['large', 40, -14], ['medium', 44, 11.5], ['flatdown', 108, -5.5, 10], ['rail', 109, 5.5, 10], ['rainbow', 150, -5.5, 9], ['tube', 151, 5.5, 8]], 8, 'East Byrnes Side'),
    park('East Byrnes Side Park', [171, 324], [['small', 180, 8.6], ['small', 210, -6.6], ['kink', 240, -5.5, 12], ['wide', 241, 5.5, 9], ['large', 266, -10.6], ['medium', 270, 8.6]]),
    park('East Byrnes Side Park', [324, 408], [['medium', 326, -7.6], ['large', 330, 8.6], ['tube', 390, -5.5, 9], ['box', 391, 5.5, 8]]),
    park('Betwixt', [0, 166], [['box', 14, -5.5, 7], ['wide', 15, 5.5, 7], ['flatdown', 56, -5.5, 10], ['rail', 57, 5.5, 10], ['medium', 82, -7.6], ['medium', 86, 9.6], ['rainbow', 138, -5.5, 9], ['tube', 139, 5.5, 8]], 8, 'Betwixt'),
    park('Betwixt', [166, 306], [['wide', 181, 5.5, 9], ['small', 206, -8.6], ['rail', 286, -5.5, 11], ['flatdown', 287, 5.5, 11]]),
    park('Betwixt', [306, 468], [['medium', 312, -8.6], ['large', 316, 14], ['small', 380, 9.5], ['box', 410, -5.5, 7], ['wide', 411, 5.5, 7], ['small', 436, -9.5]]),
    park('Betwixt', [468, 586], [['flatdown', 474, -5.5, 10], ['rail', 475, 5.5, 10], ['small', 500, -7.6], ['small', 504, 9.5], ['small', 534, -9.5], ['small', 538, 6.6], ['rainbow', 568, -5.5, 9], ['tube', 569, 5.5, 8]]),
    park('Tyrolienne Park', [0, 169], [['box', 14, -5.5, 7], ['wide', 15, 5.5, 7], ['rail', 57, 5.5, 10], ['small', 82, -9.5], ['small', 86, 9.5], ['roller', 116, -9.5], ['small', 120, 9.5], ['rainbow', 150, -5.5, 9], ['tube', 151, 5.5, 8]], 8, 'Tyrolienne'),
    park('Tyrolienne Park', [169, 212], [['small', 176, -8.6], ['small', 180, 9.5]]),
    park('Big Ben', [482, 648], [...turns(500, 4, 1), ['roller', 604], ['roller', 632, 0, .8]], 484, 'Boardercross'),
    park('Big Ben', [648, 830], [...turns(680, 4, -1), ['roller', 782], ['roller', 806, 0, .8]], 826, 'Finish'),
  ],
  first: 'Standard',
  tints: { other: '#3c4a44', 'Summit Gondola': '#8c2f2a', pad: '#1f5a3c' },
  town: { look: 'east' },
});

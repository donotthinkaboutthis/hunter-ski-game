// Whistler Blackcomb, British Columbia: both mountains, from the Peak and the Blackcomb Glacier down to the village and Creekside.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'whistler', name: 'Whistler Blackcomb',
  lead: 'Ride both real mountains, a mile of vertical from the glacier to the village. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Whistler Blackcomb in your browser. Peak to Creek, the Dave Murray Downhill, 7th Heaven, a terrain park and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2022. Not affiliated with Whistler Blackcomb.', ground: 'Terrain: Natural Resources Canada.',
  w: 9600, h: 9400, cell: 4, low: 600, line: [1560, 1880], pines: 0, tall: .65, woods: 'coast',
  far: { x0: -35200, z0: -35300, size: 80000, n: 1600, step: 1 }, mid: { x0: -5440, z0: -5540, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Olympic', d: 'easy', about: 'Whistler: the long green to the village', path: ['Upper Olympic', 'Lower Olympic'], home: 'Down at Whistler Village' },
    { n: 'Burnt Stew Trail', d: 'easy', about: 'Out behind Harmony, all views', path: ['Burnt Stew Trail'], home: 'Down at Harmony Express' },
    { n: 'Peak to Creek', d: 'intermediate', about: '5,000 feet from the Peak to Creekside', path: ['Upper Peak to Creek', 'Lower Peak to Creek'], home: 'Down at Creekside' },
    { n: 'Cruiser', d: 'intermediate', about: 'Blackcomb: fast corduroy to the base', path: ['Cruiser', 'Lower Cruiser', 'Merlin'], home: 'Down at the Blackcomb base' },
    { n: 'Cloud Nine', d: 'intermediate', about: '7th Heaven, the sunny side of Blackcomb', path: ['Cloud Nine'], home: 'Down at 7th Heaven Express' },
    { n: 'Dave Murray Downhill', d: 'advanced', about: 'The Olympic men\u2019s downhill of 2010', path: ['Upper Dave Murray Downhill', 'Lower Dave Murray Downhill'], home: 'Down at Creekside' },
    { n: 'Blackcomb Glacier', d: 'advanced', about: 'Over the lip into the glacier bowl, 4 miles', path: ['Blackcomb Glacier', 'Glacier Road', 'Glacier Road#2'], home: 'Down at Excelerator' },
    { n: 'Saudan Couloir', d: 'expert', about: 'Blackcomb\u2019s famous chute, steep between the rocks', path: ['Saudan Couloir', 'Jersey Cream'], home: 'Down at Glacier Express' },
    { n: 'Blackcomb Terrain Park', d: 'park', about: 'Big jumps and rails under Catskinner', path: ['Blackcomb Terrain Park'], home: 'Down at Catskinner' },
  ],
  // The park lies where the map has it. What stands in it is a guess, laid out by tools/hill/parks.py
  parks: [
    park('Blackcomb Terrain Park', [30, 188], [['box', 44, -5.5, 7], ['wide', 45, 5.5, 7], ['large', 70, -14], ['medium', 74, 9.6], ['large', 130, -13.6], ['medium', 134, 7.6]], 38, 'Blackcomb Terrain Park'),
    park('Blackcomb Terrain Park', [188, 350], [['flatdown', 190, -5.5, 10], ['rail', 191, 5.5, 10], ['huge', 216, -17], ['huge', 220, 11.6], ['large', 292, -14]]),
    park('Blackcomb Terrain Park', [350, 506], [['rainbow', 352, -5.5, 9], ['tube', 353, 5.5, 8], ['medium', 378, -8.6], ['small', 382, 9.5], ['medium', 422, -8.6], ['large', 426, 14], ['kink', 486, -5.5, 12], ['wide', 487, 5.5, 9]]),
    park('Blackcomb Terrain Park', [506, 667], [['large', 512, -9.6], ['large', 516, 14], ['huge', 576, -10.6], ['large', 580, 14], ['tube', 648, -5.5, 9], ['box', 649, 5.5, 8]]),
    park('Blackcomb Terrain Park', [667, 802], [['large', 674, -14], ['medium', 678, 11.5], ['medium', 734, -11.5], ['medium', 738, 11.5], ['rail', 782, -5.5, 11], ['flatdown', 783, 5.5, 11]]),
    park('Blackcomb Terrain Park', [802, 934], [['large', 808, -14], ['large', 812, 14], ['large', 872, -14], ['medium', 876, 11.5]]),
  ],
  first: 'Peak to Creek',
  tints: { other: '#454c50', pad: '#1d4b7a' },
  town: { look: 'coast' },
});

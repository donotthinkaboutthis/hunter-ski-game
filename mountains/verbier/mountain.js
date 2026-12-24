// Verbier 4 Vallées, Switzerland: Savoleyres, Les Attelas, La Chaux, Mont-Fort, Tortin, Siviez and the Plan du Fou.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'verbier', name: 'Verbier 4 Vallées',
  lead: 'Ride the real 4 Vallées, from Mont-Fort at 3,300 metres down to Tortin, Siviez and Verbier. Every piste, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Verbier 4 Vallées in your browser. Mont-Fort, Chassoure to Tortin, the FIS piste, a snowpark and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2021. Not affiliated with Verbier 4 Vallées.', ground: 'Terrain: swisstopo, Mapterhorn.',
  w: 11200, h: 12800, cell: 5, low: 440, line: [1980, 2230], pines: 0, step: .05, woods: 'alps', signs: 'europe',
  far: { x0: -34400, z0: -33600, size: 80000, n: 1600, step: 1 }, mid: { x0: -4640, z0: -3840, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Lac des Vaux', d: 'easy', about: 'Wide and sunny, down to the lake', path: ['Lac des Vaux'], home: 'Down at Lac des Vaux' },
    { n: 'La Chaux', d: 'easy', about: 'Gentle corduroy beside the snowpark', path: ['La Chaux'], home: 'Down at La Chaux' },
    { n: 'Attelas', d: 'intermediate', about: 'A mile of red from Les Attelas', path: ['Attelas'], home: 'Down at the Attelas chairlift' },
    { n: 'Plan du Fou', d: 'intermediate', about: 'Over the back to Siviez', path: ['Plan du Fou - Siviez', 'Plan du Fou - Siviez#2', 'Tortin - Siviez'], home: 'Down at Siviez' },
    { n: 'Gentianes', d: 'intermediate', about: 'From the glacier to La Chaux, two miles', path: ['Gentianes', 'Gentianes#2'], home: 'Down at La Chaux' },
    { n: 'Mont-Fort', d: 'advanced', about: 'From 3,300 metres to Tortin, 4,000 feet down', path: ['Mont-Fort', 'Gentianes - Tortin'], home: 'Down at Tortin' },
    { n: 'FIS', d: 'advanced', about: 'The black race piste above Verbier', path: ['FIS'], home: 'Down at Mayentzet' },
    { n: 'Chassoure to Tortin', d: 'expert', about: 'The famous mogul wall', path: ['Chassoure - Tortin#3', 'Chassoure - Tortin'], home: 'Down at Tortin' },
    { n: 'Snowpark', d: 'park', about: 'Kickers and rails at La Chaux', path: ['Snowpark', 'La Chaux'], home: 'Down at La Chaux' },
  ],
  // The snowpark lies where the map has it. What stands in it is a guess, laid out by tools/hill/parks.py
  parks: [
    park('Snowpark', [20, 177], [['box', 34, -5.5, 7], ['wide', 35, 5.5, 7], ['flatdown', 76, -5.5, 10], ['rail', 77, 5.5, 10], ['large', 102, -14], ['large', 106, 14]], 28, 'Snowpark'),
    park('Snowpark', [177, 342], [['medium', 192, 11.5], ['rainbow', 236, -5.5, 9], ['tube', 237, 5.5, 8], ['medium', 262, -11.5], ['medium', 266, 11.5], ['small', 310, -9.5], ['small', 314, 9.5]]),
    park('Snowpark', [342, 492], [['kink', 344, -5.5, 12], ['wide', 345, 5.5, 9], ['medium', 370, -11.5], ['small', 374, 9.5], ['medium', 450, -11.5], ['small', 454, 9.5]]),
    park('Snowpark', [492, 600], [['medium', 494, -11.5], ['medium', 498, 11.5], ['tube', 542, -5.5, 9], ['box', 543, 5.5, 8], ['small', 568, -9.5], ['small', 572, 9.5]]),
  ],
  first: 'Mont-Fort',
  tints: { other: '#3f4a55', pad: '#1f4a78' },
  town: { look: 'alps' },
});

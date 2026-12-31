// Niseko United, Hokkaido: Annupuri, Niseko Village, Grand Hirafu and Hanazono, the four sides of one mountain, with Mount Yotei across the valley.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'niseko', name: 'Niseko',
  lead: 'Ride all four areas of the real Niseko United, from the peak of Annupuri through the birches, with Mount Yotei across the valley. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Niseko, Japan, in your browser. Grand Hirafu, Hanazono, Niseko Village and Annupuri, birch glades, a terrain park and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2023. Not affiliated with Niseko United or its resorts.', ground: 'Terrain: Geospatial Information Authority of Japan, Mapterhorn.',
  w: 5700, h: 6000, low: 150, line: [950, 1250], woods: 'birch', lakes: true, signs: 'japan',
  far: { x0: -37150, z0: -37000, size: 80000, n: 1600, step: 1 }, mid: { x0: -3390, z0: -5240, r: 10, n: 2048, step: .45 },
  runs: [
    { n: 'Holiday', d: 'easy', about: 'Two miles of easy cruising, Mount Yotei ahead', path: ['Holiday', 'Boyo'], home: 'Down at Grand Hirafu' },
    { n: 'Silver Dream', d: 'easy', about: 'Through the birches to Hanazono', path: ['Mango Salad', 'Silver Dream'], home: 'Down at Hanazono 308' },
    { n: 'Panorama', d: 'intermediate', about: 'The quiet Annupuri side, top to bottom', path: ['Panorama', 'S-ji', 'Family#2', 'Junior'], home: 'Down at Annupuri' },
    { n: 'Youtei Sunset', d: 'intermediate', about: 'Over the ridge and down to Hanazono', path: ['Youtei Sunset', 'Silver Dream#2', 'Mango Salad', 'Silver Dream'], home: 'Down at Hanazono 308' },
    { n: 'Wonderland', d: 'intermediate', about: 'High on Annupuri to Niseko Village', path: ['Wonderland', 'Dabesa', 'Namara', 'Cruiser'], home: 'Down at Niseko Village' },
    { n: 'Super Course', d: 'advanced', about: 'From the King lift all the way to Hirafu', path: ['Large', 'Large#2', 'Center', 'Super', 'Super#2'], home: 'Down at Grand Hirafu' },
    { n: 'Strawberry Fields', d: 'expert', about: 'Deep powder between the birches', path: ['Strawberry Fields'], home: 'Down in the trees above Hanazono' },
    { n: 'Annupuri Peak', d: 'expert', about: 'Through the gate, from the very top', path: [[[1436, 2308], [1461, 2350], [1487, 2395], [1512, 2439], [1562, 2528], [1613, 2617], [1663, 2705], [1700, 2770]], 'Large', 'Large#2', 'Center', 'Kokutai#2', 'Furiko', 'Onsenzawa', [[4136, 3407], [4250, 3400], [4380, 3366]], 'Kogen#2'], home: 'Down at the King Gondola' },
    { n: 'Hanazono Park', d: 'park', about: 'Big jumps and rails above Hanazono', path: ['Hanazono Park'], home: 'Down at Hanazono' },
  ],
  // The park stands on the trail that is mapped as Hanazono Park. What stands in it is a guess, laid out by tools/hill/parks.py
  parks: [
    park('Hanazono Park', [20, 182], [['box', 34, -5.5, 7], ['wide', 35, 5.5, 7], ['large', 60, -14], ['medium', 64, 11.5], ['large', 120, -8.6], ['large', 124, 14]], 28, 'Hanazono Park'),
    park('Hanazono Park', [182, 306], [['flatdown', 184, -5.5, 10], ['rail', 185, 5.5, 10], ['huge', 210, -10.6], ['huge', 214, 17]]),
    park('Hanazono Park', [306, 421], [['huge', 330, -9.6], ['large', 334, 14], ['rainbow', 402, -5.5, 9], ['tube', 403, 5.5, 8]]),
    park('Hanazono Park', [421, 620], [['large', 428, -8.6], ['medium', 432, 11.5], ['small', 488, -9.5], ['small', 492, 9.5], ['kink', 522, -5.5, 12], ['wide', 523, 5.5, 9], ['medium', 548, -10.6], ['medium', 552, 11.5]]),
    park('Hanazono Park', [620, 666], [['tube', 648, -5.5, 9], ['box', 649, 5.5, 8]]),
  ],
  first: 'Holiday',
  tints: { other: '#4a4f55', pad: '#1f3f7a' },
  town: { look: 'japan', marks: [[/Hilton Niseko Village tower/, { low: '#cbc3b4', high: '#cbc3b4', trim: '#e6e0d4', wood: '#6a5644', roof: '#55585c' }]] },
});

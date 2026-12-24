// Zermatt, Switzerland: the Gornergrat, Rothorn, Stockhorn, Schwarzsee and the glaciers under the Klein Matterhorn, with a piece of Cervinia.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'zermatt', name: 'Zermatt',
  lead: 'Ride the real Zermatt with the Matterhorn in view, from the glaciers at 3,800 metres down to the village. Every piste, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Zermatt in your browser. The Gornergrat, the glaciers under the Klein Matterhorn, black runs to Furi, a snowpark and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2021. Not affiliated with Zermatt Bergbahnen.', ground: 'Terrain: swisstopo, Regione Autonoma Valle d\u2019Aosta, Mapterhorn.',
  w: 10600, h: 13400, cell: 5, low: 2000, mist: 1500, line: [2080, 2380], pines: 0, step: .05, woods: 'alps', signs: 'europe',
  far: { x0: -34700, z0: -33300, size: 80000, n: 1600, step: 1 }, mid: { x0: -4940, z0: -3540, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Gornergrat', d: 'easy', about: 'The Matterhorn ahead of you all the way', path: ['Gornergrat#2', 'Gornergrat'], home: 'Down at Riffelberg' },
    { n: 'Standard', d: 'easy', about: 'Blauherd to Sunnegga, on the sunny side', path: ['Standard'], home: 'Down at Sunnegga' },
    { n: 'Matterhorn', d: 'intermediate', about: 'Three miles along the foot of the mountain', path: ['Matterhorn'], home: 'Down at Furgg' },
    { n: 'Matterhorn Glacier Paradise', d: 'intermediate', about: 'Four miles of glacier from 12,500 feet', path: ['Matterhorn Glacier Paradise', 'Plateau Rosa', 'Fiererpiste', 'Gandegg', 'Theodulgletscher#3'], home: 'Down at Trockener Steg' },
    { n: 'Kumme', d: 'intermediate', about: 'Long and quiet, behind the Rothorn', path: ['Kumme'], home: 'Down at the Kumme gondola' },
    { n: 'National', d: 'advanced', about: 'Black off Blauherd, then on to the village', path: ['Obere National', 'Untere National'], home: 'Down in Zermatt' },
    { n: 'Furgg to Furi', d: 'advanced', about: 'The black way home through the gorge', path: ['Furgg - Furi'], home: 'Down at Furi' },
    { n: 'Triftji', d: 'expert', about: 'Moguls off the Stockhorn, never groomed', path: ['Triftji', 'Grieschumme'], home: 'Down at Gant' },
    { n: 'Snowpark Zermatt', d: 'park', about: 'Big kickers beside the Furggsattel chair', path: ['Snowpark Zermatt', 'Theodulgletscher#3'], home: 'Down at Trockener Steg' },
  ],
  // The snowpark lies where the map has it. What stands in it is a guess, laid out by tools/hill/parks.py
  parks: [
    park('Snowpark Zermatt', [10, 190], [['box', 24, -5.5, 7], ['wide', 25, 5.5, 7], ['small', 50, -6.6], ['medium', 54, 11.5], ['medium', 98, -11.5], ['large', 102, 14], ['flatdown', 162, -4.5, 10]], 18, 'Snowpark Zermatt'),
    park('Snowpark Zermatt', [190, 358], [['tube', 205, 3.5, 8], ['medium', 230, -11.5], ['small', 234, 9.5], ['small', 274, -9.5], ['large', 278, 13.6], ['kink', 338, -5.5, 12], ['wide', 339, 5.5, 9]]),
    park('Snowpark Zermatt', [358, 495], [['large', 364, -14], ['large', 368, 14], ['medium', 428, -11.5], ['medium', 432, 11.5], ['tube', 476, -5.5, 9], ['box', 477, 5.5, 8]]),
    park('Snowpark Zermatt', [495, 670], [['medium', 502, -11.5], ['medium', 506, 11.5], ['medium', 550, -11.5], ['medium', 554, 11.5], ['rail', 598, -5.5, 11], ['flatdown', 599, 5.5, 11], ['medium', 624, -11.5], ['medium', 628, 11.5]]),
  ],
  first: 'Gornergrat',
  tints: { other: '#3f4a55', pad: '#8c1f22' },
  town: { look: 'alps' },
});

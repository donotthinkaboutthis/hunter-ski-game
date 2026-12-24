// The Sellaronda, Italy: the four passes round the Sella massif in the Dolomites, with Selva, Colfosco, Corvara, Arabba, the Belvedere and the whole Saslong.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'sellaronda', name: 'Sellaronda',
  lead: 'Ride the real Sellaronda, over the four passes round the Sella massif in the Dolomites. Every piste, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Sellaronda in your browser. The four passes of the Dolomites, the Saslong World Cup downhill, a snowpark and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2021. Not affiliated with Dolomiti Superski.', ground: 'Terrain: Provinz Bozen, Provincia di Trento, INGV Tinitaly, Mapterhorn.',
  w: 13000, h: 10600, cell: 5, low: 1360, line: [1980, 2230], pines: 0, woods: 'alps', signs: 'europe',
  far: { x0: -33500, z0: -34700, size: 80000, n: 1600, step: 1 }, mid: { x0: -3740, z0: -4940, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Pordoi to Arabba', d: 'easy', about: 'Three miles of blue from the pass', path: ['Maria', 'Arabba', 'Pordoi'], home: 'Down in Arabba' },
    { n: 'Sella to Plan de Gralba', d: 'easy', about: 'Under the walls of the Sassolungo', path: ['Sas Betit', 'Schiappen-Sella'], home: 'Down at Plan de Gralba' },
    { n: 'Dantercëpies', d: 'intermediate', about: 'From the top of the gondola to Selva', path: ['Dantercëpies', 'Dantercepies - Risaccia', 'Dantercëpies - Sëlva'], home: 'Down in Selva' },
    { n: 'Gardena to Colfosco', d: 'intermediate', about: 'Over Passo Gardena, two and a half miles', path: ['Frea', 'Gardena', 'Frara', 'Frara Sodlisia'], home: 'Down at Colfosco' },
    { n: 'Boè', d: 'intermediate', about: 'The long red to Corvara', path: ['Boè#2', 'Boè'], home: 'Down in Corvara' },
    { n: 'Rodella to Canazei', d: 'intermediate', about: 'Nearly 3,000 feet down to the valley', path: ['Rodella', '3-Tre', 'Mortic', 'Canazei'], home: 'Down at Canazei' },
    { n: 'Saslong', d: 'advanced', about: 'The World Cup downhill of Val Gardena', path: ['Saslong'], home: 'Down at Santa Cristina' },
    { n: 'Fodoma', d: 'advanced', about: 'The black face of Porta Vescovo', path: ['Salere', 'Fodoma', 'Pordoi'], home: 'Down in Arabba' },
    { n: 'Snowpark Piz Sella', d: 'park', about: 'Kickers and rails under Piz Sella', path: ['Snowpark Piz Sella'], home: 'Down at the Comici chairlift' },
  ],
  // The snowpark lies where the map has it. What stands in it is a guess, laid out by tools/hill/parks.py
  parks: [
    park('Snowpark Piz Sella', [10, 148], [['box', 24, -5.5, 7], ['wide', 25, 5.5, 7], ['small', 50, -9.5], ['small', 54, 9.5], ['medium', 84, -11.5], ['flatdown', 128, -5.5, 10], ['rail', 129, 5.5, 10]], 18, 'Snowpark Piz Sella'),
    park('Snowpark Piz Sella', [148, 320], [['medium', 154, -8.6], ['large', 158, 14], ['small', 218, -9.5], ['small', 222, 9.5], ['rainbow', 252, -5.5, 9], ['tube', 253, 5.5, 8], ['medium', 278, -11.5], ['small', 282, 9.5]]),
    park('Snowpark Piz Sella', [320, 492], [['small', 322, -6.6], ['medium', 326, 11.5], ['kink', 370, -5.5, 12], ['wide', 371, 5.5, 9], ['large', 396, -14], ['large', 400, 14], ['small', 464, 9.5]]),
    park('Snowpark Piz Sella', [492, 618], [['tube', 494, -5.5, 9], ['box', 495, 5.5, 8], ['small', 520, -7.6], ['medium', 550, -9.6], ['medium', 554, 11.5], ['rail', 598, -5.5, 11], ['flatdown', 599, 5.5, 11]]),
    park('Snowpark Piz Sella', [618, 720], [['large', 624, -14], ['large', 628, 12.6], ['small', 688, -9.5]]),
  ],
  first: 'Saslong',
  tints: { other: '#454c50', pad: '#1d4b7a' },
  town: { look: 'ladin' },
});

// Ski Portillo, Chile: Condor, Garganta and the Lake Run, Roca Jack, Cara Cara and Juncalillo, and the Super C couloir above them all.
import { hill, park } from '../../src/hill.js';
import { PLASTER } from '../../src/town.js';

export const M = hill({
  key: 'portillo', name: 'Portillo',
  lead: 'Ride the real Portillo in the Andes, from the Super C couloir and the slingshot lifts to the yellow hotel by the lake. Every piste and lift comes from map data.',
  about: 'Ski or snowboard the real Portillo, Chile, in your browser. The Super C couloir, Roca Jack, the Lake Run, slingshot lifts and tricks, built from map and satellite data.',
  credit: 'Contains modified Copernicus Sentinel data 2025. Not affiliated with Ski Portillo.', ground: 'Terrain: Copernicus DEM, Mapterhorn.',
  w: 4500, h: 4500, cell: 3, low: 2420, line: [1500, 1600], pines: 0, step: .05, woods: 'bare', lakes: true,
  far: { x0: -37750, z0: -37750, size: 80000, n: 1600, step: 1 }, mid: { x0: -7990, z0: -7990, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Bajada del Tren', d: 'easy', about: 'Gentle, along the old railway to the hotel', path: ['Bajada Del Tren'], home: 'Down at the hotel' },
    { n: 'Las Lomas', d: 'intermediate', about: 'Off the Plateau and down to the hotel', path: ['Plateau', 'Las Lomas'], home: 'Down at the hotel' },
    { n: 'Juncalillo', d: 'advanced', about: 'A mile of corduroy down to the hairpins of the road', path: ['Juncalillo'], home: 'Down at the Juncalillo chairlift' },
    { n: 'Garganta', d: 'advanced', about: 'Off the Condor slingshot and down the throat', path: ['Condor', 'Garganta', 'Las Lomas'], home: 'Down at the hotel' },
    { n: 'Cara Cara', d: 'advanced', about: 'Steep off its slingshot, then on to the hairpins', path: ['Cara Cara', 'Juncalillo'], home: 'Down at the Juncalillo chairlift' },
    { n: 'Lake Run', d: 'expert', about: 'From the Condor straight down to the Laguna del Inca', path: ['Lake Run'], home: 'Down at the lake' },
    { n: 'Roca Jack', d: 'expert', about: 'The face the slingshots were made for', path: ['Roca Jack', 'Juncalillo'], home: 'Down at the Juncalillo chairlift' },
    { n: 'Super C', d: 'expert', about: 'The couloir you have to hike to, 4,500 feet down', path: ['Super C', 'Juncalillo'], home: 'Down at the Juncalillo chairlift' },
    { n: 'El Puma Park', d: 'park', about: 'Jumps and rails put here for the game', path: ['El Puma'], home: 'Down at the hotel' },
  ],
  // Portillo has no terrain park. This small one is made up, on the run beside the El Puma lift, laid out by tools/hill/parks.py
  parks: [
    park('El Puma', [20, 172], [['box', 34, -5.5, 7], ['wide', 35, 5.5, 7], ['medium', 60, -11.5], ['small', 64, 9.5], ['medium', 104, -11.5], ['medium', 108, 11.5], ['flatdown', 152, -5.5, 10], ['rail', 153, 5.5, 10]], 28, 'El Puma Park'),
    park('El Puma', [172, 318], [['large', 178, -14], ['large', 182, 14], ['rainbow', 250, -5.5, 9], ['tube', 251, 5.5, 8], ['medium', 276, -11.5], ['small', 280, 9.5]]),
  ],
  first: 'Garganta',
  // the sun goes round the other way down here, by the north. A clear day in the middle of August
  sky: { sunrise: [68, 9], midday: [15, 41], afternoon: [322, 30], sunset: [292, 9], night: [20, 48] },
  tints: { other: '#4d555c', pad: '#1f4f8a' },
  town: { marks: [[/Hotel Portillo/, { low: '#e0ad35', high: '#e0ad35', trim: '#2f5d8a', wood: '#2f5d8a', stone: '#a89a80', roof: '#6d6861', boards: PLASTER, foot: .5, bay: 3.4, plan: 'w', endPlan: 'w', truss: false, ov: .3, end: .3 }]] },
});

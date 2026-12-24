// Big Sky, Montana: Lone Peak on every side, Andesite, and the Moonlight and Madison slopes to the north.
import { hill, park } from '../../src/hill.js';

export const M = hill({
  key: 'bigsky', name: 'Big Sky',
  lead: 'Ride the real Lone Peak, from the top of the tram at 11,000 feet to Mountain Village. Every trail, lift and tree comes from survey data.',
  about: 'Ski or snowboard the real Big Sky, Montana, in your browser. The Big Couloir, Liberty Bowl, miles of blue, a terrain park and tricks, built from survey data.',
  credit: 'Contains modified Copernicus Sentinel data 2023. Not affiliated with Big Sky Resort.', ground: 'Terrain: USGS 3DEP.',
  w: 8400, h: 7200, low: 2020, line: [2720, 3020], pines: 2550, woods: 'rockies',
  far: { x0: -35800, z0: -36400, size: 80000, n: 1600, step: 1 }, mid: { x0: -6040, z0: -6640, r: 10, n: 2048, step: .3 },
  runs: [
    { n: 'Mr. K', d: 'easy', about: 'The classic green to Mountain Village', path: ['Mr. K'], home: 'Down at Mountain Village' },
    { n: 'Pacifier', d: 'easy', about: 'Round the back of Andesite', path: ['Pacifier'], home: 'Down at Mountain Village' },
    { n: 'Crazy Horse', d: 'intermediate', about: 'From under the peak, two miles to the village', path: ['Morningstar', 'Crazy Horse'], home: 'Down at Mountain Village' },
    { n: 'Big Horn', d: 'intermediate', about: 'Andesite: long, fast and quiet', path: ['Big Horn'], home: 'Down at Thunder Wolf' },
    { n: 'Horseshoe', d: 'intermediate', about: 'The Moonlight side, two and a half miles', path: ['Horseshoe'], home: 'Down at Madison' },
    { n: 'Liberty Bowl', d: 'advanced', about: 'From the tram down the south face, then home', path: ['Liberty Bowl', 'Screaming Left', 'Skittles Road'], home: 'Down at Mountain Village' },
    { n: 'Broken Heart', d: 'advanced', about: 'Off Lone Tree, steep through the pines', path: ['Broken Heart', 'Meriwether'], home: 'Down at Madison' },
    { n: 'Big Couloir', d: 'expert', about: '1,200 feet straight down Lone Peak', path: ['Big Couloir', 'Morningstar', 'Crazy Horse'], home: 'Down at Mountain Village' },
    { n: 'Swifty Park', d: 'park', about: 'The big park beside Swift Current', path: ['Swifty Park', 'Huntley Hollow'], home: 'Down at Mountain Village' },
  ],
  // Swifty Park lies where the map has it. What stands in it is a guess, laid out by tools/hill/parks.py
  parks: [
    park('Swifty Park', [20, 148], [['large', 70, -9.6], ['box', 130, -5.5, 7], ['wide', 131, 5.5, 7]], 28, 'Swifty Park'),
    park('Swifty Park', [148, 264], [['medium', 156, -11.5], ['small', 160, 9.5], ['medium', 200, -8.6], ['small', 204, 9.5], ['flatdown', 244, -5.5, 10], ['rail', 245, 5.5, 10]]),
    park('Swifty Park', [264, 440], [['large', 270, -8.6], ['large', 274, 14], ['small', 334, -7.6], ['small', 338, 9.5], ['rainbow', 368, -5.5, 9], ['tube', 369, 5.5, 8], ['medium', 394, -7.6], ['medium', 398, 11.5]]),
    park('Swifty Park', [440, 613], [['medium', 442, -9.6], ['medium', 446, 11.5], ['kink', 490, -5.5, 12], ['wide', 491, 5.5, 9], ['small', 516, -7.6], ['medium', 546, -11.5], ['medium', 550, 11.5], ['tube', 594, -5.5, 9], ['box', 595, 5.5, 8]]),
    park('Swifty Park', [613, 719], [['small', 620, -7.6], ['medium', 650, -7.6], ['medium', 654, 11.5], ['rail', 698, -5.5, 11], ['flatdown', 699, 5.5, 11]]),
  ],
  first: 'Broken Heart',
  tints: { other: '#3f4a55', pad: '#1f4a78' },
  town: { look: 'rockies' },
});

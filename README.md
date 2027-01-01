# Ski and Snowboard on real mountains

A downhill game in the browser on sixteen real ski areas, built from survey data. No install and no build step. It runs at
[pow.mx-k.com/explore](https://pow.mx-k.com/explore/).

| Mountain | `?m=` | Survey of the ground | Runs | Longest drop |
| --- | --- | --- | --- | --- |
| Hunter Mountain, New York | `hunter` | 1 m laser | 6 | 1,470 ft |
| Stratton, Vermont | `stratton` | 1 m laser | 9 | 1,880 ft |
| Breckenridge, Colorado | `breckenridge` | 1 m laser | 8 | 2,880 ft |
| Brighton, Utah | `brighton` | 1 m laser | 8 | 1,690 ft |
| Snowbird, Utah | `snowbird` | 1 m laser | 9 | 2,820 ft |
| Deer Valley, Utah | `deervalley` | 1 m laser | 9 | 2,740 ft |
| Jackson Hole, Wyoming | `jacksonhole` | 1 m laser | 8 | 4,010 ft |
| Big Sky, Montana | `bigsky` | 1 m laser | 9 | 3,430 ft |
| Heavenly, California and Nevada | `heavenly` | 1 m laser | 9 | 1,970 ft |
| Palisades Tahoe, California | `palisades` | 1 m laser | 9 | 1,790 ft |
| Whistler Blackcomb, British Columbia | `whistler` | 1 m laser in the valley, 30 m above it | 9 | 4,970 ft |
| Lake Louise, Alberta | `lakelouise` | 30 m | 9 | 2,800 ft |
| Verbier, Switzerland | `verbier` | half a metre, laser | 9 | 4,080 ft |
| Zermatt, Switzerland, and Cervinia | `zermatt` | half a metre, laser, 2 m on the Italian side | 9 | 3,240 ft |
| Sellaronda, Italy | `sellaronda` | 2.5 m in South Tyrol, 5 m in Trentino, 10 m round Arabba | 9 | 2,970 ft |
| Niseko, Japan | `niseko` | 1 m laser | 9 | 3,180 ft |
| Portillo, Chile | `portillo` | 30 m, from satellites | 9 | 4,480 ft |

Moguls: no two are alike, from 0.2 to 1 m high, and every mogul trail keeps a smooth part: a lane down one side and a few stretches without any (`mogulShape` and `smoothWay` in `src/world.js`).

## Play it locally

Any static file server works:

    python3 -m http.server 8000

Then open http://localhost:8000 for Hunter Mountain, or for example http://localhost:8000/?m=portillo for another one: the table has the names. It needs
WebGL 2 and hardware acceleration.

| Action | Keyboard and mouse | Xbox controller |
| --- | --- | --- |
| Turn, and spin in the air after a jump | Left / Right (or A / D) | Left stick or D-pad |
| Tuck | Up (or W) | RT, or left stick forward |
| Brake | Down (or S) | LT |
| Jump: hold to crouch, release to jump | Space | A |
| Grab: hold in the air, a direction picks the grab | Space and an arrow | A and the right stick |
| Style in the air: daffy, spread eagle, tail poke | V and an arrow | B and the right stick |
| Butter: press on the nose or tail and turn | V | B |
| Rocket for flat stretches | Hold Shift | Hold LB or RB |
| Backflip / frontflip | Z / X | Left stick back / forward in the air |
| Jump-kick | E or K | X |
| Paintball gun out or away | G | D-pad up |
| Aim and fire | Mouse and click, or F | Right stick, RT. While the gun is out, tuck with the left stick |
| Close, far or goggle view | C | Y |
| Look behind | Hold B | Hold the right stick in, or D-pad down |
| Ride back up and restart | R | Hold View |
| Pause, with options, help and tips | Esc | Menu |
| Sound on or off | M | |
| Frame rate readout | N | |

Skis or snowboard, time of day, weather, coins, paintball and sound are set on the title page or on the pause page. In the menus the arrows or
the D-pad pick, A starts, B goes back. Touch works too.

Now and then an animal comes out of the trees: a moose that charges with its antlers, a bear that mauls, a porcupine that shoots quills.
Sasquatch lives in the woods and has to be fought off, the paintball gun comes out by itself when he does. Everybody can be shot and kicked.
`tools/beasts.py` builds their bodies (Blender's `bpy` and scikit-image), `src/beast.js` draws and moves them, `src/wild.js` decides what they do.

## Put it on pow.mx-k.com

    python3 tools/site.py ../powder-per-dollar/public

This writes the shared code and the data of every mountain to `public/explore/game/`, one small page for each mountain to `public/explore/<name>/`, the cards of
the page with all of them, and `games.js`, from which the detail pages take their link to the game. With names behind the folder only those mountains are
copied again. `tools/site.json` says which mountains are out, where their pages live and which detail pages belong to them. The two pictures of a card,
`public/img/play-<name>.webp` and `-s.webp`, are made by hand. Pushing the site's `main` branch deploys it.

## What is real

Hunter Mountain:

- Terrain: 1 m USGS 3DEP lidar survey, smoothed to a 2 m grid
- Trees: 213,438 on the ski area. About 150,000 stand under a crown top the laser saw, the rest fill crowns it saw between them so that the woods end where they
  really end. Conifer or hardwood is read from a winter satellite image in 10 m squares, so single trees can be wrong. More trees around it from satellite tree cover
- Trail edges and widths: open snow in the lidar survey of 2018, reached from the trail lines of the map (`tools/edges.py`). Runs cut or widened since then may differ
- Trails, lifts and buildings: OpenStreetMap data through Overture Maps
- Mountains out to 10 km: 10 m USGS 3DEP heights, with conifers, bare hardwoods and open snow told apart in a Sentinel-2 image from February 2026
- Buildings: footprints from the map, heights and roofs from lidar, facades modelled by hand after photos
- Terrain parks: Park Avenue and Park Ave West stand where [the mountain runs them](https://www.huntermtn.com/activities/empire-terrain-parks)

Breckenridge:

- Terrain: 1 m USGS 3DEP lidar survey on a 3 m grid, 6.6 by 6.1 km, from the town at 9,400 ft to the ridge at 13,200 ft
- Trees: 752,839, those seen by the laser and a filled edge of the woods, told apart as spruce, lodgepole pine and aspen by height, slope and the satellite image
- 192 named trails, 35 lifts and carpets, 2,547 buildings: OpenStreetMap data through Overture Maps. Trail lines are moved to the middle of their open snow
- Buildings: 809 houses near the slopes are put together from roof shapes measured by lidar. The main lodges are modelled by hand after photos
- Mountains out to 40 km: USGS 3DEP heights, with woods, rock and snow from a Sentinel-2 image of February 2023
- Terrain parks where the resort has had them since the winter of 2023 ([news](https://unofficialnetworks.com/2023/10/27/breckenridge-terrain-parks-2023/),
  [trail map 2025-26](https://www.breckenridge.com/-/aemasset/sitecore/breckenridge/maps/winter-2025-2026/20250926_BR_winter-trail_map_001.pdf)): the large one on
  Freeway, a medium one on the lower half of American, a small one on El Dorado, and a banked slalom with twelve gates on Park Lane. Which stretch of American it is, is a guess

The other fifteen are built by the tools in `tools/hill/`:

- Terrain: the best open survey there is, see the table. Heights 3 to 5 m apart, and the mountains round them out to 40 km
- Trails, lifts, roads and buildings: OpenStreetMap data through Overture Maps. The names are the ones on that map, at Zermatt after the resort's own trail map
- Trees: seen by the laser in the United States, read from satellite pictures by a network ([Meta and WRI](https://registry.opendata.aws/dataforgood-fb-forestsv2/)) elsewhere
- Woods, rock, snow and lakes: a clear winter day in a Sentinel-2 image
- Terrain parks stand on the trails where the resorts have them, their jumps and rails are laid out by `tools/hill/parks.py`

- Trails, lifts and houses are fetched with `tools/hill/osm.py`

At Niseko the map tells fir from birch by an image of March, the heights of the hotels are estimates except for the Hilton with its 16 floors, and the lifts are those of the map: the new
Shin Mori-no Gondola and the Ace hooded quad of the winter 2026-27 are not in it yet.

What is a guess there: at Portillo and Lake Louise, and high up at Whistler, the survey has a height every 30 m, so ribs, gullies and small cliffs are missing or
estimated. At Portillo they are read off the satellite image (`tools/hill/relief.py`), and the walls of the Super C couloir are shaped along its line on the map.
Portillo has no terrain park, the small one there is made up.

Trail widths, moguls, grooming, signs, facades and lift details are approximations. So are the order and the sizes of the jumps and rails, which the
mountain changes all winter.

## Carrying Hunter's changes to the other mountains

Hunter is where changes are tested. All mountains have what is listed here since 30 December 2026. The next change goes the same way.

1. Set `polish: true` in the mountain's `mountain.js`. That turns on `src/juice.js`, `src/fx.js` and everything marked `M.polish` (in `src/spray.js`: `HILL.polish`):
   the snow (wind drifts, ripples, grain, coloured crystals, cooler sun), carved tracks, the four kinds of powder, three depths of snowfall, haze, soft
   shadows, and small trees that change to flat pictures sooner. It also draws grains, paint drops and sparks, which face away from the camera without it.
2. Measure the runs before touching them: from trunk to trunk against the open snow in the survey. Hunter was 67 m against 41 m on average, and 47 m afterwards
   (crowns reach in by some metres).
3. Redo the woods with `tools/hill/edges.py <key>` (Hunter: `tools/edges.py`; Portillo has none): no closing or rounding of the open snow, narrow strips and islands between runs kept, under a lift only
   cables and towers removed, groomed snow only where it can be reached from a trail line, no snow blobs past the end of a line, trail lines in the middle of
   their opening, last row of trunks one crown radius inside the edge, kinds from near infrared less red divided by tree cover.
   Elsewhere than in the United States the canopy map is a metre coarse and read by a network, so narrow strips may be missing there.
4. Look at the number of triangles in a picture (at Hunter it rose by a tenth), ride every run, and check that rails and jumps are clear of trees.
5. A new mountain-wide change must leave the shader text of mountains without `polish` as it was, until they are switched over.

## Layout

- `src/` game code (three.js, no bundler). `main.js` ties it together
- `mountains/<name>/` everything that belongs to one mountain: its settings, survey data, trees and lodges
- `src/hill.js` what the fifteen mountains share: their woods, trail signs, park layouts and data files
- `src/juice.js` extra polish that a mountain turns on with `polish: true` in its `mountain.js`: forgiving jump timing, a blink of a pause on hard blows,
  sparks, falling branch snow and points that float up. All mountains have it
- `src/fx.js` the costly light that comes with `polish: true`: a sky panorama for reflections, a mirror in the plane of the snow, ambient occlusion and
  shafts of light, motion blur and a colour grade for each hour. The menu row Effects turns it off, and so does a graphics card that falls behind
- `mountain.js` picks the mountain, `assets/` riders and fonts, `vendor/` three.js
- `tools/` builds the data and the site copy. `tools/shot.mjs` drives the game headlessly for screenshots
- `tools/hill/` builds a mountain from its entry in `hills.py`: `osm.py`, `dem.py`, `sat.py` and `canopy.py` fetch the surveys, `wide.py` makes the land around it,
  `ground.py` the ski area, `edges.py` the true edges of runs and woods, and `relief.py` the fine relief where no laser has been
- `THIRD_PARTY.md` licenses and credits

Inspired by [Downhill](https://github.com/ethanplusai/downhill) by Ethan (MIT). Not affiliated with any of the resorts or their owners.

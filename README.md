# Hunter Mountain Ski and Snowboard

A downhill game in the browser, on the real front side of Hunter Mountain, New York. No install and no build step.

## Play it locally

Any static file server works:

    python3 -m http.server 8000

Then open http://localhost:8000. It needs WebGL 2 and hardware acceleration.

| Action | Keyboard and mouse | Xbox controller |
| --- | --- | --- |
| Turn, and spin in the air after a jump | Left / Right (or A / D) | Left stick or D-pad |
| Tuck | Up (or W) | RT |
| Brake | Down (or S) | LT |
| Jump: hold to crouch, release to jump | Space | A |
| Grab: hold in the air, a direction picks the grab | Space and an arrow | A and the right stick |
| Style in the air: daffy, spread eagle, tail poke | V and an arrow | B and the right stick |
| Butter: press on the nose or tail and turn | V | B |
| Backflip / frontflip | Z / X | LB / RB |
| Paintball gun out or away | G | D-pad up |
| Aim and fire | Mouse and click, or F | Right stick, X |
| Goggle view | C | Y |
| Ride back up and restart | R | View |
| Pause, with options, help and tips | Esc | Menu |
| Sound on or off | M | |
| Frame rate readout | N | |

Skis or snowboard, time of day, weather, coins, paintball and sound are set on the title page or on the pause page. In the menus the arrows or
the D-pad pick, A starts, B goes back. Touch works too.

## Put it on pow.mx-k.com

    python3 tools/site.py ../powder-per-dollar/public hunter

This copies the game into that site's `public/explore/hunter/`. Pushing the site's `main` branch deploys it.

## What is real

- Terrain: 1 m USGS 3DEP lidar survey, smoothed to a 2 m grid
- Trees: 144,637 on the ski area, placed and sized from the lidar point cloud, and more around it from satellite tree cover
- Trails, lifts and buildings: OpenStreetMap data through Overture Maps
- Mountains out to 10 km: 10 m USGS 3DEP heights, with conifers, bare hardwoods and open snow told apart in a Sentinel-2 image from February 2026
- Buildings: footprints from the map, heights and roofs from lidar, facades modelled by hand after photos
- Terrain parks: Park Avenue and Park Ave West stand where [the mountain runs them](https://www.huntermtn.com/activities/empire-terrain-parks)

Trail widths, moguls, grooming, signs, facades and lift details are approximations. So are the order and the sizes of the jumps and rails, which the
mountain changes all winter.

## Layout

- `src/` game code (three.js, no bundler). `main.js` ties it together
- `mountains/<name>/` everything that belongs to one mountain: its settings, survey data, trees and lodges
- `mountain.js` picks the mountain, `assets/` riders and fonts, `vendor/` three.js
- `tools/` builds the data and the site copy. `tools/shot.mjs` drives the game headlessly for screenshots
- `THIRD_PARTY.md` licenses and credits

Inspired by [Downhill](https://github.com/ethanplusai/downhill) by Ethan (MIT). Not affiliated with Hunter Mountain or Vail Resorts.

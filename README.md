# Hunter Mountain Ski and Snowboard

A downhill game in the browser, on the real front side of Hunter Mountain, New York. No install and no build step.

## Play it locally

Any static file server works:

    python3 -m http.server 8000

Then open http://localhost:8000. It needs WebGL 2 and hardware acceleration.

| Action | Keyboard | Xbox controller |
| --- | --- | --- |
| Turn, and spin in the air after a jump | Left / Right (or A / D) | Left stick or D-pad |
| Tuck | Up (or W) | RT |
| Brake | Down (or S) | LT |
| Jump: hold to crouch, release to jump | Space | A |
| Grab: hold in the air | Space | A |
| Backflip / frontflip | Z / X | LB / RB |
| Goggle view | C | Y |
| Ride back up and restart | R | View |
| Pause, with help and tips | Esc | Menu |
| Sound on or off | M | |
| Frame rate readout | F | |

In the menus the D-pad picks the trail and skis or snowboard, A starts, B goes back. Touch works too.

## Put it on pow.mx-k.com/explore/hunter

    python3 tools/site.py ../powder-per-dollar/public

This copies the game into that site's `public/explore/hunter/`. Pushing the site's `main` branch deploys it.

## What is real

- Terrain: 1 m USGS 3DEP lidar survey, smoothed to a 2 m grid
- Trees: 144,637 on the ski area, placed and sized from the lidar point cloud, and more around it from satellite tree cover
- Trails, lifts and buildings: OpenStreetMap data through Overture Maps
- Mountains out to 10 km: 10 m USGS 3DEP heights, with conifers, bare hardwoods and open snow told apart in a Sentinel-2 image from February 2026
- Buildings: footprints from the map, heights and roofs from lidar, facades modelled by hand after photos

Trail widths, moguls, grooming, signs, facades and lift details are approximations.

## Layout

- `src/` game code (three.js, no bundler). `main.js` ties it together
- `data/` the mountain, `assets/` trees and riders, both built by the scripts in `tools/`
- `tools/shot.mjs` drives the game headlessly for screenshots
- `THIRD_PARTY.md` licenses and credits

Inspired by [Downhill](https://github.com/ethanplusai/downhill) by Ethan (MIT). Not affiliated with Hunter Mountain or Vail Resorts.

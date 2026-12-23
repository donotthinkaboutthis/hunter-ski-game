# Hunter Mountain Ski

A downhill ski game in the browser, on the real front side of Hunter Mountain, New York. No install and no build step.

## Play it locally

Any static file server works:

    python3 -m http.server 8000

Then open http://localhost:8000. It needs WebGL 2 and hardware acceleration.

| Key | Action |
| --- | --- |
| Left / Right (or A / D) | Turn. In the air after a jump: spin |
| Up (or W) | Tuck |
| Down (or S) | Brake |
| Space | Hold to crouch, release to jump. Hold in the air to grab |
| Z / X | Backflip / frontflip |
| C | Goggle view |
| R | Ride back up and restart |
| M | Sound on or off |
| F | Frame rate readout |
| Esc | Pause |

Gamepads and touch work too.

## Put it on pow.mx-k.com/explore/hunter

    python3 tools/site.py ../powder-per-dollar/public

This copies the game into that site's `public/explore/hunter/`. Pushing the site's `main` branch deploys it.

## What is real

- Terrain: 1 m USGS 3DEP lidar survey, smoothed to a 2 m grid
- Trees: 144,637 of them, placed and sized from the lidar point cloud
- Trails, lifts and buildings: OpenStreetMap data through Overture Maps
- Distant valley: Sentinel-2 satellite image from February 2026

Trail widths, moguls, grooming, signs, building facades and lift details are approximations.

## Layout

- `src/` game code (three.js, no bundler). `main.js` ties it together
- `data/` the mountain, `assets/` trees and skier, both built by the scripts in `tools/`
- `tools/shot.mjs` drives the game headlessly for screenshots
- `THIRD_PARTY.md` licenses and credits

Inspired by [Downhill](https://github.com/ethanplusai/downhill) by Ethan (MIT). Not affiliated with Hunter Mountain or Vail Resorts.

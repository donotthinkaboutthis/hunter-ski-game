"""Inputs for tools/far.py: one 20.48 km square at 10 m round the ski area.

mid_h.npy  heights, from the USGS 3DEP 1/3 arc-second tile n43w075 (<work>/ned/n43w075.tif)
mid_s.npy  bands B02 B03 B04 B08 of the Sentinel-2 scene of 8 February 2026 (<work>/sat/B02.tif and so on)
shadow.npy what lay in the shadow of a ridge when the satellite passed
vis.npy    the ground that can be seen from the trails, so that the rest need not be stored in detail
usage: python3 tools/far_inputs.py <work dir>
"""
import json, os, sys
import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from scipy import ndimage as nd

W = sys.argv[1]; os.makedirs(W + '/far', exist_ok=True)
N, R, X0, Y1 = 2048, 10., 553860, 4683040


def warp(path):
    with rasterio.open(path) as s:
        o = np.zeros((N, N), np.float32)
        reproject(rasterio.band(s, 1), o, dst_transform=from_origin(X0, Y1, R, R), dst_crs='EPSG:26918', resampling=Resampling.cubic, num_threads=4)
    return o


h = warp(W + '/ned/n43w075.tif'); np.save(W + '/far/mid_h.npy', h)
np.save(W + '/far/mid_s.npy', np.stack([warp(f'{W}/sat/{b}.tif') for b in ('B02', 'B03', 'B04', 'B08')]))

# march towards the sun, 155 degrees round and 29 up
S = np.zeros((N, N), bool); J, I = np.mgrid[0:N, 0:N].astype(np.float32); rise = np.tan(np.radians(29)); d = 10.
while d * rise < h.max() - h.min():
    S |= nd.map_coordinates(h, [J - np.cos(np.radians(155)) * d / R, I + np.sin(np.radians(155)) * d / R], order=1, mode='nearest') > h + d * rise + 2; d += 10 + d * .02
np.save(W + '/far/shadow.npy', S)

# viewpoints every 160 m along the trails, none closer than 130 m to another
keep = []
for t in json.load(open(os.path.join(os.path.dirname(__file__), '../mountains/hunter/data/mountain.json')))['trails']:
    p = np.array(t['p']); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    for d in np.arange(0, L[-1], 160):
        v = np.interp(d, L, p[:, 0]), np.interp(d, L, p[:, 1])
        if 100 < v[0] < 2950 and 100 < v[1] < 2380 and all(np.hypot(v[0] - k[0], v[1] - k[1]) > 130 for k in keep): keep.append(v)
vis = np.zeros((N, N), np.uint8); az = np.linspace(0, 2 * np.pi, 5400, endpoint=False); ca, sa = np.cos(az), np.sin(az)
for x, z in keep:  # walk outwards on every bearing and keep what rises above everything nearer
    i0, j0 = (x + 562600 - X0) / R - .5, (z - 4674000 + Y1) / R - .5
    e = nd.map_coordinates(h, [[j0], [i0]], order=1)[0] + 5; best = np.full(az.shape, -9.); d = 20.
    while d < 14500:
        i, j = i0 + ca * d / R, j0 + sa * d / R; ok = (i > 0) & (i < N - 1) & (j > 0) & (j < N - 1); ii, jj = np.clip(i, 0, N - 1), np.clip(j, 0, N - 1)
        q = (nd.map_coordinates(h, [jj, ii], order=1) + 12 - e) / d; see = (q >= best - .004) & ok
        vis[jj[see].astype(int), ii[see].astype(int)] = 1; best = np.maximum(best, np.where(ok, q - 12 / d, best)); d += max(8., d * .004)
np.save(W + '/far/vis.npy', nd.binary_dilation(nd.binary_closing(vis, iterations=2), iterations=3))

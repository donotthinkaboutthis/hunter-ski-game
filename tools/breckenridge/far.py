"""The mountains round Breckenridge: heights at 50 m for an 80 km square and at 10 m for the 20 km round the resort, and what grows or lies there.

Heights: USGS 3DEP 1/3 arc-second, tiles n40w107 and n40w106. Woods, rock and snow: Sentinel-2 scene of 10 February 2023.
usage: python3 tools/breckenridge/far.py <work dir> <tmp dir> <data dir> heights|seen|cover|files
"""
import json, os, sys
import numpy as np
import rasterio
from PIL import Image
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from scipy import ndimage as nd

W0, TMP, OUT, STEP = sys.argv[1:5]; N, R, X0, Y1 = 2048, 10., 396960, 4380240; FN, FR, FX, FY = 1600, 50., 367200, 4410000
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def warp(x, y, n, r, how):
    o = np.full((n, n), np.nan, np.float32)
    for f in ('n40w107', 'n40w106'):
        with rasterio.open(f'{W0}/dem/USGS_13_{f}.tif') as s:
            t = np.full((n, n), np.nan, np.float32); reproject(rasterio.band(s, 1), t, dst_transform=from_origin(x, y, r, r), dst_crs='EPSG:26913', resampling=how, num_threads=3, dst_nodata=np.nan, src_nodata=-999999.)
        o = np.where(np.isfinite(o), o, t)
    return o


def heights():
    fh = warp(FX, FY, FN, FR, Resampling.average); hm = warp(X0, Y1, N, R, Resampling.cubic); print('missing', np.isnan(fh).sum(), np.isnan(hm).sum(), 'far', np.nanmin(fh), np.nanmax(fh), 'mid', np.nanmin(hm), np.nanmax(hm)); np.save(TMP + '/far_h.npy', fh); np.save(TMP + '/mid_h.npy', hm)


def sun(h, r, az, el):
    a, e = np.radians(az), np.radians(el); sx, sy, sz = np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e); gz, gx = np.gradient(nd.gaussian_filter(h, 8 / r), r); return np.clip((-gx * sx + sy - gz * sz) / np.sqrt(1 + gx ** 2 + gz ** 2), 0, 1), np.hypot(gx, gz)


def shadow(h, r, az, el):
    """what lay behind a ridge when the satellite passed"""
    k = max(1, round(20 / r)); q = h.reshape(h.shape[0] // k, k, -1, k).max((1, 3)) if k > 1 else h; r2 = r * k; S = np.zeros(q.shape, np.float32) - 1e3; J, I = np.mgrid[0:q.shape[0], 0:q.shape[1]].astype(np.float32); a, t = np.radians(az), np.tan(np.radians(el)); d = r2 * 2
    while d * t < 900: S = np.maximum(S, nd.map_coordinates(q, [J - np.cos(a) * d / r2, I + np.sin(a) * d / r2], order=1, mode='nearest') - q - d * t); d += r2 + d * .03
    s = smooth(-4, 10, S); return np.repeat(np.repeat(s, k, 0), k, 1) if k > 1 else s


AZ, EL = 158., 34.
# snow and spruce in B02 B03 B04 B08 by the cosine of the sun, measured on open snow above the trees and under the closed canopy of the lidar survey. Last row: in the shadow of a ridge
CI = [0., .15, .25, .35, .45, .55, .65, .75, .85, 1.]
SNOW = np.array([[.62, .84, .90, .95, .985, 1.01, 1.035, 1.06, 1.07, 1.07], [.58, .82, .885, .945, .985, 1.015, 1.045, 1.07, 1.08, 1.085], [.54, .80, .875, .94, .985, 1.02, 1.05, 1.075, 1.09, 1.09], [.51, .76, .83, .90, .945, .98, 1.01, 1.035, 1.045, 1.05]]); SHADE = np.array([.56, .49, .42, .37])
WOOD = np.array([.095, .108, .106, .225]); WOODK = [.62, .85, 1., 1.05, 1.1, 1.2, 1.35, 1.5, 1.6, 1.7]; ROCK = np.array([.20, .21, .22, .245])


def cover(s, h, r):
    """shares of trees and rock in every cell, and a tone that keeps the grain of the real ground"""
    ci, sl = sun(h, r, AZ, EL); sh = shadow(h, r, AZ, EL); sno = np.stack([np.interp(ci, CI, k) for k in SNOW]); sno = sno * (1 - sh) + SHADE[:, None, None] * sh; k = np.interp(ci, CI, WOODK) * (1 - sh) + .55 * sh
    # least squares for snow + trees + rock = 1, a pixel at a time but in closed form: two unknowns, trees and rock, against pure snow
    w = np.array([1., 1., 1.2, 1.])[:, None, None]; A = (WOOD[:, None, None] * k - sno) * w; B = (ROCK[:, None, None] * k - sno) * w; y = (np.minimum(s, sno) - sno) * w
    aa, bb, ab, ay, by = (A * A).sum(0), (B * B).sum(0), (A * B).sum(0), (A * y).sum(0), (B * y).sum(0); d = aa * bb - ab * ab + 1e-6; con, rock = (ay * bb - by * ab) / d, (by * aa - ay * ab) / d
    con, rock = np.where(rock < 0, ay / aa, np.where(con < 0, 0, con)), np.where(con < 0, by / bb, np.where(rock < 0, 0, rock)); con, rock = np.clip(con, 0, 1), np.clip(rock, 0, 1); t = np.maximum(con + rock, 1); con, rock = con / t, rock / t
    n = nd.gaussian_filter(np.random.default_rng(1).normal(size=h.shape).astype(np.float32), 90 / r); line = smooth(3600, 3760, h + 45 * n / n.std()); low = 1 - smooth(3380, 3600, h); a = con * line; b = rock * low * (1 - smooth(.75, 1.1, sl)); con, rock = con - a + b * .6, rock + a * .8 - b  # lower down grey is not rock but thin woods over snow
    lum = s[:3].mean(0); ref = sno[:3].mean(0) * np.clip(1 - con - rock, 0, 1) + (WOOD[:3].mean() * con + ROCK[:3].mean() * rock) * k; tone = np.clip(.5 + .42 * np.log(np.maximum(lum, .01) / ref), 0, 1); return con, rock, tone, sl


def bands(n):
    s = np.stack([np.load(f'{W0}/sat/{n}_{b}.npy') for b in ('B02', 'B03', 'B04', 'B08')]) / 10000.
    return np.where(np.isfinite(s), s, nd.median_filter(np.nan_to_num(s, nan=.5), (1, 5, 5)))


def seen():
    """what can be seen from the runs, so that the far sides of the mountains cost no download: rays from points on the trails over the heights at 20 m"""
    sys.argv = ['', W0, TMP, OUT, '']; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import ground
    h = np.load(TMP + '/mid_h.npy').reshape(N // 2, 2, N // 2, 2).max((1, 3)); D = ground.dem(); rng = np.random.default_rng(2); P = [(x, z) for t in ground.trails(D) for x, z in t['p'][::4]]; P = [P[i] for i in rng.permutation(len(P))[:130]] + [(1370, 3283), (798, 859), (1941, 3236), (2740, 3007), (2838, 3479), (3087, 4906), (3661, 5440), (1200, 3100), (6000, 3000), (4377, 2481)]
    out = np.zeros((N // 2, N // 2), bool); r = [30.]
    while r[-1] < 27000: r.append(r[-1] + max(16, r[-1] * .004))
    r = np.array(r, np.float32); a = np.linspace(0, 2 * np.pi, 3600, endpoint=False, dtype=np.float32)
    for x, z in P:
        if not (0 < x < ground.W and 0 < z < ground.H): continue
        e = float(D[int(z), int(x)]) + 9; I = ((x + ground.X0 - X0 + np.sin(a)[:, None] * r) / 20).astype(np.int32); J = ((Y1 - ground.Z0 + z + np.cos(a)[:, None] * r) / 20).astype(np.int32); ok = (I >= 0) & (J >= 0) & (I < N // 2) & (J < N // 2); I[~ok] = 0; J[~ok] = 0
        t = np.where(ok, (h[J, I] - e) / r, -9); m = np.maximum.accumulate(t, 1); v = ok & (t > m - .004); out[J[v], I[v]] = True
    out = nd.binary_dilation(nd.binary_closing(out, iterations=2), iterations=3); np.save(TMP + '/mid_vis.npy', out); print('seen', out.mean())


def files():
    import ground
    q = np.round(np.load(TMP + '/far_h.npy')).astype(np.int64); ground.png(ground.coded(q), 'far_height'); hm = np.load(TMP + '/mid_h.npy'); vis = np.repeat(np.repeat(np.load(TMP + '/mid_vis.npy'), 2, 0), 2, 1)
    J, I = np.mgrid[0:N, 0:N]; u = (X0 + (I + .5) * R - FX) / FR - .5; v = (FY - (Y1 - (J + .5) * R)) / FR - .5; res = hm - nd.map_coordinates(q.astype(np.float32), [v, u], order=1); e = np.minimum(np.minimum(I, N - 1 - I), np.minimum(J, N - 1 - J)); win = smooth(.25, .85, nd.gaussian_filter(vis.astype(np.float32), 6)) * smooth(2, 45, e)
    print('left over', np.percentile(res[vis], [0, .1, 50, 99.9, 100]).round(1)); r8 = np.clip(np.round(res * win / .3) + 128, 0, 255).astype(np.int64); d = np.diff(r8, axis=1, prepend=0); ground.png((d & 255).astype('uint8'), 'mid_height')
    c, rk, t = (np.load(f'{TMP}/mid_{k}.npy') for k in ('con', 'rock', 'tone')); k = np.clip(.5 + .5 * c - .5 * rk, 0, 1); k = np.where(vis, k, nd.gaussian_filter(k, 25)); t = np.where(vis, .2 + .8 * t, 0.).reshape(N // 2, 2, N // 2, 2).mean((1, 3)); fc, fr = (np.load(f'{TMP}/far_{k}.npy') for k in ('con', 'rock')); fk = nd.zoom(np.clip(.5 + .5 * fc - .5 * fr, 0, 1), (N // 2) / FN, order=1, grid_mode=True, mode='nearest')
    im = np.zeros((N + N // 2, N), np.float32); im[:N] = k; im[N:, :N // 2] = t; im[N:, N // 2:] = fk; ground.grey(im, 'cover', 74); [print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB') for f in ('far_height.png', 'mid_height.png', 'cover.webp')]


if __name__ == '__main__':
    if STEP == 'seen': seen()
    if STEP == 'files': sys.argv = ['', W0, TMP, OUT, '']; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); files()
    if STEP == 'heights': heights()
    if STEP == 'cover':
        for n, r in (('mid', R), ('far', FR)):
            h = np.load(f'{TMP}/{n}_h.npy'); con, rock, tone, sl = cover(bands(n), h, r); print(n, 'trees', con.mean().round(3), 'rock', rock.mean().round(3), 'tone', np.percentile(tone, [5, 50, 95]).round(2))
            for k, a in (('con', con), ('rock', rock), ('tone', tone)): np.save(f'{TMP}/{n}_{k}.npy', a.astype(np.float32))

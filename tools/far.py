"""Mountains round the ski area: 10 m heights and tree cover for the 20 km that can be seen, 39 m for the 40 km beyond.

Run tools/build_data.py first and keep its far_height.png as <work>/far/old_far_height.png, then tools/far_inputs.py.
usage: python3 tools/far.py <work dir> <data dir>
"""
import json, sys, os
import numpy as np
import rasterio
from PIL import Image
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from scipy import ndimage as nd

W, OUT = sys.argv[1], sys.argv[2]
N, R, X0, Y1 = 2048, 10., 553860, 4683040          # the inner square
FN, FS, FX, FY = 1024, 40000., 544000, 4692000     # the outer square
FR = FS / FN
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def warp(path, x, y, n, r, how):
    with rasterio.open(path) as s:
        o = np.full((n, n), np.nan, np.float32)
        reproject(rasterio.band(s, 1), o, dst_transform=from_origin(x, y, r, r), dst_crs='EPSG:26918', resampling=how, num_threads=4, dst_nodata=np.nan)
    return o


def cover(b2, b3, b4, b8, h, r, cast=0.):
    """0 open snow, .5 bare hardwoods, 1 conifers, and a tone that keeps the grain of the real woods"""
    a, e = np.radians(155), np.radians(29); sx, sy, sz = np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e)
    gz, gx = np.gradient(nd.gaussian_filter(h, 10 / r), r); ci = np.clip((-gx * sx + sy - gz * sz) / np.sqrt(1 + gx ** 2 + gz ** 2), 0, 1)
    ndvi = (b8 - b4) / (b8 + b4 + 1e-3); lum = (b2 + b3 + b4) / 3
    # slopes in shade are lit by the sky and by the snow all round, so bare woods there look as bright as they do in the sun
    shade = np.maximum(1 - smooth(.1, .4, ci), cast); lit = (.30 + .70 * ci / .485) * (1 - shade) + .56 * shade; flat = lum / lit
    con = smooth(.24 + .16 * shade, .56 + .08 * shade, ndvi); opn = smooth(.40, .68, flat) * (1 - con)
    c = .5 + .5 * con - .5 * opn
    ref = np.exp(np.log(.055) * con + np.log(.62) * opn + np.log(.26) * (1 - con - opn)); tone = np.clip(.5 + .42 * np.log(flat / ref), 0, 1)
    return c, tone, con, opn, flat


def main():
    hm = np.load(f'{W}/far/mid_h.npy'); s = np.load(f'{W}/far/mid_s.npy') / 10000.; vis = np.load(f'{W}/far/vis.npy'); cast = nd.gaussian_filter(np.load(f'{W}/far/shadow.npy').astype(np.float32), 1)
    # outer heights: the same survey, averaged, with the old one arc-second tile filling the sliver east of 74 W
    old = np.asarray(Image.open(f'{W}/far/old_far_height.png').convert('RGB')).astype(np.float32); old = (old[..., 0] * 256 + old[..., 1]) * .05
    fh = warp(f'{W}/ned/n43w075.tif', FX, FY, FN, FR, Resampling.average); bad = ~np.isfinite(fh) | (fh < -50) | (fh > 2000); d = nd.distance_transform_edt(bad == 0); fh = np.where(bad, old, fh); k = smooth(0, 25, d); fh = old * (1 - k) + fh * k
    q = np.round(fh / .25).astype(int); Image.fromarray(np.stack([q >> 8, q & 255, q * 0], -1).astype('uint8')).save(f'{OUT}/far_height.png', optimize=True)
    fq = q * .25
    # inner heights as what the outer ones leave over
    J, I = np.mgrid[0:N, 0:N]; u = (X0 + (I + .5) * R - FX) / FR - .5; v = (FY - (Y1 - (J + .5) * R)) / FR - .5
    res = hm - nd.map_coordinates(fq, [v, u], order=1); e = np.minimum(np.minimum(I, N - 1 - I), np.minimum(J, N - 1 - J)); win = nd.gaussian_filter(vis.astype(np.float32), 6); win = smooth(.25, .85, win) * smooth(2, 45, e)
    print('residual', np.percentile(res[vis], [0, .1, 50, 99.9, 100]).round(1)); r8 = np.clip(np.round(res * win / .25) + 128, 0, 255).astype('uint8')
    Image.fromarray(r8).save(f'{OUT}/mid_height.png', optimize=True)
    c, tone, con, opn, flat = cover(*s, hm, R, cast)
    for n, m in (('conifer', con > .95), ('hardwood', (con < .05) & (opn < .05)), ('open', opn > .95)): print(n, round(float(m.mean()), 3), 'rgb', [round(float(np.median((b / 1)[m & (abs(flat / np.maximum((s[0] + s[1] + s[2]) / 3, 1e-3) - 1) < .15)])), 3) for b in (s[2], s[1], s[0])])
    soft = nd.gaussian_filter(c, 25); c2 = np.where(vis, c, soft); t2 = np.where(vis, .2 + .8 * tone, 0.); t2 = t2.reshape(N // 2, 2, N // 2, 2).mean((1, 3))
    fb = [warp(f'{W}/sat/{b}.tif', FX, FY, FN, FR, Resampling.average) / 10000. for b in ('B02', 'B03', 'B04', 'B08')]; fb = [np.nan_to_num(b, nan=.25) for b in fb]; fc = cover(*fb, fq, FR)[0]
    im = np.zeros((N + N // 2, N), np.float32); im[:N] = c2; im[N:, :N // 2] = t2; im[N:, N // 2:] = fc
    Image.fromarray((im * 255).round().astype('uint8')).convert('RGB').save(f'{OUT}/cover.webp', quality=78, method=6)
    for f in ('far_height.png', 'mid_height.png', 'cover.webp'): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')


main()

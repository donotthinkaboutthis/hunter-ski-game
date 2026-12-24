"""reads terrain tiles from a remote PMTiles archive (version 3) with range requests"""
import bisect, gzip, io, math, struct, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image


def rng(u, a, n, tries=6):
    for i in range(tries):
        try:
            r = urllib.request.Request(u, headers={'Range': f'bytes={a}-{a + n - 1}'}); return urllib.request.urlopen(r, timeout=60).read()
        except Exception as e: err = e; time.sleep(1 + i)
    raise err


def varint(b, p):
    r = s = 0
    while True:
        c = b[p]; p += 1; r |= (c & 127) << s; s += 7
        if c < 128: return r, p


def directory(b):
    n, p = varint(b, 0); ids, runs, lens, offs = [], [], [], []; last = 0
    for _ in range(n): v, p = varint(b, p); last += v; ids.append(last)
    for _ in range(n): v, p = varint(b, p); runs.append(v)
    for _ in range(n): v, p = varint(b, p); lens.append(v)
    for i in range(n):
        v, p = varint(b, p); offs.append(offs[-1] + lens[i - 1] if v == 0 and i else v - 1)
    return ids, runs, lens, offs


def tid(z, x, y):
    acc = ((1 << (2 * z)) - 1) // 3; n = 1 << z; rx = ry = d = 0; s = n // 2; tx, ty = x, y
    while s > 0:
        rx = 1 if tx & s else 0; ry = 1 if ty & s else 0; d += s * s * ((3 * rx) ^ ry)
        if ry == 0:
            if rx == 1: tx, ty = n - 1 - tx, n - 1 - ty
            tx, ty = ty, tx
        s //= 2
    return acc + d


class PM:
    def __init__(s, url):
        s.u = url; h = rng(url, 0, 16384); assert h[:7] == b'PMTiles', h[:20]
        f = struct.unpack('<QQQQQQQQQQQ', h[8:96]); s.root, s.rootn, s.meta, s.metan, s.leaf, s.leafn, s.data, s.datan = f[:8]; s.comp, s.tcomp, s.type, s.zmin, s.zmax = h[97], h[98], h[99], h[100], h[101]
        s.box = struct.unpack('<iiii', h[102:118]); s.dirs = {}; b = h[s.root:s.root + s.rootn] if s.root + s.rootn <= 16384 else rng(url, s.root, s.rootn); s.r = directory(s.un(b))

    def un(s, b): return gzip.decompress(b) if s.comp == 2 else b

    def find(s, t):
        d = s.r
        for _ in range(4):
            i = bisect.bisect_right(d[0], t) - 1
            if i < 0: return None
            if d[1][i] == 0:
                k = (d[3][i], d[2][i])
                if k not in s.dirs: s.dirs[k] = directory(s.un(rng(s.u, s.leaf + k[0], k[1])))
                d = s.dirs[k]; continue
            return (s.data + d[3][i], d[2][i]) if t < d[0][i] + d[1][i] else None

    def tile(s, z, x, y):
        f = s.find(tid(z, x, y))
        if not f: return None
        a = np.asarray(Image.open(io.BytesIO(rng(s.u, *f))).convert('RGB')).astype(np.float64); return (a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768).astype(np.float32)


STORE = 'https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/mapterhorn/mapterhorn/'


def mosaic(T, w, h, crs, z):
    """tiles of zoom z (13 and finer) warped on to a grid"""
    import rasterio
    from rasterio.transform import from_origin
    from rasterio.warp import Resampling, reproject, transform_bounds
    b = transform_bounds(crs, 3857, T.c, T.f + T.e * h, T.c + T.a * w, T.f, densify_pts=30); R = 20037508.342789244; s = 2 * R / 2 ** z; x0, x1, y0, y1 = int((b[0] + R) / s), int((b[2] + R) / s), int((R - b[3]) / s), int((R - b[1]) / s); o = np.full((h, w), np.nan, np.float32); pm = {}; todo = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    for x, y in todo:
        k = (x >> (z - 6), y >> (z - 6))
        if k not in pm: pm[k] = PM(STORE + '6-%d-%d.pmtiles' % k)
    def one(q):
        x, y = q; a = None; u = z
        while a is None and u >= 13: a = pm[(x >> (z - 6), y >> (z - 6))].tile(u, x >> (z - u), y >> (z - u)); u -= a is None
        if a is None: return
        if u < z: d = 2 ** (z - u); n = 512 // d; i, j = x % d, y % d; a = a[j * n:(j + 1) * n, i * n:(i + 1) * n]
        return q, a
    A = np.full(((y1 - y0 + 1) * 512, (x1 - x0 + 1) * 512), np.nan, np.float32)
    with ThreadPoolExecutor(12) as ex:
        for r in ex.map(one, todo):
            if r is None: continue
            (x, y), a = r; k = 512 // a.shape[0]; A[(y - y0) * 512:(y - y0 + 1) * 512, (x - x0) * 512:(x - x0 + 1) * 512] = np.repeat(np.repeat(a, k, 0), k, 1)
    reproject(A, o, src_transform=from_origin(x0 * s - R, R - y0 * s, s / 512, s / 512), src_crs='EPSG:3857', dst_transform=T, dst_crs=crs, src_nodata=np.nan, dst_nodata=np.nan, resampling=Resampling.bilinear if T.a <= 2 * s / 512 else Resampling.average, num_threads=2)
    return o

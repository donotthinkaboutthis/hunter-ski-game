"""The mountains round one resort: heights at 50 m for an 80 km square and at 10 m for the 20 km round the resort, and what grows or lies there.
Heights: USGS 3DEP 1/3 arc-second in the United States, Copernicus GLO-30 and MRDEM-30 in Canada, terrain tiles of Mapterhorn and GLO-30 in the Alps,
GLO-30 in Chile. Woods, rock, snow and water: the Sentinel-2 picture of sat.py.   usage: python3 tools/hill/wide.py <key> heights|seen|cover|files"""
import json, math, os, sys, time
import numpy as np
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hills import HILL, WORK

MID, FAR = 'mid', 'far'; SIZE = {MID: (2048, 10.), FAR: (1600, 50.)}
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def corner(key, nm):
    """west and north edge of a square, on whole cells, the resort in its middle. aside: metres east and north that the inner one is moved, towards a mountain worth it"""
    n, r = SIZE[nm]; x, z, w, h = HILL[key]['box']; a, b = HILL[key].get('aside', (0, 0)) if nm == MID else (0, 0); x += a; z += b; return round((x + w / 2 - n * r / 2) / r) * r, round((z - h / 2 + n * r / 2) / r) * r


def frame(key, nm):
    from rasterio.transform import from_origin
    n, r = SIZE[nm]; x, y = corner(key, nm); return from_origin(x, y, r, r), n, f"EPSG:{HILL[key]['epsg']}"


def warp(key, nm, urls, how):
    import dem, rasterio
    from rasterio.warp import reproject
    T, n, crs = frame(key, nm); o = np.full((n, n), np.nan, np.float32)
    for u in urls:
        try:
            with rasterio.open('/vsicurl/' + u) as s: t = np.full((n, n), np.nan, np.float32); reproject(rasterio.band(s, 1), t, dst_transform=T, dst_crs=crs, resampling=how, num_threads=3, dst_nodata=np.nan, src_nodata=s.nodata if s.nodata is not None else -999999.)
        except rasterio.errors.RasterioIOError as e: print('  no', u[-40:], str(e)[:60]); continue
        o = np.where(np.isfinite(o), o, np.where(t < -400, np.nan, t))
    return o


def degrees(key, nm):
    from rasterio.warp import transform_bounds
    T, n, crs = frame(key, nm); b = transform_bounds(crs, 4326, T.c, T.f + T.e * n, T.c + T.a * n, T.f, densify_pts=30); return [(la, lo) for la in range(math.floor(b[1]), math.floor(b[3]) + 1) for lo in range(math.floor(b[0]), math.floor(b[2]) + 1)]


GLO = 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_{0}_00_{1}_00_DEM/Copernicus_DSM_COG_10_{0}_00_{1}_00_DEM.tif'; NED = 'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/{0}/USGS_13_{0}.tif'; MRD = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/mrdem-30/mrdem-30-dtm.tif'


def heights(key):
    from rasterio.warp import Resampling as Q
    glo = lambda nm: [GLO.format(f"{'N' if la >= 0 else 'S'}{abs(la):02d}", f"{'E' if lo >= 0 else 'W'}{abs(lo):03d}") for la, lo in degrees(key, nm)]; ned = lambda nm: [NED.format(f'n{la + 1:02d}w{-lo:03d}') for la, lo in degrees(key, nm)]; e = HILL[key]['epsg']
    if e < 30000: fh, hm = warp(key, FAR, ned(FAR), Q.average), warp(key, MID, ned(MID), Q.cubic)
    elif e in (32610, 32611): fh, hm = warp(key, FAR, glo(FAR), Q.average), warp(key, MID, [MRD], Q.cubic_spline)
    elif e in (32632, 32654):
        import pm; T, n, crs = frame(key, MID); fh, hm = warp(key, FAR, glo(FAR), Q.average), pm.mosaic(T, n, n, crs, 13); g = warp(key, MID, glo(MID), Q.cubic_spline); hm = np.where(np.isfinite(hm), hm, g)
    else: fh, hm = warp(key, FAR, glo(FAR), Q.average), warp(key, MID, glo(MID), Q.cubic_spline)
    # inside the box the fine survey rules, and what the two differ by fades out over a kilometre
    x, z, w, h = HILL[key]['box']; X, Y = corner(key, MID); D = np.load(f'{WORK}/{key}/dem.npy', mmap_mode='r'); r = HILL[key]['res']; k = int(round(10 / r)); a = np.asarray(D[:D.shape[0] // k * k, :D.shape[1] // k * k], np.float32).reshape(D.shape[0] // k, k, D.shape[1] // k, k).mean((1, 3)); J, I = np.mgrid[0:2048, 0:2048].astype(np.float32); u, v = (X + (I + .5) * 10 - x) / 10 - .5, (z - Y + (J + .5) * 10) / 10 - .5; ins = (u > 0) & (v > 0) & (u < a.shape[1] - 1) & (v < a.shape[0] - 1); b = nd.map_coordinates(a, [v, u], order=1, mode='nearest'); d = np.where(ins, b - hm, 0)
    sm = nd.gaussian_filter(np.where(ins, np.clip(d, -40, 40), 0), 12); jj, ii = nd.distance_transform_edt(~ins, return_distances=False, return_indices=True); far = nd.distance_transform_edt(~ins) * 10; edge = (sm / np.maximum(nd.gaussian_filter(ins.astype(np.float32), 12), .05))[jj, ii]; print('box against the wide survey', np.percentile(d[ins], [1, 25, 50, 75, 99]).round(2)); hm = np.where(ins, b, hm + edge * (1 - smooth(0, 1000, far)))
    for nm, q in ((FAR, fh), (MID, hm)):
        m = np.isnan(q)
        if m.any(): q[m] = q[tuple(nd.distance_transform_edt(m, return_distances=False, return_indices=True))][m]
        print(key, nm, 'filled', m.mean().round(4), 'heights', q.min().round(), q.max().round())
        np.save(f'{WORK}/{key}/{nm}_h.npy', q)


def sun(h, r, az, el):
    a, e = np.radians(az), np.radians(el); sx, sy, sz = np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e); gz, gx = np.gradient(nd.gaussian_filter(h, 8 / r), r); return np.clip((-gx * sx + sy - gz * sz) / np.sqrt(1 + gx ** 2 + gz ** 2), 0, 1), np.hypot(gx, gz)


def shadow(h, r, az, el):
    """what lay behind a ridge when the satellite passed"""
    k = max(1, round(20 / r)); q = h.reshape(h.shape[0] // k, k, -1, k).max((1, 3)) if k > 1 else h; r2 = r * k; S = np.zeros(q.shape, np.float32) - 1e3; J, I = np.mgrid[0:q.shape[0], 0:q.shape[1]].astype(np.float32); a, t = np.radians(az), np.tan(np.radians(el)); d = r2 * 2
    while d * t < 1300: S = np.maximum(S, nd.map_coordinates(q, [J - np.cos(a) * d / r2, I + np.sin(a) * d / r2], order=1, mode='nearest') - q - d * t); d += r2 + d * .03
    s = smooth(-4, 10, S); return np.repeat(np.repeat(s, k, 0), k, 1) if k > 1 else s


# snow and spruce in B02 B03 B04 B08 by the cosine of the sun, measured round Breckenridge on open snow and under the closed canopy of its laser survey. Every
# other picture gets two numbers per band on top, from its own open snow and its own woods
CI = [0., .15, .25, .35, .45, .55, .65, .75, .85, 1.]
SNOW = np.array([[.62, .84, .90, .95, .985, 1.01, 1.035, 1.06, 1.07, 1.07], [.58, .82, .885, .945, .985, 1.015, 1.045, 1.07, 1.08, 1.085], [.54, .80, .875, .94, .985, 1.02, 1.05, 1.075, 1.09, 1.09], [.51, .76, .83, .90, .945, .98, 1.01, 1.035, 1.045, 1.05]]); SHADE = np.array([.56, .49, .42, .37])
WOOD = np.array([.095, .108, .106, .225]); WOODK = [.62, .85, 1., 1.05, 1.1, 1.2, 1.35, 1.5, 1.6, 1.7]; ROCK = np.array([.20, .21, .22, .245])


def inbox(key, a, r):
    """a map of the box at r metres a cell as shares on the 10 m grid: values and where they are known"""
    x, z, w, h = HILL[key]['box']; X, Y = corner(key, MID); k = int(round(10 / r)); a = a[:a.shape[0] // k * k, :a.shape[1] // k * k].reshape(a.shape[0] // k, k, a.shape[1] // k, k).mean((1, 3)).astype(np.float32); J, I = np.mgrid[0:2048, 0:2048].astype(np.float32); u, v = (X + (I + .5) * 10 - x) / 10 - .5, (z - Y + (J + .5) * 10) / 10 - .5; ok = (u >= 0) & (v >= 0) & (u <= a.shape[1] - 1) & (v <= a.shape[0] - 1); return nd.map_coordinates(a, [v, u], order=1, mode='nearest'), ok


def hardwoods(s, ci, sh, el, con=None):
    """the eastern woods, which have no leaves in winter: shares of conifers and of open snow, and the tone. What is left over is bare hardwood. See tools/far.py"""
    b2, b3, b4, b8 = s; ndvi = (b8 - b4) / (b8 + b4 + 1e-3); shade = np.maximum(1 - smooth(.1, .4, ci), sh); lit = (.30 + .70 * ci / math.sin(math.radians(el))) * (1 - shade) + .56 * shade; flat = (b2 + b3 + b4) / 3 / lit
    if con is None: con = smooth(.24 + .16 * shade, .56 + .08 * shade, ndvi)
    opn = smooth(.40, .68, flat) * (1 - con); ref = np.exp(np.log(.055) * con + np.log(.62) * opn + np.log(.26) * (1 - con - opn)); return con, opn, np.clip(.5 + .42 * np.log(np.maximum(flat, .01) / ref), 0, 1)


def cover(key):
    """shares of evergreen trees, bare rock and open water in every cell, and a tone that keeps the grain of the real ground"""
    q = json.load(open(f'{WORK}/{key}/scene.json')); az, el = q['az'], q['el']; line = HILL[key]['line'][1]; fs, fw = np.ones(4), np.ones(4)
    for nm in (MID, FAR):
        r = SIZE[nm][1]; h = np.load(f'{WORK}/{key}/{nm}_h.npy'); s = np.load(f'{WORK}/{key}/sat_{nm}.npy') / 10000.; s = np.where(np.isfinite(s), s, nd.median_filter(np.nan_to_num(s, nan=.5), (1, 5, 5))); ci, sl = sun(h, r, az, el); sh = shadow(h, r, az, el); sno = np.stack([np.interp(ci, CI, k) for k in SNOW]); wk = np.interp(ci, CI, WOODK)
        if nm == MID:
            c = np.load(f'{WORK}/{key}/chm.npy', mmap_mode='r'); tall, ok = inbox(key, np.asarray(c[::2, ::2] > 300), 1.); lum = s[:3].mean(0); free = nd.maximum_filter(tall, 5) < .01; lit = ok & (sh < .05) & (ci > .3)
            A = lit & free & (sl < .55) & (lum > .45); B = lit & (nd.minimum_filter(tall, 3) > .8)
            if A.sum() > 500: fs = np.array([np.median((s[k] / sno[k])[A]) for k in range(4)])
            if B.sum() > 500: fw = np.array([np.percentile((s[k] / (WOOD[k] * wk))[B], 35) for k in range(4)])
            # a scene whose woods are leafless shows brighter woods: evergreens are the darker third of them
            fw = np.clip(fw, .6, 1.8); print(key, q['day'], 'sun', round(az), round(el, 1), 'open snow', int(A.sum()), fs.round(3), 'woods', int(B.sum()), fw.round(3))
        sno = sno * fs[:, None, None]; sno = sno * (1 - sh) + SHADE[:, None, None] * sh; k = wk * (1 - sh) + .55 * sh; wd = (WOOD * fw)[:, None, None]
        # water: dark in the near infrared and flat
        wet = (s[3] < .10) & (s[3] < s[1] * 1.05) & (nd.maximum_filter(sl, 3) < .035) & (sh < .5); lab, n = nd.label(wet); big = np.bincount(lab.ravel(), minlength=n + 1) * r * r > 40000; big[0] = False; wet = nd.binary_closing(big[lab], iterations=2) & (sl < .06)
        if nm == MID and HILL[key]['woods'] == 'bare': wet = nd.binary_propagation(wet, mask=(s[3] < .12) & nd.binary_dilation(wet, iterations=12))  # a lake between steep shores, out to its edge
        # least squares for snow + trees + rock = 1, a pixel at a time but in closed form: two unknowns, trees and rock, against pure snow
        w = np.array([1., 1., 1.2, 1.])[:, None, None]; A = (wd * k - sno) * w; B = (ROCK[:, None, None] * k - sno) * w; y = (np.minimum(s, sno) - sno) * w
        aa, bb, ab, ay, by = (A * A).sum(0), (B * B).sum(0), (A * B).sum(0), (A * y).sum(0), (B * y).sum(0); d = aa * bb - ab * ab + 1e-6; con, rock = (ay * bb - by * ab) / d, (by * aa - ay * ab) / d
        con, rock = np.where(rock < 0, ay / aa, np.where(con < 0, 0, con)), np.where(con < 0, by / bb, np.where(rock < 0, 0, rock)); con, rock = np.clip(con, 0, 1), np.clip(rock, 0, 1); t = np.maximum(con + rock, 1); con, rock = con / t, rock / t
        n = nd.gaussian_filter(np.random.default_rng(1).normal(size=h.shape).astype(np.float32), 90 / r); up = smooth(line + 10, line + 170, h + 45 * n / n.std()); low = 1 - smooth(line - 210, line + 10, h); a = con * up; b = rock * low * (1 - smooth(.75, 1.1, sl)); con, rock = con - a + b * .6, rock + a * .8 - b  # lower down grey is not rock but thin woods over snow
        if nm == MID: con = np.where(ok & (tall < .02), con * .25, con)  # the laser saw no tree there
        con, rock = np.where(wet, 0, con), np.where(wet, 0, rock); lum = s[:3].mean(0); ref = sno[:3].mean(0) * np.clip(1 - con - rock, 0, 1) + ((WOOD * fw)[:3].mean() * con + ROCK[:3].mean() * rock) * k; tone = np.clip(.5 + .42 * np.log(np.maximum(lum, .01) / ref), 0, 1)
        if HILL[key]['woods'] in ('east', 'birch'):  # open snow in the place of rock
            con = None
            if HILL[key].get('green'): g = json.load(open(f'{WORK}/{key}/green.json')); con = hardwoods(np.nan_to_num(np.load(f'{WORK}/{key}/green_{nm}.npy') / 10000., nan=.3), sun(h, r, g['az'], g['el'])[0], shadow(h, r, g['az'], g['el']), g['el'])[0]
            con, rock, tone = hardwoods(s, ci, sh, el, con)
        if HILL[key]['woods'] == 'bare': con = con * 0  # nothing grows so high in the dry Andes
        print('  ', nm, 'trees', con.mean().round(3), 'rock', rock.mean().round(3), 'water', wet.mean().round(4), 'tone', np.percentile(tone, [5, 50, 95]).round(2), flush=True)
        for v, a in (('con', con), ('rock', rock), ('tone', tone), ('wet', wet)): np.save(f'{WORK}/{key}/{nm}_{v}.npy', a.astype(np.float32))


def seen(key):
    """what can be seen from the runs, so that the far sides of the mountains cost no download: rays from points on the trails over the heights at 20 m"""
    import ground; G = ground.use(key); N = 2048; X, Y = corner(key, MID)
    h = np.load(f'{WORK}/{key}/mid_h.npy').reshape(N // 2, 2, N // 2, 2).max((1, 3)); D = G.dem(); rng = np.random.default_rng(2); P = [(x, z) for t in G.trails(D) for x, z in t['p'][::3]]; P = [P[i] for i in rng.permutation(len(P))[:190]] + [q for n, t, p in G.lifts() for q in (p[0], p[-1])][:60]
    out = np.zeros((N // 2, N // 2), bool); r = [30.]
    while r[-1] < 27000: r.append(r[-1] + max(16, r[-1] * .004))
    r = np.array(r, np.float32); a = np.linspace(0, 2 * np.pi, 3600, endpoint=False, dtype=np.float32)
    for x, z in P:
        if not (0 < x < G.W and 0 < z < G.H): continue
        e = float(D[int(z / G.R), int(x / G.R)]) + 9; I = ((x + G.X0 - X + np.sin(a)[:, None] * r) / 20).astype(np.int32); J = ((Y - G.Z0 + z + np.cos(a)[:, None] * r) / 20).astype(np.int32); ok = (I >= 0) & (J >= 0) & (I < N // 2) & (J < N // 2); I[~ok] = 0; J[~ok] = 0
        t = np.where(ok, (h[J, I] - e) / r, -9); m = np.maximum.accumulate(t, 1); v = ok & (t > m - .004); out[J[v], I[v]] = True
    out = nd.binary_dilation(nd.binary_closing(out, iterations=2), iterations=3); np.save(f'{WORK}/{key}/mid_vis.npy', out); print(key, 'seen', out.mean().round(3))


def files(key):
    import ground; G = ground.use(key); N, R = SIZE[MID]; FN, FR = SIZE[FAR]; X, Y = corner(key, MID); FX, FY = corner(key, FAR); L = lambda n: np.load(f'{WORK}/{key}/{n}.npy')
    q = np.round(L('far_h')).astype(np.int64); G.png(G.coded(q), 'far_height'); hm = L('mid_h'); vis = np.repeat(np.repeat(L('mid_vis'), 2, 0), 2, 1)
    J, I = np.mgrid[0:N, 0:N]; u = (X + (I + .5) * R - FX) / FR - .5; v = (FY - (Y - (J + .5) * R)) / FR - .5; res = hm - nd.map_coordinates(q.astype(np.float32), [v, u], order=1); e = np.minimum(np.minimum(I, N - 1 - I), np.minimum(J, N - 1 - J)); win = smooth(.25, .85, nd.gaussian_filter(vis.astype(np.float32), 6)) * smooth(2, 45, e); st = HILL[key].get('mid', .3)
    print('left over', np.percentile(res[vis], [0, .1, 50, 99.9, 100]).round(1), 'room for', round(127 * st, 1)); r8 = np.clip(np.round(res * win / st) + 128, 0, 255).astype(np.int64); d = np.diff(r8, axis=1, prepend=0); G.png((d & 255).astype('uint8'), 'mid_height')
    c, rk, t = L('mid_con'), L('mid_rock'), L('mid_tone'); wet, fw = L('mid_wet') > .5, L('far_wet') > .5; lake = HILL[key].get('lakes'); k = np.clip(.5 + .5 * c - .5 * rk, .11 if lake else 0, 1); k = np.where(vis, k, nd.gaussian_filter(k, 25)); k = np.where(wet, 0, k) if lake else k; t = np.where(vis, .2 + .8 * t, 0.).reshape(N // 2, 2, N // 2, 2).mean((1, 3)); fc, fr = L('far_con'), L('far_rock'); fk = nd.zoom(np.where(fw, 0, np.clip(.5 + .5 * fc - .5 * fr, .11, 1)) if lake else np.clip(.5 + .5 * fc - .5 * fr, 0, 1), (N // 2) / FN, order=1, grid_mode=True, mode='nearest')
    im = np.zeros((N + N // 2, N), np.float32); im[:N] = k; im[N:, :N // 2] = t; im[N:, N // 2:] = fk; G.grey(im, 'cover', 74); x, z = X - G.X0, G.Z0 - Y; fx, fz = FX - G.X0, G.Z0 - FY
    print(f'  far: {{ x0: {fx:.0f}, z0: {fz:.0f}, size: 80000, n: 1600, step: 1 }}, mid: {{ x0: {x:.0f}, z0: {z:.0f}, r: 10, n: 2048, step: {st} }},'); [print('  ', f, os.path.getsize(f'{G.OUT}/{f}') // 1024, 'KB') for f in ('far_height.png', 'mid_height.png', 'cover.webp')]


if __name__ == '__main__':
    t0 = time.time()
    for s in sys.argv[2:]: dict(heights=heights, seen=seen, cover=cover, files=files)[s](sys.argv[1])
    print(round(time.time() - t0), 's')

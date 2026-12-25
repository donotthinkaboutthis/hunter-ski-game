"""Ribs and gullies for a mountain that only has the 30 m survey of the satellites, read off the 10 m winter picture. An estimate, not a survey: snow that is brighter than
the smooth hill would make it leans to the sun, and where rock shows it stands out of the snow, because the wind keeps ribs bare and fills the gullies between them.
Works on the heights of wide.py, before the snow is laid on.   usage: python3 tools/hill/relief.py <key>"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hills import HILL, WORK
from wide import CI, MID, SHADE, SNOW, corner, shadow, smooth, sun


def relief(h, s, az, el, rock, wet, road, r=10.):
    """metres to add to the smooth heights h. s: the four bands of the picture as shares of white; road: tar and gravel, which are dark without being rock"""
    ci, sl = sun(h, r, az, el); sh = shadow(h, r, az, el); sno = np.stack([np.interp(ci, CI, k) for k in SNOW[:3]]).mean(0); lum = s[:3].mean(0); bare = nd.gaussian_filter(rock, 2.); dark = nd.gaussian_filter((lum < .55 * sno).astype(np.float32), 1.5)
    # snow in the sun: how much more or less than the smooth hill it shines, as a lean towards the sun in radians
    ok = (1 - smooth(.05, .5, sh)) * (1 - smooth(.25, .75, bare)) * smooth(.12, .35, ci); f = np.log(np.clip(lum / np.maximum(sno, .05), .3, 2.)); w = nd.gaussian_filter(ok, 9) + 1e-3; f = f - nd.gaussian_filter(f * ok, 9) / w; slope = np.clip(f, -.5, .5) * ok * np.maximum(ci, .2) / np.sqrt(np.maximum(1 - ci ** 2, .1))
    # the lean is known along the light only. Waves that run across it are left out, and so are those longer than the survey itself resolves
    n = h.shape[0]; ky, kx = np.meshgrid(np.fft.fftfreq(n, r) * 2 * np.pi, np.fft.rfftfreq(n, r) * 2 * np.pi, indexing='ij'); a = np.radians(az); k = np.hypot(kx, ky); ks = kx * np.sin(a) - ky * np.cos(a); L = 2 * np.pi / np.maximum(k, 1e-6); win = (1 - smooth(160, 360, L)) * smooth(18, 34, L)
    lean = np.fft.irfft2(np.fft.rfft2(slope) * win * (1j * ks) / (ks ** 2 + (.2 * k) ** 2 + 1e-9), (n, n))
    # rock and snow: a rib stands as far above the snow as the hill is steep
    tall = np.clip(rock * .8 + .4 * smooth(.95, .45, lum / np.maximum(sno * (1 - sh) + SHADE[:3].mean() * sh, .05)), 0, 1); band = lambda q: nd.gaussian_filter(q, .7) - nd.gaussian_filter(q, 7); rib = band(tall) * (2.5 + 13 * smooth(.30, 1.0, sl)) * smooth(.08, .30, bare + dark * .3)
    z = np.clip(lean, -9, 9) * (1 - smooth(.30, .75, bare)) + rib; z *= smooth(.10, .26, sl) * .85 + .15; dry = nd.distance_transform_edt(~wet) * r; off = nd.distance_transform_edt(~road) * r; return (z * smooth(20, 90, dry) * smooth(8, 32, off)).astype(np.float32)


def flow(a, h, n=7):
    """a drawn out along the way water would take, n cells up and down: ribs and gullies run down a slope, and what does not is speckle in the picture"""
    gz, gx = np.gradient(nd.gaussian_filter(h, 2.)); l = np.hypot(gx, gz) + 1e-6; J, I = np.mgrid[0:h.shape[0], 0:h.shape[1]].astype(np.float32); o, w = a * 1., 1.; at = lambda b, y, x: nd.map_coordinates(b, [y, x], order=1, mode='nearest')
    for d in (-1, 1):
        x, y = I.copy(), J.copy()
        for k in range(1, n + 1): u, v = at(gx / l, y, x), at(gz / l, y, x); x += d * u; y += d * v; f = np.exp(-.5 * (k / (n * .55)) ** 2); o += f * at(a, y, x); w += f
    return (o / w).astype(np.float32)


def shade(h, r, az, el): return sun(h, r, az, el)[0]


def chute(D, line, a, b, w, H, seed=4):
    """a couloir the survey is too coarse to show, cut into the heights D (1 m cells) along a mapped line from a to b metres: a floor of snow w metres to each side and rough walls about H metres high"""
    from scipy.spatial import cKDTree
    p = np.array(line, float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; u = np.arange(0, L[-1], 1.); q = np.stack([np.interp(u, L, p[:, i]) for i in (0, 1)], 1); q = nd.gaussian_filter1d(q, 6, axis=0, mode='nearest'); t = np.gradient(q, axis=0); t /= np.hypot(*t.T)[:, None]
    floor = nd.gaussian_filter1d(nd.map_coordinates(D, [q[:, 1], q[:, 0]], order=1), 28, mode='nearest') - 5; m = slice(max(0, a - 80), b + 80); x0, z0 = np.floor(q[m].min(0) - 90).astype(int).clip(0); x1, z1 = np.minimum(np.ceil(q[m].max(0) + 90).astype(int), (D.shape[1], D.shape[0]))
    J, I = np.mgrid[z0:z1, x0:x1]; far, k = cKDTree(q).query(np.stack([I.ravel(), J.ravel()], 1), workers=-1); far, k = far.reshape(I.shape), k.reshape(I.shape); side = (((I - q[k, 0]) * -t[k, 1] + (J - q[k, 1]) * t[k, 0]) > 0).astype(int); g = np.random.default_rng(seed); wave = lambda s: (lambda v: v / v.std())(nd.gaussian_filter1d(g.normal(size=(2, len(u))), s, axis=1))
    rough = (lambda v: v / v.std())(nd.gaussian_filter(g.normal(size=I.shape), 5)) * .7 + (lambda v: v / v.std())(nd.gaussian_filter(g.normal(size=I.shape), 2)) * .3; foot = (w + 2.2 * wave(14) + 1.2 * wave(5))[side, k]; top = H * np.clip(1 + .28 * wave(22) + .12 * wave(7), .5, 1.7)[side, k]
    old = D[z0:z1, x0:x1]; up = floor[k] + .012 * np.minimum(far, foot) ** 2 + top * smooth(0, 15, far - foot) + rough * 1.6 * smooth(2, 12, far - foot); rim = smooth(17, 62, far - foot); new = np.where(old > up, up + (old - up) * smooth(6, 34, far - foot), up + (old - up) * rim)
    e = smooth(a, a + 60, k) * (1 - smooth(b - 160, b, k)) * (1 - smooth(70, 88, far)); D[z0:z1, x0:x1] = old + (new - old) * e; return D


def crags(D, bare, c=3, seed=6):
    """the grain of steep rock, which no satellite measures: ribs some ten metres apart that run down the face, and knobs on them. D: heights in 1 m cells, bare: share of rock in cells of c metres"""
    n = D.shape[0] // c; h = D[:n * c, :n * c].reshape(n, c, n, c).mean((1, 3)); gz, gx = np.gradient(nd.gaussian_filter(h, 1.5), c); steep = np.hypot(gx, gz); g = np.random.default_rng(seed); wave = lambda s: (lambda v: v / v.std())(nd.gaussian_filter(g.normal(size=(n, n)).astype(np.float32), s))
    z = flow(wave(1.5), h, 7); z = z / z.std() + .45 * flow(wave(3.4), h, 12) * 3 + .35 * wave(1.); rock = nd.gaussian_filter(np.maximum(bare, smooth(.95, 1.25, steep)), 1.5); z = 1.15 * np.clip(z, -2.2, 2.8) * smooth(.45, 1.0, steep) * smooth(.30, .75, rock)
    j, i = np.mgrid[0:n * c, 0:n * c].astype(np.float32); D[:n * c, :n * c] += nd.map_coordinates(z, [(j + .5) / c - .5, (i + .5) / c - .5], order=1, mode='nearest'); print('crags', np.percentile(z[rock > .5], [1, 50, 99]).round(1), 'm on', (rock > .5).mean().round(2)); return D


def roads(key):
    """the cells of the middle map that hold a road"""
    from pyproj import Transformer
    t = Transformer.from_crs(4326, HILL[key]['epsg'], always_xy=True); X, Y = corner(key, MID); im = Image.new('L', (2048, 2048)); d = ImageDraw.Draw(im)
    for q in json.load(open(f'/root/m/ov/{key}/segment.json')):
        if q['sub'] == 'road' and q['cls'] not in ('path', 'footway', 'steps', 'track'): d.line([((x - X) / 10 - .5, (Y - y) / 10 - .5) for x, y in (t.transform(*p[:2]) for p in q['geom']['coordinates'])], fill=1, width=2)
    return np.asarray(im) > 0


if __name__ == '__main__':
    key = sys.argv[1]; P = f'{WORK}/{key}/'; old = P + 'mid_h0.npy'
    if not os.path.exists(old): np.save(old, np.load(P + 'mid_h.npy'))
    h = np.load(old).astype(np.float32); q = json.load(open(P + 'scene.json')); s = np.load(P + 'sat_mid.npy') / 10000.; s = np.where(np.isfinite(s), s, nd.median_filter(np.nan_to_num(s, nan=.5), (1, 5, 5))); z = relief(h, s, q['az'], q['el'], np.load(P + 'mid_rock.npy'), np.load(P + 'mid_wet.npy') > .5, roads(key)); z = 1.4 * flow(z, h); np.save(P + 'relief.npy', z); np.save(P + 'mid_h.npy', h + z)
    print(key, 'relief', np.percentile(z, [.5, 5, 25, 50, 75, 95, 99.5]).round(1)); x, y, w, d = HILL[key]['box']; R = HILL[key]['res']; X, Y = corner(key, MID); D = np.load(P + 'dem.npy', mmap_mode='r'); o = np.empty(D.shape, np.float32); c = nd.spline_filter(z.astype(np.float64), order=3)
    for j in range(0, D.shape[0], 500):
        a, b = np.mgrid[j:min(j + 500, D.shape[0]), 0:D.shape[1]].astype(np.float32); o[j:j + 500] = D[j:j + 500] + nd.map_coordinates(c, [(Y - y + (a + .5) * R) / 10 - .5, (x - X + (b + .5) * R) / 10 - .5], order=3, prefilter=False)
    import ground; G = ground.use(key); J, I = np.mgrid[0:D.shape[0] // 3, 0:D.shape[1] // 3].astype(np.float32); bare = nd.map_coordinates(np.load(P + 'mid_rock.npy'), [(Y - y + (J + .5) * 3 * R) / 10 - .5, (x - X + (I + .5) * 3 * R) / 10 - .5], order=1)
    if HILL[key].get('chutes'):
        T = G.trails(np.load(P + 'dem.npy'))
        for n, a, b, wide, H in HILL[key]['chutes']: o = chute(o, next(t['p'] for t in T if t['n'] == n), a, b, wide, H)
    np.save(P + 'dem2.npy', crags(o, bare))
    # how much of the picture's own light and shade the hill explains, before and after
    lum = s[:3].mean(0); v = (slice(700, 1350), slice(700, 1350)); hp = lambda a: a - nd.gaussian_filter(a, 9); m = np.load(P + 'mid_rock.npy')[v] < .3; g = lambda t: np.corrcoef(hp(shade(t, 10., q['az'], q['el']))[v][m], hp(lum)[v][m])[0, 1].round(3); print('light and shade of open snow against the picture: smooth hill', g(h), 'with relief', g(h + z))

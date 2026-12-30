"""The true width of the trails and the true woods of one mountain, from the laser survey: rewrites mask.png, trees.png and the trail lines and tree count in mountain.json,
and nothing else. Run after build_data.py.   usage: python3 tools/edges.py [folder of the mountain's data]

What it does, and what to carry over to another mountain:
 1 a cell of one metre is woods where the laser hit something above 2.2 m. Under a lift only where most of the hits are up there, so that a cable is no hedge.
 2 groomed snow is the open snow that can be reached from a trail line without crossing trees. Nothing is closed or rounded: strips and islands of trees stay.
 3 trail lines slide to the middle of their own opening.
 4 a tree stands under each crown top. Then the crowns themselves are filled, from the edge inwards, so that the wood ends where the real one ends: the trunk of
   the last row stands one crown radius inside. Before, the last row stood 8 to 12 m back and every run looked half as wide again as it is.
 5 conifer or hardwood: near infrared less red of a leafless winter day, divided by the share of the cell that is under trees. Snow has as much of one as of the other
   and so drops out, which lets narrow strips be read as well."""
import json, sys
import numpy as np, rasterio
from PIL import Image, ImageDraw
from pyproj import Transformer
from rasterio.windows import from_bounds
from scipy import ndimage as nd
from shapely.geometry import shape
W0 = '/root/w/'; OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/user/hunter-ski-game/mountains/hunter/data/'
X0, Y0, W, H = 562600, 4671600, 3000, 2400
flip = lambda a: a[::-1]  # everything here has row 0 in the north, as in the game
chm = flip(np.load(W0 + 'dem/chm05.npy')).astype(np.float32); dem = flip(np.load(W0 + 'dem/dem1.npy')); pts = np.load(W0 + 'dem/veg1.npz')
ski = json.load(open(W0 + 'ov/ski.json')); J = json.load(open(OUT + 'mountain.json')); to = lambda r: [(x, H - y) for x, y in r['pts']]
def rast(f): im = Image.new('L', (W, H)); f(ImageDraw.Draw(im)); return np.asarray(im) > 0
tr = Transformer.from_crs(4326, 26918, always_xy=True); houses = []
for r in json.load(open(W0 + 'ov/building.json')):
    g = shape(r['geom']); g = max(g.geoms, key=lambda q: q.area) if g.geom_type == 'MultiPolygon' else g; houses.append([(x - X0, H - (y - Y0)) for x, y in (tr.transform(*q[:2]) for q in g.exterior.coords)])
house = nd.binary_dilation(rast(lambda d: [d.polygon(p, fill=1) for p in houses]), iterations=2)
lift = rast(lambda d: [d.line(to(r), fill=1, width=13) for r in ski if r['kind'] == 'lift'])
posts = rast(lambda d: [d.ellipse([t[0] - 3, t[1] - 3, t[0] + 3, t[1] + 3], fill=1) for t in J['towers']])

# 1 woods or not
c1 = chm.reshape(H, 2, W, 2).max((1, 3)); full = nd.uniform_filter(flip(pts['hi']).astype(np.float32), 3) / np.maximum(nd.uniform_filter(flip(pts['first']).astype(np.float32), 3), .01)
veg = (c1 > 2.2) & ~house & ~posts & ~(lift & (full < .6)); lab, n = nd.label(veg, np.ones((3, 3))); size = np.bincount(lab.ravel()); size[0] = 0; veg = size[lab] >= 4
print('woods %.3f of the square' % veg.mean())

# 3 lines to the middle
far = (nd.distance_transform_edt(~(veg | house)) - nd.distance_transform_edt(veg | house)).astype(np.float32); soft = nd.gaussian_filter(far, 2.4); gz, gx = np.gradient(soft); at = lambda a, p: nd.map_coordinates(a, [p[:, 1] - .5, p[:, 0] - .5], order=1, mode='nearest')
glade = []; was = []; now = []; T = []
for r in ski:
    if r['kind'] == 'piste' and r['name']: T.append(dict(n=r['name'], d=r['diff'], p=to(r)))
assert [t['n'] for t in T] == [t['n'] for t in J['trails']]
for t, old in zip(T, J['trails']):
    p = np.array(t['p'], float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; n = max(2, int(L[-1] / 9) + 1); u = np.linspace(0, L[-1], n); o = np.stack([np.interp(u, L, p[:, k]) for k in (0, 1)], 1); inn = ((o > 1) & (o < [W - 1, H - 1])).all(1)
    if not inn.any() or (at(far, o[inn]) < 0).mean() > .5: glade.append(t['n']); old['p'] = [[round(x, 1), round(z, 1)] for x, z in t['p']]; continue  # a glade: the line is the edge of an area or runs between the trees
    q = o.copy(); held = at(far, o) > 5; held[1:-1] = False; held |= ~inn
    for _ in range(160):
        c = at(soft, q); g = np.stack([at(gx, q), at(gz, q)], 1); v = q + g * np.clip((17 - c) / 17, 0, 1.4)[:, None] * 1.1; m = v.copy(); m[1:-1] = v[1:-1] * .5 + (v[:-2] + v[2:]) * .25; e = m - o; d = np.hypot(*e.T); m = o + e * np.minimum(1, 24 / np.maximum(d, 1e-6))[:, None]; q = np.where(held[:, None], o, m)
    was.append(at(far, o[inn])); now.append(at(far, q[inn])); keep = [0, n - 1]; todo = [(0, n - 1)]
    while todo:
        a, b = todo.pop(); f = q[b] - q[a]; l = max(np.hypot(*f), 1e-6)
        if b - a > 1: h = np.abs((q[a + 1:b] - q[a]) @ np.array([-f[1], f[0]])) / l; k = int(h.argmax())
        if b - a > 1 and h[k] > .6: keep.append(a + 1 + k); todo += [(a, a + 1 + k), (a + 1 + k, b)]
    t['p'] = [tuple(q[i]) for i in sorted(keep)]; old['p'] = [[round(float(x), 1), round(float(z), 1)] for x, z in t['p']]
was, now = np.concatenate(was), np.concatenate(now); print('glades', glade, ' share of the lines closer than 4 m to a tree: %.3f before, %.3f now' % ((was < 4).mean(), (now < 4).mean()))

# 2 groomed: what a wide machine reaches from the line through open snow, and no further past the end of a line than it is wide there
runs = [t for t in T if t['n'] not in glade]; line = rast(lambda d: [d.line(t['p'], fill=1, width=3) for t in runs]); opened = ~veg & ~house
wide = nd.binary_opening(opened, nd.iterate_structure(nd.generate_binary_structure(2, 1), 3)) | (opened & nd.binary_dilation(line, iterations=3)); reach = nd.binary_dilation(line & wide, nd.generate_binary_structure(2, 1), iterations=1)
for i in range(46): reach = nd.binary_dilation(reach, nd.generate_binary_structure(2, 1 + i % 2)) & wide
near, (jz, jx) = nd.distance_transform_edt(~line, return_indices=True); ends = np.zeros((H, W), bool)
for t in runs:
    for a in (t['p'][0], t['p'][-1]):
        x, z = a
        if not (0 <= x < W and 0 <= z < H): continue
        meet = min((np.hypot(x - np.interp(np.linspace(0, len(o['p']) - 1, 400), range(len(o['p'])), [q[0] for q in o['p']]), z - np.interp(np.linspace(0, len(o['p']) - 1, 400), range(len(o['p'])), [q[1] for q in o['p']])).min() for o in runs if o is not t), default=99)
        if meet > 25: ends[max(0, int(z) - 2):int(z) + 3, max(0, int(x) - 2):int(x) + 3] = True
groom = reach & ~(ends[jz, jx] & (near > 16))
groom = nd.binary_opening(groom, iterations=1); g1 = np.clip(nd.gaussian_filter(groom.astype(np.float32), .8), 0, 1)
bumps = np.asarray(Image.open(OUT + 'mask.png'))[..., 2]; canopy = np.clip(nd.gaussian_filter(veg.astype(np.float32), 1.3), 0, 1)
half = lambda a: (np.clip(a.reshape(H // 2, 2, W // 2, 2).mean((1, 3)), 0, 1) * 255).astype(np.uint8); G = half(g1)
bumps = np.minimum(bumps, (nd.gaussian_filter(G / 255., 1) * 255 + .5).astype(np.uint8)); Image.fromarray(np.stack([G, half(canopy), bumps], -1)).save(OUT + 'mask.png', optimize=True); print('groomed %.1f ha' % (groom.sum() / 1e4))

# 4 trees. Tops first, the window as wide as a crown of that height
C = np.where(np.kron(veg, np.ones((2, 2), bool)), chm, 0); C[C > 38] = 0; s0 = nd.gaussian_filter(C, .8); s1 = nd.gaussian_filter(C, 1.3); small = (s0 == nd.maximum_filter(s0, 5)) & (s0 > 1.8) & (s0 < 9); tall = (s1 == nd.maximum_filter(s1, 7)) & (s1 >= 9)
iz, ix = np.nonzero(small | tall); hh = nd.maximum_filter(C, 5)[iz, ix]; rad = lambda h: np.clip(.6 + .135 * h, .9, 3.6)
x, z = ix / 2 + .25, iz / 2 + .25; o = np.argsort(-hh); x, z, hh = x[o], z[o], hh[o]
grid = {}; X, Z, HT = [], [], []
def put(a, b, h, k):
    r = rad(h) * k; i, j = int(a / 4), int(b / 4)
    for u in (i - 1, i, i + 1):
        for v in (j - 1, j, j + 1):
            for p, q, w in grid.get((u, v), ()):
                if (p - a) ** 2 + (q - b) ** 2 < max(r, w * k) ** 2: return False
    grid.setdefault((i, j), []).append((a, b, rad(h))); X.append(a); Z.append(b); HT.append(h); return True
for a, b, h in zip(x, z, hh): put(a, b, h, .85)
tops = len(X); rng = np.random.default_rng(7)
# crowns with no trunk under them: the ring that lies one radius inside the edge first, then the rest
v2 = np.kron(veg, np.ones((2, 2), bool)); inside = nd.distance_transform_edt(v2) / 2; hm = nd.maximum_filter(C, 7); R = rad(hm); ring = v2 & (inside >= np.minimum(R * .72, 2.4)) & (inside < np.minimum(R * .72, 2.4) + .8)
for m, k in ((ring, 1.12), (v2 & (inside >= 1.2), 1.9)):
    b, a = np.nonzero(m); s = rng.permutation(len(a))
    for i in s: put(a[i] / 2 + .25, b[i] / 2 + .25, float(hm[b[i], a[i]]) * rng.uniform(.80, 1.0), k)
x, z, h = np.array(X), np.array(Z), np.array(HT); keep = (h > 2) & (x > .5) & (z > .5) & (x < W - .5) & (z < H - .5); x, z, h = x[keep], z[keep], h[keep]
print('trees', len(x), 'of them crown tops', tops, 'height', np.percentile(h, [5, 25, 50, 75, 95]).round(1))

# 5 which kind
def band(n):
    with rasterio.open(W0 + f'sat/{n}.tif') as r: return r.read(1, window=from_bounds(X0, Y0, X0 + W, Y0 + H, r.transform), out_shape=(H // 10, W // 10)).astype(np.float32)
red, nir = band('B04'), band('B08'); cov = veg.reshape(H // 10, 10, W // 10, 10).mean((1, 3)); g = lambda a, s: nd.gaussian_filter(a, s)
leaf = g((nir - red) * (cov > .12), .6) / np.maximum(g(cov * (cov > .12), .6), .08)      # near infrared less red of the trees alone
dark = g(red * np.clip(cov - .85, 0, 1), 1.5) / np.maximum(g(np.clip(cov - .85, 0, 1), 1.5), 1e-3); ndvi = leaf / np.maximum(leaf + 2 * np.clip(dark, 300, 3000), 1); pure = np.clip((cov - .8) / .2, 0, 1); own = (nir - red) / np.maximum(nir + red, 1); ndvi = np.where(g(np.clip(cov - .85, 0, 1), 1.5) > .01, ndvi, leaf / 4000); score = pure * own + (1 - pure) * ndvi
share = np.clip((score - .15) / .23, 0, 1); share = share * share * (3 - 2 * share); share = .03 + .94 * share
f = lambda a, s=0: nd.map_coordinates(a, [z / 10 - .5, x / 10 - .5], order=1, mode='nearest'); grow = nd.gaussian_filter(rng.normal(size=(H // 4, W // 4)), 1.6); grow /= grow.std(); u = nd.map_coordinates(grow, [z / 4 - .5, x / 4 - .5], order=1, mode='nearest')
from scipy.stats import norm
kind = (.6 * u + .8 * rng.normal(size=len(x)) < norm.ppf(f(share))).astype(np.uint8)  # conifers come in groups
hi = dem[np.clip(z.astype(int), 0, H - 1), np.clip(x.astype(int), 0, W - 1)]
for a, b in ((450, 650), (650, 850), (850, 950), (950, 1300)): m = (hi >= a) & (hi < b); print('  %d to %d m: %d trees, %.0f %% conifers, median %.1f m' % (a, b, m.sum(), 100 * kind[m].mean(), np.median(h[m])) if m.any() else '')
o = np.lexsort((x, (H - z) // 50)); n = len(x); q = np.stack([np.round(x * 20), np.round(z * 20)], 1).astype(np.uint16)[o]
raw = np.stack([q[:, 0] >> 8, q[:, 0] & 255, q[:, 1] >> 8, q[:, 1] & 255, np.clip(h * 6, 0, 255).astype(int)[o], kind[o]], 1).astype(np.uint8); rows = int(np.ceil(n * 2 / 1024)); img = np.zeros((rows * 1024, 3), np.uint8); img[:n * 2] = raw.reshape(-1, 3); Image.fromarray(img.reshape(rows, 1024, 3)).save(OUT + 'trees.png', optimize=True)
J['trees'] = n; json.dump(J, open(OUT + 'mountain.json', 'w'), separators=(',', ':'), ensure_ascii=False)

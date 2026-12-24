"""Turns the survey of Breckenridge into the files the game loads: ground, masks, trees, trails, lifts and buildings.
Local frame in metres: x east and z south from UTM 13N 403900, 4373100. Row 0 of every picture is the north edge.
usage: python3 tools/breckenridge/ground.py <work dir> <tmp dir> <data dir> masks|height|rock|trees|files
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from roofs import wings

W0, TMP, OUT, STEP = sys.argv[1:5]; W, H, C = 6600, 6090, 3; X0, Z0 = 403900, 4373100; NX, NZ = W // C, H // C
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
save = lambda n, a: np.save(f'{TMP}/{n}.npy', a)
load = lambda n: np.load(f'{TMP}/{n}.npy')
cells = lambda a: a.reshape(NZ, C, NX, C).mean((1, 3))
dem = lambda: np.load(W0 + '/dem/dem1_wide.npy', mmap_mode='r')[1010:7100, 1000:7600][::-1].astype(np.float32)
crowns = lambda: np.load(W0 + '/dem/chm05.npy', mmap_mode='r')[20:12200][::-1]
raw = json.load(open(W0 + '/ov/raw_ski.json')); at = lambda p: [(x - X0, Z0 - y) for x, y in p]

# groomed although the map calls them difficult, and the runs that are left to grow bumps
GROOMED = {'Cimarron', 'Spruce', "Rounder's", 'Crystal', 'Centennial', 'Doublejack', "Duke's Run", 'American', 'Volunteer', 'Upper 4 O\'Clock', 'Sundown', 'Peerless', 'Flapjack', 'Wanderlust', 'Northstar'}
BUMPS = {'Goodbye Girl', 'Mach 1', 'Tiger', 'Southern Cross', 'Devils Crotch', 'Hades', 'Inferno', 'Purgatory', 'Mine Shaft', 'Mustang', 'Dark Rider', 'Blackhawk', 'Spitfire', 'Corsair', 'High Anxiety', 'Boreas', 'Little Johnny', "Callie's Alley", 'Frosty\'s Freeway', 'Lower Psychopath', 'Psychopath', 'Rendezvous', 'Tunnel', 'Shock', 'Adios', 'Tom\'s Mom', 'Toms Baby', 'Sizzler', 'Trinity', 'Quiver', 'Elan', 'Bronc', 'Grits', 'E Lift Line'}
WILD = {'backcountry', 'mogul'}


def trails(D):
    """named or not, every downhill line, with its top first"""
    o = []
    for _, k, g, n, t, p in raw:
        if k != 'piste' or g != 'LineString' or t.get('piste:type') not in ('downhill', 'snow_park'): continue
        if t['piste:type'] == 'snow_park': n, t = 'El Dorado Terrain Park', {'piste:difficulty': 'easy'}  # the one park that is mapped on its own
        n = n and n.replace(' Terrain Park & Pipe', '')  # Freeway has had no pipe for years
        q = at(p); hh = [float(D[min(H - 1, max(0, int(z))), min(W - 1, max(0, int(x)))]) for x, z in (q[0], q[-1])]
        if hh[0] < hh[1]: q = q[::-1]
        d = {'novice': 'easy', 'extreme': 'expert'}.get(t.get('piste:difficulty'), t.get('piste:difficulty')); g = t.get('piste:grooming'); o.append(dict(n=n, d=d, p=q, groom=g not in WILD and (d in ('easy', 'intermediate') or g == 'classic' or n in GROOMED), bumps=n in BUMPS))
    return o


def paint(lines, width, scale=1.):
    im = Image.new('L', (int(W * scale), int(H * scale))); d = ImageDraw.Draw(im)
    for q in lines: d.line([(x * scale, z * scale) for x, z in q], fill=255, width=max(1, round(width * scale)), joint='curve')
    return np.asarray(im) > 0


def buildings():
    for n, h, lv, p in json.load(open(W0 + '/ov/bld.json')):
        q = at(p)
        if all(4 < x < W - 4 and 4 < z < H - 4 for x, z in q): yield n, h, lv, q


def lifts():
    for _, k, g, n, t, p in raw:
        if k == 'aerial' and g == 'LineString' and t.get('aerialway') != 'goods': yield n, t, at(p)


def masks():
    D = dem(); T = trails(D); c1 = crowns().reshape(H, 2, W, 2).max((1, 3)).astype(np.float32); im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    for _, _, _, q in buildings(): d.polygon(q, fill=255)
    bm = nd.binary_dilation(np.asarray(im) > 0, iterations=2); wide = {'gondola': 12, 'chair_lift': 11, 't-bar': 6, 'platter': 5, 'magic_carpet': 4}; lm = np.zeros((H, W), bool)
    for n, t, q in lifts(): lm |= paint([q], wide[t['aerialway']])
    veg = np.where(bm | lm, 0, c1); veg = np.where(nd.median_filter((veg > 2.).astype(np.uint8), 3) > 0, veg, 0); save('veg', veg.astype(np.float16)); save('built', bm); save('cable', lm)
    # groomed snow: open ground on both sides of a groomed line, as far as the edge of the woods. Where there are no woods a groomer makes some passes
    op = nd.gaussian_filter((veg < 2).astype(np.float32), 1.5); edge = nd.distance_transform_edt(nd.gaussian_filter((veg > 2).astype(np.float32), 2.5) < .35).astype(np.float32); G = [t['p'] for t in T if t['groom']]; line = paint(G, 2)
    dl, (jj, ii) = nd.distance_transform_edt(~line, return_indices=True); e = nd.maximum_filter(edge, 9)[jj, ii]; reach = np.where(e > 42, 24, np.clip(e * 1.55 + 5, 11, 44)); gm = (op > .6) & (dl < reach) & ~bm
    lab, _ = nd.label(gm); keep = np.unique(lab[line & gm]); gm = np.isin(lab, keep[keep > 0]); gm = nd.binary_opening(nd.binary_closing(gm, iterations=3), iterations=2); groom = np.clip(nd.gaussian_filter(gm.astype(np.float32), 1.8), 0, 1)
    sm = nd.gaussian_filter(D, 8); gz, gx = np.gradient(sm); slope = np.hypot(gx, gz); del sm, gz, gx
    bumps = paint([t['p'] for t in T if t['bumps']], 34) & (op > .6) & (slope > .22) & (groom < .5) & ~bm; mog = nd.gaussian_filter(bumps.astype(np.float32), 4)
    save('groom', cells(groom).astype(np.float32)); save('bumps', cells(mog).astype(np.float32)); save('canopy', cells(np.clip(nd.gaussian_filter((veg > 3).astype(np.float32), 2.2), 0, 1)).astype(np.float32)); save('groom1', groom.astype(np.float16)); print('groomed', float(groom.mean()), 'bumps', float(mog.mean()), 'canopy', float((veg > 3).mean()))


def height():
    """the snow surface: the survey with winter laid over it. Groomed runs are smoothed hardest, and boulders above the woods fill in"""
    D = dem(); g = nd.gaussian_filter(load('groom1').astype(np.float32), 3); s1 = nd.gaussian_filter(D, 1.7); s2 = nd.gaussian_filter(D, 3.2); s = cells(s1 * (1 - g) + s2 * g) + .5; r1 = nd.gaussian_filter(D, 1.2); gz, gx = np.gradient(r1)
    # cliffs hold no snow and stay sharp: there the grid is worked out so that the spline the game draws goes through the survey
    k = nd.gaussian_filter(smooth(.80, 1.15, cells(np.hypot(gx, gz))), 1.2); e = nd.spline_filter(cells(nd.gaussian_filter(D, .7)), order=3, mode='nearest'); s = s * (1 - k) + (e + .1) * k; save('snow', s.astype(np.float32)); print('height', s.min(), s.max(), 'cliffs', k.mean()); save('steep', cells(np.hypot(gx, gz)).astype(np.float32)); save('rough', cells(np.abs(D - s2)).astype(np.float32)); bump = cells(D - nd.gaussian_filter(D, 9)); save('bulge', bump.astype(np.float32))


def grid(n):
    """a map of far.py (10 m cells from 396960, 4380240) laid on the 3 m cells of the resort"""
    a = load(n); j, i = np.mgrid[0:NZ, 0:NX].astype(np.float32); return nd.map_coordinates(a, [(4380240 - Z0 + (j + .5) * C) / 10 - .5, (X0 - 396960 + (i + .5) * C) / 10 - .5], order=1)


def rock():
    """bare rock: cliffs too steep to hold snow, what the satellite saw dark above the woods, and the humps the wind keeps clean on the high ridges"""
    s = load('snow'); st, bu, can, gr = load('steep'), load('bulge'), load('canopy'), load('groom'); sat = grid('mid_rock') * smooth(3430, 3560, s); r = np.random.default_rng(3); n = sum(nd.gaussian_filter(r.normal(size=s.shape).astype(np.float32), q) * q * 3.54 * k for q, k in ((1, .5), (3, .35), (9, .25)))
    high = smooth(3560, 3800, s); lap = nd.gaussian_filter(s, 12); wind = high * smooth(.6, 3.2, s - nd.gaussian_filter(s, 40)) # crests stand above what lies round them
    v = smooth(.86, 1.22, st + .10 * n) + smooth(.30, .80, sat * 1.25 + bu * .8 * high + .16 * n) * .95 + wind * smooth(.18, .75, bu * 1.5 + .22 * n + .15) * .9
    v = np.clip(v, 0, 1) * (1 - np.clip(can * 1.1, 0, .85)) * (1 - smooth(.05, .3, gr)); v = smooth(.18, .80, nd.gaussian_filter(v, .45)); save('rock', v.astype(np.float32)); print('rock', v.mean(), 'above the woods', v[s > 3600].mean())


KINDS = ('spruce', 'lodgepole', 'aspen')


def trees():
    """every crown the laser saw: x, z, height and kind"""
    c = np.asarray(crowns()).astype(np.float32); v = load('veg') > 2; g = nd.gaussian_filter(np.where(c > 1.6, c, 0), 1.1); pk = (g == nd.maximum_filter(g, 6)) & (g > 1.6) & np.repeat(np.repeat(v, 2, 0), 2, 1); j, i = np.nonzero(pk); h = nd.maximum_filter(c, 5)[j, i]; x, z = i / 2 + .25, j / 2 + .25; del c, g, pk
    q = (j // 6, i // 6); y = load('snow')[q]; can = nd.uniform_filter(load('canopy'), 5)[q]; con = grid('mid_con')[q]; r = np.random.default_rng(7); f = lambda s: (lambda a: a / a.std())(nd.gaussian_filter(r.normal(size=(NZ, NX)).astype(np.float32), s))
    gz, _ = np.gradient(nd.gaussian_filter(load('snow'), 8), C); north = np.clip(gz * 2.2, -1, 1)[q]  # slopes that fall to the north are moister and keep their spruce
    left = con / np.maximum(can, .15); cut = (can > .4) & (left < .34) & (y < 3300)  # the laser flew in 2016. Where the satellite saw open snow seven years later the wood has been cut
    home = nd.gaussian_filter(cells(load('built').astype(np.float32)), 9)[q]; low = smooth(3180, 3040, y); leaf = low * np.clip(.62 * smooth(.02, .14, home) + smooth(.75, .52, left) * .7 + .8 * smooth(1.5, 2.3, f(14)[q] - .9 * north), 0, .92)  # aspens: by the houses, on dry sunny slopes and where the winter canopy is thin
    pine = smooth(3300, 3130, y + 46 * f(9)[q] + 70 * north); u = r.random(len(x)); u2 = r.random(len(x)); u3 = r.random(len(x))
    k = np.where(u < leaf, 2, np.where(u2 < pine * .94 + .02 * (y < 3300), 1, 0)); keep = (x > 1) & (z > 1) & (x < W - 1) & (z < H - 1) & (y < 3680) & (~cut | (u3 < .04)); a = np.stack([x, z, np.clip(h, 1.6, 32), k], 1)[keep].astype(np.float32); save('trees', a); print(len(a), {n: int((a[:, 3] == m).sum()) for m, n in enumerate(KINDS)}, np.percentile(a[:, 2], [5, 50, 95, 99]))


def chained(T):
    """a run is often mapped in pieces: pieces of one name and grade that meet end to start become one line, the longest first. Later ones carry a mark so that a run gets one sign"""
    near = lambda a, b: np.hypot(a[0] - b[0], a[1] - b[1]) < 16; T = [dict(t) for t in T]; size = lambda t: sum(np.hypot(a[0] - b[0], a[1] - b[1]) for a, b in zip(t['p'], t['p'][1:]))
    while True:
        for a in T:
            b = next((b for b in T if b is not a and a['n'] and b['n'] == a['n'] and b['d'] == a['d'] and near(a['p'][-1], b['p'][0])), None)
            if b: a['p'] = a['p'] + b['p'][1:]; T = [t for t in T if t is not b]; break
        else: break
    T.sort(key=lambda t: -size(t)); had = set()
    for t in T: t['more'] = bool(t['n']) and t['n'] in had; had.add(t['n'])
    return T


def centred(T, posts):
    """mapped lines cut corners through the woods. Each one slides to the middle of its own open snow, at most 24 m, and stays a smooth line"""
    s = 2; im = Image.new('L', (W // s, H // s)); d = ImageDraw.Draw(im); [d.ellipse([x / s - 1, z / s - 1, x / s + 1, z / s + 1], fill=1) for x, z in posts]
    full = ((load('veg') > 2) | load('built')).reshape(H // s, s, W // s, s).any((1, 3)) | (np.asarray(im) > 0); far = (nd.distance_transform_edt(~full) - nd.distance_transform_edt(full)).astype(np.float32) * s; soft = nd.gaussian_filter(far, 1.2); gz, gx = np.gradient(soft, s); at2 = lambda a, p: nd.map_coordinates(a, [p[:, 1] / s - .5, p[:, 0] / s - .5], order=1, mode='nearest')
    was, now = [], []
    for t in T:
        p = np.array(t['p'], float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; n = max(2, int(L[-1] / 9) + 1); u = np.linspace(0, L[-1], n); o = np.stack([np.interp(u, L, p[:, k]) for k in (0, 1)], 1); q = o.copy(); held = at2(far, o) > 5; held[1:-1] = False
        for _ in range(160):
            c = at2(soft, q); g = np.stack([at2(gx, q), at2(gz, q)], 1); v = q + g * np.clip((17 - c) / 17, 0, 1.4)[:, None] * 1.1; m = v.copy(); m[1:-1] = v[1:-1] * .5 + (v[:-2] + v[2:]) * .25; e = m - o; r = np.hypot(*e.T); m = o + e * np.minimum(1, 24 / np.maximum(r, 1e-6))[:, None]; q = np.where(held[:, None], o, m)
        was.append(at2(far, o)); now.append(at2(far, q)); keep = [0, n - 1]; todo = [(0, n - 1)]
        while todo:  # as few points as keep the line within 0.8 m
            a, b = todo.pop(); f = q[b] - q[a]; l = max(np.hypot(*f), 1e-6)
            if b - a > 1: h = np.abs((q[a + 1:b] - q[a]) @ np.array([-f[1], f[0]])) / l; k = int(h.argmax())
            if b - a > 1 and h[k] > .8: keep.append(a + 1 + k); todo += [(a, a + 1 + k), (a + 1 + k, b)]
        t['p'] = [tuple(q[i]) for i in sorted(keep)]
    was, now = np.concatenate(was), np.concatenate(now); print('share of the trail lines closer than 4 m to a tree or a wall:', round(float((was < 4).mean()), 3), 'before,', round(float((now < 4).mean()), 3), 'after'); return T


def coded(q):
    """what a cell adds to the plane through its three neighbours, as two pictures of one byte each: a third of the size of plain heights"""
    a = np.zeros((q.shape[0] + 1, q.shape[1] + 1), np.int64); a[1:, 1:] = q; r = a[1:, 1:] - a[1:, :-1] - a[:-1, 1:] + a[:-1, :-1]; r = np.where(r >= 0, 2 * r, -2 * r - 1) & 65535; return np.concatenate([r >> 8, r & 255]).astype('uint8')


def grey(a, n, q=62): Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('uint8')).convert('RGB').save(f'{OUT}/{n}.webp', quality=q, method=6)


def png(a, n):
    """no row filters: the values are differences already"""
    import struct, zlib
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d)); h, w = a.shape; raw = np.zeros((h, w + 1), np.uint8); raw[:, 1:] = a
    open(f'{OUT}/{n}.png', 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 0, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw.tobytes(), 9)) + ch(b'IEND', b''))


TILE = 64


def files():
    png(coded(np.round((load('snow') - 2850) / .03).astype(np.int64)), 'height'); grey(load('groom'), 'groom', 72); grey(load('canopy'), 'canopy', 58); grey(load('bumps'), 'bumps', 70); grey(load('rock'), 'rock', 74)
    # trees by squares of 64 m, sorted from north to south inside each: steps south, places east, and height with kind in one byte. Numbers per square stand in front
    a = load('trees'); tx, tz = W // TILE + 1, H // TILE + 1; x, z = np.round(a[:, 0] * 4).astype(int), np.round(a[:, 1] * 4).astype(int); t = (z // (TILE * 4)) * tx + x // (TILE * 4); o = np.lexsort((z, t)); x, z, t, a = x[o] % 256, z[o] % 256, t[o], a[o]; n = np.bincount(t, minlength=tx * tz)
    dz = np.diff(z, prepend=0); first = np.r_[True, t[1:] != t[:-1]]; dz = np.where(first, z, dz); hk = np.clip(np.round((a[:, 2] - 1.5) * 2), 0, 63).astype(int) * 4 + a[:, 3].astype(int); w = 2048; pad = lambda v: np.pad(v, (0, -len(v) % w)).reshape(-1, w).astype('uint8')
    png(np.concatenate([pad(n >> 8), pad(n & 255), pad(dz), pad(x), pad(hk)]), 'trees')
    D = dem(); hh = lambda p: float(D[min(H - 1, max(0, int(p[1]))), min(W - 1, max(0, int(p[0])))]); r1 = lambda q: [[round(float(a), 1), round(float(b), 1)] for a, b in q]; inside = lambda q: all(0 < a < W and 0 < b < H for a, b in q)
    J = dict(trees=len(a), trails=[], bowls=[], lifts=[], towers=[], buildings=[])
    posts = [at([p[0] if isinstance(p[0], (list, tuple)) else p])[0] for _, k, g, n, t, p in raw if k == 'aerial' and g == 'Point' and t.get('aerialway') == 'pylon']
    for q in centred(chained(trails(D)), [p for p in posts if inside([p])]):
        if q['n'] or q['d'] and len(q['p']) > 2: J['trails'].append(dict(n=q['n'] or '', d={'expert': 'expert', 'advanced': 'advanced'}.get(q['d'], q['d']), g=int(q['groom']), p=r1(q['p']), **(dict(more=1) if q['more'] else {})))
    for _, k, g, n, t, p in raw:
        if k == 'piste' and g == 'Polygon' and t.get('piste:type') == 'downhill': J['bowls'].append(dict(n=n, d='expert' if t.get('piste:difficulty') == 'extreme' else t.get('piste:difficulty'), p=r1(at(p[0] if isinstance(p[0][0], (list, tuple)) else p))))
    for n, t, q in lifts():
        if hh(q[0]) > hh(q[-1]): q = q[::-1]
        J['lifts'].append(dict(n=n, k=t['aerialway'], s=int(t.get('aerialway:occupancy', 0) or 0), p=r1(q)))
    J['towers'] = r1([p for p in posts if inside([p])]); chm = crowns(); im = Image.new('L', (W * 2, H * 2))
    S = 4; im = Image.new('L', (W // S, H // S)); d = ImageDraw.Draw(im); [d.line([(x / S, z / S) for x, z in q], fill=1) for q in [t['p'] for t in J['trails']] + [t['p'] for t in J['lifts']]]; away = nd.distance_transform_edt(np.asarray(im) == 0) * S; done = [0, 0]
    def tops(x, z): return np.asarray(chm[np.clip((z * 2).astype(int), 0, H * 2 - 1), np.clip((x * 2).astype(int), 0, W * 2 - 1)], np.float32) + D[np.clip(z.astype(int), 0, H - 1), np.clip(x.astype(int), 0, W - 1)]
    for n, h, lv, q in buildings():
        b = [int(min(p[0] for p in q) * 2), int(min(p[1] for p in q) * 2), int(max(p[0] for p in q) * 2) + 2, int(max(p[1] for p in q) * 2) + 2]; m = Image.new('L', (b[2] - b[0], b[3] - b[1])); ImageDraw.Draw(m).polygon([(x * 2 - b[0], z * 2 - b[1]) for x, z in q], fill=1); v = np.asarray(chm[b[1]:b[3], b[0]:b[2]], np.float32)[np.asarray(m)[:chm.shape[0] - b[1], :chm.shape[1] - b[0]] > 0]
        if len(v) < 40: continue
        top, eave = np.percentile(v, 92), np.percentile(v, 22); new = np.median(v) < 2.2; q = q[:-1] if q[0] == q[-1] else q
        if new: top = float(h or 0) or (3.1 * lv + 1.5 if lv else 7.5); eave = top * .62
        y = round(min(hh(p) for p in q), 1); B = dict(n=n, h=round(float(min(top, 40)), 1), e=round(float(np.clip(eave, 2.2, 34)), 1), y=y, p=r1(q)); J['buildings'].append(B); far = min(float(away[min(H // S - 1, int(p[1] / S)), min(W // S - 1, int(p[0] / S))]) for p in q)
        if far > 280 or len(v) < 240: continue
        # wings of the houses near the slopes in tenths of a metre: direction in thousandths, from and to along the ridge, from and to across, ridge and both eaves above y, place of the ridge in hundredths
        B['f'] = round(far); B['w'] = []; done[0] += 1; flat = (lambda x, z: np.full(x.shape, y + top, np.float32)) if new else tops
        for a, s0, s1, t0, t1, k, r, g, m, L in wings(np.array(q), flat):
            if new: k = 's' if s1 - s0 > t1 - t0 else 't'; g = .55; m = .5; r = y + top
            if k == 't': a += np.pi / 2; s0, s1, t0, t1, m = t0, t1, -s1, -s0, 1 - m
            u = q[0][0] * np.cos(a) + q[0][1] * np.sin(a); w = q[0][1] * np.cos(a) - q[0][0] * np.sin(a); W1 = t1 - t0; g = min(g, 1.25)
            if r - y < 2.2: continue
            B['w'].append([round(a * 1000)] + [round(float(f) * 10) for f in (s0 - u, s1 - u, t0 - w, t1 - w, r - y, max(1.8, r - g * m * W1 - y), max(1.8, r - g * (1 - m) * W1 - y))] + [round(m * 100)]); done[1] += 1
    print('taken apart', done); json.dump(J, open(OUT + '/mountain.json', 'w'), separators=(',', ':')); print({k: len(v) if isinstance(v, list) else v for k, v in J.items()}); [print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB') for f in sorted(os.listdir(OUT))]


if __name__ == '__main__': dict(masks=masks, height=height, rock=rock, trees=trees, files=files)[STEP]()

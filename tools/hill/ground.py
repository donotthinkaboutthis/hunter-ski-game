"""Turns the survey of one mountain into the files the game loads: ground, masks, trees, trails, lifts and buildings.
Local frame in metres: x east and z south from the north west corner of its box. Row 0 of every picture is the north edge.
usage: python3 tools/hill/ground.py <key> masks|height|rock|trees|files|bands"""
import hashlib, json, os, re, sys, time
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
from hills import HILL, WORK
from roofs import wings

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
ME = sys.modules[__name__]


def use(key):
    q = HILL[key]; g = globals(); X0, Z0, W, H = q['box']; C, R = q['cell'], q['res']; g.update(KEY=key, Q=q, X0=X0, Z0=Z0, W=W, H=H, C=C, R=R, NX=int(W // C), NZ=int(H // C), NW=int(round(W / R)), NH=int(round(H / R)), F=int(round(C / R)), T0=f'{WORK}/{key}', OUT=os.path.join(HERE, '..', '..', 'mountains', key, 'data'), LINE=q['line'])
    os.makedirs(OUT, exist_ok=True); g['raw'] = json.load(open(f'/root/m/ov/{key}/ski.json')); return ME


save = lambda n, a: np.save(f'{T0}/{n}.npy', a)
load = lambda n: np.load(f'{T0}/{n}.npy')
cells = lambda a: a.reshape(NZ, F, NX, F).mean((1, 3))
gauss = lambda a, m: nd.gaussian_filter(a, m / R)  # m metres
steps = lambda m: max(1, int(round(m / R)))
at = lambda p: [(x - X0, Z0 - y) for x, y in p]


def dem(): return np.load(f'{T0}/{"dem2" if os.path.exists(f"{T0}/dem2.npy") else "dem"}.npy').astype(np.float32)
def crowns(): return np.load(f'{T0}/chm.npy', mmap_mode='r')  # half a metre a cell, centimetres


def pool(a, r0, r1, how):
    """from cells of r0 to cells of r1 metres, also when they do not fit"""
    k = r1 / r0
    if abs(k - round(k)) < 1e-6: k = int(round(k)); return how(a[:a.shape[0] // k * k, :a.shape[1] // k * k].reshape(a.shape[0] // k, k, a.shape[1] // k, k), axis=(1, 3))
    raise ValueError(k)


def plain(n):
    """a trail's name as its sign would have it: without the mapper's remarks, such as (CLOSED FOR 2027), and with Upper and Lower in front. None for what is no name"""
    if not n or n in Q.get('nameless', ()) or re.search(r'chairlift (line|run|access)|gondolar? (upload|download|upper line)|^lot \d|^[\d.]+$', n, re.I) and Q.get('signs') != 'europe': return None
    n = re.sub(r'^Search Ski Areas, Lifts, and Runs ', '', re.sub(r'\s*\((closed|aka|high side|left|right|ap|down, over|helter|currently|sometimes|stillgelegt|itineraire)\b[^)]*\)', '', n, flags=re.I)); return re.sub(r'^(.*\w.*?) - (Upper|Middle|Lower)\b(.*)$', r'\2 \1\3', n).strip() or None


def called(q):
    """the name of a piece the map leaves without one, by where it starts and, if two start there, where it ends"""
    return next((n for n, tops in Q.get('called', ()) for x, z, *end in tops if np.hypot(q[0][0] - x, q[0][1] - z) < 15 and (not end or np.hypot(q[-1][0] - end[0], q[-1][1] - end[1]) < 15)), None)


def inside(q, edge=14.):
    """the parts of a line that lie in the box"""
    from shapely.geometry import LineString, box
    if all(edge < x < W - edge and edge < z < H - edge for x, z in q): return [q]
    g = LineString(q).intersection(box(edge, edge, W - edge, H - edge)); return [list(p.coords) for p in getattr(g, 'geoms', [g]) if p.geom_type == 'LineString' and p.length > 40]


GRADE = {'novice': 'easy', 'extreme': 'expert', 'freeride': 'expert', None: 'intermediate'}
WILD = {'backcountry', 'mogul'}; dice = lambda s: int(hashlib.md5(str(s).encode()).hexdigest()[:6], 16) / 0xffffff


def trails(D):
    """named or not, every downhill line, with its top first"""
    o = []; hh = lambda p: float(D[min(NH - 1, max(0, int(p[1] / R))), min(NW - 1, max(0, int(p[0] / R)))]); euro = Q.get('signs') == 'europe'; skip = Q.get('skip', set())
    for _, k, g, n, t, p in raw:
        if k != 'piste' or g != 'LineString' or t.get('piste:type') not in ('downhill', 'snow_park') or n in skip: continue
        d = t.get('piste:difficulty'); d = GRADE.get(d, d); gr = t.get('piste:grooming'); n = n or (t.get('piste:ref') or t.get('ref') if euro else None); n = plain(Q.get('rename', {}).get(n, n))
        for q in inside(at(p)):
            if hh(q[0]) < hh(q[-1]): q = q[::-1]
            m = n or called(q); e = Q.get('grade', {}).get(m, d)
            L = sum(np.hypot(a[0] - b[0], a[1] - b[1]) for a, b in zip(q, q[1:])); fall = (hh(q[0]) - hh(q[-1])) / max(L, 1); groom = m in Q.get('groomed', ()) or gr not in WILD and m not in Q.get('bumps', ()) and t.get('piste:difficulty') not in ('freeride', 'extreme') and (e in ('easy', 'intermediate') or gr == 'classic' or euro and e == 'advanced')
            o.append(dict(n=m, d=e, p=q, groom=groom, bumps=not groom and (m in Q.get('bumps', ()) or gr == 'mogul' or Q.get('moguls', .55) > dice(m) and e in ('advanced', 'expert') and gr != 'backcountry' and .24 < fall < .62 and L > 130)))
    return o + [dict(n=n, d=d, p=[list(map(float, v)) for v in p], groom=True, bumps=False) for n, d, p in Q.get('drawn', ())]  # a snow park the map has as an area only


def paint(lines, width, scale=None):
    s = scale or 1 / R; im = Image.new('L', (int(round(W * s)), int(round(H * s)))); d = ImageDraw.Draw(im)
    for q in lines: d.line([(x * s, z * s) for x, z in q], fill=255, width=max(1, round(width * s)), joint='curve')
    return np.asarray(im) > 0


def buildings():
    from pyproj import Transformer
    t = Transformer.from_crs(4326, Q['epsg'], always_xy=True)
    for b in json.load(open(f'/root/m/ov/{KEY}/building.json')):
        g = b['geom']; c = g['coordinates']; c = c[0] if g['type'] == 'Polygon' else max((p[0] for p in c), key=len); q = at([t.transform(*p[:2]) for p in c])
        if all(6 < x < W - 6 and 6 < z < H - 6 for x, z in q): yield b['name'], b['height'], b['levels'], q


def lifts():
    for _, k, g, n, t, p in raw:
        if k == 'aerial' and g == 'LineString' and t.get('aerialway') not in ('goods', 'zip_line') and 'stillgelegt' not in (n or ''):
            for q in inside(at(p), 20.): yield plain(Q.get('rename', {}).get(n, n)), t, q


def veg1():
    """height of what grows, R metres a cell, without houses and lifts"""
    c1 = pool(crowns(), .5, R, np.max).astype(np.float32) / 100
    return c1[:NH, :NW]


def newer(T, c1):
    """runs cut after the survey flew: where a groomed line goes deep through the woods with no opening near it, a lane as wide as such runs are"""
    s = 2.; k = steps(s); w = nd.gaussian_filter(pool((c1 > 3).astype(np.float32), R, k * R, np.mean), 1.2) > .45; s = k * R; r = max(1, round(6 / s)); yy, xx = np.mgrid[-r:r + 1, -r:r + 1]; disc = xx ** 2 + yy ** 2 <= r * r; d = nd.distance_transform_edt(~nd.binary_opening(~w, disc)) * s; o = []
    for t in T:
        if not t['groom']: continue
        p = np.array(t['p'], float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; u = np.arange(0, L[-1], 5.); q = np.stack([np.interp(u, L, p[:, i]) for i in (0, 1)], 1); deep = nd.map_coordinates(d, [q[:, 1] / s - .5, q[:, 0] / s - .5], order=0, mode='nearest') > 22; lab, n = nd.label(deep)
        for i in range(1, n + 1):
            j = np.nonzero(lab == i)[0]
            if len(j) >= 10: o.append((q[max(0, j[0] - 9):j[-1] + 10], {'easy': 40, 'intermediate': 36}.get(t['d'], 30)))
    m = np.zeros((NH, NW), bool)
    for v in {v for _, v in o}: m |= paint([q for q, b in o if b == v], v)
    print('  runs newer than the survey', round(sum(len(q) * 5 for q, _ in o) / 1000, 1), 'km of', round(sum(np.hypot(*np.diff(np.array(t['p'], float), axis=0).T).sum() for t in T if t['groom']) / 1000)); return m


def masks():
    D = dem(); T = trails(D); c1 = veg1(); im = Image.new('L', (NW, NH)); d = ImageDraw.Draw(im)
    for _, _, _, q in buildings(): d.polygon([(x / R, z / R) for x, z in q], fill=255)
    bm = nd.binary_dilation(np.asarray(im) > 0, iterations=steps(2)); wide = {'gondola': 12, 'chair_lift': 11, 'mixed_lift': 12, 't-bar': 6, 'j-bar': 5, 'drag_lift': 5, 'platter': 5, 'rope_tow': 4, 'magic_carpet': 4}; lm = np.zeros((NH, NW), bool)
    for n, t, q in lifts():
        if t['aerialway'] in wide: lm |= paint([q], wide[t['aerialway']])
    # the canopy map of the satellites has soft edges: the line of a run that the woods seem to cover is cut free
    own = paint([t['p'] for t in T if t['groom']], Q.get('lane', 7)) | newer(T, c1); veg = np.where(bm | lm | own, 0, c1); veg = np.where(nd.median_filter((veg > 2.).astype(np.uint8), 3) > 0, veg, 0); save('veg', veg.astype(np.float16)); save('built', bm); save('cable', lm)
    # groomed snow: open ground on both sides of a groomed line, as far as the edge of the woods. Where there are no woods a groomer makes some passes
    op = gauss((veg < 2).astype(np.float32), 1.5); edge = nd.distance_transform_edt(gauss((veg > 2).astype(np.float32), 2.5) < .35).astype(np.float32) * R; line = paint([t['p'] for t in T if t['groom']], 2)
    dl, (jj, ii) = nd.distance_transform_edt(~line, return_indices=True); dl *= R; e = nd.maximum_filter(edge, 2 * steps(4) + 1)[jj, ii]; most = Q.get('open', 24); reach = np.where(e > 42, most, np.clip(e * 1.55 + 5, 11, 44)); sm = gauss(D, 8); gz, gx = np.gradient(sm, R); slope = np.hypot(gx, gz); del sm, gz, gx; save('slope', cells(slope).astype(np.float32)); gm = (op > .6) & (dl < reach) & ~bm & (slope < .62)
    lab, _ = nd.label(gm); keep = np.unique(lab[line & gm]); gm = np.isin(lab, keep[keep > 0]); gm = nd.binary_opening(nd.binary_closing(gm, iterations=steps(3)), iterations=steps(2)); groom = np.clip(gauss(gm.astype(np.float32), 1.8), 0, 1)
    bumps = paint([t['p'] for t in T if t['bumps']], 34) & (op > .6) & (slope > .22) & (slope < .75) & (groom < .5) & ~bm; mog = gauss(bumps.astype(np.float32), 4)
    save('groom', cells(groom).astype(np.float32)); save('bumps', cells(mog).astype(np.float32)); save('canopy', cells(np.clip(gauss((veg > 3).astype(np.float32), 2.2), 0, 1)).astype(np.float32)); save('groom1', groom.astype(np.float16)); print('  groomed', groom.mean().round(4), 'bumps', mog.mean().round(4), 'canopy', (veg > 3).mean().round(3), 'trails', len(T), 'groomed lines', sum(t['groom'] for t in T), 'with bumps', sum(t['bumps'] for t in T))


def height():
    """the snow surface: the survey with winter laid over it. Groomed runs are smoothed hardest, and boulders above the woods fill in"""
    D = dem(); g = gauss(load('groom1').astype(np.float32), 3); s1 = gauss(D, 1.7); s2 = gauss(D, 3.2); s = cells(s1 * (1 - g) + s2 * g) + .5; r1 = gauss(D, 1.2); gz, gx = np.gradient(r1, R)
    # cliffs hold no snow and stay sharp: there the grid is worked out so that the spline the game draws goes through the survey
    k = nd.gaussian_filter(smooth(.80, 1.15, cells(np.hypot(gx, gz))), 1.2); e = nd.spline_filter(cells(gauss(D, .7)), order=3, mode='nearest'); s = s * (1 - k) + (e + .1) * k; save('snow', s.astype(np.float32)); print('  height', s.min().round(1), s.max().round(1), 'cliffs', k.mean().round(4)); save('steep', cells(np.hypot(gx, gz)).astype(np.float32)); save('bulge', cells(D - gauss(D, 9)).astype(np.float32))


def ten(n):
    """a map of wide.py (10 m cells) laid on the cells of the resort"""
    from wide import MID, corner
    a = load(n); x, y = corner(KEY, MID); j, i = np.mgrid[0:NZ, 0:NX].astype(np.float32); return nd.map_coordinates(a, [(y - Z0 + (j + .5) * C) / 10 - .5, (X0 - x + (i + .5) * C) / 10 - .5], order=1)


def roads():
    """tar where the snow plough goes, for a mountain that needs no map of trees: main roads 11 m wide and others 6, not where a run crosses them, because there they go through a tunnel"""
    from pyproj import Transformer
    t = Transformer.from_crs(4326, Q['epsg'], always_xy=True); L = [(q['cls'], at([t.transform(*p[:2]) for p in q['geom']['coordinates']])) for q in json.load(open(f'/root/m/ov/{KEY}/segment.json')) if q['sub'] == 'road' and q['geom']['type'] == 'LineString']; big = ('trunk', 'primary', 'secondary')
    m = paint([p for c, p in L if c in big], 11) | paint([p for c, p in L if c in ('service', 'unclassified', 'tertiary', 'residential')], 6); return cells(np.clip(gauss((m & ~paint([p['p'] for p in trails(dem())], 26)).astype(np.float32), .8), 0, 1)).astype(np.float32)


def rock():
    """bare rock: cliffs too steep to hold snow, what the satellite saw dark where nothing grows, and the humps the wind keeps clean on the high ridges"""
    s = load('snow'); st, bu, can, gr = load('steep'), load('bulge'), load('canopy'), load('groom'); L = LINE[1]; ntree = 1 - smooth(.05, .3, nd.uniform_filter(can, 9)); bare = Q['woods'] == 'bare'; sat = ten('mid_rock') * (.5 + .5 * smooth(.16, .46, nd.gaussian_filter(st, 2)) if bare else 1) * np.maximum(smooth(L - 160, L - 30, s), .75 * ntree * smooth(.35, .6, st)); r = np.random.default_rng(3); n = sum(nd.gaussian_filter(r.normal(size=s.shape).astype(np.float32), q * 3 / C) * q * 3.54 * k for q, k in ((1, .5), (3, .35), (9, .25)))
    if Q['woods'] in ('east', 'birch'): save('rock', np.zeros_like(s, np.float32)); return  # a mountain of soil under trees
    high = smooth(L - 30, L + 210, s); wind = high * smooth(.6, 3.2, s - nd.gaussian_filter(s, 120 / C)) # crests stand above what lies round them
    a, b = Q.get('cliff', (.86, 1.22)); v = smooth(a, b, st + .10 * n) + smooth(.30, .80, sat * 1.25 + bu * .8 * high + (.36 * n - .10 if bare else .16 * n)) * .95 + wind * smooth(.18, .75, bu * 1.5 + .22 * n + .15) * Q.get('wind', .9)
    v = np.clip(v, 0, 1) * (1 - np.clip(can * 1.1, 0, .85)) * (1 - smooth(.05, .3, gr)); T = [t for t in trails(dem()) if not t['groom']]; cut = {c[0] for c in Q.get('chutes', ())}; own = cells((paint([t['p'] for t in T], 13) | paint([t['p'] for t in T if t['n'] in cut], 24)).astype(np.float32)); v *= 1 - .9 * smooth(.15, .85, nd.gaussian_filter(own, 1)) # nor along the line of an ungroomed run
    v = smooth(.18, .80, nd.gaussian_filter(v, .45))
    if bare: tar = roads(); save('canopy', tar); v = np.maximum(v * (1 - smooth(.02, .25, nd.maximum_filter(tar, 3))), tar)  # the map of the trees holds the roads
    save('rock', v.astype(np.float32)); print('  rock', v.mean().round(4), 'above the woods', v[s > L].mean().round(3) if (s > L).any() else '-')


def bands():
    """how much grows at which height: tells where the woods end"""
    s = pool(dem(), R, 10, np.mean); c = pool(np.asarray(crowns()[::1]), .5, 10, lambda a, axis: (a > 300).mean(axis)); t = pool(np.asarray(crowns()), .5, 10, np.max) / 100.; n = min(len(s), len(c)); s, c, t = s[:n], c[:n], t[:n]
    for y in range(int(s.min() // 100 * 100), int(s.max()) + 1, 100): m = (s >= y) & (s < y + 100); print(y, int(m.sum()), 'canopy', c[m].mean().round(3), 'tall', np.percentile(t[m][t[m] > 3], [50, 90]).round(1) if (t[m] > 3).sum() > 20 else '-')


def kinds(x, z, h, y, can, left, north, home, f, r):
    """which of the three trees of its set a crown is. left: share of the canopy that was dark in winter, so evergreen"""
    way = Q.get('woods', 'rockies'); n = len(x); u, u2 = r.random(n), r.random(n); lo, hi = Q.get('pines', (0, 1)); bare = smooth(.72, .46, left)
    if way == 'rockies':  # 0 spruce and fir, 1 lodgepole pine, 2 aspen
        leaf = smooth(Q['aspen'] + 160, Q['aspen'] - 60, y) * np.clip(.62 * smooth(.02, .14, home) + bare * .85 + .55 * smooth(1.6, 2.4, f(14) - .9 * north), 0, .94); pine = smooth(hi, lo, y + 46 * f(9) + 70 * north) if hi > lo > 0 else np.zeros(n)
        return np.where(u < leaf, 2, np.where(u2 < pine * .94, 1, 0))
    if way == 'sierra':  # 0 red and white fir, mountain hemlock, 1 Jeffrey and lodgepole pine, 2 not used
        return np.where(u < np.clip(smooth(hi, lo, y + 60 * f(9) + 120 * north) * .85 + .12, 0, .95), 1, 0)
    if way == 'coast':  # 0 fir, hemlock and spruce, 1 the taller cedars and Douglas firs of the valley, 2 birch and alder by the houses
        return np.where(u < .5 * smooth(.02, .14, home) * bare, 2, np.where(u2 < smooth(hi, lo, y + 40 * f(9)) * .5, 1, 0))
    if way == 'alps':  # 0 Norway spruce, 1 Swiss stone pine near the edge of the woods, 2 larch without needles
        return np.where(u < np.clip(bare * .9 + Q.get('larch', .25) * smooth(lo, hi, y + 50 * f(9)) + .25 * smooth(1.2, 2., f(14)), 0, .92), 2, np.where(u2 < smooth(lo, hi, y + 40 * f(9)) * .75, 1, 0))
    if way in ('east', 'birch'):  # 0 spruce and fir, 1 hemlock, 2 bare hardwoods. In Hokkaido Sakhalin fir and spruce, and Erman's birch
        return np.where(u < np.clip(bare, 0, .97), 2, np.where(u2 < smooth(hi, lo, y + 40 * f(9)) * .8, 1, 0))
    if way == 'bare': return np.zeros(n)  # shrubs at most
    raise ValueError(way)


def trees():
    """every crown the survey saw: x, z, height and kind. Far from the runs only the taller ones of each group stay, or a phone would drown in them"""
    veg = load('veg') > 2; D = dem(); T = trails(D); ny, nx = int(H * 2), int(W * 2); S = 2048; o = []; near = nd.distance_transform_edt(~paint([t['p'] for t in T], 2, .1)) * 10; laser = Q['epsg'] < 30000; first = Q.get('spread', 3 if laser else 3.4); thin = Q.get('thin', (150, 5.))
    for j0 in range(0, ny, S):
        for i0 in range(0, nx, S):
            a, b, c, d = max(0, j0 - 24), min(ny, j0 + S + 24), max(0, i0 - 24), min(nx, i0 + S + 24); q = np.asarray(crowns()[a:b, c:d], np.float32) / 100; jj, ii = np.arange(a, b), np.arange(c, d); v = veg[np.minimum(NH - 1, (jj / 2 / R).astype(int))][:, np.minimum(NW - 1, (ii / 2 / R).astype(int))]
            if not v.any(): continue
            w = near[np.minimum(near.shape[0] - 1, jj // 20)][:, np.minimum(near.shape[1] - 1, ii // 20)] > thin[0]; g = nd.gaussian_filter(np.where(q > 1.6, q, 0), 1.1); big = nd.maximum_filter(q, 5); s1 = nd.maximum_filter(g, int(first * 2)); s2 = nd.maximum_filter(g, int(thin[1] * 2)); pk = (g == np.where(w, s2, s1)) & (g > 1.6) & v; j, i = np.nonzero(pk); m = (j + a >= j0) & (j + a < j0 + S) & (i + c >= i0) & (i + c < i0 + S); j, i = j[m], i[m]; o.append(np.stack([(i + c) / 2 + .25, (j + a) / 2 + .25, big[j, i]], 1))
    P = np.concatenate(o) if o else np.zeros((0, 3)); x, z, h = P.T; k = (np.minimum(NZ - 1, (z / C).astype(int)), np.minimum(NX - 1, (x / C).astype(int))); s = load('snow'); y = s[k]; can = nd.uniform_filter(load('canopy'), max(3, int(15 / C)))[k]; con = ten('mid_con')[k]; r = np.random.default_rng(7); f = lambda m: (lambda a: (a / a.std())[k])(nd.gaussian_filter(r.normal(size=(NZ, NX)).astype(np.float32), m * 3 / C))
    gz, _ = np.gradient(nd.gaussian_filter(s, 24 / C), C); north = np.clip(gz * 2.2, -1, 1)[k]; left = con / np.maximum(can, .15)  # slopes that fall to the north are moister
    home = nd.gaussian_filter(cells(load('built').astype(np.float32)), 27 / C)[k]; t = kinds(x, z, h, y, can, left, north, home, f, r); top = 1.5 + 63 * Q.get('tall', .5); keep = (x > 1) & (z > 1) & (x < W - 1) & (z < H - 1) & (y < LINE[1] + 110) & (h < 70)
    a = np.stack([x, z, np.clip(h, 1.6, top), t], 1)[keep].astype(np.float32); save('trees', a); print('  trees', len(a), np.bincount(a[:, 3].astype(int), minlength=3), 'heights', np.percentile(a[:, 2], [5, 50, 95, 99]).round(1) if len(a) else '-', 'evergreen share of the canopy', np.percentile(left, [10, 50, 90]).round(2) if len(a) else '-')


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
    s = max(2., R); im = Image.new('L', (int(W / s), int(H / s))); d = ImageDraw.Draw(im); [d.ellipse([x / s - 1, z / s - 1, x / s + 1, z / s + 1], fill=1) for x, z in posts]
    full = pool(((load('veg') > 2) | load('built')), R, s, np.any)[:int(H / s), :int(W / s)] | (np.asarray(im) > 0); far = (nd.distance_transform_edt(~full) - nd.distance_transform_edt(full)).astype(np.float32) * s; soft = nd.gaussian_filter(far, 1.2); gz, gx = np.gradient(soft, s); at2 = lambda a, p: nd.map_coordinates(a, [p[:, 1] / s - .5, p[:, 0] / s - .5], order=1, mode='nearest')
    was, now = [], []
    for t in T:
        p = np.array(t['p'], float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; n = max(2, int(L[-1] / 9) + 1); u = np.linspace(0, L[-1], n); o = np.stack([np.interp(u, L, p[:, k]) for k in (0, 1)], 1); q = o.copy(); held = at2(far, o) > 5; held[1:-1] = False
        for _ in range(160):
            c = at2(soft, q); g = np.stack([at2(gx, q), at2(gz, q)], 1); v = q + g * np.clip((17 - c) / 17, 0, 1.4)[:, None] * 1.1; m = v.copy(); m[1:-1] = v[1:-1] * .5 + (v[:-2] + v[2:]) * .25; e = m - o; r = np.hypot(*e.T); m = o + e * np.minimum(1, 24 / np.maximum(r, 1e-6))[:, None]; q = np.where(held[:, None], o, m)
        q[:, 0] = np.clip(q[:, 0], 12, W - 12); q[:, 1] = np.clip(q[:, 1], 12, H - 12); was.append(at2(far, o)); now.append(at2(far, q)); keep = [0, n - 1]; todo = [(0, n - 1)]
        while todo:  # as few points as keep the line within 0.8 m
            a, b = todo.pop(); f = q[b] - q[a]; l = max(np.hypot(*f), 1e-6)
            if b - a > 1: h = np.abs((q[a + 1:b] - q[a]) @ np.array([-f[1], f[0]])) / l; k = int(h.argmax())
            if b - a > 1 and h[k] > .8: keep.append(a + 1 + k); todo += [(a, a + 1 + k), (a + 1 + k, b)]
        t['p'] = [tuple(q[i]) for i in sorted(keep)]
    was, now = np.concatenate(was), np.concatenate(now); print('  share of the trail lines closer than 4 m to a tree or a wall:', (was < 4).mean().round(3), 'before,', (now < 4).mean().round(3), 'after'); return T


def coded(q):
    """what a cell adds to the plane through its three neighbours, as two pictures of one byte each: a third of the size of plain heights"""
    a = np.zeros((q.shape[0] + 1, q.shape[1] + 1), np.int64); a[1:, 1:] = q; r = a[1:, 1:] - a[1:, :-1] - a[:-1, 1:] + a[:-1, :-1]; assert abs(r).max() < 32768, 'low is too far from the height of the north west corner'; r = np.where(r >= 0, 2 * r, -2 * r - 1) & 65535; return np.concatenate([r >> 8, r & 255]).astype('uint8')


def grey(a, n, q=62): Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('uint8')).convert('RGB').save(f'{OUT}/{n}.webp', quality=q, method=6)


def png(a, n):
    """no row filters: the values are differences already"""
    import struct, zlib
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d)); h, w = a.shape; b = np.zeros((h, w + 1), np.uint8); b[:, 1:] = a
    open(f'{OUT}/{n}.png', 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 0, 0, 0, 0)) + ch(b'IDAT', zlib.compress(b.tobytes(), 9)) + ch(b'IEND', b''))


TILE = 64


def people(J, hh):
    """where groups of friends stand and talk: on level snow by the lifts and the lodges near the runs, out of everybody's way. And the busiest strip of houses, which gets a shadow map of its own"""
    r = np.random.default_rng(5); im = Image.new('L', (int(W), int(H)), 0); d = ImageDraw.Draw(im); [d.polygon([tuple(p) for p in b['p']], fill=1) for b in J['buildings']]; [d.line([tuple(p) for p in t['p']], fill=1, width=16) for t in J['trails']]; [d.line([tuple(p) for p in l['p']], fill=1, width=16) for l in J['lifts']]
    free = nd.distance_transform_edt(np.asarray(im) == 0); sl = load('slope'); can = load('canopy'); feet = [l['p'][0] for l in J['lifts'] if l['k'] != 'magic_carpet']; tops = [l['p'][-1] for l in J['lifts'] if l['k'] in ('gondola', 'cable_car')]; big = [b for b in J['buildings'] if b.get('f', 999) < 90 and b['h'] > 5]; o = []
    spots = [(p, 9) for p in feet] + [(p, 6) for p in tops] + [([sum(q[0] for q in b['p']) / len(b['p']), sum(q[1] for q in b['p']) / len(b['p'])], 5) for b in sorted(big, key=lambda b: b['f'])[:40]]
    for (x, z), n in spots:
        for _ in range(n * 14):
            if n == 0 or len(o) > 150: break
            a, e = r.uniform(0, 2 * np.pi), r.uniform(9, 42); u, v = x + np.cos(a) * e, z + np.sin(a) * e
            if not (25 < u < W - 25 and 25 < v < H - 25): continue
            k = (int(v / C), int(u / C))
            if free[int(v), int(u)] > 2.4 and sl[k] < .15 and can[k] < .3 and all(np.hypot(u - q[0], v - q[1]) > 4.5 for q in o) and sum(np.hypot(u - q[0], v - q[1]) < 60 for q in o) < 14: o.append([round(u, 1), round(v, 1), int(r.choice([2, 2, 3, 3, 4]))]); n -= 1
    c = [((sum(q[0] for q in b['p']) / len(b['p']), sum(q[1] for q in b['p']) / len(b['p'])), len(b['p']) and b['h'] ** .5 * abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(b['p'], b['p'][1:] + b['p'][:1]))) ** .5) for b in J['buildings'] if b.get('f', 999) < 130]; best = (0, [W / 2 - 1, W / 2 + 1, H / 2 - 1, H / 2 + 1])
    for x, z in feet:
        for hx, hz in ((330, 160), (160, 330)):
            for dx, dz in ((0, 0), (90, 0), (-90, 0), (0, 90), (0, -90)):
                q = [x + dx - hx, x + dx + hx, z + dz - hz, z + dz + hz]; s = sum(v for (u, w), v in c if q[0] < u < q[1] and q[2] < w < q[3]) + 12 * sum(q[0] < p[0] < q[1] and q[2] < p[1] < q[3] for p in feet)
                if s > best[0]: best = (s, q)
    q = best[1]; q = [max(5, q[0]), min(W - 5, q[1]), max(5, q[2]), min(H - 5, q[3])]; y = [hh((a, b)) for a in np.linspace(q[0], q[1], 9) for b in np.linspace(q[2], q[3], 9)]; return o, [round(float(v)) for v in (*q, np.percentile(y, 5) - 6, np.percentile(y, 95) + 32)]


def files():
    low = Q['low']; png(coded(np.round((load('snow') - low) / Q.get('step', .03)).astype(np.int64)), 'height'); grey(load('groom'), 'groom', 72); grey(load('canopy'), 'canopy', 58); grey(load('bumps'), 'bumps', 70); grey(load('rock'), 'rock', 74)
    # trees by squares of 64 m, sorted from north to south inside each: steps south, places east, and height with kind in one byte. Numbers per square stand in front
    a = load('trees'); tx, tz = int(W // TILE) + 1, int(H // TILE) + 1; x, z = np.round(a[:, 0] * 4).astype(int), np.round(a[:, 1] * 4).astype(int); t = (z // (TILE * 4)) * tx + x // (TILE * 4); o = np.lexsort((z, t)); x, z, t, a = x[o] % 256, z[o] % 256, t[o], a[o]; n = np.bincount(t, minlength=tx * tz)
    dz = np.diff(z, prepend=0); start = np.r_[True, t[1:] != t[:-1]][:len(t)]; dz = np.where(start, z, dz); hk = np.clip(np.round((a[:, 2] - 1.5) / Q.get('tall', .5)), 0, 63).astype(int) * 4 + a[:, 3].astype(int); w = 2048; pad = lambda v: np.pad(v, (0, -len(v) % w)).reshape(-1, w).astype('uint8')
    png(np.concatenate([pad(v) for v in (n >> 8, n & 255, dz, x, hk) if len(v)]), 'trees')
    D = dem(); hh = lambda p: float(D[min(NH - 1, max(0, int(p[1] / R))), min(NW - 1, max(0, int(p[0] / R)))]); r1 = lambda q: [[round(float(a), 1), round(float(b), 1)] for a, b in q]; within = lambda q, e=4: all(e < a < W - e and e < b < H - e for a, b in q)
    J = dict(trees=len(a), trails=[], bowls=[], lifts=[], towers=[], buildings=[])
    posts = [q for q in (at([p[0] if isinstance(p[0], (list, tuple)) else p])[0] for _, k, g, n, t, p in raw if k == 'aerial' and g == 'Point' and t.get('aerialway') == 'pylon') if within([q])]
    for q in centred(chained(trails(D)), posts):
        if q['n'] or len(q['p']) > 2: J['trails'].append(dict(n=q['n'] or '', d=q['d'], g=int(q['groom']), p=r1(q['p']), **(dict(more=1) if q['more'] else {})))
    for _, k, g, n, t, p in raw:
        if k == 'piste' and g == 'Polygon' and t.get('piste:type') == 'downhill' and n and within(at(p)): J['bowls'].append(dict(n=n, d=GRADE.get(t.get('piste:difficulty'), t.get('piste:difficulty')), p=r1(at(p))))
    cap = lambda s: max([int(v) for v in str(s or 0).replace(',', ';').split(';') if v.strip().isdigit()] or [0])
    quick = lambda n, t, s: t.get('aerialway:detachable') == 'yes' or t.get('aerialway') in ('gondola', 'mixed_lift') or s >= 6 or t.get('aerialway:bubble') == 'yes' or re.search(r'Express|Speed|Super|Flyer|Tram', n or '') is not None
    for n, t, q in lifts():
        if hh(q[0]) > hh(q[-1]): q = q[::-1]
        J['lifts'].append(dict(n=n or '', k='slingshot' if n in Q.get('slings', ()) else {'mixed_lift': 'gondola', 'drag_lift': 'platter', 'j-bar': 'platter', 'rope_tow': 'platter'}.get(t['aerialway'], t['aerialway']), s=cap(t.get('aerialway:occupancy')), p=r1(q), **(dict(f=1) if quick(n, t, cap(t.get('aerialway:occupancy'))) else {})))
    J['towers'] = r1(posts); chm = crowns(); laser = Q['epsg'] < 30000; S = 4; im = Image.new('L', (int(W // S), int(H // S))); d = ImageDraw.Draw(im); [d.line([(x / S, z / S) for x, z in q], fill=1) for q in [t['p'] for t in J['trails']] + [t['p'] for t in J['lifts']]]; away = nd.distance_transform_edt(np.asarray(im) == 0) * S; done = [0, 0]
    ch = lambda x, z: np.asarray(chm[np.clip((z * 2).astype(int), 0, chm.shape[0] - 1), np.clip((x * 2).astype(int), 0, chm.shape[1] - 1)], np.float32) / 100
    def tops(x, z): return ch(x, z) + D[np.clip((z / R).astype(int), 0, NH - 1), np.clip((x / R).astype(int), 0, NW - 1)]
    area = lambda q: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1]))) / 2
    from scipy.spatial import cKDTree
    houses = list(buildings()); mid = np.array([np.mean(q, 0) for *_, q in houses]).reshape(-1, 2); near = cKDTree(mid); alps = Q.get('woods') == 'alps'
    for (n, h, lv, q), c in zip(houses, mid):
        own = next((o for o in Q.get('known', ()) if np.hypot(c[0] - o['at'][0], c[1] - o['at'][1]) < 25), {}); n, h = own.get('n', n), own.get('h', h)
        q = q[:-1] if q[0] == q[-1] else q; A = area(q); far = min(float(away[min(away.shape[0] - 1, int(p[1] / S)), min(away.shape[1] - 1, int(p[0] / S))]) for p in q)
        if A < 9 or far > Q.get('town', 900) or far > 300 and A < 60: continue
        b = [int(min(p[0] for p in q) * 2), int(min(p[1] for p in q) * 2), int(max(p[0] for p in q) * 2) + 2, int(max(p[1] for p in q) * 2) + 2]; m = Image.new('L', (b[2] - b[0], b[3] - b[1])); ImageDraw.Draw(m).polygon([(x * 2 - b[0], z * 2 - b[1]) for x, z in q], fill=1); on = np.asarray(m)[:chm.shape[0] - b[1], :chm.shape[1] - b[0]] > 0; v = np.asarray(chm[b[1]:b[3], b[0]:b[2]], np.float32)[on] / 100
        if len(v) < 30: continue
        y = round(min(hh(p) for p in q), 1); up = max(hh(p) for p in q) - y; new = not laser or np.median(v) < 2.2 or np.percentile(v, 92) > 60
        j, i = np.nonzero(on); v = v + np.asarray(D[np.minimum(((j + b[1]) / 2 / R).astype(int), NH - 1), np.minimum(((i + b[0]) / 2 / R).astype(int), NW - 1)], np.float32) - y  # the roof above the foot of the house, not above the slope beside it
        top, eave = max(np.percentile(v, 92), up + 1.7 if A > 500 or len(q) > 8 else (up + 1.2) / .62), np.percentile(v, 22)
        if new:
            # where no laser saw the roof its height is a guess from the size of the house, taller in a town than on the mountain
            town = len(near.query_ball_point(c, 160)) > 12; size = np.searchsorted([25, 70, 160, 300, 700], A); top = float(h or 0) or (3.1 * lv + 1.5 if lv else (3.2, 5.2, 8.4, 10.2, 13., 15.)[size] if town else (3.2, 5., 7., 8.5, 9.5, 11.)[size])
            top = max(top, up + 3 if A > 500 or len(q) > 8 else (up + 2.5) / .62); eave = top * .62  # on a slope the side to the hill still shows a floor
        B = dict(n=n, h=round(float(min(top, 60)), 1), e=round(float(np.clip(eave, 2.2, 50)), 1), y=y, p=r1(q)); J['buildings'].append(B)
        if far > 260 or A < 55: continue
        # wings of the houses near the slopes in tenths of a metre: direction in thousandths, from and to along the ridge, from and to across, ridge and both eaves above y, place of the ridge in hundredths
        B['f'] = round(far); B['w'] = []; done[0] += 1; least = max(1.8, up + 1.2); flat = (lambda x, z: np.full(x.shape, y + top, np.float32)) if new else tops
        for a, s0, s1, t0, t1, k, r, g, m, L in wings(np.array(q), flat):
            if new: k = 's' if s1 - s0 > t1 - t0 else 't'; g = 0 if own.get('flat') else .44 if alps else .55; m = .5; r = y + max(top, up + 2.7 + g * m * min(s1 - s0, t1 - t0))
            if k == 't': a += np.pi / 2; s0, s1, t0, t1, m = t0, t1, -s1, -s0, 1 - m
            u = q[0][0] * np.cos(a) + q[0][1] * np.sin(a); w = q[0][1] * np.cos(a) - q[0][0] * np.sin(a); W1 = t1 - t0; g = min(g, 1.25)
            if r - y < 2.2: continue
            r = max(r, y + least); B['w'].append([round(a * 1000)] + [round(float(f) * 10) for f in (s0 - u, s1 - u, t0 - w, t1 - w, r - y, max(least, r - g * m * W1 - y), max(least, r - g * (1 - m) * W1 - y))] + [round(m * 100)]); done[1] += 1
    J['friends'], J['base'] = people(J, hh); print('  base', J['base'], 'groups', len(J['friends']))
    for b in J['buildings']:
        if not b['n']: del b['n']
    json.dump(J, open(OUT + '/mountain.json', 'w'), separators=(',', ':'), ensure_ascii=False); print('  houses taken apart', done, {k: len(v) if isinstance(v, list) else v for k, v in J.items()}); [print('  ', f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB') for f in sorted(os.listdir(OUT))]


if __name__ == '__main__':
    use(sys.argv[1]); t0 = time.time()
    for s in sys.argv[2:]: t1 = time.time(); dict(masks=masks, height=height, rock=rock, trees=trees, files=files, bands=bands)[s](); print(KEY, s, round(time.time() - t1), 's', flush=True)

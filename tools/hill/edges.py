"""The true width of the runs and the true edge of the woods, for a mountain that ground.py has built: what tools/edges.py does for Hunter Mountain.
Rewrites groom.webp, canopy.webp, bumps.webp, trees.png and the number of trees in mountain.json, and nothing else.
 1 strips and islands of trees between runs stay, also beside a lift: only what is as thin as a cable goes
 2 groomed snow is open snow that can be reached from the line of a groomed run without crossing trees. No gaps are closed
 3 near the runs the crowns are filled with trunks, first the row at the edge. The crown tops alone stand far back from the edge of the woods, most of all
   where the height of the woods comes from a satellite and one top stands for several trees
usage: python3 tools/hill/edges.py <key> [work dir of breckenridge, its ground.py step dir]"""
import json, os, sys
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
CROSS = nd.generate_binary_structure(2, 1)


def module(key):
    if key != 'breckenridge': import ground; return ground.use(key)
    import importlib.util
    a = sys.argv; out = os.path.join(HERE, '..', '..', 'mountains', key, 'data'); sys.argv = ['ground.py', a[2], a[3], out, 'none']; s = importlib.util.spec_from_file_location('breck', os.path.join(HERE, '..', 'breckenridge', 'ground.py')); g = importlib.util.module_from_spec(s); s.loader.exec_module(g); sys.argv = a
    g.R, g.F, g.NW, g.NH, g.KEY, g.Q = 1., 3, g.W, g.H, key, {}; g.steps = lambda m: max(1, int(round(m))); g.gauss = nd.gaussian_filter; g.veg1 = lambda: np.asarray(g.crowns()).reshape(g.H, 2, g.W, 2).max((1, 3)).astype(np.float32); return g


def run(key):
    G = module(key); R, C, NH, NW, H, W, Q = G.R, G.C, G.NH, G.NW, G.H, G.W, G.Q; D = G.dem(); T = G.trails(D); c1 = G.veg1(); built, cable = G.load('built'), G.load('cable'); old = G.load('veg') > 0; steps = G.steps; rng = np.random.default_rng(11)
    # 1 under a lift: the middle is clear, beside it whatever is as wide as a tree stays
    core = nd.binary_dilation(G.paint([q[-1] for q in G.lifts()], 5)); tall = c1 > 2.2; blob = nd.binary_opening(tall & cable & ~core, CROSS if R > 1 else np.ones((3, 3))) | (tall & ~cable); blob = nd.binary_propagation(blob & cable, mask=tall & cable & ~core)
    lane = Q.get('lane', 7) if key != 'breckenridge' else 0; own = np.zeros((NH, NW), bool)
    if lane: own = G.paint([t['p'] for t in T if t['groom']], lane) | G.newer(T, c1)
    low = 2.2 if Q.get('woods') in ('east', 'birch') else 2.7; veg = (old | (blob & ~built & ~own)) & (c1 > low);  # what is lower lies under the snow of a high mountain, and is not drawn
    lab, _ = nd.label(veg, np.ones((3, 3))); size = np.bincount(lab.ravel()); size[0] = 0; veg = size[lab] >= (4 if R == 1 else 1); del lab
    # 2 groomed
    slope = np.kron(np.ones((1, 1)), 0) if key == 'breckenridge' else None; sm = nd.gaussian_filter(D, 8 / R); gz, gx = np.gradient(sm, R); slope = np.hypot(gx, gz); del sm, gz, gx
    lines = [t['p'] for t in T if t['groom']]; line = G.paint(lines, 2); soft = G.gauss(veg.astype(np.float32), 2.5) < .35; edge = nd.distance_transform_edt(soft).astype(np.float32) * R; dl, (jj, ii) = nd.distance_transform_edt(~line, return_indices=True); dl *= R; e = nd.maximum_filter(edge, 2 * steps(4) + 1)[jj, ii]; most = Q.get('open', 24)
    reach = np.where(e > 42, most, np.clip(e * 1.55 + 5, 11, 44)); free = ~veg & ~built & (dl < reach); free &= slope < .62 if key != 'breckenridge' else True
    wide = nd.binary_opening(free, CROSS, iterations=steps(2)) | (free & nd.binary_dilation(line, iterations=steps(3))); go = line & wide
    for i in range(int(46 / R)): go = nd.binary_dilation(go, nd.generate_binary_structure(2, 1 + i % 2)) & wide
    ends = np.zeros((NH, NW), bool); every = [np.asarray(t['p'], float) for t in T]; near = cKDTree(np.concatenate([np.stack([np.interp(np.arange(0, L[-1], 6.), L, p[:, k]) for k in (0, 1)] + [np.full(len(np.arange(0, L[-1], 6.)), i)], 1) for i, p in enumerate(every) for L in [np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]]])[:, :2])
    owner = np.concatenate([np.full(len(np.arange(0, np.hypot(*np.diff(p, axis=0).T).sum(), 6.)), i) for i, p in enumerate(every)])
    for i, t in enumerate(T):
        if t['groom']:
            for x, z in (t['p'][0], t['p'][-1]):
                if all(owner[j] == i for j in near.query_ball_point((x, z), 25)): ends[max(0, int(z / R) - 1):int(z / R) + 2, max(0, int(x / R) - 1):int(x / R) + 2] = True
    go &= ~(ends[jj, ii] & (dl > 16)); go = nd.binary_opening(go, CROSS) if R == 1 else go; g1 = np.clip(nd.gaussian_filter(go.astype(np.float32), .8 / R), 0, 1); groom = G.cells(g1).astype(np.float32); was = G.load('groom')
    canopy = G.cells(np.clip(G.gauss((veg & (c1 > 2.6)).astype(np.float32), 1.3), 0, 1)).astype(np.float32); bumps = np.minimum(G.load('bumps'), np.clip(1.1 - nd.gaussian_filter(groom, 1), 0, 1)); print(key, 'groomed %.1f ha, was %.1f' % (groom.sum() * C * C / 1e4, was.sum() * C * C / 1e4), 'woods %.3f, were %.3f' % (veg.mean(), old.mean()), flush=True)
    G.save('groom_e', groom); G.grey(groom, 'groom', 72); G.grey(canopy, 'canopy', 58); G.grey(bumps, 'bumps', 70)
    # 3 trunks
    a = G.load('trees'); tree = cKDTree(a[:, :2]); ins = nd.distance_transform_edt(veg).astype(np.float32) * R; hm = nd.maximum_filter(np.where(veg, c1, 0), 2 * steps(1.5) + 1); rad = np.clip(1.1 + .11 * hm, 1.7, 3.3); every = G.paint([t['p'] for t in T], 2); far = nd.distance_transform_edt(~every).astype(np.float32) * R
    inset = np.clip((rad - .5) * .6, .7, 1.8); ring = veg & (hm > low + .3) & (ins >= min(inset.min(), R) if R > 1 else ins >= inset) & (ins < (R + .1 if R > 1 else inset + 1.)) & (far < 110); deep = veg & (hm > low + .3) & (ins > R) & (far < 32); add = []
    for m, k, rounds in ((ring, 1.2, 6), (deep, 2., 5)):
        j, i = np.nonzero(m); have = np.concatenate([a[:, :2]] + [q[:, :2] for q in add])
        for _ in range(rounds):
            x, z = (i + rng.random(len(i))) * R, (j + rng.random(len(j))) * R; h = hm[j, i]; r = rad[j, i] * k; S = 3.; o = rng.permutation(len(i)); u = rng.random(2) * S; b = ((z[o] + u[1]) // S).astype(np.int64) * 100000 + ((x[o] + u[0]) // S).astype(np.int64); _, f = np.unique(b, return_index=True); o = o[f]; d, _ = cKDTree(have).query(np.stack([x[o], z[o]], 1), distance_upper_bound=8.); o = o[d > r[o]]; P = np.stack([x[o], z[o]], 1); pr = cKDTree(P).query_pairs(float(r.max()) if len(r) else 1., output_type='ndarray')
            if len(pr): q = np.hypot(*(P[pr[:, 0]] - P[pr[:, 1]]).T) < np.maximum(r[o][pr[:, 0]], r[o][pr[:, 1]]); bad = np.zeros(len(o), bool); bad[pr[q, 1]] = True; o = o[~bad]
            P = np.stack([x[o], z[o], h[o] * rng.uniform(.8, 1., len(o))], 1); have = np.concatenate([have, P[:, :2]]); add.append(P)
    P = np.concatenate(add); d, n = tree.query(P[:, :2], k=3, distance_upper_bound=16.); ok = np.isfinite(d[:, 0]) & (P[:, 0] > 1) & (P[:, 1] > 1) & (P[:, 0] < W - 1) & (P[:, 1] < H - 1); P, d, n = P[ok], d[ok], n[ok]; pick = np.minimum(rng.integers(0, 3, len(P)), np.isfinite(d).sum(1) - 1); kind = a[n[np.arange(len(P)), pick], 3]  # of the kind of a neighbour, and none where the first look had left the slope bare on purpose
    top = 1.5 + 63 * Q.get('tall', .5); on = G.paint(lines, 3)[np.minimum((a[:, 1] / R).astype(int), NH - 1), np.minimum((a[:, 0] / R).astype(int), NW - 1)]; on |= a[:, 2] < low; new = np.concatenate([a[~on], np.column_stack([P[:, :2], np.clip(P[:, 2], 1.6, top), kind])]).astype(np.float32); G.save('trees_e', new); print('  trees', len(new), 'were', len(a), flush=True)
    a = new; t = G.TILE; tx, tz = int(W // t) + 1, int(H // t) + 1; x, z = np.round(a[:, 0] * 4).astype(int), np.round(a[:, 1] * 4).astype(int); s = (z // (t * 4)) * tx + x // (t * 4); o = np.lexsort((z, s)); x, z, s, a = x[o] % 256, z[o] % 256, s[o], a[o]; n = np.bincount(s, minlength=tx * tz)
    dz = np.diff(z, prepend=0); dz = np.where(np.r_[True, s[1:] != s[:-1]], z, dz); hk = np.clip(np.round((a[:, 2] - 1.5) / Q.get('tall', .5)), 0, 63).astype(int) * 4 + a[:, 3].astype(int); pad = lambda v: np.pad(v, (0, -len(v) % 2048)).reshape(-1, 2048).astype('uint8'); assert dz.min() >= 0
    G.png(np.concatenate([pad(v) for v in (n >> 8, n & 255, dz, x, hk)]), 'trees'); f = G.OUT + '/mountain.json'; J = json.load(open(f)); raw = open(f).read(); J['trees'] = len(a); open(f, 'w').write(raw.replace('"trees":%d' % json.loads(raw)['trees'], '"trees":%d' % len(a), 1) if '"trees":%d' % json.loads(raw)['trees'] in raw else raw.replace('"trees": %d' % json.loads(raw)['trees'], '"trees": %d' % len(a), 1)); assert json.load(open(f)) == J


if __name__ == '__main__': run(sys.argv[1])

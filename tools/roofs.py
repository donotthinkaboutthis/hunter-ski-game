"""Takes a building apart into straight wings with gable or flat roofs, from its outline and the laser heights of its roof."""
import numpy as np
from PIL import Image, ImageDraw
from shapely import affinity
from shapely.geometry import Polygon, box


def angles(q):
    """up to three directions the walls run in, longest total first, in radians between 0 and a quarter turn"""
    e = np.roll(q, -1, 0) - q; L = np.hypot(*e.T); a = np.arctan2(e[:, 1], e[:, 0]) % (np.pi / 2); o = []
    while len(o) < 3 and L.sum() > 0:
        near = lambda c: np.abs((a - c + np.pi / 4) % (np.pi / 2) - np.pi / 4) < .14
        c = max(a, key=lambda c: L[near(c)].sum()); k = near(c)
        if o and L[k].sum() < .16 * o[0][1]: break
        d = (a[k] - c + np.pi / 4) % (np.pi / 2) - np.pi / 4; o.append((c + (d * L[k]).sum() / L[k].sum(), L[k].sum())); a, L = a[~k], L[~k]
    return [c for c, _ in o]


def largest(m, mn):
    """the biggest rectangle of true cells: area, row from and to, column from and to"""
    best = (0, 0, 0, 0, 0); n, k = m.shape; idx = np.arange(k)
    for i in range(n):
        if (n - i) * k <= best[0]: break
        if not m[i].any(): continue
        c = np.logical_and.accumulate(m[i:], 0); r = idx - np.maximum.accumulate(np.where(c, -1, idx), 1); h = np.arange(1, n - i + 1)[:, None]; A = r * h * (r >= mn) * (h >= mn); a = int(A.argmax())
        if A.flat[a] > best[0]: q, j = divmod(a, k); best = (int(A.flat[a]), i, i + q + 1, j - int(r[q, j]) + 1, j + 1)
    return best


def fit(Z):
    """roof over a rectangle of heights, rows along s: loss, kind ('s' or 't' for the direction of the ridge, 'f' for flat), ridge, slope, place of the ridge"""
    o = []
    for kind, A in (('s', Z), ('t', Z.T)):
        n = A.shape[1]; p = np.median(A, 0); x = np.arange(n) + .5
        for m in np.unique(np.round(np.linspace(.36, .64, 5) * n * 2) / 2):
            d = np.abs(x - m); D = np.stack([np.ones(n), -d], 1); w = np.ones(n)
            for _ in range(3): c = np.linalg.lstsq(D * w[:, None], p * w, rcond=None)[0]; w = 1 / np.sqrt(np.abs(p - D @ c) + .15)
            if c[1] < .05: continue
            R = np.abs(A - D @ c); o.append((np.minimum(R, 3).mean() + .10 * abs(m / n - .5), kind, c[0], c[1], m / n))
    f = float(np.median(Z)); o.append((np.minimum(np.abs(Z - f), 3).mean() + .12, 'f', f, 0., .5)); return min(o, key=lambda q: q[0])


def split(Z, s0, s1, t0, t1, cell, depth=0):
    F = fit(Z); n, k = Z.shape; o = []
    if depth < 4 and F[0] > .55 and n * k * cell * cell > 70:
        lo = max(2, int(4.5 / cell)); best = None
        for ax, N in ((0, n), (1, k)):
            for c in range(lo, N - lo + 1, max(1, N // 40)):
                a, b = (Z[:c], Z[c:]) if ax == 0 else (Z[:, :c], Z[:, c:]); A, B = fit(a[::2, ::2] if a.size > 900 else a), fit(b[::2, ::2] if b.size > 900 else b); L = (A[0] * a.size + B[0] * b.size) / Z.size
                if best is None or L < best[0]: best = (L, ax, c)
        if best and best[0] < F[0] * .74 - .04:
            _, ax, c = best
            if ax == 0: m = s0 + c * cell; return split(Z[:c], s0, m, t0, t1, cell, depth + 1) + split(Z[c:], m, s1, t0, t1, cell, depth + 1)
            m = t0 + c * cell; return split(Z[:, :c], s0, s1, t0, m, cell, depth + 1) + split(Z[:, c:], s0, s1, m, t1, cell, depth + 1)
    L, kind, r, g, m = F; return [(s0, s1, t0, t1, kind, r, g / cell, m, L)]


def wings(q, height, small=.05, most=9):
    """q: outline, height(x, z): laser heights. Gives rows of angle, s0, s1, t0, t1, kind, ridge, slope per metre, place of the ridge; s runs along the angle and t to the right of it (seen from above with z south)"""
    P = Polygon(q).buffer(0); P = max(P.geoms, key=lambda g: g.area) if P.geom_type == 'MultiPolygon' else P; A0 = P.area; Q = np.array(P.exterior.coords[:-1]); cell = .5 if A0 < 1400 else 1.; o = []; An = angles(Q); left = P
    while left.area > max(small * A0, 14) and len(o) < most:
        best = None
        for a in An:
            R = affinity.rotate(left, -a, origin=(0, 0), use_radians=True); x0, y0, x1, y1 = R.bounds; w, h = int(np.ceil((x1 - x0) / cell)) + 1, int(np.ceil((y1 - y0) / cell)) + 1; im = Image.new('L', (w * 4, h * 4)); d = ImageDraw.Draw(im)
            for g in (R.geoms if hasattr(R, 'geoms') else [R]):
                if g.geom_type != 'Polygon': continue
                d.polygon([((x - x0) / cell * 4, (y - y0) / cell * 4) for x, y in g.exterior.coords], fill=1)
                for c in g.interiors: d.polygon([((x - x0) / cell * 4, (y - y0) / cell * 4) for x, y in c.coords], fill=0)
            m = np.asarray(im).reshape(h, 4, w, 4).mean((1, 3)) > .62; b = largest(m, max(2, int(3 / cell)))
            if b[0] and (best is None or b[0] > best[0]): best = (b[0], a, y0 + b[1] * cell, y0 + b[2] * cell, x0 + b[3] * cell, x0 + b[4] * cell)
        if best is None: break
        _, a, t0, t1, s0, s1 = best; V = np.array(affinity.rotate(P, -a, origin=(0, 0), use_radians=True).exterior.coords)
        def snap(v, k): # a side moves onto the wall next to it
            c = [p[k] for p, r in zip(V[:-1], V[1:]) if abs(p[k] - r[k]) < .35 and abs(p[1 - k] - r[1 - k]) > 2.5 and abs(p[k] - v) < 1.3]; return min(c, key=lambda x: abs(x - v)) if c else v
        s0, s1, t0, t1 = snap(s0, 0), snap(s1, 0), snap(t0, 1), snap(t1, 1); left = left.difference(affinity.rotate(box(s0, t0, s1, t1).buffer(.45), a, origin=(0, 0), use_radians=True))
        if s1 - s0 < 2.6 or t1 - t0 < 2.6: continue
        n, k = max(4, int((s1 - s0) / cell)), max(4, int((t1 - t0) / cell)); S, T = np.meshgrid(s0 + (np.arange(n) + .5) * (s1 - s0) / n, t0 + (np.arange(k) + .5) * (t1 - t0) / k, indexing='ij'); c, s = np.cos(a), np.sin(a)
        for p in split(height(S * c - T * s, S * s + T * c), s0, s1, t0, t1, cell): o.append((a, *p))
    return o

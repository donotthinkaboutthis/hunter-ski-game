"""Lays out a terrain park on a real trail: walks down its line, looks how steep the snow is and how much room there is on both sides, and sets jumps and
rails where they fit, the middle left free. Prints the rows for the parks of mountains/<key>/mountain.js.
usage: python3 tools/hill/parks.py <key> "<trail>[#nth piece]" <from> <to> <big|medium|small> [name on the gate]"""
import json, sys
import numpy as np
from scipy import ndimage as nd
import ground

JUMP = {'roller': (24, 5.2, .10, .34), 'small': (26, 4.2, .10, .30), 'medium': (40, 5.2, .13, .36), 'large': (56, 6.2, .17, .40), 'huge': (68, 7.2, .20, .42)}  # length with landing, half width with shoulder, least and most fall
RAILS = [('box', 7, 'wide', 7), ('flatdown', 10, 'rail', 10), ('rainbow', 9, 'tube', 8), ('kink', 12, 'wide', 9), ('tube', 9, 'box', 8), ('rail', 11, 'flatdown', 11)]


js = lambda s: f'"{s}"' if "'" in s else f"'{s}'"


def profile(G, name):
    J = json.load(open(G.OUT + '/mountain.json')); n, k = (name.split('#') + ['1'])[:2]; T = [t for t in J['trails'] if t['n'] == n]; p = np.array(T[int(k) - 1]['p']); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; s = np.arange(0, L[-1], 2.); q = np.stack([np.interp(s, L, p[:, i]) for i in (0, 1)], 1); d = np.gradient(q, axis=0); d /= np.hypot(*d.T)[:, None]; r = np.stack([-d[:, 1], d[:, 0]], 1)
    S = np.load(f'{G.T0}/snow.npy'); y = nd.map_coordinates(S, [q[:, 1] / G.C - .5, q[:, 0] / G.C - .5], order=1); fall = -np.gradient(nd.gaussian_filter1d(y, 6), 2.); full = (np.load(f'{G.T0}/veg.npy') > 2) | np.load(f'{G.T0}/built.npy'); im = G.Image.new('L', (G.NW, G.NH)); dr = G.ImageDraw.Draw(im); [dr.ellipse([x / G.R - 2, z / G.R - 2, x / G.R + 2, z / G.R + 2], fill=1) for x, z in J['towers']]; full = full | (np.asarray(im) > 0); room = np.zeros((len(s), 2))
    for i, sg in enumerate((-1, 1)):
        o = np.arange(0, 60, 1.)
        for a in range(len(s)): u = q[a] + r[a] * sg * o[:, None]; j, k2 = np.clip((u[:, 1] / G.R).astype(int), 0, G.NH - 1), np.clip((u[:, 0] / G.R).astype(int), 0, G.NW - 1); m = full[j, k2]; room[a, i] = o[m.argmax()] if m.any() else 60
    tw = np.abs(np.degrees(np.arctan2(d[:, 0], d[:, 1])[:, None] - np.degrees(0)))[:, 0]; return s, fall, room, L[-1], np.unwrap(np.arctan2(d[:, 0], d[:, 1])), len(T), T[int(k) - 1]['d']


def lay(key, name, a, b, size, sign=None):
    G = ground.use(key); s, fall, room, L, turn, n, d = profile(G, name); b = min(b, L - 25); out, x, k, row = [], a + 14, 0, []
    print(f'// {name} [{d}] {L:.0f} m, {n} of that name'); [print(f'//   {int(s[i])} m: fall {fall[i]:.2f}, room {room[i, 0]:.0f} left {room[i, 1]:.0f} right') for i in range(int(a / 2), min(len(s), int(b / 2)), 20)]
    want = {'big': ['medium', 'large', 'large', 'huge', 'large'], 'medium': ['small', 'medium', 'medium', 'large'], 'small': ['roller', 'small', 'roller', 'small']}[size]; rail = 0

    def fits(kind, x, side):
        l, w, lo, hi = JUMP[kind]; i, j = int((x - 4) / 2), int((x + l) / 2)
        if j >= len(s) or x + l > b: return None
        f = fall[i:j]; m = room[i:j, side].min()
        if f.mean() < lo or f.max() > hi + .1 or f.mean() > hi or abs(turn[j] - turn[i]) > .35: return None
        o = min(m - w - 1.2, {'huge': 17, 'large': 14, 'medium': 11.5}.get(kind, 9.5)); return o if o > w + 1.6 else None
    while x < b - 20:
        if k % 3 == 0:  # two rails side by side
            u, l1, v, l2 = RAILS[rail % len(RAILS)]; i, j = int(x / 2), min(len(s) - 1, int((x + 14) / 2)); m = room[i:j + 1].min(0)
            if fall[i:j].mean() > .06 and fall[i:j].max() < .42: rail += 1; [row.append((t, round(x) + q, sg * round(min(5.5, w - 2.5), 1), e)) for t, q, sg, w, e in ((u, 0, -1, m[0], l1), (v, 1, 1, m[1], l2)) if w > 5.5]; x += 26
            else: x += 6
        else:
            w = want[(k - k // 3) % len(want)]; order = list(JUMP)[1:] if size != 'small' else ['small', 'roller']; got = 0
            for side, first in ((0, w), (1, order[max(0, order.index(w) - (k % 2))] if w in order else w)):
                for kind in [first] + [q for q in reversed(order) if order.index(q) < order.index(first)] if first in order else [first, 'small']:
                    o = fits(kind, x + 4 * side, side)
                    if o: row.append((kind, round(x + 4 * side), round((1 if side else -1) * o, 1))); got = max(got, JUMP[kind][0] + 4 * side); break
            x += got + 4 if got else 8
            if not got and k > 60: break
        k += 1
        if k > 200: break
    row.sort(key=lambda r: r[1]); cuts = []; cur = [a]; lo = a  # stretches of 150 m, cut between two features
    end = lambda r: r[1] + (JUMP[r[0]][0] if r[0] in JUMP else r[3] + 3); part = []
    for r in row:
        if part and end(r) - lo > 170 and r[1] - max(map(end, part)) > 1: m = round((r[1] + max(map(end, part))) / 2); cuts.append((lo, m, part)); lo, part = m, []
        part.append(r)
    if part: cuts.append((lo, round(min(b, max(map(end, part)) + 6)), part))
    nm, nth = (name.split('#') + ['1'])[:2]
    for i, (u, v, p) in enumerate(cuts): print(f"  park({js(nm)}, [{round(u)}, {v}], [{', '.join('[' + ', '.join(js(q) if isinstance(q, str) else f'{q:g}' for q in r) + ']' for r in p)}]{', ' + str(round(u) + 8) + (', ' + js(sign) if sign else '') if i == 0 else ''}),")


if __name__ == '__main__': k, n, a, b, z, *r = sys.argv[1:]; lay(k, n, float(a), float(b), z, r[0] if r else None)

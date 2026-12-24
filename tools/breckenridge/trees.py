"""The trees of the Tenmile Range in winter: spruce and fir with narrow spires, lodgepole pine with a bare trunk under a short crown, aspen without leaves.
Uses the twig and needle geometry of tools/trees.py. usage: python3 tools/breckenridge/trees.py <work dir> <out dir> [models|all]
"""
import base64, json, math, os, sys
import bpy
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import trees as T
from trees import B, Q, bleed, bark, card, emis, mesh, needleSpray, nrm, quadBark, scene, shoot, spray, twigSpray

TMP, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'; T.TMP = TMP; os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
Z = np.array([0, 0, 1.])
# atlas: spruce needles, pine needles over two strips of bark (conifer, aspen) and the aspen twigs
strip = lambda u, k, _: np.stack([(k + np.clip(u[:, 0], 0, 1) * .96 + .02) * .25, 1 - (1 + 1 - (np.mod(u[:, 1], 1.0001) * .96 + .02)) * .5], 1)


def spruce(seed, R, H=18., thin=1.):
    r = np.random.default_rng(seed); b = B(); z = np.linspace(0, 1, 9); bend = r.normal(0, .07, (9, 2)).cumsum(0) * .22; bend[0] = 0; P = np.c_[bend, z * H]; quadBark(b, P, .19 * (1 - z * .97) + .010, 1., 7, 0, at=strip); n = int(270 * thin); base = r.uniform(.015, .06)
    for i in range(n):
        t = base + (1 - base) * ((i + .5) / n) ** .90; k = (t - base) / (1 - base); L = (R * (1 - k) ** .86 * (.80 + .20 * min(1, k * 9)) + .19 * (1 - k) ** .6 + .035) * r.uniform(.66, 1.20); az = i * 2.39996 + r.normal(0, .4); el = -.52 + 1.0 * k ** 1.35 + .55 * max(0, (k - .86) / .14) + r.normal(0, .10)  # the last whorls point up into the leader
        o = np.array([np.interp(t, z, P[:, 0]), np.interp(t, z, P[:, 1]), t * H]); d = np.array([math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)]); card(b, o, d, Z, L * 1.08, L * r.uniform(.85, 1.15) + .20 * (1 - k) ** .7 + .02, .26 * (1 - k) + .04, r.uniform(.80, 1.12), o - [0, 0, L * .5], 0, 3, r.uniform(.5, .95), r.random() < .5)
    for a in (0, 2.1, 4.2): card(b, np.array([P[-1, 0], P[-1, 1], H * .965]), np.array([math.cos(a) * .05, math.sin(a) * .05, 1]), np.array([math.cos(a + 1.5), math.sin(a + 1.5), .1]), H * .046, .11, 0, 1., P[-1] - Z, 0, 2, .2)
    return b


def pine(seed, R, base, H=18.):
    r = np.random.default_rng(seed); b = B(); z = np.linspace(0, 1, 11); bend = r.normal(0, .10, (11, 2)).cumsum(0) * .30; bend[0] = 0; P = np.c_[bend, z * H]; quadBark(b, P, .150 * (1 - z * .90) + .008, 1., 7, 0, at=strip); at = lambda t: np.array([np.interp(t, z, P[:, 0]), np.interp(t, z, P[:, 1]), t * H]); n = 118
    for i in range(16):  # dead limbs that the shade killed
        t = r.uniform(base * .30, base * 1.05); az = r.uniform(0, 6.28); L = r.uniform(.35, 1.15); d = np.array([math.cos(az), math.sin(az), r.uniform(-.35, .15)]); o = at(t); quadBark(b, [o, o + d * L * .5 + [0, 0, -.03], o + d * L + [0, 0, -.12]], np.array([.020, .013, .004]), .9, 3, 0, at=strip)
    for i in range(n):
        k = ((i + .5) / n) ** .82; t = base + (1 - base) * k; L = (R * math.sin(math.pi * min(1, .20 + .80 * k) ** .72) ** .8 * (1 - .30 * k) + .30) * r.uniform(.60, 1.22); az = i * 2.39996 + r.normal(0, .5); el = -.12 + .95 * k ** 1.2 + r.normal(0, .16); o = at(t)
        d = np.array([math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)]); card(b, o, d, nrm(Z + r.normal(0, .25, 3)), L, L * r.uniform(.85, 1.2) + .20, -.10 + .16 * (1 - k), r.uniform(.78, 1.14), o - [0, 0, L * .4], 1, 2, r.uniform(.2, .6), r.random() < .5)
    for a in (0, 2.1, 4.2): card(b, np.array([P[-1, 0], P[-1, 1], H * .95]), np.array([math.cos(a) * .25, math.sin(a) * .25, 1]), np.array([math.cos(a + 1.5), math.sin(a + 1.5), .1]), H * .055, .5, 0, 1., P[-1] - Z, 1, 2, .2)
    return b


def aspen(seed, H=14.):
    r = np.random.default_rng(seed); b = B(); tips = []

    def limb(p, d, L, rad, lv):
        n = {0: 9, 1: 5, 2: 4}[lv]; q = [np.array(p, float)]; D = nrm(np.array(d, float)); dirs = [D]
        for i in range(n): D = nrm(D + r.normal(0, {0: .05, 1: .13, 2: .18}[lv], 3) + np.array([0, 0, {0: .05, 1: .14, 2: .07}[lv]])); q.append(q[-1] + D * L / n); dirs.append(D)
        q = np.array(q); t = np.linspace(0, 1, n + 1); quadBark(b, q, rad * (1 - t * .82), 1., {0: 7, 1: 5, 2: 3}[lv], 1, at=strip)

        def at(t): i = min(int(t * n), n - 1); f = t * n - i; return q[i] * (1 - f) + q[i + 1] * f, dirs[i]
        if lv < 2:
            m = 14 if lv == 0 else 4; lo = .42 if lv == 0 else .3
            for j in range(m):
                tt = lo + (1 - lo) * (j + r.random()) / m; o, dd = at(min(tt, .98)); az = j * 2.4 + r.uniform(-.5, .5); s = np.array([math.cos(az), math.sin(az), 0]); s = nrm(s - dd * np.dot(s, dd)); a = r.uniform(.65, 1.05); limb(o, dd * math.cos(a) + s * math.sin(a), L * ((.27 if lv == 0 else .50) * (1 - .60 * (tt - lo) / (1 - lo))) * r.uniform(.75, 1.2), rad * (1 - tt * .78) * .42, lv + 1)
        else:
            for j in range(2): o, dd = at([.55, .98][j]); tips.append((o, nrm(dd + r.normal(0, .35, 3) * (j < 1)), r.uniform(.8, 1.35)))
        if lv == 1: o, dd = at(.97); tips.append((o, dd, 1.25))
    limb([0, 0, -.2], Z, H * .92, .115, 0)
    for o, d, L in tips: card(b, o, d, nrm(np.cross(d, r.normal(size=3))), L, L * .9, -.04, 1., np.array([0, 0, H * .55]), 1, 1, .12, r.random() < .5, qy=1)
    v = np.concatenate(b.v); k = np.minimum([.225 * H / np.abs(v[:, :2]).max()] * 2 + [H / v[:, 2].max()], [1, 1, 9]); b.v = [q * k for q in b.v]; return b


def aspenBark():
    from scipy import ndimage as nd
    r = np.random.default_rng(9); g = lambda sy, sx: (lambda a: (a - a.min()) / np.ptp(a))(nd.gaussian_filter(r.normal(size=(512, 512)), (sy, sx), mode='wrap')); c = np.array([[[196, 194, 176]]]) * (.80 + .28 * g(30, 40)[..., None]) + 10 * (g(2, 5)[..., None] - .5)
    scar = np.clip((g(3, 17) - .70) * 9, 0, 1)[..., None]; eye = np.clip((g(7, 9) - .80) * 12, 0, 1)[..., None]; c = c * (1 - .72 * np.maximum(scar, eye)) + np.array([[[38, 34, 30]]]) * .72 * np.maximum(scar, eye); return Image.fromarray(np.uint8(np.clip(c, 0, 255))).convert('RGBA')


def dusted(im, share, seed):
    """a light fall of snow on a spray: soft patches that also close the small gaps between the needles, over the given share of it"""
    from scipy import ndimage as nd
    r = np.random.default_rng(seed); a = np.asarray(im).astype(np.float32); h, w = a.shape[:2]; g = lambda s: (lambda v: (v - v.mean()) / v.std())(nd.gaussian_filter(r.normal(size=(h, w)), s)); al = a[..., 3] / 255; n = g(w / 48) + .8 * g(w / 130) + .5 * g(w / 330); on = al > .5
    t = np.quantile(n[on], 1 - share); m = np.clip((n - t) / 1.7 + .45, 0, 1) * np.clip(nd.gaussian_filter(al, w / 320) * 1.3, 0, 1); c = np.array([206, 216, 231.]) * (.90 + .10 * np.clip(g(w / 120), -1, 1))[..., None]; m3 = m[..., None] * .74
    A = np.maximum(al, np.clip(m * 1.3 - .5, 0, 1)); mix = np.where(al[..., None] > .02, a[..., :3], c); return Image.fromarray(np.uint8(np.clip(np.concatenate([mix * (1 - m3) + c * m3, A[..., None] * 255], 2), 0, 255)))


def atlas():
    A = Image.new('RGBA', (2048, 2048)); big = lambda im: bleed(im.resize((984, 984), Image.LANCZOS))
    A.paste(big(dusted(spray(needleSpray, 5, 'spruce.png', snowy=0, green=((.018, .042, .027), (.034, .057, .031))), .17, 3)), (20, 20))
    A.paste(big(dusted(spray(needleSpray, 6, 'pine.png', snowy=0, long=(.030, .050), fine=520, gap=.064, wide=.0021, green=((.038, .060, .024), (.060, .079, .031))), .12, 4)), (1044, 20))
    A.paste(bark(0).resize((512, 1024)), (0, 1024)); A.paste(aspenBark().resize((512, 1024)), (512, 1024)); A.paste(big(spray(twigSpray, 8, 'twig.png', snowy=.30)), (1044, 1044)); A.save(TMP + 'atlas.png'); A.save(OUT + 'tree_atlas.webp', quality=88, method=4)


def models():
    L = [spruce(1, 1.75), spruce(2, 1.35), spruce(3, 2.15), spruce(4, 1.05, thin=.85), pine(11, 1.55, .50), pine(12, 1.85, .40), pine(13, 1.35, .60), pine(14, 1.65, .30), aspen(21), aspen(22), aspen(23), aspen(24)]; high = [18.] * 8 + [14.] * 4; meta, blob = [], b''
    for i, t in enumerate(L):
        v, f, c, u, n = t.get(); tri = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); v2 = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); n2 = np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1); assert len(v) < 65536; d = dict(nv=len(v), nt=len(tri), off=len(blob), h=high[i])
        for q in (v2.astype('<f4'), np.round(np.clip(n2, -1, 1) * 127).astype('i1'), np.round(np.clip(u, 0, 1) * 65535).astype('<u2'), np.round(np.clip(c[:, 0], 0, 1.2) * 200).astype('u1'), tri.astype('<u2')): blob += q.tobytes(); blob += b'\0' * (-len(blob) % 4)
        meta.append(d); print('tree', i, len(v), len(tri), flush=True)
    open(OUT + 'trees.txt', 'wb').write(base64.b64encode(blob)); json.dump(meta, open(OUT + 'trees.json', 'w')); return L, high


WIDE = [328, 328, 464]  # pixels across the frame at 1024 high; the aspens are squeezed into tiles as wide as the others


def portraits(L, high, part=None):
    tw, ch = 328, 1024; img = bpy.data.images.load(TMP + 'atlas.png')
    for i in range(24):
        if part is not None and i % 4 != part: continue
        k = i // 8; cw = WIDE[k]; t = L[k * 4 + i % 4]; az = (i % 8) // 4 * 2.0 + .4; H = high[k * 4]; top = H * 1.06; s, c = scene(cw, ch, 0, 16); img = bpy.data.images.load(TMP + 'atlas.png'); mats = [emis('col', img), emis('nor', img)]; c.data.sensor_fit = 'VERTICAL'; c.rotation_euler = (math.pi / 2, 0, 0); c.data.ortho_scale = top; c.location = (0, -60, top / 2 - .02 * H)
        v, f, cc, u, n = t.get(); ca, sa = math.cos(az), math.sin(az); M = np.array([[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]]); v = v @ M.T; n = nrm(n @ M.T); o = mesh('t', v, f, cc, u, n, mats[0])
        for j, nm in enumerate('cn'): o.data.materials[0] = mats[j]; shoot(TMP + f'p{nm}{i}.png', j == 1)
        print('portrait', i, flush=True)


def sheet():
    tw, ch = 328, 1024; col = Image.new('RGBA', (tw * 8, ch * 3)); nor = col.copy()
    for i in range(24):
        for im, nm in ((col, 'c'), (nor, 'n')): im.paste(Image.open(TMP + f'p{nm}{i}.png').resize((tw, ch), Image.LANCZOS), ((i % 8) * tw, i // 8 * ch))
    c = bleed(col); c.save(OUT + 'forest_color.webp', quality=84, method=4); bleed(nor).convert('RGB').resize((tw * 4, ch * 3 // 2), Image.LANCZOS).save(OUT + 'forest_normal.webp', quality=82); g = Image.new('RGB', c.size, (150, 175, 210)); g.paste(col, (0, 0), col); g.resize((tw * 5, ch * 15 // 8)).save(TMP + 'look.jpg', quality=88)


if __name__ == '__main__':
    what = sys.argv[3] if len(sys.argv) > 3 else 'all'
    if what in ('atlas', 'all'): atlas()
    if what in ('models', 'all'): models()
    if what.startswith('part'): portraits(*models(), int(what[4:]))
    if what == 'all': portraits(*models())
    if what in ('sheet', 'all'): sheet()

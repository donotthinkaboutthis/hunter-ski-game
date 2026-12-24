"""Stands of about a dozen trees on one card, for the woods beyond the surveyed square. Built from the single tree atlas.
usage: python3 tools/clumps.py <trees dir> [west]"""
import os, sys
import numpy as np
from PIL import Image

A = sys.argv[1]; WEST = sys.argv[-1] == 'west'; ROWS = 3 if WEST else 2; TW, TH, SS = 256, 128, 4; W, H = TW * SS, TH * SS; tw = H // 2
col = Image.open(f'{A}/forest_color.webp').convert('RGBA').resize((tw * 8, H * ROWS), Image.BOX); nrm = Image.open(f'{A}/forest_normal.webp').convert('RGB').resize((tw * 8, H * ROWS), Image.BOX)
C = np.asarray(col).astype(np.float32) / 255; N = np.asarray(nrm).astype(np.float32) / 255; rng = np.random.default_rng(4)
out, onr = np.zeros((TH * 3, TW * 8, 4), np.float32), np.zeros((TH * 3, TW * 8, 3), np.float32)
# hardwoods with some spruce in the east. In the west spruce, lodgepole with a few spruces, aspen with a few pines
PLAN = ((15, (1., 0, 0)), (16, (.12, .88, 0)), (17, (.04, .22, .74))) if WEST else ((13, 1.), (15, .35), (17, .10))
for row, (count, mix) in enumerate(PLAN):
    for k in range(8):
        conifers = mix if WEST else 0. if row == 2 and k < 5 else mix
        rgb, nn, a = np.zeros((H, W, 3), np.float32), np.zeros((H, W, 3), np.float32), np.zeros((H, W), np.float32)
        xs = (np.arange(count) + rng.uniform(-.45, .45, count)) / (count - 1); rng.shuffle(xs)
        for i in range(count):
            depth = 1 - i / (count - 1); kind = rng.choice(3, p=np.array(conifers) / sum(conifers)) if WEST else 0 if rng.random() < conifers else 1; s = rng.uniform(.62, 1.) * (.9 if not WEST and kind == 0 and conifers < .9 else .8 if WEST and kind == 2 else 1.) * (1 - .22 * (2 * abs(xs[i] - .5)) ** 3); t = rng.integers(8); r0 = kind * H
            w, h = max(8, int(tw * s * rng.uniform(.95, 1.25))), int(H * s); box = (t * tw, r0, (t + 1) * tw, r0 + H); flip = rng.random() < .5
            src = np.dstack([C[box[1]:box[3], box[0]:box[2]], N[box[1]:box[3], box[0]:box[2]]]); jj = (np.arange(h) * H // h); ii = np.arange(w) * tw // w; ii = ii[::-1] if flip else ii; src = src[jj][:, ii]
            if flip: src[..., 4] = 1 - src[..., 4]
            x = int(.07 * W + xs[i] * .86 * W - w / 2); y = H - h - int(depth * .05 * H); x0, x1, y0 = max(0, x), min(W, x + w), max(0, y); src = src[y0 - y:, x0 - x:x1 - x]; y1 = y0 + src.shape[0]
            sa = src[..., 3]; sa = np.clip((sa - .12) * 1.6, 0, 1); q = sa[..., None]; shade = 1 - .38 * depth
            rgb[y0:y1, x0:x1] = rgb[y0:y1, x0:x1] * (1 - q) + src[..., :3] * shade * q; nn[y0:y1, x0:x1] = nn[y0:y1, x0:x1] * (1 - q) + src[..., 4:7] * q; a[y0:y1, x0:x1] = 1 - (1 - a[y0:y1, x0:x1]) * (1 - sa)
        f = lambda v: v.reshape(TH, SS, TW, SS, -1).mean((1, 3)); al = f(a)[..., 0]; c = f(rgb) / np.maximum(al, 1e-3)[..., None]; n = f(nn) / np.maximum(al, 1e-3)[..., None]; m = al > .04; al[:2] = 0; al[:, :2] = 0; al[:, -2:] = 0
        c[~m] = c[m].mean(0); n[~m] = (.5, .3, .6); out[row * TH:(row + 1) * TH, k * TW:(k + 1) * TW] = np.dstack([c, al]); onr[row * TH:(row + 1) * TH, k * TW:(k + 1) * TW] = n
Image.fromarray((np.clip(out, 0, 1) * 255).round().astype('uint8'), 'RGBA').save(f'{A}/clump_color.webp', quality=82, alpha_quality=90, method=6, exact=True)
Image.fromarray((np.clip(onr, 0, 1) * 255).round().astype('uint8')).save(f'{A}/clump_normal.webp', quality=80, method=6)
for f in ('clump_color', 'clump_normal'): print(f, os.path.getsize(f'{A}/{f}.webp') // 1024, 'KB')

"""A clear winter picture of the land round one mountain from Sentinel-2 (level 2A, COGs on AWS): bands B02 B03 B04 B08 at 10 m for the inner square and at
50 m for the outer one, as <work>/<key>/sat_<mid|far>.npy, and the sun of that day in scene.json.
A mountain whose trees were white with new snow that day has a second day, green, that shows which of them keep their needles: <work>/<key>/green_*.npy.
usage: python3 tools/hill/sat.py <key> [list | YYYYMMDD | green]"""
import concurrent.futures as cf, json, os, re, sys, time, urllib.request
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dem  # sets up GDAL for the network
from hills import HILL, WORK
from wide import FAR, MID, frame

B = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/'; BANDS = ('B02', 'B03', 'B04', 'B08')


def get(u):
    for i in range(5):
        try: return urllib.request.urlopen(u, timeout=40).read()
        except Exception as e: err = e; time.sleep(1 + i)
    raise err


def squares(key):
    """the MGRS squares that the outer square touches, the one of the mountain itself first"""
    import mgrs; from pyproj import Transformer
    m = mgrs.MGRS(); q = HILL[key]; x, z, w, h = q['box']; t = Transformer.from_crs(q['epsg'], 4326, always_xy=True); o = {}; S = 40000
    for r in (0, 9000, 20000, 30000, S):
        for a in (-1, -.5, 0, .5, 1):
            for b in (-1, -.5, 0, .5, 1): lo, la = t.transform(x + w / 2 + a * r, z - h / 2 + b * r); s = m.toMGRS(la, lo, MGRSPrecision=0); o.setdefault(s.zfill(5), min(r, 9001))
    return o


def scenes(sq, months, years=(2026, 2025, 2024, 2023, 2022, 2021)):
    z, l, s = int(sq[:-3]), sq[-3], sq[-2:]; ls = lambda y, m: re.findall(r'<Prefix>([^<]+)</Prefix>', get(f'{B}?list-type=2&delimiter=/&prefix=sentinel-s2-l2a-cogs/{z}/{l}/{s}/{y}/{m}/').decode())[1:]

    def meta(k):
        n = k.strip('/').split('/')[-1]
        try: p = json.loads(get(f'{B}{k}{n}.json'))['properties']; return dict(k=k, n=n, day=n.split('_')[2], cloud=p.get('eo:cloud_cover', 99), empty=p.get('s2:nodata_pixel_percentage', 0) or 0, snow=p.get('s2:snow_ice_percentage', 0) or 0, dark=p.get('s2:cloud_shadow_percentage', 0) or 0, az=p.get('view:sun_azimuth'), el=p.get('view:sun_elevation'), off=p.get('earthsearch:boa_offset_applied'), base=p.get('s2:processing_baseline'))
        except Exception: return None
    with cf.ThreadPoolExecutor(16) as ex: K = sum(ex.map(lambda a: ls(*a), [(y, m) for y in years for m in months]), []); return [r for r in ex.map(meta, K) if r]


def main(key, how=None):
    q = HILL[key]; south = 32700 < q['epsg'] < 32800; months = (8, 9, 7) if south else (2, 3, 1); S = squares(key); f = f'{WORK}/{key}/scenes.json'
    if os.path.exists(f): R = json.load(open(f))
    else: R = {s: scenes(s, months) for s in S}; json.dump(R, open(f, 'w'))
    first = min(S, key=lambda s: S[s]); core = [s for s in S if S[s] <= 9000]
    score = lambda r: r['cloud'] + r['empty'] * .8 + r['dark'] + max(0, 90 - r['snow']) * .2 + max(0, 30 - (r['el'] or 0)) * .6 + (6 if r['day'][4:6] in ('03', '09') and int(r['day'][6:]) > 14 else 0)
    L = sorted(R[first], key=score)
    if how == 'list': print(first, 'core', core, 'all', list(S)); [print(round(score(r), 1), r['day'], r['n'], 'cloud', round(r['cloud'], 1), 'empty', round(r['empty'], 1), 'snow', round(r['snow'], 1), 'sun', round(r['az']), round(r['el'], 1), r['off'], r['base']) for r in L[:14]]; return
    tag = 'green' if how == 'green' else 'sat'; day = q['green'] if how == 'green' else how or q.get('sat') or L[0]['day']; use = {}
    for s in S:
        same = [r for r in R[s] if r['day'] == day]; best = sorted(same or R[s], key=score); alt = sorted(R[s], key=score); r = best[0] if best and (score(best[0]) < 45 or not alt) else alt[0] if alt else None
        if r: use[s] = r
    m = use[first]; json.dump(dict(day=day, az=m['az'], el=m['el'], use={s: r['n'] for s, r in use.items()}), open(f'{WORK}/{key}/{"green" if how == "green" else "scene"}.json', 'w')); print(key, day, 'sun', m['az'], m['el'], {s: (r['day'], round(r['cloud'], 1)) for s, r in use.items()}, flush=True)
    import rasterio
    from rasterio.warp import Resampling, reproject
    def band(a):
        b, (nm, how) = a; T, n, crs = frame(key, nm); o = np.full((n, n), np.nan, np.float32); lst = sorted(use, key=lambda s: (use[s]['day'] != day, S[s]))
        for s in lst if nm == FAR else [s for s in lst if S[s] <= 9001]:
            r = use[s]; t = np.zeros((n, n), np.float32)
            try:
                with rasterio.open(f"/vsicurl/{B}{r['k']}{b}.tif") as src: reproject(rasterio.band(src, 1), t, dst_transform=T, dst_crs=crs, src_nodata=0, dst_nodata=0, resampling=how, num_threads=2)
            except rasterio.errors.RasterioIOError as e: print(s, b, str(e)[:90]); continue
            if r['off'] is False and float(r['base'] or 0) >= 4: t = np.where(t > 0, np.maximum(t - 1000, 1), 0)
            k = np.isnan(o) & (t > 0); o[k] = t[k]
            if np.isfinite(o).all(): break
        return b, nm, o
    for nm, how2 in ((MID, Resampling.cubic), (FAR, Resampling.average)):
        with cf.ThreadPoolExecutor(4) as ex: A = [o for _, _, o in ex.map(band, [(b, (nm, how2)) for b in BANDS])]
        A = np.stack(A); print(nm, 'empty', np.isnan(A).mean().round(4), 'brightness', np.nanpercentile(A[:3].mean(0), [2, 25, 50, 75, 98]).round(), flush=True); np.save(f'{WORK}/{key}/{tag}_{nm}.npy', A.astype(np.float32))


if __name__ == '__main__': main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)

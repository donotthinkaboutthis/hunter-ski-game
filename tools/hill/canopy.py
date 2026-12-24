"""Height of trees and houses over the ground of one mountain's box, half a metre a cell, in centimetres: <work>/<key>/chm.npy (uint16, row 0 is the north edge).
United States: the USGS laser point clouds (Entwine tiles on AWS), the highest return in each cell less the bare ground. Elsewhere: the one metre canopy
height map of Meta and WRI (version 2), which a network has read from satellite pictures.   usage: python3 tools/hill/canopy.py <key>"""
import io, json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dem import grid
from hills import HILL, WORK

EPT = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/'; CHM = '/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm/{}.tif'
CLOUD = {
    'snowbird': ['NV_USFSR4_2_D23', 'USGS_LPC_UT_Central_QL1_B1_2018_LAS_2019', 'UT_StatewideNCentral_4_2020'], 'brighton': ['NV_USFSR4_2_D23', 'USGS_LPC_UT_Central_QL1_B1_2018_LAS_2019', 'UT_StatewideNCentral_4_2020'],
    'deervalley': ['NV_USFSR4_2_D23', 'UT_StatewideNCentral_4_2020', 'USGS_LPC_UT_FEMAHQ_B2_QL1_2018_LAS_2019', 'USGS_LPC_UT_Central_QL1_B1_2018_LAS_2019'], 'jacksonhole': ['WY_GrandTetonNP_1_D22', 'WY_NConverse_3_2020', 'WY_NConverse_5_2020'],
    'heavenly': ['CA_SierraNevada_8_2022', 'NV_WestCentralEarthMRI_6_2020', 'USGS_LPC_NV_Reno_Carson_QL1_2017_LAS_2018'], 'palisades': ['CA_SierraNevada_5_2022', 'CA_SierraNevada_6_2022', 'USGS_LPC_CA_NoCAL_Wildfires_B1_2018'],
    'bigsky': ['MT_StatewideP4_5_B22', 'MT_Statewide_P3_3_B21'], 'stratton': ['USGS_LPC_VT_Western_2017_LAS_2018', 'USGS_LPC_VT_Windham_CO_2015_LAS_2017'],
}
R = .5  # metres a cell
MOST = 9.  # points a square metre are enough to find the tops


def get(u):
    for i in range(7):
        try: return urllib.request.urlopen(u, timeout=60).read()
        except Exception as e: err = e; time.sleep(1 + i)
    raise err


def nodes(name, key):
    """the octree boxes over the mountain, coarse ones first, until there are points enough"""
    from pyproj import Transformer
    m = json.loads(get(f'{EPT}{name}/ept.json')); b = m['bounds']; S = b[3] - b[0]; x, z, w, h = HILL[key]['box']; t = Transformer.from_crs(HILL[key]['epsg'], 3857, always_xy=True); X, Y = t.transform([x, x, x + w, x + w], [z - h, z, z - h, z]); q = (min(X), min(Y), max(X), max(Y))
    hit = lambda d, i, j: b[0] + i * S / 2 ** d < q[2] and b[0] + (i + 1) * S / 2 ** d > q[0] and b[1] + j * S / 2 ** d < q[3] and b[1] + (j + 1) * S / 2 ** d > q[1]; N = {}; todo = ['0-0-0-0']; k2 = (q[2] - q[0]) / w
    while todo:
        with ThreadPoolExecutor(24) as ex: hs = list(ex.map(lambda k: json.loads(get(f'{EPT}{name}/ept-hierarchy/{k}.json')), todo))
        todo = []
        for g in hs:
            for k, v in g.items():
                d, i, j, _ = map(int, k.split('-'))
                if not hit(d, i, j): continue
                if v == -1: todo.append(k)
                else: N[k] = v
    # by depth: boxes at the rim hold points outside, so the count is only a guide
    o, n = [], 0
    for d in range(30):
        g = [k for k in N if k.split('-')[0] == str(d) and N[k] > 0]
        if not g: continue
        if n / (w * h * k2 * k2) > MOST: break
        o += g; n += sum(N[k] for k in g)
    return m, o, n


def work(a):
    key, name, ks, part, b, S = a; import laspy; from pyproj import Transformer
    x, z, w, h = HILL[key]['box']; r = HILL[key]['res']; D = np.load(f'{WORK}/{key}/dem.npy', mmap_mode='r'); nz, nx = int(h / R), int(w / R); o = np.lib.format.open_memmap(part, 'w+', np.uint16, (nz, nx)); inv = Transformer.from_crs(3857, HILL[key]['epsg'], always_xy=True); gd = []
    def fetch(k): return k, get(f'{EPT}{name}/ept-data/{k}.laz')
    with ThreadPoolExecutor(6) as ex:
        for i in range(0, len(ks), 24):
            for k, raw in ex.map(fetch, ks[i:i + 24]):
                l = laspy.read(io.BytesIO(raw)); X, Y = np.asarray(l.x), np.asarray(l.y); d, a1, a2, _ = map(int, k.split('-')); s = S / 2 ** d; cx, cy = b[0] + (a1 + .5) * s, b[1] + (a2 + .5) * s
                if s > 6000: U, V = inv.transform(X, Y)
                else:  # inside one box of the tree a polynomial stands in for the projection
                    g = np.linspace(-1, 1, 5); gx, gy = [v.ravel() for v in np.meshgrid(g, g)]; P = lambda u, v: np.stack([np.ones_like(u), u, v, u * v, u * u, v * v], 1); e, n = inv.transform(cx + gx * s / 2, cy + gy * s / 2); c = np.linalg.lstsq(P(gx, gy), np.stack([e - e[12], n - n[12]], 1), rcond=None)[0]; q = P((X - cx) * 2 / s, (Y - cy) * 2 / s) @ c; U, V = q[:, 0] + e[12], q[:, 1] + n[12]
                U -= x; V = z - V; cl = np.asarray(l.classification); m = (U >= 0) & (U < w) & (V >= 0) & (V < h) & (cl != 7) & (cl != 18); U, V, Z, cl = U[m], V[m], np.asarray(l.z)[m], cl[m]
                if not len(U): continue
                t = Z - D[(V / r).astype(np.int32), (U / r).astype(np.int32)]
                if (cl == 2).sum() > 50: gd.append(float(np.median(t[cl == 2])))
                v = np.clip(t * 100, 0, 7500); v[t > 75] = 0; j = (V / R).astype(np.int64) * nx + (U / R).astype(np.int64); f = o.reshape(-1); np.maximum.at(f, j, v.astype(np.uint16))
    o.flush(); return gd


def laser(key):
    O = None; x, z, w, h = HILL[key]['box']; nz, nx = int(h / R), int(w / R)
    for name in CLOUD[key]:
        t0 = time.time(); m, ks, n = nodes(name, key); b = m['bounds']; parts = [f'{WORK}/{key}/part{i}.npy' for i in range(4)]
        if n < 1e5: print(name, 'no points here'); continue
        with Pool(4) as p: G = sum(p.map(work, [(key, name, ks[i::4], parts[i], b, b[3] - b[0]) for i in range(4)]), [])
        a = np.load(parts[0])
        for q in parts[1:]: np.maximum(a, np.load(q, mmap_mode='r'), out=a)
        for q in parts: os.remove(q)
        # squares of 32 m that this survey reached
        s = 64; H = a[:nz // s * s, :nx // s * s].reshape(nz // s, s, nx // s, s); got = (H > 0).mean((1, 3)) > .02; print(name, round(n / 1e6), 'M points,', len(ks), 'boxes, reaches', got.mean().round(3), 'ground off by', np.round(np.median(G), 2) if G else '-', round(time.time() - t0), 's', flush=True)
        if O is None: O, seen = a, got
        else:
            new = got & ~seen
            for j, i in zip(*np.nonzero(new)): O[j * s:(j + 1) * s, i * s:(i + 1) * s] = a[j * s:(j + 1) * s, i * s:(i + 1) * s]
            seen |= got; print('   fills', new.mean().round(3))
        if seen.mean() > .985: break
    return O


def satellite(key):
    import rasterio
    from rasterio.warp import Resampling, reproject, transform_bounds
    T, w, h, crs = grid(key, 1.); x, z, bw, bh = HILL[key]['box']; b = transform_bounds(crs, 4326, x, z - bh, x + bw, z, densify_pts=20); n = 2 ** 10; import math
    X = lambda lo: int((lo + 180) / 360 * n); Y = lambda la: int((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n); o = np.zeros((h, w), np.float32)
    for i in range(X(b[0]), X(b[2]) + 1):
        for j in range(Y(b[3]), Y(b[1]) + 1):
            k = ''.join(str((i >> s & 1) + 2 * (j >> s & 1)) for s in range(9, -1, -1))
            try:
                with rasterio.open(CHM.format(k)) as s: t = np.zeros((h, w), np.float32); reproject(rasterio.band(s, 1), t, dst_transform=T, dst_crs=crs, src_nodata=s.nodata, dst_nodata=0, resampling=Resampling.bilinear, num_threads=3); print(k, s.dtypes, s.nodata, s.res, float(t.max()), flush=True)
            except rasterio.errors.RasterioIOError as e: print(k, 'none', str(e)[:80]); continue
            o = np.maximum(o, np.where(np.isfinite(t) & (t < 90), t, 0))
    return np.repeat(np.repeat(np.round(o * 100).astype(np.uint16), 2, 0), 2, 1)


def main(key):
    t0 = time.time(); a = laser(key) if key in CLOUD else satellite(key); np.save(f'{WORK}/{key}/chm.npy', a); q = a[::8, ::8]; print(key, a.shape, 'over 2 m', (q > 200).mean().round(3), 'heights over 2 m', (np.percentile(q[q > 200], [5, 50, 95, 99.9]) / 100).round(1) if (q > 200).any() else '-', round(time.time() - t0), 's')


if __name__ == '__main__': main(sys.argv[1])

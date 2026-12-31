"""The bare ground of one mountain's box from the best open survey there is, as <work>/<key>/dem.npy: row 0 is the north edge.
United States: USGS 3DEP one metre lidar. Canada: the HRDEM lidar mosaic where it reaches, MRDEM-30 above it. Alps: swissALTI3D and the lidar of Trentino, South Tyrol and Veneto through the
terrain tiles of Mapterhorn. Japan: the laser
survey of the GSI, from the same tiles. Elsewhere: Copernicus GLO-30.   usage: python3 tools/hill/dem.py <key>"""
import json, os, re, sys, time, urllib.parse, urllib.request
CA = os.path.expanduser('~/.ccr/ca-bundle.crt')
if os.path.exists(CA): os.environ.update(CURL_CA_BUNDLE=CA, SSL_CERT_FILE=CA, GDAL_CURL_CA_BUNDLE=CA)
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MAX_RETRY='6', GDAL_HTTP_RETRY_DELAY='1', VSI_CACHE='TRUE', GDAL_HTTP_MULTIPLEX='YES', GDAL_CACHEMAX='600')
import numpy as np, rasterio
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject, transform_bounds
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hills import HILL, WORK
HRDEM = '/vsicurl/https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-1m/{}-mosaic-1m-{}.tif'; MRDEM = '/vsicurl/https://canelevation-dem.s3.ca-central-1.amazonaws.com/mrdem-30/mrdem-30-dtm.tif'; GLO = '/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_{0}_00_{1}_00_DEM/Copernicus_DSM_COG_10_{0}_00_{1}_00_DEM.tif'


def grid(key, res=None):
    q = HILL[key]; x, z, w, h = q['box']; r = res or q['res']; return from_origin(x, z, r, r), int(round(w / r)), int(round(h / r)), f"EPSG:{q['epsg']}"


def lay(src, key, res=None, how=Resampling.bilinear):
    T, w, h, crs = grid(key, res); o = np.full((h, w), np.nan, np.float32)
    with rasterio.open(src) as s: reproject(rasterio.band(s, 1), o, dst_transform=T, dst_crs=crs, src_nodata=s.nodata if s.nodata is not None else -999999., dst_nodata=np.nan, resampling=how, num_threads=2)
    return np.where(o < -500, np.nan, o)


def usgs(key):
    """newest survey first, older ones fill what it leaves open"""
    f = f'{WORK}/{key}/tiles.json'
    if not os.path.exists(f):
        x, z, w, h = HILL[key]['box']; b = transform_bounds(HILL[key]['epsg'], 4326, x, z - h, x + w, z)
        u = 'https://tnmaccess.nationalmap.gov/api/v1/products?' + urllib.parse.urlencode(dict(datasets='Digital Elevation Model (DEM) 1 meter', bbox=','.join(f'{v:.5f}' for v in b), max=60, outputFormat='JSON'))
        for i in range(8):
            try: j = json.load(urllib.request.urlopen(u, timeout=60)); break
            except Exception as e: print(e); time.sleep(3 + 3 * i)
        json.dump([(i['title'], i['downloadURL']) for i in j['items']], open(f, 'w'))
    year = lambda t: int((re.findall(r'_[A-D](\d\d)\b', t[0]) or ['0'])[-1]) or int((re.findall(r'20(\d\d)', t[0]) or ['0'])[-1]); o = None
    for t, u in sorted(json.load(open(f)), key=lambda t: -year(t)):
        if o is not None and np.isfinite(o).all(): break
        a = lay('/vsicurl/' + u, key); 
        if o is None: o = a; print(t, np.isfinite(a).mean().round(3), flush=True); continue
        both = np.isfinite(a) & np.isfinite(o); new = np.isfinite(a) & ~np.isfinite(o); d = float(np.median((a - o)[both])) if both.sum() > 5000 else 0.; print(t, 'fills', new.mean().round(4), 'differs by', round(d, 2), flush=True); o[new] = a[new] - d  # two surveys can stand half a metre apart
    return o


def tiles(key, z, res=None):
    """Mapterhorn terrain tiles laid on the grid, whatever archive they come from"""
    from pm import mosaic
    T, w, h, crs = grid(key, res); return mosaic(T, w, h, crs, z)


def canada(key, sheet):
    """the laser has only seen the valleys. Above them stands the 30 metre model without trees, and over 80 metres one fades into the other"""
    from scipy import ndimage as nd
    r = HILL[key]['res']; a, b = lay(HRDEM.format(sheet, 'dtm'), key), lay(MRDEM, key, how=Resampling.cubic_spline); s = lay(HRDEM.format(sheet, 'dsm'), key); np.save(f'{WORK}/{key}/dsm.npy', s); ok = nd.binary_opening(np.isfinite(a), iterations=3); print('laser', ok.mean().round(3))
    if not ok.any(): return b
    d = np.where(ok, a - b, 0); print('against the 30 m model', np.percentile(d[ok], [1, 50, 99]).round(1)); k = np.clip((nd.distance_transform_edt(ok) * r - 6) / 80, 0, 1); k = k * k * (3 - 2 * k); return b + d * k


def main(key):
    os.makedirs(f'{WORK}/{key}', exist_ok=True); t0 = time.time(); e = HILL[key]['epsg']
    if e in (32610, 32611): o = canada(key, {'whistler': '2_4', 'lakelouise': '3_4'}[key])
    elif e == 32632: o = tiles(key, 15)
    elif e == 32654: o = tiles(key, 16)
    elif e == 32719: o = lay(GLO.format('S33', 'W071'), key, how=Resampling.cubic_spline)
    else: o = usgs(key)
    print(key, o.shape, 'missing', int(np.isnan(o).sum()), 'heights', np.nanmin(o).round(1), np.nanmax(o).round(1), round(time.time() - t0), 's'); np.save(f'{WORK}/{key}/dem.npy', o)


if __name__ == '__main__': main(sys.argv[1])

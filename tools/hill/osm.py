"""Trails, lifts, roads, houses and names round one mountain from OpenStreetMap, read out of the open files of Overture Maps on AWS, as /root/m/ov/<key>/<type>.json and
ski.json (pistes and lifts in metres of the mountain's own zone).   usage: python3 tools/hill/osm.py <key> [release]"""
import json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, shapely
from pyproj import Transformer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hills import HILL
TYPES = dict(infrastructure='base', land_use='base', land='base', water='base', building='buildings', segment='transportation', place='places')


def fetch(a):
    key, ty, rel, s3 = a; t0 = time.time(); w, s, e, n = HILL[key]['find']; f = (pc.field('bbox', 'xmin') < e) & (pc.field('bbox', 'xmax') > w) & (pc.field('bbox', 'ymin') < n) & (pc.field('bbox', 'ymax') > s); d = ds.dataset(f'overturemaps-us-west-2/release/{rel}/theme={TYPES[ty]}/type={ty}/', filesystem=s3, format='parquet'); have = set(d.schema.names); o = []
    for r in d.to_table(filter=f, columns=[c for c in ('geometry', 'names', 'subtype', 'class', 'source_tags', 'height', 'num_floors') if c in have]).to_pylist():
        m = r.get('names') or {}; tags = dict(r['source_tags']) if r.get('source_tags') else None; common = dict(m['common']) if m.get('common') else {}
        o.append(dict(name=(tags or {}).get('name:en') or common.get('en') or m.get('primary'), sub=r.get('subtype'), cls=r.get('class'), src=tags, height=r.get('height'), levels=r.get('num_floors'), roof=[None] * 5, geom=json.loads(shapely.to_geojson(shapely.from_wkb(r['geometry'])))))
    json.dump(o, open(f'/root/m/ov/{key}/{ty}.json', 'w'), ensure_ascii=False); print(ty, len(o), round(time.time() - t0), 's', flush=True); return ty, o


def ski(key, got):
    t = Transformer.from_crs(4326, HILL[key]['epsg'], always_xy=True); o = []
    for ty in ('land_use', 'infrastructure'):
        for r in got[ty]:
            s = r['src'] or {}; k = 'aerial' if 'aerialway' in s else 'piste' if 'piste:type' in s else None
            if not k: continue
            g = r['geom']; c = g['coordinates']; P = {'Point': [[c]], 'LineString': [c], 'Polygon': c[:1], 'MultiPolygon': [p[0] for p in c if g['type'] == 'MultiPolygon'], 'MultiLineString': c}.get(g['type'], []) if c else []
            for p in P: o.append([ty, k, g['type'].replace('Multi', ''), r['name'] or s.get('piste:name'), s, [list(t.transform(*q[:2])) for q in p]])
    json.dump(o, open(f'/root/m/ov/{key}/ski.json', 'w'), ensure_ascii=False); print('ski', len(o))


if __name__ == '__main__':
    key = sys.argv[1]; rel = sys.argv[2] if len(sys.argv) > 2 else '2026-12-16.0'; os.makedirs(f'/root/m/ov/{key}', exist_ok=True); s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'))
    with ThreadPoolExecutor(4) as ex: ski(key, dict(ex.map(fetch, [(key, ty, rel, s3) for ty in TYPES])))

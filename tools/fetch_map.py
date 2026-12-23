import pyarrow.dataset as ds,pyarrow.fs as fs,pyarrow.compute as pc,json,shapely,sys,os
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ['HTTPS_PROXY'],tls_ca_file_path='/root/.ccr/ca-bundle.crt') if 0 else None
try:
    fs.initialize_s3(fs.S3LogLevel.Error)
except Exception: pass
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ['HTTPS_PROXY'])
R='overturemaps-us-west-2/release/2026-12-16.0/'
bb=(-74.27,42.165,-74.18,42.225)
f=(pc.field('bbox','xmin')<bb[2])&(pc.field('bbox','xmax')>bb[0])&(pc.field('bbox','ymin')<bb[3])&(pc.field('bbox','ymax')>bb[1])
th,ty=sys.argv[1].split('/')
d=ds.dataset(R+f'theme={th}/type={ty}/',filesystem=s3,format='parquet')
t=d.to_table(filter=f).to_pylist()
out=[]
for r in t:
    g=shapely.from_wkb(r['geometry']);n=(r.get('names') or {}).get('primary')
    out.append(dict(name=n,subtype=r.get('subtype'),cls=r.get('class'),src=dict(r['source_tags']) if r.get('source_tags') else None,height=r.get('height'),geom=shapely.geometry.mapping(g)))
json.dump(out,open(f'/root/w/ov/{ty}.json','w'));print(ty,len(out))

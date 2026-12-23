import numpy as np,glob,json
from PIL import Image,ImageDraw
from pyproj import Transformer
L,B,W,H=562600,4671600,3000,2400
dem=np.load('/root/w/dem/utm.npy')[4674500-(B+H):4674500-B, L-561500:L-561500+W][::-1]  # row0=south
a=np.concatenate([np.load(f) for f in glob.glob('/root/w/ept/*.npy')]);print(a.shape,np.unique(a[:,3],return_counts=True))
a[:,0]=np.clip(a[:,0],0,W-.01);a[:,1]=np.clip(a[:,1],0,H-.01)
ix=a[:,0].astype(int);iy=a[:,1].astype(int);h=a[:,2]-dem[iy,ix]
ok=(a[:,3]!=7)&(a[:,3]!=18)&(h<45)&(h>-3);a=a[ok];h=h[ok]
# canopy 0.5m
cx=(a[:,0]*2).astype(int);cy=(a[:,1]*2).astype(int)
chm=np.zeros((H*2,W*2),np.float32);np.maximum.at(chm,(cy,cx),h)
I=np.zeros_like(chm);n=np.zeros_like(chm);g=a[:,4]==1
np.add.at(I,(cy[g],cx[g]),a[g,5]);np.add.at(n,(cy[g],cx[g]),1);I/=np.maximum(n,1)
np.save('/root/w/dem/dem1.npy',dem);np.save('/root/w/dem/chm05.npy',chm.astype(np.float16));np.save('/root/w/dem/int05.npy',I)
np.savez_compressed('/root/w/dem/bld.npz',p=a[a[:,3]==6][:,:3])
c=chm.reshape(H,2,W,2).max((1,3))
gy,gx=np.gradient(dem);sh=np.clip((gx*-.5+gy*-.5+.8)/np.sqrt(1+gx**2+gy**2)/1.1,0,1)
im=np.stack([sh*255*(1-.6*(c>2)),sh*255*(1-.3*(c>2)),sh*255*(1-.6*(c>2))],-1)
im=Image.fromarray(np.uint8(im[::-1])).resize((W//2,H//2));
im=im.resize((W*2//3,H*2//3));k=2/3;dr=ImageDraw.Draw(im)
t=Transformer.from_crs(4326,26918,always_xy=True)
col=dict(easy='#0a0',intermediate='#04f',advanced='#000',expert='#b0b')
P=[];
for f in ['land_use','infrastructure']:
    for r in json.load(open(f'/root/w/ov/{f}.json')):
        s=r['src'] or {}
        if r['geom']['type'] not in('LineString','Polygon','Point'):continue
        kind='piste' if 'piste:type' in s else ('lift' if s.get('aerialway') in('chair_lift','magic_carpet','rope_tow') else ('pylon' if s.get('aerialway')=='pylon' else None))
        if not kind: continue
        c0=r['geom']['coordinates'];c0=[c0] if r['geom']['type']=='Point' else (c0[0] if r['geom']['type']=='Polygon' else c0)
        q=[t.transform(*p[:2]) for p in c0];q=[(x-L,y-B) for x,y in q]
        P.append(dict(kind=kind,name=r['name'],diff=s.get('piste:difficulty'),pts=q))
        z=[(x*k,(H-y)*k) for x,y in q]
        if kind=='pylon': dr.ellipse([z[0][0]-2,z[0][1]-2,z[0][0]+2,z[0][1]+2],fill='yellow');continue
        dr.line(z,fill='#fa0' if kind=='lift' else col.get(s.get('piste:difficulty'),'#888'),width=2)
        m=z[len(z)//2]
        if r['name']: dr.text(m,r['name'],fill='red',stroke_width=1,stroke_fill='white')
json.dump(P,open('/root/w/ov/ski.json','w'))
im.crop((250,150,2000,1500)).save('/root/w/dem/map.png')

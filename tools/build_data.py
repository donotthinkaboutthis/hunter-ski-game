# Turns survey data into the files the game loads. Local frame: x east, y north from UTM 18N (562600, 4671600), metres.
# In the game z points south, so z = 2400 - y and row 0 of every image is the north edge.
import numpy as np, json, rasterio, sys, os
from rasterio.windows import from_bounds
from scipy import ndimage as nd
from PIL import Image, ImageDraw
from pyproj import Transformer
from shapely.geometry import shape
W0='/root/w/'; OUT='/home/user/hunter-ski-game/data/'
X0,Y0,W,H=562600,4671600,3000,2400
def save(name,a,**k): Image.fromarray(a).save(OUT+name,**k); print(name,a.shape,os.path.getsize(OUT+name)//1024,'KB',flush=True)
def pack16(name,h,lo,st):
    q=np.clip(np.round((h-lo)/st),0,65535).astype(np.uint16)
    save(name,np.stack([q>>8,q&255,np.zeros_like(q)],-1).astype(np.uint8))
dem=np.load(W0+'dem/dem1.npy'); chm=np.load(W0+'dem/chm05.npy').astype(np.float32)
ski=json.load(open(W0+'ov/ski.json'))
c1=chm.reshape(H,2,W,2).max((1,3))
# ---- lift lines and buildings must not read as forest
tr=Transformer.from_crs(4326,26918,always_xy=True)
def rast(draw,scale=1):
    im=Image.new('L',(int(W*scale),int(H*scale)));draw(ImageDraw.Draw(im),scale);return np.asarray(im)>0
blds=[]
for r in json.load(open(W0+'ov/building.json')):
    g=shape(r['geom']); g=max(g.geoms,key=lambda q:q.area) if g.geom_type=='MultiPolygon' else g
    p=np.array([tr.transform(*q[:2]) for q in g.exterior.coords])-[X0,Y0]
    if (p>5).all() and (p[:,0]<W-5).all() and (p[:,1]<H-5).all(): blds.append((r['name'],p))
bm=rast(lambda d,s:[d.polygon([tuple(q) for q in p],fill=255) for _,p in blds])
bm=nd.binary_dilation(bm,iterations=2)
lm=rast(lambda d,s:[d.line([tuple(q) for q in r['pts']],fill=255,width=11) for r in ski if r['kind']=='lift'])
veg=np.where(bm|lm,0,c1); veg=np.where(nd.median_filter((veg>2.5).astype(np.uint8),3)>0,veg,0)
# ---- winter satellite scene
b=(544000,4652000,584000,4692000)
def band(n,bb,shape_):
    with rasterio.open(W0+f'sat/{n}.tif') as r: return r.read(1,window=from_bounds(*bb,r.transform),out_shape=shape_,resampling=rasterio.enums.Resampling.average).astype(np.float32)
loc=(X0,Y0,X0+W,Y0+H)
red,nir=[band(n,loc,(H//10,W//10))[::-1] for n in ('B04','B08')]
ndvi=(nir-red)/np.maximum(nir+red,1); print('ndvi pct',np.percentile(ndvi,[5,25,50,75,95]), 'red',np.percentile(red,[5,50,95]))
ndv=nd.zoom(ndvi,10,order=1)
far=np.stack([band(n,b,(2048,2048)) for n in ('B04','B03','B02')],-1); print('far pct',np.percentile(far.reshape(-1,3),[1,10,50,90,99],axis=0))
np.save(W0+'sat/far.npy',far)
f=np.clip((far-1000)/10000,0,1) if np.percentile(far,1)>900 else np.clip(far/10000,0,1)
save('far_color.jpg',np.uint8(np.clip(f,0,1)**(1/2.2)*255),quality=86)
# ---- distant heights, 40 km square
h=[np.frombuffer(open(W0+f'far/N42W0{n}.hgt','rb').read(),'>i2').reshape(3601,3601).astype(np.float32) for n in (75,74)]
hh=np.concatenate([h[0][:,:-1],h[1]],1)
ti=Transformer.from_crs(26918,4326,always_xy=True)
N=1024; xs=b[0]+(np.arange(N)+.5)*40000/N; ys=b[3]-(np.arange(N)+.5)*40000/N; X,Y=np.meshgrid(xs,ys); lo,la=ti.transform(X,Y)
fh=nd.map_coordinates(hh,[(43-la)*3600,(lo+75)*3600],order=1); pack16('far_height.png',fh,0,.05)
utm=np.load(W0+'dem/utm.npy') # row0 north, 561500..566500, 4667500..4674500 at 1 m
# ---- trails
op=nd.gaussian_filter((veg<2).astype(np.float32),1.5)
line=rast(lambda d,s:[d.line([tuple(q) for q in r['pts']],fill=255,width=3) for r in ski if r['kind']=='piste'])
dl=nd.distance_transform_edt(~line)
gm=(op>.6)&(dl<48)&~bm
lab,n=nd.label(gm); keep=np.unique(lab[line&gm]); gm=np.isin(lab,keep[keep>0])
gm=nd.binary_opening(nd.binary_closing(gm,iterations=3),iterations=2)
groom=np.clip(nd.gaussian_filter(gm.astype(np.float32),1.6)*1.0,0,1)
steep=('Lower K27','Upper K27','Racer\'s Edge','Upper Crossover','Annapurna','Westway','Clair\'s Way','Minya Konka')
mg=rast(lambda d,s:[d.line([tuple(q) for q in r['pts']],fill=255,width=26) for r in ski if r['kind']=='piste' and r['name'] in steep])
gy,gx=np.gradient(nd.gaussian_filter(dem,8)); sl=np.hypot(gx,gy)
mog=nd.gaussian_filter((mg&gm&(sl>.22)).astype(np.float32),5)
# ---- the snow surface: the survey with winter laid over it. Groomed runs are smoothed hardest.
s1=nd.gaussian_filter(dem,1.2); s2=nd.gaussian_filter(dem,3.0); g2=nd.gaussian_filter(groom,3)
snow=s1*(1-g2)+s2*g2+.5
hz=snow.reshape(H//2,2,W//2,2).mean((1,3)) # samples sit at cell centres, 2 m apart
print('height',hz.min(),hz.max()); pack16('height.png',hz[::-1],400,.0125)
np.save(W0+'dem/snow2.npy',hz)
canopy=np.clip(nd.gaussian_filter((veg>3).astype(np.float32),2.2),0,1)
ds=lambda a:(np.clip(a.reshape(H//2,2,W//2,2).mean((1,3)),0,1)[::-1]*255).astype(np.uint8)
save('mask.png',np.stack([ds(groom),ds(canopy),ds(mog)],-1))
# ---- sunlight through the real canopy: march each metre towards the sun
az,el=np.radians(155),np.radians(29); dx,dy,tn=np.sin(az),np.cos(az),np.tan(el)
con=np.clip((ndv-.10)/.25,0,1); dens=np.where(veg>3,.10+.45*con,0).astype(np.float32)
top=(dem+veg).astype(np.float32); base=(dem+veg*(.42-.27*con)).astype(np.float32); od=np.zeros((H,W),np.float32); g0=(dem+.3).astype(np.float32)
sh=lambda a,k:nd.shift(a,(-dy*k,-dx*k),order=0,mode='nearest') if 0 else np.roll(a,(-int(round(dy*k)),-int(round(dx*k))),(0,1))
for k in np.arange(1.5,56,1.0):
    r=g0+k*tn; od+=np.where((r<sh(top,k))&(r>sh(base,k)),sh(dens,k),0)
hard=np.zeros((H//4,W//4),np.float32)-99; d4=dem.reshape(H//4,4,W//4,4).mean((1,3)); g4=utm
for k in np.arange(12,900,8.): 
    q=k/4; hard=np.maximum(hard,nd.shift(d4,(-dy*q,-dx*q),order=1,mode='nearest')-(d4+k*tn))
ter=1-np.clip((hard+1)/4,0,1); sunv=np.exp(-od)*nd.zoom(ter,4,order=1)
b2=rast(lambda d,s:[d.polygon([tuple(q) for q in p],fill=255) for _,p in blds])
for k in np.arange(1,14,1.): sunv=np.where(sh(b2,k)&~b2,np.minimum(sunv,.12),sunv)
save('sun.jpg',np.uint8(np.clip(sunv,0,1)[::-1]*255),quality=82)
# ---- trees: one per crown top
sm=nd.gaussian_filter(np.where(np.repeat(np.repeat(bm|lm|(groom>.35),2,0),2,1),0,chm),1.3)
pk=(sm==nd.maximum_filter(sm,size=7))&(sm>3)&(sm<38); iy,ix=np.nonzero(pk)
hgt=nd.maximum_filter(chm,5)[iy,ix]; tx,ty=ix/2+.25,iy/2+.25; m1=(iy//2,ix//2)
rng=np.random.default_rng(7); pc=np.clip((ndv[m1]-.13)/.16,0,1); kind=(rng.random(len(ix))<pc).astype(np.uint8)
ok=~((nd.zoom(red,10,order=1)[m1]>9e9)); print('trees',len(ix),'conifer',kind.mean(),'h',np.percentile(hgt,[5,50,95]))
order=np.lexsort((tx,(ty//50))); q=np.stack([np.round((tx)*20),np.round((H-ty)*20)],1).astype(np.uint16)[order]
raw=np.stack([q[:,0]>>8,q[:,0]&255,q[:,1]>>8,q[:,1]&255,np.clip(hgt*6,0,255).astype(int)[order],kind[order]],1).astype(np.uint8)
n=len(raw); hpx=int(np.ceil(n*2/1024)); img=np.zeros((hpx*1024,3),np.uint8); img[:n*2]=raw.reshape(-1,3); save('trees.png',img.reshape(hpx,1024,3))
# ---- everything else
J=dict(trees=n,trails=[],lifts=[],towers=[],buildings=[])
for r in ski:
    p=[[round(x,1),round(H-y,1)] for x,y in r['pts']]
    if r['kind']=='piste' and r['name']: J['trails'].append(dict(n=r['name'],d=r['diff'],p=p))
    if r['kind']=='lift': J['lifts'].append(dict(n=r['name'] ,p=p))
    if r['kind']=='pylon':
        x,y=r['pts'][0]
        if 5<x<W-5 and 5<y<H-5:
            a=chm[int(y*2)-5:int(y*2)+6,int(x*2)-5:int(x*2)+6]; J['towers'].append(p[0]+[round(float(np.clip(np.percentile(a,97),6,16)),1)])
for nme,p in blds:
    q=[(int(a),int(b_)) for a,b_ in p]; m=np.asarray((lambda im:(ImageDraw.Draw(im).polygon(q,fill=1),im)[1])(Image.new('L',(W,H))))>0
    if m.sum()<20: continue
    v=c1[m]; hh_=float(np.percentile(v,85)); 
    if hh_<2: hh_=4.
    J['buildings'].append(dict(n=nme,h=round(min(hh_,20),1),e=round(float(np.clip(np.percentile(v,15),2,20)),1),p=[[round(a,1),round(H-b_,1)] for a,b_ in p[:-1]]))
json.dump(J,open(OUT+'mountain.json','w'),separators=(',',':')); print({k:(len(v) if isinstance(v,list) else v) for k,v in J.items()},os.path.getsize(OUT+'mountain.json'))

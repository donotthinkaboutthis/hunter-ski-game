import rasterio,numpy as np
from rasterio.windows import from_bounds
from PIL import Image
# UTM window
L,B,R,T=561500,4667500,566500,4674500
W,H=R-L,T-B
out=np.full((H,W),np.nan,np.float32)
for f in ['f467','f468']:
    d=rasterio.open(f'/root/w/dem/{f}.tif')
    w=from_bounds(L,B,R,T,d.transform)
    a=d.read(1,window=w,boundless=True,fill_value=-999999)[:H,:W]
    m=(a>-1000)&(np.isnan(out)|(f=='a22'))
    if f=='a22':
        both=(a>-1000)&~np.isnan(out); print('a22 vs f18 median diff',np.median(a[both]-out[both]),np.percentile(np.abs(a[both]-out[both]),[50,90,99]))
    out[m]=a[m]; print(f,m.mean())
np.save('/root/w/dem/utm.npy',out)
print(np.nanmin(out),np.nanmax(out),np.isnan(out).sum())
s=out[::4,::4];gy,gx=np.gradient(s,4);n=1/np.sqrt(1+gx**2+gy**2);sh=(gx*-.5+gy*.5+.7)*n
Image.fromarray(np.uint8(np.clip(sh/1.1,0,1)*255)).save('/root/w/dem/hs.jpg')

import json,sys,urllib.request,concurrent.futures as cf,os,io,numpy as np,laspy,time
from pyproj import Transformer
B='https://s3-us-west-2.amazonaws.com/usgs-lidar-public/NY_FEMAR2_Central_4_2018/'
def get(p):
    for k in range(5):
        try: return urllib.request.urlopen(B+p,timeout=60).read()
        except Exception as e: err=e; time.sleep(1+k)
    raise err
m=json.loads(get('ept.json'));b=m['bounds'];S=b[3]-b[0]
print('span',m['span'],'srs',m['srs'].get('horizontal'),m['srs'].get('vertical'))
L,Bt,R,T=[float(v) for v in sys.argv[1:5]];MD=int(sys.argv[5])
t=Transformer.from_crs(26918,3857,always_xy=True)
xs,ys=t.transform([L,L,R,R],[Bt,T,Bt,T]);q=(min(xs),min(ys),max(xs),max(ys))
def hit(d,x,y):
    s=S/2**d;return b[0]+x*s<q[2] and b[0]+(x+1)*s>q[0] and b[1]+y*s<q[3] and b[1]+(y+1)*s>q[1]
nodes={};todo=['0-0-0-0'];
while todo:
    with cf.ThreadPoolExecutor(8) as ex: hs=list(ex.map(lambda k:json.loads(get(f'ept-hierarchy/{k}.json')),todo))
    todo=[]
    for h in hs:
        for k,v in h.items():
            d,x,y,z=map(int,k.split('-'))
            if d>MD or not hit(d,x,y): continue
            if v==-1: todo.append(k)
            else: nodes[k]=v
print(len(nodes),'nodes',sum(nodes.values())/1e6,'Mpts',flush=True)
from collections import Counter
c=Counter()
for k,v in nodes.items(): c[int(k.split('-')[0])]+=v
print(sorted(c.items()))
if len(sys.argv)>6:
    inv=Transformer.from_crs(3857,26918,always_xy=True)
    def one(k):
        f=f'/root/w/ept/{k}.npy'
        if os.path.exists(f): return
        l=laspy.read(io.BytesIO(get(f'ept-data/{k}.laz')))
        x=np.asarray(l.x);y=np.asarray(l.y)
        X,Y=inv.transform(x,y);m=(X>=L)&(X<R)&(Y>=Bt)&(Y<T)
        a=np.stack([X[m]-L,Y[m]-Bt,np.asarray(l.z)[m],np.asarray(l.classification)[m],np.asarray(l.return_number)[m],np.asarray(l.intensity)[m]],1).astype(np.float32)
        np.save(f+'.tmp.npy',a);os.rename(f+'.tmp.npy',f)
    with cf.ThreadPoolExecutor(8) as ex: list(ex.map(one,nodes))
    print('done')

# Builds the skier: garments are distance fields with cloth folds, meshed, thinned in Blender and bound to a skeleton.
# The fold and garment recipes follow Rider.h and Shaders.metal in Downhill by Ethan (MIT, see THIRD_PARTY.md).
import numpy as np, json, os
from skimage.measure import marching_cubes
from scipy import ndimage as nd
import bpy
OUT='/home/user/hunter-ski-game/assets/'
V=lambda *a:np.array(a,float); nrm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
LAT=np.random.default_rng(5).uniform(-1,1,(32,32,32)).astype(np.float32)
def vn(p,s=0): q=np.moveaxis(p,-1,0)+np.array([s*7.3,s*3.1,s*5.7]).reshape(-1,*[1]*(p.ndim-1)); f=np.floor(q); t=q-f; t=t*t*(3-2*t); return nd.map_coordinates(LAT,f+t,order=1,mode='grid-wrap')*1.35
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
J=dict(hip=V(0,.95,0),mid=V(0,1.14,0),chest=V(0,1.34,-.005),neck=V(0,1.49,-.01),head=V(0,1.62,.015))
a=np.radians(52)
for s,n in ((1,'R'),(-1,'L')):
    J['hj'+n]=V(.090*s,.92,0); J['kn'+n]=V(.115*s,.51,.015); J['an'+n]=V(.12*s,.105,-.01)
    J['sh'+n]=V(.180*s,1.435,-.01); J['el'+n]=J['sh'+n]+V(np.cos(a)*s,-np.sin(a),0)*.295; J['wr'+n]=J['el'+n]+V(np.cos(a)*s,-np.sin(a),.12)/np.linalg.norm([1,.12])*.27
    J['fi'+n]=J['wr'+n]+nrm(J['wr'+n]-J['el'+n])*.16
# bones: name, from, to
BONES=[('hips','hip','mid'),('spine','mid','chest'),('chest','chest','neck'),('head','neck','head')]
for n in 'RL': BONES+=[('arm'+n,'sh'+n,'el'+n),('fore'+n,'el'+n,'wr'+n),('hand'+n,'wr'+n,'fi'+n),('thigh'+n,'hj'+n,'kn'+n),('shin'+n,'kn'+n,'an'+n),('foot'+n,'an'+n,'toe'+n)]
for s,n in ((1,'R'),(-1,'L')): J['toe'+n]=J['an'+n]+V(0,-.05,.17)
BI={b[0]:i for i,b in enumerate(BONES)}
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/max(k,1e-4); return np.minimum(a,b)-h*h*k*.25
class F:
    def __init__(s,P,lo,hi,h): s.p=[]
def cloth(q,L,sd):
    r=np.linalg.norm(q[...,[0,2]],axis=-1)+1e-4; dx,dz=q[...,0]/r,q[...,2]/r; y=q[...,1]; t=np.clip(y/L,0,1); jw=.42+.58*(1-ss(0,.42,t)*(1-ss(.58,1,t)))
    v=lambda a,b,s:vn(np.stack([dx*a,y*b,dz*a],-1),s); bl=v(1.1,6,sd); wv=v(1.7,10,sd+1); f=.5+.5*np.sin(y*45+5.4*wv+2.4*bl+2.6*dx-1.3*dz); pat=ss(-.45,.35,v(1.5,9,sd+2))
    cr=1-np.abs(vn(np.stack([dx*2+.5*wv,y*12-2.6*dx,dz*2],-1),sd+3)); return .8*bl+jw*(.95*pat*(f*f-.38)+.75*(cr**3-.45))
def cone(P,a,b,r1,r2,sx=1,sz=1,front=V(0,0,1),fold=0,sd=0,tube=False):
    Y=nrm(b-a); L=np.linalg.norm(b-a); Z=nrm(front-Y*front.dot(Y)); X=np.cross(Y,Z); d=P-a; q=np.stack([d@X,d@Y,d@Z],-1); c=np.hypot(q[...,0]/sx,q[...,2]/sz); y=q[...,1]
    if tube: r=np.maximum(c-(r1+(r2-r1)*np.clip(y/L,0,1)),np.maximum(-y,y-L))*min(1,sx,sz)
    else:
        bb=np.clip((r1-r2)/L,-.98,.98); A=np.sqrt(1-bb*bb); k=-bb*c+A*y; r=np.where(k<0,np.hypot(c,y)-r1,np.where(k>A*L,np.hypot(c,y-L)-r2,c*A+y*bb-r1))*min(1,sx,sz)
    if fold: r=r-np.where(r<.06,fold*cloth(q,L,sd)*(1-np.clip(r/.06,0,1)),0)
    return r
def box(P,c,h,rd,rot=None):
    d=P-c; d=d@rot if rot is not None else d; q=np.abs(d)-np.array(h)+rd; return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-rd
def ell(P,c,r): q=(P-c)/np.array(r); l=np.linalg.norm(q,axis=-1); return (l-1)*min(r)
def U(k,*ds):
    r=ds[0]
    for d in ds[1:]: r=smin(r,d,k)
    return r
def jacket(P):
    j=J; d=U(.07,cone(P,j['hip']-V(0,.10,0),j['mid']+V(0,.05,0),.178,.152,1.10,.92,fold=.013,sd=1,tube=True),cone(P,j['mid'],j['chest'],.150,.155,1.16,.86,fold=.013,sd=2),cone(P,j['shL'],j['shR'],.080,.080,fold=.008,sd=3),cone(P,j['chest']+V(0,.07,0),j['neck']+V(0,.035,0),.10,.078,1.05,1,fold=.006,sd=4))
    for i,n in enumerate('RL'):
        S,E,H=j['sh'+n],j['el'+n],j['wr'+n]; d=U(.045,d,cone(P,S,S+(E-S)*.35,.086,.077,fold=.009,sd=5+i),cone(P,S,E,.079,.066,fold=.010,sd=7+i),cone(P,E,H-nrm(H-E)*.05,.066,.055,fold=.010,sd=9+i))
    hood=U(.05,cone(P,j['neck']+V(-.07,-.01,-.045),j['neck']+V(.07,-.01,-.045),.052,.052,fold=.01,sd=12),cone(P,j['neck']+V(-.035,-.035,-.105),j['neck']+V(.035,-.035,-.105),.058,.058,fold=.012,sd=13)); return smin(d,hood,.03)
def pants(P):
    j=J; seat=cone(P,j['hip']+V(-.045,-.03,-.012),j['hip']+V(.045,-.03,-.012),.138,.138,.95,1,fold=.009,sd=20); out=[]
    for i,n in enumerate('RL'): # each leg blends into the seat on its own so the two never fuse at the knee
        H,K,A=j['hj'+n],j['kn'+n],j['an'+n]; out.append(U(.045,seat,cone(P,H,K,.120,.093,1,1.05,fold=.012,sd=21+i),cone(P,K,A+V(0,.095,.012),.093,.092,.98,1.08,fold=.014,sd=23+i)))
    d=np.minimum(out[0],out[1])
    for n in 'RL': d=np.maximum(d,(j['an'+n][1]+.035-P[...,1]))
    return d
def gloves(P):
    d=None
    for n,s in (('R',1),('L',-1)):
        W,E=J['wr'+n],J['el'+n]; f=nrm(W-E); fr=V(0,0,1); side=np.cross(f,fr); k=W+f*.075
        g=U(.02,cone(P,W-f*.055,W+f*.02,.060,.047,fold=.003,sd=30),cone(P,W,k,.043,.047,1.1,.75),cone(P,k-side*.02,k-side*.02+f*.03+fr*.045,.030,.026),cone(P,k+side*.02,k+side*.02+f*.03+fr*.045,.030,.026),cone(P,k+f*.03+fr*.045-side*.018,k+fr*.075-f*.01-side*.018,.026,.023),cone(P,k+f*.03+fr*.045+side*.018,k+fr*.075-f*.01+side*.018,.026,.023),cone(P,W+f*.02+fr*.02,W+f*.055+fr*.065,.023,.019)); d=g if d is None else np.minimum(d,g)
    return d
def boots(P):
    d=None
    for n in 'RL':
        A=J['an'+n]; lean=V(0,.24,.055); g=U(.03,cone(P,A+V(0,-.005,-.012),A+lean*.72,.066,.069,.92,1.12),cone(P,A+V(0,-.042,-.055),A+V(0,-.050,.125),.052,.044,.98,.95)); g=smin(g,box(P,A+V(0,-.088,.035),[.040,.016,.155],.008),.012)
        for t,y in ((.0,.03),(.0,.075),(1,.0),(1,.0)): pass
        for c,r in ((V(0,.02,.075),.5),(V(0,-.012,.115),.9),(V(0,.085,.084),.15),(V(0,.13,.094),.15)):
            cr,sr=np.cos(r),np.sin(r); g=smin(g,box(P,A+c,[.052,.011,.010],.005,np.array([[1,0,0],[0,cr,sr],[0,-sr,cr]]).T),.004)
        d=g if d is None else np.minimum(d,g)
    return d
HC=J['head']
def helmet(P):
    d=np.maximum(ell(P,HC+V(0,.030,-.012),[.122,.128,.142]),-(P[...,1]-(HC[1]-.045+.55*np.clip(P[...,2]-HC[2]+.02,0,1)))*.9); d=smin(d,U(.02,*[ell(P,HC+V(s*.098,-.045,-.012),[.030,.055,.050]) for s in (-1,1)]),.02)
    d=smin(d,box(P,HC+V(0,.075,.118),[.070,.010,.030],.008),.03)
    for x in (-.055,-.02,.02,.055): d=np.maximum(d,-box(P,HC+V(x,.155,-.02),[.008,.05,.045],.007))
    return d
def goggles(P): return np.maximum(box(P,HC+V(0,.014,.072),[.083,.043,.050],.036),-ell(P,HC+V(0,.02,.0),[.10,.11,.095]))
def strap(P): return np.maximum(np.abs(ell(P,HC+V(0,.030,-.012),[.127,.133,.147]))-.002,np.maximum(np.abs(P[...,1]-HC[1]-.020)-.020,P[...,2]-HC[2]-.075))
def face(P): return U(.03,ell(P,HC+V(0,-.02,.015),[.080,.115,.092]),cone(P,J['neck']-V(0,.02,0),HC-V(0,.05,-.01),.074,.070,fold=.006,sd=40))
def pack(P):
    c=J['chest']+V(0,-.075,-.205); d=U(.03,box(P,c,[.130,.200,.068],.060),box(P,c+V(0,-.06,-.06),[.095,.105,.034],.030)); d=d-.006*vn(P*V(12,9,12),50)*(d<.05)
    return d
def straps(P):
    d=None
    for s in (-1,1):
        T=J['chest']+V(s*.095,.125,-.05); g=U(.01,cone(P,J['chest']+V(s*.09,.10,-.15),T,.017,.019,1.5,.6),cone(P,T,J['chest']+V(s*.118,-.02,.128),.021,.018,1.5,.6),cone(P,J['chest']+V(s*.118,-.02,.128),J['chest']+V(s*.15,-.20,.03),.016,.014,1.4,.6)); d=g if d is None else np.minimum(d,g)
    return d
G=[('jacket',jacket,.0065,15000,['hips','spine','chest','armR','foreR','armL','foreL']),('pants',pants,.0070,10000,['hips','thighR','shinR','thighL','shinL']),('gloves',gloves,.005,3200,['handR','handL']),('boots',boots,.005,5200,['footR','shinR','footL','shinL']),
   ('helmet',helmet,.005,3600,['head']),('goggles',goggles,.004,1200,['head']),('strap',strap,.003,900,['head']),('face',face,.006,1200,['head']),('pack',pack,.006,2600,['chest']),('packstraps',straps,.005,1500,['chest'])]
def bounds(n):
    c=np.array([J[x] for b in BONES if b[0] in n for x in b[1:]]); p=.40 if n==['chest'] else .26; return c.min(0)-p,c.max(0)+p
meta=dict(joints={k:[round(float(x),4) for x in v] for k,v in J.items()},bones=[list(b) for b in BONES],parts=[]); blob=b''
def emit(name,v,f,n,ao,si,sw):
    global blob
    meta['parts'].append(dict(name=name,nv=len(v),nt=len(f),off=len(blob)))
    for q in (v.astype('<f4'),np.round(n*127).astype('i1'),np.uint8(np.clip(ao,0,1)*255),si.astype('u1'),sw.astype('u1'),f.astype('<u2')): blob+=q.tobytes(); blob+=b'\0'*(-len(blob)%4)
    print(name,len(v),len(f),flush=True)
def field(fn,lo,hi,h):
    ax=[np.arange(lo[i],hi[i],h) for i in range(3)]; P=np.stack(np.meshgrid(*ax,indexing='ij'),-1).astype(np.float32); return np.stack([fn(P[i:i+40]) if 0 else fn(P[i:i+40]) for i in []]) if 0 else np.concatenate([fn(P[i:i+40]) for i in range(0,len(P),40)])
bodyfn=lambda P:np.minimum(np.minimum(jacket(P),pants(P)),np.minimum(np.minimum(boots(P),helmet(P)),np.minimum(gloves(P),pack(P))))
for name,fn,h,target,bn in G:
    lo,hi=bounds(bn); D=field(fn,lo,hi,h); v,f,_,_=marching_cubes(D,0,spacing=(h,)*3); v+=lo; f=f[:,::-1]
    m=bpy.data.meshes.new(name); m.from_pydata(v.tolist(),[],f.tolist()); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o)
    d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,target/len(f)); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    v=np.empty(len(e.vertices)*3,np.float32); e.vertices.foreach_get('co',v); v=v.reshape(-1,3); f=np.empty(len(e.loop_triangles)*3,np.int32); e.loop_triangles.foreach_get('vertices',f); f=f.reshape(-1,3)
    ep=.003; n=nrm(np.stack([fn(v+ep*np.eye(3)[i])-fn(v-ep*np.eye(3)[i]) for i in range(3)],-1))
    fnn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); 
    if (fnn*n[f[:,0]]).sum()<0: f=f[:,::-1]
    ao=np.ones(len(v))
    for t in (.02,.05,.10,.18): ao-=np.clip(t-np.maximum(bodyfn(v+n*t),0),0,1)*(.55*.02/t+.9)*1.1
    dist=[]
    for b in bn:
        i=BONES[BI[b]]; A,Bv=J[i[1]],J[i[2]]; ab=Bv-A; t=np.clip(((v-A)@ab)/ab.dot(ab),0,1); dist.append(np.linalg.norm(v-A-t[:,None]*ab,axis=1))
    D=np.stack(dist,1); w=np.exp(-(D-D.min(1,keepdims=True))/.030)
    if name=='gloves': w=(D==D.min(1,keepdims=True)).astype(float)
    if name=='boots': # the cuff leans with the shin, the shell stays on the ski
        k=ss(.13,.20,v[:,1]); r=(v[:,0]>0); w=np.stack([r*(1-k),r*k,(~r)*(1-k),(~r)*k],1).astype(float)
    od=np.argsort(-w,1)[:,:4]; W=np.take_along_axis(w,od,1); W/=W.sum(1,keepdims=True); si=np.array([BI[b] for b in bn])[od]
    if W.shape[1]<4: q=4-W.shape[1]; W=np.pad(W,((0,0),(0,q))); si=np.pad(si,((0,0),(0,q)))
    sw=np.round(W*255).astype(int); sw[:,0]+=255-sw.sum(1); emit(name,v,f,n,np.clip(ao,.25,1),si,sw)
# ---- ski: 1.76 m, sidecut, rocker, camber; origin under the boot, z forward
def ski():
    zs=np.concatenate([np.linspace(-.80,.70,40),np.linspace(.72,.96,14)]); top=[];N=len(zs); rows=[]
    for z in zs:
        t=(z+.80)/1.76; hw=.0365+.0195*abs((t-.47)/.5)**2.0+(.004 if t>.5 else 0); 
        if t>.93: hw*=np.sqrt(max(0,1-((t-.93)/.0705)**2))+.02
        if t<.03: hw*=.80+.2*t/.03
        y=.012*(1-((t-.47)/.42)**2)*(abs(t-.47)<.42)*.35+ (1.05*max(0,z-.62)**2) +.5*max(0,-.70-z)**2; th=.006+.010*max(0,1-abs(z)/.65)
        rows.append([(-hw,y,z),(-hw*.93,y+th,z),(hw*.93,y+th,z),(hw,y,z)])
    v=np.array(rows).reshape(-1,3); f=[]
    for i in range(N-1):
        for j in range(4): a,b=i*4+j,i*4+(j+1)%4; f+=[(a,b,b+4),(a,b+4,a+4)]
    f=np.array(f); vv=v[f].reshape(-1,3); n=np.repeat(nrm(np.cross(vv[1::3]-vv[::3],vv[2::3]-vv[::3])),3,0); 
    if (n*(vv-V(0,.005,0)*1-vv*V(0,0,1)))[:,1].sum()<0: n=-n; vv=vv.reshape(-1,3,3)[:,::-1].reshape(-1,3)
    return vv,np.arange(len(vv)).reshape(-1,3),n
v,f,n=ski(); z=np.zeros((len(v),4),int); emit('ski',v,f,n,np.ones(len(v)),z,z)
open(OUT+'skier.txt','wb').write(__import__('base64').b64encode(blob)); json.dump(meta,open(OUT+'skier.json','w')); print(len(blob)//1024,'KB')

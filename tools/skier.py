# Builds the skier: garments are distance fields with cloth folds, meshed, thinned in Blender and bound to a skeleton.
# The fold and garment recipes follow Rider.h and Shaders.metal in Downhill by Ethan (MIT, see THIRD_PARTY.md).
import numpy as np, json, os, sys, pickle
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
# facing +z with y up, the right hand is on the -x side
for s,n in ((-1,'R'),(1,'L')):
    J['hj'+n]=V(.095*s,.92,0); J['kn'+n]=V(.115*s,.51,.015); J['an'+n]=V(.12*s,.105,-.01)
    J['sh'+n]=V(.188*s,1.420,-.01); J['el'+n]=J['sh'+n]+V(np.cos(a)*s,-np.sin(a),0)*.295; J['wr'+n]=J['el'+n]+V(np.cos(a)*s,-np.sin(a),.12)/np.linalg.norm([1,.12])*.27
    J['fi'+n]=J['wr'+n]+nrm(J['wr'+n]-J['el'+n])*.16
# a snowboarder is modelled with the feet apart, so that the baggy legs never touch
J2=dict(J)
for s,n in ((-1,'R'),(1,'L')): J2['kn'+n]=J['hj'+n]+V(np.sin(.25)*s,-np.cos(.25),.02)*.411; J2['an'+n]=J2['kn'+n]+V(np.sin(.17)*s,-np.cos(.17),-.04)*.4055
for q in (J,J2):
    for n in 'RL': q['toe'+n]=q['an'+n]+V(0,-.05,.17)
# bones: name, from, to
BONES=[('hips','hip','mid'),('spine','mid','chest'),('chest','chest','neck'),('head','neck','head')]
for n in 'RL': BONES+=[('arm'+n,'sh'+n,'el'+n),('fore'+n,'el'+n,'wr'+n),('hand'+n,'wr'+n,'fi'+n),('thigh'+n,'hj'+n,'kn'+n),('shin'+n,'kn'+n,'an'+n),('foot'+n,'an'+n,'toe'+n)]
BI={b[0]:i for i,b in enumerate(BONES)}
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/max(k,1e-4); return np.minimum(a,b)-h*h*k*.25
class F:
    def __init__(s,P,lo,hi,h): s.p=[]
def cloth(q,L,sd):
    r=np.linalg.norm(q[...,[0,2]],axis=-1)+1e-4; dx,dz=q[...,0]/r,q[...,2]/r; y=q[...,1]; t=np.clip(y/L,0,1); jw=.42+.58*(1-ss(0,.42,t)*(1-ss(.58,1,t)))
    v=lambda a,b,s:vn(np.stack([dx*a,y*b,dz*a],-1),s); bl=v(1.1,6,sd); wv=v(1.7,10,sd+1); f=.5+.5*np.sin(y*45+5.4*wv+2.4*bl+2.6*dx-1.3*dz); pat=ss(-.45,.35,v(1.5,9,sd+2))
    cr=1-np.abs(vn(np.stack([dx*2+.5*wv,y*12-2.6*dx,dz*2],-1),sd+3)); return .8*bl+jw*(.95*pat*(f*f-.38)+.75*(cr**3-.45))
def cone(P,a,b,r1,r2,sx=1,sz=1,front=V(0,0,1),fold=0,sd=0,tube=False):
    Y=nrm(b-a); L=np.linalg.norm(b-a); front=V(0,1,0) if abs(front.dot(Y))>.999 else front; Z=nrm(front-Y*front.dot(Y)); X=np.cross(Y,Z); d=P-a; q=np.stack([d@X,d@Y,d@Z],-1); c=np.hypot(q[...,0]/sx,q[...,2]/sz); y=q[...,1]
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
def trunk(P,B=0,f=0): # as wide at the waist as at the hem, and hanging straight down the back instead of following the spine
    j=J; w=1+.045*B; return U(.06,cone(P,j['hip']-V(0,.150+.060*B,0),j['mid']+V(0,.05,0),.197*w,.198*w,1.13,.92,fold=.0125*f,sd=1,tube=True),cone(P,j['mid']-V(0,.02,0),j['chest']-V(0,.01,0),.199*w,.181*w,1.13,.87,fold=.013*f,sd=2),cone(P,V(0,1.33,-.066),V(0,.90,-.058),.128*w,.134*w,1.30,1,fold=.010*f,sd=6),cone(P,V(-.06,1.462,-.012),V(.06,1.462,-.012),.078,.078,1,1.05,fold=.006*(f>0),sd=4))
def sleeve(P,B=0): q=1+.07*B; return np.minimum(*[np.minimum(cone(P,J['sh'+n],J['el'+n],.088*q,.080*q),cone(P,J['el'+n],J['wr'+n],.081*q,.066*q)) for n in 'RL'])
def jacket(P,B=0): # B: the snowboarder's longer, looser cut
    j=J; f=1+.35*B; hem=j['hip'][1]-.150-.060*B; d=trunk(P,B,f)
    for i,n in enumerate('RL'):
        S,E,H=j['sh'+n],j['el'+n],j['wr'+n]; s=np.sign(S[0]); ax=nrm(H-E); q=1+.07*B
        d=U(.05,d,cone(P,V(.07*s,1.452,-.012),S,.080,.085,fold=.006,sd=3+30*i),cone(P,S,S+(E-S)*.4,.092*q,.087*q,fold=.009,sd=5+i),cone(P,S,E,.088*q,.080*q,fold=.012*f,sd=7+i),cone(P,E,H-ax*.035,.081*q,.066*q,fold=.012*f,sd=9+i)); d=smin(d,cone(P,H-ax*.055,H-ax*.012,.0655*q,.0635*q,tube=True),.010)
    if P[...,1].min()<1: d=smin(d,np.maximum(np.maximum(legs(P,B)-.013,hem-P[...,1]),P[...,1]-.96),.030) # the skirt always lies outside the pants
    # stand-up collar, open at the top, and the hood lying behind it
    N=j['neck']; col=np.maximum(cone(P,N-V(0,.03,0),N+V(0,.073,.014),.099,.090,1,1.06,fold=.003,sd=14,tube=True),-cone(P,N+V(0,.018,.004),N+V(0,.16,.022),.081,.079,1,1.06,tube=True)); d=smin(d,col,.022)
    hood=U(.045,cone(P,N+V(-.088,.012,-.020),N+V(-.035,.010,-.098),.036,.044,fold=.007,sd=12),cone(P,N+V(.088,.012,-.020),N+V(.035,.010,-.098),.036,.044,fold=.007,sd=13),cone(P,N+V(-.035,.010,-.098),N+V(.035,.010,-.098),.044,.044,fold=.007,sd=15),ell(P,N+V(0,-.062,-.128),[.112,.098,.050])-.010*vn(P*V(16,16,16),16)); return smin(d,hood,.022)
jacketB=lambda P:jacket(P,1)
def legs(P,B=0):
    j=J2 if B else J; f=1+.45*B; seat=cone(P,j['hip']+V(-.055,-.03,-.012),j['hip']+V(.055,-.03,-.012),.139+.008*B,.139+.008*B,.97,1,fold=.009*f,sd=20); out=[]
    for i,n in enumerate('RL'): # each leg blends into the seat on its own so the two never fuse at the knee
        H,K,A=j['hj'+n],j['kn'+n],j['an'+n]; out.append(U(.05,seat,cone(P,H,K,.120+.012*B,.108+.013*B,1,1.06,fold=.013*f,sd=21+i),cone(P,K,A+V(0,-.025+.045*B,.012),.107+.013*B,.114+.018*B,.99,1.08,fold=.015*f,sd=23+i)))
    return smin(out[0],out[1],.05) if B else np.minimum(out[0],out[1])
def pants(P,B=0):
    return np.maximum(np.maximum(legs(P,B),(J2['anR'][1]-.004 if B else J['anR'][1]-.012)+.28*P[...,2]-P[...,1]),P[...,1]-(.835 if B else .885)) # the jacket hides the rest
pantsB=lambda P:pants(P,1)
def gloves(P):
    d=None
    for n in 'RL':
        W,E=J['wr'+n],J['el'+n]; f=nrm(W-E); fr=V(0,0,1); side=np.cross(f,fr); k=W+f*.075
        g=U(.02,cone(P,W-f*.030,W+f*.02,.054,.050,fold=.002,sd=30),cone(P,W,k,.045,.049,1.1,.78),cone(P,k-side*.02,k-side*.02+f*.03+fr*.045,.031,.027),cone(P,k+side*.02,k+side*.02+f*.03+fr*.045,.031,.027),cone(P,k+f*.03+fr*.045-side*.018,k+fr*.075-f*.01-side*.018,.027,.024),cone(P,k+f*.03+fr*.045+side*.018,k+fr*.075-f*.01+side*.018,.027,.024),cone(P,W+f*.02+fr*.02,W+f*.055+fr*.065,.024,.020)); d=g if d is None else np.minimum(d,g)
    return d
def boots(P):
    d=None
    for n in 'RL':
        A=J['an'+n]; lean=V(0,.24,.055); g=U(.03,cone(P,A+V(0,-.005,-.012),A+lean*.72,.066,.069,.92,1.12),cone(P,A+V(0,-.042,-.055),A+V(0,-.050,.125),.052,.044,.98,.95)); g=smin(g,box(P,A+V(0,-.088,.035),[.040,.016,.155],.008),.012)
        for c,r in ((V(0,.02,.075),.5),(V(0,-.012,.115),.9),(V(0,.085,.084),.15),(V(0,.13,.094),.15)):
            cr,sr=np.cos(r),np.sin(r); g=smin(g,box(P,A+c,[.052,.011,.010],.005,np.array([[1,0,0],[0,cr,sr],[0,-sr,cr]]).T),.004)
        d=g if d is None else np.minimum(d,g)
    return d
def bootsB(P): # soft boots, laced
    d=None
    for n in 'RL':
        A=J2['an'+n]; g=U(.035,cone(P,A+V(0,-.005,-.018),A+V(0,.205,.040),.069,.075,.96,1.12,fold=.004,sd=41),cone(P,A+V(0,-.040,-.052),A+V(0,-.050,.112),.056,.050,1.0,.98)); g=smin(g,box(P,A+V(0,-.090,.032),[.050,.015,.158],.012),.012)
        for i in range(5): t=i/4; g=smin(g,cone(P,A+V(-.022,.005+.15*t,.092-.028*t+.02*(1-t)),A+V(.022,.005+.15*t,.092-.028*t+.02*(1-t)),.007,.007),.006)
        d=g if d is None else np.minimum(d,g)
    return d
def bind(P): # base plate, highback and two straps, held by the boot
    d=None
    for n in 'RL':
        A=J2['an'+n]; q=P-A; r=np.hypot(q[...,0],q[...,2]+.012); back=np.maximum(np.maximum(np.abs(r-(.094+.10*np.clip(q[...,1],0,.3)*.12))-.006,q[...,2]+.030+.10*np.clip(q[...,1],-.1,.3)),np.abs(q[...,1]-.075)-.125)
        g=np.minimum(U(.01,box(P,A+V(0,-.104,.015),[.062,.010,.135],.008),box(P,A+V(-.068,-.085,-.005),[.006,.030,.085],.005),box(P,A+V(.068,-.085,-.005),[.006,.030,.085],.005)),back)
        for c,u,w,rr in ((V(0,.004,.012),V(0,.62,.785),.021,.086),(V(0,-.062,.105),V(0,.94,.34),.016,.060)): # each strap is an arc from side to side over the boot
            m=P-A-c; h=m@u; g=np.minimum(g,np.maximum(np.maximum(np.abs(np.hypot(m[...,0]*.98,h)-rr)-.0055,np.abs(m@V(0,-u[2],u[1]))-w),-.055-h))
        d=g if d is None else np.minimum(d,g)
    return d
HC=J['head']
def helmet(P):
    d=np.maximum(ell(P,HC+V(0,.030,-.012),[.122,.128,.142]),-(P[...,1]-(HC[1]-.045+.55*np.clip(P[...,2]-HC[2]+.02,0,1)))*.9); d=smin(d,U(.02,*[ell(P,HC+V(s*.098,-.045,-.012),[.030,.055,.050]) for s in (-1,1)]),.02)
    d=smin(d,box(P,HC+V(0,.075,.118),[.070,.010,.030],.008),.03)
    for x in (-.055,-.02,.02,.055): d=np.maximum(d,-box(P,HC+V(x,.155,-.02),[.008,.05,.045],.007))
    return d
def beanie(P):
    d=np.maximum(ell(P,HC+V(0,.036,-.012),[.106,.128,.122])-.0025*np.sin(np.arctan2(P[...,0],P[...,2]-HC[2])*34),HC[1]-.018+.10*np.clip(-(P[...,2]-HC[2]),0,1)*0-P[...,1]); y=P[...,1]-HC[1]-.018; return smin(d,np.maximum(np.abs(ell(P,HC+V(0,.028,-.012),[.114,.135,.130]))-.006,np.abs(y)-.034),.008)
def goggles(P): return np.maximum(box(P,HC+V(0,.014,.072),[.083,.043,.050],.036),-ell(P,HC+V(0,.02,.0),[.10,.11,.095]))
def strap(P): return np.maximum(np.abs(ell(P,HC+V(0,.030,-.012),[.127,.133,.147]))-.002,np.maximum(np.abs(P[...,1]-HC[1]-.020)-.020,P[...,2]-HC[2]-.075))
def face(P): return U(.022,ell(P,HC+V(0,-.02,.012),[.078,.112,.090]),cone(P,HC+V(0,.0,.088),HC+V(0,-.026,.106),.010,.013),ell(P,HC+V(0,-.092,.062),[.034,.026,.032]),cone(P,J['neck']-V(0,.02,0),HC-V(0,.05,-.01),.076,.072,fold=.007,sd=40))
def pack(P):
    c=J['chest']+V(0,-.085,-.232); d=U(.03,box(P,c,[.135,.200,.068],.060),box(P,c+V(0,-.06,-.06),[.098,.105,.034],.030)); return d-.006*vn(P*V(12,9,12),50)*(d<.05)
def surf(x,y,s): # where a line straight ahead or behind meets the jacket
    z=np.linspace(.30,0,601)*s; q=jacket(np.stack([np.full(601,x),np.full(601,y),z],-1)); return z[np.argmax(q<0)]
def straps(P):
    d=None
    for s in (-1,1):
        w=[(.092,1.445,-1),(.098,1.505,0),(.108,1.44,1),(.118,1.34,1),(.135,1.24,1),(.165,1.16,1)]; pts=[V(x*s,y,0 if not k else surf(x*s,y,k)+.004*k) if k else V(x*s,y+.012,-.012) for x,y,k in w]; g=None
        for a,b in zip(pts,pts[1:]): e=cone(P,a,b,.022,.022,1,.45,front=V(0,.6,.8) if a[2]<.05 else V(0,0,1)); g=e if g is None else smin(g,e,.008)
        d=g if d is None else np.minimum(d,g)
    return d
# name, field, grid, triangles for the player, for the crowd nearby and far off, bones
G=[('jacket',jacket,.0065,15000,1500,300,['hips','spine','chest','armR','foreR','armL','foreL','thighR','thighL']),('pants',pants,.0070,10000,950,220,['hips','thighR','shinR','thighL','shinL']),('gloves',gloves,.005,3200,320,44,['handR','handL']),('boots',boots,.005,5200,420,56,['footR','shinR','footL','shinL']),
   ('jacketB',jacketB,.0065,15000,1500,300,['hips','spine','chest','armR','foreR','armL','foreL','thighR','thighL']),('pantsB',pantsB,.0070,10000,950,220,['hips','thighR','shinR','thighL','shinL']),('bootsB',bootsB,.005,4200,360,56,['footR','shinR','footL','shinL']),('bind',bind,.004,4200,360,0,['footR','footL']),
   ('helmet',helmet,.005,3600,340,64,['head']),('beanie',beanie,.004,3000,300,56,['head']),('goggles',goggles,.004,1200,120,22,['head']),('strap',strap,.003,900,110,0,['head']),('face',face,.005,1700,170,30,['head']),('pack',pack,.006,2600,240,40,['chest']),('packstraps',straps,.005,1700,0,0,['chest'])]
BOARD={'jacketB','pantsB','bootsB','bind'}
def bounds(n,j):
    c=np.array([j[x] for b in BONES if b[0] in n for x in b[1:]]); p=.42 if n==['chest'] else .28; return c.min(0)-p,c.max(0)+p
def field(fn,lo,hi,h):
    ax=[np.arange(lo[i],hi[i],h) for i in range(3)]; P=np.stack(np.meshgrid(*ax,indexing='ij'),-1).astype(np.float32); return np.concatenate([fn(P[i:i+40]) for i in range(0,len(P),40)])
def body(P,B):
    q=(jacketB,pantsB,bootsB) if B else (jacket,pants,boots); return np.minimum(np.minimum(np.minimum(q[0](P),q[1](P)),q[2](P)),np.minimum(helmet(P),gloves(P)))
def lift(v): return .90*ss(.985,.84,v[:,1])*(.34+.66*ss(-.13,.04,v[:,2])) # cloth round the hips: in front it rises with the thighs, behind it hangs from the belt
def build(g):
    name,fn,h,*goal,bn=g; B=name in BOARD; j=J2 if B else J; lo,hi=bounds(bn,j); D=field(fn,lo,hi,h); v0,f0,_,_=marching_cubes(D,0,spacing=(h,)*3); v0+=lo; f0=f0[:,::-1]; out=[]
    m=bpy.data.meshes.new(name); m.from_pydata(v0.tolist(),[],f0.tolist()); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); d=o.modifiers.new('d','DECIMATE')
    for lod,target in enumerate(goal):
        if not target: continue
        if lod==1: # a coarser start leaves out vents and gaps that would not thin down
            D=field(fn,lo,hi,h*2.1); v0,f0,_,_=marching_cubes(D,0,spacing=(h*2.1,)*3); v0+=lo; f0=f0[:,::-1]; m=bpy.data.meshes.new(name); m.from_pydata(v0.tolist(),[],f0.tolist()); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); d=o.modifiers.new('d','DECIMATE')
        d.ratio=min(1,target/len(f0)); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
        v=np.empty(len(e.vertices)*3,np.float32); e.vertices.foreach_get('co',v); v=v.reshape(-1,3); f=np.empty(len(e.loop_triangles)*3,np.int32); e.loop_triangles.foreach_get('vertices',f); f=f.reshape(-1,3)
        ep=.003+.006*lod; n=nrm(np.stack([fn(v+ep*np.eye(3)[i])-fn(v-ep*np.eye(3)[i]) for i in range(3)],-1)); fnn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
        if (fnn*n[f[:,0]]).sum()<0: f=f[:,::-1]
        ao=np.ones(len(v))
        for t in (.02,.05,.10,.18): ao-=np.clip(t-np.maximum(body(v+n*t,B),0),0,1)*(.55*.02/t+.9)*1.1
        dist=[]
        for b in bn:
            i=BONES[BI[b]]; A,Bv=j[i[1]],j[i[2]]; ab=Bv-A; t=np.clip(((v-A)@ab)/ab.dot(ab),0,1); dist.append(np.linalg.norm(v-A-t[:,None]*ab,axis=1))
        if name.startswith('jacket'): dist=dist[:-2]
        D=np.stack(dist,1); w=np.exp(-(D-D.min(1,keepdims=True))/.030)
        if name.startswith('jacket'): w[:,3:]*=np.maximum(ss(-.02,.05,trunk(v,B)-sleeve(v,B)),ss(1.30,1.41,v[:,1]))[:,None] # only sleeves and shoulders follow the arms
        if name.startswith('jacket'): # the skirt of the jacket lifts with the thighs
            w/=w.sum(1,keepdims=True); k=lift(v)*(1-ss(.34,.40,np.abs(v[:,0]))); r=ss(.05,-.05,v[:,0]); w=np.concatenate([w*(1-k[:,None]),(k*r)[:,None],(k*(1-r))[:,None]],1)
        if name.startswith('pants'): # and the top of the pants moves exactly as the skirt over it does
            w/=w.sum(1,keepdims=True); k=lift(v); r=ss(.05,-.05,v[:,0]); m=ss(.66,.76,v[:,1])[:,None]; w=w*(1-m)+m*np.stack([1-k,k*r,0*k,k*(1-r),0*k],1)
        if name in ('gloves','bind'): w=(D==D.min(1,keepdims=True)).astype(float)
        if name.startswith('boots'): # the cuff leans with the shin, the sole stays on the ski
            k=ss(.13,.20,v[:,1]); r=(v[:,0]<0); w=np.stack([r*(1-k),r*k,(~r)*(1-k),(~r)*k],1).astype(float)
        od=np.argsort(-w,1)[:,:4]; W=np.take_along_axis(w,od,1); W/=W.sum(1,keepdims=True); si=np.array([BI[b] for b in bn])[od]
        if W.shape[1]<4: q=4-W.shape[1]; W=np.pad(W,((0,0),(0,q))); si=np.pad(si,((0,0),(0,q)))
        sw=np.round(W*255).astype(int); sw[:,0]+=255-sw.sum(1); out.append((name+('' if not lod else str(lod)),v,f,n,np.clip(ao,.25,1),si,sw)); o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh_clear()
    return out
# ---- ski: 1.76 m, sidecut, rocker, camber; origin under the boot, z forward
def flat(rows): # a plank from rows of four corners: bottom left, top left, top right, bottom right
    N=len(rows); v=np.array(rows).reshape(-1,3); f=[]
    for i in range(N-1):
        for k in range(4): a,b=i*4+k,i*4+(k+1)%4; f+=[(a,b,b+4),(a,b+4,a+4)]
    f=np.array(f); vv=v[f].reshape(-1,3); n=np.repeat(nrm(np.cross(vv[1::3]-vv[::3],vv[2::3]-vv[::3])),3,0); c=v.reshape(N,4,3).mean(1); mid=np.repeat(np.repeat(c[:-1],24,0),1,0)
    if (n*(vv-mid)).sum()<0: n=-n; vv=vv.reshape(-1,3,3)[:,::-1].reshape(-1,3)
    return vv,np.arange(len(vv)).reshape(-1,3),n
def ski(a=40,b=14):
    rows=[]
    for z in np.concatenate([np.linspace(-.80,.70,a),np.linspace(.72,.96,b)]):
        t=(z+.80)/1.76; hw=.0365+.0195*abs((t-.47)/.5)**2.0+(.004 if t>.5 else 0); 
        if t>.93: hw*=np.sqrt(max(0,1-((t-.93)/.0705)**2))+.02
        if t<.03: hw*=.80+.2*t/.03
        y=.012*(1-((t-.47)/.42)**2)*(abs(t-.47)<.42)*.35+ (1.05*max(0,z-.62)**2) +.5*max(0,-.70-z)**2; th=.006+.010*max(0,1-abs(z)/.65); rows.append([(-hw,y,z),(-hw*.93,y+th,z),(hw*.93,y+th,z),(hw,y,z)])
    return flat(rows)
def board(a=36,b=12): # 1.56 m twin tip, 252 mm at the waist
    rows=[]; tip=.59+.19*np.sin(np.linspace(0,1,b+1)[1:]*np.pi/2)
    for z in np.concatenate([-tip[::-1],np.linspace(-.59,.59,a),tip]):
        t=min(1,abs(z)/.59); hw=.126+.022*t*t; k=max(0,(abs(z)-.59)/.19); hw*=np.sqrt(max(0,1-k**2.3))+.004; y=.003*(1-t*t)+1.75*max(0,abs(z)-.60)**2; rows.append([(-hw,y,z),(-hw*.985,y+.0095,z),(hw*.985,y+.0095,z),(hw,y,z)])
    return flat(rows)
def job(i): # only the parts named on the command line are made again, the rest come from the last run
    n=G[i][0]; c=f'/tmp/skier-{n}.pkl'
    if len(sys.argv)>1 and n not in sys.argv[1:] and os.path.exists(c): return pickle.load(open(c,'rb'))
    r=build(G[i]); pickle.dump(r,open(c,'wb')); return r
def main():
    from multiprocessing import Pool
    meta=dict(joints={k:[round(float(x),4) for x in v] for k,v in J.items()},joints2={k:[round(float(x),4) for x in v] for k,v in J2.items()},bones=[list(b) for b in BONES],parts=[]); blob=bytearray()
    with Pool(4) as p: parts=[x for r in p.map(job,range(len(G)),chunksize=1) for x in r]
    for n,q in (('ski',ski()),('ski1',ski(10,5)),('ski2',ski(3,2)),('board',board()),('board1',board(9,5)),('board2',board(3,2))): z=np.zeros((len(q[0]),4),int); parts.append((n,q[0],q[1],q[2],np.ones(len(q[0])),z,z))
    for name,v,f,n,ao,si,sw in parts: # positions in tenths of a millimetre
        meta['parts'].append(dict(name=name,nv=len(v),nt=len(f),off=len(blob)))
        for q in (np.round(v*1e4).astype('<i2'),np.round(n*127).astype('i1'),np.uint8(np.clip(ao,0,1)*255),si.astype('u1'),sw.astype('u1'),f.astype('<u2')): blob+=q.tobytes(); blob+=b'\0'*(-len(blob)%4)
        print(name,len(v),len(f),flush=True)
    open(OUT+'skier.txt','wb').write(__import__('base64').b64encode(bytes(blob))); json.dump(meta,open(OUT+'skier.json','w')); print(len(blob)//1024,'KB')
if __name__=='__main__': main()

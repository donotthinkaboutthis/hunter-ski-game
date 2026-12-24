# Blender (bpy): builds the winter trees. Renders branch sprays from real twig and needle geometry,
# hangs them on tree skeletons for the close-up models, then photographs those models for the distant forest.
import bpy, numpy as np, math, json, sys, os
from PIL import Image
OUT='/home/user/hunter-ski-game/mountains/hunter/trees/'; TMP='/root/w/tree/'
if __name__=='__main__': os.makedirs(TMP,exist_ok=True); os.makedirs(OUT,exist_ok=True)
rng=np.random.default_rng(11); nrm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def scene(w,h,sx,samples=24):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.render.use_persistent_data=True
    s.cycles.use_denoising=False; s.cycles.transparent_max_bounces=32; s.cycles.max_bounces=0; s.render.film_transparent=True; s.render.resolution_x=w; s.render.resolution_y=h
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=sx; o=bpy.data.objects.new('c',c); s.collection.objects.link(o); s.camera=o; return s,o
def mesh(name,v,f,col=None,uv=None,nor=None,mat=None):
    m=bpy.data.meshes.new(name); v=np.asarray(v,np.float32); f=np.asarray(f,np.int32); k=f.shape[1]
    m.vertices.add(len(v)); m.vertices.foreach_set('co',v.ravel()); m.loops.add(f.size); m.loops.foreach_set('vertex_index',f.ravel())
    m.polygons.add(len(f)); m.polygons.foreach_set('loop_start',np.arange(len(f))*k); m.update()
    if col is not None: a=m.attributes.new('Col','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',np.asarray(col,np.float32).ravel())
    if nor is not None: a=m.attributes.new('Nor','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',np.asarray(nor,np.float32).ravel())
    if uv is not None: u=m.uv_layers.new(name='uv'); u.data.foreach_set('uv',np.asarray(uv,np.float32)[f.ravel()].ravel())
    o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o)
    if mat: m.materials.append(mat)
    return o
def emis(kind,img=None):
    mt=bpy.data.materials.new(kind); mt.use_nodes=True; t=mt.node_tree; t.nodes.clear(); N=t.nodes.new; L=t.links.new
    out=N('ShaderNodeOutputMaterial'); em=N('ShaderNodeEmission'); at=N('ShaderNodeAttribute')
    at.attribute_name='Nor' if kind=='nor' else 'Col'
    if kind=='nor':
        a=N('ShaderNodeVectorMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=(.5,.5,.5); a.inputs[2].default_value=(.5,.5,.5); L(at.outputs['Vector'],a.inputs[0]); c=a.outputs[0]
    else:
        ao=N('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.06 if img is None else 1.6; ao.samples=8; L(at.outputs['Vector'],ao.inputs['Color'])
        mx=N('ShaderNodeVectorMath'); mx.operation='SCALE'; L(at.outputs['Vector'],mx.inputs[0]); mr=N('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.42; L(ao.outputs['AO'],mr.inputs['Value']); L(mr.outputs[0],mx.inputs['Scale']); c=mx.outputs[0]
    if img:
        ti=N('ShaderNodeTexImage'); ti.image=img; ti.interpolation='Cubic'
        if kind!='nor':
            m2=N('ShaderNodeVectorMath'); m2.operation='MULTIPLY'; L(ti.outputs['Color'],m2.inputs[0]); L(c,m2.inputs[1]); c=m2.outputs[0]
        tr=N('ShaderNodeBsdfTransparent'); ms=N('ShaderNodeMixShader'); L(ti.outputs['Alpha'],ms.inputs[0]); L(tr.outputs[0],ms.inputs[1]); L(em.outputs[0],ms.inputs[2]); L(ms.outputs[0],out.inputs[0])
    else: L(em.outputs[0],out.inputs[0])
    L(c,em.inputs[0]); return mt
def shoot(path,raw):
    s=bpy.context.scene; s.view_settings.view_transform='Raw' if raw else 'Standard'; s.view_settings.look='None'; s.render.filepath=path; bpy.ops.render.render(write_still=True)
class B:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.u=[];s.n=[];s.k=0
    def add(s,v,f,c,u=None,n=None):
        v=np.asarray(v,float); s.v.append(v); s.f.append(np.asarray(f)+s.k); s.c.append(np.broadcast_to(c,v.shape)); s.k+=len(v)
        s.u.append(np.zeros((len(v),2)) if u is None else u); s.n.append(np.zeros_like(v) if n is None else n)
    def get(s): return [np.concatenate(q) for q in (s.v,s.f,s.c,s.u,s.n)]
def tube(b,p,r,c,sides=5,uvrect=None,uvlen=1.5):
    p=np.asarray(p,float); n=len(p); t=nrm(np.gradient(p,axis=0)); a=np.where(np.abs(t[:,2:3])<.9,[[0,0,1.]],[[1.,0,0]]); x=nrm(np.cross(t,a)); y=np.cross(t,x)
    an=np.linspace(0,2*np.pi,sides+1); ring=np.cos(an)[None,:,None]*x[:,None]+np.sin(an)[None,:,None]*y[:,None]
    v=(p[:,None]+ring*np.asarray(r).reshape(-1,1,1)).reshape(-1,3); i=(np.arange(n-1)[:,None]*(sides+1)+np.arange(sides)[None]).ravel()
    f=np.stack([i,i+1,i+sides+2,i+sides+1],1); ln=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))])
    U=np.stack(np.broadcast_arrays(np.linspace(0,1,sides+1)[None],(ln/uvlen)[:,None]),-1).reshape(-1,2)
    b.add(v,f,c,U,ring.reshape(-1,3))
# ------------------------------------------------ sprays, seen from above
def ribbon(b,p0,p1,w0,w1,c):
    d=nrm(p1-p0); s=np.stack([-d[:,1],d[:,0],np.zeros(len(d))],1); n=len(p0)
    v=np.stack([p0-s*w0,p0+s*w0,p1+s*w1,p1-s*w1],1).reshape(-1,3); b.add(v,np.arange(4*n).reshape(-1,4),np.repeat(c,4,0))
def needleSpray(seed,snowy=.92,clump=.86,long=(.016,.026),fine=620,gap=.034,wide=.0019,green=((.030,.062,.030),(.050,.075,.030))):
    r=np.random.default_rng(seed); b=B(); tw=[]
    def twig(p,a,L,lv):
        n=max(4,int(L/.03)); q=[np.array(p)]; A=a
        for i in range(n): A+=r.normal(0,.05); q.append(q[-1]+np.array([math.cos(A),math.sin(A),0])*L/n)
        q=np.array(q); tw.append((q,.0055*(1 if lv else 1.9),lv))
        if lv<2:
            m=int(L/(gap if lv==0 else gap*1.47))
            for k in range(m):
                t=(k+.6)/m; i=min(int(t*n),n-1); sd=1 if k%2 else -1
                l=(.40*(math.sin(math.pi*min(1,t*.92+.10))**.8) if lv==0 else .11*(1-t*.7))*r.uniform(.7,1.1)
                if l>.03: twig(q[i],A*.2+a*.8+sd*r.uniform(.75,1.1),l,lv+1)
    twig([.01,0,0],0,.95,0)
    snow=[]
    for q,w,lv in tw:
        n=len(q)-1; ribbon(b,q[:-1],q[1:],np.full((n,1),w*.6),np.full((n,1),w*.5),np.tile([[.10,.065,.04]],(n,1)))
        L=np.linalg.norm(q[-1]-q[0]); m=int(L*fine); t=np.sort(r.random(m))*n; i=np.minimum(t.astype(int),n-1); p=q[i]+(q[i+1]-q[i])*(t-i)[:,None]
        d=nrm(q[i+1]-q[i]); s=np.stack([-d[:,1],d[:,0],0*d[:,0]],1)*np.where(r.random(m)<.5,1,-1)[:,None]
        e=p+(d*r.uniform(.2,.8,(m,1))+s*r.uniform(.7,1,(m,1)))*r.uniform(*long,(m,1)); e[:,2]=r.uniform(-.006,.008,m); p=p.copy(); p[:,2]+=r.uniform(0,.004,m)
        g=r.uniform(.6,1.25,(m,1)); hue=r.random((m,1)); ribbon(b,p,e,np.full((m,1),wide),np.full((m,1),wide*.42),g*(np.array([green[0]])*(1-hue)+np.array([green[1]])*hue))
        if lv<=1 and r.random()<snowy: snow.append(q)
    for q in snow: # snow resting along the twigs, in broken clumps
        for i in range(1,len(q)):
            if r.random()<clump:
                m=11; an=np.linspace(0,2*np.pi,m,False); rad=r.uniform(.007,.021); w=rad*(1+.16*r.normal(size=m)); c=q[i]+[*r.normal(0,.007,2),.013]
                v=np.concatenate([[c+[0,0,.008]],c+np.stack([np.cos(an)*w*1.3,np.sin(an)*w,0*an-.002],1)]); b.add(v,[[0,1+k,1+(k+1)%m] +[1+(k+1)%m] for k in range(m)],np.array([.80,.85,.93])*r.uniform(.93,1.05))
    return b
def twigSpray(seed,snowy=.42):
    r=np.random.default_rng(seed); b=B()
    def go(p,a,L,w,lv):
        n=max(3,int(L/.045)); q=[np.array(p,float)]; A=a
        for i in range(n): A+=r.normal(0,.10)-.03*A; q.append(q[-1]+np.array([math.cos(A),math.sin(A),r.normal(0,.02)])*L/n)
        q=np.array(q); ws=np.linspace(w,w*.45,n+1)[:,None]; g=r.uniform(.8,1.2)
        ribbon(b,q[:-1],q[1:],ws[:-1],ws[1:],np.tile([[.155*g,.125*g,.105*g]],(n,1)))
        k=np.nonzero(r.random(n)<snowy)[0]
        if lv<3 and len(k): o=np.array([0,.0,.02]); s=ws[:-1][k]*.62; ribbon(b,q[:-1][k]+o,q[1:][k]+o,s,s,np.tile([[.78,.83,.92]],(len(k),1)))
        if lv<4:
            m={0:11,1:7,2:5,3:2}[lv]
            for j in range(m):
                t=(j+.7)/m; i=min(int(t*n),n-1); go(q[i],a+(1 if j%2 else -1)*r.uniform(.45,.95),L*(1-.55*t)*r.uniform(.42,.66),w*.52,lv+1)
    go([.01,0,0],0,.72,.0072,0); return b
def spray(fn,seed,name,**o):
    s,c=scene(640,640,1.0,20); v,f,col,_,_=fn(seed,**o).get(); v=v.copy(); v[:,0]-=.5; mesh('s',v,f,col,mat=emis('col')); c.location=(0,0,3); shoot(TMP+name,False)
    return Image.open(TMP+name)
def bleed(im,it=24): # push colour outwards under the transparent pixels so mip levels do not darken
    from scipy import ndimage as nd
    a=np.asarray(im).astype(np.float32); al=a[...,3]/255; c=a[...,:3]*(al[...,None]>.02); w=(al>.02).astype(np.float32); o=c.copy(); W=w.copy()
    for s in (1,3,8,20,60):
        b=nd.gaussian_filter(w,s)+1e-6; g=np.stack([nd.gaussian_filter(c[...,k]*w,s)/b for k in range(3)],-1); m=(W<.5)&(nd.gaussian_filter(w,s)>.004); o[m]=g[m]; W[m]=1
    return Image.fromarray(np.uint8(np.clip(np.dstack([o,a[...,3]]),0,255)))
def bark(kind):
    r=np.random.default_rng(3+kind); from scipy import ndimage as nd
    n=lambda sy,sx:(lambda a:(a-a.min())/(np.ptp(a)))(nd.gaussian_filter(r.normal(size=(512,512)),(sy,sx),mode='wrap'))
    ridge=1-np.abs(n(26,4)*2-1)*2.2; fine=n(3,1.2); big=n(60,40); v=np.clip(.30+.55*np.clip(ridge,0,1)*.7+.45*(fine-.5)+.5*(big-.5),0,1)[...,None]
    c=(np.array([[62,48,40]])*(1-v)+np.array([[150,132,118]])*v) if kind==0 else (np.array([[70,66,62]])*(1-v)+np.array([[178,172,164]])*v)
    if kind==1: L=np.clip((n(14,18)-.60)*7,0,1)[...,None]*.5; c=c*(1-L)+np.array([[196,200,190]])*L
    return Image.fromarray(np.uint8(np.clip(c,0,255))).convert('RGBA')
# ------------------------------------------------ whole trees; atlas quadrants: 0,0 needles  1,0 twigs  0,1 bark  1,1 pale bark
Q=lambda u,qx,qy:np.stack([(qx+np.clip(u[:,0],0,1)*.96+.02)*.5,1-(qy+1-(np.mod(u[:,1],1.0001)*.96+.02))*.5],1)
def card(b,o,d,up,L,Wd,droop,c0,ctr,qx,seg=3,tent=.35,flip=False,qy=0):
    d=nrm(d); s=nrm(np.cross(d,up)); u=np.cross(s,d); V=[];U=[];C=[]
    for i in range(seg+1):
        t=i/seg; p=o+d*L*t+np.array([0,0,-1])*droop*L*t*t
        for j,w in enumerate((-1,0,1)): V.append(p+s*w*Wd*.5-u*abs(w)*Wd*.5*tent); U.append([t,.5+w*.5*(-1 if flip else 1)]); C.append(c0*(.55+.45*t))
    V=np.array(V); f=[[i*3+j,i*3+j+1,i*3+j+4,i*3+j+3] for i in range(seg) for j in range(2)]; n=nrm(nrm(V-ctr)*.8+np.array([0,0,.55])+u*.25)
    b.add(V,f,np.array(C)[:,None]*np.ones(3),Q(np.array(U),qx,qy),n)
def quadBark(b,p,r,c,sides,kind,ul=2.,at=None):
    # keep v inside one tile per segment so the atlas never wraps mid-face
    p=np.asarray(p,float); t=B(); tube(t,p,r,c,sides); v,f,cc,u,n=t.get(); k=sides+1
    for i in range(len(p)-1):
        vv=v[i*k:(i+2)*k]; uu=np.stack([np.tile(np.linspace(0,1,k),2),np.repeat([0,.999],k)],1); j=np.arange(sides); b.add(vv,np.stack([j,j+1,j+k+1,j+k],1),cc[i*k:(i+2)*k],(at or Q)(uu,kind,1),n[i*k:(i+2)*k])
def conifer(seed,H=18.,full=1.):
    r=np.random.default_rng(seed); b=B(); z=np.linspace(0,1,9); bend=r.normal(0,.10,(9,2)).cumsum(0)*.25; bend[0]=0
    P=np.c_[bend,z*H]; quadBark(b,P,.20*(1-z*.97)+.012,1.,7,0); R=r.uniform(2.5,3.2)*full; n=250; base=r.uniform(.05,.12)
    for i in range(n):
        t=base+(1-base)*((i+.5)/n)**.86; h=t*H; k=(t-base)/(1-base); L=(R*(1-k)**.66*(.75+.25*min(1,k*7))+.30)*r.uniform(.72,1.14); az=i*2.39996+r.normal(0,.35)
        el=-.30+.85*k**1.6+r.normal(0,.10); o=np.array([np.interp(t,z,P[:,0]),np.interp(t,z,P[:,1]),h]); d=np.array([math.cos(az)*math.cos(el),math.sin(az)*math.cos(el),math.sin(el)])
        card(b,o,d,np.array([0,0,1.]),L*1.05,L*r.uniform(.95,1.25)+.25,.20*(1-k)+.05,r.uniform(.8,1.12),o-[0,0,L*.5],0,3,r.uniform(.45,.85),r.random()<.5)
    for a in (0,2.1,4.2): card(b,np.array([P[-1,0],P[-1,1],H*.955]),np.array([math.cos(a)*.25,math.sin(a)*.25,1]),np.array([math.cos(a+1.5),math.sin(a+1.5),.1]),H*.06,.5,0,1.,P[-1]-[0,0,1],0,2,.2)
    return b
def hardwood(seed,H=22.):
    r=np.random.default_rng(seed); b=B(); tips=[]
    def limb(p,d,L,rad,lv):
        n={0:9,1:5,2:4}[lv]; q=[np.array(p,float)]; D=nrm(np.array(d,float)); dirs=[D]
        for i in range(n):
            D=nrm(D+r.normal(0,{0:.035,1:.12,2:.17}[lv],3)+np.array([0,0,{0:.05,1:.10,2:.05}[lv]])); q.append(q[-1]+D*L/n); dirs.append(D)
        q=np.array(q); t=np.linspace(0,1,n+1); quadBark(b,q,rad*(1-t*(.80 if lv else .78)),1.,{0:7,1:5,2:3}[lv],1)
        def at(t): i=min(int(t*n),n-1); f=t*n-i; return q[i]*(1-f)+q[i+1]*f,dirs[i]
        if lv<2:
            m=15 if lv==0 else 6; lo=.36 if lv==0 else .25
            for j in range(m):
                tt=lo+(1-lo)*(j+r.random())/m; o,dd=at(min(tt,.98)); az=j*2.4+r.uniform(-.5,.5); s=np.array([math.cos(az),math.sin(az),0]); s=nrm(s-dd*np.dot(s,dd)); a=r.uniform(.55,.95)
                limb(o,dd*math.cos(a)+s*math.sin(a),L*((.44 if lv==0 else .48)*(1-.62*(tt-lo)/(1-lo)))*r.uniform(.75,1.15),rad*(1-tt*.78)*.52,lv+1)
        else:
            for j in range(3): o,dd=at([.35,.7,.98][j]); tips.append((o,nrm(dd+r.normal(0,.38,3)*(j<2)),r.uniform(1.5,2.5)*(1 if j else .8)))
        if lv==1: o,dd=at(.97); tips.append((o,dd,2.2))
    limb([0,0,-.2],[0,0,1],H*.90,.19,0)
    for o,d,L in tips:
        up=nrm(np.cross(d,r.normal(size=3))); card(b,o,d,up,L,L*.95,-.04,1.,np.array([0,0,H*.55]),1,1,.12,r.random()<.5)
    v=np.concatenate(b.v); k=np.minimum([5.5/np.abs(v[:,:2]).max()]*2+[H/v[:,2].max()],[1,1,9]); b.v=[q*k for q in b.v]
    return b
def build():
    A=Image.new('RGBA',(2048,2048)); 
    A.paste(bleed(spray(needleSpray,5,'needle.png').resize((984,984),Image.LANCZOS)),(20,20)); A.paste(bleed(spray(twigSpray,8,'twig.png').resize((984,984),Image.LANCZOS)),(1044,20))
    A.paste(bark(0).resize((1024,1024)),(0,1024)); A.paste(bark(1).resize((1024,1024)),(1024,1024)); A.save(TMP+'atlas.png'); A.save(OUT+'tree_atlas.webp',quality=88,method=4)
    T=[conifer(1),conifer(2,18,.8),conifer(3,18,1.1),conifer(4,18,.62)]+[hardwood(s) for s in (21,22,23,24)]; meta=[]; blob=b''
    for i,t in enumerate(T):
        v,f,c,u,n=t.get(); tri=np.concatenate([f[:,[0,1,2]],f[:,[0,2,3]]]); v2=np.stack([v[:,0],v[:,2],-v[:,1]],1); n2=np.stack([n[:,0],n[:,2],-n[:,1]],1)
        e=[v2.astype('<f4'),np.round(np.clip(n2,-1,1)*127).astype('i1'),np.round(np.clip(u,0,1)*65535).astype('<u2'),np.round(np.clip(c[:,0],0,1.2)*200).astype('u1'),tri.astype('<u2')]
        assert len(v)<65536; d=dict(nv=len(v),nt=len(tri),off=len(blob))
        for q in e: blob+=q.tobytes(); blob+=b'\0'*(-len(blob)%4)
        meta.append(d); print('tree',i,len(v),len(tri),flush=True)
    return T,meta,blob
def portraits(T,ntile=(4096,2048)):
    col=Image.new('RGBA',ntile); nor=Image.new('RGBA',ntile); cw,ch=512,1024
    s,c=scene(cw,ch,0,16); c.data.sensor_fit='VERTICAL'; img=bpy.data.images.load(TMP+'atlas.png'); mats=[emis('col',img),emis('nor',img)]
    c.rotation_euler=(math.pi/2,0,0)
    for i in range(16):
        k=i//8; t=T[k*4+(i%4)]; az=(i%8)//4*2.0+.4; H=18. if k==0 else 22.; top=H*1.06; c.data.ortho_scale=top; c.location=(0,-60,top/2-.02*H)
        v,f,cc,u,n=t.get(); ca,sa=math.cos(az),math.sin(az); M=np.array([[ca,-sa,0],[sa,ca,0],[0,0,1]]); v=v@M.T; n=nrm(n@M.T)
        up=(np.clip((n[:,2:3]-.45)*2.5,0,1)*(cc[:,:1]>.99)*(k==1)); o=mesh('t',v,f,cc*(1-up*.0),u,n*np.array([1,1,1]),mats[0])
        for j,(im,nm) in enumerate(((col,'c'),(nor,'n'))):
            o.data.materials[0]=mats[j]; shoot(TMP+f'p{nm}{i}.png',j==1); im.paste(Image.open(TMP+f'p{nm}{i}.png'),((i%8)*cw,k*ch))
        bpy.data.objects.remove(o)
    return col,nor
if __name__=='__main__':
    T,meta,blob=build(); open(OUT+'trees.txt','wb').write(__import__('base64').b64encode(blob)); json.dump(meta,open(OUT+'trees.json','w'))
    if len(sys.argv)<2:
        col,nor=portraits(T); parts=lambda im:im
        c=bleed(col); c.save(OUT+'forest_color.webp',quality=86,method=4); n=bleed(nor).convert('RGB').resize((2048,1024),Image.LANCZOS); n.save(OUT+'forest_normal.webp',quality=82)
        c.resize((2048,1024)).save(TMP+'look.png')
    for f in os.listdir(OUT): print(f,os.path.getsize(OUT+f)//1024,'KB')

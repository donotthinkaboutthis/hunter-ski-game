# Builds the wild animals: moose, bear, porcupine and Sasquatch as distance fields, meshed, thinned in Blender and bound to a skeleton.
# Every vertex carries its colour, how long the fur is there and which way it lies, so that the game can grow the coat in layers.
import numpy as np, json, os, sys, pickle
from skimage.measure import marching_cubes
import bpy
from skier import cone, box, ell, U, smin, vn, ss, nrm, V, field
OUT='/home/user/hunter-ski-game/assets/'
FUR,SKIN,HORN,HOOF,EYE,MOUTH=range(6)
def both(P,fn): return np.minimum(fn(P),fn(P*V(-1,1,1)))
def egg(P,c,r,u,w): # an egg along u, wide along w
    u=nrm(u); w=nrm(w-u*w.dot(u)); q=P-c; return ell(np.stack([q@u,q@w,q@np.cross(u,w)],-1),V(0,0,0),r)
def lerp(a,b,t): return a+(b-a)*np.asarray(t)[...,None]
C=lambda s:np.array([((c/255+.055)/1.055)**2.4 if c/255>.04045 else c/255/12.92 for c in bytes.fromhex(s)])
def legs4(f,r): # front: shoulder, elbow, wrist, toe. rear: hip, stifle, hock, toe. given for the left side
    J={}
    for s,n in ((-1,'R'),(1,'L')):
        for k,q in zip(('sh','el','wr','to'),f): J[k+n]=V(q[0]*s,q[1],q[2])
        for k,q in zip(('hj','st','hk','tb'),r): J[k+n]=V(q[0]*s,q[1],q[2])
    return J
def bones4(R): # trunk and legs of anything on four feet, with the thickness of the flesh round each bone
    B=[('hips','hip','mid',R[0]),('chest','mid','wit',R[1]),('neck','neck','poll',R[2]),('head','poll','muz',R[3]),('jaw','jawa','jawb',R[4]),('tail','tail','tend',R[5])]
    for n in 'RL': B+=[('up'+n,'sh'+n,'el'+n,R[6]),('lo'+n,'el'+n,'wr'+n,R[7]),('ca'+n,'wr'+n,'to'+n,R[8]),('th'+n,'hj'+n,'st'+n,R[9]),('sk'+n,'st'+n,'hk'+n,R[10]),('ho'+n,'hk'+n,'tb'+n,R[11])]
    return B

# ------------------------------------------------ moose: two metres at the hump, long legs, a drooping nose and palms wider than a door
class Moose:
    name='moose'; J=dict(hip=V(0,1.56,-.82),mid=V(0,1.52,-.20),wit=V(0,1.58,.44),neck=V(0,1.66,.70),poll=V(0,1.98,1.20),muz=V(0,1.56,1.78),jawa=V(0,1.84,1.22),jawb=V(0,1.50,1.60),tail=V(0,1.62,-1.08),tend=V(0,1.44,-1.18))
    J.update(legs4([(.19,1.36,.50),(.20,1.06,.38),(.17,.60,.47),(.16,.03,.49)],[(.15,1.42,-.76),(.21,1.08,-.55),(.165,.66,-.98),(.16,.03,-.84)]))
    B=bones4([.30,.33,.20,.12,.06,.05,.12,.075,.05,.15,.08,.05]); sig=.035; h=.017
    def body(s,P):
        d=U(.16,ell(P,V(0,1.40,.30),[.32,.45,.64]),ell(P,V(0,1.38,-.30),[.315,.37,.66]),ell(P,V(0,1.47,-.78),[.265,.33,.36])); d=U(.12,d,ell(P,V(0,1.80,.40),[.115,.20,.42]),cone(P,V(0,1.70,.20),V(0,1.66,-.78),.12,.13),ell(P,V(0,1.20,.66),[.17,.27,.27]))
        d=U(.14,d,cone(P,V(0,1.58,.62),V(0,1.90,1.08),.265,.155,.78,1.05)); d=U(.10,d,cone(P,V(0,1.80,.62),V(0,1.99,1.08),.09,.075))
        def L(P):
            j=s.J; a=U(.10,cone(P,V(.17,1.52,.44),j['shL'],.12,.155),cone(P,j['shL'],j['elL'],.150,.108,1,1.2),ell(P,V(.21,1.44,.50),[.11,.30,.21])); a=U(.045,a,cone(P,j['elL'],j['wrL'],.098,.056,.95,1.1)); a=U(.022,a,ell(P,j['wrL']+V(0,.0,.008),[.058,.085,.062]),cone(P,j['wrL'],V(.16,.17,.465),.046,.042),ell(P,V(.16,.165,.455),[.050,.055,.055]),cone(P,V(.16,.16,.462),V(.16,.085,.50),.043,.050))
            b=U(.12,cone(P,V(.14,1.50,-.76),j['stL'],.19,.120,1,1.35),ell(P,V(.17,1.32,-.80),[.13,.33,.25])); b=U(.05,b,cone(P,j['stL'],j['hkL'],.108,.052,.9,1.15),cone(P,V(.19,1.05,-.80),j['hkL']+V(0,.05,-.035),.075,.026)); b=U(.022,b,ell(P,j['hkL']+V(0,.02,-.012),[.050,.080,.066]),cone(P,j['hkL'],V(.16,.17,-.865),.048,.042),ell(P,V(.16,.165,-.868),[.050,.055,.055]),cone(P,V(.16,.16,-.862),V(.16,.085,-.825),.043,.050))
            return np.minimum(a,b)
        Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); d=smin(d,L(Q),.07)
        # the head, long and heavy, with a lip that hangs over
        k=U(.05,cone(Q,V(0,1.955,1.20),V(0,1.80,1.44),.125,.108,.95,1.05),cone(Q,V(0,1.83,1.40),V(0,1.61,1.70),.104,.090,.92,1.12),ell(Q,V(0,1.548,1.775),[.088,.112,.118]),ell(Q,V(0,1.465,1.775),[.062,.062,.075]),cone(Q,V(0,1.83,1.20),V(0,1.49,1.60),.092,.050,.8,1)); k=U(.03,k,ell(Q,V(.075,1.985,1.315),[.042,.042,.075])); k=smin(-k,-ell(Q,V(.064,1.545,1.878),[.020,.034,.030]),-.0) if False else np.maximum(k,-ell(Q,V(.066,1.548,1.872),[.017,.034,.026]))
        ear=egg(Q,V(.235,2.115,1.09),[.155,.062,.022],V(.80,.42,-.30),V(0,.55,.80)); d=smin(smin(d,k,.09),ear,.03); bell=cone(P,V(0,1.72,1.24),V(0,1.38,1.28),.052,.024,.6,1.2); tl=cone(P,s.J['tail']+V(0,-.02,.06),s.J['tend'],.05,.03); return U(.05,d,bell,tl)
    def horn(s,P):
        Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); u=nrm(V(.80,.46,-.32)); w=nrm(V(.12,.38,.92)); w=nrm(w-u*w.dot(u)); n=np.cross(u,w); n=n*np.sign(n[1]); c=V(.70,2.33,1.05); q=Q-c; a,b,t=q@u,q@w,q@n; t=t-.55*(a*a*.8+b*b)+.03; r=np.sqrt((a/.37)**2+(b/.235)**2)
        d=np.maximum((r-1)*.235,np.abs(t)-.021+.010*np.clip(r,0,1)); d=smin(d,cone(Q,V(.075,2.075,1.235),V(.38,2.175,1.20),.040,.036),.05); d=smin(d,ell(Q,V(.085,2.080,1.235),[.055,.050,.055]),.02)
        for k,(e,L) in enumerate(((-1.95,.13),(-1.45,.19),(-.98,.23),(-.52,.25),(-.08,.25),(.36,.23),(.80,.20),(1.25,.16))):
            ce,se=np.cos(e),np.sin(e); o=lambda f:c+u*(.37*ce*f)+w*(.235*se*f)+n*(.55*((.37*ce*f)**2*.8+(.235*se*f)**2)-.03); A=o(.86); D=nrm(u*ce+w*se*.8+n*.30); d=smin(d,cone(Q,A,A+D*L*.62,.031,.020),.030); d=smin(d,cone(Q,A+D*L*.60,A+D*L+n*L*.28,.020,.005),.012)
        A=V(.33,2.155,1.225); B=V(.46,2.17,1.44); d=smin(d,egg(Q,(A+B)/2+V(0,.0,.03),[.16,.075,.020],B-A,V(1,.25,-.3)),.03) # the brow palm reaches forward
        for x,y in ((.36,.30),(.46,.32),(.56,.26)): A=V(x*.9+.05,2.165,1.40); d=smin(d,cone(Q,A,A+V((x-.44)*.5,.07,y*.62),.024,.006),.022)
        return d
    def hoof(s,P):
        Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); d=None
        for z in (.50,-.828):
            for x in (-.027,.027): e=cone(Q,V(.16+x,.082,z-.012),V(.16+x*1.15,.030,z+.062),.036,.026); d=e if d is None else np.minimum(d,e)
        return np.maximum(d,-P[...,1])
    def eye(s,P): return both(P,lambda Q:ell(Q,V(.104,1.918,1.36),[.019,.022,.022]))
    def parts(s): t=list(b[0] for b in s.B if b[0]!='jaw'); return [('body',s.body,s.h,(11000,2600),FUR,t),('horn',s.horn,.0105,(5200,1100),HORN,['head']),('hoof',s.hoof,.007,(900,160),HOOF,['caR','caL','hoR','hoL']),('eye',s.eye,.004,(260,40),EYE,['head'])]
    def coat(s,v,n):
        y,z=v[:,1],v[:,2]; x=np.abs(v[:,0]); leg=ss(1.12,.80,y)*(z<1.0); head=ss(1.18,1.40,z); c=lerp(np.tile(C('3b2a1f'),(len(v),1)),C('53402f')[None],ss(1.55,1.95,y)*(1-head)); c=lerp(c,C('8d8172')[None],leg*.92); c=lerp(c,C('4a382b')[None],head*.7); c=lerp(c,C('6b5a4b')[None],ss(1.68,1.86,z)*.7); c=lerp(c,C('2a1e17')[None],ss(.20,.02,x)*ss(1.05,1.25,y)*(y<1.45)*.0+ss(1.62,1.40,y)*ss(.95,1.1,y)*(z<1.0)*.35)
        f=.026+.030*ss(1.70,1.90,y)*(z<1.05)+.030*ss(.50,.95,z)*(1-head)*(y>1.2); f=f*(1-leg*.72); f=f*(1-.70*head); f=np.where((y<1.66)&(z>1.17)&(z<1.36)&(x<.06),.062,f); f=np.where(z>1.80,.002,f); f=np.where(y<.12,.004,f); f=np.where((z<-1.05)&(y>1.35)&(x<.10),.04,f); return c,f
    def lie(s,v):
        z,y=v[:,2],v[:,1]; d=np.tile(V(0,-.45,-1),(len(v),1)); leg=ss(1.18,.95,y)*(z<1.0); d=lerp(d,V(0,-1,-.12)[None],leg); d=lerp(d,V(0,.58,-.80)[None],ss(1.20,1.45,z)); return np.where(((y<1.70)&(z>1.15)&(z<1.36))[:,None],V(0,-1,0)[None],d)

# ------------------------------------------------ bear: heavy, low, round in the rump, a pale muzzle
class Bear:
    name='bear'; J=dict(hip=V(0,.84,-.60),mid=V(0,.84,-.14),wit=V(0,.88,.32),neck=V(0,.88,.54),poll=V(0,.975,.86),muz=V(0,.90,1.24),jawa=V(0,.905,.94),jawb=V(0,.850,1.19),tail=V(0,.86,-.88),tend=V(0,.76,-.97))
    J.update(legs4([(.19,.78,.38),(.215,.46,.28),(.20,.13,.40),(.20,.035,.54)],[(.16,.72,-.56),(.225,.44,-.36),(.20,.15,-.66),(.20,.035,-.46)])); B=bones4([.32,.33,.21,.13,.045,.05,.14,.11,.07,.17,.11,.07]); sig=.032; h=.014
    def head(s,Q,open=True):
        k=U(.06,ell(Q,V(0,.995,.885),[.152,.142,.165]),ell(Q,V(.070,.940,.905),[.080,.080,.10])); m=U(.03,cone(Q,V(0,.965,.99),V(0,.918,1.185),.077,.054,.98,1),ell(Q,V(0,.925,1.20),[.049,.041,.050]),cone(Q,V(0,1.00,1.02),V(0,.955,1.19),.045,.034)); m=np.maximum(m,.878-.05*(Q[...,2]-1.0)-Q[...,1]); k=smin(k,m,.045)
        k=np.maximum(k,-ell(Q,V(.0,.885,1.06),[.055,.020,.15])); return np.maximum(k,-ell(Q,V(.019,.934,1.252),[.007,.010,.014]))
    def body(s,P):
        Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); j=s.J; d=U(.16,ell(P,V(0,.73,.22),[.30,.335,.50]),ell(P,V(0,.70,-.20),[.315,.345,.50]),ell(P,V(0,.77,-.58),[.295,.325,.35])); d=U(.12,d,ell(P,V(0,.95,.32),[.18,.155,.30]),cone(P,V(0,.84,.44),V(0,.965,.82),.250,.150,.98,1.05))
        a=U(.08,cone(Q,V(.16,.86,.34),j['shL'],.14,.165),cone(Q,j['shL'],j['elL'],.165,.128,.95,1.15),cone(Q,j['elL'],j['wrL'],.122,.084)); a=U(.04,a,cone(Q,j['wrL'],V(.20,.055,.47),.080,.066),ell(Q,V(.20,.052,.495),[.082,.048,.105])); b=U(.10,cone(Q,V(.15,.80,-.56),j['stL'],.20,.145,.95,1.25),ell(Q,V(.17,.62,-.58),[.14,.28,.24])); b=U(.05,b,cone(Q,j['stL'],j['hkL'],.132,.080),cone(Q,j['hkL'],V(.20,.055,-.52),.076,.064),ell(Q,V(.20,.052,-.50),[.080,.048,.135])); d=smin(d,smin(a,b,.02),.08)
        ear=np.maximum(egg(Q,V(.122,1.128,.835),[.056,.052,.024],V(.45,1,-.05),V(1,-.45,.25)),-ell(Q,V(.130,1.132,.868),[.030,.036,.022])); d=smin(smin(d,s.head(Q),.08),ear,.025); return smin(d,cone(P,j['tail'],j['tend'],.06,.035),.05)
    def jaw(s,P): d=U(.02,cone(P,V(0,.868,.95),V(0,.852,1.165),.052,.033,1.05,.75),ell(P,V(0,.862,.96),[.060,.034,.07])); return np.maximum(d,P[...,1]-.879+.05*(P[...,2]-1.0))
    def nose(s,P): return ell(P,V(0,.945,1.236),[.033,.026,.022])
    def claw(s,P):
        Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); d=None
        for z in (.585,-.375):
            for i in range(5): x=.20+(i-2)*.030; e=cone(Q,V(x,.050,z-.008-abs(i-2)*.007),V(x,.018,z+.052-abs(i-2)*.007),.0105,.0035); d=e if d is None else np.minimum(d,e)
        return d
    def teeth(s,P): Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); return cone(Q,V(.030,.890,1.178),V(.030,.846,1.184),.0088,.0022)
    def teethb(s,P): Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); return cone(Q,V(.022,.862,1.160),V(.023,.902,1.164),.0078,.0022)
    def eye(s,P): return both(P,lambda Q:ell(Q,V(.066,1.004,1.018),[.0135,.0145,.0145]))
    def parts(s): t=list(b[0] for b in s.B if b[0]!='jaw'); return [('body',s.body,s.h,(10500,2400),FUR,t),('jaw',s.jaw,.006,(700,110),MOUTH,['jaw']),('nose',s.nose,.005,(300,50),SKIN,['head']),('claw',s.claw,.0035,(1300,0),HORN,['caR','caL','hoR','hoL']),('teeth',s.teeth,.0025,(160,0),HORN,['head']),('teethb',s.teethb,.0025,(160,0),HORN,['jaw']),('eye',s.eye,.003,(260,40),EYE,['head'])]
    def coat(s,v,n):
        y,z=v[:,1],v[:,2]; x=np.abs(v[:,0]); mz=ss(1.00,1.09,z)*(y>.8); c=np.tile(C('33261f'),(len(v),1)); c=lerp(c,C('453429')[None],ss(.85,1.10,y)*(z<.9)*.6); c=lerp(c,C('7d5f45')[None],mz*ss(1.03,.96,y-.0*z)*.95); c=lerp(c,C('201814')[None],ss(.30,.10,y)*.7); inside=(np.abs(y-(.878-.05*(z-1.0)))<.012)&(z>.98)&(x<.055)&(n[:,1]<-.5); c[inside]=C('2b1413')
        f=.050+.022*ss(.62,.42,y)*(y>.36)+.016*ss(.45,.75,z)*(z<.9)+.018*(z<-.70); f*=1-.62*ss(.34,.14,y); f*=1-.60*ss(.86,1.02,z); f=np.where(mz>.5,.007,f); f=np.where((z>1.18)|(y<.03)|inside,.002,f); f=np.where((y>1.09)&(z>.78),.022,f); return c,f
    def lie(s,v): z,y=v[:,2],v[:,1]; d=np.tile(V(0,-.55,-1),(len(v),1)); d=lerp(d,V(0,-1,-.15)[None],ss(.55,.35,y)); return lerp(d,V(0,.35,-.95)[None],ss(.92,1.05,z))

# ------------------------------------------------ porcupine: a dome on short legs, the quills are planted by the game
class Porcupine:
    name='porcupine'; J=dict(hip=V(0,.34,-.30),mid=V(0,.38,0),wit=V(0,.33,.26),neck=V(0,.31,.38),poll=V(0,.31,.49),muz=V(0,.262,.68),jawa=V(0,.26,.55),jawb=V(0,.225,.65),tail=V(0,.27,-.44),tend=V(0,.13,-.84))
    J.update(legs4([(.14,.26,.24),(.17,.17,.21),(.165,.075,.26),(.165,.02,.345)],[(.13,.26,-.22),(.185,.17,-.12),(.17,.070,-.26),(.17,.02,-.15)])); B=bones4([.22,.22,.12,.09,.03,.07,.07,.045,.035,.09,.05,.035]); sig=.022; h=.009
    def body(s,P):
        Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); j=s.J; d=U(.09,ell(P,V(0,.345,.01),[.222,.225,.355]),ell(P,V(0,.385,-.13),[.232,.238,.295]),cone(P,V(0,.32,.26),V(0,.315,.46),.160,.108)); k=U(.03,ell(P,V(0,.316,.520),[.098,.094,.098]),cone(P,V(0,.296,.575),V(0,.272,.640),.068,.054)); d=smin(d,k,.05); d=smin(d,cone(P,j['tail']+V(0,.02,.08),j['tend'],.115,.050),.08)
        a=U(.04,cone(Q,j['shL'],j['elL'],.080,.058),cone(Q,j['elL'],j['wrL'],.054,.040),ell(Q,V(.165,.030,.30),[.040,.028,.065])); b=U(.05,cone(Q,j['hjL'],j['stL'],.105,.070),cone(Q,j['stL'],j['hkL'],.062,.044),ell(Q,V(.17,.030,-.20),[.042,.028,.085])); d=smin(d,smin(a,b,.01),.05); return smin(d,egg(Q,V(.078,.375,.505),[.026,.024,.012],V(.5,1,0),V(1,-.5,.3)),.012)
    def nose(s,P): return ell(P,V(0,.290,.688),[.027,.019,.013])
    def claw(s,P):
        Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); d=None
        for z,m in ((.352,4),(-.128,4)):
            for i in range(m): x=.167+(i-(m-1)/2)*.019; e=cone(Q,V(x,.030,z),V(x,.010,z+.040),.007,.0024); d=e if d is None else np.minimum(d,e)
        return d
    def teeth(s,P): return box(P,V(0,.226,.668),[.0095,.013,.004],.002)
    def eye(s,P): return both(P,lambda Q:ell(Q,V(.066,.342,.594),[.0115,.012,.012]))
    def parts(s): t=list(b[0] for b in s.B if b[0]!='jaw'); return [('body',s.body,s.h,(6500,1300),FUR,t),('nose',s.nose,.004,(220,40),SKIN,['head']),('claw',s.claw,.0025,(700,0),HORN,['caR','caL','hoR','hoL']),('teeth',s.teeth,.002,(120,0),HORN,['head']),('eye',s.eye,.0025,(220,36),EYE,['head'])]
    def coat(s,v,n): y,z=v[:,1],v[:,2]; c=np.tile(C('2c211a'),(len(v),1)); c=lerp(c,C('5b4a39')[None],ss(.42,.55,y)*.5); c=lerp(c,C('3c2e25')[None],ss(.52,.66,z)); f=.045*(1-.75*ss(.50,.62,z))*(1-.6*ss(.16,.06,y)); f=np.where((z>.668)|(y<.018),.002,f); return c,f
    def lie(s,v): z,y=v[:,2],v[:,1]; d=np.tile(V(0,.15,-1),(len(v),1)); d=lerp(d,V(0,-1,-.4)[None],ss(.24,.12,y)); return lerp(d,V(0,.5,-.9)[None],ss(.50,.62,z))

# ------------------------------------------------ Sasquatch: two and a half metres, all shoulders, arms to the knees, hardly any neck
class Sasquatch:
    name='sasquatch'; J=dict(hip=V(0,1.22,-.02),mid=V(0,1.46,-.01),chest=V(0,1.76,-.01),neck=V(0,1.99,.04),head=V(0,2.20,.12),crown=V(0,2.46,.06),jawa=V(0,2.125,.15),jawb=V(0,2.065,.275)); sig=.034; h=.013
    for s,n in ((-1,'R'),(1,'L')):
        J['hj'+n]=V(.145*s,1.19,-.01); J['kn'+n]=V(.185*s,.66,.05); J['an'+n]=V(.185*s,.125,-.05); J['to'+n]=V(.205*s,.045,.20); J['sh'+n]=V(.345*s,1.875,-.01); J['el'+n]=V(.60*s,1.50,-.03); J['wr'+n]=V(.80*s,1.13,.05); J['fi'+n]=V(.89*s,.92,.09)
    B=[('hips','hip','mid',.24),('spine','mid','chest',.27),('chest','chest','neck',.30),('head','neck','crown',.15),('jaw','jawa','jawb',.05)]
    for n in 'RL': B+=[('arm'+n,'sh'+n,'el'+n,.12),('fore'+n,'el'+n,'wr'+n,.095),('hand'+n,'wr'+n,'fi'+n,.06),('thigh'+n,'hj'+n,'kn'+n,.16),('shin'+n,'kn'+n,'an'+n,.105),('foot'+n,'an'+n,'to'+n,.07)]
    def face(s,Q):
        k=U(.05,ell(Q,V(0,2.235,.075),[.128,.150,.150]),cone(Q,V(0,2.30,.06),V(0,2.370,.000),.108,.078,.88,1.1),ell(Q,V(0,2.17,.165),[.098,.090,.080])); k=U(.022,k,cone(Q,V(0,2.262,.205),V(.082,2.255,.170),.027,.024),ell(Q,V(.062,2.185,.185),[.038,.034,.034]),ell(Q,V(0,2.118,.222),[.062,.036,.040])); k=smin(k,U(.012,ell(Q,V(0,2.190,.245),[.026,.026,.026]),ell(Q,V(.027,2.180,.232),[.019,.016,.019])),.016)
        k=np.maximum(k,-ell(Q,V(.046,2.232,.232),[.024,.016,.020])); k=np.maximum(k,-ell(Q,V(.017,2.170,.265),[.008,.007,.012])); return np.maximum(k,-ell(Q,V(0,2.088,.215),[.058,.012,.085]))
    def body(s,P):
        Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); j=s.J; d=U(.14,ell(P,V(0,1.74,-.02),[.360,.33,.260]),ell(P,V(0,1.44,.02),[.295,.31,.245]),ell(P,V(0,1.20,-.02),[.275,.19,.215])); d=U(.08,d,cone(Q,V(0,1.965,-.03),V(.29,1.925,-.02),.155,.150),ell(Q,V(.145,1.79,.135),[.155,.125,.095]),cone(P,V(0,1.95,.00),V(0,2.13,.065),.165,.135),ell(Q,V(.14,1.72,-.17),[.16,.24,.10]),ell(Q,V(.105,1.13,-.12),[.13,.14,.12]))
        a=U(.06,ell(Q,V(.372,1.865,-.01),[.165,.165,.158]),cone(Q,j['shL'],j['elL'],.130,.098),ell(Q,V(.46,1.70,.02),[.105,.17,.105])); a=U(.045,a,cone(Q,j['elL'],j['wrL'],.106,.066),ell(Q,V(.655,1.40,-.01),[.085,.14,.090])); g=nrm(j['fiL']-j['wrL']); pal=j['wrL']+g*.085; sd=nrm(np.cross(g,V(0,0,1))); a=U(.03,a,egg(Q,pal,[.085,.058,.036],g,V(0,0,1)))
        for i in range(4): k=(i-1.5)*.030; b0=pal+g*.055+V(0,0,k); a=smin(a,U(.008,cone(Q,b0,b0+g*.062+V(0,0,k*.2),.0195,.0175),cone(Q,b0+g*.062+V(0,0,k*.2),b0+g*.115+V(-.022,0,k*.25),.0170,.0130)),.014)
        a=smin(a,cone(Q,pal+V(0,.02,.035),pal+g*.040+V(-.012,0,.088),.021,.015),.018)
        l=U(.08,cone(Q,V(.13,1.20,-.01),j['knL'],.175,.115,.98,1.08),ell(Q,V(.165,.98,.03),[.125,.22,.14])); l=U(.05,l,cone(Q,j['knL'],j['anL'],.112,.070),ell(Q,V(.19,.50,-.035),[.095,.17,.105])); l=U(.04,l,ell(Q,V(.195,.058,.03),[.078,.052,.165]),ell(Q,V(.198,.062,-.10),[.060,.060,.060]),ell(Q,V(.205,.045,.155),[.090,.040,.075]))
        for i in range(5): x=.150+i*.029; l=smin(l,ell(Q,V(x,.034,.232-.012*i),[.0165-.0012*i,.021,.030]),.012)
        l=np.maximum(l,-P[...,1]); return smin(smin(smin(d,a,.055),l,.06),s.face(Q),.05)
    def jaw(s,P): Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); d=U(.02,ell(Q,V(0,2.055,.165),[.088,.046,.092]),ell(Q,V(0,2.058,.228),[.050,.034,.036])); return np.maximum(d,P[...,1]-2.088)
    def teeth(s,P):
        Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); d=cone(Q,V(.030,2.100,.243),V(.030,2.066,.247),.0085,.0030)
        for x in (.006,.018): d=np.minimum(d,box(Q,V(x,2.090,.251),[.0052,.010,.004],.002))
        return d
    def teethb(s,P):
        Q=np.stack([np.abs(P[...,0]),P[...,1],P[...,2]],-1); d=cone(Q,V(.037,2.076,.236),V(.038,2.112,.240),.0080,.0028)
        for x in (.006,.018): d=np.minimum(d,box(Q,V(x,2.086,.249),[.0052,.009,.004],.002))
        return d
    def eye(s,P): return both(P,lambda Q:ell(Q,V(.046,2.231,.213),[.0155,.0155,.0155]))
    def parts(s): t=list(b[0] for b in s.B if b[0]!='jaw'); return [('body',s.body,s.h,(13500,2800),FUR,t),('jaw',s.jaw,.006,(900,150),MOUTH,['jaw']),('teeth',s.teeth,.0022,(420,0),HORN,['head']),('teethb',s.teethb,.0022,(420,0),HORN,['jaw']),('eye',s.eye,.003,(260,40),EYE,['head'])]
    def bare(s,v,n): x=np.abs(v[:,0]); return ss(.02,-.02,np.hypot(x/.100,(v[:,1]-2.185)/.098)*.09-.085)*(v[:,2]>.125)
    def coat(s,v,n):
        y,z=v[:,1],v[:,2]; x=np.abs(v[:,0]); c=lerp(np.tile(C('3a261b'),(len(v),1)),C('5a3b28')[None],ss(1.5,2.0,y)*.6); c=lerp(c,C('2b1c14')[None],ss(.9,.2,y)*.6); b=s.bare(v,n); hand=ss(1.06,1.00,y)*(x>.72); foot=ss(.10,.06,y); sk=np.maximum(np.maximum(b,hand*.9),foot*.8); c=lerp(c,C('6a5448')[None],sk); inside=(np.abs(y-2.092)<.016)&(z>.13)&(x<.055)&(z<.247); c[inside]=C('43191b')
        f=.100+.025*ss(.42,.60,x)*(y>1.05)*(y<1.80)+.020*ss(1.35,1.1,y)*(y>.75)*(x<.35); f*=1-.30*ss(2.05,2.15,y); f*=1-.45*ss(2.22,2.36,y); f*=1-.55*ss(.45,.15,y); f*=1-sk*.97; f=np.where(inside,.001,f); return c,np.maximum(f,.0015)
    def lie(s,v):
        x=np.abs(v[:,0]); y=v[:,1]; d=np.tile(V(0,-1,0),(len(v),1)); d=np.where((x>.36)[:,None]&(y>1.0)[:,None],np.stack([np.sign(v[:,0])*.42,-np.ones(len(v)),-.10*np.ones(len(v))],-1),d); return np.where((y>2.24)[:,None],np.stack([v[:,0]*2,-.2*np.ones(len(v)),-np.ones(len(v))],-1),d)

def build(a):
    s,i=a; name,fn,h,goal,kind,bn=s.parts()[i]; R={b[0]:b for b in s.B}; bi={b[0]:k for k,b in enumerate(s.B)}; pts=np.array([s.J[x] for b in bn for x in R[b][1:3]]); pad={'horn':1.25}.get(name,.45 if name=='body' else .30); lo,hi=pts.min(0)-pad,pts.max(0)+pad; hi[1]=min(hi[1],2.75); lo[1]=max(lo[1],-.05); out=[]
    def mesh(h):
        D=field(fn,lo,hi,h); v0,f0,_,_=marching_cubes(D,0,spacing=(h,)*3); v0+=lo; f0=f0[:,::-1]; m=bpy.data.meshes.new(name); m.from_pydata(v0.tolist(),[],f0.tolist()); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); return o,o.modifiers.new('d','DECIMATE'),len(f0)
    for lod,target in enumerate(goal):
        if not target: continue
        o,d,nf=mesh(h*(1 if lod==0 else 1.8)); d.ratio=min(1,target/nf); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); v=np.empty(len(e.vertices)*3,np.float32); e.vertices.foreach_get('co',v); v=v.reshape(-1,3); f=np.empty(len(e.loop_triangles)*3,np.int32); e.loop_triangles.foreach_get('vertices',f); f=f.reshape(-1,3)
        ep=h*.5; n=nrm(np.stack([fn(v+ep*np.eye(3)[k])-fn(v-ep*np.eye(3)[k]) for k in range(3)],-1)); fnn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
        if (fnn*n[f[:,0]]).sum()<0: f=f[:,::-1]
        ao=np.ones(len(v)); S=h/.014
        for t in (.03*S,.08*S,.16*S,.30*S): ao-=np.clip(t-np.maximum(s.body(v+n*t),0),0,1)/t*.17
        D=[]
        for b in bn:
            _,A,B,r=R[b]; A,B=s.J[A],s.J[B]; ab=B-A; t=np.clip(((v-A)@ab)/ab.dot(ab),0,1); q=np.linalg.norm(v-A-t[:,None]*ab,axis=1)-r; side=-1 if b[-1]=='R' and b not in ('chest',) else 1 if b[-1]=='L' else 0
            if side: q=q+np.clip(-side*v[:,0]+.01,0,None)*3
            D.append(q)
        D=np.stack(D,1); w=np.exp(-(D-D.min(1,keepdims=True))/s.sig)
        if name in ('hoof','claw'): w=(D==D.min(1,keepdims=True)).astype(float)
        od=np.argsort(-w,1)[:,:4]; W=np.take_along_axis(w,od,1); W/=W.sum(1,keepdims=True); si=np.array([bi[b] for b in bn])[od]
        if W.shape[1]<4: q=4-W.shape[1]; W=np.pad(W,((0,0),(0,q))); si=np.pad(si,((0,0),(0,q)))
        sw=np.round(W*255).astype(int); sw[:,0]+=255-sw.sum(1); k=np.full(len(v),kind)
        if kind==FUR: c,fu=s.coat(v,n); k[fu<.0035]=SKIN; g=s.lie(v); g=g-n*(g*n).sum(1,keepdims=True); g=nrm(g+1e-6)
        else:
            fu=np.zeros(len(v)); g=np.tile(V(0,0,-1),(len(v),1)); c=np.tile({SKIN:C('17120f'),HORN:C('b39b7a'),HOOF:C('2b2521'),EYE:C('120b07'),MOUTH:C('3a2b22')}[kind],(len(v),1))
            if name=='horn': c=lerp(c,C('6f5236')[None],ss(.55,.15,np.abs(v[:,0]))*.9); c=lerp(c,C('d9c7a6')[None],ss(.80,1.05,np.abs(v[:,0]))*.7)
            if name=='claw': c[:]=C('2a231d')
            if name.startswith('teeth'): c[:]=C('c08a48') if s.name=='porcupine' else C('d8cbb0')
            if name=='jaw': top=n[:,1]>.6; c[:]=C('86684e') if s.name=='bear' else C('5d4a40'); c[top]=C('4f2426')
        out.append((lod,v,f,n,np.clip(ao,.2,1),c,fu,g,k,si,sw))
    return s.name,name,out
def main():
    from multiprocessing import Pool
    A=[Moose(),Bear(),Porcupine(),Sasquatch()]; want=sys.argv[1:]; jobs=[(s,i) for s in A for i in range(len(s.parts())) if not want or s.name in want]
    with Pool(4) as p: R=p.map(build,jobs,chunksize=1)
    meta={}; blob=bytearray()
    for s in A:
        c=f'/tmp/beast-{s.name}.pkl'
        if not want or s.name in want: pickle.dump([r for r in R if r[0]==s.name],open(c,'wb'))
        mine=pickle.load(open(c,'rb')); m=meta[s.name]=dict(joints={k:[round(float(x),4) for x in v] for k,v in s.J.items()},bones=[list(b[:3]) for b in s.B],lods=[])
        for lod in (0,1):
            P=[o for r in mine for o in r[2] if o[0]==lod]; nv=sum(len(o[1]) for o in P); off=0; F=[]
            for o in P: F.append(o[2]+off); off+=len(o[1])
            cat=lambda i:np.concatenate([o[i] for o in P]); v,n,ao,c,fu,g,k,si,sw=[cat(i) for i in (1,3,4,5,6,7,8,9,10)]; F=np.concatenate(F); m['lods'].append(dict(nv=nv,nt=len(F),off=len(blob)))
            pk=np.concatenate([np.round(v*1e4),k[:,None]],1).astype('<i2'); nn=np.concatenate([np.round(n*127),np.round(ao*127)[:,None]],1).astype('i1'); cc=np.concatenate([np.clip(np.round(np.sqrt(c)*255),0,255),np.clip(np.round(fu*2000),0,255)[:,None]],1).astype('u1'); gg=np.concatenate([np.round(g*127),0*ao[:,None]],1).astype('i1')
            for q in (pk,nn,cc,gg,si.astype('u1'),sw.astype('u1'),F.astype('<u2')): blob+=q.tobytes(); blob+=b'\0'*(-len(blob)%4)
            print(s.name,lod,nv,len(F),flush=True)
    open(OUT+'beasts.txt','wb').write(__import__('base64').b64encode(bytes(blob))); json.dump(meta,open(OUT+'beasts.json','w')); print(len(blob)//1024,'KB')
if __name__=='__main__': main()

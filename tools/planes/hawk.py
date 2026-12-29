import re,numpy as np
from conv import *
from PIL import Image
from ac3d import O as O_
import math,paint
M='c172p/Models/'
F=flat(load(M+'c172-common.ac')[1]);I=flat(load(M+'Interior/Panel/c172p-panel/c172p-interior.ac')[1])
O=np.array([.07,0.0,0.0]) # centre of gravity in the model's own frame
def xf(v,n=0):
    v=np.asarray(v)
    if not n: v=v-O
    return np.stack([v[:,2],v[:,1],-v[:,0]],1)
fg=lambda x,y,z: xf(np.array([[x,z,-y]]))[0] # x back, y right, z up -> ours
drop=re.compile(r'HotSpot|BeaconOffX|PropellerCowl|Propeller\.Fast|blocker|^glas|window|handle$|courtesy|landinglight$|taxilight|carpethole|SeatMounts|TieDown|ruddercable|oilcomp|OilCap|charniere|fuelcomp|fuelport|FuelCap|fuelvent|VHFAntenna|Axle|gloveboxlock|BeaconMount|wingventhole|venthole')
pick=lambda L,rx: [p for p in L if re.search(rx,p.name)]
o=Out(4000);used=set()
def add(node,rx,mat,L=F,**k):
    ps=[p for p in pick(L,rx) if id(p) not in used and tris(p)>0]
    by={}
    for p in ps: used.add(id(p));by.setdefault(mat or (p.tex or 'none').split('.')[0],[]).append(p)
    for m,q in by.items(): o.mesh(node,m,q,xf,**k)
for p in F:
    if drop.search(p.name): used.add(id(p))
gl=[p for p in F if re.match(r'^(glas|leftwindow|rightwindow|landinglightcover)$',p.name)]
n=o.node('prop',fg(-1.96139,.00127,-.0519),(0,0,1));o.mesh(n,'fuselage',[p for p in F if p.name=='Propeller'],xf)
n=o.node('spin',fg(-1.96139,.00127,-.0519),(0,0,1));o.mesh(n,'fuselage',[p for p in F if p.name=='Spinner'],xf);used|={id(p) for p in F if p.name in('Propeller','Spinner')}
def hinge(name,rx,a,b,mat):
    A,B=fg(*a),fg(*b);d=(B-A)/np.linalg.norm(B-A);n=o.node(name,A,d);add(n,rx,mat);return n
hinge('ailL','^leftaileron',(.862,-5.464,.459),(1.158,-2.616,.337),'wing')
hinge('ailR','^rightaileron',(1.158,2.616,.337),(.862,5.464,.459),'wing')
hinge('flap','^flaps$',(1.152,-1,.32),(1.152,1,.32),'wing')
hinge('elev','^elevator',(4.7439,-1.7279,-.4222),(4.7439,1.7279,-.4222),'tail')
hinge('rud','^rudder_1|RearNavLight',(4.918,0,-.31),(5.805,-.013,1.007),None)
ns=hinge('steer','^(fairing1|NoseWheelStrut|TopLink|BottomLink)$',(-.975,0,-.6781),(-1.123,0,-1.172),None)
n=o.node('wN',np.array(fg(-1.1149,0,-1.1889))-np.array(ns['p']),(1,0,0),'steer')
q=dict(n);
# child node: vertices are stored against the parent's origin plus its own
def child(node,parent,rx,mat):
    c=node['p'];node['p']=[a+b for a,b in zip(c,parent['p'])];add(node,rx,mat);node['p']=c
child(n,ns,'^NoseWheel$','fuselage')
for s,nm in((-1,'L'),(1,'R')):
    n=o.node('w'+nm,fg(.53015,s*1.127,-1.14693),(1,0,0));add(n,'^%sWheel$'%('Left' if s<0 else 'Right'),'fuselage')
for h,w in(('L','left'),('R','right')): add(o.node('wing'+h),'^wing_(leading_edge_)?%s$|^%sNavLight'%(w,w.capitalize()),None)
b=o.node('body');add(b,'.',None)
g=o.node('glass');o.mesh(g,'glass',gl,xf)
# cabin: what you see through the windows, and all round you from the seat
usedI=re.compile(r'chassis|carpet|doorint|pilotseat|backseat|visor|baggagedoorinterior|windowframe|headrest|seat',re.I)
c=o.node('cabin');add(c,usedI.pattern,None,I)
skip=re.compile(r'TrimWheel|glass|mike|LeftBag|Hot|bolts|_breaker|chain|Ceiling|CabinAirMounts|knob.*hot',re.I)
for p in I:
    if skip.search(p.name): used.add(id(p))
k=o.node('cockpit');
for nm in('Throttle','Mixture','CarbHeat'):
    pass
th=o.node('throttle');add(th,'^Throttle$',None,I)
add(k,'.',None,I)
add(k,'Panel_[01]$|gloveboxdoor',None,F)
# gauges
G='c172p/Models/Interior/Panel/Instruments/'
def gauge(d,f):
    return flat(load(G+d+'/'+f+'.ac')[1])
Y=flat(load(M+'Interior/Yoke/yoke.ac')[1])
for s,nm in((-1,'L'),(1,'R')):
    ps=[p for p in Y if p.name.startswith('Left' if s<0 else 'Right') and 'Mount' not in p.name];
    piv=fg(-.3,s*.2215,-.1);n=o.node('yoke'+nm,piv,(0,0,1));o.mesh(n,'yoke',ps,xf)
o.mesh(k,'yoke',[p for p in Y if 'Mount' in p.name],xf)
C={}
for d,f in(('asi','asi'),('AI','AI'),('alt','alt'),('tc','tc'),('hi','hi'),('VSI','VSI'),('RPM','RPM'),('FuelOilAmps','c172fuel'),('FuelOilAmps','c172oil'),('mag-compass','mag-compass')):
    P=gauge(d,f);C[f]=P
    if '-v' in sys.argv: print(f,[(p.name,p.tex) for p in P])
import pickle;pickle.dump({f:[(p.name,p.tex,p.v.min(0).tolist(),p.v.max(0).tolist()) for p in P] for f,P in C.items()},open('g.pkl','wb'))
GT=set()
def gm(p): GT.add(p.tex);return 'g:'+p.tex.split('.')[0]
def needle(nm,P,rx,cen,ax=(0,0,1)):
    ps=[p for p in P if re.match(rx,p.name)];n=o.node(nm,cen,ax);by={}
    for p in ps: by.setdefault(gm(p),[]).append(p);p.used=1
    for m,q in by.items(): o.mesh(n,m,q,xf)
def cen(p): return xf(((p.v.min(0)+p.v.max(0))/2)[None])[0]
face=lambda P,nm='Face': cen(next(p for p in P if p.name==nm))
needle('n_asi',C['asi'],'Needle',fg(-.37733,-.31149,.10065))
a=C['alt'];ac=fg(-.37588,-.13245,.10046);needle('n_alt100',a,'Needle100$',ac);needle('n_alt1k',a,'Needle1000$',ac);needle('n_alt10k',a,'Needle10000$',ac)
needle('n_vsi',C['VSI'],'Pointer',fg(-.37548,-.13248,-.00372));needle('n_rpm',C['RPM'],'Pointer',fg(-.36622,-.31306,-.10802));needle('n_tc',C['tc'],'Airplane',fg(-.37583,-.31098,-.00261))
needle('n_ball',C['tc'],'Ball',fg(-.37878,-.31098,.08383))
needle('n_hi',C['hi'],'Face',fg(-.37551,-.22153,-.00436))
needle('n_fuelL',C['c172fuel'],'LeftFuel',fg(-.36316,-.4207,.00388));needle('n_fuelR',C['c172fuel'],'RightFuel',fg(-.36316,-.39034,.00388))
needle('n_roll',C['AI'],'Roll$',fg(-.38338,-.22142,.10137));needle('n_pitch',C['AI'],'Pitch$',fg(-.38338,-.22142,.10137))
needle('n_mag',C['mag-compass'],'Ring',cen(next(p for p in C['mag-compass'] if p.name=='Ring')),(0,1,0))
for f,P in C.items():
    by={}
    for p in P:
        if getattr(p,'used',0) or not p.tex or re.search('Deviation|Glass|flag|HdgBug',p.name,re.I): continue
        by.setdefault(gm(p),[]).append(p)
    for m,q in by.items(): o.mesh(k,m,q,xf)
def quad(nm,mat,cx,cy,cz,w,h,tilt=0):
    n=o.node(nm,fg(cx,cy,cz));t=math.radians(tilt);p=O_();p.name=nm;p.crease=1;p.rep=(1,1);p.off=(0,0)
    r=np.array([0,0,-1.]);u=np.array([math.sin(t),math.cos(t),0]) # to the pilot's right, and up the screen
    c=np.array([cx,cz,-cy]);p.v=np.array([c-r*w/2-u*h/2,c+r*w/2-u*h/2,c+r*w/2+u*h/2,c-r*w/2+u*h/2]);p.surf=[(0,0,[(0,0,0),(1,1,0),(2,1,1),(3,0,1)])];o.mesh(n,mat,[p],xf)
quad('scr_gps','gps',-.338,.118,.0,.158,.29)
print(sorted(GT));print({n['n']:sum(m['i'] for m in n['m'])//3 for n in o.nodes})
import os
def find(t):
    for r,_,fs in os.walk(G):
        if t in fs: return os.path.join(r,t)
T={};PT=paint.hawk()
for t,z,q in(('fuselage',2048,82),('wing',1024,82),('tail',1024,82),('interior',1024,80),('panel',1536,84)): T[t]=tex(Image.fromarray(PT[t]),q,(z,z))
T['panel_parts']=tex(M+'panel_parts.png',80,(768,768));T['fuel-selector']=tex(M+'fuel-selector.png',80,(256,128))
T['yoke']=tex(M+'Interior/Yoke/yoke.png',80,(512,512))
for t in GT:
    im=Image.open(find(t));T['g:'+t.split('.')[0]]=tex(find(t),88,tuple(min(512,x) for x in im.size),alpha=True)
print({k:len(v)//1024 for k,v in T.items()})
o.save('hawk.bin',{},T)

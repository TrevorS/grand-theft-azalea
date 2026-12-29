import re,math,numpy as np,paint
from conv import *
from ac3d import O as O_
from PIL import Image
M='Citation-Bravo/Models/'
CG=np.array([6.95,.35,0]) # just ahead of the main wheels, on the wing
def xf(v,n=0):
    v=np.asarray(v)
    if not n: v=v-CG
    return np.stack([v[:,2],v[:,1],-v[:,0]],1)
fg=lambda x,y,z: xf(np.array([[x,z,-y]]))[0]
ax=lambda x,y,z: xf(np.array([[x,z,-y]]),1)[0]
o=Out(3200)
mats,R=load(M+'bravo.ac');F=flat(R);m2,R=load(M+'flightdeck.ac');D=flat(R);m3,R=load(M+'cabin.ac');K=flat(R)
for p in F: p.mats=mats
for p in D: p.mats=m2
for p in K: p.mats=m3
used=set()
def put(n,ps):
    by={}
    for p in ps:
        used.add(id(p))
        if p.tex: by.setdefault('paint' if p.tex.startswith('Paint') else p.tex.split('.')[0],[]).append(p)
        else:
            g={}
            for s in p.surf: g.setdefault(s[1],[]).append(s)
            for m,q in g.items():
                e=O_();e.__dict__.update(p.__dict__);e.surf=q;c=p.mats[m]['rgb'];sp=p.mats[m].get('spec',(0,0,0));tr=p.mats[m].get('trans',0)
                k='glass' if tr>.3 or p.name=='Glass' else ('m:' if sp[0]*p.mats[m].get('shi',0)>40 else 'c:')+''.join('%02x'%int(round(v*15)*17) for v in c);by.setdefault(k,[]).append(e)
    for m,q in by.items(): o.mesh(n,m,q,xf)
P=lambda rx,L=F: [p for p in L if re.search(rx,p.name) and id(p) not in used and tris(p)]
def sub(n,parent,ps):
    c=n['p'];n['p']=[a+b for a,b in zip(c,parent['p'])];put(n,ps);n['p']=c
rel=lambda a,par: np.array(a)-np.array(par['p'])
for p in F+D: 
    if re.search(r'Flash|glow|Recog(\.001)?$|^whitenav',p.name,re.I) or (p.tex or '').startswith('transparent'): used.add(id(p))
put(o.node('rud',fg(12.863,0,1.045),ax(.386,0,.923)),P('^Rudder|beacon'))
for s,h in((-1,'L'),(1,'R')):
    H=h+'H'
    put(o.node('elev'+h,fg(12.929,s*.029,1.485),ax(-s*.051,.982,s*.179)),P(f'^{H}elevator'))
    put(o.node('flap'+h,fg(7.842,s*3.083,.193),ax(-s*.099,.993,s*.071)),P(f'^{H}flap'))
    put(o.node('ail'+h,fg(7.59,s*5.6,.387),ax(-s*.099,.993,s*.071)),P(f'^{H}aileron'))
    put(o.node('spT'+h,fg(7.588,s*3.356,.205),ax(-s*.091,.994,s*.066)),P(f'^{H}spoiler.top'))
    put(o.node('spB'+h,fg(7.588,s*3.356,.054),ax(-s*.09,.992,s*.09)),P(f'^{H}spoiler.btm'))
    put(o.node('door'+h,fg(7.062,s*2.807,.026),ax(1,-.004,-.019)),P(f'^{H}door'))
    g=o.node('gear'+h,fg(7.361,s*2.699,.103),ax(-s,0,0));put(g,P(f'^{H}(TrailingArm|LwrShock|UprShock|strut)'))
    w=o.node('w'+h,rel(fg(7.289,s*2.809,-.742),g),(1,0,0),'gear'+h);sub(w,g,P(f'^{H}wheel'))
g=o.node('gearN',fg(1.668,0,-.15),ax(0,1,0));put(g,P('^(FrtStrut|FLdamper|FUdamper)'))
w=o.node('wN',rel(fg(1.669,0,-.744),g),(1,0,0),'gearN');sub(w,g,P('^FrtWheel'))
put(o.node('doorN',fg(1.846,0,-.257),ax(0,1,0)),P('^RRFrDoor'))
gl=o.node('glass');put(gl,P('^Glass'))
# the wings come off outside the engines, so cut them from the body there
rest=P('.')
def part(p,f):
    e=O_();e.__dict__.update(p.__dict__);e.surf=[q for q in p.surf if f(np.mean([p.v[a[0]] for a in q[2]],0))];return e
wg=lambda c,s: s*c[2]>1.75 and 5.5<c[0]<9.2 and c[1]<.62 and s*c[2]>1.75
for s,h in((1,'L'),(-1,'R')): put(o.node('wing'+h),[e for e in(part(p,lambda c:wg(c,s)) for p in rest) if e.surf])
put(o.node('body'),[e for e in(part(p,lambda c:not wg(c,1) and not wg(c,-1)) for p in rest) if e.surf]);used|={id(p) for p in rest}
put(o.node('cabin'),P('cabin|door',K))
yk=o.node('yoke',fg(2.615,0,.001),ax(0,-1,0));put(yk,P('^Yoke$',D))
for i,y in((1,-.303),(2,.329)):
    n=o.node('yoke%d'%i,rel(fg(2.676,y,.551),yk),(0,0,1),'yoke');sub(n,yk,P('^Yoke%d'%i,D))
th=[p for p in D if p.name.startswith('ThrLever')];tc=fg(2.70,0,.27)
put(o.node('throttle',tc,ax(0,1,0)),P('^ThrLever',D))
put(o.node('gearlever',fg(2.396,-.146,.388),ax(0,1,0)),P('^GearLever',D));put(o.node('flaplever',fg(2.633,0,.277),ax(0,1,0)),P('^FlapLever',D))
put(o.node('n_mag',fg(2.378,0,.942),(0,1,0)),P('^compassrose',D))
put(o.node('n_aoa',fg(2.413,-.475,.74),(0,0,1)),P('^AoA.needle',D))
for p in D:
    if re.search(r'^(AI\.|AIscreen|HSI|hdgring|CRSneedle|ADF\.needle|Tube|Xfeed|cupholders|TrimWheel$)|flag|glow|^(asi|ASI|alt)\b.*(tape|digit)',p.name) and tris(p): used.add(id(p))
put(o.node('cockpit'),P('.',D))
def quad(nm,mat,cx,cy,cz,w,h,tilt=0,uv=(0,0,1,1)):
    n=o.node(nm,fg(cx,cy,cz));t=math.radians(tilt);p=O_();p.name=nm;p.crease=1;p.rep=(1,1);p.off=(0,0)
    r=np.array([0,0,-1.]);u=np.array([-math.sin(t),math.cos(t),0]);c=np.array([cx,cz,-cy]);p.v=np.array([c-r*w/2-u*h/2,c+r*w/2-u*h/2,c+r*w/2+u*h/2,c-r*w/2+u*h/2]);a,b,d,e=uv
    p.surf=[(0,0,[(0,a,b),(1,d,b),(2,d,e),(3,a,e)])];o.mesh(n,mat,[p],xf)
quad('scr_pfdL','pfd',2.4215,-.327,.65,.168,.198,10);quad('scr_pfdR','pfd',2.4215,.350,.65,.168,.198,10);quad('scr_mfd','gps',2.4365,-.051,.572,.168,.198,10)
quad('scr_eng','eng',2.412,-.002,.75,.255,.105,10)
print({n['n']:sum(m['i'] for m in n['m'])//3 for n in o.nodes})
a,i=paint.jet()
o.save('jet.bin',{},dict(paint=tex(Image.fromarray(a),84,(2048,2048)),interior=tex(Image.fromarray(i),84,(1536,1536))))

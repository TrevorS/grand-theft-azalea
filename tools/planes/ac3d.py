import math,sys
import numpy as np
class O: pass
def load(fn):
    L=open(fn,encoding='latin1').read().split('\n');i=1;mats=[]
    def q(s):
        s=s.strip();return s[1:s.rindex('"')] if s.startswith('"') else s
    root=None
    def obj(i,par):
        o=O();o.type=L[i].split()[1];o.name='';o.tex=None;o.rep=(1,1);o.off=(0,0);o.rot=np.eye(3);o.loc=np.zeros(3);o.v=np.zeros((0,3));o.surf=[];o.kids=[];o.crease=45;i+=1
        while i<len(L):
            t=L[i].split(None,1);k=t[0] if t else ''
            if k=='name': o.name=q(t[1]);i+=1
            elif k=='data': n=int(t[1]);i+=1;c=0;
            elif k=='texture' : o.tex=q(t[1]).split('/')[-1];i+=1
            elif k=='texrep': o.rep=tuple(map(float,t[1].split()));i+=1
            elif k=='texoff': o.off=tuple(map(float,t[1].split()));i+=1
            elif k=='crease': o.crease=float(t[1]);i+=1
            elif k=='rot': o.rot=np.array(list(map(float,t[1].split()))).reshape(3,3);i+=1
            elif k=='loc': o.loc=np.array(list(map(float,t[1].split())));i+=1
            elif k=='numvert':
                n=int(t[1]);o.v=np.array([list(map(float,L[i+1+j].split()[:3])) for j in range(n)]).reshape(-1,3);i+=1+n
            elif k=='numsurf':
                n=int(t[1]);i+=1
                for _ in range(n):
                    fl=int(L[i].split()[1],16);i+=1;m=0
                    while not L[i].startswith('refs'):
                        if L[i].startswith('mat'): m=int(L[i].split()[1])
                        i+=1
                    r=int(L[i].split()[1]);i+=1;R=[]
                    for j in range(r):
                        a=L[i].split();R.append((int(a[0]),float(a[1]),float(a[2])));i+=1
                    o.surf.append((fl,m,R))
            elif k=='kids':
                n=int(t[1]);i+=1
                for _ in range(n): c,i=obj(i,o);o.kids.append(c)
                return o,i
            else: i+=1
        return o,i
    while i<len(L):
        if L[i].startswith('MATERIAL'):
            s=L[i];nm=s.split('"')[1];a=s.split('"')[2].split();d=dict(name=nm)
            k=0
            while k<len(a):
                if a[k] in('rgb','amb','emis','spec'): d[a[k]]=tuple(map(float,a[k+1:k+4]));k+=4
                else: d[a[k]]=float(a[k+1]);k+=2
            mats.append(d);i+=1
        elif L[i].startswith('OBJECT'): root,i=obj(i,None)
        else: i+=1
    return mats,root
def flat(o,M=np.eye(3),T=np.zeros(3),path=''):
    # AC3D writes rot as columns: v' = v*rot + loc
    R=o.rot@M;t=o.loc@M+T;out=[]
    if len(o.surf): 
        p=O();p.name=o.name;p.path=path;p.tex=o.tex;p.crease=o.crease;p.v=o.v@R+t;p.surf=o.surf;p.rep=o.rep;p.off=o.off;out.append(p)
    for k in o.kids: out+=flat(k,R,t,path+'/'+(o.name or o.type))
    return out
def tris(p):
    return sum(max(0,len(s[2])-2) for s in p.surf if s[0]&15==0)
if __name__=='__main__':
    m,r=load(sys.argv[1]);F=flat(r);print(len(F),'objects',sum(map(tris,F)),'tris');A=np.vstack([p.v for p in F]);print(A.min(0).round(2),A.max(0).round(2))
    if len(sys.argv)>2:
        for p in F: print(p.name[:26],p.tex,tris(p),p.v.min(0).round(2).tolist(),p.v.max(0).round(2).tolist())

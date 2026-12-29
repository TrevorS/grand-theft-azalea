import json,math,re,struct,sys,io,os
import numpy as np
from ac3d import load,flat,tris
def smooth(tri,cre):
    # tri: list of (3 pos,3 uv). normals per corner averaged with faces inside the crease angle
    P=np.array([t[0] for t in tri]);U=np.array([t[1] for t in tri])
    fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);ar=np.linalg.norm(fn,axis=1);ok=ar>1e-12;P,U,fn,ar=P[ok],U[ok],fn[ok],ar[ok];n=fn/ar[:,None]
    key={};K=np.round(P*20000).astype(np.int64)
    for f in range(len(P)):
        for c in range(3): key.setdefault(tuple(K[f,c]),[]).append(f)
    N=np.zeros_like(P);cc=math.cos(math.radians(cre))
    for f in range(len(P)):
        for c in range(3):
            L=np.array(key[tuple(K[f,c])]);m=n[L]@n[f]>=cc;s=(fn[L][m]).sum(0);l=np.linalg.norm(s);N[f,c]=s/l if l>1e-12 else n[f]
    return P,N,U
def tex(w,q=82,size=None,edit=None,alpha=False):
    from PIL import Image
    im=Image.open(w).convert('RGBA' if alpha else 'RGB') if isinstance(w,str) else w
    if size: im=im.resize(size,Image.LANCZOS)
    b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6);return b.getvalue()
class Out:
    def __init__(s,scale): s.scale=scale;s.nodes=[];s.bin=[];s.off=0
    def put(s,b):
        while s.off%4: s.bin.append(b'\0');s.off+=1
        o=s.off;s.bin.append(b);s.off+=len(b);return o
    def node(s,name,piv=(0,0,0),ax=None,parent=None): s.nodes.append(dict(n=name,p=[round(float(x),5) for x in piv],a=None if ax is None else [round(float(x),5) for x in ax],u=parent,m=[]));return s.nodes[-1]
    def mesh(s,node,mat,parts,xf,flip=False,crease=None,tag=None):
        T={}
        for p in parts:
            tr=T.setdefault(p.crease if crease is None else crease,[])
            for fl,m,R in p.surf:
                if fl&15: continue
                for j in range(1,len(R)-1):
                    q=[R[0],R[j],R[j+1]]
                    tr.append(([p.v[a[0]] for a in q],[(a[1]*p.rep[0]+p.off[0],a[2]*p.rep[1]+p.off[1]) for a in q]))
        PP,NN,UU=[],[],[]
        for c,tr in T.items():
            if not tr: continue
            P,N,U=smooth(tr,c);PP.append(P);NN.append(N);UU.append(U)
        if not PP: return
        P=xf(np.concatenate(PP).reshape(-1,3))-np.array(node['p']);N=xf(np.concatenate(NN).reshape(-1,3),1);U=np.concatenate(UU).reshape(-1,2)
        a=np.round(P*s.scale).astype(np.int16);b=np.round(np.clip(N,-1,1)*127).astype(np.int8);c=np.round(np.clip(U,-3.99,3.99)*8192).astype(np.int16)
        al=np.concatenate([a,b.astype(np.int16),c],1);u,ix=np.unique(al,axis=0,return_inverse=True);ix=ix.reshape(-1)
        # keep triangles in reading order so the card's cache works
        o0=s.put(u[:,:3].astype('<i2').tobytes()+b'') ;o1=s.put(np.concatenate([u[:,3:6],np.zeros((len(u),1))],1).astype('i1').tobytes());o2=s.put(u[:,6:8].astype('<i2').tobytes())
        big=len(u)>65535;o3=s.put(ix.astype('<u4' if big else '<u2').tobytes())
        node['m'].append(dict(t=mat,v=len(u),i=len(ix),o=[o0,o1,o2,o3],**({'b':1} if big else {})))
    def save(s,fn,mats,texs,extra={}):
        T={k:[s.put(b),len(b)] for k,b in texs.items()}
        h=json.dumps(dict(scale=s.scale,nodes=s.nodes,mats=mats,tex=T,**extra),separators=(',',':')).encode();h+=b' '*(-len(h)%4)
        open(fn,'wb').write(struct.pack('<4sI',b'FLY1',len(h))+h+b''.join(s.bin));print(fn,round(os.path.getsize(fn)/1e6,2),'MB',sum(m['i'] for n in s.nodes for m in n['m'])//3,'tris')

import subprocess,numpy as np,json,struct,glob
R=32000
def rd(f): 
    f=subprocess.run(['find','.','-name',f],capture_output=True,text=True).stdout.split()[0] if '/' not in f else f
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True).stdout,np.float32).copy()
def enc(x,k=64): return subprocess.run(['ffmpeg','-v','error','-f','f32le','-ac','1','-ar',str(R),'-i','-','-b:a',f'{k}k','-f','mp3','-'],input=x.astype(np.float32).tobytes(),capture_output=True).stdout
nrm=lambda x,l: x/np.sqrt((x**2).mean())*l
def loop(f,a,T,l=.16,xf=.35):
    x=rd(f);x=x-x.mean();n=int(T*R);m=int(xf*R);a=int(a*R);y=x[a:a+n+m].copy();assert len(y)==n+m,(f,len(x)/R)
    w=np.sin(np.linspace(0,np.pi/2,m));y[:m]=y[:m]*w+y[n:n+m]*np.cos(np.linspace(0,np.pi/2,m));y=nrm(y[:n],l);y=np.clip(y,-1,1)
    return np.concatenate([y,y[:int(.4*R)]]),T
def shot(f,a=0,T=None,l=.9,fade=.15):
    x=rd(f)[int(a*R):];x=x[:int(T*R)] if T else x;x=x/np.abs(x).max()*l;m=min(len(x),int(fade*R));x[-m:]*=np.linspace(1,0,m);return x,0
B='Citation-Bravo/Sound/'
C=dict(eng=loop('engine.wav',2,5),idle=loop('engine-idle.wav',2,5),start=shot('./c172p/Sounds/engine-start.wav'),crank=loop('engine-crank.wav',0,.3,.16,.06),cut=shot('engine-cut.wav'),
 whine=loop('jet-whine.wav',.5,3.2),fan=loop('xjet-whine.wav',0,.9,.16,.15),core=loop('xjet-drone.wav',1,5),blast=loop('jet-turbine.wav',0,1.7,.16,.3),
 wind=loop('cockpit-wind.wav',1,6),screech=shot('tires-screech-asphalt.wav',0,1.3),roll=loop('tires-rolling-asphalt.wav',1,4),stall=loop('stall2.wav',.4,1.8,.16,.2),flap=loop('flaps-motor.wav',1.5,2.5),gear=shot('333-gear.wav',0,4.5),crash=shot('./c172p/Sounds/crash.wav'))
H={};b=b''
for k,(x,T) in C.items(): e=enc(x,72 if k in('eng','idle','core') else 56);H[k]=[len(b),len(e),T];b+=e
h=json.dumps(H,separators=(',',':')).encode();h+=b' '*(-len(h)%4);open('snd.bin','wb').write(struct.pack('<4sI',b'SND1',len(h))+h+b);print(len(b)//1024,'KB',{k:v[1]//1024 for k,v in H.items()})
# what pitch does the engine sit at
for k in('eng','idle','whine','fan'):
    x=C[k][0][:R*(1 if k!='fan' else 0) or int(.8*R)];f=np.abs(np.fft.rfft(x*np.hanning(len(x))));q=np.fft.rfftfreq(len(x),1/R);t=np.argsort(f)[-6:][::-1];print(k,[round(float(q[i]),1) for i in t])

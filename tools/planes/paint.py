import numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
AZ=(214,36,118);PL=(52,16,60);PE=(255,170,110)
def rgb(f): return np.array(Image.open(f).convert('RGB'))
def wipe(a,boxes):
    m=np.zeros(a.shape[:2],np.uint8)
    for x0,y0,x1,y1 in boxes: m[y0:y1,x0:x1]=255
    b=cv2.resize(a,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);n=cv2.resize(m,(b.shape[1],b.shape[0]),interpolation=cv2.INTER_NEAREST)
    r=cv2.resize(cv2.inpaint(b,n,3,cv2.INPAINT_TELEA),(a.shape[1],a.shape[0]));o=a.copy();o[m>0]=r[m>0];return o
def swap(a,src,dst,tol=.5):
    # recolour paint by how much of the old colour each spot has over white
    f=a.astype(float)/255;s=np.array(src)/255.;d=np.array(dst)/255.;w=np.array([1,1,1.])
    v=s-w;k=((f-w)@v)/(v@v);res=np.abs(f-(w+k[...,None]*v)).max(-1);sat=f.max(-1)-f.min(-1)
    m=np.clip((sat-.08)/.12,0,1)*np.clip((.28-res)/.1,0,1)*(np.argmax(f,-1)==np.argmax(s))
    k=np.clip(k,0,1.15);out=w+k[...,None]*(d-w);return np.clip((f*(1-m[...,None])+out*m[...,None])*255,0,255).astype(np.uint8)
def text(a,s,cx,cy,h,col,font='overpass-italic.ttf',rot=0,flip=False,wt=800):
    F=ImageFont.truetype(font,h)
    try: F.set_variation_by_axes([wt])
    except Exception: pass
    b=F.getbbox(s);w,hh=b[2]-b[0]+8,b[3]-b[1]+8;l=Image.new('L',(w,hh),0);ImageDraw.Draw(l).text((4-b[0],4-b[1]),s,font=F,fill=255)
    if flip: l=l.transpose(Image.FLIP_LEFT_RIGHT)
    if rot: l=l.rotate(rot,expand=True)
    im=Image.fromarray(a);im.paste(col,(int(cx-l.width/2),int(cy-l.height/2)),l);return np.array(im)
REG='N0GTA'
def hawk(dark=AZ,mid=PE):
    a=rgb('c172p/Models/fuselage.png');a=wipe(a,[(1322,284,1580,384),(300,1388,566,1490)])
    a=swap(a,(0,30,98),dark);a=text(a,REG,1450,330,92,PL);a=text(a,REG,430,1438,92,PL)
    t=rgb('c172p/Models/tail.png');t=wipe(t,[(1115,76,1190,150),(945,275,1092,318),(206,916,276,988),(312,1108,446,1152)])
    t=swap(t,(0,30,98),dark);t=text(t,'Azalea',1080,196,60,dark,'shrikhand.ttf');t=text(t,'Azalea',300,1030,60,dark,'shrikhand.ttf')
    w=rgb('c172p/Models/wing.png');w=wipe(w,[(160,130,290,515),(160,1512,290,1905)]);w=swap(w,(0,30,98),dark)
    w=text(w,REG,226,322,130,PL,rot=-90);w=text(w,REG,226,1708,130,PL,rot=-90)
    p=rgb('c172p/Models/panel.png');p=wipe(p,[(150,1040,238,1090)]);p=text(p,REG,194,1066,26,(235,220,170))
    q=rgb('c172p/Models/interior.png').astype(float)
    # oxblood to a deep plum leather
    m=np.clip((q[...,0]-q[...,1]-18)/20,0,1)[...,None];l=q.max(-1,keepdims=True);q=(q*(1-m)+l*np.array([.74,.30,.62])*m).clip(0,255).astype(np.uint8)
    return dict(fuselage=a,tail=t,wing=w,panel=p,interior=q)
def jet():
    a=rgb('Citation-Bravo/Models/Paint2.png');a=swap(a,(0,28,80),AZ);a=swap(a,(222,160,10),PE)
    i=rgb('Citation-Bravo/Models/interior.png');i=cv2.circle(i.copy(),(900,892),84,(0,0,0),-1);i=text(i,'Azalea',900,892,42,(255,140,192),'shrikhand.ttf')
    return a,i
if __name__=='__main__':
    h=hawk();a,i=jet();c=Image.new('RGB',(1800,1200))
    for k,x in enumerate([h['fuselage'],h['tail'],h['wing'],h['interior'],a,i]): c.paste(Image.fromarray(x).resize((600,600)),((k%3)*600,(k//3)*600))
    c.save('t2.jpg')

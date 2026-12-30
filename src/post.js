// The camera: temporal accumulation, lit air, contact shading, bloom, flare, auto exposure, motion blur, grading.
import * as THREE from 'three';
import { RTU, LIBA, CLOUD } from './rt.js';
import { GLOW } from './glow.js';
const IGN = `float ig(vec2 p,float f){return fract(52.9829189*fract(dot(p+5.588238*f,vec2(.06711056,.00583715))));}`;
export function post(R, lite, U) {
  const H = THREE.HalfFloatType,
    L = THREE.LinearFilter,
    rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: H, minFilter: L, magFilter: L, depthBuffer: false, ...o }),
    D = new THREE.DepthTexture(4, 4);
  D.type = THREE.UnsignedIntType;
  const main = rt({ depthBuffer: true, samples: lite ? 2 : 4, depthTexture: D }),
    aos = [0, 1].map(
      () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: L, magFilter: L }),
    ),
    vol = rt(),
    vol2 = rt(),
    dof = rt(),
    cmp = rt(),
    his = [rt(), rt()],
    expo = [0, 1].map(() => {
      const t = rt({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      t.setSize(1, 1);
      return t;
    }),
    cldT = rt(),
    LV = lite ? 5 : 6,
    dn = Array.from({ length: LV }, () => rt()),
    up = Array.from({ length: LV - 1 }, () => rt());
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    sc = new THREE.Scene(),
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const q = new THREE.Mesh(g);
  q.frustumCulled = false;
  sc.add(q);
  const mk = (u, f, sh = {}) =>
    new THREE.ShaderMaterial({
      uniforms: { ...Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), ...sh },
      vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 v;\n' + f,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  const V2 = () => new THREE.Vector2(),
    M4 = () => new THREE.Matrix4();
  const M = {
    ao: mk(
      {
        d: null,
        p: null,
        ip: null,
        px: V2(),
        fr: 0,
        sv: new THREE.Vector3(),
        cs: 0,
        sm: null,
        vM: M4(),
        h: null,
        iv: M4(),
        pv: M4(),
        on: 0,
      },
      `#include <packing>\n${IGN}uniform sampler2D d,sm,h;uniform mat4 p,ip,vM,iv,pv;uniform float on;uniform vec3 sv;uniform float cs;uniform vec2 px;uniform float fr;vec3 vp(vec2 u){u=(floor(u/px+.25)+.5)*px;vec4 q=ip*vec4(u*2.-1.,texture2D(d,u).r*2.-1.,1.);return q.xyz/q.w;}void main(){float z=texture2D(d,(floor(v/px+.25)+.5)*px).r;if(z>=.99999){gl_FragColor=vec4(1.,1.,9e3,1.);return;}vec3 P=vp(v);if(-P.z>130.){gl_FragColor=vec4(1.,1.,9e3,1.);return;}vec3 r1=vp(v+vec2(px.x,0.))-P,r2=P-vp(v-vec2(px.x,0.)),u1=vp(v+vec2(0.,px.y))-P,u2=P-vp(v-vec2(0.,px.y));vec3 N=normalize(cross(abs(r1.z)<abs(r2.z)?r1:r2,abs(u1.z)<abs(u2.z)?u1:u2));float a=ig(gl_FragCoord.xy,fr)*6.283,R=mix(.5,2.4,smoothstep(3.,60.,-P.z)),s=0.;float sr=min(.1,R*p[1][1]*.5/-P.z),j=ig(gl_FragCoord.yx+9.,fr);for(int i=0;i<10;i++){float t=(float(i)+j)/10.;float b=a+float(i)*2.4;vec3 Q=vp(v+vec2(cos(b)*px.x/px.y,sin(b))*sr*t*t)-P;float l=length(Q);s+=max(0.,dot(N,Q)/(l+.001)-.07)*smoothstep(R*1.6,R*.2,l);}float o=clamp(1.-s/10.*2.2,0.,1.);float g=1.;
      // short shadows the big shadow map is too coarse for: march toward the sun through the depth picture
      float nl=dot(N,sv);if(cs>.02&&nl>.02&&-P.z<60.){vec4 c=vM*vec4(P+N*.06,1.);float lit=1.;if(min(min(c.x,c.y),min(1.-c.x,1.-c.y))>0.)lit=step(c.z-.0009,unpackRGBAToDepth(textureLod(sm,c.xy,0.)));if(lit>.5){float len=mix(.28,1.5,smoothstep(2.,50.,-P.z)),jj=ig(gl_FragCoord.xy+3.,fr),hit=0.,bias=.004+.0022*-P.z;for(int i=0;i<12;i++){float t=(float(i)+jj+.25)/12.;t*=t;vec3 R1=P+N*bias*1.5+sv*len*t;vec4 q=p*vec4(R1,1.);vec2 u=q.xy/q.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float e=vp(u).z-R1.z;if(e>bias&&e<bias+.1+len*.22){hit=1.-t*.55;break;}}g=1.-hit*cs*smoothstep(.02,.2,nl)*smoothstep(60.,42.,-P.z);}}
      // carry on from the last few frames wherever the same surface was in view, so the noise settles
      vec2 a2=vec2(mix(o,1.,smoothstep(70.,130.,-P.z)),g);vec4 w0=iv*vec4(v*2.-1.,z*2.-1.,1.),r0=pv*(w0/w0.w);vec2 uu=r0.xy/r0.w*.5+.5;if(on>.5&&min(uu.x,uu.y)>0.&&max(uu.x,uu.y)<1.){vec4 e=texture2D(h,uu);a2=mix(a2,e.rg,.88*step(abs(e.b-r0.w),r0.w*.04+.06));}
      gl_FragColor=vec4(a2,-P.z,1.);}`,
    ),
    // clouds with an inside. The same field the sky is painted from, brought down to where a light plane flies, and
    // marched from wherever you are. Under the heavy ones it rains
    cld: mk(
      {
        d: null,
        iv: M4(),
        eye: new THREE.Vector3(),
        fr: 0,
        px: V2(),
        fade: 1,
        shw: 0,
        near: 0,
        ...{ tN: null, uCT: 0, uCov: 0.6, uAmbT: null, uAmbB: null, uHor: null },
      },
      `precision highp sampler3D;\n${CLOUD}\n${IGN}uniform sampler2D d;uniform mat4 iv;uniform vec3 eye,uAmbT,uAmbB,uHor,uSunD,uSunI;uniform vec2 px;uniform float fr,fade,shw,near;
      const float B0=620.,B1=1900.;
      float sh(vec2 x){return max(smoothstep(.6,1.,shw),smoothstep(3500.,6500.,length(x+vec2(12300.,2600.))))*smoothstep(.62-shw*.26,.8-shw*.26,textureLod(tN,vec3((x+vec2(uCT*9.,uCT*3.))/21000.,.15),0.).r);}
      // a shower has a proper cloud standing on it: taller, wider and dark underneath
      float dn(vec3 p,bool hi){float e=cden(vec3(p.x,1050.+(p.y-B0)*1.17,p.z),hi);if(shw>.01){float s=sh(p.xz);if(s>.02){float h=(p.y-B0)/1700.;vec3 q=p+vec3(uCT*9.,0.,uCT*3.);vec4 n=textureLod(tN,q/2300.,0.);float k=clamp((n.r*.8+n.g*.5)*smoothstep(0.,.05,h)*(1.-smoothstep(.3+.35*s,.5+.5*s,h))*1.7-(1.-s)*.8-.32,0.,1.);if(hi&&k>0.){vec4 f=textureLod(tN,q/480.,0.);k=clamp(k-(1.-(f.g*.6+f.b*.4))*.4*(1.-k),0.,1.);}e=max(e,k);}}return e;}
      float rn(vec3 p){vec3 q=p+vec3(uCT*9.,0.,uCT*3.);q.x+=(B0-p.y)*.35;float s=sh(p.xz+vec2((B0-p.y)*.35,0.));if(s<=0.)return 0.;float k=textureLod(tN,vec3(q.xz/420.,.5+p.y/9000.),0.).g;return s*(.35+.9*k*k)*smoothstep(-20.,200.,p.y)*smoothstep(B0+240.,B0,p.y);}
      float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(12.566*k*sqrt(k));}
      void main(){float z=max(max(texture2D(d,v+px*vec2(-.5)).r,texture2D(d,v+px*vec2(.5)).r),max(texture2D(d,v+px*vec2(.5,-.5)).r,texture2D(d,v+px*vec2(-.5,.5)).r));vec4 q=iv*vec4(v*2.-1.,z*2.-1.,1.);vec3 P=q.xyz/q.w,r=P-eye;float D=z>=.99999?1e6:length(r);vec4 q1=iv*vec4(v*2.-1.,1.,1.);r=normalize(q1.xyz/q1.w-eye);
      // the world curves away, so far clouds sink toward the horizon
      float jj=ig(gl_FragCoord.xy,fr),T=1.,dd=0.,wt=0.;vec3 c=vec3(0.);float co=dot(r,uSunD),ph=mix(hg(co,.72),hg(co,-.2),.35)*3.2+.09;
      float top=B1+(shw>.01?560.:260.),ta=0.,tb=26000.;if(eye.y>top){if(r.y>-.002){gl_FragColor=vec4(0.,0.,0.,1.);return;}ta=(top-eye.y)/r.y;}else if(r.y>.0005)tb=min(tb,(top-eye.y)/r.y);
      if(shw<.01){if(eye.y<B0&&r.y<.004){gl_FragColor=vec4(0.,0.,0.,1.);return;}if(eye.y<B0)ta=max(ta,(B0-eye.y)/max(r.y,.004));if(eye.y>B0&&r.y<-.0005)tb=min(tb,(B0-eye.y)/r.y);}
      tb=min(tb,D);if(ta>=tb){gl_FragColor=vec4(0.,0.,0.,1.);return;}
      float len=tb-ta,st;for(int i=0;i<STEPS;i++){float a=(float(i)+jj)/float(STEPS),t=ta+len*pow(a,1.7);st=len*1.7*pow(max(a,.006),.7)/float(STEPS);vec3 p=eye+r*t;p.y+=t*t*8e-8;float e=0.,s=0.,rr=0.;if(p.y>B0-1.)e=dn(p,t<9000.);if(shw>.01&&p.y<B0+240.)rr=rn(p);
        if(e>.004||rr>.004){vec3 S=vec3(0.);float y=clamp((p.y-B0)/1200.,0.,1.);if(e>.004){float h=70.;vec3 u=p;for(int k=0;k<LS;k++){u+=uSunD*h;s+=dn(u,false)*h;h*=2.;}float be=exp(-s*.0105)*.72+exp(-s*.0026)*.28,pw=1.-.55*exp(-e*5.);S=(uSunI*be*pw*ph+mix(uAmbB,uAmbT,smoothstep(0.,.8,y))*(.55+.45*y))*e;}
          S+=(mix(uAmbB,uHor,.3)*.2+uSunI*ph*.03)*rr*.18;float ex=e*.0135+rr*.0021,x=exp(-ex*st);vec3 C=S/max(e+rr*.18,.001);c+=T*(1.-x)*C;dd+=T*(1.-x)*t;wt+=T*(1.-x);T*=x;if(T<.02){T=0.;break;}}}
      float fa=wt>0.?1.-exp(-(dd/wt)*.00006):0.;c=mix(c,uHor*(1.-T),fa*.8);float k=fade;gl_FragColor=vec4(c*k,mix(1.,T,k));}`
        .replace(/STEPS/g, lite ? '34' : '56')
        .replace(/LS;/g, lite ? '3;' : '4;'),
      { uSunD: RTU.uSunD, uSunI: RTU.uSunI },
    ),
    // laid over the picture before the frames are blended. Your own wings are nearer than any cloud, unless you are in it
    cbl: mk(
      { t: null, d: null, px: V2(), n: 0.1, f: 1000, inn: 0, col: new THREE.Vector3() },
      `uniform sampler2D t,d;uniform vec2 px;uniform float n,f,inn;uniform vec3 col;void main(){float z=texture2D(d,v).r,l=n*f/(f-z*(f-n));vec4 c=texture2D(t,v+px*vec2(-.35,.35))+texture2D(t,v+px*vec2(.35))+texture2D(t,v+px*vec2(-.35))+texture2D(t,v+px*vec2(.35,-.35));c*=.25;float k=smoothstep(26.,140.,l);float x=exp(-inn*l*.0135);vec4 e=vec4(col*(1.-x),x);gl_FragColor=mix(e,c,k);}`,
    ),
    // air you can see: marched through the sun's shadow map, street lamps and headlights
    vol: mk(
      { d: null, iv: M4(), sm: null, sM: M4(), den: 0.01, night: 0, fg: new THREE.Color(), eye: new THREE.Vector3(), storm: 0 },
      `#include <packing>\nuniform vec3 uHead[2],uHeadD;uniform float uHeadOn,uTime;${LIBA}\n${GLOW}\nuniform sampler2D d,sm;uniform mat4 iv,sM;uniform float den,night,storm;uniform vec3 eye;float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(k*sqrt(k));}float nn(vec3 p){vec3 q=sin(p*.31+vec3(uTime*.13,0.,uTime*.09))+sin(p.zxy*.73-uTime*.11)*.5;return .75+.17*(q.x+q.y+q.z);}
      void main(){float z=texture2D(d,v).r;vec4 q=iv*vec4(v*2.-1.,z*2.-1.,1.);vec3 P=q.xyz/q.w,r=P-eye;float L=length(r);r/=L;float far=min(L,uQ>1.5?150.:110.);int N=uQ>1.5?30:16;float j=ign(gl_FragCoord.xy),T=1.;vec3 s=vec3(0.);float ph=hg(dot(r,uSunD),.68)*.62+.38,t0=0.;for(int i=0;i<30;i++){if(i>=N)break;float a=(float(i)+1.)/float(N),t1=far*a*a*.85+far*a*.15,dt=t1-t0,t=t0+dt*j;t0=t1;vec3 p=eye+r*t;float gh=rtH(p.xz),y=max(0.,p.y-gh);float de=den*exp(-y*.055)*nn(p);
      vec4 c=sM*vec4(p,1.);c.xyz/=c.w;float sh;vec4 F=textureLod(tSunF,rtUv(p.xz),0.);if(min(min(c.x,c.y),min(1.-c.x,1.-c.y))>0.&&c.z<1.)sh=step(c.z-.0006,unpackRGBAToDepth(textureLod(sm,c.xy,0.)))*F.b;else sh=smoothstep(-.4,.6,y-F.r)*F.g*F.b;
      vec3 l=uSunI*.09*sh*ph+giR(vec3(p.x,y,p.z),vec3(0.))*.5;
      if(night>.01){for(int k=0;k<2;k++){vec4 lp=lampAt(p,k);vec3 e=lp.xyz-p;float d2=dot(e,e);if(d2<700.)l+=mix(vec3(1.,.58,.25)*62.,vec3(1.,.7,.4)*200.,lp.w)*night*.055/(d2+1.1)*(1.-d2/700.);}}
      if(uHeadOn>.01){for(int k=0;k<2;k++){vec3 e=p-uHead[k];float ln=length(e),cc=dot(e/ln,uHeadD);l+=vec3(1.,.93,.82)*smoothstep(.93,.995,cc)*7.*uHeadOn/(ln*ln*.12+6.)*smoothstep(70.,30.,ln);}}
      if(uRC.w>0.){vec2 rd;l+=rcA(p.xz,rd).rgb*.85*exp(-max(0.,p.y-uRG-2.5)*.3);}
      float x=exp(-de*dt);s+=T*(1.-x)*l;T*=x;}gl_FragColor=vec4(s,T);}`,
      { ...RTU, uHead: U.uHead, uHeadD: U.uHeadD, uHeadOn: U.uHeadOn, uTime: U.uTime },
    ),
    vb: mk(
      { t: null, d: null, px: V2(), n: 0.1, f: 1000 },
      `uniform sampler2D t,d;uniform vec2 px;uniform float n,f;float ld(float z){return n*f/(f-z*(f-n));}void main(){float c=ld(texture2D(d,v).r),w=0.;vec4 s=vec4(0.);for(int i=-2;i<3;i++)for(int j=-2;j<3;j++){vec2 u=v+vec2(float(i),float(j))*px;float k=exp(-abs(ld(texture2D(d,u).r)-c)/(c*.05+.1))+1e-4;s+=texture2D(t,u)*k;w+=k;}gl_FragColor=s/w;}`,
    ),
    cmp: mk(
      { t: null, o: null, w: null, d: null, px: V2(), n: 0.1, f: 1000, ik: 0 },
      `uniform sampler2D t,o,w,d;uniform vec2 px;uniform float n,f,ik;float ld(float z){return n*f/(f-z*(f-n));}void main(){vec4 k=texture2D(t,v);if(!(k.r+k.g+k.b<1e5))k.rgb=vec3(0.);
      #ifdef FX
      float c=ld(texture2D(d,v).r),W=0.;vec2 a2=vec2(0.);vec4 s=vec4(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 u=v+vec2(float(i),float(j))*px*2.;float e=exp(-abs(ld(texture2D(d,u).r)-c)/(c*.04+.05))+1e-4;a2+=texture2D(o,u).rg*e;s+=texture2D(w,u)*e;W+=e;}a2/=W;s/=W;float a=a2.x;k.rgb*=mix(vec3(.36,.41,.5),vec3(1.),a2.y);vec3 al=clamp(k.rgb*.5,0.,.8);vec3 mb=max(vec3(a),((a*(2.04*al-.332)-(4.795*al-.642))*a+(2.755*al+.69))*a);k.rgb*=mix(vec3(1.),mb,.78);k.rgb=k.rgb*s.a+s.rgb;
      #endif
      // ink lines for the poster look, drawn here so they get smoothed with everything else
      if(ik>.5){vec2 e=px*1.35;float g=1./ld(texture2D(d,v).r),r=abs(1./ld(texture2D(d,v+vec2(e.x,0.)).r)+1./ld(texture2D(d,v-vec2(e.x,0.)).r)-2.*g)+abs(1./ld(texture2D(d,v+vec2(0.,e.y)).r)+1./ld(texture2D(d,v-vec2(0.,e.y)).r)-2.*g);k.rgb*=mix(vec3(1.),vec3(.1,.05,.12),smoothstep(.05,.16,r/g));}
      gl_FragColor=vec4(min(k.rgb,vec3(60.)),k.a);}`,
    ),
    // The picture is built up over many slightly shifted frames, at the screen's full size whatever size the scene is
    // drawn at. What holds still settles completely. What moves takes whichever memory fits it: the world's, or the
    // screen's, for things the camera follows.
    taa: mk(
      { t: null, h: null, d: null, iv: M4(), pv: M4(), px: V2(), jit: V2(), op: V2(), n: 0.1, f: 1000, on: 0 },
      `uniform sampler2D t,h,d;uniform mat4 iv,pv;uniform vec2 px,op,jit;uniform float n,f,on;float ld(float z){return n*f/(f-z*(f-n));}// how far off a spot is, 0 to 1, with none for the sky. It is averaged over frames like the colour, so the haze that
      // the last pass lays over distance doesn't blink along every leaf
      float far(float z){float l=ld(z);return z>=.99999?0.:(1.-exp(-max(l-30.,0.)*.0011))*(1.-smoothstep(5e3,9e3,l));}
      vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 it(vec3 c){return c/max(1e-4,1.-max(c.r,max(c.g,c.b)));}vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 rg(vec3 c){float a=c.x-c.z;return vec3(a+c.y,c.x+c.z,a-c.y);}
      vec3 cr(vec2 u){vec2 S=1./op,p=u*S,c=floor(p-.5)+.5,e=p-c;vec2 w0=e*(-.5+e*(1.-.5*e)),w1=1.+e*e*(-2.5+1.5*e),w2=e*(.5+e*(2.-1.5*e)),w3=e*e*(-.5+.5*e),wb=w1+w2;vec2 a=(c-1.)*op,b=(c+w2/wb)*op,g=(c+2.)*op;vec3 s=texture2D(h,vec2(b.x,a.y)).rgb*wb.x*w0.y+texture2D(h,vec2(a.x,b.y)).rgb*w0.x*wb.y+texture2D(h,b).rgb*wb.x*wb.y+texture2D(h,vec2(g.x,b.y)).rgb*w3.x*wb.y+texture2D(h,vec2(b.x,g.y)).rgb*wb.x*w3.y;float w=wb.x*w0.y+w0.x*wb.y+wb.x*wb.y+w3.x*wb.y+wb.x*w3.y;return max(s/w,0.);}
      float clip(inout vec3 c,vec3 m,vec3 e){vec3 r=c-m,a=abs(r/e);float k=max(a.x,max(a.y,a.z));if(k>1.)c=m+r/k;return k;}
      void main(){vec2 S=1./px,q=(v-jit)*S,ic=floor(q)+.5,sc=px/op;vec3 c=vec3(0.),m=vec3(0.),m2=vec3(0.),mn=vec3(1e9),mx=vec3(-1e9);float W=0.,wb=0.,zb=1.,dy=1.,hz=0.;vec2 zu=ic*px;
      for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 g=ic+vec2(float(i),float(j)),u=g*px,o=(g-q)*sc;vec4 e=texture2D(t,u);vec3 k=yc(tm(e.rgb));float w=exp(-2.*dot(o,o));c+=k*w;W+=w;wb=max(wb,w);m+=k;m2+=k*k;mn=min(mn,k);mx=max(mx,k);dy=min(dy,e.a);float z=texture2D(d,u).r;hz+=w*far(z);if(z<zb){zb=z;zu=u;}}
      c/=W;hz/=W;m/=9.;m2=sqrt(max(m2/9.-m*m,0.));zu+=jit;vec4 w=iv*vec4(zu*2.-1.,zb*2.-1.,1.),r=pv*(w/w.w);vec2 u=v+(r.xy/r.w*.5+.5)-zu;
      float vp=length((u-v)/op),rest=1.-smoothstep(.02,1.6,vp),dyn=step(dy,.5),al=.07*(.3+1.1*wb);
      float gm=mix(1.25,2.1,rest);vec3 A=m-m2*gm,B=m+m2*gm,lo=mix(max(mn,A),A,rest),hi=mix(min(mx,B),B,rest),e=max(hi-m,m-lo)+1e-3;
      vec3 hh=yc(tm(cr(u)));float k=clip(hh,m,e);
      if(dyn>.5){vec3 h2=yc(tm(texture2D(h,v).rgb));float k2=clip(h2,m,e);if(k2<k){hh=h2;k=k2;}al=mix(al*1.5,.36,smoothstep(.85,2.4,k));}else al=min(1.,al*(1.+.8*clamp(vp*.05,0.,1.)));
      if(on<.5||u.x<0.||u.x>1.||u.y<0.||u.y>1.)al=1.;
      vec3 o=it(clamp(rg(mix(hh,c,al)),0.,.9995));if(!(o.r+o.g+o.b<1e5))o=vec3(0.);gl_FragColor=vec4(o,mix(al<1.?texture2D(h,u).a:hz,hz,al));}`,
    ),
    expo: mk(
      { t: null, p: null, k: 1, on: 0 },
      `uniform sampler2D t,p;uniform float k,on;void main(){float s=0.,w=0.;for(int i=0;i<12;i++)for(int j=0;j<8;j++){vec2 u=(vec2(float(i),float(j))+.5)/vec2(12.,8.);vec2 c=u-vec2(.5,.45);float e=exp(-dot(c,c)*4.);vec3 q=min(texture2D(t,u).rgb,vec3(6.));s+=e*log(max(dot(q,vec3(.3,.59,.11)),.0015));w+=e;}float l=s/w;float o=texture2D(p,vec2(.5)).r;gl_FragColor=vec4(on<.5?l:mix(o,l,k),0.,0.,1.);}`,
    ),
    pre: mk(
      { t: null, px: V2(), k: 1 },
      `uniform sampler2D t;uniform vec2 px;uniform float k;vec3 s(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(30.));float l=dot(c,vec3(.3,.59,.11))*k;return c*(.035+.965*smoothstep(.9,3.2,l))/(1.+l*.12);}void main(){gl_FragColor=vec4((s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.25,log2(dot(min((texture2D(t,v).rgb+texture2D(t,v+px).rgb+texture2D(t,v-px).rgb)*.3333,vec3(30.)),vec3(.25,.6,.15))+.002));}`,
    ),
    dn: mk(
      { t: null, px: V2() },
      `uniform sampler2D t;uniform vec2 px;vec3 s(float x,float y){return texture2D(t,v+vec2(x,y)*px).rgb;}void main(){gl_FragColor=vec4(s(0.,0.)*.2+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.13+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.07,(texture2D(t,v+vec2(-1.)*px).a+texture2D(t,v+vec2(1.,-1.)*px).a+texture2D(t,v+vec2(-1.,1.)*px).a+texture2D(t,v+px).a)*.25);}`,
    ),
    up: mk(
      { t: null, b: null, px: V2(), k: 0.85 },
      `uniform sampler2D t,b;uniform vec2 px;uniform float k;vec3 s(float x,float y){return texture2D(t,v+vec2(x,y)*px).rgb;}void main(){gl_FragColor=vec4(texture2D(b,v).rgb+k*(s(0.,0.)*.25+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.0625),mix(texture2D(b,v).a,texture2D(t,v).a,.72));}`,
    ),
    dof: mk(
      { t: null, d: null, px: V2(), ap: 1, n: 0.1, f: 1000 },
      `uniform sampler2D t,d;uniform vec2 px;uniform float ap,n,f;float Z(vec2 u){float z=texture2D(d,u).r;return z>=.99999?5000.:n*f/(f-z*(f-n));}float cc(float z,float g){return clamp((z-g)/z*ap/(.35+g*.055),-1.,1.);}void main(){float g=1e4;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)g=min(g,Z(vec2(.5)+vec2(float(i),float(j))*.018));g=min(g,400.);vec4 c=texture2D(t,v);float R=.018,z0=Z(v),k0=cc(z0,g);vec3 s=c.rgb;float W=1.;for(int i=0;i<56;i++){float r=sqrt((float(i)+.5)/56.),a=float(i)*2.39996;vec2 o=vec2(cos(a)*px.x/px.y,sin(a))*r*R;vec4 q=texture2D(t,v+o);float zq=Z(v+o),k=cc(zq,g);k=zq>z0+.1?min(abs(k),abs(k0)):abs(k);float w=smoothstep(r-.12,r+.04,k)*step(.04,k);float l=dot(q.rgb,vec3(.3,.6,.1));w*=1.+min(l,8.)*.5;s+=q.rgb*w;W+=w;}gl_FragColor=vec4(s/W,c.a);}`,
    ),
    fin: mk(
      {
        t: null,
        m: null,
        d: null,
        b: null,
        bw: null,
        e: null,
        px: V2(),
        iv: M4(),
        pv: M4(),
        ex: 1,
        bl: 0.3,
        mb: 0,
        tm: 0,
        ng: 0,
        po: 0,
        wm: 0,
        lk: 0,
        hzk: 1,
        sun: new THREE.Vector4(),
        as: 1.7,
      },
      `${IGN}uniform sampler2D t,m,d,b,bw,e;uniform mat4 iv,pv;uniform vec2 px;uniform vec4 sun;uniform float ex,bl,mb,tm,ng,wm,as,po,lk,hzk;
      vec3 aces(vec3 x){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
      vec3 S(vec2 u){return texture2D(t,u).rgb;}
      // brush: each spot takes the calmest of the four corners it touches. Bark, leaves and brick settle into clean shapes and edges stay sharp
      vec3 br(vec2 u,vec2 p){float W=0.;vec3 o=vec3(0.);for(int i=0;i<4;i++){vec2 g=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.)*p;vec3 a=S(u),b1=S(u+vec2(g.x,0.)*1.5),c1=S(u+vec2(0.,g.y)*1.5),d1=S(u+g*1.5),m1=(a+b1+c1+d1)*.25;vec4 l=vec4(dot(a,vec3(.3,.6,.1)),dot(b1,vec3(.3,.6,.1)),dot(c1,vec3(.3,.6,.1)),dot(d1,vec3(.3,.6,.1)));l=l/(1.+l);float av=dot(l,vec4(.25)),va=dot((l-av)*(l-av),vec4(1.))/(av*av+.0004);float w=1./((va+.0012)*(va+.0012));o+=m1*w;W+=w;}return o/W;}
      void main(){vec2 c=v-.5;vec3 k=S(v);float far=texture2D(t,v).a;vec3 n1=S(v+vec2(px.x,0.)),n2=S(v-vec2(px.x,0.)),n3=S(v+vec2(0.,px.y)),n4=S(v-vec2(0.,px.y));{vec3 mi=min(k,min(min(n1,n2),min(n3,n4))),ma=max(k,max(max(n1,n2),max(n3,n4)));if(lk>.5){vec3 h=br(v,px*(lk>1.5?1.7:1.));k=mix(k,h,lk>1.5?1.:.62);k=clamp(k+(k*4.-n1-n2-n3-n4)*.13,mi*.8,ma*1.1);}else k=clamp(k+(k*4.-n1-n2-n3-n4)*.2,mi,ma);}
      if(mb>.01&&texture2D(m,v).a>.5){float z=texture2D(d,v).r;vec4 w=iv*vec4(v*2.-1.,z*2.-1.,1.);vec4 q=pv*(w/w.w);vec2 ve=(v-(q.xy/q.w*.5+.5))*mb;float l=length(ve);ve*=min(1.,.026/max(l,1e-5));if(length(ve/px)>1.2){float j=ig(gl_FragCoord.xy,0.),W=1.;vec3 s=k;for(int i=0;i<9;i++){vec2 u=v+ve*((float(i)+j)/9.-.5);float a=step(.5,texture2D(m,u).a);s+=min(S(u),vec3(20.))*a;W+=a;}k=s/W;}}
      vec3 g=texture2D(b,v).rgb,wd=texture2D(bw,v).rgb;k=mix(k,g,min(.2,bl*.16))+g*bl*.42+wd*vec3(.05,.012,.003)*(1.+wm);if(lk>.5)k+=g*bl*.2+wd*vec3(.045,.02,.016);
      if(sun.z>.01){vec2 s=sun.xy-.5;vec3 f=vec3(0.);for(int i=0;i<5;i++){float a=float(i);vec2 p=c+s*(a==0.?.42:a==1.?.75:a==2.?1.25:a==3.?-.38:1.7);p.x*=as;float r=a==0.?.045:a==1.?.02:a==2.?.09:a==3.?.03:.14,l=length(p);f+=(smoothstep(r,r*.82,l)*.35+smoothstep(r*.16,0.,abs(l-r*.93))*.25)*mix(vec3(1.,.55,.25),vec3(.3,.7,1.),fract(a*.37+.1))*(a==4.?.3:1.);}vec2 h=v-sun.xy;f+=vec3(1.,.6,.32)*exp(-abs(h.y)*170.)*exp(-abs(h.x)*3.6)*1.1;k+=f*sun.z*.055;}
      float av=exp(texture2D(e,vec2(.5)).r)*ex;k*=ex*mix(1.,clamp(pow(.21/max(av,.004),.62),.72,mix(1.75,1.12,wm)),mix(1.,.45,ng));
      if(lk>.5){// open the shade and hold the sky, judged against what is around each spot
      float la=exp2(texture2D(b,v).a)*ex,tg=max(av,.02)*mix(1.25,1.,ng);k*=clamp(pow(tg/max(la,.01),.34),.7,2.1)*1.16;
      // distance goes pale and warm toward the sun, cool away from it
      float hz=far*(1.-ng*.7);vec3 hc=mix(vec3(.62,.74,.86),vec3(1.,.68,.5),clamp(wm*.8+.15,0.,1.))*max(av,.05)*2.1;k=mix(k,hc,hz*.42*hzk);}
      float l=dot(k,vec3(.25,.6,.15));k=mix(vec3(l),k,1.13+.13*wm);k*=mix(vec3(1.012,1.,.985),vec3(1.075,.995,.94),wm);k=aces(k*1.62);
      float y=dot(k,vec3(.25,.6,.15));k+=mix(vec3(.007,.003,.010),vec3(.012,.005,.018),wm)*(1.-smoothstep(0.,.42,y))*(1.-ng*.45);k=mix(k,k*k*(3.-2.*k),.22);k*=1.-.22*smoothstep(.3,.95,length(c*vec2(1.,.92)));k=pow(max(k,0.),vec3(1./2.2));
      if(lk>.5){float y1=dot(k,vec3(.3,.59,.11)),mx=max(k.r,max(k.g,k.b)),mn=min(k.r,min(k.g,k.b)),sa=(mx-mn)/(mx+.02);
      // a little more colour where there is little, none where there is plenty
      float sk=smoothstep(.0,.12,k.r-k.g)*smoothstep(.0,.08,k.g-k.b);k=mix(vec3(y1),k,1.+(.34-.36*sk)*(1.-sa*(1.-sk)));
      // teal in the shade, peach in the light, skin and sunset left alone
      vec3 sh=mix(vec3(-.008,.011,.02),vec3(.004,.004,.024),wm),hi=mix(vec3(.026,.012,-.022),vec3(.04,.006,-.03),wm);k+=sh*(1.-smoothstep(.2,.6,y1))*smoothstep(.02,.2,y1)*(1.-ng*.5)+hi*smoothstep(.4,.9,y1);
      // contrast with a soft foot and shoulder
      vec3 z=clamp(k,0.,1.);k=mix(z,z*z*(3.-2.*z),.3);k*=1.04;
      if(lk>1.5){// ink and flat colour, like the art on a loading screen
      float g1=abs(dot(n1-n2,vec3(.3,.6,.1)))+abs(dot(n3-n4,vec3(.3,.6,.1)));g1/=l/ex+.08;
      float ink=.55*smoothstep(.5,1.3,g1)*smoothstep(.094,0.,far);
      float yy=dot(k,vec3(.3,.59,.11)),st=6.,qy=(floor(yy*st)+smoothstep(.32,.68,fract(yy*st)))/st;k*=mix(1.,qy/max(yy,.01),.75);k=mix(vec3(dot(k,vec3(.3,.59,.11))),k,1.22);k=mix(k,vec3(.10,.035,.12),clamp(ink,0.,1.)*.8);}}
      if(po>0.){k=pow(k,vec3(1.-.14*po));vec3 G=mix(mix(vec3(1.,.63,.4),vec3(1.,.4,.55),smoothstep(.12,.6,v.y)),vec3(.5,.34,.78),smoothstep(.55,1.05,v.y));k=mix(k,k*(.62+G*1.05)+G*.085,po);}k+=(ig(gl_FragCoord.xy,3.)-.5)*(.006+.004*ng);gl_FragColor=vec4(k,1.);}`,
    ),
  };
  let W = 0,
    Hh = 0,
    WO = 0,
    HO = 0,
    rs = 1,
    aoF = 1,
    ao = aos[0],
    hi = 0,
    ei = 0,
    n = 0,
    fresh = 1,
    ql = 1;
  const go = (m, t) => {
      q.material = m;
      R.setRenderTarget(t);
      R.render(sc, cam);
    },
    PV = M4(),
    VP = M4(),
    IV = M4(),
    JV = M4(),
    sv = new THREE.Vector3(),
    hal = (i, b) => {
      let f = 1,
        r = 0;
      while (i > 0) {
        f /= b;
        r += f * (i % b);
        i = Math.floor(i / b);
      }
      return r;
    };
  const inner = () => {
    const w = Math.max(8, Math.round(WO * rs)),
      h = Math.max(8, Math.round(HO * rs));
    if (w === W && h === Hh) return;
    W = w;
    Hh = h;
    main.setSize(w, h);
    cmp.setSize(w, h);
    aos.forEach((t) => t.setSize(w >> 1, h >> 1));
    aoF = 1;
    vol.setSize(w >> 1, h >> 1);
    vol2.setSize(w >> 1, h >> 1);
    cldT.setSize(Math.ceil(w / (lite ? 3 : 2.5)), Math.ceil(h / (lite ? 3 : 2.5)));
  };
  for (const k of ['cmp']) M[k].defines = { FX: 1 };
  Object.assign(M.cbl, {
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.SrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  return {
    main,
    his,
    vol,
    expo,
    get ao() {
      return ao;
    },
    cut() {
      fresh = 1;
      RTU.uPrevOn.value = 0;
    },
    q(v) {
      const was = ql;
      ql = v;
      RTU.uQ.value = v;
      const s = v > 1 ? 4 : 2;
      if (main.samples !== s) {
        main.samples = s;
        main.dispose();
      }
      if (v > 0 !== was > 0 || !M.cmp.set) {
        M.cmp.set = 1;
        M.cmp.defines = v > 0 ? { FX: 1 } : {};
        M.cmp.needsUpdate = true;
      }
    },
    size(w, h) {
      if (w === WO && h === HO) return;
      WO = w;
      HO = h;
      for (const t of his) t.setSize(w, h);
      dn.forEach((d, i) => d.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      up.forEach((d, i) => d.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      fresh = 1;
      RTU.uPrevOn.value = 0;
      inner();
    },
    // draw the scene smaller or larger inside the same picture. Nothing already on screen is thrown away
    scale(s) {
      rs = s;
      if (WO) inner();
    },
    render(scene, c, o) {
      const ac = R.autoClear,
        P = c.projectionMatrix,
        I = c.projectionMatrixInverse;
      n++;
      VP.multiplyMatrices(P, c.matrixWorldInverse);
      const keep = P.clone(),
        kI = I.clone(),
        hn = rs > 0.95 ? 16 : 32,
        jx = (hal((n % hn) + 1, 2) - 0.5) / W,
        jy = (hal((n % hn) + 1, 3) - 0.5) / Hh;
      P.elements[8] += jx * 2;
      P.elements[9] += jy * 2;
      I.copy(P).invert();
      JV.multiplyMatrices(c.matrixWorld, I);
      R.setScissorTest(false);
      R.setRenderTarget(main);
      R.clear();
      R.render(scene, c);
      R.autoClear = false;
      const px = [1 / W, 1 / Hh],
        op = [1 / WO, 1 / HO],
        N = c.near,
        F = c.far;
      let u;
      if (ql > 0) {
        u = M.ao.uniforms;
        u.d.value = D;
        u.p.value = P;
        u.ip.value = I;
        u.px.value.set(...px);
        u.h.value = ao.texture;
        u.iv.value = JV;
        u.pv.value = PV;
        u.on.value = fresh || aoF ? 0 : 1;
        aoF = 0;
        ao = ao === aos[0] ? aos[1] : aos[0];
        u.fr.value = n % 32;
        const sm = o.light.shadow.map?.texture;
        u.cs.value = (sm && o.contact) || 0;
        u.sm.value = sm;
        u.sv.value.copy(o.sun).transformDirection(c.matrixWorldInverse);
        u.vM.value.multiplyMatrices(o.light.shadow.matrix, c.matrixWorld);
        go(M.ao, ao);
        u = M.vol.uniforms;
        u.d.value = D;
        u.iv.value = JV;
        u.sm.value = o.light.shadow.map?.texture;
        u.sM.value = o.light.shadow.matrix;
        u.den.value = o.air;
        u.night.value = o.night;
        u.eye.value.copy(c.position);
        go(M.vol, vol);
        u = M.vb.uniforms;
        u.t.value = vol.texture;
        u.d.value = D;
        u.px.value.set(2 / W, 2 / Hh);
        u.n.value = N;
        u.f.value = F;
        go(M.vb, vol2);
      }
      P.copy(keep);
      I.copy(kI);
      u = M.cmp.uniforms;
      u.ik.value = o.look > 1.5 ? 1 : 0;
      u.t.value = main.texture;
      u.o.value = ao.texture;
      u.w.value = vol2.texture;
      u.d.value = D;
      u.px.value.set(...px);
      u.n.value = N;
      u.f.value = F;
      go(M.cmp, cmp);
      const H1 = his[hi],
        H0 = his[1 - hi];
      IV.multiplyMatrices(c.matrixWorld, kI);
      if (o.cloud?.fade > 0.01) {
        u = M.cld.uniforms;
        const q2 = o.cloud;
        for (const k of ['tN', 'uCT', 'uCov', 'uAmbT', 'uAmbB', 'uHor']) u[k].value = q2.cu[k].value;
        u.d.value = D;
        u.iv.value = IV;
        u.eye.value.copy(c.position);
        u.fr.value = n % 32;
        u.px.value.set(...px);
        u.fade.value = q2.fade;
        u.shw.value = q2.rain;
        go(M.cld, cldT);
        u = M.cbl.uniforms;
        u.t.value = cldT.texture;
        u.d.value = D;
        u.px.value.set(1 / cldT.width, 1 / cldT.height);
        u.n.value = N;
        u.f.value = F;
        u.inn.value = q2.here * q2.fade;
        u.col.value
          .copy(q2.cu.uAmbT.value)
          .lerp(q2.cu.uAmbB.value, 0.4)
          .multiplyScalar(0.8)
          .addScaledVector(RTU.uSunI.value, 0.05);
        go(M.cbl, cmp);
      }
      u = M.taa.uniforms;
      u.t.value = cmp.texture;
      u.h.value = H0.texture;
      u.d.value = D;
      u.iv.value = IV;
      u.pv.value = PV;
      u.px.value.set(...px);
      u.op.value.set(...op);
      u.jit.value.set(jx, jy);
      u.n.value = N;
      u.f.value = F;
      u.on.value = fresh ? 0 : 1;
      go(M.taa, H1);
      hi = 1 - hi;
      u = M.expo.uniforms;
      u.t.value = H1.texture;
      u.p.value = expo[ei].texture;
      u.k.value = 1 - Math.exp(-o.dt * 1.7);
      u.on.value = fresh ? 0 : 1;
      go(M.expo, expo[1 - ei]);
      ei = 1 - ei;
      M.pre.uniforms.t.value = H1.texture;
      M.pre.uniforms.px.value.set(...op);
      M.pre.uniforms.k.value = o.ex;
      go(M.pre, dn[0]);
      for (let i = 1; i < LV; i++) {
        M.dn.uniforms.t.value = dn[i - 1].texture;
        M.dn.uniforms.px.value.set(1 / dn[i - 1].width, 1 / dn[i - 1].height);
        go(M.dn, dn[i]);
      }
      let last = dn[LV - 1];
      for (let i = LV - 2; i >= 0; i--) {
        M.up.uniforms.t.value = last.texture;
        M.up.uniforms.b.value = dn[i].texture;
        M.up.uniforms.px.value.set(1 / last.width, 1 / last.height);
        go(M.up, up[i]);
        last = up[i];
      }
      if (o.dof) {
        if (dof.width !== WO || dof.height !== HO) dof.setSize(WO, HO);
        u = M.dof.uniforms;
        u.t.value = H1.texture;
        u.d.value = D;
        u.n.value = N;
        u.f.value = F;
        u.px.value.set(...op);
        u.ap.value = o.dof;
        go(M.dof, dof);
      }
      u = M.fin.uniforms;
      sv.copy(o.sun).multiplyScalar(1000).add(c.position).applyMatrix4(VP);
      const fr = c.getWorldDirection(new THREE.Vector3()).dot(o.sun);
      u.sun.value.set(
        sv.x * 0.5 + 0.5,
        sv.y * 0.5 + 0.5,
        fr > 0.3 && Math.abs(sv.x) < 1.1 && Math.abs(sv.y) < 1.1 ? o.flare : 0,
        0,
      );
      u.t.value = o.dof ? dof.texture : H1.texture;
      u.m.value = main.texture;
      u.d.value = D;
      u.b.value = last.texture;
      u.bw.value = up[Math.min(3, LV - 2)].texture;
      u.e.value = expo[ei].texture;
      u.px.value.set(...op);
      u.iv.value = IV;
      u.pv.value = PV;
      u.as.value = W / Hh;
      u.ex.value = o.ex;
      u.bl.value = o.bloom;
      u.mb.value = fresh ? 0 : o.blur;
      u.tm.value = o.t % 10;
      u.ng.value = o.night;
      u.po.value = o.poster || 0;
      u.wm.value = o.warm;
      u.lk.value = o.look || 0;
      u.hzk.value = o.hz ?? 1;
      go(M.fin, null);
      PV.copy(VP);
      RTU.uPVP.value.copy(VP);
      RTU.tPrev.value = H1.texture;
      RTU.uPrevOn.value = 1;
      fresh = 0;
      R.autoClear = ac;
    },
  };
}

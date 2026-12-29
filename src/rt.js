// Light that travels. The city is stored as a distance field, so rays can be traced through all of it:
// bounce light in a grid of probes, reflections of things off screen, shadows past the shadow map, clouds.
import * as THREE from 'three';
const u = (v) => ({ value: v }),
  V3 = (...a) => new THREE.Vector3(...a);
export const RTU = {
  tW: u(null),
  tWC: u(null),
  tSunF: u(null),
  tLP: u(null),
  tG0: u(null),
  tG1: u(null),
  tSkyE: u(null),
  tPrev: u(null),
  tLP2: u(null),
  tRC: u(null),
  uRC: u(new THREE.Vector4(0, 0, 192, 0)),
  uRG: u(0),
  uLW: u(V3(1e6, 0, 1024)),
  uPVP: u(new THREE.Matrix4()),
  uPrevOn: u(0),
  uSunD: u(V3(0, 1, 0)),
  uSunI: u(V3()),
  uQ: u(2),
  uFr: u(0),
};
export const LIBA = `
uniform highp sampler2D tSunF,tG0,tG1,tSkyE,tPrev,tLP,tRC;uniform vec4 uRC;uniform float uRG;uniform vec3 uLW;uniform mat4 uPVP;uniform float uPrevOn,uQ,uFr;uniform vec3 uSunD,uSunI;
vec3 rtP=vec3(0.);
float ign(vec2 p){return fract(52.9829189*fract(dot(p+5.588238*uFr,vec2(.06711056,.00583715))));}
float rth(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 rtUv(vec2 q){return vec2((q.x+350.)/700.,(780.-q.y)/2048.);}
vec3 rtSky(vec3 d,float l){return textureLod(tSkyE,vec2(atan(d.z,d.x)*.1591549+.5,.5+asin(clamp(d.y,-1.,1.))*.3183099),l).rgb;}
vec4 rtProbe(sampler2D t,vec2 q,float a){return textureLod(t,vec2(q.x/176.,(q.y+a*513.)/3078.),0.);}
float rtH(vec2 q){return textureLod(tSunF,rtUv(q),0.).a;}
vec3 giR(vec3 p,vec3 n){p+=n*1.5;vec2 q=clamp(vec2((p.x+350.)*.25,(780.-p.z)*.25),vec2(0.),vec2(174.99,511.99))+.5;float k=clamp(log(max(p.y+.2,1.2)/1.2)*1.5208,0.,4.999),a=floor(k),f=k-a;vec4 g=mix(rtProbe(tG0,q,a),rtProbe(tG0,q,a+1.),f);vec3 d=mix(rtProbe(tG1,q,a).xyz,rtProbe(tG1,q,a+1.).xyz,f);float w=max(g.a,.004);return g.rgb/w*max(.06,1.+2.*dot(d/w,n));}
float rtOut(vec2 q){
#ifdef RT_OPEN
return 1.;
#endif
vec2 e=max(vec2(-350.,-1268.)-q,q-vec2(350.,780.));return smoothstep(-6.,14.,max(e.x,e.y));}
vec3 giO(vec3 n){vec3 s=rtSky(normalize(vec3(n.x,max(n.y,0.)*.8+.55,n.z)),6.);vec3 g=vec3(.16,.16,.12)*(uSunI*.3183*max(uSunD.y,0.)+rtSky(vec3(0.,1.,0.),6.)*.8);s=mix(vec3(dot(s,vec3(.3,.59,.11))),s,.42)*vec3(1.05,1.,.94);return mix(g*1.25,s,.5+.5*n.y)*.92;}
vec3 gi(vec3 p,vec3 n){float o=rtOut(p.xz);if(o>.999)return giO(n);vec3 q=p;q.y-=rtH(p.xz);vec3 g=giR(q,n);return o>0.?mix(g,giO(n),o):g;}
float rtSunR(vec3 p){vec4 s=textureLod(tSunF,rtUv(p.xz),0.);return mix(smoothstep(-.4,.6,p.y-s.r)*mix(s.g,1.,smoothstep(7.,14.,p.y)),1.,rtOut(p.xz))*s.b;}
vec4 lampAt(vec3 w,int k){if(w.z>780.){vec2 l=(w.xz-uLW.xy)/uLW.z;if(k>0||min(l.x,l.y)<0.||max(l.x,l.y)>=1.)return vec4(1e5);ivec2 li=ivec2(l*256.);int lk=li.y*256+li.x;vec4 t=texelFetch(tRC,ivec2(lk&511,256+(lk>>9)),0);t.xz+=uLW.xy+(vec2(li)+.5)*uLW.z/256.;return vec4(t.xyz,step(.7,t.w));}vec2 q=clamp(rtUv(w.xz),vec2(0.),vec2(.9999))*vec2(350.,1024.);ivec2 c=ivec2(q);vec4 t=texelFetch(tLP,c,0);vec2 o=k==0?t.xy:t.zw;float b=step(50.,o.x);o.x-=100.*b;return vec4(float(c.x)*2.-349.+o.x,rtH(w.xz)+mix(3.62,8.,b),779.-float(c.y)*2.+o.y,b);}
`;
export const LIBB = `
uniform highp sampler2D tW;uniform sampler2D tWC;
#define rtSun rtSunR
#define gi giR
#ifdef RT_LAMP
uniform sampler2D tLamp,tGround;uniform float uNight,uWet;
#endif
vec3 rtGround(vec3 p){vec3 a=vec3(.12,.14,.07);
#ifdef RT_LAMP
vec3 s=textureLod(tGround,rtUv(p.xz),1.).bgr;a=mix(a,vec3(.29,.27,.24),step(.5,s.r));a=mix(a,vec3(.25,.12,.085),step(.5,s.g));a=mix(a,vec3(.1),step(.5,s.b));
#endif
vec3 e=uSunI*.3183*max(uSunD.y,0.)*rtSun(p)+gi(p,vec3(0.,1.,0.));
#ifdef RT_LAMP
e+=textureLod(tLamp,rtUv(p.xz),1.).rgb*uNight*5.;
#endif
return a*e;}
vec3 rtWall(vec3 p,vec2 n,ivec2 c){vec3 a=texelFetch(tWC,c,0).rgb;a*=a;vec3 N=vec3(n.x,0.,n.y);float x=dot(p.xz,vec2(n.y,-n.x));vec2 q=vec2(x/2.7,p.y/3.5),f=fract(q),id=floor(q);float w=step(.3,f.x)*step(f.x,.7)*step(.25,f.y)*step(f.y,.78);vec3 e=uSunI*.3183*max(dot(N,uSunD),0.)*rtSun(p+N*.9)+gi(p,N);vec3 o=mix(a,vec3(.05),w)*e;
#ifdef RT_LAMP
o+=vec3(1.,.62,.28)*w*step(1.-uNight*.6,rth(id+vec2(c)*.01))*1.1;o+=a*textureLod(tLamp,rtUv(p.xz+n*1.5),1.).rgb*uNight*3.*exp(-max(0.,p.y-3.)*.2);
#endif
return o;}
// march the field: walls, ground and tree crowns, then sky
vec3 rtTraceR(vec3 o,vec3 d,int N,float far,float lod){float t=.2,tr=1.,hl=max(length(d.xz),.12);vec3 acc=vec3(0.);
for(int i=0;i<N;i++){vec3 p=o+d*t;if(t>far||p.y>64.||abs(p.x)>348.||p.z>778.||p.z<-1266.)break;if(d.y<0.&&p.y<.3){vec3 g=o+d*max(.01,(.25-o.y)/d.y);return acc+tr*rtGround(g);}
vec2 uv=rtUv(p.xz);vec4 w=textureLod(tW,uv,0.);float st=w.r;
if(st<.12){vec2 g=vec2(textureLod(tW,uv+vec2(1./700.,0.),0.).r-textureLod(tW,uv-vec2(1./700.,0.),0.).r,textureLod(tW,uv-vec2(0.,1./2048.),0.).r-textureLod(tW,uv+vec2(0.,1./2048.),0.).r);g=abs(g.x)>abs(g.y)?vec2(sign(g.x),0.):vec2(0.,sign(g.y)+step(abs(g.y),0.));ivec2 c=ivec2(rtUv(p.xz-g*max(.8,.8-0.*st))*vec2(700.,2048.));float rf=texelFetch(tW,c,0).g;if(p.y<rf)return acc+tr*rtWall(p,g,c);st=1.1;}
float s=st/hl;if(w.b>1.&&p.y<w.b+1.&&p.y>w.a-1.){s=min(s,2.4);if(p.y<w.b&&p.y>w.a){float a=1.-exp(-s*.42);vec3 L=vec3(.07,.084,.045)*(uSunI*.3183*1.3*textureLod(tSunF,uv,0.).b*step(textureLod(tSunF,uv,0.).r,p.y)*smoothstep(w.a,w.b,p.y)+gi(p,vec3(0.,1.,0.))*1.2);acc+=tr*a*L*1.7;tr*=1.-a;if(tr<.04)return acc;}}
if(d.y<0.)s=min(s,max((p.y-.2)/-d.y,.05)+.02);t+=max(s,.35);}
return acc+tr*rtSky(d,lod);}
#undef gi
#undef rtSun
vec3 rtTrace(vec3 o,vec3 d,int N,float far,float lod){o.y-=rtH(o.xz);return rtTraceR(o,d,N,far,lod);}
vec4 rtSSR(vec3 o,vec3 d,float j){if(uPrevOn<.5)return vec4(0.);float t=.22,pt=0.;for(int i=0;i<15;i++){vec3 p=o+d*t;vec4 c=uPVP*vec4(p,1.);if(c.w<.15)break;vec2 q=c.xy/c.w*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)break;float z=textureLod(tPrev,q,0.).a,e=c.w-z;if(e>.02&&e<.3+t*.3){float a=pt,b=t;for(int k=0;k<4;k++){float m=(a+b)*.5;vec4 h=uPVP*vec4(o+d*m,1.);vec2 r=h.xy/h.w*.5+.5;if(h.w>textureLod(tPrev,r,0.).a){b=m;q=r;}else a=m;}vec2 ed=smoothstep(vec2(0.),vec2(.08),q)*smoothstep(vec2(0.),vec2(.08),1.-q);return vec4(min(textureLod(tPrev,q,0.).rgb,vec3(12.)),ed.x*ed.y);}pt=t;t=t*1.34+.06+j*.05*t;}return vec4(0.);}
vec3 rtRefl(vec3 o,vec3 d,float ro,vec2 fc){float j=ign(fc);
#ifdef RT_OPEN
d=normalize(vec3(d.x,max(abs(d.y),.05),d.z));o.y+=.12;
#endif
if(ro>.06){float a=j*6.2832,r=sqrt(ign(fc.yx+17.))*ro*ro*1.1;vec3 T=normalize(cross(d,vec3(.31,.9,.29))),B=cross(d,T);d=normalize(d+(T*cos(a)+B*sin(a))*r);}
#ifdef RT_NOSSR
vec4 s=vec4(0.);
#else
vec4 s=uQ>.5?rtSSR(o,d,j):vec4(0.);
#endif
if(s.a>.985)return s.rgb;vec3 c=uQ>.5?rtTrace(o,d,uQ>1.5?30:15,uQ>1.5?120.:60.,ro*5.):mix(rtSky(d,ro*5.),gi(o,d),.4);return mix(c,s.rgb,s.a);}
`;
export const LIB = LIBA + LIBB;
// ---- the field itself
export function worldField(D, T, extra, ok = () => 1) {
  const W = 700,
    H = 2048,
    n = W * H,
    sd = new Float32Array(n).fill(30),
    rf = new Float32Array(n),
    ct = new Float32Array(n),
    cb = new Float32Array(n).fill(40),
    wc = new Uint8Array(n * 4).fill(150),
    hx = (h) => {
      const v = parseInt(h.slice(1), 16);
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    };
  const rect = (x0, z0, x1, z1, top, col) => {
    const M = 24,
      a = Math.max(0, Math.floor(x0 + 350 - M)),
      b = Math.min(W - 1, Math.ceil(x1 + 350 + M)),
      c = Math.max(0, Math.floor(780 - z1 - M)),
      d = Math.min(H - 1, Math.ceil(780 - z0 + M)),
      cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2,
      hx2 = (x1 - x0) / 2,
      hz = (z1 - z0) / 2;
    for (let j = c; j <= d; j++)
      for (let i = a; i <= b; i++) {
        const x = i + 0.5 - 350,
          z = 780 - j - 0.5,
          qx = Math.abs(x - cx) - hx2,
          qz = Math.abs(z - cz) - hz,
          s = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0),
          k = j * W + i;
        if (s < sd[k]) {
          sd[k] = s;
        }
        if (s < 0.75) {
          if (top > rf[k]) {
            rf[k] = top;
            wc[k * 4] = col[0];
            wc[k * 4 + 1] = col[1];
            wc[k * 4 + 2] = col[2];
          }
        }
      }
  };
  for (const b of D.b) {
    if (!ok(b.i)) continue;
    const c = hx(b.c);
    for (const r of b.r) rect(r[0], -r[3], r[2], -r[1], r[4] + (b.rise || 0) * 0.4, c);
  }
  for (const e of extra) rect(...e);
  for (const t of T.trees) {
    if (t[3] === 2 || t[6] < 4) continue;
    const R = Math.max(1.6, t[7]) * 1.05,
      h = t[6],
      y = 0,
      a = Math.max(0, Math.floor(t[0] + 350 - R)),
      b = Math.min(W - 1, Math.ceil(t[0] + 350 + R)),
      c = Math.max(0, Math.floor(780 + t[1] - R)),
      d = Math.min(H - 1, Math.ceil(780 + t[1] + R));
    for (let j = c; j <= d; j++)
      for (let i = a; i <= b; i++) {
        const q = Math.hypot(i + 0.5 - 350 - t[0], j + 0.5 - 780 - t[1]) / R;
        if (q > 1) continue;
        const k = j * W + i,
          tp = y + h * (0.55 + 0.45 * Math.sqrt(1 - q * q)),
          bs = y + h * (t[3] === 0 ? 0.42 : 0.34) - q * h * 0.08;
        if (tp > ct[k]) ct[k] = tp;
        if (bs < cb[k]) cb[k] = bs;
      }
  }
  const f = new Uint16Array(n * 4),
    h = THREE.DataUtils.toHalfFloat;
  for (let k = 0; k < n; k++) {
    f[k * 4] = h(sd[k]);
    f[k * 4 + 1] = h(rf[k]);
    f[k * 4 + 2] = h(ct[k]);
    f[k * 4 + 3] = h(ct[k] ? cb[k] : 40);
  }
  const t = new THREE.DataTexture(f, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  const c = new THREE.DataTexture(wc, W, H, THREE.RGBAFormat);
  c.needsUpdate = true;
  RTU.tW.value?.dispose();
  RTU.tWC.value?.dispose();
  RTU.tW.value = t;
  RTU.tWC.value = c;
}
// ---- tiling 3D noise for the clouds
let N3D = null;
// the same noise the picture uses, so the game can ask whether a place is inside a cloud
export const noiseAt = (x, y, z, h = 0) => {
  if (!N3D) return 0;
  const N = 64,
    w = (v) => ((v % 1) + 1) % 1,
    X = w(x) * N - 0.5 + N,
    Y = w(y) * N - 0.5 + N,
    Z = w(z) * N - 0.5 + N,
    i = X | 0,
    j = Y | 0,
    k = Z | 0,
    g = (a, b, c) => N3D[(((c % N) * N + (b % N)) * N + (a % N)) * 4 + h] / 255,
    l = (a, b, t) => a + (b - a) * t,
    p = (c) => l(l(g(i, j, c), g(i + 1, j, c), X - i), l(g(i, j + 1, c), g(i + 1, j + 1, c), X - i), Y - j);
  return l(p(k), p(k + 1), Z - k);
};
function noise3() {
  const N = 64,
    d = new Uint8Array(N * N * N * 4);
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const wor = (f) => {
    const P = new Float32Array(f * f * f * 3).map(r),
      o = new Float32Array(N * N * N),
      c = N / f;
    for (let z = 0; z < N; z++)
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const X = x / c,
            Y = y / c,
            Z = z / c,
            i = X | 0,
            j = Y | 0,
            k = Z | 0;
          let m = 9;
          for (let a = -1; a < 2; a++)
            for (let b = -1; b < 2; b++)
              for (let e = -1; e < 2; e++) {
                const I = (i + a + f) % f,
                  J = (j + b + f) % f,
                  K = (k + e + f) % f,
                  q = (K * f * f + J * f + I) * 3,
                  dx = i + a + P[q] - X,
                  dy = j + b + P[q + 1] - Y,
                  dz = k + e + P[q + 2] - Z,
                  l = dx * dx + dy * dy + dz * dz;
                if (l < m) m = l;
              }
          o[(z * N + y) * N + x] = 1 - Math.min(1, Math.sqrt(m));
        }
    return o;
  };
  const val = (f) => {
    const P = new Float32Array(f * f * f).map(r),
      o = new Float32Array(N * N * N),
      c = N / f,
      q = (t) => t * t * (3 - 2 * t),
      g = (i, j, k) => P[(k % f) * f * f + (j % f) * f + (i % f)];
    for (let z = 0; z < N; z++)
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const X = x / c,
            Y = y / c,
            Z = z / c,
            i = X | 0,
            j = Y | 0,
            k = Z | 0,
            a = q(X - i),
            b = q(Y - j),
            e = q(Z - k),
            L = (p, r2, t) => p + (r2 - p) * t;
          o[(z * N + y) * N + x] = L(
            L(L(g(i, j, k), g(i + 1, j, k), a), L(g(i, j + 1, k), g(i + 1, j + 1, k), a), b),
            L(L(g(i, j, k + 1), g(i + 1, j, k + 1), a), L(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), a), b),
            e,
          );
        }
    return o;
  };
  const a = wor(4),
    b = wor(8),
    c = wor(16),
    v = [val(4), val(8), val(16), val(32)];
  for (let i = 0; i < N * N * N; i++) {
    const p = v[0][i] * 0.5 + v[1][i] * 0.26 + v[2][i] * 0.15 + v[3][i] * 0.09,
      w = a[i] * 0.62 + b[i] * 0.26 + c[i] * 0.12,
      pw = Math.min(1, Math.max(0, (p - (1 - w) * 0.55) / (1 - (1 - w) * 0.55)));
    d[i * 4] = pw * 255;
    d[i * 4 + 1] = a[i] * 255;
    d[i * 4 + 2] = b[i] * 255;
    d[i * 4 + 3] = c[i] * 255;
  }
  N3D = d;
  const t = new THREE.Data3DTexture(d, N, N, N);
  t.format = THREE.RGBAFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
export const CLOUD = `uniform highp sampler3D tN;uniform float uCT,uCov;
float cden(vec3 p,bool hi){float h=clamp((p.y-1050.)/1500.,0.,1.);vec3 q=p+vec3(uCT*9.,0.,uCT*3.);float wx=textureLod(tN,vec3(q.xz/15000.,.31),0.).r*.6+textureLod(tN,vec3(q.xz/5200.,.72),0.).r*.55;float cv=smoothstep(1.-uCov,1.35-uCov,wx);if(cv<.01)return 0.;float g=smoothstep(0.,.09,h)*smoothstep(.25+.75*cv,.12+.3*cv,h);vec4 n=textureLod(tN,q/2600.,0.);float b=n.r*.75+n.g*.35;float d=clamp((b*g-(1.-cv)*.52-.2)*2.6,0.,1.);if(hi&&d>0.){vec4 e=textureLod(tN,q/520.+vec3(0.,-uCT*.004,0.),0.);d=clamp(d-(1.-(e.g*.6+e.b*.4))*.34*(1.-d),0.,1.);}return d;}`;
// The hurricane, as a shape in the air. It turns around its own centre: an eye open to the sky, a wall around it that
// leans back as it climbs, and long arms of cloud winding out for miles. Scaled down so the eye is about a mile across.
const HUR = `uniform vec4 uHur;uniform vec3 uCamP;uniform float uHk;
float hden(vec3 p,bool hi){vec2 q=p.xz-uHur.xy;float r=length(q)+1.,h=p.y;if(h>9400.||h<0.)return 0.;float th=atan(q.y,q.x)-uHur.z,lr=log(r/900.),cs=cos(uHur.z),sn=sin(uHur.z);vec2 q2=vec2(q.x*cs+q.y*sn,-q.x*sn+q.y*cs);
vec4 n=textureLod(tN,vec3(lr*.8+h*.00005,h/3100.+th*.09,th*.1591549*4.),0.);float ri=980.+h*.46+n.g*420.;float inn=smoothstep(ri-90.,ri+200.,r);if(inn<=0.)return 0.;
float top=mix(9200.,5200.,smoothstep(.7,2.6,lr)),bs=mix(-420.,620.,smoothstep(.8,1.7,lr))+n.b*160.;float g=smoothstep(bs,bs+320.,h)*smoothstep(top,top*.7,h);if(g<=0.)return 0.;
float arm=.5+.5*cos(2.*th-lr*4.6),wall=(1.-smoothstep(.7,1.5,lr-h*.00009)),cv=max(wall,smoothstep(.18,.8,arm)*.92);
float d=clamp((n.r*.85+n.b*.35)*g*inn*1.25-(1.-cv)*.62-.2,0.,1.);if(hi&&d>0.){vec4 e=textureLod(tN,vec3(q2/1500.,h/780.+uCT*.0006),0.),f=textureLod(tN,vec3(q2/430.,h/300.-uCT*.003),0.);d=clamp(d-(1.-(e.g*.55+e.b*.25+f.g*.2))*.62*(1.-d*.6),0.,1.);}return min(1.,d*2.4);}`;
export function rays(R, skySrc, tex) {
  // everything that updates light, a slice per frame
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    sc = new THREE.Scene(),
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const q = new THREE.Mesh(g);
  q.frustumCulled = false;
  sc.add(q);
  const H = THREE.HalfFloatType,
    L = THREE.LinearFilter,
    rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: H, minFilter: L, magFilter: L, depthBuffer: false, ...o });
  const mk = (un, f, o = {}) =>
      new THREE.ShaderMaterial({
        uniforms: un,
        glslVersion: THREE.GLSL3,
        vertexShader: 'out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: 'precision highp float;precision highp int;in vec2 v;layout(location=0) out vec4 o0;' + f,
        depthTest: false,
        depthWrite: false,
        ...o,
      }),
    go = (m, t) => {
      q.material = m;
      R.setRenderTarget(t);
      R.render(sc, cam);
    };
  const N3 = noise3(),
    cu = {
      tN: u(N3),
      uCT: u(0),
      uCov: u(0.5),
      uStorm: u(0),
      uLow: u(0),
      uDay: u(1),
      uAmbT: u(V3()),
      uAmbB: u(V3()),
      uHor: u(V3()),
      uFlash: u(0),
      uHur: u(new THREE.Vector4(1e5, 0, 0, 0)),
      uHk: u(0),
      uCamP: u(V3()),
    },
    sunF = rt(700, 2048),
    gi = [0, 1].map(() => rt(176, 3078, { count: 2 })),
    cW = rt(1024, 384, { wrapS: THREE.RepeatWrapping }),
    cD = rt(1024, 384, { wrapS: THREE.RepeatWrapping }),
    eq = rt(512, 256, { wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  for (const t of gi)
    for (const x of t.textures) {
      x.minFilter = x.magFilter = L;
      x.type = H;
    }
  const M = {
    sun: mk(
      { ...RTU, ...cu, ...tex, tSunF: u(null) },
      `${LIB}\n${CLOUD}\nuniform highp sampler2D tH;void main(){vec2 x=vec2(v.x*700.-350.,780.-v.y*2048.);vec3 L=uSunD;float hl=max(length(L.xz),.02);vec2 d=L.xz/hl;float ta=max(L.y,.03)/hl,t=.0,h=-1.;for(int i=0;i<44;i++){vec2 p=x+d*t;if(t>150.||h>60.)break;vec2 k=rtUv(p);vec4 w=textureLod(tW,k,0.);if(w.r<.35){h=max(h,texelFetch(tW,ivec2(k*vec2(700.,2048.)),0).g-t*ta);t+=1.;}else t+=max(w.r,.7);}
    float len=0.,mt=min(60.,24./ta),s=mt/16.;for(int i=0;i<16;i++){float a=(float(i)+.5)*s;vec4 w=textureLod(tW,rtUv(x+d*a),0.);float y=1.+a*ta;len+=step(w.a,y)*step(y,w.b)*s*sqrt(1.+ta*ta);}
    float c=0.;if(L.y>.02){vec3 p0=vec3(x.x,0.,x.y);for(int i=0;i<7;i++){float y=1150.+float(i)*200.;c+=cden(p0+L*(y/max(L.y,.09)),false);}}
    o0=vec4(h,exp(-len*.3),exp(-c*1.5),textureLod(tH,vec2(((x.x+350.)*.25+.5)/176.,((780.-x.y)*.25+.5)/513.),0.).r);}`,
    ),
    gi: mk(
      { ...RTU, ...tex, uRays: u(40) },
      `layout(location=1) out vec4 o1;\n#define RT_LAMP\n${LIB}\nuniform int uRays;void main(){vec2 f=gl_FragCoord.xy;float a=floor(f.y/513.);vec2 c=vec2(f.x,f.y-a*513.);vec3 p=vec3((c.x-.5)*4.-350.,1.2*pow(1.93,a),780.-(c.y-.5)*4.);vec2 uv=rtUv(clamp(p.xz,vec2(-349.,-1267.),vec2(349.,779.)));vec4 w=textureLod(tW,uv,0.);if(w.r<.1&&p.y<texelFetch(tW,ivec2(uv*vec2(700.,2048.)),0).g+.4){o0=vec4(0.);o1=vec4(0.);return;}vec3 s=vec3(0.),d=vec3(0.);float l=0.,ph=rth(f*.37)*6.2832,n=float(uRays);for(int i=0;i<uRays;i++){float y=1.-(2.*float(i)+1.)/n,r=sqrt(1.-y*y),b=float(i)*2.399963+ph;vec3 D=vec3(cos(b)*r,y,sin(b)*r);vec3 L=min(rtTraceR(p,D,17,110.,3.5),vec3(20.));s+=L;float m=dot(L,vec3(.3,.59,.11));l+=m;d+=D*m;}s/=n;d/=max(l,1e-5);o0=vec4(s,1.);o1=vec4(d,0.);}`,
    ),
    cl: mk(
      { ...RTU, ...cu },
      `${LIB}\n${CLOUD}\n${HUR}\nuniform float uStorm,uLow,uDay,uFlash;uniform vec3 uAmbT,uAmbB,uHor;float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(12.566*k*sqrt(k));}
    vec4 storm3(vec3 d){vec3 o=vec3(uCamP.x,max(uCamP.y,2.),uCamP.z),L=uSunD,c=vec3(0.);float j=ign(gl_FragCoord.xy),T=1.,far=min(19000.,(9400.-o.y)/max(d.y,.02)),co=dot(d,L),ph=mix(hg(co,.7),hg(co,-.2),.4)*3.2+.09,dd=0.,wt=0.;
    for(int i=0;i<72;i++){float a=(float(i)+j)/72.,t=far*pow(a,1.55),st=far*1.55*pow(max(a,.004),.55)/72.;vec3 p=o+d*t;p.y+=t*t/1.8e6;float e=hden(p,true);if(e>.004){float s=0.,h=170.;vec3 q=p;for(int k=0;k<5;k++){q+=L*h;s+=hden(q,false)*h;h*=1.8;}float be=exp(-s*.0024)*.75+exp(-s*.0005)*.25,y=clamp(p.y/9000.,0.,1.);vec3 S=uSunI*be*(1.-.5*exp(-e*4.))*ph+mix(uAmbB*.42,uAmbT*1.15,smoothstep(.02,.75,y))*(.4+.6*y)+vec3(.03,.037,.056)*(1.-uDay)*(.2+.8*y)*exp(-s*.0009);float x=exp(-e*st*.0052);c+=T*(1.-x)*S;dd+=T*(1.-x)*t;wt+=T*(1.-x);T*=x;if(T<.015){T=0.;break;}}}
    float fa=wt>0.?1.-exp(-(dd/wt)*.00004):0.;return vec4(mix(c,uHor*(1.-T),fa*.8),1.-T);}
    vec4 fair(vec3 d);void main(){float az=(v.x-.5)*6.2831853,el=v.y*v.y*1.5708;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));if(d.y<.004){o0=vec4(0.);return;}o0=uHk>.995?storm3(d):uHk<.005?fair(d):mix(fair(d),storm3(d),uHk);}
    vec4 fair(vec3 d){if(d.y<.012)return vec4(0.);const float E=900000.;float a=E*d.y,t0=sqrt(a*a+2.*E*1050.)-a,t1=sqrt(a*a+2.*E*2550.)-a;t1=min(t1,t0+9000.);vec3 L=uSunD;float st=(t1-t0)/44.,t=t0+st*ign(gl_FragCoord.xy),T=1.;vec3 c=vec3(0.);float co=dot(d,L),ph=mix(hg(co,.72),hg(co,-.2),.35)*3.2+.09;float dd=0.,wt=0.;
    for(int i=0;i<44;i++){vec3 p=d*t;p.y=1050.+(t-t0)/(t1-t0)*1500.;float e=cden(p,true);if(e>.004){float s=0.,h=60.;vec3 q=p;for(int k=0;k<5;k++){q+=L*h;s+=cden(q,false)*h;h*=1.7;}float be=exp(-s*.0105)*.72+exp(-s*.0026)*.28,pw=1.-.55*exp(-e*5.);float y=(p.y-1050.)/1500.;vec3 S=uSunI*be*pw*ph+mix(uAmbB,uAmbT,smoothstep(0.,.8,y))*(.55+.45*y);float x=exp(-e*st*.0135);c+=T*(1.-x)*S;dd+=T*(1.-x)*t;wt+=T*(1.-x);T*=x;if(T<.02){T=0.;break;}}t+=st;}
    float fa=wt>0.?1.-exp(-(dd/wt)*.000055):0.;c=mix(c,uHor*(1.-T),fa*.85);return vec4(c,1.-T);}`,
    ),
    mix: mk(
      { t: u(null), a: u(1) },
      `uniform sampler2D t;uniform float a;void main(){o0=vec4(textureLod(t,v,0.).rgb,textureLod(t,v,0.).a);o0=o0;}`,
      {
        transparent: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.ConstantAlphaFactor,
        blendDst: THREE.OneMinusConstantAlphaFactor,
        blendSrcAlpha: THREE.ConstantAlphaFactor,
        blendDstAlpha: THREE.OneMinusConstantAlphaFactor,
      },
    ),
    eq: mk(
      { ...skySrc.u, tCl: u(null) },
      skySrc.f +
        `\nvoid main(){float a=(v.x-.5)*6.2831853,e=(v.y-.5)*3.14159265;vec3 d=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e));o0=vec4(min(skyCol(d,0.),vec3(12.)),1.);}`,
    ),
  };
  let full = 0,
    row = 0,
    col = 0,
    w = 0,
    rows = 24,
    cols = 32,
    sT = 0,
    first = true;
  RTU.tSunF.value = sunF.texture;
  RTU.tSkyE.value = eq.texture;
  const show = () => {
    const t = gi[1 - w].textures;
    RTU.tG0.value = t[0];
    RTU.tG1.value = t[1];
  };
  show();
  const part = (t, x, y, a, b) => {
    t.scissorTest = true;
    t.scissor.set(x, y, a, b);
  };
  const api = {
    cloud: cD.texture,
    cu,
    M,
    fast(n = 5) {
      rows = n;
      row = 0;
      full = 2;
      api.sun = 1;
    },
    sun: 1,
    step(dt, o) {
      const ac = R.autoClear,
        sm = R.shadowMap.autoUpdate,
        su = R.shadowMap.needsUpdate;
      R.shadowMap.autoUpdate = false;
      R.shadowMap.needsUpdate = false;
      R.autoClear = false;
      cu.uCT.value += dt * o.wind;
      sT -= dt;
      if (first) {
        go(M.cl, cW);
        M.mix.uniforms.t.value = cW.texture;
        M.mix.blendAlpha = 1;
        go(M.mix, cD);
        go(M.eq, eq);
        go(M.sun, sunF);
        for (let i = 0; i < (o.boot || 3); i++) {
          go(M.gi, gi[w]);
          w = 1 - w;
          show();
        }
        first = false;
      }
      if (api.sun || sT < 0) {
        go(M.sun, sunF);
        api.sun = 0;
        sT = o.sunEvery;
      }
      {
        const n = 1024 / cols;
        part(cW, col * n, 0, n, 384);
        go(M.cl, cW);
        cW.scissorTest = false;
        if (++col >= cols) col = 0;
        M.mix.uniforms.t.value = cW.texture;
        M.mix.blendAlpha = o.cloudK;
        go(M.mix, cD);
      }
      M.eq.uniforms.tCl.value = cD.texture;
      go(M.eq, eq);
      {
        if (full > 0) {
          const n = Math.ceil(3078 / rows);
          part(gi[w], 0, row * n, 176, n);
          go(M.gi, gi[w]);
        } else {
          const W = 300,
            z0 = Math.max(0, Math.min(513 - W, Math.round((780 - (o.z || 0)) / 4) - W / 2)),
            n = Math.ceil(W / rows);
          for (let a = 0; a < 6; a++) {
            part(gi[w], 0, a * 513 + z0 + row * n, 176, n);
            go(M.gi, gi[w]);
          }
        }
        gi[w].scissorTest = false;
        if (++row >= rows) {
          row = 0;
          full--;
          rows = full > 0 ? rows : o.giFrames;
          w = 1 - w;
          show();
        }
      }
      R.setRenderTarget(null);
      R.autoClear = ac;
      R.shadowMap.autoUpdate = sm;
      R.shadowMap.needsUpdate = su;
    },
    reboot() {
      first = true;
    },
  };
  M.eq.uniforms.tCl.value = cD.texture;
  return api;
}

export function lampField(L) {
  const W = 350,
    H = 1024,
    bin = new Map(),
    bk = (x, z) => Math.floor(x / 50) + 99 * Math.floor(z / 50),
    near = (x, z) => {
      const o = [];
      for (let r = 1; r < 9 && o.length < 2; r += 2) {
        o.length = 0;
        for (let i = -r; i <= r; i++)
          for (let j = -r; j <= r; j++) {
            const q = bin.get(Math.floor(x / 50) + i + 99 * (Math.floor(z / 50) + j));
            if (q) o.push(...q);
          }
      }
      return o;
    };
  for (const l of L) {
    const k = bk(l[0], -l[1]);
    (bin.get(k) || bin.set(k, []).get(k)).push(l);
  }
  const NB = new Map();
  const f = new Uint16Array(W * H * 4),
    h = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = i * 2 - 349,
        z = 779 - j * 2;
      let a = 1e9,
        b = 1e9,
        A = null,
        B = null;
      {
        const k = bk(x, z);
        if (!NB.has(k)) NB.set(k, near(x, z));
      }
      for (const l of NB.get(bk(x, z))) {
        const d = Math.hypot(l[0] - x, -l[1] - z) / (l[2] ? 1.6 : 1);
        if (d < a) {
          b = a;
          B = A;
          a = d;
          A = l;
        } else if (d < b) {
          b = d;
          B = l;
        }
      }
      const k = (j * W + i) * 4,
        q = (l) => {
          let X = l[0] - x,
            Z = -l[1] + (l[2] ? 1.6 : 0) - z;
          const m = Math.hypot(X, Z);
          if (m > 46) {
            X *= 46 / m;
            Z *= 46 / m;
          }
          return [X + (l[2] ? 100 : 0), Z];
        },
        p = q(A),
        r = q(B);
      f[k] = h(p[0]);
      f[k + 1] = h(p[1]);
      f[k + 2] = h(r[0]);
      f[k + 3] = h(r[1]);
    }
  const t = new THREE.DataTexture(f, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.needsUpdate = true;
  RTU.tLP.value = t;
}

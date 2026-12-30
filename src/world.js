// The place itself: buildings, ground, trees, sky, water, drains, raw data.
import * as THREE from 'three';
import * as A from './arch.js';
import { RTU, LIBA, LIBB } from './rt.js';
import * as PR from './props.js';
import './facade.js';
import { LITE, TINY, lose, letGo, Grow } from './lean.js';
import { GLOW } from './glow.js';
import { FU, FELL, bend, bendMat } from './fell.js';
import { churches, boxes as CB } from './church.js';
const { Mesh, frame, box, bar, MAT, lathe } = A;
export const EX = [-350, -780, 350, 1268],
  EW = 700,
  EH = 2048;
export const b64 = (s, T) => {
  const b = atob(s),
    a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return new T(a.buffer);
};
const u = (v) => ({ value: v }),
  V3 = (...a) => new THREE.Vector3(...a);
export const U = {
  uTime: u(0),
  uWet: u(0),
  uNight: u(0),
  uSel: u(-1),
  uXray: u(0),
  uMonth: u(4),
  uWind: u(0.5),
  uEye: u(V3()),
  uDens: u(1),
  tRise: u(null),
  tAir: u(null),
  tSky: u(null),
  tLamp: u(null),
  tGround: u(null),
  tZone: u(null),
  tSign: u(null),
  tH: u(null),
  tS2: u(null),
  uS2: u(V3(1e6, 0, 128)),
  uSunV: u(V3(0, 1, 0)),
  uSunC: u(V3()),
  uHaze: u(1),
  uHead: u([V3(0, -99, 0), V3(0, -99, 0)]),
  uHeadD: u(V3(0, 0, -1)),
  uHeadOn: u(0),
  uRainA: u(0),
  tHi: u(null),
  uPud: u(0),
  tMat: u(null),
  uMat: u(0),
  uFl: u(new THREE.Vector4(0, 0, 384, 0)),
  ...FU,
  uInA: u(new THREE.Vector3(1e6, 0, 0)),
  uInZ: u(new THREE.Vector3(-1e6, 0, 0)),
  uInL: u(new THREE.Vector3()),
  uHall: u(-1e6),
  uInR: u(new THREE.Vector4(0, 0, 1, 0)),
  tMo: u(null),
  uMoH: u(1),
  uShR: u(1),
  uShK: u(60),
  tDent: u(null),
  uHit: u(new THREE.Vector4(0, 0, -99, 0)),
};
// one haze model for every material: thicker near the ground, glowing toward the sun
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogP=mvPosition.xyz;\n#endif';
C.fog_pars_fragment =
  '#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFogP;uniform float fogDensity;uniform vec3 uSunV,uSunC;\n#endif';
C.fog_fragment = `#ifdef USE_FOG
{float d=length(vFogP);vec3 vd=vFogP/max(d,.001);float dy=dot(vFogP,viewMatrix[1].xyz),H=46.;float q=abs(dy)<.5?1.:(1.-exp(-dy/H))/(dy/H);float od=fogDensity*d*exp(-max(cameraPosition.y,0.)/H)*q;float f=1.-exp(-od-pow(fogDensity*d*mix(.42,.055,smoothstep(15.,420.,cameraPosition.y)),2.));
float sp=max(dot(vd,normalize(uSunV+vec3(1e-5))),0.);vec3 fc=fogColor+uSunC*(pow(sp,5.)*.55+pow(sp,28.)*.8);gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,clamp(f,0.,1.));}
#endif`;
const dedupe = (f) => {
  const seen = new Set();
  return f.replace(/uniform\s+((?:highp\s+)?\w+)\s+([^;]+);/g, (m, t, l) => {
    const k = l
      .split(',')
      .map((x) => x.trim())
      .filter((x) => {
        const n = x.replace(/\[.*/, '');
        return seen.has(n) ? false : seen.add(n);
      });
    return k.length ? `uniform ${t} ${k.join(',')};` : '';
  });
};
// phones: four taps of the shadow map and nothing that marches
const SHADOW_S = `
float dTap(sampler2D m,vec2 u){return unpackRGBAToDepth(textureLod(m,u,0.));}
float sunShade(sampler2D m,vec2 sz,float bias,vec4 sc,vec3 w){vec3 q=sc.xyz/sc.w;q.z+=bias;float far=rtSun(w),cl=textureLod(tSunF,rtUv(w.xz),0.).b;vec2 e=min(q.xy,1.-q.xy);float in_=smoothstep(0.,.06,min(e.x,e.y))*step(q.z,1.);if(in_<=0.)return far;vec2 g=q.xy*sz-.5,f=fract(g),b=(floor(g)+.5)/sz,o=1./sz;f=f*f*(3.-2.*f);float s=mix(mix(step(q.z,dTap(m,b)),step(q.z,dTap(m,b+vec2(o.x,0.))),f.x),mix(step(q.z,dTap(m,b+vec2(0.,o.y))),step(q.z,dTap(m,b+o)),f.x),f.y);return mix(far,s*cl,in_);}
float contact(vec3 w,vec3 n){return 1.;}
`;
const SHADOW = `
float dTap(sampler2D m,vec2 u){return unpackRGBAToDepth(textureLod(m,u,0.));}
// contact-hardening sun shadow: tight where things touch, soft far from what casts it
float sunShade(sampler2D m,vec2 sz,float bias,vec4 sc,vec3 w){vec3 q=sc.xyz/sc.w;q.z+=bias;float far=rtSun(w),cl=textureLod(tSunF,rtUv(w.xz),0.).b;vec2 e=min(q.xy,1.-q.xy);float in_=smoothstep(0.,.06,min(e.x,e.y))*step(q.z,1.);if(in_<=0.)return far;

#ifdef RT_CHEAP
{float a=ign(gl_FragCoord.xy)*6.2832,s=0.;for(int i=0;i<4;i++){float b=a+float(i)*1.5708;s+=step(q.z,dTap(m,q.xy+vec2(cos(b),sin(b))*(.8+.8*float(i))/sz.x));}return mix(far,s*.25*cl,in_);}
#endif
float px=1./sz.x,a=ign(gl_FragCoord.xy)*6.2832,r=uShR*px;mat2 M=mat2(cos(a),sin(a),-sin(a),cos(a));float bs=0.,bn=0.;for(int i=0;i<8;i++){float t=sqrt((float(i)+.5)/8.),b=float(i)*2.39996;float z=dTap(m,q.xy+M*vec2(cos(b),sin(b))*t*r*9.);if(z<q.z){bs+=z;bn+=1.;}}if(bn<.5)return mix(far,cl,in_);
float pen=clamp((q.z-bs/bn)*uShK,1.1/r*px,9.);int N=uQ>.5?14:7;float s=0.;for(int i=0;i<14;i++){if(i>=N)break;float t=sqrt((float(i)+.5)/float(N)),b=float(i)*2.39996+.7;s+=step(q.z,dTap(m,q.xy+M*vec2(cos(b),sin(b))*t*r*pen));}return mix(far,s/float(N)*cl,in_);}
float contact(vec3 w,vec3 n){if(CONTACT||uQ<.5||uPrevOn<.5||distance(w,cameraPosition)>32.)return 1.;float j=ign(gl_FragCoord.xy+3.),v=distance(w,cameraPosition);vec3 o=w+n*(.008+v*.0012);for(int i=0;i<8;i++){vec4 c=uPVP*vec4(o+uSunD*(float(i)+j)*.045,1.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return 1.;float d=c.w-textureLod(tPrev,u,0.).a;if(d>.01+v*.0015&&d<.16)return mix(.25,1.,smoothstep(20.,32.,v));}return 1.;}
`;
const LFB = C.lights_fragment_begin.replace(
  /getShadow\( directionalShadowMap[^:]*?\) : 1\.0;/,
  'sunShade(directionalShadowMap[i],directionalLightShadow.shadowMapSize,directionalLightShadow.shadowBias,vDirectionalShadowCoord[i],rtP)*(dot(normal,directLight.direction)>0.?contact(rtP,rtN):1.):1.;',
);
const LIT = (r) => `vec3 rtN=(vec4(normal,0.)*viewMatrix).xyz;rtP=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
${LFB}
if(uNight>.01){IncidentLight L;L.visible=true;for(int k=0;k<2;k++){vec4 lp=lampAt(rtP,k);vec3 d=lp.xyz-rtP;float l2=dot(d,d),R=mix(24.,40.,lp.w);if(l2<R*R){float w=1.-l2/(R*R);float l=sqrt(l2);L.direction=normalize((viewMatrix*vec4(d,0.)).xyz);L.color=mix(vec3(1.,.6,.27)*46.,vec3(1.,.72,.42)*190.,lp.w)*uNight*w*w/(l2+.35)*mix(1.,.14,smoothstep(-.3,3.2,rtP.y-lp.y));RE_Direct(L,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}}}
if(uHeadOn>.01){IncidentLight L;L.visible=true;for(int k=0;k<2;k++){vec3 d=uHead[k]-rtP;float l=length(d);d/=l;float c=dot(-d,uHeadD);if(c>.7&&l<90.){L.direction=normalize((viewMatrix*vec4(d,0.)).xyz);L.color=vec3(1.,.94,.84)*(smoothstep(.8,.985,c)*.9+smoothstep(.965,.996,c)*2.2)*1100./(l*l+14.)*uHeadOn*(1.-smoothstep(55.,90.,l))*.4;RE_Direct(L,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}}}
vec3 rcI=vec3(0.);
if(uRC.w>0.){vec2 rd;vec4 rl=rcA(rtP.xz+rtN.xz*1.2,rd);if(rl.a>0.){float dl=min(1.,length(rd)*1.15);rl.rgb*=exp(-max(0.,rtP.y-uRG-3.5)*.17);rcI=rl.rgb*.62*(1.-.72*dl);if(dl>.02){IncidentLight L;L.visible=true;L.direction=normalize((viewMatrix*vec4(normalize(vec3(rd.x,.34*length(rd),rd.y)),0.)).xyz);L.color=rl.rgb*dl*3.4;RE_Direct(L,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}}}`;
const AMB = (r) => `#if defined(RE_IndirectDiffuse)
irradiance=PI*gi(rtP,rtN);if(all(greaterThan(inq(rtP),uInA))&&all(lessThan(inq(rtP),uInZ)))irradiance=PI*uInL*(.62+.38*rtN.y);
if(hallIn(rtP))irradiance=PI*vec3(.5,.47,.42)*(.78+.22*rtN.y);
irradiance+=PI*rcI;
#endif
#if defined(RE_IndirectSpecular)
{vec3 V=normalize(rtP-cameraPosition),D=reflect(V,rtN);float rr=material.roughness;${r ? 'if(rr<.52)radiance=mix(rtRefl(rtP+rtN*.03,D,rr,gl_FragCoord.xy),gi(rtP,D),smoothstep(.36,.52,rr));else' : 'if(rr<.4)radiance=mix(mix(rtSky(D,rr*6.),gi(rtP,D),.45),gi(rtP,D),rr*2.);else'} radiance=gi(rtP,D);iblIrradiance=irradiance;irradiance=vec3(0.);}
#endif
`;
export function patch(m, fn) {
  const rx = LITE ? 0 : m.userData.rx;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, RTU);
    if (fn) fn(s);
    let f = s.fragmentShader;
    if (f.includes('#include <lights_fragment_begin>')) {
      f = f
        .replace(
          '#include <common>',
          (rx ? '#define RT_LAMP\n' : '') +
            (m.userData.ch ? '#define RT_CHEAP\n#define CONTACT true\n' : '#define CONTACT false\n') +
            '#include <common>\n#include <packing>\nuniform float uNight,uHeadOn,uShR,uShK;uniform vec3 uHead[2],uHeadD,uInA,uInZ,uInL;uniform float uHall;uniform vec4 uInR;bool hallIn(vec3 p){if(uHall<-1e5||p.y<uHall-1.||p.y>uHall+9.6)return false;vec2 d=p.xz-vec2(194.,7818.),q=vec2(dot(d,vec2(.677,-.736)),dot(d,vec2(-.736,-.677)));return (abs(q.y)<17.&&q.x>-141.&&q.x<93.)||(abs(q.x)<17.&&q.y>-151.&&q.y<67.)||(q.x>-126.&&q.x<-72.&&q.y>-91.&&q.y<-5.);}vec3 inq(vec3 p){vec2 d=p.xz-uInR.xy;return vec3(uInR.x+d.x*uInR.z+d.y*uInR.w,p.y,uInR.y-d.x*uInR.w+d.y*uInR.z);}' +
            LIBA +
            GLOW +
            (rx ? LIBB : '') +
            '//LIB',
        )
        .replace('#include <packing>\n#include <dithering', '#include <dithering')
        .replace(
          '#include <shadowmap_pars_fragment>',
          '#include <shadowmap_pars_fragment>\n#define rtSun(w) rtSunR(vec3((w).x,(w).y-rtH((w).xz),(w).z))\n' +
            (LITE ? SHADOW_S : SHADOW) +
            '#undef rtSun',
        )
        .replace(
          '#include <lights_fragment_begin>',
          (m.userData.dyn
            ? ''
            : 'vec3 rtP0=inq(cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz);if(all(greaterThan(rtP0,uInA+.12))&&all(lessThan(rtP0,uInZ-.12)))discard;') +
            LIT(rx),
        )
        .replace('#include <lights_fragment_maps>', AMB(rx));
    }
    if (m.userData.dyn) f = f.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=0.;');
    s.fragmentShader = dedupe(
      LITE ? f.replace(/for\(int k=0;k<2;k\+\+\)\{vec(4 lp=lampAt|3 d=uHead)/g, 'for(int k=0;k<1;k++){vec$1') : f,
    );
  };
  m.customProgramCacheKey = () => (fn ? fn.toString().length + ':' + (m.userData.k || '') : 'p') + m.type + (rx ? 'r' : '');
  return m;
}
const PM = (o) => patch(new THREE.MeshStandardMaterial(o));
const FLAT = C.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0');
export const NOISE = `
uniform highp sampler2DArray tMat;uniform float uMat;
vec4 mtl(vec2 p,float L){vec4 t=texture(tMat,vec3(p,L));t.rgb*=t.rgb;return t;}
float dt(vec4 t,float m){return mix(1.,dot(t.rgb,vec3(.3,.59,.11))/m,uMat);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float vm(vec2 p){vec2 i=mod(floor(p),251.),j=mod(i+1.,251.),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(vec2(j.x,i.y)),f.x),mix(h21(vec2(i.x,j.y)),h21(j),f.x),f.y);}
float vedge(vec2 p){vec2 n=floor(p),f=p-n,mg,mr;float md=8.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=vec2(float(i),float(j)),c=mod(n+g,251.);vec2 r=g+vec2(h21(c),h21(c+13.))-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}md=8.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=mg+vec2(float(i),float(j)),c=mod(n+g,251.);vec2 r=g+vec2(h21(c),h21(c+13.))-f;vec2 e=r-mr;if(dot(e,e)>1e-4)md=min(md,dot(.5*(mr+r),normalize(e)));}return md;}
float fb(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.2;}
vec2 mapUv(vec3 w){return vec2((w.x+350.)/700.,(-w.z+780.)/2048.);}
vec4 bricks(vec2 uv,vec2 sz,float gap){vec2 b=uv/sz;float r=floor(b.y);b.x+=.5*mod(r,2.);vec2 id=floor(b),f=fract(b),w=fwidth(b),g=vec2(gap)/sz;vec2 e=smoothstep(g*.5-w,g*.5+w,f)*smoothstep(g*.5-w,g*.5+w,1.-f);float fade=1.-smoothstep(.35,1.1,max(w.x,w.y));return vec4(e.x*e.y,h21(id),fade,h21(id+31.));}
`;
export function groundSampler(G) {
  const g = b64(G.g, Int16Array),
    { w, h, step: s } = G;
  const f = (x, z) => {
    const a = Math.min(w - 1.001, Math.max(0, (x - EX[0]) / s)),
      b = Math.min(h - 1.001, Math.max(0, (-z - EX[1]) / s)),
      i = a | 0,
      j = b | 0,
      p = a - i,
      t = b - j,
      q = (p, r) => g[r * w + p] / 1000,
      A = q(i, j),
      B = q(i + 1, j),
      C = q(i, j + 1),
      D = q(i + 1, j + 1);
    return t > 1 - p ? D + (C - D) * (1 - p) + (B - D) * (1 - t) : A + (B - A) * p + (C - A) * t;
  }; // same diagonal as the mesh
  const t = new Float32Array(w * h);
  for (let i = 0; i < t.length; i++) t[i] = g[i] / 1000;
  const H = new THREE.DataTexture(Uint16Array.from(t, THREE.DataUtils.toHalfFloat), w, h, THREE.RedFormat, THREE.HalfFloatType);
  H.minFilter = H.magFilter = THREE.LinearFilter;
  H.needsUpdate = true;
  U.tH.value = H;
  return f;
}

// a room traced behind each pane: walls, floor, ceiling, a lamp, furniture and curtains
const ROOM = `
vec3 room(vec2 o,vec3 d,vec3 sz,vec2 of,float r,float lit,vec3 day,float cur,vec2 win,float rd2){d.z=max(d.z,.04);vec3 p=vec3(o+of,0.);vec3 dd=vec3(abs(d.x)<1e-4?1e-4:d.x,abs(d.y)<1e-4?1e-4:d.y,d.z);vec3 t=(step(vec3(0.),dd)*sz-p)/dd;float k=min(t.x,min(t.y,t.z));vec3 h=p+dd*k;
 float r2=fract(r*17.31),r3=fract(r*41.7);vec3 wl=r2<.25?vec3(.56,.5,.4):r2<.5?vec3(.33,.4,.38):r2<.75?vec3(.5,.33,.27):vec3(.6,.58,.53);vec3 a;float az;
 if(k==t.z){a=wl;vec2 q=vec2(h.x-sz.x*(.3+.4*r3),h.y-1.75);vec2 b=abs(q)-vec2(.42+.3*r2,.32+.15*r3);float fr=max(b.x,b.y);a=mix(a,vec3(.24,.15,.07),step(fr,.05));a=mix(a,mix(vec3(.2,.28,.33),vec3(.6,.45,.3),vn(q*5.+r*90.)),step(fr,0.));float dx=abs(h.x-sz.x*(r3>.5?.9:.1));a=mix(a,vec3(.5,.46,.38),step(dx,.45)*step(h.y,2.15));a*=1.-.35*(1.-smoothstep(.0,.03,abs(h.y-1.)));}
 else if(k==t.y){if(dd.y<0.){float b=h.x/.13;a=vec3(.27,.15,.075)*(.75+.4*h21(vec2(floor(b),floor(h.z*.7+h21(vec2(floor(b),3.))*4.))));vec2 q=abs(h.xz-sz.xz*vec2(.5,.52))-sz.xz*vec2(.3,.28);a=mix(a,r2<.5?vec3(.42,.12,.1):vec3(.14,.2,.3),step(max(q.x,q.y),0.));}else a=vec3(.68,.66,.6);}
 else {a=wl*.88;float sh=step(.6,r3)*step(abs(h.z-sz.z*.55),.75)*step(h.y,2.2);vec2 b=vec2(h.z/.045,h.y/.36);vec3 bk;bk=mix(vec3(.35,.1,.07),mix(vec3(.12,.2,.25),vec3(.5,.4,.22),h21(floor(b)+7.)),h21(floor(b)));bk=mix(bk*(.6+.4*fract(b.x)),vec3(.25,.17,.12),rd2);a=mix(a,mix(vec3(.18,.1,.05),bk,mix(step(.16,fract(b.y)),.84,rd2)),sh);}
 vec3 lp=vec3(sz.x*(.25+.5*r),1.55,min(1.7+r2,sz.z-.4));vec3 e=lp-h;float dl=dot(e,e);vec3 wc=mix(vec3(1.,.56,.22),vec3(1.,.8,.55),r3);vec3 L=wc*lit*(.35+2.1/(dl+.5));vec2 dw=abs(h.xy-of-win*.5)-win*.5;L+=day*(.12+1.5/(1.+h.z*h.z*.9)*(1.-smoothstep(-.2,1.6,max(dw.x,dw.y))));vec3 c=a*L;
 float tz=lp.z/dd.z;vec3 f=p+dd*tz;vec2 q=f.xy-lp.xy;if(tz<k){float w=.17+.09*clamp(-q.y*4.,-1.,1.);if(abs(q.y)<.15&&abs(q.x)<w)c=mix(vec3(.45,.4,.32)*day,wc*2.6,lit)*(1.-.35*abs(q.x)/w);else if(abs(q.x)<.02&&q.y<0.)c*=.25;float sx=abs(f.x-sz.x*(.62-.25*r)),sy=.86+.05*smoothstep(.5,.9,sx);if(f.y<sy&&sx<.98)c=(r3<.5?vec3(.2,.25,.22):vec3(.36,.22,.15))*(L*.32+.02*lit)*(.8+.3*smoothstep(0.,.04,abs(fract(sx*1.6)-.5)));}
 float cz=.14/dd.z;vec2 cq=(p+dd*cz).xy-of;float cd=max(0.,cq.x<win.x*.5?cq.x:win.x-cq.x);float fo=.5+.5*sin(cq.x*42.+r*30.+sin(cq.x*11.)*1.5);if(cur>.01&&cd<cur*win.x*.5)c=mix(vec3(.62,.58,.49),r3<.4?vec3(.42,.2,.16):vec3(.66,.63,.57),step(.5,r2))*(.45+.55*fo)*(day*.85+wc*lit*.42);return c;}
`;
const RISE = `attribute vec2 aIB;uniform sampler2D tRise,tHi;float riseOf(){return texture2D(tRise,vec2((mod(aIB.x,2048.)+.5)/2048.,.5)).r;}
#ifndef SHADOWPASS
float swapOf(){float f=texture2D(tHi,vec2((mod(aIB.x,2048.)+.5)/2048.,.5)).r;return aIB.x>2047.5?f:1.-f;}
#else
float swapOf(){return 1.;}
#endif
`;
const RISEPOS = `{float rs=riseOf(),bs=aIB.y*.01;transformed.y=bs+(transformed.y-bs)*rs;if(rs<.002||swapOf()<.5)transformed=vec3(0.,-60.,0.);}`;
// relief from a height worked out per pixel. Slopes are capped at about 40 degrees and fade out once a pixel covers more
// than the relief itself, or they sparkle
export const BUMP = `{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float bx=dFdx(gBump),by=dFdy(gBump);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);if(abs(dt)>1e-9){vec3 g=(bx*r1+by*r2)*(1.6/dt);normal=normalize(normal-g*(1.-smoothstep(.03,.11,max(length(dx),length(dy))))/sqrt(1.+dot(g,g)*1.6));}}`;
let archMat = null;
const hiF = new Uint8Array(2048);
function hiFlags() {
  const t = new THREE.DataTexture(hiF, 2048, 1, THREE.RedFormat);
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
export function archMaterial() {
  if (archMat) return archMat;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
  m.userData.k = 'arch';
  m.userData.rx = 1;
  U.tHi.value = U.tHi.value || hiFlags();
  return (archMat = patch(m, (s) => {
    bend(s, '');
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${RISE}\nattribute vec2 aUv;attribute vec4 aCM;varying vec2 vQ;varying vec3 vCol;varying float vM;varying float vI;varying vec3 vW;varying vec3 vWN;varying float vBs;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${RISEPOS}\nvQ=aUv*.01;vCol=aCM.rgb*aCM.rgb;vM=aCM.a*255.;vI=mod(aIB.x,2048.);vBs=aIB.y*.01;
      #ifdef USE_INSTANCING
      vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vWN=mat3(instanceMatrix)*normal;
      #else
      vW=(modelMatrix*vec4(transformed,1.)).xyz;vWN=mat3(modelMatrix)*normal;
      #endif`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      'void main() {',
      'void main() {\nif(all(greaterThan(vW,uInA-.34))&&all(lessThan(vW,uInZ+.34)))discard;',
    );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${NOISE}\n${ROOM}\nvarying float vBs;uniform float uTime,uWet,uNight,uSel,uXray,uMonth;uniform sampler2D tAir,tSky,tLamp,tSign;varying vec2 vQ;varying vec3 vCol;varying float vM;varying float vI;float gI;varying vec3 vW;varying vec3 vWN;float gRough;float gMetal;vec3 gEm;float gBump;float gAo;`,
      )
      .replace(
        '#include <color_fragment>',
        `
      if(uXray>.02){float th=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));float ed=1.-abs(dot(normalize(vViewPosition),normalize(vNormal)));if(th<uXray*(.9-.3*ed))discard;}
      gI=floor(vI+.5);int mt=int(vM+.5);vec3 fn=normalize(vWN);vec3 rd=normalize(vW-cameraPosition);if(dot(fn,rd)>0.)fn=-fn;vec3 tg=normalize(vec3(fn.z,0.,-fn.x)+1e-5);vec3 rv=vec3(dot(rd,tg),rd.y,-dot(rd,fn));float al=dot(vW,tg);gRough=.86;gMetal=0.;gEm=vec3(0.);gBump=0.;vec3 c=vCol;float hgt=vW.y;
      vec2 wuv=abs(vWN.x)>.5?vW.zy:vW.xy;
      if(mt==14){float x=fract(vQ.x/.13),w=fwidth(vQ.x/.13);float on=1.-smoothstep(.075,.075+w,abs(x-.5));on=max(on,step(vQ.y,.1)*step(.04,vQ.y));on=max(on,step(abs(vQ.y-.8),.018));float fd=smoothstep(.35,.9,w);float th=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(mix(on,.24,fd)<max(th,.02))discard;gRough=.5;}
      else if(mt==17){vec2 q=vec2(vQ.x/.236,vQ.y);float f=fract(q.x);vec2 p=vec2((f-.5)*2.,(q.y-.5)*1.7);float w=length(fwidth(vQ.xy*vec2(8.5,1.)))*.6+.01;float r=length(p-vec2(0.,-.02)),d=abs(r-.55)-.085;vec2 a=vec2(abs(p.x),p.y);d=min(d,abs(length(a-vec2(.29,.16))-.17)-.055);d=min(d,abs(length(a-vec2(.24,-.24))-.14)-.05);d=min(d,length(p)-.1);d=min(d,abs(length(a-vec2(1.,.45))-.26)-.07);d=min(d,abs(length(a-vec2(1.,-.45))-.26)-.07);float on=1.-smoothstep(-w,w,d);float th=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(mix(on,.42,smoothstep(.25,.7,w))<max(th,.02))discard;gRough=.45;gMetal=.35;}
      else if(mt==18){vec2 q=vec2(atan(vWN.z,vWN.x)*4.,vWN.y*3.4)*2.6;if(gI>2040.&&gI<2044.5)q=vec2(al,vW.y-vW.x*vWN.y*.6)*13.+vW.xz*vWN.y*9.;vec2 b0=floor(q);float bd=9.,id=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 g=b0+vec2(float(i),float(j));vec2 e=q-g-vec2(h21(g),h21(g+5.));float l=length(e*vec2(1.2,.9));if(l<bd){bd=l;id=h21(g+9.);}}float lf=(1.-smoothstep(.3,.7,bd));c=mix(vec3(.015,.03,.01),mix(vec3(.04,.095,.025),vec3(.1,.18,.045),id),lf);gBump=lf*.022;gRough=.6;}
      else if(mt==19){gRough=.1;gEm=vec3(1.,.62,.27)*(.1+uNight*7.5);c*=.5;}
      else if(mt==20){vec2 q=vec2(vQ.x+vQ.y,vQ.x-vQ.y)/.13;vec2 f=abs(fract(q)-.5),w=fwidth(q);float on=max(smoothstep(.26-w.x,.26+w.x,f.x),smoothstep(.26-w.y,.26+w.y,f.y));on=max(on,step(vQ.y,.06));float th=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(mix(on,.72,smoothstep(.4,1.,max(w.x,w.y)))<max(th,.02))discard;gRough=.7;}
      else if(mt==21){gMetal=.92;gRough=.24+.2*vn(wuv*40.);}
      else if(mt==22){float sd=vCol.r,tn=vCol.g;vec2 p=vQ*vec2(5.2,3.9)+sd*31.;vec2 b0=floor(p);float d1=9.,d2=9.,id=0.;vec2 ce=vec2(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 g=b0+vec2(float(i),float(j));vec2 e=p-g-vec2(h21(g),h21(g+5.))*.9;float l=dot(e,e);if(l<d1){d2=d1;d1=l;id=h21(g+9.);ce=e;}else if(l<d2)d2=l;}float ld=sqrt(d2)-sqrt(d1),fw=length(fwidth(p));float far=smoothstep(.5,1.6,fw);float lead=mix(smoothstep(.03,.07+fw*.6,ld),.72,far);float k=fract(id*7.3+sd);vec3 a=k<.3?vec3(.03,.1,.55):k<.52?vec3(.55,.03,.035):k<.68?vec3(.62,.36,.04):k<.82?vec3(.03,.3,.12):k<.92?vec3(.3,.05,.4):vec3(.75,.7,.55);a=mix(a,vec3(.16,.13,.26),far*.75);vec3 pale=vec3(.5,.52,.42)*(.75+.5*id);a=mix(pale,a,tn);vec3 dy=gi(vW,fn);c=a*.05+.008;c*=lead;gEm=a*lead*(dy*.13+vec3(1.,.72,.42)*uNight*(1.5+.8*sin(id*40.))*(.8+.35*vn(vQ*.9+sd*9.)));gRough=mix(.5,.09,lead);gBump=(dot(ce,vec2(id-.5,fract(id*13.)-.5))*.012+.001*vn(p*3.))*(1.-far);}
      else if(mt==23){vec2 p=vQ/vec2(.27,.2);float ro=floor(p.y);p.x+=.5*mod(ro,2.)+h21(vec2(ro,3.))*.2;vec2 w=fwidth(p),f=fract(p);float far=smoothstep(.3,1.1,max(w.x,w.y));float id=h21(vec2(floor(p.x),ro)+gI);float j=smoothstep(0.,.05+w.x,min(f.x,1.-f.x))*smoothstep(0.,.1+w.y,1.-f.y);vec3 t=c*(.74+.5*id);t=mix(t,t*vec3(1.12,.95,.95),step(.82,fract(id*7.)));c=mix(t*mix(.5,1.,j),c*.95,far);c*=.86+.28*fb(vQ*.22+gI);gBump=(1.-f.y)*.007*(1.-far)+id*.002;gRough=.52-.27*uWet;}
      else if(mt==24){float ro=vQ.y/.46,fy=fract(ro),wy=fwidth(ro);float px=vQ.x/.62+.5*mod(floor(ro),2.),fx=fract(px),wx=fwidth(px);float far=smoothstep(.35,1.1,max(wx,wy));float id=h21(vec2(floor(px),floor(ro))+gI);float ln=min(smoothstep(0.,.04+wy,min(fy,1.-fy)),smoothstep(0.,.03+wx,min(fx,1.-fx)));float ag=fb(vQ*vec2(1.6,.35)+gI);vec3 t=mix(c*vec3(.62,.72,.68),c*1.18,smoothstep(.25,.75,ag));t=mix(t,vec3(.1,.075,.05),.55*smoothstep(.62,.95,vn(vQ*vec2(4.,.5)+9.)));t*=.88+.24*id;c=t*mix(mix(.6,1.,ln),.93,far);gBump=ln*.008*(1.-far)+id*.003;gRough=.55;gMetal=.2;}
      else if(mt==1){c=mix(vec3(dot(c,vec3(.32,.56,.12))),c,.76)*vec3(.97,1.,.97);vec3 cB=c;vec4 b=bricks(vQ,vec2(.215,.072),.011);vec3 br=c*(.72+.56*b.y);br=mix(br,br*vec3(.62,.55,.6),step(.86,b.w));vec3 mo=mix(c,vec3(.56,.5,.43),.62);vec3 q=mix(mo,br,b.x);c=mix(c*.98+.012,q,b.z);if(uMat>.5){vec4 t=mtl(vQ/1.9,0.);float k=1.-smoothstep(22.,60.,distance(vW,cameraPosition));vec3 h=t.rgb/vec3(.232,.133,.084);c=mix(c,cB*mix(vec3(dot(h,vec3(.4,.4,.2))),h,.45)*1.04,k*.86);gBump+=t.a*.012*k;}c*=.86+.26*fb(vQ*.6+gI);gBump=b.x*b.z*.004;gRough=.9;}
      else if(mt==2){if(uMat>.5){vec4 t=mtl(vQ/2.3,1.);c*=pow(dt(t,.429),1.7);gBump+=t.a*.007;}float n=fb(vQ*vec2(.8,.35)+gI*3.),k=fb(vQ*7.);c*=.87+.2*n+.05*k;float st=vn(vec2(vQ.x*5.+gI,vQ.y*.35));c*=1.-.1*smoothstep(.55,1.,st);c=mix(c,c*vec3(.72,.74,.66),smoothstep(1.3,0.,vQ.y)*smoothstep(.35,.7,vn(vQ*vec2(1.7,.9)+gI))*.55);gBump=k*.0025;gRough=.93;if(fract(gI*.4142+.13)<.42){vec2 a=vec2(vQ.x,vQ.y-.02)/vec2(.92,.4);a.x+=.5*mod(floor(a.y),2.);vec2 w2=fwidth(a),f=min(fract(a),1.-fract(a))*vec2(.92,.4);float jw=max(w2.x*.92,w2.y*.4);float jt=(1.-smoothstep(.004,.009+jw,min(f.x,f.y)))*(1.-smoothstep(.03,.12,jw));c*=1.-.26*jt;c*=.965+.07*h21(floor(a)+gI);gBump-=jt*.004;}}
      else if(mt==3){float y=vQ.y/.13,f=fract(y),w=fwidth(y);c*=mix(1.,.62+.38*smoothstep(0.,.14+w,1.-f),1.-smoothstep(.4,1.2,w));c*=.94+.1*vn(vec2(vQ.x*1.3,floor(y)));c=mix(c,vec3(.42,.38,.32),step(.8,vn(vec2(vQ.x*3.,floor(y)*1.7)+gI))*.18);gBump=min(1.-f,f/max(.07,3.*w))*.005*(1.-smoothstep(.12,.3,w));}
      else if(mt==4){float r=vQ.x;gRough=.04;if(abs(vWN.y)>.6||gI>2040.){c=vec3(.03,.04,.045);}else{vec3 dy=gi(vW,fn);vec2 q=vec2(al,vW.y-vBs);vec2 cs=vec2(4.6,3.5);float id=h21(floor(q/cs)+gI*.31);float on=step(1.-uNight*.8,fract(id*9.7));vec2 o=mod(q,cs);gEm=room(o,rv,vec3(cs,4.4),vec2(0.),id,on*uNight*1.1,dy,0.,cs,smoothstep(5.,13.,distance(vW,cameraPosition)))*.85;c=vec3(.012);}}
      else if(mt==12){float r=floor(sqrt(vCol.r)*255.+.5)/255.;r*=r;float vs=floor(vCol.g*8.+.5),hm=vCol.b*8.;vec2 q=vQ,w=fwidth(q);float ww=clamp(hm*.55,.6,2.6);vec2 f=vec2(.06/ww,.06/max(hm,.5));vec2 e=smoothstep(f-w,f+w,q)*smoothstep(f-w,f+w,1.-q);float g=e.x*e.y;if(vs<.5){g=1.;gBump=.0016*vn(vec2(al,vW.y)*3.1+r*50.)+.0007*vn(vec2(al,vW.y)*9.);}if(vs>.5){g*=smoothstep(0.,w.y+.012,abs(q.y-.5)-.012);if(vs>1.5){float x=abs(fract(q.x*vs)-.5)*2.;float ed=1.-smoothstep(1.-.05*vs-w.x*vs*2.,1.,x);g*=mix(1.,ed,step(1./vs*.5,q.x)*step(q.x,1.-1./vs*.5));}if(vs>2.5)g*=smoothstep(0.,w.y*2.+.02,abs(abs(q.y-.5)-.25)*2.-.012);}
        float ww2=ww,on=step(1.-uNight*.6,fract(r*9.71+gI*.137));vec2 wn=vec2(ww2,hm);float cur=step(.35,r)*(r>.8?.75:.42+.3*fract(r*5.));vec2 o=vQ*wn;if(dot(tg,dFdx(vW))*dFdx(vQ.x)+dot(tg,dFdy(vW))*dFdy(vQ.x)<0.)o.x=wn.x-o.x;vec3 dy=gi(vW,fn);vec3 in_=room(o,rv,vec3(ww2+2.6,hm+1.35,4.2),vec2(1.3,.75),fract(r*3.77+gI*.071),on*uNight*(.7+.6*fract(r*17.)),dy,cur,wn,smoothstep(5.,13.,distance(vW,cameraPosition)));c=mix(vec3(.72,.69,.62),vec3(.012),g);gRough=mix(.6,.035,g);gEm=in_*g*.88;}
      else if(mt==13){float y=fract(vQ.y/.09),w=fwidth(vQ.y/.09);float l=mix(.6+.5*y,.85,smoothstep(.4,1.,w));float fr=step(.12,vQ.x)*step(vQ.x,.88);c*=mix(1.05,l,fr);gRough=.6;}
      else if(mt==15){float tx=texture2D(tSign,vec2(vQ.x,vQ.y/${A.SIGNS.length}.)).r;c=mix(c,vec3(.93,.86,.66),tx);gRough=.5;gEm=mix(vec3(0.),vec3(1.,.8,.5),tx)*uNight*.9;}
      else if(mt==16){float x=step(.5,fract(vQ.x/.62));c=mix(c,vec3(.86,.83,.75),x);c*=.9+.15*vn(vQ*3.);gRough=.95;}
      else if(mt==5){if(uMat>.5){vec4 t=mtl(vQ/1.7,3.);c*=mix(1.,dt(t,.092),1.3);}c*=.9+.16*fb(vQ*2.4+wuv*.4);gRough=.8;}
      else if(mt==6){gRough=.5;gMetal=.35;}
      else if(mt==7){vec3 a=texture2D(tAir,mapUv(vW)).rgb;c*=a*.72+.02;gRough=.75-.45*uWet;}
      else if(mt==8){float x=vQ.x/.46,f=abs(fract(x)-.5),w=fwidth(x);float l=(1.-smoothstep(.03,.05+w,f))*(1.-smoothstep(.3,1.,w));c*=1.-.35*l;c*=.86+.24*fb(vQ*.7);gBump=l*.02;gRough=.55-.3*uWet;gMetal=.15;}
      else if(mt==9){vec2 t=vQ/vec2(.24,.34);vec2 w=fwidth(t);float fd=1.-smoothstep(.35,1.1,max(w.x,w.y));float wv=sin(fract(t.x)*3.1416),sh=smoothstep(0.,.25,fract(t.y));c*=mix(1.,(.55+.5*wv)*(.7+.3*sh)*(.8+.4*h21(floor(t))),fd);gBump=wv*.03*fd;}
      else if(mt==10){gRough=.55;c*=.94+.08*vn(vQ*3.);}
      else if(mt==11){c*=.85+.3*fb(wuv*1.7);gRough=.5;gMetal=.3;}
      if((mt==1||mt==2)&&gI<2040.){float hs=fract(gI*.6180339+floor(al/9.)*.37);float y=vW.y-vBs;float gz=1.-smoothstep(0.,.55+.5*vn(vec2(al*1.4,gI)),y);c*=1.-.3*gz;if(hs>.8){float cx=fract(al/9.)*9.,edge=(hs-.8)*34.*(.45+.75*fb(vec2(al*.42,gI)))*smoothstep(0.,1.6,min(cx,9.-cx)+fb(vec2(y*1.3,gI))*.9-.45)-y-.3*step(min(cx,9.-cx),.05);float m=smoothstep(-.25,.35,edge+(fb(vec2(al,y)*2.3)-.5)*2.6);if(m>.01){vec2 q=vec2(al,y)*11.;vec2 b0=floor(q);float bd=9.,id=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 g=b0+vec2(float(i),float(j));vec2 e=q-g-vec2(h21(g),h21(g+5.));e=vec2(e.x*.8+e.y*.6,-e.x*.6+e.y*.8);float d=length(e*vec2(1.25,.9));if(d<bd){bd=d;id=h21(g+9.);}}float fw=smoothstep(.02,.25,fwidth(q.x)+fwidth(q.y));float lf=mix((1.-smoothstep(.45,.62,bd)),.75,fw);vec3 fg=mix(vec3(.035,.07,.018),mix(vec3(.075,.135,.03),vec3(.13,.19,.045),id),lf);c=mix(c,fg,m*mix(.55,1.,lf));gBump=mix(gBump,lf*.02*(1.-fw)-bd*.008,m);gRough=mix(gRough,.62,m);}}}
      float sk=texture2D(tSky,mapUv(vW+vec3(vWN.x,0.,vWN.z)*1.1)).r;gAo=mix(clamp(sk*1.7,.28,1.),1.,smoothstep(0.,11.,hgt));if(gI>2040.)gAo=clamp(sk*1.9,.4,1.);gAo*=mix(1.,.78,step(vWN.y,-.5));if(mt!=4&&mt!=12){float wt=uWet*(.55+.45*vn(vec2(al*3.,vW.y*.3)));c*=1.-.34*wt;gRough=mix(gRough,gRough*(vWN.y>.5?.3:.62),wt);}
      
      if(abs(gI-uSel)<.5){float p=.5+.5*sin(uTime*3.);gEm+=vec3(.84,.07,.49)*(.05+.05*p)+vec3(.84,.07,.49)*.5*pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),3.);}
      diffuseColor.rgb=c;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm;')
      .replace(
        '#include <aomap_fragment>',
        'reflectedLight.indirectDiffuse*=mix(.62,1.,gAo);reflectedLight.indirectSpecular*=mix(.7,1.,gAo);',
      );
  }));
}
export const archDepth = () =>
  patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), (s) => {
    s.vertexShader =
      '#define SHADOWPASS\n' +
      s.vertexShader
        .replace('#include <common>', `#include <common>\n${RISE}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${RISEPOS}`);
  });
// Detail nobody can see. The triangles of a big mesh are laid out thickest first, so a block far enough away that its
// thin ones cover less than half a pixel can simply stop early. Mouldings, glazing bars and twigs go; walls never do
const THICK = [0.3, 0.15, 0.08, 0.04, 0.02, 0];
export function byThickness(p, n) {
  const N = n / 3,
    B = new Uint8Array(N),
    c = [0, 0, 0, 0, 0, 0];
  for (let t = 0, i = 0; t < N; t++, i += 9) {
    const ax = p[i + 3] - p[i],
      ay = p[i + 4] - p[i + 1],
      az = p[i + 5] - p[i + 2],
      bx = p[i + 6] - p[i],
      by = p[i + 7] - p[i + 1],
      bz = p[i + 8] - p[i + 2],
      cx = bx - ax,
      cy = by - ay,
      cz = bz - az,
      l = Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz, cx * cx + cy * cy + cz * cz),
      x = ay * bz - az * by,
      y = az * bx - ax * bz,
      z = ax * by - ay * bx,
      h = l > 0 ? Math.sqrt((x * x + y * y + z * z) / l) : 0;
    let k = 0;
    while (k < 5 && h <= THICK[k]) k++;
    B[t] = k;
    c[k]++;
  }
  const at = [],
    cut = [];
  for (let k = 0, s = 0; k < 6; k++) {
    at.push(s);
    s += c[k];
    cut.push(s * 3);
  }
  const O = new Uint32Array(N);
  for (let t = 0; t < N; t++) O[t] = at[B[t]]++;
  return {
    cut,
    // the same order applied to any of the mesh's arrays, w numbers to a corner
    sort(a, w) {
      const o = new a.constructor(n * w),
        s = 3 * w;
      for (let t = 0; t < N; t++) for (let j = 0, f = t * s, d = O[t] * s; j < s; j++) o[d + j] = a[f + j];
      return o;
    },
  };
}
export const far = {
  big: [],
  small: [],
  add(o, cut, end = 1e9) {
    o.userData.cut = cut;
    o.userData.end = end;
    far.big.push(o);
    return o;
  },
  // benches, signs and pots stop being drawn once a whole one is under a pixel or so
  props(scene) {
    const s = new THREE.Vector3(),
      m = new THREE.Matrix4();
    for (const o of scene.children) {
      if (!o.isInstancedMesh || !o.count || o.instanceMatrix.usage === THREE.DynamicDrawUsage || o.material.userData?.dyn)
        continue;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      o.computeBoundingSphere();
      let k = 0;
      for (let i = 0; i < Math.min(o.count, 12); i++) {
        o.getMatrixAt(i, m);
        k = Math.max(k, s.setFromMatrixScale(m).length() / 1.73);
      }
      const r = o.geometry.boundingSphere.radius * k;
      if (r > 0 && r < 5) far.small.push([o, o.boundingSphere.clone(), r]);
    }
  },
  tick(e, px) {
    for (const o of far.big) {
      const g = o.geometry,
        b = g.boundingSphere,
        { cut, end } = o.userData,
        d = Math.max(
          0,
          Math.hypot(b.center.x + o.position.x - e.x, b.center.y + o.position.y - e.y, b.center.z + o.position.z - e.z) -
            b.radius,
        ),
        t = Math.min(0.5 * d * px, d > 2500 ? 0.3 : 0.15);
      let k = 5;
      while (k > 0 && THICK[k - 1] <= t) k--;
      g.setDrawRange(0, cut[k]);
      if (d > end) o.layers.disable(0);
      else o.layers.enable(0);
    }
    for (const [o, b, r] of far.small) {
      if (b.distanceToPoint(e) * px < r * 1.6) o.layers.enable(0);
      else o.layers.disable(0);
    }
  },
};
export function toGeometry(M, hold = 0, lod = 0) {
  const n = M.len,
    g = new THREE.BufferGeometry(),
    L = lod && n > 6000 ? byThickness(M.p, n) : null,
    put = (k, a, w, nz) => {
      const b = new THREE.BufferAttribute(L ? L.sort(a, w) : a.slice(0, n * w), w, nz);
      if (!hold && k !== 'position') lose(b);
      g.setAttribute(k, b);
    };
  put('position', M.p, 3);
  put('normal', M.n, 4, true);
  put('aCM', M.c, 4, true);
  put('aUv', M.u, 2);
  put('aIB', M.i, 2);
  g.computeBoundingSphere();
  if (L) g.userData.cut = L.cut;
  return g;
}
let dm = null;
export function archMesh(M, cast = true) {
  const o = new THREE.Mesh(toGeometry(M, 0, 1), archMaterial());
  o.castShadow = cast;
  o.receiveShadow = true;
  o.customDepthMaterial = dm = dm || archDepth();
  if (o.geometry.userData.cut) far.add(o, o.geometry.userData.cut);
  return o;
}
export function inst(M, list, cast = true) {
  // list of [x,y,z,yaw,scale]
  const o = new THREE.InstancedMesh(toGeometry(M), archMaterial(), list.length),
    X = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    Y = V3(0, 1, 0);
  list.forEach((t, i) =>
    o.setMatrixAt(i, X.compose(V3(t[0], t[1], t[2]), q.setFromAxisAngle(Y, t[3] || 0), V3(1, 1, 1).multiplyScalar(t[4] || 1))),
  );
  o.castShadow = cast;
  o.receiveShadow = true;
  o.customDepthMaterial = dm = dm || archDepth();
  o.frustumCulled = false;
  return o;
}

// full model near the eye, simple one farther off
export const duos = [];
// a whole block of the same thing takes its lighter shape once all of it is at least D away
export function swap(o, lo, D) {
  const hi = o.geometry,
    c = o.boundingSphere.center,
    r = o.boundingSphere.radius;
  let was = 0;
  const f = (e) => {
    let u = o;
    while (u.parent) u = u.parent;
    if (u.isScene) was = 1;
    else if (was) return void duos.splice(duos.indexOf(f), 1);
    o.geometry = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z) - r > D ? lo : hi;
  };
  duos.push(f);
}
export function duo(lo, hi, list, D = 34, far = 420) {
  if (LITE) {
    // one version only
    const a = inst(lo, list);
    a.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (list.length < 4) return [a];
    const X = list.map((_, i) => {
      const m = new THREE.Matrix4();
      a.getMatrixAt(i, m);
      return m;
    });
    duos.push((e) => {
      let i = 0;
      for (let k = 0; k < list.length; k++) {
        const t = list[k];
        if ((t[0] - e.x) ** 2 + (t[2] - e.z) ** 2 < 0.4 * far * far) a.setMatrixAt(i++, X[k]);
      }
      a.count = i;
      a.instanceMatrix.needsUpdate = true;
    });
    return [a];
  }
  const mk = (M, n) => {
      const o = inst(M, list.slice(0, n));
      o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      return o;
    },
    N = Math.min(list.length, 90),
    a = mk(lo, list.length),
    b = mk(hi, N),
    hiMark = (b.userData.hi = 1),
    X = list.map((_, i) => {
      const m = new THREE.Matrix4();
      a.getMatrixAt(i, m);
      return m;
    });
  duos.push((e) => {
    let i = 0,
      j = 0;
    for (let k = 0; k < list.length; k++) {
      const t = list[k],
        d = (t[0] - e.x) ** 2 + (t[1] - e.y) ** 2 + (t[2] - e.z) ** 2;
      if (d < D * D && j < N) b.setMatrixAt(j++, X[k]);
      else if (d < far * far) a.setMatrixAt(i++, X[k]);
    }
    a.count = i;
    b.count = j;
    b.visible = j > 0;
    a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
  });
  return [a, b];
}

// ---------- buildings, built block by block, nearest first
export const CH = 84;
export function plan(D) {
  const B = D.b,
    C = {},
    grid = {};
  B.forEach((b, i) => {
    b.i = i;
    const r = b.r[0];
    b.cx = (r[0] + r[2]) / 2;
    b.cz = -(r[1] + r[3]) / 2;
    const k = Math.floor(b.cx / CH) + ',' + Math.floor(b.cz / CH);
    (C[k] = C[k] || []).push(b);
    const g = Math.floor(b.cx / 40) + ',' + Math.floor(b.cz / 40);
    (grid[g] = grid[g] || []).push(b);
  });
  const near = (b) => {
    const o = [],
      x = Math.floor(b.cx / 40),
      z = Math.floor(b.cz / 40);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) o.push(...(grid[x + i + ',' + (z + j)] || []));
    return o;
  };
  return {
    chunks: Object.entries(C).map(([k, l]) => {
      const [x, z] = k.split(',').map(Number);
      return { x: (x + 0.5) * CH, z: (z + 0.5) * CH, l };
    }),
    near,
  };
}
// Far away on a phone a house is its walls, its roof and a window for every bay. The real one is built when you get near.
function plainHouse(M, b, D) {
  const K = A.MAT,
    h2 = (h) => new THREE.Color(h).convertSRGBToLinear().toArray(),
    c = h2(b.c || '#a9a396'),
    m = { brick: K.brick, stucco: K.stucco, wood: K.wood, stone: K.stone }[b.m] ?? K.stucco,
    tr = [0.62, 0.58, 0.5],
    gl = [0.05, 0.06, 0.07],
    rf = [0.13, 0.125, 0.12],
    quad = (a, e, y0, y1, n, m, c, L) => {
      const P = [
        [a[0], y0, a[1]],
        [e[0], y0, e[1]],
        [e[0], y1, e[1]],
        [a[0], y1, a[1]],
      ];
      for (const [i, u, v] of [
        [0, 0, 0],
        [1, 1, 0],
        [2, 1, 1],
        [0, 0, 0],
        [2, 1, 1],
        [3, 0, 1],
      ])
        M.v(P[i], n, c, [u * L, v * (y1 - y0)], m);
    };
  for (const r of b.r) {
    const [x0, v0, x1, v1, h] = r,
      z0 = -v1,
      z1 = -v0,
      y = b.z || 0,
      t = y + h;
    for (const [a, e, n] of [
      [
        [x0, z1],
        [x1, z1],
        [0, 0, 1],
      ],
      [
        [x1, z0],
        [x0, z0],
        [0, 0, -1],
      ],
      [
        [x1, z1],
        [x1, z0],
        [1, 0, 0],
      ],
      [
        [x0, z0],
        [x0, z1],
        [-1, 0, 0],
      ],
    ]) {
      const L = Math.hypot(e[0] - a[0], e[1] - a[1]);
      quad(a, e, y - 1, t, n, m, c, L);
      const nb = Math.min(12, Math.floor(L / 2.6)),
        nf = Math.min(9, Math.max(1, Math.round(h / 3.6)));
      if (h < 4 && b.lane) continue;
      for (let i = 0; i < nb; i++)
        for (let f = 0; f < nf; f++) {
          const s = (i + 0.5) / nb,
            w = 0.5 / L,
            y0 = y + (f + 0.28) * (h / nf),
            y1 = y0 + (h / nf) * 0.5,
            q = (k, o) => [a[0] + (e[0] - a[0]) * k + n[0] * o, a[1] + (e[1] - a[1]) * k + n[2] * o];
          quad(q(s - w * 1.25, 0.03), q(s + w * 1.25, 0.03), y0 - 0.12, y1 + 0.12, n, K.paint, tr, 1);
          quad(q(s - w, 0.05), q(s + w, 0.05), y0, y1, n, K.glass, gl, 1);
        }
    }
    for (const [px, pz] of [
      [x0, z1],
      [x1, z1],
      [x1, z0],
      [x0, z1],
      [x1, z0],
      [x0, z0],
    ])
      M.v([px, t, pz], [0, 1, 0], rf, [px, pz], K.plain);
  }
}
export function buildChunk(c, near, nw, yearOf, col) {
  if (LITE) {
    // where the walls and steps are, with nothing drawn; then the plain version to look at
    const G = new A.Ghost(),
      M = new Mesh();
    G.col = col;
    for (const b of c.l) {
      G.id = M.id = b.i;
      G.lite = true;
      if (b.i >= nw && !b.lane) b.sidewin = 1;
      A.building(G, b, near(b), yearOf(b) || 1900);
      for (const r of b.r) col.push([r[0], -r[3], r[2], -r[1], b.i, b.z + r[4]]);
      plainHouse(M, b);
    }
    return archMesh(M);
  }
  const M = new Mesh();
  M.col = col;
  for (const b of c.l) {
    M.id = b.i;
    M.lite = true;
    if (b.i >= nw && !b.lane) b.sidewin = 1;
    A.building(M, b, near(b), yearOf(b) || 1900);
    for (const r of b.r) col.push([r[0], -r[3], r[2], -r[1], b.i, b.z + r[4]]);
  }
  return archMesh(M);
}

// Full detail only for the houses around you, built a piece at a time and swapped in whole
export function closeUp(D, near, nw, yearOf, scene, walk) {
  const have = new Map(),
    g = (b) =>
      Math.hypot(
        Math.max(0, Math.abs(b.cx - g.x) - (b.r[0][2] - b.r[0][0]) / 2),
        Math.max(0, Math.abs(b.cz - g.z) - (b.r[0][3] - b.r[0][1]) / 2),
      );
  let max = 26,
    R = 52,
    tris = 0;
  const flag = (i, v) => {
    hiF[i] = v;
    U.tHi.value.needsUpdate = true;
  };
  const make = (b) => {
    const M = new Mesh();
    M.hi = !LITE;
    M.lite = LITE;
    M.id = b.i + 2048;
    M.y0 = b.z;
    A.building(M, b, near(b), yearOf(b) || 1900);
    const o = new THREE.Mesh(toGeometry(M), archMaterial());
    o.receiveShadow = true;
    o.userData.arch = 1;
    o.userData.n = M.len / 3;
    tris += o.userData.n;
    if (LITE) {
      o.castShadow = true;
      o.customDepthMaterial = dm;
      walk?.add(o);
    }
    scene.add(o);
    have.set(b.i, o);
    flag(b.i, 255);
  };
  return {
    have,
    stat: () => [have.size, Math.round(tris)],
    set(m, r) {
      max = m;
      R = r;
    },
    tick(e, n = 1) {
      g.x = e.x;
      g.z = e.z;
      const L = [];
      for (const b of D.b) {
        const d = g(b);
        if (
          d <
          ((b.big ??= b.r.reduce((q, r) => q + (r[2] - r[0] + r[3] - r[1]) * 2, 0) * (b.fl || 2) > 480) && !LITE ? R * 0.5 : R)
        )
          L.push([d, b]);
        else if (have.has(b.i) && d > R * 1.35) {
          const o = have.get(b.i);
          flag(b.i, 0);
          scene.remove(o);
          walk?.drop?.(o);
          o.geometry.dispose();
          tris -= o.userData.n;
          have.delete(b.i);
        }
      }
      L.sort((a, b) => a[0] - b[0]);
      for (const [d, b] of L.slice(0, max)) {
        if (!n) break;
        if (!have.has(b.i)) {
          make(b);
          n--;
        }
      }
      if (have.size > max + 6) {
        let w = null,
          wd = -1;
        for (const i of have.keys()) {
          const d = g(D.b[i]);
          if (d > wd) {
            wd = d;
            w = i;
          }
        }
        const o = have.get(w);
        flag(w, 0);
        scene.remove(o);
        walk?.drop?.(o);
        o.geometry.dispose();
        tris -= o.userData.n;
        have.delete(w);
      }
    },
  };
}

export const steeples = (gy) => churches(gy, duo);
export function landmarks(D, gy, col) {
  const M = new Mesh();
  M.id = 2045;
  M.col = col;
  const at = (x, v) => gy(x, -v),
    sq = (n) => D.squares.filter((s) => s[0] === n).map((s) => s[2])[0];
  M.base = 0;
  const J = sq('Madison Square'),
    L = sq('Lafayette Square');
  M.lite = true;
  M.id = 2044;
  A.building(
    M,
    {
      id: 'wa',
      f: 'N',
      r: [[118, -28, 142, -10, 13.4]],
      fl: 3,
      base: 0,
      bays: 8,
      m: 'stucco',
      c: '#c5b9a2',
      co: 'parapet',
      hd: 'flat',
      door: 4,
      st: 'none',
      z: at(130, -19),
      sidewin: 1,
    },
    [],
    1920,
  );
  for (const [a, b, c, d] of CB) col.push([a, -d, c, -b]);
  col.push([118, 10, 142, 28], [-3.2, -3.2, 3.2, 3.2], [J[0] - 3, -J[1] - 3, J[0] + 3, -J[1] + 3], [-9, 476, -3, 482]);
  return archMesh(M);
}

export function furniture(D, gy, T) {
  const out = [],
    up = (d) => frame(0, 0, 0, d),
    I = '#1d2422',
    mk = (f) => {
      const M = new Mesh();
      M.id = 2045;
      M.base = 0;
      f(M);
      return M;
    },
    at = (x, v, r = 0) => [x, gy(x, -v), -v, r];
  const lamp = mk((M) => {
      lathe(
        M,
        0,
        0,
        0,
        [
          [0.26, 0],
          [0.24, 0.12],
          [0.17, 0.3],
          [0.13, 0.6],
          [0.085, 0.75],
          [0.07, 2.9],
          [0.1, 3.05],
          [0.06, 3.15],
          [0.16, 3.35],
          [0.17, 3.42],
        ],
        10,
        MAT.iron,
        I,
      );
      lathe(
        M,
        0,
        0,
        0,
        [
          [0.13, 3.95],
          [0.17, 4],
          [0.05, 4.14],
          [0.03, 4.3],
          [0.001, 4.36],
        ],
        10,
        MAT.iron,
        I,
      );
    }),
    cob = mk((M) => {
      bar(M, up('S'), [0, 0, 0], [0, 8, 0], 0.16, MAT.iron, '#6d7472');
      bar(M, up('S'), [0, 8, 0], [0, 8.3, 1.6], 0.1, MAT.iron, '#6d7472');
    });
  const L0 = D.lamps.filter((l) => !l[2]),
    L1 = D.lamps.filter((l) => l[2]);
  out.push(
    ...duo(
      lamp,
      PR.lampHi(),
      L0.map((l) => at(l[0], l[1])),
      40,
    ),
  );
  if (L1.length)
    out.push(
      inst(
        cob,
        L1.map((l) => at(l[0], l[1])),
      ),
    );
  const bench = mk((M) => {
    const F = up('S');
    for (const s of [-0.8, 0.8]) {
      box(M, F, s - 0.03, s + 0.03, 0, 0.43, 0.14, 0.2, MAT.iron, I, true);
      box(M, F, s - 0.03, s + 0.03, 0, 0.43, -0.24, -0.18, MAT.iron, I, true);
      bar(M, F, [s, 0.43, -0.22], [s, 0.9, -0.36], 0.05, MAT.iron, I);
      bar(M, F, [s, 0.62, -0.26], [s, 0.62, 0.16], 0.045, MAT.iron, I);
      bar(M, F, [s, 0.43, 0.17], [s, 0.62, 0.16], 0.04, MAT.iron, I);
    }
    for (let i = 0; i < 4; i++)
      box(M, F, -0.95, 0.95, 0.43, 0.465, -0.24 + i * 0.115, -0.15 + i * 0.115, MAT.wood, '#56624c', true);
    for (let i = 0; i < 3; i++)
      bar(
        M,
        F,
        [-0.95, 0.56 + i * 0.13, -0.26 - i * 0.035],
        [0.95, 0.56 + i * 0.13, -0.26 - i * 0.035],
        0.07,
        MAT.plain,
        '#56624c',
      );
  });
  const bl = D.benches.map(([x, v]) => {
    let s = [0, 0],
      d = 1e9;
    for (const q of D.squares) {
      const e = Math.hypot(q[2][0] - x, q[2][1] - v);
      if (e < d) {
        d = e;
        s = q[2];
      }
    }
    return at(x, v, Math.atan2(s[0] - x, -(s[1] - v)));
  });
  for (const q of D.squares)
    if (/Square/.test(q[0]) && q[0] !== 'Monterey Square')
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.283 + 0.3,
          r = i % 2 ? 11 : 17,
          x = q[2][0] + Math.cos(a) * r,
          v = q[2][1] + Math.sin(a) * r;
        bl.push(at(x, v, Math.atan2(-Math.cos(a), Math.sin(a))));
      }
  const F = D.fountain;
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * 6.283;
    bl.push(at(F[0] + Math.cos(a) * 15.6, F[1] + Math.sin(a) * 15.6, Math.atan2(-Math.cos(a), Math.sin(a))));
  }
  for (let v = -150; v > -715; v -= 17)
    if (Math.abs(v - F[1]) > 22 && Math.abs(v + 479) > 9) for (const s of [-1, 1]) bl.push(at(F[0] + s * 6.2, v, -s * 1.5708));
  out.push(...duo(bench, PR.benchHi(), bl, 30));
  D.seats = bl;
  const bin = mk((M) => {
      lathe(
        M,
        0,
        0,
        0,
        [
          [0.24, 0.05],
          [0.27, 0.85],
          [0.3, 0.88],
          [0.22, 1.02],
          [0.001, 1.05],
        ],
        12,
        MAT.iron,
        '#26352f',
      );
    }),
    bi = D.bins.map((b) => at(...b));
  D.lamps.forEach((l, i) => {
    if (i % 7 === 3) bi.push(at(l[0] + 0.9, l[1] + 0.3));
  });
  out.push(...duo(bin, PR.binHi(), bi, 26));
  const hyd = mk((M) => {
      lathe(
        M,
        0,
        0,
        0,
        [
          [0.16, 0],
          [0.16, 0.06],
          [0.11, 0.08],
          [0.11, 0.52],
          [0.14, 0.55],
          [0.12, 0.68],
          [0.001, 0.76],
        ],
        10,
        MAT.paint,
        '#c9a227',
      );
      bar(M, up('S'), [-0.2, 0.42, 0], [0.2, 0.42, 0], 0.1, MAT.paint, '#c9a227');
    }),
    met = mk((M) => {
      bar(M, up('S'), [0, 0, 0], [0, 1.1, 0], 0.05, MAT.iron, '#7b8285');
      box(M, up('S'), -0.09, 0.09, 1.1, 1.42, -0.06, 0.06, MAT.iron, '#42494c', true);
    });
  const hs = [],
    ms = [];
  D.cars.forEach((c, i) => {
    const e = D.lamps.length ? (gy(c[0], 0), 1) : 1;
    if (i % 3 === 0 && c[1] > -130) {
      const o = D.walkSide(c[0], c[1]);
      if (o) (i % 21 === 0 ? hs : ms).push(at(o[0], o[1]));
    }
  });
  if (hs.length) out.push(...duo(hyd, PR.hydHi(), hs, 24));
  if (ms.length) out.push(...duo(met, PR.meterHi(), ms, 24));
  const stop = mk((M) => {
    bar(M, up('S'), [0, 0, 0], [0, 2.5, 0], 0.06, MAT.iron, '#8a9194');
    const R = 0.38,
      p = (r, d, f) =>
        Array.from({ length: 8 }, (_, i) => {
          const a = ((i + 0.5) / 8) * 6.283 * f;
          return [Math.cos(a) * r, 2.45 + Math.sin(a) * r, d];
        });
    M.poly(p(R, 0.05, 1), null, MAT.paint, A.col('#e9e6df'));
    M.poly(p(R * 0.9, 0.056, 1), null, MAT.paint, A.col('#a01822'));
    M.poly(p(R, 0.04, -1), null, MAT.iron, A.col('#8a9194'));
    box(M, up('S'), -0.24, 0.24, 2.38, 2.52, 0.05, 0.062, MAT.paint, '#e9e6df');
  });
  out.push(
    inst(
      stop,
      D.stopSigns.map((s) => at(s[0], s[1], s[2])),
    ),
  );
  return out;
}

// ---------- painted lines, kerbs
export function streets(D, gy) {
  const M = new Mesh();
  M.id = 2045;
  M.base = 0;
  const F = { o: [0, 0, 0], a: [1, 0, 0], n: [0, 0, 1] };
  for (const R of D.kerbs)
    for (let i = 0; i < R.length - 1; i++) {
      const [a, b] = R[i],
        [c, d] = R[i + 1],
        L = Math.hypot(c - a, d - b);
      if (L < 0.15 || Math.max(Math.abs(a), Math.abs(c)) > 345.5 || Math.max(b, d) > 1263.5 || Math.min(b, d) < -775.5) continue;
      const n = Math.max(1, Math.ceil(L / 14));
      for (let j = 0; j < n; j++) {
        const q = (t) => {
          const x = a + (c - a) * t,
            z = -(b + (d - b) * t);
          return [x, gy(x, z) + 0.035, z];
        };
        bar(M, F, q(j / n), q((j + 1) / n), 0.17, MAT.stone, '#a9a49a');
      }
    }
  const kerb = archMesh(M, false);
  const P = [],
    C = [],
    quad = (a, b, w, c, y = 0.022) => {
      const dx = b[0] - a[0],
        dv = b[1] - a[1],
        l = Math.hypot(dx, dv) || 1,
        n = Math.max(1, Math.ceil(l / 6));
      const px = ((-dv / l) * w) / 2,
        pv = ((dx / l) * w) / 2;
      for (let i = 0; i < n; i++) {
        const e = [i / n, (i + 1) / n].map((t) => [a[0] + dx * t, a[1] + dv * t]),
          V = [
            [e[0][0] + px, e[0][1] + pv],
            [e[0][0] - px, e[0][1] - pv],
            [e[1][0] - px, e[1][1] - pv],
            [e[1][0] + px, e[1][1] + pv],
          ].map(([x, v]) => [x, gy(x, -v) + y, -v]);
        for (const k of [0, 1, 2, 0, 2, 3]) {
          P.push(...V[k]);
          C.push(...c);
        }
      }
    },
    W = [0.62, 0.61, 0.57],
    Y = [0.66, 0.43, 0.06];
  for (const [a, b] of D.cross) {
    const d = [b[0] - a[0], b[1] - a[1]],
      l = Math.hypot(...d),
      u0 = [d[0] / l, d[1] / l],
      n = [-u0[1], u0[0]];
    const s = Math.min(1.5, l * 0.15);
    if (l > 7)
      for (let t = s; t < l - s; t += 1.25) {
        const p = [a[0] + u0[0] * t, a[1] + u0[1] * t];
        quad([p[0] - n[0] * 1.3, p[1] - n[1] * 1.3], [p[0] + n[0] * 1.3, p[1] + n[1] * 1.3], 0.5, W);
      }
  }
  for (const b of D.bars || []) quad([b[0], b[1]], [b[2], b[3]], 0.42, W);
  for (const b of D.bays || []) quad([b[0], b[1]], [b[2], b[3]], 0.1, W, 0.026);
  for (const [x, v] of D.mh) {
    if (Math.abs(x) > 346 || v < -776 || v > 1190) continue;
    const y = gy(x, -v) + 0.024;
    for (const [r0, r1, c] of [
      [0, 0.3, [0.06, 0.058, 0.056]],
      [0.3, 0.36, [0.025, 0.025, 0.026]],
      [0.36, 0.43, [0.085, 0.08, 0.075]],
    ])
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.2832,
          b = ((i + 1) / 18) * 6.2832,
          q = (t, r) => [x + Math.cos(t) * r, y, -v - Math.sin(t) * r];
        for (const t of [q(a, r0), q(a, r1), q(b, r1), q(a, r0), q(b, r1), q(b, r0)]) {
          P.push(...t);
          C.push(...c);
        }
      }
  }
  for (const e of D.net.e) {
    const len = e.len,
      tr = 10;
    if (len < 26) continue;
    const line = (off, c, dash) => {
      for (let s = tr; s < len - tr; s += dash ? 9 : 6) {
        const a = D.along(e, s, off),
          b = D.along(e, Math.min(len - tr, s + (dash ? 3 : 6)), off);
        quad(a, b, 0.12, c);
      }
    };
    if (e.k === 2 && e.o) line(0, W, 1);
    else if (e.k && !e.o) {
      line(-0.12, Y);
      line(0.12, Y);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const nn = new Float32Array(P.length);
  for (let i = 1; i < nn.length; i += 3) nn[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  const m = patch(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      transparent: true,
    }),
    (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${NOISE}\nvarying vec3 vW;uniform float uWet,uNight,uXray;uniform sampler2D tLamp,tSky;`,
        )
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.a=(.45+.5*smoothstep(.2,.6,fb(vW.xz*1.7)))*(1.-uXray);diffuseColor.rgb*=1.-.3*uWet;',
        )
        .replace('#include <emissivemap_fragment>', '')
        .replace('#include <aomap_fragment>', '');
    },
  );
  const o = new THREE.Mesh(g, m);
  o.receiveShadow = true;
  o.renderOrder = 2;
  return [kerb, o];
}

export function groundMesh(G, gy) {
  const g = new THREE.PlaneGeometry(EW, (G.h - 1) * G.step, G.w - 1, G.h - 1);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -EX[1] - ((G.h - 1) * G.step) / 2);
  const p = g.attributes.position,
    h = b64(G.g, Int16Array);
  for (let i = 0; i < p.count; i++) {
    const c = i % G.w,
      r = G.h - 1 - Math.floor(i / G.w);
    p.setY(i, h[r * G.w + c] / 1000);
  }
  g.computeVertexNormals();
  const m = patch(
    Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.95, transparent: true }), { userData: { rx: 1 } }),
    (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${NOISE}\nuniform float uWet,uNight,uXray,uMonth,uPud;uniform sampler2D tGround,tSky,tLamp,tZone;varying vec3 vW;float gR;float gSk;vec3 gE;float gBump;float gPud;float gTx;uniform float uTime,uRainA;vec2 ring(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float h=h21(i),t=fract(uTime*(1.1+h*.5)+h);vec2 o=(vec2(h21(i+3.),h21(i+9.))-.5)*.5;vec2 e=f-o;float d=length(e);return e/(d+.001)*sin((d-t*.46)*44.)*exp(-abs(d-t*.46)*20.)*(1.-t)*step(.25,h21(i+floor(uTime*(1.1+h*.5)+h)));}`,
        )
        .replace(
          '#include <color_fragment>',
          `
      vec2 uv=mapUv(vW),p=vec2(vW.x,-vW.z);if(p.y>1190.){vec2 qf=texture2D(tZone,uv).rb;if(min(qf.x,qf.y)>.5)discard;}/* quay flag */vec3 sd=(texture2D(tGround,uv).bgr-.5)*3.;float a1=length(fwidth(p));float aa=clamp(a1*.7,.02,.6);sd+=(vm(p*9.)-.5)*.05;vec3 w=smoothstep(-aa,aa,sd);float n1=fb(p*.35),n2=fb(p*3.1),n3=vm(p*17.);gBump=0.;w.g*=1.-w.r;w.b*=(1.-w.r)*(1.-w.g);
      float ds=distance(vW,cameraPosition),nr=(1.-smoothstep(7.,20.,ds))*(1.-smoothstep(.008,.03,a1));float ag=vm(p*64.),ag2=h21(mod(floor(p*95.),251.));vec3 asph=vec3(.098,.097,.096)*(.78+.4*n1)*(.9+.16*n3);asph*=mix(1.,.62+.62*ag+.35*step(.93,ag2),nr);
      {vec2 g=p/vec2(7.3,5.1)+vec2(0.,floor(p.x/7.3)*.37);vec2 id=floor(g);float h=h21(id+3.);vec2 e=abs(fract(g)-.5)-vec2(.2+.2*h21(id+8.),.16+.22*h);float bx=max(e.x*7.3,e.y*5.1);float pt=step(.72,h)*w.b;asph=mix(asph,vec3(.052,.052,.054)*(.75+.5*ag),pt*(1.-smoothstep(-.02,.02,bx))*.75);asph=mix(asph,vec3(.02),pt*(1.-smoothstep(.02,.05,abs(bx)))*.8);}
      float cg=smoothstep(.52,.7,fb(p*.055+11.))*w.b,ck=0.,c2=0.;if(cg>.01&&ds<45.){vec2 cp=p*.62+(vec2(vm(p*2.3),vm(p*2.3+40.))-.5)*.34;ck=(1.-smoothstep(.004,.016+aa*.25,vedge(cp)))*cg;c2=(1.-smoothstep(.006,.03,vedge(p*2.4+vm(p*4.)*.3)))*smoothstep(.62,.78,fb(p*.055+11.))*nr;}asph=mix(asph,vec3(.024,.024,.026),ck*.7*(1.-smoothstep(.04,.14,aa)));asph*=1.-.4*c2;asph*=1.-.35*smoothstep(.66,.82,fb(p*.7+31.))*smoothstep(.55,.8,vn(p*3.));asph*=1.+.14*smoothstep(.45,.7,fb(vec2(p.x*.07,p.y*.9)))-.24*smoothstep(1.,0.,sd.r);
      vec2 pb=p;float pdp=0.;if(w.g>.02&&ds<13.){vec3 V=normalize(cameraPosition-vW);vec2 dv=-vec2(V.x,-V.z)/max(V.y,.22)*.016;float lay=0.,hh=1.;for(int i=0;i<7;i++){vec2 f=vec2((pb.x)/.21+.5*mod(floor(pb.y/.105),2.),pb.y/.105);vec2 e=min(fract(f),1.-fract(f))*vec2(.21,.105);hh=1.-smoothstep(.003,.013,min(e.x,e.y))*(.86+.14*h21(floor(f)));if(lay>=hh)break;lay+=1./7.;pb+=dv/7.;}pdp=lay;pb=mix(p,pb,1.-smoothstep(9.,13.,ds));}
      vec2 zn=smoothstep(.42,.58,texture2D(tZone,uv).bg+(vm(p*6.)-.5)*.09);asph=mix(asph,vec3(.152,.149,.142)*(.74+.42*n1)*(.9+.2*n3)*mix(1.,.7+.5*ag,nr),zn.x*.85);vec4 b=bricks(pb,vec2(.21,.105),.012);vec3 bk=vec3(.34,.145,.095)*(.62+.72*b.y);bk=mix(bk,vec3(.2,.13,.11),step(.8,b.w)*.7);vec3 br=mix(vec3(.27,.135,.1),mix(vec3(.17,.14,.12),bk,b.x),b.z);br*=.78+.42*n1;br=mix(br,vec3(.13,.15,.08),smoothstep(.55,.85,n2)*(1.-b.x)*b.z*.5);
      vec2 q=p/1.35;vec2 fq=abs(fract(q)-.5),fw=fwidth(q);float jo=1.-smoothstep(.5-.012-max(fw.x,fw.y),.5-.004,max(fq.x,fq.y));vec3 con=vec3(.325,.305,.272)*(.74+.38*n1)*(.9+.18*n3)*(.86+.24*h21(floor(q)));con=mix(con,con*vec3(.8,.81,.8),smoothstep(.45,.7,fb(p*.21+5.))*.7);con*=mix(1.,.7+.3*jo,1.-smoothstep(.2,.8,max(fw.x,fw.y)));con=mix(con,con*vec3(.7,.72,.62),smoothstep(.55,.8,n2)*.4);
      if(uMat>.5){vec4 ta=mtl(p/3.1,2.),tb=mtl(p.yx/7.7,2.),tc=mtl(p/2.6,3.);asph*=mix(1.,dt(ta,.226)*sqrt(dt(tb,.226)),.85);con*=pow(dt(tc,.092),1.6)*(.86+.14*dt(mtl(p.yx/9.,3.),.092));gTx=ta.a*.012*w.b+tc.a*.003*w.r;}
      {vec2 cid=mod(floor(p*22.),251.);float pb1=h21(cid),pb2=vm(p*38.);vec3 gv=mix(vec3(.3,.265,.215),vec3(.2,.155,.105),smoothstep(.35,.7,fb(p*.5+4.)))*(.72+.42*n1)*mix(1.,.62+.5*pb1+.34*pb2,1.-smoothstep(.012,.05,a1));gv=mix(gv,vec3(.1,.13,.045),smoothstep(.6,.74,fb(p*1.1+17.))*.55);con=mix(con,gv,zn.y);jo*=1.-zn.y;}float sk=texture2D(tSky,uv).r;vec3 gr=mix(vec3(.085,.135,.034),vec3(.18,.2,.06),n2*.7)*(.66+.55*n3)*(.8+.4*n1);{float gn=1.-smoothstep(.01,.05,a1);float an=vm(p*1.7)*6.28;vec2 gd=vec2(cos(an),sin(an));float b1=vm(vec2(dot(p,gd)*26.,dot(p,vec2(-gd.y,gd.x))*120.)),b2=vm(vec2(dot(p,gd.yx)*115.,dot(p,vec2(-gd.x,gd.y))*24.));gr*=mix(1.,.55+.62*max(b1,b2)+.25*b1*b2,gn);gr=mix(gr,vec3(.3,.27,.12),smoothstep(.78,.95,b2)*.35*gn);}vec3 dirt=vec3(.17,.125,.08)*(.7+.6*n2);gr=mix(gr,dirt,(1.-smoothstep(.12,.36,sk))*.5+smoothstep(.62,.78,n1)*.3);vec2 lq=p*15.;vec2 li=mod(floor(lq),251.);float lh=h21(li);vec2 lo=fract(lq)-.5;float la=lh*40.;lo=vec2(lo.x*cos(la)-lo.y*sin(la),lo.x*sin(la)+lo.y*cos(la))*vec2(1.,2.3);float lf=step(.93,lh)*(1.-smoothstep(.3,.42,length(lo)))*(1.-smoothstep(.02,.07,aa));gr=mix(gr,vec3(.26,.18,.08),lf*.7);con=mix(con,vec3(.24,.16,.07),lf*step(sk,.55)*.6);
      if(uMat>.5){vec4 tg=mtl(p/2.3,4.);gr*=mix(1.,dt(tg,.244),.7);gTx+=tg.a*.02*clamp(1.-w.r-w.g-w.b,0.,1.);}
      {float cb=smoothstep(.42,.58,texture2D(tZone,uv).r+(vm(p*5.)-.5)*.07)*w.g;if(cb>.01&&uMat>.5){vec4 t=mtl(p/2.4,7.),t2=mtl(p.yx/6.1+.3,7.);vec3 st=t.rgb*1.15*mix(vec3(.8,.92,1.12),vec3(1.05,.95,.82),fb(p*.6))*(.7+.45*n1);st*=.75+.35*dt(t2,.174);br=mix(br,st,cb);pdp*=1.-cb;gTx+=t.a*.05*cb;b.x=mix(b.x,0.,cb);}}
      vec3 gwn=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz);float slp=(1.-smoothstep(.68,.84,gwn.y));
      float g=clamp(1.-w.r-w.g-w.b,0.,1.);vec3 c=con*w.r+br*w.g+asph*w.b+gr*g;c*=1.-.4*pdp*w.g;if(slp>.01&&uMat>.5){vec2 sq=vec2(abs(gwn.x)>abs(gwn.z)?p.y:p.x,vW.y*1.05);vec4 t=mtl(sq/2.7,8.);vec3 ws=t.rgb*mix(vec3(.62,.66,.68),vec3(.82,.72,.6),fb(sq*.4))*(.7+.4*fb(sq*1.7));ws=mix(ws,vec3(.07,.1,.03),smoothstep(.5,.75,fb(sq*.8+9.))*.6);c=mix(c,ws,slp);gTx=mix(gTx,t.a*.06,slp);}gBump=gTx+b.x*b.z*.006*w.g+(ag*.0035+c2*-.006-ck*.004)*w.b*nr+n3*.0012*w.r-jo*0.;
      float hard=1.-g,lw=fb(p*.22+9.)+.1*fb(p*.9+3.)-.05,gut=w.b*(1.-smoothstep(.35,1.35,sd.b))*.16,lv=.6-.3*uPud,pud=max(smoothstep(lv,lv+.1,lw+gut),smoothstep(.62,.95,uPud+lw*.3)*w.b*.85)*hard*smoothstep(0.,.08,uPud+uWet*.05);c*=1.-uWet*(.38+.12*pud);gR=mix(mix(.95,mix(.86,.66,w.b*(.5+.5*ag)),hard),mix(.34,.035,smoothstep(.25,.8,pud)),max(uWet,min(1.,uPud*3.)*pud)*hard);gPud=pud*max(uWet,min(1.,uPud*3.));c=mix(c,c*.55+vec3(.012,.013,.013),gPud*.6);gBump*=1.-.9*gPud;
      gSk=clamp(sk*1.55+.08,.16,1.);gE=vec3(0.);
      vec2 ed=smoothstep(vec2(0.),vec2(.004,.0015),uv)*smoothstep(vec2(0.),vec2(.004,.0015),1.-uv);c=mix(vec3(.13,.145,.08),c,ed.x*ed.y);
      diffuseColor.rgb=c;diffuseColor.a=1.-uXray*.86;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n' +
            BUMP +
            `if(gPud>.05&&uRainA>.02){vec2 p=vW.xz;vec2 r=ring(p*3.1)+ring(p*4.7+7.)*.8+ring(p*7.3+2.)*.5;normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz*.3*uRainA*gPud*(1.-smoothstep(12.,30.,distance(vW,cameraPosition))));}`,
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(.72,1.,gSk);');
    },
  );
  const o = new THREE.Mesh(g, m);
  o.receiveShadow = true;
  o.renderOrder = 1;
  return o;
}

// ---------- planting
const SWAY = `uniform vec4 uHit;vec3 sway(vec3 p,float r,float k){float t=uTime;vec2 hq=p.xz-uHit.xy;float ha=max(0.,t-uHit.z),hk=uHit.w*exp(-dot(hq,hq)*.035)*exp(-ha*2.2);vec3 hv=hk>.002?vec3(sin(ha*24.+r*9.),.35*sin(ha*33.+r*4.),cos(ha*21.+r*5.))*hk:vec3(0.);return hv+vec3(sin(t*1.1+p.x*.22+r*6.)+.5*sin(t*2.7+p.z*.5),0.,cos(t*.9+p.z*.2+r*5.))*k*uWind;}`;
export const palmH = (t) => Math.max(2.4, Math.min(13, (t[6] > 3 ? t[6] : t[5] || 6) - 1.1));
const cross = () => {
  const a = [],
    uv = [];
  for (const k of [0, 1]) {
    const f = (x, y) => (k ? [0, y, x] : [x, y, 0]),
      c = [
        [-0.5, -0.5],
        [0.5, -0.5],
        [0.5, 0.5],
        [-0.5, 0.5],
      ];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      a.push(...f(...c[i]));
      uv.push(c[i][0] + 0.5, c[i][1] + 0.5);
    }
  }
  return [a, uv];
};
export function foliage(T, D, gy, full, SP) {
  // every clump sits on a laser return; fewer, larger clumps far away
  const ATLAS = SP.map,
    PRE = T.pre,
    p = b64(T.pb || '', Int16Array),
    own = b64(T.own || '', Int16Array),
    hg = b64(T.h || '', Uint8Array),
    EV = /Holly|laurel|Citrus|Lorap/i,
    G = 56,
    C = {},
    X = {};
  let sd = 9;
  const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    get = (o, x, z, g) => {
      const k = Math.floor(x / g) + ',' + Math.floor(z / g);
      return o[k] || (o[k] = []);
    };
  const put = (x, y, z, s, t, k, id = 0) => {
    const cx = t[0],
      cz = -t[1],
      h = Math.max(t[6], 3),
      cy = t[2] + h * 0.52,
      R = Math.max(1.5, t[7]);
    const n = [(x - cx) / R, ((y - cy) / (h * 0.5)) * 0.9 + 0.25, (z - cz) / R],
      l = Math.hypot(...n) || 1;
    get(C, x, z, G).push([
      x,
      y,
      z,
      n[0] / l,
      n[1] / l,
      n[2] / l,
      s,
      r(),
      Math.min(1, l),
      k * Math.min(1, Math.max(0.45, (y - t[2] - 0.6) / 4)),
      id,
    ]);
  };
  const SK = TINY ? 5 : LITE ? 3 : 1,
    BG = TINY ? 1.75 : LITE ? 1.45 : 1;
  for (let i = 0; i < T.n; i += SK) {
    const t = T.trees[own[i]];
    let s = t[3];
    if (s === 2) continue;
    if (s === 4 && EV.test(t[8])) s = 5;
    const x = p[i * 3] / 40,
      z = -p[i * 3 + 1] / 30 - 244,
      y = p[i * 3 + 2] / 40,
      iw = Math.abs(x) < 128 && z > -150 && z < 150,
      k = (iw ? 1 : 1.42) * BG;
    put(x, y, z, s, t, k, own[i] + 1);
    if (s !== 1 && r() < (iw ? 0.5 : 0.75)) put(x + (r() - 0.5) * 1.7, y - r() * 1.1, z + (r() - 0.5) * 1.7, s, t, k, own[i] + 1);
    if (s === 0 && t[4] > 12 && hg[i] / 8 < t[6] * 0.74 && r() < (iw ? 0.16 : 0.34))
      y - t[2] > 4.6 && get(X, x, z, 84).push(x, y - 0.2, z, r());
  }
  for (const [ti, t] of PRE ? [] : T.trees.entries())
    if (t[7] === 0 && t[3] !== 2) {
      const h = Math.max(2.5, t[6] || t[5] || 4),
        f = [...t];
      f[6] = h;
      f[7] = h * 0.28;
      for (let i = 0; i < 22; i++) {
        const a = r() * 6.28,
          q = Math.sqrt(r()) * h * 0.24;
        put(
          t[0] + Math.cos(a) * q,
          t[2] + h * (0.45 + r() * 0.55),
          -t[1] + Math.sin(a) * q,
          t[3] === 4 && EV.test(t[8]) ? 5 : t[3],
          f,
          1,
          ti + 1,
        );
      }
    }
  const bush = (x, v, R, sp, up = 0) => {
    const y = gy(x, -v) + up;
    for (let i = 0; i < 30 * R * R + 16; i++) {
      const a = r() * 6.28,
        q = Math.pow(r(), 0.42) * R * 0.92,
        h = R * Math.max(0.16, (0.18 + 1.02 * r()) * Math.sqrt(Math.max(0.08, 1 - ((q * q) / R / R) * 0.82))),
        cc = get(C, x, -v, G),
        nx = (Math.cos(a) * q) / R,
        nz = (Math.sin(a) * q) / R;
      cc.push([
        x + Math.cos(a) * q,
        y + h,
        -v + Math.sin(a) * q,
        nx * 1.3,
        0.15 + (h / R) * 0.8,
        nz * 1.3,
        sp,
        r(),
        0.3 + (0.75 * h) / (R * 1.2),
        0.5,
      ]);
    }
  };
  if (!PRE) for (const b of D.bushes) bush(...b);
  if (!LITE) {
    const H = new Map(),
      k = (x, y, z) => (Math.floor(x / 1.5) + 400) * 4e6 + (Math.floor(z / 1.5) + 900) * 2000 + Math.floor(y / 1.5) + 30;
    for (const l of Object.values(C))
      for (const q of l) {
        const h = k(q[0], q[1], q[2]);
        H.set(h, (H.get(h) || 0) + 1);
      }
    for (const l of Object.values(C)) {
      let j = 0;
      for (const q of l) {
        let n = 0;
        for (let a = -1; a < 2; a++)
          for (let b = -1; b < 2; b++)
            for (let c = -1; c < 2; c++) n += H.get(k(q[0] + a * 1.5, q[1] + b * 1.5, q[2] + c * 1.5)) || 0;
        if (LITE || n > 11 || q[6] > 5.5 || (q[6] > 0.5 && q[6] < 1.5)) l[j++] = q;
      }
      l.length = j;
    }
    for (const key in X) {
      const l = X[key],
        o = [];
      for (let i = 0; i < l.length; i += 4) {
        let n = 0;
        for (let a = -1; a < 2; a++)
          for (let b = -1; b < 2; b++)
            for (let c = -1; c < 2; c++) n += H.get(k(l[i] + a * 1.5, l[i + 1] + b * 1.5, l[i + 2] + c * 1.5)) || 0;
        if (LITE || n > 12) o.push(l[i], l[i + 1], l[i + 2], l[i + 3]);
      }
      X[key] = o;
    }
  }
  const [a, uv] = cross(),
    pos = new THREE.Float32BufferAttribute(a, 3),
    nor = new THREE.Float32BufferAttribute(
      a.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
    uva = new THREE.Float32BufferAttribute(uv, 2);
  const HEAD = `${FELL}attribute float iT;attribute vec3 iP;attribute vec4 iN;attribute vec4 iS;attribute float iR;uniform float uTime,uWind,uMonth,uDens;uniform vec3 uEye;varying vec4 vS;varying vec3 vT3,vB3;${SWAY}
  float season(float s){float m=uMonth;if(s<.5||s>4.5||abs(s-3.)<.5)return 1.;return smoothstep(3.,4.2,m)*(1.-smoothstep(10.8,12.,m));}`;
  const POS = `float dd=distance(iP,uEye),lod=clamp(1.12-(dd-40.)/190.,.13,1.)*uDens;float sz=(iS.x<.5?1.95:iS.x<1.5?1.3:iS.x<3.5?1.75:iS.x>5.5?1.2:1.8)*(.78+.44*iS.y)*season(iS.x)*iS.w*(1./sqrt(max(lod,.16)))*(1.-smoothstep(lod-.05,lod,iR))*(iS.x>5.5?smoothstep(.15,.6,dd):smoothstep(.9,3.2,dd));float an=iS.y*6.283,cn=cos(an),sn=sin(an);float tl=(fract(iS.y*7.)-.5)*1.3,ct=cos(tl),st=sin(tl);mat3 Mx=mat3(vec3(cn,-sn*st,sn*ct),vec3(0.,ct,st),vec3(-sn,-cn*st,cn*ct));vec3 tl0=abs(position.z)>.01?vec3(0.,0.,1.):vec3(1.,0.,0.);vec3 bow=cross(tl0,vec3(0.,1.,0.));vec3 transformed=iP+Mx*((position+bow*(.16-dot(position,position)*.5))*sz)+sway(iP,iS.y,.05)+vec3(0.,1.,0.)*sin(uTime*(2.+iS.y*2.)+iP.x*3.+position.x*4.)*.012*uWind;vS=iS;vT3=Mx*tl0;vB3=Mx*vec3(0.,1.,0.);`;
  const UVX = `#include <uv_vertex>\n{float s=iS.x,h=fract(iS.y*13.7);vec2 q=s<.5?vec2(floor(h*3.),0.):s<1.5?vec2(h<.72?0.:1.,1.):s<3.5?vec2(h<.8?2.:3.,1.):s<4.5?vec2(h<.5?0.:1.,2.):s<5.5?(h<.5?vec2(3.,0.):vec2(2.,3.)):vec2(h<.55?2.:3.,2.);vec2 c=fract(iS.y*31.)<.5?vec2(1.-uv.x,uv.y):uv;vMapUv=(q+.012+c*.976)*.25;}`;
  const m = patch(
    new THREE.MeshLambertMaterial({
      userData: { ch: 1, k: 'leaf' },
      map: ATLAS,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      alphaToCoverage: full,
    }),
    (s) => {
      s.uniforms.tNrm = { value: SP.nrm };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${HEAD}\nvarying vec3 vW;varying float vIn;`)
        .replace('#include <uv_vertex>', UVX)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(iN.xyz+vec3(0.,.15,0.));')
        .replace('#include <begin_vertex>', POS + 'transformed+=fellC(iP,iT)-iP;vW=transformed;vIn=iS.z;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${NOISE}\nvarying vec4 vS;varying vec3 vT3,vB3;varying vec3 vW;varying float vIn;uniform float uMonth,uNight,uWet;uniform sampler2D tNrm;vec3 gLf;float gAo,gGl,gTh;`,
        )
        .replace(
          '#include <normal_fragment_begin>',
          FLAT + '\nvec3 clN=normal;normal=normalize(normal*.8+(viewMatrix*vec4(gLf,0.)).xyz*.95);',
        )
        .replace(
          '#include <map_fragment>',
          `vec4 tx=texture2D(map,vMapUv);float ta=max(tx.a,.02);vec3 k=tx.rgb/ta;{vec2 dd=fwidth(vMapUv)*2048.;tx.a*=1.+.42*max(0.,log2(max(dd.x,dd.y)));}
      {vec3 q=texture2D(tNrm,vMapUv).rgb/ta*2.-1.;float fc=gl_FrontFacing?1.:-1.;gLf=normalize(vT3*q.x+vB3*q.y+cross(vT3,vB3)*max(q.z,.12)*fc);}
      float tn=k.r,fl=step(.78,k.g),wd=step(.3,k.g)*(1.-fl),yg=vn(vW.xz*.11+vS.y*2.)*.6+vS.y*.4;gGl=.5;gTh=1.;
      vec3 a=vec3(.05,.085,.022),b=vec3(.135,.19,.05);if(vS.x>.5&&vS.x<1.5){a=vec3(.075,.135,.03);b=vec3(.2,.29,.075);gGl=.3;}else if(vS.x>2.5&&vS.x<3.5){a=vec3(.022,.058,.018);b=vec3(.07,.135,.036);gGl=1.;gTh=.45;}else if(vS.x>3.5&&vS.x<4.5){a=vec3(.075,.14,.03);b=vec3(.215,.31,.075);gGl=.35;}else if(vS.x>4.5&&vS.x<5.5){a=vec3(.03,.07,.02);b=vec3(.09,.15,.04);gGl=.9;gTh=.5;}else if(vS.x>5.5){a=vec3(.04,.085,.022);b=vec3(.13,.21,.055);gGl=.35;}
      vec3 c=mix(a,b,tn*tn*(.55+.65*yg));c=mix(c,vec3(.3,.27,.06)*tn,step(.955,fract(tn*57.+vS.y*9.))*.7);if(vS.x>3.5&&vS.x<4.5){float f=smoothstep(9.6,11.2,uMonth);c=mix(c,mix(vec3(.45,.13,.03),vec3(.6,.36,.06),fract(vS.y*5.+tn))*(.45+.75*tn),f);}
      if(vS.x<.5){float f=smoothstep(2.4,3.2,uMonth)*(1.-smoothstep(4.2,5.4,uMonth));c=mix(c,c*vec3(1.35,1.3,.85),f*tn);}
      c=mix(c,vec3(.13,.095,.065)*(.6+.6*tn),wd);
      if(vS.x>5.5){float f=smoothstep(2.2,3.,uMonth)*(1.-smoothstep(4.4,5.3,uMonth));vec3 fc=vS.x>6.5?mix(vec3(.62,.58,.52),vec3(.86,.83,.8),tn):mix(vec3(.5,.045,.2),mix(vec3(.82,.13,.42),vec3(.9,.42,.62),vS.y),tn);c=mix(c,fc,fl*step(.0,f-.02)*smoothstep(0.,.1,f-fract(vS.y*17.+floor(tn*5.)*.2)*.9));}
      else if(vS.x>.5&&vS.x<1.5){float f=smoothstep(5.4,6.6,uMonth)*(1.-smoothstep(8.6,9.8,uMonth));c=mix(c,mix(vec3(.55,.06,.24),vec3(.84,.42,.58),vS.y)*(.45+.65*tn),fl*f);}
      else if(fl>.5&&vS.x>2.5)c=mix(c,vec3(.8,.77,.68)*(.6+.45*tn),smoothstep(4.4,5.2,uMonth)*(1.-smoothstep(6.6,7.6,uMonth)));
      gAo=mix(.5,1.,k.b)*mix(.66,1.,smoothstep(.05,.9,vIn));c*=1.-.25*uWet;gGl*=1.+1.6*uWet;diffuseColor=vec4(diffuseColor.rgb*c*(vS.x>5.5?1.2:vS.x<.5?1.6:1.85),tx.a);`,
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\n{vec3 Ls=directionalLights[0].direction,Vs=normalize(vViewPosition);float nl=dot(normal,Ls),bk=pow(max(0.,dot(-Vs,Ls)),2.5),tr=max(0.,-nl)*.75+max(0.,.35-abs(nl))*.5;reflectedLight.directDiffuse*=mix(.45,1.,gAo);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.02,1.06,.36)*directLight.color*gTh*gAo*(tr*.36+bk*.36);vec3 Hs=normalize(Ls+Vs);float nh=max(0.,dot(normal,Hs));reflectedLight.directDiffuse+=directLight.color*vec3(.9,1.,.85)*pow(nh,38.)*gGl*gAo*.16*step(0.,nl);float fr=pow(1.-abs(dot(normal,Vs)),4.);reflectedLight.indirectDiffuse*=gAo;reflectedLight.indirectDiffuse+=gi(rtP,(vec4(reflect(-Vs,normal),0.)*viewMatrix).xyz)*fr*gGl*gAo*.12;}\n#endif`,
        );
    },
  );
  const d = patch(
    new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: ATLAS, alphaTest: 0.42, side: THREE.DoubleSide }),
    (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${HEAD}`)
        .replace('#include <uv_vertex>', UVX)
        .replace('#include <begin_vertex>', POS + 'transformed+=fellC(iP,iT)-iP;');
    },
  );
  foliage.kit = { m, d, pos, nor, uva };
  const out = [],
    sh = (l) => {
      for (let i = l.length - 1; i > 0; i--) {
        const j = (r() * (i + 1)) | 0;
        [l[i], l[j]] = [l[j], l[i]];
      }
      return l;
    };
  let count = 0;
  for (const l of PRE ? PRE.leaves : Object.values(C)) {
    let P, N, S, I;
    if (PRE) ({ P, N, S, I } = l);
    else {
      if (!l.length) continue;
      sh(l);
      const n = l.length;
      P = new Float32Array(n * 3);
      N = new Int8Array(n * 4);
      S = new Float32Array(n * 4);
      I = new Float32Array(n);
      l.forEach((q, i) => {
        P.set([q[0], q[1], q[2]], i * 3);
        N.set([q[3] * 127, q[4] * 127, q[5] * 127], i * 4);
        S.set([q[6], q[7], q[8], q[9]], i * 4);
        I[i] = q[10] || 0;
      });
      globalThis.BAKE?.leaves.push({ P, N, S, I });
    }
    const n = I.length,
      K = new Float32Array(n);
    let cx = 0,
      cy = 0,
      cz = 0;
    for (let i = 0; i < n; i++) {
      K[i] = i / n;
      cx += P[i * 3];
      cy += P[i * 3 + 1];
      cz += P[i * 3 + 2];
    }
    count += n;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', pos);
    g.setAttribute('normal', nor);
    g.setAttribute('uv', uva);
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 3));
    g.setAttribute('iN', new THREE.InstancedBufferAttribute(N, 4, true));
    g.setAttribute('iS', new THREE.InstancedBufferAttribute(S, 4));
    g.setAttribute('iR', new THREE.InstancedBufferAttribute(K, 1));
    g.setAttribute('iT', new THREE.InstancedBufferAttribute(I, 1));
    g.instanceCount = n;
    g.boundingSphere = new THREE.Sphere(V3(cx / n, cy / n, cz / n), 48);
    const o = new THREE.Mesh(g, m);
    o.customDepthMaterial = d;
    o.castShadow = o.receiveShadow = true;
    o.userData = { n, c: g.boundingSphere.center };
    out.push(o);
  }
  for (const l of Object.values(C)) l.length = 0;
  // Past 230 m every clump is down to its thinnest, so whole neighbourhoods of them are drawn in one go
  const REG = new Map();
  for (const o of out) {
    const k = Math.floor(o.userData.c.x / 340) + ',' + Math.floor(o.userData.c.z / 340);
    if (!REG.has(k)) REG.set(k, []);
    REG.get(k).push(o);
  }
  const wide = [...REG.values()].map((L) => {
    const Q = [],
      A = { iP: 3, iN: 4, iS: 4, iR: 1, iT: 1 },
      box = new THREE.Box3();
    L.forEach((o, j) => {
      const m = Math.ceil(o.userData.n * 0.13);
      for (let i = 0; i < m; i++) Q.push([j, i, (i + 0.5) / m]);
      box.expandByPoint(o.userData.c);
    });
    Q.sort((a, b) => a[2] - b[2]);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', pos);
    g.setAttribute('normal', nor);
    g.setAttribute('uv', uva);
    for (const k in A) {
      const w = A[k],
        a = new L[0].geometry.attributes[k].array.constructor(Q.length * w);
      Q.forEach(([j, i], q) => {
        const s = L[j].geometry.attributes[k].array;
        for (let e = 0; e < w; e++) a[q * w + e] = s[i * w + e];
      });
      g.setAttribute(k, lose(new THREE.InstancedBufferAttribute(a, w, k === 'iN')));
    }
    g.instanceCount = Q.length;
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    g.boundingSphere.radius += 48;
    const o = new THREE.Mesh(g, m);
    o.customDepthMaterial = d;
    o.castShadow = o.receiveShadow = true;
    o.userData = { n: Q.length, L, on: null };
    return o;
  });
  // Spanish moss, live oaks only
  const ma = [],
    mu = [];
  for (const k of [0, 1]) {
    const c = [
      [-0.5, -1],
      [0.5, -1],
      [0.5, 0],
      [-0.5, 0],
    ];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [x, y] = c[i];
      ma.push(k ? 0 : x, y, k ? x : 0);
      mu.push(x + 0.5, y + 1);
    }
  }
  const mm = patch(
    new THREE.MeshLambertMaterial({
      userData: { ch: 1 },
      map: ATLAS,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      alphaToCoverage: full,
    }),
    (s) => {
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${FELL}attribute vec4 iM;uniform float uTime,uWind;varying float vR;varying vec3 vW;${SWAY}`,
        )
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(vec2(fract(iM.w*9.)<.55?0.:1.,3.)+.01+uv*.98)*.25;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
        .replace(
          '#include <begin_vertex>',
          `float an=iM.w*6.283;vec3 lp=position*vec3(.8+.7*iM.w,1.1+2.2*fract(iM.w*5.),.8+.7*iM.w);lp=vec3(lp.x*cos(an)-lp.z*sin(an),lp.y,lp.x*sin(an)+lp.z*cos(an));vec3 transformed=iM.xyz+lp+sway(iM.xyz,iM.w,.16)*(-position.y)*(-position.y)+fellM(iM.xyz)-iM.xyz;vR=iM.w;vW=transformed;`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${NOISE}\nvarying float vR;varying vec3 vW;uniform float uNight,uWet;vec3 lE;`,
        )
        .replace('#include <normal_fragment_begin>', FLAT)
        .replace(
          '#include <map_fragment>',
          'vec4 tx=texture2D(map,vMapUv);float ta=max(tx.a,.02);{vec2 dd=fwidth(vMapUv)*2048.;tx.a*=1.+.2*max(0.,log2(max(dd.x,dd.y)));}vec3 c=mix(vec3(.15,.165,.125),vec3(.35,.375,.3),tx.r/ta*(.55+.5*vR))*mix(.6,1.1,tx.b/ta)*vec3(1.1,1.02,.76);diffuseColor=vec4(diffuseColor.rgb*c*(1.-.35*uWet),tx.a);lE=vec3(0.);',
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=lE;')
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\n{float bk=pow(max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction)),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*bk*.26;}\n#endif`,
        );
    },
  );
  const mp = new THREE.Float32BufferAttribute(ma, 3),
    mn = new THREE.Float32BufferAttribute(
      ma.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
    mv = new THREE.Float32BufferAttribute(mu, 2);
  foliage.kit.moss = { mm, mp, mn, mv };
  if (globalThis.BAKE) BAKE.moss = Object.entries(X).map(([k, l]) => [k, new Float32Array(l)]);
  const moss = (PRE ? PRE.moss : Object.entries(X)).map(([k, l]) => {
    const g = new THREE.InstancedBufferGeometry(),
      [x, z] = k.split(',').map(Number);
    g.setAttribute('position', mp);
    g.setAttribute('normal', mn);
    g.setAttribute('uv', mv);
    g.setAttribute('iM', new THREE.InstancedBufferAttribute(new Float32Array(l), 4));
    g.instanceCount = l.length / 4;
    g.boundingSphere = new THREE.Sphere(V3((x + 0.5) * 84, 8, (z + 0.5) * 84), 66);
    const o = new THREE.Mesh(g, mm);
    o.receiveShadow = true;
    o.userData.c = g.boundingSphere.center;
    return o;
  });
  return {
    leaves: [...out, ...wide],
    moss,
    count,
    lod(e, dens) {
      for (const o of wide) {
        const b = o.geometry.boundingSphere,
          on = b.center.distanceTo(e) - b.radius > (o.userData.on ? 236 : 250);
        o.geometry.instanceCount = Math.ceil(o.userData.n * dens);
        if (o.userData.on === on) continue;
        o.userData.on = on;
        if (on) o.layers.enable(0);
        else o.layers.disable(0);
        for (const c of o.userData.L) on ? c.layers.disable(0) : c.layers.enable(0);
      }
      for (const o of out) {
        const d = Math.max(0, o.userData.c.distanceTo(e) - 44),
          k = Math.min(1, Math.max(0.13, 1.12 - (d - 40) / 190)) * dens;
        o.geometry.instanceCount = Math.ceil(o.userData.n * Math.min(1, k));
      }
      for (const o of moss) o.visible = o.userData.c.distanceTo(e) < 330;
    },
  };
}
export function wood(T) {
  const PRE = T.pre,
    b = b64(T.b || '', Int16Array),
    C = {},
    S = 84,
    get = (x, z) => {
      const k = Math.floor(x / S) + ',' + Math.floor(z / S);
      return (
        C[k] ||
        (C[k] = [0, 1].map(() => [new Grow(), new Grow(Int8Array, 127), new Grow(Uint8Array, 255), new Grow(Uint16Array)]))
      );
    };
  const tube = ([P, N, K, I], k, A, B, r0, r1, c, id = 0) => {
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
      l = Math.hypot(...d) || 1,
      t = d.map((x) => x / l),
      s = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
    const m = Math.hypot(...u);
    u = u.map((x) => x / m);
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]],
      n = (i) => {
        const a = (i / k) * 6.2832;
        return [0, 1, 2].map((j) => u[j] * Math.cos(a) + v[j] * Math.sin(a));
      };
    for (let i = 0; i < k; i++) {
      const a = n(i),
        e = n(i + 1),
        q = (O, w, r) => [O[0] + w[0] * r, O[1] + w[1] * r, O[2] + w[2] * r],
        V = [
          [q(A, a, r0), a],
          [q(A, e, r0), e],
          [q(B, e, r1), e],
          [q(B, a, r1), a],
        ];
      for (const j of [0, 2, 1, 0, 3, 2]) {
        P.push(...V[j][0]);
        N.push(...V[j][1]);
        K.push(...c);
        I.push(id);
      }
    }
  };
  const E = [],
    nd = new Map(),
    ky = (p) => ((Math.round(p[0] * 40) + 40000) * 120000 + Math.round(p[2] * 40) + 60000) * 4000 + Math.round(p[1] * 40) + 1000,
    V = {
      d: (a, b) => {
        const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          l = Math.hypot(...d) || 1;
        return [d[0] / l, d[1] / l, d[2] / l, l];
      },
      n: (a, b, p = 1, q = 1) => {
        const d = [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q],
          l = Math.hypot(...d) || 1;
        return d.map((x) => x / l);
      },
    };
  const THIN = (LITE ? (TINY ? 0.11 : 0.07) : 0) * 1000;
  for (let i = 0; i < (PRE ? 0 : T.nb); i++) {
    if (b[i * 8 + 6] < THIN) continue;
    const o = i * 8,
      g = (j) => b[o + j] / 40,
      A = [g(0), g(2), (-g(1) * 4) / 3 - 244],
      B = [g(3), g(5), (-g(4) * 4) / 3 - 244],
      e = { A, B, r0: b[o + 6] / 1000, r1: b[o + 7] / 1000, d: V.d(A, B), a: ky(A), b: ky(B) };
    E.push(e);
    const q = nd.get(e.a);
    if (q) {
      if (!q.o || e.r0 > q.o.r0) q.o = e;
    } else nd.set(e.a, { o: e });
  }
  for (const e of E) {
    const q = nd.get(e.b);
    if (q) q.i = e;
    else nd.set(e.b, { i: e });
  }
  for (const e of E) {
    const q = nd.get(e.b);
    if (q.o) e.r1 = Math.max(q.o.r0, e.r1 * 0.9);
  }
  for (let z = 0; z < 3; z++)
    for (let i = E.length; i--;) {
      const e = E[i],
        q = nd.get(e.b);
      if (!q.o && e.d[3] > 2.7 && e.r0 < 0.13) {
        E.splice(i, 1);
        const p = nd.get(e.a);
        if (p && p.o === e) p.o = null;
      }
    }
  const limb = ([P, N, K, I], e) => {
    const S = nd.get(e.a),
      F = nd.get(e.b),
      L = e.d[3],
      t0 = S.i ? (S.o === e ? V.n(S.i.d, e.d) : V.n(S.i.d, e.d, 0.45, 0.8)) : e.d,
      t1 = F.o ? V.n(e.d, F.o.d) : e.d,
      big = e.r0 > 0.2,
      foot = !S.i && e.A[1] < e.B[1] && big,
      k = LITE ? (e.r0 > 0.25 ? 7 : e.r0 > 0.12 ? 4 : 3) : e.r0 > 0.25 ? 14 : e.r0 > 0.12 ? 8 : e.r0 > 0.075 ? 6 : 3,
      ts = LITE
        ? foot
          ? [0, 0.11, 0.4, 1]
          : e.r0 > 0.12
            ? [0, 0.5, 1]
            : [0, 1]
        : foot
          ? [0, 0.05, 0.11, 0.2, 0.34, 0.52, 0.76, 1]
          : e.r0 > 0.25
            ? [0, 0.2, 0.4, 0.6, 0.8, 1]
            : e.r0 > 0.12
              ? [0, 0.12, 0.3, 0.7, 0.88, 1]
              : e.r0 > 0.075
                ? [0, 0.2, 0.8, 1]
                : [0, 0.5, 1],
      ph = e.A[0] * 7.1 + e.A[2] * 3.3,
      wob = big ? 0 : L * 0.035,
      c = e.r0 > 0.12 ? [0.105, 0.088, 0.07] : [0.085, 0.072, 0.056];
    let u = null;
    const R = ts.map((t) => {
      const h0 = 2 * t ** 3 - 3 * t * t + 1,
        h1 = t ** 3 - 2 * t * t + t,
        h2 = 1 - h0,
        h3 = t ** 3 - t * t,
        m = L * 0.85,
        p = [0, 1, 2].map(
          (j) =>
            h0 * e.A[j] + h1 * m * t0[j] + h2 * e.B[j] + h3 * m * t1[j] + Math.sin(t * Math.PI) * wob * Math.sin(ph * (j + 1.7)),
        ),
        a0 = 6 * t * t - 6 * t,
        a1 = 3 * t * t - 4 * t + 1,
        a3 = 3 * t * t - 2 * t,
        T0 = V.n(
          [0, 1, 2].map((j) => a0 * e.A[j] + a1 * m * t0[j] - a0 * e.B[j] + a3 * m * t1[j]),
          [0, 0, 0],
        );
      if (!u) u = Math.abs(T0[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const q = u[0] * T0[0] + u[1] * T0[1] + u[2] * T0[2];
      u = V.n(u, T0, 1, -q);
      const w = [T0[1] * u[2] - T0[2] * u[1], T0[2] * u[0] - T0[0] * u[2], T0[0] * u[1] - T0[1] * u[0]],
        hg = foot ? p[1] - e.A[1] : 9,
        fl = Math.exp(-Math.max(0, hg - 0.15) / 0.32),
        r = e.r0 + (e.r1 - e.r0) * t;
      return Array.from({ length: k + 1 }, (_, i) => {
        const a = (i / k) * 6.2832,
          lo = big
            ? 1 +
              0.06 * Math.sin(a * 3 + ph) +
              0.045 * Math.sin(a * 5 + ph * 2) +
              fl * (0.34 + 0.3 * Math.pow(0.5 + 0.5 * Math.sin(a * 5 + ph), 2))
            : 1,
          x = Math.cos(a),
          y = Math.sin(a),
          n = [0, 1, 2].map((j) => u[j] * x + w[j] * y);
        return [n.map((v, j) => p[j] + v * r * lo), foot ? V.n(n, [0, fl * 0.55, 0]) : n];
      });
    });
    if (e.r1 > 0.09 && !LITE) {
      const T = t1,
        l = R[R.length - 1];
      for (const [z, q] of [
        [0.45, 0.86],
        [0.8, 0.5],
        [0.95, 0.02],
      ])
        R.push(
          l.map(([p, n]) => {
            const o = [0, 1, 2].map((j) => p[j] - e.B[j]);
            return [[0, 1, 2].map((j) => e.B[j] + o[j] * q + T[j] * e.r1 * z), V.n(n, T, q, z)];
          }),
        );
    }
    for (let i = 0; i < R.length - 1; i++)
      for (let j = 0; j < k; j++)
        for (const [y, x] of [
          [0, 0],
          [1, 1],
          [0, 1],
          [0, 0],
          [1, 0],
          [1, 1],
        ]) {
          const v = R[i + y][j + x];
          P.push(...v[0]);
          N.push(...v[1]);
          K.push(...c);
          I.push(e.id || 0);
        }
  };
  // which tree each branch belongs to: find the trunks, then follow the wood up
  {
    const kids = new Map(),
      B2 = new Map(),
      bk = (x, z) => Math.floor(x / 6) + 4096 * Math.floor(z / 6);
    for (const e of E) (kids.get(e.a) || kids.set(e.a, []).get(e.a)).push(e);
    if (!PRE)
      T.trees.forEach((t, i) => {
        const k = bk(t[0], -t[1]);
        (B2.get(k) || B2.set(k, []).get(k)).push([t[0], -t[1], i + 1]);
      });
    for (const e of E) {
      if (nd.get(e.a)?.i) continue;
      let d = 4,
        id = 0;
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (const q of B2.get(bk(e.A[0] + i * 6, e.A[2] + j * 6)) || []) {
            const l = Math.hypot(q[0] - e.A[0], q[1] - e.A[2]);
            if (l < d) {
              d = l;
              id = q[2];
            }
          }
      const st = [e];
      while (st.length) {
        const g = st.pop();
        if (g.id != null) continue;
        g.id = id;
        for (const c of kids.get(g.b) || []) st.push(c);
      }
    }
  }
  if (LITE) for (let i = E.length; i--;) if (E[i].r0 < (TINY ? 0.11 : 0.07)) E.splice(i, 1);
  for (const e of E) limb(get(e.A[0], e.A[2])[e.r0 < 0.075 ? 1 : 0], e);
  for (const [ti, t] of PRE ? [] : T.trees.entries()) {
    const W = get(t[0], -t[1])[0];
    if (t[3] === 2) {
      const h = palmH(t);
      const n = 12,
        rd = (q) =>
          0.16 + 0.13 * Math.exp((-q * h) / 0.35) + 0.05 * Math.max(0, (q - 0.82) / 0.18) + 0.012 * Math.sin(q * 9 + t[0]),
        ln = Math.sin(t[0] * 3.1) * 0.22,
        lz = Math.cos(t[1] * 2.3) * 0.22,
        pt = (q) => [t[0] + ln * q * q, t[2] + h * q, -t[1] + lz * q * q];
      for (let i = 0; i < n; i++) {
        const a = i / n,
          b = (i + 1) / n;
        tube(W, 10, pt(a), pt(b), rd(a), rd(b), a > 0.8 ? [0.17, 0.13, 0.09] : [0.2, 0.172, 0.138]);
      }
    } else if (t[7] === 0) {
      const h = Math.max(2.5, t[6] || t[5] || 4);
      tube(
        W,
        5,
        [t[0], t[2], -t[1]],
        [t[0], t[2] + h * 0.75, -t[1]],
        Math.max(0.03, t[4] * 0.0127),
        0.02,
        [0.12, 0.1, 0.08],
        ti + 1,
      );
    }
  }
  const bm = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), (q) => {
    bend(q, 'id');
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vNW;varying float vTh;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvW=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvW=position;\n#endif\nvNW=normal;vTh=1.;',
      );
    q.fragmentShader = q.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${NOISE}\nvarying vec3 vW;varying vec3 vNW;varying float vTh;uniform float uNight,uWet;float gBump;`,
      )
      .replace('#include <normal_fragment_begin>', FLAT)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP)
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n{float cr=vColor.r;vec2 q=vec2(atan(vNW.z,vNW.x)*2.2+fb(vW.xz*.7+vW.y*.35)*1.6,vW.y*1.15);float a=0.;for(int i=0;i<2;i++){vec2 g=q*(i==0?vec2(3.1,2.):vec2(7.3,5.));g.x+=vn(g*.8)*1.3;vec2 c0=floor(g),f0=fract(g);float d1=9.,d2=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 b=vec2(float(x),float(y));vec2 e=b+vec2(h21(c0+b),h21(c0+b+7.))-f0;float d=length(e);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}a+=(i==0?.7:.3)*smoothstep(.02,.42,d2-d1);}float fd=1.-smoothstep(.02,.09,length(fwidth(vW)));a=mix(.62,a,fd*smoothstep(.05,.3,vTh));gBump=a*.03*fd;diffuseColor.rgb*=.42+.92*a+.25*(vn(vW.xz*30.+vW.y*24.)-.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.17,.1)*(.6+.6*a),smoothstep(.52,.75,fb(vW.xz*2.+vW.y*.7))*.5);diffuseColor.rgb*=1.-.4*uWet;}',
      )
      .replace('#include <emissivemap_fragment>', '');
  });
  wood.kit = bm;
  wood.dep = bendMat(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), 'id');
  const out = [];
  const parts =
    PRE?.wood ||
    Object.entries(C).flatMap(([k, L]) =>
      L.map((l, th) => ({ k, th, P: l[0].done, N: l[1].done, K: l[2].done, I: l[3].done })).filter((q) => q.P.length),
    );
  if (globalThis.BAKE) BAKE.wood = parts.map((q) => ({ ...q }));
  for (const { k, th, P, N, K, I } of parts) {
    const [x, z] = k.split(',').map(Number),
      g = new THREE.BufferGeometry(),
      L = byThickness(P, P.length / 3);
    g.setAttribute('position', new THREE.BufferAttribute(L.sort(P, 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(L.sort(N, 3), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(L.sort(K, 3), 3, true));
    g.setAttribute('aT', new THREE.BufferAttribute(L.sort(I, 1), 1));
    g.computeBoundingSphere();
    for (const a in g.attributes) lose(g.attributes[a]);
    const o = new THREE.Mesh(g, bm);
    o.customDepthMaterial = wood.dep;
    o.castShadow = !th;
    o.receiveShadow = true;
    o.userData = { thin: th, c: V3((x + 0.5) * S, 6, (z + 0.5) * S) };
    far.add(o, L.cut, 1500);
    out.push(o);
  }
  parts.length = 0;
  E.length = 0;
  nd.clear();
  return {
    list: out,
    lod(e) {
      for (const o of out) if (o.userData.thin) o.visible = o.userData.c.distanceTo(e) < 175;
    },
  };
}
export function palms(T) {
  const P = [],
    N = [],
    C = [],
    LP = [],
    LN = [],
    LC = [];
  let sd = 5;
  const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 36; i++) {
    const a = i * 2.399,
      e = i < 25 ? 1.15 - (i / 25) * 1.45 : -0.6 - ((i - 25) / 11) * 0.65,
      L = (1.05 + r() * 0.35) * (i < 5 ? 0.75 : 1),
      old = i > 29,
      d0 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)],
      s = [-Math.sin(a), 0, Math.cos(a)],
      dr = old ? 0.1 : 0.32 + 0.2 * r(),
      d1 = ((v) => {
        const l = Math.hypot(...v);
        return v.map((x) => x / l);
      })([d0[0], d0[1] - dr, d0[2]]),
      u = [d1[1] * s[2] - d1[2] * s[1], d1[2] * s[0] - d1[0] * s[2], d1[0] * s[1] - d1[1] * s[0]].map((x) => -x),
      sg = u[1] < 0 && !old ? -1 : 1,
      U = u.map((x) => x * sg),
      c = old ? [0.27 + r() * 0.06, 0.2, 0.11] : [0.085 + r() * 0.05, 0.17 + r() * 0.05, 0.045],
      hub = [0, 1, 2].map((j) => d0[j] * L * 0.55 + d1[j] * L * 0.45),
      q = (x, y, z) => [0, 1, 2].map((j) => hub[j] + d1[j] * x + s[j] * y + U[j] * z),
      tri = (A, B, D, n, k = 1) => {
        for (const p of [A, B, D]) {
          P.push(...p);
          N.push(...n);
          C.push(c[0] * k, c[1] * k, c[2] * k);
        }
      };
    const m0 = d0.map((v) => v * L * 0.55);
    for (const w of [-1, 1]) {
      const o = [0, 1, 2].map((j) => s[j] * w * 0.022),
        z = [0, 1, 2].map((j) => U[j] * 0.012);
      tri(
        o,
        m0.map((v, j) => v + o[j]),
        m0.map((v, j) => v + z[j]),
        U,
        0.8,
      );
      tri(
        m0.map((v, j) => v + o[j]),
        hub,
        m0.map((v, j) => v + z[j]),
        U,
        0.8,
      );
    }
    for (let k = 0; k < 6; k++) {
      const t = (k / 5 - 0.5) * 3.1,
        l = 1.04 * (1 - 0.32 * Math.pow(Math.abs(t) / 1.75, 1.5)),
        X = (rr, y, z) => q(Math.cos(t) * rr - Math.sin(t) * y, Math.sin(t) * rr + Math.cos(t) * y, z),
        W = 0.15;
      for (const [p, e, d] of [
        [X(0.02, 0, 0), X(l * 0.62, -W, -0.02), X(l * 0.62, W, -0.02)],
        [X(l * 0.62, -W, -0.02), X(l * 0.94, 0, -0.2), X(l * 0.62, W, -0.02)],
      ])
        for (const v of [p, e, d]) {
          LP.push(...v);
          LN.push(U[0] * 0.8, U[1] * 0.8, U[2] * 0.8);
          LC.push(c[0] * 0.92, c[1] * 0.92, c[2] * 0.92);
        }
    }
    const n = 19;
    for (let k = 0; k < n; k++) {
      const t = (k / (n - 1) - 0.5) * 3.5,
        l = 1.08 * (1 - 0.32 * Math.pow(Math.abs(t) / 1.75, 1.5)) * (0.92 + r() * 0.16),
        w = 0.062,
        dp = 0.1 + 0.25 * r() + 0.12 * Math.abs(t),
        X = (rr, y, z) => q(Math.cos(t) * rr - Math.sin(t) * y, Math.sin(t) * rr + Math.cos(t) * y, z),
        B = X(0.02, 0, 0),
        M1 = X(l * 0.5, -w * l * 0.5, 0.0),
        M2 = X(l * 0.5, w * l * 0.5, 0.0),
        Mc = X(l * 0.5, 0, -0.045),
        T1 = X(l * 0.82, -0.012, -dp * 0.38),
        T2 = X(l * 0.82, 0.012, -dp * 0.38),
        E = X(l * 0.96, 0, -dp),
        nl = [0, 1, 2].map((j) => U[j] * 0.8 + (s[j] * Math.cos(t) - d1[j] * Math.sin(t)) * 0.5),
        nr = [0, 1, 2].map((j) => U[j] * 0.8 - (s[j] * Math.cos(t) - d1[j] * Math.sin(t)) * 0.5),
        v = 0.8 + r() * 0.45;
      tri(B, M1, Mc, nl, v * 0.75);
      tri(B, Mc, M2, nr, v * 0.75);
      tri(M1, T1, Mc, nl, v);
      tri(Mc, T2, M2, nr, v);
      tri(T1, E, Mc, nl, v * 1.15);
      tri(Mc, E, T2, nr, v * 1.15);
    }
  }
  const [g, gl] = [
    [P, N, C],
    [LP, LN, LC],
  ].map((L) => {
    const o = new THREE.BufferGeometry();
    ['position', 'normal', 'color'].forEach((n, i) => o.setAttribute(n, new THREE.Float32BufferAttribute(L[i], 3)));
    return o;
  });
  const mt = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), (q) => {
    q.fragmentShader = q.fragmentShader
      .replace('#include <normal_fragment_begin>', FLAT)
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\n{float bk=pow(max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction)),2.);reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*bk*.3;}\n#endif`,
      );
  });
  const Z = {};
  for (const t of T.trees)
    if (t[3] === 2) {
      const k = Math.floor(t[0] / 170) + ',' + Math.floor(t[1] / 170);
      (Z[k] = Z[k] || []).push(t);
    }
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    Y = V3(0, 1, 0);
  return Object.values(Z).map((L) => {
    const o = new THREE.InstancedMesh(g, mt, L.length);
    L.forEach((t, i) => {
      const s = 0.85 + r() * 0.3;
      o.setMatrixAt(
        i,
        M.compose(
          V3(t[0] + Math.sin(t[0] * 3.1) * 0.22, t[2] + palmH(t), -t[1] + Math.cos(t[1] * 2.3) * 0.22),
          Q.setFromAxisAngle(Y, r() * 6.28),
          V3(s, s, s),
        ),
      );
    });
    o.castShadow = o.receiveShadow = true;
    o.computeBoundingSphere();
    swap(o, gl, 95);
    return o;
  });
}
export function grass(n, S = 13, far = 0, reed = 0) {
  const g = new THREE.InstancedBufferGeometry(),
    a = [],
    bl = [];
  let sd = 11;
  const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 5; k++) {
    const t = k * 2.4 + r(),
      q = 0.012 + r() * 0.05,
      w = (far ? 0.0085 : 0.0034) * (0.7 + r() * 0.6),
      h = 0.5 + 0.5 * r(),
      ln = 0.16 + 0.5 * r(),
      x = Math.cos(t) * q,
      z = Math.sin(t) * q,
      d = [Math.cos(t + r() - 0.5), Math.sin(t + r() - 0.5)],
      s = [-d[1], d[0]],
      H = far ? [0, 0.55, 1] : [0, 0.35, 0.7, 1],
      p = (i, e) => {
        const v = H[i],
          W = w * (1 - Math.pow(v, 2.2)) * e;
        return [
          x + d[0] * ln * v * v * 0.13 * h + s[0] * W,
          v * h * (1 - ln * v * 0.35),
          z + d[1] * ln * v * v * 0.13 * h + s[1] * W,
        ];
      };
    for (let i = 0; i < H.length - 1; i++)
      for (const [j, e] of i === H.length - 2
        ? [
            [i, -1],
            [i, 1],
            [i + 1, 0],
          ]
        : [
            [i, -1],
            [i, 1],
            [i + 1, 1],
            [i, -1],
            [i + 1, 1],
            [i + 1, -1],
          ]) {
        a.push(...p(j, e));
        bl.push(H[j], r() * 0.0 + k / 7, e, ln);
      }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(bl, 4));
  const s = new Float32Array(n * 3);
  for (let i = 0; i < s.length; i++) s[i] = Math.random();
  g.setAttribute('iG', new THREE.InstancedBufferAttribute(s, 3));
  g.instanceCount = n;
  const f = (v) => v.toFixed(3);
  const m = patch(
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, userData: { ch: 1, k: 'grass' + far + reed } }),
    (q) => {
      q.vertexShader = q.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nfloat h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}\nfloat fb(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.2;}\nuniform sampler2D tS2;uniform vec3 uS2;vec4 so2(vec2 w){return texture2D(tS2,clamp((w-uS2.xy)/uS2.z,vec2(.004),vec2(.996)));}attribute vec3 iG;attribute vec4 aL;uniform sampler2D tGround,tH,tSky;uniform vec3 uEye;uniform float uTime,uWind;varying vec4 vL;varying vec3 vG;varying vec3 vW;varying vec3 vNb;`,
        )
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
        .replace(
          '#include <begin_vertex>',
          `vec2 S=vec2(${f(S)}),c=uEye.xz,w=mod(iG.xy*S-c,S)-S*.5+c;vec2 uv=vec2((w.x+350.)/700.,(-w.y+780.)/2048.);vec3 sd=texture2D(tGround,uv).rgb;float on=1.-smoothstep(.4,.47,max(sd.r,max(sd.g,sd.b)));vec4 s2=vec4(0.);if((w.y>780.||w.y<-1270.||abs(w.x)>352.)){s2=so2(w);on=${reed ? 'smoothstep(.5,.8,s2.a)' : 'smoothstep(.45,.7,s2.g)'};}${reed ? 'else on=0.;' : ''}float d=distance(w,c);on*=1.-smoothstep(${f(S * 0.36)},${f(S * 0.49)},d);${far && !reed ? `on*=smoothstep(${f(S * 0.08)},${f(S * 0.17)},d);` : ''}float sk=(w.y>780.||w.y<-1270.||abs(w.x)>352.)?.8:texture2D(tSky,uv).r;float pt=fb(w*.55);on*=step(.12+.5*(1.-smoothstep(.1,.36,sk)),fract(iG.z*13.)+pt*.35);vec2 hu=vec2(((w.x+350.)/4.+.5)/176.,((-w.y+780.)/4.+.5)/513.);float an=iG.z*6.283,cn=cos(an),sn=sin(an);vec3 p=position;p.xz=mat2(cn,-sn,sn,cn)*p.xz*${reed ? '7.' : far ? '1.7' : '1.'};float hg=${reed ? '(.55+.55*fract(iG.z*7.))*(.55+.8*pt)' : `(.042+.06*fract(iG.z*7.))*(.65+.8*pt)${far ? '*1.25' : ''}`};p.y*=hg*on;p.xz*=on;vec2 wd=vec2(sin(uTime*1.7+w.x*.6+w.y*.35)+.4*sin(uTime*4.1+w.x*2.3),cos(uTime*1.3+w.y*.5))*${reed ? '.09' : '.016'}*uWind*aL.x*aL.x;p.xz+=wd;vec3 transformed=vec3(w.x,((w.y>780.||w.y<-1270.||abs(w.x)>352.)?s2.r-.03:texture2D(tH,hu).r-.004),w.y)+p;vL=aL;vG=vec3(iG.z,sk,on);vW=transformed;vec2 fw=mat2(cn,-sn,sn,cn)*normalize(position.xz+1e-4);vNb=normalize(vec3(fw.x*.6-fw.y*aL.z*.55,.85,fw.y*.6+fw.x*aL.z*.55));`,
        );
      q.fragmentShader = q.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${NOISE}\nvarying vec4 vL;varying vec3 vG;varying vec3 vW;varying vec3 vNb;uniform float uWet,uMonth;`,
        )
        .replace('#include <normal_fragment_begin>', FLAT + '\nnormal=normalize((viewMatrix*vec4(normalize(vNb),0.)).xyz);')
        .replace(
          '#include <color_fragment>',
          `if(vG.z<.05)discard;float id=fract(vG.x*17.+vL.y*3.),n=fb(vW.xz*.35);vec3 base=vec3(.05,.075,.02),tip=mix(vec3(.13,.21,.045),vec3(.24,.3,.085),id*.7+n*.4);tip=mix(tip,vec3(.42,.36,.17),step(.88,fract(id*7.3))*.75);tip=mix(tip,vec3(.33,.29,.13),smoothstep(11.,12.5,uMonth+step(uMonth,2.5)*12.)*.5);${reed ? 'base=vec3(.09,.1,.035);tip=mix(vec3(.2,.27,.075),vec3(.46,.42,.17),clamp(id*.5+n*.8,0.,1.));' : ''}diffuseColor.rgb=mix(base,tip,smoothstep(0.,.8,vL.x))*(.82+.4*vG.y)*(1.+.16*abs(vL.z));diffuseColor.rgb*=1.-.25*uWet;`,
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\n{vec3 Ls=directionalLights[0].direction,Vs=normalize(vViewPosition);float bk=pow(max(0.,dot(-Vs,Ls)),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.2,1.1,.3)*directLight.color*vL.x*(.1+.35*bk);reflectedLight.directDiffuse+=directLight.color*pow(max(0.,dot(normal,normalize(Ls+Vs))),28.)*.07*vL.x*(1.+2.*uWet);reflectedLight.indirectDiffuse*=.55+.45*vL.x;}\n#endif`,
        );
    },
  );
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.receiveShadow = true;
  return o;
}

export function surroundings(D, gy) {
  const P = [],
    N = [],
    K = [],
    add = (R, y, h) => {
      for (let i = 0; i < R.length; i++) {
        const a = R[i],
          b = R[(i + 1) % R.length],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          n = [(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l];
        for (const v of [
          [a, y - 0.5, 0],
          [b, y - 0.5, l],
          [b, y + h, l],
          [a, y - 0.5, 0],
          [b, y + h, l],
          [a, y + h, 0],
        ]) {
          P.push(v[0][0], v[1], -v[0][1]);
          N.push(...n);
        }
      }
      const t = THREE.ShapeUtils.triangulateShape(
        R.map((p) => new THREE.Vector2(p[0], p[1])),
        [],
      );
      for (const f of t)
        for (const i of f) {
          P.push(R[i][0], y + h, -R[i][1]);
          N.push(0, 1, 0);
        }
    };
  let s = 3;
  for (const [h, y, r] of D.ctx) {
    if (r.every((q) => q[1] < -776)) continue;
    let A = 0;
    for (let i = 0; i < r.length; i++) {
      const a = r[i],
        b = r[(i + 1) % r.length];
      A += a[0] * b[1] - b[0] * a[1];
    }
    const q = P.length;
    add(A < 0 ? [...r].reverse() : r, y, h);
    s = (s * 16807) % 2147483647;
    const p = s / 2147483647,
      // long low sheds on the docks have no windows; the shader knows them by their even gray
      c =
        Math.abs(A) / 2 > 5000 && h < 16
          ? [0.46, 0.46, 0.43]
          : p < 0.3
            ? [0.27, 0.1, 0.07]
            : p < 0.6
              ? [0.6, 0.52, 0.42]
              : p < 0.8
                ? [0.5, 0.42, 0.34]
                : [0.62, 0.6, 0.55];
    for (let i = q; i < P.length; i += 3) K.push(...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  const o = new THREE.Mesh(
    g,
    patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), (q) => {
      q.vertexShader = q.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vN2;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN2=normal;');
      q.fragmentShader = q.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${NOISE}\nvarying vec3 vW;varying vec3 vN2;uniform float uNight;vec3 gE;`,
        )
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ngE=vec3(0.);if(abs(vN2.y)<.5&&abs(vColor.r-vColor.g)<.003)diffuseColor.rgb*=.9+.12*step(.5,fract(dot(vW.xz,vec2(vN2.z,-vN2.x))/7.5))-.25*step(vW.y,-7.)*step(.35,fract(dot(vW.xz,vec2(vN2.z,-vN2.x))/7.5));else if(abs(vN2.y)<.5){vec2 q=vec2(dot(vW.xz,vec2(vN2.z,-vN2.x)),vW.y)/vec2(2.6,3.5),f=fract(q);vec2 aw=fwidth(q)*.8+.002;float w=smoothstep(.33-aw.x,.33+aw.x,f.x)*smoothstep(.67+aw.x,.67-aw.x,f.x)*smoothstep(.27-aw.y,.27+aw.y,f.y)*smoothstep(.77+aw.y,.77-aw.y,f.y),fr=smoothstep(.29-aw.x,.29+aw.x,f.x)*smoothstep(.71+aw.x,.71-aw.x,f.x)*smoothstep(.235-aw.y,.235+aw.y,f.y)*smoothstep(.815+aw.y,.815-aw.y,f.y);float near=1.-smoothstep(.03,.12,aw.x),wn=h21(floor(q)+3.);vec3 wall=diffuseColor.rgb;if(wall.r>wall.g*1.8){vec2 b=vec2(q.x*2.6/.21,q.y*3.5/.068);b.x+=.5*mod(floor(b.y),2.);vec2 bf=fract(b);float mo=step(.05,bf.x)*step(.14,bf.y);wall*=mix(1.,mix(1.5,.86+.3*h21(floor(b)),mo),1.-smoothstep(.1,.5,fwidth(b.y)));}else wall*=mix(1.,.86+.14*smoothstep(0.,.16,fract(q.y*3.5/.19)),near);wall*=.82+.3*fb(vW.xz*.4+vW.y*.5);wall=mix(wall,vec3(.62,.6,.55),fr*.9);vec3 gl=mix(vec3(.035,.045,.055),vec3(.2,.26,.32),smoothstep(.25,.8,f.y+wn*.35-.1));float mu=max(step(abs(f.x-.5),.012+aw.x*.5),step(abs(f.y-.52),.011+aw.y*.5));gl=mix(gl,vec3(.6,.58,.54),mu*near);if(wn>.6)gl=mix(gl,vec3(.3,.28,.24),step(.52+.2*fract(wn*9.),f.y)*.8);diffuseColor.rgb=mix(wall,gl,w);gE=vec3(1.,.62,.28)*w*step(1.-uNight*.4,h21(floor(q)));}else diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.49,.47),.8);',
        )
        .replace(
          '#include <emissivemap_fragment>',
          'totalEmissiveRadiance+=gE+diffuseColor.rgb*vec3(.11,.14,.19)*(1.-uNight*.97);',
        );
    }),
  );
  return [o];
}

// ---------- water, rain, drains
export function water(gy, a) {
  const [u0, v0, nu, nv, st] = a,
    W = (nu - 1) * st,
    H = (nv - 1) * st,
    g = new THREE.PlaneGeometry(W, H, Math.round(W / 3), Math.round(H / 3));
  g.rotateX(-Math.PI / 2);
  g.translate(u0 + W / 2, 0, -(v0 + H / 2));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, gy(p.getX(i), p.getZ(i)));
  const x = { tS: u(null), uF: u(0), uRain: u(0) },
    tw = nu * 6 + '.',
    th = nv * 5 + '.',
    m = patch(
      new THREE.MeshStandardMaterial({
        color: '#5d5a48',
        roughness: 0.06,
        metalness: 0.05,
        transparent: true,
        depthWrite: false,
        userData: { rx: 1 },
      }),
      (s) => {
        Object.assign(s.uniforms, x);
        s.vertexShader = s.vertexShader
          .replace(
            '#include <common>',
            `#include <common>\nuniform sampler2D tS;uniform float uF;varying float vD;varying vec3 vW;float d1(float f,vec2 q){vec2 c=vec2(mod(f,6.),floor(f/6.));return texture2D(tS,vec2((c.x*${nu}.+q.x+.5)/${tw},1.-(c.y*${nv}.+q.y+.5)/${th})).r*1.7;}float dp(float f,vec2 q){vec2 i=floor(q),t=q-i;return mix(mix(d1(f,i),d1(f,i+vec2(1,0)),t.x),mix(d1(f,i+vec2(0,1)),d1(f,i+vec2(1,1)),t.x),t.y);}`,
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>\n{vec2 q=clamp(vec2((position.x-(${u0}.))/${st}.,(position.z+${v0 + H}.)/${st}.),vec2(0.),vec2(${nu - 2}.,${nv - 2}.));float f=clamp(uF,0.,29.),a=floor(f),b=min(a+1.,29.);vD=mix(dp(a,q),dp(b,q),f-a);transformed.y+=vD+.02-.08*step(vD,.004);vW=transformed;}`,
          );
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>\n${NOISE}\nuniform float uTime,uRain;varying float vD;varying vec3 vW;float rip(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float h=h21(i),t=fract(uTime*1.3+h);vec2 o=(vec2(h21(i+3.),h21(i+9.))-.5)*.5;float d=length(f-o);return sin((d-t*.45)*42.)*exp(-abs(d-t*.45)*22.)*(1.-t);}`,
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>\nif(vD<.008)discard;diffuseColor.a=smoothstep(.008,.07,vD)*mix(.62,.93,smoothstep(.05,.5,vD));diffuseColor.rgb=mix(vec3(.17,.16,.12),vec3(.1,.105,.085),smoothstep(.1,.6,vD));float hi=smoothstep(14.,60.,cameraPosition.y);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.16,.5,.66),vec3(.01,.13,.42),smoothstep(.03,.4,vD)),hi*.85);diffuseColor.a=mix(diffuseColor.a,smoothstep(.02,.07,vD)*.92,hi);`,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>\n{vec2 p=vW.xz;float e=.05;float a=fb(p*1.6+uTime*.22),b=fb((p+vec2(e,0.))*1.6+uTime*.22),c=fb((p+vec2(0.,e))*1.6+uTime*.22);float r=rip(p*2.6)+rip(p*3.7+5.),r1=rip((p+vec2(e,0.))*2.6)+rip((p+vec2(e,0.))*3.7+5.),r2=rip((p+vec2(0.,e))*2.6)+rip((p+vec2(0.,e))*3.7+5.);vec3 w=normalize(vec3(-(b-a)*.55-(r1-r)*uRain*.5,1.,-(c-a)*.55-(r2-r)*uRain*.5));normal=normalize((viewMatrix*vec4(w,0.)).xyz);}`,
          );
      },
    );
  const o = new THREE.Mesh(g, m);
  o.renderOrder = 3;
  o.visible = false;
  o.frustumCulled = false;
  o.receiveShadow = true;
  return { mesh: o, u: x };
}
// a sprite that stands in the scene's light: sun or shade, bounce, nearest lamp
export const LITP = `${LIBA}\n${GLOW}uniform float uNight;vec3 lit(vec3 w,float g){vec3 l=gi(w,vec3(0.,1.,0.))*1.05;vec3 q=vec3(w.x,w.y-rtH(w.xz),w.z);l+=uSunI*rtSunR(q)*g;if(uNight>.01){vec4 p=lampAt(w,0);vec3 d=p.xyz-w;l+=vec3(1.,.6,.27)*46.*uNight*.09/(dot(d,d)+.6);if(uRC.w>0.){vec2 rd;l+=rcA(w.xz,rd).rgb*1.2;}}return l;}`;
export const PU = (o) => ({
  ...RTU,
  uTime: U.uTime,
  uNight: U.uNight,
  uWind: U.uWind,
  uHead: U.uHead,
  uHeadD: U.uHeadD,
  uHeadOn: U.uHeadOn,
  ...o,
});
export function rain(LITE) {
  const n = LITE ? 3000 : 9000,
    k = 2200,
    G = new THREE.InstancedBufferGeometry(),
    s = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) s[i] = Math.random();
  G.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3),
  );
  G.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4));
  G.instanceCount = n;
  const un = PU({ uA: u(0), uC: u(V3()), uCV: u(V3()) });
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: un,
    vertexShader:
      `attribute vec4 s;uniform float uTime;uniform vec3 uC,uCV;varying vec3 vP;varying vec2 vQ;varying float vA;varying vec3 vL;${LITP}void main(){vec3 S=vec3(44.,26.,44.);vec3 v=normalize(vec3(1.7+.4*s.w,-(19.+5.*s.w),.6));vec3 p=s.xyz*S+v*uTime*(19.+5.*s.w);p=mod(p-uC,S)-S*.5+uC;float fs=length(uCV);v=normalize(v*21.-uCV);float L=(.34+.3*s.w)*(1.+fs*.05),d=distance(p,uC);vec3 e=normalize(cross(v,p-uC));float w=.0026+d*.0006;p+=e*position.x*w-v*position.y*L;vQ=vec2(position.x*2.,position.y);vP=p;float hd=0.;for(int i=0;i<2;i++){vec3 l=p-uHead[i];float h=length(l);hd+=smoothstep(.86,.97,dot(l/h,uHeadD))*uHeadOn*16./(h+3.);}vA=min(1.,.0026/w*3.4)*smoothstep(.6,2.2,d)*smoothstep(22.,14.,d);vL=lit(p,.4)*1.1+rtSky(vec3(.2,.75,.3),5.)*.42+vec3(1.,.95,.86)*hd*.5;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`.replace(
        'uniform vec3 uC,uCV;',
        'uniform vec3 uC,uCV;uniform vec3 uHead[2],uHeadD;uniform float uHeadOn;',
      ),
    fragmentShader:
      'uniform float uA;varying vec2 vQ;varying float vA;varying vec3 vL;void main(){float a=max(0.,1.-vQ.x*vQ.x)*smoothstep(0.,.25,vQ.y)*smoothstep(1.,.6,vQ.y)*vA*uA;gl_FragColor=vec4(vL*a*1.7,a*.06);}',
  });
  // splash crowns where drops land
  const g2 = new THREE.InstancedBufferGeometry(),
    s2 = new Float32Array(k * 4);
  for (let i = 0; i < k * 4; i++) s2[i] = Math.random();
  g2.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g2.setAttribute('s', new THREE.InstancedBufferAttribute(s2, 4));
  g2.instanceCount = k;
  const m2 = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...un, tH: U.tH, tSky: U.tSky, tGround: U.tGround, tS2: U.tS2, uS2: U.uS2 },
    vertexShader: `attribute vec4 s;uniform float uTime;uniform vec3 uC;uniform sampler2D tH,tGround,tS2;uniform vec3 uS2;varying vec2 vQ;varying float vT,vA;varying vec3 vL;${LITP}void main(){float r=1.9+.8*s.z,t=uTime*r+s.w*9.,n=floor(t);vT=t-n;vec2 o=fract(s.xy+vec2(n*.618,n*.755));vec2 S=vec2(26.),w=mod(o*S-uC.xz,S)-S*.5+uC.xz;vec2 uv=vec2((w.x+350.)/700.,(-w.y+780.)/2048.);vec3 sd=texture2D(tGround,uv).rgb;float on=smoothstep(.45,.55,max(sd.r,max(sd.g,sd.b)));float y=texture2D(tH,vec2(((w.x+350.)/4.+.5)/176.,((-w.y+780.)/4.+.5)/513.)).r;if(w.y>780.){vec4 q=texture2D(tS2,(w-uS2.xy)/uS2.z);y=q.r+.02;on=1.-q.g;}vec3 p=vec3(w.x,y+.012,w.y);float d=distance(p,uC),z=(.014+.034*vT)*(.7+.7*s.z);vec3 R=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]));vL=lit(p+vec3(0.,.2,0.),.35)*1.4;p+=R*position.x*z*1.2+vec3(0.,1.,0.)*position.y*z*1.7;vQ=position.xy;vA=on*smoothstep(13.,8.,d)*smoothstep(.4,1.,d);gl_Position=vA<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:
      'uniform float uA;varying vec2 vQ;varying float vT,vA;varying vec3 vL;void main(){float x=vQ.x,y=vQ.y,t=vT;float cr=smoothstep(.16*(1.-t),0.,abs(x+(y-.2)*(vA-.5)*.3))*smoothstep(.62*sin(min(1.,t*1.7)*3.14),0.,y)*.9;float dr=0.;for(int i=0;i<6;i++){float f=float(i)*1.7+.4,g=fract(f*.618);float vx=(g-.5)*1.7,h=(.9+.8*fract(f*.37))*t-1.25*t*t;vec2 q=vec2(vx*t,h*1.25);dr+=(1.-smoothstep(.02,.075,length(vec2(x,y)-q)));}float a=(cr*(1.-vT)+dr*.8*(1.-vT))*vA*uA*.75;if(a<.01)discard;gl_FragColor=vec4(vL*a,a*.45);}',
  });
  const o = new THREE.Group(),
    A = new THREE.Mesh(G, m),
    B = new THREE.Mesh(g2, m2);
  A.frustumCulled = B.frustumCulled = false;
  A.renderOrder = 9;
  B.renderOrder = 8;
  o.add(A, B);
  o.visible = false;
  o.material = m;
  return o;
}
// leaves and petals let go of the trees, turn over on the way down and lie where they fall
export function litter(LITE) {
  const n = LITE ? 400 : 1500,
    g = new THREE.InstancedBufferGeometry(),
    P = [],
    q = [
      [0, -1],
      [-0.42, -0.35],
      [-0.4, 0.3],
      [0, 1],
      [0.4, 0.3],
      [0.42, -0.35],
    ];
  for (const [a, b, c] of [
    [0, 1, 5],
    [1, 2, 4],
    [1, 4, 5],
    [2, 3, 4],
  ])
    for (const i of [a, c, b]) P.push(q[i][0], abs1(q[i][0]) * 0.35 - q[i][1] * q[i][1] * 0.22, q[i][1]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const s = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) s[i] = Math.random();
  g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4));
  g.instanceCount = n;
  const m = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, userData: { ch: 1, k: 'litter' } }), (f) => {
    f.vertexShader = f.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nattribute vec4 s;uniform float uTime,uWind;uniform vec3 uEye;uniform sampler2D tSky,tH;uniform sampler2D tS2;uniform vec3 uS2;vec4 so2(vec2 w){return texture2D(tS2,clamp((w-uS2.xy)/uS2.z,vec2(.004),vec2(.996)));}varying vec4 vS;varying vec3 vN3;float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
      .replace(
        '#include <begin_vertex>',
        `float T=17.+9.*s.w,t=uTime/T+s.z,n=floor(t);t-=n;vec2 S=vec2(46.),h=vec2(hh(s.xy+n*.13),hh(s.yx+n*.17+3.)),w=mod(h*S-uEye.xz,S)-S*.5+uEye.xz;vec2 uv=vec2((w.x+350.)/700.,(-w.y+780.)/2048.);float cover=(1.-smoothstep(.34,.62,texture2D(tSky,uv).r));if(w.y>780.)cover=so2(w).b;float y0=w.y>780.?so2(w).r:texture2D(tH,vec2(((w.x+350.)/4.+.5)/176.,((-w.y+780.)/4.+.5)/513.)).r;float fall=min(1.,t/.42),lie=step(1.,fall);float H=7.5+3.*s.x,y=H*(1.-fall);float a=uTime*(1.6+s.y)+s.x*40.;vec2 dr=vec2(sin(a*.7),cos(a*.6))*.45*(1.-lie)+vec2(1.,.35)*uWind*(1.-fall)*-2.2;float ax=(sin(a)*1.3)*(1.-lie)+(s.x-.5)*.35*lie,az=(cos(a*.8)*1.1)*(1.-lie)+(s.y-.5)*.35*lie,yw=s.w*6.28+a*.4*(1.-lie);vec3 p=position*(.026+.03*s.z);p.yz=mat2(cos(ax),sin(ax),-sin(ax),cos(ax))*p.yz;p.xy=mat2(cos(az),sin(az),-sin(az),cos(az))*p.xy;p.xz=mat2(cos(yw),sin(yw),-sin(yw),cos(yw))*p.xz;vec3 nn=vec3(0.,1.,0.);nn.yz=mat2(cos(ax),sin(ax),-sin(ax),cos(ax))*nn.yz;nn.xy=mat2(cos(az),sin(az),-sin(az),cos(az))*nn.xy;vN3=nn;vec3 transformed=vec3(w.x+dr.x,y0+.018+y,w.y+dr.y)+p*cover*smoothstep(1.,.93,t)*smoothstep(23.,17.,distance(w,uEye.xz));vS=vec4(s.xyz,position.x);`,
      );
    f.fragmentShader = f.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vS;varying vec3 vN3;uniform float uMonth;')
      .replace(
        '#include <normal_fragment_begin>',
        FLAT + '\nnormal=normalize((viewMatrix*vec4(vN3*(gl_FrontFacing?1.:-1.),0.)).xyz);',
      )
      .replace(
        '#include <color_fragment>',
        'float fall=smoothstep(9.8,11.2,uMonth);vec3 lc=mix(vec3(.3,.22,.06),vec3(.22,.12,.045),vS.x);lc=mix(lc,vec3(.16,.2,.05),step(.7,vS.y));lc=mix(lc,mix(vec3(.5,.14,.03),vec3(.55,.36,.06),vS.x),fall*step(.35,vS.y));lc=mix(lc,vec3(.8,.4,.58),step(.86,vS.z)*smoothstep(2.6,3.2,uMonth)*(1.-smoothstep(4.6,5.3,uMonth)));diffuseColor.rgb=lc*(1.2-.5*(1.-smoothstep(.0,.06,abs(vS.w))));',
      );
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.receiveShadow = true;
  return o;
}
const abs1 = Math.abs;
// lit puffs: tyre smoke by day, spray behind wheels in the wet
export function puffs(n) {
  const g = new THREE.InstancedBufferGeometry(),
    p = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4),
    a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  for (let i = 0; i < n; i++) p.setY(i, -99);
  p.setUsage(THREE.DynamicDrawUsage);
  a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setAttribute('p', p);
  g.setAttribute('a', a);
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: PU({}),
    vertexShader: `attribute vec4 p,a;varying vec2 q;varying vec4 vA;varying vec3 vL,vP,vR;${LITP}void main(){q=position.xy;vA=a;vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Q=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vP=p.xyz+(R*position.x+Q*position.y)*p.w;vL=lit(p.xyz+vec3(0.,.3,0.),.2);vR=vec3(dot(uSunD,R),dot(uSunD,Q),dot(uSunD,cross(R,Q)));gl_Position=a.x<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: `${LIBA}\nfloat h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}varying vec2 q;varying vec4 vA;varying vec3 vL,vP,vR;float sf(vec3 w,float r){if(uPrevOn<.5)return 1.;vec4 c=uPVP*vec4(w,1.);vec2 u=c.xy/c.w*.5+.5;return clamp((textureLod(tPrev,u,0.).a-c.w)/r+.2,0.,1.);}void main(){float c=cos(vA.y),s=sin(vA.y);vec2 u=mat2(c,s,-s,c)*q;float n=vn(u*2.1+vA.z*9.)*.55+vn(u*4.7+vA.z*5.)*.3+vn(u*10.+3.)*.15;float d=length(q),h=clamp(1.12-d*d,0.,1.);float a=smoothstep(.22,.85,h*.75+n*.55-.12)*smoothstep(1.,.72,d)*vA.x*sf(vP,.7);if(a<.004)discard;vec3 N=normalize(vec3(q+vec2(n-.5)*.9,sqrt(max(.05,1.-d*d))));vec3 l=vL*(.75+.35*n)+uSunI*.16*max(0.,dot(N,vR)*.6+.4)*step(.02,dot(vL,vec3(1.)));vec3 col=vA.w>1.5?vec3(.6,.5,.36):mix(vec3(.74,.73,.71),vec3(.86,.89,.92),vA.w);gl_FragColor=vec4(col*l*a,a);}`,
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 7;
  return { o, p, a };
}
export function spray(F, gy) {
  // fountain: drops drawn as short streaks along their path, mist where they land
  const n = 7000,
    g = new THREE.InstancedBufferGeometry(),
    a = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) a[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: PU({ uO: u(V3(F[0], gy(F[0], -F[1]), -F[1])), uC: u(new THREE.Color(1, 1, 1)), uH: u(700), uG: u(V3(1, 1, 1)) }),
    vertexShader: `attribute vec4 s;uniform float uTime;uniform vec3 uO,uG;varying vec2 q;varying float vA,vM;varying vec3 vL;${LITP}vec3 at(float t){float k=s.z,g=4.9;vec3 p;if(k<.3){float a=s.w*6.283,T=1.25*t;p=vec3(cos(a)*(.12+T*1.1),6.9+T*3.2-g*T*T,sin(a)*(.12+T*1.1));}else if(k<.62){float a=floor(s.w*16.)/16.*6.283+(s.y-.5)*.035,T=.82*t;p=vec3(cos(a)*(2.7+T*.7),3.3-g*T*T,sin(a)*(2.7+T*.7));}else if(k<.9){float a=floor(s.w*4.)/4.*6.283+.785,T=.95*t;float r=4.7-T*3.4;p=vec3(cos(a)*r+(s.y-.5)*.09,2.3+T*4.1-g*T*T,sin(a)*r+(s.y-.5)*.09);}else{float a=s.w*6.283,r=1.4+2.4*s.y;p=vec3(cos(a)*r,.45+t*.75,sin(a)*r);}p.y=max(p.y,.42);return p+(s.xyx-.5)*.03;}void main(){float t=fract(s.x+uTime*(.55+.12*s.y));vM=step(.9,s.z);vec3 p=at(t),b=at(max(0.,t-.022));vec3 W=uO+p,B=uO+b,V=normalize(cameraPosition-W);vec3 ax=W-B;float l=length(ax);ax=l>1e-4?ax/l:vec3(0.,1.,0.);vec3 e=normalize(cross(ax,V));float r=mix((.007+.014*t)*(.6+.8*s.y),.28+.35*t,vM);vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Q=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float px=distance(W,cameraPosition)*.0009;float rr=max(r,px);vec3 P=vM>.5?W+(R*position.x+Q*position.y)*r:W+e*position.x*rr+ax*position.y*max(l*.6,rr);q=position.xy;vA=mix(.85*(1.-t*.55)*min(1.,r/rr),.05*sin(t*3.14),vM);float fw=pow(max(0.,dot(-V,uSunD)),6.);vL=lit(W,.22)+uSunI*rtSunR(vec3(W.x,W.y-rtH(W.xz),W.z))*fw*.8;vL*=uG;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:
      'varying vec2 q;varying float vA,vM;varying vec3 vL;void main(){float d=length(q);if(d>1.)discard;float k=vM>.5?(1.-d)*(1.-d):1.-d*d;float sp=(1.-vM)*(1.-smoothstep(.1,.5,length(q-vec2(-.25,.3))));gl_FragColor=vec4(vL*(k*vA*1.1+sp*vA*.9),k*vA*.75);}',
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 6;
  const w = new THREE.Mesh(
    new THREE.CircleGeometry(8.1, 40),
    patch(
      new THREE.MeshStandardMaterial({
        color: '#2c4a48',
        roughness: 0.06,
        transparent: true,
        opacity: 0.86,
        userData: { rx: 1 },
      }),
      (s) => {
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vW;uniform float uTime;`)
          .replace(
            '#include <normal_fragment_maps>',
            '#include <normal_fragment_maps>\n{vec2 p=vW.xy*3.;float a=fb(p+uTime*.7),b=fb(p+vec2(.1,0.)+uTime*.7),c=fb(p+vec2(0.,.1)+uTime*.7);normal=normalize(normal+(viewMatrix*vec4(-(b-a)*.32,0.,-(c-a)*.32,0.)).xyz);}',
          );
      },
    ),
  );
  w.rotation.x = -Math.PI / 2;
  w.position.set(F[0], gy(F[0], -F[1]) + 0.5, -F[1]);
  const L = F[2];
  if (L) {
    const e = w.clone();
    e.scale.setScalar(0.62);
    e.position.set(L[0], gy(L[0], -L[1]) + 0.4, -L[1]);
    return [o, w, e];
  }
  return [o, w];
}
export function pipes(D, gy) {
  const g = new THREE.Group(),
    P = [],
    N = [],
    K = [],
    pick = [],
    k = 8,
    dep = (p) => {
      const q = [p.i, p.o].filter((x) => x > 1 && x < 20);
      return q.length ? (q.reduce((a, b) => a + b) / q.length) * 0.3048 : 1.5;
    };
  for (const p of D.pipes) {
    const r = Math.max(0.1, (p.d || 10) * 0.0127),
      d = dep(p),
      big = p.d >= 24,
      c = p.m === 'BRICK' ? [0.75, 0.22, 0.1] : big ? [0.02, 0.2, 0.62] : p.d >= 15 ? [0.03, 0.36, 0.85] : [0.2, 0.58, 0.95];
    for (let i = 0; i < p.l.length - 1; i++) {
      const [x0, v0] = p.l[i],
        [x1, v1] = p.l[i + 1],
        A = [x0, gy(x0, -v0) - d, -v0],
        B = [x1, gy(x1, -v1) - d, -v1],
        dx = B[0] - A[0],
        dz = B[2] - A[2],
        l = Math.hypot(dx, dz) || 1,
        s = [-dz / l, 0, dx / l];
      pick.push({ A, B, r, p, d });
      for (let j = 0; j < k; j++) {
        const f = (t) => {
            const a = (t / k) * 6.2832;
            return [s[0] * Math.cos(a), Math.sin(a), s[2] * Math.cos(a)];
          },
          a = f(j),
          b = f(j + 1),
          q = (O, w) => [O[0] + w[0] * r, O[1] + w[1] * r, O[2] + w[2] * r],
          V = [
            [q(A, a), a],
            [q(A, b), b],
            [q(B, b), b],
            [q(B, a), a],
          ];
        for (const h of [0, 1, 2, 0, 2, 3]) {
          P.push(...V[h][0]);
          N.push(...V[h][1]);
          K.push(...c);
        }
      }
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  G.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  g.add(
    new THREE.Mesh(
      G,
      patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }), (s) => {
        s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*.45;');
      }),
    ),
  );
  const I = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.34, 0.34, 1.5, 12),
      PM({ color: '#d6127e', emissive: '#d6127e', emissiveIntensity: 0.5 }),
      D.inlets.length,
    ),
    X = new THREE.Matrix4();
  D.inlets.forEach(([x, v], i) => I.setMatrixAt(i, X.makeTranslation(x, gy(x, -v) - 0.72, -v)));
  const H = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.6, 0.6, 2.4, 14),
    PM({ color: '#8b958f', emissive: '#8b958f', emissiveIntensity: 0.25 }),
    D.mh.length,
  );
  D.mh.forEach(([x, v], i) => H.setMatrixAt(i, X.makeTranslation(x, gy(x, -v) - 1.25, -v)));
  g.add(I, H);
  g.visible = false;
  return { group: g, pick };
}
export function rawScene(L, D, gy) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#0b1820');
  const p = b64(L.p, Int16Array),
    c = b64(L.c, Uint8Array),
    P = new Float32Array(L.n * 3),
    K = new Uint8Array(L.n * 3),
    Q = { 1: [0.42, 0.4, 0.52], 2: [0.3, 0.34, 0.38], 5: [0.25, 0.75, 0.38], 6: [1, 0.62, 0.26] };
  for (let i = 0; i < L.n; i++) {
    P[i * 3] = p[i * 3] / 40;
    P[i * 3 + 1] = p[i * 3 + 2] / 40;
    P[i * 3 + 2] = -p[i * 3 + 1] / 30 - 244;
    const k = Q[c[i]] || [0.5, 0.5, 0.5],
      h = 0.55 + Math.min(1, Math.max(0, P[i * 3 + 1] / 18)) * 0.6;
    for (let j = 0; j < 3; j++) K[i * 3 + j] = Math.min(255, k[j] * h * 255);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.BufferAttribute(K, 3, true));
  s.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.62, vertexColors: true })));
  const line = (R, col, y, o = 1) => {
    const q = [];
    for (const r of R)
      for (let i = 0; i < r.length - 1; i++) {
        const [a, b] = r[i],
          [e, f] = r[i + 1];
        q.push(a, gy(a, -b) + y, -b, e, gy(e, -f) + y, -f);
      }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
    s.add(new THREE.LineSegments(G, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: o })));
  };
  line(D.parcels, '#f2d25c', 0.25, 0.75);
  line(D.histo, '#ff5fb0', 0.35);
  line(D.osm, '#6fd6ff', 0.45);
  line(
    D.pipes.map((p) => p.l),
    '#3f8cff',
    0.15,
  );
  line(D.kerbs, '#5b6d78', 0.1, 0.8);
  line(
    D.net.e.map((e) => e.p),
    '#ffffff',
    0.2,
    0.35,
  );
  const pt = (A, col, z) => {
    const q = [];
    for (const [a, b] of A) q.push(a, gy(a, -b) + 0.7, -b);
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
    s.add(new THREE.Points(G, new THREE.PointsMaterial({ color: col, size: z })));
  };
  pt(D.addr, '#ff2f9a', 0.9);
  pt(D.inlets, '#3f8cff', 1.1);
  pt(D.lamps, '#ffe9a8', 0.9);
  return s;
}

// ---------- sky
export const SKYU = {
  uCK: u(1), // the painted clouds, turned down once there are real ones to fly through
  sun: u(V3(0, 1, 0)),
  storm: u(0),
  uFlash: u(0),
  uBolt: u(V3(0, 0.5, -0.85)),
  uTime: U.uTime,
  tCl: u(null),
  uMn: u(V3(-0.45, 0.62, 0.5)),
  uMl: u(1),
  uGp: u(V3(0, 0, 1)),
  uGc: u(V3(1, 0, 0)),
  uDark: u(0),
};
export const SKYF = `uniform vec3 sun,uBolt,uMn,uGp,uGc;uniform float storm,uTime,uFlash,uMl,uDark,uCK;uniform sampler2D tCl;
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.07+vec2(3.1,1.7);a*=.5;}return s;}
  
  vec3 skyCol(vec3 d,float disk){vec3 v=normalize(d),s=normalize(sun);vec4 cl=v.y>.004?textureLod(tCl,vec2(atan(v.z,v.x)*.1591549+.5,sqrt(asin(min(v.y,1.))/1.5707963)),0.)*uCK:vec4(0.);float cv=1.-cl.a*smoothstep(.004,.03,v.y);float h=max(v.y,0.),a=sun.y;float day=smoothstep(-.13,.16,a),low=exp(-pow((a-.045)*5.2,2.))*smoothstep(-.27,-.12,a),sd=max(dot(v,s),0.);float az=dot(normalize(v.xz+1e-4),normalize(s.xz+1e-4))*.5+.5;
  vec3 z=mix(vec3(.006,.01,.026),vec3(.06,.185,.5),day),hz=mix(vec3(.022,.028,.05),vec3(.42,.58,.76),day);z=mix(z,vec3(.13,.23,.5),low*.75);vec3 gl=mix(vec3(.92,.5,.48),vec3(1.4,.6,.2),smoothstep(.25,1.,az));hz=mix(hz,gl,low*.93);vec3 mid=mix(mix(hz,z,.5),mix(vec3(.55,.4,.66),vec3(1.12,.52,.36),az),low*.75);
  vec3 c=h<.22?mix(hz,mid,smoothstep(0.,.22,h)):mix(mid,z,smoothstep(.22,.85,h));float ngt=1.-smoothstep(0.,.25,day);c*=1.-ngt*(.35+.35*uDark)*smoothstep(0.,.35,h);
  if(day<.6&&v.y>0.){float gb=asin(dot(v,uGp)),gl=dot(v,uGc);vec3 gx=cross(uGp,uGc);vec2 gq=vec2(atan(dot(v,gx),gl)*3.,gb*7.);float mw=exp(-pow(gb/(.16+.09*max(gl,0.)),2.))*(.3+.75*smoothstep(-.4,1.,gl)),du=smoothstep(.42,.68,fb(gq*1.1+7.))*exp(-pow(gb/.075,2.));c+=vec3(.05,.055,.075)*mw*(.45+.9*fb(gq*2.3))*(1.-.75*du)*(1.-smoothstep(-.18,.1,day-.1))*uDark*smoothstep(.02,.35,h);}
  if(v.y>.03){vec2 p=v.xz/(v.y+.13)*1.15+vec2(uTime*.0035,uTime*.0012);float ci=smoothstep(.5,.85,fb(p*vec2(.35,1.6)+40.))*.3;vec3 li=mix(vec3(.05,.055,.075)*(1.-.75*uDark)*(.35+.65*uMl),mix(vec3(1.02,1.,.97),vec3(1.5,.72,.36),low),day);c=mix(c,mix(li,c,.4),ci*smoothstep(.05,.3,v.y)*(1.-storm));}
  c+=mix(vec3(1.,.9,.72),vec3(1.4,.62,.24),low)*(smoothstep(.99985,.99994,sd)*disk*26.*cv+pow(sd,900.)*7.*cv*disk+pow(sd,60.)*.5+pow(sd,7.)*.22*day)*(1.-storm)*smoothstep(-.06,0.,a+.02);
  vec3 mn=uMn;float md=dot(v,mn),mr=acos(min(md,1.))/.0088;if(mr<1.05&&disk>.5){vec3 mx=normalize(cross(vec3(0.,1.,0.),mn)),my=cross(mn,mx);vec2 mq=vec2(dot(v,mx),dot(v,my))/.0088;float mz=sqrt(max(0.,1.-dot(mq,mq)));vec3 mN=mx*mq.x+my*mq.y-mn*mz;float ml=smoothstep(-.05,.18,dot(mN,s)),sea=smoothstep(.42,.62,fb(mq*2.1+11.))*.42+.12*fb(mq*7.);float e=(1.-smoothstep(.95,1.02,mr));c=mix(c,vec3(1.02,.99,.93)*(.9-sea)*(ml*mix(2.3,.75,day)+.02)+c*day*.7,e*cv*mix(1.,.55,day)*smoothstep(-.01,.02,v.y));}
  c+=vec3(.75,.82,1.)*pow(max(md,0.),160.)*.12*(1.-day)*uMl*(1.-storm);
  vec3 sc=mix(vec3(.012,.015,.022),vec3(.25,.28,.315),day);c=mix(c,sc,storm*.9);c=mix(c,vec3(0.),1.-cv)+cl.rgb*smoothstep(.004,.03,v.y);float bl=max(dot(v,uBolt),0.);c+=uFlash*vec3(.75,.82,1.)*(pow(bl,5.)*2.6*(.3+cl.a)+.22);c=mix(c,c*.55,smoothstep(0.,-.25,v.y));return c;}`;
export function sky() {
  const x = SKYU,
    m = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: x,
      vertexShader:
        'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 d;' + SKYF + 'void main(){gl_FragColor=vec4(skyCol(d,1.),1.);}',
    });
  const o = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 20), m);
  o.renderOrder = -5;
  o.frustumCulled = false;
  return { mesh: o, u: x };
}
export function lampMap(D) {
  const c = document.createElement('canvas');
  const LK = LITE ? 0.5 : 1;
  c.width = 1400 * LK;
  c.height = 4096 * LK;
  const x = c.getContext('2d');
  x.scale(LK, LK);
  x.fillStyle = '#000';
  x.fillRect(0, 0, 1400, 4096);
  x.globalCompositeOperation = 'lighter';
  for (const [a, b, k] of D.lamps) {
    const px = (a + 350) * 2,
      py = (1268 - b) * 2,
      R = k ? 46 : 30,
      g = x.createRadialGradient(px, py, 0, px, py, R);
    g.addColorStop(0, 'rgba(255,190,118,.78)');
    g.addColorStop(0.25, 'rgba(255,174,100,.34)');
    g.addColorStop(1, 'rgba(255,160,85,0)');
    x.fillStyle = g;
    x.fillRect(px - R, py - R, R * 2, R * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return LITE ? letGo(t) : t;
}
export function signTex() {
  const c = document.createElement('canvas');
  const N = A.SIGNS.length,
    k = LITE ? 0.5 : 1;
  c.width = 512 * k;
  c.height = N * 64 * k;
  const x = c.getContext('2d');
  x.scale(k, k);
  x.fillStyle = '#000';
  x.fillRect(0, 0, 512, N * 64);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  A.SIGNS.forEach((s, i) => {
    // three hands painted this street: a brush script, a plain sign shop and one that leans
    const [f, z] = [
      ['400 # Shrikhand, serif', 46],
      ['800 # Overpass, sans-serif', 44],
      ['italic 800 # Overpass, sans-serif', 44],
    ][(i * 7) % 3];
    let h = z;
    do x.font = f.replace('#', h-- + 'px');
    while (x.measureText(s).width > 486 && h > 20);
    x.fillText(s, 256, (N - i - 0.5) * 64 + (f[4] === '#' ? 1 : 3));
  });
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}
export function globes(D, gy) {
  const L = D.lamps,
    o = new THREE.InstancedMesh(
      PR.globeHi(),
      patch(new THREE.MeshStandardMaterial({ color: '#f4eedd', emissive: '#ffb765', emissiveIntensity: 0, roughness: 0.4 })),
      L.length,
    ),
    M = new THREE.Matrix4(),
    p = L.map(([x, v, k]) => [x, gy(x, -v) + (k ? 8.1 : 3.68), -v + (k ? 1.6 : 0)]);
  p.forEach((q, i) => o.setMatrixAt(i, M.makeTranslation(...q)));
  o.frustumCulled = false;
  const h = glow(p, 3.2);
  return { o, h };
}
export function farLamps(D) {
  const p = [];
  D.ctx.forEach(([h, y, r], i) => {
    if (i % 3) return;
    const a = r[0],
      b = r[1] || a,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    p.push([a[0] + ((b[1] - a[1]) / l) * 4, y + 4.2, -(a[1] - ((b[0] - a[0]) / l) * 4)]);
  });
  const h = glow(p, 5);
  h.material.fog = true;
  return h;
}
export function glow(p, size, col = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,214,150,1)');
  g.addColorStop(0.3, 'rgba(255,170,90,.35)');
  g.addColorStop(1, 'rgba(255,150,60,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  const h = new THREE.Points(
    G,
    new THREE.PointsMaterial({
      map: new THREE.CanvasTexture(c),
      size,
      color: col,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0,
      fog: false,
    }),
  );
  h.renderOrder = 8;
  h.frustumCulled = false;
  return h;
}
export function fireflies(D, gy) {
  const p = [];
  for (const s of D.squares) {
    const [a, b, c, d] = s[1],
      n = /Forsyth/.test(s[0]) ? 260 : 60;
    for (let i = 0; i < n; i++) {
      const x = a + Math.random() * (c - a),
        v = Math.max(b, d - 330) + Math.random() * (d - Math.max(b, d - 330));
      p.push([x, gy(x, -v) + 0.5 + Math.random() * 2.2, -v]);
    }
  }
  const h = glow(p, 0.5, '#d8ff7a');
  h.material.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime;
    s.vertexShader =
      'uniform float uTime;varying float vB;' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position+vec3(sin(uTime*.5+position.z),sin(uTime*.7+position.x)*.5,cos(uTime*.4+position.x))*.8;vB=pow(max(0.,sin(uTime*1.3+position.x*7.+position.z*3.)),6.);',
      );
    s.fragmentShader =
      'varying float vB;' +
      s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a*=vB;\n#include <opaque_fragment>');
  };
  return h;
}
export function ghost(g, gy) {
  const [u0, v0, u1, v1, h] = g.r[0],
    y = gy((u0 + u1) / 2, -(v0 + v1) / 2),
    q = [],
    L = (...a) => q.push(...a),
    V = (u, z, v) => [u, y + z, -v],
    c = [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ];
  for (let i = 0; i < 4; i++) {
    const a = c[i],
      b = c[(i + 1) % 4];
    L(
      ...V(a[0], 0, a[1]),
      ...V(b[0], 0, b[1]),
      ...V(a[0], h - 1, a[1]),
      ...V(b[0], h - 1, b[1]),
      ...V(a[0], 0, a[1]),
      ...V(a[0], h - 1, a[1]),
      ...V(a[0], h - 1, a[1]),
      ...V((u0 + u1) / 2, h + 0.6, (v0 + v1) / 2),
    );
  }
  for (const z of [0.6, 3.9])
    for (let i = 0; i < 5; i++) {
      const x = u0 + ((u1 - u0) * (i + 0.5)) / 5,
        w = 0.5;
      L(
        ...V(x - w, z + 0.5, v0),
        ...V(x + w, z + 0.5, v0),
        ...V(x + w, z + 0.5, v0),
        ...V(x + w, z + 2.6, v0),
        ...V(x + w, z + 2.6, v0),
        ...V(x - w, z + 2.6, v0),
        ...V(x - w, z + 2.6, v0),
        ...V(x - w, z + 0.5, v0),
      );
    }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
  const o = new THREE.LineSegments(G, new THREE.LineBasicMaterial({ color: '#ff4fa8', transparent: true, opacity: 0.95 })),
    f = new THREE.Mesh(
      new THREE.BoxGeometry(u1 - u0, h - 1, v1 - v0),
      new THREE.MeshBasicMaterial({ color: '#ff4fa8', transparent: true, opacity: 0.1, depthWrite: false }),
    );
  f.position.set((u0 + u1) / 2, y + (h - 1) / 2, -(v0 + v1) / 2);
  const r = new THREE.Group();
  r.add(o, f);
  return r;
}

// sweet tea in the air and on the ground: streaks that stretch with their speed, and dark spots that dry
export function teaDrops(n) {
  const g = new THREE.InstancedBufferGeometry(),
    a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4),
    b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4),
    born = new Float32Array(n);
  for (let i = 0; i < n; i++) a.array[i * 4 + 1] = -90;
  a.setUsage(THREE.DynamicDrawUsage);
  b.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setAttribute('aP', a);
  g.setAttribute('aV', b);
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    // marks these spots as moving, so the smoothing between frames doesn't wipe the stream away
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: PU({}),
    vertexShader: `attribute vec4 aP,aV;varying vec2 q;varying float vK;varying vec3 vL;${LITP}void main(){q=position.xy;vK=aV.w;vec3 c=aP.xyz,p;if(aV.w<0.){p=c+vec3(position.x,0.,position.y)*aP.w;}else{vec3 v=aV.xyz,ax=normalize(v+vec3(0.,1e-4,0.)),sd=normalize(cross(ax,cameraPosition-c)+vec3(1e-5));p=c+ax*position.y*(aP.w+length(v)*.014)+sd*position.x*max(aP.w,distance(c,cameraPosition)*.0032);}vL=c.y<-60.?vec3(0.):lit(c+vec3(0.,.1,0.),.5);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:
      'varying vec2 q;varying float vK;varying vec3 vL;void main(){float d=length(q);if(d>1.)discard;if(vK<0.){float k=(1.-smoothstep(.55,1.,d+.12*sin(atan(q.y,q.x)*5.)))*-vK;gl_FragColor=vec4(vL*vec3(.05,.02,.006)*k,k*.42);return;}float r=1.-d*d,sp=(1.-smoothstep(.05,.45,length(q-vec2(-.3,.25))));vec3 c=mix(vec3(.42,.17,.03),vec3(1.,.55,.16),smoothstep(.2,1.,r));gl_FragColor=vec4(vL*(c*.8+sp*1.1)*smoothstep(0.,.35,r),smoothstep(0.,.35,r)*.95);}',
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 6;
  o.visible = false;
  return {
    mesh: o,
    set(i, x, y, z, s, vx, vy, vz, k) {
      const A = a.array,
        B = b.array,
        j = i * 4;
      A[j] = x;
      A[j + 1] = y;
      A[j + 2] = z;
      A[j + 3] = s;
      B[j] = vx;
      B[j + 1] = vy;
      B[j + 2] = vz;
      B[j + 3] = k;
      if (k < 0) born[i] = 1;
    },
    show(v, dt) {
      o.visible = v;
      if (!v) return;
      for (let i = 0; i < n; i++)
        if (born[i] > 0) {
          born[i] -= dt / 22;
          b.array[i * 4 + 3] = -Math.min(1, Math.max(0.001, born[i] * 2.5));
          if (born[i] <= 0) a.array[i * 4 + 1] = -90;
        }
      a.needsUpdate = b.needsUpdate = true;
    },
  };
}

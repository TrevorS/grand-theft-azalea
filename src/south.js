// South of Forsyth: the Southside, Truman Parkway, Sandfly and Isle of Hope, in 1 km tiles that load around you.
// Ground, bridge decks, roof heights and tree crowns come from the laser survey; streets from OpenStreetMap;
// outlines from Overture Maps; colour from the 2025 aerial photo. Windows, doors, porches and signs are drawn by rule.
import * as THREE from 'three';
import { bend, bendMat } from './fell.js';
import { picture } from './lean.js';
import { patch, NOISE, BUMP, U, b64, foliage, wood, palms } from './world.js';
import { RTU } from './rt.js';
import { addDoor, DOORS } from './inside.js';
import { phase } from './signals.js';
import { laneAt } from './city.js';
import { pave, fitStreets, curbAt, u8 } from './pave.js';
import { M } from './kinds.js';
import { spots } from './spots.js';
import { buildMall, gap, inside as inMall, toW } from './mall.js';
import { skin, facade, canopy, homeSkin, dressHouse, yards } from './homes.js';

const { sin, cos, PI, abs, min, max, hypot, atan2, floor, sqrt, round, ceil, sign, pow } = Math;
const clamp = (x, a, b) => min(b, max(a, x)),
  lp = (a, b, t) => a + (b - a) * t;
const rng = (s) => () => {
  s = (s * 16807 + 11) % 2147483647;
  return s / 2147483647;
};
const lin = (h) => {
  const c = new THREE.Color(h);
  return [c.r, c.g, c.b];
};
const ZN = 780,
  SPEED = [6, 10.5, 11, 7, 13.5, 11, 16.5, 12, 18, 13, 21, 15, 26, 17]; // the seam with the old map, and m/s by street class
const CL = { SERVICE: 0, TERT: 4, SEC: 6, PRIM: 8, TRUNK: 10, MOTOR: 12 };

// ---------------------------------------------------------------- street network, joined to the one downtown
// who lettered a sign: most are plain, some lean, and about one in five got the brush
const hand = (t) => {
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 997;
  const k = t ? h % 5 : 1;
  return (z) => (k === 0 ? `400 ${z}px Shrikhand, serif` : `${k === 3 ? 'italic ' : ''}800 ${z}px Overpass, sans-serif`);
};
export function joinNet(D, J) {
  const ns = b64(J.n, Int32Array),
    em = b64(J.e, Int32Array),
    ew = b64(J.w, Uint8Array),
    pt = b64(J.p, Int16Array),
    hs = b64(J.h, Int16Array);
  const base = D.net.n.length,
    n = D.net.n.slice(),
    e = D.net.e.slice();
  for (let i = 0; i < ns.length; i += 2) n.push([ns[i] / 20, ns[i + 1] / 20, 0]);
  let q = 0,
    h = 0;
  for (let i = 0; i < ew.length; i++) {
    const [a, b, c, nm, f] = em.subarray(i * 5, i * 5 + 5),
      hc = f & 15,
      br = (f >> 8) & 1,
      p = [];
    let x = n[base + a][0],
      v = n[base + a][1];
    for (let k = 0; k < c; k++) {
      x += pt[q++] / 20;
      v += pt[q++] / 20;
      p.push([x, v]);
    }
    const o = {
      a: base + a,
      b: base + b,
      p,
      n: J.names[nm],
      hc,
      k: hc >= 12 ? 4 : hc >= 10 ? 3 : hc >= 6 ? 2 : hc === 0 ? 0 : hc >= 4 ? 1.5 : 1,
      w: ew[i] / 10,
      o: (f >> 4) & 1,
      l: (f >> 5) & 7,
      sv: (f >> 9) & 3,
      v: SPEED[hc],
      s: 1,
    };
    if (br) {
      o.h = [];
      for (let k = 0; k < c; k++) o.h.push(hs[h++] / 100 - 12);
    }
    e.push(o);
  }
  fitStreets(e, D.net.e.length, J);
  const cut = J.cut.map((i) => base + i),
    used = new Set();
  for (let i = 0; i < base; i++) {
    const m = n[i];
    if (m[2] !== 1 || m[1] > -770) continue;
    let bd = 14,
      r = -1;
    for (const c of cut) {
      const d = hypot(n[c][0] - m[0], n[c][1] - m[1]);
      if (d < bd && !used.has(c)) {
        bd = d;
        r = c;
      }
    }
    if (r < 0) continue;
    used.add(r);
    const t = e.find((x, j) => j >= D.net.e.length && (x.a === r || x.b === r));
    n[i] = [m[0], m[1], 0];
    e.push({
      a: i,
      b: r,
      p: [
        [m[0], m[1]],
        [n[r][0], n[r][1]],
      ],
      n: t.n,
      hc: t.hc,
      k: t.k,
      w: t.w,
      o: 0,
      l: t.l,
      v: t.v,
      s: 1,
      j: 1,
    });
  }
  for (const c of cut) if (!used.has(c)) n[c][2] = 1;
  D.all = {
    n,
    e,
    base,
    main: D.net.e.length,
    cut: cut.filter((c) => !used.has(c)),
    sig: J.sig.map((i) => base + i),
    stop: J.stop,
  };
  return D.all;
}

// ---------------------------------------------------------------- materials
const VARY = 'varying vec3 vW;varying vec3 vNw;';
export const vin = (s, a, b) => {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\n${VARY}${a}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vNw=normal;${b}`);
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>\n${NOISE}\n${VARY}${a.replace(/attribute[^;]*;/g, '')}uniform float uWet,uNight,uTime,uPud;float gRo;float gBump;vec3 gEm;`,
    )
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm;');
};

// the ground wears the aerial photo; close to you, grass, paving, marsh and water take over its detail
const groundMat = (map, mask, k) =>
  patch(Object.assign(new THREE.MeshStandardMaterial({ map, roughness: 0.95 }), { userData: { k: 'sgr' } }), (s) => {
    s.uniforms.tK = { value: mask };
    vin(s, 'varying vec2 vQ;', 'vQ=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tK;').replace(
      '#include <map_fragment>',
      `
  vec3 ph=texture2D(map,vMapUv).rgb,sm=textureLod(map,vMapUv,2.5).rgb;vec2 p=vec2(vW.x,-vW.z);float d=distance(vW,cameraPosition),nr=1.-smoothstep(18.,90.,d),md=1.-smoothstep(90.,420.,d);
  vec3 mk=texture2D(tK,vQ).rgb;float wt=smoothstep(.35,.65,mk.g+(vn(p*.35)-.5)*.25),mr=smoothstep(.35,.65,mk.r+(vn(p*.5)-.5)*.3)*(1.-wt);
  vec3 far=mix(vec3(dot(ph,vec3(.3,.59,.11))),ph,1.45)*.52;vec3 bs=mix(vec3(dot(sm,vec3(.3,.59,.11))),sm,1.5)*.52;float lum=dot(sm,vec3(.3,.59,.11)),gn=smoothstep(-.004,.03,sm.g-max(sm.r,sm.b*1.05)),dk=smoothstep(.02,.07,lum);
  gn=clamp(gn*step(.12,mk.b)+smoothstep(.36,.62,mk.b+(vn(p*.7)-.5)*.16),0.,1.);float n1=fb(p*.21),n2=fb(p*1.7),n3=vm(p*17.);
  vec4 tg=mtl(p/2.3,4.),ta=mtl(p/3.1,2.),tc=mtl(p/2.6,3.);
  vec3 grass=mix(vec3(.05,.082,.022),vec3(.15,.165,.055),clamp(n2*.8+lum*1.4,0.,1.))*(.72+.5*n1)*mix(1.,dt(tg,.244),.8*nr+.2);grass=mix(grass,vec3(.18,.135,.085)*(.7+.6*n2),smoothstep(.6,.78,fb(p*.33+9.))*.55*(1.-gn*.6));
  vec3 pave=mix(vec3(.075,.074,.073),vec3(.205,.198,.182),smoothstep(.1,.42,lum))*(.8+.35*n1)*mix(1.,dt(ta,.226),.7);vec3 dirt=vec3(.23,.185,.13)*(.75+.5*n2);
  pave=mix(pave,dirt,smoothstep(.045,.12,sm.r-sm.b)*.6);vec3 nrc=mix(pave,grass,max(gn,1.-dk));nrc=mix(nrc,nrc*(.45+1.4*sqrt(max(lum,.0)*2.2)),.55);
  vec3 c=mix(far*mix(1.,.78+.44*n2,md),nrc,nr*.88);gBump=(tg.a*.022*gn+ta.a*.008*(1.-gn))*nr;gRo=.95;gEm=vec3(0.);
  float hard=(1.-gn)*dk;c*=mix(1.,.74,smoothstep(.16,.42,lum)*(1.-gn));c*=1.-uWet*(.3+.1*hard);gRo=mix(gRo,.35,uWet*hard);
  if(mr>.01){float st=vn(vec2(p.x*3.1+p.y*.6,p.y*2.7)),bl=vm(vec2(p.x*23.,p.y*9.));vec3 sp=mix(vec3(.13,.165,.045),vec3(.36,.33,.12),clamp(.05+.9*n1+.5*(ph.g-.2),0.,1.))*(.62+.55*st)*mix(1.,.55+.9*bl,nr);sp=mix(sp,vec3(.075,.062,.045),smoothstep(.62,.72,fb(p*.13+40.))*.7);c=mix(c,mix(far*1.2,sp,.86),mr);gBump=mix(gBump,st*.05*nr,mr);}
  if(wt>.01){float h=vn(p*.55+uTime*vec2(.3,.17))+.6*vn(p*1.3-uTime*vec2(.21,.4))+.3*vn(p*3.7+uTime*.6);c=mix(c,mix(vec3(.028,.034,.024),vec3(.05,.052,.036),fb(p*.02)),wt);gRo=mix(gRo,.2,wt);gBump=mix(gBump,h*.03*(1.-smoothstep(25.,160.,d)),wt);}
  diffuseColor.rgb=c;`,
    );
  });

// asphalt, paint, curbs. aR: across, along, half width, distance to the nearest junction; aQ: class, lanes, one-way, signal
let RM;
export const roadMat = () =>
  (RM ||= patch(
    Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), { userData: { k: 'srd' } }),
    (s) => {
      vin(s, 'attribute vec4 aR;attribute vec4 aQ;varying vec4 vR;varying vec4 vQ;', 'vR=aR;vQ=aQ;');
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        `
  vec2 p=vec2(vW.x,-vW.z);float d=distance(vW,cameraPosition),nr=1.-smoothstep(12.,45.,d),k=floor(vQ.x+.5),ln=floor(vQ.y+.5),ow=vQ.z,x=vR.x,ax=abs(x),hw=vR.z,aw=max(.015,fwidth(x)*.8),n1=fb(p*.3),ag=vm(p*61.);
  vec4 ta=mtl(p/3.1,2.),tb=mtl(p.yx/7.7,2.);float big=step(5.5,k),mw=step(9.5,k),old=1.-big;
  vec3 c=mix(vec3(.12,.118,.115),vec3(.088,.087,.086),big)*(.8+.38*n1)*mix(1.,dt(ta,.226)*sqrt(dt(tb,.226)),.85);
  float cr=0.;if(d<50.&&k<11.5){vec2 q=p*.55+(vec2(vm(p*2.1),vm(p*2.1+40.))-.5)*.36;cr=(1.-smoothstep(.004,.02+aw*.3,vedge(q)))*smoothstep(.5,.66,fb(p*.05+k));}c=mix(c,vec3(.03),cr*.65*nr);
  float lw=ow>.5?(hw*2.-(mw>.5?2.6:.6))/max(ln,1.):(hw*2.-.7)/max(ln,1.),wh=exp(-pow(abs(fract((x+hw)/lw)-.5)-.26,2.)*90.);c*=1.-.13*wh;c*=1.+.1*smoothstep(.5,.7,fb(vec2(x*1.2,vR.y*.05)));
  float cb=step(hw,ax);if(k<9.5&&k>.5&&vR.w<4.6&&hw<90.)cb=0.;if(k<9.5){vec3 cc=vec3(.36,.345,.315)*(.8+.3*vn(p*3.));cc*=1.-.35*smoothstep(.49,.5,abs(fract(vR.y/3.05)-.5));c=mix(c,cc,cb);c*=1.-.5*smoothstep(.16,0.,abs(ax-hw))*step(ax,hw);}else c=mix(c,vec3(.2,.185,.16)*(.7+.6*n1),cb);
  float jd=vR.w,op=smoothstep(7.4,7.6,jd),W=0.,Y=0.;
  #define LN(q,w) (1.-smoothstep((w),(w)+aw,abs(q)))
  float dash=smoothstep(.0,.02,.27-abs(fract(vR.y/12.2)-.5)+.0);
  if(k>3.5&&ow<.5){float t=mod(ln,2.);if(t>.5&&ln>2.5){float cw=lw*.5;Y=max(LN(ax-cw,.055),LN(ax-cw+.24,.055)*step(.5,fract(vR.y/9.)));for(int i=1;i<4;i++){float q=cw+lw*float(i);if(q<hw-1.)W=max(W,LN(ax-q,.055)*dash);}}
   else{Y=max(LN(x-.14,.05),LN(x+.14,.05));if(ln<2.5&&k<5.5)Y=max(LN(x-.14,.05),LN(x+.14,.05)*step(.5,fract(vR.y/12.)));for(int i=1;i<4;i++){float q=lw*float(i);if(q<hw-1.)W=max(W,LN(ax-q,.055)*dash);}}if(k>5.5)W=max(W,LN(ax-hw+.45,.05));}
  else if(ow>.5&&k>5.5){float sh=mw>.5&&k>9.5?1.3:.3,st=hw-sh;for(int i=1;i<4;i++){float q=-st+lw*float(i);if(q<st-1.)W=max(W,LN(x-q,.055)*dash);}W=max(W,LN(x-st,.06));Y=max(Y,LN(x+st,.06));if(k>11.5)op=1.;}
  if(vQ.w>.5&&k>.5){float a=jd-6.6;W=max(W*op,smoothstep(.0,.03,.25-abs(a))*step(ax,hw-.3));float z=jd-4.4;W=max(W,step(abs(z),1.3)*smoothstep(.0,.03,.24-abs(fract(x/1.15)-.5))*step(ax,hw-.4));Y*=op;}else{W*=op;Y*=op;}
  float wr=.5+.45*smoothstep(.2,.62,fb(p*1.5));c=mix(c,vec3(.6,.59,.56),W*wr);c=mix(c,vec3(.6,.36,.045),Y*wr);
  float pd=smoothstep(.6-.3*uPud,.72-.3*uPud,fb(p*.22+9.)+.18*(1.-smoothstep(.2,1.2,hw-ax)))*uPud;c*=1.-uWet*(.36+.12*pd);gRo=mix(.9,mix(.36,.04,pd),max(uWet,pd));gBump=ta.a*.009*(1.-pd);gEm=vec3(0.);diffuseColor.rgb=c;`,
      );
    },
  ));
let WM;
const walkMat = () =>
  (WM ||= patch(Object.assign(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), { userData: { k: 'swk' } }), (s) => {
    vin(s, 'attribute vec2 aS;varying vec2 vS;', 'vS=aS;');
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `vec2 p=vec2(vW.x,-vW.z);float n=fb(p*.5);vec3 c=vec3(.4,.385,.35)*(.72+.42*n)*mix(1.,dt(mtl(p/2.6,3.),.092),.8);c*=1.-.45*smoothstep(.485,.5,abs(fract(vS.y/1.5)-.5));c=mix(c,vec3(.1,.13,.05),smoothstep(.62,.8,vn(p*2.3))*.4*smoothstep(.5,.75,abs(vS.x)));gRo=mix(.92,.4,uWet);gBump=0.;gEm=vec3(0.);diffuseColor.rgb=c*(1.-.35*uWet);`,
    );
  }));

// walls and roofs. aU: metres along and up; aT: material, seed, width, height
export { M };
let HM;
const houseMat = () =>
  (HM ||= patch(
    Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), {
      userData: { k: 'shs' },
    }),
    (s) => {
      bend(s, '');
      vin(s, 'attribute vec2 aU;attribute vec4 aT;varying vec2 vQ;varying vec4 vT;', 'vQ=aU;vT=aT;');
      s.fragmentShader = s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec3 c=diffuseColor.rgb;float d=distance(vW,cameraPosition),nr=1.-smoothstep(16.,60.,d),sd=vT.y,n1=fb(vQ*.45+sd*17.);int k=int(vT.x+.5);gRo=.85;gBump=0.;gEm=vec3(0.);float fw=max(fwidth(vQ.x),fwidth(vQ.y));
  if(k==0){float q=fract(vQ.y/.17),fy=fwidth(vQ.y)/.17,l=smoothstep(.0,.12+fy*1.6,q);c*=mix(.62+.4*l,.955,smoothstep(.05,.2,fy));c*=.86+.24*n1;gBump=(1.-q)*.012*nr;gRo=.6;}
  else if(k==1){vec4 b=bricks(vQ,vec2(.215,.075),.011);vec3 m=vec3(.42,.39,.34),br=c*(.66+.62*b.y);br=mix(br,br*vec3(.62,.6,.62),step(.86,b.w));c=mix(c*.98+.01,mix(m,br,b.x),b.z);if(uMat>.5){vec4 t=mtl(vQ/1.9,0.);c=mix(c,diffuseColor.rgb*t.rgb/vec3(.232,.133,.084)*.95,(1.-smoothstep(14.,40.,d))*.72);gBump=t.a*.012*nr;}c*=.84+.28*n1;gRo=.9;}
  else if(k==2){c*=.84+.28*n1;c*=pow(dt(mtl(vQ/2.3,1.),.429),1.5);gRo=.88;c*=1.-.25*smoothstep(.6,.75,fb(vec2(vQ.x*1.7,vQ.y*.12)));}
  else if(k==3){vec2 q=vec2(vQ.x/.3,vQ.y/.145);float r=floor(q.y);q.x+=h21(vec2(r,3.))*3.;float h=h21(vec2(floor(q.x),r)),f=fract(q.y),far=1.-smoothstep(.04,.16,fw);c*=mix(1.,(.72+.5*h)*(.7+.3*smoothstep(0.,.22,f)),far);c*=.78+.36*n1;c=mix(c,vec3(.05,.055,.04),smoothstep(.55,.8,fb(vec2(vQ.x*.5,vQ.y*.16)+sd*9.))*.4);gBump=(1.-f)*.01*nr*far;gRo=.92;}
  else if(k==4){c*=.8+.35*fb(vW.xz*.3);c*=1.-.12*smoothstep(.47,.5,abs(fract(vW.x/3.)-.5));gRo=.9;}
  else if(k==5||k==9||k==15){vec2 e=vT.zw,q=vQ;float fr=k==5?.055:.075;vec2 g=k==5?vec2(max(1.,floor(e.x/1.7+.5)),e.y>2.6?2.:1.):k==9?vec2(e.x>1.35?2.:1.,2.):vec2(1.,max(2.,floor(e.y/.9)));vec2 cell=q/e*g;if(k==5&&g.y>1.5){float s=.76*e.y;cell.y=q.y<s?q.y/s:1.+(q.y-s)/(e.y-s);}vec2 f=fract(cell),ez=k==5&&g.y>1.5?vec2(e.x/g.x,cell.y<1.?.76*e.y:.24*e.y):e/g;vec2 b=min(f,1.-f)*ez;vec2 bo=min(q,e-q);float bar=k==5?.03:.02,fm=max(1.-smoothstep(fr,fr+fw,min(bo.x,bo.y)),1.-smoothstep(bar,bar+fw,min(b.x,b.y)));
   vec3 fc=k==5?vec3(.055,.056,.058):c;vec3 V=normalize(vW-cameraPosition);float sh=h21(vec2(floor(sd*991.),floor(vW.y*.4)+3.)),cu=(1.-smoothstep(.3,.5,abs(q.x/e.x-.5)*1.));vec3 inn=k==5?mix(vec3(.05,.045,.04),vec3(.18,.16,.13),vn(vec2(cell.x*3.1+sd*50.,q.y*1.7))*smoothstep(e.y,0.,q.y)):mix(vec3(.26,.24,.21)*(.75+.25*sin(q.x*60.)),vec3(.012,.014,.016),step(.42,sh)*cu);
   float lit=step(1.-(k==5?.72:k==15?.6:.44),fract(sh*7.3+floor(uTime/140.)*.13))*uNight;gEm=lit*(k==5?vec3(1.,.84,.6)*.34*(.6+.7*vn(vec2(cell.x*2.7+sd*31.,q.y*1.3))):mix(vec3(1.,.6,.28),vec3(1.,.8,.55),sh)*.42)*(.55+.6*(1.-abs(q.y/e.y-.5)))*(1.-fm);c=mix(inn*.5,fc,fm);gRo=mix(.05,.5,fm);}
  else if(k==6){float q=fract(vQ.x/.3);c*=.7+.45*smoothstep(.0,.3,q)*smoothstep(1.,.7,q);c*=.8+.3*n1;c=mix(c,vec3(.2,.1,.05),smoothstep(.66,.82,fb(vec2(vQ.x*.8,vQ.y*.2)+sd*5.))*.45);gRo=.55;}
  else if(k==7){c*=.88+.18*n1;gRo=.5;}
  else if(k==8){c*=(.75+.4*n1)*mix(1.,dt(mtl(vQ/1.7,3.),.092),.9);gRo=.9;}
  else if(k==10){vec2 q=vQ/vT.zw;vec2 g=fract(vec2(q.x*2.,q.y*3.))-.5;float pn=(1.-smoothstep(.33,.38,max(abs(g.x),abs(g.y))));c*=.78+.3*pn;float lt=step(.8,q.y)*step(abs(q.x-.5),.34);c=mix(c,vec3(.02),lt);gEm=lt*uNight*vec3(1.,.7,.4)*.5;gRo=.35;}
  else if(k==11){c=vec3(.02);}
  else if(k==12){float q=fract(vQ.x/.42);c*=.76+.3*smoothstep(.03,.1,abs(q-.5))+.0;c*=.86+.22*n1;gRo=.38;}
  else if(k==13){vec2 g=vec2(vQ.x/vT.z*floor(vT.z/.6),vQ.y/.54);vec2 f=abs(fract(g)-.5);c*=.8+.24*(1.-smoothstep(.36,.44,max(f.x,f.y*1.02)));c*=1.-.5*smoothstep(.47,.5,f.y);gRo=.5;}
  else if(k==14){c=mix(c,vec3(.8,.78,.72),step(.5,fract(vQ.x/.7))*step(.5,sd));c*=.85+.2*n1;gRo=.9;}
  else if(k==16){float j=smoothstep(.487,.499,abs(fract(vQ.x/6.1)-.5));c*=.84+.25*n1;c*=1.-.35*j;float u=vQ.y/max(vT.w,1.);c=mix(c,c*vec3(.55,.5,.47),step(.1,sd)*(step(u,.18)+smoothstep(.8,.81,u)*(1.-smoothstep(.92,.93,u))*.6));gRo=.85;}
  else if(k==18){vec2 q=vQ/vec2(.145,1.);float g=abs(fract(q.x)-.5);c*=(.7+.5*h21(vec2(floor(q.x),3.)))*(1.-.75*smoothstep(.43,.49,g));c*=.8+.3*vn(vec2(q.x*7.,vQ.y*.8));gRo=.85;}
  else if(k==19){float w=vn(vW.xz*2.3+uTime*.4)+vn(vW.xz*4.1-uTime*.5);c=mix(vec3(.05,.42,.5),vec3(.25,.75,.8),smoothstep(.8,1.4,w));gRo=.06;gBump=w*.01;}
  else if(k==20){vec2 q=vec2(vQ.x+vQ.y,vQ.x-vQ.y)/.085;vec2 f=abs(fract(q)-.5);float px=max(fwidth(q.x),fwidth(q.y)),ps=min(fract(vQ.x/3.),1.-fract(vQ.x/3.))*3.,a=max(smoothstep(.46-px,.49,max(f.x,f.y)),step(ps,.035));a=max(a,step(abs(vQ.y-1.75),.03));if(px<.9?a<.4:h21(floor(gl_FragCoord.xy)+fract(uTime)*7.)>mix(.15,.035,smoothstep(1.,5.,px)))discard;c=vec3(.42,.43,.42)*(px<.9?1.:.6);gRo=.4;}
  else if(k==21){float x=abs(vQ.x),t=abs(fract(vQ.y/.55)-.5);c=vec3(.27,.255,.235)*(.6+.7*vm(vW.xz*9.))*(.8+.3*n1);c=mix(c,vec3(.13,.095,.07)*(.8+.4*h21(vec2(floor(vQ.y/.55),1.))),step(t,.2)*step(x,1.3));float r=abs(x-.72);c=mix(c,vec3(.32,.27,.24),step(r,.075));c=mix(c,vec3(.62,.6,.58),step(r,.03));gRo=mix(.95,.3,step(r,.035));}
  else if(k==22){vec2 q=vW.xz/.62;vec2 f=abs(fract(q)-.5),i=floor(q);float w=max(fwidth(q.x),fwidth(q.y));float g=1.-smoothstep(.47-w,.49,max(f.x,f.y));float ck=step(.5,h21(floor(i/5.)))*.5;c*=(.86+.16*h21(i))*mix(1.,.82,ck);vec2 r=abs(fract(q/5.)-.5);c=mix(c,vec3(.2,.15,.11),(1.-smoothstep(.085,.1,r.x+r.y))*.8);c*=mix(.7,1.,g);gRo=.2;gEm=c*.2;}
  else if(k==23){c*=.86+.2*n1;c*=.92+.13*vn(vQ*9.);gRo=.8;gEm=c*.2;}
  else if(k==24){vec2 q=vQ/2.4;vec2 f=abs(fract(q)-.5);float g=smoothstep(.485,.497,max(f.x,f.y));c*=1.-.22*g;float l=step(max(f.x,f.y*2.2),.17)*step(.4,fract(floor(q.x)*.5+floor(q.y)*.5));gEm=mix(c*.3,vec3(1.,.9,.74)*2.1,l);gRo=.9;}
  else if(k==25){float w=fract(sd*5.3);if(w>.48){float bh=vT.w>2.?1.62:vT.w;vec2 q=vec2(vQ.x/.07,vQ.y/bh);float i=floor(q.x),r=floor(q.y),fy=fract(q.y),g=h21(vec2(floor(i/7.),r+floor(sd*31.))),h=h21(vec2(i,r));float lo=.16+.3*g;float on=step(lo,fy)*step(fy,.86);vec3 t=mix(vec3(.62,.58,.5),mix(c,vec3(.08,.1,.16),step(.5,h21(vec2(g,2.)))),.35+.6*h21(vec2(g,5.)));t*=.72+.4*h;t*=.75+.25*smoothstep(0.,.3,abs(fract(q.x)-.5)*-2.+1.);c=mix(vec3(.5,.47,.42)*(.55+.45*fy),t,on);c=mix(c,vec3(.75),(1.-smoothstep(.006,.012,abs(fy-.88))));}
   else{vec2 q=vec2(vQ.x/.34,vQ.y/.42);vec2 i=floor(q),f=fract(q);float h=h21(i+floor(sd*97.)),s2=step(.14,f.y)*step(f.y,.35+.55*h)*step(.08,f.x)*step(f.x,.66+.3*h21(i+3.));vec3 t=mix(c,mix(vec3(.55,.5,.42),vec3(h21(i+7.),h21(i+11.),h21(i+17.))*.55+.06,.6),.6);c=mix(vec3(.36,.29,.22)*(.45+.6*step(f.y,.12)),t,s2);}gRo=.7;gEm=c*.34*vec3(1.,.94,.84);}
  else if(k==29){vec2 e=vT.zw,b=min(vQ,e-vQ);float w=fwidth(vQ.x),n=max(1.,floor(e.x/1.5+.5)),x=vQ.x/e.x*n,m=min(fract(x),1.-fract(x))*e.x/n;float fr2=1.-smoothstep(.045,.045+w,min(m,min(b.x,b.y)));float i=floor(x)+floor(sd*53.)*7.,h=h21(vec2(i,2.)),fx=(fract(x)-.5)*e.x/n+(h-.5)*.4,y=vQ.y-.42-.12*h;vec3 bk=mix(vec3(.72,.63,.5),vec3(.55,.58,.6),step(.5,fract(sd*9.1)))*(.5+.5*vQ.y/e.y);bk*=1.-.3*(1.-smoothstep(.0,.5,abs(vQ.y-.4)));vec3 g1=mix(vec3(.75,.7,.6),vec3(.07,.1,.17),step(.45,h21(vec2(i,4.)))),g2=mix(mix(vec3(.55,.18,.12),vec3(.62,.45,.2),step(.5,h)),vec3(.16,.28,.27),step(.6,h21(vec2(i,9.))));float wd=y>.62?mix(.115,.2,smoothstep(.62,.95,y))*(1.-smoothstep(1.0,1.13,y)):mix(.19,.115,smoothstep(.1,.62,y));float a2=smoothstep(wd+.01,wd-.01,abs(fx))*step(.08,y)*step(y,1.12);bk=mix(bk,(y>.58?g1:g2)*(1.-.35*smoothstep(0.,wd,abs(fx))),a2);bk=mix(bk,vec3(.3),step(abs(fx),.012)*step(y,.1)*step(-.1,y));bk=mix(bk,vec3(.83,.79,.72)*(1.-.3*smoothstep(0.,.09,abs(fx))),min(1.,(1.-smoothstep(.095,.105,length(vec2(fx*1.25,y-1.26))))+step(abs(fx),.035)*step(1.08,y)*step(y,1.2)));bk=mix(bk,vec3(.3,.24,.18),step(vQ.y,.35));c=mix(bk,vec3(.09,.09,.1),fr2);gRo=mix(.12,.5,fr2);gEm=c*.5*vec3(1.,.93,.82);}
  else if(k==26){vec2 f=abs(fract(vQ/vec2(1.,2.))-.5);float g=smoothstep(.46,.48,max(f.x,f.y*1.02));vec3 s2=vec3(.5,.72,1.)*1.5;if(sd>.8){float tr=1.2+1.1*vn(vec2(vQ.x*.5,3.))+.4*vn(vec2(vQ.x*2.1,7.));s2=mix(vec3(.6,.78,1.)*1.2,vec3(.12,.2,.07)*(.6+.9*vn(vQ*3.)),smoothstep(tr+.05,tr-.05,vQ.y));s2=mix(s2,vec3(.3,.31,.33),step(vQ.y,.9));}if(sd>.2&&sd<.4)s2=vec3(.16,.26,.36)*1.1;s2=mix(s2,vec3(.02,.03,.06),uNight);c=vec3(.1);gEm=mix(s2*(1.-.5*uWet),vec3(.32),g);gRo=.4;}
  else if(k==27){float q=fract(vQ.y/.19);c*=(.84+.18*h21(vec2(floor(vQ.y/.19),floor(vQ.x/2.7))))*mix(1.,.72,smoothstep(.9,.97,q));c*=.93+.1*vn(vec2(vQ.x*1.3,vQ.y*22.));gRo=.7;gEm=c*.2;}
  else if(k==28){c*=.92+.1*n1;gRo=.35;gEm=c*.2;}
  else if(k==17){gEm=mix(vec3(0.),vec3(1.,.72,.42)*7.,uNight);c=vec3(.7);}
  c*=mix(.62,1.,smoothstep(0.,1.3,vQ.y+step(2.5,vT.x)*step(vT.x,4.5)*9.+step(8.5,vT.x)*step(vT.x,15.5)*2.));c*=1.-.28*uWet;gRo=mix(gRo,gRo*.6,uWet);diffuseColor.rgb=c;`,
      );
    },
  ));

// ---------------------------------------------------------------- solid shapes for houses
class Build {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.t = [];
    this.c = [];
  }
  tri(a, b, c, ua, ub, uc, T, K) {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
      l = hypot(...n);
    if (l < 1e-7) return;
    for (const [v, q] of [
      [a, ua],
      [b, ub],
      [c, uc],
    ]) {
      this.p.push(v[0], v[1], v[2]);
      this.n.push((n[0] / l) * 127, (n[1] / l) * 127, (n[2] / l) * 127);
      this.u.push(q[0], q[1]);
      this.t.push(T[0], T[1], T[2], T[3]);
      this.c.push(K[0] * 255, K[1] * 255, K[2] * 255);
    }
  }
  quad(a, b, c, d, ua, ub, uc, ud, T, K) {
    this.tri(a, b, c, ua, ub, uc, T, K);
    this.tri(a, c, d, ua, uc, ud, T, K);
  }
  geo() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry(),
      at = (n, a, s, z = false) => {
        const b = new THREE.BufferAttribute(a, s, z);
        b.onUpload(function () {
          this.array = null;
        });
        g.setAttribute(n, b);
      };
    const P = new Float32Array(this.p);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.computeBoundingSphere();
    g.attributes.position.onUpload(function () {
      this.array = null;
    });
    at('normal', Int8Array.from(this.n), 3, true);
    at('aU', new Float32Array(this.u), 2);
    at('aT', new Float32Array(this.t), 4);
    at('color', Uint8Array.from(this.c), 3, true);
    this.p = this.n = this.u = this.t = this.c = null;
    return g;
  }
}
// a turned frame on the ground: local x and y in metres, height up
class Fr {
  constructor(B, x, z, y, th) {
    this.B = B;
    this.x = x;
    this.z = z;
    this.y = y;
    this.c = cos(th);
    this.s = sin(th);
  }
  P(a, b, h) {
    return [this.x + a * this.c - b * this.s, this.y + h, this.z - (a * this.s + b * this.c)];
  }
  // a wall from a to b (local), h0..h1, seen from outside when b is to the right
  wall(a, b, h0, h1, T, K, seed = 0, out = 0, u0 = 0) {
    const L = hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.02) return;
    const n = [((b[1] - a[1]) / L) * out, (-(b[0] - a[0]) / L) * out];
    const q = (p, h) => this.P(p[0] + n[0], p[1] + n[1], h),
      t = [T, seed, L, h1 - h0];
    this.B.quad(
      q(a, h0),
      q(b, h0),
      q(b, h1),
      q(a, h1),
      [u0, T > 4 && T !== 6 && T !== 16 && T !== 8 && T !== 7 ? 0 : h0],
      [u0 + L, T > 4 && T !== 6 && T !== 16 && T !== 8 && T !== 7 ? 0 : h0],
      [u0 + L, T > 4 && T !== 6 && T !== 16 && T !== 8 && T !== 7 ? h1 - h0 : h1],
      [u0, T > 4 && T !== 6 && T !== 16 && T !== 8 && T !== 7 ? h1 - h0 : h1],
      t,
      K,
    );
  }
  box(x0, x1, y0, y1, h0, h1, T, K, seed = 0) {
    const a = [x0, y0],
      b = [x1, y0],
      c = [x1, y1],
      d = [x0, y1];
    this.wall(a, b, h0, h1, T, K, seed);
    this.wall(b, c, h0, h1, T, K, seed);
    this.wall(c, d, h0, h1, T, K, seed);
    this.wall(d, a, h0, h1, T, K, seed);
    this.top(x0, x1, y0, y1, h1, T, K, seed);
  }
  top(x0, x1, y0, y1, h, T, K, seed = 0) {
    this.B.quad(
      this.P(x0, y0, h),
      this.P(x1, y0, h),
      this.P(x1, y1, h),
      this.P(x0, y1, h),
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
      [T, seed, x1 - x0, y1 - y0],
      K,
    );
  }
  // one roof plane: eave from a to b at he, ridge from c to d at hr
  plane(a, b, c, d, he, hr, T, K, seed) {
    const E = this.P(...a, he),
      F = this.P(...b, he),
      G = this.P(...c, hr),
      H = this.P(...d, hr),
      ax = [b[0] - a[0], b[1] - a[1]],
      L = hypot(...ax) || 1,
      t = (p) => ((p[0] - a[0]) * ax[0] + (p[1] - a[1]) * ax[1]) / L,
      r = (p) => hypot(abs((p[0] - a[0]) * ax[1] - (p[1] - a[1]) * ax[0]) / L, hr - he);
    this.B.quad(E, F, G, H, [0, 0], [L, 0], [t(c), r(c)], [t(d), r(d)], [T, seed, L, 1], K);
  }
}

const BRK = ['#74463a', '#85574a', '#6a4238', '#94695a', '#86635a', '#a88b7b', '#6b4a42', '#9c7f6c', '#7b5148'].map(lin),
  SID = [
    '#e8e4d8',
    '#d5dcd8',
    '#c9d3cf',
    '#e4d9bd',
    '#b9c4c9',
    '#d9cbb4',
    '#f0ede6',
    '#a9b8a6',
    '#cfd6dd',
    '#e9d8c4',
    '#9fb0b8',
    '#c8b89c',
  ].map(lin),
  STU = ['#d8cdb6', '#c9b99a', '#e4dccb', '#b7a68c', '#cbbfae', '#d6c3a4', '#a99c8b'].map(lin),
  TRIM = lin('#ece9e0'),
  DOORC = ['#5a1f1c', '#1f3340', '#2f4a36', '#6b4a2c', '#e4e0d4', '#23262a', '#7a2c24', '#1c4a55'].map(lin),
  AWNC = ['#7a2c24', '#24505a', '#2f5a3c', '#1f3350', '#a5722c', '#4a2a4a'].map(lin),
  WHT = [0.78, 0.77, 0.73],
  CON = [0.42, 0.405, 0.37];

// one building. f: base shape, g: detail that shows up close; hits: walls to bump into; D: what the tile hands over
function house(o, f, g, r, T) {
  const { e, p, k, flat, R, fr, near, roof, v, sd } = o,
    seed = sd,
    old = v > -4650;
  let wT, wC;
  const K = r();
  if (k === 0 || k === 1) {
    if (k === 1) {
      wT = K < 0.5 ? M.SIDING : K < 0.8 ? M.METAL : M.STUCCO;
      wC = SID[(r() * SID.length) | 0];
    } else if (old ? K < 0.3 : K < 0.6) {
      wT = M.BRICK;
      wC = BRK[(r() * BRK.length) | 0];
      if (r() < 0.12) wC = [0.74, 0.72, 0.67];
    } else if (old ? K < 0.88 : K < 0.9) {
      wT = M.SIDING;
      wC = SID[(r() * SID.length) | 0];
    } else {
      wT = M.STUCCO;
      wC = STU[(r() * STU.length) | 0];
    }
  } else if (k === 5) {
    wT = M.BRICK;
    wC = BRK[(r() * BRK.length) | 0];
  } else if (k === 6) {
    wT = K < 0.7 ? M.BRICK : M.SIDING;
    wC = K < 0.7 ? BRK[(r() * BRK.length) | 0] : TRIM;
  } else if (k === 4) {
    wT = K < 0.5 ? M.SIDING : M.STUCCO;
    wC = K < 0.5 ? SID[(r() * SID.length) | 0] : STU[(r() * STU.length) | 0];
  } else if (k === 3) {
    wT = K < 0.55 ? M.PANEL : M.METAL;
    wC = STU[(r() * STU.length) | 0];
  } else {
    wT = K < 0.4 ? M.BRICK : M.STUCCO;
    wC = K < 0.4 ? BRK[(r() * BRK.length) | 0] : STU[(r() * STU.length) | 0];
  }
  let HS = null;
  if (o.st >= 10) [wT, wC] = skin(o.st, r);
  else if (o.st && k === 0) {
    HS = homeSkin(o.st, o.yr, r);
    [wT, wC] = HS.w;
  }
  const m0 = max(...roof),
    rf = roof.map((q) => pow(max(0.05, q), 2.2) * 0.8 + 0.008),
    tin = !flat && old && r() < 0.12,
    rT = tin ? M.TIN : M.SHINGLE,
    big = R.reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a), R[0]),
    wM = min(big[2], big[3]);
  const inside = (x, y, me) => R.some((q) => q !== me && abs(x - q[0]) < q[2] + 0.05 && abs(y - q[1]) < q[3] + 0.05);
  const ftA = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ][fr];
  let front = null,
    fb = -1e9;
  const faces = [];
  for (const q of R) {
    const [cx, cy, hx, hy, ax] = q,
      F = [
        [[cx + hx, cy - hy], [cx + hx, cy + hy], 1, 0],
        [[cx - hx, cy + hy], [cx - hx, cy - hy], -1, 0],
        [[cx + hx, cy + hy], [cx - hx, cy + hy], 0, 1],
        [[cx - hx, cy - hy], [cx + hx, cy - hy], 0, -1],
      ];
    const hw = ax ? hy : hx,
      rise = flat ? 0 : clamp((p - e) * min(1, hw / wM), 0.5, 5.5),
      H = e + (flat ? 0.45 : 0);
    q.rise = rise;
    F.forEach((w, i) => {
      f.wall(w[0], w[1], -0.6, H, wT, wC, seed);
      const mx = (w[0][0] + w[1][0]) / 2 + w[2] * 0.4,
        my = (w[0][1] + w[1][1]) / 2 + w[3] * 0.4,
        L = hypot(w[1][0] - w[0][0], w[1][1] - w[0][1]);
      if (L > 1.6 && !inside(mx, my, q)) {
        const F1 = { a: w[0], b: w[1], n: [w[2], w[3]], L, q, i };
        faces.push(F1);
        if (i === fr) {
          const s = (ftA[0] ? cx * ftA[0] + hx : cy * ftA[1] + hy) + min(L, 9) * 0.35;
          if (s > fb) {
            fb = s;
            front = F1;
          }
        }
      }
    });
    if (flat) {
      f.top(cx - hx, cx + hx, cy - hy, cy + hy, e + 0.02, M.FLAT, [0.42 * m0 + 0.08, 0.41 * m0 + 0.08, 0.4 * m0 + 0.08], seed);
      f.wall([cx - hx, cy + hy - 0.22], [cx + hx, cy + hy - 0.22], e, H, M.CONC, CON);
      f.wall([cx + hx, cy - hy + 0.22], [cx - hx, cy - hy + 0.22], e, H, M.CONC, CON);
      if (k > 1 && hx * hy > 40) {
        const n = min(4, (1 + (hx * hy) / 160) | 0);
        for (let j = 0; j < n; j++) {
          const x = cx + (r() - 0.5) * hx * 1.3,
            y = cy + (r() - 0.5) * hy * 1.3;
          g.box(x - 0.8, x + 0.8, y - 0.6, y + 0.6, e, e + 0.95, M.METAL, [0.5, 0.5, 0.49], 0.3);
        }
      }
      continue;
    }
    const ov = 0.42,
      hip = q[5],
      hr = e + rise,
      sl = rise / hw,
      he = e - ov * sl;
    let c;
    if (ax) {
      const l = hx,
        w = hy,
        in_ = hip ? min(l * 0.92, w) : -ov;
      c = [
        [cx - l - ov, cy - w - ov],
        [cx + l + ov, cy - w - ov],
        [cx + l + ov, cy + w + ov],
        [cx - l - ov, cy + w + ov],
      ];
      const r0 = [cx - l + (hip ? in_ : -ov), cy],
        r1 = [cx + l - (hip ? in_ : -ov), cy];
      f.plane(c[0], c[1], r1, r0, he, hr, rT, rf, seed);
      f.plane(c[2], c[3], r0, r1, he, hr, rT, rf, seed);
      if (hip) {
        f.plane(c[1], c[2], r1, r1, he, hr, rT, rf, seed);
        f.plane(c[3], c[0], r0, r0, he, hr, rT, rf, seed);
      } else
        for (const s of [-1, 1])
          f.B.tri(
            f.P(cx + s * l, cy - w, e),
            f.P(cx + s * l, cy + w, e),
            f.P(cx + s * l, cy, hr),
            [0, e],
            [w * 2, e],
            [w, hr],
            [wT, seed, w * 2, 3],
            wC,
          );
    } else {
      const l = hy,
        w = hx,
        in_ = hip ? min(l * 0.92, w) : -ov;
      c = [
        [cx - w - ov, cy - l - ov],
        [cx + w + ov, cy - l - ov],
        [cx + w + ov, cy + l + ov],
        [cx - w - ov, cy + l + ov],
      ];
      const r0 = [cx, cy - l + (hip ? in_ : -ov)],
        r1 = [cx, cy + l - (hip ? in_ : -ov)];
      f.plane(c[1], c[2], r1, r0, he, hr, rT, rf, seed);
      f.plane(c[3], c[0], r0, r1, he, hr, rT, rf, seed);
      if (hip) {
        f.plane(c[0], c[1], r0, r0, he, hr, rT, rf, seed);
        f.plane(c[2], c[3], r1, r1, he, hr, rT, rf, seed);
      } else
        for (const s of [-1, 1])
          f.B.tri(
            f.P(cx - w, cy + s * l, e),
            f.P(cx + w, cy + s * l, e),
            f.P(cx, cy + s * l, hr),
            [0, e],
            [w * 2, e],
            [w, hr],
            [wT, seed, w * 2, 3],
            wC,
          );
    }
    for (let j = 0; j < 4; j++) f.wall(c[j], c[(j + 1) % 4], he - 0.2, he + 0.02, M.TRIM, TRIM);
  }
  const on = (F, t, off = 0) => [lp(F.a[0], F.b[0], t / F.L) + F.n[0] * off, lp(F.a[1], F.b[1], t / F.L) + F.n[1] * off],
    patchW = (F, t0, t1, h0, h1, T, C, s = seed, off = 0.03) => g.wall(on(F, t0), on(F, t1), h0, h1, T, C, s, off);
  if (HS && front) {
    const z = dressHouse(T, o, f, g, r, {
      st: o.st,
      yr: o.yr,
      e,
      flat,
      seed,
      faces,
      front,
      fr,
      wall: HS.w,
      frontWall: HS.front,
      rT,
      rf,
      flag: o.flag,
      d: o.d,
      R,
    });
    o.door = z.door;
    o.porch = z.porch;
    if (!flat && r() < [0, 0.7, 0.45, 0.6, 0.4, 0.2][o.st]) {
      const x = big[0] + (big[4] ? (r() - 0.5) * big[2] : 0),
        y = big[1] + (big[4] ? 0 : (r() - 0.5) * big[3]);
      g.box(x - 0.45, x + 0.45, y - 0.35, y + 0.35, e, e + big.rise + 0.8, M.BRICK, BRK[0]);
    }
    if (faces.length > 2) {
      const F = faces.find((q) => q !== front && q.L > 4) || faces[0],
        c = on(F, F.L * 0.8, 0.7);
      g.box(c[0] - 0.4, c[0] + 0.4, c[1] - 0.4, c[1] + 0.4, -0.1, 0.8, M.METAL, [0.52, 0.52, 0.5]);
    }
    return o;
  }
  if (o.st >= 10) {
    for (const F of faces) {
      const big1 = F.L > 26 ? f : g,
        d = facade(T, big1, big1, F, o.st, e, seed, r, F === front, o.names || [], [wT, wC]);
      if (d) o.door = d;
    }
    return o;
  }
  const fh = e > 5 ? e / floor(e / 2.8) : e,
    fl = e > 5 ? floor(e / 2.8) : 1;
  let door = null,
    gar = null;
  if (k === 0 && front) {
    const F = front,
      dw = 0.98;
    if (!old && F.L > 13.5 && r() < 0.45) {
      const s = r() < 0.5;
      gar = s ? [0.7, 5.5] : [F.L - 5.5, F.L - 0.7];
      patchW(F, gar[0], gar[1], 0.05, 2.2, M.GARAGE, WHT);
    }
    const lo = gar && gar[0] < 2 ? gar[1] + 0.8 : 0.6,
      hi = gar && gar[0] > 2 ? gar[0] - 0.8 : F.L - 0.6;
    const t = clamp(F.L * (0.36 + r() * 0.28), lo + 0.6, max(lo + 0.6, hi - 0.6));
    door = [F, t];
    const dc = DOORC[(r() * DOORC.length) | 0];
    patchW(F, t - dw / 2 - 0.13, t + dw / 2 + 0.13, 0.28, 2.52, M.TRIM, TRIM, seed, 0.02);
    patchW(F, t - dw / 2, t + dw / 2, 0.3, 2.4, M.DOOR, dc, seed, 0.045);
    const depth = o.near ? (r() < (old ? 0.75 : 0.42) ? 1.9 + r() * 0.9 : 0.95) : 0.95,
      pw = depth > 1.5 ? (old ? min(F.L, 4 + r() * 5) : 3.4) : 1.7,
      a = clamp(t - pw / 2, 0, F.L - 0.4),
      b = clamp(t + pw / 2, 0.5, F.L);
    const Q = (x, o1) => on(F, x, o1);
    const slab = (a1, b1, o0, o1, h0, h1, T2, C2) => {
      const A = Q(a1, o0),
        B1 = Q(b1, o0),
        C1 = Q(b1, o1),
        D1 = Q(a1, o1);
      g.wall(D1, C1, h0, h1, T2, C2);
      g.wall(A, D1, h0, h1, T2, C2);
      g.wall(C1, B1, h0, h1, T2, C2);
      g.B.quad(
        g.P(...A, h1),
        g.P(...B1, h1),
        g.P(...C1, h1),
        g.P(...D1, h1),
        [0, 0],
        [b1 - a1, 0],
        [b1 - a1, o1 - o0],
        [0, o1 - o0],
        [T2, seed, 1, 1],
        C2,
      );
    };
    slab(a, b, 0, depth, -0.6, 0.28, M.CONC, CON);
    slab(t - 0.75, t + 0.75, depth, depth + 0.32, -0.6, 0.13, M.CONC, CON);
    if (depth > 1.5) {
      const top = min(e - 0.1, 2.75),
        n = max(2, round((b - a) / 2.4) + 1);
      for (let i = 0; i < n; i++) {
        const x = lp(a + 0.14, b - 0.14, i / (n - 1));
        slab(x - 0.07, x + 0.07, depth - 0.24, depth - 0.1, 0.28, top, M.TRIM, TRIM);
      }
      const A = Q(a - 0.3, 0),
        B1 = Q(b + 0.3, 0),
        C1 = Q(b + 0.3, depth + 0.3),
        D1 = Q(a - 0.3, depth + 0.3);
      g.B.quad(
        g.P(...D1, top),
        g.P(...C1, top),
        g.P(...B1, top + 0.55),
        g.P(...A, top + 0.55),
        [0, 0],
        [b - a, 0],
        [b - a, depth],
        [0, depth],
        [rT, seed, 1, 1],
        rf,
      );
      g.wall(D1, C1, top - 0.22, top + 0.02, M.TRIM, TRIM);
      g.wall(A, D1, top - 0.22, top, M.TRIM, TRIM);
      g.wall(C1, B1, top - 0.22, top, M.TRIM, TRIM);
    }
    o.porch = [F, a, b, depth, t];
    if (r() < 0.5 && !flat) {
      const x = big[0] + (big[4] ? (r() - 0.5) * big[2] : 0),
        y = big[1] + (big[4] ? 0 : (r() - 0.5) * big[3]);
      g.box(x - 0.45, x + 0.45, y - 0.35, y + 0.35, e, e + big.rise + 0.8, M.BRICK, BRK[0]);
    }
  }
  if (k === 3)
    for (const F of faces)
      if (F !== front && F.L > 9)
        for (let i = 0, n = floor(F.L / 11); i < n; i++)
          if (r() < 0.45) {
            const t = (F.L * (i + 0.5)) / n;
            patchW(F, t - 1.9, t + 1.9, 0.05, min(4.1, e - 0.6), M.GARAGE, r() < 0.5 ? [0.55, 0.55, 0.53] : [0.3, 0.34, 0.36]);
          }
  const shut = k === 0 && r() < 0.35 ? DOORC[(r() * DOORC.length) | 0] : null;
  if (k !== 1 && k !== 3)
    for (const F of faces) {
      if (k === 2 && F.i === fr) continue;
      const wd = k === 6 ? 1 : k === 0 ? (r() < 0.4 ? 1.7 : 1.02) : 1.35,
        sp = k === 6 ? 3.2 : k === 0 ? 3.1 : k === 5 ? 2.6 : 3.3,
        n = floor((F.L - 0.9) / sp) || (F.L > 2.6 ? 1 : 0);
      if (k === 2 && r() < 0.6) continue;
      for (let l = 0; l < fl; l++)
        for (let i = 0; i < n; i++) {
          const t = (F.L * (i + 0.5)) / n;
          if (
            door &&
            door[0] === F &&
            l === 0 &&
            (abs(t - door[1]) < wd / 2 + 0.85 || (gar && t > gar[0] - wd / 2 - 0.2 && t < gar[1] + wd / 2 + 0.2))
          )
            continue;
          if (k === 0 && r() < 0.12) continue;
          const h0 = (e > 5 ? l * fh : 0) + (k === 6 ? 1.1 : 0.92),
            h1 = min(k === 6 ? e - 0.5 : h0 + 1.38, e - 0.12);
          if (h1 - h0 < 0.6) continue;
          patchW(
            F,
            t - wd / 2,
            t + wd / 2,
            h0,
            h1,
            k === 6 ? M.TALL : M.WIN,
            k === 2 ? [0.12, 0.12, 0.12] : TRIM,
            fractS(seed + i * 0.137 + l * 0.31 + F.i * 0.57),
          );
          if (shut && F.i === fr)
            for (const s of [-1, 1])
              patchW(F, t + s * (wd / 2 + 0.23) - 0.18, t + s * (wd / 2 + 0.23) + 0.18, h0, h1, M.SIDING, shut, 0, 0.04);
        }
    }
  if ((k === 2 || k === 3) && front) {
    const F = front,
      hh = min(3.1, e - 0.7),
      a = k === 3 ? F.L * 0.5 - min(9, F.L * 0.28) : 0.5,
      b = k === 3 ? F.L * 0.5 + min(9, F.L * 0.28) : F.L - 0.5;
    patchW(F, a, b, 0.1, hh, M.STORE, WHT);
    door = [F, F.L / 2];
    if (k === 3 && F.L > 24) {
      const Q = (x, o1) => on(F, x, o1),
        h = e + 1.3;
      g.wall(Q(a - 1, 1.6), Q(b + 1, 1.6), hh + 0.3, h, M.STUCCO, wC, seed);
      g.wall(Q(a - 1, 0), Q(a - 1, 1.6), -0.3, h, M.STUCCO, wC);
      g.wall(Q(b + 1, 1.6), Q(b + 1, 0), -0.3, h, M.STUCCO, wC);
      g.wall(Q(a - 1, 1.6), Q(a - 0.2, 1.6), -0.3, hh + 0.3, M.STUCCO, wC);
      g.wall(Q(b + 0.2, 1.6), Q(b + 1, 1.6), -0.3, hh + 0.3, M.STUCCO, wC);
      o.sign = [F, 1.68, hh + 0.3, h, a, b];
    } else {
      if (r() < 0.55) {
        const c = AWNC[(r() * AWNC.length) | 0],
          A = on(F, a, 0),
          B1 = on(F, b, 0),
          C1 = on(F, b, 1.3),
          D1 = on(F, a, 1.3);
        g.B.quad(
          g.P(...D1, hh - 0.25),
          g.P(...C1, hh - 0.25),
          g.P(...B1, hh + 0.45),
          g.P(...A, hh + 0.45),
          [0, 0],
          [b - a, 0],
          [b - a, 1.4],
          [0, 1.4],
          [M.AWN, r(), 1, 1],
          c,
        );
      }
      o.sign = [F, 0.06, max(hh + 0.15, e - 0.75), e + 0.3, a, b];
    }
  }
  if (k === 6 && front && !flat) {
    const F = front,
      c = on(F, F.L / 2, -2.2),
      y = e + big.rise * 0.7;
    g.box(c[0] - 1.1, c[0] + 1.1, c[1] - 1.1, c[1] + 1.1, e * 0.6, y + 2.6, M.SIDING, TRIM);
    for (let i = 0; i < 4; i++) {
      const s = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ],
        A = s[i],
        B1 = s[(i + 1) % 4];
      g.B.tri(
        g.P(c[0] + A[0] * 1.3, c[1] + A[1] * 1.3, y + 2.6),
        g.P(c[0] + B1[0] * 1.3, c[1] + B1[1] * 1.3, y + 2.6),
        g.P(c[0], c[1], y + 9),
        [0, 0],
        [2.6, 0],
        [1.3, 6],
        [M.TIN, seed, 1, 1],
        [0.2, 0.21, 0.21],
      );
    }
    patchW(F, F.L / 2 - 0.95, F.L / 2 + 0.95, 0.2, 2.7, M.DOOR, DOORC[0], seed, 0.05);
    door = [F, F.L / 2];
    o.sign = [F, 0.06, min(e - 0.5, 3.1), min(e, 3.6), F.L * 0.2, F.L * 0.8];
  }
  if (k === 5 || k === 4)
    if (front) {
      const F = front,
        t = F.L / 2;
      patchW(F, t - 1.4, t + 1.4, 0.1, 2.6, M.STORE, WHT);
      door = [F, t];
      o.sign = [F, 0.06, 2.8, 3.5, max(0, t - 6), min(F.L, t + 6)];
    }
  if (k === 0 && faces.length > 2) {
    const F = faces.find((q) => q !== front && q.L > 4) || faces[0],
      c = on(F, F.L * 0.8, 0.7);
    g.box(c[0] - 0.4, c[0] + 0.4, c[1] - 0.4, c[1] + 0.4, -0.1, 0.8, M.METAL, [0.52, 0.52, 0.5]);
  }
  o.door = door;
  return o;
}
const fractS = (x) => x - floor(x);

const SGN = (J) => (J.s || []).find((q) => q[0] === J.mall.i)?.[1] || [];
// ---------------------------------------------------------------- one tile
const yieldEvery = (n, k) => k % n === n - 1;
class Tile {
  constructor(S, i, j) {
    this.S = S;
    this.i = i;
    this.j = j;
    this.x0 = S.u0 + i * 1024;
    this.z0 = -S.v1 + j * 1024;
    this.key = i + '_' + j;
    this.g = null;
    this.group = new THREE.Group();
    this.cells = new Map();
    this.lamps = [];
    this.cars = [];
    this.heads = [];
    this.blocks = [];
    this.dispose = [];
    this.state = 0;
    this.doors = [];
    this.loops = [];
    this.words = [];
    this.shrubs = [];
  }
  put(k, o) {
    const c = this.cells.get(k);
    c ? c.push(o) : this.cells.set(k, [o]);
  }
  solid(o, R) {
    for (let a = floor((o.x - R) / 10); a <= floor((o.x + R) / 10); a++)
      for (let b = floor((o.z - R) / 10); b <= floor((o.z + R) / 10); b++) this.put(a + b * 4096, o);
  }
  // height of the ground mesh itself, triangle for triangle
  y(x, z) {
    const a = clamp((x - this.x0) / 8, 0, 127.999),
      b = clamp((z - this.z0) / 8, 0, 127.999),
      i = a | 0,
      j = b | 0,
      u = a - i,
      v = b - j,
      g = this.g,
      k = j * 129 + i,
      A = g[k],
      B = g[k + 1],
      C = g[k + 129],
      D = g[k + 130];
    return u + v < 1 ? A + (B - A) * u + (C - A) * v : D + (C - D) * (1 - u) + (B - D) * (1 - v);
  }
  kind(x, z) {
    if (!this.mk) return 0;
    const a = clamp(((x - this.x0) / 4) | 0, 0, 255),
      b = clamp(((z - this.z0) / 4) | 0, 0, 255),
      q = (b * 256 + a) * 4;
    return this.mk[q + 1] > 127 ? 2 : this.mk[q] > 127 ? 1 : 0;
  }
  mesh(g, m, o = {}) {
    if (!g) return null;
    const q = new THREE.Mesh(g, m);
    q.castShadow = !!o.cast;
    q.receiveShadow = true;
    q.matrixAutoUpdate = false;
    this.group.add(q);
    this.dispose.push(g);
    return q;
  }
  // 0 open ground, 1 street, 2 lane, 3 lot, 4 driveway, 5 island, 6 sidewalk
  paved(x, z) {
    const a = floor(x - this.x0),
      b = floor(z - this.z0);
    return !this.hard || a < 0 || b < 0 || a > 1023 || b > 1023 ? 0 : this.hard[b * 1024 + a];
  }
  // is this spot in a lane somebody drives in? A 1 m grid, painted once per tile from the lanes themselves
  lane(x, z) {
    let g = this.lg;
    if (!g) {
      g = this.lg = new Uint8Array(1024 * 1024);
      const set = new Set(this.S.net.near(this.x0 + 512, this.z0 + 512, 760));
      for (const l of set) {
        if (l.e.h) continue;
        const L = laneAt(l, 0) && l.len;
        for (let s = -9; s <= L + 9; s += 0.8) {
          const q = laneAt(l, min(max(s, 0), L)),
            k = s < 0 ? s : s > L ? s - L : 0,
            a = q[0] + q[2] * k - this.x0,
            b = q[1] + q[3] * k - this.z0;
          for (const o of [-1.25, -0.4, 0.4, 1.25]) {
            const i = floor(a - q[3] * o),
              j = floor(b + q[2] * o);
            if (i >= 0 && j >= 0 && i < 1024 && j < 1024) g[j * 1024 + i] = 1;
          }
        }
      }
    }
    const i = floor(x - this.x0),
      j = floor(z - this.z0);
    return i >= 0 && j >= 0 && i < 1024 && j < 1024 && g[j * 1024 + i];
  }
  // the nearest standing room outside the lanes, stepping away from the road
  aside(u, v, nu, nv, far = 6) {
    for (let k = 0; k <= far; k += 0.5) if (!this.lane(u + nu * k, -v - nv * k)) return [u + nu * k, v + nv * k];
    return null;
  }
  *build(J, im) {
    const S = this.S,
      x0 = this.x0,
      z0 = this.z0,
      r = rng(this.i * 131 + this.j * 977 + 7),
      LITE = S.LITE;
    // ground
    const h = b64(J.g, Int16Array),
      g = (this.g = new Float32Array(129 * 129));
    for (let k = 0; k < g.length; k++) g[k] = h[k] / 100 - 12;
    if (this.j === 0)
      for (let c = 0; c < 129; c++) {
        const x = x0 + c * 8;
        if (abs(x) < 358) {
          const y = S.gy0(clamp(x, -349.5, 349.5), 779.4),
            y1 = g[c];
          g[c] = y - 0.01;
          g[c + 129] = lp(y, g[c + 129], 0.5);
        }
      }
    const N = 128,
      gg = new THREE.BufferGeometry(),
      P = new Float32Array(129 * 129 * 3),
      UV = new Float32Array(129 * 129 * 2),
      I = new Uint16Array(N * N * 6);
    let q = 0;
    for (let b = 0; b < 129; b++)
      for (let a = 0; a < 129; a++) {
        const k = b * 129 + a;
        P[k * 3] = x0 + a * 8;
        P[k * 3 + 1] = g[k] - 0.02;
        P[k * 3 + 2] = z0 + b * 8;
        UV[k * 2] = ((a / 128) * 1023 + 0.5) / 1024;
        UV[k * 2 + 1] = 1 - ((b / 128) * 1023 + 0.5) / 1024;
        if (a < N && b < N) {
          I[q++] = k;
          I[q++] = k + 129;
          I[q++] = k + 1;
          I[q++] = k + 1;
          I[q++] = k + 129;
          I[q++] = k + 130;
        }
      }
    gg.setAttribute('position', new THREE.BufferAttribute(P, 3));
    gg.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
    gg.setIndex(new THREE.BufferAttribute(I, 1));
    gg.computeVertexNormals();
    im.colorSpace = THREE.SRGBColorSpace;
    im.anisotropy = 8;
    this.dispose.push(im);
    let mask = S.blank;
    if (J.m) {
      const e = new Image();
      e.src = 'data:image/png;base64,' + J.m;
      const st = { ok: 0 };
      e.onload = () => {
        st.ok = 1;
      };
      e.onerror = () => {
        st.ok = 2;
      };
      while (!st.ok) yield 1;
      if (st.ok === 1) {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const X = c.getContext('2d', { willReadFrequently: true });
        X.drawImage(e, 0, 0);
        this.mk = X.getImageData(0, 0, 256, 256).data;
        mask = new THREE.CanvasTexture(c);
        mask.colorSpace = THREE.NoColorSpace;
        this.dispose.push(mask);
      }
    }
    const gm = groundMat(im, mask);
    this.dispose.push(gm);
    const gmesh = this.mesh(gg, gm);
    gmesh.renderOrder = 0;
    this.gm = gmesh;
    yield;
    if (J.v) yield* pave(this, J.v, S, S.byTile.get(this.key) || [], walkMat);
    {
      // where grass may grow: green in the infrared photo and not paved
      const H = this.hard,
        G = (this.lawn = new Uint8Array(512 * 512));
      for (let i = 0; i < G.length; i++) {
        const a = i & 511,
          b = i >> 9,
          k = b * 2048 + a * 2;
        if (H && (H[k] || H[k + 1] || H[k + 1024] || H[k + 1025])) continue;
        const vg = this.mk ? this.mk[((b >> 1) * 256 + (a >> 1)) * 4 + 2] : 0;
        G[i] = clamp((vg - 95) * 3.2, 0, 255);
      }
      yield;
    }
    yield* this.roads(r);
    if (J.y2) yield* yards(this, J.y2, Build, houseMat);
    yield* this.houses(J, r);
    if (J.mall) {
      this.mall = 1;
      yield* buildMall(this, Build, Fr, houseMat, SGN(J));
    }
    yield* spots(this, J, Build, Fr, houseMat);
    yield* this.extras(J.x);
    yield* this.signs();
    yield* this.lettering();
    yield* this.trees(J, r);
    this.state = 2;
  }
  // ---- streets
  *roads(r) {
    const S = this.S,
      N = S.N,
      x0 = this.x0,
      z0 = this.z0,
      E = S.byTile.get(this.key) || [],
      A = { p: [], r: [], q: [], i: [] },
      W = { p: [], s: [], i: [] },
      inT = (u, v) => u >= x0 && u < x0 + 1024 && -v >= z0 && -v < z0 + 1024,
      poles = [],
      wires = [],
      cob = [],
      B = new Build();
    let n = 0;
    const y = (u, v) => S.ground(u, -v, this),
      clear = (u, v) => {
        const k = this.paved(u, -v);
        return (k < 1 || k > 4) && !this.lane(u, -v);
      };
    for (const ei of E) {
      if (yieldEvery(60, n++)) yield;
      const e = N.e[ei],
        big = e.hc >= 10,
        hw = e.w / 2,
        cb = big ? 0.9 : e.k ? 0.34 : 0,
        P = [],
        sA = S.deg[e.a] > 2 || e.j ? 0 : 99,
        sB = S.deg[e.b] > 2 ? 0 : 99,
        sg = (S.sigN.has(e.a) ? 1 : 0) | (S.sigN.has(e.b) ? 2 : 0),
        H = e.h;
      if (!e.c) S.measure(e);
      // walk the line in short steps so it lies on the ground
      for (let i = 0; i < e.p.length - 1; i++) {
        const a = e.p[i],
          b = e.p[i + 1],
          l = e.c[i + 1] - e.c[i],
          m = max(1, ceil(l / (H ? 6 : 4.5)));
        for (let k = 0; k < m; k++) {
          const t = k / m;
          P.push([lp(a[0], b[0], t), lp(a[1], b[1], t), e.c[i] + l * t, H ? lp(H[i], H[i + 1], t) : null]);
        }
      }
      {
        const z = e.p.length - 1;
        P.push([e.p[z][0], e.p[z][1], e.len, H ? H[z] : null]);
      }
      const cs = e.w > 6 ? [-hw - cb, -hw * 0.55, 0, hw * 0.55, hw + cb] : [-hw - cb, 0, hw + cb],
        nc = cs.length,
        nm = P.map((p, i) => {
          const a = P[max(0, i - 1)],
            b = P[min(P.length - 1, i + 1)],
            l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
        });
      let last = -9;
      const row = (i) => {
        const p = P[i],
          b = A.p.length / 3,
          jd = min(p[2] + sA, e.len - p[2] + sB);
        for (const c of cs) {
          const u = p[0] + nm[i][0] * c,
            v = p[1] + nm[i][1] * c;
          A.p.push(u, H ? p[3] : y(u, v) + 0.05 + e.k * 0.006, -v);
          A.r.push(c, p[2], hw, jd > 90 ? 90 : jd);
          const near = p[2] + sA < e.len - p[2] + sB ? 1 : 2;
          A.q.push(e.hc, e.l, e.o, sg & near && jd < 40 ? 1 : 0);
        }
        return b;
      };
      let prev = -1;
      const rib = H || e.j || !this.hard; // only bridges and the seam still need a ribbon
      for (let i = 0; rib && i < P.length - 1; i++) {
        const m = [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2];
        if (!inT(...m)) {
          prev = -1;
          continue;
        }
        const a = prev >= 0 ? prev : row(i),
          b = row(i + 1);
        prev = b;
        for (let z = 0; z < nc - 1; z++) A.i.push(a + z, a + z + 1, b + z, b + z, a + z + 1, b + z + 1);
      }
      // round off the corners where streets meet
      for (const [nd, p] of [
        [e.a, P[0]],
        [e.b, P[P.length - 1]],
      ])
        if (rib && !H && S.deg[nd] !== 2 && e.k && !S.capped.has(this.key + nd) && inT(p[0], p[1])) {
          S.capped.add(this.key + nd);
          this.caps = this.caps || [];
          this.caps.push(this.key + nd);
          let R = 0;
          for (const o of S.at(nd)) if (N.e[o].k) R = max(R, N.e[o].w / 2);
          if (S.deg[nd] === 1) R += e.w > 6 && e.k < 1.5 && !N.n[nd][2] ? 4.2 : 0;
          const b = A.p.length / 3,
            m = 14;
          A.p.push(p[0], y(p[0], p[1]) + 0.034, -p[1]);
          A.r.push(0, 0, 99, 0);
          A.q.push(e.hc, 1, 0, 0);
          for (let k = 0; k <= m; k++) {
            const t = (k / m) * 2 * PI,
              u = p[0] + cos(t) * R,
              v = p[1] + sin(t) * R;
            A.p.push(u, y(u, v) + 0.034, -v);
            A.r.push(0, 0, 99, 0);
            A.q.push(e.hc, 1, 0, 0);
            if (k) A.i.push(b, b + k, b + k + 1);
          }
        }
      // sidewalks: the older grid, and the main streets everywhere
      const wk = !this.hard && !H && !big && e.k && (e.k >= 1.5 || e.p[0][1] > -4700) && e.len > 22;
      if (wk)
        for (const s of [-1, 1]) {
          let pv = -1;
          const L = [];
          for (let i = 0; i < P.length; i++) {
            const p = P[i],
              t0 = S.deg[e.a] > 2 ? 8 : 1,
              t1 = S.deg[e.b] > 2 ? 8 : 1;
            if (p[2] < t0 || p[2] > e.len - t1 || !inT(p[0], p[1])) {
              pv = -1;
              continue;
            }
            const b = W.p.length / 3,
              o = hw + cb + (e.k > 1 ? 1 : 1.5);
            for (const c of [o, o + 1.45]) {
              const u = p[0] + nm[i][0] * c * s,
                v = p[1] + nm[i][1] * c * s;
              W.p.push(u, y(u, v) + 0.045, -v);
              W.s.push(c === o ? -1 : 1, p[2]);
            }
            L.push([p[0] + nm[i][0] * (o + 0.72) * s, -(p[1] + nm[i][1] * (o + 0.72) * s)]);
            if (pv >= 0) W.i.push(pv, pv + 1, b, b, pv + 1, b + 1);
            pv = b;
          }
          if (L.length > 3) this.loops.push(L);
        }
      // poles, wires and lamps along one side; tall lamps on the wide roads
      if (e.k && !H && e.len > 30 && e.p.length) {
        const rr = rng(ei * 7 + 3),
          side = e.hc % 2 ? 1 : -1;
        if (e.k >= 2) {
          for (let s = 18; s < e.len - 10; s += 46)
            for (const d of e.w > 13 && !e.o ? [-1, 1] : [e.o ? 1 : side]) {
              const q = S.D.along(e, s + (d > 0 ? 0 : 23) > e.len ? s : s + (d > 0 ? 0 : 23));
              const kc = curbAt(e, clamp(s + (d > 0 ? 0 : 23), 0, e.len), e.len),
                o = ((d > 0 ? kc[1] : kc[0]) + (big ? 2.2 : 0.75)) * d;
              const u = q[0] + q[3] * o,
                v = q[1] - q[2] * o;
              if (inT(u, v) && clear(u, v, 1)) cob.push([u, y(u, v), -v, atan2(-q[3] * d, -q[2] * d), 9.5]);
            }
        } else if (e.k < 1.5 && e.len > 60) {
          let pr = null,
            k = 0;
          for (let s = 9; s < e.len - 6; s += 37 + rr() * 5, k++) {
            const q = S.D.along(e, s),
              kc = curbAt(e, s, e.len),
              o = ((side > 0 ? kc[1] : kc[0]) + 1.0) * side,
              u = q[0] + q[3] * o,
              v = q[1] - q[2] * o;
            if (!clear(u, v)) {
              pr = null;
              continue;
            }
            const t = [u, y(u, v), -v, atan2(-q[3] * side, -q[2] * side), k % 2];
            if (inT(u, v)) {
              poles.push(t);
              if (t[4] === 0) this.lamps.push([u + -q[3] * side * 1.7, t[1] + 6.9, -v - q[2] * side * 1.7, 0.5]);
            }
            if (pr && (inT(u, v) || inT(pr[0], -pr[2]))) wires.push([pr, t]);
            pr = t;
          }
        }
      }
      // bridge slab, barriers and piers
      if (H) {
        let S0 = 0;
        for (let i = 0; i < P.length - 1; i++) {
          const a = P[i],
            b = P[i + 1];
          if (!inT((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
          const pt = (k, c, dy) => {
              const p = P[k];
              return [p[0] + nm[k][0] * c, p[3] + dy, -(p[1] + nm[k][1] * c)];
            },
            C = [0.5, 0.49, 0.45],
            q4 = (c0, d0, c1, d1) =>
              B.quad(
                pt(i, c0, d0),
                pt(i + 1, c0, d0),
                pt(i + 1, c1, d1),
                pt(i, c1, d1),
                [a[2], d0],
                [b[2], d0],
                [b[2], d1 + abs(c1 - c0)],
                [a[2], d1 + abs(c1 - c0)],
                [M.CONC, 0, 9, 9],
                C,
              );
          const z = hw + cb;
          for (const s of [-1, 1]) {
            q4(s * z, -1.5, s * z, 0.86);
            q4(s * z, 0.86, s * (z - 0.3), 0.86);
            q4(s * (z - 0.3), 0.86, s * (z - 0.42), 0);
          }
          q4(-z, -1.5, z, -1.5);
          if (a[2] >= S0) {
            S0 = a[2] + 27;
            const gy = y(a[0], a[1]);
            if (a[3] - gy > 3.2)
              for (const c of [-hw * 0.55, hw * 0.55]) {
                const p = pt(i, c, 0),
                  f = new Fr(B, p[0], p[2], 0, 0);
                f.box(-0.55, 0.55, -0.55, 0.55, gy - 1, a[3] - 1.4, M.CONC, C);
                if (c < 0) {
                  const m = pt(i, 0, 0),
                    f2 = new Fr(B, m[0], m[2], 0, atan2(nm[i][1], nm[i][0]));
                  f2.box(-hw * 0.9, hw * 0.9, -0.7, 0.7, a[3] - 2.6, a[3] - 1.45, M.CONC, C);
                }
              }
          }
        }
      }
    }
    yield;
    const rg = (o, at) => {
      if (!o.i.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3));
      const n = new Int8Array(o.p.length);
      for (let i = 1; i < n.length; i += 3) n[i] = 127;
      g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true));
      for (const [k, a, s] of at) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
      g.setIndex(o.i);
      return g;
    };
    const a1 = this.mesh(rg(W, [['aS', W.s, 2]]), walkMat());
    if (a1) a1.renderOrder = 1;
    const a2 = this.mesh(
      rg(A, [
        ['aR', A.r, 4],
        ['aQ', A.q, 4],
      ]),
      roadMat(),
    );
    if (a2) a2.renderOrder = 2;
    this.mesh(B.geo(), houseMat(), { cast: 1 });
    yield;
    // signals, stop signs, dead ends
    const C = new Build();
    for (const [nd, k] of S.sigN) {
      const n0 = N.n[nd];
      if (!inT(n0[0], n0[1])) continue;
      let R = 5;
      for (const o of S.at(nd)) R = max(R, N.e[o].w / 2);
      for (const o of S.at(nd)) {
        const e = N.e[o];
        if (!e.k) continue;
        const end = e.b === nd;
        if (e.o && !end) continue;
        const far = e.mo ? max(3, e.mo[end ? 1 : 0]) : R + 2,
          q = S.D.along(e, end ? max(0, e.len - far) : min(e.len, far)),
          kc = curbAt(e, end ? e.len - far : far, e.len),
          cr = end ? kc[1] : kc[0],
          d = end ? 1 : -1,
          tx = q[2] * d,
          tv = q[3] * d,
          ax = abs(tv) > abs(tx) ? 1 : 0,
          [px, pv] = this.aside(q[0] + tv * (cr + 1.3), q[1] - tx * (cr + 1.3), tv, -tx) ||
            this.aside(q[0] + tv * (cr + 1.3), q[1] - tx * (cr + 1.3), tv - tx, -tx - tv, 9) || [
              q[0] + tv * (cr + 1.3),
              q[1] - tx * (cr + 1.3),
            ],
          yw = y(px, pv),
          th = atan2(tx, -tv),
          f = new Fr(C, px, -pv, yw, th);
        const G = [0.16, 0.17, 0.17];
        f.box(-0.13, 0.13, -0.13, 0.13, 0, 6.6, M.TRIM, G);
        const arm = min(15, (e.o ? cr + kc[end ? 0 : 1] : cr) + 0.6);
        f.box(0, arm, -0.07, 0.07, 6.2, 6.38, M.TRIM, G);
        const nh = max(1, min(4, round((arm - 1.6) / 3.5)));
        for (let hi = 0; hi < nh; hi++) {
          const s = 1.5 + ((arm - 1.7) * (hi + 0.5)) / nh;
          const Y = 5.25;
          f.box(s - 0.2, s + 0.2, -0.16, 0.02, Y, Y + 1.12, M.TRIM, [0.05, 0.05, 0.05]);
          for (let l = 0; l < 3; l++) {
            const c = f.P(s, 0.06, Y + 0.9 - l * 0.36);
            this.heads.push({ p: c, k, ax, i: l, ry: atan2(-tx, tv) });
          }
        }
        this.solid({ x: px, z: -pv, r: 0.16 }, 1);
      }
    }
    const post = (px, pv, tx, tv) => {
      const f = new Fr(C, px, -pv, y(px, pv), atan2(tx, -tv));
      f.box(-0.03, 0.03, -0.03, 0.03, 0, 2.9, M.METAL, [0.5, 0.5, 0.5]);
      this.solid({ x: px, z: -pv, r: 0.06 }, 1);
      return f;
    };
    for (const ei of E) {
      const e = N.e[ei];
      if (!e.ct || !e.k || e.h) continue;
      for (const en of [0, 1])
        if (e.ct[en] === 2 && e.len > 12) {
          const s = en ? e.len - e.mo[1] : e.mo[0],
            q = S.D.along(e, s),
            kc = curbAt(e, s, e.len),
            d = en ? 1 : -1,
            tx = q[2] * d,
            tv = q[3] * d,
            o = (en ? kc[1] : kc[0]) + 0.95,
            px = q[0] + tv * o,
            pv = q[1] - tx * o;
          if (!inT(px, pv) || !clear(px, pv)) continue;
          const f = post(px, pv, tx, tv);
          for (const [R, z, k] of [
            [0.41, 0.048, [0.75, 0.75, 0.73]],
            [0.375, 0.055, [0.5, 0.02, 0.025]],
          ]) {
            const c = [];
            for (let i = 0; i < 8; i++) c.push(f.P(cos(((i + 0.5) / 4) * PI) * R, z, 2.45 + sin(((i + 0.5) / 4) * PI) * R));
            for (let i = 1; i < 7; i++) C.tri(c[0], c[i], c[i + 1], [0, 2], [1, 2], [1, 2.6], [M.TRIM, 0, 1, 1], k);
          }
          this.words.push([f, 'STOP', 0.5, 0.17, 2.45, 0.06, '#fff', null]);
        }
      // speed limits on the bigger streets
      if (e.mph && e.k >= 1.5 && e.k < 4 && e.len > 220)
        for (const en of e.o ? [1] : [0, 1]) {
          const s = en ? 70 : e.len - 70,
            q = S.D.along(e, s),
            kc = curbAt(e, s, e.len),
            d = en ? 1 : -1,
            o = (en ? kc[1] : kc[0]) + 1.4,
            px = q[0] + q[3] * d * o,
            pv = q[1] - q[2] * d * o;
          if (inT(px, pv) && clear(px, pv))
            this.words.push([
              post(px, pv, q[2] * d, q[3] * d),
              'SPEED LIMIT|' + e.mph,
              0.61,
              0.76,
              2.4,
              0.05,
              '#16181a',
              '#f4f4f0',
            ]);
        }
    }
    for (const c of N.cut) {
      const p = N.n[c];
      if (!inT(p[0], p[1] - 1)) continue;
      const e = N.e[S.at(c)[0]],
        f = new Fr(C, p[0], -p[1] + 4, y(p[0], p[1] - 4), 0),
        w = e.w / 2 + 0.6;
      for (const h of [0.5, 0.95])
        for (let k = 0; k < 8; k++)
          f.box(lp(-w, w, k / 8), lp(-w, w, (k + 1) / 8), -0.03, 0.03, h, h + 0.22, M.TRIM, k % 2 ? [0.8, 0.3, 0.05] : WHT);
      this.solid({ o: [p[0], -p[1] + 4, 1, 0, w, 0.2], x: p[0], z: -p[1] + 4, h: 90 }, w + 1);
    }
    this.mesh(C.geo(), houseMat(), { cast: 1 });
    // nothing tall stands up through a bridge
    for (const L of [poles, cob]) {
      let j = 0;
      for (const t of L) if (![5, 8, 11].some((h) => S.deck(t[0], t[2], t[1] + h, 1.2))) L[j++] = t;
      L.length = j;
    }
    // wooden poles with a cross-arm, steel lamp posts, and the wires between
    const K = S.kit(),
      mk = (geo, L, m) => {
        if (!L.length) return;
        const o = new THREE.InstancedMesh(geo, m, L.length),
          X = new THREE.Matrix4(),
          q = new THREE.Quaternion(),
          UP = new THREE.Vector3(0, 1, 0),
          V = new THREE.Vector3(),
          O = new THREE.Vector3(1, 1, 1);
        L.forEach((t, i) => o.setMatrixAt(i, X.compose(V.set(t[0], t[1], t[2]), q.setFromAxisAngle(UP, t[3]), O)));
        o.computeBoundingSphere();
        o.castShadow = true;
        this.group.add(o);
        this.dispose.push({ dispose: () => o.dispose() });
      };
    mk(
      K.pole,
      poles.filter((t) => t[4]),
      K.m,
    );
    mk(
      K.poleL,
      poles.filter((t) => !t[4]),
      K.m,
    );
    mk(K.cobra, cob, K.m);
    for (const t of [...poles, ...cob]) this.solid({ x: t[0], z: t[2], r: 0.17 }, 1);
    for (const t of cob) this.lamps.push([t[0] + sin(t[3]) * 2.4, t[1] + 9.1, t[2] + cos(t[3]) * 2.4, 1]);
    if (wires.length) {
      const p = [];
      for (const [a, b] of wires)
        for (const [o, h] of [
          [-0.85, 8.7],
          [0, 9.1],
          [0.85, 8.7],
          [0.1, 6.9],
        ]) {
          const P0 = [a[0] + cos(a[3]) * o, a[1] + h, a[2] - sin(a[3]) * o],
            P1 = [b[0] + cos(b[3]) * o, b[1] + h, b[2] - sin(b[3]) * o];
          let pr = P0;
          for (let k = 1; k <= 5; k++) {
            const t = k / 5,
              q = [lp(P0[0], P1[0], t), lp(P0[1], P1[1], t) - 1.1 * 4 * t * (1 - t) * 0.55, lp(P0[2], P1[2], t)];
            p.push(...pr, ...q);
            pr = q;
          }
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      const l = new THREE.LineSegments(g, K.wire);
      this.wires = l;
      this.group.add(l);
      this.dispose.push(g);
    }
    if (this.lamps.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          this.lamps.flatMap((l) => [l[0], l[1], l[2]]),
          3,
        ),
      );
      const o = new THREE.Points(g, K.glow);
      this.glow = o;
      this.group.add(o);
      this.dispose.push(g);
    }
    yield;
  }
  // ---- buildings
  *houses(J, r) {
    const S = this.S,
      b = b64(J.b, Int16Array),
      PL = new Map((J.p || []).map((q) => [q[0], q[1]])),
      SG = new Map((J.s || []).map((q) => [q[0], q[1]])),
      ST = J.v ? u8(J.v.y) : null,
      G = {},
      signs = [];
    let q = 0;
    const cell = (x, z, s) => {
      const k = s + floor((x - this.x0) / (1024 / s)) + ',' + floor((z - this.z0) / (1024 / s));
      return (G[k] ||= new Build());
    };
    for (let i = 0; i < J.n; i++) {
      if (yieldEvery(26, i)) yield;
      const u = this.x0 + b[q] / 20,
        v = -this.z0 + b[q + 1] / 20,
        th = b[q + 2] / 10000,
        z = b[q + 3] / 100 - 12,
        e = b[q + 4] / 100,
        p = b[q + 5] / 100,
        f = b[q + 6],
        c1 = b[q + 7] & 65535,
        c2 = b[q + 8];
      q += 9;
      const n = (f >> 1) & 7,
        R = [];
      for (let k = 0; k < n; k++, q += 5)
        R.push([b[q] / 50, b[q + 1] / 50, b[q + 2] / 50, b[q + 3] / 50, b[q + 4] & 1, (b[q + 4] >> 1) & 1]);
      if (n && !R[0][2]) continue;
      const st = ST ? ST[i * 5] : 0,
        yr = ST ? 1850 + ST[i * 5 + 1] : 0,
        flag = ST ? ST[i * 5 + 2] : 0,
        dd = ST ? ST[i * 5 + 3] / 6 - 20 : 0;
      const k = ST ? ST[i * 5 + 4] : (f >> 4) & 15,
        roof = [(c1 & 255) / 255, (c1 >> 8) / 255, c2 / 255],
        x = u,
        wz = -v,
        y0 = min(this.y(clamp(x, this.x0, this.x0 + 1024), clamp(wz, this.z0, this.z0 + 1024)) + 0.12, z + 0.4),
        sd = fractS(i * 0.6180339 + this.i * 0.37 + this.j * 0.71),
        rr = rng(i * 91 + this.i * 7 + this.j * 1301 + 3);
      const F = new Fr(cell(x, wz, 2), x, wz, y0, th),
        H = new Fr(cell(x, wz, 4), x, wz, y0, th);
      if (st === 25 && R.length) {
        for (const t of R) canopy(this, F, H, t, e, sd, rr);
        continue;
      }
      if (R.length) {
        const o = house(
          { e, p, k, flat: f & 1, R, fr: (f >> 8) & 3, near: (f >> 10) & 1, roof, v, sd, st, yr, flag, d: dd, names: SG.get(i) },
          F,
          H,
          rr,
          this,
        );
        const C = cos(th),
          Sn = sin(th);
        for (const t of R) {
          const c = F.P(t[0], t[1], 0);
          this.solid(
            { o: [c[0], c[2], C, -Sn, t[2], t[3]], x: c[0], z: c[2], h: y0 + e + (f & 1 ? 0.5 : (t.rise || 0) * 0.8), b2: 1 },
            hypot(t[2], t[3]) + 1,
          );
        }
        if (o.door) {
          const [D, t] = o.door,
            L = D.L,
            a3 = F.P(...D.a, 0),
            b3 = F.P(...D.b, 0),
            ax = [(b3[0] - a3[0]) / L, (b3[2] - a3[2]) / L],
            nn = F.P(D.n[0], D.n[1], 0),
            n3 = [nn[0] - x, nn[2] - wz],
            hx = D.n[0] ? D.q[2] : D.q[3],
            big = k === 6;
          if ((k === 0 || k === 2 || k === 6) && L > 3.6 && hx * 2 > 3.8) {
            const d = {
              id: -2,
              name: SG.get(i)?.[0] || null,
              o: [a3[0], y0, a3[2]],
              a: ax,
              n: n3,
              L,
              dep: min(hx * 2, 15),
              door: [t - 0.5, t + 0.5, k === 2 ? 0 : 0.28, 2.5],
              holes: [],
              fh: max(2.9, min(e, 4.6)),
              fl: 1,
              H: max(6, e * 1.5),
              kind: k === 6 ? 'church' : k === 2 ? 'shop' : 'home',
              any: 1,
              seed: i * 37 + 11,
              south: 1,
            };
            this.doors.push(d);
          }
          if (k === 0 && (f >> 10) & 1) {
            const fx = ((f >> 8) & 3) < 2,
              dr = (o1) => F.P(fx ? D.a[0] + D.n[0] * o1 : dd, fx ? dd : D.a[1] + D.n[1] * o1, 0),
              yaw = atan2(n3[0], n3[1]) + (rr() < 0.5 ? PI : 0);
            if (flag && rr() < 0.72) {
              const c = dr(flag === 2 && rr() < 0.5 ? -3.2 : 3.4 + rr() * 1.4);
              this.cars.push([c[0], c[2], yaw, rr(), 1]);
              if (rr() < 0.3) {
                const c2 = dr(9.6 + rr());
                if (this.paved(c2[0], c2[2]) === 4) this.cars.push([c2[0], c2[2], yaw, rr(), 1]);
              }
            }
            // a path from the door, and a mailbox where it reaches the street
            if (st) {
              const at = (s, w) => {
                const m = D.L ? t : 0,
                  X = a3[0] + ax[0] * (m + w) + n3[0] * s,
                  Z = a3[2] + ax[1] * (m + w) + n3[1] * s;
                return [X, this.y(clamp(X, this.x0, this.x0 + 1024), clamp(Z, this.z0, this.z0 + 1024)) + 0.06, Z];
              };
              let s1 = 0;
              for (let s = 2.2; s < 34 && !s1; s += 0.5) {
                const q2 = at(s, 0);
                if (this.paved(q2[0], q2[2])) s1 = s;
              }
              if (s1 > 3 && rr() < (st < 3 ? 0.8 : 0.5))
                for (let s = 1; s < s1; s += 2.5) {
                  const s2 = min(s1 + 0.3, s + 2.5);
                  H.B.quad(
                    at(s, -0.55),
                    at(s, 0.55),
                    at(s2, 0.55),
                    at(s2, -0.55),
                    [0, s],
                    [1.1, s],
                    [1.1, s2],
                    [0, s2],
                    [M.CONC, sd, 1, 1],
                    CON,
                  );
                }
              if (flag) {
                const mz = dr(0);
                for (let s = 3; s < 50; s += 0.6) {
                  const X = mz[0] + n3[0] * s,
                    Z = mz[2] + n3[1] * s;
                  if (this.paved(X, Z) !== 1) continue;
                  const X1 = X - n3[0] * 0.9 + ax[0] * 2.4,
                    Z1 = Z - n3[1] * 0.9 + ax[1] * 2.4;
                  if (this.paved(X1, Z1)) break;
                  const B1 = new Fr(
                    H.B,
                    X1,
                    Z1,
                    this.y(clamp(X1, this.x0, this.x0 + 1024), clamp(Z1, this.z0, this.z0 + 1024)),
                    atan2(-n3[1], n3[0]),
                  );
                  B1.box(-0.05, 0.05, -0.05, 0.05, 0, 1.05, M.WOOD, [0.4, 0.33, 0.25]);
                  B1.box(-0.26, 0.26, -0.1, 0.1, 1.05, 1.28, M.TRIM, rr() < 0.7 ? [0.03, 0.03, 0.035] : WHT);
                  break;
                }
              }
            }
          }
        }
        if (o.sign && SG.has(i)) signs.push([F, o.sign, SG.get(i)[0], k]);
      } else {
        const P = PL.get(i);
        if (!P) continue;
        const L = P.length / 2,
          w = [];
        for (let k = 0; k < L; k++) w.push([P[k * 2] / 10, P[k * 2 + 1] / 10]);
        let ar = 0;
        for (let k = 0; k < L; k++) {
          const a = w[k],
            c = w[(k + 1) % L];
          ar += a[0] * c[1] - a[1] * c[0];
        }
        if (ar < 0) w.reverse();
        const F0 = new Fr(F.B, x, wz, y0, 0),
          H0 = new Fr(H.B, x, wz, y0, 0),
          hh = min(max(4.6, p * 0.82 + e * 0.18), 24),
          sk = st >= 10 && st !== 27 ? skin(st, rr) : null,
          wt = sk ? sk[0] : st === 27 ? M.CONC : k === 5 ? M.BRICK : k === 3 ? M.PANEL : rr() < 0.5 ? M.BRICK : M.STUCCO,
          wc = sk ? sk[1] : wt === M.BRICK ? BRK[(rr() * BRK.length) | 0] : STU[(rr() * STU.length) | 0],
          FC = [];
        let best = null;
        for (let k = 0; k < L; k++) {
          const a = w[k],
            c = w[(k + 1) % L],
            l = hypot(c[0] - a[0], c[1] - a[1]);
          if (st === 21 && J.mall) this.mallH = hh;
          const hole = st === 21 && J.mall ? gap([x + a[0], wz - a[1]], [x + c[0], wz - c[1]]) : null;
          if (hole) {
            const mid = (t) => [lp(a[0], c[0], t), lp(a[1], c[1], t)];
            F0.wall(a, mid(hole[0]), -0.6, hh + 0.6, wt, wc, sd);
            F0.wall(mid(hole[1]), c, -0.6, hh + 0.6, wt, wc, sd);
            F0.wall(mid(hole[0]), mid(hole[1]), 4.5, hh + 0.6, wt, wc, sd);
            for (const [p, q2] of [
              [a, mid(hole[0])],
              [mid(hole[1]), c],
            ]) {
              const l2 = hypot(q2[0] - p[0], q2[1] - p[1]);
              if (l2 < 0.3) continue;
              const m2 = F0.P((p[0] + q2[0]) / 2, (p[1] + q2[1]) / 2, 0);
              this.solid(
                { o: [m2[0], m2[2], (q2[0] - p[0]) / l2, -(q2[1] - p[1]) / l2, l2 / 2, 0.35], x: m2[0], z: m2[2], h: y0 + hh },
                l2 / 2 + 1,
              );
            }
            continue;
          }
          F0.wall(a, c, -0.6, hh + 0.6, wt, wc, sd);
          const m = F0.P((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 0),
            W = F0.P(a[0], a[1], 0);
          this.solid(
            { o: [m[0], m[2], (c[0] - a[0]) / (l || 1), -(c[1] - a[1]) / (l || 1), l / 2, 0.35], x: m[0], z: m[2], h: y0 + hh },
            l / 2 + 1,
          );
          const fw = hh > 8 ? 3 : 1;
          if (st >= 10 && l > 1.5) FC.push({ a, b: c, L: l, n: [(c[1] - a[1]) / l, -(c[0] - a[0]) / l], i: k });
          if (l > 9) {
            const T = (k2) => {
              const nw = floor(l / 7);
              for (let fI = 0; fI < min(5, floor(hh / 3.7)); fI++)
                for (let i2 = 0; i2 < nw; i2++) {
                  if (rr() < (fI ? 0.1 : 0.35)) continue;
                  const t = (i2 + 0.5) / nw,
                    A = [lp(a[0], c[0], t - 2.1 / l), lp(a[1], c[1], t - 2.1 / l)],
                    B2 = [lp(a[0], c[0], t + 2.1 / l), lp(a[1], c[1], t + 2.1 / l)];
                  H0.wall(
                    A,
                    B2,
                    fI * 3.7 + 0.8,
                    fI * 3.7 + 2.5,
                    M.WIN,
                    [0.12, 0.12, 0.12],
                    fractS(sd + i2 * 0.13 + fI * 0.7),
                    0.03,
                  );
                }
            };
            if (st < 10) wt === M.PANEL ? 0 : T();
            const e2 = S.D.nearest(m[0] + ((c[1] - a[1]) / l) * 30, -m[2] - ((c[0] - a[0]) / l) * 30, 70, 1),
              sc = l * 0.4 - (e2 ? e2.d : 90);
            if (l > 12 && (!best || sc > best[0])) best = [sc, a, c, l];
          }
        }
        if (st >= 10) {
          const bf = best && FC.find((q) => q.a === best[1]);
          for (const Q of FC)
            st === 21 && J.mall && Q === bf
              ? 0
              : facade(this, abs(ar) > 1400 ? F0 : H0, abs(ar) > 1400 ? F0 : H0, Q, st, hh, sd, rr, Q === bf, SG.get(i) || [], [
                  wt,
                  wc,
                ]);
        } else if (best) {
          const [, a, c, l] = best,
            t = (x1) => [lp(a[0], c[0], x1), lp(a[1], c[1], x1)],
            hw = min(8, l * 0.3) / l;
          H0.wall(t(0.5 - hw), t(0.5 + hw), 0.1, 3.6, M.STORE, WHT, sd, 0.06);
          H0.wall(t(0.5 - hw - 0.02), t(0.5 + hw + 0.02), 3.6, hh + 1.8, M.STUCCO, STU[0], sd, 0.3);
          const nm = SG.get(i)?.[0];
          if (nm)
            signs.push([
              F0,
              [
                { a, b: c, L: l, n: [(c[1] - a[1]) / l, -(c[0] - a[0]) / l] },
                0.34,
                3.9,
                min(hh + 1.4, 6.6),
                l * (0.5 - hw),
                l * (0.5 + hw),
              ],
              nm,
              3,
            ]);
        }
        const tr = THREE.ShapeUtils.triangulateShape(
            w.map((p2) => new THREE.Vector2(...p2)),
            [],
          ),
          rc = roof.map((v2) => v2 * 0.42 + 0.08);
        if (st === 27) rc.fill(0.3);
        for (const t of tr) {
          const V = t.map((j) => F0.P(w[j][0], w[j][1], hh));
          F.B.tri(V[0], V[1], V[2], [0, 9], [0, 9], [0, 9], [M.FLAT, sd, 1, 1], rc);
        }
        const nH = min(14, (abs(ar) / 700) | 0);
        for (let j = 0; j < nH; j++) {
          const t = tr[(rr() * tr.length) | 0],
            cx = (w[t[0]][0] + w[t[1]][0] + w[t[2]][0]) / 3,
            cy = (w[t[0]][1] + w[t[1]][1] + w[t[2]][1]) / 3;
          H0.box(cx - 1.4, cx + 1.4, cy - 1, cy + 1, hh, hh + 1.5, M.METAL, [0.52, 0.52, 0.5]);
        }
      }
    }
    yield;
    for (const [k, B] of Object.entries(G)) {
      const far = k[0] === '2',
        m = this.mesh(B.geo(), houseMat(), { cast: 1 });
      if (m && !far) this.blocks.push(m);
      yield;
    }
    // names on the buildings: plain lettering of our own, one sheet per tile
    if (signs.length) {
      const W = 1024,
        hh = 64,
        n = min(signs.length, 48),
        c = document.createElement('canvas');
      c.width = W;
      c.height = 64 * ceil(n / 2);
      const X = c.getContext('2d'),
        B = new Build(),
        cols = ['#17324d', '#5a1d1a', '#20402c', '#2a2a2c', '#6b4312', '#3a2150', '#f2efe6'];
      signs.slice(0, n).forEach(([F, [E, off, h0, h1, a, bb], t, k], i) => {
        const x = (i % 2) * 512,
          y = (i >> 1) * 64,
          bg = cols[(i * 5 + t.length) % 7];
        X.fillStyle = bg;
        X.fillRect(x, y, 512, 64);
        X.fillStyle = bg === '#f2efe6' ? '#1d2b33' : '#fbf7ea';
        X.textAlign = 'center';
        X.textBaseline = 'middle';
        let fs = 40;
        const face = hand(t);
        X.font = face(fs);
        while (X.measureText(t).width > 470 && fs > 16) X.font = face(--fs);
        X.fillText(t, x + 256, y + 34);
        const hs = min(1.25, h1 - h0 - 0.1),
          wd = min(bb - a, hs * 8),
          m = (a + bb) / 2,
          hm = (h0 + h1) / 2,
          P = (s, h) => {
            const q2 = [lp(E.a[0], E.b[0], s / E.L) + E.n[0] * (off + 0.06), lp(E.a[1], E.b[1], s / E.L) + E.n[1] * (off + 0.06)];
            return F.P(q2[0], q2[1], h);
          },
          u0 = x / W,
          u1 = (x + 512) / W,
          v0 = 1 - (y + 64) / c.height,
          v1 = 1 - y / c.height,
          hw = wd / 2,
          hv = wd / 16;
        B.quad(
          P(m - hw, hm - hv),
          P(m + hw, hm - hv),
          P(m + hw, hm + hv),
          P(m - hw, hm + hv),
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
          [0, 0, 0, 0],
          [1, 1, 1],
        );
      });
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      const mt = patch(new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, side: THREE.DoubleSide }), (s) => {
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec2 aU;')
          .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=aU;');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', `#include <common>\n${NOISE}\nuniform float uNight;`)
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.9;');
      });
      this.dispose.push(t, mt);
      const o = this.mesh(B.geo(), mt);
      if (o) this.blocks.push(o);
    }
    yield;
  }
  // ---- docks, rails, transmission lines, tanks, pools, fences, bleachers
  *extras(X) {
    if (!X) return;
    const S = this.S,
      x0 = this.x0,
      z0 = this.z0,
      B = new Build(),
      Q = (a) => {
        const o = [];
        for (let i = 0; i < a.length; i += 2) o.push([x0 + a[i] / 10, z0 + a[i + 1] / 10]);
        return o;
      },
      y = (x, z) => S.ground(x, z, this),
      WD = [0.36, 0.31, 0.25],
      ST = [0.46, 0.47, 0.47],
      strip = (p, w, h, T, K, under = 0) => {
        let s = 0;
        for (let i = 0; i < p.length - 1; i++) {
          const [a, b] = [p[i], p[i + 1]],
            l = hypot(b[0] - a[0], b[1] - a[1]);
          if (l < 0.05) continue;
          const nx = ((-(b[1] - a[1]) / l) * w) / 2,
            nz = (((b[0] - a[0]) / l) * w) / 2,
            m = max(1, ceil(l / 6));
          for (let k = 0; k < m; k++) {
            const t0 = k / m,
              t1 = (k + 1) / m,
              A = [lp(a[0], b[0], t0), lp(a[1], b[1], t0)],
              C = [lp(a[0], b[0], t1), lp(a[1], b[1], t1)],
              ya = h(A),
              yb = h(C),
              P = (q, y1, e) => [q[0] + nx * e, y1, q[1] + nz * e],
              sa = s + l * t0,
              sb = s + l * t1,
              U = T === M.WOOD;
            B.quad(
              P(A, ya, -1),
              P(A, ya, 1),
              P(C, yb, 1),
              P(C, yb, -1),
              U ? [sa, -w / 2] : [-w / 2, sa],
              U ? [sa, w / 2] : [w / 2, sa],
              U ? [sb, w / 2] : [w / 2, sb],
              U ? [sb, -w / 2] : [-w / 2, sb],
              [T, 0.3, w, l],
              K,
            );
            if (under)
              for (const e of [-1, 1])
                B.quad(
                  P(A, ya, e),
                  P(C, yb, e),
                  P(C, yb - under, e),
                  P(A, ya - under, e),
                  [sa, 1],
                  [sb, 1],
                  [sb, 0],
                  [sa, 0],
                  [M.TRIM, 0, 1, 1],
                  K.map((v) => v * 0.7),
                );
          }
          s += l;
        }
      };
    let n = 0;
    for (const d of X.d || []) {
      if (yieldEvery(40, n++)) yield;
      const p = Q(d.slice(1)),
        w = max(1.2, d[0] / 10);
      let top = -99;
      for (const q of p) top = max(top, y(q[0], q[1]));
      const h = (q) => max(min(top, -9.6), -10.7) + 0.35;
      strip(p, w, h, M.WOOD, WD, 0.22);
      (this.docks ||= []).push([p, w, h]);
      let c = 0;
      for (let i = 0; i < p.length - 1; i++) {
        const [a, b] = [p[i], p[i + 1]],
          l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
        for (; c < l; c += 3.4) {
          const x = lp(a[0], b[0], c / l),
            z = lp(a[1], b[1], c / l),
            g = y(x, z),
            H = h();
          for (const e of [-1, 1]) {
            const f = new Fr(B, x - ((b[1] - a[1]) / l) * w * 0.48 * e, z + ((b[0] - a[0]) / l) * w * 0.48 * e, 0, 0);
            if (H - g > 0.3)
              f.box(-0.11, 0.11, -0.11, 0.11, min(g, -13) - 0.5, H + (w < 2.6 ? 0.75 : 0.25), M.TRIM, [0.24, 0.2, 0.16]);
          }
        }
        c -= l;
      }
    }
    for (const d of X.r || []) {
      if (yieldEvery(12, n++)) yield;
      strip(
        Q(d),
        3.7,
        (q) => {
          const e = S.D.nearest(q[0], -q[1], 6, 2);
          return y(q[0], q[1]) + (e && e.d < e.e.w / 2 + 0.6 ? 0.065 : 0.2);
        },
        M.RAIL,
        [0.3, 0.3, 0.3],
      );
    }
    for (const d of X.p || []) {
      const p = Q(d);
      if (p.length < 3) continue;
      const g = max(...p.map((q) => y(q[0], q[1]))) + 0.1;
      for (const t of THREE.ShapeUtils.triangulateShape(
        p.map((q) => new THREE.Vector2(...q)),
        [],
      )) {
        const V = t.map((i) => [p[i][0], g, p[i][1]]);
        B.tri(V[0], V[1], V[2], [0, 0], [0, 0], [0, 0], [M.POOL, 0, 1, 1], [1, 1, 1]);
      }
      p.forEach((a, i) => {
        const b = p[(i + 1) % p.length],
          c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]),
          o = (q) => {
            const l = hypot(q[0] - c[0], q[1] - c[1]) || 1;
            return [q[0] + ((q[0] - c[0]) / l) * 0.9, q[1] + ((q[1] - c[1]) / l) * 0.9];
          },
          A = o(a),
          C = o(b);
        B.quad(
          [a[0], g + 0.05, a[1]],
          [b[0], g + 0.05, b[1]],
          [C[0], g + 0.02, C[1]],
          [A[0], g + 0.02, A[1]],
          [0, 0],
          [2, 0],
          [2, 1],
          [0, 1],
          [M.CONC, 0, 1, 1],
          [0.62, 0.6, 0.55],
        );
      });
    }
    yield;
    for (const [L, T, H, K] of [
      [X.f, M.MESH, 1.8, ST],
      [X.w, M.BRICK, 2, BRK[1]],
    ])
      for (const d of L || []) {
        const p = Q(d);
        let s = 0;
        for (let i = 0; i < p.length - 1; i++) {
          const [a, b] = [p[i], p[i + 1]],
            l = hypot(b[0] - a[0], b[1] - a[1]),
            m = max(1, ceil(l / 12));
          for (let k = 0; k < m; k++) {
            const A = [lp(a[0], b[0], k / m), lp(a[1], b[1], k / m)],
              C = [lp(a[0], b[0], (k + 1) / m), lp(a[1], b[1], (k + 1) / m)],
              ya = y(...A),
              yb = y(...C),
              s0 = s + (l * k) / m,
              s1 = s + (l * (k + 1)) / m;
            const e = S.D.nearest((A[0] + C[0]) / 2, -(A[1] + C[1]) / 2, 8, 2);
            if (e && e.d < e.e.w / 2 + 0.4) continue;
            B.quad(
              [A[0], ya - 0.1, A[1]],
              [C[0], yb - 0.1, C[1]],
              [C[0], yb + H, C[1]],
              [A[0], ya + H, A[1]],
              [s0, 0],
              [s1, 0],
              [s1, H],
              [s0, H],
              [T, 0.2, l, H],
              K,
            );
            const L2 = hypot(C[0] - A[0], C[1] - A[1]) || 1;
            this.solid(
              {
                o: [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2, (C[0] - A[0]) / L2, (C[1] - A[1]) / L2, L2 / 2, 0.05],
                x: (A[0] + C[0]) / 2,
                z: (A[1] + C[1]) / 2,
                h: T === M.MESH ? -99 : ya + H,
              },
              L2 / 2 + 1,
            );
          }
          s += l;
        }
      }
    for (const d of X.b || []) {
      const p = Q(d),
        c = p.reduce((s, q) => [s[0] + q[0] / 4, s[1] + q[1] / 4], [0, 0]),
        ax = [p[1][0] - p[0][0], p[1][1] - p[0][1]],
        bx = [p[2][0] - p[1][0], p[2][1] - p[1][1]],
        la = hypot(...ax),
        lb = hypot(...bx),
        long = la > lb ? ax : bx,
        L = max(la, lb),
        D = min(la, lb),
        f = new Fr(B, c[0], c[1], y(...c), atan2(-long[1], long[0])),
        n2 = max(3, min(12, round(D / 0.75)));
      for (let i = 0; i < n2; i++) {
        const a = -D / 2 + (D * i) / n2;
        f.box(-L / 2, L / 2, a, a + (D / n2) * 0.95, 0.1 + i * 0.36, 0.5 + i * 0.36, M.METAL, [0.56, 0.57, 0.58]);
      }
      this.solid(
        { o: [c[0], c[1], long[0] / L, long[1] / L, L / 2, D / 2], x: c[0], z: c[1], h: y(...c) + n2 * 0.36 },
        L / 2 + 1,
      );
    }
    // water towers, tanks, and the painted Globe on DeRenne Avenue
    const cyl = (x, z, prof, K, T = M.TRIM, k = 20) => {
      for (let i = 0; i < prof.length - 1; i++)
        for (let j = 0; j < k; j++) {
          const a = (j / k) * 2 * PI,
            b = ((j + 1) / k) * 2 * PI,
            P = (q, t) => [x + cos(t) * q[0], q[1], z + sin(t) * q[0]];
          B.quad(
            P(prof[i], b),
            P(prof[i], a),
            P(prof[i + 1], a),
            P(prof[i + 1], b),
            [b * prof[i][0], prof[i][1]],
            [a * prof[i][0], prof[i][1]],
            [a * prof[i][0], prof[i + 1][1]],
            [b * prof[i][0], prof[i + 1][1]],
            [T, 0, 9, 9],
            K,
          );
        }
    };
    for (const [a, b, r, h] of X.S || []) {
      const x = x0 + a / 10,
        z = z0 + b / 10,
        g = y(x, z),
        H = max(4, h / 10);
      if (h < 25) continue;
      cyl(
        x,
        z,
        [
          [r / 10, g - 1],
          [r / 10, g + H],
          [r / 14, g + H + 0.8],
          [0.01, g + H + 1.1],
        ],
        [0.74, 0.74, 0.7],
        M.PANEL,
        28,
      );
      this.solid({ x, z, r: r / 10 }, r / 10 + 1);
    }
    for (const [a, b, r, h] of X.W || []) {
      const x = x0 + a / 10,
        z = z0 + b / 10,
        g = y(x, z),
        H = clamp(h / 10, 26, 48),
        R0 = clamp(r / 10, 5.5, 9);
      cyl(
        x,
        z,
        [
          [2.6, g - 1],
          [1.5, g + 4],
          [1.25, g + H - 11],
          [2.4, g + H - 9.5],
          [R0 * 0.86, g + H - 7],
          [R0, g + H - 4.4],
          [R0 * 0.9, g + H - 2],
          [R0 * 0.5, g + H - 0.4],
          [0.01, g + H],
        ],
        [0.72, 0.77, 0.78],
        M.TRIM,
        30,
      );
      this.solid({ x, z, r: 2 }, 3);
    }
    for (const [a, b, r] of X.G || []) {
      const x = x0 + a / 10,
        z = z0 + b / 10,
        g = y(x, z),
        R0 = r / 10,
        geo = new THREE.SphereGeometry(R0, 64, 40);
      geo.rotateY(2.2);
      geo.translate(x, g + 19.2 - R0, z);
      const t = new THREE.TextureLoader().load('img/globe.jpg');
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      const m = patch(new THREE.MeshStandardMaterial({ map: t, roughness: 0.42 })),
        o = this.mesh(geo, m, { cast: 1 });
      this.dispose.push(t, m);
      for (let i = 0; i < 12; i++) {
        const q = (i / 12) * 2 * PI,
          f = new Fr(B, x + cos(q) * R0 * 0.93, z + sin(q) * R0 * 0.93, 0, 0);
        f.box(-0.22, 0.22, -0.22, 0.22, g - 0.5, g + 19.2 - R0, M.TRIM, [0.8, 0.8, 0.78]);
      }
      this.solid({ x, z, r: R0 }, R0 + 1);
    }
    // lattice towers, their arms and the long wires
    for (const [a, b, d] of X.T || []) {
      let x = x0 + a / 10,
        z = z0 + b / 10;
      // both feet of the tower stand clear of the lanes
      const foot = (x, z) =>
        [0, 1.6, 2.9].some((r) =>
          [0, 1, 2, 3, 4, 5, 6, 7].some((k) => this.lane(x + cos(k * 0.785) * r, z + sin(k * 0.785) * r)),
        );
      for (let r = 1; foot(x, z) && r < 14; r++)
        for (let k = 0; k < 12; k++) {
          const p = x0 + a / 10 + cos(k * 0.524) * r,
            q = z0 + b / 10 + sin(k * 0.524) * r;
          if (!foot(p, q)) {
            x = p;
            z = q;
            break;
          }
        }
      const g = y(x, z),
        H = 27,
        th = (d * PI) / 180,
        f = new Fr(B, x, z, g, th),
        K = [0.47, 0.49, 0.49],
        bar = (p, q, w = 0.09) => {
          const A = f.P(p[0], p[1], p[2]),
            C = f.P(q[0], q[1], q[2]);
          for (const o of [
            [w, 0],
            [0, w],
          ])
            B.quad(
              [A[0] - o[0], A[1], A[2] - o[1]],
              [A[0] + o[0], A[1], A[2] + o[1]],
              [C[0] + o[0], C[1], C[2] + o[1]],
              [C[0] - o[0], C[1], C[2] - o[1]],
              [0, 3],
              [1, 3],
              [1, 4],
              [0, 4],
              [M.TRIM, 0, 1, 1],
              K,
            );
        },
        w = (h) => lp(3.1, 0.55, min(1, h / 19));
      const hs = [0, 5, 9.5, 13.5, 17, 20, 23, H];
      for (const [sx, sy] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ])
        for (let i = 0; i < 7; i++)
          bar([sx * w(hs[i]), sy * w(hs[i]), hs[i]], [sx * w(hs[i + 1]), sy * w(hs[i + 1]), hs[i + 1]], 0.1);
      for (let i = 0; i < 7; i++) {
        const p = w(hs[i]),
          q = w(hs[i + 1]);
        for (const s of [-1, 1]) {
          bar([-p, s * p, hs[i]], [q, s * q, hs[i + 1]], 0.05);
          bar([p, s * p, hs[i]], [-q, s * q, hs[i + 1]], 0.05);
          bar([s * p, -p, hs[i]], [s * q, q, hs[i + 1]], 0.05);
        }
      }
      for (const [h, L] of [
        [18.5, 5],
        [22, 4.4],
        [25.5, 3.6],
      ])
        for (const s of [-1, 1]) {
          bar([0, s * 0.5, h], [0, s * L, h], 0.1);
          bar([0, s * 0.5, h + 1.4], [0, s * L, h], 0.06);
        }
      for (const [sx, sy] of [
        [1, 1],
        [-1, -1],
      ]) {
        const c = f.P(sx * 2.8, sy * 2.8, 0);
        this.solid({ x: c[0], z: c[2], r: 0.4 }, 1);
      }
    }
    if (X.L) {
      const p = [];
      for (const d of X.L) {
        const [a, b] = Q(d),
          l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
          nx = -(b[1] - a[1]) / l,
          nz = (b[0] - a[0]) / l,
          ya = y(...a),
          yb = y(...b);
        for (const [h, L] of [
          [18.5, 5],
          [22, 4.4],
          [25.5, 3.6],
        ])
          for (const s of [-1, 1]) {
            let pr = null;
            for (let k = 0; k <= 10; k++) {
              const t = k / 10,
                q = [
                  lp(a[0], b[0], t) + nx * s * L,
                  lp(ya, yb, t) + h - 0.6 - 4 * t * (1 - t) * min(5.5, l * 0.028),
                  lp(a[1], b[1], t) + nz * s * L,
                ];
              if (pr) p.push(...pr, ...q);
              pr = q;
            }
          }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      this.group.add(new THREE.LineSegments(g, S.kit().wire));
      this.dispose.push(g);
    }
    this.mesh(B.geo(), houseMat(), { cast: 1 });
    yield;
  }
  // ---- green signs over the ramps and at the corners, in our own plain lettering
  *signs() {
    const S = this.S,
      N = S.N,
      L = [],
      inT = (u, v) => u >= this.x0 && u < this.x0 + 1024 && -v >= this.z0 && -v < this.z0 + 1024,
      tidy = (n) =>
        n
          .replace('Jim Gillis Historic Savannah Parkway', 'Veterans Pkwy')
          .replace('William F. Lynes Parkway', 'I-516')
          .replace('Harry Truman Parkway', 'Truman Pkwy')
          .replace(/^(East|West|North|South) /, (m) => m[0] + ' ')
          .replace(' Street', ' St')
          .replace(' Avenue', ' Ave')
          .replace(' Drive', ' Dr')
          .replace(' Road', ' Rd')
          .replace(' Boulevard', ' Blvd')
          .replace(' Parkway', ' Pkwy')
          .replace(' Lane', ' Ln')
          .replace(' Circle', ' Cir')
          .replace(' Court', ' Ct'),
      done = new Set();
    for (const ei of S.byTile.get(this.key) || []) {
      const e = N.e[ei];
      if (e.hc > 12 && e.len > 90) {
        for (const o of S.at(e.b)) {
          const r = N.e[o];
          if (r.a !== e.b || !(r.hc === 13 || r.hc === 11) || r === e) continue;
          let c = r,
            nm = '';
          for (let g = 0; g < 14 && !nm; g++) {
            if (c.n && !(c.hc >= 5 && c.hc % 2) && c.n !== e.n) {
              nm = c.n;
              break;
            }
            const nx = S.at(c.b)
              .map((i) => N.e[i])
              .filter((q) => (q.a === c.b && q !== c) || (!q.o && q.b === c.b && q !== c));
            c = nx.find((q) => q.n && q.n !== e.n) || nx[0];
            if (!c) break;
          }
          if (!nm) continue;
          const q = S.D.along(e, e.len - 40),
            of = e.w / 2 + 4.6,
            u = q[0] + q[3] * of,
            v = q[1] - q[2] * of;
          if (inT(u, v)) L.push({ big: 1, t: tidy(nm), u, v, tx: q[2], tv: q[3] });
        }
      }
      if (S.LITE || e.hc >= 10 || !e.k || e.h) continue;
      for (const nd of [e.a, e.b]) {
        if (S.deg[nd] < 3 || done.has(nd)) continue;
        done.add(nd);
        const p = N.n[nd];
        if (!inT(p[0], p[1])) continue;
        const by = new Map();
        let R = 3;
        for (const o of S.at(nd)) {
          const r = N.e[o];
          if (!r.k || !r.n || r.hc >= 10) continue;
          R = max(R, r.w / 2);
          if (!by.has(r.n)) {
            const q = r.a === nd ? S.D.along(r, 0.5) : S.D.along(r, r.len - 0.5);
            by.set(r.n, [q[2], q[3]]);
          }
        }
        if (by.size < 2) continue;
        const K = [...by].slice(0, 2),
          [d0, d1] = [K[0][1], K[1][1]],
          dx = d0[0] + d1[0],
          dv = d0[1] + d1[1],
          l = hypot(dx, dv) || 1;
        let u = 0,
          v = 0;
        for (let r = R; r < R + 16; r += 0.8) {
          u = p[0] + (dx / l) * r;
          v = p[1] + (dv / l) * r;
          const h = this.paved(u, -v);
          if (r > R + 1 && (!h || h > 4)) break;
        }
        if (L.length < 110) L.push({ u, v, K });
      }
    }
    if (!L.length) return;
    yield;
    const rows = [];
    for (const q of L)
      if (q.big) rows.push([q, q.t]);
      else for (const k of q.K) rows.push([q, tidy(k[0]), k[1]]);
    const c = document.createElement('canvas'),
      n = rows.length,
      CW = 256,
      CH = 40;
    c.width = 1024;
    c.height = CH * ceil(n / 4);
    const X = c.getContext('2d'),
      B = new Build(),
      P = new Build();
    X.textAlign = 'center';
    X.textBaseline = 'middle';
    for (const [q] of rows)
      if (!q.as) {
        q.as = 1;
        const c = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [0.7, 0.7],
          [-0.7, 0.7],
          [0.7, -0.7],
          [-0.7, -0.7],
        ]
          .map(([a, b]) => this.aside(q.u, q.v, a, b, 7))
          .filter(Boolean)
          .sort((a, b) => hypot(a[0] - q.u, a[1] - q.v) - hypot(b[0] - q.u, b[1] - q.v))[0];
        if (c) [q.u, q.v] = c;
      }
    rows.forEach(([q, t, d], i) => {
      const x = (i % 4) * CW,
        y = (i >> 2) * CH;
      X.fillStyle = '#0f5a3a';
      X.fillRect(x, y, CW, CH);
      X.strokeStyle = '#eef3ec';
      X.lineWidth = 2;
      X.strokeRect(x + 3, y + 3, CW - 6, CH - 6);
      X.fillStyle = '#fff';
      let fs = 27;
      X.font = `700 ${fs}px Overpass, sans-serif`;
      while (X.measureText(t).width > CW - 22 && fs > 11) X.font = `700 ${--fs}px Overpass, sans-serif`;
      X.fillText(t, x + CW / 2, y + CH / 2 + 2);
      const u0 = x / 1024,
        u1 = (x + CW) / 1024,
        v0 = 1 - (y + CH) / c.height,
        v1 = 1 - y / c.height,
        g = S.ground(q.u, -q.v, this),
        face = (f, a, b, h0, h1, o, fl) => {
          const A = fl ? b : a,
            C = fl ? a : b;
          B.quad(
            f.P(A, o, h0),
            f.P(C, o, h0),
            f.P(C, o, h1),
            f.P(A, o, h1),
            [u0, v0],
            [u1, v0],
            [u1, v1],
            [u0, v1],
            [0, 0, 0, 0],
            [1, 1, 1],
          );
        };
      if (q.big) {
        const f = new Fr(B, q.u, -q.v, g, atan2(-q.tx, q.tv) + PI),
          f2 = new Fr(P, q.u, -q.v, g, atan2(-q.tx, q.tv) + PI);
        face(f, -3.4, 3.4, 2.7, 3.76, 0.06, 1);
        f2.box(-3.4, 3.4, -0.03, 0.02, 1.5, 4.9, M.TRIM, [0.045, 0.22, 0.14]);
        for (const s of [-2.4, 2.4]) f2.box(s - 0.09, s + 0.09, -0.2, -0.04, 0, 4.9, M.METAL, [0.5, 0.5, 0.5]);
      } else {
        const k = q.K.findIndex((z) => z[1] === d),
          th = atan2(d[1], d[0]),
          f = new Fr(B, q.u, -q.v, g, th),
          h = 2.62 + k * 0.26;
        face(f, -0.72, 0.72, h, h + 0.225, 0.012, 0);
        face(f, -0.72, 0.72, h, h + 0.225, -0.012, 1);
        if (!k) {
          new Fr(P, q.u, -q.v, g, 0).box(-0.035, 0.035, -0.035, 0.035, 0, 3.15, M.METAL, [0.5, 0.52, 0.52]);
          this.solid({ x: q.u, z: -q.v, r: 0.06 }, 1);
        }
      }
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const m = patch(new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, side: THREE.DoubleSide }), (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aU;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=aU;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${NOISE}\nuniform float uNight;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.35;');
    });
    this.dispose.push(t, m);
    const a = this.mesh(B.geo(), m),
      b = this.mesh(P.geo(), houseMat(), { cast: 1 });
    if (a) this.blocks.push(a);
    if (b) this.blocks.push(b);
    yield;
  }
  // short words on plates: [frame, text, width, height, middle height, out, ink, plate]
  *lettering() {
    const W = this.words;
    if (!W.length) return;
    const keys = [...new Set(W.map((w) => [w[1], w[6], w[7], round((w[2] / w[3]) * 8)].join('~')))],
      cw = 256,
      ch = 128,
      cols = 8,
      c = document.createElement('canvas');
    c.width = cw * cols;
    c.height = ch * ceil(keys.length / cols);
    const X = c.getContext('2d'),
      B = new Build();
    X.textAlign = 'center';
    X.textBaseline = 'middle';
    keys.forEach((k, i) => {
      const [t, ink, plate, as] = k.split('~'),
        x = (i % cols) * cw,
        y = floor(i / cols) * ch,
        a = as / 8;
      X.save();
      X.beginPath();
      X.rect(x, y, cw, ch);
      X.clip();
      X.translate(x + cw / 2, y + ch / 2);
      X.scale(1, a / 2);
      const H = cw / a;
      if (plate) {
        X.fillStyle = plate;
        X.fillRect(-cw / 2, -H / 2, cw, H);
        if (a < 1.2) {
          X.strokeStyle = ink;
          X.lineWidth = 6;
          X.strokeRect(-cw / 2 + 9, -H / 2 + 9, cw - 18, H - 18);
        }
      }
      X.fillStyle = ink;
      const L = t.split('|'),
        big = L.length > 1 && /^\d+$/.test(L[1]);
      const put = (s, yy, h) => {
        let fs = h;
        const face = big ? hand('') : hand(t);
        X.font = face(fs);
        const w = X.measureText(s).width;
        if (w > cw - 34) X.font = face((fs *= (cw - 34) / w));
        X.fillText(s, 0, yy + fs * 0.06);
      };
      if (big) {
        put(L[0].split(' ')[0], -H * 0.33, H * 0.17);
        put(L[0].split(' ')[1] || '', -H * 0.15, H * 0.17);
        put(L[1], H * 0.2, H * 0.5);
      } else L.forEach((s, i) => put(s, ((i + 0.5) / L.length - 0.5) * H * 0.86, (H * 0.74) / L.length));
      X.restore();
    });
    const at = new Map(keys.map((k, i) => [k, i]));
    for (const w of W) {
      const i = at.get([w[1], w[6], w[7], round((w[2] / w[3]) * 8)].join('~')),
        [f, , wd, h, m, o] = w,
        u0 = ((i % cols) * cw + 1) / c.width,
        u1 = (((i % cols) + 1) * cw - 1) / c.width,
        v1 = 1 - (floor(i / cols) * ch + 1) / c.height,
        v0 = 1 - ((floor(i / cols) + 1) * ch - 1) / c.height,
        x = w[8] || 0;
      if (w[9]) {
        // along a wall: from a to b in the frame's own plan
        const [a, b] = w[9];
        B.quad(
          f.P(...a, m - h / 2),
          f.P(...b, m - h / 2),
          f.P(...b, m + h / 2),
          f.P(...a, m + h / 2),
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
          [0, 0, 0, 0],
          [1, 1, 1],
        );
      } else
        B.quad(
          f.P(x + wd / 2, o, m - h / 2),
          f.P(x - wd / 2, o, m - h / 2),
          f.P(x - wd / 2, o, m + h / 2),
          f.P(x + wd / 2, o, m + h / 2),
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
          [0, 0, 0, 0],
          [1, 1, 1],
        );
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const m = patch(new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, alphaTest: 0.5 }), (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aU;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=aU;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${NOISE}\nuniform float uNight;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.6;');
    });
    this.dispose.push(t, m);
    const o = this.mesh(B.geo(), m);
    if (o) this.blocks.push(o);
    yield;
  }
  // ---- trees: a cheap crown far off, leaves on cards up close
  *trees(J, r) {
    const S = this.S,
      t = b64(J.t, Uint16Array),
      h = b64(J.th, Uint8Array),
      rd = b64(J.tr, Uint8Array),
      tc = b64(J.tc, Uint8Array),
      ts = b64(J.ts, Uint8Array),
      n = h.length,
      B = {},
      K = S.kit(),
      LITE = S.LITE;
    this.T = [];
    for (let i = 0; i < n; i++) {
      if (LITE && i % 2) continue;
      const x = this.x0 + t[i * 2] / 60,
        z = this.z0 + t[i * 2 + 1] / 60,
        hh = max(2.5, h[i] / 6),
        R = max(1.2, rd[i] / 30),
        y = this.y(x, z),
        o = [x, y, z, hh, R, ts[i], tc[i], i];
      if (this.lane(x, z)) continue;
      (B[floor((x - this.x0) / 128) + ',' + floor((z - this.z0) / 128)] ||= []).push(o);
      if (hh > 4) this.solid({ x, z, r: clamp(hh * 0.016, 0.12, 0.42), k: 't' }, 1);
    }
    // shrubs by the front walls
    this.shrubs.forEach(([x, z, hh, R, c], i) => {
      if (LITE && i % 3) return;
      if (x < this.x0 || x >= this.x0 + 1024 || z < this.z0 || z >= this.z0 + 1024) return;
      (B[floor((x - this.x0) / 128) + ',' + floor((z - this.z0) / 128)] ||= []).push([
        x,
        this.y(x, z) - hh * 0.25,
        z,
        hh * 1.25,
        R,
        0,
        40 + c * 90,
        n + i,
      ]);
    });
    yield;
    const F = {};
    for (const [k, L] of Object.entries(B)) {
      const [a, b] = k.split(',').map(Number);
      this.T.push({ L, x: this.x0 + a * 128 + 64, z: this.z0 + b * 128 + 64, m: null });
      (F[(a >> 1) + ',' + (b >> 1)] ||= []).push(...L);
    }
    const M4 = new THREE.Matrix4(),
      C = new THREE.Color();
    for (const L of Object.values(F)) {
      const O = [L.filter((q) => q[5] !== 1 && q[5] !== 2), L.filter((q) => q[5] === 1), L.filter((q) => q[5] === 2)];
      O.forEach((l, s) => {
        if (!l.length) return;
        const o = new THREE.InstancedMesh(K.crown[s], K.crownM, l.length);
        l.forEach((q, i) => {
          const w = q[4] * (s === 1 ? 1.15 : 1.12);
          o.setMatrixAt(
            i,
            M4.makeRotationY(q[7] * 2.4)
              .multiply(M4B.makeScale(w, q[3], w))
              .setPosition(q[0], q[1], q[2]),
          );
          const g = q[6] / 255;
          o.setColorAt(
            i,
            s === 1
              ? C.setRGB(0.05 + g * 0.09, 0.085 + g * 0.15, 0.03 + g * 0.04)
              : C.setRGB(0.055 + g * 0.15, 0.1 + g * 0.2, 0.028 + g * 0.06),
          );
        });
        o.computeBoundingSphere();
        o.castShadow = false;
        o.receiveShadow = true;
        this.group.add(o);
        this.dispose.push({ dispose: () => o.dispose() });
      });
      yield;
    }
  }
  free() {
    for (const d of this.dispose) d.dispose();
    for (const b of this.T || []) if (b.m) this.S.freeLeaf(b);
    this.group.removeFromParent();
    for (const c of this.caps || []) this.S.capped.delete(c);
  }
}
const M4B = new THREE.Matrix4();

// ---------------------------------------------------------------- the whole south side
export class South {
  constructor({ J, D, net, gy0, scene, LITE, tex, SPR, far }) {
    Object.assign(this, { J, D, net, gy0, scene, LITE, SPR });
    [this.u0, this.v1, this.ts, this.nx, this.ny] = J.ext;
    this.N = D.all;
    this.u1 = this.u0 + this.nx * this.ts;
    this.v0 = this.v1 - this.ny * this.ts;
    this.T = new Map();
    this.q = [];
    this.capped = new Set();
    this.fd = b64(J.far, Int16Array);
    this.fc = b64(J.can, Uint8Array);
    this.fw = this.nx * 32;
    this.fh = this.ny * 32;
    this.busy = 0;
    this.on = false;
    const N = this.N,
      ne = N.e.length,
      deg = (this.deg = new Uint8Array(N.n.length)),
      adj = (this.adj = N.n.map(() => []));
    N.e.forEach((e, i) => {
      adj[e.a].push(i);
      adj[e.b].push(i);
      if (e.k) {
        deg[e.a]++;
        deg[e.b]++;
      }
    });
    // which tiles each street crosses, and where the bridge decks are
    this.byTile = new Map();
    this.dk = new Map();
    for (let i = N.main; i < ne; i++) {
      const e = N.e[i];
      let a = 1e9,
        b = 1e9,
        c = -1e9,
        d = -1e9;
      for (const p of e.p) {
        a = min(a, p[0]);
        b = min(b, p[1]);
        c = max(c, p[0]);
        d = max(d, p[1]);
      }
      for (let x = floor((a - this.u0) / 1024); x <= floor((c - this.u0) / 1024); x++)
        for (let y = floor((this.v1 - d) / 1024); y <= floor((this.v1 - b) / 1024); y++) {
          const k = x + '_' + y,
            l = this.byTile.get(k);
          l ? l.push(i) : this.byTile.set(k, [i]);
        }
      if (e.h) {
        this.measure(e);
        for (let k = 0; k < e.p.length - 1; k++) {
          const q = floor(e.p[k][0] / 32) + 4096 * floor(e.p[k][1] / 32),
            l = this.dk.get(q);
          l ? l.push([e, k]) : this.dk.set(q, [[e, k]]);
        }
      }
    }
    // signals that belong to one junction change together
    this.sigN = new Map();
    const G = [];
    for (const n of N.sig) {
      const p = N.n[n];
      let g = G.findIndex((q) => hypot(q[0] - p[0], q[1] - p[1]) < 45);
      if (g < 0) {
        g = G.length;
        G.push(p);
      }
      this.sigN.set(n, g + 10);
    }
    const c = document.createElement('canvas');
    c.width = c.height = 2;
    const X = c.getContext('2d');
    X.fillStyle = '#000';
    X.fillRect(0, 0, 2, 2);
    this.blank = new THREE.CanvasTexture(c);
    this.group = new THREE.Group();
    scene.add(this.group);
    // the far view: the same ground at 32 m, one piece per tile, hidden where the real tile stands
    this.far = new Map();
    const fm = patch(
      Object.assign(
        new THREE.MeshStandardMaterial({
          map: far,
          roughness: 0.95,
          polygonOffset: true,
          polygonOffsetFactor: 3,
          polygonOffsetUnits: 6,
        }),
        { userData: { k: 'sfar' } },
      ),
      (s) => {
        vin(s, '', '');
        s.fragmentShader = s.fragmentShader.replace(
          '#include <map_fragment>',
          'vec3 ph=texture2D(map,vMapUv).rgb;diffuseColor.rgb=mix(vec3(dot(ph,vec3(.3,.59,.11))),ph,1.45)*.5*(.7+.6*fb(vW.xz*.12))*(1.-.3*uWet);gRo=.95;gBump=0.;gEm=vec3(0.);',
        );
      },
    );
    for (let i = 0; i < this.nx; i++)
      for (let j = 0; j < this.ny; j++) {
        const g = new THREE.PlaneGeometry(1024, 1024, 32, 32),
          p = g.attributes.position,
          uv = g.attributes.uv;
        g.rotateX(-PI / 2);
        for (let k = 0; k < p.count; k++) {
          const x = this.u0 + i * 1024 + 512 + p.getX(k),
            z = -this.v1 + j * 1024 + 512 + p.getZ(k);
          p.setXYZ(
            k,
            x,
            (abs(x) < 380 && z < 800
              ? gy0(clamp(x, -349, 349), 779)
              : this.coarse(x, z) +
                (k % 33 && k % 33 !== 32 && k > 32 && k < 1056
                  ? this.canopy(x, z) * (0.8 + 0.5 * fractS(sin(k * 12.9 + i * 7 + j) * 437.5))
                  : 0)) - 0.5,
            z,
          );
          uv.setXY(k, (x - this.u0) / (this.nx * 1024), 1 - (z + this.v1) / (this.ny * 1024));
        }
        g.computeVertexNormals();
        const o = new THREE.Mesh(g, fm);
        o.receiveShadow = true;
        o.matrixAutoUpdate = false;
        this.group.add(o);
        this.far.set(i + '_' + j, o);
      }
    // lamplight in a moving window
    this.lw = new Float32Array(256 * 256 * 4);
    this.lt = new THREE.DataTexture(this.lw, 256, 256, THREE.RGBAFormat, THREE.FloatType);
    this.lt.needsUpdate = true;
    RTU.tLP2.value = this.lt;
    this.lc = [1e9, 0];
    this.ca = new Uint16Array(128 * 128 * 4);
    this.ct = new THREE.DataTexture(this.ca, 128, 128, THREE.RGBAFormat, THREE.HalfFloatType);
    this.ct.minFilter = this.ct.magFilter = THREE.LinearFilter;
    this.ct.needsUpdate = true;
    U.tS2.value = this.ct;
    this.cc = [1e9, 0];
    this.cd = 1;
    this.dirty = 0;
    this.hm = null;
  }
  at(n) {
    return this.adj[n];
  }
  measure(e) {
    let s = 0;
    e.c = e.p.map((p, i) => (i ? (s += hypot(p[0] - e.p[i - 1][0], p[1] - e.p[i - 1][1])) : 0));
    e.len = s;
  }
  inside(x, z) {
    return z > ZN - 1 && x > this.u0 && x < this.u1 && z < -this.v0;
  }
  coarse(x, z) {
    const a = clamp((x - this.u0) / 32 - 0.5, 0, this.fw - 1.001),
      b = clamp((z + this.v1) / 32 - 0.5, 0, this.fh - 1.001),
      i = a | 0,
      j = b | 0,
      u = a - i,
      v = b - j,
      g = this.fd,
      w = this.fw;
    return lp(lp(g[j * w + i], g[j * w + i + 1], u), lp(g[(j + 1) * w + i], g[(j + 1) * w + i + 1], u), v) / 100 - 12;
  }
  canopy(x, z) {
    const i = clamp(((x - this.u0) / 32) | 0, 0, this.fw - 1),
      j = clamp(((z + this.v1) / 32) | 0, 0, this.fh - 1),
      c = this.fc[j * this.fw + i] / 8;
    return c > 2 ? c * 1.25 : 0;
  }
  tile(x, z) {
    const t = this.T.get(floor((x - this.u0) / 1024) + '_' + floor((z + this.v1) / 1024));
    return t && t.g ? t : null;
  }
  ground(x, z, hint) {
    if (hint && hint.g && x >= hint.x0 && x < hint.x0 + 1024 && z >= hint.z0 && z < hint.z0 + 1024) return hint.y(x, z);
    const t = this.tile(x, z);
    return t ? t.y(x, z) : hint && hint.g ? hint.y(x, z) : this.coarse(x, z);
  }
  // the bridge deck under or near a height, if there is one
  deck(x, z, ref, wide = 0.5) {
    let b = 3.4,
      r = null;
    const X = floor(x / 32),
      V = floor(-z / 32);
    for (let a = -1; a < 2; a++)
      for (let c = -1; c < 2; c++) {
        const l = this.dk.get(X + a + 4096 * (V + c));
        if (l)
          for (const [e, k] of l) {
            const p = e.p[k],
              q = e.p[k + 1],
              dx = q[0] - p[0],
              dv = q[1] - p[1],
              L = hypot(dx, dv) || 1,
              t = ((x - p[0]) * dx + (-z - p[1]) * dv) / (L * L);
            if (t < -0.02 || t > 1.02) continue;
            const o = ((x - p[0]) * dv - (-z - p[1]) * dx) / L;
            if (abs(o) > e.w / 2 + wide) continue;
            const y = lp(e.h[k], e.h[k + 1], clamp(t, 0, 1)),
              d = abs(y - ref);
            if (d < b) {
              b = d;
              r = { e, k, o, y, t: [dx / L, dv / L], s: e.c[k] + t * L, px: p[0] + dx * t, pv: p[1] + dv * t };
            }
          }
      }
    return r;
  }
  dock(x, z, t) {
    for (const [p, w, h] of t.docks)
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i],
          b = p[i + 1],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          l2 = dx * dx + dz * dz || 1,
          k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1);
        if (hypot(x - a[0] - dx * k, z - a[1] - dz * k) < w / 2 + 0.15) return h();
      }
    return null;
  }
  y(x, z, ref) {
    const g = this.ground(x, z),
      td = this.tile(x, z);
    if (td?.docks && g < -9) {
      const h = this.dock(x, z, td);
      if (h != null && h > g) return h + 0.02;
    }
    if (ref > -900) {
      const d = this.deck(x, z, ref);
      if (d && d.y > g - 0.6 && (d.y - g < 1.2 || abs(d.y - ref) < abs(g - ref))) return d.y + 0.03;
    }
    return g + 0.03;
  }
  near(x, z) {
    const t = this.T.get(floor((x - this.u0) / 1024) + '_' + floor((z + this.v1) / 1024));
    return t ? t.cells.get(floor(x / 10) + floor(z / 10) * 4096) : null;
  }
  // what stops you: the seam, the edge of the map, bridge barriers, open water
  push(x, z, r, fy) {
    if (z < ZN + 3 && abs(x) > 349.5 - r && !(this.county && (x < -1700 || x > 1300))) {
      if (abs(x) < 352 && z < ZN) return { x: sign(x) * (349.5 - r), z, nx: -sign(x), nz: 0 };
      return { x, z: ZN + 3, nx: 0, nz: 1 };
    }
    if (z < ZN) return null;
    const X = clamp(x, this.u0 + 12, this.u1 - 12),
      Z = min(z, -this.v0 - 12);
    if (!this.county && (X !== x || Z !== z)) return { x: X, z: Z, nx: sign(X - x), nz: sign(Z - z) };
    if (fy != null || this.ref != null) {
      const f = fy ?? this.ref,
        d = this.deck(x, z, f, 1.4);
      if (d && abs(d.y - f) < 1.6 && d.y - this.ground(x, z) > 0.9) {
        const lim = d.e.w / 2 + (d.e.hc >= 10 ? 0.4 : 0) - r,
          near = this.deck(x + d.t[1] * -sign(d.o) * -1.2, z + d.t[0] * -sign(d.o) * -1.2, f, 0);
        if (abs(d.o) > lim && !(near && near.e !== d.e)) {
          const s = sign(d.o);
          return { x: d.px + d.t[1] * lim * s, z: -(d.pv - d.t[0] * lim * s), nx: -d.t[1] * s, nz: -d.t[0] * s };
        }
        return null;
      }
    }
    const t = this.tile(x, z),
      rd = t && t.kind(x, z) === 2 && this.D.nearest(x, -z, 12, 2);
    if (rd && rd.d < rd.e.w / 2 + 1.6) return null;
    if (t?.docks && this.dock(x, z, t) != null) return null;
    if (t && t.kind(x, z) === 2) {
      for (let R = 2; R < 26; R += 3)
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * 2 * PI,
            qx = x + cos(a) * R,
            qz = z + sin(a) * R,
            o = this.tile(qx, qz);
          if (o && o.kind(qx, qz) !== 2) {
            const l = R;
            let m0 = 0,
              m1 = R;
            for (let i = 0; i < 5; i++) {
              const m = (m0 + m1) / 2,
                w = this.tile(x + cos(a) * m, z + sin(a) * m);
              w && w.kind(x + cos(a) * m, z + sin(a) * m) !== 2 ? (m1 = m) : (m0 = m);
            }
            return { x: x + cos(a) * m1, z: z + sin(a) * m1, nx: cos(a), nz: sin(a), wet: 1 };
          }
        }
    }
    return null;
  }
  soft(x, z) {
    const t = this.tile(x, z),
      h = t ? t.paved(x, z) : 0;
    if (h) return 3;
    const d = this.D.nearest(x, -z, 14, 2);
    return d && (!t || !t.hard || d.e.h) && d.d < d.e.w / 2 + 0.4 ? 3 : 0;
  }
  name(x, z) {
    const d = this.D.nearest(x, -z, 60, 1);
    if (d && d.e.n) return d.e.n;
    let b = 1500,
      r = 'Savannah';
    for (const p of this.D.J2 || [])
      if (p[3] === 1) {
        const q = hypot(p[1] - x, p[2] + z);
        if (q < b) {
          b = q;
          r = p[0];
        }
      }
    return r;
  }
  kit() {
    if (this.K) return this.K;
    const mk = (f) => {
        const B = new Build();
        f(new Fr(B, 0, 0, 0, 0), B);
        return B.geo();
      },
      WD = [0.17, 0.13, 0.095],
      ST = [0.42, 0.43, 0.43],
      m = houseMat();
    const pole = (f) => {
      f.box(-0.15, 0.15, -0.15, 0.15, -0.5, 9.6, M.TRIM, WD);
      f.box(-1.15, 1.15, -0.06, 0.06, 8.45, 8.6, M.TRIM, WD);
      for (const x of [-0.85, 0, 0.85]) f.box(x - 0.04, x + 0.04, -0.04, 0.04, 8.6, 8.76, M.TRIM, [0.5, 0.5, 0.48]);
    };
    const K = (this.K = {
      m,
      pole: mk(pole),
      poleL: mk((f) => {
        pole(f);
        f.box(-0.03, 0.03, -1.7, 0, 7.05, 7.12, M.METAL, ST);
        f.box(-0.13, 0.13, -2.05, -1.5, 6.98, 7.12, M.METAL, ST);
        f.box(-0.1, 0.1, -1.98, -1.58, 6.93, 6.98, M.LAMP, WHT);
        f.box(-0.26, 0.26, 0.18, 0.7, 7.2, 8.1, M.METAL, [0.5, 0.52, 0.52]);
      }),
      cobra: mk((f) => {
        f.box(-0.1, 0.1, -0.1, 0.1, -0.3, 9.2, M.METAL, ST);
        f.box(-0.04, 0.04, -2.4, 0, 9.12, 9.22, M.METAL, ST);
        f.box(-0.16, 0.16, -2.8, -2.1, 9.06, 9.22, M.METAL, ST);
        f.box(-0.12, 0.12, -2.7, -2.2, 9.0, 9.06, M.LAMP, WHT);
      }),
    });
    K.wire = bendMat(new THREE.LineBasicMaterial({ color: '#15181a', transparent: true, opacity: 0.55 }), 'wire');
    const gc = document.createElement('canvas');
    gc.width = gc.height = 64;
    const X = gc.getContext('2d'),
      G = X.createRadialGradient(32, 32, 0, 32, 32, 32);
    G.addColorStop(0, 'rgba(255,226,180,1)');
    G.addColorStop(0.2, 'rgba(255,190,110,.42)');
    G.addColorStop(1, 'rgba(255,160,70,0)');
    X.fillStyle = G;
    X.fillRect(0, 0, 64, 64);
    K.glow = new THREE.PointsMaterial({
      map: new THREE.CanvasTexture(gc),
      size: 3.4,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0,
    });
    // crowns: broad, pine and palm, unit high and unit wide
    const crown = (prof, det) => {
      const g = new THREE.IcosahedronGeometry(1, det),
        p = g.attributes.position,
        nn = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          k = 1 + 0.16 * sin(x * 7 + y * 5 + z * 9) + 0.1 * sin(x * 15 - z * 13 + y * 11),
          q = prof(y);
        nn.setXYZ(i, x, y * 0.8 + 0.25, z);
        p.setXYZ(i, x * k * q[1], q[0] + (k - 1) * 0.12, z * k * q[1]);
      }
      return g;
    };
    const trunk = (g, w, h) => {
      const c = new THREE.CylinderGeometry(w * 0.6, w, h, 6, 1);
      c.translate(0, h / 2, 0);
      const q = c.toNonIndexed(),
        a = g.index ? g.toNonIndexed() : g,
        o = new THREE.BufferGeometry(),
        P = new Float32Array(q.attributes.position.count * 3 + a.attributes.position.count * 3),
        N2 = new Float32Array(P.length),
        t = new Float32Array(P.length / 3);
      P.set(a.attributes.position.array);
      N2.set(a.attributes.normal.array);
      P.set(q.attributes.position.array, a.attributes.position.array.length);
      N2.set(q.attributes.normal.array, a.attributes.normal.array.length);
      t.fill(1, a.attributes.position.count);
      o.setAttribute('position', new THREE.BufferAttribute(P, 3));
      o.setAttribute('normal', new THREE.BufferAttribute(N2, 3));
      o.setAttribute('aB', new THREE.BufferAttribute(t, 1));
      return o;
    };
    const det = this.LITE ? 1 : 2;
    K.crown = [
      trunk(
        crown((y) => [0.62 + y * 0.38, 1], det),
        0.06,
        0.5,
      ),
      trunk(
        crown((y) => [0.76 + y * 0.24, 0.92 - 0.25 * y], det),
        0.055,
        0.8,
      ),
      trunk(
        crown((y) => [0.88 + y * 0.12, 1], 1),
        0.09,
        0.86,
      ),
    ];
    K.crownM = patch(
      Object.assign(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { userData: { ch: 1, k: 'scr' } }),
      (s) => {
        bend(s, '');
        s.vertexShader = s.vertexShader
          .replace(
            '#include <common>',
            '#include <common>\nattribute float aB;uniform vec3 uEye;varying float vB;varying vec3 vW;varying vec3 vO;',
          )
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvB=aB;vO=position;float dE=distance((modelMatrix*instanceMatrix*vec4(0.,.6,0.,1.)).xyz,uEye);transformed=mix(vec3(0.,.55,0.),transformed,aB>.5?step(70.,dE):smoothstep(118.,176.,dE));vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;',
          );
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>\n${NOISE}\nvarying float vB;varying vec3 vW;varying vec3 vO;uniform float uWet;`,
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>\n{vec3 q=vW*1.35;float a=vn(q.xz+q.y*.7)*.6+vn(q.xz*2.7-q.y*2.1)*.4,e=abs(dot(normalize(vNormal),normalize(vViewPosition)));if(vB<.5&&e<.62&&a<.62-e)discard;diffuseColor.rgb=vB>.5?vec3(.11,.09,.07):diffuseColor.rgb*(.42+1.15*a)*mix(.55,1.1,smoothstep(.25,1.,vO.y));diffuseColor.rgb*=1.-.25*uWet;}`,
          );
      },
    );
    return K;
  }
  // leaves on cards for one 128 m block
  leaf(b) {
    const k = foliage.kit,
      C = [],
      X = [],
      P = [],
      r = rng((floor(b.x * 7 + b.z * 13) & 65535) | 1),
      WL = [];
    for (const [x, y, z, h, R, sp, tc, i] of b.L) {
      if (sp === 2) {
        P.push([x, -z, y, 2, 18, h, h, R, '']);
        continue;
      }
      const pine = sp === 1,
        bush = h < 4.2,
        sid = pine ? 5 : bush ? (i % 5 ? 5 : 6) : i % 5 ? 0 : 4,
        live = sp === 3,
        c0 = pine ? 0.56 : bush ? 0.12 : live ? 0.3 : 0.34,
        n = min(110, round((pine ? 22 : 18) + R * R * (pine ? 4.6 : 3.4) + h * 1.1)),
        hc = (h * (1 - c0)) / 2,
        cy = y + (h * (1 + c0)) / 2;
      for (let j = 0; j < n; j++) {
        const u = r() * 2 - 1,
          a = r() * 6.283,
          q = pow(r(), 0.38),
          s = sqrt(1 - u * u),
          // a live oak is wider than tall, flat below and domed above
          w = pine ? 0.55 + 0.45 * (1 - (u + 1) / 2) : live ? 1.12 : 1,
          nx = s * cos(a),
          nz = s * sin(a);
        C.push([
          x + nx * R * q * w,
          live ? y + h * (0.42 + 0.5 * abs(u) * q + (q > 0.8 && j % 3 === 0 ? -0.16 : 0)) : cy + u * hc * q,
          z + nz * R * q * w,
          nx,
          u * 0.8 + 0.2,
          nz,
          sid,
          r(),
          q,
          pine ? 1.25 : bush ? 0.75 : 1.5,
        ]);
      }
      WL.push([x, y, z, h, R, pine, i, live]);
    }
    const n = C.length,
      g = new THREE.InstancedBufferGeometry(),
      p = new Float32Array(n * 3),
      N = new Int8Array(n * 4),
      S = new Float32Array(n * 4),
      Q = new Float32Array(n);
    for (let i = n - 1; i > 0; i--) {
      const j = (r() * (i + 1)) | 0;
      [C[i], C[j]] = [C[j], C[i]];
    }
    C.forEach((q, i) => {
      p.set([q[0], q[1], q[2]], i * 3);
      N.set([q[3] * 127, clamp(q[4], -1, 1) * 127, q[5] * 127], i * 4);
      S.set([q[6], q[7], q[8], q[9]], i * 4);
      Q[i] = i / n;
    });
    b.m = new THREE.Group();
    if (n) {
      for (const [a, v] of [
        ['position', k.pos],
        ['normal', k.nor],
        ['uv', k.uva],
      ])
        g.setAttribute(a, v);
      g.setAttribute('iP', new THREE.InstancedBufferAttribute(p, 3));
      g.setAttribute('iN', new THREE.InstancedBufferAttribute(N, 4, true));
      g.setAttribute('iS', new THREE.InstancedBufferAttribute(S, 4));
      g.setAttribute('iR', new THREE.InstancedBufferAttribute(Q, 1));
      g.instanceCount = n;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(b.x, b.L[0][1] + 8, b.z), 100);
      const o = new THREE.Mesh(g, k.m);
      o.customDepthMaterial = k.d;
      o.castShadow = o.receiveShadow = true;
      o.userData = { n };
      b.leaf = o;
      b.m.add(o);
    }
    {
      const mo = foliage.kit.moss,
        V = [];
      for (const [x, y, z, h, R, sp, , i] of b.L)
        if (sp !== 1 && sp !== 2 && h > 7 && R > 2.8 && (i % 5 || sp === 3))
          for (let j = 0, n2 = sp === 3 ? 26 + R * 3 : min(16, (3 + R * 2.2) | 0); j < n2; j++) {
            const a = r() * 6.283,
              q = (0.25 + (sp === 3 ? 0.75 * sqrt(r()) : 0.5 * r())) * R;
            V.push(x + cos(a) * q, y + h * (0.4 + 0.3 * r()), z + sin(a) * q, r());
          }
      if (V.length && !this.LITE) {
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute('position', mo.mp);
        g.setAttribute('normal', mo.mn);
        g.setAttribute('uv', mo.mv);
        g.setAttribute('iM', new THREE.InstancedBufferAttribute(new Float32Array(V), 4));
        g.instanceCount = V.length / 4;
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(b.x, b.L[0][1] + 8, b.z), 100);
        const o = new THREE.Mesh(g, mo.mm);
        o.receiveShadow = true;
        b.m.add(o);
      }
    }
    // trunks and a few limbs
    const T = this.trunks(),
      TP = { pine: [], oak: [], live: [] };
    for (const t of WL) (t[7] ? TP.live : t[5] ? TP.pine : t[3] < 4.2 ? [] : TP.oak).push(t);
    const M4 = new THREE.Matrix4();
    for (const s in TP) {
      const L = TP[s];
      if (!L.length) continue;
      const o = new THREE.InstancedMesh(T[s], wood.kit, L.length);
      L.forEach((t, i) => {
        const w = clamp(t[3] * 0.034 + t[4] * 0.03, 0.3, 1.1);
        o.setMatrixAt(
          i,
          M4.makeRotationY(t[6] * 2.4)
            .multiply(
              s === 'live'
                ? M4B.makeScale(t[4], t[3], t[4])
                : M4B.makeScale(s === 'oak' ? max(w, t[4] * 0.4) : w, t[3], s === 'oak' ? max(w, t[4] * 0.4) : w),
            )
            .setPosition(t[0], t[1] - 0.1, t[2]),
        );
      });
      o.computeBoundingSphere();
      o.customDepthMaterial = wood.dep;
      o.castShadow = o.receiveShadow = true;
      b.m.add(o);
    }
    if (P.length) {
      for (const o of palms({ trees: P })) b.m.add(o);
      const o = new THREE.InstancedMesh(T.pine, wood.kit, P.length);
      P.forEach((t, i) => o.setMatrixAt(i, M4.makeScale(1.1, clamp(t[5] - 1, 2.4, 12), 1.1).setPosition(t[0], t[2], -t[1])));
      o.computeBoundingSphere();
      o.castShadow = true;
      b.m.add(o);
    }
    this.group.add(b.m);
  }
  freeLeaf(b) {
    b.m.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      else if (o.geometry?.isInstancedBufferGeometry) o.geometry.dispose();
    });
    b.m.removeFromParent();
    b.m = b.leaf = null;
  }
  trunks() {
    if (this.TK) return this.TK;
    const mk = (L) => {
      const P = [],
        N = [],
        C = [];
      for (const [a, b, r0, r1] of L) {
        const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
          l = d.length();
        d.normalize();
        const g = new THREE.CylinderGeometry(r1, r0, l, 9, 3).toNonIndexed(),
          q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d),
          m = new THREE.Matrix4().compose(
            new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
            q,
            new THREE.Vector3(1, 1, 1),
          );
        g.applyMatrix4(m);
        P.push(...g.attributes.position.array);
        N.push(...g.attributes.normal.array);
        for (let i = 0; i < g.attributes.position.count; i++) C.push(0.105, 0.088, 0.07);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      return g;
    };
    // a live oak: a short leaning trunk and long limbs that dip and rise again
    const live = [
      [[0, -0.02, 0], [0.03, 0.11, 0.01], 0.105, 0.078],
      [[0.03, 0.1, 0.01], [0.05, 0.21, 0.0], 0.08, 0.07],
    ];
    for (let i = 0; i < 7; i++) {
      const a = i * 0.94 + (i % 2) * 0.25,
        up = i % 3 === 0 ? 0.16 : 0,
        k = 0.8 + ((i * 37) % 10) * 0.028,
        q = [
          [0.05, 0.19, 0],
          [0.05 + 0.26 * k * cos(a), 0.31 + up * 0.5, 0.26 * k * sin(a)],
          [0.05 + 0.55 * k * cos(a + 0.16), 0.4 + up, 0.55 * k * sin(a + 0.16)],
          [0.05 + 0.82 * k * cos(a + 0.05), 0.41 + up * 1.5, 0.82 * k * sin(a + 0.05)],
          [0.05 + 1.02 * k * cos(a + 0.22), 0.5 + up * 1.7, 1.02 * k * sin(a + 0.22)],
        ],
        R = [0.058, 0.043, 0.03, 0.02, 0.007];
      for (let j = 0; j < 4; j++) live.push([q[j], q[j + 1], R[j], R[j + 1]]);
      live.push([q[2], [q[2][0] + 0.2 * cos(a + 1), 0.62 + up, q[2][2] + 0.2 * sin(a + 1)], 0.024, 0.007]);
    }
    return (this.TK = {
      live: mk(live),
      pine: mk([[[0, 0, 0], [0, 0.9, 0], 0.3, 0.09]]),
      oak: mk([
        [[0, 0, 0], [0.02, 0.36, 0], 0.17, 0.11],
        [[0.02, 0.34, 0], [0.55, 0.68, 0.15], 0.085, 0.025],
        [[0.02, 0.34, 0], [-0.42, 0.72, 0.34], 0.08, 0.02],
        [[0.02, 0.34, 0], [-0.12, 0.78, -0.5], 0.08, 0.02],
        [[0.02, 0.34, 0], [0.1, 0.86, 0.08], 0.08, 0.02],
      ]),
    });
  }
  // ---- every frame: bring tiles in and out, a few milliseconds of building at a time
  step(dt, cam, P, city, mode) {
    const x = mode === 'sky' ? (P.lookX ?? cam.position.x) : P.x, // the drone passes its own place as P
      z = mode === 'sky' ? (P.lookZ ?? cam.position.z) : P.z;
    this.on = z > ZN - 1500;
    const R = this.LITE
        ? 420
        : mode === 'sky'
          ? 1300
          : mode === 'plane' && cam.position.y > 90
            ? 200
            : mode === 'drone'
              ? clamp(900 + cam.position.y * 4, 900, 1500)
              : 900,
      away = { x: P.car?.vx || 0, z: P.car?.vz || 0 };
    let want = null,
      wd = 1e9;
    if (this.on || this.T.size)
      for (let i = 0; i < this.nx; i++)
        for (let j = 0; j < this.ny; j++) {
          const x0 = this.u0 + i * 1024,
            z0 = -this.v1 + j * 1024,
            d = hypot(max(0, x0 - x, x - x0 - 1024), max(0, z0 - z, z - z0 - 1024)),
            k = i + '_' + j,
            t = this.T.get(k);
          if (t) {
            if (d > R + 500 && t.state === 2) {
              t.free();
              this.drop(t, city);
              this.T.delete(k);
              this.far.get(k).visible = true;
            }
          } else if (d < R && this.J.tiles[k]) {
            const cx = x0 + 512 - x,
              cz = z0 + 512 - z,
              e = d - (cx * away.x + cz * away.z) * 0.02;
            if (e < wd) {
              wd = e;
              want = [i, j, k];
            }
          }
        }
    if (want && this.busy < 2) this.load(...want, city);
    let job = this.q[0];
    if (job) {
      const t0 = performance.now(),
        lim = job.near ? 10 : this.hurry ? 60 : 5;
      for (;;) {
        const s = job.it.next();
        if (s.done) {
          this.q.shift();
          this.ready(job.t, city);
          break;
        }
        if (s.value === 1 || performance.now() - t0 > lim) break;
      }
    }
    // leaves near you; house detail within reach
    let made = 0;
    const ex = cam.position.x,
      ez = cam.position.z;
    for (const t of this.T.values()) {
      if (!t.T) continue;
      for (const b of t.blocks)
        b.visible =
          b.geometry.boundingSphere.center.distanceTo(cam.position) < b.geometry.boundingSphere.radius + (this.LITE ? 190 : 420);
      if (t.wires) t.wires.visible = cam.position.y < 60;
      for (const b of t.T) {
        const d = hypot(max(0, abs(b.x - ex) - 64), max(0, abs(b.z - ez) - 64)) + max(0, cam.position.y - 30);
        if (b.m) {
          if (d > 230) this.freeLeaf(b);
          else if (b.leaf)
            b.leaf.geometry.instanceCount = ceil(b.leaf.userData.n * clamp(1.12 - (d - 40) / 190, 0.13, 1) * U.uDens.value);
        } else if (d < 185 && made < (this.hurry ? 99 : 1)) {
          this.leaf(b);
          made++;
        }
      }
    }
    for (const t of this.T.values())
      if (t.float) {
        t.float.position.y = this.tide ?? -12;
        t.float.updateMatrix();
      }
    if (this.reeds) this.reeds.visible = ((this.on && z > ZN) || !!this.county?.out(x, z)) && cam.position.y < 30;
    this.kit().glow.opacity = U.uNight.value * 0.85;
    this.light(x, z);
    this.carpet(cam.position.x, cam.position.z);
    this.signal();
  }
  async load(i, j, k, city) {
    this.busy++;
    const t = new Tile(this, i, j);
    this.T.set(k, t);
    try {
      const [J, im] = await Promise.all([
        fetch(`data/so/${k}.json`).then((r) => {
          if (!r.ok) throw Error(k);
          return r.json();
        }),
        picture(`data/so/${k}.jpg`, { max: 512 }),
      ]);
      this.q.push({ t, it: t.build(J, im), near: this.near0(t) });
    } catch (e) {
      console.error(e);
      this.T.delete(k);
    }
    this.busy--;
  }
  near0() {
    return !this.T.size || [...this.T.values()].every((t) => t.state !== 2);
  }
  ready(t, city) {
    this.group.add(t.group);
    this.far.get(t.key).visible = false;
    this.dirty = this.cd = 1;
    for (const d of t.doors) DOORS.push(d);
    if (city) this.fill(t, city);
  }
  fill(t, city) {
    t.live = [];
    const T = ['sedan', 'sedan', 'suv', 'suv', 'hatch', 'pickup', 'suv', 'van'];
    const lim = this.LITE ? 0.4 : 1;
    for (const [x, z, yaw, q, home] of t.cars) {
      if (t.lane(x, z)) continue;
      if (q > lim) continue;
      if (city.solids.push(x, z, 1)) continue;
      const n = this.D.nearest(x, -z, 12, 2);
      if (n && n.d < n.e.w / 2 + 4.9 && home === 1) continue;
      if (city.cars.some((o) => abs(o.x - x) < 4 && abs(o.z - z) < 4 && hypot(o.x - x, o.z - z) < 2.5)) continue;
      t.live.push(city.put(T[((q * 97) % 8) | 0], x, z, yaw, { parked: 1, so: 1 }));
    }
    for (const L of t.loops) {
      const l = city.addLoop(L);
      t.lp = t.lp || [];
      t.lp.push(l);
    }
  }
  drop(t, city) {
    for (const d of t.doors) {
      const i = DOORS.indexOf(d);
      if (i >= 0) DOORS.splice(i, 1);
    }
    if (!city) return;
    const S = new Set(t.live);
    if (S.size) {
      const k = city.cars.filter((c) => !S.has(c) || c.mine || !c.parked);
      city.cars.length = 0;
      for (const c of k) city.cars.push(c);
    }
    if (t.lp) city.dropLoops(new Set(t.lp));
    this.dirty = 1;
  }
  light(x, z) {
    if (!this.on || (U.uNight.value < 0.02 && !this.dirty)) return;
    if (!this.dirty && hypot(x - this.lc[0], z - this.lc[1]) < 160) return;
    this.dirty = 0;
    this.lc = [x, z];
    const A = this.lw,
      D = new Float32Array(256 * 256).fill(1e9),
      cx = round(x / 4) * 4 - 512,
      cz = round(z / 4) * 4 - 512;
    A.fill(0);
    for (let i = 0; i < 65536; i++) A[i * 4] = 1e4;
    for (const t of this.T.values())
      for (const l of t.lamps) {
        const a = (l[0] - cx) / 4,
          b = (l[2] - cz) / 4;
        if (a < -9 || b < -9 || a > 265 || b > 265) continue;
        const R = 8;
        for (let j = max(0, floor(b - R)); j <= min(255, b + R); j++)
          for (let i = max(0, floor(a - R)); i <= min(255, a + R); i++) {
            const d = hypot(i + 0.5 - a, j + 0.5 - b),
              k = j * 256 + i;
            if (d < D[k]) {
              D[k] = d;
              A.set(l, k * 4);
            }
          }
      }
    this.lt.needsUpdate = true;
    RTU.uLW.value.set(cx, cz, 1024);
  }
  // height, grass and shade for the 128 m around you
  carpet(x, z) {
    const co = this.county?.out(x, z) ? this.county : null;
    if ((z < ZN - 80 && !co) || (hypot(x - this.cc[0], z - this.cc[1]) < 14 && !this.cd)) return;
    this.cd = 0;
    this.cc = [x, z];
    const n = 128,
      h = THREE.DataUtils.toHalfFloat,
      x0 = round(x) - 64,
      z0 = round(z) - 64,
      A = this.ca,
      near = [];
    for (const t of this.T.values())
      if (t.T)
        for (const b of t.T)
          if (abs(b.x - x) < 130 && abs(b.z - z) < 130)
            for (const q of b.L) if (abs(q[0] - x) < 70 && abs(q[2] - z) < 70) near.push(q);
    const sh = new Float32Array(n * n);
    for (const q of near) {
      const R = q[4];
      for (let j = max(0, floor(q[2] - z0 - R)); j <= min(n - 1, q[2] - z0 + R); j++)
        for (let i = max(0, floor(q[0] - x0 - R)); i <= min(n - 1, q[0] - x0 + R); i++)
          if (hypot(i + x0 - q[0], j + z0 - q[2]) < R) sh[j * n + i] = 1;
    }
    const kp = co && co.keep(x0, z0, n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const X = x0 + i + 0.5,
          Z = z0 + j + 0.5,
          t = this.tile(X, Z),
          k = (j * n + i) * 4;
        let g = 0,
          mr = 0;
        if (t && t.kind(X, Z) === 1) mr = 1;
        if (t && t.lawn) {
          g = t.lawn[clamp(((Z - t.z0) / 2) | 0, 0, 511) * 512 + clamp(((X - t.x0) / 2) | 0, 0, 511)] / 255;
          if (g > 0.05 && t.kind(X, Z)) g = 0;
        }
        let y = 0;
        if (co && !t) {
          y = co.gr(X, Z);
          if (!kp[j * n + i] && co.land(X, Z, 2) < 0.4) {
            mr = co.land(X, Z, 1) > 0.5 ? 1 : 0;
            // lawns inland, bare sand by the sea
            g = mr || X > 23800 ? 0 : 0.8 * (1 - co.land(X, Z, 0) * 0.7);
          }
        } else y = this.ground(X, Z);
        A[k] = h(y);
        A[k + 1] = h(g);
        A[k + 2] = h(sh[j * n + i]);
        A[k + 3] = h(mr);
      }
    this.ct.needsUpdate = true;
    U.uS2.value.set(x0, z0, n);
  }
  signal() {
    const t = U.uTime.value,
      k = floor(t * 4);
    if (k === this.sk) return;
    this.sk = k;
    const L = [];
    for (const q of this.T.values()) if (q.state === 2) L.push(...q.heads);
    if (!this.hm || this.hm.userData.n < L.length) {
      this.hm?.removeFromParent();
      this.hm?.dispose();
      const n = max(60, L.length * 2);
      this.hm = new THREE.InstancedMesh(
        new THREE.CircleGeometry(0.14, 14),
        new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }),
        n,
      );
      this.hm.userData.n = n;
      this.hm.frustumCulled = false;
      this.hm.setColorAt(0, new THREE.Color());
      this.group.add(this.hm);
    }
    const o = new THREE.Object3D(),
      C = [
        [3.2, 0.1, 0.04],
        [3, 1.5, 0.08],
        [0.1, 2.6, 1.1],
      ],
      K = new THREE.Color(),
      nt = U.uNight.value > 0.4;
    L.forEach((h, i) => {
      const p = phase(t, h.k, h.ax),
        on = p === 0 ? h.i === 2 : p === 1 ? h.i === 1 : h.i === 0,
        c = C[h.i],
        b = on ? (nt ? 1.5 : 2.6) : nt ? 0.003 : 0.03;
      o.position.set(...h.p);
      o.rotation.set(0, h.ry, 0);
      o.updateMatrix();
      this.hm.setMatrixAt(i, o.matrix);
      this.hm.setColorAt(i, K.setRGB(c[0] * b, c[1] * b, c[2] * b));
    });
    this.hm.count = L.length;
    this.hm.instanceMatrix.needsUpdate = true;
    this.hm.instanceColor.needsUpdate = true;
  }
  // wait until the ground around a point is standing, for jumps across town
  async arrive(x, z, city, cam, P) {
    if (x < this.u0 || x > this.u1 || z < -this.v1 || z > -this.v0) return;
    this.hurry = 1;
    for (let i = 0; i < 900; i++) {
      this.step(0.016, cam, P, city, 'street');
      const t = this.T.get(floor((x - this.u0) / 1024) + '_' + floor((z + this.v1) / 1024));
      if (t && t.state === 2) break;
      await new Promise((r) => setTimeout(r, 4));
    }
    this.hurry = 0;
  }
}

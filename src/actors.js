// Shapes for vehicles and people. Everything is lofted here in code, nothing is downloaded.
import * as THREE from 'three';
import { U, patch, NOISE, BUMP } from './world.js';
import { RTU, LIBA } from './rt.js';
import { bodyHi } from './people.js';
import { cast, castMeshes, bones, at } from './cast.js';
const lin = (h) => {
    const c = new THREE.Color(h);
    return [c.r, c.g, c.b];
  },
  sm = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
class Geo {
  constructor() {
    this.p = [];
    this.n = [];
    this.k = [];
    this.w = [];
    this.wh = [0, 0, 0, 0];
  }
  tri(a, b, c, k, na, nb, nc) {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const l = Math.hypot(...n);
    if (l < 1e-9) return;
    n = n.map((x) => x / l);
    for (const [v, m] of [
      [a, na],
      [b, nb],
      [c, nc],
    ]) {
      this.p.push(...v);
      this.n.push(...(m || n));
      this.k.push(k);
      this.w.push(...this.wh);
    }
  }
  quad(a, b, c, d, k, N = []) {
    this.tri(a, b, c, k, N[0], N[1], N[2]);
    this.tri(a, c, d, k, N[0], N[2], N[3]);
  }
  box(x0, x1, y0, y1, z0, z1, k) {
    const v = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0],
      q = (a, b, c, d) => this.quad(v(...a), v(...b), v(...c), v(...d), k);
    q([0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]);
    q([1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]);
    q([1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]);
    q([0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]);
    q([0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]);
    q([0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]);
  }
  grid(R, kind, flip) {
    // rows of points -> smooth surface; kind(row, col) or null for a gap
    const H = R.length,
      Wd = R[0].length,
      acc = {},
      key = (i, j, k) => i + ',' + j + ',' + k,
      F = [];
    for (let i = 0; i < H - 1; i++)
      for (let j = 0; j < Wd - 1; j++) {
        const k = kind(i, j);
        if (k == null) continue;
        let q = [
          [i, j],
          [i, j + 1],
          [i + 1, j + 1],
          [i + 1, j],
        ];
        if (flip) q.reverse();
        const [a, b, c, d] = q.map((t) => R[t[0]][t[1]]),
          e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
          f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]],
          n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        for (const t of q) {
          const m = acc[key(...t, k)] || (acc[key(...t, k)] = [0, 0, 0]);
          for (let z = 0; z < 3; z++) m[z] += n[z];
        }
        F.push([q, k]);
      }
    for (const m of Object.values(acc)) {
      const l = Math.hypot(...m) || 1;
      m[0] /= l;
      m[1] /= l;
      m[2] /= l;
    }
    for (const [q, k] of F)
      this.quad(
        ...q.map((t) => R[t[0]][t[1]]),
        k,
        q.map((t) => acc[key(...t, k)]),
      );
  }
  wheel(x, y, z, r, w, front, side) {
    this.wh = [y, z, front ? 1 : 0, 1];
    const n = 20,
      P = [
        [r * 0.62, -w],
        [r * 0.93, -w],
        [r, -w * 0.7],
        [r, w * 0.7],
        [r * 0.93, w],
        [r * 0.62, w],
      ],
      ring = (a, q) => [x + q[1] * 0.5, y + Math.cos(a) * q[0], z + Math.sin(a) * q[0]];
    const R = [];
    for (let i = 0; i <= n; i++) R.push(P.map((q) => ring((i / n) * 6.2832, q)));
    this.grid(R, () => 2, false);
    const o = x + side * w * 0.5,
      d = x + side * w * 0.28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        b = ((i + 1) / n) * 6.2832,
        c = (t, q, X) => [X, y + Math.cos(t) * q, z + Math.sin(t) * q],
        A = [c(a, r * 0.62, d), c(b, r * 0.62, d), [d, y, z]];
      if (side > 0) this.tri(A[0], A[1], A[2], 2);
      else this.tri(A[1], A[0], A[2], 2);
    }
    for (let s = 0; s < 5; s++)
      for (const e of [-0.16, 0.16]) {
        const a = (s / 5) * 6.2832,
          c = (t, q) => [o - side * 0.02, y + Math.cos(t) * q, z + Math.sin(t) * q],
          A = [c(a + e * 0.3, r * 0.1), c(a + e + 0.055, r * 0.6), c(a + e - 0.055, r * 0.6)];
        side < 0 ? this.tri(A[0], A[1], A[2], 3) : this.tri(A[0], A[2], A[1], 3);
      }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.2832,
        b = ((i + 1) / 12) * 6.2832,
        c = (t, q) => [o, y + Math.cos(t) * q, z + Math.sin(t) * q];
      const Q = [c(a, r * 0.58), c(b, r * 0.58), c(b, r * 0.65), c(a, r * 0.65)],
        K = [[o, y, z], c(a, r * 0.15), c(b, r * 0.15)];
      if (side < 0) {
        this.quad(...Q, 3);
        this.tri(...K, 3);
      } else {
        this.quad(...Q.reverse(), 3);
        this.tri(K[0], K[2], K[1], 3);
      }
    }
    this.wh = [0, 0, 0, 0];
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute(
      'normal',
      new THREE.BufferAttribute(
        Int8Array.from(this.n, (v) => v * 127),
        3,
        true,
      ),
    );
    g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 1));
    g.setAttribute('aW', new THREE.Float32BufferAttribute(this.w, 4));
    return g;
  }
}
// 0 paint 1 glass 2 rubber/black 3 metal 4 headlamp 5 tail lamp 6 interior 7 plate 8 wood 9 hide
export function trolleyGeo() {
  const g = new Geo(),
    L = 8.6,
    W = 2.3,
    h = L / 2;
  g.box(-W / 2, W / 2, 0.45, 1.45, -h, h - 0.5, 0);
  g.box(-W / 2 + 0.1, W / 2 - 0.1, 0.5, 1.2, h - 0.5, h + 0.2, 0);
  g.box(-W / 2 - 0.06, W / 2 + 0.06, 2.85, 3, -h - 0.2, h - 0.2, 0);
  g.box(-W * 0.3, W * 0.3, 3, 3.32, -h + 0.3, h - 0.9, 8);
  g.box(-W * 0.29, W * 0.29, 3.06, 3.24, -h + 0.28, h - 0.88, 1);
  g.box(-W * 0.34, W * 0.34, 3.32, 3.4, -h + 0.2, h - 0.8, 0);
  for (const x of [-1, 1]) {
    for (let i = 0; i <= 8; i++) {
      const z = -h + 0.05 + (i * (L - 0.7)) / 8;
      g.box(x > 0 ? W / 2 - 0.09 : -W / 2, x > 0 ? W / 2 : -W / 2 + 0.09, 1.45, 2.85, z, z + 0.09, 8);
    }
    g.box(x > 0 ? W / 2 : -W / 2 - 0.03, x > 0 ? W / 2 + 0.03 : -W / 2, 1.3, 1.47, -h, h - 0.5, 8);
    g.box(x > 0 ? W / 2 : -W / 2 - 0.02, x > 0 ? W / 2 + 0.02 : -W / 2, 0.7, 0.78, -h, h - 0.5, 3);
    g.box(Math.min(x * 0.85, x * 0.55), Math.max(x * 0.85, x * 0.55), 0.8, 1.02, h + 0.1, h + 0.24, 4);
    g.box(Math.min(x * 1, x * 0.7), Math.max(x * 1, x * 0.7), 0.85, 1.05, -h - 0.04, -h + 0.05, 5);
  }
  for (let i = 0; i < 7; i++) {
    const z = -h + 0.5 + i * 1.02;
    g.box(-W / 2 + 0.15, W / 2 - 0.15, 0.95, 1.03, z, z + 0.42, 8);
    g.box(-W / 2 + 0.15, W / 2 - 0.15, 1.03, 1.5, z, z + 0.05, 8);
  }
  g.quad(
    [-W / 2 + 0.1, 1.45, h - 0.5],
    [W / 2 - 0.1, 1.45, h - 0.5],
    [W / 2 - 0.1, 2.85, h - 0.55],
    [-W / 2 + 0.1, 2.85, h - 0.55],
    1,
  );
  g.box(-W * 0.4, W * 0.4, 2.42, 2.78, h - 0.52, h - 0.44, 7);
  for (const [i, w] of [-2.4, 2.7].entries())
    for (const x of [-1, 1]) g.wheel(x * (W / 2 - 0.16), 0.45, w, 0.45, 0.28, i === 1, x);
  return g.done();
}
export function carriageGeo() {
  const g = new Geo(),
    ell = (x, y, z, a, b, c, k, lean = 0) => {
      const R = [];
      for (let i = 0; i <= 8; i++) {
        const t = (i / 8) * Math.PI,
          q = [];
        for (let j = 0; j <= 10; j++) {
          const f = (j / 10) * 6.2832,
            yy = Math.cos(f) * Math.sin(t) * b;
          q.push([x + Math.sin(f) * Math.sin(t) * a, y + yy + -Math.cos(t) * c * lean, z - Math.cos(t) * c]);
        }
        R.push(q);
      }
      g.grid(R, () => k, true);
    };
  const hz = 2.7;
  ell(0, 1.28, hz, 0.3, 0.33, 0.82, 9);
  ell(0, 1.62, hz + 0.88, 0.14, 0.22, 0.5, 9, 0.95);
  ell(0, 2.02, hz + 1.36, 0.11, 0.13, 0.34, 9, -0.55);
  for (const x of [-0.06, 0.06]) g.box(x - 0.03, x + 0.03, 2.12, 2.3, hz + 1.12, hz + 1.17, 9);
  ell(0, 1.75, hz + 0.72, 0.03, 0.3, 0.42, 2, 0.95);
  ell(0, 1, hz - 0.92, 0.06, 0.42, 0.08, 2);
  for (const [i, z] of [hz - 0.58, hz + 0.55].entries())
    for (const x of [-0.17, 0.17]) {
      g.wh = [1.1, z, 2 + (x > 0 ? 1 : 0) + i * 2, 2];
      g.box(x - 0.07, x + 0.07, 0.55, 1.15, z - 0.09, z + 0.08, 9);
      g.box(x - 0.045, x + 0.045, 0.08, 0.56, z - 0.05, z + 0.045, 9);
      g.box(x - 0.065, x + 0.065, 0, 0.1, z - 0.05, z + 0.09, 2);
      g.wh = [0, 0, 0, 0];
    }
  g.box(-0.75, 0.75, 0.72, 0.84, -1.6, 1.15, 0);
  for (const x of [-1, 1]) {
    g.box(x > 0 ? 0.7 : -0.76, x > 0 ? 0.76 : -0.7, 0.84, 1.26, -1.6, 0.75, 0);
    g.box(x * 0.5 - 0.025, x * 0.5 + 0.025, 1.02, 1.08, 0.7, 3.5, 8);
  }
  for (const z of [-1.5, -0.35]) {
    g.box(-0.68, 0.68, 0.84, 1.1, z, z + 0.45, 6);
    g.box(-0.68, 0.68, 1.1, 1.55, z, z + 0.1, 6);
  }
  g.box(-0.62, 0.62, 1.05, 1.32, 0.55, 0.95, 6);
  for (const x of [-0.7, 0.7]) for (const z of [-1.52, 0.6]) g.box(x - 0.03, x + 0.03, 1.2, 2.35, z - 0.03, z + 0.03, 3);
  g.box(-0.85, 0.85, 2.35, 2.42, -1.75, 0.85, 0);
  g.box(-0.86, 0.86, 2.2, 2.36, -1.77, -1.74, 6);
  for (const [z, r] of [
    [-1, 0.58],
    [0.75, 0.46],
  ])
    for (const x of [-1, 1]) g.wheel(x * 0.86, r, z, r, 0.07, false, x);
  return g.done();
}
export function carMaterial(plain, hi, glass) {
  return patch(
    new THREE.MeshStandardMaterial({
      roughness: 0.3,
      metalness: 0.2,
      side: THREE.DoubleSide,
      userData: { rx: 1, k: (plain ? 'cart' : 'car') + (hi ? 'H' : '') + (glass ? 'G' : ''), dyn: glass ? 0 : 1 },
      ...(glass
        ? {
            transparent: true,
            depthWrite: false,
            fog: false,
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
            blendSrcAlpha: THREE.ZeroFactor,
            blendDstAlpha: THREE.OneFactor,
          }
        : {}),
    }),
    (s) => {
      s.fragmentShader =
        '#define RT_NOSSR\n' +
        (plain ? '' : '#define BODY\n') +
        (hi ? '#define HI\n' : '') +
        (glass ? '#define GLASS\n' : '') +
        s.fragmentShader;
      s.vertexShader = (hi ? '#define HI\nattribute vec4 aD;varying vec4 vD;\n' : '') + s.vertexShader;
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nattribute float aK;attribute vec4 aW;attribute vec4 iC;varying float vDm;uniform highp sampler2D tDent;
    float crush(inout vec3 p,inout vec3 n,float row){float m=0.;vec3 o=vec3(0.),g=vec3(0.);for(int i=0;i<8;i++){vec4 d=texelFetch(tDent,ivec2(i,int(row)),0);if(d.w<.01)continue;vec2 k=vec2(sin(d.z),cos(d.z));vec3 q=p-vec3(d.x,.6,d.y);float r=.4+.8*d.w,w=exp(-(dot(q.xz,q.xz)+q.y*q.y*.75)/(r*r)),c=sin(p.y*21.+p.x*13.)*sin(p.z*17.+p.y*9.+p.x*5.);o+=(vec3(k.x,0.,k.y)*(1.+.34*c)+vec3(0.,p.y>.72?.42:-.12,0.))*d.w*w;g+=(q*(2./(r*r))*dot(n,vec3(k.x,0.,k.y))+vec3(c,c*.6,-c)*1.1)*w*d.w;m+=w*d.w;}float l=length(o);if(l>.55)o*=.55/l;p+=o;n=normalize(n+g*.85);return m;}
    varying float vK;varying vec4 vC;varying vec3 vL;varying vec3 vW;varying vec3 vWN;varying vec3 vLN;
    void spin(inout vec3 p,inout vec3 n){if(aW.w<.5)return;if(aW.w>2.5){if(mod(iC.w,2.)<.5)p=vec3(0.,.5,0.);return;}if(aW.w>1.5){float a=sin(iC.x*2.2+(aW.z>3.5?1.6:0.)+mod(aW.z,2.)*3.1416)*.42;float c=cos(a),s=sin(a);vec3 q=p-vec3(0.,aW.x,aW.y);p=vec3(p.x,aW.x+q.y*c-q.z*s,aW.y+q.y*s+q.z*c);return;}float a=iC.x,c=cos(a),s=sin(a);vec3 q=p-vec3(0.,aW.x,aW.y);q=vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c);n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);if(aW.z>.5){float b=iC.y,d=cos(b),e=sin(b),x0=sign(q.x)*.8;q.x-=x0;q=vec3(q.x*d+q.z*e,q.y,-q.x*e+q.z*d);q.x+=x0;n=vec3(n.x*d+n.z*e,n.y,-n.x*e+n.z*d);}p=q+vec3(0.,aW.x,aW.y);}`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          'vec3 objectNormal=normal;vec3 spP=position;spin(spP,objectNormal);vDm=0.;float dRo=floor(iC.w*.5+.01);if(dRo>.5&&aW.w<.5)vDm=crush(spP,objectNormal,dRo);',
        )
        .replace(
          '#include <begin_vertex>',
          'vec3 transformed=spP;vK=aK;vC=vec4(iC.xyz,mod(iC.w,2.));vL=position;vW=(instanceMatrix*vec4(transformed,1.)).xyz;vWN=mat3(instanceMatrix)*objectNormal;vLN=normal;' +
            (hi ? 'vD=aD;' : ''),
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${NOISE}\nvarying float vK;varying float vDm;varying vec4 vC;varying vec3 vL;varying vec3 vW;varying vec3 vWN;varying vec3 vLN;
#ifdef HI
varying vec4 vD;
#endif
uniform float uNight,uWet,uXray,uTime,uRainA;float gFl;float gBump;uniform sampler2D tLamp,tSky;float gR;float gM;vec3 gE;float gS;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
    if(uXray>.5)discard;int k=int(vK+.5);vec3 c=diffuseColor.rgb;gR=.24;gM=.12;gE=vec3(0.);gFl=0.;gBump=0.;float dst=distance(vW,cameraPosition),nr=1.-smoothstep(14.,40.,dst);float ax=abs(vLN.x);
    if(k==0){gR=.055;gM=.28;gFl=1.;
      #ifdef BODY
      float px=length(vec2(dFdx(vL.z),dFdy(vL.z)))+.0012,py=length(vec2(dFdx(vL.y),dFdy(vL.y)))+.0012,qx=length(vec2(dFdx(vL.x),dFdy(vL.x)))+.0012;float side=smoothstep(.55,.8,ax)*step(.34,vL.y),ln=0.;
#ifdef HI
for(int i=0;i<3;i++){float z=(i==0?vD.x-(vL.y-.7)*.1:i==1?vD.y:vD.z+(vL.y-.7)*.16);ln=max(ln,(1.-smoothstep(.0022,.0022+px,abs(z)))*side*step(vD.w,.02+vL.z*0.));}
#else
for(int i=0;i<3;i++){float z=i==0?.93:i==1?-.12:-1.02;z+=(vL.y-.6)*(i==0?-.1:i==2?.28:0.);ln=max(ln,(1.-smoothstep(.0025,.0025+px,abs(vL.z-z)))*side*step(vL.y,1.02));}
#endif
ln=max(ln,(1.-smoothstep(.002,.002+py,abs(vL.y-.36)))*side*step(abs(vL.z),.95+.0*ax));float up=smoothstep(.6,.85,vLN.y);ln=max(ln,(1.-smoothstep(.0025,.0025+qx,abs(abs(vL.x)-.72+.05*vL.z*.3)))*up*step(1.,abs(vL.z))*step(vL.y,1.2));c=mix(c,vec3(.006),ln*.92);gR=mix(gR,.7,ln);gFl*=1.-ln;
      
#ifndef HI
for(int i=0;i<2;i++){vec2 q=vec2(vL.z-(i==0?.02:-.92),vL.y-.8);vec2 e=abs(q)-vec2(.085,.012);float hd=(1.-smoothstep(-.004,.006,max(e.x,e.y)))*side;c=mix(c,c*1.15+.02,hd);gBump+=hd*.012;c*=1.-.35*(1.-smoothstep(.0,.02,abs(q.y+.02)))*step(abs(q.x),.09)*side*(1.-hd);}
      gBump+=.012*(1.-smoothstep(-.03,.03,vL.y-.68-.03*vL.z*.3))*side*nr;
      
#endif
#endif
      float dt=(1.-smoothstep(.16,.5,vL.y))*(.35+.65*vn(vL.zy*vec2(6.,14.)));c=mix(c,vec3(.12,.1,.075),dt*.5*(1.-uWet));gR=mix(gR,.55,dt*(1.-uWet));}
    else if(k==1){c=vec3(.004,.006,.006);gR=.02;gM=.0;gE=gi(vW,normalize(vW-cameraPosition))*vec3(.05,.06,.058);}else if(k==2){c=vec3(.014,.014,.015);gR=.75;gM=0.;float rr=length(vL.yz);gBump=sin(vL.z*160.)*.0004*nr;}else if(k==3){c=vec3(.66,.67,.69);gR=.16;gM=1.;}
    else if(k==4){vec2 q=vec2(abs(vL.x),vL.y)*vec2(26.,44.);vec2 f=fract(q)-.5;float ls=(1.-smoothstep(.3,.42,length(f)));c=mix(vec3(.09,.1,.11),vec3(.7,.74,.78),ls);gR=.05;gM=.6;float dr=smoothstep(.0,.012,fract(vL.y*9.)-.5);gE=vec3(1.,.96,.88)*vC.w*((ls*.8+.2)*(9.*uNight+.25)+dr*.5);}
    else if(k==5){float b=smoothstep(.3,.5,fract(vL.y*22.))*smoothstep(1.,.8,fract(vL.y*22.));c=vec3(.2,.008,.01);gR=.06;gE=vec3(1.,.016,.008)*(vC.w*uNight*(.25+1.2*b)+vC.z*(1.2+3.6*b));}else if(k==6){c=vec3(.3,.165,.085)*(.85+.25*vn(vL.xz*40.));gR=.62;gM=0.;gBump=.002*step(.94,fract(vL.x*7.));}else if(k==7){c=mix(vec3(.72,.72,.68),vec3(.08,.14,.3),step(.45,vn(vL.xy*vec2(46.,20.)))*step(abs(fract(vL.y*9.)-.5),.24));gR=.45;gM=0.;}else if(k==8){c=vec3(.2,.1,.045)*(.75+.5*vn(vL.zy*vec2(3.,40.)));gR=.28;gM=0.;}else if(k==9){c=vec3(.13,.07,.04)*(.8+.4*vn(vL.yz*6.));gR=.5;gM=0.;}
    if((k<2)&&uWet>.05&&nr>.01){vec2 w=ax>.5?vL.zy:vL.xz;w=w*34.;w.y+=ax>.5?uTime*uRainA*.7*step(.8,vn(vec2(floor(w.x),2.))):0.;vec2 i=floor(w);vec2 f=fract(w)-.5-(vec2(h21(i),h21(i+4.))-.5)*.5;float d=1.-smoothstep(.1,.32*h21(i+9.)+.05,length(f));gBump+=d*.0035*uWet*nr;}
    
    #ifdef HI
    if(k==4){vec2 u=vD.xy;gR=.03;gM=0.;vec2 q=vec2(u.x*3.4,u.y);float p0=length((q-vec2(1.05,.46))*vec2(1.,.92)),p1=length((q-vec2(2.05,.5))*vec2(1.,.92));float pr=min(p0,p1);float rb=.5+.5*sin(u.x*170.);c=mix(vec3(.05,.052,.056)*(.7+.6*rb),vec3(.5,.52,.55),(1.-smoothstep(.36,.4,pr))*smoothstep(.28,.33,pr));c=mix(c,vec3(.03,.035,.045),(1.-smoothstep(.27,.3,pr)));float dr=smoothstep(.8,.84,u.y)*(1.-smoothstep(.95,.98,u.y))*smoothstep(.02,.05,u.x)+smoothstep(.93,.945,u.x)*(1.-smoothstep(.98,.99,u.x))*smoothstep(.25,.35,u.y);c=mix(c,vec3(.75,.78,.8),min(dr,1.)*.8);gE=vec3(1.,.97,.92)*vC.w*((1.-smoothstep(.05,.27,pr))*26.*uNight+min(dr,1.)*(2.2+5.*uNight));gBump=0.;}
    else if(k==5){vec2 u=vD.xy;gR=.035;gM=0.;float fr=min(min(u.x,1.-u.x)*3.2,min(u.y,1.-u.y));float ring=smoothstep(.1,.15,fr)*(1.-smoothstep(.24,.3,fr)),cell=smoothstep(.1,.25,abs(fract(u.x*16.)-.5))*smoothstep(.05,.2,abs(fract(u.y*4.)-.5));float rv=step(u.x,.26)*step(.3,fr);c=mix(vec3(.085,.003,.004)*(.5+cell),vec3(.42,.42,.43)*(.6+.5*cell),rv*.8);gE=vec3(1.,.02,.01)*(vC.w*uNight*(ring*2.6+.12)+vC.z*(ring*3.+cell*4.2*(1.-rv)));}
    else if(k==7){vec2 u=vD.xy;c=mix(vec3(.74,.75,.72),vec3(.78,.42,.2),smoothstep(.86,.9,u.y)+(1.-smoothstep(.08,.12,u.y)));vec2 g=vec2((u.x-.09)/.82*7.,(u.y-.24)/.5);vec2 id=floor(g);if(g.x>0.&&g.x<7.&&g.y>0.&&g.y<1.&&id.x!=3.){vec2 f=vec2(fract(g.x)*1.35-.17,g.y);float sd=h21(vec2(id.x*3.1+floor(diffuseColor.r*31.),floor(diffuseColor.b*47.)+1.));if(f.x>0.&&f.x<1.){const int FN[16]=int[16](31599,11415,29671,29647,23497,31183,31215,29330,31727,31695,11245,31015,31207,23533,31716,29842);int gi_=id.x<3.?10+int(sd*5.99):int(sd*9.99);vec2 b=floor(vec2(f.x*3.,(1.-f.y)*5.));int bit=14-int(b.y*3.+b.x);float on=float((FN[gi_]>>bit)&1);c=mix(c,vec3(.03,.06,.16),on);}}gR=.4;gM=0.;}
    else if(k==15){vec2 u=vD.xy*vec2(46.,9.);u.x+=.5*mod(floor(u.y),2.);vec2 f=abs(fract(u)-.5);float hx=max(f.x*.9+f.y*.5,f.y);float w=fwidth(vD.x*46.);float ed=mix(smoothstep(.36,.43,hx),.35,smoothstep(.5,1.4,w));c=mix(vec3(.004),vec3(.05),ed);gR=mix(.9,.25,ed);gM=.3*ed;}
    else if(k==13){float a=length(vL.yz-floor(vL.yz));c=vec3(.42,.41,.4)*(.8+.2*sin(length(fract(vL.yz*1.)-.5)*260.));gR=.32;gM=.9;}
    else if(k==14){c=vec3(.01);gR=.08;gE=vC.w*mix(vec3(.02,.09,.16),vec3(.5,.75,.9),step(.6,vn(vL.xy*vec2(60.,40.))))*(.12+.5*uNight);}
    else if(k==10){c=vec3(.5,.29,.19);gR=.5;gM=0.;}else if(k==11){c=mix(vec3(.75,.73,.68),vec3(.13,.2,.3),step(.5,h21(floor(diffuseColor.rg*37.)+floor(vL.xz*vec2(1.2,.98)+vec2(.5,.2)))));c*=.75+.4*h21(floor(vL.zx*.9)+3.);gR=.9;gM=0.;}else if(k==12){c=vec3(.035,.028,.025);gR=.8;gM=0.;}
    else if(k==6){float h=h21(floor(diffuseColor.rb*41.));c=(h<.35?vec3(.34,.19,.095):h<.7?vec3(.035,.034,.034):vec3(.36,.33,.28))*(.82+.3*vn(vL.xz*60.));gR=.58;gM=0.;gBump=.0016*vn(vL.xy*90.)-.004*(1.-smoothstep(.0,.03,abs(fract(vL.x*9.)-.5)))*step(.3,abs(vLN.y));}
    #ifdef GLASS
    c=vec3(.004,.006,.006);gR=.015;gM=0.;gE=vec3(0.);gFl=0.;
    #endif
    #endif
    if(k==0||k==2){float dy=(1.-smoothstep(.18,.62,vL.y))*(.35+.65*vn(vec2(vL.z*3.1,vL.y*9.)+vC.x*0.))+.16*smoothstep(.55,.9,vn(vL.zx*2.3+7.))*smoothstep(.3,.9,vLN.y);dy*=.55*(1.-.8*uWet);c=mix(c,vec3(.2,.175,.14),dy*.55);gR=mix(gR,.75,dy*.8);gFl*=1.-dy;}
    if(vDm>.02){float sf=vn(vL.zy*vec2(31.,23.)+vL.x*17.)*.6+vn(vL.zy*vec2(9.,70.))*.4,sc=smoothstep(.1,.3,vDm*(.35+sf));if(k==0){c=mix(c,mix(vec3(.2,.19,.18),vec3(.035),step(.62,sf)),sc*.8);gR=mix(gR,.62,sc);gFl*=1.-sc;}else if(k==4||k==5){gE*=1.-smoothstep(.09,.14,vDm);c*=1.-.6*sc;}else if(k==1){float ck=(1.-smoothstep(.02,.09,abs(fract(vn(vL.xy*9.+vL.z*7.)*4.)-.5)));c=mix(c,vec3(.5),ck*smoothstep(.05,.2,vDm)*.7);gR=mix(gR,.5,ck);}}
    gR=mix(gR,gR*.55,uWet);diffuseColor.rgb=c;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP)
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\n{vec3 Hv=normalize(directionalLights[0].direction+normalize(vViewPosition));float nh=max(dot(normal,Hv),0.),n0=distance(vW,cameraPosition);float sp=h21(floor(vL.xz*420.)+floor(vL.y*420.));reflectedLight.directSpecular+=diffuseColor.rgb*directLight.color*pow(nh,14.)*(.42+.9*step(.9,sp)*(1.-smoothstep(1.2,3.5,n0)))*gFl*.6;}\n#endif`,
        )
        .replace(
          '#include <opaque_fragment>',
          glass
            ? 'float fz=pow(1.-abs(dot(normal,normalize(vViewPosition))),5.);gl_FragColor=vec4(reflectedLight.directSpecular+reflectedLight.indirectSpecular*1.25+gi(vW,rd0())*.02,mix(.6,.98,fz));'
            : '#include <opaque_fragment>',
        )
        .replace('void main() {', 'vec3 rd0(){return normalize(vW-cameraPosition);}\nvoid main() {')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(.45,1.,smoothstep(.1,.6,vL.y));');
    },
  );
}
const depthOf = (m, body) =>
  patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), body);
export function fleet(geo, n, mat, gl) {
  const g = geo.clone(),
    C = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  C.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iC', C);
  const o = new THREE.InstancedMesh(g, mat, n);
  o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(0.5), 3);
  o.castShadow = o.receiveShadow = true;
  o.frustumCulled = false;
  o.userData.C = C;
  if (gl) {
    const q = gl.geo.clone();
    q.setAttribute('iC', C);
    const p = new THREE.InstancedMesh(q, gl.mat, n);
    p.instanceMatrix = o.instanceMatrix;
    p.instanceColor = o.instanceColor;
    p.frustumCulled = false;
    p.receiveShadow = true;
    p.renderOrder = 4;
    o.userData.glass = p;
    o.add(p);
  }
  return o;
}

// ---------- people: one body whose joints bend in the vertex shader
function bodyGeo() {
  const P = [],
    N = [],
    B = [],
    K = [],
    n = 12;
  const loft = (R, k, bone, low = () => 0, kf) => {
    const pt = (r, a) => [r[0] + Math.cos(a) * r[3], r[1], r[2] + Math.sin(a) * r[4]];
    for (let i = 0; i < R.length - 1; i++)
      for (let j = 0; j < n; j++) {
        const a = (j / n) * 6.2832,
          b = ((j + 1) / n) * 6.2832,
          A = R[i],
          C = R[i + 1],
          q = [
            [A, a],
            [A, b],
            [C, b],
            [C, a],
          ];
        for (const t of [0, 2, 1, 0, 3, 2]) {
          const [r, f] = q[t],
            p = pt(r, f),
            sl = ((A[3] - C[3]) / Math.max(0.01, Math.abs(C[1] - A[1]))) * Math.sign(C[1] - A[1]),
            m = [Math.cos(f) * r[4], sl * 0.5 * r[4], Math.sin(f) * r[3]],
            l = Math.hypot(...m) || 1;
          P.push(...p);
          N.push(...(l < 1e-4 ? [0, 1, 0] : m.map((x) => x / l)));
          B.push(bone, low(p[1]));
          K.push(kf ? kf(p) : k);
        }
      }
  };
  loft(
    [
      [0, 0.86, 0, 0.1, 0.09],
      [0, 0.9, 0, 0.165, 0.118],
      [0, 0.97, 0, 0.16, 0.115],
    ],
    2,
    0,
  );
  loft(
    [
      [0, 0.96, 0, 0.163, 0.118],
      [0, 1.08, 0.005, 0.142, 0.104],
      [0, 1.22, 0.01, 0.163, 0.116],
      [0, 1.35, 0.012, 0.184, 0.122],
      [0, 1.42, 0.004, 0.168, 0.106],
      [0, 1.46, 0, 0.118, 0.086],
      [0, 1.482, 0, 0.08, 0.07],
      [0, 1.5, 0, 0.062, 0.06],
    ],
    1,
    0,
  );
  loft(
    [
      [0, 1.47, 0, 0.056, 0.058],
      [0, 1.55, 0.008, 0.052, 0.058],
      [0, 1.58, 0.02, 0.055, 0.07],
      [0, 1.63, 0.018, 0.073, 0.09],
      [0, 1.7, 0.012, 0.08, 0.1],
      [0, 1.76, 0.006, 0.078, 0.097],
      [0, 1.81, 0, 0.058, 0.074],
      [0, 1.835, 0, 0.001, 0.001],
    ],
    0,
    5,
  );
  loft(
    [
      [0, 1.655, 0.112, 0.001, 0.001],
      [0, 1.66, 0.116, 0.013, 0.014],
      [0, 1.69, 0.108, 0.009, 0.01],
      [0, 1.705, 0.104, 0.001, 0.001],
    ],
    0,
    5,
  );
  for (const x of [-0.031, 0.031])
    loft(
      [
        [x, 1.697, 0.101, 0.001, 0.001],
        [x, 1.703, 0.1025, 0.013, 0.008],
        [x, 1.71, 0.1, 0.001, 0.001],
      ],
      7,
      5,
    );
  for (const x of [-0.082, 0.082])
    loft(
      [
        [x, 1.66, 0, 0.001, 0.001],
        [x, 1.68, 0, 0.01, 0.018],
        [x, 1.71, 0, 0.012, 0.022],
        [x, 1.72, 0, 0.001, 0.001],
      ],
      0,
      5,
    );
  loft(
    [
      [0, 1.6, -0.045, 0.062, 0.055],
      [0, 1.66, -0.028, 0.084, 0.082],
      [0, 1.72, -0.012, 0.089, 0.1],
      [0, 1.755, -0.004, 0.088, 0.108],
      [0, 1.815, -0.002, 0.07, 0.088],
      [0, 1.855, -0.004, 0.001, 0.001],
    ],
    4,
    5,
  );
  loft(
    [
      [0, 1.36, -0.1, 0.085, 0.02],
      [0, 1.45, -0.095, 0.1, 0.035],
      [0, 1.58, -0.06, 0.096, 0.06],
      [0, 1.7, -0.03, 0.094, 0.085],
      [0, 1.72, -0.03, 0.001, 0.001],
    ],
    14,
    5,
  );
  loft(
    [
      [0, 1.745, 0, 0.2, 0.215],
      [0, 1.755, 0, 0.2, 0.215],
      [0, 1.765, 0, 0.1, 0.115],
      [0, 1.87, 0, 0.08, 0.092],
      [0, 1.885, 0, 0.001, 0.001],
    ],
    15,
    5,
  );
  for (const s of [-1, 1]) {
    const el = (y) => 1 - sm(1.06, 1.16, y),
      kn = (y) => 1 - sm(0.42, 0.56, y);
    loft(
      [
        [s * 0.12, 1.468, 0, 0.02, 0.045],
        [s * 0.165, 1.452, 0, 0.045, 0.066],
        [s * 0.192, 1.415, 0, 0.058, 0.068],
        [s * 0.211, 1.3, 0, 0.056, 0.062],
        [s * 0.216, 1.19, 0, 0.057, 0.063],
        [s * 0.2161, 1.189, 0, 0.043, 0.047],
        [s * 0.219, 1.12, 0, 0.041, 0.045],
        [s * 0.224, 0.98, 0.004, 0.037, 0.04],
        [s * 0.228, 0.87, 0.008, 0.026, 0.03],
      ],
      5,
      s < 0 ? 1 : 2,
      el,
      (p) => (p[1] > 1.1895 ? 1 : 5),
    );
    loft(
      [
        [s * 0.228, 0.875, 0.008, 0.025, 0.03],
        [s * 0.229, 0.82, 0.014, 0.02, 0.04],
        [s * 0.226, 0.77, 0.02, 0.016, 0.036],
        [s * 0.224, 0.72, 0.02, 0.001, 0.001],
      ],
      0,
      s < 0 ? 1 : 2,
      el,
    );
    loft(
      [
        [s * 0.085, 0.93, 0, 0.06, 0.08],
        [s * 0.088, 0.86, 0, 0.086, 0.098],
        [s * 0.092, 0.7, 0, 0.076, 0.086],
        [s * 0.0935, 0.56, 0.004, 0.062, 0.07],
        [s * 0.0935, 0.545, 0.004, 0.062, 0.07],
        [s * 0.094, 0.52, 0.006, 0.056, 0.063],
        [s * 0.095, 0.4, -0.006, 0.054, 0.062],
        [s * 0.096, 0.22, -0.004, 0.043, 0.048],
        [s * 0.096, 0.1, 0, 0.036, 0.04],
      ],
      6,
      s < 0 ? 3 : 4,
      kn,
      (p) => (p[1] > 0.553 ? 2 : 6),
    );
    loft(
      [
        [s * 0.097, 0.0, 0.045, 0.001, 0.001],
        [s * 0.097, 0.004, 0.045, 0.045, 0.13],
        [s * 0.097, 0.05, 0.04, 0.048, 0.128],
        [s * 0.097, 0.085, 0.01, 0.042, 0.075],
        [s * 0.097, 0.125, -0.004, 0.036, 0.044],
      ],
      3,
      s < 0 ? 3 : 4,
      kn,
    );
  }
  loft(
    [
      [0, 0.985, 0, 0.162, 0.12],
      [0, 0.88, 0, 0.195, 0.16],
      [0, 0.7, 0, 0.225, 0.2],
      [0, 0.5, 0, 0.25, 0.235],
    ],
    12,
    6,
  );
  for (let i = 0; i < K.length; i++) if (B[i * 2] === 5 && P[i * 3 + 1] > 1.5) P[i * 3 + 1] -= 0.055;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 2));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(K, 1));
  return g;
}
// Every body moves on recorded human motion (Carnegie Mellon's library, baked to one small texture):
// 13 joint rotations and a hip position per row. iAn = row A, row B, blend, size.
const BONES = `attribute vec2 aB;attribute float aP;attribute vec4 iPos;attribute vec4 iAn;attribute vec4 iFl;uniform float uTime,uMoH;uniform highp sampler2D tMo;
vec4 mq(float j){float x=(j+.5)/14.;vec4 a=texture2D(tMo,vec2(x,(iAn.x+.5)/uMoH)),b=texture2D(tMo,vec2(x,(iAn.y+.5)/uMoH));if(j<12.5&&dot(a,b)<0.)b=-b;a=mix(a,b,iAn.z);return j<12.5?normalize(a):a*2.;}
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
const vec3 P0=vec3(0.,.93,0.),PS=vec3(0.,1.1,0.),PN=vec3(0.,1.455,0.);
void leg(float g,vec3 H,vec4 q0,vec3 v,float lw,inout vec3 p,inout vec3 n){vec3 m=vec3(g,1.,1.),hj=vec3(.09,.93,0.)*m,kn=vec3(.0945,.5,.004)*m,an=vec3(.0965,.085,0.)*m;float j=g>0.?9.:7.;vec4 t=mq(j);vec3 J=H+qr(q0,hj-P0);p=J+qr(t,v-hj);vec3 N=n;n=qr(t,N);if(lw>0.){vec4 s=mq(j+1.);vec3 K=J+qr(t,kn-hj);p=mix(p,K+qr(s,v-kn),lw);n=mix(n,qr(s,N),lw);float f=(1.-smoothstep(.05,.15,v.y));if(f>0.){vec4 o=mq(g>0.?12.:11.);p=mix(p,K+qr(s,an-kn)+qr(o,v-an),f);n=mix(n,qr(o,N),f);}}}
void pose(inout vec3 p,inout vec3 n){
 if(aP>13.5&&aP<14.5&&iFl.y<.5||aP>14.5&&iFl.z<.5||aP>11.5&&aP<12.5&&iFl.x<.5){p=vec3(0.,-90.,0.);return;}
 vec3 v=p,N=n,H=mq(13.).xyz;vec4 q0=mq(0.);vec3 hp=H+qr(q0,v-P0),hn=qr(q0,N);
 if(aB.x>2.5&&aB.x<4.5){leg(aB.x>3.5?1.:-1.,H,q0,v,aB.y,p,n);float w=smoothstep(.85,.97,v.y);p=mix(p,hp,w);n=mix(n,hn,w);}
 else if(aB.x>5.5){float d=smoothstep(1.,.6,v.y);vec3 a=v,b=v,m=N,l=N;leg(-1.,H,q0,v,0.,a,m);leg(1.,H,q0,v,0.,b,l);float x=smoothstep(-.13,.13,v.x);p=mix(hp,mix(a,b,x),d);n=mix(hn,mix(m,l,x),d);}
 else{vec4 q1=mq(1.);vec3 S=H+qr(q0,PS-P0);vec3 cp=S+qr(q1,v-PS),cn=qr(q1,N);
  if(aB.x<.5){float w=smoothstep(.97,1.26,v.y);p=mix(hp,cp,w);n=mix(hn,cn,w);}
  else if(aB.x>4.5){vec4 q=mq(2.);float w=smoothstep(1.43,1.54,v.y);vec3 a=S+qr(q1,PN-PS)+qr(q,v-PN);p=mix(cp,a,w);n=mix(cn,qr(q,N),w);}
  else{float g=aB.x>1.5?1.:-1.,j=g>0.?5.:3.;vec3 m=vec3(g,1.,1.),sh=vec3(.176,1.41,0.)*m,el=vec3(.2135,1.12,0.)*m;vec4 u=mq(j);vec3 A=S+qr(q1,sh-PS);p=A+qr(u,v-sh);n=qr(u,N);if(aB.y>0.){vec4 f=mq(j+1.);p=mix(p,A+qr(u,el-sh)+qr(f,v-el),aB.y);n=mix(n,qr(f,N),aB.y);}float w=smoothstep(1.35,1.47,v.y);p=mix(p,cp,w);n=mix(n,cn,w);}}
 p*=iAn.w;float c=cos(iPos.w),s=sin(iPos.w);p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);p+=iPos.xyz;}`;
let MO = null,
  RAW = null;
export function motion(j) {
  const b = Uint8Array.from(atob(j.d), (c) => c.charCodeAt(0)),
    a = new Int16Array(b.buffer),
    h = j.h,
    f = new Uint16Array(a.length),
    H = THREE.DataUtils.toHalfFloat;
  RAW = a;
  for (let i = 0; i < a.length; i++) f[i] = H(a[i] / 32767);
  const t = new THREE.DataTexture(f, 14, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  U.tMo.value = t;
  U.uMoH.value = h;
  MO = j.c;
}
// where a hand, elbow, chin or mouth is right now, worked out the same way the shader does it
const qv = (q, v) => {
    const [x, y, z, w] = q,
      a = y * v[2] - z * v[1] + w * v[0],
      b = z * v[0] - x * v[2] + w * v[1],
      c = x * v[1] - y * v[0] + w * v[2];
    return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)];
  },
  jq = (r, j) => {
    const i = Math.floor(r),
      f = r - i,
      a = i * 56 + j * 4,
      b = Math.min(a + 56, RAW.length - 56 + j * 4),
      o = [0, 0, 0, 0];
    let d = 0;
    for (let k = 0; k < 4; k++) d += RAW[a + k] * RAW[b + k];
    const s = j < 13 && d < 0 ? -1 : 1;
    for (let k = 0; k < 4; k++) o[k] = (RAW[a + k] * (1 - f) + RAW[b + k] * f * s) / 32767;
    if (j < 13) {
      const l = Math.hypot(...o) || 1;
      for (let k = 0; k < 4; k++) o[k] /= l;
    } else for (let k = 0; k < 4; k++) o[k] *= 2;
    return o;
  },
  sb = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  ad = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export function limb(row, k) {
  const H = jq(row, 13),
    q0 = jq(row, 0),
    q1 = jq(row, 1),
    S = ad(H, qv(q0, [0, 0.17, 0])),
    PS = [0, 1.1, 0];
  if (k === 2) return ad(S, qv(q1, sb([0.07, 1.47, 0.1], PS)));
  if (k === 3) {
    const q = jq(row, 2),
      N = [0, 1.455, 0];
    return ad(ad(S, qv(q1, sb(N, PS))), qv(q, sb([0, 1.585, 0.12], N)));
  }
  const l = k === 1 || k === 5,
    g = l ? 1 : -1,
    j = l ? 5 : 3,
    sh = [0.176 * g, 1.41, 0],
    el = [0.2135 * g, 1.12, 0],
    A = ad(S, qv(q1, sb(sh, PS))),
    E = ad(A, qv(jq(row, j), sb(el, sh)));
  return k > 3 ? E : ad(E, qv(jq(row, j + 1), sb([0.2245 * g, 0.8, 0.025], el)));
}
export const CL = (n) => {
  const i = Object.keys(MO).indexOf(n);
  return i < 0 ? 0 : 10 + i;
};
const WALKS = [
    'walk1',
    'walk2',
    'walk3',
    'walk4',
    'walk1',
    'walk3',
    'lavish',
    'slow',
    'quick',
    'cool',
    'sway',
    'old',
    'shy',
    'happy',
    'walk2',
    'walk4',
  ],
  IDLES = ['idle1', 'idle2', 'idle3'],
  SITS = ['sit1', 'sit2', 'sit3'];
export function crowd(n, NH = 14) {
  const g = bodyGeo(),
    gh = bodyHi(),
    A = {},
    B = {},
    KS = [
      ['iPos', 4],
      ['iAn', 4],
      ['iFl', 4],
      ['iSk', 3],
      ['iTo', 3],
      ['iBo', 3],
      ['iHa', 3],
    ];
  for (const [k, s] of KS) {
    A[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s);
    A[k].setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(k, A[k]);
    B[k] = new THREE.InstancedBufferAttribute(new Float32Array(NH * s), s);
    B[k].setUsage(THREE.DynamicDrawUsage);
    gh.setAttribute(k, B[k]);
  }
  g.instanceCount = n;
  gh.instanceCount = 0;
  const HB = BONES.replace('uniform float uTime,uMoH;', 'attribute float aS;attribute vec3 aT;uniform float uTime,uWind,uMoH;'),
    V = 'vec3 objectNormal=normal;vec3 pp=position;pose(pp,objectNormal);',
    VH =
      'vec3 objectNormal=normal;vec3 pp=position;if(aP>3.5&&aP<4.5&&iFl.y>.2&&iFl.y<.5){vec3 c=vec3(0.,1.655,-.008);pp=c+(pp-c)*(1.24+.07*sin(position.x*90.)*sin(position.y*80.+position.z*70.));}pp+=vec3(sin(uTime*1.7+position.x*30.),0.,cos(uTime*1.3+position.y*20.))*aS*(.006+.012*uWind)-vec3(0.,0.,.05)*aS*.7;pose(pp,objectNormal);',
    COL = `float k=aP;vSk=0.;vC=iSk;if(k<.5){vSk=1.;}else if(k<1.5)vC=iTo;else if(k<2.5)vC=iFl.x>.5?iTo*.9:iBo;else if(k<3.5)vC=vec3(.05,.045,.04)+iHa*.4;else if(k<4.5)vC=iHa;else if(k<5.5){if(iFl.w>1.5)vC=iTo;else vSk=1.;}else if(k<6.5){if(mod(iFl.w,2.)>.5||iFl.x>.5)vSk=1.;else vC=iBo;}else if(k<7.5)vC=vec3(.02);else if(k<12.5)vC=iTo;else if(k<14.5)vC=iHa;else vC=iFl.z>1.5?iTo*.85+.02:vec3(.66,.52,.3);`;
  const mat = (hi) =>
    patch(
      new THREE.MeshStandardMaterial({
        roughness: 0.8,
        side: hi ? THREE.DoubleSide : THREE.FrontSide,
        userData: { dyn: 1, k: hi ? 'hi' : 'lo' },
      }),
      (s) => {
        s.vertexShader = s.vertexShader
          .replace(
            '#include <common>',
            `#include <common>\n${hi ? HB : BONES}\nattribute vec3 iSk,iTo,iBo,iHa;varying vec3 vC;varying vec3 vW;varying float vSk;varying vec3 vO;varying float vP;varying vec3 vT;varying vec3 vHa;varying float vR;`,
          )
          .replace('#include <beginnormal_vertex>', hi ? VH : V)
          .replace(
            '#include <begin_vertex>',
            `vec3 transformed=pp;vW=pp;vO=position;vP=aP;vHa=iHa;vR=fract(iSk.x*37.+iTo.y*91.+iBo.z*53.);${hi ? 'vT=aT;if(aP>3.5&&aP<4.5||aP>13.5&&aP<14.5){float c=cos(iPos.w),s=sin(iPos.w);vT=vec3(aT.x*c+aT.z*s,aT.y,-aT.x*s+aT.z*c);}' : 'vT=vec3(0.);'}${COL}`,
          );
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>\n${NOISE}\nvarying vec3 vC;varying vec3 vW;varying float vSk;varying vec3 vO;varying float vP;varying vec3 vT;varying vec3 vHa;varying float vR;uniform float uXray,uWet;float gR;float gBump;float gThin;`,
          )
          .replace(
            '#include <color_fragment>',
            `if(uXray>.5)discard;vec3 c=vC;gR=.82;gBump=0.;gThin=0.;int P=int(vP+.5);float fw=smoothstep(.002,.012,length(fwidth(vO)));
      if(vSk>.5){gR=.52;gThin=.35;c*=.95+.1*fb(vO.xy*60.);${
        hi
          ? `int rg=int(vT.z+.5);if(rg==1){vec2 q=vT.xy;float a=abs(q.x);float fr=smoothstep(.02,.05,vO.z);
        float lip=smoothstep(1.,.72,length(vec2(q.x/(.0245-.006*step(q.y,-.0535)),(q.y+.0535)/(q.y>-.0535?.0088:.0108))))*fr;c=mix(c,c*vec3(.86,.5,.5)+vec3(.03,0.,.004),lip*.75);gR=mix(gR,.36,lip);c*=1.-.6*(1.-smoothstep(.0003,.0014,abs(q.y+.0535+.02*q.x*q.x*40.)))*step(a,.022)*fr;
        float bx=clamp((a-.013)/.034,0.,1.);float by=.0262+.006*sin(bx*2.4)-.004*bx*bx;float br=smoothstep(.0045*(1.15-bx*.7),.001,abs(q.y-by))*smoothstep(-.1,.08,(a-.013)/.034)*(1.-smoothstep(.9,1.12,(a-.013)/.034))*fr;c=mix(c,vHa*.55,br*(.45+.4*vn(q*vec2(900.,260.))));
        c=mix(c,c*vec3(1.1,.84,.8),.32*exp(-pow(length((vec2(a,q.y)-vec2(.043,-.014))/vec2(.016,.013)),2.))*fr);c*=1.-.16*exp(-pow(length((vec2(a,q.y)-vec2(.03,-.004))/vec2(.012,.004)),2.))*fr;c*=1.-.5*(1.-smoothstep(.0018,.0042,length(vec2(a-.0072,(q.y+.0315)*1.3))))*fr;gR=mix(gR,.4,exp(-pow(length((vec2(a,q.y)-vec2(0.,.045))/vec2(.03,.02)),2.))*fr);
        float az=atan(a,vO.z-.004),hl=az<.9?.063:az<1.35?mix(.063,.014,smoothstep(.9,1.25,az)):az<1.75?.02-.05*smoothstep(1.6,1.75,az):-.045;float sc=smoothstep(-.004,.006,q.y-hl);c=mix(c,vHa*.4,sc);gR=mix(gR,.8,sc);gThin*=1.-sc;if(vR>.62&&vR<.8&&sc<.5)c=mix(c,vHa*.6,(1.-smoothstep(-.05,-.03,q.y))*smoothstep(.0,.02,.075-abs(q.x)*.0)*(.25+.35*vn(q*900.))*(1.-lip));}
        else if(rg==2){gThin=1.;c*=vec3(1.05,.9,.87);}else if(rg==3){c*=mix(vec3(.93,.84,.82),vec3(.16,.12,.11),(1.-smoothstep(.2,1.2,vT.x)));}else if(rg==5){c*=vec3(1.04,.94,.92);float nl=smoothstep(.8,.86,vT.x);c=mix(c,c*1.12+.03,nl);}`
          : ''
      }}
      else if(P==1||P==5||P==12){float y=vO.y,x=vO.x+vO.z*.7;float el=exp(-pow((y-1.13)*11.,2.))*step(1.5,vP)+exp(-pow((y-.98)*7.,2.))*.9+.28;float f=vn(vec2(x*9.+y*7.+vR*30.,y*(P==12?5.:15.)-abs(x)*14.))*.65+vn(vec2(x*21.-y*9.,y*27.+x*12.))*.35;f=smoothstep(.15,.85,f);gBump=f*.0052*el*(1.-fw);c*=.88+.16*f;c*=.94+.08*vn(vO.xy*vec2(700.,900.))*(1.-fw)+.05;c*=1.-.3*(1.-smoothstep(.0008,.0025,abs(y-(P==1?.945:1.2))))*step(vR,.7);if(P==1&&vR>.8)c=mix(c,vec3(.82,.8,.74),step(.5,fract(y*21.))*step(y,1.4));gR=.88;}
      else if(P==2||P==6){float y=vO.y,x=vO.x*1.3+vO.z;float el=exp(-pow((y-.52)*9.,2.))+exp(-pow((y-.88)*9.,2.))*.7+exp(-pow((y-.11)*13.,2.))*.9+.2;float f=vn(vec2(x*10.+vR*9.,y*17.+x*9.))*.65+vn(vec2(x*24.,y*31.-x*14.))*.35;f=smoothstep(.15,.85,f);gBump=f*.006*el*(1.-fw);c*=.8+.32*f;c*=.93+.13*vn(vec2(vO.x+vO.z,vO.y)*vec2(900.,420.))*(1.-fw);c*=1.+.35*exp(-pow((y-.7)*4.5,2.))*smoothstep(.02,.09,vO.z);c*=1.-.4*(1.-smoothstep(.001,.0035,abs(vO.z+.004)))*step(.07,abs(vO.x))*(1.-fw);c=mix(c,vec3(.05,.035,.022),step(.945,y)*step(y,.98)*step(abs(vP-2.),.1));gR=.9;}
      else if(P==3){float so=(1.-smoothstep(.026,.03,vO.y));c=mix(c,vR>.45?vec3(.66,.64,.6):vec3(.03),so);if(vR>.6)c=mix(vec3(.55,.54,.52),c,so);gR=mix(.5,.8,so);float lc=step(.5,fract(vO.z*75.))*step(abs(vO.x*sign(vO.x)-.097),.016)*step(.05,vO.z)*step(vO.z,.125)*step(.05,vO.y);c=mix(c,vec3(.75),lc*step(.45,vR));}
      else if(P==7){float d=length(vT.xy);vec3 ir=vR<.55?vec3(.07,.035,.015):vR<.8?vec3(.1,.13,.06):vec3(.08,.15,.24);c=vec3(.62,.59,.56)*(1.-.35*smoothstep(.5,1.,abs(vT.x)));c=mix(c,ir*(.6+.9*vn(vec2(atan(vT.y,vT.x)*7.,d*9.))),(1.-smoothstep(.5,.56,d)));c*=1.-.6*(1.-smoothstep(.02,.07,abs(d-.53)));c=mix(c,vec3(.004),(1.-smoothstep(.21,.25,d)));c*=mix(1.,.45,smoothstep(.1,.45,vT.y));gR=.06;}
      else if(P==4||P==14){float rn=length(vT);c*=.45+1.05*rn;c=mix(c,c*vec3(1.25,1.1,.9),rn*.4);gR=.55;c*=1.-.45*uWet;}
      else if(P==15){float a=atan(vO.x,vO.z);c*=.72+.4*step(.5,fract(a*26.+floor(vO.y*190.)*.5));c=mix(c,vec3(.08,.06,.05),step(1.713,vO.y)*step(vO.y,1.737));}
      if(P!=4&&P!=14&&vSk<.5){c*=1.-.3*uWet;}if(vSk>.5)gR=mix(gR,.3,uWet);diffuseColor.rgb=c;`,
          )
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (hi ? BUMP : ''))
          .replace(
            '#include <lights_fragment_end>',
            `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0
      {vec3 Ld=directionalLights[0].direction,Vd=normalize(vViewPosition);float nl=dot(normal,Ld);if(vSk>.5){float w=max(0.,(nl+.42)/1.42)-max(nl,0.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.36,.2)*directLight.color*w*.3;reflectedLight.directDiffuse+=vec3(.95,.16,.05)*directLight.color*pow(max(dot(-Vd,Ld),0.),3.)*gThin*gThin*.32*step(.6,gThin);reflectedLight.indirectDiffuse*=vec3(1.08,.97,.93);}
      if(vP>3.5&&vP<4.5||vP>13.5&&vP<14.5){vec3 T=normalize((viewMatrix*vec4(normalize(vT+1e-5),0.)).xyz);float a=dot(T,normalize(Ld+Vd)),b=dot(normalize(T+normal*.12),normalize(Ld+Vd));float s=pow(max(0.,1.-a*a),60.)*.16+pow(max(0.,1.-b*b),14.)*.2;reflectedLight.directSpecular+=(vec3(1.)*.5+vC*2.)*s*directLight.color*.3*smoothstep(-.3,.3,nl)*(1.+uWet);reflectedLight.directDiffuse+=vC*directLight.color*pow(max(dot(-Vd,Ld),0.),4.)*.5;}}
      #endif`,
          );
      },
    );
  const m = mat(0),
    mh = mat(1),
    depth = (x, b, v) =>
      depthOf(x, (s) => {
        s.vertexShader = s.vertexShader
          .replace('#include <common>', `#include <common>\n${b}`)
          .replace('#include <begin_vertex>', v + 'vec3 transformed=pp;');
      }),
    o = new THREE.Group(),
    lo = new THREE.Mesh(g, m),
    hi = new THREE.Mesh(gh, mh);
  lo.customDepthMaterial = depth(m, BONES, V);
  hi.customDepthMaterial = depth(mh, HB, VH);
  hi.customDepthMaterial.userData.k = 'hd';
  for (const q of [lo, hi]) {
    q.castShadow = q.receiveShadow = true;
    q.frustumCulled = false;
    o.add(q);
  }
  const SK = ['#f0cdb0', '#e2b18c', '#c98f68', '#a56c47', '#7c4c30', '#55341f', '#3f2618'].map(lin),
    TO = [
      '#f2ede2',
      '#2f4a5e',
      '#a23b34',
      '#d9a441',
      '#3f6b57',
      '#7c93a8',
      '#e6b7a0',
      '#26282c',
      '#c9d6cf',
      '#8a5a7a',
      '#e0733d',
      '#5b7f3c',
    ].map(lin),
    BO = ['#2a3444', '#5a5247', '#c9bda6', '#23262b', '#3c4a5c', '#7b6a55', '#8f9aa0'].map(lin),
    HA = ['#1a1310', '#2b1c13', '#4a2f1c', '#8a5e34', '#c9a063', '#8f8b85', '#5e2a17'].map(lin),
    pick = (a) => a[(Math.random() * a.length) | 0];
  const TONE = [0, 0, 1, 1, 1, 2, 2, 3, 4, 4, 5, 5, 5, 6, 6, 6];
  const dress = (i, f = {}) => {
    who(i, f);
    const w = f.w ?? Math.random() < 0.5,
      tn = TONE[(Math.random() * TONE.length) | 0];
    if (tn > 3 && !f.hair && !f.skin) {
      f.hair = Math.random() < 0.14 ? '#8f8b85' : '#120d0b';
      if (!f.long && Math.random() < 0.42) f.long = 0.3;
    }
    if (!f.gait && w && Math.random() < 0.4) f.gait = Math.random() < 0.5 ? 'walk4' : 'sway';
    gait[i] = f.gait || null;
    A.iSk.setXYZ(
      i,
      ...(f.skin ? lin(f.skin) : lin(['#f0cdb0', '#e2b18c', '#c98f68', '#a56c47', '#7c4c30', '#55341f', '#3f2618'][tn])),
    );
    A.iTo.setXYZ(i, ...(f.top ? lin(f.top) : pick(TO)));
    A.iBo.setXYZ(i, ...(f.bottom ? lin(f.bottom) : pick(BO)));
    A.iHa.setXYZ(i, ...(f.hair ? lin(f.hair) : pick(HA)));
    const sh = Math.random() < 0.45 ? 1 : 0,
      sl = Math.random() < 0.3 ? 2 : 0;
    A.iFl.setXYZW(
      i,
      f.dress ?? (w && Math.random() < 0.5 ? 1 : 0),
      f.long ?? (w && Math.random() < 0.75 ? 1 : 0),
      f.hat ?? (Math.random() < 0.16 ? 1 : 0),
      f.cut ?? sh + sl,
    );
    for (const k of ['iSk', 'iTo', 'iBo', 'iHa', 'iFl']) A[k].needsUpdate = true;
    return 0.93 + Math.random() * 0.12;
  };
  const hz = [],
    ds = [],
    pv = [],
    ST = [],
    gait = [],
    KEYS = Object.keys(MO);
  // the modelled people, where they loaded: who each one is, and which ones to draw at what detail
  const KD = cast(),
    CM = KD && castMeshes(NH > 9 ? [9, 26, 90] : [4, 14, 60]),
    kind = [],
    tint = [],
    seenAt = new Float32Array(n),
    vd = new THREE.Vector3();
  let fr = 0;
  if (CM) {
    o.add(CM.G);
    lo.visible = hi.visible = false;
  }
  const who = (i, f) => {
    if (!CM) return;
    const l = f.skin ? ((c) => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1)(lin(f.skin)) : -1,
      race = l < 0 ? -1 : l < 0.16 ? 0 : l < 0.36 ? (i % 2 ? 1 : 0) : 2,
      w =
        f.w ??
        (f.dress === 1 || f.long === 1 ? true : f.cut != null || f.dress === 0 ? Math.random() < 0.3 : Math.random() < 0.5);
    let L = f.kind
      ? KD.filter((k) => k.name === f.kind && !k.mine)
      : KD.filter((k) => (k.g === 'female') === !!w && (race < 0 || k.lum === race) && !k.tags.length && !k.mine);
    if (!L.length) L = KD.filter((k) => !k.mine && (race < 0 || k.lum === race));
    if (!L.length) L = KD.filter((k) => !k.mine);
    kind[i] = L[(Math.random() * L.length) | 0];
    tint[i] = f.top ? lin(f.top) : pick(TO);
  };
  const look = {};
  return {
    look,
    kinds: kind,
    CM,
    mesh: o,
    A,
    n,
    dress,
    hi,
    gait,
    rate(i, v, am) {
      const w = MO[am > 1.5 ? 'run' : am > 1.05 ? 'jog' : gait[i] || WALKS[i % WALKS.length]];
      return (6.2832 * v) / (w[3] * 0.98 * (kind[i]?.r || 1) * (hz[i] || 1));
    },
    hand(i, k, o) {
      const K = kind[i];
      if (CM && seenAt[i] && i < 420) {
        const s = k === 0 || k === 4 ? 'R' : 'L',
          j = s === 'R' ? 4 : 6;
        return k === 2
          ? at(CM.data, i, 1, [0.07, K.pn[1] + 0.02, K.pn[2] + 0.1], o)
          : k === 3
            ? at(CM.data, i, 2, [0, K.pn[1] + (0.105 * K.h) / 1.7, K.pn[2] + 0.115], o)
            : k > 3
              ? at(CM.data, i, j, K['el' + s], o)
              : at(CM.data, i, j, [K['wr' + s][0], K['wr' + s][1] - 0.075, K['wr' + s][2] + 0.012], o);
      }
      const r = limb(A.iAn.getY(i), k),
        a = A.iPos.getW(i),
        h = hz[i] || 1,
        c = Math.cos(a),
        s = Math.sin(a);
      o[0] = A.iPos.getX(i) + (r[0] * c + r[2] * s) * h;
      o[1] = A.iPos.getY(i) + r[1] * h;
      o[2] = A.iPos.getZ(i) + (r[2] * c - r[0] * s) * h;
      return o;
    },
    set(i, x, y, z, yaw, ph, am, pose, h, sync) {
      hz[i] = h;
      if (y < -40) {
        A.iPos.setXYZW(i, x, y, z, yaw);
        A.iAn.setW(i, 0);
        return;
      }
      const tm = U.uTime.value,
        cy = (c) => {
          const m = MO[c],
            f = ph / 6.2832;
          return m[0] + (f - Math.floor(f)) * m[1];
        },
        lp = (c, k = 1) => {
          const m = MO[c],
            f = sync != null ? tm / m[2] : (tm * k) / m[2] + i * 0.371;
          return m[0] + (f - Math.floor(f)) * m[1];
        },
        wk = gait[i] || WALKS[i % WALKS.length];
      let a,
        b,
        m = 0,
        key = 'g';
      if (pose >= 10) {
        key = KEYS[pose - 10];
        a = b = MO[key][4] === 'c' ? cy(key) : lp(key, 0.94 + (i % 5) * 0.03);
      } else if (pose === 1) {
        key = SITS[i % 3];
        a = b = lp(key, 0.8);
      } else if (pose === 2) {
        key = 'drive';
        a = b = MO.drive[0];
      } else if (pose === 3) {
        key = 'photo';
        a = b = MO.photo[0];
      } else if (am < 0.9) {
        a = lp(IDLES[i % 3], 0.8);
        b = cy(wk);
        m = Math.max(0, am / 0.9);
      } else if (am < 1.48) {
        a = cy(wk);
        b = cy('jog');
        m = Math.min(1, Math.max(0, (am - 0.97) / 0.42));
      } else {
        a = cy('jog');
        b = cy('run');
        m = Math.min(1, (am - 1.48) / 0.3);
      }
      const s = ST[i] || (ST[i] = { key, t: 9, r: 0, l: a });
      if (s.key !== key) {
        s.key = key;
        s.t = 0;
        s.r = s.l;
        s.t0 = tm;
      }
      if (s.t < 1 && s.t0 != null) {
        s.t = Math.min(1, Math.max(0, (tm - s.t0) / 0.35));
        const e = s.t * s.t * (3 - 2 * s.t);
        b = m > 0.5 ? b : a;
        a = s.r;
        m = e;
      }
      s.l = m > 0.5 ? b : a;
      A.iPos.setXYZW(i, x, y, z, yaw);
      A.iAn.setXYZW(i, a, b, m, h);
    },
    flush(again) {
      const e = U.uEye.value;
      if (CM) {
        const d = CM.data,
          c = [],
          L = CM.L;
        if (!again) fr++;
        for (const r of L) for (const l of r) l.n = 0;
        ds.length = 0;
        for (let i = 0; i < n && i < 420; i++) {
          const y = A.iPos.getY(i),
            h = A.iAn.getW(i);
          if (y < -40 || h <= 0 || !kind[i]) {
            seenAt[i] = 0;
            continue;
          }
          const x = A.iPos.getX(i) - e.x,
            z = A.iPos.getZ(i) - e.z,
            D = Math.hypot(x, y - e.y, z);
          if (D > 230) {
            seenAt[i] = 0;
            continue;
          }
          ds.push([i === this.hero ? 0 : D, i]); // the player is never dropped
        }
        ds.sort((a, b) => a[0] - b[0]);
        for (const [D, i] of ds) {
          const K = kind[i],
            r = L[KD.indexOf(K)];
          let l = D < 11 ? 0 : D < 42 ? 1 : 2;
          while (l < 3 && r[l].n >= r[l].N) l++;
          if (l > 2) {
            seenAt[i] = 0;
            continue;
          }
          if (!(D > 42 && seenAt[i] && (fr + i) % 3))
            bones(
              K,
              RAW,
              A.iAn.getX(i),
              A.iAn.getY(i),
              A.iAn.getZ(i),
              A.iPos.getX(i),
              A.iPos.getY(i),
              A.iPos.getZ(i),
              A.iPos.getW(i),
              A.iAn.getW(i),
              d,
              i,
              look[i],
            );
          seenAt[i] = 1;
          const q = r[l],
            t = tint[i],
            o4 = q.n++ * 4,
            a = q.a.array;
          a[o4] = i;
          a[o4 + 1] = t[0];
          a[o4 + 2] = t[1];
          a[o4 + 3] = t[2];
        }
        for (const r of L)
          for (const l of r) {
            l.o.geometry.instanceCount = l.n;
            l.o.visible = l.n > 0;
            l.a.needsUpdate = true;
          }
        CM.tB.needsUpdate = true;
        return;
      }
      for (const [i, w] of pv) if (A.iAn.getW(i) === 0) A.iAn.setW(i, w);
      pv.length = ds.length = 0;
      let top = 0;
      for (let i = 0; i < n; i++) {
        if (A.iPos.getY(i) > -40) top = i + 1;
        const x = A.iPos.getX(i) - e.x,
          y = A.iPos.getY(i) - e.y,
          z = A.iPos.getZ(i) - e.z,
          d = x * x + y * y + z * z;
        if (d < 700 && A.iAn.getW(i) > 0) ds.push([d, i]);
      }
      ds.sort((a, b) => a[0] - b[0]);
      const c = Math.min(NH, ds.length);
      for (let j = 0; j < c; j++) {
        const i = ds[j][1];
        for (const [k, s] of KS) for (let q = 0; q < s; q++) B[k].array[j * s + q] = A[k].array[i * s + q];
        pv.push([i, A.iAn.getW(i)]);
        A.iAn.setW(i, 0);
      }
      g.instanceCount = top;
      gh.instanceCount = c;
      hi.visible = c > 0;
      for (const [k] of KS) B[k].needsUpdate = true;
      A.iPos.needsUpdate = A.iAn.needsUpdate = true;
    },
  };
}
export function birds(n) {
  const g = new THREE.InstancedBufferGeometry(),
    P = [],
    N = [],
    K = [],
    tri = (a, b, c, k) => {
      const e = [0, 1, 2].map((i) => b[i] - a[i]),
        f = [0, 1, 2].map((i) => c[i] - a[i]),
        m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
        l = Math.hypot(...m) || 1;
      for (const p of [a, b, c]) {
        P.push(...p);
        N.push(...m.map((x) => x / l));
        K.push(k);
      }
    },
    R = [
      [0.21, 0.004],
      [0.18, 0.028],
      [0.13, 0.04],
      [0.06, 0.055],
      [-0.04, 0.052],
      [-0.12, 0.03],
      [-0.17, 0.012],
    ].map(([z, r], i) =>
      Array.from({ length: 8 }, (_, j) => {
        const a = (j / 8) * 6.283;
        return [Math.cos(a) * r, Math.sin(a) * r * 0.9 + (i < 3 ? 0.018 : 0), z];
      }),
    );
  for (let i = 0; i < R.length - 1; i++)
    for (let j = 0; j < 8; j++) {
      const q = (j + 1) % 8;
      tri(R[i][j], R[i + 1][q], R[i][q], 0);
      tri(R[i][j], R[i + 1][j], R[i + 1][q], 0);
    }
  for (const x of [-1, 1]) {
    const w = [
      [0.03, 0.02, 0.09],
      [0.03, 0.02, -0.07],
      [0.2, 0.02, 0.12],
      [0.2, 0.02, -0.06],
      [0.34, 0.02, 0.08],
      [0.36, 0.02, -0.05],
      [0.47, 0.02, 0.0],
    ].map((p) => [p[0] * x, p[1], p[2]]);
    tri(w[0], w[1], w[3], 1);
    tri(w[0], w[3], w[2], 1);
    tri(w[2], w[3], w[5], 1);
    tri(w[2], w[5], w[4], 1);
    tri(w[4], w[5], w[6], 2);
  }
  tri([-0.02, 0.01, -0.14], [0.02, 0.01, -0.14], [0.07, 0.01, -0.27], 1);
  tri([-0.02, 0.01, -0.14], [0.07, 0.01, -0.27], [-0.07, 0.01, -0.27], 1);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('k', new THREE.Float32BufferAttribute(K, 1));
  const s = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) s[i] = Math.random();
  g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...RTU, uTime: U.uTime, uC: { value: new THREE.Vector3() }, uDay: { value: 1 } },
    vertexShader: `attribute vec4 s;attribute float k;uniform float uTime;uniform vec3 uC;varying float vF,vK,vS;varying vec3 vN;void main(){float g=floor(s.x*5.),t=uTime*(.05+.012*g)+g*2.4;vec3 c=vec3(cos(t)*(60.+g*22.),26.+g*7.+sin(t*2.)*4.,sin(t)*(48.+g*17.));float y=atan(-sin(t),cos(t));vec3 p=position,n=normal;float gl=smoothstep(-.2,.5,sin(uTime*.5+s.y*30.)),f=sin(uTime*(8.+3.*s.z)+s.y*20.)*gl*.75+.12,ax=abs(p.x);if(ax>.029&&k>.5&&position.z>-.13){float a=f+smoothstep(.18,.22,ax)*(f*.45-.12),x0=ax>.2?.2:.03,sg=sign(p.x);float l=ax-x0;if(ax>.2){p.x=sg*(.03+.17*cos(f)+l*cos(a));p.y+=.17*sin(f)+l*sin(a);}else{p.x=sg*(.03+l*cos(f));p.y+=l*sin(f);}n=normalize(vec3(-sg*sin(a),cos(a),0.));}p*=1.15;float bk=.35;p.xy=mat2(cos(bk),-sin(bk),sin(bk),cos(bk))*p.xy;n.xy=mat2(cos(bk),-sin(bk),sin(bk),cos(bk))*n.xy;p.xz=vec2(p.x*cos(y)+p.z*sin(y),-p.x*sin(y)+p.z*cos(y));n.xz=vec2(n.x*cos(y)+n.z*sin(y),-n.x*sin(y)+n.z*cos(y));vec3 o=(s.yzw-.5)*vec3(16.,6.,16.)+vec3(sin(uTime*.6+s.y*9.),sin(uTime*.4+s.w*9.),cos(uTime*.5+s.z*9.))*1.5;vec4 v=viewMatrix*vec4(uC*vec3(1.,0.,1.)+c+o+p,1.);vF=exp(v.z*.004);vN=n;vK=k;vS=g;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform float uDay;varying float vF,vK,vS;varying vec3 vN;${LIBA}void main(){if(uDay<.05)discard;vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);vec3 c=vS<2.?vec3(.62,.62,.6):vec3(.06,.06,.07);if(vS<2.)c=mix(c,vec3(.05),step(1.5,vK));vec3 l=uSunI*.3183*(max(0.,dot(n,uSunD))+.35*max(0.,-dot(n,uSunD))*step(.5,vK))+mix(vec3(.16,.17,.14),rtSky(vec3(0.,1.,0.),6.),.5+.5*n.y);gl_FragColor=vec4(mix(rtSky(vec3(0.,.15,1.),5.),c*l,vF),1.);}`,
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  return o;
}
export const rgb = lin;

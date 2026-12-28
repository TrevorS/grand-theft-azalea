// Rooms you can walk into: a hall with stairs, parlors and bedrooms for houses, a floor of trade for shops, a nave for churches.
// Built on the spot behind the real front door, to the real floor heights and window openings, so the street stays in view.
import * as THREE from 'three';
import { LITE } from './lean.js';
import { U } from './world.js';
const { min, max, abs, sin, cos, PI, floor, hypot, round } = Math,
  cl = (x, a, b) => min(b, max(a, x)),
  lin = (h) => new THREE.Color(h).toArray();
export const DOORS = [],
  uIn = {
    a: { value: new THREE.Vector3(1e6, 0, 0) },
    z: { value: new THREE.Vector3(-1e6, 0, 0) },
    l: { value: new THREE.Vector3() },
  };
export const addDoor = (d) => DOORS.push(d);
export function doorNear(x, z, y) {
  let b = 1.7,
    r = null;
  for (const d of DOORS) {
    const m = (d.door[0] + d.door[1]) / 2,
      X = d.o[0] + d.a[0] * m + d.n[0] * 0.45 - x,
      Z = d.o[2] + d.a[1] * m + d.n[1] * 0.45 - z;
    if (abs(X) > 1.7 || abs(Z) > 1.7) continue;
    const q = hypot(X, Z),
      h = abs(y - d.o[1] - d.door[2]);
    if (q < b && (h < 0.95 || d.any)) {
      b = q;
      r = d;
    }
  }
  return r;
}
// churches with their own models: where the west doors really are
export function churchDoors() {
  const C = (name, o, a, n, L, dep, m, H) =>
    addDoor({
      id: -1,
      name,
      o,
      a,
      n,
      L,
      dep,
      door: [m - 1, m + 1, 0, 3.2],
      holes: [],
      fh: 6,
      fl: 1,
      H,
      kind: 'church',
      any: 1,
      seed: (7 + o[0] * 13) | 0,
    });
  C('Cathedral Basilica of St. John the Baptist', [251.9, 0, -327.4], [0, 1], [-1, 0], 23, 45, 11.5, 20);
  C('Wesley Monumental', [175, 0, 28.6], [0, -1], [1, 0], 19.2, 32, 9.6, 13);
  C('St. John’s Church', [-45.5, 0, -234.4], [0, -1], [1, 0], 7.2, 34, 3.4, 11);
}
let FU = null,
  FB = null,
  TX = null,
  MAT = null;
const N8 = 10,
  uW = { value: Array.from({ length: N8 }, () => new THREE.Vector4()) },
  uWi = { value: Array.from({ length: N8 }, () => new THREE.Vector4()) },
  uL = { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
  uLi = { value: Array.from({ length: 8 }, () => 0) },
  uSd = { value: new THREE.Vector3() },
  uSc = { value: new THREE.Vector3() },
  uSk = { value: new THREE.Vector3() },
  uDp = { value: 1 },
  uFi = { value: 0 };
export function matArray(cb) {
  const a = new Image(),
    b = new Image();
  let n = 0;
  const S = LITE ? 256 : 512,
    go = () => {
      if (++n < 2) return;
      const L = (a.height / 512) | 0,
        k = document.createElement('canvas');
      k.width = S;
      k.height = L * S;
      const x = k.getContext('2d', { willReadFrequently: true });
      x.drawImage(a, 0, 0, S, L * S);
      const d = x.getImageData(0, 0, S, L * S).data;
      x.drawImage(b, 0, 0, S, L * S);
      const h = x.getImageData(0, 0, S, L * S).data;
      for (let i = 3; i < d.length; i += 4) d[i] = h[i - 3];
      const t = new THREE.DataArrayTexture(new Uint8Array(d.buffer), S, S, L);
      t.format = THREE.RGBAFormat;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 8;
      t.needsUpdate = true;
      TX = t;
      cb && cb(t);
    };
  a.onload = b.onload = go;
  a.onerror = b.onerror = () => cb && cb(null);
  a.src = 'img/mats.jpg';
  b.src = 'img/mats_h.jpg';
}
async function load() {
  if (FU) return;
  const [j, b, t] = await Promise.all([
    fetch('in/furn.json').then((r) => r.json()),
    fetch('in/furn.bin').then((r) => r.arrayBuffer()),
    new Promise((r, x) => new THREE.TextureLoader().load('in/furn.webp', r, undefined, x)),
  ]);
  t.flipY = false;
  t.anisotropy = 8;
  FU = j;
  FB = {
    P: new Float32Array(b, 0, j.n * 3),
    N: new Int8Array(b, j.n * 12, j.n * 3),
    U: new Uint16Array(b, j.ou, j.n * 2),
    F: new Uint16Array(b, j.of, j.nf),
  };
  MAT = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { tM: { value: TX }, tF: { value: t }, uW, uWi, uL, uLi, uSd, uSc, uSk, uDp, uFi, uTime: U.uTime },
    vertexShader: `attribute vec4 aC;attribute vec4 aU;varying vec4 vC,vU;varying vec3 vP,vN,vE;uniform vec3 uE;void main(){vC=aC;vU=aU;vP=position;vN=normal;vE=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `precision highp sampler2DArray;uniform sampler2DArray tM;uniform sampler2D tF;uniform vec4 uW[${N8}],uWi[${N8}],uL[8];uniform float uLi[8],uDp,uFi,uTime;uniform vec3 uSd,uSc,uSk;varying vec4 vC,vU;varying vec3 vP,vN,vE;
      float win(int i,vec2 p,float s){vec4 w=uW[i];return smoothstep(-s,s,p.x-w.x)*smoothstep(-s,s,w.z-p.x)*smoothstep(-s,s,p.y-w.y)*smoothstep(-s,s,w.w-p.y);}
      float bars(int i,vec2 p,float s){vec4 w=uW[i];vec2 q=(p-w.xy)/(w.zw-w.xy);float b=min(abs(q.x-.5)*(w.z-w.x),min(abs(q.y-.5),min(abs(q.y-.25),abs(q.y-.75)))*(w.w-w.y));return smoothstep(.012,.02+s*1.5,b);}
      void main(){vec3 n=normalize(vN),V=normalize(vE-vP);if(dot(n,V)<0.)n=-n;int K=int(vU.z+.5);float room=vU.w;vec3 c;float g=.16,h=.5;
        if(K==20){vec4 t=texture2D(tF,vU.xy);if(t.a<.35)discard;c=pow(t.rgb,vec3(2.2))*vC.rgb;g=.07;}
        else if(K==21){c=vC.rgb;g=.25;}
        else if(K==22){vec2 u=vU.xy,q=u*vC.rg*6.5,ip=floor(q),f=fract(q);float d1=9.,d2=9.;vec2 id=vec2(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=vec2(float(i),float(j)),h2=fract(sin(vec2(dot(ip+o,vec2(127.1,311.7)),dot(ip+o,vec2(269.5,183.3)))+vC.b*17.)*43758.5);float d=length(o+h2-f);if(d<d1){d2=d1;d1=d;id=ip+o;}else if(d<d2)d2=d;}float hh=fract(sin(dot(id,vec2(12.99,78.23))+vC.b*9.)*43758.5),lead=smoothstep(.03,.075,d2-d1);vec2 m=(fract(u*vec2(1.,max(1.,floor(vC.g/vC.r/1.25))))-.5)*2.;float r=length(m),bd=max(abs(u.x-.5)*2.,abs(u.y-.5)*2.);vec3 A=vec3(.02,.07,.42),B=vec3(.45,.02,.04),G=vec3(.02,.2,.09),Y=vec3(.75,.42,.05),W=vec3(.7,.66,.5);c=hh<.55?A:hh<.72?mix(A,vec3(.1,.25,.6),.6):hh<.86?B:G;if(r<.82)c=hh<.4?B:hh<.62?Y:hh<.8?W:G;if(r<.42)c=hh<.45?W:hh<.75?Y:A;if(abs(r-.82)<.05)c=Y;if(bd>.86)c=mod(floor(u.y*vC.g*5.),2.)<.5?B:A;c*=.55+.9*fract(hh*7.);lead*=smoothstep(.015,.03,abs(r-.87));vec3 e=c*lead*(.12+1.6*(uSk.g+uSc.g*.12));gl_FragColor=vec4(e,1.);return;}
        else{vec2 uv=abs(n.y)>.6?vP.xz:abs(n.x)>.6?vP.zy:vP.xy;float S=vC.a*8.;vec4 t=texture(tM,vec3(uv/S,float(K)));c=pow(t.rgb,vec3(2.2))*vC.rgb;h=t.a;if(K==14)c*=vec3(1.,1.75,1.6);if(K==1){c=mix(c,vC.rgb*.52,.72);h*=.07;}vec3 q1=dFdx(vP),q2=dFdy(vP);float dx=dFdx(h),dy=dFdy(h);vec3 r1=cross(q2,n),r2=cross(n,q1);float d=dot(q1,r1);if(abs(d)>1e-9)n=normalize(abs(d)*n-sign(d)*(dx*r1+dy*r2)*.012);g=K==9||K==10||K==11||K==12?.5:.06;}
        if(vC.a>.98&&K==21){gl_FragColor=vec4(c,1.);}
        else{vec3 l=vec3(0.),sp=vec3(0.);vec3 R=reflect(-V,n);
        for(int i=0;i<${N8};i++){vec4 w=uW[i],q=uWi[i];if(q.x<.5)continue;bool bk=q.y>.5;vec3 o=vec3((w.x+w.z)*.5,(w.y+w.w)*.5,bk?uDp:0.),d=o-vP;float A=(w.z-w.x)*(w.w-w.y),r2=dot(d,d),r=sqrt(r2);d/=r;float cw=max(0.,(bk?d.z:-d.z)),cn=max(0.,dot(n,d)*.75+.25),s=abs(q.z-room)<.5?1.:.1;l+=uSk*A*cn*(cw*.8+.2)/(r2+A*.6)*s*1.25;
          if(!bk){vec3 L=uSd;if(L.z<-.03&&s>.5){float t=vP.z/-L.z;vec2 p=vP.xy+L.xy*t;float pn=.012+t*.006;l+=uSc*max(0.,dot(n,L))*win(i,p,pn)*bars(i,p,pn);}}
          float z0=bk?uDp:0.;if((R.z<0.)!=bk&&abs(R.z)>.02){float t=(z0-vP.z)/R.z;if(t>0.){vec2 p=vP.xy+R.xy*t;sp+=uSk*win(i,p,.12+t*.05)*mix(.5,1.,bars(i,p,.05+t*.03))*s;}}}
        for(int i=0;i<8;i++){if(uLi[i]<-.5)continue;vec3 d=uL[i].xyz-vP;float r2=dot(d,d),r=sqrt(r2);d/=r;float s=abs(uLi[i]-room)<.5?1.:.12;float f=i==7?uFi*(.8+.13*sin(uTime*9.)+.1*sin(uTime*23.7)):1.;vec3 lc=i==7?vec3(1.,.42,.12):vec3(1.,.7,.42);l+=lc*uL[i].w*1.5*f*max(0.,dot(n,d)*.8+.2)/(r2+.25)*s;sp+=lc*uL[i].w*f*.6*pow(max(0.,dot(R,d)),60.)*s/(r2*.1+.5);}
        float fr=.04+.96*pow(1.-max(0.,dot(n,V)),5.);l+=vec3(.1,.092,.084)*(.75+.25*n.y)+uSk*.075;c=c*l+sp*fr*g*1.3;gl_FragColor=vec4(c,1.);}
        #include <tonemapping_fragment>
        gl_FragColor.a=1.;}`,
  });
}
const WALLS = ['#b9c4b4', '#c9b48e', '#9fb2bd', '#c8a69a', '#d8d2c2', '#8f9f8a', '#a7424a', '#7d92a6', '#d9c7a3'].map(lin),
  WH = lin('#e9e5da'),
  DK = lin('#3b2417');
export class Inside {
  constructor(d) {
    this.d = d;
    this.uIn = uIn;
    this.P = [];
    this.N = [];
    this.C = [];
    this.U = [];
    this.box = [];
    this.flat = [];
    this.lamps = [];
    this.wins = [];
    this.rooms = [];
    this.seat = [];
    this.stand = [];
    this.room = 0;
    let s = abs(d.seed | 0) + 5;
    this.r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  }
  q(a, b, c, e, k, col, S = 2) {
    const x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      y = [e[0] - a[0], e[1] - a[1], e[2] - a[2]],
      n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]],
      l = hypot(...n) || 1;
    for (const p of [a, b, c, a, c, e]) {
      this.P.push(...p);
      this.N.push(n[0] / l, n[1] / l, n[2] / l);
      this.C.push(...col, S / 8);
      this.U.push(0, 0, k, this.room);
    }
  }
  b(x0, x1, y0, y1, z0, z1, k, col, S = 2, solid) {
    const A = [x0, y0, z0],
      B = [x1, y0, z0],
      C = [x1, y1, z0],
      D = [x0, y1, z0],
      E = [x0, y0, z1],
      F = [x1, y0, z1],
      G = [x1, y1, z1],
      H = [x0, y1, z1];
    this.q(B, A, D, C, k, col, S);
    this.q(E, F, G, H, k, col, S);
    this.q(A, E, H, D, k, col, S);
    this.q(F, B, C, G, k, col, S);
    this.q(D, H, G, C, k, col, S);
    this.q(A, B, F, E, k, col, S);
    if (solid) this.box.push([x0, z0, x1, z1, y0, y1]);
  }
  put(n, x, y, z, yaw = 0, s = 1, solid = 1, tint = [1, 1, 1]) {
    const m = FU?.m[n];
    if (!m) return;
    const c = cos(yaw) * s,
      q = sin(yaw) * s,
      [v0] = m.v,
      [f0, fn] = m.f;
    for (let i = f0; i < f0 + fn; i++) {
      const j = v0 + FB.F[i],
        X = FB.P[j * 3],
        Y = FB.P[j * 3 + 1],
        Z = FB.P[j * 3 + 2],
        nx = FB.N[j * 3] / 127,
        nz = FB.N[j * 3 + 2] / 127;
      this.P.push(x + X * c + Z * q, y + Y * s, z - X * q + Z * c);
      this.N.push((nx * c + nz * q) / s, FB.N[j * 3 + 1] / 127, (nz * c - nx * q) / s);
      this.C.push(...tint, 0.5);
      this.U.push(FB.U[j * 2] / 65535, FB.U[j * 2 + 1] / 65535, 20, this.room);
    }
    if (solid) {
      const w = abs(m.s[0] * c) / 2 + abs(m.s[2] * q) / 2,
        e = abs(m.s[0] * q) / 2 + abs(m.s[2] * c) / 2;
      this.box.push([x - w, z - e, x + w, z + e, y, y + m.s[1] * s]);
    }
  }
  // a wall along x or z with openings [from, to, bottom, top]; th is its thickness, both faces built
  wall(ax, at, p0, p1, y0, y1, th, col, holes, k = 1, S = 3, trim = 1, face = 0) {
    holes = [...holes].sort((a, b) => a[0] - b[0]);
    const seg = (a, b, u, v) => {
      if (b - a < 0.01 || v - u < 0.01) return;
      const lo = face < 0 ? at - th : at - th / 2,
        hi = lo + th;
      ax === 'x' ? this.b(a, b, u, v, lo, hi, k, col, S) : this.b(lo, hi, u, v, a, b, k, col, S);
    };
    let p = p0;
    for (const [a, b, u, v] of holes) {
      seg(p, a, y0, y1);
      seg(a, b, y0, u);
      seg(a, b, v, y1);
      p = b;
    }
    seg(p, p1, y0, y1);
    p = p0;
    const so = (a, b) => {
      if (b - a < 0.05) return;
      this.box.push(ax === 'x' ? [a, at - th / 2, b, at + th / 2, y0, y1] : [at - th / 2, a, at + th / 2, b, y0, y1]);
    };
    for (const [a, b, u] of holes) {
      if (u > y0 + 0.3) continue;
      so(p, a);
      p = b;
    }
    so(p, p1);
    if (trim) {
      p = p0;
      const bb = (a, b) => {
        if (b - a < 0.1) return;
        const t = th / 2 + 0.02;
        ax === 'x' ? this.b(a, b, y0, y0 + 0.19, at - t, at + t, 21, WH) : this.b(at - t, at + t, y0, y0 + 0.19, a, b, 21, WH);
      };
      for (const [a, b, u, v] of holes) {
        if (u < y0 + 0.3) {
          bb(p, a);
          p = b;
        }
        const t = th / 2 + 0.025,
          w = 0.11,
          f = (e, g, u1, v1) =>
            ax === 'x' ? this.b(e, g, u1, v1, at - t, at + t, 21, WH) : this.b(at - t, at + t, u1, v1, e, g, 21, WH);
        f(a - w, a, u, v + w);
        f(b, b + w, u, v + w);
        f(a - w - 0.03, b + w + 0.03, v, v + w + 0.05);
        if (u > y0 + 0.3) f(a - w - 0.04, b + w + 0.04, u - 0.06, u);
      }
      bb(p, p1);
      const t = th / 2 + 0.09;
      ax === 'x' ? this.b(p0, p1, y1 - 0.16, y1, at - t, at + t, 21, WH) : this.b(at - t, at + t, y1 - 0.16, y1, p0, p1, 21, WH);
    }
  }
  sash(a, b, u, v, z, s = 1) {
    const w = 0.045,
      t = 0.05;
    this.b(a, a + w, u, v, z - t, z + 0.02, 21, WH);
    this.b(b - w, b, u, v, z - t, z + 0.02, 21, WH);
    this.b(a, b, u, u + w, z - t, z + 0.02, 21, WH);
    this.b(a, b, v - w, v, z - t, z + 0.02, 21, WH);
    const m = (a + b) / 2,
      h = (u + v) / 2;
    this.b(m - 0.012, m + 0.012, u, v, z - 0.03, z, 21, WH);
    for (const y of [h, (u + h) / 2, (v + h) / 2])
      this.b(a, b, y - (y === h ? 0.025 : 0.012), y + (y === h ? 0.025 : 0.012), z - 0.03, z, 21, WH);
  }
  rug(x0, x1, z0, z1, y, k, col, b2) {
    this.b(x0, x1, y, y + 0.012, z0, z1, 15, b2, 0.6);
    this.b(x0 + 0.16, x1 - 0.16, y + 0.012, y + 0.016, z0 + 0.16, z1 - 0.16, k, col, 0.9);
  }
  lamp(x, y, z, w) {
    this.lamps.push([x, y, z, w, this.room]);
  }
  shade(x, y, z) {
    const n = 14,
      r0 = 0.16,
      r1 = 0.1,
      h = 0.2,
      c = [3.2, 2, 1.05];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI,
        b = ((i + 1) / n) * 2 * PI;
      this.q(
        [x + cos(a) * r0, y, z + sin(a) * r0],
        [x + cos(b) * r0, y, z + sin(b) * r0],
        [x + cos(b) * r1, y + h, z + sin(b) * r1],
        [x + cos(a) * r1, y + h, z + sin(a) * r1],
        21,
        c,
        7.95,
      );
    }
    this.b(x - 0.012, x + 0.012, y - 0.28, y, z - 0.012, z + 0.012, 21, lin('#8a6a2c'));
    this.b(x - 0.07, x + 0.07, y - 0.3, y - 0.26, z - 0.07, z + 0.07, 21, lin('#8a6a2c'));
    this.lamp(x, y + 0.1, z, 1.5);
  }
  hearth(x, z, dir, y, H, col) {
    const w = 1.7,
      d = 0.42,
      X0 = x - w / 2,
      X1 = x + w / 2,
      zz = (a, b) => (dir > 0 ? [z + a, z + b] : [z - b, z - a]),
      bx = (a, b, u, v, p, q, k, c, S, so) => {
        const [m, n] = zz(p, q);
        this.b(a, b, u, v, m, n, k, c, S, so);
      };
    bx(X0, x - 0.45, y, y + H, 0, d, 1, col, 3, 1);
    bx(x + 0.45, X1, y, y + H, 0, d, 1, col, 3, 1);
    bx(x - 0.45, x + 0.45, y + 0.85, y + H, 0, d, 1, col, 3, 1);
    bx(x - 0.45, x + 0.45, y, y + 0.85, 0, 0.08, 0, [0.35, 0.3, 0.3], 0.9, 1);
    bx(x - 0.75, x - 0.45, y, y + 1.05, d, d + 0.06, 11, [1.1, 1.1, 1.1], 0.8);
    bx(x + 0.45, x + 0.75, y, y + 1.05, d, d + 0.06, 11, [1.1, 1.1, 1.1], 0.8);
    bx(x - 0.75, x + 0.75, y + 0.85, y + 1.05, d, d + 0.06, 11, [1.1, 1.1, 1.1], 0.8);
    bx(x - 0.92, x + 0.92, y + 1.08, y + 1.16, 0, d + 0.24, 21, WH);
    bx(x - 0.85, x + 0.85, y + 1.02, y + 1.08, 0, d + 0.16, 21, WH);
    bx(x - 0.6, x + 0.6, y, y + 0.03, d, d + 0.5, 11, [0.8, 0.8, 0.8], 0.8);
    for (const s of [-1, 1]) bx(x + s * 0.16 - 0.05, x + s * 0.16 + 0.05, y + 0.06, y + 0.14, 0.12, 0.34, 21, [0.05, 0.03, 0.02]);
    bx(x - 0.3, x + 0.3, y + 0.14, y + 0.22, 0.14, 0.3, 21, [0.9, 0.28, 0.05], 2);
    const [m] = zz(d + 0.1, d + 0.1);
    this.put('mantel_clock_01', x, y + 1.16, dir > 0 ? z + d + 0.1 : z - d - 0.1, dir > 0 ? 0 : PI, 1.5, 0);
    this.put('brass_candleholders', x + 0.62, y + 1.16, dir > 0 ? z + d + 0.08 : z - d - 0.08, PI / 2, 0.4, 0);
    this.put('ornate_mirror_01', x, y + 1.55, dir > 0 ? z + d + 0.02 : z - d - 0.02, dir > 0 ? 0 : PI, 1.6, 0);
    this.fire = [x, y + 0.35, dir > 0 ? z + d + 0.25 : z - d - 0.25, this.room];
  }
  finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.C, 4));
    g.setAttribute('aU', new THREE.Float32BufferAttribute(this.U, 4));
    const o = new THREE.Mesh(g, MAT),
      d = this.d;
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    o.matrix.set(d.a[0], 0, -d.n[0], d.o[0], 0, 1, 0, d.o[1], d.a[1], 0, -d.n[1], d.o[2], 0, 0, 0, 1);
    this.mesh = o;
    this.P = this.N = this.C = this.U = null;
    return this;
  }
  L(x, z) {
    const d = this.d,
      X = x - d.o[0],
      Z = z - d.o[2];
    return [X * d.a[0] + Z * d.a[1], -(X * d.n[0] + Z * d.n[1])];
  }
  W(x, z) {
    const d = this.d;
    return [d.o[0] + d.a[0] * x - d.n[0] * z, d.o[2] + d.a[1] * x - d.n[1] * z];
  }
  push(wx, wz, r, y) {
    let [x, z] = this.L(wx, wz),
      hit = 0;
    const Y = y - this.d.o[1];
    for (let k = 0; k < 2; k++)
      for (const b of this.box) {
        if (Y > b[5] - 0.4 || Y + 1.7 < b[4]) continue;
        const qx = cl(x, b[0], b[2]),
          qz = cl(z, b[1], b[3]);
        let dx = x - qx,
          dz = z - qz,
          l = hypot(dx, dz);
        if (l > 1e-6) {
          if (l < r) {
            x += (dx / l) * (r - l);
            z += (dz / l) * (r - l);
            hit = 1;
          }
        } else {
          const e = [x - b[0], b[2] - x, z - b[1], b[3] - z],
            i = e.indexOf(min(...e));
          if (i === 0) x = b[0] - r;
          else if (i === 1) x = b[2] + r;
          else if (i === 2) z = b[1] - r;
          else z = b[3] + r;
          hit = 1;
        }
      }
    const p = this.W(x, z);
    return hit ? { x: p[0], z: p[1] } : null;
  }
  floor(wx, wz, y) {
    const [x, z] = this.L(wx, wz),
      Y = y - this.d.o[1];
    let h = -99;
    for (const f of this.flat) {
      if (x < f[0] || x > f[2] || z < f[1] || z > f[3]) continue;
      const t = f[6] ? cl((z - f[1]) / (f[3] - f[1]), 0, 1) : 0,
        q = f[4] + (f[5] - f[4]) * t;
      if (q < Y + 0.5) h = max(h, q);
    }
    return h > -90 ? h + this.d.o[1] : -99;
  }
  blocked(X, Y, Z) {
    const [x, z] = this.L(X, Z),
      y = Y - this.d.o[1];
    if (x < 0.16 || x > this.w - 0.16 || z < 0.16 || z > this.D - 0.16 || y > this.top - 0.12) return true;
    for (const s of this.slabs || [])
      if (y > s[4] - 0.12 && y < s[5] + 0.12 && x > s[0] && x < s[2] && z > s[1] && z < s[3]) return true;
    for (const b of this.box)
      if (b[5] - b[4] > 1.9 && x > b[0] - 0.1 && x < b[2] + 0.1 && z > b[1] - 0.1 && z < b[3] + 0.1 && y > b[4] && y < b[5])
        return true;
    return false;
  }
  light(sun, day, warm, night) {
    const d = this.d,
      s = [sun.x * d.a[0] + sun.z * d.a[1], sun.y, -(sun.x * d.n[0] + sun.z * d.n[1])];
    uSd.value.set(...s);
    const k = max(0, sun.y) > 0.02 ? day : 0;
    uSc.value.set(9 * k, (8 - 2.4 * warm) * k, (6.6 - 4 * warm) * k);
    uSk.value
      .set(1.5, 1.75, 2.1)
      .multiplyScalar(0.12 + 0.88 * day)
      .lerp(new THREE.Vector3(0.05, 0.06, 0.1), night);
    uDp.value = this.D;
    for (let i = 0; i < N8; i++) {
      const w = this.wins[i];
      if (w) {
        uW.value[i].set(w[0], w[2], w[1], w[3]);
        uWi.value[i].set(1, w[4], w[5], 0);
      } else uWi.value[i].set(0, 0, 0, 0);
    }
    for (let i = 0; i < 7; i++) {
      const l = this.lamps[i];
      if (l) {
        uL.value[i].set(l[0], l[1], l[2], l[3] * (0.55 + 0.75 * night));
        uLi.value[i] = l[4];
      } else uLi.value[i] = -1;
    }
    if (this.fire) {
      uL.value[7].set(this.fire[0], this.fire[1], this.fire[2], 1.6);
      uLi.value[7] = this.fire[3];
      uFi.value = 1;
    } else uLi.value[7] = -1;
    uIn.l.value.set(0.95 + 0.5 * day, 0.82 + 0.5 * day, 0.66 + 0.5 * day).multiplyScalar(0.75);
    if (d.south) {
      const c = this.W(this.w / 2, this.D / 2);
      U.uInR.value.set(c[0], c[1], d.a[0], d.a[1]);
      uIn.a.value.set(c[0] - this.w / 2 - 0.5, d.o[1] - 1, c[1] - this.D / 2 - 0.5);
      uIn.z.value.set(c[0] + this.w / 2 + 0.5, d.o[1] + this.top + 0.3, c[1] + this.D / 2 + 0.5);
      return;
    }
    U.uInR.value.set(0, 0, 1, 0);
    const A = this.W(-0.1, -0.1),
      B = this.W(this.w + 0.1, this.D + 0.1);
    uIn.a.value.set(min(A[0], B[0]), d.o[1] - 1, min(A[1], B[1]));
    uIn.z.value.set(max(A[0], B[0]), d.o[1] + this.top + 0.3, max(A[1], B[1]));
  }
}
// what a building's front looks like from inside: its window openings, floor by floor
function front(I, d, x0, w, y0, H, f, col, room) {
  const fl = d.holes
    .filter((h) => h[2] >= y0 - 0.4 && h[2] < y0 + H - 0.5 && h[0] > x0 + 0.1 && h[1] < x0 + w - 0.1)
    .map((h) => [h[0] - x0, h[1] - x0, max(y0 + (h[4] ? 0 : 0.02), h[2]), min(y0 + H - 0.28, h[3]), h[4]]);
  I.wall('x', 0.07, 0, w, y0, y0 + H, 0.16, col, fl, 1, 3, 1);
  for (const h of fl)
    if (!h[4]) {
      I.sash(h[0], h[1], h[2], h[3], 0.03);
      I.wins.push([h[0], h[1], h[2], h[3], 0, room((h[0] + h[1]) / 2)]);
    }
  for (const h of fl) if (!h[4]) I.box.push([h[0], 0, h[1], 0.15, y0, y0 + H]);
  return fl;
}
export async function open(d) {
  await load();
  const I = new Inside(d),
    r = I.r,
    col = () => WALLS[(r() * WALLS.length) | 0];
  const L = d.L,
    dep = d.dep,
    dx = (d.door[0] + d.door[1]) / 2,
    y0 = d.door[2] - 0.02;
  let W, x0;
  const kind = d.kind;
  W = kind === 'church' ? min(L, 17) : kind === 'shop' ? min(L, 12) : min(L - 0.3, 8.4);
  x0 = cl(dx - W / 2, 0.15, max(0.15, L - W - 0.15));
  W = min(W, L - 0.3);
  if (kind === 'home' && L - 0.3 > W) {
    const left = dx - x0 < W / 2;
    x0 = left ? max(0.15, dx - 1.15) : min(L - W - 0.15, dx + 1.15 - W);
    x0 = cl(x0, 0.15, L - W - 0.15);
  }
  const D = min(dep - 0.4, kind === 'church' ? 34 : kind === 'shop' ? 13 : 13.5);
  I.d = { ...d, o: [d.o[0] + d.a[0] * x0, d.o[1], d.o[2] + d.a[1] * x0] };
  I.w = W;
  I.D = D;
  I.x0 = x0;
  const X = dx - x0;
  I.door = [X, 0.6, y0];
  if (kind === 'church') nave(I, d, x0, W, D, y0, X);
  else if (kind === 'shop') shop(I, d, x0, W, D, y0, X);
  else home(I, d, x0, W, D, y0, X);
  const dw = d.door[1] - d.door[0],
    dh = min(d.door[3], y0 + 2.5);
  I.room = I.doorRoom || 0;
  I.b(X - dw / 2 + 0.02, X - 0.01, y0, dh, 0.0, 0.06, 14, [0.9, 0.8, 0.75], 0.9);
  I.b(X + 0.01, X + dw / 2 - 0.02, y0, dh, 0.0, 0.06, 14, [0.9, 0.8, 0.75], 0.9);
  for (const s of [-1, 1])
    for (const [a, b] of [
      [0.2, 1],
      [1.2, 2.2],
    ])
      if (y0 + b < dh)
        I.b(X + (s * dw) / 4 - dw * 0.15, X + (s * dw) / 4 + dw * 0.15, y0 + a, y0 + b, 0.06, 0.075, 14, [0.75, 0.65, 0.6], 0.9);
  I.b(X + 0.06, X + 0.1, y0 + 1, y0 + 1.06, 0.06, 0.12, 21, lin('#c9a24a'));
  I.box.push([X - dw / 2, 0, X + dw / 2, 0.1, y0, y0 + 3]);
  return I.finish();
}
function home(I, d, x0, W, D, y0, X) {
  const r = I.r,
    H = cl(d.fh - 0.22, 2.7, 3.9),
    hall = W > 5.4 && D > 7.5,
    left = X < W / 2,
    hw = hall ? min(2.35, W * 0.36) : 0,
    h0 = left ? 0 : W - hw,
    h1 = left ? hw : W,
    c1 = WALLS[(r() * WALLS.length) | 0],
    c2 = WALLS[(r() * WALLS.length) | 0],
    c3 = lin('#d9d3c4'),
    fl = [1.05, 1, 0.95],
    zp = hall ? D * 0.52 : D,
    rm = (x) => (hall && x > h0 && x < h1 ? 0 : 1),
    a = left ? h1 : 0,
    b = left ? W : h0,
    up = hall && d.fl > 1 && D > 8.6;
  I.doorRoom = hall ? 0 : 1;
  // floors, ceilings, outer walls
  const F = (y, k, col, S, R, xa, xb, za, zb) => {
      I.room = R;
      I.q([xa, y, zb], [xb, y, zb], [xb, y, za], [xa, y, za], k, col, S);
    },
    C = (y, R, xa, xb, za, zb) => {
      I.room = R;
      I.q([xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb], 1, [1.25, 1.24, 1.2], 4);
    };
  const Y1 = y0 + H,
    S0 = 3.1,
    run = 0.27,
    n = round((H + 0.3) / 0.185),
    S1 = S0 + n * run,
    sx0 = left ? 0.16 : W - 1.16,
    sx1 = sx0 + 1;
  if (hall) F(y0, 12, [1.5, 1.4, 1.3], 2.4, 0, h0, h1, 0, D);
  F(y0, 9, fl, 2.2, 1, a, b, 0, zp);
  if (hall) F(y0, 10, fl, 2, 2, a, b, zp, D);
  I.flat.push([0, 0, W, D, y0, y0]);
  if (hall) {
    if (up) {
      C(Y1, 0, h0, h1, 0, S0);
      C(Y1, 0, left ? sx1 : h0, left ? h1 : sx0, S0, D);
    } else C(Y1, 0, h0, h1, 0, D);
  }
  C(Y1, 1, a, b, 0, zp);
  if (hall) C(Y1, 2, a, b, zp, D);
  I.room = 1;
  front(I, d, x0, W, y0, H, 0, c1, rm);
  const back = (y, R) => {
    const m = (a + b) / 2,
      h = [
        [m - 1.6, m - 0.6, y + 0.8, y + H - 0.5],
        [m + 0.6, m + 1.6, y + 0.8, y + H - 0.5],
      ].filter((q) => q[0] > a + 0.2 && q[1] < b - 0.2);
    I.room = R;
    I.wall('x', D - 0.07, 0, W, y, y + H, 0.16, R > 2 ? c3 : c2, h);
    for (const q of h) {
      I.sash(...q, D - 0.02);
      I.wins.push([q[0], q[1], q[2], q[3], 1, R]);
      I.box.push([q[0], D - 0.15, q[1], D, y, y + H]);
    }
  };
  back(y0, hall ? 2 : 1);
  I.room = left ? 0 : 1;
  I.wall('z', 0.07, 0, D, y0, Y1, 0.16, left && hall ? c3 : c1, []);
  I.room = left ? 1 : 0;
  I.wall('z', W - 0.07, 0, D, y0, Y1, 0.16, !left && hall ? c3 : c1, []);
  if (hall) {
    const hx = left ? h1 : h0;
    I.room = 1;
    I.wall('z', hx, 0, D, y0, Y1, 0.14, c1, [
      [1.5, 2.7, y0, y0 + 2.4],
      [D - 2.4, D - 1.3, y0, y0 + 2.3],
    ]);
    I.room = 2;
    I.wall('x', zp, a, b, y0, Y1, 0.16, c2, [[(a + b) / 2 - 1.15, (a + b) / 2 + 1.15, y0, y0 + 2.6]]);
  }
  // front parlor
  const m = (a + b) / 2,
    w = b - a,
    far = left ? W - 0.15 : 0.15,
    sd = left ? -1 : 1;
  I.room = 1;
  {
    const z = zp * 0.5,
      k = [13, 13, 8][(r() * 3) | 0];
    I.rug(
      m - min(1.5, w * 0.36),
      m + min(1.5, w * 0.36),
      z - 1.05,
      z + 1.05,
      y0,
      13,
      [
        [2.6, 0.55, 0.5],
        [0.6, 1.1, 2.2],
        [1.7, 1.3, 0.7],
      ][(r() * 3) | 0],
      [0.5, 0.4, 0.35],
    );
    const hy = far; // hearth on the party wall
    const X0 = hy,
      HX = sd;
    I.hearthX = 1;
    hearthSide(I, X0, z, HX, y0, H, c1);
    const sofaX = left ? h1 + 0.75 : h0 - 0.75;
    I.put(r() < 0.5 ? 'sofa_03' : 'sofa_02', m - sd * -1 * 0, y0, zp - 0.72, PI, 1);
    I.seat.push([m - 0.5, zp - 0.72, PI, y0], [m + 0.4, zp - 0.72, PI, y0]);
    I.put('CoffeeTable_01', m, y0 + 0.016, z + 0.25, 0, 0.8);
    I.put('ArmChair_01', m - sd * 0.1 - 0.95, y0, z - 1.15, 0.5, 1);
    I.put('ClassicConsole_01', hall ? (left ? h1 + 0.42 : h0 - 0.42) : 0.5, y0, zp * 0.74, left ? PI / 2 : -PI / 2, 0.85);
    I.shade(hall ? (left ? h1 + 0.4 : h0 - 0.4) : 0.5, y0 + 1.12, zp * 0.74 + 0.25);
    I.put('potted_plant_02', left ? W - 0.55 : 0.55, y0, 0.62, 0, 0.95);
    I.put('fancy_picture_frame_02', m, y0 + 1.6, zp - 0.1, PI, 1.3, 0);
    I.put('Chandelier_01', m, Y1 - 0.85, z, 0, 1, 0);
    I.lamp(m, Y1 - 0.75, z, 3.6);
    I.stand.push([m + sd * 0.9, z - 0.2, r() * 6, y0]);
  }
  if (hall) {
    I.room = 2;
    const z = (zp + D) / 2;
    I.rug(m - 1.35, m + 1.35, z - 1.1, z + 1.1, y0, 13, [0.7, 0.9, 1.5], [0.4, 0.1, 0.1]);
    I.put('dining_table', m, y0 + 0.016, z, w > 3.4 ? 0 : PI / 2, 0.92);
    for (const [q, s, t] of [
      [-0.55, 0.82, PI],
      [0.55, 0.82, PI],
      [-0.55, -0.82, 0],
      [0.55, -0.82, 0],
    ])
      w > 3.4
        ? I.put('dining_chair_02', m + q, y0 + 0.016, z + s, t, 1)
        : I.put('dining_chair_02', m + s, y0 + 0.016, z + q, t + PI / 2, 1);
    I.put('ceramic_vase_01', m, y0 + 0.83, z, 0, 0.8, 0);
    I.put('vintage_cabinet_01', m, y0, D - 0.52, PI, min(1, w / 3.2), 1);
    I.put('Chandelier_01', m, Y1 - 0.85, z, 0, 0.9, 0);
    I.lamp(m, Y1 - 0.75, z, 3.2);
    I.put('hanging_picture_frame_01', far - (left ? 0.02 : -0.02), y0 + 1.45, z, left ? -PI / 2 : PI / 2, 1.1, 0);
    I.room = 0;
    const hc = (h0 + h1) / 2,
      o = left ? h1 - 0.35 : h0 + 0.35;
    I.put('vintage_grandfather_clock_01', left ? h1 - 0.33 : h0 + 0.33, y0, 3.55, left ? -PI / 2 : PI / 2, 1);
    I.put('GothicCommode_01', left ? h1 - 0.36 : h0 + 0.36, y0, 5.3 < D - 3.3 ? 5.3 : 4.8, left ? -PI / 2 : PI / 2, 0.8);
    I.put(
      'fancy_picture_frame_01',
      left ? h1 - 0.1 : h0 + 0.1,
      y0 + 1.55,
      5.3 < D - 3.3 ? 5.3 : 4.8,
      left ? -PI / 2 : PI / 2,
      1.4,
      0,
    );
    I.put('Chandelier_01', hc, Y1 - 0.75, 1.7, 0, 0.62, 0);
    I.lamp(hc, Y1 - 0.7, 1.7, 2.1);
    I.rug(hc - 0.5, hc + 0.5, 0.5, 2.7, y0, 13, [2.2, 0.5, 0.45], [0.35, 0.1, 0.08]);
  }
  I.top = Y1 - y0 + y0;
  if (up) {
    const Y2 = Y1 + 0.3,
      H2 = min(3.2, H),
      Y3 = Y2 + H2,
      rs = (Y2 - y0) / n;
    I.room = 0;
    for (let i = 0; i < n; i++) {
      const z = S0 + i * run,
        y = y0 + rs * (i + 1);
      I.b(sx0, sx1, y0, y - 0.036, z, z + run, 21, WH);
      I.b(sx0 - 0.02, sx1 + 0.02, y - 0.035, y, z - 0.03, z + run, 14, [1.1, 1, 0.95], 1);
      I.b(sx0 + 0.2, sx1 - 0.2, y + 0.004, y + 0.022, z - 0.03, z + run, 15, [0.55, 0.3, 0.3], 0.4);
      const rx = left ? sx1 - 0.04 : sx0 + 0.04;
      for (const e of [0.06, 0.19]) I.b(rx - 0.014, rx + 0.014, y, y + 0.82, z + e, z + e + 0.03, 21, WH);
    }
    const rx = left ? sx1 - 0.04 : sx0 + 0.04,
      hr = (z0, y, z1, e) => {
        I.q(
          [rx - 0.035, y, z0],
          [rx + 0.035, y, z0],
          [rx + 0.035, e, z1],
          [rx - 0.035, e, z1],
          14,
          DK.map((q) => q * 6),
          1,
        );
        I.q(
          [rx - 0.035, y - 0.06, z0],
          [rx - 0.035, y, z0],
          [rx - 0.035, e, z1],
          [rx - 0.035, e - 0.06, z1],
          14,
          DK.map((q) => q * 6),
          1,
        );
        I.q(
          [rx + 0.035, y - 0.06, z0],
          [rx + 0.035, y, z0],
          [rx + 0.035, e, z1],
          [rx + 0.035, e - 0.06, z1],
          14,
          DK.map((q) => q * 6),
          1,
        );
      };
    hr(S0, y0 + rs + 0.85, S1, Y2 + 0.85 + 0.02);
    I.b(rx - 0.07, rx + 0.07, y0, y0 + 1.12, S0 - 0.2, S0 - 0.06, 14, [1.1, 1, 0.95], 1, 1);
    I.flat.push([sx0, S0 - run, sx1, S1 - run, y0, Y2, 1], [sx0, S1 - run - 0.02, sx1, S1 + 0.1, Y2, Y2]);
    for (let i = 0; i < n; i += 1) {
      const y = y0 + rs * (i + 1);
      I.box.push([left ? sx1 - 0.06 : sx0, S0 + i * run, left ? sx1 : sx0 + 0.06, S0 + (i + 1) * run, y - 0.1, y + 0.9]);
      if (i > 2)
        I.box.push([
          left ? sx1 - 0.05 : sx0,
          S0 + i * run,
          left ? sx1 : sx0 + 0.05,
          S0 + (i + 1) * run,
          y0,
          y0 + max(0, rs * i - 0.5),
        ]);
    }
    // upstairs: landing round the stair, two bedrooms
    const well = [left ? 0 : sx0 - 0.02, S0 + run * 2, left ? sx1 + 0.02 : W, S1 - 0.02],
      fl2 = (xa, xb, za, zb, R) => {
        if (xb - xa < 0.02 || zb - za < 0.02) return;
        F(Y2, 9, [0.95, 0.92, 0.9], 2.2, R, xa, xb, za, zb);
        I.flat.push([xa, za, xb, zb, Y2, Y2]);
      };
    fl2(h0, h1, 0, well[1], 3);
    fl2(left ? well[2] : h0, left ? h1 : well[0], well[1], well[3], 3);
    fl2(h0, h1, well[3], D, 3);
    fl2(a, b, 0, zp, 4);
    fl2(a, b, zp, D, 5);
    I.room = 3;
    I.b(well[0], well[2], Y1, Y2, well[1] - 0.04, well[1], 21, WH);
    const ex = left ? well[2] : well[0];
    I.b(ex - 0.02, ex + 0.02, Y1, Y2, well[1], well[3], 21, WH);
    const rail = (xa, xb, za, zb) => {
      I.b(xa, xb, Y2 + 0.86, Y2 + 0.92, za, zb, 14, [1.1, 1, 0.95], 1);
      const L2 = max(xb - xa, zb - za),
        k = round(L2 / 0.13);
      for (let i = 0; i <= k; i++) {
        const t = i / k,
          px = xb - xa > zb - za ? xa + t * (xb - xa) : (xa + xb) / 2,
          pz = xb - xa > zb - za ? (za + zb) / 2 : za + t * (zb - za);
        I.b(px - 0.013, px + 0.013, Y2, Y2 + 0.86, pz - 0.013, pz + 0.013, 21, WH);
      }
      I.box.push([xa, za, xb, zb, Y2, Y2 + 0.95]);
    };
    rail(ex - 0.03, ex + 0.03, well[1], well[3]);
    rail(well[0], well[2], well[1] - 0.03, well[1] + 0.03);
    C(Y3, 3, h0, h1, 0, D);
    C(Y3, 4, a, b, 0, zp);
    C(Y3, 5, a, b, zp, D);
    const c4 = WALLS[(r() * WALLS.length) | 0],
      c5 = WALLS[(r() * WALLS.length) | 0];
    I.room = 4;
    front(I, d, x0, W, Y2, H2, 1, c4, (x) => (hall && x > h0 && x < h1 ? 3 : 4));
    back(Y2, 5);
    I.room = left ? 3 : 4;
    I.wall('z', 0.07, 0, D, Y2, Y3, 0.16, left ? c3 : c4, []);
    I.room = left ? 4 : 3;
    I.wall('z', W - 0.07, 0, D, Y2, Y3, 0.16, left ? c4 : c3, []);
    I.room = 4;
    I.wall('z', left ? h1 : h0, 0, D, Y2, Y3, 0.14, c4, [
      [zp - 1.9, zp - 0.95, Y2, Y2 + 2.2],
      [D - 1.5, D - 0.5, Y2, Y2 + 2.2],
    ]);
    I.wall('x', zp, a, b, Y2, Y3, 0.16, c5, []);
    I.room = 4;
    I.rug(m - 1.2, m + 1.2, zp * 0.3, zp * 0.3 + 1.9, Y2, 13, [1.5, 1.1, 0.6], [0.4, 0.3, 0.2]);
    I.put('GothicBed_01', left ? W - 1.25 : 1.25, Y2, zp * 0.42, left ? -PI / 2 : PI / 2, 1.05);
    I.put('ClassicNightstand_01', left ? W - 0.42 : 0.42, Y2, zp * 0.42 + 1.15, left ? -PI / 2 : PI / 2, 1);
    I.shade(left ? W - 0.42 : 0.42, Y2 + 0.98, zp * 0.42 + 1.15);
    I.put('ArmChair_01', m - 0.9, Y2, 0.9, PI * 0.8, 0.95);
    I.put('hanging_picture_frame_01', m, Y2 + 1.5, zp - 0.1, PI, 1, 0);
    I.room = 5;
    I.put('GothicBed_01', m, Y2, D - 1.3, PI, 0.95);
    I.put('wooden_bookshelf_worn', left ? W - 0.42 : 0.42, Y2, zp + 1, left ? -PI / 2 : PI / 2, 0.95);
    I.put('Rockingchair_01', m - 0.8, Y2, zp + 1.1, 0.6, 1);
    I.lamp(m, Y3 - 0.3, zp + 1.6, 2.2);
    I.room = 3;
    I.lamp((h0 + h1) / 2, Y3 - 0.3, S0 - 0.6, 1.7);
    I.slabs = [
      [a, 0, b, D, Y1, Y2],
      [h0, 0, h1, well[1], Y1, Y2],
      [left ? well[2] : h0, well[1], left ? h1 : well[0], well[3], Y1, Y2],
    ];
    I.top = Y3;
    I.Y2 = Y2;
  }
}
function hearthSide(I, X, z, s, y, H, col) {
  // chimney breast on a side wall: build it turned a quarter
  const P0 = I.P.length,
    B0 = I.box.length;
  I.hearth(0, 0, 1, y, H, col);
  const f = I.fire;
  for (let i = P0; i < I.P.length; i += 3) {
    const a = I.P[i],
      c = I.P[i + 2];
    I.P[i] = X + s * c;
    I.P[i + 2] = z - s * a;
    const n = I.N[i],
      m = I.N[i + 2];
    I.N[i] = s * m;
    I.N[i + 2] = -s * n;
  }
  for (let i = B0; i < I.box.length; i++) {
    const b = I.box[i],
      p = [X + s * b[1], X + s * b[3]],
      q = [z - s * b[0], z - s * b[2]];
    I.box[i] = [min(...p), min(...q), max(...p), max(...q), b[4], b[5]];
  }
  I.fire = [X + s * f[2], f[1], z - s * f[0], f[3]];
}
function shop(I, d, x0, W, D, y0, X) {
  const r = I.r,
    H = cl(d.fh - 0.2, 3, 4.4),
    c = lin('#e3ddd0');
  I.room = 0;
  I.q([0, y0, D], [W, y0, D], [W, y0, 0], [0, y0, 0], r() < 0.5 ? 12 : 9, [1.25, 1.2, 1.15], 2.2);
  I.q([0, y0 + H, 0], [W, y0 + H, 0], [W, y0 + H, D], [0, y0 + H, D], 21, lin('#cfc8ba'));
  I.flat.push([0, 0, W, D, y0, y0]);
  I.top = y0 + H;
  front(I, d, x0, W, y0, H, 0, c, () => 0);
  I.wall('z', 0.07, 0, D, y0, y0 + H, 0.16, [0.95, 0.9, 0.88], [], 0, 1.9, 1);
  I.wall('z', W - 0.07, 0, D, y0, y0 + H, 0.16, [0.95, 0.9, 0.88], [], 0, 1.9, 1);
  I.wall('x', D - 0.07, 0, W, y0, y0 + H, 0.16, lin('#31473f'), [], 1, 3, 1);
  for (let i = 0; i < 4; i++)
    I.b(0, W, y0 + H - 0.24, y0 + H, (D * (i + 0.5)) / 4 - 0.09, (D * (i + 0.5)) / 4 + 0.09, 14, [0.8, 0.7, 0.65], 1.2);
  // counter at the back with shelves and a menu board, tables by the windows
  const cz = D - 2.3,
    cw = min(W * 0.62, 5),
    c0 = X < W / 2 ? W - cw - 0.3 : 0.3;
  I.b(c0, c0 + cw, y0, y0 + 1.02, cz, cz + 0.62, 14, [1.05, 0.95, 0.9], 1.1, 1);
  I.b(c0 - 0.05, c0 + cw + 0.05, y0 + 1.02, y0 + 1.08, cz - 0.06, cz + 0.68, 11, [1.2, 1.2, 1.2], 1);
  I.put('CashRegister_01', c0 + 0.55, y0 + 1.08, cz + 0.3, 0, 0.75, 0);
  for (let i = 0; i < 3; i++) {
    const y = y0 + 1.25 + i * 0.42;
    I.b(c0 + 0.2, c0 + cw - 0.2, y, y + 0.04, D - 0.4, D - 0.14, 14, [1, 0.9, 0.85], 1);
    for (let k = 0; k < cw * 4.5; k++) {
      const x = c0 + 0.3 + r() * (cw - 0.6),
        h = 0.1 + r() * 0.16,
        q = lin(['#c9a24a', '#7a2f2a', '#2f5a4a', '#e7dfcc', '#8a5a32', '#35506b'][(r() * 6) | 0]);
      I.b(x, x + 0.06 + r() * 0.05, y + 0.04, y + 0.04 + h, D - 0.33, D - 0.24, 21, q);
    }
  }
  I.b(
    c0 + cw * 0.2,
    c0 + cw * 0.8,
    y0 + 2.62,
    y0 + 3.25 < y0 + H - 0.3 ? y0 + 3.25 : y0 + H - 0.3,
    D - 0.2,
    D - 0.16,
    21,
    [0.02, 0.025, 0.022],
  );
  for (let z = 1.5; z < cz - 1.6; z += 2.1)
    for (const x of [1.25, W - 1.25, ...(W > 9 ? [W / 2] : [])]) {
      if (abs(x - X) < 1.25 && z < 3.4) continue;
      I.put('coffee_table_round_01', x, y0, z, 0, 0.62);
      I.b(x - 0.035, x + 0.035, y0, y0 + 0.72, z - 0.035, z + 0.035, 21, [0.05, 0.05, 0.05]);
      I.b(x - 0.36, x + 0.36, y0 + 0.72, y0 + 0.75, z - 0.36, z + 0.36, 14, [1.1, 1, 0.95], 0.9, 1);
      for (const s of [-1, 1]) {
        I.put('dining_chair_02', x + s * 0.62, y0, z, (-s * PI) / 2, 0.95);
        I.seat.push([x + s * 0.56, z, (-s * PI) / 2, y0]);
      }
      I.b(x - 0.03, x + 0.03, y0 + 0.75, y0 + 0.87, z - 0.03, z + 0.03, 21, [0.75, 0.72, 0.68]);
    }
  I.put('potted_plant_02', W - 0.55, y0, 0.65, 0, 1);
  I.put('potted_plant_02', 0.55, y0, D - 0.8, 0, 1.1);
  I.put('CoffeeCart_01', c0 + cw - 0.9 > W - 1.3 ? c0 + 0.2 : W - 1.2, y0, cz - 1.9, r() < 0.5 ? 0.4 : -0.3, 0.8);
  for (let i = 0; i < 3; i++)
    for (const x of [W * 0.28, W * 0.72]) {
      const z = (D * (i + 0.7)) / 3.4;
      I.b(x - 0.008, x + 0.008, y0 + 2.55, y0 + H, z - 0.008, z + 0.008, 21, [0.03, 0.03, 0.03]);
      I.shade(x, y0 + 2.36, z);
    }
  I.lamps = I.lamps.slice(0, 7).map((l) => {
    l[3] = 2.4;
    return l;
  });
  I.stand.push([c0 + cw * 0.5, cz + 1.15, PI, y0], [c0 + cw * 0.4, cz - 0.75, 0, y0]);
  I.put('fancy_picture_frame_02', 0.17, y0 + 1.6, D * 0.4, PI / 2, 1.4, 0);
  I.put('hanging_picture_frame_01', W - 0.17, y0 + 1.5, D * 0.5, -PI / 2, 1.3, 0);
}
function nave(I, d, x0, W, D, y0, X) {
  const r = I.r,
    H = cl(d.H * 0.82, 6, 15),
    aw = W > 11 ? W * 0.22 : 0,
    pl = lin('#e8e2d3'),
    st = [1.2, 1.18, 1.12];
  I.room = 0;
  I.q([0, y0, D], [W, y0, D], [W, y0, 0], [0, y0, 0], 9, [0.95, 0.9, 0.85], 2.4);
  I.b(W / 2 - 0.85, W / 2 + 0.85, y0, y0 + 0.012, 0, D - 3.4, 15, [0.6, 0.28, 0.3], 0.8);
  I.flat.push([0, 0, W, D, y0, y0]);
  I.top = y0 + H;
  front(I, d, x0, W, y0, H, 0, pl, () => 0);
  const n = max(3, round((D - 5) / 4.2)),
    bay = (D - 4.5) / n;
  for (const s of [0, 1]) {
    const wx = s ? W - 0.07 : 0.07,
      hs = [];
    for (let i = 0; i < n; i++)
      hs.push([2.2 + bay * (i + 0.5) - 0.75, 2.2 + bay * (i + 0.5) + 0.75, y0 + 1.9, y0 + min(H * 0.62, 7.5)]);
    I.wall('z', wx, 0, D, y0, y0 + H * (aw ? 0.7 : 1), 0.16, pl, hs, 1, 4, 1);
    for (const h of hs) glassPane(I, wx, h, s);
  }
  I.wall('x', D - 0.07, 0, W, y0, y0 + H, 0.16, pl, [[W / 2 - 1.1, W / 2 + 1.1, y0 + 3.4, y0 + min(H * 0.8, 9.5)]], 1, 4, 0);
  I.wins.push([W / 2 - 1.1, W / 2 + 1.1, y0 + 3.4, y0 + min(H * 0.8, 9.5), 1, 0]);
  stained(I, W / 2 - 1.1, W / 2 + 1.1, y0 + 3.4, y0 + min(H * 0.8, 9.5), D - 0.05);
  // columns, arches and a pointed vault
  const vt = (xa, xb, ya, rise) => {
      const k = 10;
      for (let i = 0; i < k; i++) {
        const t0 = i / k,
          t1 = (i + 1) / k,
          f = (t) => ya + rise * (1 - pow(abs(t * 2 - 1), 1.7)),
          p = (t) => xa + (xb - xa) * t;
        I.q([p(t0), f(t0), 0], [p(t1), f(t1), 0], [p(t1), f(t1), D], [p(t0), f(t0), D], 1, [1.25, 1.23, 1.18], 4);
      }
    },
    pow = Math.pow;
  if (aw) {
    const y2 = y0 + H * 0.7;
    vt(aw, W - aw, y0 + H * 0.78, H * 0.22);
    vt(0, aw, y2 - 0.9, 0.9);
    vt(W - aw, W, y2 - 0.9, 0.9);
    for (const x of [aw, W - aw]) {
      I.b(x - 0.28, x + 0.28, y0 + H * 0.56, y0 + H * 0.8, 0, D, 1, pl, 4);
      for (let i = 0; i <= n; i++) {
        const z = 2.2 + bay * i,
          R = 0.3;
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * 2 * PI,
            b = ((k + 1) / 12) * 2 * PI;
          I.q(
            [x + cos(a) * R, y0 + 0.5, z + sin(a) * R],
            [x + cos(b) * R, y0 + 0.5, z + sin(b) * R],
            [x + cos(b) * R * 0.88, y0 + H * 0.5, z + sin(b) * R * 0.88],
            [x + cos(a) * R * 0.88, y0 + H * 0.5, z + sin(a) * R * 0.88],
            11,
            st,
            2,
          );
        }
        I.b(x - 0.42, x + 0.42, y0, y0 + 0.5, z - 0.42, z + 0.42, 11, st, 1.5, 1);
        I.b(x - 0.44, x + 0.44, y0 + H * 0.5, y0 + H * 0.56, z - 0.44, z + 0.44, 21, lin('#cdb06a'));
      }
    }
  } else vt(0, W, y0 + H * 0.78, H * 0.22);
  for (let z = 3; z < D - 6; z += 1.02)
    for (const [p, q] of aw
      ? [
          [aw + 0.5, W / 2 - 0.95],
          [W / 2 + 0.95, W - aw - 0.5],
        ]
      : [
          [0.5, W / 2 - 0.95],
          [W / 2 + 0.95, W - 0.5],
        ]) {
      I.b(p, q, y0 + 0.4, y0 + 0.46, z, z + 0.42, 14, [1, 0.9, 0.85], 1.2);
      I.b(p, q, y0 + 0.1, y0 + 0.95, z - 0.05, z, 14, [1, 0.9, 0.85], 1.2);
      for (const e of [p, q - 0.06]) I.b(e, e + 0.06, y0, y0 + 1, z - 0.06, z + 0.46, 14, [0.9, 0.8, 0.75], 1.2);
      I.box.push([p, z - 0.05, q, z + 0.42, y0, y0 + 0.95]);
      if (I.seat.length < 9 && r() < 0.3) I.seat.push([p + 0.5 + r() * (q - p - 1), z + 0.16, 0, y0]);
    }
  const zs = D - 4.2;
  for (let i = 0; i < 3; i++) {
    I.b(1, W - 1, y0 + i * 0.16, y0 + (i + 1) * 0.16, zs + i * 0.36, D - 0.1, 11, st, 1.8);
    I.flat.push([1, zs + i * 0.36, W - 1, D, y0 + (i + 1) * 0.16, y0 + (i + 1) * 0.16]);
  }
  const ya = y0 + 0.48;
  I.b(W / 2 - 1.3, W / 2 + 1.3, ya, ya + 0.98, D - 2, D - 1.2, 11, [1.4, 1.38, 1.32], 1.2, 1);
  I.b(W / 2 - 1.4, W / 2 + 1.4, ya + 0.98, ya + 1.04, D - 2.1, D - 1.1, 21, WH);
  I.put('brass_candleholders', W / 2 - 0.7, ya + 1.04, D - 1.6, 0, 0.5, 0);
  I.put('brass_candleholders', W / 2 + 0.7, ya + 1.04, D - 1.6, 0, 0.5, 0);
  for (let i = 0; i < 6; i++) {
    const z = (D * ((i % 3) + 0.7)) / 3.6,
      x = i < 3 ? W * 0.33 : W * 0.67;
    I.b(x - 0.01, x + 0.01, y0 + H * 0.46, y0 + H * 0.9, z - 0.01, z + 0.01, 21, [0.05, 0.04, 0.03]);
    I.shade(x, y0 + H * 0.42, z);
  }
  I.lamps = I.lamps.slice(0, 7).map((l) => {
    l[3] = 7;
    return l;
  });
  I.stand.push([W / 2 + 2.2, zs + 1.4, PI, ya]);
}
const SG = ['#123a8c', '#8c1220', '#1c6a3a', '#c98a18', '#5a2a80', '#d8d0b0'].map(lin);
// one leaded window as a single pane; the pattern is drawn in the shader
function pane(I, A, B, C, D, w, h) {
  const s = I.r();
  I.q(A, B, C, D, 22, [w, h, s], 1);
  const n = I.U.length;
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 0],
    [1, 1],
    [0, 1],
  ].forEach((t, k) => {
    I.U[n - 24 + k * 4] = t[0];
    I.U[n - 23 + k * 4] = t[1];
  });
}
function glassPane(I, x, [z0, z1, y0, y1]) {
  pane(I, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], z1 - z0, y1 - y0);
}
function stained(I, a, b, u, v, z) {
  pane(I, [a, u, z], [b, u, z], [b, v, z], [a, v, z], b - a, v - u);
}

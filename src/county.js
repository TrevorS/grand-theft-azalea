// The rest of Chatham County: Tybee, Pooler, the airport, the port and the marsh between. Ground from elevation, land cover and the
// aerial photo; 185,000 buildings merged from five footprint sets; the main roads, joined to the south side's street network.
import * as THREE from 'three';
import { LITE, lose } from './lean.js';
import { patch, U, b64 } from './world.js';
import { vin, roadMat } from './south.js';
const { min, max, abs, floor, ceil, sin, cos, atan2, hypot, PI, sqrt, sign, round } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  lp = (a, b, t) => a + (b - a) * t,
  h1 = (n) => {
    const s = sin(n * 127.1) * 43758.5453;
    return s - floor(s);
  };
const SPEED = [6, 10.5, 11, 7, 13.5, 11, 16.5, 12, 18, 13, 21, 15, 26, 17],
  BLK = [-1700, -3060, 1300, 780]; // the old map's own surroundings, x and z

// ---------------------------------------------------------------- its roads, added to the street network before the lanes are laid
export function joinCounty(A, X) {
  const ns = b64(X.n, Int32Array),
    em = b64(X.e, Int32Array),
    ew = b64(X.w, Uint8Array),
    pt = b64(X.p, Int16Array),
    hs = b64(X.h, Int16Array),
    ct = b64(X.ct, Uint8Array),
    mph = b64(X.mph, Uint8Array),
    base = A.n.length;
  A.county = A.e.length;
  for (let i = 0; i < ns.length; i += 2) A.n.push([ns[i] / 20, ns[i + 1] / 20, 0]);
  let q = 0,
    h = 0;
  for (let i = 0; i < ew.length; i++) {
    const [a, b, c, nm, f] = em.subarray(i * 5, i * 5 + 5),
      hc = f & 15,
      p = [];
    let x = A.n[base + a][0],
      v = A.n[base + a][1];
    for (let k = 0; k < c; k++) {
      x += pt[q++] / 20;
      v += pt[q++] / 20;
      p.push([x, v]);
    }
    const e = {
      a: base + a,
      b: base + b,
      p,
      n: X.names[nm] || '',
      hc,
      k: hc >= 12 ? 4 : hc >= 10 ? 3 : hc >= 6 ? 2 : hc >= 4 ? 1.5 : 1,
      w: ew[i] / 10,
      o: (f >> 4) & 1,
      l: (f >> 5) & 7,
      v: SPEED[hc],
      s: 1,
      cty: 1,
      mo: [6, 6],
      ct: [ct[i] & 3, ct[i] >> 2],
      mph: mph[i],
    };
    if (mph[i]) e.v = max(e.v * 0.6, mph[i] * 0.447 * (e.k >= 2 ? 1.04 : 0.98));
    if ((f >> 8) & 1) {
      e.h = [];
      for (let k = 0; k < c; k++) e.h.push(hs[h++] / 100 - 12);
    }
    A.e.push(e);
  }
  const at = new Map();
  A.e.forEach((e, i) => {
    if (i < A.county) for (const n of [e.a, e.b]) if (e.s) at.set(n, e);
  });
  const open = new Set();
  for (const [c, s] of X.link) {
    const j = A.base + s,
      t = at.get(j);
    if (!t) continue;
    const P = [A.n[j], A.n[base + c]],
      f = t.b === j || !t.o;
    open.add(j);
    A.e.push({
      ...{ n: t.n, hc: t.hc, k: t.k, w: t.w, l: t.l, o: t.o, v: t.v, mph: t.mph },
      a: f ? j : base + c,
      b: f ? base + c : j,
      p: (f ? P : P.reverse()).map((q) => [q[0], q[1]]),
      s: 1,
      cty: 1,
      j: 1,
      mo: [0.5, 0.5],
      ct: [0, 0],
    });
  }
  A.cut = A.cut.filter((c) => !open.has(c));
}

const WALL = `
  float hash1(float n){return fract(sin(n*127.1)*43758.5453);}
  vec3 bcol(vec2 q,float W,float H,float kind,float seed,vec3 roof,float isR,float d,out float em){
    seed=floor(seed*16.+.5);em=0.;float a=hash1(seed),b=hash1(seed+3.),fw=max(fwidth(q.x),fwidth(q.y));
    if(isR>.5){float r=kind<1.5||kind>3.5&&kind<6.5||kind>7.5&&kind<8.5?1.:0.;vec3 c=roof*(.86+.2*fract(floor(q.y*3.)*.37+a));if(r<.5)c=mix(c,vec3(.5),.12);return c;}
    vec3 w=a<.34?vec3(.62,.6,.55):a<.5?vec3(.5,.47,.4):a<.62?vec3(.38,.4,.41):a<.74?vec3(.32,.38,.43):a<.84?vec3(.55,.5,.36):vec3(.32,.13,.09);
    if(kind>1.5&&kind<2.5)w=a<.4?vec3(.46,.41,.33):a<.7?vec3(.52,.5,.47):vec3(.34,.15,.1);
    if(kind>2.5&&kind<3.5)w=a<.6?vec3(.6,.6,.58):vec3(.42,.45,.48);
    if(kind>5.5&&kind<7.5)w=b<.6?vec3(.34,.14,.095):vec3(.58,.56,.52);
    if(kind>7.5&&kind<8.5)w*=.8;if(kind>8.5&&kind<9.5)w=a<.5?vec3(.42,.4,.37):vec3(.2,.26,.31);
    if(kind>9.5&&kind<10.5)return vec3(.2,.165,.125);if(kind>10.5&&kind<11.5)return vec3(.62,.62,.6);if(kind>11.5)return vec3(.2,.19,.18);
    float fl=kind>2.5&&kind<3.5?6.:3.05,cw=kind>2.5&&kind<3.5?9.:kind<1.5?3.1:2.7;vec2 g=vec2(q.x/cw,q.y/fl),f=fract(g),id=floor(g);
    float n=hash1(id.x*7.3+id.y*31.7+seed*13.),on=step(kind<1.5?.3:.12,n)*step(q.y,H-.5)*step(.4,H-1.6);
    vec2 lo=kind>8.5?vec2(.08,.14):kind>1.5&&kind<2.5?vec2(.12,.12):vec2(.33,.32),hi=kind>8.5?vec2(.92,.9):kind>1.5&&kind<2.5?vec2(.88,.72):vec2(.67,.8);
    vec2 aa=vec2(fw/cw,fw/fl);vec2 m=smoothstep(lo-aa,lo+aa,f)*(1.-smoothstep(hi-aa,hi+aa,f));float win=m.x*m.y*on;
    float far=smoothstep(.35,1.1,fw);win=mix(win,.3*(hi.x-lo.x)*(hi.y-lo.y)*3.,far);if(kind>2.5&&kind<3.5)win*=.35;
    float nr=1.-smoothstep(.02,.11,fw);vec3 c=w*(.92+.12*a);
    if(nr>.01&&kind<9.5){
      // up close: brick courses or lapped boards, white trim, sashes and shutters
      if(w.r>w.g*1.9){vec2 b=vec2(q.x/.21,q.y/.068);b.x+=.5*mod(floor(b.y),2.);vec2 e=fract(b);c*=mix(1.,mix(1.45,.84+.32*hash1(floor(b.x)*3.7+floor(b.y)*17.3),step(.05,e.x)*step(.14,e.y)),nr*(1.-smoothstep(.02,.05,fw)));}
      else if(kind<1.5||kind>3.5&&kind<5.5)c*=1.-.2*nr*(1.-smoothstep(0.,.22,fract(q.y/.18)))*(1.-smoothstep(.03,.07,fw));
      vec2 p=(f-lo)/(hi-lo),pd=vec2(.09,.055)/((hi-lo)*vec2(cw,fl));float trim=step(-pd.x,p.x)*step(p.x,1.+pd.x)*step(-pd.y*1.6,p.y)*step(p.y,1.+pd.y)*on;
      c=mix(c,w.r>w.g*1.9?vec3(.6,.57,.5):vec3(.74,.73,.69),trim*nr);
      if(kind<1.5&&b>.55){float sh=step(1.+pd.x,p.x)*step(p.x,1.42)+step(-.42,p.x)*step(p.x,-pd.x);c=mix(c,(b>.8?vec3(.03,.07,.06):vec3(.05,.06,.09))*(.75+.4*step(.4,fract(q.y/.07))),sh*step(0.,p.y)*step(p.y,1.)*on*nr);}
    }
    vec3 gs=mix(vec3(.05,.065,.08),vec3(.17,.22,.27),smoothstep(.2,.9,(f.y-lo.y)/(hi.y-lo.y)+hash1(n*31.)*.4-.2));c=mix(c,gs,win*.9);
    if(nr>.01&&kind<2.5){vec2 p=(f-lo)/(hi-lo);c=mix(c,vec3(.7,.69,.65),win*nr*max(step(abs(p.x-.5),.025),step(abs(p.y-.5),.022)));}
    if(kind<1.5&&W>0.){float dx=abs(q.x-W*.5),dr=step(dx,.5)*step(q.y,2.2),fr=step(dx,.66)*step(q.y,2.36);c=mix(c,vec3(.72,.71,.67),fr);vec3 dc=a<.3?vec3(.28,.05,.05):a<.6?vec3(.04,.12,.13):vec3(.14,.08,.04);c=mix(c,dc*(.8+.35*step(.12,abs(fract(q.y/1.05)-.5))),dr);win*=1.-fr;}
    float lit=step(.52,hash1(id.x*3.1+id.y*17.+seed*5.+floor(uTime/90.)*.01));em=win*lit*uNight;c*=.72+.28*smoothstep(0.,1.6,q.y);return c;}`;

export class County {
  constructor({ scene, J, L, B, map, land, land2, SO, D, gy, solids, LITE }) {
    Object.assign(this, { J, SO, D, solids, LITE, scene });
    [this.ua, this.ub, this.va, this.vb] = J.ext;
    this.z = b64(J.z, Uint8Array);
    this.w = J.dw;
    this.h = J.dh;
    this.L = L; // land cover, on the processor: canopy, marsh, water
    this.L2 = null;
    this.g = new THREE.Group();
    this.g.name = 'county';
    scene.add(this.g);
    this.map = map;
    this.fade = 1;
    this.C = new Map();
    this.trees = new Map();
    this.leaf = new Map();
    this.road = new Map();
    this.ground(map, land, land2);
    this.buildings(B);
    this.roads();
    this.kit();
  }
  // ---- where, how high, what kind of land
  in(x, z) {
    return x > this.ua + 150 && x < this.ub - 150 && -z > this.va + 150 && -z < this.vb - 150;
  }
  out(x, z) {
    const S = this.SO;
    if (x > S.u0 && x < S.u1 && z > 780 && -z > S.v0) return false;
    return !(x > BLK[0] && x < BLK[2] && z > BLK[1] && z < BLK[3]);
  }
  gr(x, z) {
    const a = clamp((x - this.ua) / 100 - 0.5, 0, this.w - 1.001),
      b = clamp((this.vb + z) / 100 - 0.5, 0, this.h - 1.001),
      i = a | 0,
      j = b | 0,
      f = a - i,
      g = b - j,
      Z = this.H,
      k = j * this.w + i;
    // the same two triangles the mesh draws
    return f + g < 1
      ? Z[k] + (Z[k + 1] - Z[k]) * f + (Z[k + this.w] - Z[k]) * g
      : Z[k + this.w + 1] + (Z[k + this.w] - Z[k + this.w + 1]) * (1 - f) + (Z[k + 1] - Z[k + this.w + 1]) * (1 - g);
  }
  land(x, z, c) {
    const i = clamp((((x - this.ua) / (this.ub - this.ua)) * 1536) | 0, 0, 1535),
      j = clamp((((this.vb + z) / (this.vb - this.va)) * 1536) | 0, 0, 1535);
    return this.L[(j * 1536 + i) * 4 + c] / 255;
  }
  y(x, z, ref) {
    const g = this.gr(x, z);
    const d = this.SO.deck(x, z, ref ?? g + 1);
    if (d && d.y > g - 0.8) return d.y + 0.03;
    if (x > 24000)
      for (const q of this.decks || []) {
        const dx = x - q.x,
          dz = z - q.z,
          a = dx * q.c - dz * q.s,
          b = dx * q.s + dz * q.c;
        if (a > q.b[0] && a < q.b[1] && b > q.b[2] && b < q.b[3] && (ref == null || ref > q.y - 1.6)) return q.y + 0.01;
      }
    return g + 0.02;
  }
  // the front door of whatever stands nearest: on its longest side towards the street
  door(x, z) {
    const { A, B, n } = this.B;
    let b = 1e9,
      f = -1;
    for (let i = -3; i < 4; i++)
      for (let j = -3; j < 4; j++)
        for (const q of this.cell.get(floor(x / 64) + i + 4096 * (floor(z / 64) + j)) || []) {
          if (q >= n || B[q * 4] < 9 || B[q * 4 + 1] < 7 || B[q * 4 + 2] < 3) continue;
          const d = hypot(A[q * 4] - x, A[q * 4 + 2] - z);
          if (d < b) {
            b = d;
            f = q;
          }
        }
    if (f < 0) return null;
    const X = A[f * 4],
      Z = A[f * 4 + 2],
      t = A[f * 4 + 3],
      r = this.D.nearest(X, -Z, 200),
      l = B[f * 4],
      w = B[f * 4 + 1],
      H = B[f * 4 + 2],
      to = r ? [r.x - X, -r.v - Z] : [0, 1];
    let N = [sin(t), cos(t)],
      s = N[0] * to[0] + N[1] * to[1] < 0 ? -1 : 1;
    N = [N[0] * s, N[1] * s];
    const a = [N[1], -N[0]],
      y = this.gr(X, Z);
    return {
      id: -1,
      name: '',
      o: [X - (a[0] * l) / 2 + (N[0] * w) / 2, y, Z - (a[1] * l) / 2 + (N[1] * w) / 2],
      a,
      n: N,
      L: l,
      dep: w,
      door: [l / 2 - 0.55, l / 2 + 0.55, 0.05, 2.3],
      holes: [],
      fh: min(3.1, H - 0.2),
      fl: max(1, round(H / 3.4)),
      H,
      kind: 'home',
      any: 1,
      seed: (f * 7919) | 0,
    };
  }
  // where grass must not stand: roads and buildings, on a 1 m grid
  keep(x0, z0, n) {
    const G = new Uint8Array(n * n),
      dot = (x, z, r) => {
        for (let j = max(0, floor(z - z0 - r)); j <= min(n - 1, z - z0 + r); j++)
          for (let i = max(0, floor(x - x0 - r)); i <= min(n - 1, x - x0 + r); i++)
            if (hypot(i + 0.5 + x0 - x, j + 0.5 + z0 - z) < r) G[j * n + i] = 1;
      };
    for (const q of new Set([
      floor(x0 / 1024) + ',' + floor(z0 / 1024),
      floor((x0 + n) / 1024) + ',' + floor(z0 / 1024),
      floor(x0 / 1024) + ',' + floor((z0 + n) / 1024),
      floor((x0 + n) / 1024) + ',' + floor((z0 + n) / 1024),
    ]))
      for (const { e, T, a, b } of this.rk.get(q) || [])
        for (let i = a; i < b; i++) {
          const p = T[i],
            q = T[i + 1],
            l = hypot(q[0] - p[0], q[1] - p[1]) || 1;
          if (p[0] < x0 - l - 20 || p[0] > x0 + n + l + 20 || -p[1] < z0 - l - 20 || -p[1] > z0 + n + l + 20) continue;
          for (let s = 0; s <= l; s += 1.5) dot(p[0] + ((q[0] - p[0]) * s) / l, -(p[1] + ((q[1] - p[1]) * s) / l), e.w / 2 + 1.3);
        }
    for (let a = 0; a <= 2; a++)
      for (let b = 0; b <= 2; b++)
        for (const o of this.near(x0 + a * 64, z0 + b * 64)) {
          if (!o.o) {
            dot(o.x, o.z, o.r + 0.4);
            continue;
          }
          const [x, z, c, s, h, w] = o.o;
          for (let u = -h; u <= h + 0.9; u += 1)
            for (let v = -w; v <= w + 0.9; v += 1) dot(x + c * min(u, h) - s * min(v, w), z + s * min(u, h) + c * min(v, w), 0.9);
        }
    if (this.bare(x0 + n / 2, z0 + n / 2)) G.fill(1);
    return G;
  }
  // the airfield is kept clear
  bare(x, z) {
    let B = this._b;
    if (!B) {
      B = this._b = new Set();
      const A = this.J.air,
        line = (P, w) => {
          for (let i = 1; i < P.length; i++) {
            const l = hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) || 1;
            for (let s = 0; s <= l; s += 15)
              for (let o = -w; o <= w; o += 15) {
                const a = (P[i][0] - P[i - 1][0]) / l,
                  b = (P[i][1] - P[i - 1][1]) / l;
                B.add(floor((P[i - 1][0] + a * s + b * o) / 20) + 4096 * floor(-(P[i - 1][1] + b * s - a * o) / 20));
              }
          }
        };
      for (const r of A.runway) line(r[2], 130);
      for (const t of A.taxi) line(t, 45);
      for (const p of A.apron) line([...p, p[0]], 60);
    }
    return B.has(floor(x / 20) + 4096 * floor(z / 20));
  }
  // buildings, open water and the old map's border
  push(x, z, r, fy) {
    const [a, b, c, d] = BLK,
      e = r + 0.5;
    if (x > a - e && x < c + e && z > b - e && z < d + e) {
      const q = [x - a + e, c + e - x, z - b + e, d + e - z],
        m = min(...q),
        i = q.indexOf(m);
      return i < 2
        ? { x: i ? c + e : a - e, z, nx: i ? 1 : -1, nz: 0 }
        : { x, z: i > 2 ? d + e : b - e, nx: 0, nz: i > 2 ? 1 : -1 };
    }
    if (!this.in(x, z)) {
      const X = clamp(x, this.ua + 151, this.ub - 151),
        Z = clamp(z, -this.vb + 151, -this.va - 151);
      return { x: X, z: Z, nx: sign(X - x), nz: sign(Z - z) };
    }
    const f = fy ?? this.gr(x, z) + 1,
      k = this.SO.deck(x, z, f, 1.4);
    if (k && abs(k.y - f) < 2) {
      if (k.y - this.gr(x, z) > 1.6) {
        const lim = k.e.w / 2 + 0.4 - r;
        if (abs(k.o) > lim) {
          const s = sign(k.o),
            n = this.SO.deck(x + k.t[1] * s * 1.6, z + k.t[0] * s * 1.6, f, 0);
          if (!n || n.e === k.e)
            return { x: k.px + k.t[1] * lim * s, z: -(k.pv - k.t[0] * lim * s), nx: -k.t[1] * s, nz: -k.t[0] * s };
        }
      }
      return null;
    }
    if (this.land(x, z, 2) > 0.62 && !(f > -8.5 && x > 24000 && this.y(x, z, f) > -7.6)) {
      const E = 40,
        gx = this.land(x - E, z, 2) - this.land(x + E, z, 2),
        gz = this.land(x, z - E, 2) - this.land(x, z + E, 2),
        l = hypot(gx, gz);
      if (l > 0.02) return { x: x + (gx / l) * 0.4, z: z + (gz / l) * 0.4, nx: gx / l, nz: gz / l };
    }
    return null;
  }
  near(x, z) {
    const k = floor(x / 64) + 4096 * floor(z / 64);
    let L = this.C.get(k);
    if (L) return L;
    L = [];
    const B = this.B,
      Q = this.cell;
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++)
        for (const i of Q.get(floor(x / 64) + a + 4096 * (floor(z / 64) + b)) || []) {
          if (i < B.n) {
            const t = B.A[i * 4 + 3];
            if (B.B[i * 4] * B.B[i * 4 + 1] < 10) continue;
            L.push({ o: [B.A[i * 4], B.A[i * 4 + 2], cos(t), -sin(t), B.B[i * 4] / 2, B.B[i * 4 + 1] / 2], h: B.B[i * 4 + 2] });
          } else {
            const p = this.P[i - B.n];
            if (p.k === 10) continue;
            for (let j = 0; j < p.q.length; j++) {
              const c = p.q[j],
                d = p.q[(j + 1) % p.q.length],
                l = hypot(d[0] - c[0], d[1] - c[1]) || 1;
              L.push({
                o: [(c[0] + d[0]) / 2, -(c[1] + d[1]) / 2, (d[0] - c[0]) / l, -(d[1] - c[1]) / l, l / 2, 0.2],
                h: p.h,
              });
            }
          }
        }
    for (const o of this.extra || []) {
      const X = o.o ? o.o[0] : o.x,
        Z = o.o ? o.o[1] : o.z;
      if (abs(X - x) < 90 && abs(Z - z) < 90) L.push(o);
    }
    if (this.C.size > 400) this.C.clear();
    this.C.set(k, L);
    return L;
  }
  // ---- the ground, in blocks of 3.2 km
  ground(map, land, land2) {
    const { w, h, ua, vb } = this,
      H = (this.H = new Float32Array(w * h));
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = ua + (i + 0.5) * 100,
          z = -vb + (j + 0.5) * 100,
          y = (this.z[j * w + i] - 16) / 8 - 12,
          wt = this.land(x, z, 2),
          m = this.land(x, z, 1);
        H[j * w + i] = lp(lp(y, max(-11.4, min(y, -11.1)), m), -13.1, clamp(wt * 1.6 - 0.3, 0, 1));
      }
    const M = (this.gm = patch(
      Object.assign(new THREE.MeshStandardMaterial({ map, roughness: 0.95 }), { userData: { k: 'cgr' } }),
      (s) => {
        s.uniforms.tLa = { value: land };
        s.uniforms.tLb = { value: land2 };
        s.uniforms.uHole = { value: new THREE.Vector4(this.SO.u0, 780, this.SO.u1, -this.SO.v0) };
        s.uniforms.uBlk = { value: new THREE.Vector4(...BLK) };
        vin(s, '', '');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D tLa,tLb;uniform vec4 uHole,uBlk;')
          .replace(
            '#include <map_fragment>',
            `
  vec2 P=vW.xz;if((P.x>uHole.x&&P.x<uHole.z&&P.y>uHole.y&&P.y<uHole.w)||(P.x>uBlk.x&&P.x<uBlk.z&&P.y>uBlk.y&&P.y<uBlk.w))discard;
  vec2 p=vec2(P.x,-P.y);float d=distance(vW,cameraPosition),nr=1.-smoothstep(60.,420.,d),n1=fb(p*.021),n2=fb(p*.19),n3=vn(p*1.7);
  vec3 ph=texture2D(map,vMapUv).rgb,la=texture2D(tLa,vMapUv).rgb,lb=texture2D(tLb,vMapUv).rgb;float lum=dot(ph,vec3(.3,.59,.11));
  vec3 far=mix(vec3(lum),ph,1.5)*.5;float tr=la.r,mr=smoothstep(.35,.65,la.g+(n2-.5)*.35),wt=smoothstep(.42,.6,la.b+(n2-.5)*.16);
  float sd=max(smoothstep(.25,.6,lb.g+(n2-.5)*.3),(1.-smoothstep(-11.9,-11.2,vW.y))*step(24000.,p.x)*(1.-mr));
  vec3 grass=mix(vec3(.055,.085,.024),vec3(.16,.17,.06),clamp(n2*.9+lum*1.1-.1,0.,1.))*(.75+.5*n1);grass=mix(grass,vec3(.05,.045,.03)*(.7+.8*n3),smoothstep(.35,.8,tr)*.7);
  float cl=1.-smoothstep(14.,90.,d);vec4 tg=mtl(p/2.3,4.),tc=mtl(p/2.6,3.);grass*=mix(1.,dt(tg,.244),cl*.85);grass=mix(grass,vec3(.2,.17,.1)*(.7+.6*n3),smoothstep(.62,.8,fb(p*.31+9.))*.5*cl);vec3 pave=vec3(.15,.148,.142)*(.75+.5*n2);vec3 sand=vec3(.55,.49,.38)*(.86+.22*n2)*(.94+.1*n3)*mix(1.,dt(tc,.092),.45*cl)*(1.-.1*cl*smoothstep(.4,.6,vn(vec2(p.x*1.1+p.y*.4,p.y*3.1))));
  vec3 nc=mix(grass,pave,smoothstep(.5,.9,lb.r)*step(lum,.75));nc=mix(nc,sand,sd);
  vec3 sp=mix(vec3(.12,.15,.045),vec3(.33,.31,.12),clamp(.1+.8*n1+.3*n2,0.,1.))*(.6+.6*vn(vec2(p.x*2.1,p.y*1.3)));nc=mix(nc,sp,mr);
  vec3 c=mix(mix(far,sand*.9,sd*.6),mix(nc,nc*(.5+1.1*lum*2.),.35),nr*.86);c=mix(c,mix(far,sp,.45),mr*(1.-nr));gBump=n3*.02*nr+tg.a*.02*cl*(1.-sd);gRo=.95;gEm=vec3(0.);
  if(wt>.01){float sea=smoothstep(23000.,26500.,p.x),h=vn(p*.12+uTime*vec2(.22,.1))+.6*vn(p*.37-uTime*vec2(.2,.3))+.3*vn(p*1.7+uTime*.5)*nr;vec3 w=mix(vec3(.05,.055,.042),vec3(.035,.062,.066),sea)*(.8+.4*n1);
   float sw=sin(p.x*.09+fb(p*.02)*9.+uTime*.55),fo=sea*(1.-smoothstep(.5,.78,la.b))*smoothstep(.55,.95,sw)*smoothstep(.3,.6,n2+.15);w=mix(w,vec3(.72,.75,.74),fo*.85);c=mix(c,w,wt);gRo=mix(gRo,.17+.5*fo,wt);gBump=mix(gBump,h*.05*(1.-smoothstep(40.,900.,d)),wt);}
  c*=1.-uWet*.28*(1.-wt);diffuseColor.rgb=c;`,
          );
      },
    ));
    this.gb = [];
    const S = 32;
    for (let bj = 0; bj < h - 1; bj += S)
      for (let bi = 0; bi < w - 1; bi += S) {
        const nx = min(S, w - 1 - bi),
          ny = min(S, h - 1 - bj),
          x0 = ua + (bi + 0.5) * 100,
          z0 = -vb + (bj + 0.5) * 100,
          x1 = x0 + nx * 100,
          z1 = z0 + ny * 100;
        const inside = (a, b, c, d) => x0 > a && x1 < c && z0 > b && z1 < d;
        if (inside(this.SO.u0, 780, this.SO.u1, -this.SO.v0) || inside(...BLK)) continue;
        const P = [],
          V = [],
          I = [];
        for (let j = 0; j <= ny; j++)
          for (let i = 0; i <= nx; i++) {
            const x = x0 + i * 100,
              z = z0 + j * 100;
            P.push(x, H[(bj + j) * w + bi + i], z);
            V.push((x - ua) / (this.ub - ua), 1 - (z + vb) / (vb - this.va));
            if (i && j) {
              const k = j * (nx + 1) + i,
                q = nx + 1;
              I.push(k - q - 1, k - 1, k - q, k - q, k - 1, k);
            }
          }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2));
        g.setIndex(I);
        g.computeVertexNormals();
        const o = new THREE.Mesh(g, M);
        o.receiveShadow = true;
        o.matrixAutoUpdate = false;
        this.gb.push(o);
        this.g.add(o);
      }
  }
  // ---- buildings: one little house of 14 triangles, dressed 173,000 ways, and the big ones to their real outline
  buildings(buf) {
    const hd = new Uint32Array(buf, 0, 4),
      n = hd[0];
    let o = 16;
    const p = new Int16Array(buf, o, n * 2);
    o += n * 4;
    const c = new Uint16Array(buf, o, n);
    o += n * 2;
    const u8 = () => {
        const a = new Uint8Array(buf, o, n);
        o += n;
        return a;
      },
      l = u8(),
      w = u8(),
      t = u8(),
      h = u8(),
      k = u8();
    const A = new Float32Array(n * 4),
      B = new Float32Array(n * 4),
      C = new Uint8Array(n * 4),
      G = new Map(),
      cell = (this.cell = new Map()),
      put = (m, q, i) => {
        const a = m.get(q);
        a ? a.push(i) : m.set(q, [i]);
      },
      S = this.SO,
      key = (x, z) => {
        if (x > S.u0 && x < S.u1 && z > 780 && -z > S.v0) return 's' + floor((x - S.u0) / 1024) + '_' + floor((z + S.v1) / 1024);
        return floor(x / 2048) + ',' + floor(z / 2048);
      },
      rgb = (v) => [((v >> 11) & 31) * 8.2, ((v >> 5) & 63) * 4.05, (v & 31) * 8.2],
      gh = (x, z) => (this.out(x, z) ? this.gr(x, z) : z > 780 ? S.coarse(x, z) - 0.4 : this.gr(x, z));
    // places built by hand stand in for their footprints
    const lm = this.J.lm,
      mine = [
        [lm.tybee, 42],
        [lm.fort, 150],
        [lm.pier, 75],
        [lm.cockspur, 20],
        [lm.bloody, 20],
      ],
      taken = (x, z) => mine.some(([q, r]) => hypot(q[0] - x, q[1] + z) < r);
    for (let i = 0; i < n; i++) {
      const x = p[i * 2],
        z = -p[i * 2 + 1];
      if (taken(x, z)) {
        A[i * 4] = 1e6;
        continue;
      }
      A[i * 4] = x;
      A[i * 4 + 1] = gh(x, z);
      A[i * 4 + 2] = z;
      A[i * 4 + 3] = (t[i] / 255) * PI;
      B[i * 4] = (l[i] / 16) ** 2;
      B[i * 4 + 1] = (w[i] / 16) ** 2;
      B[i * 4 + 2] = h[i] / 2;
      B[i * 4 + 3] = k[i];
      const q = rgb(c[i]);
      C.set(q, i * 4);
      put(G, key(x, z), i);
      put(cell, floor(x / 64) + 4096 * floor(z / 64), i);
    }
    this.B = { n, A, B };
    // the shape: walls, two long slopes, two ends
    const P = [],
      N = [],
      T = [],
      tri = (v, nn, f) => {
        for (const q of v) {
          P.push(...q);
          N.push(...nn);
          T.push(f);
        }
      },
      quad = (a, b, c2, d, nn, f) => tri([a, b, c2, a, c2, d], nn, f);
    quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5], [0, 0, 1], 0);
    quad([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5], [0, 0, -1], 0);
    quad([0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5], [1, 0, 0], 0);
    quad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5], [-1, 0, 0], 0);
    quad([-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 2, 0], [-0.5, 2, 0], [0, 0, 1], 1);
    quad([0.5, 1, -0.5], [-0.5, 1, -0.5], [-0.5, 2, 0], [0.5, 2, 0], [0, 0, -1], 1);
    tri(
      [
        [0.5, 1, 0.5],
        [0.5, 1, -0.5],
        [0.5, 2, 0],
      ],
      [1, 0, 0],
      2,
    );
    tri(
      [
        [-0.5, 1, -0.5],
        [-0.5, 1, 0.5],
        [-0.5, 2, 0],
      ],
      [-1, 0, 0],
      2,
    );
    const pa = new THREE.Float32BufferAttribute(P, 3),
      na = new THREE.Float32BufferAttribute(N, 3),
      ta = new THREE.Float32BufferAttribute(T, 1);
    const body = (s, V) => {
      vin(s, V[0], V[1]);
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', V[2]);
      s.fragmentShader = s.fragmentShader
        .replace('vec3 gEm;', 'vec3 gEm;\n' + WALL)
        .replace(
          '#include <map_fragment>',
          'float em;float dd=distance(vW,cameraPosition);diffuseColor.rgb=bcol(vQ.xy,vQ.z,vQ.w,vK.x,vK.y,vC,vK.z,dd,em);gEm=vec3(1.,.72,.4)*em*1.1;gRo=.82;gBump=0.;',
        );
    };
    const m = patch(
      Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), {
        userData: { ch: 1, k: 'cbx' },
      }),
      (s) =>
        body(s, [
          'attribute float aT;attribute vec4 iA,iB;attribute vec3 iC;varying vec4 vQ;varying vec3 vK;varying vec3 vC;',
          `transformed=bP;vW=transformed;vQ=vec4((abs(normal.x)>.5?position.z*iB.y:position.x*iB.x)+iB.x*.5,position.y>.5?(position.y>1.5?iB.z:bE):0.,abs(normal.x)>.5?-1.:iB.x,bE);vK=vec3(iB.w,fract(iA.x*.137+iA.z*.713)*91.,aT>1.5?(bI>0.?1.:0.):aT);vC=pow(iC,vec3(2.2))*.8;`,
          `float kn=iB.w,pit=(kn<1.5||(kn>3.5&&kn<6.5)||(kn>7.5&&kn<8.5))?1.:0.,sd0=fract(iA.x*.317+iA.z*.171);float ri=pit*min(iB.y*(kn>5.5&&kn<6.5?.62:kn>4.5&&kn<5.5?.12:.3),iB.z*.45),bE=iB.z-ri,bI=(kn>.5&&kn<1.5||kn>3.5&&kn<4.5&&sd0>.5)?min(.5,.5*iB.y/iB.x):0.;
  vec3 bL=vec3(position.x*iB.x,position.y<.5?-1.6:position.y<1.5?bE:iB.z,position.z*iB.y);if(position.y>1.5)bL.x*=1.-2.*bI;if(aT>.5&&aT<1.5&&position.y<1.5&&pit>.5){bL.z*=1.+.7/iB.y;}
  vec3 bN=normal;if(aT>.5&&aT<1.5)bN=normalize(vec3(0.,iB.y*.5,normal.z*ri));if(aT>1.5&&bI>0.)bN=normalize(vec3(normal.x*ri,bI*iB.x,0.));if(aT>.5&&pit<.5)bN=vec3(0.,1.,0.);
  float bc=cos(iA.w),bs=sin(iA.w);mat3 bR=mat3(bc,0.,-bs,0.,1.,0.,bs,0.,bc);vec3 bP=bR*bL+iA.xyz;vec3 objectNormal=bR*bN;`,
        ]),
    );
    this.bt = [];
    for (const [q, L] of G) {
      // small sheds last, so a far block can leave them out
      L.sort((a, b) => B[b * 4] * B[b * 4 + 1] - B[a * 4] * B[a * 4 + 1]);
      const a = new Float32Array(L.length * 4),
        b = new Float32Array(L.length * 4),
        cc = new Uint8Array(L.length * 3);
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9,
        big = 0;
      L.forEach((i, j) => {
        for (let e = 0; e < 4; e++) {
          a[j * 4 + e] = A[i * 4 + e];
          b[j * 4 + e] = B[i * 4 + e];
        }
        cc.set(C.subarray(i * 4, i * 4 + 3), j * 3);
        x0 = min(x0, a[j * 4]);
        x1 = max(x1, a[j * 4]);
        z0 = min(z0, a[j * 4 + 2]);
        z1 = max(z1, a[j * 4 + 2]);
        if (b[j * 4] * b[j * 4 + 1] > 90) big = j + 1;
      });
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', pa);
      g.setAttribute('normal', na);
      g.setAttribute('aT', ta);
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
      g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4));
      g.setAttribute('iC', new THREE.InstancedBufferAttribute(cc, 3, true));
      g.instanceCount = L.length;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, -6, (z0 + z1) / 2), hypot(x1 - x0, z1 - z0) / 2 + 40);
      const o = new THREE.Mesh(g, m);
      o.matrixAutoUpdate = false;
      o.receiveShadow = true;
      this.g.add(o);
      this.bt.push({ o, k: q[0] === 's' ? q.slice(1) : null, n: L.length, big, c: g.boundingSphere });
    }
    // big ones
    this.P = [];
    const dv = new DataView(buf, o + ((2 - (o % 2)) % 2) * 0);
    let q = 0;
    const PG = new Map();
    for (let i = 0; i < hd[1]; i++) {
      const cx = dv.getInt16(q, 1),
        cv = dv.getInt16(q + 2, 1),
        m2 = dv.getUint8(q + 4),
        hh = dv.getUint8(q + 5) / 2,
        kk = dv.getUint8(q + 6),
        col = rgb(dv.getUint16(q + 8, 1)),
        Q = [];
      q += 10;
      for (let j = 0; j < m2; j++, q += 4) Q.push([cx + dv.getInt16(q, 1) / 4, cv + dv.getInt16(q + 2, 1) / 4]);
      const id = n + i;
      if (kk !== 10 && taken(cx, -cv)) {
        this.P.push({ q: Q, h: 0, k: 10, c: col, x: cx, z: -cv });
        continue;
      }
      this.P.push({ q: Q, h: hh, k: kk, c: col, x: cx, z: -cv });
      put(PG, key(cx, -cv), i);
      const S2 = new Set();
      Q.forEach((a, j) => {
        const b = Q[(j + 1) % m2],
          l = ceil(hypot(b[0] - a[0], b[1] - a[1]) / 40);
        for (let e = 0; e <= l; e++) S2.add(floor(lp(a[0], b[0], e / l) / 64) + 4096 * floor(-lp(a[1], b[1], e / l) / 64));
      });
      for (const e of S2) put(cell, e, id);
    }
    const pm = patch(
      Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), {
        userData: { ch: 1, k: 'cpl' },
      }),
      (s) =>
        body(s, [
          'attribute vec4 aU;attribute vec3 aK,aC;varying vec4 vQ;varying vec3 vK;varying vec3 vC;',
          'vQ=aU;vK=aK;vC=pow(aC,vec3(2.2))*.8;',
          '#include <beginnormal_vertex>',
        ]),
    );
    for (const [ky, L] of PG) {
      const V = [],
        N2 = [],
        Uu = [],
        K = [],
        Cc = [];
      for (const i of L) {
        const b = this.P[i],
          y0 = b.k === 10 ? -12.4 : gh(b.x, b.z),
          y1 = y0 + b.h,
          sd = h1(i) * 90,
          pu = (x, y, z, nx, ny, nz, a, bb, r) => {
            V.push(x, y, z);
            N2.push(nx * 127, ny * 127, nz * 127, 0);
            Uu.push(a, bb, -1, b.h);
            K.push(b.k, sd, r);
            Cc.push(b.c[0], b.c[1], b.c[2], 0);
          };
        let s = 0;
        b.q.forEach((a, j) => {
          const c2 = b.q[(j + 1) % b.q.length],
            l2 = hypot(c2[0] - a[0], c2[1] - a[1]) || 1,
            nx = (c2[1] - a[1]) / l2,
            nz = (c2[0] - a[0]) / l2,
            lo = b.k === 10 ? y1 - 0.4 : y0 - 1.5;
          for (const [e, y, u2, v2] of [
            [a, lo, s, 0],
            [c2, lo, s + l2, 0],
            [c2, y1, s + l2, b.h],
            [a, lo, s, 0],
            [c2, y1, s + l2, b.h],
            [a, y1, s, b.h],
          ])
            pu(e[0], y, -e[1], nx, 0, nz, u2, v2, 0);
          s += l2;
        });
        const sh = b.q.map((e) => new THREE.Vector2(e[0], e[1]));
        for (const f of THREE.ShapeUtils.triangulateShape(sh, []))
          for (const e of f) pu(b.q[e][0], y1, -b.q[e][1], 0, 1, 0, b.q[e][0], b.q[e][1], b.k === 10 ? 0 : 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N2), 4, true));
      g.setAttribute('aU', new THREE.Float32BufferAttribute(Uu, 4));
      g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3));
      g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(Cc), 4, true));
      g.computeBoundingSphere();
      if (LITE) for (const a in g.attributes) lose(g.attributes[a]);
      const o2 = new THREE.Mesh(g, pm);
      o2.matrixAutoUpdate = false;
      o2.receiveShadow = true;
      this.g.add(o2);
      this.bt.push({ o: o2, k: ky[0] === 's' ? ky.slice(1) : null, n: 0, c: g.boundingSphere });
    }
  }
  // ---- roads: which ones run through each square, and lamps along them for the night
  roads() {
    const N = this.D.all,
      R = (this.rk = new Map()),
      L = [];
    for (let i = N.county; i < N.e.length; i++) {
      const e = N.e[i];
      if (e.j) continue;
      const st = e.h ? 15 : 12,
        T = [];
      for (let k = 0; k < e.p.length - 1; k++) {
        const l = e.c[k + 1] - e.c[k],
          m = max(1, ceil(l / st));
        for (let q = 0; q < m; q++)
          T.push([
            lp(e.p[k][0], e.p[k + 1][0], q / m),
            lp(e.p[k][1], e.p[k + 1][1], q / m),
            e.c[k] + (l * q) / m,
            e.h ? lp(e.h[k], e.h[k + 1], q / m) : null,
          ]);
      }
      const z = e.p.length - 1;
      T.push([e.p[z][0], e.p[z][1], e.len, e.h ? e.h[z] : null]);
      // each road is cut where it leaves a square, so a square draws only its own part
      let run = null,
        was = '';
      T.forEach((p, k) => {
        const q = floor(p[0] / 1024) + ',' + floor(-p[1] / 1024);
        if (run) run.b = k;
        if (q !== was && k < T.length - 1) {
          run = { e, T, a: k, b: k };
          was = q;
          const a = R.get(q);
          a ? a.push(run) : R.set(q, [run]);
        }
      });
      if (e.hc >= 4 || e.p[0][0] > 22500)
        for (let s = 20; s < e.len; s += e.hc >= 10 ? 90 : 62) {
          const q = this.D.along(e, s, e.w / 2 + 1);
          L.push(q[0], (e.h ? e.h[0] : this.gr(q[0], -q[1])) + 8, -q[1]);
        }
    }
    for (let i = N.main; i < N.county; i++) {
      const e = N.e[i];
      if (e.hc >= 4)
        for (let s = 30; s < e.len; s += 70) {
          const q = this.D.along(e, s, e.w / 2 + 1);
          L.push(q[0], this.SO.coarse(q[0], -q[1]) + 8, -q[1]);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
    this.lamps = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { n: U.uNight, h: { value: 700 } },
        vertexShader:
          'uniform float h;varying float a;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=length(p.xyz);a=smoothstep(160.,500.,d)*exp(-d/9000.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(h*2.6/d,1.4,7.);}',
        fragmentShader:
          'uniform float n;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.66,.33)*a*n*1.25*max(0.,1.-r),1.);}',
      }),
    );
    this.lamps.frustumCulled = false;
    this.lamps.renderOrder = 5;
    this.g.add(this.lamps);
  }
  ribbon(E) {
    const P = [],
      N = [],
      R = [],
      Q = [],
      I = [],
      deg = this.SO.deg || [],
      side = [];
    for (const { e, T, a: ka, b: kb } of E) {
      const hw = e.w / 2,
        cb = e.hc >= 10 ? 0.9 : 0.5,
        pts = T.slice(ka, kb + 1);
      const cs = [-hw - cb, 0, hw + cb],
        lift = 0.05 + e.hc * 0.004 + (e.o ? 0.002 : 0);
      let b = P.length / 3;
      pts.forEach((p, i) => {
        const a = pts[max(0, i - 1)],
          c = pts[min(pts.length - 1, i + 1)],
          l = hypot(c[0] - a[0], c[1] - a[1]) || 1,
          tx = (c[0] - a[0]) / l,
          tv = (c[1] - a[1]) / l,
          jd = min(deg[e.a] > 2 ? p[2] : 99, deg[e.b] > 2 ? e.len - p[2] : 99);
        cs.forEach((o) => {
          const u = p[0] + tv * o,
            v = p[1] - tx * o;
          P.push(u, (p[3] ?? this.gr(u, -v)) + lift, -v);
          N.push(0, 1, 0);
          R.push(o, p[2], hw, jd);
          Q.push(e.hc, e.l || 2, e.o ? 1 : 0, 0);
        });
        if (i)
          for (let k = 0; k < 2; k++) {
            const q = b + i * 3 + k;
            I.push(q - 3, q - 2, q, q, q - 2, q + 1);
          }
        if (e.h) side.push([p, tx, tv, hw + cb, i > 0]);
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 4));
    g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 4));
    g.setIndex(I);
    g.computeBoundingSphere();
    const G = new THREE.Group(),
      o = new THREE.Mesh(g, roadMat());
    o.receiveShadow = true;
    G.add(o);
    if (side.length) {
      // the sides of the causeways and bridges, a rail, and piers where there is air under them
      const V = [],
        n = [],
        q4 = (a, b, c, d, m) => {
          for (const e of [a, b, c, a, c, d]) {
            V.push(...e);
            n.push(...m);
          }
        };
      for (let i = 1; i < side.length; i++) {
        const [p, tx, tv, w, ok] = side[i],
          [p0, ax, av, w0] = side[i - 1];
        if (!ok) continue;
        for (const s of [-1, 1]) {
          const A = [p0[0] + av * w0 * s, p0[3], -(p0[1] - ax * w0 * s)],
            B = [p[0] + tv * w * s, p[3], -(p[1] - tx * w * s)],
            ga = this.gr(A[0], A[2]),
            gb = this.gr(B[0], B[2]),
            air = p[3] - gb > 2.6,
            la = air ? A[1] - 1.1 : min(A[1], ga) - 0.6,
            lb = air ? B[1] - 1.1 : min(B[1], gb) - 0.6,
            m = [tv * s, 0, tx * s];
          q4([A[0], la, A[2]], [B[0], lb, B[2]], [B[0], B[1] + 0.05, B[2]], [A[0], A[1] + 0.05, A[2]], m);
          if (p[3] - gb > 1.6)
            q4([A[0], A[1], A[2]], [B[0], B[1], B[2]], [B[0], B[1] + 0.85, B[2]], [A[0], A[1] + 0.85, A[2]], m);
          if (air && i % 2) {
            const c = [p[0] + tv * w * 0.62 * s, -(p[1] - tx * w * 0.62 * s)];
            for (const [dx, dz] of [
              [1, 0],
              [0, 1],
              [-1, 0],
              [0, -1],
            ]) {
              const e = 0.7,
                a = [c[0] + dx * e - dz * e, c[1] + dz * e + dx * e],
                b2 = [c[0] + dx * e + dz * e, c[1] + dz * e - dx * e];
              q4([a[0], gb - 2, a[1]], [b2[0], gb - 2, b2[1]], [b2[0], p[3] - 1, b2[1]], [a[0], p[3] - 1, a[1]], [dx, 0, dz]);
            }
          }
        }
      }
      if (V.length) {
        const g2 = new THREE.BufferGeometry();
        g2.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
        g2.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
        g2.computeBoundingSphere();
        const o2 = new THREE.Mesh(g2, this.con);
        o2.castShadow = o2.receiveShadow = true;
        G.add(o2);
      }
    }
    return G;
  }
  kit() {
    this.con = patch(new THREE.MeshStandardMaterial({ color: '#a9a498', roughness: 0.9, side: THREE.DoubleSide }));
    // a clump of canopy for the distance
    const g = new THREE.IcosahedronGeometry(1, 0),
      p = g.attributes.position,
      n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k = 1.1 + 0.12 * sin(x * 5 + y * 3 + z * 4);
      n.setXYZ(i, x, y + 0.3, z);
      p.setXYZ(i, x * k, y * k, z * k);
    }
    this.ico = g;
    this.icm = patch(Object.assign(new THREE.MeshLambertMaterial({ color: '#fff' }), { userData: { ch: 1, k: 'cwd' } }), (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(instanceMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vW;float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}',
        )
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n{float a=nn(vec2(vW.x-vW.z,vW.y*1.3)*.55)*.6+nn(vec2(vW.x+vW.z,vW.y*1.4)*1.6)*.4;diffuseColor.rgb*=.45+1.15*a;}',
        );
    });
  }
  // ---- trees by land cover: single crowns near, clumps farther out
  grove(x0, z0, S, step, near) {
    const K = this.SO.kit(),
      O = [[], [], []],
      ty = x0 > 22000;
    for (let i = 0; i * step < S; i++)
      for (let j = 0; j * step < S; j++) {
        const r = h1(x0 * 0.013 + z0 * 0.0071 + i * 13.7 + j * 71.3),
          r2 = h1(r * 91.7 + 3),
          r3 = h1(r2 * 57.3 + 7),
          x = x0 + (i + r2) * step,
          z = z0 + (j + r3) * step;
        if (!this.out(x, z)) continue;
        if (this.bare(x, z)) continue;
        const t = this.land(x, z, 0);
        if (r > t * (near ? 0.78 : 0.95) + (ty && near && this.land(x, z, 2) < 0.2 && this.land(x, z, 1) < 0.3 ? 0.1 : 0))
          continue;
        if (this.land(x, z, 2) > 0.4) continue;
        if (near) {
          const n = this.D.nearest(x, -z, 14);
          if (n && n.d < n.e.w / 2 + 2.4) continue;
          if (
            this.near(x, z).some((o) =>
              o.o
                ? hypot(o.o[0] - x, o.o[1] - z) < max(o.o[4], o.o[5]) * 0.8 + 1.5 && o.o[5] > 0.3
                : hypot(o.x - x, o.z - z) < o.r + 2.5,
            )
          )
            continue;
        }
        const sp = ty && r3 < 0.55 ? 2 : r2 < (t > 0.75 ? 0.62 : 0.3) ? 1 : 0,
          h = near ? (sp === 1 ? 14 + r3 * 9 : sp === 2 ? 6 + r2 * 6 : 8 + r3 * 7) : 15 + r3 * 7,
          R = near ? (sp === 1 ? 2.4 + r * 1.4 : sp === 2 ? 1.9 : 3.4 + r2 * 3) : step * (0.52 + 0.24 * r2);
        O[near ? sp : 0].push([x, this.gr(x, z) - 0.1, z, h, R, sp, r * 255, i * 97 + j]);
      }
    const G = new THREE.Group(),
      M = new THREE.Matrix4(),
      T = new THREE.Matrix4(),
      C = new THREE.Color();
    O.forEach((L, s) => {
      if (!L.length) return;
      const o = new THREE.InstancedMesh(near ? K.crown[s] : this.ico, near ? K.crownM : this.icm, L.length);
      L.forEach((q, i) => {
        const g = h1(q[7] * 0.31 + q[0]);
        if (near)
          o.setMatrixAt(
            i,
            M.makeRotationY(q[7] * 2.4)
              .multiply(T.makeScale(q[4] * 1.12, q[3], q[4] * 1.12))
              .setPosition(q[0], q[1], q[2]),
          );
        else
          o.setMatrixAt(
            i,
            M.makeRotationY(q[7])
              .multiply(T.makeScale(q[4], q[3] * 0.52, q[4]))
              .setPosition(q[0], q[1] + q[3] * 0.5, q[2]),
          );
        o.setColorAt(
          i,
          s === 1
            ? C.setRGB(0.05 + g * 0.06, 0.09 + g * 0.1, 0.03 + g * 0.03)
            : C.setRGB(0.055 + g * 0.09, 0.1 + g * 0.13, 0.028 + g * 0.04),
        );
      });
      o.computeBoundingSphere();
      o.receiveShadow = near;
      G.add(o);
    });
    G.userData.L = O.flat();
    this.g.add(G);
    return G;
  }
  step(dt, cam, P) {
    const c = cam.position,
      lo = this.LITE ? 0.6 : 1,
      up = max(0, c.y),
      far = (3200 + up * 26) * lo;
    if ((this.t = (this.t || 0) - dt) < 0) {
      this.t = 0.25;
      for (const b of this.bt) {
        const d = b.c.center.distanceTo(c) - b.c.radius;
        b.o.visible = d < far && !(b.k && this.SO.far.get(b.k) && !this.SO.far.get(b.k).visible);
        if (b.n) b.o.geometry.instanceCount = d > 1800 ? b.big : b.n;
      }
      this.lamps.visible = U.uNight.value > 0.03;
      if (this.beam) {
        this.beam.visible = U.uNight.value > 0.1 && c.x > 12000;
        this.beam.material.uniforms.n.value = U.uNight.value;
      }
      this.lamps.material.uniforms.h.value = innerHeight;
      // what the streaming should work on next, nearest first
      const W = [],
        want = (M, S, r, tag) => {
          const keep = new Set();
          for (let i = floor((c.x - r) / S); i <= floor((c.x + r) / S); i++)
            for (let j = floor((c.z - r) / S); j <= floor((c.z + r) / S); j++) {
              const x = i * S,
                z = j * S,
                d = hypot(max(0, x - c.x, c.x - x - S), max(0, z - c.z, c.z - z - S)),
                k = i + ',' + j;
              if (d > r || !this.in(x + S / 2, z + S / 2)) continue;
              if (![0, 1].some((a) => [0, 1].some((b) => this.out(x + a * S, z + b * S)))) continue;
              keep.add(k);
              if (!M.has(k)) W.push([d, tag, k, x, z]);
            }
          for (const [k, o] of M)
            if (!keep.has(k)) {
              const [i, j] = k.split(',').map(Number);
              if (hypot(i * S + S / 2 - c.x, j * S + S / 2 - c.z) > r * 1.25 + S) {
                if (o) {
                  o.traverse((q) => {
                    if (q.isInstancedMesh) q.dispose();
                    else if (tag === 'r') q.geometry?.dispose();
                  });
                  o.removeFromParent();
                }
                M.delete(k);
              }
            }
        };
      const low = c.y < 260;
      want(this.road, 1024, clamp(1500 + up * 9, 1500, 5200) * lo, 'r');
      want(this.trees, 256, (low ? 560 : 0) * lo, 't');
      want((this.woods ||= new Map()), 1024, clamp(2300 + up * 8, 2300, 6500) * lo, 'w');
      this.W = W.sort((a, b) => a[0] - b[0]);
      for (const [k, G] of this.woods)
        if (G) {
          // clumps give way to single trees close by
          const [i, j] = k.split(',').map(Number);
          G.visible =
            !low || hypot(max(0, i * 1024 - c.x, c.x - i * 1024 - 1024), max(0, j * 1024 - c.z, c.z - j * 1024 - 1024)) > 330;
        }
      this.leaves(c);
    }
    if (this.beam?.visible) this.beam.rotation.y += dt * 0.7;
    const t0 = performance.now();
    while (this.W?.length && performance.now() - t0 < (this.hurry ? 40 : 3)) {
      const [, tag, k, x, z] = this.W.shift();
      if (tag === 'r') {
        if (this.road.has(k)) continue;
        const E = this.rk.get(k),
          G = E ? this.ribbon(E) : null;
        if (G) this.g.add(G);
        this.road.set(k, G);
      } else if (tag === 't') this.trees.set(k, this.grove(x, z, 256, 11.5, true));
      else this.woods.set(k, this.grove(x, z, 1024, 19, false));
    }
  }
  // leaves on cards for the trees you can touch
  leaves(c) {
    if (this.LITE) return;
    const S = this.SO,
      want = new Set();
    if (c.y < 60)
      for (const [k, G] of this.trees) {
        if (!G?.userData.L.length) continue;
        const [i, j] = k.split(',').map(Number);
        for (let a = 0; a < 2; a++)
          for (let b = 0; b < 2; b++) {
            const x = i * 256 + a * 128,
              z = j * 256 + b * 128;
            if (hypot(max(0, x - c.x, c.x - x - 128), max(0, z - c.z, c.z - z - 128)) > 150) continue;
            const q = k + '/' + a + b;
            want.add(q);
            if (this.leaf.has(q)) continue;
            const L = G.userData.L.filter((t) => t[0] >= x && t[0] < x + 128 && t[2] >= z && t[2] < z + 128),
              B = { L, x: x + 64, z: z + 64, m: null };
            if (L.length) {
              S.leaf(B);
              if (B.m && !B.m.parent) this.g.add(B.m);
            }
            this.leaf.set(q, B);
          }
      }
    for (const [q, B] of this.leaf) {
      if (!want.has(q)) {
        if (B.m) S.freeLeaf(B);
        this.leaf.delete(q);
      } else if (B.leaf)
        B.leaf.geometry.instanceCount = ceil(
          B.leaf.userData.n * clamp(1.15 - max(0, hypot(B.x - c.x, B.z - c.z) - 60) / 160, 0.2, 1),
        );
    }
  }
  async arrive(cam, P) {
    this.hurry = 1;
    for (let i = 0; i < 200; i++) {
      this.t = i % 6 ? this.t : 0;
      this.step(0.05, { position: { x: P.x, y: this.y(P.x, P.z) + 2, z: P.z, distanceTo: undefined } }, P);
      if (i > 3 && !this.W.length) break;
      await new Promise((r) => setTimeout(r, 0));
    }
    this.hurry = 0;
  }
}

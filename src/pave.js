// Streets of the south side from surveyed curb lines: the paved surface draped on the ground, curbs, lane paint, parking rows.
import * as THREE from 'three';
import { patch } from './world.js';
import { vin } from './south.js';
const { min, max, abs, floor, ceil, hypot, round, sin, cos, atan2, PI } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  lp = (a, b, t) => a + (b - a) * t;
const i16 = (s) => {
  if (!s) return new Int16Array(0);
  const b = atob(s),
    u = new Uint8Array(b.length);
  for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i);
  return new Int16Array(u.buffer);
};
const u8 = (s) => {
  const b = atob(s || ''),
    u = new Uint8Array(b.length);
  for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i);
  return u;
};
export { i16, u8 };

// Hang the measurements on each street: distance to the curb left and right every few metres, lanes, junction mouths, who stops
export function fitStreets(E, first, J) {
  if (!J.cn) return;
  const cn = new Uint16Array(i16(J.cn).buffer),
    L = u8(J.L),
    R = u8(J.R),
    nl = u8(J.nl),
    mo = u8(J.mo),
    ct = u8(J.ct),
    mph = u8(J.mph);
  let q = 0;
  for (let i = 0; i < cn.length; i++) {
    const e = E[first + i],
      n = cn[i];
    e.mo = [mo[i * 2] / 2, mo[i * 2 + 1] / 2];
    e.ct = [ct[i] & 3, ct[i] >> 2];
    e.mph = mph[i];
    if (n) {
      e.m = { n, L: L.subarray(q, q + n), R: R.subarray(q, q + n), nl: nl.subarray(q, q + n) };
      q += n;
      // the usual number of lanes, which is what the traffic keeps to
      const c = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (const k of e.m.nl) c[k]++;
      const b = c.indexOf(max(...c));
      if (b) e.l = b;
    }
    if (e.mph) e.v = max(e.v * 0.6, e.mph * 0.447 * (e.k >= 2 ? 1.04 : 0.98));
  }
}
export function curbAt(e, s, len) {
  const m = e.m;
  if (!m) return [e.w / 2, e.w / 2, e.k >= 1.5 ? e.l || 2 : 0];
  const t = clamp((s / (len || 1)) * (m.n - 1), 0, m.n - 1.0001),
    i = t | 0,
    f = t - i;
  return [lp(m.L[i], m.L[i + 1], f) / 10, lp(m.R[i], m.R[i + 1], f) / 10, m.nl[round(t)]];
}

// ---------------------------------------------------------------- materials
let PM, KM;
export const paveMat = () =>
  (PM ||= patch(Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.9 }), { userData: { k: 'spv' } }), (s) => {
    vin(s, 'attribute float aC;varying float vC;', 'vC=aC;');
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `vec2 p=vec2(vW.x,-vW.z);float d=distance(vW,cameraPosition),nr=1.-smoothstep(12.,45.,d),k=floor(vC+.5),n1=fb(p*.3),big=fb(p*.021+3.);
  vec4 ta=mtl(p/3.1,2.),tb=mtl(p.yx/7.7,2.);vec3 c;float bp=.009;
  if(k<2.5){
    float pt=smoothstep(.55,.57,vn(floor(p/vec2(7.,3.6))*3.7+.5)+.2*(big-.5));
    c=mix(k<.5?vec3(.078,.078,.079):vec3(.105,.104,.102),k<.5?vec3(.128,.126,.122):vec3(.168,.163,.155),clamp(big*1.7-.35,0.,1.))*(.8+.38*n1);c=mix(c,c*.72,pt*.55*step(k,.5));
    c*=mix(1.,dt(ta,.226)*sqrt(dt(tb,.226)),.85);
    if(d<60.){vec2 q=p*(k>.5?.42:.5)+(vec2(vm(p*2.1),vm(p*2.1+40.))-.5)*.36;float aw=max(.01,fwidth(p.x));float cr=(1.-smoothstep(.002,.011+aw*.3,vedge(q)))*smoothstep(.6,.76,fb(p*.043+k*7.));c=mix(c,vec3(.045),cr*.42*nr);}
    if(k>1.5){float o=smoothstep(.72,.86,vn(p*.9))*(1.-smoothstep(20.,70.,d));c=mix(c,vec3(.055,.052,.05),o*.35);}
  }else{
    c=vec3(.43,.415,.385)*(.7+.42*fb(p*.5))*mix(1.,dt(mtl(p/2.6,3.),.092),.8);
    if(k>4.5){vec2 g=abs(fract(p/1.52)-.5);c*=1.-.4*smoothstep(.485,.497,max(g.x,g.y))*nr;c=mix(c,vec3(.1,.13,.05),smoothstep(.66,.84,vn(p*2.3))*.35);}
    else if(k<3.5){vec2 g=abs(fract(p/3.1)-.5);c*=1.-.3*smoothstep(.49,.499,max(g.x,g.y))*nr;c=mix(c,c*vec3(.7,.68,.64),smoothstep(.5,.75,fb(p*.35+7.)));}
    bp=.003;
  }
  float pd=k<2.5?smoothstep(.62-.3*uPud,.74-.3*uPud,fb(p*.22+9.))*uPud:0.;c*=1.-uWet*(.36+.12*pd);gRo=mix(.9,mix(.36,.04,pd),max(uWet,pd));gBump=ta.a*bp*(1.-pd);gEm=vec3(0.);diffuseColor.rgb=c;`,
    );
  }));
// paint: a strip that never gets thinner than the picture can show, only fainter
export const paintMat = () =>
  (KM ||= patch(
    Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), {
      userData: { k: 'spt' },
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -12,
    }),
    (s) => {
      vin(
        s,
        'attribute vec4 aM;attribute vec2 aN;varying vec4 vM;varying float vF;',
        'float wd=distance(vW,cameraPosition),ww=max(aM.y,wd*.00085);vF=aM.y/ww;transformed.xz+=aN*ww*aM.x;vM=aM;',
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        `float k=floor(vM.w+.5);vec2 p=vec2(vW.x,-vW.z);if((k==1.||k==3.)&&fract(vM.z/12.2)>.27)discard;
  float wr=vF*(.42+.5*smoothstep(.12,.6,fb(p*1.4)))*(1.-.35*smoothstep(.5,.8,vm(p*23.)));vec3 c=k==2.||k==3.?vec3(.62,.38,.05):vec3(.64,.63,.6);c=mix(vec3(.12,.118,.114),c,wr);
  gRo=mix(.75,.25,uWet);gBump=0.;gEm=vec3(0.);diffuseColor.rgb=c*(1.-.3*uWet);`,
      );
    },
  ));

// ---------------------------------------------------------------- the paved surface
// Each polygon is cut along the ground mesh's own triangles, so the street lies on the hill exactly
function* surfaces(t, J, S) {
  const D = i16(J.s),
    P = [],
    C = [],
    polys = [];
  let q = 0;
  while (q < D.length) {
    const c = D[q++],
      nr = D[q++],
      R = [];
    for (let r = 0; r < nr; r++) {
      const n = D[q++],
        a = [];
      for (let i = 0; i < n; i++, q += 2) a.push(new THREE.Vector2(D[q] / 20, D[q + 1] / 20));
      R.push(a);
    }
    polys.push([c, R]);
  }
  t.polys = polys;
  // a map of what is paved, one cell a metre
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1024;
  const X = cv.getContext('2d', { willReadFrequently: true });
  for (const [c, R] of polys) {
    X.fillStyle = `rgb(${40 + c * 30},0,0)`;
    X.beginPath();
    for (const r of R) {
      r.forEach((p, i) => X[i ? 'lineTo' : 'moveTo'](p.x, p.y));
      X.closePath();
    }
    X.fill('evenodd');
  }
  const im = X.getImageData(0, 0, 1024, 1024).data,
    H = (t.hard = new Uint8Array(1024 * 1024));
  for (let i = 0; i < H.length; i++) H[i] = im[i * 4 + 3] > 120 ? round((im[i * 4] - 40) / 30) + 1 : 0;
  yield;
  const OFF = [0.045, 0.043, 0.042, 0.05, 0.19, 0.075],
    y = (a, b) => t.y(t.x0 + a, t.z0 + b);
  const cut = (p, f) => {
    // split a convex piece by a line; f<0 is inside
    const A = [],
      B = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = p[(i + 1) % p.length],
        da = f(a),
        db = f(b);
      if (da <= 0) A.push(a);
      if (da >= 0) B.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        const k = da / (da - db),
          m = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
        A.push(m);
        B.push(m);
      }
    }
    return [A.length > 2 ? A : null, B.length > 2 ? B : null];
  };
  const emit = (p, c) => {
    const o = OFF[c];
    for (let i = 1; i < p.length - 1; i++)
      for (const v of [p[0], p[i + 1], p[i]]) {
        P.push(t.x0 + v[0], y(v[0], v[1]) + o, t.z0 + v[1]);
        C.push(c);
      }
  };
  let n = 0;
  for (const [c, [o, ...h]] of polys) {
    let T;
    try {
      T = THREE.ShapeUtils.triangulateShape(o, h);
    } catch {
      continue;
    }
    const V = [o, ...h].flat();
    for (const f of T) {
      let r = f.map((i) => [V[i].x, V[i].y]);
      const w = (r[1][0] - r[0][0]) * (r[2][1] - r[0][1]) - (r[1][1] - r[0][1]) * (r[2][0] - r[0][0]);
      if (abs(w) < 0.002) continue;
      if (w < 0) r.reverse();
      const x0 = min(r[0][0], r[1][0], r[2][0]),
        x1 = max(r[0][0], r[1][0], r[2][0]);
      for (let i = floor(x0 / 8); i <= x1 / 8 && r; i++) {
        const [a, rest] = cut(r, (p) => p[0] - (i + 1) * 8);
        r = rest;
        if (!a) continue;
        let u = a;
        const z0 = min(...a.map((p) => p[1])),
          z1 = max(...a.map((p) => p[1]));
        for (let j = floor(z0 / 8); j <= z1 / 8 && u; j++) {
          const [b, rs] = cut(u, (p) => p[1] - (j + 1) * 8);
          u = rs;
          if (!b) continue;
          const [g, k] = cut(b, (p) => p[0] / 8 - i + p[1] / 8 - j - 1);
          if (g) emit(g, c);
          if (k) emit(k, c);
        }
      }
      if (++n % 900 === 0) yield;
    }
  }
  if (!P.length) return;
  const g = new THREE.BufferGeometry(),
    N = new Int8Array(P.length);
  for (let i = 1; i < N.length; i += 3) N[i] = 127;
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true));
  g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(C), 1));
  const m = t.mesh(g, paveMat());
  m.renderOrder = 2;
  yield;
}
const at = (t, x, z) => {
  const a = floor(x - t.x0),
    b = floor(z - t.z0);
  return a < 0 || b < 0 || a > 1023 || b > 1023 ? -1 : t.hard[b * 1024 + a];
};
// a poured curb and gutter along every edge the county drew
function* curbs(t, J, walkMat) {
  const D = i16(J.k),
    P = [],
    s2 = [],
    I = [],
    N = [];
  let q = 0,
    c = 0;
  while (q < D.length) {
    const n = D[q++],
      a = [];
    for (let i = 0; i < n; i++, q += 2) a.push([t.x0 + D[q] / 20, t.z0 + D[q + 1] / 20]);
    // even steps, so it follows the ground
    const p = [];
    for (let i = 0; i < n - 1; i++) {
      const l = hypot(a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1]),
        m = max(1, ceil(l / 4));
      for (let k = 0; k < m; k++) p.push([lp(a[i][0], a[i + 1][0], k / m), lp(a[i][1], a[i + 1][1], k / m)]);
    }
    p.push(a[n - 1]);
    const nm = p.map((_, i) => {
      const u = p[max(0, i - 1)],
        v = p[min(p.length - 1, i + 1)],
        l = hypot(v[0] - u[0], v[1] - u[1]) || 1;
      return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l];
    });
    // a parkway has shoulders, not curbs
    {
      const m = p[p.length >> 1],
        r = t.S.D.nearest(m[0], -m[1], 13);
      if (r && r.e.hc >= 12 && r.d < r.e.w / 2 + 3) continue;
    }
    let vote = 0;
    for (let i = 0; i < p.length; i += max(1, (p.length / 9) | 0)) {
      const b = p[min(i, p.length - 2)],
        d = p[min(i, p.length - 2) + 1],
        m = nm[min(i, p.length - 2)],
        x = (b[0] + d[0]) / 2,
        z = (b[1] + d[1]) / 2;
      vote += (at(t, x + m[0] * 1.2, z + m[1] * 1.2) === 1 ? 1 : 0) - (at(t, x - m[0] * 1.2, z - m[1] * 1.2) === 1 ? 1 : 0);
    }
    const sd = vote >= 0 ? 1 : -1; // which side the street is on
    let s = 0;
    const pr = [
      [0.5, 0.056, 0, 1, 0.9],
      [0.04, 0.05, 0, 1, 0.2],
      [0.04, 0.05, 1, 0.2, 0.5],
      [0.0, 0.185, 1, 0.4, 0.5],
      [0.0, 0.185, 0, 1, 0],
      [-0.16, 0.185, 0, 1, 0],
      [-0.16, 0.185, -0.6, 0.7, 0.4],
      [-0.42, 0.0, -0.6, 0.7, 0.9],
    ];
    for (let i = 0; i < p.length; i++) {
      if (i) s += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      const b = P.length / 3,
        end = i === 0 || i === p.length - 1 ? 0.35 : 1,
        yy = t.y(p[i][0], p[i][1]);
      for (const [o, h, nx, ny, e] of pr) {
        P.push(p[i][0] + nm[i][0] * o * sd, yy + (h > 0.1 ? h * end : h), p[i][1] + nm[i][1] * o * sd);
        N.push(nm[i][0] * nx * sd, ny, nm[i][1] * nx * sd);
        s2.push(e, s / 2);
      }
      if (i)
        for (const k of [0, 2, 4, 6]) {
          const A = b - 8 + k;
          if (sd > 0) I.push(A, A + 1, b + k, b + k, A + 1, b + k + 1);
          else I.push(A, b + k, A + 1, b + k, b + k + 1, A + 1);
        }
    }
    if (++c % 60 === 0) yield;
  }
  if (!I.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(s2, 2));
  g.setIndex(I);
  t.mesh(g, walkMat()).renderOrder = 1;
  yield;
}
// ---------------------------------------------------------------- paint
class Paint {
  constructor(t) {
    this.t = t;
    this.P = [];
    this.M = [];
    this.N = [];
    this.I = [];
  }
  // pts: [x, z] in the world; k: 0 white, 1 white dashes, 2 yellow, 3 yellow dashes
  line(pts, w, k, s0 = 0) {
    const t = this.t;
    let s = s0,
      pv = -1,
      px = 0,
      pz = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i],
        a = pts[max(0, i - 1)],
        b = pts[min(pts.length - 1, i + 1)],
        l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nx = (b[1] - a[1]) / l,
        nz = -(b[0] - a[0]) / l;
      if (i) s += hypot(x - px, z - pz);
      px = x;
      pz = z;
      if (x < t.x0 || x >= t.x0 + 1024 || z < t.z0 || z >= t.z0 + 1024) {
        pv = -1;
        continue;
      }
      const q = this.P.length / 3,
        y = t.y(x, z) + 0.068;
      for (const sd of [-1, 1]) {
        this.P.push(x, y, z);
        this.M.push(sd, w / 2, s, k);
        this.N.push(nx, nz);
      }
      if (pv >= 0) this.I.push(pv, q, pv + 1, q, q + 1, pv + 1);
      pv = q;
    }
  }
  arrow(x, z, dx, dz, kind) {
    // forward along (dx,dz); kind 0 straight, -1 left, 1 right
    const L = (a, b) => [x + dx * a - dz * b, z + dz * a + dx * b];
    this.line([L(-1.5, 0), L(kind ? 0.25 : 0.7, 0)], 0.16, 0);
    if (!kind) for (let i = 0; i < 5; i++) this.line([L(0.7 + i * 0.16, 0), L(0.7 + i * 0.16 + 0.17, 0)], 0.62 - i * 0.12, 0);
    else {
      this.line([L(0.25, 0), L(0.62, kind * 0.28), L(0.68, kind * 0.62)], 0.16, 0);
      for (let i = 0; i < 5; i++)
        this.line([L(0.68, kind * (0.62 + i * 0.14)), L(0.68, kind * (0.62 + i * 0.14 + 0.15))], 0.62 - i * 0.12, 0);
    }
  }
  mesh() {
    if (!this.I.length) return;
    const g = new THREE.BufferGeometry(),
      N = new Int8Array(this.P.length);
    for (let i = 1; i < N.length; i += 3) N[i] = 127;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(this.M, 4));
    g.setAttribute('aN', new THREE.Float32BufferAttribute(this.N, 2));
    g.setIndex(this.I);
    const m = this.t.mesh(g, paintMat());
    m.renderOrder = 3;
    m.castShadow = false;
  }
}
function* paint(t, J, S, E) {
  const K = new Paint(t);
  let n = 0;
  for (const ei of E) {
    if (++n % 50 === 0) yield;
    const e = S.N.e[ei];
    if (!e.m || e.h || !e.k) continue;
    const len = e.len,
      a = e.mo[0],
      b = len - e.mo[1];
    // a point across the street at s, a distance from its middle, right positive
    const pt = (s, o) => {
      const q = S.D.along(e, s);
      return [q[0] + q[3] * o, -(q[1] - q[2] * o), q[2], -q[3]];
    };
    const across = (s) => curbAt(e, s, len);
    // the bluff road is too narrow for a painted line
    if (b - a > 6 && (e.k >= 1.5 || e.m.nl[0]) && !/West Bluff Drive/.test(e.n)) {
      const st = max(2, ceil((b - a) / 2.6)),
        ss = Array.from({ length: st + 1 }, (_, i) => lp(a, b, i / st)),
        cs = ss.map(across),
        sh = e.k >= 3 ? [1.0, 1.9] : e.k >= 2 ? [0.45, 0.45] : [0.35, 0.35];
      // runs with the same number of lanes
      let i0 = 0;
      for (let i = 1; i <= st + 1; i++) {
        if (i <= st && cs[i][2] === cs[i0][2]) continue;
        const nl = cs[i0][2],
          i1 = min(st, i);
        if (nl && i1 > i0) {
          const L = (f, w, k, o = 0) =>
            K.line(
              ss.slice(i0, i1 + 1).map((s, j) => {
                const c = cs[i0 + j];
                return pt(s, lp(-c[0] + sh[0], c[1] - sh[1], f) + o);
              }),
              w,
              k,
              ss[i0],
            );
          if (e.o) {
            for (let l = 1; l < nl; l++) L(l / nl, 0.11, 1);
            if (e.k >= 2) {
              L(0, 0.12, 2);
              L(1, 0.12, 0);
            }
          } else {
            const mid = nl % 2,
              h = (nl - mid) / 2;
            if (mid && nl > 1) {
              L(h / nl, 0.11, 2, -0.02);
              L(h / nl, 0.11, 3, 0.2);
              L((h + 1) / nl, 0.11, 2, 0.02);
              L((h + 1) / nl, 0.11, 3, -0.2);
            } else {
              L(0.5, 0.11, 2, -0.13);
              L(0.5, 0.11, 2, 0.13);
            }
            for (let l = 1; l < nl; l++) if (mid ? l !== h && l !== h + 1 : l !== h) L(l / nl, 0.11, 1);
            if (e.k >= 2) {
              L(0, 0.11, 0);
              L(1, 0.11, 0);
            }
          }
        }
        i0 = i;
      }
      // turn arrows on the way into a signal, and along a shared middle lane
      if (e.k >= 1.5)
        for (const en of [0, 1]) {
          if (e.o && !en) continue;
          if (e.ct[en] !== 1) continue;
          for (const back of [7, 26]) {
            const s = en ? b - back : a + back;
            if (s < a + 4 || s > b - 4) continue;
            const c = across(s),
              nl = c[2];
            if (!nl) continue;
            const f = (l) => lp(-c[0] + sh[0], c[1] - sh[1], l),
              dir = en ? 1 : -1;
            const put = (l, k) => {
              const p = pt(s, f(l));
              K.arrow(p[0], p[1], p[2] * dir, p[3] * dir, k);
            };
            if (e.o) {
              if (nl > 2) put(0.5 / nl, -1);
              if (nl > 3) put((nl - 0.5) / nl, 1);
            } else if (nl % 2 && nl > 1) put(0.5, -1);
          }
        }
      if (!e.o && e.m.nl[(e.m.n / 2) | 0] % 2 && e.k >= 1.5)
        for (let s = a + 60; s < b - 60; s += 110) {
          const c = across(s);
          if (c[2] % 2 === 0 || c[2] < 3) continue;
          const p = pt(s, (c[1] - sh[1] - c[0] + sh[0]) / 2),
            q = pt(s + 6, (c[1] - sh[1] - c[0] + sh[0]) / 2);
          K.arrow(p[0], p[1], p[2], p[3], -1);
          K.arrow(q[0], q[1], -q[2], -q[3], -1);
        }
    }
    // stop bars
    for (const en of [0, 1]) {
      if (!e.ct[en] || (e.o && !en) || len < 16) continue;
      if (e.ct[en] === 2 && e.k < 1.5 && !S.at(en ? e.b : e.a).some((o) => S.N.e[o].k >= 1.5)) continue;
      const s = en ? b - 0.6 : a + 0.6,
        c = across(s),
        nl = c[2] || 2,
        m = e.o
          ? -c[0] + 0.5
          : lp(-c[0], c[1], nl % 2 && nl > 1 ? (en ? (nl - 1) / 2 / nl : (nl + 1) / 2 / nl) : 0.5) + (en ? 0.2 : -0.2),
        o1 = en ? c[1] - 0.5 : -c[0] + 0.5,
        A = pt(s, m),
        B = pt(s, o1);
      K.line([A, B], e.k >= 1.5 ? 0.55 : 0.42, 0);
    }
  }
  // crosswalks where the map has them
  const X = i16(J.x);
  for (let i = 0; i < X.length; i += 4) {
    const a = [t.x0 + X[i] / 20, t.z0 + X[i + 1] / 20],
      b = [t.x0 + X[i + 2] / 20, t.z0 + X[i + 3] / 20],
      l = hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 3 || l > 45) continue;
    const dx = (b[0] - a[0]) / l,
      dz = (b[1] - a[1]) / l;
    for (let s = 0.7; s < l - 0.4; s += 1.05) {
      const x = a[0] + dx * s,
        z = a[1] + dz * s;
      if (at(t, x, z) !== 1) continue;
      K.line(
        [
          [x - dz * 1.35, z + dx * 1.35],
          [x + dz * 1.35, z - dx * 1.35],
        ],
        0.46,
        0,
      );
    }
  }
  yield;
  // parking rows, and who is parked in them
  const R = i16(J.r);
  let total = 0;
  for (let i = 3; i < R.length; i += 5) total += R[i];
  const pr = min(0.42, (S.LITE ? 130 : 300) / max(1, total));
  let rs = 7 + t.i * 31 + t.j * 17;
  const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < R.length; i += 5) {
    const x = t.x0 + R[i] / 20,
      z = t.z0 + R[i + 1] / 20,
      an = R[i + 2] / 10000,
      k = R[i + 3],
      d = abs(R[i + 4]) / 20,
      f = R[i + 4] < 0 ? -1 : 1,
      tx = cos(an),
      tz = -sin(an),
      nx = -sin(an),
      nz = -cos(an);
    for (let j = 0; j <= k; j++) {
      const o = (j - k / 2) * 2.7,
        cx = x + tx * o,
        cz = z + tz * o;
      K.line(
        [
          [cx - (nx * d) / 2, cz - (nz * d) / 2],
          [cx + (nx * d) / 2, cz + (nz * d) / 2],
        ],
        0.1,
        0,
      );
      if (j < k && rnd() < pr) {
        const c = o + 1.35,
          fl = rnd() < 0.25 ? -1 : 1;
        t.cars.push([x + tx * c, z + tz * c, atan2(nx * f * fl, nz * f * fl) + (rnd() - 0.5) * 0.05, rnd(), 2]);
      }
    }
    if (i % 400 === 0) yield;
  }
  K.mesh();
  yield;
  // where people walk
  const W = i16(J.w);
  let q = 0;
  while (q < W.length) {
    const n = W[q++],
      a = [];
    for (let i = 0; i < n; i++, q += 2) a.push([t.x0 + W[q] / 20, t.z0 + W[q + 1] / 20]);
    if (n > 3 || (n > 1 && hypot(a[n - 1][0] - a[0][0], a[n - 1][1] - a[0][1]) > 25)) {
      const L = [];
      for (let i = 0; i < n - 1; i++) {
        const l = hypot(a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1]),
          m = max(1, ceil(l / 9));
        for (let k = 0; k < m; k++) L.push([lp(a[i][0], a[i + 1][0], k / m), lp(a[i][1], a[i + 1][1], k / m)]);
      }
      L.push(a[n - 1]);
      if (L.length > 3) t.loops.push(L);
    }
  }
}
export function* pave(t, J, S, E, walkMat) {
  yield* surfaces(t, J, S);
  yield* curbs(t, J, walkMat);
  yield* paint(t, J, S, E);
}

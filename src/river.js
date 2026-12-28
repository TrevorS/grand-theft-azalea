// North to the river: the outskirts, the Savannah River and its tide, the road loop over the Talmadge bridge, River Street's edge, boats.
// The bridge deck, towers and cable planes are placed from the 2018-19 laser survey, which hit every one of them.
import * as THREE from 'three';
import { patch, NOISE, U, b64, archMesh, duo, swap } from './world.js';
import * as A from './arch.js';
import { turn, pipe } from './props.js';
import { G as GM } from './gothic.js';
import { POI } from './park.js';
const { MAT, box, bar, frame, column, lathe, railing, building, Mesh, col } = A,
  { sin, cos, PI, abs, min, max, hypot, atan2, floor, sqrt } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  lp = (a, b, t) => a + (b - a) * t,
  V3 = (...a) => new THREE.Vector3(...a),
  W = 4.95;
const { stone, stucco, brick, iron, paint, copper, plain, slate, wood, glass, win, awn } = MAT;

// ---- where you can be outside the main map, and how high it is
export class Edge {
  constructor(O, g0) {
    this.g0 = g0;
    this.o = O.o;
    this.s = O.step;
    this.w = O.w;
    this.h = O.h;
    this.g = b64(O.g, Int16Array);
    this.ref = 0;
    this.quay = O.quay;
    this.R = {};
    this.cell = new Map();
    for (const k in O.route) {
      const P = O.route[k].map((q) => [q[0], -q[1], q[2], q[3]]);
      let c = 0;
      const L = P.map((p, i) => (i ? (c += hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1])) : 0));
      this.R[k] = { k, P, L, len: c };
      for (let i = 0; i < P.length - 1; i++) {
        const q = floor(P[i][0] / 24) + 4096 * floor(P[i][1] / 24);
        (this.cell.get(q) || this.cell.set(q, []).get(q)).push([k, i]);
      }
    }
  }
  dem(x, z) {
    const a = clamp((x - this.o[0]) / this.s, 0, this.w - 1.001),
      b = clamp((-z - this.o[1]) / this.s, 0, this.h - 1.001),
      i = a | 0,
      j = b | 0,
      u = a - i,
      v = b - j,
      g = this.g,
      w = this.w;
    return lp(lp(g[j * w + i], g[j * w + i + 1], u), lp(g[(j + 1) * w + i], g[(j + 1) * w + i + 1], u), v) / 100;
  }
  road(x, z, ref = this.ref, wide = 9, only) {
    let b = 1e9,
      r = null;
    const X = floor(x / 24),
      Z = floor(z / 24);
    for (let a = -1; a < 2; a++)
      for (let c = -1; c < 2; c++)
        for (const [k, i] of this.cell.get(X + a + 4096 * (Z + c)) || []) {
          if (only && k !== only) continue;
          const R = this.R[k],
            p = R.P[i],
            q = R.P[i + 1],
            dx = q[0] - p[0],
            dz = q[1] - p[1],
            l = hypot(dx, dz) || 1,
            t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (l * l), 0, 1),
            ex = x - p[0] - dx * t,
            ez = z - p[1] - dz * t,
            d = hypot(ex, ez),
            y = lp(p[2], q[2], t);
          if (d > wide || abs(y - ref) > 7) continue;
          const e = d + abs(y - ref) * 0.6;
          if (e < b) {
            b = e;
            r = {
              k,
              i,
              d: (ex * -dz + ez * dx) / l,
              y,
              f: max(p[3], q[3]),
              t: [dx / l, dz / l],
              s: R.L[i] + l * t,
              x: p[0] + dx * t,
              z: p[1] + dz * t,
            };
          }
        }
    return r;
  }
  main(x, z, m = 0) {
    return x > -350 + m && x < 350 - m && z > -1268 + m && z < 780 - (this.south ? 0 : m);
  }
  y(x, z, ref = this.ref) {
    if (this.main(x, z)) return this.g0(x, z);
    if (this.county?.out(x, z)) return this.county.y(x, z, ref);
    if (z >= 780 && this.south) return this.south.y(x, z, ref);
    const r = this.road(x, z);
    return r ? r.y : this.dem(x, z);
  }
  qv(x) {
    const q = this.quay,
      t = clamp((x - q[0][0]) / 3, 0, q.length - 1.001),
      i = t | 0;
    return lp(q[i][1], q[i + 1][1], t - i);
  }
  // walls you cannot pass: the quay, the bridge parapets, the end of the map
  push(x, z, r, fy) {
    if (this.main(x, z, 3.7)) {
      if (-z > 1190) {
        const v = this.qv(x) - 0.7 - r;
        if (-z > v) return { x, z: -v, nx: 0, nz: 1 };
      }
      return null;
    }
    let c = null,
      over = 1e9,
      lim = 0;
    for (const k of ['nb', 'sb']) {
      const q = this.road(x, z, fy ?? this.ref, 13, k);
      if (!q) continue;
      const l = (q.f ? 4.72 : 6.2) - r,
        o = abs(q.d) - l;
      if (o <= 0) return null;
      if (o < over) {
        over = o;
        c = q;
        lim = l;
      }
    }
    if (c) {
      const e = 1;
      const s = c.d > 0 ? 1 : -1,
        nx = c.t[1] * s,
        nz = -c.t[0] * s,
        R = lim * s;
      return { x: c.x - c.t[1] * R, z: c.z + c.t[0] * R, nx: nx * e, nz: nz * e };
    }
    if (!this.main(x, z)) {
      const X = clamp(x, -346, 346),
        Z = clamp(z, -1264, this.south ? 9999 : 776),
        dx = X - x,
        dz = Z - z,
        l = hypot(dx, dz) || 1;
      return l > 60 ? null : { x: X, z: Z, nx: dx / l, nz: dz / l };
    }
    const X = clamp(x, -346.3, 346.3),
      Z = clamp(z, -1264, this.south ? 9999 : 776);
    if (X === x && Z === z) return null;
    return { x: X, z: Z, nx: Math.sign(X - x), nz: Math.sign(Z - z) };
  }
  along(k, s, d = 0) {
    const { P, L } = this.R[k];
    let i = 0,
      j = L.length - 2;
    while (i < j) {
      const m = (i + j + 1) >> 1;
      L[m] <= s ? (i = m) : (j = m - 1);
    }
    const p = P[i],
      q = P[i + 1],
      l = L[i + 1] - L[i] || 1,
      t = clamp((s - L[i]) / l, 0, 1),
      tx = (q[0] - p[0]) / l,
      tz = (q[1] - p[1]) / l;
    return {
      x: lp(p[0], q[0], t) - tz * d,
      z: lp(p[1], q[1], t) + tx * d,
      y: lp(p[2], q[2], t),
      tx,
      tz,
      f: q[3],
      g: (q[2] - p[2]) / l,
    };
  }
  name(x, z) {
    if (z > 780 && this.south) return this.south.name(x, z);
    const c = this.road(x, z);
    if (!c) return this.main(x, z) ? null : 'Savannah River';
    return c.f && c.z < -900
      ? 'Talmadge Memorial Bridge'
      : -c.z > 2350 || (c.x > -640 && -c.z > 1500)
        ? 'Hutchinson Island'
        : c.x < -1000
          ? 'Bridge ramp'
          : 'West Oglethorpe Avenue';
  }
}

// ---- tide: the largest terms NOAA publishes for Fort Pulaski, summed for the date and hour on the clock
const HC = [
  ['M2', 1.01, 17.5, 28.984104, 2, -2, 0],
  ['S2', 0.16, 45.3, 30, 0, 0, 0],
  ['N2', 0.227, 2.1, 28.43973, 2, -3, 1],
  ['K1', 0.109, 200, 15.041069, 1, 0, 0, 90],
  ['O1', 0.08, 205.2, 13.943035, 1, -2, 0, 270],
  ['M4', 0.043, 241.4, 57.96821, 4, -4, 0],
];
export function tide(month, dom, hour, year = 2026) {
  const ut = hour + 5 - (month > 3 && month < 11 ? 1 : 0),
    d = (Date.UTC(max(1970, year), month - 1, dom) - Date.UTC(2000, 0, 1, 12)) / 864e5 + ut / 24,
    h = 280.4661 + 0.98564736 * d,
    s = 218.3165 + 13.17639648 * d,
    p = 83.3532 + 0.11140353 * d;
  let y = 0;
  for (const [n, a, g, , H, S, Pp, k = 0] of HC) {
    const T = 15 * ut * (n === 'M4' ? 4 : n[1] === '2' ? 2 : 1);
    y += a * cos(((T + H * h + S * s + Pp * p + k - g) * PI) / 180);
  }
  return y * 1.08 + 0.02;
}

// ---- plain solid builder for the bridge and boats
class Solid {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
  }
  q(a, b, c, d, k) {
    const e = [0, 1, 2].map((i) => c[i] - a[i]),
      f = [0, 1, 2].map((i) => d[i] - b[i]);
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const l = hypot(...n) || 1;
    n = n.map((x) => x / l);
    for (const v of [a, b, c, a, c, d]) {
      this.p.push(...v);
      this.n.push(...n);
      this.c.push(...k);
    }
  }
  // rings of the same length, joined; closed ends optional
  loft(R, k, caps = 1) {
    for (let i = 0; i < R.length - 1; i++) {
      const a = R[i],
        b = R[i + 1],
        n = a.length;
      for (let j = 0; j < n; j++) this.q(a[j], a[(j + 1) % n], b[(j + 1) % n], b[j], typeof k === 'function' ? k(i, j) : k);
    }
    if (caps)
      for (const [r, f] of [
        [R[0], 1],
        [R[R.length - 1], 0],
      ])
        for (let j = 1; j < r.length - 1; j++) {
          const t = f ? [r[0], r[j + 1], r[j]] : [r[0], r[j], r[j + 1]];
          this.q(t[0], t[1], t[2], t[2], typeof k === 'function' ? k(0, 0) : k);
        }
  }
  // box between two points on the ground plane, dir t, half width w, from y0 to y1
  bx(x, y0, z, hx, hy, hz, k, yaw = 0) {
    const s = sin(yaw),
      c = cos(yaw),
      r = (y) =>
        [
          [-hx, -hz],
          [-hx, hz],
          [hx, hz],
          [hx, -hz],
        ].map(([a, b]) => [x + a * c + b * s, y, z - a * s + b * c]);
    this.loft([r(y0), r(y0 + hy)], k);
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    const o = new THREE.Mesh(g, mat);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
}
const vary = (s, a = '', b = '') => {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vO;' + a)
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvO=position;\n#ifdef USE_INSTANCING\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif\n' +
        b,
    );
  s.fragmentShader = s.fragmentShader.replace(
    '#include <common>',
    `#include <common>\n${NOISE}\nvarying vec3 vW;varying vec3 vO;uniform float uWet,uNight,uTime;`,
  );
};
const conc = () =>
  patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), (s) => {
    vary(s);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n{vec2 q=vec2(vW.x+vW.z,vW.y);float n=fb(vW.xz*.23+vW.y*.31),st=vn(vec2(q.x*.9,q.y*.05))*vn(vec2(q.x*3.1,q.y*.12));diffuseColor.rgb*=(.8+.3*n)*(1.-.35*smoothstep(.25,.7,st))*(.93+.1*vn(q*6.));float jy=abs(fract(q.y/4.6)-.5);diffuseColor.rgb*=1.-.16*smoothstep(.488,.497,jy);diffuseColor.rgb*=1.-.25*uWet;}',
    );
  });

// ---- terrain past the edge of the main map, wearing the 2025 aerial photo
function land(E, map) {
  const { w, h, s, o } = E,
    X = (i) => o[0] + i * s,
    Y = (j) => o[1] + j * s,
    id = new Int32Array(w * h).fill(-1),
    P = [],
    T = [],
    I = [],
    node = (i, j) => {
      const k = j * w + i;
      if (id[k] >= 0) return id[k];
      const x = X(i);
      let v = Y(j),
        y = E.g[k] / 100;
      if (v === 1270 && abs(x) <= 350) v = 1268;
      if (abs(x) <= 350 && v >= -780 && v <= 1268) y = v > 1240 && v > E.qv(x) - 1.5 ? -17.4 : E.g0(x, -v) - 0.03;
      if (y < -14) y = -17.4;
      P.push(x, y, -v);
      T.push((x - o[0]) / (o[2] - o[0]), (v - o[1]) / (o[3] - o[1]));
      return (id[k] = P.length / 3 - 1);
    };
  for (let j = 0; j < h - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      if (Y(j + 1) <= -780 || (X(i) >= -350 && X(i + 1) <= 350 && Y(j) >= -780 && Y(j + 1) <= 1270)) continue;
      const a = node(i, j),
        b = node(i + 1, j),
        c = node(i + 1, j + 1),
        d = node(i, j + 1);
      I.push(a, b, c, a, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  const o3 = new THREE.Mesh(
    g,
    patch(new THREE.MeshStandardMaterial({ map, roughness: 0.96 }), (s) => {
      vary(s);
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\n{float d=distance(vW,cameraPosition),k=1.-smoothstep(30.,220.,d);vec3 c=diffuseColor.rgb;c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.35)*.5;float gn=smoothstep(.0,.05,c.g-max(c.r,c.b)+.012);float n=fb(vW.xz*.9)*.6+vm(vW.xz*7.)*.4;c*=mix(1.,.62+.76*n,k*(.5+.5*gn));c=mix(c,vec3(.12,.1,.07)*(.7+.6*n),smoothstep(-10.4,-11.6,vW.y)*.8);diffuseColor.rgb=c*(1.-.3*uWet);}',
      );
    }),
  );
  o3.receiveShadow = true;
  return o3;
}

// ---- far trees in blocks, so whole blocks drop out of view
function woods(O, E) {
  const p = b64(O.p, Int16Array),
    C = {},
    [ico, ic0] = [1, 0].map((det) => {
      const o = new THREE.IcosahedronGeometry(1, det),
        g = o.attributes.position;
      for (let i = 0; i < g.count; i++) {
        const x = g.getX(i),
          y = g.getY(i),
          z = g.getZ(i),
          k = (det ? 1.1 : 1.2) + 0.07 * sin(x * 5 + y * 3 + z * 4) + 0.05 * sin(z * 7 - x * 3);
        o.attributes.normal.setXYZ(i, x, y, z);
        g.setXYZ(i, x * k, y * k, z * k);
      }
      return o;
    });
  const m = patch(new THREE.MeshLambertMaterial({ color: '#fff' }), (q) => {
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(instanceMatrix*vec4(position,1.)).xyz;');
    q.fragmentShader = q.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vW;`)
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n{vec2 q=vec2(vW.x+vW.y*.6,vW.z-vW.y*.5);float f=abs(dot(normalize(vNormal),normalize(vViewPosition))),a=vn(vec2(vW.x-vW.z,vW.y*1.3)*1.9)*.6+vn(vec2(vW.x+vW.z,vW.y*1.2)*4.7)*.4;if(f<.62*a)discard;diffuseColor.rgb*=(.22+1.1*fb(q*1.1)+.55*vn(q*3.7))*(.75+.4*a);}',
      );
  });
  for (let i = 0; i < O.n; i++) {
    if ((i * 7919) % 1000 > 560) continue;
    const x = p[i * 4] / 16,
      v = p[i * 4 + 1] / 16;
    if (v < -784) continue;
    const L = (C[floor(x / 340) + ',' + floor(v / 340)] ||= []),
      y = p[i * 4 + 3] / 16,
      h = p[i * 4 + 2] / 16;
    L.push([x, y, -v, h, i]);
    if (v > 700 && abs(x) < 900 && h > 5)
      for (let j = 1; j < 4; j++) {
        const a = i * 1.7 + j * 2.1;
        L.push([x + cos(a) * 3.4, y + h * (0.1 * j - 0.24), -v + sin(a) * 3.4, h * 0.72, i + j * 53]);
      }
  }
  const M = new THREE.Matrix4(),
    K = new THREE.Color(),
    out = [];
  for (const l of Object.values(C)) {
    const o = new THREE.InstancedMesh(ico, m, l.length);
    l.forEach(([x, y, z, h, i], k) => {
      const w = 5.2 + ((i * 31) % 100) / 38;
      o.setMatrixAt(k, M.makeScale(w, max(2.4, h * 0.4), w).setPosition(x, y + h * 0.6, z));
      o.setColorAt(k, K.setHSL(0.21 + ((i * 31) % 17) / 420, 0.36, 0.15 + ((i * 13) % 23) / 460));
    });
    o.computeBoundingSphere();
    swap(o, ic0, 620);
    out.push(o);
  }
  return out;
}

// ---- the road ribbons, with their paint
function ribbons(E) {
  const P = [],
    N = [],
    Q = [],
    I = [];
  for (const k in E.R) {
    const { P: R, L } = E.R[k];
    let b = P.length / 3;
    R.forEach((p, i) => {
      const a = R[max(0, i - 1)],
        c = R[min(R.length - 1, i + 1)],
        l = hypot(c[0] - a[0], c[1] - a[1]) || 1,
        tx = (c[0] - a[0]) / l,
        tz = (c[1] - a[1]) / l,
        half = p[3] ? 5.4 : 4.6;
      for (const s of [-1, 1]) {
        P.push(p[0] - tz * s * half, p[2] + 0.02, p[1] + tx * s * half);
        N.push(0, 1, 0);
        Q.push(s * half, L[i], p[3]);
      }
      if (i) {
        const j = b + i * 2;
        I.push(j - 2, j - 1, j + 1, j - 2, j + 1, j);
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aR', new THREE.Float32BufferAttribute(Q, 3));
  g.setIndex(I);
  const o = new THREE.Mesh(
    g,
    patch(
      Object.assign(
        new THREE.MeshStandardMaterial({
          roughness: 0.9,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
        { userData: { rx: 1 } },
      ),
      (s) => {
        vary(s, 'attribute vec3 aR;varying vec3 vR;', 'vR=aR;');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vR;float gRo;')
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
{vec2 p=vW.xz;float n=fb(p*.35),g=vm(p*17.),f=step(.5,vR.z);float aw=max(.02,fwidth(vR.x)*.8);vec3 as=vec3(.1,.099,.098)*(.76+.42*n)*(.9+.18*g),cc=vec3(.33,.32,.3)*(.76+.34*n)*(.92+.14*vn(vec2(vR.x*40.,vR.y*.4)));cc*=1.-.3*smoothstep(.47,.5,abs(fract(vR.y/9.14)-.5));vec3 c=mix(as,cc,f);float wh=exp(-pow(abs(abs(vR.x)-1.85)-.75,2.)*5.);c*=1.-.16*wh;
float e=4.02,l=0.;l=max(l,1.-smoothstep(.055,.055+aw,abs(vR.x)))*step(fract(vR.y/12.2),.25);float r=1.-smoothstep(.06,.06+aw,abs(vR.x-e)),y=1.-smoothstep(.06,.06+aw,abs(vR.x+e));float wr=.55+.4*smoothstep(.2,.6,fb(p*1.7));c=mix(c,vec3(.62,.61,.57),max(l,r)*wr);c=mix(c,vec3(.62,.4,.06),y*wr);
c*=1.-.35*uWet;gRo=mix(.9,.3,uWet);diffuseColor.rgb=c;}`,
          )
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;');
      },
    ),
  );
  o.receiveShadow = true;
  o.frustumCulled = false;
  return o;
}

// ---- the Talmadge bridge. s runs along its axis in metres, w across it
const AX = { a: [-1183, 923], t: [0.30794, 0.95141] },
  ax = (s, w) => [AX.a[0] + AX.t[0] * s + AX.t[1] * w, -(AX.a[1] + AX.t[1] * s - AX.t[0] * w)],
  TW = [643.5, 979],
  CW = -7.5,
  HW = 12.1;
function bridge(E) {
  const B = new Solid(),
    K = [0.56, 0.55, 0.51],
    K2 = [0.47, 0.46, 0.43],
    K3 = [0.38, 0.37, 0.35],
    nb = E.R.nb,
    yaw = atan2(AX.t[0], -AX.t[1]),
    deck = (s) => {
      const [x, z] = ax(s, -1.6),
        r = E.road(x, z, 45, 14) || E.road(x, z, 20, 14);
      return r ? r.y : 0;
    };
  // deck edges, soffit, parapets
  for (const k in E.R) {
    const { P: R } = E.R[k],
      at = (i, w, dy) => {
        const p = R[i],
          a = R[max(0, i - 1)],
          c = R[min(R.length - 1, i + 1)],
          l = hypot(c[0] - a[0], c[1] - a[1]) || 1;
        return [p[0] - ((c[1] - a[1]) / l) * w, p[2] + dy, p[1] + ((c[0] - a[0]) / l) * w];
      };
    for (let i = 0; i < R.length - 1; i++) {
      const f = max(R[i][3], R[i + 1][3]);
      if (!f) continue;
      const j = i + 1,
        s = (R[i][0] - AX.a[0]) * AX.t[0] + (-R[i][1] - AX.a[1]) * AX.t[1],
        c = f === 2 && s > 500 && s < 1123 ? 1 : 0,
        ed = c ? 6.35 : 5.45,
        th = c ? 1.55 : 2.1,
        sides = f === 2 ? [1] : [1, -1];
      const pr = [
        [4.98, 0],
        [5.06, 0.12],
        [5.16, 0.3],
        [5.24, 0.92],
        [5.42, 0.92],
        [5.42, 0],
        [ed, 0],
        [ed, -th],
      ];
      for (const e of sides)
        for (let q = 0; q < pr.length - 1; q++) {
          const [a, b] = pr[q],
            [m, d] = pr[q + 1];
          B.q(at(i, a * e, b), at(j, a * e, b), at(j, m * e, d), at(i, m * e, d), q > 5 ? K2 : K);
        }
      B.q(at(i, ed, -th), at(j, ed, -th), at(j, f === 2 ? -5.9 : -ed, -th), at(i, f === 2 ? -5.9 : -ed, -th), K3);
      if (c) for (const w of [2.2, -1.5]) B.q(at(i, w, -th), at(j, w, -th), at(j, w, -th - 0.4), at(i, w, -th - 0.4), K3);
      if (f === 2 && k === 'nb')
        for (let q = 0; q < 4; q++) {
          const m = [
              [-4.98, 0],
              [-5.16, 0.3],
              [-5.24, 0.92],
              [-5.5, 0.92],
              [-5.7, 0],
            ],
            a = m[q],
            b = m[q + 1];
          B.q(at(i, a[0], a[1]), at(j, a[0], a[1]), at(j, b[0], b[1]), at(i, b[0], b[1]), K);
        }
    }
    // columns under the approaches and ramps
    let next = 20;
    for (let s = 0; s < E.R[k].len; s += 6) {
      const q = E.along(k, s);
      if (!q.f || s < next) continue;
      const S = (q.x - AX.a[0]) * AX.t[0] + (-q.z - AX.a[1]) * AX.t[1],
        two = q.f === 2;
      if (two && (k === 'sb' || (S > 470 && S < 1150))) continue;
      const Y = atan2(q.tx, q.tz),
        C = two ? E.along(k, s, -5.35) : q,
        gy = max(-16, E.dem(C.x, C.z)) - 0.8,
        top = q.y - 2.1;
      if (top - gy < 3.4) continue;
      next = s + (two ? 38 : 27);
      if (two) {
        B.bx(C.x, top - 1.7, C.z, 11.2, 1.7, 1.05, K2, Y);
        for (const e of [-6.4, 6.4]) B.bx(C.x + cos(Y) * e, gy, C.z - sin(Y) * e, 1.15, top - 1.7 - gy, 0.95, K, Y);
      } else {
        B.bx(C.x, top - 1.3, C.z, 4.6, 1.3, 0.9, K2, Y);
        B.bx(C.x, gy, C.z, 1.05, top - 1.3 - gy, 0.8, K, Y);
      }
    }
  }
  // towers: pairs of tapering legs just outside the deck, tied together below the road and high above it
  for (const s of TW) {
    const oct = (w, hx, hz, y) => {
      const c = 0.55,
        L = [
          [-hx + c, -hz],
          [hx - c, -hz],
          [hx, -hz + c],
          [hx, hz - c],
          [hx - c, hz],
          [-hx + c, hz],
          [-hx, hz - c],
          [-hx, -hz + c],
        ];
      return L.map(([a, b]) => {
        const p = ax(s + b, CW + w + a);
        return [p[0], y, p[1]];
      }).reverse();
    };
    for (const e of [-1, 1]) {
      const w = e * (HW + 0.75);
      B.loft([oct(w, 1.75, 3.7, -15), oct(w, 1.6, 3.3, 40), oct(w, 1.35, 2.7, 66), oct(w, 1.3, 2.35, 115.4)], K);
      for (const h of [40, 66]) B.loft([oct(w, 1.85, 3.5, h - 0.5), oct(w, 1.85, 3.5, h + 0.5)], K2);
      B.loft([oct(w, 1.5, 2.6, 115), oct(w, 1.2, 2, 116.6)], K2);
      B.loft([oct(w, 6, 9, -15), oct(w, 6, 9, -8.6)], K3);
    }
    for (const [a, b, h] of [
      [78, 82, 1.7],
      [deck(s) - 6.6, deck(s) - 2.9, 2.4],
    ]) {
      const r = (w, y) =>
        [
          [-h, a],
          [h, a],
          [h, b],
          [-h, b],
        ].map(([q, t]) => {
          const p = ax(s + q, CW + w);
          return [p[0], t, p[1]];
        });
      B.loft([r(-HW), r(HW)], K);
    }
  }
  for (const s of [501, 1122]) {
    const [x, z] = ax(s, CW),
      gy = max(-16, E.dem(x, z)) - 1,
      top = deck(s) - 1.9;
    for (const e of [-8.6, 8.6]) {
      const p = ax(s, CW + e);
      B.bx(p[0], gy, p[1], 1.5, top - gy, 2, K, yaw);
    }
    B.bx(x, top - 2.4, z, 12, 2.4, 1.9, K2, yaw);
  }
  const o = B.mesh(conc());
  o.frustumCulled = false;
  // 36 stays from each leg, 18 to the river and 18 back to land
  const T = [];
  TW.forEach((s, k) => {
    for (const e of [-1, 1])
      for (const d of [-1, 1])
        for (let i = 0; i < 18; i++) {
          const river = d > 0 === (k === 0),
            S = s + d * (river ? 9.6 + i * 8.85 : 9 + i * 7.86),
            h = 68.6 + (43.8 * i) / 17,
            a = ax(s + d * 1.2, CW + e * HW),
            b = ax(S, CW + e * HW);
          T.push([V3(a[0], h, a[1]), V3(b[0], deck(S) + 0.7, b[1])]);
        }
  });
  const cg = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true),
    cb = new THREE.InstancedMesh(
      cg,
      patch(new THREE.MeshStandardMaterial({ color: '#d9d5c2', roughness: 0.55 }), (q) => {
        q.vertexShader = q.vertexShader.replace(
          '#include <begin_vertex>',
          'vec3 transformed=position;{vec4 m=modelViewMatrix*instanceMatrix*vec4(0.,position.y,0.,1.);transformed.xz*=max(.12,length(m.xyz)*.00062);}',
        );
      }),
      T.length,
    ),
    M = new THREE.Matrix4(),
    qn = new THREE.Quaternion(),
    up = V3(0, 1, 0);
  T.forEach(([a, b], i) => {
    const d = b.clone().sub(a),
      l = d.length();
    cb.setMatrixAt(i, M.compose(a.clone().addScaledVector(d, 0.5), qn.setFromUnitVectors(up, d.normalize()), V3(1, l, 1)));
  });
  cb.frustumCulled = false;
  cb.castShadow = true;
  {
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = (q) => {
      q.vertexShader = q.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;transformed.xz*=.13;');
    };
    cb.customDepthMaterial = d;
  }
  // lights: road lamps, red beacons on the towers, green over the channel
  const L = [],
    q = (p, c, r) => L.push([p, c, r]);
  for (const s of TW)
    for (const e of [-1, 1]) {
      const p = ax(s, CW + e * (HW + 0.75));
      q([p[0], 118.4, p[1]], [1, 0.08, 0.04], 5);
    }
  for (const w of [-20.5, 5.5]) {
    const p = ax(811, w);
    q([p[0], deck(811) - 2.4, p[1]], [0.1, 1, 0.35], 3);
  }
  const masts = new Solid();
  for (let s = 60; s < 2000; s += 46) {
    const S = s,
      p = ax(S, CW),
      r = E.road(p[0], p[1], 45, 12) || E.road(p[0], p[1], 15, 12);
    if (!r || r.f !== 2 || S > 1500 || TW.some((t) => abs(t - S) < 9)) continue;
    masts.bx(p[0], r.y + 0.8, p[1], 0.09, 9.2, 0.09, [0.4, 0.41, 0.42], yaw);
    masts.bx(p[0], r.y + 9.9, p[1], 2.1, 0.1, 0.07, [0.4, 0.41, 0.42], yaw);
    for (const e of [-1, 1]) {
      const h = ax(S, CW + e * 2.1);
      q([h[0], r.y + 9.8, h[1]], [1, 0.72, 0.42], 2.2);
    }
  }
  const mm = masts.mesh(o.material);
  mm.frustumCulled = false;
  return { o: [o, cb, mm], L, deck };
}
const sparks = (L) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      L.flatMap((l) => l[0]),
      3,
    ),
  );
  g.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      L.flatMap((l) => l[1]),
      3,
    ),
  );
  g.setAttribute(
    'r',
    new THREE.Float32BufferAttribute(
      L.map((l) => l[2]),
      1,
    ),
  );
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uNight: U.uNight, uTime: U.uTime, uH: { value: 900 } },
    vertexShader:
      'attribute vec3 color;attribute float r;varying vec3 c;uniform float uNight,uTime,uH;void main(){vec4 p=modelViewMatrix*vec4(position,1.);c=color*(color.r>.9&&color.g<.2?step(.45,fract(uTime*.5)):1.)*max(uNight,.0);gl_Position=projectionMatrix*p;gl_PointSize=clamp(r*uH/-p.z,2.5,60.);if(uNight<.03)gl_Position.z=9.;}',
    fragmentShader:
      'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(exp(-d*d*9.)*3.+exp(-d*3.)*.35),1.);}',
  });
  const o = new THREE.Points(g, m);
  o.frustumCulled = false;
  o.renderOrder = 6;
  return o;
};

// ---- the river
function water() {
  const u = {
      uLv: { value: 0 },
      uFl: { value: 1 },
      uK: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uKl: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, 0)) },
    },
    g = new THREE.PlaneGeometry(3000, 1910);
  g.rotateX(-PI / 2);
  g.translate(-200, 0, -2105);
  const m = patch(
    Object.assign(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.1, metalness: 0 }), { userData: { rx: 1 } }),
    (s) => {
      Object.assign(s.uniforms, u);
      vary(s);
      s.fragmentShader = '#define RT_OPEN\n' + s.fragmentShader;
      s.fragmentShader = s.fragmentShader
        .replace(
          'uniform float uWet,uNight,uTime;',
          `uniform float uWet,uNight,uTime;
uniform vec4 uK[4];uniform vec3 uKl[4];uniform float uFl,uRainA;float gFo,gRo;
float wv(vec2 p){float t=uTime*.55;vec2 f=vec2(uFl*.35,0.)*t;return fb(p*.16+f*.16+vec2(t*.05,-t*.09))*1.1+fb(p*.55+f*.55+vec2(-t*.21,t*.16))*.42+vn(p*1.9+f*1.9+vec2(t*.6,t*.35))*.13;}
void wake(vec2 p,out float h,out float fo){h=0.;fo=0.;for(int i=0;i<4;i++){if(uKl[i].x<.1)continue;vec2 d=p-uK[i].xy,t=uK[i].zw;float a=-dot(d,t)+uKl[i].x*.5,b=abs(d.x*t.y-d.y*t.x),bm=uKl[i].y,v=uKl[i].z;if(a<-2.)continue;float w=bm*.45+a*.2;float ar=1.-smoothstep(120.,520.,a);float e=b-w;h+=ar*v*(exp(-e*e*.06)*.55*sin(e*1.1)+exp(-b*b/(bm*bm*.6))*step(uKl[i].x,a)*.5*(vn(p*1.3+uTime*.7)-.5));fo+=ar*v*(exp(-e*e*.35)*.6*(1.-smoothstep(10.,130.,a))+exp(-b*b/(bm*bm*.22))*smoothstep(uKl[i].x-4.,uKl[i].x+3.,a)*(1.-smoothstep(uKl[i].x,uKl[i].x+190.,a)));}}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
{vec2 p=vW.xz;float h,f;wake(p,h,f);float n=fb(p*.02+vec2(uTime*.004*uFl,0.));gFo=smoothstep(.35,.85,f*(.35+1.1*vn(p*2.3+uTime*.4)*vn(p*.9)*1.8));vec3 c=mix(vec3(.075,.064,.036),vec3(.13,.11,.066),n);c=mix(c,vec3(.5,.49,.43),gFo*.8);diffuseColor.rgb=c;gRo=mix(.07+.1*smoothstep(60.,900.,distance(vW,cameraPosition)),.8,gFo);}`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;')
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
{vec2 p=vW.xz;float d=distance(vW,cameraPosition),e=.12+d*.004;float h0,h1,h2,f;wake(p,h0,f);wake(p+vec2(e,0.),h1,f);wake(p+vec2(0.,e),h2,f);float a=wv(p),b=wv(p+vec2(e,0.)),c=wv(p+vec2(0.,e));float k=mix(.62,.2,smoothstep(80.,900.,d));vec3 w=normalize(vec3(-((b-a)*k+(h1-h0)*.35)/e,1.,-((c-a)*k+(h2-h0)*.35)/e));if(uRainA>.02)w=normalize(w+vec3(vn(p*9.+uTime*7.)-.5,0.,vn(p*9.+31.-uTime*7.)-.5)*.35*uRainA*(1.-smoothstep(20.,140.,d)));normal=normalize((viewMatrix*vec4(w,0.)).xyz);}`,
        );
    },
  );
  const o = new THREE.Mesh(g, m);
  o.receiveShadow = true;
  o.frustumCulled = false;
  return { o, u };
}

// ---- boats
const hull = (B, L, w, y0, y1, k, boot, o = {}) => {
  const n = 16,
    R = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      z = (t - 0.5) * L,
      f = t > 0.72 ? sqrt(max(0, 1 - ((t - 0.72) / 0.28) ** (o.p || 2))) : 1,
      a = t < 0.06 ? 0.82 + (0.18 * t) / 0.06 : 1,
      h = (w / 2) * f * a,
      sh = (o.sheer || 0) * max(0, (t - 0.6) / 0.4) ** 2,
      fl = t > 0.72 ? 0.55 : 0.94;
    R.push([
      [-h * fl * 0.9, y0, z - (t > 0.9 ? L * 0.012 : 0)],
      [-h * lp(fl, 1, 0.5), lp(y0, y1, 0.38), z],
      [-h, y1 + sh, z + (t > 0.95 ? L * 0.012 : 0)],
      [h, y1 + sh, z + (t > 0.95 ? L * 0.012 : 0)],
      [h * lp(fl, 1, 0.5), lp(y0, y1, 0.38), z],
      [h * fl * 0.9, y0, z - (t > 0.9 ? L * 0.012 : 0)],
    ]);
  }
  B.loft(R, (i, j) => (j === 2 ? o.deck || [0.35, 0.2, 0.16] : j === 0 || j === 4 ? boot : j === 5 ? boot : k));
};
const boatM = () =>
  patch(
    Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), {}),
    (s) => {
      vary(s);
      s.fragmentShader = s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n{float st=vn(vec2((vO.x+vO.z)*1.3,vO.y*.12));diffuseColor.rgb=mix(diffuseColor.rgb*(.86+.2*fb(vO.xz*.2+vO.y*.3)),vec3(.23,.11,.06),smoothstep(.72,.95,st)*.35);}',
      );
    },
  );
// rows of windows as separate dark quads that light at night
const lit = () =>
  patch(new THREE.MeshStandardMaterial({ color: '#10161a', roughness: 0.15 }), (s) => {
    vary(s);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance+=vec3(1.,.7,.38)*uNight*1.6*step(.3,h21(floor(vO.xz*.45)+floor(vO.y*.5)));',
    );
  });
function windows(B, x, y, z0, z1, h, n, s) {
  const w = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const a = z0 + w * (i + 0.22),
      b = z0 + w * (i + 0.78);
    B.q([x, y, a], [x, y, b], [x, y + h, b], [x, y + h, a], [0, 0, 0]);
  }
}
function ship(bM, wM) {
  const g = new THREE.Group(),
    B = new Solid(),
    Wn = new Solid(),
    L = 292,
    w = 40;
  hull(B, L, w, -2.4, 12.4, [0.055, 0.1, 0.17], [0.34, 0.06, 0.045], { sheer: 4.2, p: 2.4 });
  const zb = -74;
  B.bx(0, 12.4, zb, 18.6, 31, 6.4, [0.82, 0.81, 0.77]);
  B.bx(0, 40.5, zb + 0.6, 20.4, 3, 5.2, [0.86, 0.85, 0.81]);
  B.bx(0, 43.5, zb, 7, 2.2, 3.4, [0.8, 0.8, 0.76]);
  B.bx(0, 45, zb, 0.35, 11, 0.35, [0.7, 0.7, 0.68]);
  B.bx(0, 12.4, zb - 14, 6.6, 27, 4.2, [0.5, 0.13, 0.07]);
  B.bx(0, 39, zb - 14, 5.2, 3, 3.2, [0.06, 0.06, 0.065]);
  for (const z of [118, 128]) B.bx(0, 13, z, 0.5, 9, 0.5, [0.75, 0.73, 0.68]);
  for (let f = 0; f < 9; f++)
    for (const e of [1, -1]) {
      for (let i = 0; i < 11; i++) {
        const x0 = -16.5 + i * 3 + 0.8;
        Wn.q(
          [x0, 15 + f * 3, zb + e * 6.45],
          [x0 + 1.4, 15 + f * 3, zb + e * 6.45],
          [x0 + 1.4, 16.1 + f * 3, zb + e * 6.45],
          [x0, 16.1 + f * 3, zb + e * 6.45],
          [0, 0, 0],
        );
      }
      windows(Wn, e * 18.65, 15 + f * 3, zb - 5.6, zb + 5.6, 1.1, 5);
    }
  windows(Wn, 20.45, 41.2, zb - 4, zb + 5, 1.4, 6);
  windows(Wn, -20.45, 41.2, zb - 4, zb + 5, 1.4, 6);
  Wn.q([-19, 41.2, zb + 5.85], [19, 41.2, zb + 5.85], [19, 42.7, zb + 5.85], [-19, 42.7, zb + 5.85], [0, 0, 0]);
  g.add(B.mesh(bM), Wn.mesh(wM));
  const S = [],
    bays = [];
  for (let z = -139; z < -92; z += 14.4) bays.push(z);
  for (let z = -60; z < 112; z += 14.4) bays.push(z);
  let sd = 5;
  const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  bays.forEach((z, b) => {
    const t0 = z > 96 ? 3 : 5 + floor(r() * 3),
      nr = z > 84 ? 11 : 15;
    for (let i = 0; i < nr; i++)
      S.push([(i - (nr - 1) / 2) * 2.52, z, max(1, t0 - floor(r() * 1.7) - (r() < 0.08 ? 2 : 0)), b * 40 + i]);
  });
  const im = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      patch(new THREE.MeshStandardMaterial({ roughness: 0.62 }), (s) => {
        vary(
          s,
          'varying float vI;varying vec3 vN2;varying vec3 vS;',
          'vI=float(gl_InstanceID);vN2=normal;vS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));',
        );
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vI;varying vec3 vN2;varying vec3 vS;')
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>\n{float y=vO.y*vS.y/2.6,t=floor(y-.0001),hz=step(vO.z,0.)*step(.5,h21(vec2(vI,t+40.)));float r=h21(vec2(vI*1.7+hz*9.,t+3.));vec3 c=r<.2?vec3(.33,.07,.04):r<.36?vec3(.05,.12,.26):r<.5?vec3(.42,.2,.05):r<.62?vec3(.06,.2,.15):r<.75?vec3(.5,.49,.46):r<.86?vec3(.2,.21,.22):r<.94?vec3(.12,.27,.38):vec3(.45,.36,.12);float q=abs(vN2.y)>.5?vO.x*vS.x:abs(vN2.x)>.5?vO.z*vS.z:vO.x*vS.x;float fw=fwidth(q/.28);c*=mix(1.,.72+.42*step(.5,fract(q/.28)),1.-smoothstep(.3,.9,fw));float sy=fract(y);if(abs(vN2.y)<.5){c*=1.-.6*smoothstep(.44,.49,abs(sy-.5));float ez=abs(vN2.x)>.5?min(abs(vO.z),.5-abs(vO.z))*vS.z:9.;c*=1.-.5*(1.-smoothstep(.05,.16,ez))*step(.5,h21(vec2(vI,t+40.)));}c*=.8+.3*vn(vO.xz*vS.xz*.7+t);diffuseColor.rgb=c;}`,
          );
      }),
      S.length,
    ),
    M = new THREE.Matrix4();
  S.forEach(([x, z, t], i) => im.setMatrixAt(i, M.makeScale(2.44, t * 2.6, 12.9).setPosition(x, 13.2, z)));
  im.castShadow = im.receiveShadow = true;
  im.frustumCulled = false;
  g.add(im);
  return g;
}
function tug(bM, wM) {
  const g = new THREE.Group(),
    B = new Solid(),
    w = new Solid();
  hull(B, 29, 10.4, -1.2, 2.3, [0.06, 0.07, 0.08], [0.3, 0.06, 0.04], { sheer: 1.6, p: 2 });
  B.bx(0, 2.2, 0.5, 3.6, 3, 6.2, [0.7, 0.16, 0.06]);
  B.bx(0, 5.2, 2.4, 2.7, 2.7, 2.7, [0.78, 0.76, 0.7]);
  B.bx(0, 7.9, 2.4, 3, 0.25, 3, [0.7, 0.16, 0.06]);
  for (const e of [-1.7, 1.7]) B.bx(e, 5.2, -3.4, 0.55, 3.6, 0.7, [0.08, 0.08, 0.08]);
  B.bx(0, 8, 2.2, 0.1, 4.6, 0.1, [0.6, 0.6, 0.6]);
  for (const e of [-2.74, 2.74]) windows(w, e, 6.4, 0, 4.9, 1, 4);
  w.q([-2.4, 6.4, 5.14], [2.4, 6.4, 5.14], [2.4, 7.4, 5.14], [-2.4, 7.4, 5.14], [0, 0, 0]);
  g.add(B.mesh(bM), w.mesh(wM));
  return g;
}
function ferry(bM, wM) {
  const g = new THREE.Group(),
    B = new Solid(),
    w = new Solid();
  hull(B, 20, 6.4, -0.7, 1.5, [0.86, 0.85, 0.8], [0.1, 0.24, 0.28], { sheer: 0.5, p: 2.2, deck: [0.5, 0.47, 0.42] });
  B.bx(0, 1.5, -1.2, 2.7, 0.9, 6.6, [0.86, 0.85, 0.8]);
  B.bx(0, 4, -1.2, 3.1, 0.22, 7.4, [0.12, 0.32, 0.36]);
  for (const x of [-2.6, 2.6]) for (let z = -7.6; z < 5.6; z += 2.15) B.bx(x, 2.4, z, 0.07, 1.6, 0.07, [0.86, 0.85, 0.8]);
  B.bx(0, 4.2, 2.6, 1.5, 1.9, 1.5, [0.86, 0.85, 0.8]);
  B.bx(0, 6.1, 2.6, 1.8, 0.15, 1.8, [0.12, 0.32, 0.36]);
  for (const x of [-1.53, 1.53]) windows(w, x, 4.9, 1.2, 4, 0.9, 3);
  w.q([-1.3, 4.9, 4.13], [1.3, 4.9, 4.13], [1.3, 5.8, 4.13], [-1.3, 5.8, 4.13], [0, 0, 0]);
  for (const x of [-2.2, 2.2]) for (let z = -6.5; z < 4.4; z += 1.4) B.bx(x * 0.7, 1.55, z, 0.7, 0.45, 0.3, [0.35, 0.26, 0.16]);
  g.add(B.mesh(bM), w.mesh(wM));
  return g;
}
function paddler(bM, wM) {
  const g = new THREE.Group(),
    B = new Solid(),
    w = new Solid(),
    Wt = [0.88, 0.87, 0.83],
    Rd = [0.5, 0.07, 0.05];
  hull(B, 46, 13.6, -1, 1.7, Wt, Rd, { p: 2.2, deck: [0.45, 0.36, 0.26] });
  [
    [1.7, 6.1, 17.5, -1],
    [4.75, 5.8, 16, -1.5],
    [7.8, 4.2, 9.5, 1],
  ].forEach(([y, hx, hz, z], i) => {
    B.bx(0, y, z, hx - 1.4, 2.8, hz - 1.6, [0.9, 0.8, 0.56]);
    B.bx(0, y + 2.8, z, hx + 0.3, 0.22, hz + 1, Wt);
    B.bx(0, y + 2.62, z, hx + 0.34, 0.17, hz + 1.04, Rd);
    // strings of bulbs along every deck
    for (const e of [-1, 1])
      for (let q = -hz; q <= hz; q += 0.7)
        w.bx(e * (hx + 0.36), y + 2.5 - 0.14 * abs(sin(q * 1.31)), z + q, 0.045, 0.09, 0.045, [1, 0.86, 0.55]);
    for (const e of [-1, 1]) {
      for (let q = -hz; q <= hz; q += 2.4) B.bx(e * hx, y, z + q, 0.07, 2.8, 0.07, Wt);
      for (const h of [0.55, 1.05]) B.bx(e * hx, y + h, z, 0.03, 0.05, hz, Wt);
      windows(w, e * (hx - 1.37), y + 0.8, z - hz + 2, z + hz - 2, 1.35, floor(hz / 1.3));
    }
  });
  B.bx(0, 10.9, 6, 1.7, 2.2, 1.7, Wt);
  B.bx(0, 13.1, 6, 2.1, 0.3, 2.1, Rd);
  for (const e of [-1, 1]) {
    windows(w, e * 1.73, 11.6, 4.7, 7.3, 1, 2);
    const R = (y) =>
      Array.from({ length: 10 }, (_, k) => [
        e * 3.4 + cos(k * 0.6283) * (y > 17.4 ? 0.95 : 0.5),
        y,
        10 + sin(k * 0.6283) * (y > 17.4 ? 0.95 : 0.5),
      ]);
    B.loft([R(7.8), R(17.2), R(18.2)], [0.05, 0.05, 0.055]);
    // the crowns on the stacks
    for (let k = 0; k < 10; k++) {
      const a = k * 0.6283;
      B.bx(e * 3.4 + cos(a) * 0.98, 18.1, 10 + sin(a) * 0.98, 0.1, 0.95, 0.1, [0.06, 0.06, 0.065]);
      B.bx(e * 3.4 + cos(a) * 1.08, 18.85, 10 + sin(a) * 1.08, 0.14, 0.28, 0.14, [0.06, 0.06, 0.065]);
    }
  }
  const pw = new THREE.Group(),
    P = new Solid();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * PI,
      c = cos(a),
      s = sin(a);
    P.q([-4.4, c * 3.2, s * 3.2], [4.4, c * 3.2, s * 3.2], [4.4, c * 2.3, s * 2.3], [-4.4, c * 2.3, s * 2.3], Rd);
    for (const e of [-4.3, 0, 4.3]) P.q([e, 0, 0], [e + 0.12, 0, 0], [e + 0.12, c * 3, s * 3], [e, c * 3, s * 3], Rd);
  }
  const pm = P.mesh(bM);
  pw.add(pm);
  pw.position.set(0, 2.3, -24.6);
  for (const e of [-5, 5]) B.bx(e, 1.7, -23.2, 0.25, 1.2, 3, Wt);
  g.add(B.mesh(bM), w.mesh(wM), pw);
  g.userData.wheel = pw;
  return g;
}

// ---- River Street's own pieces, in the same kit as the houses
const figure = (M, x, y, z, k, c, gown = 1, yaw = 0) => {
  const X = (a, b) => [x + (a * cos(yaw) + b * sin(yaw)) * k, z + (b * cos(yaw) - a * sin(yaw)) * k];
  const bl = copper;
  const R = (rows, dx = 0, dz = 0) => {
    const p = X(dx, dz);
    turn(
      M,
      p[0],
      y,
      p[1],
      rows.map(([r, h]) => [r * k, h * k]),
      14,
      bl,
      c,
    );
  };
  if (gown)
    R([
      [0.36, 0],
      [0.34, 0.1],
      [0.27, 0.7],
      [0.2, 1.05],
      [0.25, 1.3],
      [0.23, 1.42],
      [0.08, 1.5],
      [0.075, 1.56],
    ]);
  else {
    R(
      [
        [0.12, 0],
        [0.1, 0.12],
        [0.09, 0.5],
        [0.12, 0.85],
      ],
      -0.11,
      0.02,
    );
    R(
      [
        [0.12, 0],
        [0.1, 0.12],
        [0.09, 0.5],
        [0.12, 0.85],
      ],
      0.12,
      -0.05,
    );
    R([
      [0.27, 0.55],
      [0.25, 0.8],
      [0.19, 1.02],
      [0.25, 1.3],
      [0.22, 1.42],
      [0.08, 1.5],
      [0.075, 1.56],
    ]);
  }
  R([
    [0.001, 1.53],
    [0.085, 1.57],
    [0.1, 1.67],
    [0.085, 1.76],
    [0.001, 1.8],
  ]);
  const arm = (s, P) =>
    pipe(
      M,
      P.map(([a, h, b]) => {
        const p = X(a * s, b);
        return [p[0], y + h * k, p[1], 0.055 * k];
      }),
      8,
      bl,
      c,
    );
  arm(1, [
    [0.24, 1.38, 0],
    [0.34, 1.14, 0.05],
    [0.3, 0.98, 0.26],
  ]);
  arm(-1, [
    [0.24, 1.38, 0],
    [0.36, 1.16, 0.06],
    [0.42, 1.3, 0.3],
  ]);
};
export function waterfront(E, D, gy, boxes, O) {
  places(D);
  const out = [],
    g = (u, v) => gy(u, -v),
    mk = (f) => {
      const M = new Mesh();
      M.id = 2045;
      M.base = 0;
      M.col = null;
      f(M);
      return M;
    },
    solid = (a, b, c, d, h = 40, y) => boxes.push([a, -d, c, -b, 2045, h]);
  // City Hall: rough granite up to Bay Street, limestone above, a drum and a gilded dome (54.6 m of it above the laser's zero)
  {
    const M = mk((M) => {
      const x0 = 5,
        x1 = 31,
        v0 = 1125,
        v1 = 1150.5,
        yB = 0.75,
        yR = g(18, 1154) - 0.2,
        C = '#cfc5b0',
        C2 = '#ddd5c3',
        cx = 18,
        cz = -1137.4;
      M.lite = true;
      building(
        M,
        {
          id: 'chs',
          f: 'S',
          r: [[x0, v0, x1, v1, 21.2]],
          fl: 4,
          base: 0,
          bays: 7,
          m: 'stucco',
          c: C,
          co: 'parapet',
          hd: 'round',
          door: 3,
          st: 'none',
          z: yB,
          sidewin: 1,
          trim: C2,
        },
        [],
        1905,
      );
      building(
        M,
        {
          id: 'chn',
          f: 'N',
          r: [[x0 - 0.35, v0 + 1, x1 + 0.35, v1 + 0.35, yB - yR + 0.4]],
          fl: 2,
          base: 0,
          bays: 7,
          m: 'stucco',
          c: '#a39c8f',
          co: 'parapet',
          hd: 'seg',
          door: 3,
          st: 'none',
          z: yR,
          sidewin: 1,
        },
        [],
        1905,
      );
      M.lite = false;
      M.base = 0;
      const S = frame(x0, yB, -v0, 'S');
      for (let i = 0; i < 4; i++) {
        const a = 13 + (i - 1.5) * 3.7;
        column(M, x0 + a, yB + 5.4, -v0 + 0.95, 0.46, 9.6, C2, stone, 14);
        box(M, S, a - 0.62, a + 0.62, 0, 5.4, 0.1, 1.6, stone, C);
      }
      box(M, S, 6.4, 19.6, 15, 16.3, 0, 1.75, stone, C2);
      box(M, S, 6.2, 19.8, 16.3, 16.6, 0, 1.95, stone, C2);
      box(M, S, 6.4, 19.6, 5.1, 5.45, 0, 1.85, stone, C2);
      for (const h of [5, 20.4])
        for (const d of ['S', 'N', 'E', 'W']) {
          const F = frame(
              d === 'S' ? x0 : d === 'N' ? x1 : d === 'E' ? x1 : x0,
              yB,
              d === 'S' ? -v0 : d === 'N' ? -v1 : d === 'E' ? -v0 : -v1,
              d,
            ),
            L = d === 'S' || d === 'N' ? 26 : 25.5;
          if (h === 5 && d === 'S') continue;
          box(M, F, -0.2, L + 0.2, h, h + 0.45, 0, 0.45, stone, C2);
        }
      // attic, drum, dome, lantern
      const y = yB + 21.2,
        F0 = { o: [cx, y, cz], a: [1, 0, 0], n: [0, 0, 1] };
      box(M, F0, -7.6, 7.6, 0, 2.6, -7.6, 7.6, stone, C, true);
      box(M, F0, -7.9, 7.9, 2.6, 3, -7.9, 7.9, stone, C2, true);
      turn(
        M,
        cx,
        y + 3,
        cz,
        [
          [6.4, 0],
          [6.4, 0.5],
          [5.4, 0.55],
          [5.4, 4.6],
          [6.5, 4.7],
          [6.5, 5.2],
          [5.7, 5.3],
        ],
        40,
        stone,
        C2,
      );
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 2 * PI;
        column(M, cx + cos(a) * 5.95, y + 3.5, cz + sin(a) * 5.95, 0.26, 4.2, C2, stone, 9);
      }
      for (const [d, a, b] of [
        ['S', 0, 1],
        ['N', 0, -1],
        ['E', 1, 0],
        ['W', -1, 0],
      ]) {
        const F = { o: [cx + a * 5.9, y + 8.2, cz + b * 5.9], a: [b, 0, -a], n: [a, 0, b] };
        box(M, F, -1.5, 1.5, 0, 2.5, -1, 0.25, stone, C2, true);
        const c = [F.o[0] + a * 0.28, F.o[1] + 1.4, F.o[2] + b * 0.28],
          P = (r, t, e = 0) => [c[0] + F.a[0] * cos(t) * r + a * e, c[1] + sin(t) * r, c[2] + F.a[2] * cos(t) * r + b * e];
        for (let i = 0; i < 20; i++)
          M.poly([P(0, 0), P(0.95, (i / 20) * 2 * PI), P(0.95, ((i + 1) / 20) * 2 * PI)], null, plain, col('#efeadb'));
        bar(M, { o: [0, 0, 0], a: [1, 0, 0], n: [0, 0, 1] }, P(0, 0, 0.04), P(0.75, 1.2, 0.04), 0.08, plain, '#1a1a1a');
        bar(M, { o: [0, 0, 0], a: [1, 0, 0], n: [0, 0, 1] }, P(0, 0, 0.04), P(0.5, 2.7, 0.04), 0.1, plain, '#1a1a1a');
      }
      const top = y + 8.3,
        H = 7.4,
        R = 5.55,
        au = '#d8a53a',
        pr = [];
      for (let i = 0; i <= 14; i++) {
        const t = (i / 14) * 1.42;
        pr.push([R * cos(t), H * sin(t)]);
      }
      turn(M, cx, top, cz, pr, 48, GM.brass, au);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 2 * PI;
        pipe(
          M,
          pr.map(([r, h]) => [cx + cos(a) * (r + 0.03), top + h, cz + sin(a) * (r + 0.03), 0.1]),
          5,
          GM.brass,
          au,
        );
      }
      turn(
        M,
        cx,
        top + H - 0.1,
        cz,
        [
          [1.5, 0],
          [1.5, 0.3],
          [1.1, 0.4],
          [1.1, 0.7],
        ],
        20,
        stone,
        C2,
      );
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 2 * PI;
        column(M, cx + cos(a) * 0.95, top + H + 0.6, cz + sin(a) * 0.95, 0.12, 2, C2, stone, 8);
      }
      turn(
        M,
        cx,
        top + H + 2.6,
        cz,
        [
          [1.25, 0],
          [1.25, 0.25],
          [1, 0.3],
          [0.85, 0.8],
          [0.4, 1.3],
          [0.14, 1.6],
          [0.1, 3.2],
          [0.001, 3.3],
        ],
        18,
        GM.brass,
        au,
      );
    });
    const o = archMesh(M);
    out.push(o);
    solid(5, 1125, 31, 1150.5, 22);
    solid(6, 1123.2, 30, 1125, 6);
  }
  // the hotel that bridges River Street
  {
    const y = g(-44, 1194),
      M = mk((M) => {
        M.lite = true;
        building(
          M,
          {
            id: 'hyb',
            f: 'W',
            r: [[-84, 1186, -2, 1206, 20]],
            fl: 6,
            base: 0,
            bays: 5,
            m: 'stucco',
            c: '#b9a48c',
            co: 'parapet',
            hd: '',
            door: -1,
            st: 'none',
            z: y + 6,
            sidewin: 1,
          },
          [],
          1981,
        );
        M.lite = false;
        const F = { o: [0, y + 6, 0], a: [1, 0, 0], n: [0, 0, 1] };
        box(M, F, -84.2, -1.8, -0.5, 0.02, -1206.2, -1185.8, stucco, '#a08d78', true);
        for (let u = -80; u < 0; u += 12.6)
          for (const v of [1189.6, 1202.8])
            lathe(
              M,
              u,
              y,
              -v,
              [
                [0.5, 0],
                [0.5, 5.6],
              ],
              14,
              stucco,
              '#a99681',
            );
        for (let u = -76; u < -2; u += 12.6) box(M, F, u - 0.6, u + 0.6, -0.56, -0.5, -1196.8, -1195.8, GM.lamp, '#ffdca8', true);
      });
    const o = archMesh(M);
    out.push(o);
    for (let u = -80; u < 0; u += 12.6) for (const v of [1189.6, 1202.8]) solid(u - 0.5, v - 0.5, u + 0.5, v + 0.5, y + 5.5);
  }
  // iron footbridges from the bluff to the old cotton offices
  {
    const M = mk((M) => {
      M.lite = false;
      for (const [u0, v0, u1, v1] of O.foot) {
        let a = [u0, v0],
          b = [u1, v1];
        if (v0 > v1) [a, b] = [b, a];
        const l = hypot(b[0] - a[0], b[1] - a[1]),
          t = [(b[0] - a[0]) / l, -(b[1] - a[1]) / l],
          A0 = [a[0] - t[0] * 2.2, a[1] + t[1] * 2.2];
        const y = max(g(A0[0], A0[1]), g(a[0], a[1])) + 0.06,
          L = l + 2.6,
          F = { o: [A0[0], y, -A0[1]], a: [t[0], 0, t[1]], n: [-t[1], 0, t[0]] },
          I = '#20302c';
        box(M, F, 0, L, -0.16, 0, -0.9, 0.9, wood, '#6f6353', true);
        for (const e of [-0.92, 0.92]) {
          bar(M, F, [0, -0.25, e], [L, -0.25, e], 0.2, iron, I);
          const n = 14,
            R = (i) => [(L * i) / n, 0.95 + 0.0, e];
          for (let i = 0; i <= n; i++) {
            bar(M, F, [(L * i) / n, -0.2, e], [(L * i) / n, 1, e], 0.045, iron, I);
            if (i < n) {
              bar(M, F, [(L * i) / n, i % 2 ? 0.95 : -0.1, e], [(L * (i + 1)) / n, i % 2 ? -0.1 : 0.95, e], 0.028, iron, I);
            }
          }
          bar(M, F, [0, 1, e], [L, 1, e], 0.07, iron, I);
          bar(M, F, [0, 0.5, e], [L, 0.5, e], 0.03, iron, I);
          const m = 12;
          for (let i = 0; i < m; i++)
            bar(
              M,
              F,
              [(L * i) / m, -0.3 - 0.85 * sin((i / m) * PI), e * 0.8],
              [(L * (i + 1)) / m, -0.3 - 0.85 * sin(((i + 1) / m) * PI), e * 0.8],
              0.09,
              iron,
              I,
            );
          for (let i = 1; i < m; i++)
            bar(M, F, [(L * i) / m, -0.25, e * 0.8], [(L * i) / m, -0.3 - 0.85 * sin((i / m) * PI), e * 0.8], 0.05, iron, I);
          for (let k = 1; k * 1.2 < L; k++)
            boxes.push([
              F.o[0] + F.a[0] * k * 1.2 + F.n[0] * e - 0.06,
              F.o[2] + F.a[2] * k * 1.2 + F.n[2] * e - 0.06,
              F.o[0] + F.a[0] * k * 1.2 + F.n[0] * e + 0.06,
              F.o[2] + F.a[2] * k * 1.2 + F.n[2] * e + 0.06,
              2045,
              y + 1.1,
              null,
              y - 0.5,
            ]);
        }
      }
    });
    const o = archMesh(M);
    o.userData.high = 14;
    out.push(o);
  }
  // quay wall, coping, bollards and the rail tracks set in the stones
  {
    const M = mk((M) => {
      M.lite = false;
      const q = O.quay,
        Z = { o: [0, 0, 0], a: [1, 0, 0], n: [0, 0, 1] };
      for (let i = 0; i < q.length - 1; i++) {
        const [a, v] = q[i],
          [b, w] = q[i + 1],
          y = max(-10.3, gy(a, -(v - 4))) + 0.16,
          Y = max(-10.3, gy(b, -(w - 4))) + 0.16,
          f = (u, V, h) => [u, h, -V],
          S = col('#8b8577'),
          T = col('#a7a193');
        M.poly(
          [f(b, w, -17), f(a, v, -17), f(a, v, y), f(b, w, Y)],
          [
            [b, 0],
            [a, 0],
            [a, 7],
            [b, 7],
          ],
          stone,
          S,
        );
        M.poly([f(a, v - 0.9, y), f(b, w - 0.9, Y), f(b, w, Y), f(a, v, y)], null, stone, T);
        M.poly([f(a, v - 0.9, y - 1.4), f(b, w - 0.9, Y - 1.4), f(b, w - 0.9, Y), f(a, v - 0.9, y)], null, stone, T);
        if (i % 5 === 2)
          turn(
            M,
            a,
            y,
            -(v - 0.5),
            [
              [0.24, 0],
              [0.2, 0.08],
              [0.17, 0.42],
              [0.27, 0.5],
              [0.27, 0.62],
              [0.001, 0.66],
            ],
            14,
            iron,
            '#15181a',
          );
        if (i % 2 === 0) bar(M, Z, [a, y, -(v - 0.12)], [a, y + 1.02, -(v - 0.12)], 0.07, iron, '#2a3331');
        for (const h of [0.55, 1.02])
          bar(M, Z, [a, y + h, -(v - 0.12)], [b, Y + h, -(w - 0.12)], h > 1 ? 0.07 : 0.03, iron, '#2a3331');
      }
      const e = D.net.e.filter((e) => /River Street/.test(e.n) && !/Access/.test(e.n));
      for (const s of e)
        for (let i = 0; i < s.p.length - 1; i++) {
          const [a, v] = s.p[i],
            [b, w] = s.p[i + 1],
            l = hypot(b - a, w - v),
            n = max(1, Math.ceil(l / 5)),
            nx = -(w - v) / l,
            nv = (b - a) / l;
          if (abs(b - a) < abs(w - v)) continue;
          for (const o of [-0.72, 0.72])
            for (let k = 0; k < n; k++) {
              const p = (t) => {
                const u = a + (b - a) * t + nx * o,
                  V = v + (w - v) * t + nv * o;
                return [u, gy(u, -V) + 0.012, -V];
              };
              bar(M, Z, p(k / n), p((k + 1) / n), 0.07, GM.brass, '#6d6a66');
            }
        }
    });
    out.push(archMesh(M, false));
  }
  // monuments of the older squares
  {
    const sq = (n) => D.squares.find((s) => s[0] === n)?.[2],
      M = mk((M) => {
        M.lite = false;
        const at = (n) => {
            const p = sq(n);
            return [p[0], g(...p), -p[1]];
          },
          sqr = (F, w, a, b, c, m = stone) => box(M, F, -w, w, a, b, -w, w, m, c, true),
          W = '#e4e0d6',
          Gr = '#b9b4aa',
          Bz = '#4a5f50';
        {
          const [x, y, z] = at('Johnson Square'),
            F = { o: [x, y, z], a: [1, 0, 0], n: [0, 0, 1] };
          sqr(F, 3, 0, 0.3, Gr);
          sqr(F, 2.3, 0.3, 0.65, Gr);
          sqr(F, 1.55, 0.65, 3.5, W);
          sqr(F, 1.75, 3.5, 3.85, W);
          const R = (w, h) =>
            [
              [-w, -w],
              [-w, w],
              [w, w],
              [w, -w],
            ].map(([a, b]) => [x + a, y + h, z + b]);
          const a = R(1.02, 3.85),
            b = R(0.66, 14),
            t = [x, y + 15.2, z];
          for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4;
            M.poly(
              [a[i], a[j], b[j], b[i]],
              [
                [0, 0],
                [2, 0],
                [2, 10],
                [0, 10],
              ],
              stone,
              col(W),
            );
            M.poly([b[i], b[j], t], null, stone, col(W));
          }
          solid(x - 1.6, -z - 1.6, x + 1.6, -z + 1.6, y + 15);
          for (const e of [-26, 26]) {
            turn(
              M,
              x + e,
              y,
              z,
              [
                [3.4, 0],
                [3.4, 0.45],
                [3.1, 0.5],
                [3.1, 0.2],
                [0.4, 0.2],
                [0.35, 0.9],
                [1.3, 1.15],
                [1.35, 1.25],
                [0.25, 1.2],
                [0.2, 1.7],
                [0.001, 1.75],
              ],
              30,
              stone,
              Gr,
            );
            solid(x + e - 2.6, -z - 2.6, x + e + 2.6, -z + 2.6, y + 0.8);
          }
        }
        {
          const [x, y, z] = at('Wright Square'),
            F = { o: [x, y, z], a: [1, 0, 0], n: [0, 0, 1] };
          sqr(F, 4.2, 0, 0.35, Gr);
          sqr(F, 3.4, 0.35, 0.75, Gr);
          sqr(F, 2.3, 0.75, 4.4, '#c9bfae');
          sqr(F, 2.6, 4.4, 4.9, W);
          for (const a of [-1, 1])
            for (const b of [-1, 1]) {
              column(M, x + a * 1.75, y + 4.9, z + b * 1.75, 0.3, 4.6, '#8f4f42', stone, 14);
              figure(M, x + a * 2, y + 10.4, z + b * 2, 0.9, Bz, 1, atan2(a, b));
            }
          sqr(F, 2.5, 9.5, 10.4, W);
          turn(
            M,
            x,
            y + 10.4,
            z,
            [
              [1.2, 0],
              [0.8, 0.5],
              [0.6, 1.1],
              [0.5, 1.3],
            ],
            20,
            stone,
            W,
          );
          turn(
            M,
            x,
            y + 12.4,
            z,
            Array.from({ length: 11 }, (_, i) => {
              const t = -PI / 2 + (i / 10) * PI;
              return [max(0.001, cos(t) * 0.85), sin(t) * 0.85];
            }),
            24,
            copper,
            Bz,
          );
          solid(x - 2.4, -z - 2.4, x + 2.4, -z + 2.4, y + 12);
          const bx = x + 15,
            bz = z + 13,
            by = gy(bx, bz);
          turn(
            M,
            bx,
            by - 0.2,
            bz,
            [
              [1.25, 0],
              [1.32, 0.5],
              [1.05, 1.15],
              [0.6, 1.55],
              [0.001, 1.66],
            ],
            11,
            stone,
            '#a08e80',
          );
          solid(bx - 1, -bz - 1, bx + 1, -bz + 1, by + 1.6);
        }
        {
          const [x, y, z] = at('Chippewa Square'),
            F = { o: [x, y, z], a: [1, 0, 0], n: [0, 0, 1] };
          sqr(F, 4, 0, 0.4, W);
          sqr(F, 3, 0.4, 0.8, W);
          sqr(F, 1.5, 0.8, 1.3, W);
          sqr(F, 1.15, 1.3, 4.1, W);
          sqr(F, 1.4, 4.1, 4.5, W);
          figure(M, x, y + 4.5, z, 1.62, Bz, 0, 0);
          for (const a of [-1, 1])
            for (const b of [-1, 1])
              turn(
                M,
                x + a * 3.4,
                y + 0.4,
                z + b * 3.4,
                [
                  [0.34, 0],
                  [0.3, 0.7],
                  [0.45, 0.9],
                  [0.42, 1.25],
                  [0.2, 1.5],
                  [0.001, 1.6],
                ],
                14,
                stone,
                W,
              );
          solid(x - 1.5, -z - 1.5, x + 1.5, -z + 1.5, y + 7);
        }
        {
          const [x, y, z] = at('Reynolds Square'),
            F = { o: [x, y, z], a: [1, 0, 0], n: [0, 0, 1] };
          sqr(F, 1.6, 0, 0.3, Gr);
          sqr(F, 1.05, 0.3, 1.7, '#8d8a86');
          sqr(F, 1.15, 1.7, 1.85, Gr);
          figure(M, x, y + 1.85, z, 1.5, Bz, 1, 0);
          solid(x - 1.1, -z - 1.1, x + 1.1, -z + 1.1, y + 4);
        }
        {
          const [x, y, z] = at('Orleans Square');
          turn(
            M,
            x,
            y,
            z,
            [
              [5.4, 0],
              [5.4, 0.5],
              [5.1, 0.55],
              [5.1, 0.2],
              [0.8, 0.2],
              [0.6, 1],
              [2.2, 1.35],
              [2.3, 1.5],
              [0.4, 1.45],
              [0.32, 2.2],
              [1.2, 2.45],
              [1.25, 2.55],
              [0.22, 2.5],
              [0.15, 3],
              [0.001, 3.1],
            ],
            40,
            stone,
            '#cbc4b4',
          );
          solid(x - 4.3, -z - 4.3, x + 4.3, -z + 4.3, y + 0.9);
        }
        {
          const p = sq('Ellis Square'),
            x = p[0] - 24,
            z = -(p[1] - 4),
            y = gy(x, z);
          figure(M, x, y + 0.02, z, 1.06, Bz, 0, 1.2);
          solid(x - 0.3, -z - 0.3, x + 0.3, -z + 0.3, y + 1.8);
        }
      });
    const o = archMesh(M);
    o.frustumCulled = false;
    out.push(o);
  }
  // three steeples the laser caught
  {
    const M = mk((M) => {
      M.lite = false;
      const W = '#ece8de',
        C = '#d9d2c3',
        ring = (x, z, r, y0, y1, m, c) =>
          turn(
            M,
            x,
            0,
            z,
            [
              [r, y0],
              [r, y1],
            ],
            8,
            m,
            c,
          );
      {
        const x = -22.9,
          z = -610.1,
          y = g(x, -z);
        const F = { o: [x, y, z], a: [1, 0, 0], n: [0, 0, 1] },
          sq2 = (w, a, b, c) => box(M, F, -w, w, a, b, -w, w, stone, c, true);
        sq2(4, 0, 20, C);
        sq2(4.3, 19.6, 20.2, W);
        sq2(3.4, 20.2, 27, W);
        sq2(3.7, 27, 27.5, W);
        const t = (r, h0, h1, n = 8) => {
          turn(
            M,
            x,
            y,
            z,
            [
              [r + 0.3, h0],
              [r + 0.3, h0 + 0.3],
              [r, h0 + 0.35],
              [r, h1 - 0.4],
              [r + 0.35, h1 - 0.3],
              [r + 0.35, h1],
            ],
            n,
            paint,
            W,
          );
        };
        t(2.9, 27.5, 34.5);
        t(2.3, 34.5, 40.5);
        t(1.75, 40.5, 45);
        for (const [r, h, k] of [
          [3, 29, 3.4],
          [2.4, 36, 3],
        ])
          for (let i = 0; i < 8; i++) {
            const a = ((i + 0.5) / 8) * 2 * PI,
              G = { o: [x + cos(a) * r * 0.93, y + h, z + sin(a) * r * 0.93], a: [-sin(a), 0, cos(a)], n: [cos(a), 0, sin(a)] };
            box(M, G, -0.55, 0.55, 0, k, -0.1, 0.02, shutterM, '#33403d', true);
          }
        turn(
          M,
          x,
          y,
          z,
          [
            [1.9, 45],
            [1.5, 46.4],
            [0.12, 61],
            [0.09, 63],
          ],
          8,
          copper,
          '#7d8f88',
        );
        turn(
          M,
          x,
          y,
          z,
          [
            [0.001, 62.4],
            [0.3, 62.7],
            [0.001, 63.1],
          ],
          12,
          GM.brass,
          '#d2a13f',
        );
      }
      {
        const x = 64.8,
          z = -787,
          y = g(x, -z),
          F = { o: [x, y, z], a: [1, 0, 0], n: [0, 0, 1] };
        box(M, F, -3, 3, 0, 27, -3, 3, stucco, '#d8ccb4', true);
        for (const h of [8, 16, 26.6]) box(M, F, -3.25, 3.25, h, h + 0.4, -3.25, 3.25, stone, W, true);
        for (const [d, a, b] of [
          ['S', 0, 1],
          ['N', 0, -1],
          ['E', 1, 0],
          ['W', -1, 0],
        ]) {
          const G = { o: [x + a * 3, y, z + b * 3], a: [b, 0, -a], n: [a, 0, b] };
          for (const e of [-1, 1]) box(M, G, e * 1 - 0.55, e * 1 + 0.55, 18.4, 24.6, -0.05, 0.05, shutterM, '#3a403c', true);
          box(M, G, -0.8, 0.8, 9.6, 14.6, -0.05, 0.04, win, '#26313a', true);
        }
        turn(
          M,
          x,
          y,
          z,
          [
            [3.9, 27],
            [0.1, 40.2],
          ],
          4,
          slate,
          '#59626c',
        );
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            turn(
              M,
              x + a * 2.7,
              y,
              z + b * 2.7,
              [
                [0.5, 27],
                [0.45, 29],
                [0.001, 32],
              ],
              6,
              stone,
              W,
            );
        turn(
          M,
          x,
          y,
          z,
          [
            [0.07, 40],
            [0.07, 41.6],
          ],
          6,
          GM.brass,
          '#d2a13f',
        );
      }
      {
        const x = 118.6,
          z = -975.6,
          y = g(x, -z),
          F = frame(x + 1.4, y, z + 9.6, 'W');
      } // Christ Church stands behind six tall columns on the square
      {
        const x = 81,
          y = g(x, 974);
        for (let i = 0; i < 6; i++) column(M, x, y + 1.5, -(967.6 + i * 3.35), 0.58, 11.2, W, stucco, 18);
        const F = { o: [x, y, 0], a: [1, 0, 0], n: [0, 0, 1] };
        box(M, F, -1.4, 3.4, 0, 1.5, -985.4, -966.6, stone, C, true);
        for (let i = 0; i < 6; i++) box(M, F, -1.4 - 0.34 * (i + 1), -1.4, 0, 1.5 - 0.25 * (i + 1), -983, -969, stone, C, true);
        box(M, F, -0.9, 3.4, 12.7, 14.4, -985.2, -966.8, stucco, W, true);
        const A0 = [x - 0.9, y + 14.4, -985.4],
          B0 = [x - 0.9, y + 14.4, -966.6],
          T0 = [x - 0.9, y + 18.2, -976],
          d = 5;
        M.poly([A0, B0, T0], null, stucco, col(W));
        const s = (p) => [p[0] + d, p[1], p[2]];
        M.poly([B0, s(B0), s(T0), T0], null, slate, col('#6b6f70'));
        M.poly([s(A0), A0, T0, s(T0)], null, slate, col('#6b6f70'));
        solid(x - 0.6, 967, x + 3.4, 985, -99);
        for (let i = 0; i < 6; i++) solid(x - 0.55, 967.05 + i * 3.35, x + 0.55, 968.15 + i * 3.35, y + 14);
      }
    });
    const o = archMesh(M);
    o.frustumCulled = false;
    out.push(o);
    solid(-26.9, 606.1, -18.9, 614.1, 45);
    solid(61.8, 784, 67.8, 790, 27);
  }
  return out;
}
const shutterM = MAT.shutter;
export function places(D) {
  const q = (n) => D.squares.find((s) => s[0] === n)[2],
    L = (p, r, t, x, s, g = 'River Street and downtown') => POI.push([p[0], p[1], r, t, x, s, g]);
  L(
    [18, 1118],
    9,
    'City Hall',
    'Hyman Witcover designed it, and it opened on January 2, 1906. The dome was plain copper until it was gilded in 1987. The building stands on the edge of the bluff, so it has two more floors on the river side than on Bay Street.',
    'City of Savannah; Wikipedia. Height from the laser survey.',
  );
  L(
    [153, 1150],
    14,
    'Factors Walk',
    'Factors were the brokers who sold other people’s cotton, most of it grown by enslaved people. Their offices opened onto iron footbridges from the bluff, with warehouses stacked below them down to the water.',
    'SAH Archipedia; Wikipedia; OpenStreetMap',
  );
  L(
    [150, 1206],
    10,
    'River Street',
    'The paving is ballast stone, unloaded by ships that came to pick up cotton. The rails were laid for freight.',
    'SAH Archipedia; Savannah visitor guides',
  );
  L(
    [-110, 1216],
    11,
    'The river and its tide',
    'The water here rises and falls about seven feet, twice a day. Its level follows six terms of NOAA’s tide tables for Fort Pulaski, worked out for the 15th of the month you pick. The big ships take the line a real one took on March 17, 2023, at about its speed.',
    'NOAA CO-OPS station 8670870; MarineCadastre ship positions',
  );
  L(
    [-250, 1238],
    11,
    'Talmadge Memorial Bridge',
    'Finished in 1991, with a main span of 1,100 feet and 185 feet of clearance for ships. The deck, both pairs of towers and the lines of the cables were read from the laser survey. Take Oglethorpe Avenue west to drive over it.',
    'USGS laser survey 2018-19; Structurae',
  );
  L(
    q('Johnson Square'),
    9,
    'Johnson Square',
    'The first of the squares, laid out in 1733. General Nathanael Greene and his son lie under the obelisk.',
    'Georgia Historical Society',
  );
  L(
    q('Wright Square'),
    11,
    'Wright Square',
    'Tomochichi, the Yamacraw leader who let the colony settle here, was buried in this square in 1739. The tall monument is to William Gordon, who built the Central of Georgia Railway. The boulder was set nearby for Tomochichi in 1899.',
    'Georgia Historical Society; National Park Service',
  );
  L(
    q('Chippewa Square'),
    9,
    'Chippewa Square',
    'The statue is James Oglethorpe, by Daniel Chester French, set up in 1910. The bench scenes in Forrest Gump were filmed on the north side; the bench was a prop.',
    'Georgia Historical Society',
  );
  L(
    q('Reynolds Square'),
    9,
    'Reynolds Square',
    'The statue is John Wesley, who was the colony’s Anglican minister in 1736 and 1737, before Methodism.',
    'Georgia Historical Society',
  );
  L(
    q('Ellis Square'),
    13,
    'Ellis Square',
    'The city market stood here for two centuries. It came down in 1954 for a parking garage, and the anger over that started the movement that saved much of downtown. The garage went underground and the square reopened in 2010.',
    'Historic Savannah Foundation',
  );
  L(
    [-22, 630],
    11,
    'Independent Presbyterian Church',
    'The first church burned in 1889 and was rebuilt to the old design. The steeple is 207 feet tall in the laser survey.',
    'USGS laser survey; National Register',
  );
  L(
    [336, 520],
    10,
    'Colonial Park Cemetery',
    'Closed to burials in 1853. More than nine thousand people were buried here, many of them in the yellow fever of 1820.',
    'City of Savannah cemeteries',
  );
}

// ---- everything together
export async function river(O, E, scene, LITE, tex) {
  const map = await tex('outer.jpg', 1, 1),
    S = { E, map };
  map.anisotropy = 4;
  scene.add(land(E, map));
  for (const o of woods(O, E)) scene.add(o);
  scene.add(ribbons(E));
  const B = bridge(E);
  S.B = B;
  scene.add(...B.o);
  S.sparks = sparks(B.L);
  scene.add(S.sparks);
  const Wt = water();
  S.water = Wt;
  scene.add(Wt.o);
  const bM = boatM(),
    wM = lit(),
    path = (P) => {
      const c = new THREE.CatmullRomCurve3(
        P.map(([u, v]) => V3(u, 0, -v)),
        false,
        'centripetal',
      );
      return { c, len: c.getLength() };
    },
    main = path(O.ship);
  const mk = (o, p, v, L, w, k, s = 0) => {
      scene.add(o);
      return { o, p, v, L, w, k, s, d: 1, hold: 0, y: 0 };
    },
    V = (S.boats = [
      mk(ship(bM, wM), main, 3.1, 292, 40, 1, 1500),
      mk(tug(bM, wM), main, 3.1, 29, 10, 0.5, 1715),
      mk(
        ferry(bM, wM),
        path([
          [34, 1226],
          [60, 1262],
          [210, 1390],
          [345, 1470],
          [392, 1499],
        ]),
        4.2,
        20,
        6.4,
        0.5,
        80,
      ),
      mk(paddler(bM, wM), null, 0, 46, 13.6, 0),
    ]);
  V[1].off = 34;
  V[3].o.position.set(92, 0, -1232.4);
  V[3].o.rotation.y = -PI / 2;
  V[3].still = 1;
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(706, 2060), new THREE.MeshBasicMaterial({ color: '#15232b', fog: false }));
  pit.rotation.x = -PI / 2;
  pit.position.set(0, -34, -244);
  S.pit = pit;
  S.name = (x, z) => E.name(x, z);
  let t = 0;
  const P = V3(),
    T = V3();
  S.step = (dt, st, cam, still) => {
    t += dt;
    const lv = -12 + tide(st.month, 15, st.hour, st.year),
      rate = tide(st.month, 15, st.hour + 0.1, st.year) - tide(st.month, 15, st.hour, st.year);
    S.level = lv;
    Wt.o.position.y = lv;
    Wt.u.uFl.value += ((rate > 0 ? -1 : 1) - Wt.u.uFl.value) * min(1, dt * 0.2);
    S.sparks.material.uniforms.uH.value = innerHeight * 0.55;
    V.forEach((b, i) => {
      const bob = still ? 0 : sin(t * (b.L > 100 ? 0.25 : 0.8) + i) * (b.L > 100 ? 0.04 : 0.09);
      if (b.p) {
        if (b.hold > 0) b.hold -= dt;
        else b.s += b.v * b.d * dt;
        if (b.s > b.p.len) {
          b.s = i < 2 ? b.s - b.p.len : b.p.len;
          if (i === 2) {
            b.d = -1;
            b.hold = 25;
          }
        }
        if (b.s < 0) {
          b.s = 0;
          b.d = 1;
          b.hold = 25;
        }
        const u = clamp(b.s / b.p.len, 0, 1);
        b.p.c.getPointAt(u, P);
        b.p.c.getTangentAt(u, T);
        if (b.d < 0) T.negate();
        const nx = -T.z,
          nz = T.x;
        if (b.off) {
          P.x += nx * b.off;
          P.z += nz * b.off;
        }
        b.o.position.set(P.x, lv + bob, P.z);
        b.o.rotation.set(
          still ? 0 : sin(t * 0.7 + i) * 0.006,
          atan2(T.x, T.z),
          still ? 0 : sin(t * 0.55 + i) * (b.L > 100 ? 0.002 : 0.02),
        );
        Wt.u.uK.value[i].set(P.x, P.z, T.x, T.z);
        const go = b.hold > 0 ? 0 : b.k;
        b.go = (b.go || 0) + (go - (b.go || 0)) * min(1, dt * 0.5);
        Wt.u.uKl.value[i].set(b.L, b.w, b.go);
      } else {
        b.o.position.y = lv + bob;
        b.o.rotation.z = still ? 0 : sin(t * 0.5) * 0.008;
      }
    });
  };
  // a handful of cars on the loop, keeping their distance from each other and from you
  S.cars = (city, n) => {
    const T = ['sedan', 'suv', 'suv', 'hatch', 'pickup', 'sedan'],
      L = [];
    for (let i = 0; i < n; i++) {
      const k = i % 2 ? 'sb' : 'nb',
        c = city.put(T[i % 6], 0, 0, 0, { on: 1, far: 1 });
      c.rk = k;
      c.rs = E.R[k].len * ((floor(i / 2) + 0.3) / Math.ceil(n / 2));
      c.lane2 = i % 4 < 2 ? 1.95 : -1.95;
      c.vm = 14 + ((i * 37) % 10) * 0.6;
      c.v = c.vm;
      L.push(c);
    }
    return (dt, me) => {
      const q = me ? E.road(me.x, me.z, E.ref, 6) : null;
      for (const c of L) {
        const R = E.R[c.rk];
        let vt = min(c.vm, c.rs < 260 || c.rs > R.len - 300 ? 9 : 99);
        const see = (s, l) => {
          const g = s - c.rs;
          if (g > 0 && g < 45 && abs(l - c.lane2) < 1.9) vt = min(vt, max(0, (g - 7.5) * 0.55));
        };
        for (const o of L) if (o !== c && o.rk === c.rk) see(o.rs, o.lane2);
        if (q && q.k === c.rk) see(q.s, q.d);
        c.v += clamp(vt - c.v, -8 * dt, 2.2 * dt);
        c.rs += c.v * dt;
        if (c.rs > R.len - 2) c.rs = 2;
        const p = E.along(c.rk, c.rs, c.lane2);
        c.x = p.x;
        c.z = p.z;
        const y = atan2(p.tx, p.tz);
        c.yaw += Math.atan2(sin(y - c.yaw), cos(y - c.yaw)) * min(1, dt * 6);
        c.yy = p.y + 0.02;
        c.ty = -atan2(p.g, 1);
        c.vx = p.tx * c.v;
        c.vz = p.tz * c.v;
        c.spin += (c.v * dt) / 0.34;
      }
    };
  };
  return S;
}

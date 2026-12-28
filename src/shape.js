// A small modelling kit: boxes, tubes, hulls and lettering bars into one mesh with a colour on every corner.
import * as THREE from 'three';
import { patch } from './world.js';
const { sin, cos, PI, hypot } = Math;
export class Shape {
  constructor() {
    this.P = [];
    this.N = [];
    this.C = [];
    this.E = [];
    this.m = new THREE.Matrix4();
    this.k = [0.6, 0.6, 0.6];
    this.g = 0;
  }
  // set the frame everything after this is drawn in
  at(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    this.m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
    return this;
  }
  col(c, glow = 0) {
    const q = new THREE.Color(c);
    this.k = [q.r, q.g, q.b];
    this.g = glow;
    return this;
  }
  tri(a, b, c, n) {
    const v = [a, b, c].map((q) => new THREE.Vector3(...q).applyMatrix4(this.m));
    let nn;
    if (n) nn = n.map((q) => new THREE.Vector3(...q).transformDirection(this.m));
    else {
      const f = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize();
      nn = [f, f, f];
    }
    v.forEach((q, i) => {
      this.P.push(q.x, q.y, q.z);
      this.N.push(nn[i].x, nn[i].y, nn[i].z);
      this.C.push(...this.k);
      this.E.push(this.g);
    });
    return this;
  }
  quad(a, b, c, d, n) {
    this.tri(a, b, c, n && [n[0], n[1], n[2]]);
    return this.tri(a, c, d, n && [n[0], n[2], n[3]]);
  }
  // eight corners: bottom four, then top four, each going round
  hull(q) {
    const [a, b, c, d, e, f, g, h] = q;
    this.quad(d, c, b, a);
    this.quad(e, f, g, h);
    this.quad(a, b, f, e);
    this.quad(b, c, g, f);
    this.quad(c, d, h, g);
    return this.quad(d, a, e, h);
  }
  box(x0, x1, y0, y1, z0, z1) {
    return this.hull([
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y0, z0],
      [x0, y0, z0],
      [x0, y1, z1],
      [x1, y1, z1],
      [x1, y1, z0],
      [x0, y1, z0],
    ]);
  }
  // rings along z: [z, half width, half height, centre height, colour]
  tube(R, n = 20, cap = 1) {
    const ring = (r) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 2 * PI;
        return [cos(a) * r[1], r[3] + sin(a) * r[2], r[0]];
      });
    for (let i = 0; i < R.length - 1; i++) {
      const A = ring(R[i]),
        B = ring(R[i + 1]);
      if (R[i][4]) this.col(R[i][4], R[i][5] || 0);
      const nr = (r, j) => {
        const a = (j / n) * 2 * PI,
          dz = R[i + 1][0] - R[i][0] || 1e-3,
          sl = (R[i][1] - R[i + 1][1]) / Math.abs(dz);
        return [cos(a) * (r[2] || 1), sin(a) * (r[1] || 1), sl * Math.sign(dz) * Math.max(r[1], r[2])];
      };
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n,
          N = [nr(R[i], j), nr(R[i], j + 1), nr(R[i + 1], j + 1), nr(R[i + 1], j)];
        R[i + 1][0] > R[i][0]
          ? this.quad(A[j], A[k], B[k], B[j], N)
          : this.quad(A[k], A[j], B[j], B[k], [N[1], N[0], N[3], N[2]]);
      }
    }
    if (cap)
      for (const [r, s] of [
        [R[0], -1],
        [R[R.length - 1], 1],
      ]) {
        const A = ring(r),
          c = [0, r[3], r[0]];
        for (let j = 0; j < n; j++)
          s * (R[R.length - 1][0] - R[0][0]) > 0 ? this.tri(c, A[j], A[(j + 1) % n]) : this.tri(c, A[(j + 1) % n], A[j]);
      }
    return this;
  }
  // an upright cylinder or cone
  drum(x, z, r0, r1, y0, y1, n = 18) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI,
        b = ((i + 1) / n) * 2 * PI,
        p = (t, r, y) => [x + cos(t) * r, y, z - sin(t) * r],
        m = (t) => [cos(t), (r0 - r1) / Math.max(0.01, y1 - y0), -sin(t)];
      this.quad(p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1), [m(a), m(b), m(b), m(a)]);
      if (r1 > 0.01) this.tri([x, y1, z], p(a, r1, y1), p(b, r1, y1));
    }
    return this;
  }
  // a bar between two points
  rod(a, b, w = 0.1) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = hypot(...d) || 1,
      u = Math.abs(d[1] / l) > 0.9 ? [1, 0, 0] : [0, 1, 0],
      s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]],
      sl = hypot(...s) || 1,
      S = s.map((q) => (q / sl) * w),
      t = [d[1] * S[2] - d[2] * S[1], d[2] * S[0] - d[0] * S[2], d[0] * S[1] - d[1] * S[0]].map((q) => q / l);
    const p = (o, i, j) => [0, 1, 2].map((k) => o[k] + S[k] * i + t[k] * j);
    for (const [i, j, k, m] of [
      [-1, -1, 1, -1],
      [1, -1, 1, 1],
      [1, 1, -1, 1],
      [-1, 1, -1, -1],
    ])
      this.quad(p(a, i, j), p(a, k, m), p(b, k, m), p(b, i, j));
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aE', new THREE.Float32BufferAttribute(this.E, 1));
    g.computeBoundingSphere();
    return g;
  }
  mesh(o = {}) {
    const m = new THREE.Mesh(this.geo(), mat(o.r ?? 0.6, o.metal ?? 0));
    m.castShadow = o.cast ?? true;
    m.receiveShadow = true;
    return m;
  }
}
// corners marked as glowing light up at night (1) or always (2)
const MS = {};
export function mat(r, metal) {
  return (MS[r + '_' + metal] ||= patch(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: metal, side: THREE.DoubleSide }),
    (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aE;varying float vE;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=aE;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vE;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(vE>1.5?2.2:vE*uNight*1.6);');
    },
  ));
}

// Traffic signals at the two junctions in this area that the open map says have them: Drayton and Whitaker at Gaston.
import * as THREE from 'three';
import { MAT, Mesh, col, frame, box, bar } from './arch.js';
import { turn, pipe } from './props.js';
import { archMesh } from './world.js';
const { sin, cos, max } = Math,
  F0 = frame(0, 0, 0, 'S'),
  GREEN = 13,
  YEL = 3,
  RED = 1.2,
  CY = 2 * (GREEN + YEL + RED);
export const phase = (t, k, ax) => {
  let q = (t + k * 7.3 + (ax ? 0 : CY / 2)) % CY;
  return q < GREEN ? 0 : q < GREEN + YEL ? 1 : 2;
}; // 0 go, 1 slow, 2 stop
export function signals(D, gy, boxes) {
  const G = new THREE.Group(),
    H = [];
  (D.sig || []).forEach((s, k) => {
    for (const [u, v, h, arm, ax] of s.a) {
      const M = new Mesh();
      M.id = 2045;
      M.base = 0;
      const c = '#23292a',
        y = 6.1,
        left = -arm;
      turn(
        M,
        0,
        0,
        0,
        [
          [0.26, 0],
          [0.26, 0.05, 1],
          [0.17, 0.25],
          [0.13, 0.6],
          [0.1, y + 0.5],
          [0.001, y + 0.56],
        ],
        14,
        MAT.paint,
        c,
      );
      pipe(
        M,
        [
          [0, y - 0.25, 0, 0.075],
          [left * 0.3, y + 0.02, 0, 0.07],
          [left * 0.7, y + 0.16, 0, 0.055],
          [left, y + 0.2, 0, 0.045],
        ],
        10,
        MAT.paint,
        c,
      );
      const heads = arm > 6.9 ? [left + 0.25, left + 3.4, null] : [left + 0.25, left + 2.9, null];
      for (const x of heads) {
        const px = x ?? 0,
          py = x == null ? 3.1 : y - 0.68 + 0.12 * -(x / arm),
          pz = x == null ? 0.24 : 0.02;
        box(M, F0, px - 0.19, px + 0.19, py - 0.56, py + 0.56, pz - 0.02, pz + 0.2, MAT.paint, '#1c2122', true);
        box(M, F0, px - 0.28, px + 0.28, py - 0.66, py + 0.66, pz - 0.03, pz - 0.02, MAT.plain, '#0d0f0f', true);
        for (let i = 0; i < 3; i++) {
          const cy = py + 0.36 - i * 0.36;
          pipe(
            M,
            Array.from({ length: 11 }, (_, j) => {
              const a = -0.25 + (j / 10) * 3.64;
              return [px + cos(a) * 0.15, cy + sin(a) * 0.15, pz + 0.3, 0.012];
            }),
            5,
            MAT.plain,
            '#0d0f0f',
          );
          H.push({ u, v, h, x: px, y: cy, z: pz + 0.205, k, ax, i });
        }
      }
      box(M, F0, -1.5, 1.5, y - 0.02 - 0.42, y - 0.02 + 0.02, -0.03, 0.0, MAT.paint, '#1f5b3c', true);
      const o = archMesh(M);
      o.position.set(u, gy(u, -v), -v);
      o.rotation.y = h + Math.PI;
      G.add(o);
      boxes.push([u - 0.15, -v - 0.15, u + 0.15, -v + 0.15, 2045, 0.3]);
    }
  });
  const geo = new THREE.CircleGeometry(0.125, 20),
    m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false }), max(1, H.length)),
    o = new THREE.Object3D();
  H.forEach((q, i) => {
    o.position.set(q.u, gy(q.u, -q.v), -q.v);
    o.rotation.set(0, q.h + Math.PI, 0);
    o.updateMatrix();
    const p = new THREE.Vector3(q.x, q.y, q.z).applyMatrix4(o.matrix);
    q.w = [p.x - sin(q.h) * 0.7, p.z - cos(q.h) * 0.7, q.i];
    o.position.copy(p);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, new THREE.Color(0, 0, 0));
  });
  m.frustumCulled = false;
  G.add(m);
  const C = [
      [3.2, 0.1, 0.04],
      [3, 1.5, 0.08],
      [0.1, 2.6, 1.1],
    ],
    K = new THREE.Color();
  let last = '';
  return {
    group: G,
    heads: H,
    step(t, night) {
      const key = (D.sig || []).map((s, k) => '' + phase(t, k, 0) + phase(t, k, 1)).join() + (night > 0.4);
      if (key === last) return;
      last = key;
      H.forEach((q, i) => {
        const p = phase(t, q.k, q.ax),
          on = p === 0 ? q.i === 2 : p === 1 ? q.i === 1 : q.i === 0,
          c = C[q.i],
          b = on ? (night > 0.4 ? 1.5 : 2.6) : night > 0.4 ? 0.003 : 0.025;
        m.setColorAt(i, K.setRGB(c[0] * b, c[1] * b, c[2] * b));
      });
      m.instanceColor.needsUpdate = true;
      this.on = H.filter(
        (q, i) => q.y > 3.5 && (phase(t, q.k, q.ax) === 0 ? q.i === 2 : phase(t, q.k, q.ax) === 1 ? q.i === 1 : q.i === 0),
      ).map((q) => q.w);
    },
  };
}

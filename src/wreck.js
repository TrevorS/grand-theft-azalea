// What a bump leaves behind: panels pushed in where they were hit, bits on the road, leaves out of the tree, steam from the hood.
import * as THREE from 'three';
import { U } from './world.js';
const { sin, cos, atan2, min, max, abs, hypot, random, PI, floor } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  ROWS = 64,
  N = 8;

export function wreck({ scene, gy, puff }) {
  const A = new Float32Array(N * ROWS * 4),
    T = new THREE.DataTexture(A, N, ROWS, THREE.RGBAFormat, THREE.FloatType),
    own = new Array(ROWS).fill(null);
  T.needsUpdate = true;
  U.tDent.value = T;
  let clock = 0;
  const row = (c) => {
    if (c.dm) return c.dm;
    let r = 1;
    for (let i = 1; i < ROWS; i++) {
      if (!own[i]) {
        r = i;
        break;
      }
      if (own[i].dm.t < own[r].dm.t) r = i;
    }
    if (own[r]) own[r].dm = null;
    own[r] = c;
    A.fill(0, r * N * 4, (r + 1) * N * 4);
    return (c.dm = { row: r, n: 0, sum: 0, t: 0 });
  };
  // push the panel in at a point on the car, along a direction, both in the world
  function dent(c, x, z, nx, nz, J) {
    if (J < 1.4 || c.type === 'carriage') return;
    const s = sin(c.yaw),
      q = cos(c.yaw),
      dx = x - c.x,
      dz = z - c.z,
      lx = clamp(dx * q - dz * s, -c.hw, c.hw),
      lz = clamp(dx * s + dz * q, -c.h, c.h),
      ax = nx * q - nz * s,
      az = nx * s + nz * q,
      D = row(c),
      d = clamp((J - 1.2) * 0.042, 0.03, 0.42);
    D.t = ++clock;
    D.sum += d;
    const o = D.row * N * 4;
    let k = -1,
      lo = 9,
      li = 0;
    for (let i = 0; i < N; i++) {
      const p = o + i * 4;
      if (A[p + 3] > 0 && hypot(A[p] - lx, A[p + 1] - lz) < 0.55) k = i;
      if (A[p + 3] < lo) {
        lo = A[p + 3];
        li = i;
      }
    }
    const p = o + (k < 0 ? li : k) * 4;
    if (k < 0) {
      A[p] = lx;
      A[p + 1] = lz;
      A[p + 2] = atan2(ax, az);
      A[p + 3] = d;
    } else A[p + 3] = min(0.5, A[p + 3] + d * 0.6);
    T.needsUpdate = true;
  }
  function fix(c) {
    if (!c?.dm) return;
    own[c.dm.row] = null;
    A.fill(0, c.dm.row * N * 4, (c.dm.row + 1) * N * 4);
    c.dm = null;
    T.needsUpdate = true;
  }

  // ---- loose bits: plastic and paint, glass, leaves
  const M = 260,
    mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 }),
      M,
    ),
    B = Array.from({ length: M }, () => ({ l: 0 })),
    m4 = new THREE.Matrix4(),
    qt = new THREE.Quaternion(),
    eu = new THREE.Euler(),
    v3 = new THREE.Vector3(),
    s3 = new THREE.Vector3(),
    col = new THREE.Color();
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  for (let i = 0; i < M; i++) {
    mesh.setMatrixAt(i, m4.makeTranslation(0, -90, 0));
    mesh.setColorAt(i, col.set('#888'));
  }
  mesh.visible = false;
  scene.add(mesh);
  let bi = 0,
    live = 0;
  const bit = (x, y, z, vx, vy, vz, sx, sy, sz, c, k) => {
    const b = B[bi];
    Object.assign(b, {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      k,
      l: k === 2 ? 7 : 14,
      a: random() * 6,
      b: random() * 6,
      w: (random() - 0.5) * 16,
      s: [sx, sy, sz],
    });
    mesh.setColorAt(bi, c);
    mesh.instanceColor.needsUpdate = true;
    bi = (bi + 1) % M;
  };
  const LEAF = ['#51702f', '#6d8a3a', '#3f5a28', '#8a8f45', '#9a7b3a'];
  function shards(x, z, nx, nz, J, c) {
    const y = gy(x, z) + 0.55,
      n = min(16, (J * 1.6) | 0);
    for (let i = 0; i < n; i++) {
      const g = random(),
        w = 0.6 + random() * J * 0.32,
        a = atan2(nx, nz) + (random() - 0.5) * 2.4;
      if (g < 0.45) col.setRGB(0.75, 0.82, 0.86);
      else if (g < 0.75 && c?.col) col.setRGB(...c.col);
      else col.setRGB(0.03, 0.03, 0.035);
      const k = g < 0.45 ? 0.022 : 0.05;
      bit(
        x,
        y + random() * 0.3,
        z,
        sin(a) * w,
        1 + random() * 2.6,
        cos(a) * w,
        k * (0.6 + random()),
        k * 0.35,
        k * (0.6 + random() * 1.8),
        col,
        0,
      );
    }
  }
  function leaves(x, z, J, r = 3) {
    const y = gy(x, z);
    for (let i = 0, n = min(60, 10 + J * 6); i < n; i++) {
      const a = random() * 6.28,
        d = Math.sqrt(random()) * r;
      col.set(LEAF[(random() * LEAF.length) | 0]);
      bit(
        x + sin(a) * d,
        y + 3.2 + random() * 3.4,
        z + cos(a) * d,
        (random() - 0.5) * 0.8,
        0,
        (random() - 0.5) * 0.8,
        0.075,
        0.004,
        0.035,
        col,
        2,
      );
    }
    U.uHit.value.set(x, z, U.uTime.value, min(0.5, J * 0.045));
  }
  const step = (dt, cars) => {
    live = 0;
    for (let i = 0; i < M; i++) {
      const b = B[i];
      if (b.l <= 0) continue;
      b.l -= dt;
      live++;
      const g = gy(b.x, b.z) + b.s[1] * 0.5 + 0.01;
      if (b.k === 2) {
        const f = b.y > g + 0.02;
        if (f) {
          b.vy += (-1.25 - b.vy) * min(1, dt * 3);
          b.a += dt * 3.1;
          b.x += (b.vx + sin(b.a * 1.7) * 0.7) * dt;
          b.z += (b.vz + cos(b.a * 1.3) * 0.7) * dt;
          b.b += dt * b.w * 0.2;
        }
      } else {
        b.vy -= 9.8 * dt;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        if (hypot(b.vx, b.vz) > 0.2 || b.y > g + 0.03) {
          b.a += dt * b.w;
          b.b += dt * b.w * 0.7;
        } else {
          b.a *= 0.8;
        }
      }
      b.y += b.vy * dt;
      if (b.y < g) {
        b.y = g;
        if (b.k === 2) {
          b.vx = b.vz = b.vy = 0;
          b.a = 0;
        } else {
          b.vy = b.vy < -1 ? -b.vy * 0.32 : 0;
          b.vx *= 0.6;
          b.vz *= 0.6;
        }
      }
      const e = min(1, b.l);
      m4.compose(
        v3.set(b.x, b.y, b.z),
        qt.setFromEuler(eu.set(b.k === 2 ? sin(b.a) * 0.9 : b.a, b.b, b.k === 2 ? cos(b.a) * 0.6 : b.b * 0.4)),
        s3.set(b.s[0] * e, b.s[1] * e, b.s[2] * e),
      );
      if (b.l <= 0) m4.makeTranslation(0, -90, 0);
      mesh.setMatrixAt(i, m4);
    }
    mesh.visible = live > 0;
    if (live) mesh.instanceMatrix.needsUpdate = true;
    // steam from a hood that has had enough
    for (let i = 1; i < ROWS; i++) {
      const c = own[i];
      if (!c || c.dm.sum < 0.95 || random() > dt * (c.dm.sum > 1.7 ? 9 : 4)) continue;
      const s = sin(c.yaw),
        q = cos(c.yaw),
        w = (random() - 0.5) * 0.9;
      puff(
        c.x + s * (c.h - 0.7) + q * w,
        gy(c.x, c.z) + 1,
        c.z + q * (c.h - 0.7) - s * w,
        0.55,
        c.dm.sum > 1.7 ? 0.4 : 0.22,
        c.dm.sum > 1.7 ? 0 : 1,
      );
    }
  };
  return { dent, fix, shards, leaves, step, own };
}

// ---- someone knocked off their feet: over, along the ground, a moment, and up again
export const turnQ = (x, y, z, a) => {
  const s = sin(a / 2);
  return [x * s, y * s, z * s, cos(a / 2)];
};
export function tumbler() {
  const f = { t: 0, ph: 0, y: 0, vy: 0, vx: 0, vz: 0, a: 0, w: 0, ax: 1, az: 0, fl: 1, sd: random() * 9 };
  // bends the pose the crowd is drawing: the whole body turns, arms and legs trail
  f.fx = (q, T, mul) => {
    const R = turnQ(f.ax, 0, f.az, f.a);
    if (f.fl > 0.02)
      for (const [j, k, w] of [
        [3, 1.5, 7],
        [5, 1.5, 8.3],
        [4, 0.9, 9],
        [6, 0.9, 7.7],
        [7, 0.8, 6.1],
        [9, 0.8, 6.9],
        [8, 0.7, 8],
        [10, 0.7, 7.3],
      ]) {
        const o = sin(f.t * w + j + f.sd) * k * f.fl,
          m = mul(turnQ(0.8, 0, 0.6 * (j % 2 ? 1 : -1), o), q[j]);
        for (let i = 0; i < 4; i++) q[j][i] = m[i];
      }
    for (let j = 0; j < 13; j++) {
      const m = mul(R, q[j]);
      for (let i = 0; i < 4; i++) q[j][i] = m[i];
    }
    // lying down the hips are a hand above the ground, not a leg's length
    T[1] = T[1] * (1 - f.lie) + 0.17 * f.lie;
  };
  f.lie = 0;
  return f;
}
export { PI, floor, abs };

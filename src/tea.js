// A squirt gun with a mason jar of sweet tea screwed on top. Nobody gets hurt. Everybody gets sticky.
import * as THREE from 'three';
import { patch, teaDrops } from './world.js';

const { min, max, sin, cos, hypot, atan2, sqrt, PI, random, abs } = Math,
  cl = (x, a, b) => min(b, max(a, x)),
  ND = 260, // drops in the air
  NW = 48, // wet spots on the ground
  V0 = 17; // how hard it squirts, metres a second

// parts welded into one mesh, each with its own colour
function weld(parts) {
  const P = [],
    N = [],
    C = [],
    c = new THREE.Color();
  for (const [g0, col, m] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    if (m) g.applyMatrix4(m);
    c.set(col);
    const p = g.attributes.position,
      n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      P.push(p.getX(i), p.getY(i), p.getZ(i));
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      C.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
function model() {
  const G = new THREE.Group(),
    cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n),
    box = (x, y, z) => new THREE.BoxGeometry(x, y, z),
    cap = (r, l) => new THREE.CapsuleGeometry(r, l, 5, 14),
    body = '#1fb5ad',
    pink = '#ff4f9e',
    cream = '#fff4ea',
    gold = '#d9a441';
  // the grip sits in the hand, the barrel runs forward
  const solid = weld([
    [cap(0.034, 0.2), body, M(0, 0.055, 0.07, PI / 2, 0, 0, 1, 1, 1.15)],
    [cap(0.02, 0.105), body, M(0, -0.012, -0.012, 0.28, 0, 0, 0.95, 1, 1.35)],
    [cyl(0.02, 0.026, 0.17), cream, M(0, 0.062, 0.275, PI / 2)],
    [cyl(0.03, 0.03, 0.014), pink, M(0, 0.062, 0.2, PI / 2)],
    [cyl(0.021, 0.029, 0.04), pink, M(0, 0.062, 0.37, -PI / 2)],
    [cyl(0.008, 0.008, 0.016), '#25092a', M(0, 0.062, 0.393, PI / 2)],
    // the pump, with grooves for the other hand
    ...[0, 1, 2, 3, 4].map((i) => [
      cyl(0.027 - (i % 2) * 0.004, 0.027 - (i % 2) * 0.004, 0.02),
      pink,
      M(0, 0.018, 0.2 + i * 0.019, PI / 2),
    ]),
    [box(0.009, 0.034, 0.012), pink, M(0, 0.016, 0.052, -0.3)],
    [new THREE.TorusGeometry(0.026, 0.0045, 6, 18), body, M(0, 0.012, 0.055, 0, PI / 2)],
    // jar lid, screwed down onto the body
    [cyl(0.047, 0.047, 0.026, 26), gold, M(0, 0.108, 0.06)],
    [cyl(0.05, 0.05, 0.006, 26), gold, M(0, 0.098, 0.06)],
    // ice, and a slice of lemon on the rim
    [box(0.03, 0.03, 0.03), '#e9f6f8', M(-0.016, 0.228, 0.052, 0.4, 0.5, 0.2)],
    [box(0.028, 0.028, 0.028), '#dff1f5', M(0.018, 0.224, 0.072, 0.9, 0.2, 0.6)],
    [cyl(0.026, 0.026, 0.006, 22), '#f7d13d', M(0.046, 0.245, 0.06, PI / 2, 0.4)],
    [cyl(0.021, 0.021, 0.007, 22), '#fff0a6', M(0.046, 0.245, 0.06, PI / 2, 0.4)],
  ]);
  const std = (o) => patch(new THREE.MeshStandardMaterial({ ...o, userData: { dyn: 1 } }), () => {});
  const a = new THREE.Mesh(solid, std({ vertexColors: true, roughness: 0.32, metalness: 0 }));
  a.castShadow = true;
  const tea = new THREE.Mesh(
    cyl(0.05, 0.05, 1, 24).translate(0, 0.5, 0),
    std({ color: '#83501f', emissive: '#6a3c10', emissiveIntensity: 0.3, roughness: 0.12 }),
  );
  tea.position.set(0, 0.122, 0.06);
  const glass = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0.044, 0.118],
        [0.054, 0.134],
        [0.055, 0.236],
        [0.049, 0.254],
      ].map((q) => new THREE.Vector2(...q)),
      26,
    ),
    std({ color: '#e8f4f2', transparent: true, opacity: 0.26, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }),
  );
  glass.position.z = 0.06;
  glass.renderOrder = 5;
  G.add(a, tea, glass);
  G.traverse((o) => (o.frustumCulled = false));
  return { G, tea };
}
const quat = (x, y, z, a) => {
    const s = sin(a / 2);
    return [x * s, y * s, z * s, cos(a / 2)];
  },
  qm = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ],
  put = (q, i, r) => {
    for (let k = 0; k < 4; k++) q[i][k] = r[k];
  };

export function teaGun({ scene, city, gy, solids, cam, P, snd, LV, feel, birds }) {
  const crowd = city.crowd,
    HERO = crowd.hero,
    { G, tea } = model(),
    D = teaDrops(ND + NW),
    S = { out: false, on: false, level: 1, up: 0, soaked: 0 },
    drops = Array.from({ length: ND }, () => ({ t: 0 })),
    hit = new Map(),
    dir = new THREE.Vector3(),
    tgt = new THREE.Vector3(),
    muz = new THREE.Vector3(),
    zed = new THREE.Vector3(0, 0, 1),
    H = [0, 0, 0];
  let next = 0,
    wet = 0,
    owe = 0,
    rest = 0,
    pit = 0,
    swing = 0;
  G.visible = false;
  scene.add(G, D.mesh);
  const pose = (q) => {
    // both arms out in front, the left one reaching across for the pump
    const k = S.up,
      mix = (i, r) => {
        const a = q[i];
        let d = 0;
        for (let j = 0; j < 4; j++) d += a[j] * r[j];
        let l = 0;
        for (let j = 0; j < 4; j++) {
          a[j] = a[j] * (1 - k) + r[j] * k * (d < 0 ? -1 : 1);
          l += a[j] * a[j];
        }
        l = 1 / sqrt(l || 1);
        for (let j = 0; j < 4; j++) a[j] *= l;
      };
    mix(3, qm(quat(0, 1, 0, 0.12), quat(1, 0, 0, -0.62 - pit * 0.7)));
    mix(4, qm(quat(0, 1, 0, 0.16), quat(1, 0, 0, -1.5 - pit)));
    mix(5, qm(quat(0, 1, 0, -0.5), quat(1, 0, 0, -0.85 - pit * 0.7)));
    mix(6, qm(quat(0, 1, 0, -0.72), quat(1, 0, 0, -1.5 - pit)));
    mix(2, quat(1, 0, 0, -pit * 0.5));
  };
  // hands up in front of the face
  const guard = (q) => {
    put(q, 3, qm(quat(0, 1, 0, 0.35), quat(1, 0, 0, -1.15)));
    put(q, 4, qm(quat(0, 1, 0, 0.6), quat(1, 0, 0, -2.55)));
    put(q, 5, qm(quat(0, 1, 0, -0.35), quat(1, 0, 0, -1.05)));
    put(q, 6, qm(quat(0, 1, 0, -0.6), quat(1, 0, 0, -2.45)));
    put(q, 2, qm(quat(0, 1, 0, 0.45), quat(1, 0, 0, 0.22)));
  };
  const emit = (x, y, z, vx, vy, vz, s, live = 1.6, kind = 0) => {
    const d = drops[next++ % ND];
    d.x = x;
    d.y = y;
    d.z = z;
    d.vx = vx;
    d.vy = vy;
    d.vz = vz;
    d.s = s;
    d.t = live;
    d.k = kind;
    d.n = next % 3;
  };
  const splash = (x, y, z, n, v) => {
    for (let i = 0; i < n; i++) {
      const a = random() * 2 * PI,
        r = v * (0.3 + random() * 0.7);
      emit(x, y, z, cos(a) * r, v * (0.4 + random() * 0.8), sin(a) * r, 0.007 + random() * 0.008, 0.45, 1);
    }
  };
  const spot = (x, z, y) => D.set(ND + (wet++ % NW), x, y + 0.014, z, 0.09 + random() * 0.13, 0, 0, 0, -1);
  function soak(p) {
    let h = hit.get(p);
    if (!h) hit.set(p, (h = { n: 0, t: 0, drip: 0, said: 0 }));
    h.t = 0.55;
    h.drip = 5;
    h.n++;
    p.upset = max(p.upset || 0, 0.4);
    if (h.n === 1) LV?.tea(p, 0);
    if (h.n === 16) LV?.tea(p, 1);
    if (h.n === 42) {
      LV?.tea(p, 2);
      S.soaked++;
      const a = atan2(p.x - P.x, p.z - P.z);
      p.fx = sin(a);
      p.fz = cos(a);
      p.flee = 2.2;
      p.cross = null;
    }
  }
  return Object.assign(S, {
    show(v = !S.out) {
      S.out = v;
      if (!v) S.on = false;
      snd.pump?.();
      return v;
    },
    // called once a frame, after the people have moved
    step(dt, can) {
      const out = S.out && can;
      S.up += ((out ? 1 : 0) - S.up) * min(1, dt * 11);
      if (S.up < 0.01) S.up = 0;
      G.visible = S.up > 0.05;
      crowd.look[HERO] = S.up > 0.01 ? pose : null;
      const fire = out && S.on && S.level > 0;
      snd.squirt?.(fire ? 1 : 0, S.level);
      if (out) {
        // aim where the camera looks, and lean toward somebody who is nearly there
        cam.getWorldDirection(dir);
        const c0 = cam.position;
        tgt.copy(c0).addScaledVector(dir, 13);
        let best = 0.965;
        for (const p of city.peds) {
          if (p.hide || p.gone) continue;
          const dx = p.x - c0.x,
            dz = p.z - c0.z,
            y = gy(p.x, p.z) + 1.35 - c0.y,
            l = hypot(dx, y, dz),
            near = hypot(p.x - P.x, p.z - P.z);
          if (near > 14 || near < 0.5) continue;
          const k = (dx * dir.x + y * dir.y + dz * dir.z) / l;
          if (k > best) {
            best = k;
            tgt.set(p.x, y + c0.y, p.z);
          }
        }
        const yaw = atan2(tgt.x - P.x, tgt.z - P.z),
          d = yaw - P.yaw;
        P.yaw += (d - Math.round(d / (2 * PI)) * 2 * PI) * min(1, dt * (fire ? 16 : 7));
      }
      if (G.visible) {
        crowd.hand(HERO, 0, H);
        // the angle that carries the stream to where it is pointed
        muz.set(H[0], H[1] + 0.05, H[2]);
        const dx = tgt.x - muz.x,
          dz = tgt.z - muz.z,
          l = max(0.6, hypot(dx, dz)),
          rise = atan2(tgt.y - muz.y + (4.9 * l * l) / (V0 * V0), l);
        pit += (cl(rise, -0.9, 0.9) - pit) * min(1, dt * 14);
        dir.set((dx / l) * cos(pit), sin(pit), (dz / l) * cos(pit));
        if (!out) dir.set(sin(P.yaw) * cos(-0.9), sin(-0.9), cos(P.yaw) * cos(-0.9));
        swing = fire ? sin(performance.now() * 0.045) * 0.0025 : 0;
        G.position.set(H[0] - dir.x * swing, H[1] - 0.004, H[2] - dir.z * swing);
        G.quaternion.setFromUnitVectors(zed, dir);
        // keep the jar upright whichever way it points
        G.lookAt(G.position.x + dir.x, G.position.y + dir.y, G.position.z + dir.z);
        tea.scale.y = max(0.004, 0.108 * S.level);
        muz.copy(G.position).addScaledVector(dir, 0.4);
        muz.y += 0.062 * cos(pit);
      }
      if (fire) {
        rest = 0;
        S.level = max(0, S.level - dt / 9);
        owe += dt * 105;
        while (owe > 1) {
          owe--;
          const v = V0 * (0.97 + random() * 0.06),
            j = 0.012,
            u = (random() - 1) * dt; // it moves on a frame below, so start it one back
          emit(
            muz.x + dir.x * v * u,
            muz.y + dir.y * v * u,
            muz.z + dir.z * v * u,
            dir.x * v + (P.vx || 0) + (random() - 0.5) * v * j,
            dir.y * v + (random() - 0.5) * v * j,
            dir.z * v + (P.vz || 0) + (random() - 0.5) * v * j,
            0.015 + random() * 0.012,
          );
        }
        feel?.(0.16, 40, 6, 0.2);
      } else if ((rest += dt) > 1.2) S.level = min(1, S.level + dt / 6);
      // ---- the stream
      let live = 0;
      for (let i = 0; i < ND; i++) {
        const d = drops[i];
        if (d.t <= 0) {
          if (d.dr) (D.set(i, 0, -90, 0, 0, 0, 0, 0, 0), (d.dr = 0));
          continue;
        }
        live++;
        d.t -= dt;
        d.vy -= 9.8 * dt;
        const x0 = d.x,
          z0 = d.z;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        if (d.k === 0) {
          for (const p of city.peds) {
            if (p.hide || p.gone || abs(p.x - d.x) > 1.2 || abs(p.z - d.z) > 1.2) continue;
            // how close the drop came to them during this step
            const ex = d.x - x0,
              ez = d.z - z0,
              k = cl(((p.x - x0) * ex + (p.z - z0) * ez) / (ex * ex + ez * ez || 1), 0, 1),
              y = d.y - gy(p.x, p.z);
            if (hypot(x0 + ex * k - p.x, z0 + ez * k - p.z) < 0.27 && y > 0.05 && y < 1.85 * (p.h || 1)) {
              soak(p);
              if (random() < 0.5) splash(x0 + ex * k, d.y, z0 + ez * k, 3, 1.6);
              if (random() < 0.12) snd.splat?.(hypot(p.x - cam.position.x, p.z - cam.position.z));
              d.t = 0;
              break;
            }
          }
          if (d.t > 0 && (d.n = (d.n + 1) % 3) === 0 && d.t < 1.55) {
            const w = solids.push(d.x, d.z, 0.04);
            if (w) {
              splash(x0, d.y, z0, 2, 1.2);
              d.t = 0;
            }
          }
        }
        const g = gy(d.x, d.z);
        if (d.y < g) {
          if (d.k === 0) {
            splash(d.x, g + 0.02, d.z, 2, 1.1);
            if (random() < 0.22) spot(d.x, d.z, g);
          }
          d.t = 0;
        }
        D.set(i, d.x, d.t > 0 ? d.y : -90, d.z, d.s, d.vx, d.vy, d.vz, 1);
        d.dr = 1;
      }
      // ---- the people who got it
      for (const [p, h] of hit) {
        h.t -= dt;
        h.drip -= dt;
        if (p.fall) continue;
        if (h.t > 0) {
          crowd.look[p.i] = guard;
          const a = atan2(P.x - p.x, P.z - p.z) - p.yaw;
          if (!(p.flee > 0)) p.yaw += (a - Math.round(a / (2 * PI)) * 2 * PI) * min(1, dt * 7);
        } else if (h.on) crowd.look[p.i] = null;
        h.on = h.t > 0;
        if (h.drip > 0 && random() < dt * 9)
          emit(
            p.x + (random() - 0.5) * 0.35,
            gy(p.x, p.z) + 0.5 + random(),
            p.z + (random() - 0.5) * 0.35,
            0,
            -0.4,
            0,
            0.007,
            0.5,
            1,
          );
        if (h.drip <= -20) hit.delete(p);
      }
      D.show(live > 0 || wet > 0, dt);
      if (fire) birds?.(muz.x + dir.x * 5, muz.z + dir.z * 5);
    },
  });
}

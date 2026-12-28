// Golden peanuts: one in every square, and more in places worth the trip. Walk, drive, swing or fly into them.
import * as THREE from 'three';
import { patch } from './world.js';
const { sin, cos, PI, hypot, max } = Math;
export function peanuts({ scene, D, P, gy, st, snd, toast, pay, solids }) {
  const KEY = 'peanuts-1',
    L = [];
  let got = new Set();
  try {
    got = new Set(JSON.parse(localStorage.getItem(KEY) || '[]'));
  } catch {}
  for (const [n, b] of D.squares) L.push([n.replace(/ \(.*/, ''), (b[0] + b[2]) / 2 + 9, (b[1] + b[3]) / 2 - 7, 1]);
  L.push(
    ['Forsyth Park', 14, -300, 1],
    ['The bridge', -1104, 1905, 1],
    ['River Street', 120, 1222, 1],
    ['Bluff Drive', 6470, -8836, 1],
    ['Lake Mayer', 3120, -7800, 1],
    ['Armstrong', -2960, -11720, 1],
    ['Oglethorpe Mall', 150, -7440, 1],
    ['Grayson Stadium', 2235, -2400, 1],
    ['The Tybee lighthouse', 24020, 1585, 1],
    ['The Tybee pier', 24905, -1500, 1],
    ['Fort Pulaski', 19780, 850, 1],
    ['The airport', -12420, 3500, 1],
    ['The port', -5400, 4640, 1],
    // for the drone and the planes
    ['Over the fountain', -2, -134, 34],
    ['Over the cathedral', 251, 310, 78],
    ['Over the bridge', -1104, 1905, 95],
    ['Over the runway', -11900, 2850, 60],
    ['Over the Tybee light', 24010, 1600, 62],
    ['Over the marsh', 14800, -900, 45],
    ['Over Wormsloe', 5200, -10200, 70],
  );
  // two shells and a waist
  const g = (() => {
    const p = [];
    for (let i = 0; i <= 22; i++) {
      const t = i / 22,
        y = (t - 0.5) * 0.62;
      p.push(
        new THREE.Vector2(
          max(0.0001, (0.135 + 0.035 * cos(t * 4 * PI)) * Math.sqrt(max(0, 1 - (2 * t - 1) ** 6))) * (t < 0.5 ? 1.08 : 0.95),
          y,
        ),
      );
    }
    const q = new THREE.LatheGeometry(p, 18),
      a = q.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        z = a.getZ(i),
        k = 1 + 0.05 * sin(Math.atan2(z, x) * 9) + 0.03 * sin(a.getY(i) * 60);
      a.setX(i, x * k);
      a.setZ(i, z * k);
    }
    q.computeVertexNormals();
    return q;
  })();
  const m = patch(
      new THREE.MeshStandardMaterial({
        color: '#f0b03a',
        metalness: 0.75,
        roughness: 0.28,
        emissive: '#7a4300',
        emissiveIntensity: 0.55,
      }),
    ),
    M = Array.from({ length: 5 }, () => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = true;
      o.visible = false;
      scene.add(o);
      return o;
    });
  let t = 0,
    near = [],
    nt = 0;
  return {
    get n() {
      return got.size;
    },
    total: L.length,
    L,
    step(dt, x, y, z, r = 2.1) {
      t += dt;
      if ((nt -= dt) < 0) {
        nt = 0.5;
        near = L.map((q, i) => [hypot(q[1] - x, q[2] + z), i])
          .filter((q) => q[0] < 420 && !got.has(q[1]))
          .sort((a, b) => a[0] - b[0])
          .slice(0, 5);
      }
      M.forEach((o, k) => {
        const q = near[k] && L[near[k][1]];
        o.visible = !!q && !got.has(near[k][1]);
        if (!o.visible) return;
        const s = q[3] > 1 ? 3.4 : 1;
        o.position.set(q[1], gy(q[1], -q[2]) + (q[3] > 1 ? q[3] : 1.05) + sin(t * 2.1 + k) * 0.08, -q[2]);
        o.rotation.set(0.35, t * 1.7, 0.25);
        o.scale.setScalar(s);
        if (
          hypot(o.position.x - x, o.position.z - z) < r + (s > 1 ? 7 : 0) &&
          Math.abs(o.position.y - y - 1) < (s > 1 ? 11 : 4)
        ) {
          got.add(near[k][1]);
          try {
            localStorage.setItem(KEY, JSON.stringify([...got]));
          } catch {}
          snd.ring?.(4, 2);
          pay(10, 'Golden peanut');
          toast(got.size === L.length ? 'You found every golden peanut' : `Golden peanut, ${got.size} of ${L.length}`);
        }
      });
    },
  };
}

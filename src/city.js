import { SPEC, hiCar } from './cars.js';
import { puffs, U as WU } from './world.js';
const WET = WU.uWet,
  sp0 = (c) => Math.hypot(c.vx || 0, c.vz || 0);
import { trolleyHi, carriageHi } from './props.js';
// Streets that work: lanes, junctions, traffic, people on foot, the player on foot and at the wheel.
import * as THREE from 'three';
import { LITE } from './lean.js';
import { U } from './world.js';
import * as X from './actors.js';
import { phase } from './signals.js';
import { wreck, tumbler } from './wreck.js';
const { hypot, sin, cos, atan2, min, max, abs, sign, PI, floor, exp, random } = Math,
  clamp = (x, a, b) => max(a, min(b, x)),
  wrap = (a) => {
    a = (a + PI) % (2 * PI);
    return a < 0 ? a + PI : a - PI;
  },
  pick = (a) => a[(random() * a.length) | 0];
export function network(D) {
  const N = D.all || D.net;
  for (const e of N.e) {
    let s = 0;
    e.c = e.p.map((p, i) => (i ? (s += hypot(p[0] - e.p[i - 1][0], p[1] - e.p[i - 1][1])) : 0));
    e.len = s;
  }
  D.along = (e, s, off = 0) => {
    let i = 0;
    while (i < e.c.length - 2 && e.c[i + 1] < s) i++;
    const a = e.p[i],
      b = e.p[i + 1],
      l = e.c[i + 1] - e.c[i] || 1,
      t = (s - e.c[i]) / l,
      dx = (b[0] - a[0]) / l,
      dv = (b[1] - a[1]) / l;
    return [a[0] + (b[0] - a[0]) * t + dv * off, a[1] + (b[1] - a[1]) * t - dx * off, dx, dv];
  };
  // nearest street to a point, from a 48 m grid. want: 0 anything downtown and named streets south, 1 no parking lots or driveways, 2 everything
  const GC = 48,
    G = new Map();
  N.e.forEach((e, k) => {
    for (let i = 0; i < e.p.length - 1; i++) {
      const a = e.p[i],
        b = e.p[i + 1],
        x0 = floor(min(a[0], b[0]) / GC),
        x1 = floor(max(a[0], b[0]) / GC),
        y0 = floor(min(a[1], b[1]) / GC),
        y1 = floor(max(a[1], b[1]) / GC);
      for (let x = x0; x <= x1; x++)
        for (let y = y0; y <= y1; y++) {
          const q = x + y * 4096,
            l = G.get(q);
          l ? l.push(k, i) : G.set(q, [k, i]);
        }
    }
  });
  D.nearest = (x, v, mx = 40, want = 0) => {
    let bd = mx,
      r = null;
    const X = floor(x / GC),
      Y = floor(v / GC),
      M = Math.ceil(mx / GC) + 1;
    for (let R = 0; R <= M; R++) {
      if (r && bd < (R - 1) * GC) break;
      for (let i = -R; i <= R; i++)
        for (let j = -R; j <= R; j += abs(i) === R ? 1 : 2 * R || 1) {
          const L = G.get(X + i + (Y + j) * 4096);
          if (L)
            for (let q = 0; q < L.length; q += 2) {
              const e = N.e[L[q]];
              if (want < 2 && e.s && !e.k) continue;
              const z = L[q + 1],
                a = e.p[z],
                b = e.p[z + 1],
                dx = b[0] - a[0],
                dv = b[1] - a[1],
                l2 = dx * dx + dv * dv || 1,
                t = clamp(((x - a[0]) * dx + (v - a[1]) * dv) / l2, 0, 1),
                qx = a[0] + dx * t,
                qv = a[1] + dv * t,
                d = hypot(x - qx, v - qv);
              if (d < bd) {
                bd = d;
                const l = Math.sqrt(l2);
                r = { e, d, q: [qx, qv], t: [dx / l, dv / l], s: e.c[z] + t * l, side: sign((x - qx) * dv - (v - qv) * dx) || 1 };
              }
            }
        }
    }
    return r;
  };
  D.walkSide = (x, v) => {
    const r = D.nearest(x, v, 14);
    if (!r || r.d < 1.5) return null;
    const k = (r.d + 1.75) / r.d;
    return [r.q[0] + (x - r.q[0]) * k, r.q[1] + (v - r.q[1]) * k];
  };
  D.stopSigns = [];
  for (const [x, v] of D.stops) {
    const r = D.nearest(x, v, 10);
    if (!r) continue;
    let [dx, dv] = r.t;
    if (r.s < r.e.len / 2) {
      dx = -dx;
      dv = -dv;
    }
    D.stopSigns.push([x + dv * 5.4, v - dx * 5.4, atan2(-dx, dv)]);
  }
  const deg = N.n.map(() => 0);
  N.e.forEach((e) => {
    if (e.s && !e.k) return;
    deg[e.a]++;
    deg[e.b]++;
  });
  const big = N.n.map(() => 0);
  N.e.forEach((e) => {
    big[e.a] = max(big[e.a], e.k);
    big[e.b] = max(big[e.b], e.k);
  });
  const lanes = [],
    out = N.n.map(() => []);
  // a lane works out its own line the first time something drives on it
  class Lane {
    constructor(e, rev, off, L, ta) {
      this.e = e;
      this.rev = rev;
      this.off = off;
      this.L = L;
      this.ta = ta;
      this.a = rev ? e.b : e.a;
      this.b = rev ? e.a : e.b;
      this.k = e.k;
      this.v = e.v;
    }
    go() {
      const { e, rev, off, L, ta } = this,
        n = max(1, Math.ceil(L / (e.s ? 8 : 3))),
        p = [];
      for (let i = 0; i <= n; i++) {
        const s = ta + (L * i) / n,
          q = D.along(e, rev ? e.len - s : s, rev ? -off : off);
        p.push([q[0], -q[1]]);
      }
      let c = 0;
      this._p = p;
      this._c = p.map((q, i) => (i ? (c += hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1])) : 0));
      this._l = c;
      this._0 = hdg(p[0], p[1]);
      this._1 = hdg(p[n - 1], p[n]);
      return this;
    }
    get p() {
      return this._p || this.go()._p;
    }
    get c() {
      return this._c || this.go()._c;
    }
    get len() {
      return this._p ? this._l : this.go()._l;
    }
    get d0() {
      return this._0 || this.go()._0;
    }
    get d1() {
      return this._1 || this.go()._1;
    }
  }
  const mk = (e, rev, off) => {
      const a = rev ? e.b : e.a,
        b = rev ? e.a : e.b,
        big2 = e.hc >= 10,
        ta = deg[a] > 2 ? min(big2 ? 5 : 7, e.len * 0.32) : 0.3,
        tb = deg[b] > 2 ? min(big2 ? 5 : 7.5, e.len * 0.32) : 0.3,
        L = e.len - ta - tb;
      if (L < 0.5) return;
      const l = new Lane(e, rev, off, L, ta);
      lanes.push(l);
      out[a].push(l);
    },
    hdg = (a, b) => {
      const x = b[0] - a[0],
        z = b[1] - a[1],
        q = hypot(x, z) || 1;
      return [x / q, z / q];
    };
  for (const e of N.e) {
    if ((!e.w && !e.k) || (e.s && !e.k)) continue;
    if (e.s) {
      const hw = e.w / 2,
        sh = e.hc >= 10 ? 1.3 : 0.3;
      if (e.o) {
        const n = max(1, min(3, e.l)),
          w = ((hw - sh) * 2) / n;
        for (let i = 0; i < n; i++) mk(e, 0, -hw + sh + w * (i + 0.5));
      } else {
        const n = max(1, e.l >> 1),
          w = (hw * 2 - 0.7) / max(2, e.l),
          t = e.l > 2 && e.l % 2 ? w / 2 : 0;
        for (let i = 0; i < n; i++) {
          mk(e, 0, t + w * (i + 0.5));
          mk(e, 1, t + w * (i + 0.5));
        }
      }
      continue;
    }
    const w = e.w || (e.k ? 7.2 : 6.4),
      o = clamp(w / 4, 1.05, 1.9);
    if (e.o) {
      if (e.k === 2 && w > 5.2) {
        mk(e, 0, o);
        mk(e, 0, -o);
      } else mk(e, 0, 0);
    } else {
      mk(e, 0, o);
      mk(e, 1, o);
    }
  }
  for (let ch = 1; ch;) {
    ch = 0;
    for (const o of out)
      for (let i = o.length - 1; i >= 0; i--) {
        const l = o[i];
        if (l.dead || l.e.s || N.n[l.b][2] || out[l.b].some((q) => q.e !== l.e)) continue;
        l.dead = 1;
        o.splice(i, 1);
        ch = 1;
      }
  }
  const live = lanes.filter((l) => !l.dead);
  const LG = new Map();
  for (const l of live) {
    const m = D.along(l.e, l.e.len / 2),
      q = floor(m[0] / 200) + floor(-m[1] / 200) * 4096,
      c = LG.get(q);
    l.m = [m[0], -m[1]];
    c ? c.push(l) : LG.set(q, [l]);
  }
  const near = (x, z, r) => {
    const o = [];
    for (let i = floor((x - r) / 200); i <= floor((x + r) / 200); i++)
      for (let j = floor((z - r) / 200); j <= floor((z + r) / 200); j++) {
        const c = LG.get(i + j * 4096);
        if (c) for (const l of c) if (abs(l.m[0] - x) < r && abs(l.m[1] - z) < r) o.push(l);
      }
    return o;
  };
  const fast = N.n.map(() => 0);
  N.e.forEach((e) => {
    if (e.hc >= 10) {
      fast[e.a] = 1;
      fast[e.b] = 1;
    }
  });
  return { lanes: live, near, out, deg, big, fast, gate: N.n.map((n) => n[2]), occ: N.n.map(() => null), n: N.n };
}
const laneAt = (l, s) => {
  let i = 0;
  const c = l.c;
  while (i < c.length - 2 && c[i + 1] < s) i++;
  const a = l.p[i],
    b = l.p[i + 1],
    q = c[i + 1] - c[i] || 1,
    t = clamp((s - c[i]) / q, 0, 1);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / q, (b[1] - a[1]) / q];
};
// Everything you could stand on, read straight from the built geometry: steps, porches, plinths, stages. Tiles fill in as you come near.
export class Walk {
  constructor(gy) {
    this.gy = gy;
    this.m = [];
    this.g = new Map();
    this.C = 0.2;
  }
  mesh(o, M) {
    o.updateMatrixWorld(true);
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const s = o.geometry.boundingSphere.clone().applyMatrix4(M || o.matrixWorld);
    this.m.push({ o, M, x: s.center.x, z: s.center.z, r: s.radius });
  }
  drop(o) {
    this.m = this.m.filter((q) => q.o !== o);
  }
  add(o) {
    o.traverse((q) => {
      if (!q.isMesh || q.geometry.isInstancedBufferGeometry || !q.geometry.attributes.normal || q.userData.hi) return;
      if (!q.isInstancedMesh) this.mesh(q);
      else if (q.instanceMatrix.count < 13)
        for (let i = 0; i < q.instanceMatrix.count; i++) {
          const M = q.matrixWorld.clone();
          q.getMatrixAt(i, M);
          this.mesh(q, M);
        }
    });
    return o;
  }
  tick(x, z, k = 1) {
    let n = 0;
    for (let i = this.m.length - 1; i >= 0 && n < k; i--) {
      const q = this.m[i];
      if (hypot(q.x - x, q.z - z) - q.r > 24) continue;
      this.m.splice(i, 1);
      this.bin(q.o, q.M);
      n++;
    }
    return n;
  }
  bin(o, M) {
    const p = o.geometry.attributes.position,
      ix = o.geometry.index?.array,
      e = (M || o.matrixWorld).elements,
      n = ix ? ix.length : p.count,
      P = p.array,
      st = p.isInterleavedBufferAttribute ? 0 : 3,
      C = this.C,
      v = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ];
    if (!st) return;
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) {
        const j = (ix ? ix[i + k] : i + k) * 3,
          x = P[j],
          y = P[j + 1],
          z = P[j + 2],
          t = v[k];
        t[0] = e[0] * x + e[4] * y + e[8] * z + e[12];
        t[1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        t[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
      const [a, b, c] = v;
      if (max(a[1], b[1], c[1]) - min(a[1], b[1], c[1]) > 0.35) continue;
      const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
        nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
        nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
        l = hypot(nx, ny, nz);
      if (l < 2e-3 || ny < l * 0.88) continue;
      const g = this.gy(a[0], a[2]),
        h = (a[1] + b[1] + c[1]) / 3 - g;
      if (h < 0.05 || h > (o.userData.high || 5.2)) continue;
      const x0 = floor(min(a[0], b[0], c[0]) / C),
        x1 = floor(max(a[0], b[0], c[0]) / C),
        z0 = floor(min(a[2], b[2], c[2]) / C),
        z1 = floor(max(a[2], b[2], c[2]) / C);
      if ((x1 - x0) * (z1 - z0) > 4e4) continue;
      const D = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]),
        m = 0.06;
      for (let X = x0; X <= x1; X++)
        for (let Z = z0; Z <= z1; Z++) {
          const px = clamp((X + 0.5) * C, min(a[0], b[0], c[0]), max(a[0], b[0], c[0])) - a[0],
            pz = clamp((Z + 0.5) * C, min(a[2], b[2], c[2]), max(a[2], b[2], c[2])) - a[2],
            u = (px * (c[2] - a[2]) - (c[0] - a[0]) * pz) / D,
            w = ((b[0] - a[0]) * pz - px * (b[2] - a[2])) / D;
          if (u < -m || w < -m || u + w > 1 + m) continue;
          const y = a[1] + u * (b[1] - a[1]) + w * (c[1] - a[1]),
            key = X * 65536 + Z,
            r = this.g.get(key);
          if (!r) this.g.set(key, [y]);
          else {
            let d = 0;
            for (const q of r)
              if (abs(q - y) < 0.04) {
                d = 1;
                break;
              }
            if (!d && r.length < 8) r.push(y);
          }
        }
    }
  }
  at(x, z, y, up = 0.47) {
    const r = this.g.get(floor(x / this.C) * 65536 + floor(z / this.C));
    let h = -99;
    if (r) for (const q of r) if (q > h && q < y + up) h = q;
    return h;
  }
}
export class Solids {
  constructor(D, T, boxes) {
    this.g = new Map();
    const put = (k, o) => {
      (this.g.get(k) || this.g.set(k, []).get(k)).push(o);
    };
    this.S = 10;
    const S = 10;
    for (const b of boxes) {
      const o = { b, h: b[5] ?? 99, id: b[4], st: b[6] };
      for (let i = floor((b[0] - 1) / S); i <= floor((b[2] + 1) / S); i++)
        for (let j = floor((b[1] - 1) / S); j <= floor((b[3] + 1) / S); j++) put(i + j * 4096, o);
    }
    const circ = (x, z, r, k) => {
      const o = { x, z, r, k };
      for (let i = floor((x - 1) / S); i <= floor((x + 1) / S); i++)
        for (let j = floor((z - 1) / S); j <= floor((z + 1) / S); j++) put(i + j * 4096, o);
    };
    for (const t of T.trees) if (t[4] > 3) circ(t[0], -t[1], max(0.12, min(0.7, t[4] * 0.0127)), 't');
    for (const l of D.lamps) circ(l[0], -l[1], 0.16);
    for (const s of D.stopSigns) circ(s[0], -s[1], 0.06);
  }
  near(x, z) {
    const L = this.near0(x, z),
      q = this.rails?.near(x, z);
    let F = q?.length ? L.concat(q) : L;
    if (this.fell?.length) {
      const f = this.fell.filter((o) => abs(o.x - x) < 9 && abs(o.z - z) < 9);
      if (f.length) F = F.concat(f);
    }
    return F;
  }
  near0(x, z) {
    if (this.county?.out(x, z)) return this.county.near(x, z);
    const a = this.g.get(floor(x / this.S) + floor(z / this.S) * 4096),
      b = z > 760 && this.south ? this.south.near(x, z) : null;
    return a ? (b ? a.concat(b) : a) : b || [];
  }
  // a wall box turned to any angle: which way out, and how far
  turned(o, x, z, r) {
    const [cx, cz, c, s, hx, hz] = o.o,
      dx = x - cx,
      dz = z - cz,
      lx = dx * c + dz * s,
      lz = -dx * s + dz * c,
      qx = clamp(lx, -hx, hx),
      qz = clamp(lz, -hz, hz);
    let nx = lx - qx,
      nz = lz - qz,
      l = hypot(nx, nz),
      p;
    if (l > r) return null;
    if (l > 1e-5) {
      nx /= l;
      nz /= l;
      p = r - l;
    } else {
      const a = hx - abs(lx),
        b = hz - abs(lz);
      if (a < b) {
        nx = sign(lx) || 1;
        nz = 0;
        p = a + r;
      } else {
        nx = 0;
        nz = sign(lz) || 1;
        p = b + r;
      }
    }
    return { nx: nx * c - nz * s, nz: nx * s + nz * c, p };
  }
  push(x, z, r, fy) {
    let hit = null;
    const L = this.near(x, z);
    if (fy != null)
      for (const o of L)
        if (
          o.st &&
          abs(o.st[4] - o.st[5]) > 0.15 &&
          x > o.b[0] &&
          x < o.b[2] &&
          z > o.b[1] &&
          z < o.b[3] &&
          this.rise(o, x, z) - fy < 0.5
        )
          return null;
    for (const o of L) {
      if (o.o) {
        const t = this.turned(o, x, z, r);
        if (t && t.p > 0) {
          x += t.nx * t.p;
          z += t.nz * t.p;
          hit = hit || { nx: t.nx, nz: t.nz, o };
        }
      } else if (o.b) {
        if (o.st && fy != null && this.rise(o, x, z) - fy < 0.5) continue;
        if (fy != null && this.walk && !o.st && ((o.h > 90 && !(o.id < 2041)) || o.id > 2040)) {
          const wx = clamp(x, o.b[0] + 0.06, o.b[2] - 0.06),
            wz = clamp(z, o.b[1] + 0.06, o.b[3] - 0.06),
            t = this.walk.at(wx, wz, fy);
          if (t > this.walk.gy(wx, wz) + 0.06 && t > fy - 0.7) continue;
        }
        const [a, b, c, d] = o.b,
          qx = clamp(x, a, c),
          qz = clamp(z, b, d);
        let dx = x - qx,
          dz = z - qz,
          l = hypot(dx, dz);
        if (l > 0 && l < r) {
          const p = (r - l) / l;
          hit = hit || { nx: dx / l, nz: dz / l, o };
          x += dx * p;
          z += dz * p;
        } else if (l === 0) {
          const e = [x - a, c - x, z - b, d - z],
            m = min(...e),
            i = e.indexOf(m);
          const n = [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ][i];
          x += n[0] * (m + r);
          z += n[1] * (m + r);
          hit = { nx: n[0], nz: n[1], o };
        }
      } else {
        const dx = x - o.x,
          dz = z - o.z,
          l = hypot(dx, dz) || 0.001,
          R = r + o.r;
        if (l < R) {
          x += (dx / l) * (R - l);
          z += (dz / l) * (R - l);
          hit = { nx: dx / l, nz: dz / l, o };
        }
      }
    }
    const e = this.county?.out(x, z)
      ? this.county.push(x, z, r, fy)
      : z > 776 && this.south
        ? this.south.push(x, z, r, fy)
        : this.edge?.push(x, z, r, fy);
    if (e) {
      x = e.x;
      z = e.z;
      hit = e;
    }
    return hit && ((hit.x = x), (hit.z = z), hit);
  }
  // stairs and landings you can stand on: height under a point
  rise(o, x, z) {
    const s = o.st,
      dx = s[2] - s[0],
      dz = s[3] - s[1],
      t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return s[4] + (s[5] - s[4]) * t;
  }
  floor(x, z, y) {
    let h = -99;
    for (const o of this.near(x, z))
      if (o.st && x > o.b[0] - 0.12 && x < o.b[2] + 0.12 && z > o.b[1] - 0.12 && z < o.b[3] + 0.12) {
        const q = this.rise(o, x, z);
        if (q < y + 0.5) h = max(h, q);
      }
    return h;
  }
  roof(x, z, c) {
    let h = -99;
    for (const o of this.near(x, z))
      if (o.o) {
        if (this.turned(o, x, z, 0.001)) h = max(h, o.h);
      } else if (!o.b) {
        if (c && o.r > 0.24 && hypot(x - o.x, z - o.z) < o.r + 0.14) return 99;
      } else if (x > o.b[0] && x < o.b[2] && z > o.b[1] && z < o.b[3]) h = max(h, o.h);
    return h;
  }
}

const PAINT = [
    '#e9e8e3',
    '#1b1d20',
    '#8d9396',
    '#c3c7c9',
    '#5d6468',
    '#6e1a1c',
    '#1f3a5c',
    '#39463d',
    '#d8d0bf',
    '#9aa7ad',
    '#b5452c',
    '#2c5f63',
    '#c9a24a',
  ].map(X.rgb),
  W8 = [5, 5, 4, 4, 3, 2, 2, 1, 1, 2, 0.6, 0.7, 0.4],
  paint = () => {
    let r = random() * W8.reduce((a, b) => a + b);
    for (let i = 0; i < W8.length; i++) if ((r -= W8[i]) < 0) return PAINT[i];
    return PAINT[0];
  };
const HALF = { sedan: 2.4, hatch: 2.13, suv: 2.39, pickup: 2.88, cabrio: 2.2, van: 2.59, trolley: 4.3, carriage: 2.6 };
export function sim(D, T, net, solids, gy, scene, opt) {
  const mat = X.carMaterial(),
    types = Object.keys(SPEC),
    F = {},
    cap = { sedan: 90, hatch: 60, suv: 90, pickup: 60, cabrio: 6, van: 40, trolley: 3, carriage: 2 };
  for (const t of types) F[t] = X.fleet(hiCar(SPEC[t], 1).body, cap[t], mat);
  const HF = {},
    HC = { sedan: 26, hatch: 20, suv: 26, pickup: 16, cabrio: 6, van: 12 },
    matH = X.carMaterial(0, 1),
    matG = X.carMaterial(0, 1, 1);
  for (const t of LITE ? ['cabrio'] : types) {
    const c = hiCar(SPEC[t]);
    HF[t] = X.fleet(c.body, HC[t], matH, { geo: c.glass, mat: matG });
    scene.add(HF[t]);
  }
  const mat2 = X.carMaterial(1, 1);
  F.trolley = X.fleet(trolleyHi(), 3, mat2);
  F.carriage = X.fleet(carriageHi(), 2, mat2);
  const low = X.fleet(new LowCar().geo, 900, mat);
  for (const m of [...Object.values(F), low]) scene.add(m);
  const cars = [],
    put = (type, x, z, yaw, o = {}) => {
      const c = {
        type,
        x,
        z,
        yaw,
        vx: 0,
        vz: 0,
        w: 0,
        h: HALF[type],
        hw: type === 'trolley' ? 1.15 : 0.93,
        col: o.col || paint(),
        spin: random() * 6,
        steer: 0,
        brake: 0,
        on: 0,
        pitch: 0,
        roll: 0,
        ...o,
      };
      cars.push(c);
      return c;
    };
  D.cars.forEach(([x, v, r], i) => {
    // the survey caught a few cars nosed up onto the squares; nobody parks on the azaleas
    if (D.squares.some(([, q]) => x > q[0] + 0.4 && x < q[2] - 0.4 && v > q[1] + 0.4 && v < q[3] - 0.4)) return;
    const n = D.nearest(x, v, 16);
    let yaw = r ? 0 : PI / 2;
    if (n && !(x > 38 && x < 108 && abs(v) < 9)) {
      let [dx, dv] = n.t;
      const par = abs(dx * (r ? 0 : 1) + dv * (r ? 1 : 0)) > 0.7;
      if (par) {
        if (!n.e.o && n.side < 0) {
          dx = -dx;
          dv = -dv;
        }
        yaw = atan2(dx, -dv);
      } else yaw = r ? 0 : PI / 2;
    } else if (r) yaw = v > 0 ? PI : 0;
    if (solids.near(x, -v).some((o) => o.b && x > o.b[0] - 0.8 && x < o.b[2] + 0.8 && -v > o.b[1] - 0.8 && -v < o.b[3] + 0.8))
      return;
    const q = ((i * 7919) % 100) / 100;
    put(
      q < 0.3 ? 'sedan' : q < 0.52 ? 'hatch' : q < 0.86 ? 'suv' : q < 0.97 ? 'pickup' : q < 0.99 ? 'van' : 'cabrio',
      x,
      -v,
      yaw,
      { parked: 1 },
    );
  });
  // a parked car only stays if nothing solid, no other car and no traffic lane runs through it
  {
    const cell = new Map(),
      key = (x, z) => floor(x / 8) + floor(z / 8) * 4096;
    // only the squares that have a parked car in or next to them matter
    for (const c of cars) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) cell.set(key(c.x + i * 8, c.z + j * 8), []);
    for (const l of net.lanes)
      for (let s = 0; s <= l.len; s += 1.5) {
        const p = laneAt(l, s);
        if (abs(p[0]) > 420 || p[1] > 860) {
          s += 30;
          continue;
        }
        cell.get(key(p[0], p[1]))?.push(p);
      }
    const ok = [];
    for (const c of cars) {
      const fx = sin(c.yaw),
        fz = cos(c.yaw),
        pt = [-2, -1, 0, 1, 2].map((e) => [c.x + fx * e, c.z + fz * e]);
      let bad =
        pt.some(([x, z]) => solids.push(x, z, 0.74)) ||
        (abs(c.z) < 1300 && net.n.some((q, i) => net.deg[i] > 2 && abs(q[0] - c.x) < 8.5 && abs(q[1] + c.z) < 8.5));
      if (!bad)
        for (const o of ok)
          if (abs(o.x - c.x) < 5.4 && abs(o.z - c.z) < 5.4) {
            const s = sin(o.yaw),
              q = cos(o.yaw);
            if (
              [-1.75, -0.9, 0, 0.9, 1.75].some((e) => {
                const dx = c.x + fx * e - o.x,
                  dz = c.z + fz * e - o.z;
                return abs(dx * q - dz * s) < 1.72 && abs(dx * s + dz * q) < 2.75;
              })
            ) {
              bad = true;
              break;
            }
          }
      if (!bad)
        for (let i = -1; i < 2 && !bad; i++)
          for (let j = -1; j < 2 && !bad; j++)
            for (const p of cell.get(key(c.x + i * 8, c.z + j * 8)) || []) {
              const dx = p[0] - c.x,
                dz = p[1] - c.z;
              if (abs(dx * fz - dz * fx) < 1.75 && abs(dx * fx + dz * fz) < 2.9) {
                bad = true;
                break;
              }
            }
      if (!bad) ok.push(c);
    }
    cars.splice(0, cars.length, ...ok);
  }
  // ---- traffic
  const NT = opt.traffic,
    traffic = [];
  const spawn = (c, near, a, b) => {
    // the trolley and the carriage stay in the old town
    const old = c.type === 'trolley' || c.type === 'carriage';
    if (old && near.z > 900) return false;
    const NL = net.near(near.x, near.z, b + 80);
    if (!NL.length) return false;
    for (let k = 0; k < 60; k++) {
      const l = pick(NL);
      if (l.len < 12 || (l.v > 20 && random() < 0.3) || (old && l.e.s)) continue;
      const s = random() * (l.len - 6),
        p = laneAt(l, s),
        d = hypot(p[0] - near.x, p[1] - near.z);
      if (
        d < a ||
        d > b ||
        cars.some(
          (o) => o !== c && abs(o.x - p[0]) < 7 && abs(o.z - p[1]) < 7 && (!o.parked || hypot(o.x - p[0], o.z - p[1]) < 2.4),
        )
      )
        continue;
      if (c.rel != null && net.occ[c.rel] === c) net.occ[c.rel] = null;
      c.lane = l;
      c.s = s;
      c.turn = null;
      c.next = null;
      c.rel = null;
      c.x = p[0];
      c.z = p[1];
      c.yaw = atan2(p[2], p[3]);
      c.v = c.vm * 0.6;
      return true;
    }
    return false;
  };
  for (let i = 0; i < NT; i++) {
    const q =
      i === 0 ? 'trolley' : i === 1 ? 'carriage' : pick(['sedan', 'sedan', 'suv', 'suv', 'hatch', 'pickup', 'van', 'cabrio']);
    const c = put(q, 0, 0, 0, {
      traffic: 1,
      on: 1,
      v: 0,
      vm: q === 'carriage' ? 1.9 : q === 'trolley' ? 6.5 : 8 + random() * 4,
      wait: 0,
    });
    if (q === 'trolley') c.col = X.rgb('#b3401f');
    if (q === 'carriage') c.col = X.rgb('#f0ece0');
    if (spawn(c, { x: 0, z: 0 }, 0, 330)) traffic.push(c);
  }
  const curve = (l, n) => {
    const A = laneAt(l, l.len),
      B = laneAt(n, 0),
      d = hypot(B[0] - A[0], B[1] - A[1]),
      k = d * 0.42,
      p = [];
    const bend = clamp(1 - (l.d1[0] * n.d0[0] + l.d1[1] * n.d0[1]), 0, 1),
      P1 = [A[0] + l.d1[0] * k, A[1] + l.d1[1] * k],
      P2 = [B[0] - n.d0[0] * k, B[1] - n.d0[1] * k];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10,
        u = 1 - t;
      p.push([0, 1].map((j) => u * u * u * A[j] + 3 * u * u * t * P1[j] + 3 * u * t * t * P2[j] + t * t * t * B[j]));
    }
    let c = 0;
    return {
      p,
      c: p.map((q, i) => (i ? (c += hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1])) : 0)),
      len: c,
      k: 0,
      bend,
      fast: l.e.s && l.v > 12,
    };
  };
  const choose = (l) => {
    let o = net.out[l.b].filter((n) => n.e !== l.e && (n.off * l.off >= 0 || l.k < 2 || n.k < 2));
    if (!o.length) o = net.out[l.b];
    if (l.e.s && o.length > 2) {
      const g = o.filter((n) => {
        const d = n.d0[0] * l.d1[0] + n.d0[1] * l.d1[1];
        return d < 0.8 || abs(n.off - l.off) < 2.2;
      });
      if (g.length) o = g;
    }
    const f = o.map((n) => {
      const d = n.d0[0] * l.d1[0] + n.d0[1] * l.d1[1];
      return d < -0.75 ? 0.02 : d > 0.8 ? 2.2 : 1;
    });
    let r = random() * f.reduce((a, b) => a + b, 0);
    for (let i = 0; i < o.length; i++) if ((r -= f[i]) < 0) return o[i];
    return o[0] || null;
  };
  function drive(c, dt, P) {
    if (c.pullIn) return;
    if (c.knock) {
      const k = c.knock;
      c.v = 0;
      c.brake = 1;
      c.steer *= 1 - min(1, dt * 2);
      if (!c.live) k.t += dt;
      if (k.t > k.w) {
        c.knock = null;
        c.rec = 3.2;
        c.stuck = 0;
      } else return;
    }
    if (c.bk > 0) {
      // nose to nose in the middle of a junction: this one backs up and lets the other go
      c.bk -= dt;
      const bx = c.x - sin(c.yaw) * (c.h + 1.6),
        bz = c.z - cos(c.yaw) * (c.h + 1.6);
      const clear = !cars.some((o) => o !== c && abs(o.x - bx) < 2.2 && abs(o.z - bz) < 2.2);
      const g = c.bk > 3.4 && clear ? 1.5 : 0;
      c.v = 0;
      c.brake = g ? 0 : 1;
      c.rev = g ? 1 : 0;
      c.s -= g * dt;
      if (c.s < 0) {
        if (c.turn) {
          c.s = c.lane.len - 0.05;
          c.turn = null;
        } else c.s = 0;
      }
      if (c.bk <= 0) c.rev = c.jam = c.stuck = 0;
      const q = laneAt(c.turn || c.lane, c.s);
      c.x += (q[0] - c.x) * min(1, dt * 14);
      c.z += (q[1] - c.z) * min(1, dt * 14);
      c.yaw += wrap(atan2(q[2], q[3]) - c.yaw) * min(1, dt * 7);
      return;
    }
    const L = c.turn || c.lane,
      rem = L.len - c.s;
    const LV = (c.turn ? c.next : c.lane)?.v,
      bend = c.turn ? c.turn.bend : 0;
    let vt =
      (LV ? LV * (0.72 + c.vm * 0.026) : min(c.vm, L.k === 2 ? 12.5 : 9)) * (c.turn ? (c.turn.fast ? 1 - 0.5 * bend : 0.55) : 1);
    if (!c.turn) {
      if (rem < 26 && !c.next) c.next = choose(c.lane) || 0;
      const nd = c.lane.b,
        junction = net.deg[nd] > 2;
      const sg = net.sig?.get(nd);
      // between two halves of one wide junction nobody stops
      if (sg != null && rem > 0.4 && !(c.lane.e.len < 45 && net.sig.get(c.lane.a) === sg)) {
        const L0 = c.lane,
          ph = phase(U.uTime.value, sg, abs(L0.d1[1]) > abs(L0.d1[0]) ? 1 : 0);
        if (ph === 2 || (ph === 1 && rem > (c.v * c.v) / 9)) vt = min(vt, max(0, (rem - 1.6) * 0.8));
        else if (ph === 0) {
          c.rel = nd;
          const n = c.next,
            f = L0.d1;
          if (n && rem < 9 && f[0] * n.d0[0] + f[1] * n.d0[1] < 0.7 && f[1] * n.d0[0] - f[0] * n.d0[1] > 0.3) {
            // turning left: whoever is coming the other way goes first
            let w = 0;
            for (const o of traffic)
              if (
                o !== c &&
                o.lane &&
                !o.turn &&
                !o.knock &&
                o.lane.b === nd &&
                o.v > 1.2 &&
                o.lane.d1[0] * f[0] + o.lane.d1[1] * f[1] < -0.5 &&
                (o.lane.len - o.s) / o.v < 4.2
              ) {
                w = 1;
                break;
              }
            const m = P.car || P.auto;
            if (!w && m) {
              const N0 = net.n[nd],
                sp = hypot(m.vx, m.vz),
                dx = N0[0] - m.x,
                dz = -N0[1] - m.z,
                d = hypot(dx, dz);
              if (
                sp > 1.5 &&
                d / sp < 5 &&
                (m.vx * f[0] + m.vz * f[1]) / sp < -0.5 &&
                (dx * m.vx + dz * m.vz) / (sp * d + 0.01) > 0.6
              )
                w = 1;
            }
            if (w && (c.lw = (c.lw || 0) + dt) < 14) vt = min(vt, max(0, (rem - 1.2) * 0.8));
            else if (!w) c.lw = 0;
          }
        }
      }
      if (c.next && junction && sg == null && net.fast[nd]) {
        const t = c.next.d0[0] * c.lane.d1[0] + c.next.d0[1] * c.lane.d1[1];
        if (t < 0.7) vt = min(vt, 7 + rem * 0.3);
        if (c.lane.v < 20 && c.next.v >= 20)
          for (const o of traffic)
            if (o !== c && o.lane && o.lane.v >= 20 && !o.turn && o.lane.b === nd && o.lane.len - o.s < 34 && rem < 12) {
              vt = min(vt, 3 + rem * 0.4);
              break;
            }
      } else if (c.next && junction && sg == null) {
        if (rem < 14 && c.rel !== nd) {
          const o = net.occ[nd];
          // nobody pulls out in front of a car that is nearly there on the bigger road, yours or anyone's
          let come = 0;
          if ((c.gw || 0) < 12) {
            const N0 = net.n[nd],
              f = c.lane.d1;
            for (const m of P.car || P.auto ? [P.car || P.auto] : []) {
              const sp = hypot(m.vx, m.vz),
                dx = N0[0] - m.x,
                dz = -N0[1] - m.z,
                d = hypot(dx, dz);
              if (
                sp > 3 &&
                d / sp < 4.6 &&
                (dx * m.vx + dz * m.vz) / (sp * d + 0.01) > 0.86 &&
                (m.vx * f[0] + m.vz * f[1]) / sp < 0.8
              )
                come = 1;
            }
            if (!come && c.lane.v < 17)
              for (const q of traffic)
                if (
                  q !== c &&
                  q.lane &&
                  !q.turn &&
                  q.lane.b === nd &&
                  q.lane.k > c.lane.k &&
                  q.v > 4 &&
                  (q.lane.len - q.s) / q.v < 3.6
                ) {
                  come = 1;
                  break;
                }
            c.gw = come ? (c.gw || 0) + dt : 0;
          }
          if (!come && (!o || o === c || o.rel !== nd || (o.stuck || 0) > 5)) {
            if (net.big[nd] < 2 || c.lane.k === 2 || c.v < 1.4 || rem > 9) {
              if (c.lane.k === 2 || rem < 5 || net.big[nd] < 2) {
                net.occ[nd] = c;
                c.rel = nd;
              }
            }
          }
        }
        if (c.rel !== nd) vt = min(vt, max(0, (rem - 1.2) * 0.75));
        else {
          const st = c.lane.v && c.next.v && c.lane.k >= 2 && c.next.d0[0] * c.lane.d1[0] + c.next.d0[1] * c.lane.d1[1] > 0.85;
          if (!st) vt = min(vt, 6.5 + rem * 0.35);
        }
      }
    }
    // whoever is in front
    const fx = sin(c.yaw),
      fz = cos(c.yaw);
    let blocked = 0;
    const see = (x, z, r, half, w = 1.45) => {
      const dx = x - c.x,
        dz = z - c.z,
        a = dx * fx + dz * fz;
      if (a < 0 || a > 26 + c.v * 1.3) return;
      const l = abs(dx * fz - dz * fx);
      if (l > w + r) return;
      const g = a - c.h - half - 1.3;
      const t = max(0, g * 0.85);
      if (t < vt) {
        vt = t;
        blocked = g < 1.5 ? 1 : 0;
      }
    };
    c.by = null;
    for (const o of traffic)
      if (o !== c && abs(o.x - c.x) < 60 && abs(o.z - c.z) < 60 && (c.yy == null || o.yy == null || abs(c.yy - o.yy) < 3)) {
        const hd = sin(o.yaw) * fx + cos(o.yaw) * fz;
        const w = vt;
        if (hd > -0.5 || o.turn || c.turn) see(o.x, o.z, 0.25, hd > 0.7 || hd < -0.7 ? o.h : 1.2, 1.1);
        if (vt < w) c.by = o;
      }
    const v0 = vt;
    for (const q of P.obs) {
      const w = vt;
      see(q.x, q.z, q.r, q.h || 0.3);
      if (vt < w) c.by = q;
    }
    const you = vt < v0 && vt < 1;
    c.stuck = c.v < 0.3 ? (c.stuck || 0) + dt : 0;
    if (c.stuck > 7 && !you) {
      vt = max(vt, 2.5);
      if (c.stuck > 14) c.stuck = 0;
    }
    if (blocked && c.stuck > 2.4 && P.honkAt(c)) c.stuck = 0.4;
    c.jam = c.v < 0.25 && (c.turn || c.stuck > 6) ? (c.jam || 0) + dt : c.v > 1.5 ? 0 : c.jam || 0;
    if (c.turn && you && c.jam > 4.5 && c.type !== 'trolley' && c.type !== 'carriage') {
      c.bk = 8;
      c.jam = 0;
    }
    if (c.jam > 22) {
      const d = hypot(c.x - P.x, c.z - P.z);
      if (d > 70 || c.jam > 45) {
        c.gone = 1;
        c.jam = 0;
      }
    }
    const dv = clamp(vt - c.v, -9 * dt, 2.8 * dt);
    c.brake = dv < -0.02 || c.v < 0.15 ? 1 : 0;
    c.v = max(0, c.v + dv);
    c.s += c.v * dt;
    if (c.s >= L.len) {
      c.s -= L.len;
      if (c.turn) {
        c.turn = null;
        c.lane = c.next;
        c.next = null;
      } else if (c.next) {
        c.turn = curve(c.lane, c.next);
      } else {
        c.gone = 1;
        c.s = L.len;
        c.v = 0;
      }
    }
    if (c.rel != null && !c.turn && c.lane.a === c.rel && c.s > 2.5) {
      if (net.occ[c.rel] === c) net.occ[c.rel] = null;
      c.rel = null;
    }
    {
      const l = c.lane,
        H = l.e.h;
      if (H && !c.turn) {
        const e = l.e,
          s = l.rev ? e.len - l.ta - c.s : l.ta + c.s;
        let i = 0;
        while (i < e.c.length - 2 && e.c[i + 1] < s) i++;
        const g = (H[i + 1] - H[i]) / (e.c[i + 1] - e.c[i] || 1);
        c.yy = H[i] + g * clamp(s - e.c[i], 0, e.c[i + 1] - e.c[i]) + 0.03;
        c.ty = -atan2(l.rev ? -g : g, 1);
      } else if (!(c.turn && c.next?.e.h)) c.yy = null;
    }
    const q = laneAt(c.turn || c.lane, c.s),
      y0 = c.yaw;
    const gn = c.rec > 0 ? 0.5 + (3.2 - c.rec) * 1.6 : 14 + c.v;
    if (c.rec > 0) c.rec -= dt;
    c.x += (q[0] - c.x) * min(1, dt * gn);
    c.z += (q[1] - c.z) * min(1, dt * gn);
    c.yaw += wrap(atan2(q[2], q[3]) - c.yaw) * min(1, dt * 7);
    const wv = wrap(c.yaw - y0) / max(dt, 0.001);
    c.steer += (clamp((wv * 2.7) / max(c.v, 1.5), -0.6, 0.6) - c.steer) * min(1, dt * 8);
    c.spin += c.type === 'carriage' ? c.v * dt * 1.6 : (c.v * dt) / 0.34;
    c.vx = sin(c.yaw) * c.v;
    c.vz = cos(c.yaw) * c.v;
    if (U.uWet.value > 0.4 && c.v > 5 && hypot(c.x - P.x, c.z - P.z) < 55 && random() < dt * 9) {
      const e = random() < 0.5 ? 1 : -1;
      puff(c.x - fx * 1.6 + fz * e * 0.8, gy(c.x, c.z) + 0.22, c.z - fz * 1.6 - fx * e * 0.8, 0.5, 0.1 + 0.16 * U.uPud.value, 1);
    }
    c.pitch += (clamp((-dv / max(dt, 0.001)) * 0.0055, -0.03, 0.05) - c.pitch) * min(1, dt * 5);
    c.roll += (clamp(wv * c.v * 0.007, -0.05, 0.05) - c.roll) * min(1, dt * 5);
  }
  // ---- people
  const NP = opt.people,
    LN = opt.life || 0,
    crowd = X.crowd(NP + 48 + LN, opt.near || 14);
  scene.add(crowd.mesh);
  const loops = [
    ...D.walks.map((p, i) => ({ p: p.map((q) => [q[0], -q[1]]), loop: D.walkO?.[i] ? 0 : 1, walk: 1 })),
    ...D.ppaths.map((p) => ({ p: p.map((q) => [q[0], -q[1]]), loop: 0, w: 2.4 })),
  ];
  for (const l of loops) {
    let c = 0;
    l.c = l.p.map((q, i) => (i ? (c += hypot(q[0] - l.p[i - 1][0], q[1] - l.p[i - 1][1])) : 0));
    l.len = c;
    l.x = l.walk ? [] : null;
  }
  const foot = (x, z) => {
    let b = 1e9,
      r = null;
    loops.forEach((l, i) => {
      if (!l.walk) return;
      for (let j = 0; j < l.p.length - 1; j++) {
        const a = l.p[j],
          e = l.p[j + 1],
          dx = e[0] - a[0],
          dz = e[1] - a[1],
          t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1),
          d = hypot(x - a[0] - dx * t, z - a[1] - dz * t);
        if (d < b) {
          b = d;
          r = [i, l.c[j] + t * (l.c[j + 1] - l.c[j])];
        }
      }
    });
    return b < 9 ? r : null;
  };
  for (const [a, b] of D.cross) {
    const A = foot(a[0], -a[1]),
      B = foot(b[0], -b[1]);
    if (A && B && A[0] !== B[0]) {
      loops[A[0]].x.push([A[1], B[0], B[1]]);
      loops[B[0]].x.push([B[1], A[0], A[1]]);
    }
  }
  const total = loops.reduce((s, l) => s + l.len, 0),
    peds = [],
    at = (l, s) => {
      const c = l.c;
      let i = 0;
      while (i < c.length - 2 && c[i + 1] < s) i++;
      const a = l.p[i],
        b = l.p[i + 1],
        q = c[i + 1] - c[i] || 1,
        t = (s - c[i]) / q;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / q, (b[1] - a[1]) / q];
    };
  for (const l of loops) {
    l.bb = [1e9, 1e9, -1e9, -1e9];
    for (const q of l.p) {
      l.bb[0] = min(l.bb[0], q[0]);
      l.bb[1] = min(l.bb[1], q[1]);
      l.bb[2] = max(l.bb[2], q[0]);
      l.bb[3] = max(l.bb[3], q[1]);
    }
  }
  const place = (p, o, a, b) => {
    const L2 = loops.filter((l) => hypot(max(0, l.bb[0] - o.x, o.x - l.bb[2]), max(0, l.bb[1] - o.z, o.z - l.bb[3])) < b),
      T2 = L2.reduce((s, l) => s + l.len, 0);
    if (!L2.length) {
      p.l = p.l || loops[0];
      p.s = p.s || 0;
      return false;
    }
    for (let k = 0; k < 60; k++) {
      let r = random() * T2,
        l = L2[0];
      for (l of L2) if ((r -= l.len) < 0) break;
      if (k > 58 && !p.l) {
        p.l = l;
        p.s = 0;
        p.x = l.p[0][0];
        p.z = l.p[0][1];
      }
      const s = random() * l.len,
        q = at(l, s),
        d = hypot(q[0] - o.x, q[1] - o.z);
      if (d < a || d > b) continue;
      p.l = l;
      p.s = s;
      p.x = q[0];
      p.z = q[1];
      p.cross = null;
      return true;
    }
  };
  for (let i = 0; i < NP; i++) {
    const p = {
      i,
      h: crowd.dress(i),
      dir: random() < 0.5 ? 1 : -1,
      v: 1.05 + random() * 0.55,
      off: (random() - 0.5) * 1.5,
      ph: random() * 6,
      yaw: 0,
      am: 1,
      y: 0,
      flee: 0,
      jog: random() < 0.06,
    };
    if (p.jog) p.v = 2.9;
    place(p, { x: 0, z: 0 }, 0, 220);
    peds.push(p);
  }
  const sit = [];
  D.seats.forEach((s, i) => {
    if ((i * 37) % 100 < 42 && sit.length < 36)
      sit.push({ i: NP + sit.length, s, h: crowd.dress(NP + sit.length, { dress: 0 }), o: ((i % 3) - 1) * 0.45 });
  });
  const PL = NP + 37;
  crowd.hero = PL;
  // off their feet, over the hood or off to the side, then up again and cross about it
  function knock(p, C, sp, lx, lz) {
    const f = (p.fall = tumbler()),
      ux = C.vx / sp,
      uz = C.vz / sp,
      sd = (sign(lx) || 1) * (0.25 + 0.5 * min(1, abs(lx))),
      v = min(9, sp * 0.72);
    f.vx = ux * v + cos(C.yaw) * sd * v * 0.6;
    f.vz = uz * v - sin(C.yaw) * sd * v * 0.6;
    f.vy = min(3.6, 1.4 + sp * 0.16);
    // the axis is across the way they fly, in their own frame
    const a = atan2(f.vx, f.vz) - p.yaw;
    f.ax = cos(a);
    f.az = -sin(a);
    f.w = 3.2 + min(4, sp * 0.3);
    f.end = PI * (sp > 9 ? 2.5 : 0.5);
    p.cross = null;
    p.flee = 0;
    crowd.look[p.i] = f.fx;
    C.vx *= 0.93;
    C.vz *= 0.93;
    opt.onKnock?.(p, sp, C);
  }
  function tumble(p, dt) {
    const f = p.fall;
    f.t += dt;
    p.am = 0;
    if (f.ph === 0) {
      f.vy -= 9.8 * dt;
      f.y += f.vy * dt;
      f.a = min(f.end, f.a + f.w * dt);
      f.lie += (1 - f.lie) * min(1, dt * 4);
      if (f.y <= 0) {
        f.y = 0;
        if (f.vy < -1.6) f.vy *= -0.28;
        else f.vy = 0;
        const k = 1 - min(1, dt * 2.6);
        f.vx *= k;
        f.vz *= k;
        if (f.a < f.end) f.a = min(f.end, f.a + (f.end - f.a) * min(1, dt * 7));
        f.fl *= 1 - min(1, dt * 3);
        if (hypot(f.vx, f.vz) < 0.25 && f.end - f.a < 0.08) {
          f.ph = 1;
          f.h = 0.22 + random() * 0.3;
          f.a = f.end;
        }
      }
      p.x += f.vx * dt;
      p.z += f.vz * dt;
      const h = solids.push(p.x, p.z, 0.35);
      if (h) {
        p.x = h.x;
        p.z = h.z;
        const n = f.vx * h.nx + f.vz * h.nz;
        if (n < 0) {
          f.vx -= h.nx * n * 1.3;
          f.vz -= h.nz * n * 1.3;
        }
      }
    } else if (f.ph === 1) {
      f.fl *= 1 - min(1, dt * 4);
      if ((f.h -= dt) < 0) {
        f.ph = 2;
        f.k = 0;
        f.a0 = ((f.a + PI) % (2 * PI)) - PI;
      }
    } else if (f.ph === 2) {
      f.k = min(1, f.k + dt / 1.15);
      const e = f.k * f.k * (3 - 2 * f.k);
      f.a = f.a0 * (1 - e);
      f.lie = 1 - e;
      f.fl = 0;
      if (f.k >= 1) {
        crowd.look[p.i] = null;
        p.fall = null;
        p.ux = p.uz = 0;
        p.wait = 2.6;
        p.upset = 2.6;
        p.look = atan2(PC.x - p.x, PC.z - p.z);
        opt.onUp?.(p);
      }
    }
    p.fy = f.y;
  }
  const PC = { x: 0, z: 0 };
  function walk(p, dt, P, k) {
    let tx,
      tz,
      am = p.jog ? 1.45 : 0.95;
    const quick = p.hurry > 0 || (U.uWet.value > 0.5 && !p.jog && !p.umb) ? 1.45 : 1;
    if (p.hurry > 0) p.hurry -= dt;
    if (p.lead && !p.lead.hide && !p.lead.fall && !p.lead.gone && p.lead.l) {
      // beside a friend
      const a = p.lead,
        y = atan2(a.dx || 0, a.dz || 1);
      if (!(a.wait > 0) || p.lx == null) {
        p.lx = cos(y) * p.side - sin(y) * 0.1;
        p.lz = -sin(y) * p.side - cos(y) * 0.1;
      }
      tx = a.x + p.lx;
      tz = a.z + p.lz;
      p.dx = a.wait > 0 ? 0 : a.dx;
      p.dz = a.wait > 0 ? 0 : a.dz;
      p.cross = null;
      p.l = a.l;
      p.s = a.s;
      p.v = a.v * 1.03;
      if (a.wait > 0 && hypot(tx - p.x, tz - p.z) < 0.5) p.wait = max(p.wait || 0, 0.2);
    } else if (p.errand) {
      const q = p.errand.to();
      tx = q[0];
      tz = q[1];
      const d = hypot(tx - p.x, tz - p.z) || 1;
      p.dx = ((tx - p.x) / d) * min(1, d * 0.5);
      p.dz = ((tz - p.z) / d) * min(1, d * 0.5);
      p.wait = 0;
    } else if (p.cross) {
      const c = p.cross;
      c.t += ((p.v * 1.1 * dt) / c.d) * clamp(1.8 - (p.lag || 0) * 0.8, 0.15, 1);
      if (c.t >= 1) {
        p.l = loops[c.to];
        p.s = c.s;
        p.cross = null;
        return;
      }
      tx = c.a[0] + (c.b[0] - c.a[0]) * c.t;
      tz = c.a[1] + (c.b[1] - c.a[1]) * c.t;
      p.dx = (c.b[0] - c.a[0]) / c.d;
      p.dz = (c.b[1] - c.a[1]) / c.d;
    } else {
      const s0 = p.s;
      if (!(p.wait > 0)) p.s += p.dir * p.v * quick * dt * clamp(1.6 - (p.lag || 0) * 0.8, 0, 1);
      const L = p.l;
      if (L.x && L.x.length && !p.flee)
        for (const x of L.x)
          if ((x[0] - s0) * (x[0] - p.s) <= 0 && random() < 0.4) {
            const A = at(L, x[0]),
              l2 = loops[x[1]],
              B = at(l2, x[2]);
            p.cross = { a: [p.x, p.z], b: B, d: hypot(B[0] - p.x, B[1] - p.z) || 1, t: 0, to: x[1], s: x[2] };
            break;
          }
      if (L.loop) p.s = ((p.s % L.len) + L.len) % L.len;
      else if (p.s < 0 || p.s > L.len) {
        p.dir *= -1;
        p.s = clamp(p.s, 0, L.len);
      }
      const q = at(L, p.s);
      tx = q[0] - q[3] * p.off;
      tz = q[1] + q[2] * p.off;
      p.dx = q[2] * p.dir;
      p.dz = q[3] * p.dir;
    }
    if (p.fall) return tumble(p, dt);
    const C = P.car;
    if (C) {
      const dx = p.x - C.x,
        dz = p.z - C.z,
        sp = hypot(C.vx, C.vz);
      if (sp > 2.5 && hypot(dx, dz) < 4.5 + sp * 0.75) {
        const a = (dx * C.vx + dz * C.vz) / sp,
          l = (dx * C.vz - dz * C.vx) / sp;
        if (a > -2 && abs(l) < 2.9) {
          if (!(p.flee > 0)) opt.onDodge?.(p);
          p.flee = 0.9;
          const s = l >= 0 ? 1 : -1;
          p.fx = (C.vz / sp) * s;
          p.fz = (-C.vx / sp) * s;
        }
      }
      if (hypot(dx, dz) < 2.7) {
        const lx = dx * cos(C.yaw) - dz * sin(C.yaw),
          lz = dx * sin(C.yaw) + dz * cos(C.yaw);
        if (abs(lx) < 1.25 && abs(lz) < C.h + 0.35) {
          const s = sign(lx) || 1;
          if (sp > 3.4) return knock(p, C, sp, lx, lz);
          p.x += cos(C.yaw) * s * (1.25 - abs(lx));
          p.z -= sin(C.yaw) * s * (1.25 - abs(lx));
          p.flee = max(p.flee, 0.4);
          p.fx = cos(C.yaw) * s;
          p.fz = -sin(C.yaw) * s;
        }
      }
    }
    if (p.flee > 0) {
      p.flee -= dt;
      p.x += p.fx * 4.6 * dt;
      p.z += p.fz * 4.6 * dt;
      const h = solids.push(p.x, p.z, 0.3);
      if (h) {
        p.x = h.x;
        p.z = h.z;
      }
      p.yaw += wrap(atan2(p.fx, p.fz) - p.yaw) * min(1, dt * 12);
      p.ph += dt * crowd.rate(p.i, 4.6, 1.8);
      am = 1.8;
    } else if (hypot(p.x - P.x, p.z - P.z) > 75) {
      const dx = tx - p.x,
        dz = tz - p.z,
        d = hypot(dx, dz);
      const st = min(d, max(p.v * 1.5, d * 1.2) * dt);
      if (d > 0.001) {
        p.x += (dx / d) * st;
        p.z += (dz / d) * st;
      }
      const f = d > 1.2 ? atan2(dx, dz) : atan2(p.dx, p.dz);
      p.yaw += wrap(f - p.yaw) * min(1, dt * 6);
      p.ux = p.dx * p.v;
      p.uz = p.dz * p.v;
      p.lag = 0;
      p.ph += dt * crowd.rate(p.i, min(p.v * 1.15, st / max(dt, 0.001)) || 0, am);
    }
    // close by they steer: slow in and out, step around each other, you, trees and walls, and stop to look about
    else {
      const dx = tx + p.dx * 0.8 - p.x,
        dz = tz + p.dz * 0.8 - p.z,
        d = hypot(dx, dz) || 0.001;
      p.lag = hypot(tx - p.x, tz - p.z);
      if (p.lag > 9) {
        p.x = tx;
        p.z = tz;
      }
      p.wait = (p.wait || 0) - dt;
      if (!p.jog && !p.cross && !p.party && !p.lead && !p.errand && p.wait < -9 && random() < dt * 0.02) {
        p.wait = 2.5 + random() * 5;
        p.look = p.yaw + (random() - 0.5) * 2.4;
      }
      const hold = p.wait > 0 && !p.cross,
        want = hold ? 0 : p.v * quick * (p.cross || p.lead?.cross ? 1.15 : 1) * clamp(0.55 + d * 0.55, 0.6, 1.35);
      let vx = (dx / d) * want,
        vz = (dz / d) * want,
        near = 0;
      const ux = p.ux || 0,
        uz = p.uz || 0,
        dodge = (x, z, ox, oz, r) => {
          const X = x - p.x,
            Z = z - p.z,
            l2 = X * X + Z * Z;
          if (l2 > 12) return;
          const l = Math.sqrt(l2) || 0.01,
            rx = ux - ox,
            rz = uz - oz,
            rr = rx * rx + rz * rz,
            t = rr > 0.02 ? clamp((X * rx + Z * rz) / rr, 0, 1.8) : 0,
            cx = X - rx * t,
            cz = Z - rz * t,
            m = hypot(cx, cz);
          if (t > 0.05 && m < r) {
            const e = ((r - m) / r) * (1.9 - t) * 1.1,
              sd = cx * uz - cz * ux > 0 ? -1 : 1,
              sp = hypot(ux, uz) || 1;
            vx += (uz / sp) * sd * e;
            vz -= (ux / sp) * sd * e;
          }
          if (l < r * 0.8) {
            const e = (r * 0.8 - l) * 3.2;
            vx -= (X / l) * e;
            vz -= (Z / l) * e;
            near = 1;
          }
        };
      for (const o of peds)
        if (o !== p && abs(o.x - p.x) < 3.4 && abs(o.z - p.z) < 3.4) dodge(o.x, o.z, o.ux || 0, o.uz || 0, 0.78);
      if (!P.car) dodge(P.x, P.z, P.vx || 0, P.vz || 0, 0.95);
      const ac = min(1, dt * 5.5);
      p.ux = ux + (vx - ux) * ac;
      p.uz = uz + (vz - uz) * ac;
      let x = p.x + p.ux * dt,
        z = p.z + p.uz * dt;
      const h = solids.push(x, z, 0.27);
      if (h) {
        const vn = p.ux * h.nx + p.uz * h.nz;
        if (vn < 0) {
          p.ux -= h.nx * vn;
          p.uz -= h.nz * vn;
          const s = sign(p.dx * -h.nz + p.dz * h.nx) || 1;
          p.ux += -h.nz * s * dt * 5;
          p.uz += h.nx * s * dt * 5;
        }
        x = h.x;
        z = h.z;
      }
      const sp = hypot(x - p.x, z - p.z) / max(dt, 0.001);
      p.x = x;
      p.z = z;
      const f = hold && !near ? p.look : sp > 0.3 ? atan2(p.ux, p.uz) : p.yaw;
      p.yaw += clamp(wrap(f - p.yaw) * min(1, dt * (hold ? 2.2 : 7)), -dt * 5, dt * 5);
      am = sp < 0.12 ? 0 : am * clamp(sp / p.v, 0.35, 1.15);
      p.ph += dt * crowd.rate(p.i, sp, am);
    }
    p.am += (am - p.am) * min(1, dt * 6);
  }
  // ---- effects
  const SK = 1400,
    sk = new THREE.BufferGeometry(),
    sp = new Float32Array(SK * 18),
    sa = new Float32Array(SK * 6);
  sk.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sk.setAttribute('a', new THREE.BufferAttribute(sa, 1));
  const skm = new THREE.Mesh(
    sk,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      vertexShader:
        'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(.01,.01,.012,v*.5);}',
    }),
  );
  skm.frustumCulled = false;
  skm.renderOrder = 4;
  scene.add(skm);
  let si = 0;
  const SM = 260,
    PF = puffs(SM),
    smoke = PF.o,
    pv = Array.from({ length: SM }, () => ({ l: 0 }));
  scene.add(smoke);
  let pi = 0;
  const puff = (x, y, z, s = 0.4, a = 0.3, w = 0) => {
    const q = pv[pi];
    q.l = 1;
    q.s = s * (0.8 + random() * 0.5);
    q.a = a;
    q.w = w;
    q.r = random() * 6;
    q.vr = (random() - 0.5) * 1.2;
    q.vx = (random() - 0.5) * 0.8;
    q.vz = (random() - 0.5) * 0.8;
    PF.p.setXYZW(pi, x, y, z, q.s);
    PF.a.setXYZW(pi, 0, q.r, random(), w);
    pi = (pi + 1) % SM;
  };
  const WR = wreck({ scene, gy, puff });
  // ---- player car: tyres that let go, weight that shifts
  const boxHit = (c, x, z, r) => {
    const dx = x - c.x,
      dz = z - c.z,
      s = sin(c.yaw),
      q = cos(c.yaw),
      lx = dx * q - dz * s,
      lz = dx * s + dz * q,
      cx = clamp(lx, -c.hw, c.hw),
      cz = clamp(lz, -c.h, c.h);
    let nx = lx - cx,
      nz = lz - cz,
      d = hypot(nx, nz);
    if (d > r) return null;
    if (d < 1e-4) {
      const a = c.hw - abs(lx),
        b = c.h - abs(lz);
      if (a < b) {
        nx = sign(lx) || 1;
        nz = 0;
        d = -a;
      } else {
        nx = 0;
        nz = sign(lz) || 1;
        d = -b;
      }
    } else {
      nx /= d;
      nz /= d;
    }
    return { nx: nx * q + nz * s, nz: -nx * s + nz * q, p: r - d };
  };
  // Each axle has its own slip angle and grip curve; weight shifts, gears change, grass and rain let go sooner.
  const KIND = {
      sedan: { e: 8.4, p: 84, mu: 1.02, k: 1.62, r: 1 },
      hatch: { e: 8, p: 76, mu: 1.04, k: 1.45, r: 0.95 },
      suv: { e: 7.6, p: 80, mu: 0.94, k: 1.85, r: 1.35 },
      pickup: { e: 7.8, p: 82, mu: 0.9, k: 1.95, r: 1.3 },
      van: { e: 6.8, p: 74, mu: 0.88, k: 2, r: 1.45 },
      cabrio: { e: 9.6, p: 108, mu: 1.1, k: 1.45, r: 0.85 },
    },
    GEAR = [0, 8, 15, 23, 32, 99],
    TC = (x) => sin(1.5 * Math.atan(9.5 * x));
  function motor(c, dt, I, P) {
    const n = 4,
      h = dt / n,
      K = KIND[c.type] || KIND.sedan,
      wet = U.uWet.value,
      sf = D.surf ? D.surf(c.x, c.z) : 3,
      MU = K.mu * (sf === 0 ? 0.6 : sf === 2 ? 0.92 : 1) * (1 - 0.3 * wet) * 9.81,
      hb = I.hand ? 1 : 0;
    let impact = 0,
      con = null,
      sA = 0,
      ax = 0,
      ay = 0,
      kick = 0;
    c.gear = c.gear || 1;
    c.cut = max(0, (c.cut || 0) - dt);
    for (let k = 0; k < n; k++) {
      const s = sin(c.yaw),
        q = cos(c.yaw);
      let f = c.vx * s + c.vz * q,
        l = c.vx * q - c.vz * s;
      const af = abs(f),
        sg = f < 0 ? -1 : 1,
        slA = af > 2.5 && f > 0 ? atan2(l, af) : 0;
      const lim = min(0.6, Math.atan((2.75 * MU * 1.05) / (f * f + 6)) + 0.03 + 0.1 / (1 + af * 0.2)),
        want = clamp(I.steer * lim + clamp(slA * (hb ? 0.3 : 0.75), -0.42, 0.42), -0.64, 0.64);
      c.steer += (want - c.steer) * min(1, h * (I.steer ? 7.5 : 11));
      let thr = 0,
        brk = 0,
        rev = 0;
      if (I.gas > 0) f < -0.6 ? (brk = I.gas) : (thr = I.gas);
      else if (I.gas < 0) f > 0.6 ? (brk = -I.gas) : (rev = -I.gas);
      if (c.gear < 5 && f > GEAR[c.gear] * (thr > 0.9 ? 1.06 : 0.92)) {
        c.gear++;
        c.cut = 0.16;
      } else if (c.gear > 1 && f < GEAR[c.gear - 1] * 0.72) c.gear--;
      {
        const rt = c.gear > 1 ? af / GEAR[c.gear] : max(0.13 + thr * 0.16, af / GEAR[1]);
        c.rpm =
          (c.rpm ?? 0.15) +
          (min(1.12, (c.cut > 0 ? rt * 0.92 : rt) + (c.spinW || 0) * 0.5 + (hb && thr ? 0.3 : 0)) - (c.rpm ?? 0.15)) *
            min(1, h * 10);
      }
      const pull = c.cut > 0 ? 0.1 : 1;
      let dr = thr * pull * min(K.e * (1 - 0.1 * (c.gear - 1)), K.p / max(af, 3));
      c.spinW =
        max(0, dr / (MU * 0.82) - 1) + (thr > 0.95 && af < 3.5 && (c.type === 'cabrio' || c.type === 'pickup') ? 0.35 : 0);
      dr = min(dr, MU * 0.82) - rev * max(0, 5 - af * 0.55);
      const bk = min(MU, 10.4) * brk + hb * MU * 0.36,
        drag = 0.22 + 0.035 * af + 0.0013 * f * f + (sf === 0 ? 0.9 + 0.07 * af : 0) + (thr || rev ? 0 : 0.55);
      let a = dr - sg * min(bk + drag, af / h + abs(dr));
      if (!thr && !rev && af < 0.25) {
        a = -f / h;
      }
      const lf = clamp(0.52 - (c.ax || 0) * 0.016, 0.36, 0.68),
        lr = 1 - lf,
        bl = clamp((af - 1.4) / 3, 0, 1),
        b2 = bl * bl * (3 - 2 * bl),
        v1 = max(af, 1.6),
        aF = atan2(l + c.w * 1.3, v1) - c.steer * sg,
        aR = atan2(l - c.w * 1.45, v1),
        ux = clamp(abs(dr) / (MU * lr + 0.1), 0, 0.93),
        FF = -MU * lf * TC(aF) * Math.sqrt(1 - pow2(brk * 0.55)),
        FR = -MU * lr * TC(aR) * Math.sqrt(1 - ux * ux * 0.55) * (hb ? 0.4 : 1);
      const wk = (f * Math.tan(c.steer)) / 2.75;
      let w = c.w + ((FF * 1.3 * cos(c.steer) - FR * 1.45) / K.k) * h;
      w *= exp(-h * 0.75);
      w = w * b2 + (c.w + (wk - c.w) * min(1, h * 14)) * (1 - b2);
      let Ay = (FF * cos(c.steer) + FR) * b2 - l * 13 * (1 - b2);
      a -= FF * sin(c.steer) * sg * 0.35 * b2 * sign(aF * -1) * sign(c.steer || 1) * 0;
      c.vx += (s * a + q * Ay) * h;
      c.vz += (q * a - s * Ay) * h;
      if (b2 < 1) {
        /* rolling without sliding at walking pace */ const s2 = sin(c.yaw + w * h),
          q2 = cos(c.yaw + w * h),
          f2 = c.vx * s2 + c.vz * q2,
          l2 = (c.vx * q2 - c.vz * s2) * (b2 + (1 - b2) * exp(-9 * h));
        c.vx = s2 * f2 + q2 * l2;
        c.vz = q2 * f2 - s2 * l2;
      }
      c.w = w;
      c.yaw += w * h;
      c.x += c.vx * h;
      c.z += c.vz * h;
      f = c.vx * sin(c.yaw) + c.vz * cos(c.yaw);
      l = c.vx * cos(c.yaw) - c.vz * sin(c.yaw);
      c.f = f;
      c.slip = abs(l);
      ax += a / n;
      ay += Ay / n;
      if (af > 3.5) sA = max(sA, abs(aR), abs(aF) * 0.8);
      if (hb && af > 3) sA = max(sA, 0.34);
      if (brk > 0.95 && af > 6) sA = max(sA, 0.2);
      if (c.spinW > 0.2 && af > 0.3) sA = max(sA, 0.3);
      for (const e of [-1, 0, 1]) {
        const ox = sin(c.yaw) * e * (c.h - 0.85),
          oz = cos(c.yaw) * e * (c.h - 0.85);
        let x = c.x + ox,
          z = c.z + oz;
        const hit = solids.push(x, z, 0.9);
        if (hit) {
          c.x += hit.x - x;
          c.z += hit.z - z;
          const vn = c.vx * hit.nx + c.vz * hit.nz;
          if (vn < 0) {
            if (-vn > (con?.J || 0))
              con = {
                J: -vn,
                x: x - hit.nx * 0.9,
                z: z - hit.nz * 0.9,
                nx: hit.nx,
                nz: hit.nz,
                s: hit.o || {},
                sp: hypot(c.vx, c.vz),
              };
            impact = max(impact, -vn);
            const bo = -vn > 6 ? 1.12 : 1.22;
            c.vx -= hit.nx * vn * bo;
            c.vz -= hit.nz * vn * bo;
            const tx = -hit.nz,
              tz = hit.nx,
              vt = c.vx * tx + c.vz * tz;
            const mu = min(0.3, 0.05 - vn * 0.02);
            c.vx -= tx * vt * mu;
            c.vz -= tz * vt * mu;
            // hit off centre and it swings away from the wall
            c.w = clamp(c.w - vn * (hit.nx * oz - hit.nz * ox) * 0.2, -4.5, 4.5);
          }
        }
      }
      for (const o of cars) {
        if (o === c || abs(o.x - c.x) > 7 || abs(o.z - c.z) > 7) continue;
        if (c.sy != null && abs((o.yy ?? o.gy ?? c.sy) - c.sy) > 2.6) continue;
        for (const e of [-1, 0, 1]) {
          const x = c.x + sin(c.yaw) * e * (c.h - 0.85),
            z = c.z + cos(c.yaw) * e * (c.h - 0.85),
            t = boxHit(o, x, z, 0.9);
          if (!t) continue;
          const m = o.type === 'trolley' ? 0.05 : 0.45;
          c.x += t.nx * t.p * (1 - m);
          c.z += t.nz * t.p * (1 - m);
          if (!o.traffic) {
            o.x -= t.nx * t.p * m;
            o.z -= t.nz * t.p * m;
          }
          const vn = (c.vx - o.vx) * t.nx + (c.vz - o.vz) * t.nz;
          if (vn < 0) {
            impact = max(impact, -vn * 0.8);
            if (-vn > (con?.J || 0))
              con = { J: -vn, x: x - t.nx * 0.9, z: z - t.nz * 0.9, nx: t.nx, nz: t.nz, c: o, sp: hypot(c.vx, c.vz) };
            const j = vn * 0.62;
            c.vx -= t.nx * j;
            c.vz -= t.nz * j;
            c.w = clamp(c.w - j * (t.nx * (z - c.z) - t.nz * (x - c.x)) * 0.16, -4.5, 4.5);
            if (o.traffic && -vn > 2 && o.type !== 'trolley' && o.type !== 'carriage') {
              // knocked out of its lane: it slides, stops, and the driver takes a moment
              o.knock = { t: 0, w: 2.5 + random() * 3 };
            }
            if (!o.traffic || o.knock) {
              o.vx += t.nx * j;
              o.vz += t.nz * j;
              const ax = x - t.nx * 0.9 - o.x,
                az = z - t.nz * 0.9 - o.z;
              o.w += clamp((az * t.nx - ax * t.nz) * j * 0.22, -2.5, 2.5);
              o.live = 1;
            } else {
              o.v *= 0.3;
              o.stuck = 0;
            }
          }
        }
      }
    }
    if (con && con.J > 1.3 && (c.crT || 0) <= 0) {
      c.crT = 0.16;
      const { J, x, z, nx, nz } = con;
      WR.dent(c, x, z, nx, nz, J * (con.c ? 0.8 : con.s.r ? 1.2 : 1));
      if (con.c) WR.dent(con.c, x, z, -nx, -nz, J * 0.8);
      if (J > 2.6) WR.shards(x, z, nx, nz, J, c);
      if (con.s?.k === 't' && J > 2) WR.leaves(con.s.x, con.s.z, J, 1.5 + con.s.r * 5);
      else if (con.s?.b && J > 3)
        for (let i = 0; i < 4; i++) puff(x + (random() - 0.5), gy(x, z) + 0.3 + random(), z + (random() - 0.5), 0.5, 0.2, 2);
      opt.onCrash?.({ ...con, car: c });
    }
    c.crT = (c.crT || 0) - dt;
    if (!solids.south) c.z = min(c.z, 776);
    c.z = max(c.z, -3050);
    c.ax = (c.ax || 0) + (ax - (c.ax || 0)) * min(1, dt * 12);
    c.ay = (c.ay || 0) + (ay - (c.ay || 0)) * min(1, dt * 12);
    const sl = sA > 0.17 && abs(c.f) > 1.2;
    c.spin += ((hb ? 0.06 : 1) * c.f * dt) / 0.34 + (c.spinW || 0) * dt * 24;
    c.brake = (I.gas < 0 && c.f > 0.5) || I.hand ? 1 : 0;
    {
      const s = sin(c.yaw),
        q = cos(c.yaw),
        at = (a, b) => gy(c.x + s * a + q * b, c.z + q * a - s * b),
        g1 = at(1.35, 0.75),
        g2 = at(1.35, -0.75),
        g3 = at(-1.35, 0.75),
        g4 = at(-1.35, -0.75),
        g = (g1 + g2 + g3 + g4) / 4,
        h = dt / 4,
        sp = hypot(c.vx, c.vz);
      if (c.sf != null && c.sf !== sf && sp > 1.5 && sf < 2 !== c.sf < 2) {
        kick = min(1, 0.25 + sp * 0.05);
        c.sv = (c.sv || 0) + kick * 0.75;
        c.rv = (c.rv || 0) + (random() - 0.5) * kick * 0.8;
      }
      c.sf = sf;
      if (sf === 0 && sp > 2) {
        c.sv += (random() - 0.5) * min(1, sp * 0.06) * dt * 26;
        c.rv = (c.rv || 0) + (random() - 0.5) * min(1, sp * 0.06) * dt * 9;
      }
      if (c.sy == null || abs(c.sy - g) > 0.8) {
        c.sy = g;
        c.sv = 0;
      }
      c.rv = c.rv || 0;
      c.pv = c.pv || 0;
      const rt = clamp(c.ay * 0.0088 * K.r, -0.11, 0.11),
        pt = clamp(-c.ax * 0.0062 * K.r + (c.cut > 0.06 ? 0.012 : 0), -0.07, 0.085);
      for (let k = 0; k < 4; k++) {
        c.sv += ((g - c.sy) * 260 - c.sv * 15) * h;
        c.sy = clamp(c.sy + c.sv * h, g - 0.08, g + 0.14);
        c.rv += ((rt - c.roll) * 120 - c.rv * 11) * h;
        c.roll += c.rv * h;
        c.pv += ((pt - c.pitch) * 130 - c.pv * 12) * h;
        c.pitch += c.pv * h;
      }
      c.gr = atan2((g1 + g3 - g2 - g4) / 2, 1.5);
    }
    if (sl) {
      const s = sin(c.yaw),
        q = cos(c.yaw),
        A = min(1, (sA - 0.14) * 3.4),
        soft = sf < 1;
      for (const e of [-1, 1, 2, -2]) {
        if (abs(e) === 2 && !(I.gas < -0.9 && c.f > 5)) {
          c['t' + e] = null;
          continue;
        }
        const b = abs(e) === 2 ? 1.35 : -1.35,
          w = sign(e) * 0.78,
          x = c.x + s * b + q * w,
          z = c.z + q * b - s * w,
          y = gy(x, z) + 0.034;
        const o = c['t' + e];
        if (o && hypot(o[0] - x, o[2] - z) < 2.5) {
          const dx = x - o[0],
            dz = z - o[2],
            d = hypot(dx, dz) || 1,
            px = (-dz / d) * 0.11,
            pz = (dx / d) * 0.11;
          sp.set(
            [
              o[0] + px,
              o[1],
              o[2] + pz,
              o[0] - px,
              o[1],
              o[2] - pz,
              x - px,
              y,
              z - pz,
              o[0] + px,
              o[1],
              o[2] + pz,
              x - px,
              y,
              z - pz,
              x + px,
              y,
              z + pz,
            ],
            si * 18,
          );
          sa.fill(soft ? min(0.75, A) : A, si * 6, si * 6 + 6);
          si = (si + 1) % SK;
          sk.attributes.position.needsUpdate = sk.attributes.a.needsUpdate = true;
        }
        c['t' + e] = [x, y, z];
        if (abs(e) < 2) {
          const m = 'm' + e;
          c[m] = (c[m] || 0) + (hypot(c.vx, c.vz) * 1.5 + (c.spinW || 0) * 9) * dt * (soft ? 0.5 : 1);
          if (c[m] > 0.8) {
            c[m] = random() * 0.3;
            puff(x, y + 0.2, z, soft ? 0.5 : 0.4 + A * 0.3, soft ? 0.22 : 0.07 + A * 0.2, soft ? 2 : 0);
          }
        }
      }
    } else c['t-1'] = c.t1 = c['t-2'] = c.t2 = null;
    if (WET.value > 0.35 && sp0(c) > 6 && random() < dt * 60) {
      const s = sin(c.yaw),
        q = cos(c.yaw),
        e = random() < 0.5 ? 1 : -1;
      puff(
        c.x - s * 1.7 + q * e * 0.8,
        gy(c.x, c.z) + 0.25,
        c.z - q * 1.7 - s * e * 0.8,
        0.5 + 0.35 * U.uPud.value,
        min(0.42, sp0(c) * (0.012 + 0.016 * U.uPud.value)),
        1,
      );
    }
    return {
      impact,
      kick,
      soft: sf === 0 ? 1 : 0,
      brick: sf === 2 ? 1 : 0,
      slip: sl && sf ? clamp((sA - 0.13) * 2.6, 0.08, 1) * min(1, abs(c.f) / 5 + (c.spinW || 0)) : 0,
    };
  }
  const pow2 = (x) => x * x;
  function loose(dt) {
    for (const o of cars)
      if (o.live) {
        o.x += o.vx * dt;
        o.z += o.vz * dt;
        o.yaw += o.w * dt;
        const s = sin(o.yaw),
          q = cos(o.yaw);
        let f = o.vx * s + o.vz * q,
          l = o.vx * q - o.vz * s;
        f *= exp(-1.6 * dt);
        l *= exp(-5 * dt);
        o.vx = s * f + q * l;
        o.vz = q * f - s * l;
        o.w *= exp(-3.5 * dt);
        o.spin += (f * dt) / 0.34;
        for (const e of [-1, 1]) {
          const x = o.x + s * e * (o.h - 0.85),
            z = o.z + q * e * (o.h - 0.85),
            h = solids.push(x, z, 0.88);
          if (h) {
            o.x += h.x - x;
            o.z += h.z - z;
            const vn = o.vx * h.nx + o.vz * h.nz;
            if (vn < 0) {
              o.vx -= h.nx * vn * 1.3;
              o.vz -= h.nz * vn * 1.3;
            }
          }
        }
        if (hypot(o.vx, o.vz) > 0.7)
          for (const c of cars) {
            if (c === o || abs(c.x - o.x) > 6 || abs(c.z - o.z) > 6 || c.type === 'trolley') continue;
            for (const e of [-1, 0, 1]) {
              const x = o.x + s * e * (o.h - 0.85),
                z = o.z + q * e * (o.h - 0.85),
                t = boxHit(c, x, z, 0.86);
              if (!t) continue;
              o.x += t.nx * t.p * 0.6;
              o.z += t.nz * t.p * 0.6;
              const vn = (o.vx - (c.vx || 0)) * t.nx + (o.vz - (c.vz || 0)) * t.nz;
              if (vn < -0.4) {
                const j = vn * 0.6;
                o.vx -= t.nx * j;
                o.vz -= t.nz * j;
                if (c.parked || c.live) {
                  c.vx += t.nx * j;
                  c.vz += t.nz * j;
                  c.w += clamp(((z - c.z) * t.nx - (x - c.x) * t.nz) * j * 0.2, -2, 2);
                  c.live = 1;
                }
                if (vn < -1.6) {
                  WR.dent(o, x - t.nx * 0.86, z - t.nz * 0.86, t.nx, t.nz, -vn);
                  WR.dent(c, x - t.nx * 0.86, z - t.nz * 0.86, -t.nx, -t.nz, -vn);
                }
              }
              break;
            }
          }
        if (hypot(o.vx, o.vz) < 0.06 && abs(o.w) < 0.05) {
          o.live = 0;
          o.vx = o.vz = o.w = 0;
        }
      }
  }
  const gyF = (x, z) => gy(x, z, -999);
  // ---- draw lists
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(0, 0, 0, 'YXZ'),
    V = new THREE.Vector3(),
    O = new THREE.Vector3(1, 1, 1);
  function draw(cam, P, near) {
    const ex = cam.position.x,
      ez = cam.position.z,
      D3 = cam.getWorldDirection(V),
      fx = D3.x,
      fz = D3.z,
      cnt = {};
    for (const k in F) cnt[k] = 0;
    for (const k in HF) cnt['h' + k] = 0;
    let nl = 0;
    for (const c of cars) {
      const dx = c.x - ex,
        dz = c.z - ez,
        d = hypot(dx, dz),
        e = Math.max(d, cam.position.y);
      if (d > 34 && dx * fx + dz * fz < d * 0.2 - 8 && cam.position.y < 40) continue;
      const hk = 'h' + c.type,
        hi = e < (opt.hi || 46) && HF[c.type] && cnt[hk] < HC[c.type],
        nr = e < near,
        m = hi ? HF[c.type] : nr || c.type === 'trolley' || c.type === 'carriage' ? F[c.type] : e < 420 ? low : null;
      if (!m) continue;
      let i;
      if (m === low) {
        if (nl >= 900) continue;
        i = nl++;
      } else if (hi) i = cnt[hk]++;
      else {
        if (cnt[c.type] >= cap[c.type]) continue;
        i = cnt[c.type]++;
      }
      if (c.yy != null) {
        c.gy = c.yy;
        c.tilt = c.ty;
        c.gr = 0;
      } else if (c.gy == null || !c.parked || c.live) {
        const s = sin(c.yaw),
          q = cos(c.yaw),
          gq = c === P.car || c.mine ? gy : gyF,
          a = gq(c.x + s * 1.4, c.z + q * 1.4),
          b = gq(c.x - s * 1.4, c.z - q * 1.4);
        c.gy = c === P.car && c.sy != null ? c.sy : (a + b) / 2;
        c.tilt = -atan2(a - b, 2.8);
      }
      E.set(c.tilt + c.pitch, c.yaw, c.roll + (c.gr || 0));
      M.compose(V.set(c.x, c.gy + 0.01, c.z), Q.setFromEuler(E), O);
      m.setMatrixAt(i, M);
      m.instanceColor.setXYZ(i, ...c.col);
      m.userData.C.setXYZW(i, c.spin % 6283, c.steer, c.brake, (c.on ? 1 : 0) + (c.dm ? c.dm.row * 2 : 0));
    }
    for (const k in F) {
      const m = F[k];
      m.count = cnt[k];
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.userData.C.needsUpdate = true;
    }
    for (const k in HF) {
      const m = HF[k];
      m.count = m.userData.glass.count = cnt['h' + k];
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.userData.C.needsUpdate = true;
    }
    low.count = nl;
    low.instanceMatrix.needsUpdate = low.instanceColor.needsUpdate = low.userData.C.needsUpdate = true;
    for (const p of peds) {
      crowd.set(
        p.i,
        p.x,
        p.hide || p.gone ? -60 : gyF(p.x, p.z) + 0.02 + (p.fall ? p.fall.y : 0),
        p.z,
        p.yaw,
        p.ph,
        p.am,
        (p.wait > 0 && p.pose) || (p.upset > 0 ? X.CL('shout') : 0),
        p.h,
      );
      if (p.upset > 0) p.upset -= 0.016;
    }
    for (const s of sit) crowd.set(s.i, s.s[0] + cos(s.s[3]) * s.o, s.s[1], s.s[2] - sin(s.s[3]) * s.o, s.s[3], 0, 0, 1, s.h);
    for (let i = NP + sit.length; i < NP + 40; i++) if (i !== PL + 1) crowd.set(i, 0, -60, 0, 0, 0, 0, 0, 0);
    if (P.hang) crowd.set(PL, P.hang.x, P.hang.y, P.hang.z, P.hang.yaw, 0, 0, X.CL('hang'), 1.02);
    else if (P.show) crowd.set(PL, P.x, P.y, P.z, P.yaw, P.ph, P.am, P.pose, 1.02);
    else crowd.set(PL, 0, -60, 0, 0, 0, 0, 0, 0);
    crowd.flush();
  }
  let tick = 0;
  const addLoop = (p) => {
      let c = 0;
      const l = { p, loop: 0, x: null, w: 1.2, so: 1 };
      l.c = p.map((q, i) => (i ? (c += hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1])) : 0));
      l.len = c;
      l.bb = [1e9, 1e9, -1e9, -1e9];
      for (const q of p) {
        l.bb[0] = min(l.bb[0], q[0]);
        l.bb[1] = min(l.bb[1], q[1]);
        l.bb[2] = max(l.bb[2], q[0]);
        l.bb[3] = max(l.bb[3], q[1]);
      }
      loops.push(l);
      return l;
    },
    dropLoops = (S) => {
      let j = 0;
      for (const l of loops) if (!S.has(l)) loops[j++] = l;
      loops.length = j;
    };
  return {
    KIND,
    WR,
    solids,
    addLoop,
    dropLoops,
    more(P) {
      const q = pick(['sedan', 'suv', 'hatch', 'pickup', 'van']),
        c = put(q, 0, -4000, 0, { traffic: 1, on: 1, v: 0, vm: 8 + random() * 4, wait: 0 });
      if (spawn(c, P, 130, P.z > 780 ? 460 : 330)) traffic.push(c);
      else cars.splice(cars.indexOf(c), 1);
    },
    nearWalk(p) {
      const f = foot(p.x, p.z);
      if (!f) return (p.gone = 1);
      p.l = loops[f[0]];
      p.s = f[1];
      p.cross = null;
      p.dir = random() < 0.5 ? 1 : -1;
    },
    opt,
    cars,
    traffic,
    peds,
    crowd,
    PL,
    lifeBase: NP + 40,
    inBase: NP + 40 + LN,
    LN,
    loops,
    F,
    low,
    put,
    motor,
    boxHit,
    puff,
    smoke,
    step(dt, P) {
      PC.x = P.x;
      PC.z = P.z;
      for (const c of traffic) {
        drive(c, dt, P);
        if (c.gone || ((tick + traffic.indexOf(c)) % 90 === 0 && hypot(c.x - P.x, c.z - P.z) > (P.z > 780 ? 430 : 300))) {
          if (spawn(c, P, c.gone && hypot(c.x - P.x, c.z - P.z) < 90 ? 150 : 120, P.z > 780 ? 460 : 330)) c.gone = 0;
        }
      }
      const PM = max(6, ((P.z > 800 ? min(peds.length, opt.few || 34) : peds.length) * (opt.busy ?? 1)) | 0);
      for (const p of peds) {
        p.hide = p.i >= PM;
        if (p.hide) continue;
        if ((p.gone || hypot(p.x - P.x, p.z - P.z) > 158) && !(tick % 7) && !p.fall) {
          place(p, p.lead && !p.lead.gone ? p.lead : P, p.lead ? 0 : 48, p.lead ? 30 : 150);
          p.gone = p.errand = p.act = null;
          p.pose = p.wait = p.met = p.crd = 0;
        }
        if (p.gone) continue;
        if (p.l) walk(p, dt, P);
      }
      loose(dt);
      WR.step(dt);
      for (let i = 0; i < SM; i++) {
        const q = pv[i];
        if (q.l > 0) {
          q.l -= dt * (q.w ? 1.7 : 0.8);
          const v = max(0, q.l);
          q.r += q.vr * dt;
          PF.p.setXYZW(
            i,
            PF.p.getX(i) + q.vx * dt,
            PF.p.getY(i) + dt * (q.w ? 0.25 : 0.55),
            PF.p.getZ(i) + q.vz * dt,
            q.s * (2.3 - v * 1.5),
          );
          PF.a.setX(i, v * v * q.a * min(1, (1 - v) * 9));
          PF.a.setY(i, q.r);
        }
      }
      PF.p.needsUpdate = PF.a.needsUpdate = true;
      tick++;
    },
    draw,
  };
}
class LowCar {
  constructor() {
    const p = [],
      n = [],
      k = [],
      w = [],
      P = [
        [-2.3, 0.35],
        [-2.3, 0.98],
        [-1.75, 1.02],
        [-1, 1.5],
        [0.45, 1.5],
        [1.2, 0.98],
        [2.25, 0.82],
        [2.3, 0.35],
      ],
      q = (a, b, c, d, K) => {
        const e = [0, 1, 2].map((i) => b[i] - a[i]),
          f = [0, 1, 2].map((i) => c[i] - a[i]),
          m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
          l = hypot(...m) || 1;
        for (const v of [a, b, c, a, c, d]) {
          p.push(...v);
          n.push(...m.map((x) => x / l));
          k.push(K);
          w.push(0, 0, 0, 0);
        }
      };
    for (let i = 0; i < 7; i++) {
      const [z, y] = P[i],
        [Z, Y] = P[i + 1],
        a = y > 1.2 ? 0.68 : 0.88,
        b = Y > 1.2 ? 0.68 : 0.88;
      q([a, y, z], [-a, y, z], [-b, Y, Z], [b, Y, Z], i === 2 || i === 4 ? 1 : 0);
    }
    for (const s of [-1, 1]) {
      const f = (a, b, c, d, K) => (s > 0 ? q(a, b, c, d, K) : q(d, c, b, a, K));
      f([s * 0.9, 0.35, 2.3], [s * 0.9, 0.35, -2.3], [s * 0.88, 0.98, -2.3], [s * 0.88, 0.9, 2.25], 0);
      f([s * 0.88, 1, 1.2], [s * 0.88, 1, -1.75], [s * 0.68, 1.5, -1], [s * 0.68, 1.5, 0.45], 1);
      for (const z of [-1.4, 1.4])
        f([s * 0.91, 0.02, z + 0.33], [s * 0.91, 0.02, z - 0.33], [s * 0.91, 0.66, z - 0.28], [s * 0.91, 0.66, z + 0.28], 2);
      const g = (z, K, d) => {
        const a = [
          [s * 0.8, 0.62, z],
          [s * 0.45, 0.62, z],
          [s * 0.45, 0.76, z],
          [s * 0.8, 0.76, z],
        ];
        s > 0 === d ? q(...a.reverse(), K) : q(...a, K);
      };
      g(2.32, 4, false);
      g(-2.32, 5, true);
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    G.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1));
    G.setAttribute('aW', new THREE.Float32BufferAttribute(w, 4));
    this.geo = G;
  }
}
export { clamp, wrap, laneAt };

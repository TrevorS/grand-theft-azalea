import { addDoor } from './inside.js';
// Turns each joined building record into real geometry.
// Frame for one wall: a = metres left to right as seen from the street, h = metres above ground, d = metres out from the wall.
export const HI = {}; // detailed versions, filled in by facade.js, used when M.hi is set
export const MAT = {
  plain: 0,
  brick: 1,
  stucco: 2,
  wood: 3,
  glass: 4,
  stone: 5,
  iron: 6,
  air: 7,
  slate: 8,
  tile: 9,
  paint: 10,
  copper: 11,
  win: 12,
  shutter: 13,
  rail: 14,
  sign: 15,
  awn: 16,
};
const { plain, glass, stone, iron, air, slate, tile, paint, copper, win, shutter, rail, sign, awn } = MAT;
const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
};
const C = {};
const col = (h) => C[h] || (C[h] = hex(h));
const IRON = '#1d2422',
  TRIM = '#efe9dc',
  BROWN = '#8d7766',
  SASH = '#e9e4d8';
let seed = 1;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const GR = new Uint8Array(1025);
for (let i = 0; i < 1025; i++) GR[i] = Math.sqrt(i / 1024) * 255 + 0.5;
const clamp16 = (v) => (v > 32000 ? 32000 : v < -32000 ? -32000 : v);
// corners go straight into the form the graphics card reads, 28 bytes each
export class Mesh {
  constructor(n = 3072) {
    this.len = 0;
    this.id = 0;
    this.base = 0;
    this.size(n);
  }
  size(n) {
    const o = this,
      g = (T, w, a) => {
        const b = new T(n * w);
        if (a) b.set(a.subarray(0, o.len * w));
        return b;
      };
    o.p = g(Float32Array, 3, o.p);
    o.n = g(Int8Array, 4, o.n);
    o.c = g(Uint8Array, 4, o.c);
    o.u = g(Int16Array, 2, o.u);
    o.i = g(Int16Array, 2, o.i);
    o.cap = n;
  }
  v(p, n, c, u, m) {
    const k = this.len;
    if (k >= this.cap) this.size(Math.ceil(this.cap * 1.6));
    this.len = k + 1;
    const a = k * 3,
      b = k * 4,
      d = k * 2;
    this.p[a] = p[0];
    this.p[a + 1] = p[1];
    this.p[a + 2] = p[2];
    this.n[b] = n[0] * 127;
    this.n[b + 1] = n[1] * 127;
    this.n[b + 2] = n[2] * 127;
    for (let j = 0; j < 3; j++) this.c[b + j] = GR[(Math.min(1, Math.max(0, c[j])) * 1024) | 0];
    this.c[b + 3] = m;
    this.u[d] = clamp16(u[0] * 100);
    this.u[d + 1] = clamp16(u[1] * 100);
    this.i[d] = this.id;
    this.i[d + 1] = this.base * 100;
  }
  poly(pts, uvs, m, c) {
    // flat convex polygon, counter-clockwise from outside
    const [a, b, d] = pts,
      e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map((x) => x / l);
    for (let i = 1; i < pts.length - 1; i++) for (const k of [0, i, i + 1]) this.v(pts[k], n, c, uvs ? uvs[k] : [0, 0], m);
  }
}
export function frame(x, y, z, dir) {
  const n = { N: [0, 0, -1], S: [0, 0, 1], E: [1, 0, 0], W: [-1, 0, 0] }[dir],
    a = [n[2], 0, -n[0]];
  return { o: [x, y, z], a, n };
}
const P = (F, a, h, d) => [F.o[0] + F.a[0] * a + F.n[0] * d, F.o[1] + h, F.o[2] + F.a[2] * a + F.n[2] * d];

export function box(M, F, a0, a1, h0, h1, d0, d1, m, c, back = false) {
  c = typeof c === 'string' ? col(c) : c;
  const q = (x, u) =>
    M.poly(
      x.map((t) => P(F, ...t)),
      u,
      m,
      c,
    );
  q(
    [
      [a0, h0, d1],
      [a1, h0, d1],
      [a1, h1, d1],
      [a0, h1, d1],
    ],
    [
      [a0, h0],
      [a1, h0],
      [a1, h1],
      [a0, h1],
    ],
  );
  q(
    [
      [a1, h0, d1],
      [a1, h0, d0],
      [a1, h1, d0],
      [a1, h1, d1],
    ],
    [
      [d1, h0],
      [d0, h0],
      [d0, h1],
      [d1, h1],
    ],
  );
  q(
    [
      [a0, h0, d0],
      [a0, h0, d1],
      [a0, h1, d1],
      [a0, h1, d0],
    ],
    [
      [d0, h0],
      [d1, h0],
      [d1, h1],
      [d0, h1],
    ],
  );
  q(
    [
      [a0, h1, d1],
      [a1, h1, d1],
      [a1, h1, d0],
      [a0, h1, d0],
    ],
    [
      [a0, d1],
      [a1, d1],
      [a1, d0],
      [a0, d0],
    ],
  );
  if (h0 > 0.05)
    q(
      [
        [a0, h0, d0],
        [a1, h0, d0],
        [a1, h0, d1],
        [a0, h0, d1],
      ],
      [
        [a0, d0],
        [a1, d0],
        [a1, d1],
        [a0, d1],
      ],
    );
  if (back)
    q(
      [
        [a1, h0, d0],
        [a0, h0, d0],
        [a0, h1, d0],
        [a1, h1, d0],
      ],
      [
        [a1, h0],
        [a0, h0],
        [a0, h1],
        [a1, h1],
      ],
    );
}
// square bar between two frame points
export function bar(M, F, p, q, w, m, c) {
  c = typeof c === 'string' ? col(c) : c;
  const A = P(F, ...p),
    B = P(F, ...q),
    d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
    L = Math.hypot(...d) || 1;
  const t = d.map((x) => x / L);
  let s = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let r = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
  const l = Math.hypot(...r);
  r = r.map((x) => ((x / l) * w) / 2);
  const k = [r[1] * t[2] - r[2] * t[1], r[2] * t[0] - r[0] * t[2], r[0] * t[1] - r[1] * t[0]];
  const cs = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ].map(([x, y]) => [0, 1, 2].map((i) => r[i] * x + k[i] * y)),
    at = (O, e) => [O[0] + e[0], O[1] + e[1], O[2] + e[2]];
  for (let i = 0; i < 4; i++) {
    const e = cs[i],
      f = cs[(i + 1) % 4];
    M.poly([at(A, e), at(A, f), at(B, f), at(B, e)], null, m, c);
  }
}
export function column(M, x, y, z, r, h, c = TRIM, m = stone, n = 10) {
  if (M.hi) return HI.column(M, x, y, z, r, h, c, m, n);
  c = col(c);
  if (M.lite) n = Math.min(n, 7);
  const R = (r2, y0, r3, y1) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        b = ((i + 1) / n) * 6.2832;
      const p = (t, q, w) => [x + Math.cos(t) * q, y + w, z + Math.sin(t) * q];
      M.poly([p(b, r2, y0), p(a, r2, y0), p(a, r3, y1), p(b, r3, y1)], null, m, c);
    }
  };
  if (M.lite) {
    R(r, 0, r * 0.86, h * 0.96);
    R(r * 1.35, h * 0.96, r * 1.35, h);
    return;
  }
  R(r * 1.35, 0, r * 1.35, h * 0.03);
  R(r * 1.35, h * 0.03, r, h * 0.05);
  R(r, h * 0.05, r * 0.85, h * 0.94);
  R(r * 0.85, h * 0.94, r * 1.35, h * 0.97);
  R(r * 1.4, h * 0.97, r * 1.4, h);
}
export const headRise = (t, w) => (t === 'round' || t === 'hood' ? w / 2 : t === 'goth' ? w * 0.62 : t === 'seg' ? w * 0.16 : 0);
export const headY = (t, w, x) => {
  // x in -1..1 across the opening, returns 0..rise
  if (t === 'round' || t === 'hood') return (Math.sqrt(Math.max(0, 1 - x * x)) * w) / 2;
  if (t === 'seg') return (1 - x * x) * w * 0.16;
  if (t === 'goth') {
    const q = Math.abs(x);
    return w * 0.62 * Math.pow(1 - q, 0.62) * (1 - 0.12 * q);
  }
  return 0;
};

// wall with rectangular openings, then arch shoulders filled back in
export function wall(M, F, a0, a1, h0, h1, holes, m, c, d = 0) {
  c = typeof c === 'string' ? col(c) : c;
  const A = [...new Set([a0, a1, ...holes.flatMap((o) => [o.a0, o.a1])])].filter((x) => x >= a0 && x <= a1).sort((x, y) => x - y);
  for (let i = 0; i < A.length - 1; i++) {
    const x0 = A[i],
      x1 = A[i + 1],
      xm = (x0 + x1) / 2;
    if (x1 - x0 < 1e-4) continue;
    let y = h0;
    const os = holes.filter((o) => o.a0 < xm && o.a1 > xm).sort((p, q) => p.h0 - q.h0),
      put = (b, t) => {
        if (t - b > 1e-3)
          M.poly(
            [P(F, x0, b, d), P(F, x1, b, d), P(F, x1, t, d), P(F, x0, t, d)],
            [
              [x0, b],
              [x1, b],
              [x1, t],
              [x0, t],
            ],
            m,
            c,
          );
      };
    for (const o of os) {
      put(y, o.h0);
      y = o.h1;
    }
    put(y, h1);
  }
  for (const o of holes)
    if (o.t && headRise(o.t, 1)) {
      const w = o.a1 - o.a0,
        r = headRise(o.t, w),
        sp = o.h1 - r,
        n = o.t === 'seg' ? (M.lite ? 4 : 6) : M.lite ? 8 : 12,
        cx = (o.a0 + o.a1) / 2;
      for (let i = 0; i < n; i++) {
        const x = -1 + (2 * i) / n,
          y = -1 + (2 * (i + 1)) / n,
          p = cx + (x * w) / 2,
          q = cx + (y * w) / 2,
          yp = sp + headY(o.t, w, x),
          yq = sp + headY(o.t, w, y);
        M.poly(
          [P(F, p, yp, d), P(F, q, yq, d), P(F, q, o.h1, d), P(F, p, o.h1, d)],
          [
            [p, yp],
            [q, yq],
            [q, o.h1],
            [p, o.h1],
          ],
          m,
          c,
        );
      }
    }
}
// sash style follows the build date: small panes early, big panes late
function sash(M, F, o, yr, lite) {
  if (M.hi && !o.gothic) return HI.sash(M, F, o, yr, lite, o.door ? 0.97 : rnd());
  if (M.lite && !o.gothic) {
    const { a0, a1, h0, h1 } = o,
      D = -0.13,
      rc = o.rc || col('#cfc6b4'),
      q = (x, m, u, c) =>
        M.poly(
          x.map((t) => P(F, ...t)),
          u,
          m,
          c,
        ),
      z = [0, 0],
      big = yr >= 1905 || lite;
    q(
      [
        [a0, h0, 0],
        [a0, h0, D],
        [a0, h1, D],
        [a0, h1, 0],
      ],
      plain,
      null,
      rc,
    );
    q(
      [
        [a1, h0, D],
        [a1, h0, 0],
        [a1, h1, 0],
        [a1, h1, D],
      ],
      plain,
      null,
      rc,
    );
    q(
      [
        [a0, h1, D],
        [a1, h1, D],
        [a1, h1, 0],
        [a0, h1, 0],
      ],
      plain,
      null,
      rc,
    );
    q(
      [
        [a0, h0, D],
        [a1, h0, D],
        [a1, h1, D],
        [a0, h1, D],
      ],
      win,
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      [o.door ? 0.97 : rnd(), (o.shop ? 1 : big ? (yr >= 1905 ? 1 : 2) : yr < 1862 ? 3 : 2) / 8, (h1 - h0) / 8],
    );
    return;
  }
  const { a0, a1, h0, h1 } = o,
    w = a1 - a0,
    D = -0.17,
    c = o.sash || SASH,
    r1 = [rnd(), o.door ? 0.2 : rnd()],
    g = col('#26333a');
  const R = (q, u) =>
    M.poly(
      q.map((t) => P(F, ...t)),
      u,
      o.rm ?? plain,
      o.rc || col('#cfc6b4'),
    );
  R(
    [
      [a0, h0, 0],
      [a0, h0, D],
      [a0, h1, D],
      [a0, h1, 0],
    ],
    [
      [0, 0],
      [0.2, 0],
      [0.2, 1],
      [0, 1],
    ],
  );
  R(
    [
      [a1, h0, D],
      [a1, h0, 0],
      [a1, h1, 0],
      [a1, h1, D],
    ],
    [
      [0, 0],
      [0.2, 0],
      [0.2, 1],
      [0, 1],
    ],
  );
  R(
    [
      [a0, h1, D],
      [a1, h1, D],
      [a1, h1, 0],
      [a0, h1, 0],
    ],
    [
      [0, 0],
      [1, 0],
      [1, 0.2],
      [0, 0.2],
    ],
  );
  R(
    [
      [a0, h0, 0],
      [a1, h0, 0],
      [a1, h0, D],
      [a0, h0, D],
    ],
    [
      [0, 0],
      [1, 0],
      [1, 0.2],
      [0, 0.2],
    ],
  );
  M.poly([P(F, a0, h0, D), P(F, a1, h0, D), P(F, a1, h1, D), P(F, a0, h1, D)], [r1, r1, r1, r1], glass, g);
  const f = 0.055,
    mid = (h0 + h1) / 2,
    b = (x0, x1, y0, y1, d) => box(M, F, x0, x1, y0, y1, D, D + d, paint, c);
  b(a0, a0 + f, h0, h1, 0.05);
  b(a1 - f, a1, h0, h1, 0.05);
  b(a0 + f, a1 - f, h0, h0 + f, 0.05);
  b(a0 + f, a1 - f, h1 - f, h1, 0.05);
  b(a0 + f, a1 - f, mid - 0.025, mid + 0.025, 0.06);
  if (lite) {
    if (yr < 1905) b((a0 + a1) / 2 - 0.013, (a0 + a1) / 2 + 0.013, h0 + f, h1 - f, 0.035);
    return;
  }
  const vs = yr < 1862 ? 3 : yr < 1905 ? 2 : 1,
    hs = yr < 1862 ? 2 : 1,
    t = 0.012;
  for (let i = 1; i < vs; i++) {
    const x = a0 + (w * i) / vs;
    b(x - t, x + t, h0 + f, h1 - f, 0.035);
  }
  if (hs > 1)
    for (const [y0, y1] of [
      [h0, mid],
      [mid, h1],
    ])
      b(a0 + f, a1 - f, (y0 + y1) / 2 - t, (y0 + y1) / 2 + t, 0.035);
}
function dress(M, F, o, k) {
  // lintel, sill, hoods, shutters
  if (M.hi) return HI.dress(M, F, o, k);
  const { a0, a1, h0, h1 } = o,
    w = a1 - a0,
    c = k.trim || TRIM,
    cx = (a0 + a1) / 2,
    B = (x0, x1, y0, y1, d, m = stone, q = c) => box(M, F, x0, x1, y0, y1, 0, d, m, q);
  B(a0 - 0.1, a1 + 0.1, h0 - 0.13, h0, 0.1);
  if (k.hd === 'flat') B(a0 - 0.12, a1 + 0.12, h1, h1 + 0.22, 0.045);
  else if (k.hd === 'ped') {
    B(a0 - 0.16, a1 + 0.16, h1, h1 + 0.16, 0.08);
    B(a0 - 0.24, a1 + 0.24, h1 + 0.16, h1 + 0.25, 0.2);
    const q = col(c),
      T = [
        [a0 - 0.22, h1 + 0.25],
        [a1 + 0.22, h1 + 0.25],
        [cx, h1 + 0.5],
      ];
    M.poly(
      T.map((t) => P(F, t[0], t[1], 0.15)),
      null,
      stone,
      q,
    );
    M.poly(
      [P(F, a0 - 0.22, h1 + 0.25, 0.15), P(F, cx, h1 + 0.5, 0.15), P(F, cx, h1 + 0.5, 0), P(F, a0 - 0.22, h1 + 0.25, 0)],
      null,
      stone,
      q,
    );
    M.poly(
      [P(F, cx, h1 + 0.5, 0.15), P(F, a1 + 0.22, h1 + 0.25, 0.15), P(F, a1 + 0.22, h1 + 0.25, 0), P(F, cx, h1 + 0.5, 0)],
      null,
      stone,
      q,
    );
    for (const x of [a0 - 0.12, a1 + 0.02]) B(x, x + 0.1, h1 - 0.2, h1 + 0.16, 0.13);
  } else {
    const r = headRise(k.hd, w),
      sp = h1 - r,
      n = M.lite ? 6 : k.hd === 'seg' ? 6 : 12,
      e = k.hd === 'hood' ? 0.24 : 0.13,
      d = k.hd === 'hood' ? 0.24 : 0.06;
    let pr = null;
    for (let i = 0; i <= n; i++) {
      const x = -1 + (2 * i) / n,
        q = [cx + ((x * w) / 2) * (1 + (k.hd === 'seg' ? 0.08 : 0.06)), sp + headY(k.hd, w, x)];
      if (pr) {
        const z = col(c),
          u0 = [pr[0], pr[1]],
          u1 = [q[0], q[1]],
          nx = (t) => {
            const l = Math.hypot(t[0] - cx, t[1] - sp + 0.4) || 1;
            return [t[0] + ((t[0] - cx) / l) * e, t[1] + ((t[1] - sp + 0.4) / l) * e];
          },
          v0 = nx(u0),
          v1 = nx(u1);
        M.poly([P(F, ...u0, d), P(F, ...u1, d), P(F, ...v1, d), P(F, ...v0, d)], null, stone, z);
        M.poly([P(F, ...v0, d), P(F, ...v1, d), P(F, ...v1, 0), P(F, ...v0, 0)], null, stone, z);
        if (!M.lite) M.poly([P(F, ...u1, d), P(F, ...u0, d), P(F, ...u0, 0), P(F, ...u1, 0)], null, stone, z);
      }
      pr = q;
    }
    if (k.hd === 'hood') for (const x of [a0 - 0.2, a1]) B(x, x + 0.2, sp - 0.45, sp + 0.05, 0.22);
  }
  if (k.shut)
    for (const x of [a0 - w * 0.52 - 0.03, a1 + 0.03]) {
      if (M.lite) {
        const h = P(F, x, h0, 0.05),
          c = col(k.shutc || '#22332e');
        M.poly(
          [
            [x, h0],
            [x + w * 0.52, h0],
            [x + w * 0.52, h1],
            [x, h1],
          ].map((t) => P(F, t[0], t[1], 0.05)),
          [
            [0, h0],
            [1, h0],
            [1, h1],
            [0, h1],
          ],
          shutter,
          c,
        );
        continue;
      }
      box(M, F, x, x + w * 0.52, h0, h1, 0, 0.05, paint, k.shutc || '#22332e');
      for (let y = h0 + 0.12; y < h1 - 0.1; y += 0.16)
        box(M, F, x + 0.05, x + w * 0.52 - 0.05, y, y + 0.05, 0.05, 0.065, paint, k.shutc || '#2b4039');
    }
}
export function railing(M, F, pts, hgt = 0.95, c = IRON, step = 0.15) {
  // follows a polyline in the frame
  if (M.hi) return HI.railing(M, F, pts, hgt, c, step);
  if (M.lite) {
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i],
        q = pts[i + 1],
        L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      if (L < 0.05) continue;
      M.poly(
        [P(F, p[0], p[1], p[2]), P(F, q[0], q[1], q[2]), P(F, q[0], q[1] + hgt, q[2]), P(F, p[0], p[1] + hgt, p[2])],
        [
          [0, 0],
          [L, 0],
          [L, 1],
          [0, 1],
        ],
        rail,
        col(c),
      );
      bar(M, F, [p[0], p[1] + hgt, p[2]], [q[0], q[1] + hgt, q[2]], 0.06, iron, c);
    }
    return;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i],
      q = pts[i + 1],
      L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    if (L < 0.05) continue;
    const up = (t, k) => [t[0], t[1] + k, t[2]];
    bar(M, F, up(p, hgt), up(q, hgt), 0.05, iron, c);
    bar(M, F, up(p, 0.1), up(q, 0.1), 0.03, iron, c);
    bar(M, F, up(p, hgt * 0.78), up(q, hgt * 0.78), 0.02, iron, c);
    const n = Math.max(1, Math.round(L / step));
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        x = [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * t);
      bar(M, F, up(x, 0.02), up(x, hgt), j % 8 === 0 || j === n ? 0.05 : 0.018, iron, c);
    }
  }
}
function stairs(M, F, a, w, top, d0, axis, c) {
  // solid flight; axis 'out' or -1/+1 along the wall
  if (M.hi) return HI.stairs(M, F, a, w, top, d0, axis, c);
  const n = Math.max(2, Math.ceil(top / 0.185)),
    r = top / n,
    t = 0.27;
  for (let i = 0; i < n - 1; i++) {
    const h = top - r * (i + 1);
    if (axis === 'out') box(M, F, a - w / 2, a + w / 2, 0, h, d0 + i * t, d0 + (i + 1) * t + 0.02, stone, c);
    else {
      const s = axis,
        x0 = a + s * i * t,
        x1 = a + s * ((i + 1) * t + 0.02);
      box(M, F, Math.min(x0, x1), Math.max(x0, x1), 0, h, 0.15, d0, stone, c, true);
    }
  }
  return (n - 1) * t;
}
function solid(M, F, a0, a1, d0, d1, up) {
  if (!M.col) return;
  const A = P(F, a0, 0, d0),
    B = P(F, a1, 0, d1);
  M.col.push([
    Math.min(A[0], B[0]),
    Math.min(A[2], B[2]),
    Math.max(A[0], B[0]),
    Math.max(A[2], B[2]),
    ...(up
      ? [
          M.id,
          A[1] + Math.max(up[2], up[3]) + 0.9,
          (() => {
            const p = P(F, up[0][0], 0, up[0][1]),
              q = P(F, up[1][0], 0, up[1][1]);
            return [p[0], p[2], q[0], q[2], p[1] + up[2], p[1] + up[3]];
          })(),
        ]
      : []),
  ]);
}
function vporch(M, F, L, b, bh, fh, dr) {
  // painted wood porch of the Victorian blocks
  const D = 2.1,
    T = '#f1ece0',
    full = L < 9 || b.vp === 2,
    x0 = 0.05,
    x1 = full ? L - 0.05 : Math.max(dr ? dr.a1 + 0.5 : 3.4, 3.4),
    a0 = full ? x0 : dr && dr.a0 > L / 2 ? L - 3.6 : x0,
    a1 = full ? x1 : dr && dr.a0 > L / 2 ? L - 0.05 : Math.min(L, x1),
    W = a1 - a0,
    dx = dr ? (dr.a0 + dr.a1) / 2 : a0 + W / 2,
    n = Math.max(1, Math.round(W / 2.3));
  if (M.hi) {
    HI.vporch(M, F, L, b, bh, fh, dr, { a0, a1, dx, n });
    stairs(M, F, dx, 1.4, bh, D, 'out', '#a79a88');
    return;
  }
  for (let f = 0; f < b.vp; f++) {
    const s = bh + f * fh,
      t = s + fh * 0.86;
    box(M, F, a0, a1, s - 0.16, s, 0, D, paint, f ? T : '#8d9189');
    if (!f) {
      box(M, F, a0, a1, 0, s - 0.16, D - 0.12, D - 0.04, paint, '#6b6e66');
    }
    for (let i = 0; i <= n; i++) {
      const x = a0 + 0.1 + ((W - 0.2) * i) / n;
      box(M, F, x - 0.065, x + 0.065, s, t, D - 0.16, D - 0.03, paint, T);
      for (const e of [-1, 1])
        if ((e < 0 && i) || (e > 0 && i < n))
          M.poly(
            [P(F, x + e * 0.06, t - 0.5, D - 0.1), P(F, x + e * 0.5, t, D - 0.1), P(F, x + e * 0.06, t, D - 0.1)],
            null,
            paint,
            col(T),
          );
    }
    box(M, F, a0, a1, t, t + 0.2, D - 0.18, D, paint, T);
    M.poly(
      [
        [a0, t - 0.26],
        [a1, t - 0.26],
        [a1, t],
        [a0, t],
      ].map((q) => P(F, q[0], q[1], D - 0.1)),
      [
        [0, 0],
        [W, 0],
        [W, 1],
        [0, 1],
      ],
      rail,
      col(T),
    );
    const g = f
      ? [[a0, a1]]
      : [
          [a0, dx - 0.75],
          [dx + 0.75, a1],
        ];
    for (const [p, q] of g)
      if (q - p > 0.4)
        railing(
          M,
          F,
          [
            [p, s, D - 0.09],
            [q, s, D - 0.09],
          ],
          0.85,
          T,
        );
    for (const x of [a0 + 0.06, a1 - 0.06])
      railing(
        M,
        F,
        [
          [x, s, 0.05],
          [x, s, D - 0.09],
        ],
        0.85,
        T,
      );
  }
  const t = bh + (b.vp - 1) * fh + fh * 0.86 + 0.2;
  M.poly(
    [P(F, a0 - 0.15, t, D + 0.25), P(F, a1 + 0.15, t, D + 0.25), P(F, a1 + 0.15, t + 0.7, 0), P(F, a0 - 0.15, t + 0.7, 0)],
    [
      [0, 0],
      [W, 0],
      [W, 2],
      [0, 2],
    ],
    slate,
    col('#5d6568'),
  );
  box(M, F, a0 - 0.15, a1 + 0.15, t - 0.1, t, D, D + 0.25, paint, T);
  const q = stairs(M, F, dx, 1.4, bh, D, 'out', '#a79a88');
  solid(M, F, a0, a1, 0, D);
  solid(M, F, dx - 0.7, dx + 0.7, D, D + q);
}
// the shops, by trade
const TRADES = [
  [/coffee/, 'Slow Tide Coffee', 'Third Cup'],
  [/cafe|breakfast/, 'Marsh Hen Café', 'The Front Stoop', 'Biscuit Weather'],
  [/pizza/, 'Big Slice on Bull', 'Crust & Cobble'],
  [/seafood/, 'Two Shrimp Oyster Bar', 'Head-On Seafood'],
  [/\bbar\b|pub/, 'The Gaslight', 'Last Ferry Tavern', 'Low Tide Lounge', 'The Dropped Anchor', 'Go-Cup Corner'],
  [
    /restaurant|food/,
    'Red Rice Kitchen',
    'Lowcountry Plate',
    'Catfish Johnny’s',
    'Two Shrimp Oyster Bar',
    'The Back Porch',
    'Tomato Pie',
  ],
  [/galler/, 'Haint Blue Gallery', 'Wet Paint', 'Studio on the Lane', 'Little Frame Shop'],
  [/craft|hobby/, 'Thimble & Thread', 'Clay Date'],
  [/baker/, 'Back Burner Bakery', 'Sunday Layer Cake'],
  [/antique/, 'Spanish Moth Antiques', 'Dead Aunt’s Attic', 'Good Bones Antiques'],
  [/book/, 'Bull Street Books', 'Second Printing'],
  [/salon|beauty|barber/, 'Clean Neck Barber', 'Big Humidity Hair', 'Frizz Happens'],
  [/flower|flor|gift/, 'Stem & Thorn', 'Azalea Annie’s', 'Pralines & Such', 'Moss Boss Gifts'],
  [/grocer|market|conven/, 'Troup Square Market', 'Ice Beer Peaches'],
  [/fashion|cloth|boutique|apparel/, 'Hem & Haw Tailor', 'Seersucker & Sons', 'Linen Weather', 'Sunday Hats', 'Porch Shoes'],
  [/hardware|garden|paint/, 'Nail & Level Hardware', 'Porch Paint Supply'],
  [/./, 'Gnat Line Records', 'Flat Town Cycles', 'Trolley Stop Gifts', 'Side B Records'],
];
export const SIGNS = [...new Set(TRADES.flatMap((t) => t.slice(1)))];
const turn = TRADES.map(() => 0);
// shops in the same trade take the names in turn, so the same one never comes up twice on a block
const sigOf = (s) => {
  s = s.replace(/_/g, ' ') || 'shop';
  const k = TRADES.findIndex((t) => t[0].test(s)),
    t = TRADES[k];
  return SIGNS.indexOf(t[1 + (turn[k]++ % (t.length - 1))]);
};
function shopfront(M, F, L, b, t) {
  const i = sigOf(b.sign || ''),
    w = Math.min(L * 0.72, 5.2),
    a = L / 2 - w / 2,
    c = col(['#1d3a36', '#5b1f22', '#1e2f4a', '#2b2622', '#4b5a2e'][(rnd() * 5) | 0]),
    A = col(['#1f5a4c', '#8d2430', '#22466e', '#c98a2b', '#3a3f3c'][(rnd() * 5) | 0]);
  // the name goes on the band over the awning, in front of it, where you can read it from across the street
  const sw = Math.min(L * 0.9, 4.6),
    s0 = L / 2 - sw / 2,
    s1 = t - 0.06;
  box(M, F, s0 - 0.07, s0 + sw + 0.07, s1 - 0.05, s1 + 0.6, 0.1, 0.16, paint, '#efe9dc');
  M.poly(
    [
      [s0, s1],
      [s0 + sw, s1],
      [s0 + sw, s1 + 0.55],
      [s0, s1 + 0.55],
    ].map((q) => P(F, q[0], q[1], 0.17)),
    [
      [0, i],
      [1, i],
      [1, i + 1],
      [0, i + 1],
    ],
    sign,
    c,
  );
  const D = 1.35,
    y0 = t - 0.62,
    y1 = t + 0.02;
  M.poly(
    [P(F, 0.15, y0, D), P(F, L - 0.15, y0, D), P(F, L - 0.15, y1, 0.05), P(F, 0.15, y1, 0.05)],
    [
      [0, 0],
      [L, 0],
      [L, 1],
      [0, 1],
    ],
    awn,
    A,
  );
  M.poly(
    [P(F, 0.15, y0 - 0.22, D), P(F, L - 0.15, y0 - 0.22, D), P(F, L - 0.15, y0, D), P(F, 0.15, y0, D)],
    [
      [0, 0],
      [L, 0],
      [L, 1],
      [0, 1],
    ],
    awn,
    A,
  );
  if (M.hi) HI.shop(M, F, L, a, w, t, i, c, A);
}
function cornice(M, F, a0, a1, h, kind, c, wc, wm) {
  if (M.hi) return HI.cornice(M, F, a0, a1, h, kind, c, wc, wm);
  const w = a1 - a0;
  if (kind === 'dentil') {
    box(M, F, a0, a1, h - 0.1, h, -0.05, 0.1, stone, c);
    box(M, F, a0, a1, h - 0.62, h - 0.5, 0, 0.14, wm, wc);
    for (let x = a0 + 0.06, t = M.lite ? 0.5 : 0.24; x < a1 - 0.1; x += t)
      box(M, F, x, x + t / 2, h - 0.76, h - 0.62, 0, 0.1, wm, wc);
    box(M, F, a0, a1, h - 0.98, h - 0.92, 0, 0.06, wm, wc);
  } else if (kind === 'bracket') {
    box(M, F, a0 - 0.02, a1 + 0.02, h - 0.16, h + 0.04, -0.05, 0.68, paint, c);
    box(M, F, a0, a1, h - 0.26, h - 0.16, 0, 0.56, paint, c);
    box(M, F, a0, a1, h - 0.85, h - 0.26, 0, 0.07, paint, c);
    const n = Math.max(2, Math.round(w / (M.lite ? 1.3 : 0.85)));
    for (let i = 0; i <= n; i++) {
      const x = a0 + 0.02 + ((w - 0.18) * i) / n;
      box(M, F, x, x + 0.14, h - 0.78, h - 0.26, 0, 0.28, paint, c);
      if (!M.lite) box(M, F, x + 0.02, x + 0.12, h - 0.46, h - 0.26, 0.28, 0.5, paint, c);
    }
  } else if (kind === 'plain') {
    box(M, F, a0, a1, h - 0.2, h, 0, 0.24, paint, c);
    box(M, F, a0, a1, h - 0.34, h - 0.2, 0, 0.1, paint, c);
  } else if (kind === 'parapet') {
    box(M, F, a0, a1, h - 0.12, h, -0.05, 0.1, stone, c);
    box(M, F, a0, a1, h - 0.8, h - 0.7, 0, 0.08, stone, c);
  } else box(M, F, a0, a1, h - 0.08, h, -0.05, 0.06, plain, c);
}
const SIDE = { N: ['E', 'S', 'W'], S: ['W', 'N', 'E'], E: ['S', 'W', 'N'], W: ['N', 'E', 'S'] };
// corner of rect r (u0,v0,u1,v1) that is the left end of the wall facing dir
function wallFrame(r, y, dir) {
  const [u0, v0, u1, v1] = r,
    c = { N: [u1, v1], S: [u0, v0], E: [u1, v0], W: [u0, v1] }[dir];
  return [frame(c[0], y, -c[1], dir), dir === 'N' || dir === 'S' ? u1 - u0 : v1 - v0];
}
function flatRoof(M, r, y, h, c, drop = 0.5, ring = true) {
  const [u0, v0, u1, v1] = r,
    z = y + h - drop,
    q = [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ];
  M.poly(
    q.map(([a, b]) => [a, z, -b]),
    q,
    air,
    col('#ffffff'),
  );
  if (ring)
    for (const d of 'NSEW') {
      const [F, L] = wallFrame(r, y, d);
      M.poly(
        [P(F, L, h - drop, -0.24), P(F, 0, h - drop, -0.24), P(F, 0, h, -0.24), P(F, L, h, -0.24)],
        [
          [0, 0],
          [L, 0],
          [L, 0.5],
          [0, 0.5],
        ],
        plain,
        col(c),
      );
      M.poly([P(F, 0, h, 0), P(F, L, h, 0), P(F, L, h, -0.24), P(F, 0, h, -0.24)], null, stone, col(c));
    }
}
function gable(M, r, y, h, rise, alongU, m, c, over = 0.3) {
  // ridge along u or v
  const [u0, v0, u1, v1] = r,
    H = y + h,
    R = H + rise,
    o = over,
    e = (-o * rise) / ((alongU ? v1 - v0 : u1 - u0) / 2),
    k = col(c),
    uv = [
      [0, 0],
      [9, 0],
      [9, 6],
      [0, 6],
    ];
  if (alongU) {
    const vm = (v0 + v1) / 2;
    const L = u1 - u0,
      S = Math.hypot(rise, (v1 - v0) / 2),
      t = [
        [0, 0],
        [L, 0],
        [L, S],
        [0, S],
      ];
    M.poly(
      [
        [u0 - 0.1, H + e, -(v0 - o)],
        [u1 + 0.1, H + e, -(v0 - o)],
        [u1 + 0.1, R, -vm],
        [u0 - 0.1, R, -vm],
      ],
      t,
      m,
      k,
    );
    M.poly(
      [
        [u1 + 0.1, H + e, -(v1 + o)],
        [u0 - 0.1, H + e, -(v1 + o)],
        [u0 - 0.1, R, -vm],
        [u1 + 0.1, R, -vm],
      ],
      t,
      m,
      k,
    );
    return;
  }
  const um = (u0 + u1) / 2,
    L = v1 - v0,
    S = Math.hypot(rise, (u1 - u0) / 2),
    t = [
      [0, 0],
      [L, 0],
      [L, S],
      [0, S],
    ];
  M.poly(
    [
      [u1 + o, H + e, -(v0 - 0.1)],
      [u1 + o, H + e, -(v1 + 0.1)],
      [um, R, -(v1 + 0.1)],
      [um, R, -(v0 - 0.1)],
    ],
    t,
    m,
    k,
  );
  M.poly(
    [
      [u0 - o, H + e, -(v1 + 0.1)],
      [u0 - o, H + e, -(v0 - 0.1)],
      [um, R, -(v0 - 0.1)],
      [um, R, -(v1 + 0.1)],
    ],
    t,
    m,
    k,
  );
}
function hip(M, r, y, h, rise, c, m = air, over = 0.62) {
  const [u0, v0, u1, v1] = [r[0] - over, r[1] - over, r[2] + over, r[3] + over],
    H = y + h + 0.04,
    R = H + rise,
    w = u1 - u0,
    d = v1 - v0,
    s = Math.min(w, d) / 2,
    a = w > d ? [u0 + s, (v0 + v1) / 2] : [(u0 + u1) / 2, v0 + s],
    b = w > d ? [u1 - s, (v0 + v1) / 2] : [(u0 + u1) / 2, v1 - s],
    k = col(c),
    V = (p, z) => [p[0], z, -p[1]],
    T = (...q) =>
      M.poly(
        q.map((t) => V(t[0], t[1])),
        q.map((t) => t[0]),
        m,
        k,
      );
  const A = [u0, v0],
    B = [u1, v0],
    CC = [u1, v1],
    D = [u0, v1];
  if (w > d) {
    T([A, H], [B, H], [b, R], [a, R]);
    T([CC, H], [D, H], [a, R], [b, R]);
    T([B, H], [CC, H], [b, R]);
    T([D, H], [A, H], [a, R]);
  } else {
    T([B, H], [CC, H], [b, R], [a, R]);
    T([D, H], [A, H], [a, R], [b, R]);
    T([A, H], [B, H], [a, R]);
    T([CC, H], [D, H], [b, R]);
  }
}
function halfHip(M, r, y, h, rise, side, c) {
  // half of a hip shared across a party wall
  const o = 0.62,
    [u0, , u1] = r,
    H = y + h + 0.04,
    R = H + rise,
    k = col(c),
    out = side === 'N' ? r[3] + o : r[1] - o,
    inn = side === 'N' ? r[1] : r[3],
    s = Math.abs(out - inn),
    a = u0 - o,
    b = u1 + o,
    V = (u, v, z) => [u, z, -v],
    T = (...q) =>
      M.poly(
        q.map((t) => V(...t)),
        q.map((t) => [t[0], t[1]]),
        air,
        k,
      );
  if (side === 'N') {
    T([b, out, H], [a, out, H], [a + s, inn, R], [b - s, inn, R]);
    T([a, out, H], [a, inn, H], [a + s, inn, R]);
    T([b, inn, H], [b, out, H], [b - s, inn, R]);
  } else {
    T([a, out, H], [b, out, H], [b - s, inn, R], [a + s, inn, R]);
    T([a, inn, H], [a, out, H], [a + s, inn, R]);
    T([b, out, H], [b, inn, H], [b - s, inn, R]);
  }
}
function mansard(M, r, y, h, rise, c) {
  const i = 0.95,
    k = col(c),
    [u0, v0, u1, v1] = r,
    H = y + h,
    R = H + rise,
    q = [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ],
    t = [
      [u0 + i, v0 + i],
      [u1 - i, v0 + i],
      [u1 - i, v1 - i],
      [u0 + i, v1 - i],
    ];
  for (let j = 0; j < 4; j++) {
    const A = q[j],
      B = q[(j + 1) % 4],
      D = t[j],
      E = t[(j + 1) % 4],
      L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    M.poly(
      [
        [A[0], H, -A[1]],
        [B[0], H, -B[1]],
        [E[0], R, -E[1]],
        [D[0], R, -D[1]],
      ],
      [
        [0, 0],
        [L, 0],
        [L - i, rise],
        [i, rise],
      ],
      slate,
      k,
    );
  }
  M.poly(
    t.map((p) => [p[0], R, -p[1]]),
    t,
    air,
    col('#ffffff'),
  );
}
function dormer(M, F, a, h, d, w, hh, deep, c, yr, ped) {
  const G = { o: P(F, a - w / 2, h, d), a: F.a, n: F.n },
    o = { a0: w * 0.2, a1: w * 0.8, h0: 0.18, h1: hh - 0.2 };
  wall(M, G, 0, w, 0, hh, [o], paint, c);
  sash(M, G, o, yr, true);
  M.poly([P(G, w, 0, 0), P(G, w, 0, -deep), P(G, w, hh, -deep), P(G, w, hh, 0)], null, paint, col(c));
  M.poly([P(G, 0, 0, -deep), P(G, 0, 0, 0), P(G, 0, hh, 0), P(G, 0, hh, -deep)], null, paint, col(c));
  const r = w * 0.34,
    k = col('#5c6466');
  M.poly([P(G, 0, hh, 0.02), P(G, w, hh, 0.02), P(G, w / 2, hh + r, 0.02)], null, paint, col(c));
  M.poly(
    [P(G, w / 2, hh + r, 0.12), P(G, w + 0.1, hh - 0.05, 0.12), P(G, w + 0.1, hh - 0.05, -deep), P(G, w / 2, hh + r, -deep)],
    [
      [0, 0],
      [1, 0],
      [1, 2],
      [0, 2],
    ],
    slate,
    k,
  );
  M.poly(
    [P(G, -0.1, hh - 0.05, 0.12), P(G, w / 2, hh + r, 0.12), P(G, w / 2, hh + r, -deep), P(G, -0.1, hh - 0.05, -deep)],
    [
      [0, 0],
      [1, 0],
      [1, 2],
      [0, 2],
    ],
    slate,
    k,
  );
}
const DOORS = ['#1f2f2b', '#5b1f1c', '#22262a', '#2c3f55', '#3b2a1e', '#223b2c'];

export function building(M, b, all, year) {
  if (b.special === 'temple' || b.id === 'w672' || b.id === 'w626') return;
  if (b.shop && b.ba) b.ba = b.ba.filter((q) => q[0] !== 1);
  const yr = year || 1900,
    m = MAT[b.m === 'stone' ? 'stucco' : b.m],
    y = b.z,
    r0 = b.r[0],
    H = r0[4];
  seed = 7 + [...b.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) & 0xffffff, 1);
  M.base = y;
  const hAt = (u, v) => {
    let q = 0;
    for (const o of all) for (const r of o.r) if (u > r[0] && u < r[2] && v > r[1] && v < r[3]) q = Math.max(q, r[4] + o.z - y);
    return q;
  };
  const low = b.st === 'low' || (b.st === 'wide' && b.special === 'temple'),
    bh = b.vp
      ? 0.8
      : b.special === 'temple'
        ? 0.9
        : b.base
          ? b.st === 'none'
            ? 2.3
            : low
              ? 1.25
              : b.st === 'wide'
                ? 1.9
                : 2.35
          : 0.3,
    par = b.co === 'dentil' || b.co === 'parapet' ? 1.05 : b.co === 'bracket' ? 0.95 : b.co === 'lane' ? 0.3 : 0.45,
    fh = (H - bh - par) / b.fl,
    trim = b.trim || (b.m === 'brick' && b.co !== 'bracket' ? BROWN : TRIM),
    wc = b.c,
    k = { hd: b.hd, trim, shut: b.shut };
  const [F, L] = wallFrame(r0, y, b.f),
    n = b.bays,
    ww = Math.min(1.12, (L / n) * 0.5) * (b.special === 'mercer' ? 1.5 : 1),
    bx = (i) => (L * (i + 0.5)) / n + (n > 1 ? ((i - (n - 1) / 2) * -0.04 * L) / n : 0),
    holes = [],
    doors = [];
  // ---- street front
  const isBay = (i, f) => (b.bay || []).some((q) => q[0] === i && f >= q[1] && f <= q[2]);
  for (let f = 1; f <= b.fl; f++)
    for (let i = 0; i < n; i++) {
      const s = bh + (f - 1) * fh,
        dr = f === 1 && (i === b.door || i === b.door2);
      if (isBay(i, f) && !dr) continue;
      const long = f === 1 && (b.ba || []).some((q) => q[0] === 1 && i >= q[1] && i <= q[2]);
      if (b.lane) {
        const g = f === 1 && i === n >> 1;
        holes.push({
          a0: bx(i) - (g ? 1.25 : ww / 2),
          a1: bx(i) + (g ? 1.25 : ww / 2),
          h0: s + (f === 1 ? (g ? -0.25 : 0.9) : 0.75),
          h1: s + (g ? 2.25 : Math.min(fh * 0.86, 2.2)),
          gar: g,
        });
        continue;
      }
      if (b.shop && f === 1) {
        holes.push({
          a0: bx(i) - (L / n) * 0.42,
          a1: bx(i) + (L / n) * 0.42,
          h0: i === b.door ? 0.12 : 0.75,
          h1: Math.min(3.2, fh * 0.9),
          shop: 1,
          door: i === b.door,
        });
        continue;
      }
      if (dr) {
        const o = {
          a0: bx(i) - 0.78,
          a1: bx(i) + 0.78,
          h0: s + 0.02,
          h1: s + Math.min(3.05, fh * 0.84),
          door: 1,
          t: b.hd === 'round' || b.hd === 'hood' ? 'round' : '',
        };
        holes.push(o);
        doors.push(o);
        continue;
      }
      const t = f === b.fl && b.fl > 2 ? 0.56 : f === 1 ? 0.68 : 0.6,
        h0 = long ? 0.06 : f === 1 ? fh * 0.17 : fh * 0.2;
      holes.push({
        a0: bx(i) - ww / 2,
        a1: bx(i) + ww / 2,
        h0: s + h0,
        h1: s + (long ? fh * 0.84 : h0 + fh * t),
        t: b.hd,
        win: 1,
      });
    }
  if (b.base && !low)
    for (let i = 0; i < n; i++) {
      if (i === b.door || i === b.door2) {
        if (b.st === 'none') {
          holes.push({ a0: bx(i) - 0.6, a1: bx(i) + 0.6, h0: 0.05, h1: 2.05, door: 1, bdoor: 1 });
        }
        continue;
      }
      holes.push({ a0: bx(i) - ww * 0.42, a1: bx(i) + ww * 0.42, h0: bh * 0.34, h1: bh * 0.8, base: 1 });
    }
  wall(M, F, 0, L, bh, H, holes, m, wc);
  if (b.base) {
    const s = b.m === 'brick' ? MAT.stucco : m,
      q = b.m === 'brick' ? '#c9beac' : wc;
    wall(
      M,
      F,
      0,
      L,
      0,
      bh,
      holes.filter((o) => o.h0 < bh),
      s,
      q,
      0.05,
    );
    M.poly([P(F, 0, bh, 0.05), P(F, L, bh, 0.05), P(F, L, bh, 0), P(F, 0, bh, 0)], null, stone, col(trim));
  } else wall(M, F, 0, L, 0, bh, holes, m, wc);
  if (M.col && !b.lane) {
    const o = holes.find((q) => q.door && q.shop) || (b.st !== 'none' || !b.base ? doors[0] : holes.find((q) => q.bdoor));
    if (o)
      addDoor({
        id: M.id,
        name: b.name,
        o: F.o,
        a: [F.a[0], F.a[2]],
        n: [F.n[0], F.n[2]],
        L,
        dep: b.f === 'N' || b.f === 'S' ? r0[3] - r0[1] : r0[2] - r0[0],
        door: [o.a0, o.a1, o.h0, o.h1],
        holes: o.bdoor
          ? holes.filter((q) => q.base).map((q) => [q.a0, q.a1, q.h0, q.h1])
          : holes.filter((q) => q.win || (q.shop && !q.door)).map((q) => [q.a0, q.a1, q.h0, q.h1, q.shop ? 1 : 0]),
        fh: o.bdoor ? bh : fh,
        fl: o.bdoor ? 1 : b.fl,
        H,
        kind:
          b.special === 'temple' || /church|temple|chapel|synagogue|baptist|tabernacle|lutheran|methodist/i.test(b.name)
            ? 'church'
            : b.shop || /hotel|bank|market|theat|library|school|office|museum/i.test(b.name) || b.fl > 5
              ? 'shop'
              : 'home',
        seed: (seed % 99991) + 3,
      });
  }
  const rc = col(wc);
  for (const o of holes) {
    if (o.gar) {
      box(M, F, o.a0, o.a1, o.h0, o.h1, -0.2, -0.1, paint, '#4d5a52');
      if (!M.lite)
        for (let x = o.a0 + 0.3; x < o.a1; x += 0.3) box(M, F, x, x + 0.02, o.h0, o.h1, -0.1, -0.085, paint, '#39443e');
      box(M, F, o.a0 - 0.1, o.a1 + 0.1, o.h1, o.h1 + 0.2, 0, 0.05, stone, trim);
      continue;
    }
    if (o.door && M.hi) {
      HI.door(M, F, o, { i: (rnd() * 1000) | 0, rc, m, trim, b });
      continue;
    }
    if (o.door) {
      const c = DOORS[((rnd() * 1000) | 0) % DOORS.length],
        w = o.a1 - o.a0,
        dw = o.bdoor ? w : w * 0.62,
        x0 = (o.a0 + o.a1 - dw) / 2,
        x1 = x0 + dw,
        dh = o.bdoor ? o.h1 : o.h0 + 2.25,
        D = -0.3;
      sash(M, F, { ...o, rc, rm: m }, 1910, true);
      box(M, F, x0, x1, o.h0, Math.min(dh, o.h1), D, D + 0.2, paint, c);
      if (!M.lite)
        for (const q of [
          [0.12, 0.42],
          [0.52, 0.92],
        ])
          for (const z of [0, 0.5])
            box(
              M,
              F,
              x0 + dw * (0.09 + z * 0.92),
              x0 + dw * (0.09 + z * 0.92) + dw * 0.36,
              o.h0 + (dh - o.h0) * q[0],
              o.h0 + (dh - o.h0) * q[1],
              D + 0.2,
              D + 0.222,
              paint,
              c,
            );
      if (!o.bdoor && !o.shop) {
        box(M, F, o.a0 - 0.16, o.a0, o.h0, o.h1 + 0.1, 0, 0.09, stone, TRIM);
        box(M, F, o.a1, o.a1 + 0.16, o.h0, o.h1 + 0.1, 0, 0.09, stone, TRIM);
        box(M, F, o.a0 - 0.22, o.a1 + 0.22, o.h1 + 0.1, o.h1 + 0.36, 0, 0.16, stone, TRIM);
      }
      continue;
    }
    sash(M, F, { ...o, rc, rm: m }, o.shop ? 1920 : yr, o.base || o.shop);
    if (o.win) dress(M, F, o, k);
    if (o.base) {
      box(M, F, o.a0 - 0.08, o.a1 + 0.08, o.h0 - 0.09, o.h0, 0.05, 0.12, stone, trim);
      if (!M.lite) for (let x = o.a0 + 0.08; x < o.a1; x += 0.13) bar(M, F, [x, o.h0, 0.02], [x, o.h1, 0.02], 0.018, iron, IRON);
    }
  }
  if ((b.shop && b.fl > 1) || (b.shop && b.m !== 'brick')) {
    const t = Math.min(3.35, bh + fh * 0.95);
    box(M, F, 0, L, t, t + 0.62, 0, 0.12, paint, '#3a4a44');
    box(M, F, 0, L, t + 0.62, t + 0.72, 0, 0.3, paint, TRIM);
  }
  if (b.shop) shopfront(M, F, L, b, Math.min(3.45, bh + fh * 0.97));
  if (b.vp) vporch(M, F, L, b, bh, fh, doors[0]);
  if (b.string) M.hi ? HI.belt(M, F, 0, L, bh - 0.02, stone, trim) : box(M, F, 0, L, bh - 0.02, bh + 0.14, 0, 0.1, stone, trim);
  else if (M.hi && b.base) HI.table(M, F, L, bh, trim);
  cornice(M, F, 0, L, H, b.co, b.co === 'dentil' ? trim : TRIM, wc, m);
  if (b.quoins)
    for (let h = 0.1, i = 0; h < H - 1; h += 0.46, i++)
      for (const s of [0, 1]) {
        const w = i % 2 ? 0.62 : 0.4;
        M.hi
          ? HI.quoin(M, F, s ? L - w : 0, s ? L : w, h, h + 0.44, trim)
          : box(M, F, s ? L - w : 0, s ? L : w, h, h + 0.4, 0, 0.055, stone, trim);
      }
  if (b.pil) for (const s of [0, 1]) box(M, F, s ? L - 0.5 : 0, s ? L : 0.5, bh, H - 0.9, 0, 0.1, stone, TRIM);
  // ---- stoop
  const st = b.st === 'high' || b.st === 'side' || b.st === 'low' || b.st === 'wide' || b.st.startsWith('pair'),
    sc = b.m === 'brick' ? '#94806f' : '#b9ab98';
  if (st && doors.length && !b.vp) {
    const o = doors[0],
      e = doors[doors.length - 1],
      ax = (o.a0 + e.a1) / 2,
      W = e.a1 - o.a0 + (b.st === 'wide' ? 1.6 : 0.35),
      dp = b.po === 2 ? 2.1 : b.po ? 1.6 : 1.25,
      sd = b.st === 'side' ? 1 : b.st === 'pairL' ? -1 : b.st === 'pairR' ? 1 : 0;
    box(
      M,
      F,
      ax - W / 2,
      ax + W / 2,
      0,
      bh,
      0,
      dp,
      b.m === 'brick' && b.st === 'high' ? MAT.brick : stone,
      b.m === 'brick' && b.st === 'high' ? wc : sc,
    );
    box(M, F, ax - W / 2 - 0.05, ax + W / 2 + 0.05, bh, bh + 0.07, 0, dp + 0.05, stone, sc);
    if (sd) {
      const x = ax + (sd * W) / 2,
        q = stairs(M, F, x, 0, bh, dp, sd, sc);
      solid(M, F, ax - W / 2, ax + W / 2, 0, dp, [[ax, 0], [ax, dp], bh + 0.07, bh + 0.07]);
      solid(M, F, Math.min(x, x + sd * q), Math.max(x, x + sd * q), 0, dp, [[x, 0], [x + sd * q, 0], bh + 0.05, 0.05]);
      railing(M, F, [
        [ax - (sd * W) / 2, bh + 0.05, 0.05],
        [ax - (sd * W) / 2, bh + 0.05, dp - 0.06],
        [x, bh + 0.05, dp - 0.06],
        [x + sd * q, 0.05, dp - 0.06],
      ]);
    } else {
      const sw = b.st === 'wide' ? W - 0.1 : 1.45,
        q = stairs(M, F, ax, sw, bh, dp, 'out', sc);
      solid(M, F, ax - W / 2, ax + W / 2, 0, dp, [[ax, 0], [ax, dp], bh + 0.07, bh + 0.07]);
      solid(M, F, ax - sw / 2, ax + sw / 2, dp, dp + q, [[ax, dp], [ax, dp + q], bh + 0.05, 0.05]);
      for (const s of [-1, 1]) {
        railing(M, F, [
          [ax + (s * W) / 2, bh + 0.05, 0.05],
          [ax + (s * W) / 2, bh + 0.05, dp - 0.05],
          [ax + (s * sw) / 2, bh + 0.05, dp - 0.02],
          [ax + (s * sw) / 2, 0.1, dp + q],
        ]);
        column(M, ...P(F, ax + (s * sw) / 2, 0, dp + q + 0.02), 0.07, 1.25, IRON, iron, 6);
      }
    }
    if (b.po) {
      const hh = Math.min(3.15, fh * 0.9),
        rr = b.po === 2 ? 0.2 : 0.13,
        X = W / 2 - rr - 0.06;
      for (const s of [-1, 1]) {
        column(M, ...P(F, ax + s * X, bh + 0.06, dp - rr - 0.1), rr, hh);
        if (b.po === 2) column(M, ...P(F, ax + s * (X - rr * 2.6), bh + 0.06, dp - rr - 0.1), rr, hh);
        box(M, F, ax + s * X - 0.1, ax + s * X + 0.1, bh, bh + hh, 0, 0.08, stone, TRIM);
      }
      box(M, F, ax - W / 2, ax + W / 2, bh + hh + 0.06, bh + hh + 0.42, 0, dp, stone, TRIM);
      box(M, F, ax - W / 2 - 0.16, ax + W / 2 + 0.16, bh + hh + 0.42, bh + hh + 0.56, 0, dp + 0.16, stone, TRIM);
    }
  }
  if (M.hi) HI.extra(M, F, L, H, bh, b, doors, b.po === 2 ? 2.1 : b.po ? 1.6 : 1.25);
  // ---- iron balconies, verandas, bays
  for (const [f, i0, i1] of b.ba || []) {
    const s = bh + (f - 1) * fh + (f === 1 ? 0 : 0.02),
      x0 = bx(i0) - ww * 0.85,
      x1 = bx(i1) + ww * 0.85,
      D = f === 1 ? 0.8 : 0.95;
    if (f === 1 && doors.length && x0 < doors[0].a1 && x1 > doors[0].a0) {
      const d0 = doors[0],
        w = [
          [x0, d0.a0 - 0.3],
          [d0.a1 + 0.3, x1],
        ].filter((q) => q[1] - q[0] > 0.9);
      for (const [p, q] of w) {
        box(M, F, p, q, s - 0.08, s, 0, D, iron, IRON);
        railing(M, F, [
          [p, s, 0.04],
          [p, s, D - 0.04],
          [q, s, D - 0.04],
          [q, s, 0.04],
        ]);
      }
      continue;
    }
    box(M, F, x0, x1, s - 0.09, s, 0, D, iron, IRON);
    railing(M, F, [
      [x0, s, 0.04],
      [x0, s, D - 0.04],
      [x1, s, D - 0.04],
      [x1, s, 0.04],
    ]);
    for (let x = x0 + 0.15; x <= x1; x += Math.max(1.2, (x1 - x0 - 0.3) / Math.max(1, Math.round((x1 - x0) / 2))))
      M.hi ? HI.bracket(M, F, x, s, D) : bar(M, F, [x, s - 0.7, 0.03], [x, s - 0.09, D * 0.8], 0.05, iron, IRON);
  }
  if (b.veranda) {
    const s = bh,
      D = 1.75,
      t = s + fh * 0.93,
      dn = doors[0],
      parts = dn
        ? [
            [0.1, dn.a0 - 0.25],
            [dn.a1 + 0.25, L - 0.1],
          ].filter((q) => q[1] - q[0] > 0.6)
        : [[0.1, L - 0.1]];
    for (const [p, q] of parts) {
      box(M, F, p, q, s - 0.1, s, 0, D, stone, '#8b8f88');
      railing(M, F, [
        [p, s, 0.04],
        [p, s, D - 0.05],
        [q, s, D - 0.05],
        [q, s, 0.04],
      ]);
    }
    const np = Math.max(3, Math.round(L / 2.4));
    for (let i = 0; i <= np; i++) {
      const x = 0.12 + ((L - 0.24) * i) / np;
      for (const e of [-0.09, 0.09])
        bar(M, F, [x + e, b.veranda === 2 ? s : 0, D - 0.06], [x + e, t, D - 0.06], 0.03, iron, IRON);
      for (let h = s + 0.3; h < t - 0.1; h += 0.42)
        bar(M, F, [x - 0.09, h, D - 0.06], [x + 0.09, h + 0.28, D - 0.06], 0.016, iron, IRON);
      if (b.veranda === 2) box(M, F, x - 0.13, x + 0.13, 0, s, D - 0.3, D, m, wc);
      if (i < np)
        for (const e of [0, 1])
          bar(
            M,
            F,
            [x + ((L - 0.24) / np) * (e ? 0.78 : 0.22), t - 0.04, D - 0.06],
            [x + ((L - 0.24) / np) * (e ? 1 : 0), t - 0.5, D - 0.06],
            0.03,
            iron,
            IRON,
          );
    }
    box(M, F, 0.05, L - 0.05, t - 0.06, t + 0.06, D - 0.14, D, iron, IRON);
    M.poly(
      [P(F, -0.1, t, D + 0.2), P(F, L + 0.1, t, D + 0.2), P(F, L + 0.1, t + 0.75, 0), P(F, -0.1, t + 0.75, 0)],
      [
        [0, 0],
        [L, 0],
        [L, 2],
        [0, 2],
      ],
      slate,
      col('#5e6a66'),
    );
    M.poly(
      [P(F, L + 0.1, t - 0.02, D + 0.2), P(F, -0.1, t - 0.02, D + 0.2), P(F, -0.1, t + 0.73, 0), P(F, L + 0.1, t + 0.73, 0)],
      null,
      paint,
      col('#9fb0aa'),
    );
  }
  for (const [i, f0, f1] of b.bay || []) {
    const x = bx(i),
      w = Math.min(2.5, (L / n) * 0.92),
      D = 0.95,
      s = bh + (f0 - 1) * fh + (f0 === 1 ? 0 : 0.1),
      e = Math.min(H - 0.4, bh + f1 * fh - (f1 === b.fl ? 0 : 0.1)),
      base = P(F, 0, 0, 0),
      bc = b.co === 'bracket' && f1 - f0 > 1 ? wc : TRIM,
      bm = b.co === 'bracket' && f1 - f0 > 1 ? m : paint;
    const pt = [
      [x - w / 2, 0],
      [x - w * 0.27, D],
      [x + w * 0.27, D],
      [x + w / 2, 0],
    ];
    for (let q = 0; q < 3; q++) {
      const A = pt[q],
        B = pt[q + 1],
        l = Math.hypot(B[0] - A[0], B[1] - A[1]),
        dx = (B[0] - A[0]) / l,
        dd = (B[1] - A[1]) / l,
        a = [F.a[0] * dx + F.n[0] * dd, 0, F.a[2] * dx + F.n[2] * dd],
        G = { o: P(F, A[0], 0, A[1]), a, n: [-a[2], 0, a[0]] };
      const hs = [];
      for (let f = f0; f <= f1; f++) {
        const z = bh + (f - 1) * fh;
        hs.push({
          a0: l * 0.5 - Math.min(0.46, l * 0.33),
          a1: l * 0.5 + Math.min(0.46, l * 0.33),
          h0: z + fh * 0.24,
          h1: z + fh * 0.82,
          t: b.hd === 'round' && f < f1 ? 'seg' : '',
        });
      }
      wall(M, G, 0, l, s, e, hs, bm, bc);
      if (M.hi) {
        for (const o of hs)
          if (o.h0 - 0.2 - Math.max(s, 0) > 0.5)
            HI.panel(
              M,
              G,
              o.a0,
              o.a1,
              Math.max(s + 0.2, o.h0 - 1),
              o.h0 - 0.18,
              0.001,
              bm,
              bc === TRIM ? col(TRIM) : col(bc),
              0.06,
              0.02,
            );
        HI.mould(M, G, -0.05, l + 0.05, e + 0.02, HI.PR.crown(0.26, 0.18), paint, TRIM);
        if (q === 1) HI.bay(M, F, pt, s, e, hs, TRIM, f0 === 1);
      }
      for (const o of hs) {
        sash(M, G, { ...o, rc: col(bc) }, yr, q !== 1);
        box(M, G, o.a0 - 0.06, o.a1 + 0.06, o.h0 - 0.1, o.h0, 0, 0.07, stone, TRIM);
      }
      box(M, G, -0.03, l + 0.03, e - 0.02, e + 0.2, 0, 0.14, paint, TRIM);
      box(M, G, 0, l, s, s + 0.14, 0, 0.06, paint, TRIM);
    }
    M.poly(
      pt.map((q) => P(F, q[0], e + 0.2, q[1])),
      null,
      slate,
      col('#59605f'),
    );
    if (f0 === 1)
      for (let q = 0; q < 3; q++)
        M.poly(
          [
            P(F, pt[q][0], 0, pt[q][1]),
            P(F, pt[q + 1][0], 0, pt[q + 1][1]),
            P(F, pt[q + 1][0], s, pt[q + 1][1]),
            P(F, pt[q][0], s, pt[q][1]),
          ],
          [
            [0, 0],
            [1, 0],
            [1, s],
            [0, s],
          ],
          m,
          rc,
        );
    else
      M.poly(
        [...pt].reverse().map((q) => P(F, q[0], s, q[1])),
        null,
        paint,
        col(TRIM),
      );
  }
  if (b.fence) {
    const D = b.special === 'mercer' ? 5 : 3,
      o = doors[0],
      g = o
        ? [
            [0.0, o.a0 - 0.7],
            [o.a1 + 0.7, L],
          ]
        : [[0, L]];
    for (const [p, q] of g) {
      box(M, F, p, q, 0, 0.45, D - 0.12, D + 0.12, stone, '#b5a996');
      railing(
        M,
        F,
        [
          [p, 0.45, 0.1],
          [p, 0.45, D],
          [q, 0.45, D],
          [q, 0.45, 0.1],
        ],
        1.05,
      );
    }
  }
  // ---- the other walls, all volumes
  b.r.forEach((r, ri) => {
    for (const d of 'NSEW') {
      if (ri === 0 && d === b.f) continue;
      const [G, W] = wallFrame(r, y, d),
        T = r[4],
        hs = [],
        rear = d === SIDE[b.f][1],
        want = b.lane ? false : rear || b.sidewin || (ri > 0 && d !== b.f),
        q = Math.max(1, Math.round(W / 3)),
        fl = ri ? Math.max(1, Math.round((T - 0.8) / 3.3)) : b.fl,
        b0 = ri ? 0.3 : bh,
        f2 = (T - b0 - (ri ? 0.5 : par)) / fl;
      const out = (a) => {
        const p = P(G, a, 0, 0.55),
          p2 = P(G, a, 0, 1.3);
        return Math.max(hAt(p[0], -p[2]), hAt(p2[0], -p2[2]));
      };
      let seen = 0;
      for (let a = 0.4; a < W; a += Math.max(0.5, W / 8)) if (out(a) < T - 0.3) seen = 1;
      if (!seen) continue;
      if (want && W > 1.6)
        for (let i = 0; i < q; i++) {
          const x = (W * (i + 0.5)) / q,
            no = Math.max(out(x), out(Math.max(0.2, x - 0.9)), out(Math.min(W - 0.2, x + 0.9)));
          for (let f = 1; f <= fl; f++) {
            const s = b0 + (f - 1) * f2,
              w2 = Math.min(1, (W / q) * 0.42);
            if (s < no - 0.2 || f2 < 1.8) continue;
            hs.push({
              a0: x - w2 / 2,
              a1: x + w2 / 2,
              h0: s + f2 * 0.24,
              h1: s + f2 * 0.78,
              t: b.sidewin && ri === 0 && !rear ? b.hd : '',
            });
          }
        }
      const mm = ri && b.m === 'brick' ? MAT.brick : m;
      wall(M, G, 0, W, 0, T, hs, mm, wc);
      for (const o of hs) {
        sash(M, G, { ...o, rc, rm: mm }, yr, true);
        if (b.sidewin && ri === 0 && !rear) dress(M, G, o, k);
        else {
          box(M, G, o.a0 - 0.07, o.a1 + 0.07, o.h0 - 0.1, o.h0, 0, 0.07, stone, trim);
          if (!o.t) box(M, G, o.a0 - 0.07, o.a1 + 0.07, o.h1, o.h1 + 0.16, 0, 0.03, stone, trim);
        }
      }
      if (ri === 0 && !b.lane)
        cornice(M, G, 0, W, T, b.sidewin || b.co === 'plain' ? b.co : 'x', b.co === 'dentil' ? trim : TRIM, wc, m);
    }
    if (b.special === 'temple') return;
    const T = r[4];
    if (ri === 0 && b.roof === 'gableS') {
      const al = b.f === 'N' || b.f === 'S',
        rise = b.rise || (b.id === 't10w' ? 3.2 : 3.1);
      gable(M, r, y, T, rise, al, b.tile ? tile : slate, b.tile ? '#b7603a' : '#6b7173');
      const [E, w] = wallFrame(r, y, al ? 'E' : 'N'),
        [E2] = wallFrame(r, y, al ? 'W' : 'S');
      for (const Q of [E, E2])
        M.poly(
          [P(Q, 0, T, 0), P(Q, w, T, 0), P(Q, w / 2, T + rise, 0)],
          [
            [0, T],
            [w, T],
            [w / 2, T + rise],
          ],
          m,
          rc,
        );
      for (let i = 0; i < b.dormers; i++) dormer(M, F, (L * (i + 0.5)) / b.dormers, T + 0.55, -0.9, 1.25, 1.55, 2.6, TRIM, yr);
    } else if (ri === 0 && b.roof === 'gableF') {
      const rise = b.rise || 2.3;
      gable(M, r, y, T, rise, !(b.f === 'N' || b.f === 'S'), slate, '#7b8082', 0.35);
      for (const Q of [F, wallFrame(r, y, SIDE[b.f][1])[0]]) {
        M.poly(
          [P(Q, 0, T, 0), P(Q, L, T, 0), P(Q, L / 2, T + rise, 0)],
          [
            [0, T],
            [L, T],
            [L / 2, T + rise],
          ],
          m,
          rc,
        );
        bar(M, Q, [-0.3, T - 0.12, 0.12], [L / 2, T + rise + 0.02, 0.12], 0.26, paint, TRIM);
        bar(M, Q, [L + 0.3, T - 0.12, 0.12], [L / 2, T + rise + 0.02, 0.12], 0.26, paint, TRIM);
      }
      box(M, F, L / 2 - 0.45, L / 2 + 0.45, T + 0.35, T + 1.35, 0, 0.06, paint, TRIM);
    } else if (ri === 0 && b.roof === 'hip') hip(M, r, y, T, b.rise || 1.7, '#ffffff');
    else if (ri === 0 && b.roof === 'hipN') halfHip(M, r, y, T, 2.5, 'N', '#ffffff');
    else if (ri === 0 && b.roof === 'hipS') halfHip(M, r, y, T, 2.5, 'S', '#ffffff');
    else if (ri === 0 && b.roof === 'mansard') {
      mansard(M, r, y, T, 2.35, '#555c60');
      for (let i = 0; i < b.dormers; i++) dormer(M, F, (L * (i + 0.5)) / b.dormers, T + 0.15, -0.12, 1.15, 1.6, 1.2, TRIM, yr);
      if (b.sidewin)
        for (const d of ['E', 'W']) {
          const [G, W] = wallFrame(r, y, d);
          if (d !== b.f) for (let i = 0; i < 3; i++) dormer(M, G, (W * (i + 0.5)) / 3, T + 0.15, -0.12, 1.15, 1.6, 1.2, TRIM, yr);
        }
    } else
      flatRoof(
        M,
        r,
        y,
        T,
        ri ? wc : b.co === 'bracket' ? '#cfc8b8' : trim,
        b.co === 'bracket' && !ri ? 0.12 : ri ? 0.25 : 0.55,
        !(b.co === 'bracket' && !ri),
      );
  });
  for (const [u, v, t, w, d] of b.ch || []) {
    const G = frame(u - w / 2, y, -(v - d / 2), 'S'),
      c = b.m === 'brick' ? wc : '#a4694f';
    if (M.hi) {
      HI.chimney(M, G, w, d, H - 0.6, t, c);
      continue;
    }
    box(M, G, 0, w, H - 0.6, t, -d, 0, MAT.brick, c, true);
    box(M, G, -0.07, w + 0.07, t - 0.16, t, -d - 0.07, 0.07, stone, '#b8ad9d', true);
  }
  if (b.cup) {
    const q = [b.cup[0] / 7.949 - 118, 122 - b.cup[3] / 7.949, b.cup[2] / 7.949 - 118, 122 - b.cup[1] / 7.949],
      t = b.cup[4];
    for (const d of 'NSEW') {
      const [G, W] = wallFrame(q, y, d),
        hs = [0, 1, 2].map((i) => ({
          a0: (W * (i + 0.5)) / 3 - 0.4,
          a1: (W * (i + 0.5)) / 3 + 0.4,
          h0: H + 1,
          h1: t - 0.8,
          t: 'round',
        }));
      wall(M, G, 0, W, H - 0.3, t, hs, m, wc);
      hs.forEach((o) => sash(M, G, { ...o, rc }, yr, true));
      cornice(M, G, 0, W, t, 'bracket', TRIM, wc, m);
    }
    hip(M, q, y, t, 0.8, '#ffffff');
  }
  if (b.sideporch) {
    const [G, W] = wallFrame(r0, y, 'E'),
      D = 2.6,
      x0 = W * 0.05,
      x1 = W * 0.5;
    for (const f of [0, 1]) {
      const s = bh + f * fh;
      box(M, G, x0, x1, s - 0.18, s, 0, D, stone, TRIM);
      railing(
        M,
        G,
        [
          [x0, s, 0.05],
          [x0, s, D - 0.1],
          [x1, s, D - 0.1],
          [x1, s, 0.05],
        ],
        0.95,
        '#e6e0d2',
      );
      for (let i = 0; i < 5; i++) column(M, ...P(G, x0 + 0.15 + ((x1 - x0 - 0.3) * i) / 4, s, D - 0.15), 0.11, fh - 0.2);
    }
    box(M, G, x0 - 0.1, x1 + 0.1, bh + 2 * fh - 0.2, bh + 2 * fh + 0.15, 0, D + 0.15, stone, TRIM);
    for (let i = 0; i < 5; i++)
      box(
        M,
        G,
        x0 + 0.02 + ((x1 - x0 - 0.3) * i) / 4,
        x0 + 0.28 + ((x1 - x0 - 0.3) * i) / 4,
        0,
        bh - 0.18,
        D - 0.28,
        D - 0.02,
        MAT.brick,
        '#8d4f3a',
      );
  }
  if (b.porch) {
    const D = 2.4,
      t = 3.3;
    box(M, F, -0.4, L + 0.2, 0, 0.5, 0, D, stone, '#b9ab98');
    for (let i = 0; i < 6; i++) column(M, ...P(F, -0.2 + (L * i) / 5, 0.5, D - 0.25), 0.16, t - 0.5);
    box(M, F, -0.5, L + 0.3, t, t + 0.5, 0, D + 0.15, stone, TRIM);
    railing(
      M,
      F,
      [
        [-0.4, t + 0.5, D],
        [L + 0.2, t + 0.5, D],
      ],
      0.8,
      '#e6e0d2',
    );
  }
  if (b.special === 'rotunda') rotunda(M, b, y);
  if (b.special === 'armstrong') loggia(M, y);
}
function rotunda(M, b, y) {
  const cu = b.r[0][0] + 0.4,
    cv = 122 - 838 / 7.949,
    R = 4.6,
    H = 8.2,
    c = col(TRIM);
  const pt = (a, r, h) => [cu + Math.cos(a) * r, y + h, -(cv + Math.sin(a) * r)];
  for (let i = 0; i <= 7; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / 7;
    column(M, ...pt(a, R - 0.4, 0.6), 0.34, H - 0.6, TRIM, stone, 14);
  }
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / n,
      e = Math.PI / 2 + (Math.PI * (i + 1)) / n;
    const ring = (r, h0, h1) => M.poly([pt(e, r, h0), pt(a, r, h0), pt(a, r, h1), pt(e, r, h1)].reverse(), null, stone, c);
    ring(R, H, H + 0.9);
    ring(R + 0.35, H + 0.9, H + 1.15);
    ring(R + 0.3, 0, 0.3);
    ring(R, 0.3, 0.6);
    M.poly([pt(a, R + 0.35, H + 1.15), pt(e, R + 0.35, H + 1.15), pt(Math.PI, 0, H + 1.9)], null, copper, col('#8fa9a0'));
    for (const [r1, h] of [
      [R + 0.3, 0.3],
      [R, 0.6],
    ])
      M.poly([pt(a, r1, h), pt(e, r1, h), pt(Math.PI, 0, h)], null, stone, c);
    M.poly([pt(e, R, H), pt(a, R, H), pt(Math.PI, 0, H)], null, stone, c);
  }
}
function loggia(M, y) {
  const A = [740 / 7.949 - 118, 122 - 1648 / 7.949],
    B = [858 / 7.949 - 118, 122 - 1640 / 7.949],
    n = 9,
    c = col('#c9c3b4'),
    p = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + Math.sin(t * Math.PI) * -2.2];
  for (let i = 0; i <= n; i++) {
    const q = p(i / n);
    column(M, q[0], y, -q[1], 0.22, 3.4, '#d6d0c2');
  }
  for (let i = 0; i < n; i++) {
    const a = p(i / n),
      b = p((i + 1) / n),
      d = [b[0] - a[0], b[1] - a[1]],
      l = Math.hypot(...d),
      G = { o: [a[0], y, -a[1]], a: [d[0] / l, 0, -d[1] / l], n: [d[1] / l, 0, d[0] / l].map((x) => -x) };
    G.n = [-G.a[2], 0, G.a[0]];
    box(M, G, 0, l, 3.4, 4.1, -0.35, 0.35, stone, c, true);
  }
}
export function monument(M, y) {
  // Pulaski Monument: height from the laser, stages from the 1870s stereo cards
  const F = frame(0, y, 0, 'S'),
    W = '#e9e5db',
    b = (w, h0, h1, c = W) => box(M, F, -w, w, h0, h1, -w, w, stone, c, true);
  b(3.1, 0, 0.25, '#cfc8ba');
  b(2.6, 0.25, 0.5);
  b(2.15, 0.5, 0.78);
  b(1.65, 0.78, 1.2);
  b(1.25, 1.2, 3.5);
  b(1.45, 3.5, 3.75);
  b(1.05, 3.75, 4.1);
  for (const s of 'NSEW') {
    const G = frame({ N: 0, S: 0, E: 1.25, W: -1.25 }[s], y, { N: -1.25, S: 1.25, E: 0, W: 0 }[s], s);
    box(M, G, -0.85, 0.85, 1.6, 3.1, 0, 0.05, stone, '#d9d3c5');
  }
  for (const [a, c] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    column(M, a * 1.42, y + 1.2, c * 1.42, 0.17, 2.3, '#dcd6c9', stone, 8);
  column(M, 0, y + 4.1, 0, 0.56, 9.2, W, stone, 18);
  box(M, F, -0.75, 0.75, 13.3, 13.6, -0.75, 0.75, stone, W, true);
  box(M, F, -0.45, 0.45, 13.6, 14.3, -0.45, 0.45, stone, W, true);
  column(M, 0, y + 14.3, 0, 0.34, 1.5, W, stone, 10);
  column(M, 0, y + 15.7, 0, 0.15, 0.62, W, stone, 8);
  bar(M, F, [0.2, 15.4, 0], [0.62, 16.6, 0.1], 0.13, stone, W);
  bar(M, F, [-0.2, 15.4, 0], [-0.55, 14.7, 0.15], 0.13, stone, W);
}

// ---- landmarks and lathe work for the wider map
export function lathe(M, x, y, z, pr, n, m, c, u = 1) {
  c = typeof c === 'string' ? col(c) : c;
  for (let j = 0; j < pr.length - 1; j++) {
    const [r0, h0] = pr[j],
      [r1, h1] = pr[j + 1];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        b = ((i + 1) / n) * 6.2832,
        p = (t, r, h) => [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r],
        q = [p(b, r0, h0), p(a, r0, h0), p(a, r1, h1), p(b, r1, h1)];
      if (r0 < 1e-3) q.splice(0, 2, p(a, 0, h0));
      else if (r1 < 1e-3) q.splice(2, 2, p(a, 0, h1));
      const s = M.len;
      M.poly(q, null, m, c);
      const dh = h1 - h0,
        dr = r1 - r0,
        l = Math.hypot(dh, dr) || 1;
      for (let j = s; j < M.len; j++) {
        const k = j * 3,
          e = j * 4;
        const X = M.p[k] - x,
          Z = M.p[k + 2] - z,
          d = Math.hypot(X, Z),
          t = d < 1e-3 ? (a + b) / 2 : Math.atan2(Z, X);
        M.n[e] = ((Math.cos(t) * dh) / l) * 127;
        M.n[e + 1] = (-dr / l) * 127;
        M.n[e + 2] = ((Math.sin(t) * dh) / l) * 127;
      }
    }
  }
}
export function fountain(M, x, y, z, k = 1) {
  // cast-iron park fountain, white, two basins and a figure
  const W = '#f3f3ee',
    G = frame(x, y, z, 'S');
  M.lite = false;
  lathe(
    M,
    x,
    y,
    z,
    [
      [8.4 * k, 0],
      [8.4 * k, 0.5],
      [8.7 * k, 0.55],
      [8.7 * k, 0.7],
      [8.1 * k, 0.7],
      [8.1 * k, 0.3],
    ],
    72,
    stone,
    '#cfcabd',
  );
  lathe(
    M,
    x,
    y,
    z,
    [
      [1.7 * k, 0.1],
      [1.6 * k, 0.8],
      [1.2 * k, 1],
      [0.75 * k, 1.5],
      [0.6 * k, 2.3],
      [0.8 * k, 2.6],
      [2.5 * k, 3.05],
      [2.75 * k, 3.3],
      [2.6 * k, 3.35],
      [0.7 * k, 3.1],
      [0.5 * k, 3.4],
      [0.36 * k, 4.2],
      [0.5 * k, 4.5],
      [1.35 * k, 4.8],
      [1.5 * k, 4.98],
      [1.38 * k, 5],
      [0.4 * k, 4.85],
      [0.28 * k, 5.1],
      [0.34 * k, 5.35],
    ],
    44,
    paint,
    W,
  );
  lathe(
    M,
    x,
    y + 5.35 * k,
    z,
    [
      [0.3, 0],
      [0.32, 0.3],
      [0.2, 0.85],
      [0.24, 1.15],
      [0.12, 1.32],
      [0.14, 1.5],
      [0.02, 1.66],
    ],
    24,
    paint,
    W,
  );
  bar(M, G, [0.15, 6.45 * k, 0], [0.5, 7.05 * k, 0], 0.1, paint, W);
  bar(M, G, [-0.15, 6.4 * k, 0], [-0.42, 6.05 * k, 0.1], 0.1, paint, W);
  if (k === 1)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 6.2832 + 0.785,
        r = 5.3,
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r;
      lathe(
        M,
        X,
        y,
        Z,
        [
          [0.9, 0.2],
          [0.7, 0.75],
          [0.35, 0.85],
          [0.42, 1.3],
          [0.3, 1.75],
          [0.16, 1.9],
          [0.2, 2.15],
          [0.02, 2.38],
        ],
        24,
        paint,
        W,
      );
      bar(
        M,
        { o: [X, y, Z], a: [1, 0, 0], n: [0, 0, 1] },
        [0, 1.85, 0],
        [Math.cos(a) * -0.75, 2.25, Math.sin(a) * -0.75],
        0.12,
        paint,
        W,
      );
    }
  if (k === 1) {
    const n = 44;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        b = ((i + 1) / n) * 6.2832,
        r = 11.6,
        A = [x + Math.cos(a) * r, y, z + Math.sin(a) * r],
        B = [x + Math.cos(b) * r, y, z + Math.sin(b) * r],
        F = { o: [0, 0, 0], a: [1, 0, 0], n: [0, 0, 1] };
      if (i % 11 === 5) continue;
      railing(M, F, [A, B], 0.85, '#eeeee8', 0.2);
    }
  }
}
export function column2(M, x, y, z, h, c, metal) {
  M.lite = false;
  const F = frame(x, y, z, 'S'),
    b = (w, a, e) => box(M, F, -w, w, a, e, -w, w, stone, c, true);
  b(3, 0, 0.35);
  b(2.4, 0.35, 0.7);
  b(1.7, 0.7, 1.2);
  b(1.25, 1.2, h * 0.3);
  b(1.5, h * 0.3, h * 0.33);
  if (h > 9) {
    b(0.95, h * 0.33, h * 0.55);
    b(1.1, h * 0.55, h * 0.57);
    b(0.6, h * 0.57, h * 0.86);
  }
  const t = y + (h > 9 ? h * 0.86 : h * 0.33);
  lathe(
    M,
    x,
    t,
    z,
    [
      [0.42, 0],
      [0.3, 0.9],
      [0.36, 1.4],
      [0.2, 1.62],
      [0.17, 1.85],
      [0.02, 2.02],
    ],
    10,
    copper,
    metal || '#4f6a60',
  );
  bar(M, F, [0.25, t - y + 1.35, 0], [0.55, t - y + 1.95, 0.1], 0.13, copper, metal || '#4f6a60');
}
export { col, P as at };

// the same building work with nothing drawn, for the parts of it that are only about where the walls and steps are
export class Ghost extends Mesh {
  constructor() {
    super(4);
  }
  v() {}
}

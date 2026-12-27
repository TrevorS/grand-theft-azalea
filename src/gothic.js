// A kit for pointed architecture: two-centred arches, tracery, splayed openings, gablets, pinnacles, spires.
// Walls are flat plates cut with real holes. Everything takes M.hi: full detail near, plain shapes far off.
import * as THREE from 'three';
import { HI, MAT, col, at as P, box, bar } from './arch.js';
import { turn, pipe } from './props.js';
const { sin, cos, PI, min, max, abs, hypot, sqrt, acos, round, ceil, floor, pow } = Math,
  lp = (a, b, t) => a + (b - a) * t,
  T2 = PI * 2;
export const K = (c) => (typeof c === 'string' ? col(c) : c),
  G = { stained: 22, slates: 23, plates: 24, leaf: 18, lamp: 19, brass: 21 };
const { stone, iron, paint, copper, stucco, plain } = MAT;
export const F0 = { o: [0, 0, 0], a: [1, 0, 0], n: [0, 0, 1] };
// wall frame between two plan points, outside on the right when walking from the first to the second (counter-clockwise plan)
export const seg = (u0, v0, u1, v1, y = 0) => {
  const x = u1 - u0,
    z = v0 - v1,
    L = hypot(x, z),
    a = [x / L, 0, z / L];
  return { o: [u0, y, -v0], a, n: [-a[2], 0, a[0]], L };
};
export const out = (F, d) => ({ ...F, o: P(F, 0, 0, d) });
const nv = (F, a, h, d) => {
  const x = F.a[0] * a + F.n[0] * d,
    z = F.a[2] * a + F.n[2] * d,
    l = hypot(x, h, z) || 1;
  return [x / l, h / l, z / l];
};
const X3 = (a, b, c) => {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    return [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
  },
  dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// convex polygon whose winding is fixed to match its normal; no normal given = facing up or outwards as wound
export function face(M, q, N, m, c, uv) {
  c = K(c);
  const n = q.length,
    one = N && !Array.isArray(N[0]);
  let g = [0, 0, 0];
  for (let i = 1; i < n - 1; i++) {
    const x = X3(q[0], q[i], q[i + 1]);
    g = g.map((v, k) => v + x[k]);
  }
  const l = hypot(...g);
  if (l < 1e-9) return;
  g = g.map((v) => v / l);
  if (!N) N = g;
  const r = dt(g, Array.isArray(N[0]) ? N[0].map((_, k) => N.reduce((s, w) => s + w[k], 0)) : N) < 0;
  for (let i = 1; i < n - 1; i++)
    for (const k of r ? [0, i + 1, i] : [0, i, i + 1]) M.v(q[k], Array.isArray(N[0]) ? N[k] : N, c, uv ? uv[k] : [0, 0], m);
}
export const up = (M, q, m, c, uv) => {
  let g = X3(q[0], q[1], q[2]);
  if (hypot(...g) < 1e-9) g = X3(q[0], q[2], q[3]);
  const l = hypot(...g),
    s = g[1] < 0 ? -1 / l : 1 / l;
  face(
    M,
    q,
    g.map((v) => v * s),
    m,
    c,
    uv,
  );
};
// flat plate with holes; outline and holes are lists of [along, height]
export function plate(M, F, O, H, m, c, d = 0) {
  c = K(c);
  const V = (L) => L.map((p) => new THREE.Vector2(p[0], p[1])),
    A = V(O);
  if (THREE.ShapeUtils.isClockWise(A)) A.reverse();
  const B = H.map((h) => {
      const v = V(h);
      if (!THREE.ShapeUtils.isClockWise(v)) v.reverse();
      return v;
    }),
    all = [A, ...B].flat(),
    N = nv(F, 0, 0, 1);
  for (const t of THREE.ShapeUtils.triangulateShape(A, B)) {
    const [a, b, e] = t.map((i) => all[i]),
      w = (b.x - a.x) * (e.y - a.y) - (b.y - a.y) * (e.x - a.x) < 0 ? [a, e, b] : [a, b, e];
    for (const p of w) M.v(P(F, p.x, p.y, d), N, c, [p.x, p.y], m);
  }
}
// profile [outwards from the path, out from the wall] carried along a path with mitred corners. The open side is on the left.
export function sweep(M, F, L, pr, m, c, closed) {
  c = K(c);
  const n = L.length,
    S = [],
    cnt = closed ? n : n - 1;
  for (let i = 0; i < cnt; i++) {
    const a = L[i],
      b = L[(i + 1) % n],
      x = b[0] - a[0],
      y = b[1] - a[1],
      l = hypot(x, y) || 1;
    S.push([-y / l, x / l]);
  }
  const J = L.map((_, i) => {
      const a = S[closed ? (i - 1 + n) % n : max(0, i - 1)],
        b = S[closed ? i : min(cnt - 1, i)],
        k = a[0] * b[0] + a[1] * b[1],
        w = 1 / max(0.35, 1 + k);
      return { m: [(a[0] + b[0]) * w, (a[1] + b[1]) * w], s: k > 0.82 };
    }),
    R = [];
  for (let j = 0; j < pr.length - 1; j++) {
    const x = pr[j + 1][0] - pr[j][0],
      y = pr[j + 1][1] - pr[j][1],
      l = hypot(x, y) || 1;
    R.push([-y / l, x / l]);
  }
  const nr = (j, e) => {
      const a = R[j],
        b = R[e];
      if (!b || a[0] * b[0] + a[1] * b[1] < 0.6) return a;
      const x = a[0] + b[0],
        y = a[1] + b[1],
        l = hypot(x, y);
      return [x / l, y / l];
    },
    q = (i, p) => P(F, L[i][0] + J[i].m[0] * p[0], L[i][1] + J[i].m[1] * p[0], p[1]);
  let s = 0;
  for (let i = 0; i < cnt; i++) {
    const e = (i + 1) % n,
      l = hypot(L[e][0] - L[i][0], L[e][1] - L[i][1]),
      t = (k) => {
        const z = J[k].s ? J[k].m : S[i],
          w = hypot(...z) || 1;
        return [z[0] / w, z[1] / w];
      },
      a = t(i),
      b = t(e);
    for (let j = 0; j < pr.length - 1; j++) {
      const n0 = nr(j, j - 1),
        n1 = nr(j, j + 1),
        v = (w, k) => nv(F, w[0] * k[0], w[1] * k[0], k[1]);
      face(M, [q(i, pr[j]), q(e, pr[j]), q(e, pr[j + 1]), q(i, pr[j + 1])], [v(a, n0), v(b, n0), v(b, n1), v(a, n1)], m, c, [
        [s, pr[j][0] + pr[j][1]],
        [s + l, pr[j][0] + pr[j][1]],
        [s + l, pr[j + 1][0] + pr[j + 1][1]],
        [s, pr[j + 1][0] + pr[j + 1][1]],
      ]);
    }
    s += l;
  }
}

// ---- arches
export const rise = (w, R) => sqrt(max(0, R * R - (R - w / 2) ** 2));
export const arch = (x, w, hs, R, n) => {
  const f = acos((R - w / 2) / R),
    L = [];
  for (let i = 0; i <= n; i++) {
    const a = PI - (f * i) / n;
    L.push([x - w / 2 + R + R * cos(a), hs + R * sin(a)]);
  }
  for (let i = n - 1; i >= 0; i--) L.push([2 * x - L[i][0], L[i][1]]);
  return L;
};
export const circle = (x, y, r, n, k = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = (-(i + k) / n) * T2;
    return [x + cos(a) * r, y + sin(a) * r];
  });
export const foil = (x, y, r, k, n = 7, rot = PI / 2) => {
  const q = r * (k === 3 ? 0.47 : 0.5),
    e = r - q,
    L = [];
  for (let i = 0; i < k; i++)
    for (let j = 0; j < n; j++) {
      const f = ((j / n - 0.5) * T2) / k,
        a = rot - ((i * T2) / k + f),
        s = q * sin(f),
        d = q * cos(f) + sqrt(max(0, e * e - s * s));
      L.push([x + cos(a) * d, y + sin(a) * d]);
    }
  return L;
};
export function op(o) {
  if (o.c) {
    o.dep ??= 0.4;
    o.s ??= 0.25;
    return o;
  }
  o.R = (o.rho ?? 0.95) * o.w;
  if (o.t === 'rect') {
    o.hs = o.h1;
  } else if (o.t === 'round') {
    o.R = o.w / 2;
    o.hs = o.h1 - o.w / 2;
  } else if (o.t === 'seg') {
    o.R = o.w * 0.85;
    o.hs = o.h1;
    const q = sqrt(o.R ** 2 - (o.w / 2) ** 2);
    o.sg = o.R - q;
    o.hs = o.h1 - o.sg;
  } else o.hs = o.h1 - rise(o.w, o.R);
  o.s ??= 0.2;
  o.dep ??= 0.34;
  return o;
}
export const path = (o, s, n, drop = 0) => {
  if (o.c) return circle(o.x, o.y, o.r + s, max(16, n * 6));
  const l = o.x - o.w / 2 - s,
    r = o.x + o.w / 2 + s,
    b = o.h0 - drop;
  if (o.t === 'rect')
    return [
      [l, b],
      [l, o.h1 + s],
      [r, o.h1 + s],
      [r, b],
    ];
  if (o.t === 'seg') {
    const w = o.w + 2 * s,
      R = o.R + s,
      y0 = o.h1 - o.R,
      f = Math.asin(min(1, w / 2 / R));
    return [
      [l, b],
      ...Array.from({ length: n * 2 + 1 }, (_, i) => {
        const a = lp(-f, f, i / n / 2);
        return [o.x + R * sin(a), y0 + R * cos(a)];
      }),
      [r, b],
    ];
  }
  return [[l, b], ...arch(o.x, o.w + 2 * s, o.hs, o.R + s, n), [r, b]];
};
const fill = (M, F, L, d, m, c, x, y) => {
  c = K(c);
  let cx = 0,
    cy = 0;
  for (const p of L) {
    cx += p[0] / L.length;
    cy += p[1] / L.length;
  }
  const N = nv(F, 0, 0, 1);
  for (let i = 0; i < L.length; i++) {
    const a = L[i],
      b = L[(i + 1) % L.length];
    face(M, [P(F, cx, cy, d), P(F, b[0], b[1], d), P(F, a[0], a[1], d)], N, m, c, [
      [cx - x, cy - y],
      [b[0] - x, b[1] - y],
      [a[0] - x, a[1] - y],
    ]);
  }
};
const BARP = (b, D, t) => [
  [-b, D],
  [-b, D + t * 0.55],
  [-b * 0.35, D + t],
  [b * 0.35, D + t],
  [b, D + t * 0.55],
  [b, D],
];
// a light with a cusped head: stone between the arch and three lobes
function cusp(M, F, x, w, hs, R, D, c) {
  const A = arch(x, w, hs, R, 9),
    n = A.length - 1,
    a = w * 0.2,
    I = A.map((p, i) => {
      const t = i / n,
        q = A[max(0, i - 1)],
        e = A[min(n, i + 1)],
        X = e[0] - q[0],
        Y = e[1] - q[1],
        l = hypot(X, Y),
        k = a * (1 - pow(abs(sin(t * PI * 3)), 0.6)) * (i === 0 || i === n ? 0.4 : 1);
      return [p[0] + (Y / l) * k, p[1] - (X / l) * k];
    }),
    N = nv(F, 0, 0, 1);
  for (let i = 0; i < n; i++)
    face(
      M,
      [P(F, ...A[i], D + 0.05), P(F, ...A[i + 1], D + 0.05), P(F, ...I[i + 1], D + 0.05), P(F, ...I[i], D + 0.05)],
      N,
      stone,
      c,
    );
  sweep(
    M,
    F,
    I,
    [
      [0, D],
      [0, D + 0.05],
    ],
    stone,
    c,
  );
}
export function tracery(M, F, x, w, hs, R, n, h0, D, c, b = 0.05) {
  const A = (q) => sweep(M, F, q, BARP(b, D, 0.11), stone, c);
  if (n === 1) return cusp(M, F, x, w, hs, R, D, c);
  const vb = (X, t, k = b) => box(M, F, X - k, X + k, h0, t, D, D + 0.1, stone, c);
  if (n === 3) {
    const s = w / 3,
      r = (R / w) * s;
    for (const i of [-1, 0, 1]) {
      const e = hs + (i ? 0 : rise(w, R) * 0.3);
      A(arch(x + i * s, s, e, r, 6));
      cusp(M, F, x + i * s, s, e, r, D, c);
    }
    for (const i of [-0.5, 0.5]) vb(x + i * s, hs + rise(w, R) * 0.3);
    return;
  }
  const s = w / 2,
    r = (R / w) * s;
  for (const i of [-1, 1]) {
    A(arch(x + (i * s) / 2, s, hs, r, 7));
    tracery(M, F, x + (i * s) / 2, s, hs, r, n / 2, h0, D, c, b * 0.82);
  }
  vb(x, hs + 0.02, b * 1.15); // the circle that just fits between the two arches and the big one
  let y0 = hs + 0.1,
    y1 = hs + rise(w, R),
    best = [0, y0];
  const cl = [x - w / 2 + R, hs],
    cs = [x - r, hs];
  for (let i = 0; i < 40; i++) {
    const y = lp(y0, y1, i / 40),
      q = min(R - hypot(x - cl[0], y - cl[1]), hypot(x - cs[0], y - cs[1]) - r);
    if (q > best[0]) best = [q, y];
  }
  const [q, y] = best;
  if (q > 0.1) {
    sweep(M, F, circle(x, y, q - b * 0.4, 24), BARP(b, D, 0.11), stone, c, true);
    foils(M, F, x, y, q - b, n > 2 ? 6 : 4, D, c);
  }
}
// stone disc pierced by a foiled opening
function foils(M, F, x, y, r, k, D, c, rot) {
  const f = foil(x, y, r * 0.97, k, 7, rot),
    N = nv(F, 0, 0, 1),
    n = f.length;
  for (let i = 0; i < n; i++) {
    const a = f[i],
      b = f[(i + 1) % n],
      e = (p) => {
        const l = hypot(p[0] - x, p[1] - y);
        return [x + ((p[0] - x) / l) * r, y + ((p[1] - y) / l) * r];
      };
    face(M, [P(F, ...e(a), D + 0.05), P(F, ...e(b), D + 0.05), P(F, ...b, D + 0.05), P(F, ...a, D + 0.05)], N, stone, c);
  }
  sweep(
    M,
    F,
    f,
    [
      [0, D],
      [0, D + 0.05],
    ],
    stone,
    c,
    true,
  );
}
export function rose(M, F, x, y, r, D, c, n = 12) {
  const h = r * 0.2;
  for (const q of [r - 0.06, r * 0.9]) sweep(M, F, circle(x, y, q, 48), BARP(0.06, D, 0.16), stone, c, true);
  sweep(M, F, circle(x, y, h, 24), BARP(0.07, D, 0.2), stone, c, true);
  foils(M, F, x, y, h - 0.05, 4, D + 0.02, c);
  const t = (a) => [cos(a), sin(a)],
    r1 = r * 0.62,
    hw = r1 * Math.tan(PI / n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * T2,
      [p, q] = t(a),
      [e, g] = t(a + PI / n);
    bar(M, F, [x + p * h, y + q * h, D + 0.06], [x + p * r1, y + q * r1, D + 0.06], 0.1, stone, c);
    const L = [];
    for (let k = 0; k <= 8; k++) {
      const f = PI - (k / 8) * PI,
        s = cos(f) * hw,
        z = r1 + sin(f) * hw * 1.12;
      L.push([x + e * z + g * s, y + g * z - e * s]);
    }
    sweep(M, F, L, BARP(0.05, D, 0.12), stone, c);
    const cx = x + p * r * 0.8,
      cy = y + q * r * 0.8;
    sweep(M, F, circle(cx, cy, r * 0.085, 10), BARP(0.035, D, 0.1), stone, c, true);
  }
}
export const trims = {
  hood: [
    [0, 0],
    [0, 0.07],
    [0.05, 0.1],
    [0.1, 0.16],
    [0.17, 0.16],
    [0.19, 0.1],
    [0.19, 0],
  ],
  thin: [
    [0, 0],
    [0, 0.05],
    [0.06, 0.09],
    [0.1, 0.06],
    [0.1, 0],
  ],
};
export function stop(M, F, x, h, s, c) {
  const p = P(F, x, h, 0.07);
  turn(
    M,
    p[0],
    p[1],
    p[2],
    [
      [0.001, -s * 1.3],
      [s * 0.5, -s],
      [s * 0.7, -s * 0.5],
      [s, -s * 0.1],
      [s * 1.1, 0.02],
      [s * 0.8, s * 0.25],
      [0.001, s * 0.3],
    ],
    8,
    stone,
    c,
  );
}

// everything that sits in one opening
export function fit(M, F, o, S) {
  const hi = M.hi,
    n = hi ? (o.w > 2.4 || o.c ? 12 : 7) : 3,
    D = -o.dep,
    I = path(o, 0, n),
    seed = (abs(sin(o.x * 12.9 + (o.h0 ?? o.y) * 7.7 + F.o[0] + F.o[2])) * 43.7) % 1,
    cl = !!o.c,
    wm = o.wm ?? S.m,
    wc = o.wc ?? S.c;
  if (o.ord && hi) {
    const k = o.ord,
      sx = o.s / k,
      sd = o.dep / k,
      pr = [];
    for (let i = 0; i < k; i++) {
      const a = i * sx,
        d = D + i * sd;
      pr.push([a, d], [a, d + sd * 0.45]);
      for (let j = 0; j <= 4; j++) {
        const t = PI * 0.9 - (j / 4) * PI * 1.1;
        pr.push([a + sx * 0.45 + cos(t) * sx * 0.3, d + sd * 0.62 + sin(t) * sd * 0.3]);
      }
    }
    pr.push([o.s, 0]);
    const A = I.slice(1, -1);
    sweep(M, F, A, pr, S.am ?? wm, S.ac ?? wc);
    const J = [[0, D]];
    for (let i = 0; i < k; i++) J.push([i * sx, D + (i + 1) * sd], [(i + 1) * sx, D + (i + 1) * sd]);
    sweep(M, F, I.slice(0, 2), J, wm, wc);
    sweep(M, F, I.slice(-2), J, wm, wc);
    for (let i = 0; i < k; i++)
      for (const e of [-1, 1]) {
        const p = P(F, o.x + e * (o.w / 2 + i * sx + sx * 0.42), o.h0, D + (i + 1) * sd + 0.02),
          H = o.hs - o.h0,
          q = min(0.075, sx * 0.34);
        turn(
          M,
          p[0],
          p[1],
          p[2],
          [
            [q * 1.9, 0, 1],
            [q * 1.9, 0.12, 1],
            [q * 1.4, 0.18],
            [q * 1.6, 0.24],
            [q, 0.3],
            [q, H - 0.3],
            [q * 1.5, H - 0.27],
            [q, H - 0.23],
            [q * 1.2, H - 0.12],
            [q * 2, H - 0.05],
            [q * 2.1, H],
          ],
          8,
          stone,
          S.t,
        );
      }
  } else if (cl)
    sweep(
      M,
      F,
      I,
      hi
        ? [
            [0, D],
            [0, D * 0.7],
            [o.s * 0.35, D * 0.5],
            [o.s * 0.5, D * 0.5],
            [o.s * 0.75, D * 0.2],
            [o.s, 0],
          ]
        : [
            [0, D],
            [o.s, 0],
          ],
      wm,
      wc,
      true,
    );
  else
    sweep(
      M,
      F,
      I,
      hi && o.w > 0.7
        ? [
            [0, D],
            [0, D * 0.72],
            [o.s * 0.5, D * 0.4],
            [o.s * 0.62, D * 0.4],
            [o.s, 0],
          ]
        : [
            [0, D],
            [o.s, 0],
          ],
      wm,
      wc,
    );
  if (!cl) {
    const a = o.x - o.w / 2,
      b = o.x + o.w / 2,
      dr = o.door ? 0 : 0.14;
    face(
      M,
      [P(F, a, o.h0, D), P(F, b, o.h0, D), P(F, b + o.s, o.h0 - dr, 0), P(F, a - o.s, o.h0 - dr, 0)],
      nv(F, 0, 1, 0.3),
      stone,
      o.door ? '#a9a398' : S.t,
    );
    if (!o.door && !o.nosill) {
      const q = [
        [o.h0 - dr - 0.16, 0],
        [o.h0 - dr - 0.13, 0.1],
        [o.h0 - dr - 0.03, 0.12],
        [o.h0 - dr, 0],
      ];
      for (let i = 0; i < 3; i++)
        face(
          M,
          [
            P(F, a - o.s - 0.08, ...q[i]),
            P(F, b + o.s + 0.08, ...q[i]),
            P(F, b + o.s + 0.08, ...q[i + 1]),
            P(F, a - o.s - 0.08, ...q[i + 1]),
          ],
          nv(F, 0, q[i][1] - q[i + 1][1], q[i + 1][0] - q[i][0]),
          stone,
          S.t,
        );
    }
  }
  if (o.blind) fill(M, F, I, D, wm, wc, 0, 0);
  else if (o.louv) {
    fill(M, F, I, D - 0.35, plain, '#14130f', 0, 0);
    const hw = (h) => (h < o.hs ? o.w / 2 : max(0, sqrt(max(0, o.R ** 2 - (h - o.hs) ** 2)) - (o.R - o.w / 2))),
      st = hi ? 0.24 : 0.5,
      c = K(o.lc || S.sash);
    for (let h = o.h0 + 0.06; h < o.h1 - 0.15; h += st) {
      const w = hw(h + st * 0.5) - 0.02;
      if (w < 0.05) continue;
      face(
        M,
        [
          P(F, o.x - w, h, D + 0.1),
          P(F, o.x + w, h, D + 0.1),
          P(F, o.x + w, h + st * 0.8, D - 0.12),
          P(F, o.x - w, h + st * 0.8, D - 0.12),
        ],
        nv(F, 0, 0.6, 1),
        paint,
        c,
      );
      if (hi)
        face(
          M,
          [
            P(F, o.x - w, h - 0.03, D + 0.1),
            P(F, o.x + w, h - 0.03, D + 0.1),
            P(F, o.x + w, h, D + 0.1),
            P(F, o.x - w, h, D + 0.1),
          ],
          nv(F, 0, 0, 1),
          paint,
          c,
        );
    }
    sweep(
      M,
      F,
      I,
      [
        [-0.07, D],
        [-0.07, D + 0.12],
        [0, D + 0.12],
      ],
      paint,
      S.sash,
    );
    if (o.n > 1) box(M, F, o.x - 0.04, o.x + 0.04, o.h0, o.h1 - 0.1, D, D + 0.13, paint, S.sash);
  } else if (o.door) door(M, F, o, S, I, D);
  else {
    fill(M, F, I, D, G.stained, [pow(seed, 1), o.tint ?? S.tint ?? 0.5, o.c ? 0.9 : 0.1], o.x, o.y ?? o.h0);
    if (o.c && o.rose) rose(M, F, o.x, o.y, o.r, D, S.tr, hi ? 12 : 8);
    else if (o.c) {
      sweep(M, F, I, BARP(0.07, D, 0.1), stone, S.tr, true);
      if (hi) foils(M, F, o.x, o.y, o.r - 0.04, o.k || 4, D, S.tr);
    } else {
      sweep(
        M,
        F,
        I,
        [
          [-0.07, D],
          [-0.07, D + 0.1],
          [0, D + 0.1],
        ],
        S.tm ?? stone,
        S.tr,
      );
      if (hi && o.t !== 'rect' && o.t !== 'seg') tracery(M, F, o.x, o.w - 0.1, o.hs, o.R - 0.05, o.n || 1, o.h0, D, S.tr);
      else if ((o.n || 1) > 1)
        for (let i = 1; i < o.n; i++) {
          const x = o.x - o.w / 2 + (o.w * i) / o.n;
          box(
            M,
            F,
            x - 0.05,
            x + 0.05,
            o.h0,
            o.t ? o.h1 - 0.02 : o.hs + rise(o.w, o.R) * (i * 2 === o.n ? 0.6 : 0.3),
            D,
            D + 0.1,
            S.tm ?? stone,
            S.tr,
          );
        }
      if (hi && o.bars)
        for (let h = o.h0 + 0.9; h < o.hs; h += 0.9)
          box(M, F, o.x - o.w / 2, o.x + o.w / 2, h - 0.018, h + 0.018, D, D + 0.04, S.tm ?? iron, S.tr);
    }
  }
  if (o.hood !== 0 && !cl) {
    const L = path(o, o.s + 0.03, n).slice(1, -1);
    if (o.t === 'rect') {
      const e = o.s + 0.06,
        a = o.x - o.w / 2 - e,
        b = o.x + o.w / 2 + e;
      sweep(
        M,
        F,
        [
          [a, o.h1 - 0.35],
          [a, o.h1 + e],
          [b, o.h1 + e],
          [b, o.h1 - 0.35],
        ],
        hi ? trims.hood : trims.thin,
        stone,
        S.h ?? S.t,
      );
    } else {
      const d = o.drop ?? 0.0;
      if (d) {
        L.unshift([L[0][0], L[0][1] - d]);
        L.push([L[L.length - 1][0], L[L.length - 1][1] - d]);
      }
      sweep(M, F, L, hi ? (o.big ? trims.hood.map((p) => [p[0] * 1.5, p[1] * 1.4]) : trims.hood) : trims.thin, stone, S.h ?? S.t);
      if (hi) for (const p of [L[0], L[L.length - 1]]) stop(M, F, p[0] + (p[0] < o.x ? -0.09 : 0.09), p[1], 0.13, S.h ?? S.t);
    }
  }
  if (cl && o.hood) sweep(M, F, path(o, o.s + 0.02, n), trims.hood, stone, S.h ?? S.t, true);
}
function door(M, F, o, S, I, D) {
  const c = S.door,
    hi = M.hi,
    b = o.w / 2 - 0.02,
    hh = o.hs - 0.05;
  fill(M, F, I, D, paint, c, 0, 0);
  if (!hi) return;
  box(M, F, o.x - 0.035, o.x + 0.035, o.h0, o.h1 - 0.06, D, D + 0.05, paint, c);
  sweep(
    M,
    F,
    I,
    [
      [-0.09, D],
      [-0.09, D + 0.06],
      [0, D + 0.06],
    ],
    paint,
    c,
  );
  box(M, F, o.x - b, o.x + b, hh - 0.06, hh + 0.08, D, D + 0.05, paint, c);
  const H = hh - o.h0;
  for (const e of [-1, 1]) {
    const a = e < 0 ? o.x - b + 0.13 : o.x + 0.1,
      w = b - 0.23;
    for (let i = 0; i < 3; i++)
      for (const [y0, y1] of [
        [0.08, 0.32],
        [0.38, 0.94],
      ])
        HI.panel(
          M,
          F,
          a + (w * i) / 3 + 0.03,
          a + (w * (i + 1)) / 3 - 0.03,
          o.h0 + H * y0,
          o.h0 + H * y1,
          D + 0.012,
          paint,
          c,
          0.04,
          0.016,
        );
    const x = o.x + e * b * 0.47,
      q = min(b * 0.34, (o.h1 - hh) * 0.3);
    sweep(M, F, circle(x, hh + 0.14 + q, q, 18), BARP(0.035, D, 0.07), paint, c, true);
    foils(M, F, x, hh + 0.14 + q, q - 0.02, 4, D + 0.005, c);
    for (const h of [0.24, 0.8]) {
      pipe(
        M,
        [
          [0, 0.9],
          [0.35, 1],
          [0.62, 0.8],
          [0.8, 0.4],
        ].map(([t, k]) => [...P(F, o.x + e * (b - 0.06 - (b - 0.2) * t), o.h0 + H * h, D + 0.045), 0.028 * k]),
        5,
        iron,
        '#17181a',
      );
    }
    const r = P(F, o.x + e * 0.17, o.h0 + 1.08, D + 0.06);
    turn(
      M,
      r[0],
      r[1],
      r[2],
      [
        [0.001, -0.05],
        [0.05, 0],
        [0.001, 0.05],
      ],
      8,
      G.brass,
      '#a5803e',
    );
    pipe(
      M,
      Array.from({ length: 11 }, (_, i) => {
        const t = (i / 10) * T2;
        return [...P(F, o.x + e * 0.17 + sin(t) * 0.075, o.h0 + 1 - cos(t) * 0.075, D + 0.085), 0.012];
      }),
      5,
      G.brass,
      '#a5803e',
    );
  }
}
// a wall: plate, holes, and what goes in them
export function wallG(M, F, O, ops, S, d = 0) {
  if (d) F = out(F, d);
  const n = (q) => (M.hi ? (q.w > 2.4 || q.c ? 12 : 7) : 3);
  plate(
    M,
    F,
    O,
    ops.map((q) => {
      const L = path(q, q.s, n(q), q.door || q.c ? 0 : 0.14);
      return L;
    }),
    S.m,
    S.c,
  );
  for (const o of ops) if (!o.cut) fit(M, F, o, S);
}
export const rect = (a, b, h0, h1) => [
  [a, h0],
  [b, h0],
  [b, h1],
  [a, h1],
];

// ---- string courses, gables, gablets
export const course = (M, F, a, b, h, S, k = 1) =>
  HI.mould(
    M,
    F,
    a,
    b,
    h,
    M.hi
      ? [
          [0, 0],
          [0.05 * k, 0],
          [0.1 * k, 0.05 * k],
          [0.16 * k, 0.07 * k],
          [0.17 * k, 0.13 * k],
          [0.12 * k, 0.17 * k],
          [0, 0.3 * k],
        ]
      : [
          [0, 0],
          [0.16 * k, 0.06 * k],
          [0.16 * k, 0.13 * k],
          [0, 0.3 * k],
        ],
    stone,
    S.t,
  );
export function rake(M, F, L, S, d0 = -0.3, d1 = 0.16, k = 1) {
  sweep(
    M,
    F,
    L,
    M.hi
      ? [
          [-0.17 * k, d0],
          [-0.17 * k, d1 - 0.08],
          [-0.1 * k, d1 - 0.02],
          [-0.02, d1],
          [0.1 * k, d1],
          [0.17 * k, d1 - 0.07],
          [0.17 * k, d0],
        ]
      : [
          [-0.17 * k, d0],
          [-0.17 * k, d1],
          [0.17 * k, d1],
          [0.17 * k, d0],
        ],
    stone,
    S.t,
  );
  const N = nv(F, 0, 0, -1);
  for (let i = 0; i < L.length - 1; i++) {
    const a = L[i],
      b = L[i + 1],
      x = b[0] - a[0],
      y = b[1] - a[1],
      l = hypot(x, y),
      p = (-y / l) * 0.17 * k,
      q = (x / l) * 0.17 * k;
    face(
      M,
      [P(F, a[0] - p, a[1] - q, d0), P(F, b[0] - p, b[1] - q, d0), P(F, b[0] + p, b[1] + q, d0), P(F, a[0] + p, a[1] + q, d0)],
      N,
      stone,
      S.t,
    );
  }
}
export function cross(M, F, x, h, s, c, m = stone, d = 0) {
  const p = P(F, x, h, d),
    B = (a, b, e) => bar(M, F, a, b, e, m, c);
  turn(
    M,
    p[0],
    p[1],
    p[2],
    [
      [s * 0.2, 0],
      [s * 0.13, s * 0.1],
      [s * 0.2, s * 0.16],
      [s * 0.08, s * 0.24],
    ],
    8,
    m,
    c,
  );
  B([x, h + s * 0.2, d], [x, h + s * 1.2, d], s * 0.1);
  B([x - s * 0.36, h + s * 0.82, d], [x + s * 0.36, h + s * 0.82, d], s * 0.1);
  if (!M.hi) return;
  for (const [a, b] of [
    [0, 1.2],
    [-0.38, 0.82],
    [0.38, 0.82],
  ])
    for (const [q, w] of [
      [0, 0.06],
      [-0.07, -0.03],
      [0.07, -0.03],
    ]) {
      const [X, Y] = a ? [Math.sign(a) * w, q] : [q, w],
        z = P(F, x + s * (a + X), h + s * (b + Y), d),
        r = s * 0.075;
      turn(
        M,
        z[0],
        z[1],
        z[2],
        [
          [0.001, -r],
          [r * 0.75, -r * 0.66],
          [r, 0],
          [r * 0.75, r * 0.66],
          [0.001, r],
        ],
        7,
        m,
        c,
      );
    }
  sweep(
    M,
    F,
    circle(x, h + s * 0.82, s * 0.2, 16),
    [
      [-0.03 * s, d - 0.03 * s],
      [-0.03 * s, d + 0.03 * s],
      [0.03 * s, d + 0.03 * s],
      [0.03 * s, d - 0.03 * s],
      [-0.03 * s, d - 0.03 * s],
    ],
    m,
    c,
    true,
  );
}
export const finial = (M, x, y, z, s, c, m = stone) =>
  turn(
    M,
    x,
    y,
    z,
    M.hi
      ? [
          [s * 0.16, 0],
          [s * 0.12, s * 0.2],
          [s * 0.34, s * 0.3],
          [s * 0.36, s * 0.38],
          [s * 0.14, s * 0.46],
          [s * 0.12, s * 0.6],
          [s * 0.27, s * 0.7],
          [s * 0.3, s * 0.82],
          [s * 0.16, s * 0.92],
          [0.001, s * 1.1],
        ]
      : [
          [s * 0.16, 0],
          [s * 0.34, s * 0.5],
          [0.001, s * 1.1],
        ],
    M.hi ? 8 : 4,
    m,
    c,
  );
export const disc = (M, F, x, h, r, S, k = 3) => {
  fill(M, F, circle(x, h, r, 16), 0.012, stone, S.t, 0, 0);
  if (!M.hi) return;
  sweep(
    M,
    F,
    circle(x, h, r, 20),
    [
      [-0.05, 0],
      [-0.05, 0.05],
      [0.04, 0.05],
      [0.04, 0],
    ],
    stone,
    S.t,
    true,
  );
  sweep(
    M,
    F,
    foil(x, h, r * 0.72, k, 6),
    [
      [-0.02, 0.012],
      [-0.02, 0.04],
      [0.02, 0.04],
      [0.02, 0.012],
    ],
    stone,
    S.t,
    true,
  );
};
// square block finished with a small gable on each side
export function gabled(M, x, z, w, h0, h1, r, S, o = {}) {
  const v = -z,
    C = [
      [x - w, v - w],
      [x + w, v - w],
      [x + w, v + w],
      [x - w, v + w],
    ];
  for (let i = 0; i < 4; i++) {
    const F = seg(...C[i], ...C[(i + 1) % 4]),
      L = F.L;
    plate(
      M,
      F,
      r
        ? [
            [0, h0],
            [L, h0],
            [L, h1],
            [L / 2, h1 + r],
            [0, h1],
          ]
        : rect(0, L, h0, h1),
      [],
      S.m,
      S.c,
    );
    if (!r) continue;
    const a = P(F, 0, h1, 0),
      b = P(F, L, h1, 0),
      e = P(F, L / 2, h1 + r, 0),
      g = [x, h1 + r, z];
    up(M, [a, e, g], stone, S.t);
    up(M, [e, b, g], stone, S.t);
    const k = min(1, w * 0.9);
    rake(
      M,
      F,
      [
        [-0.08, h1 - 0.08],
        [L / 2, h1 + r],
        [L + 0.08, h1 - 0.08],
      ],
      S,
      -0.06,
      0.13,
      k * 0.8,
    );
    course(M, F, 0, L, h1 - 0.5 * k, S, 0.7 * k);
    if (o.disc && w > 0.5) disc(M, F, L / 2, h1 + r * 0.3, w * 0.24, S);
    if (o.fin && M.hi) finial(M, ...P(F, L / 2, h1 + r, 0.04), 0.35 * k, S.t);
  }
}
export function pyramid(M, x, y, z, w, h, n, m, c, rot = 0.5) {
  const L = Array.from({ length: n + 1 }, (_, i) => {
      const a = ((i + rot) / n) * T2;
      return [x + cos(a) * w, y, z + sin(a) * w];
    }),
    s = 2 * w * sin(PI / n);
  for (let i = 0; i < n; i++)
    up(M, [L[i], L[i + 1], [x, y + h, z]], m, c, [
      [0, 0],
      [s, 0],
      [s / 2, h],
    ]);
}
export function pinnacle(M, x, z, w, h0, h1, h2, S, o = {}) {
  gabled(M, x, z, w, h0, h1, w * 1.5, S);
  pyramid(M, x, h1 + w * 0.4, z, w * 1.24, h2 - h1 - w * 0.4, 4, o.m ?? stone, o.c ?? S.t);
  if (M.hi && !o.plain)
    for (let k = 1; k < 5; k++)
      for (let i = 0; i < 4; i++) {
        const a = ((i + 0.5) / 4) * T2,
          t = k / 5.4,
          r = w * 1.24 * (1 - t) + 0.02,
          y = lp(h1 + w * 0.4, h2, t);
        turn(
          M,
          x + cos(a) * r,
          y,
          z + sin(a) * r,
          [
            [0.001, -0.05],
            [0.055, 0],
            [0.06, 0.05],
            [0.001, 0.1],
          ],
          5,
          o.m ?? stone,
          o.c ?? S.t,
        );
      }
  finial(M, x, h2 - 0.1, z, 0.5 * max(0.6, w * 1.6), o.c ?? S.t, o.m ?? stone);
}
// stepped buttress with sloping stone shoulders: st = [[top height, projection], ...] from the ground up
export function buttress(M, F, x, w, st, S, h0 = 0) {
  let y = h0;
  st.forEach(([h, d], i) => {
    const nx = st[i + 1]?.[1] ?? 0,
      r = max(0.3, (d - nx) * 1.5),
      a = x - w / 2,
      b = x + w / 2;
    box(M, F, a, b, y, h, 0, d, S.m, S.c);
    const k = M.hi ? 3 : 1;
    for (let q = 0; q < k; q++) {
      const y0 = h + (r * q) / k,
        y1 = h + (r * (q + 1)) / k,
        d0 = lp(d, nx, q / k) + 0.07,
        d1 = lp(d, nx, (q + 1) / k) + 0.02,
        e = 0.05;
      face(
        M,
        [P(F, a - e, y0, d0), P(F, b + e, y0, d0), P(F, b + e, y1, d1), P(F, a - e, y1, d1)],
        nv(F, 0, d0 - d1, y1 - y0),
        stone,
        S.t,
      );
      for (const [X, s] of [
        [a - e, -1],
        [b + e, 1],
      ])
        face(M, [P(F, X, y0, 0), P(F, X, y0, d0), P(F, X, y1, d1), P(F, X, y1, 0)], nv(F, s, 0, 0), stone, S.t);
      face(M, [P(F, a - e, y0, 0), P(F, b + e, y0, 0), P(F, b + e, y0, d0), P(F, a - e, y0, d0)], nv(F, 0, -1, 0), stone, S.t);
    }
    y = h + 0.02;
  });
}
// small arches hung under an eave
export function corbels(M, F, a, b, h, s, S, k = 0.42) {
  const n = max(1, round((b - a) / s)),
    w = (b - a) / n;
  box(M, F, a, b, h, h + 0.16, 0, 0.16, stone, S.t);
  if (!M.hi) {
    box(M, F, a, b, h - k * 0.6, h, 0, 0.08, stone, S.t);
    return;
  }
  const q = w * 0.32;
  for (let i = 0; i < n; i++) {
    const x = a + w * (i + 0.5);
    plate(
      M,
      out(F, 0.12),
      [
        [x - w / 2, h],
        [x - w / 2, h - k],
        [x - w / 2 + w * 0.16, h - k],
        [x - w / 2 + w * 0.18, h - k * 0.5],
        [x, h - k * 0.16],
        [x + w / 2 - w * 0.18, h - k * 0.5],
        [x + w / 2 - w * 0.16, h - k],
        [x + w / 2, h - k],
        [x + w / 2, h],
      ],
      [],
      stone,
      S.t,
    );
    box(M, F, x - w / 2 - w * 0.16, x - w / 2 + w * 0.16, h - k, h - k + 0.05, 0, 0.13, stone, S.t);
    for (const e of [-1, 1])
      face(
        M,
        [
          P(F, x + e * w * 0.32, h - k * 0.5, 0),
          P(F, x + e * w * 0.32, h - k * 0.5, 0.12),
          P(F, x, h - k * 0.16, 0.12),
          P(F, x, h - k * 0.16, 0),
        ],
        nv(F, -e, -1, 0),
        stone,
        S.t,
      );
  }
}
export function battlement(M, F, a, b, h, S, w = 0.7, t = 0.35) {
  const n = max(1, round((b - a) / (w * 2))),
    s = (b - a) / n;
  box(M, F, a, b, h, h + 0.45, -t, 0, S.m, S.c, true);
  for (let i = 0; i < n; i++) {
    const x = a + s * i + s * 0.25;
    box(M, F, x, x + s * 0.5, h + 0.45, h + 1, -t, 0, S.m, S.c, true);
    box(M, F, x - 0.04, x + s * 0.5 + 0.04, h + 1, h + 1.1, -t - 0.05, 0.06, stone, S.t, true);
  }
  if (M.hi) course(M, F, a, b, h - 0.15, S);
}

// ---- many-sided work
export const ngon = (u, v, r, n = 8, y = 0) => {
  const p = (i) => {
    const a = ((i - 0.5) / n) * T2;
    return [u + (cos(a) * r) / cos(PI / n), v + (sin(a) * r) / cos(PI / n)];
  };
  return Array.from({ length: n }, (_, i) => seg(...p(i), ...p(i + 1), y));
};
export function spire(M, u, v, r, h0, h1, m, c, o = {}) {
  const n = o.n || 8,
    R = r / cos(PI / n),
    hi = M.hi,
    st = hi ? o.st || 6 : 1,
    q = (i, t) => {
      const a = ((i - 0.5) / n) * T2,
        w = lp(R, o.tip ?? 0.07, t);
      return [u + cos(a) * w, lp(h0, h1, t), -v - sin(a) * w];
    },
    s = 2 * r * Math.tan(PI / n),
    l = hypot(h1 - h0, r);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < st; k++) {
      const a = k / st,
        b = (k + 1) / st;
      up(M, [q(i, a), q(i + 1, a), q(i + 1, b), q(i, b)], m, c, [
        [(-s / 2) * (1 - a), l * a],
        [(s / 2) * (1 - a), l * a],
        [(s / 2) * (1 - b), l * b],
        [(-s / 2) * (1 - b), l * b],
      ]);
    }
  if (o.rib)
    for (let i = 0; i < n; i++) {
      const L = [0, 0.5, 1].map((t) => [...q(i, t), lp(o.rw || 0.09, 0.035, t)]);
      pipe(M, L, hi ? 6 : 3, copper, o.rib);
    }
}
// louvred dormer standing on a spire face
export function lucarne(M, u, v, r, h0, h1, y, a, w, h, S, o = {}) {
  const t = (y - h0) / (h1 - h0),
    R = r * (1 - t),
    dx = cos(a),
    dv = sin(a),
    rt = r * (1 - (y + h - h0) / (h1 - h0)),
    f = R + 0.18,
    F = seg(u + dx * f + (dv * w) / 2, v + dv * f - (dx * w) / 2, u + dx * f - (dv * w) / 2, v + dv * f + (dx * w) / 2, y),
    c = o.c,
    m = o.m ?? copper,
    D = f - rt;
  const q = op({ x: w / 2, w: w * 0.58, h0: 0.1, h1: h * 0.8, louv: 1, s: 0.05, dep: 0.1, hood: 0, nosill: 1, lc: o.lc || c });
  wallG(
    M,
    F,
    [
      [0, 0],
      [w, 0],
      [w, h * 0.72],
      [w / 2, h * 1.02],
      [0, h * 0.72],
    ],
    [q],
    { ...S, m, c, t: c, sash: o.sash || c },
  );
  for (const [x, s] of [
    [0, -1],
    [w, 1],
  ])
    face(M, [P(F, x, 0, 0), P(F, x, h * 0.72, 0), P(F, x, h * 0.72, -D), P(F, x, 0, -D)], nv(F, s, 0, 0), m, c);
  const tp = h * (o.tall ? 1.25 : 1.02);
  for (const s of [0, w])
    up(
      M,
      [
        P(F, s ? s + 0.06 : -0.06, h * 0.7, 0.07),
        P(F, w / 2, tp, o.tall ? -w * 0.4 : 0.07),
        P(F, w / 2, tp, -D),
        P(F, s, h * 0.7, -D),
      ],
      m,
      c,
    );
  if (o.tall) {
    const p = P(F, w / 2, 0, -w * 0.3);
    pyramid(M, p[0], y + h * 0.74, p[2], w * 0.62, h * 0.85, 4, m, c);
    finial(M, p[0], y + h * 1.55, p[2], 0.3, c, copper);
  } else
    rake(
      M,
      F,
      [
        [-0.1, h * 0.69],
        [w / 2, h * 1.02],
        [w + 0.1, h * 0.69],
      ],
      { ...S, t: o.sash || c },
      -0.1,
      0.1,
      0.45,
    );
}

// ---- roofs and ground
export function roof(M, q, m, c) {
  const l = hypot(q[1][0] - q[0][0], q[1][2] - q[0][2]),
    s = hypot(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]);
  up(M, q, m, c, [
    [0, 0],
    [l, 0],
    [l, s],
    [0, s],
  ]);
}
export const Q = (u, h, v) => [u, h, -v];
export function cresting(M, a, b, c, hi, k = 0.32) {
  const L = hypot(b[0] - a[0], b[2] - a[2]),
    n = max(1, round(L / 0.34)),
    at = (t) => [0, 1, 2].map((i) => lp(a[i], b[i], t));
  pipe(
    M,
    [
      [...a, 0.06],
      [...b, 0.06],
    ],
    5,
    iron,
    c,
  );
  if (!hi) return;
  for (let i = 0; i <= n; i++) {
    const p = at(i / n);
    bar(M, F0, [p[0], p[1], p[2]], [p[0], p[1] + k * (i % 2 ? 0.7 : 1.15), p[2]], 0.03, iron, c);
    if (!(i % 2))
      turn(
        M,
        p[0],
        p[1] + k * 1.1,
        p[2],
        [
          [0.001, 0],
          [0.05, 0.05],
          [0.001, 0.16],
        ],
        4,
        iron,
        c,
      );
  }
  const p = at(0),
    q = at(1);
  pipe(
    M,
    [
      [p[0], p[1] + k * 0.6, p[2], 0.015],
      [q[0], q[1] + k * 0.6, q[2], 0.015],
    ],
    4,
    iron,
    c,
  );
}
export function steps(M, F, a0, a1, h0, h1, d0, S, t = 0.33) {
  const n = max(1, round((h1 - h0) / 0.16)),
    r = (h1 - h0) / n;
  for (let i = 0; i < n; i++)
    box(M, F, a0, a1, i ? h0 + r * i : h0 - 0.3, h0 + r * (i + 1), d0, d0 + t * (n - i), stone, S.st || '#a7a49c');
  return t * n;
}
export function hedge(M, F, a0, a1, w, h, d) {
  const n = max(4, round((a1 - a0) / 0.22)),
    R = [];
  for (let i = 0; i <= n; i++) {
    const a = lp(a0, a1, i / n),
      e = i === 0 || i === n ? 0.82 : 1;
    R.push(
      [
        [0, 0],
        [0.02, 0.3],
        [0, 0.75],
        [0.12, 0.95],
        [0.5, 1.02],
        [0.88, 0.95],
        [1, 0.75],
        [0.98, 0.3],
        [1, 0],
      ].map(([x, y], j) => {
        const s = 1 + 0.06 * sin(a * 5 + j * 2) + 0.04 * sin(a * 13 + j);
        return P(F, a, h * y * (j && j < 8 ? s : 1) * e, d + w * (0.5 + (x - 0.5) * s * e));
      }),
    );
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 8; j++) {
      const q = [R[i][j], R[i + 1][j], R[i + 1][j + 1], R[i][j + 1]],
        y = (j + 0.5) / 8,
        N = nv(F, 0, sin(y * PI) * 1.4 - 0.1, -cos(y * PI));
      face(M, q, N, G.leaf, '#3f5f2b', [
        [i * 0.2, j * 0.2],
        [i * 0.2 + 0.2, j * 0.2],
        [i * 0.2 + 0.2, j * 0.2 + 0.2],
        [i * 0.2, j * 0.2 + 0.2],
      ]);
    }
  for (const [i, s] of [
    [0, -1],
    [n, 1],
  ])
    face(
      M,
      R[i],
      nv(F, s, 0, 0),
      G.leaf,
      '#3f5f2b',
      R[i].map((_, j) => [j * 0.2, 0]),
    );
}
export function spout(M, F, x, h0, h1, c) {
  pipe(
    M,
    [
      [...P(F, x, h0, 0.1), 0.05],
      [...P(F, x, h1, 0.1), 0.05],
    ],
    7,
    paint,
    c,
  );
  box(M, F, x - 0.13, x + 0.13, h1 - 0.1, h1 + 0.2, 0, 0.24, paint, c);
}

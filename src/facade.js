// The buildings you are standing next to: mouldings swept from real profiles, sashes with panes and putty lines,
// panelled doors, scroll brackets, turned columns, cast-iron rails. Fills the hooks that arch.js leaves open.
import { HI, MAT, Mesh, col, at as P, box, bar, headY, headRise } from './arch.js';
const { sin, cos, PI, min, max, abs, hypot, sqrt, pow, round, ceil, atan2 } = Math,
  lp = (a, b, t) => a + (b - a) * t,
  T2 = PI * 2,
  K = (c) => (typeof c === 'string' ? col(c) : c);
export const X = { filigree: 17, leaf: 18, lamp: 19, lattice: 20, brass: 21 };
const { plain, glass, stone, iron, slate, paint, copper, win, wood, brick, stucco } = MAT,
  TRIM = '#efe9dc',
  IRON = '#1a201f',
  BR = X.brass;
const nv = (F, a, h, d) => {
  const x = F.a[0] * a + F.n[0] * d,
    z = F.a[2] * a + F.n[2] * d,
    l = hypot(x, h, z) || 1;
  return [x / l, h / l, z / l];
};
// two triangles, points given counter-clockwise from outside; n = one normal or four
const quad = (M, a, b, c, d, n, m, k, u) => {
  const N = Array.isArray(n[0]) ? n : [n, n, n, n],
    q = [a, b, c, d];
  for (const i of [0, 1, 2, 0, 2, 3]) M.v(q[i], N[i], k, u ? u[i] : [0, 0], m);
};
// normals along an open line of [x, y] points, creases kept past 40 degrees; the outside is to the right of travel
const norms = (p) => {
  const s = [];
  for (let i = 0; i < p.length - 1; i++) {
    const x = p[i + 1][0] - p[i][0],
      y = p[i + 1][1] - p[i][1],
      l = hypot(x, y) || 1;
    s.push([y / l, -x / l]);
  }
  return s.map((n, i) => {
    const f = (a, b) => {
      if (!b || a[0] * b[0] + a[1] * b[1] < 0.72) return a;
      const x = a[0] + b[0],
        y = a[1] + b[1],
        l = hypot(x, y);
      return [x / l, y / l];
    };
    return [f(n, s[i - 1]), f(n, s[i + 1])];
  });
};
const PR = {
  crown: (D, H) => [
    [0, 0],
    [0.1 * D, 0],
    [0.1 * D, 0.07 * H],
    [0.16 * D, 0.1 * H],
    [0.22 * D, 0.2 * H],
    [0.27 * D, 0.34 * H],
    [0.36 * D, 0.47 * H],
    [0.52 * D, 0.57 * H],
    [0.7 * D, 0.64 * H],
    [0.84 * D, 0.7 * H],
    [0.88 * D, 0.8 * H],
    [D, 0.8 * H],
    [D, H],
    [0, H + 0.02],
  ],
  cove: (D, H) => [
    [0, 0],
    [0.12 * D, 0],
    [0.12 * D, 0.1 * H],
    [0.16 * D, 0.34 * H],
    [0.28 * D, 0.58 * H],
    [0.5 * D, 0.76 * H],
    [0.82 * D, 0.84 * H],
    [0.82 * D, 0.9 * H],
    [D, 0.9 * H],
    [D, H],
    [0, H],
  ],
  bead: (D, H) => [
    [0, 0],
    [0.35 * D, 0],
    [0.35 * D, 0.16 * H],
    [0.8 * D, 0.22 * H],
    [D, 0.38 * H],
    [D, 0.56 * H],
    [0.8 * D, 0.72 * H],
    [0.35 * D, 0.78 * H],
    [0.35 * D, H],
    [0, H],
  ],
  sill: (D, H) => [
    [0, 0],
    [0.7 * D, 0],
    [0.7 * D, 0.14 * H],
    [0.93 * D, 0.2 * H],
    [D, 0.34 * H],
    [D, 0.66 * H],
    [0.93 * D, 0.78 * H],
    [0, H],
  ],
  base: (D, H) => [
    [0, 0],
    [D, 0],
    [D, 0.55 * H],
    [0.94 * D, 0.62 * H],
    [0.72 * D, 0.7 * H],
    [0.6 * D, 0.82 * H],
    [0.4 * D, 0.88 * H],
    [0.4 * D, H],
    [0, H],
  ],
};
// a moulding running along the wall, with its ends returned
export function mould(M, F, a0, a1, h, pr, m, c, d = 0) {
  c = K(c);
  const N = norms(pr);
  for (let i = 0; i < pr.length - 1; i++) {
    const p = pr[i],
      q = pr[i + 1],
      [n0, n1] = N[i],
      A = nv(F, 0, n0[1], n0[0]),
      B = nv(F, 0, n1[1], n1[0]);
    quad(
      M,
      P(F, a0, h + p[1], d + p[0]),
      P(F, a1, h + p[1], d + p[0]),
      P(F, a1, h + q[1], d + q[0]),
      P(F, a0, h + q[1], d + q[0]),
      [A, A, B, B],
      m,
      c,
      [
        [a0, h + p[1]],
        [a1, h + p[1]],
        [a1, h + q[1]],
        [a0, h + q[1]],
      ],
    );
    if (q[1] - p[1] < 1e-4) continue;
    for (const [x, s] of [
      [a0, -1],
      [a1, 1],
    ]) {
      const w = [
        [x, h + p[1], d + p[0]],
        [x, h + p[1], d],
        [x, h + q[1], d],
        [x, h + q[1], d + q[0]],
      ].map((t) => P(F, ...t));
      quad(M, ...(s > 0 ? w : [w[1], w[0], w[3], w[2]]), nv(F, s, 0, 0), m, c);
    }
  }
}
// the same moulding bent along a curve in the wall plane; pr = [out from the curve, away from the wall]
function bend(M, F, L, pr, m, c) {
  c = K(c);
  const n = L.length,
    t = L.map((p, i) => {
      const a = L[max(0, i - 1)],
        b = L[min(n - 1, i + 1)],
        x = b[0] - a[0],
        y = b[1] - a[1],
        l = hypot(x, y) || 1;
      return [-y / l, x / l];
    }),
    N = norms(pr.map((p) => [p[0], p[1]]));
  const q = (i, p) => P(F, L[i][0] + t[i][0] * p[0], L[i][1] + t[i][1] * p[0], p[1]),
    v = (i, k) => nv(F, t[i][0] * -k[0], t[i][1] * -k[0], -k[1]);
  for (let j = 0; j < pr.length - 1; j++)
    for (let i = 0; i < n - 1; i++)
      quad(
        M,
        q(i, pr[j]),
        q(i + 1, pr[j]),
        q(i + 1, pr[j + 1]),
        q(i, pr[j + 1]),
        [v(i, N[j][0]), v(i + 1, N[j][0]), v(i + 1, N[j][1]), v(i, N[j][1])],
        m,
        c,
      );
}
// block with a chamfered face
function block(M, F, a0, a1, h0, h1, d, m, c, e = 0.02) {
  c = K(c);
  const o = [
      [a0, h0],
      [a1, h0],
      [a1, h1],
      [a0, h1],
    ],
    i = [
      [a0 + e, h0 + e],
      [a1 - e, h0 + e],
      [a1 - e, h1 - e],
      [a0 + e, h1 - e],
    ],
    n = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];
  quad(M, ...i.map((p) => P(F, p[0], p[1], d)), nv(F, 0, 0, 1), m, c, i);
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    quad(M, P(F, ...o[k], d - e), P(F, ...o[j], d - e), P(F, ...i[j], d), P(F, ...i[k], d), nv(F, n[k][0], n[k][1], 1), m, c);
    quad(M, P(F, ...o[k], 0), P(F, ...o[j], 0), P(F, ...o[j], d - e), P(F, ...o[k], d - e), nv(F, n[k][0], n[k][1], 0), m, c);
  }
}
// raised or sunk field with a moulded edge
function panel(M, F, a0, a1, h0, h1, d, m, c, e = 0.035, r = 0.014) {
  c = K(c);
  const R = [
    [0, 0],
    [0.25, r],
    [0.5, r * 0.3],
    [0.5, -r * 0.4],
    [1, r * 0.7],
  ];
  let p = [
    [a0, h0],
    [a1, h0],
    [a1, h1],
    [a0, h1],
  ].map((q) => [...q, d]);
  const n = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  for (let i = 1; i < R.length; i++) {
    const w = R[i][0] * e,
      z = d + R[i][1],
      q = [
        [a0 + w, h0 + w, z],
        [a1 - w, h0 + w, z],
        [a1 - w, h1 - w, z],
        [a0 + w, h1 - w, z],
      ],
      dw = (R[i][0] - R[i - 1][0]) * e,
      dz = R[i][1] - R[i - 1][1];
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      quad(M, P(F, ...p[k]), P(F, ...p[j]), P(F, ...q[j]), P(F, ...q[k]), nv(F, n[k][0] * dz, n[k][1] * dz, dw || 1e-3), m, c);
    }
    p = q;
  }
  quad(M, ...p.map((q) => P(F, ...q)), nv(F, 0, 0, 1), m, c, p);
}
// round section along a polyline of world points
function tube(M, L, r, m, c, n = 6, sq = 1) {
  c = K(c);
  const R = L.map((p, i) => {
    const a = L[max(0, i - 1)],
      b = L[min(L.length - 1, i + 1)],
      t = [0, 1, 2].map((k) => b[k] - a[k]),
      l = hypot(...t) || 1;
    t.forEach((_, k) => (t[k] /= l));
    let u = abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2];
    u = u.map((x, k) => x - t[k] * d);
    const q = hypot(...u);
    u = u.map((x) => x / q);
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]],
      w = Array.isArray(r) ? r[i] : r;
    return Array.from({ length: n + 1 }, (_, j) => {
      const A = (j / n) * T2,
        N = [0, 1, 2].map((k) => u[k] * cos(A) + v[k] * sin(A));
      return [[0, 1, 2].map((k) => p[k] + (u[k] * cos(A) * sq + v[k] * sin(A)) * w), N];
    });
  });
  for (let i = 0; i < R.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = R[i][j],
        b = R[i][j + 1],
        d = R[i + 1][j + 1],
        e = R[i + 1][j];
      quad(M, a[0], b[0], d[0], e[0], [a[1], b[1], d[1], e[1]], m, c);
    }
}
// turned work about a vertical axis; fl = [from, to, count, depth]
function turn(M, x, y, z, pr, n, m, c, fl) {
  c = K(c);
  const N = norms(pr);
  for (let i = 0; i < pr.length - 1; i++) {
    const p = pr[i],
      q = pr[i + 1],
      f = fl && p[1] >= fl[0] - 1e-6 && q[1] <= fl[1] + 1e-6,
      k = f ? fl[2] * 4 : n,
      rad = (r, j) => (f ? r * (1 - fl[3] * [0, 0.75, 1, 0.75][j % 4]) : r),
      na = (j, s) => {
        const a = (j / k) * T2,
          t = f ? [0, 0.55, 0, -0.55][j % 4] : 0;
        const v = [cos(a) - sin(a) * t, 0, sin(a) + cos(a) * t],
          l = hypot(v[0], v[2]);
        return [(v[0] / l) * s[0], s[1], (v[2] / l) * s[0]];
      },
      pt = (r, h, j) => {
        const a = (j / k) * T2,
          w = rad(r, j);
        return [x + cos(a) * w, y + h, z + sin(a) * w];
      };
    for (let j = 0; j < k; j++)
      quad(
        M,
        pt(p[0], p[1], j + 1),
        pt(p[0], p[1], j),
        pt(q[0], q[1], j),
        pt(q[0], q[1], j + 1),
        [na(j + 1, N[i][0]), na(j, N[i][0]), na(j, N[i][1]), na(j + 1, N[i][1])],
        m,
        c,
      );
  }
}
const plinth = (M, x, y, z, w, h, m, c) => box(M, { o: [x, y, z], a: [1, 0, 0], n: [0, 0, 1] }, -w, w, 0, h, -w, w, m, c, true);
// S-shaped console, seen from the side as a scroll
function console_(M, F, x, w, h0, h1, D, m, c) {
  c = K(c);
  const n = 11,
    L = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    L.push([
      D *
        (0.2 +
          0.8 *
            (t < 0.42 ? 0.32 * sin((t / 0.42) * PI) : pow((t - 0.42) / 0.58, 0.62) * (1 - 0.1 * sin(((t - 0.42) / 0.58) * PI)))),
      lp(h0, h1, t),
    ]);
  }
  const N = norms(L),
    a = x - w / 2,
    b = x + w / 2,
    g = w * 0.22;
  for (let i = 0; i < n; i++) {
    const p = L[i],
      q = L[i + 1],
      A = nv(F, 0, N[i][0][1], N[i][0][0]),
      B = nv(F, 0, N[i][1][1], N[i][1][0]),
      s = (u, v, z) =>
        quad(
          M,
          P(F, u, p[1], max(0.005, p[0] - z)),
          P(F, v, p[1], max(0.005, p[0] - z)),
          P(F, v, q[1], max(0.005, q[0] - z)),
          P(F, u, q[1], max(0.005, q[0] - z)),
          [A, A, B, B],
          m,
          c,
        );
    s(a, a + g, 0);
    s(a + g, b - g, 0.014);
    s(b - g, b, 0);
    quad(M, P(F, b, p[1], p[0]), P(F, b, p[1], 0), P(F, b, q[1], 0), P(F, b, q[1], q[0]), nv(F, 1, 0, 0), m, c);
    quad(M, P(F, a, p[1], 0), P(F, a, p[1], p[0]), P(F, a, q[1], q[0]), P(F, a, q[1], 0), nv(F, -1, 0, 0), m, c);
  }
  quad(M, P(F, a, h0, 0), P(F, b, h0, 0), P(F, b, h0, L[0][0]), P(F, a, h0, L[0][0]), nv(F, 0, -1, 0), m, c);
}
const curve = (t, a0, a1, h1, n) => {
  const w = a1 - a0,
    r = headRise(t, w),
    cx = (a0 + a1) / 2;
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = t === 'round' || t === 'hood' ? -cos((i / n) * PI) : -1 + (2 * i) / n;
    return [cx + (x * w) / 2, h1 - r + headY(t, w, x)];
  });
};

// ---- windows
const munt = (M, F, x0, x1, y0, y1, D, c) => {
  const v = y1 - y0 > x1 - x0,
    e = 0.017,
    q = v
      ? [
          [
            [x0, y0, D],
            [(x0 + x1) / 2, y0, D + e],
            [(x0 + x1) / 2, y1, D + e],
            [x0, y1, D],
          ],
          [
            [(x0 + x1) / 2, y0, D + e],
            [x1, y0, D],
            [x1, y1, D],
            [(x0 + x1) / 2, y1, D + e],
          ],
        ]
      : [
          [
            [x0, y0, D],
            [x1, y0, D],
            [x1, (y0 + y1) / 2, D + e],
            [x0, (y0 + y1) / 2, D + e],
          ],
          [
            [x0, (y0 + y1) / 2, D + e],
            [x1, (y0 + y1) / 2, D + e],
            [x1, y1, D],
            [x0, y1, D],
          ],
        ];
  q.forEach((p, i) => {
    const s = i ? 1 : -1;
    quad(M, ...p.map((t) => P(F, ...t)), v ? nv(F, s, 0, 0.8) : nv(F, 0, s, 0.8), paint, c);
  });
};
HI.sash = (M, F, o, yr, lite, r) => {
  const { a0, a1, h0, h1 } = o,
    w = a1 - a0,
    H = h1 - h0,
    D = -0.15,
    rc = K(o.rc || '#cfc6b4'),
    rm = o.rm ?? plain,
    c = K(o.sash || (yr > 1905 ? '#dcd8cb' : '#ebe6da')),
    cv = o.t && headRise(o.t, 1) > 0,
    big = yr >= 1905 || o.base,
    g = [r, 0, H / 8];
  // reveals; an arched head gets its own curved soffit
  const rv = (p, n) =>
    quad(
      M,
      ...p.map((t) => P(F, ...t)),
      n,
      rm,
      rc,
      p.map((t) => [t[2] + t[0], t[1]]),
    );
  rv(
    [
      [a0, h0, 0],
      [a0, h0, D],
      [a0, h1, D],
      [a0, h1, 0],
    ],
    nv(F, 1, 0, 0),
  );
  rv(
    [
      [a1, h0, D],
      [a1, h0, 0],
      [a1, h1, 0],
      [a1, h1, D],
    ],
    nv(F, -1, 0, 0),
  );
  rv(
    [
      [a0, h0, 0],
      [a1, h0, 0],
      [a1, h0, D],
      [a0, h0, D],
    ],
    nv(F, 0, 1, 0),
  );
  const L = cv
    ? curve(o.t, a0, a1, h1, o.t === 'seg' ? 8 : 16)
    : [
        [a0, h1],
        [a1, h1],
      ];
  for (let i = 0; i < L.length - 1; i++) {
    const p = L[i],
      q = L[i + 1],
      n = nv(F, q[1] - p[1], -(q[0] - p[0]), 0);
    rv(
      [
        [p[0], p[1], D],
        [q[0], q[1], D],
        [q[0], q[1], 0],
        [p[0], p[1], 0],
      ],
      n,
    );
  }
  const pane = (x0, x1, y0, y1, d) =>
      quad(M, P(F, x0, y0, d), P(F, x1, y0, d), P(F, x1, y1, d), P(F, x0, y1, d), nv(F, 0, 0, 1), win, g, [
        [(x0 - a0) / w, (y0 - h0) / H],
        [(x1 - a0) / w, (y0 - h0) / H],
        [(x1 - a0) / w, (y1 - h0) / H],
        [(x0 - a0) / w, (y1 - h0) / H],
      ]),
    B = (x0, x1, y0, y1, d0, d1) => box(M, F, x0, x1, y0, y1, d0, d1, paint, c);
  const cf = (y, f) =>
      cv
        ? curve(o.t, a0, a1, h1, 16).reduce((s, p) => (p[1] - f >= y ? [min(s[0], p[0]), max(s[1], p[0])] : s), [9e9, -9e9])
        : [a0, a1],
    topAt = (x) => (cv ? h1 - headRise(o.t, w) + headY(o.t, w, min(1, max(-1, (x - (a0 + a1) / 2) / (w / 2)))) : h1);
  if (o.shop) {
    pane(a0, a1, h0, h1, D);
    const k = K('#26302d'),
      S = (x0, x1, y0, y1, d) => box(M, F, x0, x1, y0, y1, D, D + d, paint, k),
      n = max(1, round(w / 1.5)),
      tr = h0 + H * 0.78;
    S(a0, a0 + 0.05, h0, h1, 0.07);
    S(a1 - 0.05, a1, h0, h1, 0.07);
    S(a0, a1, h0, h0 + 0.09, 0.08);
    S(a0, a1, h1 - 0.06, h1, 0.07);
    S(a0, a1, tr - 0.025, tr + 0.025, 0.06);
    for (let i = 1; i < n; i++) S(a0 + (w * i) / n - 0.02, a0 + (w * i) / n + 0.02, h0, h1, 0.055);
    mould(M, F, a0 - 0.06, a1 + 0.06, h0 - 0.1, PR.sill(0.14, 0.1), paint, k);
    return;
  }
  const f = 0.045,
    s = 0.05,
    m = (h0 + h1) / 2,
    y0 = h0 + f,
    x0 = a0 + f,
    x1 = a1 - f; // box frame, then two sashes in separate planes
  const fr = (d0, d1, t) => {
    const sp = h1 - (cv ? headRise(o.t, w) : 0);
    B(a0, a0 + t, h0, cv ? sp : h1, d0, d1);
    B(a1 - t, a1, h0, cv ? sp : h1, d0, d1);
    if (cv)
      bend(
        M,
        F,
        L,
        [
          [0, d1],
          [-t, d1],
          [-t, d0],
        ]
          .map((p) => [p[0], p[1]])
          .reverse(),
        paint,
        c,
      );
    else B(a0 + t, a1 - t, h1 - t, h1, d0, d1);
  };
  fr(D, D + 0.075, f);
  fr(D + 0.075, D + 0.1, 0.022);
  mould(
    M,
    F,
    a0,
    a1,
    h0,
    [
      [0, 0],
      [0.11, 0],
      [0.115, 0.02],
      [0, 0.05],
    ],
    paint,
    c,
    D,
  );
  const vs = big ? 1 : lite && yr > 1862 ? 2 : yr < 1862 ? 3 : 2,
    hs = yr < 1862 && !big ? 2 : 1,
    half = (b0, b1, d, up) => {
      const t0 = up && cv ? 0 : 1;
      pane(x0, x1, b0, up ? h1 : b1, d);
      B(x0, x0 + s, b0, up && cv ? h1 - headRise(o.t, w) : b1, d, d + 0.034);
      B(x1 - s, x1, b0, up && cv ? h1 - headRise(o.t, w) : b1, d, d + 0.034);
      B(x0 + s, x1 - s, b0, b0 + (up ? 0.036 : 0.075), d, d + 0.034);
      if (t0) B(x0 + s, x1 - s, b1 - (up ? s : 0.036), b1, d, d + 0.034);
      else
        bend(
          M,
          F,
          curve(o.t, x0, x1, h1 - f, 14),
          [
            [0, d + 0.034],
            [-s, d + 0.034],
            [-s, d],
          ].reverse(),
          paint,
          c,
        );
      for (let i = 1; i < vs; i++) {
        const x = lp(x0, x1, i / vs);
        munt(M, F, x - 0.011, x + 0.011, b0 + 0.04, up ? topAt(x) - 0.05 : b1 - 0.02, d, c);
      }
      for (let i = 1; i < hs; i++) {
        const y = lp(b0, up ? (cv ? h1 - headRise(o.t, w) * 0.5 : b1) : b1, i / hs);
        munt(M, F, x0 + s, x1 - s, y - 0.011, y + 0.011, d, c);
      }
    };
  half(m - 0.018, h1 - f, D + 0.036, 1);
  half(y0, m + 0.018, D + 0.001, 0);
  if (o.win) box(M, F, (a0 + a1) / 2 - 0.02, (a0 + a1) / 2 + 0.02, m + 0.018, m + 0.036, D + 0.03, D + 0.06, BR, '#8a6a34');
};
function shutters(M, F, o, k) {
  const { a0, a1, h0, h1 } = o,
    w = (a1 - a0) * 0.52,
    c = K(k.shutc || '#22332e');
  for (const [x, sd] of [
    [a0 - w - 0.03, -1],
    [a1 + 0.03, 1],
  ]) {
    const G = F,
      d = 0.022,
      t = 0.035,
      r = 0.06,
      B = (p, q, y, z, e = t) => box(M, G, p, q, y, z, d, d + e, paint, c);
    B(x, x + r, h0, h1);
    B(x + w - r, x + w, h0, h1);
    const mid = lp(h0, h1, 0.46);
    for (const [y, z] of [
      [h0, h0 + 0.11],
      [mid - 0.05, mid + 0.05],
      [h1 - 0.08, h1],
    ])
      B(x + r, x + w - r, y, z);
    quad(
      M,
      ...[
        [x + r, h0],
        [x + w - r, h0],
        [x + w - r, h1],
        [x + r, h1],
      ].map((p) => P(F, ...p, d + 0.004)),
      nv(F, 0, 0, 1),
      paint,
      c.map((v) => v * 0.35),
    );
    for (const [y0, y1] of [
      [h0 + 0.11, mid - 0.05],
      [mid + 0.05, h1 - 0.08],
    ]) {
      const n = max(2, round((y1 - y0) / 0.062));
      for (let i = 0; i < n; i++) {
        const y = lp(y0, y1, i / n),
          z = lp(y0, y1, (i + 0.92) / n);
        quad(
          M,
          P(F, x + r, y, d + 0.032),
          P(F, x + w - r, y, d + 0.032),
          P(F, x + w - r, z, d + 0.008),
          P(F, x + r, z, d + 0.008),
          nv(F, 0, 0.4, 1),
          paint,
          c,
        );
        quad(
          M,
          P(F, x + r, y, d + 0.008),
          P(F, x + w - r, y, d + 0.008),
          P(F, x + w - r, y, d + 0.032),
          P(F, x + r, y, d + 0.032),
          nv(F, 0, -1, 0),
          paint,
          c,
        );
      }
    }
    B(x + w * 0.5 - 0.006, x + w * 0.5 + 0.006, h0 + 0.14, mid - 0.08, t + 0.01);
    for (const y of [h0 + 0.22, h1 - 0.2]) {
      const e = sd < 0 ? x + w : x;
      box(M, F, min(e, e - sd * -0.16), max(e, e - sd * -0.16), y - 0.012, y + 0.012, d + t, d + t + 0.008, iron, IRON);
    }
    const q = sd < 0 ? x + 0.03 : x + w - 0.03;
    tube(
      M,
      [
        [-0.05, -0.05],
        [-0.015, -0.075],
        [0.012, -0.04],
        [0, 0],
        [-0.012, 0.04],
        [0.015, 0.075],
        [0.05, 0.05],
      ].map((p) => P(F, q + p[0], h0 - 0.03 + p[1], 0.055)),
      0.008,
      iron,
      IRON,
      5,
    );
  }
}
HI.dress = (M, F, o, k) => {
  const { a0, a1, h0, h1 } = o,
    w = a1 - a0,
    c = K(k.trim || TRIM),
    cx = (a0 + a1) / 2;
  mould(M, F, a0 - 0.11, a1 + 0.11, h0 - 0.13, PR.sill(0.13, 0.14), stone, c);
  for (const x of [a0 - 0.05, a1 + 0.05]) block(M, F, x - 0.05, x + 0.05, h0 - 0.24, h0 - 0.13, 0.07, stone, c, 0.015);
  if (k.hd === 'flat') {
    const e = 0.13;
    quad(
      M,
      P(F, a0 - e, h1, 0.045),
      P(F, a1 + e, h1, 0.045),
      P(F, a1 + e, h1 + 0.2, 0.045),
      P(F, a0 - e, h1 + 0.2, 0.045),
      nv(F, 0, 0, 1),
      stone,
      c,
    );
    quad(
      M,
      P(F, a0 - e, h1, 0),
      P(F, a1 + e, h1, 0),
      P(F, a1 + e, h1, 0.045),
      P(F, a0 - e, h1, 0.045),
      nv(F, 0, -1, 0),
      stone,
      c,
    );
    for (const [x, s] of [
      [a0 - e, -1],
      [a1 + e, 1],
    ]) {
      const q = [
        [x, h1, 0.045],
        [x, h1, 0],
        [x, h1 + 0.2, 0],
        [x, h1 + 0.2, 0.045],
      ].map((t) => P(F, ...t));
      quad(M, ...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), nv(F, s, 0, 0), stone, c);
    }
    panel(M, F, a0 - e + 0.04, a1 + e - 0.04, h1 + 0.03, h1 + 0.17, 0.046, stone, c, 0.03, 0.01);
    mould(M, F, a0 - e - 0.02, a1 + e + 0.02, h1 + 0.19, PR.cove(0.11, 0.075), stone, c);
  } else if (k.hd === 'ped') {
    block(M, F, a0 - 0.14, a1 + 0.14, h1, h1 + 0.17, 0.07, stone, c, 0.012);
    mould(M, F, a0 - 0.24, a1 + 0.24, h1 + 0.16, PR.crown(0.22, 0.11), stone, c);
    const L = [
      [a0 - 0.24, h1 + 0.27],
      [cx, h1 + 0.53],
      [a1 + 0.24, h1 + 0.27],
    ];
    M.poly(
      [
        [a0 - 0.2, h1 + 0.26],
        [a1 + 0.2, h1 + 0.26],
        [cx, h1 + 0.5],
      ].map((q) => P(F, ...q, 0.08)),
      null,
      stone,
      c,
    );
    for (let i = 0; i < 2; i++)
      bend(
        M,
        F,
        [L[i], L[i + 1]],
        [
          [-0.02, 0.08],
          [-0.02, 0.16],
          [0.02, 0.19],
          [0.05, 0.22],
          [0.07, 0.22],
          [0.07, 0],
        ],
        stone,
        c,
      );
    for (const x of [a0 - 0.1, a1 + 0.1]) console_(M, F, x, 0.11, h1 - 0.26, h1 + 0.16, 0.17, stone, c);
  } else {
    const n = k.hd === 'seg' ? 10 : 18,
      hood = k.hd === 'hood',
      L = curve(k.hd, a0, a1, h1, n),
      e = hood ? 0.25 : 0.14;
    bend(
      M,
      F,
      L,
      hood
        ? [
            [0, 0],
            [0, 0.07],
            [0.03, 0.1],
            [0.09, 0.11],
            [0.12, 0.15],
            [0.15, 0.21],
            [0.2, 0.25],
            [0.24, 0.26],
            [0.26, 0.24],
            [0.27, 0],
          ]
        : [
            [0, 0],
            [0, 0.05],
            [0.03, 0.065],
            [0.075, 0.065],
            [0.09, 0.085],
            [0.12, 0.095],
            [e, 0.09],
            [e + 0.01, 0],
          ],
      stone,
      c,
    );
    const ky = k.hd === 'goth' ? h1 : h1 - 0.01,
      kw = 0.075;
    if (k.hd !== 'goth') {
      const q = hood ? 0.3 : 0.13,
        t = hood ? 0.36 : 0.2,
        V = [
          [cx - kw, ky - 0.02],
          [cx + kw, ky - 0.02],
          [cx + kw * 1.5, ky + t],
          [cx - kw * 1.5, ky + t],
        ],
        z = hood ? 0.3 : 0.12;
      quad(M, ...V.map((p) => P(F, ...p, z)), nv(F, 0, 0, 1), stone, c);
      for (let i = 0; i < 4; i++) {
        const p = V[i],
          u = V[(i + 1) % 4];
        quad(M, P(F, ...p, 0), P(F, ...u, 0), P(F, ...u, z), P(F, ...p, z), nv(F, u[1] - p[1], -(u[0] - p[0]), 0), stone, c);
      }
    }
    if (hood) {
      const sp = h1 - w / 2;
      for (const x of [a0 - 0.13, a1 + 0.13]) console_(M, F, x, 0.16, sp - 0.5, sp + 0.02, 0.22, stone, c);
    }
  }
  if (k.shut) shutters(M, F, o, k);
};

// ---- doors
const DC = ['#16312b', '#5c1a1a', '#16191d', '#1f3550', '#3f2916', '#1d3c2c', '#6b2436', '#24505a'];
function lantern(M, F, x, h, d) {
  tube(
    M,
    [
      [x, h + 0.1, 0.01],
      [x, h + 0.2, d * 0.5],
      [x, h + 0.17, d],
    ].map((p) => P(F, ...p)),
    0.011,
    iron,
    IRON,
    6,
  );
  tube(
    M,
    Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * 5;
      return P(F, x, h + 0.06 + sin(a) * 0.035 * (1 - i / 12), 0.055 + cos(a) * 0.035 * (1 - i / 12));
    }),
    0.007,
    iron,
    IRON,
    5,
  );
  block(M, F, x - 0.035, x + 0.035, h + 0.02, h + 0.18, 0.014, iron, IRON, 0.006);
  const c = P(F, x, h, d);
  turn(
    M,
    c[0],
    c[1],
    c[2],
    [
      [0.001, -0.235],
      [0.02, -0.225],
      [0.045, -0.2],
      [0.06, -0.19],
    ],
    8,
    iron,
    IRON,
  );
  turn(
    M,
    c[0],
    c[1],
    c[2],
    [
      [0.058, -0.185],
      [0.082, 0.02],
    ],
    6,
    X.lamp,
    '#ffd9a0',
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * T2;
    tube(
      M,
      [
        [c[0] + cos(a) * 0.061, c[1] - 0.19, c[2] + sin(a) * 0.061],
        [c[0] + cos(a) * 0.086, c[1] + 0.02, c[2] + sin(a) * 0.086],
      ],
      0.005,
      iron,
      IRON,
      4,
    );
  }
  turn(
    M,
    c[0],
    c[1],
    c[2],
    [
      [0.095, 0.015],
      [0.1, 0.03],
      [0.07, 0.07],
      [0.035, 0.11],
      [0.02, 0.13],
      [0.026, 0.15],
      [0.001, 0.18],
    ],
    12,
    iron,
    IRON,
  );
}
HI.door = (M, F, o, q) => {
  const { a0, a1, h0, h1 } = o,
    w = a1 - a0,
    cx = (a0 + a1) / 2,
    dw = o.bdoor ? w : o.shop ? 1 : w * 0.62,
    x0 = cx - dw / 2,
    x1 = x0 + dw,
    dh = o.bdoor ? h1 : min(h1, h0 + 2.25),
    D = -0.3,
    c = K(DC[q.i % DC.length]),
    t = K(TRIM),
    rc = K(q.rc),
    rm = q.m,
    s = D + 0.05,
    g = [0.97, 0, (h1 - h0) / 8],
    cv = o.t && headRise(o.t, 1) > 0,
    L = cv
      ? curve(o.t, a0, a1, h1, 16)
      : [
          [a0, h1],
          [a1, h1],
        ];
  const rv = (p, n, m = paint, k = t) => quad(M, ...p.map((v) => P(F, ...v)), n, m, k);
  rv(
    [
      [a0, h0, 0],
      [a0, h0, D],
      [a0, h1, D],
      [a0, h1, 0],
    ],
    nv(F, 1, 0, 0),
  );
  rv(
    [
      [a1, h0, D],
      [a1, h0, 0],
      [a1, h1, 0],
      [a1, h1, D],
    ],
    nv(F, -1, 0, 0),
  );
  for (let i = 0; i < L.length - 1; i++) {
    const a = L[i],
      b = L[i + 1];
    rv(
      [
        [a[0], a[1], D],
        [b[0], b[1], D],
        [b[0], b[1], 0],
        [a[0], a[1], 0],
      ],
      nv(F, b[1] - a[1], a[0] - b[0], 0),
    );
  }
  rv(
    [
      [a0, h0, 0],
      [a1, h0, 0],
      [a1, h0, D],
      [a0, h0, D],
    ],
    nv(F, 0, 1, 0),
    stone,
    K('#a79f90'),
  );
  box(M, F, a0, a1, h0, h0 + 0.03, D, 0.04, stone, '#bdb4a3');
  rv(
    [
      [a0, h0, D],
      [a1, h0, D],
      [a1, h1, D],
      [a0, h1, D],
    ],
    nv(F, 0, 0, 1),
    win,
    g,
  );
  {
    const n = M.len * 2 - 12,
      u = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
    if (n >= 0) for (let i = 0; i < 12; i++) M.u[n + i] = u[i] * 100;
  }
  const B = (p, r, y, z, d0, d1, m = paint, k = t) => box(M, F, p, r, y, z, d0, d1, m, k);
  if (dh < h1 - 0.1) {
    B(a0, a1, dh, dh + 0.09, D, D + 0.16);
    mould(M, F, a0, a1, dh + 0.09, PR.cove(0.05, 0.04), paint, t, D + 0.1);
    if (cv) {
      const y = dh + 0.13,
        R = w * 0.47;
      for (let i = 1; i < 6; i++) {
        const a = (i / 6) * PI;
        bar(M, F, [cx, y, D + 0.02], [cx + cos(a) * R, y + sin(a) * min(R, h1 - y) * 0.98, D + 0.02], 0.022, paint, t);
      }
      bend(
        M,
        F,
        Array.from({ length: 11 }, (_, i) => {
          const a = PI - (i / 10) * PI;
          return [cx + cos(a) * R * 0.38, y + sin(a) * R * 0.38];
        }),
        [
          [0, D],
          [0, D + 0.03],
          [0.025, D + 0.03],
          [0.025, D],
        ],
        paint,
        t,
      );
    } else
      for (let i = 1; i < 4; i++) munt(M, F, lp(a0, a1, i / 4) - 0.013, lp(a0, a1, i / 4) + 0.013, dh + 0.1, h1, D + 0.003, t);
  }
  if (x0 - a0 > 0.1)
    for (const [p, r] of [
      [a0, x0],
      [x1, a1],
    ]) {
      B(p, p + 0.045, h0, dh, D, D + 0.12);
      B(r - 0.05, r, h0, dh, D, D + 0.14);
      B(p, r, h0, h0 + 0.62, D, D + 0.07);
      panel(M, F, p + 0.07, r - 0.07, h0 + 0.1, h0 + 0.54, D + 0.07, paint, t, 0.025, 0.01);
      for (let i = 1; i < 4; i++)
        munt(M, F, p + 0.045, r - 0.05, lp(h0 + 0.62, dh, i / 4) - 0.012, lp(h0 + 0.62, dh, i / 4) + 0.012, D + 0.003, t);
    }
  B(x0, x1, h0 + 0.03, dh, D, s, paint, c);
  const gl = o.shop || q.i % 5 === 1;
  if (gl) {
    const y0 = h0 + (o.shop ? 0.35 : 0.95);
    quad(
      M,
      P(F, x0 + 0.14, y0, s + 0.004),
      P(F, x1 - 0.14, y0, s + 0.004),
      P(F, x1 - 0.14, dh - 0.16, s + 0.004),
      P(F, x0 + 0.14, dh - 0.16, s + 0.004),
      nv(F, 0, 0, 1),
      win,
      [0.9, 0, 0.25],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    );
    bend(
      M,
      F,
      [
        [x0 + 0.14, y0],
        [x0 + 0.14, dh - 0.16],
        [x1 - 0.14, dh - 0.16],
        [x1 - 0.14, y0],
        [x0 + 0.14, y0],
      ],
      [
        [-0.02, s],
        [-0.02, s + 0.012],
        [0.02, s + 0.012],
        [0.02, s],
      ]
        .map((p) => [-p[0], p[1]])
        .reverse(),
      paint,
      c,
    );
    if (!o.shop) panel(M, F, x0 + 0.12, x1 - 0.12, h0 + 0.24, y0 - 0.12, s, paint, c);
  } else {
    const R =
      q.i % 2
        ? [
            [0.1, 0.4],
            [0.47, 0.93],
          ]
        : [
            [0.09, 0.3],
            [0.36, 0.67],
            [0.73, 0.94],
          ];
    for (const [a, b] of R)
      for (const z of [0, 1])
        panel(M, F, x0 + dw * (z ? 0.54 : 0.1), x0 + dw * (z ? 0.9 : 0.46), h0 + (dh - h0) * a, h0 + (dh - h0) * b, s, paint, c);
  }
  if (!o.bdoor) {
    B(x0 + 0.05, x1 - 0.05, h0 + 0.05, h0 + 0.2, s, s + 0.006, BR, '#a37c3a');
  }
  {
    const k = P(F, x1 - 0.075, h0 + 1.02, s),
      n = F.n,
      z = (d) => [k[0] + n[0] * d, k[1], k[2] + n[2] * d];
    tube(
      M,
      [z(0), z(0.012), z(0.014), z(0.035), z(0.045), z(0.062), z(0.078), z(0.084)],
      [0.035, 0.035, 0.014, 0.013, 0.024, 0.031, 0.022, 0.002],
      BR,
      '#b98d43',
      12,
    );
    if (!o.shop && !gl) {
      const y = h0 + 1.5,
        e = P(F, cx, y, s + 0.02);
      tube(M, [P(F, cx, y + 0.03, s), P(F, cx, y + 0.03, s + 0.03)], 0.024, BR, '#b98d43', 10);
      tube(
        M,
        Array.from({ length: 13 }, (_, i) => {
          const a = (i / 12) * T2 + PI / 2;
          return P(F, cx + cos(a) * 0.048, y - 0.02 + sin(a) * 0.05, s + 0.025);
        }),
        0.008,
        BR,
        '#b98d43',
        6,
      );
      B(cx - 0.12, cx + 0.12, h0 + 0.98, h0 + 1.04, s, s + 0.008, BR, '#a37c3a');
    }
  }
  if (o.bdoor) {
    block(M, F, a0 - 0.12, a1 + 0.12, h1, h1 + 0.16, 0.09, stone, q.trim || TRIM, 0.015);
    return;
  }
  if (o.shop) return;
  // surround: panelled pilasters under an entablature
  const y = h1 + 0.1;
  for (const x of [a0 - 0.11, a1 + 0.11]) {
    B(x - 0.13, x + 0.13, h0, h0 + 0.2, 0, 0.13);
    mould(
      M,
      F,
      x - 0.13,
      x + 0.13,
      h0 + 0.2,
      PR.cove(0.03, 0.04).map((p) => [0.13 - p[0], p[1]]),
      paint,
      t,
    );
    B(x - 0.1, x + 0.1, h0 + 0.2, y - 0.14, 0, 0.09);
    for (const e of [-0.045, 0, 0.045]) B(x + e - 0.009, x + e + 0.009, h0 + 0.32, y - 0.24, 0.09, 0.102);
    mould(M, F, x - 0.115, x + 0.115, y - 0.15, PR.crown(0.07, 0.15), paint, t, 0.08);
  }
  B(a0 - 0.24, a1 + 0.24, y, y + 0.1, 0, 0.12);
  B(a0 - 0.22, a1 + 0.22, y + 0.1, y + 0.27, 0, 0.1);
  if (q.i % 3) panel(M, F, a0 - 0.05, a1 + 0.05, y + 0.12, y + 0.25, 0.1, paint, t, 0.03, 0.01);
  mould(M, F, a0 - 0.32, a1 + 0.32, y + 0.27, PR.crown(0.27, 0.17), paint, t);
  for (let x = a0 - 0.18; x < a1 + 0.16; x += 0.085) B(x, x + 0.045, y + 0.225, y + 0.27, 0.1, 0.135);
  if (cv) {
    bend(
      M,
      F,
      L,
      [
        [0, 0],
        [0, 0.05],
        [0.05, 0.07],
        [0.08, 0.05],
        [0.08, 0],
      ],
      paint,
      t,
    );
  }
  lantern(M, F, a0 - 0.42, h0 + 2.05, 0.17);
  if (q.i % 2) lantern(M, F, a1 + 0.42, h0 + 2.05, 0.17);
  block(M, F, a1 + 0.3, a1 + 0.52, h0 + 1.5, h0 + 1.62, 0.012, BR, '#a37c3a', 0.005);
};

// ---- cornices
HI.cornice = (M, F, a0, a1, h, kind, c, wc, wm) => {
  const w = a1 - a0;
  if (w < 0.4) {
    box(M, F, a0, a1, h - 0.1, h, 0, 0.1, stone, c);
    return;
  }
  if (kind === 'dentil') {
    mould(
      M,
      F,
      a0,
      a1,
      h - 0.1,
      [
        [-0.05, 0],
        [0.12, 0],
        [0.13, 0.02],
        [0.13, 0.08],
        [0.1, 0.1],
        [-0.05, 0.11],
      ],
      stone,
      c,
    );
    mould(M, F, a0, a1, h - 0.56, PR.crown(0.2, 0.14), wm === brick ? stone : wm, c);
    const n = max(2, round(w / 0.17));
    for (let i = 0; i < n; i++) {
      const x = a0 + (w * (i + 0.5)) / n;
      box(M, F, x - 0.045, x + 0.045, h - 0.7, h - 0.56, 0, 0.1, wm, wc);
    }
    mould(M, F, a0, a1, h - 0.77, PR.bead(0.05, 0.06), stone, c);
    mould(M, F, a0, a1, h - 0.99, PR.cove(0.08, 0.08), stone, c);
    for (let i = 0, k = max(1, round(w / 2.2)); i < k; i++)
      panel(M, F, a0 + (w * i) / k + 0.15, a0 + (w * (i + 1)) / k - 0.15, h - 0.42, h - 0.15, 0.001, wm, wc, 0.05, 0.02);
  } else if (kind === 'bracket') {
    const p = K(c);
    mould(
      M,
      F,
      a0 - 0.02,
      a1 + 0.02,
      h - 0.17,
      [
        [0, 0],
        [0.58, 0],
        [0.58, 0.03],
        [0.6, 0.05],
        [0.61, 0.09],
        [0.65, 0.13],
        [0.7, 0.15],
        [0.72, 0.17],
        [0.72, 0.21],
        [-0.05, 0.21],
      ],
      paint,
      p,
    );
    mould(M, F, a0, a1, h - 0.26, PR.cove(0.1, 0.09), paint, p);
    box(M, F, a0, a1, h - 0.82, h - 0.17, 0, 0.05, paint, p);
    mould(M, F, a0, a1, h - 0.93, PR.crown(0.13, 0.12), paint, p);
    const n = max(1, round(w / 1.05));
    for (let i = 0; i <= n; i++)
      for (const e of n > 3 && i && i < n ? [-0.1, 0.1] : [0]) {
        const x = min(a1 - 0.09, max(a0 + 0.09, a0 + (w * i) / n)) + e;
        console_(M, F, x, 0.115, h - 0.8, h - 0.17, 0.52, paint, p);
      }
    for (let i = 0; i < n; i++)
      panel(M, F, a0 + (w * i) / n + 0.24, a0 + (w * (i + 1)) / n - 0.24, h - 0.7, h - 0.36, 0.05, paint, p, 0.045, 0.02);
    const m = round(w / 0.11);
    for (let i = 0; i < m; i++) {
      const x = a0 + (w * (i + 0.5)) / m;
      box(M, F, x - 0.025, x + 0.025, h - 0.31, h - 0.265, 0.05, 0.095, paint, p);
    }
  } else if (kind === 'plain') {
    mould(M, F, a0, a1, h - 0.2, PR.crown(0.27, 0.2), paint, c);
    box(M, F, a0, a1, h - 0.42, h - 0.2, 0, 0.05, paint, c);
    mould(M, F, a0, a1, h - 0.47, PR.bead(0.07, 0.06), paint, c);
  } else if (kind === 'parapet') {
    mould(
      M,
      F,
      a0,
      a1,
      h - 0.13,
      [
        [-0.05, 0],
        [0.1, 0],
        [0.13, 0.03],
        [0.13, 0.1],
        [0.08, 0.13],
        [-0.05, 0.14],
      ],
      stone,
      c,
    );
    mould(M, F, a0, a1, h - 0.82, PR.crown(0.16, 0.15), stone, c);
    mould(M, F, a0, a1, h - 1, PR.bead(0.05, 0.07), stone, c);
    const n = max(1, round(w / 2.4));
    for (let i = 0; i < n; i++)
      panel(M, F, a0 + (w * i) / n + 0.2, a0 + (w * (i + 1)) / n - 0.2, h - 0.58, h - 0.22, 0.001, wm, wc, 0.05, 0.025);
  } else
    mould(
      M,
      F,
      a0,
      a1,
      h - 0.09,
      [
        [-0.05, 0],
        [0.07, 0],
        [0.08, 0.03],
        [0.06, 0.1],
        [-0.05, 0.1],
      ],
      plain,
      c,
    );
};
HI.belt = (M, F, a0, a1, h, m, c) => mould(M, F, a0, a1, h, PR.bead(0.13, 0.18), m, c);
HI.table = (M, F, L, h, c) =>
  mould(
    M,
    F,
    0,
    L,
    h - 0.05,
    [
      [0.05, 0],
      [0.1, 0.01],
      [0.12, 0.04],
      [0.1, 0.08],
      [0.03, 0.11],
      [0, 0.11],
    ],
    stone,
    c,
  );
HI.quoin = (M, F, a0, a1, h0, h1, c) => block(M, F, a0, a1, h0, h1, 0.06, stone, c, 0.022);

// ---- iron and wood rails
HI.railing = (M, F, pts, hgt, c, step) => {
  const wd = c !== '#1d2422' && c !== IRON && step !== 0.2,
    m = wd ? paint : iron,
    k = K(wd || step === 0.2 ? c : IRON);
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i],
      q = pts[i + 1],
      L = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    if (L < 0.05) continue;
    const A = (t, u) => P(F, lp(p[0], q[0], t), lp(p[1], q[1], t) + u, lp(p[2], q[2], t)),
      flat = hypot(q[0] - p[0], q[2] - p[2]);
    if (wd) {
      tube(M, [A(0, hgt), A(1, hgt)], 0.036, m, k, 6);
      bar(M, F, [p[0], p[1] + hgt - 0.06, p[2]], [q[0], q[1] + hgt - 0.06, q[2]], 0.04, m, k);
      bar(M, F, [p[0], p[1] + 0.1, p[2]], [q[0], q[1] + 0.1, q[2]], 0.05, m, k);
      const n = max(1, round(L / 0.13));
      for (let j = 1; j < n; j++) {
        const a = A(j / n, 0.1),
          H = hgt - 0.16;
        if (step === 9) {
          bar(
            M,
            F,
            [lp(p[0], q[0], j / n), lp(p[1], q[1], j / n) + 0.1, lp(p[2], q[2], j / n)],
            [lp(p[0], q[0], j / n), lp(p[1], q[1], j / n) + hgt - 0.06, lp(p[2], q[2], j / n)],
            0.03,
            m,
            k,
          );
          continue;
        }
        turn(
          M,
          a[0],
          a[1],
          a[2],
          [
            [0.02, 0],
            [0.02, H * 0.16],
            [0.013, H * 0.19],
            [0.026, H * 0.36],
            [0.024, H * 0.46],
            [0.012, H * 0.74],
            [0.017, H * 0.79],
            [0.017, H],
          ],
          5,
          m,
          k,
        );
      }
      continue;
    }
    tube(M, [A(0, hgt), A(1, hgt)], 0.024, m, k, 7);
    for (const u of [0.1, hgt * 0.79]) bar(M, F, [p[0], p[1] + u, p[2]], [q[0], q[1] + u, q[2]], 0.018, m, k);
    const n = max(1, round(L / 0.118));
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        x = [lp(p[0], q[0], t), lp(p[1], q[1], t), lp(p[2], q[2], t)];
      if (j % 10 && j !== n && j) {
        bar(M, F, [x[0], x[1] + 0.02, x[2]], [x[0], x[1] + hgt, x[2]], 0.013, m, k);
        if (!(j % 5)) {
          const a = A(t, hgt * 0.45);
          turn(
            M,
            a[0],
            a[1],
            a[2],
            [
              [0.007, -0.05],
              [0.02, -0.02],
              [0.02, 0.02],
              [0.007, 0.05],
            ],
            6,
            m,
            k,
          );
        }
      } else {
        bar(M, F, [x[0], x[1], x[2]], [x[0], x[1] + hgt + 0.02, x[2]], 0.032, m, k);
        const a = A(t, hgt + 0.02);
        turn(
          M,
          a[0],
          a[1],
          a[2],
          [
            [0.02, 0],
            [0.012, 0.015],
            [0.028, 0.035],
            [0.028, 0.05],
            [0.012, 0.068],
            [0.001, 0.088],
          ],
          8,
          m,
          k,
        );
      }
    }
    // cast scrollwork in the upper band
    const y0 = hgt * 0.8,
      y1 = hgt - 0.015,
      N = nv(F, 0, 0, 1),
      u = [
        [0, 0],
        [flat, 0],
        [flat, 1],
        [0, 1],
      ];
    quad(M, A(0, y0), A(1, y0), A(1, y1), A(0, y1), N, X.filigree, k, u);
  }
};
HI.bracket = (M, F, x, h, D) => {
  tube(
    M,
    [
      [x, h - 0.75, 0.02],
      [x, h - 0.3, 0.06],
      [x, h - 0.1, D * 0.4],
      [x, h - 0.02, D * 0.9],
    ].map((p) => P(F, ...p)),
    0.014,
    iron,
    IRON,
    5,
  );
  tube(
    M,
    Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * 7.5,
        r = 0.13 * (1 - i / 16);
      return P(F, x, h - 0.22 + sin(a) * r, 0.22 + cos(a) * r);
    }),
    0.01,
    iron,
    IRON,
    5,
  );
};

// ---- columns, steps, chimneys
HI.column = (M, x, y, z, r, h, c, m, n) => {
  c = K(c);
  if (m === iron) {
    turn(
      M,
      x,
      y,
      z,
      [
        [r * 1.5, 0],
        [r * 1.5, 0.05],
        [r * 1.1, 0.07],
        [r * 0.9, 0.12],
        [r * 0.75, h * 0.5],
        [r, h * 0.56],
        [r * 0.75, h * 0.62],
        [r * 0.7, h * 0.88],
        [r * 1.1, h * 0.9],
        [r * 0.6, h * 0.93],
        [r * 1.15, h * 0.97],
        [r * 1.25, h],
        [r * 0.9, h * 1.045],
        [0.001, h * 1.075],
      ],
      14,
      m,
      c,
    );
    return;
  }
  const b = r * 1.38;
  plinth(M, x, y, z, b, r * 0.32, m, c);
  turn(
    M,
    x,
    y + r * 0.32,
    z,
    [
      [r * 1.3, 0],
      [r * 1.36, r * 0.08],
      [r * 1.36, r * 0.16],
      [r * 1.28, r * 0.24],
      [r * 1.12, r * 0.28],
      [r * 1.12, r * 0.32],
      [r * 1.2, r * 0.37],
      [r * 1.2, r * 0.43],
      [r * 1.06, r * 0.5],
    ],
    28,
    m,
    c,
  );
  const s0 = r * 0.85,
    s1 = h - r * 0.95,
    S = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    S.push([r * (1 - 0.15 * pow(t, 1.8)), lp(s0, s1, t)]);
  }
  if (r > 0.1 && m === stone) turn(M, x, y, z, S, 24, m, c, [s0, s1, r > 0.15 ? 20 : 16, 0.075]);
  else turn(M, x, y, z, S, 20, m, c);
  const e = r * 0.85;
  turn(
    M,
    x,
    y + s1,
    z,
    [
      [e, 0],
      [e * 1.1, r * 0.05],
      [e * 1.1, r * 0.1],
      [e, r * 0.14],
      [e, r * 0.34],
      [e * 1.12, r * 0.38],
      [e * 1.3, r * 0.5],
      [e * 1.4, r * 0.62],
    ],
    28,
    m,
    c,
  );
  plinth(M, x, y + s1 + r * 0.62, z, r * 1.32, r * 0.33, m, c);
  if (r >= 0.19)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        tube(
          M,
          Array.from({ length: 16 }, (_, i) => {
            const a = (i / 15) * 9 + PI / 2,
              q = r * 0.42 * (1 - i / 17);
            return [x + sx * (r * 1.02 + cos(a) * -q * 1), y + s1 + r * 0.36 + sin(a) * q - r * 0.08, z + sz * r * 1.12];
          }),
          r * 0.06,
          m,
          c,
          5,
        );
};
HI.stairs = (M, F, a, w, top, d0, axis, c) => {
  const n = max(2, ceil(top / 0.185)),
    r = top / n,
    t = 0.27,
    k = K(c),
    lip = [
      [0, 0],
      [0.02, 0],
      [0.034, 0.012],
      [0.034, 0.036],
      [0.02, 0.046],
      [0, 0.046],
    ];
  for (let i = 0; i < n - 1; i++) {
    const h = top - r * (i + 1);
    if (axis === 'out') {
      box(
        M,
        F,
        a - w / 2,
        a + w / 2,
        0,
        h - 0.046,
        d0 + i * t,
        d0 + (i + 1) * t,
        stone,
        k.map((v) => v * 0.86),
      );
      mould(
        M,
        F,
        a - w / 2 - 0.03,
        a + w / 2 + 0.03,
        h - 0.046,
        lip.map((p) => [p[0] + t, p[1]]),
        stone,
        k,
        d0 + i * t,
      );
      quad(
        M,
        P(F, a - w / 2 - 0.03, h, d0 + i * t),
        P(F, a - w / 2 - 0.03, h, d0 + (i + 1) * t),
        P(F, a + w / 2 + 0.03, h, d0 + (i + 1) * t),
        P(F, a + w / 2 + 0.03, h, d0 + i * t),
        nv(F, 0, 1, 0),
        stone,
        k,
      );
    } else {
      const x0 = a + axis * i * t,
        x1 = a + axis * (i + 1) * t;
      box(
        M,
        F,
        min(x0, x1),
        max(x0, x1),
        0,
        h - 0.046,
        0.15,
        d0,
        stone,
        k.map((v) => v * 0.86),
        true,
      );
      box(M, F, min(x0, x1 + axis * 0.034), max(x0, x1 + axis * 0.034), h - 0.046, h, 0.12, d0 + 0.03, stone, k, true);
    }
  }
  return (n - 1) * t;
};
HI.chimney = (M, G, w, d, h, t, c) => {
  box(M, G, 0, w, h, t - 0.42, -d, 0, brick, c, true);
  for (const [e, a, b] of [
    [0.03, 0.42, 0.34],
    [0.06, 0.34, 0.26],
    [0.09, 0.26, 0.12],
    [0.05, 0.12, 0],
  ])
    box(M, G, -e, w + e, t - a, t - b, -d - e, e, brick, c, true);
  box(M, G, -0.02, w + 0.02, t, t + 0.05, -d - 0.02, 0.02, stone, '#8f8678', true);
  const n = max(1, min(4, round(w / 0.42)));
  for (let i = 0; i < n; i++) {
    const p = P(G, (w * (i + 0.5)) / n, t + 0.05, -d / 2);
    turn(
      M,
      ...p,
      [
        [0.14, 0],
        [0.125, 0.05],
        [0.11, 0.1],
        [0.1, 0.42],
        [0.125, 0.44],
        [0.13, 0.5],
        [0.1, 0.52],
        [0.085, 0.5],
        [0.085, 0.2],
      ],
      14,
      stone,
      '#a9623f',
    );
  }
};
HI.roofEdge = (M, F, L, h) => {
  tube(M, [P(F, -0.55, h, 0.66), P(F, L + 0.55, h, 0.66)], 0.07, paint, '#d8d3c6', 7);
};

// ---- bays and porches
HI.bay = (M, F, pt, s, e, hs, c, low) => {
  if (!low) {
    const cx = (pt[0][0] + pt[3][0]) / 2,
      R = [
        [1, 0],
        [1.02, -0.04],
        [0.98, -0.1],
        [0.84, -0.2],
        [0.62, -0.32],
        [0.36, -0.42],
        [0.12, -0.5],
      ];
    for (let i = 0; i < R.length - 1; i++)
      for (let q = 0; q < 3; q++) {
        const f = (p, [k, y]) => P(F, cx + (p[0] - cx) * k, s + y, p[1] * k);
        M.poly([f(pt[q], R[i + 1]), f(pt[q + 1], R[i + 1]), f(pt[q + 1], R[i]), f(pt[q], R[i])], null, paint, K(c));
      }
  }
};
HI.panel = panel;
HI.console = console_;
HI.mould = mould;
HI.PR = PR;
HI.vporch = (M, F, L, b, bh, fh, dr, W0) => {
  const D = 2.1,
    T = '#f1ece0',
    { a0, a1, dx, n } = W0,
    W = a1 - a0,
    k = K(T),
    hue = K(['#f1ece0', '#f1ece0', '#dfe3d6', '#e9d9c4'][(b.i || 0) % 4]);
  for (let f = 0; f < b.vp; f++) {
    const s = bh + f * fh,
      t = s + fh * 0.86,
      last = f === b.vp - 1;
    box(M, F, a0, a1, s - 0.16, s - 0.035, 0, D - 0.02, paint, T);
    mould(
      M,
      F,
      a0 - 0.02,
      a1 + 0.02,
      s - 0.035,
      [
        [0, 0],
        [0.03, 0],
        [0.045, 0.01],
        [0.045, 0.025],
        [0.03, 0.035],
        [0, 0.035],
      ],
      paint,
      '#8d9189',
      D - 0.02,
    );
    quad(M, P(F, a0, s, D), P(F, a1, s, D), P(F, a1, s, 0), P(F, a0, s, 0), nv(F, 0, 1, 0), wood, K('#8b9088'), [
      [0, 0],
      [0, W],
      [D, W],
      [D, 0],
    ]);
    quad(
      M,
      P(F, a0, t + 0.18, 0),
      P(F, a1, t + 0.18, 0),
      P(F, a1, t + 0.18, D - 0.1),
      P(F, a0, t + 0.18, D - 0.1),
      nv(F, 0, -1, 0),
      wood,
      K('#8fbfc0'),
      [
        [0, 0],
        [0, W],
        [D, W],
        [D, 0],
      ],
    );
    if (!f) {
      box(M, F, a0, a1, s - 0.3, s - 0.16, D - 0.12, D - 0.05, paint, T);
      quad(
        M,
        P(F, a0, 0, D - 0.1),
        P(F, a1, 0, D - 0.1),
        P(F, a1, s - 0.3, D - 0.1),
        P(F, a0, s - 0.3, D - 0.1),
        nv(F, 0, 0, 1),
        X.lattice,
        k,
        [
          [0, 0],
          [W, 0],
          [W, s - 0.3],
          [0, s - 0.3],
        ],
      );
      quad(
        M,
        P(F, a0, 0, D - 0.2),
        P(F, a1, 0, D - 0.2),
        P(F, a1, s - 0.16, D - 0.2),
        P(F, a0, s - 0.16, D - 0.2),
        nv(F, 0, 0, 1),
        plain,
        K('#15150f'),
      );
      for (let i = 0; i <= n; i++) {
        const x = a0 + 0.12 + ((W - 0.24) * i) / n;
        box(M, F, x - 0.15, x + 0.15, 0, s - 0.16, D - 0.3, D - 0.02, brick, '#8d4f3a');
      }
    }
    for (let i = 0; i <= n; i++) {
      const x = a0 + 0.1 + ((W - 0.2) * i) / n,
        p = P(F, x, s, D - 0.1),
        H = t - s;
      box(M, F, x - 0.06, x + 0.06, s, s + 0.86, D - 0.16, D - 0.04, paint, hue);
      turn(
        M,
        p[0],
        p[1],
        p[2],
        [
          [0.055, 0.86],
          [0.062, 0.88],
          [0.04, 0.92],
          [0.058, 1],
          [0.062, 1.1],
          [0.05, H * 0.55],
          [0.042, H - 0.72],
          [0.058, H - 0.68],
          [0.04, H - 0.64],
          [0.055, H - 0.6],
        ],
        14,
        paint,
        hue,
      );
      box(M, F, x - 0.055, x + 0.055, t - 0.6, t, D - 0.155, D - 0.045, paint, hue);
      for (const e of [-1, 1])
        if (e < 0 ? i : i < n) {
          const cx = x + e * 0.055,
            Y = t;
          bend(
            M,
            F,
            Array.from({ length: 9 }, (_, q) => {
              const a = ((q / 8) * PI) / 2;
              return e > 0
                ? [cx + 0.46 * (1 - cos(a)), Y - 0.46 * (1 - sin(a)) - 0.02]
                : [cx - 0.46 * (1 - sin(a)), Y - 0.46 * (1 - cos(a)) - 0.02];
            }),
            [
              [-0.02, D - 0.13],
              [-0.02, D - 0.07],
              [0.02, D - 0.07],
              [0.02, D - 0.13],
              [-0.02, D - 0.13],
            ],
            paint,
            k,
          );
          const c0 = P(F, cx + e * 0.13, Y - 0.13, D - 0.1);
          turn(
            M,
            c0[0],
            c0[1],
            c0[2],
            [
              [0.001, -0.045],
              [0.035, -0.03],
              [0.045, 0],
              [0.035, 0.03],
              [0.001, 0.045],
            ],
            10,
            paint,
            k,
          );
          tube(
            M,
            Array.from({ length: 12 }, (_, q) => {
              const a = (q / 11) * T2,
                r = 0.085;
              return P(F, cx + e * 0.13 + cos(a) * r, Y - 0.13 + sin(a) * r, D - 0.1);
            }),
            0.014,
            paint,
            k,
            5,
          );
        }
    }
    box(M, F, a0, a1, t, t + 0.2, D - 0.18, D - 0.02, paint, T);
    mould(M, F, a0, a1, t + 0.02, PR.bead(0.03, 0.05), paint, T, D - 0.02);
    bar(M, F, [a0, t - 0.25, D - 0.1], [a1, t - 0.25, D - 0.1], 0.03, paint, T);
    const m = round(W / 0.095);
    for (let i = 0; i < m; i++) {
      const x = lp(a0, a1, (i + 0.5) / m),
        p = P(F, x, t - 0.24, D - 0.1);
      turn(
        M,
        p[0],
        p[1],
        p[2],
        [
          [0.008, 0],
          [0.017, 0.09],
          [0.024, 0.12],
          [0.017, 0.15],
          [0.008, 0.24],
        ],
        5,
        paint,
        k,
      );
    }
    const g = f
      ? [[a0, a1]]
      : [
          [a0, dx - 0.75],
          [dx + 0.75, a1],
        ];
    for (const [p, q] of g)
      if (q - p > 0.4)
        HI.railing(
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
      HI.railing(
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
  const t = bh + (b.vp - 1) * fh + fh * 0.86 + 0.2,
    cw = K('#5d6568');
  quad(
    M,
    P(F, a0 - 0.15, t + 0.02, D + 0.25),
    P(F, a1 + 0.15, t + 0.02, D + 0.25),
    P(F, a1 + 0.15, t + 0.72, 0),
    P(F, a0 - 0.15, t + 0.72, 0),
    nv(F, 0, 3, 1),
    slate,
    cw,
    [
      [0, 0],
      [W, 0],
      [W, 2],
      [0, 2],
    ],
  );
  mould(M, F, a0 - 0.15, a1 + 0.15, t - 0.14, PR.crown(0.24, 0.16), paint, T, D - 0.0);
  box(M, F, a0 - 0.15, a1 + 0.15, t - 0.02, t, 0, D, paint, T);
  for (const [x, e] of [
    [a0 - 0.15, -1],
    [a1 + 0.15, 1],
  ]) {
    const q = [P(F, x, t, D + 0.25), P(F, x, t, 0), P(F, x, t + 0.7, 0)];
    M.poly(
      e > 0 ? q : [q[1], q[0], q[2]],
      [
        [0, 0],
        [2, 0],
        [2, 0.7],
      ],
      wood,
      k,
    );
  }
};
HI.shop = (M, F, L, a, w, t, i, c, A) => {
  const D = 1.35,
    y0 = t - 0.62;
  for (const x of [0.17, L - 0.17, ...(L > 5 ? [L / 2] : [])]) {
    bar(M, F, [x, y0, 0.02], [x, y0, D], 0.025, iron, '#7d8583');
    bar(M, F, [x, y0, D - 0.02], [x, t, 0.04], 0.02, iron, '#7d8583');
  }
  mould(M, F, a - 0.14, a + w + 0.14, t + 0.6, PR.crown(0.18, 0.13), paint, TRIM);
  for (const x of [a - 0.02, a + w + 0.02]) console_(M, F, x, 0.1, t + 0.1, t + 0.6, 0.16, paint, TRIM);
  const n = max(2, round(w / 1.6));
  for (let q = 0; q < n; q++) {
    const x = a + (w * (q + 0.5)) / n;
    tube(
      M,
      [
        [x, t + 0.82, 0.02],
        [x, t + 1.02, 0.16],
        [x, t + 1.04, 0.38],
        [x, t + 0.92, 0.5],
      ].map((p) => P(F, ...p)),
      0.014,
      iron,
      IRON,
      6,
    );
    const p = P(F, x, t + 0.8, 0.52);
    turn(
      M,
      p[0],
      p[1],
      p[2],
      [
        [0.15, 0],
        [0.13, 0.03],
        [0.06, 0.08],
        [0.035, 0.12],
        [0.03, 0.15],
      ],
      16,
      iron,
      IRON,
    );
    turn(
      M,
      p[0],
      p[1],
      p[2],
      [
        [0.001, -0.02],
        [0.05, -0.01],
        [0.055, 0.03],
      ],
      10,
      X.lamp,
      '#ffe2b0',
    );
  }
  // blade sign over the pavement
  const x = L - 0.45,
    y = t + 1.25;
  if (L > 4) {
    tube(M, [P(F, x, y + 0.62, 0), P(F, x, y + 0.62, 0.95)], 0.016, iron, IRON, 6);
    for (const d of [0.2, 0.85]) bar(M, F, [x, y + 0.52, d], [x, y + 0.62, d], 0.012, iron, IRON);
    const G = { o: P(F, x, y, 0.1), a: F.n, n: F.a.map((v) => -v) },
      G2 = { o: P(F, x, y, 0.95), a: F.n.map((v) => -v), n: F.a };
    for (const g of [G, G2]) {
      block(M, g, 0, 0.85, 0, 0.52, 0.025, paint, c, 0.015);
      quad(
        M,
        P(g, 0.06, 0.12, 0.027),
        P(g, 0.79, 0.12, 0.027),
        P(g, 0.79, 0.4, 0.027),
        P(g, 0.06, 0.4, 0.027),
        nv(g, 0, 0, 1),
        MAT.sign,
        K(c),
        [
          [0, i],
          [1, i],
          [1, i + 1],
          [0, i + 1],
        ],
      );
    }
  }
};
// things that hang on a wall or stand at a door
HI.extra = (M, F, L, H, bh, b, doors, dp) => {
  const r = (b.i || 0) * 7 + 3,
    x = r % 2 ? 0.22 : L - 0.22,
    c = K(b.m === 'brick' ? '#4a4f4d' : '#d9d3c4');
  if (b.co !== 'none' && L > 3) {
    const y1 = H - (b.co === 'bracket' ? 0.98 : 1.08);
    block(M, F, x - 0.11, x + 0.11, y1 - 0.22, y1, 0.17, paint, c, 0.02);
    tube(M, [P(F, x, y1 - 0.22, 0.09), P(F, x, 0.5, 0.09), P(F, x, 0.16, 0.11), P(F, x, 0.08, 0.3)], 0.043, paint, c, 8);
    for (let y = 1; y < y1 - 0.4; y += 1.7) box(M, F, x - 0.07, x + 0.07, y, y + 0.035, 0, 0.135, paint, c);
  }
  if (b.m === 'brick' && b.fl > 1 && r % 3) {
    const n = max(2, round(L / 2.6)),
      fh = (H - bh - 1) / b.fl;
    for (let f = 1; f < b.fl; f++)
      for (let i = 0; i < n; i++) {
        const X0 = (L * (i + 0.5)) / n + (L / n) * 0.5 * (i < n - 1 ? 1 : 0),
          y = bh + f * fh - 0.02;
        if (X0 > L - 0.5) continue;
        const s = Array.from({ length: 10 }, (_, q) => {
          const a = (q / 10) * T2 + PI / 2,
            R = q % 2 ? 0.055 : 0.13;
          return [X0 + cos(a) * R, y + sin(a) * R];
        });
        for (let q = 0; q < 10; q++) {
          const A = s[q],
            B = s[(q + 1) % 10];
          M.poly([P(F, X0, y, 0.045), P(F, ...A, 0.015), P(F, ...B, 0.015)], null, iron, K('#2a2521'));
        }
      }
  }
  if (doors.length && r % 5 < 3 && !b.vp && b.st !== 'none')
    for (const o of [doors[0]])
      for (const e of [-1, 1]) {
        const px = e < 0 ? o.a0 - 0.28 : o.a1 + 0.28,
          p = P(F, px, bh + 0.07, 0.38);
        if (dp < 0.8) continue;
        pot(M, p, r % 4);
      }
};
function pot(M, p, k) {
  const c = ['#a9623f', '#3a3f3e', '#c9c1b0', '#7e4a35'][k];
  turn(
    M,
    p[0],
    p[1],
    p[2],
    k === 1
      ? [
          [0.14, 0],
          [0.14, 0.03],
          [0.07, 0.06],
          [0.06, 0.1],
          [0.1, 0.15],
          [0.17, 0.24],
          [0.2, 0.33],
          [0.215, 0.35],
          [0.18, 0.345],
        ]
      : [
          [0.11, 0],
          [0.16, 0.28],
          [0.18, 0.28],
          [0.185, 0.34],
          [0.15, 0.33],
        ],
    18,
    stone,
    c,
  );
  const R = 0.24,
    n = 14,
    m = 9,
    g = K('#4c6b32'),
    s = k * 2.3 + p[0],
    V = (i, j) => {
      const a = (i / m) * PI,
        b = (j / n) * T2,
        w = R * (1 + 0.07 * sin(b * 5 + a * 4 + s) + 0.05 * sin(b * 9 - a * 7)),
        d = [sin(a) * cos(b), cos(a), sin(a) * sin(b)];
      return [[p[0] + d[0] * w, p[1] + 0.5 + d[1] * w, p[2] + d[2] * w], d];
    };
  for (let i = 0; i < m; i++)
    for (let j = 0; j < n; j++) {
      const a = V(i, j + 1),
        b = V(i, j),
        e = V(i + 1, j),
        f = V(i + 1, j + 1);
      quad(M, f[0], e[0], b[0], a[0], [f[1], e[1], b[1], a[1]], X.leaf, g, [
        [j / n + 1 / n, (i + 1) / m],
        [j / n, (i + 1) / m],
        [j / n, i / m],
        [j / n + 1 / n, i / m],
      ]);
    }
}

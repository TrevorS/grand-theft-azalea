// Fountains, columns and the figures on them. The figures are my own sculpts, not scans of the real ones.
import { MAT, Mesh, HI, col, at as P, frame, box, monument, fountain, column2 } from './arch.js';
import { sheet, turn, pipe } from './props.js';
import { mould } from './facade.js';
const { sin, cos, PI, min, max, abs, hypot, atan2, pow } = Math,
  lp = (a, b, t) => a + (b - a) * t,
  T2 = PI * 2,
  { stone, paint, copper, iron } = MAT,
  W = '#dcddd6';
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export function unpack(j) {
  const r = {};
  for (const k in j) {
    const v = bytes(j[k].v),
      t = bytes(j[k].t),
      d = new DataView(v.buffer),
      n = v.length / 10,
      p = new Float32Array(n * 3),
      q = new Float32Array(n * 3),
      o = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const h = d.getUint8(i * 10 + 9) / 255;
      o[i] = 0.3 + 0.7 * h * h;
      for (let a = 0; a < 3; a++) {
        p[i * 3 + a] = d.getInt16(i * 10 + a * 2, true) / 1e4;
        q[i * 3 + a] = d.getInt8(i * 10 + 6 + a) / 127;
      }
    }
    r[k] = { p, q, o, t: new Uint16Array(t.buffer) };
  }
  return r;
}
export function put(M, s, x, y, z, yaw, k, m, c, cut = -9) {
  c = col(c);
  const a = cos(yaw),
    b = sin(yaw),
    { p, q, o, t } = s;
  for (let I = 0; I < t.length; I++) {
    const i = t[I];
    if (I % 3 === 0 && p[i * 3 + 1] < cut) {
      I += 2;
      continue;
    }
    const e = o[i],
      X = p[i * 3],
      Y = p[i * 3 + 1],
      Z = p[i * 3 + 2],
      u = q[i * 3],
      w = q[i * 3 + 2];
    M.v(
      [x + (X * a + Z * b) * k, y + Y * k, z + (Z * a - X * b) * k],
      [u * a + w * b, q[i * 3 + 1], w * a - u * b],
      [c[0] * e, c[1] * e, c[2] * e],
      [X + Z, Y],
      m,
    );
  }
}
// square plinth with mitred mouldings; pr = [half width, height]
export function square(M, pr, y, m, c, F0) {
  c = col(c);
  for (let i = 0; i < pr.length - 1; i++) {
    const [a, h] = pr[i],
      [b, g] = pr[i + 1],
      l = hypot(b - a, g - h) || 1,
      ny = -(b - a) / l,
      nh = (g - h) / l;
    for (const [x, z] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ]) {
      const T = [z, -x],
        q = (w, s, Y) => [x * w + T[0] * w * s, y + Y, z * w + T[1] * w * s],
        n = [x * nh, ny, z * nh];
      const v = [q(a, -1, h), q(a, 1, h), q(b, 1, g), q(b, -1, g)],
        u = [
          [-a, h],
          [a, h],
          [b, g],
          [-b, g],
        ];
      for (const k of [0, 1, 2, 0, 2, 3]) M.v(v[k], n, c, u[k], m);
    }
  }
}
// a basin whose rim turns over in scallops
export function basin(M, y, pr, n, lobes, amp, m, c) {
  const R1 = pr.reduce((s, p) => max(s, p[0]), 0);
  sheet(
    M,
    pr.map(([r, h]) =>
      Array.from({ length: n + 1 }, (_, j) => {
        const a = (j / n) * T2,
          t = pow(r / R1, 3),
          w = abs(sin((a * lobes) / 2)),
          R = r * (1 + amp * t * (w - 0.5));
        return [cos(a) * R, y + h - amp * R1 * 0.55 * t * (1 - w), sin(a) * R];
      }),
    ),
    m,
    c,
    { wrap: 1, flip: 1 },
  );
}
// acanthus leaves standing round a stem
function leaves(M, y, r, h, n, out, m, c, off = 0) {
  for (let i = 0; i < n; i++) {
    const a = ((i + off) / n) * T2,
      S = [];
    for (let k = 0; k <= 9; k++) {
      const t = k / 9,
        w = ((r * T2) / n) * 0.56 * pow(sin(PI * min(1, 0.16 + t * 0.82)), 0.7) * (1 + 0.13 * cos(k * PI)),
        R = r + out * pow(t, 2.6) + 0.012,
        Y = y + h * (t - 0.2 * pow(t, 7));
      S.push(
        Array.from({ length: 7 }, (_, j) => {
          const s = j / 3 - 1,
            b = a + (s * w) / R,
            q = R + 0.03 * r * (1 - abs(s)) + 0.02 * r * cos(s * 9) - (j === 0 || j === 6 ? 0.02 : 0);
          return [cos(b) * q, Y - 0.06 * h * s * s * t, sin(b) * q];
        }),
      );
    }
    sheet(M, S, m, c, { flip: 1 });
  }
}
const mk = (f) => {
  const M = new Mesh();
  M.id = 2045;
  M.base = 0;
  f(M);
  return M;
};
function pool(M, k, c) {
  turn(
    M,
    0,
    0,
    0,
    [
      [8.75 * k, 0, 1],
      [8.75 * k, 0.1, 1],
      [8.55 * k, 0.14],
      [8.5 * k, 0.2, 1],
      [8.5 * k, 0.46, 1],
      [8.6 * k, 0.49],
      [8.72 * k, 0.54],
      [8.78 * k, 0.6],
      [8.78 * k, 0.67],
      [8.7 * k, 0.72],
      [8.5 * k, 0.74],
      [8.12 * k, 0.73],
      [8.05 * k, 0.69],
      [8.05 * k, 0.3],
    ],
    128,
    stone,
    c,
  );
}
function tiers(M, S, k) {
  const t = (pr, n, fl) =>
    turn(
      M,
      0,
      0,
      0,
      pr.map((p) => [p[0] * k, p[1] * k, p[2]]),
      n,
      paint,
      W,
      fl && [fl[0] * k, fl[1] * k, fl[2], fl[3]],
    ); // stem, basin, stem, basin, stand
  t(
    [
      [1.95, 0.1, 1],
      [1.95, 0.5, 1],
      [1.8, 0.56],
      [1.74, 0.66, 1],
      [1.62, 0.7],
      [1.5, 0.82],
      [1.18, 0.98],
      [1.02, 1.06],
      [1.02, 1.12],
    ],
    72,
  );
  t(
    [
      [1, 1.1],
      [0.92, 1.25],
      [0.8, 1.55],
      [0.7, 1.9],
      [0.64, 2.2],
      [0.63, 2.36],
    ],
    96,
    [1.12, 2.34, 16, 0.06],
  );
  leaves(M, 1.08 * k, 0.95 * k, 0.8 * k, 12, 0.3 * k, paint, W);
  leaves(M, 1.1 * k, 0.86 * k, 1.1 * k, 12, 0.16 * k, paint, W, 0.5);
  t(
    [
      [0.63, 2.34, 1],
      [0.78, 2.38],
      [0.82, 2.44],
      [0.76, 2.5],
      [0.66, 2.54],
    ],
    48,
  );
  basin(
    M,
    0,
    [
      [0.66, 2.52],
      [0.95, 2.66],
      [1.5, 2.84],
      [2.1, 3],
      [2.5, 3.16],
      [2.7, 3.32],
      [2.8, 3.42],
      [2.84, 3.47],
      [2.8, 3.5],
      [2.7, 3.47],
      [2.5, 3.36],
      [2.2, 3.26],
      [1.4, 3.18],
      [0.62, 3.16],
    ].map((p) => p.map((v) => v * k)),
    192,
    24,
    0.045,
    paint,
    W,
  );
  leaves(M, 2.54 * k, 0.75 * k, 0.34 * k, 16, 0.9 * k, paint, W);
  t(
    [
      [0.62, 3.14, 1],
      [0.62, 3.26, 1],
      [0.55, 3.3],
      [0.48, 3.42],
      [0.42, 3.62],
    ],
    48,
  );
  t(
    [
      [0.42, 3.6],
      [0.35, 3.85],
      [0.33, 4.1],
      [0.37, 4.3],
    ],
    72,
    [3.62, 4.28, 12, 0.06],
  );
  leaves(M, 3.34 * k, 0.47 * k, 0.5 * k, 8, 0.17 * k, paint, W);
  t(
    [
      [0.37, 4.28, 1],
      [0.46, 4.32],
      [0.48, 4.37],
      [0.42, 4.42],
    ],
    40,
  );
  basin(
    M,
    0,
    [
      [0.42, 4.4],
      [0.7, 4.54],
      [1.1, 4.68],
      [1.4, 4.84],
      [1.54, 4.98],
      [1.57, 5.03],
      [1.53, 5.05],
      [1.42, 5],
      [1.1, 4.92],
      [0.4, 4.88],
    ].map((p) => p.map((v) => v * k)),
    144,
    16,
    0.05,
    paint,
    W,
  );
  leaves(M, 4.42 * k, 0.48 * k, 0.24 * k, 12, 0.5 * k, paint, W);
  t(
    [
      [0.4, 4.86, 1],
      [0.4, 4.95],
      [0.31, 5],
      [0.27, 5.12],
      [0.34, 5.24],
      [0.4, 5.28],
      [0.4, 5.35, 1],
      [0.001, 5.36],
    ],
    40,
  );
  leaves(M, 4.94 * k, 0.33 * k, 0.28 * k, 8, 0.12 * k, paint, W);
  put(M, S.maiden, 0, 5.34 * k, 0, 0, k * 1.02, paint, W);
}
function rocks(M, x, z, r, h, s) {
  const n = 26,
    m = 9,
    R = [];
  for (let i = 0; i <= m; i++) {
    const t = i / m;
    R.push(
      Array.from({ length: n + 1 }, (_, j) => {
        const a = (j / n) * T2,
          f = 1 + 0.13 * sin(a * 3 + s) + 0.1 * sin(a * 7 + t * 5 + s * 2) + 0.05 * sin(a * 13 - t * 9),
          q = r * f * pow(1 - t, 0.42) * (1 - 0.18 * t);
        return [x + cos(a) * q, lp(0.2, h, t) * 1.12 + 0.05 * sin(a * 5 + s + t * 4) * (1 - t), z + sin(a) * q];
      }),
    );
  }
  sheet(M, R, paint, W, { wrap: 1, flip: 1 });
}
function park(M, S) {
  pool(M, 1, '#cfcabd');
  tiers(M, S, 1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * T2 + 0.785,
      x = cos(a) * 5.3,
      z = sin(a) * 5.3;
    rocks(M, x, z, 1, 0.62, i);
    put(M, S.triton, x, 0.52, z, atan2(-cos(a), -sin(a)), 1.02, paint, W);
    const b = a + PI / 4,
      u = cos(b) * 5.7,
      w = sin(b) * 5.7;
    rocks(M, u, w, 0.62, 0.5, i + 7);
    put(M, S.swan, u, 0.44, w, atan2(cos(b), sin(b)), 0.92, paint, W);
  }
  const n = 44,
    F = { o: [0, 0, 0], a: [1, 0, 0], n: [0, 0, 1] };
  for (let i = 0; i < n; i++) {
    if (i % 11 === 5) continue;
    const q = (j) => [cos((j / n) * T2) * 11.6, 0, sin((j / n) * T2) * 11.6];
    HI.railing(M, F, [q(i), q(i + 1)], 0.85, '#eeeee8', 0.2);
  }
}
// Pulaski Monument: heights from the laser, stages from the 1870s stereo cards
function pulaski(M, S) {
  const w = '#d9d4c7';
  square(
    M,
    [
      [3.1, 0],
      [3.1, 0.2],
      [3.05, 0.25],
      [2.6, 0.25],
      [2.6, 0.46],
      [2.55, 0.5],
      [2.15, 0.5],
      [2.15, 0.74],
      [2.1, 0.78],
      [1.72, 0.78],
      [1.72, 0.9],
      [1.68, 0.94],
      [1.66, 1],
      [1.56, 1.06],
      [1.5, 1.14],
      [1.38, 1.18],
      [1.25, 1.2],
    ],
    0,
    stone,
    '#d8d2c4',
  );
  square(
    M,
    [
      [1.25, 1.2],
      [1.25, 3.42],
      [1.3, 3.44],
      [1.3, 3.5],
      [1.36, 3.54],
      [1.44, 3.62],
      [1.54, 3.66],
      [1.62, 3.68],
      [1.62, 3.78],
      [1.56, 3.82],
      [1.4, 3.88],
      [1.2, 3.92],
      [1.08, 3.96],
      [1.08, 4.12],
      [0, 4.12],
    ],
    0,
    stone,
    w,
  );
  for (const s of 'NSEW') {
    const G = frame({ N: 0, S: 0, E: 1.25, W: -1.25 }[s], 0, { N: -1.25, S: 1.25, E: 0, W: 0 }[s], s);
    HI.panel(M, G, -0.86, 0.86, 1.5, 3.2, 0.002, stone, '#dcd6c8', 0.12, 0.07);
    if (s === 'S') relief(M, G);
    else
      for (let i = 0; i < 9; i++)
        box(
          M,
          G,
          -0.55 + (i % 3) * 0.05,
          0.55 - ((i * 7) % 4) * 0.06,
          2.86 - i * 0.13,
          2.9 - i * 0.13,
          0,
          0.012,
          stone,
          '#8d8779',
        );
    HI.console(M, G, 0, 0.3, 3.2, 3.62, 0.28, stone, w);
    leaves2(M, G, -0.95, 0.95, 3.46);
  }
  for (const [a, c] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    turn(
      M,
      a * 1.44,
      1.18,
      c * 1.44,
      [
        [0.001, 0],
        [0.12, 0.01],
        [0.17, 0.05],
        [0.2, 0.08, 1],
        [0.2, 0.14, 1],
        [0.165, 0.17],
        [0.16, 0.5, 1],
        [0.18, 0.52],
        [0.18, 0.58, 1],
        [0.155, 0.6],
        [0.145, 1.2, 1],
        [0.165, 1.22],
        [0.165, 1.28, 1],
        [0.14, 1.3],
        [0.125, 2, 1],
        [0.15, 2.08],
        [0.17, 2.16],
        [0.17, 2.22, 1],
        [0.1, 2.24],
        [0.07, 2.3],
        [0.09, 2.36],
        [0.06, 2.42],
        [0.001, 2.43],
      ],
      28,
      stone,
      '#d3ccbd',
    );
  turn(
    M,
    0,
    4.12,
    0,
    [
      [0.86, 0, 1],
      [0.86, 0.1, 1],
      [0.84, 0.16],
      [0.8, 0.22],
      [0.72, 0.24, 1],
      [0.72, 0.28],
      [0.76, 0.33],
      [0.74, 0.4],
      [0.6, 0.44],
      [0.57, 0.5],
    ],
    64,
    stone,
    w,
  );
  turn(
    M,
    0,
    0,
    0,
    [
      [0.56, 4.6],
      [0.56, 6],
      [0.545, 8],
      [0.52, 10],
      [0.485, 12.3],
    ],
    160,
    stone,
    w,
    [4.62, 12.28, 20, 0.045],
  );
  for (const y of [6.6, 8.7, 10.8]) {
    turn(
      M,
      0,
      y,
      0,
      [
        [0.5, -0.02],
        [0.585, 0],
        [0.61, 0.04],
        [0.61, 0.16],
        [0.585, 0.2],
        [0.5, 0.22],
      ],
      64,
      stone,
      w,
    );
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * T2;
      turn(
        M,
        cos(a) * 0.61,
        y + 0.06,
        sin(a) * 0.61,
        [
          [0.001, -0.04],
          [0.035, -0.02],
          [0.045, 0.02],
          [0.035, 0.06],
          [0.001, 0.08],
        ],
        8,
        stone,
        w,
      );
    }
  }
  turn(
    M,
    0,
    12.28,
    0,
    [
      [0.48, 0],
      [0.54, 0.02],
      [0.55, 0.06],
      [0.5, 0.1],
      [0.47, 0.14],
      [0.47, 0.5],
      [0.52, 0.8],
      [0.62, 1],
      [0.66, 1.04],
    ],
    48,
    stone,
    w,
  );
  leaves(M, 12.4, 0.48, 0.46, 8, 0.16, stone, w);
  leaves(M, 12.42, 0.47, 0.78, 8, 0.24, stone, w, 0.5);
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    pipe(
      M,
      Array.from({ length: 22 }, (_, i) => {
        const t = i / 21,
          a = t * 9.5 + PI,
          r = 0.17 * (1 - t * 0.85),
          q = 0.62 + cos(a) * -r;
        return [x * q * 0.92, 13.2 + sin(a) * r - 0.04, z * q * 0.92, 0.045 * (1 - t * 0.5)];
      }),
      7,
      stone,
      w,
    );
  square(
    M,
    [
      [0.72, 13.32],
      [0.78, 13.36],
      [0.78, 13.42],
      [0.84, 13.46],
      [0.84, 13.56],
      [0.7, 13.6],
      [0.46, 13.62],
      [0.46, 13.7],
      [0.4, 13.75],
      [0.4, 14.22],
      [0.46, 14.26],
      [0.48, 14.34],
      [0.4, 14.36],
      [0, 14.36],
    ],
    0,
    stone,
    w,
  );
  put(M, S.liberty, 0, 14.35, 0, 0, 1.06, stone, w);
}
function leaves2(M, G, a, b, h) {
  const n = 26;
  for (let i = 0; i < n; i++) {
    const x = lp(a, b, (i + 0.5) / n);
    box(M, G, x - 0.02, x + 0.02, h, h + 0.06, 0.05, 0.085, stone, '#e9e5db');
  }
}
// the fall of Pulaski: horse and rider in low relief, all rounded forms
function relief(M, G) {
  const c = '#e4dfd3',
    e = (x, y, rx, ry, d, a = 0) => {
      const R = [];
      for (let i = 0; i <= 6; i++) {
        const t = ((i / 6) * PI) / 2;
        R.push(
          Array.from({ length: 17 }, (_, j) => {
            const b = (j / 16) * T2,
              u = cos(b) * rx * cos(t),
              v = sin(b) * ry * cos(t);
            return P(G, x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), sin(t) * d);
          }),
        );
      }
      sheet(M, R, stone, c, { wrap: 1, flip: G.a[0] < 0 || G.n[2] < 0 ? 0 : 0 });
    },
    y = 2.2;
  e(0.02, y, 0.34, 0.15, 0.11, 0.28);
  e(0.34, y + 0.26, 0.19, 0.085, 0.1, 1.05);
  e(0.47, y + 0.43, 0.13, 0.055, 0.09, -0.35);
  e(-0.3, y - 0.08, 0.16, 0.15, 0.11);
  for (const [x, Y, a, l] of [
    [0.28, y - 0.14, -0.5, 0.2],
    [0.42, y - 0.02, 0.15, 0.17],
    [-0.36, y - 0.3, 1.35, 0.22],
    [-0.26, y - 0.33, 1.8, 0.22],
  ])
    e(x, Y, l, 0.035, 0.07, a);
  e(-0.52, y - 0.02, 0.17, 0.04, 0.05, 0.7);
  e(-0.08, y + 0.3, 0.085, 0.19, 0.13, -0.5);
  e(-0.17, y + 0.52, 0.06, 0.07, 0.11);
  e(-0.2, y + 0.59, 0.08, 0.025, 0.1, 0.3);
  e(0.06, y + 0.33, 0.16, 0.032, 0.1, -0.35);
  e(0.07, y + 0.06, 0.045, 0.2, 0.13, -0.3);
  e(0, y - 0.55, 0.7, 0.05, 0.04);
}
function pillar(M, S, h, who, c, bronze, k) {
  square(
    M,
    [
      [3, 0],
      [3, 0.3],
      [2.95, 0.35],
      [2.4, 0.35],
      [2.4, 0.65],
      [2.35, 0.7],
      [1.7, 0.7],
      [1.7, 1.06],
      [1.66, 1.12],
      [1.5, 1.2],
      [1.3, 1.26],
      [1.25, 1.3],
      [1.25, h * 0.3 - 0.2],
      [1.29, h * 0.3 - 0.16],
      [1.34, h * 0.3 - 0.08],
      [1.46, h * 0.3],
      [1.56, h * 0.3 + 0.04],
      [1.56, h * 0.3 + 0.14],
      [1.4, h * 0.33],
      h > 9 ? [0.95, h * 0.33] : [0, h * 0.33],
    ],
    0,
    stone,
    c,
  );
  for (const s of 'NSEW') {
    const G = frame({ N: 0, S: 0, E: 1.25, W: -1.25 }[s], 0, { N: -1.25, S: 1.25, E: 0, W: 0 }[s], s),
      t = h * 0.3 - 0.3;
    if (t > 1.7) {
      HI.panel(M, G, -0.95, 0.95, 1.42, t, 0.001, h > 9 ? stone : copper, h > 9 ? c : bronze, 0.09, 0.05);
      if (h > 9)
        mould(
          M,
          G,
          -0.8,
          0.8,
          t - 0.14,
          [
            [0, 0],
            [0.06, 0.01],
            [0.07, 0.05],
            [0, 0.07],
          ],
          stone,
          c,
        );
    }
  }
  let y = h * 0.33;
  if (h > 9) {
    square(
      M,
      [
        [0.95, h * 0.33],
        [0.95, h * 0.35],
        [0.86, h * 0.36],
        [0.86, h * 0.53],
        [0.92, h * 0.54],
        [1.08, h * 0.555],
        [1.14, h * 0.56],
        [1.14, h * 0.575],
        [0.8, h * 0.59],
        [0.62, h * 0.6],
        [0.58, h * 0.8],
        [0.62, h * 0.81],
        [0.62, h * 0.82],
        [0.74, h * 0.835],
        [0.84, h * 0.84],
        [0.84, h * 0.853],
        [0.5, h * 0.86],
        [0, h * 0.86],
      ],
      0,
      stone,
      c,
    );
    for (const s of 'NSEW') {
      const G = frame({ N: 0, S: 0, E: 0.86, W: -0.86 }[s], 0, { N: -0.86, S: 0.86, E: 0, W: 0 }[s], s);
      HI.panel(M, G, -0.62, 0.62, h * 0.38, h * 0.52, 0.001, stone, c, 0.07, 0.04);
    }
    y = h * 0.86;
  }
  put(M, S[who], 0, y, 0, 0, k, copper, bronze);
}
export function statuary(S, D, gy, duo) {
  const sq = (n) => D.squares.find((s) => s[0] === n)[2],
    g = (p) => [[p[0], gy(p[0], -p[1]), -p[1], 0]],
    out = [],
    F = D.fountain,
    J = sq('Madison Square'),
    L = sq('Lafayette Square');
  out.push(
    ...duo(
      mk((M) => {
        M.lite = true;
        monument(M, 0);
      }),
      mk((M) => pulaski(M, S)),
      g([0, 0]),
      150,
      4e3,
    ),
    ...duo(
      mk((M) => fountain(M, 0, 0, 0, 1)),
      mk((M) => park(M, S)),
      g(F),
      170,
      4e3,
    ),
    ...duo(
      mk((M) => fountain(M, 0, 0, 0, 0.62)),
      mk((M) => {
        pool(M, 0.62, '#cfcabd');
        tiers(M, S, 0.62);
      }),
      g(L),
      90,
      4e3,
    ),
    ...duo(
      mk((M) => column2(M, 0, 0, 0, 5.6, '#b8b2a6')),
      mk((M) => pillar(M, S, 5.6, 'jasper', '#b8b2a6', '#4f6a60', 1.55)),
      g(J),
      120,
      4e3,
    ),
    ...duo(
      mk((M) => column2(M, 0, 0, 0, 14.5, '#c9b99c', '#5a665c')),
      mk((M) => pillar(M, S, 14.5, 'soldier', '#c9b99c', '#55625a', 1.25)),
      g([-6, -479]),
      150,
      4e3,
    ),
  );
  return out;
}

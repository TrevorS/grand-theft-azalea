// The people nearest you: a sculpted head, real hands, hair built from strips, skin that lets light through.
import * as THREE from 'three';
const sm = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  { sin, cos, PI, min, max, abs, hypot } = Math,
  lerp = (a, b, t) => a + (b - a) * t;
const HY = 1.705,
  ga = (x, y, cx, cy, sx, sy) => Math.exp(-((x - cx) ** 2 / (2 * sx * sx) + (y - cy) ** 2 / (2 * sy * sy)));
// head surface: an egg pushed in and out by brow, sockets, nose, cheeks, lips, chin
export function head(az, el) {
  const dx = sin(az) * cos(el),
    dy = sin(el),
    dz = cos(az) * cos(el),
    up = dy > 0;
  let rx = 0.0745,
    ry = up ? 0.112 : 0.116,
    rz = dz > 0 ? 0.09 : 0.104;
  const t = max(0, -dy);
  rx *= 1 - 0.3 * sm(0.2, 0.98, t) + 0.03 * sm(0.0, 0.4, dy);
  if (dz < 0) rz *= 1 - 0.34 * sm(0.15, 0.8, t);
  let x = dx * rx,
    y = dy * ry,
    z = dz * rz;
  const f = sm(0.05, 0.4, dz),
    a = abs(x);
  if (dz > 0) z += 0.012 * sm(0.35, 0.95, t) * f;
  z +=
    f *
    (0.0045 * ga(a, y, 0.024, 0.03, 0.017, 0.007) -
      0.0135 * ga(a, y, 0.031, 0.009, 0.0125, 0.0085) +
      0.0045 * ga(a, y, 0.044, -0.012, 0.014, 0.012) +
      0.006 * ga(x, y, 0, 0.012, 0.0062, 0.014) +
      0.015 * ga(x, y, 0, -0.01, 0.0052, 0.013) +
      0.0215 * ga(x, y, 0, -0.0235, 0.0072, 0.0066) +
      0.0075 * ga(a, y, 0.0118, -0.0275, 0.0046, 0.005) -
      0.006 * ga(x, y, 0, -0.038, 0.011, 0.004) +
      0.0078 * ga(x, y, 0, -0.0475, 0.0165, 0.0036) -
      0.0042 * ga(x, y, 0, -0.0535, 0.02, 0.0018) +
      0.0085 * ga(x, y, 0, -0.0595, 0.0135, 0.0042) -
      0.004 * ga(x, y, 0, -0.069, 0.014, 0.004) +
      0.0105 * ga(x, y, 0, -0.088, 0.0135, 0.011));
  x += Math.sign(x) * (0.0035 * ga(a, y, 0.06, -0.016, 0.02, 0.016) + 0.004 * ga(z, y, -0.02, -0.055, 0.03, 0.02));
  return [x, HY + y, z + 0.004];
}
class Skin {
  constructor() {
    this.P = [];
    this.N = [];
    this.B = [];
    this.K = [];
    this.T = [];
    this.S = [];
  }
  grid(R, o) {
    const h = R.length,
      w = R[0].length,
      nr = R.map((r) => r.map(() => [0, 0, 0])),
      wr = o.wrap,
      F = [];
    for (let i = 0; i < h - 1; i++)
      for (let j = 0; j < (wr ? w : w - 1); j++) {
        const q = [
            [i, j],
            [i, (j + 1) % w],
            [i + 1, (j + 1) % w],
            [i + 1, j],
          ],
          [a, b, c, d] = q.map((t) => R[t[0]][t[1]]),
          e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
          f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]],
          n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        for (const t of q) for (let k = 0; k < 3; k++) nr[t[0]][t[1]][k] += n[k];
        F.push(q);
      }
    const s = o.flip ? -1 : 1;
    for (const r of nr)
      for (const n of r) {
        const l = hypot(...n) || 1;
        n[0] *= s / l;
        n[1] *= s / l;
        n[2] *= s / l;
      }
    for (const q of F)
      for (const k of o.flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
        const [i, j] = q[k],
          p = R[i][j],
          n = o.nf ? o.nf(p, nr[i][j]) : nr[i][j];
        this.P.push(...p);
        this.N.push(...n);
        this.B.push(o.bone, o.low ? o.low(p[1]) : 0);
        this.K.push(o.kf ? o.kf(p, i) : o.k);
        this.T.push(...(o.uv ? o.uv(p, i, j) : [0, 0, 0]));
        this.S.push(o.sw ? o.sw(i / (h - 1)) : 0);
      }
  }
  loft(rows, n, o, sq = 2) {
    const e = 2 / sq;
    this.grid(
      rows.map((r) =>
        Array.from({ length: n }, (_, j) => {
          const a = (j / n) * 2 * PI,
            c = cos(a),
            s = sin(a);
          return [r[0] + Math.sign(c) * abs(c) ** e * r[3], r[1], r[2] + Math.sign(s) * abs(s) ** e * r[4]];
        }),
      ),
      { wrap: 1, flip: rows[rows.length - 1][1] < rows[0][1], ...o },
    );
  }
  tube(pts, n, o) {
    const R = pts.map((p, i) => {
      const a = pts[max(0, i - 1)],
        b = pts[min(pts.length - 1, i + 1)],
        t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        l = hypot(...t) || 1;
      t.forEach((_, k) => (t[k] /= l));
      let u = [t[1], -t[0], 0];
      const m = hypot(...u) || 1;
      u = m < 0.01 ? [1, 0, 0] : u.map((x) => x / m);
      const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      return Array.from({ length: n }, (_, j) => {
        const A = (j / n) * 2 * PI;
        return [0, 1, 2].map((k) => p[k] + (u[k] * cos(A) + v[k] * sin(A)) * p[3]);
      });
    });
    this.grid(R, { wrap: 1, ...o });
  }
}
export function bodyHi() {
  const G = new Skin();
  let sd = 77;
  const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    H5 = { bone: 5 },
    face = (p) => [p[0], p[1] - HY, 1];
  // head, neck, ears, eyes
  const NA = 60,
    NE = 50,
    R = [];
  for (let i = 0; i <= NE; i++) {
    const t = (i / NE) * 2 - 1,
      el = ((t * 0.72 + 0.28 * t ** 3 - 0.09 * (1 - t * t)) * PI) / 2;
    R.push(
      Array.from({ length: NA }, (_, j) => {
        const s = (j / NA) * 2 - 1;
        return head(PI * (s - 0.11 * sin(2 * PI * s) * 1.35), el);
      }),
    );
  }
  G.grid(R, { ...H5, wrap: 1, k: 0, uv: face });
  G.loft(
    [
      [0, 1.43, -0.01, 0.12, 0.08],
      [0, 1.452, -0.01, 0.098, 0.076],
      [0, 1.475, -0.008, 0.075, 0.069],
      [0, 1.505, -0.004, 0.0565, 0.061],
      [0, 1.545, 0, 0.05, 0.056],
      [0, 1.59, 0.004, 0.049, 0.057],
      [0, 1.64, 0.008, 0.05, 0.06],
    ],
    20,
    { ...H5, k: 0, uv: (p) => [p[0], p[1] - HY, 0] },
  );
  for (const s of [-1, 1]) {
    const E = [];
    for (let i = 0; i <= 10; i++) {
      const el = (i / 10 - 0.5) * PI;
      E.push(
        Array.from({ length: 14 }, (_, j) => {
          const a = (j / 14) * 2 * PI,
            y = sin(el),
            z = cos(el) * cos(a),
            x = cos(el) * sin(a),
            d = max(0, x * s) * Math.exp(-(y * y + z * z) * 3) * 1.1;
          return [
            s * 0.0735 + (x - s * d) * 0.0095 + s * 0.004 * (y + 0.4),
            1.7 + y * 0.031 - z * 0.004,
            -0.01 + z * 0.0175 * (1 + 0.25 * y) - y * 0.007,
          ];
        }),
      );
    }
    G.grid(E, { ...H5, wrap: 1, k: 0, uv: () => [0, 0, 2] });
    const ex = s * 0.0305,
      ey = HY + 0.009,
      ez = 0.0665,
      ball = (rd, e0, e1, k, uv, n = 12) => {
        const Q = [];
        for (let i = 0; i <= n; i++) {
          const el = lerp(e0, e1, i / n);
          Q.push(
            Array.from({ length: 15 }, (_, j) => {
              const a = (j / 14 - 0.5) * 2.7;
              return [ex + sin(a) * cos(el) * rd, ey + sin(el) * rd, ez + cos(a) * cos(el) * rd];
            }),
          );
        }
        G.grid(Q, { ...H5, k, uv });
      };
    ball(0.0118, -1.3, 1.3, 7, (p) => [(p[0] - ex) / 0.0118, (p[1] - ey) / 0.0118, 0]);
    ball(0.0131, 0.3, 1.5, 0, (p, i) => [i, 0, 3], 5);
    ball(0.0128, -1.5, -0.52, 0, (p, i) => [5 - i, 0, 3], 5);
  }
  // shirt, sleeves, trousers
  G.loft(
    [
      [0, 0.915, 0.0, 0.168, 0.124],
      [0, 0.93, 0.0, 0.17, 0.126],
      [0, 1, 0.002, 0.158, 0.117],
      [0, 1.08, 0.006, 0.15, 0.112],
      [0, 1.17, 0.012, 0.158, 0.118],
      [0, 1.27, 0.016, 0.174, 0.125],
      [0, 1.34, 0.013, 0.188, 0.122],
      [0, 1.39, 0.006, 0.188, 0.113],
      [0, 1.42, 0.001, 0.176, 0.102],
      [0, 1.444, -0.004, 0.146, 0.09],
      [0, 1.463, -0.007, 0.111, 0.08],
      [0, 1.476, -0.007, 0.084, 0.072],
      [0, 1.483, -0.006, 0.076, 0.069],
      [0, 1.474, -0.006, 0.068, 0.062],
    ],
    36,
    { bone: 0, k: 1 },
    2.75,
  );
  G.loft(
    [
      [0, 0.86, 0, 0.1, 0.09],
      [0, 0.9, 0, 0.163, 0.118],
      [0, 0.97, 0, 0.158, 0.114],
    ],
    24,
    { bone: 0, k: 2 },
    2.3,
  );
  for (const s of [-1, 1]) {
    const el = (y) => 1 - sm(1.05, 1.18, y),
      kn = (y) => 1 - sm(0.41, 0.58, y),
      A = { bone: s < 0 ? 1 : 2, low: el },
      L = { bone: s < 0 ? 3 : 4, low: kn };
    G.loft(
      [
        [s * 0.142, 1.436, -0.001, 0.001, 0.001],
        [s * 0.148, 1.433, -0.001, 0.024, 0.036],
        [s * 0.166, 1.42, 0, 0.041, 0.05],
        [s * 0.182, 1.392, 0.001, 0.0525, 0.058],
        [s * 0.195, 1.35, 0.002, 0.0555, 0.062],
        [s * 0.206, 1.28, 0, 0.057, 0.065],
        [s * 0.213, 1.2, 0, 0.0605, 0.067],
        [s * 0.2135, 1.186, 0, 0.0605, 0.067],
        [s * 0.2135, 1.187, 0, 0.0545, 0.06],
        [s * 0.213, 1.22, 0, 0.05, 0.055],
      ],
      20,
      { ...A, k: 1 },
    );
    G.loft(
      [
        [s * 0.209, 1.26, 0, 0.047, 0.052],
        [s * 0.214, 1.19, 0, 0.043, 0.047],
        [s * 0.2185, 1.13, 0, 0.0385, 0.042],
        [s * 0.221, 1.08, 0.002, 0.041, 0.044],
        [s * 0.224, 1.02, 0.004, 0.0395, 0.042],
        [s * 0.227, 0.95, 0.006, 0.0325, 0.036],
        [s * 0.2285, 0.89, 0.008, 0.0245, 0.0305],
        [s * 0.2285, 0.868, 0.009, 0.0225, 0.031],
      ],
      18,
      { ...A, k: 5, uv: () => [0, 0, 4] },
    );
    const hz = 0.012,
      ix = -s;
    G.loft(
      [
        [s * 0.2285, 0.876, 0.009, 0.0225, 0.031],
        [s * 0.2288, 0.855, hz, 0.0205, 0.036],
        [s * 0.2288, 0.828, hz, 0.0185, 0.0415],
        [s * 0.228, 0.8, hz, 0.0165, 0.0425],
        [s * 0.227, 0.784, hz, 0.0125, 0.0405],
        [s * 0.227, 0.78, hz, 0.004, 0.03],
      ],
      16,
      { ...A, k: 0, uv: () => [0, 0, 5] },
      2.6,
    );
    for (let f = 0; f < 4; f++) {
      const z = hz + 0.031 - f * 0.0205,
        l = [0.07, 0.079, 0.074, 0.058][f],
        c = 0.02 + f * 0.004,
        y0 = 0.792 - (f === 3 ? 0.005 : 0),
        rd = f === 3 ? 0.0076 : 0.0088,
        pt = (t) => [s * 0.2275 + ix * c * t * t * 1.5, y0 - l * t * (1 - 0.12 * t), z - (f - 1.5) * 0.003 * t];
      G.tube(
        [
          [...pt(0), rd],
          [...pt(0.3), rd * 1.02],
          [...pt(0.4), rd * 1.08],
          [...pt(0.65), rd * 0.95],
          [...pt(0.74), rd * 0.98],
          [...pt(0.93), rd * 0.82],
          [...pt(1), rd * 0.3],
        ],
        8,
        { ...A, k: 0, uv: (p, i) => [i / 6, 0, 5] },
      );
    }
    G.tube(
      [
        [s * 0.227, 0.858, hz + 0.026, 0.011],
        [s * 0.223 + ix * 0.004, 0.832, hz + 0.043, 0.0118],
        [s * 0.219 + ix * 0.006, 0.806, hz + 0.051, 0.0102],
        [s * 0.217 + ix * 0.008, 0.787, hz + 0.052, 0.0095],
        [s * 0.216 + ix * 0.009, 0.776, hz + 0.051, 0.004],
      ],
      8,
      { ...A, k: 0, uv: (p, i) => [i / 4, 0, 5] },
    );
    G.loft(
      [
        [s * 0.083, 0.935, 0, 0.066, 0.084],
        [s * 0.087, 0.87, 0, 0.087, 0.1],
        [s * 0.091, 0.78, 0, 0.082, 0.093],
        [s * 0.093, 0.68, 0.002, 0.074, 0.084],
        [s * 0.0945, 0.58, 0.005, 0.0705, 0.0785],
        [s * 0.0945, 0.557, 0.005, 0.0715, 0.0795],
        [s * 0.0945, 0.551, 0.005, 0.064, 0.0715],
        [s * 0.095, 0.5, 0.007, 0.062, 0.069],
        [s * 0.0955, 0.4, -0.003, 0.0605, 0.068],
        [s * 0.096, 0.28, -0.004, 0.056, 0.063],
        [s * 0.0965, 0.16, -0.002, 0.052, 0.06],
        [s * 0.0965, 0.085, 0.002, 0.054, 0.063],
        [s * 0.0965, 0.07, 0.003, 0.0545, 0.064],
        [s * 0.0965, 0.074, 0.003, 0.046, 0.054],
      ],
      20,
      { ...L, kf: (p) => (p[1] > 0.554 ? 2 : 6), uv: () => [0, 0, 6] },
    );
    G.loft(
      [
        [s * 0.097, 0, 0.046, 0.041, 0.124],
        [s * 0.097, 0.006, 0.046, 0.0475, 0.135],
        [s * 0.097, 0.026, 0.046, 0.0485, 0.136],
        [s * 0.097, 0.029, 0.045, 0.045, 0.13],
        [s * 0.097, 0.05, 0.038, 0.0445, 0.122],
        [s * 0.097, 0.072, 0.02, 0.0425, 0.094],
        [s * 0.097, 0.095, 0.002, 0.0415, 0.064],
        [s * 0.097, 0.125, -0.004, 0.039, 0.05],
        [s * 0.097, 0.128, -0.004, 0.03, 0.04],
      ],
      22,
      { ...L, k: 3 },
      2.25,
    );
  }
  // skirt and hat, only drawn for people who wear them
  G.loft(
    [
      [0, 0.99, 0, 0.163, 0.121],
      [0, 0.88, 0, 0.196, 0.162],
      [0, 0.7, 0, 0.224, 0.2],
      [0, 0.52, 0, 0.25, 0.236],
      [0, 0.515, 0, 0.245, 0.23],
    ].reverse(),
    28,
    { bone: 6, k: 12 },
  );
  G.loft(
    [
      [0, 1.752, 0.004, 0.17, 0.185],
      [0, 1.756, 0.004, 0.2, 0.215],
      [0, 1.763, 0.004, 0.2, 0.215],
      [0, 1.77, 0.004, 0.1, 0.118],
      [0, 1.8, 0.003, 0.096, 0.114],
      [0, 1.875, 0, 0.084, 0.1],
      [0, 1.892, 0, 0.06, 0.075],
      [0, 1.893, 0, 0.001, 0.001],
    ],
    28,
    { ...H5, k: 15 },
  );
  // hair, strip by strip
  const strand = (path, w, k, rn) => {
    const n = path.length,
      Q = path.map((p, i) => {
        const a = path[max(0, i - 1)],
          b = path[min(n - 1, i + 1)],
          t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          o = [p[0], (p[1] - HY) * 0.75, p[2]],
          c = [t[1] * o[2] - t[2] * o[1], t[2] * o[0] - t[0] * o[2], t[0] * o[1] - t[1] * o[0]],
          l = hypot(...c) || 1,
          q = w * (i === n - 1 ? 0.25 : i ? 1 : 0.7),
          tl = hypot(...t) || 1;
        path[i].t = t.map((x) => (x / tl) * (0.4 + 0.6 * rn));
        return [-1, 1].map((s) => c.map((x, m) => p[m] + (x / l) * q * s));
      });
    G.grid(Q, {
      ...H5,
      k,
      uv: (p, i) => path[i].t,
      sw: (t) => (k === 14 ? t * t : 0),
      nf: (p) => {
        const o = [p[0], (p[1] - HY + 0.02) * 0.8, p[2] + 0.004],
          l = hypot(...o) || 1;
        return o.map((x) => x / l);
      },
    });
  };
  const hl = (az) => {
      const a = abs(az);
      return a < 0.9
        ? 0.62 - 0.05 * cos(a * 5)
        : a < 1.35
          ? lerp(0.62, 0.1, sm(0.9, 1.25, a))
          : a < 1.75
            ? lerp(0.1, 0.22, sm(1.35, 1.5, a)) - 0.35 * sm(1.6, 1.75, a)
            : -0.42;
    },
    wrap = (a) => Math.atan2(sin(a), cos(a));
  for (let i = 0; i < 900; i++) {
    const az = (r() * 2 - 1) * PI,
      h0 = hl(az),
      el = Math.asin(lerp(sin(h0), 0.999, r())),
      top = sm(0.45, 1, el),
      L = lerp(0.2, 0.52, r()) * (0.55 + 0.6 * top),
      dir = Math.sign(az || 1),
      th = lerp(0.004, 0.019, top) * (0.5 + 0.8 * r()),
      path = [];
    for (let q = 0; q < 4; q++) {
      const t = q / 3,
        fr = sm(1.3, 0.2, abs(az)) * top,
        e = el - L * t * (1 - fr * 0.75),
        a = az + (fr * 0.75 * (r() < 0.5 ? 1 : 1) + dir * 0.15 * top) * t * L * 2.2,
        p = head(wrap(a), max(e, hl(wrap(a)) - 0.16)),
        k = th * (sin(t * 2.4) * 1.1 + 0.15),
        o = [p[0], p[1] - HY, p[2]],
        l = hypot(...o);
      path.push(o.map((x, m) => x + (x / l) * (k + 0.001) + (m === 1 ? HY : 0)));
    }
    strand(path, 0.0026 + 0.0022 * r(), 4, r());
  }
  for (let i = 0; i < 620; i++) {
    const sd2 = r() < 0.5 ? -1 : 1,
      az0 = sd2 * lerp(0.02, PI, Math.sqrt(r())),
      el = Math.asin(lerp(sin(max(0.15, hl(az0))), 0.995, r())),
      azE = sd2 * max(abs(az0) + 0.55 * (1 - abs(az0) / PI), 1.32 + 0.3 * r()),
      len = 1.4 + r() * 0.09,
      path = [],
      th = 0.004 + 0.013 * r();
    for (let q = 0; q < 5; q++) {
      const t = q / 4,
        a = lerp(az0, azE, sm(0, 0.8, t)),
        e = lerp(el, -0.12, t),
        p = head(a, e),
        o = [p[0], p[1] - HY, p[2]],
        l = hypot(...o);
      path.push(o.map((x, m) => x + (x / l) * (th + 0.004 * t) + (m === 1 ? HY : 0)));
    }
    const e = path[4],
      bk = sm(1.3, 2.3, abs(azE));
    for (let q = 1; q < 5; q++) {
      const t = q / 4,
        y = lerp(e[1], len, t);
      path.push([
        lerp(e[0], e[0] * (1.05 + 0.12 * bk), t) + sin(t * 5 + i) * 0.003,
        y,
        lerp(e[2], min(e[2] - 0.012, -0.075 - 0.025 * r()) * lerp(0.4, 1, bk) + (1 - bk) * 0.012, t),
      ]);
    }
    strand(path, 0.0034 + 0.0026 * r(), 14, r());
  }
  for (let i = 0; i < G.K.length; i++)
    if (G.B[i * 2] === 5) {
      G.P[i * 3 + 1] -=
        G.P[i * 3 + 1] < 1.6 && G.K[i] === 0 && G.T[i * 3 + 2] === 0 ? 0.055 * sm(1.455, 1.6, G.P[i * 3 + 1]) : 0.055;
    }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(G.P, 3));
  g.setAttribute(
    'normal',
    new THREE.BufferAttribute(
      Int8Array.from(G.N, (v) => v * 127),
      3,
      true,
    ),
  );
  g.setAttribute('aB', new THREE.Float32BufferAttribute(G.B, 2));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(G.K, 1));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(G.T, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(G.S, 1));
  return g;
}

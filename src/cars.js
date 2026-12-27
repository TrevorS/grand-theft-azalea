// Cars up close: bodies drawn as smooth sections, cut-out cabins with seats behind real glass, lamps, wheels, driver.
import * as THREE from 'three';
const { sin, cos, PI, min, max, abs, sqrt, pow, sign, hypot } = Math,
  cl = (x, a = 0, b = 1) => min(b, max(a, x)),
  sm = (a, b, x) => {
    const t = cl((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  lp = (a, b, t) => a + (b - a) * t,
  se = (s, p) => (s >= 1 ? 1 : pow(max(0, 1 - pow(1 - max(0, s), p)), 1 / p));
export class G {
  constructor() {
    this.p = [];
    this.n = [];
    this.k = [];
    this.w = [];
    this.d = [];
    this.wh = [0, 0, 0, 0];
    this.dz = null;
  }
  v(p, n, k, uv) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.k.push(k);
    this.w.push(...this.wh);
    if (uv) this.d.push(uv[0], uv[1], 0, 0);
    else {
      const D = this.dz;
      this.d.push(p[2] - D[0], p[2] - D[1], p[2] - D[2], p[1] - D[3]);
    }
  }
  tri(a, b, c, k) {
    const e = [0, 1, 2].map((i) => b[i] - a[i]),
      f = [0, 1, 2].map((i) => c[i] - a[i]),
      n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
      l = hypot(...n);
    if (l < 1e-9) return;
    for (const p of [a, b, c])
      this.v(
        p,
        n.map((x) => x / l),
        k,
      );
  }
  quad(a, b, c, d, k) {
    this.tri(a, b, c, k);
    this.tri(a, c, d, k);
  }
  // smooth sheet; kind(i,j) -> number, or [other, number] to send a cell elsewhere, or null for a hole
  grid(R, kind, o = {}) {
    const H = R.length,
      W = R[0].length,
      nr = R.map((r) => r.map(() => [0, 0, 0])),
      F = [];
    for (let i = 0; i < H - 1; i++)
      for (let j = 0; j < W - 1; j++) {
        const a = R[i][j],
          b = R[i][j + 1],
          c = R[i + 1][j + 1],
          d = R[i + 1][j],
          e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
          f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]],
          n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
          l = hypot(...n) || 1,
          q = sqrt(l) / l;
        for (const [y, x] of [
          [i, j],
          [i, j + 1],
          [i + 1, j + 1],
          [i + 1, j],
        ])
          for (let z = 0; z < 3; z++) nr[y][x][z] += n[z] * q;
        const k = kind(i, j);
        if (k != null) F.push([i, j, k]);
      }
    if (o.wrap) for (const r of nr) for (let z = 0; z < 3; z++) r[0][z] = r[W - 1][z] = r[0][z] + r[W - 1][z];
    const s = o.flip ? -1 : 1;
    for (const r of nr)
      for (const n of r) {
        const l = hypot(...n) || 1;
        n[0] *= s / l;
        n[1] *= s / l;
        n[2] *= s / l;
      }
    for (const [i, j, k] of F) {
      const T = Array.isArray(k) ? k[0] : this,
        kk = Array.isArray(k) ? k[1] : k;
      for (const [y, x] of o.flip
        ? [
            [0, 0],
            [1, 1],
            [0, 1],
            [0, 0],
            [1, 0],
            [1, 1],
          ]
        : [
            [0, 0],
            [0, 1],
            [1, 1],
            [0, 0],
            [1, 1],
            [1, 0],
          ])
        T.v(R[i + y][j + x], nr[i + y][j + x], kk, o.uv && [(j + x) / (W - 1), (i + y) / (H - 1)]);
    }
  }
  // a sheet that works out for itself which way is out
  out(R, kind, c = [0, 0.7, 0], o = {}) {
    let t = 0;
    for (let i = 0; i < R.length - 1; i++)
      for (let j = 0; j < R[0].length - 1; j++) {
        const a = R[i][j],
          b = R[i][j + 1],
          e = R[i + 1][j + 1],
          d = R[i + 1][j],
          u = [e[0] - a[0], e[1] - a[1], e[2] - a[2]],
          v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]],
          q = typeof c === 'function' ? c(a) : [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
        t += (u[1] * v[2] - u[2] * v[1]) * q[0] + (u[2] * v[0] - u[0] * v[2]) * q[1] + (u[0] * v[1] - u[1] * v[0]) * q[2];
      }
    this.grid(R, kind, { ...o, flip: t < 0 });
  }
  pad(c, h, k, tilt = 0, e = 0.5, n = 12, m = 9) {
    const q = (x, p) => sign(x) * pow(abs(x), p),
      R = [];
    for (let i = 0; i <= m; i++) {
      const a = (i / m - 0.5) * PI,
        r = [];
      for (let j = 0; j <= n; j++) {
        const b = (j / n) * 2 * PI,
          x = q(cos(a), e) * q(cos(b), e) * h[0],
          y = q(sin(a), e) * h[1],
          z = q(cos(a), e) * q(sin(b), e) * h[2];
        r.push([c[0] + x, c[1] + y * cos(tilt) - z * sin(tilt), c[2] + y * sin(tilt) + z * cos(tilt)]);
      }
      R.push(r);
    }
    this.grid(R, () => k, { wrap: 1, flip: 1 });
  }
  tube(P, r, k, n = 7) {
    const R = P.map((p, i) => {
      const a = P[max(0, i - 1)],
        b = P[min(P.length - 1, i + 1)],
        t = [0, 1, 2].map((j) => b[j] - a[j]),
        l = hypot(...t) || 1;
      t.forEach((_, j) => (t[j] /= l));
      let u = abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2];
      u = u.map((x, j) => x - t[j] * d);
      const m = hypot(...u);
      u = u.map((x) => x / m);
      const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      return Array.from({ length: n + 1 }, (_, j) => {
        const A = (j / n) * 2 * PI;
        return [0, 1, 2].map((q) => p[q] + (u[q] * cos(A) + v[q] * sin(A)) * r);
      });
    });
    this.grid(R, () => k, { wrap: 1 });
  }
  lathe(x, y, z, pr, n, k) {
    const R = pr.map(([dx, r]) =>
      Array.from({ length: n + 1 }, (_, j) => {
        const a = (j / n) * 2 * PI;
        return [x + dx, y + cos(a) * r, z + sin(a) * r];
      }),
    );
    this.grid(R, typeof k === 'function' ? k : () => k, { wrap: 1, flip: pr.flip });
  }
  wheel(x, y, z, r, w, front, s, style) {
    this.wh = [y, z, front, 1];
    const h = w / 2,
      ri = r * 0.69,
      L = (a, k, n = 34) =>
        this.lathe(
          x,
          y,
          z,
          a.map(([d, q]) => [s * d, q]),
          n,
          k,
        );
    const f = (p) => {
      p.flip = s > 0;
      return p;
    };
    L(
      f([
        [-h + 0.01, ri],
        [-h, r * 0.84],
        [-h + 0.006, r * 0.93],
        [-h + 0.03, r * 0.99],
        [-h + 0.05, r],
        [h - 0.05, r],
        [h - 0.03, r * 0.99],
        [h - 0.004, r * 0.93],
        [h + 0.004, r * 0.84],
        [h - 0.012, ri],
      ]),
      2,
    );
    L(
      f([
        [h - 0.012, ri],
        [h + 0.002, ri * 0.985],
        [h - 0.012, ri * 0.95],
        [h - 0.05, ri * 0.92],
        [-h * 0.5, ri * 0.9],
      ]),
      3,
    );
    L(
      f([
        [-h * 0.1, ri * 0.9],
        [-h * 0.1, ri * 0.1],
      ]),
      2,
      18,
    );
    L(
      f([
        [h * 0.18, r * 0.5],
        [h * 0.18, r * 0.2],
      ]),
      13,
      26,
    );
    L(
      f([
        [h * 0.62, r * 0.13],
        [h * 0.66, r * 0.11],
        [h * 0.68, 0.001],
      ]),
      3,
      14,
    );
    const N = style === 1 ? 5 : style === 2 ? 6 : 10;
    for (let q = 0; q < N; q++)
      for (const tw of style === 1 ? [-0.17, 0.17] : [0]) {
        const a = (q / N) * 2 * PI + (style === 0 ? 0 : 0),
          wd = style === 1 ? 0.021 : style === 2 ? 0.04 : 0.017,
          S = [];
        for (let i = 0; i <= 5; i++) {
          const t = i / 5,
            R = lp(r * 0.1, ri * 0.955, t),
            A = a + tw * sm(0, 0.9, t),
            c = [cos(A), sin(A)],
            e = [-c[1], c[0]],
            W = wd * (1 + 0.25 * t * t),
            X = h * (0.62 - 0.1 * sin(t * PI) + 0.28 * t * t),
            pt = (u, d) => [x + s * (X - d), y + c[0] * R + e[0] * u, z + c[1] * R + e[1] * u];
          S.push([pt(-W, 0.045), pt(-W * 0.8, 0.006), pt(0, 0), pt(W * 0.8, 0.006), pt(W, 0.045)]);
        }
        this.grid(S, () => 3, { flip: s < 0 });
      }
    for (let q = 0; q < 5; q++) {
      const a = (q / 5) * 2 * PI + 0.3;
      this.pad([x + s * h * 0.64, y + cos(a) * r * 0.085, z + sin(a) * r * 0.085], [0.006, 0.008, 0.008], 13, 0, 0.8, 6, 4);
    }
    this.wh = [0, 0, 0, 0];
  }
  done(lo) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute(
      'normal',
      new THREE.BufferAttribute(
        Int16Array.from(this.n, (v) => v * 32767),
        3,
        true,
      ),
    );
    g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 1));
    g.setAttribute('aW', new THREE.Float32BufferAttribute(this.w, 4));
    if (!lo) g.setAttribute('aD', new THREE.Float32BufferAttribute(this.d, 4));
    return g;
  }
}
// z runs from tail (-) to nose (+), y up. Every body is drawn from a few long curves, the way cars are:
// sill, shoulder crease and top edge run right round the car; the cabin is a second set of rings on top.
const cv = (P, x) => {
  if (x <= P[0][0]) return P[0][1];
  for (let i = 0; i < P.length - 1; i++)
    if (x <= P[i + 1][0]) {
      const a = P[max(0, i - 1)],
        b = P[i],
        c = P[i + 1],
        d = P[min(P.length - 1, i + 2)],
        h = c[0] - b[0],
        t = (x - b[0]) / h,
        m0 = i ? (c[1] - a[1]) / (c[0] - a[0]) : (c[1] - b[1]) / h,
        m1 = i < P.length - 2 ? (d[1] - b[1]) / (d[0] - b[0]) : (c[1] - b[1]) / h,
        u = t * t,
        v = u * t;
      return (2 * v - 3 * u + 1) * b[1] + (v - 2 * u + t) * h * m0 + (3 * u - 2 * v) * c[1] + (v - u) * h * m1;
    }
  return P[P.length - 1][1];
};
export const SPEC = {
  sedan: {
    W: 1.87,
    H: 1.445,
    zN: 2.35,
    zT: -2.46,
    wb: [-1.42, 1.44],
    r: 0.35,
    yt: [
      [-2.46, 1.045],
      [-2, 1.05],
      [-1.2, 1.0],
      [0.2, 0.965],
      [1.05, 0.95],
      [1.7, 0.86],
      [2.35, 0.7],
    ],
    gap: [
      [-2.46, 0.15],
      [0, 0.125],
      [1.5, 0.11],
      [2.35, 0.06],
    ],
    ws: 1.24,
    rf: 0.4,
    rr: -1.16,
    rg: -1.98,
    nF: 2.5,
    nR: 2.9,
    B: 0.455,
    C: 0.8,
    a: 1.02,
    c: 0.93,
    st: 0,
    dome: 0.012,
    spoil: 0.02,
    door: [0.98, -0.13, -1.04],
  },
  hatch: {
    W: 1.8,
    H: 1.47,
    zN: 2.13,
    zT: -2.13,
    wb: [-1.3, 1.33],
    r: 0.335,
    yt: [
      [-2.13, 1.09],
      [-1.4, 1.05],
      [0, 0.985],
      [1, 0.955],
      [1.6, 0.885],
      [2.13, 0.74],
    ],
    gap: [
      [-2.13, 0.17],
      [0, 0.13],
      [1.4, 0.12],
      [2.13, 0.07],
    ],
    ws: 1.14,
    rf: 0.3,
    rr: -1.56,
    rg: -2.02,
    nF: 2.4,
    nR: 2.7,
    B: 0.4,
    C: 0.72,
    a: 1.02,
    c: 0.9,
    st: 1,
    dome: 0.01,
    roofLip: 1,
    door: [0.95, -0.16, -1.0],
  },
  suv: {
    W: 1.95,
    H: 1.74,
    zN: 2.38,
    zT: -2.4,
    wb: [-1.42, 1.44],
    r: 0.39,
    lift: 0.07,
    clad: 1,
    rails: 1,
    yt: [
      [-2.4, 1.2],
      [-1.6, 1.17],
      [0, 1.12],
      [1, 1.1],
      [1.7, 1.05],
      [2.38, 0.93],
    ],
    gap: [
      [-2.4, 0.2],
      [0, 0.15],
      [1.4, 0.14],
      [2.38, 0.1],
    ],
    ws: 1.22,
    rf: 0.4,
    rr: -1.85,
    rg: -2.3,
    nF: 2.9,
    nR: 3.1,
    B: 0.37,
    C: 0.66,
    D: 0.9,
    a: 1.04,
    c: 0.93,
    st: 1,
    dome: 0.016,
    roofLip: 1,
    door: [1.02, -0.08, -1.05],
  },
  pickup: {
    W: 2.03,
    H: 1.9,
    zN: 2.86,
    zT: -2.9,
    wb: [-1.83, 1.84],
    r: 0.415,
    lift: 0.13,
    bed: 1,
    yt: [
      [-2.9, 1.27],
      [-0.8, 1.25],
      [0.6, 1.235],
      [1.6, 1.22],
      [2.2, 1.19],
      [2.86, 1.1],
    ],
    gap: [
      [-2.9, 0.24],
      [0, 0.2],
      [1.8, 0.19],
      [2.86, 0.16],
    ],
    ws: 1.62,
    rf: 0.92,
    rr: -0.62,
    rg: -0.78,
    nF: 3.5,
    nR: 6,
    B: 0.51,
    a: 1.05,
    c: 1.1,
    st: 2,
    dome: 0.03,
    clad: 1,
    door: [1.42, 0.32, -0.62],
  },
  cabrio: {
    W: 1.88,
    H: 1.27,
    zN: 2.2,
    zT: -2.2,
    wb: [-1.27, 1.36],
    r: 0.35,
    open: 1,
    yt: [
      [-2.2, 0.99],
      [-1.6, 0.995],
      [-0.9, 0.95],
      [0.4, 0.9],
      [1.1, 0.885],
      [1.7, 0.8],
      [2.2, 0.63],
    ],
    gap: [
      [-2.2, 0.16],
      [-1.2, 0.15],
      [0.2, 0.105],
      [1.4, 0.13],
      [2.2, 0.06],
    ],
    ws: 0.98,
    rf: 0.36,
    rr: -0.9,
    rg: -1.05,
    nF: 2.25,
    nR: 2.5,
    B: 0.5,
    a: 1,
    c: 0.9,
    st: 1,
    dome: 0.022,
    spoil: 0.03,
    hip: 0.035,
    door: [0.9, -0.42, -3],
  },
  van: {
    W: 2.0,
    H: 2.05,
    zN: 2.6,
    zT: -2.58,
    wb: [-1.5, 1.6],
    r: 0.36,
    lift: 0.03,
    yt: [
      [-2.58, 1.13],
      [0, 1.12],
      [1.3, 1.11],
      [1.9, 1.04],
      [2.6, 0.84],
    ],
    gap: [
      [-2.58, 0.2],
      [0, 0.18],
      [1.6, 0.16],
      [2.6, 0.08],
    ],
    ws: 1.86,
    rf: 0.98,
    rr: -2.36,
    rg: -2.5,
    nF: 2.7,
    nR: 5,
    B: 0.335,
    C: 0.37,
    D: 0.985,
    a: 1.05,
    c: 1.12,
    st: 2,
    dome: 0.008,
    box: 1,
    door: [1.52, 0.42, -0.82],
  },
};
for (const k in SPEC) {
  const s = SPEC[k];
  s.L = s.zN - s.zT;
}
// how far each height sits in from full width, and how the nose and tail lean, from sill (0) to crease (1) to top edge (2)
const SIDE = [
    [0, -0.085],
    [0.12, -0.03],
    [0.24, -0.022],
    [0.45, -0.034],
    [0.7, -0.012],
    [0.9, -0.006],
    [1, 0],
  ],
  NOSE = [
    [0, -0.13],
    [0.14, -0.035],
    [0.4, 0],
    [0.7, -0.012],
    [1, -0.05],
    [2, -0.12],
  ],
  TAIL = [
    [0, -0.15],
    [0.16, -0.03],
    [0.42, 0],
    [0.6, -0.012],
    [1, -0.055],
    [2, -0.045],
  ];
export function hiCar(s, lod = 0) {
  const g = new G(),
    gl = lod ? g : new G(),
    { W, H, r, zN, zT } = s,
    lift = s.lift || 0,
    sill = 0.175 + lift,
    dF = Math.min(0.62, zN - s.wb[1] - r - 0.075),
    dR = s.bed || s.box ? 0.16 : Math.min(0.55, s.wb[0] - r - zT - 0.075),
    z0 = zN - dF,
    z1 = zT + dR,
    Rw = r + 0.055,
    yt0 = (z) => cv(s.yt, z),
    gap = (z) => cv(s.gap, z),
    yc = (z) => yt0(z) - gap(z),
    up = s.bed || s.clad ? 0.55 : 1;
  g.dz = gl.dz = [...s.door, yt0(s.ws)];
  const yb = (z) => sill + 0.05 * sm(z0 - 0.1, zN, z) + (s.bed ? 0.16 : 0.1) * sm(z1 + 0.15, zT, z),
    arch = (z, y) => {
      for (const w of s.wb) {
        const d = abs(z - w);
        if (d < Rw) y = max(y, r + sqrt(Rw * Rw - d * d));
      }
      return y;
    },
    plan = (z) =>
      1 - 0.035 * pow(cl((z - 0.6) / (zN - 0.6)), 2) - 0.045 * pow(cl((-z - 0.8) / (-zT - 0.8)), 2) * (s.bed || s.box ? 0.4 : 1);
  const flare = (z, y) => {
    let f = 0;
    for (const w of s.wb) {
      const d = hypot(z - w, y - r);
      f +=
        (s.clad ? 0.014 : 0.02) * Math.exp(-pow((d - Rw) / 0.085, 2)) +
        (s.hip || 0.012) * Math.exp(-pow((z - w) / 0.5, 2)) * sm(r, r + 0.55, y);
    }
    return f;
  };
  // lev: 0 sill .. 1 crease .. 2 top edge. col: { f: angle } round the nose, { z } along the side, { b: angle } round the tail
  const inset = (l) => (l <= 1 ? cv(SIDE, l) : -0.004 - 0.014 * (l - 1) - 0.05 * pow(l - 1, 2.4)),
    wave = (l) => (l > 0.9 && l < 1 ? -0.009 * sin((l - 0.9) * 10 * PI) : 0),
    lean = (T, l) => cv(T, l) * up,
    at = (c, l) => {
      let z,
        x,
        zn,
        e = 1;
      if (c.z != null) {
        zn = z = c.z;
      } else {
        const F = c.f != null,
          th = F ? c.f : c.b,
          n = F ? s.nF : s.nR,
          d = F ? dF : dR,
          C = pow(max(0, cos(th)), 2 / n),
          S = pow(max(0, sin(th)), 2 / n);
        e = S;
        zn = F ? z0 + d * C : z1 - d * C;
        z = F ? z0 + (d + lean(NOSE, l)) * C : z1 - (d + lean(TAIL, l) + (s.spoil && l > 1.7 ? s.spoil * (l - 1.7) * 3 : 0)) * C;
      }
      const a = yb(zn),
        c1 = yc(zn),
        t = yt0(zn);
      let y = l <= 1 ? lp(a, c1, l) : lp(c1, t, l - 1);
      if (l <= 1 && c.z != null) y = arch(z, y);
      x = ((W / 2) * plan(zn) + (inset(l) + wave(l)) + (c.z != null ? flare(z, y) : flare(zn, y) * e)) * e;
      return [x, y, z];
    };
  const levOf = (z, y) => {
      const a = yb(z),
        c = yc(z),
        t = yt0(z);
      return y < c ? cl((y - a) / (c - a)) : 1 + cl((y - c) / (t - c));
    },
    xAt = (z, y) => at({ z }, levOf(z, y))[0];
  // columns
  const Z = new Set([z0, z1]);
  const nS = lod ? 14 : 44,
    nA = lod ? 8 : 20;
  for (let i = 0; i <= nS; i++) Z.add(lp(z1, z0, i / nS));
  for (const w of s.wb)
    for (let i = 0; i <= nA; i++) {
      const z = w - cos((i / nA) * PI) * Rw * 1.0001;
      if (z > z1 && z < z0) Z.add(z);
    }
  const zs = [...Z].sort((a, b) => b - a).filter((z, i, a) => !i || a[i - 1] - z > (lod ? 0.03 : 0.008)),
    nf = lod ? 6 : 18,
    nr = lod ? 5 : 14,
    cols = [];
  for (let i = 0; i < nf; i++) cols.push({ f: (pow(i / nf, 1.25) * PI) / 2 });
  for (const z of zs) cols.push({ z });
  for (let i = nr - 1; i >= 0; i--) cols.push({ b: (pow(i / nr, 1.2) * PI) / 2 });
  const LA = lod
      ? [0, 0.13, 0.45, 0.9, 1]
      : [0, 0.05, 0.1, 0.16, 0.22, 0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 0.77, 0.84, 0.9, 0.93, 0.96, 0.98, 1],
    LB = lod ? [1, 1.6, 2] : [1, 1.05, 1.15, 1.3, 1.45, 1.6, 1.75, 1.88, 2],
    mir = (R) => R.map((q) => q.map((p) => [-p[0], p[1], p[2]])),
    both = (R, k, c, o) => {
      g.out(R, k, c, o);
      g.out(
        mir(R),
        k,
        typeof c === 'function'
          ? (p) => {
              const q = c([-p[0], p[1], p[2]]);
              return [-q[0], q[1], q[2]];
            }
          : c,
        o,
      );
    };
  const lowK = s.clad ? 0.3 : 0.13;
  both(
    LA.map((l) => cols.map((c) => at(c, l))),
    (i, j) => ((LA[i] + LA[i + 1]) / 2 < lowK ? 2 : 0),
  );
  both(
    LB.map((l) => cols.map((c) => at(c, l))),
    () => 0,
  );
  // hood and deck: from the top edge in to the middle, rolled over at the edge
  const nose = (z) => -0.05 * pow(cl(1 - (zN - lean(NOSE, 2) * -1 - z) / 0.16), 2),
    crown = (z) => (z > 0 ? 0.045 : 0.03) * sm(0, 0.35, z > 0 ? zN - 0.1 - z : z - zT - 0.02),
    deckY = (z, v, x0) => {
      const q = min(1, ((1 - v) * x0) / 0.07);
      return (
        yt0(z) +
        crown(z) * (1 - v * v) +
        (z > 0 ? s.dome * (Math.exp(-pow((v - 0.56) / 0.12, 2)) + 0.5 * Math.exp(-pow(v / 0.4, 2))) * sm(0.02, 0.5, zN - z) : 0) -
        0.012 * pow(1 - q, 2)
      );
    };
  const VS = lod ? [1, 0.9, 0.5, 0] : [1, 0.985, 0.965, 0.94, 0.9, 0.84, 0.77, 0.7, 0.63, 0.56, 0.49, 0.42, 0.33, 0.22, 0.11, 0],
    top = (L, k) => {
      const E = L.map((c) => at(c, 2));
      both(
        E.map((e, i) =>
          VS.map((v) => {
            const c = L[i],
              zn = c.z ?? (c.f != null ? z0 + dF * pow(max(0, cos(c.f)), 2 / s.nF) : z1 - dR * pow(max(0, cos(c.b)), 2 / s.nR)),
              pull = c.f != null ? 1 : 0;
            return [e[0] * v, v === 1 ? e[1] : deckY(zn, v, max(0.01, e[0])), e[2]];
          }),
        ),
        k,
        () => [0, 1, 0],
      );
    };
  const bowF = 0.17,
    zw = (x) => s.ws - bowF * pow(abs(x) / (W * 0.46), 2.2),
    cowlK = (i, j) => 0,
    hoodCols = [...cols.filter((c) => c.f != null || c.z > s.ws - 0.03)];
  {
    const last = s.ws - 0.2,
      extra = [s.ws - 0.03, s.ws - 0.08, s.ws - 0.13, last].map((z) => ({ z }));
    const L = [...hoodCols, ...extra];
    top(L, (i) => ((L[i].z ?? 9) < s.ws + 0.015 && i >= hoodCols.length - 1 ? 2 : 0));
  }
  if (!s.bed) {
    const L = [
      ...[s.rg + 0.16, s.rg + 0.1, s.rg + 0.05].map((z) => ({ z })),
      ...cols.filter((c) => c.b != null || (c.z != null && c.z < s.rg + 0.02)),
    ];
    if (s.rg > zT + dR + 0.02) top(L, () => 0);
    else
      top(
        [
          ...[s.rg + 0.2, s.rg + 0.1].map((z) => ({ z })).filter((c) => c.z > z1),
          ...cols.filter((c) => c.b != null || (c.z != null && c.z < s.rg + 0.1)),
        ],
        () => 0,
      );
  }
  // ---- cabin: rings from the belt (0) to the roof edge (1)
  const wB = (z) => at({ z: cl(z, z1, z0) }, 2)[0] - 0.055,
    wR = (W / 2) * (s.box ? 0.86 : s.bed ? 0.74 : s.clad ? 0.735 : 0.7),
    dG = 0.34,
    dK = s.box || s.bed ? 0.14 : 0.3,
    nG = 3.1,
    nK = s.box || s.bed ? 4 : 3.2,
    roofY = (z) => {
      const t = (z - (s.rf + s.rr) / 2) / ((s.rf - s.rr) / 2);
      return (
        H -
        0.05 -
        (s.box || s.bed ? 0.012 : 0.05) * pow(max(0, t), 2.4) -
        (s.st === 0 ? 0.07 : s.box || s.bed ? 0.012 : 0.055) * pow(max(0, -t), 2.2)
      );
    };
  const ring = (c, l) => {
    const zf = lp(s.ws, s.rf, l) + 0.035 * sin(PI * l),
      zr = lp(s.rg, s.rr, l) - (s.st === 0 ? 0.035 : 0.02) * sin(PI * l),
      a = zf - dG,
      b = zr + dK;
    let z,
      S = 1;
    if (c.f != null) {
      z = a + dG * pow(max(0, cos(c.f)), 2 / nG);
      S = pow(max(0, sin(c.f)), 2 / nG);
    } else if (c.b != null) {
      z = b - dK * pow(max(0, cos(c.b)), 2 / nK);
      S = pow(max(0, sin(c.b)), 2 / nK);
    } else {
      const m0 = lp(s.ws, s.rf, 0.5) - dG,
        m1 = lp(s.rg, s.rr, 0.5) + dK,
        w = pow(abs(c.s < s.B ? (s.B - c.s) / s.B : (c.s - s.B) / (1 - s.B)), s.box ? 1.2 : 1.35) * 0.93 + 0.07;
      z = lp(lp(m0, m1, c.s), lp(a, b, c.s), w);
    }
    const zb = cl(c.f != null ? s.ws - dG : c.b != null ? s.rg + dK : lp(s.ws - dG, s.rg + dK, c.s), z1, z0),
      x = lp(wB(zb), wR, l) + (s.box ? 0.02 : 0.03) * sin(PI * l);
    const y0 = deckY(cl(z, z1, z0), 0.92, 0.8) - 0.012;
    return [x * S, lp(y0, roofY(z), l), z];
  };
  const tA = s.a,
    tC = s.c,
    SS = [
      0,
      0.03,
      s.B - 0.032,
      s.B + 0.032,
      ...(s.C ? [s.C - 0.03, s.C + 0.03] : []),
      ...(s.D ? [s.D - 0.025, s.D + 0.02] : []),
      0.97,
      1,
    ],
    cc = [];
  const uniq = (a) => [...new Set(a.map((x) => +x.toFixed(4)))].sort((x, y) => x - y);
  for (const t of uniq([
    ...Array.from({ length: (lod ? 4 : 12) + 1 }, (_, i, n = lod ? 4 : 12) => tA * pow(i / n, 1.15)),
    tA - 0.02,
    tA + 0.12,
    PI / 2 - 0.12,
  ]))
    cc.push({ f: t });
  for (const q of uniq(
    [...SS, ...Array.from({ length: lod ? 4 : 17 }, (_, i, n = lod ? 4 : 17) => i / (n - 1))].filter((x) => x >= 0 && x <= 1),
  ))
    cc.push({ s: q });
  for (const t of uniq([
    ...Array.from({ length: (lod ? 3 : 10) + 1 }, (_, i, n = lod ? 3 : 10) => tC * pow(i / n, 1.15)),
    tC - 0.02,
    tC + 0.14,
    PI / 2 - 0.14,
  ]).reverse())
    cc.push({ b: t });
  const LV = lod ? [0, 0.08, 0.9, 1] : [0, 0.035, 0.09, 0.18, 0.28, 0.4, 0.52, 0.64, 0.76, 0.86, 0.925, 0.965, 1],
    cE = (c) => (c.f != null ? c.f : c.b != null ? 100 + (PI - c.b) : 10 + c.s),
    inS = (q, a, b) => q > a && q < b;
  const cabK = (i, j) => {
    const l = (LV[i] + LV[i + 1]) / 2,
      a = cc[j],
      b = cc[j + 1];
    const G1 = [gl, 1];
    if (a.f != null && b.f != null) {
      const m = (a.f + b.f) / 2;
      if (m < tA - 0.02) return l < 0.035 ? 2 : l > 0.965 ? (s.open ? 0 : 2) : G1;
      if (m < tA) return 2;
      return s.open && l < 0.0 ? 2 : 0;
    }
    if (s.open) return null;
    if (a.b != null && b.b != null) {
      const m = (a.b + b.b) / 2;
      if (m < tC - 0.02) return l < 0.06 ? 2 : l > 0.93 ? 2 : G1;
      if (m < tC) return 2;
      return 0;
    }
    if (a.s == null || b.s == null) return 0;
    const q = (a.s + b.s) / 2;
    const hi = l > 0.925,
      lo = l < 0.035;
    if (q < 0.03 || q > 0.97) return s.st === 0 || s.bed ? (q < 0.03 ? 0 : 0) : 0;
    if (s.st === 0 && q > 0.86) return 0;
    if (s.box && q > s.C + 0.03 && q < s.D - 0.025) return 0;
    if (lo) return 2;
    if (hi) return 0;
    if (abs(q - s.B) < 0.032) return 2;
    if (s.C && abs(q - s.C) < 0.03) return s.box ? 0 : 2;
    if (s.D && q > s.D - 0.025 && q < s.D + 0.02) return 0;
    if (s.st !== 0 && !s.bed && q > 0.93) return 0;
    return G1;
  };
  const cR = LV.map((l) => cc.map((c) => ring(c, l)));
  {
    const o = (p) => [p[0], 0.25, p[2] - (s.rf + s.rr) / 2];
    if (lod)
      both(
        cR,
        (i, j) => {
          const k = cabK(i, j);
          return Array.isArray(k) ? 1 : k;
        },
        o,
      );
    else both(cR, cabK, o);
  }
  if (!s.open) {
    const VR = lod ? [1, 0.8, 0] : [1, 0.985, 0.96, 0.92, 0.85, 0.75, 0.6, 0.4, 0.2, 0],
      pano = s.st === 1 && !s.box;
    const R = cc.map((c) => {
      const e = ring(c, 1);
      return VR.map((v) => [e[0] * v, e[1] + 0.05 * (1 - v * v) * 1 + 0.018 * sm(0, 0.06, (1 - v) * max(0.3, e[0])), e[2]]);
    });
    for (let j = 0; j < R.length; j++) {
      const e = R[j][0],
        c = cc[j];
      if (c.f != null || c.b != null) {
        const q = c.f != null ? c.f : c.b;
        for (let v = 1; v < VR.length; v++) {
          const x = R[j][v][0];
          R[j][v][1] =
            roofY(e[2]) + 0.05 * (1 - pow(x / wR, 2)) * sm(0, 0.25, c.f != null ? s.rf + 0.02 - e[2] + 0.02 : e[2] - s.rr + 0.02);
        }
      }
    }
    both(
      R,
      () => 0,
      () => [0, 1, 0],
    );
  }
  if (s.roofLip) {
    const y = roofY(s.rr) + 0.035,
      w = wR * 0.93,
      z = s.rr;
    both(
      [
        [z + 0.1, y + 0.006],
        [z - 0.06, y + 0.002],
        [z - 0.15, y - 0.012],
        [z - 0.155, y - 0.024],
        [z - 0.05, y - 0.03],
      ].map(([a, b]) =>
        [1, 0.9, 0.6, 0.3, 0].map((v) => [w * v, b + 0.02 * (1 - v * v) - 0.02 * pow(v, 6), a + (v > 0.8 ? 0.03 : 0)]),
      ),
      () => 0,
      () => [0, 0.4, -0.6],
    );
  }
  // the ledge between the top edge and the glass
  {
    const L = zs.filter((z) => z < s.ws + 0.02 && z > s.rg - 0.02);
    if (s.bed) L.push(...[]);
    both(
      L.map((z) => {
        const e = at({ z }, 2),
          y = deckY(z, 0.92, 0.8);
        return [
          [e[0], e[1], z],
          [e[0] - 0.015, y - 0.006, z],
          [e[0] - 0.035, y, z],
          [e[0] - 0.12, y - 0.004, z],
        ];
      }),
      (i, j) => (j > 1 ? 2 : 0),
      () => [0, 1, 0],
    );
  }
  g.quad(
    [-W * 0.42, sill + 0.03, zT + 0.3],
    [W * 0.42, sill + 0.03, zT + 0.3],
    [W * 0.42, sill + 0.03, zN - 0.3],
    [-W * 0.42, sill + 0.03, zN - 0.3],
    2,
  );
  {
    const b = (c) => at(c, 0),
      A = cols.map((c) => {
        const p = b(c);
        return [p, [p[0] * 0.75, sill + 0.03, p[2] * (c.z == null ? 0.93 : 1)]];
      });
    both(
      A,
      () => 2,
      () => [0, -1, 0],
    );
  }
  // arches
  for (const w of s.wb) {
    const A = [],
      B = [],
      n = lod ? 8 : 24;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * PI,
        c = cos(a),
        q = sin(a),
        pt = (rd, o) => {
          const z = w - c * rd,
            y = max(yb(z), r + q * rd);
          return [xAt(z, y) + o, y, z];
        };
      A.push(
        s.clad
          ? [pt(Rw - 0.006, -0.06), pt(Rw - 0.006, 0.008), pt(Rw + 0.012, 0.014), pt(Rw + 0.06, 0.01), pt(Rw + 0.075, -0.006)]
          : [pt(Rw - 0.014, -0.06), pt(Rw - 0.014, -0.002), pt(Rw - 0.004, 0.004), pt(Rw + 0.012, -0.001)],
      );
      const e = pt(Rw, -0.012);
      B.push([e, [e[0] - 0.34, e[1], e[2]]]);
    }
    both(
      A,
      () => (s.clad ? 2 : 0),
      (p) => [p[0], 0.4 * (p[1] - r) + 0.3, 0.4 * (p[2] - w)],
    );
    if (!lod)
      both(
        B,
        () => 2,
        (p) => [0, r - p[1], w - p[2]],
      );
  }
  // ---- faces: patches laid on the skin by angle round the nose or tail, and height
  const skin = (F, t, y) => {
      const c = t <= PI / 2 ? (F ? { f: max(0, t) } : { b: max(0, t) }) : { z: F ? z0 - (t - PI / 2) : z1 + (t - PI / 2) },
        zn = c.z ?? (F ? z0 + dF * pow(cos(c.f), 2 / s.nF) : z1 - dR * pow(cos(c.b), 2 / s.nR));
      return at(c, levOf(zn, y));
    },
    patch = (F, t0, t1, y0, y1, k, o = 0.006, nx = 14, ny = 5, sg = 0, bend = 0) => {
      const Y0 = typeof y0 === 'function' ? y0 : () => y0,
        Y1 = typeof y1 === 'function' ? y1 : () => y1;
      if (lod) {
        nx = min(nx, 5);
        ny = min(ny, 2);
      }
      const R = [];
      for (let i = 0; i <= ny; i++)
        R.push(
          Array.from({ length: nx + 1 }, (_, j) => {
            const u = j / nx,
              t = lp(t0, t1, u),
              y = lp(Y0(u), Y1(u), i / ny),
              S = t < 0 ? -1 : 1,
              q = (a, b) => {
                const p = skin(F, abs(a), b),
                  m = a < 0 ? -1 : 1;
                return [p[0] * m, p[1], p[2]];
              },
              e = 0.02,
              A = q(t + e, y),
              B = q(t - e, y),
              C = q(t, y + 0.012),
              D = q(t, y - 0.012),
              p = q(t, y),
              a = [A[0] - B[0], A[1] - B[1], A[2] - B[2]],
              b = [C[0] - D[0], C[1] - D[1], C[2] - D[2]];
            let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
            const l = hypot(...n) || 1,
              d = n[0] * p[0] + n[2] * (p[2] - (F ? z0 - 0.4 : z1 + 0.4)) < 0 ? -1 : 1,
              od = typeof o === 'function' ? o(u, i / ny) : o;
            n = n.map((v) => (v / l) * d);
            return [p[0] + n[0] * od, p[1] + n[1] * od, p[2] + n[2] * od];
          }),
        );
      const put = (Q) => g.out(Q, () => k, [0, 0.6, F ? z0 - 0.4 : z1 + 0.4], { uv: 1 });
      if (sg) {
        put(R);
        put(mir(R));
      } else put(R);
    };
  const ta = (x, F, y) => {
      const w = skin(F, PI / 2, y)[0];
      return Math.asin(pow(cl(abs(x) / w), (F ? s.nF : s.nR) / 2));
    },
    yN = yt0(zN),
    box = (F, t0, t1, y0, y1, k, rim = 0.012, inn = 0.001, o = {}) => {
      patch(
        F,
        t0 - rim * 1.6,
        t1 + rim * 1.6,
        typeof y0 === 'function' ? (u) => y0(u) - rim : y0 - rim,
        typeof y1 === 'function' ? (u) => y1(u) + rim : y1 + rim,
        o.rim ?? 2,
        0.004,
        o.nx || 16,
        4,
        o.sg,
      );
      patch(F, t0, t1, y0, y1, k, 0.0075 + inn, o.nx || 16, 4, o.sg);
    };
  const face = s.bed ? 'truck' : s.box ? 'van' : s.clad ? 'suv' : s.open ? 'sport' : s.st === 0 ? 'sedan' : 'hatch',
    T9 = PI / 2,
    lw = lift;
  if (face === 'sedan') {
    box(
      1,
      0.5,
      T9 + 0.1,
      (u) => yN - 0.135 + 0.03 * u,
      (u) => yN - 0.055 + 0.055 * u,
      4,
      0.008,
      0,
      { sg: 1 },
    );
    box(1, -0.4, 0.4, yN - 0.2, yN - 0.06, 15, 0.012, 0, { rim: 3 });
    patch(1, -0.4, 0.4, yN - 0.128, yN - 0.118, 3, 0.012, 14, 1);
    box(1, -0.52, 0.52, 0.27, 0.4, 15);
    box(1, 0.72, 1.08, 0.28, (u) => 0.36 + 0.05 * u, 2, 0.006, 0, { sg: 1 });
  } else if (face === 'hatch') {
    box(
      1,
      0.52,
      T9 + 0.08,
      (u) => yN - 0.17 + 0.04 * u,
      (u) => yN - 0.05 + 0.05 * u,
      4,
      0.008,
      0,
      { sg: 1 },
    );
    box(1, -0.44, 0.44, yN - 0.125, yN - 0.07, 2, 0.006);
    box(1, -0.56, 0.56, 0.26, 0.46, 15);
    box(1, 0.76, 1.06, 0.3, (u) => 0.42 + 0.04 * u, 2, 0.006, 0, { sg: 1 });
  } else if (face === 'suv') {
    box(
      1,
      0.52,
      T9 + 0.04,
      (u) => yN - 0.16 + 0.03 * u,
      (u) => yN - 0.055 + 0.03 * u,
      4,
      0.01,
      0,
      { sg: 1 },
    );
    box(1, -0.44, 0.44, yN - 0.32, yN - 0.07, 15, 0.016, 0, { rim: 3 });
    for (const e of [-0.15, -0.235]) patch(1, -0.44, 0.44, yN + e - 0.009, yN + e + 0.009, 3, 0.014, 14, 1);
    box(1, -0.55, 0.55, 0.36, 0.5, 15);
    patch(1, -0.5, 0.5, 0.27, 0.315, 3, 0.012, 16, 2);
    box(1, 0.82, 1.2, 0.43, 0.5, 4, 0.02, 0, { sg: 1 });
  } else if (face === 'truck') {
    box(1, 0.78, 1.42, yN - 0.3, yN - 0.08, 4, 0.012, 0, { sg: 1 });
    box(1, -0.68, 0.68, yN - 0.36, yN - 0.06, 15, 0.02, 0, { rim: 3 });
    patch(1, -0.68, 0.68, yN - 0.235, yN - 0.175, 3, 0.016, 14, 2);
    patch(1, -1.2, 1.2, 0.5, 0.66, 3, (u, v) => 0.02 + 0.03 * sin(v * PI), 26, 4);
    box(1, -0.5, 0.5, 0.38, 0.48, 15, 0.008);
    box(1, 0.84, 1.05, 0.54, 0.62, 4, 0.008, 0, { sg: 1 });
  } else if (face === 'van') {
    box(
      1,
      0.6,
      T9 + 0.16,
      (u) => yN - 0.16 + 0.1 * u,
      (u) => yN - 0.03 + 0.16 * u,
      4,
      0.01,
      0,
      { sg: 1 },
    );
    box(1, -0.5, 0.5, yN - 0.15, yN - 0.05, 15, 0.012);
    box(1, -0.6, 0.6, 0.28, 0.43, 15);
    patch(1, -1.05, 1.05, 0.24, 0.27, 2, 0.003, 24, 3);
  } else {
    box(
      1,
      0.6,
      T9 - 0.06,
      (u) => yN - 0.11 + 0.02 * u,
      (u) => yN - 0.035 + 0.07 * u,
      4,
      0.008,
      0,
      { sg: 1 },
    );
    box(
      1,
      -0.5,
      0.5,
      (u) => 0.29 - 0.02 * cos((u - 0.5) * PI),
      (u) => 0.44 + 0.035 * cos((u - 0.5) * PI),
      15,
      0.012,
      0,
      { rim: 3 },
    );
    box(
      1,
      0.74,
      1.04,
      (u) => 0.27 + 0.02 * u,
      (u) => 0.36 + 0.06 * u,
      2,
      0.006,
      0,
      { sg: 1 },
    );
  }
  {
    const y = face === 'truck' ? yN - 0.205 : face === 'suv' ? yN - 0.19 : face === 'sport' ? yN - 0.03 : yN - 0.1,
      p = skin(1, 0, y);
    g.pad([0, y, p[2] + 0.016], [0.055, 0.028, 0.012], 3, 0, 0.9, lod ? 8 : 18, lod ? 4 : 8);
  }
  {
    const y = s.bed ? 0.53 : 0.3 + lift,
      t = ta(0.155, 1, y);
    patch(1, -t, t, y, y + 0.105, 7, 0.03, 6, 1);
  }
  // tail
  const yT = yt0(zT),
    tl =
      s.bed || s.box
        ? s.box
          ? [yT - 0.28, yT + 0.02]
          : [yT - 0.4, yT - 0.06]
        : s.clad
          ? [yT - 0.2, yT - 0.075]
          : s.st === 1 && !s.open
            ? [yT - 0.19, yT - 0.05]
            : [yT - 0.16, yT - 0.06];
  if (s.bed || s.box) box(0, 1.0, T9 + 0.03, tl[0], tl[1], 5, 0.008, 0, { sg: 1 });
  else {
    box(
      0,
      s.open ? 0.5 : 0.56,
      T9 + (s.st === 0 ? 0.2 : 0.12),
      (u) => tl[0] + 0.02 * u,
      (u) => tl[1] + 0.012 * u,
      5,
      0.008,
      0,
      { sg: 1 },
    );
    if (s.st !== 1 || s.clad || s.open) box(0, -0.56, 0.56, tl[1] - 0.042, tl[1] - 0.022, 5, 0.006);
  }
  const by = s.bed ? 0.52 : 0.3 + lift;
  if (s.bed) patch(0, -1.3, 1.3, 0.5, 0.66, 3, (u, v) => 0.03 + 0.05 * sin(v * PI), 26, 4);
  else {
    patch(0, -1.05, 1.05, yb(zT) - 0.0, yb(zT) + 0.12, 2, 0.008, 22, 3);
    for (const e of [-1, 1])
      if (!s.box) {
        const x = e * W * 0.3,
          zz = skin(0, 0.55, yb(zT) + 0.05)[2];
        g.tube(
          [
            [x, yb(zT) + 0.035, zz + 0.3],
            [x, yb(zT) + 0.035, zz - 0.02],
          ],
          0.036,
          3,
          lod ? 6 : 14,
        );
        if (!lod)
          g.tube(
            [
              [x, yb(zT) + 0.035, zz - 0.019],
              [x, yb(zT) + 0.035, zz - 0.0215],
            ],
            0.03,
            2,
            12,
          );
      }
  }
  const py = s.bed ? 0.53 : s.clad || (s.st === 1 && !s.open) ? yT - 0.4 : yT - 0.3;
  {
    const t = ta(0.155, 0, py),
      t2 = ta(0.24, 0, py);
    if (!s.bed) box(0, -t2, t2, py - 0.025, py + 0.12, 2, 0.004);
    patch(0, t, -t, py, py + 0.1, 7, s.bed ? 0.09 : 0.016, 6, 1);
  }
  patch(0, -0.62, 0.62, s.bed ? 0.7 : 0.47 + lift, s.bed ? 0.707 : 0.477 + lift, 2, 0.002, 16, 1);
  for (const x of [-1, 1]) {
    const mz = s.ws - 0.42,
      mx = wB(mz),
      my = deckY(mz, 0.92, 0.8);
    if (!lod)
      g.tube(
        [
          [x * (mx + 0.0), my + 0.01, mz + 0.03],
          [x * (mx + 0.1), my + 0.05, mz],
        ],
        0.017,
        2,
        6,
      );
    const big = s.bed || s.box ? 1.35 : 1;
    g.pad([x * (mx + 0.165), my + 0.085 * big, mz], [0.1, 0.06 * big, 0.062], 0, 0, 0.62, lod ? 7 : 16, lod ? 5 : 10);
    g.pad([x * (mx + 0.165), my + 0.085 * big, mz - 0.055], [0.083, 0.047 * big, 0.012], 3, 0, 0.5, 10, 6);
    if (!lod)
      for (const [z, on] of [
        [s.door[1] + 0.13, 1],
        [s.door[2] + 0.12, !s.open && !s.bed && !s.box],
      ])
        if (on) {
          const y = yc(z) - 0.035,
            X = xAt(z, y);
          g.pad([x * (X + 0.016), y, z], [0.011, 0.012, 0.095], 0, 0, 0.7, 10, 7);
          g.pad([x * (X + 0.002), y - 0.003, z], [0.007, 0.026, 0.075], 2, 0, 0.8, 8, 5);
        }
    if (s.rails && !lod)
      g.tube(
        [
          [x * (wR - 0.06), roofY(s.rr + 0.25) + 0.01, s.rr + 0.18],
          [x * (wR - 0.07), roofY(s.rr + 0.4) + 0.07, s.rr + 0.34],
          [x * (wR - 0.07), roofY(-0.6) + 0.075, (s.rr + s.rf) / 2],
          [x * (wR - 0.07), roofY(s.rf - 0.4) + 0.07, s.rf - 0.38],
          [x * (wR - 0.06), roofY(s.rf - 0.2) + 0.012, s.rf - 0.22],
        ],
        0.015,
        3,
        7,
      );
  }
  for (const [i, w] of s.wb.entries())
    for (const x of [-1, 1])
      lod ? wheelLo(g, x * (W / 2 - 0.14), r, w, r, 0.24, i, x) : g.wheel(x * (W / 2 - 0.137), r, w, r, 0.245, i, x, s.st);
  if (lod) return { body: g.done(1), tris: g.k.length / 3 };
  // seams: hood edges, nose and tail joints
  {
    const seam = (P) => {
        g.tube(P, 0.0034, 2, 4);
        g.tube(
          P.map((p) => [-p[0], p[1], p[2]]),
          0.0034,
          2,
          4,
        );
      },
      H1 = [],
      H2 = [];
    for (let i = 0; i <= 14; i++) {
      const z = lp(s.ws - 0.02, zN - 0.2, i / 14),
        e = at(z > z0 ? { f: Math.acos(pow(cl((z - z0) / dF), s.nF / 2)) } : { z }, 2)[0],
        v = 0.9;
      H1.push([e * v, deckY(z, v, e) + 0.0005, z]);
    }
    seam(H1);
    if (s.st === 0 || s.open) {
      for (let i = 0; i <= 8; i++) {
        const z = lp(s.rg - 0.04, zT + 0.1, i / 8),
          e = at(z < z1 ? { b: Math.acos(pow(cl((z1 - z) / dR), s.nR / 2)) } : { z }, 2)[0];
        H2.push([e * 0.86, deckY(z, 0.86, e) + 0.0005, z]);
      }
      seam(H2);
    }
    const J = [];
    for (let i = 0; i <= 8; i++) {
      const z = lp(s.wb[1] + Rw + 0.005, z0 - 0.0, i / 8),
        y = lp(r + 0.28, yc(z) + 0.02, i / 8);
      if (z < z0 + 0.001) J.push([xAt(z, y) + 0.0005, y, z]);
    }
    if (J.length > 2 && !s.bed) seam(J);
  }
  // ---- cabin furniture
  const belt = (z) => deckY(cl(z, z1, z0), 0.92, 0.8),
    fl = 0.3 + lift,
    wi = (z) => wB(z) - 0.01;
  for (const x of [-1, 1]) {
    const A = [];
    for (let i = 0; i <= 14; i++) {
      const z = lp(s.rg + 0.06, s.ws - 0.06, i / 14);
      A.push([
        [x * wi(z), belt(z) - 0.008, z],
        [x * (wi(z) - 0.03), belt(z) - 0.025, z],
        [x * (wi(z) - 0.05), belt(z) - 0.2, z],
        [x * (wi(z) - 0.02), fl, z],
      ]);
    }
    g.out(
      A,
      (i, j) => (j < 1 ? 2 : 6),
      (p) => [-p[0], 0, 0],
    );
  }
  g.quad([-W * 0.4, fl, s.rg], [-W * 0.4, fl, s.ws], [W * 0.4, fl, s.ws], [W * 0.4, fl, s.rg], 2);
  {
    const q = wi(s.rg + 0.06) - 0.01,
      y = belt(s.rg) - 0.03;
    g.quad([-q, fl, s.rg + 0.06], [q, fl, s.rg + 0.06], [q, y, s.rg + 0.06], [-q, y, s.rg + 0.06], 2);
    if (s.st === 0) g.quad([-q, y, s.rg + 0.0], [q, y, s.rg + 0.0], [q, y + 0.01, s.rg + 0.6], [-q, y + 0.01, s.rg + 0.6], 2);
  }
  const seat = (x, z, w = 0.245) => {
      g.pad([x, fl + 0.2, z], [w, 0.085, 0.27], 6, -0.08, 0.5);
      g.pad([x, fl + 0.53, z - 0.3], [w * 0.96, 0.33, 0.075], 6, -0.2, 0.5);
      for (const e of [-1, 1]) g.pad([x + e * w * 0.9, fl + 0.5, z - 0.24], [0.045, 0.26, 0.075], 6, -0.2, 0.7, 8, 6);
      g.pad([x, fl + 0.96, z - 0.4], [0.12, 0.085, 0.045], 6, -0.15, 0.6, 10, 6);
      g.tube(
        [
          [x - 0.05, fl + 0.8, z - 0.37],
          [x - 0.05, fl + 0.92, z - 0.39],
        ],
        0.008,
        3,
        5,
      );
      g.tube(
        [
          [x + 0.05, fl + 0.8, z - 0.37],
          [x + 0.05, fl + 0.92, z - 0.39],
        ],
        0.008,
        3,
        5,
      );
    },
    fz = s.ws - 1.12 - (s.bed ? 0 : 0.02);
  seat(0.37, fz);
  seat(-0.37, fz);
  if (!s.box) {
    const z = max(s.rg + 0.55, fz - 0.98);
    g.pad([0, fl + 0.2, z], [W * 0.34, 0.08, 0.24], 6, -0.05, 0.4);
    g.pad([0, fl + 0.5, z - 0.27], [W * 0.34, 0.3, 0.07], 6, -0.25, 0.4);
  }
  g.pad([0, belt(s.ws - 0.35) - 0.1, s.ws - 0.3], [W * 0.375, 0.1, 0.2], 2, 0.1, 0.45, 18, 8);
  g.pad([0.37, belt(s.ws) - 0.01, s.ws - 0.42], [0.17, 0.055, 0.07], 2, 0, 0.7);
  g.pad([0, belt(s.ws) - 0.03, s.ws - 0.47], [0.13, 0.08, 0.012], 14, -0.15, 0.4, 12, 6);
  g.pad([0, fl + 0.2, fz + 0.05], [0.085, 0.16, 0.5], 2, 0, 0.4);
  {
    const c = [0.37, belt(s.ws) - 0.04, s.ws - 0.64],
      P = [];
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * 2 * PI;
      P.push([c[0] + cos(a) * 0.18, c[1] + sin(a) * 0.165, c[2] + sin(a) * 0.075]);
    }
    g.tube(P, 0.015, 2, 6);
    g.pad(c, [0.055, 0.04, 0.02], 2, -0.4, 0.7, 8, 6);
    for (const e of [-1, 1]) g.tube([c, [c[0] + e * 0.17, c[1] - 0.01, c[2]]], 0.012, 2, 5);
    g.tube([c, [c[0], c[1] - 0.16, c[2] - 0.07]], 0.012, 2, 5);
  }
  if (!s.open) {
    g.wh = [0, 0, 0, 3];
    const x = 0.37,
      y = fl + 0.24,
      z = fz - 0.05;
    g.pad([x, y + 0.34, z - 0.1], [0.2, 0.3, 0.12], 11, -0.18, 0.75, 14, 10);
    g.pad([x, y + 0.82, z - 0.1], [0.078, 0.115, 0.098], 10, 0, 1, 14, 12);
    g.pad([x, y + 0.865, z - 0.118], [0.086, 0.09, 0.1], 12, 0, 1, 12, 8);
    g.tube(
      [
        [x, y + 0.6, z - 0.14],
        [x, y + 0.74, z - 0.11],
      ],
      0.05,
      10,
      8,
    );
    for (const e of [-1, 1]) {
      g.tube(
        [
          [x + e * 0.19, y + 0.54, z - 0.12],
          [x + e * 0.23, y + 0.3, z + 0.06],
          [x + e * 0.14, y + 0.38, s.ws - 0.68],
        ],
        0.042,
        11,
        7,
      );
      g.pad([x + e * 0.14, y + 0.39, s.ws - 0.66], [0.032, 0.04, 0.05], 10, 0, 0.8, 8, 6);
      g.pad([x + e * 0.1, y - 0.02, z + 0.2], [0.08, 0.075, 0.27], 12, 0, 0.7, 8, 6);
    }
    g.wh = [0, 0, 0, 0];
  }
  if (!s.open && !s.bed && !s.box) g.pad([0, roofY(s.rr) + 0.075, s.rr + 0.2], [0.022, 0.032, 0.075], 0, 0.25, 0.8, 8, 7);
  for (const x of [-1, 1]) {
    const y = belt(s.ws) + 0.02,
      a = [x * 0.1 + 0.1, y - 0.008, zw(0.1) + 0.03];
    g.tube([a, [a[0] - 0.28, y + 0.035, s.ws - 0.02], [a[0] - 0.56, y + 0.02, zw(a[0] - 0.56) + 0.01]], 0.008, 2, 4);
  }
  if (s.bed) {
    const y = 0.86,
      x = W * 0.405,
      zA = zT + 0.09,
      zB = s.rg - 0.05;
    g.quad([-x, y, zA], [-x, y, zB], [x, y, zB], [x, y, zA], 2);
    for (let i = 0; i < 9; i++)
      g.pad([lp(-x + 0.1, x - 0.1, i / 8), y + 0.008, (zA + zB) / 2], [0.028, 0.012, (zB - zA) / 2 - 0.03], 2, 0, 0.4, 6, 4);
    for (const e of [-1, 1]) {
      const A = [];
      for (let i = 0; i <= 12; i++) {
        const z = lp(zA - 0.07, zB + 0.06, i / 12),
          q = at({ z: max(z, z1) }, 2);
        A.push([
          [e * (q[0] - 0.012), q[1] + 0.012, z],
          [e * (q[0] - 0.05), q[1] + 0.02, z],
          [e * x, q[1] + 0.008, z],
          [e * x, y, z],
        ]);
      }
      g.out(
        A,
        (i, j) => (j < 2 ? 0 : 2),
        (p) => [j0(e), 1, 0],
      );
    }
    g.quad([-x, y, zB], [x, y, zB], [x, yt0(zB) + 0.02, zB], [-x, yt0(zB) + 0.02, zB], 2);
    g.pad([0, yT - 0.19, zT + 0.045], [x + 0.06, 0.205, 0.035], 0, 0, 0.25, 16, 10);
  }
  return { body: g.done(), glass: gl.done(), tris: (g.k.length + gl.k.length) / 3 };
}
const j0 = (e) => -e * 0.3;
function wheelLo(g, x, y, z, r, w, front, side) {
  g.wh = [y, z, front, 1];
  const n = 12,
    h = w / 2;
  g.lathe(
    x,
    y,
    z,
    Object.assign(
      [
        [-h, r * 0.7],
        [-h, r * 0.94],
        [-h * 0.6, r],
        [h * 0.6, r],
        [h, r * 0.94],
        [h, r * 0.68],
        [h * 0.7, r * 0.64],
      ].map(([d, q]) => [side * d, q]),
      { flip: side > 0 },
    ),
    n,
    2,
  );
  g.lathe(
    x,
    y,
    z,
    Object.assign(
      [
        [h * 0.72, r * 0.64],
        [h * 0.45, r * 0.4],
        [h * 0.6, 0.001],
      ].map(([d, q]) => [side * d, q]),
      { flip: side > 0 },
    ),
    n,
    2,
  );
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 2 * PI,
      X = x + side * h * 0.78,
      P = (t, q) => [X, y + cos(t) * q, z + sin(t) * q],
      A = [P(a - 0.5, r * 0.1), P(a - 0.16, r * 0.66), P(a + 0.16, r * 0.66), P(a + 0.5, r * 0.1)];
    side < 0 ? g.quad(...A, 3) : g.quad(...A.reverse(), 3);
  }
  g.wh = [0, 0, 0, 0];
}

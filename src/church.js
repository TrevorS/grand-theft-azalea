// Four churches, each built from its own laser section and from photographs of its own details.
// Plan numbers are metres in the town grid; heights are above the pavement.
import { HI, MAT, Mesh, col, at as P, box, bar, column } from './arch.js';
import { turn, pipe } from './props.js';
import * as K from './gothic.js';
const {
  G,
  F0,
  seg,
  out,
  plate,
  face,
  up,
  sweep,
  wallG,
  op,
  rect,
  course,
  rake,
  cross,
  finial,
  disc,
  gabled,
  pinnacle,
  pyramid,
  buttress,
  corbels,
  battlement,
  ngon,
  spire,
  lucarne,
  roof,
  Q,
  cresting,
  steps,
  hedge,
  spout,
  arch,
  circle,
  fit,
  path,
  trims,
} = K;
const { stone, paint, copper, iron, stucco, slate, plain } = MAT,
  { sin, cos, PI, abs, hypot, min, max } = Math,
  lp = (a, b, t) => a + (b - a) * t;
const IRON = '#1a201f',
  pent = (a, b, h0, h1, ap) => [
    [a, h0],
    [b, h0],
    [b, h1],
    [(a + b) / 2, ap],
    [a, h1],
  ];
const lantern = (M, F, x, h) => {
  const p = P(F, x, h, 0.32);
  pipe(
    M,
    [
      [...P(F, x, h + 0.15, 0.02), 0.016],
      [...P(F, x, h + 0.42, 0.16), 0.016],
      [...P(F, x, h + 0.32, 0.32), 0.016],
    ],
    5,
    iron,
    IRON,
  );
  turn(
    M,
    p[0],
    p[1],
    p[2],
    [
      [0.001, -0.32],
      [0.07, -0.26],
      [0.08, -0.24],
    ],
    6,
    iron,
    IRON,
  );
  turn(
    M,
    p[0],
    p[1],
    p[2],
    [
      [0.075, -0.24],
      [0.12, 0.04],
    ],
    6,
    G.lamp,
    '#ffd9a0',
  );
  turn(
    M,
    p[0],
    p[1],
    p[2],
    [
      [0.14, 0.04],
      [0.11, 0.12],
      [0.03, 0.24],
      [0.001, 0.34],
    ],
    6,
    iron,
    IRON,
  );
};
const flat = (M, q, m, c) =>
  up(
    M,
    q,
    m,
    c,
    q.map((p) => [p[0], p[2]]),
  );

export function cathedral(M) {
  const S = { m: stucco, c: '#e9e5da', t: '#a38d6f', tr: '#b09a7a', sash: '#a8845a', door: '#5a1f18', tint: 0.75, st: '#a5a49e' },
    hi = M.hi,
    u = (x) => x - 281,
    v = (y) => y - 315.8,
    sl = '#59626c',
    cu = '#79ab9b',
    B = 1.5;
  // ---- the two towers: the north one has gables over its bells' windows, the south one a flat cornice and a carved roundel
  for (const [tv, north] of [
    [307.1, 0],
    [324.7, 1],
  ]) {
    const x = u(255.5),
      y = v(tv),
      h = 3.6;
    const C = [
      [x - h, y - h],
      [x + h, y - h],
      [x + h, y + h],
      [x - h, y + h],
    ];
    for (let i = 0; i < 4; i++) {
      const F = seg(...C[i], ...C[(i + 1) % 4]),
        L = 7.2,
        m = L / 2,
        west = i === 3,
        side = i === (north ? 2 : 0),
        ops = [];
      if (west || side) ops.push(op({ x: m, w: 1, h0: 12, h1: 16.4, s: 0.38, dep: 0.5, bars: 1 }));
      if (side) ops.push(op({ x: m, w: 0.9, h0: 4.6, h1: 8, s: 0.3, dep: 0.4 }));
      for (const e of [-0.98, 0.98])
        ops.push(
          op({ x: m + e, w: 1.16, h0: 21.4, h1: 26.5, s: 0.28, dep: 0.55, n: 2, bars: 1, louv: i === 1 ? 1 : 0, lc: '#77705f' }),
        );
      if (west) ops.push(op({ x: m, w: 2.3, h0: 0.4, h1: 6.8, s: 0, cut: 1 }));
      const top = 28.4;
      wallG(
        M,
        F,
        north
          ? [
              [0, 0],
              [L, 0],
              [L, top],
              [m + 2, top],
              [m, 31.4],
              [m - 2, top],
              [0, top],
            ]
          : rect(0, L, 0, top),
        ops,
        S,
      );
      for (const z of [10.7, 20.1]) course(M, F, 0, L, z, S, 1.4);
      course(M, F, 0, L, B - 0.1, S);
      if (north) {
        rake(
          M,
          F,
          [
            [m - 2.05, top - 0.1],
            [m, 31.4],
            [m + 2.05, top - 0.1],
          ],
          S,
          -0.35,
          0.2,
          1,
        );
        disc(M, F, m, 29.4, 0.42, S);
        finial(M, ...P(F, m, 31.5, -0.05), 0.8, S.t);
      } else {
        course(M, F, 0, L, top - 0.25, S, 1.5);
      }
      if (hi && (west || side)) {
        box(M, F, m - 1.7, m + 1.7, 17.9, 18.15, 0, 0.14, stone, S.t);
        for (let k = 0; k < 4; k++)
          box(M, F, m - 2.25, m + 2.25, 20.45 + k * 0.22, 20.67 + k * 0.22, 0, 0.42 - k * 0.1, stone, S.t);
        for (const e of [-1.86, -0.02, 1.86])
          for (const g of e === -0.02 ? [0] : [-0.09, 0.09]) {
            const p = P(F, m + e + g, 21.35, 0.1);
            turn(
              M,
              p[0],
              p[1],
              p[2],
              [
                [0.11, 0],
                [0.06, 0.14],
                [0.05, 2.9],
                [0.1, 3.1],
                [0.11, 3.2],
              ],
              7,
              stone,
              S.t,
            );
          }
      }
    }
    for (const [a, b] of C) {
      const e = [a < x ? -1 : 1, b < y ? -1 : 1],
        X = (d) => a - e[0] * d,
        Z = (d) => -(b - e[1] * d);
      gabled(M, X(0.24), Z(0.24), 0.95, 0, 11.5, 1.55, S, { disc: 1, fin: 1 });
      gabled(M, X(0.3), Z(0.3), 0.86, 11.4, 20.9, 1.4, S, { disc: 1, fin: 1 });
      gabled(M, X(0.38), Z(0.38), 0.76, 20.8, 29, 1.2, S, { fin: 1 });
      gabled(M, X(0.46), Z(0.46), 0.58, 28.9, 34.3, 0.95, S);
      pinnacle(M, X(0.46), Z(0.46), 0.5, 34.2, 36, 40.4, S);
    }
    // belfry: eight gables round eight openings
    const r = 2.62;
    for (const F of ngon(x, y, r)) {
      const L = F.L,
        m = L / 2;
      wallG(
        M,
        F,
        [
          [0, 28],
          [L, 28],
          [L, 39],
          [m, 43.1],
          [0, 39],
        ],
        [op({ x: m, w: 1.12, h0: 31.7, h1: 37.7, s: 0.22, dep: 0.4, n: hi ? 2 : 1, louv: 1, lc: '#3a3a35' })],
        S,
      );
      course(M, F, 0, L, 30.7, S, 0.9);
      rake(
        M,
        F,
        [
          [0, 38.9],
          [m, 43.1],
          [L, 38.9],
        ],
        S,
        -0.25,
        0.16,
        0.8,
      );
      if (hi) {
        disc(M, F, m, 39.6, 0.26, S);
        finial(M, ...P(F, m, 43.1, -0.04), 0.6, S.t);
        if (!north) disc(M, F, m, 29.6, 0.62, S, 6);
        const p = P(F, 0, 31.2, 0.02);
        turn(
          M,
          p[0],
          p[1],
          p[2],
          [
            [0.14, 0],
            [0.09, 0.2],
            [0.09, 6.6],
            [0.16, 6.9],
            [0.16, 7.1],
          ],
          8,
          stone,
          S.t,
        );
      }
    }
    spire(M, x, y, 2.5, 38.8, 62.2, G.slates, sl, { rib: cu, rw: 0.13, tip: 0.2 });
    if (hi)
      for (let k = 1; k < 9; k++) {
        const t = k / 9.3,
          h2 = lp(38.8, 62.2, t),
          q = 2.5 * (1 - t) + 0.22 * t + 0.05;
        for (const F of ngon(x, y, q, 8, h2)) bar(M, F, [0, 0, 0], [F.L, 0, 0], 0.07, copper, cu);
      }
    for (let i = 0; i < 4; i++)
      lucarne(M, x, y, 2.6, 38.8, 62.2, 44.6, (i * PI) / 2, 1.25, 4.4, S, { c: cu, tall: 1, lc: '#3f5a52' });
    const z = -y;
    turn(
      M,
      x,
      62,
      z,
      [
        [0.24, 0],
        [0.36, 0.15],
        [0.2, 0.3],
        [0.42, 0.55],
        [0.44, 0.75],
        [0.2, 1],
        [0.1, 1.2],
        [0.08, 1.4],
      ],
      12,
      copper,
      '#3c5e55',
    );
    cross(M, seg(x, y + 1, x, y - 1), 1, 63.1, 1.75, '#d2a13f', G.brass);
  }
  // ---- west front between them
  {
    const F = seg(u(252.15), v(321.1), u(252.15), v(310.7)),
      L = 10.4,
      m = 5.2,
      ops = [];
    for (let i = 0; i < 7; i++)
      ops.push(
        op({
          x: m + (i - 3) * 1.24,
          w: 0.62,
          h0: 11.35,
          h1: 13.35,
          s: 0.2,
          dep: 0.34,
          blind: i % 6 === 0,
          hood: hi ? undefined : 0,
          nosill: 1,
          wm: stone,
          wc: '#ded8ca',
        }),
      );
    ops.push(op({ c: 1, rose: 1, x: m, y: 18.3, r: 2.3, s: 0.55, dep: 0.7 }));
    ops.push(op({ x: m, w: 3.3, h0: 0.4, h1: 7.9, s: 0, cut: 1 }));
    ops.push(op({ x: m, w: 1.5, h0: 25.6, h1: 27.4, rho: 0.8, n: 3, s: 0.22, dep: 0.35 }));
    for (const e of [-3.55, 3.55]) ops.push(op({ x: m + e, w: 0.5, h0: 4.6, h1: 7.4, s: 0.16, dep: 0.3 }));
    wallG(
      M,
      F,
      [
        [0, 0],
        [L, 0],
        [L, 21.4],
        [m, 30.8],
        [0, 21.4],
      ],
      ops,
      S,
    );
    rake(
      M,
      F,
      [
        [0, 21.4],
        [m, 30.8],
        [L, 21.4],
      ],
      S,
      -0.5,
      0.22,
      1.25,
    );
    cross(M, F, m, 30.9, 1.9, S.t, stone, -0.1);
    course(M, F, 0, L, 10.6, S, 1.4);
    {
      const R = arch(m, 7.2, 17.6, 6.4, hi ? 16 : 6);
      sweep(
        M,
        F,
        R,
        trims.hood.map((p) => [p[0] * 1.7, p[1] * 1.5]),
        stone,
        S.t,
      );
      if (hi) for (const p of [R[0], R[R.length - 1]]) K.stop(M, F, p[0], p[1], 0.22, S.t);
    }
    if (hi) {
      const Z = [];
      for (let i = 0; i < 8; i++) {
        Z.push([m + (i - 3.5) * 1.24, 13.7]);
        if (i < 7) Z.push([m + (i - 3) * 1.24, 15]);
      }
      sweep(
        M,
        F,
        Z,
        [
          [-0.07, 0],
          [-0.07, 0.12],
          [0.07, 0.12],
          [0.07, 0],
        ],
        stone,
        S.t,
      );
      for (let i = 0; i < 7; i++) finial(M, ...P(F, m + (i - 3) * 1.24, 15, 0.08), 0.42, S.t);
      course(M, F, 0.4, L - 0.4, 14.8, S, 0.5);
    }
    // three doors, each in its own steep porch
    const porch = (E, x, w, h1, hw, hb, ha, d, k, s) => {
      const f = out(E, d),
        o = op({ x, w, h0: B, h1, s, dep: d + 0.45, ord: k, door: 1, big: 1 });
      wallG(
        M,
        f,
        [
          [x - hw, 0],
          [x + hw, 0],
          [x + hw, hb],
          [x, ha],
          [x - hw, hb],
        ],
        [o],
        S,
      );
      for (const e of [-1, 1])
        face(
          M,
          [P(f, x + e * hw, 0, 0), P(f, x + e * hw, hb, 0), P(f, x + e * hw, hb, -d), P(f, x + e * hw, 0, -d)],
          F.n.map((_, i) => E.a[i] * e),
          S.m,
          S.c,
        );
      for (const e of [-1, 1])
        up(M, [P(f, x + e * hw, hb, 0), P(f, x, ha, 0), P(f, x, ha, -d), P(f, x + e * hw, hb, -d)], stone, S.t);
      rake(
        M,
        f,
        [
          [x - hw - 0.1, hb - 0.2],
          [x, ha],
          [x + hw + 0.1, hb - 0.2],
        ],
        S,
        -d,
        0.2,
        1.2,
      );
      disc(M, f, x, h1 + (ha - h1) * 0.42, w * 0.15, S);
      cross(M, f, x, ha + 0.1, hw * 0.42, S.t, stone, -0.05);
    };
    porch(F, m, 2.75, 7.6, 2.55, 6.6, 11.2, 1.1, hi ? 4 : 1, 0.95);
    for (const e of [-3.05, 3.05]) {
      const p = P(F, m + e, 0, 0.95);
      gabled(M, p[0], p[2], 0.36, 0, 5.6, 0.55, S);
      gabled(M, p[0], p[2], 0.29, 5.5, 8, 0.6, S);
      pinnacle(M, p[0], p[2], 0.24, 7.9, 9, 11.4, S, { plain: 1 });
    }
    for (const tv of [307.1, 324.7])
      porch(seg(u(251.9), v(tv + 3.6), u(251.9), v(tv - 3.6)), 3.6, 1.8, 6.5, 2.05, 5.7, 10, 0.55, hi ? 3 : 1, 0.7);
    for (const e of [-4.35, 4.35]) lantern(M, F, m + e, 5);
  }
  // ---- nave, choir, aisles
  const E = 18.6,
    R = 28.9,
    W = 5.85,
    x0 = u(252.6),
    xa = u(307.4);
  for (const s of [-1, 1]) {
    roof(M, [Q(x0, E - 0.1, s * (W + 0.3)), Q(xa, E - 0.1, s * (W + 0.3)), Q(xa, R, 0), Q(x0, R, 0)], G.slates, sl);
    const ay = s < 0 ? v(304.6) : v(327.1);
    roof(M, [Q(u(259), 14.85, ay), Q(u(309.4), 14.85, ay), Q(u(309.4), 17.35, s * W), Q(u(259), 17.35, s * W)], G.slates, sl);
    const N = s < 0 ? seg(u(259), -W, u(309.4), -W) : seg(u(309.4), W, u(259), W);
    plate(M, N, rect(0, N.L, 17, E), [], S.m, S.c);
    course(M, N, 0, N.L, E - 0.32, S);
    for (const [a, b, n, choir] of [
      [259, 284.2, 5, 0],
      [297.4, 309.4, 2, 1],
    ]) {
      const F = s < 0 ? seg(u(a), ay, u(b), ay) : seg(u(b), ay, u(a), ay),
        L = F.L,
        w = L / n,
        ops = [],
        O = [
          [0, 0],
          [L, 0],
        ],
        T = 14.6;
      if (choir) for (let i = n - 1; i >= 0; i--) O.push([w * (i + 1), T], [w * (i + 0.5), T + 2.5], [w * i, T]);
      else O.push([L, T], [0, T]);
      for (let i = 0; i < n; i++) {
        ops.push(
          op({
            x: w * (i + 0.5),
            w: choir ? 2.3 : 1.9,
            h0: 5.8,
            h1: choir ? 11 : 11.8,
            n: 2,
            s: 0.32,
            dep: 0.45,
            bars: 1,
            drop: 0.1,
          }),
        );
        if (choir) ops.push(op({ x: w * (i + 0.5), w: 1.5, h0: 12.8, h1: 14.7, n: 3, rho: 0.8, s: 0.22, dep: 0.3 }));
        ops.push(op({ x: w * (i + 0.5), w: 1.4, h0: 0.5, h1: 1.9, t: 'seg', s: 0.15, dep: 0.3, hood: 0, tint: 0.2 }));
      }
      wallG(M, F, O, ops, S);
      course(M, F, 0, L, 4.5, S);
      course(M, F, 0, L, choir ? 11.9 : 12.9, S);
      if (choir) {
        const Z = [];
        for (let i = 0; i < n; i++) {
          Z.push([w * i, T], [w * (i + 0.5), T + 2.5]);
          finial(M, ...P(F, w * (i + 0.5), T + 2.6, -0.05), 0.8, S.t);
        }
        Z.push([L, T]);
        rake(M, F, Z, S, -0.3, 0.18);
        for (let i = 0; i < n; i++) {
          const c = w * (i + 0.5);
          for (const e of [-1, 1])
            up(
              M,
              [P(F, c + (e * w) / 2, T, 0), P(F, c, T + 2.5, 0), P(F, c, T + 2.5, -5), P(F, c + (e * w) / 2, T, -0.6)],
              G.slates,
              sl,
            );
        }
      } else course(M, F, 0, L, T, S, 1.1);
      for (let i = 0; i <= n; i++) {
        if (choir && s < 0 === (i === n)) continue;
        const x = min(L - 0.4, max(0.4, w * i));
        buttress(
          M,
          F,
          x,
          0.92,
          [
            [7.4, 1.05],
            [12.6, 0.62],
          ],
          S,
        );
        const p = P(F, x, 0, 0.02);
        gabled(M, p[0], p[2], 0.42, 12.6, 15.6, 0.75, S);
        pinnacle(M, p[0], p[2], 0.34, 15.4, 16.5, 19.4, S);
        if (i < n && hi) spout(M, F, x + 0.75, 0.2, 14.2, '#c9c4b7');
      }
    }
  }
  {
    const Z = [Q(x0, R + 0.05, 0), Q(xa - 1.2, R + 0.05, 0)];
    pipe(
      M,
      Z.map((p) => [...p, 0.16]),
      hi ? 6 : 4,
      stone,
      S.t,
    );
    if (hi)
      for (let i = 0; i < 110; i++) {
        const p = lp(x0, xa - 1.3, (i + 0.5) / 110);
        turn(
          M,
          p,
          R + 0.15,
          0,
          [
            [0.09, 0],
            [0.07, 0.12],
            [0.001, 0.2],
          ],
          4,
          stone,
          S.t,
        );
      }
    if (hi)
      for (const a of [264, 270, 276, 301])
        for (const s of [-1, 1]) {
          const y = R - 4.2,
            z = (s * (W + 0.3) * (R - y)) / (R - E),
            p = [
              [a - 0.6, y - 0.5],
              [a + 0.6, y - 0.5],
              [a, y + 0.55],
            ].map(([q, h]) => Q(u(q), h, s * (((W + 0.3) * (R - h)) / (R - E)) + s * 0.0)),
            f = [
              [a - 0.6, y - 0.5],
              [a + 0.6, y - 0.5],
              [a, y + 0.55],
            ].map(([q, h]) => Q(u(q), h, z + s * 0.55));
          face(M, f, [0, 0.2, -s], plain, '#1d2a28');
          for (let i = 0; i < 3; i++) {
            bar(M, F0, [f[i][0], f[i][1], f[i][2]], [f[(i + 1) % 3][0], f[(i + 1) % 3][1], f[(i + 1) % 3][2]], 0.1, copper, cu);
            up(M, [f[i], f[(i + 1) % 3], p[(i + 1) % 3], p[i]], copper, cu);
          }
        }
  }
  // ---- transepts
  for (const s of [-1, 1]) {
    const y = s < 0 ? v(300.7) : v(331.1),
      a = u(284.2),
      b = u(297.4),
      F = s < 0 ? seg(a, y, b, y) : seg(b, y, a, y),
      L = 13.2,
      m = L / 2,
      T = 20.2,
      ops = [op({ x: m, w: 5.2, h0: 11.9, h1: 20.6, n: 4, s: 0.5, dep: 0.7, bars: 1, big: 1, rho: 1 })];
    for (let i = 0; i < 4; i++) ops.push(op({ x: m + (i - 1.5) * 2.15, w: 1.05, h0: 6.5, h1: 10.3, s: 0.26, dep: 0.4, bars: 1 }));
    ops.push(op({ c: 1, x: m, y: 24.2, r: 0.85, k: 6, s: 0.2, dep: 0.35, hood: 1 }));
    ops.push(op({ x: m, w: 2.3, h0: 0.25, h1: 5, s: 0.6, dep: 0.75, ord: hi ? 2 : 1, door: 1, am: stone, ac: '#cbb896' }));
    wallG(
      M,
      F,
      [
        [0, 0],
        [L, 0],
        [L, T],
        [m, R + 1],
        [0, T],
      ],
      ops,
      S,
    );
    rake(
      M,
      F,
      [
        [-0.1, T - 0.1],
        [m, R + 1],
        [L + 0.1, T - 0.1],
      ],
      S,
      -0.45,
      0.22,
      1.2,
    );
    cross(M, F, m, R + 1.1, 1.5, S.t, stone, -0.1);
    course(M, F, 0, L, 5.6, S);
    course(M, F, 0, L, 11.1, S, 1.2);
    if (hi) {
      box(M, F, m - 5.4, m - 1.75, 4.2, 4.38, 0, 0.16, stone, S.t);
      box(M, F, m + 1.75, m + 5.4, 4.2, 4.38, 0, 0.16, stone, S.t);
      for (const e of [-5.4, -1.93, 1.75, 5.22]) box(M, F, m + e, m + e + 0.18, 0.3, 4.38, 0, 0.16, stone, S.t);
    }
    for (const e of [0.35, L - 0.35]) {
      const p = P(F, e, 0, -0.35);
      gabled(M, p[0], p[2], 1, 0, 11, 1.4, S, { disc: 1, fin: 1 });
      gabled(M, p[0], p[2], 0.84, 10.9, 20.4, 1.3, S, { disc: 1, fin: 1 });
      gabled(M, p[0], p[2], 0.55, 20.3, 24, 0.9, S);
      pinnacle(M, p[0], p[2], 0.46, 23.8, 25.2, 29, S);
    }
    const ay = s < 0 ? v(304.6) : v(327.1);
    for (const [p, q] of s < 0
      ? [
          [
            [b, y],
            [b, -W],
          ],
          [
            [a, -W],
            [a, y],
          ],
        ]
      : [
          [
            [a, y],
            [a, W],
          ],
          [
            [b, W],
            [b, y],
          ],
        ]) {
      const f = seg(...p, ...q);
      plate(M, f, rect(0, f.L, 0, T), [], S.m, S.c);
      course(M, f, 0, f.L, T - 0.3, S);
    }
    const Y = s * W * 0.9;
    for (const [c, e] of [
      [a, 1],
      [b, -1],
    ])
      roof(
        M,
        s * e < 0
          ? [
              Q(c - e * 0.25, T - 0.15, y - s * 0.3),
              Q(c - e * 0.25, T - 0.15, s * 4.9),
              Q((a + b) / 2, R, 0),
              Q((a + b) / 2, R, y - s * 0.3),
            ]
          : [
              Q(c - e * 0.25, T - 0.15, y - s * 0.3),
              Q(c - e * 0.25, T - 0.15, s * 4.9),
              Q((a + b) / 2, R, 0),
              Q((a + b) / 2, R, y - s * 0.3),
            ],
        G.slates,
        sl,
      );
    pipe(
      M,
      [
        [...Q((a + b) / 2, R + 0.05, 0), 0.16],
        [...Q((a + b) / 2, R + 0.05, y - s * 0.4), 0.16],
      ],
      5,
      stone,
      S.t,
    );
  }
  // ---- apse, the low building round it, the stair turret and the bridge to the bishop's house
  {
    const A = [
      [u(307.3), -W],
      [u(310.6), -3.2],
      [u(312), 0],
      [u(310.6), 3.2],
      [u(307.3), W],
    ];
    for (let i = 0; i < 4; i++) {
      const f = seg(...A[i], ...A[i + 1]);
      wallG(M, f, rect(0, f.L, 10.5, E), [op({ x: f.L / 2, w: 1.7, h0: 13.3, h1: 17, n: 2, s: 0.28, dep: 0.4 })], S);
      course(M, f, 0, f.L, E - 0.3, S);
      box(M, f, -0.1, f.L + 0.1, E - 0.05, E + 0.18, -0.1, 0.3, copper, cu);
      buttress(M, f, 0, 0.7, [[14.6, 0.6]], S, 10.5);
    }
    for (let i = 0; i < 4; i++)
      up(M, [Q(A[i][0] + 0.2, E, A[i][1] * 1.05), Q(A[i + 1][0] + 0.2, E, A[i + 1][1] * 1.05), Q(xa - 0.8, R, 0)], G.slates, sl, [
        [0, 0],
        [4, 0],
        [2, 11],
      ]);
    const a = u(309.4),
      b = u(317.1),
      y0 = v(306.4),
      y1 = v(318.8),
      T = 11.3;
    for (const [p, q] of [
      [
        [a, y0],
        [b, y0],
      ],
      [
        [b, y1],
        [a, y1],
      ],
    ]) {
      const f = seg(...p, ...q),
        n = 5,
        w = f.L / n;
      if (q[1] === y0) {
        const ops = [
          op({ x: 1.6, w: 1.1, h0: 1.2, h1: 4.4, s: 0.25, dep: 0.35 }),
          op({ x: 4, w: 1.3, h0: 4.2, h1: 7.3, s: 0.25, dep: 0.35 }),
          op({ x: 6.2, w: 1.1, h0: 1.2, h1: 4.4, s: 0.25, dep: 0.35 }),
        ];
        wallG(M, f, rect(0, f.L, 0, 8.2), ops, S);
        course(M, f, 0, f.L, 7.9, S, 1.3);
        box(M, f, 0, f.L, 8.2, 8.95, -0.2, 0, stone, S.t, true);
        for (let i = 0; i < 14 && hi; i++) disc(M, f, ((i + 0.5) * f.L) / 14, 8.6, 0.19, { t: '#cdb189' }, 4);
        for (let i = 0; i <= n; i++) {
          const p2 = P(f, min(f.L - 0.15, max(0.15, w * i)), 8.95, -0.12);
          column(M, p2[0], p2[1], p2[2], 0.11, 1.35, S.t, stone, 8);
        }
        wallG(M, f, rect(0, f.L, 10.2, T), [], S, -0.02);
        for (let i = 0; i < n; i++) {
          const X = w * (i + 0.5);
          sweep(
            M,
            f,
            arch(X, w - 0.1, 10.05, w * 0.56, 6),
            [
              [-0.1, -0.25],
              [-0.1, 0.06],
              [0.12, 0.06],
              [0.12, -0.25],
            ],
            stone,
            S.t,
          );
        }
        face(
          M,
          rect(0, f.L, 8.95, T).map((t) => P(f, t[0], t[1], -2.4)),
          f.n,
          S.m,
          S.c,
          rect(0, f.L, 8.95, T),
        );
      } else plate(M, f, rect(0, f.L, 0, T), [], S.m, S.c);
      course(M, f, 0, f.L, T, S, 1.1);
    }
    flat(M, [Q(a, T + 0.25, y0), Q(b, T + 0.25, y0), Q(b, T + 0.25, y1), Q(a, T + 0.25, y1)], slate, '#6e7a78');
    const tx = u(309.1),
      ty = v(305.2),
      r = 1.85;
    for (const f of ngon(tx, ty, r)) {
      const L = f.L;
      wallG(
        M,
        f,
        [
          [0, 0],
          [L, 0],
          [L, 14.2],
          [L / 2, 16],
          [0, 14.2],
        ],
        [op({ x: L / 2, w: 0.55, h0: 11.6, h1: 13.4, s: 0.14, dep: 0.25, hood: 0 })],
        S,
      );
      for (const h of [4.5, 10.6, 13.9]) course(M, f, 0, L, h, S, 0.8);
      rake(
        M,
        f,
        [
          [0, 14.2],
          [L / 2, 16],
          [L, 14.2],
        ],
        S,
        -0.2,
        0.14,
        0.7,
      );
      if (hi) disc(M, f, L / 2, 14.75, 0.17, S);
    }
    spire(M, tx, ty, 1.72, 14.3, 21.6, G.slates, '#69767a', { rib: cu, rw: 0.08, st: 3 });
    finial(M, tx, 21.4, -ty, 0.8, '#3c5e55', copper);
    cross(M, seg(tx, ty + 1, tx, ty - 1), 1, 22, 0.8, cu, copper);
  }
  // ---- the bishop's house: three stuccoed floors with hooded windows in threes
  {
    const X = [u(317.1), u(332.1)],
      Y = [v(303.1), v(325)],
      T = 13.4,
      W3 = (x, w, h0, h1, n, t) => op({ x, w, h0, h1, t, n, s: 0.16, dep: 0.3, tint: 0.12, wm: stone, wc: '#d9d2c2' });
    for (const [p, q, k] of [
      [[X[0], Y[0]], [X[1], Y[0]], 1],
      [[X[1], Y[0]], [X[1], Y[1]], 1],
      [[X[1], Y[1]], [X[0], Y[1]], 0],
      [[X[0], Y[1]], [X[0], Y[0]], 0],
    ]) {
      const f = seg(...p, ...q),
        L = f.L,
        n = Math.round(L / 5),
        w = L / n,
        ops = [];
      if (k)
        for (let i = 0; i < n; i++) {
          const x = w * (i + 0.5),
            mid = i === n >> 1;
          if (mid && p[1] === Y[0]) ops.push(op({ x, w: 1.6, h0: 2, h1: 4.9, s: 0.3, dep: 0.6, door: 1 }));
          else ops.push(W3(x, 2.5, 2.4, 5, 3, 'rect'));
          ops.push(
            W3(x, 1.9, 6.6, 9.2, 2, 'seg'),
            W3(x, 1.6, 10.8, 12.6, 2, 'rect'),
            op({ x, w: 1, h0: 0.45, h1: 1.3, t: 'rect', s: 0.08, dep: 0.25, hood: 0, tint: 0.1 }),
          );
        }
      const O = [
        [0, 0],
        [L, 0],
        [L, T],
      ];
      if (k)
        for (let i = n - 1; i >= 0; i--) O.push([w * (i + 0.5) + 1.6, T], [w * (i + 0.5), T + 2.4], [w * (i + 0.5) - 1.6, T]);
      O.push([0, T]);
      wallG(M, f, O, ops, S);
      for (const h of [1.6, 5.7, 10]) course(M, f, 0, L, h, S, 0.9);
      if (k) {
        for (let i = 0; i < n; i++) {
          const x = w * (i + 0.5);
          rake(
            M,
            f,
            [
              [x - 1.7, T],
              [x, T + 2.4],
              [x + 1.7, T],
            ],
            S,
            -0.3,
            0.16,
          );
          finial(M, ...P(f, x, T + 2.4, 0), 0.6, S.t);
        }
        corbels(M, f, 0, L, T - 0.25, 0.5, S, 0.3);
      }
      for (const x of [0.3, L - 0.3]) {
        const p2 = P(f, x, 0, -0.3);
        if (k) {
          pinnacle(M, p2[0], p2[2], 0.4, T - 0.5, T + 1.4, T + 3.6, S, { plain: 1 });
        }
      }
      if (k && hi) spout(M, f, w, 0.2, T - 0.4, '#4a4f50');
    }
    const cy = (Y[0] + Y[1]) / 2,
      m = (X[0] + X[1]) / 2,
      h = 17.2;
    roof(M, [Q(X[0], T, Y[0] + 0.1), Q(X[1], T, Y[0] + 0.1), Q(X[1] - 6, h, cy - 3), Q(X[0] + 4, h, cy - 3)], G.slates, sl);
    roof(M, [Q(X[0], T, Y[1]), Q(X[1], T, Y[1]), Q(X[1] - 6, h, cy + 3), Q(X[0] + 4, h, cy + 3)], G.slates, sl);
    roof(M, [Q(X[1] - 0.1, T, Y[0]), Q(X[1] - 0.1, T, Y[1]), Q(X[1] - 6, h, cy + 3), Q(X[1] - 6, h, cy - 3)], G.slates, sl);
    roof(M, [Q(X[0], T, Y[0]), Q(X[0], T, Y[1]), Q(X[0] + 4, h, cy + 3), Q(X[0] + 4, h, cy - 3)], G.slates, sl);
    flat(M, [Q(X[0] + 4, h, cy - 3), Q(X[1] - 6, h, cy - 3), Q(X[1] - 6, h, cy + 3), Q(X[0] + 4, h, cy + 3)], slate, '#6e7a78');
    const f = seg(X[0], Y[0], X[1], Y[0]);
    steps(M, f, 6.3, 8.7, 0, 2, 0, S, 0.3);
    if (hi)
      for (const x of [6.2, 8.8])
        HI.railing(
          M,
          f,
          [
            [x, 2, 0.1],
            [x, 0, 3.7],
          ],
          0.9,
          IRON,
        );
  }
  // ---- raised forecourt
  {
    const F = seg(u(251.3), v(330.2), u(251.3), v(302.4)),
      L = F.L;
    box(M, F, 0.4, L - 0.4, -0.3, B, -0.4, 1.7, stone, '#aaa79e');
    const d = steps(M, F, 8, L - 8, 0, B, 1.7, S, 0.34);
    for (const [a, b] of [
      [0.4, 7.6],
      [L - 7.6, L - 0.4],
    ]) {
      hedge(M, F, a, b, 1, 0.95, 1.95);
      HI.railing(
        M,
        F,
        [
          [a, B, 1.6],
          [b, B, 1.6],
        ],
        1,
        IRON,
      );
    }
    if (hi)
      for (const x of [8.05, 11, L / 2 - 1.4, L / 2 + 1.4, L - 11, L - 8.05]) {
        pipe(
          M,
          [
            [...P(F, x, B, 1.5), 0.022],
            [...P(F, x, B + 0.92, 1.6), 0.022],
            [...P(F, x, 0.92, 1.7 + d - 0.3), 0.022],
            [...P(F, x, 0, 1.7 + d - 0.2), 0.022],
          ],
          6,
          iron,
          IRON,
        );
      }
    const f = seg(u(260), v(299.6), u(283.6), v(299.6));
    HI.railing(
      M,
      f,
      [
        [0, 0, 0],
        [f.L, 0, 0],
      ],
      1.35,
      IRON,
    );
    const g = seg(u(298), v(299.6), u(316.8), v(299.6));
    HI.railing(
      M,
      g,
      [
        [0, 0, 0],
        [g.L, 0, 0],
      ],
      1.35,
      IRON,
    );
  }
}

export function wesley(M) {
  const S = {
      m: stucco,
      c: '#bda27c',
      t: '#a58c68',
      tr: '#e6e2d6',
      sash: '#e6e2d6',
      door: '#8e2018',
      tm: paint,
      tint: 0.4,
      st: '#8a7a66',
    },
    hi = M.hi,
    u = (x) => x - 158,
    v = (y) => y + 19,
    cu = '#84b4a2',
    E = 12.2,
    R = 24,
    W = 9.45;
  // front gable between the towers
  const X = u(173.4),
    F = seg(X, v(-28.4), X, v(-9.6)),
    L = 18.8,
    m = L / 2,
    ops = [
      op({ x: m, w: 3.7, h0: 8.6, h1: 15.6, n: 4, s: 0.4, dep: 0.55, bars: 1, drop: 0.4, big: 1 }),
      op({ x: m, w: 1.75, h0: 4.1, h1: 7.35, t: 'round', s: 0.3, dep: 0.5, door: 1 }),
      op({ x: m, w: 1.3, h0: 18.1, h1: 20.9, s: 0.2, dep: 0.35, louv: 1, n: 2 }),
    ];
  for (const e of [-3.3, 3.3]) {
    ops.push(op({ x: m + e, w: 1.35, h0: 8.2, h1: 12.6, n: 2, s: 0.26, dep: 0.45, bars: 1, drop: 0.3 }));
    ops.push(op({ x: m + e, w: 1.35, h0: 5.2, h1: 7.5, n: 2, s: 0.2, dep: 0.4, hood: 0 }));
    ops.push(op({ x: m + e * 1.05, w: 0.8, h0: 0.9, h1: 3, s: 0.15, dep: 0.3 }));
  }
  wallG(
    M,
    F,
    [
      [0, 0],
      [L, 0],
      [L, E],
      [m, R + 0.5],
      [0, E],
    ],
    ops,
    S,
  );
  sweep(M, F, arch(m, 4.2, 18.9, 3.9, hi ? 12 : 5), trims.hood, stone, S.t);
  for (const e of [-2.1, 2.1]) if (hi) K.stop(M, F, m + e, 18.9, 0.2, S.t);
  box(M, F, m - 2.6, m + 2.6, 17.4, 17.65, 0, 0.16, stone, S.t);
  rake(
    M,
    F,
    [
      [-0.2, E - 0.15],
      [m, R + 0.55],
      [L + 0.2, E - 0.15],
    ],
    { ...S, t: '#e3dfd2' },
    -0.4,
    0.5,
    0.9,
  );
  if (hi)
    for (const e of [-1, 1])
      for (let i = 1; i < 12; i++) {
        const t = i / 12,
          x = m + e * (m - m * t),
          h = lp(E, R + 0.4, t);
        bar(M, F, [x, h - 0.35, 0.42], [x, h - 0.05, 0.42], 0.09, paint, '#e3dfd2');
      }
  bar(M, F, [m - 1.5, R - 1.3, 0.42], [m + 1.5, R - 1.3, 0.42], 0.14, paint, '#e3dfd2');
  bar(M, F, [m, R - 2, 0.42], [m, R + 0.3, 0.42], 0.16, paint, '#e3dfd2');
  turn(
    M,
    X,
    R + 0.5,
    -v(-19),
    [
      [0.3, 0],
      [0.22, 0.5],
      [0.28, 0.6],
      [0.12, 1.6],
      [0.18, 1.8],
      [0.04, 2.2],
      [0.03, 3],
    ],
    8,
    stone,
    '#8a5d3d',
  );
  course(M, F, 0, L, 7.8, S, 0.9);
  course(M, F, 0, L, 3.4, S);
  // double stair to the red door
  {
    const c = '#7d6a55',
      y = 4.1,
      d0 = 1.2,
      d1 = 2.7;
    box(M, F, m - 1.7, m + 1.7, 0, y, 0, d1, S.m, c, true);
    box(M, F, m - 1.8, m + 1.8, y - 0.14, y, 0, d1 + 0.1, stone, '#a99b86');
    if (hi) HI.panel(M, out(F, d1), m - 1.3, m + 1.3, 0.5, 3.4, 0.003, S.m, c, 0.06, 0.03);
    for (const e of [-1, 1]) {
      const n = 24,
        r = y / n,
        t = 0.27;
      for (let i = 0; i < n; i++) {
        const a = m + e * (1.7 + i * t),
          b = a + e * t;
        box(M, F, min(a, b), max(a, b), 0, y - r * (i + 1) + 0.001, d0 - 0.1, d1, S.m, c, true);
        box(
          M,
          F,
          min(a, b) - (e < 0 ? 0.03 : 0),
          max(a, b) + (e > 0 ? 0.03 : 0),
          y - r * (i + 1) - 0.05,
          y - r * (i + 1),
          d0 - 0.13,
          d1 + 0.05,
          stone,
          '#a99b86',
        );
      }
      const z = m + e * (1.7 + n * t);
      HI.railing(
        M,
        F,
        [
          [m, y, d1 - 0.06],
          [m + e * 1.7, y, d1 - 0.06],
          [z, 0, d1 - 0.06],
        ],
        0.95,
        IRON,
      );
      HI.railing(
        M,
        F,
        [
          [m + e * 1.7, y, 0.1],
          [m + e * 1.7, y, d0],
          [z, 0, d0],
        ],
        0.95,
        IRON,
      );
    }
    lantern(M, F, m - 1.6, 5.9);
    lantern(M, F, m + 1.6, 5.9);
  }
  // towers: north tall, south shorter with corner turrets
  const T = (cx, cy, h, top, big) => {
    const x = u(cx),
      y = v(cy),
      C = [
        [x - h, y - h],
        [x + h, y - h],
        [x + h, y + h],
        [x - h, y + h],
      ];
    for (let i = 0; i < 4; i++) {
      const f = seg(...C[i], ...C[(i + 1) % 4]),
        w = f.L,
        c = w / 2,
        q = [];
      const outer = i === 1 || i === (big ? 2 : 0);
      if (big) {
        q.push(op({ x: c, w: 1.9, h0: top - 6.4, h1: top - 2, louv: 1, n: 2, s: 0.25, dep: 0.4, lc: '#d9d6c8' }));
        if (outer) {
          q.push(op({ c: 1, x: c, y: 19.2, r: 0.72, s: 0.28, dep: 0.35, k: 4, hood: 1 }));
          for (const e of [-0.95, 0.95])
            q.push(
              op({ x: c + e, w: 0.85, h0: 11, h1: 14.6, s: 0.2, dep: 0.35, bars: 1 }),
              op({ x: c + e * 0.7, w: 0.6, h0: 4.9, h1: 7, s: 0.15, dep: 0.3 }),
            );
          if (i === 2) q.push(op({ x: c, w: 1.5, h0: 0.5, h1: 4, s: 0.3, dep: 0.5, door: 1 }));
        }
      } else {
        for (const e of [-0.85, 0.85])
          q.push(op({ x: c + e, w: 0.8, h0: top - 5.6, h1: top - 1.6, louv: 1, s: 0.16, dep: 0.35, lc: '#d9d6c8' }));
        if (outer) {
          q.push(op({ x: c, w: 0.95, h0: 5.2, h1: 9, s: 0.22, dep: 0.35, bars: 1 }));
          if (i === 0)
            q.push(
              op({ c: 1, x: c, y: 13.2, r: 0.72, s: 0.26, dep: 0.35, k: 5, hood: 1 }),
              op({ x: c, w: 1.4, h0: 0.5, h1: 3.9, s: 0.3, dep: 0.5, door: 1 }),
            );
        }
      }
      wallG(M, f, rect(0, w, 0, top), q, S);
      course(M, f, 0, w, 3.6 + 1, S);
      course(M, f, 0, w, big ? 9.7 : 10.7, S, 1.5);
      course(M, f, 0, w, top - (big ? 7.2 : 6.2), S, 1.5);
      if (outer) {
        const h0 = big ? 14.9 : 9.6;
        if (big)
          for (const e of [-0.95, 0.95])
            rake(
              M,
              f,
              [
                [c + e - 0.8, h0 - 0.4],
                [c + e, h0 + 1.2],
                [c + e + 0.8, h0 - 0.4],
              ],
              S,
              -0.05,
              0.14,
              0.8,
            );
        else
          rake(
            M,
            f,
            [
              [0.7, 10.9],
              [c, 13.1 - (i === 0 ? 1.7 : 0)],
              [w - 0.7, 10.9],
            ],
            S,
            -0.05,
            0.2,
            1.1,
          );
      }
      if (big) corbels(M, f, 0, w, top - 1.35, 0.42, S, 0.4);
      if (hi) {
        const n = 11;
        box(M, f, 0, w, top - 0.75, top - 0.62, 0, 0.1, stone, S.t);
        for (let k = 0; k < n; k++) {
          const e = (w * (k + 0.5)) / n;
          sweep(
            M,
            f,
            arch(e, (w / n) * 0.7, top - 0.35, (w / n) * 0.7, 4),
            [
              [-0.03, 0],
              [-0.03, 0.05],
              [0.03, 0.05],
              [0.03, 0],
            ],
            stone,
            S.t,
          );
        }
      }
      course(M, f, -0.1, w + 0.1, top - 0.18, S, 1.2);
      for (const e of [0.42, w - 0.42])
        if (outer || i === 3)
          buttress(
            M,
            f,
            e,
            0.95,
            big
              ? [
                  [4.4, 1.05],
                  [9.8, 0.8],
                  [17.6, 0.55],
                  [22, 0.3],
                ]
              : [
                  [4.2, 1],
                  [10.6, 0.7],
                  [16, 0.35],
                ],
            S,
          );
    }
    if (big) {
      const z = -y,
        r = h + 0.22,
        r8 = 1.75;
      for (let i = 0; i < 8; i++) {
        const a = ((i - 0.5) / 8) * 2 * PI,
          b = ((i + 0.5) / 8) * 2 * PI,
          sq = (t) => {
            const c = cos(t),
              s = sin(t),
              k = r / max(abs(c), abs(s));
            return [x + c * k, top, z - s * k];
          },
          oc = (t, w, H) => [x + (cos(t) * w) / cos(PI / 8), H, z - (sin(t) * w) / cos(PI / 8)],
          am = i % 2 ? (a + b) / 2 : null;
        const A = sq(a),
          B = sq(b),
          p = oc(a, r8, top + 6),
          q = oc(b, r8, top + 6);
        if (am !== null) {
          const c = sq(am);
          up(M, [A, c, p], G.plates, cu, [
            [0, 0],
            [1, 0],
            [0, 6],
          ]);
          up(M, [c, B, q], G.plates, cu, [
            [0, 0],
            [1, 0],
            [1, 6],
          ]);
          up(M, [c, q, p], G.plates, cu, [
            [0, 0],
            [1, 6],
            [0, 6],
          ]);
        } else
          up(M, [A, B, q, p], G.plates, cu, [
            [0, 0],
            [2, 0],
            [1.7, 6],
            [0.3, 6],
          ]);
      }
      for (const f of ngon(x, y, r8 + 0.1, 8, top + 5.9)) box(M, f, -0.05, f.L + 0.05, 0, 0.28, -0.1, 0.12, copper, cu);
      spire(M, x, y, r8, top + 6, 48.9, G.plates, cu, { rib: '#93c2b1', rw: 0.07 });
      for (let i = 0; i < 4; i++) {
        lucarne(M, x, y, h + 0.22, top, top + 11.5, top + 1, (i * PI) / 2, 1.15, 2.3, S, { c: cu, lc: '#3f5a52' });
        lucarne(M, x, y, r8, top + 6, 48.9, top + 10.6, (i * PI) / 2, 0.75, 1.7, S, { c: cu, lc: '#3f5a52' });
      }
      turn(
        M,
        x,
        48.7,
        z,
        [
          [0.1, 0],
          [0.12, 0.3],
          [0.3, 0.5],
          [0.32, 0.7],
          [0.12, 0.9],
          [0.06, 1.1],
          [0.05, 2],
          [0.14, 2.1],
          [0.001, 2.6],
        ],
        8,
        copper,
        '#8a5d3d',
      );
    } else {
      const z = -y;
      for (const [a, b] of C) {
        const p = [a + (a < x ? 0.1 : -0.1), b + (b < y ? 0.1 : -0.1)];
        for (const f of ngon(...p, 0.72)) {
          plate(M, f, rect(0, f.L, top - 6, top + 2.2), [], S.m, S.c);
          course(M, f, 0, f.L, top + 1.1, S, 0.6);
          course(M, f, 0, f.L, top + 2, S, 0.7);
          if (hi) box(M, f, f.L * 0.3, f.L * 0.7, top + 1.5, top + 1.85, -0.02, 0.012, plain, '#2a2620');
        }
        spire(M, ...p, 0.8, top + 2.2, top + 5.8, G.plates, cu, { rib: '#93c2b1', rw: 0.04, st: 2 });
        finial(M, p[0], top + 5.7, -p[1], 0.5, cu, copper);
      }
      spire(M, x, y, h - 0.25, top, 35.6, G.plates, cu, { rib: '#93c2b1', rw: 0.08 });
      for (let i = 0; i < 4; i++)
        lucarne(M, x, y, h - 0.25, top, 35.6, top + 3, (i * PI) / 2, 1, 2.4, S, { c: cu, lc: '#3f5a52' });
      turn(
        M,
        x,
        35.2,
        z,
        [
          [0.14, 0],
          [0.12, 0.5],
          [0.42, 0.7],
          [0.44, 0.8],
          [0.12, 0.9],
          [0.07, 1.4],
          [0.05, 2.4],
          [0.001, 3],
        ],
        8,
        copper,
        '#8a5d3d',
      );
    }
  };
  T(171.4, -12.1, 2.85, 29.4, 1);
  T(171.2, -26.2, 2.5, 22.6, 0);
  // long walls and roof
  for (const s of [-1, 1]) {
    const a = u(141.8),
      b = u(168.6),
      y = s * W,
      f = s < 0 ? seg(a, y, b, y) : seg(b, y, a, y),
      n = 7,
      w = f.L / n,
      q = [];
    for (let i = 0; i < n; i++)
      q.push(
        op({ x: w * (i + 0.5), w: 1.5, h0: 5.2, h1: 10.9, n: 2, s: 0.28, dep: 0.4, bars: 1 }),
        op({ x: w * (i + 0.5), w: 0.95, h0: 0.8, h1: 3, s: 0.18, dep: 0.35 }),
      );
    wallG(M, f, rect(0, f.L, 0, E), q, S);
    course(M, f, 0, f.L, 4, S, 1.1);
    course(M, f, 0, f.L, E - 0.32, S, 1.2);
    for (let i = 0; i <= n; i++)
      buttress(
        M,
        f,
        min(f.L - 0.4, max(0.4, w * i)),
        0.72,
        [
          [3.9, 0.85],
          [8, 0.6],
          [10.6, 0.36],
        ],
        S,
      );
    if (hi) for (const i of [2, 5]) spout(M, f, w * i + 0.6, 0.2, E - 0.4, '#d6d0c0');
    roof(
      M,
      [Q(a, E - 0.05, s * (W + 0.35)), Q(X - 0.2, E - 0.05, s * (W + 0.35)), Q(X - 0.2, R, 0), Q(a, R, 0)],
      G.slates,
      '#5f6d70',
    );
    for (const i of [1.5, 3.5, 5.5]) {
      const x = lp(a, b, i / n),
        h = 17.2,
        z = (s * (W + 0.35) * (R - h)) / (R - E);
      const g = s < 0 ? seg(x - 0.7, z - 1.2, x + 0.7, z - 1.2, h - 0.6) : seg(x + 0.7, z + 1.2, x - 0.7, z + 1.2, h - 0.6);
      face(
        M,
        [
          [0, 0],
          [1.4, 0],
          [0.7, 1.4],
        ].map((t) => P(g, t[0], t[1], 0)),
        g.n,
        copper,
        cu,
      );
      for (const e of [
        [0, 0.7],
        [1.4, 0.7],
      ])
        up(M, [P(g, e[0], 0, 0.05), P(g, e[1], 1.45, 0.05), P(g, e[1], 1.45, -2.4), P(g, e[0], 0, -1.2)], G.slates, '#5f6d70');
    }
  }
  {
    const f = seg(u(141.8), W, u(141.8), -W);
    plate(
      M,
      f,
      [
        [0, 0],
        [f.L, 0],
        [f.L, E],
        [f.L / 2, R],
        [0, E],
      ],
      [],
      S.m,
      S.c,
    );
    pipe(
      M,
      [
        [u(141.8), R + 0.03, 0, 0.1],
        [X - 0.3, R + 0.03, 0, 0.1],
      ],
      5,
      copper,
      cu,
    );
  }
}

export function stjohns(M) {
  const S = {
      m: stucco,
      c: '#a59a86',
      t: '#7d5345',
      tr: '#ded9cc',
      sash: '#ded9cc',
      door: '#6d2018',
      tm: paint,
      tint: 0.5,
      st: '#8f8a80',
    },
    hi = M.hi,
    u = (x) => x + 75,
    v = (y) => y - 237.6,
    cu = '#7faa9c';
  // tower
  {
    const cx = u(-48.7),
      cy = v(237.9),
      h = 2.95,
      top = 25.6,
      z = -cy,
      C = [
        [cx - h, cy - h],
        [cx + h, cy - h],
        [cx + h, cy + h],
        [cx - h, cy + h],
      ];
    for (let i = 0; i < 4; i++) {
      const f = seg(...C[i], ...C[(i + 1) % 4]),
        w = f.L,
        m = w / 2,
        q = [],
        east = i === 1,
        side = i !== 3;
      for (const e of [-0.86, 0.86])
        q.push(op({ x: m + e, w: 1.12, h0: 18.4, h1: 23.6, louv: 1, s: 0.2, dep: 0.4, lc: '#c9c6ba' }));
      q.push(op({ x: m, w: 0.55, h0: 15.4, h1: 17.2, s: 0.1, dep: 0.2, louv: 1, hood: 0, lc: '#c9c6ba' }));
      if (east)
        q.push(
          op({ x: m, w: 1.75, h0: 8.3, h1: 13.4, n: 2, s: 0.28, dep: 0.4, bars: 1 }),
          op({
            x: m,
            w: 2.05,
            h0: 0.55,
            h1: 5.7,
            s: 0.5,
            dep: 0.7,
            door: 1,
            ord: hi ? 2 : 1,
            wm: paint,
            am: paint,
            ac: '#ded9cc',
            big: 1,
          }),
        );
      else if (side)
        q.push(
          op({ x: m, w: 0.7, h0: 9, h1: 12, s: 0.16, dep: 0.3 }),
          op({ x: m, w: 1.6, h0: 0.55, h1: 5, s: 0.4, dep: 0.6, door: 1, ord: hi ? 2 : 1, am: paint, ac: '#ded9cc' }),
        );
      wallG(M, f, rect(0, w, 0, top), q, S);
      course(M, f, 0, w, 0.8, S);
      if (side) course(M, f, 0, w, 7.4, S);
      for (const k of [14.3, 18]) {
        course(M, f, 0.7, w - 0.7, k - 0.1, S, 0.8);
        if (hi)
          for (let e = 0; e < 8; e++)
            box(M, f, 1 + (e * (w - 2)) / 7 - 0.07, 1 + (e * (w - 2)) / 7 + 0.07, k - 0.32, k - 0.1, 0, 0.13, stone, S.t);
      }
      corbels(M, f, 0.6, w - 0.6, top - 0.75, 0.55, S, 0.75);
      course(M, f, 0, w, top - 0.22, S, 1.1);
      if (i === 1 || i === 0 || i === 2)
        for (const e of [0.36, w - 0.36])
          buttress(
            M,
            f,
            e,
            0.82,
            [
              [7.2, 1],
              [15.6, 0.72],
              [22.4, 0.42],
            ],
            S,
          );
    }
    for (const [a, b] of C) {
      const x = a + (a < cx ? 0.3 : -0.3),
        y = b + (b < cy ? 0.3 : -0.3);
      gabled(M, x, -y, 0.52, 22, 26.8, 0, S);
      gabled(M, x, -y, 0.56, 26.75, 27.1, 0.7, { ...S, m: copper, c: cu, t: cu });
      pyramid(M, x, 27.2, -y, 0.74, 3.5, 4, G.plates, cu);
      finial(M, x, 30.6, -y, 0.45, cu, copper);
      bar(M, F0, [x, 27, -y], [cx + (x - cx) * 0.5, 29.6, z + (-y - z) * 0.5], 0.16, copper, cu);
    }
    spire(M, cx, cy, 2.35, top - 0.1, 45.2, G.plates, cu, { rib: '#93bfae', rw: 0.06, st: 8 });
    for (let i = 0; i < 4; i++)
      lucarne(M, cx, cy, 2.55, top, 45.2, top + 0.15, (i * PI) / 2, 1.35, 4.2, S, {
        c: '#dcd8cb',
        m: paint,
        sash: '#dcd8cb',
        lc: '#b9b6aa',
      });
    turn(
      M,
      cx,
      45,
      z,
      [
        [0.08, 0],
        [0.22, 0.2],
        [0.08, 0.4],
        [0.05, 1.1],
      ],
      8,
      copper,
      cu,
    );
    cross(M, seg(cx - 1, cy, cx + 1, cy), 1, 46, 1, '#c79b45', G.brass);
    const f = seg(cx + h, cy - h, cx + h, cy + h);
    steps(M, f, 1.2, 4.7, 0, 0.55, 0, S);
    lantern(M, f, 0.95, 4.2);
    lantern(M, f, 4.95, 4.2);
  }
  // nave
  const E = 9.1,
    R = 16,
    W = 8.05,
    a = u(-84.2),
    b = u(-51.6);
  for (const s of [-1, 1]) {
    const f = s < 0 ? seg(a, -W, b, -W) : seg(b, W, a, W),
      n = 7,
      w = f.L / n,
      q = [];
    for (let i = 0; i < n; i++) q.push(op({ x: w * (i + 0.5), w: 1.35, h0: 2.1, h1: 7.7, n: 1, s: 0.24, dep: 0.4, bars: 1 }));
    wallG(M, f, rect(0, f.L, 0, E), q, S);
    course(M, f, 0, f.L, 0.8, S);
    corbels(M, f, 0, f.L, E - 0.55, 0.72, S, 0.62);
    course(M, f, 0, f.L, E - 0.3, S);
    for (let i = 0; i <= n; i++)
      buttress(
        M,
        f,
        min(f.L - 0.4, max(0.4, w * i)),
        0.66,
        [
          [4.2, 0.8],
          [7.1, 0.5],
        ],
        S,
      );
    roof(M, [Q(a, E - 0.05, s * (W + 0.3)), Q(b, E - 0.05, s * (W + 0.3)), Q(b, R, 0), Q(a, R, 0)], G.slates, '#76938a');
  }
  {
    const f = seg(b, -W, b, W),
      L = f.L,
      m = L / 2;
    wallG(
      M,
      f,
      [
        [0, 0],
        [L, 0],
        [L, E],
        [m, R + 0.3],
        [0, E],
      ],
      [
        op({ x: m - 5.35, w: 1.35, h0: 2.1, h1: 8, s: 0.24, dep: 0.4, bars: 1 }),
        op({ x: m + 5.35, w: 1.35, h0: 2.1, h1: 8, s: 0.24, dep: 0.4, bars: 1 }),
      ],
      S,
    );
    rake(
      M,
      f,
      [
        [-0.1, E],
        [m, R + 0.35],
        [L + 0.1, E],
      ],
      S,
      -0.35,
      0.2,
    );
    course(M, f, 0, L, 0.8, S);
    for (const e of [0.35, L - 0.35]) {
      buttress(
        M,
        f,
        e,
        0.9,
        [
          [4.4, 0.85],
          [8.6, 0.5],
        ],
        S,
      );
      const p = P(f, e, 0, -0.35);
      gabled(M, p[0], p[2], 0.5, 8, 11.2, 0, S);
      gabled(M, p[0], p[2], 0.54, 11.1, 11.5, 0.7, { ...S, m: copper, c: cu, t: cu });
      pyramid(M, p[0], 11.6, p[2], 0.72, 2.8, 4, G.plates, cu);
    }
    pipe(
      M,
      [
        [a, R + 0.02, 0, 0.08],
        [b, R + 0.02, 0, 0.08],
      ],
      5,
      copper,
      cu,
    );
  }
  // battlemented west end
  {
    const x0 = u(-98.4),
      x1 = a,
      y0 = v(228.3),
      y1 = v(247),
      T = 12.4;
    for (const [p, q] of [
      [
        [x0, y0],
        [x1, y0],
      ],
      [
        [x1, y0],
        [x1, y1],
      ],
      [
        [x1, y1],
        [x0, y1],
      ],
      [
        [x0, y1],
        [x0, y0],
      ],
    ]) {
      const f = seg(...p, ...q),
        n = Math.round(f.L / 3.6),
        w = f.L / n,
        o = [];
      if (p[0] !== x1 || q[0] !== x1)
        for (let i = 0; i < n; i++)
          o.push(
            op({ x: w * (i + 0.5), w: 1.15, h0: 1.6, h1: 5.4, n: 2, s: 0.2, dep: 0.35, bars: 1 }),
            op({ x: w * (i + 0.5), w: 1.05, h0: 7.2, h1: 10.4, n: 2, s: 0.2, dep: 0.35 }),
          );
      wallG(M, f, rect(0, f.L, 0, T), o, S);
      course(M, f, 0, f.L, 6.2, S);
      battlement(M, f, 0, f.L, T, S);
      if (o.length)
        for (let i = 0; i <= n; i += 2)
          buttress(
            M,
            f,
            min(f.L - 0.35, max(0.35, w * i)),
            0.62,
            [
              [5.8, 0.6],
              [10.6, 0.35],
            ],
            S,
          );
    }
    for (const [p, s] of [
      [y0, 1],
      [y1, -1],
    ])
      roof(
        M,
        [Q(x0, T + 0.2, p), Q(x1, T + 0.2, p), Q(x1, T + 2.2, (y0 + y1) / 2), Q(x0, T + 2.2, (y0 + y1) / 2)],
        slate,
        '#7f9a92',
      );
  }
  {
    const f = seg(u(-83), v(228), u(-54), v(228));
    hedge(M, f, 0, f.L, 0.8, 0.8, 0.9);
  }
}

export function mickve(M) {
  const S = {
      m: stucco,
      c: '#b2a07c',
      t: '#9c8a68',
      tr: '#f1eee4',
      sash: '#f1eee4',
      door: '#4c2a1a',
      tm: paint,
      tint: 0.3,
      h: '#a99979',
      st: '#b9ab98',
    },
    WH = '#f1eee4',
    hi = M.hi,
    u = (x) => x - 68,
    v = (y) => y + 18.8,
    cu = '#8cc7b4',
    wm = { ...S, t: WH };
  const spike = (x, z, w, h0, h1, h2) => {
    gabled(M, x, z, w, h0, h1, 0, S);
    const C = [
      [x - w, z - w],
      [x + w, z - w],
      [x + w, z + w],
      [x - w, z + w],
    ];
    for (let i = 0; i < 4; i++) {
      const f = seg(C[(4 - i) % 4][0], -C[(4 - i) % 4][1], C[(7 - i) % 4][0], -C[(7 - i) % 4][1]);
    }
    turn(
      M,
      x,
      h1,
      z,
      [
        [w * 1.45, 0],
        [w * 1.6, 0.12],
        [w * 1.25, 0.24],
      ],
      4,
      paint,
      WH,
    );
    gabled(M, x, z, w * 1.06, h1 + 0.05, h1 + 0.2, w * 0.8, { m: paint, c: WH, t: WH });
    pyramid(M, x, h1 + 0.2, z, w * 1.05, h2 - h1 - 0.2, hi ? 8 : 4, paint, WH);
  };
  // ---- tower, lower stage
  const X0 = u(52),
    X1 = u(59.2),
    H = 3.6,
    cx = (X0 + X1) / 2,
    C = [
      [X0, -H],
      [X1, -H],
      [X1, H],
      [X0, H],
    ],
    T1 = 15.1;
  for (let i = 0; i < 4; i++) {
    const f = seg(...C[i], ...C[(i + 1) % 4]),
      w = f.L,
      m = w / 2,
      q = [],
      west = i === 3;
    if (west) q.push(op({ x: m, w: 3.3, h0: 5.9, h1: 10.6, n: 4, s: 0.38, dep: 0.5, bars: 1, big: 1 }));
    else if (i !== 1)
      q.push(
        op({ x: m + (i ? 1.5 : -1.5), w: 1.1, h0: 5.2, h1: 8.4, n: 2, s: 0.2, dep: 0.4, bars: 1 }),
        op({ x: m + (i ? 1.5 : -1.5), w: 1.1, h0: 0.6, h1: 3.8, s: 0.2, dep: 0.4, door: 1 }),
      );
    wallG(M, f, rect(0, w, 0, T1), q, S);
    course(M, f, 0, w, 0.7, S);
    if (i !== 1) {
      const A = arch(m, w - 2, 10.5, (w - 2) * 0.72, hi ? 12 : 5);
      A.unshift([A[0][0] - 0.4, 10.5]);
      A.push([A[A.length - 1][0] + 0.4, 10.5]);
      sweep(
        M,
        f,
        A,
        trims.hood.map((p) => [p[0] * 1.6, p[1] * 1.7]),
        stone,
        S.t,
      );
      if (hi)
        for (const e of [-2, -1, 1, 2]) {
          const x = m + e * 1.12,
            y = 13.35 - (abs(e) === 1 ? -0.35 : 0.45);
          sweep(
            M,
            f,
            circle(x, y, abs(e) === 1 ? 0.38 : 0.5, 18),
            [
              [-0.05, 0],
              [-0.05, 0.08],
              [0.05, 0.08],
              [0.05, 0],
            ],
            stone,
            S.t,
            true,
          );
          sweep(
            M,
            f,
            K.foil(x, y, abs(e) === 1 ? 0.32 : 0.43, 4, 6),
            [
              [-0.03, 0],
              [-0.03, 0.06],
              [0.03, 0.06],
              [0.03, 0],
            ],
            stone,
            S.t,
            true,
          );
        }
    }
    course(M, f, 0, w, 14.1, S, 1.1);
    battlement(M, f, 0.5, w - 0.5, 14.45, S, 0.34, 0.3);
    if (i !== 1)
      for (const e of [0.5, w - 0.5])
        buttress(
          M,
          f,
          e,
          1.02,
          [
            [4, 1],
            [9.4, 0.66],
          ],
          S,
        );
  }
  for (const [a, b] of C) {
    const x = a + (a < cx ? 0.32 : -0.32),
      y = b + (b < 0 ? 0.32 : -0.32);
    gabled(M, x, -y, 0.56, 9, 16, 0, S);
    spike(x, -y, 0.46, 15.9, 16.4, 18.9);
  }
  // upper stage
  const h2 = 2.55,
    C2 = [
      [cx - h2, -h2],
      [cx + h2, -h2],
      [cx + h2, h2],
      [cx - h2, h2],
    ],
    T2 = 20.4;
  for (let i = 0; i < 4; i++) {
    const f = seg(...C2[i], ...C2[(i + 1) % 4]),
      w = f.L,
      m = w / 2;
    wallG(M, f, rect(0, w, T1 - 0.8, T2), [op({ x: m, w: 1.45, h0: 15.9, h1: 19, n: 2, s: 0.2, dep: 0.35 })], S);
    corbels(M, f, 0.3, w - 0.3, T2 - 0.55, 0.3, S, 0.28);
    course(M, f, 0, w, T2 - 0.2, S, 1.1);
    if (hi)
      for (const e of [-1.55, 1.55])
        sweep(
          M,
          f,
          K.foil(m + e, 18.3, 0.2, 4, 5),
          [
            [-0.03, 0],
            [-0.03, 0.05],
            [0.03, 0.05],
            [0.03, 0],
          ],
          stone,
          S.t,
          true,
        );
  }
  flat(
    M,
    C2.map(([a, b]) => Q(a, T2 - 0.05, b)),
    stone,
    '#b5a684',
  );
  flat(
    M,
    C.map(([a, b]) => Q(a, 14.5, b)),
    stone,
    '#b5a684',
  );
  for (const [a, b] of C2) spike(a + (a < cx ? 0.12 : -0.12), -b - (b < 0 ? 0.12 : -0.12), 0.32, 15, 20.9, 22.7);
  // open belfry and copper dome
  {
    const r = 1.95,
      z = 0;
    for (const f of ngon(cx, 0, r)) {
      const L = f.L,
        m = L / 2;
      plate(M, f, rect(0, L, T2 - 0.1, T2 + 0.9), [], S.m, S.c);
      course(M, f, 0, L, T2 + 0.75, S, 0.7);
      wallG(
        M,
        f,
        [
          [0, 25.2],
          [0, 24],
          [0.12, 24],
          [0.12, 24.1],
          ...arch(m, L - 0.24, 24.1, (L - 0.24) * 0.9, 6),
          [L - 0.12, 24],
          [L, 24],
          [L, 25.9],
          [0, 25.9],
        ],
        [],
        S,
      );
      course(M, f, 0, L, 25.7, S, 0.9);
      const p = P(f, 0, T2 + 0.9, 0);
      column(M, p[0], p[1], p[2], 0.15, 24.1 - T2 - 0.9, S.c, stone, 8);
      if (hi)
        face(
          M,
          [
            [0, 24],
            [L, 24],
            [L, 25.9],
            [0, 25.9],
          ].map((t) => P(f, t[0], t[1], -0.28)),
          f.n.map((k) => -k),
          S.m,
          '#8f7a50',
        );
    }
    const D = [
      [2.3, 25.9],
      [2.36, 26.05],
      [2.2, 26.2],
      [2.34, 26.7],
      [2.28, 27.2],
      [2, 27.8],
      [1.5, 28.35],
      [0.8, 28.72],
      [0.3, 28.85],
    ];
    for (let i = 0; i < D.length - 1; i++)
      for (let k = 0; k < 8; k++) {
        const q = (e, d) => {
          const a = ((e - 0.5) / 8) * 2 * PI;
          return [cx + cos(a) * d[0], d[1], -sin(a) * d[0]];
        };
        up(M, [q(k, D[i]), q(k + 1, D[i]), q(k + 1, D[i + 1]), q(k, D[i + 1])], copper, cu);
        if (hi && i > 1)
          pipe(
            M,
            [
              [...q(k, D[i]), 0.045],
              [...q(k, D[i + 1]), 0.045],
            ],
            4,
            copper,
            '#9ad4c1',
          );
      }
    turn(
      M,
      cx,
      28.8,
      0,
      [
        [0.3, 0],
        [0.12, 0.15],
        [0.2, 0.32],
        [0.22, 0.45],
        [0.1, 0.6],
        [0.06, 0.75],
        [0.1, 0.85],
        [0.001, 0.98],
      ],
      8,
      copper,
      '#3c5e55',
    );
    turn(
      M,
      cx,
      T2,
      0,
      [
        [1.8, 0],
        [0.001, 0.02],
      ],
      8,
      stone,
      '#6d6148',
    );
  }
  // ---- gabled porch with the star above it
  {
    const f = seg(X0 - 1.7, 1.9, X0 - 1.7, -1.9),
      w = 3.8,
      m = 1.9;
    plate(
      M,
      f,
      [
        [0, 0],
        [w, 0],
        [w, 4.3],
        [m, 6.4],
        [0, 4.3],
      ],
      [path(op({ x: m, w: 2.3, h0: 0, h1: 4.6, s: 0 }), 0.1, 9)],
      S.m,
      S.c,
    );
    sweep(M, f, path(op({ x: m, w: 2.3, h0: 0, h1: 4.6, s: 0 }), 0.1, 9).slice(1, -1), trims.hood, paint, WH);
    for (const e of [0, w]) {
      const F = e ? seg(X0 - 1.7, -1.9, X0, -1.9) : seg(X0, 1.9, X0 - 1.7, 1.9);
      plate(M, F, rect(0, 1.7, 0, 4.3), [], S.m, S.c);
      const p = P(f, e, 0, -0.2);
      gabled(M, p[0], p[2], 0.42, 0, 2.2, 0.3, S);
      spike(p[0], p[2], 0.32, 2.1, 4.9, 6.6);
    }
    for (const s of [-1, 1])
      up(M, [Q(X0 - 1.85, 4.25, s * 2.05), Q(X0, 4.25, s * 2.05), Q(X0, 6.4, 0), Q(X0 - 1.85, 6.4, 0)], G.slates, '#5f6c70');
    rake(
      M,
      f,
      [
        [-0.15, 4.2],
        [m, 6.45],
        [w + 0.15, 4.2],
      ],
      wm,
      -0.2,
      0.18,
    );
    for (const e of [0.55, w - 0.55]) {
      const p = P(f, e, 0.55, 0.12);
      turn(
        M,
        p[0],
        p[1],
        p[2],
        [
          [0.17, 0],
          [0.17, 0.1],
          [0.1, 0.2],
          [0.1, 2.2],
          [0.16, 2.35],
          [0.18, 2.5],
        ],
        10,
        paint,
        WH,
      );
    }
    for (const k of [0, PI])
      sweep(
        M,
        f,
        [0, 1, 2].map((i) => {
          const a = k + PI / 2 + (i * 2 * PI) / 3;
          return [m + cos(a) * 0.36, 7.05 + sin(a) * 0.36];
        }),
        [
          [-0.03, -0.03],
          [-0.03, 0.03],
          [0.03, 0.03],
          [0.03, -0.03],
        ],
        paint,
        WH,
        true,
      );
    bar(M, f, [m, 6.4, 0], [m, 6.75, 0], 0.05, paint, WH);
    const d = seg(X0, 1.9, X0, -1.9);
    fit(M, out(d, 0.02), op({ x: m, w: 1.8, h0: 0.85, h1: 4.1, s: 0.16, dep: 0, door: 1, hood: 0 }), S);
    steps(M, f, 0.3, w - 0.3, 0, 0.85, -0.6, S, 0.3);
    lantern(M, f, -0.35, 2.7);
  }
  // ---- nave, aisles, transepts
  const A = u(59.2),
    B = u(80.6),
    t0 = u(67.4),
    t1 = u(74.6),
    N = 4.35,
    R = 14.9,
    E = 10.7,
    Y = 7.1,
    AE = 7;
  for (const s of [-1, 1]) {
    const f = s < 0 ? seg(A, -Y, B, -Y) : seg(B, Y, A, Y),
      at = (x) => (s < 0 ? x - A : B - x),
      q = [],
      W2 = [];
    for (const x of [u(61.2), u(63.6), u(66), u(77.6)]) {
      q.push(op({ x: at(x), w: 1.35, h0: 1.9, h1: 5.7, n: 2, s: 0.22, dep: 0.38, bars: 1, nosill: 0 }));
    }
    wallG(M, f, rect(0, f.L, 0, AE), q, S);
    course(M, f, 0, f.L, 0.7, S);
    box(M, f, 0, f.L, AE - 0.25, AE + 0.12, 0, 0.26, paint, WH);
    for (const x of [A + 0.4, u(62.4), u(64.8), t0 - 0.5, t1 + 0.5, u(79), B - 0.4]) {
      buttress(
        M,
        f,
        at(x),
        0.72,
        [
          [3.2, 0.85],
          [6.4, 0.5],
        ],
        S,
      );
      const p = P(f, at(x), 0, 0.1);
      spike(p[0], p[2], 0.3, 6.2, 7.9, 9.6);
    }
    // lean-to roof, slate clerestory with round windows
    roof(M, [Q(A, AE + 0.05, s * Y), Q(B, AE + 0.05, s * Y), Q(B, 8.3, s * N), Q(A, 8.3, s * N)], G.slates, '#5a666b');
    const g = s < 0 ? seg(A, -N, B, -N) : seg(B, N, A, N),
      o = [u(61.2), u(63.6), u(66), u(77.6)].map((x) =>
        op({ c: 1, x: at(x), y: 9.35, r: 0.6, s: 0.2, dep: 0.25, k: 4, hood: 1 }),
      );
    wallG(M, g, rect(0, g.L, 8, E), o, { ...S, m: G.slates, c: '#4a5358', t: WH });
    box(M, g, 0, g.L, E - 0.2, E + 0.05, 0, 0.3, paint, WH);
    roof(M, [Q(A - 0.1, E, s * (N + 0.35)), Q(B, E, s * (N + 0.35)), Q(B, R, 0), Q(A - 0.1, R, 0)], G.slates, '#5a666b');
    // transept
    const F = s < 0 ? seg(t0, -Y - 0.7, t1, -Y - 0.7) : seg(t1, Y + 0.7, t0, Y + 0.7),
      L = 7.2,
      m = 3.6;
    wallG(
      M,
      F,
      [
        [0, 0],
        [L, 0],
        [L, E],
        [m, R + 0.4],
        [0, E],
      ],
      [
        op({ x: m, w: 2.8, h0: 3.2, h1: 10.4, n: 4, s: 0.35, dep: 0.5, bars: 1, big: 1 }),
        op({ c: 1, x: m, y: 12.3, r: 0.45, s: 0.15, dep: 0.25, k: 4 }),
      ],
      S,
    );
    rake(
      M,
      F,
      [
        [-0.1, E - 0.05],
        [m, R + 0.45],
        [L + 0.1, E - 0.05],
      ],
      wm,
      -0.35,
      0.2,
    );
    course(M, F, 0, L, 0.7, S);
    finial(M, ...P(F, m, R + 0.5, -0.05), 0.9, WH, paint);
    for (const e of [0.3, L - 0.3]) {
      buttress(
        M,
        F,
        e,
        0.9,
        [
          [4.6, 0.9],
          [8.8, 0.55],
        ],
        S,
      );
      const p = P(F, e, 0, -0.2);
      spike(p[0], p[2], 0.4, 8.6, 11.2, 13.6);
    }
    for (const [p, q2] of s < 0
      ? [
          [
            [t1, -Y - 0.7],
            [t1, -N],
          ],
          [
            [t0, -N],
            [t0, -Y - 0.7],
          ],
        ]
      : [
          [
            [t0, Y + 0.7],
            [t0, N],
          ],
          [
            [t1, N],
            [t1, Y + 0.7],
          ],
        ]) {
      const w = seg(...p, ...q2);
      plate(M, w, rect(0, w.L, 0, E), [], S.m, S.c);
      box(M, w, 0, w.L, E - 0.2, E + 0.05, 0, 0.25, paint, WH);
    }
    for (const e of [t0 - 0.3, t1 + 0.3])
      roof(
        M,
        [Q(e, E, s * (Y + 0.6)), Q(e, E, s * N * 0.92), Q((t0 + t1) / 2, R, 0), Q((t0 + t1) / 2, R, s * (Y + 0.6))],
        G.slates,
        '#5a666b',
      );
    cresting(M, Q((t0 + t1) / 2, R, s * 0.3), Q((t0 + t1) / 2, R, s * (Y + 0.3)), IRON, hi);
  }
  cresting(M, Q(A + 0.1, R, 0), Q(B - 0.1, R, 0), IRON, hi);
  for (const [x, d] of [
    [A, 1],
    [B, 0],
  ]) {
    const f = d ? seg(x, Y, x, -Y) : seg(x, -Y, x, Y);
    plate(
      M,
      f,
      [
        [0, 0],
        [f.L, 0],
        [f.L, AE],
        [Y + N, 8.3],
        [Y + N, E],
        [Y, R],
        [Y - N, E],
        [Y - N, 8.3],
        [0, AE],
      ],
      [],
      S.m,
      S.c,
    );
  }
  for (const s of [-1, 1]) {
    const f = s < 0 ? seg(u(52), -Y - 0.4, A - 0.4, -Y - 0.4) : seg(A - 0.4, Y + 0.4, u(52), Y + 0.4);
    hedge(M, f, s < 0 ? 0 : 1, f.L - (s < 0 ? 1 : 0), 0.9, 0.8, 0.1);
  }
}

const LIST = [
  ['cath', cathedral, 281, 315.8, 2041, 120],
  ['wesley', wesley, 158, -19, 2042, 95],
  ['stjohn', stjohns, -75, 237.6, 2043, 95],
  ['temple', mickve, 68, -18.8, 2041, 85],
];
export const boxes = [
  [251, 302.5, 260, 311.6],
  [251, 320, 260, 329.7],
  [252, 304.4, 317.3, 327.4],
  [284, 300.5, 297.6, 331.3],
  [317, 303, 332.2, 325.1],
  [141.6, -28.6, 173.6, -9.4],
  [168, -29.2, 174.4, -23.4],
  [168, -15.6, 175, -8.6],
  [-98.6, 228.2, -84, 247.1],
  [-84.3, 229.4, -51.4, 245.8],
  [-52, 234.7, -45.6, 241],
];
export const tops = [
  [251, 302.5, 260, 311.6, 42],
  [251, 320, 260, 329.7, 42],
  [252, 304.4, 311, 327.4, 15.5],
  [252, 310, 310, 321.5, 24],
  [284, 300.5, 297.6, 331.3, 25],
  [309, 304.4, 317.3, 319, 11.3],
  [317, 303, 332.2, 325.1, 15.5],
  [141.6, -28.6, 173.6, -9.4, 15],
  [141.6, -24, 173.6, -14, 20],
  [168, -29.2, 174.4, -23.4, 26],
  [168, -15.6, 175, -8.6, 35],
  [-98.6, 228.2, -84, 247.1, 13.2],
  [-84.3, 229.4, -51.4, 245.8, 11.5],
  [-52, 234.7, -45.6, 241, 29],
];
export function build(f, id, hi) {
  const M = new Mesh();
  M.id = id;
  M.base = 0;
  M.hi = hi;
  M.lite = !hi;
  f(M);
  return M;
}
export function churches(gy, duo) {
  const L = [];
  for (const [, f, u, v, id, D] of LIST) L.push(...duo(build(f, id, false), build(f, id, true), [[u, gy(u, -v), -v, 0]], D, 5e3));
  return L;
}
export { LIST };

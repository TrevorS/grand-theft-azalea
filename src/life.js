// Things people do in the city: music, dance, markets, worship, sport. Every scene has a place, hours and a card that says what is real.
import * as THREE from 'three';
import { MAT, Mesh, col, frame, box, bar } from './arch.js';
import { sheet, turn, pipe } from './props.js';
import { inst, U, archMesh } from './world.js';
import { CL } from './actors.js';
import { market } from './park.js';
const { sin, cos, PI, min, max, abs, hypot, atan2, floor } = Math,
  T2 = PI * 2,
  F0 = frame(0, 0, 0, 'S'),
  { paint, wood, iron, copper, plain, stone } = MAT,
  mk = (f) => {
    const M = new Mesh();
    M.id = 2045;
    M.base = 0;
    f(M);
    return M;
  },
  B = (M, a, b, c, d, e, f, m, k) => box(M, F0, a, b, c, d, e, f, m, k, true),
  L = (M, p, q, w, m, k) => bar(M, F0, p, q, w, m, k),
  turnZ = (M, pr, n, m, c, x = 0, y = 0) =>
    sheet(
      M,
      pr.map(([r, z]) =>
        Array.from({ length: n + 1 }, (_, j) => {
          const a = (j / n) * T2;
          return [x + cos(a) * r, y + sin(a) * r, z];
        }),
      ),
      m,
      c,
      { wrap: 1, flip: 0 },
    );
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  MON = [
    '',
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

// ---------- hand-held things. Each runs along +z from the first hand to the second point
const HELD = {
  violin: () =>
    mk((M) => {
      const c = '#7a3a17',
        R = (w, z, y) => [
          [-w, y, z],
          [-w * 0.6, y + 0.022, z],
          [0, y + 0.028, z],
          [w * 0.6, y + 0.022, z],
          [w, y, z],
        ],
        Z = [
          [0.02, -0.02],
          [0.085, 0],
          [0.1, 0.05],
          [0.06, 0.13],
          [0.068, 0.17],
          [0.115, 0.25],
          [0.1, 0.33],
          [0.02, 0.36],
        ];
      sheet(
        M,
        Z.map(([w, z]) => R(w, z, 0)),
        paint,
        c,
        { flip: 1 },
      );
      sheet(
        M,
        Z.map(([w, z]) => R(w, z, 0).map((p) => [p[0], -p[1] - 0.035, p[2]])),
        paint,
        c,
      );
      sheet(M, [[...Z.map(([w, z]) => [w, 0, z])], [...Z.map(([w, z]) => [w, -0.035, z])]], paint, c, { flip: 1 });
      sheet(M, [[...Z.map(([w, z]) => [-w, 0, z])], [...Z.map(([w, z]) => [-w, -0.035, z])]], paint, c);
      B(M, -0.012, 0.012, 0.02, 0.04, 0.02, 0.6, wood, '#171310');
      pipe(
        M,
        [
          [0, 0.01, 0.58, 0.013],
          [0, 0.0, 0.63, 0.014],
          [0, -0.02, 0.65, 0.012],
          [0, -0.01, 0.66, 0.006],
        ],
        8,
        paint,
        c,
      );
    }),
  bow: () =>
    mk((M) => {
      pipe(
        M,
        [
          [0, 0.015, 0, 0.006],
          [0, 0.025, 0.35, 0.005],
          [0, 0.012, 0.72, 0.004],
        ],
        6,
        wood,
        '#3a2115',
      );
      L(M, [0, 0, 0.02], [0, 0, 0.71], 0.006, plain, '#e9e4d2');
    }),
  trumpet: () =>
    mk((M) => {
      const c = '#c9993f';
      turnZ(
        M,
        [
          [0.012, 0],
          [0.007, 0.03],
          [0.006, 0.34],
          [0.012, 0.42],
          [0.03, 0.5],
          [0.062, 0.545],
          [0.063, 0.55],
          [0.05, 0.54],
          [0.008, 0.44],
        ],
        20,
        copper,
        c,
      );
      pipe(
        M,
        [
          [0, 0, 0.1, 0.006],
          [0, -0.02, 0.06, 0.006],
          [0, -0.07, 0.06, 0.006],
          [0, -0.09, 0.1, 0.006],
          [0, -0.09, 0.3, 0.006],
          [0, -0.07, 0.34, 0.006],
          [0, -0.02, 0.34, 0.006],
          [0, 0, 0.3, 0.006],
        ],
        8,
        copper,
        c,
      );
      for (const z of [0.17, 0.2, 0.23]) {
        turn(
          M,
          0,
          -0.09,
          z,
          [
            [0.011, 0],
            [0.011, 0.12],
            [0.005, 0.125],
            [0.005, 0.15],
            [0.011, 0.152],
            [0.001, 0.156],
          ],
          10,
          copper,
          c,
        );
      }
    }),
  sax: () =>
    mk((M) => {
      const c = '#c2903a';
      pipe(
        M,
        [
          [0, 0, 0, 0.008],
          [0, 0.02, 0.06, 0.011],
          [0, 0, 0.11, 0.013],
          [0, -0.15, 0.15, 0.018],
          [0, -0.35, 0.2, 0.025],
          [0, -0.5, 0.24, 0.032],
          [0, -0.56, 0.29, 0.036],
          [0, -0.53, 0.345, 0.04],
          [0, -0.42, 0.375, 0.05],
          [0, -0.3, 0.4, 0.072],
          [0, -0.27, 0.405, 0.08],
        ],
        16,
        copper,
        c,
      );
      for (let i = 0; i < 8; i++)
        turnZ(
          M,
          [
            [0.001, 0.0],
            [0.014, 0.002],
            [0.014, 0.012],
            [0.001, 0.014],
          ],
          10,
          copper,
          '#e0b45a',
          0.012,
          -0.12 - i * 0.045,
        );
    }),
  stick: () =>
    mk((M) => {
      pipe(
        M,
        [
          [0, 0, -0.06, 0.008],
          [0, 0, 0.28, 0.006],
          [0, 0, 0.33, 0.003],
        ],
        6,
        wood,
        '#c9a97a',
      );
    }),
  broom: () =>
    mk((M) => {
      pipe(
        M,
        [
          [0, 0.75, 0, 0.014],
          [0, -0.85, 0, 0.014],
        ],
        8,
        wood,
        '#a98a5c',
      );
      turn(
        M,
        0,
        -1.02,
        0,
        [
          [0.09, 0],
          [0.06, 0.1],
          [0.025, 0.2],
        ],
        10,
        wood,
        '#c7a85f',
      );
    }),
  phone: () =>
    mk((M) => {
      B(M, -0.036, 0.036, -0.006, 0.004, -0.03, 0.12, plain, '#121417');
      B(M, -0.033, 0.033, 0.004, 0.0045, -0.026, 0.116, 19, '#9fc4e8');
    }),
  cup: () =>
    mk((M) => {
      turn(
        M,
        0,
        -0.04,
        0,
        [
          [0.03, 0],
          [0.034, 0.002],
          [0.042, 0.1],
          [0.044, 0.102],
          [0.03, 0.104],
          [0.001, 0.108],
        ],
        16,
        paint,
        '#efe9dc',
      );
      turn(
        M,
        0,
        -0.01,
        0,
        [
          [0.037, 0],
          [0.041, 0.045],
        ],
        16,
        plain,
        '#8a6242',
      );
    }),
  lantern: () =>
    mk((M) => {
      turn(
        M,
        0,
        -0.42,
        0,
        [
          [0.09, 0],
          [0.1, 0.02],
          [0.1, 0.04],
        ],
        10,
        iron,
        '#1c211f',
      );
      turn(
        M,
        0,
        -0.38,
        0,
        [
          [0.075, 0],
          [0.085, 0.1],
          [0.07, 0.2],
        ],
        12,
        19,
        '#ffc46b',
      );
      turn(
        M,
        0,
        -0.18,
        0,
        [
          [0.1, 0],
          [0.06, 0.07],
          [0.02, 0.1],
          [0.015, 0.14],
        ],
        10,
        iron,
        '#1c211f',
      );
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * T2;
        L(M, [cos(a) * 0.09, -0.4, sin(a) * 0.09], [cos(a) * 0.09, -0.17, sin(a) * 0.09], 0.012, iron, '#1c211f');
      }
      pipe(
        M,
        [
          [-0.05, -0.06, 0, 0.005],
          [-0.04, -0.01, 0, 0.005],
          [0, 0.01, 0, 0.005],
          [0.04, -0.01, 0, 0.005],
          [0.05, -0.06, 0, 0.005],
        ],
        6,
        iron,
        '#1c211f',
      );
    }),
  basket: () =>
    mk((M) => {
      for (let i = 0; i < 7; i++) {
        const r = 0.1 + 0.05 * sin((i / 6) * 1.8),
          y = -0.05 + i * 0.02;
        pipe(
          M,
          Array.from({ length: 21 }, (_, j) => {
            const a = (j / 20) * T2;
            return [cos(a) * r, y, 0.08 + sin(a) * r, 0.011];
          }),
          6,
          wood,
          i % 3 === 1 ? '#7a5228' : '#cbb274',
        );
      }
      turn(
        M,
        0,
        -0.05,
        0.08,
        [
          [0.001, 0],
          [0.1, 0.004],
        ],
        16,
        wood,
        '#b99a55',
      );
    }),
  fan: () =>
    mk((M) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12 - 0.5) * 2.4,
          b = ((i + 1) / 12 - 0.5) * 2.4,
          p = (t, r, y) => [sin(t) * r, y, cos(t) * r];
        const c = i % 2 ? '#c4302b' : '#a92622';
        for (const s of [1, -1]) {
          const q = [p(a, 0.05, 0), p(b, 0.05, 0), p(b, 0.3, ((i + 1) % 2) * 0.012), p(a, 0.3, (i % 2) * 0.012)];
          M.poly(s > 0 ? q : q.reverse(), null, plain, col(c));
        }
      }
    }),
  ball: () =>
    mk((M) => {
      turn(
        M,
        0,
        -0.12,
        0,
        Array.from({ length: 13 }, (_, i) => {
          const a = (i / 12) * PI;
          return [max(0.001, sin(a) * 0.12), 0.12 - cos(a) * 0.12];
        }),
        24,
        plain,
        '#b5562a',
      );
      for (const ax of [0, 1, 2])
        pipe(
          M,
          Array.from({ length: 25 }, (_, i) => {
            const a = (i / 24) * T2,
              c = cos(a) * 0.1205,
              s = sin(a) * 0.1205;
            return [...(ax === 0 ? [c, s, 0] : ax === 1 ? [0, c, s] : [c, 0, s]), 0.003];
          }),
          5,
          plain,
          '#1b1512',
        );
    }),
  disc: () =>
    mk((M) =>
      turn(
        M,
        0,
        0,
        0,
        [
          [0.001, 0.02],
          [0.1, 0.018],
          [0.128, 0.008],
          [0.135, -0.01],
          [0.128, -0.012],
          [0.1, 0.008],
          [0.001, 0.01],
        ],
        28,
        paint,
        '#e8763a',
      ),
    ),
  roses: () =>
    mk((M) => {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          r = 0.012 * i,
          x = cos(a) * r,
          z = 0.02 + sin(a) * r;
        pipe(
          M,
          [
            [x * 0.4, -0.12, z, 0.004],
            [x, 0.1, z, 0.004],
            [x * 1.4, 0.2, z * 1.2, 0.004],
          ],
          5,
          18,
          '#7c8a44',
        );
        turn(
          M,
          x * 1.4,
          0.19,
          z * 1.2,
          [
            [0.004, 0],
            [0.022, 0.015],
            [0.026, 0.035],
            [0.016, 0.05],
            [0.001, 0.046],
          ],
          9,
          18,
          '#a5a95a',
        );
      }
    }),
};
// things that stand on the ground
const SET = {
  kit: (M) => {
    const c = '#7c1f22';
    turnZ(
      M,
      [
        [0.001, -0.2],
        [0.27, -0.2],
        [0.28, -0.19],
        [0.27, -0.17],
      ],
      28,
      paint,
      '#ece7da',
      0,
      0.29,
    );
    turnZ(
      M,
      [
        [0.27, 0.2],
        [0.28, 0.19],
        [0.27, 0.17],
        [0.27, -0.17],
        [0.28, -0.19],
      ].reverse(),
      28,
      paint,
      c,
      0,
      0.29,
    );
    const dr = (x, y, z, r, h, k) => {
      turn(
        M,
        x,
        y,
        z,
        [
          [r, 0],
          [r + 0.006, 0.01],
          [r, 0.02],
          [r, h - 0.02],
          [r + 0.006, h - 0.01],
          [r, h],
          [0.001, h + 0.001],
        ],
        24,
        paint,
        k,
      );
      for (const a of [0.4, 2.5, 4.6])
        L(M, [x, y + 0.02, z], [x + cos(a) * r * 1.1, 0, z + sin(a) * r * 1.1], 0.016, iron, '#c4c9cb');
    };
    dr(-0.36, 0.5, 0.3, 0.17, 0.15, '#d9d5cb');
    dr(0.42, 0.36, 0.28, 0.21, 0.36, c);
    dr(-0.14, 0.7, -0.04, 0.14, 0.2, c);
    dr(0.16, 0.7, -0.04, 0.15, 0.22, c);
    for (const [x, y, z, r] of [
      [-0.62, 0.85, 0.18, 0.18],
      [0.58, 1.05, -0.1, 0.23],
      [-0.42, 1.12, -0.12, 0.2],
    ]) {
      turn(
        M,
        x,
        y,
        z,
        [
          [0.001, 0.02],
          [0.03, 0.018],
          [r, 0],
          [0.03, 0.012],
        ],
        28,
        copper,
        '#c7a14a',
      );
      L(M, [x, 0, z], [x, y, z], 0.016, iron, '#c4c9cb');
      for (const a of [0, 2.1, 4.2]) L(M, [x, 0.22, z], [x + cos(a) * 0.2, 0, z + sin(a) * 0.2], 0.014, iron, '#c4c9cb');
    }
    turn(
      M,
      0,
      0,
      0.62,
      [
        [0.12, 0],
        [0.02, 0.06],
        [0.02, 0.44],
        [0.17, 0.46],
        [0.18, 0.5],
        [0.001, 0.52],
      ],
      16,
      plain,
      '#17191b',
    );
  },
  bass: (M) => {
    const c = '#6d3415',
      Z = [
        [0.05, 0.12],
        [0.24, 0.16],
        [0.31, 0.35],
        [0.27, 0.55],
        [0.19, 0.68],
        [0.18, 0.8],
        [0.23, 0.98],
        [0.2, 1.12],
        [0.06, 1.2],
      ],
      f = (s, d) => Z.map(([w, y]) => [-1, -0.6, 0, 0.6, 1].map((t) => [t * w, y, d + s * 0.035 * (1 - t * t)]));
    sheet(M, f(1, 0.1), paint, c);
    sheet(M, f(-1, -0.1), paint, c, { flip: 1 });
    for (const s of [-1, 1])
      sheet(M, [Z.map(([w, y]) => [s * w, y, 0.1]), Z.map(([w, y]) => [s * w, y, -0.1])], paint, '#55270f', {
        flip: s > 0 ? 1 : 0,
      });
    B(M, -0.03, 0.03, 0.75, 1.82, 0.13, 0.16, wood, '#14110f');
    pipe(
      M,
      [
        [0, 1.8, 0.13, 0.035],
        [0, 1.9, 0.1, 0.035],
        [0, 1.95, 0.13, 0.03],
        [0, 1.93, 0.16, 0.015],
      ],
      10,
      paint,
      c,
    );
    L(M, [0, 0, 0], [0, 0.14, 0], 0.015, iron, '#9aa0a2');
    for (const x of [-0.018, -0.006, 0.006, 0.018]) L(M, [x, 0.3, 0.15], [x, 1.8, 0.165], 0.004, copper, '#d9c691');
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        B(M, s * 0.13 - 0.008, s * 0.13 + 0.008, 0.56 + i * 0.05, 0.62 + i * 0.05, 0.137, 0.14, plain, '#120a06');
  },
  mic: (M) => {
    turn(
      M,
      0,
      0,
      0,
      [
        [0.14, 0],
        [0.14, 0.02],
        [0.012, 0.03],
        [0.01, 1.42],
      ],
      14,
      iron,
      '#23282b',
    );
    pipe(
      M,
      [
        [0, 1.42, 0, 0.012],
        [0, 1.47, 0.04, 0.02],
        [0, 1.5, 0.08, 0.026],
        [0, 1.51, 0.1, 0.01],
      ],
      10,
      iron,
      '#33393c',
    );
  },
  chair: (M) => {
    for (const x of [-0.2, 0.2]) {
      L(M, [x, 0, 0.2], [x, 0.45, 0.16], 0.025, iron, '#3a4144');
      L(M, [x, 0, -0.2], [x, 0.88, -0.24], 0.025, iron, '#3a4144');
    }
    B(M, -0.22, 0.22, 0.44, 0.47, -0.22, 0.2, wood, '#8c7350');
    B(M, -0.22, 0.22, 0.62, 0.86, -0.25, -0.22, wood, '#8c7350');
  },
  case: (M) => {
    B(M, -0.4, 0.4, 0, 0.06, -0.12, 0.12, plain, '#1b1b1d');
    B(M, -0.38, 0.38, 0.055, 0.062, -0.105, 0.105, plain, '#6d1f2a');
    B(M, -0.4, 0.4, 0.05, 0.28, -0.15, -0.12, plain, '#1b1b1d');
    for (let i = 0; i < 9; i++)
      B(
        M,
        -0.3 + i * 0.07,
        -0.25 + i * 0.07,
        0.063,
        0.068,
        -0.06 + (i % 3) * 0.05,
        -0.03 + (i % 3) * 0.05,
        plain,
        i % 2 ? '#7f9a72' : '#b9c3a0',
      );
  },
  bags: (M) => {
    for (const [x, z, c] of [
      [-0.3, 0, '#8f4030'],
      [0.25, 0.15, '#3f5f7a'],
      [0.05, -0.3, '#d8c08a'],
    ]) {
      turn(
        M,
        x,
        0,
        z,
        [
          [0.12, 0],
          [0.16, 0.06],
          [0.15, 0.2],
          [0.1, 0.3],
          [0.001, 0.32],
        ],
        14,
        plain,
        c,
      );
      pipe(
        M,
        [
          [x - 0.07, 0.27, z, 0.01],
          [x, 0.38, z, 0.01],
          [x + 0.07, 0.27, z, 0.01],
        ],
        6,
        plain,
        c,
      );
    }
  },
  weave: (M) => {
    M.poly(
      [
        [-1.3, 0.015, 0.7],
        [1.3, 0.015, 0.7],
        [1.3, 0.015, -0.7],
        [-1.3, 0.015, -0.7],
      ],
      null,
      plain,
      col('#31586c'),
    );
    const bk = (x, z, R, H, dark, lid) => {
      const n = max(4, Math.round(H / 0.024));
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1),
          r = R * (0.72 + 0.28 * sin(t * PI * 0.62)),
          y = 0.025 + H * t;
        pipe(
          M,
          Array.from({ length: 25 }, (_, j) => {
            const a = (j / 24) * T2;
            return [x + cos(a) * r, y, z + sin(a) * r, 0.0135];
          }),
          6,
          wood,
          i % dark === 1 ? '#6e4822' : '#cdb578',
        );
      }
      turn(
        M,
        x,
        0.03,
        z,
        [
          [0.001, 0],
          [R * 0.72, 0.004],
        ],
        18,
        wood,
        '#b99a55',
      );
      if (lid) {
        for (let i = 0; i < 7; i++) {
          const r = R * (1 - i / 7) + 0.01;
          pipe(
            M,
            Array.from({ length: 21 }, (_, j) => {
              const a = (j / 20) * T2;
              return [x + cos(a) * r, H + 0.04 + i * 0.014, z + sin(a) * r, 0.0125];
            }),
            6,
            wood,
            i % 2 ? '#cdb578' : '#6e4822',
          );
        }
      } else
        pipe(
          M,
          Array.from({ length: 13 }, (_, i) => {
            const a = (i / 12) * PI;
            return [x + cos(a) * R * 0.9, H + sin(a) * R * 1.1, z, 0.012];
          }),
          6,
          wood,
          '#cdb578',
        );
    };
    bk(-0.95, 0.25, 0.2, 0.2, 3);
    bk(-0.45, 0.35, 0.15, 0.13, 2);
    bk(0, 0.3, 0.22, 0.24, 4, 1);
    bk(0.5, 0.36, 0.14, 0.16, 3, 1);
    bk(0.95, 0.25, 0.24, 0.15, 2);
    bk(-0.75, -0.28, 0.12, 0.1, 3);
    bk(0.85, -0.3, 0.16, 0.22, 5, 1);
  },
  drum: (M) => {
    turn(
      M,
      0,
      0,
      0,
      [
        [0.36, 0],
        [0.42, 0.02],
        [0.5, 0.4],
        [0.42, 0.82],
        [0.4, 0.86],
        [0.38, 0.87],
        [0.001, 0.87],
      ],
      32,
      paint,
      '#8f1f1a',
    );
    turn(
      M,
      0,
      0.8,
      0,
      [
        [0.415, 0],
        [0.425, 0.02],
        [0.42, 0.075],
        [0.001, 0.085],
      ],
      32,
      plain,
      '#e7dcc0',
    );
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * T2;
      turn(
        M,
        cos(a) * 0.43,
        0.77,
        sin(a) * 0.43,
        [
          [0.001, 0],
          [0.014, 0.008],
          [0.001, 0.016],
        ],
        6,
        copper,
        '#d1a548',
      );
    }
  },
  rug: (M) => {
    M.poly(
      [
        [-0.9, 0.012, 0.3],
        [0.9, 0.012, 0.3],
        [0.9, 0.012, -0.3],
        [-0.9, 0.012, -0.3],
      ],
      null,
      plain,
      col('#7a5d8c'),
    );
  },
  picnic: (M) => {
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        const x = -0.9 + i * 0.3,
          z = -0.9 + j * 0.3;
        M.poly(
          [
            [x, 0.012, z + 0.3],
            [x + 0.3, 0.012, z + 0.3],
            [x + 0.3, 0.012, z],
            [x, 0.012, z],
          ],
          null,
          plain,
          col((i + j) % 2 ? '#e8e2d4' : '#b23c33'),
        );
      }
    turn(
      M,
      0.2,
      0.01,
      0.1,
      [
        [0.16, 0],
        [0.2, 0.14],
        [0.21, 0.15],
        [0.001, 0.16],
      ],
      14,
      wood,
      '#a5834f',
    );
    turn(
      M,
      -0.4,
      0.01,
      0.3,
      [
        [0.09, 0],
        [0.1, 0.015],
        [0.001, 0.02],
      ],
      14,
      paint,
      '#eee9dd',
    );
  },
  bulbs: (M) => {
    const P = [
      [-6, -4],
      [6, -4],
      [6, 4],
      [-6, 4],
    ];
    for (const [x, z] of P) {
      turn(
        M,
        x,
        0,
        z,
        [
          [0.05, 0],
          [0.045, 3.3],
          [0.001, 3.35],
        ],
        10,
        wood,
        '#5d4a36',
      );
    }
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [0, 2],
      [1, 3],
    ]) {
      const p = P[a],
        q = P[b],
        n = 16,
        at = (t) => [p[0] + (q[0] - p[0]) * t, 3.25 - sin(t * PI) * 0.5, p[1] + (q[1] - p[1]) * t];
      pipe(
        M,
        Array.from({ length: n + 1 }, (_, i) => [...at(i / n), 0.007]),
        4,
        plain,
        '#17181a',
      );
      for (let i = 1; i < n; i++) {
        const e = at(i / n);
        turn(
          M,
          e[0],
          e[1] - 0.11,
          e[2],
          [
            [0.001, 0],
            [0.035, 0.025],
            [0.042, 0.055],
            [0.02, 0.09],
            [0.012, 0.11],
          ],
          9,
          19,
          '#ffd9a0',
        );
      }
    }
  },
  arch: (M) => {
    for (const s of [-1, 1])
      pipe(
        M,
        [
          [s * 1.1, 0, 0, 0.04],
          [s * 1.1, 2.1, 0, 0.04],
        ],
        8,
        paint,
        '#efece4',
      );
    pipe(
      M,
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * PI;
        return [cos(a) * 1.1, 2.1 + sin(a) * 0.5, 0, 0.04];
      }),
      8,
      paint,
      '#efece4',
    );
    for (let i = 0; i < 170; i++) {
      const t = ((i * 0.618) % 1) * 4.6,
        x = t < 1.4 ? -1.1 : t > 3.2 ? 1.1 : -cos(((t - 1.4) / 1.8) * PI) * 1.1,
        y = t < 1.4 ? 0.75 + t : t > 3.2 ? 0.75 + 4.6 - t : 2.1 + sin(((t - 1.4) / 1.8) * PI) * 0.5,
        a = i * 2.4;
      turn(
        M,
        x + cos(a) * 0.09,
        y + sin(a) * 0.07,
        sin(a * 1.7) * 0.1,
        [
          [0.001, -0.03],
          [0.03, -0.01],
          [0.038, 0.012],
          [0.02, 0.03],
          [0.001, 0.034],
        ],
        9,
        18,
        i % 4 === 0 ? '#e9c4c9' : i % 4 === 1 ? '#f2eee4' : '#6b8a55',
      );
    }
  },
};

// ---------- lion for the lion dance: head and cloth, carried by two people
const lion = () =>
    mk((M) => {
      const R = '#c3261f',
        G = '#e3aa2c',
        W = '#f1ead9';
      const ell = (x, y, z, a, b, c, m, k, n = 16) =>
        sheet(
          M,
          Array.from({ length: 9 }, (_, i) => {
            const t = (i / 8) * PI;
            return Array.from({ length: n + 1 }, (_, j) => {
              const f = (j / n) * T2;
              return [x + sin(t) * cos(f) * a, y + cos(t) * b, z + sin(t) * sin(f) * c];
            });
          }),
          m,
          k,
          { wrap: 1, flip: 1 },
        );
      ell(0, 0.1, 0, 0.46, 0.4, 0.42, paint, R, 24);
      ell(0, 0.34, 0.12, 0.3, 0.2, 0.26, paint, G);
      ell(0, 0.06, 0.42, 0.3, 0.1, 0.16, paint, G);
      ell(0, 0.12, 0.5, 0.1, 0.08, 0.08, paint, R);
      sheet(
        M,
        [-1, -0.6, 0, 0.6, 1].map((t) => [
          [t * 0.34, -0.12, 0.1],
          [t * 0.32, -0.2, 0.3],
          [t * 0.26, -0.16, 0.52 - 0.1 * t * t],
        ]),
        paint,
        G,
      );
      for (const s of [-1, 1]) {
        ell(s * 0.19, 0.24, 0.33, 0.11, 0.11, 0.09, paint, W);
        ell(s * 0.19, 0.24, 0.4, 0.05, 0.055, 0.04, plain, '#0e0c0b');
        ell(s * 0.4, 0.36, -0.04, 0.06, 0.15, 0.12, paint, R);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * T2;
          ell(s * 0.19 + cos(a) * 0.13, 0.24 + sin(a) * 0.13, 0.33, 0.035, 0.035, 0.03, plain, W, 8);
        }
      }
      turn(
        M,
        0,
        0.48,
        0.06,
        [
          [0.09, 0],
          [0.06, 0.1],
          [0.03, 0.2],
          [0.001, 0.26],
        ],
        12,
        paint,
        G,
      );
      ell(0, 0.3, 0.42, 0.07, 0.07, 0.03, 19, '#ffe9b8');
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * T2;
        ell(cos(a) * 0.44, 0.02 + sin(a) * 0.36, -0.06, 0.07, 0.07, 0.08, plain, i % 2 ? W : G, 8);
      }
      for (let i = 0; i < 14; i++) L(M, [-0.26 + i * 0.04, -0.12, 0.46], [-0.27 + i * 0.042, -0.4, 0.5], 0.02, plain, W);
    }),
  cloth = () =>
    mk((M) => {
      const n = 18,
        m = 14;
      for (const s of [0, 1])
        sheet(
          M,
          Array.from({ length: n + 1 }, (_, i) => {
            const t = i / n,
              z = -t * 2.1,
              w = 0.42 + 0.1 * sin(t * PI) + (i % 3 === 0 ? 0.03 : 0),
              h = 1.5 - 0.12 * sin(t * PI) - t * 0.22;
            return Array.from({ length: m + 1 }, (_, j) => {
              const a = (j / m - 0.5) * 3.6,
                r = s ? 0.99 : 1;
              return [sin(a) * w * r, h - 0.5 + cos(a) * 0.42 * r - (abs(a) > 1.2 ? (abs(a) - 1.2) * 0.45 : 0), z];
            });
          }),
          paint,
          s ? '#8e1a15' : '#c3261f',
          { flip: s ? 0 : 1 },
        );
      for (let i = 0; i <= 6; i++) {
        const t = i / 6,
          z = -t * 2.1,
          w = 0.45 + 0.1 * sin(t * PI),
          h = 1.5 - 0.12 * sin(t * PI) - t * 0.22;
        pipe(
          M,
          Array.from({ length: 13 }, (_, j) => {
            const a = (j / 12 - 0.5) * 3.5;
            return [sin(a) * w, h - 0.5 + cos(a) * 0.44 - (abs(a) > 1.2 ? (abs(a) - 1.2) * 0.45 : 0), z, 0.05];
          }),
          7,
          plain,
          i % 2 ? '#f1ead9' : '#e3aa2c',
        );
      }
      pipe(
        M,
        [
          [0, 1.6, -2.05, 0.06],
          [0, 1.72, -2.3, 0.05],
          [0, 1.95, -2.4, 0.09],
          [0, 2.1, -2.36, 0.02],
        ],
        9,
        plain,
        '#e3aa2c',
      );
    });

export function life({ D, gy, scene, city, base, n, U: UU, stage }) {
  const crowd = city.crowd,
    F = D.fountain,
    sq = (k) => D.squares.find((s) => s[0] === k)[2],
    T = sq('Taylor Square'),
    LF = sq('Lafayette Square'),
    J = sq('Madison Square'),
    at = (u, v) => [u, gy(u, -v) + 0.02, -v],
    face = (a, b) => atan2(b[0] - a[0], -(b[1] - a[1])),
    G = new THREE.Group();
  scene.add(G);
  const R = (c, r, a) => [c[0] + cos(a) * r, c[1] + sin(a) * r],
    W = (skin, top, bottom, o = {}) => ({ skin, top, bottom, hat: 0, w: false, long: 0, dress: 0, cut: 0, ...o }),
    pal = ['#6b8fb0', '#e9e4d8', '#b5483b', '#d8a441', '#4c7a5d', '#8d6b9c', '#26282c', '#d98f6a', '#cfd8c8'],
    K = (i) => pal[(i * 5 + 2) % 9],
    BR = ['#7c4c30', '#55341f', '#a56c47', '#3f2618', '#8a5a3a'],
    EA = ['#e8c39c', '#e2b18c', '#d8a77c', '#efcfab'],
    SA = ['#a56c47', '#8a5a3a', '#c08a5c'],
    PA = ['#f0cdb0', '#e2b18c', '#edc3a2'],
    mix = (i) => [BR[0], PA[0], BR[1], EA[0], PA[1], BR[3], SA[0], PA[2]][i % 8],
    WH = '#efece3';
  const watch = (c, r, a0, a1, m, look = c) =>
    Array.from({ length: m }, (_, i) => {
      const a = a0 + ((a1 - a0) * (i + 0.5)) / m,
        p = R(c, r + (i % 3) * 0.9, a);
      return {
        p,
        y: face(p, look),
        c: ['bus1', 'lookout', 'talk1', 'bus2', 'laugh', 'photo', 'phone', 'drink'][(i * 3 + m) % 8],
        f: { skin: mix(i * 3 + m), top: K(i + m) },
      };
    });
  const sit = (c, r, a0, a1, m, look = c) =>
      watch(c, r, a0, a1, m, look).map((p, i) => ({ ...p, c: 'picnic' + (i % 2), f: { ...p.f, dress: 0 } })),
    S = [],
    add = (s) => {
      S.push(s);
      return s;
    },
    st = stage ? [stage[0], -stage[2]] : [50, -403];
  // ---- the bandshell
  const band = (u, v) => [st[0] + u, st[1] + v];
  add({
    id: 'jazz',
    view: [st[0] - 4, st[1] - 25, st[0], st[1]],
    name: 'Jazz at the bandshell',
    kind: 'black',
    at: [st[0], st[1] - 9],
    days: [5, 6, 0],
    h: [17, 22.5],
    months: null,
    music: 'jazz',
    join: 'charles',
    stage: stage?.[1],
    text: 'A quintet and swing dancers. Savannah has a long jazz story: King Oliver, Louis Armstrong’s mentor, spent his last years here, and the free Savannah Jazz Festival fills this lawn every September. The players here are invented.',
    src: 'NPS, 64 Parishes, Savannah Jazz',
    set: [
      ['kit', band(0, 2.6), 0],
      ['bass', band(-2.9, 1.9), 0.2],
      ['mic', band(1.7, -0.9), PI],
      ['mic', band(-1, -0.9), PI],
    ],
    ppl: [
      { p: band(0, 3.3), y: 0, c: 'drums', f: W(BR[1], '#23262b', '#23262b'), on: 1, held: ['stick', 'stick'] },
      { p: band(-2.9, 2.35), y: 0.2, c: 'violin', f: W(BR[3], '#6e1f27', '#1b1d20'), on: 1 },
      { p: band(-1, 0), y: 0, c: 'horn', f: W(BR[0], '#23262b', '#23262b', { hat: 1 }), on: 1, held: ['trumpet'] },
      { p: band(0.6, 0.3), y: 0, c: 'horn', f: W(PA[1], '#31455c', '#1b1d20'), on: 1, held: ['sax'] },
      { p: band(1.9, 0), y: 0, c: 'talk2', f: W(BR[2], '#c49a3c', '#c49a3c', { dress: 1, long: 1, w: true }), on: 1 },
      ...[
        ['charles', 'charlesf'],
        ['salsa1', 'salsa2'],
        ['charlesf', 'charles'],
      ].flatMap(([a, b], i) => {
        const c = [st[0] - 5 + i * 5, st[1] - 12.6];
        return [
          { p: [c[0] - 0.55, c[1]], y: PI / 2, c: a, f: { skin: mix(i * 2), top: K(i), dress: 0 } },
          { p: [c[0] + 0.55, c[1]], y: -PI / 2, c: b, f: { skin: mix(i * 2 + 1), top: K(i + 4), dress: 1, long: 1, w: true } },
        ];
      }),
      ...sit([st[0], st[1]], 19, PI + 0.7, T2 - 0.7, 14),
      ...watch([st[0], st[1]], 23, PI + 0.7, T2 - 0.7, 8),
    ],
  });
  // ---- Gullah Geechee
  add({
    id: 'shout',
    name: 'Ring shout, Taylor Square',
    kind: 'black',
    at: [T[0], T[1] + 9.5],
    days: [6],
    h: [11, 15],
    months: null,
    always: 2,
    music: 'shout',
    text: 'The ring shout is probably the oldest African American performance tradition still alive in North America, kept by Gullah Geechee people on this coast. The ring moves counter-clockwise, the feet never cross, hands clap, and a seated stick-man beats time with a broom handle. The Geechee Gullah Ring Shouters performed at this square’s dedication in February 2024. This scene is a respectful sketch, not a recording of them, and the dances should be learned from those who keep them.',
    src: 'New Georgia Encyclopedia, The Current GA',
    set: [['chair', [T[0] - 0.4, T[1] + 9.5], PI / 2]],
    step(s, t) {
      const c = [T[0] + 1.2, T[1] + 9.5];
      for (const p of s.ppl)
        if (p.ring != null) {
          const a = p.ring + t * 0.3;
          p.p = R(c, 2.5, a);
          p.y = atan2(-sin(a), -cos(a));
          p.ph = (t * 0.75 + p.ring) * 3.6;
        }
    },
    ppl: [
      ...Array.from({ length: 9 }, (_, i) => ({
        ring: (i / 9) * T2,
        p: [T[0], T[1] + 9.5],
        y: 0,
        c: i % 3 ? 'slow' : 'old',
        walk: 1,
        f:
          i % 3 === 1
            ? W(BR[i % 5], WH, '#3a3f45', { hat: 0 })
            : W(BR[i % 5], i % 2 ? WH : '#7b93b5', WH, { dress: 1, hat: 2, long: 0, w: true }),
      })),
      { p: [T[0] - 0.4, T[1] + 9.5], y: PI / 2, c: 'sit2', f: W(BR[1], WH, '#33373d'), held: ['broom'], tap: 1 },
      { p: [T[0] - 0.9, T[1] + 10.9], y: 2, c: 'shout', f: W(BR[3], '#7b93b5', '#33373d') },
      { p: [T[0] - 0.9, T[1] + 8.1], y: 1.2, c: 'shout', f: W(BR[0], WH, WH, { dress: 1, hat: 2, w: true }) },
      ...watch([T[0] + 1.2, T[1] + 9.5], 6, -0.4, 2.6, 7),
    ],
  });
  const bk = [F[0] - 15, F[1] + 9.5];
  add({
    id: 'basket',
    name: 'Sweetgrass basket weaver',
    kind: 'black',
    at: bk,
    days: null,
    h: [9.5, 18.5],
    months: null,
    text: 'Coiled baskets of sweetgrass, palmetto and pine needle came to this coast with enslaved West Africans, who made them to winnow rice. Gullah Geechee families still pass the stitch down, and weavers sell in Savannah today. The patterns here are only a sketch.',
    src: 'Savannah.com, The Henry Ford',
    set: [
      ['chair', [bk[0], bk[1] + 0.3], 0.5],
      ['weave', [bk[0] + 0.42, bk[1] - 0.8], 0.5],
    ],
    ppl: [
      {
        p: [bk[0], bk[1] + 0.3],
        y: 0.5,
        c: 'sit1',
        f: W(BR[1], '#7b93b5', '#4a5f7d', { hat: 2, w: true, cut: 0 }),
        held: ['basket'],
        lift: 0,
      },
      { p: [bk[0] + 1.5, bk[1] - 2.1], y: PI + 0.55, c: 'talk1', f: W(PA[0], K(3), K(6)) },
    ],
  });
  const rs = [F[0] + 14, F[1] - 12];
  add({
    id: 'rose',
    name: 'Palmetto roses',
    kind: 'black',
    at: rs,
    days: null,
    h: [10, 19.5],
    months: null,
    text: 'A street artist folds roses from palmetto fronds, a familiar sight in Savannah’s squares.',
    src: 'GypsyNester',
    set: [['bags', [rs[0] + 0.7, rs[1] + 0.3], 0]],
    ppl: [{ p: rs, y: -2.2, c: 'talk2', f: W(BR[0], '#d8a441', '#33373d', { hat: 1 }), held: ['roses'] }],
  });
  // ---- fountain
  const vl = [F[0] + 6, F[1] + 14.2];
  add({
    id: 'violin',
    view: [vl[0] - 2.8, vl[1] - 5.5, vl[0], vl[1]],
    name: 'Fountain violinist',
    kind: 'all',
    at: vl,
    days: null,
    h: [10.5, 20.5],
    months: null,
    music: 'violin',
    text: 'Buskers play around the fountain on most fine days.',
    src: 'My own staging',
    set: [['case', [vl[0] + 0.3, vl[1] - 1.1], 2.6]],
    ppl: [
      {
        p: vl,
        y: face(vl, F),
        c: 'violin',
        f: W(EA[1], '#23262b', '#23262b', { long: 1, w: true, hair: '#15100e' }),
        held: ['violin', 'bow'],
      },
      { p: [vl[0] - 2.2, vl[1] - 1.6], y: face([vl[0] - 2.2, vl[1] - 1.6], vl), c: 'bus2', f: { skin: mix(1) } },
      { p: [vl[0] - 1.5, vl[1] - 2.2], y: face([vl[0] - 1.5, vl[1] - 2.2], vl), c: 'laugh', f: { skin: mix(2) } },
    ],
  });
  const wd = [F[0] - 5, F[1] - 13.4];
  add({
    id: 'wedding',
    view: [wd[0] - 2, wd[1] - 8, F[0], F[1]],
    name: 'Wedding at the fountain',
    kind: 'all',
    at: wd,
    days: [6, 0],
    h: [16, 19.6],
    months: null,
    text: 'The fountain is a favorite place to marry. Couples book the park with the city.',
    src: 'City of Savannah',
    set: [['arch', wd, face(wd, [wd[0], wd[1] - 5])]],
    ppl: [
      {
        p: [wd[0] - 0.4, wd[1] - 0.5],
        y: PI / 2,
        c: 'talk1',
        f: W(BR[2], '#f7f4ec', '#f7f4ec', { dress: 1, long: 1, w: true, cut: 0 }),
      },
      { p: [wd[0] + 0.45, wd[1] - 0.5], y: -PI / 2, c: 'bus1', f: W(PA[0], '#1c2129', '#1c2129', { cut: 0 }) },
      { p: [wd[0] - 0.2, wd[1] - 4.2], y: PI * 0, c: 'photo', f: W(EA[0], '#31455c', '#23262b') },
      ...watch(wd, 5, PI + 0.5, T2 - 0.5, 9),
    ],
  });
  const fg = add({
    id: 'green',
    name: 'Greening of the fountain',
    kind: 'white',
    at: [F[0] + 2, F[1] + 15],
    days: null,
    h: [8, 23],
    months: [3],
    music: 'fiddle',
    join: 'happy',
    text: 'Savannah has marched on St. Patrick’s Day since 1824. A few days before, the city dyes this fountain and the one in Lafayette Square green. Irish laborers came in numbers in the 1830s to build canals and the Central of Georgia Railway.',
    src: 'City of Savannah, Savannah.com',
    set: [],
    ppl: [
      {
        p: R(F, 14, 1.35),
        y: face(R(F, 14, 1.35), R(F, 20, 1.35)),
        c: 'violin',
        f: W(PA[2], '#2f7a48', '#33373d', { hat: 1 }),
        held: ['violin', 'bow'],
      },
      ...Array.from({ length: 22 }, (_, i) => {
        const p = R(F, 13 + (i % 3) * 1.4, (i / 22) * T2 + 0.1);
        return {
          p,
          y: face(p, i % 4 ? F : R(F, 25, i)),
          c: ['wave', 'drink', 'talk1', 'laugh', 'photo', 'happyD', 'bus1'][i % 7],
          f: { skin: mix(i), top: ['#2f7a48', '#3f9a5c', '#1f5a38', '#e9e6da'][i % 4], hat: i % 5 === 0 ? 2 : 0 },
        };
      }),
    ],
  });
  // ---- Asian communities
  const tc = [-52, -300];
  add({
    id: 'taichi',
    name: 'Morning tai chi',
    kind: 'asian',
    at: tc,
    days: [6, 0, 3],
    h: [6.8, 10],
    months: null,
    text: 'Savannah’s Chinese community goes back to 1889, when Robert Chung Chan arrived. By 1900 Chinese families ran about fifteen hand laundries, one of them his on Broughton Street. The community’s own club has had a tai chi group and a Chinese school. This class is invented.',
    src: 'Connect Savannah, Georgia Historical Society',
    join: 'taichi',
    ppl: Array.from({ length: 12 }, (_, i) => ({
      p: [tc[0] - 4 + (i % 4) * 2.4 + (i > 3 && i < 8 ? 0.8 : 0), tc[1] - 3 + floor(i / 4) * 2.3],
      y: PI / 2 + PI / 2,
      c: 'taichi',
      sync: 1,
      f: W(i % 3 === 2 ? mix(i) : EA[i % 4], ['#f1ede2', '#c3352c', '#33485c'][i % 3], ['#f1ede2', '#23262b'][i % 2], {
        hair: i % 4 === 1 ? '#c8c5c0' : '#17110e',
      }),
    })),
  });
  const af = [48, -470];
  add({
    id: 'asia',
    view: [af[0] - 3, af[1] - 13.5, af[0], af[1] + 3],
    name: 'Asian Festival, lion dance',
    kind: 'asian',
    at: af,
    days: null,
    h: [11, 18],
    months: [6],
    music: 'lion',
    text: 'Chinese, Filipino, Vietnamese, Korean, Indian, Thai, Indonesian and Pacific Island groups have shared one stage at the Savannah Asian Festival, with lion dancers, drummers, dance, food and martial arts. The real one was held indoors at the Civic Center, just north of this map. It is staged on the park lawn here.',
    src: 'Connect Savannah, Savannah Tribune',
    set: [
      ['drum', [af[0] - 5, af[1] + 3], 0],
      ['drum', [af[0] - 3.6, af[1] + 3.6], 0],
      ['drum', [af[0] + 5, af[1] + 3], 0],
    ],
    step(s, t) {
      for (const l of [0, 1]) {
        const a = (l ? -1 : 1) * t * 0.55 + l * PI,
          r = 3.4 + sin(t * 0.8 + l) * 0.8,
          q = R(af, r, a),
          dy = l ? -1 : 1,
          h = atan2(-sin(a) * dy, -cos(a) * dy);
        s.lions[l] = { p: q, y: h + sin(t * 1.7 + l) * 0.35, h: 0.12 + 0.22 * max(0, sin(t * 2.6 + l)), n: sin(t * 5 + l) };
        const f = s.ppl[l * 2],
          b = s.ppl[l * 2 + 1],
          y = s.lions[l].y;
        f.p = [q[0] + sin(y) * -0.15, q[1] + cos(y) * 0.15];
        f.y = b.y = y;
        b.p = [q[0] - sin(y) * 1.7, q[1] + cos(y) * 1.7];
        f.ph = b.ph = t * 9 + l;
      }
    },
    lions: [],
    ppl: [
      ...Array.from({ length: 4 }, (_, i) => ({
        p: af,
        y: 0,
        c: i % 2 ? 'jog' : 'lavish',
        walk: 1,
        f: W(EA[i], '#c3261f', '#e3aa2c', { cut: 0, hair: '#17110e' }),
      })),
      ...[
        [-5, 3.8],
        [-3.6, 4.4],
        [5, 3.8],
      ].map(([u, v], i) => ({
        p: [af[0] + u, af[1] + v],
        y: 0,
        c: 'drums',
        f: W(EA[i], '#23262b', '#23262b', { hair: '#17110e' }),
        held: ['stick', 'stick'],
      })),
      ...[-2.2, 0, 2.2].map((u, i) => ({
        p: [af[0] + u, af[1] + 6.4],
        y: 0,
        c: 'indian',
        sync: 1,
        f: W(SA[i], ['#d9822b', '#8f2160', '#1f7a72'][i], ['#e3b13c', '#e3b13c', '#c9422f'][i], {
          dress: 1,
          long: 1,
          w: true,
          hair: '#17110e',
        }),
      })),
      ...[-6.5, 6.5].map((u, i) => ({
        p: [af[0] + u, af[1] + 6],
        y: 0,
        c: 'danceF',
        f: W(EA[i + 1], ['#e59ab0', '#79a7c9'][i], '#f1ede2', { dress: 1, long: 1, w: true, hair: '#17110e' }),
        held: ['fan'],
      })),
      ...sit(af, 8.6, PI + 0.3, T2 - 0.3, 14),
      ...watch(af, 11.6, PI + 0.2, T2 - 0.2, 12),
    ],
  });
  // ---- church mornings, outside the doors
  for (const [id, nm, p, look, k] of [
    ['cath', 'After Mass at the cathedral', [240, 313], [250, 313], 1],
    ['wes', 'Sunday at Wesley Monumental', [188, -36], [180, -26], 2],
  ])
    add({
      id,
      name: nm,
      kind: 'all',
      at: p,
      days: [0],
      h: [9.5, 13],
      months: null,
      bells: 1,
      text: 'Sunday clothes, church hats and a long goodbye on the steps. In many Black Savannah churches the hat is part of the worship. The city’s First African Baptist, founded in the 1770s, is among the oldest Black congregations in the country and stands a few blocks north of this map.',
      src: 'First African Baptist Church, SAH Archipedia',
      ppl: Array.from({ length: 14 }, (_, i) => {
        const g = floor(i / 3),
          c = [p[0] + ((g % 3) - 1) * 1.6 * (k === 1 ? 0.8 : 2), p[1] + (g - 2) * 2.5 * (k === 1 ? 1 : 0.5)],
          q = R(c, 0.75, ((i % 3) / 3) * T2 + g);
        return {
          p: q,
          y: face(q, c),
          c: ['talk1', 'laugh', 'talk2', 'bus2', 'wave'][i % 5],
          f:
            i % 2
              ? W(
                  mix(i),
                  ['#8c2f4a', '#e3c24b', '#5f7fb0', '#efece3', '#6d4b8a', '#d97b5a', '#3f7a62'][floor(i / 2)],
                  '#efece3',
                  { dress: 1, hat: i % 4 === 1 ? 2 : 0, w: true, cut: 0 },
                )
              : W(
                  mix(i),
                  ['#2c3440', '#6b5a45', '#23262b', '#4a5a6a'][((i / 2) % 4) | 0],
                  ['#2c3440', '#6b5a45', '#23262b', '#4a5a6a'][((i / 2) % 4) | 0],
                  { cut: 0 },
                ),
        };
      }),
    });
  // ---- everyday park
  const fs = [-62, -560],
    fr = [
      [-70, -556],
      [-55, -565],
      [-62, -572],
    ];
  add({
    id: 'frisbee',
    name: 'Frisbee on the parade ground',
    kind: 'all',
    at: fs,
    days: null,
    h: [9, 20],
    months: null,
    text: 'This open half of the park was a military parade ground in the 1850s.',
    src: 'Wikipedia, City of Savannah',
    step(s, t) {
      const k = floor(t / 2.6),
        f = t / 2.6 - k,
        a = fr[k % 3],
        b = fr[(k + 1) % 3],
        e = min(1, f * 1.35);
      s.disc = [a[0] + (b[0] - a[0]) * e, 1.25 + sin(e * PI) * 2.6, a[1] + (b[1] - a[1]) * e, t * 14];
    },
    ppl: fr.map((p, i) => ({ p, y: face(p, fs), c: 'frisbee', f: { skin: mix(i * 3), cut: 1 } })),
  });
  const yo = [40, -520];
  add({
    id: 'yoga',
    name: 'Yoga on the lawn',
    kind: 'all',
    at: yo,
    days: [6, 0, 2, 4],
    h: [7, 10.5],
    months: null,
    join: 'yoga',
    text: 'An outdoor class. Two fields away the Savannah Shamrocks play rugby.',
    src: 'OpenStreetMap',
    set: Array.from({ length: 10 }, (_, i) => ['rug', [yo[0] - 5 + (i % 5) * 2.5, yo[1] - floor(i / 5) * 2.6], 0]),
    ppl: Array.from({ length: 10 }, (_, i) => ({
      p: [yo[0] - 5 + (i % 5) * 2.5, yo[1] - floor(i / 5) * 2.6],
      y: PI / 2,
      c: 'yoga',
      sync: 1,
      f: { skin: mix(i), cut: 0, dress: 0 },
    })),
  });
  const bb = [-41.4, -697];
  add({
    id: 'ball',
    name: 'Pickup game',
    kind: 'all',
    at: bb,
    days: null,
    h: [9, 22.5],
    months: null,
    text: 'Two courts with lights, at the southwest corner of the park.',
    src: 'OpenStreetMap',
    ppl: [
      { p: [-41.2, -692.2], y: PI, c: 'shoot', f: W(BR[1], '#b5483b', '#23262b', { cut: 1 }), held: ['ball'] },
      { p: [-43.6, -694], y: 0.5, c: 'dribble', f: W(BR[0], '#e9e4d8', '#31455c', { cut: 1 }), held: ['ball'], bounce: 1 },
      { p: [-39.2, -693.4], y: -0.6, c: 'bus1', f: W(PA[0], '#4c7a5d', '#23262b', { cut: 1 }) },
      { p: [-58, -704], y: PI, c: 'dribble', f: W(EA[0], '#31455c', '#23262b', { cut: 1 }), held: ['ball'], bounce: 1 },
      { p: [-60.3, -701], y: PI, c: 'stretch', f: W(BR[2], '#d8a441', '#23262b', { cut: 1 }) },
    ],
  });
  add({
    id: 'market',
    view: [-7.6, -629, -7.6, -660],
    name: 'Forsyth Farmers’ Market',
    kind: 'all',
    at: [-7.6, -650],
    days: [6],
    h: [8.6, 13.2],
    months: null,
    text: 'Saturdays from 9 to 1 at the south end of the park, nearly all year. The real market has local growers, bakers and cooks. These stalls are generic.',
    src: 'GoSouth Savannah, Savannah.com',
    market: 1,
    ppl: Array.from({ length: 34 }, (_, i) => {
      const s = i % 2 ? 1 : -1,
        k = floor(i / 2),
        v = -634 - (k % 10) * 4.1,
        sell = i < 20;
      const p = sell ? [-7.6 + s * 8.9, v + 0.3] : [-7.6 + s * (4.6 + (i % 3) * 0.6), v - 1.2 + (i % 5) * 0.5];
      return {
        p,
        y: sell ? (-s * PI) / 2 : (s * PI) / 2,
        c: sell ? ['talk1', 'bus1', 'wave', 'talk2'][i % 4] : ['talk2', 'phone', 'bus2', 'drink', 'laugh'][i % 5],
        f: { skin: mix(i + 1) },
        held: !sell && i % 5 === 1 ? ['phone'] : !sell && i % 5 === 3 ? ['cup'] : null,
      };
    }),
  });
  add({
    id: 'ghost',
    name: 'Ghost tour',
    kind: 'white',
    at: [0, -22],
    days: null,
    h: [20, 23.5],
    months: null,
    text: 'Walking tours tell the city’s darker stories after sunset, and Mercer House on this square is a regular stop. This group is invented and its guide keeps to the true ones.',
    src: 'My own staging',
    step(s, t) {
      const Q = [
          [21, 21],
          [-21, 21],
          [-21, -21],
          [21, -21],
        ],
        len = 168,
        at2 = (d) => {
          d = ((d % len) + len) % len;
          const i = floor(d / 42),
            f = d / 42 - i,
            a = Q[i],
            b = Q[(i + 1) % 4];
          return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, atan2(b[0] - a[0], -(b[1] - a[1]))];
        };
      {
        const q = at2(t * 0.8);
        s.at = [q[0], q[1]];
      }
      s.ppl.forEach((p, i) => {
        const q = at2(t * 0.8 - (i ? 1.6 + floor((i + 1) / 2) * 1 : 0)),
          o = i ? (i % 2 ? 0.55 : -0.55) : 0;
        p.p = [q[0] + cos(q[2]) * o, q[1] + sin(q[2]) * o];
        p.y += atan2(sin(q[2] - p.y), cos(q[2] - p.y)) * 0.1;
        p.ph = ((t * 0.8) / 1.3) * T2 + i;
      });
    },
    ppl: Array.from({ length: 9 }, (_, i) => ({
      p: [21, 21],
      y: 0,
      c: ['walk1', 'walk2', 'walk3', 'walk4'][i % 4],
      walk: 1,
      f: i ? { skin: mix(i) } : W(BR[2], '#1b1d20', '#1b1d20', { dress: 0, hat: 1 }),
      held: i ? null : ['lantern'],
    })),
  });
  const sl = [28, -371];
  add({
    id: 'salsa',
    name: 'Salsa by the café',
    kind: 'all',
    at: [84, -346],
    days: [5, 6],
    h: [19, 23.5],
    months: null,
    music: 'salsa',
    join: 'salsa1',
    text: 'A dance night on the pavement, staged by me. The steps are real motion capture of social salsa.',
    src: 'Carnegie Mellon motion library',
    set: [['bulbs', [83.6, -347.4], 0]],
    ppl: Array.from({ length: 10 }, (_, i) => {
      const k = floor(i / 2),
        c = [84 - 4 + (k % 3) * 3.6, -346 - floor(k / 3) * 3];
      return {
        p: [c[0] + (i % 2 ? 0.5 : -0.5), c[1]],
        y: i % 2 ? -PI / 2 : PI / 2,
        c: i % 2 ? 'salsa2' : 'salsa1',
        f: i % 2 ? { skin: mix(i + 2), top: K(i), dress: 1, long: 1, w: true } : { skin: mix(i), top: K(i + 3), dress: 0 },
      };
    }),
  });
  for (const [i, p] of [
    [-30, -545],
    [25, -450],
    [52, -560],
    [-72, -430],
  ].entries())
    add({
      id: 'pic' + i,
      name: 'Picnic',
      kind: 'all',
      at: p,
      days: null,
      h: [11, 19.7],
      months: null,
      quiet: 1,
      text: 'Saturday on the grass.',
      src: '',
      set: [['picnic', p, i]],
      ppl: [0, 1, 2].slice(0, 2 + (i % 2)).map((k) => {
        const q = R(p, 0.75, k * 2.1 + i);
        return { p: q, y: face(q, p), c: 'picnic' + (k % 2), f: { skin: mix(k * 2 + i * 3), dress: 0 } };
      }),
    });
  // which music, where: quiet scenes stay silent
  const inst0 = (k) => {
      const o = inst(mk(SET[k]), [[0, -50, 0, 0]]);
      return o;
    },
    props = {},
    byKind = {};
  for (const s of S) for (const [k, p, r] of s.set || []) (byKind[k] = byKind[k] || []).push([s, p, r]);
  for (const k in byKind) {
    const l = byKind[k],
      o = inst(
        mk(SET[k]),
        l.map(([s, p, r]) => {
          const q = at(...p);
          return [q[0], s.stage && hypot(p[0] - st[0], p[1] - st[1]) < 5 ? s.stage : q[1], q[2], r];
        }),
      );
    o.userData.M = l.map((_, i) => {
      const m = new THREE.Matrix4();
      o.getMatrixAt(i, m);
      return m;
    });
    props[k] = o;
    G.add(o);
  }
  const HN = 20,
    held = {};
  for (const k in HELD) {
    const o = inst(
      HELD[k](),
      Array.from({ length: HN }, () => [0, -60, 0, 0]),
      k !== 'bow',
    );
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    o.count = 0;
    held[k] = o;
    G.add(o);
  }
  const lh = inst(lion(), [
      [0, -60, 0],
      [0, -60, 0],
    ]),
    lb = inst(cloth(), [
      [0, -60, 0],
      [0, -60, 0],
    ]);
  lh.count = lb.count = 0;
  G.add(lh, lb);
  const mkt = market(D, gy);
  mkt.visible = false;
  G.add(mkt);
  const free = Array.from({ length: n }, (_, i) => base + n - 1 - i),
    Z = new THREE.Matrix4().makeTranslation(0, -80, 0),
    M4 = new THREE.Matrix4(),
    q0 = new THREE.Quaternion(),
    v0 = new THREE.Vector3(),
    v1 = new THREE.Vector3(),
    v2 = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1),
    up = new THREE.Vector3(0, 1, 0),
    H1 = [0, 0, 0],
    H2 = [0, 0, 0],
    H3 = [0, 0, 0],
    BA = new THREE.Matrix4();
  for (let i = 0; i < n; i++) crowd.set(base + i, 0, -60, 0, 0, 0, 0, 0, 0);
  const due = (s, c) =>
    (s.months ? s.months.includes(c.month) : 1) &&
    (!s.days || s.days.includes(c.day) || s.always === c.month) &&
    c.hour >= s.h[0] &&
    c.hour < s.h[1];
  const off = (s) => {
      for (const p of s.ppl)
        if (p.i != null) {
          crowd.set(p.i, 0, -60, 0, 0, 0, 0, 0, 0);
          free.push(p.i);
          p.i = null;
        }
      s.on = 0;
    },
    on = (s) => {
      if (free.length < s.ppl.length) return;
      for (const p of s.ppl) {
        p.i = free.pop();
        crowd.gait[p.i] = null;
        p.h = crowd.dress(p.i, p.f || {});
      }
      s.on = 1;
    };
  const aim = (k, i, a, b, tw = 0, back = 0) => {
      v0.set(...a);
      v1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      v2.crossVectors(up, v1);
      if (v2.lengthSq() < 0.001) v2.set(1, 0, 0);
      v2.normalize();
      BA.makeBasis(v2, new THREE.Vector3().crossVectors(v1, v2), v1);
      q0.setFromRotationMatrix(BA);
      if (tw) q0.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tw));
      if (back) v0.addScaledVector(v1, -back);
      held[k].setMatrixAt(i, M4.compose(v0, q0, one));
    },
    straight = (k, i, a, yaw, y = 0) => {
      held[k].setMatrixAt(i, M4.compose(v0.set(a[0], a[1] + y, a[2]), q0.setFromAxisAngle(up, yaw), one));
    };
  let t = 0,
    greenK = 0;
  const cal = { hour: 0, month: 0, day: 0 };
  const api = {
    S,
    due,
    cal,
    on: [],
    near: null,
    nearD: 99,
    DAY,
    MON,
    when: (s) =>
      (s.months ? s.months.map((m) => MON[m]).join(', ') + ', ' : '') +
      (s.days
        ? s.days.length > 3
          ? s.days.map((d) => DAY[d].slice(0, 3)).join(', ')
          : s.days
              .map((d) => DAY[d])
              .join(' and ')
              .replace(/ and (?=.* and )/, ', ')
        : s.months
          ? 'daily'
          : 'Every day') +
      (s.always ? ', and all ' + MON[s.always] : ''),
    held,
    clip: CL,
    step(dt, P, c, wet) {
      t += dt;
      Object.assign(cal, c);
      api.on.length = 0;
      let nr = null,
        nd = 1e9;
      const cnt = {};
      for (const k in held) cnt[k] = 0;
      let ln = 0;
      for (const s of S) {
        const d = hypot(s.at[0] - P.x, s.at[1] + P.z),
          live = due(s, c) && !(wet > 0.5);
        if (live && !s.on && d < 135) on(s);
        else if (
          s.on &&
          ((!live && d > 28) || (!live && wet > 0.5) || (!due(s, c) && d < 28 && (s.end = (s.end || 0) + dt) > 6) || d > 165)
        ) {
          off(s);
          s.end = 0;
        }
        s.live = live;
        if (live) api.on.push(s);
        if (live && !s.quiet && d < nd) {
          nd = d;
          nr = s;
        }
        if (!s.on) continue;
        s.step?.(s, t);
        const far = d > 60;
        for (const p of s.ppl) {
          const y = p.on && s.stage ? s.stage : gy(p.p[0], -p.p[1]) + 0.02,
            pose = p.c.startsWith('picnic')
              ? CL(p.c === 'picnic0' ? 'sit1' : 'sit3')
              : p.c === 'photo'
                ? 3
                : p.c === 'happyD'
                  ? CL('charles')
                  : CL(p.c),
            Y = p.c.startsWith('picnic') ? y - 0.44 : y;
          crowd.set(p.i, p.p[0], Y, -p.p[1], p.y, p.walk ? p.ph || 0 : 0, 0, pose, p.h, p.sync ? t : null);
          if (p.held && !far) {
            const k = p.held[0];
            if (cnt[k] >= HN) continue;
            crowd.hand(p.i, 1, H1);
            crowd.hand(p.i, 0, H2);
            if (k === 'violin') {
              crowd.hand(p.i, 2, H3);
              v1.set(H1[0] - H3[0], H1[1] - H3[1], H1[2] - H3[2]);
              aim('violin', cnt.violin++, H3, H1, 0, -0.02);
              if (cnt.bow < HN) {
                const m = [H3[0] + (H1[0] - H3[0]) * 0.45, H3[1] + (H1[1] - H3[1]) * 0.45 + 0.05, H3[2] + (H1[2] - H3[2]) * 0.45];
                aim('bow', cnt.bow++, H2, m);
              }
            } else if (k === 'trumpet' || k === 'sax') {
              crowd.hand(p.i, 3, H3);
              const f = [H3[0] + sin(p.y), H3[1] - (k === 'sax' ? 0 : 0.12), H3[2] + cos(p.y)];
              aim(k, cnt[k]++, H3, f);
            } else if (k === 'stick') {
              for (const [h, sd] of [
                [H1, 5],
                [H2, 4],
              ])
                if (cnt.stick < HN) {
                  crowd.hand(p.i, sd, H3);
                  aim('stick', cnt.stick++, h, [h[0] + (h[0] - H3[0]), h[1] + (h[1] - H3[1]) - 0.1, h[2] + (h[2] - H3[2])]);
                }
            } else if (k === 'ball') {
              if (p.bounce) {
                const b = abs(sin(t * 5.4 + p.i));
                straight(k, cnt[k]++, [H2[0], y + 0.12 + (H2[1] - y - 0.2) * b, H2[2]], t * 3);
              } else {
                const q = (t * 0.55 + p.i) % 2.2,
                  hx = [-41.4, 3.05 + y, 687.4];
                if (q < 1) straight(k, cnt[k]++, H2, 0, 0.1);
                else {
                  const e = min(1, (q - 1) / 0.9);
                  straight(
                    k,
                    cnt[k]++,
                    [H2[0] + (hx[0] - H2[0]) * e, H2[1] + (hx[1] - H2[1]) * e + sin(e * PI) * 1.9, H2[2] + (hx[2] - H2[2]) * e],
                    t * 6,
                  );
                }
              }
            } else if (k === 'phone' || k === 'fan') {
              crowd.hand(p.i, 4, H3);
              aim(k, cnt[k]++, H2, [H2[0] * 2 - H3[0], H2[1] * 2 - H3[1], H2[2] * 2 - H3[2]], k === 'phone' ? PI : 0);
            } else
              straight(
                k,
                cnt[k]++,
                p.tap ? [H2[0] + sin(p.y) * 0.12, H2[1] + abs(sin(t * 5.6)) * 0.12, H2[2] + cos(p.y) * 0.12] : H2,
                p.y,
              );
          }
        }
        if (s.disc && cnt.disc < HN) {
          const [x, y, v, a] = s.disc;
          straight('disc', cnt.disc++, [x, y + gy(x, -v), -v], a);
        }
        if (s.lions)
          for (const l of s.lions)
            if (l && ln < 2) {
              const y = gy(l.p[0], -l.p[1]) + l.h;
              lb.setMatrixAt(ln, M4.compose(v0.set(l.p[0], y - 0.02, -l.p[1]), q0.setFromAxisAngle(up, l.y), one));
              q0.setFromEuler(new THREE.Euler(l.n * 0.22 - 0.1, l.y + l.n * 0.2, l.n * 0.16, 'YXZ'));
              lh.setMatrixAt(ln++, M4.compose(v0.set(l.p[0] + sin(l.y) * 0.28, y + 1.52, -l.p[1] + cos(l.y) * 0.28), q0, one));
            }
      }
      extra?.(cnt, H1, H2, H3, aim, straight);
      for (const k in held) {
        held[k].count = cnt[k];
        held[k].visible = cnt[k] > 0;
        held[k].instanceMatrix.needsUpdate = true;
      }
      lh.count = lb.count = ln;
      lh.instanceMatrix.needsUpdate = lb.instanceMatrix.needsUpdate = true;
      mkt.visible = S.find((s) => s.market).live && !!1;
      if ((api.pT = (api.pT || 0) - dt) < 0) {
        api.pT = 0.5;
        for (const k in props) {
          const o = props[k];
          let j = 0;
          byKind[k].forEach(([s], i) => {
            if (s.on) o.setMatrixAt(j++, o.userData.M[i]);
          });
          o.count = j;
          o.visible = j > 0;
          o.instanceMatrix.needsUpdate = true;
        }
      }
      api.near = nr;
      api.nearD = nd;
      return nr;
    },
    onExtra(f) {
      extra = f;
    },
  };
  let extra = null;
  return api;
}

export const _T = { SET, HELD, lion, cloth };

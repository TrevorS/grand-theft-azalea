// Forsyth Park's garden, playgrounds, bandshell, courts and splash pad, and the furniture of the squares.
// Places and sizes come from OpenStreetMap and the 2019 laser survey. Where neither shows an item, it is set by its written description.
import * as THREE from 'three';
import { MAT, Mesh, HI, col, frame, box, bar, column, railing, lathe } from './arch.js';
import { sheet, turn, pipe } from './props.js';
import { put, square, basin } from './statuary.js';
import { U, patch, NOISE, archMesh, inst, spray } from './world.js';
import { RTU, LIBA } from './rt.js';
const { sin, cos, PI, min, max, abs, hypot, atan2, sqrt } = Math,
  T2 = PI * 2,
  { stone, paint, iron, wood, brick, stucco, copper, plain, slate, glass } = MAT,
  LAT = 20,
  LAMP = 19,
  LEAF = 18,
  lerp = (a, b, t) => a + (b - a) * t;
const F0 = frame(0, 0, 0, 'S'),
  mk = (f) => {
    const M = new Mesh();
    M.id = 2045;
    M.base = 0;
    f(M);
    return M;
  },
  B = (M, x0, x1, y0, y1, z0, z1, m, c) => box(M, F0, min(x0, x1), max(x0, x1), y0, y1, min(z0, z1), max(z0, z1), m, c, true),
  L = (M, p, q, w, m, c) => bar(M, F0, p, q, w, m, c),
  ring = (M, c, r, w, ax, m, k, n = 24) =>
    pipe(
      M,
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * T2;
        return ax === 'x'
          ? [c[0], c[1] + sin(a) * r, c[2] + cos(a) * r, w]
          : ax === 'z'
            ? [c[0] + cos(a) * r, c[1] + sin(a) * r, c[2], w]
            : [c[0] + cos(a) * r, c[1], c[2] + sin(a) * r, w];
      }),
      6,
      m,
      k,
    );

// painted surfaces draped on the ground: courts, playground rubber, splash pad, parking bays
function decal(gy, u0, v0, u1, v1, draw, res = 12, y = 0.03, rough = 0.85) {
  const w = u1 - u0,
    h = v1 - v0,
    c = document.createElement('canvas');
  c.width = min(2048, Math.round(w * res));
  c.height = min(2048, Math.round(h * res));
  const x = c.getContext('2d');
  x.scale(c.width / w, c.height / h);
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const nx = Math.ceil(w / 3),
    nz = Math.ceil(h / 3),
    g = new THREE.PlaneGeometry(w, h, nx, nz);
  g.rotateX(-PI / 2);
  g.translate((u0 + u1) / 2, 0, -(v0 + v1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, gy(p.getX(i), p.getZ(i)) + y);
  const m = patch(
    new THREE.MeshStandardMaterial({
      map: t,
      transparent: true,
      roughness: rough,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      userData: { k: 'decal' },
    }),
    (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vW;uniform float uWet,uXray;`)
        .replace(
          '#include <map_fragment>',
          '#include <map_fragment>\ndiffuseColor.rgb*=.82+.3*fb(vW.xz*.7)-.12*smoothstep(.6,.8,fb(vW.xz*3.));diffuseColor.rgb*=.94+.12*vn(vW.xz*170.);diffuseColor.rgb*=1.-.35*uWet;diffuseColor.a*=1.-uXray;',
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=mix(roughness,.25,uWet*smoothstep(.4,.7,fb(vW.xz*.3)));',
        );
    },
  );
  const o = new THREE.Mesh(g, m);
  o.receiveShadow = true;
  o.renderOrder = 2;
  return o;
}
const line = (x, w, c, ...P) => {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.beginPath();
    P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    x.stroke();
  },
  blob = (x, a, b, r, c) => {
    x.fillStyle = c;
    x.beginPath();
    x.arc(a, b, r, 0, 7);
    x.fill();
  };
const mesh = (M, F, p0, p1, h, y = 0) => {
  const w = hypot(p1[0] - p0[0], p1[1] - p0[1]),
    n = Math.ceil(w / 3);
  M.poly(
    [
      [p0[0], y, p0[1]],
      [p1[0], y, p1[1]],
      [p1[0], y + h, p1[1]],
      [p0[0], y + h, p0[1]],
    ],
    [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ],
    MAT.rail,
    col(F),
  );
};

// lamp posts down both sides of the main walk and around the fountain, stepped clear of the oaks
export const WALK_LAMPS = [
  [-8.6, -152],
  [4.0, -152],
  [-8.4, -176],
  [4.2, -176],
  [-8.3, -204],
  [4.3, -204],
  [-8.7, -282],
  [3.9, -282],
  [-9.2, -308],
  [3.4, -308],
  [-9.6, -334],
  [3.0, -332],
  [-10.1, -360],
  [2.5, -358],
  [-10.5, -386],
  [2.1, -386],
  [-10.8, -410],
  [1.8, -412],
  [-11.2, -438],
  [1.4, -438],
  [-11.5, -466],
  [1.1, -464],
  [-11.8, -490],
  [0.8, -490],
  [-12.2, -516],
  [0.4, -516],
  [-12.5, -542],
  [0.1, -542],
  [-12.9, -568],
  [-0.3, -568],
  [-13.3, -594],
  [-0.7, -594],
  [-13.6, -620],
  [-1.0, -620],
  [-14.0, -646],
  [-1.4, -646],
  [-14.3, -672],
  [-1.7, -672],
  [-14.7, -698],
  [-2.1, -698],
  [-15.0, -724],
  [-2.4, -724],
  [18.7, -247.3],
  [8.5, -229.5],
  [-12.0, -229.5],
  [-22.3, -247.3],
  [-12.1, -265.1],
  [8.5, -265.1],
];
export const POI = []; // things to read about: [u, v, reach, title, text, sources, 'group']
export function park(D, S, gy, boxes, duo) {
  const out = [],
    solid = (x0, z0, x1, z1, h = 1) => boxes.push([min(x0, x1), min(z0, z1), max(x0, x1), max(z0, z1), 2045, h]),
    g = (u, v) => gy(u, -v);
  const add = (u, v, M, cast) => {
    const o = archMesh(M, cast);
    o.position.set(u, g(u, v), -v);
    out.push(o);
    return o;
  };

  // ---- Fragrant Garden: old dummy fort walls (3.9 m by laser), iron gates, trellis on two sides, raised beds round a pool
  {
    const u0 = -69.6,
      u1 = -44.6,
      v0 = -386.6,
      v1 = -366.4,
      cu = -57.2,
      cv = -376.6,
      H = 3.75,
      y = g(cu, cv);
    const M = mk((M) => {
      const W = '#b9ab92',
        C = '#a4977f',
        wallX = (a, b, z, s) => {
          B(M, a, b, 0, H, z - 0.22, z + 0.22, stucco, W);
          B(M, a - 0.06, b + 0.06, H, H + 0.16, z - 0.32, z + 0.32, stone, C);
          B(M, a, b, 0, 0.45, z - 0.28, z + 0.28, stone, C);
        },
        wallZ = (a, b, x) => {
          B(M, x - 0.22, x + 0.22, 0, H, a, b, stucco, W);
          B(M, x - 0.32, x + 0.32, H, H + 0.16, a - 0.06, b + 0.06, stone, C);
          B(M, x - 0.28, x + 0.28, 0, 0.45, a, b, stone, C);
        };
      const X0 = u0 - cu,
        X1 = u1 - cu,
        Z0 = -(v1 - cv),
        Z1 = -(v0 - cv);
      wallX(X0, X1, Z1);
      wallX(X0, -1.4, Z0);
      wallX(1.4, X1, Z0); // window bays with iron grilles on the long west and east walls
      for (const x of [X0, X1]) {
        const n = 5,
          s = (Z1 - Z0) / n;
        for (let i = 0; i < n; i++) {
          const a = Z0 + s * i,
            m = a + s / 2;
          if (i % 2) {
            wallZ(a, m - 0.8, x);
            wallZ(m + 0.8, a + s, x);
            B(M, x - 0.22, x + 0.22, 0, 1, m - 0.8, m + 0.8, stucco, W);
            B(M, x - 0.22, x + 0.22, 2.9, H, m - 0.8, m + 0.8, stucco, W);
            B(M, x - 0.32, x + 0.32, H, H + 0.16, m - 0.8, m + 0.8, stone, C);
            for (let k = -3; k <= 3; k++) L(M, [x, 1, m + k * 0.22], [x, 2.9, m + k * 0.22], 0.035, iron, '#23231f');
            for (const h of [1.35, 2.55]) L(M, [x, h, m - 0.8], [x, h, m + 0.8], 0.03, iron, '#23231f');
            ring(M, [x, 1.95, m], 0.38, 0.02, 'x', iron, '#23231f', 20);
          } else wallZ(a, a + s, x);
        }
      }
      for (const [z, w] of [[Z0, 1.4]]) {
        for (const s of [-1, 1]) {
          B(M, s * w - 0.34, s * w + 0.34, 0, H + 0.2, z - 0.34, z + 0.34, stucco, W);
          B(M, s * w - 0.42, s * w + 0.42, H + 0.2, H + 0.38, z - 0.42, z + 0.42, stone, C);
          turn(
            M,
            s * w,
            H + 0.38,
            z,
            [
              [0.2, 0],
              [0.12, 0.06],
              [0.12, 0.1],
              [0.24, 0.22],
              [0.27, 0.36],
              [0.22, 0.5],
              [0.08, 0.6],
              [0.001, 0.66],
            ],
            20,
            stone,
            C,
          ); // gate leaf, swung open
          for (let k = 0; k <= 7; k++) {
            const t = k / 7,
              x = s * (w - 0.34) - s * 0.15 * t,
              d = -t * (w - 0.4),
              h = 2 + 0.55 * sin((t * PI) / 2 + 0.4);
            L(M, [x, 0.1, z + d], [x, h, z + d], 0.03, iron, '#23231f');
          }
          for (const h of [0.18, 1.05, 1.9])
            L(M, [s * (w - 0.34), h, z], [s * (w - 0.49), h, z - w + 0.4], 0.035, iron, '#23231f');
        }
        pipe(
          M,
          Array.from({ length: 15 }, (_, i) => {
            const a = (i / 14) * PI;
            return [cos(a) * w, H + 0.1 + sin(a) * w * 0.7, z, 0.035];
          }),
          6,
          iron,
          '#23231f',
        );
        for (let i = 1; i < 6; i++) {
          const a = (i / 6) * PI;
          L(M, [0, H + 0.15, z], [cos(a) * w, H + 0.1 + sin(a) * w * 0.7, z], 0.025, iron, '#23231f');
        }
        L(M, [-w, H + 0.1, z], [w, H + 0.1, z], 0.05, iron, '#23231f');
      }
      const beam = (a, b, z0, z1, n, ax) => {
        for (let i = 0; i <= n; i++) {
          const t = lerp(a, b, i / n);
          if (ax) {
            for (const z of [z0, z1])
              turn(
                M,
                z,
                0,
                t,
                [
                  [0.16, 0],
                  [0.16, 0.1, 1],
                  [0.12, 0.14],
                  [0.11, 2.3],
                  [0.15, 2.36],
                  [0.15, 2.45],
                ],
                12,
                stone,
                '#cfc6b3',
              );
            B(M, z0 - 0.5, z1 + 0.5, 2.6, 2.74, t - 0.05, t + 0.05, wood, '#6b5a45');
          } else {
            for (const z of [z0, z1])
              turn(
                M,
                t,
                0,
                z,
                [
                  [0.16, 0],
                  [0.16, 0.1, 1],
                  [0.12, 0.14],
                  [0.11, 2.3],
                  [0.15, 2.36],
                  [0.15, 2.45],
                ],
                12,
                stone,
                '#cfc6b3',
              );
            B(M, t - 0.05, t + 0.05, 2.6, 2.74, z0 - 0.5, z1 + 0.5, wood, '#6b5a45');
          }
        }
        for (const z of [z0, z1])
          ax
            ? B(M, z - 0.07, z + 0.07, 2.45, 2.61, a - 0.3, b + 0.3, wood, '#6b5a45')
            : B(M, a - 0.3, b + 0.3, 2.45, 2.61, z - 0.07, z + 0.07, wood, '#6b5a45');
      };
      beam(Z0 + 1.6, Z1 - 1.6, X0 + 1.1, X0 + 3.4, 9, 1);
      beam(X1 - 6.6, X1 - 1, Z1 - 3.4, Z1 - 1.1, 4, 0); // raised beds and pool
      for (const s of [-1, 1])
        for (const t of [-1, 1]) {
          const a = s > 0 ? 2.4 : -7.2,
            b = s > 0 ? 9.8 : -2.4,
            c0 = t > 0 ? 2.4 : -7.8,
            c1 = t > 0 ? 4.1 : -2.4;
          B(M, a, b, 0, 0.62, c0, c1, brick, '#8d5140');
          B(M, a - 0.06, b + 0.06, 0.62, 0.7, c0 - 0.06, c1 + 0.06, stone, C);
          B(M, a + 0.18, b - 0.18, 0.7, 0.73, c0 + 0.18, c1 - 0.18, plain, '#3a2c1e');
        }
      turn(
        M,
        0,
        0,
        0,
        [
          [1.75, 0],
          [1.75, 0.4, 1],
          [1.82, 0.42],
          [1.82, 0.52, 1],
          [1.5, 0.53, 1],
          [1.46, 0.3],
        ],
        40,
        stone,
        C,
      );
      turn(
        M,
        0,
        0,
        0,
        [
          [0.3, 0.2],
          [0.18, 0.3],
          [0.12, 0.7],
          [0.2, 0.86],
          [0.62, 1],
          [0.66, 1.06],
          [0.6, 1.06],
          [0.1, 0.98],
          [0.08, 1.2],
          [0.14, 1.3],
          [0.001, 1.42],
        ],
        24,
        stone,
        '#cfc6b3',
      );
      turn(
        M,
        0,
        0,
        0,
        [
          [1.5, 0.42],
          [0.001, 0.42],
        ],
        24,
        glass,
        '#2a4644',
      );
    });
    add(cu, cv, M);
    const Z = -cv;
    solid(u0, -v0 - 0.3, u1, -v0 + 0.3, y + 3.9);
    solid(u0, -v1 - 0.3, cu - 1.4, -v1 + 0.3, y + 3.9);
    solid(cu + 1.4, -v1 - 0.3, u1, -v1 + 0.3, y + 3.9);
    for (const u of [u0, u1]) solid(u - 0.3, -v1, u + 0.3, -v0, y + 3.9);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const a = cu + (s > 0 ? 2.4 : -7.2),
          b = cu + (s > 0 ? 9.8 : -2.4),
          c = Z + (t > 0 ? 2.4 : -7.8),
          d = Z + (t > 0 ? 4.1 : -2.4);
        solid(a, c, b, d, 0.7);
        for (let x = a + 0.7; x < b - 0.3; x += 0.95)
          for (let z = c + 0.7; z < d - 0.3; z += 1) D.bushes.push([x, -z, 0.5 + 0.3 * abs(sin(x * 7 + z * 3)), 6, 0.6]);
      }
    solid(cu - 1.7, Z - 1.7, cu + 1.7, Z + 1.7, 0.6);
    out.push(
      decal(
        gy,
        u0 + 0.3,
        v0 + 0.3,
        u1 - 0.3,
        v1 - 0.3,
        (x, w, h) => {
          x.fillStyle = '#8a5a48';
          x.fillRect(0, 0, w, h);
          for (let j = 0; j < h / 0.11; j++)
            for (let i = 0; i < w / 0.22; i++) {
              x.fillStyle = `hsl(${12 + ((i * 7 + j * 13) % 9)},${26 + ((i * 3 + j * 5) % 12)}%,${35 + ((i * 11 + j * 17) % 13)}%)`;
              x.fillRect(i * 0.22 + (j % 2) * 0.11, j * 0.11, 0.205, 0.098);
            }
        },
        60,
        0.035,
      ),
    );
    POI.push([
      cu,
      v1 + 1,
      9,
      'Fragrant Garden',
      'A walled garden planted for scent, laid out for visitors who are blind. Its walls belonged to one of the park’s two dummy forts, built about a century ago for military drill.',
      'OpenStreetMap, USGS laser survey',
    ]);
  }

  // ---- bandshell: the roof follows the laser, 4 m at the back and 10 m over the front lip
  {
    const b = D.b.find((b) => b.id === 'w626'),
      cu = 49.6,
      zb = 391.8,
      zf = 406.4,
      y = g(cu, -398) - 0.1;
    const M = mk((M) => {
      const n = 12,
        m = 40,
        R = (t, a, o = 0) => {
          const w = lerp(8.6, 13.4, Math.pow(t, 0.55)) + o,
            hs = lerp(3.5, 3.9, t),
            ha = lerp(4.9, 10.5, Math.pow(t, 1.05)) + o;
          return [cos(a) * w, hs + sin(a) * (ha - hs), zb + (zf - zb) * t];
        },
        sh = (o) => Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => R(i / n, (j / m) * PI, o)));
      sheet(M, sh(0.22), paint, '#aab4b3');
      sheet(M, sh(0), paint, '#eceae2', { flip: 1 });
      for (const [o, z, c] of [
        [0.42, 0.3, '#f3f1ea'],
        [0.3, -0.1, '#e4e2da'],
      ])
        pipe(
          M,
          Array.from({ length: m + 1 }, (_, j) => {
            const p = R(1, (j / m) * PI, 0.1);
            return [p[0], p[1], zf + z, o * 0.6];
          }),
          10,
          paint,
          c,
        );
      for (let i = 2; i < n; i += 2)
        pipe(
          M,
          Array.from({ length: m + 1 }, (_, j) => {
            const p = R(i / n, (j / m) * PI, -0.06);
            return [p[0], p[1], p[2], 0.09];
          }),
          6,
          paint,
          '#d8d6cd',
        );
      for (const s of [-1, 1]) {
        const S = [];
        for (const h of [0, 1])
          S.push(
            Array.from({ length: n + 1 }, (_, i) => {
              const p = R(i / n, s > 0 ? 0 : PI, 0.1);
              return [p[0], h ? p[1] : 0.2, p[2]];
            }),
          );
        sheet(M, S, stucco, '#d9d5c9', { flip: s > 0 ? 1 : 0 });
        sheet(
          M,
          S.map((r) => r.map((p) => [p[0] - s * 0.25, p[1], p[2]])),
          paint,
          '#e6e4dc',
          { flip: s > 0 ? 0 : 1 },
        );
        B(M, s * 13.5 - 0.5, s * 13.5 + 0.5, 0, 4.1, zf - 0.6, zf + 0.5, stucco, '#d9d5c9');
        B(M, s * 13.5 - 0.62, s * 13.5 + 0.62, 4.1, 4.3, zf - 0.72, zf + 0.62, stone, '#ece9e0');
      }
      const back = [];
      for (let j = 0; j <= m; j++) back.push(R(0, (j / m) * PI));
      for (let j = 0; j < m; j++) {
        M.poly(
          [
            [back[j][0], back[j][1], zb],
            [back[j + 1][0], back[j + 1][1], zb],
            [back[j + 1][0], 0, zb],
            [back[j][0], 0, zb],
          ].reverse(),
          null,
          paint,
          col('#e0ddd3'),
        );
        M.poly(
          [
            [back[j][0], back[j][1], zb - 0.15],
            [back[j + 1][0], back[j + 1][1], zb - 0.15],
            [back[j + 1][0], 0, zb - 0.15],
            [back[j][0], 0, zb - 0.15],
          ],
          null,
          stucco,
          col('#cfcabd'),
        );
      }
      B(M, -13.2, 13.2, 0, 1, zb, zf + 1.2, brick, '#8a4c3c');
      B(M, -13.3, 13.3, 1, 1.08, zb, zf + 1.35, wood, '#7d6a54');
      for (const s of [-1, 1])
        for (let i = 0; i < 5; i++)
          B(M, s * 10 - 1.4, s * 10 + 1.4, 0, 1 - i * 0.2, zf + 1.2 + i * 0.32, zf + 1.52 + i * 0.32, stone, '#b8b3a6');
      for (let i = -5; i <= 5; i++)
        turn(
          M,
          i * 1.45,
          1.08,
          zf + 1.1,
          [
            [0.09, 0],
            [0.1, 0.05],
            [0.08, 0.14],
            [0.001, 0.16],
          ],
          10,
          LAMP,
          '#ffe2b0',
        );
      for (const s of [-1, 1]) {
        B(M, s * 11.4 - 0.5, s * 11.4 + 0.5, 1.08, 2.9, zf - 0.6, zf + 0.2, plain, '#15171a');
        for (let k = 0; k < 3; k++) turn(M, s * 11.4, 1.4 + k * 0.5, zf + 0.19, [[0.001, 0]], 8, plain, '#222');
      }
    });
    const o = archMesh(M);
    o.position.set(cu, y, 0);
    out.push(o);
    solid(cu - 13.4, zb - 0.3, cu + 13.4, zf + 1.3, y + 4.5);
    for (const r of b.r) r[4] = 0.2;
    D.stage = [cu, y + 1.09, zf - 3.2];
    POI.push([
      cu,
      -409.5,
      10,
      'Forsyth Park bandshell',
      'Free concerts play here, and each September the Savannah Jazz Festival fills the lawn in front.',
      'USGS laser survey, OpenStreetMap',
    ]);
  }

  // ---- splash pad in front of the stage
  {
    out.push(
      decal(
        gy,
        38,
        -419,
        64,
        -409.6,
        (x, w, h) => {
          x.beginPath();
          x.ellipse(w / 2, h / 2, w / 2 - 0.2, h / 2 - 0.2, 0, 0, 7);
          x.fillStyle = '#a3aaa8';
          x.fill();
          x.save();
          x.clip();
          for (let i = 0; i < 9; i++) {
            x.beginPath();
            x.lineWidth = 0.5;
            x.strokeStyle = i % 2 ? '#7d9ba0' : '#b4bab4';
            x.arc(w / 2, h / 2, 1 + i * 1.4, 0, 7);
            x.stroke();
          }
          x.restore();
        },
        24,
        0.035,
        0.5,
      ),
    );
    D.splash = [51, -414.3];
  }

  // ---- playgrounds
  D.bushes = D.bushes.filter(
    (b) =>
      !(b[0] > 1 && b[0] < 30.5 && b[1] > -405 && b[1] < -357) &&
      !(b[0] > -40.5 && b[0] < -5 && b[1] > -397 && b[1] < -356) &&
      !(b[4] == null && b[0] > -70 && b[0] < -44 && b[1] > -387 && b[1] < -366),
  );
  const frameA = (M, x, z, c) => {
      for (const s of [-1, 1]) {
        L(M, [x + s * 2.6, 0, z - 1.1], [x + s * 2.4, 2.6, z], 0.1, paint, c);
        L(M, [x + s * 2.6, 0, z + 1.1], [x + s * 2.4, 2.6, z], 0.1, paint, c);
      }
      L(M, [x - 2.5, 2.6, z], [x + 2.5, 2.6, z], 0.11, paint, c);
      for (const k of [-1.5, 0, 1.5]) {
        const a = k === 0 ? 0.35 : k > 0 ? -0.12 : 0;
        for (const s of [-0.24, 0.24]) L(M, [x + k + s, 2.55, z], [x + k + s, 0.5, z + a * 2], 0.02, iron, '#7f868a');
        B(M, x + k - 0.26, x + k + 0.26, 0.46, 0.51, z + a * 2 - 0.1, z + a * 2 + 0.1, plain, '#23262b');
      }
    },
    slide = (M, x, z, dx, h, c) => {
      const n = 12,
        R = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          X = x + dx * (0.4 + t * h * 1.7),
          Y = 0.28 + (h - 0.28) * (1 - t * t * (3 - 2 * t));
        R.push([
          [X, Y + 0.24, z - 0.32],
          [X, Y + 0.05, z - 0.29],
          [X, Y, z - 0.15],
          [X, Y, z + 0.15],
          [X, Y + 0.05, z + 0.29],
          [X, Y + 0.24, z + 0.32],
        ]);
      }
      sheet(M, R, paint, c, { flip: dx > 0 ? 0 : 1 });
      sheet(
        M,
        R.map((r) => r.map((p) => [p[0], p[1] - 0.03, p[2]])),
        paint,
        c,
        { flip: dx > 0 ? 1 : 0 },
      );
    },
    tower = (M, x, z, h, c, roof) => {
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          turn(
            M,
            x + a * 0.8,
            0,
            z + b * 0.8,
            [
              [0.06, 0],
              [0.06, h + 1.9],
              [0.001, h + 1.93],
            ],
            10,
            paint,
            c,
          );
      B(M, x - 0.85, x + 0.85, h - 0.08, h, z - 0.85, z + 0.85, plain, '#4b5358');
      for (const [a, b] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        if ((x * 3 + a + b * 2) % 3 === 0) continue;
        for (let k = -3; k <= 3; k++) {
          const q = k * 0.22;
          L(
            M,
            [x + (a ? a * 0.8 : q), h, z + (b ? b * 0.8 : q)],
            [x + (a ? a * 0.8 : q), h + 0.8, z + (b ? b * 0.8 : q)],
            0.025,
            paint,
            '#e6e2d6',
          );
        }
        L(
          M,
          a ? [x + a * 0.8, h + 0.8, z - 0.8] : [x - 0.8, h + 0.8, z + b * 0.8],
          a ? [x + a * 0.8, h + 0.8, z + 0.8] : [x + 0.8, h + 0.8, z + b * 0.8],
          0.05,
          paint,
          c,
        );
      }
      for (const [p, q] of [
        [
          [-1, -1],
          [1, -1],
        ],
        [
          [1, -1],
          [1, 1],
        ],
        [
          [1, 1],
          [-1, 1],
        ],
        [
          [-1, 1],
          [-1, -1],
        ],
      ])
        M.poly(
          [
            [x + p[0] * 1.05, h + 1.85, z + p[1] * 1.05],
            [x + q[0] * 1.05, h + 1.85, z + q[1] * 1.05],
            [x, h + 2.75, z],
          ].reverse(),
          null,
          paint,
          col(roof),
        );
    };
  for (const [u0, v0, u1, v1, big] of [
    [2, -404, 29.4, -358, 1],
    [-39.6, -396, -6, -356.6, 0],
  ]) {
    const cu = (u0 + u1) / 2,
      cv = (v0 + v1) / 2,
      w = u1 - u0,
      h = v1 - v0;
    out.push(
      decal(
        gy,
        u0,
        v0,
        u1,
        v1,
        (x, w, h) => {
          x.fillStyle = '#b0906a';
          x.beginPath();
          x.roundRect(0.2, 0.2, w - 0.4, h - 0.4, 3);
          x.fill();
          x.save();
          x.clip();
          for (const [a, b, r, c] of big
            ? [
                [0.5, 0.5, 9, '#4f8c9a'],
                [0.38, 0.22, 5.5, '#c98b43'],
                [0.62, 0.8, 6, '#5e9a6a'],
                [0.5, 0.5, 4, '#7db3bc'],
              ]
            : [
                [0.5, 0.5, 8, '#6f9a68'],
                [0.28, 0.3, 4.5, '#cf9a4f'],
                [0.75, 0.7, 5, '#5b93a6'],
                [0.5, 0.5, 3, '#9fc08a'],
              ])
            blob(x, w * a, h * b, r, c);
          x.restore();
        },
        20,
        0.04,
        0.95,
      ),
    );
    const M = mk((M) => {
      if (big) {
        tower(M, -4, -4, 1.7, '#2f6d84', '#c9763d');
        tower(M, 2.4, -4, 2.2, '#c9763d', '#2f6d84');
        tower(M, 2.4, 3, 1.4, '#4f8a57', '#d8a83e');
        slide(M, -4.8, -4, -1, 1.7, '#d8a83e');
        slide(M, 3.2, -4, 1, 2.2, '#b6483a');
        slide(M, 3.2, 3, 1, 1.4, '#3f86a0');
        for (let i = 0; i <= 14; i++) {
          const t = i / 14,
            X = lerp(-3.2, 1.6, t),
            Y = lerp(1.7, 2.2, t) - 0.22 * sin(t * PI);
          B(M, X - 0.14, X + 0.14, Y - 0.04, Y, -4.5, -3.5, wood, '#8a7355');
          if (i % 2 === 0) for (const s of [-0.55, 0.55]) L(M, [X, Y, -4 + s], [X, Y + 0.8, -4 + s], 0.025, iron, '#6d7478');
        }
        for (const s of [-0.55, 0.55])
          pipe(
            M,
            Array.from({ length: 9 }, (_, i) => {
              const t = i / 8;
              return [lerp(-3.2, 1.6, t), lerp(2.5, 3, t) - 0.22 * sin(t * PI), -4 + s, 0.025];
            }),
            6,
            iron,
            '#6d7478',
          );
        for (let i = 0; i <= 5; i++) {
          const z = lerp(-3.1, 2.1, i / 5);
          L(M, [2, lerp(2.2, 1.4, i / 5), z], [2.8, lerp(2.2, 1.4, i / 5), z], 0.05, iron, '#c4c9c8');
        }
        frameA(M, -6.5, 12, '#2f6d84');
        frameA(M, 0.2, 12, '#2f6d84');
        for (let r = 0.8; r < 3.2; r += 0.55) {
          ring(M, [6.5, 4.4 - r * 1.25, 14.5], r, 0.018, 'y', iron, '#b6483a', 16);
        }
        L(M, [6.5, 0, 14.5], [6.5, 4.4, 14.5], 0.12, paint, '#4b5358');
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * T2;
          L(M, [6.5, 4.3, 14.5], [6.5 + cos(a) * 3.3, 0.1, 14.5 + sin(a) * 3.3], 0.022, iron, '#b6483a');
        }
        turn(
          M,
          -6,
          0,
          -14,
          [
            [0.25, 0],
            [0.2, 0.3],
            [1.45, 0.34],
            [1.5, 0.38],
            [1.45, 0.42],
            [0.001, 0.42],
          ],
          28,
          paint,
          '#4f8a57',
        );
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * T2;
          pipe(
            M,
            [
              [-6 + cos(a) * 1.3, 0.4, -14 + sin(a) * 1.3, 0.03],
              [-6 + cos(a) * 1.25, 1.1, -14 + sin(a) * 1.25, 0.03],
              [-6, 1.2, -14, 0.03],
            ],
            6,
            iron,
            '#d8a83e',
          );
        }
      } else {
        tower(M, -3, 0, 0.9, '#4f8a57', '#c9763d');
        tower(M, 1.6, 0, 1.1, '#3f86a0', '#d8a83e');
        slide(M, -3.8, 0, -1, 0.9, '#c9763d');
        slide(M, 2.4, 0, 1, 1.1, '#d8a83e');
        for (let i = 0; i <= 8; i++)
          B(
            M,
            lerp(-2.2, 0.8, i / 8) - 0.15,
            lerp(-2.2, 0.8, i / 8) + 0.15,
            0.92 + 0.025 * i,
            0.98 + 0.025 * i,
            -0.6,
            0.6,
            wood,
            '#8a7355',
          );
        frameA(M, 8, 11, '#c9763d');
        for (const [x, z, c] of [
          [-9, 9, '#b6483a'],
          [-6.6, 11, '#3f86a0'],
          [-10.5, 12, '#d8a83e'],
        ]) {
          pipe(
            M,
            Array.from({ length: 30 }, (_, i) => {
              const a = i * 0.9;
              return [x + cos(a) * 0.1, 0.02 + i * 0.013, z + sin(a) * 0.1, 0.018];
            }),
            5,
            iron,
            '#4b5358',
          );
          for (const s of [-0.09, 0.09])
            pipe(
              M,
              [
                [x - 0.45, 0.45, z + s, 0.05],
                [x - 0.2, 0.62, z + s, 0.16],
                [x + 0.15, 0.6, z + s, 0.17],
                [x + 0.42, 0.8, z + s, 0.1],
                [x + 0.52, 0.98, z + s, 0.07],
              ],
              10,
              paint,
              c,
            );
          L(M, [x + 0.3, 0.82, z - 0.3], [x + 0.3, 0.82, z + 0.3], 0.03, iron, '#23262b');
        }
        turn(
          M,
          -8,
          0,
          -11,
          [
            [2.6, 0],
            [2.6, 0.32, 1],
            [2.35, 0.34, 1],
            [2.35, 0.2],
            [0.001, 0.24],
          ],
          36,
          wood,
          '#a88e63',
        );
      }
      const hw = w / 2 - 0.2,
        hh = h / 2 - 0.2,
        F = '#2a302e';
      for (const s of [-1, 1]) {
        railing(
          M,
          F0,
          [
            [s * hw, 0, -hh],
            [s * hw, 0, (s < 0 && big) || (s > 0 && !big) ? -2 : hh],
          ],
          1.1,
          F,
          0.16,
        );
        if ((s < 0 && big) || (s > 0 && !big))
          railing(
            M,
            F0,
            [
              [s * hw, 0, 1],
              [s * hw, 0, hh],
            ],
            1.1,
            F,
            0.16,
          );
        railing(
          M,
          F0,
          [
            [-hw, 0, s * hh],
            [hw, 0, s * hh],
          ],
          1.1,
          F,
          0.16,
        );
      }
    });
    add(cu, cv, M);
    const Z = -cv,
      hw = w / 2 - 0.2,
      hh = h / 2 - 0.2;
    for (const s of [-1, 1]) {
      solid(cu - hw, Z + s * hh - 0.05, cu + hw, Z + s * hh + 0.05, 0.3);
      if ((s < 0 && big) || (s > 0 && !big)) {
        solid(cu + s * hw - 0.05, Z - hh, cu + s * hw + 0.05, Z - 2, 0.3);
        solid(cu + s * hw - 0.05, Z + 1, cu + s * hw + 0.05, Z + hh, 0.3);
      } else solid(cu + s * hw - 0.05, Z - hh, cu + s * hw + 0.05, Z + hh, 0.3);
    }
    const T = big
      ? [
          [-4, -4],
          [2.4, -4],
          [2.4, 3],
        ]
      : [
          [-3, 0],
          [1.6, 0],
        ];
    for (const [a, b] of T) solid(cu + a - 0.9, Z + b - 0.9, cu + a + 0.9, Z + b + 0.9, 0.3);
  }

  // ---- courts
  {
    const WH = '#eef0ea',
      tennis = (x, u, w, h) => {
        const c = u + w / 2,
          m = h / 2,
          s = 11.89,
          d = 5.485,
          e = 4.115,
          k = 6.4;
        x.fillStyle = '#2f6a8c';
        x.fillRect(c - d, m - s, d * 2, s * 2);
        const R = (a, b, q, r) => line(x, 0.06, WH, [c + a, m + b], [c + q, m + r]);
        for (const t of [-1, 1]) {
          R(t * d, -s, t * d, s);
          R(t * e, -s, t * e, s);
          R(-d, t * s, d, t * s);
          R(-e, t * k, e, t * k);
          R(0, t * s, 0, t * (s - 0.15));
        }
        R(0, -k, 0, k);
      };
    out.push(
      decal(
        gy,
        11.4,
        -712.2,
        73.8,
        -674.7,
        (x, w, h) => {
          x.fillStyle = '#3e7a5a';
          x.fillRect(0, 0, w, h);
          for (let i = 0; i < 4; i++) tennis(x, 0.4 + i * 15.4, 15.4, h);
        },
        30,
        0.035,
      ),
    );
    const ball = (x, w, h) => {
      const c = w / 2,
        W = '#efe9dc';
      x.fillStyle = '#5f463d';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#7f6455';
      x.fillRect(0.7, 0.6, w - 1.4, h - 1.2);
      const l = (...p) => line(x, 0.06, W, ...p);
      l([0.7, 0.6], [w - 0.7, 0.6], [w - 0.7, h - 0.6], [0.7, h - 0.6], [0.7, 0.6]);
      l([0.7, h / 2], [w - 0.7, h / 2]);
      x.beginPath();
      x.arc(c, h / 2, 1.8, 0, 7);
      x.stroke();
      for (const s of [0, 1]) {
        const y = s ? h - 0.6 : 0.6,
          d = s ? -1 : 1;
        x.fillStyle = '#3d6273';
        x.fillRect(c - 1.83, min(y, y + d * 5.8), 3.66, 5.8);
        l([c - 1.83, y], [c - 1.83, y + d * 5.8], [c + 1.83, y + d * 5.8], [c + 1.83, y]);
        x.beginPath();
        x.arc(c, y + d * 5.8, 1.8, 0, 7);
        x.stroke();
        x.beginPath();
        x.arc(c, y + d * 1.575, 6.2, s ? PI + 0.1 : 0.1, s ? T2 - 0.1 : PI - 0.1);
        x.stroke();
      }
    };
    for (const u of [-66.8, -49.1]) out.push(decal(gy, u, -710.4, u + 15.4, -685.7, ball, 30, 0.035));
    const cu = 42.6,
      cv = -693.4;
    add(
      cu,
      cv,
      mk((M) => {
        const N = '#1d2523';
        for (let i = 0; i < 4; i++) {
          const x = -31.2 + 0.4 + 7.7 + i * 15.4;
          for (const s of [-1, 1])
            turn(
              M,
              x + s * 6.4,
              0,
              0,
              [
                [0.05, 0],
                [0.05, 1.12],
                [0.001, 1.15],
              ],
              10,
              paint,
              '#23382f',
            );
          M.poly(
            [
              [x - 6.4, 0.05, 0],
              [x + 6.4, 0.05, 0],
              [x + 6.4, 1.05, 0],
              [x, 0.94, 0],
              [x - 6.4, 1.05, 0],
            ],
            [
              [0, 0],
              [12.8, 0],
              [12.8, 1],
              [6.4, 0.9],
              [0, 1],
            ].map((p) => p.map((v) => v * 4)),
            LAT,
            col('#1a1d1b'),
          );
          B(M, x - 6.4, x + 6.4, 0.93, 1, -0.02, 0.02, paint, '#f0eee6');
        }
        const H = 3.1,
          X = 31,
          Z = 18.6,
          P = (x, z) =>
            turn(
              M,
              x,
              0,
              z,
              [
                [0.04, 0],
                [0.04, H + 0.02],
                [0.001, H + 0.06],
              ],
              8,
              paint,
              N,
            ),
          run = (a, b) => {
            const l = hypot(b[0] - a[0], b[1] - a[1]),
              n = Math.round(l / 3);
            for (let i = 0; i <= n; i++) P(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n));
            for (const h of [0.06, H / 2, H]) L(M, [a[0], h, a[1]], [b[0], h, b[1]], 0.04, paint, N);
            M.poly(
              [
                [a[0], 0.06, a[1]],
                [b[0], 0.06, b[1]],
                [b[0], H, b[1]],
                [a[0], H, a[1]],
              ],
              [
                [0, 0],
                [l * 5, 0],
                [l * 5, H * 5],
                [0, H * 5],
              ],
              LAT,
              col(N),
            );
          };
        run([-X, -Z], [X, -Z]);
        run([-X, Z], [X, Z]);
        run([X, -Z], [X, Z]);
        run([-X, -Z], [-X, -1.2]);
        run([-X, 1.2], [-X, Z]);
      }),
    );
    for (const [a, b, c, d] of [
      [-31, -18.65, 31, -18.55],
      [-31, 18.55, 31, 18.65],
      [30.95, -18.6, 31.05, 18.6],
      [-31.05, -18.6, -30.95, -1.2],
      [-31.05, 1.2, -30.95, 18.6],
    ])
      solid(cu + a, -cv + b, cu + c, -cv + d, 0.3);
    const hoop = mk((M) => {
      turn(
        M,
        0,
        0,
        0,
        [
          [0.09, 0],
          [0.085, 2.9],
          [0.001, 2.95],
        ],
        14,
        paint,
        '#3b4346',
      );
      pipe(
        M,
        [
          [0, 2.6, 0, 0.06],
          [0, 3.05, 0.5, 0.06],
          [0, 3.2, 1.15, 0.05],
        ],
        8,
        paint,
        '#3b4346',
      );
      B(M, -0.9, 0.9, 2.9, 3.95, 1.16, 1.2, paint, '#eceae4');
      for (const [a, b, c, d] of [
        [-0.3, 0.3, 3.05, 3.09],
        [-0.3, 0.3, 3.48, 3.52],
        [-0.3, -0.26, 3.05, 3.52],
        [0.26, 0.3, 3.05, 3.52],
      ])
        B(M, a, b, c, d, 1.2, 1.206, paint, '#c2482c');
      ring(M, [0, 3.05, 1.45], 0.23, 0.012, 'y', paint, '#d2521f', 20);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * T2,
          b = a + 0.5;
        L(M, [cos(a) * 0.23, 3.05, 1.45 + sin(a) * 0.23], [cos(b) * 0.13, 2.62, 1.45 + sin(b) * 0.13], 0.009, plain, '#e9e7df');
        L(
          M,
          [cos(a) * 0.23, 3.05, 1.45 + sin(a) * 0.23],
          [cos(a - 0.5) * 0.13, 2.62, 1.45 + sin(a - 0.5) * 0.13],
          0.009,
          plain,
          '#e9e7df',
        );
      }
    });
    const H = [];
    for (const u of [-59.1, -41.4])
      for (const [v, r] of [
        [-685.9, 0],
        [-710.2, PI],
      ]) {
        H.push([u, g(u, v), -v + (r ? 0.0 : 0), r]);
        solid(u - 0.15, -v - 0.15, u + 0.15, -v + 0.15, 0.3);
      }
    out.push(...duo(hoop, hoop, H, 60, 500));
    const mast = mk((M) => {
        turn(
          M,
          0,
          0,
          0,
          [
            [0.16, 0],
            [0.15, 0.3],
            [0.12, 5],
            [0.08, 11.2],
            [0.001, 11.3],
          ],
          12,
          paint,
          '#7c8480',
        );
        B(M, -0.8, 0.8, 11, 11.1, -0.05, 0.05, paint, '#7c8480');
        for (const x of [-0.6, 0.6]) {
          B(M, x - 0.25, x + 0.25, 11.05, 11.45, 0.02, 0.16, plain, '#2a2e2f');
          B(M, x - 0.22, x + 0.22, 11.08, 11.42, 0.16, 0.17, LAMP, '#fff1d6');
        }
      }),
      ms = [
        [24, -676],
        [10, -677],
        [9, -696],
        [10, -714],
        [74, -712],
        [74, -695],
        [74, -676],
        [-73, -695],
        [-29, -694],
      ];
    out.push(
      inst(
        mast,
        ms.map(([u, v]) => [u, g(u, v), -v, atan2((u > 0 ? 42 : -52) - u, -(-693 - v))]),
      ),
    );
    for (const [u, v] of ms) solid(u - 0.16, -v - 0.16, u + 0.16, -v + 0.16, 0.3);
  }

  // ---- parking bays by the courts and by the cafe
  {
    const bays = (x, w, h, rows) => {
      for (const [y, d] of rows) for (let a = 0.4; a < w; a += 2.7) line(x, 0.1, '#d9d6cc', [a, y], [a, y + d]);
    };
    out.push(
      decal(
        gy,
        4,
        -738.6,
        85.6,
        -716.6,
        (x, w, h) =>
          bays(x, w, h, [
            [0.3, 5],
            [h - 5.3, 5],
          ]),
        14,
        0.03,
      ),
    );
  }
  // ---- cafe terrace beside the old east fort
  {
    const tb = mk((M) => {
        turn(
          M,
          0,
          0,
          0,
          [
            [0.28, 0],
            [0.28, 0.02, 1],
            [0.04, 0.05],
            [0.035, 0.7],
            [0.42, 0.72],
            [0.43, 0.75],
            [0.001, 0.755],
          ],
          24,
          iron,
          '#2b302f',
        );
        turn(
          M,
          0,
          0.7,
          0,
          [
            [0.022, 0],
            [0.022, 1.75],
          ],
          8,
          wood,
          '#c5b48c',
        );
        const n = 8;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * T2,
            b = ((i + 1) / n) * T2,
            p = [
              [cos(b) * 1.35, 2.05, sin(b) * 1.35],
              [cos(a) * 1.35, 2.05, sin(a) * 1.35],
              [0, 2.55, 0],
            ];
          M.poly(p, null, plain, col(i % 2 ? '#ece6d6' : '#3f6b57'));
          M.poly([...p].reverse(), null, plain, col(i % 2 ? '#d6cfbd' : '#335947'));
          M.poly(
            [[cos(b) * 1.35, 1.87, sin(b) * 1.35], [cos(a) * 1.35, 1.87, sin(a) * 1.35], p[1], p[0]],
            null,
            plain,
            col(i % 2 ? '#ece6d6' : '#3f6b57'),
          );
        }
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * T2 + 0.5,
            x = cos(a) * 0.78,
            z = sin(a) * 0.78,
            t = [cos(a), sin(a)],
            s = [-sin(a), cos(a)],
            q = (p, r, y) => [x + t[0] * p + s[0] * r, y, z + t[1] * p + s[1] * r];
          turn(
            M,
            x,
            0.44,
            z,
            [
              [0.001, 0],
              [0.2, 0.005],
              [0.2, 0.025],
              [0.001, 0.03],
            ],
            16,
            iron,
            '#2b302f',
          );
          for (const [p, r] of [
            [-0.15, -0.15],
            [-0.15, 0.15],
            [0.15, -0.15],
            [0.15, 0.15],
          ])
            L(M, q(p, r, 0.44), q(p * 1.2, r * 1.2, 0), 0.02, iron, '#2b302f');
          pipe(
            M,
            [q(0.17, -0.18, 0.46), q(0.24, -0.17, 0.8), q(0.26, 0, 0.9), q(0.24, 0.17, 0.8), q(0.17, 0.18, 0.46)].map((p) => [
              ...p,
              0.012,
            ]),
            6,
            iron,
            '#2b302f',
          );
        }
      }),
      L0 = [];
    out.push(
      decal(
        gy,
        65.4,
        -386.4,
        70.2,
        -366.8,
        (x, w, h) => {
          x.fillStyle = '#7d5848';
          x.fillRect(0, 0, w, h);
          for (let j = 0; j < h / 0.2; j++)
            for (let i = 0; i < w / 0.4; i++) {
              x.fillStyle = `hsl(${14 + ((i * 7 + j * 13) % 9)},${20 + ((i * 3 + j * 5) % 10)}%,${40 + ((i * 11 + j * 17) % 12)}%)`;
              x.fillRect(i * 0.4 + (j % 2) * 0.2, j * 0.2, 0.385, 0.185);
            }
        },
        40,
        0.035,
      ),
      decal(
        gy,
        56.4,
        -365.2,
        65.4,
        -356,
        (x, w, h) => {
          x.fillStyle = '#7d5848';
          x.fillRect(0, 0, w, h);
          for (let j = 0; j < h / 0.2; j++)
            for (let i = 0; i < w / 0.4; i++) {
              x.fillStyle = `hsl(${14 + ((i * 7 + j * 13) % 9)},${20 + ((i * 3 + j * 5) % 10)}%,${40 + ((i * 11 + j * 17) % 12)}%)`;
              x.fillRect(i * 0.4 + (j % 2) * 0.2, j * 0.2, 0.385, 0.185);
            }
        },
        40,
        0.035,
      ),
    );
    for (const [u, v] of [
      [67.6, -384],
      [67.9, -380.4],
      [67.5, -376.8],
      [67.9, -373],
      [67.6, -369.2],
      [58.5, -361.6],
      [62, -360.4],
      [58.2, -357.6],
    ]) {
      L0.push([u, g(u, v), -v, u * 2]);
      solid(u - 0.42, -v - 0.42, u + 0.42, -v + 0.42, 0.3);
    }
    D.tables = L0;
    out.push(...duo(tb, tb, L0, 60, 260));
    POI.push([
      66,
      -372,
      8,
      'The east fort',
      'This was the second of the park’s two dummy forts. It now holds a café and the park’s restrooms. The twin across the walk became the Fragrant Garden.',
      'OpenStreetMap',
    ]);
  }

  // ---- memorials on the long walk
  {
    const c = [-6, -479],
      M = mk((M) => {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * T2 + PI / 4,
            b = a + PI / 2,
            r = 7.4,
            p = [cos(a) * r, sin(a) * r],
            q = [cos(b) * r, sin(b) * r];
          HI.railing(
            M,
            F0,
            [
              [p[0], 0.12, p[1]],
              [q[0], 0.12, q[1]],
            ],
            0.95,
            '#23282a',
            0.17,
          );
          turn(
            M,
            p[0],
            0,
            p[1],
            [
              [0.16, 0],
              [0.16, 1.15, 1],
              [0.2, 1.2],
              [0.2, 1.26],
              [0.08, 1.34],
              [0.1, 1.42],
              [0.001, 1.52],
            ],
            14,
            iron,
            '#23282a',
          );
        }
      });
    add(...c, M);
    for (const s of [-1, 1]) {
      solid(c[0] - 5.2, -c[1] + s * 5.2 - 0.1, c[0] + 5.2, -c[1] + s * 5.2 + 0.1, 0.3);
      solid(c[0] + s * 5.2 - 0.1, -c[1] - 5.2, c[0] + s * 5.2 + 0.1, -c[1] + 5.2, 0.3);
    }
    const bust = mk((M) => {
      square(
        M,
        [
          [0.55, 0],
          [0.55, 0.16],
          [0.45, 0.2],
          [0.38, 0.24],
          [0.38, 1.5],
          [0.42, 1.54],
          [0.5, 1.6],
          [0.5, 1.68],
          [0.3, 1.72],
          [0, 1.72],
        ],
        0,
        stone,
        '#b9b3a5',
      );
      turn(
        M,
        0,
        1.7,
        0,
        [
          [0.16, 0],
          [0.1, 0.08],
          [0.09, 0.13],
          [0.001, 0.14],
        ],
        16,
        copper,
        '#4b5a50',
      );
      put(M, S.soldier, 0, 1.74 - 1.32 * 1.25, 0, 0, 1.25, copper, '#4b5a50', 1.32);
    });
    out.push(
      ...duo(
        bust,
        bust,
        [
          [-5, g(-5, -462), 462, 0],
          [-5, g(-5, -500), 500, PI],
        ],
        60,
        400,
      ),
    );
    for (const v of [462, 500]) solid(-5.5, v - 0.5, -4.5, v + 0.5, 1.6);
    const hik = mk((M) => {
      square(
        M,
        [
          [2.4, 0],
          [2.4, 0.2],
          [2, 0.22],
          [2, 0.45],
          [1.5, 0.48],
          [1.42, 0.6],
          [1.32, 0.66],
          [1.18, 2.5],
          [1.24, 2.56],
          [1.32, 2.62],
          [1.32, 2.76],
          [0, 2.78],
        ],
        0,
        stone,
        '#cbc7bc',
      );
      const G = frame(0, 0, 1.24, 'S');
      box(M, G, -0.7, 0.7, 1, 2.1, 0, 0.05, copper, '#4b5a50');
      put(M, S.soldier, 0, 2.77, 0, 0, 1.38, copper, '#4c5b51');
    });
    out.push(...duo(hik, hik, [[-7.4, g(-7.4, -748), 748, 0]], 90, 900));
    solid(-9.8, 745.6, -5, 750.4, 4);
    POI.push([
      -7.4,
      -748,
      6,
      'The Hiker',
      'Georgia’s memorial to volunteers of the Spanish–American War, by Theo Alice Ruggles Kitson, dedicated in 1931. A driver hit it in January 2025 and the city put it back that July.',
      'City of Savannah, Wikipedia, HMDB',
    ]);
    const mar = mk((M) => {
      square(
        M,
        [
          [2.6, 0],
          [2.6, 0.14],
          [2.4, 0.16],
          [2.4, 0.32],
          [0, 0.33],
        ],
        0,
        stone,
        '#b7b2a6',
      );
      B(M, -1.6, 1.6, 0.32, 0.62, -0.55, 0.55, stone, '#c9c4b8');
      const p = [
        [-1.35, 0.62],
        [1.35, 0.62],
        [1.35, 2.3],
        [0.7, 2.75],
        [-0.7, 2.75],
        [-1.35, 2.3],
      ];
      M.poly(
        p.map(([x, y]) => [x, y, 0.28]),
        p,
        stone,
        col('#d6d2c7'),
      );
      M.poly(
        [...p].reverse().map(([x, y]) => [x, y, -0.28]),
        p,
        stone,
        col('#d6d2c7'),
      );
      for (let i = 0; i < 6; i++) {
        const a = p[i],
          b = p[(i + 1) % 6];
        M.poly(
          [
            [b[0], b[1], 0.28],
            [a[0], a[1], 0.28],
            [a[0], a[1], -0.28],
            [b[0], b[1], -0.28],
          ],
          null,
          stone,
          col('#cbc6ba'),
        );
      }
      for (const s of [1, -1]) {
        ring(M, [0, 2.12, s * 0.3], 0.27, 0.03, 'z', copper, '#7a6238', 28);
        turn(
          M,
          0,
          2.12,
          s * 0.28,
          [
            [0.001, -0.18],
            [0.13, -0.12],
            [0.18, 0],
            [0.13, 0.12],
            [0.001, 0.18],
          ],
          16,
          copper,
          '#7a6238',
        );
        for (let i = 0; i < 6; i++)
          B(
            M,
            -0.95 + (i % 2) * 0.1,
            0.95 - (i % 3) * 0.12,
            1.62 - i * 0.13,
            1.66 - i * 0.13,
            s * 0.28,
            s * 0.287,
            stone,
            '#8a8578',
          );
      }
    });
    out.push(...duo(mar, mar, [[-1.6, g(-1.6, -153), 153, 0]], 80, 600));
    solid(-3.3, 152.4, 0.1, 153.6, 3);
    POI.push([
      -1.6,
      -153,
      5,
      'Marine memorial',
      'A memorial to Marines from Chatham County who were killed in action. It stands at the north end of the main walk.',
      'GoSouth Savannah, City of Savannah',
    ]);
    POI.push([
      -6,
      -479,
      8,
      'Civil War Memorial',
      'Dedicated in 1875 by the Savannah Ladies Memorial Association to the city’s Confederate dead. The city now lists it as the Civil War Memorial.',
      'City of Savannah',
    ]);
  }

  // ---- squares
  const sq = (n) => D.squares.find((s) => s[0] === n)[2],
    J = sq('Madison Square'),
    T = sq('Taylor Square'),
    LF = sq('Lafayette Square');
  {
    const gun = mk((M) => {
      B(M, -1, 1, 0, 0.34, -1.6, 1.5, stone, '#b3ada0');
      B(M, -0.9, 0.9, 0.34, 0.42, -1.5, 1.4, stone, '#c0baad');
      const w = '#38423b';
      for (const s of [-1, 1]) {
        ring(M, [s * 0.68, 1.1, 0.25], 0.66, 0.045, 'x', wood, w, 32);
        ring(M, [s * 0.68, 1.1, 0.25], 0.7, 0.018, 'x', iron, '#22272a', 32);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * T2;
          L(
            M,
            [s * 0.68, 1.1 + sin(a) * 0.1, 0.25 + cos(a) * 0.1],
            [s * 0.66, 1.1 + sin(a) * 0.64, 0.25 + cos(a) * 0.64],
            0.035,
            wood,
            w,
          );
        }
        pipe(
          M,
          [
            [s * 0.56, 1.1, 0.25, 0.09],
            [s * 0.82, 1.1, 0.25, 0.075],
          ],
          12,
          iron,
          '#22272a',
        );
        L(M, [s * 0.16, 1.25, 0.5], [s * 0.12, 0.62, -1.35], 0.13, wood, w);
      }
      L(M, [-0.8, 1.1, 0.25], [0.8, 1.1, 0.25], 0.1, iron, '#22272a');
      L(M, [0, 0.62, -1.3], [0, 0.46, -1.5], 0.18, wood, w);
      const c = '#59685a';
      pipe(
        M,
        [
          [0, 1.23, -0.56, 0.03],
          [0, 1.235, -0.52, 0.05],
          [0, 1.24, -0.47, 0.03],
          [0, 1.245, -0.43, 0.11],
          [0, 1.25, -0.38, 0.152],
          [0, 1.27, 0.1, 0.148],
          [0, 1.29, 0.5, 0.138],
          [0, 1.33, 1.1, 0.115],
          [0, 1.345, 1.36, 0.105],
          [0, 1.35, 1.4, 0.125],
          [0, 1.352, 1.45, 0.13],
          [0, 1.353, 1.46, 0.062],
          [0, 1.352, 1.38, 0.058],
        ],
        20,
        copper,
        c,
      );
      for (const s of [-1, 1])
        pipe(
          M,
          [
            [s * 0.13, 1.28, 0.3, 0.045],
            [s * 0.22, 1.28, 0.3, 0.045],
          ],
          10,
          copper,
          c,
        );
    });
    const z = -(J[1] - 24.6),
      L1 = [
        [J[0] - 6.5, z],
        [J[0] + 6.5, z],
      ];
    out.push(
      ...duo(
        gun,
        gun,
        L1.map(([x, z]) => [x, gy(x, z), z, 0]),
        70,
        400,
      ),
    );
    for (const [x, z] of L1) solid(x - 1, z - 1.6, x + 1, z + 1.5, 1.5);
    POI.push([
      J[0],
      J[1] - 23,
      9,
      'The Madison Square cannon',
      'Two bronze 12-pounders of the 1857 pattern. They mark where the first two roads out of Savannah began, the Ogeechee road and the road to Augusta.',
      'HMDB',
    ]);
    POI.push([
      J[0],
      J[1],
      7,
      'Sergeant William Jasper',
      'Jasper fell on October 9, 1779, when French and American troops, among them several hundred free Black soldiers from Saint-Domingue, now Haiti, tried and failed to retake Savannah from the British. The British defense line ran near this square.',
      'HMDB, New Georgia Encyclopedia',
    ]);
  }
  {
    const mkr = mk((M) => {
      square(
        M,
        [
          [1, 0],
          [1, 0.1],
          [0.9, 0.13],
          [0, 0.14],
        ],
        0,
        stone,
        '#8d8b88',
      );
      const p = [
        [-0.62, 0.14, 0.45],
        [0.62, 0.14, 0.45],
        [0.62, 0.62, -0.35],
        [-0.62, 0.62, -0.35],
      ];
      M.poly(p, null, stone, col('#5c5b5c'));
      M.poly(
        [
          [0.62, 0.14, 0.45],
          [0.62, 0.14, -0.35],
          [0.62, 0.62, -0.35],
        ],
        null,
        stone,
        col('#77757a'),
      );
      M.poly(
        [
          [-0.62, 0.14, -0.35],
          [-0.62, 0.14, 0.45],
          [-0.62, 0.62, -0.35],
        ],
        null,
        stone,
        col('#77757a'),
      );
      M.poly(
        [
          [0.62, 0.14, -0.35],
          [-0.62, 0.14, -0.35],
          [-0.62, 0.62, -0.35],
          [0.62, 0.62, -0.35],
        ],
        null,
        stone,
        col('#77757a'),
      );
      for (let i = 0; i < 7; i++) {
        const t = 0.14 + i * 0.11;
        L(
          M,
          [-0.46 + (i % 2) * 0.06, 0.14 + t * 0.48 + 0.004, 0.45 - t * 0.8],
          [0.46 - (i % 3) * 0.07, 0.14 + t * 0.48 + 0.004, 0.45 - t * 0.8],
          0.016,
          plain,
          '#cfccc6',
        );
      }
    });
    out.push(...duo(mkr, mkr, [[T[0], gy(T[0], -T[1]), -T[1], 0]], 60, 200));
    solid(T[0] - 0.9, -T[1] - 0.9, T[0] + 0.9, -T[1] + 0.9, 0.6);
    POI.push([
      T[0],
      T[1],
      8,
      'Taylor Square',
      'For more than 170 years this was Calhoun Square, named for a defender of slavery. In 2023 the city chose a new name to honor Susie King Taylor: born enslaved, she taught freedpeople to read, served as a nurse and teacher with Black Union troops, and wrote a memoir of it. The dedication in February 2024 included a performance by the Geechee Gullah Ring Shouters. A burial ground for enslaved people lay here before the square did.',
      'The Current GA, City of Savannah',
      'black',
    ]);
  }
  // historical marker on a post, one per square and landmark
  const plq = mk((M) => {
    turn(
      M,
      0,
      0,
      0,
      [
        [0.045, 0],
        [0.04, 1.35],
        [0.001, 1.36],
      ],
      10,
      iron,
      '#59605c',
    );
    const p = [
        [-0.53, 1.3],
        [0.53, 1.3],
        [0.53, 2.15],
        [0.4, 2.26],
        [0.2, 2.3],
        [0.14, 2.44],
        [0, 2.5],
        [-0.14, 2.44],
        [-0.2, 2.3],
        [-0.4, 2.26],
        [-0.53, 2.15],
      ],
      g = '#2f4638';
    M.poly(
      p.map(([x, y]) => [x, y, 0.035]),
      null,
      paint,
      col(g),
    );
    M.poly(
      [...p].reverse().map(([x, y]) => [x, y, -0.035]),
      null,
      paint,
      col(g),
    );
    for (const s of [-1, 1]) {
      for (let i = 0; i < p.length; i++) {
        const a = p[i],
          b = p[(i + 1) % p.length];
        L(M, [a[0], a[1], s * 0.03], [b[0], b[1], s * 0.03], 0.035, paint, '#c4bfa6');
      }
      B(M, -0.3, 0.3, 2.12, 2.17, s * 0.036, s * 0.042, plain, '#d6d1ba');
      for (let i = 0; i < 8; i++)
        B(M, -0.44, 0.44 - ((i * 7) % 5) * 0.04, 2.02 - i * 0.08, 2.045 - i * 0.08, s * 0.036, s * 0.041, plain, '#c4bfa6');
    }
  });
  const PL = [
    [J[0] + 9, J[1] + 14, 0.3],
    [LF[0] - 12, LF[1] + 13, 0.2],
    [T[0] + 13, T[1] - 15, 2.8],
    [-201, 244, 1],
    [-230, 12, 1.4],
    [15.5, -20.5, 2.6],
    [-8.4, -357, 1.5],
    [8.6, -147, 0.1],
    [-93, -36, 1.57],
    [78, -42, 3],
  ];
  out.push(
    ...duo(
      plq,
      plq,
      PL.map(([u, v, r]) => [u, g(u, v), -v, r]),
      45,
      260,
    ),
  );
  // iron drinking fountain, benches and bins where the open map puts them
  const df = mk((M) => {
    turn(
      M,
      0,
      0,
      0,
      [
        [0.24, 0],
        [0.24, 0.05, 1],
        [0.16, 0.1],
        [0.11, 0.2],
        [0.1, 0.7],
        [0.15, 0.8],
        [0.27, 0.9],
        [0.29, 0.95],
        [0.24, 0.95],
        [0.05, 0.9],
        [0.001, 0.9],
      ],
      20,
      iron,
      '#2c4a3b',
    );
    pipe(
      M,
      [
        [0.12, 0.93, 0, 0.014],
        [0.12, 1.02, 0, 0.014],
        [0.06, 1.05, 0, 0.012],
      ],
      6,
      MAT.paint,
      '#b9bdb8',
    );
  });
  out.push(
    ...duo(
      df,
      df,
      [
        [2, -169],
        [J[0] - 11, J[1] - 13],
        [-215, 9],
        [230, 262],
      ].map(([u, v]) => [u, g(u, v), -v, 0]),
      40,
      160,
    ),
  );
  POI.push(
    [
      LF[0],
      LF[1],
      9,
      'Lafayette Square',
      'The three-tier fountain was a gift from the Colonial Dames for Georgia’s 250th year. The St. Patrick’s Day parade, held in Savannah since 1824, passes the cathedral across the street each March 17.',
      'City of Savannah, Savannah.com',
      'white',
    ],
    [
      0,
      0,
      7,
      'Casimir Pulaski',
      'Pulaski, a Polish count who led American cavalry, was hit by grapeshot on October 9, 1779, in the failed attack on Savannah. The monument was finished by 1855.',
      'New Georgia Encyclopedia, USGS laser survey',
      'white',
    ],
    [
      -213.4,
      256.2,
      9,
      'Pulaski Square',
      'Laid out in 1837. It has no statue. People come for the live oaks.',
      'City of Savannah tree list, USGS laser survey',
    ],
    [
      -218,
      0,
      9,
      'Chatham Square',
      'One of the last squares to be laid out, in 1847. Named for William Pitt, Earl of Chatham.',
      'City of Savannah',
    ],
  );
  POI.push(
    [
      -2.6,
      -238,
      12,
      'Forsyth fountain',
      'Cast iron, from 1858, painted white. In early March the city dyes the water green for St. Patrick’s Day, and Lafayette Square’s fountain with it. Set the month to March to see it.',
      'City of Savannah, Savannah.com',
      'white',
    ],
    [
      84,
      -40,
      9,
      'Congregation Mickve Israel',
      'The congregation goes back to July 1733, when 42 Jewish settlers, most of them Sephardic, landed five months after the colony was founded. This Gothic building was consecrated in 1878.',
      'Mickve Israel, SAH Archipedia',
      'white',
    ],
    [
      158,
      -36,
      9,
      'Wesley Monumental',
      'Built in memory of the brothers John and Charles Wesley. John was a minister in Savannah in 1736 and 1737.',
      'SAH Archipedia',
    ],
  );
  for (const p of POI) p.k = p[3].replace(/\W/g, '').slice(0, 14);
  return out;
}

// ---------- farmers market: Saturdays, 9 to 1, both sides of the south walk
export function market(D, gy) {
  const G = new THREE.Group(),
    at = [];
  for (let v = -634; v > -672; v -= 4.1) for (const s of [-1, 1]) at.push([-7.6 + s * 8.6, v, s]);
  const C = ['#f1ede2', '#3f6b57', '#b6483a', '#2f5f86', '#e0b445'],
    tent = (top, prod) =>
      mk((M) => {
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            B(M, a * 1.45 - 0.025, a * 1.45 + 0.025, 0, 2.15, b * 1.45 - 0.025, b * 1.45 + 0.025, paint, '#d9dcda');
        const c = [
          [-1.5, -1.5],
          [1.5, -1.5],
          [1.5, 1.5],
          [-1.5, 1.5],
        ];
        for (let i = 0; i < 4; i++) {
          const p = c[i],
            q = c[(i + 1) % 4],
            t = [
              [q[0], 2.2, q[1]],
              [p[0], 2.2, p[1]],
              [0, 3.15, 0],
            ];
          M.poly(t, null, plain, col(top));
          M.poly([...t].reverse(), null, plain, col(top));
          const f = [
            [p[0], 1.95, p[1]],
            [q[0], 1.95, q[1]],
            [q[0], 2.2, q[1]],
            [p[0], 2.2, p[1]],
          ];
          M.poly(f, null, plain, col(top));
          M.poly([...f].reverse(), null, plain, col(top));
        }
        B(M, -1.35, 1.35, 0.7, 0.76, 0.55, 1.3, plain, '#e9e2d0');
        M.poly(
          [
            [-1.35, 0.05, 1.31],
            [1.35, 0.05, 1.31],
            [1.35, 0.76, 1.31],
            [-1.35, 0.76, 1.31],
          ],
          null,
          plain,
          col(prod.cloth),
        );
        for (const s of [-1, 1])
          M.poly(
            s > 0
              ? [
                  [1.36, 0.05, 1.3],
                  [1.36, 0.05, 0.55],
                  [1.36, 0.76, 0.55],
                  [1.36, 0.76, 1.3],
                ]
              : [
                  [-1.36, 0.05, 0.55],
                  [-1.36, 0.05, 1.3],
                  [-1.36, 0.76, 1.3],
                  [-1.36, 0.76, 0.55],
                ],
            null,
            plain,
            col(prod.cloth),
          );
        prod.items.forEach((c, i) => {
          const x = -1.05 + i * 0.7;
          B(M, x - 0.28, x + 0.28, 0.76, 0.88, 0.62, 1.22, wood, '#a58a5f');
          for (let k = 0; k < 12; k++) {
            const X = x - 0.2 + (k % 4) * 0.135,
              Z = 0.72 + Math.floor(k / 4) * 0.19;
            turn(
              M,
              X,
              0.84,
              Z,
              [
                [0.001, 0],
                [0.055, 0.02],
                [0.072, 0.065],
                [0.055, 0.11],
                [0.001, 0.13],
              ],
              8,
              paint,
              c,
            );
          }
        });
      });
  const P = [
      { cloth: '#3f6b57', items: ['#b3261e', '#d98a1f', '#4e7a35', '#7a3560'] },
      { cloth: '#b6483a', items: ['#e7c94c', '#c23b2b', '#6e8f3a', '#e8e2cc'] },
      { cloth: '#caa24a', items: ['#c98f52', '#b67b3e', '#e2c89a', '#8d5a2e'] },
      { cloth: '#4f6f8c', items: ['#f0e9da', '#e08fa0', '#d3476a', '#f2c84b'] },
    ],
    M = [0, 1, 2, 3].map((i) => tent(C[i], P[i]));
  M.forEach((m, k) =>
    G.add(
      inst(
        m,
        at.filter((_, i) => i % 4 === k).map(([u, v, s]) => [u, gy(u, -v), -v, s > 0 ? -PI / 2 : PI / 2]),
      ),
    ),
  );
  G.userData.at = at;
  return G;
}

export const _T = { park, market };

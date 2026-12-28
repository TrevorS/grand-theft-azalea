// Out in the county: Tybee's lighthouse and pier, Cockspur light, Fort Pulaski, the port cranes, water towers, and the airfield.
import * as THREE from 'three';
import { Shape } from './shape.js';
const { sin, cos, PI, hypot, atan2, max, min, abs, round, floor, ceil } = Math;

const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 8: 'abcdefg', 9: 'abcdfg' };
export function sights(CO) {
  const J = CO.J,
    L = J.lm,
    G = new THREE.Group(),
    y = (u, v) => CO.gr(u, -v),
    add = (S, o) => {
      const m = S.mesh(o);
      m.matrixAutoUpdate = false;
      G.add(m);
      return m;
    },
    solid = [];
  const stand = (u, v, r) => solid.push({ x: u, z: -v, r });
  // ---- Tybee Island light: 1773 below, 1867 above; black, white, black; a first-order lens
  {
    const [u, v] = L.tybee,
      S = new Shape(),
      g = y(u, v);
    S.at(u, g, -v);
    S.col('#1b1c1e').drum(0, 0, 5.4, 4.35, -1, 15.5, 8);
    S.col('#e9e6dd').drum(0, 0, 4.35, 3.6, 15.5, 28, 8);
    S.col('#1b1c1e').drum(0, 0, 3.6, 3.1, 28, 37, 8);
    S.drum(0, 0, 3.4, 4.3, 37, 38, 16);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 2 * PI;
      S.rod([cos(a) * 4.2, 38, sin(a) * 4.2], [cos(a) * 4.2, 39.1, sin(a) * 4.2], 0.03);
    }
    S.col('#ffe6b0', 1).drum(0, 0, 1.7, 1.7, 38, 41.4, 16);
    S.col('#1b1c1e').drum(0, 0, 2.2, 0.2, 41.4, 43.4, 16).drum(0, 0, 0.25, 0.25, 43.4, 44.4, 8);
    S.col('#d8d2c2');
    for (let k = 0; k < 6; k++) S.box(-0.4, 0.4, 5 + k * 5.4, 6.4 + k * 5.4, 3.4 - k * 0.12, 5.2 - k * 0.27);
    // the keepers' cottages
    for (const [dx, dz, w, d, h] of [
      [-26, 8, 12, 9, 6.4],
      [-22, 27, 11, 8, 4.4],
      [15, 26, 8, 7, 3.8],
    ]) {
      S.col('#e8e3d6').box(dx - w / 2, dx + w / 2, -0.4, h, dz - d / 2, dz + d / 2);
      S.col('#7c2f28');
      const r = h + d * 0.32;
      S.quad(
        [dx - w / 2 - 0.5, h, dz + d / 2 + 0.6],
        [dx + w / 2 + 0.5, h, dz + d / 2 + 0.6],
        [dx + w / 2 + 0.5, r, dz],
        [dx - w / 2 - 0.5, r, dz],
      );
      S.quad(
        [dx + w / 2 + 0.5, h, dz - d / 2 - 0.6],
        [dx - w / 2 - 0.5, h, dz - d / 2 - 0.6],
        [dx - w / 2 - 0.5, r, dz],
        [dx + w / 2 + 0.5, r, dz],
      );
      S.col('#ffd9a0', 1);
      for (let q = -1; q <= 1; q++)
        S.box(dx + q * w * 0.28 - 0.5, dx + q * w * 0.28 + 0.5, 1.2, 2.9, dz + d / 2, dz + d / 2 + 0.05);
      solid.push({ o: [u + dx, -v + dz, 1, 0, w / 2, d / 2] });
    }
    stand(u, v, 5.2);
    add(S);
    // its beam, turning through the haze
    const B = new THREE.Mesh(
      new THREE.CylinderGeometry(26, 0.9, 700, 20, 1, true).translate(0, 350, 0).rotateX(PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { n: { value: 0 } },
        vertexShader: 'varying float a;void main(){a=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform float n;varying float a;void main(){gl_FragColor=vec4(vec3(1.,.9,.66)*n*.09*pow(1.-a,2.5),1.);}',
      }),
    );
    B.position.set(u, g + 39.8, -v);
    G.add(B);
    CO.beam = B;
  }
  // ---- Cockspur light, on its oyster bed, shaped like a ship's prow at the foot
  for (const [k, h, c] of [
    ['cockspur', 13, '#e4dfd2'],
    ['bloody', 24, '#dcd6c8'],
  ]) {
    const [u, v] = L[k],
      S = new Shape().at(u, max(-12.4, y(u, v)), -v);
    S.col('#7d776a').drum(0, 0, 5.5, 4.6, -1.5, 1.4, 12);
    S.col(c).drum(0, 0, 2.7, 1.9, 1, h, 14);
    S.col('#2a2c2e').drum(0, 0, 2.3, 2.3, h, h + 0.4, 14);
    S.col('#ffe6b0', 1).drum(0, 0, 1.2, 1.2, h + 0.4, h + 2, 10);
    S.col('#2a2c2e').drum(0, 0, 1.5, 0.1, h + 2, h + 3.2, 10);
    stand(u, v, 3);
    add(S);
  }
  // ---- Tybee pier and pavilion, out past the breakers
  {
    const [u, v] = L.pier,
      S = new Shape(),
      dx = 0.94,
      dv = -0.34, // seaward
      th = atan2(dx, -dv),
      g = -7.4;
    S.at(u, g, -v, th);
    S.col('#8a7a63').box(-3, 3, -0.35, 0, -70, 150);
    S.box(-14, 14, -0.35, 0.02, 126, 154);
    S.box(-17, 17, -0.35, 0.02, -26, 8);
    S.col('#5d5143');
    for (let z = -66; z < 152; z += 9) for (const x of [-2.6, 2.6]) S.box(x - 0.2, x + 0.2, -8.5, -0.3, z - 0.2, z + 0.2);
    for (const [a, b, c, d] of [
      [-13, 13, 128, 152],
      [-16, 16, -24, 6],
    ])
      for (let x = a; x <= b; x += 6.4) for (const z of [c, d]) S.box(x - 0.2, x + 0.2, -8.5, -0.3, z - 0.2, z + 0.2);
    S.col('#cfc6b4');
    for (const x of [-3, 3])
      for (let z = -68; z < 126; z += 3) {
        if (z > -28 && z < 9) continue;
        S.box(x - 0.05, x + 0.05, 0, 1.1, z - 0.05, z + 0.05);
        S.box(x - 0.05, x + 0.05, 1.02, 1.12, z, z + 3);
      }
    const roof = (w, z0, z1, h, r) => {
      const c = (z0 + z1) / 2,
        d = (z1 - z0) / 2;
      S.col('#d9d2c2');
      for (let x = -w + 0.6; x <= w; x += (2 * w - 1.2) / 5)
        for (const z of [z0 + 0.6, z1 - 0.6]) S.box(x - 0.16, x + 0.16, 0, h, z - 0.16, z + 0.16);
      S.col('#3e6b66');
      const o = 1.4,
        k = max(0, w - d);
      S.quad([-w - o, h, z1 + o], [w + o, h, z1 + o], [k, h + r, c], [-k, h + r, c]);
      S.quad([w + o, h, z0 - o], [-w - o, h, z0 - o], [-k, h + r, c], [k, h + r, c]);
      S.tri([w + o, h, z1 + o], [w + o, h, z0 - o], [k, h + r, c]);
      S.tri([-w - o, h, z0 - o], [-w - o, h, z1 + o], [-k, h + r, c]);
      S.col('#ffd28a', 1);
      for (let x = -w + 2; x < w; x += 4) S.box(x - 0.15, x + 0.15, h - 0.5, h - 0.2, c - 0.15, c + 0.15);
    };
    roof(16, -24, 6, 4.2, 5);
    roof(9, 131, 149, 3.6, 3);
    add(S);
    CO.decks = [
      { x: u, z: -v, s: sin(th), c: cos(th), b: [-17, 17, -26, 8], y: g },
      { x: u, z: -v, s: sin(th), c: cos(th), b: [-3, 3, -78, 154], y: g },
      { x: u, z: -v, s: sin(th), c: cos(th), b: [-14, 14, 126, 154], y: g },
    ];
  }
  // ---- Fort Pulaski: five brick sides, the gorge, the moat
  {
    const [u, v] = L.fort,
      S = new Shape().at(u, max(-10.6, y(u, v)), -v, 0.5),
      P = [
        [0, 58],
        [55, 18],
        [38, -44],
        [-38, -44],
        [-55, 18],
      ];
    P.forEach((a, i) => {
      const b = P[(i + 1) % 5],
        l = hypot(b[0] - a[0], b[1] - a[1]),
        k = 0.82,
        q = (p, s) => [p[0] * s, p[1] * s];
      const [A, B, C, D] = [a, b, q(b, k), q(a, k)];
      S.col('#8d4f38').hull([
        [A[0], -1, A[1]],
        [B[0], -1, B[1]],
        [C[0], -1, C[1]],
        [D[0], -1, D[1]],
        [A[0], 7.6, A[1]],
        [B[0], 7.6, B[1]],
        [C[0], 7.6, C[1]],
        [D[0], 7.6, D[1]],
      ]);
      S.col('#6f8a45').hull([
        [A[0] * 0.98, 7.6, A[1] * 0.98],
        [B[0] * 0.98, 7.6, B[1] * 0.98],
        [C[0], 7.6, C[1]],
        [D[0], 7.6, D[1]],
        [A[0] * 0.96, 8.3, A[1] * 0.96],
        [B[0] * 0.96, 8.3, B[1] * 0.96],
        [C[0], 8.3, C[1]],
        [D[0], 8.3, D[1]],
      ]);
      S.col('#241812');
      for (let s = 5; s < l - 4; s += 5.2) {
        const t = s / l,
          x = a[0] + (b[0] - a[0]) * t,
          z = a[1] + (b[1] - a[1]) * t,
          n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l],
          o = n[0] * x + n[1] * z > 0 ? 1 : -1,
          e = [((b[0] - a[0]) / l) * 0.6, ((b[1] - a[1]) / l) * 0.6],
          m = [n[0] * o * 0.06, n[1] * o * 0.06];
        S.quad(
          [x - e[0] + m[0], 2.2, z - e[1] + m[1]],
          [x + e[0] + m[0], 2.2, z + e[1] + m[1]],
          [x + e[0] + m[0], 3.4, z + e[1] + m[1]],
          [x - e[0] + m[0], 3.4, z - e[1] + m[1]],
        );
      }
      const c = cos(0.5),
        s = sin(0.5),
        m = [((A[0] + C[0]) / 2 + (B[0] + D[0]) / 2) / 2, ((A[1] + C[1]) / 2 + (B[1] + D[1]) / 2) / 2],
        dx = (b[0] - a[0]) / l,
        dz = (b[1] - a[1]) / l,
        w = (q) => [u + q[0] * c + q[1] * s, -v - q[0] * s + q[1] * c],
        [X, Z] = w(m),
        d2 = [dx * c + dz * s, -dx * s + dz * c];
      solid.push({ o: [X, Z, d2[0], d2[1], (l * (1 + k)) / 4 + 1, 5] });
    });
    add(S, { r: 0.9 });
  }
  // ---- ship-to-shore cranes along the Garden City docks
  {
    const S = new Shape(),
      a = L.ca,
      ry = PI / 2 + a; // the boom reaches out over the water
    L.crane.forEach(([u, v], i) => {
      if (i % 4 === 3) return;
      const g = max(y(u, v), -9.6),
        c = i % 3 ? '#2f63a8' : '#d9dcdc',
        up = i % 5 === 2;
      S.at(u, g, -v, ry).col(c);
      for (const x of [-9, 9]) {
        for (const z of [-15, 15]) S.box(x - 0.8, x + 0.8, 0, z > 0 ? 46 : 42, z - 0.8, z + 0.8);
        S.box(x - 0.6, x + 0.6, 13, 15, -15, 15);
        S.rod([x, 14, -15], [x, 41, 15], 0.45);
      }
      for (const z of [-15, 15]) S.box(-9, 9, 13, 14.6, z - 0.6, z + 0.6);
      S.box(-3.5, 3.5, 41, 43.2, -34, 17);
      if (up) S.rod([-2.6, 42, 16], [-2.6, 92, 34], 0.9).rod([2.6, 42, 16], [2.6, 92, 34], 0.9);
      else S.box(-3.2, -1.8, 41, 43, 16, 76).box(1.8, 3.2, 41, 43, 16, 76);
      for (const x of [-4, 4]) S.rod([x, 43, 15], [0, 66, 13], 0.6).rod([x, 43, -13], [0, 66, 13], 0.5);
      if (!up) for (const x of [-2.5, 2.5]) S.rod([0, 66, 13], [x, 43, 72], 0.22).rod([0, 66, 13], [x, 43, 46], 0.22);
      S.rod([0, 66, 13], [0, 43, -33], 0.22);
      S.col('#c9ccc8').box(-4.5, 4.5, 43.2, 48.5, -31, -15);
      S.col('#ff4638', 2).box(-0.35, 0.35, 66, 66.9, 12.6, 13.4);
      S.col('#ffe2b0', 1);
      for (const z of [-12, 0, 12]) S.box(-3, 3, 40.4, 40.9, z - 0.3, z + 0.3);
      solid.push({ x: u, z: -v, r: 3 });
    });
    // the container yard behind them, stacked by the row
    const col = ['#8c2f25', '#1f4f86', '#2c6b48', '#c1772a', '#d8d5cc', '#5a5f66', '#7a1f4a'];
    let n = 0;
    const T = [];
    L.crane.forEach(([u, v], i) => {
      const nx = cos(a),
        nv = sin(a);
      for (let r = 0; r < 9; r++)
        for (let k = 0; k < 5; k++) {
          const d = 78 + r * 27,
            t = (k - 2) * 28,
            U = u - nx * d - nv * t,
            V = v - nv * d + nx * t;
          if (CO.land(U, -V, 2) > 0.2 || sin(i * 12.9 + r * 7.7 + k * 3.1) > 0.72) continue;
          T.push([U, V, 1 + ((i * 7 + r * 3 + k * 5) % 5), n++]);
        }
    });
    const box = new Shape().col('#ffffff').box(-6, 6, 0, 2.6, -1.22, 1.22).geo(),
      I = [];
    for (const [U, V, h, s] of T)
      for (let q = 0; q < 6; q++) for (let j = 0; j < h; j++) if ((s * 31 + q * 7 + j * 13) % 11 > j * 2) I.push([U, V, q, j, s]);
    const o = new THREE.InstancedMesh(box, new Shape().col('#fff').box(0, 1, 0, 1, 0, 1).mesh({ r: 0.7 }).material, I.length),
      M = new THREE.Matrix4(),
      C = new THREE.Color();
    I.forEach(([U, V, q, j, s], i) => {
      const e = (q - 2.5) * 2.9;
      M.makeRotationY(a + PI / 2).setPosition(U + cos(a) * e, y(U, V) + j * 2.6, -(V + sin(a) * e));
      o.setMatrixAt(i, M);
      o.setColorAt(i, C.set(col[(s * 5 + q * 3 + j * 11) % 7]));
    });
    o.computeBoundingSphere();
    o.castShadow = o.receiveShadow = true;
    G.add(o);
    add(S, { r: 0.5 });
  }
  // ---- water towers
  {
    const S = new Shape();
    L.tower.forEach(([u, v], i) => {
      S.at(u, y(u, v), -v).col(i % 3 ? '#cfd6d4' : '#a9c6cf');
      if (i % 2) {
        for (let k = 0; k < 6; k++)
          S.rod([cos(k * 1.047) * 8, 0, sin(k * 1.047) * 8], [cos(k * 1.047) * 5.5, 30, sin(k * 1.047) * 5.5], 0.35);
        S.drum(0, 0, 0.9, 0.9, 0, 30, 10)
          .drum(0, 0, 3, 7.4, 28, 32, 20)
          .drum(0, 0, 7.4, 7.4, 32, 38, 20)
          .drum(0, 0, 7.4, 0.4, 38, 41.5, 20);
      } else
        S.drum(0, 0, 4, 2.4, 0, 5, 20)
          .drum(0, 0, 2.4, 2.4, 5, 30, 20)
          .drum(0, 0, 2.4, 9, 30, 36, 24)
          .drum(0, 0, 9, 9, 36, 40, 24)
          .drum(0, 0, 9, 1, 40, 45, 24);
      S.col('#ff4638', 2).box(-0.3, 0.3, 45, 45.7, -0.3, 0.3);
      stand(u, v, 3);
    });
    add(S);
  }
  // ---- the airfield: runways, taxiways, paint, edge lights
  const RW = [];
  {
    const A = J.air,
      S = new Shape(),
      W = new Shape(),
      E = [];
    const strip = (Q, P, w, c, lift) => {
      Q.at().col(c);
      for (let i = 1; i < P.length; i++) {
        const a = P[i - 1],
          b = P[i],
          l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
          m = max(1, ceil(l / 25)),
          t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
          p = (s, o) => {
            const u = a[0] + t[0] * s + t[1] * o,
              v = a[1] + t[1] * s - t[0] * o;
            return [u, y(u, v) + lift, -v];
          };
        for (let k = 0; k < m; k++) {
          const s0 = (l * k) / m,
            s1 = (l * (k + 1)) / m;
          for (const [o0, o1] of w > 20
            ? [
                [-w / 2, 0],
                [0, w / 2],
              ]
            : [[-w / 2, w / 2]])
            Q.quad(p(s0, o0), p(s0, o1), p(s1, o1), p(s1, o0));
        }
      }
    };
    for (const p of A.apron) {
      const T = THREE.ShapeUtils.triangulateShape(
        p.map((q) => new THREE.Vector2(...q)),
        [],
      );
      S.at().col('#8b8a84');
      for (const t of T) S.tri(...t.map((k) => [p[k][0], y(...p[k]) + 0.06, -p[k][1]]));
    }
    for (const t of A.taxi) strip(S, t, 19, '#5b5a57', 0.09);
    const R = A.runway.filter((r) => !r[1]).map((r) => [r[2][0], r[2][r[2].length - 1]]);
    // pieces that run on from one another are one runway
    for (let ch = 1; ch;) {
      ch = 0;
      for (let i = 0; i < R.length; i++)
        for (let j = i + 1; j < R.length; j++) {
          const d = (a, b) => hypot(a[0] - b[0], a[1] - b[1]),
            dir = (r) => atan2(r[1][1] - r[0][1], r[1][0] - r[0][0]);
          if (abs(sin(dir(R[i]) - dir(R[j]))) > 0.03) continue;
          const Q = [R[i][0], R[i][1], R[j][0], R[j][1]];
          if (min(d(Q[0], Q[2]), d(Q[0], Q[3]), d(Q[1], Q[2]), d(Q[1], Q[3])) > 60) continue;
          let b = [0, Q[0], Q[1]];
          for (const e of Q) for (const f of Q) if (d(e, f) > b[0]) b = [d(e, f), e, f];
          R[i] = [b[1], b[2]];
          R.splice(j, 1);
          ch = 1;
          break;
        }
    }
    R.sort((a, b) => hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]) - hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]));
    R.slice(0, 2).forEach(([a, b]) => {
      const l = hypot(b[0] - a[0], b[1] - a[1]),
        t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
        w = 46,
        P = (s, o, h = 0.17) => {
          const u = a[0] + t[0] * s + t[1] * o,
            v = a[1] + t[1] * s - t[0] * o;
          return [u, y(u, v) + h, -v];
        },
        q = (s0, s1, o0, o1) => W.quad(P(s0, o0), P(s0, o1), P(s1, o1), P(s1, o0));
      strip(S, [a, b], w, '#46464a', 0.13);
      W.at().col('#e4e2da');
      for (let s = 130; s < l - 130; s += 61) q(s, s + 36, -0.45, 0.45);
      for (const o of [-w / 2 + 1.2, w / 2 - 1.2]) for (let s = 0; s < l; s += 25) q(s, min(l, s + 25), o - 0.45, o + 0.45);
      // true heading, for the numbers
      const nums = [0, 1].map((e) => {
        const f = e ? -1 : 1,
          // the game's axes are turned 17 degrees from true north, and the compass another 7
          h = ((((atan2(t[0] * f, t[1] * f) * 180) / PI + 17 + 7) % 360) + 360) % 360;
        return round(h / 10) || 36;
      });
      for (const e of [0, 1]) {
        const X = (s) => (e ? l - s : s),
          sg = e ? -1 : 1;
        for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) q(X(8), X(52), sd * (3 + k * 3.2), sd * (3 + k * 3.2 + 1.7));
        for (const sd of [-1, 1]) q(X(300), X(345), sd * 6, sd * 14);
        for (const d of [150, 450])
          for (const sd of [-1, 1])
            for (let k = 0; k < 3; k++) if (d < 400 || k < 2) q(X(d), X(d + 22), sd * (8 + k * 3), sd * (10 + k * 3));
        const str = String(nums[e])
          .padStart(2, '0')
          .replace(/[34567]/g, (c) => c);
        [...str].forEach((c, i) => {
          const o = (i ? 4.2 : -4.2) * 1,
            m = SEG[c] || 'abcdefg',
            bar = {
              a: [16, 18, -2.6, 2.6],
              d: [0, 2, -2.6, 2.6],
              g: [8, 10, -2.6, 2.6],
              f: [9, 18, -2.6, -1.2],
              b: [9, 18, 1.2, 2.6],
              e: [0, 9, -2.6, -1.2],
              c: [0, 9, 1.2, 2.6],
            };
          for (const z of m) {
            const [s0, s1, o0, o1] = bar[z];
            q(X(64 + s0), X(64 + s1), sg * (o + o0), sg * (o + o1));
          }
        });
        RW.push({ n: nums[e], p: e ? b : a, d: [t[0] * sg, t[1] * sg], l });
      }
      for (let s = 0; s <= l; s += 60) for (const o of [-w / 2 - 1.5, w / 2 + 1.5]) E.push(...P(s, o, 0.5), 1, 0.93, 0.8);
      for (const e of [0, 1]) for (let o = -21; o <= 21; o += 6) E.push(...P(e ? l + 4 : -4, o, 0.5), 0.2, 1, 0.4);
      for (let k = 1; k < 9; k++)
        for (let o = -9; o <= 9; o += 3) for (const e of [0, 1]) E.push(...P(e ? l + 40 * k : -40 * k, o, 0.9), 1, 0.95, 0.85);
    });
    for (const t of A.taxi)
      for (let i = 1; i < t.length; i++) {
        const l = hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]);
        for (let s = 0; s < l; s += 40)
          for (const o of [-10.5, 10.5]) {
            const x = (t[i][0] - t[i - 1][0]) / l,
              z = (t[i][1] - t[i - 1][1]) / l,
              u = t[i - 1][0] + x * s + z * o,
              v = t[i - 1][1] + z * s - x * o;
            E.push(u, y(u, v) + 0.4, -v, 0.15, 0.35, 1);
          }
      }
    const a = add(S, { r: 0.92, cast: false }),
      b = add(W, { r: 0.8, cast: false });
    b.renderOrder = 1;
    const n = E.length / 6,
      g = new THREE.BufferGeometry(),
      Pp = new Float32Array(n * 3),
      Cc = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      Pp.set(E.slice(i * 6, i * 6 + 3), i * 3);
      Cc.set(E.slice(i * 6 + 3, i * 6 + 6), i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(Pp, 3));
    g.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
    const pts = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { n: CO.lamps.material.uniforms.n, h: CO.lamps.material.uniforms.h },
        vertexShader:
          'attribute vec3 color;uniform float h;varying vec3 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(h*.9/length(p.xyz),2.,10.);}',
        fragmentShader:
          'uniform float n;varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(.12+n*1.3)*max(0.,1.-r),1.);}',
      }),
    );
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    G.add(pts);
    // the tower
    const T = new Shape(),
      tu = -11240,
      tv = 3700;
    T.at(tu, y(tu, tv), -tv).col('#d9d4c7').drum(0, 0, 4.4, 3.6, -1, 31, 8).col('#c8c3b5').drum(0, 0, 3.6, 6, 31, 33.5, 8);
    T.col('#27414b').drum(0, 0, 6, 6.9, 33.5, 37.5, 8).col('#d9d4c7').drum(0, 0, 7.4, 6.6, 37.5, 38.6, 8);
    T.col('#ff4638', 2).box(-0.3, 0.3, 38.6, 42, -0.3, 0.3);
    stand(tu, tv, 5);
    add(T);
  }
  CO.extra = solid;
  CO.runways = RW;
  CO.g.add(G);
  return G;
}

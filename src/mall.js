// Oglethorpe Mall, walk-in. The concourse follows the skylights in the 2025 aerial photo: a glass court in the middle, a long arm
// each way, a wing to the south-east, the food court behind the curved glass.
import { M } from './kinds.js';
import { U } from './world.js';
import * as THREE from 'three';
const { min, max, abs, floor, round, hypot, PI, sin, cos } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  lp = (a, b, t) => a + (b - a) * t,
  fr = (x) => x - floor(x),
  lin = (h) => {
    const c = new THREE.Color(h);
    return [c.r, c.g, c.b];
  };
export const O = [194, 7818],
  TH = Math.atan2(0.736, 0.677);
const A = [cos(TH), -sin(TH)],
  N = [-sin(TH), -cos(TH)]; // world x,z of the two local axes
export const toW = (x, y) => [O[0] + A[0] * x + N[0] * y, O[1] + A[1] * x + N[1] * y];
export const toL = (X, Z) => [(X - O[0]) * A[0] + (Z - O[1]) * A[1], (X - O[0]) * N[0] + (Z - O[1]) * N[1]];
// walkable floor: x0, x1, y0, y1, ceiling
const HALL = [
  [-140, 92, -6, 6, 5.2],
  [-14, 14, -14, 14, 9.2],
  [-8.5, 1.5, 14, 69, 5.2],
  [-6, 6, -150, -14, 5.2],
  [-105, -93, -36, -6, 5.2],
  [-124, -74, -78, -36, 7.4],
  [-103, -95, -93, -78, 4.4],
];
const DOORS = [
  [-3.5, 67.5, 0, 1, 4],
  [-99, -91.6, 0, -1, 3.4],
];
const SKY = [68, 52.5, 37, 22, -27, -63, -80, -94, -119];
export const inside = (X, Z, g = 0) => {
  const [x, y] = toL(X, Z);
  return HALL.some(([a, b, c, d]) => x > a - g && x < b + g && y > c - g && y < d + g);
};
// the part of an outside wall that has to stay open, as fractions of its length
export function gap(a, b) {
  const p = toL(...a),
    q = toL(...b);
  for (const [x, y, , , w] of DOORS) {
    if (abs(p[1] - q[1]) > abs(p[0] - q[0]) || abs((p[1] + q[1]) / 2 - y) > 5) continue;
    const t0 = (x - w - p[0]) / (q[0] - p[0]),
      t1 = (x + w - p[0]) / (q[0] - p[0]),
      s = [min(t0, t1), max(t0, t1)];
    if (s[1] > 0 && s[0] < 1) return [clamp(s[0], 0, 1), clamp(s[1], 0, 1)];
  }
  return null;
}
const SHOP = [
    'Shoe store',
    'Records',
    'Denim',
    'Candles',
    'Jewelers',
    'Toys',
    'Games',
    'Sunglasses',
    'Perfume',
    'Books',
    'Sneakers',
    'Hats',
    'Luggage',
    'Kitchen',
    'Formalwear',
    'Eyeglasses',
    'Arcade',
    'Posters',
    'Baby clothes',
    'Watches',
    'Swimwear',
    'Pets',
    'Music',
    'Socks',
  ],
  FOOD = ['Pretzels', 'Teriyaki', 'Gyros', 'Pizza', 'Wings', 'Cajun', 'Smoothies', 'Burgers', 'Cookies', 'Tacos'],
  COL = ['#8e2a22', '#1f4f7a', '#c7842a', '#2d6a47', '#5a2a5c', '#1c6470', '#b0482a', '#23262a', '#d9c7a0', '#d46a8a'].map(lin),
  TABBY = lin('#d9cdb4'),
  WHITE = lin('#efeae0'),
  WOOD = lin('#b9aa92'),
  DARK = lin('#22262a');

export function* buildMall(T, Build, Fr, houseMat, names) {
  const B = new Build(),
    y0 = T.y(...toW(0, 0)) + 0.06,
    f = new Fr(B, O[0], O[1], y0, TH);
  // Fr keeps z pointing the other way round, which matches toW
  const word = (t, a, b, m, h, ink, plate) =>
    T.words.push([f, t, hypot(b[0] - a[0], b[1] - a[1]), h, m, 0, ink, plate, 0, [a, b]]);
  const quad = (p, h, K, C) => f.top(p[0], p[1], p[2], p[3], h, K, C);
  const box = (x, y, z) => toW(x, y);
  // ---- floors and ceilings, without doubling where rooms overlap
  const cut = [];
  for (const h of HALL) {
    let L = [h.slice(0, 4)];
    for (const c of cut) {
      const n = [];
      for (const [a, b, p, q] of L) {
        const x0 = max(a, c[0]),
          x1 = min(b, c[1]),
          z0 = max(p, c[2]),
          z1 = min(q, c[3]);
        if (x0 >= x1 || z0 >= z1) {
          n.push([a, b, p, q]);
          continue;
        }
        if (a < x0) n.push([a, x0, p, q]);
        if (x1 < b) n.push([x1, b, p, q]);
        if (p < z0) n.push([x0, x1, p, z0]);
        if (z1 < q) n.push([x0, x1, z1, q]);
      }
      L = n;
    }
    cut.push(h);
    for (const r of L)
      for (let x = r[0]; x < r[1]; x += 20)
        for (let y = r[2]; y < r[3]; y += 20) quad([x, min(r[1], x + 20), y, min(r[3], y + 20)], 0, M.TILE, [0.62, 0.57, 0.48]);
  }
  // the court comes first above, so the long hall is drawn in two parts there
  const court = HALL[1],
    ceil = (a, b, p, q, h) => {
      quad([a, b, p, q], h, M.CEIL, WHITE);
    };
  const holes = SKY.map((x) => [x - 2.3, x + 2.3, -2.3, 2.3]);
  const strip = (x0, x1, h) => {
    const S = holes.filter((s) => s[0] > x0 && s[1] < x1).sort((a, b) => a[0] - b[0]);
    let x = x0;
    for (const s of S) {
      ceil(x, s[0], -6, 6, h);
      ceil(s[0], s[1], -6, s[2], h);
      ceil(s[0], s[1], s[3], 6, h);
      const W = (a, b) => f.wall(a, b, h, 9, M.INWALL, WHITE);
      W([s[0], s[2]], [s[1], s[2]]);
      W([s[1], s[2]], [s[1], s[3]]);
      W([s[1], s[3]], [s[0], s[3]]);
      W([s[0], s[3]], [s[0], s[2]]);
      quad(s, 9, M.SKYL, WHITE);
      x = s[1];
    }
    ceil(x, x1, -6, 6, h);
  };
  strip(-140, -14, 5.2);
  strip(14, 92, 5.2);
  ceil(-8.5, 1.5, 14, 69, 5.2);
  ceil(-6, 6, -150, -14, 5.2);
  ceil(-105, -93, -36, -6, 5.2);
  ceil(-103, -95, -93, -78, 4.4);
  // glass vault over the court, with white ribs
  for (let i = 0; i < 7; i++) {
    const x0 = -14 + i * 4,
      x1 = x0 + 4,
      z = (x) => 7.6 + 2 * (1 - (x / 14) ** 2);
    f.B.quad(
      f.P(x0, -14, z(x0)),
      f.P(x1, -14, z(x1)),
      f.P(x1, 14, z(x1)),
      f.P(x0, 14, z(x0)),
      [0, 0],
      [4, 0],
      [4, 28],
      [0, 28],
      [M.SKYL, 0, 4, 28],
      WHITE,
    );
    f.box(x0 - 0.12, x0 + 0.12, -14, 14, z(x0) - 0.4, z(x0) - 0.04, M.INWALL, WHITE);
  }
  for (const y of [-7, 0, 7])
    for (let i = 0; i < 7; i++) {
      const x0 = -14 + i * 4,
        z = 7.45 + 2 * (1 - ((x0 + 2) / 14) ** 2);
      f.box(x0, x0 + 4, y - 0.09, y + 0.09, z - 0.3, z - 0.06, M.INWALL, WHITE);
    }
  // food court: a sloped glass front toward the south
  ceil(-124, -74, -58, -36, 7.4);
  f.B.quad(
    f.P(-124, -78, 4.6),
    f.P(-74, -78, 4.6),
    f.P(-74, -58, 7.4),
    f.P(-124, -58, 7.4),
    [0, 0],
    [50, 0],
    [50, 20],
    [0, 20],
    [M.SKYL, 0, 50, 20],
    WHITE,
  );
  yield;
  // ---- walls: every edge of a hall that is not open to another hall
  const E = [];
  HALL.forEach((h, i) => {
    const [a, b, c, d, H] = h;
    for (const [p, q, n] of [
      [
        [a, d],
        [b, d],
        [0, -1],
      ],
      [
        [b, c],
        [a, c],
        [0, 1],
      ],
      [
        [b, d],
        [b, c],
        [-1, 0],
      ],
      [
        [a, c],
        [a, d],
        [1, 0],
      ],
    ]) {
      const L = hypot(q[0] - p[0], q[1] - p[1]),
        t = [0, L];
      const at = (s) => [lp(p[0], q[0], s / L), lp(p[1], q[1], s / L)];
      for (const o of HALL)
        if (o !== h)
          for (const v of [o[0], o[1]]
            .map((x) => (q[0] !== p[0] ? ((x - p[0]) / (q[0] - p[0])) * L : -1))
            .concat([o[2], o[3]].map((y) => (q[1] !== p[1] ? ((y - p[1]) / (q[1] - p[1])) * L : -1))))
            if (v > 0 && v < L) t.push(v);
      t.sort((x, y) => x - y);
      for (let k = 0; k < t.length - 1; k++) {
        if (t[k + 1] - t[k] < 0.05) continue;
        const m = at((t[k] + t[k + 1]) / 2),
          u = [m[0] - n[0] * 0.3, m[1] - n[1] * 0.3],
          o = HALL.find((r) => r !== h && u[0] > r[0] && u[0] < r[1] && u[1] > r[2] && u[1] < r[3]);
        E.push({ a: at(t[k]), b: at(t[k + 1]), n, H, L: t[k + 1] - t[k], open: o ? o[4] : 0, i });
      }
    }
  });
  let si = 0,
    fi = 0;
  const own = names.filter(
    (s) => s.length < 22 && !/caf|cajun|gyro|burger|market|repair|court|gap|steak|crab|macaroni|restaurant|expr/i.test(s),
  );
  const solid = (a, b, th = 0.12, h = 9) => {
    const p = toW(...a),
      q = toW(...b),
      l = hypot(q[0] - p[0], q[1] - p[1]) || 1;
    T.solid(
      {
        o: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (q[0] - p[0]) / l, (q[1] - p[1]) / l, l / 2, th],
        x: (p[0] + q[0]) / 2,
        z: (p[1] + q[1]) / 2,
        h: y0 + h,
      },
      l / 2 + 1,
    );
  };
  const post = (x, y, r, h = 3) => {
    const p = toW(x, y);
    T.solid({ x: p[0], z: p[1], r, h: y0 + h }, r + 1);
  };
  for (const e of E) {
    const at = (s, o = 0) => [lp(e.a[0], e.b[0], s / e.L) + e.n[0] * o, lp(e.a[1], e.b[1], s / e.L) + e.n[1] * o],
      wall = (s0, s1, h0, h1, K, C, o = 0, sd = 0) => f.wall(at(s0, o), at(s1, o), h0, h1, K, C, sd);
    if (e.open) {
      if (e.H > e.open + 0.05) wall(0, e.L, e.open, e.H + 0.6, M.INWALL, TABBY);
      continue;
    }
    // outside doors
    const dr = DOORS.find(
      (d) => abs(d[3]) && e.n[1] === -d[3] && abs(e.a[1] - d[1]) < 3 && min(e.a[0], e.b[0]) < d[0] && max(e.a[0], e.b[0]) > d[0],
    );
    if (dr) {
      wall(0, e.L, 3.1, e.H, M.INWALL, TABBY);
      const m = e.L / 2;
      for (const s of [m - dr[4], m - 0.12, m + dr[4] - 0.24]) {
        const p = at(s + 0.12, 0.1);
        f.box(p[0] - 0.1, p[0] + 0.1, p[1] - 0.1, p[1] + 0.1, 0, 3.1, M.TRIM, DARK);
      }
      word('Exit', at(m - 0.6, 0.06), at(m + 0.6, 0.06), 3.45, 0.42, '#ffffff', '#1b6b46');
      continue;
    }
    const food = e.i === 5;
    // the anchors close off the ends of the halls
    if (e.L > 9 && e.L < 13 && !food && (e.i === 0 || e.i === 3)) {
      wall(0, e.L, 0, 3.6, M.SHOP, WHITE, 0, 0.37);
      wall(0, e.L, 3.6, e.H, M.INWALL, lin('#efe6d2'));
      word('Department store', at(1.4, 0.05), at(e.L - 1.4, 0.05), 4.4, 0.95, '#1d2430', '');
      solid(e.a, e.b);
      continue;
    }
    const bw = food ? 5.6 : 8.6,
      n = max(1, round(e.L / bw)),
      w = e.L / n;
    for (let k = 0; k < n; k++) {
      const s0 = k * w,
        s1 = s0 + w,
        q = fr(si * 0.6180339 + 0.17),
        C = COL[(si * 7) % COL.length],
        top = 3.35;
      // tabby piers and a whitewashed board band run the length of the hall
      wall(s0, s0 + 0.35, 0, e.H, M.INWALL, TABBY, 0.05);
      wall(s1 - 0.35, s1, 0, e.H, M.INWALL, TABBY, 0.05);
      wall(s0 + 0.35, s1 - 0.35, 4.35, e.H, M.WOOD2, WHITE, 0.02);
      if (w < 3.4 || (food && e.n[1] === 1)) {
        wall(s0, s1, 0, 4.35, food && e.n[1] === 1 ? M.SKYL : M.INWALL, food && e.n[1] === 1 ? WHITE : TABBY, 0, 0.9);
        solid(at(s0), at(s1));
        continue;
      }
      si++;
      if (food) {
        // a counter with a lit menu and a kitchen behind
        const t = FOOD[fi++ % FOOD.length];
        wall(s0 + 0.35, s1 - 0.35, 3.1, 4.35, M.TRIM2, C, 0.03);
        word(t, at(s0 + 0.7, 0.07), at(s1 - 0.7, 0.07), 3.72, 0.8, '#fff6e2', '');
        wall(s0 + 0.35, s1 - 0.35, 2.2, 3.1, M.GOODS, [0.9, 0.8, 0.6], -2.4, fr(si * 0.37));
        wall(s0 + 0.35, s1 - 0.35, 0, 2.2, M.INWALL, [0.5, 0.48, 0.45], -2.4);
        const a = at(s0 + 0.4, 0.05),
          b = at(s1 - 0.4, -0.65);
        f.box(
          min(a[0], b[0]),
          max(a[0], b[0]),
          min(a[1], b[1]),
          max(a[1], b[1]),
          0,
          1.08,
          M.TRIM2,
          C.map((v) => v * 0.8),
        );
        quad([min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1])], 1.1, M.TRIM2, [0.6, 0.58, 0.54]);
        const c = at(s0, -2.4),
          d = at(s1, 0);
        quad([min(c[0], d[0]), max(c[0], d[0]), min(c[1], d[1]), max(c[1], d[1])], 3.1, M.CEIL, WHITE);
        solid(at(s0), at(s1), 0.7);
        continue;
      }
      const t = own[si % 3 === 0 ? (si / 3) % max(1, own.length) : -1] || SHOP[(si * 5) % SHOP.length],
        open = q < 0.55 && w > 5,
        dp = 9.5;
      wall(s0 + 0.35, s1 - 0.35, top, 4.35, M.TRIM2, q < 0.3 ? DARK : q < 0.6 ? C : WHITE, 0.04);
      word(t, at(s0 + 0.8, 0.08), at(s1 - 0.8, 0.08), 3.86, 0.62, q >= 0.6 ? '#23303a' : '#fff6e2', '');
      if (!open) {
        const m = (s0 + s1) / 2;
        wall(s0 + 0.35, m - 1.1, 0.3, top, M.SHOP, WHITE, 0.02, fr(si * 0.31));
        wall(m + 1.1, s1 - 0.35, 0.3, top, M.SHOP, WHITE, 0.02, fr(si * 0.77));
        wall(s0 + 0.35, s1 - 0.35, 0, 0.3, M.TRIM2, DARK, 0.03);
        wall(m - 1.1, m + 1.1, 0.02, top, M.SHOP, WHITE, -0.3, fr(si * 0.53));
        solid(at(s0), at(s1));
        continue;
      }
      // an open shop: shelves on three walls, racks on the floor
      const ia = at(s0 + 0.3, -dp),
        ib = at(s1 - 0.3, 0),
        r = [min(ia[0], ib[0]), max(ia[0], ib[0]), min(ia[1], ib[1]), max(ia[1], ib[1])],
        cloth = /denim|boutique|fashion|cloth|formal|swim|sock|hat|wear|apparel|bridal|style/i.test(t),
        // the shelf picture is chosen by the fraction of 5.3 times this number: clothes on rails above a half, boxes below
        kind = (e) => (floor(fr(si * 0.271 + e) * 5) + (cloth ? 0.55 + 0.4 * fr(si * 0.37 + e) : 0.45 * fr(si * 0.37 + e))) / 5.3;
      quad(r, 0.005, M.TILE, q < 0.25 ? [0.34, 0.24, 0.15] : [0.5, 0.48, 0.45]);
      quad(r, top, M.CEIL, WHITE);
      f.wall(at(s0 + 0.3, -dp), at(s1 - 0.3, -dp), 0, top, M.GOODS, C, kind(0));
      f.wall(at(s0 + 0.3, 0), at(s0 + 0.3, -dp), 0, top, M.GOODS, C, kind(0.3));
      f.wall(at(s1 - 0.3, -dp), at(s1 - 0.3, 0), 0, top, M.GOODS, C, kind(0.6));
      solid(at(s0, -dp), at(s1, -dp));
      solid(at(s0), at(s0, -dp));
      solid(at(s1), at(s1, -dp));
      for (const [u, v] of [
        [0.3, -2.6],
        [0.7, -2.6],
        [0.3, -5.4],
        [0.7, -5.4],
      ]) {
        const c = at(lp(s0, s1, u), v),
          z = abs(e.n[0]) > 0.5,
          hx = z ? 0.42 : 0.85,
          hy = z ? 0.85 : 0.42;
        f.box(
          c[0] - hx,
          c[0] + hx,
          c[1] - hy,
          c[1] + hy,
          0,
          1.25,
          M.GOODS,
          COL[(si * 3 + ((u * 10) | 0) - (v | 0)) % COL.length],
          kind(u + v / 7),
        );
        post(c[0], c[1], 0.7, 1.3);
      }
      const c = at(lp(s0, s1, 0.5), -7.9);
      f.box(c[0] - 0.8, c[0] + 0.8, c[1] - 0.8, c[1] + 0.8, 0, 1.05, M.TRIM2, DARK);
      post(c[0], c[1], 0.95, 1.2);
    }
  }
  yield;
  // ---- the middle of the halls: planters with palms and shrubs, benches, carts, tables
  const plant = (x, y, w, d) => {
    f.box(x - w, x + w, y - d, y + d, 0, 0.55, M.INWALL, TABBY);
    quad([x - w + 0.1, x + w - 0.1, y - d + 0.1, y + d - 0.1], 0.56, M.INWALL, [0.12, 0.08, 0.05]);
    for (let i = 0; i < 3; i++) {
      const p = toW(lp(x - w, x + w, (i + 0.5) / 3), y);
      T.shrubs.push([p[0], p[1], 1.5, 0.55, 0.3 + i * 0.2]);
    }
    const p = toW(x, y);
    T.solid({ o: [p[0], p[1], A[0], A[1], w, d], x: p[0], z: p[1], h: y0 + 0.6 }, max(w, d) + 1);
  };
  const bench = (x, y, along) => {
    const [a, b] = along ? [0.9, 0.24] : [0.24, 0.9];
    f.box(x - a, x + a, y - b, y + b, 0.4, 0.48, M.WOOD, [0.5, 0.36, 0.22]);
    for (const s of [-0.7, 0.7])
      f.box(
        x - (along ? 0.05 : b * 0 + 0.2) + (along ? s : 0),
        x + (along ? 0.05 : 0.2) + (along ? s : 0),
        y - (along ? 0.2 : 0.05) + (along ? 0 : s),
        y + (along ? 0.2 : 0.05) + (along ? 0 : s),
        0,
        0.4,
        M.TRIM2,
        DARK,
      );
    post(x, y, 0.5, 0.5);
  };
  const cart = (x, y, i) => {
    const C = COL[i % COL.length];
    f.box(x - 1.1, x + 1.1, y - 0.7, y + 0.7, 0.35, 1.15, M.GOODS, C, fr(i * 0.37));
    for (const a of [-1, 1])
      for (const b of [-0.62, 0.62]) f.box(x + a - 0.04, x + a + 0.04, y + b - 0.04, y + b + 0.04, 0, 2.3, M.TRIM2, WOOD);
    f.box(x - 1.25, x + 1.25, y - 0.85, y + 0.85, 2.3, 2.62, M.AWN, C, 0.8);
    word(
      ['Phone cases', 'Sweet tea', 'Caps', 'Peanuts', 'Bracelets'][i % 5],
      [x - 0.9, y - 0.87],
      [x + 0.9, y - 0.87],
      2.46,
      0.26,
      '#ffffff',
      '',
    );
    post(x, y, 1.15, 2.5);
  };
  let ci = 0;
  for (let x = -131; x < 88; x += 13) {
    if (abs(x) < 20 || SKY.some((s) => abs(s - x) < 1)) continue;
    if (++ci % 3 === 0) cart(x, 0, ci);
    else {
      plant(x, 0, 1.6, 0.8);
      bench(x + 3, 0, false);
      bench(x - 3, 0, false);
    }
  }
  for (let y = -138; y < -20; y += 14) ++ci % 3 ? plant(0, y, 0.8, 1.6) : cart(0, y, ci);
  // center court: a round tabby fountain between four planters
  const R = 3.1,
    seg = 20;
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * 2 * PI,
      b = ((i + 1) / seg) * 2 * PI,
      P = (t, r, h) => f.P(cos(t) * r, sin(t) * r, h),
      Q = (r0, h0, r1, h1, K, C) =>
        f.B.quad(
          P(a, r0, h0),
          P(b, r0, h0),
          P(b, r1, h1),
          P(a, r1, h1),
          [a * 3, h0],
          [b * 3, h0],
          [b * 3, h1 + r0 - r1],
          [a * 3, h1 + r0 - r1],
          [K, 0, 1, 1],
          C,
        );
    Q(R, 0, R, 0.6, M.INWALL, TABBY);
    Q(R, 0.6, R - 0.45, 0.6, M.INWALL, WHITE);
    Q(R - 0.45, 0.6, R - 0.45, 0.3, M.INWALL, TABBY);
    Q(R - 0.45, 0.42, 0, 0.42, M.POOL, WHITE);
    Q(0.35, 0.3, 0.28, 1.7, M.INWALL, WHITE);
    Q(0.3, 1.5, 1.25, 1.85, M.INWALL, WHITE);
    Q(1.2, 1.8, 0, 1.8, M.POOL, WHITE);
  }
  post(0, 0, R, 0.7);
  for (const [x, y] of [
    [-9, -9],
    [9, -9],
    [9, 9],
    [-9, 9],
  ]) {
    plant(x, y, 1.5, 1.5);
    bench(x - 2.3 * Math.sign(x), y, false);
  }
  word('Oglethorpe Mall', [-5, 13.9], [5, 13.9], 6.4, 1.1, '#2a4a58', '');
  // tables under the glass
  for (let x = -120; x < -78; x += 4.2)
    for (let y = -72; y < -43; y += 4.4) {
      if (abs(x + 99) < 3.5) continue;
      f.box(x - 0.45, x + 0.45, y - 0.45, y + 0.45, 0.72, 0.77, M.TRIM2, [0.55, 0.5, 0.42]);
      f.box(x - 0.05, x + 0.05, y - 0.05, y + 0.05, 0, 0.72, M.TRIM2, DARK);
      for (const [a, b] of [
        [-0.75, 0],
        [0.75, 0],
        [0, -0.75],
        [0, 0.75],
      ]) {
        f.box(x + a - 0.2, x + a + 0.2, y + b - 0.2, y + b + 0.2, 0.42, 0.46, M.TRIM2, COL[1]);
        f.box(
          x + a * 1.25 - (a ? 0.03 : 0.2),
          x + a * 1.25 + (a ? 0.03 : 0.2),
          y + b * 1.25 - (b ? 0.03 : 0.2),
          y + b * 1.25 + (b ? 0.03 : 0.2),
          0,
          0.9,
          M.TRIM2,
          COL[1],
        );
      }
      post(x, y, 0.85, 0.9);
    }
  // ---- the way in, from Abercorn and from the back lot
  for (const [x, y, , s, w] of DOORS) {
    const big = s > 0 ? 1 : 0.75,
      o = s > 0 ? 9 : -3.6,
      bx = (a, b, c, d, h0, h1, K, C) => f.box(min(a, b), max(a, b), min(c, d), max(c, d), h0, h1, K, C);
    if (s > 0) {
      // the main entrance: a gray gable on white columns, with tan and gold storefronts either side
      const G = lin('#6b7177'),
        GD = lin('#555b61'),
        W = lin('#efede6'),
        hw = w + 3.4,
        yf = y + o + 1.5,
        P = (a, b, h) => f.P(a, b, h),
        tri = (a, b, c, C) =>
          f.B.tri(P(...a), P(...b), P(...c), [a[0], a[2]], [b[0], b[2]], [c[0], c[2]], [M.STUCCO, 0.3, 9, 9], C),
        qd = (a, b, c, d, m, C) =>
          f.B.quad(P(...a), P(...b), P(...c), P(...d), [0, 0], [4, 0], [4, 4], [0, 4], [m, 0.3, 4, 4], C);
      for (const k of [-1, 1]) bx(x + k * w, x + k * (w + 0.5), y - 0.6, y + 6.9, 0, 5.4, M.STUCCO, lin('#e3d9c3'));
      bx(x - hw, x + hw, y - 0.6, yf, 5.1, 6.3, M.STUCCO, G);
      quad([x - hw, x + hw, y - 0.6, yf], 5.08, M.CEIL, WHITE);
      tri([x + hw + 0.5, yf, 6.3], [x - hw - 0.5, yf, 6.3], [x, yf, 10.6], G);
      for (const k of [-1, 1]) {
        const e = [x + k * (hw + 0.6), yf + 0.3, 6.2],
          e2 = [x + k * (hw + 0.6), y - 1, 6.2],
          r = [x, yf + 0.3, 10.75],
          r2 = [x, y - 1, 10.75];
        k > 0 ? qd(e2, e, r, r2, M.TIN, GD) : qd(e, e2, r2, r, M.TIN, GD);
        qd([e[0], yf + 0.32, 6], [r[0], yf + 0.32, 10.5], [r[0], yf + 0.32, 10.85], [e[0], yf + 0.32, 6.35], M.TRIM, W);
        qd([r[0], yf + 0.33, 10.5], [e[0], yf + 0.33, 6], [e[0], yf + 0.33, 6.35], [r[0], yf + 0.33, 10.85], M.TRIM, W);
      }
      for (const q of [-1, -0.42, 0.42, 1]) {
        const cx = x + q * (hw - 0.5);
        bx(cx - 0.32, cx + 0.32, yf - 0.95, yf - 0.3, 0, 5.1, M.STUCCO, W);
        bx(cx - 0.45, cx + 0.45, yf - 1.08, yf - 0.17, 0, 0.5, M.STUCCO, W);
        bx(cx - 0.45, cx + 0.45, yf - 1.08, yf - 0.17, 4.75, 5.1, M.STUCCO, W);
        post(cx, yf - 0.6, 0.5, 5);
      }
      word('Oglethorpe', [x + 4.2, yf + 0.06], [x - 4.2, yf + 0.06], 7.75, 1.35, '#f4f2ea', '');
      word('Mall', [x + 1.7, yf + 0.06], [x - 1.7, yf + 0.06], 6.75, 0.95, '#f4f2ea', '');
      // storefronts along the Abercorn side: [from, to, height, wall, name, arched]
      for (const [a, b, h, C, t, ar] of [
        [6, 19, 8.2, '#d8b36c', 'Grill', 0],
        [20, 38, 7.4, '#cdbb98', 'Books', 1],
        [39.5, 52, 8, '#b98d58', 'Furniture', 0],
        [-13.5, -31, 7.8, '#cfc2a4', 'Home goods', 0],
        [-32.5, -46, 9, '#c9a878', 'Shoes', 1],
      ]) {
        const x0 = min(a, b),
          x1 = max(a, b),
          K = lin(C),
          y1 = 75.1;
        bx(x0, x1, 73.4, y1, 0, h, M.STUCCO, K);
        bx(x0 - 0.15, x1 + 0.15, 73.3, y1 + 0.16, h - 0.35, h + 0.05, M.TRIM, W);
        bx(x0, x1, 73.5, y1 + 0.08, 0, 0.7, M.BRICK, lin('#9b7d63'));
        const m = (x0 + x1) / 2,
          n = 14;
        if (ar)
          for (let i = 0; i < n; i++) {
            const A2 = (i / n) * PI,
              B2 = ((i + 1) / n) * PI,
              q = (t2) => [m + cos(t2) * 4.4, y1 + 0.02, h + sin(t2) * 1.9];
            tri(q(A2), q(B2), [m, y1 + 0.02, h], K);
          }
        const g = round((x1 - x0) / 4.4),
          gw = (x1 - x0) / g;
        for (let i = 0; i < g; i++) {
          const p = x0 + (i + 0.5) * gw,
            z = y1 + 0.1;
          f.wall([p + gw * 0.38, z], [p - gw * 0.38, z], 0.7, 3.3, M.STORE, DARK, fr(i * 0.37 + m));
          qd(
            [p + gw * 0.42, z + 1.1, 3.1],
            [p - gw * 0.42, z + 1.1, 3.1],
            [p - gw * 0.42, z, 4],
            [p + gw * 0.42, z, 4],
            M.TRIM,
            h > 8 ? lin('#3d5a45') : DARK,
          );
        }
        word(t, [m + 3.4, y1 + 0.06], [m - 3.4, y1 + 0.06], 5.5, 1.15, '#2a2622', '');
      }
      for (const u of [9, 14]) {
        const p = P(x + u, yf + 3, 0);
        f.box(x + u - 0.05, x + u + 0.05, yf + 2.95, yf + 3.05, 0, 9.5, M.TRIM, WHITE);
        T.solid({ x: p[0], z: p[2], r: 0.12, h: y0 + 9 }, 1);
      }
    } else {
      for (const k of [-1, 1]) bx(x + k * w, x + k * (w + 2.6), y - 0.6 * s, y + o, 0, 11.4 * big, M.STUCCO, lin('#e9dfc8'));
      bx(x - w, x + w, y - 0.6 * s, y + o, 4.6 * big, 11.4 * big, M.STUCCO, lin('#e9dfc8'));
      quad([x - w, x + w, min(y - 0.6 * s, y + o), max(y - 0.6 * s, y + o)], 4.59 * big, M.CEIL, WHITE);
      bx(x - w - 3, x + w + 3, y + o, y + o + 1.6 * s, 4.7 * big, 5.05 * big, M.TRIM, lin('#2a4a58'));
      const a = [x + (w + 1.6) * s, y + o + 0.05 * s],
        b = [x - (w + 1.6) * s, y + o + 0.05 * s];
      word('Oglethorpe Mall', a, b, 8 * big, 1.7 * big, '#2a4a58', '');
    }
    for (const k of [-1, 1])
      s > 0
        ? solid([x + k * (w + 0.25), y - 0.6], [x + k * (w + 0.25), y + 6.9], 0.25)
        : solid([x + k * (w + 1.3), y - 0.6 * s], [x + k * (w + 1.3), y + o], 1.3);
    post(x, y, 0.2);
    quad([x - w, x + w, min(y - 3 * s, y + o + 4 * s), max(y - 3 * s, y + o + 4 * s)], 0.02, M.TILE, [0.5, 0.46, 0.4]);
  }
  // from the air: the glass court and the row of skylights along the roof
  const rf = (T.mallH || 11) + 0.05,
    glass = (a, b, c, d, r) => {
      const m = (a + b) / 2,
        h = rf + 0.7,
        G = [0.55, 0.66, 0.72];
      f.box(a, b, c, d, rf - 0.4, h, M.TRIM, lin('#d9d8d2'));
      f.B.quad(
        f.P(a, c, h),
        f.P(m, c, h + r),
        f.P(m, d, h + r),
        f.P(a, d, h),
        [0, 0],
        [m - a, 0],
        [m - a, d - c],
        [0, d - c],
        [M.SKYL, 0.3, m - a, d - c],
        G,
      );
      f.B.quad(
        f.P(m, c, h + r),
        f.P(b, c, h),
        f.P(b, d, h),
        f.P(m, d, h + r),
        [0, 0],
        [m - a, 0],
        [m - a, d - c],
        [0, d - c],
        [M.SKYL, 0.3, m - a, d - c],
        G,
      );
    };
  glass(-14, 14, -14, 14, 3);
  for (const x of SKY) glass(x - 2.3, x + 2.3, -2.3, 2.3, 0.9);
  glass(-124, -74, -78, -58, 2.2);
  // shoppers
  const loop = (...p) => {
    const L = [];
    for (let i = 0; i < p.length - 1; i++) {
      const l = hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]),
        n = max(1, round(l / 8));
      for (let k = 0; k < n; k++) L.push(toW(lp(p[i][0], p[i + 1][0], k / n), lp(p[i][1], p[i + 1][1], k / n)));
    }
    L.push(toW(...p[p.length - 1]));
    T.loops.push(L);
  };
  for (const s of [-3.6, 3.6]) {
    loop([-136, s], [-17, s], [-6, s * 1.9], [6, s * 1.9], [17, s], [88, s]);
    loop([s, -146], [s, -17], [s * 1.6, -5]);
  }
  loop([-1.1, 84], [-1.1, 16], [5, 6]);
  loop([-5.9, 16], [-5.9, 84]);
  for (const s of [-1.8, 1.8]) loop([-128, s], [-100, s], [-99 + s, -40], [-99 + s, -84]);
  loop([-99, -4], [-99, -88], [-99, -99]);
  U.uHall.value = y0;
  T.mesh(B.geo(), houseMat(), { cast: 0 });
  yield;
}

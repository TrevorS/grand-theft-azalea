// Places rebuilt one at a time from how they look on the street: shops, houses, the marina at Isle of Hope, sound walls.
import { M } from './kinds.js';
import * as THREE from 'three';
const { min, max, abs, floor, ceil, round, hypot, PI, sin, cos, sqrt, atan2 } = Math,
  lp = (a, b, t) => a + (b - a) * t,
  lin = (h) => {
    const c = new THREE.Color(h);
    return [c.r, c.g, c.b];
  },
  W0 = lin('#f1efe9'),
  DK = lin('#24282b');

// a building seen from the front: x runs left to right, y runs back from the front wall, h is height
class Spot {
  constructor(T, B, Fr, u, v, face, up = 0.12) {
    this.T = T;
    this.B = B;
    this.th = face + PI / 2;
    this.y = T.y(u, -v) + up;
    this.f = new Fr(B, u, -v, this.y, this.th);
  }
  p(x, y) {
    const q = this.f.P(x, y, 0);
    return [q[0], q[2]];
  }
  box(...a) {
    this.f.box(...a);
  }
  // on the front plane, a little proud of it
  pane(x0, x1, h0, h1, m, c, off = 0.04, sd = 0.3, y = 0) {
    this.f.wall([x0, y - off], [x1, y - off], h0, h1, m, c, sd);
  }
  side(s, x, y0, y1, h0, h1, m, c, sd = 0.4) {
    s > 0
      ? this.f.wall([x + 0.04, y0], [x + 0.04, y1], h0, h1, m, c, sd)
      : this.f.wall([x - 0.04, y1], [x - 0.04, y0], h0, h1, m, c, sd);
  }
  tri(a, b, c, m, k) {
    this.B.tri(
      this.f.P(...a),
      this.f.P(...b),
      this.f.P(...c),
      [a[0] + a[1], a[2]],
      [b[0] + b[1], b[2]],
      [c[0] + c[1], c[2]],
      [m, 0.3, 9, 9],
      k,
    );
  }
  quad(a, b, c, d, m, k) {
    const l = hypot(b[0] - a[0], b[1] - a[1]),
      s = hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    this.B.quad(
      this.f.P(...a),
      this.f.P(...b),
      this.f.P(...c),
      this.f.P(...d),
      [0, 0],
      [l, 0],
      [l, s],
      [0, s],
      [m, 0.3, l, s],
      k,
    );
  }
  // a roof with its ridge running left to right
  gable(x0, x1, y0, y1, he, hr, m, k, wm, wk, o = 0.35) {
    const ym = (y0 + y1) / 2,
      d = ((hr - he) * o) / (ym - y0);
    this.quad([x0 - o, y0 - o, he - d], [x1 + o, y0 - o, he - d], [x1 + o, ym, hr], [x0 - o, ym, hr], m, k);
    this.quad([x1 + o, y1 + o, he - d], [x0 - o, y1 + o, he - d], [x0 - o, ym, hr], [x1 + o, ym, hr], m, k);
    this.tri([x1, y0, he], [x1, y1, he], [x1, ym, hr - 0.05], wm, wk);
    this.tri([x0, y1, he], [x0, y0, he], [x0, ym, hr - 0.05], wm, wk);
    for (const x of [x0 - o, x1 + o]) this.rake([x, y0 - o, he - d], [x, ym, hr], [x, y1 + o, he - d]);
  }
  // a roof with a gable to the street
  front(x0, x1, y0, y1, he, hr, m, k, wm, wk, o = 0.35) {
    const xm = (x0 + x1) / 2,
      d = ((hr - he) * o) / (xm - x0);
    this.quad([x0 - o, y1, he - d], [x0 - o, y0 - o, he - d], [xm, y0 - o, hr], [xm, y1, hr], m, k);
    this.quad([x1 + o, y0 - o, he - d], [x1 + o, y1, he - d], [xm, y1, hr], [xm, y0 - o, hr], m, k);
    this.tri([x0, y0, he], [x1, y0, he], [xm, y0, hr - 0.05], wm, wk);
    this.tri([x1, y1, he], [x0, y1, he], [xm, y1, hr - 0.05], wm, wk);
    this.rake([x0 - o, y0 - o, he - d], [xm, y0 - o, hr], [x1 + o, y0 - o, he - d]);
  }
  rake(a, b, c) {
    for (const [p, q] of [
      [a, b],
      [b, c],
    ])
      this.quad(
        [p[0], p[1], p[2] - 0.2],
        [q[0], q[1], q[2] - 0.2],
        [q[0], q[1], q[2] + 0.03],
        [p[0], p[1], p[2] + 0.03],
        M.TRIM,
        W0,
      );
  }
  hip(x0, x1, y0, y1, he, hr, m, k, o = 0.45) {
    x0 -= o;
    x1 += o;
    y0 -= o;
    y1 += o;
    const w = min(x1 - x0, y1 - y0) / 2,
      a = [x0 + w, y0 + w, hr],
      b = x1 - x0 > y1 - y0 ? [x1 - w, y0 + w, hr] : [x0 + w, y1 - w, hr];
    if (x1 - x0 > y1 - y0) {
      this.quad([x0, y0, he], [x1, y0, he], b, a, m, k);
      this.quad([x1, y1, he], [x0, y1, he], a, b, m, k);
      this.tri([x1, y0, he], [x1, y1, he], b, m, k);
      this.tri([x0, y1, he], [x0, y0, he], a, m, k);
    } else {
      this.tri([x0, y0, he], [x1, y0, he], a, m, k);
      this.tri([x1, y1, he], [x0, y1, he], b, m, k);
      this.quad([x1, y0, he], [x1, y1, he], b, a, m, k);
      this.quad([x0, y1, he], [x0, y0, he], a, b, m, k);
    }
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
    ])
      this.f.wall(p, q, he - 0.2, he + 0.02, M.TRIM, W0);
  }
  win(x, w, h0, h1, o = {}) {
    const y = o.y || 0;
    this.pane(x - w / 2 - 0.09, x + w / 2 + 0.09, h0 - 0.12, h1 + 0.09, M.TRIM, o.trim || W0, 0.03, 0, y);
    this.pane(x - w / 2, x + w / 2, h0, h1, M.WIN, o.trim || W0, 0.05, (abs(x) * 0.37) % 1, y);
    if (o.shut)
      for (const e of [-1, 1])
        this.pane(x + e * (w / 2 + 0.32) - 0.2, x + e * (w / 2 + 0.32) + 0.2, h0 - 0.05, h1 + 0.05, M.TRIM, o.shut, 0.06, 0, y);
  }
  door(x, c, o = {}) {
    const y = o.y || 0;
    this.pane(x - 0.56, x + 0.56, 0, 2.2, M.TRIM, W0, 0.03, 0, y);
    this.pane(x - 0.45, x + 0.45, 0.02, 2.08, M.DOOR ?? M.TRIM, c, 0.06, 0.3, y);
  }
  garage(x, w, h, c = W0, y = 0) {
    this.pane(x - w / 2 - 0.1, x + w / 2 + 0.1, 0, h + 0.1, M.TRIM, W0, 0.03, 0, y);
    for (let i = 0; i < 4; i++)
      this.pane(x - w / 2, x + w / 2, (i * h) / 4 + 0.02, ((i + 1) * h) / 4 - 0.02, M.TRIM, c, 0.06, 0, y);
  }
  post(x, y, h0, h1, r = 0.07, c = W0) {
    this.box(x - r, x + r, y - r, y + r, h0, h1, M.TRIM, c);
  }
  // an arch cut in a wall: what is left above it
  arch(x0, x1, hs, ht, m, k, y = 0) {
    const n = 12,
      r = (x1 - x0) / 2,
      rise = min(r * 0.62, ht - hs - 0.12),
      c = (i) => {
        const a = PI - (i / n) * PI;
        return [(x0 + x1) / 2 + cos(a) * r, hs + sin(a) * rise];
      };
    for (let i = 0; i < n; i++) {
      const a = c(i),
        b = c(i + 1);
      this.B.quad(
        this.f.P(a[0], y, a[1]),
        this.f.P(b[0], y, b[1]),
        this.f.P(b[0], y, ht),
        this.f.P(a[0], y, ht),
        [a[0], a[1]],
        [b[0], b[1]],
        [b[0], ht],
        [a[0], ht],
        [m, 0.3, 9, 9],
        k,
      );
      this.quad([a[0], y, a[1]], [a[0], y + 0.3, a[1]], [b[0], y + 0.3, b[1]], [b[0], y, b[1]], m, k);
    }
  }
  word(t, x0, x1, m, h, ink, plate = '', y = 0, off = 0.09) {
    this.T.words.push([
      this.f,
      t,
      x1 - x0,
      h,
      m,
      0,
      ink,
      plate,
      0,
      [
        [x0, y - off],
        [x1, y - off],
      ],
    ]);
  }
  solid(x0, x1, y0, y1, h) {
    const c = this.f.P((x0 + x1) / 2, (y0 + y1) / 2, 0),
      a = (x1 - x0) / 2,
      b = (y1 - y0) / 2;
    this.T.solid({ o: [c[0], c[2], cos(this.th), -sin(this.th), a, b], x: c[0], z: c[2], h: this.y + h, b2: 1 }, hypot(a, b) + 1);
  }
  bush(x, y, w = 1.2, h = 0.8) {
    const q = this.p(x, y);
    this.T.shrubs.push([q[0], q[1], w, h, (abs(x * 7 + y * 3) % 1) * 0.6]);
  }
}

// ---- Victory Drive: a white stucco store with a raised middle and a brown awning
function victory(T, B, Fr) {
  const s = new Spot(T, B, Fr, 3498.8, -2256.3, 1.346 + PI),
    w = lin('#e7e8ea'),
    br = lin('#7d6b57'),
    st = lin('#b5ada0');
  s.box(-9.25, 9.25, 0, 14, -0.6, 5.5, M.STUCCO, w);
  s.box(-5.4, 6.2, -0.22, 0.6, 0, 6.5, M.STUCCO, w);
  s.box(-5.6, 6.4, -0.34, 0.7, 6.32, 6.6, M.TRIM, W0);
  for (const [a, b] of [
    [-9.35, -5.4],
    [6.2, 9.35],
  ])
    s.box(a, b, -0.12, 0.5, 5.35, 5.6, M.TRIM, W0);
  s.box(-9.35, -5.4, -0.1, 0.1, 0, 0.75, M.BRICK, st);
  s.box(6.2, 9.35, -0.1, 0.1, 0, 0.75, M.BRICK, st);
  s.side(1, 9.25, 0, 14, 0, 0.75, M.BRICK, st);
  s.side(-1, -9.25, 0, 14, 0, 0.75, M.BRICK, st);
  s.pane(-4.6, 0.4, 0.35, 2.55, M.STORE, DK, 0.26, 0.21);
  s.pane(1.4, 5.4, 0.35, 2.55, M.STORE, DK, 0.26, 0.63);
  s.pane(-4.6, 5.4, 0, 0.35, M.BRICK, st, 0.26);
  for (const [a, b] of [
    [-4.9, 0.8],
    [1.2, 5.7],
  ]) {
    s.quad([a, -1.5, 2.45], [b, -1.5, 2.45], [b, -0.24, 3.4], [a, -0.24, 3.4], M.SHEET ?? M.TRIM, br);
    for (const x of [a, b]) s.tri([x, -1.5, 2.45], [x, -0.24, 3.4], [x, -0.24, 2.45], M.TRIM, br);
  }
  s.word('Wireless', -2.2, 3, 4.75, 1, '#30353a', '', -0.22);
  for (let x = -8; x < 9; x += 1.5) if (abs(x - 0.6) > 1.4) s.bush(x, -1.9 - (abs(x) > 5 ? 0 : 0.5), 1.3, 0.75);
  s.solid(-9.25, 9.25, -0.2, 14, 6);
}

// ---- the strip at Skidaway and Ferguson: white arches, a dark red mansard, a sign tower
function strip(T, B, Fr) {
  const s = new Spot(T, B, Fr, 4639.8, -8597.4, 0.074 + PI / 2),
    wh = lin('#ece8df'),
    rd = lin('#6e2b31'),
    bk = lin('#7a4638');
  s.box(-23.2, 23.2, 0, 15, -0.6, 4.4, M.STUCCO, lin('#d9d5cb'));
  s.box(-23.6, 23.6, -2.6, 0, -0.4, 0.12, M.CONC, lin('#a9a59b'));
  // the mansard
  s.quad([-23.7, -2.7, 2.95], [23.7, -2.7, 2.95], [23.4, -1.1, 4.75], [-23.4, -1.1, 4.75], M.SHEET ?? M.TRIM, rd);
  s.quad([-23.4, -1.1, 4.75], [23.4, -1.1, 4.75], [23.4, 0.4, 4.45], [-23.4, 0.4, 4.45], M.TRIM, rd);
  for (const e of [-1, 1]) {
    const x = e * 23.7;
    s.quad([x, -2.7, 2.95], [x, 2, 2.95], [e * 23.4, 2, 4.75], [e * 23.4, -1.1, 4.75], M.TRIM, rd);
  }
  s.f.top(-23.6, 23.6, -2.7, 0, 2.94, M.CEIL, W0);
  // arches along the Mexican restaurant
  const n = 7,
    a0 = -23.2,
    a1 = 8.6,
    w = (a1 - a0) / n;
  for (let i = 0; i < n; i++) {
    const x = a0 + i * w;
    s.box(x - 0.02, x + 0.62, -2.5, -2.1, 0.1, 2.95, M.STUCCO, wh);
    s.box(x - 0.08, x + 0.68, -2.56, -2.04, 0.1, 0.75, M.BRICK, bk);
    s.arch(x + 0.62, x + w, 1.75, 2.95, M.STUCCO, wh, -2.5);
    s.pane(x + 1, x + w - 0.5, 0.75, 2.55, M.STORE, DK, 0.05, (i * 0.31) % 1);
  }
  s.box(a1 - 0.02, a1 + 0.6, -2.5, -2.1, 0.1, 2.95, M.STUCCO, wh);
  // the tower with the sign on it
  s.box(-8.6, -4.6, -2.9, 0.8, 2.6, 6, M.STUCCO, wh);
  s.arch(-8, -5.2, 1.7, 2.62, M.STUCCO, wh, -2.9);
  for (const x of [-8.6, -5.2]) s.box(x, x + 0.6, -2.9, -2.2, 0.1, 2.62, M.STUCCO, wh);
  s.box(-8.8, -4.4, -3.05, 0.9, 5.85, 6.1, M.TRIM, lin('#4e5a52'));
  s.pane(-7.6, -5.6, 0.1, 2.5, M.STORE, DK, 0.08, 0.7);
  s.word('Jalapeños', -8.4, -4.8, 4.7, 1.15, '#1f5b36', '', -2.9);
  s.word('Mexican restaurant', -8.3, -4.9, 3.75, 0.42, '#8e2a22', '', -2.9);
  // the brick end
  s.pane(9.3, 23.2, 0, 2.95, M.BRICK, bk, 0.03);
  s.pane(10, 13.2, 0.4, 2.5, M.STORE, DK, 0.06, 0.15);
  s.pane(14.6, 17, 0.1, 2.6, M.STORE, W0, 0.06, 0.45);
  s.pane(17.2, 20.6, 0.4, 2.6, M.STORE, lin('#3f6f55'), 0.06, 0.82);
  for (const x of [9.1, 13.8, 18.6, 23.2]) s.post(x, -2.4, 0.1, 2.95, 0.12, wh);
  s.word('Asian fusion', 8.6, 12.2, 4.05, 0.8, '#1d3f7a', '#f4f4ef', -1.75, 0.4);
  s.word('Pizza', 15.6, 19.8, 4.05, 0.95, '#f6f1e2', '#1f5b36', -1.75, 0.4);
  s.solid(-23.2, 23.2, 0, 15, 5);
}

// ---- houses
const SHIN = [lin('#4a4b4e'), lin('#5d4a40'), lin('#6f7175'), lin('#3f4246')];
function cottage(T, B, Fr) {
  // white siding, a small gable over the door, black shutters
  const s = new Spot(T, B, Fr, 3877.8, -1738.2, 0.058 + PI / 2, 0.1),
    w = lin('#eceeea'),
    bk = lin('#8a5a4a'),
    bl = lin('#1f2426'),
    tq = lin('#4fa3a0');
  s.box(-7.2, 7.2, 0, 9.6, -0.5, 0.55, M.BRICK, bk);
  s.box(-7.2, 7.2, 0, 9.6, 0.55, 3.25, M.SIDING, w);
  s.gable(-7.2, 7.2, 0, 9.6, 3.25, 5.9, M.SHINGLE, SHIN[3], M.SIDING, w);
  s.box(1.2, 6.2, -1.5, 0, -0.5, 0.55, M.BRICK, bk);
  s.box(1.2, 6.2, -1.5, 0.2, 0.55, 3.25, M.SIDING, w);
  s.front(1.2, 6.2, -1.5, 4.8, 3.25, 5.4, M.SHINGLE, SHIN[3], M.SIDING, w);
  s.win(3.7, 1.2, 1.25, 2.75, { shut: bl, y: -1.5 });
  // the entry
  s.box(-1.9, 1, -1.7, 0, -0.3, 0.5, M.BRICK, bk);
  for (let i = 0; i < 3; i++)
    s.box(-1.3, 0.4, -1.7 - (i + 1) * 0.3, -1.7 - i * 0.3, -0.3, 0.36 - i * 0.16, M.CONC, lin('#aaa59a'));
  s.pane(-1, -0.1, 0.55, 2.65, M.TRIM, tq, 0.06);
  s.pane(-1.12, 0.02, 0.5, 2.77, M.TRIM, W0, 0.03);
  s.front(-1.9, 1, -1.5, 1.6, 2.95, 3.9, M.SHINGLE, SHIN[3], M.SIDING, w, 0.2);
  for (const x of [-1.8, 0.9]) s.post(x, -1.45, 0.5, 2.95, 0.06);
  for (const x of [-1.4, 0.5]) s.box(x - 0.02, x + 0.02, -2.6, -1.6, 1.25, 1.3, M.TRIM, bl);
  s.win(-4.6, 1.7, 1.2, 2.75, { shut: bl });
  for (const [e, x] of [
    [1, 7.2],
    [-1, -7.2],
  ])
    for (const y of [2.4, 6.6]) s.side(e, x, y - 0.5, y + 0.5, 1.3, 2.7, M.WIN, W0, y / 9);
  // the lean-to on the end
  s.box(-10, -7.2, 4.4, 9.4, -0.4, 2.7, M.SIDING, w);
  s.quad([-10.3, 9.6, 2.65], [-10.3, 4.2, 2.65], [-7.2, 4.2, 3.4], [-7.2, 9.6, 3.4], M.SHINGLE, SHIN[3]);
  for (const x of [-6.4, -5.2, -3.6, -2.6, 2, 3.2, 4.4, 5.6]) s.bush(x, x > 1 ? -2.2 : -0.8, 1.2, 0.8);
  s.solid(-7.2, 7.2, -0.2, 9.6, 4);
  s.solid(-10, -7.2, 4.4, 9.4, 3);
}
function ranchHip(T, B, Fr) {
  // brown hip roof over buff brick, at the turn of the court
  const s = new Spot(T, B, Fr, 4834.3, -7879.7, 1.085 + PI, 0.1),
    bk = lin('#a9826b');
  s.box(-7, 7, 0, 10, -0.5, 2.6, M.BRICK, bk);
  s.hip(-7, 7, 0, 10, 2.6, 4.6, M.SHINGLE, SHIN[1]);
  s.win(-4.6, 1.8, 0.7, 2.1);
  s.win(3.4, 1.8, 0.7, 2.1);
  s.pane(5.4, 6.2, 1.5, 2.1, M.TRIM, lin('#c9c6be'), 0.3);
  s.door(-0.6, lin('#5b3326'));
  s.box(-1.8, 0.6, -1.4, 0, -0.3, 0.06, M.CONC, lin('#aaa59a'));
  s.side(1, 7, 3, 4.2, 0.9, 2.1, M.WIN, W0);
  s.side(-1, -7, 3, 4.2, 0.9, 2.1, M.WIN, W0);
  s.box(2.6, 7, 10, 13.6, -0.4, 2.5, M.BRICK, bk);
  s.hip(2.6, 7, 9.6, 13.6, 2.5, 3.6, M.SHINGLE, SHIN[1], 0.3);
  s.box(7.05, 12, 1.1, 1.18, -0.2, 1.8, M.WOOD, lin('#8b7d68'));
  for (const x of [-6.2, -3, 1.6, 5]) s.bush(x, -0.8, 1.3, 1);
  s.solid(-7, 7, 0, 10, 4);
}
function ranchGable(T, B, Fr) {
  const s = new Spot(T, B, Fr, 4818.4, -7875.7, 1.082 + PI, 0.1),
    bk = lin('#8a5c4c'),
    sd = lin('#8d9ba6');
  s.box(-6.2, 6.2, 0, 10, -0.5, 2.7, M.BRICK, bk);
  s.box(-6.2, 6.2, 0.02, 10, 2.68, 2.72, M.TRIM, W0);
  s.gable(-6.2, 6.2, 0, 10, 2.7, 4.9, M.SHINGLE, SHIN[2], M.SIDING, sd);
  s.box(-6.2, -0.8, -2.2, 0.2, -0.5, 2.7, M.SIDING, sd);
  s.front(-6.2, -0.8, -2.2, 4, 2.7, 4.5, M.SHINGLE, SHIN[2], M.SIDING, sd);
  s.garage(-3.5, 2.9, 2.15, lin('#dcdfe0'), -2.2);
  s.door(0.4, lin('#7a2f28'));
  s.win(3.4, 1.9, 0.7, 2.1, { shut: lin('#39454d') });
  for (const x of [-0.6, 1.5]) s.post(x, -1.5, 0, 2.6);
  s.quad([-0.8, -1.8, 2.5], [6.4, -1.8, 2.5], [6.4, 0, 2.95], [-0.8, 0, 2.95], M.SHINGLE, SHIN[2]);
  s.post(5.9, -1.5, 0, 2.5);
  for (const x of [2.2, 3.6, 5]) s.bush(x, -0.9, 1.2, 0.8);
  s.solid(-6.2, 6.2, 0, 10, 4);
  s.solid(-6.2, -0.8, -2.2, 0, 4);
}
function duplex(T, B, Fr) {
  // two houses in one: brick below, white siding above, a pair of garage doors in the middle
  const s = new Spot(T, B, Fr, 4871.8, -7900.8, 1.078 + PI / 2, 0.1),
    bk = lin('#87503f'),
    w = lin('#e4e6e2'),
    gn = lin('#3e4f49'),
    rf = SHIN[3];
  s.box(-6.8, 6.8, 0, 10, -0.5, 2.65, M.BRICK, bk);
  s.box(-6.8, 6.8, 1.6, 10, 2.65, 5.1, M.SIDING, w);
  s.side(1, 6.8, 0, 10, 0, 5.1, M.BRICK, bk);
  s.gable(-6.8, 6.8, 1.6, 10, 5.1, 7.1, M.SHINGLE, rf, M.BRICK, bk);
  // the upper floor stands forward over the garages
  s.box(-3.6, 2.8, -0.45, 1.7, 2.6, 5.1, M.SIDING, w);
  s.gable(-3.6, 2.8, -0.45, 5.6, 5.1, 6.6, M.SHINGLE, rf, M.SIDING, w, 0.25);
  s.win(-2, 1.1, 3.2, 4.5, { shut: gn, y: -0.45 });
  s.win(1.2, 1.1, 3.2, 4.5, { shut: gn, y: -0.45 });
  s.garage(-1.8, 2.45, 2.1);
  s.garage(1.4, 2.45, 2.1);
  // shed roofs over the two front doors
  for (const [a, b] of [
    [-7, -3.6],
    [2.8, 7],
  ]) {
    s.quad([a, -1.9, 2.45], [b, -1.9, 2.45], [b, 1.6, 3.7], [a, 1.6, 3.7], M.SHINGLE, rf);
    s.pane(a, b, 2.27, 2.47, M.TRIM, W0, 1.92);
    s.post(a + 0.15, -1.75, 0, 2.4);
    s.post(b - 0.2, -1.75, 0, 2.4);
  }
  s.door(-4.3, lin('#223d33'));
  s.win(-5.8, 1, 0.75, 2.1, { shut: gn });
  s.door(3.4, lin('#223d33'));
  s.win(5.4, 1.9, 0.6, 2.1, { shut: gn });
  for (const x of [-6.4, 4.6, 5.6, 6.6]) s.bush(x, -2.3, 1, 0.7);
  s.solid(-6.8, 6.8, 0, 10, 6);
}

// ---- Isle of Hope marina: the green store, the pavilion over the marsh, the iron fence, and the boats
const boat = (B, Fr, x, z, th, kind, r) => {
  const f = new Fr(B, x, z, 0, th),
    [L, w, fb] = { skiff: [6.2, 2.2, 0.75], cruiser: [11.5, 3.7, 1.5], yacht: [19, 5.2, 2.3], sail: [10.2, 3.1, 1.15] }[kind],
    white = lin(r < 0.72 ? '#eef0ee' : r < 0.86 ? '#1d3350' : '#d7dfe2'),
    dk = lin('#d8d3c6'),
    n = 10,
    half = (t) => (w / 2) * (t > 0.55 ? sqrt(max(0, 1 - ((t - 0.55) / 0.45) ** 2.2)) : 0.93 + 0.07 * (t / 0.55)),
    P = (t, s, h) => f.P((t - 0.5) * L, half(t) * s, h);
  for (let i = 0; i < n; i++) {
    const a = i / n,
      b = (i + 1) / n,
      ha = fb * (0.88 + 0.3 * a * a),
      hb = fb * (0.88 + 0.3 * b * b);
    for (const s of [-1, 1]) {
      const q = (t, h, k) => f.P((t - 0.5) * L - (t > 0.9 ? (1 - h / fb) * 0.4 : 0), half(t) * s * k, h),
        W = (h0, h1, k0, k1, ca, C) => {
          const v = [
            q(a, h0 * (h0 > 0 ? ha / fb : 1), k0),
            q(b, h0 * (h0 > 0 ? hb / fb : 1), k0),
            q(b, h1 * (hb / fb), k1),
            q(a, h1 * (ha / fb), k1),
          ];
          if (s > 0) v.reverse();
          B.quad(...v, [0, 0], [1, 0], [1, 1], [0, 1], [M.TRIM, 0, 1, 1], C);
        };
      W(-0.35, 0.14, 0.7, 0.84, 0, lin('#7a2320'));
      W(0.14, fb, 0.84, 1, 0, white);
    }
    B.quad(
      P(a, -1, ha - 0.12),
      P(b, -1, hb - 0.12),
      P(b, 1, hb - 0.12),
      P(a, 1, ha - 0.12),
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [M.TRIM, 0, 1, 1],
      dk,
    );
  }
  f.wall([-L / 2, half(0) * 1], [-L / 2, -half(0)], 0, fb * 0.88, M.TRIM, white);
  const gl = lin('#1a232a');
  if (kind === 'skiff') {
    f.box(-0.5, 0.35, -0.42, 0.42, 0.5, 1.4, M.TRIM, white);
    for (const s of [-0.7, 0.7])
      for (const x0 of [-0.9, 0.5]) f.box(x0 - 0.03, x0 + 0.03, s - 0.03, s + 0.03, 0.5, 2.3, M.TRIM, lin('#b9bdbf'));
    f.box(-1.1, 0.8, -0.95, 0.95, 2.3, 2.38, M.TRIM, lin(r < 0.5 ? '#1f3b57' : '#e9e7e0'));
    f.box(-L / 2 - 0.45, -L / 2 + 0.05, -0.22, 0.22, 0.4, 1.5, M.TRIM, DK);
  } else if (kind === 'sail') {
    f.box(-2.2, 2, -0.95, 0.95, 1, 1.65, M.TRIM, white);
    for (const s of [-1, 1]) f.wall([s < 0 ? -1.8 : 1.6, s * 0.97 * 1], [s < 0 ? 1.6 : -1.8, s * 0.97], 1.2, 1.5, M.TRIM, gl);
    f.box(0.75, 0.89, -0.07, 0.07, 1, 13.4, M.TRIM, lin('#d5d8d8'));
    f.box(-3.6, 0.8, -0.16, 0.16, 2.45, 2.8, M.TRIM, lin('#24507a'));
    for (const e of [-1, 1]) {
      const a = f.P(0.82, 0, 13.2),
        b = f.P(e > 0 ? L / 2 - 0.1 : -L / 2 + 0.1, 0, 1.2),
        d = 0.018;
      B.quad(
        a,
        b,
        [b[0] + d, b[1], b[2] + d],
        [a[0] + d, a[1], a[2] + d],
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [M.TRIM, 0, 1, 1],
        lin('#8a8d8f'),
      );
    }
  } else {
    const k = L / 11.5,
      c = (x0, x1, y, h0, h1) => {
        f.box(x0 * k, x1 * k, -y * k, y * k, h0 * k, h1 * k, M.TRIM, white);
        for (const s of [-1, 1]) {
          const A = [(x0 + 0.25) * k, s * (y * k + 0.02)],
            E = [(x1 - 0.2) * k, s * (y * k + 0.02)];
          s < 0
            ? f.wall(A, E, (h0 + 0.42) * k, (h1 - 0.22) * k, M.TRIM, gl)
            : f.wall(E, A, (h0 + 0.42) * k, (h1 - 0.22) * k, M.TRIM, gl);
        }
        f.wall([x1 * k + 0.02, -y * 0.85 * k], [x1 * k + 0.02, y * 0.85 * k], (h0 + 0.42) * k, (h1 - 0.22) * k, M.TRIM, gl);
      };
    c(-2.9, 2.6, 1.35, 1.3, 2.7);
    if (kind === 'yacht') c(-2.5, 1.2, 1.15, 2.7, 3.85);
    const top = kind === 'yacht' ? 4.9 : 4;
    for (const s of [-1, 1])
      for (const x0 of [-2.1, 0.3])
        f.box(x0 * k - 0.04, x0 * k + 0.04, s * k - 0.04, s * k + 0.04, 2.7 * k, top * k, M.TRIM, lin('#c4c8c9'));
    f.box(-2.5 * k, 0.8 * k, -1.2 * k, 1.2 * k, top * k, top * k + 0.09, M.TRIM, lin('#1f3b57'));
  }
  // a bow rail
  if (kind !== 'skiff')
    for (const s of [-1, 1])
      for (let i = 6; i < n; i++) {
        const a = P(i / n, s * 0.96, fb * 1.02 + 0.62),
          b = P(min(0.985, (i + 1) / n), s * 0.96, fb * 1.1 + 0.62);
        B.quad(
          a,
          b,
          [b[0], b[1] + 0.045, b[2]],
          [a[0], a[1] + 0.045, a[2]],
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
          [M.TRIM, 0, 1, 1],
          lin('#c4c8c9'),
        );
      }
};
function marina(T, B, Fr) {
  const gn = lin('#2f6b4c'),
    wh = lin('#e6e8e4');
  {
    const s = new Spot(T, B, Fr, 6385.6, -8686.9, 1.531 + PI / 2, 0.1);
    s.box(-5, 5, 0, 14, -0.8, 2.95, M.PLANK ?? M.SIDING, wh);
    s.front(-5, 5, 0, 14, 3.1, 5.1, M.SHINGLE, lin('#8b8f8c'), M.SIDING, gn, 0.4);
    s.box(-5.1, 5.1, -0.08, 0.05, 2.85, 3.15, M.TRIM, gn);
    s.garage(-2.9, 3, 2.35, wh);
    s.pane(-2.95, -2.85, 0.1, 2.35, M.TRIM, lin('#b9bcb8'), 0.08);
    s.box(0.5, 4.8, -0.06, 0.05, 0, 0.5, M.TRIM, gn);
    s.pane(0.7, 4.6, 0.55, 2.35, M.STORE, gn, 0.08, 0.33);
    s.pane(0.4, 4.9, 2.35, 2.5, M.TRIM, gn, 0.08);
    s.pane(-0.85, 0.15, 0.05, 2.2, M.STORE, gn, 0.07, 0.6);
    s.word('Isle of Hope Marina', -1.9, 1.9, 4.05, 0.72, '#f2ead6', '#6d543a', 0, 0.12);
    s.solid(-5, 5, 0, 14, 5);
    // the radio mast behind
    for (let h = 0; h < 15; h += 1)
      for (const [a, b] of [
        [-0.16, -0.16],
        [0.16, -0.16],
        [0, 0.16],
      ])
        s.box(-6 + a - 0.02, -6 + a + 0.02, 8 + b - 0.02, 8 + b + 0.02, h, h + 1, M.TRIM, lin('#9ba0a2'));
    // iron fence along the marsh
    const F = (x0, y0, x1, y1) => {
      const l = hypot(x1 - x0, y1 - y0),
        n = ceil(l / 0.16);
      const b = lin('#15181a');
      for (let i = 0; i <= n; i++) {
        const x = lp(x0, x1, i / n),
          y = lp(y0, y1, i / n),
          big = i % 15 === 0 ? 0.04 : 0.011;
        s.box(x - big, x + big, y - big, y + big, -0.5, i % 15 ? 1.25 : 1.42, M.TRIM, b);
      }
      for (const h of [0.12, 1.05]) s.quad([x0, y0, h], [x1, y1, h], [x1, y1, h + 0.045], [x0, y0, h + 0.045], M.TRIM, b);
    };
    F(-5, 2, -6.8, 2);
    F(-9, 2, -30, -1.5);
  }
  {
    // the pavilion
    const s = new Spot(T, B, Fr, 6421.6, -8668.6, 1.567 + PI / 2);
    s.y = s.f.y = -9.25;
    const wd = lin('#8d8473');
    s.box(-7, 7, 0, 14, -0.25, 0, M.WOOD, wd);
    for (let x = -6.6; x < 7; x += 3.3)
      for (let y = 0.4; y < 14; y += 3.3) s.box(x - 0.14, x + 0.14, y - 0.14, y + 0.14, -5, -0.2, M.TRIM, lin('#4a4136'));
    for (let x = -6.8; x <= 6.81; x += 3.4)
      for (let y = 0.2; y <= 13.81; y += 3.4) if (abs(abs(x) - 6.8) < 0.1 || y < 0.3 || y > 13.7) s.post(x, y, 0, 3, 0.1);
    for (const [a, b] of [
      [
        [-6.8, 0.2],
        [6.8, 0.2],
      ],
      [
        [6.8, 0.2],
        [6.8, 13.8],
      ],
      [
        [6.8, 13.8],
        [-6.8, 13.8],
      ],
      [
        [-6.8, 13.8],
        [-6.8, 0.2],
      ],
    ]) {
      const n = 17;
      for (const h of [0.1, 0.95]) {
        s.quad([...a, h], [...b, h], [...b, h + 0.09], [...a, h + 0.09], M.TRIM, W0);
        s.quad([...b, h], [...a, h], [...a, h + 0.09], [...b, h + 0.09], M.TRIM, W0);
      }
      for (let i = 0; i < n; i++) {
        const x0 = lp(a[0], b[0], i / n),
          y0 = lp(a[1], b[1], i / n),
          x1 = lp(a[0], b[0], (i + 1) / n),
          y1 = lp(a[1], b[1], (i + 1) / n);
        for (const [h0, h1] of [
          [0.15, 0.95],
          [0.95, 0.15],
        ])
          s.quad([x0, y0, h0], [x1, y1, h1], [x1, y1, h1 + 0.05], [x0, y0, h0 + 0.05], M.TRIM, W0);
      }
      s.f.wall(a, b, 2.7, 3.05, M.TRIM, W0);
    }
    s.hip(-7, 7, 0, 14, 3, 4.9, M.SHINGLE, lin('#4c7a62'), 0.7);
    s.box(-1.2, 1.2, 5.8, 8.2, 4.6, 5.4, M.TRIM, W0);
    s.hip(-1.2, 1.2, 5.8, 8.2, 5.4, 6, M.SHINGLE, lin('#4c7a62'), 0.3);
    for (const [x, y] of [
      [-3.5, 4],
      [3.5, 4],
      [-3.5, 10],
      [3.5, 10],
    ]) {
      s.box(x - 0.9, x + 0.9, y - 0.4, y + 0.4, 0.72, 0.78, M.WOOD, wd);
      for (const e of [-0.75, 0.75]) s.box(x - 0.9, x + 0.9, y + e - 0.14, y + e + 0.14, 0.42, 0.47, M.WOOD, wd);
    }
  }
}

// ---- Truman Parkway's cream sound walls, with a guardrail in front
function soundwall(T, B, Fr, pts) {
  const C = lin('#d6cdb9'),
    D = lin('#bdb39d'),
    G = lin('#9ba1a4');
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]],
      l = hypot(b[0] - a[0], b[1] - a[1]),
      th = atan2(b[1] - a[1], b[0] - a[0]),
      y = min(T.y(a[0], -a[1]), T.y(b[0], -b[1])),
      f = new Fr(B, a[0], -a[1], y, th),
      n = 13,
      h = 4.7;
    f.box(-0.12, 0.12, -0.2, 0.2, -1, h + 0.12, M.TRIM, C);
    for (let k = 0; k < n; k++) {
      const h0 = (k * h) / n,
        h1 = ((k + 1) * h) / n,
        hm = lp(h0, h1, 0.72);
      for (const s of [1, -1]) {
        const P = s > 0 ? [0, l] : [l, 0],
          o = s * 0.06,
          Q = (e, d, hh) => f.P(e, d, hh);
        B.quad(
          Q(P[0], -o - s * 0.05, h0 - (k ? 0 : 1)),
          Q(P[1], -o - s * 0.05, h0 - (k ? 0 : 1)),
          Q(P[1], -o - s * 0.05, hm),
          Q(P[0], -o - s * 0.05, hm),
          [0, 0],
          [l, 0],
          [l, 0.3],
          [0, 0.3],
          [M.TRIM, 0, l, 1],
          C,
        );
        B.quad(
          Q(P[0], -o - s * 0.05, hm),
          Q(P[1], -o - s * 0.05, hm),
          Q(P[1], -o, h1),
          Q(P[0], -o, h1),
          [0, 0],
          [l, 0],
          [l, 0.1],
          [0, 0.1],
          [M.TRIM, 0, l, 1],
          D,
        );
      }
    }
    f.top(0, l, -0.12, 0.12, h, M.TRIM, C);
    // the wall stands to the right of traffic; the rail runs on the road side
    for (const s of [1]) {
      const d = 1.5 * s;
      for (let x = 1; x < l; x += 2) f.box(x - 0.05, x + 0.05, d - 0.16, d - 0.02, -0.4, 0.72, M.TRIM, G);
      for (const [h0, h1, o0, o1] of [
        [0.42, 0.5, 0, 0.08],
        [0.5, 0.57, 0.08, 0],
        [0.57, 0.65, 0, 0.08],
        [0.65, 0.74, 0.08, 0],
      ])
        for (const e of [0, 1]) {
          const v = [f.P(0, d + o0, h0), f.P(l, d + o0, h0), f.P(l, d + o1, h1), f.P(0, d + o1, h1)];
          if (e) v.reverse();
          B.quad(...v, [0, 0], [l, 0], [l, 0.1], [0, 0.1], [M.TRIM, 0, l, 1], G);
        }
    }
    const c = f.P(l / 2, 0, 0);
    T.solid({ o: [c[0], c[2], cos(th), -sin(th), l / 2, 0.25], x: c[0], z: c[2], h: y + h }, l / 2 + 1);
  }
}

// ---- Jenkins High: the glass entrance under its canopy, lamps down the palm walk from DeRenne
function jenkins(T, B, Fr) {
  const s = new Spot(T, B, Fr, 2580.1 + 6, -4753.5 - 40.4, -PI / 2 + 0.024),
    ch = lin('#4b5156');
  s.box(-11, 11, -3.4, 4, -0.5, 9.6, M.STUCCO, lin('#dfe0dc'));
  for (let l = 0; l < 2; l++)
    for (let i = 0; i < 6; i++)
      s.pane(-9.6 + i * 3.2, -9.6 + i * 3.2 + 3, 0.2 + l * 4.4, 4.2 + l * 4.4, M.STORE, ch, 0.05, (i * 0.31 + l * 0.5) % 1, -3.4);
  s.box(-13, 13, -9, -3.4, 4.3, 4.75, M.TRIM, lin('#eceae4'));
  for (const x of [-12, -4, 4, 12]) s.post(x, -8.4, -0.4, 4.3, 0.22, W0);
  s.word('Jenkins High School', -9, 9, 9.05, 0.85, '#8a1f24', '', -3.4);
  s.solid(-11, 11, -3.4, 4, 9);
  const L = lin('#17191b');
  for (let k = 0; k < 7; k++)
    for (const e of [-1, 1]) {
      const u = lp(2571.5, 2583, k / 6.5) + e * 4.4,
        v = lp(-4966, -4815, k / 6.5),
        f = new Fr(B, u, -v, T.y(u, -v), 0);
      f.box(-0.09, 0.09, -0.09, 0.09, 0, 3.7, M.TRIM, L);
      f.box(-0.18, 0.18, -0.18, 0.18, 0, 0.5, M.TRIM, L);
      f.box(-0.17, 0.17, -0.17, 0.17, 3.7, 4.2, M.LAMP, W0);
      f.box(-0.22, 0.22, -0.22, 0.22, 4.2, 4.32, M.TRIM, L);
    }
}

const AT = {
  '8_1': [victory],
  '9_7': [strip],
  '8_0': [cottage],
  '9_6': [ranchHip, ranchGable, duplex],
  '11_7': [marina],
  '7_3': [jenkins],
};
export function* spots(T, J, Build, Fr, houseMat) {
  const L = AT[T.i + '_' + T.j] || [];
  if (L.length || J.sw) {
    const B = new Build();
    for (const f of L) {
      f(T, B, Fr);
      yield;
    }
    for (const p of J.sw || []) soundwall(T, B, Fr, p);
    T.mesh(B.geo(), houseMat(), { cast: 1 });
    yield;
  }
  // boats at the docks, on the tide
  if (J.bo) {
    const B = new Build();
    for (const [u, v, a, k, r] of J.bo) boat(B, Fr, u, -v, a, ['skiff', 'cruiser', 'yacht', 'sail'][k], r);
    T.float = T.mesh(B.geo(), houseMat());
    yield;
  }
}

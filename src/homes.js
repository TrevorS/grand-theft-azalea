// What makes a Southside building look like what it is: shop fronts, drive-throughs, gas canopies, offices, motels, schools,
// and the porches, gables, carports and garages that date a house. Shapes and colours are drawn by rule from its use and year.
import { M } from './kinds.js';
import { i16 } from './pave.js';
import * as THREE from 'three';
const { min, max, abs, floor, ceil, hypot, round, sin, cos, atan2, PI } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  lp = (a, b, t) => a + (b - a) * t,
  lin = (h) => {
    const c = new THREE.Color(h);
    return [c.r, c.g, c.b];
  },
  fr1 = (x) => x - floor(x),
  pick = (L, r) => L[(r() * L.length) | 0];
const W0 = lin('#ece9e0'),
  DK = lin('#1d2022'),
  CONC = [0.42, 0.405, 0.37],
  STEEL = [0.5, 0.51, 0.51],
  POP = ['#8e2a22', '#1f4f7a', '#c7842a', '#2d6a47', '#5a2a5c', '#1c6470', '#b0482a'].map(lin),
  AWN = ['#7a2c24', '#24505a', '#2f5a3c', '#1f3350', '#a5722c', '#4a2a4a'].map(lin),
  SKIN = {
    10: [
      [M.STUCCO, '#d9c8a6'],
      [M.BRICK, '#8a5a48'],
      [M.STUCCO, '#c9b7a0'],
      [M.STUCCO, '#e6e0d2'],
    ],
    11: [
      [M.STUCCO, '#e2dccb'],
      [M.BRICK, '#94695a'],
      [M.METAL, '#d5d6d2'],
    ],
    12: [
      [M.STUCCO, '#d8b98a'],
      [M.BRICK, '#7b5148'],
      [M.SIDING, '#6d7a6c'],
      [M.STUCCO, '#c98d62'],
    ],
    13: [
      [M.BRICK, '#85574a'],
      [M.BRICK, '#a88b7b'],
      [M.STUCCO, '#d9d2c2'],
    ],
    14: [
      [M.STUCCO, '#d9ccb2'],
      [M.BRICK, '#94695a'],
      [M.STUCCO, '#e4dccb'],
      [M.STUCCO, '#cdb69a'],
    ],
    15: [
      [M.PANEL, '#d6cfbf'],
      [M.PANEL, '#c8c4ba'],
      [M.PANEL, '#bfae95'],
    ],
    16: [
      [M.BRICK, '#85574a'],
      [M.BRICK, '#9c7f6c'],
      [M.STUCCO, '#d5cdbd'],
      [M.PANEL, '#cfcabd'],
    ],
    17: [
      [M.STUCCO, '#e2d6bd'],
      [M.STUCCO, '#cfc2ac'],
      [M.BRICK, '#94695a'],
    ],
    18: [
      [M.BRICK, '#86635a'],
      [M.SIDING, '#cfcab8'],
      [M.SIDING, '#b9b6a4'],
      [M.BRICK, '#a88b7b'],
    ],
    19: [
      [M.METAL, '#d2d4d0'],
      [M.STUCCO, '#e2ded2'],
      [M.PANEL, '#c4c6c4'],
    ],
    20: [
      [M.METAL, '#c9cbc7'],
      [M.METAL, '#a9b2b4'],
      [M.PANEL, '#cbc6b9'],
      [M.METAL, '#cbbfa6'],
    ],
    21: [[M.STUCCO, '#ddcfb4']],
    22: [
      [M.BRICK, '#9c7f6c'],
      [M.STUCCO, '#dcd5c6'],
      [M.BRICK, '#85574a'],
    ],
    23: [
      [M.BRICK, '#8a5648'],
      [M.BRICK, '#9a6a56'],
      [M.BRICK, '#a07c66'],
    ],
    26: [
      [M.STUCCO, '#e2dccd'],
      [M.BRICK, '#94695a'],
      [M.STUCCO, '#cfc0a4'],
      [M.BRICK, '#7b5148'],
      [M.STUCCO, '#c4cbc4'],
    ],
  };
for (const k in SKIN) SKIN[k] = SKIN[k].map(([t, c]) => [t, lin(c)]);
export const skin = (st, r) => pick(SKIN[st] || SKIN[26], r);
// a face: { a, b, n, L }; a point t metres along it and o metres out
const on = (F, t, o = 0) => [lp(F.a[0], F.b[0], t / F.L) + F.n[0] * o, lp(F.a[1], F.b[1], t / F.L) + F.n[1] * o];
class Face {
  constructor(g, F, sd) {
    this.g = g;
    this.F = F;
    this.sd = sd;
  }
  // flat patch on the wall
  p(t0, t1, h0, h1, T, C, o = 0.03, s = this.sd) {
    if (t1 - t0 > 0.05 && h1 - h0 > 0.05) this.g.wall(on(this.F, t0), on(this.F, t1), h0, h1, T, C, s, o);
  }
  // a block standing out from the wall
  b(t0, t1, o0, o1, h0, h1, T, C, under = 0) {
    const g = this.g,
      A = on(this.F, t0, o0),
      B = on(this.F, t1, o0),
      c = on(this.F, t1, o1),
      D = on(this.F, t0, o1),
      q = (P, Q) => g.wall(P, Q, h0, h1, T, C, this.sd);
    q(D, c);
    q(A, D);
    q(c, B);
    if (o0 > 0.3) q(B, A);
    const z = (h, w) =>
      g.B.quad(
        g.P(...w[0], h),
        g.P(...w[1], h),
        g.P(...w[2], h),
        g.P(...w[3], h),
        [0, 0],
        [t1 - t0, 0],
        [t1 - t0, o1 - o0],
        [0, o1 - o0],
        [T === M.STUCCO || T === M.PANEL ? T : M.CONC, this.sd, 1, 1],
        C,
      );
    z(h1, [D, c, B, A]);
    if (under) z(h0, [A, B, c, D]);
  }
  slope(t0, t1, o0, o1, h0, h1, T, C) {
    const g = this.g;
    g.B.quad(
      g.P(...on(this.F, t0, o1), h1),
      g.P(...on(this.F, t1, o1), h1),
      g.P(...on(this.F, t1, o0), h0),
      g.P(...on(this.F, t0, o0), h0),
      [0, 0],
      [t1 - t0, 0],
      [t1 - t0, o1 - o0],
      [0, o1 - o0],
      [T, this.sd, 1, 1],
      C,
    );
  }
}
const PLAIN = {
  10: ['Burgers', 'Chicken', 'Drive-thru', 'Tacos'],
  11: ['Food mart', 'Corner store'],
  12: ['Seafood', 'Grill', 'Barbecue', 'Diner', 'Wings'],
  13: ['Bank', 'Credit union'],
  14: [
    'Nails',
    'Dry cleaners',
    'Pizza',
    'Tax service',
    'Beauty supply',
    'Barber',
    'Phones',
    'Chinese',
    'Vape',
    'Shoes',
    'Thrift',
    'Dentist',
    'Laundry',
    'Gifts',
  ],
  15: ['Department store', 'Home goods', 'Furniture', 'Groceries'],
  16: ['Offices'],
  17: ['Motel', 'Inn'],
  19: ['Tires', 'Auto repair', 'Brakes', 'Oil change'],
  20: ['Supply', 'Storage'],
  22: ['Medical', 'Dental', 'Pediatrics'],
  26: ['Salon', 'Insurance', 'Consignment', 'Pawn', 'Music', 'Florist', 'Optical', 'Uniforms', 'Hardware', 'Bakery'],
};
// The street side of anything that is not a house. main: the face with the door
export function facade(T, f, g, F, st, h, sd, r, main, names, wall) {
  const L = F.L,
    X = new Face(g, F, sd),
    word = (t, a, b, m, hh, o, ink, plate) => T.words.push([f, t, b - a, hh, m, o, ink, plate, 0, [on(F, a, o), on(F, b, o)]]),
    acc = POP[((sd * 997) % POP.length) | 0],
    inks = ['#f7f1e2', '#1f2a33', '#8e1f1a', '#1b4a35', '#143a63'],
    fls = max(1, floor(h / 3.5)),
    light = wall[1][0] > 0.35;
  const sign = (t, a, b, m, hh, o = 0.09) => {
    const w = min(b - a, hh * (0.62 * t.length + 1.1)),
      c = (a + b) / 2;
    word(t, c - w / 2, c + w / 2, m, hh, o, light ? inks[1 + (((sd * 61 + t.length) % 4) | 0)] : inks[0], null);
  };
  const windows = (w, hw, sp, sill, T2 = M.WIN, C = DK) => {
    const n = max(1, floor((L - 0.8) / sp));
    for (let l = 0; l < fls; l++)
      for (let i = 0; i < n; i++) {
        const t = (L * (i + 0.5)) / n;
        X.p(
          t - w / 2,
          t + w / 2,
          (l * h) / fls + sill,
          min((l * h) / fls + sill + hw, h - 0.25),
          T2,
          C,
          0.03,
          fr1(sd + i * 0.137 + l * 0.31),
        );
      }
  };
  let door = null;
  if (L < 1.4) return null;
  if (st === 14 || st === 26 || st === 12 || st === 11) {
    if (!main) {
      if (r() < 0.5) X.p(L * 0.2, L * 0.2 + 1, 0.1, 2.2, M.TRIM, STEEL);
      if (st === 12) windows(1.5, 1.3, 3.6, 1);
      else if (st === 26 && L > 6) {
        // the other sides of a small shop: a few plain windows, a parapet line, sometimes an awning
        windows(1.9, 1.5, 3.8, 0.95, M.STORE, W0);
        X.b(0, L, 0, 0.07, h - 0.28, h - 0.12, M.TRIM, acc);
        if (r() < 0.5) X.slope(L * 0.12, L * 0.88, 0.02, 0.95, 3, 2.55, M.AWN, pick(AWN, r));
      }
      return null;
    }
    const n = max(1, min(12, round(L / (st === 14 ? 7.6 : 8.5)))),
      bw = L / n,
      gh = min(2.9, h - 0.95),
      NM = PLAIN[st];
    for (let i = 0; i < n; i++) {
      const a = i * bw,
        b = a + bw,
        t = names[i] || (names.length && n <= 3 && !i ? names[0] : NM[floor(fr1(sd * 7.3 + i * 0.381) * NM.length)]);
      X.p(a + 0.45, b - 0.45, 0.42, gh, M.STORE, W0, 0.03, fr1(sd + i * 0.27));
      X.p(a + 0.45, b - 0.45, 0.02, 0.42, st === 12 ? M.BRICK : M.TRIM, st === 12 ? lin('#7b5148') : DK, 0.05);
      X.p(lp(a, b, 0.5) - 0.5, lp(a, b, 0.5) + 0.5, 0.05, 2.25, M.STORE, W0, 0.07, fr1(sd + i));
      X.b(
        a - 0.18,
        a + 0.18,
        0,
        0.16,
        0,
        h + 0.1,
        wall[0],
        wall[1].map((q) => q * 0.9),
      );
      if (st === 14) continue;
      if (names.length === 1 && i > 0 && n < 4) continue;
      sign(t, a + 0.4, b - 0.4, (gh + h) / 2 + 0.1, min(1.05, (h - gh) * 0.55));
      if (r() < 0.6) X.slope(a + 0.5, b - 0.5, 0.02, 1.25, gh + 0.32, gh - 0.3, M.AWN, pick(AWN, r));
    }
    if (st === 14) {
      // a covered walk along the whole front
      const y0 = min(3.05, h - 0.9),
        y1 = max(h + 0.5, y0 + 1.1),
        dp = 2.7;
      X.b(0, L, 0, dp, y0, y1, wall[0], wall[1], 1);
      X.b(-0.05, L + 0.05, dp - 0.1, dp + 0.06, y1 - 0.22, y1 + 0.02, M.TRIM, acc);
      X.b(-0.2, L + 0.2, 0, dp + 0.1, -0.4, 0.13, M.CONC, CONC);
      for (let i = 0; i <= n; i++)
        X.b(
          clamp(i * bw - 0.22, 0, L - 0.44),
          clamp(i * bw + 0.22, 0.44, L),
          dp - 0.5,
          dp - 0.06,
          0.13,
          y0,
          i % 2 ? wall[0] : M.BRICK,
          i % 2 ? wall[1] : lin('#94695a'),
        );
      for (let i = 0; i < n; i++)
        sign(
          names[i] || NM[floor(fr1(sd * 7.3 + i * 0.381) * NM.length)],
          i * bw + 0.4,
          (i + 1) * bw - 0.4,
          (y0 + y1) / 2 - 0.05,
          min(0.85, (y1 - y0) * 0.62),
          dp + 0.04,
        );
      if (n > 4) {
        const m = L / 2;
        X.b(
          m - bw * 0.7,
          m + bw * 0.7,
          0,
          dp + 0.12,
          y1,
          y1 + 1.5,
          wall[0],
          wall[1].map((q) => q * 0.94),
        );
      }
    } else if (st === 12) X.b(L * 0.5 - 2, L * 0.5 + 2, 0, 0.5, h, h + 1.3, wall[0], acc);
    else X.b(0, L, 0, 0.1, h - 0.12, h + 0.12, M.TRIM, acc);
    door = bw / 2;
  } else if (st === 10) {
    const w = main || r() < 0.6;
    if (w) X.p(L * 0.12, L * 0.88, 0.5, 2.6, M.STORE, W0);
    X.b(-0.12, L + 0.12, 0, 0.35, h - 0.9, h + 0.75, M.STUCCO, acc);
    X.b(-0.1, L + 0.1, 0.33, 0.4, h - 1.02, h - 0.9, M.LAMP, W0);
    if (main) {
      X.b(
        L * 0.5 - 2.4,
        L * 0.5 + 2.4,
        0,
        0.9,
        0,
        h + 2.1,
        wall[0],
        wall[1].map((q) => q * 0.85),
      );
      X.p(L * 0.5 - 1, L * 0.5 + 1, 0.05, 2.5, M.STORE, W0, 0.95);
      sign(names[0] || pick(PLAIN[10], r), L * 0.5 - 2.2, L * 0.5 + 2.2, h + 1.1, 0.9, 0.98);
      door = L / 2;
    } else if (L > 9 && r() < 0.6) {
      X.p(L * 0.3, L * 0.3 + 1.3, 1, 2.2, M.STORE, W0, 0.06);
      X.b(L * 0.3 - 1.6, L * 0.3 + 2.9, 0, 3.1, 2.75, 3.1, M.TRIM, acc, 1);
      X.b(L * 0.3 + 2.5, L * 0.3 + 2.75, 2.75, 3, 0, 2.75, M.TRIM, W0);
    }
  } else if (st === 13) {
    windows(1.5, 1.7, 3.2, 0.7);
    if (main) {
      const a = L * 0.5 - 3,
        b = L * 0.5 + 3;
      X.b(a, b, 0, 2.6, 3, 3.7, M.TRIM, W0, 1);
      for (const t of [a + 0.2, a + 2, b - 2.3, b - 0.5]) X.b(t, t + 0.32, 2.1, 2.42, 0, 3, M.TRIM, W0);
      X.p(L / 2 - 1.1, L / 2 + 1.1, 0.05, 2.6, M.STORE, W0, 0.05);
      sign(names[0] || 'Bank', a, b, 3.35, 0.5, 2.63);
      door = L / 2;
    } else if (L > 8 && r() < 0.5) X.b(L * 0.2, L * 0.8, 0, 6.5, 3, 3.7, M.TRIM, W0, 1);
  } else if (st === 15 || st === 21) {
    for (let t = 4.5; t < L - 2; t += 9)
      X.b(
        t - 0.4,
        t + 0.4,
        0,
        0.22,
        0,
        h + 0.55,
        wall[0],
        wall[1].map((q) => q * 0.88),
      );
    X.p(0, L, h - 1.5, h - 0.7, M.STUCCO, st === 21 ? lin('#b89d78') : acc, 0.04);
    X.p(0, L, 0, 0.9, M.BRICK, lin('#8a6a58'), 0.05);
    if (main || (st === 21 && L > 40)) {
      const w = min(11, L * 0.4),
        m = L / 2,
        top = h + (st === 21 ? 2.6 : 1.7);
      X.b(m - w, m + w, 0, 2.8, 0, top, M.STUCCO, st === 21 ? lin('#e9dfc8') : wall[1].map((q) => min(0.85, q * 1.12)));
      X.p(m - w * 0.62, m + w * 0.62, 0.05, st === 21 ? 5.2 : 3.6, M.STORE, W0, 2.84);
      X.b(m - w * 0.72, m + w * 0.72, 2.8, 5, st === 21 ? 5.3 : 3.75, st === 21 ? 5.75 : 4.15, M.TRIM, acc, 1);
      for (const s of [-1, 1])
        X.b(m + s * w * 0.68 - 0.22, m + s * w * 0.68 + 0.22, 4.4, 4.84, 0, st === 21 ? 5.3 : 3.75, M.TRIM, W0);
      if (main) sign(names[0] || pick(PLAIN[15], r), m - w * 0.8, m + w * 0.8, st === 21 ? 7.6 : 5.2, 1.5, 2.88);
      door = m;
    }
  } else if (st === 16 || st === 22 || st === 23) {
    if (st === 23 || r() < 0.55) windows(min(3.4, L * 0.4), 1.65, 5.2, 0.95, M.STORE, DK);
    else windows(1.35, 1.7, 3.1, 0.8);
    if (st !== 23) X.p(0, L, h - 0.5, h - 0.1, M.TRIM, W0, 0.05);
    else
      for (let t = 2.6; t < L - 1; t += 5.2)
        X.b(
          t - 0.24,
          t + 0.24,
          0,
          0.16,
          0,
          h,
          M.BRICK,
          wall[1].map((q) => q * 0.86),
        );
    if (main) {
      const w = min(st === 23 ? 5.5 : 3, L * 0.35),
        m = L / 2,
        t = st === 23 ? min(h, 5.4) : 3.1;
      X.b(
        m - w,
        m + w,
        0,
        0.8,
        0,
        t + 0.9,
        st === 23 ? M.STUCCO : wall[0],
        st === 23 ? lin('#e4dcc8') : wall[1].map((q) => q * 0.86),
      );
      X.p(m - w * 0.72, m + w * 0.72, 0.05, t - 0.3, M.STORE, W0, 0.84);
      X.b(m - w - 0.4, m + w + 0.4, 0.8, st === 23 ? 4.6 : 2.6, t, t + 0.4, M.TRIM, W0, 1);
      for (const s of [-1, 1])
        X.b(m + s * w - 0.15, m + s * w + 0.15, (st === 23 ? 4.6 : 2.6) - 0.5, (st === 23 ? 4.6 : 2.6) - 0.2, 0, t, M.TRIM, W0);
      if (names[0] || st !== 23)
        sign(names[0] || PLAIN[st][0], max(0.3, m - 9), min(L - 0.3, m + 9), t + 0.72, 0.62, (st === 23 ? 4.6 : 2.6) + 0.04);
      door = m;
    }
  } else if (st === 17 || st === 18) {
    const n = max(1, floor(L / (st === 17 ? 4.1 : 5.6))),
      bal = main || L > 12;
    for (let l = 0; l < fls; l++) {
      const y = (l * h) / fls;
      for (let i = 0; i < n; i++) {
        const m = (L * (i + 0.5)) / n;
        if (st === 17 && bal) {
          X.p(m - 1.5, m - 0.55, y + 0.15, y + 2.25, M.DOOR, acc, 0.04, fr1(sd + i));
          X.p(m - 0.2, m + 1.5, y + 0.8, y + 2.1, M.WIN, W0, 0.03, fr1(sd + i * 0.3 + l * 0.5));
        } else {
          X.p(m - 1.9, m - 0.7, y + 0.9, y + 2.25, M.WIN, W0, 0.03, fr1(sd + i * 0.31 + l * 0.17));
          if (bal && i % 2 === 0) {
            X.p(m + 0.1, m + 1.9, y + 0.12, y + 2.2, M.STORE, W0, 0.03, fr1(sd + i * 0.7 + l));
            X.b(m - 0.2, m + 2.2, 0, 1.5, y - 0.12, y + 0.08, M.CONC, CONC, 1);
            for (const t of [m - 0.2, m + 2.1]) X.b(t, t + 0.1, 1.4, 1.5, y, y + (h / fls - 0.1), M.TRIM, W0);
            X.b(m - 0.2, m + 2.2, 1.44, 1.5, y + 0.95, y + 1.03, M.TRIM, W0);
            for (let k = 0; k < 9; k++) X.b(m - 0.1 + k * 0.27, m - 0.07 + k * 0.27, 1.45, 1.48, y + 0.1, y + 0.95, M.TRIM, W0);
          } else X.p(m + 0.4, m + 1.6, y + 0.9, y + 2.25, M.WIN, W0, 0.03, fr1(sd + i * 0.51 + l * 0.27));
        }
      }
      if (st === 17 && bal && l) {
        X.b(0, L, 0, 1.6, y - 0.18, y + 0.04, M.CONC, CONC, 1);
        X.b(0, L, 1.52, 1.58, y + 0.95, y + 1.02, M.TRIM, W0);
        for (let t = 0.1; t < L; t += 0.9) X.b(t, t + 0.04, 1.53, 1.57, y, y + 0.95, M.TRIM, W0);
      }
    }
    if (st === 17 && bal) for (let t = 0.1; t < L; t += 8.2) X.b(t, t + 0.2, 1.4, 1.6, 0, h, M.TRIM, W0);
    if (main) {
      if (st === 17) sign(names[0] || pick(PLAIN[17], r), L * 0.3, L * 0.7, h + 0.5, 1.1, 0.12);
      door = L / 2;
    }
  } else if (st === 19 || st === 20) {
    const bay = st === 19 ? 4.4 : 7,
      n = floor((L - (main ? 5 : 1)) / bay);
    if (main || L > 14)
      for (let i = 0; i < n; i++) {
        if (st === 20 && r() < 0.35) continue;
        const m = L - (i + 0.5) * bay - 0.4;
        X.p(
          m - (st === 19 ? 1.7 : 1.5),
          m + (st === 19 ? 1.7 : 1.5),
          st === 20 ? 0.9 : 0.05,
          min(h - 0.5, st === 20 ? 3.9 : 3.3),
          M.GARAGE,
          st === 19 ? W0 : [0.5, 0.52, 0.52],
        );
        if (st === 20) X.b(m - 1.5, m + 1.5, 0, 0.25, 0.6, 0.9, M.TRIM, DK);
      }
    if (main) {
      X.p(0.6, min(L, 4.6), 0.4, 2.6, M.STORE, W0);
      X.p(0, L, h - 0.75, h - 0.35, M.TRIM, acc, 0.05);
      sign(names[0] || pick(PLAIN[st], r), 0.5, min(L - 0.4, 12), h - 1.25, 0.8);
      door = 2.6;
    }
  } else if (st === 27) {
    for (let y = 0; y < h; y += 3.1) {
      X.p(0, L, y + 1.05, min(h, y + 2.65), M.DARK, DK, 0.05);
      X.b(0, L, 0, 0.18, y + 0.02, y + 1.05, M.CONC, [0.52, 0.5, 0.46]);
    }
    for (let t = 0.4; t < L; t += 8.4) X.b(t - 0.3, t + 0.3, 0, 0.24, 0, h + 0.9, M.CONC, [0.5, 0.48, 0.44]);
  }
  return door == null ? null : [F, door];
}
// gas pumps under their roof
export function canopy(T, f, g, q, h, sd, r) {
  const [cx, cy, hx, hy] = q,
    acc = POP[((sd * 997) % POP.length) | 0],
    top = clamp(h, 4.6, 5.8);
  g.box(cx - hx, cx + hx, cy - hy, cy + hy, top, top + 0.95, M.TRIM, W0);
  g.box(cx - hx - 0.03, cx + hx + 0.03, cy - hy - 0.03, cy + hy + 0.03, top + 0.28, top + 0.68, M.TRIM, acc);
  g.top(cx - hx, cx + hx, cy - hy, cy + hy, top - 0.01, M.TRIM, W0);
  const ax = hx > hy,
    L = ax ? hx : hy,
    n = max(1, round((L * 2) / 7.5));
  for (let i = 0; i < n; i++)
    for (const s of min(hx, hy) > 5.5 ? [-0.5, 0.5] : [0]) {
      const a = (-1 + (2 * (i + 0.5)) / n) * L,
        b = s * min(hx, hy) * 1.1,
        x = cx + (ax ? a : b),
        y = cy + (ax ? b : a),
        B = (w, d, u0, u1, h0, h1, t, c) =>
          g.box(x + (ax ? u0 : w), x + (ax ? u1 : d), y + (ax ? w : u0), y + (ax ? d : u1), h0, h1, t, c);
      B(-0.6, 0.6, -2.3, 2.3, 0, 0.16, M.CONC, CONC);
      B(-0.16, 0.16, -0.16, 0.16, 0.16, top, M.TRIM, W0);
      for (const u of [-1.35, 1.35]) {
        B(-0.27, 0.27, u - 0.42, u + 0.42, 0.16, 1.75, M.TRIM, [0.8, 0.8, 0.78]);
        B(-0.29, 0.29, u - 0.3, u + 0.3, 1.05, 1.5, M.TRIM, DK);
        B(-0.3, 0.3, u - 0.44, u + 0.44, 1.75, 2.05, M.TRIM, acc);
      }
      for (const u of [-2, 0.9]) B(-0.5, 0.5, u, u + 1.1, top - 0.06, top - 0.02, M.LAMP, W0);
      const c = g.P(x, y, 0);
      T.solid({ x: c[0], z: c[2], r: 0.55 }, 1);
    }
}

// ---------------------------------------------------------------- houses
const VINYL = ['#e6e2d4', '#d9d6c6', '#c9cfcb', '#d6cdb4', '#b9c2b2', '#c4cdd4', '#cbbda3'].map(lin),
  PAINT = ['#ece8dc', '#dfe4e0', '#c8d6d4', '#e8ddb8', '#b7c4b0', '#d8b9a4', '#a9bcc6', '#f0ead8', '#93a59a', '#d9c7a0'].map(lin),
  BRICKS = {
    2: ['#8a5446', '#96604e', '#a5735e', '#b08a74', '#7d4a3e', '#a86a52'],
    3: ['#7b5148', '#8f6552', '#9c7f6c', '#6b4a42', '#a88b7b'],
    4: ['#94695a', '#a88b7b', '#86635a', '#b59a86'],
    5: ['#8f8478', '#9a8c7c', '#7a6a60'],
    1: ['#74463a', '#85574a'],
  };
for (const k in BRICKS) BRICKS[k] = BRICKS[k].map(lin);
const MIX = { 1: [0.1, 0.84], 2: [0.72, 0.2], 3: [0.58, 0.36], 4: [0.26, 0.68], 5: [0.14, 0.78] };
export function homeSkin(st, yr, r) {
  const K = r(),
    m = MIX[st],
    brick = pick(BRICKS[st], r);
  let w =
    K < m[0]
      ? [M.BRICK, brick]
      : K < m[0] + m[1]
        ? [M.SIDING, pick(st === 1 || st === 2 ? PAINT : VINYL, r)]
        : [M.STUCCO, lin('#d8cdb6')];
  if (st === 2 && w[0] === M.BRICK && r() < 0.14) w = [M.BRICK, [0.72, 0.7, 0.65]];
  return { w, front: st >= 3 && w[0] === M.SIDING && r() < (st === 5 ? 0.35 : 0.5) ? [M.BRICK, brick] : null };
}
// a small roof standing out over a door or garage
function gable(f, F, c, w, e, sl, back, wall, rT, rf, sd) {
  const o = 0.55,
    h = (w / 2) * sl,
    P = (t, u, y) => f.P(...on(F, t, u), y);
  f.wall(on(F, c - w / 2, o), on(F, c + w / 2, o), 0, e, wall[0], wall[1], sd);
  f.wall(on(F, c - w / 2, 0), on(F, c - w / 2, o), 0, e, wall[0], wall[1], sd);
  f.wall(on(F, c + w / 2, o), on(F, c + w / 2, 0), 0, e, wall[0], wall[1], sd);
  f.B.tri(P(c - w / 2, o, e), P(c + w / 2, o, e), P(c, o, e + h), [0, e], [w, e], [w / 2, e + h], [wall[0], sd, w, 3], wall[1]);
  const x = 0.35,
    dy = x * sl;
  for (const s of [-1, 1]) {
    const A = P(c + s * (w / 2 + x), o + 0.35, e - dy),
      B = P(c, o + 0.35, e + h),
      C = P(c, -back, e + h),
      D = P(c + s * (w / 2 + x), 0.2, e - dy);
    s > 0
      ? f.B.quad(A, D, C, B, [0, 0], [o, 0], [back, w / 2], [0, w / 2], [rT, sd, 1, 1], rf)
      : f.B.quad(D, A, B, C, [o, 0], [0, 0], [0, w / 2], [back, w / 2], [rT, sd, 1, 1], rf);
    f.B.quad(
      P(c + s * (w / 2 + x), o + 0.36, e - dy - 0.2),
      P(c, o + 0.36, e + h - 0.2),
      P(c, o + 0.36, e + h + 0.02),
      P(c + s * (w / 2 + x), o + 0.36, e - dy + 0.02),
      [0, 0],
      [1, 0],
      [1, 0.2],
      [0, 0.2],
      [M.TRIM, 0, 1, 1],
      W0,
    );
  }
}
// everything about a house that depends on when it was built
export function dressHouse(T, o, f, g, r, H) {
  const { st, yr, e, flat, seed: sd, faces, front: F, fr, wall, frontWall, rT, rf, flag, d } = H;
  const X = new Face(g, F, sd),
    L = F.L,
    out = { door: null, gar: null, porch: null };
  if (frontWall) for (const q of faces) if (q.i === fr) new Face(g, q, sd).p(0, q.L, 0, st === 5 ? 1 : e, ...frontWall, 0.012);
  // where the driveway meets the house
  const ax = fr < 2,
    pos = (q) => (ax ? (d - q.a[1]) / (q.b[1] - q.a[1] || 1) : (d - q.a[0]) / (q.b[0] - q.a[0] || 1)) * q.L;
  let G = null;
  if (flag === 1 && (st >= 3 || (yr > 1961 && r() < 0.35)))
    for (const q of faces) {
      if (q.i !== fr || q.L < 3.4) continue;
      const t = pos(q),
        w = st >= 4 && q.L > 11.5 ? 4.9 : st >= 4 && q.L < 7.6 && q.L > 5.6 ? 4.8 : 2.6;
      if (t > 0 && t < q.L && w < q.L - 0.5) G = [q, clamp(t, w / 2 + 0.3, q.L - w / 2 - 0.3), w];
    }
  const gC = pick([W0, W0, wall[1].map((q) => q * 0.92), lin('#b8a98f')], r),
    Fq = F.q,
    eave = Fq && (ax ? !Fq[4] : !!Fq[4]) && !flat,
    hw = Fq ? (ax ? Fq[2] : Fq[3]) : 4,
    sl = Fq ? Fq.rise / hw : 0.4;
  if (G) {
    const [q, t, w] = G,
      Y = new Face(g, q, sd),
      gb = eave && q === F && st >= 3 && r() < 0.62 && w + 1.6 < q.L;
    if (gb) {
      const s2 = max(sl, 0.5);
      gable(f, q, t, w + 1.4, e, s2, (((w + 1.4) / 2) * s2) / max(sl, 0.2), frontWall || wall, rT, rf, sd);
    }
    const o1 = gb ? 0.6 : 0.03;
    Y.p(t - w / 2 - 0.14, t + w / 2 + 0.14, 0.02, 2.32, M.TRIM, W0, o1 - 0.015);
    Y.p(t - w / 2, t + w / 2, 0.03, 2.18, M.GARAGE, gC, o1);
    if (q === F) out.gar = [t - w / 2 - 0.4, t + w / 2 + 0.4];
  } else if (flag === 2 && r() < [0, 0.3, 0.8, 0.5, 0.2, 0.15][st]) {
    // a carport beside the house, held up on thin posts
    const lim = faces.filter((q) => q.i !== fr).length,
      s = d > 0 ? 1 : -1,
      ed = H.R.reduce((m, q) => max(m, s * (ax ? q[1] : q[0]) + (ax ? q[3] : q[2])), -99) * s,
      nr = ax ? F.n[0] : F.n[1],
      fp = (ax ? F.a[0] : F.a[1]) * 1,
      a = min(ed, ed + s * 3.5),
      b = max(ed, ed + s * 3.5),
      p0 = min(fp - nr * 0.5, fp - nr * 6.3),
      p1 = max(fp - nr * 0.5, fp - nr * 6.3),
      B = (x0, x1, y0, y1, h0, h1, t, c) =>
        ax ? g.box(y0, y1, x0, x1, h0, h1, t, c, sd) : g.box(x0, x1, y0, y1, h0, h1, t, c, sd),
      top = min(e - 0.05, 2.5);
    if (lim) {
      B(a, b, p0, p1, top, top + 0.24, M.TRIM, W0);
      ax ? g.top(p0, p1, a, b, top - 0.005, M.TRIM, W0) : g.top(a, b, p0, p1, top - 0.005, M.TRIM, W0);
      const q = ed + s * 3.35;
      for (const y of [p0 + 0.15, (p0 + p1) / 2, p1 - 0.15]) B(q - 0.06, q + 0.06, y - 0.06, y + 0.06, 0, top, M.TRIM, W0);
      B(a, b, p0, p1, -0.4, 0.06, M.CONC, CONC);
    }
  }
  // front door
  const lo = out.gar && out.gar[0] < L / 2 ? out.gar[1] + 0.4 : 0.7,
    hi = out.gar && out.gar[0] >= L / 2 ? out.gar[0] - 0.4 : L - 0.7,
    t = clamp(lp(lo, hi, 0.34 + r() * 0.32), lo + 0.5, max(lo + 0.5, hi - 0.5)),
    dc = pick(['#5a1f1c', '#1f3340', '#2f4a36', '#6b4a2c', '#e4e0d4', '#23262a', '#7a2c24', '#1c4a55', '#b8923a'].map(lin), r),
    fl0 = st === 1 ? 0.55 : 0.26;
  if (st === 1) for (const q of faces) new Face(g, q, sd).p(0, q.L, -0.5, 0.5, M.BRICK, lin('#7b5148'), 0.03);
  X.p(t - 0.63, t + 0.63, fl0, fl0 + 2.28, M.TRIM, W0, 0.02);
  X.p(t - 0.48, t + 0.48, fl0, fl0 + 2.12, M.DOOR, dc, 0.045);
  if (st >= 4 && r() < 0.6)
    for (const s of [-1, 1]) X.p(t + s * 0.72 - 0.13, t + s * 0.72 + 0.13, fl0 + 0.1, fl0 + 2.05, M.WIN, W0, 0.04);
  out.door = [F, t];
  const wide = st === 1 ? 0.86 : st === 2 ? 0.3 : st === 3 ? 0.3 : 0.42,
    big = o.near && r() < wide,
    dp = big ? (st === 1 ? 2.3 : 1.7) : 1,
    a = big ? (st === 1 ? clamp(t - L * 0.5, 0, L) : max(lo - 0.5, t - 2 - r() * 2)) : t - 0.95,
    b = big ? (st === 1 ? (r() < 0.6 ? L : min(L, t + 3)) : min(hi + 0.4, t + 2 + r() * 2)) : t + 0.95;
  X.b(a, b, 0, dp, -0.6, fl0, st === 1 ? M.BRICK : M.CONC, st === 1 ? lin('#7b5148') : CONC);
  if (st === 1) X.b(t - 0.8, t + 0.8, dp, dp + 0.35, -0.6, 0.34, M.CONC, CONC);
  X.b(t - 0.8, t + 0.8, dp + (st === 1 ? 0.35 : 0), dp + (st === 1 ? 0.7 : 0.33), -0.6, fl0 * 0.42, M.CONC, CONC);
  if (big || (st >= 4 && r() < 0.5) || (st === 2 && r() < 0.5)) {
    const y = min(e - 0.05, fl0 + 2.5),
      n = max(2, round((b - a) / 2.5) + 1);
    for (let i = 0; i < n; i++) {
      const x = lp(a + 0.16, b - 0.16, i / (n - 1));
      if (st === 1) X.b(x - 0.2, x + 0.2, dp - 0.42, dp - 0.04, fl0, fl0 + 0.85, M.BRICK, lin('#7b5148'));
      X.b(
        x - (st === 2 ? 0.035 : 0.09),
        x + (st === 2 ? 0.035 : 0.09),
        dp - 0.3,
        dp - 0.14,
        fl0,
        y,
        M.TRIM,
        st === 2 ? pick([W0, DK], () => fr1(sd * 13)) : W0,
      );
    }
    X.b(a - 0.15, b + 0.15, dp - 0.34, dp - 0.06, y, y + 0.24, M.TRIM, W0, 1);
    if (big && st !== 2 && r() < 0.5 && eave) {
      const w = b - a + 0.5,
        c = (a + b) / 2,
        k = min(0.62, 2.4 / (w / 2)),
        P = (t1, u, h) => f.P(...on(F, t1, u), h);
      f.B.tri(
        P(a - 0.25, dp - 0.1, y + 0.24),
        P(b + 0.25, dp - 0.1, y + 0.24),
        P(c, dp - 0.1, y + 0.24 + (w / 2) * k),
        [0, 2],
        [w, 2],
        [w / 2, 3.4],
        [M.SIDING, sd, w, 3],
        W0,
      );
      for (const s of [-1, 1])
        f.B.quad(
          P(c + s * (w / 2 + 0.25), dp + 0.25, y + 0.14),
          P(c, dp + 0.25, y + 0.26 + (w / 2) * k),
          P(c, -2.5, y + 0.26 + (w / 2) * k),
          P(c + s * (w / 2 + 0.25), -0.3, y + 0.14),
          [0, 0],
          [w / 2, 0],
          [w / 2, dp],
          [0, dp],
          [rT, sd, 1, 1],
          rf,
        );
    } else X.slope(a - 0.3, b + 0.3, 0, dp + 0.3, y + 0.24 + min(0.9, dp * 0.34), y + 0.22, rT, rf);
    if (st === 1 && r() < 0.5)
      for (let x = a + 0.3; x < b - 0.2; x += 0.16)
        if (abs(x - t) > 0.9) X.b(x, x + 0.045, dp - 0.24, dp - 0.19, fl0 + 0.12, fl0 + 0.85, M.TRIM, W0);
  }
  out.porch = [F, a, b, dp, t];
  // windows for the period
  const shut =
      r() < (st === 2 || st === 4 ? 0.45 : 0.15)
        ? pick(['#23303a', '#2f4a36', '#5a1f1c', '#1e1f21', '#6b4a2c'].map(lin), r)
        : null,
    fls = e > 5 ? floor(e / 2.8) : 1,
    fh = e / fls;
  for (const q of faces) {
    const Y = new Face(g, q, sd),
      fnt = q.i === fr,
      sp = st === 1 ? 2.5 : 3.3,
      n = floor((q.L - 0.9) / sp) || (q.L > 2.2 ? 1 : 0);
    for (let l = 0; l < fls; l++)
      for (let i = 0; i < n; i++) {
        const c = (q.L * (i + 0.5)) / n,
          pic = fnt && st === 2 && i === (t > q.L / 2 ? 0 : n - 1) && l === 0,
          w = pic ? 2.3 : st === 1 ? 0.92 : st === 2 ? (fnt ? 1.7 : 1.1) : st === 3 ? 1.05 : 0.95,
          h0 = l * fh + (st === 1 ? 1.15 : st === 2 && !pic ? 1.15 : 0.85),
          h1 = min(l * fh + fl0 + 2.12, (l + 1) * fh - 0.12);
        if (q === F && l === 0 && abs(c - t) < w / 2 + 0.8) continue;
        if (G && q === G[0] && l === 0 && abs(c - G[1]) < w / 2 + G[2] / 2 + 0.3) continue;
        if (!fnt && r() < 0.25) continue;
        const s = fr1(sd + i * 0.137 + l * 0.31 + q.i * 0.57);
        Y.p(c - w / 2 - 0.1, c + w / 2 + 0.1, h0 - 0.12, h1 + 0.1, M.TRIM, W0, 0.018);
        Y.p(c - w / 2, c + w / 2, h0, h1, M.WIN, st === 5 ? DK : W0, 0.032, s);
        Y.b(c - w / 2 - 0.14, c + w / 2 + 0.14, 0, 0.09, h0 - 0.17, h0 - 0.1, M.TRIM, W0);
        if (shut && fnt && !pic)
          for (const z of [-1, 1])
            Y.p(c + z * (w / 2 + 0.33) - 0.19, c + z * (w / 2 + 0.33) + 0.19, h0, h1, M.SIDING, shut, 0.045);
      }
  }
  // planting along the front wall
  if (o.near)
    for (const q of faces)
      if (q.i === fr)
        for (let x = 0.8; x < q.L - 0.5; x += 1.15 + r() * 0.8) {
          if (r() < 0.3 || (q === F && x > a - 0.6 && x < b + 0.6) || (G && q === G[0] && abs(x - G[1]) < G[2] / 2 + 0.7))
            continue;
          const p = f.P(...on(q, x, 0.85), 0);
          T.shrubs.push([p[0], p[2], 0.7 + r() * 0.8, 0.42 + r() * 0.35, r()]);
        }
  return out;
}

// ---------------------------------------------------------------- courts, ball fields, tracks; fences on the lot lines
export function* yards(T, J, Build, houseMat) {
  const D = i16(J.sp),
    B = new Build(),
    y = (x, z) => T.y(x, z);
  const COL = {
    6: [0.34, 0.075, 0.055],
    7: [0.07, 0.17, 0.05],
    8: [0.055, 0.15, 0.3],
    9: [0.36, 0.2, 0.115],
    10: [0.3, 0.29, 0.27],
    11: [0.4, 0.4, 0.38],
    12: [0.42, 0.34, 0.22],
  };
  let q = 0;
  const flat = (pts, h, K) => {
    // short thin strip, for lines
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]],
        l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nx = ((b[1] - a[1]) / l) * 0.05,
        nz = (-(b[0] - a[0]) / l) * 0.05,
        m = max(1, ceil(l / 5));
      for (let k = 0; k < m; k++) {
        const A = [lp(a[0], b[0], k / m), lp(a[1], b[1], k / m)],
          C = [lp(a[0], b[0], (k + 1) / m), lp(a[1], b[1], (k + 1) / m)],
          P = (p, s) => [p[0] + nx * s, y(p[0], p[1]) + h, p[1] + nz * s];
        B.quad(P(A, -1), P(A, 1), P(C, 1), P(C, -1), [0, 9], [0, 9], [0, 9], [0, 9], [M.TRIM, 0, 1, 1], K);
      }
    }
  };
  while (q < D.length) {
    const c = D[q],
      cx = T.x0 + D[q + 1] / 20,
      cz = T.z0 + D[q + 2] / 20,
      an = D[q + 3] / 10000,
      L = D[q + 4] / 20,
      w = D[q + 5] / 20,
      nr = D[q + 6];
    q += 7;
    const R = [];
    for (let r = 0; r < nr; r++) {
      const n = D[q++],
        a = [];
      for (let i = 0; i < n; i++, q += 2) a.push(new THREE.Vector2(T.x0 + D[q] / 20, T.z0 + D[q + 1] / 20));
      R.push(a);
    }
    const K = COL[c],
      up = c === 7 ? 0.05 : 0.085,
      tx = [cos(an), -sin(an)],
      nn = [sin(an), cos(an)],
      at = (a, b) => [cx + tx[0] * a + nn[0] * b, cz + tx[1] * a + nn[1] * b];
    // a sheet over the ground, cut fine enough to lie on it
    const inP = (x, z) => {
      let s = false;
      for (const r of R)
        for (let i = 0, j = r.length - 1; i < r.length; j = i++)
          if (r[i].y > z !== r[j].y > z && x < ((r[j].x - r[i].x) * (z - r[i].y)) / (r[j].y - r[i].y) + r[i].x) s = !s;
      return s;
    };
    if (c !== 7 || true) {
      let Tr = [];
      try {
        Tr = THREE.ShapeUtils.triangulateShape(R[0], R.slice(1));
      } catch {}
      const V = R.flat();
      const put = (a, b, d, k) => {
        const l = max(hypot(a.x - b.x, a.y - b.y), hypot(b.x - d.x, b.y - d.y), hypot(a.x - d.x, a.y - d.y));
        if (l > 9 && k < 6) {
          const m = (p, u) => new THREE.Vector2((p.x + u.x) / 2, (p.y + u.y) / 2);
          const ab = m(a, b),
            bd = m(b, d),
            ad = m(a, d);
          put(a, ab, ad, k + 1);
          put(ab, b, bd, k + 1);
          put(ad, bd, d, k + 1);
          put(ab, bd, ad, k + 1);
          return;
        }
        const P = (p) => [p.x, y(p.x, p.y) + up, p.y],
          s = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
        const [u, v] = s < 0 ? [b, d] : [d, b];
        B.tri(
          P(a),
          P(u),
          P(v),
          [a.x, 9 + a.y],
          [u.x, 9 + u.y],
          [v.x, 9 + v.y],
          [c === 9 || c === 12 || c === 6 ? M.STUCCO : c === 7 ? M.TRIM : M.FLAT, 0.3, 1, 1],
          K,
        );
      };
      if (c !== 9) for (const t of Tr) put(V[t[0]], V[t[1]], V[t[2]], 0);
      else {
        // a skinned infield in the corner where the backstop is, the rest is grass
        let best = null;
        for (const p of R[0]) {
          const d = hypot(p.x - cx, p.y - cz);
          if (!best || d > best[0]) best = [d, p];
        }
        const h = best[1],
          a0 = atan2(cz - h.y, cx - h.x),
          N = 14,
          rr = min(29, L * 0.42);
        for (let i = 0; i < N; i++) {
          const u = a0 + (i / N - 0.5) * 1.62,
            v = a0 + ((i + 1) / N - 0.5) * 1.62;
          for (let k = 0; k < 4; k++) {
            const r0 = (rr * k) / 4,
              r1 = (rr * (k + 1)) / 4,
              Q = (t, s) => new THREE.Vector2(h.x + cos(t) * s, h.y + sin(t) * s);
            put(Q(u, r0), Q(v, r1), Q(u, r1), 5);
            if (k) put(Q(u, r0), Q(v, r0), Q(v, r1), 5);
          }
        }
        for (const s of [-0.785, 0.785])
          flat(
            [
              [h.x, h.y],
              [h.x + cos(a0 + s) * min(80, L * 0.95), h.y + sin(a0 + s) * min(80, L * 0.95)],
            ],
            0.1,
            W0,
          );
        for (const [s, d] of [
          [-0.785, 19],
          [0, 27],
          [0.785, 19],
        ])
          flat(
            [
              [h.x + cos(a0 + s) * d, h.y + sin(a0 + s) * d],
              [h.x + cos(a0 + s) * d + 0.4, h.y + sin(a0 + s) * d],
            ],
            0.13,
            W0,
          );
        // backstop
        const f = [];
        for (let i = -3; i <= 3; i++) f.push([h.x - cos(a0 + i * 0.3) * 6, h.y - sin(a0 + i * 0.3) * 6]);
        for (let i = 0; i < 6; i++) {
          const [a, b] = [f[i], f[i + 1]],
            l = hypot(b[0] - a[0], b[1] - a[1]),
            ya = y(...a);
          B.quad(
            [a[0], ya, a[1]],
            [b[0], ya, b[1]],
            [b[0], ya + 5, b[1]],
            [a[0], ya + 5, a[1]],
            [0, 0],
            [l, 0],
            [l, 5],
            [0, 5],
            [M.MESH, 0, l, 5],
            STEEL,
          );
        }
      }
    }
    const ln = (...p) =>
        flat(
          p.map((u) => at(...u)),
          up + 0.02,
          W0,
        ),
      ok = inP(cx, cz);
    if (c === 8 && ok) {
      // tennis: court length along whichever side is nearer to a court's own, as many as fit side by side
      const fit = (l, o) => (l < 21 ? 99 : abs(Math.log(l / 26))) + (o < 9 ? 9 : 0),
        al = fit(L, w) <= fit(w, L),
        len = al ? L : w,
        oth = al ? w : L,
        n = max(1, round(oth / (len > 30 ? 16.5 : 12.5))),
        sp = oth / n,
        hl = min(11.9, len / 2 - 0.4),
        hw = min(5.5, sp / 2 - 0.4),
        kx = hl / 11.9,
        ky = hw / 5.5;
      for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2) * sp,
          p = (a, b) => (al ? at(a * kx, o + b * ky) : at(o + b * ky, a * kx)),
          s = (...u) =>
            flat(
              u.map((v) => p(...v)),
              up + 0.02,
              W0,
            );
        s([-11.9, -5.5], [11.9, -5.5], [11.9, 5.5], [-11.9, 5.5], [-11.9, -5.5]);
        s([-11.9, -4.1], [11.9, -4.1]);
        s([-11.9, 4.1], [11.9, 4.1]);
        s([-6.4, -4.1], [-6.4, 4.1]);
        s([6.4, -4.1], [6.4, 4.1]);
        s([-6.4, 0], [6.4, 0]);
        const a = p(0, -5.8),
          b = p(0, 5.8),
          ya = y(...a);
        B.quad(
          [a[0], ya, a[1]],
          [b[0], ya, b[1]],
          [b[0], ya + 1.05, b[1]],
          [a[0], ya + 1.05, a[1]],
          [0, 0],
          [12, 0],
          [12, 1],
          [0, 1],
          [M.MESH, 0, 12, 1],
          STEEL,
        );
      }
    } else if (c === 7 && L > 70 && ok) {
      const H = min(L / 2 - 2, 55),
        V = min(w / 2 - 2, 24.4);
      ln([-H, -V], [H, -V], [H, V], [-H, V], [-H, -V]);
      if (w < 62 || L > w * 1.65) {
        for (let a = -45.7; a < 46; a += 4.572) ln([a, -V], [a, V]);
        for (const s of [-1, 1]) {
          const p = at(s * H, 0),
            g = y(...p),
            b = (u, v, h0, h1, t) => {
              const A = at(s * H, u),
                C = at(s * H, v);
              for (const k of [0, 1])
                B.quad(
                  [A[0] + k * t, g + h0, A[1] + k * t],
                  [C[0] + k * t, g + h0, C[1] + k * t],
                  [C[0] + k * t, g + h1, C[1] + k * t],
                  [A[0] + k * t, g + h1, A[1] + k * t],
                  [0, 9],
                  [1, 9],
                  [1, 9],
                  [0, 9],
                  [M.TRIM, 0, 1, 1],
                  [0.75, 0.6, 0.08],
                );
            };
          b(-0.08, 0.08, 0, 3.05, 0.14);
          b(-2.8, 2.8, 3.0, 3.14, 0.12);
          b(-2.85, -2.75, 3, 9, 0.1);
          b(2.75, 2.85, 3, 9, 0.1);
        }
      } else ln([0, -V], [0, V]);
    } else if (c === 10 && ok) {
      const H = min(L / 2 - 0.6, 14),
        V = min(w / 2 - 0.5, 7.6);
      ln([-H, -V], [H, -V], [H, V], [-H, V], [-H, -V]);
      ln([0, -V], [0, V]);
      for (const s of [-1, 1]) {
        ln([s * H, -1.8], [s * (H - 5.8), -1.8], [s * (H - 5.8), 1.8], [s * H, 1.8]);
        const p = at(s * (H + 0.3), 0),
          e = at(s * (H - 1.1), 0),
          g = y(...p),
          a = at(s * (H - 1.1), -0.9),
          b = at(s * (H - 1.1), 0.9);
        B.quad(
          [a[0], g + 2.75, a[1]],
          [b[0], g + 2.75, b[1]],
          [b[0], g + 3.85, b[1]],
          [a[0], g + 3.85, a[1]],
          [0, 9],
          [1, 9],
          [1, 9],
          [0, 9],
          [M.TRIM, 0, 1, 1],
          W0,
        );
        for (const k of [-0.06, 0.06]) {
          B.quad(
            [p[0] + k, g, p[1]],
            [p[0] - k, g, p[1] + 0.06],
            [p[0] - k, g + 3.3, p[1] + 0.06],
            [p[0] + k, g + 3.3, p[1]],
            [0, 9],
            [1, 9],
            [1, 9],
            [0, 9],
            [M.TRIM, 0, 1, 1],
            STEEL,
          );
          B.quad(
            [p[0], g + 3.2, p[1]],
            [e[0], g + 3.2, e[1]],
            [e[0], g + 3.32, e[1]],
            [p[0], g + 3.32, p[1]],
            [0, 9],
            [1, 9],
            [1, 9],
            [0, 9],
            [M.TRIM, 0, 1, 1],
            STEEL,
          );
        }
      }
    } else if (c === 6 && R.length > 1) {
      const m = R[1],
        o = R[0];
      for (const f of [0.25, 0.5, 0.75]) {
        const P = m.map((p) => {
          let b = null;
          for (let i = 0; i < o.length; i++) {
            const a = o[i],
              d = o[(i + 1) % o.length],
              l2 = (d.x - a.x) ** 2 + (d.y - a.y) ** 2 || 1,
              t = clamp(((p.x - a.x) * (d.x - a.x) + (p.y - a.y) * (d.y - a.y)) / l2, 0, 1),
              x = lp(a.x, d.x, t),
              z = lp(a.y, d.y, t),
              e = hypot(x - p.x, z - p.y);
            if (!b || e < b[0]) b = [e, x, z];
          }
          return [lp(p.x, b[1], f), lp(p.y, b[2], f)];
        });
        flat([...P, P[0]], up + 0.02, W0);
      }
    }
    yield;
  }
  const f = i16(J.f),
    WOOD = [
      [0.4, 0.31, 0.21],
      [0.33, 0.3, 0.26],
      [0.46, 0.37, 0.26],
    ];
  for (let i = 0; i < f.length; i += 5) {
    const a = [T.x0 + f[i + 1] / 20, T.z0 + f[i + 2] / 20],
      b = [T.x0 + f[i + 3] / 20, T.z0 + f[i + 4] / 20],
      l = hypot(b[0] - a[0], b[1] - a[1]),
      m = max(1, ceil(l / 7)),
      h = f[i] ? 1.25 : 1.85,
      K = WOOD[((a[0] + b[1]) | 0) % 3] || WOOD[0];
    for (let k = 0; k < m; k++) {
      const A = [lp(a[0], b[0], k / m), lp(a[1], b[1], k / m)],
        C = [lp(a[0], b[0], (k + 1) / m), lp(a[1], b[1], (k + 1) / m)],
        ya = y(...A),
        yb = y(...C),
        s0 = (l * k) / m,
        s1 = (l * (k + 1)) / m;
      B.quad(
        [A[0], ya - 0.1, A[1]],
        [C[0], yb - 0.1, C[1]],
        [C[0], yb + h, C[1]],
        [A[0], ya + h, A[1]],
        [s0, 0],
        [s1, 0],
        [s1, h],
        [s0, h],
        [f[i] ? M.MESH : M.WOOD, 0, l, h],
        K,
      );
      if (!f[i])
        T.solid(
          {
            o: [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2, (C[0] - A[0]) / (l / m), (C[1] - A[1]) / (l / m), l / m / 2, 0.08],
            x: (A[0] + C[0]) / 2,
            z: (A[1] + C[1]) / 2,
            h: ya + h,
          },
          l / m / 2 + 1,
        );
    }
    if (i % 1500 === 0) yield;
  }
  const m = T.mesh(B.geo(), houseMat(), { cast: 1 });
  if (m) T.yard = m;
  yield;
}

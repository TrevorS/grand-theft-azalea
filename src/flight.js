// How an aeroplane moves. Six degrees of freedom: lift, drag, thrust and the turning moments are worked out from the
// angle and speed of the air, then the wheels, wings and walls push back.
//
// The Moss Hawk is a Cessna 172P: its lift, drag, stability and propeller tables, weights and landing gear are the ones
// published in JSBSim's c172p. The Azalea 6 has the size, weight and engines of a Citation Bravo and the stability
// numbers Roskam printed for a small business jet of the same layout.
//
// Body axes are the model's own: +x out along the left wing, +y up, +z out of the nose.
const { sin, cos, tan, atan2, asin, sqrt, abs, min, max, exp, PI, hypot, sign } = Math,
  cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  G = 9.80665,
  DEG = PI / 180;
// a table looked up along one edge
const tab = (T) => {
  const n = T.length / 2;
  return (x) => {
    if (x <= T[0]) return T[1];
    for (let i = 1; i < n; i++)
      if (x < T[i * 2]) {
        const a = T[i * 2 - 2],
          f = (x - a) / (T[i * 2] - a);
        return T[i * 2 - 1] + (T[i * 2 + 1] - T[i * 2 - 1]) * f;
      }
    return T[n * 2 - 1];
  };
};
export const air = (h) => 1.225 * max(0.1, 1 - 2.2558e-5 * h) ** 4.2559;

export const SPEC = {
  prop: {
    m: 960,
    I: [1825, 2667, 1285], // about the wing, the vertical and the nose
    S: 16.17,
    b: 10.91,
    c: 1.494,
    CL: tab([
      -0.35, -0.75, -0.2, -0.55, -0.09, -0.22, 0, 0.25, 0.09, 0.73, 0.1, 0.83, 0.12, 0.92, 0.14, 1.02, 0.16, 1.08, 0.19, 1.19,
      0.21, 1.25, 0.24, 1.35, 0.26, 1.44, 0.28, 1.47, 0.3, 1.43, 0.32, 1.38, 0.34, 1.3, 0.36, 1.15,
    ]),
    CLs: tab([
      -0.35, -0.75, -0.2, -0.55, -0.09, -0.22, 0, 0.25, 0.09, 0.73, 0.1, 0.78, 0.14, 0.81, 0.19, 0.85, 0.24, 0.88, 0.28, 0.92,
      0.32, 0.99, 0.36, 1.15,
    ]),
    as: 0.28,
    CLf: tab([0, 0, 10, 0.2, 20, 0.3, 30, 0.35]),
    CLde: 0.43,
    CLq: 3.9,
    CLad: 1.7,
    CD0: 0.027,
    CDa: tab([
      -0.35, 0.3, -0.2, 0.06, -0.0873, 0.0041, -0.05, 0.0001, 0, 0.0052, 0.0349, 0.0162, 0.0698, 0.0334, 0.1047, 0.0566, 0.1396,
      0.086, 0.1745, 0.1069, 0.2094, 0.1298, 0.2618, 0.1727, 0.3142, 0.19, 0.36, 0.26,
    ]),
    CDf: tab([0, 0, 10, 0.013, 20, 0.026, 30, 0.037]),
    CDb: 0.17,
    CYb: -0.393,
    CYdr: 0.187,
    Clb: -0.0923,
    Clp: -0.484,
    Clr: 0.12,
    Clda: 0.229,
    Cldr: 0.0147,
    Cm0: 0.1,
    Cma: -1.8,
    Cmq: -12.4,
    Cmad: -7.27,
    Cmde: -1.122,
    Cmf: tab([0, 0, 10, -0.0654, 20, -0.0981, 30, -0.114]),
    Cnb: 0.0587,
    Cnp: -0.0278,
    Cnr: -0.0937,
    Cnda: -0.0053,
    Cndr: -0.043,
    el: [28 * DEG, 23 * DEG],
    ai: 17.5 * DEG,
    ru: 16 * DEG,
    flaps: [0, 10, 20, 30],
    prop: {
      D: 1.905,
      I: 2.3,
      P: 119300,
      n0: 700,
      n1: 2700,
      CT: tab([
        0, 0.073, 0.1, 0.073, 0.2, 0.072, 0.3, 0.071, 0.4, 0.069, 0.5, 0.066, 0.6, 0.062, 0.7, 0.055, 0.8, 0.045, 0.9, 0.034, 1,
        0.024, 1.1, 0.013, 1.2, -0.006, 1.3, -0.013, 1.5, -0.034, 1.8, -0.062, 2.3, -0.073,
      ]),
      CP: tab([
        0, 0.058, 0.1, 0.062, 0.2, 0.06, 0.3, 0.058, 0.4, 0.052, 0.5, 0.045, 0.6, 0.0421, 0.7, 0.0389, 0.8, 0.0346, 0.9, 0.028, 1,
        0.0202, 1.1, 0.0111, 1.2, 0.0075, 1.3, 0.0111, 1.5, 0.028, 2, 0.052,
      ]),
    },
    vs: 24.7,
    vr: 28.3,
    vc: 57,
    vno: 66,
    vne: 81,
    wheels: [
      { p: [0, -1.45, 1.185], k: 26300, c: 8700, st: 1 },
      { p: [1.11, -1.375, -0.46], k: 78800, c: 12000, br: 1 },
      { p: [-1.11, -1.375, -0.46], k: 78800, c: 12000, br: 1 },
    ],
    hull: [
      ['nose', 0, -0.05, 2.2],
      ['prop', 0, -0.9, 1.95],
      ['wingL', 5.6, 0.58, -0.35],
      ['wingR', -5.6, 0.58, -0.35],
      ['wingL', 3, 0.5, -0.2],
      ['wingR', -3, 0.5, -0.2],
      ['tail', 0, -0.62, -4.9],
      ['tail', 0, 1.05, -5.6],
      ['tail', 1.75, -0.42, -4.6],
      ['tail', -1.75, -0.42, -4.6],
      ['belly', 0, -0.85, 0],
      ['cab', 0, 0.55, 0.4],
    ],
  },
  jet: {
    m: 5400,
    I: [40500, 58000, 21500],
    S: 31.83,
    b: 15.9,
    c: 2.06,
    CL: tab([-0.4, -0.9, -0.2, -0.9, -0.17, -0.72, 0, 0.18, 0.2, 1.26, 0.23, 1.4, 0.26, 1.48, 0.28, 1.5, 0.31, 1.42, 0.36, 1.12]),
    CLs: tab([-0.4, -0.9, -0.2, -0.9, -0.17, -0.72, 0, 0.18, 0.15, 0.9, 0.2, 0.96, 0.28, 0.98, 0.36, 1.12]),
    as: 0.285,
    CLf: tab([0, 0, 15, 0.35, 40, 0.8]),
    CLde: 0.46,
    CLq: 4.7,
    CLad: 2.2,
    CD0: 0.0215,
    CDa: (a) => 0.05 * (0.18 + 5.4 * cl(a, -0.4, 0.4)) ** 2 + max(0, abs(a) - 0.22) * 0.9,
    CDf: tab([0, 0, 15, 0.014, 40, 0.062]),
    CDg: 0.02,
    CDs: 0.055,
    CLs2: -0.28,
    CDb: 0.2,
    CYb: -0.73,
    CYdr: 0.14,
    Clb: -0.11,
    Clp: -0.45,
    Clr: 0.16,
    Clda: 0.178,
    Cldr: 0.019,
    Cm0: 0.05,
    Cma: -0.75,
    Cmq: -15.5,
    Cmad: -6.7,
    Cmde: -1.24,
    Cmf: tab([0, 0, 15, -0.02, 40, -0.05]),
    Cnb: 0.127,
    Cnp: -0.008,
    Cnr: -0.2,
    Cnda: -0.01,
    Cndr: -0.074,
    el: [25 * DEG, 18 * DEG],
    ai: 18 * DEG,
    ru: 25 * DEG,
    flaps: [0, 15, 40],
    jet: { T: 25680, n0: 0.32 },
    vs: 42.6,
    vr: 53,
    vc: 165,
    vno: 141,
    vne: 160,
    retract: 1,
    wheels: [
      { p: [0, -1.42, 5.28], k: 52000, c: 13000, st: 1 },
      { p: [2.81, -1.42, -0.34], k: 300000, c: 42000, br: 1 },
      { p: [-2.81, -1.42, -0.34], k: 300000, c: 42000, br: 1 },
    ],
    hull: [
      ['nose', 0, -0.35, 6.9],
      ['wingL', 7.85, 0.12, 0.1],
      ['wingR', -7.85, 0.12, 0.1],
      ['wingL', 4.2, -0.1, 0.1],
      ['wingR', -4.2, -0.1, 0.1],
      ['tail', 0, 3.35, -7.1],
      ['tail', 2.6, 1.6, -5.8],
      ['tail', -2.6, 1.6, -5.8],
      ['tail', 0, 0.25, -6.6],
      ['belly', 0, -0.82, 0],
      ['belly', 0, -0.8, 3.6],
      ['cab', 0, 1, 3.6],
    ],
  },
};

const rot = (q, v, o) => {
    const [x, y, z, w] = q,
      [a, b, c] = v,
      i = w * a + y * c - z * b,
      j = w * b + z * a - x * c,
      k = w * c + x * b - y * a,
      l = -x * a - y * b - z * c;
    o[0] = i * w - l * x - j * z + k * y;
    o[1] = j * w - l * y - k * x + i * z;
    o[2] = k * w - l * z - i * y + j * x;
    return o;
  },
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b, o) => {
    const x = a[1] * b[2] - a[2] * b[1],
      y = a[2] * b[0] - a[0] * b[2];
    o[2] = a[0] * b[1] - a[1] * b[0];
    o[0] = x;
    o[1] = y;
    return o;
  };

export class Flight {
  constructor(kind) {
    this.K = SPEC[kind];
    this.kind = kind;
    this.p = [0, 0, 0];
    this.v = [0, 0, 0];
    this.q = [0, 0, 0, 1];
    this.w = [0, 0, 0]; // turning, in body axes
    this.F = [0, 0, 1];
    this.U = [0, 1, 0];
    this.L = [1, 0, 0];
    this.ev = [];
    this.reset([0, 0, 0], 0);
  }
  reset(p, yaw) {
    const K = this.K;
    this.p = [...p];
    this.v = [0, 0, 0];
    this.w = [0, 0, 0];
    this.q = [0, sin(yaw / 2), 0, cos(yaw / 2)];
    Object.assign(this, {
      ...{ thr: 0, de: 0, da: 0, dr: 0, flap: 0, flapSet: 0, gear: 1, gearSet: 1, spoil: 0, brake: 0 },
      ...{ rpm: 0, n1: K.jet ? 0.2 : 0, run: 0, al: 0, be: 0, V: 0, stalled: 0, ld: 1, trim: 0, ti: 0, gnd: 1, gt: 0 },
      ...{
        lost: {},
        dead: 0,
        wet: 0,
        sleep: 1,
        hold: null,
        buff: 0,
        alt: 0,
        comp: [0, 0, 0],
        T: 0,
        scr: 0,
        airT: 0,
        t: 0,
        thc: null,
      },
    });
    this.axes();
    return this;
  }
  axes() {
    rot(this.q, [0, 0, 1], this.F);
    rot(this.q, [0, 1, 0], this.U);
    rot(this.q, [1, 0, 0], this.L);
  }
  get pitch() {
    return asin(cl(this.F[1], -1, 1));
  }
  get bank() {
    return atan2(this.L[1], this.U[1]);
  }
  get speed() {
    return hypot(...this.v);
  }
  // what the pilot asks for: roll, pitch and yaw from -1 to 1 (right, nose up, right), brake 0 to 1
  step(dt, I, E) {
    const n = max(1, min(10, Math.ceil(dt * 120))),
      h = dt / n;
    for (let i = 0; i < n; i++) this.sub(h, I, E);
    this.axes();
  }
  sub(h, I, E) {
    const K = this.K,
      { p, v, w, q, F, U, L } = this;
    this.t += h;
    this.axes();
    const g0 = E.ground(p[0], p[2], p[1]);
    this.alt = p[1] - g0;
    // parked: nothing to do until somebody opens the throttle
    if (this.sleep) {
      if (this.thr > 0.04 && !this.dead) this.sleep = 0;
      else {
        this.engine(h, 0, E.rho || air(p[1] + 12));
        return;
      }
    }
    // ---- the air
    const wd = E.wind ? E.wind(p, this.alt) : [0, 0, 0],
      a = [v[0] - wd[0], v[1] - wd[1], v[2] - wd[2]],
      u = dot(a, F),
      dn = -dot(a, U),
      sd = -dot(a, L),
      V = hypot(u, dn, sd),
      rho = air(p[1] + 12),
      al = V > 1 ? atan2(dn, max(0.5, abs(u))) : 0,
      be = V > 1 ? asin(cl(sd / V, -1, 1)) : 0,
      ad = this.gnd ? 0 : cl((al - this.al) / h, -3, 3);
    this.adf = (this.adf || 0) + (ad - (this.adf || 0)) * min(1, h * 12);
    this.al = al;
    this.be = be;
    this.V = V;
    this.kias = V * sqrt(rho / 1.225) * 1.94384;
    const Q = 0.5 * rho * V * V,
      QS = Q * K.S,
      pr = w[2],
      qr = -w[0],
      rr = -w[1],
      bv = K.b / (2 * max(V, 8)),
      cv = K.c / (2 * max(V, 8));
    if (al > K.as) this.stalled = min(1, this.stalled + h * 5);
    else if (al < 0.13) this.stalled = max(0, this.stalled - h * 2.5);
    this.pilot(h, I, V, rho);
    this.engine(h, V, rho);
    const T = this.T,
      { de, da, dr } = this,
      ge = cl((this.alt - 0.6) / K.b, 0, 1.1),
      kl = 1 + 0.2 * exp(-ge * 6),
      kd = 1 - 0.52 * exp(-ge * 5),
      fl = this.flap,
      wl = this.lost.wingL ? 1 : 0,
      wr = this.lost.wingR ? 1 : 0,
      tl = this.lost.tail ? 0.25 : 1;
    // past the stall a wing is a plate held up to the wind
    const pl = cl((abs(al) - 0.36) / 0.25, 0, 1);
    let CL = (K.CL(al) * (1 - this.stalled) + K.CLs(al) * this.stalled) * (1 - pl) + 1.05 * sin(2 * al) * pl;
    CL =
      (CL + K.CLf(fl) * (1 - this.stalled * 0.6)) * kl +
      K.CLde * de * tl +
      cv * (K.CLq * qr + K.CLad * this.adf) * (1 - this.stalled);
    if (K.CLs2) CL += K.CLs2 * this.spoil;
    const mach = V / 330;
    let CD =
      K.CD0 +
      (K.CDa(al) * (1 - pl) + 1.9 * sin(al) ** 2 * pl) * kd +
      K.CDf(fl) +
      0.06 * abs(de) +
      K.CDb * abs(be) +
      (K.CDg || 0) * this.gear +
      (K.CDs || 0) * this.spoil;
    CD += max(0, mach - 0.67) ** 2 * 3 + (wl + wr) * 0.03;
    CL *= 1 - 0.38 * (wl + wr);
    // stick, slip and spin
    let Cl =
        K.Clb * be +
        bv * (K.Clp * (1 - 1.15 * this.stalled) * pr + (K.Clr + CL * 0.08) * rr) +
        K.Clda * da * (1 - 0.6 * this.stalled) +
        K.Cldr * dr,
      Cm = K.Cm0 + K.Cma * al + cv * (K.Cmq * qr + K.Cmad * this.adf) * tl + K.Cmf(fl),
      Cn = K.Cnb * be * tl + bv * (K.Cnp * pr + K.Cnr * rr) + K.Cnda * da;
    Cl += (wl - wr) * -CL * 0.24 + this.stalled * this.drop * 0.035;
    // the tail sits in the propeller's wash, so it bites before the wing does
    const Qt = K.prop ? 0.5 * rho * (V + 2 * this.vi) ** 2 : Q;
    const Lf = QS * CL,
      Df = QS * CD,
      Yf = QS * (K.CYb * be + K.CYdr * dr),
      iv = 1 / max(V, 0.1),
      ca = cos(al),
      sa = sin(al) * sign(u || 1);
    // along the nose, to the right, down
    let X = T - Df * u * iv + Lf * sa,
      Y = Yf - Df * sd * iv,
      Z = -Df * dn * iv - Lf * ca;
    if (u < 0) X = T + Df;
    let mr = QS * K.b * Cl,
      mp = QS * K.c * Cm + Qt * K.S * K.c * K.Cmde * de * tl + Df * (K.prop ? 0.35 : 0),
      my = QS * K.b * Cn + Qt * K.S * K.b * K.Cndr * dr * tl;
    if (K.prop && !this.easy) {
      // torque and the spiral of the wash: hold some right rudder
      mr -= this.Qp * 0.8;
      my -= T * 0.045 * (1 - V / 90) + this.Qp * 0.25 * al * 4;
    }
    const f = [F[0] * X - L[0] * Y - U[0] * Z, F[1] * X - L[1] * Y - U[1] * Z - K.m * G, F[2] * X - L[2] * Y - U[2] * Z],
      m = [-mp, -my, mr];
    // ---- the ground, under the wheels and anything else that finds it
    let on = 0;
    const r = [0, 0, 0],
      vr = [0, 0, 0],
      fp = [0, 0, 0],
      at = (P) => {
        rot(q, P, r);
        vr[0] = v[0];
        vr[1] = v[1];
        vr[2] = v[2];
        // speed of that spot: the plane's own, plus its share of the turning
        cross(w, P, fp);
        rot(q, fp, fp);
        vr[0] += fp[0];
        vr[1] += fp[1];
        vr[2] += fp[2];
      },
      push = (P, x, y, z) => {
        f[0] += x;
        f[1] += y;
        f[2] += z;
        const b = [x * L[0] + y * L[1] + z * L[2], x * U[0] + y * U[1] + z * U[2], x * F[0] + y * F[1] + z * F[2]];
        m[0] += P[1] * b[2] - P[2] * b[1];
        m[1] += P[2] * b[0] - P[0] * b[2];
        m[2] += P[0] * b[1] - P[1] * b[0];
      };
    const sea = E.sea ? E.sea(p[0], p[2]) : -99;
    K.wheels.forEach((W, i) => {
      if (this.gear < 0.9 || this.lost['gear' + i]) return (this.comp[i] = 0);
      at(W.p);
      const y = p[1] + r[1],
        x = p[0] + r[0],
        z = p[2] + r[2],
        g = E.ground(x, z, y + 0.6),
        d = g - y;
      this.comp[i] = cl(d, 0, 0.3);
      if (d <= 0) return;
      on++;
      const vn = vr[1];
      if (d > 0.36 && vn < -4.6 && !this.lost['gear' + i]) {
        this.lost['gear' + i] = 1;
        this.ev.push({ t: 'break', part: 'gear' + i, v: -vn, p: [x, y, z] });
        return;
      }
      const N = max(0, W.k * d + W.k * 2.5 * max(0, d - 0.22) - W.c * vn);
      // which way this wheel rolls
      const s = W.st ? this.steer * -1 : 0,
        hx = F[0] * cos(s) + L[0] * sin(s),
        hz = F[2] * cos(s) + L[2] * sin(s),
        hl = hypot(hx, hz) || 1,
        dx = hx / hl,
        dz = hz / hl,
        vl = vr[0] * dx + vr[2] * dz,
        vs = vr[0] * dz - vr[2] * dx,
        mc = (K.m * 0.3) / h,
        gr = E.grip ? E.grip(x, z) : 1,
        lat = -sign(vs) * min(N * 0.8 * gr * (abs(vs) / (abs(vs) + 0.4)), abs(vs) * mc * 0.35),
        rol = 0.018 + (1 - gr) * 0.05,
        lon = -sign(vl) * min(N * (rol + (W.br ? this.brake * 0.55 * gr : 0)), abs(vl) * mc * 0.35);
      push(W.p, dx * lon + dz * lat, N, dz * lon - dx * lat);
      if (!this.gnd && vn < -0.4) this.ev.push({ t: 'touch', v: -vn, i, p: [x, y, z], slip: abs(vl) });
    });
    let scr = 0;
    for (const [part, a0, a1, a2] of K.hull) {
      if (this.lost[part] && part !== 'tail') continue;
      const P = [a0, a1, a2];
      rot(q, P, r);
      const x = p[0] + r[0],
        y = p[1] + r[1],
        z = p[2] + r[2];
      if (y < sea) {
        // water: it holds you up and it stops you
        at(P);
        const d = min(1.2, sea - y),
          k = K.m / K.hull.length,
          s = hypot(...vr);
        push(P, -vr[0] * k * min(8, 0.5 + s * 0.16), k * (22 * d - vr[1] * 4), -vr[2] * k * min(8, 0.5 + s * 0.16));
        if (!this.wet) {
          this.wet = 1;
          this.ev.push({ t: 'water', v: s, p: [x, sea, z] });
        }
        continue;
      }
      const near = this.alt < 60 ? E.ground(x, z, y + 0.6) : -999,
        d = near - y;
      if (d > 0) {
        at(P);
        on++;
        const vn = vr[1],
          hs = hypot(vr[0], vr[2]) || 1e-3,
          N = max(0, K.m * (60 * min(d, 0.8) - 9 * vn)),
          fr = min(N * 0.42, (hs * K.m * 0.2) / h);
        push(P, (-vr[0] / hs) * fr, N, (-vr[2] / hs) * fr);
        scr = max(scr, hs);
        if (vn < -3 || (part[0] === 'w' && hs > 14))
          this.smash(part, max(-vn * (part === 'tail' ? 1.1 : 1.7), part[0] === 'w' ? hs * 0.5 : 0), [x, y, z]);
      }
      // walls, roofs and trees
      const o = this.alt < 140 && E.solid ? E.solid(x, y, z, 0.12) : null;
      if (o) {
        at(P);
        const vn = dot(vr, o.n);
        for (let i = 0; i < 3; i++) p[i] += o.n[i] * min(o.d, 0.6) * 0.8;
        if (vn < 0) {
          const nb = [dot(o.n, L), dot(o.n, U), dot(o.n, F)],
            c = cross(P, nb, [0, 0, 0]),
            ic = [c[0] / K.I[0], c[1] / K.I[1], c[2] / K.I[2]],
            k = 1 / K.m + dot(cross(ic, P, [0, 0, 0]), nb),
            soft = o.soft ? 0.35 : 1,
            j = ((-1.12 * vn) / k) * soft,
            t = [vr[0] - vn * o.n[0], vr[1] - vn * o.n[1], vr[2] - vn * o.n[2]],
            tl2 = hypot(...t) || 1,
            jt = min(j * 0.45, (tl2 / k) * 0.5),
            J = [0, 1, 2].map((i) => o.n[i] * j - (t[i] / tl2) * jt),
            Jb = [dot(J, L), dot(J, U), dot(J, F)],
            M = cross(P, Jb, [0, 0, 0]);
          for (let i = 0; i < 3; i++) {
            v[i] += J[i] / K.m;
            w[i] += M[i] / K.I[i];
          }
          this.ev.push({ t: 'hit', v: -vn, p: [x, y, z], n: o.n, soft: o.soft, part });
          this.smash(part, -vn * (o.soft ? 0.6 : 1.5), [x, y, z]);
          if (-vn > (o.soft ? 12 : 5)) this.dead = 1;
        }
      }
    }
    this.scr = scr;
    this.gt = on ? min(1, this.gt + h) : 0;
    if (on && this.K.wheels.some((_, i) => this.comp[i] > 0)) this.gnd = 1;
    else if (!on) this.gnd = 0;
    this.airT = this.gnd ? 0 : this.airT + h;
    // ---- and what all of it does
    for (let i = 0; i < 3; i++) v[i] += (f[i] / K.m) * h;
    const [Ix, Iy, Iz] = K.I;
    m[0] += (Iy - Iz) * w[1] * w[2];
    m[1] += (Iz - Ix) * w[2] * w[0];
    m[2] += (Ix - Iy) * w[0] * w[1];
    w[0] = cl(w[0] + (m[0] / Ix) * h, -6, 6);
    w[1] = cl(w[1] + (m[1] / Iy) * h, -6, 6);
    w[2] = cl(w[2] + (m[2] / Iz) * h, -9, 9);
    for (let i = 0; i < 3; i++) p[i] += v[i] * h;
    const [x, y, z, s] = q,
      [a0, a1, a2] = w,
      k = h / 2;
    q[0] += (s * a0 + y * a2 - z * a1) * k;
    q[1] += (s * a1 + z * a0 - x * a2) * k;
    q[2] += (s * a2 + x * a1 - y * a0) * k;
    q[3] -= (x * a0 + y * a1 + z * a2) * k;
    const l = 1 / hypot(...q);
    for (let i = 0; i < 4; i++) q[i] *= l;
    // stopped with the throttle shut: put the parking brake on
    if (on && this.thr < 0.03 && hypot(...v) < 0.7 && hypot(...w) < 0.1 && this.gt > 0.6) {
      this.sleep = 1;
      this.v = [0, 0, 0];
      this.w = [0, 0, 0];
    }
  }
  smash(part, e, p) {
    if (this.lost[part] || e < 8) return;
    const lim = { nose: 12, prop: 8, wingL: 9, wingR: 9, tail: 14, belly: 16, cab: 16 }[part];
    if (e < lim) return;
    if (part === 'nose' || part === 'prop' || part === 'cab') this.dead = 1;
    if (part !== 'belly' && part !== 'cab') this.lost[part] = 1;
    if (/wing|tail/.test(part)) this.dead = 1;
    this.ev.push({ t: 'break', part, v: e, p });
  }
  // ---- engines
  engine(h, V, rho) {
    const K = this.K,
      s = rho / 1.225,
      thr = this.dead ? 0 : this.thr;
    this.run += ((this.dead ? 0 : 1) - this.run) * min(1, h * (this.dead ? 1.2 : 0.9));
    if (K.prop) {
      const P = K.prop,
        n = max(1, this.rpm / 60),
        J = V / (n * P.D),
        Q1 = (P.P / (2 * PI * (P.n1 / 60))) * s, // the most it can twist with
        N = this.rpm / P.n1,
        // twist holds up across the range; friction and pumping take their share as it speeds up
        Qe = this.dead
          ? -30
          : Q1 * (thr ** 0.8 * (1.02 - 0.12 * N) + 0.2 * (1 - thr) * max(0, 1 - this.rpm / 1400)) - 22 * (1 - thr) * N,
        Qp = (P.CP(J) / (2 * PI)) * rho * n * n * P.D ** 5;
      this.Qp = Qp;
      this.rpm = max(0, this.rpm + ((Qe - Qp) / (P.I * 2 * PI)) * 60 * h);
      if (!this.dead && this.rpm < P.n0) this.rpm += (P.n0 - this.rpm) * min(1, h * 2.2);
      const T = P.CT(J) * (this.easy ? 1.42 : 1.2) * rho * n * n * P.D ** 4,
        A = (PI * P.D * P.D) / 4;
      this.T = this.lost.prop ? 0 : T;
      this.vi = max(0, sqrt((V * V) / 4 + max(0, this.T) / (2 * rho * A)) - V / 2);
    } else {
      const J = K.jet,
        t = this.dead ? 0 : J.n0 + (1 - J.n0) * thr ** 0.75;
      // turbines are slow off idle and quick at the top
      this.n1 += cl(t - this.n1, -0.16 * h * 2, (0.05 + 0.35 * max(0, this.n1 - 0.25)) * h * 2);
      const e = cl((this.n1 - J.n0) / (1 - J.n0), 0, 1),
        M = V / 330;
      this.T = J.T * (0.03 + 0.97 * e ** 1.6) * s ** 0.75 * (1 - 0.42 * M + 0.22 * M * M) * this.run;
      if (this.rev > 0) this.T *= -0.42 * this.rev;
      this.vi = 0;
      this.Qp = 0;
    }
  }
  // ---- hands and feet
  pilot(h, I, V, rho) {
    const K = this.K,
      qk = (K.vr * K.vr * 1.225) / max(rho * V * V, K.vs * K.vs * 0.35);
    let de, da, dr;
    this.drop ??= 1;
    if (this.stalled < 0.05) this.drop = Math.random() < 0.5 ? -1 : 1;
    const th = this.pitch,
      ph = this.bank,
      pr = this.w[2],
      qr = -this.w[0],
      rr = -this.w[1];
    if (this.easy && !this.gnd && !this.dead) {
      // the stick asks for an angle of climb and an angle of bank, and the aeroplane is flown to them through its own
      // controls. Let go and it holds level. It won't be pulled into a stall
      const k = V / (K.vs * (1 - 0.0045 * this.flap)),
        up = cl((k - 1.18) / 0.38, 0, 1),
        gm = asin(cl(this.v[1] / max(V, 5), -1, 1)),
        // no more climb than the engine has in it
        gt = I.pitch > 0 ? I.pitch * (K.jet ? 0.3 : 0.2) * up : I.pitch * 0.32 - (1 - cl((k - 0.98) / 0.16, 0, 1)) * 0.1;
      this.gc = (this.gc ?? gm) + cl(gt - (this.gc ?? gm), -0.5 * h, 0.35 * h);
      const lf = 1 / max(0.55, cos(cl(ph, -1.1, 1.1))),
        qc = cl((this.gc - gm) * 1.5, -0.22, 0.22) + (G / max(V, 15)) * (lf - 1 / lf) * 0.9,
        am = K.as - 0.055;
      let e = qc - qr;
      if (this.al > am) e = min(e, (am - this.al) * 4 - qr * 0.6);
      this.ti = cl(this.ti + e * h * 1.7 * min(1.6, qk), -K.el[1], K.el[0]);
      de = -(this.ti + e * 0.75 * qk);
      const bt = I.roll * (K.jet ? 0.9 : 0.85) * cl(k - 0.5, 0.3, 1);
      da = cl((bt - ph) * 0.62 - pr * 0.3, -K.ai, K.ai) * min(1.5, max(0.25, qk * 1.5));
      dr = cl(-this.be * -0.9 * -1 - I.yaw * 0.25 + (rr - (G * tan(cl(ph, -1, 1))) / max(V, 20)) * 0.35, -K.ru, K.ru);
    } else {
      // your hands on the real controls. The trim follows slowly, so a held stick gets lighter
      this.gc = null;
      if (!this.gnd) this.trim = cl(this.trim + I.pitch * h * 0.022, -0.16, 0.2);
      else if (this.airT === 0 && V < 5) this.trim = K.jet ? 0.03 : 0.02;
      this.ti = this.trim;
      const s = I.pitch;
      de = -(this.trim + (s > 0 ? s * K.el[0] : s * K.el[1]) * (0.4 + 0.6 * s * s) * cl(qk * 1.6, 0.25, 1));
      // with help on, the tail is kept off the runway
      if (this.gnd && this.easy) de += cl(th - 0.13, 0, 0.3) * 3 + max(0, qr - 0.12) * 0.6;
      da = I.roll * K.ai * cl(qk * 2.2, 0.3, 1);
      dr = -I.yaw * K.ru * cl(qk * 1.6, 0.3, 1);
      if (this.gnd) dr = cl(dr - (I.steer || 0) * K.ru * 0.8 + (this.easy ? rr * 0.3 : 0), -K.ru, K.ru);
      else if (this.easy) dr -= this.be * 0.3;
    }
    const mv = (a, b, r) => a + cl(b - a, -r * h, r * h);
    this.de = mv(this.de, cl(de, -K.el[0], K.el[1]), 2.2);
    this.da = mv(this.da, cl(da, -K.ai, K.ai), 2.6);
    this.dr = mv(this.dr, cl(dr, -K.ru, K.ru), 2);
    // the nosewheel turns less the faster you roll
    this.steer = mv(this.steer || 0, cl((I.steer || 0) + I.yaw, -1, 1) * cl(0.5 * exp(-V / (K.jet ? 17 : 11)), 0.02, 0.5), 1.2);
    this.flap += cl(K.flaps[this.flapSet] - this.flap, -5 * h, 5 * h);
    if (K.retract) this.gear = cl(this.gear + (this.gearSet > this.gear ? 1 : -1) * h * 0.2, 0, 1);
    this.brake = mv(this.brake, I.brake || 0, 3);
    const sp = K.retract ? I.brake || 0 : 0;
    this.spoil = mv(this.spoil, sp, 1.6);
    this.rev = K.jet && this.gnd && I.brake && V > 25 && this.thr < 0.1 ? min(1, (this.rev || 0) + h) : 0;
  }
}

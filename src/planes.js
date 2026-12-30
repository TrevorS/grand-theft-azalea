// Aeroplanes you can fly: a Cessna 172 and a Citation, repainted. How they move is in flight.js, their shapes in planes/,
// their sound in planesnd.js. This file puts them on the airfield, works their parts, sits you in them and breaks them.
import * as THREE from 'three';
import { Shape } from './shape.js';
import { U } from './world.js';
import { RTU } from './rt.js';
import { feel } from './feel.js';
import { LITE } from './lean.js';
import { Flight } from './flight.js';
import { hangar, build } from './hangar.js';
import { puffs, trail, propDisc, fan, shimmer } from './plumes.js';
import { planeSound } from './planesnd.js';
const { sin, cos, PI, hypot, atan2, max, min, abs, round, exp, asin } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// forward is +z, up is +y, the left wing is +x
function wing(S, x0, x1, z0, c0, z1, c1, y0, y1, t0, t1) {
  for (const s of [-1, 1]) {
    const a = [
      [s * x0, y0 - t0, z0],
      [s * x1, y1 - t1, z1],
      [s * x1, y1 - t1, z1 - c1],
      [s * x0, y0 - t0, z0 - c0],
      [s * x0, y0 + t0, z0 - c0 * 0.3],
      [s * x1, y1 + t1, z1 - c1 * 0.3],
      [s * x1, y1 + t1 * 0.2, z1 - c1],
      [s * x0, y0 + t0 * 0.2, z0 - c0],
    ];
    S.hull(s > 0 ? a : [a[1], a[0], a[3], a[2], a[5], a[4], a[7], a[6]]);
  }
}
function fin(S, z0, c0, z1, c1, y0, y1, t = 0.07) {
  S.hull([
    [-t, y0, z0],
    [t, y0, z0],
    [t, y0, z0 - c0],
    [-t, y0, z0 - c0],
    [-t * 0.6, y1, z1],
    [t * 0.6, y1, z1],
    [t * 0.6, y1, z1 - c1],
    [-t * 0.6, y1, z1 - c1],
  ]);
}
const wheel = (S, x, y, z, r, w = 0.16) => {
  S.col('#17181a');
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 2 * PI,
      b = ((i + 1) / 14) * 2 * PI,
      p = (t, s) => [x + s * w, y + sin(t) * r, z + cos(t) * r];
    S.quad(p(a, -1), p(b, -1), p(b, 1), p(a, 1));
    S.tri([x + w, y, z], p(a, 1), p(b, 1));
    S.tri([x - w, y, z], p(b, -1), p(a, -1));
  }
};
const DEG = PI / 180,
  tab = (x, T) => {
    if (x <= T[0][0]) return T[0][1];
    for (let i = 1; i < T.length; i++)
      if (x < T[i][0]) return T[i - 1][1] + ((T[i][1] - T[i - 1][1]) * (x - T[i - 1][0])) / (T[i][0] - T[i - 1][0]);
    return T[T.length - 1][1];
  };
export const KINDS = {
  prop: {
    n: 'Moss Hawk',
    s: 'Four seats, one propeller. Lifts off at 58 knots.',
    f: 'prop',
    y: 1.33,
    cam: [11.5, 2.3],
    eye: [0.225, 0.37, -0.36],
    wing: [3.4, 1.15, -3.6],
    roof: [0.5, 0.05, -1.45, 0.02],
    look: -0.1,
  },
  jet: {
    n: 'Azalea 6',
    s: 'A small private jet. Lifts off at 110 knots and tops 380.',
    f: 'jet',
    y: 1.36,
    cam: [19.5, 3.4],
    eye: [0.333, 0.79, 3.72],
    wing: [3.6, 1.7, -6],
    roof: [0.95, 0.06, 1.2, 4.35],
    look: -0.15,
  },
};
// an airliner, only for show
function liner(trim) {
  const S = new Shape(),
    w = '#f1eee7';
  S.tube(
    [
      [19.5, 0.1, 0.1, 3.4, w],
      [18.3, 1, 0.95, 3.6, w],
      [16, 1.75, 1.8, 3.9, w],
      [13.5, 1.95, 2, 4.05, w],
      [-10, 1.95, 2, 4.05, w],
      [-15, 1.2, 1.35, 4.5, trim],
      [-19, 0.25, 0.35, 5.2, trim],
    ],
    28,
  );
  S.col('#141c24').hull([
    [-1, 4.5, 17.4],
    [1, 4.5, 17.4],
    [1.5, 4.6, 16.2],
    [-1.5, 4.6, 16.2],
    [-0.8, 5, 16.8],
    [0.8, 5, 16.8],
    [1.2, 5.35, 16.1],
    [-1.2, 5.35, 16.1],
  ]);
  for (const s of [-1, 1])
    for (let i = 0; i < 30; i++) S.box(s > 0 ? 1.93 : -1.98, s > 0 ? 1.98 : -1.93, 4.4, 4.8, 12.6 - i * 0.78, 12.95 - i * 0.78);
  S.col('#dcdad3');
  wing(S, 1, 17, 4, 7.4, -5.6, 1.7, 2.7, 4.2, 0.3, 0.08);
  S.col(trim);
  fin(S, -12, 5.6, -17, 2.2, 5.6, 11.4, 0.22);
  S.col(w);
  wing(S, 0.4, 6.2, -14.4, 3.4, -17.4, 1.3, 5, 5.7, 0.14, 0.06);
  for (const s of [-1, 1]) {
    S.m.makeTranslation(s * 5.8, 0, 0);
    S.tube(
      [
        [5.2, 0.95, 0.95, 1.9, '#aab0b6'],
        [4.8, 1.08, 1.08, 1.9, w],
        [2, 1, 1, 1.95, w],
        [0.6, 0.6, 0.6, 2, '#5a5e64'],
      ],
      18,
    );
    S.col('#1c2025').tube(
      [
        [5.18, 0.85, 0.85, 1.9],
        [5.17, 0.1, 0.1, 1.9],
      ],
      16,
    );
    S.m.identity();
    for (const q of [2.3, 2.9]) wheel(S, s * q, 0.55, -1.6, 0.55, 0.2);
    S.col('#8d8f92').rod([s * 2.6, 2.8, -1.6], [s * 2.6, 0.6, -1.6], 0.14);
  }
  S.col('#8d8f92').rod([0, 2.6, 13.4], [0, 0.4, 13.4], 0.1);
  wheel(S, 0.2, 0.4, 13.4, 0.4, 0.13);
  wheel(S, -0.2, 0.4, 13.4, 0.4, 0.13);
  return S.mesh({ r: 0.35 });
}

export function planes({ scene, cam, CO, gy, solids, P, C, st, snd, toast, input, $, ui, still }) {
  const L = [],
    A = { on: null, view: 0, land: null, t: 0, easy: 1, over: 0, wx: null, rain: 0, fov: 60, near: 1.2 },
    q = new THREE.Quaternion(),
    q1 = new THREE.Quaternion(),
    e = new THREE.Euler(),
    a = V3(),
    b = V3(),
    c = V3(),
    t0 = V3(),
    camP = V3(),
    look = [0, 0],
    head = V3(),
    hv = V3(),
    wind = [0, 0, 0],
    PF = puffs(LITE ? 200 : 320),
    ZZ = V3(0, 0, 1);
  try {
    A.easy = +(localStorage.getItem('gta-fly') ?? 1);
    A.view = +(localStorage.getItem('gta-seat') ?? 0) % 3;
  } catch {}
  let shake = 0,
    lookT = 9,
    AS = null,
    asking = 0,
    ls = V3(),
    acc = V3(),
    scrT = 0,
    boomT = 0;
  scene.add(PF.mesh);
  const debris = [];
  function make(k, u, v, yaw, trim) {
    const K = KINDS[k],
      f = new Flight(k),
      g = new THREE.Group(),
      o = { k, K, f, g, trim, home: [u, v, yaw], p: V3(u, 0, -v), v: V3(), thr: 0, gnd: 1, spin: 0, M: null };
    scene.add(g);
    L.push(o);
    home(o);
    hangar(K.f)
      .then((D) => dress(o, D))
      .catch(() => {});
    return o;
  }
  // its parts, plus what the file doesn't have: a blurred propeller, fans, hot air, vapour
  function dress(o, D) {
    const M = (o.M = build(D, { trim: o.trim, roof: o.K.roof, eye: o.K.eye })),
      N = M.N;
    o.g.add(M.G);
    if (o.k === 'prop') {
      M.disc = propDisc(0.95);
      M.disc.mesh.position.copy(N.prop.position);
      M.G.add(M.disc.mesh);
    } else {
      M.fans = [1, -1].map((s) => {
        const d = fan(0.272);
        d.mesh.position.set(s * 1.335, 0.625, -1.46);
        M.G.add(d.mesh);
        const h = shimmer(9, 0.2, 0.75);
        h.mesh.position.set(s * 1.335, 0.51, -3.75);
        h.mesh.visible = false;
        M.G.add(h.mesh);
        return [d, h];
      });
    }
    // position lights, a beacon and strobes
    const S =
      o.k === 'prop'
        ? [
            [5.64, 0.53, -0.07],
            [-5.64, 0.53, -0.07],
            [0, 1.06, -5.42],
            [0, 0.97, -6],
          ]
        : [
            [7.86, 0.13, 0.15],
            [-7.86, 0.13, 0.15],
            [0, 3.45, -7.1],
            [0, 0.55, -6.75],
          ];
    M.lamps = [
      ['#ff2a1a', 0],
      ['#1dff4a', 1],
      ['#ff2a1a', 2],
      ['#ffffff', 3],
      ['#ffffff', 0],
      ['#ffffff', 1],
    ].map(([col, i], n) => {
      const m = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glow(),
          color: col,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          fog: false,
        }),
      );
      m.position.set(...S[i]);
      m.scale.setScalar(n > 3 ? 1.5 : 0.7);
      M.G.add(m);
      return m;
    });
    if (M.scr.gps) screens(o, M);
    pose(o, 0);
  }
  let GL = null;
  const glow = () => {
    if (GL) return GL;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const x = cv.getContext('2d'),
      r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff');
    r.addColorStop(0.18, 'rgba(255,255,255,.75)');
    r.addColorStop(0.45, 'rgba(255,255,255,.14)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = r;
    x.fillRect(0, 0, 64, 64);
    return (GL = new THREE.CanvasTexture(cv));
  };
  const home = (o) => {
    const [u, v, yaw] = o.home,
      f = o.f;
    f.reset([u, gy(u, -v) + o.K.y + 0.03, -v], yaw);
    // let it down on its springs
    f.sleep = 0;
    f.step(0.02, { roll: 0, pitch: 0, yaw: 0, brake: 1 }, E);
    for (let i = 0; i < 90; i++) f.step(1 / 60, { roll: 0, pitch: 0, yaw: 0, brake: 1 }, E);
    f.v = [0, 0, 0];
    f.w = [0, 0, 0];
    f.sleep = 1;
    f.kias = f.V = f.gt = f.airT = 0;
    f.ev.length = 0;
    o.auto = 1;
    if (o.M)
      for (const k of [
        'wingL',
        'wingR',
        'ailL',
        'ailR',
        'flapL',
        'flapR',
        'prop',
        'spin',
        'rud',
        'elev',
        'elevL',
        'elevR',
        'spTL',
        'spTR',
        'spBL',
        'spBR',
      ])
        o.M.N[k] && (o.M.N[k].visible = true);
    sync(o);
  };
  const sync = (o) => {
    const f = o.f;
    o.p.fromArray(f.p);
    o.v.fromArray(f.v);
    o.gnd = f.gnd;
    o.thr = f.thr;
    o.q = o.g.quaternion.fromArray(f.q);
    o.g.position.copy(o.p);
  };
  // ---- what it can run into
  const E = {
    ground(x, z, y) {
      if (E.sea(x, z) > -50) return -17;
      let g = gy(x, z, y);
      if (y > g + 1.5) {
        // the top of a building will hold you, if you come at it from above
        const r = solids.roof(x, z, 0);
        if (r > g && r < 90 && y > r - 0.9) g = r;
      }
      return g;
    },
    sea(x, z) {
      return CO.out(x, z) ? (CO.land(x, z, 2) > 0.55 && gy(x, z) < -11.4 ? -12.25 : -99) : gy(x, z) < -11.8 ? -12.25 : -99;
    },
    solid(x, y, z, r) {
      for (const w of solids.near(x, z)) {
        if (!w.o && !w.b) {
          if (hypot(w.x - x, w.z - z) < w.r + 0.35 && y < gy(x, z) + 9) {
            const l = hypot(x - w.x, z - w.z) || 1;
            return { n: [(x - w.x) / l, 0, (z - w.z) / l], d: 0.3, soft: w.r < 0.3 };
          }
          continue;
        }
        const top = w.h ?? 8;
        if (y > top - 0.05) continue;
        let h = null;
        if (w.o) h = solids.turned(w, x, z, r);
        else if (x > w.b[0] - r && x < w.b[2] + r && z > w.b[1] - r && z < w.b[3] + r) {
          const k = [x - w.b[0] + r, w.b[2] + r - x, z - w.b[1] + r, w.b[3] + r - z],
            m = min(...k),
            i = k.indexOf(m);
          h = { nx: i === 0 ? -1 : i === 1 ? 1 : 0, nz: i === 2 ? -1 : i === 3 ? 1 : 0, p: m };
        }
        if (!h) continue;
        // near the top edge it's the roof you hit, not the wall
        if (top - y < min(0.9, h.p)) return { n: [0, 1, 0], d: top - y };
        return { n: [h.nx, 0, h.nz], d: h.p };
      }
      return null;
    },
    // a sea breeze, more of it higher up, with bumps over warm ground, under clouds and in rain
    wind(p, alt) {
      const T = A.t,
        k = A.gust;
      wind[0] =
        -A.blow * (0.55 + min(1, alt / 300) * 0.45) +
        k * (sin(T * 1.7 + p[0] * 0.011) + 0.6 * sin(T * 4.1 + p[2] * 0.02) + 0.4 * sin(T * 9.3));
      wind[1] =
        k * 0.8 * (sin(T * 2.3 + p[2] * 0.013) + 0.6 * sin(T * 5.7 + p[0] * 0.017) + 0.35 * sin(T * 11.9)) * min(1, alt / 25);
      wind[2] = A.blow * 0.45 + k * (cos(T * 1.9 + p[0] * 0.012) + 0.5 * cos(T * 6.3));
      return wind;
    },
  };
  A.storm = 0;
  A.gust = 0.25;
  A.blow = 2;
  const R = CO.runways,
    r0 = R[0];
  // waiting at the end of the long runway, and a line of others by the hangars
  const spot = (r, s, o) => [r.p[0] + r.d[0] * s + r.d[1] * o, r.p[1] + r.d[1] * s - r.d[0] * o, atan2(r.d[0], -r.d[1])];
  make('prop', ...spot(r0, 40, 0));
  make('jet', ...spot(r0, 62, 46));
  make('prop', ...spot(r0, 60, -52), '#1d7f9c');
  make('prop', ...spot(r0, 82, -52), '#d08a12');
  {
    const G = CO.J.air.gate,
      T = ['#24507e', '#a33327', '#2d6b4a', '#c98a1c', '#4a3b78'];
    let i = 0;
    for (const [u, v] of G) {
      if (L.some((o) => o.lin && hypot(o.p.x - u, o.p.z + v) < 40)) continue;
      const m = liner(T[i++ % 5]);
      // nose toward the terminal: the side with a building close by
      let best = 0,
        bd = 1e9;
      for (let k = 0; k < 16; k++) {
        const t = (k / 16) * 2 * PI;
        for (let d = 6; d < 90; d += 6)
          if (
            CO.near(u + sin(t) * d, -v + cos(t) * d).some(
              (o) => o.o && hypot(o.o[0] - u - sin(t) * d, o.o[1] + v - cos(t) * d) < max(o.o[4], 3),
            )
          ) {
            if (d < bd) {
              bd = d;
              best = t;
            }
            break;
          }
      }
      const x = u - sin(best) * 24,
        z = -v - cos(best) * 24;
      m.position.set(x, gy(x, z), z);
      m.rotation.y = best;
      scene.add(m);
      L.push({ lin: 1, p: m.position, g: m });
      for (let d = -14; d <= 16; d += 5) CO.extra.push({ x: x + sin(best) * d, z: z + cos(best) * d, r: 2.4 });
    }
  }
  const fwd = (o, t = a) => t.set(0, 0, 1).applyQuaternion(o.q),
    upv = (o, t = b) => t.set(0, 1, 0).applyQuaternion(o.q),
    left = (o, t = c) => t.set(1, 0, 0).applyQuaternion(o.q),
    world = (o, x, y, z, t = t0) => t.set(x, y, z).applyQuaternion(o.q).add(o.p);
  const nearest = (r = 9) => {
    let g = null,
      d = r;
    for (const o of L) {
      if (o.lin) continue;
      const h = hypot(o.p.x - P.x, o.p.z - P.z);
      if (h < d && abs(o.p.y - P.y) < 5) {
        d = h;
        g = o;
      }
    }
    return g;
  };
  function board(o = nearest()) {
    if (!o) return false;
    if (o.f.dead) home(o);
    A.on = o;
    A.land = null;
    A.over = 0;
    A.t = 0;
    look[0] = look[1] = 0;
    head.set(0, 0, 0);
    st.mode = 'plane';
    fwd(o);
    camP.set(o.p.x - a.x * 16, o.p.y + 4, o.p.z - a.z * 16);
    toast(o.K.n);
    seat();
    ui();
    // the recordings come the first time you climb in
    if (!AS && !asking && snd.raw?.()) {
      asking = 1;
      const r = snd.raw();
      planeSound(r.A, r.out)
        .then((s) => {
          AS = s;
          if (A.on) AS.once(A.on.k === 'prop' ? 'start' : 'flap', 0.5);
        })
        .catch(() => (asking = 0));
    } else if (o.k === 'prop' && !o.f.run) AS?.once('start', 0.7);
    if (o.k === 'prop' && o.f.rpm < 200) for (let i = 0; i < 9; i++) smoke(o, 0.55, i * 0.05);
    return true;
  }
  function leave(force) {
    const o = A.on;
    if (!o) return;
    if (!force && (!o.gnd || o.f.speed > 6)) {
      toast(o.gnd ? 'Stop first' : 'Land first');
      return;
    }
    A.view1 = 0;
    seat(1);
    o.f.thr = 0;
    o.f.v = [0, 0, 0];
    o.f.sleep = 1;
    left(o);
    P.x = o.p.x + c.x * 3.4;
    P.z = o.p.z + c.z * 3.4;
    P.y = gy(P.x, P.z);
    A.on = null;
    A.over = 0;
    $('plE').hidden = true;
    st.mode = 'street';
    AS?.off();
    ui();
  }
  // from the seat the whole aeroplane is drawn a little larger around your eye. It looks the same from there, and lets the
  // camera keep its precision for the ground ten miles off
  const BIG = 2.4;
  function seat(out) {
    for (const o of L) {
      if (!o.M) continue;
      const inn = !out && A.on === o && A.view === 1,
        g = o.M.G,
        k = inn ? BIG : 1,
        [x, y, z] = o.K.eye;
      if (o.inn !== inn) {
        o.inn = inn;
        g.scale.setScalar(k);
        g.position.set(x * (1 - k), y * (1 - k), z * (1 - k));
        g.traverse((m) => {
          if (m.isMesh) {
            m.userData.cs ??= m.castShadow;
            m.castShadow = m.userData.cs && !inn;
          }
        });
        o.M.glass.uniforms.uEyeIn.value = inn ? 1 : 0;
        o.M.c.hl.value.w = inn ? 1 : 0;
      }
    }
    try {
      localStorage.setItem('gta-seat', A.view);
    } catch {}
  }
  const turn = (n, ang) => n && n.quaternion.setFromAxisAngle(n.userData.ax || ZZ, ang);
  const sm = (x, y, v) => {
    const k = clamp((v - x) / (y - x), 0, 1);
    return k * k * (3 - 2 * k);
  };
  // ---- every part where the controls and the air have put it
  function pose(o, dt) {
    const M = o.M;
    if (!M) return;
    const N = M.N,
      f = o.f,
      jet = o.k === 'jet',
      d1 = -f.de,
      gs = f.speed;
    o.roll = (o.roll || 0) + gs * dt * (f.gnd ? 1 : 0.4) * (jet ? 4.4 : 5.6);
    turn(N.ailL, f.da);
    turn(N.ailR, -f.da);
    turn(N.rud, -f.dr);
    for (const k of ['wN', 'wL', 'wR']) turn(N[k], o.roll);
    if (jet) {
      turn(N.elevL, -d1);
      turn(N.elevR, -d1);
      turn(N.flapL, f.flap * DEG);
      turn(N.flapR, f.flap * DEG);
      for (const s of 'LR') {
        turn(N['spT' + s], -55 * DEG * f.spoil);
        turn(N['spB' + s], 45 * DEG * f.spoil);
        turn(N['gear' + s], 92.5 * DEG * (1 - sm(0.1, 1, f.gear)));
        turn(N['door' + s], (s === 'L' ? -1 : 1) * 110 * DEG * sm(0, 0.9, f.gear) * (s === 'L' ? 1 : -1) * -1);
      }
      turn(N.gearN, 105 * DEG * (1 - sm(0.3, 0.75, f.gear)));
      turn(N.doorN, -110 * DEG * sm(0, 0.7, f.gear));
      turn(N.yoke, d1 * 0.35);
      turn(N.yoke1, f.da * 1.7);
      turn(N.yoke2, f.da * 1.7);
      turn(N.throttle, -0.55 * f.thr + 0.1);
      turn(N.gearlever, 30 * DEG * f.gearSet);
      turn(N.flaplever, (50 * DEG * f.flap) / 40);
      turn(N.n_aoa, clamp(f.al / DEG, 0, 15) * 15 * DEG);
      o.spin += dt * (2 + f.n1 * 46);
      M.fans.forEach(([d, h]) => {
        d.set(o.spin, sm(0.35, 0.8, f.n1));
        h.set(o === A.on && !o.inn ? sm(0.22, 0.75, f.n1) * f.run : 0, sm(0.55, 1, f.n1) * f.run * (0.4 + U.uNight.value * 1.2));
      });
    } else {
      turn(N.elev, -d1);
      turn(N.flap, f.flap * DEG);
      turn(N.steer, f.steer || 0);
      N.yokeL.position.z = N.yokeR.position.z = (o.yz ??= N.yokeL.position.z) - d1 * 0.22;
      turn(N.yokeL, f.da * 3.2);
      turn(N.yokeR, f.da * 3.2);
      N.throttle.position.z = (o.tz ??= N.throttle.position.z) + f.thr * 0.055 - 0.02;
      // blades you can count when it's slow, a blur when it isn't
      const w = (f.rpm / 60) * 2 * PI,
        bl = sm(260, 900, f.rpm);
      o.spin += w * dt;
      turn(N.prop, o.spin % (2 * PI));
      turn(N.spin, o.spin % (2 * PI));
      N.prop.visible = bl < 0.55 && !f.lost.prop;
      M.disc.set((A.t * (3.1 + sin(A.t * 0.4) * 2.2)) % (2 * PI), f.lost.prop ? 0 : bl);
      // the engine rocks on its mounts: hard when it catches, a tremble at idle
      const rk = o === A.on ? sm(60, 260, f.rpm) * (1 - sm(500, 1500, f.rpm)) * 0.006 + 0.0007 * sm(200, 700, f.rpm) : 0;
      if (!o.inn) M.G.rotation.z = sin(o.spin * 2) * rk;
      else M.G.rotation.z = 0;
    }
    // sun through the windows, and the glass
    o.g.updateMatrixWorld();
    M.c.inv.value.copy(M.G.matrixWorld).invert();
    M.c.sunB.value.copy(RTU.uSunD.value).applyQuaternion(q1.copy(o.g.quaternion).invert());
    M.c.lit.value = U.uNight.value * 0.16;
    M.glass.uniforms.uRn.value = A.on === o || !A.on ? A.rain : 0;
    M.glass.uniforms.uSp.value = clamp(gs / 50, 0, 2.2);
    M.glass.uniforms.uRun.value = (M.glass.uniforms.uRun.value + dt * clamp(gs / 60, 0, 1.4) * 0.09) % 9.66;
    const nt = max(U.uNight.value, A.dark || 0),
      fl = (A.t * 1.05) % 1,
      bc = (A.t * 0.9 + 0.4) % 1,
      run = o === A.on;
    M.lamps.forEach((m, i) => {
      const v = !run ? 0 : i === 2 ? (bc < 0.12 ? 1 : 0) : i > 3 ? (fl < 0.05 || (fl > 0.12 && fl < 0.16) ? 1 : 0) : nt * 0.9;
      m.material.opacity = v * (0.35 + 0.65 * nt);
      m.visible = v > 0.01 && !(o.inn && i !== 9);
    });
    if (o === A.on && o.inn) needles(o, dt);
  }
  // ---- the gauges
  const hdgOf = (o) => (fwd(o), (atan2(a.x, -a.z) / DEG + 24 + 360) % 360 || 0);
  function needles(o) {
    const N = o.M.N,
      f = o.f,
      kt = f.kias || 0,
      ft = (o.p.y + 12) * 3.281,
      h = hdgOf(o);
    turn(N.n_mag, h * DEG);
    if (o.k !== 'prop') return;
    turn(
      N.n_asi,
      DEG *
        tab(kt, [
          [0, 0],
          [35, 27],
          [40, 41],
          [60, 91],
          [80, 143],
          [100, 197],
          [120, 240],
          [140, 282],
          [160, 324],
          [190, 331],
        ]),
    );
    turn(N.n_alt100, ft * 0.36 * DEG);
    turn(N.n_alt1k, ft * 0.036 * DEG);
    turn(N.n_alt10k, ft * 0.0036 * DEG);
    o.vsi = (o.vsi || 0) + (f.v[1] * 197 - (o.vsi || 0)) * 0.06;
    turn(N.n_vsi, clamp(o.vsi * 0.0885, -176, 176) * DEG);
    turn(
      N.n_rpm,
      DEG *
        tab(f.rpm, [
          [0, 16],
          [300, 18],
          [500, 30],
          [1000, 68],
          [3500, 258],
        ]),
    );
    turn(N.n_tc, clamp(-f.w[1] / DEG / 3, -2, 2) * 20 * DEG + f.w[2] * 0.12);
    o.ball = (o.ball || 0) + (clamp(f.be * 3, -1, 1) * 9.3 * DEG - (o.ball || 0)) * 0.12;
    turn(N.n_ball, -o.ball);
    turn(N.n_hi, -h * DEG);
    const bk = f.bank;
    turn(N.n_roll, -bk);
    turn(N.n_pitch, -bk);
    o.py ??= N.n_pitch.position.clone();
    const dy = clamp(-0.0007 * (f.pitch / DEG), -0.01575, 0.01575);
    N.n_pitch.position.set(o.py.x + sin(bk) * dy, o.py.y + cos(bk) * dy, o.py.z);
    turn(N.n_fuelL, 24 * DEG);
    turn(N.n_fuelR, 21 * DEG);
  }
  const FT = (n, w = 700) => `${w} ${n}px Overpass, sans-serif`;
  function screens(o, M) {
    o.cv = {};
    for (const k in M.scr) {
      const cv = document.createElement('canvas');
      [cv.width, cv.height] = k === 'eng' ? [512, 212] : o.k === 'prop' ? [280, 512] : [432, 512];
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      M.scr[k].map = t;
      M.scr[k].color.set('#ffffff');
      M.scr[k].needsUpdate = true;
      o.cv[k] = [cv, cv.getContext('2d'), t];
    }
  }
  let scT = 0;
  function draw(o, dt) {
    if ((scT -= dt) > 0 || !o.cv) return;
    scT = LITE ? 0.12 : 0.07;
    const f = o.f,
      kt = f.kias || 0,
      ft = (o.p.y + 12) * 3.281,
      h = hdgOf(o),
      dim = 1 - U.uNight.value * 0.45;
    for (const k in o.cv) {
      const [cv, x, t] = o.cv[k],
        W = cv.width,
        H = cv.height;
      o.M.scr[k].color.setScalar(dim);
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.textBaseline = 'alphabetic';
      if (k === 'gps') {
        const m = $('mini')?.firstElementChild,
          prop = o.k === 'prop',
          y0 = prop ? 40 : 8,
          mh = prop ? 268 : H - 16,
          mw = W - 24;
        x.fillStyle = prop ? '#101114' : '#050608';
        x.fillRect(0, 0, W, H);
        if (m) {
          const s = max(mw / m.width, mh / m.height);
          x.save();
          x.beginPath();
          x.rect(12, y0, mw, mh);
          x.clip();
          x.drawImage(m, 12 + mw / 2 - (m.width * s) / 2, y0 + mh * 0.62 - m.height * 0.62 * s, m.width * s, m.height * s);
          x.restore();
        }
        x.strokeStyle = '#3a3d44';
        x.lineWidth = 3;
        x.strokeRect(12, y0, mw, mh);
        x.fillStyle = '#7ff0b0';
        x.font = FT(22);
        x.textAlign = 'left';
        if (!prop) x.fillText(`${round(f.speed * 1.944)} kt`, 22, y0 + 28);
        x.textAlign = 'right';
        if (!prop) x.fillText(`${String(round(h) % 360).padStart(3, '0')}°`, W - 22, y0 + 28);
        if (prop) {
          // a radio, a timer and the glow of old numerals
          for (const [i, [n1, v]] of [
            ['Tower', '119.10'],
            ['Speed', `${round(f.speed * 1.944)} kt`],
            ['Heading', `${String(round(h) % 360).padStart(3, '0')}°`],
          ].entries()) {
            const y = 326 + i * 60;
            x.fillStyle = '#1b1d21';
            x.fillRect(12, y, W - 24, 52);
            x.fillStyle = '#8b8f98';
            x.font = FT(17, 600);
            x.textAlign = 'left';
            x.fillText(n1, 22, y + 33);
            x.fillStyle = '#ff9a3c';
            x.font = FT(31, 800);
            x.textAlign = 'right';
            x.fillText(v, W - 22, y + 38);
          }
          x.fillStyle = '#c9ccd2';
          x.font = FT(18, 700);
          x.textAlign = 'center';
          x.fillText('Marsh Map 3', W / 2, 27);
        }
      } else if (k === 'pfd') pfd(x, W, H, f, kt, ft, h);
      else eng(x, W, H, f);
      t.needsUpdate = true;
    }
  }
  function pfd(x, W, H, f, kt, ft, h) {
    const cx = W / 2,
      cy = H * 0.4;
    x.save();
    x.translate(cx, cy);
    x.rotate(-f.bank);
    const y = (f.pitch / DEG) * 7.2;
    x.fillStyle = '#2b7fd1';
    x.fillRect(-600, y - 900, 1200, 900);
    x.fillStyle = '#7a532c';
    x.fillRect(-600, y, 1200, 900);
    x.fillStyle = '#fff';
    x.fillRect(-600, y - 1.5, 1200, 3);
    x.font = FT(15);
    x.textAlign = 'left';
    for (let d = -30; d <= 30; d += 5)
      if (d) {
        const w = d % 10 ? 22 : 44;
        x.fillRect(-w, y - d * 7.2 - 1, w * 2, 2);
        if (!(d % 10)) x.fillText(abs(d), w + 6, y - d * 7.2 + 5);
      }
    // the turn pointer
    x.beginPath();
    x.moveTo(0, -128);
    x.lineTo(-9, -112);
    x.lineTo(9, -112);
    x.fill();
    x.restore();
    x.strokeStyle = '#fff';
    x.lineWidth = 2;
    for (const d of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
      const r = (d - 90) * DEG;
      x.beginPath();
      x.moveTo(cx + cos(r) * 132, cy + sin(r) * 132);
      x.lineTo(cx + cos(r) * (d % 30 ? 140 : 148), cy + sin(r) * (d % 30 ? 140 : 148));
      x.stroke();
    }
    x.strokeStyle = '#ffd23c';
    x.lineWidth = 6;
    x.beginPath();
    x.moveTo(cx - 78, cy);
    x.lineTo(cx - 30, cy);
    x.lineTo(cx - 30, cy + 12);
    x.moveTo(cx + 78, cy);
    x.lineTo(cx + 30, cy);
    x.lineTo(cx + 30, cy + 12);
    x.stroke();
    // the tapes: speed on the left, height on the right
    const tape = (X, w, v, st0, px, fm, side) => {
      x.fillStyle = '#0009';
      x.fillRect(X, cy - 128, w, 256);
      x.save();
      x.beginPath();
      x.rect(X, cy - 128, w, 256);
      x.clip();
      x.fillStyle = '#fff';
      x.font = FT(18);
      x.textAlign = side ? 'left' : 'right';
      for (let i = Math.floor(v / st0) - 7; i < v / st0 + 8; i++) {
        const q2 = i * st0,
          Y = cy + ((v - q2) / st0) * px;
        if (q2 < 0) continue;
        x.fillRect(side ? X : X + w - 9, Y - 1, 9, 2);
        if (!(i % 2)) x.fillText(fm(q2), side ? X + 14 : X + w - 14, Y + 6);
      }
      x.restore();
      x.fillStyle = '#000';
      x.fillRect(X - 2, cy - 19, w + 4, 38);
      x.strokeStyle = '#fff';
      x.lineWidth = 2;
      x.strokeRect(X - 2, cy - 19, w + 4, 38);
      x.fillStyle = '#7dffb0';
      x.font = FT(25, 800);
      x.textAlign = 'center';
      x.fillText(fm(round(side ? v / 10 : v) * (side ? 10 : 1)), X + w / 2, cy + 9);
    };
    tape(6, 74, kt, 10, 24, (v) => round(v), 0);
    tape(W - 86, 80, ft, 100, 24, (v) => round(v).toLocaleString('en-US'), 1);
    // the compass
    const X = cx,
      Y = H * 0.86,
      r = 88;
    x.fillStyle = '#000c';
    x.fillRect(0, H * 0.66, W, H * 0.34);
    x.save();
    x.translate(X, Y);
    x.strokeStyle = '#fff';
    x.fillStyle = '#fff';
    x.lineWidth = 2;
    x.font = FT(18);
    x.textAlign = 'center';
    for (let d = 0; d < 360; d += 10) {
      const g = (d - h - 90) * DEG;
      x.beginPath();
      x.moveTo(cos(g) * r, sin(g) * r);
      x.lineTo(cos(g) * (r - (d % 30 ? 6 : 11)), sin(g) * (r - (d % 30 ? 6 : 11)));
      x.stroke();
      if (!(d % 30)) x.fillText(d % 90 ? d / 10 : 'NESW'[d / 90], cos(g) * (r - 24), sin(g) * (r - 24) + 6);
    }
    x.fillStyle = '#ffd23c';
    x.beginPath();
    x.moveTo(0, -14);
    x.lineTo(-10, 14);
    x.lineTo(10, 14);
    x.fill();
    x.restore();
    x.fillStyle = '#7dffb0';
    x.font = FT(24, 800);
    x.textAlign = 'center';
    x.fillText(`${String(round(h) % 360).padStart(3, '0')}°`, X, H * 0.66 + 1);
    x.textAlign = 'left';
    x.font = FT(17);
    x.fillStyle = '#9fd0ff';
    x.fillText('Climb', 10, H * 0.9);
    x.fillText('Mach', W - 84, H * 0.9);
    x.fillStyle = '#fff';
    x.font = FT(21, 800);
    x.fillText(`${round((f.v[1] * 197) / 50) * 50}`, 10, H * 0.95);
    x.fillText((f.V / 330).toFixed(2), W - 84, H * 0.95);
  }
  function eng(x, W, H, f) {
    x.fillStyle = '#06080a';
    x.fillRect(0, 0, W, H);
    const bar = (X, v, n, fm, red) => {
      x.fillStyle = '#23282e';
      x.fillRect(X, 38, 20, 124);
      x.fillStyle = v > red ? '#ff4b3a' : '#52e08c';
      x.fillRect(X, 38 + 124 * (1 - min(1, v)), 20, 124 * min(1, v));
      x.fillStyle = '#fff';
      x.font = FT(20, 800);
      x.textAlign = 'center';
      x.fillText(fm, X + 10, 190);
      x.fillStyle = '#9aa3ad';
      x.font = FT(17);
      x.fillText(n, X + 10, 26);
    };
    const n = f.n1,
      n2 = 0.5 + n * 0.5,
      tt = 380 + 330 * n;
    [n, n * 0.997].forEach((v, i) => bar(26 + i * 46, v, i ? 'N1 R' : 'N1 L', (v * 100).toFixed(0), 1.02));
    [n2, n2].forEach((v, i) => bar(138 + i * 46, v, i ? 'N2' : 'N2', (v * 100).toFixed(0), 1.02));
    [tt, tt + 6].forEach((v, i) => bar(250 + i * 46, v / 780, 'ITT', v.toFixed(0), 0.95));
    x.textAlign = 'left';
    const line = (y, n1, v, c1) => {
      x.fillStyle = '#9aa3ad';
      x.font = FT(18);
      x.fillText(n1, 362, y);
      x.fillStyle = c1;
      x.font = FT(20, 800);
      x.fillText(v, 432, y);
    };
    line(48, 'Gear', f.gear > 0.98 ? 'Down' : f.gear < 0.02 ? 'Up' : '···', f.gear > 0.98 ? '#52e08c' : '#ffd23c');
    line(86, 'Flaps', round(f.flap) + '°', '#fff');
    line(124, 'Brake', f.spoil > 0.1 || f.brake > 0.1 ? 'On' : 'Off', f.spoil > 0.1 ? '#ffd23c' : '#fff');
    line(162, 'Fuel', '4,120', '#fff');
  }
  // ---- smoke from the stack: blue-grey when it catches, thin after that, black when it's broken
  function smoke(o, k, late = 0) {
    const f = o.f;
    if (o.k === 'prop') {
      world(o, 0.245, -0.72, 1.42);
      fwd(o);
      PF.add(
        t0,
        { x: o.v.x - a.x * 1.5 + (Math.random() - 0.5), y: o.v.y - 1.2, z: o.v.z - a.z * 1.5 + (Math.random() - 0.5) },
        { s: 0.09 + late, gs: 0.8, a: 0.42 * k, life: 1 + Math.random() * 0.9, c: [0.4, 0.43, 0.5], drag: 1.6, up: 0.6 },
      );
    } else
      for (const s of [1, -1]) {
        world(o, s * 1.335, 0.51, -4.2);
        fwd(o);
        PF.add(
          t0,
          { x: o.v.x - a.x * (8 + 40 * f.n1), y: o.v.y, z: o.v.z - a.z * (8 + 40 * f.n1) },
          { s: 0.25, gs: 1.6, a: 0.07 * k, life: 0.7, c: [0.26, 0.25, 0.25], drag: 1.2, up: 0.5 },
        );
      }
  }
  const tips = [trail(LITE ? 18 : 28, 0.05, 0.16, 0.55), trail(LITE ? 18 : 28, 0.05, 0.16, 0.55)],
    cons = [trail(LITE ? 60 : 120, 0.35, 5, 26), trail(LITE ? 60 : 120, 0.35, 5, 26)];
  for (const t of [...tips, ...cons]) scene.add(t.mesh);
  // ---- things that come off
  function bits(p, v, n, col, sz = 0.35) {
    for (let i = 0; i < n; i++) {
      const s = sz * (0.4 + Math.random()),
        m = new THREE.Mesh(BOX, DM[col]);
      m.scale.set(s, s * 0.12, s * (0.5 + Math.random()));
      m.position.copy(p);
      m.castShadow = true;
      scene.add(m);
      debris.push({
        m,
        v: V3(
          v.x * (0.3 + Math.random() * 0.5) + (Math.random() - 0.5) * 9,
          2 + Math.random() * 7,
          v.z * (0.3 + Math.random() * 0.5) + (Math.random() - 0.5) * 9,
        ),
        w: V3(Math.random() * 9, Math.random() * 9, Math.random() * 9),
        t: 9,
      });
    }
  }
  const BOX = new THREE.BoxGeometry(1, 1, 1),
    dm = (col) =>
      new Shape().col(col).mesh({ r: 0.4 }).material &&
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.2 }),
    DM = [dm('#ece9e2'), dm('#d62476'), dm('#4a4d52')];
  function wingOff(o, s) {
    const N = o.M?.N,
      w = N?.['wing' + s];
    if (!w || !w.visible) return;
    for (const k of ['wing', 'ail', 'spT', 'spB', ...(o.k === 'jet' ? ['flap'] : [])]) if (N[k + s]) N[k + s].visible = false;
    const m = new THREE.Group(),
      cl = w.clone(true);
    m.position.copy(o.p);
    m.quaternion.copy(o.q);
    m.add(cl);
    cl.visible = true;
    // turn it about its own middle rather than the cabin
    const mid = V3(s === 'L' ? (o.k === 'jet' ? 4.6 : 4) : o.k === 'jet' ? -4.6 : -4, o.k === 'jet' ? 0 : 0.5, 0);
    cl.position.sub(mid);
    m.position.add(mid.applyQuaternion(o.q));
    scene.add(m);
    debris.push({
      m,
      v: o.v
        .clone()
        .multiplyScalar(0.55)
        .add(V3(0, 4, 0)),
      w: V3(1.5, 2.2, (s === 'L' ? 1 : -1) * 5),
      t: 30,
      big: 1,
    });
  }
  function events(o) {
    const f = o.f;
    for (const k of f.ev) {
      const p = t0.fromArray(k.p);
      if (k.t === 'touch') {
        if (k.slip > 14 && k.i) {
          AS?.once('screech', clamp(k.slip / 60, 0.2, 0.8), 0.9 + Math.random() * 0.2);
          for (let i = 0; i < 5; i++)
            PF.add(
              p,
              { x: o.v.x * 0.35, y: 0.6, z: o.v.z * 0.35 },
              { s: 0.25, gs: 1.3, a: 0.4, life: 1.1, c: [0.82, 0.82, 0.84] },
            );
        }
        if (!A.land || A.t - A.land.t > 4) {
          const x = o.p.x,
            z = o.p.z,
            r = R.find((r) => {
              const dx = x - r.p[0],
                dv = -z - r.p[1],
                s2 = dx * r.d[0] + dv * r.d[1];
              return s2 > 0 && s2 < r.l && abs(dx * r.d[1] - dv * r.d[0]) < 26;
            });
          if (f.airT > 2 || A.airT > 2) {
            toast(
              k.v < 0.9
                ? 'Perfect landing'
                : k.v < 2
                  ? r
                    ? 'Nice landing'
                    : 'Landed off the runway'
                  : k.v < 3.4
                    ? 'Firm landing'
                    : 'That one bounced',
            );
            feel(0.25 + k.v * 0.12, 110, [30, 40, 20]);
          }
          A.land = { v: round(k.v * 197), t: A.t };
        }
        shake = max(shake, k.v * 0.1);
      } else if (k.t === 'hit') {
        shake = max(shake, min(1.4, k.v * 0.09));
        if (k.v > 2.5 && boomT <= 0) {
          boomT = 0.35;
          AS ? AS.once('crash', clamp(k.v / 25, 0.15, 1)) : snd.crash?.(k.v / 2, 'car');
          feel(min(1, k.v / 14), 420, [160, 40, 120]);
        }
        for (let i = 0; i < min(16, 3 + k.v); i++) {
          PF.add(
            p,
            { x: k.n[0] * 5 + (Math.random() - 0.5) * 9, y: Math.random() * 6, z: k.n[2] * 5 + (Math.random() - 0.5) * 9 },
            { s: 0.5, gs: 2.2, a: 0.5, life: 1.8 + Math.random(), c: k.soft ? [0.3, 0.36, 0.2] : [0.6, 0.54, 0.47], drag: 1.6 },
          );
          if (!k.soft)
            PF.add(
              p,
              { x: (Math.random() - 0.5) * 18, y: Math.random() * 9, z: (Math.random() - 0.5) * 18 },
              { s: 0.05, gs: 0, a: 1, life: 0.6, c: [1, 0.62, 0.25], spark: 1, drag: 0.6 },
            );
        }
        if (k.v > 6) bits(p, o.v, LITE ? 4 : 8, k.soft ? 0 : 2, 0.3);
      } else if (k.t === 'break') {
        if (k.part === 'wingL') wingOff(o, 'L');
        if (k.part === 'wingR') wingOff(o, 'R');
        if (k.part === 'prop' && o.M) o.M.N.prop.visible = false;
        if (/^gear/.test(k.part) && o.M) {
          const w = o.M.N[['wN', 'wL', 'wR'][+k.part[4]]];
          if (w) w.visible = false;
        }
        if (k.part !== 'cab' && k.part !== 'belly')
          bits(p, o.v, LITE ? 4 : 9, k.part[0] === 'n' || k.part === 'tail' ? 1 : 0, 0.5);
        if (boomT <= 0) {
          boomT = 0.4;
          AS?.once('crash', 0.8, 0.85 + Math.random() * 0.3);
        }
      } else if (k.t === 'water') {
        toast(k.v > 32 ? 'That was water' : 'You landed on water');
        snd.crash?.(6, 'car');
        for (let i = 0; i < 26; i++)
          PF.add(
            p,
            {
              x: o.v.x * 0.3 + (Math.random() - 0.5) * 12,
              y: 4 + Math.random() * 9,
              z: o.v.z * 0.3 + (Math.random() - 0.5) * 12,
            },
            { s: 0.4, gs: 1.8, a: 0.6, life: 1.6, c: [0.8, 0.86, 0.9], drag: 0.7, up: -9 },
          );
        f.dead = 1;
      }
    }
    f.ev.length = 0;
  }
  // ---- somebody has to put the flaps and wheels away
  function crew(o, I) {
    const f = o.f;
    if (!A.easy || !o.auto || f.dead) return;
    const v = f.V,
      up = f.alt,
      go = f.thr > 0.8;
    if (o.k === 'prop')
      f.flapSet = f.gnd ? (f.thr > 0.3 ? 0 : f.flapSet) : up < 260 && !go ? (v < 33 ? 3 : v < 38 ? 2 : v < 44 ? 1 : 0) : 0;
    else {
      f.flapSet = f.gnd
        ? v < 20 || f.thr > 0.3
          ? 1
          : 2
        : go
          ? v < 72 && up < 300
            ? 1
            : 0
          : up < 700
            ? v < 78
              ? 2
              : v < 100
                ? 1
                : 0
            : 0;
      if (!f.gnd && f.airT > 4 && go && f.v[1] > 1) f.gearSet = 0;
      if (!f.gnd && !go && up < 520 && v < 112) f.gearSet = 1;
      if (up < 90 && !go && !f.gnd) f.gearSet = 1;
    }
  }
  function step(dt) {
    A.t += dt;
    boomT -= dt;
    for (let i = debris.length; i--;) {
      const d = debris[i];
      d.t -= dt;
      d.v.y -= 9.8 * dt;
      d.v.multiplyScalar(1 - (d.big ? 0.12 : 0.25) * dt);
      d.m.position.addScaledVector(d.v, dt);
      const g = E.ground(d.m.position.x, d.m.position.z, d.m.position.y + 1) + (d.big ? 0.35 : 0.04);
      if (d.m.position.y < g) {
        d.m.position.y = g;
        d.v.y = abs(d.v.y) * 0.28;
        d.v.x *= 0.72;
        d.v.z *= 0.72;
        d.w.multiplyScalar(0.55);
      }
      d.m
        .rotateX(d.w.x * dt)
        .rotateY(d.w.y * dt)
        .rotateZ(d.w.z * dt);
      if (d.t <= 0 || debris.length > 90) {
        scene.remove(d.m);
        debris.splice(i, 1);
      }
    }
    const o = A.on;
    PF.step(dt, [wind[0], 0, wind[2]]);
    // parked planes too far off to see
    for (const p of L) p.g.visible = p === o || p.g.position.distanceToSquared(cam.position) < (p.k ? 7e6 : 6e7);
    for (const p of L)
      if (!p.lin && p !== o && p.M && (p.f.rpm > 5 || (p.f.n1 > 0.03 && p.k === 'jet' && p.f.run > 0.02))) {
        p.f.dead ||= 0;
        p.f.rpm *= exp(-dt * 0.9);
        p.f.run *= exp(-dt * 0.5);
        p.f.n1 *= exp(-dt * 0.35);
        pose(p, dt);
      }
    if (!o) return;
    const I = input(),
      f = o.f;
    f.easy = A.easy;
    const w = A.wx?.at(o.p.x, o.p.y, o.p.z) || { cloud: 0, rain: 0 };
    A.gust = 0.22 + w.cloud * 1.6 + w.rain * 1 + (A.storm || 0) * 2.6;
    A.blow = 2 + (A.storm || 0) * 9;
    f.thr = clamp(f.thr + I.thr * dt * 0.55, 0, 1);
    crew(o, I);
    ls.copy(o.v);
    f.step(dt, I, E);
    if (f.airT > 0) A.airT = f.airT;
    sync(o);
    events(o);
    if (f.gnd) A.airT = 0;
    acc
      .copy(o.v)
      .sub(ls)
      .multiplyScalar(1 / max(dt, 0.004));
    P.x = o.p.x;
    P.z = o.p.z;
    P.y = o.p.y;
    P.vx = o.v.x;
    P.vz = o.v.z;
    fwd(o);
    P.yaw = C.yaw = atan2(a.x, a.z);
    const sp = f.speed,
      buf = clamp((f.al - f.K.as + 0.09) / 0.09, 0, 1) * (f.gnd ? 0 : 1) + f.stalled * 0.6;
    // what trails behind
    o.sm = (o.sm || 0) - dt;
    if (o.sm < 0 && !A.over) {
      const catching = o.k === 'prop' && f.rpm > 80 && f.rpm < 900 && f.thr < 0.2 && A.t < 5;
      o.sm = catching ? 0.05 : o.k === 'prop' ? 0.16 : 0.07;
      if (catching) smoke(o, 1);
      else if (o.k === 'prop' ? f.rpm > 300 : f.n1 > 0.3) smoke(o, o.k === 'prop' ? 0.12 + 0.2 * f.thr : 0.5 + 0.5 * f.thr);
    }
    if (f.dead && (o.ds = (o.ds || 0) - dt) < 0 && !f.wet) {
      o.ds = 0.12;
      world(o, 0, 0.3, o.k === 'prop' ? 1.7 : 4);
      PF.add(
        t0,
        { x: o.v.x * 0.3, y: 1.6, z: o.v.z * 0.3 },
        { s: 0.4, gs: 1.5, a: 0.34, life: 2.6, c: [0.2, 0.19, 0.2], drag: 0.8, up: 0.8 },
      );
    }
    if (f.scr > 3 && (scrT -= dt) < 0) {
      scrT = 0.03;
      world(o, 0, -1, 0.5);
      for (let i = 0; i < 3; i++)
        PF.add(
          t0,
          { x: o.v.x * 0.6 + (Math.random() - 0.5) * 5, y: 1 + Math.random() * 3, z: o.v.z * 0.6 + (Math.random() - 0.5) * 5 },
          { s: 0.045, gs: 0, a: 1, life: 0.5, c: [1, 0.6, 0.22], spark: 1, drag: 0.5 },
        );
      shake = max(shake, 0.12);
    }
    const nz = acc.dot(upv(o)) / 9.81 + b.y,
      vap = clamp((nz - 2.1) / 1.4, 0, 1) * (0.35 + 0.65 * max(w.cloud, w.rain, A.humid || 0.4)) * sm(35, 60, sp);
    [1, -1].forEach((s, i) => {
      const J = o.k === 'jet';
      world(o, s * (J ? 7.85 : 5.6), J ? 0.13 : 0.55, J ? -0.2 : -0.7);
      tips[i].step(dt, t0, sp, f.lost['wing' + (s > 0 ? 'L' : 'R')] ? 0 : vap * 0.8, J ? 2 : 1);
      world(o, s * 1.335, 0.51, -9);
      cons[i].step(dt, t0, sp, J ? sm(2200, 3000, o.p.y) * sm(0.4, 0.8, f.n1) * 0.55 : 0, 12);
    });
    // the camera
    A.look = look;
    look[0] -= I.lx || 0;
    look[1] = clamp(look[1] + (I.ly || 0), -1.2, 1.2);
    lookT = I.lx || I.ly ? 0 : lookT + dt;
    if (lookT > 2.5 && !A.hold) {
      look[0] *= exp(-dt * 2.4);
      look[1] *= exp(-dt * 2.4);
    }
    shake *= exp(-dt * 5);
    pose(o, dt);
    fwd(o);
    upv(o);
    left(o);
    const wide = innerWidth / innerHeight;
    if (A.view === 1) {
      const [x, y, z] = o.K.eye,
        M = o.M?.G;
      // your head is on a spring: pushed back by the engine, down in a pull-up, sideways in a skid
      t0.set(-acc.dot(c), -(acc.dot(b) + 9.81 * (b.y - 1)), -acc.dot(a)).multiplyScalar(0.0021);
      hv.addScaledVector(t0.clampLength(0, 0.05).sub(head), dt * 90).multiplyScalar(exp(-dt * 11));
      head.addScaledVector(hv, dt);
      const T = A.t,
        rm = o.k === 'prop' ? 0.00035 + 0.0005 * sm(500, 2600, f.rpm) : 0.00012 * f.n1,
        rg = f.gnd ? clamp(sp / 30, 0, 1) * 0.0022 : 0,
        bz = still ? 0 : buf * 0.009 + shake * 0.03 + rg + A.gust * 0.0012,
        jx = sin(T * 71) * rm + (sin(T * 33) + sin(T * 47.3)) * bz * 0.4,
        jy = cos(T * 83) * rm + (cos(T * 29) + sin(T * 53.1)) * bz * 0.6;
      cam.position
        .copy(o.p)
        .addScaledVector(c, x + (head.x + jx) * 1)
        .addScaledVector(b, y + head.y + jy)
        .addScaledVector(a, z + clamp(head.z, -0.05, 0.04));
      // you look a little into the turn
      const lk = clamp(-f.bank * 0.16, -0.16, 0.16) * (abs(look[0]) < 0.1 ? 1 : 0);
      A.lk = (A.lk || 0) + (lk - (A.lk || 0)) * min(1, dt * 2);
      e.set(-look[1] + o.K.look + clamp(head.y * -0.6, -0.03, 0.03), PI + clamp(look[0], -2.6, 2.6) + A.lk, 0, 'YXZ');
      cam.quaternion.copy(o.q).multiply(q.setFromEuler(e));
      // hold a tenth of the bank back, as your neck does
      cam.quaternion.multiply(q.setFromAxisAngle(ZZ, -f.bank * 0.1));
      A.fov = wide > 1.9 ? 47 : wide > 1.3 ? 56 : 68;
      A.near = 0.42;
      if (M) M.visible = true;
    } else if (A.view === 2) {
      const [x, y, z] = o.K.wing;
      cam.position.copy(o.p).addScaledVector(c, x).addScaledVector(b, y).addScaledVector(a, z);
      cam.position.y += sin(A.t * 47) * (shake * 0.1 + buf * 0.02);
      e.set(-look[1] - 0.05, PI + look[0] - 0.12, 0, 'YXZ');
      cam.quaternion.copy(o.q).multiply(q.setFromEuler(e));
      A.fov = 58;
      A.near = 0.6;
    } else {
      const [D, H] = o.K.cam,
        k = wide > 1.6 ? 0.86 : 1,
        hd = atan2(a.x, a.z) + look[0],
        pt = clamp(asin(clamp(a.y, -1, 1)) * 0.75 - look[1], -1.3, 1.3);
      const d = D * k * (1 + min(0.35, sp * 0.0016)),
        T = V3(o.p.x - sin(hd) * cos(pt) * d, o.p.y + H * k - sin(pt) * d, o.p.z - cos(hd) * cos(pt) * d);
      T.y = max(T.y, gy(T.x, T.z) + 0.8);
      // carried with the aeroplane, then eased: no lag at 300 knots
      camP.addScaledVector(o.v, dt);
      camP.lerp(T, 1 - exp(-dt * 5.5));
      cam.position.copy(camP);
      cam.position.y += sin(A.t * 47) * (shake * 0.3 + buf * 0.05);
      cam.up
        .set(0, 1, 0)
        .addScaledVector(c, clamp(-c.y, -0.5, 0.5) * 0.35)
        .normalize();
      cam.lookAt(o.p.x + a.x * 7, o.p.y + 0.9 + a.y * 7, o.p.z + a.z * 7);
      cam.up.set(0, 1, 0);
      A.fov = 58 + min(12, sp * 0.06);
      A.near = 1.2;
    }
    if (A.shot) A.shot(cam, o);
    if (o.inn) draw(o, dt);
    // the sound of it
    t0.copy(o.p).sub(cam.position);
    const cl = A.view ? 0 : -(t0.dot(o.v) - t0.dot(hv.lengthSq() ? o.v : o.v)) / 340;
    AS?.step({
      jet: o.k === 'jet',
      rpm: f.rpm,
      n1: f.n1,
      run: f.run,
      thr: f.dead ? 0 : f.thr,
      V: f.V,
      inn: A.view === 1,
      gnd: f.gnd && sp > 0.5,
      stall: !f.gnd && f.al > f.K.as - 0.075,
      dop: 1 + clamp(cl, -0.1, 0.1),
      flap: abs(f.flap - f.K.flaps[f.flapSet]) > 0.5,
      buff: buf,
    });
    if (o.gl !== f.gearSet) {
      if (o.gl != null) AS?.once('gear', 0.7);
      o.gl = f.gearSet;
    }
    // the end of a bad one
    if (f.dead) {
      A.over += dt;
      if (A.over > 1.2 && !o.told) {
        o.told = 1;
        toast(f.wet ? 'You can swim' : 'You walked away. The plane didn’t');
      }
      if (A.over > 2.4 && (sp < 1.5 || A.over > 8)) $('plE').hidden = false;
    } else o.told = 0;
    hud(o, f.kias || 0);
  }
  $('plE1').onclick = () => {
    const o = A.on;
    if (!o) return;
    $('plE').hidden = true;
    A.over = 0;
    home(o);
    fwd(o);
    camP.set(o.p.x - a.x * 16, o.p.y + 4, o.p.z - a.z * 16);
    A.cut?.();
  };
  $('plE2').onclick = () => {
    const o = A.on;
    if (!o) return;
    leave(1);
    if (o.f.wet || E.sea(P.x, P.z) > -50) {
      // wade ashore
      for (let r = 10; r < 3000; r += 20)
        for (let k = 0; k < 16; k++) {
          const x = o.p.x + sin(k * 0.3927) * r,
            z = o.p.z + cos(k * 0.3927) * r;
          if (E.sea(x, z) < -50 && gy(x, z) > -11.5) {
            P.x = x;
            P.z = z;
            P.y = gy(x, z);
            r = 1e9;
            break;
          }
        }
    }
  };
  // ---- the numbers on the screen, and what to do next
  function hud(o, kt) {
    if ((A.hT = (A.hT || 0) - 1) > 0) return;
    A.hT = 3;
    const f = o.f,
      ft = round((o.p.y - max(-12, gy(o.p.x, o.p.z)) - o.K.y) * 3.281),
      vs = round((o.v.y * 197) / 50) * 50;
    $('plS').textContent = round(kt);
    $('plA').textContent = max(0, ft).toLocaleString('en-US');
    $('plH').textContent = String(round(hdgOf(o)) % 360).padStart(3, '0');
    $('plV').textContent = (vs > 0 ? '+' : '') + vs;
    $('plT').style.setProperty('--p', f.thr);
    $('pl').dataset.v = A.view;
    let m = '';
    const { fly } = document.documentElement.dataset,
      K = f.K,
      v = f.V;
    if (f.dead) m = '';
    else if (f.gnd && v < 3 && f.thr < 0.1) m = fly ? 'Slide Power all the way up' : 'Hold <kbd>W</kbd> for power';
    else if (f.gnd && v < K.vr) m = f.thr > 0.6 ? 'Keep it straight' : '';
    else if (f.gnd && f.thr > 0.5)
      m = !fly
        ? 'Pull up with <kbd>↓</kbd>'
        : fly === 'stick'
          ? 'Pull the stick down'
          : fly === 'toward'
            ? 'Tip the top edge toward you'
            : 'Tip the top edge away from you';
    else if (!f.gnd && f.al > K.as - 0.075) m = '<b>Stall.</b> Nose down, more power';
    else if (!f.gnd && v < K.vs * 1.12) m = '<b>Too slow.</b> More power';
    else if (!f.gnd && f.kias > K.vne * 1.944 && o.k === 'prop') m = '<b>Too fast.</b> Ease it out of the dive';
    else if (!f.gnd) {
      let best = null,
        bd = 1e9;
      for (const r of R) {
        const dx = r.p[0] - o.p.x,
          dv = r.p[1] + o.p.z,
          d = hypot(dx, dv);
        if (d < bd) {
          bd = d;
          best = [r, dx, dv, d];
        }
      }
      if (best) {
        const br = (((atan2(best[1], best[2]) * 180) / PI + 24 + 720) % 360) | 0;
        m = `Runway ${best[0].n}: ${(best[3] / 1609).toFixed(1)} miles, heading ${String(br).padStart(3, '0')}`;
      }
    }
    if (m !== A.msg) $('plM').innerHTML = A.msg = m;
  }
  const api = Object.assign(A, {
    list: L,
    step,
    board,
    leave,
    nearest,
    E,
    home,
    flaps() {
      const f = A.on?.f;
      if (!f) return;
      A.on.auto = 0;
      f.flapSet = (f.flapSet + 1) % f.K.flaps.length;
      toast(f.flapSet ? `Flaps ${f.K.flaps[f.flapSet]}°` : 'Flaps up');
    },
    gear() {
      const f = A.on?.f;
      if (!f?.K.retract || f.gnd) return;
      A.on.auto = 0;
      f.gearSet = 1 - f.gearSet;
      toast(f.gearSet ? 'Wheels down' : 'Wheels up');
    },
    help(v = 1 - A.easy) {
      A.easy = +v;
      try {
        localStorage.setItem('gta-fly', A.easy);
      } catch {}
      toast(A.easy ? 'Flying help is on' : 'Flying help is off. It’s all you');
    },
    key(k) {
      if (k === 'f') leave();
      else if (k === 'v') {
        A.view = (A.view + 1) % 3;
        seat();
        A.cut?.();
      } else if (k === 'l') A.flaps();
      else if (k === 'c') A.gear();
      else if (k === 'y') A.help();
      else return false;
      return true;
    },
    // go to a plane from anywhere
    fetch(k) {
      const o = L.find((q2) => q2.k === k);
      // yours takes the middle of the runway and the other one waits on the grass
      const q = L.find((x) => x !== o && !x.lin && (x === L[0] || x === L[1]));
      if (o === L[0] || o === L[1]) {
        o.home = spot(r0, k === 'jet' ? 62 : 40, 0);
        if (q) {
          q.home = spot(r0, 62, 46);
          if (hypot(q.p.x - o.home[0], q.p.z + o.home[1]) < 60) home(q);
        }
      }
      home(o);
      return o;
    },
  });
  return api;
}

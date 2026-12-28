// Aeroplanes you can fly: a propeller trainer and a small jet. Lift, drag, thrust and gravity, with enough help that anyone can land.
import * as THREE from 'three';
import { Shape } from './shape.js';
import { U } from './world.js';
import { feel } from './feel.js';
const { sin, cos, PI, hypot, atan2, max, min, abs, round, exp, sign, sqrt, asin } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  wrap = (a) => atan2(sin(a), cos(a)),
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
export const KINDS = {
  prop: {
    n: 'Moss Hawk',
    s: 'Four seats, one propeller. Lifts off at 60 knots.',
    vs: 25,
    vc: 62,
    T: 5.4,
    roll: 1.9,
    pitch: 1.05,
    gear: 1.15,
    span: 5.6,
    cam: [11.5, 2.9],
    eye: [0.32, 1.62, 0.75],
    build(S, trim = '#d11e78') {
      const w = '#efeade';
      S.tube([
        [2.75, 0.36, 0.38, 0.98, w],
        [2.2, 0.52, 0.5, 1, w],
        [1.35, 0.58, 0.62, 1.05, w],
        [0.9, 0.6, 0.92, 1.28, w],
        [-0.8, 0.58, 0.92, 1.28, w],
        [-1.9, 0.4, 0.6, 1.18, w],
        [-4.6, 0.13, 0.2, 1.24, trim],
        [-4.9, 0.05, 0.1, 1.26, trim],
      ]);
      S.col('#1f2c36');
      S.hull([
        [-0.5, 1.36, 1.42],
        [0.5, 1.36, 1.42],
        [0.62, 1.4, 0.2],
        [-0.62, 1.4, 0.2],
        [-0.45, 2.02, 0.86],
        [0.45, 2.02, 0.86],
        [0.55, 2.14, 0.2],
        [-0.55, 2.14, 0.2],
      ]);
      for (const s of [-1, 1])
        S.quad([s * 0.615, 1.42, 0.7], [s * 0.6, 1.42, -1.15], [s * 0.5, 1.98, -0.95], [s * 0.53, 2.02, 0.6]);
      S.col(w);
      wing(S, 0, 5.5, 0.95, 1.62, 0.8, 1.15, 2.2, 2.36, 0.1, 0.05);
      S.col(trim);
      wing(S, 4.7, 5.5, 0.83, 1.22, 0.8, 1.15, 2.345, 2.37, 0.07, 0.056);
      S.col('#c9c6bd');
      for (const s of [-1, 1]) S.rod([s * 0.55, 0.75, 0.4], [s * 2.7, 2.2, 0.35], 0.045);
      S.col(w);
      wing(S, 0, 1.75, -3.85, 0.95, -4, 0.72, 1.3, 1.32, 0.05, 0.03);
      S.col(trim);
      fin(S, -3.3, 1.6, -4.35, 0.75, 1.4, 2.75);
      S.col('#8d8f92');
      for (const s of [-1, 1]) S.rod([s * 0.4, 0.6, 0], [s * 1.18, 0.3, 0], 0.05);
      S.rod([0, 0.7, 2], [0, 0.26, 2.1], 0.05);
      wheel(S, 1.24, 0.24, 0, 0.24, 0.1);
      wheel(S, -1.24, 0.24, 0, 0.24, 0.1);
      wheel(S, 0, 0.2, 2.12, 0.2, 0.08);
      S.col('#d8d5ca').tube(
        [
          [2.75, 0.22, 0.22, 0.98],
          [3.12, 0.03, 0.03, 0.98],
        ],
        12,
      );
      S.col('#ff3020', 2).box(5.5, 5.56, 2.3, 2.42, 0.2, 0.5);
      S.col('#28ff60', 2).box(-5.56, -5.5, 2.3, 2.42, 0.2, 0.5);
    },
    prop: [0, 0.98, 2.95, 0.96],
  },
  jet: {
    n: 'Azalea 6',
    s: 'A small private jet. Lifts off at 110 knots and tops 400.',
    vs: 48,
    vc: 185,
    T: 9.5,
    roll: 1.6,
    pitch: 0.75,
    gear: 1.6,
    span: 7.6,
    cam: [18.5, 4.2],
    eye: [0.42, 2.05, 4.35],
    build(S, trim = '#d11e78') {
      const w = '#f3efe6';
      S.tube(
        [
          [7.3, 0.06, 0.06, 1.42, w],
          [6.7, 0.42, 0.4, 1.5, w],
          [5.6, 0.78, 0.76, 1.64, w],
          [4.4, 0.92, 0.96, 1.78, w],
          [-2.6, 0.92, 0.96, 1.78, w],
          [-5, 0.66, 0.72, 1.96, w],
          [-7.2, 0.2, 0.24, 2.24, w],
        ],
        26,
      );
      S.col(trim);
      for (const s of [-1, 1]) S.quad([s * 0.94, 1.5, 4.4], [s * 0.94, 1.5, -2.6], [s * 0.93, 1.62, -2.6], [s * 0.93, 1.62, 4.4]);
      S.col('#16212b');
      S.hull([
        [-0.62, 1.96, 5.75],
        [0.62, 1.96, 5.75],
        [0.84, 2.1, 4.75],
        [-0.84, 2.1, 4.75],
        [-0.45, 2.24, 5.3],
        [0.45, 2.24, 5.3],
        [0.55, 2.62, 4.75],
        [-0.55, 2.62, 4.75],
      ]);
      for (const s of [-1, 1])
        for (let i = 0; i < 6; i++)
          S.box(s > 0 ? 0.86 : -0.915, s > 0 ? 0.915 : -0.86, 1.98, 2.34, 3.2 - i * 0.95, 3.6 - i * 0.95);
      S.col(w);
      wing(S, 0.5, 7.4, 0.9, 3, -1.9, 1.05, 1.02, 1.5, 0.13, 0.05);
      S.col(trim);
      for (const s of [-1, 1])
        S.hull([
          [s * 7.36, 1.45, -1.95],
          [s * 7.44, 1.45, -1.95],
          [s * 7.44, 1.45, -2.9],
          [s * 7.36, 1.45, -2.9],
          [s * 7.6, 2.35, -2.75],
          [s * 7.66, 2.35, -2.75],
          [s * 7.66, 2.35, -3.3],
          [s * 7.6, 2.35, -3.3],
        ]);
      fin(S, -4.6, 2.7, -6.7, 1.35, 2.4, 4.9, 0.12);
      S.col(w);
      wing(S, 0, 2.7, -6.5, 1.4, -7.15, 0.85, 4.86, 4.9, 0.07, 0.04);
      for (const s of [-1, 1]) {
        S.m.makeTranslation(s * 1.48, 0, 0);
        S.tube(
          [
            [-2.35, 0.46, 0.46, 2.3, '#8d9299'],
            [-2.6, 0.52, 0.52, 2.3, w],
            [-4.4, 0.46, 0.46, 2.34, w],
            [-5, 0.3, 0.3, 2.36, '#5a5e64'],
          ],
          18,
        );
        S.col('#22262b').tube(
          [
            [-2.33, 0.37, 0.37, 2.3],
            [-2.34, 0.1, 0.1, 2.3],
          ],
          16,
        );
        S.m.identity();
        S.col(w).box(s > 0 ? 0.7 : -1.1, s > 0 ? 1.1 : -0.7, 2.2, 2.42, -4.2, -2.9);
        S.col('#8d8f92').rod([s * 1.7, 1.05, -1.1], [s * 1.7, 0.4, -1.1], 0.07);
        wheel(S, s * 1.6, 0.36, -1.1, 0.36, 0.11);
        wheel(S, s * 1.86, 0.36, -1.1, 0.36, 0.11);
      }
      S.col('#8d8f92').rod([0, 1.1, 5], [0, 0.3, 5], 0.06);
      wheel(S, 0, 0.28, 5, 0.28, 0.12);
      S.col('#ff3020', 2).box(7.5, 7.58, 1.5, 1.62, -2.1, -1.9);
      S.col('#28ff60', 2).box(-7.58, -7.5, 1.5, 1.62, -2.1, -1.9);
    },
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

export function planes({ scene, cam, CO, gy, solids, P, st, snd, toast, input, $, ui, still }) {
  const L = [],
    A = { on: null, view: 0, thr: 0, land: null, t: 0 },
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    a = V3(),
    b = V3(),
    c = V3(),
    camP = V3(),
    look = [0, 0];
  let shake = 0,
    lookT = 9;
  const discM = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { t: { value: 0 }, r: { value: 0 } },
    vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform float t,r;varying vec2 q;void main(){float d=length(q),a=atan(q.y,q.x)+t;float s=pow(abs(cos(a)),mix(260.,3.,r));gl_FragColor=vec4(vec3(.09),s*smoothstep(1.,.96,d)*step(.1,d)*mix(.95,.32,r));}',
  });
  function make(k, u, v, yaw, trim) {
    const K = KINDS[k],
      S = new Shape();
    K.build(S, trim);
    const g = new THREE.Group(),
      m = S.mesh({ r: 0.32 });
    g.add(m);
    if (K.prop) {
      const d = new THREE.Mesh(new THREE.CircleGeometry(1, 40), discM);
      d.position.set(K.prop[0], K.prop[1], K.prop[2]);
      d.scale.setScalar(K.prop[3]);
      g.add(d);
    }
    scene.add(g);
    const o = {
      k,
      K,
      g,
      p: V3(u, 0, -v),
      v: V3(),
      q: new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw),
      w: V3(),
      thr: 0,
      gnd: 1,
      home: [u, v, yaw],
    };
    o.p.y = gy(u, -v);
    set(o);
    L.push(o);
    return o;
  }
  const set = (o) => {
    o.g.position.copy(o.p);
    o.g.quaternion.copy(o.q);
  };
  const R = CO.runways,
    r0 = R[0];
  // waiting at the end of the long runway, and a line of others by the hangars
  const spot = (r, s, o) => [r.p[0] + r.d[0] * s + r.d[1] * o, r.p[1] + r.d[1] * s - r.d[0] * o, atan2(r.d[0], -r.d[1])];
  make('prop', ...spot(r0, 40, -5), '#d11e78');
  make('jet', ...spot(r0, 75, 14), '#d11e78');
  make('prop', ...spot(r0, 60, -52), '#1d6a8c');
  make('prop', ...spot(r0, 82, -52), '#c98a1c');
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
    left = (o, t = c) => t.set(1, 0, 0).applyQuaternion(o.q);
  const nearest = (r = 9) => {
    let g = null,
      d = r;
    for (const o of L) {
      if (o.lin) continue;
      const h = hypot(o.p.x - P.x, o.p.z - P.z);
      if (h < d && abs(o.p.y - P.y) < 4) {
        d = h;
        g = o;
      }
    }
    return g;
  };
  function board(o = nearest()) {
    if (!o) return false;
    A.on = o;
    A.land = null;
    A.t = 0;
    look[0] = look[1] = 0;
    st.mode = 'plane';
    fwd(o);
    camP.set(o.p.x - a.x * 18, o.p.y + 5, o.p.z - a.z * 18);
    toast(o.K.n);
    ui();
    return true;
  }
  function leave(force) {
    const o = A.on;
    if (!o) return;
    o.g.visible = true;
    if (!force && (!o.gnd || o.v.length() > 6)) {
      toast(o.gnd ? 'Stop first' : 'Land first');
      return;
    }
    o.v.set(0, 0, 0);
    o.thr = 0;
    left(o);
    P.x = o.p.x + c.x * 3.4;
    P.z = o.p.z + c.z * 3.4;
    P.y = gy(P.x, P.z);
    A.on = null;
    st.mode = 'street';
    snd.plane?.(0, 0, 0);
    ui();
  }
  // how far to the ground or a roof under a point
  const floorAt = (x, z, y) => gy(x, z, y);
  const wreckT = { t: 0 };
  function settle(o, why) {
    // a rough one: the aeroplane is put back on its wheels where it stopped, nobody is hurt
    fwd(o);
    const h = atan2(a.x, a.z);
    o.q.setFromAxisAngle(V3(0, 1, 0), h);
    o.v.set(0, 0, 0);
    o.w.set(0, 0, 0);
    o.thr = 0;
    o.p.y = max(gy(o.p.x, o.p.z), CO.land(o.p.x, o.p.z, 2) > 0.5 && CO.out(o.p.x, o.p.z) ? -12.3 : -99);
    o.gnd = 1;
    shake = 1;
    wreckT.t = 1.2;
    snd.crash?.(9, 'car');
    feel(1, 420, [160, 40, 120, 40, 60]);
    toast(why);
  }
  function step(dt) {
    A.t += dt;
    for (const o of L) if (o !== A.on && !o.lin && o.v.lengthSq() > 0.01) o.v.multiplyScalar(0.9);
    const o = A.on;
    discM.uniforms.t.value += dt * (o?.K.prop ? 9 + o.thr * 45 : 0);
    discM.uniforms.r.value = o?.K.prop ? clamp(0.12 + o.thr * 2, 0, 1) : 0;
    if (!o) return;
    const n = max(1, Math.ceil(dt / 0.012)),
      h = dt / n,
      I = input();
    for (let i = 0; i < n; i++) fly(o, h, I);
    set(o);
    P.x = o.p.x;
    P.z = o.p.z;
    P.y = o.p.y;
    P.vx = o.v.x;
    P.vz = o.v.z;
    // the camera
    look[0] -= I.lx || 0;
    look[1] = clamp(look[1] + (I.ly || 0), -1.2, 1.2);
    lookT = I.lx || I.ly ? 0 : lookT + dt;
    if (lookT > 2.5) {
      look[0] *= exp(-dt * 2.4);
      look[1] *= exp(-dt * 2.4);
    }
    shake *= exp(-dt * 5);
    fwd(o);
    upv(o);
    const sp = o.v.length();
    o.g.visible = A.view !== 1;
    if (A.view === 1) {
      const [x, y, z] = o.K.eye;
      left(o);
      cam.position.copy(o.p).addScaledVector(c, x).addScaledVector(b, y).addScaledVector(a, z);
      q.copy(o.q);
      e.set(-look[1], PI + look[0], 0, 'YXZ');
      cam.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(e));
    } else {
      const [D, H] = o.K.cam,
        hd = atan2(a.x, a.z) + look[0],
        pt = clamp(asin(clamp(a.y, -1, 1)) * 0.75 - look[1], -1.3, 1.3);
      const d = D * (1 + sp * 0.0011);
      const T = V3(o.p.x - sin(hd) * cos(pt) * d, o.p.y + H - sin(pt) * d, o.p.z - cos(hd) * cos(pt) * d);
      T.y = max(T.y, gy(T.x, T.z) + 0.8);
      // carried with the aeroplane, then eased: no lag at 300 knots
      camP.addScaledVector(o.v, dt);
      camP.lerp(T, 1 - exp(-dt * 5.5));
      cam.position.copy(camP);
      cam.position.y += sin(A.t * 47) * shake * 0.3;
      left(o);
      cam.up
        .set(0, 1, 0)
        .addScaledVector(c, clamp(-c.y, -0.5, 0.5) * 0.35)
        .normalize();
      cam.lookAt(o.p.x + a.x * 7, o.p.y + 1.5 + a.y * 7, o.p.z + a.z * 7);
      cam.up.set(0, 1, 0);
    }
    const jet = o.k === 'jet';
    snd.plane?.(1, o.thr, sp, jet);
    hud(o, sp);
  }
  function fly(o, h, I) {
    const K = o.K;
    o.thr = clamp(o.thr + I.thr * h * 0.55, 0, 1);
    fwd(o);
    upv(o);
    left(o);
    const v = o.v,
      sp = v.length(),
      fs = v.dot(a),
      G = 9.81,
      g0 = gy(o.p.x, o.p.z, o.p.y + 1),
      alt = o.p.y - g0;
    // angle of attack and slip
    const al = sp > 3 ? atan2(-v.dot(b), max(1, fs)) : 0,
      be = sp > 3 ? asin(clamp(v.dot(c) / sp, -1, 1)) : 0,
      stall = 1 - clamp((abs(al) - 0.3) / 0.2, 0, 0.75),
      a0 = 0.075,
      kL = G / (K.vs * K.vs * (a0 + 0.19)),
      low = clamp(1 - alt / 9, 0, 1) * 0.12; // a cushion close to the ground
    const lift = kL * sp * sp * (clamp(al, -0.3, 0.42) + a0) * stall * (1 + low);
    const kd = K.T / (K.vc * K.vc);
    v.addScaledVector(a, K.T * o.thr * (o.k === 'prop' ? clamp(1.25 - sp / (K.vc * 2.2), 0.3, 1.2) : 1) * h);
    v.addScaledVector(b, min(lift, G * 4.2) * h);
    v.y -= G * h;
    const drag = kd * sp * sp * (1 + 14 * al * al + 5 * be * be) + (o.gnd ? 0.12 + I.brake * 5.5 : I.brake * kd * sp * sp * 1.6);
    if (sp > 0.01) v.addScaledVector(v, -min(1, (drag * h) / sp));
    v.addScaledVector(c, -v.dot(c) * min(1, h * (o.gnd ? 9 : 1.6)));
    // control: stronger with speed, and the wings come level when you let go
    const au = clamp(sp / K.vs, 0, 1.25) ** 1.4,
      bank = atan2(c.y, b.y), // positive: left wing up, rolling right
      pit = asin(clamp(a.y, -1, 1));
    const s0 = o.w.x;
    // running out of speed on the way up, it stops listening before it stalls
    let pr = I.pitch * K.pitch * au * (I.pitch > 0 && pit > 0.25 && !o.gnd ? clamp((sp / K.vs - 1.05) / 0.5, 0, 1) : 1),
      rr = I.roll * K.roll * au,
      yr = I.yaw * 0.5 * au;
    if (!I.roll && !o.gnd) rr += clamp(-bank * 0.75, -0.5, 0.5) * au * (abs(bank) < 1.4 ? 1 : 0.3);
    // let go and it holds the nose where you left it, easing back from anything steep
    if (I.pitch || o.gnd || o.hp == null) o.hp = clamp(pit, -0.35, 0.3);
    else {
      o.hp += (clamp(o.hp, -0.12, 0.16) - o.hp) * h * 0.35;
      pr += clamp((o.hp - pit) * 2.2 - s0 * 0.6, -0.5, 0.5) * min(1, au);
    }
    if (!o.gnd) {
      // it turns the way it leans
      yr += (sin(-bank) * G * 0.9) / max(sp, K.vs * 0.8) + be * 1.1 * au;
      pr += abs(sin(bank)) * 0.1 * au + (stall < 0.6 ? -0.5 : 0) + clamp(al - 0.22, 0, 1) * -1.5 + clamp(-0.12 - al, 0, 1) * 1.2;
      if (sp < K.vs * 0.8) pr -= (1 - sp / (K.vs * 0.8)) * 0.5;
    }
    const s = o.w;
    s.x += (pr - s.x) * min(1, h * 5);
    s.z += (rr - s.z) * min(1, h * 5);
    s.y += (yr - s.y) * min(1, h * 4);
    if (o.gnd) {
      s.y = (I.yaw - I.roll * -1 * 0 + I.steer) * clamp(sp / 5, 0, 1) * (sp > 20 ? 7 / sp : 0.7) * 1.1;
      s.z = 0;
    }
    q.setFromEuler(e.set(-s.x * h, 0, s.z * h, 'XYZ'));
    o.q.multiply(q);
    q.setFromAxisAngle(a.set(0, 1, 0), s.y * h);
    o.q.premultiply(q).normalize();
    // low and coming down with the wings about level: the ground pushes back, so a steady hand always lands
    if (!o.gnd && v.y < 0 && abs(c.y) < 0.35 && sp > K.vs * 0.62) {
      const hg = o.p.y - floorAt(o.p.x, o.p.z, o.p.y + 1);
      if (hg < 16) {
        const lim = -(1.3 + (hg / 16) * 6);
        if (v.y < lim) v.y += (lim - v.y) * min(1, h * 5);
      }
    }
    o.p.addScaledVector(v, h);
    // wheels and what is under them
    const x = o.p.x,
      z = o.p.z,
      g = floorAt(x, z, o.p.y + 1),
      sea = CO.out(x, z) && CO.land(x, z, 2) > 0.55 && g < -11.5;
    fwd(o);
    left(o);
    if (o.p.y <= g + 0.02) {
      const down = -v.y,
        rough = abs(c.y) > 0.32 || a.y < -0.2;
      if (sea && sp > 4) return settle(o, 'You landed on water');
      if ((down > 7.5 && !o.gnd) || (rough && sp > 12)) return settle(o, 'Crash landing. You’re fine');
      if (!o.gnd) {
        snd.tire?.(1);
        shake = max(shake, down * 0.12);
        feel(0.25 + down * 0.1, 110, [30, 40, 20]);
        A.land = { v: round(down * 197), t: 5 };
        const r = R.find((r) => {
          const dx = x - r.p[0],
            dv = -z - r.p[1],
            s2 = dx * r.d[0] + dv * r.d[1];
          return s2 > 0 && s2 < r.l && abs(dx * r.d[1] - dv * r.d[0]) < 26;
        });
        toast(down < 1.6 ? 'Perfect landing' : down < 3.5 ? (r ? 'Nice landing' : 'Landed off the runway') : 'Firm landing');
      }
      o.gnd = 1;
      o.p.y = g;
      if (v.y < 0) v.y = 0;
      // sit level on the wheels, nose free to lift
      const hd = atan2(a.x, a.z),
        p2 = clamp(asin(clamp(a.y, -1, 1)), 0, 0.24);
      const T = new THREE.Quaternion().setFromEuler(new THREE.Euler(-p2, hd, 0, 'YXZ'));
      o.q.slerp(T, min(1, h * 9));
      if (!I.pitch) {
        const Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hd, 0, 'YXZ'));
        o.q.slerp(Q, min(1, h * 1.6));
      }
    } else if (o.p.y > g + 0.25) o.gnd = 0;
    // walls: only what is as tall as we are high
    if (alt < 90) {
      const hit = solids.near(x, z).find((w) => {
        const hh = w.h ?? 8;
        if (o.p.y - g0 > hh) return false;
        if (w.o) return !!solids.turned(w, x, z, 1.4);
        if (w.b) return x > w.b[0] - 1 && x < w.b[2] + 1 && z > w.b[1] - 1 && z < w.b[3] + 1;
        return hypot(w.x - x, w.z - z) < w.r + 1.2;
      });
      if (hit && sp > 1) {
        o.p.addScaledVector(v, -h * 4);
        if (sp > 9) return settle(o, 'You hit a building');
        v.multiplyScalar(-0.2);
      }
    }
    if (o.p.y > 4200) v.y -= 6 * h;
    const X = clamp(o.p.x, CO.ua + 400, CO.ub - 400),
      Z = clamp(o.p.z, -CO.vb + 400, -CO.va - 400);
    if (X !== o.p.x || Z !== o.p.z) {
      // the edge of the chart: a steady wind turns you back
      v.x += (X - o.p.x) * 0.5 * h * 6;
      v.z += (Z - o.p.z) * 0.5 * h * 6;
    }
  }
  // ---- the panel
  const cv = $('plC'),
    X = cv?.getContext('2d');
  function hud(o, sp) {
    if (!X) return;
    const kt = round(sp * 1.944),
      gnd = gy(o.p.x, o.p.z, o.p.y),
      ft = round((o.p.y - gnd) * 3.281),
      vs = round((o.v.y * 197) / 50) * 50;
    fwd(o);
    left(o);
    upv(o);
    const hdg = (((atan2(a.x, -a.z) * 180) / PI + 24 + 360) % 360) | 0,
      pit = asin(clamp(a.y, -1, 1)),
      bank = atan2(c.y, b.y);
    $('plS').textContent = kt;
    $('plA').textContent = ft.toLocaleString();
    $('plH').textContent = String(hdg).padStart(3, '0');
    $('plV').textContent = (vs > 0 ? '+' : '') + vs;
    $('plT').style.setProperty('--p', o.thr);
    const w = 132;
    X.save();
    X.clearRect(0, 0, w, w);
    X.beginPath();
    X.arc(66, 66, 62, 0, 7);
    X.clip();
    X.translate(66, 66);
    X.rotate(bank);
    const y = pit * 130;
    X.fillStyle = '#4d9bd6';
    X.fillRect(-130, -260 + y, 260, 260);
    X.fillStyle = '#7b5a38';
    X.fillRect(-130, y, 260, 260);
    X.fillStyle = '#fff';
    X.fillRect(-130, y - 1, 260, 2);
    for (let k = -3; k <= 3; k++) if (k) X.fillRect(-14, y - k * 22.7 - 0.7, 28, 1.4);
    X.restore();
    X.strokeStyle = '#ffd34d';
    X.lineWidth = 3.5;
    X.beginPath();
    X.moveTo(28, 66);
    X.lineTo(54, 66);
    X.lineTo(60, 73);
    X.moveTo(104, 66);
    X.lineTo(78, 66);
    X.lineTo(72, 73);
    X.stroke();
    // what to do next, in a few words
    let m = '';
    const { fly } = document.documentElement.dataset;
    if (o.gnd && sp < 3 && o.thr < 0.1)
      m = !fly ? 'Hold <kbd>W</kbd> for power' : fly === 'stick' ? 'Slide Power up, then pull the stick down' : 'Slide Power up';
    else if (o.gnd && sp < o.K.vs * 1.15) m = o.thr > 0.6 ? 'Keep it straight' : '';
    else if (o.gnd)
      m = !fly
        ? 'Pull up with <kbd>↓</kbd>'
        : fly === 'stick'
          ? 'Pull the stick down'
          : fly === 'toward'
            ? 'Tip the top edge toward you'
            : 'Tip the top edge away from you';
    else if (sp < o.K.vs * 1.08) m = '<b>Too slow.</b> Nose down, more power';
    else {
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
        m = `Runway ${best[0].n}: ${(best[3] / 1852).toFixed(1)} miles, heading ${String(br).padStart(3, '0')}`;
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
    key(k) {
      if (k === 'f') leave();
      else if (k === 'v') A.view = 1 - A.view;
      else return false;
      return true;
    },
    // go to a plane from anywhere
    fetch(k) {
      const o = L.find((q2) => q2.k === k);
      const [u, v, y] = o.home;
      o.p.set(u, gy(u, -v), -v);
      o.v.set(0, 0, 0);
      o.thr = 0;
      o.gnd = 1;
      o.q.setFromAxisAngle(V3(0, 1, 0), y);
      set(o);
      return o;
    },
  });
  return api;
}

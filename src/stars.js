// The real sky over Savannah: 5,044 catalogue stars with their own colours, the planets and the moon from their orbits, the Milky Way.
import * as THREE from 'three';
import { SKYU, U, b64 } from './world.js';
const { sin, cos, atan2, asin, sqrt, PI, max, min, abs, round, hypot, floor } = Math,
  R = PI / 180,
  LAT = 32.05 * R,
  LON = -81.1,
  C17 = cos(0.29671),
  S17 = sin(0.29671);
// a, e, i, mean longitude, longitude of perihelion, node, and their change each century (JPL, 1800 to 2050)
const EL = {
  Mercury: [
    0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 3.7e-7, 1.906e-5, -0.00594749, 149472.67411175,
    0.16047689, -0.12534081,
  ],
  Venus: [
    0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 3.9e-6, -4.107e-5, -0.0007889, 58517.81538729,
    0.00268329, -0.27769418,
  ],
  Earth: [
    1.00000261, 0.01671123, -1.531e-5, 100.46457166, 102.93768193, 0, 5.62e-6, -4.392e-5, -0.01294668, 35999.37244981, 0.32327364,
    0,
  ],
  Mars: [
    1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 1.847e-5, 7.882e-5, -0.00813131, 19140.30268499,
    0.44441088, -0.29257343,
  ],
  Jupiter: [
    5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -1.1607e-4, -1.3253e-4, -0.00183714, 3034.74612775,
    0.21252668, 0.20469106,
  ],
  Saturn: [
    9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -5.0991e-4, 0.00193609, 1222.49362201,
    -0.41897216, -0.28867794,
  ],
};
const LOOK = {
  Mercury: ['#e8d9c4', 0, 'low and shy'],
  Venus: ['#fff6df', -4.2, 'the brightest thing up there'],
  Mars: ['#ffab78', 0.6, 'a steady orange'],
  Jupiter: ['#fff0d6', -2.4, 'bright and steady'],
  Saturn: ['#f3dca8', 0.6, 'pale gold'],
};
const days = (y, m, d, h) => 367 * y - floor((7 * (y + floor((m + 9) / 12))) / 4) + floor((275 * m) / 9) + d - 730531.5 + h / 24;
function helio(k, T) {
  const E = EL[k],
    [a, e, I, L, w, O] = [0, 1, 2, 3, 4, 5].map((i) => E[i] + E[i + 6] * T),
    M = ((((L - w) % 360) + 540) % 360) - 180;
  let x = M * R;
  for (let i = 0; i < 8; i++) x -= (x - e * sin(x) - M * R) / (1 - e * cos(x));
  const X = a * (cos(x) - e),
    Y = a * sqrt(1 - e * e) * sin(x),
    p = (w - O) * R,
    o = O * R,
    i = I * R;
  return [
    (cos(p) * cos(o) - sin(p) * sin(o) * cos(i)) * X + (-sin(p) * cos(o) - cos(p) * sin(o) * cos(i)) * Y,
    (cos(p) * sin(o) + sin(p) * cos(o) * cos(i)) * X + (-sin(p) * sin(o) + cos(p) * cos(o) * cos(i)) * Y,
    sin(p) * sin(i) * X + cos(p) * sin(i) * Y,
  ];
}
const OB = 23.4366 * R,
  toEq = ([x, y, z]) => [x, y * cos(OB) - z * sin(OB), y * sin(OB) + z * cos(OB)];
function moonEcl(d) {
  const T = d / 36525,
    r = (a, b) => (a + b * T) * R,
    L = r(218.316, 481267.881),
    M = r(134.963, 477198.867),
    F = r(93.272, 483202.018),
    Dd = r(297.85, 445267.111),
    Ms = r(357.529, 35999.05);
  const l =
      L +
      R *
        (6.289 * sin(M) +
          1.274 * sin(2 * Dd - M) +
          0.658 * sin(2 * Dd) +
          0.214 * sin(2 * M) -
          0.186 * sin(Ms) -
          0.114 * sin(2 * F)),
    b = R * (5.128 * sin(F) + 0.281 * sin(M + F) + 0.278 * sin(M - F) + 0.173 * sin(2 * Dd - F));
  return [cos(b) * cos(l), cos(b) * sin(l), sin(b)];
}
export function nightSky({ scene, J, st, year = 2026 }) {
  const S = b64(J.s, Int16Array),
    n = S.length / 4,
    names = Object.keys(LOOK),
    N = n + names.length,
    p = new Float32Array(N * 3),
    c = new Float32Array(N * 3),
    m = new Float32Array(N);
  for (let i = 0; i < n; i++) {
    const ra = (S[i * 4] / 32767) * PI + PI,
      de = ((S[i * 4 + 1] / 32767) * PI) / 2,
      bv = S[i * 4 + 3] / 1000;
    p.set([cos(de) * cos(ra), cos(de) * sin(ra), sin(de)], i * 3);
    m[i] = S[i * 4 + 2] / 1000;
    // colour from the B-V index
    const t = min(1, max(0, (bv + 0.3) / 1.9));
    c.set([min(1, 0.68 + t * 0.62), 0.8 + 0.18 * (1 - abs(t - 0.35) * 1.7), max(0.42, 1.08 - t * 0.66)], i * 3);
  }
  names.forEach((k, i) => {
    const q = new THREE.Color(LOOK[k][0]);
    c.set([q.r, q.g, q.b], (n + i) * 3);
    m[n + i] = LOOK[k][1];
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('col', new THREE.BufferAttribute(c, 3));
  g.setAttribute('mag', new THREE.BufferAttribute(m, 1));
  const u = {
      rot: { value: new THREE.Matrix3() },
      sun: SKYU.sun,
      tCl: SKYU.tCl,
      storm: SKYU.storm,
      uTime: U.uTime,
      lim: { value: 5 },
      px: { value: 1 },
    },
    CL =
      'float cl(vec3 v){return v.y>.004?textureLod(tCl,vec2(atan(v.z,v.x)*.1591549+.5,sqrt(asin(min(v.y,1.))/1.5707963)),0.).a:0.;}';
  const pts = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: u,
      vertexShader: `attribute vec3 col;attribute float mag;uniform mat3 rot;uniform vec3 sun;uniform float storm,uTime,lim,px;uniform sampler2D tCl;varying vec3 vC;${CL}
      void main(){vec3 d=rot*position;gl_Position=projectionMatrix*modelViewMatrix*vec4(d*2400.,1.);
      float night=(1.-smoothstep(-.2,.02,normalize(sun).y)),up=max(d.y,0.);
      // the air takes the faint ones near the horizon, and the city's glow takes more
      float ext=.28/(up+.06),f=pow(10.,-.4*(mag+ext-1.)),lit=smoothstep(lim+.5,lim-.8,mag+ext*.5);
      float tw=1.+.35*sin(uTime*(7.+fract(mag*91.7)*9.)+mag*777.)*exp(-up*3.)*step(-50.,mag);
      float a=night*lit*(1.-cl(d))*(1.-storm)*smoothstep(-.005,.03,d.y);vC=col*a*tw*(1.3+4.2*pow(f,.55));
      gl_PointSize=px*clamp(1.7+2.2*pow(f,.32),2.1,8.5);if(a<.003)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader:
        'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*(smoothstep(1.,.0,r)*.55+pow(max(0.,1.-r),4.)*1.6),1.);}',
    }),
  );
  pts.frustumCulled = false;
  pts.renderOrder = -4;
  pts.userData.stay = 1;
  scene.add(pts);
  // the figures, drawn faintly when you ask for them
  const lp = [];
  for (const [, L] of J.c)
    for (const l of L)
      for (let i = 2; i < l.length; i += 2)
        for (const k of [i - 2, i]) {
          const a = l[k] * R,
            d = l[k + 1] * R;
          lp.push(cos(d) * cos(a), cos(d) * sin(a), sin(d));
        }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const lines = new THREE.LineSegments(
    lg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...u, a: { value: 0 } },
      vertexShader: `uniform mat3 rot;uniform vec3 sun;uniform sampler2D tCl;varying float v;${CL}void main(){vec3 d=rot*position;v=smoothstep(0.,.1,d.y)*smoothstep(0.,-.15,normalize(sun).y)*(1.-cl(d));gl_Position=projectionMatrix*modelViewMatrix*vec4(d*2400.,1.);}`,
      fragmentShader: 'uniform float a;varying float v;void main(){gl_FragColor=vec4(vec3(.35,.5,.8)*v*a,1.);}',
    }),
  );
  lines.frustumCulled = false;
  lines.renderOrder = -4;
  lines.userData.stay = 1;
  scene.add(lines);
  const E = {
    list: [],
    pts,
    lines,
    show: 0,
    moon: { alt: 0, lit: 0 },
  };
  let key = '';
  const M4 = u.rot.value;
  const dir = (q) => {
    const v = new THREE.Vector3(...q).normalize().applyMatrix3(M4);
    return v;
  };
  function set() {
    const k = `${st.month},${st.day},${round(st.hour * 60)}`;
    if (k === key) return;
    key = k;
    const dst = st.month > 3 && st.month < 11 ? 4 : 5,
      day = 15,
      d = days(year, st.month, day, st.hour + dst),
      T = d / 36525,
      // local sidereal time
      L = ((((280.46061837 + 360.98564736629 * d + LON) % 360) + 360) % 360) * R,
      cl = cos(L),
      sl = sin(L),
      sp = sin(LAT),
      cp = cos(LAT);
    // equator to east, north, up; then the game's own axes, turned 17 degrees
    const e = [-sl, cl, 0],
      nn = [-sp * cl, -sp * sl, cp],
      up = [cp * cl, cp * sl, sp],
      U1 = e.map((q, i) => q * C17 - nn[i] * S17),
      V1 = e.map((q, i) => q * S17 + nn[i] * C17);
    M4.set(U1[0], U1[1], U1[2], up[0], up[1], up[2], -V1[0], -V1[1], -V1[2]);
    const ea = helio('Earth', T),
      out = [];
    names.forEach((nm, i) => {
      const h = helio(nm, T),
        q = toEq([h[0] - ea[0], h[1] - ea[1], h[2] - ea[2]]),
        r = hypot(...q),
        v = q.map((z) => z / r);
      p.set(v, (n + i) * 3);
      if (nm === 'Mars') m[n + i] = -1.5 + 5 * Math.log10((hypot(...h) * r) / 0.56);
      out.push([nm, v]);
    });
    const mo = toEq(moonEcl(d));
    out.unshift(['The Moon', mo]);
    const su = toEq([-ea[0], -ea[1], -ea[2]]),
      sl2 = hypot(...su),
      el = (mo[0] * su[0] + mo[1] * su[1] + mo[2] * su[2]) / sl2;
    E.moon.lit = (1 - el) / 2;
    SKYU.uMn.value.copy(dir(mo));
    SKYU.uGp.value.copy(dir([-0.8676661, -0.1980764, 0.4559838]));
    SKYU.uGc.value.copy(dir([-0.0548756, -0.8734371, -0.483835]));
    E.moon.alt = asin(SKYU.uMn.value.y) / R;
    const W = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
    E.list = out.map(([nm, v]) => {
      const w = dir(v),
        // back from the game's axes to the compass
        x = w.x * C17 + -w.z * S17,
        y = -w.x * S17 + -w.z * C17;
      return [
        nm,
        asin(w.y) / R,
        'in the ' + W[((round(atan2(x, y) / (PI / 4)) % 8) + 8) % 8],
        nm === 'The Moon' ? round(E.moon.lit * 100) + '% lit' : LOOK[nm][2],
        w,
      ];
    });
    g.attributes.position.needsUpdate = true;
    g.attributes.mag.needsUpdate = true;
  }
  // where everything stands against the zodiac, as astrologers count it: degrees along the sun's path from the March equinox
  function zodiac() {
    const dst = st.month > 3 && st.month < 11 ? 4 : 5,
      d = days(year, st.month, 15, st.hour + dst),
      at = (nm, d) => {
        const T = d / 36525,
          pr = 1.397 * T;
        if (nm === 'Moon') {
          const m = moonEcl(d);
          return (atan2(m[1], m[0]) / R + 720) % 360;
        }
        const e = helio('Earth', T),
          h = nm === 'Sun' ? [0, 0] : helio(nm, T);
        return (atan2(h[1] - e[1], h[0] - e[0]) / R + pr + 720) % 360;
      },
      L = ['Sun', 'Moon', ...names].map((nm) => {
        const a = at(nm, d),
          b = at(nm, d + 0.5);
        return [nm, a, ((b - a + 540) % 360) - 180 < 0];
      }),
      // the point of the zodiac coming up over the marsh right now
      th = (280.46061837 + 360.98564736629 * d + LON) * R,
      as = atan2(cos(th), -(sin(th) * cos(OB) + Math.tan(LAT) * sin(OB))) / R;
    L.push(['Rising', (as + 720) % 360, false]);
    return L;
  }
  return Object.assign(E, {
    set,
    zodiac,
    step(dt, cam, P, pr) {
      set();
      const night = U.uNight.value > 0.02 || SKYU.sun.value.y < 0.02;
      pts.visible = night;
      pts.position.copy(cam.position);
      lines.position.copy(cam.position);
      lines.visible = night && E.show > 0.01;
      lines.material.uniforms.a.value = E.show;
      // downtown hides most of them; out at Tybee you get them all
      const d = hypot(P.x, P.z + 400) / 1000,
        lim = 4.2 + 2.2 * min(1, max(0, (d - 1.5) / 14)) - E.moon.lit * (E.moon.alt > 0 ? 0.6 : 0);
      u.lim.value += (lim - u.lim.value) * min(1, dt * 2);
      SKYU.uDark.value = max(0, (u.lim.value - 4.4) / 2);
      u.px.value = pr * max(0.8, innerHeight / 900);
    },
  });
}

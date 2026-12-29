// The title: slow film shots of the real city behind the name, petals in the air, a tune, and where you will wake up.
const { sin, cos, min, max, random, floor, PI } = Math,
  $ = (i) => document.getElementById(i),
  ease = (t) => t * t * (3 - 2 * t),
  lp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

// where you wake up: name, map position, hour to pick from, which way to look
export const STARTS = [
  { n: 'Monterey Square', at: [33.5, 42.6], yaw: -PI / 2 - 0.12, h: [17.2, 8.4, 18.6], home: 1 },
  { n: 'Forsyth Park', at: [-30, -219], yaw: 0.78, h: [17.6, 9.2, 19.3] },
  { n: 'River Street', at: [62, 1203], yaw: -1.5, h: [18.7, 20.4, 10.5] },
  { n: 'City Market', at: [-214, 986], yaw: -1.45, h: [19.4, 20.8, 12.3] },
  { n: 'the Cathedral', at: [205, 262], yaw: 2.3, h: [16.8, 8.1] },
  { n: 'Bluff Drive', at: [6462, -8826], yaw: 1.2, h: [18.6, 7.2, 9.5], south: 1 },
  { n: 'the Isle of Hope marina', at: [6394, -8700], yaw: 1.55, h: [18.3, 7.5], south: 1 },
  { n: 'Jalapeños', at: [4629, -8566], yaw: 0.3, h: [12.4, 18.2, 19.6], south: 1 },
  { n: 'Lake Mayer', at: [3076, -7727], yaw: 1.35, h: [7.6, 17.9], south: 1 },
  { n: 'Oglethorpe Mall', at: [118, -7753], yaw: 0.83, h: [11.2, 15.5], south: 1 },
  { n: 'Armstrong', at: [-1190, -11120], yaw: -2.2, road: 1, h: [10.2, 17.4], south: 1 },
];
export const pickStart = () => {
  let last = -1;
  try {
    last = +(localStorage.getItem('start') ?? -1);
  } catch {}
  let i;
  do i = floor(random() * STARTS.length);
  while (i === last);
  try {
    localStorage.setItem('start', i);
  } catch {}
  const s = STARTS[i];
  return { ...s, hour: s.h[floor(random() * s.h.length)], i };
};

export function title({ cam, gy, D, st, retime, P, snd, still, hh, lights, onPlay, saved, film }) {
  const F = D.fountain,
    fx = F[0],
    fz = -F[1],
    G = (x, z, h) => [x, gy(x, z) + h, z],
    // from, to, look from, look to, lens, hour, seconds
    // the film cuts between the two of them: the wedding that is all set up, and the weather on its way
    CALM = { s: 0, out: 0 },
    LOVE = { s: 0, out: 0, love: 1 },
    GALE = { s: 0.92, out: 0 },
    DARK = { s: 1, out: 1 },
    SHOTS = [
      {
        p: [G(fx + 3.4, fz + 27.5, 1.5), G(fx + 2.6, fz + 25.4, 1.6)],
        l: [G(fx + 1.6, fz + 14, 2.5), G(fx + 1.4, fz + 14, 2.5)],
        f: 50,
        h: 19.3,
        t: 13,
        w: LOVE,
      },
      {
        p: [
          [196, -8.4, -1282],
          [128, -7.6, -1290],
        ],
        l: [
          [60, -2, -1216],
          [18, -1, -1212],
        ],
        f: 40,
        h: 19.6,
        t: 14,
        w: GALE,
      },
      {
        p: [G(18.4, -37.3, 0.66), G(19.9, -36.7, 0.82)],
        l: [G(28.5, -35.9, 1.15), G(29.5, -36.1, 1.25)],
        f: 42,
        h: 17.7,
        t: 11,
        lamp: 1,
      },
      {
        p: [
          [70, 46, 210],
          [48, 52, 92],
        ],
        l: [
          [60, 6, -420],
          [70, 8, -520],
        ],
        f: 40,
        h: 18.6,
        t: 13,
        w: GALE,
      },
      {
        p: [G(fx + 0.5, fz + 47, 1.6), G(fx + 2, fz + 32, 2.4)],
        l: [G(fx + 4, fz, 5), G(fx + 4, fz, 4.6)],
        f: 40,
        h: 20.0,
        t: 13,
        w: LOVE,
      },
      { p: [G(-6, 24, 1.3), G(3, 21, 1.7)], l: [G(0, 0, 9), G(0, 0, 11)], f: 46, h: 21.4, t: 12, w: DARK },
    ],
    box = $('load'),
    blk = $('tBlk');
  let gale = 0,
    i = 0,
    t = 0,
    on = false,
    menu = false,
    start = pickStart(),
    sel = 0;
  const set = (k) => {
    i = k % SHOTS.length;
    t = 0;
    const s = SHOTS[i];
    P.x = s.l[0][0] * 0.6 + s.p[0][0] * 0.4;
    P.z = s.l[0][2] * 0.6 + s.p[0][2] * 0.4;
    P.y = gy(P.x, P.z);
    P.show = false;
    lights?.(s.lamp);
    film?.(s.w || CALM);
    gale = (s.w || CALM).s;
    box.classList.toggle('wed', !gale);
    retime(s.h, 4, 6);
  };
  const items = () => [...$('tM').querySelectorAll('button')];
  const focus = (k) => {
    const b = items();
    sel = (k + b.length) % b.length;
    b[sel].focus();
  };
  const label = () => {
    $('goS').textContent = saved?.() ? 'Continue the story' : 'Play the story';
    $('tW').innerHTML = `<b>${start.n[0].toUpperCase() + start.n.slice(1)}</b><span>${hh(start.hour)}</span>`;
  };
  function open() {
    if (menu) return;
    menu = true;
    born = performance.now();
    snd.start();
    box.classList.add('menu');
    $('tK').hidden = true;
    $('tM').hidden = false;
    label();
    focus(0);
  }
  const key = (e) => {
    if (!on || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!menu) {
      open();
      e.preventDefault();
      return;
    }
    if (/ArrowDown|ArrowRight|^s$|^d$/i.test(e.key)) focus(sel + 1);
    else if (/ArrowUp|ArrowLeft|^w$|^a$/i.test(e.key)) focus(sel - 1);
    else return;
    e.preventDefault();
  };
  // the tap that opened the menu lifts off on top of a button. That isn't a choice
  let born = 0;
  const go = (tour) => {
    if (!on || performance.now() - born < 350) return;
    on = false;
    removeEventListener('keydown', key, true);
    onPlay(start, tour);
  };
  $('go').onclick = () => go(false);
  $('goT').onclick = () => go(true);
  $('goF').onclick = () => go('plane');
  $('goS').onclick = () => {
    if (performance.now() - born < 350) return;
    start = { ...STARTS[0], hour: 15, i: 0 };
    go('story');
  };
  $('goW').onclick = () => {
    if (performance.now() - born < 350) return;
    start = pickStart();
    label();
  };
  box.addEventListener('pointerdown', () => on && !menu && open());
  addEventListener('pointermove', (e) => {
    if (!on) return;
    box.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
    box.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
  });

  // ---- petals and fireflies
  const c = $('tP'),
    g = c.getContext('2d'),
    N = innerWidth < 760 ? 26 : 54,
    B = Array.from({ length: N }, (_, k) => ({
      x: random(),
      y: random(),
      z: 0.35 + random() * 0.9,
      a: random() * 6.3,
      w: (random() - 0.5) * 1.6,
      s: random() * 6.3,
      k: k % 4 === 3 ? 1 : 0,
      c: ['#ff6fb4', '#ff9ccb', '#e83e8c', '#ffd3e6'][k % 4],
    }));
  // the storm as the satellites see it: arms winding in on a clear eye
  {
    const h = $('hur'),
      N2 = h.width,
      x = h.getContext('2d'),
      I = x.createImageData(N2, N2),
      hs = (a, b) => {
        const s = sin(a * 127.1 + b * 311.7) * 43758.5453;
        return s - floor(s);
      },
      vn = (a, b) => {
        const i = floor(a),
          j = floor(b),
          f = a - i,
          k = b - j,
          u = f * f * (3 - 2 * f),
          v = k * k * (3 - 2 * k);
        return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - v) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * v;
      },
      fb = (a, b) =>
        vn(a, b) * 0.5 + vn(a * 2.1 + 5, b * 2.1) * 0.28 + vn(a * 4.3, b * 4.3 + 9) * 0.15 + vn(a * 8.7 + 2, b * 8.7) * 0.07;
    for (let j = 0; j < N2; j++)
      for (let i = 0; i < N2; i++) {
        const X = (i + 0.5) / (N2 / 2) - 1,
          Y = 1 - (j + 0.5) / (N2 / 2),
          r = Math.hypot(X, Y);
        if (r > 1) continue;
        const L = Math.log(r + 0.02),
          a = Math.atan2(Y, X) + 2.5 * L,
          // the noise is stretched along the arms
          n = fb(cos(a) * 2.6 + 9 + L * 0.9, sin(a) * 2.6 + 4 - L * 0.7),
          n2 = fb(X * 13 + n * 3, Y * 13),
          arm = (0.5 + 0.5 * cos(2 * a + n * 3.2)) ** 1.3,
          fall = (1 - r) ** 0.85,
          core = Math.exp(-(((r - 0.11) / 0.1) ** 2)),
          eye = min(1, max(0, (r - 0.035) / 0.035));
        const d = min(1, max(0, (arm * 1.15 + n * 0.75 - 0.5) * fall * 1.5 + core * 0.9)) * eye,
          b = 0.74 + 0.42 * n2 + core * 0.1,
          k = (j * N2 + i) * 4,
          w = min(1, r * 1.5);
        I.data[k] = min(255, 246 * b);
        I.data[k + 1] = min(255, (240 - 30 * w) * b);
        I.data[k + 2] = min(255, (246 - 8 * w) * b);
        I.data[k + 3] = 255 * min(1, d * (0.95 + 0.5 * n2));
      }
    x.putImageData(I, 0, 0);
  }
  let last = 0,
    raf = 0;
  function petals(now) {
    raf = requestAnimationFrame(petals);
    const dt = min(0.05, (now - last) / 1000);
    last = now;
    const R = min(1.5, devicePixelRatio || 1),
      W = innerWidth * R,
      H = innerHeight * R;
    if (c.width !== floor(W) || c.height !== floor(H)) {
      c.width = W;
      c.height = H;
    }
    g.clearRect(0, 0, W, H);
    const T = now / 1000;
    for (const b of B) {
      if (b.k) {
        b.x += sin(T * 0.4 + b.s) * dt * 0.016;
        b.y += cos(T * 0.33 + b.s * 2) * dt * 0.014;
        const v = max(0, sin(T * 1.1 + b.s * 5)) ** 3,
          r = 2.1 * R * b.z,
          x = b.x * W,
          y = (0.45 + b.y * 0.5) * H,
          q = g.createRadialGradient(x, y, 0, x, y, r * 6);
        q.addColorStop(0, `rgba(255,236,150,${0.95 * v})`);
        q.addColorStop(0.2, `rgba(255,214,110,${0.5 * v})`);
        q.addColorStop(1, 'rgba(255,190,80,0)');
        g.fillStyle = q;
        g.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
        continue;
      }
      const q = gale * (0.7 + 0.5 * sin(T * 0.8 + b.s * 0.2));
      b.x += (0.018 + 0.016 * sin(T * 0.5 + b.s) + q * 0.62) * b.z * dt * 1.6;
      b.y += (0.034 + 0.016 * sin(T * 0.9 + b.s * 3) + q * 0.1) * b.z * dt;
      b.a += b.w * dt * (1 + q * 6);
      if (b.y > 1.05 || b.x > 1.06) {
        b.y = random() < 0.6 ? -0.05 : random();
        b.x = b.y < 0 ? random() : -0.05;
      }
      const s = 8.5 * R * b.z,
        f = cos(T * 1.7 * b.z + b.s);
      g.save();
      g.translate(b.x * W, b.y * H);
      g.rotate(b.a);
      g.scale(1, 0.35 + 0.65 * Math.abs(f));
      g.globalAlpha = 0.55 + 0.4 * min(1, b.z);
      g.fillStyle = b.c;
      g.beginPath();
      g.moveTo(0, s);
      g.bezierCurveTo(-s * 1.15, s * 0.3, -s * 0.8, -s, -s * 0.12, -s * 0.72);
      g.quadraticCurveTo(0, -s * 0.5, s * 0.12, -s * 0.72);
      g.bezierCurveTo(s * 0.8, -s, s * 1.15, s * 0.3, 0, s);
      g.fill();
      g.restore();
    }
  }
  if (!still) raf = requestAnimationFrame(petals);

  return {
    get on() {
      return on;
    },
    get music() {
      return menu;
    },
    shots: SHOTS,
    set,
    open,
    ready() {
      on = true;
      set(0);
      box.classList.add('live');
      $('tK').hidden = false;
      $('tL').hidden = true;
      addEventListener('keydown', key, true);
    },
    end() {
      cancelAnimationFrame(raf);
      P.show = true;
    },
    // place the camera for this moment of the film
    step(dt) {
      t += dt;
      let s = SHOTS[i];
      if (t > s.t) {
        set(i + 1);
        s = SHOTS[i];
      }
      const k = ease(min(1, t / s.t)) * 0.5 + (t / s.t) * 0.5,
        p = lp(s.p[0], s.p[1], k),
        l = lp(s.l[0], s.l[1], k);
      cam.position.set(p[0], p[1] + sin(t * 0.6) * 0.012, p[2]);
      if (cam.fov !== s.f) {
        cam.fov = s.f;
        cam.updateProjectionMatrix();
      }
      cam.lookAt(...l);
      blk.style.opacity = Math.max(1 - t / 0.9, 1 - (s.t - t) / 0.7, 0);
      return s;
    },
  };
}

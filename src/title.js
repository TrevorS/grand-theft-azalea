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

export function title({ cam, gy, D, st, retime, P, snd, still, hh, lights, onPlay }) {
  const F = D.fountain,
    fx = F[0],
    fz = -F[1],
    G = (x, z, h) => [x, gy(x, z) + h, z],
    // from, to, look from, look to, lens, hour, seconds
    SHOTS = [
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
        h: 20.05,
        t: 16,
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
        h: 18.75,
        t: 14,
      },
      {
        p: [G(fx + 0.5, fz + 47, 1.6), G(fx + 2, fz + 32, 2.4)],
        l: [G(fx + 4, fz, 5), G(fx + 4, fz, 4.6)],
        f: 40,
        h: 19.1,
        t: 13,
      },
      { p: [G(-6, 24, 1.3), G(3, 21, 1.7)], l: [G(0, 0, 9), G(0, 0, 11)], f: 46, h: 20.7, t: 12 },
    ],
    box = $('load'),
    blk = $('tBlk');
  let i = 0,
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
    retime(s.h, 4, 6);
  };
  const items = () => [...$('tM').querySelectorAll('button')];
  const focus = (k) => {
    const b = items();
    sel = (k + b.length) % b.length;
    b[sel].focus();
  };
  const label = () => {
    $('tW').innerHTML = `<b>${start.n[0].toUpperCase() + start.n.slice(1)}</b><span>${hh(start.hour)}</span>`;
  };
  function open() {
    if (menu) return;
    menu = true;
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
  const go = (tour) => {
    if (!on) return;
    on = false;
    removeEventListener('keydown', key, true);
    onPlay(start, tour);
  };
  $('go').onclick = () => go(false);
  $('goT').onclick = () => go(true);
  $('goW').onclick = () => {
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
      b.x += (0.018 + 0.016 * sin(T * 0.5 + b.s)) * b.z * dt * 1.6;
      b.y += (0.034 + 0.016 * sin(T * 0.9 + b.s * 3)) * b.z * dt;
      b.a += b.w * dt;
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

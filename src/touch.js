// Controls for thumbs. The left thumb moves: put it down anywhere on that side and a stick appears under it. The right
// thumb has the buttons for whatever you are doing, and dragging anywhere else looks around. Two fingers zoom.
import { rumble } from './feel.js';

const { min, max, abs, hypot, sign } = Math,
  cl = (x, a = -1, b = 1) => min(b, max(a, x)),
  KEY = 'gta-touch',
  STEER = [
    ['slide', 'Slide'],
    ['arrows', 'Arrows'],
  ];
const ICON = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  left: '<path d="M15 5l-8 7 8 7z" fill="currentColor"/>',
  right: '<path d="M9 5l8 7-8 7z" fill="currentColor"/>',
};
const svg = (k) =>
  `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

// what the right thumb gets: id, words, size, how far from the right and from the bottom
const PADS = {
  walk: [
    ['jump', 'Jump', 84, 18, 18],
    ['view', 'View', 58, 116, 14],
    ['call', 'Call car', 64, 30, 116],
  ],
  car: [
    ['gas', 'Gas', [84, 124], 14, 14],
    ['brake', 'Brake', [84, 92], 108, 14],
    ['hand', 'Drift', 62, 119, 118],
    ['out', 'Get out', 60, 26, 150],
    ['horn', 'Horn', 54, 204, 14],
    ['view', 'View', 54, 204, 76],
  ],
  drone: [
    ['up', 'Up', 76, 18, 104],
    ['dn', 'Down', 76, 18, 18],
    ['fast', 'Fast', 62, 108, 18],
    ['snap', 'Photo', 62, 108, 90],
    ['land', 'Land', 58, 184, 18],
  ],
  plane: [
    ['lever', 'Power', [66, 168], 16, 16],
    ['wheel', 'Brake', 70, 98, 16],
    ['view', 'View', 56, 105, 98],
    ['out', 'Get out', 58, 180, 16],
  ],
};
const UP = { car: { horn: [122, 194], view: [28, 224] }, drone: { land: [110, 164] }, plane: { out: [106, 166] } };
const TIPS = {
  walk: ['Slide to walk.<br>Push to the rim to run', 'Drag to look around'],
  car: ['Slide to steer', 'Drag to look around'],
  drone: ['Slide to fly', 'Drag to aim'],
  plane: ['Pull down to climb.<br>Left and right to bank', 'Drag to look around'],
};

export function touchUI({ $, I, act, st, P, C, toast, AU, PL, PLAY, DR, home, still }) {
  let S = { steer: 'slide', tilt: 0, flip: 0, gyro: 0, shake: 0, loud: 0, left: 0, auto: 0, look: 1, seen: {} };
  try {
    S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {}
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch {}
  };
  document.body.classList.add('tc');
  const root = document.createElement('div');
  root.id = 'tc';
  root.hidden = true;
  root.innerHTML = `<div id="tcZ" aria-label="Move"></div><div id="tcS"><i></i></div><div id="tcA"></div><div id="tcP"></div>
    <div id="tcM"><button data-m="phone" aria-label="Phone">${svg('phone')}</button><button data-m="menu" aria-label="Menu" aria-expanded="false">${svg('menu')}</button></div>
    <div id="tcH" hidden><span></span><span></span></div>`;
  const sheet = document.createElement('div');
  sheet.id = 'tcX';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', 'Menu');
  document.body.append(root, sheet);
  const Z = root.querySelector('#tcZ'),
    K = root.querySelector('#tcS'),
    KN = K.firstElementChild,
    pads = root.querySelector('#tcP'),
    arrows = root.querySelector('#tcA'),
    tips = root.querySelector('#tcH');
  const down = {}, // what is being held
    buzz = (n = 8) => {
      if (!still && rumble.on) navigator.vibrate?.(n);
    },
    // An iPhone ticks only when a finger taps a real switch, so each button you tap is one
    ticks = !navigator.vibrate && 'switch' in HTMLInputElement.prototype;
  let mode = '',
    steer = 0,
    gas = 0,
    lever = 0,
    tT = 0;

  // ---- the stick
  const R = 56,
    stick = { id: null, x: 0, y: 0, ox: 0, oy: 0, rim: 0 };
  const showStick = (x, y) => {
    K.style.left = x + 'px';
    K.style.top = y + 'px';
  };
  const rest = () => {
    stick.id = null;
    stick.x = stick.y = stick.rim = 0;
    KN.style.transform = '';
    K.className = '';
    K.style.left = K.style.top = '';
  };
  Z.addEventListener('pointerdown', (e) => {
    if (stick.id != null) return;
    e.preventDefault();
    stick.id = e.pointerId;
    Z.setPointerCapture(e.pointerId);
    const w = innerWidth,
      h = innerHeight;
    stick.ox = cl(e.clientX, R + 12, w - R - 12);
    stick.oy = cl(e.clientY, R + 12, h - R - 12);
    showStick(stick.ox, stick.oy);
    K.className = 'on';
    move(e);
    seen();
  });
  const move = (e) => {
    if (e.pointerId !== stick.id) return;
    let x = (e.clientX - stick.ox) / R,
      y = (e.clientY - stick.oy) / R;
    const l = hypot(x, y);
    // drag well past the rim and the stick comes with you, so your thumb never runs out of room
    if (l > 1.55) {
      const k = (l - 1.55) / l;
      stick.ox += x * k * R;
      stick.oy += y * k * R;
      x -= x * k;
      y -= y * k;
      showStick(stick.ox, stick.oy);
    }
    const m = hypot(x, y),
      c = m > 1 ? 1 / m : 1,
      rim = m > 1.12 ? 1 : 0;
    if (rim && !stick.rim && mode === 'walk') buzz();
    stick.rim = rim;
    K.classList.toggle('run', !!rim && mode === 'walk');
    stick.x = x * c;
    stick.y = y * c;
    KN.style.transform = `translate(${stick.x * R * 0.62}px,${mode === 'car' ? 0 : stick.y * R * 0.62}px)`;
  };
  Z.addEventListener('pointermove', move);
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
    Z.addEventListener(k, (e) => e.pointerId === stick.id && rest());

  // ---- buttons
  const tap = {
    jump: () => act('space'),
    view: () => act('v'),
    call: () => act('z'),
    out: () => act('f'),
    land: () => act('f'),
    horn: () => act('g'),
    snap: () => act('p'),
    fast: (b) => {
      down.fast = !down.fast;
      b.setAttribute('aria-pressed', down.fast);
    },
  };
  const press = (b, id) => {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      b.setPointerCapture(e.pointerId);
      b.classList.add('on');
      buzz();
      seen();
      if (id === 'lever') return slide(e);
      if (tap[id]) tap[id](b);
      else down[id] = 1;
    });
    const slide = (e) => {
      const r = b.getBoundingClientRect();
      lever = cl((r.bottom - 26 - e.clientY) / (r.height - 52), 0, 1);
      b.style.setProperty('--v', lever);
    };
    if (id === 'lever') b.addEventListener('pointermove', (e) => b.hasPointerCapture(e.pointerId) && slide(e));
    const up = () => {
      b.classList.remove('on');
      if (!tap[id] && id !== 'lever') down[id] = 0;
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  const build = () => {
    pads.innerHTML = arrows.innerHTML = '';
    for (const k in down) down[k] = 0;
    rest();
    for (let [id, t, s, r, b] of PADS[mode] || []) {
      if (id === 'gas' && S.auto) continue;
      // no room beside the pedals on an upright phone, so the small ones go above
      if (innerWidth < 560 && UP[mode]?.[id]) [r, b] = UP[mode][id];
      const [w, h] = Array.isArray(s) ? s : [s, s],
        sw = ticks && rumble.on && !!tap[id],
        q = document.createElement(sw ? 'label' : 'button');
      if (sw) q.setAttribute('role', 'button');
      q.className = 't-' + id;
      q.style.cssText = `width:${w}px;height:${h}px;${S.left ? 'left' : 'right'}:${r}px;bottom:${b}px`;
      q.innerHTML =
        id === 'lever'
          ? `<i></i><span>${t}</span>`
          : `<span>${t}</span>${sw ? '<input type="checkbox" switch tabindex="-1" aria-hidden="true">' : ''}`;
      press(q, id);
      pads.append(q);
    }
    if (mode === 'car' && S.steer === 'arrows' && !tilting())
      for (const [id, k] of [
        ['l', 'left'],
        ['r', 'right'],
      ]) {
        const q = document.createElement('button');
        q.setAttribute('aria-label', 'Steer ' + k);
        q.innerHTML = svg(k);
        press(q, id);
        arrows.append(q);
      }
    root.dataset.mode = mode;
    document.documentElement.dataset.fly = tilting() ? (S.flip ? 'away' : 'toward') : 'stick';
    root.dataset.steer = mode === 'car' && tilting() ? 'tilt' : S.steer;
    root.classList.toggle('mir', !!S.left);
    lever = PL()?.on?.thr || 0;
    pads.querySelector('.t-lever')?.style.setProperty('--v', lever);
    // the first time you do each thing, say what the thumbs do
    if (!S.seen[mode] && TIPS[mode]) {
      const [a, b] = tips.children;
      a.innerHTML =
        tilting() && mode === 'car'
          ? 'Turn the phone like a wheel'
          : tilting() && mode === 'plane'
            ? `Tilt to bank.<br>Top edge ${S.flip ? 'away' : 'toward you'} to climb`
            : mode === 'car' && S.steer === 'arrows'
              ? 'Arrows steer'
              : TIPS[mode][0];
      b.innerHTML = TIPS[mode][1];
      tips.hidden = false;
      tT = 7;
    } else tips.hidden = true;
  };
  const seen = () => {
    if (tips.hidden) return;
    tT = min(tT, 1.2);
    if (!S.seen[mode]) {
      S.seen[mode] = 1;
      save();
    }
  };

  // ---- which way the phone is held, as the way up seen from the screen: right, up, and out toward you
  const G = { on: 0, t: 0, x: 0, y: 1, z: 0, p0: null, yaw: null, pit: null, dy: 0, dp: 0 },
    RAD = Math.PI / 180;
  const tilting = () => !!S.tilt && G.on && performance.now() - G.t < 900;
  const onHold = (e) => {
    if (e.beta == null) return;
    const a = (e.alpha || 0) * RAD,
      b = e.beta * RAD,
      g = e.gamma * RAD,
      k = (screen.orientation?.angle ?? window.orientation ?? 0) * RAD,
      [ca, sa, cb, sb, cg, sg] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(g), Math.sin(g)],
      ux = -cb * sg,
      uy = sb,
      uz = cb * cg,
      x = ux * Math.cos(k) - uy * Math.sin(k),
      y = ux * Math.sin(k) + uy * Math.cos(k),
      f = G.t && performance.now() - G.t < 400 ? 0.35 : 1;
    const first = !tilting();
    G.x += (x - G.x) * f;
    G.y += (y - G.y) * f;
    G.z += (uz - G.z) * f;
    G.t = performance.now();
    G.on = 1;
    if (S.tilt && first) build();
    // where the back of the phone points, for looking around with it
    const wx = -(ca * sg + sa * sb * cg),
      wy = -(sa * sg - ca * sb * cg),
      yaw = Math.atan2(-wx, wy),
      pit = Math.asin(cl(-uz));
    if (G.yaw != null) {
      let d = yaw - G.yaw;
      d -= Math.round(d / 6.2831853) * 6.2831853;
      if (abs(d) < 0.6) {
        G.dy += d;
        G.dp += pit - G.pit;
      }
    }
    G.yaw = yaw;
    G.pit = pit;
  };
  // a good shake: two hard changes of direction close together
  let sh = [];
  const onShake = (e) => {
    const v = e.acceleration;
    if (!v || v.x == null) return;
    const m = hypot(v.x, v.y, v.z),
      n = performance.now();
    if (m < 17) return;
    if (!sh.length || n - sh[sh.length - 1] > 110) sh.push(n);
    sh = sh.filter((q) => n - q < 900);
    if (sh.length < 3 || root.hidden) return;
    sh = [];
    buzz(30);
    act(P.car ? 'r' : 'z');
  };
  const wants = () => S.tilt || S.gyro || S.shake;
  // Safari only hands over the sensors when it is asked from a tap
  const sensors = async () => {
    const off = () => {
      removeEventListener('deviceorientation', onHold);
      removeEventListener('devicemotion', onShake);
      G.yaw = null;
    };
    if (!wants()) {
      off();
      G.on = 0;
      return true;
    }
    try {
      const O = window.DeviceOrientationEvent,
        M = window.DeviceMotionEvent;
      if (!O) throw 0;
      if (!G.on && O.requestPermission && (await O.requestPermission()) !== 'granted') throw 0;
      if (S.shake && M?.requestPermission && (await M.requestPermission()) !== 'granted') throw 0;
      off();
      if (S.tilt || S.gyro) addEventListener('deviceorientation', onHold);
      if (S.shake) addEventListener('devicemotion', onShake);
      if (S.tilt || S.gyro)
        setTimeout(() => {
          if (!G.on) toast('This phone isn’t sharing how it’s held with this page');
        }, 1600);
      return true;
    } catch {
      off();
      G.on = 0;
      S.tilt = S.gyro = S.shake = 0;
      save();
      toast('Motion is switched off for this page. In Safari, reload and tap Allow');
      return false;
    }
  };
  // hold it how you like: that becomes straight and level
  const level = () => {
    G.p0 = null;
  };
  if (wants()) addEventListener('pointerup', () => sensors().then(build), { once: true });

  // ---- stay awake while playing, and be heard on silent if that is what you want
  let lock = null;
  const awake = async () => {
    if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
    try {
      lock = await navigator.wakeLock?.request('screen');
    } catch {}
  };
  addEventListener('pointerup', awake);
  document.addEventListener('visibilitychange', awake);
  const loud = () => {
    try {
      if (navigator.audioSession) navigator.audioSession.type = S.loud ? 'playback' : 'ambient';
    } catch {}
  };
  loud();
  // a photo goes to the share sheet, where Messages and Photos are, instead of a download
  document.addEventListener('click', async (e) => {
    const a = e.target.closest?.('a[download]');
    if (!a || !a.href.startsWith('blob:') || !navigator.canShare) return;
    e.preventDefault();
    try {
      const b = await (await fetch(a.href)).blob(),
        f = new File([b], a.download || 'savannah.png', { type: b.type });
      if (!navigator.canShare({ files: [f] })) throw 0;
      await navigator.share({ files: [f] });
    } catch (x) {
      if (x?.name !== 'AbortError') open(a.href);
    }
  });

  // ---- keeping it on the home screen
  let offer = null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    offer = e;
  });
  const alone = () => navigator.standalone || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches;
  const install = () => {
    if (offer) {
      offer.prompt();
      offer = null;
      return close();
    }
    const ios = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
    sheet.className = 'set';
    sheet.innerHTML = `<div class="p"><h2>Add to Home Screen</h2>${
      ios
        ? '<p>1. Tap the Share button in Safari.</p><p>2. Scroll down and pick <b>Add to Home Screen</b>.</p><p>3. Open it from the new icon. It fills the whole screen.</p>'
        : '<p>Open your browser’s menu and pick <b>Add to Home screen</b> or <b>Install</b>.</p>'
    }<button class="done">Done</button></div>`;
    sheet.onclick = (e) => (e.target === sheet || e.target.closest('.done')) && close();
  };

  // ---- the menu
  const close = () => {
    sheet.hidden = true;
    root.querySelector('[data-m=menu]').setAttribute('aria-expanded', false);
  };
  const ITEMS = () => {
    const car = !!P.car,
      s = st.mode === 'street';
    return [
      ['Map', () => act('m'), st.mode !== 'drone'],
      ['GPS', () => act('n'), s],
      [AU()?.on ? 'Stop self-driving' : car ? 'Self-drive' : 'Call my car', () => act('z'), s],
      ['Skip ahead', () => act('k'), s && car],
      ['Next station', () => act('r'), s],
      ['City guide', () => act('b'), s],
      ['Drone', () => act('x'), s],
      ['Sky view', () => $('bSky').click(), s],
      [S.tilt ? 'Tilt: on' : 'Tilt: off', () => ((S.tilt = +!S.tilt), save(), sensors().then(build)), true],
      ['Take a photo', () => act('p'), s && !car],
      ['Weather and time', () => $('bMenu').click(), s],
      ['Sound', () => $('bSnd').click(), true],
      [
        'Full screen',
        () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()),
        !!document.fullscreenEnabled,
      ],
      ['Add to Home Screen', () => install(), home && !alone()],
      ['Controls', () => controls(), true],
    ].filter((q) => q[2]);
  };
  const menu = () => {
    const L = ITEMS();
    sheet.className = '';
    sheet.innerHTML = `<div class="g">${L.map((q, i) => `<button data-i="${i}">${q[0]}</button>`).join('')}</div>`;
    sheet.hidden = false;
    root.querySelector('[data-m=menu]').setAttribute('aria-expanded', true);
    sheet.onclick = (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return e.target === sheet && close();
      const f = L[b.dataset.i];
      if (!/^(Controls|Add to)/.test(f[0])) close();
      f[1]();
    };
  };
  const row = (t, k, L) =>
    `<div class="r" role="group" aria-label="${t}"><b>${t}</b><div>${L.map(([v, n]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${String(k === 'rumble' ? +rumble.on : S[k]) === String(v)}">${n}</button>`).join('')}</div></div>`;
  const controls = () => {
    sheet.className = 'set';
    sheet.hidden = false;
    const yn = [
      [0, 'Off'],
      [1, 'On'],
    ];
    sheet.innerHTML = `<div class="p"><h2>Controls</h2>${row('Tilt to drive and fly', 'tilt', yn)}${
      S.tilt
        ? row('Climb when the top edge comes', 'flip', [
            [0, 'Toward me'],
            [1, 'Away'],
          ])
        : row('Steering', 'steer', STEER)
    }${row('Look by moving the phone', 'gyro', yn)}${row('Shake for car or radio', 'shake', yn)}${row(navigator.vibrate ? 'Vibration' : 'Rumble', 'rumble', yn)}${row(
      'Gas pedal',
      'auto',
      [
        [0, 'I press it'],
        [1, 'Automatic'],
      ],
    )}${row('Buttons', 'left', [
      [0, 'On the right'],
      [1, 'On the left'],
    ])}${row('Look speed', 'look', [
      [0.6, 'Slow'],
      [1, 'Normal'],
      [1.6, 'Fast'],
    ])}${navigator.audioSession ? row('Sound when on silent', 'loud', yn) : ''}<button class="done">Done</button></div>`;
    sheet.onclick = async (e) => {
      if (e.target === sheet || e.target.closest('.done')) return close();
      const b = e.target.closest('[data-k]');
      if (!b) return;
      const { k, v } = b.dataset;
      if (k === 'rumble') rumble.set(+v);
      else S[k] = k === 'steer' ? v : +v;
      if (/tilt|gyro|shake/.test(k)) await sensors();
      if (k === 'loud') loud();
      level();
      save();
      build();
      controls();
    };
  };
  root.querySelector('#tcM').addEventListener('click', (e) => {
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (m === 'phone') act('i');
    else if (m === 'menu') sheet.hidden ? menu() : close();
  });
  // ---- two fingers on the view: zoom
  const cv = $('c'),
    F = new Map();
  let gap = 0;
  cv.addEventListener('pointerdown', (e) => {
    F.set(e.pointerId, [e.clientX, e.clientY]);
    if (F.size === 2) {
      const [a, b] = [...F.values()];
      gap = hypot(a[0] - b[0], a[1] - b[1]);
      I.drag = null;
    }
    if (!sheet.hidden) close();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!F.has(e.pointerId)) return;
    F.set(e.pointerId, [e.clientX, e.clientY]);
    if (F.size !== 2 || !gap) return;
    const [a, b] = [...F.values()],
      g = hypot(a[0] - b[0], a[1] - b[1]);
    if (st.mode === 'drone') DR()?.zoom((gap - g) * 0.004);
    else if (st.mode === 'street') C.d = cl((C.d * gap) / max(20, g), 2.4, 11);
    gap = g;
  });
  for (const k of ['pointerup', 'pointercancel'])
    addEventListener(k, (e) => {
      if (F.delete(e.pointerId)) gap = 0;
    });
  // keep Safari from treating play as reading: no page zoom, no text selection, no callouts
  for (const k of ['gesturestart', 'gesturechange']) addEventListener(k, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  cv.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  let pollT = 0;
  addEventListener('resize', () => mode && build());
  return {
    S,
    get look() {
      return S.look;
    },
    // is there anything on top that needs the thumbs more
    step(dt) {
      const m =
        st.mode === 'plane' ? 'plane' : st.mode === 'drone' ? 'drone' : st.mode === 'street' ? (P.car ? 'car' : 'walk') : '';
      if (m !== mode) {
        mode = m;
        level();
        steer = gas = 0;
        build();
      }
      if ((pollT -= dt) < 0) {
        pollT = 0.12;
        const busy = !st.hud || !m || !$('map').hidden || !$('guide').hidden || PLAY()?.S.photo || !$('dock').hidden;
        root.hidden = busy;
        document.body.classList.toggle('tcSky', st.mode === 'sky');
        const big = $('ph').classList.contains('on') || $('ph').classList.contains('open');
        root.classList.toggle('ph', big);
        if (busy && stick.id != null) rest();
        if (tT > 0 && (tT -= 0.12) <= 0) {
          tips.hidden = true;
          S.seen[mode] = 1;
          save();
        }
      }
      if (root.hidden) {
        I.sx = I.sy = 0;
        return;
      }
      const Q = I.pads;
      if (root.hidden) G.dy = G.dp = 0;
      if (m === 'car') {
        const auto = AU()?.on;
        let want = 0;
        if (S.steer === 'arrows' && !tilting()) want = (down.r ? 1 : 0) - (down.l ? 1 : 0);
        else if (tilting()) {
          // the phone is the wheel: 28 degrees is full lock, and a little either side of straight is straight
          const v = auto ? 0 : Math.asin(cl(-G.x)) / RAD / 28;
          want = abs(v) < 0.06 ? 0 : cl(v - sign(v) * 0.06) * (0.55 + 0.45 * min(1, abs(v)));
        } else want = sign(stick.x) * abs(stick.x) ** 1.5;
        // buttons are all or nothing, so ease them into the wheel
        const k = S.steer === 'arrows' && !tilting() ? (want ? 4.2 : 7) : 14;
        steer += cl(want - steer, -k * dt, k * dt);
        if (abs(steer) < 0.004) steer = 0;
        const g = down.brake ? -1 : down.gas ? 1 : S.auto && !auto ? 0.8 : 0;
        gas += cl(g - gas, -9 * dt, 6 * dt);
        if (abs(gas) < 0.01) gas = 0;
        I.sx = steer;
        I.sy = gas;
        down.hand ? (Q.space = 1) : delete Q.space;
        delete Q.Shift;
      } else {
        I.sx = stick.x;
        I.sy = -stick.y;
        if (S.gyro && G.on && m !== 'plane') {
          C.yaw += G.dy;
          C.pit = cl(C.pit - G.dp, -1.35, 1.15);
          if (abs(G.dy) + abs(G.dp) > 0.002) C.idle = 0;
        }
        if (m === 'walk') stick.rim ? (Q.Shift = 1) : delete Q.Shift;
        if (m === 'drone') {
          down.up ? (Q.q = 1) : delete Q.q;
          down.dn ? (Q.e = 1) : delete Q.e;
          down.fast ? (Q.Shift = 1) : delete Q.Shift;
        }
        if (m === 'plane' && tilting() && stick.id == null) {
          const p = Math.asin(cl(G.z)) / RAD;
          // however it is being held on the runway is level
          const o = PL()?.on;
          G.p0 ??= p;
          if (o?.gnd && (o.v?.length?.() || 0) < 14) G.p0 += (cl(p, -10, 70) - G.p0) * min(1, dt * 2.5);
          // the wings follow the phone and level off with it, rather than rolling for as long as it leans
          const r = Math.asin(cl(-G.x)) * 1.7,
            n = (p - G.p0) * RAD * (S.flip ? 1 : -1),
            e = abs(n) < 0.03 ? 0 : cl((n - sign(n) * 0.03) * 1.15, -0.6, 0.5),
            q = o?.q;
          if (q) {
            const bank = Math.atan2(2 * (q.x * q.y + q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z)),
              nose = Math.asin(cl(2 * (q.y * q.z - q.w * q.x)));
            I.sx = o.gnd ? cl(r) : cl((cl(abs(r) < 0.05 ? 0 : r, -1.2, 1.2) - bank) * 1.8);
            I.sy = o.gnd ? -cl(e * 2.5) : -cl((e - nose) * 2.6);
          }
        }
        if (m === 'plane') {
          const v = cl((lever - (PL()?.on?.thr || 0)) * 9);
          Q.up = max(0, v);
          Q.down = max(0, -v);
          Q.brake = down.wheel ? 1 : 0;
        }
      }
      G.dy = G.dp = 0;
    },
    G,
    sensors,
    menu,
    controls,
    build,
    down,
    stick,
  };
}

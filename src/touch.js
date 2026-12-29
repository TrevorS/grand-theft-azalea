// Controls for thumbs. The bottom left corner steers: a wheel in the car, a stick everywhere else. The bottom right has
// the few buttons for whatever you are doing. Everything else on the screen looks around. Two fingers zoom.
import { rumble } from './feel.js';
import { icon, WHEEL, CLOCK, JAR, needle } from './knobs.js';

const { min, max, abs, hypot, sign, round } = Math,
  cl = (x, a = -1, b = 1) => min(b, max(a, x)),
  KEY = 'gta-touch',
  STEER = [
    ['slide', 'Wheel'],
    ['arrows', 'Arrows'],
  ];
// what the right thumb gets: id, name, size, how far from the right and from the bottom, all in points on the biggest
// phone and scaled down from there. An L puts it on the steering side
const PADS = {
  walk: [
    ['jump', 'Jump', 64, 14, 12],
    ['tea', 'Sweet tea', 52, 88, 12],
    ['call', 'Call your car', 46, 23, 88],
    ['view', 'Camera', 46, 91, 76],
  ],
  tea: [
    ['squirt', 'Squirt', [84, 104], 14, 12],
    ['away', 'Put it away', 46, 110, 12],
    ['jump', 'Jump', 46, 110, 68],
  ],
  car: [
    ['gas', 'Gas', [60, 106], 14, 8],
    ['brake', 'Brake', [76, 68], 82, 8],
    ['out', 'Get out', 44, 22, 126],
    ['view', 'Camera', 44, 74, 126],
    ['auto', 'Self-drive', 44, 126, 126],
    ['hand', 'Handbrake', 44, 126, 80],
    ['tilt', 'Tilt', 40, 14, 152, 'L'],
  ],
  drone: [
    ['up', 'Up', 58, 14, 78],
    ['dn', 'Down', 58, 14, 12],
    ['snap', 'Photo', 50, 82, 70],
    ['fast', 'Fast', 46, 84, 14],
    ['land', 'Land', 46, 138, 14],
  ],
  plane: [
    ['lever', 'Power', [58, 170], 12, 8],
    ['wheel', 'Brakes', 48, 80, 8],
    ['view', 'Camera', 46, 81, 64],
    ['flaps', 'Flaps', 46, 81, 118],
    ['gear', 'Wheels', 46, 135, 64],
    ['out', 'Get out', 46, 135, 8],
    ['tilt', 'Tilt', 40, 14, 150, 'L'],
  ],
};
const TIPS = {
  walk: 'Push the stick to the rim to run. Drag anywhere else to look',
  tea: 'Hold the jar to squirt. Slide your thumb to aim',
  car: 'Slide on the wheel to steer. Tap the middle for the horn',
  drone: 'The stick flies. Drag anywhere else to aim',
  plane: 'Push the power up. Pull the stick down to climb',
};

export function touchUI({ $, I, act, st, P, C, toast, AU, PL, PLAY, DR, home, still, TEA, top, back, face }) {
  let S = { steer: 'slide', tilt: 0, flip: 0, sens: 1, gyro: 0, shake: 0, loud: 0, left: 0, auto: 0, look: 1, seen: {} };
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
  root.innerHTML = `<div id="tcZ" aria-label="Move"></div><div id="tcS"><i></i></div><div id="tcW">${WHEEL}</div><div id="tcD">${CLOCK}</div><div id="tcA"></div><div id="tcP"></div>
    <div id="tcM"><button data-m="phone" aria-label="Phone">${icon('phone')}</button><button data-m="menu" aria-label="Menu" aria-expanded="false">${icon('menu')}</button></div>
    <div id="tcH" hidden></div>`;
  const shut = document.createElement('button');
  shut.id = 'tcC';
  shut.hidden = true;
  shut.setAttribute('aria-label', 'Close');
  shut.innerHTML = icon('x');
  const sheet = document.createElement('div');
  sheet.id = 'tcX';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', 'Menu');
  document.body.append(root, sheet, shut);
  const DE = document.documentElement;
  let sc = 1;
  const fit = () => {
    sc = cl(min(innerWidth, innerHeight) / 440, 0.74, 1);
    DE.style.setProperty('--s', sc.toFixed(3));
  };
  fit();
  const Z = root.querySelector('#tcZ'),
    K = root.querySelector('#tcS'),
    KN = K.firstElementChild,
    W = root.querySelector('#tcW'),
    WT = W.querySelector('#kT'),
    dial = root.querySelector('#tcD'),
    dN = dial.querySelector('#kN'),
    dA = dial.querySelector('#kA'),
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
    tT = 0,
    jar = null,
    lvl = -1,
    mph = -1;
  const P_ICON = {
    jump: 1,
    tea: 1,
    away: 1,
    call: 1,
    view: 1,
    out: 1,
    auto: 1,
    hand: 1,
    tilt: 1,
    up: 1,
    dn: 1,
    snap: 1,
    fast: 1,
    land: 1,
    wheel: 1,
    flaps: 1,
    gear: 1,
  };

  // ---- the stick, and the wheel that takes its place in a car
  const stick = { id: null, x: 0, y: 0, ox: 0, oy: 0, rim: 0, t: 0, far: 0 };
  let R = 46;
  const rest = () => {
    stick.id = null;
    stick.x = stick.y = stick.rim = 0;
    KN.style.transform = '';
    K.className = '';
    W.classList.remove('on');
  };
  Z.addEventListener('pointerdown', (e) => {
    if (stick.id != null) return;
    e.preventDefault();
    stick.id = e.pointerId;
    Z.setPointerCapture(e.pointerId);
    const b = K.getBoundingClientRect();
    R = 46 * sc;
    if (mode === 'car') {
      R = 62 * sc;
      stick.ox = e.clientX;
    } else {
      stick.ox = b.left + b.width / 2;
      stick.oy = b.top + b.height / 2;
    }
    stick.t = performance.now();
    stick.far = 0;
    stick.sx = e.clientX;
    K.className = 'on';
    W.classList.add('on');
    const w = W.getBoundingClientRect();
    stick.hub = hypot(e.clientX - w.left - w.width / 2, e.clientY - w.top - w.height / 2) < w.width * 0.19;
    move(e);
    seen();
  });
  const move = (e) => {
    if (e.pointerId !== stick.id) return;
    const x = (e.clientX - stick.ox) / R,
      y = mode === 'car' ? 0 : (e.clientY - stick.oy) / R,
      m = hypot(x, y),
      c = m > 1 ? 1 / m : 1,
      rim = m > 1.02 ? 1 : 0;
    stick.far = max(stick.far, abs(e.clientX - stick.sx));
    if (rim && !stick.rim && mode === 'walk') buzz();
    stick.rim = rim;
    K.classList.toggle('run', !!rim && mode === 'walk');
    stick.x = x * c;
    stick.y = y * c;
    KN.style.transform = `translate(${stick.x * R * 0.62}px,${stick.y * R * 0.62}px)`;
  };
  Z.addEventListener('pointermove', move);
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
    Z.addEventListener(k, (e) => {
      if (e.pointerId !== stick.id) return;
      if (k === 'pointerup' && mode === 'car' && stick.hub && stick.far < 8 && performance.now() - stick.t < 450) act('g');
      rest();
    });

  // ---- buttons
  const tap = {
    jump: () => act('space'),
    view: () => act('v'),
    call: () => act('z'),
    out: () => act('f'),
    land: () => act('f'),
    flaps: () => act('l'),
    gear: () => act('c'),
    auto: () => act('z'),
    tilt: () => setTilt(!S.tilt),
    tea: () => act('1'),
    away: () => act('1'),
    snap: () => act('p'),
    fast: (b) => {
      down.fast = !down.fast;
      b.setAttribute('aria-pressed', down.fast);
    },
  };
  const press = (b, id) => {
    if (id === 'tilt') b.addEventListener('click', () => tap.tilt());
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      b.setPointerCapture(e.pointerId);
      b.classList.add('on');
      buzz();
      seen();
      if (id === 'lever') return slide(e);
      aim = [e.clientX, e.clientY];
      if (id === 'tilt') return;
      if (tap[id]) tap[id](b);
      else down[id] = 1;
    });
    const slide = (e) => {
      const r = b.getBoundingClientRect();
      lever = cl((r.bottom - 22 * sc - e.clientY) / (r.height - 44 * sc), 0, 1);
      b.style.setProperty('--v', lever);
    };
    // the squirt thumb aims too, so one hand walks and the other does the rest
    let aim = null;
    if (id === 'squirt')
      b.addEventListener('pointermove', (e) => {
        if (!aim || !b.hasPointerCapture(e.pointerId)) return;
        C.yaw -= (e.clientX - aim[0]) * 0.0062 * S.look;
        C.pit = cl(C.pit - (e.clientY - aim[1]) * 0.0045 * S.look, -1.2, 1.1);
        C.idle = 0;
        aim = [e.clientX, e.clientY];
      });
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
    for (const [id, t, s, r, b, L] of PADS[mode] || []) {
      if (id === 'gas' && S.auto) continue;
      if (id === 'gear' && PL()?.on?.k !== 'jet') continue;
      const [w, h] = (Array.isArray(s) ? s : [s, s]).map((v) => round(v * sc)),
        // a permission question has to come from an ordinary tap on an ordinary button
        sw = ticks && rumble.on && !!tap[id] && id !== 'tilt',
        q = document.createElement(sw ? 'label' : 'button');
      if (sw) q.setAttribute('role', 'button');
      q.className = 't-' + id + (P_ICON[id] ? ' k' : '');
      q.setAttribute('aria-label', t);
      q.style.cssText = `width:${w}px;height:${h}px;${!S.left === !L ? 'right' : 'left'}:${r * sc}px;bottom:${b * sc}px`;
      q.innerHTML =
        (id === 'squirt' ? JAR : id === 'lever' ? '<i></i>' : P_ICON[id] ? icon(id) : `<span>${t}</span>`) +
        (P_ICON[id] ? `<em>${t}</em>` : '') +
        (sw ? '<input type="checkbox" switch tabindex="-1" aria-hidden="true">' : '');
      if (id === 'tilt') q.setAttribute('aria-pressed', !!S.tilt);
      press(q, id);
      pads.append(q);
    }
    jar = pads.querySelector('#kV');
    if (mode === 'car' && S.steer === 'arrows' && !tilting())
      for (const [id, k] of [
        ['l', 'left'],
        ['r', 'right'],
      ]) {
        const q = document.createElement('button');
        q.setAttribute('aria-label', 'Steer ' + k);
        q.innerHTML = icon(id);
        press(q, id);
        arrows.append(q);
      }
    root.dataset.mode = mode;
    document.documentElement.dataset.fly = tilting() ? (S.flip ? 'away' : 'toward') : 'stick';
    root.dataset.steer = mode === 'car' && tilting() ? 'tilt' : S.steer;
    root.classList.toggle('mir', !!S.left);
    lever = PL()?.on?.thr || 0;
    pads.querySelector('.t-lever')?.style.setProperty('--v', lever);
    // the first time you do each thing, say what the thumbs do, and put names on the buttons
    const tip =
      tilting() && mode === 'car'
        ? 'Turn the phone like a wheel. If the screen spins round, lock its rotation in Control Center'
        : tilting() && mode === 'plane'
          ? `Tilt to bank. Bring the top edge ${S.flip ? 'away from' : 'toward'} you to climb`
          : TIPS[mode];
    if (!S.seen[mode] && tip) {
      tips.textContent = tip;
      tips.hidden = false;
      tT = 7;
    } else tips.hidden = true;
    root.classList.toggle('new', !tips.hidden);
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
  const G = {
      on: 0,
      t: 0,
      x: 0,
      y: 1,
      z: 0,
      p0: null,
      yaw: null,
      pit: null,
      dy: 0,
      dp: 0,
      r0: null,
      turn: 0,
      low: 0,
      ask: 0,
      no: 0,
    },
    RAD = Math.PI / 180;
  const tilting = () => !!S.tilt && G.on && performance.now() - G.t < 900;
  const onHold = (e) => {
    if (e.beta == null) return;
    G.real = performance.now();
    hold(e);
  };
  const hold = (e) => {
    const a = (e.alpha || 0) * RAD,
      b = e.beta * RAD,
      g = e.gamma * RAD,
      // iPhones have reported the older of these two correctly for longer
      k = ((window.orientation ?? screen.orientation?.angle ?? 0) + G.turn) * RAD,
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
    // nobody holds it upside down: if up keeps coming out as down, the page has its sides swapped
    G.low = G.y < -0.5 ? G.low + 1 : 0;
    if (G.low > 45) {
      G.turn = G.turn ? 0 : 180;
      G.low = 0;
    }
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
    if (!S.shake || sh.length < 3 || root.hidden) return;
    sh = [];
    buzz(30);
    act(P.car ? 'r' : 'z');
  };
  // the wheel: how far the phone is turned in its own plane, whether it is upright or nearly flat on your knees
  const turned = () => {
    const l = hypot(G.x, G.y),
      k = cl((l - 0.2) / 0.35, 0, 1);
    return Math.asin(cl(-G.x)) * (1 - k) + Math.atan2(-G.x, G.y) * k;
  };
  // some phones share how they are being pulled but not how they are held, and that is enough to steer with
  const ios = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  const onPull = (e) => {
    onShake(e);
    const g = e.accelerationIncludingGravity;
    if (!g || g.x == null || (G.real && performance.now() - G.real < 900)) return;
    const s = (ios ? -1 : 1) / (hypot(g.x, g.y, g.z) || 1),
      by = Math.asin(cl(g.y * s)) / RAD,
      ga = Math.atan2(-g.x * s, g.z * s) / RAD;
    hold({ alpha: 0, beta: by, gamma: ga });
  };
  const wants = () => S.tilt || S.gyro || S.shake;
  const off = () => {
    removeEventListener('deviceorientation', onHold);
    removeEventListener('devicemotion', onPull);
    G.yaw = null;
    G.on = 0;
  };
  const framed = (() => {
    try {
      return window.top !== window;
    } catch {
      return true;
    }
  })();
  // Safari only hands over the sensors when a finished tap asks for them. Both are asked for in the same breath,
  // because waiting for the first answer uses the tap up. Your choice is kept whatever Safari says
  const sensors = () => {
    if (!wants()) {
      off();
      return Promise.resolve(true);
    }
    if (G.ask) return Promise.resolve(false);
    const O = window.DeviceOrientationEvent,
      M = window.DeviceMotionEvent,
      ask = (T) => (T?.requestPermission ? T.requestPermission() : 'granted');
    let A;
    G.ask = 1;
    try {
      A = Promise.all([ask(O), ask(M)]);
    } catch (e) {
      A = Promise.reject(e);
    }
    return A.then((r) => {
      if (r.includes('denied')) {
        G.no = 1;
        toast('Safari has motion turned off for this page. Close the tab, open the game again and tap Allow');
        return false;
      }
      off();
      G.ok = 1;
      G.no = 0;
      addEventListener('deviceorientation', onHold);
      addEventListener('devicemotion', onPull);
      if (S.tilt || S.gyro)
        setTimeout(() => {
          if (!G.t)
            toast(
              framed
                ? 'Tilt can’t get through to the copy inside Claude. Use the GitHub one in Safari'
                : 'This phone isn’t telling the page how it’s held',
            );
        }, 1800);
      return true;
    })
      .catch(() => false)
      .finally(() => {
        G.ask = 0;
      });
  };
  // however it is being held now is straight and level
  const level = () => {
    G.p0 = G.r0 = null;
    G.set = performance.now() + 450;
  };
  const setTilt = (v) => {
    S.tilt = +v;
    save();
    level();
    if (v) toast('Hold the phone the way you like. That’s straight ahead');
    const p = sensors();
    build();
    return p.then(build);
  };
  // after a reload Safari wants asking again, so the next taps do it until one of them counts
  const again = () => {
    if (wants() && !G.ok && !G.no) sensors().then((v) => v && build());
  };
  for (const k of ['touchend', 'click']) addEventListener(k, again, true);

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
    sheet.className = 'set';
    sheet.innerHTML = `<div class="p">${GRIP}<h2>Add to Home Screen</h2>${
      ios
        ? '<p>1. Tap the Share button in Safari.</p><p>2. Scroll down and pick <b>Add to Home Screen</b>.</p><p>3. Open it from the new icon. It fills the whole screen.</p>'
        : '<p>Open your browser’s menu and pick <b>Add to Home screen</b> or <b>Install</b>.</p>'
    }<button class="done">Done</button></div>`;
    sheet.onclick = (e) => (e.target === sheet || e.target.closest('.done')) && close();
  };

  // ---- the menu
  const GRIP = '<b class="grip" aria-hidden="true"></b>';
  // pull a sheet down by the grip, or by anything on it that has nowhere left to scroll
  let pull = null;
  sheet.addEventListener('pointerdown', (e) => {
    const b = sheet.firstElementChild;
    pull = b && b.contains(e.target) && b.scrollTop <= 0 ? [e.clientY, e.pointerId, 0] : null;
  });
  addEventListener('pointermove', (e) => {
    if (!pull || e.pointerId !== pull[1]) return;
    pull[2] = max(0, e.clientY - pull[0]);
    if (pull[2] > 6 && sheet.firstElementChild) sheet.firstElementChild.style.transform = `translateY(${pull[2]}px)`;
  });
  for (const k of ['pointerup', 'pointercancel'])
    addEventListener(k, () => {
      if (!pull) return;
      const d = pull[2];
      pull = null;
      if (sheet.firstElementChild) sheet.firstElementChild.style.transform = '';
      if (d > 70) close();
    });
  shut.onclick = () => (sheet.hidden ? back() : close());
  const close = () => {
    sheet.hidden = true;
    root.querySelector('[data-m=menu]').setAttribute('aria-expanded', false);
  };
  const ITEMS = () => {
    const car = !!P.car,
      s = st.mode === 'street';
    // a symbol, a name, what it does, and whether it makes sense right now
    return [
      [
        ['map', 'Map', () => act('m'), st.mode !== 'drone'],
        ['gps', 'GPS', () => act('n'), s],
        ['call', 'Call my car', () => act('z'), s && !car],
        ['fast', 'Skip ahead', () => act('k'), s && car],
        ['plane', 'Fly a plane', () => $('bFly').click(), st.mode !== 'plane'],
        ['drone', 'Drone', () => act('x'), s],
        ['sky', 'Sky view', () => $('bSky').click(), s],
      ],
      [
        [TEA()?.out ? 'away' : 'tea', TEA()?.out ? 'Put the tea away' : 'Sweet tea', () => act('1'), s && !car],
        ['snap', 'Take a photo', () => act('p'), s && !car],
        ['book', 'City guide', () => act('b'), s],
        ['radio', 'Next station', () => act('r'), s],
        ['face', 'Your face', () => face(), true],
      ],
      [
        ['sun', 'Light and weather', () => $('bMenu').click(), s],
        ['loud', 'Sound', () => $('bSnd').click(), true],
        ['sliders', 'Controls', () => controls(), true],
        [
          'full',
          'Full screen',
          () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()),
          !!document.fullscreenEnabled,
        ],
        ['add', 'Add to Home Screen', () => install(), home && !alone()],
      ],
    ].map((g) => g.filter((q) => q[3]));
  };
  const menu = () => {
    const L = ITEMS();
    sheet.className = '';
    sheet.innerHTML = `<div class="g">${GRIP}${L.map(
      (g, i) =>
        `<ul>${g.map((q, j) => `<li><button data-i="${i},${j}"><i>${icon(q[0])}</i>${q[1]}</button></li>`).join('')}</ul>`,
    ).join('')}</div>`;
    sheet.hidden = false;
    root.querySelector('[data-m=menu]').setAttribute('aria-expanded', true);
    sheet.onclick = (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return e.target === sheet && close();
      const [i, j] = b.dataset.i.split(','),
        f = L[i][j];
      if (!/^(Controls|Add to)/.test(f[1])) close();
      f[2]();
    };
  };
  const row = (t, k, L) =>
    `<div class="r" role="group" aria-label="${t}"><b>${t}</b><div>${L.map(([v, n]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${String(k === 'rumble' ? +rumble.on : k === 'fly' ? +(localStorage.getItem('gta-fly') ?? 1) : S[k]) === String(v)}">${n}</button>`).join('')}</div></div>`;
  const controls = () => {
    sheet.className = 'set';
    sheet.hidden = false;
    const yn = [
      [0, 'Off'],
      [1, 'On'],
    ];
    sheet.innerHTML = `<div class="p">${GRIP}<h2>Controls</h2>${row('Tilt to drive and fly', 'tilt', yn)}${
      S.tilt
        ? row('How far you turn it', 'sens', [
            [0.7, 'A lot'],
            [1, 'Normal'],
            [1.5, 'A little'],
          ]) +
          row('Climb when the top edge comes', 'flip', [
            [0, 'Toward me'],
            [1, 'Away'],
          ])
        : row('Steering', 'steer', STEER)
    }${row('Flying help', 'fly', yn)}${row('Look by moving the phone', 'gyro', yn)}${row('Shake for car or radio', 'shake', yn)}${row(navigator.vibrate ? 'Vibration' : 'Rumble', 'rumble', yn)}${row(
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
      else if (k === 'fly') {
        localStorage.setItem('gta-fly', v);
        if (PL()) PL().easy = +v;
      } else S[k] = k === 'steer' ? v : +v;
      if (/tilt|gyro|shake/.test(k)) {
        G.no = 0;
        await sensors();
      }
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
    else if (/phone|card|done/.test(top())) back();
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

  let pollT = 0,
    upr = false;
  $('plU').onclick = () => (upr = true);
  let wide = innerWidth > innerHeight;
  addEventListener('resize', () => {
    if (wide !== innerWidth > innerHeight) {
      wide = !wide;
      level();
    }
    fit();
    if (mode) build();
  });
  return {
    S,
    get look() {
      return S.look;
    },
    // is there anything on top that needs the thumbs more
    step(dt) {
      const m =
        st.mode === 'plane'
          ? 'plane'
          : st.mode === 'drone'
            ? 'drone'
            : st.mode === 'street'
              ? P.car
                ? 'car'
                : TEA()?.out
                  ? 'tea'
                  : 'walk'
              : '';
      if (m !== mode) {
        mode = m;
        lvl = mph = -1;
        if (m !== 'tea' && TEA()) TEA().on = false;
        level();
        steer = gas = 0;
        build();
      }
      if ((pollT -= dt) < 0) {
        pollT = 0.12;
        const busy =
          !!top() ||
          !sheet.hidden ||
          !st.hud ||
          !m ||
          !$('map').hidden ||
          !$('guide').hidden ||
          PLAY()?.S.photo ||
          !$('dock').hidden;
        root.hidden = busy;
        // flying is laid out for a phone held sideways
        $('plV2').hidden = m !== 'plane' || upr || innerWidth > innerHeight || innerWidth > 700;
        document.body.classList.toggle('tcSky', st.mode === 'sky');
        const big = $('ph').classList.contains('on') || $('ph').classList.contains('open');
        root.classList.toggle('ph', big);
        shut.hidden = sheet.hidden && !top();
        document.body.classList.toggle('tcO', !shut.hidden);
        pads.querySelector('.t-auto')?.setAttribute('aria-pressed', !!AU()?.on);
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
          const a = turned();
          if (G.r0 == null || performance.now() < G.set) G.r0 = abs(a) < 0.3 ? a : 0;
          const v = auto ? 0 : cl((a - G.r0) / RAD / (28 / S.sens), -1.3, 1.3);
          want = abs(v) < 0.05 ? 0 : cl(v - sign(v) * 0.05) * (0.6 + 0.4 * min(1, abs(v)));
        } else want = sign(stick.x) * abs(stick.x) ** 1.5;
        // buttons are all or nothing, so ease them into the wheel
        const k = S.steer === 'arrows' && !tilting() ? (want ? 4.2 : 7) : 14;
        steer += cl(want - steer, -k * dt, k * dt);
        if (abs(steer) < 0.004) steer = 0;
        const g = down.brake ? -1 : down.gas ? 1 : S.auto && !auto ? 0.8 : 0;
        gas += cl(g - gas, -9 * dt, 6 * dt);
        if (abs(gas) < 0.01) gas = 0;
        I.sx = steer;
        const w = auto ? cl((P.car.steer || 0) * 2.2) : steer;
        WT.setAttribute('transform', `rotate(${(w * 118).toFixed(1)} 100 100)`);
        const v = round((P.sp || 0) * 2.237);
        if (v !== mph) {
          dN.textContent = mph = v;
          dA.setAttribute('transform', `rotate(${needle(v).toFixed(1)} 50 50)`);
        }
        pads.classList.toggle('self', !!auto);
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
        if (m === 'tea') {
          const T = TEA();
          T.on = !!down.squirt;
          const l = round(T.level * 50);
          if (jar && l !== lvl) jar.setAttribute('transform', `translate(0 ${54 - l * 1.08})`);
          lvl = l;
        }
        if (m === 'walk' || m === 'tea') stick.rim ? (Q.Shift = 1) : delete Q.Shift;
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
          const a = turned();
          if (G.r0 == null || performance.now() < G.set) G.r0 = abs(a) < 0.3 ? a : 0;
          const r = (a - G.r0) * 1.5 * S.sens,
            n = (p - G.p0) * RAD * (S.flip ? 1 : -1),
            e = abs(n) < 0.03 ? 0 : cl((n - sign(n) * 0.03) * 1.15, -0.6, 0.5),
            q = o?.q;
          if (q) {
            I.sx = cl(abs(r) < 0.04 ? 0 : r / 0.95);
            I.sy = -cl(e * 2.6);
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
    power: (v) => (lever = v),
    menu,
    controls,
    build,
    down,
    stick,
  };
}

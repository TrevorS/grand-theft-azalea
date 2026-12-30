import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as K from './world.js';
import { network, Solids, Walk, sim, clamp, wrap, laneAt } from './city.js';
import { signals } from './signals.js';
import { loadCast } from './cast.js';
import { DOORS, open as openRoom, doorNear, churchDoors, matArray } from './inside.js';
import { sound, STATIONS, LEVEL, CHAN } from './sound.js';
import { HUES } from './music.js';
import { inside as inMall } from './mall.js';
import { drone } from './drone.js';
import { birds, motion, CL } from './actors.js';
import { post } from './post.js';
import { RTU, rays, worldField, lampField, noiseAt } from './rt.js';
import { sprites } from './bake.js';
import { records } from './records.js';
import { statuary, unpack } from './statuary.js';
import { tops as CT } from './church.js';
import { park, POI, WALK_LAMPS } from './park.js';
import { life } from './life.js';
import { animals } from './animals.js';
import { play } from './play.js';
import { Edge, waterfront, river, tide } from './river.js';
import { South, joinNet } from './south.js';
import { County, joinCounty } from './county.js';
import { sights } from './sights.js';
import { planes, KINDS } from './planes.js';
import { trips } from './trips.js';
import { phone, STAYS } from './phone.js';
import { nightSky } from './stars.js';
import { parkway } from './parkway.js';
import { dj } from './dj.js';
import { peanuts } from './peanuts.js';
import { hurricane } from './storm.js';
import { selfDrive } from './auto.js';
import { feel, rough, rumble } from './feel.js';
import { teaGun } from './tea.js';
import { faceUI } from './face.js';
import { MAP, INK, AZALEA, PEACH, HAINT, PETAL } from './look.js';
import { LITE, TINY, TOUCH, SMALL, DIED, stage, survived, picture, src, grown } from './lean.js';
import { Near, flow } from './flow.js';
import { glow } from './glow.js';
import { breakable } from './fell.js';
import { touchUI } from './touch.js';
import { lively } from './lively.js';
import { title } from './title.js';
import { gps } from './gps.js';
import { southPlaces } from './places_south.js';

const $ = (i) => document.getElementById(i),
  Q = new URLSearchParams(location.search),
  touch = TOUCH,
  small = SMALL,
  still = matchMedia('(prefers-reduced-motion:reduce)').matches,
  { sin, cos, PI, min, max, abs, hypot, atan2 } = Math,
  ss = THREE.MathUtils.smoothstep,
  lerp = THREE.MathUtils.lerp;
const letGoNow = (t) => {
  const s = t.source.data;
  if (t.version > 0 && s) {
    renderer.initTexture(t);
    t.source.data = { width: s.width, height: s.height };
  }
};
const say = (t, p) => {
    $('lt').textContent = t;
    stage(t);
    document.querySelector('#load i').style.setProperty('--p', p + '%');
  },
  get = async (n) => {
    const r = await fetch('data/' + n + '.json');
    if (!r.ok) throw Error(n);
    return r.json();
  },
  tick = () => new Promise((r) => setTimeout(r, 0)),
  U = K.U;
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = !LITE;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.info.autoReset = false;
// The finished picture has a fixed sharpness (prTop). The scene inside it is drawn at `pr`, which starts at a size any
// machine can manage and moves up or down with the frame rate; the frames in between fill in the rest of the detail
const room = (mp) => Math.sqrt((mp * 1e6) / (innerWidth * innerHeight)),
  prTop = () =>
    TINY
      ? min(devicePixelRatio, 1.1)
      : LITE
        ? min(devicePixelRatio, small ? 2 : 1.6, room(2.1))
        : min(devicePixelRatio, 1.75, max(1, room(5))),
  prFirst = () => min(prTop(), room(TINY ? 0.36 : LITE ? 1 : 2.4));
let pr = prFirst();
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(58, 1, 0.12, 60000),
  orbit = new OrbitControls(cam, $('c'));
orbit.enableDamping = true;
orbit.dampingFactor = 0.07;
orbit.maxPolarAngle = 1.5;
orbit.minDistance = 6;
orbit.maxDistance = 900;
orbit.zoomToCursor = true;
orbit.enabled = false;
const px = post(renderer, LITE, U);
scene.fog = new THREE.FogExp2('#b9c8d2', 0.0016);
const sun = new THREE.DirectionalLight('#fff', 3),
  hemi = new THREE.HemisphereLight('#bcd3e6', '#5c5443', 1);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(TINY ? 1024 : LITE ? 1536 : 4096);
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
const st = {
  hour: 19,
  month: 4,
  year: 2026,
  storm: '',
  blocked: false,
  min: 0,
  play: false,
  split: 0,
  under: false,
  sel: null,
  mode: 'load',
  clock: true,
  hud: true,
  day: 6,
};
let SO,
  MAPS,
  NAV,
  DR,
  AWAY,
  AU,
  LV,
  TI,
  DRG = [0, 0],
  E,
  OUT,
  RV,
  near,
  gR,
  field,
  fieldT,
  farL,
  D,
  T,
  G,
  S,
  gy,
  raw,
  leaf,
  wd,
  wat,
  rn,
  pip,
  gl,
  skyO,
  ground,
  rise,
  target,
  gh,
  city,
  solids,
  rec,
  flies,
  flock,
  grass,
  jets,
  hideX = [],
  ready = false,
  sigs,
  walk;
const boxes = [],
  snd = sound(),
  // the year on record, or for the slider alone, a guess from the neighbors
  yearOf = (b) => +(/1[789]\d\d/.exec(b.cr || b.cy || b.yx || '')?.[0] || b.j.parcel?.y || b.j.ye || 0);
rumble.speaker(snd.hum);
const P = {
  x: 33.5,
  z: -42.6,
  y: 0,
  vy: 0,
  yaw: -PI / 2 - 0.12,
  ph: 0,
  am: 0,
  pose: 0,
  show: true,
  car: null,
  obs: [],
  sp: 0,
  honkAt: (c) => {
    const d = hypot(c.x - P.x, c.z - P.z);
    if (d < 26 && honkT <= 0) {
      snd.horn(0.35 * (1 - d / 30), 0.9 + Math.random() * 0.3);
      honkT = 2.4;
      return true;
    }
    return false;
  },
};
let honkT = 0;
const C = { yaw: -PI / 2 - 0.12, pit: 0.06, d: 4.4, idle: 9, shake: 0, fov: 58, view: 0, p: new THREE.Vector3(), look: 0 };

// what is under a wheel or a shoe: 0 grass, 1 concrete, 2 brick, 3 asphalt
function surface(im) {
  const W = 1024,
    H = Math.round((W * im.height) / im.width),
    k = document.createElement('canvas');
  k.width = W;
  k.height = H;
  const x = k.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data,
    o = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const r = d[i * 4],
      g = d[i * 4 + 1],
      b = d[i * 4 + 2];
    o[i] = max(r, g, b) < 95 ? 0 : r >= g && r >= b ? SURF[0] : g >= b ? SURF[1] : SURF[2];
  }
  return (u, z) => {
    const i = Math.floor(((u + 350) / 700) * W),
      j = Math.floor(((1268 + z) / 2048) * H);
    return i < 0 || j < 0 || i >= W || j >= H ? 3 : o[i + j * W];
  };
}
// the rest of the county comes in behind the start, a few megabytes at a time
// what the weather is at a point in the air; filled in once the sky is up
const WX = {
  shw: 0.55, // how much of the sky has a shower in it: none at 0, all of it at 1
  B0: 620,
  at(x, y, z) {
    const t = gR?.cu.uCT.value || 0,
      cov = gR?.cu.uCov.value ?? 0.6,
      ss2 = (a, b, v) => {
        const k = clamp((v - a) / (b - a), 0, 1);
        return k * k * (3 - 2 * k);
      },
      qx = x + t * 9,
      qz = z + t * 3,
      py = 1050 + (y - this.B0) * 1.17,
      o = { cloud: 0, rain: 0 },
      // showers keep off the runway unless a storm is in
      dry = max(ss2(0.6, 1, this.shw), ss2(3500, 6500, hypot(x + 12300, z + 2600)));
    if (py > 1050 && py < 2550) {
      const h = (py - 1050) / 1500,
        wx = noiseAt(qx / 15000, qz / 15000, 0.31) * 0.6 + noiseAt(qx / 5200, qz / 5200, 0.72) * 0.55,
        cv = ss2(1 - cov, 1.35 - cov, wx);
      if (cv > 0.01) {
        const g = ss2(0, 0.09, h) * (1 - ss2(0.12 + 0.3 * cv, 0.25 + 0.75 * cv, h)),
          b = noiseAt(qx / 2600, py / 2600, qz / 2600) * 0.75 + noiseAt(qx / 2600, py / 2600, qz / 2600, 1) * 0.35;
        o.cloud = clamp((b * g - (1 - cv) * 0.52 - 0.2) * 2.6, 0, 1);
      }
    }
    if (this.shw > 0.01 && y > this.B0) {
      const s = ss2(0.62 - this.shw * 0.26, 0.8 - this.shw * 0.26, noiseAt(qx / 21000, qz / 21000, 0.15)) * dry,
        h = (y - this.B0) / 1700;
      if (s > 0.02 && h < 1)
        o.cloud = max(
          o.cloud,
          clamp(
            (noiseAt(qx / 2300, y / 2300, qz / 2300) * 0.8 + noiseAt(qx / 2300, y / 2300, qz / 2300, 1) * 0.5) *
              ss2(0, 0.05, h) *
              (1 - ss2(0.3 + 0.35 * s, 0.5 + 0.5 * s, h)) *
              1.7 -
              (1 - s) * 0.8 -
              0.32,
            0,
            1,
          ),
        );
    }
    if (this.shw > 0.01 && y < this.B0 + 240) {
      const s = noiseAt((qx + (this.B0 - y) * 0.35) / 21000, qz / 21000, 0.15);
      o.rain = dry * ss2(0.62 - this.shw * 0.26, 0.8 - this.shw * 0.26, s) * (y > this.B0 ? 1 - (y - this.B0) / 240 : 1);
    }
    return o;
  },
};
let TEA = null,
  FACE = null;
let CO = null,
  PL = null,
  TR = null,
  PH = null,
  SK = null,
  HAIL = null,
  LAPSE = false,
  skipping = 0,
  NET = null,
  PW = null,
  PN = null,
  HU = null,
  NW = null,
  FW = null,
  GL = null,
  BK = null;
// ---------- the phone and everything it can do
const fwdDay = (h) => {
  if (h >= 24) st.day = (st.day + floor(h / 24)) % 7;
  st.hour = ((h % 24) + 24) % 24;
  lT = 0;
};
const floor = Math.floor;
const town = (u, v) => {
  let b = null,
    d = 5200;
  for (const [n, a, c, z] of LBL)
    if (z === 80) {
      const q = hypot(a - u, c - v);
      if (q < d) {
        d = q;
        b = n;
      }
    }
  return b || (CO?.land(u, -v, 2) > 0.5 ? 'On the water' : 'Chatham County');
};
const carGoal = (g) => {
  PLAY.setGoal({ name: g.name, u: g.u, v: g.v, r: 4 });
};
const setHour = async (h) => {
  veil(1);
  await new Promise((r) => setTimeout(r, 380));
  fwdDay(h < st.hour ? h + 24 : h);
  light();
  gR.fast(5);
  px.cut();
  veil(0);
};
// the drive, without the driving: the clock moves on and you are there
function skipAhead() {
  const g = PLAY?.S.goal,
    r = PLAY?.path();
  if (!g || !P.car || !r?.len || skipping || st.mode !== 'street') return false;
  skipping = 1;
  const was = AU.on,
    s = r.len / 14.5;
  (async () => {
    veil(1);
    await new Promise((q) => setTimeout(q, 420));
    fwdDay(st.hour + s / 3600);
    if (TR.job) TR.job.tt += s;
    if (was) AU.disengage();
    await travel(g.u, -g.v);
    veil(0);
    light();
    gR.fast(5);
    const m = max(1, Math.round(s / 60));
    toast(`${m} minute${m > 1 ? 's' : ''} later`);
    skipping = 0;
  })();
  return true;
}
// a car that comes for you and does the driving
function hail(g) {
  if (P.car) {
    toast('You are in a car. Set it on the GPS and press Z');
    return false;
  }
  const n = D.nearest(P.x, -P.z, 220, 1);
  if (!n) {
    toast('No street close enough for a pickup');
    return false;
  }
  const L = NET.near(P.x, P.z, 260).filter((l) => l.len > 30);
  const Q = [];
  for (let i = 0; i < 40 && Q.length < 9; i++) {
    const l = L[floor(Math.random() * L.length)];
    if (!l) break;
    const s = 6 + Math.random() * (l.len - 14),
      k = laneAt(l, s),
      d = hypot(k[0] - P.x, k[1] - P.z);
    if (d < 70 || d > 230 || city.cars.some((o) => hypot(o.x - k[0], o.z - k[1]) < 9)) continue;
    const r = PLAY.route(k[0], -k[1], P.x, -P.z, true, [k[2], -k[3]]);
    if (r?.len) Q.push([r.len, k]);
  }
  Q.sort((a, b) => a[0] - b[0]);
  for (const [, k] of Q.slice(0, 4)) {
    const c = city.put(['sedan', 'suv', 'hatch'][floor(Math.random() * 3)], k[0], k[1], atan2(k[2], k[3]), { parked: 1 });
    AU.summon(c);
    if (AU.on && AU.car === c) {
      HAIL = { c, g, t: 0 };
      toast('Your Goober is on its way');
      return true;
    }
    city.cars.splice(city.cars.indexOf(c), 1);
  }
  toast('No cars nearby. Try from a bigger street');
  return false;
}
function hailed(dt) {
  // held up in traffic: the last stretch happens around the corner
  if (HAIL && !P.car && (HAIL.t += dt) > 75) {
    HAIL.t = -1e9;
    const c = HAIL.c;
    if (hypot(c.x - P.x, c.z - P.z) > 18) {
      const l = NET.near(P.x, P.z, 90)
        .map((l) => {
          let b = [1e9];
          for (let s = 3; s < l.len - 3; s += 3) {
            const k = laneAt(l, s),
              d = hypot(k[0] - P.x, k[1] - P.z);
            if (d > 5 && d < b[0]) b = [d, k];
          }
          return b;
        })
        .sort((a, b) => a[0] - b[0])[0];
      if (l?.[1]) {
        if (AU.on) AU.disengage();
        const k = l[1];
        Object.assign(c, { x: k[0], z: k[1], yaw: atan2(k[2], k[3]), vx: 0, vz: 0, w: 0, f: 0, sy: null, parked: 1, on: 1 });
        toast('Your Goober is here');
      }
    }
  }
  if (!HAIL || P.car !== HAIL.c) return;
  const g = HAIL.g;
  HAIL = null;
  carGoal(g);
  setTimeout(() => {
    if (!P.car || AU.on) return;
    AU.engage();
    PH.ping('Goober', `On the way to ${g.name}. Press K to skip the ride.`, 'ride');
  }, 700);
}
let tripAuto = 0;
function tripNews(w) {
  if (w === 'in') tripAuto = AU.on ? 1 : tripAuto;
  if (w === 'go' && AU.on) tripAuto = 1;
  if (w === 'ride') {
    if (tripAuto)
      setTimeout(() => {
        if (P.car && !AU.on && TR.job) AU.engage();
      }, 900);
    tripAuto = 0;
  }
  TR.on?.(w);
  HU?.trip(w);
}
async function goPlane(k) {
  if (P.in) goOut();
  if (!CO || !PL) {
    veil(1);
    toast('Driving out to the airport');
    try {
      await countyUp();
    } catch {
      veil(0);
      return toast('The airport didn’t load. Check your connection and try again');
    }
  }
  if (st.mode === 'drone') fly(false);
  if (P.car) {
    if (AU.on) AU.disengage();
    P.car.vx = P.car.vz = 0;
    leave();
  }
  if (P.in) goOut();
  veil(1);
  await new Promise((r) => setTimeout(r, 420));
  PH.close();
  const o = PL.fetch(k);
  P.x = o.p.x + 5;
  P.z = o.p.z + 3;
  P.y = gy(P.x, P.z);
  await CO.arrive(cam, P);
  PL.board(o);
  px.cut();
  veil(0);
}
let rentT = 0;
// the front door of a place you have booked, found when you get close
function rentals(dt) {
  if (PH) PH.in = P.in ? (PH.book.find((i) => STAYS[i].d === P.in.src) ?? null) : null;
  if ((rentT -= dt) > 0 || !PH?.book.length) return;
  rentT = 1.2;
  for (const i of PH.book) {
    const s = STAYS[i];
    if (s.d && DOORS.includes(s.d)) continue;
    if (hypot(P.x - s[1], P.z + s[2]) > 260) continue;
    let b = 1e9,
      d = null;
    for (const q of DOORS) {
      if (q.kind !== 'home' || (q.o[1] < -8.6 && !q.any)) continue;
      const e = hypot(q.o[0] - s[1], q.o[2] + s[2]);
      if (e < b) {
        b = e;
        d = q;
      }
    }
    if (b > 160 && CO?.out(s[1], -s[2])) {
      d = CO.door(s[1], -s[2]);
      if (d) DOORS.push(d);
    }
    if (!d) continue;
    s.d = d;
    d.name = s[0];
    const m = (d.door[0] + d.door[1]) / 2;
    s.at = [d.o[0] + d.a[0] * m + d.n[0] * 1.2, d.o[2] + d.a[1] * m + d.n[1] * 1.2];
    if (PLAY.S.goal?.name === s[0]) PLAY.setGoal({ name: s[0], u: s.at[0], v: -s.at[1], r: 1.6 });
  }
}
const SONG = () => {
  const q = snd.now?.();
  return q || '';
};
function phoneUp() {
  TR.say = (...a) => LV?.say(...a);
  Object.defineProperty(PLAY.S, 'job', { get: () => TR.job, set() {} });
  return phone({
    $,
    P,
    st,
    D,
    snd,
    toast,
    hh,
    TR,
    KINDS,
    get V() {
      return { PL };
    },
    AU: () => AU,
    PLAY: () => PLAY,
    route: PLAY.route,
    skip: skipAhead,
    hail,
    plane: goPlane,
    goal: carGoal,
    find: (q) => PLAY.find(q, P.x, -P.z)[0],
    hour: setHour,
    sleep: async (h) => {
      await setHour(h);
      PH.text('Clawd', h < 12 ? 'You slept until morning.' : 'You slept until evening.');
    },
    dress: () => {
      const T = ['#f2ede2', '#d11e78', '#1d6a8c', '#3d6b4a', '#e2a33c', '#22262e', '#7a3b8f', '#c0503a'],
        B = ['#39475a', '#23262c', '#8a7350', '#51617a', '#d8cdb6'],
        r = (a) => a[floor(Math.random() * a.length)];
      city.crowd.dress(city.PL, {
        kind: 'marcus',
        gait: 'walk2',
        w: false,
        skin: '#c98f68',
        top: r(T),
        bottom: r(B),
        hair: '#2b1c13',
        hat: Math.random() < 0.3 ? 1 : 0,
        dress: 0,
        long: 0,
      });
      toast('New outfit');
    },
    line: (w, who) => PH?.ping(who, w, 'ride'),
    where: () => ($('where').firstElementChild?.textContent || town(P.x, -P.z)).trim(),
    date: () => `${MN[st.month - 1]} 15`,
    sky: () => {
      SK.set();
      return SK.list;
    },
    zodiac: () => SK.zodiac(),
    story: () => HU,
    nuts: () => [PN.n, PN.total],
    lookAt: (n) => {
      const q = SK.list.find((s) => s[0] === n);
      if (!q || q[1] < 0) return toast(`${n} is below the horizon`);
      PH.close();
      C.yaw = atan2(q[4].x, q[4].z);
      C.pit = max(-1.35, -Math.asin(q[4].y));
      C.idle = 0;
      C.look = 0;
    },
    rain: (on) => {
      if (on) {
        st.storm = 'ten';
        st.min = 0;
        st.play = true;
      } else {
        st.min = 62;
        st.storm = null;
      }
      storm();
    },
    weather: () => {
      const m = st.month - 1,
        T = [61, 64, 71, 78, 85, 90, 92, 91, 86, 78, 70, 62][m],
        rain = !!(st.storm && st.min < 61),
        h = st.hour,
        dst = st.month > 3 && st.month < 11 ? 1 : 0,
        dec = -0.4091 * cos((6.2832 * ((st.month - 1) * 30.4 + 25)) / 365),
        H = Math.acos(-Math.tan(0.5597) * Math.tan(dec)) / 0.2618,
        td = tide(st.month, 15, h),
        t2 = tide(st.month, 15, h + 0.3);
      return {
        t: Math.round(T - 9 * (1 - cos(((h - 15) / 12) * PI)) * 0.9 - (rain ? 8 : 0)),
        s: rain ? 'Raining' : skyO.u.sun.value.y < -0.05 ? 'Clear night' : 'Mostly sunny',
        up: hh(12.4 + dst - H),
        dn: hh(12.4 + dst + H),
        tide: `${(td * 3.281).toFixed(1)} ft, ${t2 > td ? 'coming in' : 'going out'}`,
        rain,
      };
    },
    mapTo,
    radio: () => [snd.st, STATIONS, SONG()],
    tune: (i) => {
      snd.pick(i);
      snd.pocket?.(1);
      if (P.car) dial(i);
    },
    lapse: (v) => (v == null ? LAPSE : (LAPSE = v)),
    hud: () => {
      st.hud = false;
      ui();
    },
  });
}
// one picture of the whole county for the maps: land, marsh, water and roads
let CM = null,
  CM0 = null;
let CML;
function countyMap(bare) {
  if (CM) return bare ? CM0 : CM;
  const N = 2400,
    [a, b, c, d] = CO.J.ext,
    k = N / (b - a);
  CM = document.createElement('canvas');
  CM.width = N;
  CM.height = Math.round((d - c) * k);
  const x = CM.getContext('2d'),
    s = document.createElement('canvas');
  s.width = s.height = 1536;
  const y = s.getContext('2d'),
    I = y.createImageData(1536, 1536),
    L = CO.L;
  for (let i = 0; i < 1536 * 1536; i++) {
    const t = L[i * 4] / 255,
      m = L[i * 4 + 1] / 255,
      w = L[i * 4 + 2] / 255,
      f = (g, tr, mr, wt) => (g * (1 - t) + tr * t) * (1 - m) * (1 - w) + mr * m * (1 - w) + wt * w;
    I.data.set([f(58, 44, 66, 38), f(34, 30, 46, 96), f(64, 52, 76, 112), 255], i * 4);
  }
  y.putImageData(I, 0, 0);
  x.drawImage(s, 0, 0, CM.width, CM.height);
  CM0 = s;
  // the same ground in chart colours, for the planes
  CML = document.createElement('canvas');
  CML.width = CML.height = 1536;
  for (let i = 0; i < 1536 * 1536; i++) {
    const t = L[i * 4] / 255,
      m = L[i * 4 + 1] / 255,
      w = L[i * 4 + 2] / 255,
      f = (g, tr, mr, wt) => (g * (1 - t) + tr * t) * (1 - m) * (1 - w) + mr * m * (1 - w) + wt * w;
    I.data.set([f(62, 34, 74, 24), f(72, 58, 84, 78), f(58, 40, 52, 100), 255], i * 4);
  }
  CML.getContext('2d').putImageData(I, 0, 0);
  x.lineCap = x.lineJoin = 'round';
  for (const [lo, hi, col, w] of [
    [2, 3, MAP.small, 0.9],
    [4, 7, MAP.road, 1.5],
    [8, 11, MAP.main, 2.2],
    [12, 13, MAP.fast, 2.8],
  ]) {
    x.strokeStyle = col;
    x.lineWidth = w;
    x.beginPath();
    for (let i = D.all.county; i < D.all.e.length; i++) {
      const e = D.all.e[i];
      if (e.hc < lo || e.hc > hi) continue;
      e.p.forEach((q, j) => x[j ? 'lineTo' : 'moveTo']((q[0] - a) * k, (d - q[1]) * k));
    }
    x.stroke();
  }
  return bare ? CM0 : CM;
}
// the phone's south side map picture is half size, so its streets are drawn over it fresh
let SR = null;
function streetsNear(x) {
  if (!SR) {
    SR = new Map();
    for (let i = 0; i < D.all.county; i++) {
      const e = D.all.e[i];
      if (!e.p.some((q) => q[1] < -700)) continue;
      const seen = new Set(e.p.map((q) => floor(q[0] / 400) + ',' + floor(-q[1] / 400)));
      for (const k of seen) SR.has(k) ? SR.get(k).push(e) : SR.set(k, [e]);
    }
  }
  const L = new Set(),
    i0 = floor(P.x / 400),
    j0 = floor(P.z / 400);
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const e of SR.get(i0 + i + ',' + (j0 + j)) || []) L.add(e);
  x.lineCap = x.lineJoin = 'round';
  for (const pass of [0, 1])
    for (const e of L) {
      x.strokeStyle = pass ? (e.hc >= 12 ? MAP.fast : e.hc >= 6 ? MAP.main : MAP.road) : MAP.edge;
      x.lineWidth = (e.w || 8) * 2 + (pass ? 0 : 6);
      x.beginPath();
      e.p.forEach((q, i) => x[i ? 'lineTo' : 'moveTo']((q[0] - P.x) * 2, (-q[1] - P.z) * 2));
      x.stroke();
    }
}
function roadsNear(x) {
  x.lineCap = x.lineJoin = 'round';
  const i0 = floor(P.x / 1024),
    j0 = floor(P.z / 1024);
  for (const pass of [0, 1])
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const { e, T, a, b } of CO.rk.get(i0 + i + ',' + (j0 + j)) || []) {
          x.strokeStyle = pass ? (e.hc >= 12 ? MAP.fast : e.hc >= 6 ? MAP.main : MAP.road) : MAP.edge;
          x.lineWidth = e.w * 2 + (pass ? 0 : 6);
          x.beginPath();
          for (let q = a; q <= b; q++) x[q > a ? 'lineTo' : 'moveTo']((T[q][0] - P.x) * 2, (-T[q][1] - P.z) * 2);
          x.stroke();
        }
}

function flyIn() {
  const g = pad() || { x: 0, y: 0, rx: 0, ry: 0, gas: 0 },
    m = DRG,
    k = (a, b) => (I.k[a] || (b && I.k[b]) ? 1 : 0);
  DRG = [0, 0];
  const roll = clamp1(k('a', 'ArrowLeft') - k('d', 'ArrowRight') - g.x - I.sx);
  return {
    thr: k('w') - k('s') + (g.gas || 0) + (I.pads.up || 0) - (I.pads.down || 0),
    pitch: clamp1(k('ArrowDown') - k('ArrowUp') - g.y - I.sy),
    roll: -roll,
    steer: -roll,
    yaw: k('e') - k('q') + g.rx,
    brake: k('space') || I.pads.brake || 0,
    lx: m[0] || 0,
    ly: m[1] || 0,
  };
}
const clamp1 = (x) => max(-1, min(1, x));
let coP = null;
const countyUp = () => (coP ||= county());
async function county() {
  const bin = (n) => fetch('data/' + n).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(Error(n))));
  const pic = (n, srgb) =>
    new Promise((r, j) =>
      new THREE.TextureLoader().load(
        src('data/' + n),
        (t) => {
          t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          t.anisotropy = 8;
          r(t);
        },
        undefined,
        j,
      ),
    );
  const [J, B, map, land, land2] = await Promise.all([
    get('county'),
    bin('county.bin'),
    pic('county.jpg', 1),
    pic('county_land.webp'),
    pic('county_land2.webp'),
  ]);
  const c = document.createElement('canvas');
  c.width = c.height = 1536;
  const X = c.getContext('2d', { willReadFrequently: true });
  X.drawImage(land.image, 0, 0);
  await tick();
  CO = new County({ scene, J, L: X.getImageData(0, 0, 1536, 1536).data, B, map, land, land2, SO, D, gy, solids, LITE });
  sights(CO);
  E.county = SO.county = solids.county = CO;
  PL = planes({ scene, cam, CO, gy, solids, P, C, st, snd, toast, $, ui, still, input: flyIn });
  PL.cut = () => px.cut();
  PL.wx = WX;
}
async function build() {
  say('Laying the streets', 5);
  let NJ;
  let CJ;
  [G, D, OUT, NJ, CJ] = await Promise.all([get('ground'), get('block'), get('outer'), get('so/net'), get('county_net')]);
  if (globalThis.EXTRA) {
    // a private copy can carry one more file: city survey years, outlines and photographs that can't be handed out
    const e = await get('extra');
    for (const b of D.b) if (e.y[b.id]) b.yx = e.y[b.id];
    Object.assign((D.pix ||= {}), e.pix);
    D.histo = e.histo;
    D.addr = e.addr;
  }
  $('rawH').hidden = !D.histo.length;
  joinNet(D, NJ);
  joinCounty(D.all, CJ);
  D.J = NJ;
  {
    const g00 = K.groundSampler(G),
      g0 = (x, z) => g00(clamp(x, -349.4, 349.4), min(z, 779.2));
    E = new Edge(OUT, g0);
    E.g0 = g0;
    gy = (x, z, ref) => (x > -350 && x < 350 && z > -1268 && z < 780 ? g0(x, z) : E.y(x, z, ref));
  }
  walk = new Walk(gy);
  churchDoors();
  matArray((t) => {
    if (t) {
      U.tMat.value = t;
      U.uMat.value = 1;
    }
  });
  const net = (NET = network(D));
  const tex = (n, srgb, hold) => picture('img/' + n, { srgb, hold });
  say('Rolling out the grass', 14);
  [U.tAir.value, U.tGround.value, U.tSky.value, U.tZone.value] = await Promise.all([
    tex('aerial.jpg', 1),
    tex('ground.png', 0, 1),
    tex('sky.png'),
    tex('zone.png'),
  ]);
  try {
    await Promise.race([
      Promise.all(['800 40px Overpass', 'italic 800 40px Overpass', '40px Shrikhand'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 1200)),
    ]);
  } catch {}
  for (const [u, v] of WALK_LAMPS) D.lamps.push([u, v, 0]);
  const LX = [...D.lamps, [80, -346], [87, -348], [44, -401], [50, -401], [55, -401]];
  U.tLamp.value = K.lampMap({ ...D, lamps: LX });
  U.tSign.value = K.signTex();
  rise = new Float32Array(2048 * 4).fill(1);
  target = new Float32Array(2048).fill(1);
  U.tRise.value = new THREE.DataTexture(rise, 2048, 1, THREE.RGBAFormat, THREE.FloatType);
  U.tRise.value.needsUpdate = true;
  D.b.forEach((b, i) => (rise[i * 4] = 1));
  // azaleas and hedges, placed by hand rules: square edges, park walks
  D.bushes = [];
  let sd = 7;
  const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (const q of D.squares) {
    if (!/Square/.test(q[0])) continue;
    const [a, b, c, d] = q[1],
      [x, v] = q[2];
    for (let i = 0; i < 34; i++) {
      const t = r() * 6.283,
        k = i % 3 ? 1 : 0.55,
        X = x + cos(t) * (c - a) * 0.42 * k,
        Z = v + sin(t) * (d - b) * 0.42 * k;
      if (abs(X - x) > 3.5 && abs(Z - v) > 3.5) D.bushes.push([X, Z, 0.7 + r() * 0.75, r() < 0.78 ? 6 : 7]);
    }
  }
  for (let v = -148; v > -470; v -= 5.5)
    for (const s of [-1, 1])
      if (hypot(4, v - D.fountain[1]) > 24)
        D.bushes.push([D.fountain[0] + s * (9.5 + r() * 3), v + r() * 2, 0.75 + r() * 0.7, r() < 0.85 ? 6 : 7]);
  skyO = K.sky();
  scene.add(skyO.mesh);
  lampField(LX);
  gR = rays(renderer, { u: K.SKYU, f: K.SKYF }, { tLamp: U.tLamp, tGround: U.tGround, uNight: U.uNight, uWet: U.uWet, tH: U.tH });
  K.SKYU.tCl.value = gR.cloud;
  say('Raising ' + D.b.length.toLocaleString() + ' buildings', 26);
  await tick();
  const pl = K.plan(D);
  pl.chunks.sort((a, b) => hypot(a.x - P.x, a.z - P.z) - hypot(b.x - P.x, b.z - P.z));
  const make = (c) => {
    const m = K.buildChunk(c, pl.near, D.nw, yearOf, boxes);
    m.userData.arch = 1;
    scene.add(m);
    walk.add(m);
  };
  let n = 0;
  for (const c of pl.chunks) {
    make(c);
    if (!(++n % 3)) {
      say('Raising ' + D.b.length.toLocaleString() + ' buildings', 26 + (26 * n) / pl.chunks.length);
      await tick();
    }
  }
  near = K.closeUp(D, pl.near, D.nw, yearOf, scene, LITE ? walk : null);
  if (!LITE) {
    near.set(20, 45);
    near.tick(P, 14);
    await tick();
  } else near.set(TINY ? 26 : 48, TINY ? 55 : 80);
  scene.add(walk.add(K.landmarks(D, gy, boxes)));
  for (const o of K.steeples(gy)) scene.add(walk.add(o));
  {
    const ST = unpack(await get('statues'));
    for (const o of statuary(ST, D, gy, K.duo)) scene.add(walk.add(o));
    for (const o of park(D, ST, gy, boxes, K.duo)) scene.add(walk.add(o));
    for (const o of waterfront(E, D, gy, boxes, OUT)) scene.add(walk.add(o));
  }
  field = () =>
    worldField(
      D,
      T,
      [...CT.map(([a, b, c, d, h]) => [a, -d, c, -b, h, [216, 208, 192]]), [118, 10, 142, 28, 13.4, [200, 190, 172]]],
      (i) => target[i],
    );
  ground = K.groundMesh(G, gy);
  scene.add(ground);
  for (const o of K.streets(D, gy)) scene.add(o);
  say('Growing the live oaks', 56);
  {
    const pre = await grown();
    T = pre ? { trees: pre.trees, pre, n: 0, nb: 0 } : await get('trees');
  }
  await tick();
  field();
  await tick();
  const SPR = sprites(renderer, T.pre?.sprite);
  leaf = K.foliage(T, D, gy, !LITE, SPR);
  wd = K.wood(T);
  T.pre = T.pb = T.own = T.h = T.b = null;
  {
    const far = await tex('../data/so/far.jpg', 1);
    SO = new South({ J: D.J, D, net, gy0: E.g0, scene, LITE, tex, SPR, far });
    E.south = SO;
  }
  const pm = K.palms(T);
  hideX = [...leaf.leaves, ...leaf.moss, ...wd.list, ...pm];
  for (const o of hideX) scene.add(o);
  await tick();
  say('Setting out the benches', 70);
  for (const o of K.furniture(D, gy, T)) scene.add(o);
  gl = K.globes(D, gy);
  farL = K.farLamps(D);
  scene.add(gl.o, gl.h, farL);
  pip = K.pipes(D, gy);
  scene.add(pip.group);
  gh = K.ghost(D.ghost, gy);
  scene.add(gh);
  D.fountain[2] = D.squares.find((q) => q[0] === 'Lafayette Square')[2];
  jets = K.spray(D.fountain, gy);
  scene.add(...jets);
  flies = K.fireflies(D, gy);
  scene.add(flies);
  flock = birds(70);
  scene.add(flock);
  if (!LITE) {
    grass = new THREE.Group();
    grass.add(K.grass(24000, 11), K.grass(24000, 38, 1));
    {
      const r = K.grass(30000, 104, 1, 1);
      r.userData.reed = 1;
      SO.reeds = r;
      r.visible = false;
      scene.add(r);
      r.userData.stay = 1;
    }
    scene.add(grass);
  }
  for (const o of K.surroundings(D, gy)) scene.add(o);
  RV = await river(OUT, E, scene, LITE, tex);
  pip.group.add(RV.pit);
  wat = K.water(gy, [-340, -770, 343, 551, 2]);
  scene.add(wat.mesh);
  rn = K.rain(LITE);
  {
    const l = K.litter(LITE);
    scene.add(l);
    dust.push(l, rn);
  }
  scene.add(rn);
  say('Starting the traffic', 82);
  await tick();
  K.far.props(scene);
  sigs = signals(D, gy, boxes);
  scene.add(sigs.group);
  net.sig = new Map((D.sig || []).map((s, i) => [s.n, i]));
  {
    const f = surface(U.tGround.value.image);
    if (LITE) letGoNow(U.tGround.value);
    D.surf = (x, z) => (z > 780 ? SO.soft(x, z) : f(x, z));
  }
  solids = new Solids(D, T, boxes);
  solids.walk = walk;
  solids.edge = E;
  solids.south = SO;
  // corners past the edge of the map: no route goes through them
  D.shut = new Set();
  (D.all || D.net).n.forEach((q, i) => {
    if (
      abs(q[0]) < 420 &&
      -q[1] < 760 &&
      -q[1] > -1300 &&
      [
        [4, 0],
        [-4, 0],
        [0, 4],
        [0, -4],
      ].some((o) => E.push(q[0] + o[0], -q[1] + o[1], 1))
    )
      D.shut.add(i);
  });
  walk.tick(P.x, P.z, 9);
  motion(await get('motion'));
  await loadCast(LITE);
  city = sim(D, T, net, solids, gy, scene, {
    hi: LITE ? 18 : 46,
    traffic: LITE ? 22 : 44,
    people: LITE ? 60 : 168,
    life: LITE ? 90 : 170,
    few: LITE ? 26 : 70,
    near: LITE ? 6 : 16,
  });
  LF = life({ D, gy, scene, city, base: city.lifeBase, n: city.LN, stage: D.stage });
  LF.onExtra((cnt, a, b, c, aim, put) => {
    for (const p of city.peds)
      if (p.i % 6 === 2 && !p.jog && !p.flee && cnt.cup < 20 && hypot(p.x - P.x, p.z - P.z) < 45) {
        city.crowd.hand(p.i, 0, a);
        put('cup', cnt.cup++, a, p.yaw);
      }
  });
  LV = lively({ D, net, city, LF, gy, P, st, snd, cam, solids, SO, scene, LITE, $ });
  city.opt.onCrash = (k) => {
    if (BK?.hit(k)) k.felled = 1;
    const d = hypot(k.x - (P.car?.x ?? P.x), k.z - (P.car?.z ?? P.z));
    if (d < 30) feel(k.J * 0.09 * (1 - d / 30), 90 + min(260, k.J * 32), [40, 30, min(160, 20 + k.J * 14)]);
    snd.crash(k.J / (1 + d * 0.05), k.c ? 'car' : k.s?.k === 't' ? 'tree' : k.s?.b || k.s?.o ? 'wall' : 'post');
    LV.crash(k);
  };
  city.opt.onKnock = (p, v) => {
    LV.knock(p);
    snd.crash(min(2, v * 0.2), 'post');
    feel(min(0.6, v * 0.06), 70);
    PLAY.crash(v * 0.5);
  };
  city.opt.onDodge = (p) => LV.dodge(p);
  city.opt.onUp = (p) => LV.up(p);
  AN = LF.animals = animals({ D, gy, scene, city, solids, LITE });
  hero();
  FACE = faceUI({ $, crowd: city.crowd, P, C, st, cam, toast, gy, leave, still });
  FACE.load?.().catch((e) => console.warn(e));
  TEA = teaGun({ scene, city, gy, solids, cam, P, snd, LV, feel });
  city.crowd.dress(city.PL, {
    kind: 'marcus',
    gait: 'walk2',
    w: false,
    skin: '#c98f68',
    top: '#f2ede2',
    bottom: '#39475a',
    hair: '#2b1c13',
    hat: 0,
    dress: 0,
    long: 0,
    cut: 0,
  });
  RV.traffic = RV.cars(city, LITE ? 6 : 14);
  S = await get('storm');
  rec = records({ D, S, T, U, st, key });
  say('Waiting for sunset', 95);
  await tick();
  under();
  maps();
  southPlaces(POI);
  D.J2 = await get('so/places');
  D.at = (n) => SO.at(n);
  {
    const c = document.createElement('canvas'),
      im = (await tex('../data/so/map.jpg', 1, 1)).image;
    c.width = im.width / 2;
    c.height = im.height / 2;
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    MAPS = [im, c];
  }
  const car0 = () => myCar;
  car0.south = () => [MAPS[0], D.J.ext];
  PLAY = play({
    pause: (...a) => pause(...a),
    nav: () => NAV,
    D,
    gy,
    scene,
    P,
    C,
    st,
    cam,
    city,
    LF,
    POI,
    solids,
    snd,
    rec,
    toast,
    travel,
    draw,
    touch,
    retime(h, m, d) {
      st.hour = h;
      st.month = m;
      st.day = d;
      lab();
      light(1);
      gR.fast(4);
    },
    hh,
    base: () => base,
    outer: () => OM,
    county: (bare) => CO && [countyMap(bare), CO.J.ext],
    phone: () => PH,
    LBL,
    car0,
  });
  DR = drone({
    scene,
    cam,
    solids,
    gy,
    down: (k) => I.k[k],
    snd,
    toast,
    $,
    subject() {
      const c = P.car || (AU.on && AU.car);
      return c
        ? { x: c.x, y: c.sy ?? gy(c.x, c.z), z: c.z, yaw: c.yaw, vx: c.vx, vz: c.vz }
        : { x: P.x, y: P.y, z: P.z, yaw: P.yaw, vx: P.vx || 0, vz: P.vz || 0 };
    },
    input() {
      const g = pad() || { x: 0, y: 0, rx: 0, ry: 0, gas: 0 },
        m = DRG;
      DRG = [0, 0];
      return {
        x: g.x + I.sx,
        y: g.y + I.sy,
        rx: g.rx,
        ry: g.ry,
        up: g.gas + (I.pads.q ? 1 : 0) - (I.pads.e ? 1 : 0),
        run: g.run || I.pads.Shift,
        dx: m[0],
        dy: m[1],
      };
    },
  });
  // for the streets, the crowd and the map, you are where the drone is
  AWAY = Object.create(P, {
    x: { get: () => DR.p.x, set() {} },
    z: { get: () => DR.p.z, set() {} },
    car: { value: null, writable: true },
    sp: { value: 0, writable: true },
  });
  NAV = gps({ D, P, st, snd, PLAY: () => PLAY, hh });
  TR = trips({ D, P, C, city, LF, gy, solids, snd, st, toast, route: PLAY.route, PLAY: () => PLAY, onEvent: tripNews });
  PW = solids.rails = parkway({ scene, D, SO, gy, LITE });
  SK = nightSky({ scene, J: await get('stars'), st });
  PH = phoneUp();
  NW = new Near({
    solids,
    ground: (x, z) =>
      x > -350 && x < 350 && z > -1268 && z < 780
        ? E.g0(x, z)
        : CO?.out(x, z)
          ? CO.gr(x, z)
          : z > 780
            ? SO.ground(x, z)
            : gy(x, z, -999),
    lit: litWall,
  });
  FW = flow({ R: renderer, near: NW, scene, patch: K.patch, U, solids });
  GL = glow({ R: renderer, near: NW });
  if (touch)
    TC = touchUI({
      ...{ $, I, act, st, P, C, toast, still },
      AU: () => AU,
      PL: () => PL,
      PLAY: () => PLAY,
      DR: () => DR,
      home: HOME,
      TEA: () => TEA,
      top: topmost,
      back,
      face: () => FACE?.open(),
    });
  HU = hurricane({
    ...{ scene, cam, D, P, C, st, snd, toast, gy, solids, TR, PH, PLAY, $, city, RV, LITE, still },
    dark: () => 1 - ss(sunD.y, -0.12, 0.16),
    when: async (h, m) => {
      st.month = m;
      await setHour(h);
      lab();
      light(1);
    },
    quiet: (q) => {
      const w = LF.S.find((s) => s.id === 'wedding');
      if (!w) return;
      w.h0 ??= w.h;
      w.h = q ? [99, 99] : w.h0;
    },
    say: (o, w) => o && LV?.say({ x: o.x, z: o.z, yaw: o.yaw, f0: 150 }, w, 0, 1),
    clip: (n) => LF.clip(n) ?? 0,
    tow: (q) => travel(q[0], -q[1]),
  });
  PN = peanuts({ scene, D, P, gy, st, snd, toast, pay: PH.pay, solids });
  snd.onSong(dj({ snd, st, STATIONS, hh, busy: () => st.mode === 'title' || !!PH.call }));
  for (const [n, k] of SO.sigN) net.sig.set(n, k);
  AU = selfDrive({
    D,
    net,
    P,
    st,
    city,
    solids,
    gy,
    snd,
    toast,
    PLAY: () => PLAY,
    route: PLAY.route,
    scene,
    drone: () => DR,
    touch,
    $,
  });
  {
    const keep = new Set([
      SO.reeds,
      sun,
      sun.target,
      hemi,
      skyO.mesh,
      SO.group,
      rn,
      ...dust,
      grass,
      flock,
      flies,
      city.crowd.mesh,
      city.low,
      city.smoke,
      ...Object.values(city.F),
      ...(city.HF || []),
    ]);
    const v = new THREE.Vector3();
    DT = scene.children.filter(
      (o) =>
        !keep.has(o) &&
        !o.userData.stay &&
        o.visible &&
        (o.isMesh || o.isGroup || o.isPoints) &&
        (o.userData.arch ||
          o.isGroup ||
          (o.geometry?.boundingSphere &&
            v.copy(o.geometry.boundingSphere.center).z < 900 &&
            o.geometry.boundingSphere.radius < 4000 &&
            o.geometry.boundingSphere.radius > 0 &&
            o.frustumCulled)),
    );
  }
  ready = true;
}
let LF,
  AN,
  PLAY,
  myCar,
  dr = null,
  busy = 0;
const dust = [],
  HOST = [],
  veil = (v) => {
    $('veil').style.opacity = v;
  };
// through the front door: the room is built on the spot, then you are standing in it
async function goIn(d) {
  if (busy) return;
  busy = 1;
  veil(1);
  snd.door();
  await new Promise((r) => setTimeout(r, Q.has('still') ? 10 : 260));
  try {
    if (d.any) {
      d.o[1] = 0;
      d.door[2] = P.y - 0.02;
      d.door[3] = d.door[2] + 3;
    }
    const I = await openRoom(d);
    P.in = I;
    I.src = d;
    scene.add(I.mesh);
    const q = I.W(I.door[0], 0.95);
    P.x = q[0];
    P.z = q[1];
    P.y = d.o[1] + I.door[2];
    P.yaw = atan2(-d.n[0], -d.n[1]);
    C.yaw = P.yaw;
    C.snap = 1;
    C.idle = 9;
    C.pit = 0.1;
    P.vx = P.vz = 0;
    HOST.length = 0;
    const S = [...I.seat.map((s) => [...s, 1]), ...I.stand.map((s) => [...s, 0])]
      .sort(() => Math.random() - 0.5)
      .slice(0, d.kind === 'home' ? 2 : 7);
    S.forEach((s, i) => {
      const id = city.inBase + i,
        w = I.W(s[0], s[1]),
        a = s[2],
        fx = sin(a),
        fz = cos(a);
      city.crowd.dress(id, s[4] ? { dress: 0 } : {});
      HOST.push([id, w[0], d.o[1] + s[3], w[1], atan2(d.a[0] * fx - d.n[0] * fz, d.a[1] * fx - d.n[1] * fz), s[4]]);
    });
    inLight();
    snd.inside(1);
    toast(d.name && !/^No address/.test(d.name) ? d.name : 'Inside');
  } catch (e) {
    console.error(e);
    P.in = null;
    toast('That door is stuck');
  }
  veil(0);
  busy = 0;
}
function inLight() {
  if (!P.in) return;
  P.in.light(sunD, 1 - U.uNight.value, LK.warm || 0, U.uNight.value);
  const u = P.in.uIn;
  U.uInA.value.copy(u.a.value);
  U.uInZ.value.copy(u.z.value);
  U.uInL.value.copy(u.l.value);
}
async function goOut() {
  if (busy || !P.in) return;
  busy = 1;
  veil(1);
  snd.door();
  await new Promise((r) => setTimeout(r, Q.has('still') ? 10 : 220));
  const I = P.in,
    d = I.d,
    q = I.W(I.door[0], -0.75);
  scene.remove(I.mesh);
  I.mesh.geometry.dispose();
  P.in = null;
  for (const h of HOST) city.crowd.set(h[0], 0, -60, 0, 0, 0, 0, 0, 0);
  HOST.length = 0;
  U.uInA.value.x = 1e6;
  U.uInZ.value.x = -1e6;
  P.x = q[0];
  P.z = q[1];
  P.y = d.o[1] + d.door[2];
  C.yaw = P.yaw = atan2(d.n[0], d.n[1]);
  C.snap = 1;
  P.vx = P.vz = 0;
  snd.inside(0);
  veil(0);
  busy = 0;
}
function hero() {
  myCar = city.put('cabrio', 27.5, -38.75, -PI / 2, { parked: 1, col: [0.86, 0.2, 0.13], mine: 1 });
  for (const o of city.cars)
    if (o !== myCar && o.parked && hypot(o.x - 27.5, o.z + 38.75) < 6.4) {
      o.x = 0;
      o.z = -4000;
    }
}

// ---------- light
const tc = new THREE.Vector3(),
  sunD = new THREE.Vector3(0, 1, 0),
  LK = { ex: 1, warm: 0, rays: 0, bloom: 0.2 };
function light(envNow) {
  const day = (st.month - 1) * 30.4 + 15,
    dec = -0.4091 * cos((6.2832 * (day + 10)) / 365),
    lat = 0.5597,
    H = (st.hour - 12.4 - (st.month > 3 && st.month < 11 ? 1 : 0)) * 0.2618,
    sa = sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(H),
    alt = Math.asin(sa),
    e = -cos(dec) * sin(H),
    n = cos(lat) * sin(dec) - sin(lat) * cos(dec) * cos(H),
    c = cos(0.29671),
    s = sin(0.29671),
    u = e * c - n * s,
    v = e * s + n * c;
  const d = sunD.set(u, sin(alt), -v).normalize(),
    a = d.y,
    dy = ss(a, -0.12, 0.16),
    up = ss(a, -0.012, 0.1),
    storm = skyO.u.storm.value;
  skyO.u.sun.value.copy(d);
  const moon = a <= 0.004;
  SK?.set();
  // moonlight comes from the moon when it is up; otherwise only the sky's own glow
  const mn = skyO.u.uMn.value,
    mu = SK ? ss(mn.y, -0.02, 0.12) * (0.25 + 0.75 * SK.moon.lit) : 1;
  skyO.u.uMl.value = mu;
  LK.dir = moon ? (mn.y > 0.08 ? mn.clone() : new THREE.Vector3(-0.45, 0.62, 0.5).normalize()) : d.clone();
  if (!moon) LK.dir.y = max(LK.dir.y, 0.05);
  LK.dir.normalize();
  const warm = Math.exp(-Math.pow(max(0, a) * 3.6, 1.25));
  LK.warm = warm * dy * (1 - storm);
  sun.color.setRGB(1, lerp(0.95, 0.53, warm), lerp(0.86, 0.22, warm));
  if (moon) sun.color.set('#8fa6d8');
  sun.intensity = moon ? 0.85 * (0.2 + 0.95 * mu) * (1 - dy) * (1 - storm) : (4 * up + 0.9 * warm * up) * (1 - storm * 0.93);
  hemi.color
    .setRGB(0.72, 0.745, 0.8)
    .lerp(new THREE.Color(0.6, 0.55, 0.76), LK.warm * 0.8)
    .lerp(new THREE.Color('#2c4070'), 1 - dy);
  hemi.groundColor
    .set('#75664f')
    .lerp(new THREE.Color('#8a4e3a'), LK.warm * 0.75)
    .lerp(new THREE.Color('#0d0e12'), 1 - dy);
  LK.hemi = hemi.intensity = (lerp(0.62, 0.4, dy) + 0.5 * dy + LK.warm * 0.35) * (1 + (1 - dy) * 1.5 * (HU?.out || 0));
  U.uNight.value = max(1 - ss(a, -0.09, 0.07), storm * 0.22) * (1 - 0.96 * (HU?.out || 0));
  U.uMonth.value = st.month;
  gl.o.material.emissiveIntensity = U.uNight.value * 6;
  gl.h.material.opacity = U.uNight.value * 0.4;
  farL.material.opacity = U.uNight.value * 0.8;
  farL.visible = U.uNight.value > 0.05;
  const f = scene.fog;
  f.color
    .setRGB(0.6, 0.7, 0.78)
    .lerp(new THREE.Color(1, 0.62, 0.46), LK.warm * 0.85)
    .lerp(new THREE.Color(0.33, 0.36, 0.39), storm)
    .lerp(new THREE.Color(0.014, 0.019, 0.036), 1 - dy);
  f.density =
    (0.0004 + LK.warm * 0.0008 + storm * 0.0014 + (1 - dy) * 0.0004) *
    (st.mode === 'sky' ? 0.4 : st.mode === 'drone' ? 0.6 : st.mode === 'plane' ? 0.4 : 1);
  U.uSunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(moon ? 0 : up * (1 - storm) * (0.35 + 0.75 * warm));
  f.density *= 1 + 1.1 * (HU?.s || 0);
  f.color.multiplyScalar(1 - 0.42 * (HU?.s || 0));
  LK.ex =
    (1 + 0.45 * (HU?.out || 0) * (1 - dy)) *
    lerp(3.1, 0.95, dy) *
    (1 + storm * lerp(0.25, 0.7, dy)) *
    (1 - LK.warm * 0.08) *
    lerp(1, 0.8, 4 * dy * (1 - dy));
  LK.flare = up * (1 - storm) * (0.5 + 0.5 * LK.warm);
  LK.air = 0.0011 + 0.0062 * LK.warm + 0.004 * storm + 0.0062 * (1 - dy) * (1 - 0.75 * skyO.u.uDark.value);
  LK.bloom = 0.16 + 0.1 * U.uNight.value + 0.07 * LK.warm;
  RTU.uSunD.value.copy(LK.dir);
  RTU.uSunI.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity);
  const q = gR.cu;
  q.uCov.value = lerp(0.64, 1, storm);
  q.uAmbT.value
    .set(0.36, 0.46, 0.64)
    .lerp(tc.set(0.27, 0.27, 0.46), LK.warm * 0.85)
    .multiplyScalar(dy)
    .add(tc.set(0.012, 0.016, 0.03).multiplyScalar(1 - 0.7 * skyO.u.uDark.value))
    .multiplyScalar(1 - storm * 0.62);
  q.uAmbB.value
    .set(0.3, 0.33, 0.38)
    .lerp(tc.set(0.33, 0.22, 0.27), LK.warm * 0.8)
    .multiplyScalar(dy)
    .add(tc.set(0.008, 0.01, 0.018).multiplyScalar(1 - 0.7 * skyO.u.uDark.value))
    .multiplyScalar(1 - storm * 0.6);
  q.uHor.value
    .set(0.62, 0.74, 0.85)
    .lerp(tc.set(1.25, 0.52, 0.27), LK.warm * 0.92)
    .multiplyScalar(dy)
    .add(tc.set(0.015, 0.02, 0.035))
    .multiplyScalar(1 - storm * 0.62);
  if (envNow) gR.fast(4);
}
const bx = new THREE.Vector3(),
  by = new THREE.Vector3(),
  fo = new THREE.Vector3();
const shL = new THREE.Vector3();
function shadow(x, y, z, R) {
  // the light turns in small steps, and the map's grid hangs off a point nearby. Shadow edges then stay put
  // between steps instead of crawling with the clock
  if (shL.dot(LK.dir) < 0.9999905) shL.copy(LK.dir);
  const L = shL,
    ax = Math.round(x / 16) * 16,
    ay = Math.round(y / 16) * 16,
    az = Math.round(z / 16) * 16;
  bx.set(0, 1, 0).cross(L).normalize();
  by.copy(L).cross(bx);
  const t = (2 * R) / sun.shadow.mapSize.x;
  fo.set(x - ax, y - ay, z - az);
  const a = Math.round(fo.dot(bx) / t) * t,
    b = Math.round(fo.dot(by) / t) * t,
    c = fo.dot(L);
  fo.set(ax, ay, az).addScaledVector(bx, a).addScaledVector(by, b).addScaledVector(L, c);
  sun.target.position.copy(fo);
  sun.position.copy(fo).addScaledVector(L, 420);
  const s = sun.shadow.camera;
  if (s.right !== R) {
    Object.assign(s, { left: -R, right: R, top: R, bottom: -R, near: 5, far: 900 });
    s.updateProjectionMatrix();
    sun.shadow.normalBias = R / 1500;
    const M = sun.shadow.mapSize.x;
    U.uShR.value = max(1, (0.022 * M) / (2 * R));
    U.uShK.value = (895 * 0.013) / ((U.uShR.value * 2 * R) / M);
  }
}

// ---------- years and storms
const STORY = [
  [1820, 'Before the squares reached this far south.'],
  [1839, 'Lafayette Square and Madison Square are laid out around now.'],
  [1847, 'Monterey Square is laid out. Houses go up on Jones Street first.'],
  [1852, 'Rows fill Taylor and Gordon Streets. Forsyth Park is taking shape to the south.'],
  [1858, 'The fountain arrives in Forsyth Park.'],
  [1861, 'War stops work on the Mercer and Hardee houses.'],
  [1868, 'Building starts again around Monterey Square.'],
  [1876, 'Work on Mickve Israel’s Gothic synagogue. Streetcars open the land around the park, and the Victorian blocks begin.'],
  [1896, 'The Cathedral’s two spires are finished.'],
  [1900, 'The Victorian blocks are filling in.'],
  [1919, 'The Armstrong mansion is finished.'],
  [1962, 'A frame house still stands at 20 East Gaston.'],
  [1963, 'The house at 20 East Gaston is torn down soon after this.'],
  [2019, 'Nearly everything you see is up.'],
  [2026, 'Today.'],
];
function years() {
  const y = st.year;
  D.b.forEach((b, i) => {
    target[i] = (yearOf(b) || 1900) <= y ? 1 : 0;
  });
  target[2044] = y >= 1900 ? 1 : 0;
  $('yearO').textContent = y;
  const n = D.b.filter((b, i) => target[i]).length;
  $('story').textContent =
    [...STORY].reverse().find((s) => s[0] <= y)[1] +
    (y < 2026
      ? ` About ${(Math.round(n / 10) * 10).toLocaleString()} of today’s ${D.b.length.toLocaleString()} buildings were standing.`
      : '');
  gh.visible = y >= 1963;
  if (ready && y !== years.y) {
    clearTimeout(fieldT);
    fieldT = setTimeout(() => {
      field();
      gR.fast(5);
    }, 350);
  }
  years.y = y;
}
const texC = {};
function key() {
  return st.storm ? st.storm + (st.blocked ? '_off' : '_on') : '';
}
function storm() {
  const k = key();
  for (const b of $('stormSeg').querySelectorAll('[data-s]')) b.setAttribute('aria-pressed', b.dataset.s === st.storm);
  $('drains').setAttribute('aria-pressed', st.blocked);
  $('drains').disabled = !st.storm;
  $('min').disabled = !st.storm;
  if (k && !texC[k]) {
    const t = new THREE.TextureLoader().load('img/' + k + '.png');
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.NoColorSpace;
    texC[k] = t;
  }
  if (k) wat.u.tS.value = texC[k];
  wat.mesh.visible = !!k;
  minute();
}
// the pink part of a slider, up to where the thumb is
function fill(r) {
  r.style.setProperty('--v', (100 * (r.value - r.min)) / (r.max - r.min) + '%');
}
addEventListener('input', (e) => e.target.type === 'range' && fill(e.target), true);
function minute() {
  const k = key(),
    m = st.min;
  wat.u.uF.value = max(0, min(29, m / 3 - 1));
  $('min').value = m;
  fill($('min'));
  $('minO').textContent = st.storm ? Math.floor(m) + ' min' : '';
  const i = Math.round(wat.u.uF.value),
    s = S[k];
  $('stormT').textContent = !k
    ? 'Choose a storm to see which blocks flood.'
    : `${st.storm === 'ten' ? '2.84' : '4.17'} inches falls in the first hour. ${m < 3 ? 'Water starts to gather.' : `${Math.round(s.wet[i])}% of the paving on this map has two inches of water on it, and ${Math.round(s.deep[i])}% has more than six inches.`}`;
  if (st.sel?.b) rec.card(st.sel);
}
function under() {
  const L = D.pipes.reduce((s, p) => s + p.l.slice(1).reduce((a, q, i) => a + hypot(q[0] - p.l[i][0], q[1] - p.l[i][1]), 0), 0);
  $('underT').textContent =
    `${(L / 1609).toFixed(1)} miles of storm drain. Pink posts are street inlets and gray ones are manholes. Tap a pipe for details.`;
}

// ---------- map
let base, OM;
const WET = -1040; // mean low water, in the survey's centimetres
function maps() {
  {
    const im = RV.map.image;
    OM = document.createElement('canvas');
    OM.width = im.width;
    OM.height = im.height;
    const x = OM.getContext('2d');
    x.drawImage(im, 0, 0);
    // the aerial photograph in the map's own colours, with the river filled in from the survey's heights
    x.globalCompositeOperation = 'color';
    x.fillStyle = MAP.built;
    x.fillRect(0, 0, OM.width, OM.height);
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = '#8d6a92';
    x.fillRect(0, 0, OM.width, OM.height);
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = MAP.land + 'a0';
    x.fillRect(0, 0, OM.width, OM.height);
    {
      const w = E.w,
        h = E.g.length / w,
        s = document.createElement('canvas');
      s.width = w;
      s.height = h;
      const y = s.getContext('2d'),
        I = y.createImageData(w, h);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const k = (j * w + i) * 4;
          I.data[k] = 38;
          I.data[k + 1] = 96;
          I.data[k + 2] = 112;
          // heights are in centimetres; the rows run south to north
          I.data[k + 3] = Math.max(0, Math.min(255, (WET - E.g[(h - 1 - j) * w + i]) * 4));
        }
      y.putImageData(I, 0, 0);
      x.imageSmoothingQuality = 'high';
      x.drawImage(s, 0, 0, OM.width, OM.height);
    }
    x.lineCap = x.lineJoin = 'round';
    for (const [w, c] of [
      [8, MAP.edge],
      [5, MAP.fast],
    ])
      for (const k in E.R) {
        x.lineWidth = w;
        x.strokeStyle = c;
        x.beginPath();
        E.R[k].P.forEach((q, i) => x[i ? 'lineTo' : 'moveTo']((q[0] + 1700) / 2, (3060 + q[1]) / 2));
        x.stroke();
      }
  }
  base = document.createElement('canvas');
  base.width = 1400;
  base.height = 4096;
  const x = base.getContext('2d'),
    p = (u, v) => [(u + 350) * 2, (1268 - v) * 2],
    poly = (r, f) => {
      x.beginPath();
      r.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...p(q[0], q[1])));
      x.closePath();
      x.fillStyle = f;
      x.fill();
    };
  x.fillStyle = MAP.land;
  x.fillRect(0, 0, 1400, 4096);
  x.lineCap = x.lineJoin = 'round';
  for (const w of D.walks) poly(w, MAP.walk);
  for (const q of D.squares)
    if (/Square/.test(q[0])) {
      const [a, b, c, d] = q[1];
      poly(
        [
          [a, b],
          [c, b],
          [c, d],
          [a, d],
        ],
        MAP.park,
      );
    } else if (/Forsyth/.test(q[0])) {
      const [a, b, c, d] = q[1];
      poly(
        [
          [a, b],
          [c, b],
          [c, d],
          [a, d],
        ],
        MAP.park,
      );
    }
  for (const pass of [0, 1])
    for (const e of D.net.e) {
      x.strokeStyle = pass ? (e.k === 2 ? MAP.main : MAP.road) : MAP.edge;
      x.lineWidth = (e.k === 2 ? 19 : 15) + (pass ? 0 : 5);
      x.beginPath();
      e.p.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...p(...q)));
      x.stroke();
    }
  x.strokeStyle = MAP.path;
  x.lineWidth = 5;
  for (const w of D.ppaths) {
    x.beginPath();
    w.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...p(...q)));
    x.stroke();
  }
  for (const b of D.b)
    for (const r of b.r) {
      const [a, c] = p(r[0], r[3]);
      x.fillStyle = b.lane ? MAP.shed : b.j.place.length ? MAP.old : MAP.built;
      x.fillRect(a, c, (r[2] - r[0]) * 2, (r[3] - r[1]) * 2);
    }
  for (const [u, v] of [
    [282, 315],
    [156, -20],
    [70, -19],
  ]) {
    const [a, c] = p(u, v);
    x.fillStyle = MAP.church;
    x.fillRect(a - 26, c - 17, 52, 34);
  }
  {
    const [a, c] = p(...D.fountain);
    x.fillStyle = HAINT;
    x.beginPath();
    x.arc(a, c, 19, 0, 7);
    x.fill();
  }
}
/*LBLN*/ const LBL = [
  ['Tybee Island', 24500, -300, 80],
  ['Fort Pulaski', 19894, 947, 80],
  ['Wilmington Island', 11500, -3300, 80],
  ['Garden City', -6733, 2936, 80],
  ['The port', -5400, 4700, 80],
  ['Pooler', -15172, 501, 80],
  ['Savannah/Hilton Head Airport', -11300, 3400, 80],
  ['Port Wentworth', -8682, 6364, 80],
  ['Southside', -300, -8700, 80],
  ['Sandfly', 4500, -8300, 80],
  ['Isle of Hope', 6350, -8700, 80],
  ['Thunderbolt', 5284, -2800, 80],
  ['Ardsley Park', 700, -2900, 80],
  ['Hunter Army Airfield', -2500, -6900, 80],
  ['Truman Parkway', 3700, -8900, 80],
  ['Oglethorpe Mall', 44, -7561, 80],
  ['Armstrong Campus', -3034, -11872, 80],
  ['Savannah Mall', -4540, -11500, 80],
  ['Victory Drive', 1700, -2330, 80],
  ['Wormsloe', 5900, -10100, 80],
  ['Windsor Forest', -329, -11081, 80],
  ['Vernon River', 1700, -11000, 80],
  ['Skidaway River', 7300, -9500, 80],
  ['Downtown', 0, 500, 80],
  ['River Street', 120, 1206, 26],
  ['City Hall', 18, 1137, 22],
  ['Johnson Square', 15, 998, 24],
  ['Wright Square', 11, 768, 24],
  ['Chippewa Square', 7, 515, 24],
  ['Ellis Square', -206, 998, 24],
  ['Reynolds Square', 236, 998, 24],
  ['Telfair Square', -211, 768, 24],
  ['Oglethorpe Square', 234, 768, 24],
  ['Orleans Square', -214, 516, 24],
  ['Colonial Park Cemetery', 295, 530, 22],
  ['Talmadge Memorial Bridge', -950, 1650, 28],
  ['Hutchinson Island', -150, 2000, 28],
  ['Forsyth Park', -2, -400, 46],
  ['Monterey Square', 0, 0, 24],
  ['Madison Square', 6, 254, 24],
  ['Lafayette Square', 224, 253, 24],
  ['Pulaski Square', -216, 256, 24],
  ['Chatham Square', -219, 0, 24],
  ['Taylor Square', 224, -3, 24],
  ['Cathedral of St. John', 282, 315, 22],
  ['Mickve Israel', 84, -19, 20],
  ['Mercer House', -69, -18, 20],
];
const bigMap = (on) => PLAY.bigMap(on);
$('mini').onclick = () => bigMap(true);
async function travel(x, z) {
  const n = D.nearest(x, -z, 400, 1);
  if (!n) return;
  const far = CO?.out(x, z);
  if (z > 600 || far) {
    veil(1);
    P.x = x;
    P.z = z;
    if (far) await CO.arrive(cam, P);
    else await SO.arrive(x, z, city, cam, P);
    veil(0);
  } else if (P.z > 780) P.z = z;
  if (st.mode === 'sky') sky(false);
  const [u, v] = n.q,
    [dx, dv] = n.t;
  if (P.car) {
    const c = P.car,
      q = D.along(n.e, n.s, n.e.o ? 0 : 1.8);
    c.x = q[0];
    c.z = -q[1];
    c.yaw = atan2(dx, -dv);
    c.vx = c.vz = c.w = 0;
    C.yaw = c.yaw;
  } else {
    const near = n.d > 14 && z < 780 ? [x, -z] : [u + dv * 7.2, v - dx * 7.2];
    P.x = near[0];
    P.z = -near[1];
    const h = solids.push(P.x, P.z, 0.4);
    if (h) {
      P.x = h.x;
      P.z = h.z;
    }
    C.yaw = P.yaw = atan2(dx, -dv);
    const o = city.put(myCar.type === 'cabrio' ? 'cabrio' : 'sedan', 0, -4000, 0, { parked: 1 });
    city.cars.splice(city.cars.indexOf(o), 1);
    if (hypot(myCar.x - P.x, myCar.z - P.z) > 40) {
      // the car waits at the first free piece of curb
      const w = n.e.m ? n.e.m.R[0] / 10 - 1.1 : n.e.w ? n.e.w / 2 - 1.1 : 4.1;
      for (const k of [5, 11, -7, 17, -13, 24, -20, 32]) {
        const s1 = n.s + k;
        if (s1 < 2 || s1 > n.e.len - 2) continue;
        const q = D.along(n.e, s1, max(1.6, w));
        if (city.cars.some((o) => o !== myCar && hypot(o.x - q[0], o.z + q[1]) < 5.4) || solids.push(q[0], -q[1], 0.95)) continue;
        myCar.x = q[0];
        myCar.z = -q[1];
        myCar.yaw = atan2(q[2], -q[3]);
        myCar.gy = null;
        break;
      }
    }
  }
  C.idle = 9;
  C.snap = 1;
  px.cut();
}

// ---------- picking (records)
const ray = new THREE.Raycaster(),
  V2 = new THREE.Vector2(),
  b3 = new THREE.Box3(),
  hit = new THREE.Vector3();
function pick(x, y) {
  V2.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
  ray.setFromCamera(V2, cam);
  const R = ray.ray;
  let best = 1e9,
    sel = null;
  const cand = (d, s) => {
      if (d < best) {
        best = d;
        sel = s;
      }
    },
    box = (a, b, c, d, e, f, s, k = 0) => {
      b3.min.set(a, b, c);
      b3.max.set(d, e, f);
      if (R.intersectBox(b3, hit)) cand(hit.distanceTo(R.origin) - k, s);
    },
    o = R.origin;
  if (!st.under) {
    D.b.forEach((b, i) => {
      if (rise[i * 4] < 0.5) return;
      for (const r of b.r) box(r[0], b.z, -r[3], r[2], b.z + r[4], -r[1], { b });
    });
    box(-1.7, 0, -1.7, 1.7, 17, 1.7, rec.monCard, 1);
    const g = D.ghost.r[0];
    if (gh.visible) box(g[0], 0, -g[3], g[2], g[4], -g[1], rec.ghostCard());
    const ch = (n, w, src) =>
      CT.forEach(([a, b, c, d, h]) => {
        if (n[0] <= a && a < n[1] && n[2] <= b && b < n[3]) box(a, 0, -d, c, h, -b, rec.markCard(w[0], w[1], src));
      });
    ch(
      [240, 340, 290, 340],
      [
        'Cathedral Basilica of St. John the Baptist',
        'Dedicated in 1876, with the spires and white stucco added in 1896. Fire gutted it in 1898. The crosses on the spires are more than 200 feet up.',
      ],
      'USGS laser survey, OpenStreetMap, SAH Archipedia, Wikimedia Commons photographs',
    );
    ch(
      [110, 180, -40, 0],
      [
        'Wesley Monumental United Methodist Church',
        'Built from 1875 as a memorial to John and Charles Wesley; the spires came in 1895. The two towers differ, and the red door is reached by a double stair of 1926-27.',
      ],
      'USGS laser survey, OpenStreetMap, SAH Archipedia, Wikimedia Commons photographs',
    );
    ch(
      [-110, -40, 220, 250],
      [
        'St. John’s Episcopal Church',
        'Calvin Otis designed it in the manner of an English parish church, built 1852-53. The spire is copper, and the belfry holds bells dated 1854.',
      ],
      'USGS laser survey, OpenStreetMap, National Register, Wikimedia Commons photographs',
    );
    const F = D.fountain;
    box(
      F[0] - 6,
      0,
      -F[1] - 6,
      F[0] + 6,
      7,
      -F[1] + 6,
      rec.markCard(
        'Forsyth Park fountain',
        'Cast iron, installed in 1858. The city dyes the water green for St. Patrick’s Day.',
        'OpenStreetMap',
      ),
    );
  }
  const seg = (A, B, r, s) => {
    const Pt = new THREE.Vector3(),
      d2 = R.distanceSqToSegment(new THREE.Vector3(...A), new THREE.Vector3(...B), Pt),
      d = Pt.distanceTo(o),
      rr = max(r, d * 0.008);
    if (d2 < rr * rr) cand(d - r, s);
  };
  if (st.under) {
    for (const p of pip.pick) seg(p.A, p.B, p.r + 0.25, rec.pipeCard(p));
  } else
    for (const t of T.trees) {
      if (hypot(t[0] - o.x, -t[1] - o.z) > (st.mode === 'sky' ? 1200 : 60)) continue;
      const h = t[3] === 2 ? K.palmH(t) + 1 : max(2.5, (t[6] || 4) * (st.mode === 'sky' ? 0.9 : 0.4));
      seg([t[0], t[2], -t[1]], [t[0], t[2] + h, -t[1]], st.mode === 'sky' ? max(0.6, t[7] * 0.55) : 0.4, rec.treeCard(t));
    }
  return sel;
}

// ---------- input
const I = { k: {}, sx: 0, sy: 0, drag: null, pads: {} },
  KEY = (e) => (e.code === 'Space' ? 'space' : e.key.length === 1 ? e.key.toLowerCase() : e.key),
  cv = $('c'),
  down = (k) => I.k[k] || I.pads[k];
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && /INPUT|SELECT/.test(e.target.tagName)) e.target.blur();
  else if (/INPUT|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = KEY(e);
  if (e.key === 'Escape') {
    if (!back() && ready && !/load|title|intro/.test(st.mode)) pause(true);
    return;
  }
  if (!ready || st.mode === 'load' || st.mode === 'title' || st.mode === 'intro') {
    return;
  }
  if (e.target.tagName === 'BUTTON' && (k === 'space' || k === 'Enter')) return;
  if (/^Arrow|space/.test(k)) e.preventDefault();
  if (e.repeat) {
    I.k.Shift = e.shiftKey;
    return;
  }
  I.k[k] = 1;
  I.k.Shift = e.shiftKey;
  act(k);
});
addEventListener('keyup', (e) => {
  delete I.k[KEY(e)];
  I.k.Shift = e.shiftKey;
});
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  $('lost').hidden = false;
});
addEventListener('blur', () => {
  I.k = {};
  I.pads = {};
});
let teaN = 0;
// the squirt gun, out or away
function tea(v) {
  if (P.car || P.in || st.mode !== 'street') return;
  if (TEA.show(v) && !touch && !teaN++) toast('Hold the mouse button to squirt');
}
// what is on top of the game right now, if anything
const topmost = () =>
  FACE?.on
    ? 'face'
    : !$('map').hidden
      ? 'map'
      : PZ
        ? 'menu'
        : PLAY?.S.photo
          ? 'photo'
          : PH?.on
            ? 'phone'
            : !$('done').hidden
              ? 'done'
              : !$('card').hidden
                ? 'card'
                : st.mode === 'sky'
                  ? 'sky'
                  : '';
function back() {
  const k = topmost();
  if (k === 'face') FACE.close(true);
  else if (k === 'map') bigMap(false);
  else if (k === 'menu') pause(false);
  else if (k === 'photo') PLAY.photo(false);
  else if (k === 'phone') PH.close();
  else if (k === 'done') $('done').hidden = true;
  else if (k === 'card') rec?.close();
  else if (k === 'sky' && touch) sky(false);
  else return false;
  return true;
}
function act(k) {
  if (FACE?.on) return;
  if (!$('map').hidden && k !== 'm') return;
  if (st.mode === 'plane' && !/^[thmnrbip]$/.test(k)) {
    PL.key(k);
    return;
  }
  if (st.mode === 'drone' && !/^[xthmi]$/.test(k)) {
    if (k === 'f') fly(false);
    else DR.key(k, draw);
    return;
  }
  if (PLAY.S.photo) {
    if (k === 'p') PLAY.photo(false);
    else if (k === 'space' || k === 'Enter') PLAY.snap();
    return;
  }
  if (k === 'i') {
    PH.toggle();
    return;
  }
  if (k === 'k' && st.mode === 'street') {
    if (!skipAhead()) toast('Set a place on the GPS and get in the car first');
    return;
  }
  if (k === 'm') bigMap($('map').hidden);
  else if (k === 'n') {
    PLAY.S.tab = 'gps';
    PLAY.guide(true);
    $('gpsQ')?.focus();
  } else if (k === 'b') PLAY.guide($('guide').hidden);
  else if (k === 'p' && st.mode === 'street') PLAY.photo(true);
  else if (k === 'j' && st.mode === 'street') PLAY.use();
  else if (k === 'x') fly();
  else if (k === 'z' && st.mode === 'street') AU.toggle();
  else if (k === 't') sky(st.mode !== 'sky');
  else if (k === 'h') {
    st.hud = !st.hud;
    ui();
  } else if (st.mode === 'sky') return;
  else if (k === 'f' || k === 'Enter') {
    if (HU?.use()) return;
    if (P.in) {
      const q = P.in.W(P.in.door[0], 0.6);
      hypot(P.x - q[0], P.z - q[1]) < 1.7 ? goOut() : toast('Walk back to the front door to leave');
    } else P.car ? leave() : dr ? goIn(dr) : board();
  } else if (k === '1') tea();
  else if (k === 'r') tune(1);
  else if (k === 'g') {
    snd.horn(P.car ? 1 : 0.15);
    if (P.car) LV.horn();
  } else if (k === 'v') {
    C.view = (C.view + 1) % (P.car ? 3 : 2);
  } else if (k === 'space') {
    if (!P.car && !P.air && !P.get) {
      P.vy = 4.5;
      P.air = 1;
    }
  } else if (k === 'i') {
    const s = pick(innerWidth / 2, innerHeight * 0.42);
    s ? rec.card(s) : toast('Nothing there to read');
  }
}
cv.addEventListener('pointerdown', (e) => {
  snd.start();
  if (st.mode === 'intro') {
    skip();
    return;
  }
  I.drag = [e.clientX, e.clientY, e.clientX, e.clientY, e.pointerId];
  if (TEA?.out && !touch && e.button === 0) TEA.on = true;
  if (st.mode !== 'sky') cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', (e) => {
  const d = I.drag;
  if (!d || d[4] !== e.pointerId || st.mode === 'sky') return;
  const k = touch ? 0.0062 * (TC?.look || 1) : 0.0042;
  if (st.mode === 'drone') {
    DRG[0] += (e.clientX - d[2]) * k * 0.8;
    DRG[1] -= (e.clientY - d[3]) * k * 0.7;
    d[2] = e.clientX;
    d[3] = e.clientY;
    return;
  }
  C.yaw -= (e.clientX - d[2]) * k;
  C.pit = clamp(C.pit + (e.clientY - d[3]) * k * 0.8, P.car ? -0.55 : -1.35, 1.15);
  d[2] = e.clientX;
  d[3] = e.clientY;
  if (hypot(d[2] - d[0], d[3] - d[1]) > 6) C.idle = 0;
});
addEventListener('pointerup', (e) => {
  if (TEA && !touch) TEA.on = false;
  const d = I.drag;
  I.drag = null;
  if (
    d &&
    e.target === cv &&
    hypot(e.clientX - d[0], e.clientY - d[1]) < 6 &&
    ready &&
    !PLAY.S.photo &&
    !TEA?.out &&
    (st.mode === 'sky' || (st.mode === 'street' && !touch)) &&
    e.clientX > st.split * innerWidth
  ) {
    const s = pick(e.clientX, e.clientY);
    s ? rec.card(s) : rec.close();
  }
});
cv.addEventListener(
  'wheel',
  (e) => {
    if (PLAY?.S.photo) {
      PLAY.S.fov = clamp(PLAY.S.fov * (1 + e.deltaY * 0.001), 14, 70);
      e.preventDefault();
    } else if (st.mode === 'drone') {
      DR.zoom(e.deltaY * 0.001);
      e.preventDefault();
    } else if (st.mode === 'street') {
      C.d = clamp(C.d * (1 + e.deltaY * 0.001), 2.4, 11);
      e.preventDefault();
    }
  },
  { passive: false },
);
let TC = null;
// on its own site the game can live on the home screen and keep its files on the phone
const HOME = top === self && /github\.io$|^localhost$|^127\./.test(location.hostname) && 'serviceWorker' in navigator;
if (HOME && !Q.has('still') && !Q.has('nosw')) navigator.serviceWorker.register('sw.js').catch(() => {});
const pad = () => {
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (!g) return null;
  const z = (v) => (abs(v) < 0.14 ? 0 : v),
    b = (i) => g.buttons[i]?.value || 0;
  for (const [i, k] of [
    [3, 'f'],
    [15, 'r'],
    [9, 'm'],
    [11, 'v'],
  ]) {
    const d = b(i) > 0.5;
    if (d && !pad['b' + i]) act(k);
    pad['b' + i] = d;
  }
  return {
    x: z(g.axes[0] || 0),
    y: -z(g.axes[1] || 0),
    rx: z(g.axes[2] || 0),
    ry: z(g.axes[3] || 0),
    gas: b(7) - b(6),
    hand: b(0) > 0.5 || b(5) > 0.5,
    run: b(0) > 0.5 || b(10) > 0.5,
  };
};

// ---------- in and out of cars
const doorOf = (c, s = 1) => [c.x + cos(c.yaw) * s * (c.hw + 0.55), c.z - sin(c.yaw) * s * (c.hw + 0.55)];
function nearCar() {
  let b = 3.1,
    r = null;
  for (const c of city.cars) {
    if (!c.parked || c.live || abs(c.x - P.x) > 5 || abs(c.z - P.z) > 5) continue;
    const t = city.boxHit(c, P.x, P.z, 1.9);
    if (!t) continue;
    const d = 1.9 - t.p;
    if (d < b) {
      b = d;
      r = c;
    }
  }
  return r;
}
function board() {
  const c = nearCar();
  if (!c) {
    toast('No car close enough');
    return;
  }
  if (!P.get) P.get = { c, t: 0 };
}
function enter(c = nearCar()) {
  if (!c) {
    toast('No car close enough');
    return;
  }
  P.get = null;
  P.vx = P.vz = 0;
  C.ease = 1;
  C.rev = 0;
  P.car = c;
  myCar = c;
  AU.last = c;
  if (AU.on) AU.disengage();
  c.parked = 0;
  c.on = 1;
  C.yaw = wrap(C.yaw);
  C.idle = 9;
  snd.door();
  setTimeout(() => P.car && dial(snd.st), 500);
  ui();
}
function leave() {
  const c = P.car;
  if (AU.on && hypot(c.vx, c.vz) <= 4) AU.disengage();
  if (hypot(c.vx, c.vz) > 4) {
    toast('Slow down first');
    return;
  }
  let p = doorOf(c, 1);
  if (solids.push(...p, 0.3)) {
    const q = doorOf(c, -1);
    if (!solids.push(...q, 0.3)) p = q;
  }
  P.x = p[0];
  P.z = p[1];
  P.y = gy(P.x, P.z) + 0.02;
  P.yaw = wrap(c.yaw + PI / 2);
  P.vx = P.vz = P.vy = P.am = 0;
  P.car = null;
  C.ease = 1;
  C.fy = P.y;
  c.parked = 1;
  c.on = 0;
  c.vx = c.vz = c.w = 0;
  c.brake = 0;
  c.gy = null;
  c.roll = c.pitch = 0;
  C.view = min(C.view, 1);
  snd.door();
  ui();
}
function tune(d) {
  dial(snd.station(d));
}
let toT = 0;
const toast = (s) => {
  const t = $('toast');
  t.textContent = s;
  t.style.opacity = 1;
  toT = 2.2;
};

// ---------- modes
function fly(on = st.mode !== 'drone') {
  P.get = null;
  if (on && P.in) {
    toast('Step outside to launch the drone');
    return;
  }
  if (on === (st.mode === 'drone')) return;
  if (st.mode === 'sky') sky(false);
  px.cut();
  if (on) {
    if (hall) toast('Drone launched indoors');
    PLAY.guide(false);
    PLAY.photo(false);
    P.vx = P.vz = 0;
    st.mode = 'drone';
    DR.launch(P.car?.x ?? P.x, P.y, P.car?.z ?? P.z, C.yaw, P.car ? 0 : 1);
    if (AU.on && P.car) DR.key('l');
  } else {
    // let go of the bar and you are standing wherever you flew to
    if (DR.man.on) {
      const q = [DR.p.x, DR.p.z];
      for (let i = 0; i < 12; i++) {
        const h = solids.push(q[0], q[1], 0.4);
        if (!h) break;
        q[0] = h.x + h.nx * 0.3;
        q[1] = h.z + h.nz * 0.3;
      }
      P.x = q[0];
      P.z = q[1];
      P.y = gy(P.x, P.z) + 0.02;
      P.yaw = DR.yaw;
      C.fy = P.y;
    }
    DR.land();
    st.mode = 'street';
    C.snap = 1;
  }
  light();
  ui();
}
function sky(on) {
  if (st.mode === 'drone') fly(false);
  P.get = null;
  if (on && P.in) {
    goOut();
    return;
  }
  if (on === (st.mode === 'sky')) return;
  px.cut();
  if (on) {
    st.mode = 'sky';
    orbit.enabled = true;
    const x = P.car?.x ?? P.x,
      z = P.car?.z ?? P.z;
    orbit.target.set(x, 3, z);
    cam.position.set(x - sin(C.yaw) * 110 - 30, 92, z - cos(C.yaw) * 110);
    cam.fov = 40;
  } else {
    st.mode = 'street';
    orbit.enabled = false;
    split(0);
    if (st.under) open(null);
    C.snap = 1;
  }
  cam.updateProjectionMatrix();
  light();
  ui();
}
function ui() {
  const s = st.mode === 'street',
    k = st.mode === 'sky',
    dn = st.mode === 'drone',
    h = st.hud;
  $('hud').hidden = !(s && h);
  $('bOpen').hidden = !((s || k || dn || st.mode === 'plane') && h);
  $('phO').hidden = !h || st.mode === 'title' || st.mode === 'load';
  if (!h) PH?.close();
  $('dr').hidden = !dn;
  $('pl').hidden = !(st.mode === 'plane' && h);
  document.body.classList.toggle('flying', st.mode === 'plane');
  $('dr').classList.toggle('bare', !h);
  $('bDrone').textContent = dn ? 'Land the drone' : 'Drone';
  $('bDrone').hidden = k;
  $('bSky').hidden = dn;
  $('split').hidden = !k || !h;
  $('bSky').textContent = k ? 'Back to the street' : 'Sky view';
  $('gauge').hidden = !P.car;
  $('dock').classList.toggle('drop', s);
  if (k && h) {
    $('dock').hidden = $('tabs').hidden = false;
    if (tab === 'keys') open('light');
  } else if (!PZ) $('dock').hidden = true;
  $('bMenu').hidden = k;
  $('bGuide').hidden = $('bMap').hidden = k || dn;
  $('bFly').hidden = st.mode === 'plane';
  if (!s && PLAY?.S.photo) PLAY.photo(false);
  AU?.ui();
  hints();
}
let hT = 14;
function hints() {
  const L =
    st.mode === 'plane'
      ? [
          ['W S', 'Power'],
          ['Arrows', 'Fly'],
          ['V', 'Seat'],
          ['L', 'Flaps'],
          ...(PL?.on?.k === 'jet' ? [['C', 'Wheels']] : []),
          ['Y', 'Flying help'],
          ['F', 'Get out'],
        ]
      : P.car
        ? [
            ['N', 'GPS'],
            ['R', 'Radio'],
            ['Space', 'Handbrake'],
            ['F', 'Get out'],
          ]
        : [
            ['W A S D', 'Walk'],
            ['Shift', 'Run'],
            ['Z', 'Call your car'],
            ['1', 'Sweet tea'],
            ['I', 'Phone'],
            ['M', 'Map'],
          ];
  $(st.mode === 'plane' ? 'plK' : 'hint').innerHTML = touch ? '' : L.map(([a, b]) => `<span><kbd>${a}</kbd>${b}</span>`).join('');
  $('plK').hidden = st.mode !== 'plane';
  $('hint').style.opacity = $('plK').style.opacity = 1;
  hT = 14;
}
// ---------- the pause screen: the game holds still behind it, and one section is open at a time
let PZ = false;
const SECT = { guide: 'bGuide', mix: 'bSnd', dock: 'bMenu' };
function pause(on, s = null, t = null) {
  if (on && !PZ) {
    I.k = {};
    I.pads = {};
    PH?.close();
    rec?.close();
    $('pzN').textContent = town0() || wName;
    $('pzD').textContent = `${LF.DAY[st.day]}, ${hh(st.hour)}. $${(PH?.cash ?? 0).toFixed(2)} in your wallet.`;
  }
  PZ = on;
  $('pz').hidden = !on;
  document.body.classList.toggle('pz', on);
  document.body.classList.toggle('sub', !!s);
  if (s !== 'guide') document.body.classList.remove('guiding');
  for (const k in SECT) {
    if (k !== 'dock' || st.mode !== 'sky') $(k).hidden = s !== k;
    $(SECT[k]).setAttribute('aria-pressed', s === k && t !== 'keys');
  }
  $('bKeys').setAttribute('aria-pressed', t === 'keys');
  if (s === 'dock') {
    if (tab !== (t || (tab === 'keys' ? 'light' : tab) || 'light')) open(t || 'light');
    $('tabs').hidden = t === 'keys';
    $('dockH').firstElementChild.textContent = t === 'keys' ? 'Controls' : 'Light and weather';
  } else if (st.mode === 'sky') $('tabs').hidden = false;
  if (s === 'mix') $('mxS').textContent = STATIONS[snd.st];
  if (!on) ui();
}
// what the section list does when you press the one that is already open
const sect = (s, t) =>
  pause(true, $(s).hidden || (s === 'dock' && ($('bKeys').ariaPressed === 'true') !== (t === 'keys')) ? s : null, t);
$('bOpen').onclick = () => pause(true);
$('bBack').onclick = () => pause(false);
$('bPh').onclick = () => {
  pause(false);
  PH.toggle();
};
$('bGuide').onclick = () => {
  if (st.mode === 'sky') sky(false);
  $('guide').hidden ? PLAY.guide(true) : pause(true);
};
$('bFace').onclick = () => {
  pause(false);
  FACE.open();
};
$('bFly').onclick = () => {
  pause(false);
  goPlane('prop');
};
$('bMap').onclick = () => {
  pause(false);
  bigMap(true);
};
$('act').onclick = (e) => {
  const c = P.in || dr ? { k: 'F' } : PLAY.context(nearCar());
  c?.k === 'F' ? act('f') : PLAY.use();
  e.currentTarget.blur();
};
$('lensX').onclick = () => PLAY.photo(false);
$('lensG').onclick = (e) => {
  PLAY.snap();
  e.target.blur();
};
const mute = (m) => {
  $('sndM').setAttribute('aria-pressed', !m);
  $('mxM').setAttribute('aria-pressed', !m);
  snd.mute(m);
};
$('bDrone').onclick = (e) => {
  pause(false);
  fly();
  e.target.blur();
};
for (const [i, k] of [
  ['drP', 'p'],
  ['drR', 'r'],
  ['drL', 'l'],
  ['drO', 'o'],
  ['drV', 'v'],
  ['drK', 'k'],
])
  $(i).onclick = (e) => {
    DR.key(k, draw);
    e.target.blur();
  };
$('bSky').onclick = (e) => {
  pause(false);
  sky(st.mode !== 'sky');
  e.target.blur();
};
$('bMenu').onclick = () => {
  lab();
  sect('dock');
};
$('bKeys').onclick = () => sect('dock', 'keys');
for (const i of ['mxM', 'sndM'])
  $(i).onclick = (e) => {
    snd.start();
    mute(e.target.getAttribute('aria-pressed') === 'true');
    e.target.blur();
  };
// the mixer
$('bSnd').onclick = () => {
  snd.start();
  sect('mix');
};
// on a phone these open straight from its own menu, so closing one goes back to the game
$('mxX').onclick = $('dockX').onclick = () => pause(!touch);
$('mxP').onclick = $('mxN').onclick = (e) => {
  tune(e.currentTarget.id === 'mxN' ? 1 : -1);
  $('mxS').textContent = STATIONS[snd.st];
  e.currentTarget.blur();
};
const mxR = () => {
  for (const r of document.querySelectorAll('#mix input')) {
    r.value = LEVEL[r.dataset.c];
    fill(r);
    r.nextElementSibling.textContent = r.value;
  }
};
for (const r of document.querySelectorAll('#mix input'))
  r.oninput = () => {
    snd.start();
    snd.mixer(r.dataset.c, +r.value);
    if (snd.muted()) mute(false);
    mxR();
  };
$('mxD').onclick = (e) => {
  for (const k in CHAN) snd.mixer(k, CHAN[k]);
  mxR();
  e.target.blur();
};
mxR();
const sp = $('split');
function split(f) {
  st.split = clamp(f, 0, 1);
  if (f > 0 && !raw) {
    raw = 1;
    get('laser').then((l) => (raw = K.rawScene(l, D, gy)));
  }
  sp.style.left = st.split * 100 + '%';
  sp.classList.toggle('mid', st.split > 0.08);
  sp.setAttribute('aria-valuenow', Math.round(st.split * 100));
  sp.firstElementChild.textContent = st.split > 0.9 ? 'Drag back' : st.split > 0.08 ? 'Data | City' : 'See the data';
  sp.firstElementChild.style.transform = st.split > 0.9 ? 'translateX(-108%)' : '';
  $('raw').hidden = st.split < 0.25;
}
let gd = null;
const glide = (f) => (gd = f);
sp.addEventListener('pointerdown', (e) => {
  sp.setPointerCapture(e.pointerId);
  const m = (q) => split(q.clientX / innerWidth),
    t0 = e.clientX;
  sp.addEventListener('pointermove', m);
  sp.addEventListener(
    'pointerup',
    (q) => {
      if (abs(q.clientX - t0) < 4) glide(st.split > 0.3 ? 0 : 0.5);
      sp.removeEventListener('pointermove', m);
    },
    { once: true },
  );
});
sp.addEventListener('keydown', (e) => {
  const d = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key];
  if (d) {
    split(st.split + d);
    e.preventDefault();
    e.stopPropagation();
  }
});
let tab = null;
function open(t) {
  if (t === tab) t = null;
  if (tab === 'under' || t === 'under') {
    st.under = t === 'under';
    pip.group.visible = st.under;
    for (const o of hideX) o.visible = !st.under;
    if (st.under) {
      rec.close();
      if (st.mode === 'street') {
        sky(true);
      }
    }
  }
  tab = t;
  for (const b of $('tabs').children) {
    b.setAttribute('aria-pressed', b.dataset.t === t);
    $('p-' + b.dataset.t).hidden = b.dataset.t !== t;
  }
  if (t === 'storm' && !st.storm) {
    st.storm = 'ten';
    st.min = 0;
    st.play = true;
    storm();
  }
}
$('tabs').onclick = (e) => {
  const t = e.target.dataset.t;
  if (t && ready) {
    open(t);
    e.target.blur();
  }
};
const MN = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  hh = (h) => {
    h = (h + 24) % 24;
    const a = Math.floor(h),
      m = Math.floor((h - a) * 60);
    return `${((a + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${a < 12 ? 'am' : 'pm'}`;
  },
  lab = () => {
    $('hourO').textContent = hh(st.hour);
    $('monthO').textContent = MN[st.month - 1];
    $('hour').value = st.hour;
    $('month').value = st.month;
    fill($('hour'));
    fill($('month'));
  };
fill($('year'));
// the finish over the picture
let LOOK = 1;
try {
  LOOK = +(localStorage.getItem('gta-look') ?? 1);
} catch {}
const looks = (v) => {
  if (v != null) {
    LOOK = v;
    try {
      localStorage.setItem('gta-look', v);
    } catch {}
  }
  for (const b of document.querySelectorAll('#fin button')) b.setAttribute('aria-pressed', +b.dataset.l === LOOK);
};
for (const b of document.querySelectorAll('#fin button')) b.onclick = () => looks(+b.dataset.l);
looks();
for (const b of document.querySelectorAll('#pic button'))
  b.onclick = () => {
    for (const o of document.querySelectorAll('#pic button')) o.setAttribute('aria-pressed', o === b);
    const v = b.dataset.q;
    auto = v === 'a';
    roof = good = 0;
    pr = auto ? min(prM, prFirst() * 1.1) : prM * [0.6, 0.8, 1][+v];
    dens = 1;
    U.uDens.value = 1;
    setQ(auto ? (LITE ? 0 : 1) : +v);
    size();
  };
$('hour').oninput = (e) => {
  st.hour = +e.target.value;
  clock(false);
  lab();
  light(1);
};
$('month').oninput = (e) => {
  st.month = +e.target.value;
  lab();
  light(1);
};
$('year').oninput = (e) => {
  st.year = +e.target.value;
  years();
};
const clock = (v) => {
  st.clock = v;
  $('clock').setAttribute('aria-pressed', v);
};
$('clock').onclick = () => clock(!st.clock);
for (const b of document.querySelectorAll('[data-h]'))
  b.onclick = () => {
    st.hour = +b.dataset.h;
    lab();
    light(1);
  };
$('stormSeg').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.d) st.blocked = !st.blocked;
  else {
    st.storm = b.dataset.s;
    st.min = 0;
    st.play = !!st.storm;
  }
  storm();
};
$('min').oninput = (e) => {
  st.min = +e.target.value;
  st.play = false;
  minute();
};

// the old town costs nothing while you are far from it
let DT = null,
  dtOn = true;
function downtown() {
  const z = st.mode === 'sky' ? orbit.target.z : st.mode === 'drone' ? DR.p.z : P.z,
    on = z < (cam.position.y > 60 ? 9000 : 2300) && abs(st.mode === 'drone' ? DR.p.x : P.x) < 9000;
  if (on === dtOn || !DT) return;
  dtOn = on;
  for (const o of DT) o.visible = on;
}
// ---------- each frame
const f0 = new THREE.Vector3(),
  dirV = new THREE.Vector3();
let bellH = -1,
  mt = 0,
  wName = '',
  wT = 0,
  lT = 0,
  flash = 0,
  thT = 6,
  stepD = 0;
function street(dt) {
  E.ref = P.car ? (P.car.sy ?? P.y) : P.y;
  const g = pad(),
    turn = (down('q') ? 1 : 0) - (down('e') ? 1 : 0) - (g?.rx || 0);
  let slip = 0;
  if (turn) {
    C.yaw += turn * dt * 2.3;
    C.idle = 0;
  }
  if (g?.ry) {
    C.pit = clamp(C.pit + g.ry * dt * 1.4, P.car ? -0.5 : -1.35, 1.1);
    C.idle = 0;
  }
  let fy = (down('w') || down('ArrowUp') ? 1 : 0) - (down('s') || down('ArrowDown') ? 1 : 0) + I.sy + (g?.y || 0),
    sx = (down('d') || down('ArrowRight') ? 1 : 0) - (down('a') || down('ArrowLeft') ? 1 : 0) + I.sx + (g?.x || 0);
  fy = clamp(fy, -1, 1);
  sx = clamp(sx, -1, 1);
  C.idle += dt;
  if (P.car) {
    const c = P.car,
      you = { gas: g?.gas ? g.gas : fy, steer: -sx, hand: down('space') || g?.hand },
      inp = (AU?.input(you.gas, you.steer, you.hand) && dt && AU.drive(dt)) || you,
      r = city.motor(c, dt, inp, P);
    AU?.hit(r.impact);
    slip = r.slip;
    U1.soft = r.soft;
    U1.brick = r.brick;
    rough(r.brick ? 1 : r.soft ? 0.7 : 0, P.sp, dt);
    if (r.kick) {
      snd.step(1 + r.kick * 3);
      feel(min(0.55, 0.15 + r.kick * 0.5), 45, 14, 0.7);
      if (!still) C.shake = min(0.5, C.shake + r.kick * 0.22);
    }
    if (r.impact > 1.2) {
      PLAY.crash(r.impact);
      C.shake = min(1, C.shake + r.impact * 0.06);
    }
    c.gas = inp.gas;
    c.hand = inp.hand;
    P.x = c.x;
    P.z = c.z;
    P.y = gy(c.x, c.z);
    P.sp = hypot(c.vx, c.vz);
    P.show = c.type === 'cabrio' && C.view < 2;
    P.pose = 2;
    P.yaw = c.yaw;
    P.am = 0;
    const v = P.sp,
      hd = v > 3 && c.f > 0 ? atan2(c.vx, c.vz) : c.yaw;
    C.rev = c.f < -2.2 ? (C.rev || 0) + dt : 0;
    if (C.idle > 1.3 || C.snap) {
      const back = C.rev > 0.9 && C.view < 2 ? PI : 0,
        to = wrap(c.yaw + back + (back ? 0 : wrap(hd - c.yaw) * 0.6 + clamp(c.w * 0.2, -0.2, 0.2) * min(1, v / 9)) - C.yaw),
        k = C.view === 2 ? 9 : 2 + min(3.4, v * 0.17);
      if (C.snap) {
        C.yaw += to;
        C.yv = 0;
        C.pit = 0.13;
      } else {
        C.yv = (C.yv || 0) + (to * k * k - 2 * k * (C.yv || 0)) * dt;
        C.yv = clamp(C.yv, -4.5, 4.5);
        C.yaw += C.yv * dt;
        C.pit += (0.13 - C.pit) * min(1, dt * k * 0.6);
      }
    } else C.yv = 0;
    C.lag = lerp(C.lag || 0, clamp((c.ax || 0) * 0.075, -0.5, 0.55), min(1, dt * 3.2));
    const big = c.type === 'suv' || c.type === 'pickup' ? 1.12 : 1,
      fp = C.view === 2,
      d = fp ? 0 : (C.view === 1 ? 4.6 : 6.3) * big * (C.d / 4.4) + v * 0.045 + C.lag,
      hgt = fp ? 1.14 * big : 1.28 * big;
    const bx0 = fp ? c.x + sin(c.yaw) * 0.25 + cos(c.yaw) * 0.3 : c.x,
      bz0 = fp ? c.z + cos(c.yaw) * 0.25 - sin(c.yaw) * 0.3 : c.z;
    place(bx0, P.y + hgt, bz0, d, 0, dt);
    C.fov = PLAY.S.photo ? PLAY.S.fov : (fp ? 66 : 57) + min(19, v * 0.5 + v * v * 0.008);
    C.rol = lerp(C.rol || 0, still ? 0 : fp ? -c.roll * 0.5 : clamp(c.w * v * 0.0024, -0.05, 0.05), min(1, dt * 3.5));
    if (!still && v > 17 && C.shake < (v - 17) * 0.008) C.shake = (v - 17) * 0.008;
    if (!still && r.soft && v > 4) C.shake = max(C.shake, min(0.12, v * 0.008));
    U.uHeadOn.value = U.uNight.value > 0.25 ? 1 : 0;
    for (const s of [0, 1])
      U.uHead.value[s].set(
        c.x + sin(c.yaw) * (c.h - 0.2) + cos(c.yaw) * (s ? 0.6 : -0.6),
        P.y + 0.72,
        c.z + cos(c.yaw) * (c.h - 0.2) - sin(c.yaw) * (s ? 0.6 : -0.6),
      );
    U.uHeadD.value.set(sin(c.yaw), -0.07, cos(c.yaw)).normalize();
  } else {
    const ph = PLAY.S.photo;
    U.uHeadOn.value = 0;
    P.show = C.view < 1 && !ph && C.pit > -0.62;
    if (P.act && hypot(I.sx, I.sy) + abs(fy) + abs(sx) > 0.2) P.act = null;
    P.pose = P.act ? CL(P.act) : 0;
    let run = down('Shift') || g?.run,
      l = min(1, hypot(sx, fy));
    const s = sin(C.yaw),
      q = cos(C.yaw);
    let wx = s * fy - q * sx,
      wz = q * fy + s * sx;
    if (P.get) {
      const c = P.get.c,
        p = doorOf(c, 1);
      P.get.t += dt;
      wx = p[0] - P.x;
      wz = p[1] - P.z;
      const D1 = hypot(wx, wz);
      l = 1;
      run = D1 > 1.4;
      if (D1 < 0.4 || P.get.t > 1.5) {
        P.get = null;
        enter(c);
        return 0;
      }
    }
    const w = hypot(wx, wz) || 1;
    P.run = lerp(P.run || 0, run && l > 0.3 ? 1 : 0, min(1, dt * 3.2));
    const top = 2.05 + 4.1 * P.run,
      air = P.air ? 0.16 : 1,
      kv = min(1, dt * (l > 0.1 ? 8 : 12) * air);
    P.vx = lerp(P.vx || 0, (wx / w) * top * l, kv);
    P.vz = lerp(P.vz || 0, (wz / w) * top * l, kv);
    P.sp = hypot(P.vx, P.vz);
    let x = P.x + P.vx * dt,
      z = P.z + P.vz * dt;
    for (let k = 0; k < 4; k++) {
      const h = (P.in || solids).push(x, z, P.in ? 0.24 : 0.3, P.y);
      if (h) {
        x = h.x;
        z = h.z;
      }
    }
    if (!P.in)
      for (const c of city.cars)
        if (abs(c.x - x) < 5 && abs(c.z - z) < 5) {
          const t = city.boxHit(c, x, z, 0.34);
          if (t) {
            x += t.nx * t.p;
            z += t.nz * t.p;
          }
        }
    {
      const qx = (x - P.x) / max(dt, 0.001),
        qz = (z - P.z) / max(dt, 0.001);
      P.sp = min(P.sp, hypot(qx, qz));
      if (l > 0.1 && P.sp < 1.2) {
        P.vx = lerp(P.vx, qx, 0.3);
        P.vz = lerp(P.vz, qz, 0.3);
      }
    }
    P.x = x;
    P.z = max(z, -3050);
    walk.tick(P.x, P.z);
    const g0 = P.in
      ? P.in.floor(P.x, P.z, P.y) + 0.02
      : max(
          gy(P.x, P.z),
          solids.floor(P.x, P.z, P.y),
          walk.at(P.x, P.z, P.y),
          walk.at(P.x - (wx / w) * 0.12, P.z - (wz / w) * 0.12, P.y, 0.2),
        ) + 0.02;
    P.vy -= 13 * dt;
    P.y += P.vy * dt;
    if (P.vy <= 0 && (P.y < g0 || (!P.air && P.y < g0 + 0.5))) {
      if (P.air && P.vy < -2.5) {
        snd.step(2);
        feel(min(0.5, -P.vy * 0.05), 50);
        if (!still) C.dip = min(0.16, -P.vy * 0.024);
      }
      P.y = P.air || P.y < g0 - 0.6 ? g0 : max(g0 - 0.3, P.y + (g0 - P.y) * min(1, dt * 16));
      P.vy = 0;
      P.air = 0;
    } else P.air = 1;
    C.dip = (C.dip || 0) * Math.exp(-dt * 8);
    if (P.sp > 0.15) P.yaw += clamp(wrap(atan2(P.vx, P.vz) - P.yaw) * min(1, dt * 11), -dt * 9, dt * 9);
    const am = P.sp < 0.15 ? 0 : P.sp < 3 ? P.sp / 2.1 : 1 + (P.sp - 3) / 3.6;
    P.am += ((P.air ? 0.3 : am) - P.am) * min(1, dt * 9);
    P.ph += dt * city.crowd.rate(city.PL, P.sp, P.am);
    stepD += P.sp * dt;
    if (P.air) stepD = 0;
    if (stepD > (run ? 1.25 : 0.74)) {
      stepD = 0;
      const sf = D.surf(P.x, P.z);
      snd.step((run ? 1.5 : 1) * (sf ? 1 : 0.55), sf);
    }
    const fp = C.view === 1 || ph;
    C.rol = lerp(C.rol || 0, 0, min(1, dt * 6));
    const bob = still ? 0 : sin(P.ph * 2) * min(1, P.sp / 5) * (fp ? 0.035 : 0.018);
    C.fy = C.fy == null || C.snap || abs(C.fy - P.y) > 2 ? P.y : lerp(C.fy, P.y, min(1, dt * 13));
    place(
      P.x,
      C.fy + 1.56 + bob - (C.dip || 0),
      P.z,
      fp ? 0 : C.d * lerp(0.82, 0.66, TEA?.up || 0),
      fp ? 0 : 0.42 * min(1, cam.aspect * 1.1) + 0.3 * (TEA?.up || 0),
      dt,
    );
    C.fov = ph ? PLAY.S.fov : 57 + 8 * (P.run || 0) * min(1, P.sp / 5);
    const c = P.in ? null : nearCar();
    dr = P.in ? null : doorNear(P.x, P.z, P.y);
    const dq = P.in && P.in.W(P.in.door[0], 0.6),
      q2 = P.in
        ? hypot(P.x - dq[0], P.z - dq[1]) < 1.6
          ? { k: 'F', t: 'Go out' }
          : null
        : HU?.word()
          ? { k: 'F', t: HU.word() }
          : dr
            ? { k: 'F', t: 'Go in' }
            : PLAY.context(c),
      key = q2 ? q2.k + q2.t : '';
    if ($('act').dataset.on !== key) {
      $('act').dataset.on = key;
      $('act').hidden = !q2;
      if (q2) $('act').innerHTML = (touch ? '' : `<kbd>${q2.k}</kbd>`) + q2.t;
    }
  }
  if (P.car) {
    $('act').hidden = true;
    $('act').dataset.on = '';
  }
  return slip;
}
// The camera glides: a change of subject eases over, walls push it in fast and let it out slowly, tree trunks only count where they would fill the view.
function place(x, y, z, d, side, dt) {
  const O = C.o || (C.o = { x: 0, y: 0, z: 0 }),
    A = C.a || (C.a = { x, y, z });
  if (C.snap) {
    O.x = O.y = O.z = 0;
    C.dd = d;
    C.sd = side;
  } else if (C.ease) {
    O.x += A.x - x;
    O.y += A.y - y;
    O.z += A.z - z;
  }
  C.ease = 0;
  A.x = x;
  A.y = y;
  A.z = z;
  const kO = Math.exp(-dt * 6);
  O.x *= kO;
  O.y *= kO;
  O.z *= kO;
  x += O.x;
  y += O.y;
  z += O.z;
  // looking well up brings the camera in to your own eyes
  if (!P.car && C.pit < -0.4) d *= 1 - 0.86 * ss(-C.pit, 0.4, 0.8);
  const kd = min(1, dt * 7);
  C.dd = d = (C.dd ?? d) + (d - (C.dd ?? d)) * kd;
  if (d < 0.03) d = 0;
  const back = C.back && !PLAY.S.photo ? PI : 0,
    Yw = C.yaw + back,
    s = sin(Yw),
    q = cos(Yw),
    cp = cos(C.pit),
    sy = sin(C.pit);
  const wall = P.in ? (X, Y, Z) => P.in.blocked(X, Y, Z) : (X, Y, Z) => solids.roof(X, Z, 0) > Y;
  if (P.in) d = min(d, P.in.top - P.in.door[2] > 6 ? 3.6 : 2.5);
  while (side > 0.06 && wall(x - q * (side + 0.22), y - 0.3, z + s * (side + 0.22))) side -= 0.12;
  C.sd = side = (C.sd ?? side) + (max(0, side) - (C.sd ?? side)) * min(1, dt * 9);
  const bx = x - q * side,
    bz = z + s * side;
  dirV.set(-s * cp, sy, -q * cp);
  let free = d;
  for (let t = 0.35; t <= d + 0.3; t += 0.22) {
    const X = bx + dirV.x * t,
      Y = y + dirV.y * t - 0.12,
      Z = bz + dirV.z * t,
      w = min(0.24, t * 0.2);
    if (
      wall(X, Y, Z) ||
      wall(X + q * w, Y, Z - s * w) ||
      wall(X - q * w, Y, Z + s * w) ||
      (!P.in && t > d * 0.5 && !(P.car && P.sp > 5) && solids.roof(X, Z, 1) > 90)
    ) {
      free = max(0.35, t - 0.42);
      break;
    }
  }
  C.free =
    C.free == null || C.snap
      ? free
      : free < C.free
        ? max(free, lerp(C.free, free, min(1, dt * 16)) - 0.02)
        : lerp(C.free, free, min(1, dt * 2.6));
  if (C.free > free + 0.5) C.free = free + 0.5;
  C.snap = 0;
  const e = C.free,
    gY = P.in ? -99 : gy(bx + dirV.x * e, bz + dirV.z * e) + 0.28;
  cam.position.set(bx + dirV.x * e, max(gY, y + dirV.y * e), bz + dirV.z * e);
  C.shake *= Math.exp(-dt * 5);
  if (C.shake > 0.01) {
    const t = U.uTime.value * 31,
      a = C.shake * 0.16;
    cam.position.x += (sin(t) + sin(t * 1.7 + 1)) * 0.5 * a;
    cam.position.y += (sin(t * 1.3 + 2) + sin(t * 2.1)) * 0.5 * a;
  }
  f0.set(x - q * side - dirV.x * 8, y - dirV.y * 8, z + s * side - dirV.z * 8);
  cam.lookAt(f0);
  if (C.rol) cam.rotateZ(C.rol);
}
let areaN = null;
const areaT = {},
  now0 = () => performance.now() / 1000;
// the square, park or part of town you are in, never a street
function town0() {
  const q = D.squares.find((q) => P.x > q[1][0] && P.x < q[1][2] && -P.z > q[1][1] && -P.z < q[1][3]);
  if (q) return q[0].replace(/ \(.*/, '');
  if (CO?.out(P.x, P.z)) return town(P.x, -P.z);
  if (P.z < -1150) return 'River Street';
  return P.z < 700 ? 'Downtown' : '';
}
// the map around you with north up, for the phone
function mapTo(c) {
  const x = c.getContext('2d'),
    W = c.width,
    H = c.height;
  x.fillStyle = MAP.land;
  x.fillRect(0, 0, W, H);
  x.translate(W / 2, H / 2);
  x.scale(0.9, 0.9);
  if (CO) {
    const k = CO.J.ext;
    x.drawImage(countyMap(1), (k[0] - P.x) * 2, (-k[3] - P.z) * 2, (k[1] - k[0]) * 2, (k[3] - k[2]) * 2);
    if (CO.out(P.x, P.z)) roadsNear(x);
  }
  if (P.z > 500) {
    const e = D.J.ext;
    x.drawImage(MAPS[0], (e[0] - P.x) * 2, (-e[1] - P.z) * 2, e[2] * e[3] * 2, e[2] * e[4] * 2);
  }
  if (OM && P.z < 1400)
    x.drawImage(OM, 0, 0, OM.width, (OM.height * 3840) / 4560, -(P.x + 1700) * 2, -(3060 + P.z) * 2, 6000, 7680);
  x.drawImage(base, -(P.x + 350) * 2, -(1268 + P.z) * 2);
  x.rotate(PI - P.yaw);
  x.fillStyle = AZALEA;
  x.strokeStyle = PETAL;
  x.lineWidth = 5;
  x.beginPath();
  x.moveTo(0, -26);
  x.lineTo(17, 18);
  x.lineTo(0, 9);
  x.lineTo(-17, 18);
  x.closePath();
  x.fill();
  x.stroke();
}
let diT = 0;
// what you just tuned to, painted across the top
function dial(i) {
  const q = $('dial'),
    [a, g] = STATIONS[i].split(', ');
  q.style.setProperty('--c', HUES[i]);
  q.firstElementChild.textContent = a;
  q.lastElementChild.textContent = i ? SONG() || g : 'Just the street';
  q.style.opacity = 1;
  diT = 3;
}
// the chart you fly by: land, water, roads and runways for ten miles around, redrawn as you cross it
const CH = { c: null, x: 0, z: 0, s: 0.09 };
function chart() {
  const N = LITE ? 1024 : 1536,
    s = CH.s;
  if (CH.c && hypot(P.x - CH.x, P.z - CH.z) < (LITE ? 1500 : 2600)) return CH.c;
  const c = (CH.c ||= document.createElement('canvas'));
  c.width = c.height = N;
  CH.x = P.x;
  CH.z = P.z;
  const x = c.getContext('2d'),
    k = CO.J.ext,
    X = (u) => N / 2 + (u - P.x) * s,
    Y = (v) => N / 2 + (-v - P.z) * s,
    r = N / 2 / s;
  x.fillStyle = '#1d4c5c';
  x.fillRect(0, 0, N, N);
  countyMap(1);
  x.imageSmoothingQuality = 'high';
  x.drawImage(CML, X(k[0]), Y(k[3]), (k[1] - k[0]) * s, (k[3] - k[2]) * s);
  x.lineCap = x.lineJoin = 'round';
  for (const [lo, hi, col, w] of [
    [4, 5, '#6d7a66', 1.6],
    [6, 7, '#a9a88c', 2.4],
    [8, 11, '#e9cf8e', 3.6],
    [12, 13, '#ff9d5c', 5],
  ]) {
    x.strokeStyle = col;
    x.lineWidth = w;
    x.beginPath();
    for (const e of D.all.e) {
      if (e.hc < lo || e.hc > hi) continue;
      const q = e.p[0];
      if (abs(q[0] - P.x) > r + 900 || abs(-q[1] - P.z) > r + 900) continue;
      e.p.forEach((q, j) => x[j ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1])));
    }
    x.stroke();
  }
  for (const [w, col] of [
    [17, '#141a1c'],
    [11, '#f4f1e6'],
  ]) {
    x.strokeStyle = col;
    x.lineWidth = w;
    x.lineCap = 'butt';
    for (const R of CO.runways) {
      const e = w > 12 ? 40 : 0;
      x.beginPath();
      x.moveTo(X(R.p[0] - R.d[0] * e), Y(R.p[1] - R.d[1] * e));
      x.lineTo(X(R.p[0] + R.d[0] * (R.L + e)), Y(R.p[1] + R.d[1] * (R.L + e)));
      x.stroke();
    }
  }
  return c;
}
function hud(dt) {
  if ((mt -= dt) < 0 && (!$('hud').hidden || st.mode === 'plane')) {
    mt = 0.05;
    const c = $('mini').firstElementChild,
      x = c.getContext('2d'),
      W = c.width,
      H = c.height,
      z = st.mode === 'plane' ? clamp(0.8 - (P.y + 12) * 0.0004, 0.32, 0.8) : P.car ? 1.15 - min(0.35, P.sp * 0.012) : 1.6;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = MAP.land;
    x.fillRect(0, 0, W, H);
    x.translate(W / 2, H * 0.62);
    x.rotate(C.yaw - PI);
    x.scale(z, z);
    const fly = st.mode === 'plane' && CO;
    if (fly) {
      const q = 0.5 + 0.35 * clamp((P.y + 12) / 900, 0, 1),
        c2 = chart(),
        g = (1 / z) * (1.35 - q);
      x.scale(g, g);
      x.drawImage(c2, -c2.width / 2 + (CH.x - P.x) * CH.s, -c2.height / 2 + (CH.z - P.z) * CH.s);
    } else if (CO) {
      const m = countyMap(1),
        k = CO.J.ext;
      x.drawImage(m, (k[0] - P.x) * 2, (-k[3] - P.z) * 2, (k[1] - k[0]) * 2, (k[3] - k[2]) * 2);
      if (CO.out(P.x, P.z)) roadsNear(x);
    }
    if (!fly && P.z > 500) {
      const e = D.J.ext;
      x.drawImage(MAPS[0], (e[0] - P.x) * 2, (-e[1] - P.z) * 2, e[2] * e[3] * 2, e[2] * e[4] * 2);
      if (LITE && P.z > 900 && !(CO && CO.out(P.x, P.z))) streetsNear(x);
    }
    if (!fly && OM && P.z < 1400)
      x.drawImage(OM, 0, 0, OM.width, (OM.height * 3840) / 4560, -(P.x + 1700) * 2, -(3060 + P.z) * 2, 6000, 7680);
    if (!fly) x.drawImage(base, -(P.x + 350) * 2, -(1268 + P.z) * 2);
    const rt = !fly && PLAY.path(),
      G = PLAY.S.goal,
      dot = (u, w, r, col) => {
        const dx = (u - P.x) * 2 * z,
          dz = (w - P.z) * 2 * z,
          a = C.yaw - PI,
          X = dx * cos(a) - dz * sin(a),
          Y = dx * sin(a) + dz * cos(a),
          k = min(1, (W / 2 - 24) / (abs(X) || 1), (Y < 0 ? H * 0.55 : H * 0.3) / (abs(Y) || 1));
        if (k < 1 && r < 11) return;
        x.setTransform(1, 0, 0, 1, W / 2 + X * k, H * 0.62 + Y * k);
        x.fillStyle = col;
        x.strokeStyle = INK;
        x.lineWidth = 4;
        x.beginPath();
        x.arc(0, 0, r, 0, 7);
        x.fill();
        x.stroke();
      };
    if (rt) {
      x.setTransform(1, 0, 0, 1, W / 2, H * 0.62);
      x.rotate(C.yaw - PI);
      x.scale(z, z);
      x.translate(-(P.x + 350) * 2, -(1268 + P.z) * 2);
      x.lineCap = x.lineJoin = 'round';
      for (const [w, c2] of [
        [17 / z, '#fff'],
        [11 / z, AZALEA],
      ]) {
        x.lineWidth = w;
        x.strokeStyle = c2;
        x.beginPath();
        rt.p.forEach((q, i) => x[i ? 'lineTo' : 'moveTo']((q[0] + 350) * 2, (1268 - q[1]) * 2));
        x.stroke();
      }
    }
    if (!fly) for (const s of LF.on) if (!s.quiet) dot(s.at[0], -s.at[1], 10, PEACH);
    if (G && !fly) dot(G.u, -G.v, 13, AZALEA);
    x.setTransform(1, 0, 0, 1, W / 2, H * 0.62);
    x.rotate(C.yaw - P.yaw);
    if (!fly && !P.car && myCar) {
      const dx = (myCar.x - P.x) * 2 * z,
        dz = (myCar.z - P.z) * 2 * z,
        a = C.yaw - PI,
        X = dx * cos(a) - dz * sin(a),
        Y = dx * sin(a) + dz * cos(a),
        k = min(1, (W / 2 - 24) / (abs(X) || 1), (H * 0.5) / (abs(Y) || 1));
      x.setTransform(1, 0, 0, 1, W / 2 + X * k, H * 0.62 + Y * k);
      x.fillStyle = PETAL;
      x.strokeStyle = INK;
      x.lineWidth = 4;
      x.beginPath();
      x.roundRect(-10, -10, 20, 20, 5);
      x.fill();
      x.stroke();
      x.setTransform(1, 0, 0, 1, W / 2, H * 0.62);
      x.rotate(C.yaw - P.yaw);
    }
    x.fillStyle = AZALEA;
    x.strokeStyle = '#fff';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(0, -23);
    x.lineTo(15, 16);
    x.lineTo(0, 8);
    x.lineTo(-15, 16);
    x.closePath();
    x.fill();
    x.stroke();
  }
  if ((wT -= dt) < 0) {
    wT = 0.35;
    const n = D.nearest(P.x, -P.z, 24),
      sq = D.squares.find((q) => P.x > q[1][0] && P.x < q[1][2] && -P.z > q[1][1] && -P.z < q[1][3]),
      a =
        sq && (!P.car || !n || n.d > 6)
          ? sq[0].replace(/ \(.*/, '')
          : (CO?.out(P.x, P.z) && st.mode !== 'plane' && (D.nearest(P.x, -P.z, 24)?.e.n || town(P.x, -P.z))) ||
            E.name(P.x, P.z) ||
            n?.e.n ||
            (P.z < -1150 ? 'River Street' : 'Forsyth Park'),
      w = document.querySelector('#where b');
    if (a !== wName) {
      wName = a;
      w.textContent = a;
    }
    const big = town0();
    if (big !== areaN && st.mode === 'street' && !P.in) {
      // coming back to a place soon after leaving it doesn't announce it again
      if (big && now0() - (areaT[big] || -1e9) > 150) {
        const q = $('area');
        q.textContent = big;
        q.classList.remove('on');
        void q.offsetWidth;
        q.classList.add('on');
        areaT[big] = now0();
      }
      areaN = big;
    }
    document.querySelector('#where span').textContent = `${LF.DAY[st.day]}, ${hh(st.hour)}`;
    if (P.car) {
      $('gauge').firstElementChild.textContent = Math.round(P.sp * 2.237);
      $('fm').textContent = STATIONS[snd.st];
    }
  }
  if (P.car && !(Math.floor(performance.now() / 100) % 2)) $('gauge').firstElementChild.textContent = Math.round(P.sp * 2.237);
  if (hT > 0 && (hT -= dt) <= 0) $('hint').style.opacity = $('plK').style.opacity = 0;
  if (toT > 0 && (toT -= dt) <= 0) $('toast').style.opacity = 0;
  if (diT > 0 && (diT -= dt) <= 0) $('dial').style.opacity = 0;
}
const QL = [
  { gi: 96, n: 'Light' },
  { gi: 48, n: 'High' },
  { gi: 24, n: 'Ultra' },
];
let ql = LITE ? 0 : 1,
  auto = true,
  prM = prTop(),
  roof = 0,
  roofT = 0,
  roofW = 60000,
  cap = 0,
  was = null,
  good = 0,
  pool = 0;
const setQ = (v) => {
  ql = v;
  px.q(v);
  if (SO?.reeds) SO.reeds.geometry.instanceCount = 30000 * [0.35, 0.75, 1][v];
  if (grass)
    grass.children.forEach((g, i) => {
      g.geometry.instanceCount = 24000 * [0.3, 0.7, 1][v];
    });
  if (city) city.opt.hi = [20, 38, 50][v];
  if (near) LITE ? near.set(TINY ? 26 : 48, TINY ? 55 : 80) : near.set([5, 20, 30][v], [16, 45, 62][v]);
  sun.castShadow = true;
};
st.speed = 0;
let dens = 1,
  intro = null,
  last = performance.now(),
  fps = [],
  shT = 0;
function size() {
  const w = innerWidth,
    h = innerHeight;
  // changing the canvas wipes it, so it only happens when the window itself changes
  if (cw !== w || ch0 !== h || cr !== prM) {
    cw = w;
    ch0 = h;
    cr = prM;
    renderer.setPixelRatio(prM);
    renderer.setSize(w, h, false);
    px.size(Math.floor(w * prM), Math.floor(h * prM));
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }
  px.scale(min(1, pr / prM));
}
let cw = 0,
  ch0 = 0,
  cr = 0,
  resized = 0;
// a new window size waits for the next frame, so the cleared canvas is drawn on before anyone sees it
addEventListener('resize', () => (resized = 1));
const SURF = [3, 2, 1],
  U1 = { soft: 0, brick: 0 };
let cdt = 0.0167,
  duT = 0;
function advance(dt, now) {
  cdt = max(0.004, dt);
  U.uTime.value = (now / 1000) % 3600;
  if (gd !== null) {
    split(st.split + (gd - st.split) * min(1, dt * 6));
    if (abs(st.split - gd) < 0.004) {
      split(gd);
      gd = null;
    }
  }
  honkT -= dt;
  TC?.step(dt);
  let slip = 0;
  if (st.clock && st.mode !== 'intro' && st.mode !== 'title') {
    {
      const h = st.hour + dt / 80;
      if (h >= 24) st.day = (st.day + 1) % 7;
      st.hour = h % 24;
    }
    if ((lT -= dt) < 0) {
      lT = 0.2;
      light();
      lab();
    }
  }
  let ch = 0;
  for (let i = 0; i < 2048; i++) {
    const a = rise[i * 4],
      b = target[i];
    if (a !== b) {
      rise[i * 4] = abs(b - a) < 0.012 ? b : a + (b - a) * min(1, dt * 5);
      ch = 1;
    }
  }
  if (ch) U.tRise.value.needsUpdate = true;
  const hz = HU?.s || 0,
    raining = (st.storm && st.min < 61) || hz > 0.32 ? 1 : 0;
  st.water = clamp((st.water || 0) + dt * (raining ? 1 / 70 : -1 / 300), 0, 1);
  const wet = max(st.storm && raining ? ss(st.min, 0, 0.8) : 0, ss(hz, 0.25, 0.45), ss(st.water, 0, 0.35));
  U.uPud.value = st.water;
  const sk0 = st.storm ? (st.min < 61 ? 1 : max(0.25, 1 - (st.min - 61) / 16)) : 0,
    sk = max(sk0, ss(hz, 0.02, 0.6));
  U.uWet.value += (wet - U.uWet.value) * min(1, dt * 0.8);
  const s0 = skyO.u.storm.value;
  if (abs(sk - s0) > 0.004) {
    skyO.u.storm.value = s0 + (sk - s0) * min(1, dt * 1.4);
    light(1);
  }
  // in the air it only rains where the rain is
  const fl = st.mode === 'plane';
  let air = raining;
  if (fl && PL?.on) {
    WX.shw += ((raining ? 1 : hz > 0.02 ? 1 : 0.55) - WX.shw) * min(1, dt);
    const q = WX.at(cam.position.x, cam.position.y, cam.position.z);
    WX.here = (WX.here || 0) + (q.cloud - (WX.here || 0)) * min(1, dt * 5);
    air = cam.position.y > WX.B0 + 300 ? 0 : max(raining ? 0.8 : 0, q.rain);
    PL.rain += (max(air, q.cloud * 0.35) - PL.rain) * min(1, dt * 1.5);
    PL.storm = skyO.u.storm.value;
    rn.material.uniforms.uCV.value.copy(PL.on.v);
  } else {
    WX.here = 0;
    if (PL) PL.rain = 0;
    rn.material.uniforms.uCV.value.setScalar(0);
  }
  skyO.u.uCK.value = fl && !(HU?.hk > 0.3) ? 0 : 1;
  rn.material.uniforms.uA.value += (air - rn.material.uniforms.uA.value) * min(1, dt * 2);
  rn.visible = rn.material.uniforms.uA.value > 0.02 && !hall;
  rn.material.uniforms.uC.value.copy(cam.position);
  wat.u.uRain.value = raining;
  U.uRainA.value = rn.material.uniforms.uA.value;
  U.uWind.value = 0.5 + 1.3 * skyO.u.storm.value + 3.4 * hz;
  if (raining && (thT -= dt) < 0) {
    thT = (7 + Math.random() * 12) * (1 - 0.55 * hz);
    if (!still) flash = 1;
    const k = 0.4 + Math.random() * 0.6;
    snd.thunder(k);
    // felt when it is heard, not when it flashes
    if (k > 0.55) setTimeout(() => feel(k * 0.55, 700, [90, 60, 140, 80, 60]), (1 - k) * 3000 + 60);
  }
  flash *= Math.exp(-dt * 7);
  hemi.intensity = (LK.hemi ?? hemi.intensity) * (1 + flash * 5 * hz);
  skyO.u.uFlash.value = flash * (Math.random() < 0.6 ? 1 : 0.3);
  if (st.play && st.storm) {
    st.min = min(90, st.min + dt * 0.27);
    if (st.min >= 90) st.play = false;
    minute();
  }
  {
    const v = !P.in;
    if (dust.v !== v) {
      dust.v = v;
      for (const o of dust) if (o.isObject3D) o.traverse((q) => q.layers.set(v ? 0 : 7));
      if (grass) grass.layers.set(v ? 0 : 7);
      SO.reeds?.layers.set(v ? 0 : 7);
    }
  }
  if (P.in) {
    inLight();
    for (const h of HOST) city.crowd.set(h[0], h[1], h[2], h[3], h[4], 0, 0, h[5] ? 1 : 0, 1);
  }
  sigs.step(U.uTime.value, U.uNight.value);
  C.back = down('c') && st.mode === 'street';
  if (C.back !== C.bk0) {
    C.bk0 = C.back;
    C.free = null;
    px.cut();
  }
  U.uXray.value += ((st.under ? 1 : 0) - U.uXray.value) * min(1, dt * 5);
  ground.material.depthWrite = U.uXray.value < 0.1;
  if (st.mode === 'title') TI.step(dt);
  else if (st.mode === 'intro') {
    intro.t += dt;
    const t = min(1, intro.t / 6.4),
      e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    street(0);
    const p1 = cam.position.clone(),
      q1 = cam.quaternion.clone();
    cam.position.lerpVectors(intro.a, p1, e);
    cam.position.y += sin(e * PI) * 12;
    cam.lookAt(intro.l);
    cam.quaternion.slerp(q1, ss(t, 0.35, 0.95));
    if (t >= 1) {
      st.mode = 'street';
      C.idle = 9;
      ui();
    }
  } else if (st.mode === 'street') slip = street(dt);
  else if (st.mode === 'drone') {
    // the pilot stands still while the drone flies
    const k = [I.k, I.pads, I.sx, I.sy];
    I.k = {};
    I.pads = {};
    I.sx = I.sy = 0;
    street(AU.on && P.car ? min(dt, 0.05) : 0);
    [I.k, I.pads, I.sx, I.sy] = k;
    if (DR.step(min(dt, 0.05)) === 'home') fly(false);
  } else if (st.mode === 'sky') {
    const t = (down('q') ? 1 : 0) - (down('e') ? 1 : 0),
      fy = (down('w') || down('ArrowUp') ? 1 : 0) - (down('s') || down('ArrowDown') ? 1 : 0),
      sx = (down('d') || down('ArrowRight') ? 1 : 0) - (down('a') || down('ArrowLeft') ? 1 : 0);
    f0.copy(cam.position).sub(orbit.target);
    if (t) {
      f0.applyAxisAngle(cam.up, t * dt * 1.3);
      cam.position.copy(orbit.target).add(f0);
    }
    if (fy || sx) {
      const l = hypot(f0.x, f0.z) || 1,
        v = f0.length() * dt * 0.75,
        X = ((-f0.x * fy + -f0.z * -sx) / l) * v,
        Z = ((-f0.z * fy + -f0.x * sx) / l) * v;
      cam.position.x += X;
      cam.position.z += Z;
      orbit.target.x += X;
      orbit.target.z += Z;
    }
    orbit.update();
  }
  // far ground needs the near plane pushed out, or it shimmers
  const nr = st.mode === 'plane' ? PL.near : st.mode === 'drone' ? (cam.position.y > 25 ? 0.7 : 0.2) : 0.12;
  if (cam.near !== nr) {
    cam.near = nr;
    cam.updateProjectionMatrix();
  }
  const target0 = st.mode === 'sky' ? 40 : st.mode === 'drone' ? DR.fov : st.mode === 'plane' ? PL.fov : C.fov;
  if (st.mode !== 'title' && abs(cam.fov - target0) > 0.05) {
    cam.fov += (target0 - cam.fov) * min(1, dt * 4.5);
    cam.updateProjectionMatrix();
  }
  P.obs = P.car ? [{ x: P.car.x, z: P.car.z, r: 1.2, h: P.car.h * 0.8 }] : [{ x: P.x, z: P.z, r: 0.5 }];
  P.auto = AU.on ? AU.car : null;
  if (AU.on && AU.car !== P.car) {
    AU.remote(min(dt, 0.05));
    if (AU.car) P.obs.push({ x: AU.car.x, z: AU.car.z, r: 1.2, h: AU.car.h * 0.8 });
  }
  AU.show(min(dt, 0.05));
  for (const q of city.peds)
    if (q.cross || q.lead?.cross || q.fall || q.errand || q.flee > 0) P.obs.push({ x: q.x, z: q.z, r: 0.45 });
  const sdt = min(dt, 0.05),
    who = st.mode === 'drone' ? AWAY : P;
  TR?.step(sdt);
  PH?.step(sdt);
  P.hang = st.mode === 'drone' && DR.man.on ? DR.hang : null;
  hailed(sdt);
  HU?.step(sdt);
  BK?.step(sdt);
  if (PN && st.mode !== 'title' && !P.in) {
    const f = st.mode === 'plane' ? PL.on?.p : st.mode === 'drone' ? DR.hang || DR.p : P;
    if (f) PN.step(sdt, f.x, f.y, f.z, st.mode === 'plane' ? 9 : P.car ? 2.6 : 2);
  }
  rentals(sdt);
  SK?.step(sdt, cam, who, pr);
  if (st.mode !== 'title') PW?.step(sdt, who.x, who.z, CO);
  if (st.mode === 'plane') PL.step(sdt);
  else PL?.step(sdt);
  RV.step(sdt, st, cam, still);
  RV.traffic(sdt, P.car);
  {
    P.lookX = orbit.target.x;
    P.lookZ = orbit.target.z;
    SO.tide = RV.level;
    SO.step(sdt, cam, who, city, st.mode);
    CO?.step(sdt, cam, who);
    downtown();
  }
  NAV?.step(sdt);
  city.step(sdt, who);
  LV.step(sdt, who, U.uWet.value * raining);
  TEA?.step(sdt, st.mode === 'street' && P.show && !P.car && !P.in && !P.air && !P.act && !P.get && !PLAY.S.photo);
  LF.step(sdt, who, { hour: st.hour, month: st.month, day: st.day }, U.uWet.value);
  AN.step(sdt, P, !!P.car);
  PLAY.step(sdt, U.uNight.value);
  {
    const g = st.month === 3 ? 1 : 0;
    if (g !== jets.g) {
      jets.g = g;
      jets[0].material.uniforms.uG.value.set(...(g ? [0.35, 1.05, 0.42] : [1, 1, 1]));
      jets[1].material.color.set(g ? '#0d8a3c' : '#2c4a48');
    }
    let bk = null,
      bv = 0;
    for (const s of LF.on)
      if (s.music) {
        const d = hypot(s.at[0] - who.x, s.at[1] + who.z),
          v = max(0, 1 - d / 85) ** 1.7 * (P.car ? 0.45 : 1);
        if (v > bv) {
          bv = v;
          bk = s.music;
        }
      }
    // the mall's own music, and the speaker over the door at Jalapeños
    hall = st.mode === 'street' && !P.in && U.uHall.value > -1e5 && inMall(P.x, P.z);
    hall = hall || (st.mode === 'drone' && U.uHall.value > -1e5 && DR.p.y < U.uHall.value + 9 && inMall(DR.p.x, DR.p.z));
    if (hall) [bk, bv] = ['mall', 0.42];
    else {
      const v = max(0, 1 - hypot(who.x - 4650, who.z - 8590) / 70) ** 1.5 * (P.car ? 0.4 : 0.8);
      if (v > bv) [bk, bv] = ['cumbia', v];
    }
    snd.scene(bk, bv * (st.mode === 'sky' ? 0.3 : 1));
  }
  city.draw(cam, who, LITE ? 90 : 150);
  if (P.car) P.y = P.car.sy ?? gy(P.x, P.z) - (P.car.type === 'cabrio' ? 0.02 : 0);
  // whoever is flying is in the aeroplane, not standing where they got in
  if (st.mode === 'plane') {
    city.crowd.set(city.PL, 0, -90, 0, 0, 0, 0, 0, 1);
    city.crowd.flush(1);
  }
  if (P.car && P.show) {
    const c = P.car;
    const A = city.crowd;
    A.set(
      city.PL,
      c.x + cos(c.yaw) * 0.38 - sin(c.yaw) * 0.26,
      P.y + 0.1,
      c.z - sin(c.yaw) * 0.38 - cos(c.yaw) * 0.26,
      c.yaw,
      0,
      0,
      2,
      1,
    );
    A.flush(1);
  }
  U.uEye.value.copy(cam.position);
  cam.updateMatrixWorld();
  U.uSunV.value.copy(sunD).transformDirection(cam.matrixWorldInverse);
  if ((duT -= dt) < 0) {
    duT = 0.2;
    for (const f of [...K.duos]) f(cam.position);
    near.tick(cam.position, 1);
    K.far.tick(cam.position, (2 * Math.tan(cam.fov * 0.00873)) / (innerHeight * prM));
  }
  leaf.lod(cam.position, dens);
  wd.lod(cam.position);
  flock.material.uniforms.uC.value.copy(cam.position);
  flock.material.uniforms.uDay.value = 1 - U.uNight.value;
  flies.material.opacity = ss(U.uNight.value, 0.3, 0.8) * (st.month > 3 && st.month < 10 ? 0.9 : 0) * (1 - skyO.u.storm.value);
  jets[0].material.uniforms.uC.value.setScalar(0.25 + 0.75 * (1 - U.uNight.value));
  skyO.mesh.position.set(cam.position.x, 0, cam.position.z);
  const fp = innerHeight;
  jets[0].material.uniforms.uH.value = fp * pr;
  if (grass) grass.visible = cam.position.y < (st.mode === 'drone' ? 32 : 14) && !st.under;
  const R = st.mode === 'sky' ? clamp(cam.position.distanceTo(orbit.target) * 1.05, 90, 330) : 92,
    k = st.mode === 'sky' ? 0 : 52;
  cam.getWorldDirection(dirV);
  const l = hypot(dirV.x, dirV.z) || 1;
  if (st.mode === 'sky') shadow(orbit.target.x, gy(orbit.target.x, orbit.target.z), orbit.target.z, Math.ceil(R / 15) * 15);
  else if (st.mode === 'drone') {
    // light the ground the camera is looking at
    const up = max(2, DR.p.y - gy(DR.p.x, DR.p.z)),
      R2 = clamp(60 + up * 1.7, 92, 330),
      far = min(R2 * 0.6, up / max(0.12, -dirV.y));
    shadow(DR.p.x + (dirV.x / l) * far, gy(DR.p.x, DR.p.z), DR.p.z + (dirV.z / l) * far, Math.ceil(R2 / 15) * 15);
  } else shadow(cam.position.x + (dirV.x / l) * k, P.y, cam.position.z + (dirV.z / l) * k, R);
  if (LITE && (shT = (shT + 1) % 3) === 0) renderer.shadowMap.needsUpdate = true;
  hud(dt);
  const H = Math.floor(st.hour);
  if (H !== bellH) {
    if (bellH >= 0 && abs(st.hour - H) < 0.1) snd.bell(((H + 11) % 12) + 1, max(0, 1 - hypot(P.x - 256, P.z + 315) / 620) ** 2);
    bellH = H;
  }
  const gN = max(0, 1 - hypot(P.x, P.z - 380) / 420);
  snd.tick(dt, {
    title: st.mode === 'title' && TI.music,
    car: P.car,
    slip,
    night: U.uNight.value,
    dusk: LK.warm,
    month: st.month,
    rain: fl2() ? (PL.view === 1 ? 1.2 : 0.7) * rn.material.uniforms.uA.value : raining * skyO.u.storm.value,
    hall,
    wind: U.uWind.value,
    green: 0.4 + 0.6 * gN,
    speed: P.sp,
    soft: P.car ? U1.soft : 0,
    brick: P.car ? U1.brick : 0,
    near: LV.near(cam.position.x, cam.position.z),
    crowd: LV.crowd(cam.position.x, cam.position.z),
  });
}
let hall = false,
  fl = 0;
const seen = () => {
  let v = 1;
  for (let t = 1.5; t < 90; t *= 1.35) {
    const x = cam.position.x + sunD.x * t,
      y = cam.position.y + sunD.y * t,
      z = cam.position.z + sunD.z * t;
    if (solids.roof(x, z, 1) > y) {
      v = 0;
      break;
    }
  }
  return (fl += (v - fl) * 0.15);
};
// which walls have a light on behind the glass, and what colour it is: tens digit the colour, the rest how bright
// the water and the things that break need the storm, so they are joined up once it exists
const litWall = (o, x, z) => {
  const c = o.o
      ? [o.o[0], o.o[1], max(o.o[4], o.o[5]) * 2]
      : [(o.b[0] + o.b[2]) / 2, (o.b[1] + o.b[3]) / 2, max(o.b[2] - o.b[0], o.b[3] - o.b[1])],
    h = (a, b) => {
      const v = sin(a * 12.9898 + b * 78.233) * 43758.5453;
      return v - Math.floor(v);
    },
    r = h(Math.round(c[0]), Math.round(c[1]) + Math.floor((x + z) / 7)),
    k = h(Math.round(c[1]), Math.round(c[0]) + 5);
  if (r > (c[2] > 26 ? 0.75 : 0.5)) return 0;
  const hue = c[2] > 26 ? 3 : k > 0.93 ? 4 : k > 0.88 ? 5 : k > 0.85 ? 6 : k > 0.5 ? 1 : k > 0.25 ? 0 : 2;
  return (hue + 0.25 + 0.7 * h(r * 91, k * 17)) / 10;
};
const SGC = [
  [2.6, 0.14, 0.07],
  [2.2, 1.1, 0.12],
  [0.16, 1.9, 0.75],
];
// everything that shines or stands in the way, for the light to be worked out from
const gather = (g) => {
  const x = cam.position.x,
    z = cam.position.z,
    nt = U.uNight.value,
    dkn = HU?.out || 0;
  if (dkn < 0.5) {
    if (z < 900) for (const l of D.lamps) g.light(l[0], -l[1], 0.9, 1.5 * nt, 0.86 * nt, 0.36 * nt);
    if (z > 660)
      for (const t of SO.T.values())
        if (t.g && Math.abs(t.x0 + 512 - x) < 640 && Math.abs(t.z0 + 512 - z) < 640)
          for (const l of t.lamps) if (l[1] > -100) g.light(l[0], l[2], 1.1, 1.8 * nt, 1.15 * nt, 0.6 * nt);
    if (sigs && z < 900) for (const q of sigs.on || []) g.light(q[0], q[1], 0.6, ...SGC[q[2]]);
  }
  BK?.lights(g);
  for (const c of city.cars) {
    const d = hypot(c.x - x, c.z - z);
    if (d > 120) continue;
    const sn = sin(c.yaw),
      cs = cos(c.yaw),
      hh = c.h || 2.3,
      on = c.traffic || c === P.car || c.on;
    if (d < 70) g.block(c.x, c.z, 0.9, hh - 0.1, c.yaw, 0.6);
    if (!on) continue;
    for (const s of [-0.62, 0.62]) {
      if (c !== P.car)
        g.light(c.x + sn * (hh + 0.7) + cs * s, c.z + cs * (hh + 0.7) - sn * s, 0.75, 7.5 * nt, 6.9 * nt, 5.8 * nt, sn, cs, 1);
      const b = (c.brake ? 1.1 : 0.28) * nt;
      g.light(c.x - sn * (hh + 0.55) + cs * s, c.z - cs * (hh + 0.55) - sn * s, 0.6, b, b * 0.07, b * 0.04, -sn, -cs, 0.6);
    }
  }
  if (!P.car && !P.in) g.block(P.x, P.z, 0.42, 0.42, 0, 0.75);
  for (const p of city.peds) if (!p.hide && hypot(p.x - x, p.z - z) < 45) g.block(p.x, p.z, 0.42, 0.42, 0, 0.7);
};
let glT = 0;
const FLT = renderer.extensions.has('EXT_color_buffer_float');
const nearStep = () => {
  if (!NW || !HU) return;
  HU.flow = FW;
  HU.base = RV.level;
  BK ||= breakable({ scene, T, D, SO, gy, solids, P, C, city, cam, snd, FL: FW, NW, HU, U, still });
  const x = cam.position.x,
    z = cam.position.z,
    low = cam.position.y - gy(x, z) < 130 && !P.in && st.mode !== 'sky',
    lvl = RV.level + HU.surge,
    rain = U.uRainA.value,
    wat = low && (HU.surge > 0.03 || rain > 0.03 || FW.on),
    nt = U.uNight.value > 0.02 && low;
  if (wat || nt) NW.step(x, z);
  FW.step(min(cdt, 0.05), {
    on: low && FLT,
    show: 1,
    level: lvl,
    base: RV.level,
    rain,
    gale: HU.s,
    wx: HU.wx || 0,
    wz: HU.wz || 0,
    cars: P.car ? [P.car, ...city.cars.filter((c) => c !== P.car)] : city.cars,
    P: P.car || P,
  });
  if (!nt || glT++ % [3, 2, 1][ql] === 0 || !RTU.uRC.value.w)
    GL.step({ on: nt, x, z, y: gy(P.x, P.z), k: 1, windows: 1.15 * U.uNight.value * (1 - (HU.out || 0)), fill: gather });
};
const fl2 = () => st.mode === 'plane' && PL?.on;
let gy0 = -12;
function draw() {
  FACE?.step();
  renderer.info.reset();
  nearStep();
  RTU.uFr.value = (RTU.uFr.value + 1) % 61;
  {
    const q = gR.cu;
    q.uHk.value = HU?.hk || 0;
    if (HU) q.uHur.value.set(HU.hx, HU.hz, HU.hr, 0);
    q.uCamP.value.copy(cam.position);
  }
  gR.step(cdt, {
    wind: 1 + st.speed + 7 * (HU?.s || 0),
    sunEvery: 0.5,
    giFrames: QL[ql].gi,
    cloudK: 0.12,
    boot: 3,
    z: cam.position.z,
  });
  const w = innerWidth,
    h = innerHeight,
    x = Math.round(st.split * w);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, w, h);
  if (x < w)
    px.render(scene, cam, {
      ex: LK.ex * (FACE?.on ? 1.35 : 1),
      bloom: LK.bloom,
      light: sun,
      air: LK.air,
      sun: sunD,
      flare: LK.flare * seen(),
      blur: still || st.mode === 'sky' ? 0 : (P.car ? 0.38 : 0.2) * min(1, 0.0167 / cdt),
      dt: cdt,
      t: U.uTime.value,
      night: U.uNight.value,
      warm: LK.warm,
      poster: st.mode === 'title' ? 0.78 : 0,
      look: st.mode === 'title' ? 0 : LOOK,
      hz: 1 / (1 + max(0, cam.position.y - gy0) / 90),
      contact: LK.warm != null && st.mode !== 'sky' ? min(1, sun.intensity) * (1 - U.uNight.value) * (1 - skyO.u.storm.value) : 0,
      dof: PLAY?.S.photo ? 1 : 0,
      cloud: skyO.u.uCK.value < 0.5 && !WX.off ? { cu: gR.cu, fade: 1, rain: WX.shw, here: WX.here || 0 } : null,
    });
  FACE?.after?.();
  if (x > 0 && raw?.isScene) {
    renderer.setRenderTarget(null);
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, x, h);
    renderer.clear();
    renderer.render(raw, cam);
    renderer.setScissorTest(false);
  }
}
function loop(now) {
  const real = min(0.05, (now - last) / 1000),
    dt = PZ ? 1e-4 : real;
  last = now;
  if (resized) {
    resized = 0;
    prM = prTop();
    pr = min(pr, prM);
    size();
  }
  if (st.mode !== 'load') {
    // time-lapse: more of the world for each picture
    for (let i = LAPSE && AU?.on && P.car ? 4 : 0; i > 0; i--) advance(min(dt, 0.034), now);
    advance(dt, now);
    draw();
  }
  fps.push(real);
  if (fps.length === 60) {
    // the middle frame, so one slow moment while a street loads doesn't cost any sharpness
    const a = fps.sort((x, y) => x - y)[33];
    fps = [];
    // If far fewer dots made no difference, something else sets the pace: a 50 Hz screen, or Low Power Mode, which holds
    // Safari to 30 frames. Take that as the pace and put the dots back
    if (cap && a < cap * 0.85) cap = 0;
    if (was && a < was[0] * 0.94) was = null;
    if (was && pr < was[1] * 0.72 && a < 0.0345) {
      cap = a;
      roof = 0;
      pr = max(pr, was[1]);
      was = null;
      size();
    }
    if (!document.hidden && pool-- <= 0) {
      if (a > (cap ? cap * 1.15 : 0.0195)) {
        // a size that was too much once isn't tried again for a while, so the picture never see-saws
        if (roof && pr >= roof * 0.78) roofW *= 2;
        roof = pr;
        roofT = now;
        was ||= [a, pr];
        good = 0;
        pool = 1;
        const lo = prM * (LITE ? 0.5 : 0.52);
        if (pr > lo * 1.02) {
          pr = max(lo, pr * (a > 0.03 ? 0.78 : 0.88));
          size();
        } else if (a > 0.024 && auto && ql > 0) setQ(ql - 1);
        else if (a > 0.024 && dens > 0.45) {
          dens *= 0.8;
          U.uDens.value = dens;
        }
      } else if (a < (cap ? cap * 1.04 : 0.0178) && auto) {
        if (++good > 3) {
          good = 0;
          const to = min(prM, pr * 1.12);
          if (now - roofT > roofW) {
            roof *= 1.13;
            roofT = now;
          }
          if (pr < prM && (!roof || to < roof * 0.95)) {
            pr = to;
            size();
            pool = 1;
          } else if (pr >= prM && ql < 2 && !LITE && !roof) setQ(ql + 1);
        }
      } else good = 0;
    }
  }
  requestAnimationFrame(loop);
}
// wake up somewhere: load it behind the card with its name, then come down out of the sky
async function wake(S) {
  P.show = true;
  st.hour = S.hour;
  st.day = [5, 6, 0, 3][Math.floor(Math.random() * 4)];
  st.month = 4;
  lab();
  light(1);
  gR.fast(6);
  const x = S.at[0],
    z = -S.at[1];
  P.x = x;
  P.z = z;
  if (!S.home) await travel(x, z);
  if (!S.home && !S.road) {
    P.x = x;
    P.z = z;
    const h = solids.push(x, z, 0.4);
    if (h) {
      P.x = h.x;
      P.z = h.z;
    }
  }
  if (!S.road) P.yaw = C.yaw = S.yaw;
  P.y = gy(P.x, P.z);
  C.fy = P.y;
  C.idle = 0;
  C.snap = 0;
  walk.tick(P.x, P.z, 9);
  for (const p of city.peds) p.gone = 1;
}
async function play1(S, tour) {
  const story = tour === 'story';
  const fly1 = tour === 'plane';
  if (story || fly1) tour = false;
  if (fly1) S = { ...S, n: ['Savannah airport'], hour: 17.3 };
  const L = $('load'),
    K = $('tC');
  K.innerHTML = `<b>${S.n[0].toUpperCase() + S.n.slice(1)}</b><span>${hh(S.hour)}</span>`;
  L.classList.add('go');
  await new Promise((r) => setTimeout(r, still ? 60 : 900));
  st.mode = 'load';
  await wake(S);
  snd.pick(1 + Math.floor(Math.random() * (STATIONS.length - 1)));
  TI.end();
  HU.scene(null);
  if (tour) {
    enter(myCar);
    AU.engage();
  }
  const y = C.yaw,
    b = tour ? 26 : 95;
  intro = {
    t: 0,
    a: new THREE.Vector3(P.x - sin(y) * b, P.y + (tour ? 12 : 42), P.z - cos(y) * b),
    l: new THREE.Vector3(P.x + sin(y) * 14, P.y + 2, P.z + cos(y) * 14),
  };
  last = performance.now();
  for (let i = 0; i < 20; i++) advance(0.03, last);
  st.mode = still || tour || fly1 ? 'street' : 'intro';
  C.snap = tour ? 1 : 0;
  ui();
  if (fly1) {
    intro = null;
    await goPlane('prop');
  }
  await new Promise((r) => setTimeout(r, still ? 30 : 1100));
  L.classList.add('out');
  setTimeout(() => L.remove(), 1300);
  if (story) setTimeout(() => HU.start(HU.done ? 0 : HU.ch), still ? 50 : 5200);
  $('c').focus();
}
const skip = () => {
  intro.t = max(intro.t, 5);
};
(async () => {
  try {
    await build();
  } catch (e) {
    console.error(e);
    $('lt').textContent = 'The city could not load. Reload the page to try again.';
    return;
  }
  size();
  lab();
  years();
  rise.forEach((_, i) => {
    if (!(i % 4)) rise[i] = target[i >> 2];
  });
  U.tRise.value.needsUpdate = true;
  storm();
  light(1);
  split(0);
  P.y = gy(P.x, P.z);
  C.snap = 1;
  const test = Q.has('still');
  st.mode = 'street';
  advance(0.016, 1000);
  try {
    await renderer.compileAsync(scene, cam);
  } catch {}
  setQ(LITE ? 0 : ql);
  window.V = {
    get FW() {
      return FW;
    },
    get NW() {
      return NW;
    },
    get GL() {
      return GL;
    },
    nearStep,
    get TC() {
      return TC;
    },
    RT: RTU,
    get BK() {
      return BK;
    },
    SO,
    get PH() {
      return PH;
    },
    get TR() {
      return TR;
    },
    get PW() {
      return PW;
    },
    get HU() {
      return HU;
    },
    get PN() {
      return PN;
    },
    get SK() {
      return SK;
    },
    get PL() {
      return PL;
    },
    get CO() {
      return CO;
    },
    county,
    get DR() {
      return DR;
    },
    fly,
    get NAV() {
      return NAV;
    },
    get AU() {
      return AU;
    },
    get LV() {
      return LV;
    },
    net: D.all,
    E,
    RV,
    DOORS,
    goIn,
    goOut,
    px,
    CL,
    POI,
    PLAY,
    AN,
    get LF() {
      return LF;
    },
    gR,
    RTU,
    setQ,
    get near() {
      return near;
    },
    get gy() {
      return gy;
    },
    sun,
    hemi,
    K,
    st,
    cam,
    orbit,
    THREE,
    U,
    scene,
    light,
    years,
    storm,
    minute,
    split,
    open,
    sky,
    rec,
    draw,
    advance,
    D,
    T,
    pick,
    renderer,
    target,
    rise,
    city,
    P,
    C,
    I,
    act,
    enter,
    leave,
    skipAhead,
    looks,
    WX,
    get FACE() {
      return FACE;
    },
    back,
    topmost,
    goPlane,
    get TEA() {
      return TEA;
    },
    hail,
    get HAIL() {
      return HAIL;
    },
    lapse: (v) => (LAPSE = v),
    travel,
    wake,
    get TI() {
      return TI;
    },
    bigMap,
    LK,
    solids,
    ui,
    snd,
    size,
    pr: (v) => {
      pr = v;
      size();
    },
  };
  if (test && !Q.has('title')) {
    $('load').remove();
    ui();
    return;
  }
  TI = title({
    cam,
    gy,
    D,
    st,
    P,
    snd,
    still,
    hh,
    retime(h, m, d) {
      st.hour = h;
      st.month = m;
      st.day = d;
      lab();
      light(1);
      gR.fast(5);
      px.cut();
    },
    lights: (on) => (myCar.on = on ? 1 : 0),
    onPlay: play1,
    film: (f) => HU.scene(f),
    saved: () => HU && !HU.done && HU.ch > 0 && HU.CH[HU.ch][0],
  });
  TI.set(0);
  st.mode = 'title';
  advance(0.016, 1000);
  draw();
  say('Ready', 100);
  TI.ready();
  if (DIED && LITE) {
    const p = document.createElement('p');
    p.id = 'tD';
    p.textContent = `Last time the phone ran out of memory (“${DIED}”), so this is the lighter version.`;
    $('tT').after(p);
  }
  if (test) return;
  // the rest of the county arrives while you look at the title
  setTimeout(
    function go() {
      // on a phone it waits until the game itself is up and settled
      if (LITE && (st.mode === 'title' || st.mode === 'intro')) return setTimeout(go, 4000);
      countyUp().catch((e) => console.error(e));
    },
    LITE ? 9000 : 1500,
  );
  setTimeout(survived, 15000);
  requestAnimationFrame((t) => {
    last = t;
    loop(t);
  });
})();

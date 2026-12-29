// Your own face on the player. The photo is read by the page, lined up on the head by its eyes and mouth, and kept in
// this browser. Nothing is sent anywhere: there is no server to send it to.
import * as THREE from 'three';
import { src } from './lean.js';
import { cast } from './cast.js';

const { min, max, hypot, atan2, cos, sin, abs } = Math,
  cl = (x, a, b) => min(b, max(a, x)),
  KEY = 'gta-face',
  // how far below the eyes each body's mouth is, in metres
  MOUTH = {
    ...{ marcus: 0.076, will: 0.072, ken: 0.075, henry: 0.075, ray: 0.0725, theo: 0.072, jack: 0.0712 },
    ...{ dana: 0.063, claire: 0.0612, mai: 0.0625, ruth: 0.0625, june: 0.0606, nia: 0.063, kate: 0.0612 },
  },
  // the patch of head the photo covers: this much either side, above and below the eyes
  BX = 0.085,
  UP = 0.07,
  LO = 0.13,
  CW = 384,
  CH = Math.round((CW * (UP + LO)) / (2 * BX));

export function faceUI({ $, crowd, P, C, st, cam, toast, gy, leave, still }) {
  const box = $('fc'),
    pic = $('fcC'),
    G = pic.getContext('2d'),
    out = document.createElement('canvas'),
    O = out.getContext('2d', { willReadFrequently: true }),
    tex = new THREE.CanvasTexture(out),
    S = { on: false },
    H = [0, 0, 0],
    v3 = new THREE.Vector3();
  out.width = CW;
  out.height = CH;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  let body = 'marcus',
    was = null,
    img = null,
    dots = null, // left eye, right eye, mouth, in the picture's own pixels, as you see them
    fit = [1, 0, 0],
    me = null,
    skin = null,
    grab = -1,
    due = 0,
    kept = false;
  const KD = cast();
  if (!KD || !crowd.CM) return { open: () => toast('The people didn’t load, so there’s no head to put it on'), step() {} };
  // the middle of the eyes on each body
  const eyes = (k) => {
    if (k.eye) return k.eye;
    const g = k.geo[0].attributes,
      p = g.position,
      m = g.aM;
    let x = 0,
      y = 0,
      n = 0;
    for (let i = 0; i < p.count; i++)
      if (m.getX(i) === 4) {
        x += abs(p.getX(i));
        y += p.getY(i);
        n++;
      }
    return (k.eye = [x / n, y / n]);
  };
  // average colour of a body's own skin, to work out how far to move it toward yours
  const own = async (k) => {
    if (k.skin) return k.skin;
    const i = new Image();
    i.src = src('cast/' + k.name + '.webp');
    await i.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(i, 0, 0, 128, 128);
    return (k.skin = mean(x.getImageData(2, 2, 36, 124).data));
  };
  const lin = (c) => (c / 255) ** 2.2;
  // the middle of the pack by brightness, so shine, shadow and stubble don't pull it
  const mean = (d) => {
    const L = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) L.push([d[i], d[i + 1], d[i + 2]]);
    L.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
    const M = L.slice((L.length * 0.35) | 0, max(1, (L.length * 0.8) | 0)),
      r = [0, 0, 0];
    for (const q of M) for (let j = 0; j < 3; j++) r[j] += lin(q[j]) / M.length;
    return r;
  };
  // ---- the player becomes a person of their own, sharing the body's shape
  async function wear() {
    const k = KD.find((q) => q.name === body && !q.mine) || KD[0],
      [ex, ey] = eyes(k),
      a = await own(k);
    if (!me || me.of !== k) {
      me = crowd.CM.add(k, tex);
      me.of = k;
    }
    const f = me.face;
    f.on.value = img || kept ? 1 : 0;
    f.box.value.set(-BX, ey - LO, 1 / (2 * BX), 1 / (UP + LO));
    f.eye.value.set(ex, ey, MOUTH[k.name] || 0.07);
    if (skin) f.sk.value.set(...skin.map((c, i) => cl(c / a[i], 0.25, 4)));
    else f.sk.value.set(1, 1, 1);
    was ??= crowd.kinds[crowd.hero];
    crowd.kinds[crowd.hero] = me;
  }
  // straighten the photo so its eyes and mouth land on the head's
  function line() {
    if (!img) return;
    const k = KD.find((q) => q.name === body && !q.mine) || KD[0],
      [ex] = eyes(k),
      mo = MOUTH[k.name] || 0.07,
      pm = CW / (2 * BX),
      [a, b, m] = dots,
      cx = (a[0] + b[0]) / 2,
      cy = (a[1] + b[1]) / 2,
      an = atan2(b[1] - a[1], b[0] - a[0]),
      sx = (2 * ex * pm) / max(8, hypot(b[0] - a[0], b[1] - a[1])),
      dn = -(m[0] - cx) * sin(an) + (m[1] - cy) * cos(an),
      sy = cl((mo * pm) / max(8, dn), sx * 0.6, sx * 1.6);
    O.setTransform(1, 0, 0, 1, 0, 0);
    O.fillStyle = '#a98268';
    O.fillRect(0, 0, CW, CH);
    O.translate(CW / 2, UP * pm);
    O.scale(sx, sy);
    O.rotate(-an);
    O.translate(-cx, -cy);
    O.imageSmoothingQuality = 'high';
    O.drawImage(img, 0, 0);
    O.setTransform(1, 0, 0, 1, 0, 0);
    // under the eyes, either side of the nose: skin on nearly everybody, beard or not
    const w = (0.02 * pm) | 0,
      y = ((UP + mo * 0.38) * pm) | 0,
      d = [-1, 1].map((s) => O.getImageData((CW / 2 + s * ex * 1.12 * pm - w / 2) | 0, y, w, w).data),
      all = new Uint8ClampedArray(d[0].length * 2);
    all.set(d[0]);
    all.set(d[1], d[0].length);
    skin = mean(all);
    even();
    tex.needsUpdate = true;
  }
  // a lamp to one side leaves half a face dark, and the game brings its own light: take most of the slope out
  function even() {
    const n = 12,
      s = document.createElement('canvas');
    s.width = s.height = n;
    const x = s.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(out, CW * 0.14, CH * 0.12, CW * 0.72, CH * 0.76, 0, 0, n, n);
    const q = x.getImageData(0, 0, n, n).data,
      half = [0, 0],
      tot = [0, 0];
    for (let i = 0; i < n * n; i++) {
      const j = i % n < n / 2 ? 0 : 1;
      half[j] += q[i * 4] * 0.3 + q[i * 4 + 1] * 0.6 + q[i * 4 + 2] * 0.1;
      tot[j]++;
    }
    const l = half[0] / tot[0],
      r = half[1] / tot[1],
      k = cl(r / l, 0.4, 2.5);
    if (abs(k - 1) < 0.06) return;
    const g = O.createLinearGradient(CW * 0.2, 0, CW * 0.8, 0),
      dim = (v) => `rgb(${[0, 0, 0].map(() => Math.round(255 * v)).join()})`,
      e = min(1, (k < 1 ? k : 1 / k) ** 0.7);
    g.addColorStop(0, dim(k < 1 ? e : 1));
    g.addColorStop(1, dim(k < 1 ? 1 : e));
    O.globalCompositeOperation = 'multiply';
    O.fillStyle = g;
    O.fillRect(0, 0, CW, CH);
    O.globalCompositeOperation = 'source-over';
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ body, skin, img: img || kept ? out.toDataURL('image/jpeg', 0.88) : null }));
    } catch {
      toast('This browser won’t store the picture, so it lasts until you close the game');
    }
  };
  async function load() {
    let d = null;
    try {
      d = JSON.parse(localStorage.getItem(KEY));
    } catch {}
    if (!d) return;
    body = MOUTH[d.body] ? d.body : 'marcus';
    if (d.img) {
      const i = new Image();
      i.src = d.img;
      await i.decode();
      O.drawImage(i, 0, 0, CW, CH);
      tex.needsUpdate = true;
      skin = d.skin;
      kept = true;
    }
    await wear();
  }
  // ---- the panel
  const names = Object.keys(MOUTH);
  $('fcB').innerHTML = names
    .map(
      (n) =>
        `<button data-b="${n}" aria-label="${n[0].toUpperCase() + n.slice(1)}’s build and hair"><canvas width="96" height="112"></canvas></button>`,
    )
    .join('');
  const ui = () => {
    box.dataset.s = img ? 'fit' : 'pick';
    $('fcR').hidden = !kept && !img && !me;
    for (const b of $('fcB').children) b.setAttribute('aria-pressed', b.dataset.b === body);
    paint();
  };
  // little portraits of the bodies, drawn from their own heads
  let faced = 0;
  async function portraits() {
    if (faced++) return;
    for (const b of $('fcB').children) {
      const k = KD.find((q) => q.name === b.dataset.b && !q.mine);
      if (!k) {
        b.remove();
        continue;
      }
      await heads(k, b.firstElementChild).catch(() => {});
    }
  }
  async function heads(k, c) {
    const i = new Image();
    i.src = src('cast/' + k.name + '.webp');
    await i.decode();
    const t = document.createElement('canvas');
    t.width = t.height = 512;
    const T = t.getContext('2d', { willReadFrequently: true });
    T.drawImage(i, 0, 0, 512, 512);
    const D = T.getImageData(0, 0, 512, 512).data,
      W = c.width,
      h = c.height,
      x = c.getContext('2d'),
      I = x.createImageData(W, h),
      Z = new Float32Array(W * h).fill(-9),
      g = k.geo[0],
      p = g.attributes.position,
      n = g.attributes.normal,
      u = g.attributes.uv,
      m = g.attributes.aM,
      ix = g.index,
      [, ey] = eyes(k),
      s = W / 0.27,
      top = ey + 0.16;
    for (let a = 0; a < ix.count; a += 3) {
      const V = [ix.getX(a), ix.getX(a + 1), ix.getX(a + 2)];
      if (max(p.getY(V[0]), p.getY(V[1]), p.getY(V[2])) < ey - 0.17) continue;
      const X = V.map((q) => (p.getX(q) + 0.135) * s),
        Y = V.map((q) => (top - p.getY(q)) * s),
        d = (Y[1] - Y[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Y[0] - Y[2]);
      if (abs(d) < 1e-6) continue;
      const M = m.getX(V[0]),
        lit = 0.62 + 0.4 * cl(n.getZ(V[0]) * 0.7 + n.getY(V[0]) * 0.4, 0, 1);
      for (let yy = max(0, Math.floor(min(...Y))); yy <= min(h - 1, Math.ceil(max(...Y))); yy++)
        for (let xx = max(0, Math.floor(min(...X))); xx <= min(W - 1, Math.ceil(max(...X))); xx++) {
          const e = ((Y[1] - Y[2]) * (xx - X[2]) + (X[2] - X[1]) * (yy - Y[2])) / d,
            f = ((Y[2] - Y[0]) * (xx - X[2]) + (X[0] - X[2]) * (yy - Y[2])) / d,
            w = 1 - e - f;
          if (e < -0.02 || f < -0.02 || w < -0.02) continue;
          const z = e * p.getZ(V[0]) + f * p.getZ(V[1]) + w * p.getZ(V[2]),
            o = yy * W + xx;
          if (z <= Z[o]) continue;
          const uu = cl(((e * u.getX(V[0]) + f * u.getX(V[1]) + w * u.getX(V[2])) * 512) | 0, 0, 511),
            vv = cl(((e * u.getY(V[0]) + f * u.getY(V[1]) + w * u.getY(V[2])) * 512) | 0, 0, 511),
            j = (vv * 512 + uu) * 4;
          if (D[j + 3] < 90) continue;
          Z[o] = z;
          for (let q = 0; q < 3; q++) I.data[o * 4 + q] = D[j + q] * (M === 4 ? 1 : lit);
          I.data[o * 4 + 3] = 255;
        }
    }
    x.putImageData(I, 0, 0);
    await new Promise((r) => setTimeout(r));
  }
  // the photo with its three dots
  let k0 = 1;
  function paint() {
    if (!img) return;
    const w = pic.clientWidth || 300,
      h = pic.clientHeight || 220,
      R = min(3, devicePixelRatio || 1);
    if (pic.width !== Math.round(w * R)) pic.width = Math.round(w * R);
    if (pic.height !== Math.round(h * R)) pic.height = Math.round(h * R);
    G.setTransform(R, 0, 0, R, 0, 0);
    G.fillStyle = '#14071a';
    G.fillRect(0, 0, w, h);
    k0 = min(w / img.width, h / img.height) * fit[0];
    const ox = (w - img.width * k0) / 2 + fit[1],
      oy = (h - img.height * k0) / 2 + fit[2];
    fit.o = [ox, oy];
    G.drawImage(img, ox, oy, img.width * k0, img.height * k0);
    dots.forEach((d, i) => {
      const x = d[0] * k0 + ox,
        y = d[1] * k0 + oy;
      G.lineWidth = 5;
      G.strokeStyle = '#1f0b24b0';
      G.beginPath();
      if (i < 2) G.arc(x, y, 13, 0, 7);
      else G.ellipse(x, y, 24, 10, 0, 0, 7);
      G.stroke();
      G.lineWidth = 2.5;
      G.strokeStyle = grab === i ? '#fff' : '#ff4f9e';
      G.stroke();
      G.fillStyle = '#fff';
      G.beginPath();
      G.arc(x, y, 2.2, 0, 7);
      G.fill();
    });
  }
  const at = (e) => {
    const r = pic.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const F = new Map();
  let pin = null,
    off = [0, 0];
  pic.addEventListener('pointerdown', (e) => {
    if (!img) return;
    e.preventDefault();
    pic.setPointerCapture(e.pointerId);
    const p = at(e);
    F.set(e.pointerId, p);
    if (F.size === 2) {
      const [a, b] = [...F.values()];
      pin = [hypot(a[0] - b[0], a[1] - b[1]), fit[0]];
      grab = -1;
      return;
    }
    let b = 46;
    grab = -1;
    dots.forEach((d, i) => {
      const x = d[0] * k0 + fit.o[0],
        y = d[1] * k0 + fit.o[1],
        l = hypot(p[0] - x, p[1] - y);
      if (l < b) {
        b = l;
        grab = i;
        off = [x - p[0], y - p[1]];
      }
    });
    paint();
  });
  pic.addEventListener('pointermove', (e) => {
    const l = F.get(e.pointerId);
    if (!l) return;
    const p = at(e);
    F.set(e.pointerId, p);
    if (F.size === 2 && pin) {
      const [a, b] = [...F.values()];
      fit[0] = cl((pin[1] * hypot(a[0] - b[0], a[1] - b[1])) / max(20, pin[0]), 1, 8);
    } else if (grab >= 0) {
      dots[grab] = [(p[0] + off[0] - fit.o[0]) / k0, (p[1] + off[1] - fit.o[1]) / k0];
      due = 1;
    } else {
      fit[1] += p[0] - l[0];
      fit[2] += p[1] - l[1];
    }
    paint();
  });
  for (const k of ['pointerup', 'pointercancel'])
    pic.addEventListener(k, (e) => {
      F.delete(e.pointerId);
      pin = null;
      grab = -1;
      if (img) paint();
    });
  // dots start where eyes and a mouth usually are, or where they really are if the browser can find them
  async function take(f) {
    if (!f) return;
    let b;
    try {
      b = await createImageBitmap(f, { imageOrientation: 'from-image' });
    } catch {
      return toast('That file didn’t open as a picture');
    }
    const s = min(1, 1100 / max(b.width, b.height)),
      c = document.createElement('canvas');
    c.width = Math.round(b.width * s);
    c.height = Math.round(b.height * s);
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    b.close?.();
    img = c;
    const w = c.width,
      h = c.height,
      u = min(w, h);
    dots = [
      [w / 2 - u * 0.13, h * 0.44],
      [w / 2 + u * 0.13, h * 0.44],
      [w / 2, h * 0.44 + u * 0.29],
    ];
    fit = [1, 0, 0];
    try {
      const [q] = await new window.FaceDetector({ maxDetectedFaces: 1 }).detect(c),
        L = q.landmarks,
        E = L.filter((l) => l.type === 'eye').map((l) => {
          const n = l.locations.length;
          return [l.locations.reduce((a, p) => a + p.x, 0) / n, l.locations.reduce((a, p) => a + p.y, 0) / n];
        }),
        m = L.find((l) => l.type === 'mouth').locations,
        mm = [m.reduce((a, p) => a + p.x, 0) / m.length, m.reduce((a, p) => a + p.y, 0) / m.length];
      if (E.length === 2) dots = [...E.sort((a, b) => a[0] - b[0]), mm];
    } catch {}
    ui();
    line();
    await wear();
  }
  for (const i of [$('fcI'), $('fcJ')])
    i.onchange = () => {
      take(i.files[0]);
      i.value = '';
    };
  $('fcB').onclick = async (e) => {
    const b = e.target.closest('[data-b]');
    if (!b) return;
    body = b.dataset.b;
    line();
    await wear();
    ui();
  };
  const close = (ok) => {
    if (!S.on) return;
    S.on = false;
    box.hidden = true;
    document.body.classList.remove('fcO');
    if (ok || (!img && me)) {
      if (img) kept = true;
      if (me) save();
    }
    img = null;
    C.snap = 1;
  };
  $('fcD').onclick = () => close(true);
  $('fcN').onclick = () => {
    img = null;
    ui();
  };
  $('fcR').onclick = () => {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    img = skin = null;
    kept = false;
    body = 'marcus';
    if (was) crowd.kinds[crowd.hero] = was;
    if (me) me.face.on.value = 0;
    me = null;
    ui();
  };
  Object.assign(S, {
    load,
    take,
    close,
    dots() {
      return dots;
    },
    open() {
      if (st.mode !== 'street') return toast('Land first, then change your face');
      if (P.in) return toast('Go outside first. The light’s better');
      if (P.car) leave();
      S.on = true;
      S.a = P.yaw;
      box.hidden = false;
      document.body.classList.add('fcO');
      ui();
      portraits();
    },
    // the camera stands in front of you while you do it
    step(dt) {
      if (!S.on) return;
      if (due) {
        due = 0;
        line();
        wear();
      }
      crowd.hand(crowd.hero, 3, H);
      const up = innerHeight > innerWidth,
        r = box.firstElementChild.getBoundingClientRect(),
        a = S.a + 0.32 * sin(performance.now() * 0.0006) * (still ? 0 : 1),
        d = up ? 0.86 : 0.8;
      P.yaw = S.a;
      cam.fov = up ? 40 : 34;
      cam.position.set(H[0] + sin(a) * d, max(gy(H[0], H[2]) + 0.3, H[1] + 0.03), H[2] + cos(a) * d);
      cam.lookAt(v3.set(H[0], H[1] + 0.005, H[2]));
      // your head goes in the middle of whatever the panel leaves
      const w = innerWidth,
        h = innerHeight;
      if (up) cam.setViewOffset(w, h, 0, (h - r.top) / 2, w, h);
      else cam.setViewOffset(w, h, (w - r.left) / 2, 0, w, h);
      cam.updateMatrixWorld();
      S.view = 1;
    },
    after() {
      if (S.view) {
        S.view = 0;
        cam.clearViewOffset();
      }
    },
  });
  return S;
}

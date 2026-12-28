// Phones and tablets. A browser there gives a page a fraction of the memory a computer does and closes it without a word
// when it asks for more, so everything big has a small version, and nothing is kept in two places.
import * as THREE from 'three';
const Q = new URLSearchParams(location.search),
  keep = (f, d) => {
    try {
      return f() ?? d;
    } catch {
      return d;
    }
  };
export const TOUCH = matchMedia('(pointer:coarse)').matches || Q.has('touch'),
  LITE = Q.has('full') ? false : TOUCH || Q.has('lite'),
  SMALL = Math.min(innerWidth, innerHeight) < 560;
// did the last visit die while loading? then ask for less this time
const K = 'gta-load',
  last = keep(() => JSON.parse(localStorage.getItem(K)), null),
  died = last && !last.ok && Date.now() - last.t < 864e5 ? last : null;
export const DIED = died?.at || '',
  TINY = LITE && (Q.has('tiny') || !!(died || last?.tiny));
let mark = { t: Date.now(), at: 'Starting', ok: 0, tiny: TINY ? 1 : 0 };
const put = () => keep(() => localStorage.setItem(K, JSON.stringify(mark)));
export const stage = (at) => {
  if (!LITE || mark.ok) return;
  mark.at = at;
  put();
};
export const survived = () => {
  mark.ok = 1;
  put();
};
// ---- pictures: half-size copies live in m/
const HALF = /^(img\/(aerial\.jpg|ground\.png|zone\.png|outer\.jpg)|data\/so\/(far|map)\.jpg|data\/county\.jpg|cast\/.*\.webp)$/;
export const src = (u) => {
  const v = u.replace('img/../', '');
  return LITE && HALF.test(v) ? 'm/' + v : v;
};
// once a picture is on the graphics card the page does not need its own copy
export const letGo = (t) => {
  t.onUpdate = () => {
    const s = t.source.data;
    if (s) t.source.data = { width: s.width, height: s.height };
    t.onUpdate = null;
  };
  return t;
};
export const lose = (a) =>
  a.onUpload(function () {
    this.array = null;
  });
export function picture(u, { srgb = 0, hold = 0, an = LITE ? 4 : 8, max = 0 } = {}) {
  return new Promise((ok, no) =>
    new THREE.TextureLoader().load(
      src(u),
      (t) => {
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = an;
        if (LITE && max && t.image.width > max) {
          const c = document.createElement('canvas'),
            k = max / t.image.width;
          c.width = max;
          c.height = Math.round(t.image.height * k);
          c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height);
          t.image = c;
        }
        ok(hold || !LITE ? t : letGo(t));
      },
      undefined,
      no,
    ),
  );
}

// a list of numbers that grows without the page paying eight bytes and a copy for each one
export class Grow {
  constructor(T = Float32Array, k = 1, n = 1024) {
    this.a = new T(n);
    this.k = k;
    this.length = 0;
  }
  push() {
    const n = arguments.length;
    if (this.length + n > this.a.length) {
      const b = new this.a.constructor(Math.ceil((this.length + n) * 1.6));
      b.set(this.a);
      this.a = b;
    }
    for (let i = 0; i < n; i++) this.a[this.length++] = arguments[i] * this.k;
  }
  get done() {
    return this.a.slice(0, this.length);
  }
}

// ---- the downtown trees, grown ahead of time by tools/phone/grow.py, so a phone only has to unpack them
export async function grown() {
  if (!LITE || !('DecompressionStream' in window) || Q.has('grow')) return null;
  try {
    const r = await fetch('m/trees.bin');
    if (!r.ok) return null;
    const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
      n = new Uint32Array(b, 0, 1)[0],
      H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))),
      at = Math.ceil((4 + n) / 4) * 4,
      T = { f: Float32Array, h: Int16Array, H: Uint16Array, b: Int8Array, B: Uint8Array },
      get = ([t, o, c]) => new T[t](b, at + o, c),
      place = (q, O) => {
        const a = get(q),
          p = new Float32Array(a.length);
        for (let i = 0; i < a.length; i++) p[i] = a[i] / 400 + O[i % 3];
        return p;
      };
    return {
      trees: H.trees,
      sprite: H.sprite.map((q) => get(q).slice()),
      leaves: H.leaves.map((q) => {
        const s = get(q.S),
          S = new Float32Array(s.length);
        for (let i = 0; i < s.length; i++) S[i] = i % 4 ? s[i] / 100 : s[i];
        return { P: place(q.P, q.o), N: get(q.N).slice(), S, I: Float32Array.from(get(q.I)) };
      }),
      moss: H.moss.map(([k, q]) => [k, get(q).slice()]),
      wood: H.wood.map((q) => ({
        k: q.k,
        th: q.th,
        P: place(q.P, q.o),
        N: get(q.N).slice(),
        K: get(q.K).slice(),
        I: get(q.I).slice(),
      })),
    };
  } catch (e) {
    console.warn(e);
    return null;
  }
}

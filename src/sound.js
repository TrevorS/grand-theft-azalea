// Every sound is made here: insects, engine, tyres, bells and rain. The music is in music.js.
import { band, STATIONS, SETS, TITLES } from './music.js';
export { STATIONS };
const PLACE = { jazz: ['bop', 'river'], shout: ['ring'], cumbia: ['cumbia', 'vals'], mall: ['mall'] };
let MU = false;
// the mixer: what the player set, 0 to 100, and what each channel does at 70
export const CHAN = { all: 80, music: 80, cars: 75, city: 65, nature: 50, voice: 80 },
  LEVEL = { ...CHAN };
try {
  Object.assign(LEVEL, JSON.parse(localStorage.getItem('mixer-3') || '{}'));
} catch {}
const gainOf = (k) => (LEVEL[k] / 70) ** 1.7 * (k === 'all' ? 0.7 : 1);
export function sound() {
  let A = null,
    out,
    BUS = {},
    on = false,
    N = {},
    st = 1,
    inCar = 0,
    buds = 0,
    seed = 1;
  const t = () => A.currentTime,
    rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    mtof = (m) => 440 * 2 ** ((m - 69) / 12);
  const noiseBuf = (s, brown) => {
    const b = A.createBuffer(1, A.sampleRate * s, A.sampleRate),
      d = b.getChannelData(0);
    let l = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      d[i] = brown ? (l = (l + 0.02 * w) / 1.02) * 3.2 : w;
    }
    return b;
  };
  const max0 = (x) => (x > 0 ? x : 0);
  const loop = (buf, f, type, q, g0 = 0, to = out) => {
    const s = A.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    const b = A.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    const g = A.createGain();
    g.gain.value = g0;
    s.connect(b).connect(g).connect(to);
    s.start(0, Math.random());
    return { b, g: g.gain, s };
  };
  const env = (g, at, a, d, v) => {
    g.setValueAtTime(0, at);
    g.linearRampToValueAtTime(v, at + a);
    g.exponentialRampToValueAtTime(0.0004, at + a + d);
  };
  const tone = (f, at, d, v, type, to, a = 0.005, f2) => {
    const o = A.createOscillator(),
      g = A.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + d * 0.7);
    env(g.gain, at, a, d, v);
    o.connect(g).connect(to);
    o.start(at);
    o.stop(at + a + d + 0.05);
    return o;
  };
  const hit = (at, d, v, f, type, to, q = 0.8) => {
    const s = A.createBufferSource();
    s.buffer = N.w;
    const b = A.createBiquadFilter(),
      g = A.createGain();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    env(g.gain, at, 0.002, d, v);
    s.connect(b).connect(g).connect(to);
    s.start(at, Math.random() * 1.5, d + 0.1);
  };
  function start() {
    if (A) {
      A.resume();
      return;
    }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    A = new C();
    on = true;
    // a limiter at the end, so a crash does not push the music down for long
    const c = A.createDynamicsCompressor();
    c.threshold.value = -7;
    c.knee.value = 5;
    c.ratio.value = 14;
    c.attack.value = 0.002;
    c.release.value = 0.12;
    out = A.createGain();
    out.gain.value = MU ? 0 : gainOf('all');
    out.connect(c).connect(A.destination);
    BUS = {};
    for (const k of ['music', 'cars', 'city', 'nature']) {
      BUS[k] = A.createGain();
      BUS[k].gain.value = gainOf(k);
      BUS[k].connect(out);
    }
    N.w = noiseBuf(2);
    N.br = noiseBuf(4, true);
    N.hum = loop(N.br, 260, 'lowpass', 0.3, 0.05, BUS.city);
    N.leaf = loop(N.w, 2600, 'bandpass', 0.4, 0.004, BUS.nature);
    N.rain = loop(N.w, 1500, 'highpass', 0.3, 0, BUS.city);
    N.gale = loop(N.br, 240, 'lowpass', 0.6, 0, BUS.city);
    N.howl = loop(N.w, 420, 'bandpass', 7, 0, BUS.city);
    N.whis = loop(N.w, 1150, 'bandpass', 16, 0, BUS.city);
    N.wind = loop(N.w, 700, 'bandpass', 0.5, 0, BUS.cars);
    N.sq = loop(N.w, 1250, 'bandpass', 9, 0, BUS.cars);
    N.sq2 = loop(N.w, 1720, 'bandpass', 14, 0, BUS.cars);
    N.roll = loop(N.br, 420, 'lowpass', 0.4, 0, BUS.cars);
    N.cic = loop(N.w, 5200, 'bandpass', 14);
    const am = A.createOscillator(),
      ag = A.createGain(),
      pg = A.createGain();
    am.frequency.value = 62;
    am.type = 'square';
    ag.gain.value = 0.5;
    pg.gain.value = 0.5;
    N.cicOut = A.createGain();
    N.cicOut.gain.value = 0;
    N.cic.g.value = 1;
    N.cic.s.disconnect();
    N.cic.b.disconnect(); // only the pulsing copy is heard, never the bare hiss
    N.cic.s.connect(N.cic.b).connect(pg).connect(N.cicOut).connect(BUS.nature);
    am.connect(ag).connect(pg.gain);
    am.start();
    const sw = A.createOscillator(),
      sg = A.createGain();
    sw.frequency.value = 0.11;
    sg.gain.value = 0.22;
    sw.connect(sg).connect(pg.gain);
    sw.start();
    N.eng = A.createGain();
    N.eng.gain.value = 0;
    N.engF = A.createBiquadFilter();
    N.engF.type = 'lowpass';
    N.engF.frequency.value = 420;
    N.engF.Q.value = 1.2;
    const sh = A.createWaveShaper(),
      cv = new Float32Array(257);
    for (let i = 0; i < 257; i++) {
      const x = i / 128 - 1;
      cv[i] = Math.tanh(x * 2.4);
    }
    sh.curve = cv;
    N.o = [
      [1, 'sawtooth', 0.4],
      [0.5, 'triangle', 0.55],
      [1.5, 'sawtooth', 0.16],
      [2.01, 'square', 0.08],
    ].map(([k, ty, v]) => {
      const o = A.createOscillator(),
        g = A.createGain();
      o.type = ty;
      o.frequency.value = 40 * k;
      g.gain.value = v;
      o.connect(g).connect(sh);
      o.start();
      return [o, k];
    });
    sh.connect(N.engF).connect(N.eng).connect(BUS.cars);
    // four other cars you can hear go by
    N.tv = [0, 1, 2, 3].map(() => {
      const o = A.createOscillator(),
        o2 = A.createOscillator(),
        F = A.createBiquadFilter(),
        g = A.createGain(),
        p = A.createStereoPanner(),
        w = A.createBufferSource(),
        wf = A.createBiquadFilter(),
        wg = A.createGain(),
        og = A.createGain();
      o.type = 'sawtooth';
      o2.type = 'square';
      o.frequency.value = 60;
      o2.frequency.value = 30.5;
      F.type = 'lowpass';
      F.frequency.value = 340;
      og.gain.value = 0.5;
      w.buffer = N.w;
      w.loop = true;
      wf.type = 'bandpass';
      wf.frequency.value = 650;
      wf.Q.value = 0.5;
      wg.gain.value = 0;
      g.gain.value = 0;
      o.connect(F);
      o2.connect(og).connect(F);
      F.connect(g);
      w.connect(wf).connect(wg).connect(g);
      g.connect(p).connect(BUS.cars);
      o.start();
      o2.start();
      w.start(0, Math.random());
      return { o, o2, F, g: g.gain, p: p.pan, w: wg.gain, wf: wf.frequency };
    });
    N.scene = A.createGain();
    N.scene.gain.value = 0;
    N.sceneF = A.createBiquadFilter();
    N.sceneF.type = 'lowpass';
    N.sceneF.frequency.value = 6000;
    N.scene.connect(N.sceneF).connect(BUS.music);
    N.radio = A.createGain();
    N.radio.gain.value = 0;
    N.duck = A.createGain();
    N.radio.connect(N.duck).connect(BUS.music);
    const dl = A.createDelay(1),
      df = A.createGain(),
      dw = A.createGain();
    dl.delayTime.value = 0.33;
    df.gain.value = 0.34;
    dw.gain.value = 0.22;
    N.send = A.createGain();
    N.send.gain.value = 1;
    N.send.connect(dl).connect(df).connect(dl);
    dl.connect(dw).connect(N.radio);
  }
  const pluck = (f, at, v, to, bright = 2400, d = 1.3) => {
    const n = Math.max(2, Math.round(A.sampleRate / f)),
      L = Math.round(A.sampleRate * d),
      b = A.createBuffer(1, L, A.sampleRate),
      x = b.getChannelData(0),
      r = new Float32Array(n);
    for (let i = 0; i < n; i++) r[i] = Math.random() * 2 - 1;
    let k = 0;
    for (let i = 0; i < L; i++) {
      const m = (k + 1) % n;
      x[i] = r[k];
      r[k] = (r[k] + r[m]) * 0.4985;
      k = m;
    }
    const s = A.createBufferSource();
    s.buffer = b;
    const F = A.createBiquadFilter(),
      g = A.createGain();
    F.type = 'lowpass';
    F.frequency.value = bright;
    g.gain.setValueAtTime(v, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + d);
    s.connect(F).connect(g);
    g.connect(to);
    g.connect(N.send);
    s.start(at);
  };
  const ep = (f, at, d, v, to) => {
    const c = A.createOscillator(),
      m = A.createOscillator(),
      mg = A.createGain(),
      g = A.createGain();
    c.frequency.value = f;
    m.frequency.value = f * 2;
    mg.gain.setValueAtTime(f * 1.1, at);
    mg.gain.exponentialRampToValueAtTime(f * 0.05, at + 0.5);
    m.connect(mg).connect(c.frequency);
    env(g.gain, at, 0.008, d, v);
    c.connect(g);
    g.connect(to);
    g.connect(N.send);
    c.start(at);
    m.start(at);
    c.stop(at + d + 0.1);
    m.stop(at + d + 0.1);
  };
  const pad = (f, at, d, v, to) => {
    const F = A.createBiquadFilter(),
      g = A.createGain();
    F.type = 'lowpass';
    F.frequency.setValueAtTime(500, at);
    F.frequency.linearRampToValueAtTime(1500, at + d * 0.5);
    F.frequency.linearRampToValueAtTime(600, at + d);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + 0.25);
    g.gain.setValueAtTime(v, at + d - 0.2);
    g.gain.linearRampToValueAtTime(0, at + d + 0.25);
    for (const e of [0.996, 1.005]) {
      const o = A.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f * e;
      o.connect(F);
      o.start(at);
      o.stop(at + d + 0.3);
    }
    F.connect(g).connect(to);
    g.connect(N.send);
  };
  const kick = (at, v, to) => tone(130, at, 0.24, v, 'sine', to, 0.002, 42),
    snare = (at, v, to) => {
      hit(at, 0.16, v, 1800, 'highpass', to);
      tone(210, at, 0.09, v * 0.5, 'triangle', to, 0.001, 140);
    },
    hat = (at, v, to, d = 0.035) => hit(at, d, v, 8000, 'highpass', to);
  const mel = (k, a) => {
    seed = k * 7919 + 13;
    for (let i = 0; i < 3; i++) rnd();
    return a[Math.floor(rnd() * a.length)];
  };
  // the car radio, and a second band for wherever music is playing nearby
  let RB = null,
    SB = null,
    on1 = 0,
    ttl = false,
    sq = null,
    on2 = null;
  function music() {
    if (st && inCar) {
      if (!RB) {
        RB = band(A, N.radio);
        RB.next = (a, b) => N.onSong?.(a, b);
      }
      // the title has a song of its own, from the top
      const w = ttl ? -1 : st;
      if (on1 !== w) RB.tune(ttl ? ['haint'] : SETS[st], ttl);
      on1 = w;
      RB.run(t() + 0.35);
    } else if (on1) {
      RB.stop();
      on1 = 0;
    }
    const w = PLACE[sK] ? sK : null;
    if (w !== on2) {
      on2 = w;
      if (w) (SB = SB || band(A, N.scene)).tune(PLACE[w]);
      else SB?.stop();
    }
    if (on2) SB.run(t() + 0.35);
  }
  // street music: small loops for whatever is happening nearby
  let sK = null,
    sN = 0,
    sI = 0;
  const brass = (f, at, d, v, to) => {
      const o = A.createOscillator(),
        F = A.createBiquadFilter(),
        g = A.createGain(),
        l = A.createOscillator(),
        lg = A.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.97, at);
      o.frequency.linearRampToValueAtTime(f, at + 0.05);
      l.frequency.value = 5.4;
      lg.gain.setValueAtTime(0, at);
      lg.gain.linearRampToValueAtTime(f * 0.009, at + d * 0.8);
      l.connect(lg).connect(o.frequency);
      F.type = 'lowpass';
      F.Q.value = 1.4;
      F.frequency.setValueAtTime(500, at);
      F.frequency.linearRampToValueAtTime(2300, at + 0.06);
      F.frequency.linearRampToValueAtTime(1100, at + d);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(v, at + 0.03);
      g.gain.setValueAtTime(v * 0.8, at + d * 0.7);
      g.gain.linearRampToValueAtTime(0, at + d);
      o.connect(F).connect(g).connect(to);
      o.start(at);
      l.start(at);
      o.stop(at + d + 0.05);
      l.stop(at + d + 0.05);
    },
    fid = (f, at, d, v, to) => {
      const o = A.createOscillator(),
        o2 = A.createOscillator(),
        F = A.createBiquadFilter(),
        g = A.createGain(),
        l = A.createOscillator(),
        lg = A.createGain();
      o.type = o2.type = 'sawtooth';
      o.frequency.value = f;
      o2.frequency.value = f * 1.004;
      l.frequency.value = 5.8;
      lg.gain.value = f * 0.006;
      l.connect(lg);
      lg.connect(o.frequency);
      lg.connect(o2.frequency);
      F.type = 'peaking';
      F.frequency.value = 1200;
      F.gain.value = 7;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(v, at + Math.min(0.07, d * 0.3));
      g.gain.linearRampToValueAtTime(0, at + d);
      const lp = A.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3400;
      o.connect(F);
      o2.connect(F);
      F.connect(lp).connect(g).connect(to);
      for (const q of [o, o2, l]) {
        q.start(at);
        q.stop(at + d + 0.05);
      }
    },
    clap = (at, v, to) => {
      for (const e of [0, 0.008, 0.019])
        hit(at + e + Math.random() * 0.004, 0.045, v, 1300 + Math.random() * 500, 'bandpass', to, 1.6);
    },
    big = (at, v, to) => {
      tone(96, at, 0.5, v, 'sine', to, 0.002, 58);
      hit(at, 0.06, v * 0.3, 420, 'lowpass', to);
    };
  function street() {
    const R = N.scene;
    if (!sK || !R || PLACE[sK]) {
      sN = 0;
      return;
    }
    if (!sN || sN < t() - 0.5) {
      sN = t() + 0.08;
      sI = 0;
    }
    while (sN < t() + 0.25) {
      const i = sI % 16,
        b = Math.floor(sI / 16),
        at = sN;
      let d = 0.12;
      if (sK === 'jazz') {
        d = (60 / 148 / 2) * (i % 2 ? 0.68 : 1.32);
        const c = [
            [46, [0, 4, 7, 10]],
            [51, [0, 4, 7, 10]],
            [46, [0, 4, 7, 10]],
            [46, [0, 4, 7, 10]],
            [51, [0, 4, 7, 10]],
            [52, [0, 3, 6, 9]],
            [46, [0, 4, 7, 10]],
            [43, [0, 4, 7, 10]],
            [48, [0, 3, 7, 10]],
            [41, [0, 4, 7, 10]],
            [46, [0, 4, 7, 10]],
            [41, [0, 4, 7, 10]],
          ][Math.floor(sI / 8) % 12],
          q = sI % 8;
        if (q % 2 === 0) pluck(mtof(c[0] - 12 + [0, c[1][1], c[1][2], c[1][3] - 1][q / 2]), at, 0.5, R, 700, 0.5);
        hat(at, q % 4 === 2 ? 0.06 : q % 2 ? 0.02 : 0.035, R, 0.05);
        if (q === 2 || q === 6) hit(at, 0.03, 0.05, 6500, 'highpass', R);
        if (q === 3 || (q === 6 && b % 2)) for (const n of c[1]) ep(mtof(c[0] + 12 + n), at, 0.25, 0.03, R);
        if (b % 6 < 4 && mel((sI % 192) + 7, [0, 1, 1, 1]) && (q % 2 === 0 || mel(sI % 96, [0, 1])))
          brass(mtof(c[0] + 12 + mel(sI % 192, [...c[1], 12, 14, 15])), at, d * mel(sI % 64, [1, 1.6, 2.4]), 0.055, R);
        if (Math.random() < 0.02) snare(at, 0.05, R);
      } else if (sK === 'shout') {
        d = 60 / 104 / 4;
        if ([0, 6, 12].includes(i)) {
          hit(at, 0.07, 0.34, 210, 'lowpass', R, 2);
          tone(118, at, 0.07, 0.3, 'triangle', R, 0.001, 70);
        }
        if ([4, 12].includes(i)) for (let k = 0; k < 4; k++) clap(at + Math.random() * 0.02, 0.1, R);
        if ([3, 10, 14].includes(i)) for (let k = 0; k < 2; k++) clap(at + Math.random() * 0.015, 0.06, R);
      } else if (sK === 'violin') {
        d = 60 / 76 / 2;
        const sc = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16],
          ch = [0, 5, 3, 4][Math.floor(sI / 8) % 4];
        if (sI % 8 !== 7)
          fid(mtof(62 + sc[(ch + mel((sI % 64) + 40, [0, 2, 4, 5, 7])) % 10]), at, d * mel(sI % 32, [1, 1, 1.9]), 0.05, R);
      } else if (sK === 'fiddle') {
        d = 60 / 116 / 3;
        const sc = [0, 2, 4, 5, 7, 9, 10, 12, 14];
        const k = sI % 48;
        fid(
          mtof(62 + sc[(mel(k + 200, [0, 1, 2, 3, 4]) + (k % 6 === 0 ? 0 : k % 3) + (Math.floor(sI / 48) % 2 ? 2 : 0)) % 9]),
          at,
          d * 0.92,
          0.045 * (sI % 3 ? 0.75 : 1.1),
          R,
        );
        if (sI % 3 === 0) hit(at, 0.05, sI % 6 ? 0.06 : 0.12, 300, 'lowpass', R);
        if (sI % 6 === 3) clap(at, 0.035, R);
      } else if (sK === 'lion') {
        d = 60 / 132 / 4;
        if ([0, 3, 6, 8, 10, 12].includes(i)) big(at, i % 8 ? 0.3 : 0.5, R);
        if (b % 4 === 3 && i > 11) big(at, 0.28, R);
        if (i % 4 === 0) {
          for (const f of [2310, 3170, 4420, 5230]) tone(f, at, i % 8 ? 0.12 : 0.5, 0.018, 'square', R, 0.001);
          hit(at, 0.25, 0.05, 5200, 'bandpass', R, 1.2);
        }
        if (i % 4 === 2) hit(at, 0.05, 0.04, 6000, 'highpass', R);
      } else if (sK === 'salsa') {
        d = 60 / 178 / 2;
        const q = sI % 16;
        if ([0, 3, 6, 10, 12].includes(q)) tone(2480, at, 0.05, 0.07, 'sine', R, 0.001);
        if (q % 8 === 6) tone(330, at, 0.12, 0.13, 'sine', R, 0.001, 290);
        if (q % 8 === 7) tone(250, at, 0.16, 0.14, 'sine', R, 0.001, 220);
        hat(at, q % 4 === 2 ? 0.035 : 0.015, R);
        const c = [
          [45, [0, 3, 7]],
          [50, [0, 3, 7]],
          [52, [0, 4, 7]],
          [50, [0, 3, 7]],
        ][b % 4];
        if ([3, 6].includes(q % 8)) pluck(mtof(c[0] - 12 + (q % 8 === 6 ? 7 : 0)), at, 0.4, R, 600, 0.4);
        if ([0, 3, 4, 7, 9, 11, 13, 14].includes(q))
          for (const o of [12, 24]) ep(mtof(c[0] + o + c[1][mel(q, [0, 1, 2])]), at, 0.2, 0.035, R);
        if (b % 8 > 5 && [2, 5, 8].includes(q)) for (const n of c[1]) brass(mtof(c[0] + 19 + n), at, d * 1.4, 0.025, R);
      }
      sN += d;
      sI++;
    }
  }
  const S = (p, v, k = 0.15) => p.setTargetAtTime(v, t(), k);
  let birdT = 0,
    wlT = 0,
    faT = 45,
    crT = 0,
    sqP = 0;
  return {
    chime(k) {
      if (!A) return;
      [
        [0, 4],
        [0, 4, 7, 12],
      ][k].forEach((n, i) => tone(mtof(76 + n), t() + i * 0.09, 0.5, 0.07, 'sine', out, 0.004));
    },
    inside(v) {
      if (A && !MU) S(out.gain, gainOf('all') * (v ? 0.3 : 1), 0.12);
    },
    // four small motors that never quite agree
    drone(v, load) {
      if (!A) return;
      if (!N.dr && v) {
        N.dr = A.createGain();
        N.dr.gain.value = 0;
        const f = A.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 900;
        f.Q.value = 0.6;
        f.connect(N.dr).connect(BUS.cars);
        N.drO = [1, 1.013, 0.988, 1.027].map((k) => {
          const o = A.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = 190 * k;
          o.connect(f);
          o.start();
          return [o, k];
        });
        N.drA = loop(N.w, 2300, 'bandpass', 0.8, 0, BUS.cars);
      }
      if (!N.dr) return;
      S(N.dr.gain, v * 0.014 * (1 + load), 0.08);
      S(N.drA.g, v * 0.012 * (1 + load), 0.08);
      for (const [o, k] of N.drO) S(o.frequency, (185 + 120 * load) * k, 0.07);
    },
    // a hurricane: the body of it, the note it finds in the eaves, and a whistle on top
    gale(s, g) {
      if (!A) return;
      const q = max0(g);
      S(N.gale.g, s * 0.5 + q * 0.55, 0.3);
      S(N.howl.g, s * s * (0.16 + 0.5 * q), 0.25);
      N.howl.b.frequency.setTargetAtTime(300 + 420 * q, t(), 0.35);
      S(N.whis.g, s * s * q * 0.16, 0.2);
      N.whis.b.frequency.setTargetAtTime(900 + 700 * q, t(), 0.5);
    },
    gong() {
      if (!A) return;
      for (const [f, v, d] of [
        [98, 0.2, 3.2],
        [147, 0.12, 2.6],
        [233, 0.07, 2.2],
        [311, 0.05, 1.8],
      ])
        tone(f, t(), d, v, 'sine', out, 0.01);
    },
    click() {
      if (A) tone(1900, t(), 0.03, 0.03, 'sine', out, 0.001);
    },
    // ringtones: which one, and 0 stop, 1 keep ringing, 2 play it once
    ring(i, on) {
      clearInterval(N.rg);
      if (!A || !on) return;
      const trill = (a, b, s, n, at) => Array.from({ length: n }, (_, k) => [k % 2 ? a : b, at + k * s]),
        [T, W, D, V] = [
          [
            [
              [64, 0],
              [67, 0.18],
              [69, 0.36],
              [72, 0.54],
              [69, 0.9],
              [67, 1.08],
              [64, 1.44],
            ],
            'triangle',
            0.3,
            0.11,
          ],
          [
            [
              [76, 0],
              [76, 0.11],
              [71, 0.3],
              [76, 0.7],
              [76, 0.81],
              [71, 1],
            ],
            'sine',
            0.12,
            0.12,
          ],
          [
            [
              [40, 0],
              [40, 0.2],
              [43, 0.4],
              [40, 0.6],
              [46, 0.8],
              [45, 1],
              [43, 1.2],
              [40, 1.4],
            ],
            'sawtooth',
            0.16,
            0.09,
          ],
          [
            [
              [84, 0],
              [84, 0.42],
              [84, 1.1],
              [84, 1.52],
            ],
            'sine',
            0.9,
            0.09,
          ],
          [
            [
              [72, 0],
              [76, 0.15],
              [79, 0.3],
              [84, 0.45],
              [79, 0.7],
              [84, 0.85],
            ],
            'square',
            0.12,
            0.04,
          ],
          [
            [
              [57, 0],
              [64, 0.5],
              [69, 1],
              [73, 1.5],
            ],
            'sine',
            1.3,
            0.1,
          ],
          [[...trill(81, 77, 0.055, 16, 0), ...trill(81, 77, 0.055, 16, 1.1)], 'square', 0.05, 0.05],
          [trill(103, 103, 0.045, 34, 0), 'sawtooth', 0.03, 0.02],
        ][i],
        go = () => {
          for (const [n, a] of T) tone(mtof(n), t() + a, D, V, W, out, 0.004);
        };
      go();
      if (on === 1) N.rg = setInterval(go, 2600);
    },
    // an aeroplane: a flat-four and its propeller, or two small turbines and the air
    plane(v, thr, sp, jet) {
      if (!A) return;
      if (!N.plO) {
        if (!v) return;
        N.pl = A.createGain();
        N.pl.gain.value = 0;
        N.plF = A.createBiquadFilter();
        N.plF.type = 'lowpass';
        N.plF.frequency.value = 700;
        N.plF.connect(N.pl).connect(BUS.cars);
        N.plO = [1, 2.01, 3.02, 0.5].map((k, i) => {
          const o = A.createOscillator(),
            g = A.createGain();
          o.type = 'sawtooth';
          g.gain.value = [0.5, 0.26, 0.14, 0.4][i];
          o.connect(g).connect(N.plF);
          o.start();
          return [o, k];
        });
        N.plW = loop(N.w, 900, 'bandpass', 0.5, 0, BUS.cars);
        N.plH = loop(N.w, 3200, 'bandpass', 5, 0, BUS.cars);
      }
      const r = jet ? 60 + thr * 50 : 62 + thr * 96;
      for (const [o, k] of N.plO) S(o.frequency, r * k, 0.12);
      S(N.plF.frequency, jet ? 260 : 420 + thr * 900, 0.15);
      S(N.pl.gain, v * (jet ? 0.05 + thr * 0.05 : 0.1 + thr * 0.13), 0.12);
      S(N.plW.g, v * Math.min(0.3, (sp / (jet ? 190 : 80)) ** 2 * 0.17 + (jet ? thr * 0.16 : 0)), 0.15);
      S(N.plH.g, v * (jet ? 0.02 + thr * 0.03 : 0), 0.15);
      if (N.plH.b) S(N.plH.b.frequency, 1500 + thr * 2600, 0.3);
    },
    // a copy of the sound for the video recorder
    tap() {
      if (!A) return null;
      if (!N.tap) out.connect((N.tap = A.createMediaStreamDestination()));
      return N.tap.stream.getAudioTracks()[0].clone();
    },
    shutter() {
      if (!A) return;
      hit(t(), 0.025, 0.2, 3200, 'bandpass', out, 1);
      hit(t() + 0.07, 0.03, 0.16, 2300, 'bandpass', out, 1);
    },
    scene(k, v) {
      if (!A) return;
      if (v > 0.01 && k) {
        if (sK !== k) {
          sK = k;
          sN = 0;
        }
      } else if (v <= 0.01) sK = null;
      S(N.scene.gain, v * 1.15, 0.3);
      S(N.sceneF.frequency, 700 + 7000 * v, 0.3);
    },
    start,
    get on() {
      return on && A;
    },
    muted: () => MU,
    mute(m) {
      MU = m;
      if (A) S(out.gain, m ? 0 : gainOf('all'), 0.05);
    },
    // earbuds: the radio on foot
    pocket(n) {
      buds = n;
    },
    onSong(f) {
      N.onSong = f;
    },
    // the music steps back while somebody talks over it
    dip(d) {
      if (!A) return;
      const g = N.duck.gain;
      g.cancelScheduledValues(t());
      g.setTargetAtTime(0.38, t(), 0.15);
      g.setTargetAtTime(1, t() + d, 0.5);
    },
    now: () => (inCar && st && RB?.song ? TITLES[RB.song] || '' : ''),
    pick(n) {
      st = n;
    },
    station(d) {
      st = (st + d + STATIONS.length) % STATIONS.length;
      if (A && inCar) hit(t(), 0.18, 0.06, 2200, 'bandpass', out);
      return st;
    },
    get st() {
      return st;
    },
    step(d = 1, sf = 1) {
      if (A)
        hit(
          t(),
          sf ? 0.05 : 0.09,
          0.05 * d,
          sf ? (sf === 2 ? 1150 : 900) + Math.random() * 500 : 420 + Math.random() * 260,
          'bandpass',
          BUS.city,
          sf ? 0.7 : 0.5,
        );
    },
    // the squirt gun: a hiss with the pump in it
    squirt(on, lv = 1) {
      if (!A) return;
      if (!sq) {
        if (!on) return;
        const n = A.sampleRate,
          b = A.createBuffer(1, n, n),
          a = b.getChannelData(0),
          src = A.createBufferSource(),
          f = A.createBiquadFilter(),
          h = A.createBiquadFilter();
        for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (0.75 + 0.25 * Math.sin((i / n) * 6.2832 * 9));
        src.buffer = b;
        src.loop = true;
        f.type = 'bandpass';
        f.Q.value = 0.8;
        h.type = 'highpass';
        h.frequency.value = 900;
        sq = { g: A.createGain(), f };
        sq.g.gain.value = 0;
        src.connect(f).connect(h).connect(sq.g).connect(out);
        src.start();
      }
      sq.g.gain.setTargetAtTime(on ? 0.17 : 0, t(), on ? 0.012 : 0.03);
      // the jar runs low and the note climbs, like filling a bottle
      sq.f.frequency.setTargetAtTime(2300 + (1 - lv) * 1900, t(), 0.05);
    },
    splat(d = 5) {
      if (!A) return;
      const v = 0.16 / (1 + d * 0.12);
      tone(520 + Math.random() * 260, t(), 0.07, v, 'sine', out, 0.002, 190);
    },
    pump() {
      if (!A) return;
      tone(240, t(), 0.05, 0.09, 'triangle', out, 0.002, 160);
      tone(330, t() + 0.11, 0.05, 0.1, 'triangle', out, 0.002, 210);
    },
    // for an iPhone, whose browser can't buzz: low enough to feel in the hand, high enough for its speaker to make
    hum(v, d) {
      if (!A) return;
      const at = t();
      tone(168, at, d + 0.05, v * 0.55, 'sine', out, 0.004, 128);
      tone(214, at, d * 0.7 + 0.03, v * 0.2, 'triangle', out, 0.004, 150);
    },
    // a thump, the panels folding, then whatever was hit: glass, bark or brick
    // wood giving way: a few sharp reports, then the groan of it coming over
    crack(k = 1, d = 0) {
      if (!A) return;
      const at = t(),
        g = Math.min(1, k) * Math.exp(-d / 70),
        O = BUS.cars;
      if (g < 0.02) return;
      for (let i = 0, q = at; i < 7; i++) {
        hit(q, 0.03 + Math.random() * 0.04, g * (0.5 + Math.random() * 0.6), 900 + Math.random() * 1900, 'bandpass', O);
        q += 0.02 + Math.random() ** 2 * 0.34;
      }
      tone(130, at + 0.15, 1.1, g * 0.22, 'sawtooth', O, 0.2, 62);
      hit(at + 0.5, 1.5, g * 0.35, 2600, 'highpass', O);
    },
    // a live wire on wet road
    zap(d = 0) {
      if (!A) return;
      const at = t(),
        g = Math.exp(-d / 45);
      if (g < 0.03) return;
      tone(120, at, 0.16, g * 0.5, 'square', BUS.cars, 0.002, 118);
      for (let i = 0; i < 5; i++) hit(at + Math.random() * 0.16, 0.02, g * 0.6, 4200, 'highpass', BUS.cars);
    },
    // tin and slate coming down somewhere
    clatter(d = 0) {
      if (!A) return;
      const at = t(),
        g = 0.5 * Math.exp(-d / 40);
      for (let i = 0; i < 6; i++)
        hit(at + 0.6 + Math.random() * 0.9, 0.05, g * Math.random(), 1500 + Math.random() * 2500, 'bandpass', BUS.cars);
    },
    crash(v, k = 'car') {
      if (!A) return;
      const at = t(),
        g = Math.min(1, v * 0.09),
        O = BUS.cars;
      hit(at, 0.3, g * 1.3, 520, 'lowpass', O);
      tone(82, at, 0.26, g * 1.1, 'sine', O, 0.002, 36);
      if (v > 1.8)
        for (let i = 0, n = Math.min(16, 3 + v * 1.4); i < n; i++) {
          const q = at + Math.random() ** 1.6 * (0.1 + v * 0.03);
          hit(
            q,
            0.03 + Math.random() * 0.09,
            g * (0.2 + Math.random() * 0.4),
            700 + Math.random() * 2600,
            'bandpass',
            O,
            3 + Math.random() * 5,
          );
        }
      if (k === 'car' && v > 3.4)
        for (let i = 0; i < 14; i++)
          tone(
            3200 + Math.random() * 4200,
            at + 0.05 + Math.random() * 0.55,
            0.05 + Math.random() * 0.12,
            0.022 * g,
            'sine',
            O,
            0.001,
          );
      if (k === 'tree' && v > 2)
        for (let i = 0; i < 5; i++)
          hit(at + i * 0.035 * Math.random() * 3, 0.05, g * 0.5, 950 + Math.random() * 900, 'bandpass', O, 7);
      if (k === 'tree') hit(at + 0.05, 1.1, g * 0.16, 4200, 'bandpass', BUS.nature, 0.6);
      if (k === 'wall') hit(at, 0.5, g * 0.6, 240, 'lowpass', O);
    },
    // one spoken syllable from a throat that is only two filters
    hey(f0 = 150, v = 0.3, pan = 0, up = 1) {
      if (!A) return;
      const at = t(),
        o = A.createOscillator(),
        g = A.createGain(),
        p = A.createStereoPanner();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0 * (up > 0 ? 0.92 : 1.2), at);
      o.frequency.linearRampToValueAtTime(f0 * (up > 0 ? 1.32 : 1.05), at + 0.09);
      o.frequency.linearRampToValueAtTime(f0 * 0.86, at + 0.34);
      p.pan.value = Math.max(-1, Math.min(1, pan));
      for (const [a, b, q, w] of [
        [480, 620, 7, 1],
        [1750, 1120, 9, 0.5],
        [2600, 2500, 9, 0.18],
      ]) {
        const F = A.createBiquadFilter(),
          e = A.createGain();
        F.type = 'bandpass';
        F.Q.value = q;
        F.frequency.setValueAtTime(a, at);
        F.frequency.linearRampToValueAtTime(b, at + 0.2);
        e.gain.value = w;
        o.connect(F).connect(e).connect(g);
      }
      env(g.gain, at, 0.03, 0.34, v * 1.8);
      g.connect(p).connect(BUS.city);
      o.start(at);
      o.stop(at + 0.45);
    },
    // music makes room while the GPS talks
    duck(s) {
      if (!A) return;
      const g = N.duck.gain;
      g.cancelScheduledValues(t());
      g.setTargetAtTime(0.4, t(), 0.06);
      g.setTargetAtTime(1, t() + s, 0.35);
    },
    // steady sounds that have a place: a mower, a sprinkler, a grill
    place(k, v, pan = 0) {
      if (!A) return;
      const L = (N.pl = N.pl || {});
      if (!L[k]) {
        if (v < 0.004) return;
        const p = A.createStereoPanner();
        p.connect(BUS.city);
        if (k === 'mower' || k === 'blower') {
          const o = A.createOscillator(),
            o2 = A.createOscillator(),
            F = A.createBiquadFilter(),
            g = A.createGain();
          o.type = 'sawtooth';
          o2.type = 'square';
          o.frequency.value = k === 'mower' ? 88 : 172;
          o2.frequency.value = k === 'mower' ? 44.5 : 173.4;
          F.type = 'lowpass';
          F.frequency.value = k === 'mower' ? 900 : 1500;
          g.gain.value = 0;
          o.connect(F);
          o2.connect(F);
          F.connect(g).connect(p);
          o.start();
          o2.start();
          const n = loop(N.w, k === 'mower' ? 700 : 1900, 'bandpass', 0.5, 0, p);
          L[k] = {
            p: p.pan,
            s: [
              [g.gain, 0.16],
              [n.g, k === 'mower' ? 0.1 : 0.22],
            ],
          };
        } else {
          const n = loop(N.w, k === 'grill' ? 5200 : 3300, 'bandpass', k === 'grill' ? 0.5 : 0.9, 0, p);
          L[k] = { p: p.pan, s: [[n.g, 0.16]] };
        }
      }
      for (const [g, m] of L[k].s) S(g, v * m, 0.15);
      S(L[k].p, Math.max(-1, Math.min(1, pan)), 0.1);
    },
    bark(v = 0.3, pan = 0) {
      if (!A) return;
      const p = A.createStereoPanner(),
        n = 1 + ((Math.random() * 3) | 0);
      p.pan.value = Math.max(-1, Math.min(1, pan));
      p.connect(BUS.city);
      for (let i = 0; i < n; i++) {
        const q = t() + i * (0.24 + Math.random() * 0.12);
        tone(430, q, 0.1, v * 0.5, 'sawtooth', p, 0.008, 210);
        hit(q, 0.09, v * 0.6, 900, 'bandpass', p, 2);
      }
    },
    // the port railroad and the ships, a long way off
    far(k, v = 1) {
      if (!A) return;
      const F = A.createBiquadFilter(),
        g = A.createGain();
      F.type = 'lowpass';
      F.frequency.value = k === 'train' ? 900 : 260;
      F.connect(g).connect(BUS.city);
      g.gain.value = 0.05 * v;
      const L =
        k === 'train'
          ? [
              [0, 1.9],
              [2.5, 1.9],
              [5, 0.5],
              [6, 2.6],
            ]
          : [[0, 4.4]];
      for (const [d, l] of L)
        for (const f of k === 'train' ? [311, 370, 415, 494, 622] : [98, 123.5, 147])
          tone(f, t() + d, l, 0.3, 'sawtooth', F, 0.18);
    },
    mixer(k, v) {
      LEVEL[k] = v;
      try {
        localStorage.setItem('mixer-3', JSON.stringify(LEVEL));
      } catch {}
      if (!A) return;
      if (k === 'all') S(out.gain, MU ? 0 : gainOf('all'), 0.03);
      else if (BUS[k]) S(BUS[k].gain, gainOf(k), 0.03);
    },
    buses: () => ({ A, out, ...BUS }),
    horn(v = 1, f = 1) {
      if (!A) return;
      for (const q of [370, 466]) tone(q * f, t(), 0.42, 0.16 * v, 'sawtooth', BUS.cars, 0.015);
    },
    door() {
      if (!A) return;
      hit(t(), 0.08, 0.6, 260, 'lowpass', BUS.cars);
      hit(t() + 0.06, 0.03, 0.2, 1600, 'bandpass', BUS.cars);
    },
    bell(n, v) {
      if (!A || v < 0.01) return;
      for (let i = 0; i < n; i++)
        for (const [k, a, d] of [
          [0.5, 0.5, 5],
          [1, 0.6, 4],
          [1.19, 0.35, 2.6],
          [1.5, 0.22, 2],
          [2, 0.3, 1.7],
          [2.74, 0.12, 1],
          [3.6, 0.07, 0.7],
        ])
          tone(196 * k, t() + i * 2.1, d, a * 0.13 * v, 'sine', BUS.city, 0.004);
    },
    thunder(v) {
      if (!A) return;
      const at = t() + (1 - v) * 3;
      const s = A.createBufferSource(),
        b = A.createBiquadFilter(),
        g = A.createGain();
      s.buffer = N.br;
      b.type = 'lowpass';
      b.frequency.setValueAtTime(600, at);
      b.frequency.exponentialRampToValueAtTime(70, at + 3.4);
      env(g.gain, at, 0.05, 3.8, 0.9 * v);
      s.connect(b).connect(g).connect(BUS.city);
      s.start(at, Math.random());
      s.stop(at + 4.2);
    },
    tick(dt, q) {
      if (!A || A.state !== 'running') return;
      inCar = q.car || q.title || buds ? 1 : 0;
      ttl = !!q.title;
      S(N.radio.gain, inCar && st ? (q.title ? 1.1 : q.car ? 1.25 : 0.75) : 0, q.title ? 0.5 : 0.08);
      music();
      street();
      const day = 1 - q.night,
        warm = (q.month > 3 && q.month < 11 ? 1 : 0.15) * (q.hall ? 0 : 1),
        dry = 1 - q.rain;
      S(N.cicOut.gain, (day * 0.01 + q.dusk * 0.02) * warm * dry * (q.car ? 0.25 : 1) * q.green, 0.6);
      S(N.rain.g, q.rain * (q.hall ? 0.018 : 0.13), 0.5);
      S(N.leaf.g, 0.004 + q.wind * 0.01, 0.5);
      S(N.hum.g, 0.06, 0.5);
      if (!q.car && !q.hall && dry > 0.5) {
        if (day > 0.3 && (birdT -= dt) < 0) {
          birdT = 0.5 + Math.random() * 3.2;
          const f = 2200 + Math.random() * 2400,
            n = 1 + ((Math.random() * 5) | 0),
            v = 0.02 * (0.3 + Math.random());
          for (let i = 0; i < n; i++)
            tone(
              f * (1 + Math.random() * 0.15),
              t() + i * 0.12,
              0.07,
              v,
              'sine',
              BUS.nature,
              0.012,
              f * (0.75 + Math.random() * 0.6),
            );
        }
        if (q.night > 0.5 && (crT -= dt) < 0) {
          crT = 0.45 + Math.random() * 0.5;
          const f = 4300 + Math.random() * 300;
          for (let i = 0; i < 3; i++) tone(f, t() + i * 0.055, 0.03, 0.012 * warm, 'sine', BUS.nature, 0.006);
        }
      }
      // other people's cars
      N.tv.forEach((n, i) => {
        const o = q.near?.[i];
        if (!o) {
          S(n.g, 0, 0.12);
          return;
        }
        const k = Math.max(0, 1 - o.d / 52) ** 2 / (1 + o.d * 0.05),
          dop = 1 - o.vr / 340;
        S(n.g, k * (0.15 + Math.min(0.45, o.v * 0.036)) * (q.car ? 0.55 : 1) * (q.hall ? 0 : 1), 0.08);
        S(n.o.frequency, (42 + (o.v % 9) * 6.5 + o.big * -10) * dop, 0.09);
        S(n.o2.frequency, (21.2 + (o.v % 9) * 3.2 + o.big * -5) * dop, 0.09);
        S(n.w, Math.min(1.3, o.v * 0.09), 0.1);
        S(n.wf, (420 + o.v * 34) * dop, 0.1);
        S(n.p, o.pan, 0.08);
      });
      // the sound of people talking, more of it the more there are
      if (q.crowd > 0.4 && !q.car && (wlT -= dt) < 0) {
        wlT = 0.05 + (Math.random() * 0.5) / Math.min(6, q.crowd);
        this.hey(
          88 + Math.random() * 140,
          Math.min(0.13, 0.03 + q.crowd * 0.011) * (0.4 + Math.random()),
          Math.random() * 1.6 - 0.8,
          Math.random() - 0.4,
        );
      }
      if ((faT -= dt) < 0) {
        faT = 70 + Math.random() * 150;
        this.far(Math.random() < 0.6 ? 'train' : 'ship', q.car ? 0.4 : 1);
      }
      const E = q.car;
      if (E) {
        const v = Math.abs(E.f || 0),
          g = v < 8 ? 0 : v < 15 ? 1 : v < 24 ? 2 : 3,
          r = [v / 8, 0.45 + (v - 8) / 14, 0.45 + (v - 15) / 18, 0.45 + (v - 24) / 30][g],
          rpm = 32 + 98 * (E.rpm ?? r);
        for (const [o, k] of N.o) S(o.frequency, rpm * k * (E.type === 'pickup' ? 0.82 : 1), 0.06);
        S(N.eng.gain, 0.13 + 0.2 * Math.min(1, Math.abs(E.gas || 0) + 0.12), 0.07);
        S(N.engF.frequency, 330 + 1700 * (E.rpm ?? r) * (0.35 + 0.65 * Math.abs(E.gas || 0)), 0.07);
        S(N.roll.g, Math.min(0.75, v * (0.021 + (q.soft ? 0.014 : 0) + (q.brick ? 0.012 : 0))), 0.1);
        S(N.roll.b.frequency, q.brick ? 250 + v * 16 : q.soft ? 620 : 420, 0.12);
        S(N.wind.g, Math.min(0.16, v * v * 0.0002), 0.2);
        sqP += ((q.slip || 0) - sqP) * Math.min(1, dt * 9);
        S(N.sq.g, sqP * 0.75, 0.04);
        S(N.sq2.g, sqP * 0.55, 0.04);
        S(N.sq.b.frequency, 1050 + sqP * 300, 0.05);
      } else {
        S(N.eng.gain, 0, 0.1);
        S(N.roll.g, 0, 0.1);
        S(N.sq.g, 0, 0.05);
        S(N.sq2.g, 0, 0.05);
        S(N.wind.g, q.speed > 4 ? 0.01 : 0, 0.3);
      }
    },
  };
}

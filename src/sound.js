// Every sound is made here: insects, engine, tyres, bells, rain and three small radio stations.
export const STATIONS = ['Radio off', 'Live Oak 94', 'Low Tide 88.1', 'The Porch 101'];
let MU = false;
export function sound() {
  let A = null,
    out,
    on = false,
    N = {},
    st = 1,
    inCar = 0,
    next = 0,
    step = 0,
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
    const c = A.createDynamicsCompressor();
    out = A.createGain();
    out.gain.value = 0.8;
    out.connect(c).connect(A.destination);
    N.w = noiseBuf(2);
    N.br = noiseBuf(4, true);
    N.hum = loop(N.br, 260, 'lowpass', 0.3, 0.05);
    N.leaf = loop(N.w, 2600, 'bandpass', 0.4, 0.004);
    N.rain = loop(N.w, 1500, 'highpass', 0.3);
    N.wind = loop(N.w, 700, 'bandpass', 0.5);
    N.sq = loop(N.w, 1250, 'bandpass', 9);
    N.sq2 = loop(N.w, 1720, 'bandpass', 14);
    N.roll = loop(N.br, 420, 'lowpass', 0.4);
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
    N.cic.s.connect(N.cic.b).connect(pg).connect(N.cicOut).connect(out);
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
    sh.connect(N.engF).connect(N.eng).connect(out);
    N.scene = A.createGain();
    N.scene.gain.value = 0;
    N.sceneF = A.createBiquadFilter();
    N.sceneF.type = 'lowpass';
    N.sceneF.frequency.value = 6000;
    N.scene.connect(N.sceneF).connect(out);
    N.radio = A.createGain();
    N.radio.gain.value = 0;
    N.radio.connect(out);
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
  function music() {
    const R = N.radio,
      r = st;
    if (!r || !inCar) {
      next = 0;
      return;
    }
    if (!next) {
      next = t() + 0.06;
      step = 0;
    }
    while (next < t() + 0.22) {
      const s16 = step % 16,
        bar = Math.floor(step / 16),
        at = next;
      let d16;
      if (r === 1) {
        d16 = 60 / 104 / 4;
        const pr = [
            [45, [0, 3, 7, 10]],
            [41, [0, 4, 7, 11]],
            [48, [0, 4, 7, 11]],
            [43, [0, 4, 7, 9]],
          ][bar % 4],
          [b, c] = pr,
          full = bar % 16 > 3;
        if (s16 === 0) for (const n of c) pad(mtof(b + 12 + n), at, d16 * 15.5, 0.02, R);
        if (full) {
          if (s16 % 4 === 0) kick(at, 0.5, R);
          if (s16 % 8 === 4) snare(at, 0.17, R);
          hat(at, s16 % 4 === 2 ? 0.07 : 0.028, R, s16 % 4 === 2 ? 0.09 : 0.03);
        }
        const bs = [0, 0, 12, 0, 0, 7, 12, 0, 0, 0, 12, 10, 0, 7, 12, 3][s16];
        if (s16 !== 1 && s16 !== 8) {
          const o = A.createOscillator(),
            F = A.createBiquadFilter(),
            g = A.createGain();
          o.type = 'sawtooth';
          o.frequency.value = mtof(b - 12 + (bs === 3 ? c[1] : bs));
          F.type = 'lowpass';
          F.Q.value = 6;
          F.frequency.setValueAtTime(900, at);
          F.frequency.exponentialRampToValueAtTime(140, at + 0.16);
          env(g.gain, at, 0.004, 0.17, 0.2);
          o.connect(F).connect(g).connect(R);
          o.start(at);
          o.stop(at + 0.3);
        }
        if (bar % 8 > 1 && (s16 % 4 === 2 || s16 % 8 === 0) && mel((step % 64) + (bar >> 3) * 100, [0, 1, 1]) === 1)
          tone(mtof(69 + mel((step % 32) + 5, [0, 3, 5, 7, 10, 12, 15])), at, 0.3, 0.035, 'square', N.send, 0.004);
      } else if (r === 2) {
        d16 = (60 / 78 / 4) * (step % 2 ? 0.82 : 1.18);
        const [b, c] = [
          [50, [3, 7, 10, 14]],
          [43, [4, 10, 14, 16]],
          [48, [4, 7, 11, 14]],
          [45, [4, 10, 13, 19]],
        ][bar % 4];
        if (s16 === 0 || s16 === 6 || s16 === 11) c.forEach((n, i) => ep(mtof(b + n), at + i * 0.012, s16 ? 0.7 : 1.6, 0.045, R));
        if ([0, 6, 10].includes(s16)) tone(mtof(b - 12 + (s16 === 10 ? 7 : 0)), at, 0.42, 0.26, 'triangle', R, 0.01);
        if (s16 === 0 || s16 === 7 || s16 === 10) kick(at, 0.3, R);
        if (s16 % 8 === 4) {
          hit(at, 0.05, 0.14, 1100, 'bandpass', R, 3);
          hit(at, 0.1, 0.05, 3000, 'highpass', R);
        }
        if (s16 % 2 === 0) hat(at, 0.02 + 0.02 * (s16 % 4 === 2), R);
        if (bar % 4 > 1 && s16 % 2 === 0 && mel(step % 128, [0, 0, 1]) === 1)
          ep(mtof(74 + mel((step % 64) + 9, [0, 3, 5, 7, 10, 12])), at, 0.8, 0.05, R);
        if (Math.random() < 0.12) hit(at + Math.random() * 0.1, 0.004, 0.03, 3000, 'highpass', R);
      } else {
        d16 = (60 / 92 / 4) * (step % 4 < 2 ? 1.12 : 0.88);
        const g = [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7][bar % 12],
          b = 40 + g;
        if (s16 % 4 === 0) pluck(mtof(b + (s16 % 8 ? 7 : 0)), at, 0.3, R, 1100, 0.9);
        if (s16 % 4 === 3) pluck(mtof(b + (s16 % 8 === 7 ? 12 : 10)), at, 0.13, R, 1500, 0.6);
        if (s16 === 8 || s16 === 2) [12, 16, 19, 22].forEach((n, i) => pluck(mtof(b + n), at + i * 0.014, 0.1, R, 2200, 1.1));
        if (bar % 2 && s16 % 2 === 0 && mel((step % 192) + 3, [0, 1, 1]) === 1)
          pluck(mtof(64 + mel((step % 96) + 1, [0, 3, 5, 6, 7, 10, 12])), at, 0.22, R, 3200, 1.2);
        if (s16 % 8 === 4) hit(at, 0.07, 0.11, 420, 'lowpass', R);
        if (s16 % 4 === 0) hit(at, 0.025, 0.025, 5000, 'highpass', R);
      }
      next += d16;
      step++;
    }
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
    if (!sK || !R) {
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
      if (A) S(out.gain, v ? 0.22 : 0.8, 0.12);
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
      S(N.scene.gain, v * 0.8, 0.3);
      S(N.sceneF.frequency, 700 + 7000 * v, 0.3);
    },
    start,
    get on() {
      return on && A;
    },
    muted: () => MU,
    mute(m) {
      MU = m;
      if (A) S(out.gain, m ? 0 : 0.8, 0.05);
    },
    station(d) {
      st = (st + d + STATIONS.length) % STATIONS.length;
      next = 0;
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
          0.035 * d,
          sf ? (sf === 2 ? 1150 : 900) + Math.random() * 500 : 420 + Math.random() * 260,
          'bandpass',
          out,
          sf ? 0.7 : 0.5,
        );
    },
    crash(v) {
      if (!A) return;
      hit(t(), 0.28, Math.min(0.7, v * 0.06), 700, 'lowpass', out);
      tone(90, t(), 0.2, Math.min(0.6, v * 0.05), 'sine', out, 0.002, 40);
      if (v > 5) hit(t() + 0.02, 0.4, 0.12, 3600, 'bandpass', out, 2);
    },
    horn(v = 1, f = 1) {
      if (!A) return;
      for (const q of [370, 466]) tone(q * f, t(), 0.42, 0.09 * v, 'sawtooth', out, 0.015);
    },
    door() {
      if (!A) return;
      hit(t(), 0.07, 0.3, 260, 'lowpass', out);
      hit(t() + 0.06, 0.03, 0.1, 1600, 'bandpass', out);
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
          tone(196 * k, t() + i * 2.1, d, a * 0.13 * v, 'sine', out, 0.004);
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
      s.connect(b).connect(g).connect(out);
      s.start(at, Math.random());
      s.stop(at + 4.2);
    },
    tick(dt, q) {
      if (!A || A.state !== 'running') return;
      inCar = q.car ? 1 : 0;
      S(N.radio.gain, q.car && st ? 0.62 : 0, 0.08);
      music();
      street();
      const day = 1 - q.night,
        warm = q.month > 3 && q.month < 11 ? 1 : 0.15,
        dry = 1 - q.rain;
      S(N.cicOut.gain, (day * 0.0035 + q.dusk * 0.007) * warm * dry * (q.car ? 0.35 : 1) * q.green, 0.6);
      S(N.rain.g, q.rain * 0.13, 0.5);
      S(N.leaf.g, 0.004 + q.wind * 0.01, 0.5);
      S(N.hum.g, 0.06, 0.5);
      if (!q.car && dry > 0.5) {
        if (day > 0.3 && (birdT -= dt) < 0) {
          birdT = 0.5 + Math.random() * 3.2;
          const f = 2200 + Math.random() * 2400,
            n = 1 + ((Math.random() * 5) | 0),
            v = 0.012 * (0.3 + Math.random());
          for (let i = 0; i < n; i++)
            tone(f * (1 + Math.random() * 0.15), t() + i * 0.12, 0.07, v, 'sine', out, 0.012, f * (0.75 + Math.random() * 0.6));
        }
        if (q.night > 0.5 && (crT -= dt) < 0) {
          crT = 0.45 + Math.random() * 0.5;
          const f = 4300 + Math.random() * 300;
          for (let i = 0; i < 3; i++) tone(f, t() + i * 0.055, 0.03, 0.011 * warm, 'sine', out, 0.006);
        }
      }
      const E = q.car;
      if (E) {
        const v = Math.abs(E.f || 0),
          g = v < 8 ? 0 : v < 15 ? 1 : v < 24 ? 2 : 3,
          r = [v / 8, 0.45 + (v - 8) / 14, 0.45 + (v - 15) / 18, 0.45 + (v - 24) / 30][g],
          rpm = 32 + 98 * (E.rpm ?? r);
        for (const [o, k] of N.o) S(o.frequency, rpm * k * (E.type === 'pickup' ? 0.82 : 1), 0.06);
        S(N.eng.gain, 0.05 + 0.085 * Math.min(1, Math.abs(E.gas || 0) + 0.15), 0.07);
        S(N.engF.frequency, 260 + 1000 * (E.rpm ?? r) * (0.35 + 0.65 * Math.abs(E.gas || 0)), 0.07);
        S(N.roll.g, Math.min(0.42, v * (0.011 + (q.soft ? 0.014 : 0) + (q.brick ? 0.012 : 0))), 0.1);
        S(N.roll.b.frequency, q.brick ? 250 + v * 16 : q.soft ? 620 : 420, 0.12);
        S(N.wind.g, Math.min(0.1, v * v * 0.00012), 0.2);
        sqP += ((q.slip || 0) - sqP) * Math.min(1, dt * 9);
        S(N.sq.g, sqP * 0.5, 0.04);
        S(N.sq2.g, sqP * 0.38, 0.04);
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

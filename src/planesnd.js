// The sound of flying. The light plane is a recording of a real 172's engine at 2,400 rpm and at idle, slowed and sped up
// with the crankshaft; the jet is four recordings balanced by how fast its fans turn.
const { min, max, abs } = Math,
  cl = (x, a, b) => min(b, max(a, x));
export async function planeSound(A, out) {
  const r = await fetch('planes/snd.bin'),
    b = await r.arrayBuffer(),
    n = new DataView(b).getUint32(4, true),
    H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))),
    B = {},
    L = {};
  await Promise.all(
    Object.entries(H).map(
      ([k, [o, l]]) =>
        new Promise((ok) =>
          A.decodeAudioData(
            b.slice(8 + n + o, 8 + n + o + l),
            (x) => ((B[k] = x), ok()),
            () => ok(),
          ),
        ),
    ),
  );
  const bus = A.createGain(),
    lp = A.createBiquadFilter(),
    low = A.createBiquadFilter();
  // from the seat, the cabin takes the edge off everything outside it
  lp.type = 'lowpass';
  lp.frequency.value = 18000;
  low.type = 'lowshelf';
  low.frequency.value = 170;
  low.gain.value = 0;
  bus.gain.value = 0;
  bus.connect(lp).connect(low).connect(out);
  const seat = A.createGain();
  seat.gain.value = 1;
  seat.connect(out);
  const S = (p, v, t = 0.08) => p.setTargetAtTime(v, A.currentTime, t);
  const loop = (k, to = bus) => {
    if (L[k] || !B[k]) return L[k];
    const s = A.createBufferSource(),
      g = A.createGain();
    s.buffer = B[k];
    s.loop = true;
    // the loop sits inside a longer copy, so a decoder's silence at either end never gets in
    s.loopStart = 0.12;
    s.loopEnd = 0.12 + H[k][2];
    g.gain.value = 0;
    s.connect(g).connect(to);
    s.start(0, 0.12 + Math.random() * H[k][2] * 0.9);
    return (L[k] = { s, g: g.gain, r: s.playbackRate });
  };
  const set = (k, v, r, to, t) => {
    const l = L[k] || (v > 0.002 ? loop(k, to) : null);
    if (!l) return;
    S(l.g, v, t);
    if (r) S(l.r, cl(r, 0.05, 4), 0.05);
  };
  const once = (k, v = 1, r = 1, to = bus) => {
    if (!B[k]) return;
    const s = A.createBufferSource(),
      g = A.createGain();
    s.buffer = B[k];
    s.playbackRate.value = r;
    g.gain.value = v;
    s.connect(g).connect(to);
    s.start();
  };
  return {
    once: (k, v, r) => once(k, v, r, /stall|flap|gear/.test(k) ? seat : bus),
    off() {
      S(bus.gain, 0, 0.2);
      for (const k in L) S(L[k].g, 0, 0.1);
    },
    step(o) {
      const { jet, rpm, n1, thr, V, inn, g, gnd, stall, dop, run, flap, rain, buff } = o;
      S(bus.gain, 1);
      S(lp.frequency, inn ? (jet ? 1500 : 2600) : 17000, 0.12);
      S(low.gain, inn ? 5 : 0, 0.12);
      const k = inn ? 0.85 : 1;
      if (!jet) {
        const x = rpm / 2400,
          hi = cl((rpm - 900) / 700, 0, 1),
          on = cl((rpm - 120) / 350, 0, 1);
        set('eng', on * (0.22 + 0.78 * hi) * hi * (0.42 + 0.55 * thr) * k, x * dop);
        set('idle', on * (1 - hi) * 0.62 * k, (rpm / 740) * dop);
      } else {
        const e = cl((n1 - 0.3) / 0.7, 0, 1);
        set('whine', run * (0.12 + 0.2 * (1 - e) + 0.1 * e) * (inn ? 0.45 : 1), (0.62 + 0.95 * n1) * dop);
        set('fan', run * (0.03 + 0.13 * e * e) * (inn ? 0.25 : 1), (0.5 + 0.72 * n1) * dop);
        set('core', run * (0.12 + 0.5 * e) * k, (0.7 + 0.45 * n1) * dop);
        set('blast', run * e ** 1.6 * (inn ? 0.3 : 0.85), (0.72 + 0.4 * n1) * dop);
      }
      // air over the skin grows with the square of the speed
      const q = cl(V / (jet ? 175 : 78), 0, 1.5);
      set('wind', q * q * (inn ? 0.55 : 0.3) + buff * 0.35, 0.7 + 0.5 * q, inn ? seat : bus);
      set('roll', gnd ? cl(V / 34, 0, 1) * (inn ? 0.5 : 0.4) : 0, 0.55 + cl(V / 40, 0, 1) * 0.7);
      set('stall', stall ? (inn ? 0.42 : 0.1) : 0, 1, seat, 0.02);
      set('flap', flap ? (inn ? 0.4 : 0.05) : 0, 1, seat);
    },
  };
}

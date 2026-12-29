// The radio. Nine stations and the mall's own music, all written for this game and played live by the little band below.
// The styles are Georgia's: Augusta funk and Macon soul, Savannah jazz, twelve-string blues and Macon guitar jams, Port City
// hip-hop, church, the coast's ring shout, Athens jangle, Savannah sludge, and the cumbia on the Southside.
export const STATIONS = [
  'Radio off',
  'Red Clay 94, soul and funk',
  'Low Tide 88.1, Savannah jazz',
  'The Porch 101, Georgia blues',
  'Port City 96.9, hip-hop and R&B',
  'Amen Corner 1340, gospel',
  'Praise House 90.3, Geechee coast',
  'Starland 106, college rock',
  'Swamp 107, Savannah sludge',
  'La Norwood 1520, cumbia',
  'Night Heron 92.7, late synth',
  'Pine Straw 104.5, country',
];
// each station's colour, on the phone and across the top of the screen
export const HUES = [
  '#d6b9cf',
  '#ff7a55',
  '#6fc3dc',
  '#a5dcd6',
  '#ffc640',
  '#c9a2f2',
  '#8fcb86',
  '#ff7fb8',
  '#a7b85a',
  '#ff9f4a',
  '#9a9cff',
  '#e8bb62',
];
const { floor, round, max, min, abs, sin, PI } = Math;
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 },
  QL = {
    '': [0, 4, 7],
    m: [0, 3, 7],
    5: [0, 7, 12],
    6: [0, 4, 7, 9],
    m6: [0, 3, 7, 9],
    7: [0, 4, 7, 10],
    maj7: [0, 4, 7, 11],
    m7: [0, 3, 7, 10],
    9: [0, 4, 10, 14],
    maj9: [0, 4, 11, 14],
    m9: [0, 3, 10, 14],
    13: [0, 4, 10, 21],
    '7#9': [0, 4, 10, 15],
    '7b9': [0, 4, 10, 13],
    dim: [0, 3, 6, 9],
    m7b5: [0, 3, 6, 10],
    sus: [0, 5, 7],
    add9: [0, 4, 7, 14],
  },
  MAJ = [0, 2, 4, 5, 7, 9, 11],
  MIN = [0, 2, 3, 5, 7, 8, 10],
  DOR = [0, 2, 3, 5, 7, 9, 10],
  MIX = [0, 2, 4, 5, 7, 9, 10],
  PMI = [0, 3, 5, 7, 10],
  PMA = [0, 2, 4, 7, 9],
  BLU = [0, 3, 5, 6, 7, 10],
  HAR = [0, 2, 3, 5, 7, 8, 11];
const chord = (s) => {
    const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(s),
      a = (x) => (x === '#' ? 1 : x === 'b' ? -1 : 0),
      r = (PC[m[1]] + a(m[2]) + 12) % 12;
    return { r, q: QL[m[3]], b: m[4] ? (PC[m[4]] + a(m[5]) + 12) % 12 : r };
  },
  chart = (s) => s.split(' ').map((b) => b.split(',').map(chord)),
  // step.degree.length for each note, bars split by |
  tune = (s, key, sc) =>
    s.split('|').map((b) => {
      const o = {};
      for (const k of b.trim().split(/\s+/)) {
        if (!k) continue;
        const [a, d, l] = k.split('.').map(Number);
        o[a] = [key + sc[((d % sc.length) + sc.length) % sc.length] + 12 * floor(d / sc.length), l];
      }
      return o;
    }),
  near = (pc, c) => pc + 12 * round((c - pc) / 12),
  voice = (c, at) => c.q.map((i) => near((c.r + i) % 12, at)).sort((a, b) => a - b),
  has = (s, ...a) => a.includes(s);

// ---------------------------------------------------------------- the songs: form is a string of sections, each as long as its chart
const SONGS = {
  redclay: {
    bpm: 108,
    sw: 0.08,
    g: 1,
    ch: { a: 'D9 D9 D9 D9', b: 'G9 G9 D9 A7#9', c: 'Bm7 E9 Bm7 E9' },
    form: 'iaabbaacbbaao',
    t: {
      h: tune('0.0.1 3.1.1 6.2.2||0.2.1 2.3.1 3.4.1 6.2.2 10.1.1|12.4.1 14.5.2', 74, PMI),
      s: tune('0.4.3 4.3.2 6.2.2 8.3.6|2.2.2 4.1.2 6.0.6|0.4.3 4.5.2 6.4.2 8.3.3 12.2.2|0.1.2 3.0.8', 69, PMI),
    },
    play(x) {
      const { s, k, c, sec, n, d } = x,
        b = near(c.r, 38);
      if (sec !== 'i' || n > 1) {
        if (has(s, 0, 2, 10, 13)) k.kick(0.55);
        if (has(s, 4, 12)) k.snare(0.42);
        if (has(s, 7, 9, 15)) k.snare(0.07);
        k.hat(s % 4 === 2 ? 0.12 : 0.06);
        if (s === 14 && n % 2) k.ohat(0.1);
      }
      const l = { 0: 0, 3: 0, 5: 10, 6: 12, 8: -2, 10: 0, 11: 3, 13: 4, 15: 5 }[s];
      if (l !== undefined && !(sec === 'c' && s % 2)) k.bass(b + l, d * (s ? 1.1 : 1.8), s ? 0.34 : 0.46);
      // chicken scratch
      if (!has(s, 0, 8)) {
        const on = has(s, 2, 3, 7, 10, 15);
        for (const m of voice(c, 69).slice(1)) k.gtr(m, on ? 0.11 : 0.05, on ? 0.1 : 0.035, 5200, 0.35);
      }
      if (sec === 'c') {
        if (s === 0) for (const m of voice(c, 60)) k.organ(m, d * 15, 0.05);
      } else x.hits('h', (m, len) => [0, -4, -7].forEach((o, i) => k.brass(m + o, d * len, 0.07 - i * 0.012, (i - 1) * 0.5)));
      if (has(sec, 'b', 'c')) x.hits('s', (m, len) => k.sax(m, d * len, 0.13));
    },
  },
  macon: {
    bpm: 62,
    st: 12,
    g: 1,
    ch: { a: 'G G7 C C#dim', b: 'G/D E7 A7 D7', c: 'C G A7 D7' },
    form: 'iababcabo',
    t: {
      h: tune('0.4.5 6.5.2 8.4.4|0.6.5 6.5.6|0.4.3 3.2.3 6.0.6|0.1.4 4.2.2 6.3.5', 67, MAJ),
      v: tune('0.4.3 3.3.1 4.4.1 5.6.6|2.4.2 4.2.2 6.1.5|0.2.3 3.4.3 6.5.2 8.4.4|0.3.3 3.2.1 4.1.1 6.0.6', 62, MAJ),
    },
    play(x) {
      const { s, k, c, sec, n, d, last } = x,
        b = near(c.b, 36);
      if (has(s, 0, 7)) k.kick(0.45);
      if (s === 6) k.snare(0.36);
      if (s % 2 === 0) k.hat(0.055);
      if (last && s > 8) k.tom(48 - (s - 8) * 2, 0.24);
      if (s === 0) k.bass(b, d * 5, 0.42);
      if (has(s, 5, 6)) k.bass(b + (s === 5 ? 7 : 12), d * (s === 5 ? 1 : 3), 0.3);
      if (s === 10) k.bass(near(x.next.b, 36) - 1, d * 2, 0.3);
      if (s % 2 === 0) for (const m of voice(c, 60)) k.piano(m, d * 1.8, s % 6 ? 0.07 : 0.11);
      const a = voice(c, 67);
      k.gtr(a[[0, 1, 2, 1, 2, 1][s % 6] % a.length], 0.09, 1, 2600);
      if (s === 0) for (const m of a) k.organ(m, d * 11.6, 0.035);
      if (has(sec, 'b', 'c'))
        x.hits('h', (m, len) => [0, -5, -9].forEach((o, i) => k.brass(m + o, d * len, 0.06, (i - 1) * 0.5)));
      if (sec === 'a') x.hits('v', (m, len) => k.slide(m, d * len, 0.24));
    },
  },
  bop: {
    bpm: 176,
    st: 8,
    sw: 0.3,
    g: 1.05,
    ch: {
      a: 'Cm7 Cm7 Fm7 Bb7 Ebmaj7 Dm7b5,G7b9 Cm7 Dm7b5,G7b9',
      b: 'Fm7 Bb7 Ebmaj7 C7b9 Fm7 D7 Dm7b5 G7b9',
      s: 'Cm7 Cm7 Fm7 Bb7 Ebmaj7 Dm7b5,G7b9 Cm7 Dm7b5,G7b9',
      t: 'Fm7 Bb7 Ebmaj7 C7b9 Fm7 D7 Dm7b5 G7b9',
    },
    form: 'aabassaasstsaabao',
    t: {
      a: tune(
        '0.4.1 1.5.1 2.4.1 3.2.2 7.0.2|2.1.1 3.2.4|0.5.1 1.6.1 2.7.1 3.5.2 7.3.2|2.4.1 3.3.4|0.6.2 3.4.2 6.2.2|0.3.1 1.2.1 2.1.1 3.-1.2 6.1.1|0.0.3 5.4.1 6.2.2|',
        72,
        HAR,
      ),
      b: tune('0.3.6|0.5.3 3.4.1 5.3.3|0.4.6|1.7.1 3.6.1 5.4.3|0.7.4 5.5.2|0.6.4 5.4.2|0.3.1 1.5.1 3.7.4|0.8.3 4.6.4', 72, HAR),
    },
    play(x) {
      const { s, k, c, sec, d, r, bar } = x;
      if (s % 2 === 0) k.upright(x.walk(s / 2, 38), d * 1.9, 0.5);
      if (s % 2 === 0 || has(s, 3, 7)) k.ride(s % 4 === 2 ? 0.1 : s % 2 ? 0.05 : 0.075);
      if (has(s, 2, 6)) k.hat(0.07);
      if (r(1) < 0.09) k.snare(0.09);
      if (r(2) < 0.05) k.kick(0.22);
      if (has(s, [1, 3, 0, 5][bar % 4], [6, 7, 3, 9][bar % 4])) for (const m of voice(c, 61).slice(1)) k.piano(m, d * 1.4, 0.09);
      if (has(sec, 'a', 'b'))
        x.hits(sec, (m, len) => {
          k.sax(m - 12, d * len, 0.15);
          k.trumpet(m, d * len, 0.075);
        });
      else if (sec !== 'o') x.solo(sec === 't' ? 'trumpet' : 'sax', 63, 84, 0.72, 0.13);
    },
  },
  river: {
    bpm: 88,
    st: 6,
    sw: 0.12,
    g: 1.9,
    ch: { a: 'Fmaj9 Dm9 Bbmaj9 C13 Am7 Dm9 Gm9 C7b9', b: 'Bbmaj9 Bbm6 Am7 D7b9 Gm9 Bbm6 Fmaj9 C13' },
    form: 'iababsbaao',
    t: {
      a: tune('0.4.4 4.5.2|0.2.5|0.6.3 3.5.1 4.3.2|0.4.6|0.7.4 4.6.1 5.5.1|0.5.3 3.3.3|0.1.2 2.2.2 4.3.2|0.4.5', 65, MAJ),
      b: tune('0.8.4 4.7.2|0.6.5|0.7.3 3.4.3|0.5.6|0.3.2 2.4.2 4.5.2|0.6.4 4.8.2|0.7.6|', 65, MAJ),
    },
    play(x) {
      const { s, k, c, sec, d, r } = x,
        v = voice(c, 60);
      if (s === 0) k.upright(near(c.b, 38), d * 4, 0.42);
      if (s === 4 && r(1) < 0.6) k.upright(near((c.r + 7) % 12, 40), d * 1.6, 0.26);
      if (has(s, 2, 4)) for (const m of v.slice(1)) k.ep(m, d * 2.4, 0.05);
      if (s === 0) for (const m of voice(c, 66)) k.strings(m, d * 6, 0.02);
      k.brush(s % 2 ? 0.02 : 0.045);
      if (s === 0 && r(2) < 0.4) k.ride(0.05);
      if (has(sec, 'a', 'b')) x.hits(sec, (m, len) => k.vib(m + (sec === 'b' ? 0 : 12), d * len * 1.6, 0.16));
      if (sec === 's') x.solo('vib', 65, 84, 0.42, 0.14);
    },
  },
  twelve: {
    bpm: 100,
    sw: 0.16,
    g: 1.75,
    ch: { a: 'C A7 D7 G7 C C7 F Fm C A7 D7,G7 C', b: 'F F C C7 F F D7 G7' },
    form: 'aabaao',
    t: {
      a: tune(
        '0.9.2 3.8.1 4.7.2 6.6.2 9.4.3|2.7.2 4.8.1 6.7.5|0.6.2 2.5.1 3.6.3 7.8.4|1.7.2 3.6.2 6.4.3|0.9.2 3.8.1 4.7.2 6.6.2 9.4.3|0.10.3 4.9.2 7.7.4|0.8.2 2.7.1 3.5.3 8.7.3|0.6.2 3.5.2 6.4.4|0.4.2 2.7.2 4.9.2 7.7.3|2.8.2 4.7.2 7.6.4|0.5.2 2.6.1 4.8.2 8.6.2 10.4.2|0.7.6',
        60,
        MAJ,
      ),
      b: tune(
        '0.10.3 4.8.2 7.7.4|2.8.1 3.7.1 4.5.4|0.9.3 4.7.2 7.6.4|2.4.2 4.6.2 7.7.4|0.10.3 4.8.2 7.7.4|2.8.1 3.7.1 4.5.4|0.8.2 3.6.2 6.5.4|0.6.2 3.4.2 6.8.6',
        60,
        MAJ,
      ),
    },
    play(x) {
      const { s, k, c, sec, d, last } = x,
        two = (m, v, l, b) => {
          k.gtr(m, v, l, b);
          k.gtr(m + 12, v * 0.55, l, b + 900, 0, 0.012);
        };
      // the thumb keeps an alternating bass, the fingers play across it
      if (s % 4 === 0) two(near((c.r + [0, 7, 4, 7][s / 4]) % 12, s % 8 ? 48 : 43), s % 8 ? 0.2 : 0.3, 0.7, 1300);
      if (s % 8 === 6) voice(c, 62).forEach((m, i) => k.gtr(m, 0.07, 0.5, 2400, 0, i * 0.012));
      if (sec !== 'o') x.hits(sec, (m, len) => two(m, 0.24, d * len + 0.4, 3000));
      if (s % 8 === 0) k.stomp(0.4);
      if (s % 8 === 4) k.stomp(0.16);
      if (last && s === 8) voice(c, 67).forEach((m, i) => two(m, 0.12, 1.4, 2600));
    },
  },
  jam: {
    bpm: 122,
    sw: 0.05,
    g: 0.95,
    ch: { a: 'A G D A', b: 'Bm7 D A A G D A A', s: 'A A G D' },
    form: 'iaabaassbsaao',
    t: {
      a: tune(
        '0.4.3 3.5.1 4.7.4 8.6.2 10.5.2 12.4.4|0.3.3 3.4.1 4.5.6 12.4.2 14.3.2|0.2.3 3.3.1 4.5.4 8.4.2 10.3.2 12.2.4|0.0.8 10.2.2 12.4.4',
        69,
        MIX,
      ),
      b: tune(
        '0.8.6 8.7.4 12.5.4|0.7.10 12.8.4|0.9.6 8.8.4 12.7.4|0.4.12|0.6.6 8.5.4 12.4.4|0.5.6 8.7.8|0.4.4 4.5.4 8.7.8|0.9.14',
        69,
        MIX,
      ),
    },
    play(x) {
      const { s, k, c, sec, d, n, last } = x,
        b = near(c.r, 38);
      if (has(s, 0, 6, 8)) k.kick(0.5);
      if (has(s, 4, 12)) k.snare(0.4);
      if (s % 2 === 0) k.ride(s % 4 ? 0.05 : 0.09);
      if (last && s > 9) k.tom(52 - (s - 9) * 2, 0.24);
      if (s === 0 && n === 0) k.crash(0.13);
      const l = { 0: 0, 3: 0, 4: 4, 6: 7, 8: 9, 10: 12, 12: 9, 14: 7 }[s];
      if (l !== undefined) k.bass(b + l, d * 1.7, 0.38);
      if (s === 0) for (const m of voice(c, 62)) k.organ(m, d * 15.4, 0.045);
      if (has(s, 2, 6, 7, 10, 14)) for (const m of voice(c, 64)) k.gtr(m, 0.07, 0.3, 2600);
      if (has(sec, 'a', 'b'))
        x.hits(sec, (m, len) => {
          k.lead(m, d * len, 0.1, -0.35);
          const h = MIX.map((q) => (q + 9) % 12);
          let q = m + 3;
          while (!h.includes(q % 12)) q++;
          k.lead(q, d * len, 0.08, 0.35);
        });
      if (sec === 's')
        x.solo(
          'slide',
          64,
          86,
          0.5,
          0.3,
          PMA.map((q) => q + 9),
        );
    },
  },
  dungeon: {
    bpm: 80,
    sw: 0.2,
    g: 0.95,
    ch: { a: 'Fm9 Fm9 Dbmaj9 C7#9', b: 'Bbm9 Eb9 Abmaj9 C7#9' },
    form: 'iaabbaabbo',
    t: {
      b: tune('0.7.3 4.6.2 6.4.4 12.4.2 14.5.2|0.6.6 8.4.6|0.4.2 2.6.2 4.7.4 10.8.4|0.9.3 4.8.2 6.6.8', 65, MIN),
      a: tune('||8.4.1 10.6.1 12.7.3|0.6.2 3.4.2 6.3.5', 77, MIN),
    },
    play(x) {
      const { s, k, c, sec, d, n, r } = x,
        b = near(c.r, 30);
      if (has(s, 0, 7, 10) || (n % 2 && s === 14)) k.kick(0.62);
      if (has(s, 4, 12)) {
        k.snare(0.36);
        k.clap(0.16);
      }
      if (s % 2 === 0) k.hat(0.08);
      else if (r(1) < 0.3) k.hat(0.04);
      if (n === 3 && s === 14) k.ohat(0.1);
      const l = { 0: 0, 3: 12, 4: 10, 7: 7, 10: 0, 11: 3, 13: 5, 15: 7 }[s];
      if (l !== undefined) k.bass(b + l, d * (s ? 1.2 : 2.4), 0.46);
      if (has(s, 0, 6, 11)) for (const m of voice(c, 62)) k.ep(m, d * (s ? 2 : 5), 0.055);
      if (has(s, 2, 3, 9, 14)) for (const m of voice(c, 70).slice(1)) k.wah(m, 0.07);
      if (sec === 'b') {
        if (s === 0) for (const m of voice(c, 66)) k.choir(m, d * 15, 0.03);
        x.hits('b', (m, len) => k.choir(m, d * len, 0.075, 1));
      } else x.hits('a', (m, len) => k.brass(m - 12, d * len, 0.07));
      if (r(3) < 0.1) k.crackle(0.03);
    },
  },
  port: {
    bpm: 142,
    g: 0.95,
    ch: { a: 'Gm Gm Eb D7', b: 'Cm Gm Eb D7' },
    form: 'iaabbaabbao',
    t: {
      a: tune(
        '0.4.2 3.2.2 6.0.2 8.4.2 11.2.2 14.1.2|0.4.2 3.2.2 6.0.2 8.7.4 14.6.2|0.5.2 3.4.2 6.2.2 8.5.2 11.4.2 14.2.2|0.6.2 3.4.2 6.3.2 8.1.6',
        79,
        HAR,
      ),
      b: tune('0.7.6 8.5.4 12.4.4|0.4.10 12.2.4|0.5.6 8.4.4 12.2.4|0.1.12', 67, HAR),
    },
    play(x) {
      const { s, k, c, sec, d, n, bar } = x,
        b = near(c.r, 31);
      // half-time drums, sub bass that slides, bells
      const kk = n % 2 ? [3, 10] : [0, 6];
      if (sec !== 'i') {
        if (kk.includes(s)) {
          k.kick(0.6);
          k.sub(b, d * (s % 6 ? 6 : 5), 0.55, s === 10 ? 5 : 0);
        }
        if (s === 8) {
          k.snare(0.3);
          k.clap(0.32);
        }
        if (s % 2 === 0) k.hat(0.085);
        if (bar % 4 === 3 && s > 11) for (const e of [0, 1, 2]) k.hat(0.05 + 0.02 * e, (e * d) / 3);
        if (bar % 2 && s === 6) for (const e of [1, 2]) k.hat(0.06, (e * d) / 3);
        if (s === 2 && n === 1) k.ohat(0.08);
      }
      x.hits('a', (m, len) => k.vib(m, d * len * 2, sec === 'b' ? 0.05 : 0.12));
      if (sec === 'b') {
        x.hits('b', (m, len) => k.brass(m, d * len, 0.08));
        if (s === 0) for (const m of voice(c, 62)) k.strings(m, d * 16, 0.03);
      }
      if (s === 0 && sec !== 'i') for (const m of voice(c, 55)) k.choir(m, d * 14, 0.028);
    },
  },
  sunday: {
    bpm: 58,
    st: 12,
    g: 1,
    ch: { a: 'Ab Ab7 Db Dbm6 Ab/Eb F7 Bbm7,Eb7 Ab', b: 'Db Ddim Ab/Eb F7 Bb7 Bb7 Eb7 Eb7' },
    form: 'iabaaabao',
    t: {
      a: tune(
        '0.4.4 5.5.1 6.7.5|0.8.3 3.7.2 6.6.6|0.5.4 5.4.1 6.3.5|0.5.3 3.3.2 6.4.6|0.7.4 5.8.1 6.9.5|0.8.3 3.7.2 6.5.6|0.4.3 3.5.3 6.3.3 9.1.3|0.0.9',
        68,
        MAJ,
      ),
      b: tune('0.10.6 6.9.3 9.8.3|0.7.9|0.9.6 6.8.3 9.7.3|0.5.9|0.8.6 6.9.3 9.8.3|0.7.6 6.5.4|0.6.6 6.7.3 9.8.3|0.8.10', 68, MAJ),
    },
    play(x) {
      const { s, k, c, sec, d, r, last } = x,
        b = near(c.b, 34),
        v = voice(c, 63);
      if (has(s, 0, 6)) k.kick(s ? 0.25 : 0.4);
      if (has(s, 3, 9)) k.snare(0.22);
      k.hat(s % 3 ? 0.03 : 0.055);
      if (s === 0) k.bass(b, d * 6, 0.42);
      if (s === 8) k.bass(b + 7, d * 1, 0.25);
      if (s === 9) k.bass(near(x.next.b, 34) - 2, d * 2, 0.3);
      if (s === 11) k.bass(near(x.next.b, 34) - 1, d, 0.3);
      if (s === 0 || s === 6) for (const m of v) k.organ(m, d * 5.8, 0.05);
      if (s % 3 === 0) for (const m of voice(c, 56)) k.piano(m, d * 2.8, 0.1);
      if (r(1) < 0.3) k.piano(v[floor(r(2) * v.length)] + 12, d * 2, 0.11);
      if (last && s > 5) k.organ(75 + s, d, 0.05);
      if (sec !== 'o')
        x.hits(sec === 'b' ? 'b' : 'a', (m, len) =>
          [0, -4, -7].forEach((o, i) =>
            k.choir(near((c.r + c.q[i]) % 12, m + o) * (i ? 1 : 0) + (i ? 0 : m), d * len, i ? 0.035 : 0.07, 1),
          ),
        );
    },
  },
  shoutchurch: {
    bpm: 150,
    st: 8,
    g: 0.92,
    ch: { a: 'Ab Ab7 Db Ddim Ab/Eb F7 Bb7,Eb7 Ab', v: 'Ab Db Ab Eb7' },
    form: 'ivaavvaavvvvaao',
    t: {
      a: tune(
        '0.4.1 1.5.1 3.7.3|0.6.1 1.5.1 3.4.3|0.5.1 1.7.1 3.8.3|0.8.1 1.7.1 3.5.3|0.9.3 4.8.1 6.7.2|0.5.1 1.7.1 3.5.3|0.4.2 2.3.2 4.1.2 6.-1.2|0.0.5',
        80,
        MAJ,
      ),
    },
    play(x) {
      const { s, k, c, sec, d, r, n } = x,
        v = voice(c, 66);
      if (s % 2 === 0) {
        k.bass(x.walk(s / 2, 34), d * 1.8, 0.4);
        k.kick(0.36);
      } else {
        k.clap(0.17);
        k.tamb(0.09);
      }
      if (has(s, 2, 6)) k.snare(0.24);
      if (s % 2) for (const m of v) k.piano(m, d * 0.8, 0.12);
      if (has(s, 0, 3, 6)) for (const m of v) k.organ(m, d * 1.4, 0.055);
      if (sec === 'a') x.hits('a', (m, len) => k.organ(m, d * len, 0.12));
      if (sec === 'v' && has(s, 0, 3) && n % 2) for (const m of voice(c, 62)) k.choir(m, d * 2.4, 0.06, 1);
      if (r(1) < 0.12) k.tamb(0.06);
    },
  },
  ring: {
    bpm: (b) => min(112, 78 + b * 0.75), // set slow, then quickened
    g: 1.9,
    ch: { a: 'C C C C', b: 'C F C C' },
    form: 'aababaababbaabbo',
    t: {
      // the songster calls, the basers answer
      a: tune('0.4.3 3.5.1 4.7.3 8.5.2|0.4.4|0.4.3 3.5.1 4.7.2 6.8.2 8.7.2|0.5.4', 55, MAJ),
      b: tune('0.7.3 3.8.1 4.9.4|0.8.2 2.7.2 4.5.4|0.7.2 2.5.2 4.4.4|0.2.2 2.1.2 4.0.4', 55, MAJ),
    },
    play(x) {
      const { s, k, sec, d, n, r } = x;
      if (has(s, 0, 3, 6, 8, 11, 14)) k.stick(s % 8 ? 0.2 : 0.32);
      else if (r(1) < 0.35) k.stick(0.12);
      if (has(s, 4, 12)) for (let i = 0; i < 4; i++) k.clap(0.11, r(4 + i) * 0.022);
      if (has(s, 3, 6, 11, 14)) for (let i = 0; i < 2; i++) k.clap(0.055, r(9 + i) * 0.018);
      if (s % 8 === 0) k.stomp(0.28);
      if (sec !== 'o') x.hits(sec, (m, len) => k.choir(m, d * len, 0.19, 1, 1));
      if (has(s, 8, 9, 10, 12) && n % 2) {
        const a = [60, 0, 57, 55][[8, 9, 10, 12].indexOf(s)];
        if (a) for (const o of [0, -5, -12, 4]) k.choir(a + o, d * (s === 12 ? 3.4 : 1.8), 0.045, 1);
      }
    },
  },
  marsh: {
    bpm: 66,
    st: 12,
    g: 2.2,
    ch: { a: 'F Bb F C F Dm Bb,C F', b: 'Bb F C F Bb F Gm,C F' },
    form: 'iababao',
    t: {
      a: tune(
        '0.4.5 6.5.2 8.7.4|0.5.9|0.4.3 3.2.3 6.1.2 8.0.4|0.1.9|0.4.5 6.5.2 8.7.4|0.8.5 6.7.6|0.5.3 3.4.3 6.1.6|0.0.10',
        65,
        MAJ,
      ),
      b: tune('0.8.6 6.7.2 8.5.4|0.4.9|0.6.6 6.5.2 8.4.4|0.2.9|0.8.6 6.9.2 8.8.4|0.7.9|0.5.3 3.4.3 6.1.6|0.0.10', 65, MAJ),
    },
    play(x) {
      const { s, k, c, sec, d } = x,
        v = voice(c, 57);
      if (s === 0) k.gtr(near(c.b, 41), 0.26, 2, 1100);
      if (s === 6) k.gtr(near((c.r + 7) % 12, 43), 0.18, 1.6, 1100);
      if (s % 2 === 0 && s % 6) k.gtr(v[(s / 2) % v.length], 0.13, 1.4, 1800);
      if (s === 0 && x.bar % 2 === 0) k.wave(d * 22, 0.06);
      if (has(sec, 'a', 'b')) x.hits(sec, (m, len) => k.choir(m, d * len, 0.09, 0, 1));
      if (sec === 'b' && s === 0) for (const m of voice(c, 60)) k.choir(m, d * 11, 0.026);
    },
  },
  jangle: {
    bpm: 148,
    st: 8,
    g: 1,
    ch: { a: 'D Cadd9 G D', b: 'Em A Em G', c: 'Bm G D A' },
    form: 'iaaaabbccaabbcccco',
    t: {
      c: tune('0.4.3 3.5.1 4.6.4|0.8.3 3.7.1 4.5.4|0.4.3 3.2.1 4.4.4|0.1.6', 74, MAJ),
      a: tune('||4.4.1 5.5.1 6.7.2|0.4.4', 74, MAJ),
    },
    play(x) {
      const { s, k, c, sec, d, n, last } = x,
        b = near(c.r, 40),
        v = voice(c, 66),
        w = [0, 2, 1, 2, 3, 2, 1, 2][s];
      if (has(s, 0, 3, 4)) k.kick(0.46);
      if (has(s, 2, 6)) k.snare(0.38);
      k.hat(s % 2 ? 0.05 : 0.09);
      if (last && s > 5) k.tom(50 - s, 0.26);
      if (n === 0 && s === 0) k.crash(0.1);
      // ringing twelve-string figures over a bass that will not sit still
      const m = w === 3 ? v[0] + 12 : v[w % v.length];
      k.gtr(m, 0.16, 1.1, 4200, 0, 0, -0.35);
      k.gtr(m + 12, 0.08, 1.1, 5200, 0, 0.01, 0.35);
      k.bass(b + (sec === 'c' ? [0, 0, 7, 12, 11, 7, 4, 2] : [0, 0, 0, 7, 0, 0, 12, 7])[s], d * 0.95, 0.34);
      if (sec === 'c') {
        x.hits('c', (q, len) => k.choir(q - 12, d * len, 0.09, 1, 1));
        x.hits('c', (q, len) => k.choir(q - 5 - 3, d * len, 0.05));
      }
      if (sec === 'a') x.hits('a', (q, len) => k.gtr(q, 0.2, d * len + 0.5, 4600));
    },
  },
  beach: {
    bpm: 160,
    st: 8,
    g: 0.95,
    ch: { a: 'Em Em G A', b: 'C C B7 B7' },
    form: 'iaabaabbaao',
    t: {
      a: tune(
        '0.0.1 1.0.1 2.1.1 3.2.2 6.1.1|0.0.1 1.0.1 2.1.1 3.2.1 4.3.2|0.2.1 1.2.1 2.3.1 3.4.2 6.3.1|0.3.1 1.2.1 2.1.1 3.0.3',
        40,
        PMI,
      ),
      b: tune('0.7.2 3.7.1 4.6.2|0.5.2 3.5.1 4.6.2|0.4.4 5.5.1 6.6.2|0.8.7', 76, PMI),
    },
    play(x) {
      const { s, k, c, d, sec } = x;
      if (has(s, 0, 4)) k.kick(0.5);
      if (has(s, 2, 3, 6)) k.snare(s === 3 ? 0.2 : 0.36);
      k.hat(0.07);
      if (s % 2) k.cowbell(sec === 'a' ? 0.06 : 0.02);
      x.hits('a', (m, len) => {
        const q = sec === 'b' ? m - 40 + near(c.r, 40) : m;
        k.gtr(q, 0.3, d * len + 0.3, 2600, 0.1);
        k.bass(q, d * len, 0.3);
      });
      // a cheap electric organ
      if (has(s, 1, 3, 5, 7)) for (const m of voice(c, 74)) k.reed(m, d * 0.6, 0.035);
      if (sec === 'b') x.hits('b', (m, len) => k.reed(m, d * len, 0.07));
    },
  },
  sludge: {
    bpm: 74,
    g: 0.85,
    ch: { a: 'A5 A5 C5 G5', b: 'F5 G5 A5 A5', c: 'F5 C5 G5 D5' },
    form: 'iaabbaaccccbbo',
    t: {
      r: tune(
        '0.0.3 3.0.1 4.1.2 6.0.2 8.2.3 11.1.1 12.0.4|0.0.3 3.0.1 4.3.2 6.2.2 8.1.6|0.0.3 3.0.1 4.1.2 6.0.2 8.3.3 11.2.1 12.1.4|0.4.4 4.3.4 8.1.4 12.-1.4',
        33,
        PMI,
      ),
      l: tune('0.7.4 4.6.4 8.4.8|0.6.4 4.7.4 8.8.8|0.9.6 6.8.2 8.7.8|0.6.4 4.5.4 8.4.8', 69, MIN),
    },
    play(x) {
      const { s, k, c, sec, d, n, last } = x;
      if (sec === 'c' ? has(s, 0, 3, 8, 11) : has(s, 0, 3, 6, 10)) k.kick(0.62);
      if (has(s, 8) || (sec === 'c' && s === 4)) k.snare(0.5);
      if (sec === 'b' && s % 2 === 0) k.tom(has(s, 0, 6, 12) ? 41 : 46, 0.34);
      else if (s % 4 === 0) k.crash(s ? 0.07 : 0.12);
      if (last && s > 11) k.tom(54 - s, 0.4);
      const pw = (m, len, v) => {
        for (const p of [-0.7, 0.7]) for (const o of [0, 7, 12]) k.dist(m + 12 + o, d * len * 0.96, v * (o ? 0.7 : 1), p);
        k.bass(m, d * len, 0.44);
      };
      if (sec === 'a' || sec === 'i') x.hits('r', (m, len) => pw(m, len, 0.16));
      else if (s === 0 || (s === 8 && sec === 'c')) pw(near(c.r, 33), sec === 'c' ? 8 : 16, 0.16);
      if (sec === 'c' || sec === 'b')
        x.hits('l', (m, len) => {
          k.lead(m, d * len, 0.1, -0.25);
          k.lead(m + (MIN.includes((m - 69 + 15) % 12) ? 3 : 4), d * len, 0.085, 0.25);
        });
    },
  },
  tide: {
    bpm: 132,
    st: 12,
    g: 0.85,
    ch: { a: 'D5 D5 F5 C5', b: 'Bb5 C5 D5 D5', q: 'Dm Bb F C' },
    form: 'qqaaaabbqaabbbo',
    t: {
      q: tune(
        '0.0.2 2.4.2 4.7.2 6.9.2 8.7.2 10.4.2|0.-2.2 2.4.2 4.5.2 6.9.2 8.5.2 10.4.2|0.2.2 2.4.2 4.6.2 6.9.2 8.6.2 10.4.2|0.-1.2 2.3.2 4.6.2 6.8.2 8.6.2 10.3.2',
        50,
        MIN,
      ),
      l: tune('0.9.6 6.8.3 9.7.3|0.6.6 6.7.3 9.8.3|0.7.12|0.4.6 6.5.6', 62, MIN),
    },
    play(x) {
      const { s, k, c, sec, d, n, last } = x;
      if (sec === 'q') {
        x.hits('q', (m, len) => k.gtr(m, 0.24, 1.6, 2200, 0, 0, s % 4 ? 0.3 : -0.3));
        if (s === 0) for (const m of voice(c, 60)) k.strings(m, d * 12, 0.025);
        return;
      }
      if (has(s, 0, 2, 3, 6, 8, 9)) {
        k.kick(0.5);
        for (const p of [-0.7, 0.7]) for (const o of [0, 7]) k.dist(near(c.r, 40) + o, d * (s % 6 === 0 ? 1.8 : 0.9), 0.17, p);
        k.bass(near(c.r, 40) - 12, d * 1.2, 0.4);
      }
      if (has(s, 3, 9)) k.snare(0.46);
      if (s % 3 === 0) k.ride(0.12);
      if (n === 0 && s === 0) k.crash(0.14);
      if (last && s > 5) k.tom(56 - s * 1.3, 0.36);
      if (sec === 'b' || n > 1)
        x.hits('l', (m, len) => {
          k.lead(m, d * len, 0.1, -0.3);
          k.lead(m + 7, d * len, 0.07, 0.3);
        });
    },
  },
  cumbia: {
    bpm: 96,
    g: 1,
    ch: { a: 'Am Am E7 E7 E7 E7 Am Am', b: 'Dm Am E7 Am Dm Am E7 Am' },
    form: 'iaabbaabbao',
    t: {
      a: tune(
        '0.7.2 2.6.2 4.7.2 6.9.4 12.8.2 14.7.2|0.9.6 8.7.4|0.6.2 2.7.2 4.8.2 6.6.4 12.7.2 14.6.2|0.4.8|0.8.2 2.7.2 4.8.2 6.10.4 12.9.2 14.8.2|0.10.6 8.8.4|0.9.2 2.8.2 4.7.2 6.6.2 8.8.4|0.7.8',
        69,
        HAR,
      ),
      b: tune(
        '0.10.6 8.9.2 10.8.4|0.9.8|0.8.6 8.7.2 10.6.4|0.7.8|0.10.6 8.11.2 10.12.4|0.11.4 6.9.6|0.8.4 4.6.4 8.4.4|0.7.10',
        69,
        HAR,
      ),
    },
    play(x) {
      const { s, k, c, sec, d, n, last } = x,
        b = near(c.r, 40);
      if (has(s, 0, 8)) k.kick(0.36);
      // the guiro is the dance
      if (s % 4 === 0) k.guiro(0.12, d * 1.7);
      if (has(s % 4, 2, 3)) k.guiro(0.07, d * 0.6);
      if (has(s, 4, 12)) k.conga(62, 0.2);
      if (has(s, 6, 7, 14, 15)) k.conga(s % 2 ? 55 : 58, 0.24);
      if (last && s % 2 === 0 && s > 7) k.cowbell(0.09);
      if (has(s, 0, 8)) k.bass(b + (s ? 7 : 0), d * 3, 0.42);
      if (has(s, 6, 14)) k.bass(b + (s === 6 ? 4 - (c.q[1] === 3) : 7), d * 1.6, 0.32);
      if (s % 4 === 2) for (const m of voice(c, 64)) k.reed(m, d * 1.2, 0.05);
      if (has(sec, 'a', 'b'))
        x.hits(sec, (m, len) =>
          sec === 'b' ? (k.trumpet(m, d * len, 0.09), k.trumpet(m - (n % 2 ? 4 : 3), d * len, 0.06)) : k.reed(m, d * len, 0.12),
        );
    },
  },
  vals: {
    bpm: 158,
    st: 6,
    g: 1,
    ch: { a: 'G G D7 D7 D7 D7 G G', b: 'C C G G D7 D7 G G7' },
    form: 'iaabbaabbo',
    t: {
      a: tune('0.4.2 2.5.2 4.6.2|0.7.4|0.8.2 2.7.2 4.6.2|0.5.6|0.4.2 2.5.2 4.6.2|0.8.4|0.7.2 2.6.2 4.5.2|0.4.6', 67, MAJ),
      b: tune('0.10.4 4.9.2|0.7.6|0.9.4 4.8.2|0.7.6|0.8.4 4.7.2|0.6.4 4.5.2|0.7.6|0.7.2 2.8.2 4.9.2', 67, MAJ),
    },
    play(x) {
      const { s, k, c, sec, d, bar } = x;
      if (s === 0) {
        k.bass(near((c.r + (bar % 2 ? 7 : 0)) % 12, 38), d * 1.8, 0.46);
        k.kick(0.26);
      }
      if (has(s, 2, 4)) {
        for (const m of voice(c, 62)) k.gtr(m, 0.1, 0.18, 3000, 0.1);
        k.snare(0.07);
      }
      if (has(sec, 'a', 'b'))
        x.hits(sec, (m, len) => {
          k.reed(m, d * len * 0.95, 0.12);
          k.reed(m - (has((m - 67 + 24) % 12, 0, 5, 7) ? 5 : 3), d * len * 0.95, 0.07);
        });
    },
  },
  skillet: {
    bpm: 106,
    sw: 0.06,
    g: 1.05,
    ch: { a: 'Em7 Em7 A9 Em7', b: 'Cmaj7 B7#9 Em7 A9', c: 'G A9 Em7 B7#9' },
    form: 'iaabaacbaabo',
    t: {
      h: tune('4.4.1 6.4.1 7.6.3|2.7.1 3.6.1 5.4.2 14.3.2|4.4.1 6.4.1 7.8.4|0.7.2 3.6.2 6.4.6', 64, DOR),
      s: tune('0.9.3 3.8.1 4.7.4 10.6.2 12.7.3|0.6.6 8.5.2 10.6.2 12.4.4|0.4.2 2.6.2 4.7.4 8.9.6|0.10.4 6.8.2 8.7.6', 64, DOR),
    },
    play(x) {
      const { s, k, c, sec, d, n, r, last } = x,
        b = near(c.r, 38);
      if (has(s, 0, 3, 10)) k.kick(s ? 0.42 : 0.56);
      if (has(s, 4, 12)) k.snare(0.42);
      else if (has(s, 7, 9, 15) && r(1) < 0.7) k.snare(0.07);
      if (s === 14) k.ohat(0.07);
      else k.hat(s % 4 === 2 ? 0.09 : s % 2 ? 0.03 : 0.06);
      if (last && s > 11) k.tom(57 - s, 0.28);
      const l = { 0: 0, 2: 0, 3: 10, 6: 12, 8: 0, 10: 3, 11: 5, 14: 7 }[s];
      if (l !== undefined) k.bass(b + l, d * (s ? 1 : 1.7), s ? 0.34 : 0.46);
      if (has(s, 2, 3, 6, 11, 14)) for (const m of voice(c, 71).slice(1)) k.wah(m, 0.08);
      if (s % 2 && !has(s, 1, 9)) for (const m of voice(c, 66).slice(1, 3)) k.gtr(m, 0.07, 0.1, 5000, 0.4);
      if (s === 0 && sec !== 'a') for (const m of voice(c, 62)) k.organ(m, d * 14, 0.045);
      if (sec === 'a' && n % 4 > -1)
        x.hits('h', (m, len) => [0, -3, -7].forEach((o, i) => k.brass(m + o, d * len, 0.075 - i * 0.014, (i - 1) * 0.5)));
      if (has(sec, 'b', 'c')) x.hits('s', (m, len) => k.sax(m, d * len, 0.13));
    },
  },
  moss: {
    bpm: 58,
    st: 12,
    g: 1.4,
    ch: { a: 'Dm9 G13 Cmaj9 A7b9 Dm9 G13 Em7,A7b9 Dm9', b: 'Fmaj9 Fm6 Cmaj9 A7b9 Dm9 D9 Dm9 G13' },
    form: 'iabasabao',
    t: {
      a: tune(
        '0.4.5 6.3.2 9.1.3|0.6.7 9.4.3|0.4.9|0.5.4 6.4.2 9.2.3|0.8.5 6.7.2 9.5.3|0.6.6 9.8.3|0.7.4 5.6.1 6.4.5|0.5.8',
        60,
        MAJ,
      ),
      b: tune('0.7.6 6.9.3 9.8.3|0.8.9|0.6.5 6.7.3 9.8.3|0.9.8|0.8.5 6.5.3 9.4.3|0.9.6 9.8.3|0.7.5 6.8.3 9.5.3|0.6.10', 60, MAJ),
    },
    play(x) {
      const { s, k, c, sec, d, r } = x;
      if (s === 0) k.upright(near(c.b, 36), d * 5.6, 0.44);
      if (s === 6) k.upright(near((c.r + 7) % 12, 38), d * 4, 0.34);
      if (s === 11 && r(1) < 0.5) k.upright(near(x.next.r, 36) - 1, d, 0.24);
      if (s % 3 === 0) k.brush(s % 6 ? 0.05 : 0.03);
      else if (s % 3 === 2) k.brush(0.018);
      if (s === 0 || (s === 5 && r(2) < 0.4)) voice(c, 60).forEach((m) => k.piano(m, d * 7, 0.075));
      if (r(3) < 0.1) k.piano(voice(c, 79)[floor(r(4) * 3)], d * 3, 0.06);
      if (has(sec, 'a', 'b')) x.hits(sec, (m, len) => k.sax(m, d * len, 0.13));
      if (sec === 's') x.solo('trumpet', 62, 80, 0.4, 0.07);
    },
  },
  juke: {
    bpm: 128,
    st: 12,
    g: 1.25,
    ch: { a: 'E7 A7 E7 E7 A7 A7 E7 E7 B7 A7 E7 B7', s: 'E7 A7 E7 E7 A7 A7 E7 E7 B7 A7 E7 B7' },
    form: 'iasassao',
    t: {
      a: tune(
        '0.4.2 2.5.1 3.7.4 9.6.3|0.5.5 6.4.3|0.4.2 2.5.1 3.7.3 6.8.5|3.7.2 5.6.1 6.4.5|0.7.2 2.8.1 3.7.4 9.5.3|0.5.8|0.4.2 2.5.1 3.4.3 6.2.5|0.0.8|0.8.3 3.7.3 6.6.5|0.7.3 3.6.3 6.4.5|0.4.2 2.2.1 3.1.2 5.0.6|3.0.2 5.2.1 6.4.5',
        64,
        BLU,
      ),
    },
    play(x) {
      const { s, k, c, sec, d, n, last } = x,
        b = near(c.r, 38);
      if (has(s, 0, 6) || (n % 2 && s === 5)) k.kick(0.5);
      if (has(s, 3, 9)) k.snare(0.4);
      if (s % 3 !== 1) k.ride(s % 3 ? 0.05 : 0.09);
      if (last && s > 5) k.tom(54 - s, 0.28);
      // a walking boogie
      if (s % 3 === 0) k.upright(b + [0, c.q[1], 7, 9][s / 3], d * 2.5, 0.5);
      if (s % 3 === 2 && s !== 5) k.upright(b + [0, c.q[1], 7, 10][(s - 2) / 3], d * 0.9, 0.2);
      if (s % 3 !== 1) for (const o of [0, s % 6 < 3 ? 7 : 9]) k.gtr(near(c.r, 45) + o, 0.13, 0.2, 2200, 0.35, 0, -0.3);
      if (has(s, 2, 5, 11)) for (const m of voice(c, 67)) k.piano(m, d * 0.9, 0.09);
      if (sec === 'a') x.hits('a', (m, len) => k.slide(m, d * len, 0.3));
      if (sec === 's')
        x.solo(
          'slide',
          64,
          86,
          0.62,
          0.28,
          BLU.map((q) => q + 4),
        );
    },
  },
  bayslow: {
    bpm: 84,
    sw: 0.22,
    g: 1.6,
    ch: { a: 'Dm9 G13 Cmaj9 Am7', b: 'Fmaj9 Em7 Dm9 G13' },
    form: 'iaabbaabbao',
    t: {
      a: tune('0.8.3 3.7.1 4.5.5|6.4.2 8.5.2 10.7.5|0.9.3 4.8.2 6.7.6|8.4.2 10.5.2 12.7.4', 72, MAJ),
      b: tune('0.4.4 6.5.2 8.7.6|0.6.4 6.4.2 8.2.6|0.3.4 6.4.2 8.5.6|0.6.10', 72, MAJ),
    },
    play(x) {
      const { s, k, c, sec, d, n, r } = x;
      if (has(s, 0, 7, 10) && !(n % 2 && s === 7)) k.kick(0.55);
      if (has(s, 4, 12)) {
        k.snare(0.28);
        k.rim(0.08);
      }
      if (s % 2 === 0) k.hat(s % 4 ? 0.075 : 0.05);
      else if (r(1) < 0.25) k.hat(0.03);
      if (r(5) < 0.22) k.crackle(0.028);
      const l = { 0: 0, 3: 7, 6: 0, 10: 5, 11: 7, 14: -2 }[s];
      if (l !== undefined) k.upright(near(c.r, 34) + l, d * (s ? 1.6 : 2.8), 0.52);
      if (has(s, 0, 3, 10)) for (const m of voice(c, 62)) k.ep(m, d * (s ? 3 : 2.6), 0.06);
      if (sec === 'a') x.hits('a', (m, len) => k.vib(m, d * len * 1.4, 0.11));
      if (sec === 'b') x.hits('b', (m, len) => k.flute(m, d * len, 0.07));
      if (sec === 'b' && s === 0) for (const m of voice(c, 58)) k.choir(m, d * 15, 0.024);
    },
  },
  carry: {
    bpm: 94,
    sw: 0.12,
    g: 0.95,
    ch: { a: 'C C/E F F#dim C/G A7 Dm7,G7 C', b: 'F C/E Dm7,G7 C F C/E D7 G7' },
    form: 'iaabaabbaao',
    t: {
      a: tune(
        '0.4.3 4.4.2 6.5.2 8.7.6|0.9.3 4.8.2 6.7.8|0.7.3 4.8.2 6.9.8|0.8.4 6.7.2 8.5.6|0.7.3 4.9.2 6.7.8|0.8.4 6.7.2 8.5.6|0.8.3 4.7.2 8.6.4 12.8.4|0.7.12',
        60,
        MAJ,
      ),
      b: tune(
        '0.12.6 8.11.2 10.9.5|0.11.6 8.9.6|0.10.4 4.9.4 8.8.6|0.7.12|0.12.6 8.11.2 10.9.5|0.11.6 8.9.6|0.11.4 6.10.2 8.8.6|0.8.6 8.9.2 10.8.6',
        60,
        MAJ,
      ),
    },
    play(x) {
      const { s, k, c, sec, d, last, r } = x,
        b = near(c.b, 36),
        v = voice(c, 65);
      if (has(s, 0, 6, 8)) k.kick(0.45);
      if (has(s, 4, 12)) {
        k.snare(0.3);
        k.clap(0.17);
      }
      if (s % 4 === 2) k.tamb(0.09);
      k.hat(s % 2 ? 0.02 : 0.05);
      if (last && s > 11) k.tom(60 - s, 0.25);
      const l = { 0: 0, 6: 7, 8: 0, 11: 9, 14: 7 }[s];
      if (l !== undefined) k.bass(b + l, d * (s ? 1.8 : 4), 0.4);
      if (has(s, 0, 3, 6, 10, 14)) for (const m of voice(c, 60)) k.piano(m, d * 2.2, 0.1);
      if (s % 8 === 0) for (const m of v) k.organ(m, d * 7.6, 0.05);
      if (r(1) < 0.12) k.organ(v[floor(r(2) * v.length)] + 12, d * 1.6, 0.06);
      if (has(sec, 'a', 'b'))
        x.hits(sec, (m, len) => {
          k.choir(m, d * len, 0.1, 1, sec === 'a');
          if (sec === 'b') for (const o of [1, 2]) k.choir(near((c.r + c.q[o]) % 12, m - 4 * o), d * len, 0.045, 1);
        });
    },
  },
  landing: {
    bpm: (b) => min(98, 80 + b * 0.4),
    g: 1.9,
    ch: { a: 'D D A D', b: 'G D A D' },
    form: 'abababbaababbo',
    t: {
      a: tune('0.4.4 6.5.2 8.4.4|0.2.4 6.1.2 8.0.5|0.1.4 6.2.2 8.4.4|0.2.4 6.1.2 8.0.5', 50, PMA),
      b: tune('0.7.6 8.6.4|0.5.4 6.4.2 8.2.5|0.4.4 6.5.2 8.4.2 10.2.4|0.0.8', 50, PMA),
    },
    play(x) {
      const { s, k, c, sec, d, r, n } = x;
      // the stroke of the oars: down on one, wood on the gunwale after
      if (has(s, 0, 8)) {
        k.stomp(0.4);
        k.wave(d * 7, 0.035);
      }
      if (has(s, 3, 11)) k.stick(0.24);
      if (has(s, 4, 12)) for (let i = 0; i < 3; i++) k.clap(0.08, r(i + 3) * 0.02);
      if (has(s, 6, 14) && r(1) < 0.7) k.stick(0.12);
      if (sec !== 'o') x.hits(sec, (m, len) => k.choir(m + 12, d * len, 0.17, 1, 1));
      // everybody on the answer
      if (has(s, 12, 14) && sec === 'b') for (const m of voice(c, 57)) k.choir(m, d * (s === 14 ? 2.6 : 1.7), 0.07, 1);
      if (sec === 'b' && s === 0 && n % 2 === 0) k.choir(near(c.r, 40), d * 14, 0.05);
    },
  },
  broughton: {
    bpm: 164,
    st: 8,
    g: 0.92,
    ch: { a: 'G G Em Em', b: 'C D G Em', c: 'C G D Em C G D D' },
    form: 'iaabbccaabbccco',
    t: {
      c: tune(
        '0.4.3 3.5.1 4.7.4|0.8.4 4.7.4|0.6.3 3.7.1 4.8.4|0.7.6|0.4.3 3.5.1 4.7.4|0.9.4 4.8.4|0.8.3 3.7.1 4.6.4|0.8.8',
        67,
        MAJ,
      ),
      a: tune('0.2.1 1.4.1 2.5.1 3.4.1 4.7.3|0.5.2 2.4.2 4.2.3|0.2.1 1.4.1 2.5.1 3.4.1 4.8.3|0.7.2 2.5.2 4.4.4', 67, MAJ),
    },
    play(x) {
      const { s, k, c, sec, d, n, last } = x,
        b = near(c.r, 40);
      if (has(s, 0, 5) || (sec === 'c' && s === 4)) k.kick(0.5);
      if (has(s, 2, 6)) k.snare(0.42);
      if (sec === 'c') {
        if (s % 2 === 0) k.ride(0.12);
      } else k.hat(s % 2 ? 0.05 : 0.09);
      if (n === 0 && s === 0) k.crash(0.13);
      if (last && s > 3) k.tom(56 - s * 2, 0.3);
      k.bass(b + (s === 7 ? 7 : 0), d * 0.95, 0.36);
      if (sec === 'b' ? s % 2 === 0 : true)
        for (const o of [0, 7, 12]) k.dist(near(c.r, 48) + o, d * 0.8, sec === 'c' ? 0.08 : 0.045, sec === 'c' ? 0.6 : -0.5);
      if (sec === 'a') x.hits('a', (m, len) => k.gtr(m + 12, 0.24, d * len + 0.4, 4800, 0, 0, 0.3));
      if (sec === 'c')
        x.hits(
          'c',
          (m, len) => (k.choir(m, d * len, 0.12, 1, 1), k.choir(m + 4 - ((m + 4 - 67) % 12 === 10 ? 1 : 0), d * len, 0.04, 1)),
        );
    },
  },
  gator: {
    bpm: 108,
    st: 12,
    g: 0.76,
    ch: { a: 'E5 E5 G5 E5', b: 'C5 D5 E5 E5', q: 'Em C Am D' },
    form: 'qaaaabbaaqbbbbo',
    t: {
      r: tune(
        '0.0.2 2.0.1 3.0.2 5.0.1 6.2.2 8.1.1 9.0.3|0.0.2 2.0.1 3.0.2 5.0.1 6.3.3 9.2.3|0.0.2 2.0.1 3.0.2 5.0.1 6.4.2 8.3.1 9.2.3|0.1.3 3.2.3 6.0.6',
        28,
        PMI,
      ),
      l: tune('0.7.4 4.9.2 6.7.6|0.8.4 4.10.2 6.8.6|0.9.3 3.11.3 6.9.6|0.7.3 3.8.3 6.9.6', 64, MIN),
      q: tune('0.4.6 6.6.3 9.7.3|0.4.6 6.2.6|0.3.6 6.4.3 9.5.3|0.6.10', 64, MIN),
    },
    play(x) {
      const { s, k, c, sec, d, n, last } = x;
      if (sec === 'q') {
        const v = voice(c, 57);
        k.gtr(s % 3 ? v[s % v.length] : near(c.r, 45), 0.2, 1.4, 2400, 0, 0, s % 2 ? 0.3 : -0.3);
        x.hits('q', (m, len) => k.slide(m, d * len, 0.2));
        if (s === 0) for (const m of v) k.strings(m, d * 12, 0.02);
        return;
      }
      if (sec === 'b' ? s % 3 === 0 : has(s, 0, 2, 3, 5, 6, 9)) k.kick(0.5);
      if (has(s, 3, 9)) k.snare(0.5);
      if (s % 3 === 0) (sec === 'b' ? k.crash : k.ride)(sec === 'b' ? 0.05 : 0.12);
      if (last && s > 5) k.tom(55 - s * 1.4, 0.4);
      const pw = (m, len, v) => {
        for (const p of [-0.7, 0.7]) for (const o of [0, 7]) k.dist(m + 12 + o, d * len * 0.92, v, p);
        k.bass(m + 12 > 40 ? m : m + 12, d * len, 0.42);
      };
      if (sec === 'b') {
        if (s % 6 === 0) pw(near(c.r, 33) - 12, 5.6, 0.15);
        x.hits(
          'l',
          (m, len) => (
            k.lead(m, d * len, 0.1, -0.3),
            k.lead(m + 3 + (MIN.includes((m + 3 - 64) % 12) ? 0 : 1), d * len, 0.08, 0.3)
          ),
        );
      } else x.hits('r', (m, len) => pw(m, len, 0.17));
    },
  },
  playa: {
    bpm: 102,
    g: 1,
    ch: { a: 'C C G7 G7 G7 G7 C C', b: 'F C G7 C F C G7 C' },
    form: 'iaabbaabbaao',
    t: {
      a: tune(
        '0.7.2 2.8.2 4.9.2 6.7.4 12.4.2 14.5.2|0.6.2 2.7.6|0.6.2 2.7.2 4.8.2 6.6.4 12.4.2 14.5.2|0.6.2 2.8.6|0.8.2 2.9.2 4.10.2 6.8.4 12.6.2 14.7.2|0.8.2 2.10.6|0.9.2 2.8.2 4.7.2 6.6.2 8.5.2 10.6.2|0.7.8',
        60,
        MAJ,
      ),
      b: tune(
        '0.12.6 8.10.2 10.12.4|0.11.8|0.10.6 8.8.2 10.10.4|0.9.8|0.12.4 6.11.2 8.10.2 10.9.4|0.11.6 8.9.4|0.10.2 2.9.2 4.8.2 6.6.4|0.7.8',
        60,
        MAJ,
      ),
    },
    play(x) {
      const { s, k, c, sec, d, n, last } = x,
        b = near(c.r, 38);
      if (s % 4 === 0) k.kick(0.3);
      if (s % 4 === 0) k.guiro(0.11, d * 1.7);
      if (has(s % 4, 2, 3)) k.guiro(0.06, d * 0.6);
      if (has(s, 3, 6, 11, 14)) k.conga(60, 0.2);
      if (has(s, 7, 15)) k.conga(54, 0.26);
      if (s % 4 === 2) k.cowbell(0.05);
      if (last && s > 11) k.conga(64 - s, 0.24);
      if (has(s, 0, 6, 8, 14)) k.bass(b + { 0: 0, 6: 7, 8: 0, 14: 4 }[s], d * 1.9, 0.42);
      if (s % 4 === 2) for (const m of voice(c, 64)) k.gtr(m, 0.1, 0.2, 3400, 0.2);
      if (has(sec, 'a', 'b'))
        x.hits(sec, (m, len) =>
          sec === 'a'
            ? (k.reed(m + 12, d * len, 0.1), k.reed(m + 8 + (has((m - 60) % 12, 0, 5, 7) ? 0 : 1), d * len, 0.055))
            : (k.trumpet(m, d * len, 0.09), n % 2 && k.trumpet(m - 5, d * len, 0.05)),
        );
    },
  },
  neon: {
    bpm: 102,
    g: 0.9,
    ch: { a: 'Am F C G', b: 'Dm Am F G', c: 'F G Am Am F G C E7' },
    form: 'iaabbccaabbcccco',
    t: {
      a: tune('0.7.3 3.8.1 4.9.6 12.8.2 14.7.2|0.5.10|0.4.3 3.5.1 4.7.6 12.9.4|0.8.10', 69, MIN),
      c: tune(
        '0.9.6 6.8.2 8.7.6|0.8.6 6.7.2 8.6.6|0.7.12|8.4.2 10.5.2 12.7.4|0.9.6 6.10.2 8.11.6|0.10.6 6.9.2 8.8.6|0.9.12|0.8.8 8.6.8',
        69,
        MIN,
      ),
    },
    play(x) {
      const { s, k, c, sec, d, n, last } = x,
        b = near(c.r, 33),
        v = voice(c, 64);
      if (sec !== 'i' && s % 8 === 0) k.kick(0.6);
      if (sec !== 'i' && has(s, 4, 12)) k.gated(0.42);
      if (s % 2 === 0) k.hat(s % 4 ? 0.07 : 0.035);
      if (last && s > 11) k.tom(58 - s, 0.42);
      if (s % 2 === 0) k.syn(b + (s % 4 ? 12 : 0), d * 1.4, 0.34, 900, 0);
      k.syn([v[0], v[1], v[2], v[1] + 12, v[2], v[1], v[0] + 12, v[2]][s % 8], d * 0.9, 0.05, 3400, s % 2 ? 0.5 : -0.5);
      if (s === 0) for (const m of v) k.pad(m, d * 16, 0.05);
      if (has(sec, 'a', 'c'))
        x.hits(sec, (m, len) => (k.syn(m, d * len, 0.13, 5200, 0), sec === 'c' && k.syn(m - 12, d * len, 0.07, 3000, 0.2)));
      if (sec === 'b' && n % 2 === 1 && s === 0) k.crash(0.06);
    },
  },
  // the title song: slow keys and slide guitar, then the big drums and a choir
  haint: {
    bpm: 86,
    g: 0.95,
    ch: { a: 'Dm9 Bbmaj7 F C', b: 'Gm7 Bbmaj7 Dm9 C', c: 'Bbmaj7 C Dm9 F,C Bbmaj7 C Dm9 Dm9' },
    form: 'iaabcaabccbco',
    t: {
      a: tune('4.3.4 8.2.2 10.1.5||2.2.2 4.3.4 8.1.6|10.0.2 12.1.3', 74, PMI),
      b: tune('0.3.6 8.4.3 12.3.3|0.2.6 8.1.6|0.0.3 4.1.3 8.3.6|', 74, PMI),
      c: tune(
        '0.5.3 3.4.3 6.3.2 8.4.6|0.4.3 3.3.3 6.2.2 8.3.6|0.3.3 3.2.3 6.1.2 8.0.8|2.0.2 4.1.2 6.2.2 8.3.3 12.2.4|0.5.3 3.4.3 6.5.2 8.6.6|0.6.3 3.5.3 6.4.2 8.4.6|0.3.4 4.5.4 8.3.8|0.2.4 4.1.4 8.0.7',
        74,
        PMI,
      ),
    },
    play(x) {
      const { s, k, c, sec, d, n, last, bar } = x,
        b = near(c.b, 38),
        v = voice(c, 62),
        big = sec === 'c',
        out = sec === 'o';
      // electric piano: a spread chord, then a few notes of it falling
      if (s === 0) v.forEach((m, i) => k.ep(m, d * 11, (big ? 0.075 : 0.12) - i * 0.008));
      if (!big && has(s, 6, 9, 11, 14)) k.ep(v[(s + n) % v.length] + 12, d * 3, 0.075);
      if (sec !== 'i') {
        if (s === 0) k.sub(near(c.b, 36), d * (big ? 6 : 9), 0.36);
        if (has(s, big ? 7 : 10)) k.sub(near(c.b, 36), d * 3, 0.28);
      }
      if (sec === 'a' || sec === 'b') {
        if (has(s, 0, 10)) k.kick(0.5);
        if (has(s, 4, 12)) k.rim(0.24);
        if (s % 2 === 0) k.shaker(s % 4 ? 0.075 : 0.04);
        if (sec === 'b' && s === 0) for (const m of v) k.pad(m, d * 16, 0.05);
        if (sec === 'b' && last && s > 9) k.tom(57 - s, 0.2 + s * 0.02);
      }
      if (big) {
        if (has(s, 0, 7, 10)) k.kick(0.62);
        if (has(s, 4, 12)) k.gated(0.4);
        k.hat(s % 4 === 2 ? 0.09 : 0.04);
        if (s === 0 && n % 4 === 0) k.crash(0.07);
        if (s % 2 === 0) k.syn(b + (s % 8 === 6 ? 12 : 0), d * 1.6, 0.2, 700, 0);
        if (s === 0) for (const m of voice(c, 66)) k.choir(m, d * 15.5, 0.05, 1);
        if (s % 4 === 2) for (const m of voice(c, 69).slice(1)) k.gtr(m, 0.055, d * 2, 4200, 0, 0, 0.35);
      }
      if (sec === 'a' || (out && n < 2)) x.hits('a', (m, len) => k.slide(m - 12, d * len, 0.27));
      if (sec === 'b') x.hits('b', (m, len) => k.slide(m - 12, d * len, 0.28));
      if (big)
        x.hits('c', (m, len) => {
          k.lead(m, d * len, 0.17, 0.1);
          if (bar > 40) k.lead(m + (m % 12 === 2 ? 3 : 4) - 12, d * len, 0.08, -0.5);
        });
      if (out && s === 0) for (const m of v) k.pad(m, d * 16, 0.04);
    },
  },
  darien: {
    bpm: 106,
    st: 6,
    g: 2.5,
    ch: { a: 'G G C G G G D D G G C G G D G G', b: 'C C G G C C D D' },
    form: 'iaabaabaao',
    t: {
      a: tune(
        '0.4.4 4.5.2|0.4.2 2.2.4|0.3.3 3.4.1 4.5.2|0.4.5|0.4.4 4.5.2|0.7.2 2.5.4|0.4.2 2.2.4|0.1.5|0.4.4 4.5.2|0.4.2 2.2.4|0.3.3 3.4.1 4.5.2|0.4.5|0.4.2 2.2.4|0.1.2 2.2.2 4.1.2|0.0.6|',
        67,
        PMA,
      ),
      b: tune('0.5.4 4.6.2|0.7.5|0.4.4 4.5.2|0.4.5|0.5.4 4.6.2|0.7.2 2.8.4|0.7.2 2.6.2 4.5.2|0.6.5', 67, PMA),
    },
    play(x) {
      const { s, k, c, sec, d, n, bar } = x,
        b = near(c.r, 40);
      if (s === 0) k.upright(b + (n % 2 && c.q[2] ? c.q[2] - 12 : 0), d * 1.8, 0.26);
      if (s === 2 || s === 4) for (const m of voice(c, 64)) k.gtr(m, 0.09, d * 1.7, 2800, 0.15, 0.006 * (m % 3), -0.2);
      if (sec !== 'i') {
        if (s === 2 || s === 4) k.brush(0.11);
        if (s % 2) k.hat(0.022);
      }
      if (sec === 'a') x.hits('a', (m, len) => (bar % 48 > 16 ? k.fiddle(m, d * len, 0.075) : k.slide(m, d * len, 0.15)));
      if (sec === 'b') {
        x.hits('b', (m, len) => (k.slide(m, d * len, 0.16), k.fiddle(m - 5, d * len, 0.035)));
        if (s === 0 && n % 2 === 0) for (const m of voice(c, 60)) k.organ(m, d * 12, 0.022);
      }
      if (sec === 'o' && s === 0) for (const m of voice(c, 62)) k.gtr(m, 0.09, d * 8, 2600, 0, 0.02 * (m % 4), 0);
    },
  },
  causeway: {
    bpm: 80,
    g: 1.1,
    ch: { a: 'Fmaj9 Em7 Dm9 Am7', b: 'Dm9 Em7 Fmaj9 G' },
    form: 'iaabbssabbssao',
    t: { b: tune('0.4.6 8.7.6|0.6.6 8.4.6|0.7.6 8.9.6|0.8.12', 69, MIN) },
    play(x) {
      const { s, k, c, sec, d, r } = x,
        v = voice(c, 62);
      if (has(s, 0, 10)) k.kick(0.5);
      if (s === 8) k.gated(0.26);
      if (s % 4 === 2) k.shaker(0.045);
      if (s % 2 === 0 && r(1) < 0.8) k.syn(v[(s / 2) % v.length] + 12, d * 1.6, 0.045, 2600, s % 4 ? 0.5 : -0.5);
      if (has(s, 0, 6, 10)) k.syn(near(c.r, 33) + (s === 10 ? 7 : 0), d * (s ? 3 : 5), 0.3, 600, 0);
      if (s === 0) for (const m of v) k.pad(m, d * 17, 0.06);
      if (sec === 'b') x.hits('b', (m, len) => k.vib(m + 12, d * len, 0.1));
      if (sec === 's') x.solo('sax', 62, 84, 0.34, 0.12);
    },
  },
  ogeechee: {
    bpm: 132,
    g: 1.35,
    ch: { a: 'G G C G G G D G', b: 'C G D G C G D G' },
    form: 'aabbaabbaabo',
    t: {
      a: tune(
        '0.7.2 2.8.2 4.9.4 8.11.4 12.9.4|0.8.2 2.9.2 4.8.2 6.7.2 8.4.6|0.10.2 2.11.2 4.12.4 8.10.4 12.9.4|0.11.4 4.9.4 8.7.6|0.7.2 2.8.2 4.9.4 8.11.4 12.9.4|0.8.2 2.9.2 4.8.2 6.7.2 8.4.6|0.8.2 2.9.2 4.8.2 6.6.2 8.4.4 12.6.4|0.7.10',
        55,
        MAJ,
      ),
      b: tune(
        '0.12.4 4.14.4 8.12.4 12.10.4|0.11.4 4.9.4 8.7.6|0.8.4 4.6.4 8.8.4 12.10.4|0.9.10|0.12.4 4.14.4 8.12.4 12.10.4|0.11.4 4.9.4 8.7.6|0.8.2 2.9.2 4.8.2 6.6.2 8.4.4 12.6.4|0.7.10',
        55,
        MAJ,
      ),
    },
    play(x) {
      const { s, k, c, sec, d, n } = x,
        v = voice(c, 67);
      if (s % 8 === 0) k.upright(near((c.r + (s ? 7 : 0)) % 12, 38), d * 4, 0.5);
      if (s % 8 === 4) for (const m of voice(c, 64)) k.gtr(m, 0.13, 0.13, 5200, 0.5, 0, -0.4);
      // three-finger roll on the banjo
      const R = [0, 1, 2, 3, 1, 2, 0, 3][s % 8];
      k.gtr(R === 3 ? 79 : v[R % v.length], sec === 'a' && n < 4 ? 0.11 : 0.2, 0.3, 6400, 0, 0, 0.35);
      if (s % 4 === 0) k.stomp(s % 8 ? 0.08 : 0.22);
      if (has(sec, 'a', 'b'))
        x.hits(
          sec,
          (m, len) => (
            k.fiddle(m + 12, d * len, 0.1),
            sec === 'b' && k.fiddle(m + 7 + (has((m - 55) % 12, 0, 5, 7) ? 0 : 1), d * len, 0.05)
          ),
        );
    },
  },
  tailgate: {
    bpm: 116,
    st: 6,
    g: 1.15,
    ch: { a: 'D D G D D Bm7 Em7 A7', b: 'G A7 D Bm7 G A7 D D' },
    form: 'iababsbbao',
    t: {
      a: tune('0.4.4 4.5.2|0.4.2 2.2.4|0.5.4 4.7.2|0.4.6|0.4.4 4.5.2|0.8.4 4.7.2|0.5.4 4.4.2|0.1.6', 62, MAJ),
      b: tune('0.7.4 4.9.2|0.8.4 4.6.2|0.9.4 4.7.2|0.8.6|0.7.4 4.9.2|0.8.2 2.7.2 4.6.2|0.7.6|', 62, MAJ),
    },
    play(x) {
      const { s, k, c, sec, d, bar, r } = x;
      if (s === 0) {
        k.bass(near((c.r + (bar % 2 ? 7 : 0)) % 12, 38), d * 1.9, 0.4);
        k.kick(0.28);
      }
      if (has(s, 2, 4)) {
        k.brush(0.07);
        for (const m of voice(c, 62)) k.gtr(m, 0.12, 0.7, 3600, 0, m * 0.0002, -0.25);
      }
      if (s === 0 && r(1) < 0.6) for (const m of voice(c, 69)) k.organ(m, d * 5.6, 0.02);
      if (sec === 'a' || sec === 'b')
        x.hits(sec, (m, len) =>
          sec === 'a'
            ? k.slide(m + 12, d * len, 0.24)
            : (k.choir(m, d * len, 0.12, 1, 1),
              k.choir(m + 4 - (has((m + 4 - 62) % 12, 1, 3, 6, 8, 10) ? 1 : 0), d * len, 0.05, 1)),
        );
      if (sec === 's')
        x.solo(
          'fiddle',
          66,
          86,
          0.5,
          0.1,
          MAJ.map((q) => q + 2),
        );
    },
  },
  // the mall plays the metal band's tune, very politely
  mall: {
    bpm: 112,
    g: 1.5,
    ch: { a: 'Cmaj9 Am9 Dm9 G13 Em7 A7b9 Dm9 G13', b: 'Fmaj9 Fm6 Em7 A7b9 Dm9 G13 Cmaj9 Cmaj9' },
    form: 'aabaabbo',
    t: {
      a: tune(
        '0.7.4 4.6.4 8.4.8|0.5.4 4.6.4 8.7.8|0.8.6 6.7.2 8.5.8|0.6.4 4.5.4 8.4.8|0.7.4 4.6.4 8.4.8|0.5.4 4.6.4 8.8.8|0.9.6 6.8.2 8.7.8|0.6.4 4.5.4 8.4.8',
        60,
        MAJ,
      ),
      b: tune('0.9.6 6.10.2 8.9.8|0.8.12|0.7.6 6.8.2 8.6.8|0.5.12|0.8.6 6.9.2 8.8.8|0.6.4 4.7.4 8.8.8|0.7.14|', 60, MAJ),
    },
    play(x) {
      const { s, k, c, sec, d } = x;
      if (has(s, 0, 6, 8, 14)) k.upright(near((c.r + (has(s, 6, 8) ? 7 : 0)) % 12, 40), d * 2.6, s % 8 ? 0.2 : 0.32);
      if (has(s, 0, 3, 6, 10, 13)) k.rim(0.06);
      if (s % 2 === 0) k.shaker(s % 4 ? 0.02 : 0.035);
      if (has(s, 0, 3, 7, 10, 14)) for (const m of voice(c, 60)) k.gtr(m, 0.06, 0.5, 1700);
      if (s === 0) for (const m of voice(c, 64)) k.strings(m, d * 16, 0.022);
      if (has(sec, 'a', 'b'))
        x.hits(sec, (m, len) => (sec === 'a' ? k.vib(m + 12, d * len * 1.5, 0.13) : k.flute(m + 12, d * len, 0.07)));
    },
  },
};
export const SETS = [
  [],
  ['redclay', 'macon', 'skillet'],
  ['bop', 'river', 'moss'],
  ['twelve', 'jam', 'juke'],
  ['dungeon', 'port', 'bayslow'],
  ['sunday', 'shoutchurch', 'carry'],
  ['ring', 'marsh', 'landing'],
  ['jangle', 'beach', 'broughton'],
  ['sludge', 'tide', 'gator'],
  ['cumbia', 'vals', 'playa'],
  ['neon', 'haint', 'causeway'],
  ['ogeechee', 'darien', 'tailgate'],
];

export const TITLES = {
  redclay: 'Red Clay Strut',
  macon: 'Macon by Midnight',
  bop: 'Bop on Broughton',
  river: 'River Street Waltz',
  twelve: 'Twelve Bars to Tybee',
  jam: 'Peach Jam',
  dungeon: 'Basement on Bull',
  port: 'Crane Lights',
  sunday: 'Sunday on Abercorn',
  shoutchurch: 'Get On Up and Shout',
  ring: 'Praise House Ring',
  marsh: 'Marsh Hen Morning',
  jangle: 'Starland Summer',
  beach: 'South End Sand',
  sludge: 'Low Country Low',
  tide: 'Mud at Low Tide',
  cumbia: 'Cumbia de la Norwood',
  vals: 'Vals del Jalapeño',
  skillet: 'Skillet Hot',
  moss: 'Moss and Moonlight',
  juke: 'Juke on Jefferson',
  bayslow: 'Bay Street Slow',
  carry: 'Carry Me Over the Bridge',
  landing: 'Pull for the Landing',
  broughton: 'Broughton at Two',
  gator: 'Gator Hymn',
  playa: 'La Playa de Tybee',
  neon: 'Neon on Victory',
  haint: 'Haint Blue',
  darien: 'Two Lanes to Darien',
  causeway: 'Causeway, 2 AM',
  ogeechee: 'Ogeechee Road Breakdown',
  tailgate: 'Tailgate Moon',
};

// ---------------------------------------------------------------- the band
export function band(A, dest) {
  const SR = A.sampleRate,
    hz = (m) => 440 * 2 ** ((m - 69) / 12),
    G = (v = 1) => {
      const g = A.createGain();
      g.gain.value = v;
      return g;
    },
    F = (type, f, q = 0.7, g = 0) => {
      const b = A.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      b.gain.value = g;
      return b;
    },
    curve = (k) => {
      const c = new Float32Array(513);
      for (let i = 0; i < 513; i++) c[i] = Math.tanh((i / 256 - 1) * k);
      return c;
    };
  const nz = A.createBuffer(1, SR * 2, SR);
  {
    const a = nz.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  }
  // master: glue, a small room and an echo
  const mix = G(1),
    glue = A.createDynamicsCompressor(),
    rev = A.createConvolver(),
    rin = G(1),
    dl = A.createDelay(1.5),
    fb = G(0.3),
    din = G(1);
  glue.threshold.value = -16;
  glue.ratio.value = 2.6;
  glue.attack.value = 0.012;
  glue.release.value = 0.18;
  {
    const n = floor(SR * 1.7),
      b = A.createBuffer(2, n, SR);
    for (const c of [0, 1]) {
      const a = b.getChannelData(c);
      // three bands that die at their own rates, the way a wooden hall loses its top first
      let l1 = 0,
        l2 = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR,
          w = Math.random() * 2 - 1;
        l1 += (w - l1) * 0.07;
        l2 += (w - l2) * 0.42;
        const grow = min(1, t / 0.018),
          tail = 1 - i / n;
        a[i] =
          grow *
          tail *
          (l1 * 2.1 * Math.exp(-t * 3.4) + (l2 - l1) * 1.05 * Math.exp(-t * 5.2) + (w - l2) * 0.34 * Math.exp(-t * 11));
      }
      // the first few walls the sound meets, different for each ear
      for (const [t, g] of c
        ? [
            [0.013, 0.5],
            [0.029, -0.38],
            [0.047, 0.27],
          ]
        : [
            [0.017, 0.5],
            [0.024, -0.4],
            [0.053, 0.26],
          ])
        a[floor(SR * t)] += g * 3;
    }
    rev.buffer = b;
  }
  dl.delayTime.value = 0.34;
  // out through a tape machine: a little weight below, a little air on top, and peaks that round off instead of clipping
  const tape = A.createWaveShaper(),
    low = F('lowshelf', 95, 0.7, 1.6),
    mud = F('peaking', 310, 0.8, -1.8),
    air = F('highshelf', 9000, 0.7, 2.2);
  tape.curve = curve(1.25);
  tape.oversample = '2x';
  mix
    .connect(low)
    .connect(mud)
    .connect(air)
    .connect(glue)
    .connect(G(0.92))
    .connect(tape)
    .connect(G(0.86 / Math.tanh(1.25)))
    .connect(dest);
  rin.connect(rev).connect(mix);
  din.connect(dl).connect(F('lowpass', 2600)).connect(fb).connect(dl);
  fb.connect(mix);
  // channels, made when first played: [level, pan, room, echo, effect]
  const CH = {
      kick: [1, 0, 0.02, 0],
      snare: [0.9, 0.05, 0.12, 0],
      hat: [0.8, 0.3, 0.02, 0],
      ride: [0.8, -0.3, 0.06, 0],
      perc: [1, -0.25, 0.12, 0],
      hands: [1, 0.12, 0.2, 0],
      tom: [1, -0.15, 0.12, 0],
      bass: [0.8, 0, 0, 0],
      sub: [0.95, 0, 0, 0],
      upright: [0.9, -0.05, 0.05, 0],
      gtr: [1, 0.25, 0.1, 0.03],
      wah: [1, -0.35, 0.05, 0.08, 'wah'],
      dist: [1, 0, 0.05, 0],
      lead: [1, 0, 0.16, 0.2],
      piano: [1, -0.2, 0.12, 0],
      ep: [1, 0.18, 0.14, 0.1, 'trem'],
      organ: [1, -0.22, 0.18, 0, 'leslie'],
      strings: [1, 0.05, 0.4, 0],
      choir: [1, 0, 0.34, 0.04],
      brass: [1, 0.2, 0.16, 0.02],
      horn: [1, -0.08, 0.2, 0.05],
      reed: [1, 0.15, 0.1, 0.04],
      pad: [1, 0, 0.45, 0.06],
      syn: [1, 0, 0.18, 0.22],
      fiddle: [1, -0.12, 0.2, 0.02],
      vib: [1, 0.2, 0.28, 0.12, 'trem'],
    },
    chans = {};
  const lfo = (f, depth, to) => {
    const o = A.createOscillator(),
      g = G(depth);
    o.frequency.value = f;
    o.connect(g).connect(to);
    o.start();
  };
  const chan = (n, p = 0) => {
    const id = n + p;
    if (chans[id]) return chans[id];
    const [l, pan, r, e, fx] = CH[n],
      i = G(1),
      o = G(l),
      P = A.createStereoPanner();
    P.pan.value = max(-1, min(1, pan + p));
    let q = i;
    if (fx === 'trem') lfo(5, 0.16, o.gain);
    if (fx === 'leslie') {
      lfo(6.4, 0.14, o.gain);
      lfo(6.4, 0.2, P.pan);
    }
    if (fx === 'wah') {
      const f = F('bandpass', 1100, 3.5);
      lfo(1.7, 600, f.frequency);
      q = q.connect(f);
    }
    if (n === 'dist' || n === 'lead') {
      const w = A.createWaveShaper(),
        pre = G(n === 'dist' ? 5 : 7);
      w.curve = curve(n === 'dist' ? 2.6 : 2);
      w.oversample = '2x';
      q = q
        .connect(F('highpass', 70))
        .connect(pre)
        .connect(w)
        .connect(F('peaking', 700, 0.9, -4))
        .connect(F('lowpass', n === 'dist' ? 3600 : 4400, 0.9))
        .connect(G(n === 'dist' ? 0.2 : 0.17));
    }
    // wood: the hollow of a guitar's body and an upright's
    if (n === 'gtr')
      q = q
        .connect(F('peaking', 118, 2.2, 3.5))
        .connect(F('peaking', 228, 1.8, 2.5))
        .connect(F('peaking', 2900, 1, 2));
    if (n === 'upright') q = q.connect(F('peaking', 98, 1.6, 3)).connect(F('peaking', 820, 1, 2));
    q.connect(o).connect(P).connect(mix);
    if (r) P.connect(G(r)).connect(rin);
    if (e) P.connect(G(e)).connect(din);
    return (chans[id] = i);
  };
  // plucked strings and piano strings come from small tables, one every three notes
  const tab = new Map();
  const ks = (m, br) => {
    const r = round(m / 3) * 3,
      id = r + '/' + br;
    if (!tab.has(id)) {
      const n = max(2, round(SR / hz(r))),
        L = floor(SR * 2.2),
        b = A.createBuffer(1, L, SR),
        x = b.getChannelData(0),
        y = new Float32Array(n);
      let l = 0;
      for (let i = 0; i < n; i++) y[i] = l += (Math.random() * 2 - 1 - l) * br;
      let s = 0;
      for (let i = 0; i < n; i++) s += y[i] / n;
      let pk = 0;
      for (let i = 0; i < n; i++) pk = max(pk, abs((y[i] -= s)));
      const loss = 0.9985 - 0.004 * max(0, (r - 50) / 50);
      for (let i = 0, k = 0; i < L; i++) {
        const q = (k + 1) % n;
        x[i] = y[k] / pk;
        y[k] = loss * (0.5 * y[k] + 0.5 * y[q]);
        k = q;
      }
      b.f = SR / (n + 0.5);
      tab.set(id, b);
    }
    return tab.get(id);
  };
  const pno = (m) => {
    const r = round(m / 3) * 3,
      id = 'p' + r;
    if (!tab.has(id)) {
      const L = floor(SR * 2.4),
        b = A.createBuffer(1, L, SR),
        x = b.getChannelData(0),
        f = hz(r);
      for (let h = 1; h < 11 && f * h < 9000; h++) {
        const w = (2 * PI * f * h * Math.sqrt(1 + 0.0004 * h * h)) / SR,
          a = 0.6 / h ** 1.25,
          dc = (1.2 + h * 0.9 + r / 60) / SR;
        for (let i = 0; i < L; i++) x[i] += a * Math.exp(-i * dc) * (sin(w * i) + 0.5 * sin(w * 1.0008 * i + h));
      }
      for (let i = 0; i < 500; i++) x[i] *= i / 500 + (1 - i / 500) * 0.4;
      b.f = f;
      tab.set(id, b);
    }
    return tab.get(id);
  };
  let T = 0; // time of the step being played
  const buf = (b, m, v, len, to, f, at = T, bend = 0) => {
    const s = A.createBufferSource(),
      g = G(0),
      r = hz(m) / b.f;
    s.buffer = b;
    s.playbackRate.setValueAtTime(r * 2 ** (bend / 12), at);
    if (bend) s.playbackRate.exponentialRampToValueAtTime(r, at + 0.11);
    g.gain.setValueAtTime(v, at);
    g.gain.setValueAtTime(v, at + len * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0005, at + len + 0.12);
    (f ? s.connect(f) : s).connect(g).connect(to);
    s.start(at);
    s.stop(at + len + 0.15);
    return s;
  };
  const env = (at, a, d, v, r = 0.06, sus = 1) => {
      const g = G(0),
        e = g.gain;
      e.setValueAtTime(0, at);
      e.linearRampToValueAtTime(v, at + a);
      e.linearRampToValueAtTime(v * sus, at + max(a + 0.01, d));
      e.linearRampToValueAtTime(0, at + max(a + 0.01, d) + r);
      return g;
    },
    osc = (type, f, at, end, to, det = 0) => {
      const o = A.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f, at);
      o.detune.value = det;
      o.connect(to);
      o.start(at);
      o.stop(end);
      return o;
    },
    vibr = (f, depth, at, d, os) => {
      const g = G(0);
      g.gain.setValueAtTime(0, at + min(0.18, d * 0.4));
      g.gain.linearRampToValueAtTime(depth, at + max(0.3, d * 0.7));
      osc('sine', f, at, at + d + 0.2, g);
      for (const o of os) g.connect(o.detune);
    },
    noise = (d, v, type, f, q, to, at = T, a = 0.001) => {
      const s = A.createBufferSource(),
        g = G(0),
        b = F(type, f, q);
      s.buffer = nz;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(v, at + a);
      g.gain.exponentialRampToValueAtTime(0.0005, at + a + d);
      s.connect(b).connect(g).connect(to);
      s.start(at, Math.random() * 1.6, d + a + 0.05);
    },
    thud = (f, f2, d, v, to, type = 'sine') => {
      const g = G(0),
        o = osc(type, f, T, T + d + 0.05, g);
      o.frequency.exponentialRampToValueAtTime(f2, T + d * 0.45);
      g.gain.setValueAtTime(v, T);
      g.gain.exponentialRampToValueAtTime(0.0005, T + d);
      g.connect(to);
    };
  const hornlike = (m, d, v, to, o) => {
    const f = hz(m),
      g = env(T, o.a, d * 0.92, v, 0.07, 0.8),
      lp = F('lowpass', 400, o.q || 1),
      end = T + d + 0.2;
    lp.frequency.setValueAtTime(f * 1.2, T);
    lp.frequency.linearRampToValueAtTime(min(9000, f * o.b), T + o.a * 1.6);
    lp.frequency.linearRampToValueAtTime(min(8000, f * o.b * 0.6), T + d + 0.05);
    const os = [osc(o.w, f, T, end, lp, -4), osc(o.w2 || o.w, f, T, end, lp, 5)];
    for (const q of os) {
      q.detune.setValueAtTime(-(o.scoop || 40), T);
      q.detune.linearRampToValueAtTime(q === os[0] ? -4 : 5, T + 0.05);
    }
    vibr(5.2, o.vib || 10, T, d, os);
    if (o.breath) noise(d * 0.8, v * o.breath, 'bandpass', f * 2, 1, to, T, 0.02);
    let q = lp;
    for (const [a, b, c] of o.fm || []) q = q.connect(F('peaking', a, b, c));
    q.connect(g).connect(to);
  };
  const K = {
    kick(v) {
      const q = 0.97 + Math.random() * 0.06;
      thud(168 * q, 47 * q, 0.3, v, chan('kick'));
      thud(78, 44, 0.14, v * 0.35, chan('kick'), 'triangle');
      noise(0.009, v * 0.34, 'bandpass', 2800, 0.8, chan('kick'));
    },
    snare(v) {
      const q = 0.97 + Math.random() * 0.06,
        c = chan('snare');
      noise(0.008, v * 0.7, 'bandpass', 3600, 0.7, c);
      noise(0.19, v * 0.62, 'highpass', 1900 * q, 0.6, c);
      noise(0.09, v * 0.5, 'bandpass', 900 * q, 0.9, c);
      thud(248 * q, 178 * q, 0.12, v * 0.62, c, 'triangle');
      thud(396 * q, 330 * q, 0.06, v * 0.2, c, 'triangle');
    },
    clap(v, o = 0) {
      for (const e of [0, 0.009, 0.02])
        noise(e > 0.015 ? 0.11 : 0.02, v, 'bandpass', 1250 + Math.random() * 300, 1.3, chan('hands'), T + o + e);
    },
    hat: (v, o = 0) => noise(0.035, v, 'highpass', 8200, 0.8, chan('hat'), T + o),
    ohat: (v) => noise(0.24, v, 'highpass', 7600, 0.8, chan('hat')),
    ride(v) {
      noise(0.3, v * 0.5, 'highpass', 7000, 1.5, chan('ride'));
      const g = G(0);
      g.gain.setValueAtTime(v * 0.12, T);
      g.gain.exponentialRampToValueAtTime(0.0004, T + 0.5);
      for (const f of [3140, 4310, 5920]) osc('square', f, T, T + 0.5, g);
      g.connect(F('highpass', 3000)).connect(chan('ride'));
    },
    crash: (v) => (noise(1.3, v, 'highpass', 4600, 0.6, chan('ride')), noise(0.5, v * 0.6, 'bandpass', 3000, 0.7, chan('ride'))),
    brush: (v) => noise(0.12, v, 'bandpass', 3200, 0.5, chan('snare'), T, 0.03),
    tom: (m, v) => thud(hz(m) * 1.5, hz(m) * 0.9, 0.34, v, chan('tom')),
    rim: (v) => (thud(1700, 1500, 0.03, v, chan('perc')), noise(0.02, v * 0.6, 'bandpass', 2500, 2, chan('perc'))),
    shaker: (v) => noise(0.05, v, 'bandpass', 6500, 0.9, chan('perc'), T, 0.015),
    tamb: (v) => (
      noise(0.09, v, 'highpass', 6800, 2, chan('hands')),
      noise(0.05, v * 0.6, 'bandpass', 9000, 6, chan('hands'), T + 0.02)
    ),
    cowbell(v) {
      const g = G(0);
      g.gain.setValueAtTime(v, T);
      g.gain.exponentialRampToValueAtTime(0.0005, T + 0.16);
      for (const f of [562, 845]) osc('square', f, T, T + 0.2, g);
      g.connect(F('bandpass', 1500, 1.2)).connect(chan('perc'));
    },
    conga: (m, v) => (thud(hz(m) * 1.12, hz(m), 0.2, v, chan('perc')), noise(0.012, v * 0.4, 'bandpass', 1800, 1, chan('perc'))),
    guiro(v, d) {
      const n = floor(d / 0.013);
      for (let i = 0; i < n; i++)
        noise(0.006, v * (0.5 + (0.5 * i) / n), 'bandpass', 3600 + i * 60, 2.5, chan('perc'), T + i * 0.013);
    },
    stick: (v) => (
      thud(210, 120, 0.09, v, chan('perc'), 'triangle'),
      noise(0.03, v * 0.5, 'bandpass', 900, 1.2, chan('perc')),
      noise(0.008, v * 0.35, 'highpass', 2500, 1, chan('perc'))
    ),
    stomp: (v) => (thud(95, 50, 0.16, v, chan('perc')), noise(0.05, v * 0.3, 'lowpass', 500, 0.7, chan('perc'))),
    crackle: (v) => noise(0.004, v, 'highpass', 3000, 1, chan('perc'), T + Math.random() * 0.1),
    wave: (d, v) => noise(d * 0.6, v, 'lowpass', 900, 0.5, chan('strings'), T, d * 0.4),
    bass(m, d, v) {
      const f = F('lowpass', 300, 2),
        g = env(T, 0.005, d, v, 0.05, 0.6),
        e = T + d + 0.1;
      f.frequency.setValueAtTime(1300, T);
      f.frequency.exponentialRampToValueAtTime(320, T + 0.16);
      osc('sawtooth', hz(m), T, e, f).connect(f);
      const t = G(1.3);
      osc('triangle', hz(m), T, e, t);
      t.connect(g);
      f.connect(G(0.55)).connect(g);
      g.connect(chan('bass'));
    },
    sub(m, d, v, sl) {
      const w = A.createWaveShaper(),
        g = G(0),
        o = osc('sine', hz(m) * 1.6, T, T + d + 0.1, w);
      w.curve = curve(2.2);
      o.frequency.exponentialRampToValueAtTime(hz(m), T + 0.03);
      if (sl) {
        o.frequency.setValueAtTime(hz(m), T + d * 0.5);
        o.frequency.exponentialRampToValueAtTime(hz(m + sl), T + d * 0.7);
      }
      g.gain.setValueAtTime(v, T);
      g.gain.setValueAtTime(v * 0.9, T + d * 0.5);
      g.gain.linearRampToValueAtTime(0, T + d + 0.05);
      w.connect(g).connect(chan('sub'));
    },
    upright(m, d, v) {
      buf(ks(m, 0.25), m, v * 0.8, d, chan('upright'), F('lowpass', 900));
      const g = env(T, 0.008, d * 0.8, v * 0.6, 0.08, 0.3);
      osc('triangle', hz(m), T, T + d + 0.1, g);
      g.connect(chan('upright'));
      noise(0.015, v * 0.12, 'bandpass', 1400, 1, chan('upright'));
    },
    gtr: (m, v, len, br = 2600, mute = 0, o = 0, p = 0) =>
      void buf(
        ks(m, br > 3500 ? 0.9 : br > 2000 ? 0.6 : 0.35),
        m,
        v * 1.2,
        mute ? min(len, 0.05 + 0.2 * (1 - mute)) : len,
        chan('gtr', p),
        F('lowpass', br * 1.4),
        T + o,
      ),
    slide(m, d, v) {
      const s = buf(ks(m, 0.7), m, v * 1.3, max(0.4, d), chan('gtr', -0.2), F('lowpass', 3400), T, -1.6);
      vibr(5.6, 22, T, max(0.4, d), [s]);
    },
    wah: (m, v) => void buf(ks(m, 0.9), m, v * 3, 0.1, chan('wah')),
    dist(m, d, v, p) {
      const g = env(T, 0.004, d, v, 0.04, 0.8),
        c = chan('dist', p);
      osc('sawtooth', hz(m), T, T + d + 0.08, g, p * 9);
      osc('sawtooth', hz(m), T, T + d + 0.08, g, -p * 5 + 3);
      g.connect(c);
    },
    lead(m, d, v, p) {
      const g = env(T, 0.01, d, v, 0.05, 0.75),
        e = T + d + 0.1,
        a = osc('sawtooth', hz(m), T, e, g),
        b = osc('triangle', hz(m), T, e, g, 4);
      for (const o of [a, b]) {
        o.detune.setValueAtTime(-90, T);
        o.detune.linearRampToValueAtTime(0, T + 0.05);
      }
      vibr(5.5, 24, T, d, [a, b]);
      g.connect(chan('lead', p));
    },
    piano(m, d, v) {
      buf(pno(m), m, v * 1.3, d, chan('piano'), F('lowpass', 1500 + v * 26000));
      // the felt and the key bed
      noise(0.018, v * 0.16, 'bandpass', 700 + m * 14, 1.1, chan('piano'));
    },
    ep(m, d, v) {
      const f = hz(m),
        g = G(0),
        mg = G(0),
        e = T + d + 0.5;
      g.gain.setValueAtTime(0, T);
      g.gain.linearRampToValueAtTime(v * 1.4, T + 0.006);
      g.gain.exponentialRampToValueAtTime(v * 0.4, T + d);
      g.gain.exponentialRampToValueAtTime(0.0004, e);
      mg.gain.setValueAtTime(f * 1.5, T);
      mg.gain.exponentialRampToValueAtTime(f * 0.12, T + 0.5);
      const c = osc('sine', f, T, e, g);
      osc('sine', f * 2, T, e, mg);
      mg.connect(c.frequency);
      const t = G(0);
      t.gain.setValueAtTime(v * 0.3, T);
      t.gain.exponentialRampToValueAtTime(0.0004, T + 0.12);
      osc('sine', f * 7, T, T + 0.15, t);
      t.connect(chan('ep'));
      g.connect(chan('ep'));
    },
    organ(m, d, v) {
      const g = env(T, 0.008, d, v, 0.05),
        e = T + d + 0.08;
      for (const [h, a] of [
        [0.5, 0.7],
        [1, 1],
        [1.5, 0.55],
        [2, 0.5],
        [3, 0.22],
        [4, 0.16],
      ]) {
        const q = G(a);
        osc('sine', hz(m) * h, T, e, q);
        q.connect(g);
      }
      noise(0.012, v * 0.4, 'bandpass', 2400, 1, chan('organ'));
      g.connect(chan('organ'));
    },
    strings(m, d, v) {
      const f = F('lowpass', 1900),
        g = env(T, min(0.5, d * 0.3), d, v, 0.5);
      const o = [osc('sawtooth', hz(m), T, T + d + 0.6, f, -7), osc('sawtooth', hz(m), T, T + d + 0.6, f, 6)];
      vibr(5, 7, T, d, o);
      f.connect(g).connect(chan('strings'));
    },
    // voices: a buzz through the shapes of a mouth, open (ah) or closed (oo)
    choir(m, d, v, open = 0, solo = 0) {
      const g = env(T, solo ? 0.05 : 0.09, d * 0.94, v, 0.12, 0.85),
        e = T + d + 0.25,
        src = G(1),
        os = (solo ? [-3, 4] : [-11, 0, 10]).map((q) => osc('sawtooth', hz(m), T, e, src, q));
      if (solo)
        for (const o of os) {
          o.detune.setValueAtTime(-130, T);
          o.detune.linearRampToValueAtTime(0, T + 0.09);
        }
      vibr(5.3, solo ? 20 : 13, T, d, os);
      for (const [f, q, a] of open
        ? [
            [680, 6, 1],
            [1150, 7, 0.6],
            [2600, 9, 0.22],
          ]
        : [
            [360, 5, 1.1],
            [800, 7, 0.4],
            [2400, 9, 0.08],
          ]) {
        const b = G(a * 2.2);
        src
          .connect(F('bandpass', f, q))
          .connect(b)
          .connect(g);
      }
      src.connect(F('lowpass', 300)).connect(G(0.5)).connect(g);
      g.connect(chan('choir'));
    },
    brass: (m, d, v, p = 0) => hornlike(m, d, v, chan('brass', p), { a: 0.03, b: 6, w: 'sawtooth', scoop: 60 }),
    trumpet: (m, d, v) =>
      hornlike(m, d, v, chan('horn', 0.25), { a: 0.025, b: 7, w: 'sawtooth', scoop: 35, vib: 14, fm: [[1300, 1.2, 7]] }),
    sax: (m, d, v) =>
      hornlike(m, d, v, chan('horn', -0.1), {
        a: 0.03,
        b: 5,
        w: 'sawtooth',
        w2: 'square',
        scoop: 90,
        vib: 18,
        breath: 0.12,
        fm: [
          [560, 1.5, 6],
          [1500, 2, 4],
        ],
      }),
    // a drum in a tiled room with the door slammed on it
    gated(v) {
      const g = G(0),
        c = chan('snare');
      noise(0.05, v * 0.7, 'highpass', 1700, 0.7, c);
      thud(210, 150, 0.14, v * 0.7, c, 'triangle');
      const s = A.createBufferSource();
      s.buffer = nz;
      g.gain.setValueAtTime(v * 0.34, T);
      g.gain.setValueAtTime(v * 0.26, T + 0.19);
      g.gain.linearRampToValueAtTime(0, T + 0.23);
      s.connect(F('bandpass', 1500, 0.4))
        .connect(g)
        .connect(c);
      s.start(T, Math.random(), 0.3);
    },
    // two saws and a filter that opens and shuts
    syn(m, d, v, br, p = 0) {
      const f = F('lowpass', br, 3),
        g = env(T, 0.006, d, v, 0.09, 0.7),
        e = T + d + 0.12;
      f.frequency.setValueAtTime(min(9000, br * 1.6), T);
      f.frequency.exponentialRampToValueAtTime(max(200, br * 0.45), T + max(0.1, d));
      const o = [osc('sawtooth', hz(m), T, e, f, -8), osc('sawtooth', hz(m), T, e, f, 8)];
      if (d > 0.5) vibr(5, 9, T, d, o);
      f.connect(g).connect(chan('syn', p));
    },
    pad(m, d, v) {
      const f = F('lowpass', 500, 1),
        g = env(T, min(0.7, d * 0.3), d, v, 0.8),
        e = T + d + 0.9;
      f.frequency.setValueAtTime(420, T);
      f.frequency.linearRampToValueAtTime(1700, T + d * 0.6);
      f.frequency.linearRampToValueAtTime(600, T + d);
      for (const q of [-12, 0, 11]) osc('sawtooth', hz(m), T, e, f, q);
      f.connect(g).connect(chan('pad'));
    },
    fiddle: (m, d, v) =>
      hornlike(m, d, v, chan('fiddle'), {
        a: 0.035,
        b: 9,
        w: 'sawtooth',
        scoop: 45,
        vib: 20,
        fm: [
          [480, 2, 5],
          [1300, 1.6, 3],
          [2900, 1.4, 6],
        ],
      }),
    flute: (m, d, v) =>
      hornlike(m, d, v * 1.6, chan('horn', 0.1), { a: 0.06, b: 3, w: 'triangle', scoop: 25, vib: 12, breath: 0.1 }),
    reed(m, d, v) {
      const f = F('lowpass', 3800),
        g = env(T, 0.02, d, v * 0.8, 0.05, 0.9),
        e = T + d + 0.08;
      osc('sawtooth', hz(m), T, e, f, -9);
      osc('square', hz(m), T, e, f, 8);
      f.connect(F('peaking', 1700, 1, 5))
        .connect(F('highpass', 220))
        .connect(g)
        .connect(chan('reed'));
    },
    vib(m, d, v) {
      const g = G(0),
        e = T + d + 1.1;
      g.gain.setValueAtTime(0, T);
      g.gain.linearRampToValueAtTime(v, T + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0004, e);
      osc('sine', hz(m), T, e, g);
      const t = G(0);
      t.gain.setValueAtTime(v * 0.35, T);
      t.gain.exponentialRampToValueAtTime(0.0004, T + 0.25);
      osc('sine', hz(m) * 3.98, T, T + 0.3, t);
      t.connect(chan('vib'));
      g.connect(chan('vib'));
    },
  };
  {
    // milliseconds behind the beat, and how far each stroke wanders
    const LAY = {
      kick: [0, 2],
      snare: [5, 3],
      gated: [3, 1],
      clap: [4, 5],
      hat: [-3, 3],
      ohat: [-2, 3],
      ride: [-2, 4],
      brush: [5, 6],
      rim: [3, 3],
      shaker: [-4, 5],
      tamb: [2, 6],
      bass: [4, 3],
      sub: [2, 1],
      upright: [6, 5],
      piano: [2, 7],
      ep: [3, 6],
      organ: [4, 5],
      sax: [12, 10],
      trumpet: [9, 9],
      brass: [6, 5],
      slide: [10, 10],
      fiddle: [8, 9],
      choir: [8, 10],
      conga: [1, 5],
      stick: [0, 5],
      stomp: [0, 5],
    };
    for (const n in LAY) {
      const f = K[n],
        [a, b] = LAY[n];
      K[n] = (...q) => {
        const t = T;
        T = max(A.currentTime, t + (a + (Math.random() - 0.5) * 2 * b) / 1000);
        f(...q);
        T = t;
      };
    }
  }
  // ---------------------------------------------------------------- playing a song
  let onNext = null;
  let S = null,
    id = null,
    set = null,
    si = 0,
    P = 0,
    I = 0,
    memo = {};
  const rand = (a) => {
    const s = sin(a * 127.1 + 311.7) * 43758.5453;
    return s - floor(s);
  };
  const open = (name) => {
    id = name;
    const q = SONGS[name];
    if (!q.map) {
      q.charts = {};
      for (const k in q.ch) q.charts[k] = chart(q.ch[k]);
      const f = Object.keys(q.ch)[0];
      q.map = [];
      for (const k of q.form) {
        const C = q.charts[k] || q.charts[f].slice(0, 4);
        C.forEach((c, n) => q.map.push([k, c, n, C.length]));
      }
      q.map.forEach((m, i) => (m[4] = q.map[(i + 1) % q.map.length][1][0]));
    }
    S = q;
    I = 0;
    memo = { m: 0, up: 1 };
    dl.delayTime.value = min(1.4, (60 / (typeof q.bpm === 'function' ? q.bpm(0) : q.bpm)) * 0.75);
    mix.gain.value = q.g || 1;
  };
  const one = () => {
    const st = S.st || 16,
      bar = floor(I / st),
      s = I % st;
    if (bar >= S.map.length) {
      const was = id;
      if (set) open(set[(si = (si + 1) % set.length)]);
      onNext?.(was, id, P);
      I = 0;
      P += 0.9;
      return;
    }
    const bpm = typeof S.bpm === 'function' ? S.bpm(bar) : S.bpm,
      beat = 60 / bpm,
      d0 = st === 16 ? beat / 4 : st === 12 && !S.sx ? beat / 3 : beat / 2,
      sw = S.sw || 0,
      [sec, cs, n, L, nx] = S.map[bar],
      c = cs[floor((s / st) * cs.length)];
    T = P + Math.random() * 0.004;
    const x = {
      s,
      bar,
      n,
      L,
      sec,
      c,
      d: d0,
      k: K,
      last: n === L - 1,
      next: s < st / 2 && cs[1] ? cs[1] : nx,
      r: (i) => rand(I * 7.3 + i * 13.7),
      hits(t, fn) {
        const u = S.t[t],
          h = u && u[n % u.length][s];
        if (!h) return;
        // a long note a half step above the chord settles onto it
        let m = h[0];
        const pcs = c.q.map((i) => (c.r + i) % 12);
        if (m > 54 && h[1] >= st / 5 && !pcs.includes(m % 12) && pcs.includes((m + 11) % 12)) m--;
        fn(m, h[1]);
      },
      walk(b, lo) {
        const r = near(c.r, lo);
        if (b === 3) return near(x.next.r, lo) + (rand(bar) > 0.5 ? 1 : -1);
        return r + [0, c.q[1], c.q[2], 0][b] - (b && r > lo + 4 ? 12 : 0);
      },
      // an improvised line: steps through the scale, lands on chord notes, leaves room to breathe
      solo(v, lo, hi, busy, vol, sc) {
        const ph = floor(bar / 2);
        if (rand(ph * 3 + 1) < 0.12 && s > st / 2) return;
        if (x.r(1) > busy) return;
        const pcs = c.q.map((i) => (c.r + i) % 12),
          on = s % (st === 6 ? 2 : 4) === 0,
          ok = sc ? sc.map((q) => q % 12) : on ? pcs : [...pcs, ...(c.q[1] === 3 ? DOR : MIX).map((i) => (c.r + i) % 12)];
        let m = memo.m || round((lo + hi) / 2);
        if (m > hi - 3) memo.up = -1;
        if (m < lo + 3) memo.up = 1;
        if (x.r(2) < 0.22) memo.up *= -1;
        m += memo.up * (x.r(3) < 0.2 ? 4 : 1);
        for (let i = 0; i < 6 && !ok.includes(((m % 12) + 12) % 12); i++) m += memo.up;
        memo.m = m;
        const len = x.r(4) < 0.25 ? 3 : 1.05;
        v === 'slide' ? K.slide(m, d0 * len, vol) : K[v](m, d0 * len, vol);
      },
    };
    S.play(x);
    P += d0 * (sw ? (s % 2 ? 1 - sw : 1 + sw) : 1);
    I++;
  };
  return {
    // names of the songs to play in turn; the first starts part of the way through, as radios do
    tune(list, cold) {
      set = list;
      si = floor(Math.random() * list.length);
      open(list[si]);
      P = 0;
      if (!cold) {
        const b = S.map.map((m, i) => (m[2] === 0 && i < S.map.length * 0.7 ? i : -1)).filter((i) => i >= 0);
        I = b[floor(Math.random() * b.length)] * (S.st || 16);
      }
    },
    stop() {
      S = null;
    },
    set next(f) {
      onNext = f;
    },
    get song() {
      return S && id;
    },
    run(until) {
      if (!S) return;
      if (P < A.currentTime - 0.3 || !P) P = A.currentTime + 0.06;
      for (let i = 0; i < 400 && P < until; i++) one();
    },
  };
}
export const songs = Object.keys(SONGS);

// The car's GPS: turns a route into spoken and drawn directions, keeps you on it, and finds places to go.
import { LEVEL } from './sound.js';
const { abs, atan2, hypot, round, PI, min, max, floor, sin, cos } = Math,
  $ = (i) => document.getElementById(i);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const wrap = (a) => atan2(sin(a), cos(a));

// ---------------------------------------------------------------- shortest way through the streets
export function router(D) {
  const N = D.all || D.net,
    adj = N.n.map(() => []);
  N.e.forEach((e, i) => {
    if (e.s && !e.k) return;
    adj[e.a].push(i);
    adj[e.b].push(i);
  });
  const cut = (e, a, b) => {
    const o = [],
      s = min(a, b),
      t = max(a, b);
    o.push(D.along(e, s).slice(0, 2));
    e.p.forEach((p, i) => {
      if (e.c[i] > s + 0.5 && e.c[i] < t - 0.5) o.push(p);
    });
    o.push(D.along(e, t).slice(0, 2));
    return a > b ? o.reverse() : o;
  };
  const d = new Float64Array(N.n.length),
    pe = new Int32Array(N.n.length),
    pn = new Int32Array(N.n.length),
    seen = new Int32Array(N.n.length);
  let run = 0;
  // d is seconds at the wheel, metres on foot
  return (u0, v0, u1, v1, driving, head) => {
    const A = D.nearest(u0, v0, 600, 0),
      Z = D.nearest(u1, v1, 600, 0) || D.nearest(u1, v1, 2500, 0);
    if (!A || !Z) return null;
    const ow = (e) => driving && e.o,
      sp = (e) => (driving ? e.v || (e.k === 2 ? 11 : 8) : 1),
      bad = (e) => !driving && e.hc >= 10;
    const one = (e, a, b) => ({ p: cut(e, a, b), len: abs(a - b), legs: [{ e, a, b }] });
    if (
      A.e === Z.e &&
      (!ow(A.e) || Z.s >= A.s) &&
      !(head && !A.e.o && abs(Z.s - A.s) > 1 && (Z.s > A.s ? 1 : -1) * (A.t[0] * head[0] + A.t[1] * head[1]) < -0.5)
    )
      return one(A.e, A.s, Z.s);
    run++;
    const H = [],
      push = (c, n) => {
        let i = H.length;
        H.push([c, n]);
        while (i) {
          const p = (i - 1) >> 1;
          if (H[p][0] <= c) break;
          H[i] = H[p];
          i = p;
        }
        H[i] = [c, n];
      },
      pop = () => {
        const t = H[0],
          l = H.pop();
        if (H.length) {
          let i = 0;
          for (;;) {
            let k = i * 2 + 1;
            if (k >= H.length) break;
            if (k + 1 < H.length && H[k + 1][0] < H[k][0]) k++;
            if (H[k][0] >= l[0]) break;
            H[i] = H[k];
            i = k;
          }
          H[i] = l;
        }
        return t;
      };
    const D2 = new Map(),
      get = (n) => D2.get(n) ?? 1e18,
      set = (n, c, e, f) => {
        if (c < get(n)) {
          D2.set(n, c);
          pe[n] = e;
          pn[n] = f;
          push(c, n);
        }
      },
      ia = N.e.indexOf(A.e),
      dir = head ? A.t[0] * head[0] + A.t[1] * head[1] : 0;
    if (!ow(A.e)) set(A.e.a, A.s / sp(A.e) + (driving && dir > 0.3 ? 110 : 0), ia, -1);
    set(A.e.b, (A.e.len - A.s) / sp(A.e) + (driving && dir < -0.3 && !A.e.o ? 110 : 0), ia, -1);
    let done = 0;
    const goal = [Z.e.a, Z.e.b];
    while (H.length) {
      const [c, n] = pop();
      if (seen[n] === run || c > get(n)) continue;
      seen[n] = run;
      if (goal.includes(n) && ++done === 2) break;
      const from = N.e[pe[n]];
      for (const i of adj[n]) {
        const e = N.e[i],
          fw = e.a === n;
        if ((!fw && ow(e)) || bad(e)) continue;
        const m = fw ? e.b : e.a;
        if (D.shut?.has(m)) continue;
        if (seen[m] === run) continue;
        let t = e.len / sp(e);
        if (driving) {
          if (e !== from) {
            const q = from.b === n ? D.along(from, from.len - 0.1) : D.along(from, 0.1),
              w = fw ? D.along(e, 0.1) : D.along(e, e.len - 0.1),
              s1 = from.b === n ? 1 : -1,
              s2 = fw ? 1 : -1,
              dot = (q[2] * w[2] + q[3] * w[3]) * s1 * s2,
              crs = (q[2] * w[3] - q[3] * w[2]) * s1 * s2;
            t += dot < -0.8 ? 40 : dot < 0.6 ? (crs > 0 ? 7 : 4) : 0;
          } else t += 60;
          if (e.k <= 1 && e.s) t *= 1.15;
        }
        set(m, c + t, i, n);
      }
    }
    const ca = get(Z.e.a) + Z.s / sp(Z.e),
      cb = ow(Z.e) ? (get(Z.e.a) > 1e17 ? 1e18 : 1e18) : get(Z.e.b) + (Z.e.len - Z.s) / sp(Z.e);
    // no way onto that very street: the closest corner that can be reached will do
    let nr = -1;
    if (min(ca, cb) > 1e17) {
      let b = 2600;
      for (const [k] of D2) {
        const q = seen[k] === run && pn[k] >= 0 ? hypot(N.n[k][0] - Z.q[0], N.n[k][1] - Z.q[1]) : 1e9;
        if (q < b) {
          b = q;
          nr = k;
        }
      }
      if (nr < 0) return null;
    }
    const legs = nr >= 0 ? [] : [ca <= cb ? { e: Z.e, a: 0, b: Z.s } : { e: Z.e, a: Z.e.len, b: Z.s }];
    let n = nr >= 0 ? nr : ca <= cb ? Z.e.a : Z.e.b;
    for (let g = 0; g < 4000; g++) {
      const e = N.e[pe[n]],
        f = pn[n],
        to = e.b === n ? e.len : 0;
      if (f < 0) {
        legs.push({ e, a: A.s, b: to });
        break;
      }
      legs.push({ e, a: e.len - to, b: to });
      n = f;
    }
    legs.reverse();
    const p = [];
    let len = 0;
    for (const l of legs) {
      len += abs(l.a - l.b);
      p.push(...cut(l.e, l.a, l.b));
    }
    return { p, len, legs, time: nr >= 0 ? get(nr) : min(ca, cb) };
  };
}

// ---------------------------------------------------------------- what to say at each corner
const short = (n) =>
  n
    .replace(/^(West|East|North|South) (?=\w+ (Street|Avenue|Lane|Drive|Road|Boulevard))/, '$1 ')
    .replace('Jim Gillis Historic Savannah Parkway', 'Veterans Parkway')
    .replace('William F. Lynes Parkway', 'I-516');
const same = (n) =>
  short(n)
    .toLowerCase()
    .replace(/^(west|east|north|south) /, '')
    .replace(/[^a-z0-9]/g, '');
export function turns(D, R) {
  const o = [],
    L = R.legs,
    deg = new Map(),
    N = D.all || D.net;
  let s = 0;
  const hd = (l, end) => {
    const e = l.e,
      f = l.b >= l.a ? 1 : -1,
      q = D.along(
        e,
        end
          ? f > 0
            ? max(0, e.len - min(9, e.len * 0.5))
            : min(9, e.len * 0.5)
          : f > 0
            ? min(9, e.len * 0.5)
            : max(0, e.len - min(9, e.len * 0.5)),
      );
    return atan2(q[3] * f, q[2] * f);
  };
  const opts = (n) => {
    if (!deg.has(n)) {
      let c = 0;
      for (const e of D.J ? D.at(n) : []) c++;
      deg.set(n, c);
    }
    return deg.get(n);
  };
  for (let i = 0; i < L.length - 1; i++) {
    s += abs(L[i].a - L[i].b);
    const a = L[i],
      b = L[i + 1],
      e0 = a.e,
      e1 = b.e,
      t = wrap(hd(b, 0) - hd(a, 1)),
      d = (t * 180) / PI,
      n0 = e0.n,
      n1 = e1.n,
      link = (e) => (e.hc >= 10 && e.hc % 2 === 1) || e.hc === 9 || e.hc === 7 || e.hc === 5;
    let to = n1;
    if (!to || link(e1)) {
      for (let k = i + 1; k < min(L.length, i + 9); k++)
        if (L[k].e.n && !link(L[k].e)) {
          to = L[k].e.n;
          break;
        }
    }
    to = to ? short(to) : '';
    const node = b.b >= b.a ? e1.a : e1.b,
      many = opts(node) > 2,
      last = o[o.length - 1];
    let k = null,
      w = '';
    const side = d > 0 ? 'left' : 'right',
      on = to ? ' onto ' + to : '';
    if (abs(d) > 158) {
      k = 'u';
      w = 'Make a U-turn' + (to ? ' on ' + to : '');
    } else if (link(e1) && !link(e0) && e1.hc >= 11) {
      k = d > 0 ? 'rl' : 'rr';
      w = 'Take the ramp' + (to ? ' for ' + to : '');
    } else if (link(e0) && e1.hc >= 10 && !link(e1)) {
      k = 'm';
      w = 'Merge' + on;
    } else if (abs(d) < 24) {
      if (n0 !== n1 && n1 && many && !link(e0) && same(n0) !== same(n1) && short(n0 || '') !== short(n1)) {
        k = 's';
        w = 'Continue onto ' + short(n1);
      }
    } else if (n1 && n0 && (same(n0) === same(n1) || short(n0) === short(n1)) && !link(e0) && !link(e1)) {
      // the road itself bends: only worth saying at a real corner
      if (many && abs(d) > 62) {
        k = d > 0 ? 'l' : 'r';
        w = `Turn ${side} to stay on ${short(n1)}`;
      }
    } else if (many || (abs(d) > 55 && same(n0) !== same(n1))) {
      k = abs(d) < 48 ? (d > 0 ? 'sl' : 'sr') : d > 0 ? 'l' : 'r';
      w = (abs(d) < 48 ? `Keep ${side}` : `Turn ${side}`) + on;
    }
    if (k && last && s - last.s < 9 && (k === 'l' || k === 'r') && last.k === k && e1.hc !== 3) {
      last.w = `Make a U-turn${to ? ' onto ' + to : ''}`;
      last.k = 'u';
      continue;
    }
    if (k) o.push({ s, k, w, to });
  }
  o.push({ s: R.len, k: 'end', w: 'You have arrived', to: '' });
  return o;
}
const ICON = {
  l: 'M34 56V28H14M24 18 13 28l11 10',
  r: 'M22 56V28h20M32 18l11 10-11 10',
  sl: 'M34 56V38L18 20M18 34V19h15',
  sr: 'M22 56V38l16-18M38 34V19H23',
  s: 'M28 56V14M17 25 28 13l11 12',
  u: 'M40 56V26a11 11 0 0 0-22 0v16M9 33l9 10 9-10',
  rl: 'M36 56V40C36 30 22 30 20 14M11 24l8-11 11 8',
  rr: 'M20 56V40c0-10 14-10 16-26M26 21l11-8 8 11',
  m: 'M20 56c0-16 16-14 16-28V13M25 24l11-12 11 12',
  end: 'M28 54C16 38 13 32 13 25a15 15 0 0 1 30 0c0 7-3 13-15 29ZM28 19v12',
};
const icon = (k) =>
  `<svg viewBox="0 0 56 64" aria-hidden="true"><path d="${ICON[k]}" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const dist = (m) => {
    const f = m * 3.2808;
    return f < 950 ? `${max(50, round(f / 50) * 50)} ft` : `${(m / 1609.34).toFixed(m < 16000 ? 1 : 0)} mi`;
  },
  far = (m) => {
    const f = m * 3.2808;
    return f < 950
      ? `${max(50, round(f / 50) * 50)} feet`
      : m < 560
        ? 'a quarter mile'
        : m < 950
          ? 'half a mile'
          : `${(m / 1609.34).toFixed(1).replace('.0', '')} miles`;
  };

export function gps({ D, P, st, PLAY, snd, hh }) {
  const el = $('nav'),
    S = { on: null, T: null, i: 0, off: 0, said: {}, voice: true };
  try {
    S.voice = localStorage.getItem('gps-voice') !== '0';
  } catch {}
  let vc = null,
    t = 0,
    cum = null,
    seg = 0,
    html = '';
  let last = '',
    lastT = 0;
  const say = (w) => {
    const now = performance.now();
    if (w === last && now - lastT < 15000) return; // rerouting must not repeat itself
    last = w;
    lastT = now;
    if (!S.voice || snd.muted?.() || !('speechSynthesis' in window)) return;
    const q = speechSynthesis;
    if (!vc) {
      const V = q.getVoices();
      vc =
        V.find((v) => /en-US/i.test(v.lang) && /Samantha|Aria|Jenny|Google US/i.test(v.name)) ||
        V.find((v) => /^en/i.test(v.lang)) ||
        null;
    }
    q.cancel();
    const u = new SpeechSynthesisUtterance(w.replace(/\bSt\b/g, 'Saint').replace('I-516', 'I 5 16'));
    if (vc) u.voice = vc;
    u.rate = 1.03;
    u.volume = min(1, (LEVEL.voice / 70) ** 1.5 * 0.8);
    if (u.volume < 0.02) return;
    snd.duck?.(1 + w.length * 0.062);
    q.speak(u);
  };
  const put = (h) => {
    if (h !== html) {
      html = h;
      el.innerHTML = h;
      const b = $('navV'),
        x = $('navX');
      if (b)
        b.onclick = () => {
          S.voice = !S.voice;
          try {
            localStorage.setItem('gps-voice', S.voice ? '1' : '0');
          } catch {}
          if (!S.voice) speechSynthesis?.cancel();
          html = '';
        };
      if (x)
        x.onclick = () => {
          PLAY().setGoal(null);
        };
    }
  };
  // where along the route you are: search forward from the last place first
  const locate = (R) => {
    const p = R.p;
    let b = 1e9,
      r = 0,
      k = 0;
    const go = (a, z) => {
      for (let i = a; i < z; i++) {
        const A = p[i],
          B = p[i + 1],
          dx = B[0] - A[0],
          dv = B[1] - A[1],
          l2 = dx * dx + dv * dv || 1,
          q = max(0, min(1, ((P.x - A[0]) * dx + (-P.z - A[1]) * dv) / l2)),
          d = hypot(P.x - A[0] - dx * q, -P.z - A[1] - dv * q);
        if (d < b) {
          b = d;
          k = i;
          r = cum[i] + q * Math.sqrt(l2);
        }
      }
    };
    go(max(0, seg - 3), min(p.length - 1, seg + 60));
    if (b > 30) {
      b = 1e9;
      go(0, p.length - 1);
    }
    seg = k;
    return [r, b];
  };
  return {
    S,
    turns,
    say,
    step(dt) {
      const G = PLAY()?.S.goal,
        R = PLAY()?.path(),
        show = !!(P.car && G && R?.legs);
      if (el.hidden === show) {
        el.hidden = !show;
        if (!show) {
          S.on = null;
          html = '';
          try {
            speechSynthesis?.cancel();
          } catch {}
        }
      }
      if (!show || (t -= dt) > 0) return;
      t = 0.1;
      if (S.on !== R) {
        const fresh = !S.on || S.goal !== G;
        S.on = R;
        S.goal = G;
        S.T = turns(D, R);
        cum = [0];
        for (let i = 1; i < R.p.length; i++) cum.push(cum[i - 1] + hypot(R.p[i][0] - R.p[i - 1][0], R.p[i][1] - R.p[i - 1][1]));
        S.total = cum[cum.length - 1];
        S.scale = S.total / (R.len || 1);
        seg = 0;
        S.said = {};
        if (fresh) {
          const f = S.T[0];
          say(
            `Route to ${G.name}. ${dist(R.len).replace(' mi', ' miles').replace(' ft', ' feet')}. ${f.k === 'end' ? '' : 'In ' + far(f.s) + ', ' + f.w[0].toLowerCase() + f.w.slice(1)}`,
          );
        }
      }
      const [s0, off] = locate(R),
        s = s0 / S.scale;
      S.off = off;
      S.s = s;
      let i = 0;
      while (i < S.T.length - 1 && S.T[i].s < s - 4) i++;
      const T = S.T[i],
        nx = S.T[i + 1],
        d = max(0, T.s - s),
        v = max(P.sp, 4),
        left = max(0, R.len - s),
        key = T.s.toFixed(0);
      S.d = d;
      S.cur = T;
      const said = S.said[key] || 0;
      if (T.k !== 'end') {
        if (said < 2 && d / v < 5.5) {
          S.said[key] = 2;
          say(T.w + (nx && nx.k !== 'end' && nx.s - T.s < 90 ? ', then ' + nx.w[0].toLowerCase() + nx.w.slice(1) : ''));
        } else if (said < 1 && d / v < 19 && d > 70) {
          S.said[key] = 1;
          say(`In ${far(d)}, ${T.w[0].toLowerCase() + T.w.slice(1)}`);
        }
      } else if (said < 1 && d < 60) {
        S.said[key] = 2;
        say(`${G.name} is ${d < 25 ? 'here' : 'just ahead'}.`);
      }
      const eta = left / max(9, (R.len / max(1, R.time)) * 0.82),
        m = Math.ceil(eta / 60);
      put(
        `<div class="nv${d < 45 && T.k !== 'end' ? ' now' : ''}">${icon(T.k)}<div><b>${T.k === 'end' ? dist(d) : dist(d)}</b><span>${esc(T.k === 'end' ? G.name : T.w)}</span></div></div>${nx ? `<p>${icon(nx.k)}<span>Then ${esc(nx.k === 'end' ? 'arrive' : nx.w[0].toLowerCase() + nx.w.slice(1))}</span></p>` : ''}${PLAY().S.job?.st === 'drop' ? `<p class="say">${esc(PLAY().S.job.say)}</p>` : ''}<footer><span><b>${m}</b> min</span><span><b>${dist(left)}</b></span><button id="navV" aria-pressed="${S.voice}" aria-label="Spoken directions">${S.voice ? 'Voice on' : 'Voice off'}</button><button id="navX">End</button></footer>`,
      );
    },
  };
}

// ---------------------------------------------------------------- finding somewhere to go
// lower case, no accents or apostrophes, so "jalapenos" finds Jalapeños and "laroche" finds La Roche
const plain = (t) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’.]/g, '')
    .toLowerCase()
    .replace(/\blaroche\b/, 'la roche')
    .replace(/skid ?away/, 'skidaway');
export function finder(D, POI) {
  const seen = new Set(),
    L = POI.map((p) => [p[3], p[0], p[1], 0]);
  for (const p of L) seen.add(p[0].toLowerCase());
  for (const p of D.J2 || [])
    if (!seen.has(p[0].toLowerCase())) {
      seen.add(p[0].toLowerCase());
      L.push([p[0], p[1], p[2], [3, 1, 2, 3, 4, 0][p[3] || 0]]);
    }
  const by = new Map();
  for (const e of (D.all || D.net).e) {
    if (!e.n || (e.s && !e.k) || /^\d+ /.test(e.n)) continue;
    const q = by.get(e.n);
    if (!q || e.len > q.len) by.set(e.n, e);
  }
  for (const [n, e] of by) if (!seen.has(n.toLowerCase())) L.push([short(n), ...D.along(e, e.len / 2).slice(0, 2), 4]);
  const KIND = ['Place', 'Neighborhood', 'Park or campus', 'Shop or church', 'Street'];
  return (q, x, v) => {
    q = plain(q.trim());
    const w = q.split(/\s+/),
      o = [];
    for (const p of L) {
      const n = plain(p[0]);
      let s = 0;
      for (const a of w) {
        const i = n.indexOf(a);
        if (i < 0) {
          s = -1;
          break;
        }
        s += i === 0 ? 3 : n[i - 1] === ' ' ? 2 : 0.5;
      }
      if (s < 0) continue;
      o.push([s * 10 - p[3] - hypot(p[1] - x, p[2] - v) / 3000, p]);
    }
    return o
      .sort((a, b) => b[0] - a[0])
      .slice(0, 12)
      .map(([, p]) => ({ name: p[0], u: p[1], v: p[2], kind: KIND[p[3]], d: hypot(p[1] - x, p[2] - v) }));
  };
}

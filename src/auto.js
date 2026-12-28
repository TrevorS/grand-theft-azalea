// Self-driving. The GPS legs become a lane-by-lane line with a speed for every metre and a stop line at every junction; then the
// same pedals and wheel the player has are worked to follow it. It sees the traffic, parked cars, people, signals and walls.
import * as THREE from 'three';
import { U } from './world.js';
import { phase } from './signals.js';
import { curbAt } from './pave.js';
import { laneAt } from './city.js';
const { min, max, abs, sin, cos, atan2, hypot, PI, sqrt, floor, ceil, round, sign, random } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  wrap = (a) => atan2(sin(a), cos(a)),
  sm = (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t)),
  DS = 1.5,
  DEG = PI / 180;

// how it drives: speed against the limit, cornering, braking, throttle, seconds behind the car ahead
export const STYLE = [
  { n: 'Easy', v: 0.9, lat: 1.7, b: 1.6, a: 1.5, gap: 2 },
  { n: 'Normal', v: 1, lat: 2.4, b: 2.2, a: 2.4, gap: 1.4 },
  { n: 'Quick', v: 1.16, lat: 3.3, b: 3, a: 3.6, gap: 1 },
];

// ---------------------------------------------------------------- the line to drive
export function planner({ D, net }) {
  const N = D.all || D.net,
    stops = new Map();
  // downtown stop signs belong to the end of the street they stand at
  for (const [x, v] of D.stops || []) {
    const r = D.nearest(x, v, 10);
    if (!r) continue;
    const o = stops.get(r.e) || stops.set(r.e, [0, 0]).get(r.e);
    o[r.s < r.e.len / 2 ? 0 : 1] = 1;
  }
  const lanesOf = (e, rev) => {
      const o = (net.out[rev ? e.b : e.a] || [])
        .filter((l) => l.e === e && !!l.rev === !!rev)
        .map((l) => l.off)
        .sort((a, b) => a - b);
      return o.length ? o : [e.o ? 0 : clamp((e.w || 6.4) / 4, 1.05, 1.9)];
    },
    head = (l, end) => {
      const e = l.e,
        f = l.f,
        d = min(9, e.len * 0.5),
        q = D.along(e, end === f > 0 ? e.len - d : d);
      return atan2(q[3] * f, q[2] * f);
    },
    limit = (e) => (e.s && e.k < 1 ? 5 : e.v || (e.k === 2 ? 11 : e.k === 1 ? 8.5 : 6));
  const near = (o, x) => o.reduce((a, b) => (abs(b - x) < abs(a - x) ? b : a));

  function build(legs, st, half, off = null) {
    const L = legs.filter((l, i) => abs(l.b - l.a) > 0.4 || i === legs.length - 1),
      n = L.length;
    if (!n) return null;
    for (const l of L) {
      l.f = l.b >= l.a ? 1 : -1;
      l.len = abs(l.b - l.a);
      l.lanes = lanesOf(l.e, l.f < 0);
    }
    // the corner after each leg: positive is left
    for (let i = 0; i < n; i++) {
      const l = L[i],
        m = L[i + 1];
      l.th = m ? wrap(head(m, false) - head(l, true)) : 0;
      l.nd = l.f > 0 ? l.e.b : l.e.a;
      l.deg = net.deg[l.nd];
    }
    // which lane to be in: a corner within 260 m decides
    let o = off;
    for (let i = 0; i < n; i++) {
      const l = L[i],
        p = L[i - 1];
      if (!i) l.o0 = o ?? near(l.lanes, l.lanes[l.lanes.length - 1]);
      else if (p.th > 35 * DEG) l.o0 = l.lanes[0];
      else if (p.th < -35 * DEG) l.o0 = l.lanes[l.lanes.length - 1];
      else l.o0 = near(l.lanes, p.o1);
      let w = 0;
      for (let j = i, d = 0; j < n - 1 && d < 260; j++) {
        d += L[j].len;
        if (abs(L[j].th) > 35 * DEG && L[j].deg > 2) {
          w = sign(L[j].th);
          break;
        }
        if (j === n - 2 && d < 200) w = -1;
      }
      if (i === n - 1) w = -1;
      l.o1 = w > 0 ? l.lanes[0] : w < 0 ? l.lanes[l.lanes.length - 1] : near(l.lanes, l.o0);
      if (l.len < 26 && abs(l.o1 - l.o0) > 1.5) l.o1 = l.o0;
    }
    // how far the junction reaches up each arm
    const mouth = (l, end) => {
      const e = l.e,
        i = end === l.f > 0 ? 1 : 0,
        nd = i ? e.b : e.a;
      if (net.deg[nd] < 3) return 0.6;
      if (e.mo) return max(2.5, e.mo[i]);
      return 6;
    };
    const X = [],
      ctrl = [];
    let c = 0;
    const add = (x, z, v, i) => {
      const q = X[X.length - 1];
      if (q) {
        const d = hypot(x - q[0], z - q[1]);
        if (d < 0.05) return;
        c += d;
      }
      X.push([x, z, v, c, i]);
    };
    let last = null;
    for (let i = 0; i < n; i++) {
      const l = L[i],
        e = l.e,
        p = L[i - 1],
        m = L[i + 1],
        mo = m ? mouth(l, true) : 0,
        sharp = (t) => abs(t) > 25 * DEG,
        t0 = p ? min(sharp(p.th) ? mouth(l, false) + 1 : min(4, mouth(l, false)), l.len * 0.42) : 0,
        t1 = m ? min(sharp(l.th) ? mo + (l.th < 0 ? 1 : 0) : min(4, mo), l.len * 0.42) : 0,
        run = max(0.1, l.len - t0 - t1),
        cl = clamp(abs(l.o1 - l.o0) * 14, 12, 60),
        at = (s) => {
          let w = l.o0 + (l.o1 - l.o0) * sm((s - t0 - min(8, run * 0.1)) / min(cl, run * 0.8));
          const k = l.a + s * l.f;
          if (e.s) {
            const kc = curbAt(e, k, e.len);
            if (e.m) w = clamp(w, 1.35 - (l.f > 0 ? kc[0] : kc[1]), (l.f > 0 ? kc[1] : kc[0]) - 1.35);
          }
          const q = D.along(e, k, w * l.f);
          return [q[0], -q[1], q[2] * l.f, -q[3] * l.f];
        },
        lim = limit(e);
      const A = at(t0);
      if (last) {
        const d = hypot(A[0] - last[0], A[1] - last[1]),
          k = d * 0.42,
          v = min(limit(p.e), lim);
        for (let j = 1, q = max(1, ceil(d / DS)); j < q; j++) {
          const t = j / q,
            u = 1 - t,
            f = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
          add(
            f[0] * last[0] + f[1] * (last[0] + last[2] * k) + f[2] * (A[0] - A[2] * k) + f[3] * A[0],
            f[0] * last[1] + f[1] * (last[1] + last[3] * k) + f[2] * (A[1] - A[3] * k) + f[3] * A[1],
            v,
            i,
          );
        }
      }
      l.s0 = c;
      for (let j = 0, q = max(1, ceil(run / DS)); j <= q; j++) {
        const B = at(t0 + (run * j) / q);
        add(B[0], B[1], lim, i);
      }
      last = at(l.len - t1);
      l.s1 = c;
      if (p?.ctl) p.ctl.x = l.s0 + 1;
      l.ctl = null;
      // who has to stop at the end of this leg
      if (m && l.deg > 2) {
        const sg = net.sig?.get(l.nd),
          from = l.f > 0 ? e.a : e.b,
          en = l.f > 0 ? 1 : 0,
          mid = sg != null && net.sig.get(from) === sg && e.len < 45;
        let k = null;
        if (sg != null) k = mid ? (l.th > 35 * DEG ? 'left' : null) : 'sig';
        else if (e.s) k = e.ct?.[en] === 2 ? 'stop' : l.th > 35 * DEG && !e.o ? 'left' : null;
        else if (stops.get(e)?.[en]) k = 'stop';
        else if (!net.fast[l.nd] && !(e.k === 2 && abs(l.th) < 35 * DEG)) k = 'yield';
        if (k)
          ctrl.push(
            (l.ctl = Object.assign((l.mem ||= { go: 0, t: 0 }), {
              k,
              s: c + t1 - max(mo, 3) - (k === 'yield' ? 0.4 : 1) - half,
              line: c + t1 - max(mo, 3) - 0.4,
              x: c + t1 + mo + 2,
              nd: l.nd,
              sg,
              ax: abs(last[3]) > abs(last[2]) ? 1 : 0,
              th: l.th,
              d: [last[2], last[3]],
              e,
              to: m.e,
              tn: m.e.n,
            })),
          );
      }
    }
    // even steps, then sand off the joints
    const len = c,
      cnt = max(2, ceil(len / DS) + 1),
      x = new Float32Array(cnt),
      z = new Float32Array(cnt),
      v = new Float32Array(cnt),
      w = new Float32Array(cnt),
      hd = new Float32Array(cnt),
      cv = new Float32Array(cnt),
      lg = new Uint16Array(cnt);
    for (let i = 0, j = 0; i < cnt; i++) {
      const s = min(len, i * DS);
      while (j < X.length - 2 && X[j + 1][3] < s) j++;
      const a = X[j],
        b = X[min(X.length - 1, j + 1)],
        t = clamp((s - a[3]) / (b[3] - a[3] || 1), 0, 1);
      x[i] = a[0] + (b[0] - a[0]) * t;
      z[i] = a[1] + (b[1] - a[1]) * t;
      w[i] = min(a[2], b[2]);
      lg[i] = a[4];
    }
    for (let k = 0; k < 5; k++)
      for (const q of [x, z]) {
        let a = q[0];
        for (let i = 1; i < cnt - 1; i++) {
          const b = q[i];
          q[i] = (a + 2 * b + q[i + 1]) / 4;
          a = b;
        }
      }
    for (let i = 0; i < cnt; i++) {
      const a = max(0, i - 1),
        b = min(cnt - 1, i + 1);
      hd[i] = atan2(x[b] - x[a], z[b] - z[a]);
    }
    for (let i = 0; i < cnt; i++) {
      const a = max(0, i - 2),
        b = min(cnt - 1, i + 2);
      cv[i] = wrap(hd[b] - hd[a]) / ((b - a) * DS || 1);
    }
    for (let i = 0; i < cnt; i++) v[i] = min(w[i] * st.v, max(2.6, sqrt(st.lat / max(abs(cv[i]), 1e-4))));
    for (let i = cnt - 2; i >= 0; i--) v[i] = min(v[i], sqrt(v[i + 1] * v[i + 1] + 2 * st.b * 0.8 * DS));
    return { x, z, v, lim: w, hd, cv, lg, n: cnt, len: (cnt - 1) * DS, ctrl, legs: L };
  }
  // corners that only lead off the map or into streets with no way on
  let trap = null;
  const traps = () => {
    if (trap) return trap;
    trap = new Set(D.shut || []);
    for (let more = 1; more;) {
      more = 0;
      N.n.forEach((_, i) => {
        if (!trap.has(i) && !(net.out[i] || []).some((l) => !trap.has(l.rev ? l.e.a : l.e.b))) {
          trap.add(i);
          more = 1;
        }
      });
    }
    return trap;
  };
  // somewhere to wander: mostly straight on, sometimes a corner, never back the way it came if there is a choice
  function wander(legs, more) {
    let d = 0;
    while (d < more && legs.length < 400) {
      const l = legs[legs.length - 1],
        f = l.b >= l.a ? 1 : -1,
        nd = f > 0 ? l.e.b : l.e.a;
      l.b = f > 0 ? l.e.len : 0;
      const q = D.along(l.e, f > 0 ? l.e.len - 0.1 : 0.1),
        O = [],
        S = new Set();
      for (const r of net.out[nd] || []) {
        if (r.e === l.e || S.has(r.e)) continue;
        S.add(r.e);
        const g = D.along(r.e, r.rev ? r.e.len - 0.1 : 0.1),
          t = (g[2] * q[2] + g[3] * q[3]) * f * (r.rev ? -1 : 1);
        const end = r.rev ? r.e.a : r.e.b,
          dead = traps().has(end) || !(net.out[end] || []).some((o) => o.e !== r.e);
        O.push([
          r,
          dead
            ? 0.0005
            : t < -0.8
              ? 0.01
              : (t > 0.8 ? 2 : 1) * (r.e.k >= 1 ? 1 : 0.15) * (legs.some((o) => o.e === r.e) ? 0.3 : 1),
        ]);
      }
      if (!O.length) break;
      let r = random() * O.reduce((a, b) => a + b[1], 0),
        p = O[0][0];
      for (const o of O)
        if ((r -= o[1]) < 0) {
          p = o[0];
          break;
        }
      legs.push(p.rev ? { e: p.e, a: p.e.len, b: 0 } : { e: p.e, a: 0, b: p.e.len });
      d += p.e.len;
    }
    return legs;
  }
  return { build, wander, limit, stops, N, traps };
}

// ---------------------------------------------------------------- at the wheel
export function selfDrive({ D, net, P, st, city, solids, gy, snd, toast, PLAY, route, scene, drone, touch, $ }) {
  const PN = planner({ D, net }),
    A = {
      on: false,
      car: null,
      mode: '', // route, cruise or summon
      style: 1,
      why: '',
      plan: null,
      s: 0,
      seen: [],
      sig: null,
      blink: 0,
      log: { hits: 0, red: 0, redo: 0, back: 0, pass: 0 },
    };
  try {
    A.style = clamp(+(localStorage.getItem('drive-style') ?? 1), 0, 2);
  } catch {}
  let src = null,
    idx = 0,
    sh = 0,
    shT = 0,
    slowT = 0,
    still = 0,
    back = 0,
    backS = 0,
    tries = 0,
    flip = 0,
    flipD = 1,
    flipT = 0,
    boost = 0,
    pull = null,
    hold = 0,
    wall = [],
    wT = 0,
    honk = 0,
    done = 0,
    T = 0,
    leadT = 0,
    jamT = 0,
    blkT = 0,
    jamN = 0,
    passO = null,
    leadO = null,
    offT = 0;
  const ST = () => STYLE[A.style];

  const headOf = (c) => [sin(c.yaw), -cos(c.yaw)];
  function setPlan(legs, keep) {
    const c = A.car,
      l = legs[0],
      f = l.b >= l.a ? 1 : -1,
      n = D.along(l.e, l.a);
    // start in the lane the car is already nearest to
    let off = null;
    if (keep == null) {
      const la = (net.out[f > 0 ? l.e.a : l.e.b] || []).filter((q) => q.e === l.e && !!q.rev === f < 0).map((q) => q.off),
        d = ((c.x - n[0]) * n[3] - (-c.z - n[1]) * n[2]) * f;
      if (la.length) off = la.reduce((a, b) => (abs(b - d) < abs(a - d) ? b : a));
    } else off = keep;
    // a street that runs off the map or into something: stop short of it
    const z = legs[legs.length - 1];
    for (let k = 0, g = z.b >= z.a ? -3 : 3; k < 12 && abs(z.b - z.a) > 6; k++) {
      const q = D.along(z.e, z.b);
      const h = z.b >= z.a ? 4.5 : -4.5;
      if (
        !solids.push(q[0], -q[1], 2, c.sy ?? undefined) &&
        !solids.push(q[0] + q[2] * h, -q[1] - q[3] * h, 0.3, c.sy ?? undefined)
      )
        break;
      z.b += g;
    }
    const p = PN.build(legs, ST(), c.h, off);
    if (!p || p.n < 3) return false;
    A.plan = p;
    idx = 0;
    pull = null;
    wall = [];
    wT = 0;
    locate(true);
    const e = abs(wrap(p.hd[min(p.n - 1, idx + 2)] - c.yaw));
    flip = e > 1.75 ? 1 : 0;
    flipT = 0;
    if (flip) flipD = 1;
    return true;
  }
  function locate(all) {
    const p = A.plan,
      c = A.car;
    let b = 1e9,
      k = idx;
    for (let i = all ? 0 : max(0, idx - 4), z = all ? min(p.n, 80) : min(p.n, idx + 26); i < z; i++) {
      const d = hypot(p.x[i] - c.x, p.z[i] - c.z) + (all ? 0 : abs(i - idx) * 0.02);
      if (d < b) {
        b = d;
        k = i;
      }
    }
    idx = k;
    const h = p.hd[k],
      t = (c.x - p.x[k]) * sin(h) + (c.z - p.z[k]) * cos(h);
    A.s = clamp(k * DS + t, 0, p.len);
    A.lat = -(c.x - p.x[k]) * cos(h) + (c.z - p.z[k]) * sin(h);
  }
  // a fresh route from where the car is, facing the way it faces
  function reroute(u, v) {
    const c = A.car,
      R = route(c.x, -c.z, u, v, true, headOf(c));
    return R?.legs ? R : null;
  }
  function start(mode, legs) {
    A.mode = mode;
    done = 0;
    tries = 0;
    hold = 0;
    sh = 0;
    return setPlan(legs);
  }
  function cruise() {
    const c = A.car,
      n = D.nearest(c.x, -c.z, 60);
    if (!n) return false;
    const h = headOf(c),
      f = n.e.o || n.t[0] * h[0] + n.t[1] * h[1] >= 0 ? 1 : -1,
      way = (g) => PN.wander([{ e: n.e, a: n.s, b: g > 0 ? n.e.len : 0 }], 700),
      far = (L) => L.reduce((d, l) => d + abs(l.b - l.a), 0);
    let legs = way(f);
    // at the end of a dead-end street the only way is back
    if (far(legs) < (n.e.o ? 34 : 60)) {
      const o = way(-f);
      if (far(o) > far(legs) + 20) legs = o;
    }
    src = null;
    return start('cruise', legs);
  }
  function fromGoal() {
    const G = PLAY().S.goal;
    if (!G) return false;
    let R = PLAY().path();
    if (!R?.legs || R.goal !== G) R = reroute(G.u, G.v);
    if (!R) return false;
    src = R;
    // walk the first leg up to where the car is
    const c = A.car,
      n = D.nearest(c.x, -c.z, 60),
      i = R.legs.findIndex((l, k) => k < 40 && l.e === n?.e);
    const legs = R.legs.slice(max(0, i)).map((l) => ({ e: l.e, a: l.a, b: l.b }));
    if (i >= 0 && (legs[0].b >= legs[0].a ? n.s > legs[0].a : n.s < legs[0].a)) legs[0].a = n.s;
    return start('route', legs);
  }
  function engage(car = P.car) {
    if (!car) return false;
    if (/trolley|carriage/.test(car.type)) return false;
    A.car = car;
    A.log = { hits: 0, red: 0, redo: 0, back: 0, pass: 0 };
    const ok = PLAY().S.goal ? fromGoal() : cruise();
    if (!ok) {
      toast(PLAY().S.goal ? 'No road goes there from here' : 'No street close enough to drive on');
      A.car = null;
      return false;
    }
    A.on = true;
    boost = 0;
    snd.chime?.(1);
    toast(
      A.mode === 'route' ? 'Self-driving to ' + PLAY().S.goal.name : 'Self-driving. Set a place in the GPS, or enjoy the ride',
    );
    ui();
    return true;
  }
  function disengage(why, w = '') {
    if (!A.on) return;
    const c = A.car;
    A.on = false;
    A.blink = 0;
    free();
    if (A.mode === 'summon' && c !== P.car) {
      c.parked = 1;
      c.on = 0;
      c.vx = c.vz = c.w = 0;
    }
    A.car = null;
    A.plan = null;
    rib.visible = false;
    if (why === 'you') toast('You are driving');
    else if (w) toast(w);
    snd.chime?.(0);
    ui();
  }
  let mine = null; // the junction it has the right of way at
  const free = () => {
    if (mine != null && net.occ[mine] === A.car) net.occ[mine] = null;
    if (A.car) A.car.stuck = 0;
    if (A.car) A.car.rel = null;
    mine = null;
  };
  const take = (n) => {
    if (leadO?.lane && !leadO.turn && leadO.lane.b === n) return;
    if (mine !== n) free();
    net.occ[n] = A.car;
    A.car.rel = n;
    mine = n;
  };
  function toggle() {
    if (A.on) disengage(A.car === P.car ? 'you' : '', A.car === P.car ? '' : 'Your car has stopped');
    else if (P.car) engage();
    else summon();
  }
  // bring the car round
  function summon(car) {
    const c = car || A.last || city.cars.find((q) => q.mine);
    if (!c) return toast('You have no car yet');
    const d = hypot(c.x - P.x, c.z - P.z);
    if (d < 14) return toast('Your car is right here');
    if (d > 900) return toast('Your car is too far away to come');
    A.car = c;
    const R = reroute(P.x, -P.z);
    if (!R || !start('summon', R.legs)) {
      A.car = null;
      return toast('Your car cannot reach you here');
    }
    A.on = true;
    A.log = { hits: 0, red: 0, redo: 0, back: 0, pass: 0 };
    c.parked = 0;
    c.on = 1;
    c.live = 0;
    snd.chime?.(1);
    toast('Your car is on its way');
    ui();
  }

  // is the way across clear? cars that will be in the junction within h seconds, not counting those behind us
  const cross = (q, h, onc) => {
    const c = A.car,
      n = net.n[q.nd];
    for (const o of city.traffic) {
      if (abs(o.x - n[0]) > 95 || abs(o.z + n[1]) > 95 || o === c) continue;
      const ov = o.v || 0;
      if (o.turn) {
        if (o.lane.b === q.nd && o.lane.e !== q.e && hypot(o.x - n[0], o.z + n[1]) < 16) return o;
        continue;
      }
      if (o.lane.b !== q.nd || o.lane.e === q.e) continue;
      const rem = o.lane.len - o.s,
        dt = o.lane.d1[0] * q.d[0] + o.lane.d1[1] * q.d[1];
      if (onc && dt > -0.5) continue;
      if (ov < 0.6 && (o.stuck || 0) > 0.5) continue;
      if (rem / max(ov, 1.5) < h) return o;
    }
    return null;
  };

  function step(dt) {
    const c = A.car,
      p = A.plan,
      S = ST();
    T += dt;
    honk -= dt;
    // a new route from the GPS, or the old one ended
    if (A.mode === 'route') {
      const G = PLAY().S.goal,
        R = PLAY().path();
      if (G && R?.legs && R !== src && R.goal === G) {
        if (!fromGoal()) return stopNow('No way there');
        return step2(dt);
      }
      if (!G && !done && p.len - A.s > 45) {
        cruise();
        toast('Route cleared. Still self-driving');
      }
    }
    return step2(dt);
  }
  const stopNow = (w) => {
    if (!A.car) return null;
    A.why = w;
    return { gas: abs(A.car.f || 0) > 0.7 ? -0.35 * sign(A.car.f) : 0, steer: 0, hand: abs(A.car.f || 0) < 0.8 ? 1 : 0 };
  };

  function step2(dt) {
    const c = A.car,
      S = ST(),
      K = city.KIND[c.type] || city.KIND.sedan;
    let p = A.plan;
    const v = c.f ?? hypot(c.vx, c.vz),
      av = abs(v),
      si = sin(c.yaw),
      co = cos(c.yaw);
    A.seen = [];
    A.stopAt = null;
    if (hold > 0) {
      // arrived, or waiting for a passenger
      hold = A.mode === 'route' && PLAY().S.job ? 1 : hold - dt;
      if (hold <= 0) {
        disengage('', A.mode === 'summon' ? 'Your car is here' : 'You have arrived');
      }
      return stopNow(A.mode === 'summon' ? 'Here' : PLAY().S.job ? 'Waiting for your passenger' : 'Parked');
    }
    locate();
    // keep wandering
    if (A.mode === 'cruise' && p.len - A.s < 260) {
      const l = p.legs[p.lg[idx]],
        i = p.legs.indexOf(l),
        L = p.legs.slice(i),
        n = D.nearest(c.x, -c.z, 30);
      const o = l.o0 + (l.o1 - l.o0) * sm((A.s - l.s0) / max(20, (l.s1 - l.s0) * 0.6));
      if (n?.e === l.e && (l.f > 0 ? n.s > l.a : n.s < l.a) && abs(n.s - l.b) > 12) {
        L[0].a = n.s;
        const keep = L[0].lanes.reduce((a, b) => (abs(b - o) < abs(a - o) ? b : a));
        PN.wander(L, 500);
        const tr = tries;
        setPlan(L, keep);
        tries = tr;
        p = A.plan;
      } else if (p.len - A.s < 14) {
        cruise();
        p = A.plan;
      }
    }
    if (abs(A.lat) > 7) {
      offT += dt;
      if (offT > 1.2) {
        offT = 0;
        A.log.redo++;
        const e = p.legs[p.legs.length - 1],
          q = D.along(e.e, e.b);
        if (A.mode === 'cruise') cruise();
        else {
          const R = reroute(q[0], q[1]);
          if (R) setPlan(R.legs.map((l) => ({ e: l.e, a: l.a, b: l.b })));
        }
        p = A.plan;
      }
    } else offT = 0;

    // ---- turn round in the road
    if (flip) return turnRound(dt, p, v);
    // ---- back out of trouble
    if (back > 0) {
      back -= dt;
      const q = solids.push(c.x - si * (c.h + 0.9), c.z - co * (c.h + 0.9), 0.95) || rear(c, 3.2);
      if (q) back = 0;
      A.why = 'Backing up';
      return { gas: v > 0.5 ? -0.6 : v > -2.2 ? -0.55 : 0, steer: backS, hand: 0 };
    }

    let vt = min(p.v[idx], p.v[min(p.n - 1, idx + 1)]) * (boost ? 1.3 : 1),
      why = '',
      legit = 0;
    const lim = p.lim[idx];
    A.lim = lim;
    const cap = (x, w, ok = 1) => {
      if (x < vt) {
        vt = x;
        why = w;
        legit = ok;
      }
    };
    // bends ahead, met with an even brake
    for (let i = idx + 1, z = min(p.n, idx + 40); i < z; i++) {
      const q = sqrt(p.v[i] ** 2 + 2 * S.b * 0.8 * max(0, i * DS - A.s - av * 0.25));
      if (q < vt) vt = q;
    }
    const stopAt = (s, w, ok = 1) => {
      const d = s - A.s - av * 0.12;
      cap(d < 0.25 ? 0 : sqrt(2 * S.b * d), w, ok);
      if (w && (A.stopAt == null || s < A.stopAt)) A.stopAt = s;
    };

    // ---- junctions
    c.stuck = av < 0.3 ? (c.stuck || 0) + dt : 0;
    // whoever is ahead and waiting to cross goes first
    if (mine != null && leadO?.lane && !leadO.turn && leadO.lane.b === mine && av < 1) free();
    let ct = null;
    for (const q of p.ctrl) {
      if (A.s > q.x) {
        if (mine === q.nd) free();
        q.past = 1;
        continue;
      }
      if (!ct) ct = q;
    }
    A.sig = null;
    if (ct) {
      const d = ct.s - A.s,
        turnR = ct.th < -35 * DEG,
        left = ct.th > 35 * DEG,
        in2 = d < -1.6;
      if (ct.k === 'sig' && d < 90) {
        const f = phase(U.uTime.value, ct.sg, ct.ax);
        A.sig = f;
        if (!in2) {
          const atL = d < 1.4 && av < 0.4;
          ct.t = atL ? ct.t + dt : 0;
          if (f === 2 || (f === 1 && d > (v * v) / (2 * 3.4) - 0.5 && !(ct.go && d < 0.3))) {
            ct.go = 0;
            if (f === 2 && turnR && ct.t > 1.3 && A.style && !cross(ct, 6)) ct.go = 2;
            if (ct.go !== 2) stopAt(ct.s, f === 2 ? 'Red light' : 'Yellow light');
          } else if (left && d < 9) {
            const o = cross(ct, 5, 1);
            if (o) stopAt(ct.s, 'Waiting to turn left');
            else ct.go = 1;
          } else ct.go = 1;
          if (ct.go && d < 12) take(ct.nd);
        } else if (!ct.in) {
          ct.in = 1;
          if (f === 2 && ct.go !== 2) A.log.red++;
        }
      } else if (ct.k === 'stop' && !in2) {
        if (!ct.go) {
          stopAt(ct.s, 'Stop sign');
          if (d < 1.6 && av < 0.35) {
            ct.t += dt;
            const o = net.occ[ct.nd],
              bz = o && o !== c && o.rel === ct.nd && (o.stuck || 0) < 5 && !(ct.t > 3.5 && (o.v || 0) < 0.6),
              x = cross(ct, max(1.6, 5 - ct.t * 0.2));
            // after a fair wait, a car that is only standing there does not count
            if (ct.t > 0.9 && !bz && !(x && (ct.t < 6 || (x.v || 0) > 1.5))) ct.go = 1;
            else if (ct.t > 1.6) why = 'Waiting for a gap';
          }
        }
        if (ct.go) take(ct.nd);
      } else if (ct.k === 'yield' && !in2 && d < 22) {
        const o = net.occ[ct.nd];
        if (av < 0.4) ct.t += dt;
        if (!ct.go && (!o || o === c || o.rel !== ct.nd || (o.stuck || 0) > 5 || (ct.t > 2.5 && (o.v || 0) < 0.6) || ct.t > 9))
          ct.go = 1;
        if (ct.go) {
          take(ct.nd);
          cap(6.5 + max(0, d) * 0.5, '');
        } else stopAt(ct.s, 'Giving way');
      } else if (ct.k === 'left' && !in2 && d < 16) {
        ct.t += av < 0.4 ? dt : 0;
        if (cross(ct, max(2.4, 5 - ct.t * 0.12), 1)) stopAt(ct.s, 'Waiting to turn left');
      }
    }

    // straight through on the bigger road: let the side streets know
    if (!ct || ct.s - A.s > 30) {
      const l = p.legs[p.lg[idx]];
      if (
        l.deg > 2 &&
        l.s1 - A.s < 24 &&
        l.s1 > A.s &&
        (!net.occ[l.nd] || net.occ[l.nd] === c || net.occ[l.nd].rel !== l.nd) &&
        mine !== l.nd
      )
        take(l.nd);
    }

    // ---- everything that moves, and everything parked
    let want = 0,
      wantD = 1e9,
      jam = null,
      blk = 0,
      lead = null;
    const reach = clamp(18 + av * 3.4, 26, 85),
      proj = (x, z) => {
        // nearest place on the line ahead: how far along, how far to the right
        let b = 1e9,
          k = -1;
        for (let i = max(0, idx - 3), e = min(p.n, idx + ceil(reach / DS)); i < e; i += 2) {
          const d = (p.x[i] - x) ** 2 + (p.z[i] - z) ** 2;
          if (d < b) {
            b = d;
            k = i;
          }
        }
        if (k < 0 || b > 200) return null;
        const h = p.hd[k],
          dx = x - p.x[k],
          dz = z - p.z[k];
        return [k * DS + dx * sin(h) + dz * cos(h) - A.s, -dx * cos(h) + dz * sin(h), h];
      },
      nudge = (n, d, w, big) => {
        // go round something that does not move; n is where the line has to shift, right is positive
        const room = big ? 4.2 : 1.5;
        if (abs(n) > room) return false;
        if (big && !clearSide(n, d)) return false;
        if (d < wantD || abs(n) > abs(want)) {
          want = abs(n) > abs(want) ? n : want;
          wantD = min(wantD, d);
        }
        const left = abs(n - sh);
        if (left > 0.25 && d > 0) cap(max(1.6, (d / left) * 1.15), w);
        cap(big ? 6 : 9, w);
        return true;
      };
    const others = [];
    for (const o of city.cars) {
      if (o === c || abs(o.x - c.x) > 80 || abs(o.z - c.z) > 80) continue;
      // something on the bridge above or the car park below is not in the way
      if (c.sy != null && abs((o.yy ?? o.gy ?? c.sy) - c.sy) > 2.6) continue;
      const q = proj(o.x, o.z);
      if (!q || q[0] < -c.h - 3 || q[0] > reach) continue;
      others.push([o, q]);
    }
    const clearSide = (n, d) => {
      for (const [o, q] of others) {
        const ov = o.traffic ? o.v || 0 : hypot(o.vx || 0, o.vz || 0);
        if (abs(q[1] - n) < 1.95 && (ov > 0.4 || q[0] < d + 14) && !(o.parked && abs(q[0] - d) < 3 && abs(q[1]) < abs(n))) {
          if (ov > 0.4 && cos(o.yaw - q[2]) > 0.3 && q[0] > d + 12) continue;
          return false;
        }
      }
      for (let i = idx + 2, z = min(p.n, idx + ceil((d + 10) / DS)); i < z; i += 2)
        if (solids.push(p.x[i] - cos(p.hd[i]) * n, p.z[i] + sin(p.hd[i]) * n, 0.95)) return false;
      return true;
    };
    others.sort((a, b) => a[1][0] - b[1][0]);
    for (const [o, q] of others) {
      const rel = o.yaw - q[2],
        cr = cos(rel),
        wd = abs(sin(rel)) * o.h + abs(cr) * o.hw,
        ln = abs(cr) * o.h + abs(sin(rel)) * o.hw,
        ov = o.traffic ? o.v || 0 : hypot(o.vx || 0, o.vz || 0),
        al = ov * cr,
        gap = q[0] - ln - c.h,
        side = q[1] - sh,
        over = 0.95 + wd + 0.22 - abs(side);
      A.seen.push([o.x, o.z, o.yaw, o.h, o.hw, o.type, 0]);
      const me = A.seen[A.seen.length - 1];
      if (q[0] < 0.5) continue;
      const fixed = (o.parked && !o.live) || (!o.traffic && ov < 0.3);
      if (fixed) {
        // measured from the line itself, not from where the car has moved to
        const need = 0.95 + wd + 0.32 - abs(q[1]);
        if (need > 0 && gap > -c.h * 2 - ln) {
          me[6] = 1;
          // the near side if it fits; after a moment, all the way round on either side
          const n = -sign(q[1] || 1) * need,
            far = sign(q[1] || 1) * (0.95 + wd + 0.4 + abs(q[1])),
            d = max(0, gap);
          const ok =
            nudge(n, d, 'Moving over', abs(n) > 1.1) ||
            abs(n) < 0.12 ||
            (blkT > 1.2 && (nudge(n, d, 'Going around', true) || nudge(far, d, 'Going around', true)));
          if (!ok) {
            stopAt(A.s + gap - 1.2, 'Blocked', 0);
            lead = lead || o;
            blk = 1;
          }
        }
        continue;
      }
      if (over > 0 && (cr > -0.4 || ov < 0.5 || abs(side) < 1.2)) {
        // in the way now
        me[6] = 1;
        const head = cr < 0.55 && ov < 0.4;
        if (head && gap < 7) jam = o;
        const slow =
          o.type === 'carriage' ||
          (head && jamT > 4) ||
          (ov < 0.15 && leadO === o && leadT > 9 && !(ct && ct.s - A.s < gap + 40));
        if (slow && gap < 26) {
          const n = -(0.95 + wd + 0.5) + q[1];
          if (nudge(n, max(0, gap), o.type === 'carriage' ? 'Passing the carriage' : 'Going around', true)) {
            if (o !== passO) A.log.pass++;
            passO = o;
            continue;
          }
        }
        const vl = max(0, al),
          g = gap - (2 + vl * 0.15);
        cap(
          max(
            0,
            sqrt(vl * vl + 2 * S.b * max(0, g)) * (g < vl * S.gap ? clamp(0.55 + (0.45 * g) / max(0.5, vl * S.gap), 0, 1) : 1),
          ),
          vl > 1 ? 'Following' : 'Car ahead',
        );
        if (!lead) lead = o;
        continue;
      }
      // where it will be in the next few seconds
      if (ov > 0.8)
        for (let t = 0.4; t < 3.4; t += 0.4) {
          let X = o.x + sin(o.yaw) * ov * t,
            Z = o.z + cos(o.yaw) * ov * t;
          const L = o.traffic && !o.knock && (o.turn || o.lane);
          if (L) {
            const s = o.s + ov * t,
              e = s > L.len && o.turn && o.next ? [o.next, s - L.len] : [L, min(s, L.len)],
              q2 = laneAt(e[0], e[1]),
              ex = e[0] === L ? max(0, s - L.len) : 0;
            X = q2[0] + q2[2] * ex;
            Z = q2[1] + q2[3] * ex;
          }
          const r = proj(X, Z);
          if (!r || r[0] < 0) break;
          if (abs(r[1] - sh) < 0.95 + wd * 0.8 + 0.1) {
            const mt = r[0] - ln - c.h;
            if (mt / max(av, 2.5) < t + 1.4 && (r[0] + ln + c.h) / max(av, 2.5) > t - 0.7) {
              if (cos(o.yaw - r[2]) > 0.75) cap(max(ov * 0.9, 2), 'Letting a car in');
              else stopAt(A.s + mt - 2.4, 'Giving way');
              me[6] = 1;
            }
            break;
          }
        }
    }
    // people: nobody steps out in front of it and pays for it
    for (const q of city.peds) {
      if (q.hide || abs(q.x - c.x) > 45 || abs(q.z - c.z) > 45) continue;
      const r = proj(q.x, q.z);
      if (!r || r[0] < -2 || r[0] > 42) continue;
      const L = r[1] - sh,
        on = abs(L) < 1.75;
      let w = on;
      if (!on && (q.cross || q.flee > 0) && abs(L) < 6.5) {
        const y = q.yaw,
          lv = (-sin(y) * cos(r[2]) + cos(y) * sin(r[2])) * (q.v || 1.2);
        w = lv * L < 0 && (abs(L) - 1.6) / max(0.4, abs(lv)) < max(1.6, r[0] / max(av, 2.5) + 0.8);
      }
      A.seen.push([q.x, q.z, 0, 0, 0, 'ped', w ? 1 : 0]);
      if (w && r[0] > 0.5) stopAt(A.s + r[0] - c.h - 2.2, 'Letting someone cross');
    }
    if (A.mode !== 'route' && c !== P.car && !P.car) {
      const r = proj(P.x, P.z);
      if (r && r[0] > 0 && abs(r[1] - sh) < 1.8) stopAt(A.s + r[0] - c.h - 2.2, 'Waiting for you');
    }

    // ---- walls, posts and trees that crowd the lane
    if ((wT -= dt) < 0) {
      wT = 0.14;
      wall = [];
      for (let i = idx + 1, z = min(p.n, idx + ceil((14 + av * 2) / DS)); i < z; i++) {
        const h = solids.push(p.x[i], p.z[i], 1.12);
        if (!h) continue;
        const n = -(h.x - p.x[i]) * cos(p.hd[i]) + (h.z - p.z[i]) * sin(p.hd[i]);
        wall.push([i * DS, n]);
      }
    }
    for (const [s, n] of wall) {
      const d = s - A.s - c.h;
      if (s < A.s - 2 || abs(n) < 0.03) continue;
      if (!nudge(n + sign(n) * 0.12, max(0, d), 'Moving over')) stopAt(s - c.h - 1, 'Blocked', 0);
    }

    // ---- the end of the road
    const rem = p.len - A.s;
    if (A.mode !== 'cruise' && rem < 70) {
      if (!pull) pull = slot(p);
      if (pull && !pull[2]) {
        if (pull[0] - A.s < 24) want = abs(want) > 0.05 && sign(want) !== sign(pull[1]) ? want : pull[1];
      }
      stopAt(pull ? pull[0] : p.len, A.mode === 'summon' ? 'Pulling up' : 'Pulling over');
      if (((pull ? pull[0] : p.len) - A.s < 1.3 && av < 0.3) || (rem < 0.6 && av < 1)) {
        hold = 1.1;
        done = 1;
        free();
        return stopNow('Parked');
      }
    }
    if (st.mode === 'drone' && drone && hypot(drone().p.x - c.x, drone().p.z - c.z) > 620) cap(0, 'Waiting for the drone');

    // ---- sideways: ease across, never dart
    shT += (want - shT) * min(1, dt * 6);
    const rate = clamp(0.35 + av * 0.32, 0.4, 2) * dt;
    sh += clamp(shT - sh, -rate, rate);
    A.shift = sh;

    // ---- wheel: aim the back axle at a point down the line
    const rx = c.x - si * 1.4,
      rz = c.z - co * 1.4,
      La = clamp(3.4 + av * 0.62, 4.4, 21);
    let i = idx,
      tx = 0,
      tz = 0,
      ld = 0;
    for (; i < p.n; i++) {
      tx = p.x[i] - cos(p.hd[i]) * sh;
      tz = p.z[i] + sin(p.hd[i]) * sh;
      ld = hypot(tx - rx, tz - rz);
      if (ld >= La) break;
    }
    if (i >= p.n) {
      const h = p.hd[p.n - 1],
        m = La - max(0, ld);
      tx += sin(h) * m;
      tz += cos(h) * m;
      ld = hypot(tx - rx, tz - rz);
    }
    const al = wrap(atan2(tx - rx, tz - rz) - c.yaw),
      de = Math.atan((2 * 2.75 * sin(al)) / max(ld, 2)),
      wet = 1 - 0.3 * U.uWet.value,
      MU = K.mu * wet * 9.81,
      lk = min(0.6, Math.atan((2.75 * MU * 1.05) / (v * v + 6)) + 0.03 + 0.1 / (1 + av * 0.2)),
      steer = clamp(de / lk, -1, 1);
    if (abs(al) > 1.2 && av < 3) cap(2.2, why);
    vt *= U.uWet.value > 0.5 ? 0.93 : 1;

    // ---- pedals
    const er = vt - v;
    let a = clamp(er * (er < 0 ? 2.2 : 1.5), -8, S.a);
    if (vt < 0.05) a = min(a, -1.2);
    A.vt = vt;
    let gas = 0,
      hand = 0;
    const drag = 0.22 + 0.035 * av + 0.0013 * v * v;
    if (vt < 0.3 && av < 0.75) hand = 1;
    else if (a + drag >= 0) gas = clamp((a + drag) / min(K.e, K.p / max(av, 3)), 0, 1);
    else if (v > 0.7) gas = clamp((a + drag) / 10, -1, 0);

    blkT = blk ? min(6, blkT + dt) : max(0, blkT - dt * 0.4);
    // ---- nose to nose with someone in a junction: make room and let them finish
    jamT = jam && av < 0.4 ? jamT + dt : max(0, jamT - dt * 0.5);
    if (jam && jamT > 2.6 + jamN * 3) {
      jamT = 0;
      jamN = min(3, jamN + 1);
      if (!rear(c, 4)) {
        back = 1.7;
        backS = 0;
        A.log.back++;
      }
    } else if (!jam && av > 3) jamN = 0;
    // ---- stuck?
    leadT = lead && lead === leadO && av < 0.4 ? leadT + dt : 0;
    leadO = lead;
    if (av < 0.25 && vt < 0.4 && !legit) still += dt;
    else if (av < 0.25 && vt > 0.8) still += dt;
    else if (av < 0.25) still += dt * 0.12;
    else if (av > 1.5) {
      still = 0;
      if (av > 4) tries = max(0, tries - dt * 0.2);
    }
    if (leadT > 5 && honk <= 0 && !(ct && ct.s - A.s < 40) && c === P.car) {
      snd.horn(0.7);
      honk = 9;
    }
    if (still > 4.5) {
      still = 0;
      A.log.back++;
      if (++tries > 5) {
        disengage('', 'Self-driving is stuck here. You take over');
        return null;
      }
      back = 1.1 + 0.5 * tries;
      backS = -sign(steer || 0.01) * (tries % 3 === 0 ? -1 : 1) * 0.8;
    }
    // ---- blinkers
    let bl = 0;
    if (ct && ct.s - A.s < 32 && abs(ct.th) > 30 * DEG) bl = sign(ct.th);
    else {
      const l = p.legs[p.lg[idx]],
        n = p.legs[p.lg[idx] + 1];
      if (abs(l.o1 - l.o0) > 1.6 && A.s - l.s0 < 70 && A.s > l.s0) bl = l.o1 > l.o0 ? -1 : 1;
      else if (n && l.s1 - A.s < 30 && abs(l.th) > 30 * DEG) bl = sign(l.th);
      else if (pull && pull[0] - A.s < 32) bl = -1;
      else if (abs(want) > 1.6) bl = want > 0 ? -1 : 1;
    }
    A.blink = bl;
    A.why = vt < lim * ST().v - 1.2 || why ? why : '';
    A.next = ct;
    A.lead = lead;
    A.dbg = gas.toFixed(2) + (hand ? 'H' : '') + ' w' + want.toFixed(1);
    return { gas, steer, hand };
  }
  // someone right behind
  const rear = (c, r) => {
    const s = sin(c.yaw),
      q = cos(c.yaw);
    return city.cars.some((o) => {
      if (o === c || abs(o.x - c.x) > 12 || abs(o.z - c.z) > 12) return false;
      const dx = o.x - c.x,
        dz = o.z - c.z,
        a = -(dx * s + dz * q);
      return a > 0 && a - c.h - o.h < r * 0.4 && abs(dx * q - dz * s) < 1.9;
    });
  };
  // a three-point turn, as many points as it takes
  function turnRound(dt, p, v) {
    const c = A.car,
      h = p.hd[min(p.n - 1, idx + 3)],
      e = wrap(h - c.yaw);
    flipT += dt;
    A.blink = e > 0 ? 1 : -1;
    A.why = 'Turning around';
    if (abs(e) < 0.6 || flipT > 40) {
      flip = 0;
      return stopNow(A.why);
    }
    const d = flipD,
      f = c.h + 0.5,
      X = c.x + sin(c.yaw) * f * d,
      Z = c.z + cos(c.yaw) * f * d,
      n = D.nearest(X, -Z, 30),
      out = n && n.d > (n.e.w || 7) / 2 + 0.2 && n.d > (D.nearest(c.x, -c.z, 30)?.d || 0),
      car = city.cars.some(
        (o) => o !== c && abs(o.x - X) < 6 && abs(o.z - Z) < 6 && city.boxHit(o, X + sin(c.yaw) * d, Z + cos(c.yaw) * d, 1.1),
      );
    if ((out || car || solids.push(X + sin(c.yaw) * 0.5 * d, Z + cos(c.yaw) * 0.5 * d, 1)) && flipT > 0.3) {
      if (abs(v) > 0.3) return { gas: -sign(v) * 0.7, steer: sign(e) * d, hand: 0 };
      flipD = -d;
      flipT += 0.001;
    }
    const w = flipD;
    return { gas: abs(v) > 2.4 && sign(v) === w ? 0 : w * 0.45, steer: sign(e) * w, hand: 0 };
  }
  // a free piece of curb near the end: where to stop, how far to move over
  function slot(p) {
    const l = p.legs[p.legs.length - 1],
      e = l.e,
      kc = e.s ? curbAt(e, l.b, e.len) : [(e.w || 6.4) / 2, (e.w || 6.4) / 2],
      R = (l.f > 0 ? kc[1] : kc[0]) - 1.25 - l.o1,
      c = A.car;
    if (R < 0.35 || (e.s && e.k >= 1.5 && e.k !== 2)) return [p.len, 0, 1];
    for (let b = 0; b < 36; b += 3) {
      const s = p.len - b;
      if (s < A.s + 14) break;
      let ok = true;
      for (let q = s - 6; q <= s + 3.2 && ok; q += 1.5) {
        const i = clamp(round(q / DS), 0, p.n - 1),
          x = p.x[i] - cos(p.hd[i]) * R,
          z = p.z[i] + sin(p.hd[i]) * R;
        if (solids.push(x, z, 1)) ok = false;
        else
          for (const o of city.cars)
            if (o !== c && abs(o.x - x) < 6 && abs(o.z - z) < 6 && city.boxHit(o, x, z, 1.15)) {
              ok = false;
              break;
            }
      }
      if (ok) return [s, R, 0];
    }
    return [p.len, 0, 1];
  }

  // ---------------------------------------------------------------- the line drawn on the road, and the blinkers
  const RN = 44,
    rg = new THREE.BufferGeometry(),
    rp = new Float32Array(RN * 6),
    ra = new Float32Array(RN * 4),
    ri = [];
  for (let i = 0; i < RN; i++) {
    ra.set([0, i / (RN - 1), 1, i / (RN - 1)], i * 4);
    if (i) ri.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rg.setAttribute('uv', new THREE.BufferAttribute(ra, 2));
  rg.setIndex(ri);
  const rib = new THREE.Mesh(
    rg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -30,
      uniforms: { t: { value: 0 }, c: { value: new THREE.Color('#27a9ff') }, k: { value: 1 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 u;uniform float t,k;uniform vec3 c;void main(){float e=abs(u.x-.5)*2.,a=smoothstep(1.,.72,e)*(.34+.5*smoothstep(.7,.95,e));a*=smoothstep(0.,.05,u.y)*(1.-smoothstep(.55,1.,u.y));a*=.8+.2*smoothstep(.75,1.,sin(u.y*26.-t*7.));gl_FragColor=vec4(c*1.25,a*k);}',
    }),
  );
  rib.frustumCulled = false;
  rib.renderOrder = 6;
  rib.visible = false;
  scene.add(rib);
  const BL = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.1, 0.05),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.7, 0.1), toneMapped: false }),
    );
    m.visible = false;
    scene.add(m);
    return m;
  });
  let tick = 0;
  function show(dt) {
    const c = A.car,
      p = A.plan;
    rib.visible = A.on && !!p && !flip && !hold && A.ribbon !== false && c === P.car && back <= 0;
    if (rib.visible) {
      const s0 = A.s + c.h + 0.3,
        L = clamp(min(16 + abs(c.f || 0) * 3, p.len - s0), 2, 62);
      let k = 0;
      for (let i = 0; i < RN; i++) {
        const s = clamp(s0 + (L * i) / (RN - 1), 0, p.len),
          j = min(p.n - 2, floor(s / DS)),
          t = s / DS - j,
          h = p.hd[j] + wrap(p.hd[j + 1] - p.hd[j]) * t,
          // from the car's own nose out to the planned line
          f = sm(i / 12),
          o = (A.shift || 0) * f + (A.lat || 0) * (1 - f),
          x = p.x[j] + (p.x[j + 1] - p.x[j]) * t - cos(h) * o,
          z = p.z[j] + (p.z[j + 1] - p.z[j]) * t + sin(h) * o;
        for (const e of [0.85, -0.85]) {
          const X = x + cos(h) * e,
            Z = z - sin(h) * e;
          rp[k++] = X;
          rp[k++] = gy(X, Z) + 0.07;
          rp[k++] = Z;
        }
      }
      rg.attributes.position.needsUpdate = true;
      const u = rib.material.uniforms;
      u.t.value += dt;
      u.c.value.lerp(new THREE.Color((A.vt ?? 9) < 0.6 ? '#ff5a3c' : '#27a9ff'), min(1, dt * 4));
      u.k.value = 0.62 + 0.3 * U.uNight.value;
    }
    const on = A.on && A.blink && T % 0.75 < 0.4;
    if (on !== A.bw && c === P.car && A.blink) snd.step?.(0.05);
    A.bw = on;
    BL.forEach((m, i) => {
      m.visible = !!(on && c);
      if (!m.visible) return;
      const f = i < 2 ? 1 : -1,
        w = A.blink > 0 ? 1 : -1,
        s = sin(c.yaw),
        q = cos(c.yaw),
        a = f * (c.h - (i % 2 ? 0.04 : 0.3)),
        b = w * (i % 2 ? 0.68 : 0.88);
      m.position.set(c.x + s * a + q * b, (c.sy ?? gy(c.x, c.z)) + (f > 0 ? 0.66 : 0.82), c.z + q * a - s * b);
      m.rotation.y = c.yaw + (i % 2 ? 0 : PI / 2);
    });
    if ((tick += dt) > 0.05) {
      tick = 0;
      panel();
    }
  }

  // ---------------------------------------------------------------- what the car sees, drawn on its screen
  const cv = $('adC'),
    g = cv.getContext('2d');
  let nearE = [],
    nT = 0,
    nX = 1e9,
    nZ = 1e9,
    txt = '';
  function ui() {
    const box = $('ad'),
      s = st.mode === 'street' && st.hud,
      own = !!P.car && !/trolley|carriage/.test(P.car.type);
    box.hidden = !(s && (own || (A.on && A.mode === 'summon')));
    box.classList.toggle('on', A.on);
    $('adB').setAttribute('aria-pressed', A.on);
    $('adB').firstElementChild.textContent = A.on ? (A.mode === 'summon' ? 'Stop the car' : 'Self-driving') : 'Self-drive';
    for (const b of $('adS').children) b.setAttribute('aria-pressed', +b.dataset.s === A.style);
  }
  const say = () => {
    const q = A.next,
      p = A.plan;
    if (A.why) return A.why;
    if (q && q.s - A.s < 60 && abs(q.th) > 35 * DEG)
      return `Turning ${q.th > 0 ? 'left' : 'right'}${q.tn ? ' onto ' + q.tn : ''}`;
    const e = p?.legs[p.lg[idx]]?.e;
    return e?.n ? 'On ' + e.n : 'Driving';
  };
  function panel() {
    if ($('ad').hidden || !A.on || !A.plan) return;
    const w = say();
    if (w !== txt) $('adT').textContent = txt = w;
    const lm = round((A.lim || 0) * 2.237 * 0.2) * 5;
    $('adL').textContent = lm || '';
    if (!cv.offsetWidth) return;
    const c = A.car,
      p = A.plan,
      R = min(2, devicePixelRatio || 1),
      W = cv.offsetWidth * R,
      H = cv.offsetHeight * R;
    if (cv.width !== round(W)) {
      cv.width = round(W);
      cv.height = round(H);
    }
    const ch = p.hd[min(p.n - 1, idx + 4)];
    A.cy = A.cy == null || !isFinite(A.cy) ? c.yaw : A.cy + wrap(c.yaw + clamp(wrap(ch - c.yaw), -0.35, 0.35) - A.cy) * 0.12;
    const Y = A.cy,
      s = sin(Y),
      q = cos(Y),
      BK = 10,
      UP = 7,
      TI = 0.37,
      ct = cos(TI),
      stt = sin(TI),
      F = W * 0.92,
      pj = (x, z, y = 0) => {
        const dx = x - c.x,
          dz = z - c.z,
          a = dx * s + dz * q + BK,
          b = -dx * q + dz * s,
          h = y - UP,
          d = a * ct - h * stt,
          e = h * ct + a * stt;
        return [W / 2 + (b * F) / max(d, 0.8), H * 0.4 - (e * F) / max(d, 0.8), d];
      };
    g.fillStyle = '#0a1f1b';
    g.fillRect(0, 0, W, H);
    // the streets around
    if ((nT -= 0.05) < 0 || hypot(c.x - nX, c.z - nZ) > 25) {
      nT = 1.5;
      nX = c.x;
      nZ = c.z;
      const S = new Set();
      for (const l of net.near(c.x, c.z, 240)) S.add(l.e);
      for (const l of p.legs) S.add(l.e);
      nearE = [];
      for (const e of S) {
        const Q = [];
        for (let i = 0, n = max(1, ceil(e.len / 6)); i <= n; i++) {
          const d = (e.len * i) / n,
            a = D.along(e, d);
          if (hypot(a[0] - c.x, a[1] + c.z) > 105) {
            if (Q.length && Q[Q.length - 1]) Q.push(null);
            continue;
          }
          const k = e.m ? curbAt(e, d, e.len) : [(e.w || 6.4) / 2, (e.w || 6.4) / 2];
          Q.push([a[0], -a[1], a[3], a[2], k[0], k[1]]);
        }
        if (Q.length > 1) nearE.push([Q, e]);
      }
    }
    const strip = (Q, f) => {
      let o = null;
      for (const a of Q) {
        if (o && a) f(o, a);
        o = a;
      }
    };
    const quad = (a, b, d, e, col) => {
      if (min(a[2], b[2], d[2], e[2]) < 1) return;
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.lineTo(d[0], d[1]);
      g.lineTo(e[0], e[1]);
      g.fill();
    };
    for (const pass of [0, 1])
      for (const [Q] of nearE)
        strip(Q, (a, b) => {
          const m = pass ? 0 : 0.35;
          quad(
            pj(a[0] - a[2] * (a[4] + m), a[1] - a[3] * (a[4] + m)),
            pj(a[0] + a[2] * (a[5] + m), a[1] + a[3] * (a[5] + m)),
            pj(b[0] + b[2] * (b[5] + m), b[1] + b[3] * (b[5] + m)),
            pj(b[0] - b[2] * (b[4] + m), b[1] - b[3] * (b[4] + m)),
            pass ? '#24463f' : '#7fa69a',
          );
        });
    g.lineWidth = max(1, R);
    g.setLineDash([5 * R, 6 * R]);
    g.strokeStyle = '#d9b45a99';
    for (const [Q, e] of nearE)
      if (!e.o && (e.k >= 1 || !e.s)) {
        g.beginPath();
        strip(Q, (a, b) => {
          const A1 = pj(a[0], a[1]),
            B1 = pj(b[0], b[1]);
          if (min(A1[2], B1[2]) < 2) return;
          g.moveTo(A1[0], A1[1]);
          g.lineTo(B1[0], B1[1]);
        });
        g.stroke();
      }
    g.setLineDash([]);
    // the line it will take
    const at = (d, o) => {
      const i = clamp(floor(d / DS), 0, p.n - 2),
        t = clamp(d / DS - i, 0, 1),
        h = p.hd[i];
      return pj(p.x[i] + (p.x[i + 1] - p.x[i]) * t - cos(h) * o, p.z[i] + (p.z[i + 1] - p.z[i]) * t + sin(h) * o);
    };
    const hot = (A.vt ?? 9) < 0.6;
    for (let d = A.s; d < min(p.len, A.s + 66); d += 2) {
      const o = sh,
        f = 1 - (d - A.s) / 66;
      g.globalAlpha = 0.25 + 0.7 * f;
      quad(at(d, o - 0.9), at(d, o + 0.9), at(d + 2.05, o + 0.9), at(d + 2.05, o - 0.9), hot ? '#ff6a4d' : '#36b4ff');
    }
    g.globalAlpha = 1;
    if (A.next && A.next.line > A.s && A.next.line - A.s < 60 && A.next.k !== 'yield' && A.next.k !== 'left')
      quad(
        at(A.next.line, -2),
        at(A.next.line, 2),
        at(A.next.line + 0.6, 2),
        at(A.next.line + 0.6, -2),
        A.next.go && A.sig !== 2 ? '#dfe9e4' : '#ff6a4d',
      );
    // cars as solid blocks, people as posts, far ones first
    const block = (x, z, yaw, h, hw, top, col, roof) => {
      const S = sin(yaw),
        C = cos(yaw),
        k = [
          [1, 1],
          [1, -1],
          [-1, -1],
          [-1, 1],
        ].map(([a, b]) => [x + S * h * a + C * hw * b, z + C * h * a - S * hw * b]),
        lo = k.map((a) => pj(a[0], a[1], 0.15)),
        hi = k.map((a) => pj(a[0], a[1], top));
      if (min(...lo.map((a) => a[2])) < 1.5) return;
      const f = [0, 1, 2, 3].map((i) => [i, (i + 1) % 4]).sort((a, b) => lo[b[0]][2] + lo[b[1]][2] - lo[a[0]][2] - lo[a[1]][2]);
      for (const [a, b] of f) quad(lo[a], lo[b], hi[b], hi[a], col);
      quad(hi[0], hi[1], hi[2], hi[3], roof);
    };
    const O = A.seen.map((o) => [o, (o[0] - c.x) * s + (o[1] - c.z) * q]).sort((a, b) => b[1] - a[1]);
    let self = false;
    const me = () => {
      self = true;
      block(c.x, c.z, c.yaw, c.h, 0.93, 0.85, '#cfd8d3', '#ffffff');
      block(c.x - sin(c.yaw) * 0.3, c.z - cos(c.yaw) * 0.3, c.yaw, c.h * 0.5, 0.75, 1.45, '#8fa39b', '#eef3f0');
    };
    for (const [o, d] of O) {
      if (d < 0 && !self) me();
      if (d < -10 || d > 95) continue;
      if (o[5] === 'ped') {
        const a = pj(o[0], o[1], 0),
          b = pj(o[0], o[1], 1.7);
        if (a[2] < 2) continue;
        g.strokeStyle = o[6] ? '#ff8a5c' : '#f3e2b8';
        g.lineWidth = max(1.5 * R, (0.5 * F) / a[2]);
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(a[0], a[1]);
        g.lineTo(b[0], b[1]);
        g.stroke();
      } else {
        const t = /suv|van|pickup|trolley/.test(o[5]) ? 1.8 : 1.4;
        block(o[0], o[1], o[2], o[3], o[4], t, o[6] ? '#c98a4a' : '#54766d', o[6] ? '#f0b36c' : '#86aaa0');
      }
    }
    if (!self) me();
    // the light or the sign ahead
    if (A.next && (A.next.k === 'sig' || A.next.k === 'stop') && A.next.s - A.s < 85 && A.next.s > A.s - 2) {
      const a = at(A.next.line + 5, 5.2),
        z = clamp((2.1 * F) / max(a[2], 6), 9 * R, 26 * R);
      if (a[2] > 2) {
        const y = a[1] - z * 2.4,
          x = clamp(a[0], z * 1.5, W - z * 1.5);
        if (A.next.k === 'sig') {
          g.fillStyle = '#08110f';
          g.beginPath();
          g.roundRect(x - z * 0.55, y - z * 1.3, z * 1.1, z * 2.6, z * 0.3);
          g.fill();
          ['#ff4b36', '#ffc533', '#35d07f'].forEach((k, i) => {
            g.fillStyle = (A.sig === 2 ? 0 : A.sig === 1 ? 1 : 2) === i ? k : '#2a3a36';
            g.beginPath();
            g.arc(x, y + (i - 1) * z * 0.8, z * 0.33, 0, 7);
            g.fill();
          });
        } else {
          g.fillStyle = '#d8301f';
          g.beginPath();
          for (let i = 0; i < 8; i++) g.lineTo(x + cos((i + 0.5) * 0.7854) * z, y + sin((i + 0.5) * 0.7854) * z);
          g.fill();
          g.fillStyle = '#fff';
          g.fillRect(x - z * 0.55, y - z * 0.12, z * 1.1, z * 0.24);
        }
      }
    }
    // blinker arrows
    if (A.blink && T % 0.75 < 0.4) {
      const x = W / 2 - A.blink * W * 0.4,
        y = H * 0.12,
        z = 9 * R;
      g.fillStyle = '#4fe08f';
      g.beginPath();
      g.moveTo(x - A.blink * z, y);
      g.lineTo(x + A.blink * z * 0.6, y - z);
      g.lineTo(x + A.blink * z * 0.6, y + z);
      g.fill();
    }
  }
  $('adB').onclick = (e) => {
    toggle();
    e.currentTarget.blur();
  };
  $('adS').onclick = (e) => {
    const s = e.target.dataset?.s;
    if (s == null) return;
    A.style = +s;
    try {
      localStorage.setItem('drive-style', s);
    } catch {}
    // the same line at the new pace
    if (A.on && A.plan) {
      const p = A.plan,
        k = ST();
      for (let i = 0; i < p.n; i++) p.v[i] = min(p.lim[i] * k.v, max(2.6, sqrt(k.lat / max(abs(p.cv[i]), 1e-4))));
      for (let i = p.n - 2; i >= 0; i--) p.v[i] = min(p.v[i], sqrt(p.v[i + 1] ** 2 + 2 * k.b * 0.8 * DS));
    }
    ui();
    e.target.blur();
  };
  return Object.assign(A, {
    engage,
    disengage,
    toggle,
    summon,
    ui,
    planner: PN,
    net,
    // what the player does at the wheel wins
    input(gas, steer, hand) {
      if (!A.on || A.car !== P.car) return false;
      if (abs(steer) > 0.3 || gas < -0.3 || hand) {
        disengage('you');
        return false;
      }
      boost = gas > 0.3 ? 1 : 0;
      return true;
    },
    drive: step,
    hit(k) {
      if (A.on && k > 1.2) A.log.hits++;
    },
    // on its way to you, with nobody in it
    remote(dt) {
      const c = A.car;
      if (!A.on || c === P.car) return;
      const I = step(dt);
      if (!A.on || !I) return;
      const r = city.motor(c, dt, I, P);
      A.hit(r.impact);
      c.gas = I.gas;
    },
    show,
  });
}

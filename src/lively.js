// A city that is busy without you: people in twos and threes who talk, stop, look at their phones, get in cars and drive off;
// yards that get mown and porches that fill up in the evening; and everybody turning round when something happens.
import * as THREE from 'three';
import { U } from './world.js';
import { CL } from './actors.js';
import { turnQ } from './wreck.js';
import * as SAY from './talk.js';
const { sin, cos, atan2, min, max, abs, hypot, random, floor, PI, sign } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  wrap = (a) => atan2(sin(a), cos(a)),
  pick = (a) => a[(random() * a.length) | 0];

// how full the streets are at each hour, weekday and weekend
const DAY = [
    0.3, 0.18, 0.12, 0.08, 0.08, 0.14, 0.3, 0.55, 0.75, 0.75, 0.8, 0.9, 1, 1, 0.9, 0.9, 0.95, 1, 1, 0.95, 0.85, 0.72, 0.58, 0.42,
  ],
  END = [0.6, 0.5, 0.35, 0.14, 0.08, 0.1, 0.2, 0.36, 0.55, 0.8, 0.95, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.95, 0.88, 0.75];
export const busy = (h, d) => {
  const T = d === 0 || d === 6 || (d === 5 && h > 17) ? END : DAY,
    i = floor(h) % 24,
    f = h - floor(h);
  return T[i] * (1 - f) + T[(i + 1) % 24] * f;
};

export function lively({ D, net, city, LF, gy, P, st, snd, cam, solids, SO, scene, LITE, $ }) {
  const { peds, cars, traffic, crowd } = city,
    who = { x: 0, z: 0 };
  let t = 0,
    wet = 0;

  // ---------------------------------------------------------------- captions over people's heads
  const box = $('talk'),
    NB = LITE ? 3 : 5,
    slots = Array.from({ length: NB }, () => {
      const e = document.createElement('p');
      e.hidden = true;
      box.append(e);
      return { e, o: null, t: 0, w: '' };
    }),
    v3 = new THREE.Vector3();
  const pos = (o) => o.at?.() || [o.x, gy(o.x, o.z) + 1.95, o.z];
  function say(o, w, s = 0, loud = 0) {
    if (!w || /sky|title|load/.test(st.mode)) return false;
    const q = pos(o),
      d = hypot(q[0] - cam.position.x, q[2] - cam.position.z);
    if (d > (loud ? 34 : 15)) return false;
    let b = slots.find((x) => x.o === o) || slots.find((x) => x.t <= 0);
    if (!b && loud) b = slots.reduce((a, c) => (c.t < a.t ? c : a));
    if (!b) return false;
    b.o = o;
    b.t = s || 1.5 + w.length * 0.052;
    b.r = loud ? 38 : 17;
    b.e.textContent = b.w = w;
    // the voice under the words
    const a = pan(q[0], q[2]),
      f = o.f0 || (o.f0 = 95 + random() * 125),
      n = min(7, max(1, round3(w.length / 9)));
    for (let i = 0; i < n; i++)
      setTimeout(
        () =>
          snd.hey(
            f * (0.92 + random() * 0.2),
            (loud ? 0.2 : 0.09) / (1 + d * 0.13),
            a,
            i === n - 1 && /\?$/.test(w) ? 1 : random() - 0.5,
          ),
        i * 190 + random() * 60,
      );
    return true;
  }
  const round3 = Math.round;
  const pan = (x, z) => {
    v3.set(x, cam.position.y, z).sub(cam.position);
    const e = cam.matrixWorld.elements,
      l = v3.length() || 1;
    return clamp((v3.x * e[0] + v3.z * e[2]) / l, -1, 1) * 0.8;
  };
  function captions(dt) {
    const show = st.hud !== false && st.mode !== 'sky' && !/load|intro|title/.test(st.mode);
    const W = innerWidth,
      H = innerHeight,
      put = [];
    for (const b of slots) {
      if (b.t > 0) b.t -= dt;
      if (b.t <= 0 || !show) {
        if (!b.e.hidden) b.e.hidden = true;
        if (b.t <= 0) b.o = null;
        continue;
      }
      const q = pos(b.o);
      v3.set(q[0], q[1], q[2]);
      const d = v3.distanceTo(cam.position);
      v3.project(cam);
      const off = v3.z > 1 || d > b.r + 4 || abs(v3.x) > 0.98 || abs(v3.y) > 0.98;
      b.e.hidden = off;
      if (off) continue;
      let x = (v3.x * 0.5 + 0.5) * W,
        y = (0.5 - v3.y * 0.5) * H;
      for (const o of put) if (abs(o[0] - x) < 190 && abs(o[1] - y) < 40) y = o[1] - 42;
      put.push([x, y]);
      b.e.style.opacity = clamp(min(b.t * 4, (b.r + 4 - d) / 4), 0, 1);
      b.e.style.transform = `translate(-50%,-100%) translate(${clamp(x, 110, W - 110).toFixed(1)}px,${clamp(y, 64, H - 40).toFixed(1)}px)`;
    }
  }

  // ---------------------------------------------------------------- who walks with whom
  const free = peds.filter((p) => !p.jog),
    parties = [];
  for (let i = 0; i < free.length - 3;) {
    const r = random(),
      n = r < 0.42 ? 2 : r < 0.52 ? 3 : 1;
    if (n > 1) {
      const G = { m: free.slice(i, i + n), t: random() * 12, chat: null, k: 0 };
      G.m.forEach((p, j) => {
        p.party = G;
        if (j) p.lead = G.m[0];
        p.side = j === 1 ? 0.72 : -0.72;
      });
      G.m[0].v = min(G.m[0].v, 1.25);
      parties.push(G);
    }
    i += n;
  }
  // two joggers are better than one
  const jog = peds.filter((p) => p.jog);
  for (let i = 0; i + 1 < jog.length; i += 3) {
    jog[i + 1].lead = jog[i];
    jog[i + 1].side = 0.85;
    jog[i + 1].v = jog[i].v;
  }

  function party(G, dt) {
    const a = G.m[0],
      d = hypot(a.x - who.x, a.z - who.z);
    if (a.hide || d > 60 || G.m.some((p) => p.fall)) {
      if (G.stop) end(G);
      return;
    }
    G.t -= dt;
    if (G.stop) {
      // standing in a ring, facing in
      G.stop -= dt;
      let cx = 0,
        cz = 0;
      for (const p of G.m) {
        cx += p.x / G.m.length;
        cz += p.z / G.m.length;
      }
      G.m.forEach((p, i) => {
        p.wait = 0.5;
        p.look = p.gaze > 0 ? p.look : atan2(cx - p.x, cz - p.z);
        p.pose =
          p.gaze > 0 ? p.gp || 0 : i === G.sp ? CL(i % 2 ? 'talk1' : 'talk2') : CL(['bus1', 'laugh', 'bus2'][(i + G.k) % 3]);
      });
      if (G.stop < 0 && !G.chat) end(G);
    } else if (G.t < 0 && !a.cross && !a.flee && wet < 0.5) {
      G.t = 18 + random() * 40;
      if (random() < 0.6) G.stop = 9 + random() * 16;
    }
    // the conversation goes on, walking or standing, as long as you can hear it
    if (d < 15 && !P.car) {
      if (!G.chat && (G.c = (G.c ?? random() * 4) - dt) < 0) {
        G.chat = pick(SAY.CHATS);
        G.i = 0;
        G.n = 0.2;
      }
    }
    if (G.chat && !G.hush) {
      if ((G.n -= dt) < 0) {
        if (G.i >= G.chat.length || d > 22) {
          G.chat = null;
          G.c = 5 + random() * 9;
        } else {
          const w = G.chat[G.i];
          G.sp = G.i % 2;
          say(G.m[G.sp], w);
          G.n = 1.35 + w.length * 0.05;
          G.i++;
          G.k++;
        }
      }
    }
    if (G.hush > 0 && (G.hush -= dt) <= 0) {
      G.hush = 0;
      say(G.m[0], pick(SAY.BACK));
      G.n = 1.6;
    }
  }
  function end(G) {
    G.stop = 0;
    G.sp = -1;
    for (const p of G.m) {
      p.pose = 0;
      p.wait = 0;
    }
  }

  // ---------------------------------------------------------------- on their own: a phone, a drink, a look around
  const arm = (q, T, mul) => {
    // an umbrella arm: elbow in, forearm up
    const a = mul(q[1], turnQ(1, 0, 0, -0.45)),
      b = mul(q[1], turnQ(1, 0, 0, -2.35));
    for (let i = 0; i < 4; i++) {
      q[3][i] = a[i];
      q[4][i] = b[i];
    }
  };
  let sc = 0;
  function solo(dt) {
    // a few people a frame is plenty
    for (let k = 0; k < 6; k++) {
      const p = peds[(sc = (sc + 1) % peds.length)];
      if (p.hide || p.fall) continue;
      const d = hypot(p.x - who.x, p.z - who.z);
      if (wet > 0.45 && !p.jog) {
        if (p.umb == null) p.umb = p.i % 5 < 3 ? 1 : 0;
      } else p.umb = null;
      crowd.look[p.i] = p.umb ? arm : p.fall ? p.fall.fx : null;
      if (d > 60 || p.party || p.jog || p.lead) continue;
      if (p.act) {
        if ((p.act.t -= dt * (peds.length / 6)) < 0 || p.flee > 0) {
          p.act = null;
          p.pose = 0;
          p.wait = 0;
        } else {
          p.wait = max(p.wait || 0, 0.4);
          p.look = p.act.y;
        }
      } else if (!p.cross && !(p.gaze > 0) && random() < 0.045 && !p.errand) {
        const c = pick(['phone', 'phone', 'drink', 'lookout', 'photo', 'stretch', 'idle2']);
        p.act = { t: 5 + random() * 11, c, y: p.yaw + (random() - 0.5) * 2 };
        p.pose = c === 'photo' ? 3 : CL(c);
        if (c === 'phone' && d < 15 && random() < 0.7) say(p, pick(SAY.PHONE));
      }
    }
  }

  // ---------------------------------------------------------------- turning to look
  function look(x, z, r, words, kind = 0) {
    let n = 0;
    const L = [];
    for (const p of peds) {
      if (p.hide || p.fall || p.flee > 0.3) continue;
      const d = hypot(p.x - x, p.z - z);
      if (d > r) continue;
      p.gaze = 2.6 + random() * 4 + (kind ? 2 : 0);
      p.gx = x;
      p.gz = z;
      p.gl = 0.15 + random() * 0.7 + d * 0.018;
      p.gp =
        kind && random() < 0.4 ? 3 : CL(pick(kind ? ['lookout', 'shout', 'expect', 'idle2', 'laugh'] : ['lookout', 'idle1']));
      L.push(p);
      n++;
    }
    L.sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z));
    if (words)
      L.slice(0, kind ? 3 : 1).forEach((p, i) => setTimeout(() => say(p, pick(words), 0, 1), 350 + i * 1100 + random() * 500));
    return n;
  }
  function gaze(dt) {
    for (const p of peds) {
      if (!(p.gaze > 0)) continue;
      if (p.hide || p.fall || p.flee > 0 || p.cross) {
        if (p.flee > 0) continue;
        p.gaze = 0;
        p.pose = 0;
        continue;
      }
      if (p.gl > 0) {
        p.gl -= dt;
        continue;
      }
      p.gaze -= dt;
      p.wait = 0.4;
      p.look = atan2(p.gx - p.x, p.gz - p.z);
      p.pose = p.gp;
      if (p.gaze <= 0) {
        p.pose = 0;
        p.wait = 0;
      }
    }
  }

  // ---------------------------------------------------------------- you, on foot, among them
  let nearT = 0;
  function manners(dt) {
    if (P.car || P.in || st.mode !== 'street') return;
    if ((nearT -= dt) > 0) return;
    nearT = 0.12;
    const eve = st.hour > 17.5 || st.hour < 5;
    for (const p of peds) {
      const dx = P.x - p.x,
        dz = P.z - p.z,
        d2 = dx * dx + dz * dz;
      if (d2 > 30 || p.hide || p.fall) {
        if (p.crd) p.crd = max(0, p.crd - 0.05);
        continue;
      }
      const d = Math.sqrt(d2),
        inF = cos(atan2(dx, dz) - p.yaw) > 0.2;
      if (d < 1.7 && !p.jog) p.crd = (p.crd || 0) + 0.12;
      else if (p.crd) p.crd = max(0, p.crd - 0.02);
      p.met = p.met || 0;
      if (!p.met && d < 3.4 && inF && !p.party?.chat && random() < 0.05) {
        p.met = 1;
        p.gaze = 1.1;
        p.gx = P.x;
        p.gz = P.z;
        p.gl = 0;
        p.gp = random() < 0.4 ? CL('wave') : 0;
        say(p, pick(eve ? SAY.EVE : SAY.HELLO));
      } else if (p.crd > 1.6 && p.met < 3) {
        p.met = 3;
        p.gaze = 2.2;
        p.gx = P.x;
        p.gz = P.z;
        p.gl = 0;
        p.gp = 0;
        if (p.party) p.party.hush = 2.6;
        say(p, pick(SAY.CLOSE), 0, 1);
      } else if (p.crd > 4.2 && p.met === 3) {
        // had enough of you, and remembers it
        p.met = 4;
        say(p, pick(SAY.GO), 0, 1);
        p.gaze = 0;
        p.pose = 0;
        p.wait = 0;
        p.act = null;
        if (p.party?.stop) end(p.party);
        p.hurry = 9;
        const dot = p.dx * dx + p.dz * dz;
        if (dot > 0) p.dir *= -1;
      }
    }
  }

  // ---------------------------------------------------------------- errands: out of a car, into a car
  let erT = 6;
  const door = (c, s = 1) => [
    c.x + cos(c.yaw) * (c.hw + 0.55) * s + sin(c.yaw) * 0.25,
    c.z - sin(c.yaw) * (c.hw + 0.55) * s + cos(c.yaw) * 0.25,
  ];
  function laneFor(c) {
    // the lane beside a parked car, pointing the way the car points
    let b = 7,
      r = null;
    for (const l of net.near(c.x, c.z, 170)) {
      if (l.len < 14) continue;
      for (let i = 0; i < l.p.length - 1; i++) {
        const a = l.p[i],
          q = l.p[i + 1],
          ux = q[0] - a[0],
          uz = q[1] - a[1],
          L2 = ux * ux + uz * uz || 1,
          k = clamp(((c.x - a[0]) * ux + (c.z - a[1]) * uz) / L2, 0, 1),
          d = hypot(a[0] + ux * k - c.x, a[1] + uz * k - c.z);
        if (d < b && cos(atan2(ux, uz) - c.yaw) > 0.8) {
          b = d;
          r = [l, l.c[i] + k * Math.sqrt(L2), d];
        }
      }
    }
    return r;
  }
  const clear = (c, l, s) =>
    !traffic.some(
      (o) =>
        o !== c &&
        abs(o.x - c.x) < 40 &&
        abs(o.z - c.z) < 40 &&
        o.lane === l &&
        !o.turn &&
        o.s > s - 26 - (o.v || 0) * 2 &&
        o.s < s + 9,
    ) && !(P.car && hypot(P.car.x - c.x, P.car.z - c.z) < 9);
  function errands(dt) {
    for (const p of peds) {
      const e = p.errand;
      if (!e) continue;
      const c = e.c;
      e.t += dt;
      if (e.k === 'in') {
        // walking to the car
        if (e.t > 26 || p.fall || p.flee > 0 || !c.parked || c === P.car || c.live) {
          p.errand = null;
          c.want = 0;
          continue;
        }
        const q = door(c);
        if (hypot(p.x - q[0], p.z - q[1]) < 0.75) {
          p.errand = null;
          p.hideT = 2.5;
          const g = pan(c.x, c.z);
          if (hypot(c.x - who.x, c.z - who.z) < 30) snd.door();
          c.leave = 1.6 + random() * 2;
          c.on = 1;
          leaving.push(c);
          // and that person's day goes on somewhere else
          p.x = c.x;
          p.z = c.z;
          p.gone = 1;
        }
      }
    }
    for (let i = leaving.length - 1; i >= 0; i--) {
      const c = leaving[i];
      if (c === P.car || c.live || !c.parked) {
        leaving.splice(i, 1);
        c.want = 0;
        continue;
      }
      if ((c.leave -= dt) > 0) continue;
      const r = laneFor(c);
      if (!r || r[1] > r[0].len - 8) {
        c.on = 0;
        c.want = 0;
        leaving.splice(i, 1);
        continue;
      }
      if (!clear(c, r[0], r[1])) {
        c.leave = 0.8;
        continue;
      }
      leaving.splice(i, 1);
      Object.assign(c, {
        parked: 0,
        traffic: 1,
        lane: r[0],
        s: min(r[0].len - 1, r[1] + 1.5),
        v: 0.4,
        vm: 8 + random() * 4,
        turn: null,
        next: null,
        rel: null,
        rec: 3.2,
        wait: 0,
        want: 0,
        born: 1,
      });
      traffic.push(c);
      // keep the number of cars moving the same
      let f = -1,
        fd = 150;
      traffic.forEach((o, j) => {
        const d = hypot(o.x - who.x, o.z - who.z);
        if (j > 1 && d > fd && o !== c && !o.knock) {
          fd = d;
          f = j;
        }
      });
      if (f >= 0) {
        const o = traffic[f];
        if (o.rel != null && net.occ[o.rel] === o) net.occ[o.rel] = null;
        traffic.splice(f, 1);
        cars.splice(cars.indexOf(o), 1);
      }
    }
    // somebody pulls in, gets out and walks away
    for (let i = traffic.length - 1; i > 1; i--) {
      const c = traffic[i],
        k = c.pullIn;
      if (!k) continue;
      k.t += dt;
      const f = min(1, k.t / 3.4),
        e = f * f * (3 - 2 * f);
      c.x = k.a[0] + (k.b[0] - k.a[0]) * f;
      c.z = k.a[1] + (k.b[1] - k.a[1]) * f;
      const s = e - f;
      c.x += (k.b[0] - k.a[0] - k.f[0] * k.l) * s;
      c.z += (k.b[1] - k.a[1] - k.f[1] * k.l) * s;
      c.yaw = k.y + sin(f * PI) * -0.16;
      c.v = (k.l / 3.4) * (1 - f);
      c.spin += (k.l / 3.4) * dt * 3 * (1.2 - f);
      if (f >= 1) {
        c.pullIn = null;
        c.v = 0;
        c.vx = c.vz = 0;
        c.parked = 1;
        c.traffic = 0;
        c.brake = 0;
        c.lane = c.turn = c.next = null;
        c.want = 1;
        traffic.splice(i, 1);
        setTimeout(
          () => {
            c.on = 0;
            c.want = 0;
            const q = door(c),
              p = peds.find((o) => (o.gone || hypot(o.x - who.x, o.z - who.z) > 60) && !o.party && !o.jog && !o.hide && !o.lead);
            if (!p || c === P.car) return;
            if (hypot(c.x - who.x, c.z - who.z) < 30) snd.door();
            p.gone = 0;
            p.hideT = 0;
            p.x = q[0];
            p.z = q[1];
            p.yaw = c.yaw + PI / 2;
            p.ux = p.uz = 0;
            city.nearWalk?.(p);
          },
          900 + random() * 900,
        );
      }
    }
    if (traffic.length < full) city.more(who);
    if ((erT -= dt) > 0) return;
    erT = 2.2 + random() * 3.5;
    if (random() < 0.55) {
      // someone is done here
      const C = cars.filter(
          (c) =>
            c.parked &&
            !c.live &&
            !c.mine &&
            !c.want &&
            c !== P.car &&
            c.type !== 'cabrio' &&
            hypot(c.x - who.x, c.z - who.z) < 60 &&
            hypot(c.x - who.x, c.z - who.z) > 9,
        ),
        c = [0, 1, 2, 3].map(() => pick(C)).find((o) => o && laneFor(o));
      if (!c) return;
      const q = door(c);
      let b = 26,
        p = null;
      for (const o of peds) {
        if (o.hide || o.party || o.jog || o.lead || o.cross || o.errand || o.fall || o.gone || o.gaze > 0) continue;
        const d = hypot(o.x - q[0], o.z - q[1]);
        if (d < b && d > 3) {
          b = d;
          p = o;
        }
      }
      if (!p) return;
      c.want = 1;
      p.act = null;
      p.pose = 0;
      p.wait = 0;
      p.errand = { k: 'in', c, t: 0, to: () => door(c) };
    } else {
      // someone is just getting here
      for (const c of traffic) {
        if (c.pullIn || c.turn || c.knock || !c.lane || /trolley|carriage/.test(c.type) || !(c.v > 2) || c.v > 13) continue;
        const d = hypot(c.x - who.x, c.z - who.z);
        if (d > 75 || d < 12 || c.lane.len - c.s < 26) continue;
        const e = c.lane.e,
          R = e.s ? 0 : (e.w || 6.4) / 2 - 1.05 - abs(c.lane.off);
        if (e.s || R < 1.3) {
          continue;
        }
        const fx = sin(c.yaw),
          fz = cos(c.yaw),
          l = 13,
          bx = c.x + fx * l - fz * R,
          bz = c.z + fz * l + fx * R;
        if (
          solids.push(bx, bz, 1.05) ||
          solids.push(bx + fx * 2, bz + fz * 2, 1.05) ||
          solids.push(bx - fx * 2, bz - fz * 2, 1.05)
        )
          continue;
        if (cars.some((o) => o !== c && abs(o.x - bx) < 7 && abs(o.z - bz) < 7 && hypot(o.x - bx, o.z - bz) < 5.6)) continue;
        if (c.rel != null && net.occ[c.rel] === c) net.occ[c.rel] = null;
        c.rel = null;
        c.pullIn = { a: [c.x, c.z], b: [bx, bz], f: [fx, fz], l, y: atan2(fx, fz), t: 0 };
        break;
      }
    }
  }
  const leaving = [],
    full = traffic.length;

  // ---------------------------------------------------------------- yards and driveways
  const col = (h) => new THREE.Color(h),
    prop = (parts, n) => {
      // boxes and tubes, one colour each, merged by hand
      const G = [];
      for (const [g, c, x, y, z, rx = 0, ry = 0, rz = 0] of parts) {
        const q = g.toNonIndexed ? g.toNonIndexed() : g;
        q.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
        const k = col(c),
          a = new Float32Array(q.attributes.position.count * 3);
        for (let i = 0; i < a.length; i += 3) a.set([k.r, k.g, k.b], i);
        q.setAttribute('color', new THREE.BufferAttribute(a, 3));
        G.push(q);
      }
      const N = G.reduce((s, q) => s + q.attributes.position.count, 0),
        o = new THREE.BufferGeometry();
      for (const [k, s] of [
        ['position', 3],
        ['normal', 3],
        ['color', 3],
      ]) {
        const a = new Float32Array(N * s);
        let i = 0;
        for (const q of G) {
          a.set(q.attributes[k].array, i);
          i += q.attributes[k].array.length;
        }
        o.setAttribute(k, new THREE.BufferAttribute(a, s));
      }
      const m = new THREE.InstancedMesh(
        o,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: THREE.DoubleSide }),
        n,
      );
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
      return m;
    },
    Bx = (a, b, c) => new THREE.BoxGeometry(a, b, c),
    Cy = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n),
    PR = {
      mower: prop(
        [
          [Bx(0.52, 0.16, 0.66), '#b3281e', 0, 0.2, 0],
          [Cy(0.14, 0.16, 0.16), '#1c1e20', 0, 0.36, 0.05],
          [Cy(0.09, 0.09, 0.05), '#111', 0.29, 0.1, 0.26, 0, 0, PI / 2],
          [Cy(0.09, 0.09, 0.05), '#111', -0.29, 0.1, 0.26, 0, 0, PI / 2],
          [Cy(0.11, 0.11, 0.05), '#111', 0.29, 0.12, -0.26, 0, 0, PI / 2],
          [Cy(0.11, 0.11, 0.05), '#111', -0.29, 0.12, -0.26, 0, 0, PI / 2],
          [Bx(0.025, 0.025, 1.05), '#2a2d30', 0.22, 0.6, -0.72, 0.75],
          [Bx(0.025, 0.025, 1.05), '#2a2d30', -0.22, 0.6, -0.72, 0.75],
          [Bx(0.48, 0.03, 0.03), '#111', 0, 0.96, -1.1],
        ],
        4,
      ),
      chair: prop(
        [
          [Bx(0.56, 0.03, 0.5), '#2f6b57', 0, 0.4, 0],
          [Bx(0.56, 0.62, 0.03), '#2f6b57', 0, 0.72, -0.29, -0.28],
          [Bx(0.03, 0.4, 0.03), '#c9ccc8', 0.27, 0.2, 0.22],
          [Bx(0.03, 0.4, 0.03), '#c9ccc8', -0.27, 0.2, 0.22],
          [Bx(0.03, 0.42, 0.03), '#c9ccc8', 0.27, 0.2, -0.24],
          [Bx(0.03, 0.42, 0.03), '#c9ccc8', -0.27, 0.2, -0.24],
          [Bx(0.05, 0.03, 0.5), '#c9ccc8', 0.31, 0.62, -0.02],
          [Bx(0.05, 0.03, 0.5), '#c9ccc8', -0.31, 0.62, -0.02],
        ],
        18,
      ),
      cooler: prop(
        [
          [Bx(0.56, 0.3, 0.34), '#c4402f', 0, 0.17, 0],
          [Bx(0.58, 0.07, 0.36), '#efece4', 0, 0.355, 0],
        ],
        6,
      ),
      grill: prop(
        [
          [new THREE.SphereGeometry(0.3, 18, 9, 0, 2 * PI, PI / 2, PI / 2), '#17181a', 0, 0.86, 0],
          [Cy(0.3, 0.3, 0.02, 18), '#3a2a22', 0, 0.86, 0],
          [Bx(0.025, 0.8, 0.025), '#8d9396', 0.2, 0.36, 0.12, 0, 0, 0.18],
          [Bx(0.025, 0.8, 0.025), '#8d9396', -0.2, 0.36, 0.12, 0, 0, -0.18],
          [Bx(0.025, 0.8, 0.025), '#8d9396', 0, 0.36, -0.22, -0.18],
          [new THREE.SphereGeometry(0.31, 18, 8, 0, 2 * PI, 0, PI / 2), '#17181a', 0.02, 0.98, -0.34, -1.25],
        ],
        4,
      ),
      bucket: prop(
        [
          [Cy(0.15, 0.12, 0.27, 16), '#3c6fa8', 0, 0.135, 0],
          [Cy(0.14, 0.14, 0.02, 16), '#dfeaf0', 0, 0.25, 0],
        ],
        4,
      ),
      bin: prop(
        [
          [Bx(0.56, 0.92, 0.62), '#2c4a3a', 0, 0.52, 0],
          [Bx(0.6, 0.06, 0.7), '#223c2f', 0, 1.01, 0.01],
          [Cy(0.12, 0.12, 0.06), '#111', 0.24, 0.12, -0.3, 0, 0, PI / 2],
          [Cy(0.12, 0.12, 0.06), '#111', -0.24, 0.12, -0.3, 0, 0, PI / 2],
        ],
        26,
      ),
      umb: prop(
        [
          [new THREE.ConeGeometry(0.56, 0.24, 9, 1, true), '#ffffff', 0, 0.12, 0],
          [Cy(0.008, 0.008, 0.86, 6), '#3a3a3a', 0, -0.26, 0],
        ],
        60,
      ),
    };
  PR.umb.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(60 * 3).fill(1), 3);
  const UC = ['#20242a', '#7a1f28', '#27466b', '#2f5a45', '#c9a24a', '#8a8f96', '#b5483b'].map(col),
    M4 = new THREE.Matrix4(),
    q0 = new THREE.Quaternion(),
    e0 = new THREE.Euler(0, 0, 0, 'YXZ'),
    s0 = new THREE.Vector3(1, 1, 1),
    cnt = {};
  const place = (k, x, y, z, yaw = 0, pit = 0) => {
    const m = PR[k],
      i = (cnt[k] = (cnt[k] || 0) + 1) - 1;
    if (i >= m.instanceMatrix.count) return -1;
    m.setMatrixAt(i, M4.compose(v3.set(x, y, z), q0.setFromEuler(e0.set(pit, yaw, 0)), s0));
    return i;
  };
  const SK = ['#7c4c30', '#f0cdb0', '#55341f', '#e2b18c', '#a56c47', '#3f2618', '#c98f68'],
    TP = ['#6b8fb0', '#e9e4d8', '#b5483b', '#d8a441', '#4c7a5d', '#8d6b9c', '#26282c', '#d98f6a'],
    who1 = (o = {}) => ({ skin: pick(SK), top: pick(TP), dress: 0, ...o }),
    yards = [],
    bins = [];
  const KINDS = {
    // [hours, weight, needs a house close by]
    mow: { h: [8, 19.5], w: 1.3, r: 4.5 },
    water: { h: [7, 20], w: 1, r: 2 },
    wash: { h: [9, 19], w: 1, r: 2.4 },
    chat: { h: [8, 21], w: 1.4, r: 1.5 },
    porch: { h: [15.5, 22.5], w: 1.6, r: 2.2 },
    grill: { h: [11.5, 21], w: 1.1, r: 2.4 },
    sweep: { h: [7, 19], w: 1, r: 1.8 },
    walkers: { h: [6, 22], w: 1.4, r: 1 },
  };
  let yT = 0;
  const say2 = (s, i, w) => say(s.v[i], w);
  function yard() {
    // a front yard on a quiet street, close enough to come across
    const a = random() * 2 * PI,
      r = 34 + random() * 85,
      n = D.nearest(who.x + sin(a) * r, -(who.z + cos(a) * r), 45, 1);
    if (!n || !n.e.s || n.e.k > 1.6 || n.e.k < 1 || n.e.len < 12 || !n.e.m) return;
    const sd = random() < 0.5 ? 1 : -1,
      s = clamp(n.s, 3, n.e.len - 3),
      q = D.along(n.e, s),
      i = min(n.e.m.n - 1, round3((s / n.e.len) * (n.e.m.n - 1))),
      cb = (sd > 0 ? n.e.m.R[i] : n.e.m.L[i]) / 10,
      L = Object.entries(KINDS).filter(([, k]) => st.hour >= k.h[0] && st.hour < k.h[1]);
    let w = random() * L.reduce((x, k) => x + k[1].w, 0),
      kd = null;
    for (const [k, o] of L)
      if ((w -= o.w) < 0) {
        kd = k;
        break;
      }
    if (kd === 'walkers' && n.e.len < 70) kd = null;
    if (!kd || (kd === 'mow' && yards.some((y) => y.kind === 'mow'))) return;
    const K = KINDS[kd],
      o = cb + (kd === 'walkers' ? 0.9 : 3 + K.r + random() * 2),
      u = q[0] + q[3] * sd * o,
      v = q[1] - q[2] * sd * o,
      x = u,
      z = -v;
    if (hypot(x - who.x, z - who.z) < 26 || yards.some((y) => hypot(y.x - x, y.z - z) < 24)) return;
    for (let k = 0; k < 6; k++) {
      const b = (k / 6) * 6.28;
      if (solids.push(x + sin(b) * K.r * 0.8, z + cos(b) * K.r * 0.8, 0.5)) return;
    }
    if (kd !== 'wash' && kd !== 'walkers' && SO.soft(x, z) !== 0) return;
    // there has to be a house behind it
    let house = false;
    for (let k = 4; k < 22 && !house; k += 2) house = !!solids.push(u + q[3] * sd * k, -(v - q[2] * sd * k), 0.4);
    if (!house && kd !== 'walkers') return;
    const yr = atan2(-q[3] * sd, -q[2] * sd), // facing the street
      along = [q[2], -q[3]],
      into = [q[3] * sd, q[2] * sd],
      Y = { kind: kd, x, z, y: yr, al: along, ins: into, t: 0, n: random() * 5, v: [] },
      sp = { id: 'yard', name: '', at: [u, v], days: null, months: null, h: K.h, quiet: 1, ppl: [], step: null };
    const P1 = (dx, dz, y, c, f, more = {}) => {
      const X = x + along[0] * dx + into[0] * dz,
        Z = z + along[1] * dx + into[1] * dz,
        p = { p: [X, -Z], y, c, f: who1(f), ...more };
      sp.ppl.push(p);
      Y.v.push({ p, at: () => [p.p[0], gy(p.p[0], -p.p[1]) + (p.c.startsWith('picnic') ? 1.4 : 1.95), -p.p[1]] });
      return p;
    };
    if (kd === 'mow') {
      const p = P1(0, 0, 0, 'walk2', { hat: 1 }, { walk: 1, ph: 0 });
      sp.step = (s2, tt) => {
        const w2 = 3.4,
          row = 7.2,
          d = (tt * 0.95 + Y.n * 9) % (row * 8),
          k = floor(d / row),
          f = (d % row) / row,
          dir = k % 2 ? -1 : 1,
          a1 = (f - 0.5) * row * dir,
          b1 = (k / 7 - 0.5) * w2,
          X = x + along[0] * a1 + into[0] * b1,
          Z = z + along[1] * a1 + into[1] * b1;
        p.p = [X, -Z];
        const ty = atan2(along[0] * dir, along[1] * dir);
        p.y += wrap(ty - p.y) * 0.2;
        p.ph = ((tt * 0.95) / 1.25) * 2 * PI;
      };
    } else if (kd === 'water') P1(0, 0, atan2(into[0], into[1]) + 0.4, 'drink', {});
    else if (kd === 'wash') {
      const c = cars
        .filter((c2) => c2.parked && !c2.mine && !c2.want && hypot(c2.x - x, c2.z - z) < 26 && c2 !== P.car)
        .sort((a1, b1) => hypot(a1.x - x, a1.z - z) - hypot(b1.x - x, b1.z - z))[0];
      if (!c) return;
      const d = door(c, random() < 0.5 ? 1 : -1);
      if (solids.push(d[0], d[1], 0.3)) return;
      Y.x = d[0];
      Y.z = d[1];
      sp.at = [d[0], -d[1]];
      const p = { p: [d[0], -d[1]], y: atan2(c.x - d[0], c.z - d[1]), c: 'sweep', f: who1() };
      sp.ppl.push(p);
      Y.v.push({ p, at: () => [p.p[0], gy(p.p[0], -p.p[1]) + 1.95, -p.p[1]] });
      Y.car = c;
    } else if (kd === 'chat') {
      P1(-0.6, 0, atan2(along[0], along[1]), 'talk1');
      P1(0.6, 0, atan2(-along[0], -along[1]), 'talk2');
    } else if (kd === 'porch') {
      P1(-0.75, 0, yr + 0.25, 'picnic0');
      P1(0.75, 0, yr - 0.25, 'picnic1');
    } else if (kd === 'grill') {
      P1(0, 0.75, yr, 'talk2');
      P1(1.7, -0.3, yr + 1.4, 'drink', {}, { held: ['cup'] });
      if (random() < 0.6) P1(-1.8, 0.1, yr - 1.3, 'laugh');
    } else if (kd === 'sweep') P1(0, 0, yr, 'sweep', {}, { held: ['broom'] });
    else if (kd === 'walkers') {
      const A = P1(0, 0, 0, 'walk1', {}, { walk: 1, ph: 0 }),
        B = P1(0, 0, 0, 'walk3', {}, { walk: 1, ph: 2 }),
        dir = random() < 0.5 ? 1 : -1;
      let g = s;
      sp.step = () => {
        g += dir * 1.15 * lastDt;
        const gg = clamp(g, 1, n.e.len - 1),
          w2 = D.along(n.e, gg);
        [A, B].forEach((p, j) => {
          const off = cb + 0.7 + j * 0.8;
          p.p = [w2[0] + w2[3] * sd * off, w2[1] - w2[2] * sd * off];
          p.y = atan2(w2[2] * dir, -w2[3] * dir);
          p.ph = ((t * 1.15) / 1.3) * 2 * PI + j * 1.7;
        });
        sp.at = A.p;
        Y.x = A.p[0];
        Y.z = -A.p[1];
        if (gg !== g) Y.dead = 1;
      };
    }
    if (kd === 'chat' || kd === 'porch' || kd === 'walkers' || kd === 'grill') Y.talk = pick(SAY.CHATS);
    Y.s = sp;
    LF.S.push(sp);
    yards.push(Y);
  }
  function yardsStep(dt) {
    const south = who.z > 860;
    if ((yT -= dt) < 0) {
      yT = 0.5;
      if (south && yards.length < (LITE ? 4 : 9) && wet < 0.4 && st.mode !== 'sky') for (let k = 0; k < 5; k++) yard();
      for (let i = yards.length - 1; i >= 0; i--) {
        const y = yards[i];
        if (
          y.dead ||
          hypot(y.x - who.x, y.z - who.z) > 165 ||
          (wet > 0.5 && hypot(y.x - who.x, y.z - who.z) > 30) ||
          (y.car && !y.car.parked)
        ) {
          y.s.h = [30, 31]; // the scene closes, its people go back to the pool
          y.gone = (y.gone || 0) + 1;
          if (!y.s.on || y.gone > 20) {
            LF.S.splice(LF.S.indexOf(y.s), 1);
            yards.splice(i, 1);
          } else y.dead = 1;
        }
      }
    }
    let mow = 0,
      mp = 0,
      spr = 0,
      sp = 0,
      gr = 0,
      gp = 0;
    for (const y of yards) {
      if (!y.s.on) continue;
      const d = hypot(y.x - who.x, y.z - who.z),
        g = gy(y.x, y.z),
        near = max(0, 1 - d / 60) ** 2;
      const at = (a, b) => {
        const X = y.x + y.al[0] * a + y.ins[0] * b,
          Z = y.z + y.al[1] * a + y.ins[1] * b;
        return [X, gy(X, Z), Z];
      };
      if (y.kind === 'mow') {
        const p = y.s.ppl[0],
          X = p.p[0] + sin(p.y) * 1.35,
          Z = -p.p[1] + cos(p.y) * 1.35;
        place('mower', X, gy(X, Z), Z, p.y);
        if (near > mow) {
          mow = near;
          mp = pan(X, Z);
        }
        if (d < 45 && random() < dt * 9) city.puff(X + cos(p.y) * 0.4, gy(X, Z) + 0.12, Z - sin(p.y) * 0.4, 0.22, 0.1, 2);
      } else if (y.kind === 'water') {
        const p = y.s.ppl[0],
          a = p.y + sin(t * 0.5) * 0.5;
        p.y = y.y + PI + 0.4 + sin(t * 0.5) * 0.5;
        if (d < 40)
          for (let k = 0; k < 3; k++) {
            const r = 0.6 + random() * 2.3;
            city.puff(y.x + sin(a) * r, g + 1.15 - (r - 0.6) * (r - 0.6) * 0.2, y.z + cos(a) * r, 0.05 + r * 0.035, 0.07, 1);
          }
        if (near > spr) {
          spr = near;
          sp = pan(y.x, y.z);
        }
      } else if (y.kind === 'wash') {
        place('bucket', y.x + 0.6, g, y.z + 0.35);
        if (d < 30 && random() < dt * 5)
          city.puff(y.x + sin(y.s.ppl[0].y) * 0.6, g + 0.8, y.z + cos(y.s.ppl[0].y) * 0.6, 0.13, 0.35, 1);
      } else if (y.kind === 'porch') {
        for (const p of y.s.ppl) place('chair', p.p[0] - sin(p.y) * 0.05, gy(p.p[0], -p.p[1]), -p.p[1] - cos(p.y) * 0.05, p.y);
        const c = at(0, 0.1);
        place('cooler', ...c, y.y);
      } else if (y.kind === 'grill') {
        const c = at(0, 0);
        place('grill', ...c, y.y);
        const e = at(2.3, 0.7);
        place('cooler', ...e, y.y + 0.4);
        const h = at(-1.9, 0.9);
        place('chair', ...h, y.y - 0.7);
        if (d < 70 && random() < dt * 7) city.puff(c[0], c[1] + 1.05, c[2], 0.35, 0.2, 0);
        if (near > gr) {
          gr = near;
          gp = pan(c[0], c[2]);
        }
      }
      // over the fence
      if (y.talk && d < 16 && (y.n -= dt) < 0) {
        y.i = y.i || 0;
        if (y.i >= y.talk.length) {
          y.i = 0;
          y.talk = pick(SAY.CHATS);
          y.n = 7 + random() * 8;
        } else {
          const w = y.talk[y.i];
          say2(y, y.i % 2, w);
          y.n = 1.4 + w.length * 0.052;
          y.i++;
        }
      } else if (!y.met && d < 7 && !P.car && !y.talk) {
        y.met = 1;
        say2(y, 0, pick(st.hour > 17 ? SAY.EVE : SAY.HELLO));
      }
    }
    snd.place('mower', mow * 0.8, mp);
    snd.place('hose', spr * 0.6, sp);
    snd.place('grill', gr * 0.35, gp);
    // the evening before and the morning of: bins at the curb
    if (south && st.day === 3 && st.hour < 13) curbBins();
    if (south && random() < dt * 0.012) snd.bark(0.05 + random() * 0.08, random() * 1.6 - 0.8);
  }
  const hot = new Map();
  function curbBins() {
    for (const n of [D.nearest(who.x, -who.z, 60, 1)]) {
      if (!n?.e.s || n.e.k > 1.2 || !n.e.m) continue;
      const e = n.e;
      let L = hot.get(e);
      if (!L) {
        L = [];
        for (let s = 14; s < e.len - 10; s += 21) {
          const q = D.along(e, s),
            i = min(e.m.n - 1, round3((s / e.len) * (e.m.n - 1)));
          for (const sd of [1, -1]) {
            const cb = (sd > 0 ? e.m.R[i] : e.m.L[i]) / 10 + 0.55,
              x = q[0] + q[3] * sd * cb,
              z = -(q[1] - q[2] * sd * cb);
            if (!solids.push(x, z, 0.4)) L.push([x, z, atan2(-q[3] * sd, -q[2] * sd)]);
          }
        }
        hot.set(e, L);
        if (hot.size > 40) hot.delete(hot.keys().next().value);
      }
      for (const b of L) if (hypot(b[0] - who.x, b[1] - who.z) < 90) place('bin', b[0], gy(b[0], b[1]), b[1], b[2]);
    }
  }

  function umbrellas() {
    if (wet < 0.4) return;
    const H = [0, 0, 0];
    for (const p of peds) {
      if (!p.umb || p.hide || p.fall || hypot(p.x - who.x, p.z - who.z) > 70) continue;
      crowd.hand(p.i, 0, H);
      const g = gy(p.x, p.z);
      if (!(H[1] > g + 0.7)) ((H[0] = p.x), (H[1] = g + 1.35), (H[2] = p.z));
      const i = place('umb', H[0] - sin(p.yaw) * 0.04, H[1] + 0.68, H[2] - cos(p.yaw) * 0.04, p.yaw, 0.1);
      if (i >= 0) PR.umb.setColorAt(i, UC[p.i % UC.length]);
    }
    if (PR.umb.instanceColor) PR.umb.instanceColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------- things that happen
  let mem = 0,
    lastDt = 0.016,
    hornT = 0;
  const near = [];
  return {
    say,
    look,
    yards,
    parties,
    busy: () => busy(st.hour, st.day),
    crash(k) {
      if (k.J < 2.4 || t - mem < 1.2) return;
      mem = t;
      look(k.x, k.z, 14 + k.J * 3, k.s?.k === 't' ? SAY.TREE : SAY.CRASH, 1);
      if (k.c?.traffic)
        setTimeout(() => say({ at: () => [k.c.x, gy(k.c.x, k.c.z) + 1.9, k.c.z], f0: 120 }, pick(SAY.DRIVER), 0, 1), 1300);
    },
    // sweet tea: the first splash, a proper soaking, and enough
    tea(p, k) {
      say(p, pick(SAY[['TEA', 'TEA2', 'TEA3'][k]]), 0, 1);
      if (k !== 1) snd.hey(p.f0 || (p.f0 = 100 + random() * 120), 0.26, pan(p.x, p.z), 1);
      if (k === 1) look(p.x, p.z, 12, null, 1);
    },
    dodge(p) {
      if (t - (p.dg || -99) < 4) return;
      p.dg = t;
      if (random() < 0.6) say(p, pick(SAY.DODGE), 0, 1);
    },
    knock(p) {
      look(p.x, p.z, 22, null, 1);
      const a = pan(p.x, p.z);
      snd.hey(p.f0 || (p.f0 = 100 + random() * 120), 0.34, a, 1);
    },
    up(p) {
      say(p, pick(SAY.UP), 0, 1);
    },
    horn() {
      if (t - hornT < 3) return;
      hornT = t;
      const x = P.car?.x ?? P.x,
        z = P.car?.z ?? P.z;
      look(x, z, 16, SAY.HORN, 0);
    },
    step(dt, w, wetness) {
      t += dt;
      lastDt = dt;
      who.x = w.x;
      who.z = w.z;
      if (wetness > 0.4 && wet <= 0.4) {
        const p = peds.find((q) => !q.hide && hypot(q.x - w.x, q.z - w.z) < 14);
        if (p) say(p, pick(SAY.RAIN), 0, 1);
      }
      wet = wetness;
      city.opt.busy = max(0.06, busy(st.hour, st.day) * (wet > 0.5 ? 0.6 : 1));
      for (const k in cnt) cnt[k] = 0;
      for (const G of parties) party(G, dt);
      solo(dt);
      gaze(dt);
      manners(dt);
      errands(dt);
      yardsStep(dt);
      umbrellas();
      for (const k in PR) {
        const m = PR[k],
          n = min(cnt[k] || 0, m.instanceMatrix.count);
        m.count = n;
        m.visible = n > 0;
        if (n) m.instanceMatrix.needsUpdate = true;
      }
      captions(dt);
    },
    // the cars you can hear, nearest first
    near(cx, cz) {
      near.length = 0;
      for (const c of traffic) {
        const dx = c.x - cx,
          dz = c.z - cz,
          d = hypot(dx, dz);
        if (d > 52 || c.type === 'carriage' || c === P.car) continue;
        near.push({
          d,
          v: c.v || 0,
          vr: ((c.vx || 0) * dx + (c.vz || 0) * dz) / (d || 1),
          pan: pan(c.x, c.z),
          big: /van|pickup|trolley/.test(c.type) ? 1 : 0,
        });
      }
      near.sort((a, b) => a.d - b.d);
      return near;
    },
    crowd(cx, cz) {
      let n = 0;
      for (const p of peds) if (!p.hide) n += max(0, 1 - hypot(p.x - cx, p.z - cz) / 22);
      for (const s of LF.on) if (s.on && !s.music) n += s.ppl.length * 0.4 * max(0, 1 - hypot(s.at[0] - cx, s.at[1] + cz) / 26);
      return n;
    },
  };
}

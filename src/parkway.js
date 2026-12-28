// What makes a parkway a parkway: guardrail where the shoulder falls away, a cable fence down the middle, exit signs over
// the lanes with the real names, mile posts, speed limits and reflectors. Built a kilometre at a time as you come near.
import * as THREE from 'three';
import { Shape } from './shape.js';
import { patch } from './world.js';
const { floor, hypot, max, min, atan2, abs, round } = Math,
  SHORT = [
    [/^Harry Truman Parkway$/, 'Truman Pkwy'],
    [/^Jim Gillis Historic Savannah Parkway$/, 'Veterans Pkwy'],
    [/^William F\. Lynes Parkway$/, 'I-516'],
    [/^Interstate (\d+)$/, 'I-$1'],
    [/^(East|West|North|South) /, ''],
    [/^de ?renne /i, 'DeRenne '],
    [/^de ?lesseps /i, 'DeLesseps '],
    [/ Street$/, ' St'],
    [/ Avenue$/, ' Ave'],
    [/ Drive$/, ' Dr'],
    [/ Road$/, ' Rd'],
    [/ Boulevard$/, ' Blvd'],
    [/ Parkway$/, ' Pkwy'],
    [/ Highway$/, ' Hwy'],
  ],
  tidy = (n) => SHORT.reduce((s, [a, b]) => s.replace(a, b), n);
export function parkway({ scene, D, SO, gy, LITE }) {
  const N = D.all,
    big = (e) => e.hc === 12 && e.o,
    from = new Map(),
    to = new Map(),
    put = (m, k, v) => (m.has(k) ? m.get(k).push(v) : m.set(k, [v]));
  for (const e of N.e) {
    put(from, e.a, e);
    if (!e.o) put(from, e.b, e);
    if (big(e)) put(to, e.b, e);
  }
  // ---- where each ramp goes: follow it until a street with a name
  const exits = [];
  for (const e of N.e) {
    if (!big(e)) continue;
    for (const r of from.get(e.b) || []) {
      if (r === e || r.a !== e.b || big(r) || !(r.hc === 13 || r.hc === 11 || !r.n)) continue;
      let c = r,
        nm = '',
        at = e.b;
      for (let g = 0; g < 16 && !nm; g++) {
        if (c.n && c.n !== e.n && !(c.hc === 13 || c.hc === 11)) {
          nm = c.n;
          break;
        }
        at = c.a === at ? c.b : c.a;
        const nx = (from.get(at) || []).filter((q) => q !== c);
        c = nx.find((q) => q.n && q.n !== e.n && !big(q)) || nx.find((q) => q.n && q.n !== e.n) || nx[0];
        if (!c) break;
      }
      if (nm) exits.push({ e, t: tidy(nm) });
      break;
    }
  }
  // a spot so many metres back up the road from the end of e
  const back = (e, m) => {
    for (let g = 0; g < 14; g++) {
      if (m <= e.len) return [e, e.len - m];
      m -= e.len;
      const p = (to.get(e.a) || []).find((q) => q.n === e.n) || (to.get(e.a) || [])[0];
      if (!p) return null;
      e = p;
    }
    return null;
  };
  const signs = new Map(),
    cell = (x, z) => floor((x - SO.u0) / 1024) + ',' + floor((z + SO.v1) / 1024),
    sign = (p, k, o) => {
      if (!p) return;
      const q = D.along(p[0], p[1]);
      put(signs, cell(q[0], -q[1]), { ...o, k, u: q[0], v: q[1], t: [q[2], q[3]], w: p[0].w, h: p[0].h, e: p[0] });
    };
  for (const x of exits) {
    sign(back(x.e, 24), 'over', { a: x.t, b: 'EXIT', arrow: 1 });
    sign(back(x.e, 520), 'over', { a: x.t, b: '1/4 MILE' });
    sign(back(x.e, 1220), 'side', { a: x.t, b: '3/4 MILE' });
  }
  const road = new Map();
  let run = 0;
  for (const e of N.e)
    if (big(e)) {
      const S = new Set();
      for (let s = 0; s <= e.len; s += 40) {
        const q = D.along(e, min(s, e.len));
        S.add(cell(q[0], -q[1]));
      }
      for (const k of S) put(road, k, e);
      // speed limits and mile posts
      for (let s = 160; s < e.len - 60; s += 900) sign([e, s], 'mph', { a: String(e.mph || 55) });
      for (let s = (run += 1) % 2 ? 402 : 805; s < e.len; s += 805)
        sign([e, s], 'mile', { a: String(max(1, round(abs(D.along(e, s)[1]) / 1609))) });
    }
  // ---- sign faces, painted together
  const FACE = {};
  const face = (T, W, H, paint) => {
    const key = T;
    if (FACE[key]) return FACE[key];
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    paint(c.getContext('2d'), W, H);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const m = patch(new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, transparent: true, alphaTest: 0.4 }), (s) => {
      // sheeting throws light back at night
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.55;',
      );
    });
    return (FACE[key] = m);
  };
  const fit = (x, w, t, fs, wt = 700) => {
    do x.font = `${wt} ${fs}px Overpass, sans-serif`;
    while (x.measureText(t).width > w && (fs -= 2) > 12);
  };
  const green = (s) => (x, W, H) => {
    x.fillStyle = '#0c5f3c';
    x.beginPath();
    x.roundRect(0, 0, W, H, 22);
    x.fill();
    x.strokeStyle = '#f2f6f0';
    x.lineWidth = 6;
    x.beginPath();
    x.roundRect(9, 9, W - 18, H - 18, 15);
    x.stroke();
    x.fillStyle = '#fff';
    x.textBaseline = 'middle';
    x.textAlign = 'center';
    fit(x, W - 60, s.a, 88);
    x.fillText(s.a, W / 2, H * 0.34);
    if (s.arrow) {
      x.fillStyle = '#f4c21c';
      x.fillRect(30, H * 0.58, W - 60, H * 0.31);
      x.fillStyle = '#12211a';
      fit(x, 300, 'EXIT', 70, 800);
      x.fillText('EXIT', W * 0.4, H * 0.75);
      x.strokeStyle = '#12211a';
      x.lineWidth = 13;
      const a = W * 0.68,
        b = H * 0.75;
      x.beginPath();
      x.moveTo(a - 24, b + 22);
      x.lineTo(a + 24, b - 22);
      x.moveTo(a - 8, b - 25);
      x.lineTo(a + 26, b - 25);
      x.lineTo(a + 26, b + 9);
      x.stroke();
    } else {
      fit(x, W - 80, s.b, 66);
      x.fillText(s.b, W / 2, H * 0.72);
    }
  };
  // ---- one kilometre
  const live = new Map();
  function build(k) {
    const G = new THREE.Group(),
      S = new Shape(),
      own = (u, v) => cell(u, -v) === k,
      steel = '#9aa1a3';
    const panel = (m, c, r, w, h) => {
      const g = new THREE.PlaneGeometry(w, h),
        o = new THREE.Mesh(g, m);
      o.position.set(...c);
      o.rotation.y = r;
      G.add(o);
    };
    for (const s of signs.get(k) || []) {
      const [tx, tv] = s.t,
        R = [tv, -tx],
        yaw = atan2(-tx, tv),
        at = (o, h) => [s.u + R[0] * o, h, -(s.v + R[1] * o)],
        off = s.w / 2 + 2.6,
        p = at(off, 0),
        g = gy(p[0], p[2]);
      if (g < -60) continue;
      S.at().col(steel);
      if (s.k === 'over') {
        const H = g + 7.4,
          W = 5.6;
        S.drum(p[0], p[2], 0.2, 0.15, g - 0.4, H + 0.6, 12);
        for (const d of [0, 0.7]) S.rod(at(off, H + 0.25 - d * 1.4), at(off - W - 1.1, H + 0.25 - d * 1.4), 0.07);
        for (let i = 0; i < 6; i++)
          S.rod(at(off - i * 1.12, H + 0.25 - (i % 2) * 0.98), at(off - (i + 1) * 1.12, H + 0.25 - ((i + 1) % 2) * 0.98), 0.035);
        const c = at(off - W / 2 - 0.9, H - 0.25);
        S.col('#6f7678');
        S.rod(at(off - 0.9, H - 1.55), at(off - 0.9, H + 1.05), 0.05).rod(
          at(off - W - 0.7, H - 1.55),
          at(off - W - 0.7, H + 1.05),
          0.05,
        );
        panel(face('o' + s.a + s.b, 640, 320, green(s)), [c[0] - tx * 0.16, c[1], c[2] + tv * 0.16], yaw, W, 2.8);
      } else if (s.k === 'side') {
        for (const d of [0.6, 3.6]) {
          const q = at(off + d, 0),
            y = gy(q[0], q[2]);
          S.rod([q[0], y - 0.3, q[2]], [q[0], g + 4.4, q[2]], 0.07);
        }
        const c = at(off + 2.1, g + 3.2);
        panel(face('o' + s.a + s.b, 640, 320, green(s)), [c[0] - tx * 0.12, c[1], c[2] + tv * 0.12], yaw, 4.6, 2.3);
      } else if (s.k === 'mph') {
        S.rod([p[0], g - 0.2, p[2]], [p[0], g + 3.3, p[2]], 0.035);
        panel(
          face('m' + s.a, 192, 240, (x, W, H) => {
            x.fillStyle = '#fbfbf7';
            x.beginPath();
            x.roundRect(0, 0, W, H, 14);
            x.fill();
            x.strokeStyle = '#111';
            x.lineWidth = 5;
            x.beginPath();
            x.roundRect(7, 7, W - 14, H - 14, 9);
            x.stroke();
            x.fillStyle = '#111';
            x.textAlign = 'center';
            x.textBaseline = 'middle';
            x.font = '700 36px Overpass, sans-serif';
            x.fillText('SPEED', W / 2, 44);
            x.fillText('LIMIT', W / 2, 82);
            x.font = '800 116px Overpass, sans-serif';
            x.fillText(s.a, W / 2, 166);
          }),
          [p[0] - tx * 0.05, g + 2.7, p[2] + tv * 0.05],
          yaw,
          0.92,
          1.15,
        );
      } else {
        const q = at(s.w / 2 + 1.7, 0),
          y = gy(q[0], q[2]);
        S.rod([q[0], y - 0.2, q[2]], [q[0], y + 1.5, q[2]], 0.03);
        panel(
          face('p' + s.a, 64, 128, (x, W, H) => {
            x.fillStyle = '#0c5f3c';
            x.fillRect(0, 0, W, H);
            x.strokeStyle = x.fillStyle = '#fff';
            x.lineWidth = 3;
            x.strokeRect(3, 3, W - 6, H - 6);
            x.textAlign = 'center';
            x.font = '700 17px Overpass, sans-serif';
            x.fillText('MILE', W / 2, 30);
            x.font = '700 46px Overpass, sans-serif';
            x.fillText(s.a, W / 2, 88);
          }),
          [q[0] - tx * 0.04, y + 1.25, q[2] + tv * 0.04],
          yaw,
          0.3,
          0.6,
        );
      }
    }
    // rails
    const W3 = [
      [0.47, 0.02],
      [0.53, 0.085],
      [0.59, 0.085],
      [0.645, 0.03],
      [0.7, 0.085],
      [0.76, 0.085],
      [0.82, 0.02],
    ];
    const rail = (P, s) => {
      // P: [x, y, z] on the ground; s: which way the traffic is
      S.at().col('#a9b0b1');
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i],
          b = P[i + 1],
          l = hypot(b[0] - a[0], b[2] - a[2]) || 1,
          n = [((b[2] - a[2]) / l) * s, -((b[0] - a[0]) / l) * s],
          pt = (q, w) => [q[0] + n[0] * w[1], q[1] + w[0], q[2] + n[1] * w[1]];
        for (let j = 0; j < W3.length - 1; j++) S.quad(pt(a, W3[j]), pt(b, W3[j]), pt(b, W3[j + 1]), pt(a, W3[j + 1]));
        const m = max(1, round(l / 2));
        S.col('#7d746a');
        for (let j = 0; j < m; j++) {
          const f = j / m,
            q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
          S.rod(
            [q[0] - n[0] * 0.09, q[1] - 0.3, q[2] - n[1] * 0.09],
            [q[0] - n[0] * 0.09, q[1] + 0.8, q[2] - n[1] * 0.09],
            0.065,
          );
        }
        S.col('#a9b0b1');
      }
      for (const [q, r] of [
        [P[0], P[1]],
        [P[P.length - 1], P[P.length - 2]],
      ]) {
        const l = hypot(q[0] - r[0], q[2] - r[2]) || 1,
          d = [(q[0] - r[0]) / l, (q[2] - r[2]) / l];
        S.quad(
          [q[0], q[1] + 0.47, q[2]],
          [q[0] + d[0] * 2.6, q[1] - 0.05, q[2] + d[1] * 2.6],
          [q[0] + d[0] * 2.6, q[1] + 0.2, q[2] + d[1] * 2.6],
          [q[0], q[1] + 0.82, q[2]],
        );
      }
    };
    const cable = (P) => {
      S.at().col('#8b9294');
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i],
          b = P[i + 1];
        for (const h of [0.52, 0.66, 0.8]) S.rod([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.012);
        for (let j = 0; j < 2; j++) {
          const f = j / 2,
            q = [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * f);
          S.rod([q[0], q[1] - 0.2, q[2]], [q[0], q[1] + 0.86, q[2]], 0.035);
        }
      }
    };
    // nothing across a lane, or another road
    const clear = (a, b, e) => {
      if (!a) return true;
      for (let i = 0; i <= 5; i++) {
        const x = a[0] + ((b[0] - a[0]) * i) / 5,
          z = a[2] + ((b[2] - a[2]) * i) / 5,
          t = SO.tile(x, z);
        for (const [q, w] of [
          [0, 0],
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (t?.lane(x + q, z + w)) return false;
        const n = D.nearest(x, -z, 14, 2);
        if (n && n.e !== e && n.d < n.e.w / 2 + 0.5) return false;
        for (const d of [0, 4, 8, 12]) if (SO.deck(x, z, a[1] + d, 0.6)) return false;
      }
      return true;
    };
    const STEP = 8,
      solid = [];
    for (const e of road.get(k) || []) {
      const run = { 1: [], '-1': [], c: [] },
        flush = (w) => {
          const P = run[w];
          run[w] = [];
          if (P.length < 3) return;
          w === 'c' ? cable(P) : rail(P, w === '1' ? 1 : -1);
          for (let i = 0; i < P.length - 1; i++) {
            const a = P[i],
              b = P[i + 1],
              l = hypot(b[0] - a[0], b[2] - a[2]) || 1;
            const mx = (a[0] + b[0]) / 2,
              mz = (a[2] + b[2]) / 2;
            if ([4, 7, 10].some((d) => SO.deck(mx, mz, a[1] + d, 0))) continue;
            solid.push({
              o: [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2, (b[0] - a[0]) / l, (b[2] - a[2]) / l, l / 2, 0.12],
              h: 0.85,
              x: (a[0] + b[0]) / 2,
              z: (a[2] + b[2]) / 2,
            });
          }
        };
      for (let s = 2; s < e.len; s += STEP) {
        const q = D.along(e, s),
          R = [q[3], -q[2]];
        if (!own(q[0], q[1])) {
          for (const w in run) flush(w);
          continue;
        }
        const deck = SO.deck(q[0], -q[1], gy(q[0], -q[1], 60) + 0.2, 0);
        for (const w of [1, -1]) {
          const o = e.w / 2 + 1.5,
            u = q[0] + R[0] * o * w,
            v = q[1] + R[1] * o * w,
            h = gy(u, -v);
          let need = 0;
          if (!e.h && !deck) {
            const f = gy(u + R[0] * 6.5 * w, -(v + R[1] * 6.5 * w)),
              nr = D.nearest(u, v, 7, 2);
            // the shoulder falls away, or a bridge begins
            need =
              h - f > 1.15 ||
              h - gy(u + R[0] * 3 * w, -(v + R[1] * 3 * w)) > 0.8 ||
              (w > 0 && D.along(e, min(e.len, s + 34)) && bridge(e, s));
            if (nr && nr.e !== e && nr.d < nr.e.w / 2 + 1.1) need = 0;
          }
          const q1 = [u, h, -v];
          if (need && clear(q1, q1, e)) {
            if (!clear(run[w][run[w].length - 1], q1, e)) flush(String(w));
            run[w].push(q1);
          } else flush(String(w));
        }
        // the other carriageway close by on the left
        let mid = 0;
        if (!e.h && !deck && q[3] >= 0)
          for (const d of [7, 10, 13, 16, 19]) {
            const u = q[0] - R[0] * (e.w / 2 + d),
              v = q[1] - R[1] * (e.w / 2 + d),
              n = D.nearest(u, v, 5);
            if (n && n.e !== e && big(n.e) && n.t[0] * q[2] + n.t[1] * q[3] < -0.8) {
              const c = [
                  (q[0] - (R[0] * e.w) / 2 + n.q[0] + (R[0] * n.e.w) / 2) / 2,
                  (q[1] - (R[1] * e.w) / 2 + n.q[1] + (R[1] * n.e.w) / 2) / 2,
                ],
                h = gy(c[0], -c[1]);
              if (!n.e.h && !run['-1'].length) mid = [c[0], h, -c[1]];
              break;
            }
          }
        if (mid && !clear(mid, mid, e)) mid = 0;
        if (mid && !clear(run.c[run.c.length - 1], mid, e)) flush('c');
        mid ? run.c.push(mid) : flush('c');
      }
      for (const w in run) flush(w);
    }
    if (S.P.length) {
      const m = S.mesh({ r: 0.45, metal: 0.35 });
      m.matrixAutoUpdate = false;
      G.add(m);
    }
    return { G, solid };
  }
  // is there a bridge deck within 36 m ahead or behind
  const bridge = (e, s) => {
    for (const [a, l, nd] of [
      [e.len - s, to, 0],
      [s, to, 1],
    ])
      if (a < 36) {
        const L = nd ? to.get(e.a) : from.get(e.b);
        if ((L || []).some((q) => q !== e && q.h && q.hc === 12)) return true;
      }
    return false;
  };
  const E = { live, exits, signs, solid: [], n: 0 };
  let t = 0;
  return Object.assign(E, {
    step(dt, x, z, CO) {
      if ((t -= dt) > 0) return;
      t = 0.25;
      const i = floor((x - SO.u0) / 1024),
        j = floor((z + SO.v1) / 1024),
        R = LITE ? 1 : 2;
      let best = null,
        bd = 1e9;
      for (let a = -R; a <= R; a++)
        for (let b = -R; b <= R; b++) {
          const k = i + a + ',' + (j + b);
          if (live.has(k) || !(road.has(k) || signs.has(k))) continue;
          const cx = SO.u0 + (i + a + 0.5) * 1024,
            cz = -SO.v1 + (j + b + 0.5) * 1024;
          // the ground there has to exist first
          if (!(CO?.out(cx, cz) || SO.tile(cx, cz))) continue;
          const d = hypot(cx - x, cz - z);
          if (d < bd) {
            bd = d;
            best = k;
          }
        }
      if (best) {
        const q = build(best);
        live.set(best, q);
        scene.add(q.G);
        E.n++;
      }
      let ch = !!best;
      for (const [k, q] of live) {
        const [a, b] = k.split(',').map(Number);
        if (max(abs(a - i), abs(b - j)) > R + 1) {
          scene.remove(q.G);
          q.G.traverse((o) => o.geometry?.dispose());
          live.delete(k);
          ch = true;
        }
      }
      if (ch) {
        E.solid = [];
        E.grid = new Map();
        for (const q of live.values())
          for (const o of q.solid) {
            const c = floor(o.x / 24) + 4096 * floor(o.z / 24);
            put(E.grid, c, o);
          }
      }
    },
    near(x, z) {
      const L = [];
      if (E.grid)
        for (let a = -1; a < 2; a++)
          for (let b = -1; b < 2; b++) {
            const q = E.grid.get(floor(x / 24) + a + 4096 * (floor(z / 24) + b));
            if (q) L.push(...q);
          }
      return L;
    },
  });
}

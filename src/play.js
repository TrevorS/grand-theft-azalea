// Things to do: what is on, rides, a camera, places to read about, and a map that can route you there.
import { MAP, INK, AZALEA, PEACH, HAINT, PETAL } from './look.js';
import * as THREE from 'three';
import { router, finder, dist as miles } from './gps.js';
const { sin, cos, PI, min, max, abs, hypot, atan2, floor, random, round } = Math,
  $ = (i) => document.getElementById(i),
  esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
  wrap = (a) => atan2(sin(a), cos(a)),
  clamp = (x, a, b) => max(a, min(b, x));

export function play({
  D,
  gy,
  scene,
  P,
  C,
  st,
  cam,
  city,
  LF,
  POI,
  solids,
  snd,
  rec,
  toast,
  travel,
  draw,
  touch,
  retime,
  hh,
  base,
  outer,
  county,
  phone,
  pause,
  LBL,
  car0,
  nav,
}) {
  const F = D.fountain,
    sv = { read: [], photo: [], rides: 0, tips: 0 },
    KEY = 'savannah-joined';
  try {
    Object.assign(sv, JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {}
  const save = () => {
      try {
        localStorage.setItem(KEY, JSON.stringify({ read: sv.read, photo: sv.photo, rides: sv.rides, tips: sv.tips }));
      } catch {}
    },
    shots = {};
  // ---- routes over the street network
  const go2 = router(D),
    route = (u0, v0, u1, v1, driving, head) =>
      go2(u0, v0, u1, v1, driving, head || (driving && P.car ? [sin(P.car.yaw), -cos(P.car.yaw)] : null));
  // ---- a ring and a soft column of light over the place you are heading for
  const mk = new THREE.Group(),
    mm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, c: { value: new THREE.Color('#ff4fa3') }, n: { value: 0 } },
      vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float t,n;uniform vec3 c;varying vec2 q;void main(){float a=pow(1.-q.y,2.6)*.5+.35*(1.-smoothstep(.0,.03,abs(q.y-fract(t*.22))))*(1.-q.y);gl_FragColor=vec4(c*a*(1.6-.7*n),a*.35);}',
    }),
    rm = mm.clone();
  rm.uniforms.t = mm.uniforms.t;
  rm.uniforms.n = mm.uniforms.n;
  rm.fragmentShader =
    'uniform float t,n;uniform vec3 c;varying vec2 q;void main(){float r=length(q-.5)*2.;float a=(1.-smoothstep(.0,.08,abs(r-.9)))*.9+.35*(1.-smoothstep(.0,.1,abs(r-fract(t*.5)*.9)))*(1.-fract(t*.5));if(r>1.)discard;gl_FragColor=vec4(c*a*(1.6-.7*n),a*.6);}';
  const col = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 36, 1, true), mm),
    rg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), rm);
  rg.rotation.x = -PI / 2;
  rg.position.y = 0.08;
  mk.add(col, rg);
  mk.visible = false;
  mk.renderOrder = 7;
  col.frustumCulled = rg.frustumCulled = false;
  scene.add(mk);
  const S = { goal: null, path: null, job: null, tab: 'now', photo: false, map: { x: 0, y: 0, z: 1, sel: null } };
  let pT = 0,
    t = 0;
  function setGoal(g) {
    S.goal = g;
    S.path = null;
    pT = 0;
    mk.visible = !!g;
    if (g) {
      const y = gy(g.u, -g.v);
      mk.position.set(g.u, y, -g.v);
      const r = g.r || 3;
      col.scale.set(r, 16, r);
      col.position.y = 8;
      rg.scale.set(r, r, 1);
    }
    hudTask();
  }
  const curb = (u, v) => {
    const n = D.nearest(u, v, 400);
    if (!n) return [u, v];
    const o = n.e.o ? 0 : 1.8,
      q = D.along(n.e, clamp(n.s, 8, max(8, n.e.len - 8)), o);
    return [q[0], q[1]];
  };
  // ---- the task strip, top left
  function hudTask() {
    const el = $('task'),
      g = S.goal,
      j = S.job;
    el.hidden = !g;
    if (!g) return;
    el.innerHTML = `<b>${esc(j ? (j.st === 'pick' ? 'Pick up ' + j.who : 'Take ' + j.who + ' to ' + j.b.name.replace(/^The /, 'the ')) : g.name)}</b><span id="taskD"></span>${j && j.line ? `<i>${esc(j.line)}</i>` : ''}<button id="taskX">${j ? 'End ride' : 'Clear route'}</button>`;
    $('taskX').onclick = () => {
      if (j) phone()?.act('cx');
      else setGoal(null);
    };
  }
  // ---- camera
  const at = (u, v, h) => () => [u, gy(u, -v) + h, -v],
    ev = (id) => {
      const s = LF.S.find((s) => s.id === id);
      return () =>
        s.on && s.live
          ? [s.at[0], gy(s.at[0], -s.at[1]) + (id === 'jazz' ? 2.4 : 1.2), -s.at[1] - (id === 'jazz' ? -0 : 0)]
          : null;
    },
    near = (L, h) => () => {
      let b = 1e9,
        r = null;
      for (const o of L()) {
        const d = hypot(o.x - P.x, o.z - P.z);
        if (d < b) {
          b = d;
          r = [o.x, (o.y || gy(o.x, o.z)) + h, o.z];
        }
      }
      return r;
    };
  const SHOT = [
    ['fount', 'Forsyth fountain', at(F[0], F[1], 4), 70],
    ['pul', 'Pulaski Monument', at(0, 0, 9), 70],
    ['cath', 'The cathedral’s spires', at(258, 315, 34), 150],
    ['mick', 'Mickve Israel', at(70, -19, 12), 80],
    ['jasper', 'Sergeant Jasper', at(2.8, 255.7, 3.5), 45],
    ['shell', 'The bandshell', at(49.6, -403, 5), 110],
    ['garden', 'Inside the Fragrant Garden', at(-57, -377, 1), 13],
    ['susie', 'The Taylor Square stone', at(222.5, -1, 0.4), 14],
    ['jazz', 'The jazz band', ev('jazz'), 45],
    ['shout', 'The ring shout', ev('shout'), 30],
    ['lion', 'The lion dance', ev('asia'), 35],
    ['basket', 'The basket weaver', ev('basket'), 14],
    ['taichi', 'Morning tai chi', ev('taichi'), 35],
    ['green', 'The green fountain in March', () => (st.month === 3 ? [F[0], gy(F[0], -F[1]) + 1, -F[1]] : null), 40],
    ['market', 'The farmers market', ev('market'), 45],
    ['ghost', 'A ghost tour', ev('ghost'), 40],
    ['dog', 'A good dog', near(() => LF.animals?.dogs || [], 0.4), 12],
    ['bird', 'Pigeons in flight', near(() => (LF.animals?.flock || []).filter((b) => b.fly), 0), 16],
  ];
  function photo(on) {
    if (S.photo === on) return;
    S.photo = on;
    $('lens').hidden = !on;
    document.body.classList.toggle('shooting', on);
    S.fov = 50;
    if (on) {
      guide(false);
      $('lensN').textContent = `${sv.photo.length} of ${SHOT.length} found`;
    }
  }
  function snap() {
    draw();
    const src = $('c'),
      k = document.createElement('canvas');
    k.width = 480;
    k.height = 320;
    const a = src.width,
      b = src.height,
      w = min(a, b * 1.5),
      h = w / 1.5;
    k.getContext('2d').drawImage(src, (a - w) / 2, (b - h) / 2, w, h, 0, 0, 480, 320);
    phone()?.shot(src);
    const url = k.toDataURL('image/jpeg', 0.8),
      d = new THREE.Vector3(),
      f = cam.getWorldDirection(new THREE.Vector3()),
      got = [];
    for (const [id, n, pos, mx] of SHOT) {
      const p = pos();
      if (!p) continue;
      d.set(...p).sub(cam.position);
      const l = d.length();
      if (l > mx || d.normalize().dot(f) < cos(((cam.fov * PI) / 360) * 0.8)) continue;
      let clear = 1;
      for (let q = 1.2; q < l - 9; q += 1)
        if (solids.roof(cam.position.x + d.x * q, cam.position.z + d.z * q) > cam.position.y + d.y * q) {
          clear = 0;
          break;
        }
      if (!clear) continue;
      got.push(n);
      shots[id] = url;
      if (!sv.photo.includes(id)) {
        sv.photo.push(id);
        got.fresh = 1;
      }
    }
    save();
    const fl = $('flash');
    fl.style.transition = 'none';
    fl.style.opacity = 0.85;
    requestAnimationFrame(() => {
      fl.style.transition = 'opacity .5s';
      fl.style.opacity = 0;
    });
    snd.shutter?.();
    $('lensN').textContent = got.length
      ? `${got.fresh ? 'New: ' : ''}${got[0]}. ${sv.photo.length} of ${SHOT.length} found`
      : `Nothing from the list in frame. ${sv.photo.length} of ${SHOT.length} found`;
    S.last = url;
    $('lensS').hidden = false;
    $('lensS').href = url;
    $('lensS').download = 'savannah.jpg';
  }
  // ---- guide panel
  const go = async (u, v, back = 9) => {
      P.car && city.F && (P.car.vx = P.car.vz = 0);
      const n = D.nearest(u, v, 160),
        a = n ? atan2(n.q[0] - u, -(n.q[1] - v)) : 0;
      let x = u + sin(a) * back,
        z = -v + cos(a) * back;
      await travel(u + sin(a) * back, z, 1);
      if (!P.car) {
        const h = solids.push(x, z, 0.5);
        P.x = h ? h.x : x;
        P.z = h ? h.z : z;
        P.y = gy(P.x, P.z);
        P.yaw = C.yaw = atan2(u - P.x, -v - P.z);
        C.pit = 0.1;
        C.snap = 1;
      }
    },
    seeEv = (s) => {
      if (!s.live) {
        const h = min(s.h[0] + 0.75, (s.h[0] + s.h[1]) / 2),
          day = s.days ? (s.days.includes(st.day) ? st.day : s.days[0]) : st.day;
        retime(s.id === 'jazz' ? 18.9 : h, s.months ? (s.months.includes(st.month) ? st.month : s.months[0]) : st.month, day);
      }
      if (s.view && !P.car) {
        travel(s.at[0], -s.at[1]);
        const h = solids.push(s.view[0], -s.view[1], 0.5);
        P.x = h ? h.x : s.view[0];
        P.z = h ? h.z : -s.view[1];
        P.y = gy(P.x, P.z);
        P.yaw = C.yaw = atan2(s.view[2] - P.x, -s.view[3] - P.z);
        C.pit = 0.06;
        C.snap = 1;
      } else go(s.at[0], s.at[1], 9);
    };
  const find = finder(D, POI);
  const TABS = [
      ['gps', 'GPS'],
      ['now', 'What’s on'],
      ['pics', 'Camera'],
      ['spots', 'Places'],
    ],
    btn = (a, l, c = '') => `<button class="b ${c}" data-a="${a}">${l}</button>`;
  function render() {
    const g = $('guideB');
    for (const b of $('guideT').children) b.setAttribute('aria-pressed', b.dataset.t === S.tab);
    let h = '';
    if (S.tab === 'gps') {
      h = `<p class="lead">${P.car ? `Pick a place and drive, or ${touch ? 'tap Self-drive' : 'press Z'} and the car takes you.` : 'Pick a place. Get in a car for spoken turns.'}</p><input id="gpsQ" type="search" placeholder="Street, shop, park or neighborhood" aria-label="Where to?" autocomplete="off" value="${esc(S.q || '')}"><div id="gpsR"></div>`;
      g.innerHTML = h;
      const list = () => {
        S.q = $('gpsQ').value;
        const L = S.q.trim()
          ? find(S.q, P.x, -P.z)
          : [
              ['Oglethorpe Mall'],
              ['Jalapeños'],
              ['Isle of Hope Marina'],
              ['Bluff Drive overlook'],
              ['Lake Mayer Community Park'],
              ['Armstrong Campus'],
              ['H. V. Jenkins High School'],
              ['Sandfly'],
              ['Savannah Mall'],
              ['Grayson Stadium'],
              ['Forsyth Park fountain'],
              ['City Hall'],
            ]
              .map(([n]) => find(n, P.x, -P.z)[0])
              .filter(Boolean);
        S.res = L;
        $('gpsR').innerHTML =
          (S.goal
            ? `<div class="it row2"><span><b>${esc(S.goal.name)}</b>Going there now</span>${btn('gpsx', 'End route', 'q')}</div>`
            : '') +
          (L.length
            ? L.map(
                (p, i) =>
                  `<div class="it row2"><span><b>${esc(p.name)}</b>${p.kind}, ${miles(p.d)}</span><div>${btn('gps:' + i, 'Route')}${btn('jump:' + i, 'Jump there', 'q')}</div></div>`,
              ).join('')
            : '<p>Nothing by that name on this map.</p>');
      };
      $('gpsQ').oninput = list;
      list();
      return;
    }
    if (S.tab === 'now') {
      const L = LF.S.filter((s) => !s.quiet && s.id !== 'wes').sort((a, b) => (b.live ? 1 : 0) - (a.live ? 1 : 0));
      h =
        `<p class="lead">${LF.DAY[st.day]} in ${LF.MON[st.month]}, ${hh(st.hour)}</p>` +
        L.map(
          (s, i) =>
            `${i && L[i - 1].live && !s.live ? '<h3>At other times</h3>' : i === 0 && s.live ? '<h3>Happening now</h3>' : ''}<div class="it"><b>${esc(s.name)}</b><span>${s.live ? 'Until ' + hh(s.h[1]) : esc(LF.when(s)) + ', ' + hh(s.h[0]) + ' to ' + hh(s.h[1])}</span><div>${btn('see:' + s.id, s.live ? 'Go there' : 'Go to that time')}${s.live ? btn('way:' + s.id, 'Show route', 'q') : ''}${btn('about:' + s.id, 'Read', 'q')}</div></div>`,
        ).join('');
    } else if (S.tab === 'pics')
      h =
        `<p class="lead">Find and photograph these ${SHOT.length} things. ${sv.photo.length} done.</p>${btn('cam', 'Open the camera')}<div class="grid">` +
        SHOT.map(
          ([id, n]) =>
            `<div class="ph${sv.photo.includes(id) ? ' ok' : ''}">${shots[id] ? `<img src="${shots[id]}" alt="${esc(n)}">` : `<i>${sv.photo.includes(id) ? '✓' : ''}</i>`}<span>${esc(n)}</span></div>`,
        ).join('') +
        '</div>';
    else
      h =
        `<p class="lead">Walk up to a place and press ${touch ? 'Read' : 'J'} to read about it. ${sv.read.length} of ${POI.length} read.</p>` +
        POI.map(
          (p, i) =>
            `<div class="it row2"><span><b>${esc(p[3])}</b>${sv.read.includes(p.k) ? 'Read' : 'Not read yet'}</span><div>${btn('poi:' + i, 'Go there', 'q')}</div></div>`,
        ).join('');
    g.innerHTML = h;
  }
  $('guideT').innerHTML = TABS.map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('');
  $('guideT').onclick = (e) => {
    if (e.target.dataset.t) {
      S.tab = e.target.dataset.t;
      render();
      $('guideB').scrollTop = 0;
    }
  };
  const evOf = (id) => LF.S.find((s) => s.id === id),
    about = (s) => rec.card(rec.markCard(s.name, s.text, s.src));
  $('guideB').onclick = (e) => {
    const a = e.target.dataset.a;
    if (!a) return;
    const [k, v] = a.split(':');
    if (k === 'gps') {
      const p = S.res[+v];
      if (S.job) toast('Finish your ride first');
      else {
        setGoal({ name: p.name, u: p.u, v: p.v, r: 4 });
        if (!P.car) toast('Get in a car for turn-by-turn');
        guide(false);
      }
    } else if (k === 'jump') {
      const p = S.res[+v];
      guide(false);
      go(p.u, p.v, 6);
    } else if (k === 'gpsx') {
      S.job ? phone()?.act('cx') : setGoal(null);
      render();
    } else if (k === 'see') {
      seeEv(evOf(v));
      guide(false);
    } else if (k === 'way') {
      const s = evOf(v);
      setGoal({ name: s.name, u: s.at[0], v: s.at[1], r: 3 });
      guide(false);
    } else if (k === 'about') {
      guide(false);
      about(evOf(v));
    } else if (k === 'ride' || k === 'goober') {
      guide(false);
      phone()?.open('ride');
    } else if (k === 'cam') photo(true);
    else if (k === 'poi') {
      const p = POI[+v];
      go(p[0], p[1], min(p[2], 8));
      guide(false);
    }
  };
  function guide(on) {
    pause(!!on, on ? 'guide' : null);
    document.body.classList.toggle('guiding', !!on);
    if (on) {
      rec.close();
      render();
    }
  }
  $('guideX').onclick = () => {
    document.body.classList.remove('guiding');
    pause(!touch);
  };
  // ---- big map: drag, zoom, pick a street or a place, then route or jump
  const M = $('map'),
    mc = M.querySelector('canvas'),
    V = S.map,
    SC = 2,
    pt = (u, v) => [((u + 350) * SC - V.x) * V.z + mc.width / 2, ((1268 - v) * SC - V.y) * V.z + mc.height / 2],
    un = (x, y) => [((x - mc.width / 2) / V.z + V.x) / SC - 350, 1268 - ((y - mc.height / 2) / V.z + V.y) / SC];
  function paint() {
    if (M.hidden) return;
    const dpr = min(2, devicePixelRatio),
      r = mc.getBoundingClientRect();
    mc.width = r.width * dpr;
    mc.height = r.height * dpr;
    const x = mc.getContext('2d'),
      q = dpr;
    x.fillStyle = MAP.land;
    x.fillRect(0, 0, mc.width, mc.height);
    x.setTransform(V.z, 0, 0, V.z, mc.width / 2 - V.x * V.z, mc.height / 2 - V.y * V.z);
    x.imageSmoothingQuality = 'high';
    const [SM, ex] = car0.south();
    const vec = V.z > 0.1 * q,
      cm = county(vec);
    if (cm) x.drawImage(cm[0], (cm[1][0] + 350) * 2, (1268 - cm[1][3]) * 2, (cm[1][1] - cm[1][0]) * 2, (cm[1][3] - cm[1][2]) * 2);
    if (cm && vec) {
      // close in, the county's roads are drawn as lines
      const a = [V.x / SC - 350 - mc.width / V.z / SC / 2, V.x / SC - 350 + mc.width / V.z / SC / 2],
        b = [1268 - V.y / SC - mc.height / V.z / SC / 2, 1268 - V.y / SC + mc.height / V.z / SC / 2];
      x.lineCap = x.lineJoin = 'round';
      const E = [];
      for (let i = D.all.county; i < D.all.e.length; i++) {
        const e = D.all.e[i],
          m = e.p[e.p.length >> 1],
          r = e.len;
        if (m[0] > a[0] - r && m[0] < a[1] + r && m[1] > b[0] - r && m[1] < b[1] + r) E.push(e);
      }
      for (const pass of [0, 1])
        for (const e of E) {
          x.strokeStyle = pass ? (e.hc >= 12 ? MAP.fast : e.hc >= 6 ? MAP.main : MAP.road) : MAP.edge;
          x.lineWidth = e.w * SC + (pass ? 0 : 5);
          x.beginPath();
          e.p.forEach((p, j) => x[j ? 'lineTo' : 'moveTo']((p[0] + 350) * SC, (1268 - p[1]) * SC));
          x.stroke();
        }
    }
    if (SM) x.drawImage(SM, (ex[0] + 350) * 2, (1268 - ex[1]) * 2, ex[2] * ex[3] * 2, ex[2] * ex[4] * 2);
    if (outer()) x.drawImage(outer(), 0, 0, outer().width, (outer().height * (3060 + 780)) / 4560, -2700, -3584, 6000, 7680);
    x.drawImage(base(), 0, 0);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.lineCap = x.lineJoin = 'round';
    if (S.path) {
      for (const [w, c] of [
        [11, '#fff'],
        [7, AZALEA],
      ]) {
        x.lineWidth = w * q;
        x.strokeStyle = c;
        x.beginPath();
        S.path.p.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...pt(...p)));
        x.stroke();
      }
    }
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const used = [],
      txt = (s, a, b, z, ro, c, force) => {
        x.font = `800 ${z * q}px Overpass, sans-serif`;
        const w = x.measureText(s).width / 2 + 4 * q,
          h = z * q * 0.65,
          bx = ro ? [a - h, b - w, a + h, b + w] : [a - w, b - h, a + w, b + h];
        if (!force && used.some((u) => u[0] < bx[2] && u[2] > bx[0] && u[1] < bx[3] && u[3] > bx[1])) return;
        used.push(bx);
        x.save();
        x.translate(a, b);
        x.rotate(ro);
        x.lineWidth = (z * q) / 4;
        x.strokeStyle = MAP.halo;
        x.strokeText(s, 0, 0);
        x.fillStyle = c;
        x.fillText(s, 0, 0);
        x.restore();
      },
      dot = (u, v, rr, c) => {
        const p = pt(u, v);
        x.beginPath();
        x.arc(...p, rr * q, 0, 7);
        x.fillStyle = c;
        x.fill();
        x.lineWidth = 2.5 * q;
        x.strokeStyle = INK;
        x.stroke();
        used.push([p[0] - rr * q, p[1] - rr * q, p[0] + rr * q, p[1] + rr * q]);
        return p;
      };
    for (const p of POI) dot(p[0], p[1], 5, sv.read.includes(p.k) ? MAP.built : HAINT);
    for (const s of LF.on)
      if (!s.quiet) {
        const p = dot(s.at[0], s.at[1], 9, PEACH);
        txt(s.name, p[0], p[1] - 20 * q, 14, 0, '#ffdcc2');
      }
    for (const [s, u, v, z] of LBL)
      if (z > 60 ? V.z < 1.1 * q : V.z > 0.32 * q) txt(s, ...pt(u, v), z > 60 ? 16 : z > 40 ? 20 : 15, 0, PETAL);
    const seen = {};
    const vw = [un(0, mc.height), un(mc.width, 0)];
    for (const e of (S.es ||= [...(D.all || D.net).e].filter((e) => !e.s || e.k).sort((a, b) => b.len - a.len))) {
      if (
        e.s &&
        (V.z < (e.k >= 2 ? 0.09 : 0.4) * q ||
          e.p[0][0] < vw[0][0] ||
          e.p[0][0] > vw[1][0] ||
          e.p[0][1] < vw[0][1] ||
          e.p[0][1] > vw[1][1])
      )
        continue;
      if (!e.s && V.z < 0.3 * q) continue;
      const n = e.n
        .replace(/^(East|West) /, '')
        .replace(' Street', '')
        .replace(' Avenue', '');
      if (!n || /Lane/.test(e.n) || (seen[n] = (seen[n] || 0) + 1) > (V.z > 0.9 * q ? 5 : 2)) continue;
      const m = D.along(e, e.len / 2),
        ro = e.s ? -Math.atan(m[3] / (abs(m[2]) < 0.02 ? 0.02 : m[2])) : abs(m[2]) > 0.7 ? 0 : -PI / 2;
      txt(n, ...pt(m[0], m[1]), 13, ro, PETAL);
    }
    if (V.z > 1.2 * q) for (const p of POI) txt(p[3], pt(p[0], p[1])[0], pt(p[0], p[1])[1] + 16 * q, 13, 0, '#d3f0ec');
    const mine = car0();
    if (!P.car && mine) {
      const c = pt(mine.x, -mine.z),
        r = 7 * q;
      x.fillStyle = PETAL;
      x.strokeStyle = INK;
      x.lineWidth = 2.5 * q;
      x.beginPath();
      x.roundRect(c[0] - r, c[1] - r, r * 2, r * 2, 3 * q);
      x.fill();
      x.stroke();
    }
    if (S.goal) {
      const p = pt(S.goal.u, S.goal.v);
      x.fillStyle = AZALEA;
      x.strokeStyle = '#fff';
      x.lineWidth = 3 * q;
      x.beginPath();
      x.moveTo(p[0], p[1]);
      x.bezierCurveTo(p[0] - 20 * q, p[1] - 20 * q, p[0] - 14 * q, p[1] - 38 * q, p[0], p[1] - 38 * q);
      x.bezierCurveTo(p[0] + 14 * q, p[1] - 38 * q, p[0] + 20 * q, p[1] - 20 * q, p[0], p[1]);
      x.fill();
      x.stroke();
    }
    if (V.sel) {
      const p = pt(V.sel.u, V.sel.v);
      x.beginPath();
      x.arc(...p, 15 * q, 0, 7);
      x.lineWidth = 4 * q;
      x.strokeStyle = '#fff';
      x.stroke();
    }
    const p = pt(P.x, -P.z);
    x.save();
    x.translate(...p);
    x.rotate(PI - P.yaw);
    x.scale(q * 0.72, q * 0.72);
    x.fillStyle = AZALEA;
    x.strokeStyle = '#fff';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(0, -26);
    x.lineTo(17, 18);
    x.lineTo(0, 9);
    x.lineTo(-17, 18);
    x.closePath();
    x.fill();
    x.stroke();
    x.restore();
  }
  const ex1 = () => car0.south()[1];
  function selMap(u, v, px) {
    const r = 16 * px,
      c = [];
    for (const s of LF.on)
      if (!s.quiet) c.push([hypot(s.at[0] - u, s.at[1] - v) - 2, { u: s.at[0], v: s.at[1], name: s.name, s }]);
    for (const p of POI) c.push([hypot(p[0] - u, p[1] - v), { u: p[0], v: p[1], name: p[3], p }]);
    c.sort((a, b) => a[0] - b[0]);
    if (c[0] && c[0][0] < r) V.sel = c[0][1];
    else {
      const n = D.nearest(u, v, 300),
        q = D.squares.find((q) => u > q[1][0] && u < q[1][2] && v > q[1][1] && v < q[1][3]);
      V.sel = { u, v, name: q ? q[0] : n ? n.e.n : 'Here' };
    }
    const b = $('pickB');
    b.hidden = false;
    b.innerHTML = `<b>${esc(V.sel.name)}</b><div>${btn('route', 'Show route')}${btn('jump', 'Go there now', 'q')}</div>`;
    paint();
  }
  $('pickB').onclick = (e) => {
    const a = e.target.dataset.a,
      s = V.sel;
    if (!a || !s) return;
    if (a === 'route') {
      if (!S.job) setGoal({ name: s.name, u: s.u, v: s.v, r: 3 });
      else toast('Finish your ride first');
    } else if (s.s || s.p) go(s.u, s.v, 8);
    else travel(s.u, -s.v);
    bigMap(false);
  };
  function bigMap(on) {
    M.hidden = !on;
    if (!on) return;
    guide(false);
    $('pickB').hidden = true;
    V.sel = null;
    const dpr = min(2, devicePixelRatio);
    V.z = max(0.5, min(innerWidth, 900) / 900) * dpr * 0.9;
    V.x = (P.x + 350) * SC;
    V.y = (1268 + P.z) * SC;
    lim();
    paint();
  }
  const lim = () => {
      const dpr = min(2, devicePixelRatio);
      V.z = clamp(V.z, 0.0075 * dpr, 2.6 * dpr);
      V.x = county() ? clamp(V.x, -62500, 51900) : clamp(V.x, -9500, 17000);
      V.y = county() ? clamp(V.y, -47800, 66500) : clamp(V.y, -3000, 28600);
    },
    tp = new Map();
  let mv = 0,
    pd = 0;
  const zoom = (k, cx, cy) => {
    const r = mc.getBoundingClientRect(),
      d = mc.width / r.width,
      a = (cx - r.left) * d - mc.width / 2,
      b = (cy - r.top) * d - mc.height / 2,
      z0 = V.z;
    V.z *= k;
    lim();
    V.x += a / z0 - a / V.z;
    V.y += b / z0 - b / V.z;
    lim();
    paint();
  };
  mc.addEventListener('pointerdown', (e) => {
    mc.setPointerCapture(e.pointerId);
    tp.set(e.pointerId, [e.clientX, e.clientY]);
    mv = 0;
    pd = 0;
  });
  mc.addEventListener('pointermove', (e) => {
    const o = tp.get(e.pointerId);
    if (!o) return;
    const dpr = mc.width / mc.getBoundingClientRect().width;
    if (tp.size === 1) {
      const dx = e.clientX - o[0],
        dy = e.clientY - o[1];
      mv += abs(dx) + abs(dy);
      V.x -= (dx * dpr) / V.z;
      V.y -= (dy * dpr) / V.z;
      lim();
    }
    tp.set(e.pointerId, [e.clientX, e.clientY]);
    if (tp.size === 2) {
      const [a, b] = [...tp.values()],
        d = hypot(a[0] - b[0], a[1] - b[1]);
      mv = 99;
      if (pd) {
        zoom(d / pd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      }
      pd = d;
    }
    paint();
  });
  const up = (e) => {
    if (tp.has(e.pointerId) && tp.size === 1 && mv < 7 && e.type === 'pointerup') {
      const r = mc.getBoundingClientRect(),
        d = mc.width / r.width,
        [u, v] = un((e.clientX - r.left) * d, (e.clientY - r.top) * d);
      if (
        (abs(u) < 350 && v > -780 && v < 1268) ||
        (v < -780 && v > ex1()[1] - ex1()[2] * ex1()[4] && u > ex1()[0] && u < ex1()[0] + ex1()[2] * ex1()[3])
      )
        selMap(u, v, d / V.z / SC);
    }
    tp.delete(e.pointerId);
    pd = 0;
  };
  mc.addEventListener('pointerup', up);
  mc.addEventListener('pointercancel', up);
  mc.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY);
    },
    { passive: false },
  );
  addEventListener('resize', paint);
  $('mapX').onclick = () => bigMap(false);
  $('mapI').onclick = () => zoom(1.5, innerWidth / 2, innerHeight / 2);
  $('mapO').onclick = () => zoom(1 / 1.5, innerWidth / 2, innerHeight / 2);
  // ---- what the J key does right now
  let ctx = null;
  function context(nearCar) {
    ctx = null;
    const e = LF.near;
    if (S.job && S.job.st === 'pick' && !P.car && nearCar) ctx = { k: 'F', t: 'Drive this car' };
    else if (P.car) ctx = null;
    else if (e && LF.nearD < (e.id === 'jazz' ? 13 : 7.5))
      ctx = P.act
        ? { k: 'J', t: 'Stop' }
        : e.join && !S.readEv?.includes(e.id)
          ? {
              k: 'J',
              t: `${e.name}: read`,
              f: () => {
                (S.readEv = S.readEv || []).push(e.id);
                about(e);
              },
            }
          : e.join
            ? {
                k: 'J',
                t: 'Join in',
                f: () => {
                  P.act = e.join;
                  rec.close();
                },
              }
            : { k: 'J', t: `${e.name}: read`, f: () => about(e) };
    else {
      let b = 1e9,
        r = null;
      for (const p of POI) {
        const d = hypot(p[0] - P.x, p[1] + P.z);
        if (d < p[2] && d < b) {
          b = d;
          r = p;
        }
      }
      if (nearCar) ctx = { k: 'F', t: 'Drive this car' };
      else if (r)
        ctx = {
          k: 'J',
          t: 'Read: ' + r[3],
          f: () => {
            if (!sv.read.includes(r.k)) {
              sv.read.push(r.k);
              save();
              toast(`${sv.read.length} of ${POI.length} places read`);
            }
            rec.card(rec.markCard(r[3], r[4], r[5]));
          },
        };
    }
    if (P.act && !ctx) P.act = null;
    return ctx;
  }
  return {
    S,
    route,
    setGoal,
    photo,
    snap,
    guide,
    render,
    bigMap,
    context,
    find,
    SHOT,
    sv,
    go,
    seeEv,
    get job() {
      return S.job;
    },
    use() {
      if (P.act) {
        P.act = null;
        return true;
      }
      if (ctx?.f) {
        ctx.f();
        return true;
      }
      return false;
    },
    crash(v) {
      if (v > 2) phone()?.bump(min(2, v * 0.14));
    },
    path: () => S.path,
    route,
    step(dt, night) {
      t += dt;
      mm.uniforms.t.value = t;
      mm.uniforms.n.value = night;
      const g = S.goal;
      if (g) {
        const d = hypot(g.u - P.x, g.v + P.z);
        if ((pT -= dt) < 0) {
          pT = 1.1;
          const old = S.path;
          let keep = false;
          if (old?.legs && P.car && S.inCar === true && nav()?.S.on === old && nav().S.off < 26) keep = true;
          if (!keep) {
            if (old?.legs && P.car && S.inCar && old.goal === g) toast('Rerouting');
            S.path = route(P.x, -P.z, g.u, g.v, !!P.car, P.car ? [sin(P.car.yaw), -cos(P.car.yaw)] : null);
            if (S.path) S.path.goal = g;
          }
          S.inCar = !!P.car;
          if (S.path && !P.car) {
            const L = hypot(g.u - P.x, g.v + P.z);
            if (L < 90 || L * 1.9 < S.path.len)
              S.path = {
                p: [
                  [P.x, -P.z],
                  [g.u, g.v],
                ],
                len: L,
              };
            else {
              S.path.p.unshift([P.x, -P.z]);
              S.path.p.push([g.u, g.v]);
            }
          }
        }
        const el = $('taskD'),
          L = S.path ? max(d, S.path.legs && nav()?.S.on === S.path ? S.path.len - nav().S.s : S.path.len) : d;
        if (el) {
          const j = S.job;
          el.textContent = `${miles(L)}${j && j.st === 'drop' ? `, ${floor(j.tt / 60)}:${String(floor(j.tt % 60)).padStart(2, '0')}` : ''}`;
        }
        if (!S.job && (d < 9 || (S.path?.legs && P.car && nav()?.S.on === S.path && S.path.len - nav().S.s < 12 && d < 90))) {
          toast('You are there');
          snd.chime?.(0);
          setGoal(null);
        }
      }
    },
  };
}

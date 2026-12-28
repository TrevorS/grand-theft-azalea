// A camera drone. Launch it from wherever you stand, fly it anywhere, and bring back pictures and film.
import * as THREE from 'three';
const { min, max, abs, sin, cos, atan2, hypot, PI, exp, round } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  wrap = (a) => atan2(sin(a), cos(a));

export function drone({ scene, cam, solids, gy, down, input, snd, toast, subject, $ }) {
  const p = new THREE.Vector3(),
    v = new THREE.Vector3(),
    a = new THREE.Vector3(),
    q = new THREE.Vector3(),
    E = new THREE.Euler(0, 0, 0, 'YXZ'),
    home = new THREE.Vector3(),
    body = model(),
    D = {
      on: false,
      p,
      v,
      yaw: 0,
      yr: 0,
      pitch: -0.12,
      roll: 0,
      tilt: 0,
      fov: 62,
      chase: false,
      orbit: null,
      follow: null,
      man: { on: 0, x: 0, z: 0, wx: 0, wz: 0 },
      hang: null,
      back: 0,
      rec: null,
      t: 0,
    };
  body.g.visible = false;
  scene.add(body.g);
  const chaseP = new THREE.Vector3();

  function launch(x, y, z, yaw, man = 0) {
    D.on = true;
    Object.assign(D.man, { on: man, x: 0, z: 0, wx: 0, wz: 0 });
    D.chase = !!man;
    D.hang = null;
    // step up and back, so the pilot is in the first frame
    p.set(x + sin(yaw) * 0.6, y + 2.2, z + cos(yaw) * 0.6);
    home.set(x, y, z);
    v.set(0, 5.5, 0);
    D.yaw = yaw;
    D.yr = D.roll = D.tilt = D.back = 0;
    D.pitch = -0.1;
    D.fov = 62;
    D.orbit = D.follow = null;
    $('drL').setAttribute('aria-pressed', false);
    D.t = 0;
    chaseP.copy(p);
    $('dr').hidden = false;
    snd.drone(1, 0);
  }
  function land() {
    D.on = false;
    body.g.visible = false;
    $('dr').hidden = true;
    snd.drone(0, 0);
    if (D.rec) record();
  }
  // how high something solid stands at a point, or null
  const top = (x, z) => max(gy(x, z), solids.roof(x, z, 0) || -99);

  function step(dt) {
    D.t += dt;
    const g = input(),
      K = (n) => (down(n) ? 1 : 0),
      fast = down('Shift') || g.run,
      vm = fast ? 46 : 15,
      ac = fast ? 2.1 : 2.6;
    let f = clamp(K('w') - K('s') + (g.y || 0), -1, 1),
      s = clamp(K('d') - K('a') + (g.x || 0), -1, 1),
      u = clamp(K('space') - K('c') + (g.up || 0), -1, 1),
      r = clamp(K('q') - K('e') - (g.rx || 0), -1, 1);
    const ti = K('ArrowUp') - K('ArrowDown') + (g.ry || 0) * -1;
    r = clamp(r + K('ArrowLeft') - K('ArrowRight'), -1, 1);
    D.pitch = clamp(D.pitch + ti * dt * 0.8 + (g.dy || 0), -1.5, 0.7);
    if (f || s || u) D.back = 0;
    if (D.follow) {
      // stay with the car: A and D swing round it, W and S closer or farther, Space and C up and down
      const o = D.follow,
        t = subject();
      home.set(t.x, t.y, t.z);
      o.yaw += wrap(t.yaw - o.yaw) * (1 - exp(-dt * 1.1));
      o.a += (s * 0.9 + r * 0.9) * dt;
      o.r = clamp(o.r - f * dt * (fast ? 24 : 9), 4, 90);
      o.h = clamp(o.h + u * dt * (fast ? 18 : 7), 1.2, 80);
      const w = o.yaw + PI + o.a,
        X = t.x + sin(w) * o.r,
        Z = t.z + cos(w) * o.r;
      let Y = t.y + o.h;
      // over the roofs and treetops in the way, not through them
      for (const k of [0, 0.35, 0.7])
        Y = max(Y, top(p.x + (t.x - p.x) * k * 0.6 + t.vx * k, p.z + (t.z - p.z) * k * 0.6 + t.vz * k) + 2.2);
      a.set(t.vx + clamp((X - p.x) * 1.7, -30, 30), clamp((Y - p.y) * 1.6, -9, 16), t.vz + clamp((Z - p.z) * 1.7, -30, 30));
      const lx = t.x + t.vx * 0.35 - p.x,
        lz = t.z + t.vz * 0.35 - p.z;
      D.yaw += wrap(atan2(lx, lz) - D.yaw) * min(1, dt * 5);
      D.pitch += (atan2(t.y + 1.1 - p.y, hypot(lx, lz)) - D.pitch) * min(1, dt * 4);
      r = 0;
    } else if (D.back) {
      // fly home: climb clear, cross, come down
      const dx = home.x - p.x,
        dz = home.z - p.z,
        l = hypot(dx, dz),
        ht = l > 14 ? max(home.y + 38, 0) : home.y + 3;
      a.set((dx / (l || 1)) * min(l * 0.7, 34), clamp((ht - p.y) * 0.9, -9, 12), (dz / (l || 1)) * min(l * 0.7, 34));
      if (p.y < ht - 12 && l > 14) a.x = a.z = 0;
      if (l > 14) r = clamp(wrap(atan2(dx, dz) - D.yaw) * 1.4, -1, 1);
      else if (l < 1.2 && abs(p.y - ht) < 0.6) return 'home';
    } else if (D.orbit) {
      // circle a subject and keep it in the middle; A and D set the speed, W and S the distance
      const o = D.orbit;
      o.w += (clamp(o.w0 + s * 0.35, -0.9, 0.9) - o.w) * min(1, dt * 1.5);
      if (s) o.w0 = clamp(o.w0 + s * dt * 0.25, -0.6, 0.6);
      o.r = clamp(o.r - f * dt * (fast ? 40 : 14), 4, 400);
      o.a += (o.w * dt * 26) / max(o.r, 12);
      const tx = o.x + sin(o.a) * o.r,
        tz = o.z + cos(o.a) * o.r;
      a.set((tx - p.x) * 2.4, u * 9, (tz - p.z) * 2.4);
      D.yaw += wrap(atan2(o.x - p.x, o.z - p.z) - D.yaw) * min(1, dt * 4);
      D.pitch += (atan2(o.y - p.y, hypot(o.x - p.x, o.z - p.z)) - D.pitch) * min(1, dt * 3);
      r = 0;
    } else {
      const S = sin(D.yaw),
        C = cos(D.yaw);
      a.set((S * f - C * s) * vm, u * (fast ? 20 : 8), (C * f + S * s) * vm);
      const l = hypot(a.x, a.z);
      if (l > vm) {
        a.x *= vm / l;
        a.z *= vm / l;
      }
      // a breath of wind while it hovers
      a.x += sin(D.t * 0.7) * 0.12;
      a.y += sin(D.t * 1.1 + 2) * 0.1;
      a.z += cos(D.t * 0.53) * 0.12;
    }
    D.yr += (r * (fast ? 1.9 : 1.15) - D.yr) * (1 - exp(-dt * 5));
    D.yaw += D.yr * dt - (g.dx || 0);
    q.copy(v);
    v.lerp(a, 1 - exp(-dt * (D.follow ? 4.5 : ac)));
    // lean into the acceleration, like the real thing; the gimbal takes most of it out
    const ax = (v.x - q.x) / max(dt, 1e-3),
      az = (v.z - q.z) / max(dt, 1e-3),
      lat = ax * -cos(D.yaw) + az * sin(D.yaw),
      lon = ax * sin(D.yaw) + az * cos(D.yaw),
      vl = v.x * -cos(D.yaw) + v.z * sin(D.yaw);
    D.roll += (clamp(lat * 0.03 + vl * 0.008 - D.yr * hypot(v.x, v.z) * 0.012, -0.6, 0.6) - D.roll) * min(1, dt * 5);
    D.tilt += (clamp(lon * 0.03 + (v.x * sin(D.yaw) + v.z * cos(D.yaw)) * 0.009, -0.6, 0.6) - D.tilt) * min(1, dt * 5);
    // walls stop it one axis at a time, roofs and ground push it up
    const nx = p.x + v.x * dt,
      nz = p.z + v.z * dt,
      hit = (x, z) => solids.roof(x, z, 0) > p.y - 0.25;
    if (!hit(nx + Math.sign(v.x) * 0.5, p.z)) p.x = nx;
    else {
      if (abs(v.x) > 5) snd.crash(min(4, abs(v.x) * 0.3));
      v.x *= -0.25;
    }
    if (!hit(p.x, nz + Math.sign(v.z) * 0.5)) p.z = nz;
    else {
      if (abs(v.z) > 5) snd.crash(min(4, abs(v.z) * 0.3));
      v.z *= -0.25;
    }
    p.y += v.y * dt;
    const fl = top(p.x, p.z);
    if (fl < p.y + 1.5 && p.y < fl + 0.6) {
      p.y = fl + 0.6;
      v.y = max(0, v.y);
    }
    p.y = max(p.y, gy(p.x, p.z) + 0.6);
    if (p.y > 600) {
      p.y = 600;
      v.y = min(0, v.y);
    }
    // you, holding the bar underneath, swinging with every push
    {
      const g = 9.81 / 2.3,
        m = D.man;
      m.wx += (-g * sin(m.x) - (ax * 0.42) / 2.3 - m.wx * 0.9) * dt;
      m.wz += (-g * sin(m.z) - (az * 0.42) / 2.3 - m.wz * 0.9) * dt;
      m.x = clamp(m.x + m.wx * dt, -1, 1);
      m.z = clamp(m.z + m.wz * dt, -1, 1);
      if (m.on) {
        // feet clear the ground
        const f = top(p.x, p.z) + 2.5;
        if (p.y < f) {
          p.y += (f - p.y) * min(1, dt * 8);
          v.y = max(0, v.y);
        }
      }
      D.hang = m.on
        ? { x: p.x + sin(m.x) * 2.02, y: p.y - 0.36 - cos(m.x) * cos(m.z) * 2.02, z: p.z + sin(m.z) * 2.02, yaw: D.yaw }
        : null;
    }
    const cd = D.man.on ? 6.4 : 2.6;
    // the camera
    if (D.chase) {
      q.set(p.x - sin(D.yaw) * cd, p.y + (D.man.on ? 0.5 : 0.75), p.z - cos(D.yaw) * cd);
      chaseP.lerp(q, 1 - exp(-dt * 7));
      if (chaseP.distanceTo(q) > 14) chaseP.copy(q);
      cam.position.copy(chaseP);
      for (let i = 0; i < 6 && solids.roof(cam.position.x, cam.position.z, 0) > cam.position.y; i++) cam.position.lerp(p, 0.3);
      cam.position.y = max(cam.position.y, gy(cam.position.x, cam.position.z) + 0.3);
      cam.lookAt(
        p.x + sin(D.yaw) * 6,
        p.y - (D.man.on ? 1.1 : 0) + 6 * Math.tan(clamp(D.pitch, -0.9, 0.6)) * 0.6,
        p.z + cos(D.yaw) * 6,
      );
    } else {
      cam.position.copy(p);
      E.set(D.pitch - (fast ? D.tilt * 0.25 : 0), D.yaw + PI, -D.roll * (fast ? 0.55 : 0.12));
      cam.quaternion.setFromEuler(E);
    }
    body.g.visible = D.chase;
    body.g.position.copy(p);
    body.g.scale.setScalar(D.man.on ? 3.6 : 1.25);
    body.bar.visible = !!D.man.on;
    body.g.rotation.set(D.tilt, D.yaw, D.roll, 'YXZ');
    for (const m of body.rot) m.rotation.y += dt * 60;
    body.gim.rotation.x = -D.pitch - D.tilt;
    const sp = v.length();
    snd.drone(D.chase ? 0.7 : 0.45, sp / 46 + max(0, v.y) * 0.03);
    hud(sp);
  }
  let hT = 0;
  function hud(sp) {
    if (hT++ % 6) return;
    const n = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][((round((PI - D.yaw) / (PI / 4)) % 8) + 8) % 8];
    $('drN').innerHTML =
      `<b>${round((p.y - gy(p.x, p.z)) * 3.281)}</b> ft<b>${round(sp * 2.237)}</b> mph<b>${n}</b>${D.follow ? '<i>Following</i>' : D.orbit ? '<i>Orbit</i>' : D.back ? '<i>Going home</i>' : ''}${D.rec ? `<i class="on">Recording ${Math.floor((performance.now() - D.rec.t) / 1000)}s</i>` : ''}`;
  }
  // circle whatever is in the middle of the picture
  function orbit() {
    D.follow = null;
    $('drL').setAttribute('aria-pressed', false);
    if (D.orbit) {
      D.orbit = null;
      return;
    }
    const d = cam.getWorldDirection(new THREE.Vector3());
    let t = 4;
    for (; t < 320; t += 1.5) {
      const x = p.x + d.x * t,
        y = p.y + d.y * t,
        z = p.z + d.z * t;
      if (top(x, z) > y) break;
    }
    if (t >= 320) t = 60;
    t += 3;
    const x = p.x + d.x * t,
      z = p.z + d.z * t;
    D.orbit = { x, z, y: p.y + d.y * t, r: hypot(p.x - x, p.z - z), a: atan2(p.x - x, p.z - z), w: 0, w0: 0.3 };
  }
  const save = (url, name) => {
    const l = $('drS');
    l.href = url;
    l.download = name;
    l.hidden = false;
    l.textContent = /webm|mp4/.test(name) ? 'Save video' : 'Save photo';
    l.click();
  };
  function photo(draw) {
    draw();
    D.shot?.($('c'));
    $('c').toBlob((b) => b && save(URL.createObjectURL(b), 'savannah-drone.png'), 'image/png');
    snd.shutter();
    const w = $('flash');
    w.style.transition = 'none';
    w.style.opacity = 0.85;
    requestAnimationFrame(() => {
      w.style.transition = 'opacity .5s';
      w.style.opacity = 0;
    });
  }
  function record() {
    if (D.rec) {
      D.rec.m.stop();
      D.rec = null;
      $('drR').textContent = 'Record';
      return;
    }
    const T = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) =>
      window.MediaRecorder?.isTypeSupported(t),
    );
    if (!T) {
      toast('This browser cannot record video');
      return;
    }
    const s = $('c').captureStream(60),
      au = snd.tap();
    if (au) s.addTrack(au);
    const m = new MediaRecorder(s, { mimeType: T, videoBitsPerSecond: 24e6 }),
      parts = [];
    m.ondataavailable = (e) => e.data.size && parts.push(e.data);
    m.onstop = () =>
      save(URL.createObjectURL(new Blob(parts, { type: T.split(';')[0] })), `savannah-drone.${/mp4/.test(T) ? 'mp4' : 'webm'}`);
    m.start(1000);
    D.rec = { m, t: performance.now() };
    $('drR').textContent = 'Stop';
  }
  function key(k, draw) {
    if (k === 'v') D.chase = !D.chase;
    else if (k === 'o') orbit();
    else if (k === 'l') {
      const t = subject();
      D.orbit = null;
      D.back = 0;
      D.follow = D.follow ? null : { yaw: t.yaw, a: 0, r: 13, h: 5.5 };
      $('drL').setAttribute('aria-pressed', !!D.follow);
    } else if (k === 'k') {
      D.orbit = D.follow = null;
      $('drL').setAttribute('aria-pressed', false);
      D.back = D.back ? 0 : 1;
    } else if (k === 'p' || k === 'Enter') photo(draw);
    else if (k === 'r') record();
    else return false;
    return true;
  }
  return Object.assign(D, { launch, land, step, key, zoom: (d) => (D.fov = clamp(D.fov * (1 + d), 14, 92)) });
}

function model() {
  const g = new THREE.Group(),
    dk = new THREE.MeshStandardMaterial({ color: '#26292d', roughness: 0.45 }),
    lt = new THREE.MeshStandardMaterial({ color: '#c9ccc8', roughness: 0.35 }),
    blur = new THREE.MeshBasicMaterial({
      color: '#15181b',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    rot = [],
    add = (geo, m, x, y, z, to = g) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = m !== blur;
      to.add(o);
      return o;
    };
  const hull = new THREE.SphereGeometry(0.1, 20, 12);
  hull.scale(0.82, 0.5, 1.45);
  add(hull, lt, 0, 0, 0);
  add(new THREE.BoxGeometry(0.09, 0.03, 0.17), dk, 0, 0.042, -0.02);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const arm = add(new THREE.CylinderGeometry(0.009, 0.013, 0.2, 8), lt, x * 0.12, 0.012, z * 0.13);
      arm.rotation.set(0, 0, PI / 2);
      arm.rotation.order = 'YXZ';
      arm.rotation.y = x * z * -0.75;
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.045, 12), dk, x * 0.19, 0.03, z * 0.195);
      const r = new THREE.Group();
      r.position.set(x * 0.19, 0.058, z * 0.195);
      add(new THREE.CircleGeometry(0.118, 28).rotateX(-PI / 2), blur, 0, 0, 0, r);
      add(new THREE.BoxGeometry(0.23, 0.003, 0.014), dk, 0, 0.002, 0, r);
      g.add(r);
      rot.push(r);
      add(
        new THREE.SphereGeometry(0.008, 8, 6),
        new THREE.MeshBasicMaterial({ color: z > 0 ? '#ff4a3a' : '#59ff7a' }),
        x * 0.19,
        0.0,
        z * 0.195,
      );
    }
  const gim = new THREE.Group();
  gim.position.set(0, -0.045, 0.12);
  add(new THREE.SphereGeometry(0.028, 14, 10), dk, 0, 0, 0, gim);
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 14).rotateX(PI / 2), dk, 0, 0, 0.026, gim);
  g.add(gim);
  g.scale.setScalar(1.25);
  // a trapeze bar on two lines
  const bar = new THREE.Group();
  add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.2, 8).rotateZ(PI / 2), dk, 0, -0.1, 0, bar);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.0018, 0.0018, 0.1, 5), dk, s * 0.085, -0.05, 0, bar);
  g.add(bar);
  return { g, rot, gim, bar };
}

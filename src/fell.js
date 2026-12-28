// The city comes apart. Trees go over from the root or snap at the trunk, poles lean and take the wires with them,
// roofs shed shingles, and what lands in the water floats. Sixteen big things can be down at once; the bend is done on
// the graphics card, so a tree of ten thousand leaves falls as cheaply as a signpost.
import { feel } from './feel.js';
import * as THREE from 'three';
const { sin, cos, atan2, min, max, abs, hypot, random, PI, floor, exp, sqrt, asin } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  V4 = () => new THREE.Vector4(1e6, 1e6, 0, 0),
  MX = 16;
export const FU = {
  uFel: { value: Array.from({ length: MX }, V4) }, // x, z, which way, how far over
  uFeB: { value: Array.from({ length: MX }, V4) }, // ground, tree number (-1 south side, -3 a pole with wires), radius, where it broke
  uFeD: { value: Array.from({ length: MX }, () => new THREE.Vector4()) }, // shoved along the ground
  uFeN: { value: 0 },
};
export const FELL = `uniform vec4 uFel[${MX}],uFeB[${MX}],uFeD[${MX}];uniform int uFeN;
vec3 fellR(int i,vec3 p){float hb=uFeB[i].x+uFeB[i].w;if(p.y<hb)return uFeB[i].w>.01?p:p+uFeD[i].xyz;vec3 b=vec3(uFel[i].x,hb,uFel[i].y),d=p-b;vec2 h=vec2(sin(uFel[i].z),cos(uFel[i].z));float a=uFel[i].w,f=dot(d.xz,h),c=cos(a),s=sin(a);d.xz+=h*(f*c+d.y*s-f);d.y=max(d.y*c-f*s,-uFeB[i].w-.15);return b+d+uFeD[i].xyz;}
vec3 fellT(vec3 p,vec2 b){for(int i=0;i<${MX};i++){if(i>=uFeN)break;if(distance(b,uFel[i].xy)<.45)return fellR(i,p);}return p;}
vec3 fellI(vec3 p,float id){if(id>.5)for(int i=0;i<${MX};i++){if(i>=uFeN)break;if(abs(uFeB[i].y-id)<.5)return fellR(i,p);}return p;}
vec3 fellC(vec3 p,float id){if(id>.5)return fellI(p,id);for(int i=0;i<${MX};i++){if(i>=uFeN)break;if(uFeB[i].y<0.&&uFeB[i].y>-2.&&distance(p.xz,uFel[i].xy)<uFeB[i].z)return fellR(i,p);}return p;}
vec3 fellM(vec3 p){for(int i=0;i<${MX};i++){if(i>=uFeN)break;if(uFeB[i].y>-2.&&distance(p.xz,uFel[i].xy)<uFeB[i].z*.8)return fellR(i,p);}return p;}
vec3 fellW(vec3 p){for(int i=0;i<${MX};i++){if(i>=uFeN)break;if(uFeB[i].y<-2.){float d=distance(p.xz,uFel[i].xy),w=max(0.,1.-d/44.);if(w>0.){vec3 t=vec3(uFel[i].x,uFeB[i].x+8.8,uFel[i].y);p+=(fellR(i,t)-t)*w*w;p.y=max(p.y,uFeB[i].x+.08);}}}return p;}
`;
// put the bend into a material: after the vertex is placed in the world, before it is seen
export const bend = (s, how) => {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\n${FELL}${how === 'id' ? 'attribute float aT;' : ''}`)
    .replace(
      '#include <project_vertex>',
      `vec4 fw=vec4(transformed,1.);
#ifdef USE_INSTANCING
fw=instanceMatrix*fw;fw.xyz=fellT(fw.xyz,instanceMatrix[3].xz);
#else
${how === 'id' ? 'fw.xyz=fellI(fw.xyz,aT);' : how === 'wire' ? 'fw.xyz=fellW(fw.xyz);' : ''}
#endif
vec4 mvPosition=modelViewMatrix*fw;gl_Position=projectionMatrix*mvPosition;`,
    )
    .replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>\n#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nworldPosition=modelMatrix*fw;\n#endif`,
    );
};
export const bendMat = (m, how) => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, FU);
    bend(s, how);
  };
  m.customProgramCacheKey = () => 'bend' + how + m.type;
  return m;
};

export function breakable({ scene, T, D, SO, gy, solids, P, C, city, cam, snd, FL, NW, HU, U, still, onFall }) {
  // ---- trees by where they stand
  const S = 24,
    G = new Map();
  T.trees.forEach((t, i) => {
    if (t[3] === 2) return;
    const k = floor(t[0] / S) + 4096 * floor(-t[1] / S);
    (G.get(k) || G.set(k, []).get(k)).push([
      t[0],
      t[2],
      -t[1],
      max(2.5, t[6] || t[5] || 4),
      max(1, t[7] || 1.2),
      (t[4] || 3) * 0.0127,
      i + 1,
    ]);
  });
  const treesNear = (x, z, r) => {
    const o = [];
    if (z < 800)
      for (let i = floor((x - r) / S); i <= floor((x + r) / S); i++)
        for (let j = floor((z - r) / S); j <= floor((z + r) / S); j++)
          for (const t of G.get(i + 4096 * j) || []) if (hypot(t[0] - x, t[2] - z) < r) o.push(t);
    if (z > 700)
      for (const t of SO.T.values())
        for (const b of t.T || [])
          if (abs(b.x - x) < 64 + r && abs(b.z - z) < 64 + r)
            for (const q of b.L)
              if (q[3] > 5 && q[5] !== 2 && hypot(q[0] - x, q[2] - z) < r)
                o.push([q[0], q[1], q[2], q[3], q[4], clamp(q[3] * 0.016, 0.12, 0.42), -1]);
    return o;
  };
  // ---- what is down
  const L = [],
    A = FU.uFel.value,
    B = FU.uFeB.value,
    DD = FU.uFeD.value,
    sparks = [];
  solids.fell = [];
  const pack = () => {
    L.forEach((f, i) => {
      A[i].set(f.x, f.z, f.dir, f.a);
      B[i].set(f.y, f.id, f.R * 1.25, f.hb);
      DD[i].set(f.ox || 0, f.oy || 0, f.oz || 0, 0);
    });
    FU.uFeN.value = L.length;
  };
  const up = (f) => {
    if (f.s) f.s.x = f.sx;
    if (f.lamp) {
      const [q, j, l] = f.lamp;
      q.lamps[j] = l;
      if (q.glow?.geometry.attributes.position.array) {
        q.glow.geometry.attributes.position.setY(j, l[1]);
        q.glow.geometry.attributes.position.needsUpdate = true;
      }
      SO.dirty = 1;
    }
    solids.fell = solids.fell.filter((o) => o.f !== f);
    L.splice(L.indexOf(f), 1);
    NW.touch(f.x, f.z, f.h + 3);
  };
  const isDown = (x, z) => L.some((f) => hypot(f.x - x, f.z - z) < 0.5);
  // over it goes. kind: tree or pole
  const fell = (kind, t, dir, push = 0.2, snap = 0) => {
    const [x, y, z, h, R, r, id] = t;
    if (isDown(x, z)) return null;
    if (L.length >= MX) {
      const far = [...L].sort((a, b) => hypot(b.x - P.x, b.z - P.z) - hypot(a.x - P.x, a.z - P.z))[0];
      if (hypot(far.x - P.x, far.z - P.z) < 90) return null;
      up(far);
    }
    const s = (solids.near(x, z) || []).find((o) => o.r != null && !o.f && hypot(o.x - x, o.z - z) < 0.5) || null,
      hb = snap ? min(h * 0.22, 0.6 + random() * 1.4) : 0,
      f = {
        kind,
        x,
        y,
        z,
        h,
        R,
        r,
        id,
        dir,
        a: 0.02,
        w: push,
        hb,
        s,
        sx: s?.x,
        t: 0,
        end:
          kind === 'pole' ? 1.46 + random() * 0.06 : clamp(PI / 2 - asin(clamp((R * 0.42) / max(h - hb, 1), 0, 0.6)), 0.9, 1.5),
      };
    // a pole in the wind only leans
    if (kind === 'pole' && snap === 2) f.end = 0.35 + random() * 0.35;
    if (s) s.x = 1e7;
    L.push(f);
    pack();
    snd.crack?.(clamp(h / 14, 0.4, 1.4), hypot(x - P.x, z - P.z));
    if (kind === 'pole' && z > 780) {
      // its lamp goes out with it
      for (const q of SO.T.values()) {
        const j = (q.lamps || []).findIndex((l) => hypot(l[0] - x, l[2] - z) < 2.9);
        if (j < 0) continue;
        f.lamp = [q, j, q.lamps[j]];
        q.lamps[j] = [x, -900, z, 0.5];
        if (q.glow) {
          q.glow.geometry.attributes.position.setY(j, -900);
          q.glow.geometry.attributes.position.needsUpdate = true;
        }
        SO.dirty = 1;
        break;
      }
      if (id === -3) zap(x, y + 8.6, z);
    }
    return f;
  };
  const zap = (x, y, z) => {
    sparks.push({ x, y, z, t: 0, on: 0 });
    spark(x, y, z, 34);
  };
  const land = (f) => {
    const d = hypot(f.x - P.x, f.z - P.z),
      big = clamp(f.h / 14, 0.3, 1.5),
      sn = sin(f.dir),
      cs = cos(f.dir),
      len = (f.h - f.hb) * sin(f.a) * (f.kind === 'tree' ? 0.72 : 1);
    snd.crash(5 * big * exp(-d / 60), 'tree');
    feel(big * exp(-d / 25) * 0.9, 380, [120, 40, 60]);
    if (!still) C.shake = max(C.shake, (0.7 * big) / (1 + d * 0.08));
    // the trunk is in the road now: for you, for the cars, and for the water
    if (f.a > 1)
      for (let q = f.hb ? 0.6 : 1.2; q < len; q += 0.9) {
        const X = f.x + (f.ox || 0) + sn * q,
          Z = f.z + (f.oz || 0) + cs * q;
        solids.fell.push({ x: X, z: Z, r: max(0.18, f.r * (1 - (q / len) * 0.6)), k: 't', h: gy(X, Z) + 0.9, f });
      }
    NW.touch(f.x, f.z, f.h + 3);
    if (f.kind === 'tree') {
      for (let i = 0; i < 3; i++) {
        const q = len * (0.45 + 0.4 * random());
        city.WR.leaves(f.x + sn * q, f.z + cs * q, 9 * big, f.R);
      }
      for (let i = 0; i < 7 * big; i++) {
        const q = len * (0.4 + 0.6 * random());
        piece(
          3,
          f.x + sn * q,
          f.y + 1.2,
          f.z + cs * q,
          sn * 2 + (random() - 0.5) * 5,
          2 + random() * 3,
          cs * 2 + (random() - 0.5) * 5,
        );
      }
    }
    // a parked car underneath does not come out of it well
    for (const c of city.cars) {
      if (abs(c.x - f.x) > 30 || abs(c.z - f.z) > 30) continue;
      const a = (c.x - f.x) * sn + (c.z - f.z) * cs,
        o = (c.x - f.x) * cs - (c.z - f.z) * sn;
      if (a > 1 && a < len + 1 && abs(o) < 1.6 && f.a > 0.9) {
        city.WR.dent(c, c.x, c.z, sn, cs, 9);
        city.WR.shards(c.x, c.z, cs, -sn, 5, c);
        snd.crash(6 * exp(-d / 50), 'car');
      }
    }
    onFall?.(f, d);
  };
  // ---- loose pieces: shingles, roofing tin, planks, branches, coolers and bins. Wind carries them, water floats them
  const M = 170,
    K = [
      { s: [0.32, 0.02, 0.22], c: ['#3b3d3f', '#55504a', '#6a5f55'], w: 0.75, f: 0 },
      { s: [1.7, 0.02, 0.75], c: ['#8f979b', '#a4aaa9', '#6f6a62'], w: 1, f: 0 },
      { s: [1.5, 0.04, 0.16], c: ['#c9c3b4', '#a59a86', '#7f8f86'], w: 0.6, f: 1 },
      { s: [1.1, 0.07, 0.07], c: ['#5a4a38', '#4b4030'], w: 0.35, f: 1 },
      { s: [0.62, 0.4, 0.4], c: ['#c5402f', '#e8e6df', '#2f67a8'], w: 0.3, f: 1 },
      { s: [0.55, 0.95, 0.55], c: ['#2c4a37', '#33363a'], w: 0.3, f: 1 },
      { s: [0.95, 0.12, 0.95], c: ['#9c7b4f', '#8a7350'], w: 0.35, f: 1 },
    ],
    mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), M),
    Q = Array.from({ length: M }, () => ({ l: 0 })),
    m4 = new THREE.Matrix4(),
    qt = new THREE.Quaternion(),
    eu = new THREE.Euler(),
    v3 = new THREE.Vector3(),
    s3 = new THREE.Vector3(),
    col = new THREE.Color();
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.visible = false;
  for (let i = 0; i < M; i++) {
    mesh.setMatrixAt(i, m4.makeTranslation(0, -90, 0));
    mesh.setColorAt(i, col.set('#888'));
  }
  scene.add(mesh);
  let qi = 0;
  const piece = (k, x, y, z, vx, vy, vz, l = 26) => {
    const b = Q[qi],
      t = K[k],
      g = 0.75 + random() * 0.5;
    Object.assign(b, {
      k,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      l,
      a: random() * 6,
      b: random() * 6,
      c: 0,
      w: (random() - 0.5) * 9,
      s: t.s.map((v, i) => v * (i === 1 ? 1 : g)),
      wet: 0,
    });
    mesh.setColorAt(qi, col.set(t.c[(random() * t.c.length) | 0]));
    mesh.instanceColor.needsUpdate = true;
    qi = (qi + 1) % M;
  };
  // sparks
  const SM = 90,
    sm = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.025, 0.025, 0.12),
      new THREE.MeshBasicMaterial({ toneMapped: false, color: new THREE.Color(9, 11, 16) }),
      SM,
    ),
    SQ = Array.from({ length: SM }, () => ({ l: 0 }));
  sm.frustumCulled = false;
  sm.visible = false;
  scene.add(sm);
  let si = 0,
    sl = 0;
  const spark = (x, y, z, n) => {
    for (let i = 0; i < n; i++) {
      const a = random() * 6.28,
        v = 1 + random() * 5;
      SQ[si] = { x, y, z, vx: sin(a) * v, vy: random() * 4 - 0.5, vz: cos(a) * v, l: 0.5 + random() * 0.9 };
      si = (si + 1) % SM;
    }
    sl = 2;
  };
  // the roofs around here, sampled a few at a time
  const roofBit = (wx, wz, s) => {
    const a = random() * 6.28,
      r = 14 + random() * 60,
      x = P.x + sin(a) * r,
      z = P.z + cos(a) * r,
      o = (solids.near0(x, z) || []).find(
        (o) =>
          (o.o || o.b) &&
          o.h < 60 &&
          o.h - gy(x, z) > 3.4 &&
          o.h - gy(x, z) < 22 &&
          (o.o ? solids.turned(o, x, z, 0.001) : x > o.b[0] && x < o.b[2] && z > o.b[1] && z < o.b[3]),
      );
    if (!o) return;
    const n = 4 + random() * 9 * s;
    for (let i = 0; i < n; i++)
      piece(
        random() < 0.86 ? 0 : 1,
        x + random() * 2,
        o.h + 0.3 + random() * 0.6,
        z + random() * 2,
        wx * 6 + random() * 2,
        1.5 + random() * 4,
        wz * 6 + random() * 2,
      );
    if (random() < 0.3) snd.clatter?.(hypot(x - P.x, z - P.z));
  };
  let next = 3,
    roof = 0,
    flt = 0,
    calm = 0;
  const afloat = new Set();
  const api = {
    L,
    Q,
    fell,
    treesNear,
    sparks,
    piece,
    // something was driven into. Small things give way, big ones do not
    hit(k) {
      const s = k.s;
      if (s?.f && k.J > 3.5 && s.f.r < 0.32) {
        // already down: a good shove rolls it out of the way
        const t = s.f;
        solids.fell = solids.fell.filter((o) => o.f !== t);
        t.dir += (random() < 0.5 ? -1 : 1) * 0.35;
        t.ox = (t.ox || 0) - k.nx * 1.4;
        t.oz = (t.oz || 0) - k.nz * 1.4;
        pack();
        NW.touch(t.x, t.z, t.h + 3);
        for (let i = 0; i < 5; i++)
          piece(3, k.x, gy(k.x, k.z) + 0.6, k.z, (random() - 0.5) * 6, 2 + random() * 2, (random() - 0.5) * 6);
        return true;
      }
      if (!s || s.r == null || s.f) return false;
      const dir = atan2(-k.nx, -k.nz),
        tree = s.k === 't',
        need = tree ? 5 + s.r * 26 : s.r < 0.1 ? 2 : 4.4;
      if (k.J < need || (tree && s.r > 0.34)) return false;
      const x = s.x,
        z = s.z,
        t = tree
          ? treesNear(x, z, 0.6)[0]
          : [x, gy(x, z), z, s.r < 0.1 ? 2.4 : z > 780 ? 9 : 4, 0.6, s.r, z > 780 && s.r > 0.15 ? -3 : -2];
      if (!t) return false;
      const f = fell(tree ? 'tree' : 'pole', t, dir + (random() - 0.5) * 0.2, 0.7 + k.J * 0.1, 0);
      if (!f) return false;
      f.by = k.car;
      if (!tree) spark(x, t[1] + min(3.4, t[3] * 0.9), z, 16);
      // it gave, so the car keeps most of its speed
      k.car.vx -= k.nx * k.J * 0.62;
      k.car.vz -= k.nz * k.J * 0.62;
      return true;
    },
    // one tree, now, near here, falling with the wind
    windfall(far = 70) {
      const fx = cam.matrixWorld.elements[8] * -1,
        fz = cam.matrixWorld.elements[10] * -1,
        dir = atan2(HU.wx || 0.1, HU.wz || 0.1) + (random() - 0.5) * 0.7,
        ok = treesNear(P.x, P.z, far).filter((t) => {
          const dx = t[0] - P.x,
            dz = t[2] - P.z,
            d = hypot(dx, dz);
          if (d < 9 || t[3] < 5 || isDown(t[0], t[2])) return false;
          // never on top of you
          const a = -(dx * sin(dir) + dz * cos(dir)),
            o = abs(dx * cos(dir) - dz * sin(dir));
          if (a > -2 && a < t[3] + 3 && o < t[4] * 0.55 + 1.5) return false;
          return dx * fx + dz * fz > d * 0.35;
        });
      if (!ok.length) return null;
      ok.sort((a, b) => hypot(a[0] - P.x, a[2] - P.z) - hypot(b[0] - P.x, b[2] - P.z));
      const t = ok[floor(random() * min(6, ok.length))];
      return fell('tree', t, dir, 0.12, random() < 0.45 ? 1 : 0);
    },
    poleDown(far = 80) {
      if (P.z < 780) return null;
      const s = [];
      for (let i = -far; i <= far; i += 10)
        for (let j = -far; j <= far; j += 10)
          for (const o of solids.near0(P.x + i, P.z + j) || []) if (o.r === 0.17 && !s.includes(o)) s.push(o);
      const o = s.filter((o) => hypot(o.x - P.x, o.z - P.z) > 12)[floor(random() * s.length)];
      if (!o) return null;
      return fell(
        'pole',
        [o.x, gy(o.x, o.z), o.z, 9, 0.6, 0.17, -3],
        atan2(HU.wx || 0.1, HU.wz || 0.1),
        0.15,
        random() < 0.5 ? 2 : 0,
      );
    },
    lights(g) {
      for (const s of sparks) if (s.on) g.light(s.x, s.z, 1.3, 14 * s.on, 19 * s.on, 30 * s.on);
    },
    step(dt) {
      const s = HU.s || 0,
        wx = HU.wx || 0,
        wz = HU.wz || 0,
        out = !P.in;
      // ---- the wind picks something
      if (s > 0.62 && out && dt > 0) {
        if ((next -= dt * (0.4 + (HU.gust || 0))) < 0) {
          next = 7 + random() * 13;
          if (random() < 0.3) api.poleDown() || api.windfall();
          else api.windfall();
        }
        if ((roof -= dt * s) < 0) {
          roof = 0.25 + random() * 1.1;
          roofBit(wx, wz, s);
        }
      }
      let ch = 0;
      for (const f of [...L]) {
        if (!f.done) {
          f.t += dt;
          // a pendulum the wrong way up, with roots that hold for a second first
          const hold = f.hb || f.kind === 'pole' ? 1 : clamp(0.25 + f.t * 0.6, 0.25, 1);
          f.w += dt * hold * (14 / max(5, f.h)) * (sin(f.a) + 0.06) * (f.kind === 'pole' ? 1.4 : 1);
          // the car that did it pushes the foot of it along
          if (f.by && f.t < 2.2) {
            const c = f.by,
              sn = sin(f.dir),
              cs = cos(f.dir),
              a = (c.x - f.x) * sn + (c.z - f.z) * cs + (c.h || 2.3) + f.r + 0.15,
              o = f.o || 0;
            if (a > o && a < 14) {
              f.o = a;
              f.ox = sn * a;
              f.oz = cs * a;
              f.oy = gy(f.x + f.ox, f.z + f.oz) - f.y;
            }
          }
          f.w *= exp(-dt * 0.25);
          f.a += f.w * dt;
          if (f.a > f.end) {
            f.a = f.end;
            if (!f.hit) {
              f.hit = 1;
              land(f);
            }
            f.w *= -0.16;
            if (abs(f.w) < 0.06) f.done = 1;
          }
          ch = 1;
        }
        if (s < 0.05 && !HU.on && hypot(f.x - P.x, f.z - P.z) > 170) {
          up(f);
          ch = 1;
        }
      }
      if (ch || L.length !== FU.uFeN.value) pack();
      // ---- live wires
      for (const q of [...sparks]) {
        q.t += dt;
        const p = q.t < 0.5 ? 0.8 : q.t < 6 ? 0.07 : 0;
        q.on = random() < p ? 0.4 + random() : 0;
        if (q.on && random() < 0.4) {
          const f = L.find((f) => hypot(f.x - q.x, f.z - q.z) < 1),
            a = f ? f.a : 0;
          spark(
            q.x + (f ? sin(f.dir) * 8.6 * sin(a) : 0),
            f ? f.y + max(0.2, 8.6 * cos(a)) : q.y,
            q.z + (f ? cos(f.dir) * 8.6 * sin(a) : 0),
            9,
          );
          snd.zap?.(hypot(q.x - P.x, q.z - P.z));
        }
        if (q.t > 6.5) sparks.splice(sparks.indexOf(q), 1);
      }
      if (sl > 0) {
        sl -= dt;
        for (let i = 0; i < SM; i++) {
          const b = SQ[i];
          b.l -= dt;
          if (b.l > 0) {
            b.vy -= 9.8 * dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.z += b.vz * dt;
            const g = gy(b.x, b.z) + 0.02;
            if (b.y < g) {
              b.y = g;
              b.vy *= -0.4;
            }
            m4.compose(
              v3.set(b.x, b.y, b.z),
              qt.setFromEuler(eu.set(-atan2(b.vy, hypot(b.vx, b.vz)), atan2(b.vx, b.vz), 0, 'YXZ')),
              s3.set(1, 1, 1),
            );
          } else m4.makeTranslation(0, -90, 0);
          sm.setMatrixAt(i, m4);
        }
        sm.instanceMatrix.needsUpdate = true;
        sm.visible = sl > 0;
      }
      // ---- things afloat: put a few in when the water is deep enough to lift them
      if (out && FL.on && (flt -= dt) < 0) {
        flt = 1.2;
        const n = Q.filter((b) => b.l > 0 && b.k > 3).length;
        if (n < 26)
          for (let i = 0; i < 3; i++) {
            const a = random() * 6.28,
              r = 12 + random() * 42,
              x = P.x + sin(a) * r,
              z = P.z + cos(a) * r,
              q = FL.q(x, z);
            if (q && q.d > 0.3 && q.d < 2.2 && gy(x, z) > (HU.base ?? -12) && !solids.push(x, z, 0.5))
              piece(4 + floor(random() * 3), x, q.y, z, q.vx, 0, q.vz, 90);
          }
      }
      let live = 0;
      for (let i = 0; i < M; i++) {
        const b = Q[i];
        if (b.l <= 0) continue;
        b.l -= dt;
        live++;
        const t = K[b.k],
          g0 = gy(b.x, b.z),
          q = FL.on && b.y < g0 + 6 ? FL.q(b.x, b.z) : null,
          wet = q && q.d > 0.12 && b.y < q.y + 0.15,
          half = b.s[1] * 0.5;
        if (wet && (t.f || b.wet < 1.5)) {
          // floats: goes with the current, turns slowly, bobs
          b.wet += dt;
          const e = 1 - exp(-dt * 1.6);
          b.vx += (q.vx * 0.9 + wx * 0.35 - b.vx) * e;
          b.vz += (q.vz * 0.9 + wz * 0.35 - b.vz) * e;
          b.vy = 0;
          b.y += (q.y + half * 0.2 + sin(HU.t * 2.1 + i) * 0.03 - b.y) * min(1, dt * 7);
          b.a *= exp(-dt * 2.4);
          b.c *= exp(-dt * 2.4);
          b.a += sin(HU.t * 1.7 + i * 2) * 0.12 * dt;
          b.b += (hypot(b.vx, b.vz) * 0.12 + 0.05) * dt * (i % 2 ? 1 : -1);
          const h = solids.push(b.x + b.vx * dt, b.z + b.vz * dt, 0.35);
          if (h) {
            const vn = b.vx * h.nx + b.vz * h.nz;
            if (vn < 0) {
              b.vx -= h.nx * vn * 1.3;
              b.vz -= h.nz * vn * 1.3;
            }
          }
        } else if (b.y > g0 + half + 0.03 || hypot(b.vx, b.vz) > 0.4 || b.vy > 0) {
          const k = t.w * dt * (b.y > g0 + 0.3 ? 1.5 : 0.35);
          b.vx += (wx * 19 - b.vx) * min(1, k);
          b.vz += (wz * 19 - b.vz) * min(1, k);
          b.vy += (-9.8 + t.w * 6.4 + t.w * s * 3.4 * sin(HU.t * 3 + i)) * dt;
          b.vy = max(b.vy, -11 + t.w * 7);
          b.a += b.w * dt;
          b.b += b.w * 0.6 * dt;
          b.y += b.vy * dt;
          if (b.y < g0 + half) {
            b.y = g0 + half;
            b.vy = b.vy < -1.5 ? -b.vy * 0.3 : 0;
            b.vx *= 0.7;
            b.vz *= 0.7;
            b.a = t.s[1] > 0.3 ? 0 : round2(b.a);
          }
        }
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        const e = min(1, b.l);
        m4.compose(
          v3.set(b.x, b.y, b.z),
          qt.setFromEuler(eu.set(b.a, b.b, b.c, 'YXZ')),
          s3.set(b.s[0] * e, b.s[1] * e, b.s[2] * e),
        );
        if (b.l <= 0) m4.makeTranslation(0, -90, 0);
        mesh.setMatrixAt(i, m4);
      }
      mesh.visible = live > 0;
      if (live) mesh.instanceMatrix.needsUpdate = true;
      // ---- parked cars lift off once the water is past the sills, and go where it goes
      if (FL.on || afloat.size)
        for (const c of city.cars) {
          if (!c.parked || c === P.car || c.mine) continue;
          const near = abs(c.x - P.x) < 110 && abs(c.z - P.z) < 110;
          if (!near && !c.flt) continue;
          const q = near && FL.on ? FL.q(c.x, c.z) : null,
            up = q && q.d > 0.62;
          if (up || c.flt > 0.01) {
            c.flt = clamp((c.flt || 0) + dt * (up ? 0.5 : -0.4), 0, 1);
            afloat.add(c);
            if (q) {
              const e = 1 - exp(-dt * 0.55);
              c.fx = (c.fx || 0) + (q.vx * 0.85 + wx * 0.25 - (c.fx || 0)) * e;
              c.fz = (c.fz || 0) + (q.vz * 0.85 + wz * 0.25 - (c.fz || 0)) * e;
              if (!up) c.fx = c.fz = 0;
              const nx = c.x + c.fx * dt * c.flt,
                nz = c.z + c.fz * dt * c.flt,
                h = solids.push(nx, nz, 1.2);
              if (
                !h &&
                !city.cars.some(
                  (o) =>
                    o !== c &&
                    abs(o.x - nx) < 4.4 &&
                    abs(o.z - nz) < 4.4 &&
                    hypot(o.x - nx, o.z - nz) < 2.6 &&
                    hypot(o.x - nx, o.z - nz) < hypot(o.x - c.x, o.z - c.z),
                )
              ) {
                c.x = nx;
                c.z = nz;
              } else {
                c.fx *= 0.3;
                c.fz *= 0.3;
              }
              c.yaw += c.flt * dt * 0.09 * sin(HU.t * 0.31 + c.x) * (1 + hypot(c.fx, c.fz));
              const g = gy(c.x, c.z);
              c.yy = g + (max(g, q.y - 0.55 + 0.05 * sin(HU.t * 1.6 + c.z)) - g) * c.flt;
              c.ty = c.flt * (0.05 + 0.03 * sin(HU.t * 1.3 + c.x));
            }
            if (c.flt <= 0.01) {
              c.flt = 0;
              c.yy = null;
              c.gy = null;
              c.ty = 0;
              afloat.delete(c);
            }
          }
        }
    },
  };
  const round2 = (a) => Math.round(a / PI) * PI;
  return api;
}

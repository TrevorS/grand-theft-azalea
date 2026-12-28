// The story: two Magnolias. One is a hurricane. The other is your cousin Nola, who is getting married in Forsyth Park on Saturday.
// Seven chapters, from the first phone call to the morning after, with the wedding in the eye of the storm.
// The wind, the rain and the surge are real forces here. The surge is one flat sea laid over the surveyed ground, so what floods is what is low.
import * as THREE from 'three';
import { Shape } from './shape.js';
import { patch, U } from './world.js';
const { sin, cos, PI, hypot, max, min, abs, floor, round, random, exp, atan2 } = Math,
  cl = (x, a = 0, b = 1) => min(b, max(a, x)),
  lp = (a, b, t) => a + (b - a) * t;
export const NAME = 'Hurricane Magnolia';
export const CH = [
  ['Two Magnolias', 'Your cousin and a hurricane, same name, same day'],
  ['Sandbags', 'Help Pearl protect the wedding flowers'],
  ['Last Car off Tybee', 'Andre went back for the ring'],
  ['Landfall', 'Nola isn’t at the shelter'],
  ['The Eye', 'The wind stops for about three minutes'],
  ['The Back Wall', 'Get indoors'],
  ['The Morning After', 'Clear the road for the reception'],
];
export function hurricane(X) {
  const { scene, cam, D, P, C, st, snd, toast, gy, solids, TR, PH, PLAY, $, city, RV, LITE, still } = X,
    KEY = 'storm-1',
    S = {
      on: 0,
      ch: 0,
      done: 0,
      s: 0, // strength, 0 to 1
      to: 0,
      rate: 0.05,
      dir: 0, // where the wind blows to, as an angle in the game's x and z
      surge: 0,
      hk: 0,
      hd: 17000,
      hx: 1e5,
      hz: 0,
      hr: 0.6,
      lv: null,
      sr: 0.01,
      gust: 0,
      out: 0, // the power
      wx: 0,
      wz: 0,
      t: 0,
      n: 0,
      hint: null,
    };
  try {
    Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}'));
    S.on = 0;
  } catch {}
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ch: S.ch, done: S.done }));
    } catch {}
  };
  // ---- things the story puts in the world
  const G = new THREE.Group();
  scene.add(G);
  let spots = [];
  const clear = () => {
    for (const o of [...G.children]) {
      G.remove(o);
      o.geometry?.dispose();
    }
    spots = [];
    S.hint = null;
  };
  const bags = (x, z, yaw, k) => {
    const s = new Shape(),
      y = gy(x, z);
    for (let r = 0; r < k; r++)
      for (let i = 0; i < 4 - (r % 2); i++) {
        const o = (i - 1.5 + (r % 2) * 0.5) * 0.62;
        s.at(x + cos(yaw) * o, y + 0.02 + r * 0.17, z - sin(yaw) * o, yaw + PI / 2 + sin(i * 7 + r) * 0.08).col(
          ['#b9a37c', '#c4b08a', '#ad966e'][(i + r) % 3],
        );
        s.tube(
          [
            [-0.3, 0.05, 0.03, 0.08],
            [-0.24, 0.17, 0.085, 0.09],
            [0, 0.2, 0.1, 0.095],
            [0.24, 0.17, 0.085, 0.09],
            [0.3, 0.05, 0.03, 0.08],
          ],
          10,
        );
      }
    const m = s.mesh({ r: 0.95 });
    G.add(m);
    return m;
  };
  const limb = (x, z, a) => {
    const s = new Shape(),
      y = gy(x, z),
      L = 5.2;
    s.at(x, y + 0.24, z, a).col('#5a4a3b');
    s.rod([-L / 2, 0, 0], [L / 2, 0.15, 0.1], 0.15);
    for (let i = 0; i < 9; i++) {
      const t = -0.35 + i * 0.105,
        q = i % 2 ? 1 : -1,
        l = 1 + ((i * 37) % 10) / 9,
        e = [t * L + 0.7 * l, 0.25 + ((i * 13) % 7) / 9, q * l];
      s.col('#5a4a3b').rod([t * L, 0.05, 0], e, 0.05);
      for (let j = 0; j < 9; j++) {
        const b = j * 2.4 + i,
          r = 0.55 * Math.sqrt((j + 0.5) / 9),
          c = [e[0] + cos(b) * r, e[1] + 0.12 * sin(b * 3), e[2] + sin(b) * r];
        s.col(['#3f5a2a', '#4d6a30', '#35502a'][j % 3]);
        s.quad(
          [c[0] - 0.22, c[1], c[2] - 0.1],
          [c[0] + 0.22, c[1] + 0.06, c[2] - 0.12],
          [c[0] + 0.24, c[1] + 0.1, c[2] + 0.16],
          [c[0] - 0.2, c[1] + 0.03, c[2] + 0.18],
        );
      }
    }
    const m = s.mesh({ r: 0.9 });
    G.add(m);
    return m;
  };
  const crab = (x, y, z) => {
    const s = new Shape();
    s.at(0, 0, 0).col('#5b7f8f');
    s.tube(
      [
        [-0.11, 0.05, 0.03, 0.09],
        [-0.06, 0.19, 0.06, 0.09],
        [0.02, 0.22, 0.065, 0.095],
        [0.09, 0.14, 0.05, 0.09],
        [0.12, 0.05, 0.02, 0.085],
      ],
      16,
    );
    for (const q of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const b = -0.06 + i * 0.05;
        s.col('#3d6f9c').rod([q * 0.15, 0.08, b], [q * 0.29, 0.14, b * 1.7 - 0.02], 0.014);
        s.rod([q * 0.29, 0.14, b * 1.7 - 0.02], [q * 0.36, 0, b * 2.2 - 0.03], 0.01);
      }
      s.col('#2f6fb0').rod([q * 0.15, 0.09, 0.08], [q * 0.27, 0.13, 0.21], 0.024);
      s.col('#d5533a')
        .rod([q * 0.27, 0.13, 0.21], [q * 0.19, 0.17, 0.33], 0.034)
        .rod([q * 0.27, 0.13, 0.21], [q * 0.27, 0.15, 0.35], 0.022);
      s.col('#1a1a1a').rod([q * 0.05, 0.13, 0.09], [q * 0.06, 0.2, 0.11], 0.013);
    }
    const m = s.mesh({ r: 0.5 });
    m.position.set(x, y, z);
    G.add(m);
    return m;
  };
  // ---- the sea where it should not be
  const O0 = { vx: 0, vz: 0 };
  const sea = (() => {
    const g = new THREE.PlaneGeometry(5200, 5200, 1, 1).rotateX(-PI / 2),
      m = patch(
        Object.assign(new THREE.MeshStandardMaterial({ color: '#4d5142', roughness: 0.14, transparent: true, opacity: 0.93 }), {
          userData: { k: 'surge' },
        }),
        (s) => {
          s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vSg;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSg=(modelMatrix*vec4(position,1.)).xyz;');
          s.fragmentShader = s.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>\nvarying vec3 vSg;uniform float uTime;uniform vec4 uFl;float sh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y);}float sw(vec2 p){return sn(p*.35+uTime*vec2(.7,.3))*.6+sn(p*1.1-uTime*vec2(.5,.9))*.3+sn(p*3.1+uTime*1.6)*.12;}`,
            )
            .replace(
              '#include <color_fragment>',
              'if(uFl.w>.5){vec2 fq=vSg.xz-uFl.xy;if(min(fq.x,fq.y)>.4&&max(fq.x,fq.y)<uFl.z-.4)discard;}float w0=sw(vSg.xz);diffuseColor.rgb*=.7+.5*w0;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.54,.5),smoothstep(.74,.86,w0)*.5);',
            )
            .replace(
              '#include <normal_fragment_maps>',
              'float e0=.12,fd=1.-smoothstep(30.,260.,distance(vSg,cameraPosition));vec3 nw=normalize(vec3((w0-sw(vSg.xz+vec2(e0,0.)))*1.1*fd,1.,(w0-sw(vSg.xz+vec2(0.,e0)))*1.1*fd));normal=normalize((viewMatrix*vec4(nw,0.)).xyz);',
            );
        },
      ),
      o = new THREE.Mesh(g, m);
    o.visible = false;
    o.receiveShadow = true;
    o.renderOrder = 2;
    scene.add(o);
    return o;
  })();
  // ---- what the wind carries: leaves and torn paper by the hundred, a few things that should be tied down, and flat rain
  const u = {
      uO: { value: new THREE.Vector3() },
      uW: { value: new THREE.Vector3() },
      uK: { value: 0 },
      uTime: U.uTime,
      uL: { value: new THREE.Color() },
    },
    fly = (n, w, h, col, big, box) => {
      const g = new THREE.InstancedBufferGeometry().copy(big ? new THREE.BoxGeometry(w, h, big) : new THREE.PlaneGeometry(w, h)),
        a = new Float32Array(n * 4),
        c = new Float32Array(n * 3),
        q = new THREE.Color();
      for (let i = 0; i < n; i++) {
        a.set([random(), random(), random(), random()], i * 4);
        q.set(col[(random() * col.length) | 0]);
        c.set([q.r, q.g, q.b], i * 3);
      }
      g.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4));
      g.setAttribute('c', new THREE.InstancedBufferAttribute(c, 3));
      g.instanceCount = n;
      const m = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: u,
        vertexShader: `attribute vec4 s;attribute vec3 c;uniform vec3 uO,uW;uniform float uK,uTime;varying vec3 vC;varying float vA;
        mat3 ax(vec3 a,float t){float k=cos(t),q=sin(t),o=1.-k;return mat3(o*a.x*a.x+k,o*a.x*a.y-a.z*q,o*a.z*a.x+a.y*q,o*a.x*a.y+a.z*q,o*a.y*a.y+k,o*a.y*a.z-a.x*q,o*a.z*a.x-a.y*q,o*a.y*a.z+a.x*q,o*a.z*a.z+k);}
        void main(){float v=.65+.7*s.w;vec3 B=vec3(${box}.,${big ? '7.' : '11.'},${box}.),d=s.xyz*B+uW*v;d.y+=sin(uTime*(1.5+s.w*2.)+s.x*40.)*1.2;vec3 p=mod(d-uO,B)-B*.5+uO;p.y=max(p.y,uO.y-1.6+s.y*.4)+${big ? '.2' : '1.2'};
        vec3 q=ax(normalize(s.xyz-.5),uTime*(5.+9.*s.w))*position;vC=c*(.6+.4*s.y);vA=step(s.w,uK*1.1)*step(${big ? '4.5' : '1.6'},distance(p,uO));gl_Position=projectionMatrix*viewMatrix*vec4(p+q*vA,1.);}`,
        fragmentShader:
          'uniform vec3 uL;varying vec3 vC;varying float vA;void main(){if(vA<.5)discard;gl_FragColor=vec4(vC*uL,1.);}',
      });
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      o.visible = false;
      scene.add(o);
      return o;
    },
    leaves = fly(LITE ? 260 : 700, 0.11, 0.07, ['#5d7a35', '#7c8a3c', '#8a6a35', '#4d6a30', '#c9c2ae'], 0, 44),
    junk = fly(LITE ? 6 : 15, 0.62, 0.42, ['#8d8f90', '#a8452f', '#d9d2c0', '#3d6b4a', '#c9a24a'], 0.05, 70),
    rain = (() => {
      const n = LITE ? 900 : 2600,
        g = new THREE.BufferGeometry(),
        a = new Float32Array(n * 8);
      for (let i = 0; i < n; i++) {
        const q = [random(), random(), random()];
        a.set([...q, 0, ...q, 1], i * 8);
      }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
      g.setAttribute('s', new THREE.BufferAttribute(a, 4));
      const o = new THREE.LineSegments(
        g,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { ...u, uD: { value: new THREE.Vector3() } },
          vertexShader:
            'attribute vec4 s;uniform vec3 uO,uW,uD;uniform float uK,uTime;varying float vA;void main(){vec3 B=vec3(30.,16.,30.),d=s.xyz*B+uW*1.5+vec3(0.,-uTime*13.,0.);vec3 p=mod(d-uO,B)-B*.5+uO+uD*s.w*.055;vA=(s.w>.5?0.:1.)*uK;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
          fragmentShader: 'uniform vec3 uL;varying float vA;void main(){gl_FragColor=vec4(uL*1.1+.04,vA*.42);}',
        }),
      );
      o.frustumCulled = false;
      o.visible = false;
      scene.add(o);
      return o;
    })();
  // ---- the wedding: an arch of magnolias, bulbs strung off the generator, and whoever could run
  const FT = [D.fountain[0], -D.fountain[1]], // the wedding is on the wide walk just south of the fountain
    W = {},
    VOWS = [
      [1, 'rev', 'Everybody close in. We have about ninety seconds.'],
      [5, 'rev', 'Andre, do you take Magnolia?'],
      [7.5, 'groom', 'I do.'],
      [11.5, 'rev', 'Magnolia, do you take Andre?'],
      [14, 'bride', 'I do. Look at the stars, y’all.'],
      [19, 'rev', 'Then by the power vested in me by the State of Georgia,'],
      [23, 'rev', 'you’re married. Kiss her, and then everybody run.', 1],
      [27.5, 'pearl', 'It’s coming back. Get inside!'],
    ],
    dress = (id, o) => city.crowd.dress(id, { hat: 0, dress: 0, long: 0, ...o }),
    gown = (id) =>
      dress(id, {
        kind: 'dana',
        w: true,
        dress: 1,
        long: 1,
        skin: '#8a5a3c',
        top: '#fbf8f2',
        bottom: '#fbf8f2',
        hair: '#1d1410',
      }),
    suit = (id = city.PL + 1) =>
      dress(id, { kind: 'henry', w: false, skin: '#6b4630', top: '#23262e', bottom: '#23262e', hair: '#14100e' });
  let arch = null,
    crew = [];
  const makeArch = () => {
    const s = new Shape(),
      x0 = FT[0],
      z0 = FT[1] + 16.5,
      y = gy(x0, z0);
    s.at(x0, y, z0).col('#e9e2d2');
    let p = null;
    const pt = (i) => {
      const a = (i / 18) * PI;
      return [-cos(a) * 1.55, i === 0 || i === 18 ? 0 : 1.35 + sin(a) * 1.35, 0];
    };
    for (let i = 0; i <= 18; i++) {
      const e = pt(i);
      if (p) s.rod(p, e, 0.045);
      p = e;
    }
    // blossoms: nine cream petals and a gold heart, with leaves behind
    for (let i = 0; i < 46; i++) {
      const a = pt(floor(i / 2.56) + 1 > 18 ? 17 : floor(i / 2.56) + 1),
        c = [a[0] + ((i * 37) % 11) / 30 - 0.17, max(0.2, a[1] + ((i * 53) % 13) / 34 - 0.18), i % 2 ? 0.1 : -0.1],
        r = 0.1 + ((i * 29) % 7) / 90,
        q = i % 2 ? 1 : -1;
      s.col(i % 3 ? '#2f4f2a' : '#3c6233');
      for (let j = 0; j < 4; j++) {
        const b = j * 1.7 + i;
        s.tri(
          [c[0], c[1], c[2] - q * 0.03],
          [c[0] + cos(b) * r * 2.2, c[1] + sin(b) * r * 2.2, c[2] - q * 0.05],
          [c[0] + cos(b + 0.45) * r * 1.6, c[1] + sin(b + 0.45) * r * 1.6, c[2] - q * 0.02],
        );
      }
      s.col('#fff7ea');
      for (let j = 0; j < 9; j++) {
        const b = j * 2.4,
          k = j < 5 ? r : r * 0.62;
        s.quad(
          [c[0], c[1], c[2]],
          [c[0] + cos(b - 0.42) * k * 0.8, c[1] + sin(b - 0.42) * k * 0.8, c[2] + q * 0.04],
          [c[0] + cos(b) * k * 1.15, c[1] + sin(b) * k * 1.15, c[2] + q * 0.075],
          [c[0] + cos(b + 0.42) * k * 0.8, c[1] + sin(b + 0.42) * k * 0.8, c[2] + q * 0.04],
        );
      }
      s.col('#d9a63c').rod([c[0], c[1], c[2]], [c[0], c[1], c[2] + q * 0.07], 0.018);
    }
    // the lights
    const P4 = [
      [-6.4, 12],
      [6.4, 12],
      [-6.4, -1],
      [6.4, -1],
    ].map(([a, b]) => [a, gy(x0 + a, z0 + b) - y, b]);
    s.col('#4a4238');
    for (const a of P4) s.rod(a, [a[0], a[1] + 3.6, a[2]], 0.05);
    for (const [a, b] of [
      [0, 1],
      [1, 3],
      [3, 2],
      [2, 0],
      [0, 3],
      [1, 2],
    ]) {
      const A = P4[a],
        B = P4[b],
        n = round(hypot(A[0] - B[0], A[2] - B[2]) / 0.85);
      let o = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          e = [lp(A[0], B[0], t), lp(A[1], B[1], t) + 3.55 - 4 * t * (1 - t) * 0.85, lp(A[2], B[2], t)];
        s.col('#2a2622');
        if (o) s.rod(o, e, 0.008);
        o = e;
        s.col('#ffd38a', 2).drum(e[0], e[2], 0.034, 0.02, e[1] - 0.1, e[1] - 0.02, 6);
      }
    }
    // and what they all run on
    const g1 = gy(x0 + 7.8, z0 + 5.7) - y;
    s.col('#b3261e').box(7.4, 8.3, g1, g1 + 0.6, 5.4, 6.1);
    s.col('#1c1c1c').box(7.3, 8.4, g1 + 0.6, g1 + 0.68, 5.3, 6.2);
    const m = s.mesh({ r: 0.7 });
    m.visible = false;
    scene.add(m);
    return m;
  };
  // the dress and the veil, worn by standing still
  let robe = null;
  const makeRobe = () => {
    const s = new Shape();
    s.at().col('#fbf7ee');
    const n = 40,
      H = [
        [0.015, 0.56, 0.075],
        [0.3, 0.45, 0.05],
        [0.62, 0.32, 0.028],
        [0.88, 0.215, 0.012],
        [1.03, 0.168, 0.003],
        [1.16, 0.166, 0],
        [1.28, 0.176, 0],
        [1.33, 0.172, 0],
      ],
      p = (k, i) => {
        const a = (i / n) * 2 * PI,
          r = H[k][1] + H[k][2] * sin(a * 11) + (k === 0 && cos(a) < -0.3 ? 0.32 * (-cos(a) - 0.3) : 0);
        const f = cl((H[k][0] - 0.85) / 0.25); // the bodice is wider than it is deep
        return [sin(a) * r * (1 + 0.06 * f), H[k][0], cos(a) * r * (1 - 0.06 * f) + 0.016 * f];
      };
    for (let k = 0; k < H.length - 1; k++) for (let i = 0; i < n; i++) s.quad(p(k, i), p(k, i + 1), p(k + 1, i + 1), p(k + 1, i));
    // veil: from the crown of the head down the back
    const v = (i, j) => {
      const t = j / 7,
        a = lp(-1.25, 1.25, i / 10),
        r = 0.115 + t * 0.2;
      return [sin(a) * r, 1.68 - t * 0.98 - 0.02 * abs(sin(i * 1.9)) * t, -cos(a) * r - 0.015 - t * 0.05];
    };
    s.col('#f6f2ee');
    for (let j = 0; j < 7; j++) for (let i = 0; i < 10; i++) s.quad(v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1));
    const m = s.mesh({ r: 0.85 });
    m.visible = false;
    scene.add(m);
    return m;
  };
  // 0 nobody, 1 at the fountain, 2 at the bandshell, 3 the arch alone
  function wedding(k) {
    X.quiet(!!k); // the park's own Saturday wedding waits its turn
    if (k && !arch) arch = makeArch();
    if (arch) arch.visible = k === 1 || k === 3;
    for (const c of crew) city.crowd.set(c.id, 0, -60, 0, 0, 0, 0, 0, 0);
    crew = [];
    if (robe) robe.visible = false;
    S.v = 0;
    if (!k || k === 3) return;
    const o = k === 1 ? [FT[0], FT[1] + 17.2] : [2, 408],
      L = [
        ['bride', -0.62, 0.5, PI / 2],
        ['groom', 0.62, 0.5, -PI / 2],
        ['rev', 0, -0.45, 0],
        ['pearl', -1.7, 3.6, PI],
        ['mom', 1.5, 3.7, PI],
        ['a', -0.4, 4.6, PI],
        ['b', 2.6, 4.6, PI + 0.1],
        ['c', -2.9, 4.5, PI - 0.15],
      ];
    L.forEach(([n, x, z, yaw], i) => {
      const id = city.inBase + i,
        c = { n, id, x: o[0] + x, z: o[1] + z, yaw, ph: i * 1.7 };
      if (n === 'bride') gown(id);
      else if (n === 'groom') suit(id);
      else if (n === 'rev')
        dress(id, {
          kind: 'theo',
          w: true,
          dress: 1,
          long: 1,
          top: '#1d1d22',
          bottom: '#1d1d22',
          skin: '#5a3a28',
          hair: '#c9c4bb',
        });
      else if (n === 'pearl')
        dress(id, {
          kind: 'ruth',
          w: true,
          dress: 1,
          top: '#d11e78',
          bottom: '#d11e78',
          skin: '#7c4c30',
          hair: '#8d8780',
          hat: 2,
        });
      else if (n === 'mom')
        dress(id, { kind: 'nia', w: true, dress: 1, top: '#3f7f8c', bottom: '#3f7f8c', skin: '#c98f68', hair: '#57504a' });
      else dress(id, { kind: { a: 'jack', b: 'mai', c: 'june' }[n] });
      crew.push(c);
      W[n] = c;
      if (n === 'bride') {
        robe ||= makeRobe();
        robe.position.set(c.x, gy(c.x, c.z) + 0.01, c.z);
        robe.rotation.y = yaw;
        robe.visible = true;
      }
    });
  }
  // an invitation, in the hand Nola paid for
  const invite = () =>
    text('Nola', 'Magnolia & Andre. Saturday at seven, Forsyth Park fountain. It’s still on. Please stop asking.');
  // one warm lamp for the bulbs to share; it is always there, so nothing has to be rebuilt when it comes on
  const lamp = new THREE.PointLight('#ffb468', 0, 26, 1.6);
  lamp.position.set(FT[0] + 0.6, gy(FT[0], FT[1] + 19) + 3.1, FT[1] + 19.5);
  scene.add(lamp);
  const petals = fly(LITE ? 120 : 380, 0.07, 0.055, ['#fff7ea', '#ffe3ee', '#ffffff', '#ffd3e6'], 0, 12);
  // ---- the card between chapters, and the line that says what to do
  const card = $('stC'),
    line = $('stO');
  let cT = 0;
  const show = (a, b) => {
    card.innerHTML = `<b>${a}</b><span>${b}</span>`;
    card.classList.add('on');
    cT = 5;
  };
  const task = (w) => {
    if (line.textContent !== (w || '')) line.textContent = w || '';
    line.hidden = !w;
  };
  // ---- people to carry
  const ride = (a, b, who, why, say) => {
    const p = TR.curb(a),
      q = TR.curb(b);
    if (!p || !q) return;
    if (TR.job) TR.end(0);
    const r = PLAY.route(p.u, p.v, q.u, q.v, true),
      len = r?.len || hypot(p.u - q.u, p.v - q.v) * 1.3;
    TR.offer = { story: 1, t: 18, a: p, b: q, why, say, who, stars: '5.00', away: 0, mi: len / 1609, sg: 1, fare: 0, len };
    TR.accept();
    S.job = [a, b, who, why, say];
  };
  const goal = (name, k) => {
    const p = Array.isArray(k) ? { u: k[0], v: k[1] } : TR.curb(k);
    PLAY.setGoal({ name, u: p.u, v: p.v, r: 4 });
    S.at = [p.u, -p.v];
  };
  const here = (r = 16) => S.at && hypot(P.x - S.at[0], P.z - S.at[1]) < r && !P.in;
  const text = (w, s) => PH.text(w, s);
  // ---------------------------------------------------------------- the chapters
  let q = 0, // where in the chapter you are
    qt = 0;
  const step = (n) => {
    q = n;
    qt = 0;
  };
  const wind = (s, rate, lv = null, sr = 0.03) => {
    S.to = s;
    S.rate = rate;
    S.lv = lv; // how high the sea should stand, in metres above the survey's zero, whatever the tide is doing
    S.sr = sr;
  };
  const PLAN = [
    {
      hour: 15,
      in() {
        wind(0.16, 0.02);
        PH.dial('Mom', [
          'Did you see they named the hurricane Magnolia? Your cousin Nola’s real name. She’s getting married Saturday and it’s coming Saturday.',
          'She won’t move the date. I tried.',
          'Go get batteries, plywood and white ribbon. The store on Victory Drive still has some.',
        ]);
        invite();
      },
      run() {
        if (q === 0) {
          task('Answer your phone');
          if (qt > 26 || (qt > 4 && !PH.call)) {
            goal('Hardware on Victory Drive', 'daffin');
            step(1);
          }
        } else if (q === 1) {
          task('Drive to the hardware store on Victory Drive');
          if (here(20) && (P.sp || 0) < 2) {
            PLAY.setGoal(null);
            snd.chime?.(1);
            toast('Bought plywood, ribbon and a generator');
            PH.pay(-86, 'Hardware, Victory Drive');
            step(2);
          }
        } else if (qt > 4) next();
      },
    },
    {
      hour: 17,
      in() {
        wind(0.3, 0.02, 1.0);
        text(
          'Pearl',
          'The river’s up to the second step and I’ve got all of Nola’s flowers in here. Can you come help with sandbags?',
        );
        text('Nola', 'Is Pearl’s shop okay? She won’t tell me.');
        const c = TR.curb('river'),
          t = c.n.t,
          s = [c.su - c.u, c.sv - c.v],
          l = hypot(...s) || 1;
        goal('Pearl’s flower shop on River Street', 'river');
        for (let i = 0; i < 5; i++) {
          const o = (i - 2) * 3.1,
            u = c.su + t[0] * o + (s[0] / l) * 0.7,
            v = c.sv + t[1] * o + (s[1] / l) * 0.7;
          spots.push({ x: u, z: -v, yaw: atan2(t[1], t[0]), n: 0 });
        }
        S.n = 0;
      },
      run() {
        if (q === 0) {
          task('Get to Pearl’s shop on River Street');
          if (here(26)) {
            PLAY.setGoal(null);
            step(1);
          }
        } else if (q === 1) {
          task(`${P.car ? 'Get out and stack' : 'Stack'} the sandbags, ${S.n} of 5`);
          if (S.n > 4) {
            snd.chime?.(1);
            text('Pearl', 'Thank you. I moved the flowers upstairs. Tell Nola they’re fine.');
            step(2);
          }
        } else if (qt > 5) next();
      },
      use(s) {
        bags(s.x, s.z, s.yaw, 4);
        S.n++;
        snd.step?.(2, 0);
        s.off = 1;
      },
      word: 'Stack sandbags',
    },
    {
      hour: 19.2,
      in() {
        wind(0.52, 0.012, 0.7, 0.05);
        text('Clawd', 'High tide is in a few hours. US 80 floods before anything else does.');
        text('Nola', 'Andre went back to Tybee for the ring and his car won’t start. Can you get him? Please hurry.');
        ride('tlight', 'arm', 'Andre', 'The groom, off Tybee', [
          'Thank you. It’s my grandmother’s ring. I couldn’t leave it out there.',
          'The water’s on the shoulder already. Go slow through it.',
          'Is Nola mad? She’s mad.',
          'My vows got wet. I think I remember them.',
        ]);
        suit();
      },
      run(dt) {
        const j = TR.job;
        if (!j && !TR.out && q < 3 && qt > 6) this.again();
        task(
          j?.st === 'drop'
            ? P.x > 13500
              ? 'Get Andre across the causeway before it floods'
              : 'Take Andre to the shelter at Armstrong'
            : 'Pick up the groom at the Tybee lighthouse',
        );
        if (j?.st === 'drop' && q === 0) {
          step(1);
          wind(0.62, 0.01, 1.9, 0.006);
        }
        if (q === 1 && P.x < 13500) {
          text('Clawd', 'You made it. The road behind you is closed.');
          step(2);
        }
        // too late: nobody drowns, but the road is gone
        if (q === 1 && P.car && S.deep > 0.75) {
          S.wetT = (S.wetT || 0) + dt;
          if (S.wetT > 4) {
            S.wetT = 0;
            toast('A rescue truck towed you across');
            X.tow([11500, -3300]);
          }
        }
      },
      again() {
        qt = 0;
        ride(...S.job);
        suit();
      },
      trip(w) {
        if (w === 'done') setTimeout(next, 3500);
      },
    },
    {
      hour: 22.5,
      in() {
        wind(1, 0.05, 4.5, 0.09);
        S.out = 0.8;
        PH.dial('Nola', [
          'Don’t be mad. I went back to the shop for the dress.',
          'River Street’s underwater. I got up the steps to Bay Street and I can’t go any farther.',
          'Everyone’s at the cathedral. Can you come get me?',
        ]);
        setTimeout(() => {
          if (!S.on || S.ch !== 3) return;
          ride('bay', 'cath', 'Nola', 'Get the bride to the cathedral', [
            'Was that a stop sign?',
            'I’m still getting married. I don’t care if it’s in a basement.',
            'Is Andre there? Did he get the ring?',
            'Watch the tree. Watch the tree!',
          ]);
          gown(city.PL + 1);
        }, 9000);
      },
      run() {
        const j = TR.job;
        if (!j && !TR.out && qt > 16 && S.job?.[2] === 'Nola') {
          qt = 8;
          ride(...S.job);
          gown(city.PL + 1);
        }
        task(j?.st === 'drop' ? 'Get Nola to the cathedral' : 'Pick up Nola on Bay Street. Steer into the gusts');
      },
      trip(w) {
        if (w === 'done') setTimeout(next, 3000);
      },
    },
    {
      in() {
        wind(0.012, 0.09, 2.4);
        S.dir += PI; // when it comes back it comes from the other side
        text(
          'Nola',
          'It stopped. Pearl says it’s the eye and we have a few minutes. We’re doing it now. Everybody get to the fountain.',
        );
        text('Clawd', 'Andre dropped the ring in the fountain. I have it. I’m by the steps.');
        goal('The Forsyth fountain', [FT[0], -(FT[1] + 24)]);
        S.cr = [FT[0] + 4.5, FT[1] + 12.4];
        S.cm = crab(S.cr[0], gy(S.cr[0], S.cr[1]) + 0.02, S.cr[1]);
        spots.push({ x: S.cr[0], z: S.cr[1], r: 2.4 });
        S.left = 190;
        wedding(1);
      },
      run(dt) {
        if (S.s < 0.2) S.left -= dt;
        if (S.cm) {
          S.cm.rotation.y += dt * 0.6;
          S.cm.position.y = gy(S.cr[0], S.cr[1]) + 0.02 + abs(sin(S.t * 5)) * 0.05;
        }
        if (!q)
          task(
            `Get the ring from Clawd by the Forsyth fountain, ${floor(max(0, S.left) / 60)}:${String(floor(max(0, S.left) % 60)).padStart(2, '0')} before the wind returns`,
          );
        if (S.left < 0 && !q) {
          // nobody misses their own wedding because of you
          text('Clawd', 'I took it over to them myself.');
          step(1);
        }
        if (q === 1) {
          task('');
          const L = VOWS[S.v];
          if (L && qt > L[0]) {
            X.say(W[L[1]], L[2]);
            if (L[3]) {
              S.kiss = 6;
              snd.bell?.(3, 0.9);
              snd.chime?.(1);
            }
            S.v++;
          }
          if (qt > 31) next();
        }
        S.kiss = max(0, (S.kiss || 0) - dt);
      },
      use(s) {
        s.off = 1;
        G.remove(S.cm);
        S.cm = null;
        PLAY.setGoal(null);
        toast('You have the ring');
        S.v = 0;
        step(1);
      },
      word: 'Take the ring from Clawd',
    },
    {
      in() {
        wind(1, 0.12, 4.5, 0.09);
        wedding(0);
        S.out = 0.8;
        toast('The wind is back');
      },
      run() {
        task('Get indoors. Look for a “Go in” sign');
        if (P.in && qt > 2 && !q) {
          step(1);
          toast('You wait it out indoors');
        }
        if (q === 1 && qt > 9) {
          if (P.in) next();
          else step(0);
        }
        // nobody has to be stuck outside
        if (!q && qt > 150) next();
      },
    },
    {
      hour: 7.6,
      in() {
        wind(0.02, 1);
        S.s = 0.02;
        S.surge = 0;
        S.out = 0.6;
        text('Mom', 'Are you okay? Call me.');
        text('Nola', 'We’re okay. We’re married! Are the streets clear?');
        text('Pearl', 'Six inches of mud in the shop, but the flowers made it. There are limbs down all around the park.');
        const L = [
          [-2, -128],
          [60, -128],
          [-96, -190],
          [96, -210],
          [4, -20],
        ].map(([u, v]) => D.nearest(u, v, 120, 1));
        L.forEach((n, i) => {
          if (!n) return;
          const x = n.q[0],
            z = -n.q[1],
            a = atan2(n.t[1], n.t[0]) + 0.9 + i;
          spots.push({ x, z, r: 4.2, m: limb(x, z, a) });
        });
        S.n = 0;
        S.all = spots.length;
      },
      run() {
        if (q === 0) {
          task(`Clear the fallen limbs around Forsyth Park, ${S.n} of ${S.all}`);
          const s = spots.filter((s) => !s.off).sort((a, b) => hypot(a.x - P.x, a.z - P.z) - hypot(b.x - P.x, b.z - P.z))[0];
          if (s && (!S.gs || S.gs !== s)) {
            S.gs = s;
            PLAY.setGoal({ name: 'A limb in the road', u: s.x, v: -s.z, r: 2 });
          }
          if (S.n >= S.all) {
            PLAY.setGoal(null);
            S.out = 0;
            toast('The power’s back on');
            snd.chime?.(1);
            goal('The reception', [0, -420]);
            text('Nola', 'Reception’s at the bandshell. Everyone’s freezers thawed, so there’s a lot of food.');
            wedding(2);
            step(1);
          }
        } else if (q === 1) {
          task('Go to the reception at the bandshell');
          if (here(34)) {
            PLAY.setGoal(null);
            step(2);
            S.done = 1;
            PH.pay(500, 'Thank you from Nola and Andre');
            S.kiss = 12;
            show('Two Magnolias', 'The end');
            snd.ring?.(0, 2);
            text('Mom', 'I’m so proud of you. Did you get a plate?');
          }
        } else {
          task('');
          if (qt > 7) finish();
        }
      },
      use(s) {
        s.off = 1;
        G.remove(s.m);
        S.n++;
        snd.step?.(3, 0);
      },
      word: 'Clear the limb',
    },
  ];
  async function start(ch = 0) {
    clear();
    if (TR.job) TR.end(0);
    TR.online = 0;
    TR.offer = null;
    PLAY.setGoal(null);
    S.on = 1;
    S.ch = ch;
    S.at = S.gs = null;
    S.wetT = 0;
    save();
    step(0);
    const c = PLAN[ch];
    if (c.hour != null) await X.when(c.hour, 9);
    if (!S.on || S.ch !== ch) return;
    show(CH[ch][0], CH[ch][1]);
    snd.gong?.();
    c.in();
    S.live = 1;
  }
  const next = () => {
    if (!S.on) return;
    S.live = 0;
    S.ch < PLAN.length - 1 ? start(S.ch + 1) : finish();
  };
  function finish() {
    S.on = S.live = 0;
    S.ch = 0;
    S.done = 1;
    S.to = S.out = 0;
    S.lv = null;
    wedding(0);
    S.rate = 0.1;
    S.sr = 0.1;
    save();
    clear();
    task('');
  }
  function stop() {
    const k = S.ch,
      d = S.done;
    if (TR.job) TR.end(0);
    PLAY.setGoal(null);
    finish();
    S.ch = k;
    S.done = d;
    save();
  }
  let gone = [];
  const U_dark = () => X.dark();
  return Object.assign(S, {
    start,
    next,
    stop,
    CH,
    trip: (w) => S.on && S.live && PLAN[S.ch].trip?.(w),
    use() {
      if (!S.hint) return false;
      PLAN[S.ch].use(S.hint);
      S.hint = null;
      return true;
    },
    spotsList: () => spots,
    crewList: () => crew,
    // the title film borrows the weather
    scene(f) {
      S.film = f;
      S.out = f?.out || 0;
      wedding(f?.love ? 1 : 0);
      if (!f) S.s = 0;
    },
    wedding,
    word: () => (S.hint ? PLAN[S.ch].word : ''),
    // depth of water over the ground at a place
    depth: (x, z) => S.flow?.depth(x, z) ?? (S.surge > 0.02 ? max(0, sea.position.y - gy(x, z)) : 0),
    step(dt) {
      S.t += dt;
      if (cT > 0 && (cT -= dt) <= 0) card.classList.remove('on');
      if (S.on && S.live && st.mode !== 'title') {
        qt += dt;
        PLAN[S.ch].run(dt);
        S.hint = !P.car && !P.in ? spots.find((s) => !s.off && hypot(s.x - P.x, s.z - P.z) < (s.r || 1.9)) || null : null;
      }
      // the storm itself
      if (S.film) S.s = S.film.s;
      else S.s += cl(S.to - S.s, -S.rate * dt, S.rate * dt);
      S.surge += cl((S.lv == null ? 0 : max(0, S.lv - RV.level - 12)) - S.surge, -S.sr * dt, S.sr * dt);
      // where the middle of it is: out at sea, then bearing down, then right on top of you
      {
        const eye = S.film ? !!S.film.love : S.on && S.ch === 4,
          far = eye ? 260 : 17000 - 14300 * min(1, S.s * 1.15),
          p = cam.position;
        S.hk += cl((eye || S.s > 0.14 ? 1 : 0) - S.hk, -dt * 0.25, dt * (S.film ? 9 : 0.25));
        if (S.hk < 0.01) S.hd = far;
        S.hd += (far - S.hd) * (1 - exp(-dt * (S.film ? 9 : 0.35)));
        const b = -0.45 + S.dir;
        S.hx = p.x + cos(b) * S.hd;
        S.hz = p.z + sin(b) * S.hd;
        S.hr -= dt * 0.011;
      }
      const s = S.s,
        g = sin(S.t * 0.63) * 0.5 + sin(S.t * 1.7 + 1) * 0.3 + sin(S.t * 3.9 + 2) * 0.2;
      S.gust = s * (0.72 + 0.34 * g);
      const a = 2.4 + S.dir + sin(S.t * 0.13) * 0.22;
      S.wx = cos(a) * S.gust;
      S.wz = sin(a) * S.gust;
      u.uW.value.x += S.wx * 21 * dt;
      u.uW.value.z += S.wz * 21 * dt;
      u.uO.value.copy(cam.position);
      u.uK.value = cl((s - 0.12) * 1.25);
      const n = U.uNight.value,
        L = 0.62 * (1 - 0.86 * X.dark());
      u.uL.value.setRGB(L, L * 1.02, L * 1.06);
      rain.material.uniforms.uD.value.set(S.wx * 26, -13, S.wz * 26);
      for (const c of crew) {
        const near = hypot(c.x - P.x, c.z - P.z) < 260 && !P.in;
        city.crowd.set(
          c.id,
          c.x,
          near ? gy(c.x, c.z) + 0.02 : -60,
          c.z,
          c.yaw,
          0,
          0,
          S.kiss > 0 && !/bride|groom/.test(c.n) ? X.clip('cheer') : 0,
          near ? 1 : 0,
        );
      }
      lamp.intensity = arch?.visible ? 24 * U_dark() : 0;
      petals.visible = (S.kiss > 0 || !!S.film?.love) && !P.in;
      const v = !P.in;
      leaves.visible = junk.visible = v && s > 0.14;
      rain.visible = v && s > 0.4;
      sea.visible = S.surge > 0.03 && v;
      if (sea.visible) {
        sea.position.set(round(cam.position.x / 50) * 50, RV.level + S.surge, round(cam.position.z / 50) * 50);
        sea.updateMatrix();
      }
      S.deep = P.car ? this.depth(P.car.x, P.car.z) : this.depth(P.x, P.z);
      // pushing back
      if (P.car && s > 0.2) {
        const c = P.car,
          k = 3.1 * (hypot(c.vx, c.vz) > 1.2 ? 1 : 0) * dt;
        c.vx += S.wx * k;
        c.vz += S.wz * k;
        if (!still) C.shake = max(C.shake, max(0, S.gust - 0.55) * 0.22);
      }
      if (P.car && S.deep > 0.12) {
        const k = exp(-dt * min(1.6, S.deep * 1.5));
        // the current takes the car with it, more so the deeper it stands
        const f = S.flow?.at || O0,
          b = min(1, S.deep * 1.4);
        P.car.vx = f.vx * b + (P.car.vx - f.vx * b) * k;
        P.car.vz = f.vz * b + (P.car.vz - f.vz * b) * k;
      }
      if (!P.car && !P.in && st.mode === 'street') {
        const k = max(0, S.gust - 0.35) * 1.7 * dt;
        let x = P.x + S.wx * k,
          z = P.z + S.wz * k;
        if (k > 0 && !solids.push(x, z, 0.35)) {
          P.x = x;
          P.z = z;
        }
        if (S.deep > 0.3) {
          P.vx *= exp(-dt * S.deep * 4);
          P.vz *= exp(-dt * S.deep * 4);
          const f = S.flow?.at || O0,
            k = min(1, S.deep) * 0.7 * dt;
          if (!solids.push(P.x + f.vx * k, P.z + f.vz * k, 0.35)) {
            P.x += f.vx * k;
            P.z += f.vz * k;
          }
        }
      }
      // most people have better sense than you
      if (s > 0.6 && !gone.length) {
        const far = city.cars.filter((c) => c.traffic && hypot(c.x - P.x, c.z - P.z) > 90);
        if (far.length) {
          gone = far;
          const K = new Set(far),
            keep = city.cars.filter((c) => !K.has(c));
          city.cars.length = 0;
          city.cars.push(...keep);
        }
      } else if (s < 0.3 && gone.length && !(S.on && S.ch >= 3 && S.ch < 6)) {
        city.cars.push(...gone);
        gone = [];
      }
      city.opt.busy = S.on && S.ch === 4 ? 0.06 : 1 - cl((s - 0.2) * 1.8, 0, 0.96);
      snd.gale?.(P.in ? s * 0.45 : s, S.gust);
    },
  });
}

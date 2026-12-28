// Dogs on leashes and pigeons that scatter.
import * as THREE from 'three';
import { Mesh } from './arch.js';
import { sheet, pipe } from './props.js';
import { U, patch, NOISE } from './world.js';
const { sin, cos, PI, min, max, abs, hypot, atan2, random, floor } = Math,
  T2 = PI * 2,
  W = [1, 1, 1];
const geo = (f, extra) => {
  const M = new Mesh();
  f(M);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(M.p.slice(0, M.len * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(M.n.slice(0, M.len * 4), 4, true));
  g.setAttribute(
    'aK',
    new THREE.BufferAttribute(
      Float32Array.from({ length: M.len }, (_, i) => M.c[i * 4 + 3]),
      1,
    ),
  );
  return g;
};
function herd(g, n, vert, frag, key) {
  const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  A.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', A);
  const body = (s) => {
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nattribute float aK;attribute vec4 iA;varying float vK;varying vec3 vL;uniform float uTime;\nvoid rot(inout vec3 p,inout vec3 n,vec3 o,float a){float c=cos(a),s=sin(a);vec3 q=p-o;p=o+vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c);n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);}`,
      )
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal=normal;vec3 pp=position;vK=aK;vL=position;${vert}`)
      .replace(
        '#include <begin_vertex>',
        (s.vertexShader.includes('#include <beginnormal_vertex>')
          ? ''
          : `vec3 objectNormal=normal;vec3 pp=position;vK=aK;vL=position;${vert}`) + 'vec3 transformed=pp;',
      );
  };
  const m = patch(
      new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide, userData: { dyn: 1, k: key } }),
      (s) => {
        body(s);
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', `#include <common>\n${NOISE}\nvarying float vK;varying vec3 vL;`)
          .replace(
            '#include <color_fragment>',
            '#include <color_fragment>\n{vec3 c=diffuseColor.rgb;int k=int(vK+.5);' + frag + 'diffuseColor.rgb=c;}',
          );
      },
    ),
    o = new THREE.InstancedMesh(g, m, n);
  o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(0.5), 3);
  o.castShadow = o.receiveShadow = true;
  o.frustumCulled = false;
  o.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <begin_vertex>', `vec3 objectNormal=normal;vec3 pp=position;${vert}vec3 transformed=pp;`)
      .replace(
        '#include <common>',
        `#include <common>\nattribute float aK;attribute vec4 iA;uniform float uTime;\nvoid rot(inout vec3 p,inout vec3 n,vec3 o,float a){float c=cos(a),s=sin(a);vec3 q=p-o;p=o+vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c);}`,
      );
  });
  o.customDepthMaterial.userData.k = key + 'd';
  o.userData.A = A;
  o.count = 0;
  return o;
}
const dogGeo = () =>
  geo((M) => {
    const p = (P, n, k) => pipe(M, P, n, k, W);
    p(
      [
        [0, 0.4, -0.3, 0.03],
        [0, 0.41, -0.28, 0.075],
        [0, 0.415, -0.2, 0.098],
        [0, 0.41, -0.08, 0.098],
        [0, 0.4, 0.06, 0.112],
        [0, 0.41, 0.17, 0.118],
        [0, 0.44, 0.25, 0.098],
        [0, 0.5, 0.31, 0.073],
        [0, 0.56, 0.35, 0.064],
        [0, 0.585, 0.37, 0.05],
      ],
      14,
      0,
    ); // body into neck
    p(
      [
        [0, 0.56, 0.3, 0.02],
        [0, 0.59, 0.32, 0.06],
        [0, 0.605, 0.37, 0.072],
        [0, 0.6, 0.42, 0.063],
        [0, 0.58, 0.46, 0.042],
        [0, 0.572, 0.52, 0.036],
        [0, 0.568, 0.555, 0.03],
        [0, 0.57, 0.565, 0.008],
      ],
      14,
      6,
    );
    p(
      [
        [0, 0.585, 0.556, 0.006],
        [0, 0.588, 0.566, 0.015],
        [0, 0.585, 0.575, 0.006],
      ],
      8,
      7,
    );
    for (const s of [-1, 1]) {
      p(
        [
          [s * 0.036, 0.622, 0.434, 0.003],
          [s * 0.038, 0.622, 0.44, 0.0105],
          [s * 0.037, 0.622, 0.447, 0.003],
        ],
        8,
        7,
      );
      sheet(
        M,
        [
          [
            [s * 0.035, 0.665, 0.35],
            [s * 0.06, 0.65, 0.37],
            [s * 0.072, 0.63, 0.345],
          ],
          [
            [s * 0.06, 0.672, 0.335],
            [s * 0.083, 0.635, 0.36],
            [s * 0.085, 0.61, 0.335],
          ],
          [
            [s * 0.078, 0.62, 0.33],
            [s * 0.09, 0.585, 0.35],
            [s * 0.085, 0.565, 0.335],
          ],
        ],
        8,
        W,
      );
      p(
        [
          [s * 0.062, 0.43, 0.2, 0.045],
          [s * 0.068, 0.34, 0.21, 0.042],
          [s * 0.066, 0.24, 0.19, 0.025],
          [s * 0.066, 0.12, 0.2, 0.02],
          [s * 0.066, 0.035, 0.2, 0.021],
          [s * 0.066, 0.02, 0.225, 0.024],
          [s * 0.066, 0.008, 0.24, 0.008],
        ],
        9,
        s > 0 ? 1 : 2,
      );
      p(
        [
          [s * 0.06, 0.43, -0.22, 0.062],
          [s * 0.068, 0.33, -0.2, 0.056],
          [s * 0.068, 0.23, -0.25, 0.03],
          [s * 0.066, 0.14, -0.29, 0.02],
          [s * 0.066, 0.035, -0.26, 0.02],
          [s * 0.066, 0.02, -0.235, 0.024],
          [s * 0.066, 0.008, -0.22, 0.008],
        ],
        9,
        s > 0 ? 3 : 4,
      );
    }
    p(
      [
        [0, 0.44, -0.29, 0.028],
        [0, 0.5, -0.36, 0.024],
        [0, 0.58, -0.4, 0.02],
        [0, 0.65, -0.4, 0.012],
        [0, 0.69, -0.38, 0.003],
      ],
      8,
      5,
    );
    p(
      [
        [0, 0.505, 0.265, 0.083],
        [0, 0.52, 0.285, 0.081],
      ],
      14,
      9,
    );
  });
const birdGeo = () =>
  geo((M) => {
    const p = (P, n, k) => pipe(M, P, n, k, W);
    p(
      [
        [0, 0.1, -0.13, 0.012],
        [0, 0.105, -0.08, 0.035],
        [0, 0.115, -0.01, 0.052],
        [0, 0.13, 0.05, 0.05],
        [0, 0.165, 0.085, 0.033],
        [0, 0.2, 0.1, 0.023],
        [0, 0.222, 0.108, 0.025],
        [0, 0.235, 0.115, 0.012],
      ],
      10,
      0,
    );
    p(
      [
        [0, 0.222, 0.13, 0.009],
        [0, 0.216, 0.16, 0.003],
      ],
      5,
      7,
    );
    for (const s of [-1, 1]) {
      p(
        [
          [s * 0.02, 0.08, 0.0, 0.006],
          [s * 0.02, 0.0, 0.012, 0.005],
          [s * 0.02, 0.002, 0.04, 0.003],
        ],
        5,
        3,
      );
      sheet(
        M,
        [
          [
            [s * 0.04, 0.145, 0.06],
            [s * 0.052, 0.13, 0.0],
            [s * 0.03, 0.115, -0.1],
          ],
          [
            [s * 0.058, 0.125, 0.05],
            [s * 0.064, 0.105, -0.01],
            [s * 0.04, 0.1, -0.14],
          ],
          [
            [s * 0.056, 0.1, 0.035],
            [s * 0.058, 0.085, -0.02],
            [s * 0.036, 0.09, -0.12],
          ],
        ],
        s > 0 ? 1 : 2,
        W,
      );
    }
    sheet(
      M,
      [
        [
          [-0.02, 0.1, -0.11],
          [0.02, 0.1, -0.11],
        ],
        [
          [-0.035, 0.09, -0.21],
          [0.035, 0.09, -0.21],
        ],
      ],
      5,
      W,
    );
  });
export function animals({ D, gy, scene, city, solids, LITE }) {
  const crowd = city.crowd,
    ND = LITE ? 5 : 12,
    NB = LITE ? 18 : 60;
  const dog = herd(
      dogGeo(),
      ND,
      `{float w=iA.y;if(aK>.5&&aK<4.5){float f=aK<2.5?0.:3.14,s=mod(aK,2.)>.5?0.:3.14;rot(pp,objectNormal,vec3(0.,.4,aK<2.5?.2:-.22),sin(iA.x+f*.92+s)*.55*w);pp.y+=max(0.,cos(iA.x+f*.92+s))*.035*w;}else if(aK>4.5&&aK<5.5){pp.x+=(pp.y-.44)*sin(uTime*(9.+iA.w*4.)+iA.w*9.)*.7*step(0.,pp.y-.44);}else if(aK>5.5&&aK<8.5){rot(pp,objectNormal,vec3(0.,.5,.3),iA.z);}pp.y+=abs(sin(iA.x))*.018*w;if(iA.w>.62)pp.y=pp.y*(aK>.5&&aK<4.5?.62:1.)-(aK>.5&&aK<4.5?0.:.15);pp*=.8+.45*fract(iA.w*7.3);}`,
      `float s=smoothstep(.45,.6,fb(vL.xz*7.+vL.y*4.+c.r*19.));if(c.g>.2)c=mix(c,vec3(.82,.78,.7),s*step(.33,fract(c.b*37.)));c*=.82+.3*vn(vL.xz*190.+vL.y*120.);if(k==7)c=vec3(.012);if(k==9)c=vec3(.5,.05,.05);if(k==8)c*=.7;`,
      'dog',
    ),
    bird = herd(
      birdGeo(),
      NB,
      `{float f=iA.y;if(aK>.5&&aK<2.5&&f>.01){float g=aK<1.5?1.:-1.,a=sin(iA.x*17.)*1.05*f;vec3 h=vec3(.04*g,.14,0.),q=pp-h;float l=(-q.y+abs(q.x))*3.4;q=vec3(g*l,abs(l)*.1,q.z*(1.+l));pp=mix(pp,h+vec3(q.x*cos(a),abs(l)*sin(a),q.z),f);objectNormal=normalize(mix(objectNormal,vec3(-g*sin(a),cos(a),0.),f));}if(aK>2.5&&aK<3.5)pp.y=mix(pp.y,.09,f);if(iA.z>.001&&(aK<.5||aK>6.5)&&pp.z>.03){float w=smoothstep(.03,.12,pp.z)*iA.z;pp.y-=w*.16;pp.z+=w*.05;}pp*=1.15;}`,
      `if(k==3||k==7)c=k==3?vec3(.45,.13,.1):vec3(.1);else if(k==0){float n=smoothstep(.03,.085,vL.z);c=mix(c,mix(vec3(.03,.13,.09),vec3(.14,.05,.13),vn(vL.xy*60.)),n*step(vL.y,.21));}else if(k<3){c*=1.15-.6*step(.62,fract(vL.z*13.+.2));}`,
      'bird',
    );
  const lead = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#2a1512' })),
    LP = new Float32Array(ND * 36);
  lead.geometry.setAttribute('position', new THREE.BufferAttribute(LP, 3).setUsage(THREE.DynamicDrawUsage));
  lead.frustumCulled = false;
  scene.add(dog, bird, lead);
  const coat = [
      [0.42, 0.24, 0.1],
      [0.06, 0.05, 0.045],
      [0.62, 0.5, 0.33],
      [0.22, 0.13, 0.08],
      [0.74, 0.7, 0.62],
      [0.5, 0.3, 0.13],
    ],
    dogs = city.peds
      .filter((p) => !p.jog)
      .slice(3, 3 + ND)
      .map((p, i) => ({ p, x: p.x, z: p.z, yaw: 0, ph: 0, s: random(), c: coat[i % 6], side: i % 2 ? 1 : -1, nose: 0 }));
  dogs.forEach((d, i) => dog.instanceColor.setXYZ(i, ...d.c));
  const spots = [
      [-2.6, -262],
      [6, -231],
      [9, 6],
      [-8, -14],
      [214, 246],
      [231, 262],
      [-206, 250],
      [4, 247],
      [-7, -430],
      [-212, -8],
    ],
    flock = Array.from({ length: NB }, (_, i) => {
      const s = i % spots.length;
      return {
        s,
        x: spots[s][0] + (random() - 0.5) * 5,
        z: -spots[s][1] + (random() - 0.5) * 5,
        y: 0,
        yaw: random() * 6,
        t: random() * 4,
        peck: 0,
        fly: 0,
        ph: random() * 6,
        g: 0.28 + random() * 0.3,
      };
    });
  flock.forEach((b, i) => bird.instanceColor.setXYZ(i, b.g, b.g * 1.02, b.g * 1.1));
  const M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    E = new THREE.Euler(0, 0, 0, 'YXZ'),
    V = new THREE.Vector3(),
    O = new THREE.Vector3(1, 1, 1),
    H = [0, 0, 0];
  let t = 0;
  return {
    dogs,
    flock,
    step(dt, P, car) {
      t += dt;
      let n = 0;
      LP.fill(0);
      for (const d of dogs) {
        const p = d.p,
          far = hypot(p.x - P.x, p.z - P.z) > 110,
          s = sin(p.yaw),
          c = cos(p.yaw),
          tx = p.x + s * 1.05 + c * 0.62 * d.side,
          tz = p.z + c * 1.05 - s * 0.62 * d.side,
          dx = tx - d.x,
          dz = tz - d.z,
          l = hypot(dx, dz);
        if (l > 6) {
          d.x = tx;
          d.z = tz;
        }
        const v = min(5, l * 2.6);
        if (l > 0.06) {
          d.x += (dx / l) * v * dt;
          d.z += (dz / l) * v * dt;
          d.yaw += atan2(sin(atan2(dx, dz) - d.yaw), cos(atan2(dx, dz) - d.yaw)) * min(1, dt * 5);
        }
        d.v = (d.v || 0) + (v - (d.v || 0)) * min(1, dt * 6);
        d.ph += dt * d.v * 7.5;
        const sn = d.v < 1.6 && sin(t * 0.37 + d.s * 40) > 0.55 ? 1 : 0;
        d.nose += (sn * 0.85 - d.nose) * min(1, dt * 3);
        if (far) continue;
        const y = gy(d.x, d.z) + 0.015;
        dog.setMatrixAt(n, M.compose(V.set(d.x, y, d.z), q.setFromEuler(E.set(0, d.yaw, 0)), O));
        dog.instanceColor.setXYZ(n, ...d.c);
        dog.userData.A.setXYZW(n, d.ph, min(1, d.v / 1.1), d.nose, d.s);
        crowd.hand(p.i, d.side > 0 ? 1 : 0, H);
        const nx = d.x + sin(d.yaw) * 0.3,
          nz = d.z + cos(d.yaw) * 0.3,
          ny = y + (d.s > 0.62 ? 0.4 : 0.55);
        for (let k = 0; k < 6; k++)
          for (const e of [0, 1]) {
            const f = (k + e) / 6,
              o = (n * 12 + k * 2 + e) * 3;
            LP[o] = H[0] + (nx - H[0]) * f;
            LP[o + 1] = H[1] + (ny - H[1]) * f - sin(f * PI) * 0.18;
            LP[o + 2] = H[2] + (nz - H[2]) * f;
          }
        n++;
      }
      dog.count = n;
      dog.instanceMatrix.needsUpdate =
        dog.userData.A.needsUpdate =
        dog.instanceColor.needsUpdate =
        lead.geometry.attributes.position.needsUpdate =
          true;
      n = 0;
      for (const b of flock) {
        const dx = b.x - P.x,
          dz = b.z - P.z,
          d = hypot(dx, dz);
        if (!b.fly && d < (car ? 9 : 2.6)) {
          b.fly = 0.001;
          let s;
          do s = floor(random() * spots.length);
          while ((hypot(spots[s][0] - b.x, -spots[s][1] - b.z) > 70 && random() < 0.8) || (s === b.s && random() < 0.5));
          b.s = s;
          b.a = [b.x, b.y, b.z];
          b.b = [spots[s][0] + (random() - 0.5) * 6, 0, -spots[s][1] + (random() - 0.5) * 6];
          b.L = max(4, hypot(b.b[0] - b.x, b.b[2] - b.z) / 8 + 2.4) * (0.9 + random() * 0.3);
          b.b[1] = gy(b.b[0], b.b[2]);
        }
        if (b.fly) {
          b.fly += dt / b.L;
          const f = min(1, b.fly),
            e = f * f * (3 - 2 * f);
          const ox = b.x,
            oz = b.z;
          b.x = b.a[0] + (b.b[0] - b.a[0]) * e + sin(f * PI) * sin(b.ph) * 9;
          b.z = b.a[2] + (b.b[2] - b.a[2]) * e + sin(f * PI) * cos(b.ph) * 9;
          b.y = b.a[1] + (b.b[1] - b.a[1]) * e + sin(f * PI) * 7.5;
          if (hypot(b.x - ox, b.z - oz) > 0.002) b.yaw = atan2(b.x - ox, b.z - oz);
          b.peck = 0;
          if (f >= 1) b.fly = 0;
        } else {
          b.y = gy(b.x, b.z) + 0.01;
          if ((b.t -= dt) < 0) {
            b.t = 0.5 + random() * 2.5;
            b.m = random();
            b.ty = b.yaw + (random() - 0.5) * 2.4;
          }
          if (b.m > 0.5) {
            b.yaw += (b.ty - b.yaw) * min(1, dt * 4);
            const h = hypot(b.x - spots[b.s][0], b.z + spots[b.s][1]);
            if (h > 4.5) b.ty = b.yaw = atan2(spots[b.s][0] - b.x, -spots[b.s][1] - b.z);
            b.x += sin(b.yaw) * dt * 0.35;
            b.z += cos(b.yaw) * dt * 0.35;
            b.peck *= 0.8;
          } else b.peck += (max(0, sin(t * 6 + b.ph)) - b.peck) * min(1, dt * 14);
        }
        if (d > 70) continue;
        bird.setMatrixAt(n, M.compose(V.set(b.x, b.y, b.z), q.setFromEuler(E.set(b.fly ? -0.15 : 0, b.yaw, 0)), O));
        bird.instanceColor.setXYZ(n, b.g, b.g * 1.02, b.g * 1.1);
        bird.userData.A.setXYZW(n, t + b.ph, b.fly ? min(1, b.fly * 14, (1 - min(1, b.fly)) * 14 + 0.05) : 0, b.peck, 0);
        n++;
      }
      bird.count = n;
      bird.instanceMatrix.needsUpdate = bird.userData.A.needsUpdate = bird.instanceColor.needsUpdate = true;
    },
  };
}

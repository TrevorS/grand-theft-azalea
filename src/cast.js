// Real bodies: MakeHuman people and CC0 clothes, moved by the same recordings. Joints are worked out here, skinning runs on the graphics card.
import * as THREE from 'three';
import { U, NOISE, BUMP, patch } from './world.js';
import { src, letGo, LITE as SM } from './lean.js';
const depthOf = (m, body) =>
  patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), body);
const { min, max, cos, sin, hypot, floor, random } = Math,
  NJ = 13,
  ROWS = 420;
let CAST = null;
export async function loadCast(lite) {
  try {
    const m = await (await fetch('cast/cast.json')).json(),
      tl = new THREE.TextureLoader(),
      names = Object.keys(m);
    const K = await Promise.all(
      names.map(async (n) => {
        const [b, t] = await Promise.all([
          fetch('cast/' + n + '.bin').then((r) => {
            if (!r.ok) throw 0;
            return r.arrayBuffer();
          }),
          new Promise((r, j) => tl.load(src('cast/' + n + '.webp'), (t) => r(SM ? letGo(t) : t), undefined, j)),
        ]);
        t.flipY = false;
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = lite ? 2 : 6;
        const q = m[n];
        q.name = n;
        q.tex = t;
        q.geo = q.lod.map(({ v, i, o }) => {
          const g = new THREE.InstancedBufferGeometry(),
            A = (T, k, s, nz) => new THREE.BufferAttribute(new T(b, o[k], v * s), s, nz);
          {
            const p = new Int16Array(b, o[0], v * 3),
              n = new Int8Array(b, o[1], v * 3),
              P = new Float32Array(v * 3),
              N = new Int8Array(v * 4);
            for (let k = 0; k < v; k++)
              for (let c = 0; c < 3; c++) {
                P[k * 3 + c] = p[k * 3 + c] / 16000;
                N[k * 4 + c] = n[k * 3 + c];
              }
            g.setAttribute('position', new THREE.BufferAttribute(P, 3));
            g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
          }
          g.setAttribute('uv', A(Uint16Array, 2, 2, true));
          g.setAttribute('aJ', A(Uint8Array, 3, 4, false));
          g.setAttribute('aW', A(Uint8Array, 4, 4, true));
          g.setAttribute('aM', A(Uint8Array, 5, 1, false));
          g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o[6], i), 1));
          g.instanceCount = 0;
          return g;
        });
        q.r = q.p0[1] / 0.93;
        q.lum = { african: 0, caucasian: 2, asian: 1 }[q.race];
        return q;
      }),
    );
    CAST = K;
  } catch (e) {
    console.warn('people models did not load', e);
    CAST = null;
  }
  return CAST;
}
export const cast = () => CAST;
const V = `attribute vec4 aJ,aW;attribute float aM;attribute vec4 iR;uniform highp sampler2D tBn;varying float vM;varying vec3 vTi;varying vec3 vO;varying vec3 vWp;
void skin(inout vec3 p,inout vec3 n){vec3 P=vec3(0.),N=vec3(0.);float W=0.;int y=int(iR.x+.5);for(int i=0;i<4;i++){float w=aW[i];if(w<.002)continue;W+=w;int j=int(aJ[i]+.5)*3;vec4 a=texelFetch(tBn,ivec2(j,y),0),b=texelFetch(tBn,ivec2(j+1,y),0),c=texelFetch(tBn,ivec2(j+2,y),0);vec4 q=vec4(p,1.);P+=w*vec3(dot(a,q),dot(b,q),dot(c,q));N+=w*vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));}p=P/W;n=normalize(N);}`,
  RUN = 'vec3 objectNormal=normal;vec3 pp=position;vO=pp;skin(pp,objectNormal);';
const FACE = `if(M==0)c*=uFcS;if(uFcO>.5&&(M==0||M==4||M==6)){vec2 fd=(vO.xy-vec2(0.,uFcE.y-uFcE.z*.42))/vec2(uFcE.x*2.28,uFcE.z*1.2);float fa=(1.-smoothstep(.62,1.02,length(fd)))*smoothstep(-.02,.03,vO.z);if(M==0)fa*=smoothstep(.12,.42,normalize(vFn).z);if(M==6&&fa>.3)discard;if(M!=6){vec3 ph=texture2D(tFc,vec2((vO.x-uFcB.x)*uFcB.z,(vO.y-uFcB.y)*uFcB.w)).rgb;c=mix(c,ph,fa);if(M==0)gBump*=1.-.8*fa;}}`;
export function castMeshes(cap) {
  const G = new THREE.Group(),
    data = new Float32Array(ROWS * NJ * 3 * 4),
    tB = new THREE.DataTexture(data, NJ * 3, ROWS, THREE.RGBAFormat, THREE.FloatType);
  tB.needsUpdate = true;
  const uB = { value: tB };
  // your own face, if you've given it one: a photo laid on the front of the head, and skin moved toward yours
  const faceU = (t) => ({
    tFc: { value: t },
    on: { value: 0 },
    box: { value: new THREE.Vector4() },
    eye: { value: new THREE.Vector3() },
    sk: { value: new THREE.Vector3(1, 1, 1) },
  });
  const mat = (k) =>
    patch(
      new THREE.MeshStandardMaterial({
        map: k.tex,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.8,
        userData: { dyn: 1, k: k.mine ? 'castMe' : 'cast' },
      }),
      (s) => {
        s.uniforms.tBn = uB;
        if (k.mine) {
          const f = k.face;
          Object.assign(s.uniforms, { tFc: f.tFc, uFcO: f.on, uFcB: f.box, uFcE: f.eye, uFcS: f.sk });
        }
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\n' + V + (k.mine ? 'varying vec3 vFn;' : ''))
          .replace('#include <beginnormal_vertex>', RUN + (k.mine ? 'vFn=normal;' : ''))
          .replace('#include <begin_vertex>', 'vec3 transformed=pp;vWp=pp;vM=aM;vTi=iR.yzw;');
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>\n${NOISE}\nvarying float vM;varying vec3 vTi;varying vec3 vO;varying vec3 vWp;uniform float uXray,uWet;float gR,gBump,gSk,gHr;${k.mine ? 'varying vec3 vFn;uniform sampler2D tFc;uniform float uFcO;uniform vec4 uFcB;uniform vec3 uFcE,uFcS;' : ''}`,
          )
          .replace(
            '#include <map_fragment>',
            `if(uXray>.5)discard;int M=int(vM+.5);vec4 tx=texture2D(map,vMapUv);if(M==3||M==6){vec2 dd=fwidth(vMapUv)*1024.;tx.a*=1.+.5*max(0.,log2(max(dd.x,dd.y)));}diffuseColor=tx;vec3 c=tx.rgb;float fw=smoothstep(.0015,.008,length(fwidth(vO)));gSk=0.;gHr=0.;gBump=0.;gR=.86;float lm=dot(c,vec3(.3,.55,.15));
      if(M==0){gSk=1.;gR=mix(.5,.4,smoothstep(1.55,1.7,vO.y));gBump=lm*.0011*(1.-fw);c*=vec3(1.03,.985,.97);}
      else if(M==1){c*=vTi;gBump=(lm*.004+vn(vO.xy*vec2(900.)+vO.z*700.)*.00025)*(1.-fw);}
      else if(M==2){gBump=(lm*.0035+vn(vO.xy*vec2(900.)+vO.z*700.)*.00022)*(1.-fw);}
      else if(M==3||M==6){gHr=M==3?1.:0.;gR=.66;gBump=lm*.003*(1.-fw);}
      else if(M==4){gR=.05;}else{gR=.5;gBump=lm*.002*(1.-fw);}
      ${k.mine ? FACE : ''}
      if(M==1||M==2)c*=1.-.32*uWet;if(M==0||M==3||M==5)gR=mix(gR,.24,uWet*.8);diffuseColor.rgb=c;`,
          )
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP)
          .replace(
            '#include <lights_fragment_end>',
            `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
      {vec3 Ld=directionalLights[0].direction,Vd=normalize(vViewPosition);float nl=dot(normal,Ld);if(gSk>.5){float w=max(0.,(nl+.38)/1.38)-max(nl,0.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.34,.18)*directLight.color*w*.28;reflectedLight.indirectDiffuse*=vec3(1.06,.98,.95);}
      if(gHr>.5){vec3 T=normalize((viewMatrix*vec4(0.,1.,.15,0.)).xyz);float a=dot(T,normalize(Ld+Vd));reflectedLight.directSpecular+=(vec3(.4)+c*2.)*pow(max(0.,1.-a*a),40.)*.05*directLight.color*.3*smoothstep(-.2,.4,nl);reflectedLight.directDiffuse+=c*directLight.color*pow(max(dot(-Vd,Ld),0.),4.)*.4;}}
      #endif`,
          );
      },
    );
  const L = [];
  const build = (k) => {
    const m = mat(k),
      d = depthOf(m, (s) => {
        s.uniforms.tBn = uB;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\n' + V)
          .replace('#include <begin_vertex>', RUN + 'vec3 transformed=pp;');
      });
    d.map = k.tex;
    d.alphaTest = 0.42;
    d.userData.k = 'castd';
    const row = k.geo.map((g, l) => {
      const N = k.mine ? 1 : cap[l],
        a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iR', a);
      g.setAttribute('uv1', g.attributes.uv);
      const o = new THREE.Mesh(g, m);
      o.customDepthMaterial = d;
      o.castShadow = l < 2;
      o.receiveShadow = true;
      o.frustumCulled = false;
      G.add(o);
      return { a, o, N, n: 0 };
    });
    L.push(row);
  };
  CAST.forEach(build);
  // a copy of one body for the player alone: same shape in memory, its own finish
  const add = (k, t) => {
    let q = CAST.find((o) => o.mine);
    if (q) {
      const n = CAST.indexOf(q);
      for (const r of L[n]) G.remove(r.o);
      CAST.splice(n, 1);
      L.splice(n, 1);
    }
    q = { ...k, mine: 1, tags: ['me'], face: faceU(t) };
    q.geo = k.geo.map((g) => {
      const o = new THREE.InstancedBufferGeometry();
      for (const n in g.attributes) if (n !== 'iR') o.setAttribute(n, g.attributes[n]);
      o.setIndex(g.index);
      o.instanceCount = 0;
      return o;
    });
    CAST.push(q);
    build(q);
    return q;
  };
  return { G, L, data, tB, add };
}
// ---- joints
const q = Array.from({ length: 13 }, () => [0, 0, 0, 1]),
  T = [0, 0, 0];
const rot = (r, x, y, z, o) => {
    const [a, b, c, w] = r,
      i = b * z - c * y + w * x,
      j = c * x - a * z + w * y,
      k = a * y - b * x + w * z;
    o[0] = x + 2 * (b * k - c * j);
    o[1] = y + 2 * (c * i - a * k);
    o[2] = z + 2 * (a * j - b * i);
    return o;
  },
  mul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ],
  S = [0, 0, 0],
  N = [0, 0, 0],
  A = [0, 0, 0],
  E = [0, 0, 0],
  t0 = [0, 0, 0];
export function bones(k, RAW, ra, rb, m, px, py, pz, yaw, h, out, row, fx) {
  const base = row * NJ * 12,
    a0 = floor(ra),
    a1 = floor(rb),
    fa = ra - a0,
    fb = rb - a1,
    n = (RAW.length / 56) | 0,
    R = (r, j, i) => RAW[min(r, n - 1) * 56 + j * 4 + i];
  for (let j = 0; j < 14; j++) {
    const o = j < 13 ? q[j] : T,
      s1 =
        j < 13 &&
        R(a0, j, 0) * R(a0 + 1, j, 0) +
          R(a0, j, 1) * R(a0 + 1, j, 1) +
          R(a0, j, 2) * R(a0 + 1, j, 2) +
          R(a0, j, 3) * R(a0 + 1, j, 3) <
          0
          ? -1
          : 1,
      s2 =
        j < 13 &&
        R(a1, j, 0) * R(a1 + 1, j, 0) +
          R(a1, j, 1) * R(a1 + 1, j, 1) +
          R(a1, j, 2) * R(a1 + 1, j, 2) +
          R(a1, j, 3) * R(a1 + 1, j, 3) <
          0
          ? -1
          : 1;
    let d = 0;
    const u = [0, 0, 0, 0],
      v = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      u[i] = R(a0, j, i) * (1 - fa) + R(a0 + 1, j, i) * fa * s1;
      v[i] = R(a1, j, i) * (1 - fb) + R(a1 + 1, j, i) * fb * s2;
      d += u[i] * v[i];
    }
    const sg = j < 13 && d < 0 ? -1 : 1;
    let l = 0;
    for (let i = 0; i < (j < 13 ? 4 : 3); i++) {
      o[i] = (u[i] * (1 - m) + v[i] * m * sg) / 32767;
      l += o[i] * o[i];
    }
    if (j < 13) {
      l = 1 / Math.sqrt(l || 1);
      for (let i = 0; i < 4; i++) o[i] *= l;
    } else for (let i = 0; i < 3; i++) o[i] *= 2 * k.r;
  }
  if (fx) fx(q, T, mul);
  const c = cos(yaw),
    s = sin(yaw),
    w = (j, r, X, Y, Z, J) => {
      rot(r, J[0], J[1], J[2], t0);
      const tx = X - t0[0],
        ty = Y - t0[1],
        tz = Z - t0[2],
        [a, b, e, f] = r,
        x2 = a + a,
        y2 = b + b,
        z2 = e + e,
        m00 = 1 - b * y2 - e * z2,
        m01 = a * y2 - f * z2,
        m02 = a * z2 + f * y2,
        m10 = a * y2 + f * z2,
        m11 = 1 - a * x2 - e * z2,
        m12 = b * z2 - f * x2,
        m20 = a * z2 - f * y2,
        m21 = b * z2 + f * x2,
        m22 = 1 - a * x2 - b * y2,
        o = base + j * 12;
      out[o] = (m00 * c + m20 * s) * h;
      out[o + 1] = (m01 * c + m21 * s) * h;
      out[o + 2] = (m02 * c + m22 * s) * h;
      out[o + 3] = (tx * c + tz * s) * h + px;
      out[o + 4] = m10 * h;
      out[o + 5] = m11 * h;
      out[o + 6] = m12 * h;
      out[o + 7] = ty * h + py;
      out[o + 8] = (m20 * c - m00 * s) * h;
      out[o + 9] = (m21 * c - m01 * s) * h;
      out[o + 10] = (m22 * c - m02 * s) * h;
      out[o + 11] = (tz * c - tx * s) * h + pz;
    };
  const P = k.p0,
    ad = (O, r, a, b, o) => {
      rot(r, b[0] - a[0], b[1] - a[1], b[2] - a[2], o);
      o[0] += O[0];
      o[1] += O[1];
      o[2] += O[2];
      return o;
    };
  w(0, q[0], T[0], T[1], T[2], P);
  ad(T, q[0], P, k.ps, S);
  w(1, q[1], S[0], S[1], S[2], k.ps);
  ad(S, q[1], k.ps, k.pn, N);
  w(2, q[2], N[0], N[1], N[2], k.pn);
  for (const [g, u, f, t, sh, ft] of [
    ['R', 3, 4, 7, 8, 11],
    ['L', 5, 6, 9, 10, 12],
  ]) {
    ad(S, q[1], k.ps, k['sh' + g], A);
    w(u, q[u], A[0], A[1], A[2], k['sh' + g]);
    ad(A, q[u], k['sh' + g], k['el' + g], E);
    w(f, q[f], E[0], E[1], E[2], k['el' + g]);
    ad(T, q[0], P, k['hj' + g], A);
    w(t, q[t], A[0], A[1], A[2], k['hj' + g]);
    ad(A, q[t], k['hj' + g], k['kn' + g], E);
    w(sh, q[sh], E[0], E[1], E[2], k['kn' + g]);
    ad(E, q[sh], k['kn' + g], k['an' + g], A);
    w(ft, q[ft], A[0], A[1], A[2], k['an' + g]);
  }
}
export const at = (data, row, j, p, o) => {
  const b = row * NJ * 12 + j * 12;
  for (let i = 0; i < 3; i++)
    o[i] = data[b + i * 4] * p[0] + data[b + i * 4 + 1] * p[1] + data[b + i * 4 + 2] * p[2] + data[b + i * 4 + 3];
  return o;
};

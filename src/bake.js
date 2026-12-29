// Sprites that start as models: twigs, blossom, moss and grass are built leaf by leaf in 3D,
// then photographed once into an atlas that keeps tone, kind, depth shade and surface direction.
import * as THREE from 'three';
import { LITE, Grow, letGo } from './lean.js';
const { sin, cos, PI, min, max, abs, sqrt, pow } = Math;
export function sprites(R, pre) {
  if (pre) {
    const t = pre.map((a) => {
      const t = new THREE.DataTexture(a, 1024, 1024, THREE.RGBAFormat);
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return letGo(t);
    });
    t[0].name = 'leafA';
    return { map: t[0], nrm: t[1], tris: 0 };
  }
  let sd = 5;
  const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    rr = (a, b) => a + (b - a) * r(),
    P = new Grow(),
    N = new Grow(Int8Array, 127),
    K = new Grow(),
    T = new Grow();
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    nrm = (a) => {
      const l = Math.hypot(...a) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    },
    crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let ox = 0,
    oy = 0;
  const tile = (i) => {
      ox = (i % 4) * 2 - 3;
      oy = (i >> 2) * 2 - 3;
    },
    v = (p, n, tone, kind, u, w) => {
      P.push((ox + max(-0.985, min(0.985, p[0]))) / 4, (oy + max(-0.985, min(0.985, p[1]))) / 4, p[2] * 0.3);
      N.push(...n);
      const ao = min(1, max(0.12, 0.62 + p[2] * 0.95));
      K.push(tone, kind, ao);
      T.push(u, w);
    };
  const leaf = (p, d, up, L, W, tone, kind = 0, o = {}) => {
    d = nrm(d);
    let s = nrm(crs(d, up)),
      n = crs(s, d);
    const S = o.seg || 6,
      fold = o.fold ?? 0.3,
      curl = o.curl ?? 0.35,
      pt = o.pt ?? 0.85,
      row = (i) => {
        const t = i / S,
          w = W * pow(sin(PI * pow(t, pt)), 0.8) * (o.wav ? 1 + 0.18 * sin(t * 26) : 1),
          c = add(add(p, mul(d, L * t)), mul(n, -curl * L * t * t));
        return [add(add(c, mul(s, -w)), mul(n, fold * w)), c, add(add(c, mul(s, w)), mul(n, fold * w)), t];
      },
      nl = nrm(add(n, mul(s, 0.55 * fold * 2))),
      nr = nrm(add(n, mul(s, -0.55 * fold * 2)));
    for (let i = 0; i < S; i++) {
      const a = row(i),
        b = row(i + 1);
      for (const [q, w, t] of [
        [a[0], -1, a[3]],
        [a[1], 0, a[3]],
        [b[1], 0, b[3]],
        [a[0], -1, a[3]],
        [b[1], 0, b[3]],
        [b[0], -1, b[3]],
      ])
        v(q, nl, tone, kind, t, w);
      for (const [q, w, t] of [
        [a[1], 0, a[3]],
        [a[2], 1, a[3]],
        [b[2], 1, b[3]],
        [a[1], 0, a[3]],
        [b[2], 1, b[3]],
        [b[1], 0, b[3]],
      ])
        v(q, nr, tone, kind, t, w);
    }
  };
  const stem = (pts, w0, w1, tone = 0.5) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i],
        b = pts[i + 1],
        d = nrm([b[0] - a[0], b[1] - a[1], 0]),
        s = [-d[1], d[0], 0],
        wa = w0 + ((w1 - w0) * i) / (pts.length - 1),
        wb = w0 + ((w1 - w0) * (i + 1)) / (pts.length - 1),
        q = [
          [a, -wa, [-s[0] * 0.8, -s[1] * 0.8, 0.6]],
          [a, wa, [s[0] * 0.8, s[1] * 0.8, 0.6]],
          [b, wb, [s[0] * 0.8, s[1] * 0.8, 0.6]],
          [b, -wb, [-s[0] * 0.8, -s[1] * 0.8, 0.6]],
        ];
      for (const k of [0, 1, 2, 0, 2, 3]) v(add(q[k][0], mul(s, q[k][1])), q[k][2], tone, 0.5, 0, 0);
    }
  };
  const path = (p, d, L, bend, n = 7) => {
    const o = [p];
    d = nrm(d);
    for (let i = 0; i < n; i++) {
      d = nrm([d[0] + rr(-bend, bend), d[1] + rr(-bend, bend), d[2] + rr(-bend, bend) * 0.7]);
      o.push(add(o[o.length - 1], mul(d, L / n)));
    }
    return o;
  };
  // a spray of shoots from the middle outward, leaves alternating along each
  const spray = (i, o) => {
    tile(i);
    for (let a = 0; a < o.arms; a++) {
      const an = ((a + r() * 0.7) / o.arms) * 2 * PI,
        L = rr(0.5, 0.93) * (o.reach || 1),
        m = path([0, 0, rr(-0.35, 0.05)], [cos(an), sin(an), rr(-0.25, 0.75)], L, 0.22);
      stem(m, 0.011, 0.004);
      const shoots = [m];
      for (let q = 0; q < o.side; q++) {
        const k = 1 + ((r() * 5) | 0),
          b = m[k],
          c = m[k + 1],
          d = [c[0] - b[0], c[1] - b[1], c[2] - b[2]],
          t = (q % 2 ? 1 : -1) * rr(0.5, 1.05),
          e = [d[0] * cos(t) - d[1] * sin(t), d[0] * sin(t) + d[1] * cos(t), d[2] + rr(-0.06, 0.1)],
          s = path(b, e, L * rr(0.28, 0.5), 0.2, 5);
        stem(s, 0.006, 0.003);
        shoots.push(s);
      }
      for (const s of shoots) {
        const n = s === m ? o.n : (o.n * 0.6) | 0;
        for (let q = 0; q < n; q++) {
          const t = pow(rr(0.12, 1), 0.75) * (s.length - 1),
            k = min(s.length - 2, t | 0),
            f = t - k,
            p = add(mul(s[k], 1 - f), mul(s[k + 1], f)),
            d = nrm([s[k + 1][0] - s[k][0], s[k + 1][1] - s[k][1], s[k + 1][2] - s[k][2]]),
            side = q % 2 ? 1 : -1,
            ang = side * rr(0.45, 1.2),
            e = [d[0] * cos(ang) - d[1] * sin(ang), d[0] * sin(ang) + d[1] * cos(ang), d[2] * 0.6 + rr(-0.45, 0.4)];
          leaf(p, e, nrm([rr(-0.5, 0.5), rr(-0.1, 0.75), 1]), o.l * rr(0.65, 1.25), o.w * rr(0.75, 1.2), rr(0.3, 1), 0, o);
        }
        if (o.tip) o.tip(s[s.length - 1], s === m);
      }
    }
  };
  const oak = { arms: 11, side: 5, n: 15, l: 0.115, w: 0.025, fold: 0.25, curl: 0.3, seg: 5 };
  spray(0, oak);
  spray(1, { ...oak, arms: 13, reach: 0.9 });
  spray(2, { ...oak, arms: 9, side: 7, n: 17 });
  const blossom = (p, k, s, five = 5) => {
    const a0 = r() * 6;
    for (let i = 0; i < five; i++) {
      const a = a0 + (i / five) * 2 * PI;
      leaf(p, [cos(a), sin(a), 0.55], [-cos(a) * 0.3, -sin(a) * 0.3, 1], s, s * 0.36, rr(0.6, 1), 1, {
        seg: 4,
        fold: -0.15,
        curl: 0.5,
        pt: 0.6,
      });
    }
    for (let i = 0; i < 3; i++) {
      const a = r() * 6;
      leaf(add(p, [0, 0, 0.02]), [cos(a), sin(a), 1.2], [0, 0, 1], s * 0.7, s * 0.035, 1, 0.75, { seg: 2 });
    }
  };
  const panicle = (p) => {
    for (let i = 0; i < 46; i++) {
      const a = r() * 6.28,
        q = sqrt(r()) * 0.15,
        z = p[2] + rr(0, 0.16);
      leaf(
        add([p[0], p[1], z], [cos(a) * q, sin(a) * q, 0]),
        [cos(a), sin(a), rr(-0.2, 0.8)],
        [0, 0, 1],
        0.05,
        0.024,
        rr(0.5, 1),
        1,
        { seg: 3, wav: 1, pt: 0.7 },
      );
    }
  };
  spray(4, {
    arms: 11,
    side: 4,
    n: 12,
    l: 0.13,
    w: 0.036,
    seg: 5,
    tip: (p, m) => {
      if (m && r() < 0.85) panicle(p);
    },
  });
  spray(5, { arms: 12, side: 5, n: 14, l: 0.13, w: 0.036, seg: 5 });
  spray(3, { arms: 10, side: 5, n: 13, l: 0.1, w: 0.034, seg: 5, wav: 1, curl: 0.15 });
  spray(14, { arms: 12, side: 5, n: 14, l: 0.1, w: 0.032, seg: 5, wav: 1, curl: 0.1 });
  const mag = { arms: 9, side: 2, n: 11, l: 0.27, w: 0.058, seg: 7, fold: 0.3, curl: 0.32, reach: 0.82 };
  spray(6, mag);
  spray(7, {
    ...mag,
    tip: (p, m) => {
      if (m && r() < 0.28) blossom(p, 1, 0.16, 8);
    },
  });
  spray(8, { arms: 11, side: 4, n: 11, l: 0.16, w: 0.05, seg: 6, curl: 0.25 });
  spray(9, { arms: 12, side: 5, n: 10, l: 0.15, w: 0.046, seg: 6, curl: 0.4 });
  const az = {
    arms: 12,
    side: 5,
    n: 11,
    l: 0.135,
    w: 0.032,
    seg: 4,
    reach: 0.9,
    tip: (p) => {
      if (r() < 0.42) return;
      const n = 1 + ((r() * 2.6) | 0);
      for (let i = 0; i < n; i++)
        blossom([p[0] * 0.95 + rr(-0.08, 0.08), p[1] * 0.95 + rr(-0.08, 0.08), max(0.1, p[2]) + rr(0, 0.15)], 1, rr(0.085, 0.12));
    },
  };
  spray(10, az);
  spray(11, { ...az, arms: 10, side: 5 });
  // moss: long tangled threads with short curls along them
  for (const t of [12, 13]) {
    tile(t);
    for (let i = 0; i < (t === 12 ? 170 : 120); i++) {
      const x = (rr(-1, 1) + rr(-1, 1)) * 0.5 * (t === 12 ? 0.86 : 0.62),
        top = 0.97 - x * x * rr(0.2, 1.1) - r() * r() * 0.4,
        L = max(0.2, (top + 0.95 - abs(x) * 0.7) * rr(0.3, 1)),
        n = 13,
        p = [];
      let X = x,
        Z = rr(-0.4, 0.4);
      for (let k = 0; k <= n; k++) {
        p.push([X, top - (L * k) / n, Z]);
        X += rr(-0.032, 0.032) - X * 0.012;
        Z += rr(-0.03, 0.03);
      }
      const tn = rr(0.35, 1),
        w = rr(0.004, 0.011);
      for (let k = 0; k < n; k++) {
        const a = p[k],
          b = p[k + 1],
          wa = w * (1 - (k / n) * 0.6),
          wb = w * (1 - ((k + 1) / n) * 0.6),
          nn = nrm([rr(-0.7, 0.7), 0.15, 1]);
        for (const [q, s] of [
          [a, -wa],
          [a, wa],
          [b, wb],
          [a, -wa],
          [b, wb],
          [b, -wb],
        ])
          v([q[0] + s, q[1], q[2]], nn, tn, 0, 0, 0);
        if (r() < 0.8)
          for (let c = 0; c < 2; c++) {
            const an = rr(-2.6, -0.5),
              l = rr(0.035, 0.1);
            leaf(a, [cos(an), sin(an), rr(-0.3, 0.5)], [0, 0, 1], l, 0.0045, tn * rr(0.8, 1.1), 0, { seg: 3, curl: rr(-1, 1) });
          }
      }
    }
  }
  // a tuft of lawn for the middle distance
  tile(15);
  for (let i = 0; i < 260; i++) {
    const x = rr(-0.92, 0.92),
      h = rr(0.5, 1.75) * (1 - abs(x) * 0.25),
      ln = rr(-0.35, 0.35);
    leaf([x, -0.99, rr(-0.4, 0.4)], [ln, 1, rr(-0.15, 0.15)], [rr(-0.6, 0.6), 0.2, 1], h, rr(0.014, 0.026), rr(0.35, 1), 0, {
      seg: 7,
      curl: rr(-0.12, 0.2),
      pt: 0.45,
      fold: 0.3,
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P.done, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N.done, 3, true));
  g.setAttribute('k', new THREE.BufferAttribute(K.done, 3));
  g.setAttribute('t', new THREE.BufferAttribute(T.done, 2));
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    vertexShader:
      'in vec3 k;in vec2 t;out vec3 vk,vn;out vec2 vt;void main(){vk=k;vn=normal;vt=t;gl_Position=vec4(position.xy,-position.z*.9,1.);}',
    fragmentShader:
      'precision highp float;in vec3 vk,vn;in vec2 vt;layout(location=0) out vec4 a;layout(location=1) out vec4 b;void main(){vec3 n=normalize(vn);if(n.z<0.)n=-n;float tn=vk.x;if(vk.y<.3){tn*=.82+.3*(1.-smoothstep(.0,.1,abs(vt.y)))+.1*smoothstep(.35,.5,abs(fract(vt.x*6.-abs(vt.y)*.9)-.5));}else if(vk.y>.6)tn*=.7+.42*vt.x;a=vec4(clamp(tn,0.,1.),vk.y,vk.z,1.);b=vec4(n*.5+.5,1.);}',
  });
  const S = R.capabilities.maxTextureSize >= 4096 && !LITE ? 2048 : 1024,
    ms = new THREE.WebGLRenderTarget(S, S, { count: 2, samples: 4 }),
    rt = new THREE.WebGLRenderTarget(S, S, {
      count: 2,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      anisotropy: 4,
    });
  const sc = new THREE.Scene(),
    o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  sc.add(o);
  const cc = new THREE.Color(),
    ca = R.getClearAlpha();
  R.getClearColor(cc);
  R.setClearColor(0, 0);
  // drawn with smooth edges, then copied to a plain picture so the big working copy can go
  R.setRenderTarget(ms);
  R.clear();
  R.render(sc, new THREE.Camera());
  const cp = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: { a: { value: ms.textures[0] }, b: { value: ms.textures[1] } },
        vertexShader: 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:
          'precision highp float;uniform sampler2D a,b;in vec2 v;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;void main(){o0=texture(a,v);o1=texture(b,v);}',
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
      }),
    ),
    sc2 = new THREE.Scene();
  cp.frustumCulled = false;
  sc2.add(cp);
  R.setRenderTarget(rt);
  R.clear();
  R.render(sc2, new THREE.Camera());
  ms.dispose();
  cp.material.dispose();
  R.setRenderTarget(null);
  R.setClearColor(cc, ca);
  g.dispose();
  m.dispose();
  if (globalThis.BAKE)
    BAKE.sprite = [0, 1].map((i) => {
      const a = new Uint8Array(S * S * 4);
      R.readRenderTargetPixels(rt, 0, 0, S, S, a, undefined, i);
      return a;
    });
  rt.textures[0].name = 'leafA';
  return { map: rt.textures[0], nrm: rt.textures[1], rt, tris: P.length / 9 };
}

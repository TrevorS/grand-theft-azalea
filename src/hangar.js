// Loads a plane: its shape, its hinges, its paint and its gauges, all from one file. The 172 and the jet come from the
// FlightGear project (GPL 2), repainted for this game. See planes/README.md.
import * as THREE from 'three';
import { patch, U } from './world.js';
import { RTU } from './rt.js';
import { LITE, letGo } from './lean.js';

const LOADS = {};
export const hangar = (k) => (LOADS[k] ||= load('planes/' + k + '.bin').catch((e) => ((LOADS[k] = null), Promise.reject(e))));

async function load(f) {
  const r = await fetch(f);
  if (!r.ok) throw new Error(f);
  const b = await r.arrayBuffer(),
    n = new DataView(b).getUint32(4, true),
    h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))),
    B = 8 + n,
    tex = {};
  await Promise.all(
    Object.entries(h.tex).map(async ([k, [o, l]]) => {
      const blob = new Blob([new Uint8Array(b, B + o, l)], { type: 'image/webp' }),
        im = await createImageBitmap(blob, { imageOrientation: 'flipY' });
      let s = im;
      // phones get the big sheets at half size
      if (LITE && im.width > 1024) {
        s = document.createElement('canvas');
        s.width = im.width / 2;
        s.height = im.height / 2;
        s.getContext('2d').drawImage(im, 0, 0, s.width, s.height);
        im.close?.();
      }
      const t = new THREE.Texture(s);
      t.flipY = false;
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = LITE ? 4 : 8;
      t.needsUpdate = true;
      // once the graphics card has it, a phone doesn't need a second copy
      if (LITE) letGo(t);
      tex[k] = t;
    }),
  );
  const geo = h.nodes.map((q) =>
    q.m.map((m) => {
      const g = new THREE.BufferGeometry(),
        p = new Int16Array(b, B + m.o[0], m.v * 3),
        P = new Float32Array(m.v * 3),
        q2 = new Int16Array(b, B + m.o[2], m.v * 2),
        V = new Float32Array(m.v * 2);
      for (let i = 0; i < p.length; i++) P[i] = p[i] / h.scale;
      for (let i = 0; i < q2.length; i++) V[i] = q2[i] / 8192;
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, B + m.o[1], m.v * 4), 4, true));
      g.setAttribute('uv', new THREE.BufferAttribute(V, 2));
      g.setAttribute('uv1', g.attributes.uv);
      g.setIndex(new THREE.BufferAttribute(m.b ? new Uint32Array(b, B + m.o[3], m.i) : new Uint16Array(b, B + m.o[3], m.i), 1));
      return [m.t, g];
    }),
  );
  return { nodes: h.nodes, geo, tex };
}

const CAB = /^(cabin|cockpit|yoke|throttle|n_|gearlever|flaplever|scr_)/;
// paint that takes another colour for the other planes in the row, and sun that only comes in through the windows
const FRAG = `uniform vec3 uTr;uniform vec4 uRoof,uHL;uniform vec3 uSB;uniform float uIn,uDirt;varying vec3 vB;`;
function mat(k, D, c) {
  const inside = c.inside,
    col = /^[cm]:/.test(k),
    m = new THREE.MeshStandardMaterial({
      map: col ? null : D.tex[k] || null,
      color: col ? '#' + k.slice(2) : '#ffffff',
      metalness: k[0] === 'm' ? 0.75 : 0,
      roughness: k[0] === 'm' ? 0.28 : inside ? 0.72 : 0.3,
      side: THREE.DoubleSide,
      alphaTest: k.startsWith('g:') ? 0.4 : 0,
      userData: { dyn: 1, k: 'plane' + (inside ? 'i' : 'o') + (col ? 'c' : 't'), rx: !inside },
    });
  return patch(m, (s) => {
    Object.assign(s.uniforms, { uTr: c.trim, uHL: c.hl, uRoof: c.roof, uSB: c.sunB, uIn: c.lit });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vB;uniform mat4 uB2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=(uB2*modelMatrix*vec4(position,1.)).xyz;');
    s.uniforms.uB2 = c.inv;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG);
    if (!inside)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      if(uTr.x>=0.){vec3 q=diffuseColor.rgb;float mx=max(q.r,max(q.g,q.b)),mn=min(q.r,min(q.g,q.b)),k=smoothstep(.12,.4,(mx-mn)/(mx+.01))*step(q.g,q.r)*step(q.g,q.b);diffuseColor.rgb=mix(q,uTr*(mx/.67),k);}
      // the inside of the roof skin is lined, not painted
      if(uHL.w>.5&&!gl_FrontFacing&&vB.y>uHL.y+.12&&abs(vB.z-uHL.z)<2.2&&abs(vB.x)<.95)diffuseColor.rgb=vec3(.13,.115,.09);`,
      );
    else
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
      {float sh=1.;if(uSB.y>.02){vec3 q=vB+uSB*((uRoof.x-vB.y)/uSB.y);float a=uRoof.y;sh=1.-smoothstep(uRoof.z-a,uRoof.z+a,q.z)*(1.-smoothstep(uRoof.w-a,uRoof.w+a,q.z));}else sh=smoothstep(-.05,.02,uSB.y);
      sh*=smoothstep(-.42,-.1,vB.y+.12*max(uSB.z,0.));reflectedLight.directDiffuse*=sh;reflectedLight.directSpecular*=sh;reflectedLight.indirectDiffuse*=.62;reflectedLight.indirectSpecular*=.35;}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uIn;`,
        );
  });
}
// glass: a little sky on it, and in the rain, drops that bend what is behind them and run back with the wind
const GLASS = {
  v: `attribute vec3 aB;varying vec3 vB,vW,vN2;varying vec4 vC;uniform mat4 uB2;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vB=aB;vN2=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;vC=gl_Position;}`,
  f: `varying vec3 vB,vW,vN2;varying vec4 vC;uniform sampler2D tPrev;uniform float uRn,uSp,uTime,uEyeIn,uPrevOn,uRun;uniform vec3 uSunI,uSunD,uEye;
  float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  // each cell holds one drop: it lands, sits, then slides
  vec3 drops(vec2 p,float sz,float run){vec2 g=p/sz;float col=floor(g.x);g.y-=run*(1.+floor(3.*h1(vec2(col,3.))))/sz;vec2 id=floor(g),f=fract(g)-.5;float r=h1(id),t=fract(uTime*(.16+.3*r)+r*7.);f+=(vec2(h1(id+7.),h1(id+13.))-.5)*.36;f.y*=mix(1.,.62,min(1.,uSp));float R=(.08+.17*h1(id+3.))*smoothstep(0.,.05,t)*(1.-smoothstep(.55,1.,t))*step(h1(id+21.),uRn*.5);float d=length(f);float k=R<.004?0.:1.-smoothstep(R*.72,R,d);return vec3(f/max(R,.004)*k,k);}
  void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN2);float fr=pow(1.-abs(dot(N,V)),4.);vec2 u=vC.xy/vC.w*.5+.5;vec3 c=vec3(0.);float a=0.;
  float sp=pow(max(dot(reflect(-V,N),uSunD),0.),240.)+.35*pow(max(dot(reflect(-V,-N),uSunD),0.),240.);
  if(uRn>.01){vec3 e=vB-uEye;vec2 p=vec2(atan(e.x,e.z+.35)*.8,vB.y*1.25);float run=uRun;vec3 d1=drops(p,.021,run),d2=drops(p*1.13+3.1,.0095,0.),d3=drops(p+9.,.046,run);vec3 d=d1+d2*(1.-d1.z)+d3*(1.-max(d1.z,d2.z));
    if(d.z>.02&&uPrevOn>.5){vec3 q=textureLod(tPrev,clamp(u-d.xy*vec2(.03,.045),.002,.998),0.).rgb;c=q*(1.3-.42*smoothstep(-.8,.4,d.y))+vec3(.02,.024,.028)*(.4+uSunI.g*.1)+uSunI*.02*(1.-smoothstep(.2,.75,length(d.xy-vec2(-.4,.45))));a=d.z*.92;}
    float film=uRn*.05;c+=vec3(.5,.55,.6)*film*(1.-a);a=a+film*(1.-a);}
  c+=uSunI*sp*.5;float re=fr*.35*(1.-uEyeIn*.6)+.03;c=c+vec3(.42,.5,.58)*re*(1.-a)*min(1.,uSunI.g*.3+.05);a=a+(re+.02)*(1.-a);gl_FragColor=vec4(c,a);}`,
};
export function build(D, o = {}) {
  const G = new THREE.Group(),
    N = {},
    M = {},
    c = {
      trim: { value: new THREE.Vector3(-1, 0, 0) },
      roof: { value: new THREE.Vector4(...o.roof) },
      sunB: { value: new THREE.Vector3(0, 1, 0) },
      lit: { value: 0 },
      hl: { value: new THREE.Vector4(...(o.eye || [0, 1, 0]), 0) },
      inv: { value: new THREE.Matrix4() },
    },
    inside = [],
    glass = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        ...{
          uRn: { value: 0 },
          uSp: { value: 0 },
          uRun: { value: 0 },
          uEyeIn: { value: 0 },
          uEye: { value: new THREE.Vector3(...(o.eye || [0, 1, 0])) },
          uB2: c.inv,
          uTime: U.uTime,
        },
        ...{ tPrev: RTU.tPrev, uPrevOn: RTU.uPrevOn, uSunI: RTU.uSunI, uSunD: RTU.uSunD },
      },
      vertexShader: GLASS.v,
      fragmentShader: GLASS.f,
    });
  if (o.trim) c.trim.value.set(...new THREE.Color(o.trim).toArray());
  const scr = {};
  D.nodes.forEach((n, i) => {
    const g = new THREE.Group();
    g.position.set(...n.p);
    N[n.n] = g;
    g.userData.ax = n.a && new THREE.Vector3(...n.a);
    (n.u ? N[n.u] : G).add(g);
    c.inside = CAB.test(n.n);
    if (c.inside && !n.u) inside.push(g);
    for (const [t, geo] of D.geo[i]) {
      let m;
      if (t === 'glass') {
        m = glass;
        // where each pane sits in the airplane, for the rain
        const w = new THREE.Vector3(),
          s = geo.attributes.position,
          b = new Float32Array(s.count * 3);
        for (let q = g; q; q = q.parent) w.add(q.position);
        for (let q = 0; q < s.count; q++) b.set([s.getX(q) + w.x, s.getY(q) + w.y, s.getZ(q) + w.z], q * 3);
        geo.setAttribute('aB', new THREE.BufferAttribute(b, 3));
      } else if (/^(gps|pfd|eng)$/.test(t))
        m = scr[t] ||= new THREE.MeshBasicMaterial({
          ...{ color: '#000', side: THREE.DoubleSide, toneMapped: false, fog: false, blending: THREE.CustomBlending },
          ...{
            blendSrc: THREE.OneFactor,
            blendDst: THREE.ZeroFactor,
            blendSrcAlpha: THREE.ZeroFactor,
            blendDstAlpha: THREE.ZeroFactor,
          },
        });
      else {
        const key = t + c.inside;
        m = M[key] ||= mat(t, D, { ...c });
      }
      const q = new THREE.Mesh(geo, m);
      q.castShadow = !c.inside && t !== 'glass';
      q.receiveShadow = !c.inside;
      q.frustumCulled = false;
      if (t === 'glass') q.renderOrder = 7;
      g.add(q);
    }
  });
  return { G, N, c, glass, inside, scr };
}

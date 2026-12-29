// Smoke, dust, sparks, vapour trails, the blur of a propeller, and the hot air behind a jet.
import * as THREE from 'three';
import { U, PU, LITP } from './world.js';
import { RTU } from './rt.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mixA = {
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};
export function puffs(n = 260) {
  const g = new THREE.InstancedBufferGeometry(),
    at = (k) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
      return a;
    },
    A = at('aP'),
    B = at('aC'),
    L = Array.from({ length: n }, () => ({ t: 0 }));
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.instanceCount = n;
  const o = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      ...mixA,
      uniforms: PU({}),
      vertexShader: `attribute vec4 aP,aC;varying vec2 q;varying vec4 vC;varying vec3 vL;varying float vS;${LITP}void main(){q=position.xy;vC=aC;vS=aP.w*7.+aC.r*31.;vec4 v=viewMatrix*vec4(aP.xyz,1.);v.xy+=position.xy*abs(aP.w);vL=aC.a<0.?vec3(1.):lit(aP.xyz,.6);gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec2 q;varying vec4 vC;varying vec3 vL;varying float vS;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
      void main(){float d=length(q);if(d>1.)discard;if(vC.a<0.){float k=pow(1.-d,3.)*-vC.a;gl_FragColor=vec4(vC.rgb*k*9.,k*.3);return;}float w=n(q*2.2+vS)*.6+n(q*5.+vS*1.7)*.4,k=smoothstep(1.,.15,d+w*.55-.2)*vC.a;gl_FragColor=vec4(vC.rgb*vL*(.7+.35*q.y+.2*w)*k,k);}`,
    }),
  );
  o.frustumCulled = false;
  o.renderOrder = 8;
  o.visible = false;
  let next = 0;
  return {
    mesh: o,
    add(p, v, { s = 0.2, gs = 1, a = 0.3, life = 1.5, c = [0.6, 0.6, 0.62], drag = 1.5, up = 0, spark = 0 }) {
      const e = L[next++ % n];
      Object.assign(e, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, s, gs, a, life, t: life, c, drag, up, spark });
    },
    step(dt, wind) {
      let live = 0;
      for (let i = 0; i < n; i++) {
        const e = L[i];
        if (e.t <= 0) {
          if (A.array[i * 4 + 3]) A.array[i * 4 + 3] = B.array[i * 4 + 3] = 0;
          continue;
        }
        live++;
        e.t -= dt;
        const k = Math.exp(-e.drag * dt);
        e.vx = wind[0] + (e.vx - wind[0]) * k;
        e.vz = wind[2] + (e.vz - wind[2]) * k;
        e.vy = e.vy * k + (e.spark ? -9.8 : e.up) * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z += e.vz * dt;
        const f = Math.max(0, e.t / e.life);
        A.setXYZW(i, e.x, e.y, e.z, e.s + e.gs * (e.life - e.t));
        B.setXYZW(
          i,
          e.c[0],
          e.c[1],
          e.c[2],
          (e.spark ? -1 : 1) * e.a * (e.spark ? f : f * Math.min(1, (e.life - e.t) * 14 + 0.25)),
        );
      }
      o.visible = live > 0;
      if (live) A.needsUpdate = B.needsUpdate = true;
    },
  };
}
// a ribbon left behind in the air: wingtip vapour, contrails
export function trail(n, w0, w1, life) {
  const g = new THREE.BufferGeometry(),
    P = new Float32Array(n * 6),
    D = new Float32Array(n * 6),
    K = new Float32Array(n * 6),
    ix = [];
  for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setIndex(ix);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('aD', new THREE.BufferAttribute(D, 3));
  g.setAttribute('aK', new THREE.BufferAttribute(K, 3));
  const o = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        ...mixA,
        uniforms: PU({}),
        vertexShader: `attribute vec3 aD,aK;varying vec2 vK;varying vec3 vL;${LITP}void main(){vK=vec2(aK.x,aK.z);vec3 s=normalize(cross(aD,cameraPosition-position)+vec3(1e-5)),p=position+s*aK.x*aK.y;vL=lit(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: `varying vec2 vK;varying vec3 vL;void main(){float a=(1.-vK.x*vK.x);a*=a*vK.y;gl_FragColor=vec4(vL*vec3(.95,.97,1.)*a,a);}`,
      }),
    ),
    L = [];
  o.frustumCulled = false;
  o.renderOrder = 8;
  let gap = 0;
  return {
    mesh: o,
    step(dt, p, sp, a, step) {
      for (const q of L) q.t -= dt;
      while (L.length && L[L.length - 1].t <= 0) L.pop();
      gap += sp * dt;
      if (gap > step) {
        gap = 0;
        L.unshift({ x: p.x, y: p.y, z: p.z, a, t: life });
        if (L.length > n - 1) L.pop();
      }
      o.visible = L.some((q) => q.a > 0.01);
      if (!o.visible) return;
      for (let i = 0; i < n; i++) {
        const q = i ? L[Math.min(i - 1, L.length - 1)] : { x: p.x, y: p.y, z: p.z, a, t: life },
          r = L[Math.min(i, L.length - 1)] || q,
          f = i > L.length ? 0 : Math.max(0, q.t / life),
          w = w0 + (w1 - w0) * (1 - f);
        for (let s = 0; s < 2; s++) {
          const j = (i * 2 + s) * 3;
          P[j] = q.x;
          P[j + 1] = q.y;
          P[j + 2] = q.z;
          D[j] = q.x - r.x;
          D[j + 1] = q.y - r.y;
          D[j + 2] = q.z - r.z + 1e-4;
          K[j] = s ? 1 : -1;
          K[j + 1] = w;
          K[j + 2] = q.a * f * Math.min(1, i / 3);
        }
      }
      for (const k of ['position', 'aD', 'aK']) g.attributes[k].needsUpdate = true;
    },
  };
}
// blades turning too fast to see: a dark smear with paler tips, and the slow backwards crawl a camera catches
export function propDisc(r) {
  const u = { a: { value: 0 }, b: { value: 0 }, uSunD: RTU.uSunD, uSunI: RTU.uSunI };
  const o = new THREE.Mesh(
    new THREE.CircleGeometry(r, 56),
    new THREE.ShaderMaterial({
      ...mixA,
      uniforms: u,
      vertexShader: `varying vec2 q;varying vec3 vW,vN;void main(){q=position.xy/${r.toFixed(3)};vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*vec3(0.,0.,1.));gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform float a,b;uniform vec3 uSunD,uSunI;varying vec2 q;varying vec3 vW,vN;void main(){float d=length(q);if(d>1.||d<.09)discard;float t=atan(q.y,q.x)+a+d*.35,w=mix(26.,1.6,b),s=pow(abs(cos(t)),w);
      float k=s*mix(.9,.46,b)*smoothstep(1.,.985,d)*smoothstep(.09,.16,d)*(1.15-.45*d);vec3 c=mix(vec3(.018),vec3(.72,.7,.66)*(uSunI*.1+.1),smoothstep(.915,.93,d)*(1.-smoothstep(.975,.985,d)));
      vec3 H=normalize(normalize(cameraPosition-vW)+uSunD);vec2 h=q/max(d,.001);float gl=pow(max(0.,1.-abs(dot(H,normalize(vec3(-h.y,h.x,0.)))-0.)),2.)*pow(abs(dot(H,vN)),50.);gl_FragColor=vec4(c*k+uSunI*gl*.012*b,k);}`,
    }),
  );
  o.renderOrder = 6;
  return {
    mesh: o,
    set(ang, blur) {
      u.a.value = ang;
      u.b.value = blur;
      o.visible = blur > 0.02;
    },
  };
}
// the first stage of a turbofan, seen down the intake
export function fan(r) {
  const u = { a: { value: 0 }, b: { value: 0 }, uSunD: RTU.uSunD, uSunI: RTU.uSunI, uNight: U.uNight };
  const o = new THREE.Mesh(
    new THREE.CircleGeometry(r, 48),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: u,
      vertexShader: `varying vec2 q;varying vec3 vN;void main(){q=position.xy/${r.toFixed(3)};vN=normalize(mat3(modelMatrix)*vec3(0.,0.,1.));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float a,b,uNight;uniform vec3 uSunD,uSunI;varying vec2 q;varying vec3 vN;void main(){float d=length(q),t=atan(q.y,q.x);float n=22.,x=fract((t+a+d*d*.9)*n/6.2831853),bl=smoothstep(0.,.12,x)*smoothstep(1.,.55,x);bl=mix(bl,.5,b*.8);
      vec3 l=uSunI*(.05+.12*max(0.,dot(vN,uSunD)))+vec3(.05)*(1.-uNight)+.01;vec3 c=vec3(.95,.98,1.03)*(.06+bl)*l*(.4+.6*(1.-smoothstep(.5,1.02,d)));if(d<.3){float s=t-a+d*17.;c=vec3(.16,.16,.17)*l*(1.2-d*2.);c=mix(c,vec3(.95)*l*1.2,mix(smoothstep(.55,.75,sin(s)),.24,b*.75)*step(.05,d));}gl_FragColor=vec4(c,0.);}`,
    }),
  );
  return {
    mesh: o,
    set(ang, blur) {
      u.a.value = ang;
      u.b.value = blur;
    },
  };
}
// hot air: whatever is behind it wavers
export function shimmer(len, r0, r1) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 14, 6, true).rotateX(-Math.PI / 2).translate(0, 0, -len / 2),
    u = { k: { value: 0 }, tPrev: RTU.tPrev, uPrevOn: RTU.uPrevOn, uTime: U.uTime, glow: { value: 0 } };
  const o = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      ...mixA,
      side: THREE.FrontSide,
      uniforms: u,
      vertexShader: `varying vec4 vC;varying vec3 vP,vN,vV;void main(){vP=position;vec4 w=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-w.xyz);gl_Position=projectionMatrix*w;vC=gl_Position;}`,
      fragmentShader: `uniform sampler2D tPrev;uniform float k,uTime,uPrevOn,glow;varying vec4 vC;varying vec3 vP,vN,vV;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
      void main(){if(uPrevOn<.5||k<.02)discard;float e=pow(max(0.,dot(vN,vV)),1.4),z=-vP.z/${len.toFixed(1)},f=e*smoothstep(0.,.04,z)*smoothstep(1.,.25,z);vec2 p=vec2(atan(vP.x,vP.y)*2.5,vP.z*1.6+uTime*26.),u=vC.xy/vC.w*.5+.5;vec2 d=vec2(n(p)-.5,n(p+31.)-.5)*.034*f*k/max(1.,vC.w*.08);vec3 c=textureLod(tPrev,clamp(u+d,.002,.998),0.).rgb;float a=.55*min(1.,f*2.)*min(1.,k*2.);gl_FragColor=vec4(c*a+vec3(1.,.42,.12)*glow*pow(max(0.,1.-z*5.),2.)*e*.5,a);}`,
    }),
  );
  o.renderOrder = 9;
  o.frustumCulled = false;
  return {
    mesh: o,
    set(k, glow) {
      u.k.value = k;
      u.glow.value = glow;
      o.visible = k > 0.02;
    },
  };
}
export { V3 };

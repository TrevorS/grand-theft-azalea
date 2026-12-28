// Every light in the street is a light. Lamps, headlights, brake lights, signals, shop windows and lit porches are drawn
// into a plan of the 192 m around you, along with the walls, cars and people that get in the way, and light is spread
// through it with radiance cascades: short rays packed close together, long rays spread apart, each level handing its
// answer to the one below. The cost does not depend on how many lights there are.
import * as THREE from 'three';
import { RTU } from './rt.js';
import { N, DX } from './flow.js';
const { floor, min, max, hypot, sin, cos, round } = Math,
  u = (v) => ({ value: v });
export const M = 256,
  SPAN = M * DX;
// what a surface does with it. Light lies flat in the plan, so it falls off with height above the street
export const GLOW = `vec4 rcA(vec2 w,out vec2 d){vec2 q=(w-uRC.xy)/uRC.z;vec2 e=smoothstep(vec2(0.),vec2(.09),q)*smoothstep(vec2(0.),vec2(.09),1.-q);float k=e.x*e.y*uRC.w;if(k<=0.){d=vec2(0.);return vec4(0.);}q=clamp(q,vec2(.5/${M}.),vec2(1.-.5/${M}.));q.y*=.6666667;vec4 a=textureLod(tRC,vec2(q.x*.5,q.y),0.);d=textureLod(tRC,vec2(q.x*.5+.5,q.y),0.).xy;return vec4(a.rgb*k,k);}
`;
const VS = 'void main(){gl_Position=vec4(position.xy,0.,1.);}';
// walls from the shared window, and the windows in them that are lit
const BASE = `precision highp float;precision highp int;uniform highp sampler2D tT;uniform ivec2 uO;uniform float uK;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
vec3 hue(float h){return h<.5?vec3(1.,.62,.27):h<1.5?vec3(1.,.72,.42):h<2.5?vec3(1.,.5,.2):h<3.5?vec3(.8,.88,1.):h<4.5?vec3(1.,.12,.3):h<5.5?vec3(.1,.85,.8):vec3(.35,.4,1.);}
void main(){ivec2 c=ivec2(gl_FragCoord.xy)+uO;float g=texelFetch(tT,c&(${N - 1}),0).y;o1=vec4(0.);if(g<.5||g>8.){o0=vec4(0.);return;}
float e=fract(min(g,1.9995))*10.,h=floor(e),s=fract(e);float edge=0.;for(int i=0;i<4;i++){ivec2 d=ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0);edge=max(edge,step(texelFetch(tT,(c+d)&(${N - 1}),0).y,.5));}
o0=vec4(hue(h)*s*edge*uK,1.);}`;
// one level: march each direction through its stretch of the street, then ask the level above what lies beyond
const CAS = `precision highp float;precision highp int;precision highp sampler2D;uniform sampler2D tE,tD,tUp;uniform int uI;uniform vec4 uR;layout(location=0) out vec4 o0;
const float M=${M}.;
vec3 em(vec2 p,vec2 r,float l,out float a){vec2 q=p/M;vec4 e=textureLod(tE,q,l);a=clamp(e.a,0.,1.);if(e.r+e.g+e.b<1e-4)return vec3(0.);vec4 d=textureLod(tD,q,l);float L=dot(e.rgb,vec3(1.)),w=clamp(d.z/L,0.,1.);float dl=length(d.xy);float c=dl>1e-5?max(0.,dot(-r,d.xy/dl)):0.;return e.rgb*(1.-w+w*(pow(c,26.)*5.+pow(c,6.)*.35));}
void main(){int sc=1<<uI,K=4*sc;int P=int(M)/sc;ivec2 f=ivec2(gl_FragCoord.xy);ivec2 tl=f/P,c=f-tl*P;float D=float(K*K);int a=tl.y*K+tl.x;vec2 p=(vec2(c)+.5)*float(sc);
float an=(float(a)+.5)/D*6.2831853;vec2 r=vec2(cos(an),sin(an));int n=int(uR.z);float st=(uR.y-uR.x)/uR.z,l=max(0.,log2(st*.9)),T=1.;vec3 s=vec3(0.);
for(int i=0;i<16;i++){if(i>=n)break;float t=uR.x+(float(i)+.5)*st;vec2 q=p+r*t;if(q.x<0.||q.y<0.||q.x>M||q.y>M){o0=vec4(s,0.);return;}float A;vec3 e=em(q,r,l,A);s+=T*e*st*4.5/(4.5+t);T*=pow(1.-A*.995,st);if(T<.01){T=0.;break;}}
if(uR.w>.5&&T>0.){int s2=sc*2,K2=K*2;float P2=M/float(s2);vec2 g=clamp(p/float(s2),vec2(.5),vec2(P2-.5));vec3 m=vec3(0.);for(int i=0;i<4;i++){int b=a*4+i;vec2 tb=vec2(float(b%K2),float(b/K2));m+=textureLod(tUp,(tb*P2+g)/(M*4.),0.).rgb;}s+=T*m*.25;}
o0=vec4(s,T);}`;
// add the directions up: how much light, and which way it mostly comes from
const SUM = `precision highp float;precision highp int;precision highp sampler2D;uniform sampler2D tUp;layout(location=0) out vec4 o0;
void main(){ivec2 f=ivec2(gl_FragCoord.xy);bool dir=f.x>=${M};ivec2 c=dir?f-ivec2(${M},0):f;vec3 s=vec3(0.);vec2 d=vec2(0.);float L=0.;for(int a=0;a<16;a++){vec3 e=texelFetch(tUp,ivec2(a%4,a/4)*${M}+c,0).rgb;float an=(float(a)+.5)/16.*6.2831853,l=dot(e,vec3(.3,.59,.11));s+=e;L+=l;d+=l*vec2(cos(an),sin(an));}o0=dir?vec4(d/max(L,1e-5),0.,1.):vec4(s/16.,1.);}`;

// the lamps of the south side ride along in the bottom of the same picture, because a surface may only look at sixteen
const LMP = `precision highp float;precision highp int;precision highp sampler2D;uniform sampler2D tL;uniform vec3 uW;layout(location=0) out vec4 o0;
void main(){ivec2 f=ivec2(gl_FragCoord.xy)-ivec2(0,${M});int k=f.y*512+f.x;ivec2 c=ivec2(k&255,k>>8);vec4 t=texelFetch(tL,c,0);vec2 m=uW.xy+(vec2(c)+.5)*uW.z/256.;o0=t.x>5e3&&t.w<.01?vec4(900.,0.,900.,0.):vec4(t.x-m.x,t.y,t.z-m.y,t.w);}`;

export function glow({ R, near }) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    sc = new THREE.Scene(),
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const q = new THREE.Mesh(g);
  q.frustumCulled = false;
  sc.add(q);
  const H = THREE.HalfFloatType,
    L = THREE.LinearFilter,
    E = new THREE.WebGLRenderTarget(M, M, {
      count: 2,
      type: H,
      magFilter: L,
      minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: true,
      depthBuffer: false,
    }),
    W = [0, 1].map(() => new THREE.WebGLRenderTarget(M * 4, M * 4, { type: H, minFilter: L, magFilter: L, depthBuffer: false })),
    O = new THREE.WebGLRenderTarget(M * 2, M * 1.5, { type: H, minFilter: L, magFilter: L, depthBuffer: false });
  const mk = (un, f, o = {}) =>
      new THREE.ShaderMaterial({
        uniforms: un,
        glslVersion: THREE.GLSL3,
        vertexShader: VS,
        fragmentShader: f,
        depthTest: false,
        depthWrite: false,
        ...o,
      }),
    X = {
      base: mk({ tT: u(near.t), uO: u(new THREE.Vector2()), uK: u(1) }, BASE),
      cas: mk({ tE: u(E.textures[0]), tD: u(E.textures[1]), tUp: u(null), uI: u(0), uR: u(new THREE.Vector4()) }, CAS),
      sum: mk({ tUp: u(null) }, SUM),
      lmp: mk({ tL: RTU.tLP2, uW: RTU.uLW }, LMP),
    },
    go = (m, t) => {
      q.material = m;
      R.setRenderTarget(t);
      R.render(sc, cam);
    };
  // ---- the lights and the things in the way, as soft marks on the plan
  const MX = 900,
    a = new Float32Array(MX * 4),
    b = new Float32Array(MX * 4),
    c = new Float32Array(MX * 4),
    G = new THREE.InstancedBufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  G.setIndex([0, 1, 2, 0, 2, 3]);
  const at = [a, b, c].map((v, i) => {
    const x = new THREE.InstancedBufferAttribute(v, 4);
    x.setUsage(THREE.DynamicDrawUsage);
    G.setAttribute('abc'[i], x);
    return x;
  });
  const dots = new THREE.Mesh(
      G,
      mk(
        { uC: u(new THREE.Vector2()) },
        `precision highp float;in vec2 vQ;in vec4 vB,vC;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;void main(){float k=1.-smoothstep(.55,1.,vC.w>.5?max(abs(vQ.x),abs(vQ.y)):length(vQ));o0=vec4(vB.rgb*k,vB.a*k);float l=dot(vB.rgb,vec3(1.))*k*vC.z;o1=vec4(vC.xy*l,l,0.);}`,
        {
          vertexShader: `in vec4 a,b,c;uniform vec2 uC;out vec2 vQ;out vec4 vB,vC;void main(){vQ=position.xy;vB=b;vC=c;vec2 p=position.xy*a.zw;if(c.w>.5)p=vec2(p.x*c.y+p.y*c.x,-p.x*c.x+p.y*c.y);vec2 q=((a.xy+p-uC)/${SPAN.toFixed(1)})*2.-1.;gl_Position=vec4(q,0.,1.);}`,
          transparent: true,
          blending: THREE.CustomBlending,
          blendEquation: THREE.AddEquation,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
          blendSrcAlpha: THREE.OneFactor,
          blendDstAlpha: THREE.OneFactor,
        },
      ),
    ),
    ds = new THREE.Scene();
  dots.frustumCulled = false;
  ds.add(dots);
  let n = 0,
    lv = -1,
    x0 = 0,
    z0 = 0;
  const api = {
    O,
    E,
    n: 0,
    // light of radius r, colour, and the way it points if it points
    light(x, z, r, R1, G1, B1, dx = 0, dz = 0, k = 0) {
      if (n >= MX || x < x0 - 2 || z < z0 - 2 || x > x0 + SPAN + 2 || z > z0 + SPAN + 2) return;
      a.set([x, z, r, r], n * 4);
      b.set([R1, G1, B1, 0], n * 4);
      c.set([dx, dz, k, 0], n * 4);
      n++;
    },
    // something in the way: half width, half length, turned to a heading, and how much it blocks
    block(x, z, w, h, yaw, k) {
      if (n >= MX || x < x0 - 4 || z < z0 - 4 || x > x0 + SPAN + 4 || z > z0 + SPAN + 4) return;
      a.set([x, z, w, h], n * 4);
      b.set([0, 0, 0, k], n * 4);
      c.set([sin(yaw), cos(yaw), 0, 1], n * 4);
      n++;
    },
    step(o) {
      if (RTU.tLP2.value && RTU.tLP2.value.version !== lv) {
        lv = RTU.tLP2.value.version;
        const ac = R.autoClear,
          su = R.shadowMap.autoUpdate;
        R.autoClear = R.shadowMap.autoUpdate = false;
        O.viewport.set(0, M, M * 2, M / 2);
        go(X.lmp, O);
        R.setRenderTarget(null);
        R.autoClear = ac;
        R.shadowMap.autoUpdate = su;
      }
      if (!o.on) {
        RTU.uRC.value.w = 0;
        return;
      }
      const ac = R.autoClear,
        su = R.shadowMap.autoUpdate;
      R.autoClear = false;
      R.shadowMap.autoUpdate = false;
      const ox = round(o.x / DX) - M / 2,
        oz = round(o.z / DX) - M / 2;
      x0 = ox * DX;
      z0 = oz * DX;
      n = 0;
      o.fill(api);
      api.n = n;
      G.instanceCount = n;
      for (const v of at) {
        v.clearUpdateRanges();
        v.addUpdateRange(0, n * 4);
        v.needsUpdate = true;
      }
      X.base.uniforms.uO.value.set(ox, oz);
      X.base.uniforms.uK.value = o.windows;
      const gm = [E.textures[0].generateMipmaps, E.textures[1].generateMipmaps];
      E.textures[0].generateMipmaps = E.textures[1].generateMipmaps = false;
      go(X.base, E);
      E.textures[0].generateMipmaps = gm[0];
      E.textures[1].generateMipmaps = gm[1];
      dots.material.uniforms.uC.value.set(x0, z0);
      R.setRenderTarget(E);
      R.render(ds, cam);
      // far to near
      const Z = [
          [0, 2, 3],
          [2, 10, 8],
          [10, 42, 13],
          [42, 170, 16],
        ],
        U = X.cas.uniforms;
      let w = 0;
      for (let i = 3; i >= 0; i--) {
        U.uI.value = i;
        U.uR.value.set(...Z[i], i < 3 ? 1 : 0);
        U.tUp.value = W[1 - w].texture;
        go(X.cas, W[w]);
        w = 1 - w;
      }
      X.sum.uniforms.tUp.value = W[1 - w].texture;
      O.viewport.set(0, 0, M * 2, M);
      go(X.sum, O);
      RTU.tRC.value = O.texture;
      RTU.uRC.value.set(x0, z0, SPAN, o.k);
      RTU.uRG.value = o.y;
      R.setRenderTarget(null);
      R.autoClear = ac;
      R.shadowMap.autoUpdate = su;
    },
  };
  RTU.tRC.value = O.texture;
  return api;
}

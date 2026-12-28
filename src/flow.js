// Water that goes where water goes. A window of the city, 384 m across, moves with you: the ground and the walls are
// laid into a grid of 75 cm cells and the shallow water equations are solved over it on the graphics card, every step.
// The river, the surge and the rain feed it. Cars shove it aside. What you see and what holds your car back is the answer.
import * as THREE from 'three';
const { floor, round, max, min, abs, hypot, sin, cos, exp } = Math,
  u = (v) => ({ value: v });
export const N = 512,
  DX = 0.75,
  SIZE = N * DX;
const wrap = (a) => ((a % N) + N) % N;

// ---- the window itself: how high the ground is in each cell, and whether something solid stands on it
export class Near {
  constructor({ ground, solids, lit }) {
    this.ground = ground;
    this.solids = solids;
    this.lit = lit || (() => 0);
    this.a = new Float32Array(N * N * 2);
    this.t = new THREE.DataTexture(this.a, N, N, THREE.RGFormat, THREE.FloatType);
    this.t.internalFormat = 'RG32F';
    this.t.minFilter = this.t.magFilter = THREE.NearestFilter;
    this.t.wrapS = this.t.wrapT = THREE.RepeatWrapping;
    this.o = [1e9, 1e9];
    this.q = [];
    this.need = 0;
    this.bin = new Map();
    this.ver = 0;
    this.void_(0, 0, N, N);
  }
  get ready() {
    return !this.q.length;
  }
  void_(x0, z0, x1, z1) {
    for (let j = z0; j < z1; j++)
      for (let i = x0; i < x1; i++) {
        const k = (wrap(j) * N + wrap(i)) * 2;
        this.a[k] = 0;
        this.a[k + 1] = 9;
      }
    this.t.needsUpdate = true;
  }
  // what stands in a ten metre square; most squares are asked for many times over
  list(x, z) {
    const k = floor(x / 10) + 9999 * floor(z / 10);
    let l = this.bin.get(k);
    if (!l) {
      if (this.bin.size > 3000) this.bin.clear();
      l = this.solids.near0(x, z).filter((o) => o.b || o.o || (o.k === 't' && o.r > 0.2));
      for (const o of this.solids.fell || [])
        if (abs(o.x - (floor(x / 10) + 0.5) * 10) < 6.5 && abs(o.z - (floor(z / 10) + 0.5) * 10) < 6.5) l.push(o);
      this.bin.set(k, l);
    }
    return l;
  }
  cell(i, j) {
    const x = (i + 0.5) * DX,
      z = (j + 0.5) * DX,
      k = (wrap(j) * N + wrap(i)) * 2;
    let g = this.ground(x, z),
      s = 0;
    for (const o of this.list(x, z)) {
      let hit = 0;
      if (o.o) hit = this.solids.turned(o, x, z, 0.001) ? 1 : 0;
      else if (o.b) hit = x > o.b[0] && x < o.b[2] && z > o.b[1] && z < o.b[3] ? 1 : 0;
      else hit = hypot(x - o.x, z - o.z) < o.r + 0.2 ? 2 : 0;
      if (!hit) continue;
      if (hit === 2) s = max(s, 1);
      else if (o.h - g < 1.1) g = max(g, o.h);
      else s = max(s, 1 + this.lit(o, x, z));
    }
    this.a[k] = Number.isFinite(g) ? g : -12;
    this.a[k + 1] = s;
  }
  // something moved: look at that patch of ground again
  touch(x, z, r) {
    if (this.o[0] > 1e8) return;
    this.bin.clear();
    const a = [floor((x - r) / DX), floor((z - r) / DX), floor((x + r) / DX), floor((z + r) / DX)];
    this.q.push(a);
    this.fresh = 1;
  }
  // slide the window under the camera; new strips are unknown until they are filled in
  step(x, z, budget = 9000) {
    const ox = round(x / DX / 8) * 8 - N / 2,
      oz = round(z / DX / 8) * 8 - N / 2,
      dx = ox - this.o[0],
      dz = oz - this.o[1];
    if (abs(dx) >= N / 2 || abs(dz) >= N / 2) {
      this.o = [ox, oz];
      this.bin.clear();
      this.void_(0, 0, N, N);
      this.q = [];
      // nearest first, so the ground under you is known right away
      const S = 64,
        c = [];
      for (let j = 0; j < N; j += S) for (let i = 0; i < N; i += S) c.push([ox + i, oz + j, ox + i + S, oz + j + S]);
      c.sort(
        (a, b) => hypot(a[0] + 32 - ox - N / 2, a[1] + 32 - oz - N / 2) - hypot(b[0] + 32 - ox - N / 2, b[1] + 32 - oz - N / 2),
      );
      this.q = c;
      this.fresh = 1;
      this.ver++;
    } else if (dx || dz) {
      if (dx) {
        const a = dx > 0 ? this.o[0] + N : ox,
          b = a + abs(dx);
        this.void_(a, oz, b, oz + N);
        this.q.push([a, oz, b, oz + N]);
      }
      if (dz) {
        const a = dz > 0 ? this.o[1] + N : oz,
          b = a + abs(dz);
        this.void_(ox, a, ox + N, b);
        this.q.push([ox, a, ox + N, b]);
      }
      this.o = [ox, oz];
      this.fresh = 1;
      this.ver++;
    }
    if (this.fresh) {
      this.fresh = 0;
      return;
    }
    let done = 0;
    while (this.q.length && done < budget) {
      const r = this.q[0],
        x0 = max(r[0], this.o[0]),
        x1 = min(r[2], this.o[0] + N),
        z1 = min(r[3], this.o[1] + N);
      let j = max(r[1], this.o[1]);
      if (x1 > x0)
        for (; j < z1 && done < budget; j++) {
          for (let i = x0; i < x1; i++) this.cell(i, j);
          done += x1 - x0;
        }
      else j = z1;
      if (j >= z1) this.q.shift();
      else r[1] = j;
    }
    if (done) {
      this.t.needsUpdate = true;
      this.ver++;
    }
  }
}

const VS = 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  HEAD = `precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D tS,tT;uniform ivec2 uO;uniform float uL,uB,uDt,uTm;
const int N=${N};const float DX=${DX};
ivec2 wr(ivec2 c){return (c+N)&(N-1);}
ivec2 rel(ivec2 c){return (c-uO)&(N-1);}
`;
const MOV = 14;
// how much passes between a cell and its neighbours to the east and south: gravity pulls, the bed drags, walls stop it
const FLUX = `${HEAD}uniform vec2 uW;uniform vec4 uMv[${MOV}],uMs[${MOV}];uniform int uMn;layout(location=0) out vec4 o0;
float one(float q,float qa,float qb,vec4 a,vec2 ta,vec4 b,vec2 tb,float w,float push,float pk){
 if(ta.y>.5||tb.y>.5)return 0.;
 float ea=a.x+ta.x,eb=b.x+tb.x,hf=max(ea,eb)-max(ta.x,tb.x);if(hf<.0015)return 0.;
 float hh=min(hf,2.6);q=.92*q+.04*(qa+qb);
 float r=(q-9.81*hh*uDt*(eb-ea)/DX+uDt*w*min(hf,1.))/(1.+9.81*uDt*.0011*abs(q)/pow(hh,2.3333));
 r=mix(r,push*hf,pk);
 float lim=(r>0.?a.x:b.x)*DX/uDt*.24;return clamp(r,-min(lim,hf*7.),min(lim,hf*7.));}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 s=texelFetch(tS,c,0);vec2 t=texelFetch(tT,c,0).xy;ivec2 e=wr(c+ivec2(1,0)),d=wr(c+ivec2(0,1)),R=rel(c);
 vec4 se=texelFetch(tS,e,0),sd=texelFetch(tS,d,0);vec2 te=texelFetch(tT,e,0).xy,td=texelFetch(tT,d,0).xy;
 vec2 p=(vec2(uO+R)+.5)*DX,pv=vec2(0.);float pk=0.;
 for(int i=0;i<MOVN;i++){if(i>=uMn)break;vec2 r=p-uMv[i].xy;float cs=cos(uMv[i].z),sn=sin(uMv[i].z);vec2 l=vec2(r.x*cs-r.y*sn,r.x*sn+r.y*cs);vec2 g=smoothstep(uMs[i].xy+.75,uMs[i].xy-.2,abs(l));float k=g.x*g.y*.8;if(k>pk){pk=k;pv=uMs[i].zw;}}
 float qx=R.x==N-1?0.:one(s.y,texelFetch(tS,wr(c-ivec2(1,0)),0).y,se.y,s,t,se,te,uW.x,pv.x,pk);
 float qz=R.y==N-1?0.:one(s.z,texelFetch(tS,wr(c-ivec2(0,1)),0).z,sd.z,s,t,sd,td,uW.y,pv.y,pk);
 o0=vec4(s.x,qx,qz,s.w);}`.replace(/MOVN/g, MOV);
// what came in less what went out, plus rain, less the drains; and the foam that rides on it
const HGT = `${HEAD}uniform float uRain,uSink,uSw;layout(location=0) out vec4 o0;
void main(){ivec2 c=ivec2(gl_FragCoord.xy),R=rel(c);vec4 s=texelFetch(tS,c,0);vec2 t=texelFetch(tT,c,0).xy;
 if(t.y>8.){o0=vec4(-1.,0.,0.,0.);return;}if(t.y>.5){o0=vec4(0.);return;}
 vec2 p=(vec2(uO+R)+.5)*DX;
 if(s.x<-.5){o0=vec4(uL>uB+.03||t.x<uB-.25?max(0.,uL-t.x):0.,0.,0.,0.);return;}
 float w=R.x==0?0.:texelFetch(tS,wr(c-ivec2(1,0)),0).y,n=R.y==0?0.:texelFetch(tS,wr(c-ivec2(0,1)),0).z;
 float h=max(0.,s.x+uDt/DX*(w-s.y+n-s.z));
 h+=uRain*uDt;h=max(0.,h-(uSink+.008*h)*uDt*(1.-smoothstep(.35,.7,h)));
 // a long swell comes in off the river when it blows
 float sw=uSw*(sin(uTm*.8+p.x*.021-p.y*.034)+.6*sin(uTm*1.27-p.x*.043-p.y*.019));
 if(t.x<uB-.25)h=mix(h,max(0.,uL+sw-t.x),1.-exp(-uDt*2.5));
 bool ed=R.x<2||R.y<2||R.x>N-3||R.y>N-3;if(ed)h=uL>uB+.03?max(0.,uL-t.x):h*.96;
 // foam: where it is fast and shallow, where it piles against something, where it falls
 vec2 v=vec2(w+s.y,n+s.z)*.5/max(h,.05);v=clamp(v,-6.,6.);
 vec2 b=vec2(c)-v*uDt/DX;ivec2 i0=ivec2(floor(b));vec2 f=b-vec2(i0);
 float fo=mix(mix(texelFetch(tS,wr(i0),0).w,texelFetch(tS,wr(i0+ivec2(1,0)),0).w,f.x),mix(texelFetch(tS,wr(i0+ivec2(0,1)),0).w,texelFetch(tS,wr(i0+ivec2(1,1)),0).w,f.x),f.y);
 float sp=length(v),fr=sp/sqrt(9.81*max(h,.04)),cv=abs(w-s.y+n-s.z)/max(h,.08);
 fo=clamp(fo*exp(-uDt*.75)+uDt*(.85*smoothstep(.6,1.4,fr)*smoothstep(.8,2.6,sp)+1.1*smoothstep(.7,2.6,cv)*smoothstep(.5,1.6,sp)),0.,1.);
 o0=vec4(h,s.y,s.z,h<.004?0.:fo);}`;
// the picture of it: a surface that reaches under the kerb instead of climbing it, how deep, which way it runs
const RES = `${HEAD}layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
float eta(ivec2 c,out float w){vec4 s=texelFetch(tS,c,0);vec2 t=texelFetch(tT,c,0).xy;w=(t.y<.5&&s.x>.004)?1.:0.;return s.x+t.x;}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 s=texelFetch(tS,c,0);vec2 t=texelFetch(tT,c,0).xy;float e=0.,k=0.,w;vec2 g=vec2(0.);
 float me=eta(c,w);float mw=w;
 for(int j=-2;j<3;j++)for(int i=-2;i<3;i++){ivec2 q=wr(c+ivec2(i,j));float a=eta(q,w);w*=exp(-float(i*i+j*j)*(mw>.5?.7:.35));e+=a*w;k+=w;}
 float y=k>.001?e/k:(t.y>.5?-60.:t.x-.35);
 float d=t.y>.5?(k>.001?.25:0.):max(0.,s.x);
 float a0=eta(wr(c+ivec2(1,0)),w),x1=w>.5?a0:y,b0=eta(wr(c-ivec2(1,0)),w),x0=w>.5?b0:y,a1=eta(wr(c+ivec2(0,1)),w),z1=w>.5?a1:y,b1=eta(wr(c-ivec2(0,1)),w),z0=w>.5?b1:y;
 g=clamp(vec2(x0-x1,z0-z1)/(2.*DX),-.9,.9);
 float qw=texelFetch(tS,wr(c-ivec2(1,0)),0).y,qn=texelFetch(tS,wr(c-ivec2(0,1)),0).z;vec2 v=clamp(vec2(s.y+qw,s.z+qn)*.5/max(s.x,.06),-6.,6.);
 o0=vec4(y+8.,d,v);o1=vec4(g,s.w,t.y>.5?0.:t.x+8.);}`;

// a coarse copy of the whole window, small enough to bring back to the rest of the game: 6 m squares
const COR = `${HEAD}uniform sampler2D tA;layout(location=0) out vec4 o0;void main(){ivec2 c=ivec2(gl_FragCoord.xy)*8;vec4 b=vec4(-60.,0.,0.,0.);float n=0.;for(int j=0;j<4;j++)for(int i=0;i<4;i++){ivec2 q=c+ivec2(i,j)*2+1;if(texelFetch(tT,q,0).y>.5)continue;vec4 a=texelFetch(tA,q,0);if(a.y>.02){b=n<.5?a:b+a;n+=1.;}}o0=n>.5?b/n:b;}`;

export function flow({ R, near, scene, patch, U, solids }) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    sc = new THREE.Scene(),
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const q = new THREE.Mesh(g);
  q.frustumCulled = false;
  sc.add(q);
  const F = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false },
    S = [0, 1].map(() => new THREE.WebGLRenderTarget(N, N, F)),
    A = new THREE.WebGLRenderTarget(N, N, {
      count: 2,
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      depthBuffer: false,
    });
  const cr = new THREE.WebGLRenderTarget(64, 64, {
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: false,
  });
  const C = {
      tS: u(null),
      tT: u(near.t),
      uO: u(new THREE.Vector2()),
      uL: u(-12),
      uB: u(-12),
      uDt: u(0.016),
      uTm: u(0),
      uW: u(new THREE.Vector2()),
      uRain: u(0),
      uSink: u(0),
      uSw: u(0),
      uMn: u(0),
      uMv: u(Array.from({ length: MOV }, () => new THREE.Vector4())),
      tA: u(null),
      uMs: u(Array.from({ length: MOV }, () => new THREE.Vector4())),
    },
    mk = (f) =>
      new THREE.ShaderMaterial({
        uniforms: C,
        glslVersion: THREE.GLSL3,
        vertexShader: VS,
        fragmentShader: f,
        depthTest: false,
        depthWrite: false,
      }),
    M = { flux: mk(FLUX), hgt: mk(HGT), res: mk(RES), cor: mk(COR) },
    go = (m, t) => {
      q.material = m;
      R.setRenderTarget(t);
      R.render(sc, cam);
    };
  let w = 0,
    clear = 1,
    on = 0,
    idle = 0,
    lastO = [0, 0],
    lvl = -12;
  // what other parts of the game may ask for
  const FL = {
    A,
    S,
    near,
    uFl: U.uFl,
    on: 0,
    at: { x: 1e9, z: 1e9, d: 0, vx: 0, vz: 0, t: -9 },
    t: 0,
  };
  // ---- the surface
  const mesh = (() => {
    const Q = 256,
      g = new THREE.PlaneGeometry(SIZE, SIZE, Q, Q).rotateX(-Math.PI / 2).translate(SIZE / 2, 0, SIZE / 2),
      m = patch(
        Object.assign(new THREE.MeshStandardMaterial({ color: '#4d5142', roughness: 0.09, transparent: true }), {
          userData: { k: 'flow', rx: 1 },
        }),
        (s) => {
          s.uniforms.tFA = { value: A.textures[0] };
          s.uniforms.tFB = { value: A.textures[1] };
          s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vSg;uniform highp sampler2D tFA;')
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>\nvec4 wp=modelMatrix*vec4(position,1.);vec4 fa=textureLod(tFA,wp.xz/${SIZE.toFixed(1)},0.);transformed.y=fa.x-8.;vSg=vec3(wp.x,fa.x-8.,wp.z);`,
            );
          s.fragmentShader = s.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>\nvarying vec3 vSg;uniform float uTime,uRainA;uniform highp sampler2D tFA,tFB;
float sh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y);}
float sr(vec2 p){return sn(p*1.1)*.55+sn(p*2.7+3.7)*.3+sn(p*6.3+9.1)*.15;}
vec3 fl2(vec2 p,vec2 v){float a=fract(uTime*.45),b=fract(a+.5);vec2 q=p-v*(a-.5)*2.2,r=p-v*(b-.5)*2.2+17.3;float k=abs(a*2.-1.),e=.09;float h0=mix(sr(q),sr(r),k),hx=mix(sr(q+vec2(e,0.)),sr(r+vec2(e,0.)),k),hz=mix(sr(q+vec2(0.,e)),sr(r+vec2(0.,e)),k);return vec3(h0,(h0-hx)/e,(h0-hz)/e);}
vec2 drop(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float r=sh(i),t=fract(uTime*(1.1+r)+r*7.);vec2 c=(vec2(sh(i+3.),sh(i+9.))-.5)*.5;vec2 d=f-c;float l=length(d),g=sin((l-t*.5)*46.)*exp(-pow((l-t*.5)*13.,2.))*(1.-t);return d/max(l,.01)*g;}
vec4 gA,gB;vec3 gW;float gFo;`,
            )
            .replace(
              '#include <color_fragment>',
              `vec2 fu=vSg.xz/${SIZE.toFixed(1)};gA=textureLod(tFA,fu,0.);gB=textureLod(tFB,fu,0.);float dp=gA.y;if(dp<.006)discard;
gW=fl2(vSg.xz*.8,gA.zw);float sp=length(gA.zw),dv=distance(vSg,cameraPosition);
gFo=gB.z;float fn=sr(vSg.xz*2.3-gA.zw*uTime*.0);fn=mix(fn,sr(vSg.xz*7.),.4);gFo=smoothstep(.3,1.05,gFo*(.25+1.5*gW.x)*(.45+1.1*fn))*.8;
vec3 mud=mix(vec3(.105,.1,.072),vec3(.062,.068,.052),smoothstep(.2,2.,dp));diffuseColor.rgb=mix(mud,vec3(.34,.325,.285),gFo);
diffuseColor.a=smoothstep(.006,.05,dp)*mix(.42,.96,1.-exp(-dp*4.2));diffuseColor.a=max(diffuseColor.a,gFo*.9*smoothstep(.006,.03,dp));`,
            )
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.07,.7,gFo);')
            .replace(
              '#include <normal_fragment_maps>',
              `{float fd=1.-smoothstep(25.,150.,dv);vec2 n2=gB.xy*1.6+gW.yz*(.035+.05*min(sp,3.))*fd*smoothstep(.01,.12,dp);if(uRainA>.02&&dv<26.)n2+=(drop(vSg.xz*3.1)+drop(vSg.xz*4.3+5.))*.32*uRainA*(1.-smoothstep(14.,26.,dv));normal=normalize((viewMatrix*vec4(normalize(vec3(n2.x,1.,n2.y)),0.)).xyz);}`,
            );
        },
      );
    const o = new THREE.Mesh(g, m);
    o.visible = false;
    o.receiveShadow = true;
    o.frustumCulled = false;
    o.renderOrder = 2;
    o.matrixAutoUpdate = false;
    scene.add(o);
    return o;
  })();
  FL.mesh = mesh;
  // ask the card for the water at one place, and hear back a few frames later without waiting for it
  const buf = new Uint16Array(4),
    HF = THREE.DataUtils.fromHalfFloat,
    gl = R.getContext();
  let pbo = null,
    fence = null,
    asked = null;
  const read = (x, z) => {
    if (fence) {
      if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return;
      gl.deleteSync(fence);
      fence = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, buf);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      FL.at = { ...asked, d: HF(buf[1]), vx: HF(buf[2]), vz: HF(buf[3]), y: HF(buf[0]) - 8 };
    }
    if (!pbo) {
      pbo = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, 8, gl.STREAM_READ);
    } else gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
    gl.readPixels(wrap(floor(x / DX)), wrap(floor(z / DX)), 1, 1, gl.RGBA, gl.HALF_FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    asked = { x, z, t: FL.t };
  };
  // and the coarse copy of all of it, a few times a second
  const cb = new Uint16Array(64 * 64 * 4),
    cq = { d: 0, vx: 0, vz: 0, y: 0 };
  let cp = null,
    cf = null,
    co = null,
    ct = 0,
    cg = 0;
  const survey = () => {
    if (cf) {
      if (gl.getSyncParameter(cf, gl.SYNC_STATUS) !== gl.SIGNALED) return;
      gl.deleteSync(cf);
      cf = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, cp);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, cb);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      co = 1;
      cg = FL.t;
    }
    if (FL.t < ct) return;
    ct = FL.t + 0.12;
    C.tA.value = A.textures[0];
    go(M.cor, cr);
    if (!cp) {
      cp = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, cp);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, 64 * 64 * 8, gl.STREAM_READ);
    } else gl.bindBuffer(gl.PIXEL_PACK_BUFFER, cp);
    gl.readPixels(0, 0, 64, 64, gl.RGBA, gl.HALF_FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    cf = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  };
  // how deep, how fast and how high the water is around here
  FL.q = (x, z) => {
    if (!co || !FL.on || FL.t - cg > 1.5 || !has(x, z)) return null;
    const k = ((wrap(floor(z / DX)) >> 3) * 64 + (wrap(floor(x / DX)) >> 3)) * 4;
    cq.d = HF(cb[k + 1]);
    cq.vx = HF(cb[k + 2]);
    cq.vz = HF(cb[k + 3]);
    cq.y = HF(cb[k]) - 8;
    return cq;
  };
  const has = (x, z) => {
    const a = x / DX - near.o[0],
      b = z / DX - near.o[1];
    return a > 3 && b > 3 && a < N - 3 && b < N - 3;
  };
  // the depth where the player is, if the simulation has an answer that is still good
  FL.depth = (x, z) => (FL.on && FL.t - FL.at.t < 0.7 && hypot(x - FL.at.x, z - FL.at.z) < 6 ? FL.at.d : null);
  FL.has = has;
  // o: level (the sea), base (the river on a calm day), rain, wind, gale, cars, P
  FL.step = (dt, o) => {
    FL.t += dt;
    const want = o.on && (o.level > o.base + 0.03 || o.rain > 0.03 || idle > 0);
    if (o.level > o.base + 0.03 || o.rain > 0.03) idle = 150;
    else idle = max(0, idle - dt);
    if (!want || dt <= 0) {
      if (!want) {
        on = FL.on = 0;
        mesh.visible = false;
        FL.uFl.value.w = 0;
        clear = 1;
      }
      return;
    }
    const ac = R.autoClear,
      su = R.shadowMap.autoUpdate;
    R.autoClear = false;
    R.shadowMap.autoUpdate = false;
    C.uO.value.set(near.o[0], near.o[1]);
    if (clear) {
      // start from what is already standing: nothing, or the sea
      for (const s of S) {
        R.setRenderTarget(s);
        gl.clearBufferfv(gl.COLOR, 0, [-1, 0, 0, 0]);
      }
      clear = 0;
    }
    lvl = o.level;
    C.uL.value = o.level;
    C.uB.value = o.base;
    C.uTm.value += dt;
    C.uRain.value = 0.00055 * o.rain * (1 + 1.2 * o.gale);
    C.uSink.value = 0.00021;
    C.uSw.value = o.level > o.base + 0.03 ? 0.34 * o.gale * min(1, (o.level - o.base) * 0.8) : 0;
    C.uW.value.set(o.wx * 0.09, o.wz * 0.09);
    let n = 0;
    for (const c of o.cars) {
      if (n >= MOV) break;
      const v = hypot(c.vx || 0, c.vz || 0);
      if (v < 0.6 || !has(c.x, c.z)) continue;
      C.uMv.value[n].set(c.x, c.z, c.yaw, v);
      C.uMs.value[n].set(c.w2 || 0.95, c.h || 2.3, c.vx, c.vz);
      n++;
    }
    C.uMn.value = n;
    const k = dt > 0.034 ? 2 : 1;
    C.uDt.value = min(0.04, dt / k);
    for (let i = 0; i < k; i++) {
      C.tS.value = S[w].texture;
      go(M.flux, S[1 - w]);
      C.tS.value = S[1 - w].texture;
      go(M.hgt, S[w]);
    }
    C.tS.value = S[w].texture;
    go(M.res, A);
    if (near.ready || on) {
      read(o.P.x, o.P.z);
      survey();
    }
    R.setRenderTarget(null);
    R.autoClear = ac;
    R.shadowMap.autoUpdate = su;
    if (!near.ready && !on) return;
    on = FL.on = 1;
    mesh.visible = !!o.show;
    mesh.position.set(near.o[0] * DX, 0, near.o[1] * DX);
    mesh.updateMatrix();
    mesh.matrixWorld.copy(mesh.matrix);
    FL.uFl.value.set(near.o[0] * DX, near.o[1] * DX, SIZE, o.show ? 1 : 0);
  };
  FL.reset = () => (clear = 1);
  FL.C = C;
  return FL;
}

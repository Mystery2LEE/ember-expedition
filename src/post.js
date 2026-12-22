// 후처리: 번짐과 색 보정. 비정상 밝기(NaN, 무한대)가 화면 전체로 퍼지지 않게 여기서 막는다
import * as THREE from 'three';
const VS = 'in vec3 position; out vec2 v; void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const HEAD = `precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 px;
bool bad(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u;}
vec3 safe(vec3 c,float m){return vec3(bad(c.r)?0.:clamp(c.r,0.,m),bad(c.g)?0.:clamp(c.g,0.,m),bad(c.b)?0.:clamp(c.b,0.,m));}
`;
const mat = (fs, u, add) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: HEAD + fs, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, ...u }, depthTest: false, depthWrite: false, toneMapped: false, ...(add ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation } : { blending: THREE.NoBlending }) });
const LEVELS = 5, HALF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };

export class Post {
  constructor(r) {
    this.r = r; this.on = true; this.samples = 4; this.w = this.h = 4; this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.m = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(2, 2, HALF));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false;
    // 밝은 점 하나가 깜빡이는 큰 빛이 되지 않도록 어두운 쪽에 무게를 둔 평균을 쓴다
    this.pre = mat(`vec4 s(vec2 d){vec3 c=safe(texture(t,v+d*px).rgb,8.); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.85,1.05,l); return vec4(c,1.)/(1.+l*.5);}
      void main(){vec4 a=s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)); o=vec4(a.rgb/a.a,1.);}`);
    this.down = mat('void main(){o=vec4((texture(t,v).rgb*4.+texture(t,v+px*vec2(1.,1.)).rgb+texture(t,v+px*vec2(-1.,1.)).rgb+texture(t,v+px*vec2(1.,-1.)).rgb+texture(t,v-px).rgb)/8.,1.);}');
    this.up = mat(`uniform float k; void main(){vec3 c=(texture(t,v+px*vec2(-1.,0.)).rgb+texture(t,v+px*vec2(1.,0.)).rgb+texture(t,v+px*vec2(0.,1.)).rgb+texture(t,v+px*vec2(0.,-1.)).rgb)/12.
      +(texture(t,v+px*.5).rgb+texture(t,v-px*.5).rgb+texture(t,v+px*vec2(.5,-.5)).rgb+texture(t,v+px*vec2(-.5,.5)).rgb)/6.; o=vec4(c*k,1.);}`, { k: { value: .8 } }, true);
    this.fin = mat(`#include <tonemapping_pars_fragment>
      #include <colorspace_pars_fragment>
      uniform sampler2D b; uniform float uB,uT,uHurt,uLow,uFade; uniform vec3 uTone; float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uT)*43758.5);}
      void main(){ vec2 c=v-.5; float d=dot(c,c); vec3 k; if(uHurt>.01){vec2 q=c*d*uHurt*.05; k=vec3(texture(t,v+q).r,texture(t,v).g,texture(t,v-q).b);} else k=texture(t,v).rgb;
      k=safe(k,24.)+safe(texture(b,v).rgb,24.)*uB; k=ACESFilmicToneMapping(k); k=sRGBTransferOETF(vec4(k,1.)).rgb;
      float l=dot(k,vec3(.3,.59,.11)); k=mix(vec3(l),k,1.14); k=mix(k*uTone,k,smoothstep(.0,.55,l)); k=(k-.5)*1.05+.505; k*=1.-smoothstep(.16,.62,d)*.62;
      k=mix(k,vec3(.55,.03,.03),smoothstep(.1,.55,d)*(uHurt*.7+uLow*(.35+.12*sin(uT*5.)))); k+=(h(v)-.5)*.018; o=vec4(clamp(k*(1.-uFade),0.,1.),1.); }`,
      { b: { value: null }, uB: { value: .3 }, uT: { value: 0 }, uHurt: { value: 0 }, uLow: { value: 0 }, uFade: { value: 0 }, uTone: { value: new THREE.Color(1, 1, 1) }, toneMappingExposure: { value: 1 } });
    this.uniforms = this.fin.uniforms;
  }
  size(w, h, samples, bloom) {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0); this.on = bloom; if (samples !== this.samples) { this.samples = samples; this.scene.dispose(); this.scene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples }); } else this.scene.setSize(w, h);
    this.m.forEach((t, i) => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
  }
  pass(m, src, dst) { m.uniforms.t.value = src.texture; m.uniforms.px.value.set(1 / src.width, 1 / src.height); this.quad.material = m; this.r.setRenderTarget(dst); this.r.render(this.quad, this.cam); }
  render(scene, cam) {
    const r = this.r, M = this.m; r.setRenderTarget(this.scene); r.clear(); r.render(scene, cam); const ac = r.autoClear; r.autoClear = false;
    if (this.on) { this.pass(this.pre, this.scene, M[0]); for (let i = 1; i < LEVELS; i++) this.pass(this.down, M[i - 1], M[i]); for (let i = LEVELS - 1; i > 0; i--) this.pass(this.up, M[i], M[i - 1]); }
    this.uniforms.b.value = M[0].texture; this.uniforms.uB.value = this.on ? .3 : 0; this.uniforms.toneMappingExposure.value = r.toneMappingExposure; this.pass(this.fin, this.scene, null); r.autoClear = ac;
  }
}

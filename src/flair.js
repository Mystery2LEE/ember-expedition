// 화려한 기술 연출: 빛기둥, 빛의 돔, 솟는 가시, 그리고 기술마다의 고유한 장면
import * as THREE from 'three';
const C = new THREE.Color(), TAU = Math.PI * 2, { sin, cos } = Math, R = (a = 1, b) => b == null ? Math.random() * a : a + Math.random() * (b - a);

const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}';
// 한 종류의 빛 덩어리를 빌려 쓰고 돌려준다
class Pool {
  constructor(scene, geo, mat, step) { Object.assign(this, { scene, geo, mat, step, free: [], live: [] }); }
  add(o) { if (this.live.length > 40) return; const m = this.free.pop() || new THREE.Mesh(this.geo, this.mat()); m.frustumCulled = false; m.renderOrder = 6; const u = m.material.uniforms; u.uC.value.set(o.c); u.uA.value = o.al ?? 1; u.uP.value = 0; u.uS.value = R(50); o.m = m; o.t = 0; this.step(o, 0); this.scene.add(m); this.live.push(o); return o; }
  update(dt) { for (let i = this.live.length - 1; i >= 0; i--) { const o = this.live[i]; o.t += dt; const k = Math.min(1, o.t / o.d); o.m.material.uniforms.uP.value = k; this.step(o, k); if (k >= 1) { o.m.removeFromParent(); this.free.push(o.m); this.live.splice(i, 1); } } }
  clear() { for (const o of this.live) { o.m.removeFromParent(); this.free.push(o.m); } this.live.length = 0; }
}
const mat = (vs, fs, side = THREE.DoubleSide) => () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color() }, uP: { value: 0 }, uA: { value: 1 }, uS: { value: 0 } }, vertexShader: vs, fragmentShader: 'uniform vec3 uC; uniform float uP,uA,uS; ' + NOISE + fs });
// 하늘에서 꽂히는(또는 땅에서 솟는) 빛기둥
const PILLAR = mat('varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  `varying vec2 u; void main(){ float x=abs(u.x*2.-1.),w=mix(1.,.12,uP*uP); float core=smoothstep(w*.32,0.,x),halo=pow(max(0.,1.-x/w),2.); float st=.55+.75*n(vec2(u.x*9.+uS,u.y*2.5-uP*5.)); float a=(halo*.55*st+core)*smoothstep(1.,.35,u.y)*smoothstep(0.,.03,u.y)*smoothstep(0.,.08,uP)*smoothstep(1.,.55,uP)*uA; gl_FragColor=vec4(mix(uC*1.25,vec3(1.3),core*.55),min(a*.8,1.)); }`);
// 부풀며 사라지는 빛의 돔
const DOME = mat('varying vec3 k,w,p; void main(){p=position;k=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);w=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
  `varying vec3 k,w,p; void main(){ float f=pow(clamp(1.-abs(dot(k,w)),0.,1.),2.6); float t=n(p.xz*5.+uS)*.6+n(p.xy*9.-uP*3.)*.4; float a=(f*1.25+.07)*(.45+t)*(1.-uP)*uA; gl_FragColor=vec4(uC*(1.+f*1.4),min(a,1.)); }`, THREE.FrontSide);
// 땅에서 솟았다 스러지는 얼음·바위 가시
class Spikes {
  constructor(scene, max = 72) {
    const g = new THREE.ConeGeometry(.5, 1, 5, 1).translate(0, .5, 0).toNonIndexed(); g.computeVertexNormals(); this.max = max; this.i = 0; this.live = 0; this.d = Array.from({ length: max }, () => ({ t: 9, d: 0 })); this.o = new THREE.Object3D();
    this.m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: 'varying vec3 c; varying float y,l; void main(){ y=position.y; vec3 k=normalize(mat3(instanceMatrix)*normal); l=.5+.5*dot(k,normalize(vec3(-.5,.75,.45))); c=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nc=instanceColor;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 c; varying float y,l; void main(){ gl_FragColor=vec4(c*(.3+l*.95+y*.45),1.); }' }), max);
    this.m.frustumCulled = false; for (let i = 0; i < max; i++) this.m.setColorAt(i, C.set(0xffffff)); scene.add(this.m); this.update(.001, 1);
  }
  add(x, z, s, c, a = 0, tilt = 0, dur = .9, at = 0) { const i = this.i = (this.i + 1) % this.max; Object.assign(this.d[i], { x, z, s, a, tilt, t: -at, d: dur, w: R(.28, .42) }); this.m.setColorAt(i, C.set(c).multiplyScalar(R(.85, 1.2))); this.m.instanceColor.needsUpdate = true; this.live = Math.max(this.live, dur + at + .1); }
  update(dt, force) { if (this.live < 0 && !force) return; this.live -= dt; this.m.visible = this.live >= 0; const o = this.o; for (let i = 0; i < this.max; i++) { const q = this.d[i]; q.t += dt; const on = q.t > 0 && q.t < q.d; if (on) { const up = Math.min(1, q.t / .09), k = (up < 1 ? up * 1.15 : 1) * Math.min(1, (q.d - q.t) / .25); o.position.set(q.x, 0, q.z); o.rotation.set(q.tilt * cos(q.a), 0, -q.tilt * sin(q.a)); o.scale.set(q.s * q.w * (.5 + .5 * k), q.s * k, q.s * q.w * (.5 + .5 * k)); } else o.scale.setScalar(0); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); } this.m.instanceMatrix.needsUpdate = true; }
  clear() { for (const q of this.d) q.t = 9; this.live = 0; }
}
export function flairParts(scene) {
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
  return { pillars: new Pool(scene, quad, PILLAR, (o, k) => { o.m.position.set(o.x, .05, o.z); o.m.rotation.set(-.35, 0, 0); o.m.scale.set(o.w, o.h, 1); }), domes: new Pool(scene, new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI * .55), DOME, (o, k) => { const s = o.r * (o.in ? 1 - .9 * k * k : .25 + .75 * (1 - (1 - k) ** 3)); o.m.position.set(o.x, o.y || 0, o.z); o.m.scale.set(s, s * (o.sq || .8), s); }), spikes: new Spikes(scene) };
}

/* 기술을 쓰는 순간의 장면. f 효과, o 내 몸(움직이면 따라간다), c 행동(x,z,a,tx,tz), S 기술, w(초, 할 일) 미루기 */
const GOLD = 0xffcf60, HOLY = 0xffe6a0, STEEL = 0x9fc4ff, FIRE = 0xff8a30, EMBER = 0xffb050, ICE = 0x8fdcff, VOID = 0xa060ff, VOLT = 0xffe66a, WIND = 0x3fe08a, SHADE = 0x2fb888, POISON = 0x8af060;
const ahead = (o, c, d) => [o.x + sin(c.a) * d, o.z + cos(c.a) * d];
// 몸을 감고 도는 빛줄기
const coil = (f, o, w, T, r, col, n = 2) => { for (let t = 0; t < T; t += .035) w(t, () => { for (let q = 0; q < n; q++) { const a = t * 15 + q / n * TAU, k = t / T; f.mote(o.x + sin(a) * r, .2 + 2.4 * k, o.z + cos(a) * r, 0, 1, 0, .32, .26, col); } }); };
// 칼바람이 여러 겹으로 스친다
const arcs = (f, o, w, c, r, col, n, gap = .06, arc = 1.4) => { for (let q = 0; q < n; q++) w(q * gap, () => f.sweep(o.x, o.z, c.a + (q % 2 ? .25 : -.25), r + q * .45, arc, q % 2 ? 0xffffff : col, q % 2 ? 1 : -1, .8 + q * .35, .24, 1.1, (q % 2 ? 1 : -1) * .3)); };
const lineSpikes = (f, c, L, s, col, wide = .5) => { for (let i = 1.4; i < L; i += .85) { const X = c.x + sin(c.a) * i + R(-wide, wide), Z = c.z + cos(c.a) * i + R(-wide, wide); f.spike(X, Z, s * R(.7, 1.25), col, R(TAU), R(.1, .5), .75, i * .012); } };
const ringSpikes = (f, x, z, r, n, s, col, tilt = .5) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + R(-.1, .1); f.spike(x + sin(a) * r, z + cos(a) * r, s * R(.75, 1.25), col, a, tilt, .9, R(.06)); } };

export const FLAIR = {
  K1(f, o, c, w) { f.dome(c.x, c.z, 2.6, STEEL, .3); for (let t = 0; t < .36; t += .045) w(t, () => { const [X, Z] = ahead(o, c, 1); f.sweep(X, Z, c.a, 1.9, 1.2, STEEL, 1, 1, .2, .9, 0); f.streak(X, 1, Z, 4, STEEL, 13, c.a + Math.PI); }); w(.34, () => { const [X, Z] = ahead(o, c, 1.2); f.star(X, Z, 3.4, HOLY, .3); f.dome(X, Z, 3.2, STEEL, .35); f.crack(X, Z, 2.6, 0xffc060, 1); }); },
  K2(f, o, c, w) { w(.12, () => { const [X, Z] = ahead(o, c, 1); f.star(X, Z, 2, STEEL, .22); f.streak(X, 1.1, Z, 12, STEEL, 16, c.a); }); },
  K3(f, o, c, w) { coil(f, o, w, .2, 1.1, GOLD); w(.24, () => { lineSpikes(f, c, 12, 1.7, 0xc89a68, .6); for (let i = 2; i < 12; i += 3) f.crack(c.x + sin(c.a) * i, c.z + cos(c.a) * i, 2.1, 0xffb040, 1.5); f.pillar(...ahead(o, c, 2), 1.8, 5, GOLD, .35); }); },
  K4(f, o, c, w) { w(.14, () => { const [X, Z] = ahead(o, c, 2.2); f.star(X, Z, 4, HOLY, .28); f.dome(X, Z, 3, STEEL, .35); f.streak(X, 1, Z, 18, HOLY, 17, c.a); }); },
  K5(f, o, c, w) { w(.2, () => { f.pillar(o.x, o.z, 3.4, 7, STEEL, .6); f.dome(o.x, o.z, 6.4, STEEL, .55); w(.12, () => f.dome(o.x, o.z, 5, HOLY, .5, .6)); f.rise(o.x, o.z, 5, 26, STEEL); }); },
  K6(f, o, c, w) { w(.2, () => { f.pillar(c.x, c.z, 4.5, 8, HOLY, .8); f.dome(c.x, c.z, 5.4, HOLY, .6); f.rise(c.x, c.z, 5, 30, GOLD); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; w(.08 * i, () => f.pillar(c.x + sin(a) * 4.6, c.z + cos(a) * 4.6, .8, 4, GOLD, .7)); } }); },
  K7(f, o, c, w) { w(.16, () => { for (let q = 0; q < 3; q++) w(q * .05, () => f.sweep(o.x, o.z, c.a + q * 2.1, 3.6 + q * .7, 3.1, STEEL, 1, .8 + q * .4, .26, .55, 0)); f.star(o.x, o.z, 4.5, STEEL, .3); f.dome(o.x, o.z, 4, STEEL, .3, .7); }); },
  K8(f, o, c, w) { for (let t = 0; t < 1.9; t += .24) w(t, () => { f.dome(o.x, o.z, 2.2 + t * 1.2, GOLD, .3, .3 + t * .25, 1); f.gather(o.x, o.z, 3.4, 5, GOLD); }); w(2, () => { f.star(o.x, o.z, 7, HOLY, .4); f.pillar(o.x, o.z, 4, 8, GOLD, .5); f.dome(o.x, o.z, 5.8, GOLD, .45); f.crack(o.x, o.z, 5, 0xffb040, 1.8); f.streak(o.x, 1, o.z, 34, HOLY, 19); }); },
  K9(f, o, c, w) { f.rune(c.tx, c.tz, 6, HOLY, 1.8); w(.3, () => f.pillar(c.tx, c.tz, 7, 11, HOLY, 1.1, .5)); coil(f, o, w, .5, 1.2, HOLY); },
  KA(f, o, c, w) { coil(f, o, w, .4, 1.3, HOLY, 3); f.gather(o.x, o.z, 4, 20, HOLY); w(.4, () => { f.pillar(o.x, o.z, 3, 8, HOLY, 1.4, .7); f.dome(o.x, o.z, 3, HOLY, .5); }); },
  KB(f, o, c, w) { w(.4, () => { f.pillar(o.x, o.z, 6, 11, HOLY, 1); f.dome(o.x, o.z, 9, HOLY, .7); f.crack(o.x, o.z, 6, 0xffc850, 2); f.star(o.x, o.z, 7, HOLY, .35); f.rise(o.x, o.z, 8, 50, GOLD); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; w(.05 * i, () => f.pillar(o.x + sin(a) * 6, o.z + cos(a) * 6, 1, 5, GOLD, .7)); } }); },

  B1(f, o, c, w) { f.streak(c.x, .3, c.z, 10, EMBER, 9); w(.42, () => { f.crack(c.tx, c.tz, 4.6, 0xff9a30, 2.2); ringSpikes(f, c.tx, c.tz, 3.2, 12, 1.5, 0xa88a70); f.dome(c.tx, c.tz, 4.4, EMBER, .35); f.star(c.tx, c.tz, 5.5, EMBER, .3); f.streak(c.tx, .5, c.tz, 24, EMBER, 17); }); },
  B2(f, o, c, w) { w(.14, () => { arcs(f, o, w, c, 2.6, EMBER, 2); f.streak(...[o.x, 1.1, o.z], 10, EMBER, 15, c.a); }); },
  B3(f, o, c, w) { w(.3, () => { for (const q of [-.4, 0, .4]) lineSpikes(f, { ...c, a: c.a + q }, 11, 1.5, 0xb0805c, .35); f.crack(c.x + sin(c.a) * 2, c.z + cos(c.a) * 2, 4, 0xff9a30, 2); f.star(...ahead(o, c, 1.5), 4.5, EMBER, .3); f.streak(o.x, .5, o.z, 22, EMBER, 16, c.a); }); },
  B4(f, o, c, w) { for (let t = 0; t < .38; t += .04) w(t, () => { const [X, Z] = ahead(o, c, 1.1); f.fire(X, .4, Z, 3, .9, 2); f.sweep(X, Z, c.a, 2.1, 1.1, EMBER, t * 25 % 2 | 0 ? 1 : -1, 1, .22, 1, 0); f.streak(o.x, .6, o.z, 4, EMBER, 12, c.a + Math.PI); }); w(.4, () => { const [X, Z] = ahead(o, c, 1.4); f.star(X, Z, 4.4, EMBER, .3); f.dome(X, Z, 3.4, EMBER, .32); f.crack(X, Z, 3, 0xff9a30, 1.4); }); },
  B5(f, o, c, w) { for (let t = .05; t < 2.35; t += .09) w(t, () => { const a = t * 17; f.sweep(o.x, o.z, a, 4.1 + sin(t * 9) * .4, 2.3, (t * 11 | 0) % 3 ? EMBER : 0xffffff, 1, .5 + (t * 11 | 0) % 3 * .5, .2, .8, .12 * sin(a)); for (let q = 0; q < 2; q++) { const b = a + q * Math.PI, X = o.x + sin(b) * 3.7, Z = o.z + cos(b) * 3.7; f.mote(X, .4 + R(1.4), Z, cos(b) * 9, 1.5, -sin(b) * 9, .35, .22, EMBER, 0); } }); },
  B6(f, o, c, w) { w(.2, () => { for (let q = 0; q < 3; q++) w(q * .1, () => { f.dome(o.x, o.z, 4 + q * 1.7, EMBER, .4, .9 - q * .2); }); f.star(o.x, o.z, 6.5, EMBER, .35); f.streak(o.x, 1.6, o.z, 26, EMBER, 18); }); },
  B7(f, o, c, w) { coil(f, o, w, .5, 1.3, FIRE, 3); w(.12, () => { f.pillar(o.x, o.z, 3, 7, FIRE, .7); f.dome(o.x, o.z, 3.6, FIRE, .4); f.rise(o.x, o.z, 2.4, 24, FIRE); }); },
  B8(f, o, c, w) { for (let q = 0; q < 4; q++) w(.2 + q * .22, () => { const r = 3 + q * 1.5; ringSpikes(f, c.x, c.z, r - .5, 9 + q * 3, 1.1 + q * .12, 0xa88a70, .55); if (!q) f.crack(c.x, c.z, 5.5, 0xff9a30, 2.4); f.dome(c.x, c.z, r, EMBER, .3, .5); }); },
  B9(f, o, c, w) { f.gather(o.x, o.z, 4, 24, FIRE); w(.3, () => { f.pillar(o.x, o.z, 5, 10, FIRE, 1); f.dome(o.x, o.z, 5.5, FIRE, .5); f.star(o.x, o.z, 8, EMBER, .4); f.crack(o.x, o.z, 5, 0xff7a20, 2.6); f.streak(o.x, 1, o.z, 40, FIRE, 19); }); coil(f, o, w, .9, 1.4, FIRE, 3); },
  BA(f, o, c, w) { f.gather(o.x, o.z, 4, 24, FIRE); w(.42, () => { lineSpikes(f, c, 22, 2.1, 0xc06a38, .9); f.star(...ahead(o, c, 2), 7, EMBER, .35); f.pillar(...ahead(o, c, 2), 3, 8, FIRE, .5); for (let i = 3; i < 22; i += 4) f.crack(c.x + sin(c.a) * i, c.z + cos(c.a) * i, 3, 0xff7a20, 2.2); }); },
  BB(f, o, c, w) { f.rune(o.x, o.z, 5, EMBER, 1.6); w(.3, () => { f.pillar(o.x, o.z, 4, 9, EMBER, .9, .7); f.dome(o.x, o.z, 5, EMBER, .5); }); coil(f, o, w, .6, 1.4, EMBER, 3); },

  M1(f, o, c, w) { f.gather(...ahead(o, c, .9), 1.6, 10, FIRE, 1.2); w(.16, () => { const [X, Z] = ahead(o, c, 1); f.star(X, Z, 2.2, FIRE, .2); f.streak(X, 1.1, Z, 12, FIRE, 13, c.a); }); },
  M2(f, o, c, w) { f.gather(...ahead(o, c, .9), 1.8, 10, VOLT, 1.2); w(.14, () => { f.star(...ahead(o, c, 1), 3.4, VOLT, .22); for (let q = 0; q < 3; q++) w(q * .05, () => { for (let i = 3; i < 15; i += 4) { const X = c.x + sin(c.a) * i, Z = c.z + cos(c.a) * i; f.bolt(X, Z, X + R(-2.2, 2.2), Z + R(-2.2, 2.2), VOLT); } }); }); },
  M3(f, o, c, w) { w(.12, () => { const [X, Z] = ahead(o, c, 1); f.star(X, Z, 2.8, ICE, .24); f.streak(X, 1, Z, 20, ICE, 17, c.a); f.chill(X, Z, 1.4, 6); }); },
  M4(f, o, c, w) { f.gather(...ahead(o, c, 1), 2.4, 16, VOID, 1.2); w(.14, () => { f.dome(...ahead(o, c, 1), 2, VOID, .4); f.star(...ahead(o, c, 1), 3, VOID, .25); }); },
  M5(f, o, c, w) { w(.2, () => { for (let r = 1.8; r < 6.2; r += 1.4) w((r - 1.8) * .035, () => ringSpikes(f, c.x, c.z, r, 4 + r * 3 | 0, .7 + r * .22, 0x9fe2ff, .45)); f.dome(o.x, o.z, 6.2, ICE, .5); f.star(o.x, o.z, 7, ICE, .35); f.chill(o.x, o.z, 5, 16); }); },
  M6(f, o, c, w) { f.dome(c.x, c.z, 3.4, VOID, .16, 1, 1); f.pillar(c.tx, c.tz, 1.8, 6, VOID, .45); f.star(c.tx, c.tz, 3, VOID, .3); w(.12, () => { f.star(c.x, c.z, 6, VOID, .35); f.dome(c.x, c.z, 4.4, VOID, .45); f.streak(c.x, 1, c.z, 26, VOID, 17); }); },
  M7(f, o, c, w) { w(.25, () => { f.pillar(c.tx, c.tz, 6, 8, FIRE, .6); f.dome(c.tx, c.tz, 4.6, FIRE, .45); f.crack(c.tx, c.tz, 4, 0xff7a20, 4.5); f.star(c.tx, c.tz, 6, FIRE, .3); }); for (let t = .4; t < 5; t += .3) w(t, () => { const a = R(TAU), d = R(3.4); f.fire(c.tx + sin(a) * d, .2, c.tz + cos(a) * d, 7, 1.2, 1); }); },
  M8(f, o, c, w) { for (let t = .2; t < 1.9; t += .16) w(t, () => { f.dome(c.tx, c.tz, 5, VOID, .3, .35 + t * .3, 1); f.gather(c.tx, c.tz, 5, 9, VOID); }); w(2, () => { f.star(c.tx, c.tz, 7, VOID, .4); f.pillar(c.tx, c.tz, 4, 9, VOID, .5); f.dome(c.tx, c.tz, 5.2, VOID, .45); f.streak(c.tx, 1, c.tz, 34, VOID, 19); }); },
  M9(f, o, c, w) { f.rune(c.tx, c.tz, 6.5, EMBER, 2.4); coil(f, o, w, .6, 1.2, FIRE, 3); w(.3, () => f.pillar(o.x, o.z, 2.4, 9, FIRE, .7)); },
  MA(f, o, c, w) { w(.4, () => { f.dome(o.x, o.z, 8, ICE, .6); f.star(o.x, o.z, 9, ICE, .4); ringSpikes(f, o.x, o.z, 5.5, 20, 1.9, 0x9fe2ff, .5); }); for (let t = .4; t < 5.3; t += .07) w(t, () => { const a = t * 5, r = 3 + (t * 7 % 4); for (let q = 0; q < 2; q++) { const b = a + q * Math.PI; f.mote(o.x + sin(b) * r, .4 + R(2.4), o.z + cos(b) * r, cos(b) * 13, .3, -sin(b) * 13, .4, .2, ICE, 0); } if (R() < .3) f.chill(o.x + sin(a) * r, o.z + cos(a) * r, .5, 1); }); w(5.5, () => { ringSpikes(f, o.x, o.z, 4, 14, 1.6, 0x9fe2ff); ringSpikes(f, o.x, o.z, 7, 22, 2, 0x9fe2ff); }); },
  MB(f, o, c, w) { f.rune(o.x, o.z, 5, VOLT, 3.2); coil(f, o, w, .7, 1.2, VOLT, 3); for (let t = .3; t < 3.2; t += .22) w(t, () => { const a = R(TAU); f.bolt(o.x, o.z, o.x + sin(a) * 2.6, o.z + cos(a) * 2.6, VOLT); }); w(.35, () => f.pillar(o.x, o.z, 3, 10, VOLT, .6)); },

  R1(f, o, c, w) { w(.09, () => { const [X, Z] = ahead(o, c, .7); f.sweep(o.x, o.z, c.a, 2.7, 1.2, WIND, 1, 1.1, .2, 1.1, 0); f.streak(X, 1, Z, 18, WIND, 18, c.a); f.star(X, Z, 2, WIND, .18); }); },
  R2(f, o, c, w) { const d = Math.max(1.5, Math.hypot(c.tx - c.x, c.tz - c.z)); w(.12 + Math.min(.8, d / 20), () => { f.dome(c.tx, c.tz, 3.6, POISON, .5); f.star(c.tx, c.tz, 4, POISON, .3); f.rise(c.tx, c.tz, 3, 26, POISON); }); for (let t = 1; t < 4.4; t += .4) w(t, () => f.rise(c.tx, c.tz, 3, 5, POISON)); },
  R3(f, o, c, w) { w(.08, () => { arcs(f, o, w, c, 2.4, WIND, 3, .05); f.streak(o.x, 1, o.z, 14, WIND, 17, c.a); }); },
  R4(f, o, c, w) { for (let t = 0; t < .28; t += .035) w(t, () => { f.sweep(o.x, o.z, c.a, 2.2, 1, t * 28 % 2 | 0 ? 0xb8ffd8 : WIND, t * 28 % 2 | 0 ? 1 : -1, 1, .2, 1, .2); f.ghost(o, SHADE); }); w(.1, () => f.beam(c.x, c.z, c.x + sin(c.a) * 6.4, c.z + cos(c.a) * 6.4, .8, WIND, .28, 1)); },
  R5(f, o, c, w) { f.star(c.x, c.z, 2.6, SHADE, .25); for (let q = 0; q < 5; q++) w(.05 + q * .035, () => { const k = (q + .5) / 5, X = c.x + (c.tx - c.x) * k, Z = c.z + (c.tz - c.z) * k; f.sweep(X, Z, c.a + (q % 2 ? 1.3 : -1.3), 2.2, 1.3, q % 2 ? 0xb8ffd8 : WIND, q % 2 ? 1 : -1, 1.1, .24, 1.1, .3); }); w(.1, () => { f.star(c.tx, c.tz, 3.6, WIND, .28); f.streak(c.tx, 1, c.tz, 18, WIND, 15); }); },
  R6(f, o, c, w) { w(.1, () => { f.dome(c.x, c.z, 4.6, 0xb8c8c0, .5, .7); f.smoke(c.x, .6, c.z, 14, 0x64706a, 2, { v: 6, al: .5 }); f.rise(c.x, c.z, 4, 14, SHADE); }); },
  R7(f, o, c, w) { coil(f, o, w, .3, 1, VOID); f.star(o.x, o.z, 3, VOID, .25); },
  R8(f, o, c, w) { for (let q = 0; q < 8; q++) w(.08 + q * .055, () => f.sweep(o.x, o.z, c.a + q * 1.7, 3.2 + q * .22, 2.4, q % 2 ? 0xb8ffd8 : WIND, 1, .7 + q % 3 * .45, .24, 1, 0)); w(.1, () => { f.dome(o.x, o.z, 4, WIND, .35, .6); f.streak(o.x, 1, o.z, 28, WIND, 18); }); },
  R9(f, o, c, w) { f.star(o.x, o.z, 6, WIND, .35); f.dome(o.x, o.z, 8, SHADE, .5); for (let t = .05; t < 2; t += .075) w(t, () => { const a = R(TAU), d = R(1, 6), X = o.x + sin(a) * d, Z = o.z + cos(a) * d; f.sweep(X, Z, R(TAU), R(1.8, 3.2), R(.8, 1.8), R() < .4 ? 0xb8ffd8 : WIND, R() < .5 ? 1 : -1, R(.6, 1.8), .2, 1.1, R(-.5, .5)); f.beam(o.x + sin(a + 2) * d, o.z + cos(a + 2) * d, X, Z, .13, WIND, .16, R(.6, 1.8)); }); },
  RA(f, o, c, w) { f.rune(c.tx, c.tz, 6, WIND, 2.8); w(.3, () => f.pillar(c.tx, c.tz, 8, 11, WIND, 2.4, .35)); },
  RB(f, o, c, w) { f.dome(o.x, o.z, 11, 0xc8b8ff, .7); f.rune(o.x, o.z, 10.5, 0xb8a8ff, 3.1); f.star(o.x, o.z, 6, 0xb8a0ff, .3); for (let t = .2; t < 2.9; t += .1) w(t, () => { const a = R(TAU), d = R(2, 10); f.mote(o.x + sin(a) * d, R(.4, 2.6), o.z + cos(a) * d, 0, 0, 0, .7, .13, 0xd8ccff); }); w(3, () => { f.star(o.x, o.z, 9, WIND, .35); f.dome(o.x, o.z, 11, WIND, .4); for (let q = 0; q < 6; q++) w(q * .04, () => f.sweep(o.x, o.z, q * 1.05, 4 + q * 1.3, 2.2, q % 2 ? 0xffffff : WIND, q % 2 ? 1 : -1,   .7 + q * .2, .24, .8, 0)); }); },
};

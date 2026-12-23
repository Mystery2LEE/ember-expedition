// 문. 열리면 문틀 안쪽이 빛으로 차고 바닥에 빛이 번진다. 보스에게 가는 문은 보스마다 모습이 다르다
import * as THREE from 'three';
import { Clay } from './bosses.js';
const { sin, cos, PI, max } = Math;

// 문틀 안쪽 모양. x: 반 너비, y: 높이. 모서리는 둥글다
const archGeo = (x, y) => { const s = new THREE.Shape(), k = y - x; s.moveTo(-x, 0); s.lineTo(-x, k); s.absarc(0, k, x, PI, 0, true); s.lineTo(x, 0); s.closePath(); return new THREE.ShapeGeometry(s, 14); };
const GEOS = {}; let split;
// 벽과 나무 문짝이 한 모양으로 붙어 있는 모델을 둘로 나눈다. 문이 열리면 문짝을 치운다. 문짝 조각은 가운데(|x| <= 1.01)에만 있다
export function doorParts(geo) { if (split) return split; const P = geo.attributes.position, I = geo.index, par = Array.from({ length: P.count }, (_, i) => i), f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, seen = new Map(); for (let i = 0; i < P.count; i++) { const k = P.getX(i).toFixed(3) + P.getY(i).toFixed(3) + P.getZ(i).toFixed(3); if (seen.has(k)) par[f(i)] = f(seen.get(k)); else seen.set(k, i); }
  for (let i = 0; i < I.count; i += 3) { par[f(I.getX(i))] = f(I.getX(i + 1)); par[f(I.getX(i + 1))] = f(I.getX(i + 2)); } const far = new Map(); for (let i = 0; i < P.count; i++) { const r = f(i); far.set(r, max(far.get(r) || 0, Math.abs(P.getX(i)))); } const L = [[], []]; for (let i = 0; i < I.count; i += 3) L[far.get(f(I.getX(i))) <= 1.01 ? 1 : 0].push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); return split = L.map(ix => { const g = geo.clone(); g.setIndex(ix); return g; }); }
// 뒤를 가리는 보통 섞기로 그린다. 더하기로 그리면 뒤가 비치고 번쩍인다
const veilMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uO: { value: 0 }, uS: { value: new THREE.Vector2(1, 2.7) }, uC: { value: new THREE.Color(1, .6, .2) } },
  vertexShader: 'varying vec2 v; void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 v; uniform float uT,uO; uniform vec2 uS; uniform vec3 uC;
void main(){ float k=uS.y-uS.x; float d=v.y>k?uS.x-length(vec2(v.x,v.y-k)):uS.x-abs(v.x);
 float w=sin(v.y*2.6-uT*1.5+sin(v.x*2.2+uT*.8)*1.1)*.5+.5; float rim=1.-smoothstep(0.,.42,d); float up=1.-smoothstep(0.,uS.y,v.y)*.55;
 vec3 c=mix(uC*.13,uC*.62,w*.55*up+.12)+uC*rim*.6; gl_FragColor=vec4(c,uO*smoothstep(0.,.03,d)); }` });
// 문 앞 바닥으로 번지는 빛. 문에서 멀어질수록 옅고 넓다
const spillMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, blending: THREE.AdditiveBlending, uniforms: { uO: { value: 0 }, uC: { value: new THREE.Color() } },
  vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 v; uniform float uO; uniform vec3 uC; void main(){ float y=v.y, x=abs(v.x*2.-1.); float w=mix(.86,.36,y); float a=(1.-smoothstep(w*.35,w,x))*y*y*smoothstep(0.,.25,y); gl_FragColor=vec4(uC,a*uO); }' });
const FLOOR = new THREE.PlaneGeometry(6, 4.2).rotateX(-PI / 2); FLOOR.userData.keep = 1;

// 문 하나의 빛. set(색, 밝기) 로 켜고 tick 으로 흐른다
export class Portal {
  constructor(grave) { const x = grave ? 1.62 : 1.1, y = grave ? 3.86 : 2.86, /* 문틀보다 조금 크게 만들어 가장자리를 벽 속에 묻는다. 그래야 틈이 없다 */ k = grave ? 'g' : 'w'; this.veil = new THREE.Mesh(GEOS[k] ||= archGeo(x, y), veilMat()); this.veil.material.uniforms.uS.value.set(x, y); this.veil.position.set(0, .06, grave ? .16 : .19); this.veil.renderOrder = 3; this.spill = new THREE.Mesh(FLOOR, spillMat()); this.spill.position.set(0, .125, 2.62); this.spill.renderOrder = 2; }
  color(c) { this.veil.material.uniforms.uC.value.set(c); this.spill.material.uniforms.uC.value.set(c); }
  tick(t, open, near) { const v = this.veil.material.uniforms, s = this.spill.material.uniforms; v.uT.value = t; v.uO.value += (open - v.uO.value) * .08; s.uO.value += (open * (near ? .62 : .34) - s.uO.value) * .08; this.veil.visible = this.spill.visible = v.uO.value > .01; if (this.leaf) this.leaf.visible = !open; if (open && v.uO.value < .5) v.uO.value = .5; }
  dispose() { this.veil.material.dispose(); this.spill.material.dispose(); }
}

/* ───── 보스의 문. 빛나는 조각(glow)은 문이 열리면 살아난다 ───── */
export const GATEC = ['#ffb45a', '#c08bff', '#ff7a86', '#8fdcff', '#ff7a3d'];
const both = f => { f(-1); f(1); };
const BUILD = [
  // 묘지기: 비석을 쌓아 올린 문, 꼭대기에 돌 주먹
  c => { const S = 0x7d8496, D = 0x596073; both(s => { c.stone(S, [s * 1.62, .95, .62], .95, 1.5, [0, 0, s * -.07]); c.stone(D, [s * 2.12, .7, .9], .8, 1.05, [-.12, s * .3, s * -.22]); c.stone(D, [s * 1.7, 2.5, .6], .8, 1.1, [0, 0, s * .12]); c.stone(S, [s * 1.35, 3.6, .62], .8, 1, [0, 0, s * .42]); c.box(0xffb45a, [s * 1.62, 1.35, .74], [.34, .07, .06], [0, 0, 0], { glow: 1 }); c.box(0xffb45a, [s * 1.62, 1.3, .74], [.07, .44, .06], [0, 0, 0], { glow: 1 }); });
    c.stone(S, [0, 4.35, .66], 1.25, 1.1, [0, 0, 0]); for (let k = 0; k < 4; k++) c.box(D, [(k - 1.5) * .3, 4.1, .95], [.26, .5, .42], [.1, 0, 0], { rough: .1 }); c.box(D, [-.1, 3.82, 1.02], [.9, .24, .34], [.1, 0, .06], { rough: .1 }); both(s => c.ball(0xffb45a, [s * .24, 4.72, .78], .1, { glow: 1 })); },
  // 사령술사: 해골이 문을 물고 있다. 양옆에 책 더미와 보랏빛 촛불
  c => { const B = 0xd8cfb8, D = 0x8d8570; c.ball(B, [0, 4.25, .45], [1.45, 1.15, .95], { rough: .05 }, [0, 0, 0], 2); both(s => { c.ball(0x1a1022, [s * .52, 4.1, 1.22], [.36, .4, .22], {}, [0, 0, 0], 2); c.ball(0xc08bff, [s * .52, 4.08, 1.36], .15, { glow: 1 }); c.box(B, [s * 1.18, 3.3, .75], [.42, .7, .5], [0, 0, s * .18], { rough: .08 }); c.horn(0x4a3a58, [[s * 1.1, 4.8, .3], [s * 1.8, 5.2, .35], [s * 2.1, 5.9, .5], [s * 1.9, 6.4, .7]], .26);
      const Q = [0x6b3f7a, 0x3f4f7a, 0x7a4a3a, 0x4a6a55]; for (let k = 0; k < 4; k++) c.box(Q[k], [s * 1.95 + sin(k * 2.1) * .08, .22 + k * .27, .85], [.95 - k * .08, .25, .7], [0, k * .45 * s, 0]); c.rod(0xe9dcc0, [s * 1.95, 1.22, .85], .11, .13, .5); c.spike(0xc08bff, [s * 1.95, 1.72, .85], .1, .34, [0, 0, 0], { glow: 1 }); });
    c.spike(0x1a1022, [0, 3.62, 1.32], .16, .34, [0, 0, 0], {}, 3); for (let k = 0; k < 6; k++) c.box(k % 2 ? B : D, [(k - 2.5) * .33, 3.1, 1.05], [.26, .5 - Math.abs(k - 2.5) * .05, .2], [0, 0, 0]); },
  // 밤까마귀: 활짝 편 날개가 문을 감싼다
  c => { const N = 0x2c2838, M = 0x463c58; both(s => { for (let k = 0; k < 7; k++) { const a = .18 + k * .25, L = 2.9 - k * .2; c.box(k % 2 ? N : M, [s * (1.35 + sin(a) * L * .5), 4.05 + cos(a) * L * .5 - k * .28, .55 + k * .05], [.34, L, .1], [.12, 0, -s * a]); c.spike(N, [s * (1.35 + sin(a) * L), 4.05 + cos(a) * L - k * .28, .55 + k * .05], .2, .5, [.12, 0, -s * a], {}, 4); } for (let k = 0; k < 4; k++) c.box(M, [s * (1.95 + k * .13), 2.7 - k * .55, .7], [.3, 1.1, .1], [.1, 0, s * (.5 - k * .1)]); c.ball(0xff5a70, [s * .3, 4.85, 1.12], .12, { glow: 1 }); });
    c.ball(N, [0, 4.75, .75], [.68, .6, .62], {}, [0, 0, 0], 2); c.spike(0xe0a04a, [0, 4.62, 1.2], .24, .85, [2.0, 0, 0], {}, 4); for (let k = -2; k < 3; k++) c.spike(M, [k * .17, 5.15, .6], .12, .6, [-.35, 0, -k * .25], {}, 4); },
  // 서리 거수: 얼음 기둥과 상아가 문을 두른다
  c => { const I = 0x9fdcf5, J = 0x5fa6d0, W = 0xeaf7ff; both(s => { for (const [x, z, r, h, t] of [[1.5, .6, .42, 3.4, .03], [2.0, .85, .36, 2.3, -.16], [2.42, .8, .28, 1.4, -.32], [1.72, 1.15, .24, 1.2, .1]]) c.spike(h > 3 ? I : J, [s * x, 0, z], r, h, [0, .4, s * t], { glow: .16 }, 6); c.horn(0xf2e6cc, [[s * 1.1, 3.9, .7], [s * 1.95, 3.3, 1.25], [s * 2.15, 2.4, 1.6], [s * 1.7, 1.75, 1.75]], .3); c.ball(0x8fdcff, [s * .46, 4.35, 1.05], .13, { glow: 1 }); });
    c.ball(W, [0, 4.35, .5], [1.35, .85, .7], { rough: .12 }, [0, 0, 0], 1); for (let k = 0; k < 7; k++) c.spike(k % 2 ? I : W, [(k - 3) * .36, 3.62 + Math.abs(k - 3) * .03, .8], .13, .45 + (k % 3) * .22, [PI, 0, 0], { glow: .16 }); for (let k = -2; k < 3; k++) c.spike(I, [k * .45, 4.9 - Math.abs(k) * .12, .45], .22, 1.1 - Math.abs(k) * .22, [0, 0, -k * .22], { glow: .16 }, 6); },
  // 잿불룡: 벌린 용의 입이 문이다
  c => { const N = 0x4a2a2a, M = 0x6d3528, T = 0xf0dcb0; c.ball(N, [0, 4.1, .5], [1.75, .8, .95], { rough: .1 }, [0, 0, 0], 2); c.box(M, [0, 3.85, 1.25], [1.7, .5, .7], [.18, 0, 0], { rough: .12 }); both(s => { c.ball(0xff9a3c, [s * .85, 4.42, 1.12], [.26, .17, .16], { glow: 1 }); c.box(N, [s * .85, 4.66, 1.1], [.62, .16, .4], [0, 0, s * .32]); c.ball(0x1a0a08, [s * .36, 3.98, 1.62], .1); c.horn(0x2c1a1c, [[s * .95, 4.6, .3], [s * 1.6, 5.3, .2], [s * 1.9, 6.1, .35], [s * 1.75, 6.7, .7]], .32); c.box(N, [s * 1.62, 1.9, .65], [.62, 3.8, .6], [0, 0, s * -.06], { rough: .12 }); for (let k = 0; k < 4; k++) { c.spike(M, [s * 1.9, .8 + k * .85, .7], .2, .6, [0, 0, -s * 1.15], {}, 4); c.spike(T, [s * 1.3, .9 + k * .7, .85], .13, .42, [0, 0, s * 1.35], {}, 5); } for (let k = 0; k < 3; k++) c.box(0xff6a20, [s * 1.62, 1 + k * 1, .97], [.3, .08, .05], [0, 0, s * (k % 2 ? .5 : -.4)], { glow: 1 }); });
    for (let k = 0; k < 6; k++) c.spike(T, [(k - 2.5) * .34, 3.62, 1.4], .13, k === 0 || k === 5 ? .72 : .42, [PI, 0, 0], {}, 5); for (let k = -1; k < 2; k++) c.spike(M, [k * .4, 4.75, .5], .2, .7, [-.3, 0, -k * .2], {}, 4); },
];
const lit = { value: 0 }; let mat;
const gateMat = () => mat ||= Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { onBeforeCompile(s) { s.uniforms.uLit = lit; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=aGlow;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform float uLit;').replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,diffuseColor.rgb*mix(.32,1.5,uLit),vGlow);\n#include <opaque_fragment>'); }, customProgramCacheKey: () => 'gate' });
export function bossGate(b) { const g = GEOS['b' + b] ||= (() => { const c = new Clay(); BUILD[b](c); return c.done; })(), m = new THREE.Mesh(g, gateMat()); m.castShadow = m.receiveShadow = true; return m; }
// 눈과 촛불의 밝기. 닫혀 있으면 희미하고, 열리면 숨 쉬듯 밝아진다
export const gateLight = (t, open) => { const w = open ? .85 + sin(t * 2.6) * .15 : .12 + max(0, sin(t * .9)) * .1; lit.value += (w - lit.value) * .06; };

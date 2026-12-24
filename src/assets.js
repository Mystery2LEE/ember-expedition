// 모델 불러오기, 캐릭터 메시 합치기, 상·하체 분리 동작
import * as THREE from 'three';
import { GLTFLoader } from '../lib/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '../lib/jsm/utils/BufferGeometryUtils.js';
import { BOSS } from './bosses.js';
import { BOSS2 } from './bosses2.js';
import { CRITTER } from './critters.js';
import { MO, Strike, relax } from './motion.js';
import { clone as skClone } from '../lib/jsm/utils/SkeletonUtils.js';

const FILES = ['knight', 'barbarian', 'mage', 'rogue', 'sk_minion', 'sk_warrior', 'sk_rogue', 'sk_mage', 'anims_hero', 'anims_skel', 'props_dungeon', 'props_grave', 'props_weapon'];
export const A = { chars: {}, clips: { hero: {}, skel: {} }, props: {}, mats: {} };
const san = THREE.PropertyBinding.sanitizeNodeName;

export async function loadAssets(onProg) {
  const loader = new GLTFLoader(); let done = 0; const got = {};
  await Promise.all(FILES.map(async f => {
    let buf;
    try { const r = await fetch(`./assets/${f}.glb`); if (!r.ok) throw new Error(f + ' ' + r.status); buf = await r.arrayBuffer(); }
    catch { const b = atob((await import(`./models/${f}.js`)).default); buf = Uint8Array.from(b, c => c.charCodeAt(0)).buffer; } // .glb 가 막힌 곳(공개 링크 등)
    got[f] = await loader.parseAsync(buf, ''); onProg?.(++done / FILES.length);
  }));
  for (const [k, f] of [['hero', 'anims_hero'], ['skel', 'anims_skel']]) for (const c of got[f].animations) A.clips[k][c.name] = split(c);
  for (const f of ['props_dungeon', 'props_grave', 'props_weapon']) for (const g of got[f].scene.children) if (g.name.startsWith('P_')) A.props[g.name.slice(2)] = bake(g);
  const W = n => A.props[n];
  A.chars.knight = proto(got.knight, 'hero'); A.chars.barbarian = proto(got.barbarian, 'hero', n => !/Round_Shield/.test(n)); A.chars.mage = proto(got.mage, 'hero'); A.chars.rogue = proto(got.rogue, 'hero');
  A.chars.knight = proto(got.knight, 'hero', n => !/2H_Sword/.test(n));
  A.chars.sk_minion = proto(got.sk_minion, 'skel', null, [['handslotr', W('Skeleton_Blade')]]);
  A.chars.sk_minion_bomb = proto(got.sk_minion, 'skel', null, [['handslotr', W('smokebomb'), 2.6]]);
  A.chars.sk_warrior = proto(got.sk_warrior, 'skel', null, [['handslotr', W('Skeleton_Axe')], ['handslotl', W('Skeleton_Shield_Large_A')]]);
  for (const [id, boss] of Object.entries({ ...BOSS, ...BOSS2, ...CRITTER })) A.chars[id] = { boss };
  A.chars.sk_rogue = proto(got.sk_rogue, 'skel', null, [['handslotr', W('Skeleton_Crossbow')]]);
  A.chars.sk_stalker = proto(got.sk_rogue, 'skel', null, [['handslotr', W('dagger')], ['handslotl', W('dagger')]]);
  A.chars.sk_mage = proto(got.sk_mage, 'skel', null, [['handslotr', W('Skeleton_Staff')]]);
}
const UP = /^(spine|chest|head|upperarm|lowerarm|wrist|hand)/;
function split(c) {
  const up = c.tracks.filter(t => UP.test(t.name)), lo = c.tracks.filter(t => !UP.test(t.name));
  return { full: c, up: new THREE.AnimationClip(c.name + '|u', c.duration, up), lo: new THREE.AnimationClip(c.name + '|l', c.duration, lo), dur: c.duration };
}
// 소품: 노드 하나를 단일 지오메트리로
function bake(root) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), gs = []; let mat = null;
  root.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); gs.push(plain(g)); mat = o.material; });
  if (!gs.length) return null; const key = mat.name || 'm'; if (!A.mats[key]) { A.mats[key] = envMat(mat.map); }
  const geo = gs.length > 1 ? mergeGeometries(gs) : gs[0]; geo.computeBoundingBox(); return { geo, mat: A.mats[key], map: mat.map };
}
function plain(g) { const o = new THREE.BufferGeometry(); const c = n => { const a = g.getAttribute(n); if (!a) return null; const sz = a.itemSize, f = new Float32Array(a.count * sz); for (let i = 0; i < a.count; i++) for (let k = 0; k < sz; k++) f[i * sz + k] = a.getComponent(i, k); return new THREE.BufferAttribute(f, sz); };
  o.setAttribute('position', c('position')); o.setAttribute('normal', c('normal')); o.setAttribute('uv', c('uv') || new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2)); o.setIndex(g.index ? g.index.clone() : [...Array(g.getAttribute('position').count).keys()]); return o; }
export function envMat(map, o = {}) { return new THREE.MeshLambertMaterial({ map, ...o }); }

function proto(gltf, rig, keep, attach = []) {
  const root = skClone(gltf.scene); root.updateMatrixWorld(true); const sk = []; const rigid = [];
  root.traverse(o => { if (o.isSkinnedMesh) sk.push(o); else if (o.isMesh && (!keep || keep(o.name))) rigid.push(o); });
  const allRigid = []; root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) allRigid.push(o); });
  const S = sk[0].skeleton, names = S.bones.map(b => b.name), idx = n => names.indexOf(n), gs = [];
  const add = (g, si, sw, glow) => { const n = g.getAttribute('position').count; g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1)); gs.push(g); };
  let map = null;
  for (const m of sk) {
    const g = plain(m.geometry), n = g.getAttribute('position').count, a = m.geometry.getAttribute('skinIndex'), w = m.geometry.getAttribute('skinWeight'), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), rm = m.skeleton.bones.map(b => idx(b.name));
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { si[i * 4 + k] = Math.max(0, rm[a.getComponent(i, k)] ?? 0); sw[i * 4 + k] = w.getComponent(i, k); }
    const glow = /Glow/.test(m.material.name) ? 1 : 0; if (!glow) map = m.material.map || map; g.applyMatrix4(m.bindMatrix); add(g, si, sw, glow);
  }
  const rig1 = (geo, node, local) => { // 뼈에 붙은 물건을 뼈 100% 가중치로
    let b = node, M = local.clone(); while (b && idx(b.name) < 0) { b.updateMatrix(); M.premultiply(b.matrix); b = b.parent; } if (!b) return; const i = idx(b.name);
    const g = plain(geo).applyMatrix4(new THREE.Matrix4().copy(S.boneInverses[i]).invert().multiply(M)), n = g.getAttribute('position').count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let k = 0; k < n; k++) { si[k * 4] = i; sw[k * 4] = 1; } add(g, si, sw, 0);
  };
  for (const m of rigid) { m.updateMatrix(); rig1(m.geometry, m.parent, m.matrix); }
  const extra = []; // 다른 텍스처를 쓰는 무기는 uv 대신 별도 메시로
  for (const [bn, p, sc = 1] of attach) { if (!p) continue; let node = null; root.traverse(o => { if (o.name === bn) node = o; }); if (!node) { console.warn('no bone', bn); continue; } const M = new THREE.Matrix4().makeScale(sc, sc, sc); if (/skeleton/i.test(Object.keys(A.mats).find(k => A.mats[k] === p.mat))) rig1(p.geo, node, M); else extra.push([bn, p, sc]); }
  const geo = mergeGeometries(gs); [...sk, ...allRigid].forEach(m => m.removeFromParent());
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial()); mesh.name = 'body'; mesh.frustumCulled = false; root.add(mesh); mesh.bind(new THREE.Skeleton(S.bones, S.boneInverses), new THREE.Matrix4());
  return { root, rig, map, extra };
}

/* 캐릭터 재질: 피격 번쩍임, 테두리 빛, 색조, 사라짐 */
export function charMat(map, o = {}) {
  const u = { uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uRim: { value: new THREE.Color(0x6f86c9) }, uTint: { value: new THREE.Color(1, 1, 1) }, uDis: { value: 0 }, uGlow: { value: new THREE.Color(2.6, 1.9, .5) }, uHeat: { value: 0 } };
  const m = new THREE.MeshLambertMaterial({ map, ...o }); m.userData.u = u;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute float aGlow; varying float vGlow; varying vec3 vObj;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow=aGlow; vObj=position;');
    s.fragmentShader = 'uniform vec4 uFlash; uniform vec3 uRim,uTint,uGlow; uniform float uDis,uHeat; varying float vGlow; varying vec3 vObj;\nfloat h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n' + s.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=uTint; float dn=0.; if(uDis>0.){dn=n3(vObj*4.5); if(dn<uDis) discard;}')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
       float rim=pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.6); totalEmissiveRadiance+=uRim*rim*.55*(.45+.55*saturate(normal.y));
       totalEmissiveRadiance+=uGlow*vGlow; totalEmissiveRadiance+=vec3(1.6,.42,.08)*uHeat*(.25+rim)*(.6+.8*n3(vObj*3.));
       if(uDis>0.) totalEmissiveRadiance+=vec3(3.,.9,.2)*smoothstep(uDis+.09,uDis,dn);`)
      .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,uFlash.rgb,uFlash.a);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'char1'; return m;
}

/* 캐릭터 하나. 상체와 하체를 따로 재생할 수 있다 */
export class Actor {
  constructor(id) {
    const P = A.chars[id]; this.id = id; this.P = P; this.root = new THREE.Group(); this.model = skClone(P.root); this.root.add(this.model); this.body = null; this.bones = {};
    this.model.traverse(o => { if (o.isSkinnedMesh) this.body = o; if (o.isBone || o.name) this.bones[o.name] = o; });
    this.mat = charMat(P.map); this.u = this.mat.userData.u; this.body.material = this.mat; this.body.castShadow = true; this.body.receiveShadow = true; this.body.frustumCulled = false; this.ex = [];
    for (const [bn, p, sc] of P.extra) { const m = new THREE.Mesh(p.geo, envMat(p.map)); m.scale.setScalar(sc); m.castShadow = true; this.bones[bn]?.add(m); this.ex.push(m); }
    this.mixer = new THREE.AnimationMixer(this.model); this.clips = A.clips[P.rig]; this.cur = { up: null, lo: null }; this.acts = {}; this.busy = 0; this.flash = 0;
  }
  has(n) { return !!this.clips[n]; }
  layer(l, name, { ts = 1, loop = true, fade = .12, restart = false } = {}) {
    const c = this.clips[name]; if (!c) return; const k = name + '|' + l; let a = this.acts[k]; if (!a) a = this.acts[k] = this.mixer.clipAction(c[l]); const o = this.cur[l];
    if (o === a && !restart) { a.timeScale = ts; return; }
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = ts; a.enabled = true; a.setEffectiveWeight(1); a.play(); if (o && o !== a) { a.crossFadeFrom(o, fade, false); } this.cur[l] = a;
  }
  both(n, o) { this.layer('up', n, o); this.layer('lo', n, o); }
  // 한 번 재생. dur 초에 맞춰 속도를 조절한다. lo 가 거짓이면 다리는 계속 달린다
  once(name, dur, lo = true, fade = .06) { const c = this.clips[name]; if (!c) return; this.halt(); const o = { ts: c.dur / dur, loop: false, fade, restart: true }; this.layer('up', name, o); if (lo) this.layer('lo', name, o); this.busy = dur; this.busyLo = lo; }
  // 타격 순간(hit 초)에 맞춘 공격 동작. trace 는 휘두르는 동안 무기 위치를 받아 가는 함수
  strike(mo, hit, dur, lo = true, pw = 1, trace = null) { const M = MO[mo], o = { ts: 0, loop: false, fade: .05, restart: true }; if (!this.clips[M.c]) return; this.layer('up', M.c, o); if (lo) this.layer('lo', M.c, o); this.st = new Strike(M, hit, dur, lo, pw); this.trace = trace; this.busy = this.st.D; this.busyLo = lo; }
  halt() { if (this.st) { this.st = null; relax(this); } }
  setFlash(r, g, b, t = .1, k = .85) { this.flashK = k; this.u.uFlash.value.set(r, g, b, k); this.flash = this.flashT = t; }
  update(dt) { this.busy = Math.max(0, this.busy - dt); if (this.flash > 0) { this.flash -= dt; this.u.uFlash.value.w = Math.max(0, this.flash / this.flashT) * this.flashK; } const S = this.st; if (!S) { this.mixer.update(dt); return; }
    const n = S.live || S.t < S.T0 && S.t + dt > S.T0 ? 4 : 1, k = this.cur.up?.getClip().name === S.M.c + '|u'; if (!k) { this.halt(); this.mixer.update(dt); return; }
    for (let i = 0; i < n; i++) { S.t += dt / n; const c = S.clip(); this.cur.up.time = c; if (S.lo && this.cur.lo) this.cur.lo.time = c; this.mixer.update(dt / n); S.pose(this); if (S.live && this.trace) { this.root.updateMatrixWorld(true); this.trace((n - 1 - i) * dt / n); } } if (S.t >= S.D) this.halt(); }
  reset() { this.mixer.stopAllAction(); this.halt(); this.trace = null; this.cur = { up: null, lo: null }; this.busy = 0; this.u.uDis.value = 0; this.u.uFlash.value.w = 0; this.u.uHeat.value = 0; this.u.uTint.value.set(1, 1, 1); this.root.rotation.set(0, 0, 0); this.root.scale.setScalar(1); this.root.visible = true; this.model.position.set(0, 0, 0); this.model.rotation.set(0, 0, 0); this.ex.forEach(m => m.visible = true); }
}
const pool = {};
export function getActor(id) { const B = A.chars[id].boss, a = pool[id]?.pop() || (B ? new B(id, charMat(null, { vertexColors: true, flatShading: true, side: THREE.DoubleSide })) : new Actor(id)); a.reset(); return a; }
export function freeActor(a) { a.root.removeFromParent(); (pool[a.id] || (pool[a.id] = [])).push(a); }
export function propMesh(n) { const p = A.props[n]; const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = m.receiveShadow = true; return m; }

// 방(레벨)을 3D 로 짓는다
import * as THREE from 'three';
import { A, propMesh } from './assets.js';
import { rng, TILE } from './level.js';
import { BIOMES } from './data.js';
import { Portal, bossGate, gateLight, GATEC, doorParts } from './gates.js';

class Inst { // 같은 소품을 한 번에 그린다
  constructor(tint) { this.tint = tint; this.m = new Map(); this.o = new THREE.Object3D(); }
  add(n, x, y, z, a = 0, s = 1, tint = 1) { if (!A.props[n]) { console.warn('prop?', n); return; } const o = this.o; o.position.set(x, y, z); o.rotation.set(0, a, 0); if (typeof s === 'number') o.scale.setScalar(s); else o.scale.set(...s); o.updateMatrix(); let l = this.m.get(n); if (!l) this.m.set(n, l = []); l.push([o.matrix.clone(), tint]); }
  build(g, { cast = true } = {}) { const c = new THREE.Color(), T = this.tint; for (const [n, l] of this.m) { const p = A.props[n], im = new THREE.InstancedMesh(p.geo, p.mat, l.length); l.forEach(([m, t], i) => { im.setMatrixAt(i, m); typeof t === 'number' ? c.setScalar(t) : c.copy(t); if (T) { c.r *= T[0]; c.g *= T[1]; c.b *= T[2]; } im.setColorAt(i, c); }); im.castShadow = cast && !/^(floor|path)/.test(n); im.receiveShadow = true; im.frustumCulled = false; g.add(im); } }
}
const WICK = { candle_lit: 1.08, candle_melted: .68, candle_triple: .82 }; // 심지 높이
const DIRT = new THREE.Color(); let aoTex, glowTex, iconCache = {};
export function glowTexture() { if (glowTex) return glowTex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return glowTex = new THREE.CanvasTexture(c); }
function aoTexture() { if (aoTex) return aoTex; const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(0,0,0,.72)'); g.addColorStop(.35, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); return aoTex = new THREE.CanvasTexture(c); }
export function glow(color, s, op = 1) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op })); m.scale.setScalar(s); m.renderOrder = 4; return m; }

// 문 위 아이콘: 글꼴 없이 직접 그린다
export const ICON = {
  boon: x => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 12 : 34; x.lineTo(64 + Math.sin(a) * r, 64 - Math.cos(a) * r); } x.fill(); },
  skill: x => { x.beginPath(); x.moveTo(32, 38); x.quadraticCurveTo(50, 30, 61, 42); x.lineTo(61, 92); x.quadraticCurveTo(50, 80, 32, 86); x.fill(); x.beginPath(); x.moveTo(96, 38); x.quadraticCurveTo(78, 30, 67, 42); x.lineTo(67, 92); x.quadraticCurveTo(78, 80, 96, 86); x.fill(); },
  elite: x => { x.beginPath(); x.arc(64, 56, 24, Math.PI, 0); x.lineTo(88, 72); x.lineTo(76, 76); x.lineTo(76, 90); x.lineTo(52, 90); x.lineTo(52, 76); x.lineTo(40, 72); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(54, 60, 7, 0, 7); x.arc(74, 60, 7, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over'; },
  gold: x => { for (const [a, b] of [[48, 78], [80, 78], [64, 50]]) { x.beginPath(); x.arc(a, b, 16, 0, 7); x.fill(); } x.globalCompositeOperation = 'destination-out'; for (const [a, b] of [[48, 78], [80, 78], [64, 50]]) { x.beginPath(); x.arc(a, b, 8, 0, 7); x.lineWidth = 3; x.stroke(); } x.globalCompositeOperation = 'source-over'; },
  spring: x => { x.beginPath(); x.moveTo(64, 92); x.bezierCurveTo(22, 62, 34, 32, 64, 50); x.bezierCurveTo(94, 32, 106, 62, 64, 92); x.fill(); },
  shop: x => { x.beginPath(); x.moveTo(50, 48); x.lineTo(78, 48); x.bezierCurveTo(104, 70, 96, 94, 64, 94); x.bezierCurveTo(32, 94, 24, 70, 50, 48); x.fill(); x.fillRect(50, 34, 28, 9); },
  boss: x => { x.beginPath(); x.moveTo(30, 86); x.lineTo(26, 44); x.lineTo(46, 62); x.lineTo(64, 34); x.lineTo(82, 62); x.lineTo(102, 44); x.lineTo(98, 86); x.fill(); },
};
export const DOORC = { boon: '#ffb45a', skill: '#c9a2ff', elite: '#ff5f5f', gold: '#ffe066', spring: '#7af0b8', shop: '#6fc8ff', boss: '#ff4a2a' };
export const doorColor = (t, biome) => t === 'boss' ? GATEC[biome] : DOORC[t];
function iconTex(k) { if (iconCache[k]) return iconCache[k]; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = 'rgba(18,14,20,.88)'; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = DOORC[k]; x.stroke(); const c2 = document.createElement('canvas'); c2.width = c2.height = 128; const y = c2.getContext('2d'); y.fillStyle = DOORC[k]; ICON[k](y); x.drawImage(c2, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return iconCache[k] = t; }

export function buildStage(L, torchLights) {
  const g = new THREE.Group(), I = new Inst(BIOMES[L.biome].tint), F = new Inst(BIOMES[L.biome].tint), R = rng(L.seed + 5), pick = a => a[(R() * a.length) | 0], B = BIOMES[L.biome], bi = B.base, tint = B.tint;
  const ok = (i, j) => j >= 0 && j < L.H && i >= 0 && i < L.W && !!L.cell[j][i]; const X = i => L.ox + i * TILE, Z = j => L.oz + j * TILE; const flames = [], anim = [];
  const S = { g, L, breaks: [], doors: [], flames, anim, dispose() { g.removeFromParent(); S.doors.forEach(D => { D.P.dispose(); D.ic.material.dispose(); }); g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (/^(Plane|Circle|Cylinder)/.test(o.geometry?.type || '') && !o.geometry.userData.keep) o.geometry.dispose(); }); } };
  /* 바닥 */
  for (let j = 0; j < L.H; j++) for (let i = 0; i < L.W; i++) { if (!ok(i, j)) continue; const x = X(i), z = Z(j), t = .86 + R() * .2, a = (R() * 4 | 0) * Math.PI / 2, u = R();
    if (bi === 0) { if (u < .5) F.add('floor_tile_large', x, 0, z, a, 1, t); else if (u < .56) F.add('floor_tile_big_grate', x, 0, z, a, 1, t); else for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.add(R() < .55 ? 'floor_tile_small' : pick(['floor_tile_small_broken_A', 'floor_tile_small_broken_B', 'floor_tile_small_weeds_A', 'floor_tile_small_weeds_B']), x + p, 0, z + q, (R() * 4 | 0) * Math.PI / 2, 1, t * (.94 + R() * .1)); }
    else if (bi === 1) { const zone = Math.sin(i * .9 + L.seed) + Math.cos(j * 1.1 + L.seed * .3); if (zone > .1) F.add('floor_wood_large_dark', x, 0, z, 0, 1, DIRT.setRGB(.72, .7, .66).multiplyScalar(t).clone()); else F.add(u < .8 ? 'floor_tile_large' : 'floor_dirt_large_rocky', x, 0, z, a, 1, t); }
    else { F.add('floor_dirt', x, 0.02, z, a, [1.07, 1, 1.07], DIRT.setRGB(.74, .62, .56).multiplyScalar(t * 1.02).clone()); if (R() < .3) F.add(pick(['path_A', 'path_B', 'path_C', 'path_D']), x + R() * 2 - 1, 0, z + R() * 2 - 1, R() * 6, 1, t); }
  }
  /* 벽 */
  const O = new THREE.Object3D(), AO = [], BL = [], ao = (x, z, w, a, d = 2.2) => { O.rotation.set(-Math.PI / 2, a, 0, 'YXZ'); O.position.set(x + Math.sin(a) * (d / 2), .115, z + Math.cos(a) * (d / 2)); O.scale.set(w, d, 1); O.updateMatrix(); AO.push(O.matrix.clone()); };
  const shade = (x, z, r) => { O.rotation.set(0, 0, 0); O.position.set(x, .118, z); O.scale.set(r, 1, r); O.updateMatrix(); BL.push(O.matrix.clone()); };
  const doorAt = (x, z) => L.doors.find(d => Math.abs(d.x - x) < .1 && Math.abs(d.z - z) < .1); let tl = 0;
  const torch = (x, y, z, big) => { flames.push({ x, y, z, s: big ? 1.3 : 1 }); const s = glow(B.torch, 2.6, .55); s.position.set(x, y, z); g.add(s); anim.push(t => { s.material.opacity = .45 + Math.sin(t * 11 + x) * .05 + Math.sin(t * 23 + z) * .05; }); if (tl < torchLights.length) { const l = torchLights[tl++]; l.position.set(x, y + .5, z + .7); l.color.set(B.torch); l.userData.b = 34; } };
  torchLights.forEach(l => { l.userData.b = 0; });
  for (let j = 0; j < L.H; j++) for (let i = 0; i < L.W; i++) { if (!ok(i, j)) continue; const x = X(i), z = Z(j), h = TILE / 2, t = .92 + R() * .12;
    if (!ok(i, j - 1)) { const d = doorAt(x, z - h); ao(x, z - h + .45, TILE, 0);
      if (d) ; // 문은 아래에서 따로 짓는다
      else if (bi === 2) { F.add(R() < .8 ? 'fence' : 'fence_broken', x, 0, z - h, 0, 1, t); if ((i + j) % 2 === 0) { I.add('post_lantern', x - 1.9, 0, z - h + .1, 0, 1, 1); torch(x - 1.9, 2.55, z - h + 1.15); } }
      else { const u = R(), lit = (i + (L.seed & 1)) % 2 === 0; let n = u < .5 ? 'wall' : u < .62 ? 'wall_cracked' : u < .72 ? 'wall_arched' : u < .82 ? 'wall_gated' : u < .92 ? 'wall_pillar' : bi === 1 ? 'wall_shelves' : 'wall_archedwindow_gated'; const hole = lit && /gated|arched/.test(n); if (hole) n = 'wall'; /* 창살이나 움푹한 벽에 걸면 횃불이 허공에 뜬다 */ I.add(n, x, 0, z - h, 0, 1, t);
        if (n === 'wall' && !hole && R() < .5) I.add(pick(bi === 0 ? ['banner_patternB_blue', 'banner_thin_blue', 'banner_blue', 'sword_shield'] : ['banner_patternA_red', 'banner_triple_red', 'banner_red', 'sword_shield_gold']), x, n[0] === 's' ? 2.4 : 0, z - h, 0, 1, 1); else if (n !== 'wall_shelves' && n !== 'wall_pillar' && lit) { I.add('torch_mounted', x, 2.1, z - h + .5); torch(x, 2.9, z - h + .95); } } }
    if (!ok(i, j + 1)) { // 앞벽은 낮게: 화면을 가리지 않는다
      if (bi === 2) F.add(R() < .7 ? 'fence' : 'fence_broken', x, -1.05, z + h, 0, 1, t * .8); else I.add('barrier', x, 0, z + h, 0, 1, t * .85); }
    for (const s of [-1, 1]) if (!ok(i + s, j)) { ao(x + s * (h - .45), z, TILE, -s * Math.PI / 2);
      if (bi === 2) F.add(R() < .8 ? 'fence' : 'fence_broken', x + s * h, 0, z, Math.PI / 2, 1, t); else I.add(R() < .75 ? 'wall' : 'wall_cracked', x + s * h, 0, z, s < 0 ? Math.PI / 2 : -Math.PI / 2, 1, t); }
    if (bi !== 2) { const c = (a, b) => ok(i + a, j) !== ok(i, j + b) ? 0 : !ok(i + a, j) && !ok(i, j + b) ? 1 : !ok(i + a, j + b) && ok(i + a, j) ? 1 : 0; for (const [a, b] of [[-1, -1], [1, -1]]) if (c(a, b)) I.add('pillar', x + a * h, 0, z + b * h, 0, [.9, 1.04, .9], t); for (const [a, b] of [[-1, 1], [1, 1]]) if (!ok(i + a, j) && !ok(i, j + b)) I.add('column', x + a * h, 0, z + b * h, 0, 1.25, t); }
    else for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (!ok(i + a, j) && !ok(i, j + b)) I.add('fence_pillar', x + a * h, 0, z + b * h, 0, 1.15, t);
  }
  /* 장애물과 장식 */
  for (const s of L.solids) { I.add(s.n, s.x, 0, s.z, s.a); if (s.n === 'shrine_candles') { torch(s.x, 1.86, s.z - .05); const l = torchLights[tl - 1]; if (l && l.position.x === s.x) { l.position.y = 3.6; l.position.z = s.z + 1.4; l.userData.b = 22; } }; shade(s.x, s.z, s.r * 1.7); }
  for (const s of L.decor) { const fl = /candle/.test(s.n); I.add(s.n, s.x, /bone|ribcage/.test(s.n) ? .22 : .06, s.z, s.a, /bone/.test(s.n) ? .8 : 1, 1); if (fl) { const q = glow(0xffb060, .7, .32); q.position.set(s.x, WICK[s.n], s.z); g.add(q); } }
  L.breaks.forEach((s, i) => { const m = propMesh(s.n === 'box_small_decorated' ? 'box_small' : s.n); /* 금화가 쏟아진 상자는 주울 수 있어 보인다 */ m.position.set(s.x, 0, s.z); m.rotation.y = s.a; g.add(m); const b = blob(s.r * 1.5, .5); m.add(b); b.position.y = .118; S.breaks[i] = m; if (/jack|candle/.test(s.n)) { const sk = s.n === 'skull_candle', q = glow(0xff9030, sk ? .9 : 1.6, sk ? .5 : .7); q.position.y = sk ? 1.2 : .7; m.add(q); } });
  /* 문 */
  L.doors.forEach((d, k) => { const G = new THREE.Group(); G.position.set(d.x, 0, d.z); const fr = propMesh(bi === 2 ? 'arch_gate' : 'wall_doorway'); if (bi === 2) fr.geometry = A.props.arch.geo; let leaf = null; if (bi !== 2) { const [w, l] = doorParts(fr.geometry); fr.geometry = w; leaf = propMesh('wall_doorway'); leaf.geometry = l; G.add(leaf); } G.add(fr); if (bi === 2) for (const s of [-1, 1]) { const c = propMesh('fence_pillar'); c.position.set(s * 2.1, 0, 0); G.add(c); }
    const P = new Portal(bi === 2); P.leaf = leaf; const ic = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })), iy = L.gate ? 6.6 : 4.75; ic.scale.setScalar(1.7); ic.position.set(0, iy, .7); ic.renderOrder = 9; ic.visible = false; G.add(P.veil, P.spill, ic); if (L.gate) G.add(bossGate(L.biome)); g.add(G); S.doors[k] = { G, P, ic, iy, type: null, near: false }; });
  S.setDoors = (types, vote) => { S.doors.forEach((D, k) => { const t = types?.[types.length === 1 && S.doors.length > 1 ? (k ? 9 : 0) : k]; if (D.type !== t) { D.type = t; D.ic.visible = !!t && !L.gate; if (t) { const c = doorColor(t, L.biome); D.ic.material.map = iconTex(t); D.ic.material.needsUpdate = true; D.P.color(c); } } D.near = vote === k; D.ic.scale.setScalar(1.7 * (D.near ? 1.2 : 1)); }); };
  anim.push(t => { S.doors.forEach((D, k) => { D.P.tick(t, D.type ? 1 : 0, D.near); D.ic.position.y = D.iy + Math.sin(t * 2 + k) * .1; }); if (L.gate) gateLight(t, !!S.doors[0]?.type); });
  /* 방 종류별 중앙 장식 */
  if (L.type === 'spring') { const p = propMesh('barrel_large'); const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2, .7, 14), new THREE.MeshLambertMaterial({ color: 0x7b7f8e, flatShading: true })); base.position.y = .35; base.castShadow = base.receiveShadow = true; const wat = new THREE.Mesh(new THREE.CircleGeometry(1.45, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.12, .75, .55) })); wat.position.y = .72; g.add(base, wat); const q = glow(0x7af0b8, 5.5, .22); q.position.y = 1.2; g.add(q); const l = torchLights[torchLights.length - 1]; l.position.set(0, 2, 0); l.color.set(0x7af0b8); l.userData.b = 20; S.water = wat; }
  if (L.type === 'shop') { const n = ['table_medium_tablecloth_decorated_B', 'chest_gold', 'trunk_medium_B', 'trunk_large_A', 'keg']; [[0, -.4, 0], [2.2, -1.2, -.4], [1.7, .3, 0], [-2.1, -1.2, .3], [-3.4, -1.6, 0]].forEach((p, i) => { const m = propMesh(n[i]); m.position.set(p[0], 0, p[1]); m.rotation.y = p[2]; g.add(m); }); if (tl < torchLights.length) { const l = torchLights[tl++]; l.position.set(0, 5, 2.4); l.color.set(0xffc890); l.userData.b = 26; } } // 불꽃 없이 은은한 조명만. 허공에 불덩이가 뜨지 않게
  /* 방 바깥 */
  const ext = Math.max(L.W, L.H) * TILE;
  if (bi === 2) { const gr = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x33272c })); gr.position.y = -.2; gr.receiveShadow = true; g.add(gr);
    for (let k = 0; k < 90; k++) { const a = R() * 6.283, d = 6 + R() * 26, x = Math.sin(a) * (L.W * 2 + d * .8), z = Math.cos(a) * (L.H * 2 + d * .7); if (L.isFloor(x, z) || L.isFloor(x + 3, z) || L.isFloor(x - 3, z) || L.isFloor(x, z - 4) || L.isFloor(x, z - 8) || L.isFloor(x, z + 3)) continue; const nr = k < 60 ? pick(['tree_pine_orange_large', 'tree_pine_orange_medium', 'tree_dead_large', 'tree_pine_yellow_small', 'tree_dead_medium']) : pick(['gravestone', 'grave_A_destroyed', 'gravemarker_B', 'grave_B', 'crypt']); I.add(nr, x, -.15, z, nr === 'crypt' ? 0 : R() * 6, .9 + R() * .4, .55 + R() * .3); } }
  // 벽과 소품 아래의 그늘도 한 번에 그린다
  for (const [l, geo, mat] of [[AO, AOG, amat ||= new THREE.MeshBasicMaterial({ map: aoTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })], [BL, bgeo, blobMat()]]) if (l.length) { const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((q, i) => m.setMatrixAt(i, q)); m.frustumCulled = false; m.renderOrder = 1; g.add(m); }
  F.build(g); I.build(g); return S;
}
const bgeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); const AOG = new THREE.PlaneGeometry(1, 1); let bmat, amat;
const blobMat = () => bmat ||= new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x000000, transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
export function blob(r) { const m = new THREE.Mesh(bgeo, blobMat()); m.scale.set(r, 1, r); m.renderOrder = 1; return m; }

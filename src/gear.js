// 보스만의 겉모습. 일반 적과 뼈대는 같아도 한눈에 다른 윤곽이 되도록 장신구를 뼈에 붙인다
import * as THREE from 'three';
import { A } from './assets.js';
const PI = Math.PI, mats = {};
const mat = (c, e = 0, i = 1) => mats[c + '|' + e + '|' + i] ||= new THREE.MeshLambertMaterial({ color: c, emissive: e, emissiveIntensity: i, flatShading: true, side: THREE.DoubleSide });
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };
const prop = (n, s = 1) => { const p = A.props[n], o = mesh(p.geo, p.mat); o.scale.setScalar(s); return o; };
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
// 뾰족한 관
function crown(r, h, n, m) { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(r, r * .94, h * .4, n * 2, 1, true), m)); for (let i = 0; i < n; i++) { const a = i / n * PI * 2, c = mesh(new THREE.ConeGeometry(r * .24, h, 4), m); at(c, Math.sin(a) * r, h * .55, Math.cos(a) * r); g.add(c); } return g; }
// 깃털을 부채꼴로 편 날개. s: -1 왼쪽, 1 오른쪽
function wing(s, m) { const g = new THREE.Group(); for (let i = 0; i < 7; i++) { const L = 1.9 - Math.abs(i - 2) * .2, f = mesh(new THREE.ConeGeometry(.17, L, 3), m), a = .25 + i * .27; at(f, s * Math.sin(a) * L * .55, Math.cos(a) * L * .55, -.05 * i, 0, 0, -s * a); g.add(f); } return g; }
export const GEAR = {
  // 묘지기: 호박 머리, 등에 진 묘비, 묘비 망치
  keeper(b) { b('head', at(prop('pumpkin_orange_jackolantern', .95), 0, -.12, .02)); b('chest', at(prop('gravestone', .85), 0, -.15, -.62, -.18)); b('handslotr', at(prop('gravestone', .95), 0, .75, 0, 0, PI / 2)); },
  // 사령술사: 고목 뿔, 주위를 도는 해골 다섯
  necro(b, root) { for (const s of [-1, 1]) b('head', at(prop('tree_dead_small', .34), s * .34, .62, 0, 0, s * .6, -s * .5)); const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, q = at(prop('skull_candle', .55), Math.sin(a) * 1.35, 0, Math.cos(a) * 1.35, 0, a); g.add(q); } g.position.y = 1.35; root.add(g); return t => { g.rotation.y = t * .9; g.position.y = 1.35 + Math.sin(t * 1.7) * .15; }; },
  // 까마귀 사냥꾼: 검은 날개와 부리
  hunter(b) { const m = mat(0x15131c, 0x2a1030, .35), L = wing(-1, m), R = wing(1, m); b('chest', at(L, -.2, .25, -.34, -.35)); b('chest', at(R, .2, .25, -.34, -.35)); b('head', at(mesh(new THREE.ConeGeometry(.17, .75, 4), mat(0xd8a23a)), 0, .34, .72, PI / 2 + .25)); return t => { const k = Math.sin(t * 2.6) * .16; L.rotation.z = k; R.rotation.z = -k; }; },
  // 서리 군주: 얼음 관과 어깨의 고드름
  jarl(b) { const m = mat(0x9fe0ff, 0x2a90d0, .8), ice = (h, r) => mesh(new THREE.ConeGeometry(r, h, 5), m); b('head', at(crown(.5, .55, 7, m), 0, .86, 0)); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b('chest', at(ice(1.25 - i * .2, .17), s * (.5 + i * .13), .55 - i * .1, -.12 - i * .06, -.25, 0, -s * (.45 + i * .28))); },
  // 잿불왕: 금관과 등 뒤에 펼쳐진 불타는 검 다섯 자루
  king(b, root) { b('head', at(crown(.52, .6, 8, mat(0xffc040, 0xff7a10, .5)), 0, .92, 0)); const g = new THREE.Group(), m = mat(0x3a1a10, 0xff4a08, 1.5); for (let i = 0; i < 5; i++) { const a = (i - 2) * .42, p = A.props.sword_2handed_color, s = mesh(p.geo, m); s.scale.setScalar(.85); at(s, Math.sin(a) * 1.05, Math.cos(a) * 1.05, 0, 0, 0, -a); g.add(s); } g.position.set(0, 1.25, -.75); root.add(g); return t => { g.position.y = 1.25 + Math.sin(t * 1.5) * .08; }; },
};

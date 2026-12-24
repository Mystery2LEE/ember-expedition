// 보스 다섯의 몸. 일반 적과 뼈대를 나눠 쓰지 않고 조각을 직접 빚어, 조각마다 따로 움직인다
import * as THREE from 'three';
import { mergeGeometries } from '../lib/jsm/utils/BufferGeometryUtils.js';
const { sin, cos, max, min, exp, PI, abs } = Math, TAU = PI * 2, COL = new THREE.Color(), V = new THREE.Vector3(), M4 = new THREE.Matrix4(), EU = new THREE.Euler(), QU = new THREE.Quaternion(), SC = new THREE.Vector3();
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export const K = (v, a = 0, b = 1) => { v = max(0, min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

/* ───────── 조각 빚기 ───────── */
export class Clay {
  constructor() { this.g = []; }
  // rough: 표면을 우툴두툴하게, glow: 스스로 빛나는 정도
  put(geo, c, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = [], s = 1, { rough = 0, glow = 0, vary = .1 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), P = g.getAttribute('position'), n = P.count, cl = new Float32Array(n * 3); g.deleteAttribute('uv');
    if (rough) for (let i = 0; i < n; i++) { V.fromBufferAttribute(P, i); const k = 1 + (hash(Math.round(V.x * 50), Math.round(V.y * 50), Math.round(V.z * 50)) - .5) * rough; P.setXYZ(i, V.x * k, V.y * k, V.z * k); }
    const S = Array.isArray(s) ? s : [s, s, s]; g.applyMatrix4(M4.compose(V.set(x, y, z), QU.setFromEuler(EU.set(rx, ry, rz)), SC.set(...S))); g.computeVertexNormals();
    for (let i = 0; i < n; i += 3) { COL.set(c).multiplyScalar(1 + (hash(P.getX(i) * 9, P.getY(i) * 9, P.getZ(i) * 9) - .5) * 2 * vary); for (let k = 0; k < 3; k++) COL.toArray(cl, (i + k) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1)); this.g.push(g); return this;
  }
  ball(c, p, r, o, rot, d = 1) { return this.put(new THREE.IcosahedronGeometry(1, d), c, p, rot, r, o); }
  box(c, p, s, rot, o) { return this.put(new THREE.BoxGeometry(1, 1, 1), c, p, rot, s, o); }
  spike(c, p, r, h, rot, o, n = 5) { return this.put(new THREE.ConeGeometry(r, h, n).translate(0, h / 2, 0), c, p, rot, 1, o); }
  rod(c, p, r1, r2, h, rot, o, n = 7) { return this.put(new THREE.CylinderGeometry(r1, r2, h, n).translate(0, h / 2, 0), c, p, rot, 1, o); }
  // 점들을 따라 가늘어지는 뿔, 상아
  horn(c, pts, r, o) { for (let i = 0; i < pts.length - 1; i++) { const a = V.fromArray(pts[i]).clone(), b = new THREE.Vector3(...pts[i + 1]), d = b.sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q), f = i / (pts.length - 1), f2 = (i + 1) / (pts.length - 1); this.put(new THREE.CylinderGeometry(max(.004, r * (1 - f2)), r * (1 - f), L * 1.04, 6).translate(0, L / 2, 0), c, a.toArray(), [e.x, e.y, e.z], 1, o); } return this; }
  tri(c, pts, o) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.flat()), 3)); return this.put(g, c, [], [], 1, o); }
  stone(c, p, w, h, rot, o) { const q = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), top = new THREE.Vector3(0, h / 2, 0).applyMatrix4(q); this.box(c, p, [w, h, .16], rot, o); return this.put(new THREE.CylinderGeometry(w / 2, w / 2, .16, 9).rotateX(PI / 2), c, [p[0] + top.x, p[1] + top.y, p[2] + top.z], rot, 1, o); }
  get done() { return mergeGeometries(this.g); }
}
const GEO = {}; // 한 번 빚은 조각은 다시 쓴다

/* ───────── 움직이는 몸. assets.js 의 Actor 와 같은 방법으로 다룬다 ───────── */
const ANY = new Proxy({}, { get: () => ({ dur: 1 }), has: () => true });
export class Rig {
  constructor(id, mat) { this.id = id; this.root = new THREE.Group(); this.model = new THREE.Group(); this.root.add(this.model); this.mat = mat; this.u = mat.userData.u; this.clips = ANY; this.cur = {}; this.p = {}; this.ch = {}; this.t = Math.random() * 9; this.busy = 0; this.flash = 0; this.hpf = 1; this.thr = []; this.build(); this.reset(); }
  part(n, pr, x, y, z, f) { const o = new THREE.Group(); o.position.set(x, y, z); if (f) { let g = GEO[this.id + n]; if (!g) { const c = new Clay(); f(c); g = GEO[this.id + n] = c.done; } const m = new THREE.Mesh(g, this.mat); m.castShadow = m.receiveShadow = true; o.add(m); } (typeof pr === 'string' ? this.p[pr] : this.model).add(o); o.userData.h = o.position.clone(); return this.p[n] = o; }
  has() { return true; }
  layer(l, n, { ts = 1, loop = true } = {}) { this.act = n; this.at = 0; this.ad = 1 / ts; this.loop = loop; }
  both(n, o) { this.layer('full', n, o); } once(n, d) { this.layer('full', n, { ts: 1 / d, loop: false }); }
  setFlash(r, g, b, t = .1, k = .85) { this.flashK = k; this.u.uFlash.value.set(r, g, b, k); this.flash = this.flashT = t; }
  // 이름 붙은 값 하나를 목표로 부드럽게 옮긴다
  to(n, v, k = 9) { const c = this.ch[n] ?? v; return this.ch[n] = c + (v - c) * (1 - exp(-k * this.dt)); }
  // 손이나 주먹을 바닥의 한 점으로 던진다. d 초 뒤에 닿는다
  throwAt(i, x, z, d) { this.thr[i] = { x, z, t: 0, d }; }
  // 던져진 조각의 자리. 아니면 null
  flung(i, h) { const q = this.thr[i]; if (!q) return null; q.t += this.dt; const s = this.root.scale.x, dx = (q.x - this.root.position.x) / s, dz = (q.z - this.root.position.z) / s, a = this.root.rotation.y, lx = dx * cos(a) - dz * sin(a), lz = dx * sin(a) + dz * cos(a), f = q.t / q.d; if (q.t > q.d + .75) { this.thr[i] = null; return null; } const k = K(f, 0, .55), y = f < .72 ? h.y + (3.4 - h.y) * K(f, 0, .5) : f < 1 ? 3.4 - 3 * ((f - .72) / .28) ** 2 : .4 + (h.y - .4) * K(q.t - q.d, .4, .75), b = K(q.t - q.d, .4, .75), m = k * (1 - b); return V.set(h.x + (lx - h.x) * m, y, h.z + (lz - h.z) * m); }
  update(dt) {
    this.dt = dt; this.t += dt; this.at += dt; this.busy = max(0, this.busy - dt); if (this.flash > 0) { this.flash -= dt; this.u.uFlash.value.w = max(0, this.flash / this.flashT) * this.flashK; }
    const n = this.act || 'Idle_Combat', p = this.at / this.ad, is = (...k) => k.some(q => n.includes(q)), A = { p, walk: this.to('walk', is('Walking', 'Running') ? 1 : 0, 8), spin: is('Spinning') ? 1 : 0, tired: this.to('tired', this.tired ? 1 : 0, 5), roar: is('Taunt') ? K(p, 0, .15) * (1 - K(p, .7, 1)) : 0, dead: is('Death') ? 1 : 0, fly: is('Fly') ? 1 : 0, sink: is('Burrow') ? 1 : 0, aim: is('Aiming') ? 1 : 0, cast: is('Spellcast') ? K(p, 0, .3) * (1 - K(p, .75, 1)) : 0, born: is('Spawn') ? 1 - K(p, 0, 1) : 0 };
    const env = (on, h) => on && p < 1.2 ? [p < h ? K(p, 0, h * .8) : max(0, 1 - (p - h) / .07), p < h ? 0 : p < h + .08 ? (p - h) / .08 : max(0, 1 - K(p, h + .2, 1))] : [0, 0];
    A.slam = env(is('2H_Melee_Attack_Chop'), .5); A.jump = env(is('Jump_Chop'), .7); A.sweep = env(is('Slice'), .44); A.stab = env(is('Stab'), 1); A.jab = env(is('1H_Melee_Attack_Chop'), .5); A.shot = env(is('_Shoot'), .3);
    A.up = max(A.slam[0], A.jump[0]); A.dn = max(A.slam[1], A.jump[1]); this.dead = A.dead ? min(1, (this.dead || 0) + dt / 1.1) : 0; this.hot = this.to('hot', this.hpf < .3 ? 1.9 : this.hpf < .65 ? 1.4 : 1, 2);
    this.model.position.y = -2.2 * A.born; this.pose(A, this.t); if (this.gm) this.u.uGlow.value.copy(this.gc).multiplyScalar(this.gm * this.hot * (1 + A.roar * .8 + A.cast * .5) * (1 - A.tired * .6) * (1 - this.dead));
  }
  glow(c, m) { this.gc = new THREE.Color(c); this.gm = m; }
  reset() { this.act = 'Idle_Combat'; this.at = 0; this.ad = 1; this.ch = {}; this.thr = []; this.dead = 0; this.hpf = 1; this.tired = 0; this.dt = 0; this.u.uDis.value = 0; this.u.uFlash.value.w = 0; this.u.uHeat.value = 0; this.u.uTint.value.set(1, 1, 1); this.root.rotation.set(0, 0, 0); this.root.scale.setScalar(1); this.root.visible = true; this.model.position.set(0, 0, 0); this.model.rotation.set(0, 0, 0); }
}
export const home = (o, v) => v ? o.position.copy(v) : o.position.copy(o.userData.h);

/* 묘지기 모르간: 묘지를 통째로 등에 진 돌 거인. 주먹은 몸에서 떨어져 떠 있다 */
class Keeper extends Rig {
  build() {
    this.glow(0xffa020, 3.4); const R = 0x75727c, D = 0x55525e, MO = 0x55683a, G = 0x9a98a2;
    this.part('hip', 0, 0, .55, 0, c => { c.ball(D, [0, 0, 0], [.62, .4, .5], { rough: .25 }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; c.ball(R, [sin(a) * .5, -.12, cos(a) * .42], .2 + hash(i, 1, 2) * .1, { rough: .4 }, [], 0); } });
    for (const s of [-1, 1]) this.part('leg' + s, 0, s * .48, .5, 0, c => { c.ball(R, [0, -.1, 0], [.3, .34, .32], { rough: .3 }); c.box(D, [0, -.38, .08], [.46, .22, .6], [0, s * .1, 0]); });
    this.part('body', 'hip', 0, .62, 0, c => {
      c.ball(R, [0, 0, 0], [1.08, .74, .78], { rough: .16 }, [], 2).ball(D, [0, -.34, .12], [.8, .5, .66], { rough: .2 }).ball(MO, [0, .4, -.14], [1.0, .42, .72], { rough: .2, vary: .22 }, [], 2);
      for (const s of [-1, 1]) c.ball(R, [s * .98, .3, .02], [.44, .4, .46], { rough: .3 }).ball(MO, [s * 1.0, .56, -.02], [.36, .16, .36], { rough: .3, vary: .2 });
      for (const [x, y, z, w, h, a, b, q] of [[0, 1.05, -.42, .62, .8, -.22, 0, .06], [-.6, .95, -.3, .44, .56, -.3, .3, .32], [.62, .98, -.34, .46, .62, -.26, -.3, -.28], [-.98, .82, -.1, .3, .4, -.1, .5, .5], [.32, .82, -.72, .38, .48, -.6, 0, -.1], [-.36, .74, -.74, .36, .42, -.7, .2, .16]]) c.stone(G, [x, y, z], w, h, [a, b, q], { vary: .07 });
      c.box(G, [1.02, .98, -.06], [.1, .62, .1], [0, 0, -.35]).box(G, [1.08, 1.08, -.06], [.36, .1, .1], [0, 0, -.35]);
      c.horn(0x4a3528, [[-.86, .5, -.3], [-1.05, 1.1, -.4], [-1.02, 1.6, -.5], [-1.3, 1.95, -.5]], .11).horn(0x4a3528, [[-1.05, 1.1, -.4], [-1.4, 1.42, -.3], [-1.55, 1.7, -.3]], .07).horn(0x4a3528, [[-1.03, 1.4, -.45], [-.74, 1.75, -.5]], .05);
      for (const [x, y, a, h] of [[-.34, .02, .5, .5], [-.12, -.16, -.4, .42], [.3, .05, -.6, .5], [.16, -.26, .3, .36]]) c.box(0xffa030, [x, y, .73 - abs(x) * .28], [.055, h, .1], [0, x * .5, a], { glow: .8 });
    });
    this.part('head', 'body', 0, .34, .66, c => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; c.ball(0xe07a1c, [sin(a) * .2, .02, cos(a) * .2], [.27, .36, .27], { vary: .08 }); } c.rod(0x5a7a34, [0, .32, 0], .05, .09, .26, [.25, 0, .3]); for (const s of [-1, 1]) c.put(new THREE.ConeGeometry(.12, .12, 3), 0xffc040, [s * .17, .17, .39], [PI / 2, 0, s * .3 + PI], 1, { glow: 1.5 }); for (let i = 0; i < 6; i++) { const x = (i - 2.5) * .1; c.box(0xffc040, [x, -.14 + (i % 2) * .07 + x * x * .6, .44 - x * x * .5], [.1, .09, .08], [0, x, PI / 4], { glow: 1.5 }); } });
    for (const s of [-1, 1]) { this.part('arm' + s, 0, s * 1.34, 1.05, .16, c => { c.ball(R, [0, 0, 0], .2, { rough: .4 }, [], 0).ball(D, [s * .05, .28, -.04], .14, { rough: .4 }, [], 0); }); this.part('fist' + s, 0, s * 1.5, .72, .34, c => { c.ball(R, [0, 0, 0], [.46, .42, .46], { rough: .2 }); for (let i = 0; i < 4; i++) c.ball(D, [(i - 1.5) * .21, -.06, .38], [.13, .2, .17], { rough: .25 }); c.ball(D, [-s * .4, .02, .16], [.15, .15, .24], { rough: .2 }).box(0xffa030, [0, .34, .05], [.5, .05, .06], [0, .4, 0], { glow: .7 }); }); }
  }
  pose(A, t) {
    const P = this.p, w = sin(t * 5) * A.walk, br = sin(t * 1.6) * .02, up = this.to('up', A.up + A.roar * .7 + A.cast * .8, 16), sl = A.dn, sw = A.sweep; this.sp = A.spin ? (this.sp || 0) + this.dt * 13 : (this.sp || 0) * .9 % TAU;
    const dk = this.dead; P.hip.position.y = .55 + abs(cos(t * 5)) * .07 * A.walk + br - dk * .35; P.hip.rotation.set(.12 * A.walk + sl * .4 - up * .22 + A.tired * .35 + A.stab[0] * .4, A.spin ? this.sp : (sw[0] - sw[1] * 1.6) * .7, w * .07); P.body.position.y = .62 - dk * .3; P.body.rotation.z = dk * .25; P['leg-1'].position.z = w * .28; P.leg1.position.z = -w * .28; P['leg-1'].position.y = .5 + max(0, w) * .16; P.leg1.position.y = .5 + max(0, -w) * .16;
    P.head.rotation.set(A.tired * .5 - up * .35 + sl * .2, sin(t * .9) * .12, w * .06 + sin(t * 21) * .06 * A.roar);
    for (const s of [-1, 1]) { const f = P['fist' + s], a = P['arm' + s], i = s < 0 ? 0 : 1; let x = s * (1.5 - up * .75 - sl * .8), y = .72 + up * 1.75 - sl * .5 + sin(t * 1.7 + s) * .05 - A.tired * .36, z = .34 + up * .1 + sl * 1.25 - s * w * .3; if (A.spin) { const q = this.sp + (s > 0 ? PI / 2 : -PI / 2); x = sin(q) * 1.95; z = cos(q) * 1.95; y = .75; } if (sw[0] || sw[1]) { const q = s > 0 ? 1.5 - 3.1 * K(sw[1]) + sw[0] * .7 : -1.2; if (s > 0) { x = sin(q) * 1.9; z = cos(q) * 1.7; } } if (A.stab[0]) { z += .7 * A.stab[0]; x *= 1 - .3 * A.stab[0]; } x += s * dk * .5; y = y * (1 - dk) + .3 * dk; f.userData.h.set(x, y, z); home(f, this.flung(i, f.userData.h)); f.rotation.set(up * -.7 + sl * .5, A.spin ? this.sp + s * PI / 2 : s * -.2, s * .12); a.position.set((f.position.x + s * .95) / 2, (f.position.y + P.hip.position.y + .95) / 2, f.position.z * .45); a.visible = !this.thr[i]; }
  }
}
/* 사령술사 에레보스: 뿔 달린 거대한 해골과 떨어져 떠다니는 두 손 */
class Necro extends Rig {
  build() {
    this.glow(0xa040ff, 3.6); const B = 0xe2d6bc, BD = 0xb3a68e, H = 0x3c2c38, C = 0x2e2044;
    this.part('float', 0, 0, 1.28, 0); this.part('skull', 'float', 0, .3, 0, c => {
      c.ball(B, [0, .24, -.06], [.74, .66, .82], { rough: .04, vary: .05 }, [], 2).box(B, [0, -.2, .44], [.72, .36, .5], [.06, 0, 0], { vary: .05 });
      for (const s of [-1, 1]) { c.ball(0x120a1a, [s * .29, .12, .62], [.21, .2, .2], { vary: 0 }, [], 1).ball(0xc070ff, [s * .29, .1, .76], .085, { glow: 2.2 }, [], 1).box(BD, [s * .3, .35, .66], [.44, .13, .3], [.25, 0, s * .34]).ball(BD, [s * .5, -.14, .46], [.2, .13, .28], { rough: .1 });
        c.horn(H, [[s * .56, .52, -.05], [s * 1.02, .74, -.12], [s * 1.28, 1.15, 0], [s * 1.18, 1.58, .26], [s * .98, 1.78, .5]], .2); for (let i = 0; i < 3; i++) c.box(BD, [s * (.72 + i * .2), .62 + i * .16, -.09], [.07, .3, .3], [0, 0, s * (.5 + i * .2)]); }
      c.put(new THREE.ConeGeometry(.1, .2, 3), 0x120a1a, [0, -.08, .72], [.1, 0, 0]); for (let i = 0; i < 7; i++) c.box(B, [(i - 3) * .1, -.42, .66 - abs(i - 3) * .025], [.08, .16, .08]);
      c.horn(0xc070ff, [[.05, .88, .1], [.16, .62, .5], [.05, .5, .64]], .035, { glow: 1.2 });
    });
    this.part('jaw', 'skull', 0, -.32, .12, c => { c.box(BD, [0, -.24, .42], [.6, .16, .32]); for (const s of [-1, 1]) c.box(BD, [s * .32, -.12, .16], [.12, .3, .52], [.2, 0, 0]); for (let i = 0; i < 6; i++) c.box(B, [(i - 2.5) * .1, -.12, .55], [.075, .13, .075]); });
    this.part('robe', 'float', 0, -.1, -.12, c => { for (let k = 0; k < 2; k++) for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + k * .3, r = .5 - k * .16; c.put(new THREE.ConeGeometry(.2, 1.0 + hash(i, k, 3) * .5, 4).rotateX(PI), k ? 0x4a2f6e : C, [sin(a) * r, -.42, cos(a) * r], [cos(a) * -.16, 0, sin(a) * .16], 1, { vary: .2 }); } for (let i = 0; i < 4; i++) c.ball(BD, [0, -.1 - i * .2, .1], [.13, .1, .13]); c.ball(C, [0, .05, 0], [.66, .22, .6], { rough: .3, vary: .2 }); });
    for (const s of [-1, 1]) { this.part('hand' + s, 0, s * 1.55, 1.0, .5, c => { c.ball(B, [0, 0, 0], [.27, .13, .3], { rough: .12, vary: .06 }).rod(BD, [0, 0, -.5], .08, .12, .36, [PI / 2, 0, 0]).put(new THREE.TorusGeometry(.17, .06, 5, 9), 0xc79a3a, [0, 0, -.3], [0, 0, 0]); c.horn(B, [[-s * .22, 0, 0], [-s * .4, -.04, .16], [-s * .4, -.12, .36]], .08); }); this.part('fing' + s, 'hand' + s, 0, 0, .24, c => { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .145, L = [.9, 1.1, 1.05, .85][i]; c.horn(B, [[x, 0, 0], [x * 1.25, .05, .26 * L], [x * 1.35, -.06, .5 * L], [x * 1.3, -.26, .66 * L]], .075, { vary: .06 }); } }); }
    this.part('ring', 'float', 0, -.1, 0, c => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = sin(a) * 1.35, z = cos(a) * 1.35; c.rod(0xe8dcc8, [x, 0, z], .07, .09, .3).spike(0xc070ff, [x, .32, z], .07, .24, [], { glow: 2 }); } });
  }
  pose(A, t) {
    const P = this.p, dk = this.dead, bob = sin(t * 1.8) * .1, up = this.to('up', max(A.up, A.cast, A.roar), 10), sh = A.shot[1]; P.float.position.set(0, 1.28 + bob * (1 - dk) + up * .22 - A.tired * .45 - dk * .95, sh * .2); P.float.rotation.set(A.walk * .16 - up * .2 + sh * .2 + A.tired * .3, 0, sin(t * 1.1) * .04 + dk * .5);
    P.skull.rotation.set(0, sin(t * .8) * .1, sin(t * 26) * .05 * max(A.roar, A.cast * .5)); P.jaw.rotation.x = .08 + max(A.roar, A.cast * .8, sh) * .62 + abs(sin(t * 1.2)) * .05 + A.tired * .3; P.robe.rotation.set(A.walk * .3, sin(t * .7) * .25, 0); P.ring.rotation.y = t * (.8 + up * 2); P.ring.position.y = -.1 + sin(t * 2.3) * .06;
    for (const s of [-1, 1]) { const h = P['hand' + s], f = P['fing' + s], i = s < 0 ? 0 : 1; h.userData.h.set(s * (1.55 - sh * .5 + up * .1), max(.3, 1.0 + sin(t * 1.8 + s * 1.3) * .12 + up * .95 - A.tired * .6 - dk * .75), .5 + sh * .8 - up * .2); const q = this.flung(i, h.userData.h); home(h, q); const fl = !!this.thr[i]; h.rotation.set(fl ? .2 : -up * 1.2 + sh * -.9, s * -.2, s * (.25 + up * .2)); f.rotation.x = (fl ? .1 : .35 + sin(t * 2.2 + s) * .14 - up * .5) + A.tired * .5; const k = fl ? 1.7 : 1; h.scale.setScalar(this.to('hs' + s, k, 9)); }
  }
}
/* 밤까마귀 벨카: 해골 가면을 쓴 거대한 까마귀 */
class Crow extends Rig {
  build() {
    this.glow(0xff3a30, 3); const F = 0x3c3c58, F2 = 0x565a86, F3 = 0x2a2940, Y = 0xd79a2c, B = 0xe6dcc6;
    this.part('body', 0, 0, 1.02, 0, c => { c.ball(F, [0, 0, 0], [.5, .48, .82], { rough: .06, vary: .16 }, [-.18, 0, 0], 2); for (let i = 0; i < 26; i++) { const a = (i % 7 - 3) * .36, k = (i / 7 | 0) * .17; c.spike(i % 2 ? F2 : F, [sin(a) * .4, .1 - k, .52 - k * .5 + cos(a) * .14], .12, .36, [2.5, a * .6, 0], { vary: .2 }, 4); } });
    this.part('tail', 'body', 0, .02, -.7, c => { for (let i = 0; i < 6; i++) { const a = (i - 2.5) * .17; c.box(i % 2 ? F2 : F3, [sin(a) * -.45, 0, cos(a) * -.45], [.2, .035, 1.0], [0, a, 0], { vary: .16 }); } });
    this.part('neck', 'body', 0, .26, .55, c => { c.ball(F, [0, .1, .06], [.3, .36, .32], { rough: .1, vary: .16 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; c.spike(F2, [sin(a) * .22, .02, cos(a) * .22], .09, .3, [cos(a) * 2.4, 0, -sin(a) * 2.4], { vary: .2 }, 4); } });
    this.part('head', 'neck', 0, .4, .14, c => { c.ball(F, [0, 0, 0], [.32, .3, .36], { rough: .05 }, [], 2).ball(B, [0, .06, .13], [.29, .25, .3], { rough: .06, vary: .05 }); for (const s of [-1, 1]) c.ball(0x140a10, [s * .2, .08, .28], .1, { vary: 0 }).ball(0xff5040, [s * .225, .085, .34], .05, { glow: 2.4 }).horn(B, [[s * .16, .22, .02], [s * .34, .46, -.16], [s * .36, .74, -.2]], .07); for (let i = 0; i < 5; i++) c.spike(F3, [0, .22 - i * .04, -.12 - i * .06], .06, .42, [-.8 - i * .25, 0, (i - 2) * .16], {}, 4); c.put(new THREE.ConeGeometry(.17, .86, 5).rotateX(PI / 2).translate(0, 0, .43), Y, [0, -.02, .3], [.12, 0, 0], [.8, 1, 1]); });
    this.part('beak', 'head', 0, -.1, .28, c => { c.put(new THREE.ConeGeometry(.12, .62, 4).rotateX(PI / 2).translate(0, 0, .31), 0xa8741c, [], [.05, 0, 0], [.9, .7, 1]); });
    for (const s of [-1, 1]) {
      this.part('wing' + s, 'body', s * .36, .22, .18, c => { c.horn(F, [[0, 0, 0], [s * .5, .06, .1], [s * 1.0, .02, .04]], .16); c.ball(F, [s * .5, .02, .02], [.52, .1, .2], { rough: .1 }); for (let i = 0; i < 7; i++) c.box(i % 2 ? F2 : F, [s * (.1 + i * .15), -.02 - i * .003, -.42], [.2, .03, .98 + i * .03], [.04, s * -.04 * i, 0], { vary: .16 }); });
      this.part('wtip' + s, 'wing' + s, s * 1.0, .02, .02, c => { c.horn(F, [[0, 0, 0], [s * .4, 0, 0], [s * .75, 0, -.08]], .1); for (let i = 0; i < 8; i++) { const a = i * .17, L = 1.3 - i * .06; c.box(i % 2 ? F3 : F2, [s * (.1 + i * .085 + sin(a) * L * .5), -.012 * i, -cos(a) * L * .5], [.17, .03, L], [0, -s * a, 0], { vary: .16 }); } });
      this.part('leg' + s, 0, s * .24, .72, -.04, c => { c.ball(F, [0, 0, 0], [.17, .26, .2], { rough: .1 }).rod(Y, [0, -.66, .02], .04, .05, .56).horn(Y, [[0, -.66, 0], [0, -.68, .34]], .06).horn(Y, [[0, -.66, 0], [s * .16, -.68, .28]], .06).horn(Y, [[0, -.66, 0], [-s * .16, -.68, .28]], .06).horn(Y, [[0, -.66, 0], [0, -.68, -.24]], .06); });
    }
  }
  pose(A, t) {
    const P = this.p, dk = this.dead, fly = this.to('fly', max(A.fly, A.up, A.stab[0] * .8), 7), sp = this.to('sp', max(fly, A.roar, A.cast, A.aim * .75, A.shot[1], A.spin), 11), w = sin(t * 9) * A.walk, fl = sin(t * (fly > .3 ? 15 : 7)), y = fly * (1.25 + fl * -.12);
    P.body.position.y = 1.02 + y + abs(cos(t * 9)) * .06 * A.walk + sin(t * 2) * .02 - A.tired * .22 - dk * .72; P.body.rotation.set(A.roar * -.4 + fly * .22 + A.dn * .3 + A.tired * .2, 0, w * .06 + dk * .9);
    P.neck.rotation.x = -fly * .1 + A.shot[1] * .5 - A.aim * .15 + A.tired * .7 + A.jab[1] * .9 - A.jab[0] * .4 + sin(t * 9) * .12 * A.walk; P.head.rotation.set(-A.roar * .4 + fly * -.1, sin(t * 1.3) * .3 * (1 - sp), sin(t * .7) * .14); P.beak.rotation.x = .04 + max(A.roar, A.shot[1], A.jab[0]) * .5 + A.tired * .15; P.tail.rotation.x = .12 + sin(t * 2) * .05 - fly * .25;
    for (const s of [-1, 1]) { const W = P['wing' + s], T = P['wtip' + s], f = 1 - sp, flap = fl * (fly * .75 + A.roar * .5 + .06) - A.shot[1] * .5 * 1; W.rotation.set(f * .12, s * f * 1.12 + s * A.shot[1] * -.5, s * (flap + sp * .3 - f * .6 - dk * .6)); T.rotation.set(0, s * f * .62, s * (flap * .7 + sp * .1 - f * .3)); W.scale.setScalar(1 + sp * .16); const L = P['leg' + s]; L.position.y = .72 + y - A.tired * .1 - dk * .3; L.position.z = -.04 + s * w * .22; L.rotation.x = fly * .9 - s * w * .4; }
  }
}
/* 서리 거수 할그림: 등에 빙산을 진 매머드 */
class Mammoth extends Rig {
  build() {
    this.glow(0x58c8ff, 2.4); const F = 0x7288ae, F2 = 0x56698e, F3 = 0x9db4d6, I = 0xaee6ff, T = 0xe9f3f6;
    this.part('body', 0, 0, 1.2, -.12, c => {
      c.ball(F, [0, 0, 0], [.74, .66, 1.02], { rough: .08, vary: .14 }, [], 2).ball(F3, [0, .42, .42], [.52, .4, .5], { rough: .12, vary: .14 }, [], 2); for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) { const a = (i + r * .5) / 18 * TAU; c.put(new THREE.ConeGeometry(.15, .56, 4).rotateX(PI), [F, F2, F3][(i + r) % 3], [sin(a) * (.68 + r * .03), -.02 - r * .2, cos(a) * (.94 + r * .02)], [cos(a) * -.12, 0, sin(a) * .12], 1, { vary: .16 }); }
      for (const [x, y, z, r, h, a, b] of [[0, .5, -.1, .24, 1.15, -.15, .02], [-.3, .42, .12, .18, .85, .1, .35], [.32, .42, .05, .19, .9, 0, -.38], [.1, .44, -.5, .2, .8, -.5, -.1], [-.24, .4, -.42, .16, .7, -.4, .3], [.02, .55, .4, .15, .6, .35, 0], [-.5, .3, -.15, .13, .55, 0, .75], [.52, .3, -.2, .13, .55, 0, -.78]]) c.spike(I, [x, y, z], r, h, [a, 0, b], { glow: .12, vary: .14 }, 5);
    });
    this.part('tail', 'body', 0, .1, -.98, c => { c.horn(F2, [[0, 0, 0], [0, -.25, -.16], [0, -.62, -.2]], .08).ball(F2, [0, -.66, -.2], [.08, .16, .08]); });
    this.part('head', 'body', 0, .3, .92, c => {
      c.ball(F, [0, .06, .1], [.47, .5, .44], { rough: .08, vary: .12 }, [], 2).ball(F3, [0, .44, .06], [.34, .3, .32], { rough: .2, vary: .16 }).box(I, [0, .26, .46], [.4, .46, .12], [-.3, 0, PI / 4], { glow: .06 }).spike(I, [0, .5, .4], .1, .5, [.2, 0, 0], { glow: .2 });
      for (const s of [-1, 1]) { c.spike(I, [s * .2, .56, .3], .08, .44, [.1, 0, s * -.35], { glow: .2 }).ball(0x101820, [s * .33, .1, .4], .085, { vary: 0 }).ball(0x9fe8ff, [s * .345, .1, .45], .05, { glow: 2.4 }); c.horn(T, [[s * .24, -.24, .32], [s * .46, -.55, .66], [s * .6, -.6, 1.12], [s * .5, -.36, 1.5], [s * .26, -.02, 1.62]], .15, { vary: .05, glow: .08 }); }
    });
    for (const s of [-1, 1]) this.part('ear' + s, 'head', s * .42, .14, .02, c => { c.ball(F2, [s * .2, -.12, 0], [.26, .36, .07], { rough: .15 }); });
    let pr = 'head'; for (let i = 0; i < 5; i++) { const r = .19 - i * .025; this.part('tr' + i, pr, 0, i ? -.27 : -.2, i ? 0 : .42, c => { c.rod(i % 2 ? F2 : F, [0, -.29, 0], r * .86, r, .32); if (i === 4) c.ball(F3, [0, -.3, 0], .08); }); pr = 'tr' + i; }
    for (const [n, x, z] of [['a', -.44, .55], ['b', .44, .55], ['c', -.44, -.72], ['d', .44, -.72]]) this.part('leg' + n, 0, x, 1.0, z, c => { c.rod(F, [0, -.72, 0], .27, .22, .8, [], { rough: .06 }).rod(F2, [0, -1.0, 0], .24, .29, .32).ball(I, [0, -.93, .2], [.2, .08, .1], { glow: .1 }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; c.put(new THREE.ConeGeometry(.1, .4, 4).rotateX(PI), F2, [sin(a) * .24, -.38, cos(a) * .24], [], 1, { vary: .2 }); } });
  }
  pose(A, t) {
    const P = this.p, dk = this.dead, run = max(A.walk, A.fly), sp = A.fly ? 13 : 6, w = t * sp, rear = this.to('rear', max(A.up, A.roar * .55, A.cast * .35), 9), dn = A.dn; P.body.position.set(0, 1.2 + rear * .42 - dn * .14 + abs(sin(w)) * .06 * run + sin(t * 1.5) * .015 - A.tired * .16 - dk * .55, -.12 - rear * .2); P.body.rotation.set(-rear * .55 + dn * .14 + A.tired * .08, 0, sin(w) * .035 * run + dk * 1.1);
    P.head.rotation.set(-rear * .25 + dn * .35 + A.stab[0] * .4 + A.fly * .3 + A.tired * .4 + A.jab[1] * -.5, (A.sweep[0] - A.sweep[1] * 1.8) * .6 + sin(t * .8) * .08, sin(t * 24) * .04 * A.roar); P.tail.rotation.z = sin(t * 2.6) * .3; const curl = max(A.roar, A.cast, A.shot[1]); for (let i = 0; i < 5; i++) P['tr' + i].rotation.x = (i ? .1 : -.1) - curl * (i ? .42 : .75) + sin(t * 1.7 - i * .6) * .09 - A.fly * .2; for (const s of [-1, 1]) P['ear' + s].rotation.y = s * (-.3 + sin(t * 2.2) * .12 + A.roar * -.6);
    for (const [n, o, f] of [['a', 0, 1], ['b', PI, 1], ['c', PI, 0], ['d', 0, 0]]) { const L = P['leg' + n], q = sin(w + o) * .5 * run; L.rotation.x = q - (f ? rear * .9 : 0) + (f ? dn * .2 : 0); L.position.y = 1.0 + (f ? rear * .95 : 0) - dn * .05 + max(0, cos(w + o)) * .1 * run - dk * .2; L.position.z = L.userData.h.z + (f ? rear * -.1 : rear * .1); L.rotation.z = dk * .6 * (L.userData.h.x > 0 ? 1 : .4); }
  }
}
/* 잿불룡 이그나르: 금관을 쓴 채 용이 되어 버린 왕 */
class Dragon extends Rig {
  build() {
    this.glow(0xff5a10, 3.4); const S = 0x3a2a2e, S2 = 0x544046, S3 = 0x231a1f, E = 0xff7a20, G = 0xe8b040, BN = 0xc9b8a0, MB = 0x8a2c1c;
    this.part('body', 0, 0, 1.12, 0, c => { c.ball(S, [0, 0, 0], [.58, .54, .96], { rough: .07, vary: .16 }, [], 2).ball(E, [0, -.1, .16], [.46, .48, .72], { glow: .5, vary: .2 }, [], 1); for (let i = 0; i < 5; i++) c.box(S2, [0, -.42 + abs(i - 2) * .04, .66 - i * .3], [.6 - abs(i - 2) * .06, .12, .24], [0, 0, 0]); for (let i = 0; i < 7; i++) c.spike(i % 2 ? S2 : BN, [0, .42 - abs(i - 2.5) * .035, .62 - i * .24], .1, .42 - abs(i - 2.5) * .04, [-.45, 0, 0], {}, 4); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) c.box(S2, [s * (.5 - abs(i % 3 - 1) * .03), .22 - (i % 3) * .2, .5 - (i / 3 | 0) * .42], [.08, .2, .36], [.2, 0, s * (.3 - (i % 3) * .4)], { vary: .2 }); });
    let pr = 'body'; for (let i = 0; i < 4; i++) { const r = .34 - i * .045; this.part('nk' + i, pr, 0, i ? .02 : .2, i ? .3 : .74, c => { c.rod(S, [0, 0, 0], r * .9, r, .36, [PI / 2, 0, 0], { vary: .16 }, 8).rod(E, [0, -.05, .01], r * .78, r * .85, .34, [PI / 2, 0, 0], { glow: .5 }, 8).spike(BN, [0, r * .8, .12], .07, .3, [-.5, 0, 0], {}, 4); }); pr = 'nk' + i; }
    this.part('head', 'nk3', 0, .05, .34, c => {
      c.box(S, [0, .06, .14], [.5, .34, .48], [0, 0, 0]).box(S2, [0, .1, .56], [.36, .2, .56], [.1, 0, 0]).box(S, [0, .16, .82], [.3, .14, .2], [.2, 0, 0]).ball(S, [0, .1, -.05], [.32, .28, .3], { rough: .1 });
      for (const s of [-1, 1]) { c.box(S3, [s * .2, .28, .3], [.2, .1, .34], [.15, 0, s * -.35]).ball(0xffe060, [s * .235, .17, .36], [.06, .055, .1], { glow: 2.4 }).ball(E, [s * .09, .2, .92], .04, { glow: 1.6 }).horn(BN, [[s * .2, .24, -.05], [s * .38, .44, -.4], [s * .46, .5, -.85], [s * .36, .7, -1.15]], .11).horn(BN, [[s * .28, .05, -.05], [s * .5, .06, -.3], [s * .56, .16, -.56]], .07); for (let i = 0; i < 4; i++) c.put(new THREE.ConeGeometry(.035, .14, 4).rotateX(PI), 0xfff0dc, [s * .16, -.02, .42 + i * .13], []); }
      c.put(new THREE.CylinderGeometry(.27, .25, .13, 9, 1, true), G, [0, .36, .02], [-.12, 0, 0]); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; c.spike(G, [sin(a) * .26, .4, .02 + cos(a) * .26], .065, .26, [], { glow: .12 }, 4); }
    });
    this.part('jaw', 'head', 0, -.07, .1, c => { c.box(S2, [0, -.06, .4], [.3, .1, .72]).box(E, [0, .0, .36], [.22, .05, .62], [], { glow: 1.5 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) c.spike(0xfff0dc, [s * .13, -.02, .3 + i * .13], .03, .12, [], {}, 4); });
    for (const s of [-1, 1]) {
      this.part('wing' + s, 'body', s * .36, .32, .3, c => { c.horn(S2, [[0, 0, 0], [s * .5, .3, -.05], [s * 1.05, .42, -.1]], .14).tri(MB, [[0, 0, 0], [s * 1.05, .42, -.1], [s * .8, .02, -1.05], [0, 0, 0], [s * .8, .02, -1.05], [s * .1, -.06, -.85]], { vary: .14, glow: .1 }).horn(S2, [[s * 1.05, .42, -.1], [s * .92, .2, -.6], [s * .8, .02, -1.05]], .05).spike(BN, [s * 1.05, .42, -.1], .06, .28, [.6, 0, 0], {}, 4); });
      this.part('wtip' + s, 'wing' + s, s * 1.05, .42, -.1, c => { const q = [[s * 1.5, .0, -.3], [s * 1.2, -.1, -1.0], [s * .55, -.22, -1.25], [s * -.25, -.4, -.95]]; for (let i = 0; i < 3; i++) c.tri(i % 2 ? MB : 0x9a3520, [[0, 0, 0], q[i], q[i + 1]], { vary: .14, glow: .1 }); for (let i = 0; i < 3; i++) c.horn(S2, [[0, 0, 0], q[i].map(v => v * .5), q[i]], .06); });
    }
    pr = 'body'; for (let i = 0; i < 6; i++) { const r = .3 - i * .043; this.part('tl' + i, pr, 0, i ? 0 : -.02, i ? -.38 : -.82, c => { c.rod(S, [0, 0, 0], r * .84, r, .44, [-PI / 2, 0, 0], { vary: .16 }, 7).spike(i % 2 ? BN : S2, [0, r * .8, -.16], .07, .28 - i * .02, [-.5, 0, 0], {}, 4); if (i === 5) c.box(E, [0, 0, -.52], [.34, .05, .34], [0, PI / 4, 0], { glow: 1.1 }); }); pr = 'tl' + i; }
    for (const [n, x, z] of [['a', -.46, .5], ['b', .46, .5], ['c', -.48, -.5], ['d', .48, -.5]]) this.part('leg' + n, 0, x, .95, z, c => { c.ball(S, [0, 0, 0], [.22, .34, .28], { rough: .1 }).rod(S2, [0, -.8, .02], .11, .17, .62).ball(S, [0, -.84, .1], [.18, .11, .24], { rough: .1 }); for (let i = 0; i < 3; i++) c.put(new THREE.ConeGeometry(.045, .22, 4).rotateX(PI / 2), BN, [(i - 1) * .11, -.88, .38], []); });
  }
  pose(A, t) {
    const P = this.p, dk = this.dead, fly = this.to('fly', max(A.fly, A.jump[0], A.stab[0] * .4), 7), w = t * 7, run = A.walk, rear = this.to('rear', max(A.slam[0], A.roar * .6, A.cast * .45), 9), dn = A.dn, sw = A.sweep, y = fly * (1.0 + sin(t * 11) * -.1), sp = this.to('sp', max(fly, rear, .32 + this.hot * .12), 6), fl = sin(t * (fly > .3 ? 11 : 2.2));
    P.body.position.y = 1.12 + y + rear * .3 - dn * .15 + abs(sin(w)) * .05 * run + sin(t * 1.7) * .02 - A.tired * .3 - dk * .7; P.body.rotation.set(-rear * .4 + dn * .15 + fly * .1, 0, sin(w) * .04 * run + dk * .7);
    const br = this.to('br', max(A.cast, A.shot[1], A.roar), 10); for (let i = 0; i < 4; i++) { const k = P['nk' + i]; k.rotation.set((i < 2 ? -.48 : .3) + (i < 2 ? -rear * .12 : 0) + A.shot[1] * .2 + dn * .16 + A.tired * .24 + (i > 1 ? br * .12 : 0) - fly * (i < 2 ? -.2 : .06), sin(t * 1.1 - i * .5) * .07 + (sw[0] - sw[1] * 1.7) * .16, 0); }
    P.head.rotation.set(.28 - br * .18 - rear * .2 + fly * -.1, sin(t * .9) * .1, sin(t * 25) * .04 * A.roar); P.jaw.rotation.x = .06 + br * .55 + A.tired * .2; for (let i = 0; i < 6; i++) P['tl' + i].rotation.set((i ? -.02 : .12) + sin(t * 1.3 - i * .5) * .03 - dk * .02, sin(t * 1.5 - i * .6) * (.12 + run * .06) + (sw[1] - sw[0]) * .3, 0);
    for (const s of [-1, 1]) { const f = 1 - sp, q = fl * (fly * .7 + .08) + rear * .25; P['wing' + s].rotation.set(f * .3, s * f * .75, s * (q + sp * .22 - A.tired * .4 - dk * .7)); P['wtip' + s].rotation.set(0, s * f * 1.05, s * (q * .6 - f * .5)); P['wing' + s].scale.setScalar(1.12); }
    for (const [n, o, f] of [['a', 0, 1], ['b', PI, 1], ['c', PI, 0], ['d', 0, 0]]) { const L = P['leg' + n]; L.position.y = .95 + y + (f ? rear * .55 : 0) + max(0, cos(w + o)) * .1 * run - A.tired * .12 - dk * .3; L.rotation.x = sin(w + o) * .45 * run + fly * .8 - (f ? rear * .7 - dn * .3 + (n === 'b' ? sw[0] * 1.1 - sw[1] * .5 : 0) : 0); }
  }
}
export const BOSS = { b_keeper: Keeper, b_necro: Necro, b_hunter: Crow, b_jarl: Mammoth, b_king: Dragon };

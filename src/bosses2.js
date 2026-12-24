// 구역마다 하나씩 더 있는 보스 다섯의 몸. bosses.js 의 조각 빚기를 그대로 쓴다
import * as THREE from 'three';
import { Rig, K, home } from './bosses.js';
const { sin, cos, max, min, exp, PI, abs, hypot, atan2 } = Math, TAU = PI * 2;
const both = f => { f(-1); f(1); };

/* 뼈지네 오스카: 이름 잃은 뼈가 서로를 붙들고 한 몸이 된 것. 마디가 머리를 따라 흐르고, 멈추면 똬리를 튼다 */
const SEG = 8;
class Pede extends Rig {
  build() {
    this.glow(0x58e0c8, 3); const B = 0xded2b6, D = 0xa89a80, X = 0x5c5148;
    this.part('head', 0, 0, .8, .3, c => {
      c.ball(B, [0, .12, 0], [.62, .46, .66], { rough: .05, vary: .06 }, [], 2).box(B, [0, -.1, .5], [.6, .3, .44], [.1, 0, 0]);
      both(s => { c.ball(0x141014, [s * .3, .16, .5], [.17, .16, .16], { vary: 0 }, [], 1).ball(0x6cf0d8, [s * .3, .15, .62], .075, { glow: 2.4 }, [], 1).ball(0x6cf0d8, [s * .48, .3, .36], .05, { glow: 2 }, [], 1); c.horn(D, [[s * .3, .44, -.1], [s * .62, .8, -.2], [s * .7, 1.2, -.02], [s * .52, 1.5, .3]], .12); });
      for (let i = 0; i < 6; i++) c.spike(B, [(i - 2.5) * .11, -.22, .68], .05, .2, [PI, 0, 0], {}, 4);
    });
    both(s => this.part('fang' + s, 'head', s * .42, -.14, .42, c => c.horn(X, [[0, 0, 0], [s * .34, -.04, .3], [s * .3, -.08, .72], [s * -.02, -.1, 1.0]], .15).horn(B, [[s * .3, -.08, .7], [s * -.04, -.1, 1.04]], .07)));
    for (let i = 0; i < SEG; i++) { const k = 1 - i * .075; this.part('s' + i, 0, 0, .62, -.6 - i * .55, c => {
      c.ball(i % 2 ? B : D, [0, .02, 0], [.44 * k, .36 * k, .36], { rough: .14, vary: .1 }).spike(B, [0, .28 * k, -.05], .13 * k, .56 * k, [-.45, 0, 0], {}, 4).ball(0x58e0c8, [0, .02, .26], [.2 * k, .16 * k, .1], { glow: .8 });
      both(s => { c.horn(B, [[s * .3 * k, .16, 0], [s * .78 * k, .2, .04], [s * .86 * k, -.12, .1], [s * .5 * k, -.3, .14]], .085); }); if (i === SEG - 1) c.horn(X, [[0, .1, -.2], [0, .55, -.55], [0, 1.0, -.5], [0, 1.25, -.15]], .16); });
      both(s => this.part('l' + s + i, 's' + i, s * .36 * k, -.04, 0, c => c.horn(D, [[0, 0, 0], [s * .55 * k, .28, 0], [s * .95 * k, -.55, .06]], .085))); }
  }
  reset() { super.reset(); this.tr = null; }
  pose(A, t) {
    const P = this.p, dk = this.dead, R = this.root, s = R.scale.x || 1, a = R.rotation.y, ca = cos(a), sa = sin(a), X = R.position.x, Z = R.position.z, D = .56 * s, sink = this.to('sink', A.sink, A.sink ? 6 : 14), up = this.to('up', max(A.up, A.roar, A.cast * .8), 9), bite = A.sweep[1] + A.jab[1] + A.stab[0] * .4 + A.shot[1];
    if (!this.tr || hypot(this.tr[0][0] - X, this.tr[0][1] - Z) > 9 * s) this.tr = Array.from({ length: SEG }, (_, i) => [X - sa * D * (i + 1), Z - ca * D * (i + 1)]);
    const still = this.to('still', A.walk || A.stab[0] || A.fly ? 0 : 1, 3), T = this.tr; let px = X, pz = Z;
    for (let i = 0; i < SEG; i++) { const q = T[i]; if (still > .05) { const b = a + PI + (i - 1) * .72 + sin(t * .6) * .15, r = (.95 + i * .07) * s, k = 1 - exp(-3.2 * still * this.dt); q[0] += (X + sin(b) * r - q[0]) * k; q[1] += (Z + cos(b) * r - q[1]) * k; } const dx = q[0] - px, dz = q[1] - pz, d = hypot(dx, dz) || .01, k = still > .5 ? min(1, D * 1.25 / d) : D / d; q[0] = px + dx * k; q[1] = pz + dz * k;
      const S = P['s' + i], wx = (q[0] - X) / s, wz = (q[1] - Z) / s, f = atan2(px - q[0], pz - q[1]) - a, lift = up * max(0, 1.1 - i * .34), w = t * 13 - i * .9; S.position.set(wx * ca - wz * sa, .62 + lift + abs(sin(w * .5)) * .05 * A.walk + sin(t * 2 - i * .7) * .03 - sink * (2.6 - i * .05) - dk * .3, wx * sa + wz * ca); S.rotation.set(-up * max(0, .5 - i * .12), f, sin(t * 1.7 - i * .8) * .08 + dk * (i % 2 ? .9 : -.9));
      for (const k of [-1, 1]) P['l' + k + i].rotation.set(sin(w + (k > 0 ? PI : 0)) * (.12 + .5 * A.walk), 0, k * (sin(w + (k > 0 ? PI : 0)) * .16 * A.walk + lift * .4 - dk * .8)); px = q[0]; pz = q[1]; }
    P.head.position.set(sin(t * 1.4) * .06, .8 + up * 1.35 - A.tired * .35 - sink * 2.9 - dk * .45 - bite * .2, .3 + bite * .65 - A.up * .3); P.head.rotation.set(-up * .35 + bite * .4 + A.tired * .5 + sink * .9, sin(t * .9) * .14 * (1 - A.walk), sin(t * 23) * .06 * A.roar + dk * .8);
    for (const k of [-1, 1]) P['fang' + k].rotation.y = k * (.14 + max(A.roar, A.cast, A.sweep[0], A.jab[0]) * .8 + sin(t * 3) * .06 - bite * .3);
  }
}

/* 굶주린 궤짝 골로: 창고의 커다란 보물 상자. 뚜껑이 입이고 혀는 쇠사슬이다 */
class Chest extends Rig {
  build() {
    this.glow(0xffb030, 3.2); const W = 0x6e4428, W2 = 0x543120, M = 0xb98a34, IR = 0x4c4a54, T = 0xf2e6cc, G = 0xffc23a;
    for (const [n, x, z] of [['a', -.72, .42], ['b', .72, .42], ['c', -.72, -.42], ['d', .72, -.42]]) this.part('leg' + n, 0, x, .5, z, c => c.rod(IR, [0, -.42, 0], .13, .2, .46).ball(M, [0, -.4, .08], [.26, .13, .32], { rough: .1 }));
    this.part('box', 0, 0, .5, 0, c => {
      for (let i = 0; i < 5; i++) c.box(i % 2 ? W : W2, [0, .1 + i * .19, .74], [2.1, .18, .12]).box(i % 2 ? W2 : W, [0, .1 + i * .19, -.74], [2.1, .18, .12]); both(s => { for (let i = 0; i < 5; i++) c.box(i % 2 ? W2 : W, [s * 1.04, .1 + i * .19, 0], [.12, .18, 1.5]); c.box(M, [s * .92, .48, .79], [.24, 1.0, .12]).box(M, [s * .92, .48, -.79], [.24, 1.0, .12]).box(M, [s * 1.1, .48, .7], [.1, 1.0, .24]).ball(M, [s * .92, .72, .87], .07).ball(M, [s * .92, .24, .87], .07); });
      c.box(W2, [0, .02, 0], [2.1, .12, 1.5]).box(0x1a0d10, [0, .5, 0], [1.98, .5, 1.36], [], { vary: 0 }).box(M, [0, .92, .8], [2.2, .1, .12]);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .2 + (i % 5) * .15; c.put(new THREE.CylinderGeometry(.13, .13, .05, 8), G, [sin(a) * r * 1.3, .8 + (i % 3) * .05, cos(a) * r * .7], [sin(i) * .5, 0, cos(i) * .5], 1, { glow: .25 }); }
      for (let i = 0; i < 9; i++) c.spike(T, [(i - 4) * .23, .94, .74], .1, .36 + (i % 2) * .16, [.12, 0, 0], {}, 4); both(s => { for (let i = 0; i < 4; i++) c.spike(T, [s * 1.0, .94, .4 - i * .3], .09, .32, [0, 0, s * -.1], {}, 4); });
    });
    this.part('lid', 'box', 0, .98, -.74, c => {
      for (let i = 0; i < 7; i++) { const a = (i + .5) / 7 * PI; c.box(i % 2 ? W : W2, [0, sin(a) * .56, .74 - cos(a) * .74], [2.12, .36, .12], [a - PI / 2, 0, 0]); } both(s => { for (let i = 0; i < 7; i++) { const a = (i + .5) / 7 * PI; c.box(M, [s * .92, sin(a) * .62, .74 - cos(a) * .8], [.24, .4, .1], [a - PI / 2, 0, 0]); } c.put(new THREE.CylinderGeometry(.72, .72, .1, 12, 1, false, 0, PI).rotateZ(PI / 2).rotateX(-PI / 2), W2, [s * 1.0, .02, .74], [0, 0, 0], [1, .8, 1]); });
      for (let i = 0; i < 8; i++) c.spike(T, [(i - 3.5) * .24, 0, 1.44], .1, .34 + (i % 2) * .18, [PI - .12, 0, 0], {}, 4);
      both(s => c.ball(0x1a0d10, [s * .42, .48, 1.32], [.27, .24, .16], { vary: 0 }).ball(G, [s * .42, .47, 1.44], [.14, .15, .08], { glow: 2.4 }).box(IR, [s * .44, .74, 1.34], [.54, .13, .22], [.2, 0, s * .32])); c.box(IR, [0, .12, 1.52], [.34, .4, .1]).ball(0x120a0c, [0, .12, 1.58], [.08, .1, .04]);
    });
    for (let i = 0; i < 7; i++) this.part('t' + i, 0, 0, .9, .5, c => c.put(new THREE.TorusGeometry(.17, .06, 5, 9), 0xa83a44, [], [i % 2 ? PI / 2 : 0, PI / 2, 0], [1, 1, 1.5], { glow: .15 }).ball(0xd8505a, [0, 0, 0], .09));
  }
  pose(A, t) {
    const P = this.p, dk = this.dead, jy = A.jump[0] ? sin(min(1, A.jump[0]) * PI * .5) : 0, w = t * 9, open = this.to('open', max(A.roar, A.cast, A.sweep[0], A.shot[0] ? .8 : 0, A.shot[1] * .9, A.up * .7, A.tired * .45, A.spin), 14), sn = max(A.sweep[1], A.jab[1], A.dn), hop = abs(sin(w * .5)) * .22 * A.walk; this.sp = A.spin ? (this.sp || 0) + this.dt * 11 : (this.sp || 0) * .88;
    const y = .5 + hop + jy * 1.3 - A.dn * .2 - A.tired * .12 - dk * .3; P.box.position.y = y; P.box.rotation.set(-A.up * .3 + sn * .22 + A.walk * .06, this.sp + (A.sweep[0] - A.sweep[1] * 1.4) * .45, sin(w * .5) * .09 * A.walk + sin(t * 27) * .03 * A.roar + dk * .25); P.box.scale.set(1 + A.dn * .1, 1 - A.dn * .14 + jy * .08, 1 + A.dn * .1);
    P.lid.rotation.x = -.16 - open * .95 + sn * .16 - abs(sin(t * 1.3)) * .07 - dk * 1.2; for (const [n, o] of [['a', 0], ['b', PI], ['c', PI], ['d', 0]]) { const L = P['leg' + n]; L.position.y = .5 + hop + jy * 1.25 + max(0, sin(w + o)) * .16 * A.walk - dk * .1; L.rotation.x = sin(w + o) * .5 * A.walk + jy * .5; }
    const lick = A.shot[1] > 0 ? 1 : 0, L = this.to('lick', lick ? 5.6 : open * .75, lick ? 26 : 9); for (let i = 0; i < 7; i++) { const q = P['t' + i], f = (i + 1) / 7; q.position.set(sin(t * 5 - i * .8) * .1 * f, y + .52 + (lick ? -.25 * f : sin(open * 2 + i * .3) * .12 - f * f * .35 * open), .3 + L * f); q.rotation.x = -.2 * f; q.visible = open > .1 || L > .5; }
  }
}

/* 통곡하는 고목 브란: 묘원의 나무가 뿌리를 뽑고 일어섰다. 옹이가 얼굴이다 */
class Tree extends Rig {
  build() {
    this.glow(0xff8a3a, 3); const B = 0x8a6a50, B2 = 0x6e5342, B3 = 0xa3836a, MO = 0x7c9048, E = 0xffa040, LF = 0x9c3f2a;
    this.part('body', 0, 0, .3, 0, c => {
      c.rod(B, [0, 0, 0], .5, .78, 1.1, [], { rough: .1, vary: .16 }, 9).rod(B2, [0, 1.0, -.03], .44, .52, .75, [.05, 0, .06], { rough: .12, vary: .16 }, 9); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; c.horn(i % 2 ? B3 : B2, [[sin(a) * .62, 0, cos(a) * .62], [sin(a + .12) * .52, .8, cos(a + .12) * .52], [sin(a + .2) * .42, 1.7, cos(a + .2) * .42]], .12); }
      both(s => c.ball(0x160c08, [s * .24, 1.12, .46], [.17, .22, .12], { vary: 0 }, [0, 0, s * .35]).ball(E, [s * .24, 1.1, .54], [.075, .1, .05], { glow: 2.4 }).box(B3, [s * .27, 1.4, .5], [.4, .13, .2], [.1, 0, s * -.42])); c.ball(MO, [-.4, .75, .4], [.24, .13, .2], { rough: .3 }).ball(MO, [.42, 1.62, .15], [.26, .12, .24], { rough: .3 }).horn(B3, [[0, .98, .5], [0, .8, .78], [.03, .72, .98]], .1);
    });
    this.part('jaw', 'body', 0, .62, .5, c => { c.ball(0x160c08, [0, 0, .02], [.3, .24, .16], { vary: 0 }).ball(E, [0, -.02, .1], [.17, .12, .06], { glow: .9 }); for (let i = 0; i < 5; i++) c.spike(B3, [(i - 2) * .11, .2, .14], .05, .2, [PI, 0, 0], {}, 4).spike(B3, [(i - 2) * .11, -.2, .14], .05, .16, [], {}, 4); });
    this.part('crown', 'body', 0, 1.6, 0, c => { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3, q = [sin(a), cos(a)], h = .9 + (i % 3) * .3; c.horn(i % 2 ? B : B2, [[q[0] * .2, 0, q[1] * .2], [q[0] * .6, h * .55, q[1] * .55], [q[0] * .75, h, q[1] * .6], [q[0] * 1.15, h * 1.35, q[1] * .95]], .15).horn(B2, [[q[0] * .6, h * .55, q[1] * .55], [q[0] * 1.1, h * .72, q[1] * .9]], .07).horn(B2, [[q[0] * .75, h, q[1] * .6], [q[0] * .5, h * 1.5, q[1] * .3]], .06); for (let k = 0; k < 3; k++) c.ball(k ? LF : 0xb8612c, [q[0] * (.9 + k * .18), h * (1.02 + k * .16), q[1] * (.75 + k * .1)], [.2, .1, .17], { rough: .4, vary: .2 }, [k, a, 0], 0); } });
    both(s => { this.part('arm' + s, 'body', s * .5, 1.35, .1, c => c.horn(B, [[0, 0, 0], [s * .5, .16, .08], [s * .95, 0, .2]], .2)); this.part('fore' + s, 'arm' + s, s * .92, .01, .18, c => { c.horn(B2, [[0, 0, 0], [s * .28, -.4, .28], [s * .3, -.85, .6]], .17); for (let i = 0; i < 4; i++) c.horn(B3, [[s * .3, -.8, .56], [s * (.12 + i * .15), -1.05, .82], [s * (.05 + i * .17), -1.35, .98]], .07); c.ball(MO, [s * .2, -.24, .1], [.16, .1, .16], { rough: .3 }); }); });
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .25; this.part('rt' + i, 0, sin(a) * .45, .42, cos(a) * .45, c => c.horn(i % 2 ? B : B2, [[0, 0, 0], [sin(a) * .5, .1, cos(a) * .5], [sin(a) * .95, -.28, cos(a) * .95], [sin(a + .3) * 1.5, -.36, cos(a + .3) * 1.5]], .2)); }
  }
  pose(A, t) {
    const P = this.p, dk = this.dead, up = this.to('up', max(A.up, A.cast, A.roar * .8), 9), dn = max(A.dn, A.jab[1]), sw = A.sweep, br = sin(t * 1.3); P.body.position.y = .3 + br * .02 + abs(sin(t * 4)) * .05 * A.walk - A.tired * .15 - dk * .2; P.body.rotation.set(-up * .14 + dn * .24 + A.tired * .28 + dk * 1.25, (sw[0] - sw[1] * 1.7) * .75 + A.spin * t * 11 % TAU, br * .03 + sin(t * 4) * .06 * A.walk);
    P.jaw.scale.set(1, .55 + max(A.roar, A.cast, A.shot[1]) * 1.3 + abs(sin(t * .8)) * .2, 1); P.crown.rotation.set(sin(t * .9) * .04 + dn * .2 - up * .12, sin(t * .5) * .07, sin(t * 1.1) * .05 + sin(t * 24) * .04 * A.roar);
    for (const s of [-1, 1]) { P['arm' + s].rotation.set(-up * .5 + dn * .7, s * (sw[0] * .2 - .1), s * (up * 1.15 - .25 + br * .05 - A.tired * .35 - dn * .1)); P['fore' + s].rotation.set(-up * .9 + dn * .5 - sw[1] * .7 + sin(t * 1.5 + s) * .08, 0, s * (up * .5 + sw[1] * .5)); }
    for (let i = 0; i < 7; i++) { const r = P['rt' + i], w = sin(t * 5 + i * 2.4); r.position.y = .42 + max(0, w) * .14 * A.walk; r.rotation.set(w * .1 * A.walk, w * .2 * A.walk + sin(t + i) * .03, 0); }
  }
}

/* 얼어붙은 종 칸티온: 성당의 큰 종. 울리다 만 채로 얼어붙은 종소리가 몸이 되었다 */
class Bell extends Rig {
  build() {
    this.glow(0x7fdcff, 2.8); const M = 0x5f7ea6, M2 = 0x486286, G = 0xc9a24a, I = 0xb4ebff, DK = 0x101a2a;
    this.part('bell', 0, 0, 2.5, 0, c => {
      const prof = [[.02, .06], [.42, .02], [.62, -.18], [.7, -.55], [.78, -.95], [.95, -1.3], [1.22, -1.55], [1.26, -1.68], [1.1, -1.66], [.86, -1.3], [.6, -.5]].map(([x, y]) => new THREE.Vector2(x, y)); c.put(new THREE.LatheGeometry(prof, 18), M, [], [], 1, { vary: .1 });
      for (const [y, r] of [[-.3, .68], [-1.12, .87], [-1.6, 1.25]]) c.put(new THREE.TorusGeometry(r, .055, 5, 20).rotateX(PI / 2), G, [0, y, 0]); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; if (cos(a) > .55) continue; c.box(M2, [sin(a) * .75, -.7, cos(a) * .75], [.14, .55, .08], [0, a, 0]); }
      both(s => c.ball(DK, [s * .29, -.62, .64], [.2, .23, .1], { vary: 0 }, [0, s * .4, s * .3]).ball(0x9fe8ff, [s * .29, -.62, .73], [.1, .12, .05], { glow: 2.3 })); for (const [a, b] of [[[.12, -.95, .8], [.3, -1.2, .92]], [[.3, -1.2, .92], [.14, -1.42, 1.08]], [[.14, -1.42, 1.08], [.3, -1.62, 1.24]]]) c.horn(0x9fe8ff, [a, b, b], .05, { glow: 1.6 });
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2; c.spike(I, [sin(a) * (.38 + (i % 2) * .16), -.06 - (i % 2) * .16, cos(a) * (.38 + (i % 2) * .16)], .15, .6 + (i % 3) * .3, [cos(a) * .42, 0, -sin(a) * .42], { glow: .14 }); } c.put(new THREE.TorusGeometry(.24, .08, 6, 12), G, [0, .2, 0]); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.spike(I, [sin(a) * 1.2, -1.66, cos(a) * 1.2], .09, .26 + (i % 3) * .16, [PI, 0, 0], { glow: .14 }, 4); }
    });
    this.part('clap', 'bell', 0, -.5, 0, c => c.rod(M2, [0, -1.25, 0], .06, .06, 1.25).ball(G, [0, -1.36, 0], [.3, .34, .3], {}, [], 2).ball(0x9fe8ff, [0, -1.44, .16], [.17, .17, .17], { glow: 1.1 }));
    both(s => this.part('post' + s, 0, s * 1.75, 0, -.1, c => { c.spike(I, [0, 0, 0], .34, 2.9, [0, .3, s * .1], { glow: .08, vary: .14 }, 6).spike(I, [s * .34, 0, .2], .22, 1.5, [.12, 0, s * -.22], { glow: .1 }, 5).spike(0x86c4e6, [-s * .3, 0, -.12], .2, 1.2, [-.1, 0, s * .25], { glow: .1 }, 5); for (let i = 0; i < 6; i++) c.put(new THREE.TorusGeometry(.11, .035, 5, 8), 0x3c4660, [s * (-.22 - i * .22), 2.5 + i * .06, .04], [0, i % 2 ? PI / 2 : 0, PI / 2]); }));
    this.part('halo', 0, 0, 1.6, 0, c => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.put(new THREE.OctahedronGeometry(.17), I, [sin(a) * 2.1, sin(i * 2) * .2, cos(a) * 2.1], [0, a, 0], [.7, 2, .7], { glow: .25 }); } });
  }
  pose(A, t) {
    const P = this.p, dk = this.dead, up = this.to('up', max(A.up, A.jump[0], A.cast * .4), 9), dn = A.dn, ring = this.to('ring', max(A.roar, A.cast, A.sweep[0], A.sweep[1], A.shot[1], A.fly), 5), sw = sin(t * 3.2) * (.1 + ring * .42) + (A.sweep[0] - A.sweep[1] * 2) * .5; P.bell.position.y = 2.5 + sin(t * 1.4) * .07 + up * .9 - dn * .75 - A.tired * .45 - dk * .75; P.bell.rotation.set(A.walk * .2 + A.shot[1] * .3 - A.shot[0] * .2 + dk * .5 + sin(t * 1.9) * .04, A.spin ? t * 9 % TAU : 0, sw + dk * .4); P.bell.scale.set(1 + dn * .1, 1 - dn * .12, 1 + dn * .1);
    P.clap.rotation.set(sin(t * 2.7) * .16, 0, sin(t * 3.2 - 1.1) * (.16 + ring * .5)); P.halo.rotation.y = t * (.5 + ring * 2.4); P.halo.position.y = 1.6 + sin(t * 1.7) * .12 - dk; P.halo.scale.setScalar(1 + ring * .18 - dk * .6);
    for (const s of [-1, 1]) { const p = P['post' + s]; p.position.y = sin(t * 1.4 + s) * .05 + up * .35 - dk * 1.4; p.position.z = -.1 + s * sin(t * 6) * .14 * A.walk; p.rotation.z = s * (-.06 * up + dn * .1); }
  }
}

/* 걷는 용광로 무스펠: 이름을 태우던 용광로가 네 다리로 일어섰다 */
class Kiln extends Rig {
  build() {
    this.glow(0xff6a18, 3.4); const I = 0x4b4650, I2 = 0x36323c, R = 0x7a4a38, G = 0xb8893c, H = 0xff7a20;
    this.part('body', 0, 0, 1.55, 0, c => {
      c.ball(I, [0, 0, 0], [1.05, .92, 1.0], { rough: .03, vary: .1 }, [], 2).put(new THREE.TorusGeometry(1.03, .1, 6, 20).rotateX(PI / 2), G, [0, .12, 0]).put(new THREE.TorusGeometry(.8, .1, 6, 18).rotateX(PI / 2), I2, [0, .66, 0]).rod(I2, [0, .62, -.05], .6, .74, .3, [], {}, 12).ball(H, [0, .9, -.05], [.56, .12, .56], { glow: 1.3 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.ball(G, [sin(a) * 1.1, .12, cos(a) * 1.1], .075); } c.box(0x180806, [0, -.14, .84], [1.12, .6, .3], [.1, 0, 0], { vary: 0 }).box(H, [0, -.2, .93], [.96, .38, .16], [.1, 0, 0], { glow: 1.3 });
      for (let i = 0; i < 7; i++) c.box(I2, [(i - 3) * .17, -.14, 1.06], [.055, .58, .07], [.1, 0, 0]); c.box(I2, [0, .2, 1.02], [1.3, .13, .2], [.1, 0, 0]).box(I2, [0, -.48, .96], [1.24, .13, .2], [.1, 0, 0]); both(s => c.ball(0x180806, [s * .42, .44, .78], [.2, .16, .14], { vary: 0 }).ball(0xffd060, [s * .42, .44, .87], [.12, .08, .07], { glow: 2.4 }).box(I2, [s * .44, .62, .8], [.48, .12, .26], [.3, 0, s * -.36]).box(H, [s * .92, -.16, .42], [.06, .5, .07], [0, 0, s * .3], { glow: .9 }).box(H, [s * .98, -.05, -.2], [.06, .4, .07], [0, 0, s * -.2], { glow: .9 }));
      for (const [x, z, h, r] of [[-.42, -.5, 1.0, .17], [.42, -.5, .8, .17], [0, -.72, 1.25, .2]]) c.rod(R, [x, .55, z], r * .85, r, h, [-.14, 0, x * -.25], {}, 8).put(new THREE.TorusGeometry(r, .05, 5, 10).rotateX(PI / 2), G, [x + x * h * .24, .55 + h * .98, z - h * .14]).ball(H, [x + x * h * .24, .55 + h * .98, z - h * .14], [r * .7, .06, r * .7], { glow: 1.4 });
    });
    both(s => { this.part('arm' + s, 'body', s * 1.05, .1, .12, c => c.ball(I2, [0, 0, 0], .24, {}, [], 1).rod(I, [s * .05, .02, 0], .12, .15, .62, [0, 0, s * -1.25]).ball(G, [s * .64, .2, 0], .17, {}, [], 1)); this.part('ham' + s, 'arm' + s, s * .64, .2, 0, c => { c.rod(I, [0, -.12, .02], .09, .12, .8, [PI / 2 + .5, 0, 0]).box(I2, [0, -.42, .8], [.52, .62, .52], [.4, 0, 0]).box(G, [0, -.42, .8], [.56, .14, .56], [.4, 0, 0]).box(H, [0, -.71, .69], [.4, .06, .4], [.4, 0, 0], { glow: 1.1 }); }); });
    for (const [n, x, z] of [['a', -.72, .55], ['b', .72, .55], ['c', -.72, -.6], ['d', .72, -.6]]) this.part('leg' + n, 0, x, 1.2, z, c => { const s = Math.sign(x), q = Math.sign(z); c.ball(G, [0, 0, 0], .2, {}, [], 1).rod(I, [0, 0, 0], .11, .14, .55, [q * .5, 0, s * -1.1]).ball(I2, [s * .5, .26, q * .18], .16, {}, [], 1).horn(I2, [[s * .5, .28, q * .18], [s * .72, -.4, q * .3], [s * .7, -1.1, q * .32]], .17).box(I, [s * .7, -1.1, q * .34], [.4, .18, .46]); });
  }
  pose(A, t) {
    const P = this.p, dk = this.dead, w = t * 6, up = this.to('up', max(A.up, A.roar * .7), 10), dn = A.dn, ch = max(A.cast, A.shot[1]), sh = sin(t * 31) * .012 * (1 + ch * 3), jy = A.jump[0]; P.body.position.set(sh, 1.55 + abs(sin(w)) * .07 * A.walk + sin(t * 2.2) * .02 + up * .22 + jy * .9 - dn * .3 - A.tired * .4 - dk * .75, A.shot[1] * -.25); P.body.rotation.set(-up * .16 + dn * .2 - ch * .08 + A.tired * .16, (A.sweep[0] - A.sweep[1] * 1.7) * .6 + (A.spin ? t * 10 % TAU : 0), sin(w) * .05 * A.walk + dk * .35); const pf = 1 + sin(t * 3.4) * .012 + ch * .06; P.body.scale.set(pf, 2 - pf, pf);
    for (const s of [-1, 1]) { P['arm' + s].rotation.set(-up * 1.5 + dn * .55 + sin(t * 1.6 + s) * .06, s * (A.sweep[0] * .3 - A.sweep[1] * .5), s * (up * .4 - A.tired * .4 - dk * .5)); P['ham' + s].rotation.set(-up * .7 + dn * .5 + s * sin(w) * .16 * A.walk, 0, 0); }
    for (const [n, o] of [['a', 0], ['b', PI], ['c', PI], ['d', 0]]) { const L = P['leg' + n], q = sin(w + o) * A.walk; L.position.y = 1.2 + max(0, q) * .22 + jy * .8 - A.tired * .15 - dk * .35; L.rotation.set(-cos(w + o) * .22 * A.walk, 0, dk * .3 * Math.sign(L.userData.h.x)); }
  }
}
export const BOSS2 = { b_pede: Pede, b_chest: Chest, b_tree: Tree, b_bell: Bell, b_kiln: Kiln };

// 공격 동작. 원본 동작에서 무기가 실제로 휘둘러지는 구간만 골라 타격 순간에 맞추고, 몸 전체를 함께 싣는다.
//   k: 원본 동작의 시각 [준비 시작, 휘두르기 시작, 휘두르기 끝, 마무리]. 거꾸로 적으면 반대로 휘두른다
//   dir: 무기가 도는 쪽(1 오른쪽에서 왼쪽, -1 왼쪽에서 오른쪽, 0 찌르기), tilt: 칼자국이 기운 정도
//   tw 비틀기, ln 숙이기, lg 내딛기(그림만 나갔다 돌아온다. 실제 위치는 그대로다), up 솟구치기
import * as THREE from 'three';
const { min, max } = Math;
export const MO = {
  sliceR: { c: '1H_Melee_Attack_Slice_Horizontal', k: [.08, .18, .34, .5], dir: -1, tilt: .12, tw: .75, ln: .16, lg: .5 },
  sliceL: { c: '1H_Melee_Attack_Slice_Horizontal', k: [.46, .34, .18, .06], dir: 1, tilt: -.12, tw: .75, ln: .16, lg: .5 },
  diag: { c: '1H_Melee_Attack_Slice_Diagonal', k: [.12, .27, .46, .75], dir: -1, tilt: .45, tw: .7, ln: .26, lg: .5 },
  chop: { c: '1H_Melee_Attack_Chop', k: [.3, .46, .63, .95], dir: 1, tilt: -1.05, tw: .4, ln: .32, lg: .8, up: .22 },
  slice2: { c: '2H_Melee_Attack_Slice', k: [.08, .3, .5, .9], dir: -1, tilt: .1, tw: .95, ln: .2, lg: .5 },
  chop2: { c: '2H_Melee_Attack_Chop', k: [.3, .66, .88, 1.35], dir: -1, tilt: 1.05, tw: .4, ln: .34, lg: .8, up: .4 },
  spin2: { c: '2H_Melee_Attack_Spinning', k: [0, .01, .62, .66], dir: -1, tilt: 0, tw: .3, ln: .14, lg: .2 },
  dual: { c: 'Dualwield_Melee_Attack_Slice', k: [.34, .5, .8, 1.05], dir: -1, tilt: .2, tw: .55, ln: .34, lg: .7 },
  dualchop: { c: 'Dualwield_Melee_Attack_Chop', k: [.28, .42, .9, 1.2], dir: 1, tilt: -.5, tw: .55, ln: .3, lg: .85, up: .2 },
  stab: { c: 'Dualwield_Melee_Attack_Stab', k: [.08, .3, .46, .9], dir: 0, tw: 0, ln: .4, lg: 1 },
  throw: { c: 'Throw', k: [.3, .6, .79, 1.15], dir: 1, tw: .65, ln: .4, lg: .55 },
  bash: { c: 'Block_Attack', k: [.08, .3, .46, .9], dir: 0, tw: 0, ln: .3, lg: .8 },
  shoot: { c: 'Spellcast_Shoot', k: [0, .02, .28, .7], dir: 0, tw: 0, ln: .3, lg: .35 },
  raise: { c: 'Spellcast_Raise', k: [0, .1, .36, 1.6], dir: 0, tw: 0, ln: -.16, lg: 0, up: .3 },
  long: { c: 'Spellcast_Long', k: [.3, 1.1, 1.5, 2.3], dir: 0, tw: 0, ln: .3, lg: .3 },
};
// 기술은 원본 동작 이름으로 고른다
export const BYCLIP = Object.fromEntries(['chop', 'chop2', 'dual', 'dualchop', 'stab', 'throw', 'bash', 'shoot', 'raise', 'long', 'sliceR'].map(k => [MO[k].c, k]));
export const swingTime = (hit, d) => { const S = max(.07, min(.15, d * .27)); return { S, T0: max(.03, hit - S * .55) }; };
const out = t => 1 - (1 - t) ** 3, io = t => t * t * (3 - 2 * t), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

export class Strike {
  constructor(M, hit, dur, lo, pw) { const { S, T0 } = swingTime(hit, dur); Object.assign(this, { M, T0, T1: T0 + S, D: max(dur * 1.18, T0 + S + .12), lo, pw, t: 0 }); }
  get live() { return this.t > this.T0 - .02 && this.t < this.T1 + .03; }
  // 지금 원본 동작의 어느 시각을 보여 줄지
  clip() { const [a, b, c, d] = this.M.k, t = this.t; return t < this.T0 ? a + (b - a) * out(t / this.T0) : t < this.T1 ? b + (c - b) * ((t - this.T0) / (this.T1 - this.T0)) : c + (d - c) * io(min(1, (t - this.T1) / (this.D - this.T1))); }
  pose(A) {
    const t = this.t, w = out(min(1, t / this.T0)), s = out(max(0, min(1, (t - this.T0) / (this.T1 - this.T0)))), r = io(max(0, min(1, (t - this.T1 - .03) / (this.D - this.T1 - .03)))), M = this.M, p = this.pw, m = A.model, f = this.lo ? 1 : .45;
    const tw = M.dir * M.tw * p * (-.5 * w + 1.15 * s - .65 * r); if (this.lo) m.rotation.y = tw; else { m.rotation.y = 0; A.bones.spine?.quaternion.premultiply(Q.setFromAxisAngle(UP, tw)); }
    m.rotation.x = M.ln * p * f * (-.45 * w + 1.35 * s - .9 * r); m.position.z = M.lg * p * f * (-.3 * w + 1.2 * s - .9 * r); if (M.up) this.y = M.up * p * f * w * (1 - s);
    const q = 1 + .07 * w * (1 - s) - .11 * s * (1 - r); m.scale.set(1 + (1 - q) * .6, q, 1 + (1 - q) * .6); const g = 1 + .32 * w * (1 - r); for (const h of ['handslotr', 'handslotl']) A.bones[h]?.scale.setScalar(g);
  }
}
export function relax(A) { const m = A.model; m.rotation.set(0, 0, 0); m.position.x = m.position.z = 0; m.scale.setScalar(1); for (const h of ['handslotr', 'handslotl']) A.bones[h]?.scale.setScalar(1); }

// 무기 끝이 지나간 길을 그대로 따라가는 빛의 띠
const N = 22, V = new THREE.Vector3();
export class Ribbon {
  constructor(color) {
    const g = this.g = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix); this.p = new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage); this.c = new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('color', this.c);
    this.m = new THREE.Mesh(g, Ribbon.mat ||= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = 7; this.m.visible = false; this.s = []; this.col = new THREE.Color(color);
  }
  add(bone, y0, y1, t) { const e = bone.matrixWorld, a = V.set(0, y0, 0).applyMatrix4(e).toArray(), b = V.set(0, y1, 0).applyMatrix4(e).toArray(); this.s.push({ a, b, t }); if (this.s.length > N) this.s.shift(); }
  update(t, k) {
    const s = this.s; while (s.length && t - s[0].t > .15) s.shift(); this.m.visible = s.length > 2; if (!this.m.visible) return; const P = this.p.array, C = this.c.array;
    for (let i = 0; i < N; i++) { const q = s[min(i, s.length - 1)], f = max(0, 1 - (t - q.t) / .15) ** 1.5 * k * (i / s.length + .15); P.set(q.a, i * 6); P.set(q.b, i * 6 + 3); const c = this.col; for (let j = 0; j < 2; j++) { const u = f * (j ? 2.2 : .35), o = i * 6 + j * 3; C[o] = (c.r * .6 + .4) * u; C[o + 1] = (c.g * .6 + .4) * u; C[o + 2] = (c.b * .6 + .4) * u; } }
    this.p.needsUpdate = this.c.needsUpdate = true;
  }
}
// 무기 길이 [손 가까이, 끝]. 왼손 무기는 도적만 든다
export const BLADE = { knight: [.35, 1.44], barbarian: [.75, 1.3], mage: [.8, 1.3], rogue: [.2, .98] };

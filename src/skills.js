// 기술 표. 원정은 기본 공격만으로 시작하고, 보상으로 기술을 골라 세 칸(우클릭, Q, 궁극기)에 넣는다.
// 새 기술은 여기에 한 줄 더하면 고르기 창, 야영지 목록, 조작, 연출까지 따라간다.
//   h 영웅, s 칸(0 우클릭, 1 Q, 2 궁극기), n 이름, d 설명, ic 아이콘, an 동작, dur 동작 길이, at 첫 타격까지의 시간(동작을 여기에 맞춘다), cd 재사용(초), mul 공격력 배수
//   mv 내 몸의 움직임: dash 돌진, leap 도약, blink 순간이동, spin 돌면서 이동, aim 조준한 곳에 시전(rg 최대 거리), 없으면 제자리
//   inv 무적 시간, snd 누를 때 소리, ring 조준한 곳에 미리 보여 줄 범위
//   run(w, p, i, A, k): 방장의 전투 계산. k.m 배수(단계 반영), k.g 범위, k.u 회복·보호막 배수, k.P() 공격력, k.o 궁극기 표시
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, circ = (x, z, r) => ({ t: 'circle', x, z, r });
export const SLOTS = [{ k: 'rmb', n: '우클릭 기술', key: '우클릭' }, { k: 'q', n: 'Q 기술', key: 'Q' }, { k: 'ult', n: '궁극기', key: 'R' }];
export const SKILL_MAX = 3;
export const lvMul = l => 1 + .35 * (l - 1), lvCd = l => 1 - .08 * (l - 1);

// 갔다가 같은 길로 돌아오는 탄환
const boomerang = (w, i, k, x, z, a, spd, ttl, r, dmg, o) => w.shoot(i, k, x, z, a, spd, ttl, r, dmg, { ...o, pierce: 99, end: (X, Z) => w.shoot(i, k, X - sin(a) * .9, Z - cos(a) * .9, a + Math.PI, spd, ttl, r, dmg, { ...o, pierce: 99 }) });
const line = (x, z, a, r, W) => ({ t: 'line', x, z, a, r, w: W });

export const SKILLS = {
  /* ───── 기사 ───── */
  K1: { h: 'knight', s: 0, n: '방패 돌진', d: '앞으로 돌진하며 부딪힌 적을 날리고 기절시킵니다. 돌진 중에는 무적입니다.', ic: 'shield', an: 'Block_Attack', dur: .42, at: .05, cd: 3.6, mul: 2.2, mv: 'dash', dist: 6.5, inv: .35, snd: 'dash', trail: 1,
    run(w, p, i, A, k) { w.after(.05, () => w.area(line(A.x, A.z, A.a, 7.5, 1.5 * k.g), k.P() * k.m, i, { kb: 11, stun: .9 })); } },
  K2: { h: 'knight', s: 0, n: '방패 던지기', d: '방패를 던집니다. 적을 꿰뚫고 돌아오며 한 번 더 때립니다.', ic: 'disc', an: 'Throw', dur: .45, at: .14, cd: 3.4, mul: 1.35, snd: 'throw', assist: 1,
    run(w, p, i, A, k) { w.after(.14, () => boomerang(w, i, 9, A.x + sin(A.a), A.z + cos(A.a), A.a, 22, .5, 1.1 * k.g, k.P() * k.m, { kb: 4, stun: .35 })); } },
  K3: { h: 'knight', s: 0, n: '대지 가르기', d: '검을 내리꽂아 앞으로 길게 땅을 가릅니다. 멀리 있는 적도 맞습니다.', ic: 'crack', an: '1H_Melee_Attack_Chop', dur: .58, at: .24, cd: 4, mul: 2.7, snd: 'swing2',
    run(w, p, i, A, k) { w.after(.24, () => { w.x('crackl', A.x, A.z, A.a); w.area(line(A.x, A.z, A.a, 12, 1.4 * k.g), k.P() * k.m, i, { kb: 6, stun: .4 }); }); } },
  K4: { h: 'knight', s: 0, n: '방패 강타', d: '앞의 적을 방패로 내리쳐 1.4초 기절시키고 보호막 15를 얻습니다.', ic: 'bash', an: 'Block_Attack', dur: .4, at: .14, cd: 3.8, mul: 2.1, snd: 'swing2', assist: 1,
    run(w, p, i, A, k) { w.after(.14, () => { w.x('shock', p.x + sin(A.a) * 2.4, p.z + cos(A.a) * 2.4, 3 * k.g); w.area({ t: 'cone', x: p.x, z: p.z, a: A.a, r: 4.6 * k.g, arc: 1.15 }, k.P() * k.m, i, { kb: 7, stun: 1.4 }); w.shield(p, 15 * k.u); }); } },
  K5: { h: 'knight', s: 1, n: '수호의 함성', d: '모든 동료에게 보호막 35를 주고 주변 적을 밀쳐냅니다.', ic: 'horn', an: 'Cheer', dur: .6, at: .22, cd: 8.5, mul: 1.96,
    run(w, p, i, A, k) { w.after(.22, () => { w.x('cry', p.x, p.z, 6); w.area(circ(p.x, p.z, 6 * k.g), k.P() * k.m, i, { kb: 12, stun: .5 }); for (const q of w.alive) w.shield(q, 35 * k.u); }); } },
  K6: { h: 'knight', s: 1, n: '신성한 땅', d: '5초 동안 발밑을 축성합니다. 안에 선 동료는 회복하고 적은 불탑니다.', ic: 'halo', an: 'Spellcast_Raise', dur: .5, at: .2, cd: 11, mul: 0.59,
    run(w, p, i, A, k) { const x = A.x, z = A.z, r = 5 * k.g; w.after(.2, () => { w.ev('z', x, z, r, 5, 2); w.ticks(5, .5, () => { w.area(circ(x, z, r), k.P() * k.m, i, { np: 1 }); for (const q of w.alive) if (hyp(q.x - x, q.z - z) < r) w.heal(q, q.st.maxhp * .012 * k.u); }); }); } },
  K7: { h: 'knight', s: 1, n: '검기 난무', d: '사방으로 관통하는 검기 여덟 개를 날립니다.', ic: 'burst', an: '1H_Melee_Attack_Slice_Horizontal', dur: .5, at: .18, cd: 6, mul: 2.8, snd: 'swing2',
    run(w, p, i, A, k) { w.after(.18, () => { for (let q = 0; q < 8; q++) { const a = A.a + q / 8 * TAU; w.shoot(i, 4, p.x + sin(a), p.z + cos(a), a, 19, .5, 1.3 * k.g, k.P() * k.m, { kb: 4, pierce: 99, np: q > 0 }); } }); } },
  K8: { h: 'knight', s: 1, n: '강철 의지', d: '보호막 45를 두르고, 2초 뒤 모인 힘을 터뜨려 주변을 휩씁니다.', ic: 'bomb', an: 'Cheer', dur: .4, at: 2, cd: 8.5, mul: 5.04, snd: 'block',
    run(w, p, i, A, k) { w.shield(p, 45 * k.u); w.x('cry', p.x, p.z, 2.6); w.after(2, () => { if (p.down) return; w.x('slam', p.x, p.z, 5.2 * k.g); w.area(circ(p.x, p.z, 5.2 * k.g), k.P() * k.m, i, { kb: 10, stun: .6 }); }); } },
  K9: { h: 'knight', s: 2, n: '심판의 검', d: '하늘에서 거대한 검 다섯 자루가 차례로 떨어집니다.', ic: 'sword', an: 'Spellcast_Raise', dur: .9, at: .45, mul: 5, mv: 'aim',
    run(w, p, i, A, k) { for (let q = 0; q < 5; q++) w.after(.45 + q * .3, () => { const e = w.near(A.tx, A.tz, 11) || { x: A.tx + (w.R() - .5) * 5, z: A.tz + (w.R() - .5) * 5 }, X = e.x, Z = e.z; w.x('sword', X, Z, 3.6); w.after(.28, () => w.area(circ(X, Z, 3.6), k.P() * k.m, i, { ...k.o, kb: 7, stun: .6 })); }); } },
  KA: { h: 'knight', s: 2, n: '천벌의 빛', d: '조준한 방향으로 굵은 빛줄기를 여덟 번 쏟아붓습니다.', ic: 'beam', an: 'Spellcast_Long', dur: 1.0, at: .4, mul: 2.2, mv: 'aim',
    run(w, p, i, A, k) { for (let q = 0; q < 8; q++) w.after(.4 + q * .17, () => { if (p.down) return; w.x('holyl', p.x, p.z, p.a); w.area(line(p.x, p.z, p.a, 17, 2.1), k.P() * k.m, i, { ...k.o, kb: 3 }); }); } },
  KB: { h: 'knight', s: 2, n: '불멸의 군기', d: '모든 동료가 체력 30%를 회복하고 보호막 60을 얻습니다. 주변 적은 기절합니다.', ic: 'flag', an: 'Cheer', dur: .8, at: .4, mul: 8,
    run(w, p, i, A, k) { w.after(.4, () => { w.x('cry', p.x, p.z, 9); w.x('slam', p.x, p.z, 8); w.area(circ(p.x, p.z, 8.5), k.P() * k.m, i, { ...k.o, kb: 9, stun: 1.6 }); for (const q of w.alive) { w.heal(q, q.st.maxhp * .3 * k.u); w.shield(q, 60 * k.u); } }); } },

  /* ───── 야만전사 ───── */
  B1: { h: 'barbarian', s: 0, n: '도약 강타', d: '조준한 곳으로 뛰어올라 땅을 내려칩니다.', ic: 'leap', an: '2H_Melee_Attack_Chop', dur: .62, at: .42, cd: 4.4, mul: 2.9, mv: 'leap', dist: 8, inv: .42, snd: 'swing2', ring: 4.2,
    run(w, p, i, A, k) { w.after(.42, () => { w.x('slam', A.tx, A.tz, 4.2 * k.g); w.area(circ(A.tx, A.tz, 4.2 * k.g), k.P() * k.m, i, { kb: 9, stun: .5 }); }); } },
  B2: { h: 'barbarian', s: 0, n: '도끼 던지기', d: '도끼를 크게 돌려 던집니다. 적을 꿰뚫고 손으로 돌아옵니다.', ic: 'axe', an: 'Throw', dur: .5, at: .16, cd: 3.8, mul: 1.45, snd: 'throw', assist: 1,
    run(w, p, i, A, k) { w.after(.16, () => boomerang(w, i, 10, A.x + sin(A.a), A.z + cos(A.a), A.a, 19, .55, 1.4 * k.g, k.P() * k.m, { kb: 4 })); } },
  B3: { h: 'barbarian', s: 0, n: '갈라진 땅', d: '도끼를 내려찍어 세 갈래로 땅을 부숩니다.', ic: 'crack', an: '2H_Melee_Attack_Chop', dur: .66, at: .3, cd: 4.4, mul: 2.1, snd: 'swing2',
    run(w, p, i, A, k) { w.after(.3, () => { for (const q of [-.42, 0, .42]) { w.x('crackl', A.x, A.z, A.a + q); w.area(line(A.x, A.z, A.a + q, 12, 1.25 * k.g), k.P() * k.m, i, { kb: 7, stun: .35, np: q !== 0 }); } }); } },
  B4: { h: 'barbarian', s: 0, n: '황소 돌진', d: '길게 들이받아 적을 멀리 날립니다. 맞힌 적 하나마다 체력 2%를 회복합니다.', ic: 'charge', an: 'Running_A', dur: .42, at: .06, cd: 4.6, mul: 2.4, mv: 'dash', dist: 9, inv: .35, snd: 'dash', trail: 1,
    run(w, p, i, A, k) { w.after(.06, () => { const n = w.area(line(A.x, A.z, A.a, 10, 1.7 * k.g), k.P() * k.m, i, { kb: 15, stun: .5 }); w.heal(p, p.st.maxhp * .02 * k.u * Math.min(6, n)); }); } },
  B5: { h: 'barbarian', s: 1, n: '회오리', d: '2.4초 동안 돌면서 주변을 계속 벱니다. 움직일 수 있고, 받는 피해가 35% 줄어듭니다.', ic: 'whirl', an: '2H_Melee_Attack_Spinning', dur: 2.4, at: .12, cd: 6.5, mul: 0.87, mv: 'spin', snd: 'swing2',
    run(w, p, i, A, k) { p.spin = 2.4; for (let t = .12; t < 2.4; t += .2) w.after(t, () => { if (!p.down && p.spin > 0) w.area(circ(p.x, p.z, 4 * k.g), k.P() * k.m, i, { kb: 1.5 }); }); } },
  B6: { h: 'barbarian', s: 1, n: '전쟁의 포효', d: '주변 적을 1.2초 기절시키고 체력 10%를 회복합니다.', ic: 'horn', an: 'Cheer', dur: .6, at: .22, cd: 8, mul: 2.24,
    run(w, p, i, A, k) { w.after(.22, () => { w.x('roar', p.x, p.z, 7); w.area(circ(p.x, p.z, 7 * k.g), k.P() * k.m, i, { kb: 4, stun: 1.2 }); w.heal(p, p.st.maxhp * .1 * k.u); }); } },
  B7: { h: 'barbarian', s: 1, n: '피의 맹세', d: '체력 8%를 바쳐 4초 동안 공격 속도 +45%, 피해 +30%, 준 피해의 3% 회복.', ic: 'heart', an: 'Cheer', dur: .35, at: .12, cd: 9.5, mul: 1.68, snd: 'roar',
    run(w, p, i, A, k) { p.hp = Math.max(1, p.hp - p.st.maxhp * .08); p.rage = Math.max(p.rage, 4 * k.u); w.x('rage', p.x, p.z, 3.5); w.area(circ(p.x, p.z, 3.5 * k.g), k.P() * k.m, i, { kb: 8 }); } },
  B8: { h: 'barbarian', s: 1, n: '땅울림', d: '발을 굴러 점점 넓어지는 충격파를 네 번 일으킵니다.', ic: 'quake', an: '2H_Melee_Attack_Chop', dur: .5, at: .2, cd: 6.5, mul: 1.61, snd: 'swing2',
    run(w, p, i, A, k) { for (let q = 0; q < 4; q++) w.after(.2 + q * .22, () => { const r = (3 + q * 1.5) * k.g; w.x('shock', A.x, A.z, r); w.area(circ(A.x, A.z, r), k.P() * k.m, i, { kb: 3, stun: .3, np: q > 0 }); }); } },
  B9: { h: 'barbarian', s: 2, n: '광폭화', d: '9초 동안 공격 속도 +45%, 피해 +30%, 준 피해의 3%를 회복합니다.', ic: 'fire', an: 'Cheer', dur: .7, at: .3, mul: 2,
    run(w, p, i, A, k) { p.rage = 9 * k.u; w.after(.3, () => { w.x('rage', p.x, p.z, 5); w.area(circ(p.x, p.z, 5), k.P() * k.m, i, { ...k.o, kb: 12 }); }); } },
  BA: { h: 'barbarian', s: 2, n: '세상 쪼개기', d: '온 힘을 다해 내려찍어 방 끝까지 불길을 가릅니다. 불길은 세 번 터집니다.', ic: 'crack', an: '2H_Melee_Attack_Chop', dur: .9, at: .42, mul: 6.5, mv: 'aim',
    run(w, p, i, A, k) { for (let q = 0; q < 3; q++) w.after(.42 + q * .4, () => { w.x('firel', A.x, A.z, A.a); w.area(line(A.x, A.z, A.a, 23, 2.8), k.P() * k.m, i, { ...k.o, kb: q ? 3 : 10, stun: 1 }); }); } },
  BB: { h: 'barbarian', s: 2, n: '조상의 주먹', d: '3초 동안 조상의 주먹이 곁의 적을 계속 내려칩니다. 그동안 움직일 수 있습니다.', ic: 'fist', an: 'Cheer', dur: .6, at: .4, mul: 4.2,
    run(w, p, i, A, k) { for (let q = 0; q < 8; q++) w.after(.4 + q * .38, () => { if (p.down) return; const e = w.near(p.x, p.z, 10) || { x: p.x + sin(p.a) * 3, z: p.z + cos(p.a) * 3 }; w.x('slam', e.x, e.z, 3.5); w.area(circ(e.x, e.z, 3.5), k.P() * k.m, i, { ...k.o, kb: 5, stun: .5 }); }); } },

  /* ───── 마법사 ───── */
  M1: { h: 'mage', s: 0, n: '화염구', d: '조준한 곳에서 폭발해 넓은 범위를 불태웁니다.', ic: 'comet', an: 'Throw', dur: .5, at: .16, cd: 3.4, mul: 2.5, mv: 'aim', rg: 13, snd: 'cast', ring: 3.5,
    run(w, p, i, A, k) { const d = Math.max(1.5, hyp(A.tx - A.x, A.tz - A.z)); w.after(.16, () => w.shoot(i, 2, A.x + sin(A.a) * .9, A.z + cos(A.a) * .9, A.a, 21, Math.min(.85, (d - .9) / 21), .7, k.P() * k.m, { boom: 3.5 * k.g, kb: 7 })); } },
  M2: { h: 'mage', s: 0, n: '번개 창', d: '번개가 직선 위의 모든 적을 꿰뚫고 가까운 적 셋에게 튑니다.', ic: 'volt', an: 'Spellcast_Shoot', dur: .4, at: .14, cd: 3.8, mul: 2.3, snd: 'cast',
    run(w, p, i, A, k) { w.after(.14, () => { w.x('voltl', A.x, A.z, A.a); const L = line(A.x, A.z, A.a, 15, 1.1 * k.g); w.area(L, k.P() * k.m, i, { kb: 3, stun: .25 }); const e = w.near(A.x + sin(A.a) * 6, A.z + cos(A.a) * 6, 8); if (e) w.zap(e, i, 3); }); } },
  M3: { h: 'mage', s: 0, n: '얼음 파편', d: '얼음 조각 다섯 개를 부채꼴로 쏩니다. 맞은 적은 크게 느려집니다.', ic: 'shard', an: 'Spellcast_Shoot', dur: .4, at: .12, cd: 3, mul: 1.05, snd: 'ice',
    run(w, p, i, A, k) { w.after(.12, () => { for (let q = 0; q < 5; q++) w.shoot(i, 8, A.x + sin(A.a) * .9, A.z + cos(A.a) * .9, A.a + (q - 2) * .13, 24, .6, .6 * k.g, k.P() * k.m, { kb: 2, pierce: 2, slow: .45, np: q !== 2 }); }); } },
  M4: { h: 'mage', s: 0, n: '비전 구체', d: '천천히 나아가는 구체가 가까운 적을 계속 지집니다.', ic: 'orb', an: 'Spellcast_Shoot', dur: .45, at: .14, cd: 5, mul: .62, snd: 'dark',
    run(w, p, i, A, k) { w.after(.14, () => w.shoot(i, 11, A.x + sin(A.a), A.z + cos(A.a), A.a, 5.5, 2.4, .7, 0, { ghost: 1, tick: { r: 3 * k.g, every: .24, dmg: () => k.P() * k.m } })); } },
  M5: { h: 'mage', s: 1, n: '서리 고리', d: '주변 적을 얼려 1.6초 동안 멈춥니다.', ic: 'ice', an: 'Spellcast_Raise', dur: .55, at: .2, cd: 7, mul: 1.82,
    run(w, p, i, A, k) { const r = 6 * k.g; w.after(.2, () => { w.x('nova', p.x, p.z, r); w.area(circ(p.x, p.z, r), k.P() * k.m, i, { kb: 1 }); w.freezeIn(circ(p.x, p.z, r), 1.6 * k.u); }); } },
  M6: { h: 'mage', s: 1, n: '점멸 폭발', d: '조준한 곳으로 순간이동하고, 떠난 자리가 폭발합니다.', ic: 'blink', an: 'Spellcast_Raise', dur: .3, at: .12, cd: 5, mul: 3.92, mv: 'blink', dist: 8.5, inv: .4, snd: 'blink',
    run(w, p, i, A, k) { w.after(.12, () => { w.x('dark', A.x, A.z, 4.2 * k.g); w.area(circ(A.x, A.z, 4.2 * k.g), k.P() * k.m, i, { kb: 8 }); }); } },
  M7: { h: 'mage', s: 1, n: '불바다', d: '조준한 곳을 5초 동안 불태웁니다.', ic: 'fire', an: 'Throw', dur: .45, at: .25, cd: 6.5, mul: 0.62, mv: 'aim', rg: 12, snd: 'cast', ring: 4.2,
    run(w, p, i, A, k) { const x = A.tx, z = A.tz, r = 4.2 * k.g; w.after(.25, () => { w.x('fire', x, z, r); w.ev('z', x, z, r, 5, 0); w.ticks(5, .5, () => w.area(circ(x, z, r), k.P() * k.m, i, { np: 1 })); }); } },
  M8: { h: 'mage', s: 1, n: '중력 우물', d: '조준한 곳으로 적을 1.8초 동안 끌어모은 뒤 터뜨립니다.', ic: 'void', an: 'Spellcast_Raise', dur: .5, at: .2, cd: 8, mul: 3.92, mv: 'aim', rg: 12, snd: 'dark', ring: 5,
    run(w, p, i, A, k) { const x = A.tx, z = A.tz, r = 7 * k.g; w.after(.2, () => { w.ev('z', x, z, r * .7, 1.8, 3); w.ticks(1.8, .12, () => w.pull(x, z, r, 7)); w.after(1.8, () => { w.x('dark', x, z, 4.6 * k.g); w.area(circ(x, z, 4.6 * k.g), k.P() * k.m, i, { kb: 5, stun: .4 }); }); }); } },
  M9: { h: 'mage', s: 2, n: '유성우', d: '조준한 곳에 유성 열두 개를 떨어뜨립니다.', ic: 'meteor', an: 'Spellcast_Long', dur: 1.0, at: .5, mul: 2.4, mv: 'aim',
    run(w, p, i, A, k) { for (let q = 0; q < 12; q++) w.after(.5 + q * .16, () => { const a = w.R() * TAU, d = Math.sqrt(w.R()) * 5.5, X = A.tx + sin(a) * d, Z = A.tz + cos(a) * d; w.x('meteor', X, Z, 3); w.after(.45, () => w.area(circ(X, Z, 3), k.P() * k.m, i, { ...k.o, kb: 5 })); }); } },
  MA: { h: 'mage', s: 2, n: '눈보라', d: '5초 동안 나를 따라다니는 눈보라가 적을 베고, 끝날 때 모두 얼립니다.', ic: 'ice', an: 'Spellcast_Long', dur: .8, at: .4, mul: 1.25,
    run(w, p, i, A, k) { w.after(.4, () => { w.x('nova', p.x, p.z, 7.5); w.ticks(5, .4, () => { if (p.down) return; const a = w.R() * TAU, d = 2 + w.R() * 4.5; w.x('frost', p.x + sin(a) * d, p.z + cos(a) * d, 2.4); w.area(circ(p.x, p.z, 7.5), k.P() * k.m, i, { ...k.o, slow: .5 }); }); w.after(5.1, () => { w.x('nova', p.x, p.z, 8); w.freezeIn(circ(p.x, p.z, 8), 2); }); }); } },
  MB: { h: 'mage', s: 2, n: '천둥 심판', d: '3초 동안 벼락 열여섯 줄기가 가까운 적을 골라 내리칩니다.', ic: 'volt', an: 'Spellcast_Raise', dur: .8, at: .4, mul: 1.7,
    run(w, p, i, A, k) { for (let q = 0; q < 16; q++) w.after(.4 + q * .18, () => { const e = w.pick(p.x, p.z, 13); if (!e) return; const X = e.x, Z = e.z; w.x('strike', X, Z, 2.4); w.area(circ(X, Z, 2.4), k.P() * k.m, i, { ...k.o, kb: 2, stun: .3 }); }); } },

  /* ───── 도적 ───── */
  R1: { h: 'rogue', s: 0, n: '부채 단검', d: '단검 일곱 자루를 부채꼴로 던집니다.', ic: 'fan', an: 'Throw', dur: .4, at: .1, cd: 3, mul: .95, snd: 'throw', assist: 1,
    run(w, p, i, A, k) { for (let q = 0; q < 7; q++) w.after(.1 + q * .008, () => w.shoot(i, 3, A.x + sin(A.a) * .6, A.z + cos(A.a) * .6, A.a + (q - 3) * .15, 27, .48, .5 * k.g, k.P() * k.m, { kb: 2, pierce: 1 })); } },
  R2: { h: 'rogue', s: 0, n: '독병', d: '조준한 곳에 독병을 던져 4초 동안 독 웅덩이를 남깁니다.', ic: 'flask', an: 'Throw', dur: .4, at: .12, cd: 5, mul: 1.5, mv: 'aim', rg: 11, snd: 'throw', ring: 3.4,
    run(w, p, i, A, k) { const d = Math.max(1.5, hyp(A.tx - A.x, A.tz - A.z)), r = 3.4 * k.g; w.after(.12, () => w.shoot(i, 12, A.x + sin(A.a) * .6, A.z + cos(A.a) * .6, A.a, 20, Math.min(.8, (d - .6) / 20), .5, k.P() * k.m, { boom: r, fx: 'poison', kb: 2, end: (x, z) => { w.ev('z', x, z, r, 4, 1); w.ticks(4, .5, () => w.area(circ(x, z, r), k.P() * k.m * .36, i, { np: 1, slow: .25 })); } })); } },
  R3: { h: 'rogue', s: 0, n: '쌍날 던지기', d: '두 갈래로 날아간 칼날이 되돌아오며 다시 벱니다.', ic: 'twin', an: 'Dualwield_Melee_Attack_Slice', dur: .36, at: .1, cd: 3.4, mul: .95, snd: 'throw', assist: 1,
    run(w, p, i, A, k) { w.after(.1, () => { for (const q of [-.16, .16]) boomerang(w, i, 3, A.x + sin(A.a) * .6, A.z + cos(A.a) * .6, A.a + q, 25, .42, .9 * k.g, k.P() * k.m, { kb: 2, np: q > 0 }); }); } },
  R4: { h: 'rogue', s: 0, n: '급습', d: '짧게 파고들며 앞의 적을 벱니다. 파고드는 동안 무적입니다.', ic: 'charge', an: 'Dualwield_Melee_Attack_Stab', dur: .3, at: .05, cd: 2.8, mul: 2.2, mv: 'dash', dist: 5, inv: .3, snd: 'dash', trail: 1,
    run(w, p, i, A, k) { w.after(.05, () => w.area(line(A.x, A.z, A.a, 6.4, 1.5 * k.g), k.P() * k.m, i, { kb: 2 })); } },
  R5: { h: 'rogue', s: 1, n: '그림자 습격', d: '조준한 방향으로 순간이동하며 지나간 적을 벱니다. 반드시 치명타입니다.', ic: 'blink', an: 'Dualwield_Melee_Attack_Stab', dur: .32, at: .06, cd: 4.5, mul: 3.22, mv: 'blink', dist: 8.5, inv: .32, snd: 'blink', cut: 1,
    run(w, p, i, A, k) { const d = Math.max(1, hyp(A.tx - A.x, A.tz - A.z)); w.after(.06, () => w.area(line(A.x, A.z, A.a, d + .6, 1.5 * k.g), k.P() * k.m, i, { kb: 2, crit: 1 })); } },
  R6: { h: 'rogue', s: 1, n: '연막탄', d: '2.5초 동안 연막을 칩니다. 안에 있는 동료는 공격을 맞지 않습니다.', ic: 'cloud', an: 'Throw', dur: .3, at: .12, cd: 11, mul: 1.96, snd: 'blink',
    run(w, p, i, A, k) { const x = A.x, z = A.z, r = 4.2, T = 2.5 * k.u; w.x('smoke', x, z, r); w.area(circ(x, z, r), k.P() * k.m, i, { kb: 6, stun: .5 }); w.ev('z', x, z, r, T, 4); w.ticks(T, .1, n => { if (n % 5 === 0) w.x('smoke', x, z, r); for (const q of w.alive) if (hyp(q.x - x, q.z - z) < r) q.grace = Math.max(q.grace, .25); }); } },
  R7: { h: 'rogue', s: 1, n: '죽음의 표식', d: '가까운 적 셋에게 표식을 새깁니다. 1초 뒤 터지며 반드시 치명타를 입힙니다.', ic: 'skull', an: 'Dualwield_Melee_Attack_Slice', dur: .35, at: 1, cd: 6, mul: 2.66, snd: 'dark',
    run(w, p, i, A, k) { const set = new Set(); for (let q = 0; q < 3; q++) { const e = w.near(p.x, p.z, 11, null, set) || (q && w.near(p.x, p.z, 11)); if (!e) break; set.add(e.id); w.x('mark', e.x, e.z, 1.5); w.after(1 + q * .12, () => { if (e.hp <= 0) return; w.x('cut', e.x, e.z, .7); w.x('cut', e.x, e.z, -.7); w.area(circ(e.x, e.z, 2.2 * k.g), k.P() * k.m, i, { crit: 1, kb: 2, np: q > 0 }); }); } } },
  R8: { h: 'rogue', s: 1, n: '칼날 소용돌이', d: '사방으로 단검을 두 바퀴 흩뿌립니다.', ic: 'burst', an: 'Dualwield_Melee_Attack_Slice', dur: .45, at: .1, cd: 6, mul: 1.54, snd: 'throw',
    run(w, p, i, A, k) { for (let t = 0; t < 2; t++) w.after(.1 + t * .24, () => { for (let q = 0; q < 12; q++) { const a = A.a + (q + t * .5) / 12 * TAU; w.shoot(i, 3, p.x + sin(a) * .6, p.z + cos(a) * .6, a, 24, .36, .55 * k.g, k.P() * k.m, { kb: 2, pierce: 2, np: q % 4 > 0 }); } }); } },
  R9: { h: 'rogue', s: 2, n: '칼날 폭풍', d: '2초 동안 사라져 근처 적을 열네 번 벱니다. 그동안 무적입니다.', ic: 'storm', an: 'Dodge_Forward', dur: 2.0, at: .1, mul: 1.5, inv: .5, storm: 1,
    run(w, p, i, A, k) { p.storm = 2; for (let q = 0; q < 14; q++) w.after(.1 + q * .13, () => { const e = w.pick(p.x, p.z, 9); if (!e) return; w.x('cut', e.x, e.z, w.R() * TAU); w.hit(e, k.P() * k.m, i, { ...k.o, kb: 1, ang: 0 }); }); } },
  RA: { h: 'rogue', s: 2, n: '단검 비', d: '조준한 곳에 2.5초 동안 단검 스물네 자루가 쏟아집니다.', ic: 'fan', an: 'Throw', dur: .6, at: .35, mul: 1.5, mv: 'aim',
    run(w, p, i, A, k) { for (let q = 0; q < 24; q++) w.after(.35 + q * .1, () => { const e = q % 2 ? w.pick(A.tx, A.tz, 6.5) : null, a = w.R() * TAU, d = Math.sqrt(w.R()) * 5.5, X = e ? e.x : A.tx + sin(a) * d, Z = e ? e.z : A.tz + cos(a) * d; w.x('rain', X, Z, 2.1); w.area(circ(X, Z, 2.1), k.P() * k.m, i, { ...k.o, kb: 1 }); }); } },
  RB: { h: 'rogue', s: 2, n: '멈춘 시간', d: '넓은 범위의 적을 3초 동안 멈추고, 풀리는 순간 한꺼번에 벱니다.', ic: 'clock', an: 'Dualwield_Melee_Attack_Stab', dur: .5, at: 3, mul: 12, inv: .5,
    run(w, p, i, A, k) { const x = p.x, z = p.z; w.x('nova', x, z, 11); w.freezeIn(circ(x, z, 11), 3); w.after(3, () => { for (const e of [...w.enemies]) if (hyp(e.x - x, e.z - z) < 13 && e.hp > 0) { w.x('cut', e.x, e.z, w.R() * TAU); w.hit(e, k.P() * k.m, i, { ...k.o, kb: 3, ang: 0 }); } }); } },
};
export const skillsOf = (hero, slot) => Object.keys(SKILLS).filter(id => SKILLS[id].h === hero && (slot == null || SKILLS[id].s === slot));
export const skillText = (id, l) => ({ n: SKILLS[id].n, d: SKILLS[id].d + (l > 1 ? ` (${l}단계: 피해 +${Math.round((lvMul(l) - 1) * 100)}%${SKILLS[id].s < 2 ? `, 재사용 대기 -${Math.round((1 - lvCd(l)) * 100)}%` : ''})` : '') });
// 재사용 대기 시간. st: 능력치, l: 단계
export const skillCd = (id, l, st) => SKILLS[id].cd * lvCd(l) * st.cdr * (SKILLS[id].s === 1 ? Math.pow(.88, st.h2) : 1);

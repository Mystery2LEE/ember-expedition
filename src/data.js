// 게임 수치와 문구. 밸런스는 거의 이 파일만 고치면 된다.
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const SPEED = 7.6;
export const PR = 0.55; // 플레이어 반지름

// 공격 모양: cone(부채꼴) / circle(원) / line(직선) / 투사체 proj
// dur: 동작 전체 길이(초), hit: 타격이 들어가는 시점(비율), mul: 공격력 배수, kb: 밀치기
export const HEROES = {
  knight: {
    name: '기사', title: '꺼지지 않는 방패', model: 'knight', color: 0x6fb4ff, css: '#6fb4ff',
    hp: 135, atk: 21, speed: 1.0, diff: '쉬움',
    desc: '검과 방패로 앞을 여는 선봉. 동료까지 보호막으로 감쌉니다.',
    combo: [
      { anim: '1H_Melee_Attack_Slice_Horizontal', dur: .46, hit: .38, mul: 1.0, kb: 3, lunge: 2.4, shape: { t: 'cone', r: 3.3, arc: 68 * DEG } },
      { anim: '1H_Melee_Attack_Slice_Diagonal', dur: .46, hit: .38, mul: 1.05, kb: 3, lunge: 2.4, shape: { t: 'cone', r: 3.3, arc: 68 * DEG } },
      { anim: '1H_Melee_Attack_Chop', dur: .62, hit: .44, mul: 1.9, kb: 9, lunge: 3.6, shape: { t: 'cone', r: 3.9, arc: 50 * DEG } },
    ],
    rmb: { name: '방패 돌진', desc: '앞으로 돌진하며 부딪힌 적을 날리고 기절시킵니다. 돌진 중에는 무적입니다.', anim: 'Block_Attack', dur: .42, cd: 3.6, mul: 2.2, dash: 6.5 },
    q: { name: '수호의 함성', desc: '모든 동료에게 보호막 35를 주고 주변 적을 밀쳐냅니다.', anim: 'Cheer', dur: .6, cd: 10, mul: 1.4 },
    ult: { name: '심판의 검', desc: '하늘에서 거대한 검 다섯 자루가 차례로 떨어집니다.', anim: 'Spellcast_Raise', dur: .9, mul: 5 },
    h: [
      ['성벽 돌진', '방패 돌진 피해 +45%, 폭 +20%'], ['굳은 맹세', '수호의 함성 보호막 +12, 재사용 대기 -12%'], ['검기', '세 번째 베기가 관통하는 검기를 날립니다'],
    ],
  },
  barbarian: {
    name: '야만전사', title: '부러진 산의 도끼', model: 'barbarian', color: 0xff8a4a, css: '#ff8a4a',
    hp: 148, atk: 27, speed: .96, diff: '보통',
    desc: '느리지만 한 번 휘두르면 방 절반이 비는 양손도끼. 맞으면서 버팁니다.',
    combo: [
      { anim: '2H_Melee_Attack_Slice', dur: .66, hit: .42, mul: 1.15, kb: 6, lunge: 2, shape: { t: 'cone', r: 4.0, arc: 88 * DEG } },
      { anim: '2H_Melee_Attack_Chop', dur: .8, hit: .46, mul: 1.6, kb: 8, lunge: 2.6, shape: { t: 'cone', r: 4.3, arc: 48 * DEG } },
      { anim: '2H_Melee_Attack_Spinning', dur: .62, hit: .4, mul: 1.7, kb: 11, lunge: 1.4, shape: { t: 'circle', r: 4.1 } },
    ],
    rmb: { name: '도약 강타', desc: '조준한 곳으로 뛰어올라 땅을 내려칩니다.', anim: '2H_Melee_Attack_Chop', dur: .62, cd: 4.4, mul: 2.9, dash: 8 },
    q: { name: '회오리', desc: '2.4초 동안 돌면서 주변을 계속 벱니다. 움직일 수 있습니다.', anim: '2H_Melee_Attack_Spinning', dur: 2.4, cd: 9, mul: .62 },
    ult: { name: '광폭화', desc: '9초 동안 공격 속도 +45%, 피해 +30%, 준 피해의 8%를 회복합니다.', anim: 'Cheer', dur: .7, mul: 2 },
    h: [
      ['지진', '도약 강타 피해 +45%, 범위 +20%'], ['소용돌이', '회오리 피해 +40%, 적을 안쪽으로 끌어당깁니다'], ['분노의 상처', '잃은 체력 비율만큼 피해 최대 +35%'],
    ],
  },
  mage: {
    name: '마법사', title: '마지막 화로지기', model: 'mage', color: 0xb58bff, css: '#b58bff',
    hp: 130, atk: 28, speed: 1.03, diff: '보통',
    desc: '멀리서 불과 얼음을 던지는 화력 담당. 붙잡히면 약합니다.',
    combo: [
      { anim: 'Spellcast_Shoot', dur: .36, hit: .4, mul: .95, kb: 1.5, lunge: 0, proj: { spd: 25, r: .55, ttl: .75, k: 0 } },
      { anim: 'Spellcast_Shoot', dur: .36, hit: .4, mul: .95, kb: 1.5, lunge: 0, proj: { spd: 25, r: .55, ttl: .75, k: 0 } },
      { anim: '2H_Melee_Attack_Stab', dur: .56, hit: .42, mul: 1.7, kb: 6, lunge: 0, proj: { spd: 28, r: .85, ttl: .75, k: 1, pierce: 3 } },
    ],
    rmb: { name: '화염구', desc: '조준한 곳에서 폭발해 넓은 범위를 불태웁니다.', anim: 'Throw', dur: .5, cd: 3.4, mul: 2.5 },
    q: { name: '서리 고리', desc: '주변 적을 얼려 1.6초 동안 멈춥니다.', anim: 'Spellcast_Raise', dur: .55, cd: 9.5, mul: 1.3 },
    ult: { name: '유성우', desc: '조준한 곳에 유성 열두 개를 떨어뜨립니다.', anim: 'Spellcast_Long', dur: 1.0, mul: 2.4 },
    h: [
      ['큰불', '화염구 피해 +45%, 범위 +20%'], ['깊은 겨울', '서리 고리 범위 +25%, 재사용 대기 -12%'], ['갈래 주문', '기본 공격이 탄환을 더 발사합니다'],
    ],
  },
  rogue: {
    name: '도적', title: '그을린 두 자루', model: 'rogue', color: 0x6de0a0, css: '#6de0a0',
    hp: 130, atk: 17.5, speed: 1.1, diff: '어려움',
    desc: '가장 빠른 손과 발. 치명타와 순간이동으로 파고들고, 준 피해의 2%를 회복합니다.',
    combo: [
      { anim: '1H_Melee_Attack_Slice_Diagonal', dur: .3, hit: .36, mul: .95, kb: 1.5, lunge: 2.2, shape: { t: 'cone', r: 3.0, arc: 62 * DEG } },
      { anim: 'Dualwield_Melee_Attack_Slice', dur: .32, hit: .38, mul: 1.05, kb: 1.5, lunge: 2.2, shape: { t: 'cone', r: 3.0, arc: 62 * DEG } },
      { anim: 'Dualwield_Melee_Attack_Chop', dur: .46, hit: .4, mul: 1.9, kb: 6, lunge: 3.4, shape: { t: 'cone', r: 3.4, arc: 46 * DEG } },
    ],
    rmb: { name: '부채 단검', desc: '단검 일곱 자루를 부채꼴로 던집니다.', anim: 'Throw', dur: .4, cd: 3, mul: .95 },
    q: { name: '그림자 습격', desc: '조준한 방향으로 순간이동하며 지나간 적을 벱니다. 반드시 치명타입니다.', anim: 'Dualwield_Melee_Attack_Stab', dur: .32, cd: 6, mul: 2.3, dash: 8.5 },
    ult: { name: '칼날 폭풍', desc: '2초 동안 사라져 근처 적을 열네 번 벱니다. 그동안 무적입니다.', anim: 'Dodge_Forward', dur: 2.0, mul: 1.5 },
    h: [
      ['톱니 단검', '부채 단검 피해 +45%, 관통 +1'], ['긴 그림자', '그림자 습격 피해 +45%, 재사용 대기 -12%'], ['연쇄 투척', '치명타 때 가까운 적에게 단검이 날아갑니다'],
    ],
  },
};
export const HERO_IDS = Object.keys(HEROES);

export const DASH = { dist: 5.6, dur: .2, cd: 1.05, inv: .26, charges: 2 };

// 축복. el: 색 계열. co: 2인일 때만 등장. f(s, 레벨): 능력치에 적용
export const BOONS = {
  at: { n: '날 선 칼날', el: 'steel', d: l => `공격력 +${15 * l}%`, f: (s, l) => { s.dmg += .15 * l; } },
  as: { n: '빠른 손', el: 'steel', d: l => `공격 속도 +${10 * l}%`, f: (s, l) => { s.as += .10 * l; } },
  cr: { n: '급소 노출', el: 'steel', d: l => `치명타 확률 +${8 * l}%`, f: (s, l) => { s.crit += .08 * l; } },
  cd: { n: '잔혹한 일격', el: 'steel', d: l => `치명타 피해 +${30 * l}%`, f: (s, l) => { s.critd += .30 * l; } },
  ex: { n: '숨통 끊기', el: 'steel', d: l => `체력이 ${8 + 4 * l}% 아래인 적을 즉시 처치 (보스 제외)`, f: (s, l) => { s.exec = .08 + .04 * l; } },
  kb: { n: '묵직한 마무리', el: 'steel', d: l => `세 번째 공격이 충격파를 일으켜 공격력 ${50 * l}%의 피해`, f: (s, l) => { s.shock = .5 * l; } },
  hp: { n: '두꺼운 가죽', el: 'heart', d: l => `최대 체력 +${22 * l}, 고를 때 그만큼 회복`, f: (s, l) => { s.hp += 22 * l; } },
  dr: { n: '잿빛 피부', el: 'heart', d: l => `받는 피해 -${7 * l}%`, f: (s, l) => { s.dr *= 1 - .07 * l; } },
  ls: { n: '피의 갈증', el: 'heart', d: l => `준 피해의 ${(1.2 * l).toFixed(1)}%만큼 회복`, f: (s, l) => { s.ls += .012 * l; } },
  sh: { n: '여명의 막', el: 'heart', d: l => `방에 들어설 때 보호막 ${14 * l}`, f: (s, l) => { s.shield += 14 * l; } },
  rg: { n: '따뜻한 재', el: 'heart', d: l => `방을 정리하면 체력 ${7 * l} 회복`, f: (s, l) => { s.regen += 7 * l; } },
  th: { n: '가시 갑옷', el: 'heart', d: l => `맞으면 주변에 공격력 ${90 * l}%의 피해`, f: (s, l) => { s.thorn = .9 * l; } },
  fi: { n: '불씨 칼날', el: 'fire', d: l => `공격이 불을 붙입니다. 3초 동안 매초 공격력 ${22 * l}%`, f: (s, l) => { s.burn = .22 * l; } },
  fx: { n: '연쇄 폭발', el: 'fire', d: l => `처치한 적이 폭발해 공격력 ${70 * l}%의 피해`, f: (s, l) => { s.boom = .7 * l; } },
  fd: { n: '불꽃 구르기', el: 'fire', d: l => `구르기 지점이 폭발해 공격력 ${80 * l}%의 피해`, f: (s, l) => { s.fdash = .8 * l; } },
  ic: { n: '서리 손길', el: 'ice', d: l => `공격이 적을 ${15 + 7 * l}% 느리게 합니다. 5번 쌓이면 얼어붙습니다`, f: (s, l) => { s.chill = .15 + .07 * l; } },
  ib: { n: '산산조각', el: 'ice', d: l => `느려지거나 언 적에게 피해 +${20 * l}%`, f: (s, l) => { s.shatter = .2 * l; } },
  li: { n: '번개 사슬', el: 'volt', d: l => `22% 확률로 번개가 적 ${2 + l}명에게 튑니다`, f: (s, l) => { s.chain = 2 + l; } },
  lv: { n: '과전하', el: 'volt', d: l => `기술 재사용 대기 -${9 * l}%`, f: (s, l) => { s.cdr *= 1 - .09 * l; } },
  ul: { n: '타오르는 심장', el: 'volt', d: l => `궁극기가 ${22 * l}% 빨리 찹니다`, f: (s, l) => { s.ult += .22 * l; } },
  ms: { n: '가벼운 발', el: 'volt', d: l => `이동 속도 +${6 * l}%`, f: (s, l) => { s.ms += .06 * l; } },
  dc: { n: '여분의 구르기', el: 'volt', max: 2, d: l => `구르기 횟수 +${l}`, f: (s, l) => { s.dash += l; } },
  gl: { n: '유리 심장', el: 'void', max: 3, min: 1, d: l => `공격력 +${32 * l}%, 최대 체력 -${12 * l}%`, f: (s, l) => { s.dmg += .32 * l; s.hpm *= 1 - .12 * l; } },
  gd: { n: '탐욕의 주머니', el: 'void', d: l => `금화 획득 +${25 * l}%, 금화 100개마다 피해 +${l}%`, f: (s, l) => { s.gold += .25 * l; s.greed = .01 * l; } },
  sy: { n: '맞물린 톱니', el: 'pact', co: 1, d: l => `협공 피해 +${50 * l}%`, f: (s, l) => { s.duo += .5 * l; } },
  bo: { n: '등을 맞대고', el: 'pact', co: 1, d: l => `동료가 가까이 있으면 피해 +${9 * l}%, 받는 피해 -${5 * l}%`, f: (s, l) => { s.bond = l; } },
  rv: { n: '불굴의 손길', el: 'pact', co: 1, max: 3, d: l => `동료를 ${30 * l}% 빨리 일으키고 체력 ${10 * l}%를 더 줍니다`, f: (s, l) => { s.revive = l; } },
  eh: { n: '메아리', el: 'pact', co: 1, max: 3, d: l => `내가 궁극기를 쓰면 동료 궁극기도 ${15 * l}% 찹니다`, f: (s, l) => { s.echo = .15 * l; } },
  h1: { hero: 0, el: 'hero' }, h2: { hero: 1, el: 'hero' }, h3: { hero: 2, el: 'hero', max: 3 },
};
// 상점. 한 번 들를 때 축복 한두 개를 고민해서 사게 하는 값. up: 같은 상점에서 하나 살 때마다 오르는 비율
export const SHOP = { base: [95, 165, 250], room: .1, co: 1.2, up: 1.25, potion: 60 };
export const POTION = { n: '따뜻한 수프', d: '체력을 최대 체력의 35%만큼 회복', heal: .35 };
export const shopPrice = (r, room, co, meta = {}) => Math.round(SHOP.base[r] * (1 + room * SHOP.room) * (co ? SHOP.co : 1) * (1 - .04 * (meta.sp || 0)) / 5) * 5;
// 함께하는 인원(1~4)에 따라 달라지는 값. budget: 적의 수, hp·boss: 체력, dmg: 피해, gold: 금화 한 번에 받는 양(적이 많아진 만큼 줄인다), cap: 동시에 나오는 적
export const MAXP = 4;
export const PARTY = { budget: [1, 1.4, 1.95, 2.5], hp: [1, 1.4, 1.95, 2.5], boss: [1, 1.8, 3.1, 4.5], dmg: [.88, 1.02, 1.24, 1.42], gold: [1, 1, .76, .62], cap: [34, 34, 40, 46] };
export const PCOL = ['#fff2d8', '#7af0b8', '#7fc4ff', '#ffa9dc']; // 자리별 이름과 고리 색
export const EL = {
  steel: { n: '강철', c: '#d7dee8' }, heart: { n: '심장', c: '#ff7d86' }, fire: { n: '불꽃', c: '#ff9440' }, ice: { n: '서리', c: '#7fd6ff' },
  volt: { n: '번개', c: '#ffe066' }, void: { n: '공허', c: '#c48bff' }, pact: { n: '서약', c: '#7af0b8' }, hero: { n: '고유', c: '#ffcf8a' },
};
export const RARITY = [{ n: '일반', c: '#cfc8bd', l: 1 }, { n: '희귀', c: '#5fb8ff', l: 2 }, { n: '전설', c: '#ffb43d', l: 3 }];
export const boonMax = id => BOONS[id].max || 5;
export function boonText(id, lvl, hero) {
  const b = BOONS[id];
  if (b.hero != null) { const h = HEROES[hero].h[b.hero]; return { n: h[0], d: h[1] + (lvl > 1 ? ` (${lvl}중첩)` : '') }; }
  return { n: b.n, d: b.d(lvl) };
}

// 영구 강화(화로). 각자 브라우저에 저장된다. v: 한 단계의 양, g: 묶음, c: 첫 단계 값과 단계마다 늘어나는 값
const cost = (a, n) => Array.from({ length: n }, (_, l) => Math.round(a * (1 + l * .85 + l * l * .08) / 5) * 5);
const M = (g, n, d, v, max, a) => ({ g, n, d, v, max, cost: Array.isArray(a) ? a : cost(a, max) });
export const META = {
  at: M('공격', '달군 쇠', '공격력 +4%', .04, 10, 30), as: M('공격', '재빠른 손목', '공격 속도 +2%', .02, 8, 30), cr: M('공격', '매의 눈', '치명타 확률 +2%', .02, 8, 25), cx: M('공격', '벼린 송곳', '치명타 피해 +6%', .06, 8, 25),
  cd: M('공격', '식은 재', '기술 재사용 대기 -2%', .02, 8, 30), ul: M('공격', '타오르는 의지', '궁극기가 6% 빨리 참', .06, 6, 30),
  hp: M('생존', '단단한 심지', '최대 체력 +8', 8, 10, 30), df: M('생존', '그을린 갑옷', '받는 피해 -2%', .02, 8, 35), hl: M('생존', '남은 온기', '방을 정리하면 체력 2 회복', 2, 6, 30), ms: M('생존', '가벼운 장화', '이동 속도 +2%', .02, 5, 35),
  ds: M('생존', '깊은 숨', '구르기 횟수 +1', 1, 1, [350]), rv: M('생존', '마지막 불씨', '쓰러질 때 스스로 일어남 1회', 1, 2, [200, 600]),
  gd: M('원정', '불씨 주머니', '시작 금화 +25', 25, 6, 20), sp: M('원정', '단골손님', '상점 가격 -4%', .04, 5, 40), rr: M('원정', '다시 고르기', '축복 다시 뽑기 +1회', 1, 5, 50), sb: M('원정', '첫 불씨', '축복 하나를 갖고 출발. 단계마다 등급이 오름', 1, 3, [80, 220, 480]), em: M('원정', '잿불 항아리', '얻는 잿불 +8%', .08, 5, 50),
};
const mv = (m, k) => META[k].v * (m[k] || 0);
export const emberGain = (n, meta = {}) => Math.round(n * (1 + mv(meta, 'em')));

export function computeStats(hero, boons = {}, meta = {}) {
  const H = HEROES[hero];
  const s = { dmg: 1, as: 1, crit: .06, critd: 1.6, hp: 0, hpm: 1, dr: 1, ls: 0, shield: 0, regen: 0, thorn: 0, burn: 0, boom: 0, fdash: 0, chill: 0, shatter: 0, chain: 0,
    cdr: 1, ult: 1, ms: 1, dash: 0, gold: 1, greed: 0, duo: 1, bond: 0, revive: 0, echo: 0, exec: 0, shock: 0, h1: 0, h2: 0, h3: 0 };
  if (hero === 'rogue') { s.crit = .18; s.ls = .02; }
  for (const id in boons) { const b = BOONS[id], l = boons[id]; if (!b || !l) continue; if (b.hero != null) s[id] = l; else b.f(s, l); }
  s.hp += mv(meta, 'hp'); s.dmg += mv(meta, 'at'); s.crit += mv(meta, 'cr'); s.as += mv(meta, 'as'); s.critd += mv(meta, 'cx'); s.cdr *= 1 - mv(meta, 'cd'); s.ult += mv(meta, 'ul'); s.dr *= 1 - mv(meta, 'df'); s.regen += mv(meta, 'hl'); s.ms += mv(meta, 'ms'); s.dash += mv(meta, 'ds');
  s.maxhp = Math.max(20, Math.round((H.hp + s.hp) * s.hpm));
  s.atk = H.atk * s.dmg;
  s.speed = SPEED * H.speed * s.ms;
  s.dashes = DASH.charges + s.dash;
  s.rmbcd = H.rmb.cd * s.cdr;
  s.qcd = H.q.cd * s.cdr * (hero === 'barbarian' ? 1 : 1 - .12 * s.h2);
  return s;
}

// 적. r: 몸 반지름, wind: 공격 예고 시간
export const ENEMIES = {
  minion: { i: 0, n: '해골 졸개', model: 'sk_minion', scale: .95, hp: 46, speed: 4.3, r: .6, dmg: 11, gold: 3, cost: 1 },
  warrior: { i: 1, n: '해골 전사', model: 'sk_warrior', scale: 1.12, hp: 125, speed: 3.1, r: .75, dmg: 20, gold: 7, cost: 3, heavy: .45 },
  archer: { i: 2, n: '해골 사수', model: 'sk_rogue', scale: 1, hp: 54, speed: 3.7, r: .6, dmg: 13, gold: 5, cost: 2, ranged: 1 },
  mage: { i: 3, n: '해골 주술사', model: 'sk_mage', scale: 1.02, hp: 66, speed: 3.0, r: .6, dmg: 16, gold: 7, cost: 3, ranged: 1 },
  bomber: { i: 4, n: '폭탄 졸개', model: 'sk_minion', scale: .9, hp: 34, speed: 5.8, r: .6, dmg: 26, gold: 4, cost: 2 },
  stalker: { i: 5, n: '그림자 해골', model: 'sk_rogue', scale: 1.02, hp: 72, speed: 5.0, r: .6, dmg: 16, gold: 6, cost: 3 },
  hexer: { i: 9, n: '서리 주술사', model: 'sk_mage', scale: 1.08, hp: 78, speed: 3.1, r: .6, dmg: 16, gold: 8, cost: 4, ranged: 1 },
  cinder: { i: 10, n: '불씨 망령', model: 'sk_minion', scale: 1.05, hp: 70, speed: 4.6, r: .6, dmg: 15, gold: 7, cost: 3 },
  keeper: { i: 6, n: '묘지기 모르간', sub: '무덤을 지키는 도끼', model: 'sk_warrior', scale: 2.15, hp: 2500, speed: 3.5, r: 1.5, dmg: 24, gold: 120, boss: 1, heavy: 0 },
  necro: { i: 7, n: '사령술사 에레보스', sub: '죽음을 다시 부르는 자', model: 'sk_mage', scale: 1.95, hp: 6300, speed: 3.2, r: 1.3, dmg: 22, gold: 160, boss: 1, heavy: 0 },
  king: { i: 8, n: '잿불왕 이그나르', sub: '스스로 불을 끈 왕', model: 'knight', scale: 2.2, hp: 30000, speed: 4.4, r: 1.4, dmg: 27, gold: 300, boss: 1, heavy: 0 },
  hunter: { i: 11, n: '까마귀 사냥꾼 벨카', sub: '묘원에서 산 자를 쫓는 활', model: 'sk_rogue', scale: 1.95, hp: 10800, speed: 4.6, r: 1.25, dmg: 24, gold: 200, boss: 1, heavy: 0 },
  jarl: { i: 12, n: '서리 군주 할그림', sub: '얼음 아래 잠들지 못한 왕', model: 'barbarian', scale: 2.25, hp: 18500, speed: 4.0, r: 1.5, dmg: 26, gold: 240, boss: 1, heavy: 0 },
};
export const ENEMY_LIST = Object.keys(ENEMIES).sort((a, b) => ENEMIES[a].i - ENEMIES[b].i);
export const AFFIX = [null, { n: '불타는', c: 0xff6a1f }, { n: '재빠른', c: 0x7ff0ff }, { n: '거대한', c: 0xb478ff }];

export const BIOMES = [
  { id: 'crypt', n: '잠든 납골당', boss: 'keeper', pool: ['minion', 'minion', 'warrior', 'archer'], fog: 0x0b0e18, sky: 0x7f9be0, ground: 0x4a3a35, sun: 0xd2dcff, sunI: 1.5, torch: 0xff9c45, base: 0, tone: 0xd0d6ff, mote: [.5, .7, 1.2] },
  { id: 'keep', n: '버려진 지하 창고', boss: 'necro', pool: ['minion', 'warrior', 'archer', 'mage', 'bomber'], fog: 0x120c0a, sky: 0xc99a7a, ground: 0x3d3547, sun: 0xffd3a1, sunI: 1.35, torch: 0xffa94f, base: 1, tone: 0xffdcc6, mote: [1.2, .8, .4] },
  { id: 'grave', n: '망자의 묘원', boss: 'hunter', pool: ['minion', 'warrior', 'archer', 'mage', 'bomber', 'stalker'], fog: 0x0c1412, sky: 0x9cb2c4, ground: 0x3b2f3f, sun: 0xd4e4ea, sunI: 1.5, torch: 0xff7a3a, base: 2, tone: 0xd6e4ea, mote: [1.6, .6, .2] },
  { id: 'frost', n: '얼어붙은 성당', boss: 'jarl', pool: ['minion', 'warrior', 'archer', 'hexer', 'hexer', 'stalker', 'mage'], fog: 0x0a1826, sky: 0xa6d4ff, ground: 0x4a6078, sun: 0xe2f3ff, sunI: 1.6, torch: 0x7fd4ff, base: 0, tint: [.72, .92, 1.16], tone: 0xc4dcff, mote: [1.1, 1.4, 1.7], snow: 1 },
  { id: 'forge', n: '꺼지지 않는 용광로', boss: 'king', pool: ['minion', 'warrior', 'archer', 'bomber', 'cinder', 'cinder', 'stalker', 'hexer'], fog: 0x190806, sky: 0xc09a8c, ground: 0x4a2c26, sun: 0xffdcc4, sunI: 1.35, torch: 0xff5a1e, base: 0, tint: [.62, .5, .5], tone: 0xffe4d6, mote: [2.4, .8, .2], heat: 1 },
];
export const ROOMS_PER_BIOME = 5; // 마지막 방이 보스
export const TOTAL_ROOMS = BIOMES.length * ROOMS_PER_BIOME;
export const DOORS = {
  boon: { n: '축복의 방', d: '전투 후 축복' }, elite: { n: '정예의 방', d: '강한 적, 희귀 이상 축복' }, gold: { n: '보물의 방', d: '전투 후 금화와 축복' },
  spring: { n: '치유의 샘', d: '전투 없이 체력 45% 회복' }, shop: { n: '떠돌이 상인', d: '금화로 축복 구매' }, boss: { n: '우두머리', d: '되돌아갈 수 없습니다' },
};
export const DOOR_IDS = Object.keys(DOORS);

// 게임 수치와 문구. 밸런스는 거의 이 파일만 고치면 된다.
import { SKILLS } from './skills.js';
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const SPEED = 8.8;
export const PR = 0.55; // 플레이어 반지름

// 공격 모양: cone(부채꼴) / circle(원) / line(직선) / 투사체 proj
// dur: 동작 전체 길이(초), hit: 타격이 들어가는 시점(비율), mul: 공격력 배수, kb: 밀치기
export const HEROES = {
  knight: {
    basic: ['방패잡이 검술', '세 번째 공격이 적을 기절시키고, 맞히면 보호막 6을 얻습니다'],
    name: '기사', title: '꺼지지 않는 방패', model: 'knight', color: 0x6fb4ff, css: '#6fb4ff',
    hp: 135, atk: 21, speed: 1.0, diff: '쉬움',
    desc: '검과 방패로 앞을 여는 선봉. 동료까지 보호막으로 감쌉니다.',
    combo: [
      { mo: 'sliceR', dur: .46, hit: .38, mul: 1.0, kb: 3, shape: { t: 'cone', r: 3.7, arc: 68 * DEG } },
      { mo: 'sliceL', dur: .46, hit: .38, mul: 1.05, kb: 3, shape: { t: 'cone', r: 3.7, arc: 68 * DEG } },
      { mo: 'chop', dur: .62, hit: .44, mul: 1.9, kb: 9, shape: { t: 'cone', r: 4.3, arc: 52 * DEG } },
    ],
    h: ['검기', '세 번째 베기가 관통하는 검기를 날립니다'],
  },
  barbarian: {
    basic: ['쓸어베기', '한 번에 여럿을 맞힐수록 세집니다(한 명마다 +12%, 최대 +60%). 휘두르는 동안 받는 피해 -20%'],
    name: '야만전사', title: '부러진 산의 도끼', model: 'barbarian', color: 0xff8a4a, css: '#ff8a4a',
    hp: 148, atk: 27, speed: .96, diff: '보통',
    desc: '느리지만 한 번 휘두르면 방 절반이 비는 양손도끼. 맞으면서 버팁니다.',
    combo: [
      { mo: 'slice2', dur: .66, hit: .42, mul: 1.15, kb: 6, shape: { t: 'cone', r: 4.4, arc: 92 * DEG } },
      { mo: 'chop2', dur: .8, hit: .46, mul: 1.6, kb: 8, shape: { t: 'cone', r: 4.8, arc: 50 * DEG } },
      { mo: 'spin2', dur: .62, hit: .4, mul: 1.7, kb: 11, shape: { t: 'circle', r: 4.5 } },
    ],
    h: ['분노의 상처', '잃은 체력 비율만큼 피해 최대 +35%'],
  },
  mage: {
    basic: ['불씨 새기기', '맞은 적에게 불씨가 쌓입니다. 세 번째 탄환이 불씨를 한꺼번에 터뜨려 주변까지 태웁니다'],
    name: '마법사', title: '마지막 화로지기', model: 'mage', color: 0xb58bff, css: '#b58bff',
    hp: 130, atk: 28, speed: 1.03, diff: '보통',
    desc: '멀리서 불과 얼음을 던지는 화력 담당. 붙잡히면 약합니다.',
    combo: [
      { mo: 'sliceR', dur: .52, hit: .4, mul: .7, kb: 1.5, proj: { spd: 25, r: .45, ttl: .75, k: 0 } },
      { mo: 'sliceL', dur: .52, hit: .4, mul: .7, kb: 1.5, proj: { spd: 25, r: .45, ttl: .75, k: 0 } },
      { mo: 'chop', dur: .74, hit: .42, mul: 1.2, kb: 6, proj: { spd: 28, r: .6, ttl: .75, k: 1, pierce: 3 } },
    ],
    h: ['갈래 주문', '기본 공격이 탄환을 더 발사합니다'],
  },
  rogue: {
    basic: ['등 뒤의 칼', '적의 뒤나 옆을 베면 반드시 치명타이고 피해가 25% 늘어납니다. 구르기가 한 번 더 있습니다'],
    name: '도적', title: '그을린 두 자루', model: 'rogue', color: 0x6de0a0, css: '#6de0a0',
    hp: 138, atk: 19, speed: 1.1, diff: '어려움',
    desc: '가장 빠른 손과 발. 적의 등 뒤로 돌아가 치명타를 꽂습니다.',
    combo: [
      { mo: 'diag', dur: .3, hit: .36, mul: .95, kb: 1.5, shape: { t: 'cone', r: 3.4, arc: 64 * DEG } },
      { mo: 'dual', dur: .32, hit: .38, mul: 1.05, kb: 1.5, shape: { t: 'cone', r: 3.4, arc: 64 * DEG } },
      { mo: 'dualchop', dur: .46, hit: .4, mul: 1.9, kb: 6, shape: { t: 'cone', r: 3.8, arc: 48 * DEG } },
    ],
    h: ['연쇄 투척', '치명타 때 가까운 적에게 단검이 날아갑니다'],
  },
};
export const HERO_IDS = Object.keys(HEROES);
// 전투 속도. swing: 평타 한 번의 길이 배율, cast: 기술 뒤에 묶이는 시간 배율, foe: 적의 이동 배율
export const PACE = { swing: .84, cast: .8, foe: 1.12 };
for (const h of HERO_IDS) for (const c of HEROES[h].combo) c.dur *= PACE.swing;

// 구르기는 피하는 데 쓰는 것이지 달리는 방법이 아니다. rec: 구른 뒤 느려지는 시간(이어서 굴러도 걷는 것과 비슷한 속도)
export const DASH = { dist: 4.8, dur: .2, cd: 2.4, inv: .24, charges: 2, rec: .4 };
// 기본 공격, Q, 구르기를 잇는 연계. edge: 구른 뒤 다음 기본 공격, mark: Q 에 맞은 적의 약점, cut: 기본 공격이 맞을 때마다 줄어드는 Q 대기 시간
export const LINK = { edge: 1.5, edgeT: 1.4, mark: 1.8, markT: 5, cut: .45 };
export const GRACE = { hit: .5, enter: 1.6, raise: 1.6 };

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
  ls: { n: '피의 갈증', el: 'heart', d: l => `준 피해의 ${(.6 * l).toFixed(1)}%만큼 회복. 1초에 최대 체력의 2%까지`, f: (s, l) => { s.ls += .006 * l; } },
  sh: { n: '여명의 막', el: 'heart', d: l => `방에 들어설 때 보호막 ${14 * l}`, f: (s, l) => { s.shield += 14 * l; } },
  rg: { n: '따뜻한 재', el: 'heart', d: l => `방을 정리하면 체력 ${7 * l} 회복`, f: (s, l) => { s.regen += 7 * l; } },
  th: { n: '가시 갑옷', el: 'heart', d: l => `맞으면 주변에 공격력 ${90 * l}%의 피해`, f: (s, l) => { s.thorn = .9 * l; } },
  fi: { n: '불씨 칼날', el: 'fire', d: l => `공격이 불을 붙입니다. 3초 동안 매초 공격력 ${22 * l}%`, f: (s, l) => { s.burn = .22 * l; } },
  fx: { n: '연쇄 폭발', el: 'fire', d: l => `처치한 적이 폭발해 공격력 ${70 * l}%의 피해`, f: (s, l) => { s.boom = .7 * l; } },
  fd: { n: '불꽃 구르기', el: 'fire', d: l => `구르기 지점이 폭발해 공격력 ${140 * l}%의 피해`, f: (s, l) => { s.fdash = 1.4 * l; } },
  ic: { n: '서리 손길', el: 'ice', d: l => `공격이 적을 ${15 + 7 * l}% 느리게 합니다. 5번 쌓이면 얼어붙습니다`, f: (s, l) => { s.chill = .15 + .07 * l; } },
  ib: { n: '산산조각', el: 'ice', d: l => `느려지거나 언 적에게 피해 +${20 * l}%`, f: (s, l) => { s.shatter = .2 * l; } },
  li: { n: '번개 사슬', el: 'volt', d: l => `22% 확률로 번개가 적 ${2 + l}명에게 튑니다`, f: (s, l) => { s.chain = 2 + l; } },
  lv: { sk: -1, n: '과전하', el: 'volt', d: l => `기술 재사용 대기 -${9 * l}%`, f: (s, l) => { s.cdr *= 1 - .09 * l; } },
  ul: { sk: 2, n: '타오르는 심장', el: 'volt', d: l => `궁극기가 ${22 * l}% 빨리 찹니다`, f: (s, l) => { s.ult += .22 * l; } },
  ms: { n: '가벼운 발', el: 'volt', d: l => `이동 속도 +${6 * l}%`, f: (s, l) => { s.ms += .06 * l; } },
  dc: { n: '여분의 구르기', el: 'volt', max: 2, d: l => `구르기 횟수 +${l}`, f: (s, l) => { s.dash += l; } },
  gl: { n: '유리 심장', el: 'void', max: 3, min: 1, d: l => `공격력 +${32 * l}%, 최대 체력 -${12 * l}%`, f: (s, l) => { s.dmg += .32 * l; s.hpm *= 1 - .12 * l; } },
  gd: { n: '탐욕의 주머니', el: 'void', d: l => `금화 획득 +${25 * l}%, 금화 100개마다 피해 +${l}%`, f: (s, l) => { s.gold += .25 * l; s.greed = .01 * l; } },
  sy: { n: '맞물린 톱니', el: 'pact', co: 1, d: l => `협공 피해 +${50 * l}%`, f: (s, l) => { s.duo += .5 * l; } },
  bo: { n: '등을 맞대고', el: 'pact', co: 1, d: l => `동료가 가까이 있으면 피해 +${9 * l}%, 받는 피해 -${5 * l}%`, f: (s, l) => { s.bond = l; } },
  rv: { n: '불굴의 손길', el: 'pact', co: 1, max: 3, d: l => `동료를 ${30 * l}% 빨리 일으키고 체력 ${10 * l}%를 더 줍니다`, f: (s, l) => { s.revive = l; } },
  eh: { sk: 2, n: '메아리', el: 'pact', co: 1, max: 3, d: l => `내가 궁극기를 쓰면 동료 궁극기도 ${15 * l}% 찹니다`, f: (s, l) => { s.echo = .15 * l; } },
  h1: { n: '벼린 기술', el: 'hero', sk: 0, d: l => `우클릭 기술 피해 +${35 * l}%, 범위 +${12 * l}%`, f: (s, l) => { s.h1 = l; } },
  h2: { n: '몸에 밴 기술', el: 'hero', sk: 1, d: l => `Q 기술 피해 +${25 * l}%, 재사용 대기 -${Math.round((1 - .88 ** l) * 100)}%`, f: (s, l) => { s.h2 = l; } },
  h3: { hero: 1, el: 'hero', max: 3 },
  // 마법사가 기본 공격으로 싸우는 길을 고를 때만 세진다. 대신 기술이 약해진다
  h4: { n: '속사 마도서', el: 'hero', only: 'mage', max: 3, d: l => `기본 공격 피해 +${25 * l}%, 공격 속도 +${12 * l}%. 대신 기술 피해 -${10 * l}%`, f: (s, l) => { s.bas += .25 * l; s.as += .12 * l; s.skd -= .1 * l; } },
  // 기술 전용 축복. 칸에 붙어 있어서 기술을 바꾸면 새 기술의 전용 축복으로 바뀐다. 글과 효과는 skills.js 의 up
  s0: { up: 1, el: 'skill', sk: 0, max: 3, f: (s, l) => { s.up[0] = l; } }, s1: { up: 1, el: 'skill', sk: 1, max: 3, f: (s, l) => { s.up[1] = l; } }, s2: { up: 1, el: 'skill', sk: 2, max: 3, f: (s, l) => { s.up[2] = l; } },
};
// 상점. 한 번 들를 때 축복 한두 개를 고민해서 사게 하는 값. up: 같은 상점에서 하나 살 때마다 오르는 비율
export const SHOP = { base: [95, 165, 250], room: .1, co: 1.2, up: 1.25, potion: 60 };
export const POTION = { n: '따뜻한 수프', d: '체력을 최대 체력의 35%만큼 회복', heal: .35 };
export const shopPrice = (r, room, co, meta = {}) => Math.round(SHOP.base[r] * (1 + room * SHOP.room) * (co ? SHOP.co : 1) * (1 - .04 * (meta.sp || 0)) / 5) * 5;
// 함께하는 인원(1~4)에 따라 달라지는 값. budget: 적의 수, hp·boss: 체력, dmg: 피해, gold: 금화 한 번에 받는 양(적이 많아진 만큼 줄인다), cap: 동시에 나오는 적
export const MAXP = 4;
// 시련: 출발 전에 고르는 난이도. 단계마다 적이 강해지고(hp, dmg), 아래 규칙이 차례로 더해진다. 얻는 잿불도 단계마다 em 만큼 는다
export const HEAT = { max: 10, open: 3, hp: .14, dmg: .08, em: .2, rules: [
  '기본 난이도입니다', '모든 적의 체력과 피해가 오릅니다', '보통 방에도 정예가 섞여 나옵니다', '적이 더 자주 공격합니다', '방을 정리해도 체력이 저절로 차지 않습니다', '적의 공격 예고가 15% 짧아집니다',
  '보스가 처음부터 2단계로 싸웁니다', '방마다 적이 한 번 더 몰려옵니다', '마지막 불씨가 한 번 줄어듭니다', '적의 공격 예고가 25% 짧아집니다', '보스가 지쳐도 빈틈이 절반으로 줄어듭니다'] };
export const BASE = { hp: 1.25, dmg: 1.3, budget: 1.3, boss: 1.15 };
export const PARTY = { budget: [1, 1.4, 1.95, 2.5], hp: [1, 1.4, 1.95, 2.5], boss: [1, 1.8, 3.1, 4.5], dmg: [.88, 1.02, 1.24, 1.42], gold: [1, 1, .76, .62], cap: [34, 34, 40, 46] };
export const PCOL = ['#fff2d8', '#7af0b8', '#6fb8ff', '#c9a0ff']; // 자리별 이름과 고리 색. 붉은 계열은 적만 쓴다
export const MINE = 0xffd23d, FOEC = 0xff2038; // 내 고리는 늘 금색, 적과 적의 공격은 늘 붉은색
export const EL = {
  steel: { n: '강철', c: '#d7dee8' }, heart: { n: '심장', c: '#ff7d86' }, fire: { n: '불꽃', c: '#ff9440' }, ice: { n: '서리', c: '#7fd6ff' },
  volt: { n: '번개', c: '#ffe066' }, void: { n: '공허', c: '#c48bff' }, pact: { n: '서약', c: '#7af0b8' }, hero: { n: '고유', c: '#ffcf8a' }, skill: { n: '기술 전용', c: '#ff9de0' },
};
export const RARITY = [{ n: '일반', c: '#cfc8bd', l: 1 }, { n: '희귀', c: '#5fb8ff', l: 2 }, { n: '전설', c: '#ffb43d', l: 3 }];
export const UPDMG = .1; // 전용 축복 한 단계마다 그 기술의 피해도 조금 오른다
export const boonMax = id => BOONS[id].max || 5;
export function boonText(id, lvl, hero, sk = []) {
  const b = BOONS[id];
  if (b.up) { const K = SKILLS[sk[b.sk]]; return K ? { n: K.up[0], d: `${K.up[1](lvl)}. 이 기술의 피해 +${UPDMG * 100 * lvl}%`, of: K.n } : { n: '잠든 축복', d: '기술을 얻으면 깨어납니다' }; }
  if (b.hero != null) { const h = HEROES[hero].h; return { n: h[0], d: h[1] + (lvl > 1 ? ` (${lvl}중첩)` : '') }; }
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
  const s = { dmg: 1, as: 1, crit: .1, critd: 1.6, hp: 0, hpm: 1, dr: 1, ls: 0, shield: 0, regen: 0, thorn: 0, burn: 0, boom: 0, fdash: 0, chill: 0, shatter: 0, chain: 0,
    cdr: 1, ult: 1, ms: 1, dash: 0, gold: 1, greed: 0, duo: 1, bond: 0, revive: 0, echo: 0, exec: 0, shock: 0, h1: 0, h2: 0, h3: 0, bas: 1, skd: 1, up: [0, 0, 0] };
  if (hero === 'rogue') { s.crit = .18; s.dash = 1; }
  for (const id in boons) { const b = BOONS[id], l = boons[id]; if (!b || !l) continue; if (b.hero != null) s[id] = l; else b.f(s, l); }
  s.hp += mv(meta, 'hp'); s.dmg += mv(meta, 'at'); s.crit += mv(meta, 'cr'); s.as += mv(meta, 'as'); s.critd += mv(meta, 'cx'); s.cdr *= 1 - mv(meta, 'cd'); s.ult += mv(meta, 'ul'); s.dr *= 1 - mv(meta, 'df'); s.regen += mv(meta, 'hl'); s.ms += mv(meta, 'ms'); s.dash += mv(meta, 'ds');
  s.maxhp = Math.max(20, Math.round((H.hp + s.hp) * s.hpm));
  s.atk = H.atk * s.dmg;
  s.speed = SPEED * H.speed * s.ms;
  s.dashes = DASH.charges + s.dash;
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
  keeper: { i: 6, n: '묘지기 모르간', sub: '묘지를 통째로 짊어진 거인', scale: 2.05, hp: 2700, speed: 3.5, r: 1.9, dmg: 24, gold: 120, boss: 1, heavy: 0 },
  necro: { i: 7, n: '사령술사 에레보스', sub: '몸을 버리고 해골만 남은 자', scale: 2.0, hp: 7400, speed: 3.2, r: 1.7, dmg: 22, gold: 160, boss: 1, heavy: 0 },
  king: { i: 8, n: '잿불룡 이그나르', sub: '왕좌를 태우고 용이 된 왕', scale: 2.25, hp: 52000, speed: 4.4, r: 2.0, dmg: 27, gold: 300, boss: 1, heavy: 0 },
  hunter: { i: 11, n: '밤까마귀 벨카', sub: '묘원의 하늘을 뒤덮은 날개', scale: 2.1, hp: 14000, speed: 4.6, r: 1.6, dmg: 24, gold: 200, boss: 1, heavy: 0 },
  jarl: { i: 12, n: '서리 거수 할그림', sub: '빙산을 등에 진 매머드', scale: 2.15, hp: 30000, speed: 4.0, r: 2.0, dmg: 26, gold: 240, boss: 1, heavy: 0 },
  // 구역마다 사는 적. 몸은 critters.js
  bat: { i: 13, n: '비석 박쥐', scale: 1.05, hp: 40, speed: 5.4, r: .6, dmg: 11, gold: 4, cost: 2 },
  coffin: { i: 14, n: '걷는 관', scale: 1.15, hp: 120, speed: 2.7, r: .8, dmg: 21, gold: 7, cost: 3, heavy: .4 },
  rat: { i: 15, n: '창고 쥐', scale: 1.15, hp: 28, speed: 6.2, r: .5, dmg: 9, gold: 2, cost: .7 },
  tome: { i: 16, n: '나는 장부', scale: 1.05, hp: 58, speed: 3.6, r: .6, dmg: 13, gold: 6, cost: 3, ranged: 1 },
  gourd: { i: 17, n: '저주받은 호박', scale: 1.1, hp: 88, speed: 4.2, r: .7, dmg: 17, gold: 6, cost: 3 },
  wisp: { i: 18, n: '도깨비불', scale: 1.1, hp: 52, speed: 4.2, r: .5, dmg: 13, gold: 6, cost: 3, ranged: 1 },
  wolf: { i: 19, n: '서리 늑대', scale: 1.15, hp: 74, speed: 6.0, r: .7, dmg: 16, gold: 7, cost: 3 },
  shard: { i: 20, n: '얼음 정령', scale: 1.15, hp: 72, speed: 3.2, r: .6, dmg: 16, gold: 8, cost: 4, ranged: 1 },
  slag: { i: 21, n: '용암 덩이', scale: 1.15, hp: 98, speed: 3.9, r: .75, dmg: 16, gold: 8, cost: 3 },
  golem: { i: 22, n: '쇳덩이 일꾼', scale: 1.25, hp: 185, speed: 3.0, r: .9, dmg: 22, gold: 11, cost: 5, heavy: .3 },
  // 구역마다 하나씩 더 있는 보스. 몸은 bosses2.js
  pede: { i: 23, n: '뼈지네 오스카', sub: '이름을 잃고 서로를 붙든 뼈들', scale: 1.9, hp: 2700, speed: 4.4, r: 1.9, dmg: 23, gold: 120, boss: 1, heavy: 0 },
  chest: { i: 24, n: '굶주린 궤짝 골로', sub: '창고를 통째로 삼킨 보물 상자', scale: 1.85, hp: 8200, speed: 3.8, r: 1.9, dmg: 25, gold: 160, boss: 1, heavy: 0 },
  tree: { i: 25, n: '통곡하는 고목 브란', sub: '무덤마다 뿌리를 뻗은 나무', scale: 1.95, hp: 15500, speed: 2.9, r: 1.8, dmg: 28, gold: 200, boss: 1, heavy: 0 },
  bell: { i: 26, n: '얼어붙은 종 칸티온', sub: '울리다 만 종소리', scale: 1.75, hp: 30000, speed: 3.6, r: 1.9, dmg: 26, gold: 240, boss: 1, heavy: 0 },
  kiln: { i: 27, n: '걷는 용광로 무스펠', sub: '이름을 태우던 불의 배 속', scale: 1.9, hp: 52000, speed: 3.9, r: 2.0, dmg: 27, gold: 300, boss: 1, heavy: 0 },
};
export const ENEMY_LIST = Object.keys(ENEMIES).sort((a, b) => ENEMIES[a].i - ENEMIES[b].i);
export const AFFIX = [null, { n: '불타는', c: 0xff6a1f }, { n: '재빠른', c: 0x7ff0ff }, { n: '거대한', c: 0xb478ff }];

export const BIOMES = [
  { id: 'crypt', n: '잠든 납골당', bosses: ['keeper', 'pede'], pool: ['minion', 'warrior', 'archer', 'bat', 'bat', 'coffin'], fog: 0x0b0e18, sky: 0x7f9be0, ground: 0x4a3a35, sun: 0xd2dcff, sunI: 1.5, torch: 0xff9c45, base: 0, tone: 0xd0d6ff, mote: [.5, .7, 1.2] },
  { id: 'keep', n: '버려진 지하 창고', bosses: ['necro', 'chest'], pool: ['minion', 'warrior', 'archer', 'mage', 'bomber', 'rat', 'rat', 'rat', 'tome', 'tome'], fog: 0x120c0a, sky: 0xc99a7a, ground: 0x3d3547, sun: 0xffd3a1, sunI: 1.35, torch: 0xffa94f, base: 1, tone: 0xffdcc6, mote: [.6, .5, .4] },
  { id: 'grave', n: '망자의 묘원', bosses: ['hunter', 'tree'], pool: ['warrior', 'archer', 'mage', 'bomber', 'stalker', 'gourd', 'gourd', 'wisp', 'wisp'], fog: 0x0c1412, sky: 0x9cb2c4, ground: 0x3b2f3f, sun: 0xd4e4ea, sunI: 1.5, torch: 0xff7a3a, base: 2, tone: 0xd6e4ea, mote: [.8, .42, .25] },
  { id: 'frost', n: '얼어붙은 성당', bosses: ['jarl', 'bell'], pool: ['minion', 'warrior', 'hexer', 'hexer', 'stalker', 'wolf', 'wolf', 'wolf', 'shard', 'shard'], fog: 0x0a1826, sky: 0xa6d4ff, ground: 0x4a6078, sun: 0xe2f3ff, sunI: 1.6, torch: 0x7fd4ff, base: 0, tint: [.72, .92, 1.16], tone: 0xc4dcff, mote: [1.1, 1.4, 1.7], snow: 1 },
  { id: 'forge', n: '꺼지지 않는 용광로', bosses: ['king', 'kiln'], pool: ['warrior', 'archer', 'bomber', 'cinder', 'cinder', 'stalker', 'slag', 'slag', 'golem', 'golem'], fog: 0x190806, sky: 0xc09a8c, ground: 0x4a2c26, sun: 0xffdcc4, sunI: 1.35, torch: 0xff5a1e, base: 0, tint: [.62, .5, .5], tone: 0xffe4d6, mote: [1.1, .38, .15], heat: 1 },
];
// 보스가 큰 기술을 쓰며 다음 단계로 넘어가는 체력. 체력 막대의 눈금도 이 값을 쓴다
export const PHASES = [.65, .3], SHOCK = { r: 5.5, wind: 1.25 };
// 이번 원정에서 만날 보스. 씨앗만으로 정해지므로 손님도 같은 답을 얻는다
export const bossMask = seed => Math.imul((seed >>> 0) + 7, 2654435761) >>> 27;
export const bossOf = (seed, b) => BIOMES[b].bosses[bossMask(seed) >> b & 1];
// 지난 원정과 다른 보스가 나올 씨앗을 고른다. 구역마다 네 번에 세 번은 바뀐다
export const freshSeed = last => { let want = 0; for (let b = 0; b < BIOMES.length; b++) want |= (last == null ? Math.random() < .5 : (last >> b & 1) ^ (Math.random() < .75)) << b; for (;;) { const s = (Math.random() * 1e9) | 0; if (bossMask(s) === want) return s; } };
export const ROOMS_PER_BIOME = 5; // 마지막 방이 보스
export const TOTAL_ROOMS = BIOMES.length * ROOMS_PER_BIOME;
export const DOORS = {
  boon: { n: '축복의 방', d: '전투 후 축복' }, skill: { n: '수련의 방', d: '전투 후 기술 강화나 교체' }, elite: { n: '정예의 방', d: '강한 적, 희귀 이상 축복' }, gold: { n: '보물의 방', d: '전투 후 금화와 축복' },
  spring: { n: '치유의 샘', d: '전투 없이 체력 45% 회복' }, shop: { n: '떠돌이 상인', d: '금화로 축복 구매' }, boss: { n: '우두머리', d: '되돌아갈 수 없습니다' },
};
export const DOOR_IDS = Object.keys(DOORS);

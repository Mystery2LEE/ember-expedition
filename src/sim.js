// 게임 규칙 본체. 화면·네트워크와 무관한 순수 계산이라 node 로도 돌릴 수 있다. 방장만 실행한다.
import { PHASES, SHOCK, bossOf, HEROES, BOONS, ENEMIES, ENEMY_LIST, BIOMES, ROOMS_PER_BIOME, TOTAL_ROOMS, computeStats, boonMax, DEG, TAU, PR, SHOP, POTION, DASH, shopPrice, PARTY, META, LINK, GRACE, HEAT, BASE, PACE, UPDMG } from './data.js';
import { SKILLS, SKILL_MAX, skillsOf, lvMul } from './skills.js';
import { beforeBoss, makeLevel, collide, flowField, rng, seat, atDoor, DWELL } from './level.js';

export const hyp = Math.hypot;
export const angd = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
// 각도 a 는 atan2(x, z): 0 이면 +z(화면 아래)
export function inShape(s, x, z, r = 0) {
  const dx = x - s.x, dz = z - s.z, d = hyp(dx, dz);
  if (s.t === 'circle') return d < s.r + r;
  if (s.t === 'ring') return d < s.r + r && d > s.w - r;
  if (s.t === 'cone') { if (d > s.r + r) return false; if (d < r + .7) return true; return Math.abs(angd(Math.atan2(dx, dz), s.a)) < s.arc + Math.asin(Math.min(1, r / d)); }
  const f = dx * Math.sin(s.a) + dz * Math.cos(s.a), q = dx * Math.cos(s.a) - dz * Math.sin(s.a);
  return f > -r && f < s.r + r && Math.abs(q) < s.w + r;
}
const HURT = PR * .55; // 맞는 판정은 몸보다 작다. 가장자리에 스친 공격은 맞지 않는다
export const LEARN = [0, 2, 4]; // 우클릭, Q, 궁극기를 처음 고르는 방(0부터)
export const FOE = 9; // 탄환 주인: 0~3 플레이어, 9 적
export const SHAPES = ['circle', 'cone', 'line', 'ring'];
// 적 동작 번호: [동작 이름, 재생 시간(초), 반복]
export const EANIM = [
  ['Spawn_Ground', 1.0, 0], ['Idle_Combat', 0, 1], ['Walking_D_Skeletons', 0, 1], ['Running_C', 0, 1], ['1H_Melee_Attack_Chop', 1.25, 0], ['2H_Melee_Attack_Chop', 1.9, 0],
  ['2H_Ranged_Aiming', 0, 1], ['2H_Ranged_Shoot', .6, 0], ['Spellcast_Raise', 1.7, 0], ['Spellcast_Shoot', .9, 0], ['Hit_A', .45, 0], ['2H_Melee_Attack_Spinning', .5, 1],
  ['Taunt_Longer', 2.0, 0], ['1H_Melee_Attack_Jump_Chop', 1.35, 0], ['1H_Melee_Attack_Stab', .8, 0], ['Spellcast_Summon', 2.0, 0], ['2H_Melee_Attack_Slice', 1.7, 0], ['Fly', 0, 1],
  ['Burrow', 0, 1],
];
const r2 = v => Math.round(v * 100) / 100;

export class World {
  constructor({ players, seed = (Math.random() * 1e9) | 0, startRoom = 0, heat = 0 }) {
    this.heat = Math.max(0, Math.min(HEAT.max, heat | 0)); this.hs = this.heat >= 9 ? .75 : this.heat >= 5 ? .85 : 1; // hs: 적의 예고 시간 배율
    this.seed = seed; this.R = rng(seed); this.time = 0; this.events = []; this.eid = 1; this.pid = 1; this.tid = 1;
    this.room = startRoom - 1; this.stats = { bosses: 0, elites: 0, duo: 0 };
    this.players = players.map((p, i) => ({ i, hero: p.hero, meta: p.meta || {}, boons: {}, sk: ['', '', ''], sl: [0, 0, 0], want: [], okind: '', x: 0, z: 0, a: 0, inv: 0, grace: 0, hp: 1, sh: 0, down: false, rev: 0, ult: 0, gold: 25 * (p.meta?.gd || 0), offer: null, shop: null,
      rr: 1 + (p.meta?.rr || 0), self: Math.max(0, (p.meta?.rv || 0) + (players.length > 1 ? 0 : 1) - (this.heat >= 8 ? 1 : 0)), rage: 0, spin: 0, storm: 0, veil: 0, edge: 0, dz: 0, brace: 0, lsq: 0, cutAt: 0, qt: [0, 0], nohit: true, kills: 0, dealt: 0, downs: 0, remote: !!p.remote, gone: false, healed: false }));
    if (startRoom > 0) for (const p of this.players) LEARN.forEach((r, n) => { if (startRoom > r) { const c = skillsOf(p.hero, n); p.sk[n] = c[(this.R() * c.length) | 0]; p.sl[n] = 1; } }); // 도중부터 시작하는 시험용
    for (const p of this.players) { this.restat(p); // 첫 불씨: 고른 등급의 축복 하나로 시작한다
      if (p.meta.sb) { const c = Object.keys(BOONS).filter(id => BOONS[id].hero == null && !BOONS[id].only && BOONS[id].sk == null && BOONS[id].el !== 'void' && (!BOONS[id].co || this.co)), id = c[(this.R() * c.length) | 0]; p.boons[id] = Math.min(boonMax(id), p.meta.sb); this.restat(p); }
      p.hp = p.st.maxhp; }
    this.nextRoom(startRoom % ROOMS_PER_BIOME === ROOMS_PER_BIOME - 1 ? 'boss' : 'boon');
  }
  ev(...a) { this.events.push(a); }
  restat(p) { p.st = computeStats(p.hero, p.boons, p.meta); }
  get biome() { return Math.min(BIOMES.length - 1, (this.room / ROOMS_PER_BIOME) | 0); }
  // 연결이 끊긴 사람을 뺀 인원
  get n() { let c = 0; for (const p of this.players) if (!p.gone) c++; return Math.max(1, c); }
  get co() { return this.n > 1; }
  pk(k) { return PARTY[k][Math.min(PARTY[k].length, this.n) - 1]; }
  get alive() { return this.players.filter(p => !p.down && !p.gone); }
  after(t, fn, e) { this.q.push({ t: e ? t * this.hs : t, fn, e }); }

  nextRoom(type) {
    this.room++; this.type = type; this.enemies = []; this.projs = []; this.q = []; this.zones = []; this.pend = []; this.broken = new Set(); this.doorT = 0; this.vote = -1; for (const p of this.players) p.go = -1; this.boss = null; this.ff = [];
    this.rs = (this.seed + this.room * 977) >>> 0;
    this.size = this.n; this.level = makeLevel(this.rs, this.biome, type, this.size, beforeBoss(this.room)); this.level.boss = bossOf(this.seed, this.biome); this.wave = 0; this.waves = []; this.doors = null;
    this.players.forEach((p, i) => {
      Object.assign(p, seat(this.level, i, this.players.length)); p.a = Math.PI; p.offer = null; p.want = []; p.shop = null; p.healed = false; p.spin = p.storm = p.veil = p.keen = 0; p.nohit = true; p.qt = [0, 0];
      if (p.st.shield) p.sh = Math.max(p.sh, p.st.shield);
    });
    this.phase = 'intro'; this.pt = .9;
    if (type === 'shop' || type === 'spring') { this.openDoors(); if (type === 'shop') for (const p of this.players) p.shop = [...(this.rollOffer(p, 4, .12, true) || []), { id: 'potion', l: 0, r: 0, c: Math.round(SHOP.potion * (1 + this.room * SHOP.room) * (1 - META.sp.v * (p.meta.sp || 0)) / 5) * 5 }]; }
    else if (type !== 'boss') this.planWaves();
    this.ev('n', 'room');
  }
  planWaves() {
    const B = BIOMES[this.biome], n = this.room, pool = n === 0 ? ['minion'] : n === 1 ? ['minion', 'minion', 'archer'] : B.pool;
    const np = this.n; let budget = (11 + Math.min(n, 10) * 3.4 + Math.max(0, n - 10) * 1.8) * this.pk('budget') * BASE.budget; const w0 = n < 1 ? 2 : n > 4 && this.R() < .5 ? 4 : 3, w = w0 + (this.heat >= 7 ? 1 : 0); budget *= w / w0;
    for (let k = 0; k < w; k++) { let b = budget / w; const list = []; while (b > 0 && list.length < 16 + (np > 2 ? np * 2 : 0)) { const t = pool[(this.R() * pool.length) | 0]; list.push({ t }); b -= ENEMIES[t].cost; } this.waves.push(list); }
    if (this.type === 'elite' || (this.heat >= 2 && n > 1)) { const c = B.pool.filter(t => t !== 'bomber' && (n > 4 || t !== 'minion')); for (let k = 0; k < (this.type === 'elite' ? (n > 16 ? 3 : n > 7 ? 2 : 1) + (np > 2 ? 1 : 0) : 1); k++) this.waves[w - 1].unshift({ t: c[(this.R() * c.length) | 0], af: 1 + (this.R() * 3 | 0) }); }
  }
  spawnWave() {
    const list = this.waves[this.wave++];
    list.forEach((s, i) => { const p = this.spot(7); this.after(i * .07, () => this.spawn(s.t, p.x, p.z, s.af)); });
    this.spawnLock = list.length * .07 + .2;
  }
  spot(min) {
    const L = this.level; let best = { x: 0, z: 0 }, bd = -1;
    for (let k = 0; k < 24; k++) { const x = L.ox + (this.R() * L.W - .5) * 4, z = L.oz + (this.R() * L.H - .5) * 4; if (!L.isFloor(x - 1, z - 1) || !L.isFloor(x + 1, z + 1) || !L.isFloor(x - 1, z + 1) || !L.isFloor(x + 1, z - 1)) continue;
      const d = Math.min(...this.players.map(p => hyp(p.x - x, p.z - z))); if (d > min && d < 17) return collide(L, { x, z }, .8, this.broken); if (d > bd) { bd = d; best = { x, z }; } }
    return collide(L, best, .8, this.broken);
  }
  scale() { return 1 + this.room * .22 + Math.max(0, this.room - 5) * .09 + Math.max(0, this.room - 10) * .1 + Math.max(0, this.room - 14) * .28; }
  spawn(t, x, z, af = 0) {
    if (this.enemies.length > this.pk('cap')) return null;
    const D = ENEMIES[t];
    const hp = D.hp * (D.boss ? BASE.boss : BASE.hp) * (1 + HEAT.hp * this.heat) * (D.boss ? this.pk('boss') : this.scale() * this.pk('hp')) * (af ? (af === 3 ? 5.2 : 3.8) : 1);
    const e = { id: this.eid++, t, D, x, z, a: Math.atan2(-x, -z), hp, max: hp, af, r: D.r * (af === 3 ? 1.45 : af ? 1.15 : 1), sp: D.speed * PACE.foe * (af === 2 ? 1.45 : 1) * (.92 + this.R() * .16), dmg: D.dmg * (1 + this.room * .06 + Math.max(0, this.room - 9) * .04 + Math.max(0, this.room - 14) * .1) * (af ? 1.2 : 1) * this.pk('dmg') * BASE.dmg * (1 + HEAT.dmg * this.heat),
      st: 'spawn', wt: D.boss ? 2 : .7, cd: .3 + this.R() * .8, kx: 0, kz: 0, stun: 0, frz: 0, chl: 0, chs: 0, burn: null, an: D.boss ? 12 : 0, aq: 0, lh: this.players.map(() => -9), dcd: 0, side: this.R() < .5 ? 1 : -1, tele: 0, ph: D.boss && this.heat >= 6 ? 2 : 1, sig: 0, pat: -1, pc: 0, tired: 0, mk: 0, em: 0 };
    this.enemies.push(e); return e;
  }
  play(e, an) { e.an = an; e.aq = (e.aq + 1) % 80; }
  loop(e, an) { if (e.an !== an) this.play(e, an); }

  /* ───────── 매 프레임 ───────── */
  update(dt) {
    dt = Math.min(dt, .05); this.time += dt;
    if (this.phase === 'over' || this.phase === 'win') return;
    for (let i = this.q.length - 1; i >= 0; i--) { const q = this.q[i]; if (!q) continue; q.t -= dt; if (q.t <= 0) { this.q.splice(i, 1); if (!q.e || (q.e.hp > 0 && this.enemies.includes(q.e))) q.fn(); } }
    this.flow(dt); this.stepPlayers(dt);
    for (const e of [...this.enemies]) if (e.hp > 0) this.stepEnemy(e, dt);
    this.separate(); this.stepProj(dt); this.stepZones(dt); this.stepPend(dt);
    this.stepPhase(dt);
  }
  flow(dt) {
    this.ft = (this.ft || 0) - dt; if (this.ft > 0) return; this.ft = .2;
    this.players.forEach((p, i) => { if (!p.gone) this.ff[i] = flowField(this.level, p.x, p.z, this.broken); });
  }
  stepPhase(dt) {
    this.pt -= dt;
    if (this.phase === 'intro') { if (this.pt <= 0) { this.phase = 'fight'; for (const p of this.alive) p.grace = Math.max(p.grace, GRACE.enter); if (this.type === 'boss') { this.boss = this.spawn(this.level.boss, 0, -5); this.boss.a = 0; this.ev('n', 'boss'); } else this.spawnWave(); } }
    else if (this.phase === 'fight') {
      this.spawnLock = Math.max(0, (this.spawnLock || 0) - dt); if (this.spawnLock > 0) return;
      const n = this.enemies.length;
      if (this.type !== 'boss' && this.wave < this.waves.length && n <= 2 + this.n) { this.spawnWave(); return; }
      if (n === 0 && (this.type === 'boss' ? !this.boss || this.boss.hp <= 0 : this.wave >= this.waves.length)) this.clear();
    } else if (this.phase === 'clear') { if (this.pt <= 0) this.reward(); }
    else if (this.phase === 'reward') { if (this.players.every(p => p.gone || !p.offer)) this.openDoors(); }
    else if (this.phase === 'doors') this.stepDoors(dt);
  }
  clear() {
    this.phase = 'clear'; this.pt = this.type === 'boss' ? 2.4 : .7; this.projs.forEach(p => this.ev('q', p.id, r2(p.x), r2(p.z))); this.projs = []; this.zones = [];
    for (const p of this.players) { if (p.gone) continue; if (p.down) this.raise(p, .35); this.heal(p, p.st.regen + p.st.maxhp * (p.nohit ? .1 : this.heat >= 4 ? 0 : .03)); if (p.nohit) this.ev('n', 'clean', p.i); if (this.type === 'boss') this.heal(p, p.st.maxhp * .4); }
    this.ev('n', 'clear'); if (this.type === 'gold') this.gold(45 + this.room * 7);
    if (this.type === 'boss') this.stats.bosses++;
    if (this.type === 'elite') this.stats.elites++;
  }
  reward() {
    if (this.room >= TOTAL_ROOMS - 1) { this.phase = 'win'; this.ev('n', 'win'); return; }
    this.phase = 'reward'; const good = this.type === 'boss' || this.type === 'elite';
    this.luck = good ? 1 : Math.min(.25, this.room * .015);
    for (const p of this.players) { if (p.gone) continue; // 비어 있는 칸을 먼저 채우고, 그다음 축복을 고른다
      p.want = []; LEARN.forEach((r, n) => { if (this.room >= r && !p.sk[n]) p.want.push('l' + n); });
      if (!p.want.length && (this.type === 'boss' || this.type === 'skill')) p.want.push('skill');
      if (this.type !== 'skill' || p.want[0] !== 'skill') p.want.push('boon');
      this.nextOffer(p); }
  }
  nextOffer(p) { p.offer = null; while (!p.offer && p.want.length) { p.okind = p.want.shift(); p.offer = this.rollKind(p); } }
  rollKind(p) { const k = p.okind; if (k === 'boon') return this.rollOffer(p, 3, this.luck); if (k[0] === 'l') return this.pickN(skillsOf(p.hero, +k[1]), 3).map(id => ({ id, l: 1, r: 0 })); return this.rollSkill(p) || this.rollOffer(p, 3, 1); }
  pickN(a, n) { a = [...a]; const o = []; while (o.length < n && a.length) o.push(a.splice((this.R() * a.length) | 0, 1)[0]); return o; }
  // 가진 기술의 강화 한 장과 전용 축복 한 장은 꼭 넣고, 나머지는 강화와 교체를 섞는다. 바꾼 기술은 그 칸의 단계를 물려받는다
  rollSkill(p) {
    const up = [], sw = []; p.sk.forEach((id, n) => { if (!id) return; if (p.sl[n] < SKILL_MAX) up.push({ id, l: p.sl[n] + 1, r: p.sl[n] }); for (const q of skillsOf(p.hero, n)) if (q !== id) sw.push({ id: q, l: p.sl[n], r: p.sl[n] - 1 }); });
    const u = this.upCard(p); if (!up.length && !u) return null; const a = up.length ? this.pickN(up, 1) : [u], c = u && a[0] !== u ? [u] : []; return [...a, ...this.pickN([...up.filter(o => o !== a[0]), ...this.pickN(sw, 4)], 2 - c.length), ...c];
  }
  upCard(p) { const c = [0, 1, 2].filter(n => p.sk[n] && (p.boons['s' + n] || 0) < boonMax('s' + n)); return c.length ? { id: 's' + c[(this.R() * c.length) | 0], l: 1, r: 1 } : null; }
  rollOffer(p, n, luck, shop) {
    const pool = Object.keys(BOONS).filter(id => { const b = BOONS[id]; return !b.up && (!b.only || b.only === p.hero) && (p.boons[id] || 0) < boonMax(id) && (!b.co || this.co) && (b.sk == null || (b.sk < 0 ? p.sk.some(Boolean) : p.sk[b.sk])); }), out = [];
    const u = this.upCard(p); if (u && this.R() < (shop ? .7 : .5)) { if (shop) { u.r = 1; u.c = shopPrice(1, this.room, this.co, p.meta); } out.push(u); } // 가진 기술의 전용 축복이 절반쯤 섞여 나온다
    while (out.length < n && pool.length) {
      const id = pool.splice((this.R() * pool.length) | 0, 1)[0], b = BOONS[id]; if (b.hero == null && b.el === 'void' && this.R() < .4 && pool.length > 4) continue;
      const u = this.R(), r = luck >= 1 ? (u < .28 ? 2 : 1) : u < .05 + luck * .4 ? 2 : u < .3 + luck ? 1 : 0;
      const l = Math.min(r + 1, boonMax(id) - (p.boons[id] || 0)); const o = { id, l, r: l - 1 }; if (shop) o.c = shopPrice(o.r, this.room, this.co, p.meta); out.push(o);
    }
    return out.length ? out : null;
  }
  choose(i, k) {
    const p = this.players[i]; if (!p) return;
    if (p.offer) { const o = p.offer[k]; if (!o) return; this.give(p, o); this.nextOffer(p); this.ev('n', 'pick', i); }
    else if (p.shop && this.type === 'shop') { const o = p.shop[k]; if (!o || o.sold || p.gold < o.c) return; if (o.id === 'potion') { if (p.hp >= p.st.maxhp) return; p.gold -= o.c; o.sold = 1; this.heal(p, p.st.maxhp * POTION.heal); return this.ev('n', 'pick', i); } p.gold -= o.c; o.sold = 1; this.give(p, o); for (const q of p.shop) if (!q.sold && q.id !== 'potion') q.c = Math.round(q.c * SHOP.up / 5) * 5; this.ev('n', 'pick', i); }
  }
  reroll(i) { const p = this.players[i]; if (!p || !p.offer || p.rr <= 0) return; if (p.okind === 'l2') return; p.rr--; p.offer = this.rollKind(p); }
  give(p, o) { const S = SKILLS[o.id]; if (S) { p.sk[S.s] = o.id; p.sl[S.s] = o.l; return; } const m0 = p.st.maxhp; p.boons[o.id] = Math.min(boonMax(o.id), (p.boons[o.id] || 0) + o.l); this.restat(p); const d = p.st.maxhp - m0; if (d > 0) p.hp += d; p.hp = Math.min(p.hp, p.st.maxhp); }
  openDoors() {
    this.phase = 'doors'; const k = this.room % ROOMS_PER_BIOME;
    if (k === ROOMS_PER_BIOME - 2) this.doors = ['boss'];
    else if (k === ROOMS_PER_BIOME - 1) this.doors = ['boon'];
    else { const c = this.type === 'shop' || this.type === 'spring' ? ['boon', 'elite', 'gold', 'skill'] : ['boon', 'elite', 'gold', 'skill', 'skill', 'shop', 'shop', 'spring']; const a = c[(this.R() * c.length) | 0]; if (a === 'skill' && !this.players.some(p => !p.gone && p.sk.some(Boolean))) c.splice(0, c.length, 'boon', 'gold'); let b = a; while (b === a) b = c[(this.R() * c.length) | 0]; this.doors = [a, b]; }
    this.ev('n', 'doors');
  }
  doorPos(i) { const L = this.level; return this.doors.length === 1 && L.doors.length > 1 ? L.doors[0] : L.doors[i]; }
  goDoor(i, k) { const p = this.players[i]; if (this.phase === 'doors' && p && !p.down && !p.gone) { p.go = this.doors[k] ? k : -1; p.gt = 0; } } // 문 앞에서 F 를 눌러 고른다. 다시 누르면 취소
  stepDoors(dt) {
    const al = this.alive; if (!al.length) return;
    if (this.type === 'spring') for (const p of al) if (!p.healed && hyp(p.x, p.z) < 3) { p.healed = true; this.heal(p, p.st.maxhp * .45); this.ev('x', 'spring', 0, 0, 3); }
    for (const p of al) if (p.go >= 0) { if (atDoor(this.doorPos(p.go), p)) p.gt = 0; else if ((p.gt += dt) > .4) p.go = -1; } // 문에서 물러나면 취소. 손님의 위치는 조금 늦게 와서 잠깐 봐준다
    let v = -1, m = 0; this.doors.forEach((d, i) => { const n = al.filter(p => p.go === i).length; if (n > m || (n && n === m && i === this.vote)) { v = i; m = n; } }); const all = m === al.length;
    if (v !== this.vote) { this.vote = v; this.doorT = 0; } if (v < 0) return;
    this.doorT += dt; if (all !== this.dall) { this.dall = all; if (all) this.doorT = 0; } if (this.doorT > (all ? DWELL : 8)) this.nextRoom(this.doors[v]);
  }

  /* ───────── 플레이어 ───────── */
  setPlayer(i, s) { const p = this.players[i]; if (!p || s.rm !== this.room) return; if (isFinite(s.x) && isFinite(s.z)) { p.x = s.x; p.z = s.z; } if (isFinite(s.a)) p.a = s.a; if (s.inv > 0) p.inv = Math.min(.5, s.inv); }
  stepPlayers(dt) {
    for (const p of this.players) {
      if (p.gone) continue;
      p.inv = Math.max(0, p.inv - dt); p.grace = Math.max(0, p.grace - dt); p.rage = Math.max(0, p.rage - dt); p.storm = Math.max(0, p.storm - dt); p.veil = Math.max(0, p.veil - dt); p.keen = Math.max(0, (p.keen || 0) - dt); p.spin = Math.max(0, p.spin - dt); p.edge = Math.max(0, p.edge - dt); p.dz = Math.max(0, p.dz - dt); p.brace = Math.max(0, p.brace - dt); p.lsq = Math.min(.04, p.lsq + .02 * dt);
      if (p.down) { const o = this.alive.find(q => hyp(q.x - p.x, q.z - p.z) < 2.6); p.rev = o ? p.rev + dt / 2.6 * (1 + .3 * (o.st.revive || 0)) : Math.max(0, p.rev - dt * .4); if (p.rev >= 1) this.raise(p, .4 + .1 * (o?.st.revive || 0)); }
    }
    if (!this.alive.length && this.phase !== 'over') { this.phase = 'over'; this.ev('n', 'over'); }
  }
  raise(p, f) { p.down = false; p.rev = 0; p.hp = Math.max(1, Math.round(p.st.maxhp * f)); p.grace = GRACE.raise; this.ev('r', p.i); }
  heal(p, n) { if (p.down || p.gone || n <= 0) return; const b = p.hp; p.hp = Math.min(p.st.maxhp, p.hp + n); const d = p.hp - b; if (d >= 1) this.ev('g', p.i, Math.round(d)); }
  // shape 가 있으면 늦게 도착한 회피도 인정한다(손님은 0.15초 유예)
  hurt(p, dmg, shape, src) {
    if (p.down || p.gone || !(dmg > 0)) return; if (p.remote) { this.pend.push({ t: .15, p, dmg, shape, src }); return; } this.hurtNow(p, dmg, src);
  }
  stepPend(dt) { for (let i = this.pend.length - 1; i >= 0; i--) { const q = this.pend[i]; if (q.p.inv > 0) { this.pend.splice(i, 1); this.dodged(q.p); continue; } q.t -= dt; if (q.t <= 0) { this.pend.splice(i, 1); if (!q.shape || inShape(q.shape, q.p.x, q.p.z, HURT)) this.hurtNow(q.p, q.dmg, q.src); } } }
  // 공격을 구르기로 아슬아슬하게 피하면 Q 가 1.5초 빨리 돌아오고 다음 기본 공격이 세진다
  dodged(p) { if (p.dz <= 0) return; p.dz = 0; p.edge = LINK.edgeT + .8; this.ev('c', p.i, 1.5); this.ev('n', 'dodge', p.i); }
  hurtNow(p, dmg, src) {
    if (p.inv > 0 && !p.down && !p.gone) this.dodged(p); if (p.down || p.gone || p.inv > 0 || p.grace > 0 || p.storm > .8 || this.phase === 'clear') return;
    let d = dmg * p.st.dr * (p.spin > 0 ? .7 : p.brace > 0 ? .8 : 1) * (p.veil > 0 ? .4 : 1) * (p.storm > 0 ? .5 : 1); if (p.st.bond && this.mateNear(p)) d *= 1 - .05 * p.st.bond;
    d = Math.max(1, Math.round(d)); const ab = Math.min(p.sh, d); p.sh -= ab; p.hp -= d - ab; p.grace = GRACE.hit; p.nohit = false; this.ev('h', p.i, d, ab >= d ? 1 : 0);
    if (p.st.thorn) { this.ev('x', 'thorn', r2(p.x), r2(p.z), 3.6); this.area({ t: 'circle', x: p.x, z: p.z, r: 3.6 }, p.st.atk * p.st.thorn, p.i, { kb: 5, np: 1 }); }
    if (p.hp <= 0) { p.hp = 0; if (p.self > 0) { p.self--; this.raise(p, .5); this.ev('n', 'self', p.i); return; } p.down = true; p.rev = 0; p.downs++; p.spin = p.rage = 0; this.ev('w', p.i); }
  }
  mateNear(p) { return this.players.some(q => q !== p && !q.down && !q.gone && hyp(q.x - p.x, q.z - p.z) < 8); }
  power(p) { let m = 1 + p.st.greed * Math.floor(p.gold / 100); if (p.rage > 0) m *= 1.3; if (p.hero === 'barbarian' && p.st.h3) m *= 1 + (1 - p.hp / p.st.maxhp) * .35 * p.st.h3; if (p.st.bond && this.mateNear(p)) m *= 1 + .09 * p.st.bond; return p.st.atk * m; }
  area(s, dmg, pi, o = {}) {
    let n = 0; for (const e of [...this.enemies]) if (e.hp > 0 && e.st !== 'spawn' && inShape(s, e.x, e.z, e.r)) { this.hit(e, dmg, pi, { ang: s.t === 'cone' || s.t === 'line' ? s.a : Math.atan2(e.x - s.x, e.z - s.z), ...o }); n++; }
    this.level.breaks.forEach((b, i) => { if (!this.broken.has(i) && inShape(s, b.x, b.z, b.r)) this.smash(i); }); return n;
  }
  smash(i) {
    if (this.broken.has(i)) return; this.broken.add(i); const b = this.level.breaks[i]; this.ev('b', i); const u = this.R();
    if (u < .3) this.gold(2 + (this.R() * 4 | 0), b.x, b.z); else if (u < .37) this.heart(b.x, b.z);
  }
  gold(n, x, z) { for (const p of this.players) p.gold += Math.round(n * p.st.gold * this.pk('gold')); if (x != null) this.ev('o', 0, r2(x), r2(z), Math.min(6, 1 + (n / 3 | 0))); }
  heart(x, z) { const a = this.alive.sort((p, q) => p.hp / p.st.maxhp - q.hp / q.st.maxhp)[0]; if (!a) return; this.ev('o', 1, r2(x), r2(z), a.i); this.after(.7, () => this.heal(a, 10 + a.st.maxhp * .07)); }

  /* 기술이 함께 쓰는 도구 */
  x(k, x, z, r, i = -1) { i < 0 ? this.ev('x', k, r2(x), r2(z), r2(r)) : this.ev('x', k, r2(x), r2(z), r2(r || 0), i + 1); } // i 를 주면 그 플레이어의 기술로 그린다
  ticks(T, every, fn) { let n = 0; for (let t = every; t <= T + .001; t += every) { const q = n++; this.after(t, () => fn(q)); } }
  shield(p, n) { p.sh = Math.min(100, p.sh + Math.round(n)); }
  freezeIn(S, t) { for (const e of this.enemies) if (e.hp > 0 && e.st !== 'spawn' && inShape(S, e.x, e.z, e.r)) this.freeze(e, t); }
  pull(x, z, r, v, f) { for (const e of this.enemies) { if (f && !f(e)) continue; const d = hyp(e.x - x, e.z - z); if (d < r && d > 1 && !e.D.boss && e.st !== 'spawn') { e.kx = (x - e.x) / d * v * (e.D.heavy || 1); e.kz = (z - e.z) / d * v * (e.D.heavy || 1); } } }
  pick(x, z, r) { const c = this.enemies.filter(e => e.hp > 0 && e.st !== 'spawn' && hyp(e.x - x, e.z - z) < r); return c.length ? c[(this.R() * c.length) | 0] : null; }

  hit(e, base, pi, o = {}) {
    if (e.hp <= 0 || (e.D.boss && e.st === 'spawn') || e.under) return; const p = this.players[pi], s = p.st; let d = base * (.93 + this.R() * .14), fl = 0, crit = o.crit;
    if (o.b) { // 기본 공격: 약점을 터뜨리고, Q 를 앞당기고, 영웅마다 다른 효과를 낸다
      if (e.mk > 0) { d *= LINK.mark; e.mk = 0; fl |= 8; this.ev('x', 'weak', r2(e.x), r2(e.z), 1.4, pi + 1); }
      if (p.sk[1] && this.time > p.cutAt) { p.cutAt = this.time + .2; this.ev('c', pi, LINK.cut); }
      if (p.hero === 'rogue' && Math.abs(angd(Math.atan2(p.x - e.x, p.z - e.z), e.a)) > 1.4) { crit = 1; d *= 1.25; }
      if (o.em) { e.em = Math.min(4, (e.em || 0) + 1); e.emt = 6; }
      if (o.pop && e.em > 0) { const n = e.em, X = e.x, Z = e.z, pw = this.power(p) * .3 * n * s.bas; e.em = 0; this.after(.05, () => { this.x('pop', X, Z, 2.6); this.area({ t: 'circle', x: X, z: Z, r: 2.6 }, pw, pi, { np: 1, kb: 3 }); }); }
    }
    if (o.q && !o.dot && e.hp > 0) e.mk = LINK.markT;
    if (e.tired > 0) d *= 1.3;
    if (s.shatter && (e.frz > 0 || e.chl > 0)) d *= 1 + s.shatter;
    if (!o.dot && (crit || this.R() < s.crit + (p.keen > 0 ? .4 : 0))) { d *= s.critd; fl |= 1; } if (o.dot) fl |= 2;
    d = Math.max(1, Math.round(d)); const real = Math.min(d, e.hp); e.hp -= d; p.dealt += real;
    p.ult = Math.min(1, p.ult + (o.ult ? .15 : 1) * s.ult * (real / e.max) * (e.D.boss ? 2.6 : e.D.cost * .036 * (e.af ? 3 : 1)) * (this.co ? 1.15 : 1));
    this.ev('d', e.id, d, fl, pi);
    const ls = s.ls + (p.rage > 0 ? .03 : 0); if (ls && !p.down) { const v = Math.min(real * ls, p.lsq * p.st.maxhp); p.lsq -= v / p.st.maxhp; p.lsb = (p.lsb || 0) + v; if (p.lsb >= 2) { this.heal(p, p.lsb); p.lsb = 0; } } // 때리기만 해서 버틸 수 없게 1초에 최대 체력의 2%까지만 회복한다
    if (!o.dot && this.co) { // 협공
      e.lh[pi] = this.time; let m = -1; for (let i = 0; i < e.lh.length; i++) if (i !== pi && (m < 0 || e.lh[i] > e.lh[m])) m = i; // 가장 최근에 같은 적을 때린 동료
      if (this.time - e.lh[m] < 2.2 && this.time > e.dcd && e.hp > 0) { e.dcd = this.time + 1.7; const a = this.players[m], v = Math.round((this.power(p) + this.power(a)) * .65 * (s.duo + a.st.duo) / 2); e.hp -= v; p.dealt += v / 2; a.dealt += v / 2; this.stats.duo++; this.ev('d', e.id, v, 4, pi); this.ev('x', 'duo', r2(e.x), r2(e.z), 1.6, pi + 1); p.ult = Math.min(1, p.ult + .012); a.ult = Math.min(1, a.ult + .012); } }
    if (!o.dot && !o.np) {
      if (s.burn) e.burn = { dps: s.burn * this.power(p), t: 3, pi, k: .5 };
      if (s.chill) { e.chl = 2.6; e.cha = s.chill; if (!e.D.boss && ++e.chs >= 5) { e.chs = 0; this.freeze(e, 1.3); } }
      if (s.chain && this.R() < .22) this.zap(e, pi, s.chain);
      if ((fl & 1) && p.hero === 'rogue' && s.h3) { const q = this.near(e.x, e.z, 9, e); if (q) for (let k = 0; k < s.h3; k++) this.shoot(pi, 3, e.x, e.z, Math.atan2(q.x - e.x, q.z - e.z) + (k - (s.h3 - 1) / 2) * .22, 26, .5, .45, this.power(p) * .6, { np: 1, skip: e.id }); }
      if (s.exec && !e.D.boss && e.hp > 0 && e.hp / e.max < s.exec) { e.hp = 0; this.ev('x', 'exec', r2(e.x), r2(e.z), 1.4, pi + 1); }
    }
    if (o.slow) { e.chl = Math.max(e.chl, 2.2); e.cha = Math.max(e.cha || 0, o.slow); }
    if (o.kb && !e.D.boss) { const k = o.kb * (e.D.heavy || 1) * (e.af === 3 ? .35 : 1); e.kx = Math.sin(o.ang) * k * 2.4; e.kz = Math.cos(o.ang) * k * 2.4; }
    if (e.hp <= 0) return this.kill(e, pi, o.ang || 0);
    if (!o.dot && !e.D.boss && !e.af && (o.kb || 0) >= 1) { const strong = o.kb >= 6; if (e.st === 'wind' ? strong && !e.D.heavy : e.st !== 'spawn' && this.time > (e.poise || 0)) { this.cancel(e); e.st = 'chase'; e.stun = Math.max(e.stun, strong ? .42 : .2); this.play(e, 10); e.cd = Math.max(e.cd, .15); e.poise = this.time + 1.1; } }
    if (o.stun && !e.D.boss) { this.cancel(e); e.st = 'chase'; e.stun = Math.max(e.stun, o.stun * (e.af ? .5 : 1)); this.play(e, 10); }
  }
  freeze(e, t) { if (e.D.boss) { e.chl = 3; e.cha = Math.max(e.cha || 0, .3); return; } this.cancel(e); if (e.st === 'wind') e.st = 'chase'; e.frz = Math.max(e.frz, t * (e.af ? .55 : 1)); }
  near(x, z, r, not, set) { let b = null, bd = r; for (const e of this.enemies) { if (e === not || e.hp <= 0 || e.st === 'spawn' || set?.has(e.id)) continue; const d = hyp(e.x - x, e.z - z); if (d < bd) { bd = d; b = e; } } return b; }
  zap(e, pi, n) { const set = new Set([e.id]); let c = e; for (let k = 0; k < n; k++) { const q = this.near(c.x, c.z, 7, c, set); if (!q) break; set.add(q.id); this.ev('l', r2(c.x), r2(c.z), r2(q.x), r2(q.z)); const f = c; c = q; this.hit(q, this.power(this.players[pi]) * .75, pi, { np: 1, kb: 1, ang: Math.atan2(q.x - f.x, q.z - f.z) }); } }
  kill(e, pi, ang) {
    this.cancel(e); const i = this.enemies.indexOf(e); if (i < 0) return; this.enemies.splice(i, 1); const p = this.players[pi]; p.kills++; this.ev('k', e.id, r2(e.x), r2(e.z), r2(ang), e.D.i, e.af);
    this.gold(e.D.gold * (e.af ? 4 : 1), e.x, e.z); if (this.R() < (e.af ? .7 : .04)) this.heart(e.x, e.z);
    if (p.st.boom && !e.D.boss) { const x = e.x, z = e.z; this.after(.12, () => { this.ev('x', 'boom', r2(x), r2(z), 3.2); this.area({ t: 'circle', x, z, r: 3.2 }, this.power(p) * p.st.boom, pi, { kb: 4, np: 1 }); }); }
    if (e.t === 'bomber') { const s = { t: 'circle', x: e.x, z: e.z, r: 3 }; this.tele(null, s, .5); this.after(.5, () => { this.ev('x', 'bomb', r2(s.x), r2(s.z), s.r); this.area(s, e.dmg * 3.2, pi, { kb: 8, np: 1 }); this.strike(s, e.dmg * .8); }); }
    if (e.t === 'coffin') this.spawn('minion', e.x, e.z); if (e.t === 'slag') { const s = { t: 'circle', x: e.x, z: e.z, r: 1.9 }; this.tele(null, s, .55); this.after(.55, () => { this.ev('x', 'bomb', r2(s.x), r2(s.z), s.r); this.zone(s.x, s.z, 1.8, 2.4, e.dmg * .3); }); }
    if (e.D.boss) { for (const o of [...this.enemies]) { o.hp = 0; this.kill(o, pi, 0); } }
  }

  // 플레이어 행동. 손님 것도 같은 길로 들어온다. k: 0 기본, 1 RMB, 2 Q, 3 궁극기, 4 구르기
  act(i, A) {
    const p = this.players[i]; if (!p || p.down || p.gone || A.rm !== this.room) return; if (![A.x, A.z, A.a, A.tx, A.tz].every(isFinite)) return;
    const H = HEROES[p.hero], s = p.st, P = () => this.power(p), fx = Math.sin(A.a), fz = Math.cos(A.a); p.x = A.x; p.z = A.z; p.a = A.a;
    const L = this.level, rage = p.rage > 0 ? 1.45 : 1;
    if (A.k === 0) {
      const c = H.combo[A.s % H.combo.length], end = A.s % 3 === 2, edge = p.edge > 0 ? LINK.edge : 1; p.edge = 0; if (p.hero === 'barbarian') p.brace = c.dur / (s.as * rage); const d = c.dur * c.hit / (s.as * rage);
      this.after(Math.max(.02, d - (p.remote ? .08 : 0)), () => {
        if (p.down) return; let pw = P() * c.mul * edge * s.bas; const x = p.x, z = p.z;
        if (c.proj) { const n = 1 + s.h3; for (let k = 0; k < n; k++) this.shoot(i, c.proj.k, x + fx * .9, z + fz * .9, A.a + (k - (n - 1) / 2) * .16, c.proj.spd, c.proj.ttl, c.proj.r, pw * (k ? .7 : 1), { kb: c.kb, pierce: c.proj.pierce || 0, b: 1, em: !end && !k, pop: end }); }
        else { const S = { ...c.shape, x, z, a: A.a }; if (edge > 1) S.r += .8; if (p.hero === 'barbarian') { let m = -1; for (const e of this.enemies) if (e.st !== 'spawn' && inShape(S, e.x, e.z, e.r)) m++; pw *= 1 + Math.min(.6, .12 * Math.max(0, m)); }
          const m = this.area(S, pw, i, { kb: c.kb, b: 1, stun: p.hero === 'knight' && end ? .5 : 0 }); if (p.hero === 'knight' && end && m && p.sh < 40) this.shield(p, 6);
          if (p.hero === 'knight' && end && s.h3) this.shoot(i, 4, x + fx, z + fz, A.a, 20, .7, 1.3, P() * (.7 + .4 * s.h3), { kb: 3, pierce: 99 }); }
        if (end && s.shock) { const X = x + fx * 2.4, Z = z + fz * 2.4; this.after(.08, () => { this.ev('x', 'shock', r2(X), r2(Z), 3.4, i + 1); this.area({ t: 'circle', x: X, z: Z, r: 3.4 }, P() * s.shock, i, { kb: 5, np: 1 }); }); }
      });
    } else if (A.k >= 1 && A.k <= 3) {
      const n = A.k - 1, S = SKILLS[p.sk[n]]; if (!S) return; const ult = n === 2, l = p.sl[n];
      if (ult) { if (p.ult < .999) return; p.ult = 0; this.ev('n', 'ult', i); if (s.echo) for (const q of this.players) if (q !== p) q.ult = Math.min(1, q.ult + s.echo); }
      if (S.inv) p.inv = Math.max(p.inv, S.inv);
      S.run(n === 1 ? this.marking() : this, p, i, A, { P, m: S.mul * s.skd * lvMul(l) * (1 + UPDMG * s.up[n]) * (n === 0 ? 1 + .35 * s.h1 : n === 1 ? 1 + .25 * s.h2 : 1), g: n === 0 ? 1 + .12 * s.h1 : 1, u: 1 + .2 * (l - 1), v: s.up[n], o: { ult: 1, np: 1 } });
    } else if (A.k === 4) { p.inv = Math.max(p.inv, DASH.inv); p.edge = LINK.edgeT; p.dz = .36; if (s.fdash) { this.ev('x', 'boom', r2(A.x), r2(A.z), 2.8); this.area({ t: 'circle', x: A.x, z: A.z, r: 2.8 }, P() * s.fdash, i, { kb: 6, np: 1 }); } }
  }
  // Q 기술이 쓰는 규칙. 맞은 적에게 약점을 새긴다
  marking() { const w = Object.create(this), q = o => ({ ...o, q: 1 }); w.area = (s, d, i, o) => this.area(s, d, i, q(o)); w.hit = (e, d, i, o) => this.hit(e, d, i, q(o)); w.shoot = (...a) => { a[9] = q(a[9]); return this.shoot(...a); }; w.after = (...a) => this.after(...a); return w; }
  shoot(ow, k, x, z, a, spd, ttl, r, dmg, o = {}) { const q = { id: this.pid++, ow, k, x, z, a, spd, ttl, r, dmg, o, hit: new Set(o.skip ? [o.skip] : []), left: (o.pierce || 0) + 1 }; this.projs.push(q); this.ev('p', q.id, ow, k, r2(x), r2(z), r2(a), spd, r2(ttl)); return q; }
  stepProj(dt) {
    for (const q of [...this.projs]) {
      q.ttl -= dt; q.x += Math.sin(q.a) * q.spd * dt; q.z += Math.cos(q.a) * q.spd * dt; let end = q.ttl <= 0;
      if (!this.level.isFloor(q.x, q.z) || (q.k !== 4 && this.level.solids.some(s => hyp(s.x - q.x, s.z - q.z) < s.r * .8))) end = true;
      if (q.ow < FOE) {
        if (q.o.tick && (q.tk = (q.tk ?? .1) - dt) <= 0) { q.tk = q.o.tick.every; this.area({ t: 'circle', x: q.x, z: q.z, r: q.o.tick.r }, q.o.tick.dmg(), q.ow, { np: 1, kb: .5 }); }
        if (!q.o.ghost) for (const e of [...this.enemies]) { if (end && !q.o.boom) break; if (e.st === 'spawn' || q.hit.has(e.id) || hyp(e.x - q.x, e.z - q.z) > e.r + q.r) continue; if (q.o.boom) { end = true; break; } q.hit.add(e.id); this.hit(e, q.dmg, q.ow, { kb: q.o.kb, ang: q.a, np: q.o.np, stun: q.o.stun, slow: q.o.slow, b: q.o.b, em: q.o.em, pop: q.o.pop, q: q.o.q }); if (--q.left <= 0) end = true; }
        this.level.breaks.forEach((b, i) => { if (!this.broken.has(i) && hyp(b.x - q.x, b.z - q.z) < b.r + q.r * .6) { this.smash(i); if (!q.o.pierce) end = true; } });
        if (end && q.o.boom) { this.ev('x', q.o.fx || 'fire', r2(q.x), r2(q.z), q.o.boom, ...(q.ow === FOE ? [] : [q.ow + 1])); this.area({ t: 'circle', x: q.x, z: q.z, r: q.o.boom }, q.dmg, q.ow, { kb: q.o.kb, q: q.o.q }); }
      } else if (q.dmg > 0) for (const p of this.players) if (!p.down && !p.gone && hyp(p.x - q.x, p.z - q.z) < HURT + q.r) { if (p.inv > 0) { this.dodged(p); continue; } if (p.storm > .8) continue; this.hurt(p, q.dmg, { t: 'circle', x: q.x + Math.sin(q.a) * q.spd * .08, z: q.z + Math.cos(q.a) * q.spd * .08, r: q.r + .7 }); end = true; break; }
      if (end) { q.o.end?.(q.x, q.z); this.projs.splice(this.projs.indexOf(q), 1); this.ev('q', q.id, r2(q.x), r2(q.z)); }
    }
  }
  zone(x, z, r, t, dmg) { this.zones.push({ t: 'circle', x, z, r, left: t, dmg, k: .3 }); this.ev('z', r2(x), r2(z), r2(r), t, -1); }
  stepZones(dt) { for (const z of [...this.zones]) { z.left -= dt; z.k -= dt; if (z.k <= 0) { z.k = .5; this.strike(z, z.dmg); } if (z.left <= 0) this.zones.splice(this.zones.indexOf(z), 1); } }

  /* ───────── 적 ───────── */
  tele(e, s, t) { t *= this.hs; const id = this.tid++; this.ev('t', id, SHAPES.indexOf(s.t), r2(s.x), r2(s.z), r2(s.a || 0), r2(s.r), r2(s.t === 'cone' ? s.arc : s.w || 0), r2(t)); if (e) (e.tl || (e.tl = [])).push(id); return id; }
  cancel(e) { e.under = 0; if (e.tl?.length) { for (const id of e.tl) this.ev('u', id); e.tl = []; } }
  strike(s, dmg) { for (const p of this.players) if (!p.down && !p.gone && inShape(s, p.x, p.z, HURT)) this.hurt(p, dmg, { ...s }); }
  target(e) { let b = null, bd = 1e9; for (const p of this.alive) { let d = hyp(p.x - e.x, p.z - e.z) - (e.tg === p.i ? 1.5 : 0); if (p.storm > 0) d += 6; if (d < bd) { bd = d; b = p; } } if (b) e.tg = b.i; return b; }
  // 예고 → 타격
  swing(e, s, wind, an, dmg = 1, o = {}) {
    e.st = 'wind'; e.wt = wind + (o.rec ?? .6); if (an != null) this.play(e, an); this.tele(e, s, wind);
    this.after(wind, () => { if (e.st !== 'wind' || e.frz > 0) return; e.tl = []; this.strike(s, e.dmg * dmg); if (o.fx) this.ev('x', o.fx, r2(s.t === 'line' ? s.x + Math.sin(s.a) * s.r / 2 : s.x), r2(s.t === 'line' ? s.z + Math.cos(s.a) * s.r / 2 : s.z), r2(s.r)); o.then?.(); }, e);
  }
  move(e, vx, vz, sp, dt) { const c = e.chl > 0 ? 1 - Math.min(.6, e.cha || .2) : 1; e.x += vx * sp * c * dt; e.z += vz * sp * c * dt; }
  face(e, a, dt, sp = 9) { e.a += Math.max(-sp * dt, Math.min(sp * dt, angd(a, e.a))); }
  stepEnemy(e, dt) {
    if (e.burn) { e.burn.t -= dt; e.burn.k -= dt; if (e.burn.k <= 0) { e.burn.k += .5; this.hit(e, e.burn.dps * .5, e.burn.pi, { dot: 1 }); if (e.hp <= 0) return; } if (e.burn.t <= 0) e.burn = null; }
    e.chl = Math.max(0, e.chl - dt); if (!e.chl) e.chs = 0;
    if (e.mk > 0) e.mk -= dt; if (e.em && (e.emt -= dt) <= 0) e.em = 0;
    if (e.kx || e.kz) { e.x += e.kx * dt; e.z += e.kz * dt; const k = Math.exp(-9 * dt); e.kx *= k; e.kz *= k; if (Math.abs(e.kx) + Math.abs(e.kz) < .2) e.kx = e.kz = 0; }
    if (e.dash) { const d = e.dash; d.t -= dt; if (e.D.boss && d.stop && !this.level.isFloor(e.x + Math.sin(d.a) * (e.r + .5), e.z + Math.cos(d.a) * (e.r + .5))) d.t = 0; e.x += Math.sin(d.a) * d.v * dt; e.z += Math.cos(d.a) * d.v * dt; if (d.t <= 0) e.dash = null; }
    collide(this.level, e, e.r * .8, e.D.boss ? this.crush(e) : this.broken);
    if (e.frz > 0) { e.frz -= dt; return; }
    if (e.stun > 0) { e.stun -= dt; if (e.stun <= 0) this.loop(e, 1); return; }
    if (e.st === 'spawn') { e.wt -= dt; if (e.wt <= 0) { e.st = 'chase'; this.loop(e, 1); } return; }
    if (e.st === 'wind') { e.wt -= dt / this.hs; if (e.wt <= 0) { e.st = 'chase'; this.loop(e, 1); } return; }
    const p = this.target(e); if (!p) { this.loop(e, 1); return; }
    e.cd -= dt * (e.af === 2 ? 1.4 : 1) * (this.heat >= 3 ? 1.25 : 1); const dx = p.x - e.x, dz = p.z - e.z, d = hyp(dx, dz) || .01, a = Math.atan2(dx, dz);
    if (e.D.boss) return this.bossAI(e, p, d, a, dt);
    this[e.t](e, p, d, a, dt);
  }
  crush(e) { this.level.breaks.forEach((b, i) => { if (!this.broken.has(i) && hyp(b.x - e.x, b.z - e.z) < b.r + e.r) this.smash(i); }); return this.broken; }
  walk(e, p, d, a, dt, sp = 1, an = 3) {
    let v = d < 3 ? null : this.ff[p.i]?.(e.x, e.z); if (!v) v = [Math.sin(a), Math.cos(a)];
    const m = Math.atan2(v[0], v[1]); this.face(e, m, dt); this.move(e, v[0], v[1], e.sp * sp, dt); this.loop(e, an);
  }
  // 한 사람을 동시에 노리는 적의 수를 묶고, 공격과 공격 사이에 숨 돌릴 틈을 둔다
  slots(e, n) { const r = e.D.ranged ? 1 : 0, p = this.players[e.tg]; if (!p || this.time < p.qt[r] || p.grace > .9) return false; if (this.enemies.filter(q => q !== e && q.st === 'wind' && q.tg === e.tg && !!q.D.ranged === !!r).length >= n) return false; p.qt[r] = this.time + (r ? .7 : .32) * (this.heat >= 3 ? .55 : 1); return true; }
  // 물러나기. 열두 방향 중 넓게 트인 쪽을 골라 벽을 끼고 돌아 나온다. 오래 물러나면 멈춰 서서 싸운다
  flee(e, p, d, a, dt) {
    e.fr = (e.fr || 0) + dt; if (e.fr > 1.8) { if (e.fr > 4) e.fr = 0; return this.circle(e, p, d, a, dt); }
    if ((e.fk = (e.fk || 0) - dt) <= 0) { e.fk = .25; let b = -1e9; const L = this.level, free = (x, z) => L.isFloor(x - .9, z) && L.isFloor(x + .9, z) && L.isFloor(x, z - .9) && L.isFloor(x, z + .9) && !L.solids.some(s => hyp(s.x - x, s.z - z) < s.r + e.r);
      for (let k = 0; k < 12; k++) { const q = a + Math.PI + k / 12 * TAU; let n = 0; for (const f of [1.2, 2.6, 4.2, 6]) { if (!free(e.x + Math.sin(q) * f, e.z + Math.cos(q) * f)) break; n = f; } if (!n) continue; const x = e.x + Math.sin(q) * n, z = e.z + Math.cos(q) * n, v = Math.min(9, hyp(p.x - x, p.z - z)) + n * .7 + Math.cos(angd(q, e.fd ?? q)) * .8 - (Math.cos(angd(q, a)) > .75 ? 5 : 0); if (v > b) { b = v; e.fd = q; } } }
    this.face(e, a, dt); this.move(e, Math.sin(e.fd ?? a), Math.cos(e.fd ?? a), e.sp, dt); this.loop(e, 2);
  }
  circle(e, p, d, a, dt) { this.face(e, a, dt); const k = d < 3 ? -.5 : .15; if (!this.level.isFloor(e.x + Math.cos(a) * e.side * 1.6, e.z - Math.sin(a) * e.side * 1.6)) e.side *= -1; this.move(e, Math.cos(a) * e.side + Math.sin(a) * k, -Math.sin(a) * e.side + Math.cos(a) * k, e.sp * .4, dt); this.loop(e, 2); if (this.R() < dt * .5) e.side *= -1; }
  minion(e, p, d, a, dt) {
    if (d < 2.3 + e.r) { if (e.cd <= 0 && this.slots(e, 3)) { e.a = a; e.cd = 1.4 + this.R() * .9; this.swing(e, { t: 'cone', x: e.x, z: e.z, a, r: 2.6 + e.r * .6, arc: 42 * DEG }, .62, 4, 1); } else this.circle(e, p, d, a, dt); }
    else this.walk(e, p, d, a, dt, 1, e.sp > 5 ? 3 : 3);
  }
  warrior(e, p, d, a, dt) {
    if (d < 3.4 + e.r) { if (e.cd <= 0 && this.slots(e, 3)) { e.a = a; e.cd = 2.3 + this.R(); if (this.R() < .6) this.swing(e, { t: 'circle', x: e.x + Math.sin(a) * 2.4, z: e.z + Math.cos(a) * 2.4, r: 2.6 * (e.af === 3 ? 1.3 : 1) }, .88, 5, 1.2, { rec: .7, fx: 'crack' }); else this.swing(e, { t: 'cone', x: e.x, z: e.z, a, r: 4.2, arc: 70 * DEG }, .72, 16, 1, { rec: .6 }); } else this.circle(e, p, d, a, dt); }
    else this.walk(e, p, d, a, dt, 1, 2);
  }
  archer(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 13 && this.slots(e, 2)) { e.a = a; e.cd = 2.6 + this.R() * 1.4; const n = e.af ? 3 : 1; e.st = 'wind'; e.wt = 1.25; this.play(e, 6); for (let k = 0; k < n; k++) this.tele(e, { t: 'line', x: e.x, z: e.z, a: a + (k - (n - 1) / 2) * .22, r: 13, w: .28 }, .75);
      this.after(.75, () => { if (e.st !== 'wind' || e.frz > 0) return; e.tl = []; this.play(e, 7); for (let k = 0; k < n; k++) this.shoot(FOE, 5, e.x + Math.sin(a) * .8, e.z + Math.cos(a) * .8, a + (k - (n - 1) / 2) * .22, 19, .95, .22, e.dmg); }, e); }
    else if (d < 5) this.flee(e, p, d, a, dt); else if (d > 10) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  mage(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 14 && this.slots(e, 2)) { e.a = a; e.cd = 3.2 + this.R() * 1.4;
      if (this.R() < .5) { const s = { t: 'circle', x: p.x, z: p.z, r: e.af ? 3.4 : 2.6 }; this.swing(e, s, 1.0, 8, 1.15, { fx: 'dark' }); }
      else { const n = e.af ? 7 : 3; e.st = 'wind'; e.wt = 1.5; this.play(e, 9); for (let k = 0; k < n; k++) this.tele(e, { t: 'line', x: e.x, z: e.z, a: a + (k - (n - 1) / 2) * .3, r: 9, w: .3 }, .8); this.after(.8, () => { if (e.st !== 'wind' || e.frz > 0) return; e.tl = []; for (let k = 0; k < n; k++) this.shoot(FOE, 6, e.x + Math.sin(a) * .8, e.z + Math.cos(a) * .8, a + (k - (n - 1) / 2) * .3, 8, 1.9, .3, e.dmg * .8); }, e); } }
    else if (d < 6) this.flee(e, p, d, a, dt); else if (d > 11) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  bomber(e, p, d, a, dt) { if (d < 2.2) { e.cd = 9; const s = { t: 'circle', x: e.x, z: e.z, r: 3.2 }; this.swing(e, s, .7, 10, 1, { then: () => { this.ev('x', 'bomb', r2(s.x), r2(s.z), s.r); e.hp = 0; const i = this.enemies.indexOf(e); if (i >= 0) this.enemies.splice(i, 1); this.ev('k', e.id, r2(e.x), r2(e.z), 0, e.D.i, 0); this.area(s, e.dmg * 2.4, p.i, { kb: 8, np: 1 }); } }); } else this.walk(e, p, d, a, dt); }
  stalker(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 8.5 && d > 2 && this.slots(e, 2)) { e.a = a; e.cd = 2.8 + this.R(); const s = { t: 'line', x: e.x, z: e.z, a, r: 8.5, w: .9 }; this.swing(e, s, .85, 14, 1.1, { rec: 1, then: () => { e.dash = { t: .2, a, v: 37 }; } }); }
    else if (d > 6) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  // 서리 주술사: 발밑이 얼어붙고, 터지며 얼음 조각이 사방으로 튄다
  hexer(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 13 && this.slots(e, 2)) { e.a = a; e.cd = 3.2 + this.R() * 1.4; const s = { t: 'circle', x: p.x, z: p.z, r: 2.3 }, n = e.af ? 10 : 6, o = this.R() * TAU; this.swing(e, s, 1.0, 8, 1.1, { fx: 'frost', then: () => { for (let k = 0; k < n; k++) this.shoot(FOE, 8, s.x + Math.sin(o + k / n * TAU) * 1.6, s.z + Math.cos(o + k / n * TAU) * 1.6, o + k / n * TAU, 7, 1.1, .28, e.dmg * .7); } }); }
    else if (d < 6) this.flee(e, p, d, a, dt); else if (d > 11) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  // 불씨 망령: 불덩이를 던져 바닥을 태운다
  cinder(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 8 && this.slots(e, 2)) { e.a = a; e.cd = 3 + this.R() * 1.4; const s = { t: 'circle', x: p.x, z: p.z, r: 2.1 }; this.swing(e, s, .85, 4, 1, { fx: 'bomb', then: () => this.zone(s.x, s.z, 2, 3, e.dmg * .3) }); }
    else if (d > 5) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  /* 구역마다 사는 적 */
  // 비석 박쥐: 맴돌다가 짧게 내리꽂고 지나간다
  bat(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 7 && d > 1.5 && this.slots(e, 2)) { e.a = a; e.cd = 2.1 + this.R(); this.swing(e, { t: 'line', x: e.x, z: e.z, a, r: 7.5, w: .7 }, .65, 14, 1, { rec: .5, then: () => { e.dash = { t: .22, a, v: 32 }; } }); }
    else if (d > 5.5) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  // 걷는 관: 앞으로 통째로 넘어진다. 부서지면 안에 있던 해골이 나온다
  coffin(e, p, d, a, dt) {
    if (d < 4.4 && e.cd <= 0 && this.slots(e, 3)) { e.a = a; e.cd = 2.6 + this.R(); this.swing(e, { t: 'line', x: e.x, z: e.z, a, r: 5 * (e.af === 3 ? 1.3 : 1), w: 1.1 }, .9, 5, 1.2, { rec: .9, fx: 'crack' }); }
    else if (d < 3) this.circle(e, p, d, a, dt); else this.walk(e, p, d, a, dt, 1, 2);
  }
  // 창고 쥐: 떼로 몰려와 문다
  rat(e, p, d, a, dt) {
    if (d < 1.9 + e.r) { if (e.cd <= 0 && this.slots(e, 4)) { e.a = a; e.cd = 1.2 + this.R() * .9; this.swing(e, { t: 'cone', x: e.x, z: e.z, a, r: 2.2, arc: 38 * DEG }, .5, 4, 1, { rec: .35 }); } else this.circle(e, p, d, a, dt); }
    else this.walk(e, p, d, a, dt);
  }
  // 나는 장부: 책장을 세 장 이어 날린다
  tome(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 13 && this.slots(e, 2)) { const n = e.af ? 5 : 3; e.a = a; e.cd = 3 + this.R() * 1.4; e.st = 'wind'; e.wt = 1.1 + n * .22; this.play(e, 9); this.tele(e, { t: 'line', x: e.x, z: e.z, a, r: 11, w: .4 }, .75);
      for (let k = 0; k < n; k++) this.after(.75 + k * .22, () => { if (e.st !== 'wind' || e.frz > 0) return; e.tl = []; const q = this.target(e); if (!q) return; e.a += Math.max(-.22, Math.min(.22, angd(Math.atan2(q.x - e.x, q.z - e.z), e.a))); this.shoot(FOE, 6, e.x + Math.sin(e.a) * .8, e.z + Math.cos(e.a) * .8, e.a, 12, 1.3, .28, e.dmg * .8); }, e); }
    else if (d < 5.5) this.flee(e, p, d, a, dt); else if (d > 10.5) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  // 한 번 뛰어 덮친다. 뛰기 전에 떨어질 자리가 보인다
  pounce(e, p, r, wind, fx, dmg, then) { const X = p.x, Z = p.z, b = Math.atan2(X - e.x, Z - e.z), L = Math.max(0, hyp(X - e.x, Z - e.z)); e.a = b; this.swing(e, { t: 'circle', x: X, z: Z, r }, wind, 13, dmg, { rec: .6, fx, then }); this.after(wind - .3, () => { if (e.st === 'wind' && !(e.frz > 0)) e.dash = { t: .3, a: b, v: L / .3 }; }, e); }
  gourd(e, p, d, a, dt) { if (e.cd <= 0 && d < 7.5 && this.slots(e, 2)) { e.cd = 2.5 + this.R(); this.pounce(e, p, 2.4 * (e.af === 3 ? 1.3 : 1), .9, 'crack', 1.1); } else if (d > 4) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt); }
  // 용암 덩이: 내려앉은 자리가 잠시 탄다
  slag(e, p, d, a, dt) { if (e.cd <= 0 && d < 6.5 && this.slots(e, 2)) { e.cd = 2.8 + this.R(); this.pounce(e, p, 2.1 * (e.af === 3 ? 1.3 : 1), .9, 'bomb', 1, () => this.zone(e.x, e.z, 1.8, 2.6, e.dmg * .3)); } else if (d > 3.5) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt); }
  // 도깨비불: 네 갈래로 불똥을 튀긴다. 다음번에는 비스듬히 튄다
  wisp(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 9 && this.slots(e, 2)) { const n = e.af ? 8 : 4, o = a + ((e.tw = !e.tw) ? 0 : Math.PI / n); e.a = a; e.cd = 2.7 + this.R() * 1.2; e.st = 'wind'; e.wt = 1.2; this.play(e, 8); for (let k = 0; k < n; k++) this.tele(e, { t: 'line', x: e.x, z: e.z, a: o + k / n * TAU, r: 8, w: .32 }, .8); this.after(.8, () => { if (e.st !== 'wind' || e.frz > 0) return; e.tl = []; for (let k = 0; k < n; k++) this.shoot(FOE, 7, e.x, e.z, o + k / n * TAU, 9, 1.1, .3, e.dmg * .9); }, e); }
    else if (d < 3.5) this.flee(e, p, d, a, dt); else if (d > 6.5) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  // 서리 늑대: 달려들어 물고, 돌아서서 한 번 더 문다
  wolf(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 8 && d > 2 && this.slots(e, 2)) { e.cd = 3 + this.R(); const go = n => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z); e.a = b; this.swing(e, { t: 'line', x: e.x, z: e.z, a: b, r: 7.5, w: .8 }, n ? .7 : .6, 14, 1, { rec: .55, then: () => { e.dash = { t: .2, a: b, v: 34 }; if (n) this.after(.34, () => { if (e.st === 'wind' && !(e.frz > 0)) go(0); }, e); } }); }; go(1); }
    else if (d > 6) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  // 얼음 정령: 얼음 가시가 땅을 달려온다
  shard(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 12 && this.slots(e, 2)) { e.a = a; e.cd = 3.2 + this.R() * 1.3; e.st = 'wind'; e.wt = 1.5; this.play(e, 8); for (const b of e.af ? [-.4, 0, .4] : [0]) this.march(e, a + b, 6, 1.25, 'frost', .85, .13, .9); }
    else if (d < 5.5) this.flee(e, p, d, a, dt); else if (d > 9.5) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  // 쇳덩이 일꾼: 느리지만 망치가 떨어지면 땅이 세 갈래로 터진다
  golem(e, p, d, a, dt) {
    if (d < 3.6 + e.r && e.cd <= 0 && this.slots(e, 2)) { e.a = a; e.cd = 3 + this.R(); const X = e.x + Math.sin(a) * 2.5, Z = e.z + Math.cos(a) * 2.5; this.swing(e, { t: 'circle', x: X, z: Z, r: 2.7 * (e.af === 3 ? 1.3 : 1) }, 1, 5, 1.2, { rec: .9, fx: 'slam', then: () => { for (const b of [-.6, 0, .6]) this.march(null, a + b, 3, 1.1, 'crack', .55, .12, e.dmg * .7, X, Z); } }); }
    else if (d < 3) this.circle(e, p, d, a, dt); else this.walk(e, p, d, a, dt, 1, 2);
  }
  // 땅을 달려가는 작은 폭발들. e 가 있으면 그 적이 쓰러질 때 멈추고 dmg 는 배수, 없으면 dmg 는 피해량이다
  march(e, a, n, r, fx, wind, gap, dmg, x = e.x, z = e.z) { for (let k = 1; k <= n; k++) this.after((k - 1) * gap, () => { const s = { t: 'circle', x: x + Math.sin(a) * k * r * 1.7, z: z + Math.cos(a) * k * r * 1.7, r }; if (!this.level.isFloor(s.x, s.z)) return; this.tele(null, s, wind); this.after(wind, () => { this.ev('x', fx, r2(s.x), r2(s.z), r); this.strike(s, e ? e.dmg * dmg : dmg); }, e); }, e); }
  separate() {
    const E = this.enemies; for (let i = 0; i < E.length; i++) { const a = E[i]; for (let j = i + 1; j < E.length; j++) { const b = E[j], dx = b.x - a.x, dz = b.z - a.z, m = a.r + b.r, d = hyp(dx, dz); if (d < m && d > .001) { const k = (m - d) / d * .4, wa = a.D.boss ? 0 : 1, wb = b.D.boss ? 0 : 1; a.x -= dx * k * wa; a.z -= dz * k * wa; b.x += dx * k * wb; b.z += dz * k * wb; } } }
  }

  /* ───────── 보스 ───────── */
  bossAI(e, p, d, a, dt) {
    // 체력 65%, 30% 에서 단계가 오른다. 오를 때마다 그 보스만의 큰 기술(jarlS 등)로 시작한다
    const ph = e.hp < e.max * PHASES[1] ? 3 : e.hp < e.max * PHASES[0] ? 2 : 1; if (ph > (e.pp || 1)) { e.pp = ph; e.ph = Math.max(e.ph, ph); e.sig = 1; e.tired = 0; e.st = 'wind'; e.wt = SHOCK.wind + 1; this.play(e, 12); this.ev('n', 'phase', e.pp); { const s = { t: 'circle', x: e.x, z: e.z, r: SHOCK.r }; this.tele(e, s, SHOCK.wind); this.ev('x', 'charge', r2(e.x), r2(e.z), r2(SHOCK.wind * this.hs)); this.after(SHOCK.wind, () => { e.tl = []; this.ev('x', 'roar', r2(s.x), r2(s.z), SHOCK.r); this.strike(s, e.dmg * .6); }, e); } e.cd = 0; return; }
    if (e.tired > 0) { e.tired -= dt; this.loop(e, 1); if (e.tired <= 0) e.cd = .5; return; }
    if (e.cd > 0) { const far = e.t === 'necro' || e.t === 'hunter' || e.t === 'tree'; if (far && d < 7) this.flee(e, p, d, a, dt); else if (d > (far ? 13 : 4.2)) this.walk(e, p, d, a, dt, 1, e.t === 'king' || e.t === 'pede' ? 3 : 2); else { this.face(e, a, dt, 5); this.loop(e, 1); } return; }
    if (e.sig) { e.sig = 0; e.a = a; e.cd = Math.max(1.4, this[e.t + 'S'](e, p, d, a) || 0); return; }
    e.a = a; const n = this[e.t + 'P'].length; let k; do k = (this.R() * n) | 0; while (k === e.pat); e.pat = k; const gap = this[e.t + 'P'][k].call(this, e, p, d, a);
    if (gap == null) { e.cd = 0; return; } e.cd = Math.max(.8, gap * 1.2) * [1, .82, .62][e.ph - 1];
    if (++e.pc >= 4 + e.ph) { e.pc = 0; const go = () => { if (e.st === 'wind') return this.after(.1, go, e); e.tired = this.heat >= 10 ? 1.3 : 2.6; this.play(e, 1); this.ev('n', 'tired'); }; this.after(.2, go, e); } // 몇 번 몰아친 뒤에는 지쳐서 빈틈을 보인다
  }
  // 사라지기 전에 나타날 자리를 바닥에 보여 주고, 나타난 뒤에도 잠깐 쉰다
  blink(e, min, then, rec) { e.st = 'wind'; e.wt = .9 + rec; const s = this.spot(min); this.play(e, 8); this.ev('x', 'portal', r2(s.x), r2(s.z), 2.2); this.after(.9, () => { this.ev('x', 'blink', r2(e.x), r2(e.z), 2); e.x = s.x; e.z = s.z; this.ev('x', 'blink', r2(e.x), r2(e.z), 2); then(); }, e); }
  rain(e, n, r, wind, every, dmg, fx, spread = 7) { n += Math.max(0, this.n - 2) * 3; if (this.n > 2) every *= .75; for (let k = 0; k < n; k++) this.after(k * every, () => { const q = this.alive[k % Math.max(1, this.alive.length)]; if (!q) return; const f = k < this.alive.length ? 0 : spread, X = q.x + (this.R() - .5) * f, Z = q.z + (this.R() - .5) * f, s = { t: 'circle', x: X, z: Z, r }; this.tele(null, s, wind); this.after(wind, () => { this.ev('x', fx, r2(X), r2(Z), r); this.strike(s, e.dmg * dmg); }, e); }, e); }
  adds(e, list) { for (const t of list) { if (this.enemies.length > 7 + this.n * 2) break; const s = this.spot(4); this.spawn(t, s.x, s.z); } }
  ring(e, n, off, spd, k = 6) { for (let i = 0; i < n; i++) this.shoot(FOE, k, e.x, e.z, off + i / n * TAU, spd, 3, .32, e.dmg * .75); }
  charge(e, a, wind, len, next) { e.a = a; const s = { t: 'line', x: e.x, z: e.z, a, r: len, w: 1.7 }; this.swing(e, s, wind, 14, 1.15, { rec: .55, fx: 'dash', then: () => { e.dash = { t: .28, a, v: (len - 1) / .28 }; next?.(); } }); }

  // 방을 가로지르는 돌진. 벽에 닿을 때까지 달리고, n 번 되풀이한다. 지나간 자리에서 side 가 옆으로 탄환을 흩뿌린다
  rush(e, n, w, an, o = {}) { const T = o.wind || .9; e.st = 'wind'; e.wt = n * (T + .75) + .3; const go = () => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z), L = this.level; let l = 4; while (l < 26 && L.isFloor(e.x + Math.sin(b) * (l + e.r), e.z + Math.cos(b) * (l + e.r))) l += .5; e.a = b; this.play(e, an); const s = { t: 'line', x: e.x, z: e.z, a: b, r: l + 1, w }; this.tele(e, s, T); this.after(T, () => { e.tl = []; this.ev('x', 'dash', r2(e.x), r2(e.z), 2); this.strike(s, e.dmg * 1.2); e.dash = { t: .34, a: b, v: l / .34, stop: 1 }; if (o.side) for (let i = 2; i < l; i += 3) for (const k of [-1, 1]) this.shoot(FOE, o.side, s.x + Math.sin(b) * i, s.z + Math.cos(b) * i, b + k * Math.PI / 2, 6, 1.6, .26, e.dmg * .6); this.after(.4, () => { o.then?.(); if (--n > 0) this.after(.3, go, e); else this.play(e, 1); }, e); }, e); }; go(); }
  // 숨결. 입에서 뿜는 부채꼴이 from 에서 to 까지 훑고 지나간다
  breath(e, from, to, m, fx, r = 15, arc = 17 * DEG, step = .22) { e.st = 'wind'; e.wt = 1.1 + m * step + .5; this.play(e, 8); for (let k = 0; k < m; k++) this.after(k * step, () => { const a = from + (to - from) * k / (m - 1), s = { t: 'cone', x: e.x, z: e.z, a, r, arc }; this.tele(e, s, .95); this.after(.95, () => { e.a = a; if (k % 3 === 0) this.play(e, 9); this.ev('x', fx, r2(e.x), r2(e.z), r2(a)); this.strike(s, e.dmg * .85); }, e); }, e); }
  // 떨어져 나간 두 주먹(손)이 번갈아 내리꽂힌다. n 번, every 초마다
  fists(e, n, every, r, fx, then) { e.st = 'wind'; e.wt = n * every + 1.6; this.play(e, 1); for (let k = 0; k < n; k++) this.after(.1 + k * every, () => { const A = this.alive, p = A[k % Math.max(1, A.length)]; if (!p) return; const o = k % 2 ? 1.6 : 0, u = this.R() * TAU, s = { t: 'circle', x: r2(p.x + Math.sin(u) * o), z: r2(p.z + Math.cos(u) * o), r }, T = .95; this.ev('x', 'fist', s.x, s.z, k % 2 + Math.round(T * this.hs * 100) / 1000); this.tele(null, s, T); this.after(T, () => { this.ev('x', fx, s.x, s.z, r); this.strike(s, e.dmg * 1.15); then?.(s, k); }, e); }, e); }
  // 가운데에서 바깥으로 번지는 땅울림. 고리가 지나간 안쪽으로 굴러 들어가면 피한다
  quakes(e, n, gap = .42) { const x = e.x, z = e.z; for (let k = 0; k < n; k++) this.after(k * gap, () => { const s = k ? { t: 'ring', x, z, r: 4.5 + k * 3.6, w: 4.5 + (k - 1) * 3.6 } : { t: 'circle', x, z, r: 4.5 }; this.tele(null, s, 1); this.after(1, () => { this.ev('x', 'wave', r2(x), r2(z), s.r); this.strike(s, e.dmg * 1.05); }, e); }, e); }
  // 방의 절반씩 번갈아 불태운다
  halves(e, n, T = 1.7) { const L = this.level, w = L.W, c = L.ox + (L.W - 1) * 2, f = this.R() < .5 ? 0 : 1; e.st = 'wind'; e.wt = n * T + 1.4; for (let k = 0; k < n; k++) this.after(k * T, () => { this.play(e, 8); const d = (k + f) % 2 ? 1 : -1, s = { t: 'line', x: c + d * w, z: L.oz - 3, a: 0, r: L.H * 4 + 2, w: w - .3 }; this.tele(null, s, T); this.after(T, () => { this.play(e, 9); this.ev('x', 'half', r2(s.x), r2(L.oz + (L.H - 1) * 2), r2(w)); this.strike(s, e.dmg * 1.45); }, e); }, e); }
  keeperS(e) { this.fists(e, 6 + this.n * 2, .42, 3, 'slam', (s, k) => { if (k % 3 === 2) this.ringAt(s, 8, 7, e.dmg * .6); }); this.adds(e, Array(this.n * 2).fill('minion')); return 1.6; }
  necroS(e) { const t = this.R() * TAU; this.breath(e, t, t + TAU * (e.pp > 2 ? 1.35 : 1), e.pp > 2 ? 24 : 18, 'soul', 24, 13 * DEG, .2); this.after(1.2, () => this.fists(e, 5 + this.n, .8, 2.8, 'dark'), e); this.after(1.25, () => { e.wt = 5.2; }, e); return 1.8; }
  hunterS(e) { this.rush(e, e.pp > 2 ? 5 : 4, 2.1, 17, { wind: .8, side: 5 }); return 1.6; }
  jarlS(e) { const h = e.pp > 2 ? 3 : 2; e.st = 'wind'; e.wt = h * 1.9 + 1.4; for (let k = 0; k < h; k++) this.after(k * 1.9, () => { this.play(e, 13); this.after(.05, () => this.quakes(e, 5, .36), e); }, e); if (e.pp > 2) this.rain(e, 10, 2.4, 1.05, .45, .9, 'frost', 8); return 1.6; }
  kingS(e) { this.halves(e, e.pp > 2 ? 5 : 3, e.pp > 2 ? 1.5 : 1.75); if (e.pp > 2) this.rain(e, 10, 2.3, 1.1, .6, .9, 'fire', 8); return 1.6; }
  ringAt(s, n, spd, dmg, k = 6) { const o = this.R() * TAU; for (let i = 0; i < n; i++) this.shoot(FOE, k, s.x + Math.sin(o + i / n * TAU) * s.r * .6, s.z + Math.cos(o + i / n * TAU) * s.r * .6, o + i / n * TAU, spd, 1.5, .28, dmg); }

  keeperP = [
    // 따로 노는 주먹: 두 주먹이 몸에서 떨어져 나가 번갈아 내리꽂힌다
    function (e) { this.fists(e, (e.ph > 1 ? 6 : 4) + this.n - 1, .55, 2.9, 'slam', (s, k) => { if (e.ph > 2 && k % 2) this.ringAt(s, 6, 7, e.dmg * .55); }); return 1; },
    // 묘비 세우기: 땅에서 솟은 묘비가 잠시 뒤 네 갈래로 갈라진다
    function (e) { const n = (e.ph > 1 ? 4 : 3) + Math.max(0, this.n - 2), A = this.alive; if (!A.length) return null; e.st = 'wind'; e.wt = 3; this.play(e, 12); for (let k = 0; k < n; k++) { const p = A[k % A.length], o = this.R() * TAU, d = k < A.length ? 0 : 4 + this.R() * 4, c = collide(this.level, { x: p.x + Math.sin(o) * d, z: p.z + Math.cos(o) * d }, 1.2, this.broken), s = { t: 'circle', x: c.x, z: c.z, r: 1.7 }, tw = (k % 2) * Math.PI / 4; this.tele(null, s, 1); this.after(1, () => { this.ev('x', 'grave', r2(c.x), r2(c.z), 1.7); this.strike(s, e.dmg); }, e); this.after(1.5, () => { for (let i = 0; i < 4; i++) this.tele(null, { t: 'line', x: c.x, z: c.z, a: tw + i * Math.PI / 2, r: 8, w: .7 }, 1); this.after(1, () => { for (let i = 0; i < 4; i++) { const l = { t: 'line', x: c.x, z: c.z, a: tw + i * Math.PI / 2, r: 8, w: .7 }; this.ev('x', 'grl', r2(c.x), r2(c.z), r2(l.a)); this.strike(l, e.dmg * .9); } }, e); }, e); } return 1.4; },
    function (e, p, d, a) { if (d > 6) return null; this.swing(e, { t: 'circle', x: e.x + Math.sin(a) * 4, z: e.z + Math.cos(a) * 4, r: 4.3 }, .95, 5, 1.35, { rec: .8, fx: 'slam', then: () => { if (e.ph > 1) for (let k = -1; k <= 1; k++) { const s = { t: 'line', x: e.x + Math.sin(a) * 4, z: e.z + Math.cos(a) * 4, a: a + k * .6, r: 12, w: .9 }; this.tele(null, s, .55); this.after(.55, () => { this.ev('x', 'crackl', r2(s.x), r2(s.z), r2(s.a)); this.strike(s, e.dmg * .9); }, e); } } }); return .8; },
    function (e, p, d, a) { if (d > 7) return null; this.swing(e, { t: 'cone', x: e.x, z: e.z, a, r: 6.8, arc: 85 * DEG }, .75, 16, 1, { rec: .45, then: () => { const b = e.ph > 1 && this.target(e); if (b) this.after(.3, () => { const c = Math.atan2(b.x - e.x, b.z - e.z); e.a = c; this.swing(e, { t: 'cone', x: e.x, z: e.z, a: c, r: 6.8, arc: 85 * DEG }, .75, 16, 1, { rec: .5 }); }, e); } }); return .7; },
    function (e, p, d, a) { this.charge(e, a, .85, 15); return .8; },
    function (e, p) { e.st = 'wind'; e.wt = 3.3; this.play(e, 12); this.tele(null, { t: 'circle', x: e.x, z: e.z, r: 4.6 }, .7); this.after(.7, () => { this.play(e, 11); for (let t = 0; t < 2.4; t += .06) this.after(t, () => { const q = this.target(e); if (!q || e.st !== 'wind') return; const b = Math.atan2(q.x - e.x, q.z - e.z), v = e.ph > 1 ? 7 : 5.6; e.x += Math.sin(b) * v * .06; e.z += Math.cos(b) * v * .06; if (Math.round(t / .06) % 5 === 0) this.strike({ t: 'circle', x: e.x, z: e.z, r: 4.2 }, e.dmg * .7); }, e); }, e); return 1.1; },
    function (e) { e.st = 'wind'; e.wt = 1.5; this.play(e, 12); this.rain(e, e.ph > 1 ? 9 : 6, 2.7, 1.05, .22, 1, 'crack'); if (e.ph > 1 || this.R() < .5) this.adds(e, Array(this.n * 2).fill('minion')); return 1.2; },
  ];
  necroP = [
    // 움켜쥐는 손: 거대한 두 손이 날아와 덮치고, 그 자리에서 혼불이 튄다
    function (e) { this.fists(e, (e.ph > 1 ? 6 : 4) + this.n - 1, .6, 2.7, 'dark', (s, k) => { if (k % 2 || e.ph > 1) this.ringAt(s, 6, 6.5, e.dmg * .55); }); return 1; },
    // 혼을 태우는 숨결: 벌린 입에서 나온 보랏빛 불길이 앞을 훑는다
    function (e, p, d, a) { const k = this.R() < .5 ? 1 : -1; this.breath(e, a - k * 1.1, a + k * 1.1, 8, 'soul', 19, 14 * DEG); return .9; },
    // 죽음의 장막: 방 전체가 어두워지고 등불 하나만 안전하다. 모두 그 안으로 모인다
    function (e) { const A = this.alive; if (!A.length) return null; let x = 0, z = 0; for (const p of A) { x += p.x / A.length; z += p.z / A.length; } const o = this.R() * TAU, q = collide(this.level, { x: x + Math.sin(o) * 6, z: z + Math.cos(o) * 6 }, 3, this.broken); e.st = 'wind'; e.wt = 3.2; this.play(e, 15); const s = { t: 'ring', x: q.x, z: q.z, r: 34, w: 3.6 }, T = 2.4; this.tele(e, s, T); this.ev('x', 'haven', r2(q.x), r2(q.z), T); this.after(T, () => { e.tl = []; this.ev('x', 'dark', r2(e.x), r2(e.z), 9); this.strike(s, e.dmg * 1.5); }, e); return 1.2; },
    function (e, p, d, a) { e.st = 'wind'; e.wt = 1.8; this.play(e, 9); for (let w = 0; w < (e.ph > 1 ? 4 : 3); w++) this.after(.4 + w * .32, () => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z), n = 5 + w % 2; e.a = b; for (let k = 0; k < n; k++) this.shoot(FOE, 6, e.x, e.z, b + (k - (n - 1) / 2) * .24, 9.5, 2.4, .32, e.dmg * .75); }, e); return 1; },
    function (e) { e.st = 'wind'; e.wt = 2.3; this.play(e, 8); for (let w = 0; w < (e.ph > 1 ? 4 : 2); w++) this.after(.6 + w * .4, () => this.ring(e, 16, w * .2, 7.5), e); return 1; },
    function (e) { e.st = 'wind'; e.wt = 1.6; this.play(e, 8); this.rain(e, e.ph > 1 ? 12 : 8, 2.9, .95, .2, 1.05, 'dark'); return 1; },
    function (e) { this.blink(e, 8, () => { this.play(e, 9); this.after(.7, () => this.ring(e, 10, this.R(), 7.5), e); }, 1.3); return .8; },
    function (e) { if (this.enemies.length > 3 + this.n * 2) return null; e.st = 'wind'; e.wt = 2.1; this.play(e, 15); const l = e.ph > 1 ? ['warrior', 'archer', 'minion', 'minion'] : ['minion', 'minion', 'minion']; for (let k = 1; k < this.n; k++) l.push('minion', 'archer'); this.after(.8, () => this.adds(e, l), e); return 1.4; },
    function (e, p, d, a) { e.st = 'wind'; e.wt = 2.6; this.play(e, 8); const n = e.ph > 1 ? 6 : 4, o = this.R() * TAU; for (let w = 0; w < 2; w++) this.after(w * .9, () => { for (let k = 0; k < n; k++) { const s = { t: 'line', x: e.x, z: e.z, a: o + (k + w * .5) / n * TAU, r: 24, w: 1.05 }; this.tele(e, s, .95); this.after(.95, () => { this.ev('x', 'beam', r2(s.x), r2(s.z), r2(s.a)); this.strike(s, e.dmg * 1.1); }, e); } }, e); return .9; },
  ];
  kingP = [
    // 화염 숨결: 고개를 돌리며 한 바퀴 가까이 불을 뿜는다. 불길보다 먼저 등 뒤로 돌아간다
    function (e, p, d, a) { const k = this.R() < .5 ? 1 : -1, w = e.ph > 1 ? 5.4 : 3.6; this.breath(e, a - k * .9, a - k * .9 + k * w, e.ph > 1 ? 16 : 11, 'flame', 18, 17 * DEG); return .9; },
    // 폭격 비행: 날아올라 가로지르며 바닥에 불을 깐다
    function (e) { this.rush(e, e.ph, 2.1, 17, { wind: .85, then: () => { const p = this.target(e); if (p) this.zone(p.x, p.z, 2.4, 3.5, e.dmg * .3); } }); return .9; },
    function (e, p, d, a) { if (d > 7.5) return null; const hit = (k) => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z); e.a = b; e.dash = { t: .12, a: b, v: 14 }; const last = k === 2; this.swing(e, last ? { t: 'circle', x: e.x + Math.sin(b) * 3, z: e.z + Math.cos(b) * 3, r: 5 } : { t: 'cone', x: e.x, z: e.z, a: b, r: 6.6, arc: 70 * DEG }, last ? .9 : .68, last ? 5 : 16, last ? 1.4 : .9, { rec: last ? .8 : .3, fx: last ? 'fire' : null, then: () => { if (!last) this.after(.2, () => hit(k + 1), e); else if (e.ph > 1) this.ring(e, 14, 0, 9, 7); } }); }; hit(0); return .7; },
    function (e, p) { const X = p.x, Z = p.z; e.st = 'wind'; e.wt = 1.6; this.play(e, 13); const s = { t: 'circle', x: X, z: Z, r: 5 }; this.tele(e, s, .95); const b = Math.atan2(X - e.x, Z - e.z), L = Math.max(0, hyp(X - e.x, Z - e.z) - 1); e.a = b; this.after(.55, () => { e.dash = { t: .38, a: b, v: L / .38 }; }, e); this.after(.95, () => { e.tl = []; this.ev('x', 'slam', r2(X), r2(Z), 5); this.strike(s, e.dmg * 1.35); this.zone(X, Z, 3.4, e.ph > 1 ? 6 : 4, e.dmg * .35); }, e); return .7; },
    function (e, p, d, a) { let n = e.ph > 1 ? 3 : 2; const go = () => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z); this.charge(e, b, n === (e.ph > 1 ? 3 : 2) ? .85 : .7, 14, () => { if (--n > 0) this.after(.42, go, e); }); }; go(); return .9; },
    function (e) { e.st = 'wind'; e.wt = 2.4; this.play(e, 8); const o = this.R(); for (let w = 0; w < (e.ph > 1 ? 5 : 3); w++) this.after(.6 + w * .36, () => this.ring(e, 18, o + w * .17, 8.5, 7), e); return .9; },
    function (e) { e.st = 'wind'; e.wt = 1.9; this.play(e, 12); const o = this.R() * TAU; for (let k = 0; k < 4; k++) { const s = { t: 'line', x: e.x, z: e.z, a: o + k * Math.PI / 2, r: 22, w: 1.3 }; this.tele(e, s, 1.05); this.after(1.05, () => { this.ev('x', 'firel', r2(s.x), r2(s.z), r2(s.a)); this.strike(s, e.dmg * 1.1); if (e.ph > 1) for (let i = 2; i < 8; i += 2) this.zone(s.x + Math.sin(s.a) * i * 2, s.z + Math.cos(s.a) * i * 2, 1.8, 3.5, e.dmg * .3); }, e); } this.after(1.05, () => { e.tl = []; }, e); if (e.ph > 1) this.rain(e, 6, 2.6, 1, .25, 1, 'fire'); return 1; },
  ];
  // 화살비가 쓸고 가는 줄. a 방향으로 나란한 줄 n 개를 gap 간격으로 깐다
  lanes(e, a, n, gap, off, wind) { const px = Math.cos(a), pz = -Math.sin(a), R = 30; for (let k = 0; k < n; k++) { const q = (k - (n - 1) / 2) * gap + off, s = { t: 'line', x: px * q - Math.sin(a) * R / 2, z: pz * q - Math.cos(a) * R / 2, a, r: R, w: .85 }; this.tele(null, s, wind); this.after(wind, () => { this.shoot(FOE, 5, s.x, s.z, a, 60, .5, 0, 0); this.strike(s, e.dmg * .9); }, e); } }
  hunterP = [
    // 내리꽂는 활공: 날아올라 방을 가로지르고, 지나간 자리에서 깃털이 양옆으로 쏟아진다
    function (e) { this.rush(e, e.ph, 2, 17, { side: 5 }); return 1; },
    function (e, p, d, a) { e.st = 'wind'; e.wt = e.ph > 1 ? 2.7 : 1.6; for (let w = 0; w < (e.ph > 1 ? 2 : 1); w++) this.after(w * 1.15, () => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z), n = 5 + w * 2; e.a = b; this.play(e, 6); for (let k = 0; k < n; k++) this.tele(e, { t: 'line', x: e.x, z: e.z, a: b + (k - (n - 1) / 2) * .2, r: 20, w: .32 }, .8); this.after(.8, () => { e.tl = []; this.play(e, 7); for (let k = 0; k < n; k++) this.shoot(FOE, 5, e.x + Math.sin(b), e.z + Math.cos(b), b + (k - (n - 1) / 2) * .2, 24, .9, .25, e.dmg * .95); }, e); }, e); return .8; },
    function (e) { e.st = 'wind'; e.wt = 1.5; this.play(e, 12); this.rain(e, e.ph > 1 ? 13 : 9, 2.5, 1.0, .17, 1.05, 'bomb', 9); return 1; },
    // 덫 깔기: 발치와 길목에 덫을 흩뿌린다. 남아 있는 동안 디딜 곳이 줄어든다
    function (e) { const n = (e.ph > 1 ? 12 : 8) + this.n * 2, A = this.alive; if (!A.length) return null; e.st = 'wind'; e.wt = 1.8; this.play(e, 4); for (let k = 0; k < n; k++) { const p = A[k % A.length], o = this.R() * TAU, d = k < A.length ? 1.5 : 3 + this.R() * 8, c = collide(this.level, { x: p.x + Math.sin(o) * d, z: p.z + Math.cos(o) * d }, 1, this.broken), s = { t: 'circle', x: c.x, z: c.z, r: 1.3 }; this.after(k * .05, () => { this.tele(null, s, 1); this.after(1, () => { this.zones.push({ ...s, left: 7, dmg: e.dmg * .7, k: 0 }); this.ev('z', r2(s.x), r2(s.z), s.r, 7, -2); }, e); }, e); } return 1; },
    function (e) { const m = e.ph > 1 ? 16 : 10; e.st = 'wind'; e.wt = .6 + m * .16; this.play(e, 6); for (let k = 0; k < m; k++) this.after(.6 + k * .16, () => { const q = this.alive[(k / 3 | 0) % Math.max(1, this.alive.length)]; if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z); e.a = b; if (k % 3 === 0) this.play(e, 7); this.shoot(FOE, 5, e.x + Math.sin(b), e.z + Math.cos(b), b + (this.R() - .5) * .22, 13, 1.7, .25, e.dmg * .6); }, e); return 1; },
    function (e) { e.st = 'wind'; e.wt = 2.4; this.play(e, 8); const a = this.R() < .5 ? 0 : Math.PI / 2, n = a ? 7 : 9; this.after(.3, () => this.lanes(e, a, n, 4.4, 0, 1.05), e); this.after(1.35, () => this.lanes(e, a, n, 4.4, 2.2, .95), e); if (e.ph > 1) this.after(2.3, () => this.lanes(e, a ? 0 : Math.PI / 2, n, 4.4, 0, 1), e); return 1.3; },
    function (e) { if (this.enemies.length > 2 + this.n * 2) return null; this.blink(e, 9, () => { this.play(e, 15); const l = e.ph > 1 ? ['stalker', 'archer'] : ['archer']; for (let k = 1; k < this.n; k++) l.push('stalker'); this.adds(e, l); }, 1.2); return .8; },
  ];
  jarlP = [
    // 땅울림: 앞발로 내리찍은 충격이 고리로 번져 나간다
    function (e) { e.st = 'wind'; e.wt = 3.4; this.play(e, 13); this.after(.1, () => this.quakes(e, e.ph > 1 ? 5 : 4), e); return .9; },
    // 눈보라 숨결
    function (e, p, d, a) { const k = this.R() < .5 ? 1 : -1; this.breath(e, a - k * 1.2, a + k * 1.2, 8, 'chillb', 15, 16 * DEG); return .9; },
    // 안쪽이 먼저 얼고 바깥이 따라 언다. 안으로 파고들거나 밖으로 빠져야 한다
    function (e) { e.st = 'wind'; const h = e.ph > 1 ? 3 : 2; e.wt = .9 + h * .85; this.play(e, 8); const x = e.x, z = e.z, first = this.R() < .5; for (let k = 0; k < h; k++) { const inn = (k % 2 === 0) === first, s = inn ? { t: 'circle', x, z, r: 6.4 } : { t: 'ring', x, z, r: 15, w: 5.6 }; this.after(.1 + k * .85, () => { this.tele(null, s, 1); this.after(1, () => { this.ev('x', inn ? 'frost' : 'nova', r2(x), r2(z), inn ? 6.4 : 13); this.strike(s, e.dmg * 1.15); }, e); }, e); } return .9; },
    function (e, p, d, a) { const go = (b, n, off) => { for (let k = 0; k < n; k++) { const s = { t: 'line', x: e.x, z: e.z, a: b + (k - (n - 1) / 2) * .42 + off, r: 17, w: 1.05 }; this.tele(e, s, .9); this.after(.9, () => { this.ev('x', 'icel', r2(s.x), r2(s.z), r2(s.a)); this.strike(s, e.dmg); }, e); } }; e.st = 'wind'; e.wt = 2.4; this.play(e, 5); go(a, 5, 0); this.after(.95, () => { this.play(e, 5); go(a, 6, 0); }, e); if (e.ph > 1) this.after(1.9, () => go(a + Math.PI, 5, 0), e); return .9; },
    function (e) { let n = e.ph > 1 ? 3 : 2; e.st = 'wind'; e.wt = n * 1.25 + .3; const go = () => { const p = this.target(e); if (!p) return; const X = p.x, Z = p.z, b = Math.atan2(X - e.x, Z - e.z), L = Math.max(0, hyp(X - e.x, Z - e.z) - 1); e.a = b; this.play(e, 13); this.tele(null, { t: 'circle', x: X, z: Z, r: 4.6 }, .9); this.after(.5, () => { e.dash = { t: .36, a: b, v: L / .36 }; }, e); this.after(.9, () => { this.ev('x', 'frost', r2(X), r2(Z), 4.6); this.strike({ t: 'circle', x: X, z: Z, r: 4.6 }, e.dmg * 1.25); if (e.ph > 1) for (let k = 0; k < 8; k++) this.shoot(FOE, 8, X, Z, k / 8 * TAU, 7.5, 1.6, .3, e.dmg * .6); if (--n > 0) this.after(.35, go, e); }, e); }; go(); return .9; },
    function (e) { e.st = 'wind'; e.wt = 1.7; this.play(e, 12); this.rain(e, e.ph > 1 ? 14 : 10, 2.6, 1.0, .18, 1, 'frost', 8); return 1.1; },
    // 폭주: 벽에서 벽으로 들이받는다. 부딪히면 고드름이 떨어진다
    function (e) { this.rush(e, e.ph > 1 ? 3 : 2, 2.3, 17, { then: () => this.rain(e, e.ph > 1 ? 5 : 3, 2.1, .9, .1, .9, 'frost', 8) }); return 1; },
    function (e) { e.st = 'wind'; e.wt = 2.3; this.play(e, 8); const o = this.R() * TAU; for (let w = 0; w < (e.ph > 1 ? 5 : 3); w++) this.after(.6 + w * .4, () => this.ring(e, 16, o + w * .196, 7.8, 8), e); return 1; },
  ];
  /* 구역마다 하나씩 더 있는 보스 */
  // 땅속으로 파고들었다가 발밑에서 솟는다. 땅속에 있는 동안은 맞지 않는다
  burrow(e, n, then) { e.st = 'wind'; e.wt = .7 + n * 1.65 + .5; const go = () => { this.play(e, 18); this.ev('x', 'crack', r2(e.x), r2(e.z), 2.6); this.after(.35, () => { e.under = 1; }, e); this.after(.6, () => { const q = this.alive[n % Math.max(1, this.alive.length)] || e, c = collide(this.level, { x: q.x, z: q.z }, 1.6, this.broken), s = { t: 'circle', x: c.x, z: c.z, r: 4 }; this.tele(null, s, .95); this.after(.95, () => { e.under = 0; e.x = s.x; e.z = s.z; e.a = this.R() * TAU; this.play(e, 12); this.ev('x', 'slam', r2(s.x), r2(s.z), 4); this.strike(s, e.dmg * 1.25); then?.(s); if (--n > 0) this.after(.35, go, e); else e.wt = .8; }, e); }, e); }; go(); }
  // 뛰어올라 덮치기를 n 번
  hops(e, n, r, fx, then) { e.st = 'wind'; e.wt = n * 1.45 + .4; const go = () => { const p = this.alive[n % Math.max(1, this.alive.length)]; if (!p) return; const X = p.x, Z = p.z, b = Math.atan2(X - e.x, Z - e.z), L = Math.max(0, hyp(X - e.x, Z - e.z) - .5), s = { t: 'circle', x: X, z: Z, r }; e.a = b; this.play(e, 13); this.tele(null, s, .95); this.after(.52, () => { e.dash = { t: .4, a: b, v: L / .4 }; }, e); this.after(.95, () => { this.ev('x', fx, r2(X), r2(Z), r); this.strike(s, e.dmg * 1.2); then?.(s, n); if (--n > 0) this.after(.4, go, e); }, e); }; go(); }
  // 피자 조각처럼 나눈 자리를 번갈아 때린다. 터진 조각으로 옮겨 서면 산다
  pie(e, k, n, T, fx, r = 17) { const o = this.R() * TAU, x = e.x, z = e.z; e.st = 'wind'; e.wt = n * T + 1.1; for (let w = 0; w < n; w++) this.after(w * T, () => { this.play(e, 8); const S = Array.from({ length: k }, (_, i) => ({ t: 'cone', x, z, a: o + (i + (w % 2) * .5) / k * TAU, r, arc: Math.PI / k / 2 - .02 })); S.forEach(s => this.tele(null, s, 1.05)); this.after(1.05, () => { this.play(e, 9); for (const s of S) for (const q of k < 3 ? [-.45, 0, .45] : [0]) this.ev('x', fx, r2(x), r2(z), r2(s.a + q)); for (const p of this.players) if (!p.down && !p.gone && hyp(p.x - x, p.z - z) < r) { const s = S.find(s => Math.abs(angd(Math.atan2(p.x - x, p.z - z), s.a)) < s.arc); if (s) this.hurt(p, e.dmg * 1.05, { ...s }); } }, e); }, e); }
  // 뿌리 감옥: 둘레가 먼저 막히고, 이어서 안쪽이 터진다
  cage(e, p) { const x = p.x, z = p.z, R = { t: 'ring', x, z, r: 6, w: 3.6 }, C = { t: 'circle', x, z, r: 4.3 }; this.tele(null, R, .9); this.after(.9, () => { this.ev('x', 'roots', r2(x), r2(z), 4.8); this.strike(R, e.dmg * .9); this.tele(null, C, 1.15); this.after(1.15, () => { this.ev('x', 'root', r2(x), r2(z), 4.3); this.strike(C, e.dmg * 1.2); }, e); }, e); }
  // 바큇살처럼 돌아가는 줄기
  wheel(e, arms, m, step, fx, r = 22, w = 1, T = .5) { const o = this.R() * TAU, x = e.x, z = e.z, k = this.R() < .5 ? 1 : -1; e.st = 'wind'; e.wt = 1.1 + m * T + .3; this.play(e, 8); for (let q = 0; q < m; q++) this.after(q * T, () => { if (q % 3 === 0) this.play(e, 9); for (let i = 0; i < arms; i++) { const s = { t: 'line', x, z, a: o + i / arms * TAU + q * step * k, r, w }; this.tele(null, s, 1); this.after(1, () => { this.ev('x', fx, r2(x), r2(z), r2(s.a)); this.strike(s, e.dmg * .95); }, e); } }, e); }

  pedeS(e) { this.burrow(e, e.pp > 2 ? 4 : 3, s => this.ringAt(s, 10, 7.5, e.dmg * .6)); return 1.5; }
  chestS(e) { this.pie(e, 4, e.pp > 2 ? 6 : 4, 1.15, 'soul'); if (e.pp > 2) this.rain(e, 8, 2.2, 1.05, .6, .9, 'bomb', 8); this.adds(e, Array(this.n * 2 + 1).fill('rat')); return 1.6; }
  treeS(e) { e.st = 'wind'; e.wt = 4; this.play(e, 15); for (const p of this.alive) this.cage(e, p); const o = this.R() * TAU; for (let w = 0; w < (e.pp > 2 ? 3 : 2); w++) this.after(1.1 + w * .8, () => { for (let k = 0; k < 8; k++) this.march(e, o + (k + w * .5) / 8 * TAU, 7, 1.45, 'root', .9, .1, .95); }, e); return 1.6; }
  bellS(e) { const h = e.pp > 2 ? 3 : 2; e.st = 'wind'; e.wt = h * 2.1 + 1.3; for (let k = 0; k < h; k++) this.after(k * 2.1, () => { this.play(e, 13); this.quakes(e, 5, .38); this.after(.9, () => this.ring(e, 14, k * .22, 6.5, 8), e); }, e); if (e.pp > 2) this.rain(e, 9, 2.2, 1.05, .55, .9, 'frost', 8); return 1.6; }
  kilnS(e) { this.wheel(e, e.pp > 2 ? 5 : 4, e.pp > 2 ? 11 : 8, .23, 'firel', 24, 1.05, .52); this.rain(e, e.pp > 2 ? 9 : 5, 2.2, 1.1, .6, .9, 'fire', 8); return 1.6; }
  pedeP = [
    function (e) { this.burrow(e, e.ph > 1 ? 3 : 2, e.ph > 1 ? s => this.ringAt(s, 8, 7, e.dmg * .55) : null); return 1; },
    // 뼛조각 소용돌이
    function (e) { const m = e.ph > 1 ? 18 : 12, o = this.R() * TAU, k = this.R() < .5 ? 1 : -1, arms = e.ph > 1 ? 4 : 3; e.st = 'wind'; e.wt = 1 + m * .15; this.play(e, 12); for (let q = 0; q < m; q++) this.after(.8 + q * .15, () => { for (let i = 0; i < arms; i++) this.shoot(FOE, 6, e.x, e.z, o + i / arms * TAU + q * .27 * k, 7.5, 2.6, .3, e.dmg * .65); }, e); return 1; },
    // 꿰뚫고 지나가기: 마디에서 뼈가 양옆으로 튄다
    function (e) { this.rush(e, e.ph, 1.9, 3, { side: 6 }); return .9; },
    // 세 번 물기
    function (e, p, d) { if (d > 8) return null; const bite = k => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z), L = Math.max(0, Math.min(4.5, hyp(q.x - e.x, q.z - e.z) - 3)); this.swing(e, { t: 'cone', x: e.x + Math.sin(b) * L, z: e.z + Math.cos(b) * L, a: b, r: 5.6, arc: 50 * DEG }, k ? .62 : .8, 16, 1, { rec: .4, then: () => { if (k < (e.ph > 1 ? 2 : 1)) this.after(.16, () => bite(k + 1), e); } }); e.a = b; e.dash = { t: .3, a: b, v: L / .3 }; }; bite(0); return .7; },
    function (e, p, d, a) { e.st = 'wind'; e.wt = 2; this.play(e, 5); for (const b of e.ph > 1 ? [-.7, -.35, 0, .35, .7] : [-.5, 0, .5]) this.march(e, a + b, 7, 1.4, 'crack', .95, .1, .95); return .9; },
    // 똬리: 안쪽과 바깥쪽을 번갈아 조인다
    function (e) { const h = e.ph > 1 ? 3 : 2, x = e.x, z = e.z, f = this.R() < .5; e.st = 'wind'; e.wt = 1 + h * .9; this.play(e, 12); for (let k = 0; k < h; k++) { const s = (k % 2 === 0) === f ? { t: 'circle', x, z, r: 6 } : { t: 'ring', x, z, r: 13, w: 5.2 }; this.after(k * .9, () => { this.tele(null, s, 1); this.after(1, () => { this.ev('x', 'slam', r2(x), r2(z), s.t === 'ring' ? 12 : 6); this.strike(s, e.dmg * 1.1); }, e); }, e); } return .9; },
  ];
  chestP = [
    function (e) { this.hops(e, e.ph > 1 ? 4 : 3, 3.8, 'slam', (s, k) => { if (e.ph > 1 && k % 2) this.ringAt(s, 8, 7, e.dmg * .55, 7); }); return .9; },
    // 쇠사슬 혀: 길게 내지르고, 물러난 사람을 다시 노린다
    function (e) { let n = e.ph > 1 ? 4 : 2; e.st = 'wind'; e.wt = n * 1.05 + .4; const go = () => { const q = this.alive[n % Math.max(1, this.alive.length)]; if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z), s = { t: 'line', x: e.x, z: e.z, a: b, r: 15, w: .95 }; e.a = b; this.play(e, 12); this.tele(null, s, .8); this.after(.62, () => this.play(e, 7), e); this.after(.8, () => { this.ev('x', 'grl', r2(s.x), r2(s.z), r2(b)); this.strike(s, e.dmg * 1.1); if (--n > 0) this.after(.22, go, e); }, e); }; go(); return .8; },
    // 삼킨 것 토해 내기
    function (e, p, d, a) { const m = e.ph > 1 ? 26 : 16; e.st = 'wind'; e.wt = 1 + m * .07; this.play(e, 8); for (let w = -2; w <= 2; w++) this.tele(e, { t: 'line', x: e.x, z: e.z, a: a + w * .24, r: 10, w: .3 }, .8); for (let k = 0; k < m; k++) this.after(.8 + k * .07, () => { if (!k) e.tl = []; if (k % 6 === 0) this.play(e, 9); this.shoot(FOE, 7, e.x + Math.sin(a) * 1.5, e.z + Math.cos(a) * 1.5, a + (this.R() - .5) * 1.25, 8 + this.R() * 6, 2, .28, e.dmg * .6); }, e); return 1; },
    function (e) { e.st = 'wind'; e.wt = 1.7; this.play(e, 8); this.rain(e, e.ph > 1 ? 12 : 8, 2.5, 1, .18, 1, 'bomb', 8); return 1; },
    function (e) { this.pie(e, e.ph > 1 ? 4 : 3, e.ph > 1 ? 4 : 2, 1.25, 'soul'); return 1; },
    function (e, p, d, a) { if (d > 7) return null; this.swing(e, { t: 'cone', x: e.x, z: e.z, a, r: 7, arc: 70 * DEG }, .8, 16, 1.25, { rec: .5, then: () => { if (e.ph > 1) this.after(.25, () => this.hops(e, 1, 4.2, 'slam'), e); } }); return .8; },
    function (e) { if (this.enemies.length > 4 + this.n * 2) return null; e.st = 'wind'; e.wt = 1.5; this.play(e, 12); this.after(.8, () => this.adds(e, Array((e.ph > 1 ? 5 : 3) + this.n).fill('rat')), e); return 1.3; },
  ];
  treeP = [
    // 달려오는 뿌리
    function (e) { const m = e.ph > 1 ? 4 : 3; e.st = 'wind'; e.wt = m * .6 + 1; for (let w = 0; w < m; w++) this.after(w * .6, () => { this.play(e, 5); for (const q of this.alive) { const b = Math.atan2(q.x - e.x, q.z - e.z); e.a = b; for (const k of e.ph > 1 ? [-.3, .3] : [0]) this.march(e, b + (e.ph > 1 && w % 2 ? 0 : k), 10, 1.4, 'root', .9, .08, .95); } }, e); return .9; },
    function (e) { e.st = 'wind'; e.wt = 2.8; this.play(e, 15); for (const p of this.alive) this.cage(e, p); if (e.ph > 1) this.after(1.2, () => this.rain(e, 5, 2.2, .95, .16, .9, 'root', 8), e); return .9; },
    // 가지 휘두르기: 왼쪽, 오른쪽, 그리고 한 바퀴
    function (e, p, d, a) { if (d > 9) return null; const go = k => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z) + (k === 0 ? .5 : k === 1 ? -.5 : 0); e.a = b; const s = k < 2 ? { t: 'cone', x: e.x, z: e.z, a: b, r: 9, arc: 80 * DEG } : { t: 'circle', x: e.x, z: e.z, r: 7.5 }; this.swing(e, s, k < 2 ? .8 : 1, k < 2 ? 16 : 5, 1.1, { rec: .5, fx: k < 2 ? null : 'root', then: () => { if (k < (e.ph > 1 ? 2 : 1)) this.after(.2, () => go(k + 1), e); } }); }; go(0); return .8; },
    // 까마귀 떼가 줄지어 지나간다
    function (e) { e.st = 'wind'; e.wt = 2.3; this.play(e, 12); const a = this.R() < .5 ? 0 : Math.PI / 2, n = a ? 7 : 9; this.after(.2, () => this.lanes(e, a, n, 4.6, 0, 1.05), e); this.after(1.2, () => this.lanes(e, a, n, 4.6, 2.3, .95), e); if (e.ph > 1) this.after(2.1, () => this.lanes(e, a ? 0 : Math.PI / 2, n, 4.6, 0, 1), e); return 1.2; },
    function (e) { e.st = 'wind'; e.wt = 1.6; this.play(e, 8); this.rain(e, e.ph > 1 ? 12 : 8, 2.4, 1, .18, 1, 'root', 8); return 1; },
    // 씨앗 터뜨리기
    function (e) { const m = e.ph > 1 ? 4 : 2; e.st = 'wind'; e.wt = 1 + m * .5; this.play(e, 8); for (let w = 0; w < m; w++) this.after(.7 + w * .5, () => this.ring(e, 15, w * .21, 7.2, 7), e); return 1; },
    function (e) { if (this.enemies.length > 2 + this.n * 2) return null; e.st = 'wind'; e.wt = 1.5; this.play(e, 15); const l = e.ph > 1 ? ['gourd', 'wisp'] : ['gourd']; for (let k = 1; k < this.n; k++) l.push('gourd'); this.after(.8, () => this.adds(e, l), e); return 1.3; },
  ];
  bellP = [
    // 타종: 소리가 고리로 번진다. 지나간 안쪽으로 들어가면 산다
    function (e) { e.st = 'wind'; e.wt = 3.3; this.play(e, 13); this.quakes(e, e.ph > 1 ? 6 : 4, .4); return .9; },
    // 크게 흔들리기: 양쪽을 번갈아 덮친다
    function (e) { this.pie(e, 2, e.ph > 1 ? 4 : 3, 1.2, 'chillb', 16); return .9; },
    function (e) { e.st = 'wind'; e.wt = 1.7; this.play(e, 12); this.rain(e, e.ph > 1 ? 14 : 9, 2.5, 1, .17, 1, 'frost', 8); return 1; },
    function (e) { const m = e.ph > 1 ? 5 : 3; e.st = 'wind'; e.wt = .9 + m * .45; this.play(e, 8); const o = this.R() * TAU; for (let w = 0; w < m; w++) this.after(.7 + w * .45, () => { const g = this.R() * TAU; for (let i = 0; i < 26; i++) { const a = o + i / 26 * TAU; if (Math.abs(angd(a, g)) > .42) this.shoot(FOE, 8, e.x, e.z, a, 7, 3, .3, e.dmg * .65); } }, e); return 1; },
    // 떨어져 내리기
    function (e) { this.hops(e, e.ph > 1 ? 3 : 2, 4.6, 'slam', s => { if (e.ph > 1) for (let i = 0; i < 6; i++) this.march(null, i / 6 * TAU, 3, 1.3, 'frost', .75, .12, e.dmg * .8, s.x + Math.sin(i / 6 * TAU) * 3, s.z + Math.cos(i / 6 * TAU) * 3); }); return .9; },
    function (e) { this.wheel(e, 4, e.ph > 1 ? 6 : 4, .3, 'icel', 17, 1, .6); return .9; },
    function (e) { if (this.enemies.length > 2 + this.n * 2) return null; e.st = 'wind'; e.wt = 1.5; this.play(e, 15); const l = e.ph > 1 ? ['shard', 'wolf'] : ['shard']; for (let k = 1; k < this.n; k++) l.push('wolf'); this.after(.8, () => this.adds(e, l), e); return 1.3; },
  ];
  kilnP = [
    function (e) { this.wheel(e, e.ph > 1 ? 4 : 3, e.ph > 1 ? 7 : 5, .26, 'firel', 22, 1, .55); return .9; },
    // 쇳물 붓기: 떨어진 자리가 오래 탄다
    function (e) { const n = (e.ph > 1 ? 7 : 4) + this.n; e.st = 'wind'; e.wt = 1.9; this.play(e, 8); for (let k = 0; k < n; k++) this.after(.1 + k * .16, () => { const q = this.alive[k % Math.max(1, this.alive.length)]; if (!q) return; const o = this.R() * TAU, d = k < this.alive.length ? 0 : 3 + this.R() * 5, s = { t: 'circle', x: q.x + Math.sin(o) * d, z: q.z + Math.cos(o) * d, r: 2.4 }; this.tele(null, s, 1); this.after(1, () => { this.ev('x', 'fire', r2(s.x), r2(s.z), 2.4); this.strike(s, e.dmg); this.zone(s.x, s.z, 2.2, 4.5, e.dmg * .3); }, e); }, e); return .9; },
    // 포격: 세 번에 나눠 부채꼴로
    function (e) { const m = e.ph > 1 ? 5 : 3; e.st = 'wind'; e.wt = .9 + m * .5; for (let w = 0; w < m; w++) this.after(w * .5, () => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z), n = 4 + w % 2; e.a = b; this.play(e, 7); for (let k = 0; k < n; k++) this.tele(e, { t: 'line', x: e.x, z: e.z, a: b + (k - (n - 1) / 2) * .26, r: 9, w: .32 }, .65); this.after(.65, () => { for (let k = 0; k < n; k++) this.shoot(FOE, 7, e.x + Math.sin(b) * 1.6, e.z + Math.cos(b) * 1.6, b + (k - (n - 1) / 2) * .26, 14, 1.8, .32, e.dmg * .8); }, e); }, e); return .9; },
    function (e, p, d, a) { if (d > 7.5) return null; const go = k => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z), X = e.x + Math.sin(b) * 4, Z = e.z + Math.cos(b) * 4; e.a = b; this.swing(e, { t: 'circle', x: X, z: Z, r: 4.4 }, k ? .75 : .95, 5, 1.3, { rec: .5, fx: 'slam', then: () => { for (const c of [-.5, 0, .5]) this.march(null, b + c, 4, 1.3, 'bomb', .7, .12, e.dmg * .75, X, Z); if (k < (e.ph > 1 ? 1 : 0)) this.after(.25, () => go(k + 1), e); } }); }; go(0); return .8; },
    function (e) { this.pie(e, 3, e.ph > 1 ? 5 : 3, 1.15, 'flame', 18); return .9; },
    function (e) { this.rush(e, e.ph > 1 ? 3 : 2, 2.2, 3, { wind: .85, then: () => { const p = this.target(e); if (p) this.zone(p.x, p.z, 2.3, 3.5, e.dmg * .3); } }); return .9; },
    function (e) { if (e.ph < 2) return null; this.halves(e, 3, 1.75); return 1; },
  ];
  // 깊은 구역일수록 방 하나의 잿불이 많다
  embers() { const done = this.room + (this.phase === 'win' ? 1 : 0); let v = 0; for (let r = 0; r < done; r++) v += 6 + 2 * ((r / ROOMS_PER_BIOME) | 0); for (let b = 0; b < this.stats.bosses; b++) v += 25 + b * 10; return Math.round((v + this.stats.elites * 5 + Math.min(60, this.stats.duo * .3) + (this.phase === 'win' ? 150 : 0)) * (1 + HEAT.em * this.heat)); }
}

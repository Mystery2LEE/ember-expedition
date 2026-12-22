// 게임 규칙 본체. 화면·네트워크와 무관한 순수 계산이라 node 로도 돌릴 수 있다. 방장만 실행한다.
import { HEROES, BOONS, ENEMIES, ENEMY_LIST, BIOMES, ROOMS_PER_BIOME, TOTAL_ROOMS, computeStats, boonMax, DEG, TAU, PR, SHOP, POTION, shopPrice, PARTY, META } from './data.js';
import { makeLevel, collide, flowField, rng, seat } from './level.js';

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
export const FOE = 9; // 탄환 주인: 0~3 플레이어, 9 적
export const SHAPES = ['circle', 'cone', 'line', 'ring'];
// 적 동작 번호: [동작 이름, 재생 시간(초), 반복]
export const EANIM = [
  ['Spawn_Ground', 1.0, 0], ['Idle_Combat', 0, 1], ['Walking_D_Skeletons', 0, 1], ['Running_C', 0, 1], ['1H_Melee_Attack_Chop', 1.25, 0], ['2H_Melee_Attack_Chop', 1.9, 0],
  ['2H_Ranged_Aiming', 0, 1], ['2H_Ranged_Shoot', .6, 0], ['Spellcast_Raise', 1.7, 0], ['Spellcast_Shoot', .9, 0], ['Hit_A', .45, 0], ['2H_Melee_Attack_Spinning', .5, 1],
  ['Taunt_Longer', 2.0, 0], ['1H_Melee_Attack_Jump_Chop', 1.35, 0], ['1H_Melee_Attack_Stab', .8, 0], ['Spellcast_Summon', 2.0, 0], ['2H_Melee_Attack_Slice', 1.7, 0],
];
const r2 = v => Math.round(v * 100) / 100;

export class World {
  constructor({ players, seed = (Math.random() * 1e9) | 0, startRoom = 0 }) {
    this.seed = seed; this.R = rng(seed); this.time = 0; this.events = []; this.eid = 1; this.pid = 1; this.tid = 1;
    this.room = startRoom - 1; this.stats = { bosses: 0, elites: 0, duo: 0 };
    this.players = players.map((p, i) => ({ i, hero: p.hero, meta: p.meta || {}, boons: {}, x: 0, z: 0, a: 0, inv: 0, grace: 0, hp: 1, sh: 0, down: false, rev: 0, ult: 0, gold: 25 * (p.meta?.gd || 0), offer: null, shop: null,
      rr: 1 + (p.meta?.rr || 0), self: (p.meta?.rv || 0) + (players.length > 1 ? 0 : 1), rage: 0, spin: 0, storm: 0, kills: 0, dealt: 0, downs: 0, remote: !!p.remote, gone: false, healed: false }));
    for (const p of this.players) { this.restat(p); // 첫 불씨: 고른 등급의 축복 하나로 시작한다
      if (p.meta.sb) { const c = Object.keys(BOONS).filter(id => BOONS[id].hero == null && BOONS[id].el !== 'void' && (!BOONS[id].co || this.co)), id = c[(this.R() * c.length) | 0]; p.boons[id] = Math.min(boonMax(id), p.meta.sb); this.restat(p); }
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
  after(t, fn, e) { this.q.push({ t, fn, e }); }

  nextRoom(type) {
    this.room++; this.type = type; this.enemies = []; this.projs = []; this.q = []; this.zones = []; this.pend = []; this.broken = new Set(); this.doorT = 0; this.vote = -1; this.boss = null; this.ff = [];
    this.rs = (this.seed + this.room * 977) >>> 0;
    this.size = this.n; this.level = makeLevel(this.rs, this.biome, type, this.size); this.wave = 0; this.waves = []; this.doors = null;
    this.players.forEach((p, i) => {
      Object.assign(p, seat(this.level, i, this.players.length)); p.a = Math.PI; p.offer = null; p.shop = null; p.healed = false; p.spin = p.storm = 0;
      if (p.st.shield) p.sh = Math.max(p.sh, p.st.shield);
    });
    this.phase = 'intro'; this.pt = 1.3;
    if (type === 'shop' || type === 'spring') { this.openDoors(); if (type === 'shop') for (const p of this.players) p.shop = [...(this.rollOffer(p, 4, .12, true) || []), { id: 'potion', l: 0, r: 0, c: Math.round(SHOP.potion * (1 + this.room * SHOP.room) * (1 - META.sp.v * (p.meta.sp || 0)) / 5) * 5 }]; }
    else if (type !== 'boss') this.planWaves();
    this.ev('n', 'room');
  }
  planWaves() {
    const B = BIOMES[this.biome], n = this.room, pool = n === 0 ? ['minion'] : n === 1 ? ['minion', 'minion', 'archer'] : B.pool;
    const np = this.n; let budget = (13 + Math.min(n, 10) * 3.6 + Math.max(0, n - 10) * 1.8) * this.pk('budget'); const w = n < 1 ? 2 : n > 4 && this.R() < .5 ? 4 : 3;
    for (let k = 0; k < w; k++) { let b = budget / w; const list = []; while (b > 0 && list.length < 16 + (np > 2 ? np * 2 : 0)) { const t = pool[(this.R() * pool.length) | 0]; list.push({ t }); b -= ENEMIES[t].cost; } this.waves.push(list); }
    if (this.type === 'elite') { const c = B.pool.filter(t => t !== 'bomber' && (n > 4 || t !== 'minion')); for (let k = 0; k < (n > 16 ? 3 : n > 7 ? 2 : 1) + (np > 2 ? 1 : 0); k++) this.waves[w - 1].unshift({ t: c[(this.R() * c.length) | 0], af: 1 + (this.R() * 3 | 0) }); }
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
  scale() { return 1 + this.room * .2 + Math.max(0, this.room - 5) * .09 + Math.max(0, this.room - 14) * .14; }
  spawn(t, x, z, af = 0) {
    if (this.enemies.length > this.pk('cap')) return null;
    const D = ENEMIES[t];
    const hp = D.hp * (D.boss ? this.pk('boss') : this.scale() * this.pk('hp')) * (af ? (af === 3 ? 5.2 : 3.8) : 1);
    const e = { id: this.eid++, t, D, x, z, a: Math.atan2(-x, -z), hp, max: hp, af, r: D.r * (af === 3 ? 1.45 : af ? 1.15 : 1), sp: D.speed * (af === 2 ? 1.45 : 1) * (.92 + this.R() * .16), dmg: D.dmg * (1 + this.room * .06 + Math.max(0, this.room - 13) * .06) * (af ? 1.2 : 1) * this.pk('dmg'),
      st: 'spawn', wt: D.boss ? 2.2 : 1.0, cd: .3 + this.R() * .8, kx: 0, kz: 0, stun: 0, frz: 0, chl: 0, chs: 0, burn: null, an: D.boss ? 12 : 0, aq: 0, lh: this.players.map(() => -9), dcd: 0, side: this.R() < .5 ? 1 : -1, tele: 0, ph: 1, pat: -1 };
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
    if (this.phase === 'intro') { if (this.pt <= 0) { this.phase = 'fight'; if (this.type === 'boss') { this.boss = this.spawn(BIOMES[this.biome].boss, 0, -5); this.boss.a = 0; this.ev('n', 'boss'); } else this.spawnWave(); } }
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
    this.phase = 'clear'; this.pt = this.type === 'boss' ? 2.6 : 1.2; this.projs.forEach(p => this.ev('q', p.id, r2(p.x), r2(p.z))); this.projs = []; this.zones = []; this.ev('n', 'clear');
    for (const p of this.players) { if (p.gone) continue; if (p.down) this.raise(p, .35); if (p.st.regen) this.heal(p, p.st.regen); if (this.type === 'boss') this.heal(p, p.st.maxhp * .4); }
    if (this.type === 'gold') this.gold(45 + this.room * 7);
    if (this.type === 'boss') this.stats.bosses++;
    if (this.type === 'elite') this.stats.elites++;
  }
  reward() {
    if (this.room >= TOTAL_ROOMS - 1) { this.phase = 'win'; this.ev('n', 'win'); return; }
    this.phase = 'reward'; const good = this.type === 'boss' || this.type === 'elite';
    for (const p of this.players) if (!p.gone) p.offer = this.rollOffer(p, 3, good ? 1 : Math.min(.25, this.room * .015));
  }
  rollOffer(p, n, luck, shop) {
    const pool = Object.keys(BOONS).filter(id => { const b = BOONS[id]; return (p.boons[id] || 0) < boonMax(id) && (!b.co || this.co); }), out = [];
    while (out.length < n && pool.length) {
      const id = pool.splice((this.R() * pool.length) | 0, 1)[0], b = BOONS[id]; if (b.hero == null && b.el === 'void' && this.R() < .4 && pool.length > 4) continue;
      const u = this.R(), r = luck >= 1 ? (u < .28 ? 2 : 1) : u < .05 + luck * .4 ? 2 : u < .3 + luck ? 1 : 0;
      const l = Math.min(r + 1, boonMax(id) - (p.boons[id] || 0)); const o = { id, l, r: l - 1 }; if (shop) o.c = shopPrice(o.r, this.room, this.co, p.meta); out.push(o);
    }
    return out.length ? out : null;
  }
  choose(i, k) {
    const p = this.players[i]; if (!p) return;
    if (p.offer) { const o = p.offer[k]; if (!o) return; this.give(p, o); p.offer = null; this.ev('n', 'pick', i); }
    else if (p.shop && this.type === 'shop') { const o = p.shop[k]; if (!o || o.sold || p.gold < o.c) return; if (o.id === 'potion') { if (p.hp >= p.st.maxhp) return; p.gold -= o.c; o.sold = 1; this.heal(p, p.st.maxhp * POTION.heal); return this.ev('n', 'pick', i); } p.gold -= o.c; o.sold = 1; this.give(p, o); for (const q of p.shop) if (!q.sold && q.id !== 'potion') q.c = Math.round(q.c * SHOP.up / 5) * 5; this.ev('n', 'pick', i); }
  }
  reroll(i) { const p = this.players[i]; if (!p || !p.offer || p.rr <= 0) return; p.rr--; p.offer = this.rollOffer(p, 3, this.type === 'boss' || this.type === 'elite' ? 1 : .1); }
  give(p, o) { const m0 = p.st.maxhp; p.boons[o.id] = Math.min(boonMax(o.id), (p.boons[o.id] || 0) + o.l); this.restat(p); const d = p.st.maxhp - m0; if (d > 0) p.hp += d; p.hp = Math.min(p.hp, p.st.maxhp); }
  openDoors() {
    this.phase = 'doors'; const k = this.room % ROOMS_PER_BIOME;
    if (k === ROOMS_PER_BIOME - 2) this.doors = ['boss'];
    else if (k === ROOMS_PER_BIOME - 1) this.doors = ['boon'];
    else { const c = this.type === 'shop' || this.type === 'spring' ? ['boon', 'elite', 'gold'] : ['boon', 'elite', 'gold', 'shop', 'shop', 'spring']; const a = c[(this.R() * c.length) | 0]; let b = a; while (b === a) b = c[(this.R() * c.length) | 0]; this.doors = [a, b]; }
    this.ev('n', 'doors');
  }
  doorPos(i) { const L = this.level; return this.doors.length === 1 && L.doors.length > 1 ? L.doors[0] : L.doors[i]; }
  stepDoors(dt) {
    const al = this.alive; if (!al.length) return;
    if (this.type === 'spring') for (const p of al) if (!p.healed && hyp(p.x, p.z) < 3) { p.healed = true; this.heal(p, p.st.maxhp * .45); this.ev('x', 'spring', 0, 0, 3); }
    let v = -1, all = false;
    this.doors.forEach((d, i) => { const D = this.doorPos(i), n = al.filter(p => Math.abs(p.x - D.x) < 1.7 && p.z - D.z < 2.6).length; if (n) { if (v < 0 || n === al.length) v = i; if (n === al.length) all = true; } });
    if (v !== this.vote) { this.vote = v; this.doorT = 0; } if (v < 0) return;
    this.doorT += dt; if (this.doorT > (all ? .45 : 8)) this.nextRoom(this.doors[v]);
  }

  /* ───────── 플레이어 ───────── */
  setPlayer(i, s) { const p = this.players[i]; if (!p || s.rm !== this.room) return; if (isFinite(s.x) && isFinite(s.z)) { p.x = s.x; p.z = s.z; } if (isFinite(s.a)) p.a = s.a; if (s.inv > 0) p.inv = Math.min(.5, s.inv); }
  stepPlayers(dt) {
    for (const p of this.players) {
      if (p.gone) continue;
      p.inv = Math.max(0, p.inv - dt); p.grace = Math.max(0, p.grace - dt); p.rage = Math.max(0, p.rage - dt); p.storm = Math.max(0, p.storm - dt); p.spin = Math.max(0, p.spin - dt);
      if (p.down) { const o = this.alive.find(q => hyp(q.x - p.x, q.z - p.z) < 2.6); p.rev = o ? p.rev + dt / 2.6 * (1 + .3 * (o.st.revive || 0)) : Math.max(0, p.rev - dt * .4); if (p.rev >= 1) this.raise(p, .4 + .1 * (o?.st.revive || 0)); }
    }
    if (!this.alive.length && this.phase !== 'over') { this.phase = 'over'; this.ev('n', 'over'); }
  }
  raise(p, f) { p.down = false; p.rev = 0; p.hp = Math.max(1, Math.round(p.st.maxhp * f)); p.grace = 1.8; this.ev('r', p.i); }
  heal(p, n) { if (p.down || p.gone || n <= 0) return; const b = p.hp; p.hp = Math.min(p.st.maxhp, p.hp + n); const d = p.hp - b; if (d >= 1) this.ev('g', p.i, Math.round(d)); }
  // shape 가 있으면 늦게 도착한 회피도 인정한다(손님은 0.15초 유예)
  hurt(p, dmg, shape, src) {
    if (p.down || p.gone) return; if (p.remote) { this.pend.push({ t: .15, p, dmg, shape, src }); return; } this.hurtNow(p, dmg, src);
  }
  stepPend(dt) { for (let i = this.pend.length - 1; i >= 0; i--) { const q = this.pend[i]; if (q.p.inv > 0) { this.pend.splice(i, 1); continue; } q.t -= dt; if (q.t <= 0) { this.pend.splice(i, 1); if (!q.shape || inShape(q.shape, q.p.x, q.p.z, PR)) this.hurtNow(q.p, q.dmg, q.src); } } }
  hurtNow(p, dmg, src) {
    if (p.down || p.gone || p.inv > 0 || p.grace > 0 || p.storm > 0 || this.phase === 'clear') return;
    let d = dmg * p.st.dr * (p.spin > 0 ? .65 : 1); if (p.st.bond && this.mateNear(p)) d *= 1 - .05 * p.st.bond;
    d = Math.max(1, Math.round(d)); const ab = Math.min(p.sh, d); p.sh -= ab; p.hp -= d - ab; p.grace = .45; this.ev('h', p.i, d, ab >= d ? 1 : 0);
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

  hit(e, base, pi, o = {}) {
    if (e.hp <= 0 || (e.D.boss && e.st === 'spawn')) return; const p = this.players[pi], s = p.st; let d = base * (.93 + this.R() * .14), fl = 0;
    if (s.shatter && (e.frz > 0 || e.chl > 0)) d *= 1 + s.shatter;
    if (!o.dot && (o.crit || this.R() < s.crit)) { d *= s.critd; fl |= 1; } if (o.dot) fl |= 2;
    d = Math.max(1, Math.round(d)); const real = Math.min(d, e.hp); e.hp -= d; p.dealt += real;
    p.ult = Math.min(1, p.ult + (o.ult ? .15 : 1) * s.ult * (real / e.max) * (e.D.boss ? 2.6 : e.D.cost * .036 * (e.af ? 3 : 1)) * (this.co ? 1.15 : 1));
    this.ev('d', e.id, d, fl, pi);
    const ls = s.ls + (p.rage > 0 ? .08 : 0); if (ls && !p.down) { p.lsb = (p.lsb || 0) + real * ls; if (p.lsb >= 2) { this.heal(p, p.lsb); p.lsb = 0; } }
    if (!o.dot && this.co) { // 협공
      e.lh[pi] = this.time; let m = -1; for (let i = 0; i < e.lh.length; i++) if (i !== pi && (m < 0 || e.lh[i] > e.lh[m])) m = i; // 가장 최근에 같은 적을 때린 동료
      if (this.time - e.lh[m] < 2.2 && this.time > e.dcd && e.hp > 0) { e.dcd = this.time + 1.7; const a = this.players[m], v = Math.round((this.power(p) + this.power(a)) * .65 * (s.duo + a.st.duo) / 2); e.hp -= v; p.dealt += v / 2; a.dealt += v / 2; this.stats.duo++; this.ev('d', e.id, v, 4, pi); this.ev('x', 'duo', r2(e.x), r2(e.z), 1.6); p.ult = Math.min(1, p.ult + .012); a.ult = Math.min(1, a.ult + .012); } }
    if (!o.dot && !o.np) {
      if (s.burn) e.burn = { dps: s.burn * this.power(p), t: 3, pi, k: .5 };
      if (s.chill) { e.chl = 2.6; e.cha = s.chill; if (!e.D.boss && ++e.chs >= 5) { e.chs = 0; this.freeze(e, 1.3); } }
      if (s.chain && this.R() < .22) this.zap(e, pi, s.chain);
      if ((fl & 1) && p.hero === 'rogue' && s.h3) { const q = this.near(e.x, e.z, 9, e); if (q) for (let k = 0; k < s.h3; k++) this.shoot(pi, 3, e.x, e.z, Math.atan2(q.x - e.x, q.z - e.z) + (k - (s.h3 - 1) / 2) * .22, 26, .5, .45, this.power(p) * .6, { np: 1, skip: e.id }); }
      if (s.exec && !e.D.boss && e.hp > 0 && e.hp / e.max < s.exec) { e.hp = 0; this.ev('x', 'exec', r2(e.x), r2(e.z), 1.4); }
    }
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
    this.gold(e.D.gold * (e.af ? 4 : 1), e.x, e.z); if (this.R() < (e.af ? .7 : .05)) this.heart(e.x, e.z);
    if (p.st.boom && !e.D.boss) { const x = e.x, z = e.z; this.after(.12, () => { this.ev('x', 'boom', r2(x), r2(z), 3.2); this.area({ t: 'circle', x, z, r: 3.2 }, this.power(p) * p.st.boom, pi, { kb: 4, np: 1 }); }); }
    if (e.t === 'bomber') { const s = { t: 'circle', x: e.x, z: e.z, r: 3 }; this.tele(null, s, .5); this.after(.5, () => { this.ev('x', 'bomb', r2(s.x), r2(s.z), s.r); this.area(s, e.dmg * 3.2, pi, { kb: 8, np: 1 }); this.strike(s, e.dmg * .8); }); }
    if (e.D.boss) { for (const o of [...this.enemies]) { o.hp = 0; this.kill(o, pi, 0); } }
  }

  // 플레이어 행동. 손님 것도 같은 길로 들어온다. k: 0 기본, 1 RMB, 2 Q, 3 궁극기, 4 구르기
  act(i, A) {
    const p = this.players[i]; if (!p || p.down || p.gone || A.rm !== this.room) return; if (![A.x, A.z, A.a, A.tx, A.tz].every(isFinite)) return;
    const H = HEROES[p.hero], s = p.st, P = () => this.power(p), fx = Math.sin(A.a), fz = Math.cos(A.a); p.x = A.x; p.z = A.z; p.a = A.a;
    const L = this.level, rage = p.rage > 0 ? 1.45 : 1;
    if (A.k === 0) {
      const c = H.combo[A.s % H.combo.length], d = c.dur * c.hit / (s.as * rage);
      this.after(Math.max(.02, d - (p.remote ? .08 : 0)), () => {
        if (p.down) return; const pw = P() * c.mul, x = p.x, z = p.z;
        if (c.proj) { const n = 1 + s.h3; for (let k = 0; k < n; k++) this.shoot(i, c.proj.k, x + fx * .9, z + fz * .9, A.a + (k - (n - 1) / 2) * .16, c.proj.spd, c.proj.ttl, c.proj.r, pw * (k ? .7 : 1), { kb: c.kb, pierce: c.proj.pierce || 0 }); }
        else { this.area({ ...c.shape, x, z, a: A.a }, pw, i, { kb: c.kb });
          if (p.hero === 'knight' && A.s % 3 === 2 && s.h3) this.shoot(i, 4, x + fx, z + fz, A.a, 20, .7, 1.3, P() * (.7 + .4 * s.h3), { kb: 3, pierce: 99 }); }
        if (A.s % 3 === 2 && s.shock) { const X = x + fx * 2.4, Z = z + fz * 2.4; this.after(.08, () => { this.ev('x', 'shock', r2(X), r2(Z), 3.4); this.area({ t: 'circle', x: X, z: Z, r: 3.4 }, P() * s.shock, i, { kb: 5, np: 1 }); }); }
      });
    } else if (A.k === 1) {
      const m = H.rmb.mul * (1 + .45 * s.h1), g = 1 + .2 * s.h1;
      if (p.hero === 'knight') { p.inv = Math.max(p.inv, .35); this.after(.05, () => this.area({ t: 'line', x: A.x, z: A.z, a: A.a, r: H.rmb.dash + 1, w: 1.5 * g }, P() * m, i, { kb: 11, stun: .9 })); }
      else if (p.hero === 'barbarian') { p.inv = Math.max(p.inv, .4); this.after(.42, () => { this.ev('x', 'slam', r2(A.tx), r2(A.tz), 4.2 * g); this.area({ t: 'circle', x: A.tx, z: A.tz, r: 4.2 * g }, P() * m, i, { kb: 9, stun: .5 }); }); }
      else if (p.hero === 'mage') { const d = Math.max(1.5, hyp(A.tx - A.x, A.tz - A.z)); this.after(.16, () => this.shoot(i, 2, A.x + fx * .9, A.z + fz * .9, A.a, 21, Math.min(.85, (d - .9) / 21), .7, P() * m, { boom: 3.5 * g, kb: 7 })); }
      else for (let k = 0; k < 7; k++) this.after(.1 + k * .008, () => this.shoot(i, 3, A.x + fx * .6, A.z + fz * .6, A.a + (k - 3) * .15, 27, .48, .5, P() * m, { kb: 2, pierce: 1 + (s.h1 ? 1 : 0) }));
    } else if (A.k === 2) {
      if (p.hero === 'knight') { this.after(.22, () => { this.ev('x', 'cry', r2(p.x), r2(p.z), 6); this.area({ t: 'circle', x: p.x, z: p.z, r: 6 }, P() * H.q.mul, i, { kb: 12, stun: .5 }); for (const q of this.alive) q.sh = Math.min(120, q.sh + 35 + 12 * s.h2); }); }
      else if (p.hero === 'barbarian') { p.spin = H.q.dur; const m = H.q.mul * (1 + .4 * s.h2); for (let t = .12; t < H.q.dur; t += .2) this.after(t, () => { if (p.down || p.spin <= 0) return; if (s.h2) for (const e of this.enemies) { const d = hyp(e.x - p.x, e.z - p.z); if (d < 7 && d > 1.8 && !e.D.boss) { e.kx += (p.x - e.x) / d * 9; e.kz += (p.z - e.z) / d * 9; } } this.area({ t: 'circle', x: p.x, z: p.z, r: 4.0 }, P() * m, i, { kb: s.h2 ? 0 : 1.5, ang: undefined }); }); }
      else if (p.hero === 'mage') { const r = 6 * (1 + .25 * s.h2); this.after(.2, () => { this.ev('x', 'nova', r2(p.x), r2(p.z), r); const S = { t: 'circle', x: p.x, z: p.z, r }; this.area(S, P() * H.q.mul, i, { kb: 1 }); for (const e of this.enemies) if (e.st !== 'spawn' && inShape(S, e.x, e.z, e.r)) this.freeze(e, 1.6); }); }
      else { p.inv = Math.max(p.inv, .32); const d = Math.max(1, hyp(A.tx - A.x, A.tz - A.z)); this.after(.06, () => this.area({ t: 'line', x: A.x, z: A.z, a: A.a, r: d + .6, w: 1.5 }, P() * H.q.mul * (1 + .45 * s.h2), i, { kb: 2, crit: 1 })); }
    } else if (A.k === 3) {
      if (p.ult < .999) return; p.ult = 0; this.ev('n', 'ult', i); if (s.echo) for (const q of this.players) if (q !== p) q.ult = Math.min(1, q.ult + s.echo);
      const m = H.ult.mul, o = { ult: 1, np: 1 };
      if (p.hero === 'knight') for (let k = 0; k < 5; k++) this.after(.45 + k * .3, () => { const e = this.near(A.tx, A.tz, 11) || { x: A.tx + (this.R() - .5) * 5, z: A.tz + (this.R() - .5) * 5 }; const X = e.x, Z = e.z; this.ev('x', 'sword', r2(X), r2(Z), 3.6); this.after(.28, () => this.area({ t: 'circle', x: X, z: Z, r: 3.6 }, P() * m, i, { ...o, kb: 7, stun: .6 })); });
      else if (p.hero === 'barbarian') { p.rage = 9; this.after(.3, () => { this.ev('x', 'rage', r2(p.x), r2(p.z), 5); this.area({ t: 'circle', x: p.x, z: p.z, r: 5 }, P() * m, i, { ...o, kb: 12 }); }); }
      else if (p.hero === 'mage') for (let k = 0; k < 12; k++) this.after(.5 + k * .16, () => { const a = this.R() * TAU, d = Math.sqrt(this.R()) * 5.5, X = A.tx + Math.sin(a) * d, Z = A.tz + Math.cos(a) * d; this.ev('x', 'meteor', r2(X), r2(Z), 3); this.after(.45, () => { this.area({ t: 'circle', x: X, z: Z, r: 3 }, P() * m, i, { ...o, kb: 5 }); }); });
      else { p.storm = H.ult.dur; for (let k = 0; k < 14; k++) this.after(.1 + k * .13, () => { const c = this.enemies.filter(e => e.hp > 0 && e.st !== 'spawn' && hyp(e.x - p.x, e.z - p.z) < 9); if (!c.length) return; const e = c[(this.R() * c.length) | 0]; this.ev('x', 'cut', r2(e.x), r2(e.z), r2(this.R() * TAU)); this.hit(e, P() * m, i, { ...o, kb: 1, ang: 0 }); }); }
    } else if (A.k === 4) { p.inv = Math.max(p.inv, .26); if (s.fdash) { this.ev('x', 'boom', r2(A.x), r2(A.z), 2.8); this.area({ t: 'circle', x: A.x, z: A.z, r: 2.8 }, P() * s.fdash, i, { kb: 6, np: 1 }); } }
  }
  shoot(ow, k, x, z, a, spd, ttl, r, dmg, o = {}) { const q = { id: this.pid++, ow, k, x, z, a, spd, ttl, r, dmg, o, hit: new Set(o.skip ? [o.skip] : []), left: (o.pierce || 0) + 1 }; this.projs.push(q); this.ev('p', q.id, ow, k, r2(x), r2(z), r2(a), spd, r2(ttl)); return q; }
  stepProj(dt) {
    for (const q of [...this.projs]) {
      q.ttl -= dt; q.x += Math.sin(q.a) * q.spd * dt; q.z += Math.cos(q.a) * q.spd * dt; let end = q.ttl <= 0;
      if (!this.level.isFloor(q.x, q.z) || (q.k !== 4 && this.level.solids.some(s => hyp(s.x - q.x, s.z - q.z) < s.r * .8))) end = true;
      if (q.ow < FOE) {
        for (const e of [...this.enemies]) { if (end && !q.o.boom) break; if (e.st === 'spawn' || q.hit.has(e.id) || hyp(e.x - q.x, e.z - q.z) > e.r + q.r) continue; if (q.o.boom) { end = true; break; } q.hit.add(e.id); this.hit(e, q.dmg, q.ow, { kb: q.o.kb, ang: q.a, np: q.o.np }); if (--q.left <= 0) end = true; }
        this.level.breaks.forEach((b, i) => { if (!this.broken.has(i) && hyp(b.x - q.x, b.z - q.z) < b.r + q.r * .6) { this.smash(i); if (!q.o.pierce) end = true; } });
        if (end && q.o.boom) { this.ev('x', 'fire', r2(q.x), r2(q.z), q.o.boom); this.area({ t: 'circle', x: q.x, z: q.z, r: q.o.boom }, q.dmg, q.ow, { kb: q.o.kb }); }
      } else for (const p of this.players) if (!p.down && !p.gone && hyp(p.x - q.x, p.z - q.z) < PR + q.r * .8) { if (p.inv > 0 || p.storm > 0) continue; this.hurt(p, q.dmg); end = true; break; }
      if (end) { this.projs.splice(this.projs.indexOf(q), 1); this.ev('q', q.id, r2(q.x), r2(q.z)); }
    }
  }
  zone(x, z, r, t, dmg) { this.zones.push({ t: 'circle', x, z, r, left: t, dmg, k: .3 }); this.ev('z', r2(x), r2(z), r2(r), t); }
  stepZones(dt) { for (const z of [...this.zones]) { z.left -= dt; z.k -= dt; if (z.k <= 0) { z.k = .5; this.strike(z, z.dmg); } if (z.left <= 0) this.zones.splice(this.zones.indexOf(z), 1); } }

  /* ───────── 적 ───────── */
  tele(e, s, t) { const id = this.tid++; this.ev('t', id, SHAPES.indexOf(s.t), r2(s.x), r2(s.z), r2(s.a || 0), r2(s.r), r2(s.t === 'cone' ? s.arc : s.w || 0), r2(t)); if (e) (e.tl || (e.tl = [])).push(id); return id; }
  cancel(e) { if (e.tl?.length) { for (const id of e.tl) this.ev('u', id); e.tl = []; } }
  strike(s, dmg) { for (const p of this.players) if (!p.down && !p.gone && inShape(s, p.x, p.z, PR * .8)) this.hurt(p, dmg, { ...s }); }
  target(e) { let b = null, bd = 1e9; for (const p of this.alive) { let d = hyp(p.x - e.x, p.z - e.z) - (e.tg === p.i ? 1.5 : 0); if (p.storm > 0) d += 6; if (d < bd) { bd = d; b = p; } } if (b) e.tg = b.i; return b; }
  // 예고 → 타격
  swing(e, s, wind, an, dmg = 1, o = {}) {
    e.st = 'wind'; e.wt = wind + (o.rec ?? .45); if (an != null) this.play(e, an); this.tele(e, s, wind);
    this.after(wind, () => { if (e.st !== 'wind' || e.frz > 0) return; e.tl = []; this.strike(s, e.dmg * dmg); if (o.fx) this.ev('x', o.fx, r2(s.t === 'line' ? s.x + Math.sin(s.a) * s.r / 2 : s.x), r2(s.t === 'line' ? s.z + Math.cos(s.a) * s.r / 2 : s.z), r2(s.r)); o.then?.(); }, e);
  }
  move(e, vx, vz, sp, dt) { const c = e.chl > 0 ? 1 - Math.min(.6, e.cha || .2) : 1; e.x += vx * sp * c * dt; e.z += vz * sp * c * dt; }
  face(e, a, dt, sp = 9) { e.a += Math.max(-sp * dt, Math.min(sp * dt, angd(a, e.a))); }
  stepEnemy(e, dt) {
    if (e.burn) { e.burn.t -= dt; e.burn.k -= dt; if (e.burn.k <= 0) { e.burn.k += .5; this.hit(e, e.burn.dps * .5, e.burn.pi, { dot: 1 }); if (e.hp <= 0) return; } if (e.burn.t <= 0) e.burn = null; }
    e.chl = Math.max(0, e.chl - dt); if (!e.chl) e.chs = 0;
    if (e.kx || e.kz) { e.x += e.kx * dt; e.z += e.kz * dt; const k = Math.exp(-9 * dt); e.kx *= k; e.kz *= k; if (Math.abs(e.kx) + Math.abs(e.kz) < .2) e.kx = e.kz = 0; }
    if (e.dash) { const d = e.dash; d.t -= dt; e.x += Math.sin(d.a) * d.v * dt; e.z += Math.cos(d.a) * d.v * dt; if (d.t <= 0) e.dash = null; }
    collide(this.level, e, e.r * .8, e.D.boss ? this.crush(e) : this.broken);
    if (e.frz > 0) { e.frz -= dt; return; }
    if (e.stun > 0) { e.stun -= dt; if (e.stun <= 0) this.loop(e, 1); return; }
    if (e.st === 'spawn') { e.wt -= dt; if (e.wt <= 0) { e.st = 'chase'; this.loop(e, 1); } return; }
    if (e.st === 'wind') { e.wt -= dt; if (e.wt <= 0) { e.st = 'chase'; this.loop(e, 1); } return; }
    const p = this.target(e); if (!p) { this.loop(e, 1); return; }
    e.cd -= dt * (e.af === 2 ? 1.4 : 1); const dx = p.x - e.x, dz = p.z - e.z, d = hyp(dx, dz) || .01, a = Math.atan2(dx, dz);
    if (e.D.boss) return this.bossAI(e, p, d, a, dt);
    this[e.t](e, p, d, a, dt);
  }
  crush(e) { this.level.breaks.forEach((b, i) => { if (!this.broken.has(i) && hyp(b.x - e.x, b.z - e.z) < b.r + e.r) this.smash(i); }); return this.broken; }
  walk(e, p, d, a, dt, sp = 1, an = 3) {
    let v = d < 3 ? null : this.ff[p.i]?.(e.x, e.z); if (!v) v = [Math.sin(a), Math.cos(a)];
    const m = Math.atan2(v[0], v[1]); this.face(e, m, dt); this.move(e, v[0], v[1], e.sp * sp, dt); this.loop(e, an);
  }
  slots(e, n) { return this.enemies.filter(q => q !== e && q.st === 'wind' && q.tg === e.tg && !!q.D.ranged === !!e.D.ranged).length < n; }
  circle(e, p, d, a, dt) { this.face(e, a, dt); const k = d < 3 ? -.5 : .15; this.move(e, Math.cos(a) * e.side + Math.sin(a) * k, -Math.sin(a) * e.side + Math.cos(a) * k, e.sp * .4, dt); this.loop(e, 2); if (this.R() < dt * .5) e.side *= -1; }
  minion(e, p, d, a, dt) {
    if (d < 2.3 + e.r) { if (e.cd <= 0 && this.slots(e, 4)) { e.a = a; e.cd = 1.2 + this.R() * .8; this.swing(e, { t: 'cone', x: e.x, z: e.z, a, r: 2.6 + e.r * .6, arc: 42 * DEG }, .56, 4, 1); } else this.circle(e, p, d, a, dt); }
    else this.walk(e, p, d, a, dt, 1, e.sp > 5 ? 3 : 3);
  }
  warrior(e, p, d, a, dt) {
    if (d < 3.4 + e.r) { if (e.cd <= 0 && this.slots(e, 4)) { e.a = a; e.cd = 2 + this.R(); if (this.R() < .6) this.swing(e, { t: 'circle', x: e.x + Math.sin(a) * 2.4, z: e.z + Math.cos(a) * 2.4, r: 2.6 * (e.af === 3 ? 1.3 : 1) }, .88, 5, 1.2, { rec: .7, fx: 'crack' }); else this.swing(e, { t: 'cone', x: e.x, z: e.z, a, r: 4.2, arc: 70 * DEG }, .72, 16, 1, { rec: .6 }); } else this.circle(e, p, d, a, dt); }
    else this.walk(e, p, d, a, dt, 1, 2);
  }
  archer(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 13 && this.slots(e, 2)) { e.a = a; e.cd = 2.2 + this.R() * 1.4; const n = e.af ? 3 : 1; e.st = 'wind'; e.wt = 1.25; this.play(e, 6); for (let k = 0; k < n; k++) this.tele(e, { t: 'line', x: e.x, z: e.z, a: a + (k - (n - 1) / 2) * .22, r: 13, w: .28 }, .75);
      this.after(.75, () => { if (e.st !== 'wind' || e.frz > 0) return; e.tl = []; this.play(e, 7); for (let k = 0; k < n; k++) this.shoot(FOE, 5, e.x + Math.sin(a) * .8, e.z + Math.cos(a) * .8, a + (k - (n - 1) / 2) * .22, 21, .9, .4, e.dmg); }, e); }
    else if (d < 5) { this.face(e, a, dt); this.move(e, -Math.sin(a), -Math.cos(a), e.sp * .8, dt); this.loop(e, 2); } else if (d > 10) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  mage(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 14 && this.slots(e, 2)) { e.a = a; e.cd = 2.8 + this.R() * 1.4;
      if (this.R() < .5) { const s = { t: 'circle', x: p.x, z: p.z, r: e.af ? 3.4 : 2.6 }; this.swing(e, s, 1.0, 8, 1.15, { fx: 'dark' }); }
      else { e.st = 'wind'; e.wt = 1.2; this.play(e, 9); this.after(.45, () => { if (e.st !== 'wind' || e.frz > 0) return; const n = e.af ? 7 : 3; for (let k = 0; k < n; k++) this.shoot(FOE, 6, e.x + Math.sin(a) * .8, e.z + Math.cos(a) * .8, a + (k - (n - 1) / 2) * .3, 8.5, 1.9, .5, e.dmg * .8); }, e); } }
    else if (d < 6) { this.face(e, a, dt); this.move(e, -Math.sin(a), -Math.cos(a), e.sp, dt); this.loop(e, 2); } else if (d > 11) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  bomber(e, p, d, a, dt) { if (d < 2.2) { e.cd = 9; const s = { t: 'circle', x: e.x, z: e.z, r: 3.2 }; this.swing(e, s, .7, 10, 1, { then: () => { this.ev('x', 'bomb', r2(s.x), r2(s.z), s.r); e.hp = 0; const i = this.enemies.indexOf(e); if (i >= 0) this.enemies.splice(i, 1); this.ev('k', e.id, r2(e.x), r2(e.z), 0, e.D.i, 0); this.area(s, e.dmg * 2.4, p.i, { kb: 8, np: 1 }); } }); } else this.walk(e, p, d, a, dt); }
  stalker(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 8.5 && d > 2 && this.slots(e, 2)) { e.a = a; e.cd = 2.4 + this.R(); const s = { t: 'line', x: e.x, z: e.z, a, r: 8.5, w: .9 }; this.swing(e, s, .62, 14, 1.1, { rec: .7, then: () => { e.dash = { t: .16, a, v: 48 }; } }); }
    else if (d > 6) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  // 서리 주술사: 발밑이 얼어붙고, 터지며 얼음 조각이 사방으로 튄다
  hexer(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 13 && this.slots(e, 2)) { e.a = a; e.cd = 3.2 + this.R() * 1.4; const s = { t: 'circle', x: p.x, z: p.z, r: 2.3 }, n = e.af ? 10 : 6, o = this.R() * TAU; this.swing(e, s, 1.0, 8, 1.1, { fx: 'frost', then: () => { for (let k = 0; k < n; k++) this.shoot(FOE, 8, s.x + Math.sin(o + k / n * TAU) * 1.6, s.z + Math.cos(o + k / n * TAU) * 1.6, o + k / n * TAU, 7.5, 1.1, .42, e.dmg * .7); } }); }
    else if (d < 6) { this.face(e, a, dt); this.move(e, -Math.sin(a), -Math.cos(a), e.sp, dt); this.loop(e, 2); } else if (d > 11) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  // 불씨 망령: 불덩이를 던져 바닥을 태운다
  cinder(e, p, d, a, dt) {
    if (e.cd <= 0 && d < 8 && this.slots(e, 2)) { e.a = a; e.cd = 3 + this.R() * 1.4; const s = { t: 'circle', x: p.x, z: p.z, r: 2.1 }; this.swing(e, s, .85, 4, 1, { fx: 'bomb', then: () => this.zone(s.x, s.z, 2, 3, e.dmg * .3) }); }
    else if (d > 5) this.walk(e, p, d, a, dt); else this.circle(e, p, d, a, dt);
  }
  separate() {
    const E = this.enemies; for (let i = 0; i < E.length; i++) { const a = E[i]; for (let j = i + 1; j < E.length; j++) { const b = E[j], dx = b.x - a.x, dz = b.z - a.z, m = a.r + b.r, d = hyp(dx, dz); if (d < m && d > .001) { const k = (m - d) / d * .4, wa = a.D.boss ? 0 : 1, wb = b.D.boss ? 0 : 1; a.x -= dx * k * wa; a.z -= dz * k * wa; b.x += dx * k * wb; b.z += dz * k * wb; } } }
  }

  /* ───────── 보스 ───────── */
  bossAI(e, p, d, a, dt) {
    if (e.ph === 1 && e.hp < e.max * .5) { e.ph = 2; e.st = 'wind'; e.wt = 2; this.play(e, 12); this.ev('n', 'phase'); this.after(.9, () => { this.ev('x', 'roar', r2(e.x), r2(e.z), 8); for (const q of this.players) if (hyp(q.x - e.x, q.z - e.z) < 5) this.hurt(q, e.dmg * .4); }, e); e.cd = .4; return; }
    if (e.cd > 0) { const far = e.t === 'necro' || e.t === 'hunter'; if (far && d < 8) { this.face(e, a, dt); this.move(e, -Math.sin(a), -Math.cos(a), e.sp * .7, dt); this.loop(e, 2); } else if (d > (far ? 13 : 3.6)) this.walk(e, p, d, a, dt, 1, e.t === 'king' ? 3 : 2); else { this.face(e, a, dt, 5); this.loop(e, 1); } return; }
    e.a = a; const n = this[e.t + 'P'].length; let k; do k = (this.R() * n) | 0; while (k === e.pat); e.pat = k; const gap = this[e.t + 'P'][k].call(this, e, p, d, a);
    if (gap == null) { e.cd = 0; } else e.cd = gap * (e.ph === 2 ? .7 : 1);
  }
  rain(e, n, r, wind, every, dmg, fx, spread = 7) { n += Math.max(0, this.n - 2) * 3; if (this.n > 2) every *= .75; for (let k = 0; k < n; k++) this.after(k * every, () => { const q = this.alive[k % Math.max(1, this.alive.length)]; if (!q) return; const f = k < this.alive.length ? 0 : spread, X = q.x + (this.R() - .5) * f, Z = q.z + (this.R() - .5) * f, s = { t: 'circle', x: X, z: Z, r }; this.tele(null, s, wind); this.after(wind, () => { this.ev('x', fx, r2(X), r2(Z), r); this.strike(s, e.dmg * dmg); }, e); }, e); }
  adds(e, list) { for (const t of list) { if (this.enemies.length > 7 + this.n * 2) break; const s = this.spot(4); this.spawn(t, s.x, s.z); } }
  ring(e, n, off, spd, k = 6) { for (let i = 0; i < n; i++) this.shoot(FOE, k, e.x, e.z, off + i / n * TAU, spd, 3, .5, e.dmg * .75); }
  charge(e, a, wind, len, next) { e.a = a; const s = { t: 'line', x: e.x, z: e.z, a, r: len, w: 1.7 }; this.swing(e, s, wind, 14, 1.15, { rec: .55, fx: 'dash', then: () => { e.dash = { t: .28, a, v: (len - 1) / .28 }; next?.(); } }); }

  keeperP = [
    function (e, p, d, a) { if (d > 6) return null; this.swing(e, { t: 'circle', x: e.x + Math.sin(a) * 4, z: e.z + Math.cos(a) * 4, r: 4.3 }, .95, 5, 1.35, { rec: .8, fx: 'slam', then: () => { if (e.ph === 2) for (let k = -1; k <= 1; k++) { const s = { t: 'line', x: e.x + Math.sin(a) * 4, z: e.z + Math.cos(a) * 4, a: a + k * .6, r: 12, w: .9 }; this.tele(null, s, .55); this.after(.55, () => { this.ev('x', 'crackl', r2(s.x), r2(s.z), r2(s.a)); this.strike(s, e.dmg * .9); }, e); } } }); return .8; },
    function (e, p, d, a) { if (d > 7) return null; this.swing(e, { t: 'cone', x: e.x, z: e.z, a, r: 6.8, arc: 85 * DEG }, .75, 16, 1, { rec: .45, then: () => { const b = e.ph === 2 && this.target(e); if (b) this.after(.3, () => { const c = Math.atan2(b.x - e.x, b.z - e.z); e.a = c; this.swing(e, { t: 'cone', x: e.x, z: e.z, a: c, r: 6.8, arc: 85 * DEG }, .6, 16, 1, { rec: .5 }); }, e); } }); return .7; },
    function (e, p, d, a) { this.charge(e, a, .85, 15); return .8; },
    function (e, p) { e.st = 'wind'; e.wt = 3.3; this.play(e, 12); this.tele(null, { t: 'circle', x: e.x, z: e.z, r: 4.6 }, .7); this.after(.7, () => { this.play(e, 11); for (let t = 0; t < 2.4; t += .06) this.after(t, () => { const q = this.target(e); if (!q || e.st !== 'wind') return; const b = Math.atan2(q.x - e.x, q.z - e.z), v = e.ph === 2 ? 7 : 5.6; e.x += Math.sin(b) * v * .06; e.z += Math.cos(b) * v * .06; if (Math.round(t / .06) % 5 === 0) this.strike({ t: 'circle', x: e.x, z: e.z, r: 4.2 }, e.dmg * .7); }, e); }, e); return 1.1; },
    function (e) { e.st = 'wind'; e.wt = 1.5; this.play(e, 12); this.rain(e, e.ph === 2 ? 9 : 6, 2.7, 1.05, .22, 1, 'crack'); if (e.ph === 2 || this.R() < .5) this.adds(e, Array(this.n * 2).fill('minion')); return 1.2; },
  ];
  necroP = [
    function (e, p, d, a) { e.st = 'wind'; e.wt = 1.8; this.play(e, 9); for (let w = 0; w < (e.ph === 2 ? 4 : 3); w++) this.after(.4 + w * .32, () => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z), n = 5 + w % 2; e.a = b; for (let k = 0; k < n; k++) this.shoot(FOE, 6, e.x, e.z, b + (k - (n - 1) / 2) * .24, 10.5, 2.4, .5, e.dmg * .75); }, e); return 1; },
    function (e) { e.st = 'wind'; e.wt = 2.3; this.play(e, 8); for (let w = 0; w < (e.ph === 2 ? 4 : 2); w++) this.after(.6 + w * .4, () => this.ring(e, 16, w * .2, 7.5), e); return 1; },
    function (e) { e.st = 'wind'; e.wt = 1.6; this.play(e, 8); this.rain(e, e.ph === 2 ? 12 : 8, 2.9, .95, .2, 1.05, 'dark'); return 1; },
    function (e) { e.st = 'wind'; e.wt = 1.1; this.ev('x', 'blink', r2(e.x), r2(e.z), 2); this.after(.35, () => { const s = this.spot(8); e.x = s.x; e.z = s.z; this.ev('x', 'blink', r2(e.x), r2(e.z), 2); this.play(e, 9); this.ring(e, 10, this.R(), 9); }, e); return .4; },
    function (e) { if (this.enemies.length > 3 + this.n * 2) return null; e.st = 'wind'; e.wt = 2.1; this.play(e, 15); const l = e.ph === 2 ? ['warrior', 'archer', 'minion', 'minion'] : ['minion', 'minion', 'minion']; for (let k = 1; k < this.n; k++) l.push('minion', 'archer'); this.after(.8, () => this.adds(e, l), e); return 1.4; },
    function (e, p, d, a) { e.st = 'wind'; e.wt = 2.6; this.play(e, 8); const n = e.ph === 2 ? 6 : 4, o = this.R() * TAU; for (let w = 0; w < 2; w++) this.after(w * .9, () => { for (let k = 0; k < n; k++) { const s = { t: 'line', x: e.x, z: e.z, a: o + (k + w * .5) / n * TAU, r: 24, w: 1.05 }; this.tele(e, s, .95); this.after(.95, () => { this.ev('x', 'beam', r2(s.x), r2(s.z), r2(s.a)); this.strike(s, e.dmg * 1.1); }, e); } }, e); return .9; },
  ];
  kingP = [
    function (e, p, d, a) { if (d > 7.5) return null; const hit = (k) => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z); e.a = b; e.dash = { t: .12, a: b, v: 14 }; const last = k === 2; this.swing(e, last ? { t: 'circle', x: e.x + Math.sin(b) * 3, z: e.z + Math.cos(b) * 3, r: 5 } : { t: 'cone', x: e.x, z: e.z, a: b, r: 6.6, arc: 70 * DEG }, last ? .8 : .52, last ? 5 : 16, last ? 1.4 : .9, { rec: last ? .8 : .3, fx: last ? 'fire' : null, then: () => { if (!last) this.after(.2, () => hit(k + 1), e); else if (e.ph === 2) this.ring(e, 14, 0, 9, 7); } }); }; hit(0); return .7; },
    function (e, p) { const X = p.x, Z = p.z; e.st = 'wind'; e.wt = 1.6; this.play(e, 13); const s = { t: 'circle', x: X, z: Z, r: 5 }; this.tele(e, s, .95); const b = Math.atan2(X - e.x, Z - e.z), L = Math.max(0, hyp(X - e.x, Z - e.z) - 1); e.a = b; this.after(.55, () => { e.dash = { t: .38, a: b, v: L / .38 }; }, e); this.after(.95, () => { e.tl = []; this.ev('x', 'slam', r2(X), r2(Z), 5); this.strike(s, e.dmg * 1.35); this.zone(X, Z, 3.4, e.ph === 2 ? 6 : 4, e.dmg * .35); }, e); return .7; },
    function (e, p, d, a) { let n = e.ph === 2 ? 3 : 2; const go = () => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z); this.charge(e, b, n === (e.ph === 2 ? 3 : 2) ? .75 : .5, 14, () => { if (--n > 0) this.after(.42, go, e); }); }; go(); return .9; },
    function (e) { e.st = 'wind'; e.wt = 2.4; this.play(e, 8); const o = this.R(); for (let w = 0; w < (e.ph === 2 ? 5 : 3); w++) this.after(.6 + w * .36, () => this.ring(e, 18, o + w * .17, 8.5, 7), e); return .9; },
    function (e) { e.st = 'wind'; e.wt = 1.9; this.play(e, 12); const o = this.R() * TAU; for (let k = 0; k < 4; k++) { const s = { t: 'line', x: e.x, z: e.z, a: o + k * Math.PI / 2, r: 22, w: 1.3 }; this.tele(e, s, 1.05); this.after(1.05, () => { this.ev('x', 'firel', r2(s.x), r2(s.z), r2(s.a)); this.strike(s, e.dmg * 1.1); if (e.ph === 2) for (let i = 2; i < 8; i += 2) this.zone(s.x + Math.sin(s.a) * i * 2, s.z + Math.cos(s.a) * i * 2, 1.8, 3.5, e.dmg * .3); }, e); } this.after(1.05, () => { e.tl = []; }, e); if (e.ph === 2) this.rain(e, 6, 2.6, 1, .25, 1, 'fire'); return 1; },
  ];
  // 화살비가 쓸고 가는 줄. a 방향으로 나란한 줄 n 개를 gap 간격으로 깐다
  lanes(e, a, n, gap, off, wind) { const px = Math.cos(a), pz = -Math.sin(a), R = 30; for (let k = 0; k < n; k++) { const q = (k - (n - 1) / 2) * gap + off, s = { t: 'line', x: px * q - Math.sin(a) * R / 2, z: pz * q - Math.cos(a) * R / 2, a, r: R, w: .85 }; this.tele(null, s, wind); this.after(wind, () => { this.shoot(FOE, 5, s.x, s.z, a, 60, .5, 0, 0); this.strike(s, e.dmg * .9); }, e); } }
  hunterP = [
    function (e, p, d, a) { e.st = 'wind'; e.wt = e.ph === 2 ? 2.7 : 1.6; for (let w = 0; w < (e.ph === 2 ? 2 : 1); w++) this.after(w * 1.15, () => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z), n = 5 + w * 2; e.a = b; this.play(e, 6); for (let k = 0; k < n; k++) this.tele(e, { t: 'line', x: e.x, z: e.z, a: b + (k - (n - 1) / 2) * .2, r: 20, w: .32 }, .8); this.after(.8, () => { e.tl = []; this.play(e, 7); for (let k = 0; k < n; k++) this.shoot(FOE, 5, e.x + Math.sin(b), e.z + Math.cos(b), b + (k - (n - 1) / 2) * .2, 26, .85, .45, e.dmg * .95); }, e); }, e); return .8; },
    function (e) { e.st = 'wind'; e.wt = 1.5; this.play(e, 12); this.rain(e, e.ph === 2 ? 13 : 9, 2.5, 1.0, .17, 1.05, 'bomb', 9); return 1; },
    function (e, p, d, a) { let n = e.ph === 2 ? 4 : 3; const N = n, go = () => { const q = this.target(e); if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z); this.charge(e, b, n === N ? .7 : .45, 12, () => { if (--n > 0) this.after(.4, go, e); }); }; go(); return .9; },
    function (e) { const m = e.ph === 2 ? 16 : 10; e.st = 'wind'; e.wt = .6 + m * .16; this.play(e, 6); for (let k = 0; k < m; k++) this.after(.6 + k * .16, () => { const q = this.alive[(k / 3 | 0) % Math.max(1, this.alive.length)]; if (!q) return; const b = Math.atan2(q.x - e.x, q.z - e.z); e.a = b; if (k % 3 === 0) this.play(e, 7); this.shoot(FOE, 5, e.x + Math.sin(b), e.z + Math.cos(b), b + (this.R() - .5) * .22, 15, 1.5, .4, e.dmg * .6); }, e); return 1; },
    function (e) { e.st = 'wind'; e.wt = 2.4; this.play(e, 8); const a = this.R() < .5 ? 0 : Math.PI / 2, n = a ? 7 : 9; this.after(.3, () => this.lanes(e, a, n, 4.4, 0, 1.05), e); this.after(1.35, () => this.lanes(e, a, n, 4.4, 2.2, .95), e); if (e.ph === 2) this.after(2.3, () => this.lanes(e, a ? 0 : Math.PI / 2, n, 4.4, 0, 1), e); return 1.3; },
    function (e) { if (this.enemies.length > 2 + this.n * 2) return null; e.st = 'wind'; e.wt = 1.4; this.ev('x', 'blink', r2(e.x), r2(e.z), 2); this.after(.35, () => { const s = this.spot(9); e.x = s.x; e.z = s.z; this.ev('x', 'blink', r2(e.x), r2(e.z), 2); this.play(e, 15); const l = e.ph === 2 ? ['stalker', 'archer'] : ['archer']; for (let k = 1; k < this.n; k++) l.push('stalker'); this.adds(e, l); }, e); return .8; },
  ];
  jarlP = [
    // 안쪽이 먼저 얼고 바깥이 따라 언다. 안으로 파고들거나 밖으로 빠져야 한다
    function (e) { e.st = 'wind'; const h = e.ph === 2 ? 3 : 2; e.wt = .9 + h * .85; this.play(e, 8); const x = e.x, z = e.z, first = this.R() < .5; for (let k = 0; k < h; k++) { const inn = (k % 2 === 0) === first, s = inn ? { t: 'circle', x, z, r: 6.4 } : { t: 'ring', x, z, r: 15, w: 5.6 }; this.after(.1 + k * .85, () => { this.tele(null, s, 1); this.after(1, () => { this.ev('x', inn ? 'frost' : 'nova', r2(x), r2(z), inn ? 6.4 : 13); this.strike(s, e.dmg * 1.15); }, e); }, e); } return .9; },
    function (e, p, d, a) { const go = (b, n, off) => { for (let k = 0; k < n; k++) { const s = { t: 'line', x: e.x, z: e.z, a: b + (k - (n - 1) / 2) * .42 + off, r: 17, w: 1.05 }; this.tele(e, s, .9); this.after(.9, () => { this.ev('x', 'icel', r2(s.x), r2(s.z), r2(s.a)); this.strike(s, e.dmg); }, e); } }; e.st = 'wind'; e.wt = 2.4; this.play(e, 5); go(a, 5, 0); this.after(.95, () => { this.play(e, 5); go(a, 6, 0); }, e); if (e.ph === 2) this.after(1.9, () => go(a + Math.PI, 5, 0), e); return .9; },
    function (e) { let n = e.ph === 2 ? 3 : 2; e.st = 'wind'; e.wt = n * 1.25 + .3; const go = () => { const p = this.target(e); if (!p) return; const X = p.x, Z = p.z, b = Math.atan2(X - e.x, Z - e.z), L = Math.max(0, hyp(X - e.x, Z - e.z) - 1); e.a = b; this.play(e, 13); this.tele(null, { t: 'circle', x: X, z: Z, r: 4.6 }, .9); this.after(.5, () => { e.dash = { t: .36, a: b, v: L / .36 }; }, e); this.after(.9, () => { this.ev('x', 'frost', r2(X), r2(Z), 4.6); this.strike({ t: 'circle', x: X, z: Z, r: 4.6 }, e.dmg * 1.25); if (e.ph === 2) for (let k = 0; k < 8; k++) this.shoot(FOE, 8, X, Z, k / 8 * TAU, 8, 1.6, .45, e.dmg * .6); if (--n > 0) this.after(.35, go, e); }, e); }; go(); return .9; },
    function (e) { e.st = 'wind'; e.wt = 1.7; this.play(e, 12); this.rain(e, e.ph === 2 ? 14 : 10, 2.6, 1.0, .18, 1, 'frost', 8); return 1.1; },
    function (e) { e.st = 'wind'; e.wt = 3.2; this.play(e, 12); this.tele(null, { t: 'circle', x: e.x, z: e.z, r: 4.8 }, .7); this.after(.7, () => { this.play(e, 11); for (let t = 0; t < 2.4; t += .06) this.after(t, () => { const q = this.target(e); if (!q || e.st !== 'wind') return; const b = Math.atan2(q.x - e.x, q.z - e.z), v = e.ph === 2 ? 7.4 : 6.2, k = Math.round(t / .06); e.x += Math.sin(b) * v * .06; e.z += Math.cos(b) * v * .06; if (k % 5 === 0) this.strike({ t: 'circle', x: e.x, z: e.z, r: 4.3 }, e.dmg * .7); if (e.ph === 2 && k % 8 === 0) for (let i = 0; i < 3; i++) this.shoot(FOE, 8, e.x, e.z, k * .13 + i / 3 * TAU, 8, 1.5, .42, e.dmg * .55); }, e); }, e); return 1.1; },
    function (e) { e.st = 'wind'; e.wt = 2.3; this.play(e, 8); const o = this.R() * TAU; for (let w = 0; w < (e.ph === 2 ? 5 : 3); w++) this.after(.6 + w * .4, () => this.ring(e, 16, o + w * .196, 7.8, 8), e); return 1; },
  ];
  // 깊은 구역일수록 방 하나의 잿불이 많다
  embers() { const done = this.room + (this.phase === 'win' ? 1 : 0); let v = 0; for (let r = 0; r < done; r++) v += 6 + 2 * ((r / ROOMS_PER_BIOME) | 0); for (let b = 0; b < this.stats.bosses; b++) v += 25 + b * 10; return Math.round(v + this.stats.elites * 5 + Math.min(60, this.stats.duo * .3) + (this.phase === 'win' ? 150 : 0)); }
}

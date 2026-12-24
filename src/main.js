// 전체 흐름: 야영지 → (방 만들기/참가) → 원정 → 결과
import * as THREE from 'three';
import { loadAssets, getActor, freeActor, propMesh } from './assets.js';
import { View, TIERS } from './view.js';
import { UI, KEYS } from './ui.js';
import { World, inShape, angd, hyp } from './sim.js';
import { beforeBoss, makeLevel, collide, seat, atDoor, DWELL } from './level.js';
import { bossOf, bossMask, freshSeed, HEROES, HERO_IDS, BIOMES, DOORS, ENEMIES, META, DASH, computeStats, ROOMS_PER_BIOME, DOOR_IDS, MAXP, emberGain, LINK, HEAT, PACE, ENEMY_LIST } from './data.js';
import { Tale, PROLOGUE } from './story.js';
import { SKILLS, skillCd } from './skills.js';
import { encWorld, decEnemies, decPlayer, EventRing } from './codec.js';
import { openNet, VER } from './net.js';
import { initAudio, setVol, music, play, kits, toned } from './audio.js';
import { glow } from './stage.js';
const { sin, cos, min, max, PI } = Math; const $ = s => document.querySelector(s); const Q = new URLSearchParams(location.search);
const KEY = 'ember-expedition-v1';
const save = Object.assign({ ember: 0, meta: {}, hero: 'knight', nick: '', opt: {}, heat: 0, win: -1 }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })()); save.opt = Object.assign({ m: .8, b: .5, sh: 1, gq: 3, at: 1, ln: 1, ht: 1, tl: 1, st: 1 }, save.opt); save.seen ||= {}; if (!HEROES[save.hero]) save.hero = 'knight';
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
const S = { hero: save.hero, nick: save.nick, save, net: undefined, lobby: null, guests: [], host: null, roster: [], lobbies: [], err: '',
  // 다시 접속해도 같은 사람임을 알아보는 표. 창마다 다르다
  u: (() => { const f = () => Math.random().toString(36).slice(2, 10); try { return sessionStorage.eu ||= f(); } catch { return f(); } })(),
  // 고를 수 있는 가장 높은 시련. 깬 단계의 다음까지 열린다
  get maxHeat() { return min(HEAT.max, max(HEAT.open, (save.win ?? -1) + 1)); }, get heat() { return this.lobby && !this.lobby.host ? this.ht | 0 : max(0, min(this.maxHeat, save.heat | 0)); },
  // 야영지에 모인 사람. 첫 번째가 방장
  get party() { const me = { nick: this.nick, hero: this.hero, me: 1 }; if (!this.lobby) return [me]; if (this.lobby.host) return [me, ...this.guests]; return this.roster.length ? this.roster.map(r => r.u === this.u ? me : r) : [me]; } };
let view, ui, mode = 'load', game = null, net = null, camp = null;
const keys = {}, mouse = { x: innerWidth / 2, y: innerHeight / 2, l: false }; let buf = null, menu = false;

/* ───────── 입력 ───────── */
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' && e.target.type === 'text') return; if (e.repeat) return; keys[e.code] = true; if (mode !== 'game') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyQ') press('q'); if (e.code === 'KeyR') press('ult'); if (e.code === 'Space' || e.code === 'ShiftLeft') press('dash'); if (/^Digit[1-5]$/.test(e.code)) game?.choose(+e.code[5] - 1); if (e.code === 'KeyF' || e.code === 'KeyE') game?.use(); if (e.code === 'Escape') toggleMenu(); });
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.l = false; });
addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousedown', e => { initAudio(); if (mode !== 'game' || e.target.closest?.('button,input,.on,.veil,.offer')) return; if (e.button === 0) mouse.l = true; if (e.button === 2) press('rmb'); }); addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; });
const press = k => { buf = { k, t: .22 }; };
function toggleMenu() { if (!game || game.ended) return; const v = $('.veil'); if (v) { v.remove(); menu = false; return; } menu = true; ui.options(S, game.co ? 'co' : 'solo'); }
const pad = { b: [], ax: 0, az: 0, on: false }; function readPad() { const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; pad.mx = pad.mz = 0; pad.fire = false; if (!g) return; const d = v => Math.abs(v) < .22 ? 0 : v; pad.mx = d(g.axes[0]); pad.mz = d(g.axes[1]); const ax = d(g.axes[2] || 0), az = d(g.axes[3] || 0); if (ax || az) { pad.ax = ax; pad.az = az; pad.on = true; } else if (pad.mx || pad.mz) { pad.ax = pad.mx; pad.az = pad.mz; pad.on = true; } const B = i => g.buttons[i]?.pressed; pad.fire = B(7) || B(2); for (const [i, k] of [[5, 'rmb'], [3, 'rmb'], [4, 'q'], [1, 'q'], [6, 'ult'], [0, 'dash']]) { if (B(i) && !pad.b[i]) i === 3 && game?.near ? game.use() : press(k); pad.b[i] = B(i); } if (B(9) && !pad.b[9]) toggleMenu(); pad.b[9] = B(9); }
addEventListener('mousemove', () => { pad.on = false; });

/* ───────── 내 캐릭터 조작 (각자 자기 브라우저에서 계산) ───────── */
class Ctl {
  constructor(hero) { this.hero = hero; this.x = this.z = 0; this.a = PI; this.vx = this.vz = 0; this.busy = 0; this.step = 0; this.last = 9; this.cd = { rmb: 0, q: 0 }; this.cdm = { rmb: 1, q: 1 }; this.dc = this.dt = 0; this.rec = 0; this.edge = 0; this.mvk = .38; this.force = null; this.inv = 0; this.spin = 0; this.st = computeStats(hero); this.key = ''; this.dc = this.st.dashes; }
  // 고른 기술을 쓴다. 몸의 움직임은 여기서, 피해 계산은 방장이 한다
  cast(n, S, cd, aa, aim, { go, assist, slide }) {
    buf = null; this.step = 0; this.mvk = .55; const k = n + 1, dist = hyp(aim.x - this.x, aim.z - this.z); if (n < 2) { const b = n ? 'q' : 'rmb'; this.cd[b] = this.cdm[b] = cd; } else { this.ulock = 1; setTimeout(() => { this.ulock = 0; }, 900); }
    if (S.mv !== 'spin') this.busy = min(S.mv === 'blink' ? .22 : .8, S.dur) * PACE.cast; if (S.inv) this.inv = max(this.inv, S.inv);
    if (S.mv === 'dash') { this.force = { a: aa, v: S.dist / .3, t: .3, lock: 1 }; go(k, 0, aa, aim.x, aim.z); }
    else if (S.mv === 'leap') { const q = slide(aa, min(S.dist, max(1.5, dist))), d = hyp(q.x - this.x, q.z - this.z), a = d > .3 ? Math.atan2(q.x - this.x, q.z - this.z) : aa; this.force = { a, v: d / .42, t: .42, lock: 1, ghost: 1 }; go(k, 0, a, q.x, q.z); }
    else if (S.mv === 'blink') { const q = slide(aa, min(S.dist, max(3, dist))); go(k, 0, aa, q.x, q.z); this.x = q.x; this.z = q.z; }
    else if (S.mv === 'spin') { this.spin = S.dur; go(k, 0, aa, aim.x, aim.z); }
    else { const a = S.assist ? assist(9) : aa, d = S.mv === 'aim' ? min(S.rg || 12, dist) : dist; go(k, 0, a, this.x + sin(a) * d, this.z + cos(a) * d); }
  }
  sync(p, meta) { const k = JSON.stringify(p.boons); if (k !== this.key) { this.key = k; this.st = computeStats(this.hero, p.boons, meta); } }
  place(x, z) { this.x = x; this.z = z; this.a = PI; this.force = null; this.busy = 0; this.spin = 0; this.vx = this.vz = 0; }
  update(dt, G, p, aim, emit) {
    const st = this.st, H = HEROES[this.hero], rage = p.rage > 0 ? 1.45 : 1; for (const k of ['rmb', 'q']) this.cd[k] = max(0, this.cd[k] - dt); this.busy = max(0, this.busy - dt); this.inv = max(0, this.inv - dt); this.last += dt; this.spin = max(0, this.spin - dt); this.rec = max(0, this.rec - dt); this.edge = max(0, this.edge - dt); if (this.dc < st.dashes) { this.dt += dt; if (this.dt >= DASH.cd) { this.dt = 0; this.dc++; } } else this.dc = st.dashes; if (buf && (buf.t -= dt) <= 0) buf = null;
    const ox = this.x, oz = this.z; if (p.down || G.frozen) { this.vx = this.vz = 0; buf = null; return; }
    let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + pad.mx, mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + pad.mz; if (menu || G.modal) { mx = mz = 0; } const ml = hyp(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    let aa = Math.atan2(aim.x - this.x, aim.z - this.z); const C = { x: this.x, z: this.z }, can = !menu && !G.modal;
    const go = (k, s, a, tx, tz, mv) => { this.a = a; emit({ k, s, a, x: r2(this.x), z: r2(this.z), tx: r2(tx), tz: r2(tz), mv: r2(mv ?? a), rm: G.room }, st.as * rage); };
    const assist = r => { let b = null, bs = .6; for (const e of G.enemies) { const d = hyp(e.x - this.x, e.z - this.z); if (d > r + (e.D.r || .6)) continue; const q = Math.abs(angd(Math.atan2(e.x - this.x, e.z - this.z), aa)); if (q < bs) { bs = q; b = e; } } return b ? Math.atan2(b.x - this.x, b.z - this.z) : aa; };
    const slide = (a, d, stp = .35) => { const q = { x: this.x, z: this.z }; for (let t = 0; t < d; t += stp) { q.x += sin(a) * min(stp, d - t); q.z += cos(a) * min(stp, d - t); collide(G.level, q, .55, G.broken); } return q; };
    if (can && buf) { const b = buf.k;
      if (b === 'dash' && this.dc > 0 && !(this.force?.lock)) { const a = ml > .1 ? Math.atan2(mx, mz) : this.a; this.dc--; this.inv = DASH.inv; this.busy = 0; this.force = { a, v: DASH.dist / DASH.dur, t: DASH.dur }; buf = null; go(4, 0, ml > .1 ? a : this.a, this.x, this.z, a); this.busy = .12; this.rec = DASH.dur + DASH.rec; this.edge = LINK.edgeT; }
      else if (this.busy <= .06 && this.spin <= 0) {
        const n = b === 'rmb' ? 0 : b === 'q' ? 1 : 2, id = p.sk[n], S = SKILLS[id], ready = S && (n === 2 ? p.ult >= .999 && !this.ulock : this.cd[b] <= 0);
        if (ready) this.cast(n, S, n < 2 ? skillCd(id, p.sl[n], st) : 0, aa, aim, { go, assist, slide }); else if (!S || (n === 2 ? p.ult < .999 : this.cd[b] > .25)) { buf = null; play('no', .6, 700); } } }
    if (can && (mouse.l || pad.fire) && this.busy <= 0 && this.spin <= 0 && !this.force && !(p.storm > 0)) { if (this.last > .75) this.step = 0; const c = H.combo[this.step % 3], d = c.dur / (st.as * rage), a = c.proj ? aa : assist(c.shape.r + .8); this.busy = d; this.last = -d; go(0, this.step, a, aim.x, aim.z); this.mvk = this.hero === 'mage' ? .85 : this.hero === 'barbarian' ? .7 : .78; /* 공격해도 몸은 저절로 나아가지 않는다. 누르는 쪽으로만 움직인다 */ const wide = this.edge > 0 ? .8 : 0; this.edge = 0; if (G.guest && c.shape) { const s = { ...c.shape, r: c.shape.r + wide, a }; setTimeout(() => G.localHit?.({ ...s, x: this.x, z: this.z }), d * c.hit * 1000); } this.step++; }
    if (this.force) { const f = this.force; f.t -= dt; this.x += sin(f.a) * f.v * dt; this.z += cos(f.a) * f.v * dt; if (f.t <= 0) this.force = null; }
    else { const sp = st.speed * (this.spin > 0 ? .85 : this.busy > 0 ? this.mvk : this.rec > 0 ? .5 : 1); this.x += mx * sp * dt; this.z += mz * sp * dt; if (this.busy <= 0) { if (this.spin > 0 || (this.hero === 'mage' && can)) this.a = aa; else if (ml > .1) this.a = Math.atan2(mx, mz); } }
    if (!this.force) for (const e of G.enemies) { const r = (e.D.r || .6) * .75 + .4, dx = this.x - e.x, dz = this.z - e.z, d = hyp(dx, dz); if (d < r && d > .01) { this.x += dx / d * (r - d) * .5; this.z += dz / d * (r - d) * .5; } }
    const q = collide(G.level, { x: this.x, z: this.z }, .55, G.broken); this.x = q.x; this.z = q.z; const k = 1 / max(dt, .001); this.vx = (this.x - ox) * k; this.vz = (this.z - oz) * k; if (hyp(this.vx, this.vz) > 60) this.vx = this.vz = 0;
  }
}
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, num = v => typeof v === 'number' && isFinite(v) ? v : 0;
class Lerp { // 동료 위치를 0.1초 늦게 부드럽게 따라간다
  constructor() { this.b = []; this.x = 0; this.z = 0; this.a = 0; this.vx = this.vz = 0; } add(x, z, a, t = performance.now() / 1000) { const l = this.b[this.b.length - 1]; if (l && t <= l.t) return; this.b.push({ x, z, a, t }); if (this.b.length > 12) this.b.shift(); } clear() { this.b = []; }
  at(t = performance.now() / 1000 - .11, dt = .016) { const b = this.b; if (!b.length) return this; let i = b.length - 1; while (i > 0 && b[i].t > t) i--; const p = b[i], q = b[i + 1] || p, k = q === p ? 0 : max(0, min(1, (t - p.t) / (q.t - p.t))), ox = this.x, oz = this.z; const far = hyp(q.x - p.x, q.z - p.z) > 6 ? 1 : k; this.x = p.x + (q.x - p.x) * far; this.z = p.z + (q.z - p.z) * far; this.a = p.a + angd(q.a, p.a) * k; const vx = (this.x - ox) / max(dt, .001), vz = (this.z - oz) / max(dt, .001); this.vx += (vx - this.vx) * .3; this.vz += (vz - this.vz) * .3; return this; }
}

/* ───────── 한 판 ───────── */
// 새 원정의 씨앗. 지난번과 다른 보스를 만나도록 고르고 기억한다
const runSeed = () => { const s = freshSeed(save.bk); save.bk = bossMask(s); store(); return s; };
class Game {
  constructor(o) { // o: {host, solo, seed, room, players:[{hero,nick,meta}], me}
    Object.assign(this, { host: o.host, co: o.players.length > 1, me: o.me, nicks: o.players.map(p => p.nick), heroes: o.players.map(p => p.hero), metas: o.players.map(p => p.meta || {}), guest: !o.host, enemies: [], doors: null, vote: -1, doorT: 0, broken: new Set(), room: -1, biome: 0, time: 0, duo: 0, frozen: false, acts: [], aseq: 0, cmds: [], cseq: 0, seen: new Set(), aim: { x: 0, z: 0 }, shopOff: true, near: null, ended: false });
    this.ctl = new Ctl(this.heroes[this.me]); this.gid = 1 + (Math.random() * 1e6 | 0); this.mates = this.heroes.map((_, i) => ({ l: new Lerp(), seq: 0, cmd: 0, gid: 0, at: performance.now(), acts: [], u: o.players[i].u || '' })); this.lastMsg = performance.now(); this.el = new Map(); this.snaps = [];
    this.players = this.heroes.map((h, i) => ({ hero: h, x: 0, z: 0, a: PI, vx: 0, vz: 0, hp: 1, maxhp: 1, sh: 0, down: false, rev: 0, ult: 0, gold: 0, kills: 0, boons: {}, sk: ['', '', ''], sl: [0, 0, 0], okind: '', offer: null, shop: null, rr: 0, rage: 0, spin: 0, storm: 0, dealt: 0, downs: 0, gone: false, grace: 0, healed: false }));
    view.me = this.me; if (this.host) { this.w = new World({ heat: S.heat, seed: o.seed, startRoom: o.room || 0, players: o.players.map((p, i) => ({ hero: p.hero, meta: p.meta, remote: i > 0 })) }); this.ring = new EventRing(); this.heat = this.w.heat; this.enter(); }
    ui.hud(this.heroes[this.me], this.co);
    this.tale = new Tale(save.seen, this.heroes[this.me], this.heroes, { say: (L, t) => { if (save.opt.st) ui.say(L, t); }, open: n => { setTimeout(() => ui.toast(`새 기록을 얻었습니다. 야영지의 이야기에서 읽을 수 있습니다`, 4200), 2600); }, save: store });
    if (this.level) this.tale.enter(this.room, this.type, BIOMES[this.biome], this.level.boss);
  }
  get modal() { return !!(this.players[this.me].offer || this.shopOpen); }
  get shopOpen() { const p = this.players[this.me]; return !!p.shop && !p.down && !this.shopOff && this.nearShop; }
  enter() { const w = this.w; if (w) { this.room = w.room; this.level = w.level; this.type = w.type; this.biome = w.biome; this.broken = w.broken; } const L = this.level; const N = this.players.length, s = seat(L, this.me, N); this.ctl.place(s.x, s.z); this.mates.forEach((m, i) => { m.l.clear(); Object.assign(m.l, seat(L, i, N)); }); view.setStage(L); gov.room(); view.fade = 1; this.shopOff = true; this.near = null; this.roomT = 0; const B = BIOMES[this.biome]; if (this.room % ROOMS_PER_BIOME === 0) this.ban = [B.n, `${this.biome + 1}번째 구역`]; else if (this.type === 'boss') { const e = ENEMIES[L.boss]; this.ban = [e.n, e.sub]; } else this.ban = null; const ban = this.ban; if (ban) setTimeout(() => game === this && this.ban === ban && ui.banner(...ban), 350); this.tale?.enter(this.room, this.type, B); }
  emit = (A, as) => { view.act(this.me, A, as); if (this.host) this.w.act(this.me, A); this.acts.push([++this.aseq, A.k, A.s, r3(A.a), A.x, A.z, A.tx, A.tz, r3(A.mv), A.rm, r2(as)]); if (this.acts.length > 8) this.acts.shift(); };
  choose(k) { const p = this.players[this.me]; if (!p.offer && !this.shopOpen) return; if (performance.now() - (ui.offerAt || 0) < 450) return; /* 싸우며 연타하던 클릭으로 잘못 고르는 일을 막는다 */ if (this.host) this.w.choose(this.me, k); else { this.cmd(['c', k, this.room]); if (p.offer) { this.pickT = 1.2; this.pickK = JSON.stringify(p.offer); p.offer = null; } } play('pick'); }
  reroll() { if (this.host) this.w.reroll(this.me); else this.cmd(['r', 0, this.room]); }
  // 문 앞이나 상점 탁자 곁에서 F
  use() { const my = this.players[this.me]; if (this.ended || my.offer || my.down) return; if (this.nearShop) { this.shopOff = !this.shopOff; play('pick'); return; } const k = this.myDoor(); if (k < 0) return; const v = my.go === k ? -1 : k; if (this.host) this.w.goDoor(this.me, v); else this.cmd(['d', v, this.room]); play('pick'); }
  myDoor() { return this.phase === 'doors' && this.doors ? this.doors.findIndex((_, i) => atDoor(this.level.doors[this.doors.length === 1 ? 0 : i], this.ctl)) : -1; }
  cmd(c) { this.cmds.push([++this.cseq, ...c]); if (this.cmds.length > 4) this.cmds.shift(); }
  localHit(s) { let n = 0; for (const e of this.enemies) if (inShape(s, e.x, e.z, e.D.r) && n++ < 5) { view.en.get(e.id)?.a.setFlash(1, .95, .85, .1); view.fx.spark(e.x, 1.1, e.z, 5, 0xffeecc, 9); } if (n) { play(toned(this.ctl.hero, 'hit'), .8, 45); view.hit = max(view.hit, .03); view.fx.kick(.08); } }
  notice(k, a) {
    if (k === 'clear') { ui.banner('정리 완료', this.clean ? '한 대도 맞지 않아 체력을 10% 회복' : ''); this.clean = 0; play('clear'); } else if (k === 'phase') { ui.toast(a > 2 ? '마지막 단계! 충격파가 터지기 전에 물러나세요' : '2단계! 충격파가 터지기 전에 물러나세요'); play('roar'); } else if (k === 'boss') { play('roar'); this.tale.boss(this.level.boss); } else if (k === 'tired') play('ready'); else if (k === 'dodge') { if (a === this.me) { this.ctl.edge = LINK.edgeT + .8; const c = this.ctl; view.num(c.x, 2.7, c.z, '회피!', '#ffe27a', 24, ''); view.pl[a] && (view.pl[a].edge = this.ctl.edge); play('ready', .6); } } else if (k === 'clean') { if (a === this.me) this.clean = 1; } else if (k === 'doors') { play('ready'); } else if (k === 'ult' && a !== this.me) ui.toast(`${this.nicks[a] || '동료'}: ${SKILLS[this.players[a]?.sk[2]]?.n || '궁극기'}`, 1400); else if (k === 'self') ui.toast('마지막 불씨로 일어났습니다'); else if (k === 'over' || k === 'win') this.finish(k === 'win');
  }
  handle(ev) { if (ev[0] === 'c') { if (ev[1] === this.me) this.ctl.cd.q = max(0, this.ctl.cd.q - num(ev[2])); } else if (ev[0] === 'n') this.notice(ev[1], ev[2]); else { view.event(ev, this); if (ev[0] === 'k' && this.type === 'boss' && ENEMY_LIST[ev[5]] === this.level.boss) this.tale.fell(ENEMY_LIST[ev[5]]); } }
  finish(win) { if (this.ended) return; this.ended = true; menu = false; $('.veil')?.remove(); let em = this.host ? this.w.embers() : num(this.em); em = emberGain(em, save.meta); save.ember += em; if (win) { const h = this.heat | 0; this.opened = h >= (save.win ?? -1) && h + 1 > S.maxHeat && h < HEAT.max ? h + 1 : 0; save.win = max(save.win ?? -1, h); } store(); play(win ? 'win' : 'down'); music(0); const E = win ? this.tale.win(this.heat | 0, this.level.boss) : null; ui.hush(); setTimeout(() => { if (game !== this) return; const show = () => { if (game === this) ui.end(this, win, em, this.co); }; E && save.opt.st ? ui.cards(E.cards, show, E.first ? '결과 보기' : '건너뛰기') : show(); }, win ? 2600 : 1500); }

  // 화로의 잿불 항아리까지 더해 내 몫을 받는다
  /* 방장: 규칙을 돌리고 결과를 보낸다 */
  sim(dt) { const w = this.w; if (!this.co && (menu || document.hidden)) return; const c = this.ctl; w.setPlayer(this.me, { x: c.x, z: c.z, a: c.a, inv: c.inv, rm: this.room }); const n = max(1, Math.ceil(dt / .034)); for (let i = 0; i < n && i < 12; i++) w.update(dt / n); if (w.room !== this.room) { if (this.co) for (const ev of w.events) this.ring.push(ev); const ev = w.events; w.events = []; this.enter(); for (const e of ev) if (e[0] === 'n') this.handle(e); }
    else { const ev = w.events; w.events = []; for (const e of ev) { this.handle(e); if (this.co) this.ring.push(e); } }
    this.enemies = w.enemies; this.doors = w.doors; this.vote = w.vote; this.doorT = w.doorT; this.phase = w.phase; this.time = w.time; this.duo = w.stats.duo; this.pt = w.pt; w.players.forEach((p, i) => { const q = this.players[i]; for (const k of ['hp', 'sh', 'down', 'rev', 'ult', 'gold', 'kills', 'boons', 'sk', 'sl', 'okind', 'offer', 'shop', 'rr', 'rage', 'spin', 'storm', 'dealt', 'downs', 'gone', 'grace', 'healed', 'go']) q[k] = p[k]; q.maxhp = p.st.maxhp; }); }
  fromGuest(i, d) { const w = this.w, p = w.players[i], M = this.mates[i]; if (!p) return; M.at = performance.now(); if (M.gid !== d.g) { M.gid = d.g; M.seq = M.cmd = 0; M.acts = []; M.l.clear(); } if (p.gone) { p.gone = false; Object.assign(p, seat(w.level, i, this.players.length)); ui.toast(`${this.nicks[i] || '동료'} 님이 돌아왔습니다`); } const s = d.s; if (Array.isArray(s)) { const [rm, x, z, a, inv] = s.map(num); if (rm === this.room) { M.l.add(x, z, a); w.setPlayer(i, { x, z, a, inv, rm }); } }
    for (const A of Array.isArray(d.a) ? d.a.slice(0, 8) : []) { if (!Array.isArray(A) || !A.every(v => typeof v === 'number' && isFinite(v)) || A[0] <= M.seq) continue; M.seq = A[0]; M.acts.push(A.slice(0, 11)); if (M.acts.length > 4) M.acts.shift(); const c = { k: A[1] | 0, s: max(0, A[2] | 0), a: A[3], x: A[4], z: A[5], tx: A[6], tz: A[7], mv: A[8], rm: A[9] }; if (c.rm !== this.room || c.k < 0 || c.k > 4) continue; view.act(i, c, max(.5, min(4, A[10] || 1))); w.act(i, c); }
    for (const c of Array.isArray(d.q) ? d.q.slice(0, 4) : []) { if (!Array.isArray(c) || num(c[0]) <= M.cmd) continue; M.cmd = c[0]; if (c[3] !== this.room) continue; if (c[1] === 'c') w.choose(i, c[2] | 0); else if (c[1] === 'r') w.reroll(i); else if (c[1] === 'd') w.goDoor(i, c[2] | 0); } }
  /* 손님: 받은 상태를 화면용으로 푼다 */
  fromHost(d) { this.lastMsg = performance.now(); const o = d.w; if (!o) return; if (o.r !== this.room || o.sid !== this.sid) { this.sid = o.sid; this.room = o.r | 0; this.biome = max(0, min(BIOMES.length - 1, o.b | 0)); this.type = String(o.ty); this.level = makeLevel(o.rs >>> 0, this.biome, this.type, max(1, min(MAXP, o.sz | 0)), beforeBoss(this.room)); this.level.boss = bossOf(o.sid, this.biome); this.broken = new Set(); this.snaps = []; this.el.clear(); this.enemies = []; this.off = null; this.enter(); }
    const now = performance.now() / 1000, tm = num(o.tm), c = tm - now; if (this.lastTm === tm) return; this.lastTm = tm; this.off = this.off == null ? c : max(c, this.off - .002); this.snaps.push({ t: tm, e: decEnemies(o.e) }); if (this.snaps.length > 12) this.snaps.shift(); this.doors = Array.isArray(o.dr) ? o.dr.filter(x => DOORS[x]) : null; this.vote = num(o.v?.[0]); this.doorT = num(o.v?.[1]); this.players.forEach((q, i) => { q.go = o.v?.[2]?.[i] ?? -1; }); this.phase = o.ph; this.time = tm; this.duo = num(o.du); this.em = o.em; this.heat = num(o.ht) | 0;
    (o.p || []).slice(0, this.players.length).forEach((a, i) => { const q = this.players[i], keep = i === this.me && this.pickT > 0; decPlayer(a, q); if (keep && JSON.stringify(q.offer) === this.pickK) q.offer = null; });
    // P: 자리마다 [방, x, z, 각도, 그 사람의 판 번호, 최근 행동들]
    if (Array.isArray(d.P)) d.P.slice(0, this.players.length).forEach((v, i) => { if (i === this.me || !Array.isArray(v)) return; const M = this.mates[i], [rm, x, z, a, gid] = v.map(num); if (M.gid !== gid) { M.gid = gid; M.seq = 0; } if (rm === this.room) M.l.add(x, z, a);
      for (const A of Array.isArray(v[5]) ? v[5].slice(0, 8) : []) { if (!Array.isArray(A) || !A.every(v => typeof v === 'number' && isFinite(v)) || A[0] <= M.seq) continue; M.seq = A[0]; if (A[9] === this.room) view.act(i, { k: A[1], s: A[2], a: A[3], x: A[4], z: A[5], tx: A[6], tz: A[7], mv: A[8] }, A[10] || 1); } });
    for (const [s, ...ev] of Array.isArray(o.E) ? o.E : []) { if (this.seen.has(s)) continue; this.seen.add(s); if (this.seen.size > 900) this.seen = new Set([...this.seen].slice(-500)); try { this.handle(ev); } catch (e) { console.warn('ev', ev, e); } if (ev[0] === 'b') this.broken.add(ev[1] | 0); if (ev[0] === 'k') this.el.set(ev[1], 1); }
    if (o.ph === 'over' || o.ph === 'win') this.finish(o.ph === 'win'); }
  interp() { if (!this.snaps.length) return; const t = performance.now() / 1000 + this.off - .1, B = this.snaps; let i = B.length - 1; while (i > 0 && B[i].t > t) i--; const p = B[i], q = B[i + 1]; const src = q || p, k = q ? max(0, min(1, (t - p.t) / (q.t - p.t))) : 1; this.enemies = src.e.filter(e => !this.el.has(e.id)).map(e => { const o = q && p.e.find(v => v.id === e.id); if (!o || hyp(o.x - e.x, o.z - e.z) > 5) return e; return { ...e, x: o.x + (e.x - o.x) * k, z: o.z + (e.z - o.z) * k, a: o.a + angd(e.a, o.a) * k }; }); }
  packet() { const c = this.ctl; if (!this.host) return { n: S.nick, h: S.hero, u: S.u, g: this.gid, s: [this.room, r2(c.x), r2(c.z), r2(c.a), r2(c.inv)], a: this.acts, q: this.cmds };
    const few = this.players.length > 2 ? 4 : 8, m = { hs: 1, ro: roster(), ht: this.w.heat, P: this.players.map((p, i) => i === this.me ? [this.room, r2(c.x), r2(c.z), r2(c.a), this.gid, this.acts.slice(-few)] : p.gone ? 0 : [this.room, r2(p.x), r2(p.z), r2(p.a), this.mates[i].gid, this.mates[i].acts]) };
    m.w = encWorld(this.w, this.ring, this.pk || .05, new Blob([JSON.stringify(m)]).size); return m; }

  frame(dt) {
    this.pickT = max(0, (this.pickT || 0) - dt); this.roomT += dt; if (view.fade > 0) view.fade = max(0, view.fade - dt * 2.2); if (this.co && !this.ended) { const now = performance.now(); let q = 0; if (this.guest) { q = now - this.lastMsg; if (q > 15000) return lost(); } else this.mates.forEach((M, i) => { if (i === this.me || this.players[i].gone) return; const v = now - M.at; if (v > 15000) drop(i); else q = max(q, v); }); if (q > 3000 && !this.warn) { this.warn = 1; ui.toast('연결이 불안정합니다'); } else if (q < 1000) this.warn = 0; }
    const my = this.players[this.me], c = this.ctl; if (this.guest) this.interp(); if (!this.level) return; this.boss = this.type === 'boss';
    this.nearShop = this.type === 'shop' && hyp(c.x, c.z) < 3.6; if (!this.nearShop) this.shopOff = true; this.aim = pad.on ? { x: c.x + pad.ax * 7, z: c.z + pad.az * 7 } : view.ground(mouse.x, mouse.y); this.frozen = this.ended; c.sync(my, this.metas[this.me]); if (this.co || !menu) c.update(dt, this, my, this.aim, this.emit); if (this.host) this.sim(dt);
    Object.assign(my, { x: c.x, z: c.z, a: c.a, vx: c.vx, vz: c.vz }); this.mates.forEach((M, i) => { if (i === this.me) return; const m = M.l.at(undefined, dt); Object.assign(this.players[i], { x: m.x, z: m.z, a: m.a, vx: m.vx, vz: m.vz }); });
    music(this.ended ? 0 : this.boss && this.phase !== 'doors' && this.phase !== 'reward' ? 3 : this.phase === 'fight' || this.phase === 'intro' ? 2 : 1, this.room / 5 | 0); { const k = this.modal || my.down || this.ended ? -2 : this.myDoor(), K = pad.on ? 'Y' : 'F'; this.near = k === -2 ? null : this.nearShop ? [K, '상점 열기'] : k >= 0 ? [K, my.go === k ? '취소' : '들어가기'] : null; } this.hint = this.hints(my); ui.tick(this, c); this.reticle(my, c); view.frame(dt, this);
  }
  // 과녁 커서와 바닥 조준선. 커서는 운영체제가 그려서 게임이 느려도 밀리지 않는다
  reticle(my, c) {
    const A = this.aim, on = !menu && !this.modal && !this.ended && !my.down, mage = c.hero === 'mage', hot = on && this.enemies.some(e => hyp(e.x - A.x, e.z - A.z) < (e.D.r || .6) + .55); setCursor(on ? pad.on ? 'none' : aimCursor(HEROES[c.hero].css, hot) : '');
    if (!on || !(mage || pad.on) || !save.opt.ln) { view.guide = null; return; }
    const a = Math.atan2(A.x - c.x, A.z - c.z), P = HEROES.mage.combo[0].proj, K = SKILLS[my.sk[0]], d = hyp(A.x - c.x, A.z - c.z), R = mage ? .9 + P.spd * P.ttl : 7; let L = .9; for (; L < R; L += .25) { const x = c.x + sin(a) * L, z = c.z + cos(a) * L; if (!this.level.isFloor(x, z) || this.level.solids.some(s => hyp(s.x - x, s.z - z) < s.r * .8)) break; }
    view.guide = { x: c.x, z: c.z, a, L: min(L, R), d, hot, dim: this.enemies.length ? 1 : .45, boom: K?.ring && c.cd.rmb <= 0 && this.enemies.length ? K.ring * (1 + .12 * (c.st.h1 || 0)) : 0, bd: min(L, max(1.5, min(K?.rg || 13, d))) };
  }
  hints(p) { const tip = save.opt.ht ? s => s : () => ''; if (this.ended) return ''; if (this.players.some((q, i) => i !== this.me && q.down && !q.gone)) return '쓰러진 동료 곁에 서 있으면 일으킬 수 있습니다'; if (this.modal) return ''; if (this.phase === 'reward') return '동료가 보상을 고르는 중입니다'; if (this.phase === 'doors') { if (this.type === 'spring' && !p.healed) return tip('샘에 다가가면 체력이 회복됩니다'); if (this.type === 'shop' && !this.nearShop && this.roomT < 12) return tip('탁자 곁에서 <kbd>F</kbd> 를 누르면 상점이 열립니다'); if (this.vote >= 0) { const d = DOORS[this.doors[this.vote]], al = this.players.filter(q => !q.gone && !q.down); return `${d.n}: ${d.d}` + (al.every(q => q.go === this.vote) ? '' : ` · 동료${p.go === this.vote ? '를' : '가'} 기다립니다. ${Math.max(1, Math.ceil(8 - this.doorT))}초 뒤 이동`); } return this.near ? '' : tip((this.doors?.length === 1 ? '문 앞에서 <kbd>F</kbd> 를 누르면 들어갑니다' : '마음에 드는 문 앞에서 <kbd>F</kbd> 를 누르면 들어갑니다')); } if (this.room === 0 && this.roomT < 16) return tip('<kbd>WASD</kbd> 이동 &nbsp; <kbd>왼쪽 클릭</kbd> 공격 &nbsp; <kbd>Space</kbd> 구르기 &nbsp; <b class="foe">붉은색</b>은 모두 적의 공격입니다'); if (this.room < 2 && this.roomT > 16 && this.roomT < 26) return tip('구른 직후의 기본 공격은 피해 +50%. 공격을 구르기로 피하면 Q 가 1.5초 빨리 돌아옵니다'); if (this.room > 1 && this.room < 4 && my1(p) && this.roomT < 12) return tip('Q 에 맞은 적에게 <b class="weak">과녁</b>이 뜨면 기본 공격으로 터뜨리세요. 피해 +80%'); if (this.co && this.room === 0 && this.roomT < 40) return tip('둘이 같은 적을 때리면 협공 피해가 터집니다'); return ''; }
}

const my1 = p => !!p.sk[1]; // Q 기술이 있는가
const CUR = {}; let curNow = null;
function aimCursor(c, hot) { const k = c + hot; return CUR[k] ||= (() => { const m = hot ? '#ff4a38' : c, r = hot ? 11 : 14, L = [[24, 24 - r - 6, 24, 24 - r + 4], [24, 24 + r - 4, 24, 24 + r + 6], [24 - r - 6, 24, 24 - r + 4, 24], [24 + r - 4, 24, 24 + r + 6, 24]].map(q => `M${q[0]} ${q[1]}L${q[2]} ${q[3]}`).join(''), s = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="none" stroke-linecap="round"><g stroke="#120e14" stroke-width="6"><circle cx="24" cy="24" r="${r}"/><path d="${L}"/></g><circle cx="24" cy="24" r="${r}" stroke="${m}" stroke-width="2.6"/><path d="${L}" stroke="#fff" stroke-width="2.6"/><circle cx="24" cy="24" r="4" fill="#120e14"/><circle cx="24" cy="24" r="2.4" fill="#fff"/></svg>`; return `url("data:image/svg+xml,${encodeURIComponent(s)}") 24 24, crosshair`; })(); }
function setCursor(v) { if (v !== curNow) { curNow = v; document.body.style.cursor = v; } }

/* ───────── 야영지 화면 ───────── */
function buildCamp() {
  const g = new THREE.Group(), add = (n, x, z, a = 0, s = 1) => { const m = propMesh(n); m.position.set(x, 0, z); m.rotation.y = a; m.scale.setScalar(s); g.add(m); return m; };
  const gr = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ color: 0x4a3a36 })); gr.receiveShadow = true; g.add(gr);
  for (const [n, x, z, a, s] of [['tree_pine_orange_large', -9, -9, 0, 1.2], ['tree_pine_orange_medium', -4.5, -11, 1, 1.3], ['tree_pine_orange_large', 8, -11, 2, 1.3], ['tree_dead_large', 3.5, -10, .5, 1.3], ['tree_pine_yellow_small', 12.5, -7, 0, 1.6], ['tree_pine_orange_large', 15, -12, 0, 1.4], ['tree_dead_medium', -7, -5.5, 2, 1.3], ['tree_pine_orange_medium', 12, -2.5, 0, 1], ['tree_pine_orange_large', -14, -13, 1, 1.4], ['tree_pine_orange_large', 1, -15, 1, 1.5], ['crypt', 6, -17, -.2, 1.1], ['gravestone', -4.8, -6.4, .3, 1], ['grave_B', 10, -6, -.3, 1], ['post_lantern', 6.6, -4.2, -.4, 1], ['barrel_large', 7.6, -2.6, 0, 1], ['box_large', 8.7, -.9, .4, 1], ['sword_shield', 7.6, .9, 0, .01], ['trunk_large_A', -5, -2.6, .7, 1], ['keg', -5.3, -.5, .9, .8], ['pumpkin_orange_jackolantern', 6.2, -2.3, -.5, .8], ['bench', -1.8, -4.4, .5, 1.2], ['bench', 2.6, -4.7, -.35, 1.2], ['path_A', 1, 3, 0, 1.4], ['path_B', 3, 4, 1, 1.4], ['path_C', -1, 4.6, 2, 1.4], ['fence', -11, -6.5, .3, 1], ['fence_broken', 13.5, -4.5, -.4, 1]]) add(n, x, z, a, s);
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, m = new THREE.Mesh(new THREE.DodecahedronGeometry(.34), new THREE.MeshLambertMaterial({ color: 0x6a6470, flatShading: true })); m.position.set(sin(a) * 1.15, .15, cos(a) * 1.15 - 1.4); m.castShadow = true; g.add(m); } for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.14, .17, 1.7, 7), new THREE.MeshLambertMaterial({ color: 0x5a3a22 })); m.position.set(sin(i * 1.6) * .25, .38, cos(i * 1.6) * .25 - 1.4); m.rotation.set(.95, i * 1.6, 0, 'YXZ'); m.castShadow = true; g.add(m); }
  const gl = glow(0xff8a3a, 6.5, .55); gl.position.set(0, 1.1, -1.4); g.add(gl); const l = view.torch[0]; // 조명 수가 바뀌면 모든 셰이더를 다시 만들어야 해서, 방의 횃불 조명을 빌려 쓴다
  const spots = [[-3.3, -1.1, .9], [-1.5, 1.5, .35], [1.9, 1.7, -.2], [3.7, -.8, -.75]], act = HERO_IDS.map((h, i) => { const a = getActor(HEROES[h].model); a.root.position.set(spots[i][0], 0, spots[i][1]); a.root.rotation.y = spots[i][2]; a.both(h === 'barbarian' ? '2H_Melee_Idle' : i === 3 ? 'Unarmed_Idle' : 'Idle', { ts: .8 + i * .07 }); a.u.uRim.value.set(0xffa060); g.add(a.root); const r = view.mkRing(HEROES[h].color); r.position.y = .06; r.scale.setScalar(1.35); r.visible = false; a.root.add(r); return { h, a, r, s: spots[i], k: 0 }; });
  return { g, act, l, gl, t: 0 };
}
function toCamp() { mode = 'camp'; setCursor(''); view.guide = null; game = null; menu = false; view.stage?.dispose(); view.stage = null; view.fx.clear(); for (const [, v] of view.en) freeActor(v.a); view.en.clear(); for (let i = 0; i < MAXP; i++) view.dropPlayer(i); view.lamp.forEach(l => { l.intensity = 0; }); view.torch.forEach(l => { l.intensity = 0; l.userData.b = 0; }); view.ox.clearRect(0, 0, 9999, 9999); view.setBiome(2); view.sun.intensity = .7; view.scene.background.set(0x141320); view.scene.fog.color.set(0x141320); view.fade = 1; if (!camp) camp = buildCamp(); view.scene.add(camp.g); camp.l.color.set(0xff8c3a); camp.l.position.set(0, 2.1, -.9); camp.l.distance = 24; music(0); ui.camp(S); if (!save.seen.pro && !Q.has('q')) { save.seen.pro = 1; store(); ui.cards(PROLOGUE, () => { }); } }
function campFrame(dt) { const c = camp; c.t += dt; view.fade = max(0, view.fade - dt * 1.6); const w = innerWidth / innerHeight, sh = w > 1.1 ? 2.5 : 0; for (const q of c.act) { const mine = q.h === S.hero, o = S.party.some(r => !r.me && r.hero === q.h), want = mine || o ? 1 : 0; if (want && !q.on) q.a.once('Cheer', 1.5); q.on = want; q.k += (want - q.k) * (1 - Math.exp(-7 * dt)); q.a.root.position.set(q.s[0] * (1 - q.k * .12), 0, q.s[1] + q.k * 1.15); q.r.visible = !!want; q.r.material.color.set(o && !mine ? 0x7af0b8 : HEROES[q.h].color); if (q.a.busy <= 0) q.a.both(q.h === 'barbarian' ? '2H_Melee_Idle' : q.h === 'rogue' ? 'Unarmed_Idle' : 'Idle', { ts: .9 }); q.a.update(dt); } const f = view.fx; view.t += dt; if (Math.random() < dt * 70) f.fire(0, .35, -1.4, 1, 1.15, .7); if (Math.random() < dt * 9) f.add.add((Math.random() - .5) * .6, 1, -1.4, (Math.random() - .5) * 1.2, 2 + Math.random() * 2, (Math.random() - .5), 2.2, .06, .02, 3, 1.3, .3, 1, 1, -.4, .2); c.l.intensity = 125 + sin(c.t * 11) * 10 + sin(c.t * 27) * 7; f.update(dt); view.camera(dt, { cine: { p: [-sh * .5 + sin(c.t * .15) * .35, 5.2, 14.6 + (w < 1.1 ? 5 : 0)], l: [sh ? -2 : 0, .2, -1], f: 34 } }); view.render(dt); }

/* ───────── 방 만들기와 연결 ───────── */
const code = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[(Math.random() * 23) | 0]).join('');
const recamp = () => { if (mode === 'camp') ui.camp(S); };
// 자리표 [표, 이름, 영웅]. 순서가 곧 자리 번호이고 0번이 방장이다
const roster = () => game?.host && game.co ? game.heroes.map((h, i) => [i ? game.mates[i].u : S.u, game.nicks[i], h]) : [[S.u, S.nick, S.hero], ...S.guests.map(g => [g.u, g.nick, g.hero])];
function hello() { if (S.lobby) net?.send(S.lobby.host ? { hs: 1, ro: roster(), ht: S.heat } : { n: S.nick, h: S.hero, m: save.meta, u: S.u }); }
function err(m) { S.err = m; ui.net(S); setTimeout(() => { if (S.err === m) { S.err = ''; if (mode === 'camp' && !S.lobby) ui.net(S); } }, m.length > 40 ? 15000 : 5000); }
const H = {
  hero(h) { S.hero = save.hero = h; store(); hello(); recamp(); }, heat(d) { save.heat = max(0, min(S.maxHeat, S.heat + d)); store(); hello(); recamp(); }, nick(n) { S.nick = save.nick = n.slice(0, 10); store(); }, buy(k) { const l = save.meta[k] || 0, c = META[k].cost[l]; if (c == null || save.ember < c) return; save.ember -= c; save.meta[k] = l + 1; store(); play('pick'); hello(); }, recamp,
  kitOf() { const h = game ? game.ctl.hero : save.hero; return [h, kits[h]]; },
  hitKit(n) { const [h] = this.kitOf(); save.kits[h] = kits[h] = n; store(); [['swing', 0], ['hit', 90], ['swing', 380], ['hit', 470], ['swing2', 780], ['crit', 930]].forEach(([q, t]) => setTimeout(() => play(toned(h, q), 1, 0), t)); },
  opt(k, v) { save.opt[k] = v; store(); setVol(save.opt.m, save.opt.b); if (k === 'gq') { save.opt.at = 1; store(); gov.set(); } view.shakeOn = save.opt.sh; view.setMarks(save.opt.tl); if (!save.opt.st) ui.hush(); }, closed() { menu = false; },
  solo() { initAudio(); start({ host: true, me: 0, seed: +Q.get('seed') || runSeed(), room: +Q.get('room') || 0, players: [{ hero: S.hero, nick: S.nick, meta: save.meta }] }); },
  async host() { if (!net) return; initAudio(); S.err = '방을 만드는 중입니다'; ui.net(S); for (let i = 0; i < 3; i++) { const c = code(); try { await net.hostRoom(c, S.nick); S.err = ''; S.lobby = { code: c, host: true }; S.guests = []; hello(); return recamp(); } catch { } } err(net?.kind === 'p2p' ? '방을 만들지 못했습니다. 방을 찾아 주는 서버에 연결되지 않습니다. 인터넷 연결을 확인해 주세요.' : '방을 만들지 못했습니다. 잠시 뒤 다시 해 주세요.'); },
  async join(c) { if (!net) return; initAudio(); c = String(c).trim().toUpperCase(); if (!/^[A-Z0-9]{3,8}$/.test(c)) return err('방 코드를 확인해 주세요.'); S.err = '방에 연결하는 중입니다'; ui.net(S); try { await net.joinRoom(c); S.err = ''; enterAs(c); const L = S.lobby; setTimeout(() => { if (S.lobby === L && !S.host && mode === 'camp') { H.leave(); err('그 코드의 방을 찾지 못했습니다.'); } }, 7000); } catch (e) { err(net?.kind === 'p2p' ? (e.type === 'peer-unavailable' ? `그 코드의 방이 없습니다. 코드가 맞는지, 방장 화면에도 버전 ${VER}이 보이는지 확인해 주세요.` : e.type === 'direct' ? '방은 찾았지만 두 컴퓨터를 잇지 못했습니다. 방화벽이나 공유기가 막았을 수 있습니다. 방장을 서로 바꿔서 해 보세요.' : '방을 찾아 주는 서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 해 주세요.') : '그 방에 들어갈 수 없습니다. 코드가 다르거나 가득 찼습니다.'); } },
  leave() { net?.leave(); S.lobby = null; S.guests = []; S.host = null; S.roster = []; recamp(); }, start() { if (!S.guests.length || !S.lobby?.host) return; net.closeLobby(); S.sid = runSeed(); start({ host: true, me: 0, seed: S.sid, room: +Q.get('room') || 0, players: [{ hero: S.hero, nick: S.nick || '방장', meta: save.meta }, ...S.guests.map((g, i) => ({ u: g.u, hero: g.hero, nick: g.nick || '손님 ' + (i + 1), meta: g.meta }))] }); S.guests.forEach((g, i) => { g.slot = i + 1; }); },
  choose: k => game?.choose(k), reroll: () => game?.reroll(), shut: () => { if (game) game.shopOff = true; }, quit() { $('.veil')?.remove(); const em = bank(); if (game?.co) H.leave(); toCamp(); if (em) ui.toast(`원정을 접었습니다. 잿불 +${em}`, 4000); }, back() { toCamp(); if (S.lobby) hello(); },
};
function start(o) { ui.uncards(); ui.hush(); camp?.g.removeFromParent(); if (camp) camp.l.distance = 17; mode = 'game'; menu = false; buf = null; mouse.l = false; view.sun.intensity = 1.5; game = new Game(o); if (o.host) push(); }
// 방장: i 번 자리의 동료가 떠났다. 자리와 축복은 남겨 두어 다시 들어오면 이어서 한다
function drop(i) { const p = game?.w?.players[i]; if (!p || p.gone) return; p.gone = true; p.offer = null; S.guests = S.guests.filter(g => g.slot !== i); ui.toast(`${game.nicks[i] || '동료'} 님의 연결이 끊겼습니다${game.w.co ? '' : '. 혼자 계속합니다'}`, 4000); }
function lost() { const g = game; if (!g) return; if (g.host) for (let i = 1; i < g.players.length; i++) drop(i); else rejoin(); }
function enterAs(code) { S.lobby = { code, host: false, at: performance.now() }; S.host = null; S.roster = []; S.rkey = ''; hello(); recamp(); }
// 손님: 끊기면 같은 방에 스스로 다시 들어가 본다. 끝내 안 되면 그때까지의 잿불을 준다
async function rejoin() {
  const code = S.lobby?.code, em = game.ended ? 0 : emberGain(num(game.em), save.meta); game.ended = true; H.leave(); toCamp(); const idle = () => mode === 'camp' && !S.lobby, wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; code && i < 4 && idle(); i++) { S.err = `연결이 끊겨 다시 접속하는 중입니다 (${i + 1}/4)`; ui.net(S);
    try { if (!net) wire(await openNet()); if (net && idle()) { await net.joinRoom(code); if (mode === 'game') return; enterAs(code); const L = S.lobby; for (let k = 0; k < 40 && S.lobby === L && mode === 'camp' && !S.host; k++) await wait(100); if (mode === 'game' || (S.lobby === L && S.host)) { S.err = ''; return; } if (S.lobby === L) H.leave(); } } catch { }
    if (mode === 'camp') await wait(1200 + i * 800); }
  if (mode !== 'camp' || S.lobby) { S.err = ''; return; } if (em > 0) { save.ember += em; store(); recamp(); } err('방장과 연결이 끊겼습니다.' + (em ? ` 잿불 +${em}` : ''));
}
const cleanMeta = m => { const o = {}; for (const k in META) { const v = m?.[k] | 0; if (v > 0) o[k] = min(v, META[k].max); } return o; };
// 손님이 방장의 판에 들어간다. 도중에 다시 들어오면 떠날 때의 영웅을 이어서 한다
function joinRun(d, me) { start({ host: false, me, players: S.roster.map((r, i) => ({ hero: r.hero, nick: i === me ? S.nick || r.nick : r.nick || '동료', meta: i === me ? save.meta : {} })) }); game.fromHost(d); }
// 끝까지 가지 못한 판도 지나온 만큼 잿불을 준다
function bank() { const g = game; if (!g || g.ended) return 0; const em = emberGain(g.host ? g.w.embers() : num(g.em), save.meta); g.ended = true; if (em > 0) { save.ember += em; store(); } return em; }
// 방장이 손님의 소식을 받는다. 표(u)로 사람을 알아보고, 판 도중이면 비어 있는 자리로 돌려보낸다
function fromGuest(id, d) {
  const u = String(d.u || id).slice(0, 12), now = performance.now(), run = mode === 'game' && game?.host && game.co; let g = S.guests.find(g => g.u === u);
  if (!g) { let slot = 0; if (run) { const free = i => i > 0 && game.w.players[i].gone; slot = game.mates.findIndex((m, i) => free(i) && m.u === u); if (slot < 0) slot = game.players.findIndex((p, i) => free(i)); if (slot < 0) return; game.mates[slot].u = u; } else if (S.guests.length >= MAXP - 1) return; S.guests.push(g = { u, slot }); }
  g.id = id; g.at = now; if (d.m) g.meta = cleanMeta(d.m); const nick = String(d.n || '').slice(0, 10), hero = HEROES[d.h] ? d.h : 'knight', key = nick + '|' + hero;
  if (g.key !== key) { g.key = key; g.nick = nick; g.hero = hero; hello(); recamp(); }
  if (run && g.slot && d.a) game.fromGuest(g.slot, d);
}
function fromHost(id, d) {
  const now = performance.now(); if (S.host && S.host.id !== id && S.host.at > now - 6000) return; if (!Array.isArray(d.ro)) return;
  const ro = d.ro.slice(0, MAXP).map(r => ({ u: String(r?.[0]), nick: String(r?.[1] || '').slice(0, 10), hero: HEROES[r?.[2]] ? r[2] : 'knight' })), me = ro.findIndex(r => r.u === S.u), key = JSON.stringify(ro); S.host = { id, at: now }; if (me >= 0) S.lobby.at = now; if (S.ht !== (d.ht | 0)) { S.ht = max(0, min(HEAT.max, d.ht | 0)); S.rkey = ''; }
  if (me < 0 && mode === 'camp' && now - S.lobby.at > 5000) { H.leave(); return err(d.w ? '이미 출발한 방입니다. 원정이 끝난 뒤 다시 들어와 주세요.' : '방이 가득 찼습니다. 최대 네 명까지 함께할 수 있습니다.'); }
  if (key !== S.rkey) { S.rkey = key; S.roster = ro; if (!d.w) recamp(); }
  if (!d.w || me < 0) return; const live = d.w.ph !== 'over' && d.w.ph !== 'win';
  if (mode === 'game' && game) { if (game.sid && d.w.sid !== game.sid) { if (game.ended && live) { toCamp(); joinRun(d, me); } } else game.fromHost(d); } else if (mode === 'camp' && live) joinRun(d, me);
}
function wire(n) {
  net = n; S.net = n || false; if (!n) return ui.net(S); n.onLobby = l => { S.lobbies = l; if (mode === 'camp' && !S.lobby) ui.net(S); };
  n.onMsg = (id, d) => { if (!d || typeof d !== 'object' || !S.lobby) return; if (S.lobby.host) { if (!d.hs) fromGuest(id, d); } else if (d.hs) fromHost(id, d); };
  n.onLeave = id => { if (S.lobby?.host) { const g = S.guests.find(g => g.id === id); if (!g) return; if (mode === 'game' && game?.co && !game.ended && g.slot) return drop(g.slot); S.guests = S.guests.filter(q => q !== g); hello(); recamp(); return; }
    if (S.host ? S.host.id !== id : n.kind !== 'p2p') return; if (mode === 'game' && game?.co && !game.ended) { S.host = null; return lost(); } const seen = S.host; S.host = null; if (S.lobby && mode === 'camp') { H.leave(); err(seen ? '방장이 방을 닫았습니다.' : '그 방에 들어갈 수 없습니다. 가득 찼거나 닫힌 방입니다.'); } };
  n.onState = (s, c) => { if (s === 'lost') { console.warn('net lost', c); net = null; S.net = false; if (mode === 'game' && game?.co) lost(); S.lobby = null; S.guests = []; S.host = null; recamp(); } }; ui.net(S);
}
let pt = 0; function push() { if (!net || !S.lobby) return; const n = performance.now(); if (mode === 'game' && game?.co) { if (n - pt < 48) return; game.pk = min(.3, (n - pt) / 1000); pt = n; net.send(game.packet()); } else if (n - pt > 1000) { pt = n; hello(); if (mode === 'camp') { if (S.lobby.host) { const k = S.guests.length; S.guests = S.guests.filter(g => n - g.at < 12000); if (S.guests.length !== k) recamp(); } else if (S.host && n - S.host.at > 12000) { H.leave(); err('방장과 연결이 끊겼습니다.'); } } } }

/* ───────── 시작 ───────── */
let lt = performance.now(); function step(n, draw) { let dt = (n - lt) / 1000; if (dt <= 0) return; lt = n; dt = min(dt, draw ? .1 : .35); readPad(); if (mode === 'game' && game) { if (draw) game.frame(dt); else if (game.host && game.co) game.sim(dt); } else if (mode === 'camp' && draw) campFrame(dt); push(); }
// 그래픽 자동 조절: 1초 동안의 프레임 간격이 계속 길면 한 단계 낮춘다
const gov = { d: [], bad: 0, wait: 0, calm: 0, up: false, stuck: false, soft: false, el: null, gpu: '',
  init() { try { const g = view.r.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); this.gpu = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); this.soft = /swiftshader|llvmpipe|basic render|software/i.test(this.gpu); } catch { }
    if (this.soft && !Q.has('q')) setTimeout(() => ui.toast(location.protocol === 'app:' ? '그래픽카드를 쓰지 못해 느립니다. 그래픽 드라이버를 업데이트해 주세요' : '그래픽 가속이 꺼져 있어 느립니다. 브라우저 설정에서 그래픽 가속을 켜 주세요', 9000), 1500);
    addEventListener('keydown', e => { if (e.code === 'F3') { e.preventDefault(); if (this.el) { this.el.remove(); this.el = null; } else { this.el = document.createElement('div'); this.el.className = 'fps'; document.body.append(this.el); } } }); view.cv.addEventListener('webglcontextrestored', () => { if (save.opt.gq === 3) this.down(1); }); },
  set() { const q = save.opt.gq; this.d = []; this.bad = 0; this.wait = 2; view.setTier(q === 3 ? (this.soft ? TIERS.length - 1 : save.opt.at | 0) : [4, 2, 0][q] ?? 1); },
  down(n) { const t = min(TIERS.length - 1, view.tier + n); if (t === view.tier) return; save.opt.at = t; store(); view.setTier(t); this.wait = 1.5; this.bad = 0; if (this.up) { this.stuck = true; this.up = false; } this.calm = 0; },
  // 잠깐 느렸던 탓에 화질이 계속 낮게 남지 않도록, 방을 옮길 때 한 단계 올려 본다. 올렸다가 다시 느려지면 이번에는 더 시도하지 않는다
  room() { if (save.opt.gq !== 3 || this.soft || this.stuck) return; this.up = false; if (view.tier > 1 && ++this.calm >= 3) { this.calm = 0; this.up = true; save.opt.at = view.tier - 1; store(); view.setTier(view.tier - 1); this.wait = 2; this.bad = 0; } },
  tick(dt) { if (dt > 1 || document.hidden) { this.d = []; return; } this.wait -= dt; this.d.push(dt); let s = 0; for (const v of this.d) s += v; if (s < 1) return; const a = this.d.sort((x, y) => x - y), m = a[a.length >> 1], f = a.length / s; this.d = []; if (this.el) this.el.textContent = `${f.toFixed(0)} FPS · 최장 ${(a[a.length - 1] * 1000).toFixed(0)}ms · 단계 ${view.tier} · ${view.cv.width}×${view.cv.height} · ${this.gpu}`;
    if (save.opt.gq !== 3 || this.wait > 0) return; if (m > .0205) { if (++this.bad >= 2 || m > .045) this.down(m > .045 ? 2 : 1); } else this.bad = 0; } };
let failed = 0, ln = 0; function loop(n) { requestAnimationFrame(loop); if (ln) gov.tick((n - ln) / 1000); ln = n; if (window.__stop) return; try { step(n, true); failed = 0; } catch (e) { console.error(e); if (++failed === 30) ui?.toast('화면 오류가 났습니다: ' + e.message, 8000); } }
(async () => {
  try { view = new View($('#c'), $('#o')); } catch (e) { $('#load p').textContent = '이 브라우저에서 3D(WebGL)를 켤 수 없습니다. 그래픽 가속을 켜거나 크롬에서 열어 주세요.'; console.error(e); return; }
  ui = new UI(H); try { await Promise.all([loadAssets(p => { $('#load i').style.width = p * 100 + '%'; }), Promise.race([document.fonts.load('20px "Do Hyeon"', '가'), new Promise(r => setTimeout(r, 3000))]).catch(() => { })]); } catch (e) { $('#load p').textContent = '모델을 불러오지 못했습니다. 새로고침해 주세요. (' + e.message + ')'; console.error(e); return; }
  setVol(save.opt.m, save.opt.b); save.kits ||= save.opt.kt > 1 ? { barbarian: save.opt.kt, rogue: save.opt.kt } : {}; Object.assign(kits, save.kits); view.shakeOn = save.opt.sh; view.setMarks(save.opt.tl); if (Q.has('q')) save.opt.gq = +Q.get('q'); gov.init(); gov.set(); $('#load p').textContent = '전투 준비 중'; await new Promise(r => setTimeout(r, 30)); view.prewarm(b => b < 3 ? makeLevel(7 + b, b, 'boon', 1, b === 1) : makeLevel(10, 0, 'spring')); toCamp(); $('#load').style.opacity = 0; setTimeout(() => $('#load')?.remove(), 600); requestAnimationFrame(loop);
  // 탭이 가려져도 방장이면 전투를 계속 돌린다
  try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); w.onmessage = () => { if (document.hidden) try { step(performance.now(), false); } catch (e) { console.error(e); } }; } catch { setInterval(() => { if (document.hidden) step(performance.now(), false); }, 100); }
  window.__g = { get game() { return game; }, view, S, H, mouse, keys, press, step }; wire(await openNet().catch(e => { console.warn(e); return null; }));
})();

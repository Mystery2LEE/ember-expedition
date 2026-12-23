// 방장 → 손님으로 보내는 전투 상태를 4KB 안에 담는다
import { ENEMIES, ENEMY_LIST } from './data.js';
import { hyp } from './sim.js';
import { SKILLS, SKILL_MAX } from './skills.js';
const AB = []; for (let c = 35; c < 127; c++) if (c !== 92 && c !== 60 && c !== 38 && c !== 39) AB.push(String.fromCharCode(c)); // JSON·HTML 에서 안전한 글자만
const N = AB.length, IX = {}; AB.forEach((c, i) => IX[c] = i);
const e1 = v => AB[Math.max(0, Math.min(N - 1, v | 0))], e2 = v => { v = Math.max(0, Math.min(N * N - 1, Math.round(v))); return AB[(v / N) | 0] + AB[v % N]; };
const d1 = (s, i) => IX[s[i]] ?? 0, d2 = (s, i) => d1(s, i) * N + d1(s, i + 1);
const EL = 14;
export function encEnemies(E) { let s = ''; for (const e of E) s += e2(e.id % (N * N)) + e1(e.D.i) + e2((e.x + 38) * 100) + e2((e.z + 38) * 100) + e1(((e.a % 6.2832 + 6.2832) % 6.2832) / 6.2832 * N) + e2(e.hp / e.max * (N * N - 1)) + e1(e.an) + e1(e.aq) + e1(flags(e)) + e1(e.af + (e.em || 0) * 4); return s; }
export const flags = e => (e.burn ? 1 : 0) | (e.chl > 0 ? 2 : 0) | (e.frz > 0 ? 4 : 0) | (e.st === 'spawn' ? 8 : 0) | (e.mk > 0 ? 16 : 0) | (e.tired > 0 ? 32 : 0);
export function decEnemies(s) { const o = []; if (typeof s !== 'string') return o; for (let i = 0; i + EL <= s.length && o.length < 60; i += EL) { const t = ENEMY_LIST[d1(s, i + 2)] || 'minion'; o.push({ id: d2(s, i), t, D: ENEMIES[t], x: d2(s, i + 3) / 100 - 38, z: d2(s, i + 5) / 100 - 38, a: d1(s, i + 7) / N * 6.2832, hp: d2(s, i + 8) / (N * N - 1), max: 1, an: d1(s, i + 10), aq: d1(s, i + 11), fl: d1(s, i + 12), af: d1(s, i + 13) & 3, em: d1(s, i + 13) >> 2 }); } return o; }

const boonsStr = b => Object.entries(b).map(([k, l]) => k + l).join(''); const boonsObj = s => { const o = {}; for (let i = 0; i + 3 <= (s || '').length; i += 3) o[s.slice(i, i + 2)] = +s[i + 2] || 0; return o; };
const off = l => l && l.map(o => [o.id, o.l, o.r, o.c || 0, o.sold || 0]), doff = l => Array.isArray(l) ? l.slice(0, 5).map(a => ({ id: String(a[0]), l: +a[1], r: +a[2], c: +a[3], sold: +a[4] })) : null;
const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000;

export class EventRing { // 놓친 메시지가 있어도 다시 보내 채운다
  constructor() { this.l = []; this.seq = 0; }
  push(ev) { this.l.push({ s: ++this.seq, ev, t: 0, n: 0 }); }
  take(dt, budget = 1900) { this.l = this.l.filter(e => (e.t += dt) < .9 && e.n < 7); const c = [...this.l].sort((a, b) => a.n - b.n || a.s - b.s), out = []; let sz = 0; for (const e of c) { const k = JSON.stringify(e.ev).length + 7; if (sz + k > budget) { if (e.ev[0] === 'd') continue; break; } sz += k; e.n++; out.push([e.s, ...e.ev]); } return out.sort((a, b) => a[0] - b[0]); }
}
// room 연결은 한 번에 4KB 까지다. extra: 이 묶음 말고 함께 보내는 글자 수
export function encWorld(w, ring, dt, extra = 0) {
  const o = { r: w.room, ty: w.type, rs: w.rs, b: w.biome, ph: w.phase, tm: r3(w.time), e: encEnemies(w.enemies), dr: w.doors, v: [w.vote, r1(w.doorT), w.players.map(p => p.go)], wv: [w.wave, w.waves.length], sid: w.seed, sz: w.size, ht: w.heat,
    p: w.players.map(p => [Math.ceil(p.hp), p.st.maxhp, Math.round(p.sh), p.down ? 1 : 0, r3(p.rev), r3(p.ult), p.gold, p.kills, boonsStr(p.boons), off(p.offer), off(p.shop), p.rr, r1(p.rage), r1(p.spin), r1(p.storm), Math.round(p.dealt), p.downs, p.gone ? 1 : 0, r1(p.grace), p.healed ? 1 : 0, p.sk.map((s, n) => s ? s + p.sl[n] : '000').join(''), p.okind]) };
  o.em = w.embers(); o.du = w.stats.duo; const left = 3700 - extra - JSON.stringify(o).length; o.E = ring.take(dt, Math.max(260, Math.min(2100, left))); return o;
}
export function decPlayer(a, base) { return Object.assign(base, { hp: +a[0], maxhp: +a[1], sh: +a[2], down: !!a[3], rev: +a[4], ult: +a[5], gold: +a[6], kills: +a[7], boons: boonsObj(a[8]), offer: doff(a[9]), shop: doff(a[10]), rr: +a[11], rage: +a[12], spin: +a[13], storm: +a[14], dealt: +a[15], downs: +a[16], gone: !!a[17], grace: +a[18], healed: !!a[19], ...skOf(a[20]), okind: String(a[21] || '') }); }
function skOf(s) { const sk = ['', '', ''], sl = [0, 0, 0]; for (let n = 0; n < 3; n++) { const id = String(s || '').slice(n * 3, n * 3 + 2); if (SKILLS[id]) { sk[n] = id; sl[n] = Math.max(1, Math.min(SKILL_MAX, +s[n * 3 + 2] || 1)); } } return { sk, sl }; }

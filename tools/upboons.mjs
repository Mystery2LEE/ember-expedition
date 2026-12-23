// 기술 전용 축복 44개: 단계마다 오류가 없는지, 피해·회복·보호막이 얼마나 느는지
const { World } = await import('/home/user/game/src/sim.js'), { SKILLS } = await import('/home/user/game/src/skills.js'), { boonText } = await import('/home/user/game/src/data.js');
const one = (id, v, seed) => {
  const S = SKILLS[id], w = new World({ seed, startRoom: 7, players: [{ hero: S.h, meta: {} }] }), p = w.players[0]; for (let t = 0; t < 1.5; t += .03) w.update(.03);
  w.waves = []; w.q = []; w.enemies = []; p.x = p.z = 0; for (let k = 0; k < 8; k++) w.spawn('warrior', Math.sin(k) * 2.5, -3 - (k % 4) * 1.6); for (const e of w.enemies) { e.hp = e.max = 1e5; e.st = 'chase'; e.dmg = 0; e.stun = 99; }
  p.sk[S.s] = id; p.sl[S.s] = 1; p.ult = 1; if (v) w.give(p, { id: 's' + S.s, l: v }); p.st.crit = 0; p.st.maxhp = 500; p.hp = 250; w.level.isFloor = () => true; w.level.solids = []; w.level.breaks = []; const d0 = p.dealt; w.events = [];
  w.act(0, { k: S.s + 1, s: 0, a: Math.PI, x: 0, z: 0, tx: 0, tz: -5, rm: w.room }); let rage = 0, hp = 0; for (let t = 0; t < 10; t += .03) { const h = p.hp; w.update(.03); hp += Math.max(0, p.hp - h); rage = Math.max(rage, p.rage); p.hp = Math.max(p.hp, 50); }
  for (const e of w.events) for (const q of e) if (typeof q === 'number' && !isFinite(q)) throw id + JSON.stringify(e);
  return [(p.dealt - d0) / p.st.atk, hp, p.sh, rage];
};
const avg = (id, v) => { const r = [3, 5, 8].map(s => one(id, v, s)); return r[0].map((_, i) => r.reduce((a, q) => a + q[i], 0) / 3); };
for (const id in SKILLS) { const R = [0, 1, 2, 3].map(v => avg(id, v)), f = R[0], g = R[3], S = SKILLS[id]; for (const l of [1, 2, 3]) { const t = boonText('s' + S.s, l, S.h, ['', '', ''].map((_, n) => n === S.s ? id : '')); if (!t.n || /undefined|NaN/.test(t.d)) throw id + t.d; }
  console.log(id, S.n, '|', S.up[0], '| 피해', R.map(r => r[0].toFixed(1)).join(' '), `(+${((g[0] / f[0] - 1) * 100).toFixed(0)}%)`, g[1] - f[1] > 3 ? `회복 ${f[1].toFixed(0)}→${g[1].toFixed(0)}` : '', g[2] !== f[2] ? `막 ${f[2].toFixed(0)}→${g[2].toFixed(0)}` : '', g[3] !== f[3] ? `광폭 ${f[3].toFixed(1)}→${g[3].toFixed(1)}` : ''); }

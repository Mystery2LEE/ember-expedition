// 영웅마다 기본 공격의 이론 화력과, 봇이 실제로 낸 피해 중 기본 공격의 비중. node basic.mjs [화로단계] [판수]
import { World } from '../src/sim.js'; import { HEROES } from '../src/data.js'; import { run, metaAt } from './simbot.mjs';
const share = {}; const h0 = World.prototype.hit; World.prototype.hit = function (e, d, pi, o = {}) { const p = this.players[pi], a = p.dealt; h0.call(this, e, d, pi, o); const v = p.dealt - a, S = share[p.hero] ??= { b: 0, t: 0 }; S.t += v; if (o.b) S.b += v; };
for (const h of Object.keys(HEROES)) { const H = HEROES[h], T = H.combo.reduce((a, c) => a + c.dur, 0), M = H.combo.reduce((a, c) => a + c.mul, 0); const R = []; for (let s = 1; s <= (+process.argv[3] || 6); s++) R.push(run([h], s * 99, .95, metaAt(+process.argv[2] || 0)));
  console.log(H.name, '콤보', T.toFixed(2) + '초', '초당', ((M + (h === 'mage' ? .6 : 0)) * H.atk / T).toFixed(0), '| 기본 공격 비중', (100 * share[h].b / share[h].t).toFixed(0) + '%', '| 방', R.map(r => r.res === 'win' ? 'W' : r.room).join(',')); }

// 단계가 오를 때: 체력바 표시, 예고, 충격파. node phase.mjs → /tmp/P-phaseN.png 와 충격파 피해 시각
import { pair } from './pair.mjs';
const { b, a } = await pair(8123, '', 1);
try {
  await a.evaluate(() => { __g.S.save.opt.st = 0; __g.H.solo(); }); await a.waitForFunction(() => __g.game);
  await a.evaluate(() => { const g = __g.game, w = g.w; w.room = 3; w.nextRoom('boss'); w.players[0].st.maxhp = w.players[0].hp = 9e4; }); await a.waitForTimeout(3500);
  const shot = async n => { await a.evaluate(() => { delete __g.view.post.render; }); await a.waitForTimeout(120); await a.screenshot({ path: `/tmp/P-phase${n}.png` }); await a.evaluate(() => { __g.view.post.render = () => { }; }); };
  await a.evaluate(() => { const g = __g.game, w = g.w, e = w.boss; w.phase = 'fight'; e.st = 'chase'; e.cd = 99; e.hp = e.max * .69; g.ctl.x = e.x; g.ctl.z = e.z + 4.5; }); await a.waitForTimeout(300); await shot(0);
  await a.evaluate(() => { const w = __g.game.w, e = w.boss, p = w.players[0]; e.hp = e.max * .64; window.__t = []; const h = w.hurt.bind(w); const t0 = performance.now(); w.hurt = (p, d, s) => { __t.push([Math.round(performance.now() - t0), Math.round(d)]); return h(p, d, s); }; }); await a.waitForTimeout(700); await shot(1); await a.waitForTimeout(500); await shot(2);
  console.log(await a.evaluate(() => [__t, document.querySelector('.boss small').textContent, __g.game.w.boss.t]));
} catch (e) { console.log(String(e).slice(0, 500)); } console.log(a.errs.slice(0, 5)); await b.close();

// 떠 있는 빛과 헷갈리는 장식 찾기. node lamps.mjs 이름 구역 → /tmp/L-이름-구역.png (전투방 셋, 상점, 샘을 위에서 넓게)
import { pair } from './pair.mjs';
const tag = process.argv[2], z = +process.argv[3], { b, a } = await pair(8123, '', 1);
try {
  await a.setViewportSize({ width: 1400, height: 800 }); await a.evaluate(() => { __g.S.save.opt.st = 0; __g.H.hero('knight'); __g.H.solo(); }); await a.waitForFunction(() => __g.game);
  await a.addStyleTag({ content: '.hud,.hint,.boons,.stats{opacity:.0!important}' });
  let n = 0; for (const [r, t] of [[1, 'boon'], [2, 'gold'], [1, 'shop'], [2, 'spring']]) {
    await a.evaluate(([r, t]) => { __g.view.post.render = () => { }; const w = __g.game.w; w.players[0].st.maxhp = w.players[0].hp = 9e3; w.room = r - 1; w.nextRoom(t); w.waves = []; w.wave = 0; w.enemies = []; w.q = []; w.phase = 'x'; }, [z * 5 + r, t]);
    await a.waitForTimeout(900); await a.evaluate(() => { const g = __g.game; g.ctl.x = 0; g.ctl.z = 0; }); await a.waitForTimeout(2300);
    await a.evaluate(() => { delete __g.view.post.render; }); await a.waitForTimeout(700); await a.screenshot({ path: `/tmp/L-${tag}-${z}-${n++}.png` });
  }
} catch (e) { console.log(String(e).slice(0, 500)); } console.log(z, a.errs.slice(0, 5)); await b.close();

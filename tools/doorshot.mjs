// 문 모습. node doorshot.mjs 이름 → /tmp/D-이름-N.png (일반 문 둘, 구역마다 보스 문)
import { pair } from './pair.mjs';
const tag = process.argv[2] || 'x', only = process.argv[3], { b, a } = await pair(8123, '', 1);
try {
  await a.setViewportSize({ width: 1200, height: 700 }); await a.evaluate(() => { __g.S.save.opt.st = 0; __g.H.hero('knight'); __g.H.solo(); }); await a.waitForFunction(() => __g.game);
  const L = only ? [[+only, 0]] : [[0, 1], [3, 0], [8, 0], [13, 0], [18, 0], [23, 0]];
  for (const [room, two] of L) {
    await a.evaluate(([r, two, seed]) => { __g.view.post.render = () => { }; const w = __g.game.w; w.players[0].st.maxhp = w.players[0].hp = 9e3; w.room = r - 1; if (seed) w.seed = __g.game.sid = seed; w.nextRoom('boon'); w.waves = []; w.wave = 0; w.enemies = []; w.phase = 'doors'; w.openDoors(); if (two) w.doors = ['skill', 'shop']; }, [room, two, +process.argv[4] || 0]);
    await a.waitForTimeout(700); await a.evaluate(two => { const g = __g.game, d = g.level.doors; g.ctl.x = two ? (d[0].x + d[1].x) / 2 : d[0].x; g.ctl.z = d[0].z + 6; }, two); await a.waitForTimeout(2600);
    await a.evaluate(() => { delete __g.view.post.render; }); await a.waitForTimeout(700); await a.screenshot({ path: `/tmp/D-${tag}-${room}.png` });
  }
} catch (e) { console.log(String(e).slice(0, 500)); } console.log(a.errs.slice(0, 5)); await b.close();

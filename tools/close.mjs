// 가까이서 본 적과 소품. node close.mjs 이름 구역 → /tmp/C-이름-구역-N.png (0 적들, 1 상점, 2 이후 장식)
import { pair } from './pair.mjs';
const tag = process.argv[2], z = +process.argv[3], { b, a } = await pair(8123, '', 1);
const shot = async n => { await a.evaluate(() => { delete __g.view.post.render; }); await a.waitForTimeout(600); await a.screenshot({ path: `/tmp/C-${tag}-${z}-${n}.png` }); await a.evaluate(() => { __g.view.post.render = () => { }; }); };
const go = (r, t) => a.evaluate(([r, t]) => { __g.view.post.render = () => { }; const w = __g.game.w; w.players[0].st.maxhp = w.players[0].hp = 9e3; w.room = r - 1; w.nextRoom(t); w.waves = []; w.wave = 0; w.enemies = []; w.q = []; w.phase = 'x'; }, [z * 5 + r, t]);
try {
  await a.setViewportSize({ width: 1100, height: 640 }); await a.evaluate(() => { __g.S.save.opt.st = 0; __g.H.hero('knight'); __g.H.solo(); }); await a.waitForFunction(() => __g.game); await a.addStyleTag({ content: 'body>*:not(canvas):not(:has(canvas)){opacity:0!important}.veil,.shop,.offer{display:none!important}' });
  await go(1, 'boon'); await a.waitForTimeout(500);
  console.log(z, await a.evaluate(() => { const w = __g.game.w, g = __g.game; g.ctl.x = 0; g.ctl.z = 3; const s = w.spawn.toString().slice(0, 160); window.__s = s; return s; }));
  await a.evaluate(z => { const w = __g.game.w; w.phase = 'fight'; w.spawnLock = 99; w.waves = [[]]; const T = [['minion', 'warrior', 'archer'], ['mage', 'bomber', 'archer', 'warrior'], ['stalker', 'mage', 'bomber'], ['hexer', 'stalker', 'mage'], ['cinder', 'hexer', 'bomber']][z]; T.forEach((t, i) => { const e = w.spawn(t, (i - (T.length - 1) / 2) * 3.2, -1.5); }); w.stepEnemy = () => { }; }, z); await a.waitForTimeout(1500); await shot(0);
  await go(2, 'shop'); await a.waitForTimeout(700); await a.evaluate(() => { __g.game.ctl.x = 0; __g.game.ctl.z = 3.5; }); await a.waitForTimeout(1500); await shot(1);
} catch (e) { console.log(String(e).slice(0, 500)); } console.log(z, a.errs.slice(0, 5)); await b.close();

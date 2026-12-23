// 전용 축복 화면과 멀티: 고르는 창, 왼쪽 목록, 교체 안내, 손님이 고르기, 적 탄환, 한 개짜리 문을 둘이 지나기
import { pair, lobby } from './pair.mjs';
const { b, a, g } = await pair();
const ok = (n, v, ...x) => console.log(v ? '통과' : '실패', n, ...x);
const shot = async (p, n) => { await p.evaluate(() => { delete __g.view.post.render; }); await p.waitForTimeout(500); await p.screenshot({ path: `/tmp/U-${n}.png` }); await p.evaluate(() => { __g.view.post.render = () => { }; }); };
try {
  await a.setViewportSize({ width: 1200, height: 700 }); await lobby(a, g); await a.evaluate(() => __g.H.hero('mage')); await g.evaluate(() => { __g.H.hero('rogue'); __g.S.save.opt.st = 0; }); await a.evaluate(() => { __g.S.save.opt.st = 0; });
  await a.click('text=기술 11개 모두 보기'); await a.waitForTimeout(200); await a.screenshot({ path: '/tmp/U-list.png' }); await a.click('[data-x]');
  await a.waitForTimeout(300); await a.evaluate(() => __g.H.start()); await g.waitForFunction(() => __g.game); await a.waitForTimeout(400);
  await a.evaluate(() => { const w = __g.game.w, [p, q] = w.players; w.waves = []; w.enemies = []; w.phase = 'reward'; w.q = []; p.sk = ['M1', 'M5', '']; p.sl = [1, 1, 0]; q.sk = ['R1', '', '']; q.sl = [1, 0, 0]; p.want = []; q.want = []; p.okind = q.okind = 'boon'; p.offer = [{ id: 's0', l: 1, r: 1 }, { id: 's1', l: 1, r: 1 }, { id: 'at', l: 1, r: 0 }]; q.offer = [{ id: 's0', l: 1, r: 1 }, { id: 'hp', l: 1, r: 0 }, { id: 'at', l: 1, r: 0 }]; });
  await g.waitForSelector('.offer .card'); await a.waitForTimeout(900); await shot(a, 'offer'); ok('카드에 기술 이름', (await a.textContent('.offer')).includes('화염구 전용') && (await a.textContent('.offer')).includes('불똥')); ok('손님 카드', (await g.textContent('.offer')).includes('넘치는 칼집'));
  await g.click('.card[data-i="0"]'); await a.click('.card[data-i="0"]'); await a.waitForTimeout(700);
  ok('손님이 고른 축복이 양쪽에', await a.evaluate(() => __g.game.w.players[1].boons.s0 === 1 && __g.game.w.players[1].st.up[0] === 1) && await g.evaluate(() => __g.game.players[1].boons.s0 === 1)); ok('손님 목록', (await g.textContent('.boons')).includes('넘치는 칼집'));
  await a.evaluate(() => { const w = __g.game.w, p = w.players[0]; w.phase = 'reward'; p.okind = 'skill'; p.offer = [{ id: 'M1', l: 2, r: 1 }, { id: 'M2', l: 1, r: 0 }, { id: 's0', l: 1, r: 1 }]; }); await a.waitForSelector('.offer .card'); await a.waitForTimeout(800); await shot(a, 'swap'); ok('교체 안내', (await a.textContent('.offer')).includes('갈래 번개'));
  await a.click('.card[data-i="1"]'); await a.waitForTimeout(500); ok('바꾸면 전용 축복도 바뀜', (await a.textContent('.boons')).includes('갈래 번개') && !(await a.textContent('.boons')).includes('불똥'));
  // 적 탄환
  await a.evaluate(() => { const w = __g.game.w; w.waves = [[]]; w.wave = 0; w.phase = 'fight'; w.spawnLock = 99; w.players.forEach(p => { p.hp = p.st.maxhp = 9e3; }); __g.game.ctl.x = 0; __g.game.ctl.z = 2; }); await a.waitForTimeout(300); await a.evaluate(() => { const w = __g.game.w; for (let k = 0; k < 6; k++) w.shoot(9, 5 + k % 2, -4 + k * 1.4, -3, .1, .4, 9, .3, 1); }); await a.waitForTimeout(300); await shot(a, 'proj');
  // 문 하나: 양쪽 방 모양이 같고 함께 넘어간다
  await a.evaluate(() => { const w = __g.game.w; w.room = 12; w.nextRoom('boon'); w.waves = []; w.q = []; w.phase = 'doors'; w.openDoors(); }); await g.waitForFunction(() => __g.game.room === 13); await a.waitForTimeout(500);
  const D = await Promise.all([a, g].map(p => p.evaluate(() => __g.game.level.doors))); ok('문이 하나, 자리 같음', D[0].length === 1 && JSON.stringify(D[0]) === JSON.stringify(D[1]));
  for (const p of [a, g]) await p.evaluate(() => { const d = __g.game.level.doors[0]; __g.game.ctl.x = d.x; __g.game.ctl.z = d.z + 1; }); await g.waitForTimeout(350); await shot(g, 'gate'); await a.waitForTimeout(1500); ok('서 있기만 하면 안 넘어감', await a.evaluate(() => __g.game.type !== 'boss')); await a.keyboard.press('f'); await g.waitForTimeout(900); ok('한 명만 고르면 기다림', await g.evaluate(() => __g.game.type !== 'boss' && __g.game.vote === 0 && __g.game.doorT > 0)); await shot(g, 'vote'); await g.keyboard.press('f'); await g.waitForFunction(() => __g.game.type === 'boss', null, { timeout: 6000 }).then(() => ok('보스방으로', true), () => ok('보스방으로', false));
} catch (e) { console.log(String(e).slice(0, 600)); }
console.log(a.errs.slice(0, 4), g.errs.slice(0, 4)); await b.close();

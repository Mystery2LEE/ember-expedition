// 이야기: 시작 장면, 구역·보스 대사, 기록, 결말, 설정 끄기, 멀티에서 결말 중 재출발
import { pair, lobby } from './pair.mjs';
import { bossOf } from '/home/user/game/src/data.js'; let OLD = 1; while (bossOf(OLD, 0) !== 'keeper' || bossOf(OLD, 1) !== 'necro') OLD++;
const { b, a, g } = await pair();
const ok = (n, v, ...x) => console.log(v ? '통과' : '실패', n, ...x);
const txt = (p, s) => p.evaluate(s => document.querySelector(s)?.textContent || '', s);
const toBoss = (p, room, seed = OLD) => p.evaluate(([r, s]) => { const w = __g.game.w; if (s) w.seed = __g.game.sid = s; w.room = r; w.nextRoom('boss'); }, [room, seed]);
const win = () => a.evaluate(() => { const w = __g.game.w; w.room = 24; w.phase = 'clear'; w.pt = 0; w.enemies = []; w.type = 'boss'; });
try {
  const c = await b.newContext({ viewport: { width: 1440, height: 810 } }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto('http://localhost:8123/'); await p.waitForSelector('.tale', { timeout: 60000 }); await p.waitForTimeout(900);
  ok('처음 켜면 시작 장면', (await txt(p, '.tale h2')).includes('밤은')); await p.screenshot({ path: '/tmp/S-pro.png' });
  await p.keyboard.press('Space'); await p.waitForTimeout(100); ok('스페이스로 넘김', (await txt(p, '.tale h2')).includes('불이 작아졌다'));
  await p.click('[data-n]'); ok('버튼은 한 장씩만', (await txt(p, '.tale h2')).includes('이름을 불에')); await p.click('.tale [data-s]'); ok('건너뛰기', !await p.$('.tale'));
  await p.click('#tales'); await p.waitForTimeout(200); ok('이야기 책: 처음엔 모두 잠김', (await p.$$('.pg.no')).length === 15);
  await p.reload(); await p.waitForFunction(() => window.__g && __g.S.net !== undefined); await p.waitForTimeout(500); ok('두 번째부터는 안 나옴', !await p.$('.tale'));
  await p.evaluate(() => { __g.H.hero('knight'); __g.H.solo(); }); await p.waitForSelector('.talk.on', { timeout: 12000 }); ok('구역 대사', (await txt(p, '.talk')).includes('비석')); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/S-zone.png' });
  await toBoss(p, 3); await p.waitForFunction(() => document.querySelector('.talk.on b')?.textContent.includes('모르간'), null, { timeout: 15000 }); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/S-boss.png' }); ok('보스 대사', true, await txt(p, '.talk'));
  await p.evaluate(() => { const w = __g.game.w, e = w.enemies.find(e => e.D.boss); w.kill(e, 0, 0); }); await p.waitForTimeout(1500);
  ok('보스 마지막 말', (await txt(p, '.talk')).includes('내 이름도'), await txt(p, '.talk')); ok('기록 저장', await p.evaluate(() => !!__g.S.save.seen.p_keeper)); console.log(p.errs); await c.close();

  await lobby(a, g); await g.evaluate(() => __g.H.hero('mage')); await a.waitForTimeout(300); await a.evaluate(() => __g.H.start()); await g.waitForFunction(() => __g.game); await a.waitForTimeout(500);
  await win(); for (const q of [a, g]) await q.waitForSelector('.tale', { timeout: 9000 }); ok('결말이 둘 다 나옴', true);
  await g.keyboard.press('Enter'); await g.keyboard.press('Enter'); await g.waitForTimeout(800); ok('손님은 자기 영웅의 결말', (await txt(g, '.tale h2')).includes('마법사')); await g.screenshot({ path: '/tmp/S-end.png' });
  await a.click('.tale [data-s]'); ok('방장 결과창', !!await a.waitForSelector('.end', { timeout: 3000 }));
  await a.evaluate(() => __g.H.back()); await a.waitForTimeout(1300); await a.evaluate(() => __g.H.start()); await g.waitForTimeout(1500);
  ok('결말을 보던 손님도 재출발에 합류', await g.evaluate(() => !!__g.game && !__g.game.ended && !document.querySelector('.tale')));
  await g.evaluate(() => { __g.H.opt('st', 0); }); await g.waitForTimeout(300);
  for (const r of [3, 13, 23]) { await toBoss(a, r, 0); await g.waitForTimeout(1200); const f = q => q.evaluate(() => __g.game.level.boss + __g.game.room); ok('손님도 같은 보스', await f(a) === await f(g), await f(g)); } await toBoss(a, 8, 0); await g.waitForTimeout(3500); ok('끄면 대사 없음', !await g.$('.talk.on')); ok('켠 사람은 나옴', (await txt(a, '.talk')).length > 0, await txt(a, '.talk'));
  await win(); await g.waitForSelector('.end', { timeout: 9000 }); ok('끄면 바로 결과창', !await g.$('.tale'));
  await g.evaluate(() => __g.H.back()); await g.waitForTimeout(300); await g.click('#tales'); await g.waitForTimeout(300); await g.screenshot({ path: '/tmp/S-book.png' }); ok('책에 결말', (await g.$$('.pg:not(.no)')).length >= 1);
} catch (e) { console.log(String(e).slice(0, 700)); }
console.log(a.errs.slice(0, 4), g.errs.slice(0, 4)); await b.close();

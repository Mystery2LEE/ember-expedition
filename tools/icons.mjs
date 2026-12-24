// 영웅마다 기술 목록 화면. node icons.mjs → /tmp/I-영웅.png
import { pair } from './pair.mjs'; const { b, a } = await pair(8123, '', 1);
await a.setViewportSize({ width: 1000, height: 1500 });
for (const h of ['knight', 'barbarian', 'mage', 'rogue']) { await a.evaluate(h => { document.querySelector('[data-x]')?.click(); __g.H.hero(h); }, h); await a.waitForTimeout(200); if (h === 'knight') await a.screenshot({ path: '/tmp/I-camp.png', clip: { x: 0, y: 0, width: 1000, height: 640 } }); await a.click('#skills'); await a.waitForTimeout(250); await a.evaluate(() => { for (const e of document.querySelectorAll('.modal,.modal>*')) { e.style.maxHeight = 'none'; } }); await a.screenshot({ path: `/tmp/I-${h}.png` }); }
console.log(a.errs); await b.close();

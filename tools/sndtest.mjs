// 소리 시험: 모든 녹음이 풀리는지, 이름이 빠진 play 가 없는지, 실제로 소리가 나는지 본다
import { pair } from './pair.mjs';
import fs from 'fs';
const { b, a, errs } = await pair(8123, '', 1);
const src = ['main', 'view', 'ui', 'fx', 'story', 'skills', 'flair'].map(f => fs.readFileSync('/home/user/game/src/' + f + '.js', 'utf8')).join('\n');
const used = [...new Set([...src.matchAll(/play\('(\w+)'/g), ...src.matchAll(/snd: '(\w+)'/g)].map(m => m[1]))];
console.log(JSON.stringify(await a.evaluate(async used => {
  const m = await import('./src/audio.js'); m.initAudio?.(); const { SND } = await import('./src/sounds.js');
  await new Promise(r => setTimeout(r, 4000)); const st = m.audioState();
  let err = []; for (const k of used) try { m.play(k); } catch (e) { err.push(k + e); }
  return { state: st, missing: used.filter(k => !SND[k]), err, exports: Object.keys(m) };
}, used)), errs?.length ? errs : '');
await b.close();

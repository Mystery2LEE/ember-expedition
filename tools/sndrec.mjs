// 실제 전투의 소리를 녹음한다. node sndrec.mjs 영웅 이름 [방] [초] → /tmp/rec-이름.wav 와 크기 요약
import { pair } from './pair.mjs';
import fs from 'fs';
const [, , hero = 'knight', tag = 'a', room = '6', sec = '14'] = process.argv; const { b, a } = await pair(8123, '', 1);
await a.evaluate(h => { __g.H.hero(h); __g.H.solo(); }, hero); await a.waitForFunction(() => __g.game); await a.mouse.click(5, 5);
const r = await a.evaluate(async ([room, sec]) => {
  const m = await import('./src/audio.js'); m.initAudio(); const g = __g.game, w = g.w, p = w.players[0]; const id = { knight: 'K', barbarian: 'B', mage: 'M', rogue: 'R' }[g.ctl.hero]; for (let i = 0; i < 80 && m.audioState().song === undefined; i++) await new Promise(r => setTimeout(r, 100));
  p.sk = [id + '1', id + '6', id + '9']; p.sl = [2, 2, 2]; w.room = room; w.nextRoom(room % 5 === 4 ? 'boss' : 'fight'); setInterval(() => { p.hp = p.st.maxhp = 900; }, 100); __auto();
  await new Promise(r => setTimeout(r, 2500)); const { ac, tap } = m.audioState(), n = ac.createScriptProcessor(4096, 1, 1), out = []; tap.connect(n); n.connect(ac.destination); let live = 0, songs = new Set(); n.onaudioprocess = e => { out.push(e.inputBuffer.getChannelData(0).slice()); const s = m.audioState(); live = Math.max(live, s.live); songs.add(s.song); };
  await new Promise(r => setTimeout(r, sec * 1000)); n.disconnect(); const x = new Float32Array(out.length * 4096); out.forEach((q, i) => x.set(q, i * 4096)); let k = '', u = new Uint8Array(x.buffer); for (let i = 0; i < u.length; i += 32768) k += String.fromCharCode(...u.subarray(i, i + 32768)); return { sr: ac.sampleRate, live, songs: [...songs], b: btoa(k), kills: p.kills, n: m.audioState().count };
}, [+room, +sec]);
const x = new Float32Array(new Uint8Array(Buffer.from(r.b, 'base64')).buffer); let pk = 0, clip = 0; for (const v of x) { pk = Math.max(pk, Math.abs(v)); if (Math.abs(v) >= 1) clip++; }
const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + x.byteLength, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(r.sr, 24); h.writeUInt32LE(r.sr * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(x.byteLength, 40); fs.writeFileSync(`/tmp/rec-${tag}.wav`, Buffer.concat([h, Buffer.from(x.buffer)]));
const L = 0.1 * r.sr | 0, q = []; for (let i = 0; i + L < x.length; i += L) { let s = 0; for (let j = 0; j < L; j++) s += x[i + j] ** 2; q.push(10 * Math.log10(s / L + 1e-9)); } q.sort((a, b) => a - b);
if (r.n) console.log(JSON.stringify(r.n)); console.log(hero, room, '피크', pk.toFixed(2), '깨진 표본', clip, '조용한 때', q[q.length * .1 | 0].toFixed(0), '보통', q[q.length / 2 | 0].toFixed(0), '큰 때', q[q.length * .95 | 0].toFixed(0), 'dB  동시', r.live, r.songs, '처치', r.kills, a.errs.slice(0, 3)); await b.close();

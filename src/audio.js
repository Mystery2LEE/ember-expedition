// 효과음과 음악은 모두 CC0 원본(src/sounds.js, src/music-*.js). 만드는 법은 tools/mksounds.py
let ac, master, mus, sfx, tap; const last = {}, bufs = {}, turn = {}, songs = {}, voices = []; export const vol = { m: .8, b: .5 }; const count = {};
const bytes = b => Uint8Array.from(atob(b), q => q.charCodeAt(0)).buffer;
export function initAudio() {
  if (ac) { ac.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC();
  // 여러 소리가 한꺼번에 터질 때만 살짝 눌러 깨짐을 막는다
  const c = ac.createDynamicsCompressor(); c.threshold.value = -8; c.knee.value = 6; c.ratio.value = 8; c.attack.value = .003; c.release.value = .12; c.connect(ac.destination); tap = c;
  master = ac.createGain(); master.gain.value = vol.m; master.connect(c); sfx = ac.createGain(); sfx.gain.value = .42; sfx.connect(master); mus = ac.createGain(); mus.gain.value = vol.b; mus.connect(master);
  import('./sounds.js').then(({ SND }) => { for (const k in SND) { bufs[k] = []; SND[k].forEach((b, i) => ac.decodeAudioData(bytes(b)).then(x => { const d = x.getChannelData(0); let s = 0; while (s < d.length && Math.abs(d[s]) < .004) s++; x.skip = Math.max(0, s / x.sampleRate - .002); bufs[k][i] = x; }, () => { })); } }).catch(() => { });
  setInterval(turntable, 250); turntable();
}
export const audioState = () => ({ state: ac?.state, live: voices.length, song: now?.k, songs: Object.keys(songs).filter(k => songs[k].duration), loaded: Object.fromEntries(Object.keys(bufs).map(k => [k, bufs[k].filter(Boolean).length])), ac, tap, count });
// 영웅마다 때리는 소리가 다르다. 마법사에게는 칼과 주먹 소리가 나지 않는다
export const kits = { knight: 3, barbarian: 1, rogue: 1, mage: 1 }; const OWN = { barbarian: { hit: 'hit2' }, rogue: { hit: 'cut' }, mage: { hit: 'mhit', hit2: 'mhit', cut: 'mhit', crit: 'mcrit', duo: 'mcrit', swing: 'mshot', swing2: 'mshot' } };
export function toned(hero, k) { const q = OWN[hero]?.[k] || k, n = q + '_' + kits[hero]; return bufs[n] ? n : q; }
export function setVol(m, b) { vol.m = m; vol.b = b; if (ac) { master.gain.value = m; mus.gain.value = b; } }
// 겹칠 때 남길 순서. 큰 숫자가 중요한 소리다
const RANK = { hurt: 3, ult: 3, roar: 3, down: 3, win: 3, clear: 2, pick: 2, revive: 2, boom: 2, slam: 2, sword: 2, crit: 2, mcrit: 2, block: 2, swing: 0, mshot: 0, spawn: 0, coin: 0, cast: 0, bone: 0 }, STILL = { pick: 1, clear: 1, win: 1, heal: 1, revive: 1, ready: 1, down: 1, ui: 1, no: 1 }, GAP = { hit: 65, hit2: 80, crit: 90, mhit: 80, mcrit: 110, bone: 75, cut: 60, boom: 90, fireb: 110, ice: 140, zap: 120, slam: 110, dark: 140, blink: 140, coin: 70 };
export function play(k, v = 1, gap = 35) {
  if (!ac || ac.state !== 'running') return; const o = k.split('_')[0], B = (bufs[k] || []).filter(Boolean); if (!B.length) return; const t = performance.now(); if (t - (last[k] || 0) < Math.max(gap, GAP[o] || 0)) return;
  const rk = RANK[o] ?? 1; if (voices.length >= 14) { const w = voices.reduce((a, b) => (b.rk < a.rk ? b : a)); if (w.rk > rk || (w.rk === rk && rk < 2)) return; w.a.gain.setTargetAtTime(0, ac.currentTime, .02); voices.splice(voices.indexOf(w), 1); } last[k] = t; count[k] = (count[k] || 0) + 1;
  // 방금 튼 것은 다시 고르지 않는다. 높이는 아주 조금만 바꾼다
  const i = turn[k] = ((turn[k] ?? -1) + 1 + (B.length > 2 ? Math.random() * (B.length - 1) | 0 : 0)) % B.length, s = ac.createBufferSource(), a = ac.createGain(), q = { a, rk }; s.buffer = B[i]; s.playbackRate.value = STILL[k] ? 1 : .97 + Math.random() * .06; a.gain.value = v; s.connect(a); a.connect(sfx); s.start(0, B[i].skip); voices.push(q); s.onended = () => { const j = voices.indexOf(q); if (j >= 0) voices.splice(j, 1); };
}
/* 음악: 0 야영지, 1 방 사이(전투 곡을 멀리서 들리듯), 2 전투, 3 보스 */
let level = 0, zone = 0, now = null; export const music = (l, z = 0) => { level = l; zone = z; };
const FILES = { camp: () => import('./music-camp.js'), battle: () => import('./music-battle.js'), march: () => import('./music-march.js'), boss: () => import('./music-boss.js') };
// 소리 크기보다 메모리가 문제라 음악은 32kHz 로 푼다
function song(k) { if (songs[k]) return songs[k].duration ? songs[k] : null; songs[k] = {}; FILES[k]().then(m => new OfflineAudioContext(2, 1, 32000).decodeAudioData(bytes(m.default))).then(x => { songs[k] = x; }, () => { }); return null; }
function spin(k, fade) { const x = songs[k], s = ac.createBufferSource(), a = ac.createGain(), f = ac.createBiquadFilter(), t = ac.currentTime; f.frequency.value = 18000; s.buffer = x; s.connect(f); f.connect(a); a.connect(mus); a.gain.setValueAtTime(.0001, t); a.gain.linearRampToValueAtTime(1, t + fade); s.start(); return { k, s, a, f, end: t + x.duration, lv: -1 }; }
function hush(o, fade) { const t = ac.currentTime; o.a.gain.cancelScheduledValues(t); o.a.gain.setValueAtTime(o.a.gain.value, t); o.a.gain.linearRampToValueAtTime(0, t + fade); o.s.stop(t + fade + .05); }
function turntable() {
  if (ac.state !== 'running') return; const k = level === 0 ? 'camp' : level === 3 ? 'boss' : zone % 2 ? 'march' : 'battle'; if (level === 1 || level === 2) song('boss'); if (!song(k)) return;
  const same = now?.k === k; if (!same || now.end - ac.currentTime < 2) { const f = same ? 1.8 : level === 3 ? .4 : 1.5; if (now) hush(now, f); now = spin(k, f); }
  if (now.lv !== level) { now.lv = level; now.f.frequency.setTargetAtTime(level === 1 ? 1100 : 18000, ac.currentTime, .4); }
}

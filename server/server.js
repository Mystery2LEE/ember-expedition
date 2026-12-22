// 게임 파일을 나눠주고 함께 하는 사람들(최대 4명)의 메시지를 중계하는 작은 서버.  실행: npm install && npm start
import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os'; import { fileURLToPath } from 'url'; import { WebSocketServer } from 'ws';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = +process.env.PORT || 8080;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.glb': 'model/gltf-binary', '.json': 'application/json', '.png': 'image/png', '.md': 'text/plain; charset=utf-8' };
const OPEN = /^\/(index\.html|(src|lib|assets)\/[\w./-]+)$/;
const srv = http.createServer((q, r) => { let u; try { u = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400); return r.end(); } if (u === '/') u = '/index.html'; if (u === '/healthz') { r.writeHead(200); return r.end('ok'); }
  const f = path.join(ROOT, u); if (!OPEN.test(u) || !f.startsWith(ROOT + path.sep)) { r.writeHead(404); return r.end('not found'); }
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end('not found'); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': u.startsWith('/lib') || u.startsWith('/assets') ? 'public, max-age=86400' : 'no-cache' }); r.end(b); }); });
const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 16384 }), rooms = new Map(), all = new Set(); let id = 0;
const tx = (w, o) => { if (w.readyState === 1 && w.bufferedAmount < 262144) w.send(JSON.stringify(o)); };
const list = () => { const l = [...rooms].filter(([, m]) => m.open && m.s.size && m.s.size < 4).slice(0, 20).map(([code, m]) => ({ code, nick: m.nick, n: m.s.size })); for (const w of all) if (!w.room) tx(w, { t: 'rooms', l }); };
const leave = w => { const m = rooms.get(w.room); if (m) { m.s.delete(w); for (const o of m.s) tx(o, { t: 'bye', id: w.id }); if (!m.s.size) rooms.delete(w.room); } w.room = null; list(); };
wss.on('connection', w => { w.id = 'c' + ++id; w.alive = true; all.add(w); list(); w.on('pong', () => { w.alive = true; }); w.on('error', () => { });
  w.on('message', b => { let m; try { m = JSON.parse(b); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'd') { for (const o of rooms.get(w.room)?.s || []) if (o !== w) tx(o, { t: 'd', id: w.id, d: m.d }); }
    else if (m.t === 'join') { if (w.room) leave(w); const c = String(m.code || '').toUpperCase().slice(0, 8); if (!/^[A-Z0-9]{3,8}$/.test(c)) return tx(w, { t: 'in', ok: 0 }); let r = rooms.get(c); if (m.host ? r : (!r || r.s.size >= 4)) return tx(w, { t: 'in', ok: 0 }); if (!r) rooms.set(c, r = { s: new Set(), open: true, nick: String(m.nick || '').slice(0, 12) }); r.s.add(w); w.room = c; tx(w, { t: 'in', ok: 1 }); list(); }
    else if (m.t === 'hide') { const r = rooms.get(w.room); if (r) { r.open = false; list(); } } else if (m.t === 'leave') leave(w); });
  w.on('close', () => { leave(w); all.delete(w); }); });
setInterval(() => { for (const w of all) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 20000);
srv.listen(PORT, () => { console.log(`잿불 원정대 서버\n  이 컴퓨터:      http://localhost:${PORT}`); for (const l of Object.values(os.networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`  같은 와이파이:  http://${l.address}:${PORT}`); });

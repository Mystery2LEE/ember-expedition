// 연결 방식 세 가지를 같은 모양으로 감싼다.
//  room : claude.ai 아티팩트 안에서 함께 열어 둔 사람끼리
//  ws   : server/server.js 를 켰을 때
//  p2p  : 데스크톱 앱. 공개 PeerJS 서버로 서로를 찾은 뒤 방장과 손님 컴퓨터가 직접 통신한다
//  tab  : 서버 없이 같은 컴퓨터의 탭끼리(시험용)
// p2p 는 손님이 방장하고만 이어진다. 그래서 손님의 움직임은 언제나 방장이 모아서 모두에게 보낸다
// 공통: hostRoom(code) / joinRoom(code) / send(obj) 최신 상태를 보냄 / onMsg(id, obj) / onLeave(id) / lobbies
export async function openNet() {
  const q = new URLSearchParams(location.search).get('net');
  if (q === 'p2p') { try { return await PeerNet.open(); } catch (e) { console.warn('p2p', e); return null; } }
  if (!q && window.claude?.use) { const r = await Promise.race([window.claude.use('room').catch(() => null), new Promise(r => setTimeout(() => r(null), 9000))]); if (r) return new RoomNet(r); return null; }
  if (q !== 'tab' && /^https?:$/.test(location.protocol)) { const w = new WsNet(); if (await w.open()) return w; }
  return typeof BroadcastChannel === 'undefined' ? null : new TabNet();
}
class Base { constructor() { this.lobbies = []; this.onLobby = this.onMsg = this.onLeave = this.onState = () => { }; this.code = null; } }

class RoomNet extends Base {
  constructor(r) { super(); this.kind = 'room'; this.r = r; r.onPeers(c => { this.hear(c); this.self = c.peers.find(p => p.sameTab)?.peer || this.self; this.lobbies = c.peers.filter(p => !p.sameTab && p.kind === 'viewer' && p.presence.open).map(p => ({ code: String(p.presence.open).slice(0, 8), nick: String(p.presence.nick || '').slice(0, 12) })); this.others = c.peers.filter(p => !p.sameTab && p.kind === 'viewer').length; this.onLobby(this.lobbies); }, e => this.onState('lost', e.code)); }
  async hostRoom(code, nick) { await this.enter(code); this.r.presence({ open: code, nick }).catch(() => { }); }
  closeLobby() { this.r.presence({ open: null }).catch(() => { }); }
  async joinRoom(code) { await this.enter(code); }
  // 이름 있는 방을 못 쓰는 화면이면 페이지 공용 방에서 방 코드(c)가 같은 상대만 골라 듣는다
  async enter(code) { this.leave(); this.code = code; let n = null;
    try { n = await this.r.join('ember-' + code.toLowerCase()); } catch { }
    if (!n) { this.shared = true; this.in = new Set(); await this.r.presence({ c: code, d: null }); this.r.onConnection(ok => { if (this.shared) this.onState(ok ? 'ok' : 'slow'); }); queueMicrotask(() => this.hear({ joined: this.r.peers(), updated: [], left: [] })); return; }
    this.n = n;
    n.onPeers(c => { if (this.n !== n) return; for (const p of c.left) if (!p.sameTab) this.onLeave(p.peer); for (const p of [...c.joined, ...c.updated]) if (!p.sameTab && p.presence.d) this.onMsg(p.peer, p.presence.d); }, e => { if (this.n === n) this.onState('lost', e.code); });
    n.onConnection(ok => { if (this.n === n) this.onState(ok ? 'ok' : 'slow'); }); }
  hear(c) { if (!this.shared) return; const out = id => { if (this.in.delete(id)) this.onLeave(id); };
    for (const p of c.left) out(p.peer);
    for (const p of [...c.joined, ...c.updated]) { if (p.sameTab || p.kind !== 'viewer') continue; if (p.presence.c !== this.code) { out(p.peer); continue; } this.in.add(p.peer); if (p.presence.d) this.onMsg(p.peer, p.presence.d); } }
  send(o) { (this.shared ? this.r : this.n)?.presence({ d: o }).catch(e => { if (e.code === 'invalid_argument') console.warn('net', e.message); }); }
  leave() { this.closeLobby(); if (this.shared) this.r.presence({ c: null, d: null }).catch(() => { }); this.shared = false; this.n?.leave().catch(() => { }); this.n = null; this.code = null; }
}
class WsNet extends Base {
  constructor() { super(); this.kind = 'ws'; }
  open() { return new Promise(res => { let ok = false; try { this.w = new WebSocket(new URL('ws', location.href).href.replace(/^http/, 'ws')); } catch { return res(false); } const T = setTimeout(() => { if (!ok) { try { this.w.close(); } catch { } res(false); } }, 9000);
    this.w.onopen = () => { ok = true; clearTimeout(T); res(true); }; this.w.onerror = () => { clearTimeout(T); if (!ok) res(false); }; this.w.onclose = () => { if (ok) this.onState('lost', 'closed'); };
    this.w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'd') this.onMsg(m.id, m.d); else if (m.t === 'bye') this.onLeave(m.id); else if (m.t === 'rooms') { this.lobbies = m.l; this.onLobby(m.l); } else if (m.t === 'in') this.wait?.(m.ok); }; }); }
  tx(o) { if (this.w?.readyState === 1 && this.w.bufferedAmount < 65536) this.w.send(JSON.stringify(o)); }
  enter(code, host, nick) { return new Promise((res, rej) => { this.wait = ok => { this.wait = null; if (ok) { this.code = code; res(); } else rej(new Error('full')); }; this.tx({ t: 'join', code, host, nick }); setTimeout(() => this.wait?.(false), 5000); }); }
  hostRoom(code, nick) { return this.enter(code, 1, nick); } joinRoom(code) { return this.enter(code, 0); } closeLobby() { this.tx({ t: 'hide' }); } send(o) { this.tx({ t: 'd', d: o }); } leave() { this.tx({ t: 'leave' }); this.code = null; }
}
class TabNet extends Base {
  constructor() { super(); this.kind = 'tab'; this.id = Math.random().toString(36).slice(2); this.c = new BroadcastChannel('ember-expedition'); this.L = new Map(); this.c.onmessage = e => { const m = e.data; if (m.t === 'd' && m.code === this.code) this.onMsg(m.id, m.d); else if (m.t === 'bye' && m.code === this.code) this.onLeave(m.id); else if (m.t === 'open') { this.L.set(m.id, { code: m.code, nick: m.nick, at: Date.now() }); this.pub(); } else if (m.t === 'shut') { this.L.delete(m.id); this.pub(); } }; addEventListener('pagehide', () => this.leave()); }
  pub() { for (const [k, v] of this.L) if (Date.now() - v.at > 3000) this.L.delete(k); this.lobbies = [...this.L.values()]; this.onLobby(this.lobbies); }
  async hostRoom(code, nick) { this.code = code; const f = () => this.c.postMessage({ t: 'open', id: this.id, code, nick }); f(); this.iv = setInterval(f, 1000); } closeLobby() { clearInterval(this.iv); this.c.postMessage({ t: 'shut', id: this.id }); }
  async joinRoom(code) { this.code = code; } send(o) { this.c.postMessage({ t: 'd', id: this.id, code: this.code, d: JSON.parse(JSON.stringify(o)) }); } leave() { if (this.code) { this.closeLobby(); this.c.postMessage({ t: 'bye', id: this.id, code: this.code }); } this.code = null; }
}
export const VER = '0.11.1';
const PID = 'ember-expedition-v11-', GUESTS = 3;
class PeerNet extends Base {
  constructor(P) { super(); this.kind = 'p2p'; this.P = P; this.cs = new Set(); this.gen = 0; const b = new URLSearchParams(location.search).get('broker'); this.opt = b ? { host: b.split(':')[0], port: +b.split(':')[1], path: '/', secure: false } : {}; addEventListener('pagehide', () => this.leave()); }
  static open() { return new Promise((res, rej) => { if (window.Peer) return res(new PeerNet(window.Peer)); const s = document.createElement('script'); s.src = './lib/peerjs.min.js'; s.onload = () => res(new PeerNet(window.Peer)); s.onerror = rej; document.head.append(s); }); }
  // 만남 서버에 연결한다. 끝까지 답이 없으면 실패로 본다
  peer(id) { this.leave(); const g = this.gen, p = this.p = id ? new this.P(id, this.opt) : new this.P(this.opt); return new Promise((res, rej) => { const T = setTimeout(() => rej(new Error('timeout')), 10000); p.on('open', () => { clearTimeout(T); if (g === this.gen) res(p); else rej(new Error('left')); }); p.on('error', e => { clearTimeout(T); console.warn('p2p', e.type || e.message); this.fail?.(e); rej(e); }); }); }
  add(c) { c.seen = Date.now(); c.on('data', d => { c.seen = Date.now(); if (this.cs.has(c)) this.onMsg(c.peer, d); }); const out = () => { if (this.cs.delete(c)) this.onLeave(c.peer); }; c.on('close', out); c.on('error', out); this.cs.add(c); }
  async hostRoom(code) { try { const p = await this.peer(PID + code); p.on('connection', c => c.on('open', () => { for (const o of [...this.cs]) if (Date.now() - o.seen > 2500) { this.cs.delete(o); this.onLeave(o.peer); o.close(); } if (this.cs.size >= GUESTS || p !== this.p) return setTimeout(() => c.close(), 50); this.add(c); })); p.on('disconnected', () => { if (p === this.p && !p.destroyed) setTimeout(() => { if (p === this.p && !p.destroyed && p.disconnected) p.reconnect(); }, 2000); }); this.code = code; } catch (e) { this.leave(); throw e; } }
  // 직접 연결이 막힌 듯하면 새로 한 번 더 해 본다. 실패 이유는 e.type 에 남긴다
  async joinRoom(code) { try { await this.tryJoin(code); } catch (e) { if (e.type !== 'direct' || this.code) throw e; await this.tryJoin(code); } }
  async tryJoin(code) { try { const p = await this.peer(); await new Promise((res, rej) => { const T = setTimeout(() => rej(Object.assign(new Error('timeout'), { type: 'direct' })), 15000); this.fail = e => { clearTimeout(T); rej(e); }; const c = p.connect(PID + code, { serialization: 'json', reliable: true }); c.on('open', () => { clearTimeout(T); this.fail = null; this.add(c); res(); }); }); this.code = code; } catch (e) { this.leave(); throw e; } }
  closeLobby() { }
  send(o) { for (const c of this.cs) if (c.open && (c.dataChannel?.bufferedAmount || 0) < 65536) c.send(o); }
  leave() { this.gen++; this.fail = null; const p = this.p; this.p = null; this.cs.clear(); this.code = null; if (p) try { p.destroy(); } catch { } }
}

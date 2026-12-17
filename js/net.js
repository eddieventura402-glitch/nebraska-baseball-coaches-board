// Networking: PeerJS (WebRTC data channels). Star topology: every phone talks only to the host.
// The PeerJS cloud broker is used only for signaling (finding each other); game data goes peer to peer.
/* global Peer */
export const PREFIX = 'gamenight-v1-';
// Letters only, no vowels (no accidental words) and no look-alikes (I, O).
export const CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
export function newCode() {
  const a = new Uint32Array(4); crypto.getRandomValues(a);
  return Array.from(a, n => CODE_ALPHABET[n % CODE_ALPHABET.length]).join('');
}
export function cleanCode(s) { return String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); }
// A room code can live at its main address or a backup one (used when the old page still holds the main one). Phones try each.
export const SLOTS = ['', '-b', '-c'];
const PEER_OPTS = { debug: 1, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };

export class HostNet {
  constructor(handlers) { this.h = handlers; this.conns = new Map(); this.seq = 0; }
  // Resolves when the room id is registered with the broker. Rejects with 'taken' if the code is in use.
  // retryTakenMs: keep retrying a code the broker still thinks is in use (our own old page that vanished without saying goodbye).
  open(code, { retryTakenMs = 0 } = {}) {
    this.code = code;
    return new Promise((resolve, reject) => {
      const started = Date.now(); let slot = this.slot || 0;
      const attempt = () => {
        if (this.released) return;
        this.slot = slot; const peer = new Peer(PREFIX + code + SLOTS[slot], PEER_OPTS);
        this.peer = peer;
        let opened = false;
        peer.on('open', () => { opened = true; this.online = true; this.h.onStatus?.(true); resolve(code); });
        peer.on('connection', conn => this._wire(conn));
        peer.on('disconnected', () => { this.online = false; this.h.onStatus?.(false); if (!peer.destroyed) setTimeout(() => { try { if (peer.disconnected && !peer.destroyed) peer.reconnect(); } catch {} }, 1000); });
        peer.on('close', () => { this.online = false; });
        peer.on('error', err => {
          if (opened) { if (['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) this._reclaim(); else this.h.onError?.(err); return; }
          if (err.type === 'unavailable-id') {
            peer.destroy();
            if (Date.now() - started < retryTakenMs) { slot = (slot + 1) % SLOTS.length; setTimeout(attempt, slot ? 150 : 2000); } else reject(new Error('taken'));
          } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
            peer.destroy(); if (Date.now() - started < 30000) setTimeout(attempt, 2000); else reject(err);
          } else this.h.onError?.(err);
        });
      };
      attempt();
    });
  }
  // Back from the background (or the broker dropped us): get the room code back as fast as possible, same code.
  revive() {
    const p = this.peer; if (!p || this.released || this._reclaiming) return;
    if (p.destroyed) return this._reclaim();
    if (p.disconnected) { try { p.reconnect(); } catch { this._reclaim(); } }
  }
  _reclaim() {
    if (this._reclaiming || this.released) return; this._reclaiming = true;
    try { this.peer?.destroy(); } catch {}
    this.open(this.code, { retryTakenMs: 90000 }).then(() => { this._reclaiming = false; }, () => { this._reclaiming = false; });
  }
  // Page is going away: tell the broker now so the code is free the moment we come back.
  release() { this.released = true; try { this.peer?.destroy(); } catch {} }
  unrelease() { this.released = false; }
  _wire(conn) {
    const id = 'c' + (++this.seq);
    conn.on('open', () => { this.conns.set(id, conn); this.h.onConnect?.(id); });
    conn.on('data', d => { let m = d; if (typeof d === 'string') { try { m = JSON.parse(d); } catch { return; } } this.h.onMessage?.(id, m); });
    const gone = () => { if (this.conns.get(id) === conn) { this.conns.delete(id); this.h.onClose?.(id); } };
    conn.on('close', gone); conn.on('error', gone);
  }
  send(id, msg) { const c = this.conns.get(id); if (c && c.open) { try { c.send(msg); } catch {} } }
  drop(id) { const c = this.conns.get(id); if (c) { try { c.close(); } catch {} } }
}

// Phone side. Keeps trying to reach the host and reconnects on its own.
export class ClientNet {
  constructor(code, handlers) { this.code = code; this.h = handlers; this.status = 'idle'; this.backoff = 1000; this.lastRx = 0; this.closed = false; }
  connect() {
    this.closed = false; if (this.status !== 'noroom') this._setStatus('connecting'); // keep saying 'no room' while we keep checking
    if (!this.peer || this.peer.destroyed) {
      this.peer = new Peer(PEER_OPTS);
      this.peer.on('open', () => this._dial());
      this.peer.on('disconnected', () => { if (!this.peer.destroyed) setTimeout(() => { try { this.peer.reconnect(); } catch {} }, 1000); });
      this.peer.on('error', err => {
        if (err.type === 'peer-unavailable') { this._next(true); }
        else if (['network', 'server-error', 'socket-error', 'socket-closed', 'browser-incompatible'].includes(err.type)) { this._setStatus('offline'); this._retry(true); }
      });
    } else if (this.peer.open) this._dial();
    if (!this.watch) this.watch = setInterval(() => this._watchdog(), 2000);
  }
  _dial() {
    if (this.conn) { try { this.conn.close(); } catch {} }
    this.slot ||= 0; const conn = this.peer.connect(PREFIX + this.code + SLOTS[this.slot], { reliable: true, serialization: 'json' });
    this.conn = conn;
    const t = setTimeout(() => { if (!conn.open && this.conn === conn) { try { conn.close(); } catch {} this._next(); } }, 5000);
    conn.on('open', () => { clearTimeout(t); conn._was = true; this.ever = true; this.backoff = 1000; this.lastRx = Date.now(); this._setStatus('connected'); this.h.onOpen?.(); });
    conn.on('data', d => { this.lastRx = Date.now(); let m = d; if (typeof d === 'string') { try { m = JSON.parse(d); } catch { return; } } if (m && m.t === 'ping') { this.send({ t: 'pong', n: m.n }); return; } this.h.onMessage?.(m); });
    conn.on('close', () => { if (this.conn === conn && !this.closed && conn._was) { this._setStatus('reconnecting'); this._retry(); } }); // a dial that never opened is handled by _next
  }
  // That address didn't answer: try the room's next address right away; after a full lap, back off.
  _next(missing) {
    this.slot = ((this.slot || 0) + 1) % SLOTS.length;
    if (this.slot === 0) { if (missing && !this.ever) this._setStatus('noroom'); this._retry(); }
    else { clearTimeout(this._pending); this._pending = null; setTimeout(() => { if (!this.closed && this.status !== 'connected') this.connect(); }, 120); }
  }
  _watchdog() {
    if (this.closed) return;
    if (this.status === 'connected' && Date.now() - this.lastRx > 9000) { this._setStatus('reconnecting'); try { this.conn.close(); } catch {} this._retry(); }
  }
  _retry(newPeer = false) {
    if (this.closed || this._pending) return;
    this._pending = setTimeout(() => {
      this._pending = null;
      if (newPeer && this.peer) { try { this.peer.destroy(); } catch {} this.peer = null; }
      this.connect();
    }, this.backoff);
    this.backoff = Math.min(this.backoff * 1.6, 8000);
  }
  // iOS Safari suspends background tabs; reconnect as soon as the page is visible again.
  wake() { if (this.status !== 'connected') { clearTimeout(this._pending); this._pending = null; this.backoff = 500; this.connect(); } }
  _setStatus(s) { if (this.status !== s) { this.status = s; this.h.onStatus?.(s); } }
  send(msg) { if (this.conn && this.conn.open) { try { this.conn.send(msg); return true; } catch {} } return false; }
  close() { this.closed = true; clearInterval(this.watch); try { this.peer?.destroy(); } catch {} }
}

// In-page link for the host's own phone in No-TV mode (no network needed).
export class LocalLink {
  constructor(room) { this.room = room; this.id = 'local'; this.status = 'connected'; }
  bind(handlers) { this.h = handlers; this.room.localDeliver = (m) => queueMicrotask(() => this.h.onMessage?.(m)); this.room.onConnect(this.id); queueMicrotask(() => { this.h.onStatus?.('connected'); this.h.onOpen?.(); }); }
  connect() {}
  wake() {}
  send(msg) { queueMicrotask(() => this.room.onMessage(this.id, msg)); return true; }
}

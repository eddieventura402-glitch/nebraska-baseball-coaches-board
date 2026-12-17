// TEST-ONLY stand-in for PeerJS. This box's managed Chrome policy (WebRtcIPHandling = disable_non_proxied_udp)
// stops WebRTC data channels, so the e2e test swaps /vendor/peerjs.min.js for this relay: each page's messages go
// through the Playwright runner to the other page. The app code (net.js, engine, UI) runs unchanged.
const PAGE_SCRIPT = String.raw`(() => {
  class Em { constructor(){ this._h = {}; } on(e,f){ (this._h[e] ||= []).push(f); return this; } emit(e,...a){ for (const f of (this._h[e]||[])) { try { f(...a); } catch (err) { console.error(err); } } } }
  const conns = {}; let seq = 0; const peers = {};
  class Conn extends Em { constructor(cid, peer, remote){ super(); this.cid = cid; this.peer = remote; this._p = peer; this.open = false; }
    send(m){ if (!this.open) throw new Error('closed'); window.__fpSend({ cid: this.cid, data: JSON.stringify(m) }); }
    close(){ if (this._closed) return; this._closed = true; const was = this.open; this.open = false; delete conns[this.cid]; window.__fpSend({ cid: this.cid, close: true }); this.emit('close'); } }
  class Peer extends Em {
    constructor(id, opts){ super(); if (id && typeof id === 'object') id = null; this.id = id || ('anon' + Math.random().toString(36).slice(2, 10)); this.open = false; this.destroyed = false; peers[this.id] = this;
      window.__fpRegister(this.id).then(ok => { if (this.destroyed) return; if (!ok) { const e = new Error('ID taken'); e.type = 'unavailable-id'; this.emit('error', e); return; } this.open = true; this.emit('open', this.id); }); }
    connect(remote){ const cid = this.id + '>' + remote + '#' + (++seq) + Math.random().toString(36).slice(2, 6); const c = new Conn(cid, this, remote); conns[cid] = c;
      window.__fpDial({ cid, from: this.id, to: remote }).then(ok => { if (!ok) { delete conns[cid]; const e = new Error('Could not connect to peer ' + remote); e.type = 'peer-unavailable'; this.emit('error', e); } }); return c; }
    destroy(){ if (this.destroyed) return; this.destroyed = true; this.open = false; for (const c of Object.values(conns)) if (c._p === this) c.close(); delete peers[this.id]; window.__fpUnregister(this.id); }
    reconnect(){} disconnect(){}
  }
  window.__fpIn = (ev) => {
    if (ev.kind === 'incoming') { const p = peers[ev.to]; if (!p) return; const c = new Conn(ev.cid, p, ev.from); conns[ev.cid] = c; p.emit('connection', c); c.open = true; c.emit('open'); }
    else if (ev.kind === 'accepted') { const c = conns[ev.cid]; if (c && !c._closed) { c.open = true; c.emit('open'); } }
    else if (ev.kind === 'data') { const c = conns[ev.cid]; if (c && c.open) c.emit('data', JSON.parse(ev.data)); }
    else if (ev.kind === 'close') { const c = conns[ev.cid]; if (c) { c._closed = true; c.open = false; delete conns[ev.cid]; c.emit('close'); } }
  };
  window.Peer = Peer; window.__fakePeer = true;
})();`;
const registry = new Map(); // peerId -> page
const links = new Map();    // cid -> { a: page (dialer), b: page (host) }
const deliver = (page, ev) => { if (!page.isClosed()) page.evaluate((e) => window.__fpIn && window.__fpIn(e), ev).catch(() => {}); };
// FP_HOLD=ms imitates the real PeerJS server: a page that vanishes without destroying its peer keeps the id claimed for a while.
export const held = new Map(); const HOLD = Number(process.env.FP_HOLD || 0);
function purge(page) {
  for (const [id, p] of registry) if (p === page) { registry.delete(id); if (HOLD) held.set(id, Date.now() + HOLD); }
  for (const [cid, l] of links) if (l.a === page || l.b === page) { links.delete(cid); deliver(l.a === page ? l.b : l.a, { kind: 'close', cid }); }
}
export async function installFakePeer(ctx) {
  if (!process.env.INTRO) await ctx.addInitScript(() => { try { localStorage.setItem('gn-intro-join', '1'); localStorage.setItem('gn-intro-host', '1'); } catch {} });
  if (!process.env.OPENING) await ctx.addInitScript(() => { try { localStorage.setItem('gn-nointro', '1'); } catch {} }); // tests skip the opening animation unless OPENING=1 // tests skip the first-run walkthrough unless INTRO=1
  await ctx.route('**/vendor/peerjs.min.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: PAGE_SCRIPT }));
  await ctx.exposeBinding('__fpRegister', ({ page }, id) => { if ((held.get(id) || 0) > Date.now()) return false; const cur = registry.get(id); if (cur && !cur.isClosed() && cur !== page) return false; registry.set(id, page); return true; });
  await ctx.exposeBinding('__fpUnregister', ({ page }, id) => { if (registry.get(id) === page) { registry.delete(id); held.delete(id); } });
  await ctx.exposeBinding('__fpDial', ({ page }, { cid, from, to }) => {
    const host = registry.get(to); if (!host || host.isClosed()) return false;
    links.set(cid, { a: page, b: host });
    deliver(host, { kind: 'incoming', cid, from, to });
    setTimeout(() => deliver(page, { kind: 'accepted', cid }), 40);
    return true;
  });
  await ctx.exposeBinding('__fpSend', ({ page }, { cid, data, close }) => {
    const l = links.get(cid); if (!l) return; const other = l.a === page ? l.b : l.a;
    if (close) { links.delete(cid); deliver(other, { kind: 'close', cid }); } else deliver(other, { kind: 'data', cid, data });
  });
  ctx.on('page', (page) => { page.on('request', q => { if (q.isNavigationRequest() && q.frame() === page.mainFrame()) purge(page); }); page.on('close', () => purge(page)); });
}

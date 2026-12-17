// Host page: runs the Room engine. ?mode=tv (default) shows the TV screen; ?mode=phone is No-TV mode
// (the host's phone is both the board and a controller). ?new=1 always starts a fresh room.
import { Room } from './engine.js';
import { HostNet, LocalLink, newCode } from './net.js';
import { startTV } from './tv.js';
import { startPlayer } from './phone.js';

const params = new URLSearchParams(location.search);
const mode = params.get('mode') === 'phone' ? 'notv' : 'tv';
const solo = mode === 'notv' && params.has('solo'); // play by yourself: no network, no room code to share
const KEY = solo ? 'gn-solo-v1' : 'gn-host-v1';
const root = document.getElementById('app');
let room = null, net = null;
const joinUrl = (code) => location.origin + '/join/' + code;

async function loadBank() { const r = await fetch('/trivia/questions.json', { cache: 'no-cache' }); return (await r.json()).questions; }
function savedSession() {
  if (params.has('new')) { localStorage.removeItem(KEY); return null; }
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.mode === mode && Date.now() - s.at < 6 * 3600e3) return s; } catch {}
  return null;
}
// Room board (public room list + counters on the home page). Best-effort: if it's not there (local file, drag-and-drop deploy), nothing breaks.
const board = (body) => { try { fetch('/api/board', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {}); } catch {} };
function boardBeat() {
  if (!room || solo) return; const s = room.s; const ps = Object.values(s.players).filter(p => !p.left);
  const host = ps.find(p => p.host) || ps[0];
  board({ type: 'room', code: room.code, host: host ? String(host.name).split(' ')[0] : 'Host', players: ps.filter(p => p.connected).length, game: s.game, phase: s.phase, listed: s.privacy?.mode === 'listed', pin: s.privacy?.mode === 'private' });
}
async function createRoom(saved) {
  const bank = await loadBank();
  if (solo) { // no network at all
    room = new Room({ code: saved?.code || newCode(), mode, bank, solo: true, send: (c, m) => room.localDeliver?.(m),
      save: (snap) => { try { localStorage.setItem(KEY, JSON.stringify({ code: room.code, mode, at: Date.now(), snap })); } catch {} } });
    if (saved?.snap) room.restore(saved.snap); else { room.s.pickMode = 'host'; room.s.flow = 'single'; }
    room.onPlayed = (g) => board({ type: 'played', code: room.code, game: g });
    window.__room = room; history.replaceState(null, '', location.pathname + '?mode=phone&solo=1'); return room.code;
  }
  net = new HostNet({
    onConnect: (c) => room?.onConnect(c), onMessage: (c, m) => room?.onMessage(c, m), onClose: (c) => room?.onClose(c),
    onError: (e) => console.warn('net', e?.type || e),
    onStatus: (on) => { document.documentElement.classList.toggle('net-off', !on); },
  });
  let code = saved?.code || newCode();
  if (saved) {
    // Coming back to a saved room: show it right away and get the code back in the background.
    // The broker can hold our old code for up to a minute after iOS drops the page, so keep the same code
    // (everyone's phones are trying it) and only move to a new code if it never frees up.
    net.open(code, { retryTakenMs: 90000 }).catch(async () => {
      let c2 = newCode(); for (let i = 0; i < 5; i++) { try { await net.open(c2); break; } catch { c2 = newCode(); } }
      if (room) { room.code = c2; room.s.code = c2; code = c2; room.sync?.(); window.__onNewCode?.(c2); }
    });
  } else {
    for (let i = 0; ; i++) {
      try { await net.open(code); break; }
      catch (e) { if (e.message === 'taken' && i < 5) { code = newCode(); continue; } throw e; }
    }
  }
  room = new Room({ code, mode, bank,
    send: (c, m) => c === 'local' ? room.localDeliver?.(m) : net.send(c, m),
    save: (snap) => { try { localStorage.setItem(KEY, JSON.stringify({ code: room?.code || code, mode, at: Date.now(), snap })); } catch {} } });
  room.onDrop = (c) => net.drop(c);
  if (saved?.snap) room.restore(saved.snap);
  room.onPlayed = (g) => board({ type: 'played', code: room.code, game: g });
  setInterval(boardBeat, 20000); setTimeout(boardBeat, 1500);
  let beatT = 0; const sync0 = room.sync.bind(room); room.sync = (...a) => { const r = sync0(...a); clearTimeout(beatT); beatT = setTimeout(boardBeat, 2500); return r; }; // keep the list fresh when players come and go
  window.__room = room;
  history.replaceState(null, '', location.pathname + (mode === 'notv' ? '?mode=phone' : ''));
  return code;
}

async function boot() {
  const saved = savedSession();
  if (mode === 'tv') {
    await new Promise((res) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/css/tv.css'; l.onload = l.onerror = res; document.head.appendChild(l); document.head.appendChild(document.getElementById('polish')); });
    root.className = 'tv';
    root.innerHTML = '<div class="bg"></div><div class="tvboot"><div class="brand"><span class="g">GAME</span><span class="n">NIGHT</span></div><p>' + (saved ? 'Reopening room ' + saved.code + '...' : 'Opening a room...') + '</p></div>';
    try { const code = await createRoom(saved); startTV({ root, room, joinUrl: joinUrl(code) }); }
    catch (e) { root.querySelector('.tvboot p').innerHTML = 'Could not open a room. Check the internet connection and <a href="/host.html">try again</a>.'; console.error(e); }
    return;
  }
  let code = '';
  if (saved) { try { code = await createRoom(saved); } catch { code = ''; } }
  window.__player = startPlayer({
    root, hostDevice: true, solo, code, resume: !!code,
    makeLink: (_c, h) => { const l = new LocalLink(room); l.bind(h); return l; },
    onCreateRoom: async () => { if (!room) await createRoom(null); return room.code; },
    onCloseRoom: () => window.__closeRoom('/'),
  });
}
// Close room (TV button or the host's own phone in No-TV mode): tell every phone, forget this room, go to the start page.
window.__closeRoom = (next = '/') => { try { room?.closeRoom(); } catch {} if (room && !solo) board({ type: 'room', code: room.code, closed: true }); try { localStorage.removeItem(KEY); } catch {} setTimeout(() => { try { net?.peer?.destroy(); } catch {} location.href = next; }, 400); };
// iPhones freeze or drop pages you switch away from. Free the room code on the way out, grab it back on the way in.
addEventListener('pagehide', () => { net?.release(); });
addEventListener('pageshow', (e) => { if (e.persisted && net) { net.unrelease(); net.revive(); } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && net) { net.unrelease(); net.revive(); } });
addEventListener('online', () => net?.revive());
boot();

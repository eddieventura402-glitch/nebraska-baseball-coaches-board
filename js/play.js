// Bored Games: the game screen. Loads /js/games/<id>.js and runs it.
// A game module exports default { size:[w,h], howto:[...], badges:[...], create(api) -> { update(dt), draw(g,t), input(e) } }.
// Input reaches the game as { type:'down'|'move'|'up', x, y } (game coordinates), { type:'swipe', dir }, or { type:'key', key, down }.
import { byId, GAMES } from './catalog.js';
import { store, SKINS, skinColor, GLOBAL_BADGES } from './store.js';
import { sfx } from './sfx.js';

const id = new URLSearchParams(location.search).get('g'); const info = byId(id);
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
if (!info) location.replace('/');
document.title = info.name + ' · Bored Games';
document.documentElement.style.setProperty('--gc', info.color);
$('[data-title]').textContent = info.name; $('[data-best]').textContent = store.best(id);
const cv = $('canvas'), g = cv.getContext('2d'); const stage = $('.stage');
let mod, game, W = 600, H = 900, score = 0, state = 'menu', last = 0, t = 0, dpr = 1, raf = 0;

function fit() {
  const r = stage.getBoundingClientRect(); const s = Math.min(r.width / W, r.height / H); const w = Math.floor(W * s), h = Math.floor(H * s);
  dpr = Math.min(2.5, window.devicePixelRatio || 1); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv._s = s;
}
addEventListener('resize', fit);
const api = {
  get W() { return W; }, get H() { return H; },
  score: () => score,
  setScore(n) { score = Math.max(0, Math.round(n)); $('[data-score]').textContent = score; },
  addScore(n) { api.setScore(score + n); const el = $('[data-score]'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); },
  hud(text) { $('[data-hud]').textContent = text || ''; },
  over(stats = {}) { if (state === 'play') endGame(stats); },
  sfx, skin: () => skinColor(t), rnd: Math.random,
  vibrate(ms) { try { navigator.vibrate?.(ms); } catch {} },
};

// ---------- input: touch / mouse / keyboard, plus swipes ----------
const toGame = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
let sw = null;
cv.addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.unlock(); if (state !== 'play') return; cv.setPointerCapture?.(e.pointerId); const p = toGame(e); sw = { x: e.clientX, y: e.clientY, t: performance.now() }; game.input?.({ type: 'down', ...p }); });
cv.addEventListener('pointermove', (e) => { if (state !== 'play') return; game.input?.({ type: 'move', ...toGame(e), pressed: e.buttons > 0 || e.pointerType === 'touch' }); });
cv.addEventListener('pointerup', (e) => {
  if (state !== 'play') return; game.input?.({ type: 'up', ...toGame(e) });
  if (sw) { const dx = e.clientX - sw.x, dy = e.clientY - sw.y; if (Math.hypot(dx, dy) > 28 && performance.now() - sw.t < 600) game.input?.({ type: 'swipe', dir: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up') }); sw = null; }
});
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', ' ': 'action', Enter: 'action' };
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p') { togglePause(); return; }
  const k = KEYS[e.key]; if (!k) return; e.preventDefault();
  if (state === 'menu' || state === 'over') { if (k === 'action' && !e.repeat) start(); return; }
  if (state === 'play' && !e.repeat) game.input?.({ type: 'key', key: k, down: true });
});
addEventListener('keyup', (e) => { const k = KEYS[e.key]; if (k && state === 'play') game.input?.({ type: 'key', key: k, down: false }); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') togglePause(); });

// ---------- loop ----------
function loop(now) {
  raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt;
  if (state === 'play') game.update(dt);
  if (game) { g.setTransform(dpr * cv._s, 0, 0, dpr * cv._s, 0, 0); game.draw(g, t); }
}
function overlay(html, cls = '') { const o = $('[data-over]'); o.className = 'overlay show ' + cls; o.innerHTML = html; }
function hideOverlay() { $('[data-over]').className = 'overlay'; }
function menu() {
  state = 'menu';
  overlay('<div class="card howto"><div class="gtile">' + info.icon + '</div><h1>' + esc(info.name) + '</h1><p class="tag">' + esc(info.tag) + '</p><ul>' + (mod.howto || []).map(l => '<li>' + l + '</li>').join('') + '</ul>'
    + '<button class="btn play" data-act="start">PLAY</button><div class="bestline">Your best: <b>' + store.best(id) + '</b></div></div>');
}
function start() {
  sfx.unlock(); hideOverlay(); api.setScore(0); api.hud(''); game = mod.create(api); state = 'play'; $('[data-pause]').hidden = false;
}
function togglePause() {
  if (state === 'play') { state = 'paused'; overlay('<div class="card small"><h2>Paused</h2><button class="btn play" data-act="resume">RESUME</button><button class="btn ghost" data-act="restart">Restart</button><a class="btn ghost" href="/">All games</a></div>'); }
  else if (state === 'paused') { hideOverlay(); state = 'play'; last = 0; }
}
function endGame(stats) {
  state = 'over'; $('[data-pause]').hidden = true; sfx.over(); api.vibrate(60);
  const newBest = store.record(id, score); $('[data-best]').textContent = store.best(id);
  // badges: this game's, then the site-wide ones; a colour unlocks every few badges
  const before = store.badgeCount(); const got = [];
  for (const b of mod.badges || []) if (!store.hasBadge(id + ':' + b.id) && b.test(stats, score)) { store.award(id + ':' + b.id); got.push(b); }
  for (const b of GLOBAL_BADGES) if (!store.hasBadge(b.id) && b.test(GAMES.map(x => x.id))) { store.award(b.id); got.push(b); }
  const skin = SKINS.find(s => s.need > before && s.need <= store.badgeCount());
  if (got.length) setTimeout(() => sfx.badge(), 500);
  const name = store.get().name || '';
  overlay('<div class="card over"><div class="ovlbl">' + (newBest && score > 0 ? 'NEW BEST!' : 'GAME OVER') + '</div><div class="bigscore">' + score + '</div><div class="bestline">Best: <b>' + store.best(id) + '</b></div>'
    + (got.length ? '<div class="badges">' + got.map(b => '<div class="badge"><span class="bi">★</span><div><b>' + esc(b.name) + '</b><small>' + esc(b.desc) + '</small></div></div>').join('') + '</div>' : '')
    + (skin ? '<div class="unlock">New color unlocked: <b style="color:' + (skin.c === 'rainbow' ? '#fff' : skin.c) + '">' + skin.name + '</b>. Pick it on the home page.</div>' : '')
    + '<div class="lb" data-lb hidden><div class="lbh"><b>Leaderboard</b><span class="lbtabs"><button class="on" data-act="lbtab" data-v="today">Today</button><button data-act="lbtab" data-v="all">All time</button></span></div>'
    + (score > 0 ? '<form class="post" data-post><input maxlength="12" placeholder="Your name" value="' + esc(name) + '" data-name autocomplete="nickname"><button class="btn small" type="submit">Post score</button></form>' : '') + '<ol data-lbl></ol></div>'
    + '<div class="row"><button class="btn play" data-act="start">PLAY AGAIN</button><a class="btn ghost" href="/">All games</a></div></div>', 'shown');
  loadBoard();
}
// ---------- leaderboard ----------
let board = null, tab = 'today';
async function loadBoard() {
  try { const r = await fetch('/api/scores?g=' + id, { cache: 'no-store' }); if (!r.ok) return; board = await r.json(); $('[data-lb]').hidden = false; drawBoard(); } catch {}
}
function drawBoard(mine) {
  const list = board?.[tab] || []; const ol = $('[data-lbl]'); if (!ol) return;
  ol.innerHTML = list.length ? list.slice(0, 10).map((r, i) => '<li class="' + (mine && r.n === mine.n && r.s === mine.s ? 'me' : '') + '"><span>' + (i + 1) + '</span><b>' + esc(r.n) + '</b><em>' + r.s + '</em></li>').join('') : '<li class="empty">No scores yet. Be the first!</li>';
}
document.addEventListener('submit', async (e) => {
  if (!e.target.matches('[data-post]')) return; e.preventDefault();
  const n = e.target.querySelector('[data-name]').value.trim().slice(0, 12); if (!n) return; store.set('name', n);
  const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Posting...';
  try { const r = await fetch('/api/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ g: id, n, s: score }) });
    if (r.ok) { board = await r.json(); e.target.remove(); drawBoard({ n, s: score }); } else { btn.textContent = 'Try again'; btn.disabled = false; } } catch { btn.textContent = 'Try again'; btn.disabled = false; }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'start' || a === 'restart') start(); else if (a === 'resume') togglePause(); else if (a === 'pause') togglePause();
  else if (a === 'sound') { store.set('sound', !store.get().sound); b.classList.toggle('off', !store.get().sound); sfx.tap(); }
  else if (a === 'lbtab') { tab = b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); drawBoard(); }
});
$('[data-act="sound"]').classList.toggle('off', !store.get().sound);
// ---------- boot ----------
(async () => {
  mod = (await import('./games/' + id + '.js')).default; [W, H] = mod.size || [600, 900]; fit();
  game = mod.create({ ...api, demo: true }); // draws the board behind the how-to card
  menu(); raf = requestAnimationFrame(loop);
  window.__bg = { get state() { return state; }, get score() { return score; }, game: () => game, start, end: (s) => api.over(s) };
})();

// Bored Games home page: category filter, game grid with your best scores, colours, badges.
import { GAMES, CATS } from './catalog.js';
import { store, SKINS, GLOBAL_BADGES } from './store.js';
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let cat = 'all';
function grid() {
  $('[data-cats]').innerHTML = CATS.filter(c => c.id === 'all' || GAMES.some(g => g.cat === c.id)).map(c => '<button class="' + (c.id === cat ? 'on' : '') + '" data-cat="' + c.id + '">' + c.name + '</button>').join('');
  $('[data-grid]').innerHTML = GAMES.filter(g => cat === 'all' || g.cat === cat).map(g => '<a class="gcard" href="/play/?g=' + g.id + '" style="--gc:' + g.color + '"><div class="gtile">' + g.icon + '</div>'
    + (store.plays(g.id) ? '' : '<span class="new">NEW</span>') + '<h3>' + esc(g.name) + '</h3><p>' + esc(g.tag) + '</p><div class="meta"><span>' + (store.plays(g.id) ? store.plays(g.id) + ' plays' : 'Not played yet') + '</span><span>Best <b>' + store.best(g.id) + '</b></span></div></a>').join('');
}
async function badgesPanel() {
  const n = store.badgeCount(); const S = store.get();
  $('[data-me]').innerHTML = '★ <b>' + n + '</b> badges';
  $('[data-stats]').innerHTML = '<span><b>' + GAMES.length + '</b> games</span><span><b>' + store.totalPlays() + '</b> played by you</span>';
  $('[data-skins]').innerHTML = '<h2>Your color <small>unlock more by earning badges</small></h2><div class="skins">' + SKINS.map(s => '<button data-skin="' + s.id + '" class="' + (S.skin === s.id ? 'on' : '') + '"' + (n < s.need ? ' disabled' : '') + '><i style="background:' + (s.c === 'rainbow' ? 'conic-gradient(red,orange,yellow,lime,cyan,blue,violet,red)' : s.c) + '"></i>' + s.name + (n < s.need ? ' · ' + s.need + '★' : '') + '</button>').join('') + '</div>';
  // every badge: site-wide ones, then each game's (loaded from the game files)
  const all = GLOBAL_BADGES.map(b => ({ ...b, key: b.id, game: '' }));
  for (const g of GAMES) { try { const m = (await import('./games/' + g.id + '.js')).default; for (const b of m.badges || []) all.push({ ...b, key: g.id + ':' + b.id, game: g.name }); } catch {} }
  const got = all.filter(b => store.hasBadge(b.key)).length;
  $('[data-badges]').innerHTML = '<h2>Badges <small>' + got + ' of ' + all.length + '</small></h2><div class="blist">' + all.map(b => '<div class="bitem' + (store.hasBadge(b.key) ? ' got' : '') + '"><span class="bi">★</span><div><b>' + esc(b.name) + '</b><small>' + (b.game ? esc(b.game) + ': ' : '') + esc(b.desc) + '</small></div></div>').join('') + '</div>';
}
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-cat]'); if (c) { cat = c.dataset.cat; grid(); return; }
  const s = e.target.closest('[data-skin]'); if (s && !s.disabled) { store.set('skin', s.dataset.skin); badgesPanel(); }
});
grid(); badgesPanel();

// Game flow UI shared by the TV and phones: Single game vs Game Night, between-game leaderboard, final-screen buttons.
import { avatar, esc, ICON } from './art.js';
export const FLOW = { single: 'Single game', night: 'Game Night' };
// host picker (lobby). big = TV sizes
export function flowPicker(s, lens = [3, 5, 7]) {
  const locked = s.night.games > 0;
  let h = '<div class="flowpick"><div class="lbl small">How are we playing?</div><div class="seg flowseg">'
    + Object.entries(FLOW).map(([k, v]) => '<button class="' + (s.flow === k ? 'on' : '') + '" data-act="flow" data-v="' + k + '"' + (locked && s.flow !== k ? ' disabled' : '') + '>' + v + '<small>' + (k === 'single' ? 'One game, crown a winner' : 'A series, points add up') + '</small></button>').join('') + '</div>';
  if (s.flow === 'night') h += '<div class="lbl small">Games tonight' + (locked ? ' <span class="tagnote">game ' + Math.min(s.night.games + 1, s.nightLen) + ' of ' + s.nightLen + ' next</span>' : '') + '</div><div class="seg">' + lens.map(n => '<button class="' + (s.nightLen === n ? 'on' : '') + '" data-act="nightlen" data-v="' + n + '"' + (n <= s.night.games ? ' disabled' : '') + '>' + n + ' games</button>').join('') + '</div>';
  return h + '</div>';
}
// Leaderboard shown after each game of a Game Night. size: avatar px
export function nightBoard(s, size = 30) {
  if (s.flow !== 'night' || !s.night.games) return '';
  const last = s.night.last || {}; const ps = s.players.slice().sort((a, b) => (b.night - a.night) || ((last[b.id] || 0) - (last[a.id] || 0)));
  let place = 0, prev = null;
  const rows = ps.map((p, i) => { if (p.night !== prev) { place = i + 1; prev = p.night; } return '<li class="' + (place === 1 && p.night > 0 ? 'lead' : '') + '"><span class="rk">' + place + '</span>' + avatar(p, size) + '<span class="nm">' + esc(p.name) + '</span>' + (last[p.id] ? '<em>+' + last[p.id] + '</em>' : '<em class="z">+0</em>') + '<b>' + p.night + '</b></li>'; }).join('');
  const done = s.night.done;
  return '<div class="nboard"><div class="nbh"><span>' + ICON.trophy + ' GAME NIGHT</span><span>' + (done ? 'Final game done' : 'After game ' + s.night.games + ' of ' + s.nightLen) + '</span></div><ol>' + rows + '</ol><div class="nbn">1st 10 · 2nd 8 · 3rd 6 · 4th 5 · 5th 4 · 6th 3 · 7th 2 · 8th 1</div></div>';
}
// Final-screen buttons for the host. again: label for replaying the same game
export function finButtons(s, again = 'Play again', endCls = 'ghost') {
  if (s.flow === 'night' && s.night.done) return '<div class="finbtns"><button class="btn gold" data-act="endnight">' + ICON.trophy + ' Crown the champion</button></div>';
  if (s.flow === 'night') return '<div class="finbtns"><button class="btn green" data-act="lobby">Next game (' + (s.night.games + 1) + ' of ' + s.nightLen + ')</button><button class="btn purple" data-act="again">' + again + ' (counts as game ' + (s.night.games + 1) + ')</button><button class="btn ' + endCls + '" data-act="endnight">End night early</button></div>';
  return '<div class="finbtns"><button class="btn green" data-act="again">' + again + '</button><button class="btn purple" data-act="lobby">Back to lobby</button></div>';
}

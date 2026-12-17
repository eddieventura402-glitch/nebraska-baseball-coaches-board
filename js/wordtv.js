// TV screens for Doodle Dash and Forehead Frenzy (1920x1080 stage). Loaded on demand when one of them starts.
// The TV hosts the room, so it reads the simulation directly: live strokes from sim.log, the Forehead Frenzy card from sim.card.
// One requestAnimationFrame loop (board + timer only); DOM is patched only when the public state changes.
import { avatar, esc } from './art.js';
import { sfx } from './sfx.js';
import { gameName } from './engine.js';
import { StrokeBoard, blanks, WICON, HEAD_ART, EASEL_ART, ready } from './wordart.js';
import { DOODLE } from './games/doodle.js';
export { ready };
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : '';
const fit = (w) => { const n = (w || '').length; return n <= 6 ? 210 : n <= 9 ? 170 : n <= 13 ? 132 : n <= 18 ? 104 : 86; };

export function mountWordTV(stage, room) {
  const game = room.s.play.game; const D = game === 'doodle'; let st = null; let raf = 0; let lastSec = -1; let killed = false;
  stage.innerHTML = '<div class="wgv tvw ' + game + '"><header class="th ph"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag" data-title></div></div>'
    + '<div class="hright"><div class="pill" data-turn></div><div class="pill wclock" data-clock>' + WICON.clock + '<b>0</b></div></div><button class="tvend" data-act="endgame">End game</button></header>'
    + (D ? '<main class="wmain dd"><section class="dleft"><div class="dtop" data-top></div><div class="dboard"><canvas></canvas><div class="dover" data-over></div></div></section>'
      + '<aside class="dside"><div class="panel wcard" data-who></div><div class="panel sboard" data-score></div><div class="panel feed" data-feed></div></aside></main>'
      : '<main class="wmain fh"><section class="fcenter"><div class="fwho" data-who></div><div class="fcard" data-card></div><div class="ftally" data-tally></div></section>'
      + '<aside class="dside"><div class="panel sboard" data-score></div></aside></main>') + '</div>';
  const q = (k) => stage.querySelector('[data-' + k + ']');
  const el = { title: q('title'), turn: q('turn'), clock: q('clock'), who: q('who'), score: q('score'), feed: q('feed'), top: q('top'), over: q('over'), card: q('card'), tally: q('tally') };
  let board = null, idx = 0, dv = null;
  if (D) { board = new StrokeBoard(stage.querySelector('canvas'), { glow: 1 }); board.cssSize = false; board.size(640, 800, 1.5); }
  const who = () => Object.fromEntries((st?.players || []).map(p => [p.id, p]));
  const onEv = (evs) => {
    for (const e of evs) {
      if (e.e === 'solve' || e.e === 'got') sfx.correct(); else if (e.e === 'pass') sfx.wrong(); else if (e.e === 'turn') sfx.whoosh();
      else if (e.e === 'go') sfx.beep(true); else if (e.e === 'hint' || e.e === 'close') sfx.lock(); else if (e.e === 'reveal' && !e.n && e.why === 'time') sfx.wrong();
    }
  };
  room.rtListeners ||= new Set(); room.rtListeners.add(onEv);
  const frame = () => {
    if (killed) return; raf = requestAnimationFrame(frame); if (document.hidden) return;
    const sim = room.rt?.sim; if (!sim) return;
    if (board) { if (sim.turn !== dv || sim.log.length < idx) { dv = sim.turn; idx = 0; board.reset(); } while (idx < sim.log.length) board.apply(sim.log[idx++]); }
    const sec = Math.max(0, Math.ceil(sim.clock));
    if (sec !== lastSec) { lastSec = sec; el.clock.querySelector('b').textContent = sec; const live = sim.stage === 'draw' || sim.stage === 'live'; el.clock.classList.toggle('hot', live && sec <= 10);
      if (live && sec <= 5 && sec > 0) sfx.tick(); if (sim.stage === 'count' && sec > 0) sfx.beep(false); }
  };
  raf = requestAnimationFrame(frame);
  const scoreboard = (p, w, mark) => {
    const teams = p.mode === 'teams'; const ids = p.players.slice().sort((a, b) => (p.score[b] - p.score[a]));
    let h = '<div class="sbh lbl">' + (teams ? 'Red vs Blue' : 'Scores') + '</div>';
    if (teams) h += '<div class="tsum"><div class="r"><span>RED</span><b>' + fmt(p.teamScore?.red) + '</b></div><div class="b"><span>BLUE</span><b>' + fmt(p.teamScore?.blue) + '</b></div></div>';
    return h + '<ol>' + ids.map(id => { const x = w[id]; if (!x) return ''; return '<li class="' + (teams && x.team ? x.team : '') + (x.connected ? '' : ' away') + '">' + avatar(x, 44, { teamRing: teams }) + '<span class="nm">' + esc(x.name) + '</span>' + mark(id) + '<b>' + fmt(p.score[id]) + '</b></li>'; }).join('') + '</ol>';
  };
  function update(s) {
    st = s; const p = s.play; const w = who(); const sim = room.rt?.sim;
    el.title.textContent = gameName(game).toUpperCase() + ' · ' + (p.mode === 'teams' ? 'RED VS BLUE' : D ? 'EVERYONE GUESSES' : 'EVERYONE GIVES CLUES') + (D ? '' : ' · ' + (p.deck || '').toUpperCase());
    el.turn.innerHTML = p.turn >= 0 ? 'Turn <b>' + Math.min(p.turn + 1, p.turns) + '</b> of ' + p.turns : 'Get ready';
    if (D) updDoodle(p, w); else updHead(p, w, sim);
  }
  function updDoodle(p, w) {
    const dr = w[p.drawer]; const teams = p.mode === 'teams';
    el.top.innerHTML = p.mask ? blanks(p.mask, 'tvb') + '<div class="dmeta">' + (p.cat ? '<span class="chip">' + esc(p.cat) + '</span>' : '') + '<span class="cnt">' + p.mask.replace(/[^_a-z0-9]/gi, '').length + ' letters</span></div>' : '<div class="dmeta big">' + (p.stage === 'pick' && dr ? esc(dr.name) + ' is picking a word...' : 'Get your guesses ready!') + '</div>';
    el.who.innerHTML = dr ? '<div class="wrow">' + avatar(dr, 76, { teamRing: teams }) + '<div><div class="lbl">' + (p.stage === 'pick' ? 'Up next' : 'Drawing now') + '</div><div class="wn">' + esc(dr.name) + '</div><div class="ws">' + (teams ? cap(p.team) + ' team guesses' : 'Everyone else guesses') + ' on their phone</div></div>' + WICON.pencil + '</div>' : '<div class="wrow"><div><div class="lbl">Doodle Dash</div><div class="wn">Get ready!</div></div></div>';
    el.score.innerHTML = scoreboard(p, w, id => id === p.drawer ? '<i class="mk pen">' + WICON.pencil + '</i>' : p.solved?.[id] != null ? '<i class="mk ok">GOT IT</i>' : '<i class="mk"></i>');
    el.feed.innerHTML = '<div class="sbh lbl">Guesses</div>' + (p.feed?.length ? p.feed.slice(-7).map(f => { const x = w[f.pid]; const nm = esc(x?.name || '?'); return f.ok ? '<div class="fd ok"><b>' + nm + '</b> got it! <em>+' + f.pts + '</em></div>' : f.close ? '<div class="fd close"><b>' + nm + '</b> is so close!</div>' : '<div class="fd"><b>' + nm + '</b> ' + esc(f.text) + '</div>'; }).join('') : '<div class="fd dim">Type guesses on your phone. Wrong guesses show up here.</div>');
    let ov = '';
    if (p.stage === 'intro') ov = '<div class="ovc"><div class="art">' + EASEL_ART + '</div><div class="ovt">Get ready to doodle!</div><div class="ovs">' + (teams ? 'Teams take turns. Guess your teammate\'s drawing.' : 'Everyone draws once. Faster guesses score more.') + '</div></div>';
    else if (p.stage === 'pick') ov = '<div class="ovc"><div class="art">' + EASEL_ART + '</div><div class="ovt">' + esc(w[p.drawer]?.name || '') + ' is picking a word</div><div class="ovs">Drawer: check your phone. No peeking, everyone else!</div></div>';
    else if (p.stage === 'reveal' && p.reveal) {
      const sol = Object.entries(p.solved || {}).sort((a, b) => a[1] - b[1]).map(([id]) => w[id]).filter(Boolean);
      ov = '<div class="ovc rev"><div class="lbl">' + (p.reveal.why === 'away' ? 'The drawer left' : p.reveal.why === 'all' ? 'Everybody got it!' : 'Time\'s up!') + '</div>' + (p.reveal.word ? '<div class="ovw">' + esc(p.reveal.word.toUpperCase()) + '</div>' : '')
        + '<div class="ovsol">' + (sol.length ? sol.map(x => '<span class="m">' + avatar(x, 40, { teamRing: teams }) + esc(x.name) + '<em>+' + (p.reveal.pts?.[x.id] || 0) + '</em></span>').join('') : '<span class="none">Nobody got it this time</span>') + '</div>'
        + (p.reveal.pts?.[p.drawer] ? '<div class="ovs">' + esc(w[p.drawer]?.name || '') + ' earns +' + p.reveal.pts[p.drawer] + ' for the drawing</div>' : '') + '</div>';
    }
    el.over.innerHTML = ov; el.over.classList.toggle('show', !!ov);
  }
  function updHead(p, w, sim) {
    const g = w[p.guesser]; const teams = p.mode === 'teams';
    el.who.innerHTML = g ? avatar(g, 64, { teamRing: teams }) + '<div><div class="wn">' + esc(g.name) + (teams ? ' <span class="tm ' + p.team + '">' + cap(p.team) + ' team</span>' : '') + '</div><div class="ws">' + (p.stage === 'live' ? 'is guessing. Give clues, don\'t say the word!' : p.stage === 'recap' ? 'finished the turn' : 'is up next') + '</div></div>' : '';
    let card = '';
    if (p.stage === 'intro') card = '<div class="fc ready"><div class="art">' + HEAD_ART + '</div><div class="ft">Forehead Frenzy!</div><div class="fs">The guesser faces away from the TV with their phone on their forehead. Everyone else sees the word and gives clues.</div></div>';
    else if (p.stage === 'ready') card = '<div class="fc ready"><div class="art">' + HEAD_ART + '</div><div class="ft">' + esc(g?.name || '') + ', you\'re up!</div><div class="fs">Turn your back to the TV, hold your phone on your forehead and tap I\'M READY.</div></div>';
    else if (p.stage === 'count') card = '<div class="fc count"><div class="ft">Clue givers, get ready!</div><div class="cd">' + Math.max(1, p.clock) + '</div></div>';
    else if (p.stage === 'live' && sim?.card) card = '<div class="fc live"><div class="fcat lbl">' + esc(sim.card.cat) + '</div><div class="fw" style="font-size:' + fit(sim.card.w) + 'px">' + esc(sim.card.w.toUpperCase()) + '</div><div class="fs">Describe it or act it out. Don\'t say the word!</div></div>';
    else if (p.stage === 'recap' && p.recap) card = '<div class="fc recap"><div class="ft">' + esc(g?.name || '') + ' got ' + p.tally.got + (p.tally.got === 1 ? ' word' : ' words') + (p.why === 'away' ? ' (left the game)' : '') + '</div><div class="rl">' + (p.recap.length ? p.recap.map(c => '<span class="' + (c.ok ? 'ok' : 'no') + '">' + esc(c.w) + '</span>').join('') : '<span class="no">No cards this turn</span>') + '</div></div>';
    el.card.innerHTML = card; el.card.className = 'fcard ' + p.stage;
    el.tally.innerHTML = ['live', 'recap'].includes(p.stage) ? '<div class="tg">GOT IT <b>' + p.tally.got + '</b></div><div class="tp">PASSED <b>' + p.tally.pass + '</b></div>' : '';
    el.score.innerHTML = scoreboard(p, w, id => id === p.guesser ? '<i class="mk pen">UP</i>' : '<i class="mk"></i>');
  }
  function destroy() { killed = true; cancelAnimationFrame(raf); room.rtListeners?.delete(onEv); }
  return { update, destroy };
}

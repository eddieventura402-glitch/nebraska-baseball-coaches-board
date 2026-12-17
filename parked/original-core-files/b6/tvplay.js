// TV view for the real-time games. The TV hosts the room, so it draws straight from the simulation at 60 fps.
import { avatar, esc, ICON } from './art.js';
import { sfx } from './sfx.js';
import { FX, drawRally, drawHop, colorOf } from './games/draw.js';
import { course, HOP } from './games/hop.js';
import { nightBoard, finButtons } from './flow.js';

const TITLE = { rally: 'NEON RALLY', hop: 'GLOW HOPPER', sled: 'SLED DASH' };
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : '';
const clock = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

export function mountPlay(stage, room) {
  if (room.s.play?.game === 'sled') { // Sled Dash board + art load only when the game starts (dynamic import)
    let ctl = null, last = null, dead = false; stage.innerHTML = '<div class="center-msg"><div class="spinner"></div></div>';
    import('./sledplay.js').then(m => { if (dead) return; ctl = m.mountSledTv(stage, room); if (last) ctl.update(last); });
    return { update: (s) => { last = s; ctl?.update(s); }, destroy: () => { dead = true; ctl?.destroy(); } };
  }
  const fx = new FX(); let st = null; let raf = 0; let last = performance.now(); let lastCount = null; let gates = null;
  stage.innerHTML = '<div class="playv"><header class="th ph"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag" data-title></div></div><div class="hright" data-hud></div></header>'
    + '<div class="pcan"><canvas width="1920" height="900"></canvas><div class="pover" data-over></div><div class="lboard hidden" data-lb></div></div><div class="pstrip" data-strip></div></div>';
  const cv = stage.querySelector('canvas'); const c = cv.getContext('2d');
  const over = stage.querySelector('[data-over]'), hud = stage.querySelector('[data-hud]'), strip = stage.querySelector('[data-strip]'), lb = stage.querySelector('[data-lb]');
  const who = () => Object.fromEntries((st?.players || []).map(p => [p.id, p]));
  let hopMap = null;
  const onEv = (evs) => {
    const sim = room.rt?.sim; if (!sim || !st?.play) return; const w = who();
    for (const e of evs) {
      if (st.play.game === 'rally') {
        if (e.e === 'hit') { sfx.bounce(Math.min(10, e.n || 0)); fx.burst(e.x, e.y, colorOf(w[e.pid], st.play.mode), 8, 280); }
        else if (e.e === 'smash') { sfx.smash(); fx.burst(e.x, e.y, '#ffd23f', 20, 560); fx.shake(.35); }
        else if (e.e === 'wall') sfx.wall();
        else if (e.e === 'goal') { sfx.goal(); fx.burst(e.x, e.y, '#ff7ad9', 34, 620); fx.shake(.7); const sc = e.scorer && w[e.scorer]; fx.pop(e.golden ? 'GOLDEN POINT!' : sc ? sc.name.toUpperCase() + ' SCORES!' : 'POINT!', sim.W / 2, sim.H / 2 - 40, '#ffd23f', 64); }
        else if (e.e === 'golden') { sfx.beep(true); fx.pop('TIME! NEXT POINT WINS', sim.W / 2, sim.H / 2, '#55e6ff', 60); }
      } else {
        const i = sim.players.indexOf(e.pid);
        if (e.e === 'gate' && e.close) { const q = w[e.pid]; if (hopMap) { const [x, y] = [sim.X + HOP.x0, sim.ps[i].y]; fx.pop('CLOSE!', x, y - 70, '#55e6ff', 40); } sfx.close(); }
        else if (e.e === 'gate') { sfx.gate(); }
        else if (e.e === 'crash') { sfx.crash(); fx.burst(e.x, e.y, colorOf(w[e.pid], st.play.mode), 26, 520); fx.shake(.25); fx.pop((w[e.pid]?.name || '').toUpperCase() + ' OUT', e.x, e.y - 60, '#ff7ad9', 40); }
        else if (e.e === 'last') { const q = w[e.pid]; if (q) fx.pop(q.name.toUpperCase() + ' IS LAST UP!', sim.X + HOP.x0 + 300, 160, '#ffd23f', 52); }
      }
      if (e.e === 'go') sfx.beep(true);
    }
  };
  room.rtListeners ||= new Set(); room.rtListeners.add(onEv);
  const frame = () => {
    raf = requestAnimationFrame(frame); const now = performance.now(); const dt = Math.min(.05, (now - last) / 1000); last = now; fx.update(dt);
    const sim = room.rt?.sim; if (!sim || !st?.play) return; const w = who();
    if (st.play.game === 'rally') drawRally(c, cv.width, cv.height, st.play.layout, sim.snap(), w, { teamMode: st.play.mode, labels: true, fx, pad: 24, score: sim.sideScore });
    else {
      if (!gates || gates.seed !== st.play.layout.seed) { gates = course(st.play.layout.seed); gates.seed = st.play.layout.seed; }
      const list = sim.ps.map((q, i) => ({ id: q.id, name: w[q.id]?.name || '', color: colorOf(w[q.id], st.play.mode), stagger: 0 }));
      hopMap = drawHop(c, cv.width, cv.height, gates, sim.snap(), list, { x0: 0.28, tags: true, fx });
    }
    let txt = '';
    if (sim.stage === 'countdown') txt = String(Math.ceil(sim.clock));
    else if (st.play.game === 'rally' ? (sim.liveAt != null && sim.t - sim.liveAt < 0.8) : sim.tl < 0.8) txt = 'GO!';
    if (txt !== lastCount) { lastCount = txt; over.innerHTML = txt ? '<div class="cd' + (txt === 'GO!' ? ' go' : '') + ' pop">' + txt + '</div>' : ''; if (txt && txt !== 'GO!') sfx.beep(false); }
  };
  raf = requestAnimationFrame(frame);
  function update(s) {
    st = s; const p = s.play; const w = who();
    stage.querySelector('[data-title]').textContent = TITLE[p.game] + ' · ' + (p.mode === 'teams' ? 'RED VS BLUE' : p.game === 'rally' ? 'VERSUS' : p.mode === '1v1' ? '1V1' : 'EVERYONE FLIES');
    if (p.game === 'rally') {
      lb.classList.add('hidden');
      const side = (sd) => p.layout.segs.filter(x => x.side === sd).map(x => w[x.pid]).filter(Boolean);
      const lab = (sd) => p.mode === 'teams' ? (sd === 'L' ? 'RED' : 'BLUE') : esc(side(sd)[0]?.name || '');
      hud.innerHTML = '<div class="sb ' + (p.mode === 'teams' ? 'r' : '') + '"><span>' + lab('L') + '</span><b>' + p.sideScore.L + '</b></div><i class="vs">VS</i><div class="sb ' + (p.mode === 'teams' ? 'b' : '') + '"><span>' + lab('R') + '</span><b>' + p.sideScore.R + '</b></div>'
        + (p.golden ? '<div class="pill warn">Next point wins</div>' : '<div class="pill clockp">' + ICON.bolt + ' <b>' + clock(p.clock) + '</b> · to ' + p.target + '</div>');
      strip.innerHTML = p.players.map(id => { const q = w[id]; if (!q) return ''; return '<div class="sp' + (q.connected ? '' : ' away') + '">' + avatar(q, 46, { teamRing: p.mode === 'teams' }) + '<div><b>' + esc(q.name) + '</b><span>' + (p.score[id] || 0) + ' points · ' + (p.returns[id] || 0) + ' returns</span></div></div>'; }).join('')
        + '<div class="hint2">Slide your thumb on your phone to move · flick up or tap SMASH for a power hit</div>';
    } else {
      const ids = p.players.slice().sort((a, b) => (p.hops[b] - p.hops[a]) || ((p.alive[b] ? 1 : 0) - (p.alive[a] ? 1 : 0)));
      const alive = ids.filter(id => p.alive[id]).length;
      hud.innerHTML = '<div class="pill"><b>' + alive + '</b> of ' + ids.length + ' still flying</div><div class="pill">Best <b>' + p.best + '</b></div>';
      lb.classList.remove('hidden');
      lb.innerHTML = '<div class="lbh">LEADERBOARD</div>' + ids.map((id, i) => { const q = w[id]; if (!q) return ''; return '<div class="lbr' + (p.alive[id] ? '' : ' out') + (p.mode === 'teams' && q.team ? ' ' + q.team : '') + '"><em>' + (i + 1) + '</em>' + avatar(q, 38, { teamRing: p.mode === 'teams' }) + '<span class="lbn">' + esc(q.name) + '</span><b>' + p.hops[id] + '</b>' + (p.alive[id] ? '' : '<i>OUT</i>') + '</div>'; }).join('');
      if (p.mode === 'teams') { const avg = (t) => { const xs = p.players.filter(id => p.teamOf[id] === t); return xs.length ? (xs.reduce((a, id) => a + p.hops[id], 0) / xs.length).toFixed(1) : '0'; }; hud.innerHTML += '<div class="sb r"><span>RED avg</span><b>' + avg('red') + '</b></div><div class="sb b"><span>BLUE avg</span><b>' + avg('blue') + '</b></div>'; }
      strip.innerHTML = '<div class="hint2 wide">Tap your phone to hop through the gates. Crash and you\'re out: watch until the last flyer goes down. Highest score wins.</div>';
    }
  }
  function destroy() { cancelAnimationFrame(raf); room.rtListeners?.delete(onEv); }
  return { update, destroy };
}

// Final screen for both games (HTML, uses the trivia standings styles).
export function playFinal(s) {
  const p = s.play; const w = Object.fromEntries(s.players.map(q => [q.id, q]));
  const ranked = p.ranked || p.players;
  let win = '';
  if (p.mode === 'teams' && p.teams) { const t = p.teams; const wn = t.redPlace === t.bluePlace ? null : t.redPlace === 1 ? 'red' : 'blue'; win = wn ? '<div class="winner ' + wn + '">' + cap(wn) + ' team wins!</div>' : '<div class="winner">It\'s a tie!</div>'; }
  else { const first = ranked.filter(id => p.place?.[id] === 1).map(id => w[id]?.name).filter(Boolean); win = '<div class="winner">' + esc(first.join(' & ')) + (first.length > 1 ? ' tie!' : ' wins!') + '</div>'; }
  const detail = (id) => p.game === 'rally' ? (p.score?.[id] || 0) + ' points' : p.game === 'sled' ? fmt(p.score?.[id]) + ' pts' + (p.alive?.[id] ? ' · finished' : '') : (p.hops?.[id] || 0) + ' gates';
  const rows = ranked.map(id => { const q = w[id]; if (!q) return ''; return '<li class="' + (p.place[id] === 1 ? 'first' : '') + '"><span class="rk">' + p.place[id] + '</span>' + avatar(q, 56, { teamRing: p.mode === 'teams' }) + '<span class="nm">' + esc(q.name) + '<small>' + detail(id) + '</small></span><span class="pt">+' + fmt(p.pts[id]) + '</span></li>'; }).join('');
  const tsc = p.teams ? '<div class="tscore"><div class="r"><span>RED TEAM</span><b>' + (p.teams.redPlace === 1 ? '1st' : '2nd') + '</b><em>' + (s.flow === 'night' ? '+' + p.teams.red + ' each' : '') + '</em></div><div class="b"><span>BLUE TEAM</span><b>' + (p.teams.bluePlace === 1 ? '1st' : '2nd') + '</b><em>' + (s.flow === 'night' ? '+' + p.teams.blue + ' each' : '') + '</em></div></div>' : '';
  const sub = p.game === 'rally' ? '<div class="lbl">Final score ' + p.sideScore.L + ' - ' + p.sideScore.R + (p.golden ? ' · golden point' : '') + '</div>' : p.game === 'sled' ? '<div class="lbl">Best run ' + fmt(p.best) + ' pts</div>' : '<div class="lbl">Best flight ' + p.best + ' gates</div>';
  return '<div class="triv"><header class="th"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag">' + TITLE[p.game] + '</div></div><div class="hright"><div class="pill">ROOM <b>' + esc(s.code) + '</b></div></div></header>'
    + '<div class="stand pop"><div class="lbl">Final results · points added to tonight</div>' + win + sub + tsc + '<ol class="rank">' + rows + '</ol>'
    + (p.game === 'rally' && p.next?.length ? '<div class="nextup tvn"><span class="lbl">Next match</span>' + p.next.map(id => w[id] ? '<span class="m">' + avatar(w[id], 40, { teamRing: p.mode === 'teams' }) + esc(w[id].name) + '</span>' : '').join('') + '</div>' : '')
    + nightBoard(s, 40) + finButtons(s, p.game === 'rally' ? 'Next match' : p.game === 'sled' ? 'Ride again' : 'Fly again') + '</div></div>';
}

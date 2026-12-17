// Putt Party screens: TV view (draws straight from the host sim) and the phone controller/board.
// Phone: the whole hole fits the screen; pull back anywhere to aim (power = pull length), let go to putt.
import { avatar, esc, ICON } from '../art.js';
import { sfx } from '../sfx.js';
import { FX, Interp, colorOf } from './draw.js';
import { HOLES, GOLF } from './golf.js';
import { drawGolf, golfFit, lerpGolf } from './b4draw.js';

const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.max(0, s) % 60).padStart(2, '0');
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : (n % 10 < 4 ? n % 10 : 0)] || 'th');
export function scoreName(n, par) { if (n === 1) return 'HOLE IN ONE!'; const d = n - par; return d <= -3 ? 'ALBATROSS!' : d === -2 ? 'EAGLE!' : d === -1 ? 'BIRDIE!' : d === 0 ? 'PAR' : d === 1 ? 'BOGEY' : d === 2 ? 'DOUBLE BOGEY' : '+' + d; }
// strokes vs par over the holes a player has finished
export function relPar(p, id) { const card = p.cards?.[id] || []; let par = 0, tot = 0; card.forEach((v, i) => { if (v != null) { tot += v; par += HOLES[p.layout.holes[i]].par; } }); const r = tot - par; return r === 0 ? 'E' : (r > 0 ? '+' : '') + r; }
const ranked = (p) => p.players.slice().sort((a, b) => (p.total[a] - p.total[b]) || ((p.strokes[a] || 0) - (p.strokes[b] || 0)));
const teamAvg = (p, t) => { const xs = p.players.filter(id => p.teamOf[id] === t); return xs.length ? xs.reduce((a, id) => a + p.total[id], 0) / xs.length : 0; };
const statusOf = (p, id) => p.done?.[id] === 'cup' ? 'in' : p.done?.[id] === 'out' ? 'out' : '';

// ---------- TV ----------
export function mountTV(stage, room) {
  const fx = new FX(); let st = null, raf = 0, last = performance.now(), lastOver = null;
  stage.innerHTML = '<div class="playv golfv"><header class="th ph"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag" data-title></div></div><div class="hright" data-hud></div></header>'
    + '<div class="pcan"><canvas width="1920" height="900"></canvas><div class="gcard" data-card></div><div class="pover" data-over></div><div class="lboard" data-lb></div></div><div class="pstrip" data-strip></div></div>';
  const cv = stage.querySelector('canvas'), c = cv.getContext('2d'); const $ = (k) => stage.querySelector('[data-' + k + ']');
  const who = () => Object.fromEntries((st?.players || []).map(p => [p.id, p]));
  const onEv = (evs) => { const sim = room.rt?.sim; if (!sim || !st?.play) return; const w = who();
    for (const e of evs) { const q = w[e.pid]; const col = colorOf(q, st.play.mode);
      if (e.e === 'putt') sfx.tap(); else if (e.e === 'wall') sfx.wall(); else if (e.e === 'bump') { sfx.bounce(6); fx.burst(e.x, e.y, '#ff7ad9', 8, 260); }
      else if (e.e === 'splash') { sfx.crash(); fx.burst(e.x, e.y, '#55e6ff', 22, 360); fx.pop('SPLASH! +1', e.x, e.y - 30, '#55e6ff', 34); }
      else if (e.e === 'sink') { if (e.ace) { sfx.fanfare(); fx.shake(.6); fx.burst(e.x, e.y, '#ffd23f', 50, 640); } else sfx.correct(); fx.burst(e.x, e.y, col, 18, 380); fx.pop((q?.name || '').toUpperCase() + ' · ' + scoreName(e.n, e.par), e.x, e.y - 70, e.ace ? '#ffd23f' : col, e.ace ? 52 : 36); }
      else if (e.e === 'hurry' && q) fx.pop(q.name.toUpperCase() + ': 20 SECONDS!', 300, 500, '#ffd23f', 40);
      else if (e.e === 'go') sfx.beep(true); } };
  room.rtListeners ||= new Set(); room.rtListeners.add(onEv);
  const frame = () => { raf = requestAnimationFrame(frame); if (document.hidden) return; const now = performance.now(); const dt = Math.min(.05, (now - last) / 1000); last = now; fx.update(dt);
    const sim = room.rt?.sim; if (!sim || !st?.play) return; const w = who();
    const list = sim.ps.map(q => ({ id: q.id, name: w[q.id]?.name || '', color: colorOf(w[q.id], st.play.mode) }));
    drawGolf(c, cv.width, cv.height, sim.order[sim.hi], sim.snap(), list, { fx, tags: true, tagSize: 22, pad: 20, allSolid: true });
    const h = HOLES[sim.order[sim.hi]]; let over = '';
    if (sim.stage === 'countdown') over = '<div class="cd pop">' + Math.ceil(sim.clock) + '</div>';
    else if (sim.hstage === 'intro') over = '<div class="gintro pop"><small>HOLE ' + (sim.hi + 1) + ' OF ' + sim.order.length + '</small>' + esc(h.name) + '<em>PAR ' + h.par + '</em></div>';
    else if (sim.hstage === 'play' && sim.ht < 0.8) over = '<div class="cd go pop">GO!</div>';
    else if (sim.hstage === 'recap') { const xs = sim.ps.slice().sort((a, b) => a.card[sim.hi] - b.card[sim.hi]);
      over = '<div class="grecap pop"><div class="lbl">Hole ' + (sim.hi + 1) + ' · ' + esc(h.name) + ' · par ' + h.par + '</div>' + xs.slice(0, 8).map(q => '<div class="gr"><span class="nm">' + esc(w[q.id]?.name || '') + '</span><b>' + q.card[sim.hi] + '</b><em>' + scoreName(q.card[sim.hi], h.par) + '</em></div>').join('') + '</div>'; }
    if (over !== lastOver) { lastOver = over; $('over').innerHTML = over; if (sim.stage === 'countdown') sfx.beep(false); } };
  raf = requestAnimationFrame(frame);
  function update(s) {
    st = s; const p = s.play; const w = who(); const h = HOLES[p.layout.holes[p.hole]];
    $('title').textContent = 'PUTT PARTY · ' + (p.mode === 'teams' ? 'RED VS BLUE' : p.mode === '1v1' ? '1V1' : 'EVERYONE PUTTS');
    $('hud').innerHTML = '<div class="pill">Hole <b>' + (p.hole + 1) + '</b> of ' + p.holes + '</div><div class="pill">Par <b>' + h.par + '</b></div>'
      + (p.hstage === 'play' && p.stage === 'live' ? '<div class="pill clockp' + (p.clock <= 10 ? ' warn' : '') + '">' + ICON.bolt + ' <b>' + clock(p.clock) + '</b></div>' : '')
      + (p.mode === 'teams' ? '<div class="sb r"><span>RED avg</span><b>' + teamAvg(p, 'red').toFixed(1) + '</b></div><div class="sb b"><span>BLUE avg</span><b>' + teamAvg(p, 'blue').toFixed(1) + '</b></div>' : '');
    $('card').innerHTML = '<div class="gc-h">HOLE ' + (p.hole + 1) + ' <span>of ' + p.holes + '</span></div><div class="gc-n">' + esc(h.name) + '</div><div class="gc-p">PAR ' + h.par + '</div>'
      + '<div class="gc-dots">' + p.layout.holes.map((hi, i) => '<i class="' + (i < p.hole ? 'done' : i === p.hole ? 'cur' : '') + '">' + (i + 1) + '</i>').join('') + '</div>'
      + '<div class="gc-how"><b>On your phone</b>Pull back anywhere to aim. The longer the pull, the harder the putt. Let go to putt.</div><div class="gc-how"><b>Lowest total wins</b>Max ' + GOLF.maxShots + ' shots a hole. Water = +1 and back where you were.</div>';
    const ids = ranked(p);
    $('lb').innerHTML = '<div class="lbh">STROKES</div>' + ids.map((id, i) => { const q = w[id]; if (!q) return ''; const stt = statusOf(p, id);
      return '<div class="lbr' + (p.mode === 'teams' && q.team ? ' ' + q.team : '') + '"><em>' + (i + 1) + '</em>' + avatar(q, 38, { teamRing: p.mode === 'teams' }) + '<span class="lbn">' + esc(q.name) + '</span><span class="gst ' + stt + '">' + (stt === 'in' ? ICON.check : stt === 'out' ? 'MAX' : (p.strokes[id] || 0)) + '</span><b>' + p.total[id] + '</b></div>'; }).join('');
    const away = p.players.filter(id => w[id] && !w[id].connected).map(id => esc(w[id].name));
    $('strip').innerHTML = '<div class="hint2 wide">Everyone putts at the same time on their own ball. Other balls are ghosts: they pass right through.' + (away.length ? ' <b class="away-t">Reconnecting: ' + away.join(', ') + '</b>' : '') + '</div>';
  }
  function destroy() { cancelAnimationFrame(raf); room.rtListeners?.delete(onEv); }
  return { update, destroy };
}

// ---------- phone ----------
export function mountPhone(root, { send, getState, top }) {
  let st = getState().st; const you = getState().you; const play = st.play; const me = you.pid; const notv = st.mode === 'notv';
  const playing = play.players.includes(me); const idx = play.players.indexOf(me); const fx = new FX(); const interp = new Interp(70);
  const who = () => Object.fromEntries(st.players.map(p => [p.id, p])); const meP = () => who()[me] || { name: '?' };
  root.innerHTML = '<div class="bg"></div><div class="stage play golf' + (notv ? ' nt' : ' tvm') + (playing ? '' : ' spec') + '">' + top
    + '<div class="ghead"><div class="gh-l"><div class="gh-n" data-hn>HOLE 1</div><div class="gh-s" data-hs></div></div><div class="gh-r"><div class="gh-big"><b data-sk>0</b><span data-skl>strokes</span></div><div class="gh-tot" data-tot></div></div></div>'
    + '<div class="golfwrap" data-aim><canvas></canvas><div class="gmini" data-mini></div><div class="bcd" data-cd></div>' + (playing ? '<div class="ghint" data-hint>Pull back anywhere to aim<small>Let go to putt</small></div>' : '') + '</div>'
    + '<div class="gfoot">' + (playing ? '<div class="pmeter"><span>POWER</span><div class="pbar"><i data-pw></i></div></div>' : '') + '<div class="gstat" data-gst>Get ready</div></div></div>';
  const wrap = root.querySelector('.golfwrap'), cv = wrap.querySelector('canvas'), c = cv.getContext('2d'); let W = 0, H = 0, dpr = 1;
  const size = () => { const r = wrap.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
  requestAnimationFrame(size); addEventListener('resize', size);
  let aim = null, pending = 0, latest = null;
  const list = () => { const w = who(); return play.players.map(id => ({ id, name: w[id]?.name || '', color: colorOf(w[id], play.mode), me: id === me })); };
  let raf = 0, last = performance.now();
  const frame = () => { raf = requestAnimationFrame(frame); if (document.hidden) return; const now = performance.now(); fx.update(Math.min(.05, (now - last) / 1000)); last = now; if (!W) return;
    const snap = interp.sample(lerpGolf) || latest; const hi = snap ? play.layout.holes[snap.h] : play.layout.holes[st.play?.hole || 0];
    c.setTransform(dpr, 0, 0, dpr, 0, 0); drawGolf(c, W, H, hi, snap, list(), { fx, aim, pad: 6, tags: !playing || notv, tagSize: 26, fxScale: 1 }); };
  raf = requestAnimationFrame(frame);
  const myBall = () => latest?.b?.[idx];
  const canAim = () => playing && st.play?.stage === 'live' && latest?.hs === 'play' && myBall()?.[2] === 0 && performance.now() > pending;
  if (playing) {
    let id = null, sx = 0, sy = 0;
    const set = (e) => { const dx = sx - e.clientX, dy = sy - e.clientY, len = Math.hypot(dx, dy); const full = Math.max(120, Math.min(W, H) * 0.42);
      aim = len < 6 ? { a: aim?.a ?? -Math.PI / 2, p: 0 } : { a: Math.atan2(dy, dx), p: Math.min(1, len / full) };
      const pw = root.querySelector('[data-pw]'); if (pw) { pw.style.width = Math.round(aim.p * 100) + '%'; pw.className = aim.p > .8 ? 'hi' : aim.p > .5 ? 'mid' : ''; } };
    wrap.addEventListener('pointerdown', (e) => { e.preventDefault(); if (id != null) return; if (!canAim()) { if (myBall()?.[2] === 1) flash('WAIT FOR YOUR BALL', 700); return; }
      id = e.pointerId; try { wrap.setPointerCapture(id); } catch {} sx = e.clientX; sy = e.clientY; aim = { a: -Math.PI / 2, p: 0 }; root.querySelector('[data-hint]')?.classList.add('gone'); wrap.classList.add('on'); });
    wrap.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; e.preventDefault(); set(e); });
    const up = (e) => { if (e.pointerId !== id) return; id = null; wrap.classList.remove('on'); const a = aim; aim = null; const pw = root.querySelector('[data-pw]'); if (pw) pw.style.width = '0%';
      if (e.type === 'pointerup' && a && a.p >= 0.05 && canAim()) { send({ t: 'in', a: +a.a.toFixed(4), p: +a.p.toFixed(3), k: Date.now() }); pending = performance.now() + 700; sfx.tap(); buzz(20); } };
    wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up); wrap.addEventListener('lostpointercapture', up);
  }
  function onRt(m) { if (m.id !== play.id) return; if (latest && latest.h !== m.d.h) interp.buf.length = 0; latest = m.d; interp.push(m.d); if (myBall()?.[2] !== 0) pending = 0;
    for (const e of m.ev || []) { const mine = e.pid === me;
      if (e.e === 'go') sfx.beep(true);
      if (e.e === 'sink') { if (mine) { e.ace ? sfx.fanfare() : sfx.correct(); buzz(e.ace ? [60, 40, 120] : 60); flash(scoreName(e.n, e.par)); fx.burst(e.x, e.y, '#ffd23f', e.ace ? 40 : 18, 420); if (e.ace) fx.shake(.6); } else { fx.burst(e.x, e.y, 'rgba(255,255,255,.7)', 6, 200); if (notv) sfx.tick(); } }
      if (e.e === 'splash') { fx.burst(e.x, e.y, '#55e6ff', mine ? 22 : 8, 320); if (mine) { sfx.crash(); buzz([40, 30, 40]); flash('SPLASH! +1 STROKE', 1000); } }
      if (e.e === 'bump' && mine) { sfx.bounce(6); fx.burst(e.x, e.y, '#ff7ad9', 8, 240); }
      if (e.e === 'wall' && mine) sfx.wall();
      if (e.e === 'out' && mine) { sfx.wrong(); flash(e.why === 'time' ? 'TIME! PICKED UP' : 'MAX SHOTS · PICKED UP', 1100); }
      if (e.e === 'hurry') flash(mine ? '20 SECONDS LEFT!' : (who()[e.pid]?.name || '').toUpperCase() + ' HAS 20 SECONDS', 1100);
    } }
  let flashT; function flash(text, ms = 1200) { const el = root.querySelector('[data-cd]'); if (!el) return; el.textContent = text; el.classList.add('show', 'msg'); clearTimeout(flashT); flashT = setTimeout(() => { el.classList.remove('show', 'msg'); el.textContent = ''; lastCd = null; }, ms); }
  let lastCd = null;
  function update(s) {
    st = s; const p = s.play; if (!p) return; const h = HOLES[p.layout.holes[p.hole]]; const q = (k) => root.querySelector('[data-' + k + ']');
    q('hn').innerHTML = 'HOLE ' + (p.hole + 1) + '<small>/' + p.holes + '</small>'; q('hs').textContent = h.name + ' · Par ' + h.par;
    if (playing) { q('sk').textContent = p.strokes[me] || 0; q('tot').textContent = 'Total ' + p.total[me] + ' · ' + relPar(p, me) + ' · ' + ord(ranked(p).indexOf(me) + 1); }
    else { q('sk').textContent = p.holes - p.hole; q('skl').textContent = p.holes - p.hole === 1 ? 'hole left' : 'holes left'; q('tot').textContent = 'Watching'; }
    const ids = ranked(p), w = who(); q('mini').innerHTML = ids.slice(0, notv ? 4 : 3).map((id, i) => '<span class="' + (id === me ? 'me' : '') + (statusOf(p, id) ? ' done' : '') + '">' + (i + 1) + ' ' + esc((w[id]?.name || '').slice(0, 7)) + ' ' + p.total[id] + '</span>').join('');
    const mine = statusOf(p, me); let txt;
    if (!playing) txt = 'You\'re watching this round';
    else if (p.stage === 'countdown') txt = 'Get ready · ' + p.holes + ' holes, lowest total wins';
    else if (p.hstage === 'intro') txt = 'Next up: hole ' + (p.hole + 1);
    else if (p.hstage === 'recap' || p.hstage === 'drop') txt = 'Hole done · ' + (p.cards[me]?.[p.hole] ?? '') + ' strokes';
    else if (mine === 'in') txt = '<span class="ok-t">In the cup!</span> Waiting for the others · ' + clock(p.clock);
    else if (mine === 'out') txt = 'Picked up · waiting · ' + clock(p.clock);
    else txt = 'Shot ' + ((p.strokes[me] || 0) + 1) + ' of ' + GOLF.maxShots + ' · <b class="' + (p.clock <= 10 ? 'out-t' : '') + '">' + clock(p.clock) + '</b> left';
    q('gst').innerHTML = txt;
    const cd = p.stage === 'countdown' ? String(Math.max(1, p.clock)) : p.hstage === 'intro' ? 'HOLE ' + (p.hole + 1) : null; const el = q('cd');
    if (cd !== lastCd && !el.classList.contains('msg')) { lastCd = cd; if (cd) { el.textContent = cd; el.classList.add('show'); if (/^\d$/.test(cd)) sfx.beep(false); } else { el.textContent = ''; el.classList.remove('show'); } }
  }
  function destroy() { cancelAnimationFrame(raf); removeEventListener('resize', size); clearTimeout(flashT); }
  return { onRt, update, destroy };
}

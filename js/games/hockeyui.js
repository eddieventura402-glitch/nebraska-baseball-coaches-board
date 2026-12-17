// Puck Rush screens: TV view (draws straight from the host sim) and the phone controller/board.
// Phone: your goal at the bottom; put your thumb anywhere on the table and your striker follows it (own half, own lane in 2v2).
import { avatar, esc, ICON } from '../art.js';
import { sfx } from '../sfx.js';
import { FX, Interp, colorOf } from './draw.js';
import { drawHockey, drawHockeyPortrait, hockeyView, lerpHockey } from './b4draw.js';

const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.max(0, s) % 60).padStart(2, '0');
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : '';
const TEAMC = { red: '#ff3b5c', blue: '#2f8bff' };

export function mountTV(stage, room) {
  const fx = new FX(); let st = null, raf = 0, last = performance.now(), lastOver = null; const trail = [];
  stage.innerHTML = '<div class="playv hockv"><header class="th ph"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag" data-title></div></div><div class="hright" data-hud></div></header>'
    + '<div class="pcan"><canvas width="1920" height="900"></canvas><div class="pover" data-over></div></div><div class="pstrip" data-strip></div></div>';
  const cv = stage.querySelector('canvas'), c = cv.getContext('2d'); const $ = (k) => stage.querySelector('[data-' + k + ']');
  const who = () => Object.fromEntries((st?.players || []).map(p => [p.id, p]));
  const onEv = (evs) => { const sim = room.rt?.sim; if (!sim || !st?.play) return; const w = who();
    for (const e of evs) {
      if (e.e === 'hit') { sfx.bounce(Math.min(10, (e.v || 0) / 200)); fx.burst(e.x, e.y, colorOf(w[e.pid], st.play.mode), 8, 300); }
      else if (e.e === 'wall') sfx.wall();
      else if (e.e === 'goal') { sfx.goal(); fx.burst(e.x, e.y, '#ffd23f', 40, 700); fx.shake(.8); const sc = e.scorer && w[e.scorer]; fx.pop(e.golden ? 'GOLDEN GOAL!' : e.own ? 'OWN GOAL!' : sc ? sc.name.toUpperCase() + ' SCORES!' : 'GOAL!', sim.W / 2, sim.H / 2 - 40, '#ffd23f', 70); }
      else if (e.e === 'golden') { sfx.beep(true); fx.pop('TIME! NEXT GOAL WINS', sim.W / 2, sim.H / 2, '#55e6ff', 60); }
      else if (e.e === 'go') sfx.beep(true); } };
  room.rtListeners ||= new Set(); room.rtListeners.add(onEv);
  const frame = () => { raf = requestAnimationFrame(frame); if (document.hidden) return; const now = performance.now(); const dt = Math.min(.05, (now - last) / 1000); last = now; fx.update(dt);
    const sim = room.rt?.sim; if (!sim || !st?.play) return; const snap = sim.snap();
    if (snap.k[2]) { trail.push([snap.k[0], snap.k[1]]); if (trail.length > 7) trail.shift(); } else trail.length = 0;
    drawHockey(c, cv.width, cv.height, st.play.layout, snap, who(), { teamMode: st.play.mode, labels: true, fx, pad: 34, score: sim.sideScore, trail });
    let over = ''; if (sim.stage === 'countdown') over = '<div class="cd pop">' + Math.ceil(sim.clock) + '</div>'; else if (sim.liveAt != null && sim.t - sim.liveAt < 0.8) over = '<div class="cd go pop">GO!</div>';
    if (over !== lastOver) { lastOver = over; $('over').innerHTML = over; if (sim.stage === 'countdown') sfx.beep(false); } };
  raf = requestAnimationFrame(frame);
  function update(s) {
    st = s; const p = s.play; const w = who();
    $('title').textContent = 'PUCK RUSH · ' + (p.mode === 'teams' ? 'RED VS BLUE' : 'VERSUS');
    const side = (sd) => p.layout.st.filter(x => x.side === sd).map(x => w[x.pid]).filter(Boolean);
    const lab = (sd) => p.mode === 'teams' ? (sd === 'L' ? 'RED' : 'BLUE') : esc(side(sd)[0]?.name || '');
    $('hud').innerHTML = '<div class="sb ' + (p.mode === 'teams' ? 'r' : '') + '"><span>' + lab('L') + '</span><b>' + p.sideScore.L + '</b></div><i class="vs">VS</i><div class="sb ' + (p.mode === 'teams' ? 'b' : '') + '"><span>' + lab('R') + '</span><b>' + p.sideScore.R + '</b></div>'
      + (p.golden ? '<div class="pill warn">Next goal wins</div>' : '<div class="pill clockp">' + ICON.bolt + ' <b>' + clock(p.clock) + '</b> · to ' + p.target + '</div>');
    $('strip').innerHTML = p.players.map(id => { const q = w[id]; if (!q) return ''; return '<div class="sp' + (q.connected ? '' : ' away') + '">' + avatar(q, 46, { teamRing: p.mode === 'teams' }) + '<div><b>' + esc(q.name) + '</b><span>' + (p.score[id] || 0) + ' goals · ' + (p.saves[id] || 0) + ' saves</span></div></div>'; }).join('')
      + '<div class="hint2">Put your thumb on the table on your phone. Your striker follows it. Hit the puck into their goal.</div>';
  }
  function destroy() { cancelAnimationFrame(raf); room.rtListeners?.delete(onEv); }
  return { update, destroy };
}

export function mountPhone(root, { send, getState, top }) {
  let st = getState().st; const you = getState().you; const play = st.play; const me = you.pid; const notv = st.mode === 'notv';
  const playing = play.players.includes(me); const lay = play.layout; const mineS = lay.st.find(s => s.pid === me); const side = mineS ? mineS.side : 'L'; const them = side === 'L' ? 'R' : 'L';
  const fx = new FX(); const interp = new Interp(80); const trail = []; let mine = null;
  const who = () => Object.fromEntries(st.players.map(p => [p.id, p]));
  const teams = play.mode === 'teams'; const sideTeam = (sd) => sd === 'L' ? 'red' : 'blue';
  const names = (sd) => lay.st.filter(s => s.side === sd).map(s => who()[s.pid]?.name).filter(Boolean);
  const label = (sd) => teams ? cap(sideTeam(sd)) : (playing && sd === side ? 'YOU' : esc(names(sd)[0] || ''));
  const colr = (sd) => teams ? TEAMC[sideTeam(sd)] : (who()[lay.st.find(s => s.side === sd)?.pid]?.color || TEAMC[sideTeam(sd)]);
  const two = lay.st.filter(s => s.side === side).length > 1;
  const lane = mineS && two ? ((mineS.a === 0) === (side === 'L') ? 'left' : 'right') : '';
  const sub = playing ? (teams ? 'You\'re ' + cap(sideTeam(side)) + (lane ? ' · ' + lane + ' lane' : '') : 'You vs ' + esc(names(them)[0] || '')) : 'You\'re watching this match';
  root.innerHTML = '<div class="bg"></div><div class="stage play hockey' + (notv ? ' nt' : ' tvm') + (playing ? '' : ' spec') + '">' + top
    + '<div class="vshead"><div class="vsb them" style="--c:' + colr(them) + '"><span>' + label(them) + '</span><b data-st>0</b></div><i class="vs">VS</i><div class="vsb us" style="--c:' + colr(side) + '"><span>' + label(side) + '</span><b data-su>0</b></div></div>'
    + '<div class="vssub"><span>' + sub + '</span><span data-clock></span></div>'
    + '<div class="courtwrap" data-pan><canvas></canvas><div class="bcd" data-cd></div>' + (playing ? '<div class="courthint hk" data-hint>Put your thumb on the table<small>Your striker follows it · your goal is at the bottom</small></div>' : '') + '</div>'
    + (playing ? '' : '<div class="watchnote" data-watch></div>') + '</div>';
  const wrap = root.querySelector('.courtwrap'), cv = wrap.querySelector('canvas'), c = cv.getContext('2d'); let W = 0, H = 0, dpr = 1;
  const size = () => { const r = wrap.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
  requestAnimationFrame(size); addEventListener('resize', size);
  let raf = 0, last = performance.now();
  const frame = () => { raf = requestAnimationFrame(frame); if (document.hidden) return; const now = performance.now(); fx.update(Math.min(.05, (now - last) / 1000)); last = now; if (!W) return;
    const snap = interp.sample(lerpHockey); if (snap?.k?.[2]) { trail.push([snap.k[0], snap.k[1]]); if (trail.length > 6) trail.shift(); } else trail.length = 0;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); drawHockeyPortrait(c, W, H, lay, snap, who(), { side, me, mine, teamMode: play.mode, fx, score: st.play?.sideScore, trail, pad: 6 }); };
  raf = requestAnimationFrame(frame);
  // input: thumb position -> striker target, clamped to your half and lane (same rule as the host), ~30 messages/s max
  const SR = lay.sr, PR = lay.pr; const box = () => { const x0 = side === 'L' ? SR : lay.W / 2 + SR + PR + 14, x1 = side === 'L' ? lay.W / 2 - SR - PR - 14 : lay.W - SR; return { x0, x1, y0: mineS.a === 0 ? SR : mineS.a * lay.H, y1: mineS.b === 1 ? lay.H - SR : mineS.b * lay.H }; };
  let lastAt = 0, pend = null, val = null, sentKey = '';
  const flush = () => { pend = null; if (!val) return; const k = val.u.toFixed(3) + val.d.toFixed(3); if (k === sentKey) return; sentKey = k; lastAt = performance.now(); send({ t: 'in', u: +val.u.toFixed(3), d: +val.d.toFixed(3) }); };
  const queue = () => { const now = performance.now(); if (now - lastAt >= 33) flush(); else if (!pend) pend = setTimeout(flush, 33 - (now - lastAt)); };
  const setFrom = (e) => { const r = wrap.getBoundingClientRect(); const V = hockeyView(W, H, lay, side, 6); const lift = e.pointerType === 'touch' ? 26 : 0;
    let [x, y] = V.unmap(e.clientX - r.left, e.clientY - r.top - lift); const B = box(); x = Math.max(B.x0, Math.min(B.x1, x)); y = Math.max(B.y0, Math.min(B.y1, y)); mine = [x, y];
    const d = side === 'L' ? x / (lay.W / 2) : (lay.W - x) / (lay.W / 2), u = side === 'L' ? y / lay.H : 1 - y / lay.H; val = { u, d }; queue(); };
  if (playing && mineS) { let id = null;
    wrap.addEventListener('pointerdown', (e) => { e.preventDefault(); if (id != null) return; id = e.pointerId; try { wrap.setPointerCapture(id); } catch {} wrap.classList.add('on'); root.querySelector('[data-hint]')?.classList.add('gone'); setFrom(e); });
    wrap.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; e.preventDefault(); setFrom(e); });
    const up = (e) => { if (e.pointerId !== id) return; id = null; wrap.classList.remove('on'); };
    wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up); wrap.addEventListener('lostpointercapture', up); }
  function onRt(m) { if (m.id !== play.id) return; interp.push(m.d);
    for (const e of m.ev || []) {
      if (e.e === 'go') sfx.beep(true);
      if (e.e === 'hit') { if (e.pid === me) buzz(15); if (e.pid === me || notv) sfx.bounce(Math.min(10, (e.v || 0) / 200)); fx.burst(e.x, e.y, '#55e6ff', 6, 260); }
      if (e.e === 'goal') { const ours = e.win === side; fx.shake(.6); fx.burst(e.x, e.y, '#ffd23f', 24, 600); if (notv || playing) sfx.goal();
        if (playing) { buzz(ours ? 90 : [40, 40, 40]); flash(e.golden ? (ours ? 'YOU WIN IT!' : 'GOLDEN GOAL') : ours ? (e.scorer === me ? 'YOU SCORED!' : 'GOAL!') : (e.own ? 'OWN GOAL...' : 'THEY SCORED')); }
        else flash('GOAL ' + (teams ? cap(sideTeam(e.win)).toUpperCase() : (who()[e.scorer]?.name || '').toUpperCase())); }
      if (e.e === 'golden') flash('TIME! NEXT GOAL WINS');
    } }
  let flashT, lastCd = null;
  function flash(text) { const el = root.querySelector('[data-cd]'); if (!el || !text) return; el.textContent = text; el.classList.add('show', 'msg'); clearTimeout(flashT); flashT = setTimeout(() => { el.classList.remove('show', 'msg'); el.textContent = ''; lastCd = null; }, 1100); }
  function update(s) {
    st = s; const p = s.play; if (!p) return; const q = (k) => root.querySelector('[data-' + k + ']');
    q('su').textContent = p.sideScore[side]; q('st').textContent = p.sideScore[them];
    q('clock').textContent = p.stage === 'countdown' ? 'Get ready' : p.golden ? 'Next goal wins' : clock(p.clock) + ' · first to ' + p.target;
    const cd = p.stage === 'countdown' ? String(Math.max(1, p.clock)) : null; const el = q('cd');
    if (cd !== lastCd && !el.classList.contains('msg')) { lastCd = cd; if (cd) { el.textContent = cd; el.classList.add('show'); if (playing) sfx.beep(false); } else { el.textContent = ''; el.classList.remove('show'); } }
    const wn = q('watch'); if (wn) wn.innerHTML = (s.duel || []).includes(me) ? '<b class="gold-t">You\'re in the next match!</b>' : 'Players rotate in after each match. Your night points count when you play.';
  }
  function destroy() { cancelAnimationFrame(raf); removeEventListener('resize', size); clearTimeout(pend); clearTimeout(flashT); }
  return { onRt, update, destroy };
}

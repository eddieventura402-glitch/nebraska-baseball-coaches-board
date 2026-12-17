// Sled Dash screens: TV board (draws straight from the host simulation) and the phone (one-thumb steer pad; No-TV adds the slope).
import { avatar, esc, ICON } from './art.js';
import { sfx } from './sfx.js';
import { FX, Interp } from './games/draw.js';
import { SLED, course } from './games/sled.js';
import { drawSled, lerpSled, sledColor, initials } from './games/sleddraw.js';

if (typeof document !== 'undefined' && !document.querySelector('link[data-sled]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/css/sled.css'; l.dataset.sled = '1'; document.head.appendChild(l); }
export const SLED_TITLE = 'SLED DASH';
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 21s-7.4-4.6-9.6-9.1C.9 8.6 2.9 4.5 6.7 4.5c2.2 0 3.9 1.3 5.3 3.2 1.4-1.9 3.1-3.2 5.3-3.2 3.8 0 5.8 4.1 4.3 7.4C19.4 16.4 12 21 12 21z"/></svg>';
export const hearts = (n) => '<span class="sh-hearts">' + [0, 1, 2].map(i => '<i class="' + (i < n ? 'on' : '') + '">' + HEART + '</i>').join('') + '</span>';
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : (n % 10 < 4 ? n % 10 : 0)] || 'th');
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.max(0, s) % 60).padStart(2, '0');
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
const TEAMC = { red: '#ff3b5c', blue: '#2f8bff' };
let coinAt = 0; const coinSfx = () => { const n = performance.now(); if (n - coinAt > 70) { coinAt = n; sfx.gate(); } };
const riders = (play, w, me) => play.players.map(id => { const q = w[id]; return { id, name: q?.name || '', ini: initials(q?.name), color: play.mode === 'teams' ? (q?.color || '#ffd23f') : sledColor(q, play.mode), trim: play.mode === 'teams' && q?.team ? TEAMC[q.team] : '#ffffff', me: id === me }; });
// One rAF loop per screen; it stops while the page is hidden and restarts when visible. Tests can set window.__sledPerf = [] to record draw times (ms).
function loop(fn) {
  let raf = 0, stopped = false;
  const tick = () => { raf = 0; if (stopped || document.hidden) return; raf = requestAnimationFrame(tick); fn(performance.now()); };
  const vis = () => { if (!document.hidden && !raf && !stopped) raf = requestAnimationFrame(tick); };
  document.addEventListener('visibilitychange', vis); raf = requestAnimationFrame(tick);
  return () => { stopped = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); };
}
const perf = (t0) => { const a = window.__sledPerf; if (a) { a.push(performance.now() - t0); if (a.length > 4000) a.shift(); } };
const leaderOf = (p) => { let b = -1, bi = -1; (p || []).forEach((f, i) => { if ((f[2] & 1) && f[3] > b) { b = f[3]; bi = i; } }); return b > 0 ? bi : -1; };

// ---------- TV ----------
export function mountSledTv(stage, room) {
  const fx = new FX(); let st = null; let last = performance.now(); let lastCount = null; let items = null; const dstate = {}; let lbAt = 0, lbKey = '';
  stage.innerHTML = '<div class="playv sledtv"><header class="th ph"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag" data-title></div></div><div class="hright" data-hud></div></header>'
    + '<div class="pcan"><canvas width="1920" height="900"></canvas><div class="pover" data-over></div><div class="lboard" data-lb></div></div><div class="pstrip" data-strip></div></div>';
  const cv = stage.querySelector('canvas'); const c = cv.getContext('2d');
  const over = stage.querySelector('[data-over]'), hud = stage.querySelector('[data-hud]'), strip = stage.querySelector('[data-strip]'), lb = stage.querySelector('[data-lb]');
  const who = () => Object.fromEntries((st?.players || []).map(p => [p.id, p]));
  const onEv = (evs) => {
    const sim = room.rt?.sim; if (!sim || !st?.play) return; const w = who(); const nm = (id) => (w[id]?.name || '').toUpperCase();
    const col = (id) => sledColor(w[id], st.play.mode);
    for (const e of evs) {
      if (e.e === 'go') sfx.beep(true);
      else if (e.e === 'coin') { coinSfx(); fx.burst(e.x, e.y, '#9fe9ff', 6, 220); }
      else if (e.e === 'gate') { sfx.close(); fx.pop('x' + e.m, e.x, e.y - 40, '#ffd23f', 34); }
      else if (e.e === 'ramp') { sfx.hop(); }
      else if (e.e === 'boost') { sfx.whoosh(); }
      else if (e.e === 'land') { fx.pop('AIR +' + e.n, e.x, e.y - 60, '#55e6ff', 34); }
      else if (e.e === 'clear') { fx.pop('CLEAR!', e.x, e.y - 50, '#3ee36e', 36); }
      else if (e.e === 'crash') { sfx.crash(); fx.burst(e.x, e.y, '#e8f6ff', 24, 520); fx.burst(e.x, e.y, col(e.pid), 12, 400); fx.shake(.25); if (e.hearts > 0) fx.pop(nm(e.pid) + ' WIPEOUT', e.x, e.y - 70, '#ff7ad9', 38); }
      else if (e.e === 'out') { const q = sim.ps.find(x => x.id === e.pid); fx.pop(nm(e.pid) + ' IS OUT', q ? q.x : 500, sim.D + SLED.line - 60, '#ff7ad9', 42); }
      else if (e.e === 'last') fx.pop(nm(e.pid) + ' IS LAST ONE RIDING!', 500, sim.D + SLED.line + 380, '#ffd23f', 46);
    }
  };
  room.rtListeners ||= new Set(); room.rtListeners.add(onEv);
  const frame = (now) => {
    const dt = Math.min(.05, (now - last) / 1000); last = now; fx.update(dt);
    const sim = room.rt?.sim; if (!sim || !st?.play) return; const w = who();
    if (!items || items.seed !== st.play.layout.seed) { items = sim.items || course(st.play.layout.seed); items.seed = st.play.layout.seed; }
    const snap = sim.snap(); const list = riders(st.play, w, null);
    const t0 = performance.now(); drawSled(c, cv.width, cv.height, items, snap, list, { sc: 0.86, cx: 790, lineY: 190, fx, tags: true, leader: leaderOf(snap.p), state: dstate }); perf(t0);
    if (now - lbAt > 200) { lbAt = now; board(sim, w); }
    let txt = ''; if (sim.stage === 'countdown') txt = String(Math.ceil(sim.clock)); else if (sim.tl < 0.8) txt = 'GO!';
    if (txt !== lastCount) { lastCount = txt; over.innerHTML = txt ? '<div class="cd' + (txt === 'GO!' ? ' go' : '') + ' pop">' + txt + '</div>' : ''; if (txt && txt !== 'GO!') sfx.beep(false); }
  };
  function board(sim, w) {
    const ps = sim.ps.slice().sort((a, b) => (b.score - a.score) || (b.dist - a.dist)); const mode = st.play.mode;
    const key = ps.map(q => q.id + q.score + q.hearts + q.alive).join() + (w[ps[0]?.id]?.connected); if (key === lbKey) return; lbKey = key; // only touch the DOM when something changed
    lb.innerHTML = '<div class="lbh">STANDINGS</div>' + ps.map((q, i) => { const p = w[q.id]; if (!p) return ''; return '<div class="lbr' + (q.alive ? '' : ' out') + (mode === 'teams' && p.team ? ' ' + p.team : '') + '"><em>' + (i + 1) + '</em>' + avatar(p, 38, { teamRing: mode === 'teams' }) + '<span class="lbn">' + esc(p.name) + hearts(q.hearts) + '</span><b>' + fmt(q.score) + '</b>' + (q.alive ? '' : '<i>OUT</i>') + '</div>'; }).join('');
  }
  const stop = loop(frame);
  function update(s) {
    st = s; const p = s.play;
    stage.querySelector('[data-title]').textContent = SLED_TITLE + ' · ' + (p.mode === 'teams' ? 'RED VS BLUE' : p.mode === '1v1' ? '1V1' : 'EVERYONE RIDES');
    const ids = p.players; const alive = ids.filter(id => p.alive[id]).length;
    let h = '<div class="pill clockp">' + ICON.bolt + ' <b>' + (p.stage === 'countdown' ? clock(p.time) : clock(p.clock)) + '</b></div><div class="pill"><b>' + alive + '</b> of ' + ids.length + ' riding</div>';
    if (p.mode === 'teams') { const avg = (t) => { const xs = ids.filter(id => p.teamOf[id] === t); return xs.length ? Math.round(xs.reduce((a, id) => a + (p.score[id] || 0), 0) / xs.length) : 0; }; h += '<div class="sb r"><span>RED avg</span><b>' + fmt(avg('red')) + '</b></div><div class="sb b"><span>BLUE avg</span><b>' + fmt(avg('blue')) + '</b></div>'; }
    else h += '<div class="pill">Best <b>' + fmt(p.best) + '</b></div>';
    hud.innerHTML = h;
    strip.innerHTML = '<div class="hint2 wide">Steer with one thumb on your phone. Hit <b class="o">ramps</b> to jump, <b class="m">boost pads</b> for speed, <b class="c">frost coins</b> and <b class="g">slalom gates</b> for combo. 3 hearts. Highest score wins' + (p.mode === 'teams' ? ' (team = average)' : '') + '.</div>';
  }
  function destroy() { stop(); room.rtListeners?.delete(onEv); }
  return { update, destroy };
}

// ---------- phone ----------
export function sledPhoneScreen(root, { send, getState, play, me, notv, playing, fx, who, meP, top }) {
  const items = course(play.layout.seed); const idx = play.players.indexOf(me); const interp = new Interp(90); const dstate = {};
  const myCol = sledColor(meP(), play.mode);
  const loc = { x: null, vx: 0, steer: 0 }; let latest = null, latestAt = 0, seq = 0;
  const board = notv || !playing ? '<div class="sledwrap' + (notv ? '' : ' mini') + '"><canvas></canvas><div class="bcd" data-cd></div><div class="sledtop" data-top></div></div>'
    : '<div class="sledwrap mini"><canvas></canvas><div class="bcd" data-cd></div><div class="minilbl">Your lane · watch the TV for the full slope</div></div>';
  const pad = playing ? '<div class="steerpad' + (notv ? ' small' : '') + '" data-steer style="--c:' + myCol + '"><div class="arr l"><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8" /></svg></div><div class="sp-mid"><div class="sp-big" data-big>HOLD TO STEER</div><div class="sp-sub" data-psub>Left side = left · right side = right</div></div><div class="arr r"><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8" /></svg></div><div class="knob" data-knob></div></div>'
    : '<div class="watchnote">You\'re watching this run' + (notv ? '' : '. Watch the TV') + '.</div>';
  root.innerHTML = '<div class="bg"></div><div class="stage play sled' + (notv ? ' nt' : ' tvm') + (playing ? '' : ' spec') + '">' + top
    + '<div class="sledhead"><div class="who">' + avatar(meP(), 42, { teamRing: play.mode === 'teams' }) + '<div><div class="nm">' + esc(meP().name) + '</div><div class="sc" data-st>Get ready</div></div></div>'
    + '<div class="sledscore"><div class="sl-top"><span class="multb" data-mult>x1</span><b data-n>0</b></div><div class="sl-bot">' + (playing ? '<span data-h>' + hearts(3) + '</span>' : '') + '<span class="pts">pts</span></div></div></div>'
    + board + pad + '</div>';
  const wrap = root.querySelector('.sledwrap'); const cv = wrap?.querySelector('canvas'); const c = cv?.getContext('2d'); let W = 0, H = 0, dpr = 1;
  const size = () => { if (!wrap) return; const r = wrap.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
  requestAnimationFrame(size); addEventListener('resize', size);
  const live = () => getState().st.play?.stage === 'live';
  let last = performance.now(); const hudCache = {};
  const els = {}; const $ = (sel) => (els[sel] ||= root.querySelector(sel));
  const setT = (sel, v, html) => { if (hudCache[sel] === v) return; hudCache[sel] = v; const el = $(sel); if (el) el[html ? 'innerHTML' : 'textContent'] = html ? html : v; return true; };
  const frame = (now) => {
    const dt = Math.min(.05, (now - last) / 1000); last = now; fx.update(dt);
    if (!latest) return; const f = latest.p[idx];
    if (playing && f && loc.x != null && live() && (f[2] & 1) && !(f[2] & 16)) { loc.vx += (loc.steer * SLED.lat - loc.vx) * Math.min(1, dt * SLED.latAcc); loc.x = Math.max(SLED.edge + SLED.r, Math.min(SLED.W - SLED.edge - SLED.r, loc.x + loc.vx * dt)); }
    if (playing && f) { setT('[data-n]', fmt(f[3])); if (setT('[data-mult]', 'x' + f[5])) $('[data-mult]')?.classList.toggle('hot', f[5] > 1); setT('[data-h]', 'h' + f[4], hearts(f[4])); }
    if (!c || !W) return;
    const smp = interp.sample(lerpSled) || latest; const D = latest.D + (live() ? latest.s * Math.min(.25, (now - latestAt) / 1000) : 0);
    const list = riders(play, who(), me).map(q => ({ ...q, ghost: !q.me && !notv, name: q.me ? 'YOU' : q.name }));
    const p = smp.p.map((x, i) => (i === idx && playing && loc.x != null && (x[2] & 1) && !(x[2] & 16)) ? [loc.x, x[1], ...x.slice(2, 7), loc.vx, x[8]] : x);
    const sc = Math.min(W / (SLED.W + 30), notv ? 1 : 1);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); const t0 = performance.now();
    drawSled(c, W, H, items, { D, s: latest.s, tl: smp.tl, p }, list, { sc, cx: W / 2, lineY: notv ? Math.min(H * .22, 120) : H * .3, fx, tags: false, leader: leaderOf(p), state: dstate, youRing: true }); perf(t0);
  };
  const stop = loop(frame);
  // steering: thumb position relative to the pad centre; hold left/right half = full turn, slide for fine control
  let lastSent = 0, lastAt = 0, pend = null, padS = 0, keyS = 0;
  const flush = () => { pend = null; const s = loc.steer; if (Math.abs(s - lastSent) < 0.04 && s !== 0) return; lastSent = s; lastAt = performance.now(); send({ t: 'in', s: +s.toFixed(3), q: ++seq }); };
  const setSteer = (s, now) => { s = Math.max(-1, Math.min(1, s)); if (s === loc.steer) return; loc.steer = s; if (now || s === 0) { clearTimeout(pend); flush(); return; } const t = performance.now(); if (t - lastAt >= 33) flush(); else if (!pend) pend = setTimeout(flush, 33 - (t - lastAt)); };
  const padEl = root.querySelector('[data-steer]'); const knob = root.querySelector('[data-knob]');
  if (padEl) {
    let id = null;
    const at = (e) => { const r = padEl.getBoundingClientRect(); const u = (e.clientX - (r.left + r.width / 2)) / (r.width * 0.3); let s = Math.abs(u) < 0.08 ? 0 : Math.max(-1, Math.min(1, u)); padS = s; knob.style.left = Math.max(8, Math.min(92, ((e.clientX - r.left) / r.width) * 100)).toFixed(1) + '%'; padEl.classList.toggle('L', s < 0); padEl.classList.toggle('R', s > 0); setSteer(s || keyS); };
    padEl.addEventListener('pointerdown', (e) => { e.preventDefault(); if (id != null) return; id = e.pointerId; try { padEl.setPointerCapture(id); } catch {} padEl.classList.add('on'); at(e); });
    padEl.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; e.preventDefault(); at(e); });
    const up = (e) => { if (e.pointerId !== id) return; id = null; padS = 0; padEl.classList.remove('on', 'L', 'R'); knob.style.left = '50%'; setSteer(keyS, true); };
    padEl.addEventListener('pointerup', up); padEl.addEventListener('pointercancel', up); padEl.addEventListener('lostpointercapture', up);
  }
  const keys = { l: false, r: false };
  const onKey = (e) => { if (!playing) return; const down = e.type === 'keydown'; const k = e.key; if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.l = down; else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.r = down; else return; e.preventDefault(); keyS = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); setSteer(keyS || padS, true); };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  function onRt(m) {
    if (m.id !== play.id) return; interp.push(m.d); latest = m.d; latestAt = performance.now();
    const f = m.d.p[idx];
    if (f && playing) { if (loc.x == null || !live() || !(f[2] & 1) || (f[2] & 16)) { loc.x = f[0]; loc.vx = f[7]; } else { const target = f[0] + f[7] * 0.06; loc.x += (target - loc.x) * 0.3; } }
    for (const e of m.ev || []) {
      const mine = e.pid === me;
      if (e.e === 'go') sfx.beep(true);
      if (e.e === 'coin') { if (mine) { coinSfx(); fx.pop('+' + e.n, e.x, e.y - 30, '#9fe9ff', 26); bump(); } if (c) fx.burst(e.x, e.y, '#9fe9ff', mine ? 8 : 3, 200); }
      if (e.e === 'gate' && mine) { sfx.close(); fx.pop('GATE x' + e.m, e.x, e.y - 40, '#ffd23f', 30); buzz(10); bump(); }
      if (e.e === 'miss' && mine) fx.pop('MISSED GATE', e.x, e.y - 40, '#ff7ad9', 24);
      if (e.e === 'ramp' && mine) { sfx.hop(); buzz(15); }
      if (e.e === 'boost' && mine) { sfx.whoosh(); buzz(20); }
      if (e.e === 'land' && mine) { fx.pop('AIR +' + e.n, e.x, e.y - 60, '#55e6ff', 30); bump(); }
      if (e.e === 'clear' && mine) fx.pop('CLEAR! +' + e.n, e.x, e.y - 60, '#3ee36e', 28);
      if (e.e === 'crash') { if (c) fx.burst(e.x, e.y, mine ? '#e8f6ff' : 'rgba(232,246,255,.6)', mine ? 26 : 10, 480); if (mine) { sfx.crash(); buzz([60, 40, 90]); fx.shake(.5); if (e.hearts > 0) flash('WIPEOUT! ' + e.hearts + (e.hearts === 1 ? ' heart' : ' hearts') + ' left'); } }
      if (e.e === 'out' && mine) flash('OUT! ' + fmt(e.n) + ' pts');
      if (e.e === 'last' && mine) flash('YOU\'RE THE LAST ONE RIDING!');
    }
  }
  function bump() { const n = root.querySelector('[data-n]'); n?.classList.remove('bump'); void n?.offsetWidth; n?.classList.add('bump'); }
  let flashT;
  function flash(text) { const el = root.querySelector('[data-cd]'); if (!el) return; el.textContent = text; el.classList.add('show', 'msg'); clearTimeout(flashT); flashT = setTimeout(() => { el.classList.remove('show', 'msg'); el.textContent = ''; }, 1400); }
  let lastCd = null;
  function update(s) {
    const p = s.play; if (!p) return;
    const ids = p.players.slice().sort((a, b) => (p.score[b] - p.score[a])); const place = ids.indexOf(me) + 1; const left = p.players.filter(id => p.alive[id]).length; const alive = p.alive?.[me];
    if (!playing) root.querySelector('[data-n]').textContent = fmt(p.best);
    const stEl = root.querySelector('[data-st]');
    stEl.innerHTML = p.stage === 'countdown' ? 'Get ready' : !playing ? left + ' riding · ' + clock(p.clock) : (alive ? '<span class="ok-t">RIDING</span> · ' + ord(place) + ' of ' + p.players.length + ' · ' + clock(p.clock) : '<span class="out-t">OUT</span> · ' + ord(place) + ' · ' + left + ' riding');
    const big = root.querySelector('[data-big]'), sub = root.querySelector('[data-psub]');
    if (big) { if (p.stage === 'countdown') { big.textContent = 'GET READY'; sub.textContent = 'Hold left or right to steer'; } else if (alive) { big.textContent = 'HOLD TO STEER'; sub.textContent = notv ? 'Left side = left · right side = right' : 'Left side = left · right side = right · watch the TV'; } else { big.textContent = 'OUT!'; sub.textContent = 'Watch until the last rider goes down.'; } padEl?.classList.toggle('dead', !alive && p.stage === 'live'); }
    const tp = root.querySelector('[data-top]'); if (tp) tp.innerHTML = ids.slice(0, 3).map((id, i) => '<span class="' + (id === me ? 'me' : '') + (p.alive[id] ? '' : ' out') + '">' + (i + 1) + ' ' + esc((who()[id]?.name || '').slice(0, 7)) + ' ' + fmt(p.score[id]) + '</span>').join('');
    const cd = p.stage === 'countdown' ? String(Math.max(1, p.clock)) : null; const el = root.querySelector('[data-cd]');
    if (el && cd !== lastCd) { lastCd = cd; if (cd) { el.textContent = cd; el.classList.add('show'); sfx.beep(false); } else if (!el.classList.contains('msg')) { el.textContent = ''; el.classList.remove('show'); } }
  }
  function destroy() { stop(); removeEventListener('resize', size); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); clearTimeout(pend); }
  return { onRt, update, destroy };
}

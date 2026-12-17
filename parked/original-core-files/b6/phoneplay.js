// Phone screens for the real-time games (Neon Rally versus, Glow Hopper).
// Mounted once per match so touches are never interrupted by re-renders; update() only patches text.
// Latency: your own paddle / critter responds instantly on the phone (local prediction); the host is the referee.
import { avatar, esc, ICON } from './art.js';
import { sfx } from './sfx.js';
import { FX, Interp, drawRallyPortrait, rallyView, drawHop, lerpRally, lerpHop, colorOf } from './games/draw.js';
import { course, HOP } from './games/hop.js';
import { nightBoard, finButtons } from './flow.js';

const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : (n % 10 < 4 ? n % 10 : 0)] || 'th');
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : '';
const clock = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
const TEAMC = { red: '#ff3b5c', blue: '#2f8bff' };

export function mountPhonePlay(root, { send, getState }) {
  let st = getState().st, you = getState().you; const play = st.play; const me = you.pid; const notv = st.mode === 'notv';
  const playing = play.players.includes(me); const game = play.game; const fx = new FX();
  const who = () => Object.fromEntries(st.players.map(p => [p.id, p]));
  const meP = () => st.players.find(p => p.id === me) || { name: '?' };
  const top = '<div class="top"><div class="brand"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="pill roompill">' + (game === 'rally' ? 'NEON RALLY' : game === 'sled' ? 'SLED DASH' : 'GLOW HOPPER') + '</div></div><div class="netbar hidden"></div>';
  let api;
  if (game === 'rally') api = rallyScreen(); else if (game === 'sled') api = lazySled(); else api = hopScreen();
  // Sled Dash screen + art load only when the game starts (dynamic import)
  function lazySled() {
    let ctl = null, last = null, dead = false; root.innerHTML = '<div class="bg"></div><div class="stage play">' + top + '<div class="center-msg"><div class="spinner"></div></div></div>';
    import('./sledplay.js').then(m => { if (dead) return; ctl = m.sledPhoneScreen(root, { send, getState, play, me, notv, playing, fx, who, meP, top }); ctl.update(last || getState().st); });
    return { onRt: (m) => ctl?.onRt(m), update: (s) => { last = s; ctl?.update(s); }, destroy: () => { dead = true; ctl?.destroy(); } };
  }
  // ---------- Neon Rally: versus from your end ----------
  function rallyScreen() {
    const lay = play.layout; const seg = lay.segs.find(s => s.pid === me); const side = seg ? seg.side : 'L'; const them = side === 'L' ? 'R' : 'L';
    const interp = new Interp(90); let mine = null; // local paddle fraction (prediction)
    const teams = play.mode === 'teams'; const sideTeam = (sd) => sd === 'L' ? 'red' : 'blue';
    const names = (sd) => lay.segs.filter(s => s.side === sd).map(s => who()[s.pid]?.name).filter(Boolean);
    const label = (sd) => teams ? cap(sideTeam(sd)) : (playing && sd === side ? 'YOU' : esc(names(sd)[0] || ''));
    const colr = (sd) => teams ? TEAMC[sideTeam(sd)] : colorOf(who()[lay.segs.find(s => s.side === sd)?.pid], play.mode);
    const sub = playing ? (teams ? 'You\'re on the ' + cap(sideTeam(side)) + ' side' + (lay.segs.filter(s => s.side === side).length > 1 ? ' · ' + (seg.a === 0 ? (side === 'L' ? 'left' : 'right') : (side === 'L' ? 'right' : 'left')) + ' lane' : '') : 'You vs ' + esc(names(them)[0] || '')) : 'You\'re watching this match';
    root.innerHTML = '<div class="bg"></div><div class="stage play rally' + (notv ? ' nt' : ' tvm') + (playing ? '' : ' spec') + '">' + top
      + '<div class="vshead"><div class="vsb them" style="--c:' + colr(them) + '"><span data-lt>' + label(them) + '</span><b data-st>0</b></div><i class="vs">VS</i><div class="vsb us" style="--c:' + colr(side) + '"><span data-lu>' + label(side) + '</span><b data-su>0</b></div></div>'
      + '<div class="vssub"><span data-sub>' + sub + '</span><span data-clock></span></div>'
      + '<div class="courtwrap" data-pan><canvas></canvas><div class="bcd" data-cd></div>' + (playing ? '<div class="courthint" data-hint>Slide your thumb left and right<small>Flick up to SMASH</small></div>' : '') + '</div>'
      + (playing && !notv ? '<div class="dragstrip" data-pan><div class="dsk" data-dsk></div><span>Slide here too · the paddle follows your thumb</span></div>' : '')
      + (playing ? '<button class="btn gold smashbtn" data-smash>' + ICON.bolt + ' SMASH</button>' : '<div class="watchnote" data-watch></div>') + '</div>';
    const wrap = root.querySelector('.courtwrap'); const cv = wrap.querySelector('canvas'); const c = cv.getContext('2d'); let W = 0, H = 0, dpr = 1;
    const size = () => { const r = wrap.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
    requestAnimationFrame(size); addEventListener('resize', size);
    let raf = 0, last = performance.now();
    const frame = () => { raf = requestAnimationFrame(frame); const now = performance.now(); fx.update(Math.min(.05, (now - last) / 1000)); last = now; if (!W) return;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); drawRallyPortrait(c, W, H, lay, interp.sample(lerpRally), who(), { side, me, mine, teamMode: play.mode, fx, score: st.play?.sideScore, pad: 8 }); };
    raf = requestAnimationFrame(frame);
    // input: absolute thumb position across the court -> paddle position
    let lastSent = -1, lastAt = 0, pend = null, val = null;
    const flush = () => { pend = null; if (val == null || Math.abs(val - lastSent) < 0.003) return; lastSent = val; lastAt = performance.now(); send({ t: 'in', y: +val.toFixed(4) }); };
    const queue = () => { const now = performance.now(); if (now - lastAt >= 33) flush(); else if (!pend) pend = setTimeout(flush, 33 - (now - lastAt)); };
    const fire = () => { send({ t: 'in', k: Date.now() }); buzz(25); sfx.tap(); const b = root.querySelector('[data-smash]'); b?.classList.add('fired'); setTimeout(() => b?.classList.remove('fired'), 250); };
    const setFrom = (clientX) => {
      const r = wrap.getBoundingClientRect(); const pad = 8; const u = Math.max(0, Math.min(1, (clientX - r.left - pad) / (r.width - pad * 2)));
      let y = side === 'R' ? 1 - u : u; y = Math.max(seg.a + seg.len / 2, Math.min(seg.b - seg.len / 2, y)); val = y; mine = y; queue();
      const k = root.querySelector('[data-dsk]'); if (k) k.style.left = (u * 100).toFixed(1) + '%';
    };
    if (playing) for (const el of root.querySelectorAll('[data-pan]')) {
      let id = null, hist = [];
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (id != null) return; id = e.pointerId; try { el.setPointerCapture(id); } catch {} hist = [[e.clientX, e.clientY, performance.now()]]; el.classList.add('on'); root.querySelector('[data-hint]')?.classList.add('gone'); setFrom(e.clientX); });
      el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; e.preventDefault(); const now = performance.now(); hist.push([e.clientX, e.clientY, now]); while (hist.length && now - hist[0][2] > 160) hist.shift();
        const f = hist[0]; const dx = f ? e.clientX - f[0] : 0, dy = f ? e.clientY - f[1] : 0;
        if (dy < -55 && Math.abs(dy) > 1.6 * Math.abs(dx) && now - (el._lf || 0) > 450) { el._lf = now; hist = []; fire(); return; }
        setFrom(e.clientX); });
      const up = (e) => { if (e.pointerId !== id) return; id = null; el.classList.remove('on'); };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    }
    root.querySelector('[data-smash]')?.addEventListener('pointerdown', (e) => { e.preventDefault(); fire(); });
    function onRt(m) {
      if (m.id !== play.id) return; interp.push(m.d);
      if (mine != null && val != null && m.d.p) { /* keep prediction; server converges to the same value */ }
      for (const e of m.ev || []) {
        if (e.e === 'go') sfx.beep(true);
        if (e.e === 'hit' || e.e === 'smash') { if (e.pid === me) { buzz(e.e === 'smash' ? 40 : 15); } if (e.pid === me || notv) e.e === 'smash' ? sfx.smash() : sfx.bounce(Math.min(10, e.n || 0)); fx.burst(e.x, e.y, e.e === 'smash' ? '#ffd23f' : '#55e6ff', e.e === 'smash' ? 14 : 6, 260); }
        if (e.e === 'goal') { const ours = e.win === side; fx.shake(.5); fx.burst(e.x, e.y, '#ff7ad9', 22, 600); if (notv || playing) sfx.goal(); if (playing) { buzz(ours ? 80 : [40, 40, 40]); flash(e.golden ? (ours ? 'YOU WIN IT!' : 'GOLDEN POINT') : ours ? (e.scorer === me ? 'YOU SCORED!' : 'POINT!') : 'THEY SCORED'); } else flash('POINT ' + (teams ? cap(sideTeam(e.win)).toUpperCase() : (who()[e.scorer]?.name || '').toUpperCase())); }
        if (e.e === 'golden') flash('TIME! NEXT POINT WINS');
      }
    }
    let flashT;
    function flash(text) { const el = root.querySelector('[data-cd]'); if (!el || !text) return; el.textContent = text; el.classList.add('show', 'msg'); clearTimeout(flashT); flashT = setTimeout(() => { el.classList.remove('show', 'msg'); el.textContent = ''; }, 1100); }
    let lastCd = null;
    function update(s) {
      const p = s.play; if (!p) return;
      root.querySelector('[data-su]').textContent = p.sideScore[side]; root.querySelector('[data-st]').textContent = p.sideScore[them];
      root.querySelector('[data-clock]').textContent = p.stage === 'countdown' ? 'Get ready' : p.golden ? 'Next point wins' : clock(p.clock) + ' · first to ' + p.target;
      const cd = p.stage === 'countdown' ? String(Math.max(1, p.clock)) : null; const el = root.querySelector('[data-cd]');
      if (cd !== lastCd) { lastCd = cd; if (cd) { el.textContent = cd; el.classList.add('show'); if (playing) sfx.beep(false); } else if (!el.classList.contains('msg')) { el.textContent = ''; el.classList.remove('show'); } }
      const wn = root.querySelector('[data-watch]'); if (wn) wn.innerHTML = (s.duel || []).includes(me) ? '<b class="gold-t">You\'re in the next match!</b>' : 'Players rotate in after each match. Your night points count when you play.';
    }
    function destroy() { cancelAnimationFrame(raf); removeEventListener('resize', size); clearTimeout(pend); }
    return { onRt, update, destroy };
  }
  // ---------- Glow Hopper: tap to fly ----------
  function hopScreen() {
    const gates = course(play.layout.seed); const idx = play.players.indexOf(me); const interp = new Interp(80);
    const col = colorOf(meP(), play.mode);
    const loc = { y: HOP.H / 2, vy: 0, alive: playing, live: false }; let lastK = 0, kAt = 0; let latest = null, latestAt = 0;
    const board = notv ? '<div class="hopwrap" data-tap><canvas></canvas><div class="bcd" data-cd></div><div class="hopscore" data-hs></div></div>' : '';
    const pad = playing ? '<div class="tappad' + (notv ? ' small' : '') + '" data-tap style="--c:' + col + '"><div class="tpin"><div class="tpbig" data-big>TAP TO HOP</div><div class="tpsub" data-tsub>' + (notv ? 'Tap anywhere on the screen' : 'Tap anywhere in this box. Watch the TV.') + '</div></div>' + (notv ? '' : '<div class="bcd" data-cd></div>') + '</div>' : '<div class="watchnote">You\'re watching this round.</div>';
    root.innerHTML = '<div class="bg"></div><div class="stage play hop' + (notv ? ' nt' : ' tvm') + '">' + top
      + '<div class="hophead"><div class="who">' + avatar(meP(), 42, { teamRing: play.mode === 'teams' }) + '<div><div class="nm">' + esc(meP().name) + '</div><div class="sc" data-st>Get ready</div></div></div><div class="hopnum"><b data-n>0</b><span>gates</span></div></div>'
      + board + pad + '</div>';
    const wrap = root.querySelector('.hopwrap'); const cv = wrap?.querySelector('canvas'); const c = cv?.getContext('2d'); let W = 0, H = 0, dpr = 1;
    const size = () => { if (!wrap) return; const r = wrap.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
    requestAnimationFrame(size); addEventListener('resize', size);
    let raf = 0, last = performance.now(); let deadAt = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame); const now = performance.now(); const dt = Math.min(.05, (now - last) / 1000); last = now; fx.update(dt);
      if (loc.live && loc.alive) { loc.vy = Math.min(HOP.maxFall, loc.vy + HOP.grav * dt); loc.y += loc.vy * dt; if (loc.y < HOP.r) { loc.y = HOP.r; loc.vy = Math.max(0, loc.vy); } if (loc.y > HOP.H - HOP.r) loc.y = HOP.H - HOP.r; }
      if (!c || !W || !latest) return;
      const smp = interp.sample(lerpHop) || latest; const X = latest.X + (st.play?.stage === 'live' ? latest.s * Math.min(.25, (now - latestAt) / 1000) : 0);
      const w = who(); const list = play.players.map((id, i) => { const q = w[id]; const mine = id === me; const s = smp.p[i]; return { id, name: mine ? 'YOU' : (q?.name || ''), color: colorOf(q, play.mode), me: mine, ghost: !mine, y: mine && playing ? loc.y : s?.[0], vy: mine && playing ? loc.vy : s?.[1], alive: mine && playing ? loc.alive : !!s?.[2], score: s?.[3] }; });
      c.setTransform(dpr, 0, 0, dpr, 0, 0); drawHop(c, W, H, gates, { X, tl: smp.tl, p: smp.p }, list, { x0: 0.3, tags: false, fx, ring: true });
    };
    raf = requestAnimationFrame(frame);
    const hop = () => {
      if (!playing) return; const now = performance.now();
      if (st.play?.stage !== 'live' || !loc.alive) return;
      lastK = Date.now(); kAt = now; send({ t: 'in', k: lastK }); loc.vy = HOP.hop; sfx.hop(); buzz(8);
      const el = root.querySelector('.tappad'); el?.classList.remove('hit'); void el?.offsetWidth; el?.classList.add('hit');
    };
    for (const el of root.querySelectorAll('[data-tap]')) el.addEventListener('pointerdown', (e) => { e.preventDefault(); hop(); });
    function onRt(m) {
      if (m.id !== play.id) return; interp.push(m.d); latest = m.d; latestAt = performance.now();
      const s = m.d.p[idx];
      if (s && playing) {
        if (!s[2] && loc.alive) { loc.alive = false; deadAt = performance.now(); }
        if (st.play?.stage !== 'live') { loc.y = s[0]; loc.vy = s[1]; }
        else if (s[4] === lastK || performance.now() - kAt > 400) { let ys = s[0], vys = s[1]; const lag = 0.05; vys = Math.min(HOP.maxFall, vys + HOP.grav * lag); ys += vys * lag; loc.y += (ys - loc.y) * 0.35; loc.vy += (vys - loc.vy) * 0.35; }
      }
      for (const e of m.ev || []) {
        if (e.e === 'go') { sfx.beep(true); loc.live = true; loc.y = HOP.H / 2; loc.vy = HOP.hop * 0.8; }
        if (e.e === 'gate' && e.pid === me) { e.close ? sfx.close() : sfx.gate(); if (c) fx.pop(e.close ? 'CLOSE!' : '+1', 0, 0, e.close ? '#55e6ff' : '#ffd23f', 34); bump(); }
        if (e.e === 'crash') { if (e.pid === me) { sfx.crash(); buzz([60, 40, 90]); loc.alive = false; } if (c) fx.burst(e.x, e.y, e.pid === me ? col : 'rgba(255,255,255,.6)', e.pid === me ? 28 : 10, 480); if (e.pid === me) fx.shake(.5); }
        if (e.e === 'last' && e.pid === me) flash('YOU\'RE THE LAST ONE UP!');
      }
    }
    function bump() { const n = root.querySelector('[data-n]'); n?.classList.remove('bump'); void n?.offsetWidth; n?.classList.add('bump'); }
    let flashT;
    function flash(text) { const el = root.querySelector('[data-cd]'); if (!el) return; el.textContent = text; el.classList.add('show', 'msg'); clearTimeout(flashT); flashT = setTimeout(() => { el.classList.remove('show', 'msg'); el.textContent = ''; }, 1300); }
    // pops for +1 follow the player's critter: map pops with world coords; we cheat by drawing them in screen space via a wrapper
    const origPop = fx.pop.bind(fx); fx.pop = (text, x, y, color, size) => { if (!latest) return; origPop(text, latest.X + HOP.x0 + 40, loc.y - 60, color, size); };
    let lastCd = null;
    function update(s) {
      const p = s.play; if (!p) return; const n = p.hops?.[me] ?? 0;
      root.querySelector('[data-n]').textContent = n;
      const alive = p.alive?.[me]; const ids = p.players.slice().sort((a, b) => (p.hops[b] - p.hops[a])); const place = ids.indexOf(me) + 1; const left = p.players.filter(id => p.alive[id]).length;
      const stEl = root.querySelector('[data-st]');
      stEl.innerHTML = p.stage === 'countdown' ? 'Get ready' : !playing ? left + ' still flying' : alive ? '<span class="ok-t">FLYING</span> · ' + ord(place) + ' of ' + p.players.length : '<span class="out-t">OUT</span> · ' + ord(place) + ' · ' + left + ' still flying';
      const big = root.querySelector('[data-big]'), tsub = root.querySelector('[data-tsub]');
      if (big && playing) { if (p.stage === 'countdown') { big.textContent = 'GET READY'; } else if (alive) { big.textContent = 'TAP TO HOP'; tsub.textContent = notv ? 'Tap anywhere on the screen' : 'Tap anywhere in this box. Watch the TV.'; } else { big.textContent = 'OUT!'; tsub.textContent = 'You cleared ' + n + (n === 1 ? ' gate' : ' gates') + '. Watch until the last flyer goes down.'; } root.querySelector('.tappad')?.classList.toggle('dead', !alive && p.stage === 'live'); }
      const hs = root.querySelector('[data-hs]'); if (hs) hs.innerHTML = ids.slice(0, 3).map((id, i) => '<span class="' + (id === me ? 'me' : '') + (p.alive[id] ? '' : ' out') + '">' + (i + 1) + ' ' + esc((who()[id]?.name || '').slice(0, 7)) + ' ' + p.hops[id] + '</span>').join('');
      const cd = p.stage === 'countdown' ? String(Math.max(1, p.clock)) : null; const el = root.querySelector('[data-cd]');
      if (el && cd !== lastCd) { lastCd = cd; if (cd) { el.textContent = cd; el.classList.add('show'); sfx.beep(false); } else if (!el.classList.contains('msg')) { el.textContent = ''; el.classList.remove('show'); } }
    }
    function destroy() { cancelAnimationFrame(raf); removeEventListener('resize', size); }
    return { onRt, update, destroy };
  }
  function update(s, y) { st = s; you = y; api.update(s); }
  update(st, you);
  return { id: play.id, update, onRt: api.onRt, destroy: api.destroy };
}

// Final screen body for the phone (phone.js wraps it with shell()).
export function phonePlayFinal(s, you) {
  const p = s.play; const w = Object.fromEntries(s.players.map(q => [q.id, q]));
  const ranked = p.ranked || p.players; let win;
  if (p.mode === 'teams' && p.teams) win = p.teams.redPlace === p.teams.bluePlace ? 'It\'s a tie!' : (p.teams.redPlace === 1 ? 'Red Team' : 'Blue Team') + ' wins!';
  else { const first = ranked.filter(id => p.place?.[id] === 1).map(id => w[id]?.name).filter(Boolean); win = first.join(' & ') + (first.length > 1 ? ' tie!' : ' wins!'); }
  const detail = (id) => p.game === 'rally' ? (p.score?.[id] || 0) + ' points' : p.game === 'sled' ? fmt(p.score?.[id]) + ' pts' : (p.hops?.[id] || 0) + ' gates';
  let h = '<div class="standings pop"><div class="lbl">' + (p.game === 'rally' ? 'Neon Rally: final · ' + p.sideScore.L + ' - ' + p.sideScore.R : p.game === 'sled' ? 'Sled Dash: final · best ' + fmt(p.best) + ' pts' : 'Glow Hopper: final · best ' + p.best) + '</div><div class="winner">' + esc(win) + '</div>';
  if (p.teams) h += '<div class="tscore"><div class="r"><span>RED</span><b>' + (p.teams.redPlace === 1 ? '1st' : '2nd') + '</b></div><div class="b"><span>BLUE</span><b>' + (p.teams.bluePlace === 1 ? '1st' : '2nd') + '</b></div></div>' + (s.flow === 'night' ? '<div class="hint center">Every player on a team gets the team\'s place points</div>' : '');
  h += '<ol class="rank">' + ranked.map(id => { const q = w[id] || { name: '?' }; return '<li class="' + (id === you.pid ? 'me' : '') + '"><span class="rk">' + p.place[id] + '</span>' + avatar(q, 36, { teamRing: p.mode === 'teams' }) + '<span class="nm">' + esc(q.name) + '<small class="dt">' + detail(id) + '</small></span><span class="pt">+' + fmt(p.pts[id]) + '</span></li>'; }).join('') + '</ol>';
  if (p.game === 'rally' && p.next?.length) h += '<div class="nextup"><span class="lbl small">Next match</span><div>' + p.next.map(id => w[id] ? '<span class="m">' + avatar(w[id], 28, { teamRing: p.mode === 'teams' }) + esc(w[id].name) + '</span>' : '').join('') + '</div></div>';
  h += nightBoard(s, 28);
  if (you.host) h += finButtons(s, p.game === 'rally' ? 'Next match' : p.game === 'sled' ? 'Ride again' : 'Fly again');
  else h += '<div class="wait">' + (s.flow === 'night' ? 'Points added to Game Night. ' : '') + 'Waiting for the host...</div>';
  return h + '</div>';
}

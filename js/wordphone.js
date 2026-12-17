// Doodle Dash phone screen (drawer, guessers, watchers). Loaded on demand when the game starts.
// Drawer: picks one of 3 words, then draws; strokes go to the host in small batches ({ d: [sid, color, width, x,y,...] }).
// Guessers: type guesses; the board mirrors the host's ops log from the rt snapshots ({ dv, o0, n, ops }).
// The drawer's own board is drawn locally (instant); the host's ops are only used to rebuild after a reconnect.
import { avatar, esc } from './art.js';
import { sfx } from './sfx.js';
import { StrokeBoard, blanks, WICON, EASEL_ART, ready } from './wordart.js';
import { DOODLE } from './games/doodle.js';
export { ready };
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const DOT = [10, 16, 26];

export function mountWordPhone(root, { send, getState, top }) {
  let st = getState().st, you = getState().you; const me = you.pid; const playId = st.play.id;
  root.innerHTML = '<div class="bg"></div><div class="stage play wph">' + top + '<div class="wbar"><div class="who" data-who></div><div class="clk" data-clk>' + WICON.clock + '<b>0</b></div></div><div class="wbody" data-body style="display:flex;flex-direction:column;gap:10px;flex:1;min-height:0"></div></div>';
  const body = root.querySelector('[data-body]'), whoEl = root.querySelector('[data-who]'), clkEl = root.querySelector('[data-clk]');
  let view = '', board = null, cv = null, dv = null, idx = 0, synced = false;
  let ci = 0, wi = 1, sid = (Date.now() % 100000) * 10, pending = [], drawing = null, flushT = 0, mine = [], lastClock = -1, clockAt = 0, clockVal = 0;

  // ---------- board ----------
  function mountBoard(wrap, drawer) {
    cv = wrap.querySelector('canvas'); board = new StrokeBoard(cv, { glow: 0.6 });
    const fit = () => { const r = wrap.getBoundingClientRect(); if (!r.width || !r.height) return; const k = DOODLE.H / DOODLE.W; let w = r.width, h = w * k; if (h > r.height) { h = r.height; w = h / k; } board.size(Math.floor(w), Math.floor(h), Math.min(2, devicePixelRatio || 1)); };
    fit(); requestAnimationFrame(fit); board._fit = fit; board._ro = new ResizeObserver(() => fit()); board._ro.observe(wrap);
    idx = 0; synced = false; send({ t: 'in', sync: 1 }); // ask the host for the full drawing so far
    if (drawer) wireDraw(wrap);
  }
  const toBoard = (e) => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * DOODLE.W), Math.round((e.clientY - r.top) / r.height * DOODLE.H)]; };
  function wireDraw(wrap) {
    wrap.addEventListener('pointerdown', (e) => {
      if (getState().st.play?.stage !== 'draw') return; e.preventDefault(); wrap.setPointerCapture?.(e.pointerId);
      sid++; drawing = { id: e.pointerId, last: null }; addPt(...toBoard(e)); wrap.querySelector('.hint')?.style.setProperty('opacity', '0');
    });
    wrap.addEventListener('pointermove', (e) => {
      if (!drawing || drawing.id !== e.pointerId) return; e.preventDefault();
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const x of evs) addPt(...toBoard(x));
    });
    const end = (e) => { if (drawing && drawing.id === e.pointerId) { drawing = null; flush(); } };
    wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);
  }
  function addPt(x, y) {
    const l = drawing.last; if (l && Math.hypot(x - l[0], y - l[1]) < 4) return; drawing.last = [x, y];
    board.apply(['s', sid, ci, wi, x, y]); pending.push(x, y);
    if (!flushT) flushT = setTimeout(flush, 45);
  }
  function flush() { clearTimeout(flushT); flushT = 0; if (!pending.length) return; send({ t: 'in', d: [sid, ci, wi, ...pending] }); pending = []; }

  // host ops (rt snapshots)
  function onRt(m) {
    if (m.id !== playId) return; const d = m.d;
    if (d && board) {
      if (d.dv !== dv) { dv = d.dv; idx = 0; synced = false; board.reset(); }
      if (d.o0 === -1) { if (isDrawer() && synced) { idx = d.n; return evs(m); } board.reset(); for (const op of d.ops) board.apply(op); idx = d.n; synced = true; }
      else if (d.ops) {
        if (d.o0 !== idx) { if (synced) send({ t: 'in', sync: 1 }); synced = false; }
        else { if (!isDrawer()) for (const op of d.ops) board.apply(op); idx = d.n; }
      }
    }
    evs(m);
  }
  function evs(m) {
    for (const e of m.ev || []) {
      if (e.e === 'solve') { if (e.pid === me) { sfx.correct(); buzz([30, 40, 60]); } else sfx.lock?.(); }
      else if (e.e === 'turn') { sfx.whoosh?.(); if (e.pid === me) buzz(40); }
      else if (e.e === 'go') sfx.beep?.(true);
      else if (e.e === 'hint') sfx.lock?.();
      else if (e.e === 'close' && e.pid === me) buzz(20);
    }
  }
  const isDrawer = () => getState().st.play?.drawer === me;

  // ---------- screens ----------
  function render(key, html, after) { if (view === key) return false; view = key; if (board) { board._ro?.disconnect(); board = null; cv = null; } body.innerHTML = html; after?.(); return true; }
  function center(art, t, s) { return '<div class="center">' + (art ? '<div class="art">' + art + '</div>' : '') + '<div class="t">' + t + '</div>' + (s ? '<div class="s">' + s + '</div>' : '') + '</div>'; }
  const boardHtml = (drawer) => '<div class="padwrap' + (drawer ? ' draw' : '') + '"><canvas></canvas>' + (drawer ? '<div class="hint">Draw here</div>' : '') + '</div>';

  function toolsHtml() {
    return '<div class="tools"><div class="swatches">' + DOODLE.colors.map((c, i) => '<button class="sw' + (c === 'erase' ? ' er' : '') + (i === ci ? ' on' : '') + '" data-ci="' + i + '" style="' + (c === 'erase' ? '' : 'background:' + c + ';') + '--c:' + (c === 'erase' ? '#ff9ab8' : c) + '" aria-label="' + (c === 'erase' ? 'Eraser' : 'Color') + '"></button>').join('') + '</div>'
      + '<div class="trow"><div class="seg">' + DOODLE.widths.map((w, i) => '<button class="' + (i === wi ? 'on' : '') + '" data-wi="' + i + '" aria-label="Brush size"><span class="dot" style="width:' + DOT[i] + 'px;height:' + DOT[i] + 'px"></span></button>').join('') + '</div>'
      + '<button class="ibtn" data-undo aria-label="Undo">' + WICON.undo + '</button><button class="ibtn" data-clear aria-label="Clear">' + WICON.trash + '</button></div></div>';
  }
  function wireTools() {
    body.querySelectorAll('[data-ci]').forEach(b => b.onclick = () => { ci = +b.dataset.ci; body.querySelectorAll('[data-ci]').forEach(x => x.classList.toggle('on', x === b)); buzz(8); });
    body.querySelectorAll('[data-wi]').forEach(b => b.onclick = () => { wi = +b.dataset.wi; body.querySelectorAll('[data-wi]').forEach(x => x.classList.toggle('on', x === b)); buzz(8); });
    body.querySelector('[data-undo]').onclick = () => { flush(); board?.apply(['u']); send({ t: 'in', u: 1 }); buzz(10); };
    let armed = 0; const clr = body.querySelector('[data-clear]');
    clr.onclick = () => { if (Date.now() - armed > 1500) { armed = Date.now(); clr.style.borderColor = 'var(--red)'; setTimeout(() => clr.style.borderColor = '', 1500); return; } flush(); board?.apply(['x']); send({ t: 'in', x: 1 }); buzz([10, 30, 10]); };
  }
  function guessHtml() { return '<form class="guessrow" data-gf><input data-g maxlength="' + DOODLE.maxGuess + '" placeholder="Type your guess" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send"><button class="btn green" aria-label="Send guess">' + WICON.send + '</button></form><div class="mine" data-mine></div>'; }
  function wireGuess() {
    const f = body.querySelector('[data-gf]'); const inp = f.querySelector('input');
    f.onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; send({ t: 'in', g: v }); mine.push(v); if (mine.length > 6) mine.shift(); inp.value = ''; inp.focus(); buzz(6); paintMine(); };
  }
  function paintMine(close) {
    const el = body.querySelector('[data-mine]'); if (!el) return;
    el.innerHTML = mine.slice().reverse().map(g => '<span class="' + (close && g === close ? 'close' : '') + '">' + esc(g) + (close && g === close ? ' · so close!' : '') + '</span>').join('');
  }

  function update(s, y) {
    st = s; you = y || you; const p = s.play; if (!p || p.id !== playId) return; const wg = you.wg || {};
    const w = Object.fromEntries(s.players.map(q => [q.id, q])); const dr = w[p.drawer]; const teams = p.mode === 'teams';
    // header: who is drawing + my score
    const meQ = w[me] || { name: '?' };
    whoEl.innerHTML = (dr ? avatar(dr, 40, { teamRing: teams }) : avatar(meQ, 40)) + '<div style="min-width:0"><div class="nm">' + (p.stage === 'intro' ? 'Doodle Dash' : dr ? (p.drawer === me ? 'You\'re drawing!' : esc(dr.name) + ' is drawing') : '') + '</div><div class="sub">You: ' + Number(p.score?.[me] || 0).toLocaleString('en-US') + ' pts' + (teams && p.teamScore ? ' · Red ' + p.teamScore.red + ' / Blue ' + p.teamScore.blue : '') + '</div></div>';
    if (p.clock !== lastClock) { lastClock = p.clock; const hot = p.stage === 'draw' && p.clock <= 10; clkEl.querySelector('b').textContent = p.clock; clkEl.classList.toggle('hot', hot); if (hot && p.clock > 0 && p.clock <= 5) sfx.tick?.(); }
    clkEl.style.visibility = p.stage === 'pick' || p.stage === 'draw' ? '' : 'hidden';

    if (p.stage === 'intro') return void render('intro', center(EASEL_ART, 'Get ready to doodle!', teams ? 'Teams take turns. Guess your teammate\'s drawing.' : 'Everyone draws once. Faster right guesses score more.'));
    if (p.stage === 'reveal' && p.reveal) {
      const n = Object.keys(p.solved || {}).length; const pts = p.reveal.pts?.[me];
      const why = p.reveal.why === 'away' ? 'The drawer left' : p.reveal.why === 'all' ? 'Everybody got it!' : 'Time\'s up!';
      if (render('reveal' + p.turn, center('', why, '') )) {
        body.querySelector('.center').innerHTML = '<div class="lbl">' + why + '</div>' + (p.reveal.word ? '<div class="s">The word was</div><div class="rw">' + esc(p.reveal.word.toUpperCase()) + '</div>' : '')
          + '<div class="s">' + n + (n === 1 ? ' player' : ' players') + ' got it</div>' + (pts ? '<div class="pts">+' + pts + ' for you</div>' : '');
        if (pts) buzz([20, 30, 20]);
      }
      return;
    }
    if (p.stage === 'pick') {
      if (p.drawer === me) {
        if (render('pick' + p.turn + (wg.choices || []).map(c => c.w).join(), '<div class="lbl" style="text-align:center">Pick a word to draw</div><div class="choices">' + (wg.choices || []).map((c, i) => '<button class="choice" data-pick="' + i + '"><span>' + esc(c.cat) + '</span><b>' + esc(c.w) + '</b></button>').join('') + '</div>'
          + (wg.reroll ? '<button class="btn ghost" data-reroll>' + WICON.dice + ' New words</button>' : '') + '<div class="s" style="text-align:center;color:var(--muted);font-weight:700;font-size:13px">Nobody else can see these.</div>', () => {
          body.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { send({ t: 'in', pick: +b.dataset.pick }); b.style.borderColor = 'var(--gold)'; buzz(15); });
          body.querySelector('[data-reroll]')?.addEventListener('click', () => { send({ t: 'in', reroll: 1 }); buzz(10); });
          buzz([40, 40, 40]);
        })) {}
      } else render('wait' + p.turn, center(EASEL_ART, esc(dr?.name || 'Someone') + ' is picking a word', wg.role === 'guesser' ? 'Get your guesses ready!' : teams ? 'Other team\'s turn. Watch and wait.' : ''));
      return;
    }
    if (p.stage === 'draw') {
      if (p.drawer === me) {
        if (render('draw' + p.turn, '<div class="wordban"><span class="lbl">Draw</span><span class="w">' + esc((wg.word || '').toUpperCase()) + '</span></div>' + boardHtml(true) + toolsHtml(), () => { mountBoard(body.querySelector('.padwrap'), true); wireTools(); })) {}
        return;
      }
      const solved = p.solved?.[me] != null; const key = 'g' + p.turn + (solved ? 's' : '') + wg.role;
      if (render(key, '<div class="maskrow" data-mask></div>' + boardHtml(false) + (wg.role === 'guesser' ? (solved ? '<div class="got"><img class="gotburst" src="/assets/svg/doodle-guess-burst.svg" alt=""><div class="big">You got it!</div><div class="w">' + esc((wg.word || '').toUpperCase()) + '</div></div>' : guessHtml()) : '<div class="s" style="text-align:center;font-weight:800;color:var(--txt2)">' + (teams ? 'The other team is guessing this one.' : 'Watch the drawing!') + (wg.word ? ' The word is <b>' + esc(wg.word.toUpperCase()) + '</b>.' : '') + '</div>'), () => {
        mountBoard(body.querySelector('.padwrap'), false); if (wg.role === 'guesser' && !solved) wireGuess(); paintMine(wg.close);
        if (solved) buzz([30, 40, 80]);
      })) {}
      const mk = body.querySelector('[data-mask]'); if (mk) mk.innerHTML = blanks(p.mask) + (p.cat ? '<div class="cat">' + esc(p.cat) + ' · ' + p.mask.replace(/[^_a-z0-9]/gi, '').length + ' letters</div>' : '');
      if (wg.close) paintMine(wg.close);
      return;
    }
  }
  function destroy() { flush(); board?._ro?.disconnect(); }
  update(st, you);
  return { update, onRt, destroy };
}

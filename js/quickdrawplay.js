// Quick Draw Duel screens: TV board (reads the host sim directly) and the phone controller (big tap pad).
// Loaded on demand when Quick Draw Duel starts. Art: /assets/svg/qd-*.svg when present, with drawn-in-code fallbacks.
import { avatar, esc } from './art.js';
import { sfx } from './sfx.js';
import { gameName } from './engine.js';

const css = new Promise((res) => { if (document.querySelector('link[data-qd]')) return res(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/css/quickdraw.css'; l.dataset.qd = '1'; l.onload = l.onerror = () => res(); document.head.appendChild(l); });
export const ready = css;
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const ord = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
// art with a code fallback: each file is checked once; until it exists the drawn-in-code version is used
const HAS = {}; for (const n of ['qd-backdrop', 'qd-draw', 'qd-foul', 'qd-hat']) { const im = new Image(); im.onload = () => { HAS[n] = true; }; im.src = '/assets/svg/' + n + '.svg'; }
const img = (name, cls) => HAS[name] ? '<img class="' + cls + '" src="/assets/svg/' + name + '.svg" alt="">' : '';
const WATCH = '<svg class="qdwatch" viewBox="0 0 100 110"><circle cx="50" cy="12" r="7" fill="none" stroke="#ffd23f" stroke-width="5"/><circle cx="50" cy="62" r="42" fill="#ffd23f" stroke="#1a0f3d" stroke-width="5"/><circle cx="50" cy="62" r="33" fill="#fff8e1" stroke="#1a0f3d" stroke-width="3"/><g stroke="#1a0f3d" stroke-width="4" stroke-linecap="round"><line x1="50" y1="62" x2="50" y2="38" class="hand"/><line x1="50" y1="62" x2="66" y2="62"/></g><circle cx="50" cy="62" r="4" fill="#ff3b5c"/></svg>';
const HAT0 = '<svg class="qdhat" viewBox="0 0 200 140"><path d="M10 100 Q100 140 190 100 Q170 92 150 96 L140 40 Q100 20 60 40 L50 96 Q30 92 10 100Z" fill="#ffd23f" stroke="#1a0f3d" stroke-width="6" stroke-linejoin="round"/><path d="M52 84 Q100 98 148 84 L145 70 Q100 82 55 70Z" fill="#ff3b5c" stroke="#1a0f3d" stroke-width="5" stroke-linejoin="round"/><path d="M100 64 l5 10 11 1-8 7 3 11-11-6-11 6 3-11-8-7 11-1z" fill="#fff" stroke="#1a0f3d" stroke-width="3" stroke-linejoin="round"/></svg>';
const HAT_ = () => HAS['qd-hat'] ? '<img class="qdhat" src="/assets/svg/qd-hat.svg" alt="">' : HAT0;
const resLine = (r) => !r ? '' : r.foul ? '<span class="bad">FOUL ' + r.pts + '</span>' : r.miss ? '<span class="miss">no tap</span>' : '<span class="ms">' + r.ms + ' ms</span><span class="pt">+' + r.pts + '</span>';

// ---------- TV ----------
export function mountQuickDrawTV(stage, room) {
  let st = room.s, dead = false, drawT = 0, lastPh = '', lastR = -1; const W = () => Object.fromEntries((Array.isArray(st.players) ? st.players : Object.values(st.players)).map(p => [p.id, p]));
  stage.innerHTML = '<div class="qdv">' + img('qd-backdrop', 'qdbg') + '<header class="th ph"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag">' + gameName('quickdraw').toUpperCase() + '</div></div>'
    + '<div class="hright"><div class="pill" data-rd>Draw <b>1</b></div></div><button class="tvend" data-act="endgame">End game</button></header>'
    + '<main class="qdmain"><section class="qdcenter" data-c></section><aside class="panel qdside"><div class="lbl">Scores</div><div class="tsum" data-tsum></div><ol data-sb></ol></aside></main></div>';
  const center = stage.querySelector('[data-c]');
  const onEv = (evs) => { for (const e of evs) {
    if (e.e === 'draw') { drawT = setTimeout(() => { if (!dead) { center.classList.add('drawn'); sfx.beep(true); } }, 350); } // TV shows it a beat later: eyes belong on the phones
    else if (e.e === 'fake') sfx.whoosh(); else if (e.e === 'foul') sfx.wrong(); else if (e.e === 'tap') sfx.ding(); else if (e.e === 'round' && e.win) sfx.correct();
  } };
  room.rtListeners ||= new Set(); room.rtListeners.add(onEv);
  const tick = setInterval(() => { if (!dead && room.rt?.sim) paint(); }, 100);
  function paint() {
    const sim = room.rt?.sim; if (!sim) return; const f = sim.snap(); const p = st.play; if (!p) return; const w = W();
    const ids = p.players; const key = f.ph + '|' + f.r + '|' + f.cue + '|' + JSON.stringify(f.in) + '|' + (f.ph === 'countdown' ? Math.ceil(f.c) : '');
    if (key === center.dataset.k) return; center.dataset.k = key;
    if (f.ph !== lastPh || f.r !== lastR) { if (f.ph !== 'draw') { clearTimeout(drawT); center.classList.remove('drawn'); } lastPh = f.ph; lastR = f.r; }
    const card = (id) => { const q = w[id]; if (!q) return ''; const s = f.in[id]; const r = p.last?.[id];
      return '<div class="qdp' + (s === -1 ? ' foul' : s ? ' in' : '') + (q.connected ? '' : ' away') + (p.mode === 'teams' && q.team ? ' ' + q.team : '') + (f.ph === 'reveal' && r?.place === 1 ? ' win' : '') + '">' + (f.ph === 'reveal' && r?.place === 1 ? HAT_() : '') + avatar(q, 64, { teamRing: p.mode === 'teams' }) + '<b>' + esc(q.name) + '</b><span class="st">'
        + (f.ph === 'reveal' ? resLine(r) : s === -1 ? '<span class="bad">TOO SOON!</span>' : s ? '<span class="ok">TAPPED</span>' : f.ph === 'draw' ? '...' : 'steady') + '</span></div>'; };
    let big;
    if (f.ph === 'countdown') big = '<div class="qdbig cd">' + Math.max(1, Math.ceil(f.c)) + '</div><div class="qdsub">Phones out. Thumbs OFF the screen!</div>';
    else if (f.ph === 'steady') big = f.cue ? '<div class="qdbig fake">' + esc(f.cue) + '</div><div class="qdsub">Gotcha? Don\'t tap on fakes!</div>' : WATCH + '<div class="qdbig steady">STEADY...</div><div class="qdsub">Eyes on your phones. Wait for DRAW!</div>';
    else if (f.ph === 'draw') big = '<div class="qdsign">' + img('qd-draw', 'qdart') + '<div class="qdbig draw">DRAW!</div></div><div class="qdsub">TAP TAP TAP!</div>';
    else { const order = ids.filter(id => p.last?.[id]?.place).sort((a, b) => p.last[a].ms - p.last[b].ms); const win = order[0] && w[order[0]];
      big = win ? '<div class="qdwin">' + HAT_() + avatar(win, 120, { teamRing: p.mode === 'teams' }) + '</div><div class="qdbig rv">' + esc(win.name) + '</div><div class="qdsub">wins draw ' + f.r + ' in <b>' + p.last[order[0]].ms + ' ms</b></div>' : '<div class="qdbig rv">Nobody!</div><div class="qdsub">Everyone jumped the gun. Try again!</div>'; }
    center.innerHTML = '<div class="qdstage ph-' + f.ph + '">' + big + '</div><div class="qdgrid n' + Math.min(8, ids.length) + '">' + ids.map(card).join('') + '</div>';
  }
  function update(s) {
    st = s; const p = s.play; if (!p) return; const w = W(); const teams = p.mode === 'teams';
    stage.querySelector('[data-rd]').innerHTML = 'Draw <b>' + Math.max(1, p.round || 1) + '</b> of ' + p.rounds;
    const ids = p.players.slice().sort((a, b) => (p.score[b] || 0) - (p.score[a] || 0));
    stage.querySelector('[data-sb]').innerHTML = ids.map((id, i) => { const q = w[id]; if (!q) return ''; return '<li class="' + (teams && q.team ? q.team : '') + (q.connected ? '' : ' away') + '"><span class="rk">' + (i + 1) + '</span>' + avatar(q, 46, { teamRing: teams }) + '<span class="nm">' + esc(q.name) + '</span><b>' + (p.score[id] || 0) + '</b></li>'; }).join('');
    stage.querySelector('[data-tsum]').innerHTML = teams && p.teamScore ? '<div class="r"><span>RED</span><b>' + p.teamScore.red + '</b></div><div class="b"><span>BLUE</span><b>' + p.teamScore.blue + '</b></div>' : '';
    center.dataset.k = ''; paint();
  }
  function destroy() { dead = true; clearInterval(tick); clearTimeout(drawT); room.rtListeners?.delete(onEv); }
  return { update, destroy };
}

// ---------- phone ----------
export function mountQuickDrawPhone(root, { send, getState, top }) {
  let st = getState().st; const play = st.play, me = getState().you.pid; const playing = play.players.includes(me);
  const meP = () => st.players.find(p => p.id === me) || { name: '?' };
  root.innerHTML = '<div class="bg"></div><div class="stage play qdph' + (playing ? '' : ' watch') + '">' + top
    + '<div class="qdhud"><div class="who">' + avatar(meP(), 40, { teamRing: play.mode === 'teams' }) + '<div><div class="sc" data-sc>0</div><div class="sub" data-rd>Get ready</div></div></div></div>'
    + '<button class="qdpad" data-pad><div class="qdface" data-face></div></button></div>';
  const pad = root.querySelector('[data-pad]'), face = root.querySelector('[data-face]');
  const L = { r: 0, ph: 'countdown', drawAt: 0, done: false, res: null, cue: 0, c: 3 };
  const show = (cls, html) => { pad.className = 'qdpad ' + cls; if (face.dataset.h !== html) { face.dataset.h = html; face.innerHTML = html; } }; // only redraw on change, so animations play once
  function render() {
    if (!playing) {
      const msg = L.ph === 'draw' ? ['draw', '<div class="big">DRAW!</div><div class="sm">You\'re watching this round</div>'] : L.ph === 'reveal' ? ['rv', '<div class="big">Draw ' + L.r + '</div><div class="sm">Next one coming up</div>'] : ['steady', '<div class="big">Watch the TV</div><div class="sm">You\'re cheering this round</div>'];
      return show(msg[0], msg[1]);
    }
    if (L.ph === 'countdown') return show('steady', '<div class="big">' + Math.max(1, Math.ceil(L.c)) + '</div><div class="sm">Hands ready. Don\'t touch yet!</div>');
    if (L.done === 'foul') return show('foul', img('qd-foul', 'art') + '<div class="big">TOO SOON!</div><div class="sm">' + (L.foulFake ? 'That was a fake! ' : '') + '−25 points. Wait for the next one.</div>');
    if (L.ph === 'reveal' && L.resFor !== L.r) return show(L.done ? 'in' : 'steady', '<div class="big">' + (L.done ? L.done + ' <small>ms</small>' : '...') + '</div><div class="sm">Checking times...</div>');
    if (L.ph === 'reveal') { const r = L.res; return show('rv' + (r?.place === 1 ? ' won' : ''), r?.place === 1 ? HAT_() + '<div class="big">FASTEST!</div><div class="sm">' + r.ms + ' ms · +' + r.pts + '</div>' : r?.place ? '<div class="big">' + ord(r.place) + '</div><div class="sm">' + r.ms + ' ms · +' + r.pts + '</div>' : r?.foul ? '<div class="big">Foul</div><div class="sm">−25 points</div>' : '<div class="big">Too slow!</div><div class="sm">No tap this draw</div>'); }
    if (L.done) return show('in', '<div class="big">' + L.done + ' <small>ms</small></div><div class="sm">Locked in! Waiting for the others...</div>');
    if (L.ph === 'draw') return show('draw', img('qd-draw', 'art') + '<div class="big">DRAW!</div><div class="sm">TAP!</div>');
    if (L.cue) return show('fake', '<div class="big">' + esc(L.cue) + '</div><div class="sm">Is it DRAW? Look again...</div>');
    show('steady', WATCH + '<div class="big">STEADY...</div><div class="sm">Tap the moment you see DRAW!</div>');
  }
  const newRound = (r) => { if (r !== L.r) { L.r = r; L.drawAt = 0; L.done = false; L.res = null; L.cue = 0; L.foulFake = false; } };
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (!playing || L.done || L.ph === 'reveal' || L.ph === 'countdown' || !L.r) return;
    if (L.ph === 'draw' && L.drawAt) { const ms = Math.round(performance.now() - L.drawAt); L.done = ms; send({ t: 'in', tap: L.r, ms }); buzz(20); sfx.ding(); }
    else { L.done = 'foul'; L.foulFake = !!L.cue; send({ t: 'in', tap: L.r, early: 1 }); buzz([90, 50, 90]); sfx.wrong(); }
    render();
  });
  function onRt(m) {
    if (m.id !== play.id) return; const d = m.d;
    for (const e of m.ev || []) {
      if (e.e === 'steady') { newRound(e.r); L.ph = 'steady'; }
      else if (e.e === 'fake') { L.cue = e.w; if (playing) buzz(12); }
      else if (e.e === 'draw') { newRound(e.r); L.ph = 'draw'; L.cue = 0; L.drawAt = performance.now(); if (playing && !L.done) { buzz(60); sfx.beep(true); } }
      else if (e.e === 'round' && e.win === me) sfx.correct();
    }
    newRound(d.r); if (d.ph === 'draw' && !L.drawAt) L.drawAt = performance.now(); // missed the event: start timing now (never in your favor)
    L.ph = d.ph; L.c = d.c; if (d.ph === 'steady') L.cue = d.cue || 0;
    if (d.in?.[me] === -1 && L.done !== 'foul') { L.done = 'foul'; }
    render();
  }
  function update(s) {
    st = s; const p = s.play; if (!p || p.id !== play.id) return;
    root.querySelector('[data-sc]').textContent = (p.score?.[me] || 0) + ' pts';
    root.querySelector('[data-rd]').textContent = p.stage === 'countdown' ? 'Get ready' : 'Draw ' + Math.max(1, p.round) + ' of ' + p.rounds;
    if (p.ph === 'reveal' && p.round === L.r) { L.res = p.last?.[me] || null; L.resFor = L.r; L.ph = 'reveal'; render(); }
  }
  update(st); render();
  return { update, onRt, destroy() {} };
}

// Balloon Pump screens: TV wall of balloons and the phone pump.
import { avatar, esc } from './art.js';
import { sfx } from './sfx.js';
import { gameName } from './engine.js';

const css = new Promise((res) => { if (document.querySelector('link[data-minis]')) return res(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/css/minis.css'; l.dataset.minis = '1'; l.onload = l.onerror = () => res(); document.head.appendChild(l); });
export const ready = css;
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const plist = (st) => Array.isArray(st.players) ? st.players : Object.values(st.players);
const PER = 10;
// balloon size: grows fast early, slower later so a 40-pump monster still fits
const scale = (n) => 0.32 + 0.68 * Math.min(1, Math.sqrt(n / 40));
const BALLOON = (color, n, golden) => '<svg class="bln" viewBox="0 0 120 170" style="--s:' + scale(n).toFixed(3) + '"><g class="body"><ellipse cx="60" cy="66" rx="50" ry="60" fill="' + (golden ? '#ffd23f' : color) + '" stroke="#1a0f3d" stroke-width="5"/>'
  + '<ellipse cx="40" cy="40" rx="12" ry="18" fill="#fff" opacity=".45" transform="rotate(-25 40 40)"/><path d="M53 124 L60 134 L67 124Z" fill="' + (golden ? '#ffd23f' : color) + '" stroke="#1a0f3d" stroke-width="4" stroke-linejoin="round"/></g>'
  + '<path class="str" d="M60 134 C52 146 68 154 60 168" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/></svg>';
const POP = '<svg class="popfx" viewBox="0 0 160 160"><g fill="#ffd23f" stroke="#1a0f3d" stroke-width="4" stroke-linejoin="round"><path d="M80 10l12 38 38-16-22 34 40 12-40 10 20 36-36-20-12 40-10-40-36 20 20-36-40-10 40-12-22-34 38 16z"/></g><text x="80" y="92" text-anchor="middle" font-family="Lilita One,system-ui" font-size="34" fill="#fff" stroke="#1a0f3d" stroke-width="4" paint-order="stroke">POP!</text></svg>';

// ---------- TV ----------
export function mountBalloonTV(stage, room) {
  let st = room.s, dead = false;
  stage.innerHTML = '<div class="bpv"><header class="th ph"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag">' + gameName('balloon').toUpperCase() + '</div></div>'
    + '<div class="hright"><div class="pill gold" data-gold style="display:none">GOLDEN BALLOON · 2x</div><div class="pill" data-rd>Balloon <b>1</b></div><div class="pill clock" data-clk>18</div></div><button class="tvend" data-act="endgame">End game</button></header>'
    + '<main class="bpmain"><section class="bpwall" data-wall></section><aside class="panel qdside"><div class="lbl">Scores</div><div class="tsum" data-tsum></div><ol data-sb></ol></aside></main><div class="bpmsg" data-msg></div></div>';
  const wall = stage.querySelector('[data-wall]'), msg = stage.querySelector('[data-msg]');
  const onEv = (evs) => { for (const e of evs) { if (e.e === 'pop') { sfx.boom(); const c = wall.querySelector('[data-p="' + e.pid + '"]'); c?.classList.add('shake'); } else if (e.e === 'bank') sfx.ding(); else if (e.e === 'round') { sfx.whoosh(); msg.className = 'bpmsg show'; msg.textContent = e.golden ? 'GOLDEN BALLOON! Double points' : 'Balloon ' + e.r + ' · PUMP!'; setTimeout(() => { if (!dead) msg.className = 'bpmsg'; }, 1400); } } };
  room.rtListeners ||= new Set(); room.rtListeners.add(onEv);
  const tick = setInterval(() => { if (!dead && room.rt?.sim) paint(); }, 90);
  function paint() {
    const sim = room.rt.sim; const f = sim.snap(); const p = st.play; if (!p) return; const W = Object.fromEntries(plist(st).map(q => [q.id, q]));
    stage.querySelector('[data-clk]').textContent = f.ph === 'pump' ? f.c : f.ph === 'countdown' ? Math.max(1, f.c) : '–';
    const last = f.ph === 'reveal' ? sim.last : null;
    const key = JSON.stringify(f.b) + f.ph + f.r; if (wall.dataset.k === key) return; wall.dataset.k = key;
    wall.className = 'bpwall n' + Math.min(8, p.players.length);
    wall.innerHTML = p.players.map(id => { const q = W[id]; if (!q) return ''; const [n, s] = f.b[id] || [0, 0]; const L = last?.[id];
      return '<div class="bpc s' + s + (q.connected ? '' : ' away') + (p.mode === 'teams' && q.team ? ' ' + q.team : '') + '" data-p="' + id + '"><div class="air">' + (s === 2 ? POP : BALLOON(q.color || '#ff4f9a', n, f.g)) + (s === 1 ? '<div class="banked">+' + n * PER * (f.g ? 2 : 1) + '</div>' : '') + '</div>'
        + '<div class="who">' + avatar(q, 44, { teamRing: p.mode === 'teams' }) + '<b>' + esc(q.name) + '</b></div><div class="num">' + (L ? (L.st === 'pop' ? 'popped at ' + L.size : L.st === 'none' ? 'no pumps' : 'banked ' + L.size + ' · popped at ' + L.pop) : s === 2 ? 'POPPED' : s === 1 ? 'BANKED' : n + ' pumps') + '</div></div>'; }).join('');
  }
  function update(s) {
    st = s; const p = s.play; if (!p) return; const W = Object.fromEntries(plist(s).map(q => [q.id, q])); const teams = p.mode === 'teams';
    stage.querySelector('[data-rd]').innerHTML = 'Balloon <b>' + Math.max(1, p.round || 1) + '</b> of ' + p.rounds; stage.querySelector('[data-gold]').style.display = p.golden ? '' : 'none';
    const ids = p.players.slice().sort((a, b) => (p.score[b] || 0) - (p.score[a] || 0));
    stage.querySelector('[data-sb]').innerHTML = ids.map((id, i) => { const q = W[id]; if (!q) return ''; return '<li class="' + (teams && q.team ? q.team : '') + (q.connected ? '' : ' away') + '"><span class="rk">' + (i + 1) + '</span>' + avatar(q, 46, { teamRing: teams }) + '<span class="nm">' + esc(q.name) + '</span><b>' + (p.score[id] || 0) + '</b></li>'; }).join('');
    stage.querySelector('[data-tsum]').innerHTML = teams && p.teamScore ? '<div class="r"><span>RED</span><b>' + p.teamScore.red + '</b></div><div class="b"><span>BLUE</span><b>' + p.teamScore.blue + '</b></div>' : '';
    wall.dataset.k = ''; if (room.rt?.sim) paint();
  }
  function destroy() { dead = true; clearInterval(tick); room.rtListeners?.delete(onEv); }
  return { update, destroy };
}

// ---------- phone ----------
export function mountBalloonPhone(root, { send, getState, top }) {
  let st = getState().st; const play = st.play, me = getState().you.pid; const playing = play.players.includes(me);
  const meP = () => st.players.find(p => p.id === me) || { name: '?', color: '#ff4f9a' };
  root.innerHTML = '<div class="bg"></div><div class="stage play bpph' + (playing ? '' : ' watch') + '">' + top
    + '<div class="qdhud"><div class="who">' + avatar(meP(), 40, { teamRing: play.mode === 'teams' }) + '<div><div class="sc" data-sc>0 pts</div><div class="sub" data-rd>Get ready</div></div></div><div class="clk" data-clk></div></div>'
    + '<div class="bpsky" data-sky></div><div class="bpbtns"><button class="bank" data-bank>BANK</button><button class="pump" data-pump>PUMP</button></div></div>';
  const sky = root.querySelector('[data-sky]'), bankB = root.querySelector('[data-bank]'), pumpB = root.querySelector('[data-pump]');
  const L = { ph: 'countdown', r: 0, sent: 0, host: 0, s: 0, g: 0, c: 3, last: null, poppedAt: 0 };
  let html = '';
  const size = () => Math.max(L.sent, L.host);
  function render() {
    const n = size(); const pts = n * PER * (L.g ? 2 : 1); let h;
    if (!playing) h = '<div class="note">Watch the TV<br><small>You\'re cheering this one</small></div>';
    else if (L.ph === 'countdown') h = '<div class="note big">' + Math.max(1, L.c) + '<br><small>Pump to grow it. Bank before it pops!</small></div>';
    else if (L.ph === 'reveal') h = L.last ? (L.last.st === 'pop' ? POP + '<div class="note">Popped at ' + L.last.size + '<br><small>0 points this balloon</small></div>' : L.last.st === 'none' ? '<div class="note">No pumps<br><small>Next one!</small></div>' : BALLOON(meP().color, L.last.size, L.g) + '<div class="note">+' + L.last.pts + '<br><small>It would have popped at ' + L.last.pop + '</small></div>') : '<div class="note">...</div>';
    else if (L.s === 2) h = POP + '<div class="note">POP!<br><small>0 points. Ouch.</small></div>';
    else if (L.s === 1) h = BALLOON(meP().color, n, L.g) + '<div class="note">+' + pts + ' banked<br><small>Safe! Waiting for the others...</small></div>';
    else h = BALLOON(meP().color, n, L.g) + '<div class="note">' + n + ' pumps<br><small>worth ' + pts + (L.g ? ' (2x)' : '') + '</small></div>';
    if (h !== html) { html = h; sky.innerHTML = h; }
    const live = playing && L.ph === 'pump' && L.s === 0;
    pumpB.disabled = !live; bankB.disabled = !live || n === 0; bankB.textContent = n ? 'BANK +' + pts : 'BANK';
    sky.style.setProperty('--wob', live ? Math.min(1, n / 30).toFixed(2) : 0);
  }
  pumpB.addEventListener('pointerdown', (e) => { e.preventDefault(); if (pumpB.disabled) return; L.sent++; send({ t: 'in', pump: 1 }); buzz(10); sfx.tap(); sky.classList.remove('puff'); void sky.offsetWidth; sky.classList.add('puff'); render(); });
  bankB.addEventListener('pointerdown', (e) => { e.preventDefault(); if (bankB.disabled) return; send({ t: 'in', bank: 1 }); L.s = 1; buzz([20, 30, 20]); render(); });
  function onRt(m) {
    if (m.id !== play.id) return; const d = m.d;
    for (const e of m.ev || []) {
      if (e.e === 'pop' && e.pid === me) { L.s = 2; buzz([120, 40, 160]); sfx.boom(); }
      else if (e.e === 'bank' && e.pid === me) sfx.ding();
    }
    if (d.r !== L.r) { L.r = d.r; L.sent = 0; L.host = 0; L.s = 0; L.last = null; }
    const b = d.b[me] || [0, 0]; L.host = b[0]; if (b[1] === 2) L.s = 2; else if (b[1] === 1) L.s = 1; else if (L.s === 1 && b[1] === 0 && d.ph === 'pump') { /* bank in flight */ }
    if (L.s === 2 || (L.s === 1 && b[1] === 1)) L.sent = Math.min(L.sent, b[0]);
    L.ph = d.ph; L.g = d.g; L.c = d.c;
    root.querySelector('[data-clk]').textContent = d.ph === 'pump' ? d.c + 's' : '';
    render();
  }
  function update(s) {
    st = s; const p = s.play; if (!p || p.id !== play.id) return;
    root.querySelector('[data-sc]').textContent = (p.score?.[me] || 0) + ' pts';
    root.querySelector('[data-rd]').textContent = p.stage === 'countdown' ? 'Get ready' : (p.golden ? 'GOLDEN · ' : '') + 'Balloon ' + Math.max(1, p.round) + ' of ' + p.rounds;
    if (p.last && p.round === L.r) { L.last = p.last[me] || null; L.ph = 'reveal'; render(); }
  }
  update(st); render();
  return { update, onRt, destroy() {} };
}

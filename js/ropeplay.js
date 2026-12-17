// Rope Rumble screens: TV arena (reads the host sim every frame) and the phone PULL pad.
import { avatar, esc } from './art.js';
import { sfx } from './sfx.js';
import { gameName } from './engine.js';

const css = new Promise((res) => { if (document.querySelector('link[data-minis]')) return res(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/css/minis.css'; l.dataset.minis = '1'; l.onload = l.onerror = () => res(); document.head.appendChild(l); });
export const ready = css;
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const plist = (st) => Array.isArray(st.players) ? st.players : Object.values(st.players);
const SIDE = { red: 'RED', blue: 'BLUE' };

// ---------- TV ----------
export function mountRopeTV(stage, room) {
  let st = room.s, dead = false, raf = 0, lastTaps = {}, shownPh = '', shownR = -1;
  stage.innerHTML = '<div class="rrv"><header class="th ph"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag">' + gameName('rope').toUpperCase() + '</div></div>'
    + '<div class="hright"><div class="pill" data-rd>Pull <b>1</b></div><div class="pill clock" data-clk>30</div></div><button class="tvend" data-act="endgame">End game</button></header>'
    + '<main class="rrarena"><div class="rrscore"><div class="sd red"><span>RED</span><b data-wr>0</b></div><div class="mid" data-need></div><div class="sd blue"><b data-wb>0</b><span>BLUE</span></div></div>'
    + '<div class="rrfield"><div class="sky"></div><div class="ground"></div><div class="mud"></div><div class="line l"></div><div class="line r"></div>'
    + '<div class="rope" data-rope><div class="cord"></div><div class="flag"><i></i></div><div class="rrteam red" data-tr></div><div class="rrteam blue" data-tb></div></div></div>'
    + '<div class="rrbanner" data-ban></div></main></div>';
  const rope = stage.querySelector('[data-rope]'), ban = stage.querySelector('[data-ban]'), field = stage.querySelector('.rrfield');
  const onEv = (evs) => { for (const e of evs) {
    if (e.e === 'heave') { ban.className = 'rrbanner heave show'; ban.innerHTML = 'HEAVE!'; sfx.power(); setTimeout(() => { if (!dead && ban.classList.contains('heave')) ban.className = 'rrbanner'; }, 900); }
    else if (e.e === 'won') { ban.className = 'rrbanner show ' + (e.side || 'tie'); ban.innerHTML = e.side ? SIDE[e.side] + ' WINS THE PULL!' : 'DEAD EVEN!'; e.side ? sfx.fanfare() : sfx.close(); }
    else if (e.e === 'pull') { ban.className = 'rrbanner show go'; ban.innerHTML = 'PULL!'; sfx.whoosh(); setTimeout(() => { if (!dead && ban.classList.contains('go')) ban.className = 'rrbanner'; }, 800); }
  } };
  room.rtListeners ||= new Set(); room.rtListeners.add(onEv);
  function frame() {
    if (dead) return; raf = requestAnimationFrame(frame); const sim = room.rt?.sim; if (!sim) return; const f = sim.snap();
    const half = field.clientWidth * 0.3; rope.style.transform = 'translateX(' + (f.x * half).toFixed(1) + 'px)';
    field.classList.toggle('heaving', !!f.hv);
    for (const [id, n] of Object.entries(f.t)) { if (n > (lastTaps[id] || 0)) { const el = rope.querySelector('[data-p="' + id + '"]'); if (el) { el.classList.remove('tug'); void el.offsetWidth; el.classList.add('tug'); } } lastTaps[id] = n; }
    if (f.ph !== shownPh || f.r !== shownR) { shownPh = f.ph; shownR = f.r; if (f.ph === 'countdown') { ban.className = 'rrbanner show go'; ban.innerHTML = 'Get a grip...'; } }
    if (f.ph === 'countdown') ban.innerHTML = 'Get a grip... ' + Math.max(1, f.c);
    stage.querySelector('[data-clk]').textContent = f.ph === 'pull' ? f.c : '–';
  }
  function update(s) {
    st = s; const p = s.play; if (!p) return; const W = Object.fromEntries(plist(s).map(q => [q.id, q])); const sides = p.sides || p.layout?.sides || {};
    for (const side of ['red', 'blue']) { const box = rope.querySelector(side === 'red' ? '[data-tr]' : '[data-tb]'); const ids = p.players.filter(id => sides[id] === side);
      const key = ids.join() + ids.map(id => W[id]?.connected).join(); if (box.dataset.k === key) continue; box.dataset.k = key;
      box.innerHTML = ids.map(id => W[id] ? '<div class="puller" data-p="' + id + '">' + avatar(W[id], 74, { teamRing: true }) + '<span>' + esc(W[id].name) + '</span></div>' : '').join(''); }
    stage.querySelector('[data-wr]').textContent = p.wins?.red ?? 0; stage.querySelector('[data-wb]').textContent = p.wins?.blue ?? 0;
    stage.querySelector('[data-rd]').innerHTML = 'Pull <b>' + Math.max(1, p.round || 1) + '</b> of ' + p.rounds;
    stage.querySelector('[data-need]').textContent = p.rounds > 1 ? 'First to ' + p.need : 'One pull';
  }
  raf = requestAnimationFrame(frame);
  function destroy() { dead = true; cancelAnimationFrame(raf); room.rtListeners?.delete(onEv); }
  return { update, destroy };
}

// ---------- phone ----------
export function mountRopePhone(root, { send, getState, top }) {
  let st = getState().st; const play = st.play, me = getState().you.pid; const sides = play.sides || play.layout?.sides || {}; const side = sides[me];
  const meP = () => st.players.find(p => p.id === me) || { name: '?' };
  root.innerHTML = '<div class="bg"></div><div class="stage play rrph ' + (side || 'watch') + '">' + top
    + '<div class="rrhud"><div class="sc"><span class="r">RED <b data-wr>0</b></span><span class="c" data-c></span><span class="b"><b data-wb>0</b> BLUE</span></div>'
    + '<div class="meter"><i class="l"></i><i class="r"></i><div class="knot" data-knot></div></div></div>'
    + '<button class="rrpad" data-pad><div class="rrface" data-face></div></button></div>';
  const pad = root.querySelector('[data-pad]'), face = root.querySelector('[data-face]'), knot = root.querySelector('[data-knot]');
  const L = { ph: 'countdown', c: 3, hv: 0, n: 0, mine: 0, x: 0, won: null, r: 0 };
  let html = '';
  const show = (cls, h) => { pad.className = 'rrpad ' + cls; if (h !== html) { html = h; face.innerHTML = h; } };
  function render() {
    knot.style.left = (50 + L.x * 42).toFixed(1) + '%';
    if (!side) return show('watch', '<div class="big">Cheer!</div><div class="sm">You\'re watching this one</div>');
    if (L.ph === 'countdown') return show('wait', '<div class="big">' + Math.max(1, L.c) + '</div><div class="sm">Grab the rope... tap PULL as fast as you can</div>');
    if (L.ph === 'break') return show(L.won === side ? 'won' : L.won ? 'lost' : 'wait', '<div class="big">' + (L.won === side ? 'WON IT!' : L.won ? 'Pulled over!' : 'Dead even!') + '</div><div class="sm">' + L.mine + ' pulls from you this round</div>');
    show('pull' + (L.hv ? ' heave' : ''), '<div class="big">' + (L.hv ? 'HEAVE!' : 'PULL!') + '</div><div class="sm">' + (L.hv ? 'Tap tap tap! 2.5x pull' : 'Tap as fast as you can') + '</div><div class="cnt">' + L.mine + '</div>');
  }
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!side || L.ph !== 'pull') return; L.n++; L.mine++; buzz(8); pad.classList.remove('hit'); void pad.offsetWidth; pad.classList.add('hit'); render(); });
  const flush = setInterval(() => { if (L.n) { send({ t: 'in', n: L.n }); L.n = 0; } }, 90);
  function onRt(m) {
    if (m.id !== play.id) return; const d = m.d;
    for (const e of m.ev || []) {
      if (e.e === 'heave' && side) { buzz([40, 30, 40]); sfx.power(); }
      else if (e.e === 'won') { L.won = e.side; if (side) e.side === side ? sfx.correct() : sfx.wrong(); }
      else if (e.e === 'pull') { L.mine = 0; L.won = null; }
    }
    if (d.r !== L.r) { L.r = d.r; L.mine = 0; }
    L.ph = d.ph; L.c = d.c; L.hv = d.hv; L.x = d.x; root.querySelector('[data-wr]').textContent = d.w[0]; root.querySelector('[data-wb]').textContent = d.w[1];
    root.querySelector('[data-c]').textContent = d.ph === 'pull' ? d.c + 's' : ''; render();
  }
  function update(s) { st = s; }
  render();
  return { update, onRt, destroy() { clearInterval(flush); } };
}

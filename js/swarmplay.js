// Star Swarm screens: TV board (reads the host sim directly) and the phone controller (renders rt snapshots).
// Loaded on demand when Star Swarm starts. All art is drawn in code (original neon ships and bugs, no sprites).
import { avatar, esc } from './art.js';
import { sfx } from './sfx.js';
import { gameName } from './engine.js';
import { FX, Interp, colorOf } from './games/draw.js';
import { SW } from './games/swarm.js';

const css = new Promise((res) => { if (document.querySelector('link[data-swarm]')) return res(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/css/swarm.css'; l.dataset.swarm = '1'; l.onload = l.onerror = res; document.head.appendChild(l); });
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.max(0, s) % 60).padStart(2, '0');
const FONT = '"Lilita One",system-ui';

// ---------- stars (deterministic, 3 parallax layers) ----------
const STARS = Array.from({ length: 140 }, (_, i) => { const a = Math.sin(i * 127.1) * 43758.5453, b = Math.sin(i * 311.7) * 12543.13; return { x: (a - Math.floor(a)) * SW.W, y: (b - Math.floor(b)) * SW.H, l: i % 3 }; });

// ---------- art ----------
function ship(c, x, y, k, col, { flame = 1, boost = false, ghost = false, t = 0 } = {}) {
  c.save(); c.translate(x, y); c.scale(k, k); if (ghost) c.globalAlpha *= 0.55;
  const fl = (boost ? 34 : 18) * flame * (0.8 + 0.3 * Math.sin(t * 40));
  c.fillStyle = boost ? '#ffd23f' : '#55e6ff'; c.shadowColor = c.fillStyle; c.shadowBlur = 18;
  c.beginPath(); c.moveTo(-8, 16); c.lineTo(0, 16 + fl); c.lineTo(8, 16); c.fill();
  if (boost) { c.beginPath(); c.moveTo(-22, 14); c.lineTo(-17, 14 + fl * 0.6); c.lineTo(-12, 14); c.moveTo(12, 14); c.lineTo(17, 14 + fl * 0.6); c.lineTo(22, 14); c.fill(); }
  c.shadowColor = col; c.shadowBlur = boost ? 30 : 16;
  c.beginPath(); c.moveTo(0, -32); c.lineTo(11, -6); c.lineTo(28, 14); c.lineTo(24, 20); c.lineTo(9, 13); c.lineTo(0, 19); c.lineTo(-9, 13); c.lineTo(-24, 20); c.lineTo(-28, 14); c.lineTo(-11, -6); c.closePath();
  c.fillStyle = col; c.fill(); c.shadowBlur = 0; c.lineWidth = 3.5; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.moveTo(0, 19); c.lineTo(9, 13); c.lineTo(24, 20); c.lineTo(28, 14); c.lineTo(11, -6); c.lineTo(0, 6); c.fill();
  c.fillStyle = '#d9fbff'; c.beginPath(); c.ellipse(0, -9, 5, 9, 0, 0, 6.283); c.fill();
  c.restore();
}
const BUG = [
  { body: '#ffd23f', dark: '#ff8a1f', wing: 'rgba(160,230,255,.85)', r: 1 },   // bee
  { body: '#ff4f9a', dark: '#b3135a', wing: 'rgba(255,190,240,.9)', r: 1.08 }, // fly
  { body: '#3ee36e', dark: '#0d6b2c', wing: 'rgba(150,255,190,.85)', r: 1.35 }, // boss
];
function bug(c, x, y, k, kind, hp, t, id, moving, flapFixed) {
  const B = BUG[kind]; const flap = flapFixed ?? (0.35 + 0.65 * Math.abs(Math.sin(t * (moving ? 22 : 9) + id)));
  const body = kind === 2 && hp < 2 ? '#b07cff' : B.body;
  c.save(); c.translate(x, y); c.scale(k * B.r, k * B.r); if (moving) c.rotate(Math.sin(t * 6 + id) * 0.25);
  c.fillStyle = B.wing; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2;
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 15, -6, 13, 10 * flap, s * 0.5, 0, 6.283); c.fill(); c.stroke(); }
  c.shadowColor = body; c.shadowBlur = 16; c.fillStyle = body; c.beginPath(); c.ellipse(0, 2, 13, 17, 0, 0, 6.283); c.fill(); c.shadowBlur = 0;
  c.lineWidth = 3; c.strokeStyle = '#1a0f3d'; c.stroke();
  c.fillStyle = B.dark; for (const yy of [4, 11]) { c.beginPath(); c.ellipse(0, yy, 11, 2.6, 0, 0, 6.283); c.fill(); }
  if (kind === 2) { c.strokeStyle = body; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, -13); c.lineTo(-13, -25); c.moveTo(6, -13); c.lineTo(13, -25); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-13, -26, 3.5, 0, 6.283); c.arc(13, -26, 3.5, 0, 6.283); c.fill(); }
  else { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, -13); c.quadraticCurveTo(-8, -22, -12, -21); c.moveTo(4, -13); c.quadraticCurveTo(8, -22, 12, -21); c.stroke(); }
  c.fillStyle = '#fff'; c.beginPath(); c.arc(-5, -5, 4.2, 0, 6.283); c.arc(5, -5, 4.2, 0, 6.283); c.fill();
  c.fillStyle = '#1a0f3d'; c.beginPath(); c.arc(-4.4, -4.2, 2.2, 0, 6.283); c.arc(5.6, -4.2, 2.2, 0, 6.283); c.fill();
  c.restore();
}
// ---------- sprite art (assets/svg); until a file loads, the code-drawn version is used ----------
const SPRITE_FILES = { bee: 'bug-bee', fly: 'bug-fly', boss: 'bug-boss', bossHurt: 'bug-boss-hurt', ship: 'ship', shot: 'shot', nebula: 'swarm-nebula', planet: 'swarm-planet', boom: 'swarm-boom' };
const BOOMS = []; // explosion sprites: { x, y, at, s }
const IMG = {}; let imgGen = 0;
if (typeof Image !== 'undefined') for (const [k, f] of Object.entries(SPRITE_FILES)) { const im = new Image(); im.onload = () => { IMG[k] = im; imgGen++; }; im.src = '/assets/svg/' + f + '.svg'; }
// ---------- sprite cache (glow is expensive: draw each sprite once per size, then stamp it) ----------
const SPR = new Map();
function sprite(key, size, draw) {
  let c = SPR.get(key); if (c) return c; if (SPR.size > 400) SPR.clear();
  c = document.createElement('canvas'); c.width = c.height = Math.ceil(size); const x = c.getContext('2d'); x.translate(size / 2, size / 2); draw(x); SPR.set(key, c); return c;
}
const stamp = (c, img, x, y) => c.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
function bugS(c, x, y, k, kind, hp, t, id, moving) {
  const fr = Math.floor((0.35 + 0.65 * Math.abs(Math.sin(t * (moving ? 22 : 9) + id))) * 4); const kk = Math.round(k * 40) / 40;
  const art = kind === 2 ? (hp < 2 ? IMG.bossHurt : IMG.boss) : kind === 1 ? IMG.fly : IMG.bee;
  const img = art ? sprite('B' + kind + hp + fr + kk + ':' + imgGen, 96 * kk * BUG[kind].r, (g) => { const sz = (kind === 2 ? 78 : 60) * kk; const sq = 0.9 + 0.1 * (fr / 3); g.shadowColor = BUG[kind].body; g.shadowBlur = 14 * kk; g.drawImage(art, -sz / 2, -sz * sq / 2, sz, sz * sq); })
    : sprite('b' + kind + hp + fr + kk, 96 * kk * BUG[kind].r, (g) => bug(g, 0, 0, kk, kind, hp, 0, 0, false, (fr + 0.5) / 4));
  if (moving) { c.save(); c.translate(x, y); c.rotate(Math.sin(t * 6 + id) * 0.25); stamp(c, img, 0, 0); c.restore(); } else stamp(c, img, x, y);
}
function shipS(c, x, y, k, col, boost, t, rot = 0) {
  const kk = Math.round(k * 40) / 40;
  const img = IMG.ship ? sprite('S' + col + (boost ? 1 : 0) + kk + ':' + imgGen, 110 * kk, (g) => { const sz = 66 * kk; const t = document.createElement('canvas'); t.width = t.height = Math.ceil(sz); const x = t.getContext('2d');
      x.drawImage(IMG.ship, 0, 0, sz, sz); x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, sz, sz); x.globalCompositeOperation = 'destination-in'; x.drawImage(IMG.ship, 0, 0, sz, sz);
      g.shadowColor = boost ? '#ffd23f' : col; g.shadowBlur = (boost ? 26 : 14) * kk; g.drawImage(t, -sz / 2, -sz / 2 - 4 * kk); })
    : sprite('s' + col + (boost ? 1 : 0) + kk, 110 * kk, (g) => ship(g, 0, 0, kk, col, { flame: 0, boost }));
  const fl = (boost ? 34 : 18) * (0.8 + 0.3 * Math.sin(t * 40)) * kk;
  c.save(); c.translate(x, y); if (rot) c.rotate(rot);
  if (!rot) { c.fillStyle = boost ? 'rgba(255,210,63,.9)' : 'rgba(85,230,255,.9)'; c.beginPath(); c.moveTo(-8 * kk, 16 * kk); c.lineTo(0, 16 * kk + fl); c.lineTo(8 * kk, 16 * kk); c.fill();
    if (boost) { c.beginPath(); c.moveTo(-22 * kk, 14 * kk); c.lineTo(-17 * kk, 14 * kk + fl * .6); c.lineTo(-12 * kk, 14 * kk); c.moveTo(12 * kk, 14 * kk); c.lineTo(17 * kk, 14 * kk + fl * .6); c.lineTo(22 * kk, 14 * kk); c.fill(); } }
  stamp(c, img, 0, 0); c.restore();
}
// f: { S, E, B, Q, bm, cap }  o: { ships: [{ color, name, me }], fx, t, tags, myX }
let _bg = null, _bgk = 0;
function bgGrad(c, k) { if (_bg && _bgk === k) return _bg; _bgk = k; _bg = c.createLinearGradient(0, 0, 0, SW.H * k); _bg.addColorStop(0, '#0b0628'); _bg.addColorStop(1, '#170a3d'); return _bg; }
export function drawSwarm(c, W, H, f, o) {
  const k = Math.min(W / SW.W, H / SW.H); const ox = (W - SW.W * k) / 2, oy = (H - SW.H * k) / 2; const t = o.t;
  const [sx, sy] = o.fx ? o.fx.offset(k) : [0, 0];
  c.clearRect(0, 0, W, H); c.save(); c.translate(ox + sx, oy + sy);
  const g = bgGrad(c, k);
  c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, SW.W * k, SW.H * k, 18 * k * 2); c.fill(); c.save(); c.clip();
  if (IMG.nebula) { const bg = sprite('NEB' + Math.round(SW.W * k) + ':' + imgGen, 1, () => {}); if (!bg._neb) { bg.width = Math.round(SW.W * k); bg.height = Math.round(SW.H * k); const x = bg.getContext('2d'); x.globalAlpha = 0.75; x.drawImage(IMG.nebula, 0, 0, bg.width, bg.height); bg._neb = 1; } c.drawImage(bg, 0, 0); }
  if (IMG.planet) { const ps = 260 * k; c.globalAlpha = 0.9; c.drawImage(IMG.planet, SW.W * k - ps * 0.85, (60 + Math.sin(t * 0.05) * 20) * k, ps, ps); c.globalAlpha = 1; }
  for (let l = 0; l < 3; l++) { const sp = [18, 40, 80][l]; c.globalAlpha = [0.35, 0.6, 0.95][l]; c.fillStyle = l === 2 ? '#fff' : '#9fe9ff'; c.beginPath();
    for (const s of STARS) if (s.l === l) c.rect(s.x * k, ((s.y + t * sp) % SW.H) * k, (l + 1) * k * 1.4, (l + 1) * k * 1.4 * (l === 2 ? 2.4 : 1)); c.fill(); }
  c.globalAlpha = 1;
  const gy = (SW.shipY + 44) * k; const gg = c.createLinearGradient(0, gy - 60 * k, 0, SW.H * k); gg.addColorStop(0, 'rgba(85,230,255,0)'); gg.addColorStop(1, 'rgba(85,230,255,.14)'); c.fillStyle = gg; c.fillRect(0, gy - 60 * k, SW.W * k, SW.H * k);
  const E = f.E || []; const pos = {};
  for (let i = 0; i < E.length; i += 6) pos[E[i]] = [E[i + 2], E[i + 3]];
  // tractor beam
  if (f.bm && pos[f.bm[0]]) {
    const [bx, by] = pos[f.bm[0]]; const bt = f.bm[1]; const a = bt < 0.5 ? bt * 0.6 : Math.min(1, 1.2 - Math.max(0, bt - 2.2) * 1.6);
    const top = (by + 28) * k, bot = (SW.shipY + 34) * k; const w0 = 18 * k, w1 = 86 * k; const X = bx * k;
    const bg = c.createLinearGradient(0, top, 0, bot); bg.addColorStop(0, 'rgba(120,255,240,' + (0.55 * a) + ')'); bg.addColorStop(1, 'rgba(120,180,255,' + (0.18 * a) + ')');
    c.fillStyle = bg; c.beginPath(); c.moveTo(X - w0, top); c.lineTo(X + w0, top); c.lineTo(X + w1, bot); c.lineTo(X - w1, bot); c.fill();
    c.strokeStyle = 'rgba(200,255,250,' + (0.7 * a) + ')'; c.lineWidth = 3 * k;
    for (let i = 0; i < 5; i++) { const u = ((t * 1.4 + i / 5) % 1); const yy = bot - (bot - top) * u; const ww = w1 + (w0 - w1) * u; c.beginPath(); c.moveTo(X - ww, yy); c.lineTo(X + ww, yy); c.stroke(); }
  }
  for (let i = 0; i < E.length; i += 6) bugS(c, E[i + 2] * k, E[i + 3] * k, k, E[i + 1], E[i + 4], t, E[i], E[i + 5]);
  // captured ships ride above their boss
  for (const [si, eid] of f.cap || []) { const p = pos[eid]; const sh = o.ships[si]; if (!p || !sh) continue; c.save(); c.globalAlpha = 0.85; shipS(c, p[0] * k, (p[1] - 52) * k, k * 0.8, sh.color, false, t, Math.PI + Math.sin(t * 3) * 0.2); c.restore();
    c.fillStyle = '#fff'; c.font = '400 ' + Math.round(18 * k * 1.4) + 'px ' + FONT; c.textAlign = 'center'; c.fillText('HELP!', p[0] * k, (p[1] - 86) * k); }
  // shots
  const B = f.B || []; c.fillStyle = 'rgba(255,210,63,.28)'; for (let i = 0; i < B.length; i += 2) c.fillRect(B[i] * k - 6 * k, B[i + 1] * k - 16 * k, 12 * k, 32 * k);
  if (IMG.shot) { const w = 9 * k, h = 26 * k; for (let i = 0; i < B.length; i += 2) c.drawImage(IMG.shot, B[i] * k - w / 2, B[i + 1] * k - h / 2, w, h); }
  else { c.fillStyle = '#fff6b8'; for (let i = 0; i < B.length; i += 2) c.fillRect(B[i] * k - 2.5 * k, B[i + 1] * k - 12 * k, 5 * k, 24 * k); }
  const Q = f.Q || []; c.fillStyle = 'rgba(255,59,138,.3)'; c.beginPath(); for (let i = 0; i < Q.length; i += 2) { c.moveTo(Q[i] * k + 11 * k, Q[i + 1] * k); c.arc(Q[i] * k, Q[i + 1] * k, 11 * k, 0, 6.283); } c.fill();
  c.fillStyle = '#ffc0dc'; c.beginPath(); for (let i = 0; i < Q.length; i += 2) { c.moveTo(Q[i] * k + 5 * k, Q[i + 1] * k); c.arc(Q[i] * k, Q[i + 1] * k, 5 * k, 0, 6.283); } c.fill();
  // ships
  (f.S || []).forEach((s, i) => {
    const sh = o.ships[i]; if (!sh || s[1] === 0 || s[1] === 2) return; const x = (sh.me && o.myX != null ? o.myX : s[0]) * k, y = SW.shipY * k;
    if (s[1] === 3 && Math.floor(t * 10) % 2) c.globalAlpha = 0.45;
    shipS(c, x, y, k * 1.15, sh.color, !!s[2], t + i);
    c.globalAlpha = 1;
    if (s[1] === 3) { c.strokeStyle = 'rgba(160,240,255,.8)'; c.lineWidth = 3 * k; c.beginPath(); c.arc(x, y - 4 * k, 44 * k, 0, 6.283); c.stroke(); }
    if (o.tags || sh.me) { c.font = '400 ' + Math.round((sh.me ? 20 : 17) * Math.max(1, k * 1.25)) + 'px ' + FONT; c.textAlign = 'center'; c.fillStyle = sh.me ? '#ffd23f' : 'rgba(255,255,255,.85)'; c.fillText(sh.me ? 'YOU' : sh.name.slice(0, 9), x, y + 58 * k * (o.tags ? 1 : 1.3)); }
  });
  if (IMG.boom) { const now = performance.now(); for (let i = BOOMS.length - 1; i >= 0; i--) { const b = BOOMS[i]; const a = (now - b.at) / 420; if (a >= 1) { BOOMS.splice(i, 1); continue; } const sz = b.s * (0.6 + a * 0.8) * k; c.globalAlpha = 1 - a * a; c.drawImage(IMG.boom, b.x * k - sz / 2, b.y * k - sz / 2, sz, sz); } c.globalAlpha = 1; }
  if (o.fx) o.fx.draw(c, (x, y) => [x * k, y * k], k * 1.3);
  c.restore(); c.restore();
}
export function lerpSwarm(a, b, u) {
  const pa = {}; for (let i = 0; i < a.E.length; i += 6) pa[a.E[i]] = i;
  const E = b.E.slice(); for (let i = 0; i < E.length; i += 6) { const j = pa[E[i]]; if (j == null) continue; const dx = E[i + 2] - a.E[j + 2], dy = E[i + 3] - a.E[j + 3]; if (dx * dx + dy * dy > 200 * 200) continue; E[i + 2] = a.E[j + 2] + dx * u; E[i + 3] = a.E[j + 3] + dy * u; }
  const S = b.S.map((s, i) => { const p = a.S[i]; if (!p || p[1] === 0 || s[1] === 0) return s; const r = s.slice(); r[0] = p[0] + (s[0] - p[0]) * u; return r; });
  return { ...b, E, S };
}
// shared FX for events (TV + phone)
function onEvents(evs, fx, shipsOf, me) {
  for (const e of evs) {
    if (e.e === 'kill') { if (e.k === 'boss') BOOMS.push({ x: e.x, y: e.y, at: performance.now(), s: 120 }); const col = e.k === 'boss' ? '#3ee36e' : e.k === 'fly' ? '#ff4f9a' : '#ffd23f'; fx.burst(e.x, e.y, col, e.big ? 26 : 14, e.big ? 520 : 380); fx.burst(e.x, e.y, '#fff', 6, 260); if (e.big) fx.shake(0.18);
      fx.pop('+' + e.pts, e.x, e.y - 20, e.pid === me ? '#ffd23f' : 'rgba(255,255,255,.85)', e.pid === me ? 44 : 30); }
    else if (e.e === 'boom') { BOOMS.push({ x: e.x, y: e.y, at: performance.now(), s: 150 }); fx.burst(e.x, e.y, shipsOf(e.pid)?.color || '#fff', 40, 560); fx.burst(e.x, e.y, '#ffd23f', 18, 380); fx.shake(e.pid === me ? 0.8 : 0.4); }
    else if (e.e === 'pop') fx.burst(e.x, e.y, '#fff', 14, 340);
    else if (e.e === 'rescue') fx.pop('RESCUE +' + SW.rescue, e.x, SW.shipY - 90, '#55e6ff', 44);
    else if (e.e === 'caught') fx.pop('CAUGHT!', e.x, SW.shipY - 120, '#ff8ac0', 44);
    else if (e.e === 'ding') fx.burst(e.x, e.y, '#fff', 5, 220);
  }
}
function sounds(evs, me, tv) {
  for (const e of evs) {
    if (e.e === 'kill') { if (tv || e.pid === me) sfx.zap(e.big); }
    else if (e.e === 'boom') { if (tv || e.pid === me) sfx.boom(); }
    else if (e.e === 'beam') sfx.beam();
    else if (e.e === 'rescue') sfx.rescue();
    else if (e.e === 'boost') { if (tv || e.pid === me) sfx.power(); }
    else if (e.e === 'wave' && e.n > 1) sfx.whoosh();
    else if (e.e === 'go') sfx.beep(true);
    else if (e.e === 'ding' && (tv || e.pid === me)) sfx.ding();
  }
}

// ---------- TV ----------
export function mountSwarmTV(stage, room) {
  let st = room.s, raf = 0, last = performance.now(), dead = false, lastCd = null; const fx = new FX(); const t0 = performance.now();
  stage.innerHTML = '<div class="swv"><header class="th ph"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag">' + gameName('swarm').toUpperCase() + '</div></div>'
    + '<div class="hright"><div class="pill" data-wave>Wave <b>1</b></div><div class="pill swclock" data-clock><b>0:00</b></div></div><button class="tvend" data-act="endgame">End game</button></header>'
    + '<main class="swmain"><div class="swboard"><canvas></canvas><div class="swover" data-over></div></div><aside class="panel swside"><div class="lbl">Scores</div><div class="tsum" data-tsum></div><ol data-sb></ol><div class="swhow"><b>Slide</b> your thumb to steer. Ships fire on their own.<br><b>BOOST</b> fills as you blast bugs. Shoot a boss to save a caught pilot!</div></aside></main></div>';
  const cv = stage.querySelector('canvas'), c = cv.getContext('2d'), over = stage.querySelector('[data-over]');
  const size = () => { const r = cv.parentElement.getBoundingClientRect(); const s = r.width / cv.parentElement.offsetWidth || 1; cv.width = Math.round(cv.parentElement.offsetWidth * 1.25); cv.height = Math.round(cv.parentElement.offsetHeight * 1.25); };
  size();
  const ships = () => { const w = Object.fromEntries((Array.isArray(st.players) ? st.players : Object.values(st.players)).map(p => [p.id, p])); return st.play.players.map(id => ({ id, color: colorOf(w[id], st.play.mode), name: w[id]?.name || '' })); };
  let shipList = ships(); const shipsOf = (id) => shipList.find(s => s.id === id);
  const onEv = (evs) => { onEvents(evs, fx, shipsOf, null); sounds(evs, null, true); };
  room.rtListeners ||= new Set(); room.rtListeners.add(onEv);
  let lastShots = 0;
  const frame = () => {
    if (dead) return; raf = requestAnimationFrame(frame); if (document.hidden) return;
    const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now; fx.update(dt);
    const sim = room.rt?.sim; if (!sim) return; const f = sim.snap();
    if (f.B.length > lastShots + 2) sfx.pew(); lastShots = f.B.length;
    drawSwarm(c, cv.width, cv.height, f, { ships: shipList, fx, t: (now - t0) / 1000, tags: true });
  };
  raf = requestAnimationFrame(frame);
  function update(s) {
    st = s; const p = s.play; if (!p) return; shipList = ships(); const w = Object.fromEntries(s.players.map(q => [q.id, q])); const teams = p.mode === 'teams';
    stage.querySelector('[data-wave] b').textContent = Math.max(1, p.wave || 1);
    const ck = stage.querySelector('[data-clock]'); ck.querySelector('b').textContent = p.stage === 'countdown' ? 'READY' : mmss(p.clock); ck.classList.toggle('hot', p.stage === 'live' && p.clock <= 10);
    if (p.stage === 'live' && p.clock <= 5 && p.clock > 0 && p.clock !== lastCd) { lastCd = p.clock; sfx.tick(); }
    const ids = p.players.slice().sort((a, b) => (p.score[b] || 0) - (p.score[a] || 0));
    stage.querySelector('[data-sb]').innerHTML = ids.map((id, i) => { const q = w[id]; if (!q) return ''; return '<li class="' + (teams && q.team ? q.team : '') + (q.connected ? '' : ' away') + '"><span class="rk">' + (i + 1) + '</span>' + avatar(q, 46, { teamRing: teams }) + '<span class="nm">' + esc(q.name) + '</span><span class="hearts">' + [0, 1].map(i => '<i class="' + (i < (p.lives?.[id] ?? 2) ? 'on' : '') + '"></i>').join('') + '</span><b>' + fmt(p.score[id]) + '</b></li>'; }).join('');
    stage.querySelector('[data-tsum]').innerHTML = teams && p.teamScore ? '<div class="r"><span>RED</span><b>' + fmt(p.teamScore.red) + '</b></div><div class="b"><span>BLUE</span><b>' + fmt(p.teamScore.blue) + '</b></div>' : '';
    const cd = p.stage === 'countdown' ? String(Math.max(1, p.clock)) : null;
    if (cd !== over.dataset.cd) { over.dataset.cd = cd || ''; over.innerHTML = cd ? '<div class="cdn">' + cd + '</div><div class="cds">Get your thumbs ready!</div>' : ''; over.classList.toggle('show', !!cd); if (cd) sfx.beep(false); }
  }
  function destroy() { dead = true; cancelAnimationFrame(raf); room.rtListeners?.delete(onEv); }
  return { update, destroy };
}

// ---------- phone ----------
export function mountSwarmPhone(root, { send, getState, top }) {
  let st = getState().st, you = getState().you; const play = st.play, me = you.pid; const idx = play.players.indexOf(me); const playing = idx >= 0; const notv = st.mode === 'notv';
  const fx = new FX(); const interp = new Interp(90); let latest = null, raf = 0, last = performance.now(); const t0 = performance.now();
  const meP = () => st.players.find(p => p.id === me) || { name: '?' };
  const col = colorOf(meP(), play.mode);
  root.innerHTML = '<div class="bg"></div><div class="stage play swp' + (notv ? ' nt' : ' tvm') + '" style="--c:' + col + '">' + top
    + '<div class="swhud"><div class="who">' + avatar(meP(), 40, { teamRing: play.mode === 'teams' }) + '<div><div class="sc" data-sc>0</div><div class="sub" data-sub>Get ready</div></div></div><div class="swclk" data-ck>0:00</div></div>'
    + '<div class="swwrap"><canvas></canvas><div class="swcd" data-cd></div></div>'
    + (playing ? '<button class="swboost" data-boost disabled><span class="fill" data-bf></span><span class="txt" data-bt>BOOST</span></button>'
      + '<div class="swpad" data-pad><div class="rail"></div><div class="knob" data-knob></div><div class="padtxt" data-pt>Slide to steer</div></div>' : '<div class="swwatch">You\'re watching this round. Cheer them on!</div>') + '</div>';
  const wrap = root.querySelector('.swwrap'), cv = wrap.querySelector('canvas'), c = cv.getContext('2d'); let W = 0, H = 0, dpr = 1;
  const size = () => { const r = wrap.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
  const ro = new ResizeObserver(size); ro.observe(wrap); size();
  const shipList = () => { const w = Object.fromEntries(st.players.map(p => [p.id, p])); return play.players.map(id => ({ id, color: colorOf(w[id], play.mode), name: w[id]?.name || '', me: id === me })); };
  let ships = shipList(); const shipsOf = (id) => ships.find(s => s.id === id);
  // local steering (instant on your phone; the host is the referee)
  const loc = { x: playing ? null : null, tx: null }; let sendAt = 0, sentX = null;
  const pad = root.querySelector('[data-pad]'), knob = root.querySelector('[data-knob]');
  const steer = (e) => { const r = pad.getBoundingClientRect(); const u = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); loc.tx = Math.round(SW.shipR + u * (SW.W - SW.shipR * 2)); knob.style.left = (u * 100) + '%'; pad.classList.add('on'); };
  if (pad) {
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture?.(e.pointerId); steer(e); root.querySelector('[data-pt]').style.opacity = 0; });
    pad.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') steer(e); });
    const up = () => pad.classList.remove('on'); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    root.querySelector('[data-boost]').addEventListener('pointerdown', (e) => { e.preventDefault(); const b = e.currentTarget; if (b.disabled) return; send({ t: 'in', bk: Date.now() }); buzz([15, 30, 15]); b.classList.add('fire'); setTimeout(() => b.classList.remove('fire'), 400); });
  }
  const frame = () => {
    raf = requestAnimationFrame(frame); const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now; fx.update(dt);
    if (playing && loc.tx != null) { if (loc.x == null) loc.x = loc.tx; const d = loc.tx - loc.x, m = SW.shipSpeed * dt; loc.x += Math.abs(d) <= m ? d : Math.sign(d) * m;
      if (loc.tx !== sentX && now - sendAt > 33) { sentX = loc.tx; sendAt = now; send({ t: 'in', x: loc.tx }); } }
    if (!latest || !W) return;
    const f = interp.sample(lerpSwarm) || latest; const ex = (now - latestAt) / 1000;
    const B = latest.B.slice(); for (let i = 1; i < B.length; i += 2) B[i] -= SW.bulletV * Math.min(0.12, ex);
    const my = latest.S[idx]; const myX = playing && my && (my[1] === 1 || my[1] === 3) && loc.x != null ? loc.x : null;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); drawSwarm(c, W, H, { ...f, B, Q: latest.Q }, { ships, fx, t: (now - t0) / 1000, tags: false, myX });
  };
  raf = requestAnimationFrame(frame);
  let latestAt = 0;
  function onRt(m) {
    if (m.id !== play.id) return; interp.push(m.d); latest = m.d; latestAt = performance.now();
    const my = m.d.S[idx];
    if (playing && my) {
      if (loc.x == null) { loc.x = my[0]; loc.tx = my[0]; }
      const b = root.querySelector('[data-boost]'); const full = my[3] >= 100 && my[1] !== 0 && my[1] !== 2;
      b.disabled = !full; b.classList.toggle('ready', full); b.classList.toggle('active', !!my[2]); root.querySelector('[data-bf]').style.width = (my[2] ? 100 : my[3]) + '%';
      root.querySelector('[data-bt]').textContent = my[2] ? 'BOOSTING!' : full ? 'BOOST READY · TAP' : 'BOOST';
      const hearts = '<span class="hearts">' + [0, 1].map(i => '<i class="' + (i < (my[5] ?? 2) ? 'on' : '') + '"></i>').join('') + '</span>';
      const sub = root.querySelector('[data-sub]'); sub.innerHTML = hearts + ((my[5] ?? 1) <= 0 ? '<span class="out-t">OUT · cheer them on!</span>' : my[1] === 0 ? '<span class="out-t">HIT! Back in a sec</span>' : my[1] === 2 ? '<span class="out-t">CAUGHT! Get rescued</span>' : my[4] >= 20 ? '<span class="ok-t">x2 streak · ' + my[4] + '</span>' : my[4] >= 10 ? '<span class="ok-t">x1.5 streak · ' + my[4] + '</span>' : my[4] ? my[4] + ' in a row' : 'Blast the bugs!');
    }
    const evs = m.ev || []; onEvents(evs, fx, shipsOf, me); sounds(evs, me, false);
    for (const e of evs) {
      if (e.pid !== me) continue;
      if (e.e === 'kill') buzz(e.big ? 25 : 8); else if (e.e === 'boom') { buzz([80, 40, 120]); flash(e.lives > 0 ? 'HIT! 1 LIFE LEFT' : 'OUT!'); } else if (e.e === 'caught') { buzz([40, 40, 40, 40, 120]); flash('CAUGHT!'); }
      else if (e.e === 'rescue') { buzz([30, 30, 60]); flash('RESCUE!'); } else if (e.e === 'boost') flash('BOOST!');
    }
  }
  let flashT = 0;
  function flash(t) { const el = root.querySelector('[data-cd]'); el.textContent = t; el.classList.add('show', 'msg'); clearTimeout(flashT); flashT = setTimeout(() => { el.classList.remove('show', 'msg'); el.textContent = ''; }, 900); }
  let lastCd = null;
  function update(s, y) {
    st = s; you = y || you; const p = s.play; if (!p || p.id !== play.id) return; ships = shipList();
    root.querySelector('[data-sc]').textContent = fmt(p.score?.[me] || 0) + (playing ? '' : '');
    const ck = root.querySelector('[data-ck]'); ck.textContent = p.stage === 'countdown' ? 'READY' : mmss(p.clock); ck.classList.toggle('hot', p.stage === 'live' && p.clock <= 10);
    if (!playing) { const ids = p.players.slice().sort((a, b) => (p.score[b] || 0) - (p.score[a] || 0)); const w = Object.fromEntries(s.players.map(q => [q.id, q])); root.querySelector('[data-sub]').textContent = 'Leader: ' + (w[ids[0]]?.name || '') + ' · wave ' + Math.max(1, p.wave || 1); }
    const cd = p.stage === 'countdown' ? String(Math.max(1, p.clock)) : null; const el = root.querySelector('[data-cd]');
    if (cd !== lastCd) { lastCd = cd; if (cd) { el.textContent = cd; el.classList.add('show'); el.classList.remove('msg'); sfx.beep(false); buzz(10); } else if (!el.classList.contains('msg')) { el.classList.remove('show'); el.textContent = ''; } }
  }
  function destroy() { cancelAnimationFrame(raf); ro.disconnect(); }
  update(st, you);
  return { update, onRt, destroy };
}
export const ready = css;

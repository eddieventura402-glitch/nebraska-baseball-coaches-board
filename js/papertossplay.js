// Paper Toss screens: TV office view + phone (office view on top, flick pad below).
// Throws are replayed from their launch numbers (see games/papertoss.js), so balls fly smoothly on every screen.
import { avatar, esc } from './art.js';
import { sfx } from './sfx.js';
import { gameName } from './engine.js';
import { PT, posAt, canXAt, powNeeded } from './games/papertoss.js';

const css = new Promise((res) => { if (document.querySelector('link[data-minis]')) return res(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/css/minis.css'; l.dataset.minis = '1'; l.onload = l.onerror = () => res(); document.head.appendChild(l); });
export const ready = css;
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const plist = (st) => Array.isArray(st.players) ? st.players : Object.values(st.players);
const ART = {}; for (const n of ['pt-office', 'pt-can', 'pt-ball', 'pt-fan']) { const im = new Image(); im.onload = () => { ART[n] = im; }; im.src = '/assets/svg/' + n + '.svg'; }
const SAY = { swish: 'SWISH!', in: 'IN!', rimin: 'RIM... IN!', rimout: 'RIM OUT!', miss: 'MISS' };
// Office art (1600x900): the floor starts at y=534. The 3D back wall sits at WALL_Z, so the two line up.
const ART_FLOOR_Y = 534, WALL_Z = 12.5;
// pt-can.svg (200x240): rim ellipse centered at y=45, 180 px wide; bottom at y=235.
const CAN_RIM_Y = 45 / 240, CAN_RIM_W = 180 / 200;

// ---------- the office, drawn in simple 3D (camera behind the thrower) ----------
function makeScene(canvas) {
  const ctx = canvas.getContext('2d'); const balls = new Map(); const pops = [], sparks = [];
  let can = { x: 0, z: 5, amp: 0, speed: 0 }, t0 = performance.now() / 1000, wind = 0, W = 0, H = 0, dpr = 1, wobble = 0;
  function size() { dpr = Math.min(2, window.devicePixelRatio || 1); const r = canvas.getBoundingClientRect(); W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const F = () => H * 1.55, HY = () => H * 0.24;
  const P = (x, y, z) => { const zc = z + 1.25, f = F() / zc; return [W / 2 + x * f, HY() + (1.45 - y) * f, f]; };
  const now = () => performance.now() / 1000;
  const canX = () => canXAt(can, now() - t0);
  function add(e, color, mine) { balls.set(e.id, { th: { vx: e.th[0], vy: e.th[1], vz: e.th[2], ax: e.th[3] }, t1: e.t1, tEnd: e.tEnd, res: e.res, can: e.can, t0: now(), color, mine, gold: e.gold, fire: e.fire, trail: [] }); }
  function land(e, label, quiet) {
    const b = balls.get(e.id); if (b) b.done = true;
    if (e.res === 'rimin' || e.res === 'rimout') wobble = 1;
    if (e.res === 'swish' && b) for (let i = 0; i < 16; i++) sparks.push({ x: b.can[0], z: b.can[1], a: Math.random() * Math.PI * 2, v: 0.6 + Math.random() * 0.8, t0: now(), c: e.gold ? '#ffd23f' : i % 2 ? '#55e6ff' : '#fff' });
    if (quiet) return;
    pops.push({ n: pops.length, text: (e.gold && e.pts ? 'GOLD ' : '') + SAY[e.res] + (e.pts ? ' +' + e.pts : ''), good: e.pts > 0, x: b ? b.can[0] : canX(), z: b ? b.can[1] : can.z, t0: now(), label });
  }
  function ballPos(b, t) {
    if (b.res === 'miss' || t <= b.t1) return posAt(b.th, Math.min(t, b.tEnd));
    const a = posAt(b.th, b.t1); const k = Math.min(1, (t - b.t1) / (b.tEnd - b.t1));
    if (b.res === 'rimout') { const side = Math.sign(a.x - b.can[0]) || 1; return { x: a.x + side * 0.55 * k, y: PT.rimH + Math.sin(k * Math.PI) * 0.4 - k * (PT.rimH - 0.08), z: a.z + 0.3 * k }; }
    return { x: a.x + (b.can[0] - a.x) * k, y: PT.rimH - k * 0.45, z: a.z + (b.can[1] - a.z) * k }; // drops into the can
  }
  function canBox(cx, cz) { const [x0, yTop, f] = P(cx, PT.rimH, cz); const rx = PT.rIn * 1.15 * f, w = (rx * 2) / CAN_RIM_W, h = w * 1.2; return { x0, yTop, f, rx, ry: rx * 0.3, w, h, left: x0 - w / 2, top: yTop - h * CAN_RIM_Y }; }
  function drawCan(cx, cz) {
    const c = canBox(cx, cz); const [, yFloor] = P(cx, 0, cz); const wob = wobble > 0 ? Math.sin(now() * 40) * wobble * 0.05 : 0;
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(c.x0, yFloor, c.rx * 1.05, c.rx * 0.28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(c.x0, yFloor); ctx.rotate(wob); ctx.translate(-c.x0, -yFloor);
    if (ART['pt-can']) ctx.drawImage(ART['pt-can'], c.left, c.top, c.w, c.h);
    else { const yBot = c.top + c.h * 0.98; const g = ctx.createLinearGradient(c.x0 - c.rx, 0, c.x0 + c.rx, 0); g.addColorStop(0, '#8f89b8'); g.addColorStop(0.5, '#c9c4e8'); g.addColorStop(1, '#7b759f');
      ctx.fillStyle = g; ctx.strokeStyle = '#1a0f3d'; ctx.lineWidth = Math.max(2, c.f * 0.02);
      ctx.beginPath(); ctx.moveTo(c.x0 - c.rx, c.yTop); ctx.lineTo(c.x0 - c.rx * 0.82, yBot); ctx.lineTo(c.x0 + c.rx * 0.82, yBot); ctx.lineTo(c.x0 + c.rx, c.yTop); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2a2350'; ctx.beginPath(); ctx.ellipse(c.x0, c.yTop, c.rx, c.ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.restore(); return c;
  }
  function drawBall(p, b) {
    const [x, y, f] = P(p.x, p.y, p.z), [sx, sy] = P(p.x, 0, p.z); const r = Math.max(3, 0.13 * f);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    // trail (flames when the thrower is on fire)
    if (b.trail.length > 1) { for (let i = 1; i < b.trail.length; i++) { const [ax, ay, ar] = b.trail[i - 1], [bx, by] = b.trail[i]; const k = i / b.trail.length;
      ctx.strokeStyle = b.fire ? `rgba(255,${120 + 100 * k | 0},40,${0.55 * k})` : b.gold ? `rgba(255,210,63,${0.45 * k})` : `rgba(255,255,255,${0.3 * k})`; ctx.lineWidth = ar * (b.fire ? 1.4 : 0.8) * k; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); } }
    if (b.fire) { ctx.fillStyle = 'rgba(255,138,31,.35)'; ctx.beginPath(); ctx.arc(x, y, r * 1.8, 0, Math.PI * 2); ctx.fill(); }
    if (b.gold) { ctx.fillStyle = 'rgba(255,210,63,.35)'; ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, Math.PI * 2); ctx.fill(); }
    const spin = (performance.now() / 1000 - b.t0) * 9;
    ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
    if (ART['pt-ball']) { if (b.gold) ctx.filter = 'sepia(1) saturate(4) hue-rotate(-12deg) brightness(1.05)'; ctx.drawImage(ART['pt-ball'], -r, -r, r * 2, r * 2); ctx.filter = 'none'; }
    else { ctx.fillStyle = b.gold ? '#ffd23f' : '#f5f3ff'; ctx.strokeStyle = '#1a0f3d'; ctx.lineWidth = Math.max(1.5, r * 0.18); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = b.color; ctx.lineWidth = Math.max(2, r * (b.mine ? 0.3 : 0.18)); ctx.beginPath(); ctx.arc(x, y, r * 1.18, 0, Math.PI * 2); ctx.stroke();
    b.trail.push([x, y, r]); if (b.trail.length > 10) b.trail.shift();
  }
  function background() {
    const hy = P(0, 0, WALL_Z)[1];
    if (ART['pt-office']) { // cover the canvas, lining the art's floor line up with the 3D back wall
      const s = Math.max(W / 1600, hy / ART_FLOOR_Y); /* fit the width (crop the sides on a phone); the floor below the art is the same color */ const w = 1600 * s, top = hy - ART_FLOOR_Y * s;
      ctx.fillStyle = '#c9c4e8'; ctx.fillRect(0, 0, W, H); ctx.drawImage(ART['pt-office'], (W - w) / 2, top, w, 900 * s);
    } else { let g = ctx.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, '#3a2f7a'); g.addColorStop(1, '#5a4aa8'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, hy);
      g = ctx.createLinearGradient(0, hy, 0, H); g.addColorStop(0, '#8a7fc0'); g.addColorStop(1, '#b8b3d6'); ctx.fillStyle = g; ctx.fillRect(0, hy, W, H - hy); }
    // distance marks on the floor
    ctx.strokeStyle = 'rgba(26,15,61,.10)'; ctx.lineWidth = 2; for (let i = -8; i <= 8; i++) { const [a, b] = P(i * 0.8, 0, WALL_Z), [c, d] = P(i * 0.8, 0, -1.2); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
    return hy;
  }
  function fan(hy, t) {
    if (!wind) return; const left = wind > 0; const s = Math.min(W, H) * 0.2; const fx = left ? s * 0.6 : W - s * 0.6, fy = hy + (H - hy) * 0.2;
    if (ART['pt-fan']) { ctx.save(); ctx.translate(fx, fy); if (!left) ctx.scale(-1, 1); ctx.drawImage(ART['pt-fan'], -s / 2, -s / 2, s, s); ctx.restore(); }
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = Math.max(2, s * 0.03); ctx.lineCap = 'round';
    const n = 3 + Math.round(Math.abs(wind) * 2);
    for (let i = 0; i < n; i++) { const ph = (t * (0.45 + Math.abs(wind) * 0.5) + i / n) % 1; const x = left ? fx + s * 0.45 + ph * W * 0.5 : fx - s * 0.45 - ph * W * 0.5; const y = fy - s * 0.25 + (i % 4) * s * 0.17;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (left ? 1 : -1) * W * 0.06, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  function frame() {
    if (!W) size(); const t = now(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const hy = background(); fan(hy, t); wobble = Math.max(0, wobble - 0.03);
    const cx = canX();
    // balls: farther first. Balls dropping in are drawn after the can, clipped to its opening, so they sink in.
    const list = [...balls.values()].map(b => ({ b, t: t - b.t0 })).map(o => ({ ...o, p: ballPos(o.b, o.t) })).filter(o => o.t < o.b.tEnd + (o.b.res === 'miss' || o.b.res === 'rimout' ? 5 : 0.4));
    for (const [id, b] of balls) if (t - b.t0 > b.tEnd + 5) balls.delete(id);
    list.sort((a, b) => b.p.z - a.p.z);
    const inside = (o) => o.b.res !== 'miss' && o.b.res !== 'rimout' && o.t > o.b.t1;
    const behind = list.filter(o => !inside(o) && o.p.z > can.z + 0.3);
    for (const o of behind) drawBall(o.p, o.b);
    const c = drawCan(cx, can.z);
    ctx.save(); ctx.beginPath(); ctx.ellipse(c.x0, c.yTop, c.rx * 0.95, c.ry * 0.95 + c.f * 0.6, 0, Math.PI, 0, true); ctx.rect(c.x0 - c.rx, c.yTop - c.f * 2, c.rx * 2, c.f * 2); ctx.clip();
    for (const o of list) if (inside(o)) drawBall(o.p, o.b);
    ctx.restore();
    for (const o of list) if (!inside(o) && !behind.includes(o)) drawBall(o.p, o.b);
    for (let i = sparks.length - 1; i >= 0; i--) { const q = sparks[i], k = t - q.t0; if (k > 0.7) { sparks.splice(i, 1); continue; }
      const [x, y, f] = P(q.x + Math.cos(q.a) * q.v * k, PT.rimH + 0.2 + Math.sin(q.a) * q.v * k * 0.6 + k * 0.5, q.z); ctx.globalAlpha = 1 - k / 0.7; ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(x, y, Math.max(2, f * 0.03), 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (let i = pops.length - 1; i >= 0; i--) { const q = pops[i], k = t - q.t0; if (k > 1.6) { pops.splice(i, 1); continue; }
      const [x, y0, f] = P(q.x, PT.rimH + 0.6 + k * 0.4, q.z); const fs = Math.round(Math.max(18, Math.min(56, f * (q.good ? 0.3 : 0.2)))); const y = y0 - (q.n % 5) * fs * 1.6;
      ctx.globalAlpha = Math.min(1, 2 - k * 1.25); ctx.font = fs + 'px "Lilita One", system-ui'; ctx.textAlign = 'center';
      ctx.lineWidth = 6; ctx.strokeStyle = '#1a0f3d'; ctx.strokeText(q.text, x, y); ctx.fillStyle = q.good ? '#ffd23f' : '#ff8aa0'; ctx.fillText(q.text, x, y);
      if (q.label) { ctx.font = '800 ' + Math.round(fs * 0.45) + 'px system-ui'; ctx.lineWidth = 4; ctx.strokeText(q.label, x, y + fs * 0.6); ctx.fillStyle = '#fff'; ctx.fillText(q.label, x, y + fs * 0.6); }
      ctx.globalAlpha = 1; }
  }
  // c = [x, z, amp, speed]; rt = seconds the round has been running (lines the sliding can up with the host)
  function set(c, w, rt) { if (!c) return; const n = { x: c[0], z: c[1], amp: c[2] || 0, speed: c[3] || 0 }; if (rt != null) t0 = now() - rt; can = n; wind = w || 0; }
  return { add, land, frame, size, set, clear() { balls.clear(); pops.length = 0; } };
}
const windTxt = (w) => !w ? 'No wind' : (w < 0 ? '← ' : '') + 'Wind ' + Math.abs(w).toFixed(1) + (w > 0 ? ' →' : '');

// ---------- TV ----------
export function mountPaperTossTV(stage, room) {
  let st = room.s, dead = false, raf = 0;
  stage.innerHTML = '<div class="ptv"><header class="th ph"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag">' + gameName('papertoss').toUpperCase() + '</div></div>'
    + '<div class="hright"><div class="pill wind" data-wind>No wind</div><div class="pill" data-rd>Round <b>1</b></div><div class="pill clock" data-clk>–</div></div><button class="tvend" data-act="endgame">End game</button></header>'
    + '<main class="bpmain"><section class="ptfield"><canvas data-cv></canvas><div class="bpmsg" data-msg></div></section><aside class="panel qdside"><div class="lbl">Scores</div><div class="tsum" data-tsum></div><ol data-sb></ol></aside></main></div>';
  const cv = stage.querySelector('[data-cv]'), msg = stage.querySelector('[data-msg]'); const sc = makeScene(cv);
  const W = () => Object.fromEntries(plist(st).map(q => [q.id, q]));
  const say = (t, ms = 1400) => { msg.className = 'bpmsg show'; msg.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => { if (!dead) msg.className = 'bpmsg'; }, ms); };
  const onEv = (evs) => { const w = W(); for (const e of evs) {
    if (e.e === 'toss') { sc.add(e, w[e.pid]?.color || '#ff4f9a', false); sfx.whoosh(); }
    else if (e.e === 'land') { sc.land(e, w[e.pid]?.name || ''); if (e.pts > 0) { (e.res === 'swish' ? sfx.correct : sfx.ding)(); if (e.streak === PT.fireAt) say((w[e.pid]?.name || 'Someone') + ' is ON FIRE!', 1300); } else sfx.close(); }
    else if (e.e === 'round') { sc.set(e.can, e.wind, 0); say('Round ' + e.r + (e.can[2] ? ' · the can is moving!' : e.wind ? ' · watch the wind!' : ' · warm-up, no wind')); sfx.whoosh(); }
  } };
  room.rtListeners ||= new Set(); room.rtListeners.add(onEv);
  const ro = new ResizeObserver(() => sc.size()); ro.observe(cv);
  const loop = () => { if (dead) return; raf = requestAnimationFrame(loop); sc.frame(); const sim = room.rt?.sim; if (sim) { const f = sim.snap(); stage.querySelector('[data-clk]').textContent = f.ph === 'toss' ? f.c : f.ph === 'countdown' ? Math.max(1, f.c) : '–'; } };
  raf = requestAnimationFrame(loop);
  function update(s) {
    st = s; const p = s.play; if (!p) return; const w = W(); const teams = p.mode === 'teams';
    if (p.can) sc.set(p.can, p.wind || 0, p.rt);
    stage.querySelector('[data-wind]').textContent = windTxt(p.wind || 0);
    stage.querySelector('[data-rd]').innerHTML = 'Round <b>' + Math.max(1, p.round || 1) + '</b> of ' + p.rounds;
    const ids = p.players.slice().sort((a, b) => (p.score[b] || 0) - (p.score[a] || 0));
    stage.querySelector('[data-sb]').innerHTML = ids.map((id, i) => { const q = w[id]; if (!q) return ''; return '<li class="' + (teams && q.team ? q.team : '') + (q.connected ? '' : ' away') + '"><span class="rk">' + (i + 1) + '</span>' + avatar(q, 46, { teamRing: teams }) + '<span class="nm">' + esc(q.name) + '</span><small>' + (p.made?.[id] || 0) + ' in</small><b>' + (p.score[id] || 0) + '</b></li>'; }).join('');
    stage.querySelector('[data-tsum]').innerHTML = teams && p.teamScore ? '<div class="r"><span>RED</span><b>' + p.teamScore.red + '</b></div><div class="b"><span>BLUE</span><b>' + p.teamScore.blue + '</b></div>' : '';
  }
  function destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); room.rtListeners?.delete(onEv); }
  return { update, destroy };
}

// ---------- phone ----------
export function mountPaperTossPhone(root, { send, getState, top }) {
  let st = getState().st; const play = st.play, me = getState().you.pid; const playing = play.players.includes(me);
  const meP = () => st.players.find(p => p.id === me) || { name: '?', color: '#ff4f9a' };
  root.innerHTML = '<div class="bg"></div><div class="stage play ptph' + (playing ? '' : ' watch') + '">' + top
    + '<div class="qdhud"><div class="who">' + avatar(meP(), 40, { teamRing: play.mode === 'teams' }) + '<div><div class="sc" data-sc>0 pts</div><div class="sub" data-rd>Get ready</div></div></div><div class="ptleft" data-left></div></div>'
    + '<div class="ptview"><canvas data-cv></canvas><div class="ptwind" data-wind></div></div>'
    + '<div class="ptpad" data-pad><svg class="ptaim" data-aim viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="50" y1="100" x2="50" y2="100" /></svg><div class="ptres" data-res></div><div class="ptpow" data-pow><div class="bar"><i class="zone"></i><i class="mark"></i></div><span></span></div><div class="ptball" data-ball></div><div class="pthint" data-hint>Flick up toward the can</div></div></div>';
  const cv = root.querySelector('[data-cv]'), pad = root.querySelector('[data-pad]'), hint = root.querySelector('[data-hint]'), aimLine = root.querySelector('[data-aim] line'), ballEl = root.querySelector('[data-ball]'), resEl = root.querySelector('[data-res]'); const sc = makeScene(cv);
  const L = { ph: 'countdown', left: 0, r: 0, wind: 0, c: 3, streak: 0, moving: false }; let raf = 0, dead = false, resT = 0;
  const ro = new ResizeObserver(() => sc.size()); ro.observe(cv);
  const loop = () => { if (dead) return; raf = requestAnimationFrame(loop); sc.frame(); }; raf = requestAnimationFrame(loop);
  const result = (txt, good) => { resEl.className = 'ptres show ' + (good ? 'good' : 'bad'); resEl.textContent = txt; clearTimeout(resT); resT = setTimeout(() => { resEl.className = 'ptres'; }, 1300); };
  function hud() {
    root.querySelector('[data-left]').innerHTML = playing ? Array.from({ length: PT.throws }, (_, i) => '<i class="' + (i < L.left ? 'on' : '') + (i === PT.throws - 1 ? ' gold' : '') + '"></i>').join('') : '';
    root.querySelector('[data-wind]').textContent = windTxt(L.wind) + (L.moving ? ' · can moving' : '');
    const can = playing && L.ph === 'toss' && L.left > 0;
    pad.classList.toggle('off', !can); ballEl.classList.toggle('gold', can && L.left === 1); ballEl.classList.toggle('fire', can && L.streak >= PT.fireAt);
    hint.textContent = !playing ? 'Watching this one' : L.ph === 'countdown' ? 'Get ready... ' + Math.max(1, L.c)
      : L.ph === 'toss' ? (L.left <= 0 ? 'Out of paper! Watch the others' : L.left === 1 ? 'GOLDEN paper: double points!' : L.streak >= PT.fireAt ? 'You\'re on fire! Keep it going' : L.wind ? 'Aim ' + (L.wind > 0 ? 'left' : 'right') + ' of the can: the wind pushes it' : L.r <= 1 ? 'Flick up: harder = farther' : 'Farther can = flick harder')
      : L.ph === 'reveal' ? 'Next round coming...' : '';
  }
  // flick: direction from where the finger went down to where it let go
  // power = how fast the finger is moving when it lets go (pad heights per second over the last ~90 ms)
  let start = null, trail = []; const myPw = {};
  const powEl = root.querySelector('[data-pow]'); let powT = 0, lastPow = null;
  function showPow(p, need, verdict) {
    const z = powEl.querySelector('.zone'), m = powEl.querySelector('.mark');
    z.style.left = Math.max(0, (need - 0.09) * 100) + '%'; z.style.width = '18%'; m.style.left = (Math.max(0, Math.min(1, p)) * 100) + '%';
    powEl.querySelector('span').textContent = verdict; powEl.className = 'ptpow show ' + (verdict === 'Good power' ? 'ok' : 'off');
    clearTimeout(powT); powT = setTimeout(() => { powEl.className = 'ptpow'; }, 2200);
  }
  pad.addEventListener('pointerdown', (e) => { if (pad.classList.contains('off')) return; start = { x: e.clientX, y: e.clientY }; trail = [{ t: performance.now(), x: e.clientX, y: e.clientY }]; pad.setPointerCapture?.(e.pointerId); });
  pad.addEventListener('pointermove', (e) => { if (!start) return; trail.push({ t: performance.now(), x: e.clientX, y: e.clientY }); if (trail.length > 12) trail.shift(); const r = pad.getBoundingClientRect(); const dx = e.clientX - start.x, dy = e.clientY - start.y;
    aimLine.setAttribute('x2', 50 + (dx / r.width) * 100); aimLine.setAttribute('y2', 100 + (dy / r.height) * 100); });
  pad.addEventListener('pointerup', (e) => {
    if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null; aimLine.setAttribute('x2', 50); aimLine.setAttribute('y2', 100);
    if (dy > -40) { hint.textContent = 'Flick UP toward the can'; return; }
    const now = performance.now(); trail.push({ t: now, x: e.clientX, y: e.clientY });
    const a = trail.find(q => now - q.t <= 110) || trail[0]; const dt = Math.max(16, now - a.t); const h = pad.getBoundingClientRect().height || 300;
    const v = Math.max(0, (a.y - e.clientY) / dt * 1000 / h); // pad heights per second, upward
    const pow = Math.max(0, Math.min(1, (v - 1) / 7));
    lastPow = pow; const aim = Math.atan2(dx, -dy); send({ t: 'in', aim: +aim.toFixed(4), pow: +pow.toFixed(3) }); buzz(15); pad.classList.remove('tossed'); void pad.offsetWidth; pad.classList.add('tossed');
  });
  pad.addEventListener('pointercancel', () => { start = null; });
  function onRt(m) {
    if (m.id !== play.id) return; const d = m.d; const w = Object.fromEntries(st.players.map(q => [q.id, q]));
    for (const e of m.ev || []) {
      if (e.e === 'toss') { sc.add(e, w[e.pid]?.color || '#ff4f9a', e.pid === me); if (e.pid === me) myPw[e.id] = e.pw; }
      else if (e.e === 'land') { sc.land(e, '', e.pid !== me);
        const pw = myPw[e.id]; if (e.pid === me && pw != null && lastPow != null) showPow(lastPow, lastPow - pw, pw < -0.09 ? 'Too soft' : pw > 0.09 ? 'Too hard' : 'Good power');
        if (e.pid === me) { if (e.pts > 0) { buzz([20, 40, 20]); (e.res === 'swish' ? sfx.correct : sfx.ding)(); result((e.gold ? 'GOLD ' : '') + SAY[e.res] + ' +' + e.pts, true); } else { sfx.close(); result(SAY[e.res], false); } } }
      else if (e.e === 'round') { sc.set(e.can, e.wind, 0); }
    }
    L.ph = d.ph; L.r = d.r; L.wind = d.w; L.c = d.c; L.left = d.l?.[me] ?? 0; L.streak = d.st?.[me] || 0; L.moving = !!(d.can && d.can[2]); sc.set(d.can, d.w, d.rt); hud();
  }
  function update(s) {
    st = s; const p = s.play; if (!p || p.id !== play.id) return;
    root.querySelector('[data-sc]').textContent = (p.score?.[me] || 0) + ' pts';
    root.querySelector('[data-rd]').textContent = p.stage === 'countdown' ? 'Get ready' : 'Round ' + Math.max(1, p.round) + ' of ' + p.rounds + ' · ' + (p.made?.[me] || 0) + ' in';
    if (p.can) { sc.set(p.can, p.wind || 0, p.rt); L.wind = p.wind || 0; }
  }
  update(st); hud();
  return { update, onRt, destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); } };
}

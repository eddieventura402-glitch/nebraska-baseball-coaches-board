// Canvas drawing for Sled Dash (TV board, No-TV phone board, controller mini view). Original neon art, all drawn in code.
import { SLED } from './sled.js';
const FONT = '"Lilita One",system-ui';
const TEAM = { red: '#ff3b5c', blue: '#2f8bff' };
export const sledColor = (p, mode) => mode === 'teams' && p?.team ? TEAM[p.team] : (p?.color || '#ffd23f');
export const initials = (n) => String(n || '?').trim().split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || '?';
const L = (a, b, k) => a + (b - a) * k;
export function lerpSled(a, b, k) { return { D: L(a.D, b.D, k), s: b.s, tl: L(a.tl, b.tl, k), p: b.p.map((x, i) => { const y = a.p[i]; return y && Math.abs(x[0] - y[0]) < 200 ? [L(y[0], x[0], k), L(y[1], x[1], k), ...x.slice(2)] : x; }) }; }
function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
// ---------- art pieces (world units, drawn at origin) ----------
export function pine(c, x, y, s, glow = '#3ee36e', dim = false) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(6, 30, 30, 11, 0, 0, 7); c.fill();
  c.fillStyle = '#5b3a1e'; c.fillRect(-5, 18, 10, 14);
  const tiers = [[-46, 24], [-28, 30], [-8, 36]];
  if (!dim) { c.shadowColor = glow; c.shadowBlur = 14; }
  for (const [ty, tw] of tiers) { c.beginPath(); c.moveTo(0, ty - 18); c.lineTo(tw, ty + 22); c.lineTo(-tw, ty + 22); c.closePath(); c.fillStyle = dim ? '#123a3a' : '#0d4a3e'; c.fill(); c.lineWidth = 3; c.strokeStyle = dim ? 'rgba(62,227,110,.35)' : glow; c.stroke(); }
  c.shadowBlur = 0; c.fillStyle = dim ? 'rgba(230,246,255,.35)' : '#eaf8ff';
  for (const [ty, tw] of tiers) { c.beginPath(); c.moveTo(0, ty - 18); c.lineTo(tw * .42, ty + 1); c.lineTo(tw * .12, ty - 2); c.lineTo(-tw * .1, ty + 3); c.lineTo(-tw * .42, ty + 1); c.closePath(); c.fill(); }
  c.restore();
}
function boulder(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(5, 18, 34, 12, 0, 0, 7); c.fill();
  c.shadowColor = '#55e6ff'; c.shadowBlur = 14; c.beginPath(); const pts = [[-32, 6], [-24, -18], [-4, -28], [20, -22], [33, -2], [26, 18], [-6, 22], [-26, 18]];
  pts.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fillStyle = '#26478f'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#9fe9ff'; c.stroke(); c.shadowBlur = 0;
  c.fillStyle = 'rgba(159,233,255,.45)'; c.beginPath(); c.moveTo(-24, -18); c.lineTo(-4, -28); c.lineTo(2, -6); c.lineTo(-14, 0); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.moveTo(-4, -28); c.lineTo(20, -22); c.lineTo(8, -14); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(10,20,60,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(2, -6); c.lineTo(26, 18); c.moveTo(2, -6); c.lineTo(-6, 22); c.stroke();
  c.restore();
}
function bank(c, x, y, w, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, -w / 2 + 6, -8, w, 40, 20); c.fill();
  const g = c.createLinearGradient(0, -24, 0, 24); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8fb8ff');
  c.shadowColor = '#cfe8ff'; c.shadowBlur = 16; rr(c, -w / 2, -22, w, 42, 21); c.fillStyle = g; c.fill(); c.shadowBlur = 0;
  c.lineWidth = 3; c.strokeStyle = '#55e6ff'; c.stroke();
  c.fillStyle = 'rgba(120,150,230,.55)'; for (let i = -w / 2 + 30; i < w / 2 - 20; i += 46) { c.beginPath(); c.ellipse(i, 8, 14, 5, 0, 0, 7); c.fill(); }
  c.restore();
}
function ramp(c, x, y, w, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.shadowColor = '#ffb020'; c.shadowBlur = 20; c.beginPath(); c.moveTo(-w / 2 + 14, -46); c.lineTo(w / 2 - 14, -46); c.lineTo(w / 2, 30); c.lineTo(-w / 2, 30); c.closePath();
  const g = c.createLinearGradient(0, -46, 0, 30); g.addColorStop(0, '#ff8a1f'); g.addColorStop(1, '#ffd23f'); c.fillStyle = g; c.fill(); c.shadowBlur = 0; c.lineWidth = 3; c.strokeStyle = '#fff6b8'; c.stroke();
  c.fillStyle = 'rgba(90,30,0,.55)'; for (let i = 0; i < 3; i++) { const yy = -32 + i * 22; const a = (Math.sin(t * 8 - i) + 1) / 2; c.globalAlpha = .45 + a * .55; c.beginPath(); c.moveTo(-26, yy); c.lineTo(0, yy + 14); c.lineTo(26, yy); c.lineTo(26, yy + 7); c.lineTo(0, yy + 21); c.lineTo(-26, yy + 7); c.closePath(); c.fill(); }
  c.globalAlpha = 1; c.restore();
}
function boostPad(c, x, y, w, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.shadowColor = '#ff4fd8'; c.shadowBlur = 26; rr(c, -w / 2, -40, w, 80, 18); c.fillStyle = 'rgba(255,79,216,.28)'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#ff7ad9'; c.stroke(); c.shadowBlur = 0;
  for (let i = 0; i < 3; i++) { const ph = ((t * 2.2 + i / 3) % 1); const yy = -34 + ph * 52; c.globalAlpha = Math.sin(ph * Math.PI); c.fillStyle = '#ffd1f3'; c.beginPath(); c.moveTo(-30, yy); c.lineTo(0, yy + 16); c.lineTo(30, yy); c.lineTo(30, yy + 9); c.lineTo(0, yy + 25); c.lineTo(-30, yy + 9); c.closePath(); c.fill(); }
  c.globalAlpha = 1; c.restore();
}
function frostCoin(c, x, y, s, t, i) {
  c.save(); c.translate(x, y); c.scale(s, s); const sq = Math.abs(Math.cos(t * 3 + i * .7)) * .75 + .25;
  c.shadowColor = '#55e6ff'; c.shadowBlur = 18; c.beginPath(); c.ellipse(0, 0, 19 * sq, 19, 0, 0, 7); c.fillStyle = '#1a6fa8'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = '#bff4ff'; c.stroke(); c.shadowBlur = 0;
  c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath();
  for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + Math.PI / 2; c.moveTo(-Math.cos(a) * 11 * sq, -Math.sin(a) * 11); c.lineTo(Math.cos(a) * 11 * sq, Math.sin(a) * 11); } c.stroke();
  c.restore();
}
function flag(c, x, y, s, col, dir) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(4, 6, 10, 4, 0, 0, 7); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 4); c.lineTo(0, -54); c.stroke();
  c.shadowColor = col; c.shadowBlur = 14; c.fillStyle = col; c.beginPath(); c.moveTo(0, -54); c.lineTo(32 * dir, -44); c.lineTo(0, -32); c.closePath(); c.fill(); c.shadowBlur = 0;
  c.restore();
}
function crown(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); c.shadowColor = '#ffd23f'; c.shadowBlur = 14; c.fillStyle = '#ffd23f'; c.strokeStyle = '#8a3b00'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(-18, 8); c.lineTo(-20, -10); c.lineTo(-9, -1); c.lineTo(0, -15); c.lineTo(9, -1); c.lineTo(20, -10); c.lineTo(18, 8); c.closePath(); c.fill(); c.stroke(); c.shadowBlur = 0;
  c.fillStyle = '#ff4fd8'; c.beginPath(); c.arc(0, 1, 3.4, 0, 7); c.fill(); c.restore();
}
// Sled seen from above, nose pointing downhill (down the screen). Rider = round helmet in the player color with initials.
export function drawSledRider(c, x, y, s, q, f, t) {
  const S = SLED; const alive = f.flags & 1, air = f.flags & 2, inv = f.flags & 4, boost = f.flags & 8, stun = f.flags & 16;
  const airK = air ? Math.sin(Math.PI * Math.min(1, 1 - (f.air / 100) / S.airT)) : 0; const lift = 1 + airK * .38;
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,' + (0.35 - airK * .15) + ')'; c.beginPath(); c.ellipse(airK * 18 * s, (14 + airK * 40) * s, 26 * s, 40 * s * (1 - airK * .2), 0, 0, 7); c.fill();
  c.translate(0, -airK * 26 * s);
  c.scale(s * lift, s * lift);
  if (!alive || q.ghost) c.globalAlpha = q.ghost ? .45 : .3; else if (inv && Math.floor(t * 10) % 2) c.globalAlpha = .4;
  const ang = stun ? t * 14 : -(f.vx || 0) / S.lat * .45; c.rotate(ang);
  if (boost && alive) { for (let i = 0; i < 3; i++) { const fl = 34 + Math.sin(t * 30 + i * 2) * 10 + i * 12; c.globalAlpha *= 1; c.fillStyle = ['#ff4fd8', '#ffb020', '#fff6b8'][i]; c.beginPath(); c.moveTo(-16 + i * 6, -34); c.lineTo(0, -34 - fl); c.lineTo(16 - i * 6, -34); c.closePath(); c.fill(); } }
  const col = q.color; c.shadowColor = boost ? '#ff4fd8' : col; c.shadowBlur = boost ? 30 : 16;
  rr(c, -23, -36, 46, 72, 18); const g = c.createLinearGradient(-23, 0, 23, 0); g.addColorStop(0, col); g.addColorStop(.5, '#ffffff'); g.addColorStop(.55, col); g.addColorStop(1, col); c.fillStyle = col; c.fill(); c.shadowBlur = 0;
  c.globalAlpha *= .35; c.fillStyle = g; rr(c, -23, -36, 46, 72, 18); c.fill(); c.globalAlpha = (!alive || q.ghost) ? (q.ghost ? .45 : .3) : (inv && Math.floor(t * 10) % 2 ? .4 : 1);
  c.lineWidth = 4; c.strokeStyle = q.trim || '#ffffff'; rr(c, -23, -36, 46, 72, 18); c.stroke();
  c.strokeStyle = '#bff4ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(-27, -30); c.lineTo(-27, 30); c.quadraticCurveTo(-27, 44, -14, 44); c.moveTo(27, -30); c.lineTo(27, 30); c.quadraticCurveTo(27, 44, 14, 44); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.5)'; rr(c, -14, 18, 28, 10, 5); c.fill();
  c.strokeStyle = '#ffd23f'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, -14); c.quadraticCurveTo(-10 + Math.sin(t * 16) * 5, -34, -4 + Math.sin(t * 13) * 7, -50); c.stroke();
  c.shadowColor = col; c.shadowBlur = 10; c.beginPath(); c.arc(0, -6, 17, 0, 7); c.fillStyle = '#140a33'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = col; c.stroke(); c.shadowBlur = 0;
  c.fillStyle = "#fff"; c.font = "400 " + (q.ini.length > 1 ? 15 : 19) + "px " + FONT; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(q.ini, 0, -5);
  c.textBaseline = 'alphabetic';
  if (stun) { c.rotate(-ang * 2); for (let i = 0; i < 4; i++) { const a = t * 6 + i * Math.PI / 2; c.fillStyle = i % 2 ? '#ffd23f' : '#55e6ff'; const sx = Math.cos(a) * 34, sy = -20 + Math.sin(a) * 12; c.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? 3 : 8; c.lineTo(sx + Math.cos(k * Math.PI / 4) * r, sy + Math.sin(k * Math.PI / 4) * r); } c.closePath(); c.fill(); } }
  c.restore();
  return airK;
}
// st: { D, tl, s, p: [[x, dy, flags, score, hearts, mult, air, vx]] }; list: [{ id, name, ini, color, trim, me, ghost }] in sim order
// opts: { sc, cx, lineY, fx, tags, leader (index), state (persistent object for trails), youRing }
export function drawSled(c, w, h, items, st, list, opts = {}) {
  const S = SLED; const t = performance.now() / 1000; const D = st?.D || 0;
  const sc = opts.sc ?? Math.min(w / (S.W + 40), h / 1100); const cx = opts.cx ?? w / 2; const lineY = opts.lineY ?? h * 0.22; const ox = cx - S.W / 2 * sc;
  const toS = (wx, wy) => [ox + wx * sc, lineY + (wy - D - S.line) * sc];
  const wTop = D + S.line - lineY / sc - 200, wBot = D + S.line + (h - lineY) / sc + 200;
  const [kx, ky] = opts.fx ? opts.fx.offset(sc * 1.2) : [0, 0];
  c.save(); c.translate(kx, ky);
  // night ground beside the run
  const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0d0630'); bg.addColorStop(1, '#1d0b4a'); c.fillStyle = bg; c.fillRect(-30, -30, w + 60, h + 60);
  const step = 90; for (let row = Math.floor(wTop / step); row * step < wBot; row++) { for (let side = 0; side < 2; side++) for (let k = 0; k < 6; k++) { const hv = hash(row * 31 + side * 977 + k * 7919); const off = (k + .2 + hv * .6) * 110 * sc; if (off > (side ? w - (ox + S.W * sc) : ox)) continue; const sx = side ? ox + S.W * sc + off : ox - off; const [, sy] = toS(0, row * step + hv * 60); if (hv < .55) pine(c, sx, sy, sc * (.55 + hv * .4), '#3ee36e', true); else { c.fillStyle = 'rgba(255,255,255,' + (.15 + hv * .2) + ')'; c.fillRect(sx, sy, 3, 3); } } }
  // the run
  const sw = S.W * sc; const g = c.createLinearGradient(ox, 0, ox + sw, 0); g.addColorStop(0, '#1b2266'); g.addColorStop(.5, '#2a3c9e'); g.addColorStop(1, '#1b2266'); c.fillStyle = g; c.fillRect(ox, -30, sw, h + 60);
  c.save(); c.beginPath(); c.rect(ox, -30, sw, h + 60); c.clip();
  c.strokeStyle = 'rgba(85,230,255,.10)'; c.lineWidth = 2; const gs = 160; for (let gy = Math.floor(wTop / gs) * gs; gy < wBot; gy += gs) { const [, sy] = toS(0, gy); c.beginPath(); c.moveTo(ox, sy); c.lineTo(ox + sw, sy); c.stroke(); }
  for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(ox + sw * i / 5, -30); c.lineTo(ox + sw * i / 5, h + 30); c.stroke(); }
  for (let row = Math.floor(wTop / 40); row * 40 < wBot; row++) { const hv = hash(row * 131 + 5); const [sx, sy] = toS(S.edge + hv * (S.W - S.edge * 2), row * 40); c.fillStyle = 'rgba(220,240,255,' + (.12 + .2 * hash(row)) + ')'; c.fillRect(sx, sy, 2.5, 2.5); }
  // speed lines
  const fast = Math.max(0, ((st?.s || S.speed0) - 700) / (S.speedMax - 700)); if (fast > 0) { c.strokeStyle = 'rgba(200,240,255,' + (0.08 + fast * .14) + ')'; c.lineWidth = 2; for (let i = 0; i < 14; i++) { const hx = hash(i * 17 + 3); const yy = ((hash(i * 7) * 2000 - D * sc * 1.3) % (h + 300) + h + 300) % (h + 300) - 150; c.beginPath(); c.moveTo(ox + hx * sw, yy); c.lineTo(ox + hx * sw, yy + (80 + fast * 120) * sc * 2); c.stroke(); } }
  // carve trails
  const stt = opts.state || {}; stt.tr ||= {};
  list.forEach((q, i) => { const f = st?.p?.[i]; if (!f) return; const tr = stt.tr[q.id] ||= []; const wy = D + S.line + f[1]; const last = tr[tr.length - 1];
    if (!(f[2] & 1) || (f[2] & 2)) { if (last && !last.gap) tr.push({ gap: true, y: wy }); } else if (!last || last.gap || wy - last.y > 14 || wy < last.y - 50) tr.push({ x: f[0], y: wy }); while (tr.length > 70) tr.shift();
    c.strokeStyle = q.color; c.globalAlpha = q.ghost ? .15 : .3; c.lineWidth = Math.max(2, 9 * sc); c.lineCap = 'round'; c.beginPath(); let pen = false; for (const pt of tr) { if (pt.gap) { pen = false; continue; } const [sx, sy] = toS(pt.x, pt.y); if (pen) c.lineTo(sx, sy); else c.moveTo(sx, sy); pen = true; } c.stroke(); c.globalAlpha = 1; });
  c.restore();
  // fences on the edges
  for (const side of [0, 1]) { const ex = ox + (side ? S.W - S.edge * .5 : S.edge * .5) * sc; c.save(); c.shadowColor = '#55e6ff'; c.shadowBlur = 16; c.strokeStyle = '#55e6ff'; c.lineWidth = Math.max(2, 5 * sc); c.beginPath(); c.moveTo(ex, -30); c.lineTo(ex, h + 30); c.stroke(); c.restore();
    for (let fy = Math.floor(wTop / 120) * 120; fy < wBot; fy += 120) { const [, sy] = toS(0, fy); c.fillStyle = (fy / 120) % 2 ? '#ff4fd8' : '#ffd23f'; c.fillRect(ex - 5 * sc, sy, 10 * sc, 40 * sc); } }
  // items in view
  let lo = 0, hi = items.length; while (lo < hi) { const m = (lo + hi) >> 1; if (items[m].y < wTop) lo = m + 1; else hi = m; }
  const flat = [], tall = [];
  for (let i = lo; i < items.length && items[i].y < wBot; i++) { const it = items[i]; (it.k === 'tree' || it.k === 'rock' || it.k === 'gate' ? tall : flat).push(it); }
  for (const it of flat) { const [sx, sy] = toS(it.x, it.y);
    if (it.k === 'ramp') ramp(c, sx, sy, it.w, sc, t); else if (it.k === 'boost') boostPad(c, sx, sy, it.w, sc, t); else if (it.k === 'bank') bank(c, sx, sy, it.w, sc); else if (it.k === 'coin') frostCoin(c, sx, sy, sc, t, it.i); }
  for (const it of tall) { const [sx, sy] = toS(it.x, it.y);
    if (it.k === 'tree') pine(c, sx, sy, sc * 1.05); else if (it.k === 'rock') boulder(c, sx, sy, sc);
    else { const a = toS(it.x - S.gateHalf, it.y), b = toS(it.x + S.gateHalf, it.y); c.strokeStyle = 'rgba(255,210,63,.35)'; c.setLineDash([10 * sc, 10 * sc]); c.lineWidth = Math.max(1.5, 3 * sc); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.setLineDash([]); flag(c, a[0], a[1], sc, '#ff4fd8', 1); flag(c, b[0], b[1], sc, '#ffd23f', -1); } }
  // riders: out, others, me last
  const order = list.map((q, i) => i).sort((a, b) => ((list[a].me ? 2 : 0) + ((st?.p?.[a]?.[2] & 1) ? 1 : 0)) - ((list[b].me ? 2 : 0) + ((st?.p?.[b]?.[2] & 1) ? 1 : 0)));
  const tags = [];
  for (const i of order) { const q = list[i]; const f = st?.p?.[i]; if (!f) continue; const [sx, sy] = toS(f[0], D + S.line + f[1]); if (sy < -80 || sy > h + 80) continue;
    const fl = { flags: f[2], air: f[6], vx: f[7] };
    if ((f[2] & 1) && !(f[2] & 2) && opts.fx && Math.random() < (0.25 + Math.min(1, Math.abs(f[7]) / 500) * .6)) { const dir = Math.sign(f[7]) || (Math.random() < .5 ? -1 : 1); opts.fx.parts.push({ x: f[0] - dir * 20 + (Math.random() - .5) * 20, y: D + S.line + f[1] + 20, vx: -dir * (80 + Math.random() * 160), vy: -60 - Math.random() * 80, life: .35 + Math.random() * .3, t: 0, color: q.ghost ? 'rgba(230,246,255,.5)' : '#e8f6ff', s: 3 + Math.random() * 4 }); }
    const airK = drawSledRider(c, sx, sy, sc, q, fl, t + i);
    if (opts.youRing && q.me && (f[2] & 1)) { c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.globalAlpha = .7 + .3 * Math.sin(t * 6); c.beginPath(); c.ellipse(sx, sy - airK * 26 * sc, 40 * sc, 52 * sc, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
    if (opts.leader === i && (f[2] & 1)) crown(c, sx, sy - (58 + airK * 40) * sc, sc * 1.1);
    if ((opts.tags || q.me) && (f[2] & 1 || opts.tags)) { const fs = Math.round(Math.max(12, 24 * sc)); let ty = sy + (62 + airK * 10) * sc + fs; while (tags.some(v => Math.abs(v[1] - ty) < fs * 1.2 && Math.abs(v[0] - sx) < 120 * sc)) ty += fs * 1.25; tags.push([sx, ty]);
      c.font = '400 ' + fs + 'px ' + FONT; c.textAlign = 'center'; const label = q.me && !opts.tags ? 'YOU' : q.name + ((f[2] & 1) ? '' : ' · OUT'); const tw = c.measureText(label).width + fs * .8;
      c.fillStyle = 'rgba(10,4,30,.75)'; rr(c, sx - tw / 2, ty - fs, tw, fs * 1.3, fs * .6); c.fill(); c.fillStyle = (f[2] & 1) ? q.color : '#8f86c9'; c.fillText(label, sx, ty); }
  }
  if (opts.fx) opts.fx.draw(c, toS, sc * 1.3);
  c.restore();
  return { toS, sc };
}

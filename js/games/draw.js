// Canvas drawing for Neon Rally (versus paddle) and Glow Hopper (tap-to-fly). TV and phone boards share this.
// Original neon look, all drawn in code (no sprites).
import { HOP } from './hop.js';
import { art, tinted } from './sprites.js';
const TEAM = { red: '#ff3b5c', blue: '#2f8bff' };
export function colorOf(p, teamMode) { return teamMode === 'teams' && p?.team ? TEAM[p.team] : (p?.color || '#ffd23f'); }
const FONT = '"Lilita One",system-ui';

// ---------- effects: particles, pops, screen shake (trauma) ----------
export class FX {
  constructor() { this.parts = []; this.trauma = 0; this.pops = []; }
  burst(x, y, color, n = 12, speed = 380) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (0.35 + Math.random() * 0.65); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, t: 0, color, s: 3 + Math.random() * 5 }); } }
  shake(a) { this.trauma = Math.min(1, this.trauma + a); }
  pop(text, x, y, color, size = 54) { this.pops.push({ text, x, y, color, t: 0, size }); }
  update(dt) {
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; }
    this.parts = this.parts.filter(p => p.t < p.life);
    for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < 1.1);
  }
  offset(scale = 1) { const k = this.trauma * this.trauma * 18 * scale, t = performance.now() / 1000; return [Math.sin(t * 41) * k + Math.sin(t * 23) * k * .5, Math.cos(t * 37) * k + Math.sin(t * 29) * k * .5]; }
  draw(c, map = (x, y) => [x, y], k = 1) {
    for (const p of this.parts) { const [x, y] = map(p.x, p.y); const s = p.s * k; c.globalAlpha = Math.max(0, 1 - p.t / p.life); c.fillStyle = p.color; c.fillRect(x - s / 2, y - s / 2, s, s); }
    c.globalAlpha = 1;
    for (const p of this.pops) { const [x, y] = map(p.x, p.y); const q = p.t / 1.1; c.globalAlpha = 1 - q; c.font = '400 ' + Math.round((p.size + 20 * Math.min(1, p.t * 6)) * k) + 'px ' + FONT; c.textAlign = 'center'; c.fillStyle = '#1a0f3d'; c.fillText(p.text, x + 3 * k, y - q * 60 * k + 4 * k); c.fillStyle = p.color; c.fillText(p.text, x, y - q * 60 * k); }
    c.globalAlpha = 1;
  }
}
// ---------- snapshot interpolation (boards render slightly in the past) ----------
export class Interp {
  constructor(delay = 100) { this.buf = []; this.delay = delay; }
  push(d) { this.buf.push({ at: performance.now(), d }); if (this.buf.length > 30) this.buf.shift(); }
  latest() { return this.buf[this.buf.length - 1] || null; }
  sample(lerpFn) {
    const b = this.buf; if (!b.length) return null; const t = performance.now() - this.delay;
    if (b.length === 1 || t <= b[0].at) return b[0].d;
    for (let i = b.length - 1; i > 0; i--) if (b[i - 1].at <= t) { const a = b[i - 1], z = b[i]; if (t >= z.at) return z.d; return lerpFn(a.d, z.d, (t - a.at) / (z.at - a.at)); }
    return b[b.length - 1].d;
  }
}
const L = (a, b, k) => a + (b - a) * k;
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
export function lerpRally(a, b, k) {
  return { b: b.b.map((x, i) => { const y = a.b[i]; return y && y[2] && x[2] && Math.hypot(x[0] - y[0], x[1] - y[1]) < 300 ? [L(y[0], x[0], k), L(y[1], x[1], k), x[2], x[3]] : x; }), p: b.p.map((x, i) => L(a.p[i] ?? x, x, k)), f: b.f, k: b.k };
}
export function lerpHop(a, b, k) { return { X: L(a.X, b.X, k), s: b.s, tl: L(a.tl, b.tl, k), p: b.p.map((x, i) => { const y = a.p[i]; return y && y[2] && x[2] ? [L(y[0], x[0], k), x[1], x[2], x[3], x[4]] : x; }) }; }

// ---------- Neon Rally ----------
function courtBg(c, x, y, w, h, r, grid) {
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#170c44'); g.addColorStop(1, '#0a0524');
  rr(c, x, y, w, h, r); c.fillStyle = g; c.fill();
  c.save(); rr(c, x, y, w, h, r); c.clip(); c.strokeStyle = 'rgba(85,230,255,.07)'; c.lineWidth = 1.5;
  for (let i = x; i < x + w; i += grid) { c.beginPath(); c.moveTo(i, y); c.lineTo(i, y + h); c.stroke(); } for (let j = y; j < y + h; j += grid) { c.beginPath(); c.moveTo(x, j); c.lineTo(x + w, j); c.stroke(); }
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 3; rr(c, x, y, w, h, r); c.stroke();
}
function glowBar(c, x, y, w, h, col, flash, me) {
  const vert = h >= w; const sp = tinted('paddle', flash ? '#ffffff' : col, vert ? w * 1.5 : h * 1.5, vert ? h * 1.08 : w * 1.08);
  if (sp) { c.save(); c.shadowColor = col; c.shadowBlur = flash ? 36 : 16; if (vert) c.drawImage(sp, x + w / 2 - sp.width / 2, y + h / 2 - sp.height / 2); else { c.translate(x + w / 2, y + h / 2); c.rotate(Math.PI / 2); c.drawImage(sp, -sp.width / 2, -sp.height / 2); } c.restore();
    if (me) { c.strokeStyle = '#fff'; c.lineWidth = 3; rr(c, x - 6, y - 6, w + 12, h + 12, Math.min(w, h) / 2 + 6); c.stroke(); } return; }
  c.save(); c.shadowColor = col; c.shadowBlur = flash ? 40 : 18; rr(c, x, y, w, h, Math.min(w, h) / 2); c.fillStyle = flash ? '#fff' : col; c.fill(); c.restore();
  rr(c, x + 3, y + 3, Math.max(2, w - 6), Math.max(2, h - 6), Math.min(w, h) / 2); c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();
  if (me) { c.strokeStyle = '#fff'; c.lineWidth = 3; rr(c, x - 5, y - 5, w + 10, h + 10, Math.min(w, h) / 2 + 5); c.stroke(); }
}
function ball(c, x, y, r, smash) {
  const im = art('rally-ball'); if (im) { c.save(); c.shadowColor = smash ? '#ff7ad9' : '#ffd23f'; c.shadowBlur = r * 2; c.drawImage(im, x - r * 1.25, y - r * 1.25, r * 2.5, r * 2.5); c.restore(); if (smash) { c.strokeStyle = '#ff7ad9'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * 1.5, 0, 7); c.stroke(); } return; }
  c.save(); c.shadowColor = smash ? '#ff7ad9' : '#55e6ff'; c.shadowBlur = r * 2.2; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = smash ? '#ffd1f3' : '#fff'; c.fill(); c.restore();
}
// TV: classic two-sided court, LEFT vs RIGHT, faint big score digits in each half.
export function drawRally(c, w, h, lay, snap, who, opts = {}) {
  const pad = opts.pad ?? 20; const sc = Math.min((w - pad * 2) / lay.W, (h - pad * 2) / lay.H); const ox = (w - lay.W * sc) / 2, oy = (h - lay.H * sc) / 2;
  c.clearRect(0, 0, w, h);
  const [sx, sy] = opts.fx ? opts.fx.offset(sc * 2) : [0, 0];
  c.save(); c.translate(ox + sx, oy + sy); c.scale(sc, sc);
  courtBg(c, 0, 0, lay.W, lay.H, 28, 50);
  if (opts.score) { c.font = '400 300px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,.06)'; c.fillText(opts.score.L, lay.W * .25, lay.H / 2 + 10); c.fillText(opts.score.R, lay.W * .75, lay.H / 2 + 10); c.textBaseline = 'alphabetic'; }
  c.setLineDash([22, 20]); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 8; c.beginPath(); c.moveTo(lay.W / 2, 24); c.lineTo(lay.W / 2, lay.H - 24); c.stroke(); c.setLineDash([]);
  const T = lay.thick, face = lay.inset;
  lay.segs.forEach((sg, i) => {
    const p = who[sg.pid]; const col = colorOf(p, opts.teamMode); const a = sg.a * lay.H, b = sg.b * lay.H;
    c.globalAlpha = .25; c.fillStyle = col; c.fillRect(sg.side === 'L' ? 0 : lay.W - 12, a + 6, 12, b - a - 12); c.globalAlpha = 1;
    if (sg.b - sg.a < 1 && sg.a > 0) { c.setLineDash([10, 12]); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 3; c.beginPath(); const x0 = sg.side === 'L' ? 0 : lay.W - 160; c.moveTo(x0, a); c.lineTo(x0 + 160, a); c.stroke(); c.setLineDash([]); }
    const cy = (snap?.p?.[i] ?? (sg.a + sg.b) / 2) * lay.H, len = sg.len * (snap?.k || 1) * lay.H; const x = sg.side === 'L' ? face : lay.W - face - T;
    glowBar(c, x, cy - len / 2, T, len, col, snap?.f?.[i], false);
    if (opts.labels && p) { c.font = '400 30px ' + FONT; c.fillStyle = col; c.textAlign = sg.side === 'L' ? 'left' : 'right'; c.fillText(p.name, sg.side === 'L' ? face + T + 18 : lay.W - face - T - 18, cy + 10); }
  });
  for (const bl of snap?.b || []) if (bl[2]) ball(c, bl[0], bl[1], lay.r * 1.1, bl[3]);
  if (opts.fx) opts.fx.draw(c);
  c.restore();
}
// Phone: portrait court from YOUR end (you at the bottom, the other side at the top).
// Positions are mapped per axis so the court can fill any portrait box without squashing the ball.
// opts: { side: 'L'|'R' (viewer end), me, mine: local paddle fraction for me (prediction), teamMode, fx, score }
export function rallyView(w, h, lay, side, pad = 10) {
  const cw = w - pad * 2, ch = h - pad * 2; const ux = cw / lay.H, vy = ch / lay.W;
  const map = (x, y) => { const u = side === 'R' ? lay.H - y : y, v = side === 'R' ? x : lay.W - x; return [pad + u * ux, pad + v * vy]; };
  return { map, ux, vy, pad, cw, ch, k: Math.min(ux, vy) };
}
export function drawRallyPortrait(c, w, h, lay, snap, who, opts = {}) {
  const side = opts.side || 'L'; const V = rallyView(w, h, lay, side, opts.pad ?? 10); const { map, pad, cw, ch } = V;
  c.clearRect(0, 0, w, h);
  const [sx, sy] = opts.fx ? opts.fx.offset(1.2) : [0, 0]; c.save(); c.translate(sx, sy);
  courtBg(c, pad, pad, cw, ch, 22, Math.max(18, cw / 12));
  if (opts.score) { const them = side === 'L' ? 'R' : 'L'; c.font = '400 ' + Math.round(cw * .42) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,.07)'; c.fillText(opts.score[them], w / 2, pad + ch * .25); c.fillText(opts.score[side], w / 2, pad + ch * .75); c.textBaseline = 'alphabetic'; }
  c.setLineDash([12, 12]); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 4; c.beginPath(); c.moveTo(pad + 10, pad + ch / 2); c.lineTo(pad + cw - 10, pad + ch / 2); c.stroke(); c.setLineDash([]);
  const thick = Math.max(12, Math.min(20, ch * .028)); const inset = Math.max(14, ch * .03);
  lay.segs.forEach((sg, i) => {
    const p = who[sg.pid]; const col = colorOf(p, opts.teamMode); const mine = sg.pid === opts.me; const near = sg.side === side;
    let cf = snap?.p?.[i] ?? (sg.a + sg.b) / 2; if (mine && opts.mine != null) cf = opts.mine;
    const sl = sg.len * (snap?.k || 1); const [x1] = map(0, cf * lay.H - sl * lay.H / 2), [x2] = map(0, cf * lay.H + sl * lay.H / 2); const xl = Math.min(x1, x2), len = Math.abs(x2 - x1);
    const y = near ? pad + ch - inset - thick : pad + inset;
    if (lay.segs.filter(s => s.side === sg.side).length > 1) { // 2v2: show the lane split on that end
      const [la] = map(0, sg.a * lay.H), [lb] = map(0, sg.b * lay.H); const l0 = Math.min(la, lb), l1 = Math.max(la, lb);
      c.fillStyle = col; c.globalAlpha = mine ? .16 : .07; c.fillRect(l0 + 2, near ? pad + ch * .78 : pad, l1 - l0 - 4, ch * .22); c.globalAlpha = 1;
    }
    glowBar(c, xl, y, len, thick, col, snap?.f?.[i], mine);
    if (p) { c.font = '400 ' + Math.round(Math.max(13, cw * .04)) + 'px ' + FONT; c.textAlign = 'center'; c.fillStyle = mine ? '#fff' : col; c.globalAlpha = .9; c.fillText(mine ? 'YOU' : p.name.toUpperCase().slice(0, 10), xl + len / 2, near ? y - 10 : y + thick + 20); c.globalAlpha = 1; }
  });
  for (const bl of snap?.b || []) if (bl[2]) { const [x, y] = map(bl[0], bl[1]); ball(c, x, y, Math.max(7, lay.r * V.k * 1.5), bl[3]); }
  if (opts.fx) opts.fx.draw(c, map, V.k * 1.4);
  c.restore();
}

// ---------- Glow Hopper ----------
const STARS = Array.from({ length: 70 }, (_, i) => [((i * 7919) % 1000) / 1000, ((i * 104729) % 997) / 997, 1 + (i % 3)]);
// critter: round glowing "blip" with big eyes, antenna and little wings. Original design.
export function drawCritter(c, x, y, r, col, vy = 0, t = 0, opts = {}) {
  const im = art('hop-critter');
  if (im) { const tilt = Math.max(-0.5, Math.min(0.9, vy / 900)); const flap = 1 + Math.sin(t * 22) * (vy < 0 ? 0.06 : 0.02);
    c.save(); c.translate(x, y); c.globalAlpha = opts.ghost ? 0.38 : 1;
    c.beginPath(); c.arc(0, 0, r * 1.25, 0, 7); c.fillStyle = col; c.globalAlpha *= 0.35; c.fill(); c.globalAlpha = opts.ghost ? 0.38 : 1;
    c.lineWidth = Math.max(2, r * 0.18); c.strokeStyle = col; c.stroke();
    c.rotate(tilt); const s = r * 2.6; c.drawImage(im, -s / 2, -s / 2 * flap, s, s * flap);
    if (opts.ring) { c.rotate(-tilt); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r * 1.25 + 6, 0, 7); c.stroke(); }
    c.restore(); return; }
  const tilt = Math.max(-0.5, Math.min(0.9, vy / 900)); const wing = Math.sin(t * 22) * (vy < 0 ? 1 : 0.35);
  c.save(); c.translate(x, y); c.rotate(tilt); c.globalAlpha = opts.ghost ? 0.38 : 1;
  c.fillStyle = col; c.globalAlpha *= 0.85; c.beginPath(); c.ellipse(-r * .55, -r * .15, r * .55, r * (.22 + .2 * wing), -0.6 - wing * .5, 0, 7); c.fill(); c.globalAlpha = opts.ghost ? 0.38 : 1;
  c.shadowColor = col; c.shadowBlur = opts.ghost ? 0 : r * 1.1; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = col; c.fill(); c.shadowBlur = 0;
  const g = c.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.strokeStyle = col; c.lineWidth = r * .14; c.beginPath(); c.moveTo(-r * .1, -r * .9); c.quadraticCurveTo(r * .1, -r * 1.5, r * .45, -r * 1.45); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(r * .47, -r * 1.45, r * .16, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(r * .38, -r * .15, r * .3, r * .36, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(-r * .05, -r * .18, r * .22, r * .3, 0, 0, 7); c.fill();
  c.fillStyle = '#140a33'; c.beginPath(); c.arc(r * .46, -r * .1, r * .14, 0, 7); c.fill(); c.beginPath(); c.arc(0, -r * .12, r * .11, 0, 7); c.fill();
  c.strokeStyle = '#140a33'; c.lineWidth = r * .09; c.beginPath(); c.arc(r * .25, r * .3, r * .2, 0.2, 2.6); c.stroke();
  if (opts.ring) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r + 6, 0, 7); c.stroke(); }
  c.restore();
}
// st: { X, tl, p: [[y, vy, alive, score]] } ; list: [{ id, name, color, me, ghost }] in sim order; gates from course(seed)
// opts: { x0: screen fraction where flyers sit, tags, fx, me, overlay }
export function drawHop(c, w, h, gates, st, list, opts = {}) {
  const H = HOP; const sc = h / H.H; const X = st?.X || 0; const px = X + H.x0; const sx0 = (opts.x0 ?? 0.3) * w; const t = performance.now() / 1000;
  const toS = (wx, wy) => [sx0 + (wx - px) * sc, wy * sc];
  const [kx, ky] = opts.fx ? opts.fx.offset(sc * 1.5) : [0, 0];
  c.save(); c.translate(kx, ky);
  const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#12073a'); bg.addColorStop(.7, '#2a0d52'); bg.addColorStop(1, '#3d0f5c'); c.fillStyle = bg; c.fillRect(-20, -20, w + 40, h + 40);
  { const sky = art('hop-sky'); if (sky) { const sw = h * 2; const off = -((X * sc * 0.06) % sw); for (let x = off; x < w + sw; x += sw) c.drawImage(sky, x, 0, sw, h); } }
  for (const [a, b, s] of STARS) { const x = ((a * w * 2 - X * sc * 0.08 * s) % (w + 20) + w + 20) % (w + 20) - 10; c.fillStyle = 'rgba(255,255,255,' + (0.15 + s * 0.15) + ')'; c.fillRect(x, b * h * 0.75, s * sc * 2.2, s * sc * 2.2); }
  // far skyline (parallax)
  c.fillStyle = 'rgba(122,92,255,.18)'; for (let i = -1; i < w / (120 * sc) + 2; i++) { const bx = i * 120 * sc - ((X * sc * 0.25) % (120 * sc)); const bh = (120 + ((Math.abs(Math.floor((X * 0.25) / 120) + i) * 53) % 160)) * sc; c.fillRect(bx, h - bh - 40 * sc, 90 * sc, bh); }
  // floor
  const fy = h - 18 * sc; c.fillStyle = '#1b0838'; c.fillRect(-20, fy, w + 40, h - fy + 20); c.strokeStyle = '#ff4fd8'; c.shadowColor = '#ff4fd8'; c.shadowBlur = 14; c.lineWidth = 3 * sc + 1; c.beginPath(); c.moveTo(-20, fy); c.lineTo(w + 20, fy); c.stroke(); c.shadowBlur = 0;
  c.strokeStyle = 'rgba(255,79,216,.35)'; c.lineWidth = 2; for (let i = 0; i < w / (60 * sc) + 2; i++) { const gx = i * 60 * sc - ((X * sc) % (60 * sc)); c.beginPath(); c.moveTo(gx, fy); c.lineTo(gx - 30 * sc, h + 10); c.stroke(); }
  // gates: twin neon posts with emitter caps; a faint scan line shows the opening
  const gw = H.gateW * sc;
  for (const g of gates) {
    const [gx] = toS(g.x, 0); if (gx < -gw * 2) continue; if (gx > w + gw * 2) break;
    const top = (g.y - g.gap / 2) * sc, bot = (g.y + g.gap / 2) * sc; const hue = (g.i * 37) % 360; const col = 'hsl(' + hue + ',100%,62%)';
    const crystal = art('hop-gate');
    if (crystal) { for (const [y0, y1, flip] of [[-30, top, true], [bot, h + 30, false]]) { c.save(); c.shadowColor = col; c.shadowBlur = 16; if (flip) { c.translate(gx, (y0 + y1) / 2); c.scale(1, -1); c.drawImage(crystal, -gw * 0.75, -(y1 - y0) / 2, gw * 1.5, y1 - y0); } else c.drawImage(crystal, gx - gw * 0.75, y0, gw * 1.5, y1 - y0); c.restore(); }
      c.globalAlpha = .18 + .12 * Math.sin(t * 6 + g.i); c.fillStyle = col; c.fillRect(gx - 2, top, 4, bot - top); c.globalAlpha = 1; continue; }
    for (const [y0, y1] of [[-30, top], [bot, h + 30]]) {
      c.save(); c.shadowColor = col; c.shadowBlur = 18; c.fillStyle = 'rgba(20,8,50,.92)'; rr(c, gx - gw / 2, y0, gw, y1 - y0, gw * .25); c.fill(); c.strokeStyle = col; c.lineWidth = Math.max(2, 5 * sc); c.stroke(); c.restore();
      c.fillStyle = col; c.globalAlpha = .25; for (let yy = y0 + 20 * sc; yy < y1 - 10 * sc; yy += 34 * sc) c.fillRect(gx - gw * .3, yy, gw * .6, 6 * sc); c.globalAlpha = 1;
    }
    c.fillStyle = col; rr(c, gx - gw * .62, top - 22 * sc, gw * 1.24, 22 * sc, 8 * sc); c.fill(); rr(c, gx - gw * .62, bot, gw * 1.24, 22 * sc, 8 * sc); c.fill();
    c.globalAlpha = .18 + .12 * Math.sin(t * 6 + g.i); c.fillStyle = col; c.fillRect(gx - 2, top, 4, bot - top); c.globalAlpha = 1;
  }
  // flyers: ghosts first, then solid, me last
  const order = list.map((q, i) => i).sort((a, b) => (list[a].me ? 1 : 0) - (list[b].me ? 1 : 0) || (list[b].ghost ? 1 : 0) - (list[a].ghost ? 1 : 0));
  const tagY = [];
  for (const i of order) {
    const q = list[i]; const s = q.y != null ? [q.y, q.vy || 0, q.alive ? 1 : 0, q.score || 0] : st?.p?.[i]; if (!s || !s[2]) continue;
    const [x, y] = toS(px, s[0]); const off = (q.stagger || 0) * sc;
    drawCritter(c, x + off, y, H.r * sc * 1.1, q.color, s[1], t + i, { ghost: q.ghost, ring: q.me && opts.ring });
    if (opts.tags || q.me) {
      let ty = y - H.r * sc * 2.3; while (tagY.some(v => Math.abs(v - ty) < 22 * Math.max(1, sc * 1.4))) ty -= 22 * Math.max(1, sc * 1.4); tagY.push(ty);
      const fs = Math.round(Math.max(12, 26 * sc)); c.font = '400 ' + fs + 'px ' + FONT; c.textAlign = 'center'; const label = q.me && !opts.tags ? 'YOU' : q.name;
      const tw = c.measureText(label).width + fs * .8; c.fillStyle = 'rgba(10,4,30,.7)'; rr(c, x + off - tw / 2, ty - fs, tw, fs * 1.3, fs * .6); c.fill(); c.fillStyle = q.color; c.fillText(label, x + off, ty);
    }
  }
  if (opts.fx) opts.fx.draw(c, toS, sc * 1.4);
  c.restore();
  return { toS, sc };
}

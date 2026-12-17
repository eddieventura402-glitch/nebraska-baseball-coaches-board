// Canvas drawing for Putt Party (mini golf) and Puck Rush (air hockey). TV and phone boards share this.
// Original neon look drawn in code (no sprites, no emoji), matching games/draw.js.
import { HOLES, moverRect, spinBlades } from './golf.js';
import { art, tinted } from './sprites.js';
const FONT = '"Lilita One",system-ui';
const TEAM = { red: '#ff3b5c', blue: '#2f8bff' };
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
const L = (a, b, k) => a + (b - a) * k;

// ---------- Putt Party ----------
export function golfFit(w, h, pad = 8) { const W = 600, H = 1000; // hole space; holes sit inside x 60..540, y 60..960
  const bx = 56, by = 56, bw = 488, bh = 908; const sc = Math.min((w - pad * 2) / bw, (h - pad * 2) / bh);
  const ox = (w - bw * sc) / 2 - bx * sc, oy = (h - bh * sc) / 2 - by * sc; return { sc, ox, oy, toSim: (x, y) => [(x - ox) / sc, (y - oy) / sc], toScr: (x, y) => [ox + x * sc, oy + y * sc] }; }
export function lerpGolf(a, b, k) { if (a.h !== b.h) return b; return { h: b.h, hs: b.hs, t: L(a.t, b.t, k), b: b.b.map((x, i) => { const y = a.b[i]; return y && Math.hypot(x[0] - y[0], x[1] - y[1]) < 120 ? [L(y[0], x[0], k), L(y[1], x[1], k), x[2], x[3]] : x; }) }; }
function poly(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }
// list: [{ id, name, color, me }] in sim player order. opts: { fx, tags, aim: { a, p } for my ball, scale for text }
const _course = { key: '', cv: null };
// a texture tile: the art drawn once into a small fixed-size canvas (works in every browser)
const TILES = {};
function tile(k, sc = 1) { const im = GIMG[k]; if (!im) return null; const key = k + sc; if (TILES[key]) return TILES[key]; const n = Math.max(8, Math.round(64 * sc)); const cv = document.createElement('canvas'); cv.width = cv.height = n; cv.getContext('2d').drawImage(im, 0, 0, n, n); return (TILES[key] = cv); }
// course art (assets/svg). The cached course is redrawn once when a file finishes loading.
const GIMG = {}; let gimgGen = 0;
if (typeof Image !== 'undefined') for (const [k, f] of Object.entries({ tin: 'tunnel-in', tout: 'tunnel-out', hill: 'hill-arrows', felt: 'golf-felt', sand: 'golf-sand', water: 'golf-water', bumper: 'golf-bumper', boost: 'golf-boost', mover: 'golf-mover' })) { const im = new Image(); im.onload = () => { GIMG[k] = im; gimgGen++; }; im.src = '/assets/svg/' + f + '.svg'; }
function courseLayer(c, hole) {
  const now = 0;
  // outer glow wall (drawn outside the playable edge only)
  c.save(); c.beginPath(); c.rect(-2000, -2000, 5000, 5000); hole.outline.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.clip('evenodd');
  poly(c, hole.outline); c.lineJoin = 'round'; c.shadowColor = '#55e6ff'; c.shadowBlur = 26; c.strokeStyle = '#55e6ff'; c.lineWidth = 30; c.stroke();
  c.shadowBlur = 0; c.strokeStyle = '#d9fbff'; c.lineWidth = 8; c.stroke(); c.restore();
  // felt
  const g = c.createLinearGradient(0, 60, 0, 960); g.addColorStop(0, '#0f5a52'); g.addColorStop(1, '#0a3343'); poly(c, hole.outline); c.fillStyle = g; c.fill();
  const pat = (k, sc = 1) => { const t = tile(k, sc); return t ? c.createPattern(t, 'repeat') : null; };
  if (GIMG.felt) { poly(c, hole.outline); c.globalAlpha = 0.55; c.fillStyle = pat('felt', 0.9); c.fill(); c.globalAlpha = 1; }
  c.save(); poly(c, hole.outline); c.clip(); c.strokeStyle = 'rgba(160,255,230,.07)'; c.lineWidth = 2; for (let x = 0; x < 600; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 1000); c.stroke(); } for (let y = 0; y < 1000; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(600, y); c.stroke(); }
  // sand
  for (const [x, y, r] of hole.sand) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = 'rgba(255,200,90,.32)'; c.fill(); if (GIMG.sand) { c.globalAlpha = 0.45; c.fillStyle = pat('sand', 0.7); c.fill(); c.globalAlpha = 1; } c.setLineDash([6, 7]); c.strokeStyle = 'rgba(255,214,120,.8)'; c.lineWidth = 3; c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(255,230,160,.55)'; for (let i = 0; i < 18; i++) { const a = i * 2.4, d = r * (0.2 + (i * 37 % 70) / 100); c.fillRect(x + Math.cos(a) * d - 1.5, y + Math.sin(a) * d - 1.5, 3, 3); } }
  // water
  for (const [x0, y0, x1, y1] of hole.water) { const wg = c.createLinearGradient(0, y0, 0, y1); wg.addColorStop(0, '#1d4fd8'); wg.addColorStop(1, '#0b2a8a'); c.fillStyle = wg; c.fillRect(x0, y0, x1 - x0, y1 - y0); if (GIMG.water) { c.globalAlpha = 0.6; c.fillStyle = pat('water', 0.8); c.fillRect(x0, y0, x1 - x0, y1 - y0); c.globalAlpha = 1; }
    c.strokeStyle = '#55e6ff'; c.lineWidth = 3; c.strokeRect(x0 + 1.5, y0 + 1.5, x1 - x0 - 3, y1 - y0 - 3); }
  // boost pads
  for (const [cx, cy, bw, bh, ang] of hole.boost) { c.save(); c.translate(cx, cy); if (GIMG.boost) { c.save(); c.rotate(ang + Math.PI / 2); const vert = Math.abs(Math.sin(ang)) > .5; const w = vert ? bw : bh, hh = vert ? bh : bw; c.drawImage(GIMG.boost, -w / 2, -hh / 2, w, hh); c.restore(); c.restore(); continue; } rr(c, -bw / 2, -bh / 2, bw, bh, 14); c.fillStyle = 'rgba(62,227,110,.18)'; c.fill(); c.strokeStyle = 'rgba(62,227,110,.85)'; c.lineWidth = 3; c.stroke(); c.clip();
    c.restore(); }
  c.restore();
  // tee + cup + flag
  const [tx, ty] = hole.tee; rr(c, tx - 26, ty - 9, 52, 18, 9); c.fillStyle = 'rgba(255,255,255,.14)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.stroke();
  const [kx, ky] = hole.cup; c.save(); c.shadowColor = '#ffd23f'; c.shadowBlur = 22; c.beginPath(); c.arc(kx, ky, 21, 0, 7); c.strokeStyle = '#ffd23f'; c.lineWidth = 5; c.stroke(); c.restore();
  c.beginPath(); c.arc(kx, ky, 17, 0, 7); c.fillStyle = '#05020f'; c.fill();
  // inner walls
  c.lineCap = 'round'; for (const [x0, y0, x1, y1] of hole.walls) { c.save(); c.shadowColor = '#ff4fd8'; c.shadowBlur = 18; c.strokeStyle = '#ff4fd8'; c.lineWidth = 14; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.restore(); c.strokeStyle = 'rgba(255,220,250,.85)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
  // bumpers
  for (const [x, y, r] of hole.bumpers) { if (GIMG.bumper) { c.save(); c.shadowColor = '#ff7ad9'; c.shadowBlur = 20; c.drawImage(GIMG.bumper, x - r * 1.08, y - r * 1.08, r * 2.16, r * 2.16); c.restore(); continue; } c.save(); c.shadowColor = '#ff7ad9'; c.shadowBlur = 24; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#3a0f6b'; c.fill(); c.lineWidth = 7; c.strokeStyle = '#ff7ad9'; c.stroke(); c.restore();
    c.beginPath(); c.arc(x, y, r * 0.45, 0, 7); c.fillStyle = 'rgba(255,122,217,.55)'; c.fill(); c.beginPath(); c.arc(x - r * .3, y - r * .3, r * .16, 0, 7); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); }
  // hills: tinted area with chevrons pointing downhill (the way the ball gets pushed)
  for (const [x0, y0, x1, y1, ax, ay] of hole.slope || []) { c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
    const g2 = c.createLinearGradient(x0 + (x1 - x0) / 2 - ax / 6, y0 + (y1 - y0) / 2 - ay / 6, x0 + (x1 - x0) / 2 + ax / 6, y0 + (y1 - y0) / 2 + ay / 6); g2.addColorStop(0, 'rgba(255,255,255,.10)'); g2.addColorStop(1, 'rgba(0,0,0,.18)'); c.fillStyle = g2; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    const ang = Math.atan2(ay, ax);
    const hillT = tile('hill', 0.9); if (hillT) { c.save(); c.translate((x0 + x1) / 2, (y0 + y1) / 2); c.rotate(ang + Math.PI / 2); c.fillStyle = c.createPattern(hillT, 'repeat'); c.globalAlpha = 0.8; const R = Math.hypot(x1 - x0, y1 - y0); c.fillRect(-R, -R, 2 * R, 2 * R); c.restore(); }
    else { c.strokeStyle = 'rgba(157,255,176,.45)'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let yy = y0 + 30; yy < y1; yy += 56) for (let xx = x0 + 30 + ((yy - y0) / 56 % 2) * 28; xx < x1; xx += 56) { c.save(); c.translate(xx, yy); c.rotate(ang); c.beginPath(); c.moveTo(-8, -10); c.lineTo(4, 0); c.lineTo(-8, 10); c.stroke(); c.restore(); } }
    c.restore(); c.setLineDash([10, 8]); c.strokeStyle = 'rgba(157,255,176,.35)'; c.lineWidth = 2; c.strokeRect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2); c.setLineDash([]); }
  // tunnels: purple entrance, cyan exit, faint dotted link between them
  for (const [ix, iy, ox, oy] of hole.portal || []) {
    c.setLineDash([3, 10]); c.strokeStyle = 'rgba(200,180,255,.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(ix, iy); c.lineTo(ox, oy); c.stroke(); c.setLineDash([]);
    if (GIMG.tin && GIMG.tout) { c.save(); c.shadowColor = '#7a5cff'; c.shadowBlur = 18; c.drawImage(GIMG.tin, ix - 30, iy - 30, 60, 60); c.shadowColor = '#55e6ff'; c.drawImage(GIMG.tout, ox - 30, oy - 30, 60, 60); c.restore(); continue; }
    for (const [x, y, col] of [[ix, iy, '#7a5cff'], [ox, oy, '#55e6ff']]) { c.save(); c.shadowColor = col; c.shadowBlur = 20; c.beginPath(); c.arc(x, y, 22, 0, 7); c.fillStyle = '#05020f'; c.fill(); c.lineWidth = 6; c.strokeStyle = col; c.stroke(); c.restore();
      c.beginPath(); c.arc(x, y, 12, 0, 7); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.stroke(); }
  }
}
export function drawGolf(c, w, h, holeIdx, snap, list, opts = {}) {
  const hole = HOLES[holeIdx]; const F = golfFit(w, h, opts.pad ?? 8); const t = snap?.t || 0; const now = performance.now() / 1000;
  c.clearRect(0, 0, w, h); c.save();
  const [sx, sy] = opts.fx ? opts.fx.offset(F.sc * 2) : [0, 0]; c.translate(F.ox + sx, F.oy + sy); c.scale(F.sc, F.sc);
  // the course itself never changes during a hole: draw it once (with its glow) and stamp it every frame
  { const T = c.getTransform(); const key = gimgGen + ':' + holeIdx + ':' + c.canvas.width + 'x' + c.canvas.height + ':' + (T.a / F.sc).toFixed(3) + ':' + F.sc.toFixed(4) + ':' + Math.round(F.ox) + ':' + Math.round(F.oy);
    if (_course.key !== key) { const oc = _course.cv || (_course.cv = document.createElement('canvas')); oc.width = c.canvas.width; oc.height = c.canvas.height; const o = oc.getContext('2d');
      o.setTransform(T.a, T.b, T.c, T.d, T.e, T.f); o.scale(1 / F.sc, 1 / F.sc); o.translate(-sx, -sy); o.scale(F.sc, F.sc); try { courseLayer(o, hole); } catch (e) { console.warn('course art failed, using plain course', e); for (const k in GIMG) delete GIMG[k]; o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, oc.width, oc.height); o.setTransform(T.a, T.b, T.c, T.d, T.e, T.f); o.scale(1 / F.sc, 1 / F.sc); o.translate(-sx, -sy); o.scale(F.sc, F.sc); courseLayer(o, hole); } _course.key = key; }
    const a0 = T.a / F.sc; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(_course.cv, Math.round(sx * a0), Math.round(sy * a0)); c.restore(); }
  // animated bits on top of the cached course: water ripples, boost-pad chevrons (no blur: cheap)
  c.save(); poly(c, hole.outline); c.clip();
  for (const [x0, y0, x1, y1] of hole.water) { c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
    c.strokeStyle = 'rgba(150,220,255,.55)'; c.lineWidth = 3; for (let yy = y0 + 18; yy < y1; yy += 26) { c.beginPath(); for (let xx = x0; xx <= x1; xx += 6) { const v = yy + Math.sin(xx / 18 + now * 2.4 + yy) * 4; xx === x0 ? c.moveTo(xx, v) : c.lineTo(xx, v); } c.stroke(); }
    c.restore(); }
  for (const [cx, cy, bw, bh, ang] of hole.boost) { if (GIMG.boost) continue; c.save(); c.translate(cx, cy); rr(c, -bw / 2, -bh / 2, bw, bh, 14); c.clip();
    c.rotate(ang); const len = Math.abs(Math.cos(ang)) > .5 ? bw : bh; const off = (now * 60) % 34; c.strokeStyle = 'rgba(62,227,110,.35)'; c.lineWidth = 12; c.lineCap = 'round';
    for (let d = -len / 2 - 34 + off; d < len / 2 + 34; d += 34) { c.beginPath(); c.moveTo(d - 10, -14); c.lineTo(d + 4, 0); c.lineTo(d - 10, 14); c.stroke(); }
    c.strokeStyle = '#3ee36e'; c.lineWidth = 6; for (let d = -len / 2 - 34 + off; d < len / 2 + 34; d += 34) { c.beginPath(); c.moveTo(d - 10, -14); c.lineTo(d + 4, 0); c.lineTo(d - 10, 14); c.stroke(); } c.restore(); }
  c.restore();
  // windmills: hub + blades that spin in sync with the host (same time base as the movers)
  for (const sp of hole.spin || []) { const [cx, cy, len] = sp;
    c.beginPath(); c.arc(cx, cy, len + 8, 0, 7); c.fillStyle = 'rgba(0,0,0,.18)'; c.fill();
    for (const [ax, ay, bx, by] of spinBlades(sp, t)) { c.lineCap = 'round'; c.strokeStyle = 'rgba(255,154,31,.35)'; c.lineWidth = 22; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
      c.strokeStyle = '#ffe9c7'; c.lineWidth = 12; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.strokeStyle = '#ff8a1f'; c.lineWidth = 3; c.stroke(); }
    c.beginPath(); c.arc(cx, cy, 16, 0, 7); c.fillStyle = '#ff3b5c'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke(); }
  // movers
  if (GIMG.mover) for (const m of hole.movers) { const R = moverRect(m, t); c.drawImage(GIMG.mover, R.x - 2, R.y - 2, R.w + 4, R.h + 4); }
  else for (const m of hole.movers) { const R = moverRect(m, t); rr(c, R.x - 6, R.y - 6, R.w + 12, R.h + 12, 12); c.fillStyle = 'rgba(255,154,31,.25)'; c.fill(); rr(c, R.x, R.y, R.w, R.h, 8); c.fillStyle = '#ff9a1f'; c.fill(); rr(c, R.x + 4, R.y + 4, R.w - 8, R.h / 2 - 3, 5); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); }
  // flag (pole + pennant), drawn after walls so it reads clearly
  const [kx, ky] = hole.cup;
  c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(kx + 1, ky); c.lineTo(kx + 1, ky - 58); c.stroke();
  const wv = Math.sin(now * 4) * 3; c.beginPath(); c.moveTo(kx + 2, ky - 58); c.quadraticCurveTo(kx + 20, ky - 54 + wv, kx + 38, ky - 48); c.lineTo(kx + 2, ky - 36); c.closePath(); c.fillStyle = '#ff3b5c'; c.fill();
  // balls: ghosts first, mine last on top
  const balls = (snap?.b || []).map((b, i) => ({ b, p: list[i] })).filter(x => x.p && x.b[2] < 2);
  balls.sort((a, b) => (a.p.me ? 1 : 0) - (b.p.me ? 1 : 0));
  for (const { b, p } of balls) {
    const [x, y] = b; const me = !!p.me;
    if (me && opts.aim && opts.aim.p > 0.02) { const { a, p: pw } = opts.aim; const len = 50 + 300 * pw; const col = pw > .8 ? '#ff3b5c' : pw > .5 ? '#ffd23f' : '#3ee36e';
      c.save(); c.setLineDash([2, 14]); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); c.stroke(); c.setLineDash([]);
      const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; c.translate(ex, ey); c.rotate(a); c.beginPath(); c.moveTo(14, 0); c.lineTo(-10, -12); c.lineTo(-10, 12); c.closePath(); c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 14; c.fill(); c.restore();
      c.save(); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(a) * (30 + 120 * pw), y - Math.sin(a) * (30 + 120 * pw)); c.stroke(); c.restore(); }
    c.save(); c.globalAlpha = me || opts.allSolid ? 1 : 0.5; c.shadowColor = p.color; c.shadowBlur = me ? 22 : 10; c.beginPath(); c.arc(x, y, me ? 13 : 11, 0, 7); c.fillStyle = me ? '#fff' : p.color; c.fill();
    c.shadowBlur = 0; c.lineWidth = me ? 5 : 2.5; c.strokeStyle = me ? p.color : 'rgba(255,255,255,.85)'; c.stroke(); c.restore();
    if (me && b[2] === 0 && !opts.aim) { const k = 0.5 + 0.5 * Math.sin(now * 5); c.beginPath(); c.arc(x, y, 22 + k * 6, 0, 7); c.strokeStyle = 'rgba(255,255,255,' + (0.25 + k * 0.4) + ')'; c.lineWidth = 3; c.stroke(); }
    if (opts.tags && p.name) { c.font = '400 ' + Math.round(opts.tagSize || 20) + 'px ' + FONT; c.textAlign = 'center'; c.fillStyle = 'rgba(10,4,30,.75)'; const tw = c.measureText(p.name).width + 14; rr(c, x - tw / 2, y - 44, tw, 24, 10); c.fill(); c.fillStyle = p.color; c.fillText(p.name, x, y - 26); }
  }
  if (opts.fx) opts.fx.draw(c, undefined, 1 / Math.max(.4, F.sc) * (opts.fxScale || 1));
  c.restore(); return F;
}

// ---------- Puck Rush ----------
export function lerpHockey(a, b, k) { const pa = a.k, pb = b.k; return { k: pa && pa[2] && pb[2] && Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) < 400 ? [L(pa[0], pb[0], k), L(pa[1], pb[1], k), 1, pb[3]] : pb, s: b.s.map((x, i) => { const y = a.s[i]; return y ? [L(y[0], x[0], k), L(y[1], x[1], k), x[2]] : x; }) }; }
// Portrait view from one side: your goal at the bottom. Uniform scale so circles stay round.
export function hockeyView(w, h, lay, side, pad = 8) { const k = Math.min((w - pad * 2) / lay.H, (h - pad * 2) / lay.W); const ox = (w - lay.H * k) / 2, oy = (h - lay.W * k) / 2;
  const map = side === 'R' ? (x, y) => [ox + (lay.H - y) * k, oy + x * k] : (x, y) => [ox + y * k, oy + (lay.W - x) * k];
  const unmap = side === 'R' ? (sx, sy) => [(sy - oy) / k, lay.H - (sx - ox) / k] : (sx, sy) => [lay.W - (sy - oy) / k, (sx - ox) / k];
  return { k, ox, oy, map, unmap, w: lay.H * k, h: lay.W * k }; }
const sideCol = (lay, who, side, teamMode) => teamMode === 'teams' ? (side === 'L' ? TEAM.red : TEAM.blue) : (who[lay.st.find(s => s.side === side)?.pid]?.color || (side === 'L' ? TEAM.red : TEAM.blue));
// Draws the table in SIM space (landscape, L at left) with the current transform. Callers rotate for phones.
function table(c, lay, who, teamMode, rot) {
  const { W, H, goal, corner: C } = lay; const g0 = H / 2 - goal / 2;
  const bg = c.createLinearGradient(0, 0, W, 0); bg.addColorStop(0, '#120a3a'); bg.addColorStop(.5, '#1a0f4a'); bg.addColorStop(1, '#120a3a');
  rr(c, 0, 0, W, H, C); c.fillStyle = bg; c.fill();
  c.save(); rr(c, 0, 0, W, H, C); c.clip(); c.fillStyle = 'rgba(140,200,255,.13)'; for (let x = 40; x < W; x += 40) for (let y = 30; y < H; y += 40) { c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }
  for (const side of ['L', 'R']) { const col = sideCol(lay, who, side, teamMode); const x = side === 'L' ? 0 : W; c.globalAlpha = .16; c.fillStyle = col; c.beginPath(); c.arc(x, H / 2, goal * 0.72, 0, 7); c.fill(); c.globalAlpha = .85; c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.arc(x, H / 2, goal * 0.72, 0, 7); c.stroke(); c.globalAlpha = 1; }
  c.restore();
  // centre line + circle
  c.save(); c.shadowColor = '#ff4fd8'; c.shadowBlur = 16; c.strokeStyle = '#ff4fd8'; c.lineWidth = 8; c.beginPath(); c.moveTo(W / 2, 8); c.lineTo(W / 2, H - 8); c.stroke(); c.lineWidth = 6; c.beginPath(); c.arc(W / 2, H / 2, 120, 0, 7); c.stroke(); c.restore();
  c.beginPath(); c.arc(W / 2, H / 2, 14, 0, 7); c.fillStyle = '#ff4fd8'; c.fill();
  // rails
  c.save(); c.shadowColor = '#55e6ff'; c.shadowBlur = 24; rr(c, -6, -6, W + 12, H + 12, C + 6); c.strokeStyle = '#55e6ff'; c.lineWidth = 12; c.stroke(); c.restore();
  // goal mouths
  for (const side of ['L', 'R']) { const col = sideCol(lay, who, side, teamMode); const x = side === 'L' ? -16 : W - 2; c.save(); c.shadowColor = col; c.shadowBlur = 30; rr(c, x, g0, 18, goal, 9); c.fillStyle = '#05020f'; c.fill(); c.lineWidth = 6; c.strokeStyle = col; c.stroke(); c.restore(); }
}
function striker(c, x, y, r, col, flash, me) {
  const sp = tinted('striker', flash ? '#ffffff' : col, r * 2.3, r * 2.3);
  if (sp) { c.save(); c.shadowColor = col; c.shadowBlur = flash ? 40 : 20; c.drawImage(sp, x - sp.width / 2, y - sp.height / 2); c.restore(); if (me) { c.beginPath(); c.arc(x, y, r + 7, 0, 7); c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); } return; }
  c.save(); c.shadowColor = col; c.shadowBlur = flash ? 44 : 22; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = flash ? '#fff' : col; c.fill(); c.restore();
  c.beginPath(); c.arc(x, y, r * 0.72, 0, 7); c.fillStyle = 'rgba(0,0,0,.28)'; c.fill(); c.beginPath(); c.arc(x, y, r * 0.42, 0, 7); c.fillStyle = col; c.fill();
  c.beginPath(); c.arc(x - r * .12, y - r * .12, r * 0.2, 0, 7); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
  if (me) { c.beginPath(); c.arc(x, y, r + 7, 0, 7); c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); }
}
function puck(c, x, y, r, trail) {
  const pim = art('puck'); if (pim) { if (trail) for (let i = 0; i < trail.length; i++) { const [tx, ty] = trail[i]; c.globalAlpha = (i + 1) / trail.length * .25; c.beginPath(); c.arc(tx, ty, r * (0.5 + 0.5 * (i + 1) / trail.length), 0, 7); c.fillStyle = '#ffd23f'; c.fill(); } c.globalAlpha = 1;
    c.save(); c.shadowColor = '#ffd23f'; c.shadowBlur = r * 1.2; c.drawImage(pim, x - r * 1.15, y - r * 1.15, r * 2.3, r * 2.3); c.restore(); return; }
  if (trail) for (let i = 0; i < trail.length; i++) { const [tx, ty] = trail[i]; c.globalAlpha = (i + 1) / trail.length * .25; c.beginPath(); c.arc(tx, ty, r * (0.5 + 0.5 * (i + 1) / trail.length), 0, 7); c.fillStyle = '#ffd23f'; c.fill(); } c.globalAlpha = 1;
  c.save(); c.shadowColor = '#ffd23f'; c.shadowBlur = r * 1.4; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#ffe27a'; c.fill(); c.restore();
  c.beginPath(); c.arc(x, y, r * .62, 0, 7); c.strokeStyle = '#a35a00'; c.lineWidth = r * .16; c.stroke();
}
// TV: landscape table, faint big score digits. opts: { teamMode, fx, labels, score, trail }
export function drawHockey(c, w, h, lay, snap, who, opts = {}) {
  const pad = opts.pad ?? 30; const sc = Math.min((w - pad * 2) / lay.W, (h - pad * 2) / lay.H); const ox = (w - lay.W * sc) / 2, oy = (h - lay.H * sc) / 2;
  c.clearRect(0, 0, w, h); const [sx, sy] = opts.fx ? opts.fx.offset(sc * 2) : [0, 0]; c.save(); c.translate(ox + sx, oy + sy); c.scale(sc, sc);
  table(c, lay, who, opts.teamMode);
  if (opts.score) { c.font = '400 300px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,.06)'; c.fillText(opts.score.L, lay.W * .25, lay.H / 2 + 10); c.fillText(opts.score.R, lay.W * .75, lay.H / 2 + 10); c.textBaseline = 'alphabetic'; }
  lay.st.forEach((s, i) => { const p = who[s.pid]; const col = opts.teamMode === 'teams' ? TEAM[s.team] || '#fff' : (p?.color || '#fff'); const v = snap?.s?.[i]; if (!v) return; striker(c, v[0], v[1], lay.sr, col, v[2], false);
    if (opts.labels && p) { c.font = '400 28px ' + FONT; c.textAlign = 'center'; c.fillStyle = 'rgba(10,4,30,.7)'; const tw = c.measureText(p.name).width + 18; rr(c, v[0] - tw / 2, v[1] - lay.sr - 46, tw, 34, 14); c.fill(); c.fillStyle = col; c.fillText(p.name, v[0], v[1] - lay.sr - 20); } });
  if (snap?.k?.[2]) puck(c, snap.k[0], snap.k[1], lay.pr, opts.trail);
  if (opts.fx) opts.fx.draw(c); c.restore();
}
// Phone: portrait from your end. opts: { side, me, mine: [x,y] local striker (prediction), teamMode, fx, score, trail }
export function drawHockeyPortrait(c, w, h, lay, snap, who, opts = {}) {
  const side = opts.side || 'L'; const V = hockeyView(w, h, lay, side, opts.pad ?? 6); c.clearRect(0, 0, w, h);
  const [sx, sy] = opts.fx ? opts.fx.offset(1.2) : [0, 0]; c.save(); c.translate(V.ox + sx, V.oy + sy); c.scale(V.k, V.k);
  // rotate sim space so your goal is at the bottom
  if (side === 'R') { c.translate(lay.H, 0); c.rotate(Math.PI / 2); } else { c.translate(0, lay.W); c.rotate(-Math.PI / 2); }
  table(c, lay, who, opts.teamMode);
  lay.st.forEach((s, i) => { const p = who[s.pid]; const col = opts.teamMode === 'teams' ? TEAM[s.team] || '#fff' : (p?.color || '#fff'); let v = snap?.s?.[i]; const mine = s.pid === opts.me; if (mine && opts.mine) v = [opts.mine[0], opts.mine[1], v?.[2]]; if (!v) return; striker(c, v[0], v[1], lay.sr, col, v[2], mine); });
  if (snap?.k?.[2]) puck(c, snap.k[0], snap.k[1], lay.pr, opts.trail);
  c.restore();
  if (opts.fx) opts.fx.draw(c, (x, y) => { const [a, b] = V.map(x, y); return [a + sx, b + sy]; }, Math.max(0.55, V.k * 1.6));
  if (opts.score) { const them = side === 'L' ? 'R' : 'L'; c.font = '400 ' + Math.round(V.w * .36) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,.07)'; c.fillText(opts.score[them], w / 2, V.oy + V.h * .25); c.fillText(opts.score[side], w / 2, V.oy + V.h * .75); c.textBaseline = 'alphabetic'; }
  return V;
}

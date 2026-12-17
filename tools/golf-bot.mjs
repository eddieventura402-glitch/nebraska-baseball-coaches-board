// Putt Party hole checker: a bot plays each hole (greedy best shot of ~900 tries, scored by walking distance to the cup).
// Reports strokes vs par so every hole is proven beatable and par is fair. Usage: node golf-bot.mjs [holeIndex]
import { GolfSim, HOLES, GOLF } from '../js/games/golf.js';
const only = process.argv[2] === 'even' ? HOLES.map((_, i) => i).filter(i => i % 2 === 0) : process.argv[2] === 'odd' ? HOLES.map((_, i) => i).filter(i => i % 2) : process.argv[2] != null ? process.argv[2].split(',').map(Number) : HOLES.map((_, i) => i);
const G = 6; // distance-field grid (px)
function inPoly(pts, x, y) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
const segD = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
function field(h) {
  const W = Math.ceil(GOLF.W / G), Hh = Math.ceil(GOLF.H / G); const block = new Uint8Array(W * Hh); const dist = new Float64Array(W * Hh).fill(1e9);
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const x = i * G + G / 2, y = j * G + G / 2; let b = !inPoly(h.outline, x, y);
    if (!b) for (const w of h.walls) if (segD(x, y, ...w) < 10) b = true;
    if (!b) for (const [bx, by, br] of h.bumpers) if (Math.hypot(x - bx, y - by) < br + 4) b = true;
    if (!b) for (const [x0, y0, x1, y1] of h.water) if (x > x0 && x < x1 && y > y0 && y < y1) b = true;
    block[j * W + i] = b ? 1 : 0; }
  // tunnels count as shortcuts: entering one = standing at its exit
  const ci = Math.floor(h.cup[0] / G), cj = Math.floor(h.cup[1] / G); const q = [[ci, cj, 0]]; dist[cj * W + ci] = 0;
  // Dijkstra with a binary heap
  const hp = []; const hpush = (x) => { hp.push(x); let k = hp.length - 1; while (k) { const p = (k - 1) >> 1; if (hp[p][0] <= hp[k][0]) break; [hp[p], hp[k]] = [hp[k], hp[p]]; k = p; } };
  const hpop = () => { const top = hp[0], last = hp.pop(); if (hp.length) { hp[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < hp.length && hp[l][0] < hp[m][0]) m = l; if (r < hp.length && hp[r][0] < hp[m][0]) m = r; if (m === k) break; [hp[m], hp[k]] = [hp[k], hp[m]]; k = m; } } return top; };
  const push = (i, j, d) => { const k = j * W + i; if (i < 0 || j < 0 || i >= W || j >= Hh || block[k] || d >= dist[k]) return; dist[k] = d; hpush([d, i, j]); };
  hpush([0, ci, cj]);
  while (hp.length) { const [d, i, j] = hpop(); if (d > dist[j * W + i]) continue; for (const [di, dj, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]]) push(i + di, j + dj, d + c * G); }
  for (const [ix, iy, ox, oy] of h.portal || []) { const dOut = dist[Math.floor(oy / G) * W + Math.floor(ox / G)]; for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const x = i * G, y = j * G; if (Math.hypot(x - ix, y - iy) < 22) dist[j * W + i] = Math.min(dist[j * W + i], dOut); } }
  return (x, y) => { const i = Math.floor(x / G), j = Math.floor(y / G); const v = dist[j * W + i]; return v >= 1e9 ? 5000 : v; };
}
function trial(hi, ball, mt, a, pw) {
  const sim = new GolfSim({ players: [{ id: 'b' }], mode: 'ffa', holes: [hi] }); sim.stage = 'live'; sim.hstage = 'play'; sim.holeClock = 999; sim.mt = mt;
  Object.assign(sim.ps[0], ball, { st: 0, lastK: null }); sim.setInput('b', { a, p: pw, k: 1 });
  let t = 0; while (sim.ps[0].st === 1 && t < 9) { sim.step(1 / 60); t += 1 / 60; sim.events.length = 0; }
  const p = sim.ps[0]; return { sunk: p.st === 2, x: p.x, y: p.y, strokes: p.strokes, mt: sim.mt, reset: p.x === ball.x && p.y === ball.y };
}
const res = [];
for (const hi of only) {
  const h = HOLES[hi]; const D = field(h); let ball = { x: h.tee[0], y: h.tee[1], strokes: 0 }; let mt = 0; let done = false; let n = 0; let aces = 0;
  while (!done && n < 8) {
    let best = null;
    outer: for (let ai = 0; ai < 36; ai++) for (let pi = 0; pi < 7; pi++) {
      const a = ai / 36 * Math.PI * 2 + n * 0.05, pw = 0.12 + pi * 0.145; const r = trial(hi, ball, mt, a, pw);
      if (n === 0 && r.sunk) aces++;
      const score = r.sunk ? -1 : D(r.x, r.y) + (r.strokes > ball.strokes + 1 ? 400 : 0) + (r.reset ? 600 : 0);
      if (!best || score < best.score) best = { score, a, pw, r };
      if (r.sunk) break outer;
    }
    if (best?.r.sunk) { n++; ball = { x: best.r.x, y: best.r.y, strokes: best.r.strokes }; done = true; break; }
    n++; ball = { x: best.r.x, y: best.r.y, strokes: best.r.strokes }; mt = best.r.mt; if (best.r.sunk) done = true;
  }
  const strokes = done ? ball.strokes : 99; const tag = !done ? 'UNSOLVED' : strokes > h.par ? 'TOO HARD for par' : 'ok (beatable)';
  res.push(hi); console.log(String(hi).padStart(2), h.tier.padEnd(6), h.name.padEnd(18), 'par', h.par, '| bot', done ? strokes : 'gave up', '| aces found', aces, '|', tag);
}

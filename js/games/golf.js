// Putt Party: mini golf where everyone putts at the same time on the same hole. Pure simulation, runs on the host.
// Balls are "ghosts" (they never hit each other), so nobody waits for a turn. Lowest total strokes wins.
// Portrait holes (W x H) so a phone shows the whole hole with no rotation. Input: { a: angle (radians), p: power 0..1, k: shot id }.
export const GOLF = {
  W: 600, H: 1000, r: 11, cupR: 17, vmax: 1250, maxShots: 7, capScore: 8,
  fr1: 95, fr2: 0.62, sand: 4.2, stop: 6, capture: 560, restit: 0.8, bumpKick: 140, boost: 1700,
  countdown: 3, holeTime: 60, hurry: 20, intro: 2.2, recap: 3.6, lastDrop: 1.6,
  lengths: { short: 3, normal: 4, long: 6 },
};
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// Original hole designs. walls: extra solid bars [x0,y0,x1,y1]; bumpers: [x,y,r]; sand: [x,y,r]; water: [x0,y0,x1,y1];
// boost: [cx,cy,w,h,angle]; movers: [y, w, h, xMin, xMax, period] (a block sliding left-right).
export const HOLES = [
  // ---- the original five (Builder 4) ----
  { name: 'Launch Lane', tier: 'easy', par: 2, outline: [[110, 90], [490, 90], [490, 930], [110, 930]], tee: [300, 850], cup: [300, 190],
    walls: [[110, 200, 190, 90], [410, 90, 490, 200]], bumpers: [[300, 520, 40]], sand: [], water: [], boost: [], movers: [] },
  { name: 'Dogleg Drift', tier: 'medium', par: 3, outline: [[70, 950], [70, 160], [160, 70], [530, 70], [530, 400], [300, 400], [300, 950]], tee: [185, 870], cup: [440, 185],
    walls: [], bumpers: [[185, 560, 26]], sand: [[330, 260, 52]], water: [], boost: [], movers: [] },
  { name: 'Bumper Garden', tier: 'medium', par: 3, outline: rect(90, 70, 510, 950), tee: [300, 880], cup: [300, 150],
    walls: [[90, 230, 170, 150], [430, 150, 510, 230]], bumpers: [[300, 330, 34], [215, 440, 30], [385, 440, 30], [150, 570, 26], [450, 570, 26]], sand: [], water: [], boost: [[300, 720, 90, 120, -Math.PI / 2]], movers: [] },
  { name: 'Moat Bridge', tier: 'medium', par: 3, outline: rect(90, 70, 510, 950), tee: [300, 880], cup: [300, 165],
    walls: [[160, 250, 245, 300], [440, 250, 355, 300]], bumpers: [], sand: [], water: [[90, 430, 255, 560], [345, 430, 510, 560]], boost: [], movers: [[660, 110, 22, 150, 450, 3.6]] },
  { name: 'Zigzag Finale', tier: 'hard', par: 4, outline: rect(80, 70, 520, 950), tee: [150, 865], cup: [430, 175],
    walls: [[80, 700, 390, 700], [210, 410, 520, 410]], bumpers: [[455, 560, 28], [300, 820, 24]], sand: [[300, 250, 46]], water: [], boost: [[330, 555, 120, 70, Math.PI]], movers: [] },
  // ---- easy ----
  H('Straight Shot', 'easy', 2, rect(120, 90, 480, 930), [300, 850], [300, 200], { sand: [[200, 430, 42], [400, 620, 42]] }),
  H('Easy Hill', 'easy', 2, rect(110, 80, 490, 930), [300, 860], [300, 185], { slope: [[110, 430, 490, 610, 0, -380]], bumpers: [[300, 330, 24]] }),
  H('Split Lane', 'easy', 2, rect(100, 80, 500, 930), [300, 860], [300, 175], { walls: [[230, 500, 370, 500]], sand: [[300, 300, 36]] }),
  H('Pebble Path', 'easy', 2, rect(110, 80, 490, 940), [300, 870], [300, 180], { bumpers: [[220, 410, 22], [380, 410, 22], [300, 570, 22]] }),
  H('Shortcut Tunnel', 'easy', 2, [[90, 940], [90, 90], [510, 90], [510, 320], [260, 320], [260, 940]], [175, 870], [430, 200], { portal: [[175, 560, 300, 210]], sand: [[175, 300, 40]] }),
  H('Little Windmill', 'easy', 2, rect(110, 80, 490, 930), [300, 860], [300, 180], { spin: [[300, 500, 105, 1.5, 4]] }),
  // ---- medium ----
  H('Windmill Classic', 'medium', 3, rect(100, 70, 500, 950), [300, 880], [300, 160], { walls: [[100, 520, 245, 520], [355, 520, 500, 520]], spin: [[300, 520, 84, 2.1, 4]] }),
  H('Side Slope', 'medium', 3, rect(90, 70, 510, 950), [300, 880], [400, 165], { slope: [[150, 320, 510, 700, -460, 0]], water: [[90, 380, 145, 640]], sand: [[400, 280, 40]] }),
  H('Twin Tunnels', 'medium', 3, rect(90, 70, 510, 950), [300, 880], [300, 165], { water: [[90, 430, 510, 540]], portal: [[180, 640, 180, 340], [420, 640, 420, 340]], bumpers: [[300, 700, 24]] }),
  H('Pinball', 'medium', 3, rect(80, 70, 520, 950), [300, 880], [450, 170], { bumpers: [[200, 300, 28], [330, 250, 28], [260, 440, 28], [400, 400, 28], [180, 600, 26], [420, 620, 26]], boost: [[300, 770, 100, 90, -Math.PI / 2]] }),
  H('S-Bend', 'medium', 3, rect(80, 70, 520, 950), [160, 880], [440, 175], { walls: [[80, 640, 360, 640], [240, 370, 520, 370]], sand: [[440, 520, 44]] }),
  H('Slider Gate', 'medium', 3, rect(100, 70, 500, 950), [300, 880], [300, 160], { movers: [[580, 120, 22, 160, 440, 3.0], [340, 120, 22, 160, 440, 2.4]] }),
  H('Island Hop', 'medium', 3, rect(90, 70, 510, 950), [300, 880], [300, 180], { water: [[90, 560, 235, 700], [365, 560, 510, 700]], bumpers: [[300, 630, 20]], sand: [[300, 330, 40]] }),
  // ---- hard ----
  H('Spin Cycle', 'hard', 3, rect(110, 70, 490, 950), [300, 880], [300, 150], { walls: [[110, 640, 180, 640], [420, 640, 490, 640], [110, 330, 180, 330], [420, 330, 490, 330]], spin: [[300, 640, 118, 2.5, 3], [300, 330, 118, -2.9, 3]] }),
  H('Island Green', 'hard', 3, rect(80, 70, 520, 950), [300, 880], [300, 230], { water: [[80, 380, 265, 470], [335, 380, 520, 470]], sand: [[220, 230, 40], [380, 230, 40]] }),
  H('The Maze', 'hard', 4, rect(80, 70, 520, 950), [130, 890], [450, 150], { walls: [[80, 700, 390, 700], [210, 480, 520, 480], [80, 270, 390, 270]], sand: [[450, 380, 36]] }),
  H('Volcano', 'hard', 3, rect(90, 70, 510, 950), [300, 880], [300, 300], { slope: [[200, 200, 300, 400, -360, 0], [300, 200, 400, 400, 360, 0], [200, 400, 400, 470, 0, 360]], bumpers: [[160, 600, 24], [440, 600, 24]] }),
  H('Gauntlet', 'hard', 4, rect(100, 70, 500, 950), [300, 890], [300, 140], { movers: [[740, 110, 22, 150, 450, 2.2], [560, 110, 22, 150, 450, 1.8], [380, 110, 22, 150, 450, 1.5]], water: [[100, 250, 150, 820], [450, 250, 500, 820]] }),
  H('Bank Shot', 'hard', 3, rect(90, 70, 510, 950), [180, 880], [180, 170], { walls: [[90, 520, 400, 520]], sand: [[300, 300, 48]], bumpers: [[460, 700, 22]] }),
  H('Windmill Island', 'hard', 3, rect(100, 70, 500, 950), [300, 880], [300, 170], { walls: [[100, 400, 240, 400], [360, 400, 500, 400]], spin: [[300, 400, 72, 1.7, 3]], water: [[100, 470, 240, 570], [360, 470, 500, 570]] }),
];
// ---------- Harder pass (Dec 2026): no free holes. ----------
// Cup guards: three short walls around the cup, one side open (usually away from the tee), so you have to bank or
// go around instead of firing straight in. Tunnels drop you somewhere useful, but never with a free putt.
function guard(cx, cy, open, r = 46) {
  const w = { up: [cx - r, cy - r, cx + r, cy - r], down: [cx - r, cy + r, cx + r, cy + r], left: [cx - r, cy - r, cx - r, cy + r], right: [cx + r, cy - r, cx + r, cy + r] };
  return Object.entries(w).filter(([k]) => k !== open).map(([, v]) => v);
}
const HARDER = {
  'Launch Lane':      { par: 3, walls: guard(300, 190, 'left'), bumpers: [[300, 520, 40], [200, 300, 20]] },
  'Straight Shot':    { par: 3, walls: guard(300, 200, 'right'), bumpers: [[300, 330, 22]] },
  'Easy Hill':        { par: 3, walls: guard(300, 185, 'left') },
  'Split Lane':       { par: 3, bumpers: [[300, 270, 24], [190, 330, 18], [410, 330, 18]], sand: [[300, 380, 34]] },
  'Pebble Path':      { par: 3, walls: guard(300, 180, 'right'), bumpers: [[220, 410, 22], [380, 410, 22], [300, 570, 22], [300, 300, 22]] },
  'Shortcut Tunnel':  { par: 3, portal: [[175, 560, 140, 260]], walls: guard(430, 200, 'left'), bumpers: [[320, 222, 24]], sand: [[175, 300, 40], [300, 285, 34]] },
  'Little Windmill':  { par: 3, spin: [[300, 470, 115, 2.1, 3]], walls: guard(300, 180, 'left') },
  'Dogleg Drift':     { walls: guard(440, 185, 'up', 44), bumpers: [[185, 560, 26], [350, 170, 22]] },
  'Bumper Garden':    { walls: [[90, 230, 170, 150], [430, 150, 510, 230], ...guard(300, 150, 'left', 44)] },
  'Moat Bridge':      { walls: [[160, 250, 245, 300], [440, 250, 355, 300], ...guard(300, 165, 'right', 44)] },
  'Side Slope':       { walls: guard(400, 165, 'left', 44) },
  'Twin Tunnels':     { portal: [[180, 640, 130, 300], [420, 640, 470, 300]], spin: [[300, 250, 78, 2.3, 3]], walls: guard(300, 165, 'up', 44).filter((_, i) => i !== 0) },
  'Pinball':          { bumpers: [[200, 300, 28], [330, 250, 28], [260, 440, 28], [400, 400, 28], [180, 600, 26], [420, 620, 26], [450, 255, 22]], walls: guard(450, 170, 'left', 44) },
  'Slider Gate':      { walls: guard(300, 160, 'right', 44) },
  'Island Green':     { par: 4, bumpers: [[300, 330, 26]], walls: guard(300, 230, 'up') },
  'Volcano':          { par: 4, walls: guard(300, 300, 'up', 48) },
  'Bank Shot':        { par: 4, walls: [[90, 520, 400, 520], ...guard(180, 170, 'right', 44)], bumpers: [[460, 700, 22], [300, 170, 20]] },
};
for (const h of HOLES) { const x = HARDER[h.name]; if (!x) continue;
  for (const k of ['walls', 'bumpers', 'sand', 'spin', 'portal']) if (x[k]) h[k] = (k === 'walls' && !['Bumper Garden', 'Moat Bridge', 'Bank Shot'].includes(h.name)) ? [...(h[k] || []), ...x[k]] : x[k];
  if (x.par) h.par = x.par; }
// Hole helper: anything not given is empty. New obstacle types (beyond the originals):
//   spin: windmill [cx, cy, bladeLength, speed rad/s (minus = other way), blades]
//   portal: tunnel [inX, inY, outX, outY] (one way, keeps the ball's speed)
//   slope: hill [x0, y0, x1, y1, ax, ay] (pushes the ball with acceleration ax, ay px/s^2)
function H(name, tier, par, outline, tee, cup, o = {}) { return { name, tier, par, outline, tee, cup, walls: [], bumpers: [], sand: [], water: [], boost: [], movers: [], spin: [], portal: [], slope: [], ...o }; }
// Pick n holes for a round. level: easy | mixed | hard. avoid: holes already played in this room (used last, only if needed).
export function pickHoles(n, level = 'mixed', avoid = [], rnd = Math.random) {
  const idx = HOLES.map((h, i) => i); const fresh = (ids) => { const a = ids.filter(i => !avoid.includes(i)), b = ids.filter(i => avoid.includes(i)); return [...shuf(a, rnd), ...shuf(b, rnd)]; };
  const T = (t) => idx.filter(i => HOLES[i].tier === t);
  const want = level === 'easy' ? Array(n).fill('easy').map((t, i) => i === n - 1 && n > 2 ? 'medium' : t)
    : level === 'hard' ? Array(n).fill('hard').map((t, i) => i === 0 ? 'medium' : t)
    : Array.from({ length: n }, (_, i) => n === 1 ? 'medium' : i < Math.ceil(n / 3) ? 'easy' : i < Math.ceil(2 * n / 3) ? 'medium' : 'hard');
  const pools = { easy: fresh(T('easy')), medium: fresh(T('medium')), hard: fresh(T('hard')) }; const out = [];
  for (const t of want) { const pool = pools[t].length ? pools[t] : pools.medium.length ? pools.medium : pools.easy.length ? pools.easy : pools.hard; const i = pool.shift(); if (i != null) out.push(i); }
  return out;
}
function shuf(a, rnd) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function spinBlades(sp, t) { const [cx, cy, len, w, n] = sp; const out = []; for (let k = 0; k < n; k++) { const a = w * t + k * 2 * Math.PI / n; out.push([cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len, a]); } return out; }
export function moverRect(m, t) { const [y, w, h, a, b, per] = m; const k = 0.5 - 0.5 * Math.cos(2 * Math.PI * t / per); const cx = a + (b - a) * k; const vx = (b - a) * 0.5 * Math.sin(2 * Math.PI * t / per) * 2 * Math.PI / per; return { x: cx - w / 2, y: y - h / 2, w, h, vx }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function inPoly(pts, x, y) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
// circle vs segment, with optional moving-segment velocity (vmx, vmy). Returns impact speed or 0.
function hitSeg(b, ax, ay, bx, by, R, e, vmx = 0, vmy = 0) {
  const dx = bx - ax, dy = by - ay; const L2 = dx * dx + dy * dy || 1; const t = clamp(((b.x - ax) * dx + (b.y - ay) * dy) / L2, 0, 1);
  const cx = ax + dx * t, cy = ay + dy * t; let nx = b.x - cx, ny = b.y - cy; const d = Math.hypot(nx, ny);
  if (d >= R || d === 0) return 0; nx /= d; ny /= d; b.x = cx + nx * R; b.y = cy + ny * R;
  const rvx = b.vx - vmx, rvy = b.vy - vmy; const vn = rvx * nx + rvy * ny; if (vn >= 0) return 0;
  b.vx = rvx - (1 + e) * vn * nx + vmx; b.vy = rvy - (1 + e) * vn * ny + vmy; return -vn;
}
export class GolfSim {
  constructor({ players, mode, length = 'normal', level = 'mixed', avoid = [], holes = null }) {
    const G = GOLF; this.mode = mode === 'teams' ? 'teams' : mode === '1v1' ? '1v1' : 'ffa';
    this.order = holes ? holes.slice() : pickHoles(G.lengths[length] || G.lengths.normal, level, avoid); this.players = players.map(p => p.id);
    this.ps = players.map(p => ({ id: p.id, team: p.team || null, x: 0, y: 0, vx: 0, vy: 0, st: 0, strokes: 0, total: 0, card: [], ox: 0, oy: 0, lastK: null, aces: 0, connected: true }));
    this.stage = 'countdown'; this.clock = G.countdown; this.t = 0; this.events = []; this.hi = 0; this.hstage = 'intro'; this.ht = 0; this.mt = 0; this.snapEvery = 0.05;
    this._setupHole();
  }
  get hole() { return HOLES[this.order[this.hi]]; }
  layout() { return { W: GOLF.W, H: GOLF.H, r: GOLF.r, cupR: GOLF.cupR, holes: this.order.slice(), pars: this.order.map(i => HOLES[i].par), maxShots: GOLF.maxShots, capScore: GOLF.capScore }; }
  _setupHole() { const h = this.hole; for (const p of this.ps) Object.assign(p, { x: h.tee[0], y: h.tee[1], vx: 0, vy: 0, st: 0, strokes: 0, ox: h.tee[0], oy: h.tee[1] }); this.mt = 0; this.holeClock = GOLF.holeTime; }
  setConnected(map) { for (const p of this.ps) p.connected = map[p.id] !== false; }
  setInput(pid, m) {
    const p = this.ps.find(q => q.id === pid); if (!p || !m || this.stage !== 'live' || this.hstage !== 'play') return;
    if (m.k == null || m.k === p.lastK || p.st !== 0) return; if (!isFinite(m.a) || !isFinite(m.p)) return;
    p.lastK = m.k; const pw = clamp(m.p, 0.03, 1); const sp = GOLF.vmax * pw;
    p.ox = p.x; p.oy = p.y; p.vx = Math.cos(m.a) * sp; p.vy = Math.sin(m.a) * sp; p.st = 1; p.strokes++;
    this.events.push({ e: 'putt', pid, n: p.strokes, pw: Math.round(pw * 100) / 100 });
  }
  step(dt) {
    if (this.stage === 'final') return; this.t += dt; const G = GOLF;
    if (this.stage === 'countdown') { this.clock -= dt; if (this.clock <= 0) { this.stage = 'live'; this.hstage = 'play'; this.liveAt = this.t; this.events.push({ e: 'go' }); } return; }
    this.ht += dt;
    if (this.hstage === 'intro') { if (this.ht >= G.intro) { this.hstage = 'play'; this.ht = 0; this.events.push({ e: 'go' }); } return; }
    if (this.hstage === 'recap') { if (this.ht >= G.recap) this._nextHole(); return; }
    if (this.hstage === 'drop') { this.mt += dt; for (const p of this.ps) if (p.st === 1) this._move(p, dt); if (this.ht >= G.lastDrop) this._recap(); return; }
    this.mt += dt; this.holeClock -= dt;
    for (const p of this.ps) if (p.st === 1) this._move(p, dt); else if (p.st === 0 && this._swept(p)) { p.st = 1; this._move(p, dt); } // windmills and sliders knock resting balls
    const left = this.ps.filter(p => p.st < 2);
    if (left.length && left.length < this.ps.length && this.holeClock > G.hurry && this.ps.length > 1 && left.length === 1) { this.holeClock = G.hurry; this.events.push({ e: 'hurry', pid: left[0].id }); }
    if (!left.length) { this.hstage = 'drop'; this.ht = 0; return; }
    if (this.holeClock <= 0) { this.holeClock = 0; for (const p of left) this._finish(p, p.strokes === 0 ? G.capScore : Math.min(G.capScore, Math.max(this.hole.par + 2, p.strokes + 2)), 'time'); this.hstage = 'drop'; this.ht = 0; }
  }
  _move(p, dt) {
    const G = GOLF, h = this.hole; const sp0 = Math.hypot(p.vx, p.vy); const n = Math.max(1, Math.ceil(sp0 * dt / 4)); const s = dt / n;
    for (let i = 0; i < n && p.st === 1; i++) {
      p.x += p.vx * s; p.y += p.vy * s; let imp = 0;
      const o = h.outline; for (let j = 0; j < o.length; j++) { const a = o[j], b = o[(j + 1) % o.length]; imp = Math.max(imp, hitSeg(p, a[0], a[1], b[0], b[1], G.r, G.restit)); }
      for (const w of h.walls) imp = Math.max(imp, hitSeg(p, w[0], w[1], w[2], w[3], G.r + 7, G.restit));
      for (const m of h.movers) { const R = moverRect(m, this.mt); const c = [[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.h], [R.x, R.y + R.h]]; for (let j = 0; j < 4; j++) imp = Math.max(imp, hitSeg(p, c[j][0], c[j][1], c[(j + 1) % 4][0], c[(j + 1) % 4][1], G.r, 0.9, R.vx, 0)); }
      for (const sp of h.spin || []) { const w = sp[3]; for (const [ax, ay, bx, by, a] of spinBlades(sp, this.mt)) { const rm = sp[2] * 0.6; imp = Math.max(imp, hitSeg(p, ax, ay, bx, by, G.r + 6, 0.85, -w * Math.sin(a) * rm, w * Math.cos(a) * rm)); }
        let nx = p.x - sp[0], ny = p.y - sp[1]; const d = Math.hypot(nx, ny); if (d < 14 + G.r && d > 0) { nx /= d; ny /= d; p.x = sp[0] + nx * (14 + G.r); p.y = sp[1] + ny * (14 + G.r); const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= 1.8 * vn * nx; p.vy -= 1.8 * vn * ny; } } }
      for (const [bx, by, br] of h.bumpers) { let nx = p.x - bx, ny = p.y - by; const d = Math.hypot(nx, ny); if (d < br + G.r && d > 0) { nx /= d; ny /= d; p.x = bx + nx * (br + G.r); p.y = by + ny * (br + G.r); const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= 2 * vn * nx; p.vy -= 2 * vn * ny; p.vx += nx * G.bumpKick; p.vy += ny * G.bumpKick; const v = Math.hypot(p.vx, p.vy); if (v > G.vmax) { p.vx *= G.vmax / v; p.vy *= G.vmax / v; } this.events.push({ e: 'bump', pid: p.id, x: bx, y: by }); } } }
      if (imp > 70) this.events.push({ e: 'wall', pid: p.id });
      if (!inPoly(h.outline, p.x, p.y)) { this._reset(p, false); return; }
      for (const [x0, y0, x1, y1] of h.water) if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1) { this.events.push({ e: 'splash', pid: p.id, x: p.x, y: p.y }); this._reset(p, true); return; }
      let k1 = G.fr1, k2 = G.fr2; for (const [sx, sy, sr] of h.sand) if (Math.hypot(p.x - sx, p.y - sy) < sr) { k1 *= G.sand; k2 *= G.sand; }
      if ((p.warpT || 0) > 0) p.warpT -= s;
      else for (const [ix, iy, ox, oy] of h.portal || []) if (Math.hypot(p.x - ix, p.y - iy) < 20) { const v0 = Math.hypot(p.vx, p.vy) || 1; p.x = ox + p.vx / v0 * 26; p.y = oy + p.vy / v0 * 26; p.warpT = 0.5; this.events.push({ e: 'warp', pid: p.id, x: ix, y: iy, x2: ox, y2: oy }); break; }
      let boosted = false; for (const [x0, y0, x1, y1, ax, ay] of h.slope || []) if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1) { p.vx += ax * s; p.vy += ay * s; boosted = true; }
      for (const [cx, cy, w, hh, ang] of h.boost) if (Math.abs(p.x - cx) < w / 2 && Math.abs(p.y - cy) < hh / 2) { p.vx += Math.cos(ang) * G.boost * s; p.vy += Math.sin(ang) * G.boost * s; boosted = true; }
      const v = Math.hypot(p.vx, p.vy); const nv = Math.max(0, v - (k1 + k2 * v) * s); if (v > 0) { p.vx *= nv / v; p.vy *= nv / v; }
      // cup: capture when slow enough, lip-out (deflect) when too fast, gentle pull right at the edge
      const cx = h.cup[0] - p.x, cy = h.cup[1] - p.y, cd = Math.hypot(cx, cy);
      if (cd < G.cupR) { if (nv < G.capture) { this._sink(p); return; } const k = 0.18; p.vx = p.vx * (1 - k) + cx / cd * nv * k; p.vy = p.vy * (1 - k) + cy / cd * nv * k; }
      else if (cd < G.cupR + 12 && nv < 160 && nv > 0) { p.vx += cx / cd * 220 * s; p.vy += cy / cd * 220 * s; }
      if (nv < G.stop && !boosted) { p.vx = 0; p.vy = 0; p.st = 0; if (p.strokes >= G.maxShots) this._finish(p, G.capScore, 'max'); else this.events.push({ e: 'rest', pid: p.id }); }
    }
  }
  _swept(p) { // is a moving obstacle touching this resting ball?
    const h = this.hole, R = GOLF.r + 8;
    for (const sp of h.spin || []) for (const [ax, ay, bx, by] of spinBlades(sp, this.mt)) { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1; const t = clamp(((p.x - ax) * dx + (p.y - ay) * dy) / L, 0, 1); if (Math.hypot(p.x - ax - dx * t, p.y - ay - dy * t) < R) return true; }
    for (const m of h.movers) { const r = moverRect(m, this.mt); if (p.x > r.x - R && p.x < r.x + r.w + R && p.y > r.y - R && p.y < r.y + r.h + R) return true; }
    return false;
  }
  _reset(p, penalty) { p.x = p.ox; p.y = p.oy; p.vx = 0; p.vy = 0; p.st = 0; if (penalty) p.strokes++; if (p.strokes >= GOLF.maxShots) this._finish(p, GOLF.capScore, 'max'); }
  _sink(p) { const h = this.hole; p.x = h.cup[0]; p.y = h.cup[1]; p.vx = p.vy = 0; const ace = p.strokes === 1; if (ace) p.aces++; this._finish(p, p.strokes, 'cup'); this.events.push({ e: 'sink', pid: p.id, n: p.strokes, par: h.par, ace, x: h.cup[0], y: h.cup[1] }); }
  _finish(p, score, why) { if (p.st >= 2) return; p.st = why === 'cup' ? 2 : 3; p.vx = p.vy = 0; p.card[this.hi] = score; p.total += score; if (why !== 'cup') this.events.push({ e: 'out', pid: p.id, why, score }); }
  _recap() { this.hstage = 'recap'; this.ht = 0; this.events.push({ e: 'hole', i: this.hi }); if (this.hi >= this.order.length - 1) this._end(); }
  _nextHole() { this.hi++; this.hstage = 'intro'; this.ht = 0; this._setupHole(); this.events.push({ e: 'next', i: this.hi }); }
  _end() { if (this.stage === 'final') return; this.stage = 'final'; this.events.push({ e: 'end' }); }
  ranking() { return this.ps.slice().sort((a, b) => (a.total - b.total) || (b.aces - a.aces)).map(p => ({ id: p.id, key: 1000 - p.total })); } // higher key = better (engine convention, must stay positive for team averages)
  parSoFar() { let s = 0; for (let i = 0; i < this.order.length; i++) if (i < this.hi || (i === this.hi && this.ps.every(p => p.st >= 2))) s += HOLES[this.order[i]].par; return s; }
  summary() {
    const o = (f) => Object.fromEntries(this.ps.map(p => [p.id, f(p)]));
    return { stage: this.stage, hole: this.hi, holes: this.order.length, hstage: this.hstage, par: this.hole.par, holeName: this.hole.name,
      clock: Math.ceil(this.stage === 'countdown' ? this.clock : this.hstage === 'play' ? this.holeClock : 0),
      total: o(p => p.total), strokes: o(p => p.strokes), done: o(p => p.st >= 2 ? (p.st === 2 ? 'cup' : 'out') : ''), cards: o(p => p.card.slice()), aces: o(p => p.aces),
      totalPar: this.order.reduce((a, i) => a + HOLES[i].par, 0), best: Math.min(...this.ps.map(p => p.total)) };
  }
  snap() { return { h: this.hi, hs: this.hstage, t: Math.round(this.mt * 100) / 100, b: this.ps.map(p => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, p.st, p.strokes]) }; }
  // Game Night stats (engine calls this when a round ends)
  addNightStats(st) {
    const g = st.golf ||= { aces: {}, wins: {}, best: null };
    const par = this.order.reduce((a, i) => a + HOLES[i].par, 0);
    for (const p of this.ps) { if (p.aces) g.aces[p.id] = (g.aces[p.id] || 0) + p.aces; const rel = p.total - par; if (!g.best || rel < g.best.rel) g.best = { pid: p.id, rel, total: p.total, holes: this.order.length }; }
    const w = this.ranking()[0]; if (w) g.wins[w.id] = (g.wins[w.id] || 0) + 1;
  }
}
// End-of-night highlights and awards for Putt Party (engine.results() adds these).
export function golfResults(stats, players, pub, top) {
  const g = stats.golf, hl = [], awards = []; if (!g) return { hl, awards };
  if (g.best && players[g.best.pid]) { const r = g.best.rel; hl.push({ key: 'golf', game: 'golf', title: 'BEST PUTT PARTY ROUND', value: (r === 0 ? 'Even par' : (r > 0 ? '+' : '') + r + ' vs par'), who: players[g.best.pid].name, detail: g.best.total + ' strokes · ' + g.best.holes + ' holes' }); }
  const a = top(g.aces); if (a) awards.push({ key: 'golf', game: 'golf', title: 'Hole-in-One Hero', who: pub(players[a.id]), detail: a.v + (a.v === 1 ? ' hole in one' : ' holes in one') });
  const w = top(g.wins); if (w && !a) awards.push({ key: 'golf', game: 'golf', title: 'Putt Boss', who: pub(players[w.id]), detail: w.v + (w.v === 1 ? ' round won' : ' rounds won') });
  return { hl, awards };
}

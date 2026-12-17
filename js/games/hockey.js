// Puck Rush: head-to-head air hockey (1v1 or 2v2, 4 players max). Pure simulation, runs on the host.
// Table is LEFT vs RIGHT in sim space (the TV draws it that way); each phone rotates it so YOUR goal is at the bottom.
// 2v2: each half is split into two lanes across the table (one striker per teammate, so teammates never fight over one).
// Input: { u: 0..1 across the table from the player's view (left to right), d: 0..1 depth (0 = own goal line, 1 = centre line) }.
export const PUCK = {
  W: 1600, H: 900, goal: 330, corner: 90, pr: 30, sr: 50,
  pmax: 1900, sMax: 3400, fric: 0.16, wallE: 0.9, hitE: 0.85, stall: 2.6, nudge: 260,
  countdown: 3, resetDelay: 1.2,
  lengths: { short: { target: 3, time: 60 }, normal: { target: 5, time: 90 }, long: { target: 7, time: 120 } },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class HockeySim {
  constructor({ players, mode, length = 'normal' }) {
    const P = PUCK; this.W = P.W; this.H = P.H; this.mode = mode === 'teams' ? 'teams' : '1v1';
    const L = P.lengths[length] || P.lengths.normal; this.target = L.target; this.timeLimit = L.time;
    this.players = players.map(p => p.id);
    const sides = { L: [], R: [] };
    if (this.mode === 'teams') { for (const p of players) (p.team === 'blue' ? sides.R : sides.L).push(p); sides.L = sides.L.slice(0, 2); sides.R = sides.R.slice(0, 2); }
    else { sides.L = players.slice(0, 1); sides.R = players.slice(1, 2); }
    this.st = [];
    for (const side of ['L', 'R']) { const ps = sides[side]; const n = ps.length || 1; ps.forEach((p, i) => { const a = i / n, b = (i + 1) / n; const x = side === 'L' ? P.W * 0.14 : P.W * 0.86; const y = (a + b) / 2 * P.H;
      this.st.push({ pid: p.id, team: p.team || null, side, a, b, x, y, tx: x, ty: y, vx: 0, vy: 0, flash: 0 }); }); }
    this.score = {}; this.hits = {}; this.saves = {}; for (const id of this.players) { this.score[id] = 0; this.hits[id] = 0; this.saves[id] = 0; }
    this.sideScore = { L: 0, R: 0 }; this.stage = 'countdown'; this.clock = P.countdown; this.t = 0; this.events = []; this.golden = false; this.goldenT = 0;
    this.puck = { x: P.W / 2, y: P.H / 2, vx: 0, vy: 0, live: false, last: null, lastSide: null, slow: 0 };
    this.resetT = 0; this.snapEvery = 0.04; // 25 snapshots/s
  }
  layout() { const P = PUCK; return { W: P.W, H: P.H, goal: P.goal, corner: P.corner, pr: P.pr, sr: P.sr, mode: this.mode, st: this.st.map(s => ({ pid: s.pid, team: s.team, side: s.side, a: s.a, b: s.b })) }; }
  // allowed box for a striker's centre (own half, own lane)
  _box(s) { const P = PUCK; const x0 = s.side === 'L' ? P.sr : P.W / 2 + P.sr + P.pr + 14, x1 = s.side === 'L' ? P.W / 2 - P.sr - P.pr - 14 : P.W - P.sr; // a puck-width gap at the centre line: no sandwiching
    const y0 = s.a === 0 ? P.sr : s.a * P.H, y1 = s.b === 1 ? P.H - P.sr : s.b * P.H; return { x0, x1, y0, y1 }; }
  setInput(pid, m) {
    const s = this.st.find(x => x.pid === pid); if (!s || !m || !isFinite(m.u) || !isFinite(m.d)) return; const P = PUCK;
    const u = clamp(m.u, 0, 1), d = clamp(m.d, 0, 1);
    let x = s.side === 'L' ? d * P.W / 2 : P.W - d * P.W / 2, y = s.side === 'L' ? u * P.H : (1 - u) * P.H;
    const B = this._box(s); s.tx = clamp(x, B.x0, B.x1); s.ty = clamp(y, B.y0, B.y1);
  }
  _place(side) { const P = PUCK; const p = this.puck; Object.assign(p, { x: side === 'L' ? P.W * 0.27 : side === 'R' ? P.W * 0.73 : P.W / 2, y: P.H / 2, vx: 0, vy: 0, live: true, last: null, lastSide: null, slow: 0, touch: {} }); this.dropT = this.t; this.events.push({ e: 'drop', side }); }
  step(dt) {
    if (this.stage === 'final') return; this.t += dt; const P = PUCK;
    if (this.stage === 'countdown') { this.clock -= dt; if (this.clock <= 0) { this.stage = 'live'; this.clock = this.timeLimit; this.liveAt = this.t; this._place(Math.random() < 0.5 ? 'L' : 'R'); this.events.push({ e: 'go' }); } return; }
    if (!this.golden) { this.clock -= dt; if (this.clock <= 0) { this.clock = 0; if (this.sideScore.L !== this.sideScore.R) return this._end('time'); this.golden = true; this.goldenT = 0; this.events.push({ e: 'golden' }); } }
    else { this.goldenT += dt; if (this.goldenT > 60) return this._end('draw'); }
    for (const s of this.st) s.flash = Math.max(0, s.flash - dt);
    const p = this.puck;
    if (!p.live) { this.resetT -= dt; this._moveStrikers(dt, 1); if (this.resetT <= 0) this._place(this.serveTo); return; }
    const sp = Math.max(Math.hypot(p.vx, p.vy), ...this.st.map(s => Math.hypot(s.tx - s.x, s.ty - s.y) / dt));
    const n = clamp(Math.ceil(sp * dt / 8), 1, 40); const h = dt / n;
    for (let i = 0; i < n && p.live; i++) { this._moveStrikers(h, 1); this._movePuck(h); }
    // anti-stick: a puck that sits still too long (corner, under a striker, or nobody home) gets a nudge toward the centre line
    const v = Math.hypot(p.vx, p.vy); if (v < 45) p.slow += dt; else p.slow = 0;
    if (p.slow > P.stall && p.live) { if (Math.abs(p.x - P.W / 2) < 140) { p.vx = (Math.random() < 0.5 ? -1 : 1) * P.nudge; p.vy = (P.H / 2 - p.y) * 0.4; } else { const dx = P.W / 2 - p.x, dy = P.H / 2 - p.y, d = Math.hypot(dx, dy) || 1; p.vx = dx / d * P.nudge; p.vy = dy / d * P.nudge; } p.slow = 0; this.events.push({ e: 'nudge' }); }
  }
  _moveStrikers(h) { const P = PUCK; for (const s of this.st) { const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy); const mx = P.sMax * h; const k = d > mx ? mx / d : 1; const nx = s.x + dx * k, ny = s.y + dy * k; s.vx = (nx - s.x) / h; s.vy = (ny - s.y) / h; s.x = nx; s.y = ny; }
    // teammates' strikers never overlap
    for (let i = 0; i < this.st.length; i++) for (let j = i + 1; j < this.st.length; j++) { const a = this.st[i], b = this.st[j]; if (a.side !== b.side) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < P.sr * 2 && d > 0) { const o = (P.sr * 2 - d) / 2; a.x -= dx / d * o; a.y -= dy / d * o; b.x += dx / d * o; b.y += dy / d * o; } } }
  _movePuck(h) {
    const P = PUCK, p = this.puck, r = P.pr; p.x += p.vx * h; p.y += p.vy * h;
    const f = Math.exp(-P.fric * h); p.vx *= f; p.vy *= f;
    const g0 = P.H / 2 - P.goal / 2, g1 = P.H / 2 + P.goal / 2; const inMouth = p.y > g0 + 2 && p.y < g1 - 2;
    let bounced = 0;
    if (p.y < r) { p.y = r; if (p.vy < 0) { bounced = -p.vy; p.vy = -p.vy * P.wallE; } }
    if (p.y > P.H - r) { p.y = P.H - r; if (p.vy > 0) { bounced = p.vy; p.vy = -p.vy * P.wallE; } }
    if (!inMouth) {
      if (p.x < r) { p.x = r; if (p.vx < 0) { bounced = -p.vx; p.vx = -p.vx * P.wallE; } }
      if (p.x > P.W - r) { p.x = P.W - r; if (p.vx > 0) { bounced = p.vx; p.vx = -p.vx * P.wallE; } }
    }
    // goal posts (round ends of the mouth)
    for (const [px, py] of [[0, g0], [0, g1], [P.W, g0], [P.W, g1]]) { const dx = p.x - px, dy = p.y - py, d = Math.hypot(dx, dy); if (d < r && d > 0) { const nx = dx / d, ny = dy / d; p.x = px + nx * r; p.y = py + ny * r; const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= (1 + P.wallE) * vn * nx; p.vy -= (1 + P.wallE) * vn * ny; bounced = -vn; } } }
    // rounded corners: keep the puck inside the corner arc (also stops it wedging into a corner)
    const C = P.corner; for (const [cx, cy] of [[C, C], [P.W - C, C], [C, P.H - C], [P.W - C, P.H - C]]) {
      const inX = cx === C ? p.x < C : p.x > P.W - C, inY = cy === C ? p.y < C : p.y > P.H - C; if (!inX || !inY) continue;
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy); if (d > C - r) { const nx = dx / d, ny = dy / d; p.x = cx + nx * (C - r); p.y = cy + ny * (C - r); const vn = p.vx * nx + p.vy * ny; if (vn > 0) { p.vx -= (1 + P.wallE) * vn * nx; p.vy -= (1 + P.wallE) * vn * ny; bounced = vn; } } }
    if (bounced > 120 && this.t - (this.wallT || -9) > 0.09) { this.wallT = this.t; this.events.push({ e: 'wall' }); }
    for (const s of this.st) {
      const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy), R = r + P.sr; if (d >= R) continue;
      const nx = d > 0 ? dx / d : (s.side === 'L' ? 1 : -1), ny = d > 0 ? dy / d : 0; p.x = s.x + nx * R; p.y = s.y + ny * R;
      const rvx = p.vx - s.vx, rvy = p.vy - s.vy, vn = rvx * nx + rvy * ny;
      if (vn < 0) { const inX = p.vx; p.vx -= (1 + P.hitE) * vn * nx; p.vy -= (1 + P.hitE) * vn * ny; const v = Math.hypot(p.vx, p.vy); if (v > P.pmax) { p.vx *= P.pmax / v; p.vy *= P.pmax / v; }
        const nv = Math.min(P.pmax, v); const own = s.side === 'L' ? p.x < P.W * 0.25 : p.x > P.W * 0.75;
        if (own && (s.side === 'L' ? inX < -350 : inX > 350) && this.t - (s.saveT || -9) > 0.4) { s.saveT = this.t; this.saves[s.pid]++; } // stopped a puck heading for your goal
        p.last = s.pid; p.lastSide = s.side; (p.touch ||= {})[s.side] = s.pid; this.hits[s.pid]++; s.flash = 0.12;
        if (-vn > 160 && this.t - (s.hitT || -9) > 0.12) s.hitT = this.t, this.events.push({ e: 'hit', pid: s.pid, x: p.x, y: p.y, v: Math.round(nv) }); }
      // pinned against a wall: push the striker back instead of letting the puck pass through
      const B = this._box(s); if (p.x < r || p.x > P.W - r || p.y < r || p.y > P.H - r) { p.x = clamp(p.x, r, P.W - r); p.y = clamp(p.y, r, P.H - r); const ex = p.x - s.x, ey = p.y - s.y, e = Math.hypot(ex, ey) || 1; if (e < R) { s.x = clamp(p.x - ex / e * R, B.x0, B.x1); s.y = clamp(p.y - ey / e * R, B.y0, B.y1); } }
    }
    if (p.x < -r) this._goal('L'); else if (p.x > P.W + r) this._goal('R');
  }
  _goal(side) {
    const p = this.puck; p.live = false; const win = side === 'L' ? 'R' : 'L'; this.sideScore[win]++;
    let scorer = p.touch?.[win] || null; // last player on the scoring side to touch it (a goalie deflection is not an own goal) if (!scorer) { const w = this.st.filter(s => s.side === win); if (w.length === 1) scorer = w[0].pid; }
    if (scorer) this.score[scorer]++;
    const own = !p.touch?.[win] && !!p.touch?.[side]; if (scorer && !own) { const q = this.t - (this.dropT || 0); if (!this.quick || q < this.quick.s) this.quick = { s: q, pid: scorer }; }
    this.events.push({ e: 'goal', side, win, scorer, own, x: clamp(p.x, 0, this.W), y: clamp(p.y, 0, this.H), golden: this.golden });
    this.serveTo = side; this.resetT = PUCK.resetDelay;
    if (this.sideScore[win] >= this.target || this.golden) this._end(this.golden ? 'golden' : 'target');
  }
  _end(why) { if (this.stage === 'final') return; this.stage = 'final'; this.puck.live = false; this.events.push({ e: 'end', why }); }
  ranking() { const sideOf = (id) => this.st.find(s => s.pid === id)?.side; const val = (id) => this.sideScore[sideOf(id)] ?? 0;
    return this.players.slice().sort((a, b) => (val(b) - val(a)) || (this.score[b] - this.score[a])).map(id => ({ id, key: val(id) })); }
  summary() { return { stage: this.stage, clock: Math.ceil(this.clock), target: this.target, golden: this.golden, sideScore: { ...this.sideScore }, score: { ...this.score }, saves: { ...this.saves } }; }
  snap() { const p = this.puck; return { k: [Math.round(p.x), Math.round(p.y), p.live ? 1 : 0, Math.round(Math.hypot(p.vx, p.vy))], s: this.st.map(s => [Math.round(s.x), Math.round(s.y), s.flash > 0 ? 1 : 0]) }; }
  addNightStats(st) { const g = st.hockey ||= { goals: {}, saves: {}, quick: null };
    for (const id of this.players) { g.goals[id] = (g.goals[id] || 0) + (this.score[id] || 0); g.saves[id] = (g.saves[id] || 0) + (this.saves[id] || 0); }
    if (this.quick && (!g.quick || this.quick.s < g.quick.s)) g.quick = { ...this.quick }; }
}
export function hockeyResults(stats, players, pub, top) {
  const g = stats.hockey, hl = [], awards = []; if (!g) return { hl, awards };
  const gl = top(g.goals); if (gl) awards.push({ key: 'puck', game: 'hockey', title: 'Goal Machine', who: pub(players[gl.id]), detail: gl.v + (gl.v === 1 ? ' goal' : ' goals') });
  const sv = top(g.saves); if (sv && sv.v >= 2) awards.push({ key: 'puck', game: 'hockey', title: 'The Great Wall', who: pub(players[sv.id]), detail: sv.v + ' saves' });
  if (g.quick && players[g.quick.pid]) hl.push({ key: 'puck', game: 'hockey', title: 'FASTEST PUCK RUSH GOAL', value: g.quick.s.toFixed(1) + ' seconds', who: players[g.quick.pid].name, detail: 'Puck Rush · after the puck drop' });
  return { hl, awards };
}

// Simple bot used by the automated tests: block when the puck is rushing at your goal, otherwise hit it from behind
// toward the goal or a bank off a side wall (picked fresh each time the puck comes over).
export function hockeyBot(sim, pid, skill = 1) {
  const P = PUCK, s = sim.st.find(x => x.pid === pid), p = sim.puck; if (!s) return null;
  const dir = s.side === 'L' ? 1 : -1, own = s.side === 'L' ? 0 : P.W, opp = P.W - own; const mine = s.side === 'L' ? p.x < P.W / 2 + 60 : p.x > P.W / 2 - 60;
  const coming = p.vx * dir < -500; let x, y;
  if (mine && p.live && !coming) {
    if (!s._aim || s._aimFor !== sim.hits[pid] + ':' + (p.lastSide || '')) { s._aimFor = sim.hits[pid] + ':' + (p.lastSide || ''); const r = Math.random(); s._aim = r < 0.4 ? P.H / 2 : r < 0.7 ? -P.H * 0.9 : P.H * 1.9; }
    const gx = opp - p.x, gy = s._aim - p.y, g = Math.hypot(gx, gy) || 1; const back = (P.pr + P.sr) * 0.7; x = p.x - gx / g * back + p.vx * 0.06; y = p.y - gy / g * back + p.vy * 0.06;
  } else { x = own + dir * P.W * 0.08; y = P.H / 2 + (p.y - P.H / 2) * 0.6; }
  y += (Math.random() - 0.5) * 160 * (1.2 - skill);
  const d = Math.abs(x - own) / (P.W / 2), u = s.side === 'L' ? y / P.H : 1 - y / P.H; return { u: clamp(u, 0, 1), d: clamp(d, 0, 1) };
}

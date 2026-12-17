// Neon Rally: classic head-to-head paddle versus (1v1 or 2v2, 4 players max). Pure simulation, runs on the host.
// Court is LEFT vs RIGHT in sim space (the TV draws it that way); each phone rotates it so YOUR end is at the bottom.
// 2v2: each end is split into two lanes (one paddle per teammate). Inputs: { y: 0..1 paddle position across the court, k: smash id }.
export const RALLY = {
  W: 1600, H: 900, inset: 46, thick: 24, r: 16,
  speed0: 640, speedMax: 1450, speedUp: 38, smashMul: 1.5, smashWindow: 0.3, padSpeed: 3.2, // court-widths per second
  countdown: 3, serveDelay: 1.1,
  lengths: { short: { target: 3, time: 60 }, normal: { target: 5, time: 90 }, long: { target: 7, time: 120 } },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class RallySim {
  constructor({ players, mode, length = 'normal' }) {
    const R = RALLY; this.W = R.W; this.H = R.H; this.mode = mode === 'teams' ? 'teams' : '1v1';
    const L = R.lengths[length] || R.lengths.normal; this.target = L.target; this.timeLimit = L.time;
    this.players = players.map(p => p.id);
    const sides = { L: [], R: [] };
    if (this.mode === 'teams') { for (const p of players) (p.team === 'blue' ? sides.R : sides.L).push(p); sides.L = sides.L.slice(0, 2); sides.R = sides.R.slice(0, 2); }
    else { sides.L = players.slice(0, 1); sides.R = players.slice(1, 2); }
    this.segs = [];
    for (const side of ['L', 'R']) { const ps = sides[side]; const n = ps.length || 1; ps.forEach((p, i) => { const a = i / n, b = (i + 1) / n, len = n === 1 ? 0.24 : 0.19; this.segs.push({ pid: p.id, team: p.team || null, side, a, b, len, c: (a + b) / 2, goal: (a + b) / 2, flash: 0, smashT: -9, lastK: null }); }); }
    this.score = {}; this.returns = {}; this.conceded = {}; for (const id of this.players) { this.score[id] = 0; this.returns[id] = 0; this.conceded[id] = 0; }
    this.sideScore = { L: 0, R: 0 }; this.stage = 'countdown'; this.clock = R.countdown; this.t = 0; this.events = []; this.golden = false; this.goldenT = 0; this.shrink = 1;
    this.ball = { x: this.W / 2, y: this.H / 2, vx: 0, vy: 0, live: false, smash: 0, last: null, hits: 0 };
    this.serveT = 0; this.serveTo = Math.random() < .5 ? 'L' : 'R'; this.longest = { n: 0, pid: null }; this.balls = [this.ball];
  }
  layout() { return { W: this.W, H: this.H, inset: RALLY.inset, thick: RALLY.thick, r: RALLY.r, mode: this.mode, segs: this.segs.map(s => ({ pid: s.pid, team: s.team, side: s.side, a: s.a, b: s.b, len: s.len })) }; }
  setInput(pid, m) {
    const s = this.segs.find(x => x.pid === pid); if (!s || !m) return;
    if (typeof m.y === 'number' && isFinite(m.y)) s.goal = clamp(m.y, s.a + s.len / 2, s.b - s.len / 2);
    if (m.k && m.k !== s.lastK) { s.lastK = m.k; s.smashT = this.t; }
  }
  _serve() { const b = this.ball; const R = RALLY; const dir = this.serveTo === 'L' ? -1 : 1; const ang = (Math.random() * 2 - 1) * 0.42;
    Object.assign(b, { x: this.W / 2, y: this.H * (0.35 + Math.random() * 0.3), vx: Math.cos(ang) * R.speed0 * dir, vy: Math.sin(ang) * R.speed0, live: true, smash: 0, last: null, hits: 0 }); this.events.push({ e: 'serve' }); }
  step(dt) {
    if (this.stage === 'final') return; this.t += dt; const R = RALLY;
    if (this.stage === 'countdown') { this.clock -= dt; if (this.clock <= 0) { this.stage = 'live'; this.clock = this.timeLimit; this.liveAt = this.t; this.serveT = 0.5; this.events.push({ e: 'go' }); } return; }
    if (!this.golden) { this.clock -= dt; if (this.clock <= 0) { this.clock = 0; if (this.sideScore.L !== this.sideScore.R) return this._end('time'); this.golden = true; this.goldenT = 0; this.events.push({ e: 'golden' }); } }
    else { this.goldenT += dt; this.shrink = Math.max(0.45, 1 - this.goldenT / 40); if (this.goldenT > 90) return this._end('draw'); } // golden point: paddles slowly shrink so it always ends
    for (const s of this.segs) { const d = s.goal - s.c, mx = R.padSpeed * dt; s.c += clamp(d, -mx, mx); s.flash = Math.max(0, s.flash - dt); }
    const b = this.ball;
    if (!b.live) { this.serveT -= dt; if (this.serveT <= 0) this._serve(); return; }
    b.smash = Math.max(0, b.smash - dt);
    const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * dt / 10)); const h = dt / n;
    for (let i = 0; i < n && b.live; i++) this._move(b, h);
  }
  _move(b, h) {
    const R = RALLY; const px = b.x; b.x += b.vx * h; b.y += b.vy * h;
    if (b.y < R.r) { b.y = R.r; b.vy = Math.abs(b.vy); this.events.push({ e: 'wall' }); }
    if (b.y > this.H - R.r) { b.y = this.H - R.r; b.vy = -Math.abs(b.vy); this.events.push({ e: 'wall' }); }
    const faceL = R.inset + R.thick, faceR = this.W - R.inset - R.thick;
    if (b.vx < 0 && b.x - R.r <= faceL && px - R.r > faceL - R.thick) this._paddle(b, 'L', faceL);
    else if (b.vx > 0 && b.x + R.r >= faceR && px + R.r < faceR + R.thick) this._paddle(b, 'R', faceR);
    if (b.x < -R.r * 2) this._goal('L'); else if (b.x > this.W + R.r * 2) this._goal('R');
  }
  _paddle(b, side, face) {
    const R = RALLY;
    for (const s of this.segs) {
      if (s.side !== side) continue; const cy = s.c * this.H, half = s.len * this.shrink * this.H / 2;
      if (Math.abs(b.y - cy) > half + R.r) continue;
      const off = clamp((b.y - cy) / half, -1, 1); const ang = off * 0.95;
      let sp = Math.min(R.speedMax, Math.hypot(b.vx, b.vy) / (b.smash > 0 ? R.smashMul : 1) + R.speedUp);
      const smash = this.t - s.smashT <= R.smashWindow; if (smash) { sp *= R.smashMul; b.smash = 0.7; s.smashT = -9; } else b.smash = 0;
      const dir = side === 'L' ? 1 : -1; b.vx = Math.cos(ang) * sp * dir; b.vy = Math.sin(ang) * sp; b.x = side === 'L' ? face + R.r : face - R.r;
      if (b.last && b.last !== s.pid) {} b.last = s.pid; b.hits++; this.returns[s.pid]++; s.flash = 0.15;
      if (b.hits > this.longest.n) this.longest = { n: b.hits, pid: s.pid };
      this.events.push({ e: smash ? 'smash' : 'hit', pid: s.pid, x: b.x, y: b.y, side, n: b.hits }); return;
    }
  }
  _goal(side) {
    const b = this.ball; b.live = false; const win = side === 'L' ? 'R' : 'L'; this.sideScore[win]++;
    const near = this.segs.filter(s => s.side === side).sort((p, q) => Math.abs(p.c * this.H - b.y) - Math.abs(q.c * this.H - b.y))[0];
    const conceder = near?.pid || null; if (conceder) this.conceded[conceder]++;
    let scorer = b.last && this.segs.find(s => s.pid === b.last && s.side === win) ? b.last : null;
    if (!scorer) { const w = this.segs.filter(s => s.side === win); if (w.length === 1) scorer = w[0].pid; }
    if (scorer) this.score[scorer]++;
    this.events.push({ e: 'goal', side, win, scorer, conceder, x: clamp(b.x, 0, this.W), y: clamp(b.y, 0, this.H), golden: this.golden });
    this.serveTo = side; this.serveT = RALLY.serveDelay;
    if (this.sideScore[win] >= this.target || this.golden) this._end(this.golden ? 'golden' : 'target');
  }
  _end(why) { if (this.stage === 'final') return; this.stage = 'final'; this.ball.live = false; this.events.push({ e: 'end', why }); }
  ranking() {
    const sideOf = (id) => this.segs.find(s => s.pid === id)?.side; const val = (id) => this.sideScore[sideOf(id)] ?? 0;
    return this.players.slice().sort((a, b) => (val(b) - val(a)) || (this.score[b] - this.score[a])).map(id => ({ id, key: val(id) }));
  }
  summary() { return { stage: this.stage, clock: Math.ceil(this.clock), target: this.target, golden: this.golden, sideScore: { ...this.sideScore }, score: { ...this.score }, returns: { ...this.returns }, longest: this.longest.n }; }
  snap() { const b = this.ball; return { b: [[Math.round(b.x), Math.round(b.y), b.live ? 1 : 0, b.smash > 0 ? 1 : 0]], p: this.segs.map(s => Math.round(s.c * 1e4) / 1e4), f: this.segs.map(s => s.flash > 0 ? 1 : 0), k: Math.round(this.shrink * 100) / 100 }; }
}

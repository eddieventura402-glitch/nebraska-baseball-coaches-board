// Sled Dash: everyone sleds down the same seeded neon slope at once. Steer left/right with one thumb.
// Dodge pines, ice boulders and snow banks; hit ramps for airtime, boost pads for speed, frost coins and slalom gates for combo.
// 3 hearts: a crash costs a heart, a short stun and your combo. Highest score (distance + bonus) wins. Pure simulation, runs on the host.
export const SLED = {
  W: 1000, edge: 50, line: 260, r: 26,
  speed0: 560, speedMax: 1120, lat: 720, latAcc: 9,
  hearts: 3, inv: 1.6, stun: 0.75,
  boostT: 1.8, boostMul: 1.6, airT: 0.85, airBonus: 100, clearBonus: 60,
  coin: 25, gate: 50, multMax: 5, distPer: 10,
  countdown: 3, lengths: { short: 45, normal: 60, long: 75 }, dropAfter: 1.2,
  treeR: 34, rockR: 30, coinR: 22, gateHalf: 120,
};
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Deterministic course (sorted by y). Phones rebuild the same slope from the seed, so only positions are sent.
export function course(seed, maxY = 110000) {
  const S = SLED, r = rng(seed), items = []; let y = 1100, row = 0; const lo = S.edge + 70, hi = S.W - S.edge - 70;
  const X = (a = lo, b = hi) => Math.round(a + r() * (b - a));
  const push = (k, x, yy, extra = {}) => items.push({ k, x: Math.round(Math.max(S.edge + 20, Math.min(S.W - S.edge - 20, x))), y: Math.round(yy), ...extra });
  while (y < maxY) {
    const d = Math.min(1, row / 160); const pick = r();
    if (row < 2 || pick < 0.40) { // obstacle row with a guaranteed safe lane
      const safe = X(170, 830); const n = 1 + (r() < 0.35 + d * 0.4 ? 1 : 0) + (r() < d * 0.45 ? 1 : 0) + (r() < d * 0.25 ? 1 : 0);
      const used = [];
      for (let i = 0; i < n * 4 && used.length < n; i++) { const x = X(); if (Math.abs(x - safe) < 175 || used.some(u => Math.abs(u - x) < 110)) continue; used.push(x); push(r() < 0.6 ? 'tree' : 'rock', x, y + (r() - 0.5) * 60); }
      if (r() < 0.45) push('coin', safe, y);
      y += 250;
    } else if (pick < 0.58) { // frost coin trail
      const cx = X(220, 780), A = 80 + r() * 140, ph = r() * 6;
      for (let j = 0; j < 6; j++) push('coin', cx + Math.sin(ph + j * 0.7) * A, y + j * 75);
      if (d > 0.3) push(r() < 0.5 ? 'tree' : 'rock', cx + (r() < 0.5 ? -1 : 1) * (A + 150), y + 200);
      y += 470;
    } else if (pick < 0.72) { // ramp, snow bank behind it, coins in the air
      const x = X(200, 800); push('ramp', x, y, { w: 150 });
      push('bank', x, y + 230, { w: 300 }); for (let j = 0; j < 3; j++) push('coin', x, y + 140 + j * 80);
      if (d > 0.2) { const side = x < 500 ? 1 : -1; push('tree', x + side * 260, y + 120); }
      y += 520;
    } else if (pick < 0.84) { // boost pad
      const x = X(180, 820); push('boost', x, y, { w: 130 });
      if (d > 0.15) push('rock', x + (x < 500 ? 1 : -1) * (170 + r() * 120), y + 150);
      y += 320;
    } else { // slalom gate chain
      let gx = X(260, 740); const n = 3 + (r() < 0.5 ? 1 : 0);
      for (let j = 0; j < n; j++) { push('gate', gx, y + j * 260); gx = Math.max(240, Math.min(760, gx + (j % 2 ? 1 : -1) * (110 + r() * 120))); }
      y += n * 260 + 80;
    }
    y += Math.max(110, 230 - row * 0.8) + r() * 90; row++;
  }
  items.sort((a, b) => a.y - b.y); items.forEach((it, i) => it.i = i);
  return items;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class SledSim {
  constructor({ players, mode, seed, length }) {
    const S = SLED; this.mode = mode; this.seed = seed ?? Math.floor(Math.random() * 1e9); this.items = course(this.seed);
    this.timeLimit = S.lengths[length] || S.lengths.normal; const n = players.length;
    this.ps = players.map((p, i) => ({ id: p.id, team: p.team || null, x: Math.round(S.W / 2 + (i - (n - 1) / 2) * Math.min(110, 700 / Math.max(1, n))), vx: 0, steer: 0, dy: 0,
      alive: true, hearts: S.hearts, inv: 0, stun: 0, boost: 0, air: 0, combo: 0, best: 0, dist: 0, bonus: 0, score: 0, next: 0, deadT: null, ack: 0, away: 0,
      coins: 0, gates: 0, jumps: 0, crashes: 0, clears: 0 }));
    this.players = this.ps.map(p => p.id); this.stage = 'countdown'; this.clock = S.countdown; this.t = 0; this.tl = 0; this.D = 0; this.speed = S.speed0; this.events = [];
    this.snapEvery = 1 / 30; this._pubSec = -1; this._pub = null; this._dirty = true;
  }
  layout() { return { seed: this.seed, W: SLED.W, line: SLED.line, time: this.timeLimit }; }
  mult(p) { return Math.min(SLED.multMax, 1 + Math.floor(p.combo / 4)); }
  setInput(pid, m) {
    const p = this.ps.find(x => x.id === pid); if (!p || !m) return;
    if (typeof m.s === 'number' && isFinite(m.s)) p.steer = clamp(m.s, -1, 1);
    if (m.q) p.ack = m.q;
  }
  setConnected(map) { this._conn = map; }
  step(dt) {
    if (this.stage === 'final') return; this.t += dt; const S = SLED;
    if (this.stage === 'countdown') { this.clock -= dt; if (this.clock <= 0) { this.stage = 'live'; this.clock = this.timeLimit; this.events.push({ e: 'go' }); this._dirty = true; } return; }
    this.tl += dt; this.clock = Math.max(0, this.timeLimit - this.tl);
    this.speed = S.speed0 + (S.speedMax - S.speed0) * Math.min(1, this.tl / (this.timeLimit * 0.85)); this.D += this.speed * dt;
    for (const p of this.ps) {
      if (!p.alive) { p.dy -= this.speed * dt; continue; }
      if (this._conn && this._conn[p.id] === false) { p.away += dt; if (p.away > S.dropAfter) p.steer = 0; } else p.away = 0;
      const target = p.stun > 0 ? 0 : p.steer * S.lat; p.vx += (target - p.vx) * Math.min(1, dt * S.latAcc);
      p.x += p.vx * dt; if (p.x < S.edge + S.r) { p.x = S.edge + S.r; p.vx = 0; } if (p.x > S.W - S.edge - S.r) { p.x = S.W - S.edge - S.r; p.vx = 0; }
      p.inv = Math.max(0, p.inv - dt); p.stun = Math.max(0, p.stun - dt); p.boost = Math.max(0, p.boost - dt);
      if (p.air > 0) { p.air -= dt; if (p.air <= 0) { p.air = 0; const b = S.airBonus * this.mult(p); p.bonus += b; this.events.push({ e: 'land', pid: p.id, n: b, x: p.x, y: this.D + S.line + p.dy }); } }
      const tdy = p.stun > 0 ? -150 : p.boost > 0 ? 120 : 0; p.dy += (tdy - p.dy) * Math.min(1, dt * 2.5);
      p.dist += this.speed * dt * (p.stun > 0 ? 0.15 : p.boost > 0 ? S.boostMul : 1);
      const py = this.D + S.line + p.dy;
      while (p.next < this.items.length && this.items[p.next].y <= py) { this._hit(p, this.items[p.next], py); p.next++; if (!p.alive) break; }
      p.score = Math.floor(p.dist / S.distPer) + p.bonus;
    }
    const sec = Math.ceil(this.clock); if (sec !== this._pubSec) { this._pubSec = sec; this._dirty = true; }
    if (this.ps.every(p => !p.alive) || this.tl >= this.timeLimit) this._end();
  }
  _hit(p, it, py) {
    const S = SLED; const dx = Math.abs(p.x - it.x); const m = this.mult(p);
    const ev = (e, extra = {}) => this.events.push({ e, pid: p.id, x: it.x, y: it.y, ...extra });
    if (it.k === 'coin') { if (dx < S.r + S.coinR) { p.combo++; p.coins++; const b = S.coin * this.mult(p); p.bonus += b; ev('coin', { n: b, m: this.mult(p) }); } return; }
    if (it.k === 'gate') { if (dx < S.gateHalf) { p.combo++; p.gates++; const b = S.gate * this.mult(p); p.bonus += b; ev('gate', { n: b, m: this.mult(p) }); } else if (p.combo) { p.combo = 0; ev('miss'); } return; }
    if (it.k === 'ramp') { if (dx < it.w / 2 + S.r * 0.4 && p.air <= 0 && p.stun <= 0) { p.air = S.airT; p.jumps++; ev('ramp'); } return; }
    if (it.k === 'boost') { if (dx < it.w / 2 + S.r * 0.4) { p.boost = S.boostT; ev('boost'); } return; }
    const reach = it.k === 'tree' ? S.treeR + S.r * 0.7 : it.k === 'rock' ? S.rockR + S.r * 0.7 : it.w / 2 + S.r * 0.5;
    if (dx >= reach) return;
    if (p.air > 0) { const b = S.clearBonus * m; p.bonus += b; p.clears++; ev('clear', { n: b }); return; }
    if (p.inv > 0) return;
    this._crash(p, it);
  }
  _crash(p, it) {
    const S = SLED; p.hearts--; p.crashes++; p.inv = S.inv; p.stun = S.stun; p.best = Math.max(p.best, p.combo); p.combo = 0; p.boost = 0; p.vx = 0; this._dirty = true;
    this.events.push({ e: 'crash', pid: p.id, x: p.x, y: this.D + S.line + p.dy, k: it.k, hearts: p.hearts });
    if (p.hearts <= 0) {
      p.alive = false; p.deadT = this.tl; p.score = Math.floor(p.dist / S.distPer) + p.bonus; this.events.push({ e: 'out', pid: p.id, n: p.score });
      const left = this.ps.filter(q => q.alive); if (left.length === 1 && this.ps.length > 1) this.events.push({ e: 'last', pid: left[0].id });
    }
  }
  _end() { if (this.stage === 'final') return; for (const p of this.ps) { p.best = Math.max(p.best, p.combo); if (p.alive) p.deadT = this.tl; p.score = Math.floor(p.dist / SLED.distPer) + p.bonus; } this.stage = 'final'; this._dirty = true; this.events.push({ e: 'end' }); }
  // best first: score, then distance, then hearts left
  ranking() {
    return this.ps.slice().sort((a, b) => (b.score - a.score) || (b.dist - a.dist) || (b.hearts - a.hearts))
      .map(p => ({ id: p.id, key: p.score * 1000 + Math.min(999, Math.floor(p.dist / 100)) }));
  }
  // Coarse summary (changes about once a second or on crashes) so the room does not re-sync 60 times a second.
  summary() {
    if (this._dirty || !this._pub) {
      this._dirty = false;
      this._pub = { stage: this.stage, clock: Math.ceil(this.clock), time: this.timeLimit,
        score: Object.fromEntries(this.ps.map(p => [p.id, p.score])), hearts: Object.fromEntries(this.ps.map(p => [p.id, p.hearts])),
        alive: Object.fromEntries(this.ps.map(p => [p.id, p.alive])), dist: Object.fromEntries(this.ps.map(p => [p.id, Math.floor(p.dist / SLED.distPer)])),
        best: Math.max(0, ...this.ps.map(p => p.score)) };
    }
    return this._pub;
  }
  snap() {
    return { D: Math.round(this.D), s: Math.round(this.speed), tl: Math.round(this.tl * 100) / 100,
      p: this.ps.map(p => [Math.round(p.x * 10) / 10, Math.round(p.dy), (p.alive ? 1 : 0) | (p.air > 0 ? 2 : 0) | (p.inv > 0 ? 4 : 0) | (p.boost > 0 ? 8 : 0) | (p.stun > 0 ? 16 : 0),
        p.score, p.hearts, this.mult(p), Math.round(p.air * 100), Math.round(p.vx), p.ack || 0]) };
  }
}

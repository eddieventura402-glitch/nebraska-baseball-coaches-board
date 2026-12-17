// Balloon Pump: pump your balloon to grow its points, BANK before it pops. Every balloon has its own secret pop point.
// Original game for GAME NIGHT. Pure simulation on the host. Formats: FFA, 1v1, teams (team = average, like every team game).
export const BP = {
  countdown: 3, rounds: { short: 3, normal: 5, long: 7 }, roundTime: 18, reveal: 4, maxRate: 8, perPump: 10,
  popMin: 5, popMean: 15, popMax: 60, // pop point = popMin + exponential(popMean): usually 10-25, now and then a monster
};
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class BalloonSim {
  constructor({ players, mode, length = 'normal', seed }) {
    this.mode = mode === 'teams' ? 'teams' : 'ffa'; this.r = rng(seed ?? Math.floor(Math.random() * 1e9));
    this.ps = players.map(p => ({ id: p.id, team: p.team || null, score: 0, size: 0, pop: 0, st: 'pump', bucket: BP.maxRate, banks: 0, pops: 0, best: 0, close: 0 }));
    this.players = this.ps.map(p => p.id); this.total = BP.rounds[length] || BP.rounds.normal;
    this.stage = 'countdown'; this.ph = 'countdown'; this.clock = BP.countdown; this.round = 0; this.events = []; this.snapEvery = 1 / 12; this.conn = {}; this.last = null;
  }
  layout() { return { rounds: this.total }; }
  setConnected(m) { this.conn = m || {}; }
  get golden() { return this.round === this.total && this.total > 1; } // last round counts double
  // m = { pump: 1 } or { bank: 1 }
  setInput(pid, m) {
    const p = this.ps.find(q => q.id === pid); if (!p || this.ph !== 'pump' || p.st !== 'pump' || !m) return;
    if (m.bank) { if (p.size > 0) this._bank(p); return; }
    if (!m.pump || p.bucket < 1) return; p.bucket -= 1; p.size++;
    if (p.size >= p.pop) { p.st = 'pop'; p.pops++; this.events.push({ e: 'pop', pid, at: p.size }); this._check(); }
  }
  _bank(p) {
    p.st = 'bank'; const pts = p.size * BP.perPump * (this.golden ? 2 : 1); p.score += pts; p.got = pts; p.banks++; if (p.size > p.best) p.best = p.size;
    if (p.pop - p.size <= 2) p.close++; this.events.push({ e: 'bank', pid: p.id, pts, size: p.size }); this._check();
  }
  _check() { if (this.ps.every(p => p.st !== 'pump' || this.conn[p.id] === false)) this._reveal(); }
  _round() {
    this.round++; this.ph = 'pump'; this.clock = BP.roundTime;
    for (const p of this.ps) { p.size = 0; p.got = 0; p.st = 'pump'; p.pop = Math.min(BP.popMax, BP.popMin + Math.max(1, Math.round(-Math.log(1 - this.r()) * BP.popMean))); }
    this.events.push({ e: 'round', r: this.round, golden: this.golden });
  }
  _reveal() {
    for (const p of this.ps) if (p.st === 'pump') { if (p.size > 0) this._bankQuiet(p); else p.st = 'none'; } // time's up: whatever you pumped is banked
    this.last = Object.fromEntries(this.ps.map(p => [p.id, { size: p.size, pop: p.pop, st: p.st, pts: p.st === 'bank' ? p.got : 0 }]));
    this.ph = 'reveal'; this.clock = BP.reveal; this.events.push({ e: 'reveal', r: this.round });
  }
  _bankQuiet(p) { p.st = 'bank'; const pts = p.size * BP.perPump * (this.golden ? 2 : 1); p.score += pts; p.got = pts; p.banks++; if (p.size > p.best) p.best = p.size; }
  step(dt) {
    if (this.stage === 'final') return; this.clock -= dt;
    for (const p of this.ps) p.bucket = Math.min(BP.maxRate, p.bucket + BP.maxRate * dt);
    if (this.ph === 'countdown') { if (this.clock <= 0) { this.stage = 'live'; this._round(); } return; }
    if (this.ph === 'pump') { if (this.clock <= 0) this._reveal(); return; }
    if (this.ph === 'reveal' && this.clock <= 0) { if (this.round >= this.total) { this.stage = 'final'; this.events.push({ e: 'end' }); } else this._round(); }
  }
  ranking() { return this.ps.slice().sort((a, b) => (b.score - a.score) || (b.best - a.best)).map(p => ({ id: p.id, key: p.score })); }
  summary() {
    const final = this.stage === 'final'; const big = this.ps.slice().sort((a, b) => b.best - a.best)[0];
    return { stage: this.stage, ph: this.ph, round: this.round, rounds: this.total, golden: this.golden, clock: Math.max(0, Math.ceil(this.clock)),
      score: Object.fromEntries(this.ps.map(p => [p.id, p.score])), last: this.ph === 'reveal' ? this.last : null,
      teamScore: this.mode === 'teams' ? { red: this.ps.filter(p => p.team === 'red').reduce((a, p) => a + p.score, 0), blue: this.ps.filter(p => p.team === 'blue').reduce((a, p) => a + p.score, 0) } : null,
      detail: final ? Object.fromEntries(this.ps.map(p => [p.id, p.score + ' pts · ' + p.banks + ' banked · ' + p.pops + ' popped'])) : null,
      sub: final ? this.total + ' balloons' + (big?.best ? ' · biggest bank: ' + big.best + ' pumps' : '') : null, again: 'Pump again' };
  }
  // size and state of every balloon; pop points stay secret until the reveal
  snap() { return { ph: this.ph, r: this.round, n: this.total, g: this.golden ? 1 : 0, c: Math.max(0, Math.ceil(this.clock)), b: Object.fromEntries(this.ps.map(p => [p.id, [p.size, p.st === 'pump' ? 0 : p.st === 'bank' ? 1 : p.st === 'pop' ? 2 : 3]])) }; }
  addNightStats(st) {
    const s = st.balloon ||= { best: null, pops: {}, close: {} };
    for (const p of this.ps) { s.pops[p.id] = (s.pops[p.id] || 0) + p.pops; s.close[p.id] = (s.close[p.id] || 0) + p.close; if (p.best && (!s.best || p.best > s.best.n)) s.best = { pid: p.id, n: p.best }; }
  }
}
export function balloonResults(stats, players, pub, top) {
  const s = stats.balloon, hl = [], awards = []; if (!s) return { hl, awards };
  if (s.best && players[s.best.pid]) { hl.push({ key: 'balloon', game: 'balloon', title: 'BIGGEST BALLOON', value: s.best.n + ' pumps', who: players[s.best.pid].name, detail: 'Balloon Pump · banked' });
    awards.push({ key: 'nerve', game: 'balloon', title: 'Nerves of Steel', who: pub(players[s.best.pid]), detail: s.best.n + '-pump balloon banked' }); }
  const c = top(s.close); if (c && c.v > 0 && players[c.id]) awards.push({ key: 'close', game: 'balloon', title: 'Close Shave', who: pub(players[c.id]), detail: c.v + ' banked right before the pop' });
  const p = top(s.pops); if (p && p.v >= 2 && players[p.id]) awards.push({ key: 'streak', game: 'balloon', title: 'Pop Star', who: pub(players[p.id]), detail: p.v + ' balloons popped' });
  return { hl, awards };
}

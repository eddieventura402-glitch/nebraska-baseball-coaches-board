// Quick Draw Duel: wait for DRAW!, then tap your phone faster than everyone else. Tap too soon (or on a fake-out word) and you foul.
// Original game for GAME NIGHT. Pure simulation, runs on the host. Works for FFA, 1v1 and teams (team score = sum of its players).
// Fairness: each phone times its own reaction from the moment IT showed DRAW!, so a slow Wi-Fi connection never costs you.
// The host checks every reported time against its own clock (a phone can't report taking longer than the host saw).
export const QD = {
  countdown: 3, rounds: { short: 3, normal: 5, long: 7 },
  waitMin: 1.8, waitMax: 4.8, window: 3, reveal: 3.2, fakeChance: 0.45, fakeShow: 0.9,
  pts: [100, 75, 60, 50, 45, 40, 35, 30], foul: -25, minMs: 120,
  fakes: ['DRUM!', 'DRIP!', 'DRAGON!', 'DRESS!', 'DROP!', 'DRAIN!', 'DREAM!', 'DRILL!', 'DRY!', 'DRIVE!'],
};
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class QuickDrawSim {
  constructor({ players, mode, length = 'normal', seed }) {
    this.mode = mode === 'teams' ? 'teams' : 'ffa'; this.r = rng(seed ?? Math.floor(Math.random() * 1e9));
    this.ps = players.map(p => ({ id: p.id, team: p.team || null, score: 0, wins: 0, fouls: 0, best: null, times: [] }));
    this.players = this.ps.map(p => p.id); this.total = QD.rounds[length] || QD.rounds.normal;
    this.stage = 'countdown'; this.ph = 'countdown'; this.clock = QD.countdown; this.round = 0; this.t = 0; this.events = []; this.snapEvery = 1 / 8;
    this.conn = {}; this.tap = {}; this.cue = 0; this.last = null; this.hostT = 0;
  }
  layout() { return { rounds: this.total }; }
  setConnected(m) { this.conn = m || {}; }
  _p(id) { return this.ps.find(p => p.id === id); }
  _active() { return this.ps.filter(p => this.conn[p.id] !== false); }
  // m = { tap: round, ms?: reaction measured on the phone, early?: 1 }
  setInput(pid, m) {
    const p = this._p(pid); if (!p || !m || m.tap !== this.round || this.tap[pid] !== undefined) return;
    if (this.ph === 'steady' || ((this.ph === 'draw') && m.early)) { this.tap[pid] = -1; p.fouls++; this.events.push({ e: 'foul', pid, fake: !!this.cue }); return this._allIn(); }
    if (this.ph !== 'draw') return;
    let ms = Math.round(Number(m.ms)); const seen = (this.t - this.drawAt) * 1000 + 60; // the phone saw DRAW! after the host sent it
    if (!isFinite(ms) || ms > seen) ms = Math.round(seen);
    this.tap[pid] = Math.max(QD.minMs, ms); this.events.push({ e: 'tap', pid, ms: this.tap[pid] }); this._allIn();
  }
  _allIn() { if (this.ph === 'draw' && this._active().every(p => this.tap[p.id] !== undefined)) this._score(); }
  _steady() {
    this.round++; this.ph = 'steady'; this.tap = {}; this.cue = 0; this.last = null;
    this.clock = QD.waitMin + this.r() * (QD.waitMax - QD.waitMin);
    this.fakeAt = this.round > 1 && this.r() < QD.fakeChance ? this.clock * (0.3 + this.r() * 0.35) : -1; // fake-outs from round 2
    this.events.push({ e: 'steady', r: this.round });
  }
  _score() {
    const ok = this.ps.filter(p => this.tap[p.id] > 0).sort((a, b) => this.tap[a.id] - this.tap[b.id]);
    const res = {}; let place = 0;
    ok.forEach((p, i) => { if (i === 0 || this.tap[p.id] !== this.tap[ok[i - 1].id]) place = i; const pts = QD.pts[Math.min(place, QD.pts.length - 1)];
      p.score += pts; p.times.push(this.tap[p.id]); if (place === 0) p.wins++; if (p.best == null || this.tap[p.id] < p.best) p.best = this.tap[p.id]; res[p.id] = { ms: this.tap[p.id], pts, place: place + 1 }; });
    for (const p of this.ps) if (this.tap[p.id] === -1) { p.score = Math.max(0, p.score + QD.foul); res[p.id] = { foul: 1, pts: QD.foul }; } else if (!res[p.id]) res[p.id] = { miss: 1, pts: 0 };
    this.last = res; this.ph = 'reveal'; this.clock = QD.reveal; this.cue = 0;
    this.events.push({ e: 'round', r: this.round, win: ok[0]?.id || null, ms: ok[0] ? this.tap[ok[0].id] : null });
  }
  step(dt) {
    if (this.stage === 'final') return; this.t += dt; this.clock -= dt;
    if (this.ph === 'countdown') { if (this.clock <= 0) { this.stage = 'live'; this.events.push({ e: 'go' }); this._steady(); } return; }
    if (this.ph === 'steady') {
      if (this.fakeAt > 0 && this.clock <= this.fakeAt) { this.fakeAt = -1; this.cue = QD.fakes[Math.floor(this.r() * QD.fakes.length)]; this.cueT = QD.fakeShow; this.events.push({ e: 'fake', w: this.cue }); }
      if (this.cue) { this.cueT -= dt; if (this.cueT <= 0) this.cue = 0; }
      if (this.clock <= 0) { if (this._active().every(p => this.tap[p.id] === -1)) return this._score(); this.ph = 'draw'; this.cue = 0; this.drawAt = this.t; this.clock = QD.window; this.events.push({ e: 'draw', r: this.round }); }
      return;
    }
    if (this.ph === 'draw') { if (this.clock <= 0) this._score(); return; }
    if (this.ph === 'reveal' && this.clock <= 0) { if (this.round >= this.total) { this.stage = 'final'; this.clock = 0; this.events.push({ e: 'end' }); } else this._steady(); }
  }
  ranking() { return this.ps.slice().sort((a, b) => (b.score - a.score) || (b.wins - a.wins) || ((a.best ?? 9e9) - (b.best ?? 9e9))).map(p => ({ id: p.id, key: p.score })); }
  summary() {
    const final = this.stage === 'final';
    return { stage: this.stage, ph: this.ph, round: this.round, rounds: this.total, clock: Math.max(0, Math.ceil(this.clock)), score: Object.fromEntries(this.ps.map(p => [p.id, p.score])),
      last: this.last, wins: Object.fromEntries(this.ps.map(p => [p.id, p.wins])),
      teamScore: this.mode === 'teams' ? { red: this.ps.filter(p => p.team === 'red').reduce((a, p) => a + p.score, 0), blue: this.ps.filter(p => p.team === 'blue').reduce((a, p) => a + p.score, 0) } : null,
      detail: final ? Object.fromEntries(this.ps.map(p => [p.id, p.score + ' pts · ' + (p.best ? 'best ' + p.best + ' ms' : 'no clean draws') + (p.wins ? ' · ' + p.wins + (p.wins === 1 ? ' win' : ' wins') : '')])) : null,
      sub: final ? (() => { const b = this.ps.filter(p => p.best).sort((a, c) => a.best - c.best)[0]; return this.total + ' draws' + (b ? ' · fastest hands: ' + b.best + ' ms' : ''); })() : null, again: 'Draw again' };
  }
  // small snapshot: phase, round, fake word, who has tapped (true) / fouled (-1)
  snap() { return { ph: this.ph, r: this.round, n: this.total, cue: this.cue || 0, c: Math.max(0, Math.round(this.clock * 10) / 10), in: Object.fromEntries(Object.entries(this.tap).map(([k, v]) => [k, v < 0 ? -1 : 1])) }; }
  addNightStats(st) {
    const s = st.quickdraw ||= { wins: {}, fouls: {}, best: null };
    for (const p of this.ps) { s.wins[p.id] = (s.wins[p.id] || 0) + p.wins; s.fouls[p.id] = (s.fouls[p.id] || 0) + p.fouls; if (p.best && (!s.best || p.best < s.best.n)) s.best = { pid: p.id, n: p.best }; }
  }
}
export function quickdrawResults(stats, players, pub, top) {
  const s = stats.quickdraw, hl = [], awards = []; if (!s) return { hl, awards };
  if (s.best && players[s.best.pid]) { hl.push({ key: 'fastest', game: 'quickdraw', title: 'FASTEST DRAW', value: s.best.n + ' ms', who: players[s.best.pid].name, detail: 'Quick Draw Duel · one tap' });
    awards.push({ key: 'fastest', game: 'quickdraw', title: 'Fastest Hands', who: pub(players[s.best.pid]), detail: s.best.n + ' ms reaction' }); }
  const w = top(s.wins); if (w) awards.push({ key: 'sniper', game: 'quickdraw', title: 'Top Gun', who: pub(players[w.id]), detail: w.v + (w.v === 1 ? ' draw won' : ' draws won') });
  const f = top(s.fouls); if (f && f.v >= 2) awards.push({ key: 'streak', game: 'quickdraw', title: 'Jumpy Jumper', who: pub(players[f.id]), detail: f.v + ' early taps' });
  return { hl, awards };
}

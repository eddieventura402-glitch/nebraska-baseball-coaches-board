// Rope Rumble: Red vs Blue tug-of-war. Tap as fast as you can to pull; tap during HEAVE! for 2.5x pull.
// Original game for GAME NIGHT. Pure simulation on the host. Formats: 1v1 and teams of any size (3v2 is fair: pull is per-player average).
export const RR = {
  countdown: 3, pulls: { short: 1, normal: 3, long: 5 }, pullTime: 30, brk: 3.5,
  k: 0.04, heaveMul: 2.5, heaveLen: 0.9, heaveGap: [4, 7], maxRate: 14, // taps per second a phone may count
};
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class RopeSim {
  constructor({ players, mode, length = 'normal', seed }) {
    this.mode = mode === 'teams' ? 'teams' : '1v1'; this.r = rng(seed ?? Math.floor(Math.random() * 1e9));
    this.ps = players.map((p, i) => ({ id: p.id, side: this.mode === 'teams' ? (p.team === 'blue' ? 'blue' : 'red') : (i % 2 ? 'blue' : 'red'), taps: 0, heave: 0, bucket: RR.maxRate, roundTaps: 0 }));
    this.players = this.ps.map(p => p.id); this.total = RR.pulls[length] || RR.pulls.normal; this.need = Math.floor(this.total / 2) + 1;
    this.stage = 'countdown'; this.ph = 'countdown'; this.clock = RR.countdown; this.round = 0; this.x = 0; this.v = 0;
    this.wins = { red: 0, blue: 0 }; this.events = []; this.snapEvery = 1 / 15; this.conn = {}; this.heaveT = 0; this.heaveIn = 5; this.lastWin = null;
  }
  layout() { return { pulls: this.total, sides: Object.fromEntries(this.ps.map(p => [p.id, p.side])) }; }
  setConnected(m) { this.conn = m || {}; }
  _size(side) { return Math.max(1, this.ps.filter(p => p.side === side && this.conn[p.id] !== false).length); }
  // m = { n: taps since the last message }
  setInput(pid, m) {
    const p = this.ps.find(q => q.id === pid); if (!p || this.ph !== 'pull' || !m) return;
    const n = Math.min(Math.max(0, Math.floor(Number(m.n) || 0)), Math.floor(p.bucket)); if (!n) return; p.bucket -= n;
    const mul = this.heaveT > 0 ? RR.heaveMul : 1; p.taps += n; p.roundTaps += n; if (mul > 1) p.heave += n;
    const dir = p.side === 'red' ? -1 : 1; this.v += dir * n * mul * RR.k / this._size(p.side) * 60; // impulse, eased in over a few frames
  }
  _pull() { this.round++; this.ph = 'pull'; this.x = 0; this.v = 0; this.clock = RR.pullTime; this.heaveT = 0; this.heaveIn = RR.heaveGap[0] * 0.6 + this.r() * 2; for (const p of this.ps) p.roundTaps = 0; this.events.push({ e: 'pull', r: this.round }); }
  _endPull(win) {
    this.ph = 'break'; this.clock = RR.brk; this.heaveT = 0; this.lastWin = win; if (win) this.wins[win]++;
    this.events.push({ e: 'won', side: win, r: this.round });
    if (this.wins.red >= this.need || this.wins.blue >= this.need || this.round >= this.total) this.done = true;
  }
  step(dt) {
    if (this.stage === 'final') return; this.clock -= dt;
    for (const p of this.ps) p.bucket = Math.min(RR.maxRate, p.bucket + RR.maxRate * dt);
    if (this.ph === 'countdown') { if (this.clock <= 0) { this.stage = 'live'; this._pull(); } return; }
    if (this.ph === 'break') { if (this.clock <= 0) { if (this.done) { this.stage = 'final'; this.events.push({ e: 'end' }); } else this._pull(); } return; }
    // pull: apply eased impulse, a little drag back to the middle so a stalled team isn't doomed
    const take = this.v * Math.min(1, dt * 6); this.x += take / 60; this.v -= take; this.x -= this.x * 0.02 * dt;
    if (this.heaveT > 0) { this.heaveT -= dt; if (this.heaveT <= 0) this.heaveIn = RR.heaveGap[0] + this.r() * (RR.heaveGap[1] - RR.heaveGap[0]); }
    else if ((this.heaveIn -= dt) <= 0) { this.heaveT = RR.heaveLen; this.events.push({ e: 'heave' }); }
    if (this.x <= -1) return this._endPull('red'); if (this.x >= 1) return this._endPull('blue');
    if (this.clock <= 0) this._endPull(Math.abs(this.x) < 0.02 ? null : this.x < 0 ? 'red' : 'blue');
  }
  ranking() { const key = (p) => this.wins[p.side]; return this.ps.slice().sort((a, b) => (key(b) - key(a)) || (b.taps - a.taps)).map(p => ({ id: p.id, key: key(p) })); }
  summary() {
    const final = this.stage === 'final'; const top = this.ps.slice().sort((a, b) => b.taps - a.taps)[0];
    return { stage: this.stage, ph: this.ph, round: this.round, rounds: this.total, need: this.need, clock: Math.max(0, Math.ceil(this.clock)), wins: { ...this.wins }, lastWin: this.lastWin,
      sides: Object.fromEntries(this.ps.map(p => [p.id, p.side])), taps: Object.fromEntries(this.ps.map(p => [p.id, p.taps])),
      sideScore: { ...this.wins }, teamScore: { red: this.wins.red, blue: this.wins.blue },
      detail: final ? Object.fromEntries(this.ps.map(p => [p.id, p.taps + ' pulls' + (p.heave ? ' · ' + p.heave + ' on HEAVE!' : '')])) : null,
      sub: final ? (this.wins.red === this.wins.blue ? 'Dead even, ' : (this.wins.red > this.wins.blue ? 'Red' : 'Blue') + ' wins the rope ') + this.wins.red + '-' + this.wins.blue + (top ? ' · most pulls: ' + top.taps : '') : null, again: 'Rematch' };
  }
  snap() { return { ph: this.ph, r: this.round, x: Math.round(this.x * 1000) / 1000, c: Math.max(0, Math.ceil(this.clock)), hv: this.heaveT > 0 ? 1 : 0, w: [this.wins.red, this.wins.blue], t: Object.fromEntries(this.ps.map(p => [p.id, p.roundTaps])) }; }
  addNightStats(st) {
    const s = st.rope ||= { taps: {}, heave: {} };
    for (const p of this.ps) { s.taps[p.id] = (s.taps[p.id] || 0) + p.taps; s.heave[p.id] = (s.heave[p.id] || 0) + p.heave; }
  }
}
export function ropeResults(stats, players, pub, top) {
  const s = stats.rope, hl = [], awards = []; if (!s) return { hl, awards };
  const t = top(s.taps); if (t && t.v > 0 && players[t.id]) { awards.push({ key: 'streak', game: 'rope', title: 'Iron Grip', who: pub(players[t.id]), detail: t.v + ' rope pulls' });
    hl.push({ key: 'rope', game: 'rope', title: 'MOST PULLS', value: String(t.v), who: players[t.id].name, detail: 'Rope Rumble' }); }
  const h = top(s.heave); if (h && h.v >= 5 && players[h.id]) awards.push({ key: 'sniper', game: 'rope', title: 'Heave Hero', who: pub(players[h.id]), detail: h.v + ' pulls on HEAVE!' });
  return { hl, awards };
}

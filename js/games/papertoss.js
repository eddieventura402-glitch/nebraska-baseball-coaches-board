// Paper Toss: flick your phone to toss a crumpled paper ball into the trash can. A desk fan blows wind that changes every round,
// and the can gets farther away. Swish (clean in) scores extra, a rim shot can rattle in or out.
// Original game for GAME NIGHT. Pure simulation on the host. Formats: FFA, 1v1, teams (team = average, like every team game).
// Each throw's whole flight is worked out the moment it's thrown, and the TV and phones replay it from the launch numbers,
// so the ball flies smoothly everywhere without streaming positions.
export const PT = {
  countdown: 3, rounds: { short: 3, normal: 5, long: 7 }, throws: 3, roundTime: 22, reveal: 3,
  g: 9.8, h0: 1.15, rimH: 0.78, rIn: 0.34, rSwish: 0.14, rRim: 0.46, maxAim: 0.5, // aim = flick angle in radians (about +-29 degrees)
  dist: [5, 6, 7, 8, 9, 9.6, 10.2], wind: [0, 0.6, 0.9, 1.2, 1.4, 1.6, 1.8],
  pts: { in: 100, swish: 150, rim: 75, streak: 25 }, goldMul: 2, fireAt: 3,
  move: { amp: 0.75, speed: 1.15 }, // later rounds: the can slides side to side (sin wave)
  powSpread: 4.2, // metres the ball lands long/short per unit of power off the sweet spot (sweet zone about +-0.08)
};
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Flight of one toss, like the classic: the flick sets the DIRECTION (aim, radians), the arc always carries the ball to the can's
// distance, and the fan's wind pushes it sideways on the way. Shared with the screens for replay.
export const flightTime = (d) => 0.85 + d * 0.07;
export function launch(aim, d) {
  const yaw = Math.max(-PT.maxAim, Math.min(PT.maxAim, aim)); const t = flightTime(d);
  return { vx: Math.tan(yaw) * d / t, vy: (PT.rimH - PT.h0 + 0.5 * PT.g * t * t) / t, vz: d / t };
}
// Flick power (0..1) that lands right at a can this far away: farther cans need a harder flick.
export const powNeeded = (z) => Math.max(0.2, Math.min(0.85, 0.3 + 0.5 * (z - 5) / 5.2));
export const canXAt = (can, t) => can.x + (can.amp ? can.amp * Math.sin(can.speed * t) : 0); // t = seconds since the round started
export function posAt(th, t) { return { x: th.vx * t + 0.5 * th.ax * t * t, y: PT.h0 + th.vy * t - 0.5 * PT.g * t * t, z: th.vz * t }; }
const timeToY = (vy, y) => { const d = vy * vy + 2 * PT.g * (PT.h0 - y); return d < 0 ? null : (vy + Math.sqrt(d)) / PT.g; };

export class PaperTossSim {
  constructor({ players, mode, length = 'normal', seed }) {
    this.mode = mode === 'teams' ? 'teams' : 'ffa'; this.r = rng(seed ?? Math.floor(Math.random() * 1e9));
    this.ps = players.map(p => ({ id: p.id, team: p.team || null, score: 0, left: 0, makes: 0, swish: 0, tries: 0, streak: 0, best: 0, far: 0, busy: 0 }));
    this.players = this.ps.map(p => p.id); this.total = PT.rounds[length] || PT.rounds.normal;
    this.stage = 'countdown'; this.ph = 'countdown'; this.clock = PT.countdown; this.round = 0; this.t = 0; this.events = []; this.snapEvery = 1 / 6;
    this.conn = {}; this.pending = []; this.can = { x: 0, z: PT.dist[0] }; this.wind = 0; this.n = 0; this.roundT0 = 0;
  }
  layout() { return { rounds: this.total, throws: PT.throws }; }
  setConnected(m) { this.conn = m || {}; }
  // m = { aim: flick angle in radians (0 = straight, negative = left), pow: flick strength 0..1 }
  setInput(pid, m) {
    const p = this.ps.find(q => q.id === pid); if (!p || this.ph !== 'toss' || !m || p.left <= 0 || p.busy > this.t) return;
    const aim = Number(m.aim); if (!isFinite(aim)) return;
    const need = powNeeded(this.can.z); const pw = m.pow == null || !isFinite(Number(m.pow)) ? need : Math.max(0, Math.min(1, Number(m.pow)));
    const zLand = Math.max(1.2, Math.min(14, this.can.z + (pw - need) * PT.powSpread)); // too soft lands short, too hard goes long
    const gold = p.left === 1, fire = p.streak >= PT.fireAt;
    const th = { ...launch(aim, zLand), ax: this.wind }; p.left--; p.tries++;
    const t1 = timeToY(th.vy, PT.rimH); const at = posAt(th, t1); const cx = canXAt(this.can, this.t - this.roundT0 + t1); const r = Math.hypot(at.x - cx, at.z - this.can.z);
    let res = 'miss', tEnd;
    if (r < PT.rSwish) res = 'swish'; else if (r < PT.rIn) res = 'in'; else if (r < PT.rRim) res = this.r() < 0.45 ? 'rimin' : 'rimout';
    if (res === 'miss') tEnd = timeToY(th.vy, 0.06); else tEnd = t1 + (res === 'rimout' ? 0.55 : 0.35);
    const id = ++this.n; p.busy = this.t + Math.min(tEnd, 1.2); // one ball in the air at a time per player (a quick re-throw is fine)
    this.pending.push({ id, pid, res, at: this.t + tEnd, r, gold });
    this.events.push({ e: 'toss', id, pid, th: [+th.vx.toFixed(3), +th.vy.toFixed(3), +th.vz.toFixed(3), +th.ax.toFixed(3)], t1: +t1.toFixed(3), tEnd: +tEnd.toFixed(3), res, can: [+cx.toFixed(3), this.can.z], gold, fire, pw: +(pw - need).toFixed(2) });
  }
  _score(q) {
    const p = this.ps.find(x => x.id === q.pid); if (!p) return; const made = q.res !== 'miss' && q.res !== 'rimout';
    let pts = 0;
    if (made) { pts = q.res === 'swish' ? PT.pts.swish : q.res === 'rimin' ? PT.pts.rim : PT.pts.in; pts += p.streak * PT.pts.streak; if (q.gold) pts *= PT.goldMul; p.streak++; p.makes++; if (q.res === 'swish') p.swish++;
      if (this.can.z > p.far) p.far = this.can.z; if (p.streak > p.best) p.best = p.streak; }
    else p.streak = 0;
    p.score += pts; this.events.push({ e: 'land', id: q.id, pid: q.pid, res: q.res, pts, streak: made ? p.streak : 0, gold: !!q.gold });
  }
  _round() {
    this.round++; this.ph = 'toss'; this.clock = PT.roundTime; const i = Math.min(this.round - 1, PT.dist.length - 1);
    const spread = this.round > 2 ? 0.9 : this.round > 1 ? 0.5 : 0;
    this.can = { x: +((this.r() * 2 - 1) * spread).toFixed(2), z: PT.dist[Math.min(Math.round((this.round - 1) * (PT.dist.length - 1) / Math.max(1, this.total - 1)), PT.dist.length - 1)] };
    if (this.total > 1 && this.round > Math.ceil(this.total * 0.6)) { this.can.amp = PT.move.amp; this.can.speed = +(PT.move.speed * (0.85 + this.r() * 0.3)).toFixed(2); this.can.x = 0; }
    this.roundT0 = this.t;
    const w = PT.wind[i] * (0.6 + this.r() * 0.4); this.wind = +((this.r() < 0.5 ? -1 : 1) * w).toFixed(2);
    for (const p of this.ps) { p.left = PT.throws; p.busy = 0; }
    this.events.push({ e: 'round', r: this.round, can: [this.can.x, this.can.z, this.can.amp || 0, this.can.speed || 0], wind: this.wind });
  }
  step(dt) {
    if (this.stage === 'final') return; this.t += dt; this.clock -= dt;
    for (let i = this.pending.length - 1; i >= 0; i--) if (this.pending[i].at <= this.t) { this._score(this.pending[i]); this.pending.splice(i, 1); }
    if (this.ph === 'countdown') { if (this.clock <= 0) { this.stage = 'live'; this._round(); } return; }
    if (this.ph === 'toss') {
      const done = this.ps.every(p => p.left <= 0 || this.conn[p.id] === false);
      if ((done && !this.pending.length) || this.clock <= 0) { if (this.pending.length) return; this.ph = 'reveal'; this.clock = PT.reveal; this.events.push({ e: 'rdone', r: this.round }); }
      return;
    }
    if (this.ph === 'reveal' && this.clock <= 0) { if (this.round >= this.total) { this.stage = 'final'; this.events.push({ e: 'end' }); } else this._round(); }
  }
  ranking() { return this.ps.slice().sort((a, b) => (b.score - a.score) || (b.makes - a.makes)).map(p => ({ id: p.id, key: p.score })); }
  summary() {
    const final = this.stage === 'final'; const best = this.ps.slice().sort((a, b) => b.makes - a.makes)[0];
    return { stage: this.stage, ph: this.ph, round: this.round, rounds: this.total, clock: Math.max(0, Math.ceil(this.clock)), wind: this.wind, can: [this.can.x, this.can.z, this.can.amp || 0, this.can.speed || 0], rt: +(this.t - this.roundT0).toFixed(2),
      score: Object.fromEntries(this.ps.map(p => [p.id, p.score])), made: Object.fromEntries(this.ps.map(p => [p.id, p.makes])),
      teamScore: this.mode === 'teams' ? { red: this.ps.filter(p => p.team === 'red').reduce((a, p) => a + p.score, 0), blue: this.ps.filter(p => p.team === 'blue').reduce((a, p) => a + p.score, 0) } : null,
      detail: final ? Object.fromEntries(this.ps.map(p => [p.id, p.makes + ' of ' + p.tries + ' in' + (p.swish ? ' · ' + p.swish + ' swish' + (p.swish === 1 ? '' : 'es') : '')])) : null,
      sub: final ? this.total * PT.throws + ' tosses each' + (best?.makes ? ' · most buckets: ' + best.makes : '') : null, again: 'Toss again' };
  }
  snap() { return { ph: this.ph, r: this.round, c: Math.max(0, Math.ceil(this.clock)), w: this.wind, can: [this.can.x, this.can.z, this.can.amp || 0, this.can.speed || 0], rt: +(this.t - this.roundT0).toFixed(2), st: Object.fromEntries(this.ps.map(p => [p.id, p.streak])), l: Object.fromEntries(this.ps.map(p => [p.id, p.left])) }; }
  addNightStats(st) {
    const s = st.papertoss ||= { makes: {}, swish: {}, streak: null };
    for (const p of this.ps) { s.makes[p.id] = (s.makes[p.id] || 0) + p.makes; s.swish[p.id] = (s.swish[p.id] || 0) + p.swish; if (p.best >= 2 && (!s.streak || p.best > s.streak.n)) s.streak = { pid: p.id, n: p.best }; }
  }
}
export function papertossResults(stats, players, pub, top) {
  const s = stats.papertoss, hl = [], awards = []; if (!s) return { hl, awards };
  const m = top(s.makes); if (m && m.v > 0 && players[m.id]) awards.push({ key: 'sniper', game: 'papertoss', title: 'Office Sniper', who: pub(players[m.id]), detail: m.v + ' paper balls in the can' });
  const w = top(s.swish); if (w && w.v > 0 && players[w.id]) awards.push({ key: 'swish', game: 'papertoss', title: 'Swish King', who: pub(players[w.id]), detail: w.v + (w.v === 1 ? ' swish' : ' swishes') });
  if (s.streak && players[s.streak.pid]) hl.push({ key: 'toss', game: 'papertoss', title: 'HOT HAND', value: s.streak.n + ' in a row', who: players[s.streak.pid].name, detail: 'Paper Toss' });
  return { hl, awards };
}

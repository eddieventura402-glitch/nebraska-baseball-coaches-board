// Doodle Dash: one player draws a secret word, the others race to guess it. Pure simulation, runs on the host.
// FFA: everyone else guesses; first right answers score most, the drawer scores for every right guess.
// Teams (Red vs Blue): teams take turns drawing and only the drawer's teammates guess; points go to the team.
// Drawing travels as small batched point packets (phone -> host) and an ops log (host -> TV/phones in the rt snapshots).
import { DOODLE_WORDS, wordPool, guessMatches, guessClose } from './wordlists.js';
import { shuffle, turnOrder, wordRanking } from './wordcommon.js';
export const DOODLE = {
  W: 800, H: 1000, /* tall 4:5 board: fills a phone screen */ introTime: 3, pickTime: 15, revealTime: 6, times: [60, 80, 100], defTime: 80,
  colors: ['#ffffff', '#ffd23f', '#ff8a1f', '#ff3b5c', '#ff7ad9', '#a855f7', '#2f8bff', '#55e6ff', '#3ee36e', 'erase'],
  widths: [7, 15, 30], maxPoints: 30000, maxGuess: 32, guessGap: 0.35, awayDrop: 6, hints: [0.5, 0.75],
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class DoodleSim {
  constructor({ players, mode, level = 'medium', time = DOODLE.defTime, rounds = 1 }) {
    this.mode = mode === 'teams' ? 'teams' : 'ffa'; this.players = players.map(p => p.id);
    this.teamOf = Object.fromEntries(players.map(p => [p.id, this.mode === 'teams' ? p.team : null]));
    this.time = DOODLE.times.includes(time) ? time : DOODLE.defTime;
    this.order = turnOrder(players, this.mode, rounds);
    this.pool = shuffle(wordPool(DOODLE_WORDS, level)); this.pi = 0;
    this.score = {}; this.solves = {}; this.art = {}; for (const id of this.players) { this.score[id] = 0; this.solves[id] = 0; this.art[id] = 0; }
    this.teamScore = { red: 0, blue: 0 }; this.fastest = null; this.history = [];
    this.stage = 'intro'; this.clock = DOODLE.introTime; this.t = 0; this.turn = -1; this.events = []; this.snapEvery = 0.1; this.conn = {};
    this.drawer = null; this.word = null; this.choices = []; this.solved = {}; this.feed = []; this.close = {}; this.turnPts = {}; this.revealed = [];
    this._resetBoard();
  }
  layout() { return { W: DOODLE.W, H: DOODLE.H, colors: DOODLE.colors, widths: DOODLE.widths, time: this.time }; }
  setConnected(m) { this.conn = m || {}; }
  _on(id) { return this.conn[id] !== false; }
  _resetBoard() { this.strokes = []; this.log = []; this.points = 0; this.sent = 0; this.full = false; }
  eligible(id) { if (!id || id === this.drawer || !this.players.includes(id)) return false; return this.mode !== 'teams' || this.teamOf[id] === this.teamOf[this.drawer]; }
  _three() {
    const out = []; const cats = new Set(); let guard = 0;
    while (out.length < 3 && guard++ < 400) {
      if (this.pi >= this.pool.length) { this.pool = shuffle(this.pool); this.pi = 0; }
      const w = this.pool[this.pi++]; if (!w || out.some(x => x.w === w.w)) continue;
      if (cats.has(w.cat) && guard < 120) { this.pool.push(w); continue; } // keep it for later, try another category
      cats.add(w.cat); out.push(w);
    }
    return out;
  }
  _nextTurn() {
    for (;;) { this.turn++; if (this.turn >= this.order.length) return this._end(); if (this._on(this.order[this.turn])) break; this.history.push({ drawer: this.order[this.turn], word: null, skipped: true }); }
    this.drawer = this.order[this.turn]; this._resetBoard(); this.choices = this._three(); this.rerolled = false; this.word = null;
    this.solved = {}; this.nSolved = 0; this.feed = []; this.close = {}; this.lastGuess = {}; this.revealed = []; this.away = 0; this.turnPts = {}; this.why = null;
    this.stage = 'pick'; this.clock = DOODLE.pickTime; this.events.push({ e: 'turn', pid: this.drawer });
  }
  _pick(i) { if (this.stage !== 'pick') return; this.word = this.choices[clamp(i | 0, 0, this.choices.length - 1)]; this.stage = 'draw'; this.clock = this.time; this.events.push({ e: 'go', pid: this.drawer }); }
  mask() {
    if (!this.word) return ''; const w = this.word.w;
    return Array.from(w).map((ch, i) => /[a-z0-9]/i.test(ch) ? (this.stage === 'reveal' || this.revealed.includes(i) ? ch : '_') : ch).join('');
  }
  _hint() { const w = this.word.w; const hidden = Array.from(w).map((c, i) => /[a-z]/i.test(c) && !this.revealed.includes(i) ? i : -1).filter(i => i >= 0); if (hidden.length > 2) { this.revealed.push(hidden[Math.floor(Math.random() * hidden.length)]); this.events.push({ e: 'hint' }); } }
  step(dt) {
    if (this.stage === 'final') return; this.t += dt; this.clock -= dt;
    if (this.stage === 'intro') { if (this.clock <= 0) this._nextTurn(); return; }
    if (this.stage === 'pick' || this.stage === 'draw') { if (!this._on(this.drawer)) this.away += dt; else this.away = 0; if (this.away > DOODLE.awayDrop) return this._reveal('away'); }
    if (this.stage === 'pick') { if (this.clock <= 0) this._pick(0); return; }
    if (this.stage === 'draw') {
      const frac = 1 - this.clock / this.time; const letters = this.word.w.replace(/[^a-z]/gi, '').length;
      if (frac >= DOODLE.hints[0] && this.revealed.length < 1 && letters >= 4) this._hint();
      if (frac >= DOODLE.hints[1] && this.revealed.length < 2 && letters >= 6) this._hint();
      if (this.clock <= 0) this._reveal('time'); return;
    }
    if (this.stage === 'reveal' && this.clock <= 0) this._nextTurn();
  }
  _reveal(why) {
    if (this.stage === 'reveal' || this.stage === 'final') return;
    this.why = why; this.stage = 'reveal'; this.clock = DOODLE.revealTime;
    const solvers = Object.entries(this.solved).sort((a, b) => a[1] - b[1]).map(([id]) => id);
    if (this.word) this.art[this.drawer] += solvers.length;
    this.history.push({ drawer: this.drawer, word: this.word?.w || null, solvers });
    this.events.push({ e: 'reveal', why, n: solvers.length });
  }
  _end() { if (this.stage === 'final') return; this.stage = 'final'; this.events.push({ e: 'end' }); }
  _add(id, pts) { this.score[id] = (this.score[id] || 0) + pts; this.turnPts[id] = (this.turnPts[id] || 0) + pts; if (this.mode === 'teams' && this.teamOf[id]) this.teamScore[this.teamOf[id]] += pts; }
  _guess(pid, text) {
    if (this.stage !== 'draw' || !this.eligible(pid) || this.solved[pid] != null) return;
    const txt = String(text || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, DOODLE.maxGuess); if (!txt) return;
    if (this.t - (this.lastGuess[pid] ?? -9) < DOODLE.guessGap) return; this.lastGuess[pid] = this.t;
    if (guessMatches(txt, this.word.w)) {
      const n = this.nSolved++; this.solved[pid] = n; const left = Math.max(0, this.clock) / this.time;
      const pts = 50 + Math.round(150 * left / 5) * 5 + (n === 0 ? 50 : n === 1 ? 25 : 0);
      this._add(pid, pts); this._add(this.drawer, 50); this.solves[pid]++;
      const secs = this.time - Math.max(0, this.clock); if (!this.fastest || secs < this.fastest.s) this.fastest = { pid, s: Math.round(secs * 10) / 10, w: this.word.w };
      this.feed.push({ pid, ok: true, pts }); this.events.push({ e: 'solve', pid, pts, n });
      const left2 = this.players.filter(id => this.eligible(id) && this._on(id) && this.solved[id] == null);
      if (!left2.length) this._reveal('all');
    } else if (guessClose(txt, this.word.w)) { this.close[pid] = txt; this.feed.push({ pid, close: true }); this.events.push({ e: 'close', pid }); }
    else this.feed.push({ pid, text: txt });
    if (this.feed.length > 12) this.feed = this.feed.slice(-12);
  }
  _ink(pid, m) {
    if (pid !== this.drawer || this.stage !== 'draw') return;
    if (m.u) { if (this.strokes.length) { this.strokes.pop(); this.log.push(['u']); } return; }
    if (m.x) { if (this.strokes.length) { this.strokes = []; this.log.push(['x']); } return; }
    const d = m.d; if (!Array.isArray(d) || d.length < 5) return;
    const sid = d[0] | 0, ci = d[1] | 0, wi = d[2] | 0; if (ci < 0 || ci >= DOODLE.colors.length || wi < 0 || wi >= DOODLE.widths.length) return;
    const pts = []; for (let i = 3; i + 1 < d.length && pts.length < 800; i += 2) { const x = +d[i], y = +d[i + 1]; if (!isFinite(x) || !isFinite(y)) continue; pts.push(clamp(Math.round(x), 0, DOODLE.W), clamp(Math.round(y), 0, DOODLE.H)); }
    if (!pts.length || this.points + pts.length / 2 > DOODLE.maxPoints) return; this.points += pts.length / 2;
    let s = this.strokes[this.strokes.length - 1]; if (!s || s.sid !== sid) { s = { sid, ci, wi, p: [] }; this.strokes.push(s); }
    s.p.push(...pts); this.log.push(['s', sid, ci, wi, ...pts]);
  }
  setInput(pid, m) {
    if (!m || typeof m !== 'object') return;
    if (m.sync) { this.full = true; return; }
    if (pid === this.drawer && this.stage === 'pick') { if (m.pick != null) this._pick(+m.pick); else if (m.reroll && !this.rerolled) { this.rerolled = true; this.choices = this._three(); this.events.push({ e: 'reroll' }); } return; }
    if (typeof m.g === 'string') return this._guess(pid, m.g);
    this._ink(pid, m);
  }
  privateFor(pid) {
    if (pid === this.drawer) {
      if (this.stage === 'pick') return { role: 'drawer', choices: this.choices.map(c => ({ w: c.w, cat: c.cat })), reroll: !this.rerolled };
      return { role: 'drawer', word: this.word?.w || null };
    }
    const r = { role: this.eligible(pid) ? 'guesser' : 'watch' };
    if (this.word && (this.solved[pid] != null || r.role === 'watch')) r.word = this.word.w;
    if (this.close[pid]) r.close = this.close[pid];
    return r;
  }
  ranking() { return wordRanking(this); }
  addStats(st) {
    const d = st.doodle ||= { solves: {}, art: {}, fastest: null };
    for (const id of this.players) { d.solves[id] = (d.solves[id] || 0) + this.solves[id]; d.art[id] = (d.art[id] || 0) + this.art[id]; }
    if (this.fastest && (!d.fastest || this.fastest.s < d.fastest.s)) d.fastest = { ...this.fastest };
  }
  summary() {
    const shown = this.stage === 'draw' || this.stage === 'reveal';
    return { stage: this.stage, clock: Math.max(0, Math.ceil(this.clock)), turn: this.turn, turns: this.order.length, drawer: this.drawer, team: this.drawer ? this.teamOf[this.drawer] : null,
      mask: shown ? this.mask() : '', cat: shown && this.word ? this.word.cat : null, solved: { ...this.solved }, feed: this.feed.slice(), score: { ...this.score },
      teamScore: this.mode === 'teams' ? { ...this.teamScore } : null, eligible: this.players.filter(id => this.eligible(id)),
      reveal: this.stage === 'reveal' ? { word: this.word?.w || null, why: this.why, pts: { ...this.turnPts } } : null,
      // final screen text (shared final screens read p.detail / p.sub / p.again)
      detail: Object.fromEntries(this.players.map(id => [id, (this.score[id] || 0).toLocaleString('en-US') + ' pts · ' + this.solves[id] + ' guessed'])),
      sub: this.history.filter(h => h.word).length + ' drawings · ' + this.history.reduce((a, h) => a + (h.solvers?.length || 0), 0) + ' right guesses', again: 'Play again' };
  }
  snap() {
    if (this.full) { this.full = false; this.sent = this.log.length; return { dv: this.turn, o0: -1, n: this.sent, ops: [['x'], ...this.strokes.map(s => ['s', s.sid, s.ci, s.wi, ...s.p])] }; }
    const o0 = this.sent; if (this.log.length === o0) return { dv: this.turn, n: o0 };
    this.sent = this.log.length; return { dv: this.turn, o0, n: this.sent, ops: this.log.slice(o0) };
  }
}

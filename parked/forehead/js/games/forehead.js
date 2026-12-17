// Forehead Frenzy: the guesser can't see the word; everyone else (TV + their phones) sees it and gives clues.
// Guesser taps GOT IT or PASS (or tilts the phone). +100 per word got. FFA: everyone guesses once per round.
// Teams (Red vs Blue): teams alternate guessers and the points go to the team. Pure simulation, runs on the host.
import { FRENZY_DECKS, FRENZY_DECK_KEYS, wordPool, deckName } from './wordlists.js';
import { shuffle, turnOrder, wordRanking } from './wordcommon.js';
export const FRENZY = { introTime: 3, readyTime: 20, countTime: 3, recapTime: 7, times: [45, 60, 90], defTime: 60, cooldown: 0.6, gotPts: 100, awayDrop: 6 };
export class FrenzySim {
  constructor({ players, mode, level = 'medium', time = FRENZY.defTime, rounds = 1, deck = 'mix' }) {
    this.mode = mode === 'teams' ? 'teams' : 'ffa'; this.players = players.map(p => p.id);
    this.teamOf = Object.fromEntries(players.map(p => [p.id, this.mode === 'teams' ? p.team : null]));
    this.time = FRENZY.times.includes(time) ? time : FRENZY.defTime; this.deck = FRENZY_DECK_KEYS.includes(deck) ? deck : 'mix';
    this.order = turnOrder(players, this.mode, rounds);
    let pool = wordPool(FRENZY_DECKS, level, this.deck); if (pool.length < 20) pool = pool.concat(wordPool(FRENZY_DECKS, 'medium', this.deck)).filter((x, i, a) => a.findIndex(y => y.w === x.w) === i);
    this.pool = shuffle(pool); this.pi = 0;
    this.score = {}; this.got = {}; for (const id of this.players) { this.score[id] = 0; this.got[id] = 0; }
    this.teamScore = { red: 0, blue: 0 }; this.best = null; this.history = [];
    this.stage = 'intro'; this.clock = FRENZY.introTime; this.t = 0; this.turn = -1; this.events = []; this.snapEvery = 0.25; this.conn = {};
    this.guesser = null; this.card = null; this.cards = []; this.tally = { got: 0, pass: 0 }; this.cardNo = 0;
  }
  layout() { return { time: this.time, deck: deckName(this.deck) }; }
  setConnected(m) { this.conn = m || {}; }
  _on(id) { return this.conn[id] !== false; }
  _nextTurn() {
    for (;;) { this.turn++; if (this.turn >= this.order.length) return this._end(); if (this._on(this.order[this.turn])) break; }
    this.guesser = this.order[this.turn]; this.cards = []; this.card = null; this.tally = { got: 0, pass: 0 }; this.away = 0; this.lastK = null; this.lastTap = -9;
    this.stage = 'ready'; this.clock = FRENZY.readyTime; this.events.push({ e: 'turn', pid: this.guesser });
  }
  _deal() {
    if (this.pi >= this.pool.length) { this.pool = shuffle(this.pool); this.pi = 0; }
    const c = this.pool[this.pi++]; this.card = { w: c.w, cat: c.cat, ok: null }; this.cards.push(this.card); this.cardNo++;
  }
  _mark(ok) {
    if (this.stage !== 'live' || !this.card) return; if (this.t - this.lastTap < FRENZY.cooldown) return; this.lastTap = this.t;
    this.card.ok = ok;
    if (ok) { this.tally.got++; this.got[this.guesser]++; this.score[this.guesser] += FRENZY.gotPts; if (this.mode === 'teams') this.teamScore[this.teamOf[this.guesser]] += FRENZY.gotPts; }
    else this.tally.pass++;
    this.events.push({ e: ok ? 'got' : 'pass', w: this.card.w }); this._deal();
  }
  _recap(why) {
    if (this.stage === 'recap' || this.stage === 'final') return;
    if (this.card && this.card.ok == null) this.cards.pop(); // the card on screen when time ran out does not count
    this.card = null; this.stage = 'recap'; this.clock = FRENZY.recapTime; this.why = why;
    if (!this.best || this.tally.got > this.best.n) this.best = { pid: this.guesser, n: this.tally.got };
    this.history.push({ guesser: this.guesser, got: this.tally.got, pass: this.tally.pass }); this.events.push({ e: 'recap', why });
  }
  _end() { if (this.stage === 'final') return; this.stage = 'final'; this.card = null; this.events.push({ e: 'end' }); }
  step(dt) {
    if (this.stage === 'final') return; this.t += dt; this.clock -= dt;
    if (this.stage === 'intro') { if (this.clock <= 0) this._nextTurn(); return; }
    if (['ready', 'count', 'live'].includes(this.stage)) { if (!this._on(this.guesser)) this.away += dt; else this.away = 0; if (this.away > FRENZY.awayDrop) return this._recap('away'); }
    if (this.stage === 'ready') { if (this.clock <= 0) { this.stage = 'count'; this.clock = FRENZY.countTime; } return; }
    if (this.stage === 'count') { if (this.clock <= 0) { this.stage = 'live'; this.clock = this.time; this._deal(); this.events.push({ e: 'go' }); } return; }
    if (this.stage === 'live') { if (this.clock <= 0) this._recap('time'); return; }
    if (this.stage === 'recap' && this.clock <= 0) this._nextTurn();
  }
  setInput(pid, m) {
    if (!m || pid !== this.guesser) return;
    if (m.a === 'ready' && this.stage === 'ready') { this.stage = 'count'; this.clock = FRENZY.countTime; this.events.push({ e: 'ready' }); return; }
    if ((m.a === 'got' || m.a === 'pass') && m.k && m.k !== this.lastK) { this.lastK = m.k; this._mark(m.a === 'got'); }
  }
  privateFor(pid) {
    if (pid === this.guesser) return { role: 'guesser' };
    return { role: 'clue', word: this.stage === 'live' && this.card ? this.card.w : null, cat: this.stage === 'live' && this.card ? this.card.cat : null };
  }
  ranking() { return wordRanking(this); }
  addStats(st) {
    const f = st.frenzy ||= { got: {}, best: null };
    for (const id of this.players) f.got[id] = (f.got[id] || 0) + this.got[id];
    if (this.best && this.best.n > 0 && (!f.best || this.best.n > f.best.n)) f.best = { ...this.best };
  }
  summary() {
    return { stage: this.stage, clock: Math.max(0, Math.ceil(this.clock)), turn: this.turn, turns: this.order.length, guesser: this.guesser, team: this.guesser ? this.teamOf[this.guesser] : null,
      cardNo: this.cardNo, cat: this.stage === 'live' && this.card ? this.card.cat : null, tally: { ...this.tally }, score: { ...this.score }, got: { ...this.got },
      teamScore: this.mode === 'teams' ? { ...this.teamScore } : null, deck: deckName(this.deck), why: this.stage === 'recap' ? this.why : null,
      recap: this.stage === 'recap' ? this.cards.map(c => ({ w: c.w, ok: !!c.ok })) : null,
      detail: Object.fromEntries(this.players.map(id => [id, this.got[id] + (this.got[id] === 1 ? ' word' : ' words')])),
      sub: this.history.reduce((a, h) => a + h.got, 0) + ' words guessed · deck: ' + deckName(this.deck), again: 'Play again' };
  }
  snap() { return { c: Math.max(0, Math.round(this.clock * 10) / 10) }; }
}

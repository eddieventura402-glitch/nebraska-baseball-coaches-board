// Texas Hold'em table (host only, no DOM). No-limit, play chips only.
// One "game" = a session of N hands; stacks carry across the night (the room stores them between games).
import { freshDeck, shuffled, bestHand, partialName, buildPots, awardPots, uncalled } from './cards.js';

import { HOLDEM, blindsFor } from './cardrules.js';
export { HOLDEM, blindsFor };
const STREETS = ['preflop', 'flop', 'turn', 'river'];

export class HoldemGame {
  // players: [{ id, stack, team }] in seat order. hands: hands in this game. nightHand: hands already played tonight (for blinds).
  constructor({ players, hands = 20, nightHand = 0, now = () => Date.now(), deck = null }) {
    this.now = now; this.deckFn = deck || (() => shuffled(freshDeck()));
    this.seats = players.map(p => ({ id: p.id, stack: p.stack, team: p.team || null, out: false }));
    this.totalHands = hands; this.handsPlayed = 0; this.nightHand = nightHand; this.buttonIdx = -1;
    this.stage = 'play'; this.hand = null; this.wait = null; this.connected = {};
    this.biggest = null; this.events = []; this.v = 0;
  }
  seat(id) { return this.seats.find(s => s.id === id); }
  // ---------- hand flow ----------
  start() { this.startHand(); }
  startHand() {
    const play = this.seats.filter(s => s.stack > 0 && !s.out);
    if (play.length < 2 || this.handsPlayed >= this.totalHands) return this.finish();
    // move the button to the next seat that has chips
    const n = this.seats.length; let bi = this.buttonIdx;
    for (let k = 1; k <= n; k++) { const i = (bi + k) % n; const s = this.seats[i]; if (s.stack > 0 && !s.out) { bi = i; break; } }
    this.buttonIdx = bi;
    const ids = []; for (let k = 1; k <= n; k++) { const s = this.seats[(bi + k) % n]; if (s.stack > 0 && !s.out) ids.push(s.id); } // left of button first, button last
    const [sbAmt, bbAmt] = blindsFor(this.nightHand);
    const btn = this.seats[bi].id;
    const sb = ids.length === 2 ? btn : ids[0], bb = ids.length === 2 ? ids[0] : ids[1];
    const deck = this.deckFn().slice();
    const h = this.hand = { no: this.handsPlayed + 1, ids, button: btn, sb, bb, blinds: [sbAmt, bbAmt], deck, hole: {}, board: [], street: 'preflop',
      contrib: {}, bet: {}, folded: {}, allin: {}, acted: {}, actedAt: {}, raises: 0, currentBet: bbAmt, minRaise: bbAmt, turn: null, deadline: 0, last: {}, result: null, startStacks: {} };
    for (const id of ids) { h.contrib[id] = 0; h.bet[id] = 0; h.startStacks[id] = this.seat(id).stack; }
    for (let r = 0; r < 2; r++) for (const id of ids) (h.hole[id] ||= []).push(deck.pop());
    this._put(sb, Math.min(sbAmt, this.seat(sb).stack)); h.last[sb] = 'Small blind';
    this._put(bb, Math.min(bbAmt, this.seat(bb).stack)); h.last[bb] = 'Big blind';
    this.events.push({ e: 'deal' });
    this._setTurn(this._nextNeeding(bb));
    if (!h.turn) this._endStreet();
    this.v++;
  }
  _put(id, amt) { const h = this.hand, s = this.seat(id); amt = Math.max(0, Math.min(amt, s.stack)); s.stack -= amt; h.bet[id] += amt; h.contrib[id] += amt; if (s.stack === 0) h.allin[id] = true; return amt; }
  _liveIds() { const h = this.hand; return h.ids.filter(id => !h.folded[id]); }
  _activeIds() { const h = this.hand; return h.ids.filter(id => !h.folded[id] && !h.allin[id]); }
  _needs(id) { const h = this.hand; return !h.folded[id] && !h.allin[id] && (!h.acted[id] || h.bet[id] < h.currentBet); }
  _nextNeeding(after) { const h = this.hand; const i = h.ids.indexOf(after); for (let k = 1; k <= h.ids.length; k++) { const id = h.ids[(i + k) % h.ids.length]; if (this._needs(id)) return id; } return null; }
  _setTurn(id) {
    const h = this.hand; h.turn = id; if (!id) { h.deadline = 0; return; }
    const s = this.seat(id); h.deadline = this.now() + (s.out ? 0 : this.connected[id] === false ? HOLDEM.awayMs : HOLDEM.turnMs);
    this.events.push({ e: 'turn', pid: id });
  }
  // What the player whose turn it is may do
  legal(id) {
    const h = this.hand; if (!h || h.turn !== id || this.wait) return null; const s = this.seat(id);
    const toCall = Math.max(0, h.currentBet - h.bet[id]); const maxTo = h.bet[id] + s.stack;
    const others = this._activeIds().filter(x => x !== id).length;
    const reopened = !h.acted[id] || h.actedAt[id] < h.raises;
    const canRaise = maxTo > h.currentBet && reopened && others > 0;
    const minTo = Math.min(maxTo, h.currentBet + h.minRaise);
    return { toCall: Math.min(toCall, s.stack), canCheck: toCall === 0, canRaise, minTo, maxTo, currentBet: h.currentBet, bet: h.bet[id], pot: this.pot(), allinCall: s.stack <= toCall };
  }
  pot() { const h = this.hand; return h ? Object.values(h.contrib).reduce((a, b) => a + b, 0) : 0; }
  // a: 'fold' | 'check' | 'call' | 'raise' | 'allin'; to: raise-to amount (total bet this round)
  act(id, a, to) {
    const L = this.legal(id); if (!L) return 'not-your-turn';
    const h = this.hand; const s = this.seat(id);
    if (a === 'allin') { if (L.canRaise) { a = 'raise'; to = L.maxTo; } else a = L.toCall ? 'call' : 'check'; }
    if (a === 'check' && !L.canCheck) return 'cannot-check';
    if (a === 'call' && L.canCheck) a = 'check';
    if (a === 'fold') { h.folded[id] = true; h.last[id] = 'Fold'; this.events.push({ e: 'fold', pid: id }); }
    else if (a === 'check') { h.last[id] = 'Check'; this.events.push({ e: 'check', pid: id }); }
    else if (a === 'call') { const amt = this._put(id, L.toCall); h.last[id] = h.allin[id] ? 'All in' : 'Call ' + amt; this.events.push({ e: 'bet', pid: id }); }
    else if (a === 'raise') {
      if (!L.canRaise) return 'cannot-raise';
      to = Math.floor(Number(to)); if (!Number.isFinite(to)) return 'bad-amount';
      if (to > L.maxTo) return 'too-much';
      if (to < L.minTo && to !== L.maxTo) return 'too-little';
      const inc = to - h.currentBet; this._put(id, to - h.bet[id]);
      if (inc >= h.minRaise) { h.minRaise = inc; h.raises++; } // full raise re-opens the betting; a short all-in does not
      h.currentBet = to;
      h.last[id] = h.allin[id] ? 'All in' : (L.currentBet === 0 ? 'Bet ' : 'Raise to ') + to; this.events.push({ e: 'bet', pid: id, raise: true });
    } else return 'bad-action';
    h.acted[id] = true; h.actedAt[id] = h.raises;
    this._afterAct(id); this.v++;
    return null;
  }
  _afterAct(id) {
    const h = this.hand; h.turn = null;
    if (this._liveIds().length === 1) return this._foldWin();
    const nx = this._nextNeeding(id);
    if (nx) this._setTurn(nx); else this._endStreet();
  }
  _endStreet() {
    const h = this.hand; h.turn = null;
    if (h.street === 'river') return this._wait(HOLDEM.streetMs, () => this._showdown());
    const runout = this._activeIds().length <= 1;
    this._wait(runout ? HOLDEM.runoutMs : HOLDEM.streetMs, () => this._dealStreet());
  }
  _dealStreet() {
    const h = this.hand; const i = STREETS.indexOf(h.street); h.street = STREETS[i + 1];
    h.deck.pop(); // burn
    const k = h.street === 'flop' ? 3 : 1; for (let j = 0; j < k; j++) h.board.push(h.deck.pop());
    for (const id of h.ids) { h.bet[id] = 0; if (!h.folded[id] && !h.allin[id]) { h.acted[id] = false; if (h.last[id] !== 'Fold') h.last[id] = ''; } }
    h.currentBet = 0; h.minRaise = h.blinds[1]; h.raises = 0; h.actedAt = {};
    this.events.push({ e: 'street', street: h.street });
    if (this._activeIds().length <= 1) return this._endStreet();
    this._setTurn(this._nextNeeding(h.button)); if (!h.turn) this._endStreet();
  }
  _refund() { const h = this.hand; const u = uncalled(h.contrib); if (u && u.amount > 0) { h.contrib[u.pid] -= u.amount; this.seat(u.pid).stack += u.amount; h.refund = u; } }
  _foldWin() {
    const h = this.hand; this._refund(); const w = this._liveIds()[0]; const pot = this.pot();
    this.seat(w).stack += pot;
    h.result = { type: 'fold', won: { [w]: pot }, pots: [{ amount: pot, eligible: [w], winners: [w] }], hands: {}, reveal: [] };
    this._noteBig(w, pot); this.events.push({ e: 'win', pid: w, n: pot });
    this._wait(HOLDEM.foldWinMs, () => this._endHand());
  }
  _showdown() {
    const h = this.hand; this._refund(); const live = this._liveIds();
    const pots = buildPots(h.contrib, live); const score = {}, hands = {};
    for (const id of live) { const b = bestHand(h.hole[id].concat(h.board)); score[id] = b.score; hands[id] = { name: b.name, best: b.cards, cat: b.cat }; }
    const r = awardPots(pots, score, h.ids);
    for (const [id, n] of Object.entries(r.won)) this.seat(id).stack += n;
    h.street = 'showdown'; h.result = { type: 'showdown', won: r.won, pots: r.pots, hands, reveal: live };
    const top = Object.entries(r.won).sort((a, b) => b[1] - a[1])[0]; if (top) this._noteBig(top[0], this.pot());
    this.events.push({ e: 'showdown' });
    this._wait(HOLDEM.showMs, () => this._endHand());
  }
  _noteBig(pid, n) { if (!this.biggest || n > this.biggest.n) this.biggest = { pid, n, hand: this.hand.no }; }
  _endHand() {
    this.handsPlayed++; this.nightHand++;
    const h = this.hand; h.done = true;
    for (const id of h.ids) if (this.seat(id).stack === 0) this.events.push({ e: 'bust', pid: id });
    this.startHand();
  }
  finish() { this.stage = 'final'; this.wait = null; if (this.hand) this.hand.turn = null; this.v++; }
  _wait(ms, fn) { this.wait = { at: this.now() + ms, fn }; }
  // ---------- host clock: run waits and turn timers. Returns true if anything changed ----------
  tick() {
    const t = this.now(); const v0 = this.v;
    if (this.stage === 'final') return false;
    if (this.wait && t >= this.wait.at) { const fn = this.wait.fn; this.wait = null; fn(); this.v++; }
    const h = this.hand;
    if (h && h.turn && !this.wait && t >= h.deadline) { const L = this.legal(h.turn); this.act(h.turn, L && L.canCheck ? 'check' : 'fold'); }
    return this.v !== v0;
  }
  setConnected(map) { this.connected = map; }
  // A player left the room: fold now if it's their turn, sit out of later hands
  setOut(id) { const s = this.seat(id); if (!s) return; s.out = true; const h = this.hand; if (h && h.turn === id) { h.deadline = 0; } }
  // Free rebuy (room checks the once-per-night rule). Only when busted and not in a live hand.
  rebuy(id, amount) {
    const s = this.seat(id); if (!s || s.stack > 0) return false;
    const h = this.hand; if (h && !h.done && !h.result && h.ids.includes(id) && !h.folded[id]) return false;
    s.stack = amount; s.out = false; this.v++; this.events.push({ e: 'rebuy', pid: id }); return true;
  }
  ranking() { return this.seats.map(s => ({ id: s.id, key: s.stack })).sort((a, b) => b.key - a.key); }
  // ---------- views ----------
  pub() {
    const h = this.hand; const t = this.now();
    const out = { stage: this.stage, hand: h ? h.no : 0, totalHands: this.totalHands, handsPlayed: this.handsPlayed, blinds: h ? h.blinds : blindsFor(this.nightHand), nextBlinds: blindsFor(this.nightHand + (h && !h.done ? 1 : 0)),
      seats: this.seats.map(s => ({ id: s.id, stack: s.stack, out: s.out, team: s.team })), biggest: this.biggest };
    if (h) {
      const reveal = h.result ? h.result.reveal : [];
      Object.assign(out, { button: h.button, sb: h.sb, bb: h.bb, ids: h.ids, board: h.board.slice(), street: h.street, pot: this.pot(), currentBet: h.currentBet,
        bets: { ...h.bet }, folded: { ...h.folded }, allin: { ...h.allin }, last: { ...h.last }, turn: h.turn, deadlineAt: h.turn ? h.deadline : 0, deadlineIn: h.turn ? Math.max(0, h.deadline - t) : 0,
        turnMs: h.turn ? (this.seat(h.turn).out ? 1 : this.connected[h.turn] === false ? HOLDEM.awayMs : HOLDEM.turnMs) : 0,
        pots: h.result ? h.result.pots : null, result: h.result ? { type: h.result.type, won: h.result.won, hands: h.result.hands } : null,
        shown: Object.fromEntries(reveal.map(id => [id, h.hole[id]])) });
    }
    return out;
  }
  priv(id) {
    const h = this.hand; if (!h || !h.hole[id]) return { seated: !!this.seat(id) };
    const cards = h.hole[id]; const all = cards.concat(h.board);
    return { seated: true, hole: cards.slice(), label: h.folded[id] ? 'Folded' : (all.length >= 5 ? bestHand(all).name : partialName(cards)), legal: this.legal(id) };
  }
}

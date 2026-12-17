// Blackjack table (host only, no DOM). Play chips only. One table, up to 8 seats, dealer on the TV.
// Rules (Eddie's brief): 6 decks, blackjack pays 3:2, dealer stands on soft 17, double on the first 2 cards,
// split once, no insurance, no surrender, bets 10-200.
import { freshDeck, shuffled, bjScore, isBlackjack, bjValue } from './cards.js';

import { BJ } from './cardrules.js';
export { BJ };

export class BlackjackGame {
  // players: [{ id, stack, team }] in seat order
  constructor({ players, rounds = 8, now = () => Date.now(), shoe = null }) {
    this.now = now; this.shoeFn = shoe || (() => shuffled(freshDeck(BJ.decks)));
    this.seats = players.map(p => ({ id: p.id, stack: p.stack, team: p.team || null, out: false, lastBet: 0 }));
    this.totalRounds = rounds; this.round = 0; this.stage = 'bet'; this.wait = null; this.connected = {};
    this.shoe = this.shoeFn().slice(); this.shoeSize = this.shoe.length; this.reshuffled = false;
    this.bets = {}; this.hands = {}; this.dealer = []; this.holeShown = false; this.turn = null; this.deadline = 0;
    this.stats = { bigWin: null, blackjacks: {} }; this.events = []; this.v = 0;
  }
  seat(id) { return this.seats.find(s => s.id === id); }
  start() { this._betting(); }
  _betting() {
    const live = this.seats.filter(s => !s.out && s.stack >= BJ.minBet);
    if (this.round >= this.totalRounds || !live.length) return this.finish();
    this.round++; this.stage = 'bet'; this.bets = {}; this.hands = {}; this.dealer = []; this.holeShown = false; this.turn = null; this.dealerPeek = false; this.results = null;
    if (this.shoe.length < this.shoeSize * BJ.cutAt) { this.shoe = this.shoeFn().slice(); this.shoeSize = this.shoe.length; this.reshuffled = true; this.events.push({ e: 'shuffle' }); } else this.reshuffled = false;
    this.deadline = this.now() + BJ.betMs; this.events.push({ e: 'betting' }); this.v++;
  }
  // amount 10-200 in steps of 10, at most your stack. Can change until the deal.
  bet(id, amount) {
    if (this.stage !== 'bet') return 'not-betting';
    const s = this.seat(id); if (!s || s.out) return 'no-seat';
    amount = Math.floor(Number(amount));
    if (!Number.isFinite(amount) || amount < BJ.minBet || amount > BJ.maxBet || amount % BJ.step) return 'bad-amount';
    if (amount > s.stack) return 'not-enough';
    this.bets[id] = amount; s.lastBet = amount; this.events.push({ e: 'bet', pid: id }); this.v++;
    if (this._eligible().every(x => this.bets[x.id])) this._deal();
    return null;
  }
  unbet(id) { if (this.stage !== 'bet' || !this.bets[id]) return 'no'; delete this.bets[id]; this.v++; return null; }
  _eligible() { return this.seats.filter(s => !s.out && s.stack >= BJ.minBet && this.connected[s.id] !== false); }
  _draw() { if (!this.shoe.length) { this.shoe = this.shoeFn().slice(); this.shoeSize = this.shoe.length; } return this.shoe.pop(); }
  _deal() {
    const ids = this.seats.map(s => s.id).filter(id => this.bets[id]);
    this.stage = 'play'; this.turn = null; this.deadline = 0;
    if (!ids.length) { this.results = {}; this.stage = 'settle'; return this._wait(1500, () => this._betting()); }
    for (const id of ids) { this.seat(id).stack -= this.bets[id]; this.hands[id] = [{ cards: [], bet: this.bets[id], done: false, doubled: false, split: false, res: null }]; }
    for (let r = 0; r < 2; r++) { for (const id of ids) this.hands[id][0].cards.push(this._draw()); this.dealer.push(this._draw()); }
    this.events.push({ e: 'deal' });
    for (const id of ids) if (isBlackjack(this.hands[id][0].cards)) { this.hands[id][0].done = true; this.hands[id][0].bj = true; }
    // Dealer peeks for blackjack when showing an ace or a ten-card (no insurance offered). VERIFY with Eddie
    if (bjValue(this.dealer[0]) >= 10 && isBlackjack(this.dealer)) { this.dealerPeek = true; return this._wait(BJ.dealMs, () => this._dealerTurn()); }
    this._wait(BJ.dealMs, () => this._nextTurn());
  }
  _order() { const out = []; for (const s of this.seats) { const hs = this.hands[s.id]; if (hs) hs.forEach((h, i) => out.push([s.id, i])); } return out; }
  _nextTurn() {
    for (const [id, i] of this._order()) { const h = this.hands[id][i]; if (!h.done) { this.turn = [id, i]; const s = this.seat(id); this.deadline = this.now() + (s.out ? 0 : this.connected[id] === false ? BJ.awayMs : BJ.turnMs); this.events.push({ e: 'turn', pid: id }); this.v++; return; } }
    this.turn = null; this._dealerTurn();
  }
  legal(id) {
    if (this.stage !== 'play' || !this.turn || this.turn[0] !== id || this.wait) return null;
    const hs = this.hands[id], h = hs[this.turn[1]], s = this.seat(id);
    const two = h.cards.length === 2;
    return { hand: this.turn[1], hit: true, stand: true, double: two && s.stack >= h.bet, split: two && hs.length === 1 && h.cards[0][0] === h.cards[1][0] && s.stack >= h.bet, bet: h.bet };
  }
  // a: 'hit' | 'stand' | 'double' | 'split'
  act(id, a) {
    const L = this.legal(id); if (!L) return 'not-your-turn';
    const hs = this.hands[id], h = hs[L.hand], s = this.seat(id);
    if (a === 'hit') { h.cards.push(this._draw()); this.events.push({ e: 'hit', pid: id }); const sc = bjScore(h.cards).total; if (sc >= 21) { h.done = true; if (sc > 21) { h.bust = true; this.events.push({ e: 'bust', pid: id }); } } }
    else if (a === 'stand') { h.done = true; this.events.push({ e: 'stand', pid: id }); }
    else if (a === 'double') { if (!L.double) return 'cannot-double'; s.stack -= h.bet; h.bet *= 2; h.doubled = true; h.cards.push(this._draw()); h.done = true; if (bjScore(h.cards).total > 21) h.bust = true; this.events.push({ e: 'double', pid: id }); }
    else if (a === 'split') {
      if (!L.split) return 'cannot-split';
      s.stack -= h.bet; const aces = h.cards[0][0] === 'A';
      const h2 = { cards: [h.cards.pop()], bet: h.bet, done: false, doubled: false, split: true, res: null }; h.split = true;
      h.cards.push(this._draw()); h2.cards.push(this._draw()); hs.push(h2);
      for (const x of hs) { if (aces) x.done = true; else if (bjScore(x.cards).total === 21) x.done = true; } // split aces get one card each. VERIFY
      this.events.push({ e: 'split', pid: id });
    } else return 'bad-action';
    this.turn = null; this.v++;
    this._nextTurn();
    return null;
  }
  _dealerTurn() {
    this.stage = 'dealer'; this.turn = null; this.holeShown = true; this.events.push({ e: 'reveal' }); this.v++;
    const anyLive = this._order().some(([id, i]) => { const h = this.hands[id][i]; return !h.bust && !h.bj; });
    const step = () => {
      const sc = bjScore(this.dealer);
      if (anyLive && !this.dealerPeek && sc.total < 17) { this.dealer.push(this._draw()); this.events.push({ e: 'dealerhit' }); this.v++; return this._wait(BJ.dealerMs, step); } // stands on all 17s, soft 17 included
      this._settle();
    };
    this._wait(BJ.dealerMs, step);
  }
  _settle() {
    const d = bjScore(this.dealer).total, dbj = isBlackjack(this.dealer), dbust = d > 21;
    const res = {};
    for (const [id, i] of this._order()) {
      const h = this.hands[id][i]; const p = bjScore(h.cards).total; const nat = h.bj && !h.split;
      let r, pay;
      if (h.bust) { r = 'bust'; pay = 0; }
      else if (nat && !dbj) { r = 'blackjack'; pay = h.bet + h.bet * 3 / 2; }
      else if (dbj && !nat) { r = 'lose'; pay = 0; }
      else if (nat && dbj) { r = 'push'; pay = h.bet; }
      else if (dbust || p > d) { r = 'win'; pay = h.bet * 2; }
      else if (p === d) { r = 'push'; pay = h.bet; }
      else { r = 'lose'; pay = 0; }
      pay = Math.floor(pay); h.res = r; h.pay = pay; this.seat(id).stack += pay;
      const net = pay - h.bet; (res[id] ||= { net: 0, results: [] }); res[id].net += net; res[id].results.push(r);
      if (r === 'blackjack') this.stats.blackjacks[id] = (this.stats.blackjacks[id] || 0) + 1;
    }
    for (const [id, r] of Object.entries(res)) if (r.net > 0 && (!this.stats.bigWin || r.net > this.stats.bigWin.n)) this.stats.bigWin = { pid: id, n: r.net };
    this.results = res; this.stage = 'settle'; this.events.push({ e: 'settle' }); this.v++;
    this._wait(BJ.settleMs, () => this._betting());
  }
  finish() { this.stage = 'final'; this.wait = null; this.turn = null; this.v++; }
  _wait(ms, fn) { this.wait = { at: this.now() + ms, fn }; }
  tick() {
    const t = this.now(); const v0 = this.v; if (this.stage === 'final') return false;
    if (this.wait && t >= this.wait.at) { const fn = this.wait.fn; this.wait = null; fn(); this.v++; }
    if (!this.wait && this.stage === 'bet' && t >= this.deadline) this._deal(); // no bet in time = sit this round out
    if (!this.wait && this.stage === 'play' && this.turn && t >= this.deadline) this.act(this.turn[0], 'stand');
    return this.v !== v0;
  }
  setConnected(map) { this.connected = map; }
  setOut(id) { const s = this.seat(id); if (!s) return; s.out = true; if (this.stage === 'bet') { delete this.bets[id]; if (this._eligible().length && this._eligible().every(x => this.bets[x.id])) this._deal(); } if (this.turn && this.turn[0] === id) this.deadline = 0; }
  topUp(id, amount) { const s = this.seat(id); if (!s || s.stack >= BJ.minBet || this.hands[id]?.some(h => !h.res)) return false; s.stack = amount; this.v++; this.events.push({ e: 'topup', pid: id }); return true; }
  ranking() { return this.seats.map(s => ({ id: s.id, key: s.stack })).sort((a, b) => b.key - a.key); }
  pub() {
    const t = this.now();
    const hands = {}; for (const [id, hs] of Object.entries(this.hands)) hands[id] = hs.map(h => ({ cards: h.cards.slice(), bet: h.bet, done: h.done, doubled: h.doubled, split: h.split, bust: !!h.bust, bj: !!h.bj && !h.split, res: h.res, pay: h.pay, total: bjScore(h.cards).total, soft: bjScore(h.cards).soft }));
    const dealer = this.holeShown ? this.dealer.slice() : this.dealer.length ? [this.dealer[0], null] : [];
    const ds = this.holeShown ? bjScore(this.dealer) : this.dealer.length ? bjScore([this.dealer[0]]) : { total: 0, soft: false };
    return { stage: this.stage, round: this.round, totalRounds: this.totalRounds, seats: this.seats.map(s => ({ id: s.id, stack: s.stack, out: s.out, team: s.team, lastBet: s.lastBet })),
      bets: { ...this.bets }, hands, dealer, dealerTotal: ds.total, dealerSoft: ds.soft, holeShown: this.holeShown, dealerBJ: this.holeShown && isBlackjack(this.dealer),
      turn: this.turn, deadlineAt: (this.stage === 'bet' || this.turn) && !this.wait ? this.deadline : 0, deadlineIn: (this.stage === 'bet' || this.turn) && !this.wait ? Math.max(0, this.deadline - t) : 0, turnMs: this.stage === 'bet' ? BJ.betMs : this.turn && this.connected[this.turn[0]] === false ? BJ.awayMs : BJ.turnMs,
      results: this.results, reshuffled: this.reshuffled, shoeLeft: this.shoe.length, stats: this.stats };
  }
  priv(id) { return { seated: !!this.seat(id), legal: this.legal(id) }; }
}

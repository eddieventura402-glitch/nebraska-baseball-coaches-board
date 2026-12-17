// Logic tests for the card games (no browser): hand ranking, pots/side pots, Hold'em betting, Blackjack scoring and payouts.
// Run: node tools/cards-test.mjs
import { eval5, bestHand, buildPots, awardPots, uncalled, bjScore, isBlackjack, partialName } from '../js/games/cards.js';
import { HoldemGame, blindsFor, HOLDEM } from '../js/games/holdem.js';
import { BlackjackGame, BJ } from '../js/games/blackjack.js';
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL', msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');
const H = (s) => s.split(' ');
const sc = (s) => bestHand(H(s)).score;

// ---------- hand ranking ----------
const ladder = ['Ah Kh Qh Jh Th', '9c 8c 7c 6c 5c', '5d 4d 3d 2d Ad', 'Qs Qh Qd Qc 2s', 'Js Jh Jd 4c 4s', 'Ks 9s 7s 4s 2s', 'Td 9c 8h 7s 6d', '5s 4h 3d 2c Ah', '8s 8h 8d Kc 2s', 'Ks Kh 4d 4c 9s', 'As Ah 7d 5c 2s', 'Ah Qd 9s 7c 3h'];
for (let i = 0; i < ladder.length - 1; i++) ok(sc(ladder[i]) > sc(ladder[i + 1]), 'ladder ' + ladder[i] + ' > ' + ladder[i + 1]);
eq(bestHand(H('Ah Kh Qh Jh Th')).name, 'Royal flush', 'royal name');
eq(bestHand(H('5d 4d 3d 2d Ad')).name, 'Straight flush · Five high', 'steel wheel name');
eq(bestHand(H('5s 4h 3d 2c Ah')).name, 'Straight · Five high', 'wheel is five high');
ok(sc('6s 5h 4d 3c 2h') > sc('5s 4h 3d 2c Ah'), 'six-high straight beats the wheel');
ok(sc('As Ad Kc 7h 2d') > sc('As Ad Qc 7h 2d'), 'pair kicker');
ok(sc('Ks Kd 9c 9h Ad') > sc('Ks Kd 9c 9h Qd'), 'two pair kicker');
ok(sc('Ks Kd 9c 9h 2d') > sc('Qs Qd Jc Jh Ad'), 'two pair high pair first');
ok(sc('Ah 9h 7h 4h 2h') > sc('Kh Qh Jh 9h 7h'), 'flush high card');
ok(sc('Ah Jh 7h 4h 3h') > sc('Ah Jh 7h 4h 2h'), 'flush 5th card');
eq(sc('As Kd 9c 7h 2d'), sc('Ac Kh 9d 7s 2c'), 'suits do not matter');
eq(bestHand(H('As Ad Ac Ks Kd Kc 2h')).name, 'Full house · Aces over Kings', 'two trips -> best full house');
eq(bestHand(H('Ks Kd 9c 9h 4d 4c As')).name, 'Two pair · Kings & Nines', 'three pairs -> best two + ace kicker');
eq(bestHand(H('Ks Kd 9c 9h 4d 4c As')).ranks, [13, 9, 14], 'three pairs kicker is the ace');
eq(bestHand(H('2s 3s 4s 5s 6s 7s 8s')).name, 'Straight flush · Eight high', '7-card straight flush picks the top');
eq(bestHand(H('Ah Kh 2c 3d 4s 5h 9c')).name, 'Straight · Five high', '7-card wheel');
eq(bestHand(H('Qs Qh Qd Qc 7s 7h 2d')).name, 'Four of a kind · Queens', 'quads');
eq(bestHand(H('Ah Kd 7c 7h 2d')).name, 'Pair of Sevens', 'pair name');
eq(bestHand(H('Ah Kd 9c 7h 2d')).name, 'Ace high', 'high card name');
eq(partialName(['Ah', 'Ad']), 'Pair of Aces', 'preflop pair label');
eq(partialName(['Ah', 'Kd']), 'Ace high', 'preflop high label');
// board plays: both players have the same best five -> equal scores
eq(bestHand(H('2c 3d Ah Kh Qh Jh Th')).score, bestHand(H('4c 5d Ah Kh Qh Jh Th')).score, 'board plays = split');

// ---------- pots ----------
eq(buildPots({ a: 100, b: 300, c: 300 }, ['a', 'b', 'c']), [{ amount: 300, eligible: ['a', 'b', 'c'] }, { amount: 400, eligible: ['b', 'c'] }], 'one all-in side pot');
eq(buildPots({ a: 100, b: 300, c: 300, d: 50 }, ['a', 'b', 'c']), [{ amount: 350, eligible: ['a', 'b', 'c'] }, { amount: 400, eligible: ['b', 'c'] }], 'folded chips go into main pot');
eq(buildPots({ a: 100, b: 200, c: 200 }, ['a', 'c']), [{ amount: 300, eligible: ['a', 'c'] }, { amount: 200, eligible: ['c'] }], 'folder above an all-in');
eq(buildPots({ a: 50, b: 120, c: 300, d: 300 }, ['a', 'b', 'c', 'd']), [{ amount: 200, eligible: ['a', 'b', 'c', 'd'] }, { amount: 210, eligible: ['b', 'c', 'd'] }, { amount: 360, eligible: ['c', 'd'] }], 'two side pots');
eq(buildPots({ a: 200, b: 200, c: 200 }, ['a', 'b', 'c']), [{ amount: 600, eligible: ['a', 'b', 'c'] }], 'no side pot when equal');
{ const r = awardPots([{ amount: 25, eligible: ['a', 'b'] }], { a: 5, b: 5 }, ['b', 'a']); eq(r.won, { b: 13, a: 12 }, 'odd chip to first left of button'); }
{ const r = awardPots([{ amount: 300, eligible: ['a', 'b', 'c'] }, { amount: 400, eligible: ['b', 'c'] }], { a: 9, b: 5, c: 7 }, ['a', 'b', 'c']); eq(r.won, { a: 300, c: 400 }, 'short stack wins main, next best wins side'); }
eq(uncalled({ a: 1000, b: 100, c: 500 }), { pid: 'a', amount: 500 }, 'uncalled bet back');
eq(uncalled({ a: 500, b: 500 }), null, 'no uncalled when matched');

// ---------- Hold'em table ----------
eq(blindsFor(0), [10, 20], 'blinds hand 1'); eq(blindsFor(9), [10, 20], 'blinds hand 10'); eq(blindsFor(10), [25, 50], 'blinds hand 11'); eq(blindsFor(25), [50, 100], 'blinds hand 26'); eq(blindsFor(30), [100, 200], 'blinds hand 31'); eq(blindsFor(500), [100, 200], 'blinds cap');
// deck helper: cards in the order they are drawn (pop from the end)
const stack = (order) => () => { const used = new Set(order); const rest = []; for (const s of 'shdc') for (const r of '23456789TJQKA') if (!used.has(r + s)) rest.push(r + s); return rest.concat(order.slice().reverse()); };
let clock = 0; const now = () => clock;
const total = (g) => g.seats.reduce((a, s) => a + s.stack, 0) + (g.hand && !g.hand.result ? g.pot() : 0);
const run = (g, ms = 20000) => { clock += ms; g.tick(); };
{ // 3-way all-in with a side pot. Seats p0 (button), p1 (SB), p2 (BB). Deal order p1 p2 p0 p1 p2 p0, burn, flop, burn, turn, burn, river.
  const g = new HoldemGame({ players: [{ id: 'p0', stack: 1000 }, { id: 'p1', stack: 100 }, { id: 'p2', stack: 500 }], hands: 5, now,
    deck: stack(['As', 'Ks', '2c', 'Ad', 'Kd', '3c', '9h', 'Jc', '8c', '4h', '9d', 'Qh', '2s', '6h']) });
  g.start(); const h = g.hand;
  eq([h.button, h.sb, h.bb, h.turn], ['p0', 'p1', 'p2', 'p0'], 'positions, UTG acts first');
  eq(g.legal('p0').minTo, 40, 'min raise to 2x BB');
  ok(g.act('p0', 'raise', 30) === 'too-little', 'raise below min rejected');
  ok(g.act('p1', 'call') === 'not-your-turn', 'out of turn rejected');
  ok(g.act('p0', 'allin') === null, 'p0 all in'); ok(g.act('p1', 'call') === null, 'p1 calls all in'); ok(g.act('p2', 'call') === null, 'p2 calls all in');
  for (let i = 0; i < 6 && g.hand.result == null; i++) run(g, 3000);
  eq(g.hand.board, ['Jc', '8c', '4h', 'Qh', '6h'], 'board dealt with burns');
  eq(g.hand.result.pots.map(p => [p.amount, p.eligible.length, p.winners]), [[300, 3, ['p1']], [800, 2, ['p2']]], 'main/side pot winners');
  eq(g.seats.map(s => s.stack), [500, 300, 800], 'stacks after side pot + uncalled refund');
  eq(total(g), 1600, 'chips conserved');
}
{ // everyone folds to the big blind
  clock = 0; const g = new HoldemGame({ players: [{ id: 'a', stack: 2000 }, { id: 'b', stack: 2000 }, { id: 'c', stack: 2000 }], hands: 3, now }); g.start();
  g.act('a', 'fold'); g.act('b', 'fold'); eq(g.hand.result.type, 'fold', 'fold win'); eq(g.seats.map(s => s.stack), [2000, 1990, 2010], 'BB wins the small blind');
  run(g, 5000); eq([g.hand.no, g.hand.button, g.hand.sb, g.hand.bb], [2, 'b', 'c', 'a'], 'button moves');
}
{ // BB option, check-around, street order, timeouts auto-check / auto-fold
  clock = 0; const g = new HoldemGame({ players: [{ id: 'a', stack: 2000 }, { id: 'b', stack: 2000 }, { id: 'c', stack: 2000 }], hands: 3, now }); g.start();
  g.act('a', 'call'); g.act('b', 'call'); eq(g.hand.turn, 'c', 'BB gets the option'); ok(g.legal('c').canCheck, 'BB can check'); g.act('c', 'check');
  run(g, 1000); eq([g.hand.street, g.hand.turn], ['flop', 'b'], 'flop: first live seat left of button acts');
  clock += HOLDEM.turnMs + 10; g.tick(); eq(g.hand.last.b, 'Check', 'timeout checks when free');
  g.act('c', 'raise', 60); eq(g.hand.turn, 'a', 'bet moves turn');
  clock += HOLDEM.turnMs + 10; g.tick(); ok(g.hand.folded.a, 'timeout folds facing a bet');
}
{ // heads-up: button posts the small blind and acts first preflop, last after the flop
  clock = 0; const g = new HoldemGame({ players: [{ id: 'a', stack: 2000 }, { id: 'b', stack: 2000 }], hands: 3, now }); g.start();
  eq([g.hand.button, g.hand.sb, g.hand.bb, g.hand.turn], ['a', 'a', 'b', 'a'], 'heads-up blinds');
  g.act('a', 'call'); g.act('b', 'check'); run(g, 1000); eq(g.hand.turn, 'b', 'heads-up BB first after flop');
}
{ // short all-in does not re-open the betting
  clock = 0; const g = new HoldemGame({ players: [{ id: 'a', stack: 2000 }, { id: 'b', stack: 130 }, { id: 'c', stack: 2000 }], hands: 3, now }); g.start();
  // a = button, b = SB, c = BB. a raises to 100, b all-in to 130 (short raise), c calls 130, a may only call or fold
  g.act('a', 'raise', 100); g.act('b', 'allin'); eq(g.hand.currentBet, 130, 'short all-in raises the price');
  ok(g.legal('c').canRaise, 'c has not acted: may raise'); g.act('c', 'call');
  const L = g.legal('a'); ok(L && !L.canRaise && L.toCall === 30, 'a faces short all-in: call/fold only');
}
{ // fuzz: random legal play for many hands, chips are conserved and never negative
  clock = 0; let bad = 0; const g = new HoldemGame({ players: Array.from({ length: 6 }, (_, i) => ({ id: 'z' + i, stack: 500 + i * 300 })), hands: 400, now }); const T = total(g); g.start();
  for (let k = 0; k < 20000 && g.stage !== 'final'; k++) {
    const h = g.hand; if (h.turn) { const L = g.legal(h.turn); const r = Math.random(); if (r < .15) g.act(h.turn, 'fold'); else if (r < .55) g.act(h.turn, L.canCheck ? 'check' : 'call'); else if (r < .9 && L.canRaise) g.act(h.turn, 'raise', L.minTo + Math.floor(Math.random() * (L.maxTo - L.minTo + 1))); else g.act(h.turn, 'allin'); }
    else run(g, 8000);
    if (total(g) !== T || g.seats.some(s => s.stack < 0)) bad++;
  }
  ok(bad === 0, 'fuzz: chips conserved over ' + g.handsPlayed + ' hands'); ok(g.stage === 'final', 'fuzz game ends');
}

// ---------- Blackjack ----------
eq(bjScore(['Ah', 'Kd']), { total: 21, soft: true }, 'A+K'); ok(isBlackjack(['Ah', 'Kd']), 'A+K blackjack');
eq(bjScore(['Ah', 'Ad', '9c']), { total: 21, soft: true }, 'A+A+9'); eq(bjScore(['Ah', '6d']), { total: 17, soft: true }, 'soft 17');
eq(bjScore(['Ah', '6d', 'Tc']), { total: 17, soft: false }, 'A+6+10 hard 17'); eq(bjScore(['Th', '6d', 'Kc']).total, 26, 'bust');
eq(bjScore(['Ah', 'Ad', 'Ac', 'As']), { total: 14, soft: true }, 'four aces'); ok(!isBlackjack(['7h', '7d', '7c']), '21 in 3 cards is not blackjack');
// shoe helper: deal order = for 2 rounds (each seat, then dealer), then hits in order
const shoe = (order) => () => { const used = []; const rest = []; for (let d = 0; d < 6; d++) for (const s of 'shdc') for (const r of '23456789TJQKA') rest.push(r + s); for (const c of order) { const i = rest.indexOf(c); rest.splice(i, 1); } return rest.concat(order.slice().reverse()); };
const bjg = (order, n = 1, st = 1000) => { clock = 0; const g = new BlackjackGame({ players: Array.from({ length: n }, (_, i) => ({ id: 'q' + i, stack: st })), rounds: 3, now, shoe: shoe(order) }); g.start(); return g; };
const go = (g, ms = 500) => { for (let i = 0; i < 40 && g.stage !== 'settle'; i++) { clock += ms; g.tick(); } };
{ const g = bjg(['Ah', '9c', 'Kd', '7s']); g.bet('q0', 100); clock += 1000; g.tick(); go(g); eq([g.hands.q0[0].res, g.seat('q0').stack], ['blackjack', 1150], 'blackjack pays 3:2'); }
{ const g = bjg(['Ah', 'As', 'Kd', 'Kc']); g.bet('q0', 100); go(g); eq([g.hands.q0[0].res, g.seat('q0').stack], ['push', 1000], 'blackjack vs dealer blackjack pushes'); }
{ const g = bjg(['9h', 'As', '9d', 'Kc']); g.bet('q0', 50); go(g); eq([g.hands.q0[0].res, g.seat('q0').stack, g.dealer.length], ['lose', 950, 2], 'dealer blackjack (peek) takes only the bet'); }
{ const g = bjg(['Th', 'Ac', '8d', '6s']); g.bet('q0', 100); clock += 1000; g.tick(); g.act('q0', 'stand'); go(g); eq([g.dealer.length, bjScore(g.dealer).total, g.hands.q0[0].res], [2, 17, 'win'], 'dealer stands on soft 17 (A+6), 18 wins'); }
{ const g = bjg(['Th', 'Ac', '9d', '6s']); g.bet('q0', 100); clock += 1000; g.tick(); g.act('q0', 'stand'); go(g); eq([g.dealer.length, g.hands.q0[0].res, g.seat('q0').stack], [2, 'win', 1100], 'soft 17 stands, 19 wins'); }
{ const g = bjg(['Th', 'Tc', '9d', '6s', '5h']); g.bet('q0', 100); clock += 1000; g.tick(); g.act('q0', 'stand'); go(g); eq([g.dealer, g.hands.q0[0].res, g.seat('q0').stack], [['Tc', '6s', '5h'], 'lose', 900], 'dealer hits 16, 21 beats 19'); }
{ const g = bjg(['Th', 'Tc', '6d', '6s', 'Kh']); g.bet('q0', 100); clock += 1000; g.tick(); g.act('q0', 'stand'); go(g); eq([g.hands.q0[0].res, g.seat('q0').stack], ['win', 1100], 'dealer busts'); }
{ const g = bjg(['6h', 'Tc', '5d', '7s', 'Th']); g.bet('q0', 100); clock += 1000; g.tick(); ok(g.legal('q0').double, 'double on 11'); g.act('q0', 'double'); go(g); eq([g.hands.q0[0].cards.length, g.hands.q0[0].bet, g.hands.q0[0].res, g.seat('q0').stack], [3, 200, 'win', 1200], 'double: one card, 2x bet'); }
{ const g = bjg(['8h', 'Tc', '8d', '7s', '3c', '8s', 'Ts']); g.bet('q0', 100); clock += 1000; g.tick(); ok(g.legal('q0').split, 'split 8s');
  g.act('q0', 'split'); eq(g.hands.q0.map(h => h.cards), [['8h', '3c'], ['8d', '8s']], 'split deals one card to each');
  ok(!g.legal('q0').split, 'no re-split (split once)'); g.act('q0', 'hit'); eq([g.hands.q0[0].cards, g.hands.q0[0].done], [['8h', '3c', 'Ts'], true], 'first split hand hits to 21 and stops');
  ok(!g.legal('q0').split, 'second hand 8-8 cannot re-split'); g.act('q0', 'stand'); go(g); eq(g.hands.q0.map(h => h.res), ['win', 'lose'], 'split results'); eq(g.seat('q0').stack, 1000, 'split payout net 0'); }
{ const g = bjg(['Ah', 'Tc', 'Ad', '7s', 'Kc', '9s']); g.bet('q0', 100); clock += 1000; g.tick(); g.act('q0', 'split'); ok(g.hands.q0.every(h => h.done), 'split aces: one card each, no more hits');
  go(g); eq([g.hands.q0[0].res, !!g.hands.q0[0].bj, g.seat('q0').stack], ['win', false, 1200], 'A+K after split pays 1:1, not 3:2'); }
{ const g = bjg(['Th', 'Tc', '6d', '9s', 'Kh']); g.bet('q0', 100); clock += 1000; g.tick(); g.act('q0', 'hit'); eq([g.hands.q0[0].res === null, g.hands.q0[0].bust], [true, true], 'bust ends the hand'); go(g); eq([g.dealer.length, g.seat('q0').stack], [2, 900], 'dealer does not draw when everyone busted'); }
{ const g = bjg([]); ok(g.bet('q0', 5) === 'bad-amount' && g.bet('q0', 210) === 'bad-amount' && g.bet('q0', 15) === 'bad-amount' && g.bet('q0', 200) === null, 'bet limits 10-200 step 10'); }
{ const g = bjg([], 2); g.bet('q0', 20); clock += BJ.betMs + 10; g.tick(); ok(g.stage === 'play' && !g.hands.q1, 'no bet in time = sit out the round');
  clock += 1000; g.tick(); clock += BJ.turnMs + 10; g.tick(); ok(g.hands.q0[0].done, 'decision timer auto-stands'); }
{ // fuzz: 2000 rounds with random play; stacks never go negative
  clock = 0; let bad = 0; const g = new BlackjackGame({ players: Array.from({ length: 8 }, (_, i) => ({ id: 'r' + i, stack: 1000 })), rounds: 2000, now }); g.start();
  for (let k = 0; k < 200000 && g.stage !== 'final'; k++) {
    if (g.stage === 'bet') { for (const s of g.seats) if (s.stack >= 10) g.bet(s.id, Math.min(200, Math.floor(s.stack / 10) * 10, 10 * (1 + Math.floor(Math.random() * 20)))); clock += 100; g.tick(); }
    else if (g.turn) { const L = g.legal(g.turn[0]); if (!L) { clock += 1000; g.tick(); continue; } const r = Math.random(); g.act(g.turn[0], r < .1 && L.split ? 'split' : r < .2 && L.double ? 'double' : r < .55 ? 'hit' : 'stand'); }
    else { clock += 1000; g.tick(); }
    if (g.seats.some(s => s.stack < 0)) bad++;
    for (const s of g.seats) if (s.stack < 10 && g.stage === 'settle') g.topUp(s.id, 500);
  }
  ok(bad === 0, 'bj fuzz: no negative stacks over ' + g.round + ' rounds'); ok(g.stage === 'final', 'bj fuzz finishes');
}
console.log('cards-test: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

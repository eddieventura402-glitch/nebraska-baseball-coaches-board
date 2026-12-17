// Shared card code for Texas Hold'em and Blackjack: deck, shuffle, 7-card hand ranking, pots and side pots.
// Plain JS, no DOM. Cards are 2-char strings: rank (23456789TJQKA) + suit (s h d c), e.g. 'As', 'Td'.
export const RANKS = '23456789TJQKA';
export const SUITS = 'shdc';
const rnd = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
export function freshDeck(decks = 1) { const d = []; for (let k = 0; k < decks; k++) for (const s of SUITS) for (const r of RANKS) d.push(r + s); return d; }
export function shuffled(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const rankOf = (c) => RANKS.indexOf(c[0]) + 2; // 2..14
export const suitOf = (c) => c[1];
export const isRed = (c) => c[1] === 'h' || c[1] === 'd';
export const fmtChips = (n) => Number(n || 0).toLocaleString('en-US');

// ---------- Hold'em hand ranking ----------
export const CATS = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
const NAME1 = { 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };
const PLURAL = { 2: 'Twos', 3: 'Threes', 4: 'Fours', 5: 'Fives', 6: 'Sixes', 7: 'Sevens', 8: 'Eights', 9: 'Nines', 10: 'Tens', 11: 'Jacks', 12: 'Queens', 13: 'Kings', 14: 'Aces' };
// Score a 5-card hand. Higher score = better hand. Returns { score, cat, ranks } (ranks = tiebreak order)
export function eval5(cs) {
  const rs = cs.map(rankOf).sort((a, b) => b - a);
  const flush = cs.every(c => c[1] === cs[0][1]);
  const uniq = [...new Set(rs)];
  let straightHi = 0;
  if (uniq.length === 5) { if (rs[0] - rs[4] === 4) straightHi = rs[0]; else if (rs[0] === 14 && rs[1] === 5) straightHi = 5; } // wheel A-2-3-4-5
  const cnt = {}; for (const r of rs) cnt[r] = (cnt[r] || 0) + 1;
  const groups = Object.entries(cnt).map(([r, n]) => [n, +r]).sort((a, b) => (b[0] - a[0]) || (b[1] - a[1]));
  let cat, ranks;
  if (straightHi && flush) { cat = 8; ranks = [straightHi]; }
  else if (groups[0][0] === 4) { cat = 7; ranks = [groups[0][1], groups[1][1]]; }
  else if (groups[0][0] === 3 && groups[1][0] === 2) { cat = 6; ranks = [groups[0][1], groups[1][1]]; }
  else if (flush) { cat = 5; ranks = rs; }
  else if (straightHi) { cat = 4; ranks = [straightHi]; }
  else if (groups[0][0] === 3) { cat = 3; ranks = groups.map(g => g[1]); }
  else if (groups[0][0] === 2 && groups[1][0] === 2) { cat = 2; ranks = groups.map(g => g[1]); }
  else if (groups[0][0] === 2) { cat = 1; ranks = groups.map(g => g[1]); }
  else { cat = 0; ranks = rs; }
  let score = cat; for (let i = 0; i < 5; i++) score = score * 15 + (ranks[i] || 0);
  return { score, cat, ranks };
}
// Best 5 of 5-7 cards
export function bestHand(cs) {
  if (!cs || cs.length < 5) return null;
  let best = null; const n = cs.length;
  const pick = (start, chosen) => {
    if (chosen.length === 5) { const e = eval5(chosen); if (!best || e.score > best.score) best = { ...e, cards: chosen.slice() }; return; }
    for (let i = start; i <= n - (5 - chosen.length); i++) { chosen.push(cs[i]); pick(i + 1, chosen); chosen.pop(); }
  };
  pick(0, []);
  return { ...best, name: handName(best) };
}
// Friendly label, e.g. "Two pair · Aces & Kings"
export function handName(h) {
  const r = h.ranks;
  switch (h.cat) {
    case 8: return r[0] === 14 ? 'Royal flush' : 'Straight flush · ' + NAME1[r[0]] + ' high';
    case 7: return 'Four of a kind · ' + PLURAL[r[0]];
    case 6: return 'Full house · ' + PLURAL[r[0]] + ' over ' + PLURAL[r[1]];
    case 5: return 'Flush · ' + NAME1[r[0]] + ' high';
    case 4: return 'Straight · ' + NAME1[r[0]] + ' high';
    case 3: return 'Three of a kind · ' + PLURAL[r[0]];
    case 2: return 'Two pair · ' + PLURAL[r[0]] + ' & ' + PLURAL[r[1]];
    case 1: return 'Pair of ' + PLURAL[r[0]];
    default: return NAME1[r[0]] + ' high';
  }
}
// Label for 2-4 cards (preflop / partial): pair or high card only
export function partialName(cs) {
  if (!cs?.length) return '';
  if (cs.length >= 5) return bestHand(cs).name;
  const rs = cs.map(rankOf).sort((a, b) => b - a); const cnt = {}; for (const x of rs) cnt[x] = (cnt[x] || 0) + 1;
  const g = Object.entries(cnt).map(([r, n]) => [n, +r]).sort((a, b) => (b[0] - a[0]) || (b[1] - a[1]));
  if (g[0][0] === 3) return 'Three of a kind · ' + PLURAL[g[0][1]];
  if (g[0][0] === 2 && g[1]?.[0] === 2) return 'Two pair · ' + PLURAL[g[0][1]] + ' & ' + PLURAL[g[1][1]];
  if (g[0][0] === 2) return 'Pair of ' + PLURAL[g[0][1]];
  return NAME1[rs[0]] + ' high';
}

// ---------- pots ----------
// contrib: { pid: total chips put in this hand }, live: array of pids still in the hand (not folded).
// Returns [{ amount, eligible: [pid] }], main pot first. Chips from folded players go into the pots they reached.
export function buildPots(contrib, live) {
  const ids = Object.keys(contrib).filter(id => contrib[id] > 0);
  const levels = [...new Set(ids.filter(id => live.includes(id)).map(id => contrib[id]))].sort((a, b) => a - b);
  const pots = []; let prev = 0;
  for (const lv of levels) {
    let amount = 0; for (const id of ids) amount += Math.max(0, Math.min(contrib[id], lv) - prev);
    const eligible = live.filter(id => contrib[id] >= lv);
    if (amount > 0) {
      const last = pots[pots.length - 1];
      if (last && last.eligible.length === eligible.length) last.amount += amount; else pots.push({ amount, eligible });
    }
    prev = lv;
  }
  // chips above the highest live level (folded players who put in more than any live player): add to the last pot
  let extra = 0; for (const id of ids) extra += Math.max(0, contrib[id] - prev);
  if (extra) { if (pots.length) pots[pots.length - 1].amount += extra; else pots.push({ amount: extra, eligible: live.slice() }); }
  return pots;
}
// Split each pot between the best hands. score: { pid: number }. order: pids starting left of the dealer button
// (odd chips go to the first winner in that order). Returns { won: {pid: chips}, pots: [{amount, eligible, winners}] }
export function awardPots(pots, score, order) {
  const won = {}; const out = [];
  for (const p of pots) {
    const best = Math.max(...p.eligible.map(id => score[id] ?? -1));
    const winners = order.filter(id => p.eligible.includes(id) && (score[id] ?? -1) === best);
    const share = Math.floor(p.amount / winners.length); let odd = p.amount - share * winners.length;
    for (const id of winners) { won[id] = (won[id] || 0) + share + (odd > 0 ? 1 : 0); odd--; }
    out.push({ ...p, winners });
  }
  return { won, pots: out };
}
// Uncalled bet: if one player put in more than anyone else, the extra goes back to them. Returns { pid, amount } or null.
export function uncalled(contrib) {
  const e = Object.entries(contrib).sort((a, b) => b[1] - a[1]);
  if (e.length < 1) return null; const top = e[0][1], second = e.length > 1 ? e[1][1] : 0;
  return top > second ? { pid: e[0][0], amount: top - second } : null;
}

// ---------- Blackjack scoring ----------
export const bjValue = (c) => { const r = rankOf(c); return r === 14 ? 11 : r > 10 ? 10 : r; };
// { total, soft } where soft = an ace still counted as 11
export function bjScore(cs) {
  let total = 0, aces = 0; for (const c of cs) { total += bjValue(c); if (c[0] === 'A') aces++; }
  while (total > 21 && aces) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}
export const isBlackjack = (cs) => cs.length === 2 && bjScore(cs).total === 21;

// Rule numbers for the card games. Tiny, loaded with the lobby; the tables themselves (holdem.js, blackjack.js) load only when a game starts.
export const HOLDEM = {
  start: 2000, rebuy: 1000,
  levels: [[10, 20], [25, 50], [50, 100], [100, 200]], handsPerLevel: 10, // blinds rise every 10 hands of the night, cap 100/200
  rebuyUntilHand: 30,           // the free rebuy is allowed during the first 3 blind levels (night hands 1-30). VERIFY with Eddie
  lengths: { short: 10, normal: 20, long: 30 }, // hands per game. VERIFY with Eddie
  turnMs: 30000, awayMs: 8000, streetMs: 900, runoutMs: 1500, showMs: 7000, foldWinMs: 3500,
};
export const blindsFor = (nightHand) => HOLDEM.levels[Math.min(HOLDEM.levels.length - 1, Math.floor(nightHand / HOLDEM.handsPerLevel))];

export const BJ = {
  start: 1000, topUp: 500, minBet: 10, maxBet: 200, step: 10, decks: 6, cutAt: 0.25, // reshuffle when 25% of the shoe is left. VERIFY
  lengths: { short: 5, normal: 8, long: 12 }, // rounds per game. VERIFY with Eddie
  betMs: 20000, turnMs: 15000, awayMs: 6000, dealMs: 900, dealerMs: 850, settleMs: 6000,
};


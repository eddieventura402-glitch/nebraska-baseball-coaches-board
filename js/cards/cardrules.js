// Rule numbers for the card games (from GAME NIGHT's card room, tuned for Bored Games solo play: no turn timers for you,
// quicker pacing between hands, blinds rise every 6 hands so a sit-and-go finishes in a sensible time).
export const HOLDEM = {
  start: 1000, rebuy: 0,
  levels: [[10, 20], [20, 40], [30, 60], [50, 100], [75, 150], [100, 200], [150, 300], [250, 500]], handsPerLevel: 6, // blinds rise every 6 hands
  rebuyUntilHand: 0, // no rebuys in solo play
  lengths: { short: 10, normal: 20, long: 30 }, // hands per game. VERIFY with Eddie
  turnMs: 3600000, awayMs: 8000, streetMs: 700, runoutMs: 1100, showMs: 3600, foldWinMs: 1600,
};
export const blindsFor = (nightHand) => HOLDEM.levels[Math.min(HOLDEM.levels.length - 1, Math.floor(nightHand / HOLDEM.handsPerLevel))];

export const BJ = {
  start: 1000, topUp: 0, minBet: 10, maxBet: 1000, step: 10, decks: 6, cutAt: 0.25, // reshuffle when 25% of the shoe is left
  lengths: { short: 5, normal: 8, long: 12 }, // rounds per game. VERIFY with Eddie
  betMs: 3600000, turnMs: 3600000, awayMs: 6000, dealMs: 650, dealerMs: 650, settleMs: 1800,
};


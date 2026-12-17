// Lobby bits for the card games (small, loaded with the lobby). The game screens are in cardui.js (lazy-loaded).
import { esc, ICON } from './art.js';
import { HOLDEM, BJ } from './games/cardrules.js';
export const CARD_GAMES = new Set(['holdem', 'blackjack']);
export const CHIP = '<svg class="chipi" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#ffc02e" stroke="#8a4f00" stroke-width="3"/><circle cx="20" cy="20" r="10.5" fill="none" stroke="#fff6b8" stroke-width="3" stroke-dasharray="5 3.2"/></svg>';
const LEN = { holdem: (k) => HOLDEM.lengths[k] + ' hands', blackjack: (k) => BJ.lengths[k] + ' rounds' };
const curLen = (s) => ['short', 'normal', 'long'].includes(s.settings.cardLen) ? s.settings.cardLen : 'normal';
const team = (s) => s.teamMode === 'teams' ? ' Team score is the average stack.' : '';
// TV lobby: "how it works" panel
export function cardHowTV(s) {
  const he = s.game === 'holdem';
  const items = he ? [
    [ICON.phone, 'Private cards', 'Your 2 cards show only on your phone. Fold, call or raise with big buttons.'],
    [ICON.bolt, 'Chips carry over', 'Everyone starts the night with ' + HOLDEM.start.toLocaleString('en-US') + ' play chips. Blinds start at 10/20 and go up every 10 hands.'],
    [ICON.trophy, 'Most chips wins', 'After the last hand the biggest stack is 1st. One free ' + HOLDEM.rebuy.toLocaleString('en-US') + '-chip rebuy early in the night.' + team(s)],
  ] : [
    [ICON.phone, 'Beat the dealer', 'Get closer to 21 than the dealer without going over. Blackjack pays 3 to 2.'],
    [ICON.bolt, 'Bet 10 to 200', BJ.start.toLocaleString('en-US') + ' play chips for the night, separate from Hold\'em. Double down, split once.'],
    [ICON.trophy, 'Most chips wins', 'After the last round the biggest stack is 1st. One free top-up to ' + BJ.topUp + ' if you run out.' + team(s)],
  ];
  return '<div class="setup ffa"><div class="sh"><div class="lbl">How ' + (he ? 'Texas Hold\'em' : 'Blackjack') + ' works</div><div class="hint">Play chips only · no real money</div></div><div class="how">'
    + items.map(([i, b, t]) => '<div>' + i + '<b>' + esc(b) + '</b><span>' + esc(t) + '</span></div>').join('') + '</div></div>';
}
export function cardSettingsTV(s) {
  const L = LEN[s.game]; const cur = curLen(s);
  return '<div class="settings"><div class="lbl">Game length</div><div class="seg">' + ['short', 'normal', 'long'].map(k => '<button class="' + (cur === k ? 'on' : '') + '" data-act="set-cardlen" data-v="' + k + '">' + ({ short: 'Short', normal: 'Normal', long: 'Long' })[k] + ' (' + L(k) + ')</button>').join('') + '</div></div>';
}
// Host phone lobby controls
export function cardHostPhone(s) {
  const L = LEN[s.game]; const cur = curLen(s);
  return '<div class="hint">' + (s.game === 'holdem' ? 'Hole cards stay private on each phone. Most chips after the last hand wins.' : 'Everyone plays against the dealer. Most chips after the last round wins.') + ' Play chips only.</div>'
    + '<div class="lbl small">Game length</div><div class="seg">' + ['short', 'normal', 'long'].map(k => '<button class="' + (cur === k ? 'on' : '') + '" data-act="cardlen" data-v="' + k + '">' + L(k) + '</button>').join('') + '</div>';
}

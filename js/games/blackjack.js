// Blackjack: you vs the dealer, play chips only. Start with 1,000 chips; your score is the chips you cash out with.
// Rules (from GAME NIGHT's tested table): 6 decks, blackjack pays 3:2, dealer stands on all 17s, double on your first
// two cards, split once, no insurance. Bets 10-1,000. Run out of chips and the game ends at 0.
import { BlackjackGame, BJ } from '../cards/blackjack.js';
import { bjScore } from '../cards/cards.js';
import { felt, card, chip, makeUI, label, fmt, CW } from '../cards/table.js';
export default {
  size: [600, 900],
  howto: ['You start with <b>1,000 chips</b>. Tap chips to bet, then <b>DEAL</b>', 'Get closer to <b>21</b> than the dealer without going over', '<b>Double</b> your bet for one more card, or <b>split</b> a pair', 'Tap <b>CASH OUT</b> any time between hands. Your chips are your score'],
  badges: [
    { id: 'bj', name: 'Natural', desc: 'Get a blackjack', test: (s) => s.blackjacks >= 1 },
    { id: 'k2', name: 'Double Up', desc: 'Cash out with 2,000+ chips', test: (s, sc) => sc >= 2000 },
    { id: 'k5', name: 'High Roller', desc: 'Cash out with 5,000+ chips', test: (s, sc) => sc >= 5000 },
    { id: 'k10', name: 'Whale', desc: 'Cash out with 10,000+ chips', test: (s, sc) => sc >= 10000 },
    { id: 'dbl', name: 'Doubled Down', desc: 'Win 3 doubled hands in one game', test: (s) => s.doubleWins >= 3 },
  ],
  create(api) {
    let clock = 0; const T = new BlackjackGame({ players: [{ id: 'you', stack: BJ.start }], rounds: 1e9, now: () => clock });
    const ui = makeUI(); let bet = 0, lastBet = 50, doubleWins = 0, wins = 0, maxStack = BJ.start, ended = false, flash = null, flashT = 0, seenSettle = 0;
    T.start(); api.setScore(BJ.start);
    const me = () => T.seat('you');
    function end() { if (ended) return; ended = true; api.over({ blackjacks: T.stats.blackjacks.you || 0, doubleWins, wins, maxStack }); }
    function press(id) {
      if (!id) return; api.sfx.tap(); const st = T.stage;
      if (st === 'bet') {
        if (id.startsWith('c')) { const v = +id.slice(1); if (bet + v <= Math.min(BJ.maxBet, me().stack)) { bet += v; api.sfx.brick(); } }
        else if (id === 'clear') bet = 0;
        else if (id === 'rebet') bet = Math.min(lastBet, me().stack, BJ.maxBet);
        else if (id === 'deal' && bet >= BJ.minBet) { lastBet = bet; T.bet('you', bet); bet = 0; }
        else if (id === 'cash') end();
      } else if (st === 'play') T.act('you', id);
    }
    return {
      input(e) {
        if (e.type === 'down') press(ui.hit(e.x, e.y));
        else if (e.type === 'key' && e.down) { const L = T.legal('you'); const k = { left: 'hit', right: 'stand', up: 'double', down: 'split', action: T.stage === 'bet' ? 'deal' : 'hit' }[e.key];
          if (T.stage === 'bet' && k === 'deal' && !bet) bet = Math.min(lastBet, me().stack); if (k && (T.stage === 'bet' || (L && L[k]))) press(k); }
      },
      update(dt) {
        if (ended) return; clock += dt * 1000; T.tick(); flashT = Math.max(0, flashT - dt);
        maxStack = Math.max(maxStack, me().stack); api.setScore(me().stack + (T.stage === 'bet' ? 0 : Object.values(T.hands.you || []).reduce((a, h) => a + (h.res ? 0 : h.bet), 0)));
        if (T.stage === 'settle' && T.results && seenSettle !== T.round) { seenSettle = T.round; const r = T.results.you;
          if (r) { for (const h of T.hands.you) if (h.doubled && (h.res === 'win')) doubleWins++; if (r.net > 0) { wins++; api.vibrate?.(30); api.sfx.cheer(); } else if (r.net < 0) api.sfx.whiff(); else api.sfx.tap();
            flash = r.net > 0 ? '+' + fmt(r.net) : r.net < 0 ? '−' + fmt(-r.net) : 'PUSH'; flashT = 1.6; } }
        if (T.stage === 'final' || (T.stage === 'bet' && me().stack < BJ.minBet)) { api.setScore(me().stack); end(); }
        api.hud('Round ' + T.round + ' · chips ' + fmt(me().stack));
      },
      draw(g) {
        felt(g, 600, 900); ui.begin(); const p = T.pub();
        g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '18px "Lilita One"'; g.fillText('BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON ALL 17s', 300, 352);
        // dealer
        const dn = p.dealer.length; p.dealer.forEach((c, i) => card(g, c, 300 - (dn * 62 + 22) / 2 + i * 62, 120, 1));
        if (dn) label(g, 'DEALER ' + (p.holeShown ? p.dealerTotal : p.dealerTotal + ' + ?'), 300, 98, { size: 20 });
        // your hand(s)
        const hs = p.hands.you || []; const n = hs.length;
        hs.forEach((h, k) => { const cx = n === 1 ? 300 : 160 + k * 280, w = h.cards.length * 40 + 44; const on = p.turn && p.turn[0] === 'you' && p.turn[1] === k;
          h.cards.forEach((c, i) => card(g, c, cx - w / 2 + i * 40, 400, 0.95, on ? '#ffd23f' : null));
          const sc = bjScore(h.cards); const res = h.res ? { win: 'WIN', blackjack: 'BLACKJACK!', push: 'PUSH', lose: 'LOSE', bust: 'BUST' }[h.res] : h.bust ? 'BUST' : '';
          label(g, (h.bj ? 'BLACKJACK' : sc.total + (sc.soft && sc.total < 21 && !res ? ' soft' : '')) + (res && res !== 'BLACKJACK!' ? '  ' + res : ''), cx, 552, { size: 20, color: res === 'WIN' || res === 'BLACKJACK!' ? '#ffd23f' : res && res !== 'PUSH' ? '#ff8aa0' : '#fff' });
          chip(g, cx, 600, 22, '#ff4f5e', null); g.fillStyle = '#fff'; g.font = '20px "Lilita One"'; g.fillText(fmt(h.bet) + (h.doubled ? ' (x2)' : ''), cx, 642); });
        // chips you hold
        g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '24px "Lilita One"'; chip(g, 40, 40, 20, '#ffd23f', null); g.fillText(fmt(me().stack), 70, 49);
        if (p.stage === 'bet') {
          ui.btn(g, 'cash', 430, 18, 152, 48, 'CASH OUT', { color: '#2ee6c8', fg: '#062b26', small: true });
          chip(g, 300, 520, 46, bet ? '#ff4f5e' : 'rgba(255,255,255,.15)', bet ? fmt(bet) : ''); g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '22px "Lilita One"'; g.fillText(bet ? 'Your bet' : 'Tap chips to bet', 300, 600);
          [[10, '#4f9bff'], [50, '#ff4f5e'], [100, '#10122b'], [500, '#9b7bff']].forEach(([v, c], i) => { const x = 105 + i * 130, ok = bet + v <= Math.min(BJ.maxBet, me().stack); g.globalAlpha = ok ? 1 : 0.35; chip(g, x, 700, 44, c, v); g.globalAlpha = 1; if (ok) ui.zone('c' + v, x - 48, 652, 96, 96); });
          ui.btn(g, bet ? 'clear' : 'rebet', 40, 790, 160, 70, bet ? 'CLEAR' : 'REBET ' + fmt(Math.min(lastBet, me().stack)), { color: 'rgba(255,255,255,.14)', fg: '#fff', small: true, off: !bet && me().stack < BJ.minBet });
          ui.btn(g, 'deal', 220, 790, 340, 70, 'DEAL', { off: bet < BJ.minBet });
        } else if (p.stage === 'play') {
          const L = T.legal('you') || {};
          ui.btn(g, 'hit', 30, 700, 260, 72, 'HIT', { off: !L.hit }); ui.btn(g, 'stand', 310, 700, 260, 72, 'STAND', { color: '#2ee6c8', fg: '#062b26', off: !L.stand });
          ui.btn(g, 'double', 30, 790, 260, 64, 'DOUBLE', { color: '#ffd23f', small: true, off: !L.double }); ui.btn(g, 'split', 310, 790, 260, 64, 'SPLIT', { color: '#9b7bff', fg: '#fff', small: true, off: !L.split });
        } else { g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '24px "Lilita One"'; g.fillText(p.stage === 'dealer' ? 'Dealer plays...' : '', 300, 760); }
        if (flashT > 0 && flash) { g.globalAlpha = Math.min(1, flashT * 2); g.textAlign = 'center'; g.font = '72px "Lilita One"'; g.strokeStyle = '#10122b'; g.lineWidth = 10; g.strokeText(flash, 300, 330); g.fillStyle = flash.startsWith('+') ? '#ffd23f' : flash === 'PUSH' ? '#fff' : '#ff8aa0'; g.fillText(flash, 300, 330); g.globalAlpha = 1; }
      },
    };
  },
};

// Texas Hold'em: you vs 3 computer players, play chips only. Everyone starts with 1,000; blinds rise every 6 hands.
// Knock everyone out to win the table (score 5,000 = all 4,000 chips + 1,000 bonus). Bust and you score by place.
// "Leave" ends the game with the chips in front of you. Bots estimate their odds by dealing out the rest of the hand
// a few hundred times, compare that to the price of calling, and each has its own style.
import { HoldemGame, HOLDEM } from '../cards/holdem.js';
import { bestHand, freshDeck } from '../cards/cards.js';
import { felt, card, chip, makeUI, label, fmt } from '../cards/table.js';

const BOTS = [
  { id: 'rocky', name: 'Rocky', style: 'Tight', color: '#4f9bff', loose: -0.05, aggr: 0.45, bluff: 0.03, pos: [86, 330] },
  { id: 'lucky', name: 'Lucky', style: 'Loose', color: '#ffd23f', loose: 0.09, aggr: 0.55, bluff: 0.08, pos: [300, 112] },
  { id: 'blaze', name: 'Blaze', style: 'Bold', color: '#ff4f5e', loose: 0.03, aggr: 1.15, bluff: 0.15, pos: [514, 330] },
];
const BY = Object.fromEntries(BOTS.map(b => [b.id, b]));
const PLACE = { 4: 0, 3: 250, 2: 750 };

// Chance this hand wins at showdown against `opp` random hands, by dealing out the rest many times
function equity(hole, board, opp, trials = 220) {
  const used = new Set(hole.concat(board)); const rest = freshDeck().filter(c => !used.has(c)); let win = 0;
  for (let t = 0; t < trials; t++) {
    const d = rest.slice(); const take = () => d.splice(Math.floor(Math.random() * d.length), 1)[0];
    const b = board.slice(); while (b.length < 5) b.push(take());
    const me = bestHand(hole.concat(b)).score; let best = 0, ties = 0;
    for (let o = 0; o < opp; o++) { const s = bestHand([take(), take()].concat(b)).score; if (s > best) { best = s; ties = 0; } if (s === best) ties++; }
    if (me > best) win++; else if (me === best) win += 1 / (ties + 1);
  }
  return win / trials;
}

export default {
  size: [600, 900],
  howto: ['You and 3 computer players start with <b>1,000 chips</b>. Blinds go up every 6 hands', 'Make the best 5-card hand from your <b>2 cards</b> and the <b>5 on the table</b>', '<b>Fold</b>, <b>check/call</b>, or <b>raise</b> (pick a size first). Rocky plays tight, Lucky plays loose, Blaze bluffs', 'Win every chip for <b>5,000 points</b>. Tap <b>LEAVE</b> to cash out with what you have'],
  badges: [
    { id: 'win', name: 'Table Captain', desc: 'Win the whole table', test: (s) => s.won },
    { id: 'boat', name: 'Boat Show', desc: 'Win a pot with a full house or better', test: (s) => s.bigHand },
    { id: 'bluff', name: 'Poker Face', desc: 'Win 5 pots where everyone folds to you', test: (s) => s.foldWins >= 5 },
    { id: 'shove', name: 'All In', desc: 'Win an all-in showdown', test: (s) => s.allinWins >= 1 },
    { id: 'k25', name: 'Chip Leader', desc: 'Hold 2,500 chips at once', test: (s) => s.peak >= 2500 },
  ],
  create(api) {
    let clock = 0;
    const T = new HoldemGame({ players: [{ id: 'you', stack: HOLDEM.start }, ...BOTS.map(b => ({ id: b.id, stack: HOLDEM.start }))], hands: 1e9, now: () => clock });
    const ui = makeUI(); let ended = false, think = null, size = 'min', banner = null, bannerT = 0, lastHand = 0, seenResult = 0, bustOrder = [], bustCheck = 0;
    const st = { won: false, bigHand: false, foldWins: 0, allinWins: 0, peak: HOLDEM.start, hands: 0 };
    T.start();
    const me = () => T.seat('you');
    function end(score) { if (ended) return; ended = true; api.setScore(score); api.over({ ...st, place: bustOrder.includes('you') ? 4 - bustOrder.indexOf('you') : st.won ? 1 : 0 }); }
    function botAct(id) {
      const b = BY[id], L = T.legal(id); if (!L) return; const h = T.hand;
      const opp = h.ids.filter(x => x !== id && !h.folded[x]).length;
      let e = equity(h.hole[id], h.board, Math.max(1, opp)) + b.loose + (Math.random() - 0.5) * 0.1;
      const fair = 1 / (opp + 1), pot = L.pot, r = Math.random();
      const sizeTo = (f) => Math.max(L.minTo, Math.min(L.maxTo, L.currentBet + Math.round(Math.max(h.blinds[1], pot * f) / 10) * 10));
      const strong = e > fair + 0.22, good = e > fair + 0.1;
      if (L.canCheck) {
        if (L.canRaise && ((strong && r < 0.45 + b.aggr * 0.35) || (good && r < b.aggr * 0.35) || r < b.bluff)) return T.act(id, 'raise', sizeTo(strong ? 0.75 : 0.5));
        return T.act(id, 'check');
      }
      const odds = L.toCall / (pot + L.toCall); const big = L.toCall > (L.toCall + T.seat(id).stack) * 0.45;
      if (L.canRaise && ((strong && r < b.aggr * 0.45) || r < b.bluff * 0.5)) return T.act(id, 'raise', sizeTo(e > 0.8 ? 1.2 : 0.7));
      if (e < odds - 0.03 || (big && e < Math.max(0.5, odds + 0.08))) return T.act(id, 'fold');
      return T.act(id, 'call');
    }
    function raiseTo(L) {
      const h = T.hand, pot = L.pot; const f = { min: 0, half: 0.5, pot: 1, all: 99 }[size];
      if (size === 'all') return L.maxTo; if (size === 'min') return L.minTo;
      return Math.max(L.minTo, Math.min(L.maxTo, L.currentBet + L.toCall + Math.round(pot * f / 10) * 10));
    }
    function press(id) {
      if (!id) return; api.sfx.tap();
      if (id === 'leave') return end(me().stack);
      if (id.startsWith('sz-')) { size = id.slice(3); return; }
      const L = T.legal('you'); if (!L) return;
      if (id === 'fold') T.act('you', 'fold'); else if (id === 'call') T.act('you', L.canCheck ? 'check' : 'call'); else if (id === 'raise' && L.canRaise) T.act('you', 'raise', raiseTo(L));
    }
    function onResult(h) {
      const r = h.result, won = r.won.you || 0, contrib = h.contrib.you || 0;
      const top = Object.entries(r.won).sort((a, b) => b[1] - a[1])[0]; const who = top[0], name = who === 'you' ? 'You' : BY[who].name;
      const hn = r.type === 'showdown' && r.hands[who] ? ' · ' + r.hands[who].name : '';
      banner = (who === 'you' ? 'You win ' : name + ' wins ') + fmt(top[1]) + hn; bannerT = r.type === 'showdown' ? 3.2 : 1.6;
      if (won > contrib) { api.sfx.cheer(); api.vibrate?.(25);
        if (r.type === 'fold') st.foldWins++;
        if (r.type === 'showdown') { if (r.hands.you && r.hands.you.cat >= 6) st.bigHand = true; if (h.allin.you || h.ids.some(x => x !== 'you' && h.allin[x] && !h.folded[x])) st.allinWins++; } }
      else if (contrib > 0 && !h.folded.you) api.sfx.whiff();
    }
    return {
      input(e) {
        if (e.type === 'down') press(ui.hit(e.x, e.y));
        else if (e.type === 'key' && e.down) press({ left: 'fold', right: 'call', up: 'raise', action: 'call' }[e.key]);
      },
      update(dt) {
        if (ended) return; clock += dt * 1000; bannerT = Math.max(0, bannerT - dt);
        const h = T.hand;
        // bots think for a moment (quicker once you're out of the hand)
        if (h && h.turn && h.turn !== 'you' && !T.wait) {
          if (!think || think.id !== h.turn || think.v !== T.v) think = { id: h.turn, v: T.v, at: clock + (h.folded.you ? 260 : 600 + Math.random() * 800) };
          if (clock >= think.at) { botAct(h.turn); think = null; }
        }
        if (h && h.no !== lastHand) { lastHand = h.no; st.hands++; size = 'min'; api.sfx.tap(); }
        T.tick();
        const h2 = T.hand; if (h2 && h2.result && seenResult !== h2.no) { seenResult = h2.no; onResult(h2); }
        // a seat is out once a new hand starts without it (or the game is over)
        if ((h2 && h2.no !== bustCheck) || T.stage === 'final') { bustCheck = h2 && h2.no; for (const s of T.seats) if (s.stack === 0 && !bustOrder.includes(s.id)) { bustOrder.push(s.id); if (s.id !== 'you') api.sfx.boom?.(); } }
        st.peak = Math.max(st.peak, me().stack);
        const live = T.seats.filter(s => s.stack > 0);
        if (bustOrder.includes('you')) { const place = 4 - bustOrder.indexOf('you'); return end(PLACE[place] ?? 0); }
        if (live.length === 1 && live[0].id === 'you' && (T.stage === 'final' || !T.wait)) { st.won = true; return end(me().stack + 1000); }
        const inPot = h2 && !h2.result ? (h2.contrib.you || 0) : 0;
        api.setScore(me().stack + inPot);
        const [sb, bb] = h2 ? h2.blinds : [10, 20];
        api.hud('Hand ' + (h2 ? h2.no : 1) + ' · blinds ' + sb + '/' + bb + ' · ' + live.length + ' left');
      },
      draw(g) {
        felt(g, 600, 900, '#1d6e5a'); ui.begin(); const h = T.hand; if (!h) return;
        const show = h.result ? h.result.reveal : [];
        // pot + board
        g.textAlign = 'center';
        if (T.pot()) { chip(g, 238, 300, 16, '#ff8a1f', null); g.fillStyle = '#fff'; g.font = '30px "Lilita One"'; g.textAlign = 'left'; g.fillText('Pot ' + fmt(T.pot()), 262, 311); g.textAlign = 'center'; }
        const winCards = h.result && h.result.type === 'showdown' ? (Object.entries(h.result.won).sort((a, b) => b[1] - a[1])[0] || [])[0] : null;
        const best = winCards && h.result.hands[winCards] ? h.result.hands[winCards].best : [];
        for (let i = 0; i < 5; i++) { const x = 300 - 165 + i * 66; if (h.board[i]) card(g, h.board[i], x, 340, 0.72, best.includes(h.board[i]) ? '#ffd23f' : null); else { g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 2; g.setLineDash([6, 6]); g.strokeRect(x + 2, 342, 56, 82); g.setLineDash([]); } }
        // bots
        for (const b of BOTS) {
          const s = T.seat(b.id), [x, y] = b.pos, inHand = h.ids.includes(b.id), folded = h.folded[b.id], out = s.stack === 0 && (!inHand || h.result || folded);
          g.globalAlpha = out ? 0.3 : folded ? 0.55 : 1;
          if (h.turn === b.id) { g.strokeStyle = '#ffd23f'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 40, 0, 7); g.stroke(); }
          g.fillStyle = b.color; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.fillStyle = '#10122b'; g.font = '32px "Lilita One"'; g.textAlign = 'center'; g.fillText(b.name[0], x, y + 11);
          g.fillStyle = '#fff'; g.font = '21px "Lilita One"'; g.fillText(b.name, x, y + 60); g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '17px "Lilita One"'; g.fillText(out ? 'Out' : fmt(s.stack), x, y + 81);
          if (inHand && !out) { const cs = show.includes(b.id) ? h.hole[b.id] : [null, null]; const cx = b.id === 'lucky' ? x + 52 : x - 38, cy = b.id === 'lucky' ? y - 36 : y - 118;
            cs.forEach((c, i) => card(g, c, cx + i * 30, cy, 0.5, winCards === b.id && best.includes(c) ? '#ffd23f' : null)); }
          g.globalAlpha = 1;
          if (h.last[b.id]) label(g, h.last[b.id], x, b.id === 'lucky' ? y + 112 : y + 112, { size: 17, color: h.last[b.id] === 'Fold' ? '#ffb3c0' : '#ffd23f' });
          if (h.bet[b.id]) { const bx = b.id === 'lucky' ? 222 : b.id === 'rocky' ? 152 : 448, by = b.id === 'lucky' ? 150 : 470; chip(g, bx, by, 13, '#ff4f5e', null); g.fillStyle = '#fff'; g.font = '17px "Lilita One"'; g.fillText(fmt(h.bet[b.id]), bx, by + 32); }
          if (h.button === b.id) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 32, y - 26, 13, 0, 7); g.fill(); g.fillStyle = '#10122b'; g.font = '16px "Lilita One"'; g.fillText('D', x + 32, y - 20); }
        }
        // you
        const mine = h.hole.you, inMine = h.ids.includes('you');
        if (inMine) { mine.forEach((c, i) => card(g, c, 300 - 92 + i * 96, 470, 1.05, winCards === 'you' && best.includes(c) ? '#ffd23f' : null));
          const all = mine.concat(h.board); const nm = h.folded.you ? 'Folded' : all.length >= 5 ? bestHand(all).name : mine[0][0] === mine[1][0] ? 'Pair' : mine[0][1] === mine[1][1] ? 'Suited' : '';
          if (h.folded.you) { g.fillStyle = 'rgba(14,16,40,.55)'; g.fillRect(200, 466, 200, 132); }
          if (nm) label(g, nm, 300, 628, { size: 20, color: '#2ee6c8' }); }
        if (h.bet.you) { chip(g, 300, 448, 13, '#ff4f5e', null); g.fillStyle = '#fff'; g.font = '17px "Lilita One"'; g.textAlign = 'left'; g.fillText(fmt(h.bet.you), 318, 455); }
        if (h.button === 'you') { g.fillStyle = '#fff'; g.beginPath(); g.arc(420, 488, 13, 0, 7); g.fill(); g.fillStyle = '#10122b'; g.font = '16px "Lilita One"'; g.textAlign = 'center'; g.fillText('D', 420, 494); }
        g.textAlign = 'left'; chip(g, 34, 36, 18, '#ffd23f', null); g.fillStyle = '#fff'; g.font = '26px "Lilita One"'; g.fillText(fmt(me().stack), 60, 46);
        ui.btn(g, 'leave', 470, 16, 112, 46, 'LEAVE', { color: 'rgba(255,255,255,.16)', fg: '#fff', small: true });
        // actions
        const L = T.legal('you');
        if (L) {
          const rt = L.canRaise ? raiseTo(L) : 0;
          [['min', 'Min'], ['half', '½ Pot'], ['pot', 'Pot'], ['all', 'All in']].forEach(([k, t], i) => ui.btn(g, 'sz-' + k, 30 + i * 137, 668, 128, 46, t, { color: size === k ? '#ffd23f' : 'rgba(255,255,255,.14)', fg: size === k ? '#1a0c00' : '#fff', small: true, off: !L.canRaise }));
          ui.btn(g, 'fold', 30, 740, 160, 84, 'FOLD', { color: 'rgba(255,255,255,.16)', fg: '#fff' });
          ui.btn(g, 'call', 205, 740, 190, 84, L.canCheck ? 'CHECK' : (L.allinCall ? 'ALL IN ' : 'CALL ') + fmt(L.toCall), { color: '#2ee6c8', fg: '#062b26', small: !L.canCheck });
          ui.btn(g, 'raise', 410, 740, 160, 84, L.canRaise ? (rt === L.maxTo ? 'ALL IN' : (L.currentBet ? 'RAISE ' : 'BET ') + fmt(rt)) : 'RAISE', { small: true, off: !L.canRaise });
        } else if (!h.result && inMine && !h.folded.you) { g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '24px "Lilita One"'; g.fillText(h.turn ? BY[h.turn]?.name + ' is thinking...' : '', 300, 780); }
        else if (h.folded.you && !h.result) { g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '22px "Lilita One"'; g.fillText('You folded. Next hand soon', 300, 780); }
        if (bannerT > 0 && banner) { g.globalAlpha = Math.min(1, bannerT * 3); label(g, banner, 300, 268, { size: 26, color: banner.startsWith('You') ? '#ffd23f' : '#fff', bg: 'rgba(10,12,32,.8)', pad: 16 }); g.globalAlpha = 1; }
      },
    };
  },
};

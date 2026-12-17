// Screens for the card games: TV table (Texas Hold'em, Blackjack), phone controllers, final screens and lobby bits.
// Original drawn art: card faces and suits are inline SVG (no emoji, no fonts with suit glyphs). Play chips only.
import { avatar, esc, ICON } from './art.js';
import { sfx } from './sfx.js';
import { nightBoard, finButtons } from './flow.js';
import { HOLDEM, BJ } from './games/cardrules.js';
import { CHIP } from './cardlobby.js';
// Loaded with import() only when a card game starts (see tv.js / phone.js), so the lobby stays light.
const fmt = (n) => Number(n || 0).toLocaleString('en-US');

const SUIT = {
  s: '<path d="M50 5C39 24 12 37 12 60c0 13 10 22 22 22 7 0 12-3 14-8-1 9-5 15-11 21h26c-6-6-10-12-11-21 2 5 7 8 14 8 12 0 22-9 22-22C88 37 61 24 50 5z"/>',
  h: '<path d="M50 92C23 70 7 55 7 34 7 19 18 8 31 8c9 0 15 4 19 11 4-7 10-11 19-11 13 0 24 11 24 26 0 21-16 36-43 58z"/>',
  d: '<path d="M50 4 87 50 50 96 13 50z"/>',
  c: '<circle cx="50" cy="27" r="19"/><circle cx="27" cy="57" r="19"/><circle cx="73" cy="57" r="19"/><path d="M43 55h14l7 40H36z"/>',
};
export const suitSvg = (s) => '<svg viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">' + SUIT[s] + '</svg>';
const RL = (r) => r === 'T' ? '10' : r;
const SNAME = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' }, RNAME = { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', T: '10' };
export function cardHTML(c, cls = '') {
  if (!c) return '<div class="pc back ' + cls + '" aria-label="face-down card"></div>';
  const red = c[1] === 'h' || c[1] === 'd';
  return '<div class="pc ' + (red ? 'red' : 'blk') + ' ' + cls + '" aria-label="' + (RNAME[c[0]] || c[0]) + ' of ' + SNAME[c[1]] + '"><span class="tl"><b>' + RL(c[0]) + '</b>' + suitSvg(c[1]) + '</span><span class="pip">' + suitSvg(c[1]) + '</span></div>';
}
const slot = (cls = '') => '<div class="pc slot ' + cls + '"></div>';
const STREET = { preflop: 'PRE-FLOP', flop: 'THE FLOP', turn: 'THE TURN', river: 'THE RIVER', showdown: 'SHOWDOWN' };
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : '';
const first = (n) => String(n || '').split(' ')[0];
const MODEL = { ffa: 'Free-for-all', '1v1': 'Heads-up 1v1', teams: '2v2 · <span class="red-t">Red</span> vs <span class="blue-t">Blue</span>' };
const RES = { blackjack: 'BLACKJACK', win: 'WIN', push: 'PUSH', lose: 'LOSE', bust: 'BUST' };
// countdown helper: deadlines are on the host clock; s.now is the host time when the state was sent
function clockFrom(s, t) { return { at: t && t.deadlineAt ? Date.now() + (t.deadlineAt - s.now) : 0, total: (t && t.turnMs) || 1 }; }
const secsLeft = (ck) => ck.at ? Math.max(0, Math.ceil((ck.at - Date.now()) / 1000)) : 0;
function paintTimers(root, ck) {
  const left = ck.at ? Math.max(0, ck.at - Date.now()) : 0;
  for (const el of root.querySelectorAll('[data-secs]')) el.textContent = Math.ceil(left / 1000) + 's';
  for (const el of root.querySelectorAll('[data-bar]')) el.style.width = Math.max(0, Math.min(100, left / ck.total * 100)) + '%';
}
function winnersText(t, w) {
  const ids = Object.keys(t.result?.won || {}).filter(id => t.result.won[id] > 0);
  if (!ids.length) return '';
  const names = ids.map(id => esc(w[id]?.name || '?'));
  return names.join(' & ') + (ids.length > 1 ? ' split ' : ' wins ') + fmt(ids.reduce((a, id) => a + t.result.won[id], 0));
}

const byId = (s) => Object.fromEntries(s.players.map(q => [q.id, q]));
const brand = '<div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div>';
// ======================= TV =======================
export function mountCardTV(stage, room) {
  let ck = { at: 0, total: 1 }; let cueKey = '';
  const onClick = (e) => { const b = e.target.closest('[data-cact]'); if (b && b.dataset.cact === 'endgame') room.cardEndSoon?.(); };
  stage.addEventListener('click', onClick);
  const iv = setInterval(() => { if (!document.hidden) paintTimers(stage, ck); }, 250);
  function cue(s) {
    const t = s.play.table; const key = s.play.game === 'holdem' ? t.hand + (t.street || '') + (t.result ? 'r' : '') : t.round + t.stage;
    if (key === cueKey) return; cueKey = key;
    if (s.play.game === 'holdem') { if (t.result) sfx.correct(); else sfx.whoosh(); }
    else if (t.stage === 'settle') sfx.correct(); else if (t.stage === 'bet' || t.stage === 'play') sfx.whoosh();
  }
  function update(s) {
    const t = s.play?.table; if (!t) return;
    ck = clockFrom(s, t);
    stage.innerHTML = s.play.game === 'holdem' ? holdemTV(s) : bjTV(s);
    paintTimers(stage, ck); cue(s);
  }
  function destroy() { clearInterval(iv); stage.removeEventListener('click', onClick); }
  return { update, destroy };
}
function tvHead(s, pills) {
  const p = s.play;
  return '<header class="th ph"><div class="hleft">' + brand + '<div class="pill">ROOM <b>' + esc(s.code) + '</b></div></div><div class="hright">' + pills.map(x => '<div class="pill">' + x + '</div>').join('')
    + '<div class="pill">' + MODEL[p.mode] + '</div>'
    + (p.endingSoon ? '<div class="pill warn">Last ' + (p.game === 'holdem' ? 'hand' : 'round') + '</div>' : '<button class="pill endg" data-cact="endgame">Finish after this ' + (p.game === 'holdem' ? 'hand' : 'round') + '</button>') + '</div></header>';
}
function plate(q, stack, teams, extra = '') {
  return '<div class="ct-plate' + (teams && q.team ? ' ' + q.team : '') + '">' + avatar(q, 60, { teamRing: teams }) + '<div class="pt"><div class="nm">' + esc(q.name) + '</div><div class="ch">' + CHIP + fmt(stack) + '</div></div>' + extra + '</div>';
}
function holdemTV(s) {
  const p = s.play, t = p.table, w = byId(s), teams = p.mode === 'teams';
  const n = t.seats.length; const CX = 920, CY = 450, RX = 790, RY = 362;
  const inHand = new Set(t.ids || []);
  let seats = '', bets = '';
  t.seats.forEach((st, i) => {
    const q = w[st.id] || { name: '?', id: st.id }; const a = (90 + i * 360 / n) * Math.PI / 180; const cos = Math.cos(a), sin = Math.sin(a);
    const x = CX + RX * cos, y = CY + RY * sin; const top = y < CY - 60;
    const live = inHand.has(st.id) && !t.folded?.[st.id]; const shown = t.shown?.[st.id];
    const hole = shown ? '<div class="ct-hole face">' + shown.map(c => cardHTML(c, 'mini')).join('') + '</div>' : live ? '<div class="ct-hole">' + cardHTML(null, 'mini') + cardHTML(null, 'mini') + '</div>' : '<div class="ct-hole empty"></div>';
    const turn = t.turn === st.id && !t.result;
    let tag = '';
    if (t.result?.won?.[st.id] > 0) tag = '<div class="ct-tag win">WINS ' + fmt(t.result.won[st.id]) + '</div>';
    else if (t.folded?.[st.id] && inHand.has(st.id)) tag = '<div class="ct-tag">FOLDED</div>';
    else if (t.allin?.[st.id]) tag = '<div class="ct-tag gold">ALL IN</div>';
    else if (!inHand.has(st.id) && t.hand) tag = '<div class="ct-tag">' + (st.out ? 'LEFT' : st.stack > 0 ? 'NEXT HAND' : 'OUT OF CHIPS') + '</div>';
    else if (t.last?.[st.id]) tag = '<div class="ct-tag soft">' + esc(t.last[st.id]) + '</div>';
    const hn = t.result?.hands?.[st.id] ? '<div class="ct-hn">' + esc(t.result.hands[st.id].name) + '</div>' : '';
    const pl = plate(q, st.stack, teams, turn ? '<div class="turntag">' + esc(first(q.name).toUpperCase()) + '\'S TURN · <span data-secs></span></div><div class="ct-timer"><i data-bar></i></div>' : '');
    seats += '<div class="ct-seat' + (turn ? ' turn' : '') + (!live && inHand.has(st.id) ? ' folded' : '') + (!inHand.has(st.id) ? ' idle' : '') + '" style="left:' + x.toFixed(0) + 'px;top:' + y.toFixed(0) + 'px">'
      + (top ? pl + hole + tag + hn : hole + pl + tag + hn) + '</div>';
    const b = t.bets?.[st.id]; if (b > 0 && !t.result) bets += '<div class="ct-bet" style="left:' + (CX + RX * .6 * cos).toFixed(0) + 'px;top:' + (CY + RY * .56 * sin).toFixed(0) + 'px">' + CHIP + fmt(b) + '</div>';
    if (t.button === st.id) { const a2 = a + 0.2; bets += '<div class="ct-dealer" style="left:' + (CX + RX * .74 * Math.cos(a2)).toFixed(0) + 'px;top:' + (CY + RY * .7 * Math.sin(a2)).toFixed(0) + 'px">D</div>'; }
  });
  const board = Array.from({ length: 5 }, (_, i) => t.board?.[i] ? cardHTML(t.board[i], 'big') : slot('big')).join('');
  const head = t.result ? '<div class="street win">' + winnersText(t, w) + '</div>' : '<div class="street">' + (STREET[t.street] || '') + '</div>';
  const pots = t.result && t.pots?.length > 1 ? '<div class="ct-pots">' + t.pots.map((x, i) => (i ? 'Side pot ' : 'Main pot ') + fmt(x.amount) + ' → ' + x.winners.map(id => esc(first(w[id]?.name))).join(' & ')).join(' · ') + '</div>' : '';
  const center = '<div class="ct-center">' + head + '<div class="board">' + board + '</div><div class="pot">' + CHIP + 'POT ' + fmt(t.pot || 0) + '</div>' + pots + '</div>';
  const foot = '<div class="ct-foot">Play chips only · Blinds go up every 10 hands (next ' + t.nextBlinds.join(' / ') + ') · 30 s to act</div>';
  return '<div class="ctv">' + tvHead(s, ['Texas Hold\'em · Hand <b>' + t.hand + '</b> of ' + t.totalHands, 'Blinds <b>' + t.blinds.join(' / ') + '</b>'])
    + '<div class="feltwrap"><div class="rail"></div><div class="felt"></div>' + center + bets + seats + foot + '</div></div>';
}
function bjHand(h, cls) {
  const res = h.res ? '<div class="cb-res ' + h.res + '">' + RES[h.res] + (h.res === 'win' || h.res === 'blackjack' ? ' +' + fmt(h.pay - h.bet) : h.res === 'push' ? '' : ' -' + fmt(h.bet)) + '</div>' : '';
  const tot = '<div class="cb-tot' + (h.bust ? ' bust' : h.bj ? ' bj' : '') + '">' + (h.bj ? 'BJ' : h.total) + (h.soft && h.total < 21 && !h.done ? '<small>soft</small>' : '') + '</div>';
  return '<div class="cb-hand ' + cls + '"><div class="cb-cards">' + h.cards.map(c => cardHTML(c, 'mini')).join('') + '</div>' + tot + res + '</div>';
}
function bjTV(s) {
  const p = s.play, t = p.table, w = byId(s), teams = p.mode === 'teams';
  const n = t.seats.length; const CX = 920, CY = 120, RX = 810, RY = 640;
  const turnId = t.turn ? t.turn[0] : null;
  let seats = '';
  t.seats.forEach((st, i) => {
    const q = w[st.id] || { name: '?', id: st.id }; const deg = n === 1 ? 90 : 158 - i * (136 / (n - 1)); const a = deg * Math.PI / 180;
    const x = CX + RX * Math.cos(a), y = CY + RY * Math.sin(a);
    const hs = t.hands?.[st.id]; const turn = turnId === st.id;
    let mid = '';
    if (hs) mid = '<div class="cb-hands' + (hs.length > 1 ? ' two' : '') + '">' + hs.map((h, k) => bjHand(h, turn && t.turn[1] === k ? 'act' : '')).join('') + '</div>';
    else if (t.stage === 'bet') mid = '<div class="cb-wait">' + (t.bets[st.id] ? 'BET IN' : st.stack < BJ.minBet ? 'OUT OF CHIPS' : 'BETTING...') + '</div>';
    else mid = '<div class="cb-wait">' + (st.out ? 'LEFT' : 'SITTING OUT') + '</div>';
    const bet = hs ? hs.reduce((a, h) => a + h.bet, 0) : t.bets[st.id];
    const chip = bet ? '<div class="cb-bet">' + CHIP + fmt(bet) + '</div>' : '<div class="cb-bet empty"></div>';
    const pl = plate(q, st.stack, teams, turn ? '<div class="turntag">' + esc(first(q.name).toUpperCase()) + '\'S TURN · <span data-secs></span></div><div class="ct-timer"><i data-bar></i></div>' : '');
    seats += '<div class="cb-seat' + (turn ? ' turn' : '') + (!hs && t.stage !== 'bet' ? ' idle' : '') + '" style="left:' + x.toFixed(0) + 'px;top:' + y.toFixed(0) + 'px">' + mid + chip + pl + '</div>';
  });
  const dealer = t.dealer.length ? t.dealer.map(c => cardHTML(c, 'big')).join('') : slot('big') + slot('big');
  const dt = t.dealer.length ? '<div class="cb-tot big' + (t.dealerTotal > 21 ? ' bust' : t.dealerBJ ? ' bj' : '') + '">' + (t.dealerBJ ? 'BLACKJACK' : t.dealerTotal > 21 ? 'BUST ' + t.dealerTotal : (t.holeShown ? '' : 'SHOWS ') + t.dealerTotal) + '</div>' : '';
  const msg = t.stage === 'bet' ? 'PLACE YOUR BETS ON YOUR PHONE · <span data-secs></span>' : t.stage === 'play' ? (turnId ? esc((w[turnId]?.name || '').toUpperCase()) + ' IS PLAYING' : 'DEALING...') : t.stage === 'dealer' ? 'DEALER PLAYS' : 'ROUND OVER';
  return '<div class="ctv bjv">' + tvHead(s, ['Blackjack · Round <b>' + t.round + '</b> of ' + t.totalRounds, 'Bets <b>' + BJ.minBet + ' – ' + BJ.maxBet + '</b>'])
    + '<div class="feltwrap"><div class="bjrail"></div><div class="bjfelt"></div>'
    + '<div class="cb-dealer"><div class="street">DEALER</div><div class="cb-dcards">' + dealer + '</div>' + dt + '</div>'
    + '<div class="cb-msg">' + msg + '</div><div class="cb-rules">BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON ALL 17s' + (t.reshuffled ? ' · NEW SHOE' : '') + '</div>'
    + seats + '</div></div>';
}
// TV final screen (same layout as the other games' final screens)
export function cardFinalTV(s) {
  const p = s.play; const w = byId(s); const ranked = p.ranked || p.players;
  let win = '';
  if (p.mode === 'teams' && p.teams) { const t = p.teams; const wn = t.redPlace === t.bluePlace ? null : t.redPlace === 1 ? 'red' : 'blue'; win = wn ? '<div class="winner ' + wn + '">' + cap(wn) + ' team wins!</div>' : '<div class="winner">It\'s a tie!</div>'; }
  else { const f = ranked.filter(id => p.place?.[id] === 1).map(id => w[id]?.name).filter(Boolean); win = '<div class="winner">' + esc(f.join(' & ')) + (f.length > 1 ? ' tie!' : ' wins!') + '</div>'; }
  const rows = ranked.map(id => { const q = w[id]; if (!q) return ''; return '<li class="' + (p.place[id] === 1 ? 'first' : '') + '"><span class="rk">' + p.place[id] + '</span>' + avatar(q, 56, { teamRing: p.mode === 'teams' }) + '<span class="nm">' + esc(q.name) + '<small>' + fmt(p.stacks?.[id]) + ' chips</small></span><span class="pt">+' + fmt(p.pts[id]) + '</span></li>'; }).join('');
  const tsc = p.teams ? '<div class="tscore"><div class="r"><span>RED TEAM</span><b>' + (p.teams.redPlace === 1 ? '1st' : '2nd') + '</b><em>' + (s.flow === 'night' ? '+' + p.teams.red + ' each' : '') + '</em></div><div class="b"><span>BLUE TEAM</span><b>' + (p.teams.bluePlace === 1 ? '1st' : '2nd') + '</b><em>' + (s.flow === 'night' ? '+' + p.teams.blue + ' each' : '') + '</em></div></div>' : '';
  const t = p.table || {};
  const sub = p.game === 'holdem' ? '<div class="lbl">' + (t.handsPlayed || 0) + ' hands · stacks carry to the next Hold\'em game' + (t.biggest ? ' · biggest pot ' + fmt(t.biggest.n) : '') + '</div>' : '<div class="lbl">' + (t.round || 0) + ' rounds · stacks carry to the next Blackjack game</div>';
  return '<div class="triv"><header class="th"><div class="hleft">' + brand + '<div class="tag">' + (p.game === 'holdem' ? 'TEXAS HOLD\'EM' : 'BLACKJACK') + '</div></div><div class="hright"><div class="pill">ROOM <b>' + esc(s.code) + '</b></div></div></header>'
    + '<div class="stand pop"><div class="lbl">Final results · ' + (s.flow === 'night' ? 'points added to tonight' : 'play chips only') + '</div>' + win + sub + tsc + '<ol class="rank">' + rows + '</ol>'
    + nightBoard(s, 40) + finButtons(s, 'Play again') + '</div></div>';
}

// ======================= Phone =======================
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
let toastT = 0;
function ctoast(text) { let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = text; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2400); }
const ERR = { 'not-your-turn': 'Not your turn yet', 'too-little': 'Raise is too small', 'too-much': 'Not enough chips', 'cannot-raise': 'You can only call or fold here', 'cannot-check': 'You need to call or fold', 'not-enough': 'Not enough chips for that bet', 'bad-amount': 'Bets are 10 to 200', 'not-betting': 'Betting is closed', 'cannot-double': 'Can\'t double now', 'cannot-split': 'Can\'t split now' };
export function mountCardPhone(root, { send, getState }) {
  let { st, you } = getState(); const id = st.play.id; const game = st.play.game; const me = you.pid; const HE = game === 'holdem';
  const ui = { betAmt: null, raiseTo: null, turnKey: '', sliding: false, pending: false, ck: { at: 0, total: 1 }, cueKey: '', errN: null };
  root.innerHTML = '<div class="bg"></div><div class="stage play cards' + (st.mode === 'notv' ? ' nt' : '') + '"><div class="top"><div class="brand"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="pill roompill" data-rnd></div></div><div class="netbar hidden"></div><div class="cp" data-body></div></div>';
  const body = root.querySelector('[data-body]'); const rnd = root.querySelector('[data-rnd]');
  const act = (a, extra = {}) => { send({ t: 'act', a, ...extra }); sfx.tap(); buzz(20); };
  const onClick = (e) => {
    const b = e.target.closest('[data-cact]'); if (!b || b.disabled) return; const a = b.dataset.cact, v = b.dataset.v;
    const L = you.cards?.legal; const t = st.play.table;
    switch (a) {
      case 'fold': case 'check': case 'call': case 'allin': case 'rebuy': case 'hit': case 'stand': case 'double': case 'split': case 'topup': case 'unbet': case 'endgame': act(a); break;
      case 'raise': if (L) act('raise', { to: ui.raiseTo ?? L.minTo }); break;
      case 'half': case 'potsize': if (L) { const pot = L.pot + (L.toCall || 0); const add = a === 'half' ? Math.round(pot / 2) : pot; setRaise(Math.max(L.minTo, Math.min(L.maxTo, L.currentBet + add))); } break;
      case 'chip': { const s = mySeat(); const cur = ui.betAmt ?? 0; ui.betAmt = Math.min(BJ.maxBet, Math.floor((s?.stack || 0) / 10) * 10, cur + Number(v)); sfx.tap(); render(); break; }
      case 'clear': ui.betAmt = 0; render(); break;
      case 'bet': if (ui.betAmt >= BJ.minBet) act('bet', { amount: ui.betAmt }); break;
    }
  };
  const onInput = (e) => { if (e.target.matches('[data-slider]')) { setRaise(Number(e.target.value), true); } };
  const down = (e) => { if (e.target.matches('[data-slider]')) ui.sliding = true; };
  const up = () => { if (ui.sliding) { ui.sliding = false; if (ui.pending) { ui.pending = false; render(); } } };
  root.addEventListener('click', onClick); root.addEventListener('input', onInput); root.addEventListener('pointerdown', down);
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const iv = setInterval(() => { if (!document.hidden) paintTimers(root, ui.ck); }, 250);
  function mySeat() { return st.play.table?.seats.find(x => x.id === me); }
  function setRaise(to, fromSlider) {
    const L = you.cards?.legal; if (!L) return; ui.raiseTo = Math.max(L.minTo, Math.min(L.maxTo, Math.round(to)));
    const lab = root.querySelector('[data-raiselbl]'); if (lab) lab.textContent = raiseLabel(L);
    const sl = root.querySelector('[data-slider]'); if (sl && !fromSlider) sl.value = ui.raiseTo; if (sl) sl.style.setProperty('--p', ((ui.raiseTo - L.minTo) / Math.max(1, L.maxTo - L.minTo) * 100).toFixed(1) + '%');
  }
  function raiseLabel(L) { const to = ui.raiseTo ?? L.minTo; return to >= L.maxTo ? 'all in ' + fmt(L.maxTo) : (L.currentBet === 0 ? fmt(to) : 'to ' + fmt(to)); }
  function update(s, y) { st = s; you = y; if (ui.sliding) { ui.pending = true; return; } render(); }
  function cue() {
    const t = st.play.table; const c = you.cards || {};
    const myTurn = HE ? t.turn === me && !t.result : t.turn?.[0] === me;
    const key = (HE ? t.hand + ':' + (t.result ? 'r' : '') : t.round + t.stage) + (myTurn ? 'T' + (HE ? t.street : t.turn[1]) : '');
    if (key === ui.cueKey) return; ui.cueKey = key;
    if (myTurn) { sfx.beep(true); buzz(80); return; }
    if (HE && t.result) { const won = t.result.won?.[me]; if (won > 0) sfx.correct(); else if (c.hole && !t.folded?.[me]) sfx.wrong(); }
    if (!HE && t.stage === 'settle' && t.results?.[me]) { const n = t.results[me].net; if (n > 0) sfx.correct(); else if (n < 0) sfx.wrong(); }
  }
  function render() {
    const t = st.play.table; if (!t) return;
    ui.ck = clockFrom(st, t);
    rnd.innerHTML = HE ? 'HOLD\'EM · HAND <b>' + t.hand + '</b>/' + t.totalHands : 'BLACKJACK · <b>' + t.round + '</b>/' + t.totalRounds;
    const e = you.cards?.err; if (e && ui.errN !== null && e.n !== ui.errN) ctoast(ERR[e.text] || e.text); ui.errN = e ? e.n : 0;
    body.innerHTML = HE ? holdemPhone() : bjPhone();
    if (HE) { const L = you.cards?.legal; if (L) setRaise(ui.raiseTo ?? L.minTo); }
    paintTimers(root, ui.ck); cue();
  }
  function meCard(stack, sub) {
    const q = st.players.find(p => p.id === me) || { name: '?' };
    return '<div class="cp-me' + (q.team && st.play.mode === 'teams' ? ' ' + q.team : '') + '">' + avatar(q, 46) + '<div class="cp-mt"><div class="nm">' + esc(q.name) + '</div><div class="tm">' + sub + '</div></div><div class="cp-stack"><div class="k">' + (stack == null ? 'WATCHING' : 'YOUR CHIPS') + '</div><div class="v">' + (stack == null ? '' : CHIP + fmt(stack)) + '</div></div></div>';
  }
  const bar = (cls, text, timer) => '<div class="cp-bar ' + cls + '"><span class="t">' + text + '</span>' + (timer ? '<span class="s" data-secs></span>' : '') + '</div>' + (timer ? '<div class="cp-tbar"><i data-bar></i></div>' : '');
  function others(tiles) { return tiles.length ? '<div class="cp-seats">' + tiles.join('') + '</div>' : ''; }
  function tile(q, line, cls = '') { return '<div class="cp-tile ' + cls + '">' + avatar(q, 28, { teamRing: st.play.mode === 'teams' }) + '<div><b>' + esc(q.name) + '</b><small>' + line + '</small></div></div>'; }
  const hostEnd = () => you.host ? '<button class="btn ghost cp-end" data-cact="endgame"' + (st.play.endingSoon ? ' disabled' : '') + '>' + (st.play.endingSoon ? 'Last ' + (HE ? 'hand' : 'round') + ' now' : 'Finish after this ' + (HE ? 'hand' : 'round')) + '</button>' : '';
  // ---------- Hold'em ----------
  function holdemPhone() {
    const t = st.play.table, c = you.cards || {}, w = byId(st), seat = mySeat(), L = c.legal;
    const q = w[me] || {}; const teamSub = st.play.mode === 'teams' && q.team ? '<span class="' + q.team + '-t">' + cap(q.team).toUpperCase() + ' TEAM</span>' : 'Blinds ' + t.blinds.join(' / ');
    const tk = t.hand + (t.street || '') + t.currentBet; if (tk !== ui.turnKey) { ui.turnKey = tk; ui.raiseTo = null; }
    let b;
    if (t.result) { const won = t.result.won?.[me]; b = won > 0 ? bar('win', 'You win ' + fmt(won) + '!') : bar('info', winnersText(t, w) || 'Hand over'); }
    else if (t.turn === me) b = bar('turn', 'Your turn to act', true);
    else if (t.turn) b = bar('wait', 'Waiting for ' + esc(first(w[t.turn]?.name)), true);
    else b = bar('wait', t.street === 'preflop' ? 'Shuffling up...' : 'Dealing...');
    const inHand = new Set(t.ids || []);
    const tiles = t.seats.filter(x => x.id !== me).map(x => {
      const p = w[x.id] || { name: '?' }; let line;
      if (t.result?.won?.[x.id] > 0) line = '<em class="g">wins ' + fmt(t.result.won[x.id]) + '</em>';
      else if (t.shown?.[x.id]) line = '<span class="mini2">' + t.shown[x.id].map(cc => cardHTML(cc, 'tiny')).join('') + '</span>';
      else if (!inHand.has(x.id)) line = x.stack > 0 ? fmt(x.stack) + ' · next hand' : 'out of chips';
      else if (t.folded?.[x.id]) line = 'Folded';
      else if (t.allin?.[x.id]) line = '<em class="g">All in</em>';
      else line = fmt(x.stack) + (t.bets?.[x.id] ? ' · bet ' + fmt(t.bets[x.id]) : '');
      return tile(p, line + (t.button === x.id ? ' <i class="dbtn">D</i>' : ''), (t.turn === x.id && !t.result ? 'turn' : '') + (t.folded?.[x.id] || !inHand.has(x.id) ? ' dim' : ''));
    });
    const board = Array.from({ length: 5 }, (_, i) => t.board?.[i] ? cardHTML(t.board[i], 'bd') : slot('bd')).join('');
    const table = '<div class="cp-table"><div class="mt-h"><span>' + (t.result ? 'HAND ' + t.hand + ' OVER' : STREET[t.street] || '') + '</span><span class="pot">POT ' + fmt(t.pot || 0) + '</span></div><div class="cp-board">' + board + '</div>' + others(tiles) + '</div>';
    let hole;
    if (c.hole) hole = '<div class="cp-hole' + (t.folded?.[me] ? ' folded' : '') + '"><div class="hl">YOUR HOLE CARDS' + (t.button === me ? ' <i class="dbtn">D</i>' : '') + '</div><div class="holes">' + c.hole.map(cc => cardHTML(cc, 'hole')).join('') + '</div><div class="priv">' + ICON.lock + ' Only you can see these</div><div class="hand">' + esc(c.label || '') + '</div></div>';
    else if (c.rebuy) hole = '<div class="cp-hole msg"><div class="hl">OUT OF CHIPS</div><p>You get one free rebuy tonight.</p><button class="btn gold cp-rebuy" data-cact="rebuy">' + CHIP + ' Free rebuy · ' + fmt(HOLDEM.rebuy) + ' chips</button></div>';
    else if (seat && seat.stack === 0) hole = '<div class="cp-hole msg"><div class="hl">OUT OF CHIPS</div><p>No rebuys left' + (inHand.has(me) ? '' : '') + '. Cheer on the table!</p></div>';
    else if (seat) hole = '<div class="cp-hole msg"><div class="hl">NEXT HAND</div><p>You\'re dealt in next hand.</p></div>';
    else hole = '<div class="cp-hole msg"><div class="hl">WATCHING</div><p>You\'re watching this game. Jump in next game!</p></div>';
    let ctl = '';
    if (seat) {
      const can = !!L; const cr = can && L.canRaise;
      const callLbl = !can ? 'CALL' : L.canCheck ? 'CHECK' : L.allinCall ? 'ALL IN' : 'CALL';
      const callSub = !can || L.canCheck ? '' : '<small>' + fmt(L.toCall) + '</small>';
      ctl = '<div class="cp-raise' + (cr ? '' : ' off') + '"><button class="amt" data-cact="half"' + (cr ? '' : ' disabled') + '>½ POT</button>'
        + '<input type="range" data-slider aria-label="Raise amount" min="' + (cr ? L.minTo : 0) + '" max="' + (cr ? L.maxTo : 1) + '" step="5" value="' + (cr ? (ui.raiseTo ?? L.minTo) : 0) + '"' + (cr ? '' : ' disabled') + '>'
        + '<button class="amt" data-cact="allin"' + (cr ? '' : ' disabled') + '>ALL IN</button></div>'
        + '<div class="cp-acts"><button class="fold" data-cact="fold"' + (can ? '' : ' disabled') + '>FOLD</button>'
        + '<button class="call" data-cact="' + (can && L.canCheck ? 'check' : 'call') + '"' + (can ? '' : ' disabled') + '>' + callLbl + callSub + '</button>'
        + '<button class="raise" data-cact="raise"' + (cr ? '' : ' disabled') + '>' + (can && L.currentBet === 0 ? 'BET' : 'RAISE') + '<small data-raiselbl>' + (cr ? raiseLabel(L) : '') + '</small></button></div>';
    }
    return meCard(seat ? seat.stack : null, teamSub) + b + '<div class="cp-scroll">' + table + hole + hostEnd() + '</div>' + ctl + '<div class="ex">Play chips only</div>';
  }
  // ---------- Blackjack ----------
  function bjPhone() {
    const t = st.play.table, c = you.cards || {}, w = byId(st), seat = mySeat(), L = c.legal; const q = w[me] || {};
    const mine = t.hands?.[me]; const myTurn = t.turn?.[0] === me;
    const teamSub = st.play.mode === 'teams' && q.team ? '<span class="' + q.team + '-t">' + cap(q.team).toUpperCase() + ' TEAM</span>' : 'Bets ' + BJ.minBet + ' – ' + BJ.maxBet;
    if (t.stage !== 'bet') ui.betAmt = null; else if (ui.betAmt == null) ui.betAmt = Math.min(seat?.lastBet || BJ.minBet, Math.floor((seat?.stack || 0) / 10) * 10, BJ.maxBet);
    let b;
    if (t.stage === 'bet') b = t.bets[me] ? bar('info', 'Bet in · waiting for the table', true) : seat && seat.stack >= BJ.minBet ? bar('turn', 'Place your bet', true) : bar('wait', 'Betting', true);
    else if (t.stage === 'play') b = myTurn ? bar('turn', 'Your turn' + (mine?.length > 1 ? ' · hand ' + (t.turn[1] + 1) : ''), true) : bar('wait', t.turn ? esc(first(w[t.turn[0]]?.name)) + ' is playing' : 'Dealing...', !!t.turn);
    else if (t.stage === 'dealer') b = bar('wait', t.dealerBJ ? 'Dealer has blackjack' : 'Dealer plays');
    else { const r = t.results?.[me]; b = !r ? bar('info', 'Round over') : r.net > 0 ? bar('win', 'You win +' + fmt(r.net) + '!') : r.net < 0 ? bar('lose', 'You lose ' + fmt(-r.net)) : bar('info', 'Push · bet back'); }
    const dealer = '<div class="cp-table bj"><div class="mt-h"><span>DEALER</span><span class="pot">' + (t.dealer.length ? (t.dealerBJ ? 'BLACKJACK' : (t.holeShown ? '' : 'SHOWS ') + t.dealerTotal) : 'STANDS ON 17') + '</span></div><div class="cp-board dl">' + (t.dealer.length ? t.dealer.map(cc => cardHTML(cc, 'bd')).join('') : slot('bd') + slot('bd')) + '</div>'
      + others(t.seats.filter(x => x.id !== me).map(x => { const p = w[x.id] || { name: '?' }; const hs = t.hands?.[x.id]; let line;
        if (hs) line = hs.map(h => h.res ? '<em class="' + (h.res === 'win' || h.res === 'blackjack' ? 'g' : h.res === 'push' ? '' : 'r') + '">' + RES[h.res] + '</em>' : (h.bj ? 'BJ' : h.total) + (h.bust ? ' bust' : '')).join(' / ') + ' · ' + fmt(hs.reduce((a, h) => a + h.bet, 0));
        else line = t.stage === 'bet' ? (t.bets[x.id] ? 'bet in ' + fmt(t.bets[x.id]) : x.stack < BJ.minBet ? 'out of chips' : 'betting...') : 'sitting out';
        return tile(p, line, (t.turn?.[0] === x.id ? 'turn' : '') + (!hs && t.stage !== 'bet' ? ' dim' : '')); })) + '</div>';
    let hand;
    if (mine) hand = '<div class="cp-bjh' + (mine.length > 1 ? ' two' : '') + '"><div class="hl">YOUR HAND' + (mine.length > 1 ? 'S' : '') + '</div><div class="hands">' + mine.map((h, k) => '<div class="bjh' + (myTurn && t.turn[1] === k ? ' act' : '') + '"><div class="cards">' + h.cards.map(cc => cardHTML(cc, mine.length > 1 ? 'mid' : 'hole')).join('') + '</div><div class="sum"><b class="' + (h.bust ? 'r' : h.bj ? 'g' : '') + '">' + (h.bj ? 'Blackjack!' : h.bust ? 'Bust ' + h.total : (h.soft && h.total < 21 ? 'Soft ' : '') + h.total) + '</b><span>' + CHIP + fmt(h.bet) + (h.doubled ? ' · doubled' : '') + '</span>' + (h.res ? '<em class="' + h.res + '">' + RES[h.res] + '</em>' : '') + '</div></div>').join('') + '</div></div>';
    else if (t.stage === 'bet' && t.bets[me]) hand = '<div class="cp-bjh msg"><div class="hl">BET IN</div><div class="betbig">' + CHIP + fmt(t.bets[me]) + '</div><p>Cards come when everyone has bet.</p></div>';
    else if (t.stage === 'bet') hand = '<div class="cp-bjh msg"><div class="hl">PLACE YOUR BET</div><div class="betbig">' + CHIP + fmt(ui.betAmt || 0) + '</div><p>Tap chips to add. ' + BJ.minBet + ' to ' + BJ.maxBet + ' a hand.</p></div>';
    else hand = '<div class="cp-bjh msg"><div class="hl">SITTING OUT</div><p>' + (seat ? 'You\'re in next round.' : 'You\'re watching this game.') + '</p></div>';
    let ctl = '';
    if (seat && t.stage === 'bet') {
      if (c.topup) ctl = '<div class="cp-acts one"><button class="raise" data-cact="topup">FREE TOP-UP<small>to ' + BJ.topUp + ' chips</small></button></div>';
      else if (seat.stack < BJ.minBet) ctl = '<div class="hint center">Out of chips for this game. Cheer on the table!</div>';
      else if (t.bets[me]) ctl = '<div class="cp-acts one"><button class="call" data-cact="unbet">CHANGE BET</button></div>';
      else ctl = '<div class="cp-chips">' + [10, 50, 100].map(v => '<button class="cchip c' + v + '" data-cact="chip" data-v="' + v + '"' + ((ui.betAmt || 0) + v > Math.min(BJ.maxBet, seat.stack) && (ui.betAmt || 0) >= Math.min(BJ.maxBet, Math.floor(seat.stack / 10) * 10) ? ' disabled' : '') + '>+' + v + '</button>').join('') + '<button class="cchip clr" data-cact="clear">Clear</button></div>'
        + '<div class="cp-acts one"><button class="raise" data-cact="bet"' + ((ui.betAmt || 0) >= BJ.minBet ? '' : ' disabled') + '>BET ' + fmt(ui.betAmt || 0) + '</button></div>';
    } else if (seat && mine) {
      const on = (k) => L && L[k] ? '' : ' disabled';
      ctl = '<div class="cp-acts four"><button class="call" data-cact="hit"' + on('hit') + '>HIT</button><button class="fold" data-cact="stand"' + on('stand') + '>STAND</button><button class="raise" data-cact="double"' + on('double') + '>DOUBLE</button><button class="purple" data-cact="split"' + on('split') + '>SPLIT</button></div>';
    }
    return meCard(seat ? seat.stack : null, teamSub) + b + '<div class="cp-scroll">' + dealer + hand + hostEnd() + '</div>' + ctl + '<div class="ex">Play chips only · Blackjack pays 3 to 2</div>';
  }
  function destroy() { clearInterval(iv); root.removeEventListener('click', onClick); root.removeEventListener('input', onInput); root.removeEventListener('pointerdown', down); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }
  render();
  return { id, update, destroy, onRt() {} };
}
// Phone final screen
export function cardFinalPhone(s, you) {
  const p = s.play; const w = byId(s); const ranked = p.ranked || p.players; let win;
  if (p.mode === 'teams' && p.teams) win = p.teams.redPlace === p.teams.bluePlace ? 'It\'s a tie!' : (p.teams.redPlace === 1 ? 'Red Team' : 'Blue Team') + ' wins!';
  else { const f = ranked.filter(id => p.place?.[id] === 1).map(id => w[id]?.name).filter(Boolean); win = f.join(' & ') + (f.length > 1 ? ' tie!' : ' wins!'); }
  let h = '<div class="standings pop"><div class="lbl">' + (p.game === 'holdem' ? 'Texas Hold\'em' : 'Blackjack') + ': final · most chips</div><div class="winner">' + esc(win) + '</div>';
  if (p.teams) h += '<div class="tscore"><div class="r"><span>RED</span><b>' + (p.teams.redPlace === 1 ? '1st' : '2nd') + '</b></div><div class="b"><span>BLUE</span><b>' + (p.teams.bluePlace === 1 ? '1st' : '2nd') + '</b></div></div>' + (s.flow === 'night' ? '<div class="hint center">Every player on a team gets the team\'s place points</div>' : '');
  h += '<ol class="rank">' + ranked.map(id => { const q = w[id] || { name: '?' }; return '<li class="' + (id === you.pid ? 'me' : '') + '"><span class="rk">' + p.place[id] + '</span>' + avatar(q, 36, { teamRing: p.mode === 'teams' }) + '<span class="nm">' + esc(q.name) + '<small class="dt">' + fmt(p.stacks?.[id]) + ' chips</small></span><span class="pt">+' + fmt(p.pts[id]) + '</span></li>'; }).join('') + '</ol>';
  h += '<div class="hint center">Your chips carry to the next ' + (p.game === 'holdem' ? 'Hold\'em' : 'Blackjack') + ' game tonight. Play chips only.</div>';
  h += nightBoard(s, 28);
  if (you.host) h += finButtons(s, 'Play again'); else h += '<div class="wait">' + (s.flow === 'night' ? 'Points added to Game Night. ' : '') + 'Waiting for the host...</div>';
  return h + '</div>';
}

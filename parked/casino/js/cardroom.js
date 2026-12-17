// Room glue for the card games (Texas Hold'em, Blackjack). The Room (engine.js) calls these hooks; the tables
// themselves live in games/holdem.js and games/blackjack.js. Chip stacks for the night live in room.s.chips:
// Hold'em and Blackjack stacks are kept separate (Eddie's brief), and both reset only when a new night starts.
// Only the small rule numbers load with the lobby; the table code is fetched when a game starts (dynamic import).
import { HOLDEM, BJ } from './games/cardrules.js';
const fmtChips = (n) => Number(n || 0).toLocaleString('en-US');

export const CARD_GAMES = new Set(['holdem', 'blackjack']);
export const CARD_LENGTHS = { holdem: HOLDEM.lengths, blackjack: BJ.lengths };
export function chips(s) { s.chips ||= { holdem: {}, bj: {}, nightHand: 0, rebuy: {}, topup: {} }; return s.chips; }
const stackOf = (s, game, pid) => { const c = chips(s); return game === 'holdem' ? (c.holdem[pid] ?? HOLDEM.start) : (c.bj[pid] ?? BJ.start); };
export const canRebuy = (s, pid) => { const c = chips(s); return !c.rebuy[pid] && c.nightHand < HOLDEM.rebuyUntilHand; };
export const canTopUp = (s, pid) => !chips(s).topup[pid];

export function cardCanStart(room) {
  const s = room.s; if (!CARD_GAMES.has(s.game)) return null;
  const pp = room.participants().filter(p => p.connected);
  if (s.game === 'holdem') {
    const ok = pp.filter(p => stackOf(s, 'holdem', p.id) > 0 || canRebuy(s, p.id));
    if (ok.length < 2) return pp.length < 2 ? "Texas Hold'em needs at least 2 players" : "Not enough players with chips left for Texas Hold'em";
    if (pp.length > 8) return 'Max 8 at the table';
  } else {
    const ok = pp.filter(p => stackOf(s, 'bj', p.id) >= BJ.minBet || canTopUp(s, p.id));
    if (!ok.length) return 'Nobody has chips left for Blackjack';
  }
  return null;
}

export async function cardStart(room) {
  if (room._cardLoading) return; room._cardLoading = true;
  let mod; try { mod = room.s.game === 'holdem' ? await import('./games/holdem.js') : await import('./games/blackjack.js'); } finally { room._cardLoading = false; }
  if (room.s.phase !== 'lobby' || !CARD_GAMES.has(room.s.game) || cardCanStart(room)) return room.sync();
  const s = room.s; const c = chips(s); const parts = room.participants().slice(0, 8);
  const players = parts.map(p => ({ id: p.id, team: s.teamMode === 'teams' ? p.team : null, stack: stackOf(s, s.game === 'holdem' ? 'holdem' : 'bj', p.id) }));
  const len = ['short', 'normal', 'long'].includes(s.settings.cardLen) ? s.settings.cardLen : 'normal';
  const now = () => room.now();
  const game = s.game === 'holdem'
    ? new mod.HoldemGame({ players, hands: HOLDEM.lengths[len], nightHand: c.nightHand, now })
    : new mod.BlackjackGame({ players, rounds: BJ.lengths[len], now });
  // busted Hold'em players with a free rebuy left get it automatically at the start of a game. VERIFY with Eddie
  if (s.game === 'holdem') for (const p of players) if (p.stack <= 0 && canRebuy(s, p.id)) { game.seat(p.id).stack = HOLDEM.rebuy; c.rebuy[p.id] = true; }
  if (s.game === 'blackjack') for (const p of players) if (p.stack < BJ.minBet && canTopUp(s, p.id)) { game.seat(p.id).stack = BJ.topUp; c.topup[p.id] = true; }
  s.phase = 'play'; for (const p of room.livePlayers()) p.ready = false;
  s.play = { id: Math.random().toString(36).slice(2, 8), game: s.game, mode: s.teamMode, players: players.map(p => p.id), teamOf: Object.fromEntries(players.map(p => [p.id, p.team])), stage: 'live', len };
  room.cardEndSoon = () => cardEndSoon(room);
  room.cards = { game, kind: s.game, err: {}, loop: setInterval(() => cardTick(room), 200) };
  game.setConnected(connectedMap(room)); game.start();
  publish(room); room.sync();
}
function connectedMap(room) { const s = room.s; return Object.fromEntries(s.play.players.map(id => [id, !!s.players[id]?.connected && !s.players[id]?.left])); }
// Copy table stacks back to the night's chip store only at safe points (no chips in the middle of a hand),
// so a host refresh never loses chips: an interrupted hand is simply void.
function saveChips(room) {
  const s = room.s, g = room.cards.game, c = chips(s);
  if (room.cards.kind === 'holdem') {
    const h = g.hand; const safe = !h || h.result || g.stage === 'final';
    if (safe) for (const st of g.seats) c.holdem[st.id] = st.stack;
    c.nightHand = Math.max(c.nightHand, g.nightHand);
  } else {
    const safe = g.stage === 'bet' || g.stage === 'settle' || g.stage === 'final';
    if (safe) for (const st of g.seats) c.bj[st.id] = st.stack;
  }
}
function publish(room) { const g = room.cards.game; room.s.play.table = g.pub(); saveChips(room); }
export function cardTick(room) {
  const cg = room.cards; if (!cg) return; const s = room.s; const g = cg.game;
  const cm = connectedMap(room); g.setConnected(cm);
  for (const id of s.play.players) if (s.players[id]?.left && !g.seat(id)?.out) g.setOut(id);
  const changed = g.tick();
  if (g.stage === 'final') return finishCards(room);
  if (changed || cg.connKey !== JSON.stringify(cm)) { cg.connKey = JSON.stringify(cm); publish(room); room.sync(); }
}
// Player actions. m: { t: 'act', a, to?, amount? }
export function cardAct(room, pid, m) {
  const cg = room.cards; if (!cg || room.s.phase !== 'play') return; const g = cg.game; const s = room.s; let err = null;
  const a = String(m.a || '');
  if (a === 'endgame') { if (s.players[pid]?.host) cardEndSoon(room); return; }
  if (cg.kind === 'holdem') {
    if (a === 'rebuy') { if (!canRebuy(s, pid)) err = 'No free rebuy left'; else if (g.rebuy(pid, HOLDEM.rebuy)) { chips(s).rebuy[pid] = true; chips(s).holdem[pid] = HOLDEM.rebuy; } else err = 'Rebuy after this hand'; }
    else err = g.act(pid, a, m.to);
  } else {
    if (a === 'bet') err = g.bet(pid, m.amount);
    else if (a === 'unbet') err = g.unbet(pid);
    else if (a === 'topup') { if (!canTopUp(s, pid)) err = 'Top-up already used tonight'; else if (g.topUp(pid, BJ.topUp)) { chips(s).topup[pid] = true; chips(s).bj[pid] = BJ.topUp; } else err = 'Top up when you are out of chips'; }
    else err = g.act(pid, a);
  }
  if (err) cg.err[pid] = { text: err, n: (cg.err[pid]?.n || 0) + 1 };
  if (g.stage === 'final') return finishCards(room);
  publish(room);
}
// Host: finish the game after the current hand / round
export function cardEndSoon(room) {
  const cg = room.cards; if (!cg) return; const g = cg.game;
  if (cg.kind === 'holdem') { g.totalHands = Math.min(g.totalHands, g.handsPlayed + (g.hand && !g.hand.result ? 1 : 0)); if (!g.hand) g.finish(); }
  else { g.totalRounds = Math.min(g.totalRounds, g.round); if (g.stage === 'bet' && !Object.keys(g.bets).length) g.finish(); }
  room.s.play.endingSoon = true; publish(room); room.sync();
  if (g.stage === 'final') finishCards(room);
}
export function cardStop(room) { if (room.cards) { clearInterval(room.cards.loop); room.cards = null; } }
function finishCards(room) {
  const s = room.s, n = s.night, cg = room.cards, g = cg.game, p = s.play;
  publish(room); cardStop(room);
  const rank = g.ranking(); const { place, pts, teams } = room._award(rank, p.mode, p.teamOf);
  room._bank(pts, teams);
  let winner = { pids: rank.filter(r => place[r.id] === 1).map(r => r.id) };
  if (teams) { p.teams = teams; const w = teams.redPlace === teams.bluePlace ? 'tie' : teams.redPlace === 1 ? 'red' : 'blue'; winner = { team: w, pids: w === 'tie' ? [] : p.players.filter(id => p.teamOf[id] === w) }; }
  const st = n.stats; st.cards ||= { pot: null, bjWin: null, bj: {} };
  if (cg.kind === 'holdem') { if (g.biggest && (!st.cards.pot || g.biggest.n > st.cards.pot.n)) st.cards.pot = { pid: g.biggest.pid, n: g.biggest.n }; }
  else { const b = g.stats.bigWin; if (b && (!st.cards.bjWin || b.n > st.cards.bjWin.n)) st.cards.bjWin = { pid: b.pid, n: b.n }; for (const [id, k] of Object.entries(g.stats.blackjacks)) st.cards.bj[id] = (st.cards.bj[id] || 0) + k; }
  n.games++; n.log.push({ game: p.game, mode: p.mode, at: room.now(), winner, players: rank.length });
  p.stage = 'final'; p.ranked = rank.map(r => r.id); p.place = place; p.pts = pts; p.stacks = Object.fromEntries(rank.map(r => [r.id, r.key]));
  room.event({ kind: 'final' }); room.sync();
}
// Private part of the state for one phone (hole cards never go to the TV or other phones)
export function cardPrivate(room, pid) {
  const cg = room.cards; const s = room.s; if (!cg || !s.play || !s.play.players.includes(pid)) return null;
  const g = cg.game; const out = { ...g.priv(pid), err: cg.err[pid] || null };
  const st = g.seat(pid);
  if (cg.kind === 'holdem') out.rebuy = !!st && st.stack === 0 && canRebuy(s, pid);
  else out.topup = !!st && st.stack < BJ.minBet && canTopUp(s, pid) && !(g.hands[pid] || []).some(h => !h.res);
  return out;
}
// Game Night results: highlights and awards from the card games
export function cardHighlights(room, hl, awards, pub) {
  const s = room.s, c = s.night.stats.cards; if (!c) return;
  if (c.pot && s.players[c.pot.pid]) hl.push({ key: 'chips', game: 'holdem', title: "BIGGEST HOLD'EM POT", value: fmtChips(c.pot.n) + ' chips', who: s.players[c.pot.pid].name, detail: "Texas Hold'em · play chips" });
  if (c.bjWin && s.players[c.bjWin.pid]) hl.push({ key: 'cards', game: 'blackjack', title: 'BIGGEST BLACKJACK WIN', value: '+' + fmtChips(c.bjWin.n) + ' chips', who: s.players[c.bjWin.pid].name, detail: 'Blackjack · one round' });
  const ch = chips(s); let lead = null; for (const [id, v] of Object.entries(ch.holdem)) if (s.players[id] && v > HOLDEM.start && (!lead || v > lead.v)) lead = { id, v };
  if (lead) awards.push({ key: 'chips', game: 'holdem', title: 'Chip Leader', who: pub(s.players[lead.id]), detail: fmtChips(lead.v) + ' chips' });
  let bjl = null; for (const [id, v] of Object.entries(c.bj || {})) if (s.players[id] && v > 0 && (!bjl || v > bjl.v)) bjl = { id, v };
  if (bjl) awards.push({ key: 'cards', game: 'blackjack', title: 'Twenty-One Ace', who: pub(s.players[bjl.id]), detail: bjl.v + (bjl.v === 1 ? ' blackjack' : ' blackjacks') });
}

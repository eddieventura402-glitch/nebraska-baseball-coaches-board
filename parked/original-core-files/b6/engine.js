import { RallySim } from './games/rally.js';
import { HopSim } from './games/hop.js';
let SledMod = null; // Sled Dash sim is lazy-loaded (dynamic import) the first time Sled Dash starts, so the lobby stays light
const loadSled = () => SledMod ? Promise.resolve(SledMod) : import('./games/sled.js').then(m => (SledMod = m));
// Host-authoritative room engine. Runs only on the host device (TV page or host phone in No-TV mode).
// Plain JS, no DOM: everything about players, teams, scores and the trivia game lives here.
export const CONFIG = {
  maxPlayers: 8,
  placePoints: [10, 8, 6, 5, 4, 3, 2, 1], // Game Night points by finishing place (every game); team games: each member gets the team's place points
  nightLengths: [3, 5, 7],
  trivia: {
    questionChoices: [5, 8, 10], defaultQuestions: 8,
    timerChoices: [15, 20, 30], defaultTimer: 20,
    introMs: 3200, revealMs: 5500, standingsMs: 5000,
    basePoints: 500, speedPoints: 500, raceBonus: 250, raceEvery: 4,
  },
  pingMs: 3000, dropAfterMs: 9000,
};
export const GAMES = [
  { id: 'trivia', name: 'Family Trivia', tag: 'All ages', ready: true },
  { id: 'holdem', name: "Texas Hold'em", tag: 'Casino · chips', ready: false },
  { id: 'blackjack', name: 'Blackjack', tag: 'Casino · chips', ready: false },
  { id: 'rally', name: 'Neon Rally', tag: '1v1 or 2v2 · 4 max', short: '1v1 · 2v2', ready: true, modes: ['1v1', 'teams'], max: 4 },
  { id: 'hop', name: 'Glow Hopper', tag: 'Tap to fly · up to 8', short: 'Up to 8', ready: true },
  { id: 'sled', name: 'Sled Dash', tag: 'Steer downhill · up to 8', short: 'Up to 8', ready: true },
];
export const LEVELS = ['easy', 'medium', 'hard'];
const OLD_LEVEL = { kid: 'easy', teen: 'medium', adult: 'hard' };
export const normLevel = (x) => LEVELS.includes(x) ? x : (OLD_LEVEL[x] || 'medium');
const rnd = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
export function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'Player';

export class Room {
  constructor({ code, mode, bank, send, save, now = () => Date.now() }) {
    this.code = code; this.mode = mode; this.bank = bank; this._send = send; this._save = save; this.now = now;
    this.conns = new Map();   // connId -> pid
    this.lastSeen = new Map();
    this.listeners = new Set();
    this.s = {
      code, mode, phase: 'lobby', game: 'trivia', teamMode: 'ffa',
      players: {}, order: [], duel: [],
      settings: { questions: CONFIG.trivia.defaultQuestions, timer: CONFIG.trivia.defaultTimer, level: 'medium', length: 'normal' },
      flow: 'night', nightLen: 5,
      night: { points: {}, last: {}, team: { red: 0, blue: 0 }, teamWins: { red: 0, blue: 0 }, games: 0, log: [],
        stats: { correct: {}, answered: {}, bestStreak: null, fastest: null, raceWins: {} } },
      trivia: null, usedQ: [], startedAt: now(),
    };
    this.pinger = setInterval(() => this._ping(), CONFIG.pingMs);
  }
  // ---------- persistence (host refresh) ----------
  snapshot() { return JSON.parse(JSON.stringify(this.s)); }
  restore(snap) {
    this.s = snap; this.s.code = this.code; this.s.mode = this.mode;
    for (const p of Object.values(this.s.players)) p.connected = false;
    this.s.flow ||= 'night'; this.s.nightLen ||= 5; this.s.night.last ||= {};
    this.s.settings = { length: 'normal', ...this.s.settings }; this.s.settings.level = normLevel(this.s.settings.level);
    if (this.s.phase === 'play') { this.s.phase = 'lobby'; this.s.play = null; this.event({ kind: 'error', text: 'The game was interrupted by a refresh. Back in the lobby.' }); }
    if (this.s.phase === 'trivia' && this.s.trivia) {
      const t = this.s.trivia;
      if (t.stage === 'question') { t.deadline = this.now() + t.timer * 1000; this._arm(t.timer * 1000, () => this._reveal()); }
      else if (t.stage !== 'final') this._advanceSoon(1500);
    }
    this.sync();
  }
  // ---------- connections ----------
  onConnect(connId) { this.lastSeen.set(connId, this.now()); }
  onClose(connId) {
    const pid = this.conns.get(connId); this.conns.delete(connId); this.lastSeen.delete(connId);
    if (pid && this.s.players[pid] && ![...this.conns.values()].includes(pid)) { this.s.players[pid].connected = false; this._fixHost(); this.sync(); }
  }
  _ping() {
    const t = this.now();
    for (const [c, seen] of this.lastSeen) {
      if (c === 'local') continue;
      if (t - seen > CONFIG.dropAfterMs) { this.onDrop?.(c); this.onClose(c); continue; }
      this._send(c, { t: 'ping', n: t });
    }
  }
  onMessage(connId, m) {
    if (!m || typeof m !== 'object') return;
    this.lastSeen.set(connId, this.now());
    if (m.t === 'pong') return;
    if (m.t === 'in') { const pid = this.conns.get(connId); if (pid && this.rt) this.rt.sim.setInput(pid, m); return; }
    if (m.t === 'hello') return this._hello(connId, m);
    const pid = this.conns.get(connId); const p = pid && this.s.players[pid];
    if (!p) return this._send(connId, { t: 'reject', reason: 'not-joined' });
    switch (m.t) {
      case 'team': if (this.s.phase === 'lobby' && this.s.teamMode === 'teams' && (m.team === 'red' || m.team === 'blue')) { p.team = m.team; p.ready = false; } break;
      case 'ready': if (this.s.phase === 'lobby') p.ready = !!m.v; break;
      case 'level': if (LEVELS.includes(normLevel(m.level))) p.level = normLevel(m.level); break;
      case 'answer': this._answer(pid, m); break;
      case 'cmd': if (p.host) this.command(m); break;
      case 'bye': this._leave(pid); break;
    }
    this.sync();
  }
  _hello(connId, m) {
    const s = this.s; let p = null;
    if (m.token) p = Object.values(s.players).find(x => x.token === m.token);
    if (!p) {
      const live = Object.values(s.players).filter(x => !x.left);
      if (live.length >= CONFIG.maxPlayers) return this._send(connId, { t: 'reject', reason: 'full' });
      let name = cleanName(m.name); const taken = new Set(live.map(x => x.name.toLowerCase()));
      if (taken.has(name.toLowerCase())) { let i = 2; while (taken.has((name + ' ' + i).toLowerCase())) i++; name = name + ' ' + i; }
      const id = 'p' + (s.order.length + 1) + token().slice(0, 4);
      p = { id, name, avatar: String(m.avatar || 'initial').slice(0, 12), color: /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : '#ff3b5c',
        level: normLevel(m.level), team: null, ready: false, connected: true, token: token(), joinedAt: this.now(), host: false };
      if (connId === 'local') p.isHostDevice = true;
      s.players[id] = p; s.order.push(id); s.night.points[id] = s.night.points[id] || 0;
      if (s.teamMode === 'teams') p.team = this._smallerTeam();
      if (s.teamMode === '1v1' && s.duel.length < 2) s.duel.push(id);
      if (s.game === 'rally' && s.phase === 'lobby') this._lineup(false);
      this.event({ kind: 'joined', pid: id });
    } else {
      p.connected = true; p.left = false;
      if (m.name) { /* keep original name on rejoin */ }
    }
    for (const [c, pid] of this.conns) if (pid === p.id && c !== connId) this.conns.delete(c);
    this.conns.set(connId, p.id);
    this._fixHost();
    this._send(connId, { t: 'welcome', pid: p.id, token: p.token, code: this.code });
    this.sync();
  }
  _leave(pid) { const p = this.s.players[pid]; if (!p) return; p.left = true; p.connected = false; this.s.duel = this.s.duel.filter(x => x !== pid); this._fixHost(); }
  kick(pid) { this._leave(pid); for (const [c, x] of this.conns) if (x === pid) { this._send(c, { t: 'reject', reason: 'removed' }); this.conns.delete(c); } }
  // Host rights: the host's own phone in No-TV mode, otherwise the first connected player (a "remote" for the TV).
  _fixHost() {
    const ps = this.s.order.map(id => this.s.players[id]).filter(p => p && !p.left);
    const dev = ps.find(p => p.isHostDevice);
    const cur = ps.find(p => p.host && p.connected);
    for (const p of ps) p.host = false;
    const pick = dev || cur || ps.find(p => p.connected);
    if (pick) pick.host = true;
  }
  _smallerTeam() {
    const ps = this.livePlayers(); const r = ps.filter(p => p.team === 'red').length, b = ps.filter(p => p.team === 'blue').length;
    return r <= b ? 'red' : 'blue';
  }
  nightDone() { return this.s.flow === 'night' && this.s.night.games >= this.s.nightLen; }
  livePlayers() { return this.s.order.map(id => this.s.players[id]).filter(p => p && !p.left); }
  // ---------- host commands (TV clicks, or the player with host rights) ----------
  command(m) {
    const s = this.s;
    if (m.cmd === 'endNight') { this._stopRt(); this._clearTimers(); s.trivia = null; s.play = null; s.phase = 'results'; return this.sync(); }
    if (m.cmd === 'lobby') { this._stopRt(); this._clearTimers(); s.trivia = null; s.play = null; s.phase = 'lobby'; for (const p of this.livePlayers()) p.ready = false; return this.sync(); }
    if (m.cmd === 'again' && this.nightDone()) return;
    if (m.cmd === 'again' && s.phase === 'trivia' && s.trivia?.stage === 'final') { this._clearTimers(); s.trivia = null; s.phase = 'lobby'; return this.command({ cmd: 'start' }); }
    if (m.cmd === 'again' && s.phase === 'play' && s.play?.stage === 'final') { this._stopRt(); s.play = null; s.phase = 'lobby'; return this.command({ cmd: 'start' }); }
    if (m.cmd === 'kick') { this.kick(m.pid); return this.sync(); }
    if (s.phase !== 'lobby') return;
    switch (m.cmd) {
      // Future single-game rooms: set s.lockGame (e.g. 'rally') and the lobby can only run that game.
      case 'flow': if (['single', 'night'].includes(m.flow) && s.night.games === 0) s.flow = m.flow; break;
      case 'nightLen': if (CONFIG.nightLengths.includes(m.n) && m.n > s.night.games) s.nightLen = m.n; break;
      case 'game': if (s.lockGame && m.game !== s.lockGame) break; if (GAMES.find(g => g.id === m.game && g.ready)) { if (m.game === 'trivia') s.teamMode = 'ffa'; // Family Trivia has no modes: everyone plays on their own
 s.game = m.game; if (s.game === 'rally') { if (s.teamMode === 'ffa') s.teamMode = '1v1'; this._lineup(true); } else if (s.teamMode === '1v1') s.duel = s.duel.slice(0, 2); } break;
      case 'mode':
        if (!['ffa', '1v1', 'teams'].includes(m.mode)) break;
        if (s.game === 'trivia') break;
        if (s.game === 'rally' && m.mode === 'ffa') { this.event({ kind: 'error', text: 'Neon Rally is 1v1 or 2v2 (4 players max)' }); break; }
        s.teamMode = m.mode;
        if (m.mode === 'teams') { for (const p of this.livePlayers()) if (!p.team) p.team = this._smallerTeam(); }
        if (m.mode === '1v1') s.duel = this.livePlayers().filter(p => p.connected).slice(0, 2).map(p => p.id);
        if (s.game === 'rally') this._lineup(true);
        break;
      case 'shuffle': {
        const ps = shuffle(this.livePlayers()); const half = Math.ceil(ps.length / 2);
        ps.forEach((p, i) => { p.team = i < half ? 'red' : 'blue'; p.ready = false; });
        if (s.game === 'rally') this._lineup(false);
        this.event({ kind: 'shuffled' }); break;
      }
      case 'move': { const p = s.players[m.pid]; if (p && (m.team === 'red' || m.team === 'blue')) { p.team = m.team; p.ready = false; if (s.game === 'rally') this._lineup(false); } break; }
      case 'duel': {
        const id = m.pid; if (!s.players[id]) break;
        if (s.duel.includes(id)) s.duel = s.duel.filter(x => x !== id);
        else if (s.game === 'rally' && s.teamMode === 'teams') { const t = s.players[id].team; const same = s.duel.filter(x => s.players[x]?.team === t); if (same.length >= 2) s.duel = s.duel.filter(x => x !== same[0]); s.duel.push(id); }
        else { s.duel.push(id); if (s.duel.length > 2) s.duel.shift(); }
        break;
      }
      case 'settings':
        if (CONFIG.trivia.questionChoices.includes(m.questions)) s.settings.questions = m.questions;
        if (CONFIG.trivia.timerChoices.includes(m.timer)) s.settings.timer = m.timer;
        if (['short', 'normal', 'long'].includes(m.length)) s.settings.length = m.length;
        if (LEVELS.includes(m.level)) s.settings.level = m.level; // one difficulty for the whole room
        break;
      case 'start': {
        const err = this.canStart(); if (err) { this.event({ kind: 'error', text: err }); break; }
        if (s.game === 'trivia') this._startTrivia(); else this._startPlay(); break;
      }
    }
    this.sync();
  }
  participants() {
    const s = this.s; const ps = this.livePlayers();
    if (s.game === 'rally') return s.duel.map(id => s.players[id]).filter(p => p && !p.left && (s.teamMode !== 'teams' || p.team));
    if (s.teamMode === '1v1') return s.duel.map(id => s.players[id]).filter(Boolean);
    if (s.teamMode === 'teams') return ps.filter(p => p.team);
    return ps;
  }
  canStart() {
    const s = this.s; const ps = this.livePlayers();
    if (!ps.length) return 'Waiting for players to join';
    if (s.game === 'rally') {
      if (s.teamMode === 'ffa') return 'Neon Rally is 1v1 or 2v2: pick a mode';
      const pp = this.participants();
      if (s.teamMode === '1v1' && pp.length !== 2) return 'Pick 2 players for this 1v1';
      if (s.teamMode === 'teams' && (!pp.some(p => p.team === 'red') || !pp.some(p => p.team === 'blue'))) return 'Pick 1 or 2 players from each team';
    }
    if (s.game !== 'trivia' && !this.participants().some(p => p.connected)) return 'Waiting for players to connect';
    if (s.teamMode === '1v1' && s.duel.length !== 2) return 'Pick 2 players for 1v1';
    if (s.teamMode === 'teams') { const r = ps.filter(p => p.team === 'red').length, b = ps.filter(p => p.team === 'blue').length; if (!r || !b) return 'Each team needs at least 1 player'; }
    return null;
  }
  // ---------- real-time games (Neon Rally, Glow Hopper) ----------
  // Neon Rally lineup: 2 players (1v1) or up to 2 per team (2v2). Everyone else watches and rotates in:
  // players who have played Neon Rally the fewest times go first, then join order.
  _lineup(refill) {
    const s = this.s; if (s.game !== 'rally') return; s.rallyPlayed ||= {};
    const ps = this.livePlayers(); const ok = (p) => p && !p.left && p.connected;
    const queue = ps.filter(ok).sort((a, b) => ((s.rallyPlayed[a.id] || 0) - (s.rallyPlayed[b.id] || 0)) || (s.order.indexOf(a.id) - s.order.indexOf(b.id)));
    let keep = refill ? [] : s.duel.filter(id => ok(s.players[id]));
    if (s.teamMode === 'teams') {
      const pick = []; for (const t of ['red', 'blue']) { const mine = keep.filter(id => s.players[id].team === t).slice(0, 2); for (const p of queue) if (mine.length < 2 && p.team === t && !mine.includes(p.id)) mine.push(p.id); pick.push(...mine); }
      s.duel = pick;
    } else { const pick = keep.slice(0, 2); for (const p of queue) if (pick.length < 2 && !pick.includes(p.id)) pick.push(p.id); s.duel = pick; }
  }
  _startPlay() {
    const s = this.s;
    if (s.game === 'sled' && !SledMod) { if (!this._loadingSled) { this._loadingSled = true; loadSled().then(() => { this._loadingSled = false; if (s.phase === 'lobby' && s.game === 'sled' && !this.canStart()) this._startPlay(); }, () => { this._loadingSled = false; this.event({ kind: 'error', text: 'Sled Dash could not load. Check the connection and try again.' }); this.sync(); }); } return; }
    const parts = this.participants();
    const players = parts.map(p => ({ id: p.id, team: s.teamMode === 'teams' ? p.team : null }));
    const sim = s.game === 'rally' ? new RallySim({ players, mode: s.teamMode, length: s.settings.length }) : s.game === 'sled' ? new SledMod.SledSim({ players, mode: s.teamMode, length: s.settings.length }) : new HopSim({ players, mode: s.teamMode });
    s.phase = 'play'; for (const p of this.livePlayers()) p.ready = false;
    s.play = { id: Math.random().toString(36).slice(2, 8), game: s.game, mode: s.teamMode, players: players.map(p => p.id), teamOf: Object.fromEntries(players.map(p => [p.id, p.team])),
      layout: sim.layout(), ...sim.summary() };
    this.rt = { sim, last: this.now(), acc: 0, snapAcc: 0, sumKey: '' };
    this.rt.loop = setInterval(() => this._tick(), 1000 / 60);
    this.sync();
  }
  _stopRt() { if (this.rt) { clearInterval(this.rt.loop); this.rt = null; } }
  _tick() {
    const rt = this.rt; if (!rt) return; const s = this.s; const now = this.now();
    let dt = Math.min(0.1, (now - rt.last) / 1000); rt.last = now; rt.acc += dt;
    if (rt.sim.setConnected) rt.sim.setConnected(Object.fromEntries(s.play.players.map(id => [id, !!s.players[id]?.connected])));
    const H = 1 / 120; let n = 0; while (rt.acc >= H && n < 24) { rt.sim.step(H); rt.acc -= H; n++; }
    const ev = rt.sim.events.splice(0);
    rt.snapAcc += dt;
    if (rt.snapAcc >= (rt.sim.snapEvery || 0.05) || ev.length) { rt.snapAcc = 0; const msg = { t: 'rt', id: s.play.id, n: now, d: rt.sim.snap(), ev: ev.filter(e => e.e !== 'wall') };
      for (const [c] of this.conns) { if (c === 'local') this.localDeliver?.(msg); else this._send(c, msg); } }
    for (const fn of this.rtListeners || []) fn(ev);
    const sum = rt.sim.summary(); const key = JSON.stringify(sum);
    if (key !== rt.sumKey) { rt.sumKey = key; Object.assign(s.play, sum); if (sum.stage === 'final') return this._finishPlay(); this.sync(); }
  }
  // Placement points. rank: [{id, key}] best first. Teams: teams ranked by average key, every member gets the team's points.
  _award(rank, mode, teamOf) {
    const NP = CONFIG.placePoints; const place = {}, pts = {}; let teams = null;
    if (mode === 'teams') {
      const avg = (t) => { const xs = rank.filter(r => teamOf[r.id] === t); return xs.length ? xs.reduce((a, r) => a + r.key, 0) / xs.length : -1; };
      const tk = { red: avg('red'), blue: avg('blue') }; const order = ['red', 'blue'].filter(t => tk[t] >= 0).sort((a, b) => tk[b] - tk[a]);
      const tp = {}; order.forEach((t, i) => { tp[t] = i > 0 && tk[t] === tk[order[i - 1]] ? tp[order[i - 1]] : i + 1; });
      for (const r of rank) { const t = teamOf[r.id]; place[r.id] = tp[t] || order.length + 1; pts[r.id] = NP[place[r.id] - 1] ?? 0; }
      teams = { red: tp.red ? NP[tp.red - 1] : 0, blue: tp.blue ? NP[tp.blue - 1] : 0, redPlace: tp.red || null, bluePlace: tp.blue || null };
    } else rank.forEach((r, i) => { place[r.id] = i > 0 && r.key === rank[i - 1].key ? place[rank[i - 1].id] : i + 1; pts[r.id] = NP[place[r.id] - 1] ?? 0; });
    return { place, pts, teams };
  }
  _bank(pts, teams) { // add to the Game Night totals (single-game mode keeps no running score)
    const s = this.s, n = s.night; n.last = s.flow === 'night' ? { ...pts } : {};
    if (s.flow !== 'night') return;
    for (const [id, v] of Object.entries(pts)) n.points[id] = (n.points[id] || 0) + v;
    if (teams) { n.team.red += teams.red; n.team.blue += teams.blue; if (teams.redPlace !== teams.bluePlace) n.teamWins[teams.redPlace === 1 ? 'red' : 'blue']++; }
  }
  _finishPlay() {
    const s = this.s, n = s.night, rt = this.rt, sim = rt.sim, p = s.play;
    this._stopRt();
    const rank = sim.ranking(); const { place, pts, teams } = this._award(rank, p.mode, p.teamOf);
    this._bank(pts, teams);
    let winner = { pids: rank.filter(r => place[r.id] === 1).map(r => r.id) };
    if (teams) { p.teams = teams; const w = teams.redPlace === teams.bluePlace ? 'tie' : teams.redPlace === 1 ? 'red' : 'blue'; winner = { team: w, pids: w === 'tie' ? [] : p.players.filter(id => p.teamOf[id] === w) }; }
    const st = n.stats; st.rally ||= { goals: {}, returns: {}, longest: null }; st.hop ||= { wins: {}, best: null, close: {} };
    if (p.game === 'rally') {
      for (const id of p.players) { st.rally.goals[id] = (st.rally.goals[id] || 0) + (sim.score[id] || 0); st.rally.returns[id] = (st.rally.returns[id] || 0) + (sim.returns[id] || 0); }
      if (sim.longest.n >= 2 && (!st.rally.longest || sim.longest.n > st.rally.longest.n)) st.rally.longest = { n: sim.longest.n, pid: sim.longest.pid };
    } else if (p.game === 'sled') { // Sled Dash stats
      st.sled ||= { wins: {}, best: null, air: {} };
      const first = sim.ps.find(q => q.id === rank[0]?.id); if (first && first.score > 0) st.sled.wins[first.id] = (st.sled.wins[first.id] || 0) + 1;
      for (const q of sim.ps) { if (q.score > 0 && (!st.sled.best || q.score > st.sled.best.n)) st.sled.best = { pid: q.id, n: q.score }; st.sled.air[q.id] = (st.sled.air[q.id] || 0) + q.jumps + q.clears; }
    } else {
      const first = sim.ps.find(q => q.id === rank[0]?.id); if (first && first.score > 0) st.hop.wins[first.id] = (st.hop.wins[first.id] || 0) + 1;
      for (const q of sim.ps) { if (q.score > 0 && (!st.hop.best || q.score > st.hop.best.n)) st.hop.best = { pid: q.id, n: q.score }; st.hop.close[q.id] = (st.hop.close[q.id] || 0) + q.close; }
    }
    if (p.game === 'rally') { s.rallyPlayed ||= {}; s.rallyMatch = (s.rallyMatch || 0) + 1; for (const id of p.players) s.rallyPlayed[id] = s.rallyMatch; this._lineup(true); p.next = s.duel.slice(); }
    n.games++; n.log.push({ game: p.game, mode: p.mode, at: this.now(), winner, players: rank.length });
    p.stage = 'final'; p.ranked = rank.map(r => r.id); p.place = place; p.pts = pts;
    this.event({ kind: 'final' });
    this.sync();
  }
  // ---------- Family Trivia ----------
  _pool(level) { return this.bank.filter(q => q.level === level && !q.verify); }
  _pick(level, category) {
    const used = new Set(this.s.usedQ);
    let list = this._pool(level).filter(q => !used.has(q.id));
    if (!list.length) { this.s.usedQ = this.s.usedQ.filter(id => !this._pool(level).some(q => q.id === id)); list = this._pool(level); }
    const inCat = list.filter(q => q.category === category);
    const q = (inCat.length ? inCat : list)[rnd((inCat.length ? inCat : list).length)];
    this.s.usedQ.push(q.id);
    const order = shuffle([0, 1, 2, 3]);
    return { id: q.id, level, category: q.category, q: q.q, answers: order.map(i => q.answers[i]), pics: q.pics ? order.map(i => q.pics[i]) : null, correct: order.indexOf(q.correct), note: q.note || '' };
  }
  _startTrivia() {
    const s = this.s; const cfg = CONFIG.trivia;
    const parts = this.participants();
    const cats = shuffle(['animals', 'movies', 'food', 'geography', 'music', 'science', 'holidays', 'sports']);
    s.phase = 'trivia';
    s.trivia = {
      total: s.settings.questions, timer: s.settings.timer, index: -1, stage: 'intro', cats,
      players: parts.map(p => p.id), level: s.settings.level, levelOf: Object.fromEntries(parts.map(p => [p.id, s.settings.level])),
      teamMode: s.teamMode, teamOf: Object.fromEntries(parts.map(p => [p.id, s.teamMode === 'teams' ? p.team : null])),
      score: Object.fromEntries(parts.map(p => [p.id, 0])), correct: Object.fromEntries(parts.map(p => [p.id, 0])),
      streak: Object.fromEntries(parts.map(p => [p.id, 0])), best: Object.fromEntries(parts.map(p => [p.id, 0])),
      current: null, answers: {}, results: null, deadline: 0,
    };
    for (const p of this.livePlayers()) p.ready = false;
    this._nextQuestion();
  }
  _nextQuestion() {
    const t = this.s.trivia; const cfg = CONFIG.trivia;
    t.index++;
    if (t.index >= t.total) return this._finishTrivia();
    const race = t.total >= cfg.raceEvery && (t.index + 1) % cfg.raceEvery === 0;
    const cat = t.cats[t.index % t.cats.length];
    const qs = {};
    if (race) qs.race = this._pick('race', cat);
    else for (const lvl of new Set(t.players.map(id => t.levelOf[id]))) qs[lvl] = this._pick(lvl, cat);
    t.current = { race, category: race ? qs.race.category : cat, qs, startedAt: 0 };
    t.answers = {}; t.results = null; t.stage = 'intro';
    t.deadline = this.now() + cfg.introMs;
    this._arm(cfg.introMs, () => this._openQuestion());
    this.sync();
  }
  _openQuestion() {
    const t = this.s.trivia; if (!t) return;
    t.stage = 'question'; t.current.startedAt = this.now(); t.deadline = this.now() + t.timer * 1000;
    this._arm(t.timer * 1000, () => this._reveal());
    this.event({ kind: 'question' });
    this.sync();
  }
  questionFor(pid) { const t = this.s.trivia; if (!t?.current) return null; return t.current.race ? t.current.qs.race : t.current.qs[t.levelOf[pid]]; }
  _answer(pid, m) {
    const t = this.s.trivia;
    if (!t || t.stage !== 'question' || m.index !== t.index || !t.players.includes(pid) || t.answers[pid]) return;
    const choice = Number(m.choice); if (!(choice >= 0 && choice <= 3)) return;
    t.answers[pid] = { choice, ms: this.now() - t.current.startedAt };
    if (t.players.every(id => t.answers[id] || !this.s.players[id]?.connected)) this._arm(600, () => this._reveal());
  }
  _reveal() {
    const t = this.s.trivia; if (!t || t.stage !== 'question') return;
    const cfg = CONFIG.trivia; const limit = t.timer * 1000; const st = this.s.night.stats;
    const res = {}; let fastest = null;
    for (const id of t.players) {
      const q = this.questionFor(id); const a = t.answers[id];
      const ok = !!a && a.choice === q.correct;
      let pts = 0;
      if (ok) { pts = cfg.basePoints + Math.round(cfg.speedPoints * Math.max(0, 1 - a.ms / limit)); if (!fastest || a.ms < fastest.ms) fastest = { id, ms: a.ms }; }
      t.streak[id] = ok ? t.streak[id] + 1 : 0; t.best[id] = Math.max(t.best[id], t.streak[id]);
      if (ok) { t.correct[id]++; st.correct[id] = (st.correct[id] || 0) + 1; if (!st.fastest || a.ms < st.fastest.ms) st.fastest = { pid: id, ms: a.ms, category: q.category }; }
      st.answered[id] = (st.answered[id] || 0) + 1;
      if (!st.bestStreak || t.streak[id] > st.bestStreak.n) { if (t.streak[id] >= 2) st.bestStreak = { pid: id, n: t.streak[id] }; }
      res[id] = { ok, pts, choice: a ? a.choice : null, ms: a ? a.ms : null, streak: t.streak[id] };
    }
    if (t.current.race && fastest) { res[fastest.id].pts += cfg.raceBonus; res[fastest.id].fastest = true; st.raceWins[fastest.id] = (st.raceWins[fastest.id] || 0) + 1; }
    for (const id of t.players) t.score[id] += res[id].pts;
    t.results = res; t.stage = 'reveal'; t.deadline = this.now() + cfg.revealMs;
    this.event({ kind: 'reveal' });
    const standings = (t.index + 1) % cfg.raceEvery === 0 && t.index + 1 < t.total;
    this._arm(cfg.revealMs, () => standings ? this._standings() : this._nextQuestion());
    this.sync();
  }
  _standings() { const t = this.s.trivia; if (!t) return; t.stage = 'standings'; t.deadline = this.now() + CONFIG.trivia.standingsMs; this._arm(CONFIG.trivia.standingsMs, () => this._nextQuestion()); this.sync(); }
  teamScores(t = this.s.trivia) {
    // Team score = average points per player, so uneven teams stay fair.
    const out = {};
    for (const team of ['red', 'blue']) {
      const ids = t.players.filter(id => t.teamOf[id] === team);
      out[team] = ids.length ? Math.round(ids.reduce((a, id) => a + t.score[id], 0) / ids.length) : 0;
    }
    return out;
  }
  _finishTrivia() {
    const s = this.s; const t = s.trivia; const n = s.night;
    t.stage = 'final'; t.deadline = 0; t.current = null;
    const ranked = t.players.slice().sort((a, b) => t.score[b] - t.score[a]);
    const aw = this._award(ranked.map(id => ({ id, key: t.score[id] })), 'ffa', {}); t.place = aw.place; t.pts = aw.pts; this._bank(aw.pts, null);
    let winner = { pid: ranked[0] };
    if (t.teamMode === 'teams') {
      const ts = this.teamScores(t); t.teams = ts;
      n.team.red += ts.red; n.team.blue += ts.blue;
      const w = ts.red === ts.blue ? 'tie' : ts.red > ts.blue ? 'red' : 'blue';
      if (w !== 'tie') n.teamWins[w]++;
      winner = { team: w };
    }
    winner.pids = winner.team ? (winner.team === 'tie' ? [] : t.players.filter(id => t.teamOf[id] === winner.team)) : (ranked.length ? [ranked[0]] : []);
    n.games++; n.log.push({ game: 'trivia', mode: t.teamMode, at: this.now(), winner, players: ranked.length });
    t.ranked = ranked;
    this.event({ kind: 'final' });
    this.sync();
  }
  _arm(ms, fn) { this._clearTimers(); this._timer = setTimeout(() => { this._timer = null; fn(); }, ms); }
  _advanceSoon(ms) { const t = this.s.trivia; this._arm(ms, () => { if (t.stage === 'intro') this._openQuestion(); else if (t.stage === 'reveal' || t.stage === 'standings') this._nextQuestion(); }); }
  _clearTimers() { if (this._timer) clearTimeout(this._timer); this._timer = null; }
  // ---------- end-of-night results ----------
  results() {
    const s = this.s; const n = s.night; const ps = this.livePlayers().concat(Object.values(s.players).filter(p => p.left && n.points[p.id] > 0));
    const pub = (p) => ({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, team: p.team });
    const standings = ps.map(p => ({ ...pub(p), points: n.points[p.id] || 0 })).sort((a, b) => b.points - a.points);
    const teamGames = n.log.filter(g => g.mode === 'teams');
    const champ = standings[0] && standings[0].points > 0 ? standings[0] : null;
    const wins = champ ? n.log.filter(g => (g.winner?.pids || [g.winner?.pid]).includes(champ.id)).length : 0;
    const hl = [];
    if (n.stats.fastest) { const p = s.players[n.stats.fastest.pid]; if (p) hl.push({ key: 'fastest', title: 'FASTEST TRIVIA ANSWER', value: (n.stats.fastest.ms / 1000).toFixed(1) + ' seconds', who: p.name, detail: cap(n.stats.fastest.category) + ' question' }); }
    if (n.stats.bestStreak) { const p = s.players[n.stats.bestStreak.pid]; if (p) hl.push({ key: 'streak', title: 'LONGEST ANSWER STREAK', value: n.stats.bestStreak.n + ' in a row', who: p.name, detail: 'Family Trivia' }); }
    const top = (obj) => { let best = null; for (const [id, v] of Object.entries(obj || {})) if (v > 0 && s.players[id] && (!best || v > best.v)) best = { id, v }; return best; };
    const awards = [];
    const tw = top(n.stats.correct); if (tw) awards.push({ key: 'whiz', title: 'Trivia Whiz', who: pub(s.players[tw.id]), detail: tw.v + ' right' });
    const ra = top(n.stats.raceWins); if (ra) awards.push({ key: 'race', title: 'Race Round Ace', who: pub(s.players[ra.id]), detail: ra.v + ' fastest' });
    if (n.stats.bestStreak && s.players[n.stats.bestStreak.pid]) awards.push({ key: 'streak', title: 'Hot Streak', who: pub(s.players[n.stats.bestStreak.pid]), detail: n.stats.bestStreak.n + ' in a row' });
    // Neon Rally + Glow Hopper highlights and awards (only games that were played are counted)
    const played = [...new Set(n.log.map(g => g.game))];
    const rs = n.stats.rally, hs = n.stats.hop, ss = n.stats.sled;
    hl.forEach(h => h.game = 'trivia');
    if (hs?.best && s.players[hs.best.pid]) hl.push({ key: 'wing', game: 'hop', title: 'HIGHEST FLIGHT', value: hs.best.n + (hs.best.n === 1 ? ' gate' : ' gates'), who: s.players[hs.best.pid].name, detail: 'Glow Hopper · one run' });
    if (rs?.longest && s.players[rs.longest.pid]) hl.push({ key: 'rally', game: 'rally', title: 'LONGEST RALLY', value: rs.longest.n + ' hits', who: s.players[rs.longest.pid].name, detail: 'Neon Rally · last hit' });
    if (ss?.best && s.players[ss.best.pid]) hl.push({ key: 'race', game: 'sled', title: 'BEST SLED RUN', value: ss.best.n.toLocaleString('en-US') + ' pts', who: s.players[ss.best.pid].name, detail: 'Sled Dash · one run' });
    awards.forEach(a => a.game = 'trivia');
    const rg = top(rs?.goals); if (rg) awards.push({ key: 'sniper', game: 'rally', title: 'Sharpshooter', who: pub(s.players[rg.id]), detail: rg.v + ' goals' });
    const rw = top(rs?.returns); if (rw) awards.push({ key: 'wall', game: 'rally', title: 'Brick Wall', who: pub(s.players[rw.id]), detail: rw.v + ' returns' });
    const hw = top(hs?.wins); if (hw) awards.push({ key: 'wing', game: 'hop', title: 'Sky High', who: pub(s.players[hw.id]), detail: hw.v + (hw.v === 1 ? ' flight won' : ' flights won') });
    const sa = top(ss?.air); if (sa && sa.v >= 2) awards.push({ key: 'race', game: 'sled', title: 'Big Air', who: pub(s.players[sa.id]), detail: sa.v + ' jumps + clears' });
    const hc = top(hs?.close); if (hc && hc.v >= 3) awards.push({ key: 'shave', game: 'hop', title: 'Close Shave', who: pub(s.players[hc.id]), detail: hc.v + ' near misses' });
    // pick a spread: one per game first, in the order games were played, then the rest
    const spread = (list, max) => { const out = []; for (const g of played) { const f = list.find(x => x.game === g && !out.includes(x)); if (f && out.length < max) out.push(f); } for (const x of list) if (out.length < max && !out.includes(x)) out.push(x); return out; };
    const hlPick = spread(hl, 2), awPick = spread(awards, 3);
    hl.length = 0; hl.push(...hlPick); awards.length = 0; awards.push(...awPick);
    return {
      code: this.code, day: new Date(s.startedAt).toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase(),
      games: n.games, players: standings.length, champion: champ ? { ...champ, wins } : null, standings: standings.slice(0, 8),
      teams: teamGames.length ? { red: n.team.red, blue: n.team.blue, redWins: n.teamWins.red, blueWins: n.teamWins.blue, games: teamGames.length,
        redMembers: ps.filter(p => p.team === 'red').map(pub), blueMembers: ps.filter(p => p.team === 'blue').map(pub) } : null,
      teamModeLabel: teamGames.length ? 'Red vs Blue' : '', highlights: hl, awards,
    };
  }
  // ---------- views sent to devices ----------
  publicView() {
    const s = this.s; const t = s.trivia;
    const players = this.livePlayers().map(p => ({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, level: p.level, team: p.team, ready: p.ready, connected: p.connected, host: p.host, night: s.night.points[p.id] || 0 }));
    const v = { code: s.code, mode: s.mode, phase: s.phase, game: s.game, teamMode: s.teamMode, players, duel: s.duel, settings: s.settings, games: GAMES,
      flow: s.flow, nightLen: s.nightLen, night: { games: s.night.games, team: s.night.team, teamWins: s.night.teamWins, done: this.nightDone(), last: s.night.last || {} }, canStart: this.canStart(), now: this.now() };
    if (t) {
      const reveal = t.stage === 'reveal' || t.stage === 'standings' || t.stage === 'final';
      const qs = {};
      if (t.current) for (const [k, q] of Object.entries(t.current.qs)) qs[k] = { level: q.level, category: q.category, q: q.q, answers: q.answers, pics: q.pics, correct: reveal ? q.correct : null, note: reveal ? q.note : '' };
      v.trivia = { total: t.total, index: t.index, stage: t.stage, timer: t.timer, deadlineIn: t.deadline ? Math.max(0, t.deadline - this.now()) : 0,
        race: t.current?.race || false, category: t.current?.category || null, qs, players: t.players, levelOf: t.levelOf, teamMode: t.teamMode, teamOf: t.teamOf,
        score: t.score, answered: Object.keys(t.answers), results: reveal ? t.results : null, teams: t.teamMode === 'teams' ? this.teamScores(t) : null,
        ranked: t.ranked || null, correctCount: t.correct, best: t.best };
    }
    if (s.play) v.play = s.play;
    if (s.phase === 'results') v.results = this.results();
    return v;
  }
  privateView(pid) {
    const t = this.s.trivia; const p = this.s.players[pid];
    const you = { pid, host: !!p?.host, isHostDevice: !!p?.isHostDevice };
    if (t && t.players.includes(pid)) { you.playing = true; you.answer = t.answers[pid]?.choice ?? null; }
    return you;
  }
  event(e) { this._events = (this._events || []).concat(e); }
  sync() {
    if (this._syncQueued) return; this._syncQueued = true;
    queueMicrotask(() => {
      this._syncQueued = false;
      const pub = this.publicView(); const ev = this._events || []; this._events = [];
      for (const [c, pid] of this.conns) {
        const msg = { t: 'state', s: pub, you: this.privateView(pid), ev };
        if (c === 'local') this.localDeliver?.(msg); else this._send(c, msg);
      }
      for (const fn of this.listeners) fn(pub, ev);
      this._save?.(this.snapshot());
    });
  }
}
function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : ''; }

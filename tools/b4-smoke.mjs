// Builder 4: engine-level test of Putt Party (golf) + Puck Rush (hockey). 6 players, manual clock, host-side bots.
// Checks: FFA / 1v1 / 2v2 flows, lineup rotation for Puck Rush, Game Night placement points (10,8,6,5,4,3,2,1), team points, results awards.
import { Room, CONFIG } from '../js/engine.js';
import { hockeyBot } from '../js/games/hockey.js';
let T = 0; const room = new Room({ code: 'TEST', mode: 'tv', bank: [], send: () => {}, save: () => {}, now: () => T });
const names = ['Dad', 'Nolan', 'Ev', 'Mom', 'Gma', 'Uncle'];
names.forEach((n, i) => { room.onConnect('c' + i); room.onMessage('c' + i, { t: 'hello', name: n, level: 'adult', avatar: 'initial', color: '#2f8bff' }); });
const nm = (id) => room.s.players[id]?.name; const cmd = (cmd, x = {}) => room.onMessage('c0', { t: 'cmd', cmd, ...(cmd === 'start' ? { go: true } : {}), ...x }); // go: skip the How to play step
const conn = (pid) => [...room.conns].find(([, p]) => p === pid)[0];
let fails = 0; const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) fails++; };
let shot = 0;
const tick = () => new Promise(r => setTimeout(r, 10));
async function start() { cmd('start'); for (let i = 0; i < 100 && room.s.phase === 'lobby'; i++) await tick(); }
function run() {
  clearInterval(room.rt.loop); let g = 0;
  while (room.rt && g++ < 60 * 600) {
    const sim = room.rt.sim;
    if (room.s.play.game === 'golf') { if (sim.stage === 'live' && sim.hstage === 'play') for (const q of sim.ps) if (q.st === 0) { const h = sim.hole; const dx = h.cup[0] - q.x, dy = h.cup[1] - q.y, d = Math.hypot(dx, dy); const sk = 0.03 + (sim.ps.indexOf(q) % 3) * 0.12;
      room.onMessage(conn(q.id), { t: 'in', a: Math.atan2(dy, dx) + (Math.random() * 2 - 1) * sk, p: Math.min(1, Math.sqrt(d / 1900) + 0.05), k: ++shot }); } }
    else if (g % 3 === 0) for (const s of sim.st) room.onMessage(conn(s.pid), { t: 'in', ...hockeyBot(sim, s.pid, s.pid === room.s.play.players[0] ? 1 : 0.7) });
    T += 1000 / 60; room._tick();
  }
  return room.s.play;
}
const pts = () => Object.fromEntries(room.livePlayers().map(p => [p.id, room.s.night.points[p.id] || 0]));
const fmt = (p) => p.stage + ' ' + (p.ranked || []).map(id => nm(id) + '#' + p.place[id] + '+' + p.pts[id]).join(',');
// ---- Putt Party FFA (6 players) ----
cmd('flow', { flow: 'night' }); cmd('nightLen', { n: 7 });
cmd('game', { game: 'golf' }); cmd('mode', { mode: 'ffa' }); room.onMessage('c0', { t: 'cmd', cmd: 'settings', length: 'short' });
ok(!room.canStart(), 'golf ffa can start'); let before = pts(); cmd('start'); ok(room.s.phase === 'lobby', 'golf code is lazy: not started until import() resolves'); for (let i = 0; i < 100 && room.s.phase === 'lobby'; i++) await tick();
ok(room.s.play?.game === 'golf' && room.s.play.players.length === 6, 'golf started with 6 players');
let p = run(); console.log('  golf ffa', fmt(p), 'totals', JSON.stringify(Object.fromEntries(Object.entries(p.total).map(([k, v]) => [nm(k), v]))));
ok(p.stage === 'final' && p.holes === 3, 'golf ffa finished 3 holes');
const tot = p.ranked.map(id => p.total[id]); ok(tot.every((v, i) => i === 0 || v >= tot[i - 1]), 'golf ranked by lowest strokes');
ok(p.ranked.every(id => p.pts[id] === CONFIG.placePoints[p.place[id] - 1]), 'golf placement points match 10,8,6,5,4,3');
ok(p.ranked.every(id => (pts()[id] - before[id]) === p.pts[id]), 'golf points banked to Game Night');
ok(p.ranked.every(id => p.cards[id].length === 3 && p.cards[id].every(x => x >= 1 && x <= 8)), 'golf scorecards complete, every hole 1..8 (max-stroke cap)');
// ---- Putt Party 2v2 ----
cmd('lobby'); cmd('mode', { mode: 'teams' }); before = pts(); await start(); p = run();
const avg = (t) => { const xs = p.players.filter(id => p.teamOf[id] === t); return xs.reduce((a, id) => a + p.total[id], 0) / xs.length; };
console.log('  golf teams', fmt(p), 'avg red', avg('red').toFixed(2), 'blue', avg('blue').toFixed(2), JSON.stringify(p.teams));
const better = avg('red') < avg('blue') ? 'red' : avg('blue') < avg('red') ? 'blue' : 'tie';
ok(better === 'tie' ? p.teams.redPlace === p.teams.bluePlace : p.teams[better + 'Place'] === 1, 'golf team with lower average strokes wins');
ok(p.players.every(id => p.pts[id] === (p.teamOf[id] === 'red' ? p.teams.red : p.teams.blue)), 'golf team members all get team place points');
// ---- Putt Party 1v1 ----
cmd('lobby'); cmd('mode', { mode: '1v1' }); console.log('  golf 1v1 duel', room.s.duel.map(nm).join(' vs ')); await start(); p = run();
ok(p.players.length === 2 && p.stage === 'final', 'golf 1v1 played by 2: ' + fmt(p));
// ---- Puck Rush ----
cmd('lobby'); cmd('game', { game: 'hockey' }); ok(room.s.teamMode === '1v1', 'hockey forces 1v1 from ffa');
cmd('mode', { mode: 'ffa' }); ok(room.s.teamMode === '1v1', 'hockey rejects free-for-all');
room.onMessage('c0', { t: 'cmd', cmd: 'settings', length: 'short' });
const seen = new Set();
for (let i = 0; i < 3; i++) { const lineup = room.s.duel.map(nm).join(' vs '); before = pts(); await start();  p = run(); p.players.forEach(id => seen.add(id));
  console.log('  hockey 1v1 match', i + 1, lineup, fmt(p), JSON.stringify(p.sideScore), 'next', (p.next || []).map(nm).join('/'));
  ok(p.stage === 'final' && p.players.length === 2, 'hockey 1v1 match ' + (i + 1) + ' finished');
  const w = p.sideScore.L !== p.sideScore.R; ok(!w || p.pts[p.ranked[0]] === 10 && p.pts[p.ranked[1]] === 8, 'hockey winner +10, loser +8 (or tie)');
  ok(p.ranked.every(id => (pts()[id] - before[id]) === p.pts[id]), 'hockey points banked'); cmd('again'); }
ok(seen.size === 6, 'queue rotated all 6 players in over 3 matches (' + seen.size + ')');
cmd('lobby'); cmd('mode', { mode: 'teams' });
console.log('  hockey 2v2 lineup', room.s.duel.map(id => nm(id) + ':' + room.s.players[id].team).join(' '));
ok(room.s.duel.length === 4 && room.s.duel.filter(id => room.s.players[id].team === 'red').length === 2, 'hockey 2v2 lineup = 2 red + 2 blue');
await start(); const sim = room.rt.sim; ok(sim.st.length === 4 && sim.st.filter(s => s.side === 'L').every(s => s.b - s.a === 0.5), '2v2 each teammate has own lane');
p = run(); console.log('  hockey 2v2', fmt(p), JSON.stringify(p.sideScore), JSON.stringify(p.teams));
ok(p.stage === 'final' && p.teams && p.players.every(id => p.pts[id] === (p.teamOf[id] === 'red' ? p.teams.red : p.teams.blue)), 'hockey 2v2 team points');
const res = room.results();
console.log('  results highlights', JSON.stringify(res.highlights.map(h => h.title + ': ' + h.value + ' (' + h.who + ')')), 'awards', JSON.stringify(res.awards.map(a => a.title + ': ' + a.detail)));
const all = room.results(); ok(room.s.night.games === 7, 'night counted 7 games');
console.log('  night', room.livePlayers().map(p => nm(p.id) + ':' + room.s.night.points[p.id]).join(' '));
console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);

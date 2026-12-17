// Every game x every format it lists: start, run the sim a bit, finish, and check points + team placement.
const base = process.argv[2] || new URL('..', import.meta.url).pathname; const { Room, GAMES, gameModes } = await import(base + '/js/engine.js'); const fs = await import('fs');
const bank = JSON.parse(fs.readFileSync(base + '/trivia/questions.json')).questions;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
for (const n of [2, 4, 6, 8]) for (const g of GAMES.filter(g => g.ready)) for (const mode of gameModes(g.id)) {
  if (mode === '1v1' && n < 2) continue;
  const room = new Room({ code: 'BCDF', mode: 'tv', bank, send: () => {}, save: () => {} });
  for (let i = 0; i < n; i++) { room.onConnect('c' + i); room.onMessage('c' + i, { t: 'hello', name: 'P' + i }); }
  room.command({ cmd: 'pickMode', v: 'host' }); room.command({ cmd: 'game', game: g.id }); room.command({ cmd: 'mode', mode });
  if (mode === 'teams') room.command({ cmd: 'shuffle' });
  const err = room.canStart();
  if (err) { console.log('  skip', g.id, mode, n, '-', err); continue; }
  room.command({ cmd: 'start', go: true }); for (let i = 0; i < 200 && room.s.phase === 'lobby'; i++) await new Promise(r => setTimeout(r, 5));
  const tag = g.id + ' ' + mode + ' ' + n + 'p';
  if (g.id === 'trivia') { ok(room.s.phase === 'trivia', tag + ' started'); const t = room.s.trivia; ok(t.players.length === (mode === '1v1' ? 2 : n), tag + ' players ' + t.players.length); if (mode === 'teams') ok(Object.values(t.teamOf).every(Boolean), tag + ' everyone on a team'); room._clearTimers(); clearInterval(room.pinger); continue; }
  ok(room.s.phase === 'play' && room.rt, tag + ' started'); if (!room.rt) { clearInterval(room.pinger); continue; }
  const P = room.s.play.players.length; const exp = g.h2h ? (mode === '1v1' ? 2 : Math.min(4, n)) : mode === '1v1' ? 2 : n; ok(P === exp, tag + ' on court ' + P + ' expected ' + exp);
  room.command({ cmd: 'endGame' }); const p = room.s.play;
  ok(p.stage === 'final' && p.ranked?.length === P, tag + ' finished');
  if (mode === 'teams') ok(p.teams && p.players.every(id => p.pts[id] === (p.teamOf[id] === 'red' ? p.teams.red : p.teams.blue)), tag + ' team points');
  ok(room.s.night.games === 1, tag + ' counted in Game Night');
  clearInterval(room.pinger);
}
console.log(fails ? 'FAILED ' + fails : 'ALL FORMATS PASS'); process.exit(0);

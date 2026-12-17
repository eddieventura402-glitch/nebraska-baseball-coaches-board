// Engine-level test of Neon Rally lineups/rotation (6 people, 1v1 + 2v2) and Racing with 6. Manual clock.
import { Room } from '../js/engine.js';
import { HOP } from '../js/games/hop.js';
let T = 0; const room = new Room({ code: 'TEST', mode: 'tv', bank: [], send: () => {}, save: () => {}, now: () => T });
const names = ['Dad', 'Nolan', 'Ev', 'Mom', 'Gma', 'Uncle'];
names.forEach((n, i) => { room.onConnect('c' + i); room.onMessage('c' + i, { t: 'hello', name: n, level: 'adult', avatar: 'initial', color: '#2f8bff' }); });
const nm = (id) => room.s.players[id]?.name; const cmd = (cmd, x = {}) => room.onMessage('c0', { t: 'cmd', cmd, ...x });
const kk = {};
function run() {
  clearInterval(room.rt.loop); let g = 0;
  while (room.rt && g++ < 60 * 400) {
    const sim = room.rt.sim;
    if (room.s.play.game === 'rally') { for (const sg of sim.segs) if (sg.pid) { const b = sim.balls.filter(b => b.live)[0]; if (!b) continue; const lo = sg.a + sg.len / 2, hi = sg.b - sg.len / 2; const t = Math.max(0, Math.min(1, (b.y / sim.H - lo) / (hi - lo || 1))); const c = [...room.conns].find(([, p]) => p === sg.pid)[0]; if (g % 24 === 0) room.onMessage(c, { t: 'in', y: b.y / sim.H + (Math.random() * 2 - 1) * 0.15 }); } }
    else for (const q of sim.ps) { if (!q.alive) continue; const g = sim.gates[q.next]; const ty = g ? g.y + g.gap * 0.15 : 450; if (q.y > ty && q.vy > -100 && Math.random() < 0.3) { kk[q.id] = (kk[q.id] || 0) + 1; const c = [...room.conns].find(([, p]) => p === q.id)[0]; room.onMessage(c, { t: 'in', k: kk[q.id] }); } }
    T += 1000 / 60; room._tick();
  }
  const p = room.s.play; return p.stage + ' ' + (T / 1000).toFixed(0) + 's played=' + p.players.map(nm).join('/') + ' ranked=' + (p.ranked || []).map(id => nm(id) + '+' + p.pts[id]).join(',') + ' next=' + (p.next || []).map(nm).join('/');
}
cmd('game', { game: 'rally' }); console.log('rally mode', room.s.teamMode, 'lineup', room.s.duel.map(nm).join('/'), 'can', room.canStart());
cmd('mode', { mode: 'ffa' }); console.log('after ffa attempt', room.s.teamMode);
for (let i = 0; i < 3; i++) { cmd('start'); console.log('1v1 match', i + 1, run()); cmd('again'); }
cmd('lobby'); cmd('mode', { mode: 'teams' });
console.log('2v2 teams', room.livePlayers().map(p => nm(p.id) + ':' + p.team).join(','), 'lineup', room.s.duel.map(nm).join('/'), 'can', room.canStart());
const third = room.livePlayers().find(p => p.team === 'red' && !room.s.duel.includes(p.id)); cmd('duel', { pid: third.id });
console.log('host swapped in', nm(third.id), '->', room.s.duel.map(id => nm(id) + ':' + room.s.players[id].team).join('/'));
for (let i = 0; i < 2; i++) { cmd('start'); console.log('2v2 match', i + 1, run()); cmd('again'); }
cmd('lobby'); cmd('game', { game: 'hop' }); cmd('mode', { mode: 'ffa' }); console.log('hop can', room.canStart(), 'mode', room.s.teamMode);
cmd('start'); console.log('hop ffa', run(), JSON.stringify(room.s.play.hops));
cmd('lobby'); cmd('mode', { mode: 'teams' }); cmd('start'); console.log('hop teams', run(), JSON.stringify(room.s.play.teams));
console.log('results', JSON.stringify(room.results().highlights?.map(h => h.title + ':' + h.value)), JSON.stringify(room.results().awards?.map(a => a.title + ':' + a.detail)));
console.log('night', room.livePlayers().map(p => nm(p.id) + ':' + room.s.night.points?.[p.id]).join(' '));

// Sled Dash logic + engine checks (no browser). node tools/test-sled.mjs
import { SledSim, SLED, course } from '../js/games/sled.js';
import { botSteer } from './sledbot.mjs';
let pass = 0, fail = 0; const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL', msg); } };
const P = (n, teams) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, team: teams ? (i % 2 ? 'blue' : 'red') : null }));
const run = (s, skill = [0.7], cb) => { let t = 0; while (s.stage !== 'final' && t < 120 * 200) { if (t % 4 === 0) s.ps.forEach((p, i) => s.setInput(p.id, { s: botSteer(s, p, skill[i % skill.length]) })); cb?.(s, t); s.step(1 / 120); t++; } return t / 120; };
// 1. course: deterministic, sorted, always a free lane
{ const a = course(123), b = course(123), c = course(124); ok(JSON.stringify(a) === JSON.stringify(b), 'course deterministic'); ok(JSON.stringify(a) !== JSON.stringify(c), 'seeds differ');
  ok(a.every((x, i) => !i || a[i - 1].y <= x.y), 'course sorted'); ok(a.at(-1).y > SLED.speedMax * 80, 'course long enough for 75 s at max speed');
  let blocked = 0; for (let seed = 1; seed <= 30; seed++) { const it = course(seed); for (const o of it) { if (o.k !== 'tree' && o.k !== 'rock' && o.k !== 'bank') continue; const near = it.filter(q => (q.k === 'tree' || q.k === 'rock' || q.k === 'bank') && Math.abs(q.y - o.y) < 70);
    const segs = near.map(q => { const r = q.k === 'bank' ? q.w / 2 + SLED.r * .5 : (q.k === 'tree' ? SLED.treeR : SLED.rockR) + SLED.r * .7; return [q.x - r, q.x + r]; }).sort((x, y) => x[0] - y[0]);
    let x = SLED.edge + SLED.r, gap = 0; for (const [l, r] of segs) { gap = Math.max(gap, l - x); x = Math.max(x, r); } gap = Math.max(gap, SLED.W - SLED.edge - SLED.r - x); if (gap < 2 * SLED.r + 20) blocked++; } }
  ok(blocked === 0, 'every obstacle row leaves a lane at least a sled wide (blocked rows: ' + blocked + ')'); }
// 2. crash, invulnerability, hearts, out
{ const s = new SledSim({ players: P(2), mode: 'ffa', seed: 9 }); s.stage = 'live'; s.clock = s.timeLimit;
  const tree = s.items.find(i => i.k === 'tree'); const p = s.ps[0]; const q = s.ps[1]; q.x = 70; // q hugs the edge
  s.items = [{ k: 'tree', x: 500, y: 600, i: 0 }, { k: 'rock', x: 500, y: 640, i: 1 }, { k: 'tree', x: 500, y: 2600, i: 2 }, { k: 'bank', x: 500, y: 5200, w: 300, i: 3 }];
  p.x = 500; let t = 0; while (s.D < 800 && t++ < 5000) s.step(1 / 120);
  ok(p.hearts === 2, 'tree costs one heart (hearts=' + p.hearts + ')'); ok(p.crashes === 1, 'rock right after tree ignored while invulnerable');
  while (s.D < 2800 && t++ < 20000) { p.x = 500; s.step(1 / 120); } ok(p.hearts === 1, 'second crash -> 1 heart');
  while (s.D < 5400 && t++ < 40000) { p.x = 500; s.step(1 / 120); } ok(!p.alive && p.hearts === 0, '3rd crash -> out'); ok(s.events.some(e => e.e === 'out' && e.pid === 'p0'), 'out event');
  ok(s.events.some(e => e.e === 'last' && e.pid === 'p1'), 'last-rider event'); const sc = p.score; for (let i = 0; i < 240; i++) s.step(1 / 120); ok(p.score === sc, 'out rider score frozen'); }
// 3. airtime clears obstacles, ramps, boost, coins, gates, combo multiplier
{ const s = new SledSim({ players: P(1), mode: 'ffa', seed: 5 }); s.stage = 'live'; const p = s.ps[0]; p.x = 500;
  s.items = [{ k: 'ramp', x: 500, y: 500, w: 150 }, { k: 'tree', x: 500, y: 700 }, { k: 'boost', x: 500, y: 1400, w: 130 },
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(j => ({ k: 'gate', x: 500, y: 2400 + j * 200 })), { k: 'coin', x: 500, y: 4200 }, { k: 'gate', x: 900, y: 4500 }].map((x, i) => ({ ...x, i }));
  let t = 0; while (s.D < 4700 && t++ < 40000) { p.x = Math.min(p.x, 760); s.step(1 / 120); }
  ok(p.hearts === 3 && p.clears === 1 && p.jumps === 1, 'ramp jump clears the tree (+bonus, no heart lost)'); ok(s.events.some(e => e.e === 'land'), 'landing bonus');
  ok(s.events.some(e => e.e === 'boost'), 'boost pad'); ok(p.gates === 8, 'slalom gates counted (' + p.gates + ')');
  const coin = s.events.find(e => e.e === 'coin'); ok(coin && coin.m === 3 && coin.n === SLED.coin * 3, 'combo multiplier x3 after 8 gates (' + (coin && coin.m) + ')');
  ok(s.events.some(e => e.e === 'miss') && p.combo === 0, 'missing a gate resets combo'); }
// 4. boost moves you further: same run with/without boost
{ const mk = (boost) => { const s = new SledSim({ players: P(1), mode: 'ffa', seed: 1 }); s.stage = 'live'; s.items = boost ? [{ k: 'boost', x: 500, y: 400, w: 130, i: 0 }] : []; s.ps[0].x = 500; for (let i = 0; i < 600; i++) s.step(1 / 120); return s.ps[0].dist; };
  ok(mk(true) > mk(false) * 1.1, 'boost adds distance'); }
// 5. input safety
{ const s = new SledSim({ players: P(1), mode: 'ffa' }); s.setInput('p0', { s: 9 }); ok(s.ps[0].steer === 1, 'steer clamped'); s.setInput('p0', { s: NaN }); ok(s.ps[0].steer === 1, 'NaN ignored'); s.setInput('nobody', { s: 1 }); s.setInput('p0', null); ok(true, 'unknown pid / null input ignored'); }
// 6. full runs: duration by length, all-out ends early, ranking + tie-break
for (const [len, secs] of [['short', 45], ['normal', 60], ['long', 75]]) { const s = new SledSim({ players: P(4), mode: 'ffa', length: len, seed: 3 }); const T = run(s, [1, 1, 1, 1]); ok(Math.abs(T - (secs + SLED.countdown)) < 0.1 || s.ps.every(p => !p.alive), len + ' run ends at ' + secs + 's (took ' + T.toFixed(1) + ')'); }
{ const s = new SledSim({ players: P(3), mode: 'ffa', seed: 11 }); let T = 0; while (s.stage !== 'final' && T++ < 120 * 100) { s.ps.forEach(p => { const tr = s.items.find(i => i.y > s.D + SLED.line + p.dy && i.k === 'tree'); if (tr) p.x = tr.x; }); s.step(1 / 120); }
  ok(s.ps.every(p => !p.alive) && T / 120 < 60, 'everyone out ends the run early (' + (T / 120).toFixed(1) + 's)'); }
{ const s = new SledSim({ players: P(3), mode: 'ffa' }); s.ps[0].score = 500; s.ps[0].dist = 3000; s.ps[1].score = 500; s.ps[1].dist = 4000; s.ps[2].score = 900; const r = s.ranking();
  ok(r.map(x => x.id).join() === 'p2,p1,p0', 'ranking by score, tie broken by distance'); ok(r[1].key > r[2].key, 'tie-break reflected in key'); }
// 7. snapshot size
{ const s = new SledSim({ players: P(8), mode: 'ffa', seed: 2 }); let bytes = 0, n = 0; run(s, [0.6], (sim, t) => { if (t % 4 === 0) { bytes += JSON.stringify({ t: 'rt', id: 'abc123', n: 1765000000000, d: sim.snap(), ev: [] }).length; n++; } });
  const avg = bytes / n; console.log('snapshot avg bytes (8 riders, full rt message):', avg.toFixed(0)); ok(avg < 700, 'snapshot compact'); }
// 8. engine: lazy load, FFA / 1v1 / 2v2, Game Night points, single game
const { Room, CONFIG } = await import('../js/engine.js');
async function room(flow, n = 6) {
  let T = 0; const r = new Room({ code: 'TEST', mode: 'tv', bank: [], send: () => {}, save: () => {}, now: () => T });
  for (let i = 0; i < n; i++) { r.onConnect('c' + i); r.onMessage('c' + i, { t: 'hello', name: 'P' + i, level: 'adult', avatar: 'initial', color: '#2f8bff' }); }
  const cmd = (c, x = {}) => r.onMessage('c0', { t: 'cmd', cmd: c, ...x }); cmd('flow', { flow });
  const play = async () => { cmd('start'); for (let i = 0; i < 50 && r.s.phase !== 'play'; i++) await new Promise(z => setTimeout(z, 10)); if (r.s.phase !== 'play') return null; clearInterval(r.rt.loop);
    let g = 0; while (r.rt && g++ < 60 * 200) { const sim = r.rt.sim; if (g % 3 === 0) sim.ps.forEach((p, i) => { const c = [...r.conns].find(([, pid]) => pid === p.id)[0]; r.onMessage(c, { t: 'in', s: botSteer(sim, p, 0.3 + (i % 4) * 0.2), q: g }); }); T += 1000 / 60; r._tick(); } return r.s.play; };
  return { r, cmd, play, adv: (ms) => T += ms };
}
{ const { r, cmd, play } = await room('night', 8); cmd('game', { game: 'sled' }); cmd('mode', { mode: 'ffa' });
  ok(r.s.game === 'sled' && r.canStart() === null, 'sled selectable, FFA can start with 8');
  const p = await play(); ok(p && p.stage === 'final' && p.players.length === 8, 'FFA 8 riders finished');
  const pts = p.ranked.map(id => p.pts[id]); ok(JSON.stringify(pts) === JSON.stringify(CONFIG.placePoints) || p.ranked.some((id, i) => i && p.place[id] === p.place[p.ranked[i - 1]]), 'FFA place points 10,8,6,5,4,3,2,1 (' + pts.join(',') + ')');
  ok(p.ranked.every((id, i) => !i || p.score[p.ranked[i - 1]] >= p.score[id]), 'ranked by score'); ok(p.ranked.every(id => r.s.night.points[id] === p.pts[id]), 'Game Night totals banked');
  ok(r.s.night.log.at(-1).game === 'sled', 'night log records Sled Dash'); const res = r.results(); ok(res.highlights.some(h => h.game === 'sled') || res.awards.some(a => a.game === 'sled'), 'Sled Dash highlight/award in results');
  console.log('FFA', p.ranked.map(id => r.s.players[id].name + ':' + p.score[id] + '+' + p.pts[id]).join(' '));
  cmd('again'); for (let i = 0; i < 50 && r.s.phase !== 'play'; i++) await new Promise(z => setTimeout(z, 10)); ok(r.s.phase === 'play' && r.s.play.game === 'sled', 'Ride again starts a new run'); r._stopRt(); }
{ const { r, cmd, play } = await room('night', 5); cmd('game', { game: 'sled' }); cmd('mode', { mode: '1v1' });
  const duo = r.s.duel.slice(); ok(duo.length === 2, '1v1 picks 2'); const p = await play(); ok(p.players.length === 2 && p.players.every(id => duo.includes(id)), '1v1 only the 2 duelists ride');
  ok(Object.values(p.pts).sort((a, b) => b - a).join() === '10,8' || Object.values(p.pts).join() === '10,10', '1v1 points 10/8'); }
{ const { r, cmd, play } = await room('night', 5); cmd('game', { game: 'sled' }); cmd('mode', { mode: 'teams' });
  const p = await play(); ok(p.teams && (p.teams.redPlace === 1 || p.teams.bluePlace === 1), '2v2 team ranking reported');
  const avg = (t) => { const xs = p.players.filter(id => p.teamOf[id] === t); return xs.reduce((a, id) => a + p.score[id], 0) / xs.length; };
  const win = p.teams.redPlace === 1 && p.teams.bluePlace !== 1 ? 'red' : p.teams.bluePlace === 1 && p.teams.redPlace !== 1 ? 'blue' : 'tie';
  ok(win === 'tie' || (win === 'red' ? avg('red') >= avg('blue') : avg('blue') >= avg('red')), 'team with higher average score wins (red ' + avg('red').toFixed(0) + ' / blue ' + avg('blue').toFixed(0) + ')');
  ok(p.players.every(id => p.pts[id] === (p.teamOf[id] === win || win === 'tie' ? 10 : 8)), 'every team member gets team place points');
  ok(r.s.night.team.red + r.s.night.team.blue === 18 || win === 'tie', 'team night totals'); }
{ const { r, cmd, play } = await room('single', 4); cmd('game', { game: 'sled' }); cmd('mode', { mode: 'ffa' }); const p = await play();
  ok(p.stage === 'final' && Object.values(r.s.night.points).every(v => v === 0), 'single game: no Game Night points banked'); }
console.log('PASS', pass, 'FAIL', fail); process.exit(fail ? 1 : 0);

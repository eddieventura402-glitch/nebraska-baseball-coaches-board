// Shared helpers for the word games (Doodle Dash, Forehead Frenzy). Host only, no DOM.
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// Who takes each turn. FFA: everyone once per round in join order. Teams: teams alternate (random team first) and
// each team gets the same number of turns (the smaller team's players go again).
export function turnOrder(players, mode, rounds = 1) {
  const ids = players.map(p => p.id); const out = [];
  if (mode !== 'teams') { for (let r = 0; r < rounds; r++) out.push(...ids); return out; }
  const red = players.filter(p => p.team === 'red').map(p => p.id), blue = players.filter(p => p.team === 'blue').map(p => p.id);
  const n = Math.max(red.length, blue.length); const pair = Math.random() < 0.5 ? [red, blue] : [blue, red];
  for (let r = 0; r < rounds; r++) for (let i = 0; i < n; i++) for (const t of pair) if (t.length) out.push(t[(r * n + i) % t.length]);
  return out;
}
// FFA ranks by points; teams rank by team total (every member carries the team total as the key, so the engine's team average = team total).
export function wordRanking(sim) {
  if (sim.mode === 'teams') return sim.players.map(id => ({ id, key: sim.teamScore[sim.teamOf[id]] || 0 })).sort((a, b) => b.key - a.key || (sim.score[b.id] - sim.score[a.id]));
  return sim.players.map(id => ({ id, key: sim.score[id] || 0 })).sort((a, b) => b.key - a.key);
}
// End-of-night highlights and awards from word-game stats (engine results()).
export function wordAwards(stats, players, pub) {
  const hl = [], awards = []; const ok = (id) => id && players[id];
  const top = (obj) => { let best = null; for (const [id, v] of Object.entries(obj || {})) if (v > 0 && ok(id) && (!best || v > best.v)) best = { id, v }; return best; };
  const d = stats.doodle, f = stats.frenzy;
  if (d?.fastest && ok(d.fastest.pid)) hl.push({ key: 'fastest', game: 'doodle', title: 'FASTEST DOODLE GUESS', value: d.fastest.s.toFixed(1) + ' seconds', who: players[d.fastest.pid].name, detail: 'Doodle Dash · "' + d.fastest.w + '"' });
  if (f?.best && ok(f.best.pid)) hl.push({ key: 'streak', game: 'forehead', title: 'BEST FOREHEAD TURN', value: f.best.n + (f.best.n === 1 ? ' word' : ' words'), who: players[f.best.pid].name, detail: 'Forehead Frenzy · one turn' });
  const g = top(d?.solves); if (g) awards.push({ key: 'race', game: 'doodle', title: 'Sharp Eye', who: pub(players[g.id]), detail: g.v + (g.v === 1 ? ' guess' : ' guesses') });
  const a = top(d?.art); if (a) awards.push({ key: 'whiz', game: 'doodle', title: 'Doodle Master', who: pub(players[a.id]), detail: a.v + ' solved drawings' });
  const m = top(f?.got); if (m) awards.push({ key: 'streak', game: 'forehead', title: 'Mind Reader', who: pub(players[m.id]), detail: m.v + (m.v === 1 ? ' word' : ' words') });
  return { hl, awards };
}

import { RallySim } from '../js/games/rally.js';
import { HopSim, HOP } from '../js/games/hop.js';
const P = (n, teams) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, team: teams ? (i % 2 ? 'blue' : 'red') : null }));
function rally(players, mode, skill) {
  const s = new RallySim({ players, mode, length: 'short' }); let ticks = 0;
  while (s.stage !== 'final' && ticks < 120 * 400) {
    const b = s.ball; if (ticks % 24 === 0) for (const sg of s.segs) { const t = b.y / s.H + (Math.random() * 2 - 1) * (1 - skill) * 1.2; s.setInput(sg.pid, { y: t, k: ticks % 480 === 0 ? ticks + 1 : 0 }); }
    s.step(1 / 120); ticks++;
  }
  const ev = s.events; console.log('rally', mode, 'secs', (ticks / 120).toFixed(0), 'score', JSON.stringify(s.sideScore), 'golden', s.golden, 'hits', ev.filter(e => e.e === 'hit' || e.e === 'smash').length, 'smash', ev.filter(e => e.e === 'smash').length, 'longest', s.longest.n);
}
rally(P(2), '1v1', .85); rally(P(4, true), 'teams', .85); rally(P(2), '1v1', .95); rally(P(3, true), 'teams', .92);
function hop(n, skill) {
  const s = new HopSim({ players: P(n), mode: 'ffa', seed: 42 }); let ticks = 0; const k = {};
  while (s.stage !== 'final' && ticks < 120 * 400) {
    const px = s.X + HOP.x0;
    s.ps.forEach((p, i) => { if (!p.alive) return; const g = s.gates[p.next]; const ty = g ? g.y + g.gap * 0.15 : 450; const sk = skill[i % skill.length];
      if (p.y > ty && p.vy > -100 && Math.random() < sk) { k[p.id] = (k[p.id] || 0) + 1; s.setInput(p.id, { k: k[p.id] }); } });
    s.step(1 / 120); ticks++;
  }
  console.log('hop', n, 'secs', (ticks / 120).toFixed(1), 'scores', s.ps.map(p => p.score + '@' + (p.deadT || 0).toFixed(1)).join(' '), 'speed', s.speed.toFixed(0), 'rank', s.ranking().map(r => r.id).join(','));
}
hop(4, [0.05, 0.15, 0.3, 0.6]); hop(8, [0.1, 0.2, 0.4, 0.8]);

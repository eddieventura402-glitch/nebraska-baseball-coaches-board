// How easy is a hole-in-one? Try ~2,000 tee shots (every 2 degrees x 12 strengths) and count how many go in.
import { GolfSim, HOLES } from '../js/games/golf.js';
function trial(hi, a, pw) {
  const sim = new GolfSim({ players: [{ id: 'b' }], mode: 'ffa', holes: [hi] }); sim.stage = 'live'; sim.hstage = 'play'; sim.holeClock = 999;
  const h = HOLES[hi]; Object.assign(sim.ps[0], { x: h.tee[0], y: h.tee[1], strokes: 0, st: 0, lastK: null }); sim.setInput('b', { a, p: pw, k: 1 });
  let t = 0; while (sim.ps[0].st === 1 && t < 9) { sim.step(1 / 60); t += 1 / 60; sim.events.length = 0; } return sim.ps[0].st === 2;
}
const list = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : HOLES.map((_, i) => i);
for (const hi of list) { let n = 0, ace = 0; for (let d = 0; d < 360; d += 2) for (let k = 0; k < 12; k++) { n++; if (trial(hi, d * Math.PI / 180, 0.1 + k * 0.08)) ace++; }
  console.log(String(hi).padStart(2), HOLES[hi].name.padEnd(18), 'ace rate', (100 * ace / n).toFixed(2) + '%', '(' + ace + ' of ' + n + ')'); }

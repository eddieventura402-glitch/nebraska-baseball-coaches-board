import { SledSim } from '../js/games/sled.js'; import { botSteer } from './sledbot.mjs';
for (const sk of [[0.2,0.5,0.8,1],[0.9,0.9]]) { const P = sk.map((_, i) => ({ id: 'p' + i })); const s = new SledSim({ players: P, mode: 'ffa', seed: 7 }); let t = 0;
while (s.stage !== 'final') { if (t % 6 === 0) s.ps.forEach((p, i) => s.setInput(p.id, { s: botSteer(s, p, sk[i]) })); s.step(1 / 120); t++; }
const ev = s.events; const c = (k) => ev.filter(e => e.e === k).length;
console.log('secs', (t/120).toFixed(1), s.ps.map(p => p.id + ' sc' + p.score + ' h' + p.hearts + ' d' + Math.floor(p.dist/10) + ' coins' + p.coins + ' gates' + p.gates + ' jumps' + p.jumps + ' cr' + p.crashes + ' clr' + p.clears).join(' | '), 'items', s.items.length, 'lastY', s.items.at(-1).y, 'D', Math.round(s.D), 'ranking', s.ranking().map(r=>r.id).join(','));
}
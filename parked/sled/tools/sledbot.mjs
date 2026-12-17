// Shared test bot for Sled Dash: looks ahead and steers toward the safest x. skill 0..1 (reaction / look-ahead quality).
import { SLED } from '../js/games/sled.js';
export function botSteer(sim, p, skill = 0.7) {
  const S = SLED; const py = sim.D + S.line + p.dy; const look = 250 + skill * 450;
  let best = p.x, bestV = -1e9;
  for (let cx = S.edge + 40; cx <= S.W - S.edge - 40; cx += 30) {
    let v = -Math.abs(cx - p.x) * 0.15;
    for (let i = p.next; i < sim.items.length; i++) { const it = sim.items[i]; if (it.y > py + look) break; const ahead = it.y - py; const w = 1 - ahead / (look + 1);
      const dx = Math.abs(cx - it.x);
      if (it.k === 'tree' || it.k === 'rock') { if (dx < 80) v -= 900 * w; }
      else if (it.k === 'bank') { if (dx < it.w / 2 + 40 && p.air <= 0) v -= 700 * w; }
      else if (it.k === 'ramp' || it.k === 'boost') { if (dx < it.w / 2) v += 120 * w * skill; }
      else if (it.k === 'coin') { if (dx < 40) v += 60 * w * skill; }
      else if (it.k === 'gate') { if (dx < 90) v += 120 * w * skill; }
    }
    if (v > bestV) { bestV = v; best = cx; }
  }
  if (Math.random() > 0.35 + skill * 0.6) return p.steer; // slow reaction
  return Math.max(-1, Math.min(1, (best - p.x) / 90));
}

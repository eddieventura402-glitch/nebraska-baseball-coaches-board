// Headless run of the card games with a random "you": checks they finish, chips add up, no exceptions.
import { webcrypto } from 'node:crypto'; if (!globalThis.crypto) globalThis.crypto = webcrypto;
const which = process.argv[2], runs = +process.argv[3] || 20;
const mod = (await import('../js/games/' + which + '.js')).default;
const res = []; let errs = 0;
for (let r = 0; r < runs; r++) {
  let over = null, score = 0, hud = '';
  const api = { setScore: v => score = v, addScore() {}, hud: t => hud = t, over: s => over = s, sfx: new Proxy({}, { get: () => () => {} }), vibrate() {}, skin: () => '#2ee6c8', rnd: Math.random };
  const G = mod.create(api); const fakeG = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 50 }) : k.startsWith('create') ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  let t = 0, steps = 0;
  try {
    while (!over && t < 3600) { G.update(0.05); t += 0.05; steps++;
      if (steps % 4 === 0) { G.draw(fakeG); // feed key presses like a player
        const k = which === 'blackjack' ? ['action', 'left', 'right', 'right', 'up', 'down'][Math.floor(Math.random() * 6)] : ['right', 'right', 'right', 'left', 'up'][Math.floor(Math.random() * 5)];
        G.input({ type: 'key', key: k, down: true }); }
    }
  } catch (e) { errs++; console.log('ERR', e.stack.split('\n').slice(0, 3).join(' | ')); }
  res.push({ score, over: !!over, mins: (t / 60).toFixed(1), hud, stats: over && JSON.stringify(over).slice(0, 120) });
}
for (const r of res.slice(0, 8)) console.log(r);
console.log('finished', res.filter(r => r.over).length + '/' + runs, 'avg score', Math.round(res.reduce((a, r) => a + r.score, 0) / runs), 'errors', errs);

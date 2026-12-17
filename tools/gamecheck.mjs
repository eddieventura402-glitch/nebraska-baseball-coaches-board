// Plays one game end to end in real browsers (TV + phones over the fake relay) and saves screenshots. Usage: node gamecheck.mjs <game> <outdir>
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { installFakePeer } from './fakepeer.mjs';
const GAME = process.argv[2] || 'doodle'; const OUT = (process.argv[3] || '/tmp/gc') + '/'; fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://localhost:8787';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
async function dev(n, w, h, m = true) { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: m ? 2 : 1, isMobile: m, hasTouch: m }); await installFakePeer(c); if (process.env.NORR) await c.addInitScript(() => { delete CanvasRenderingContext2D.prototype.roundRect; delete Path2D.prototype.roundRect; }); const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); p.on('console', x => { if (x.type() === 'error') errs.push(n + ' console: ' + x.text().slice(0, 160)); }); return p; }
const shot = async (p, f) => { await p.waitForTimeout(400); await p.screenshot({ path: OUT + f }); console.log('shot', f); };
const tv = await dev('tv', 1600, 900, false); await tv.goto(BASE + '/host.html?new=1'); await tv.waitForSelector('.code span', { timeout: 40000 });
const code = await tv.evaluate(() => window.__room.code); const ps = [];
for (const [i, nm] of ['Nolan', 'Mom', 'Ev', 'Dad'].entries()) { const p = await dev(nm, 390, 844); await p.goto(BASE + '/join/' + code); await p.waitForSelector('#name'); await p.fill('#name', nm); await p.locator('[data-act="avatar"]').nth(i).click(); await p.click('[data-act="join"]'); ps.push(p); }
await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 4, null, { timeout: 60000 });
const A = ps[0]; await A.waitForSelector('.hostbox');
await A.click('[data-act="game"][data-v="' + GAME + '"]'); await A.waitForTimeout(500); await shot(A, 'lobby-host.png'); await shot(tv, 'tv-lobby.png');
await tv.evaluate(() => window.__room.command({ cmd: 'start' }));
await tv.waitForFunction(() => window.__room.s.phase === 'howto', null, { timeout: 10000 }); await tv.waitForTimeout(1200); await shot(tv, 'tv-howto.png'); await shot(ps[1], 'p-howto.png');
for (const p of ps) await p.click('[data-act="gotit"]').catch(() => {});
await tv.waitForFunction(() => ['play', 'trivia'].includes(window.__room.s.phase), null, { timeout: 30000 }); console.log('started');
if (GAME === 'trivia') { // answer a few questions on every phone, then end
  for (let k = 0; k < 3; k++) {
    for (const p of ps) { await p.waitForSelector('.answers:not(.locked) [data-act="answer"]', { timeout: 30000 }).catch(() => {}); await p.locator('[data-act="answer"]').nth(k % 4).click().catch(() => {}); }
    if (k === 0) { await shot(A, 'p-answer.png'); await shot(tv, 'tv-question.png'); }
    await tv.waitForTimeout(1500);
  }
  console.log('trivia', JSON.stringify(await tv.evaluate(() => { const t = window.__room.s.trivia; return { idx: t?.index, scores: t?.score, q: t?.current?.qs ? Object.values(t.current.qs)[0]?.q : null }; })));
  await tv.evaluate(() => window.__room.command({ cmd: 'endGame' }));
  await tv.waitForFunction(() => window.__room.s.phase !== 'trivia' || window.__room.s.trivia?.stage === 'final', null, { timeout: 30000 }).catch(() => {});
  console.log('ERRORS', JSON.stringify([...new Set(errs.map(e => e.replace(/^\w+: /, '')))].filter(e => !/404/.test(e)).slice(0, 5))); await b.close(); process.exit(0);
}
const pid = (p) => p.evaluate(() => window.__player.ui.you.pid); const pids = await Promise.all(ps.map(pid));
const sim = (fn, a) => tv.evaluate(fn, a);
export const state = () => sim(() => ({ st: window.__room.rt?.sim?.stage, ps: window.__room.s.play?.stage }));
if (GAME === 'doodle') {
  for (let turn = 0; turn < 4; turn++) {
    await tv.waitForFunction(() => window.__room.rt?.sim?.stage === 'pick' || window.__room.s.play?.stage === 'final', null, { timeout: 30000 });
    if (await tv.evaluate(() => window.__room.s.play?.stage === 'final')) break;
    const dr = await sim(() => window.__room.rt.sim.drawer); const D = ps[pids.indexOf(dr)]; const G = ps.filter(p => p !== D);
    await D.waitForSelector('[data-pick]', { timeout: 10000 }); if (turn === 0) { await shot(D, 'p-drawer-pick.png'); await shot(G[0], 'p-guesser-wait.png'); await shot(tv, 'tv-pick.png'); }
    await D.click('[data-pick="0"]');
    await D.waitForSelector('.padwrap.draw canvas', { timeout: 10000 }); await D.waitForTimeout(300);
    const bb = await D.locator('.padwrap').boundingBox();
    const stroke = async (pts) => { await D.mouse.move(bb.x + pts[0][0] * bb.width, bb.y + pts[0][1] * bb.height); await D.mouse.down(); for (const [x, y] of pts.slice(1)) await D.mouse.move(bb.x + x * bb.width, bb.y + y * bb.height, { steps: 6 }); await D.mouse.up(); };
    await stroke([[.2, .7], [.35, .3], [.5, .7], [.65, .3], [.8, .7]]);
    await D.click('[data-ci="1"]'); await D.click('[data-wi="2"]');
    await stroke([[.3, .2], [.7, .2], [.7, .45], [.3, .45], [.3, .2]]);
    await D.waitForTimeout(600);
    const word = await sim(() => window.__room.rt.sim.word.w);
    const n = await sim(() => window.__room.rt.sim.points);
    console.log('turn', turn, 'drawer', dr, 'word', word, 'host points', n);
    await G[0].fill('[data-g]', 'banana boat'); await G[0].press('[data-g]', 'Enter'); await G[0].waitForTimeout(400);
    if (turn === 0) { await shot(D, 'p-drawer-draw.png'); await shot(G[0], 'p-guesser-draw.png'); await shot(tv, 'tv-draw.png'); }
    for (const g of G.slice(0, 2)) { await g.fill('[data-g]', word); await g.press('[data-g]', 'Enter'); }
    await G[0].waitForSelector('.got', { timeout: 8000 }); if (turn === 0) await shot(G[0], 'p-guesser-got.png');
    const ink = await G[2].evaluate(() => { const c = document.querySelector('.padwrap canvas'); if (!c) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) k++; return k; });
    console.log('watcher board ink pixels', ink);
    await G[2].fill('[data-g]', word); await G[2].press('[data-g]', 'Enter');
    await tv.waitForFunction(() => window.__room.rt?.sim?.stage === 'reveal' || window.__room.s.play?.stage === 'final', null, { timeout: 10000 });
    if (turn === 0) { await shot(G[0], 'p-reveal.png'); await shot(tv, 'tv-reveal.png'); }
    await tv.evaluate(() => { const s = window.__room.rt?.sim; if (s && s.stage === 'reveal') s.clock = 0; });
  }
}
if (GAME === 'papertoss') { // each phone flicks up; phone 0 aims straight, others slightly off
  const flick = async (p, dx) => { const bb = await p.locator('[data-pad]').boundingBox(); const x = bb.x + bb.width / 2, y = bb.y + bb.height - 30;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx * 0.5, y - 60, { steps: 3 }); await p.mouse.move(x + dx, y - 120, { steps: 3 }); await p.mouse.up(); };
  for (let r = 0; r < (process.env.ROUNDS ? +process.env.ROUNDS : 2); r++) {
    await tv.waitForFunction(() => window.__room.rt?.sim?.ph === 'toss', null, { timeout: 20000 });
    for (let k = 0; k < 3; k++) { for (const [i, p] of ps.entries()) await flick(p, [0, 8, -14, 25][i] + k * 3); await A.waitForTimeout(r === 0 && k === 0 ? 700 : 1300);
      if (k === 0) { await shot(A, 'p-toss' + r + '.png'); await shot(tv, 'tv-toss' + r + '.png'); } }
    await tv.waitForFunction(() => window.__room.rt?.sim?.ph !== 'toss', null, { timeout: 30000 }); if (r === 0) { await shot(tv, 'tv-round.png'); await shot(A, 'p-round.png'); }
  }
  console.log('sim', JSON.stringify(await sim(() => { const s = window.__room.rt?.sim; return s && { round: s.round, wind: s.wind, can: s.can, score: s.ps.map(p => p.score), makes: s.ps.map(p => p.makes + '/' + p.tries) }; })));
  await tv.evaluate(() => window.__room.command({ cmd: 'endGame' }));
} else if (GAME === 'rope') { // phones 0 and 2 (red) tap faster than 1 and 3 (blue)
  for (let r = 0; r < 3; r++) {
    await tv.waitForFunction(() => window.__room.rt?.sim?.ph === 'pull' || window.__room.s.play?.stage === 'final', null, { timeout: 20000 });
    if (await tv.evaluate(() => window.__room.s.play?.stage === 'final')) break;
    for (let k = 0; k < 60; k++) { for (const [i, p] of ps.entries()) if (i % 2 === 0 || k % 2 === 0) await p.locator('[data-pad]').dispatchEvent('pointerdown');
      if (r === 0 && k === 25) { await shot(A, 'p-pull.png'); await shot(ps[1], 'p-pull-blue.png'); await shot(tv, 'tv-pull.png'); }
      if (await tv.evaluate(() => window.__room.rt?.sim?.ph !== 'pull')) break; await A.waitForTimeout(40); }
    if (r === 0) { await tv.waitForFunction(() => window.__room.rt?.sim?.ph === 'break', null, { timeout: 40000 }); await shot(tv, 'tv-won.png'); await shot(A, 'p-won.png'); await shot(ps[1], 'p-lost.png'); }
  }
  console.log('sim', JSON.stringify(await sim(() => { const s = window.__room.rt?.sim; return s && { round: s.round, wins: s.wins, x: s.x, taps: s.ps.map(p => p.taps) }; })));
} else if (GAME === 'balloon') { // each phone banks at a different size: 4, 9, 14, never (pops or times out)
  const goal = [4, 9, 14, 99];
  for (let r = 0; r < 2; r++) {
    await tv.waitForFunction(() => window.__room.rt?.sim?.ph === 'pump', null, { timeout: 20000 });
    for (let k = 0; k < 40; k++) { for (const [i, p] of ps.entries()) { const n = await sim((id) => { const q = window.__room.rt.sim.ps.find(x => x.id === id); return q.st === 'pump' ? q.size : -1; }, pids[i]); if (n < 0) continue;
        if (n >= goal[i]) await p.locator('[data-bank]').dispatchEvent('pointerdown'); else await p.locator('[data-pump]').dispatchEvent('pointerdown'); }
      if (r === 0 && k === 6) { await shot(A, 'p-pump.png'); await shot(tv, 'tv-pump.png'); }
      if (await tv.evaluate(() => window.__room.rt?.sim?.ph !== 'pump')) break; await A.waitForTimeout(90); }
    if (r === 0) { await shot(A, 'p-banked.png'); await shot(ps[3], 'p-p3.png'); await tv.waitForFunction(() => window.__room.rt?.sim?.ph === 'reveal', null, { timeout: 25000 }); await A.waitForTimeout(500); await shot(tv, 'tv-reveal.png'); await shot(ps[3], 'p-reveal.png'); }
    else await tv.waitForFunction(() => window.__room.rt?.sim?.ph === 'reveal', null, { timeout: 25000 });
  }
  console.log('sim', JSON.stringify(await sim(() => { const s = window.__room.rt?.sim; return s && { round: s.round, score: s.ps.map(p => p.score), pops: s.ps.map(p => p.pops) }; })));
  await tv.evaluate(() => window.__room.command({ cmd: 'endGame' }));
} else if (GAME === 'quickdraw') { // real taps: phone 0 waits for DRAW!, phone 1 jumps the gun in draw 1, the rest tap after DRAW!
  const ph = () => tv.evaluate(() => window.__room.rt?.sim?.ph);
  for (let r = 1; r <= 3; r++) {
    await tv.waitForFunction(() => window.__room.rt?.sim?.ph === 'steady', null, { timeout: 20000 }); await A.waitForTimeout(500);
    if (r === 1) { await shot(A, 'p-steady.png'); await shot(tv, 'tv-steady.png'); await ps[1].click('[data-pad]'); await shot(ps[1], 'p-foul.png'); }
    await A.waitForFunction(() => document.querySelector('.qdpad.draw'), null, { timeout: 20000 }); if (r === 1) await shot(A, 'p-draw.png');
    for (const [i, p] of ps.entries()) { if (r === 1 && i === 1) continue; await p.waitForTimeout(60); await p.click('[data-pad]'); }
    if (r === 1) { await shot(A, 'p-tapped.png'); }
    await tv.waitForFunction(() => window.__room.rt?.sim?.ph === 'reveal', null, { timeout: 10000 }); await A.waitForTimeout(700);
    if (r === 1) { await shot(A, 'p-reveal.png'); await shot(ps[1], 'p-reveal-foul.png'); await shot(tv, 'tv-reveal.png'); }
  }
  console.log('sim', JSON.stringify(await sim(() => { const s = window.__room.rt?.sim; return { round: s.round, score: s.ps.map(p => p.score), fouls: s.ps.map(p => p.fouls), times: s.ps.map(p => p.times) }; })));
} else if (GAME !== 'doodle') {
  // steer each phone's pad (if the game has one) for a few seconds, shoot the screens, then end the round
  await tv.waitForTimeout(3600);
  for (let k = 0; k < 10; k++) for (const [i, p] of ps.entries()) { const pad = await p.$('[data-pad]'); if (!pad) continue; const bb = await pad.boundingBox(); const u = 0.5 + 0.4 * Math.sin(k * 0.9 + i * 1.7); await p.mouse.move(bb.x + bb.width * u, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + bb.width * (1 - u), bb.y + bb.height / 2, { steps: 3 }); await p.mouse.up(); }
  await tv.waitForTimeout(2500);
  console.log('sim', JSON.stringify(await sim(() => { const s = window.__room.rt?.sim; return s ? { stage: s.stage, wave: s.wave, xs: s.ps?.map(p => Math.round(p.x)), score: s.ps?.map(p => p.score) } : null; })));
  if (process.env.PERF) { // frame times on a phone slowed down 4x (mid-range phone) and on the TV page
    const cdp = await A.context().newCDPSession(A); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const ft = (p) => p.evaluate(() => new Promise(res => { const ts = []; let n = 0; const f = (t) => { ts.push(t); if (++n < 150) requestAnimationFrame(f); else { const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b); res({ avg: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(1), p95: +d[Math.floor(d.length * .95)].toFixed(1) }); } }; requestAnimationFrame(f); }));
    console.log('PERF phone 4x slower CPU', JSON.stringify(await ft(A)), '| TV', JSON.stringify(await ft(tv)));
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }
  await shot(A, 'p-play.png'); await shot(ps[1], 'p-play2.png'); await shot(tv, 'tv-play.png');
  await tv.evaluate(() => window.__room.command({ cmd: 'endGame' }));
}
await tv.waitForFunction(() => window.__room.s.play?.stage === 'final', null, { timeout: 60000 });
await shot(tv, 'tv-final.png'); await shot(A, 'p-final.png');
console.log('ERRORS', JSON.stringify([...new Set(errs.map(e => e.replace(/^\w+: /, '')))].slice(0, 5)), errs.length); await b.close();

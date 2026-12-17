// A first-timer's walk through a whole TV-mode night, with screenshots of every step (OUT dir).
import { chromium } from 'playwright-core'; import { installFakePeer } from './fakepeer.mjs'; import fs from 'node:fs';
const OUT = (process.argv[2] || '/tmp/tour') + '/'; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }); const errs = [];
const dev = async (n, w, h, m) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: m ? 2 : 1, isMobile: m, hasTouch: m }); await installFakePeer(c); const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
let k = 0; const shot = async (p, name) => { await p.waitForTimeout(500); await p.screenshot({ path: OUT + String(++k).padStart(2, '0') + '-' + name + '.png' }); };
const land = await dev('land', 390, 844, true); await land.goto('http://localhost:8787/'); await shot(land, 'home-phone');
const tv = await dev('tv', 1600, 900, false); await tv.goto('http://localhost:8787/'); await shot(tv, 'home-tv');
await tv.goto('http://localhost:8787/host.html?new=1'); await tv.waitForSelector('.code span'); await shot(tv, 'tv-empty-lobby');
const code = await tv.evaluate(() => window.__room.code); const ps = [];
for (const [i, n] of ['Eddie', 'Kid', 'Mom'].entries()) { const p = await dev(n, 390, 844, true); await p.goto('http://localhost:8787/join/' + code); await p.waitForSelector('#name');
  if (i === 0) { await shot(p, 'join-intro'); } await p.click('[data-act="introdone"]').catch(() => {}); if (i === 0) await shot(p, 'join-form');
  await p.fill('#name', n); await p.locator('[data-act="avatar"]').nth(i + 1).click(); await p.click('[data-act="join"]'); await p.waitForSelector('.lobby'); ps.push(p); }
const [E, K, M] = ps; await shot(E, 'host-phone-lobby'); await shot(K, 'player-lobby'); await shot(tv, 'tv-lobby-3');
await K.click('[data-act="ready"]').catch(() => {}); await M.click('[data-act="ready"]').catch(() => {});
await E.click('[data-act="game"][data-v="quickdraw"]'); await E.waitForTimeout(400); await shot(E, 'host-picked'); await E.click('.htab[data-v="setup"]'); await shot(E, 'host-setup');
await E.click('[data-act="length"][data-v="short"]').catch(() => {}); await shot(K, 'player-after-pick');
await E.click('[data-act="start"]'); await tv.waitForFunction(() => window.__room.s.phase === 'howto', null, { timeout: 10000 }); await shot(tv, 'tv-howto'); await shot(K, 'player-howto'); await shot(E, 'host-howto');
for (const p of ps) await p.click('[data-act="gotit"]').catch(() => {});
await tv.waitForFunction(() => window.__room.s.phase === 'play', null, { timeout: 30000 }); await shot(tv, 'tv-countdown'); await shot(K, 'player-countdown');
for (let r = 1; r <= 3; r++) { await tv.waitForFunction(() => window.__room.rt?.sim?.ph === 'draw' || window.__room.s.play?.stage === 'final', null, { timeout: 20000 }); if (await tv.evaluate(() => window.__room.s.play?.stage === 'final')) break;
  for (const p of ps) await p.locator('[data-pad]').dispatchEvent('pointerdown'); if (r === 1) { await shot(tv, 'tv-draw'); } }
await tv.waitForFunction(() => window.__room.s.play?.stage === 'final', null, { timeout: 40000 }); await shot(tv, 'tv-game-results'); await shot(K, 'player-game-results'); await shot(E, 'host-game-results');
// back to the lobby for game 2 (vote)
await E.click('[data-act="lobby"], [data-act="next"], [data-act="nextgame"]').catch(() => {}); await E.waitForTimeout(800); await shot(E, 'host-after-game'); await shot(K, 'player-after-game'); await shot(tv, 'tv-after-game');
await tv.evaluate(() => window.__room.command({ cmd: 'endNight' })); await tv.waitForTimeout(1200); await shot(tv, 'tv-night-results'); await shot(K, 'player-night-results'); await shot(E, 'host-night-results');
console.log('ERRORS', JSON.stringify(errs)); await b.close();

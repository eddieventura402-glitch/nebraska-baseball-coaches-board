import { chromium } from 'playwright-core'; import fs from 'node:fs'; import { installFakePeer } from './fakepeer.mjs';
const OUT = (process.argv[2] || '/tmp/fmt') + '/'; fs.mkdirSync(OUT, { recursive: true }); const BASE = 'http://localhost:8787';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
async function dev(n, w, h, m = true) { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: m ? 2 : 1, isMobile: m, hasTouch: m }); await installFakePeer(c); const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; }
const tv = await dev('tv', 1600, 900, false); await tv.goto(BASE + '/host.html?new=1'); await tv.waitForSelector('.code span', { timeout: 40000 });
const code = await tv.evaluate(() => window.__room.code); const ps = [];
for (const [i, nm] of ['Nolan', 'Mom', 'Ev', 'Dad', 'Gma', 'Uncle'].entries()) { const p = await dev(nm, 390, 844); await p.goto(BASE + '/join/' + code); await p.waitForSelector('#name'); await p.fill('#name', nm); await p.locator('[data-act="color"]').nth(i % 6).click(); await p.click('[data-act="join"]'); ps.push(p); }
await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 6, null, { timeout: 60000 });
await tv.evaluate(() => { window.__room.command({ cmd: 'pickMode', v: 'host' }); window.__room.command({ cmd: 'mode', mode: 'teams' }); window.__room.command({ cmd: 'shuffle' }); }); await tv.waitForTimeout(600);
await tv.screenshot({ path: OUT + 'tv-trivia-teams.png' }); await ps[0].screenshot({ path: OUT + 'p-host.png' }); await ps[2].screenshot({ path: OUT + 'p-player.png' });
await tv.evaluate(() => window.__room.command({ cmd: 'game', game: 'hockey' })); await tv.waitForTimeout(500); await tv.screenshot({ path: OUT + 'tv-hockey-teams.png' });
await tv.evaluate(() => { window.__room.command({ cmd: 'game', game: 'trivia' }); window.__room.command({ cmd: 'start', go: true }); });
await tv.waitForFunction(() => window.__room.s.trivia?.stage === 'question', null, { timeout: 20000 }); await tv.waitForTimeout(600); await tv.screenshot({ path: OUT + 'tv-trivia-q.png' });
console.log('ERRORS', JSON.stringify(errs)); await b.close();

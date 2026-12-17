// Visual review shots: landing, join, lobby (phone host + TV), trivia question/reveal, final. Usage: node vis.mjs <outdir>
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { installFakePeer } from './fakepeer.mjs';
const OUT = (process.argv[2] || '/tmp/vis') + '/'; fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://localhost:8787';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
async function dev(n, w, h, m = true) { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: m ? 2 : 1, isMobile: m, hasTouch: m }); await installFakePeer(c); const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; }
const shot = async (p, f) => { await p.waitForTimeout(450); await p.screenshot({ path: OUT + f }); console.log('shot', f); };
const act = (p, a, v) => p.click('[data-act="' + a + '"]' + (v != null ? '[data-v="' + v + '"]' : ''));
const L = await dev('land', 390, 844); await L.goto(BASE + '/'); await shot(L, 'p-landing.png');
const tv = await dev('tv', 1600, 900, false); await tv.goto(BASE + '/host.html?new=1'); await tv.waitForSelector('.code span', { timeout: 40000 });
const code = await tv.evaluate(() => window.__room.code);
const names = ['Nolan', 'Mom', 'Ev', 'Dad']; const ps = [];
for (const [i, nm] of names.entries()) {
  const p = await dev(nm, 390, 844); await p.goto(BASE + '/join/' + code); await p.waitForSelector('#name');
  await p.fill('#name', nm); await p.locator('[data-act="avatar"]').nth(i).click(); await p.locator('[data-act="color"]').nth(i + 1).click();
  if (i === 0) await shot(p, 'p-join.png');
  await act(p, 'join'); ps.push(p);
}
await tv.waitForFunction(() => window.__room.livePlayers().filter(p => p.connected).length === 4, null, { timeout: 60000 });
const A = ps[0]; await A.waitForSelector('.hostbox'); await shot(A, 'p-lobby-host.png'); await shot(ps[1], 'p-lobby.png'); await shot(tv, 'tv-lobby.png');
await act(A, 'qcount', 5); await act(A, 'timer', 15); await act(A, 'start');
await tv.waitForFunction(() => window.__room.s.trivia?.stage === 'question', null, { timeout: 30000 });
await A.waitForSelector('[data-act="answer"]'); await shot(A, 'p-question.png'); await shot(tv, 'tv-question.png');
for (const p of ps) { const has = await p.$('[data-act="answer"]'); if (has) await p.locator('[data-act="answer"]').first().click(); }
await tv.waitForFunction(() => window.__room.s.trivia?.stage === 'reveal', null, { timeout: 30000 }); await shot(A, 'p-reveal.png'); await shot(tv, 'tv-reveal.png');
await act(A, 'endnight').catch(() => {}); 
await tv.evaluate(() => window.__room.command({ cmd: 'endNight' })); await tv.waitForTimeout(1500); await shot(tv, 'tv-results.png'); await shot(A, 'p-results.png');
console.log('ERRORS', JSON.stringify(errs)); await b.close();

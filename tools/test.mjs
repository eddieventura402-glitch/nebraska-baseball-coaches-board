// Bored Games smoke test: home page, then every game: play, simulated input, game over, best score, leaderboard post.
import { chromium } from 'playwright-core'; import fs from 'node:fs';
const B = 'http://localhost:8788', OUT = (process.argv[2] || '/tmp/bgt') + '/'; fs.mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(3);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }); const errs = [];
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await c.newPage();
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await p.goto(B + '/'); await p.waitForSelector('.gcard'); await p.waitForTimeout(500); await p.screenshot({ path: OUT + 'home.png' });
const games = only.length ? only : await p.$$eval('.gcard', a => a.map(x => new URL(x.href).searchParams.get('g')));
for (const g of games) {
  await p.goto(B + '/play/?g=' + g); await p.waitForSelector('[data-act="start"]'); await p.waitForTimeout(300); await p.screenshot({ path: OUT + g + '-0menu.png' });
  await p.click('[data-act="start"]'); await p.waitForTimeout(400);
  const box = await p.locator('canvas').boundingBox(); const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  for (let i = 0; i < 14; i++) { // generic input: taps, swipes and keys
    await p.mouse.click(cx + (i % 3 - 1) * 60, cy + (i % 2 ? 120 : -40));
    await p.keyboard.press(['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', ' '][i % 5]); await p.waitForTimeout(220);
  }
  await p.screenshot({ path: OUT + g + '-1play.png' });
  const st = await p.evaluate(() => ({ state: window.__bg.state, score: window.__bg.score }));
  await p.evaluate(() => { if (window.__bg.state === 'play') window.__bg.end({}); }); await p.waitForSelector('.card.over', { timeout: 15000 });
  await p.waitForTimeout(600); const posted = await p.$('[data-post]');
  if (posted) { await p.fill('[data-name]', 'Tester'); await p.click('[data-post] button'); await p.waitForTimeout(500); }
  await p.screenshot({ path: OUT + g + '-2over.png' });
  console.log(g.padEnd(10), 'state while playing:', st.state, '| score', st.score, '| leaderboard rows:', await p.$$eval('[data-lbl] li:not(.empty)', l => l.length), '| best shown:', await p.textContent('[data-best]'));
}
await p.goto(B + '/'); await p.waitForTimeout(800); await p.screenshot({ path: OUT + 'home-after.png', fullPage: true });
console.log('badges earned:', await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('bg-v1')).badges)));
console.log('ERRORS', JSON.stringify([...new Set(errs)].slice(0, 8))); await b.close();

import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await c.newPage();
p.on('pageerror', e => errs.push(e.message));
async function go(g) { await p.goto('http://localhost:8788/play/?g=' + g); await p.click('[data-act="start"]'); await p.waitForTimeout(500); return await p.locator('canvas').boundingBox(); }
const at = (box, x, y) => p.mouse.click(box.x + x * box.width / 600, box.y + y * box.height / 900);
let box = await go('blackjack'); await p.screenshot({ path: '/tmp/bgc/bj-a.png' });
await at(box, 235, 700); await at(box, 105, 700); await p.screenshot({ path: '/tmp/bgc/bj-b.png' });
await at(box, 390, 825); await p.waitForTimeout(2200); await p.screenshot({ path: '/tmp/bgc/bj-c.png' });
await at(box, 440, 736); await p.waitForTimeout(3000); await p.screenshot({ path: '/tmp/bgc/bj-d.png' });
box = await go('holdem'); await p.waitForTimeout(3000); await p.screenshot({ path: '/tmp/bgc/he-a.png' });
for (let i = 0; i < 40; i++) { await at(box, 300, 782); await p.waitForTimeout(400); }
await p.screenshot({ path: '/tmp/bgc/he-b.png' });
for (let i = 0; i < 30; i++) { await p.waitForTimeout(300); const s = await p.evaluate(() => 1); await at(box, 300, 782); }
await p.screenshot({ path: '/tmp/bgc/he-c.png' });
console.log('ERRORS', JSON.stringify(errs)); await b.close();

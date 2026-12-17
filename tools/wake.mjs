import { chromium } from 'playwright-core'; import { installFakePeer } from './fakepeer.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await installFakePeer(c); const p = await c.newPage();
await p.goto('http://localhost:8787/host.html?mode=phone&new=1'); await p.waitForSelector('#name'); await p.click('#name'); await p.waitForTimeout(500);
console.log('wake lock API', await p.evaluate(() => 'wakeLock' in navigator), '| held after a tap', await p.evaluate(() => window.__wakeLock?.()));
await b.close();

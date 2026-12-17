import { chromium } from 'playwright-core'; import { installFakePeer } from './fakepeer.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await installFakePeer(c); const p = await c.newPage();
await p.goto('http://localhost:8787/host.html?mode=phone&new=1'); await p.waitForSelector('#name'); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/lob/s-host.png' });
await p.click('.backlink'); await p.waitForTimeout(800); console.log('back goes to', p.url());
await p.goto('http://localhost:8787/join/'); await p.waitForSelector('#name'); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/lob/s-join.png' });
await b.close();

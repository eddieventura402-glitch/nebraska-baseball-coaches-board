import { chromium } from 'playwright-core'; import { installFakePeer } from './fakepeer.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await installFakePeer(c); const p = await c.newPage();
await p.goto('http://localhost:8787/host.html?mode=phone&new=1'); await p.waitForSelector('#name'); await p.fill('#name', 'Eddie'); await p.locator('[data-act="avatar"]').first().click(); await p.click('[data-act="join"]');
await p.waitForSelector('.invite'); const before = await p.evaluate(() => document.querySelector('.invite').getBoundingClientRect().top);
await p.mouse.move(195, 600); await p.mouse.wheel(0, 400); await p.waitForTimeout(500);
const after = await p.evaluate(() => [document.querySelector('.invite').getBoundingClientRect().top, document.querySelector('.htabs').getBoundingClientRect().top]);
console.log('invite top before', Math.round(before), 'after scroll', Math.round(after[0]), '| tabs top', Math.round(after[1])); await b.close();

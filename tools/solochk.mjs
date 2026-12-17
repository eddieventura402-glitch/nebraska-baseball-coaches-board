import { chromium } from 'playwright-core'; import { installFakePeer } from './fakepeer.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await installFakePeer(c); const S = await c.newPage();
await S.goto('http://localhost:8787/host.html?mode=phone&new=1&solo=1'); await S.waitForSelector('#name'); await S.fill('#name', 'Eddie'); await S.click('[data-act="join"]'); await S.waitForSelector('.htabs'); await S.waitForTimeout(800);
console.log(JSON.stringify(await S.evaluate(() => ({ canStart: window.__room.canStart(), disabled: document.querySelector('.startbtn')?.disabled, op: getComputedStyle(document.querySelector('.startbar')).opacity, cls: document.querySelector('.startbar').className }))));
await b.close();

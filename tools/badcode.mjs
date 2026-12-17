import { chromium } from 'playwright-core'; import { installFakePeer } from './fakepeer.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true }); await installFakePeer(c); const p = await c.newPage();
const t0 = Date.now(); await p.goto('http://localhost:8787/join/ZZZZ'); await p.waitForSelector('#name'); await p.fill('#name', 'Kid'); await p.locator('[data-act="avatar"]').first().click(); await p.click('[data-act="join"]');
await p.waitForFunction(() => /No room with that code/.test(document.body.innerText), null, { timeout: 30000 }).then(() => console.log('wrong code message after', Date.now() - t0, 'ms')).catch(() => console.log('NO MESSAGE'));
await b.close();

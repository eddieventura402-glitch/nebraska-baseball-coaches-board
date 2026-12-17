import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true })).newPage();
await p.goto('http://localhost:8787/'); await p.waitForTimeout(800); await p.screenshot({ path: '/tmp/lob/land.png' }); await b.close();

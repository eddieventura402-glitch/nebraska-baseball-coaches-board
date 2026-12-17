import { chromium } from 'playwright-core';
const [,, url, out, w='1200', h='900'] = process.argv;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('pageerror', e => console.log('PAGEERROR', e.message));
await p.goto(url); await p.waitForTimeout(800);
await p.screenshot({ path: out, fullPage: true }); await b.close(); console.log('saved', out);

// Full-page screenshots of the phone lobby: No-TV host, TV-mode host phone, and a regular player.
import { chromium } from 'playwright-core'; import { installFakePeer } from './fakepeer.mjs';
const OUT = (process.argv[2] || '/tmp/lob') + '/'; (await import('node:fs')).mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const dev = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await installFakePeer(c); const p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); return p; };
const H = await dev(); await H.goto('http://localhost:8787/host.html?mode=phone&new=1'); await H.waitForSelector('#name');
await H.screenshot({ path: OUT + '0-start.png' }); await H.click('[data-act="intronext"]'); await H.click('[data-act="intronext"]'); await H.waitForTimeout(400); await H.screenshot({ path: OUT + '0-start3.png' }); await H.click('[data-act="introdone"]');
await H.fill('#name', 'Eddie'); await H.locator('[data-act="avatar"]').first().click(); await H.click('[data-act="join"]'); await H.waitForTimeout(1200); await H.screenshot({ path: OUT + '1b-host-alone.png' });
await H.waitForFunction(() => window.__room?.code); const code = await H.evaluate(() => window.__room.code);
const K = await dev(); await K.goto('http://localhost:8787/join/' + code); await K.waitForSelector('#name'); await K.waitForTimeout(500); await K.screenshot({ path: OUT + '1-join.png' }); await K.click('[data-act="introdone"]'); await K.waitForTimeout(300); await K.screenshot({ path: OUT + '1-join2.png' });
await K.fill('#name', 'Kid'); await K.locator('[data-act="avatar"]').nth(2).click(); await K.click('[data-act="join"]');
await H.waitForTimeout(1500); await H.screenshot({ path: OUT + '2-host-lobby.png', fullPage: true }); await K.screenshot({ path: OUT + '3-kid-lobby.png', fullPage: true });
for (const t of ['setup', 'room']) { await H.click('.htab[data-v="' + t + '"]'); await H.waitForTimeout(400); await H.screenshot({ path: OUT + '2-host-' + t + '.png' }); }
await H.click('.htab[data-v="game"]'); await H.click('[data-act="game"][data-v="rope"]'); await H.waitForTimeout(500); await H.click('.htab[data-v="setup"]'); await H.waitForTimeout(400); await H.screenshot({ path: OUT + '2-host-setup-rope.png' });
const sc = async (p) => p.evaluate(() => Math.max(...[...document.querySelectorAll('*')].map(e => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY) ? e.scrollHeight : 0), document.documentElement.scrollHeight));
console.log('scroll heights host/kid', await sc(H), await sc(K));
console.log('heights', await H.evaluate(() => document.documentElement.scrollHeight), await K.evaluate(() => document.documentElement.scrollHeight));
await b.close();

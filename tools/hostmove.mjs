// TV mode: first phone gets the crown; TV moves it; the host passes it; a short drop doesn't lose it.
import { chromium } from 'playwright-core'; import { installFakePeer } from './fakepeer.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
const dev = async (w, h, m) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: m ? 2 : 1, isMobile: m, hasTouch: m }); await installFakePeer(c); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
const tv = await dev(1600, 900, false); await tv.goto('http://localhost:8787/host.html?new=1'); await tv.waitForSelector('.code span'); const code = await tv.evaluate(() => window.__room.code);
const ps = []; for (const [i, n] of ['Eddie', 'Kid', 'Mom'].entries()) { const p = await dev(390, 844, true); await p.goto('http://localhost:8787/join/' + code); await p.waitForSelector('#name'); await p.fill('#name', n); await p.locator('[data-act="avatar"]').nth(i).click(); await p.click('[data-act="join"]'); await p.waitForSelector('.lobby'); ps.push(p); }
const host = () => tv.evaluate(() => Object.values(window.__room.s.players).find(p => p.host)?.name);
console.log('first in is host:', await host());
await tv.screenshot({ path: '/tmp/lob/tv-hostnote.png' });
await tv.hover('.pl:nth-child(2)'); await tv.click('.pl:nth-child(2) .mkhost'); await tv.waitForTimeout(500); console.log('after TV crown tap:', await host(), '| Kid phone has tabs:', await ps[1].evaluate(() => !!document.querySelector('.htabs')));
await ps[1].click('.htab[data-v="room"]'); await ps[1].waitForTimeout(300); await ps[1].screenshot({ path: '/tmp/lob/p-givehost.png' });
ps[1].once('dialog', d => d.accept()); await ps[1].click('[data-act="givehost"]:has-text("Mom")'); await tv.waitForTimeout(600); console.log('after Kid passes host:', await host());
// Mom's phone drops for a moment and comes back: she keeps the crown
await ps[2].evaluate(() => window.__player?.link?.close?.()); await tv.waitForTimeout(400); console.log('Mom dropped, host now:', await host());
await ps[2].reload(); await ps[2].waitForSelector('.lobby', { timeout: 20000 }); await tv.waitForTimeout(800); console.log('Mom back, host:', await host());
console.log('ERRORS', JSON.stringify(errs)); await b.close();

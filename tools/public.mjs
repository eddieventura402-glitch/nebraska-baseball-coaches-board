import { chromium } from 'playwright-core'; import { installFakePeer } from './fakepeer.mjs';
const B = 'http://localhost:8787'; const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
const dev = async (n, w = 390, h = 844, m = true) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: m, hasTouch: m }); await installFakePeer(c); const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
const board = async () => (await fetch(B + '/api/board')).json();
// 1) solo
const S = await dev('solo'); await S.goto(B + '/host.html?mode=phone&new=1&solo=1'); await S.waitForSelector('#name');
console.log('solo start screen:', (await S.textContent('h1')), '| intro shown:', await S.$('.intro') !== null);
await S.fill('#name', 'Eddie'); await S.click('[data-act="join"]'); await S.waitForSelector('.htabs');
console.log('solo lobby: invite row', await S.$('.invite') !== null, '| tabs', await S.$$eval('.htab', t => t.length), '| doodle disabled', await S.$eval('[data-act="game"][data-v="doodle"]', e => e.getAttribute('aria-disabled')));
await S.screenshot({ path: '/tmp/lob/solo-lobby.png' });
await S.click('[data-act="game"][data-v="balloon"]'); await S.click('.htab[data-v="setup"]'); await S.click('[data-act="length"][data-v="short"]').catch(() => {});
const before = (await board()).gamesToday;
await S.click('[data-act="start"]'); await S.waitForFunction(() => ['howto', 'play'].includes(window.__room.s.phase), null, { timeout: 10000 });
await S.evaluate(() => window.__room.command({ cmd: 'skipIntro' })); await S.waitForFunction(() => window.__room.s.phase === 'play', null, { timeout: 10000 });
console.log('solo game started:', await S.evaluate(() => window.__room.s.play.game));
await S.waitForTimeout(500); await S.evaluate(() => window.__room.command({ cmd: 'endGame' })); await S.waitForTimeout(800);
console.log('games today', before, '->', (await board()).gamesToday);
// 2) public room on the home page
const tv = await dev('tv', 1600, 900, false); await tv.goto(B + '/host.html?new=1'); await tv.waitForSelector('.code span'); const code = await tv.evaluate(() => window.__room.code);
const K = await dev('kid'); await K.goto(B + '/join/' + code); await K.waitForSelector('#name'); await K.fill('#name', 'Kid'); await K.click('[data-act="join"]'); await K.waitForSelector('.lobby');
await tv.waitForTimeout(2500); let bd = await board(); console.log('before listing: open', bd.open, '| listed', bd.rooms.map(r => r.code));
await tv.evaluate(() => window.__room.command({ cmd: 'privacy', v: 'listed' })); await tv.waitForTimeout(3200); bd = await board(); console.log('after Public list: listed', JSON.stringify(bd.rooms));
const H = await dev('home'); await H.goto(B + '/'); await H.waitForSelector('[data-stats]:not([hidden])'); console.log('home stats:', (await H.textContent('[data-stats]')).replace(/\s+/g, ' '));
await H.screenshot({ path: '/tmp/lob/home-rooms.png', fullPage: true });
await H.click('.pr'); await H.waitForSelector('#name'); console.log('home join link ->', new URL(H.url()).pathname, '| code filled', await H.evaluate(() => document.querySelector('#code')?.value));
await tv.evaluate(() => window.__closeRoom('/')); await tv.waitForTimeout(1200); bd = await board(); console.log('after close: open', bd.open, '| listed', bd.rooms.length);
console.log('ERRORS', JSON.stringify(errs)); await b.close();

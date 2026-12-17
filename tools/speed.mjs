// First-load weight and time for the phone join page, landing and TV host (throttled to a slow phone connection).
import { chromium } from 'playwright-core'; import { installFakePeer } from './fakepeer.mjs';
const BASE = 'http://localhost:8787';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [name, url, mobile] of [['landing', '/', true], ['join', '/join/ABCD', true], ['tv host', '/host.html?new=1', false]]) {
  const ctx = await b.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1600, height: 900 }, isMobile: mobile }); await installFakePeer(ctx);
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); // ~slow 4G
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const sizes = {}; cdp.on('Network.loadingFinished', e => { sizes[e.requestId] = e.encodedDataLength; }); const urls = {}; cdp.on('Network.responseReceived', e => { urls[e.requestId] = e.response.url.replace(BASE, ''); });
  const t0 = Date.now(); await p.goto(BASE + url, { waitUntil: 'load' }); const tLoad = Date.now() - t0;
  await p.waitForTimeout(1500);
  const rows = Object.entries(sizes).map(([id, n]) => [urls[id] || id, n]).sort((a, c) => c[1] - a[1]); const total = rows.reduce((a, r) => a + r[1], 0);
  console.log('== ' + name + ': ' + (total / 1024).toFixed(0) + ' KB in ' + rows.length + ' files, load event ' + tLoad + ' ms (slow 4G)');
  console.log('   biggest: ' + rows.slice(0, 7).map(r => r[0] + ' ' + (r[1] / 1024).toFixed(0) + 'K').join(' | '));
  await ctx.close();
}
await b.close();

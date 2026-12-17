import { chromium } from 'playwright-core';
import { installFakePeer } from './fakepeer.mjs';
const BASE='http://localhost:8787'; const S='/workspace/party-game-hub-shots/all-games/fixes/';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
async function dev(w,h){ const c = await b.newContext({ viewport:{width:w,height:h}, deviceScaleFactor:2, isMobile:true, hasTouch:true }); await installFakePeer(c); return c.newPage(); }
const H = await dev(390,844); await H.goto(BASE+'/host.html?mode=phone&new=1'); await H.waitForSelector('#name'); await H.fill('#name','Eddie'); await H.click('[data-act="join"]'); await H.waitForSelector('.board',{timeout:40000});
const code = await H.evaluate(()=>window.__room.code);
for (const [n,w,h] of [['Ev',430,932],['Nolan',390,844],['Grandpa',430,932],['Aunt Jess',390,844]]) { const p = await dev(w,h); await p.goto(BASE+'/join/'+code); await p.fill('#name',n); await p.click('[data-act="join"]'); }
await H.waitForFunction(()=>window.__room.livePlayers().length===5,null,{timeout:60000});
await H.click('[data-act="game"][data-v="hop"]'); await H.waitForTimeout(300); await H.click('[data-act="start"]'); await H.waitForTimeout(1500);
await H.screenshot({path:S+'x14-notv-hopper-start-spread-390.png'});
const box = await H.evaluate(()=>{ const e=document.querySelector('[data-act="endgame"]'); if(!e) return null; const r=e.getBoundingClientRect(); return {l:Math.round(r.left), r:Math.round(r.right), w:innerWidth, h:Math.round(r.height)}; });
console.log('endbtn', JSON.stringify(box));
await H.screenshot({path:S+'x25-notv-hopper-host-end-button-390.png'});
await H.setViewportSize({width:430,height:932}); await H.waitForTimeout(300); await H.screenshot({path:S+'x14b-notv-hopper-start-spread-430.png'});
await b.close();

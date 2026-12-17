import { Room, CONFIG } from '../js/engine.js';
import fs from 'node:fs';
const bank = JSON.parse(fs.readFileSync(new URL('../trivia/questions.json', import.meta.url))).questions;
Object.assign(CONFIG.trivia, { introMs: 5, revealMs: 5, standingsMs: 5 });
const out = {}; const send = (c, m) => (out[c] ||= []).push(m);
const room = new Room({ code: 'TEST', mode: 'tv', bank, send, save: () => {} });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
for (const [c, name, level] of [['c1','Dad','hard'],['c2','Nolan','medium'],['c3','Ev','easy'],['c4','Mom','hard']]) { room.onConnect(c); room.onMessage(c, { t: 'hello', name, level, avatar: 'initial', color: '#2f8bff' }); }
await sleep(5);
const pid = (c) => room.conns.get(c);
console.log('players', room.livePlayers().map(p => p.name + (p.host ? '*' : '')).join(','));
room.onMessage('c1', { t: 'cmd', cmd: 'mode', mode: 'teams' });
room.onMessage('c1', { t: 'cmd', cmd: 'shuffle' });
room.onMessage('c1', { t: 'cmd', cmd: 'settings', questions: 8, timer: 15 });
await sleep(5);
console.log('teams', room.livePlayers().map(p => p.name + ':' + p.team).join(','), 'canStart', room.canStart());
room.onMessage('c1', { t: 'cmd', cmd: 'start', go: true });
let guard = 0;
while (room.s.phase === 'trivia' && room.s.trivia.stage !== 'final' && guard++ < 500) {
  const t = room.s.trivia;
  if (t.stage === 'question') { for (const c of ['c1','c2','c3','c4']) { const q = room.questionFor(pid(c)); room.onMessage(c, { t: 'answer', index: t.index, choice: c === 'c4' ? (q.correct + 1) % 4 : q.correct }); } }
  await sleep(10);
}
const t = room.s.trivia;
console.log('final stage', t.stage, 'index', t.index, 'scores', JSON.stringify(t.score), 'teams', JSON.stringify(t.teams));
room.onMessage('c1', { t: 'cmd', cmd: 'endNight' }); await sleep(5);
const r = room.results(); console.log('results champ', r.champion?.name, 'hl', r.highlights.map(h=>h.title).join('|'), 'awards', r.awards.map(a=>a.title+':'+a.who.name).join('|'));
const pv = room.publicView(); console.log('json size', JSON.stringify(pv).length);
const snap = room.snapshot(); const r2 = new Room({ code: 'TEST', mode: 'tv', bank, send, save: () => {} }); r2.restore(snap); console.log('restore phase', r2.s.phase);
clearInterval(room.pinger); clearInterval(r2.pinger); process.exit(0);

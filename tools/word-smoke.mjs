// Engine-level test of Doodle Dash + Forehead Frenzy (FFA + Red vs Blue, Game Night points). Manual clock, no browser.
// Run: cd tools && node word-smoke.mjs
import { Room } from '../js/engine.js';
import { guessMatches, guessClose, wordPool, DOODLE_WORDS, FRENZY_DECKS } from '../js/games/wordlists.js';
let T = 0; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const room = new Room({ code: 'TEST', mode: 'tv', bank: [], send: () => {}, save: () => {}, now: () => T });
const names = ['Dad', 'Nolan', 'Ev', 'Mom', 'Gma'];
names.forEach((n, i) => { room.onConnect('c' + i); room.onMessage('c' + i, { t: 'hello', name: n, level: 'medium', avatar: 'initial', color: '#2f8bff' }); });
const nm = (id) => room.s.players[id]?.name; const cmd = (cmd, x = {}) => room.onMessage('c0', { t: 'cmd', cmd, ...(cmd === 'start' ? { go: true } : {}), ...x }); // go: skip the How to play step
const conn = (id) => [...room.conns].find(([, p]) => p === id)[0];
const send = (id, m) => room.onMessage(conn(id), { t: 'in', ...m });
const tick = (sec) => { for (let i = 0; i < sec * 60 && room.rt; i++) { T += 1000 / 60; room._tick(); } };
ok(guessMatches('Hot-Dog!', 'hot dog') && guessMatches('hotdogs', 'hot dog') && !guessMatches('dog', 'hot dog'), 'guess matching');
ok(guessClose('elefant', 'elephant') === false && guessClose('girafe', 'giraffe') && !guessClose('cat', 'bat'), 'close matching');
ok(wordPool(DOODLE_WORDS, 'easy').every(w => w.lv === 'kids') && wordPool(FRENZY_DECKS, 'hard').every(w => w.lv !== 'kids'), 'level pools');
async function playDoodle(label) {
  cmd('start'); await new Promise(r => setTimeout(r, 100)); ok(room.s.play?.game === 'doodle', label + ' started (' + room.canStart() + ')');
  clearInterval(room.rt.loop); const sim = room.rt.sim; let turns = 0, guards = 0;
  while (room.rt && guards++ < 400) {
    tick(0.2); if (!room.rt) break;
    if (sim.stage === 'pick') { const pv = room.privateView(sim.drawer); if (turns === 0) ok(pv.wg.choices.length === 3 && pv.wg.reroll, label + ' drawer gets 3 choices + reroll'); send(sim.drawer, turns === 0 ? { reroll: 1 } : { pick: 1 }); if (turns === 0) { ok(!room.privateView(sim.drawer).wg.reroll, label + ' reroll used'); send(sim.drawer, { pick: 0 }); } turns++; continue; }
    if (sim.stage === 'draw') {
      const word = sim.word.w; const pub = JSON.stringify(room.publicView());
      ok(!pub.includes('"' + word + '"'), label + ' turn ' + turns + ' public state hides "' + word + '"');
      send(sim.drawer, { d: [1, 2, 1, 100, 100, 200, 200, 300, 250] }); send(sim.drawer, { d: [1, 2, 1, 320, 260] }); send(sim.drawer, { d: [2, 5, 0, 500, 500, 520, 510] }); send(sim.drawer, { u: 1 });
      const sn = sim.snap(); ok(sim.strokes.length === 1 && sim.strokes[0].p.length === 8 && sn.ops.length === 4, label + ' strokes + undo + ops (' + sn.ops.length + ')');
      const gs = sim.players.filter(id => sim.eligible(id)); const bad = sim.players.find(id => id !== sim.drawer && !sim.eligible(id));
      if (bad) { send(bad, { g: word }); ok(sim.solved[bad] == null, label + ' other team cannot guess'); }
      send(gs[0], { g: 'zzz wrong' }); tick(0.5); send(gs[0], { g: word.toUpperCase() });
      ok(sim.solved[gs[0]] === 0 || sim.stage === 'reveal', label + ' first guesser solved');
      ok(room.privateView(gs[0]).wg.word === word, label + ' solver sees the word');
      if (gs[1]) { tick(2); if (sim.stage === 'draw') send(gs[1], { g: word }); }
      tick(sim.stage === 'draw' ? sim.clock + 0.5 : 0.1);
      continue;
    }
  }
  const p = room.s.play; ok(p.stage === 'final', label + ' final after ' + turns + ' turns');
  console.log('   ', label, 'ranked', p.ranked.map(id => nm(id) + ':' + (p.score[id]) + '/+' + p.pts[id]).join(' '), p.teams ? JSON.stringify(p.teams) + ' team ' + JSON.stringify(p.teamScore) : '');
  return p;
}
async function playFrenzy(label) {
  cmd('start'); await new Promise(r => setTimeout(r, 100)); ok(room.s.play?.game === 'forehead', label + ' started (' + room.canStart() + ')');
  clearInterval(room.rt.loop); const sim = room.rt.sim; let guards = 0, turns = 0;
  while (room.rt && guards++ < 2000) {
    tick(0.25); if (!room.rt) break;
    if (sim.stage === 'ready') { turns++; send(sim.guesser, { a: 'ready' }); continue; }
    if (sim.stage === 'live') {
      const g = sim.guesser; const other = sim.players.find(id => id !== g);
      ok(room.privateView(g).wg.word == null && !JSON.stringify(room.publicView()).includes('"' + sim.card.w + '"'), label + ' guesser + public never get the word');
      ok(room.privateView(other).wg.word === sim.card.w, label + ' clue giver sees the word');
      const before = sim.tally.got; send(g, { a: 'got', k: 1 }); send(g, { a: 'got', k: 2 }); ok(sim.tally.got === before + 1, label + ' double tap blocked by cooldown');
      tick(0.7); send(g, { a: 'pass', k: 3 }); tick(0.7); send(g, { a: 'got', k: 4 });
      if (other) send(other, { a: 'got', k: 9 });
      tick(sim.clock + 0.3); ok(sim.stage === 'recap' && sim.summary().recap.length === 3, label + ' recap lists 3 words');
      tick(8);
    }
  }
  const p = room.s.play; ok(p.stage === 'final', label + ' final after ' + turns + ' turns');
  console.log('   ', label, 'ranked', p.ranked.map(id => nm(id) + ':' + p.score[id] + '/+' + p.pts[id]).join(' '), p.teams ? JSON.stringify(p.teams) : '');
  return p;
}
cmd('game', { game: 'doodle' }); cmd('mode', { mode: 'ffa' }); cmd('settings', { word: { doodleTime: 60, rounds: 1 } });
ok(room.s.settings.word.doodleTime === 60, 'settings saved');
const d1 = await playDoodle('doodle ffa'); ok(Object.values(d1.pts).includes(10), 'placement points given');
cmd('lobby'); cmd('mode', { mode: 'teams' }); console.log('    teams', room.livePlayers().map(p => p.name + ':' + p.team).join(' '));
const d2 = await playDoodle('doodle teams'); ok(!!d2.teams, 'team placement');
cmd('lobby'); cmd('game', { game: 'forehead' }); cmd('mode', { mode: 'ffa' }); cmd('settings', { word: { frenzyTime: 45, deck: 'Animals' }, level: 'easy' });
const f1 = await playFrenzy('frenzy ffa');
cmd('lobby'); cmd('mode', { mode: 'teams' }); const f2 = await playFrenzy('frenzy teams'); ok(!!f2.teams, 'frenzy team placement');
cmd('lobby'); room.onMessage('c1', { t: 'bye' }); room.onMessage('c2', { t: 'bye' }); room.onMessage('c3', { t: 'bye' }); cmd('mode', { mode: 'teams' });
ok(/2\+ players/.test(room.canStart() || ''), '2v2 with too few players blocked: ' + room.canStart());
const r = room.results(); console.log('    highlights', JSON.stringify(r.highlights.map(h => h.title + ':' + h.value)), 'awards', JSON.stringify(r.awards.map(a => a.title + ':' + a.detail)));
console.log('    night', room.livePlayers().map(p => p.name + ':' + room.s.night.points[p.id]).join(' '), 'games', room.s.night.games);
console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); clearInterval(room.pinger); process.exit(fails ? 1 : 0);

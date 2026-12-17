// Builder 4 games (Putt Party, Puck Rush): tiny always-loaded registry.
// The real code (simulation, canvas drawing, screens, CSS) loads with import() only when one of these games starts,
// so the lobby and first load stay small. Final-screen text lives here so it works without the heavy modules.
const css = (() => { let p = null; return () => p ||= new Promise((res) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/css/b4games.css'; l.onload = l.onerror = res; document.head.appendChild(l); }); })();
const golfRel = (p, id) => { const card = p.cards?.[id] || []; let par = 0, tot = 0; card.forEach((v, i) => { if (v != null) { tot += v; par += p.layout?.pars?.[i] || 0; } }); const r = tot - par; return r === 0 ? 'E' : (r > 0 ? '+' : '') + r; };
const golfAvg = (p, t) => { const xs = p.players.filter(id => p.teamOf[id] === t); return xs.length ? (xs.reduce((a, id) => a + (p.total[id] || 0), 0) / xs.length).toFixed(1) : '0'; };
export const B4 = {
  golf: { name: 'Putt Party', title: 'PUTT PARTY', lenLabel: 'Holes', short: { short: '3 holes', normal: '4 holes', long: '6 holes' }, long: { short: '3 holes', normal: '4 holes', long: '6 holes' },
    hint: 'Everyone putts at once (other balls are ghosts). New holes every round: windmills, tunnels, hills and water. Lowest total wins.', again: 'Play again', h2h: false, load: () => import('./golfui.js'),
    detail: (p, id) => (p.total?.[id] ?? 0) + ' strokes · ' + golfRel(p, id),
    sub: (p) => 'Par ' + p.totalPar + ' over ' + p.holes + ' holes' + (p.mode === 'teams' ? ' · team avg Red ' + golfAvg(p, 'red') + ' / Blue ' + golfAvg(p, 'blue') : '') },
  hockey: { name: 'Puck Rush', title: 'PUCK RUSH', lenLabel: 'Match length', short: { short: 'To 3', normal: 'To 5', long: 'To 7' }, long: { short: 'Short (to 3 / 1 min)', normal: 'Normal (to 5 / 90 s)', long: 'Long (to 7 / 2 min)' }, hint: '', again: 'Next match', h2h: true, load: () => import('./hockeyui.js'),
    detail: (p, id) => (p.score?.[id] || 0) + ' goals · ' + (p.saves?.[id] || 0) + ' saves',
    sub: (p) => 'Final score ' + p.sideScore.L + ' - ' + p.sideScore.R + (p.golden ? ' · golden goal' : '') },
};
const loading = (t) => '<div class="b4load"><div class="spin"></div>Loading ' + t + '...</div>';
// TV: mount after the code arrives; buffers the latest state until then.
export function lazyTV(game, stage, room) {
  const G = B4[game]; let ctl = null, lastS = null, dead = false; stage.innerHTML = loading(G.title);
  Promise.all([G.load(), css()]).then(([m]) => { if (dead) return; ctl = m.mountTV(stage, room); if (lastS) ctl.update(lastS); }).catch(e => { stage.innerHTML = loading(G.title + ' failed: ' + e.message); });
  return { update(s) { lastS = s; ctl?.update(s); }, destroy() { dead = true; ctl?.destroy(); } };
}
// Phone: same, and keeps the newest real-time snapshots that arrive while loading.
export function lazyPhone(game, root, ctx) {
  const G = B4[game]; let ctl = null, dead = false; const buf = []; root.innerHTML = '<div class="bg"></div><div class="stage play">' + ctx.top + loading(G.title) + '</div>';
  Promise.all([G.load(), css()]).then(([m]) => { if (dead) return; ctl = m.mountPhone(root, ctx); ctl.update(ctx.getState().st); for (const x of buf.splice(0)) ctl.onRt(x); });
  return { update(s) { ctl?.update(s); }, onRt(m) { if (ctl) ctl.onRt(m); else { buf.push(m); if (buf.length > 8) buf.shift(); } }, destroy() { dead = true; ctl?.destroy(); } };
}

export const isH2H = (s) => !!s?.games?.find(g => g.id === s.game)?.h2h; // head-to-head games: Neon Rally, Puck Rush
// TV lobby "how it works" panel for Putt Party (Puck Rush is always 1v1/2v2, which shows the lineup instead)
export function b4How(game, ICON, teams) {
  if (game !== 'golf') return '';
  return '<div class="setup ffa"><div class="sh"><div class="lbl">How Putt Party works</div></div><div class="how">'
    + '<div>' + ICON.phone + '<b>Pull back to putt</b><span>Drag back from anywhere on your phone to aim and set power. Let go to putt.</span></div>'
    + '<div>' + ICON.bolt + '<b>Everyone at once</b><span>All balls roll at the same time. Other balls are ghosts, so nobody waits for a turn.</span></div>'
    + '<div>' + ICON.trophy + '<b>Lowest total wins</b><span>Max 7 shots a hole' + (teams ? '. Team score is the average strokes' : '') + '. Water costs 1 stroke.</span></div></div></div>';
}

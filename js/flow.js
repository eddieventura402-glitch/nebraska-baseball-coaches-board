// Game flow UI shared by the TV and phones: Single game vs Game Night, between-game leaderboard, final-screen buttons.
import { avatar, esc, ICON, GAME_ICONS } from './art.js';
import { PLUG } from './games/plugins.js';
import { gameModes, teamLabel, H2H } from './engine.js';
export const FLOW = { single: 'Single game', night: 'Game Night' };
// host picker (lobby). big = TV sizes
export function flowPicker(s, lens = [3, 5, 7]) {
  const locked = s.night.games > 0;
  let h = '<div class="flowpick"><div class="lbl small">How are we playing?</div><div class="seg flowseg">'
    + Object.entries(FLOW).map(([k, v]) => '<button class="' + (s.flow === k ? 'on' : '') + '" data-act="flow" data-v="' + k + '"' + (locked && s.flow !== k ? ' disabled' : '') + '>' + v + '<small>' + (k === 'single' ? 'One game, crown a winner' : 'A series, points add up') + '</small></button>').join('') + '</div>';
  if (s.flow === 'night') h += '<div class="lbl small">Games tonight' + (locked ? ' <span class="tagnote">game ' + Math.min(s.night.games + 1, s.nightLen) + ' of ' + s.nightLen + ' next</span>' : '') + '</div><div class="seg">' + lens.map(n => '<button class="' + (s.nightLen === n ? 'on' : '') + '" data-act="nightlen" data-v="' + n + '"' + (n <= s.night.games ? ' disabled' : '') + '>' + n + ' games</button>').join('') + '</div>';
  return h + '</div>';
}
// Leaderboard shown after each game of a Game Night. size: avatar px
export function nightBoard(s, size = 30) {
  if (s.flow !== 'night' || !s.night.games) return '';
  const last = s.night.last || {}; const ps = s.players.slice().sort((a, b) => (b.night - a.night) || ((last[b.id] || 0) - (last[a.id] || 0)));
  let place = 0, prev = null;
  const rows = ps.map((p, i) => { if (p.night !== prev) { place = i + 1; prev = p.night; } return '<li class="' + (place === 1 && p.night > 0 ? 'lead' : '') + '"><span class="rk">' + place + '</span>' + avatar(p, size) + '<span class="nm">' + esc(p.name) + '</span>' + (last[p.id] ? '<em>+' + last[p.id] + '</em>' : '<em class="z">+0</em>') + '<b>' + p.night + '</b></li>'; }).join('');
  const done = s.night.done;
  return '<div class="nboard"><div class="nbh"><span>' + ICON.trophy + ' GAME NIGHT</span><span>' + (done ? 'Final game done' : 'After game ' + s.night.games + ' of ' + s.nightLen) + '</span></div><ol>' + rows + '</ol><div class="nbn">1st 10 · 2nd 8 · 3rd 6 · 4th 5 · 5th 4 · 6th 3 · 7th 2 · 8th 1</div></div>';
}
// Final-screen buttons for the host. again: label for replaying the same game
export function finButtons(s, again = 'Play again', endCls = 'ghost') {
  if (s.flow === 'night' && s.night.done) return '<div class="finbtns"><button class="btn gold" data-act="endnight">' + ICON.trophy + ' Crown the champion</button></div>';
  if (s.flow === 'night') return '<div class="finbtns"><button class="btn green" data-act="lobby">Next game (' + (s.night.games + 1) + ' of ' + s.nightLen + ')</button><button class="btn purple" data-act="again">' + again + ' (counts as game ' + (s.night.games + 1) + ')</button><button class="btn ' + endCls + '" data-act="endnight">End night early</button></div>';
  return '<div class="finbtns"><button class="btn green" data-act="again">' + again + '</button><button class="btn purple" data-act="lobby">Back to lobby</button></div>';
}
// Final rows for the real-time games. Team games are grouped by team (team place on the header) so rows never read 1, 2, 1, 2.
export function finalRows(s, p, w, meId, size = 36, tv = false) {
  const ranked = p.ranked || p.players; const night = s.flow === 'night';
  const detail = (id) => p.detail?.[id] ?? PLUG[p.game]?.detail?.(p, id) ?? (p.game === 'rally' ? (p.score?.[id] || 0) + ' points' : (p.hops?.[id] || 0) + ' gates');
  const li = (id, rk) => { const q = w[id] || { name: '?' }; return '<li class="' + (id === meId ? 'me ' : '') + (p.place?.[id] === 1 ? 'first' : '') + '">' + (rk ? '<span class="rk">' + rk + '</span>' : '') + avatar(q, size, { teamRing: p.mode === 'teams' }) + '<span class="nm">' + esc(q.name) + '<small class="dt">' + detail(id) + '</small></span>' + (night ? '<span class="pt">+' + (p.pts?.[id] || 0) + '</span>' : '') + '</li>'; };
  if (p.mode !== 'teams' || !p.teams) return '<ol class="rank">' + ranked.map(id => li(id, p.place?.[id])).join('') + '</ol>';
  const teams = ['red', 'blue'].sort((a, b) => ((p.teams[a + 'Place'] || 9) - (p.teams[b + 'Place'] || 9)));
  return '<div class="tgroups' + (tv ? ' tvg' : '') + '">' + teams.map(t => {
    const pl = p.teams[t + 'Place']; const tie = p.teams.redPlace === p.teams.bluePlace; const ids = ranked.filter(id => p.teamOf?.[id] === t);
    return '<div class="tgroup ' + t + '"><div class="tgh"><span>' + t.toUpperCase() + ' TEAM</span><b>' + (tie ? 'Tie' : pl === 1 ? '1st' : '2nd') + '</b>' + (night ? '<em>+' + (p.teams[t] || 0) + ' each</em>' : '') + '</div><ol class="rank">' + ids.map(id => li(id, '')).join('') + '</ol></div>';
  }).join('') + '</div>';
}
// Mount a game screen whose code loads on demand (dynamic import). Returns a stand-in controller right away;
// state updates that arrive while loading are replayed once the real screen mounts.
export function lazyMount(load, mount) {
  let real = null, last = null, dead = false; const rt = [];
  load().then(m => { if (dead) return; real = mount(m); if (last) real.update(...last); for (const x of rt.splice(0)) real.onRt?.(x); }).catch(e => console.error('game load failed', e));
  return { update: (...a) => { last = a; real?.update(...a); }, onRt: (m) => { if (real) real.onRt?.(m); else { rt.push(m); if (rt.length > 8) rt.shift(); } }, destroy: () => { dead = true; real?.destroy?.(); } };
}

// Room options (host only): who picks the next game, and who can join.
export function roomOptions(s, pin, tv = false) {
  const priv = s.privacy === 'private';
  return '<div class="roomopts' + (tv ? ' tvro' : '') + '"><div class="ro"><div class="lbl small">Next game</div><div class="seg">'
    + [['host', 'Host picks'], ['vote', 'Players vote']].map(([k, v]) => '<button class="' + (s.pickMode === k ? 'on' : '') + '" data-act="pickmode" data-v="' + k + '">' + v + '</button>').join('') + '</div></div>'
    + '<div class="ro"><div class="lbl small">Who can join</div><div class="seg">'
    + [['public', 'Code only'], ['listed', 'Public list'], ['private', 'PIN']].map(([k, v]) => '<button class="' + ((s.privacy || 'public') === k ? 'on' : '') + '" data-act="privacy" data-v="' + k + '">' + v + '</button>').join('') + '</div>'
    + '<div class="ronote">' + ({ public: 'Only people you give the code to can join.', listed: 'Shows on the home page so anyone can find and join.', private: 'People need the code AND the PIN.' })[s.privacy || 'public'] + '</div></div>'
    + (priv && pin ? '<div class="pinrow"><span class="lbl small">Room PIN</span><span class="pin">' + String(pin).split('').map(d => '<i>' + d + '</i>').join('') + '</span><button class="pinnew" data-act="newpin">New PIN</button><span class="pinnote">Only you can see this. Share it with your players.</span></div>' : '')
    + '</div>';
}
// Vote strip: every ready game with its votes. mine = the game this phone voted for (null on the TV).
export function voteRow(s, mine, { title = 'Vote for the next game', compact = false, act = 'vote' } = {}) {
  const v = s.votes || {}; const w = Object.fromEntries(s.players.map(p => [p.id, p])); const total = Object.values(v).reduce((a, x) => a + x.length, 0);
  const lead = Object.entries(v).sort((a, b) => b[1].length - a[1].length)[0];
  return '<section class="voterow' + (compact ? ' compact' : '') + '"><div class="vh"><span class="lbl small">' + title + '</span><span class="vn">' + (total ? total + (total === 1 ? ' vote' : ' votes') + (lead ? ' · <b>' + esc(s.games.find(g => g.id === lead[0])?.name || '') + '</b> leads' : '') : 'Tap a game') + '</span></div><div class="vgrid">'
    + s.games.filter(g => g.ready).map(g => { const ids = v[g.id] || []; return '<button class="vtile' + (mine === g.id ? ' mine' : '') + (lead && lead[0] === g.id ? ' lead' : '') + '" data-act="' + act + '" data-v="' + g.id + '">' + GAME_ICONS[g.id]
      + '<span class="vnm">' + esc(g.name) + '</span>' + (ids.length ? '<b class="vc">' + ids.length + '</b><span class="vav">' + ids.slice(0, 4).map(id => w[id] ? avatar(w[id], 18) : '').join('') + '</span>' : '') + '</button>'; }).join('')
    + '</div></section>';
}
export const voteOpen = (s) => s.pickMode === 'vote' && !(s.flow === 'night' && s.night?.done);
// ---------- How to play: shown on the TV and every phone before a game's first round ----------
// steps: [icon, bold, text]. phone: what your phone does in this game.
export const HOWTO = {
  trivia: { pitch: 'Race to answer quiz questions. Right AND fast wins.', phone: 'Tap your answer on your phone. Easy mode uses pictures.',
    steps: [['phone', 'Read the TV', 'Everyone gets the same question at the same time.'], ['bolt', 'Answer fast', 'Up to 500 bonus points for speed.'], ['flame', 'Race rounds', 'Every 4th question is a race. Fastest right answer gets +250.']] },
  swarm: { pitch: 'Blast waves of swooping space bugs together. Most points wins.', phone: 'Slide your thumb left and right to steer. Your ship fires on its own.',
    steps: [['phone', 'Slide to steer', 'Dodge pink shots and diving bugs.'], ['bolt', 'Tap BOOST', 'Blasting bugs fills your BOOST bar for rapid fire.'], ['crown', '2 lives each', 'Two hits and you are out. A boss can grab your ship: a friend shoots it to free you (+500), or you lose a life.']] },
  rope: { pitch: 'Red vs Blue tug-of-war. Out-tap the other team to drag the flag over your line.', phone: 'Your phone is the rope. Tap PULL as fast as you can.',
    steps: [['shuffle', 'Tap to pull', 'Every tap pulls the rope your way. Bigger teams don\'t get extra pull.'], ['bolt', 'HEAVE!', 'When phones flash gold, every tap counts 2.5x. Heave together!'], ['crown', 'Win the pull', 'Drag the flag past your line. Most pulls won takes the rope.']] },
  balloon: { pitch: 'Pump your balloon to make it worth more. Bank it before it pops!', phone: 'Your phone has PUMP and BANK buttons.',
    steps: [['bolt', 'Pump it up', 'Each pump is worth 10 points. Bigger balloon, bigger score.'], ['flame', 'Secret pop point', 'Every balloon pops at a different size. Pop = 0 for that balloon.'], ['crown', 'Bank it', 'Tap BANK to lock in your points. The last balloon is golden: double points!']] },
  papertoss: { pitch: 'Flick a paper ball across the office into the trash can. Watch the fan: the wind changes every round!', phone: 'Flick up on your phone to throw. 3 paper balls each round.',
    steps: [['phone', 'Flick to throw', 'Swipe up toward the can. The direction of your flick is where it goes.'], ['shuffle', 'Beat the wind', 'The desk fan pushes your paper sideways. Aim to the side to make it drift in.'], ['crown', 'Swish it', 'In = 100, clean swish = 150. Make them in a row for streak bonus points.']] },
  quickdraw: { pitch: 'Wild West standoff. Wait for DRAW!, then tap faster than everyone.', phone: 'Your whole phone is the button. Keep your thumb off it until DRAW!',
    steps: [['phone', 'Wait for it...', 'Stare at your phone. Do NOT touch it yet.'], ['bolt', 'DRAW! = tap', 'Fastest tap wins 100. 2nd gets 75, 3rd gets 60.'], ['flame', 'Watch for fakes', 'DRUM! DRIP! DRAGON! Tap on a fake or too soon and you lose 25.']] },
  doodle: { pitch: 'One player draws a secret word. Everyone else races to guess it.', phone: 'Draw on your phone when it\'s your turn. Otherwise type your guesses.',
    steps: [['phone', 'Pick a word', 'The drawer picks 1 of 3 secret words.'], ['brain', 'Draw, no letters', 'No writing the word. Drawings only!'], ['bolt', 'Guess fast', 'Faster right guesses score more. The drawer scores too.']] },
  hop: { pitch: 'Flap through the glowing gates. Most gates wins.', phone: 'Tap anywhere on your phone to hop.',
    steps: [['phone', 'Tap to hop', 'Each tap lifts you up. Gravity does the rest.'], ['bolt', 'Thread the gates', 'Every gate you clear is a point.'], ['trophy', 'It speeds up', 'The course gets faster and tighter. Hang on!']] },
  rally: { pitch: 'Neon paddle battle. First to the target score wins.', phone: 'Drag your paddle on your phone. Your side is always at the bottom.',
    steps: [['phone', 'Drag to move', 'Slide your finger. Your paddle follows it.'], ['bolt', 'Flick to smash', 'Flick or tap SMASH right before the ball arrives.'], ['shuffle', 'Next match', 'Everyone else rotates in for the next match.']] },
  golf: { pitch: 'Mini golf, everyone at once. Fewest strokes wins.', phone: 'Pull back on your phone to aim, let go to putt.',
    steps: [['phone', 'Pull back to putt', 'Farther pull = harder putt. All balls roll at once.'], ['bolt', 'Watch the course', 'Time the windmills. Tunnels warp you. Hills push your ball. Water costs a stroke.'], ['trophy', 'Lowest total wins', 'New holes every round. Max 7 shots a hole.']] },
  hockey: { pitch: 'Air hockey head to head. Score more goals to win.', phone: 'Drag your striker on your phone to hit the puck.',
    steps: [['phone', 'Drag your striker', 'Stay in your half and guard your goal.'], ['bolt', 'Bank shots', 'Bounce it off the walls to sneak past.'], ['shuffle', 'Next match', 'Everyone else rotates in for the next match.']] },
};
// card for the TV or a phone. who: [{player, ok}] readiness list. secs: seconds left. meReady: this phone tapped Got it.
export function howtoCard(s, { tv = false, me = null, secs = 0 } = {}) {
  const h = s.howto; const g = s.games.find(x => x.id === h.game) || { name: h.game }; const H = HOWTO[h.game] || { pitch: '', steps: [], phone: '' };
  const w = Object.fromEntries(s.players.map(p => [p.id, p])); const meReady = me && h.ok.includes(me);
  const steps = H.steps.map(([ic, b, t], i) => '<li style="animation-delay:' + (0.15 + i * 0.12) + 's"><span class="hi">' + (ICON[ic] || '') + '</span><div><b>' + b + '</b><span>' + t + '</span></div></li>').join('');
  return '<div class="howto' + (tv ? ' tvhow' : '') + '" data-v="' + h.game + '"><div class="hwhead"><div class="hwicon">' + (GAME_ICONS[h.game] || '') + '</div><div><div class="lbl">How to play</div><h2>' + esc(g.name) + '</h2><p>' + esc(H.pitch) + '</p></div></div>'
    + '<div class="hwart"><img src="/assets/svg/howto-' + h.game + '.svg" alt="" onerror="this.parentNode.remove()"></div>' + '<ol class="hwsteps">' + steps + '</ol><div class="hwphone">' + (ICON.phone || '') + '<span>' + esc(H.phone) + '</span></div>'
    + '<div class="hwfoot"><div class="hwready">' + s.players.filter(p => p.connected).map(p => '<span class="' + (h.ok.includes(p.id) ? 'ok' : '') + '">' + avatar(p, tv ? 44 : 30) + '</span>').join('') + '</div>'
    + '<div class="hwbar"><i style="animation-duration:14s;animation-delay:-' + Math.max(0, 14 - secs).toFixed(2) + 's"></i></div>'
    + (tv ? '<button class="btn ghost hwskip" data-act="skipintro">Skip</button>' : meReady ? '<div class="hwwait">' + ICON.check + ' Ready! Waiting for everyone...</div>' : '<button class="btn green hwgo" data-act="gotit">GOT IT ' + ICON.check + '</button>')
    + '</div></div>';
}

// TV final screens: one slim line of vote chips (the phones have the full vote strip)
export function voteChips(s) {
  const v = Object.entries(s.votes || {}).sort((a, b) => b[1].length - a[1].length); if (!v.length) return '';
  return '<div class="votechips"><span class="lbl">Next game votes</span>' + v.map(([g, ids], i) => '<span class="vchip' + (i === 0 ? ' lead' : '') + '" data-v="' + g + '">' + (GAME_ICONS[g] || '') + esc(s.games.find(x => x.id === g)?.name || g) + '<b>' + ids.length + '</b></span>').join('') + '</div>';
}

// Format picker shared by the TV and the host phone: only the formats this game supports. Teams show their real size (3v3...).
export function modeSeg(s, cls = '') {
  const lbl = { ffa: 'Free-for-all', '1v1': '1v1', teams: s.teamMode === 'teams' ? 'Teams · ' + teamLabel(s.players, s.game) : 'Teams' };
  return '<div class="seg ' + cls + '">' + gameModes(s.game).map(k => '<button class="' + (s.teamMode === k ? 'on' : '') + '" data-act="mode" data-v="' + k + '">' + lbl[k] + '</button>').join('') + '</div>';
}
export function modeNote(s) {
  if (H2H(s.game)) return '1v1 or 2v2 on court · everyone else rotates in';
  if (s.teamMode === 'teams') return 'Red vs Blue · any team size up to 4v4';
  if (s.teamMode === '1v1') return 'Pick 2 players · everyone else watches';
  return 'Everyone plays at once';
}

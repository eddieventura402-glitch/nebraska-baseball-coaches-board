// TV screen (1920x1080 stage, scaled to fit). Shows the room, runs nothing itself: the Room engine lives on this page
// and the TV is also clickable, so a laptop/TV with a mouse can run the night without a phone remote.
/* global qrcode */
import { avatar, pic, esc, SHAPES, GAME_ICONS, ICON } from './art.js';
import { sfx } from './sfx.js';
import { drawResults, saveCanvas } from './results.js';
import { CONFIG, gameName } from './engine.js';
import { mountPlay, playFinal } from './tvplay.js';
import { B4, isH2H, b4How } from './games/extra.js'; // Putt Party, Puck Rush lobby bits
import { flowPicker, nightBoard, finButtons, roomOptions, voteRow, voteOpen, voteChips, howtoCard, HOWTO, modeSeg, modeNote } from './flow.js';

const LVL = { easy: 'Easy', medium: 'Medium', hard: 'Hard', race: 'Race round' };
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : '';
const fmt = (n) => Number(n || 0).toLocaleString('en-US');

const CATS = ['animals', 'movies', 'food', 'geography', 'music', 'science', 'holidays', 'sports'];
const catIcon = (c, size) => CATS.includes(c) ? '<img class="caticon" src="/assets/svg/cat-' + c + '.svg" width="' + size + '" height="' + size + '" alt="">' : '';
export function startTV({ root, room, joinUrl }) {
  const ui = { st: null, deadline: 0, lastKey: '', resultsUrl: null, resultsKey: '', newPid: null, newT: 0, dragging: false };
  root.className = 'tv';
  root.innerHTML = '<div class="bg"></div><div class="tvstage" id="tvstage"></div><button class="mute" data-act="mute" aria-label="Sound"></button>';
  const stage = root.querySelector('#tvstage');
  const fit = () => { const s = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = 'translate(-50%,-50%) scale(' + s + ')'; };
  addEventListener('resize', fit); fit();
  const qr = (() => { try { const q = qrcode(0, 'M'); q.addData(joinUrl); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch { return ''; } })();
  const cmd = (c, extra = {}) => room.command({ cmd: c, ...extra });

  room.listeners.add((pub, ev) => {
    ui.st = pub; ui.deadline = pub.trivia?.deadlineIn ? Date.now() + pub.trivia.deadlineIn : 0;
    for (const e of ev) { if (e.kind === 'joined') { ui.newPid = e.pid; ui.newT = Date.now(); sfx.join(); } if (e.kind === 'error') toastTV(e.text); if (e.kind === 'shuffled') { toastTV('Teams shuffled!'); sfx.whoosh(); } }
    cue(pub);
    if (ui.dragging) ui.pending = true; else render();
  });
  function cue(s) {
    const t = s.trivia; const key = (t?.index ?? '') + (t?.stage ?? s.phase) + (s.play ? s.play.id + s.play.stage : '');
    if (key === ui.lastKey) return; ui.lastKey = key;
    if (t?.stage === 'intro') sfx.whoosh(); if (t?.stage === 'reveal') sfx.correct(); if (t?.stage === 'final' || (s.phase === 'play' && s.play?.stage === 'final')) sfx.fanfare();
  }
  function render() {
    const s = ui.st; if (!s) return;
    root.querySelector('.mute').innerHTML = '<img src="/assets/svg/ui-sound-' + (sfx.muted ? 'off' : 'on') + '.svg" width="20" height="20" alt="">' + (sfx.muted ? 'SOUND OFF' : 'SOUND ON');
    if (s.phase === 'play' && s.play && s.play.stage !== 'final') { if (ui.playKey !== s.play.id) { ui.playCtl?.destroy(); ui.playCtl = mountPlay(stage, room); ui.playKey = s.play.id; } ui.playCtl.update(s); return; }
    if (ui.playCtl) { ui.playCtl.destroy(); ui.playCtl = null; ui.playKey = null; }
    if (s.phase === 'play' && s.play) stage.innerHTML = playFinal(s);
    else if (s.phase === 'howto' && s.howto) stage.innerHTML = '<div class="howv">' + header(s, '<div class="pill">ROOM <b>' + esc(s.code) + '</b></div>') + howtoCard(s, { tv: true, secs: (s.howto.ends - s.now) / 1000 }) + '</div>';
    else if (s.phase === 'results') stage.innerHTML = results(s);
    else if (s.phase === 'trivia' && s.trivia) stage.innerHTML = trivia(s);
    else stage.innerHTML = lobby(s);
    const scr = s.phase + ':' + (s.trivia ? s.trivia.stage + s.trivia.index : '') + ':' + (s.play?.stage || '');
    if (scr !== ui.lastScr) { ui.lastScr = scr; stage.firstElementChild?.classList.add('enter'); }
    if (s.phase === 'results') paintResults(s);
    tick();
  }
  const header = (s, right = '') => '<header class="th"><div class="hleft"><div class="brand"><span class="g">GAME</span><span class="n">NIGHT</span></div>'
    + '<div class="tag">FRIENDS &amp; FAMILY</div></div><div class="hright">' + right + '</div></header>';
  const conn = (s) => s.players.filter(p => p.connected).length;

  // ---------- lobby (mockup 01) ----------
  function lobby(s) {
    const ps = s.players; const teams = s.teamMode === 'teams';
    const right = '<div class="pill"><span class="dot"></span>Room open · ' + conn(s) + (conn(s) === 1 ? ' player' : ' players') + '</div><div class="pill">' + ICON.tv + ' TV Mode</div><button class="pill newroom" data-act="newroom">New room</button><button class="pill closeroom" data-act="closeroom">Close room</button>';
    const pl = ps.map(p => '<div class="pl' + (p.id === ui.newPid && Date.now() - ui.newT < 6000 ? ' new' : '') + (p.connected ? '' : ' away') + '">' + avatar(p, 62, { teamRing: teams })
      + '<div class="pt"><div class="nm">' + esc(p.name) + (p.host ? ' <span class="crownb">' + ICON.crown + '</span>' : '') + '</div><div class="tm ' + (teams && p.team ? p.team : '') + '">'
      + (!p.connected ? 'Reconnecting...' : teams && p.team ? cap(p.team) + ' team' : 'In the room') + '</div></div>' + (p.ready ? '<span class="rd">' + ICON.check + '</span>' : '') + (!p.host && p.connected ? '<button class="mkhost" data-act="mkhost" data-v="' + p.id + '" title="Make ' + esc(p.name) + ' the host" aria-label="Make ' + esc(p.name) + ' the host">' + ICON.crown + '</button>' : '') + '</div>').join('');
    const empty = Array.from({ length: ps.length >= 5 ? 0 : Math.max(0, Math.min(2, CONFIG.maxPlayers - ps.length)) }, () => '<div class="pl empty"><div class="slot"></div><div class="nm">Open seat</div></div>').join('');
    const last = ps.find(p => p.id === ui.newPid);
    const games = s.games.map(g => '<button class="game' + (s.game === g.id ? ' sel' : '') + (g.ready ? '' : ' soon') + '" data-act="game" data-v="' + g.id + '">'
      + (s.game === g.id ? '<span class="pick">' + ICON.check + (s.pickMode === 'vote' && (s.votes?.[g.id] || []).length ? ' TOP PICK' : ' PICKED') + '</span>' : '')
      + ((s.votes?.[g.id] || []).length ? '<span class="vbadge"><b>' + s.votes[g.id].length + '</b>' + s.votes[g.id].slice(0, 3).map(id => { const q = s.players.find(x => x.id === id); return q ? avatar(q, 26) : ''; }).join('') + '</span>' : '') + (g.ready ? '' : '<span class="soonb">COMING SOON</span>')
      + '<div class="gi">' + GAME_ICONS[g.id] + '</div><div class="gn">' + esc(g.name) + '</div><div class="gt">' + esc(g.tag) + '</div></button>').join('');
    let setup = '';
    if (teams) {
      const col = (t) => '<div class="tcol ' + t + '" data-drop="' + t + '"><div class="tch"><span><img class="crest" src="/assets/svg/team-' + t + '.svg" alt="">' + t.toUpperCase() + ' TEAM</span><span>' + ps.filter(p => p.team === t).length + '</span></div><div class="tchips">'
        + ps.filter(p => p.team === t).map(p => '<div class="chip' + (isH2H(s) && s.duel.includes(p.id) ? ' plays' : '') + '" data-drag="' + p.id + '">' + avatar(p, 44) + '<span>' + esc(p.name) + '</span>' + (isH2H(s) ? (s.duel.includes(p.id) ? '<b class="pl-b">PLAYING</b>' : '<b class="pl-b off">NEXT UP</b>') : '') + '</div>').join('') + '</div></div>';
      setup = '<div class="setup"><div class="sh"><div class="lbl">Red vs Blue</div><div class="hint">' + (isH2H(s) ? 'Up to 2 per team play each match, the rest rotate in. Swap on the host phone.' : 'Drag players between teams · any number per team') + '</div><button class="btn purple shuf" data-act="shuffle">' + ICON.shuffle + ' Shuffle teams</button></div><div class="tboard">' + col('red') + col('blue') + '</div>' + '</div>';
    } else if (s.teamMode === '1v1') {
      setup = '<div class="setup"><div class="sh"><div class="lbl">1v1 duel</div><div class="hint">Pick the 2 players. Everyone else watches' + (isH2H(s) ? ' and rotates in next match' : '') + '.</div></div><div class="duel">'
        + ps.map(p => '<button class="dpick' + (s.duel.includes(p.id) ? ' on' : '') + '" data-act="duel" data-v="' + p.id + '">' + avatar(p, 48) + '<span>' + esc(p.name) + '</span></button>').join('') + '</div></div>';
    } else if (b4How(s.game, ICON)) {
      setup = b4How(s.game, ICON, false);
    } else if (s.game === 'rope') {
      setup = '<div class="setup ffa"><div class="sh"><div class="lbl">How ' + esc(gameName('rope')) + ' works</div></div><div class="how">' + HOWTO.rope.steps.map(([ic, b, t]) => '<div>' + ICON[ic] + '<b>' + b + '</b><span>' + t + '</span></div>').join('') + '</div></div>';
    } else if (s.game === 'balloon') {
      setup = '<div class="setup ffa"><div class="sh"><div class="lbl">How ' + esc(gameName('balloon')) + ' works</div></div><div class="how">' + HOWTO.balloon.steps.map(([ic, b, t]) => '<div>' + ICON[ic] + '<b>' + b + '</b><span>' + t + '</span></div>').join('') + '</div></div>';
    } else if (s.game === 'papertoss') {
      setup = '<div class="setup ffa"><div class="sh"><div class="lbl">How ' + esc(gameName('papertoss')) + ' works</div></div><div class="how">' + HOWTO.papertoss.steps.map(([ic, b, t]) => '<div>' + ICON[ic] + '<b>' + b + '</b><span>' + t + '</span></div>').join('') + '</div></div>';
    } else if (s.game === 'quickdraw') {
      setup = '<div class="setup ffa"><div class="sh"><div class="lbl">How ' + esc(gameName('quickdraw')) + ' works</div></div><div class="how">' + HOWTO.quickdraw.steps.map(([ic, b, t]) => '<div>' + ICON[ic] + '<b>' + b + '</b><span>' + t + '</span></div>').join('') + '</div></div>';
    } else if (s.game === 'swarm') {
      setup = '<div class="setup ffa"><div class="sh"><div class="lbl">How ' + esc(gameName('swarm')) + ' works</div></div><div class="how">' + HOWTO.swarm.steps.map(([ic, b, t]) => '<div>' + ICON[ic] + '<b>' + b + '</b><span>' + t + '</span></div>').join('') + '</div></div>';
    } else if (s.game === 'rally') {
      setup = '<div class="setup ffa"><div class="sh"><div class="lbl">How ' + esc(gameName('rally')) + ' works</div></div><div class="how">'
        + '<div>' + ICON.phone + '<b>Drag to move</b><span>Slide your finger on your phone. Your paddle follows it on the TV.</span></div>'
        + '<div>' + ICON.bolt + '<b>Flick to smash</b><span>Flick or tap SMASH right before the ball arrives for a power hit.</span></div>'
        + '<div>' + ICON.trophy + '<b>' + '1v1 or 2v2 · 4 max</b><span>Get the ball past the other side. With 5+ in the room, others watch and rotate in each match.</span></div></div></div>';
    } else if (s.game === 'doodle' || s.game === 'forehead') { // B5 word games
      const D = s.game === 'doodle';
      setup = '<div class="setup ffa"><div class="sh"><div class="lbl">How ' + esc(gameName(s.game)) + ' works</div></div><div class="how">' + (D
        ? '<div>' + ICON.phone + '<b>One player draws</b><span>The drawer picks a secret word and draws it on their phone. It shows up here live.</span></div>'
          + '<div>' + ICON.bolt + '<b>Type your guesses</b><span>' + (teams ? 'Your team guesses your teammate\'s drawing.' : 'Everyone else guesses.') + ' Faster right guesses score more.</span></div>'
          + '<div>' + ICON.trophy + '<b>Everyone draws</b><span>Turns rotate until everyone has drawn. The drawer scores for every right guess.</span></div>'
        : '<div>' + ICON.phone + '<b>Phone on your forehead</b><span>The guesser faces away from the TV. Everyone else sees the word.</span></div>'
          + '<div>' + ICON.brain + '<b>Give clues</b><span>Describe it or act it out, never say it. The guesser taps GOT IT or PASS.</span></div>'
          + '<div>' + ICON.trophy + '<b>+100 per word</b><span>Everyone gets a turn' + (teams ? '. Teams take turns, points go to the team.' : '. Most words wins.') + '</span></div>') + '</div></div>';
    } else if (s.game === 'hop') {
      setup = '<div class="setup ffa"><div class="sh"><div class="lbl">How ' + esc(gameName('hop')) + ' works</div></div><div class="how">'
        + '<div>' + ICON.bolt + '<b>Tap to hop</b><span>Tap your phone to flap. Fly through the gaps in the neon gates.</span></div>'
        + '<div>' + ICON.brain + '<b>Same course for all</b><span>Everyone flies at once on the same gates. It speeds up slowly.</span></div>'
        + '<div>' + ICON.flame + '<b>Last one up</b><span>Crash and you\'re out. Highest score wins' + (s.teamMode === 'teams' ? ', team score is the average' : '') + '.</span></div></div></div>';
    } else {
      setup = '<div class="setup ffa"><div class="sh"><div class="lbl">How ' + esc(gameName('trivia')) + ' works</div></div><div class="how">'
        + '<div>' + ICON.brain + '<b>One difficulty for all</b><span>Host picks Easy, Medium or Hard. Everyone gets the same question. Easy has picture answers.</span></div>'
        + '<div>' + ICON.bolt + '<b>Fast and right wins more</b><span>500 points for a right answer plus up to 500 for speed.</span></div>'
        + '<div>' + ICON.flame + '<b>Race rounds</b><span>Every 4th question is the same for everyone. Fastest right answer gets +250.</span></div></div></div>';
    }
    const seg = (key, vals, cur, fmtv) => '<div class="seg">' + vals.map(v => '<button class="' + (v === cur ? 'on' : '') + '" data-act="set-' + key + '" data-v="' + v + '">' + fmtv(v) + '</button>').join('') + '</div>';
    const settings = B4[s.game] ? '<div class="settings"><div class="lbl">' + B4[s.game].lenLabel + '</div>' + seg('len', ['short', 'normal', 'long'], s.settings.length, v => B4[s.game].long[v]) + (s.game === 'golf' ? '<div class="lbl">Course</div>' + seg('course', ['easy', 'mixed', 'hard'], s.settings.course || 'mixed', v => ({ easy: 'Easy', mixed: 'Mixed', hard: 'Hard' })[v]) : '') + '</div>'
      : s.game === 'rally' ? '<div class="settings"><div class="lbl">Match</div>' + seg('len', ['short', 'normal', 'long'], s.settings.length, v => ({ short: 'Short (to 3 / 1 min)', normal: 'Normal (to 5 / 90 s)', long: 'Long (to 7 / 2 min)' })[v]) + '</div>'
      : (s.game === 'doodle' || s.game === 'forehead') ? wordSettings(s, seg)
      : s.game === 'rope' ? '<div class="settings"><div class="lbl">Length</div>' + seg('len', ['short', 'normal', 'long'], s.settings.length, v => ({ short: '1 pull', normal: 'Best of 3', long: 'Best of 5' })[v]) + '</div>'
      : s.game === 'balloon' ? '<div class="settings"><div class="lbl">Length</div>' + seg('len', ['short', 'normal', 'long'], s.settings.length, v => ({ short: '3 balloons', normal: '5 balloons', long: '7 balloons' })[v]) + '</div>'
      : s.game === 'papertoss' ? '<div class="settings"><div class="lbl">Rounds</div>' + seg('len', ['short', 'normal', 'long'], s.settings.length, v => ({ short: '3 rounds', normal: '5 rounds', long: '7 rounds' })[v]) + '</div>'
      : s.game === 'quickdraw' ? '<div class="settings"><div class="lbl">Draws</div>' + seg('len', ['short', 'normal', 'long'], s.settings.length, v => ({ short: '3 draws', normal: '5 draws', long: '7 draws' })[v]) + '</div>'
      : s.game === 'swarm' ? '<div class="settings"><div class="lbl">Round</div>' + seg('len', ['short', 'normal', 'long'], s.settings.length, v => ({ short: '1 min', normal: '90 sec', long: '2 min' })[v]) + '</div>'
      : s.game === 'hop' ? ''
      : '<div class="settings"><div class="lbl">Difficulty</div>' + seg('lvl', ['easy', 'medium', 'hard'], s.settings.level, v => LVL[v]) + '<div class="lbl">Questions</div>' + seg('q', CONFIG.trivia.questionChoices, s.settings.questions, v => v)
      + '<div class="lbl">Timer</div>' + seg('t', CONFIG.trivia.timerChoices, s.settings.timer, v => v + 's') + '</div>';
    const tp = (t) => '<div class="tp ' + t[0] + '"><div class="mini">' + ps.filter(p => p.team === t).slice(0, 5).map(p => avatar(p, 40)).join('') + '</div>' + cap(t) + ' Team</div>';
    return '<div class="lobbyv">' + header(s, right) + '<main>'
      + '<div class="left"><section class="panel join"><div class="qr">' + qr + '</div><div><div class="lbl">Scan to join</div><div class="or">or go to the link and enter this code</div>'
      + '<div class="code">' + s.code.split('').map(c => '<span>' + c + '</span>').join('') + '</div><div class="url">' + esc(joinUrl.replace(/^https?:\/\//, '')) + '</div><div class="hostnote">' + ICON.crown + '<span>Hosting from here? Join on your phone too. The <b>crown</b> gets host controls. Tap a crown below to switch.</span></div></div></section>'
      + '<section class="panel players"><div class="ph"><div class="lbl">Players in the room</div><div class="count">' + ps.length + ' / ' + CONFIG.maxPlayers + '</div></div><div class="plist">' + pl + empty + '</div>'
      + '<div class="joined">' + (last ? esc(last.name) + ' just joined' : ps.length ? 'Phones are the controllers. Crown = host remote.' : '<img class="waitart" src="/assets/svg/waiting.svg" alt="">Waiting for the first phone to join...') + '</div></section></div>'
      + '<section class="panel gpanel">' + flowPicker(s) + roomOptions(s, room.s.privacy?.pin, true) + '<div class="gh"><div class="lbl">Pick a game</div><div class="hint">Tap a game · or let players vote on their phones</div></div><div class="games' + (s.games.length > 5 ? ' many' : '') + '">' + games + '</div>' + setup + settings + '</section>'
      + '</main><footer>' + '<div class="modes"><div class="lbl">Format</div>' + modeSeg(s, 'big') + '</div>'
      + '<div class="teams">' + (teams ? tp('red') + tp('blue') : s.canStart ? '<div class="why">' + esc(s.canStart) + '</div>' : '') + '</div>'
      + '<button class="start" data-act="start"' + (s.canStart ? ' disabled' : '') + '>' + ICON.bolt + ' START</button></footer></div>';
  }

  // ---------- trivia ----------
  function trivia(s) {
    const t = s.trivia; const byId = Object.fromEntries(s.players.map(p => [p.id, p]));
    const prog = '<div class="qprog"><span>Question ' + Math.min(t.index + 1, t.total) + ' of ' + t.total + '</span><div class="dots">' + Array.from({ length: t.total }, (_, i) => '<i class="' + (i < t.index ? 'done' : i === t.index ? 'cur' : '') + ((i + 1) % CONFIG.trivia.raceEvery === 0 ? ' race' : '') + '"></i>').join('') + '</div></div>';
    const right = prog + '<div class="pill">ROOM <b>' + esc(s.code) + '</b></div>';
    const head = '<header class="th"><div class="hleft"><div class="brand sm"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="tag">' + esc(gameName('trivia')).toUpperCase() + '</div></div><div class="hright">' + right + '</div></header>';
    if (t.stage === 'intro') {
      return '<div class="triv">' + head + '<div class="tintro pop">' + catIcon(t.category, 190) + '<div class="lbl">Question ' + (t.index + 1) + ' of ' + t.total + '</div><div class="bigcat">' + esc(cap(t.category)) + '</div>'
        + (t.race ? '<div class="raceban">' + ICON.flame + ' RACE ROUND · same question for everyone · fastest right answer +250</div>' : '<div class="introsub">Everyone gets a question at their own level</div>') + '<div class="getready">Get ready...</div></div></div>';
    }
    if (t.stage === 'standings' || t.stage === 'final') return '<div class="triv">' + head + standings(s, byId) + '</div>';
    const reveal = t.stage === 'reveal';
    const keys = Object.keys(t.qs).sort((a, b) => ['easy', 'medium', 'hard', 'race'].indexOf(a) - ['easy', 'medium', 'hard', 'race'].indexOf(b));
    const cards = keys.map(k => {
      const q = t.qs[k]; const who = t.players.filter(id => t.race || t.levelOf[id] === k).map(id => byId[id]).filter(Boolean);
      const ans = q.answers.map((a, i) => '<div class="ans a' + (i + 1) + (reveal ? (i === q.correct ? ' right' : ' dim') : '') + '"><span class="sh">' + SHAPES[i] + '</span>'
        + (q.pics ? '<span class="pic">' + pic(q.pics[i]) + '</span>' : '') + '<span class="tx">' + esc(a) + '</span>' + (reveal && i === q.correct ? '<span class="mark">' + ICON.check + '</span>' : '') + '</div>').join('');
      return '<section class="qcard panel lv-' + k + (q.pics ? ' haspics' : '') + '"><div class="qh"><span class="level ' + k + '">' + LVL[k] + '</span><div class="qwho">' + who.map(p => avatar(p, 34)).join('') + '</div></div>'
        + '<div class="qq' + (q.q.length > 70 ? ' long' : '') + '">' + esc(q.q) + '</div><div class="qans">' + ans + '</div>'
        + (reveal && q.note ? '<div class="qnote">' + esc(q.note) + '</div>' : '') + '</section>';
    }).join('');
    const strip = t.players.map(id => {
      const p = byId[id]; if (!p) return ''; const r = reveal && t.results?.[id]; const done = t.answered.includes(id);
      return '<div class="sp' + (reveal ? (r?.ok ? ' ok' : ' no') : done ? ' done' : '') + '">' + avatar(p, 54, { teamRing: t.teamMode === 'teams' }) + '<div><b>' + esc(p.name) + '</b><span>'
        + (reveal ? (r?.ok ? '+' + fmt(r.pts) + (r.fastest ? ' FASTEST' : '') : r?.choice == null ? 'No answer' : 'Missed') : done ? 'Locked in' : 'Thinking...') + '</span></div></div>';
    }).join('');
    const teamBar = t.teams ? '<div class="tsc"><div class="r">RED <b>' + fmt(t.teams.red) + '</b></div><div class="b">BLUE <b>' + fmt(t.teams.blue) + '</b></div></div>' : '';
    return '<div class="triv">' + head + '<div class="qtop"><div class="qcat"><div class="lbl">' + catIcon(t.category, 30) + (t.race ? 'Race round · ' : '') + esc(cap(t.category)) + '</div><div class="qmsg">'
      + (reveal ? 'Here are the answers!' : t.answered.length + ' of ' + t.players.length + ' locked in') + '</div></div>' + teamBar
      + '<div class="bigring" data-ring><div>' + (reveal ? ICON.check : '') + '</div></div></div>'
      + '<div class="qcards n' + keys.length + '">' + cards + '</div><div class="strip">' + strip + '</div></div>';
  }
  function standings(s, byId) {
    const t = s.trivia; const fin = t.stage === 'final';
    const order = (fin && t.ranked) || t.players.slice().sort((a, b) => t.score[b] - t.score[a]);
    const max = Math.max(1, ...order.map(id => t.score[id]));
    let title = fin ? 'Final scores' : 'Standings';
    let win = '';
    if (fin) {
      if (t.teams) { const w = t.teams.red === t.teams.blue ? null : t.teams.red > t.teams.blue ? 'red' : 'blue'; win = w ? '<div class="winner ' + w + '">' + cap(w) + ' team wins!</div>' : '<div class="winner">It\'s a tie!</div>'; }
      else { const p = byId[order[0]]; win = p ? '<div class="winner">' + esc(p.name) + ' wins!</div>' : ''; }
    }
    const rows = order.map((id, i) => { const p = byId[id]; if (!p) return ''; return '<li class="' + (i === 0 ? 'first' : '') + '"><span class="rk">' + (i + 1) + '</span>' + avatar(p, 56, { teamRing: t.teamMode === 'teams' })
      + '<span class="nm">' + esc(p.name) + '</span><div class="bar"><i style="width:' + Math.round(100 * t.score[id] / max) + '%"></i></div><span class="pt">' + fmt(t.score[id]) + '</span><span class="cr">' + (t.correctCount?.[id] || 0) + ' right</span></li>'; }).join('');
    const tsc = t.teams ? '<div class="tscore"><div class="r"><span>RED TEAM</span><b>' + fmt(t.teams.red) + '</b><em>avg per player</em></div><div class="b"><span>BLUE TEAM</span><b>' + fmt(t.teams.blue) + '</b><em>avg per player</em></div></div>' : '';
    const btns = fin ? nightBoard(s, 40) + (voteOpen(s) && s.flow === 'night' ? voteChips(s) : '') + finButtons(s, 'Play again', 'ghost') : '<div class="nextq">Next question coming up...</div>';
    return '<div class="stand pop"><div class="lbl">' + title + '</div>' + win + tsc + '<ol class="rank">' + rows + '</ol>' + btns + '</div>';
  }

  // ---------- results ----------
  function results(s) {
    const r = s.results;
    return '<div class="resv">' + header(s, '<div class="pill">ROOM <b>' + esc(s.code) + '</b></div>') + '<main><div class="rimg"><img alt="Game night results" id="resimg"></div>'
      + '<div class="rside"><img class="podium" src="/assets/svg/podium.svg" alt=""><div class="lbl">Tonight\'s results</div><div class="rtitle">' + (r.champion ? esc(r.champion.name) + '<span>is the champion!</span>' : 'Thanks for playing!') + '</div>'
      + '<p>' + r.games + (r.games === 1 ? ' game' : ' games') + ' · ' + r.players + ' players. Everyone can save this picture from their phone.</p>'
      + '<div class="rbtns"><button class="btn gold" data-act="save">' + ICON.save + ' Save image</button><button class="btn green" data-act="lobby">Keep playing</button><a class="btn ghost" href="/host.html?new=1">Start a new night</a></div></div></main></div>';
  }
  function paintResults(s) {
    const key = JSON.stringify(s.results);
    const img = stage.querySelector('#resimg');
    if (ui.resultsKey === key && ui.resultsUrl) { img.src = ui.resultsUrl; return; }
    ui.resultsKey = key; const c = document.createElement('canvas'); ui.canvas = c;
    Promise.resolve(drawResults(c, s.results)).then(() => { ui.resultsUrl = c.toDataURL('image/png'); const i = stage.querySelector('#resimg'); if (i) i.src = ui.resultsUrl; });
  }

  // ---------- timer ----------
  function tick() {
    const ring = stage.querySelector('[data-ring]'); const t = ui.st?.trivia;
    if (ring && t) {
      if (t.stage === 'question') { const left = Math.max(0, ui.deadline - Date.now()); const pct = left / (t.timer * 1000); ring.style.setProperty('--p', (pct * 100).toFixed(1) + '%'); ring.firstChild.textContent = Math.ceil(left / 1000); ring.classList.toggle('low', left < 5000); }
      else { ring.style.setProperty('--p', '0%'); ring.classList.add('done'); }
    }
  }
  setInterval(tick, 200);

  // ---------- input (mouse/touch on the TV page) ----------
  stage.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b || ui.justDragged) return;
    const v = b.dataset.v; sfx.tap();
    switch (b.dataset.act) {
      case 'game': { const g = ui.st.games.find(x => x.id === v); if (g?.ready) cmd('game', { game: v }); else toastTV(g.name + ' is coming soon'); break; }
      case 'mode': cmd('mode', { mode: v }); break;
      case 'mkhost': cmd('makeHost', { pid: v }); toastTV('Host controls moved to ' + (ui.st.players.find(p => p.id === v)?.name || 'them')); break;
      case 'shuffle': cmd('shuffle'); break;
      case 'duel': cmd('duel', { pid: v }); break;
      case 'flow': cmd('flow', { flow: v }); break;
      case 'pickmode': cmd('pickMode', { v }); break;
      case 'skipintro': cmd('skipIntro'); break;
      case 'privacy': cmd('privacy', { v }); break;
      case 'newpin': cmd('newPin'); break;
      case 'nightlen': cmd('nightLen', { n: +v }); break;
      case 'set-q': cmd('settings', { questions: +v }); break;
      case 'set-lvl': cmd('settings', { level: v }); break;
      case 'set-t': cmd('settings', { timer: +v }); break;
      case 'set-len': cmd('settings', { length: v }); break;
      case 'set-course': cmd('settings', { course: v }); break;
      case 'set-word': cmd('settings', { word: { [b.dataset.k]: b.dataset.k === 'deck' ? v : +v } }); break;
      case 'start': cmd('start'); break;
      case 'again': cmd('again'); break;
      case 'lobby': cmd('lobby'); break;
      case 'endnight': cmd('endNight'); break;
      case 'closeroom': case 'newroom': { const nr = b.dataset.act === 'newroom';
        if (confirm(nr ? 'Start a new room? Everyone in this room will be sent out.' : 'Close this room? Everyone will be sent out.')) window.__closeRoom?.(nr ? '/host.html?new=1' : '/'); break; }
      case 'endgame': {
        if (b.dataset.armed) { cmd('endGame'); break; }
        b.dataset.armed = '1'; b.classList.add('armed'); b.textContent = 'Click again to end';
        setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.classList.remove('armed'); b.textContent = 'End game'; } }, 3500);
        break;
      }
      case 'save': if (ui.canvas) saveCanvas(ui.canvas); break;
    }
  });
  root.querySelector('.mute').addEventListener('click', () => { sfx.toggle(); render(); });
  // drag players between team columns (mouse); a plain click switches team
  stage.addEventListener('pointerdown', (e) => {
    const chip = e.target.closest('[data-drag]'); if (!chip) return;
    e.preventDefault(); const pid = chip.dataset.drag; const st = { x: e.clientX, y: e.clientY }; let ghost = null; ui.dragging = true;
    const move = (ev) => {
      if (!ghost && Math.hypot(ev.clientX - st.x, ev.clientY - st.y) > 8) { ghost = chip.cloneNode(true); ghost.classList.add('ghost'); document.body.appendChild(ghost); chip.classList.add('lifted'); }
      if (ghost) { ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; stage.querySelectorAll('[data-drop]').forEach(d => d.classList.remove('over')); document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-drop]')?.classList.add('over'); }
    };
    const up = (ev) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      ui.dragging = false; const p = ui.st.players.find(x => x.id === pid);
      if (ghost) { ghost.remove(); const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-drop]'); if (over && p && over.dataset.drop !== p.team) { cmd('move', { pid, team: over.dataset.drop }); sfx.lock(); } ui.justDragged = true; setTimeout(() => ui.justDragged = false, 50); }
      else if (p && ev.type === 'pointerup') cmd('move', { pid, team: p.team === 'red' ? 'blue' : 'red' });
      ui.pending = false; render();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  ui.st = room.publicView(); render();
  return { ui };
}
let tt;
function toastTV(text) { let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast tvtoast'; document.body.appendChild(t); } t.textContent = text; t.classList.remove('hidden'); clearTimeout(tt); tt = setTimeout(() => t.classList.add('hidden'), 2600); }
// B5: Doodle Dash / Forehead Frenzy lobby settings. Difficulty picks the word pool (Kids / All Ages / Teen & Adult).
function wordSettings(s, seg) {
  const W = CONFIG.word, ws = s.settings.word || {}, D = s.game === 'doodle';
  const wseg = (k, vals, cur, f, wrap) => '<div class="seg"' + (wrap ? ' style="flex-wrap:wrap"' : '') + '>' + vals.map(v => '<button class="' + (v === cur ? 'on' : '') + '" data-act="set-word" data-k="' + k + '" data-v="' + esc(v) + '">' + f(v) + '</button>').join('') + '</div>';
  return '<div class="settings"><div class="lbl">Words</div>' + seg('lvl', ['easy', 'medium', 'hard'], s.settings.level, v => ({ easy: 'Kids', medium: 'All Ages', hard: 'Teen & Adult' })[v])
    + '<div class="lbl">Turn</div>' + wseg(D ? 'doodleTime' : 'frenzyTime', D ? W.doodleTimes : W.frenzyTimes, D ? ws.doodleTime : ws.frenzyTime, v => v + 's')
    + '<div class="lbl">Rounds</div>' + wseg('rounds', W.rounds, ws.rounds, v => v)
    + (D ? '' : '<div class="lbl">Deck</div>' + wseg('deck', W.decks, ws.deck, v => v === 'mix' ? 'Mix It Up' : esc(v), true)) + '</div>';
}

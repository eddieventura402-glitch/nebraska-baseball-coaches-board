// Phone app: join, lobby/teams, host controls, Family Trivia controller, results + Save Image.
// Same code runs for players who joined by code/link and for the host's own phone in No-TV mode.
import { avatar, pic, esc, AVATARS, AVATAR_KEYS, COLORS, SHAPES, GAME_ICONS, ICON } from './art.js';
import { sfx } from './sfx.js';
import { drawResults, saveCanvas } from './results.js';
import { cleanCode } from './net.js';
import { mountPhonePlay, phonePlayFinal } from './phoneplay.js';
import { gameName, CONFIG, teamLabel } from './engine.js';
import { B4, isH2H } from './games/extra.js'; // Putt Party, Puck Rush lobby bits
import { flowPicker, nightBoard, finButtons, FLOW, roomOptions, voteRow, voteOpen, howtoCard, modeSeg, modeNote, HOWTO } from './flow.js';

const CATS = ['animals', 'movies', 'food', 'geography', 'music', 'science', 'holidays', 'sports'];
const catIcon = (c, size) => CATS.includes(c) ? '<img class="caticon" src="/assets/svg/cat-' + c + '.svg" width="' + size + '" height="' + size + '" alt="">' : '';
const LVL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const SND_ON = '<img src="/assets/svg/ui-sound-on.svg" width="24" height="24" alt="">';
const SND_OFF = '<img src="/assets/svg/ui-sound-off.svg" width="24" height="24" alt="">';
export const soundBtn = () => '<button class="sndbtn' + (sfx.muted ? ' off' : '') + '" data-act="mute" aria-label="' + (sfx.muted ? 'Sound off' : 'Sound on') + '">' + (sfx.muted ? SND_OFF : SND_ON) + '</button>';
const OLDL = { kid: 'easy', teen: 'medium', adult: 'hard' };
const MODE = { ffa: 'Free-for-all', '1v1': '1v1', teams: 'Teams' };
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : '';
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : (n % 10 < 4 ? n % 10 : 0)] || 'th');

export function startPlayer({ root, code: code0 = '', hostDevice = false, solo = false, resume = false, makeLink, onCreateRoom, onCloseRoom }) {
  const saved = JSON.parse(localStorage.getItem('gn-profile') || 'null') || {};
  const ui = {
    screen: 'join', code: cleanCode(code0), status: 'idle', err: '', st: null, you: null,
    profile: { name: saved.name || '', avatar: saved.avatar || 'initial', color: saved.color || COLORS[0], level: LVL[saved.level] ? saved.level : (OLDL[saved.level] || 'medium') },
    dragging: false, pendingRender: false, resultsUrl: null, resultsKey: '', hostOpen: true, lastStage: '',
  };
  let link = null;
  const sessKey = () => 'gn-session-' + ui.code;

  function connect() {
    ui.screen = 'connecting'; ui.err = ''; render();
    link = makeLink(ui.code, {
      onOpen() { const s = JSON.parse(localStorage.getItem(sessKey()) || 'null'); link.send({ t: 'hello', ...ui.profile, pin: ui.pin || null, token: s?.token || null }); },
      onStatus(s) { ui.status = s; renderStatus(); },
      onMessage(m) { handle(m); },
    });
    link.connect();
  }
  function handle(m) {
    if (m.t === 'welcome') { localStorage.setItem(sessKey(), JSON.stringify({ token: m.token, at: Date.now() })); ui.screen = 'room'; sfx.join(); return; }
    if (m.t === 'reject') {
      localStorage.removeItem(sessKey());
      if (m.reason === 'pin' || m.reason === 'badpin' || m.reason === 'pinlock') ui.needPin = true;
      if (m.reason === 'pinlock') { ui.err = 'Too many wrong PINs. Wait a minute, then try again.'; ui.screen = 'join'; link?.close?.(); link = null; render(); return; }
      if (m.reason === 'closed') { ui.err = 'The host closed this room. Thanks for playing!'; ui.code = ''; }
      ui.err = m.reason === 'closed' ? ui.err : m.reason === 'pin' ? 'This room is private. Ask the host for the 4-digit PIN.' : m.reason === 'badpin' ? 'That PIN didn\'t match. Check with the host and try again.' : m.reason === 'full' ? 'That room is full (8 players max).' : m.reason === 'removed' ? 'The host removed you from the room.' : 'Could not join. Try again.';
      ui.screen = 'join'; link?.close?.(); link = null; render(); return;
    }
    if (m.t === 'rt') { ui.playCtl?.onRt(m); return; }
    if (m.t === 'state') {
      const prev = ui.st; ui.st = m.s; ui.you = m.you; ui.screen = 'room';
      for (const e of m.ev || []) onEvent(e, prev);
      cueSounds(prev, m.s);
      if (ui.dragging) ui.pendingRender = true; else render();
    }
  }
  function onEvent(e) {
    if (e.kind === 'error' && ui.you?.host) toast(e.text);
    if (e.kind === 'shuffled') toast('Teams shuffled!');
  }
  function cueSounds(prev, s) {
    const a = prev?.trivia?.stage, b = s.trivia?.stage;
    const key = (s.trivia?.index ?? '') + b + (s.play ? s.play.id + s.play.stage : '');
    if (key === ui.lastStage) return; ui.lastStage = key;
    if (b === 'intro') sfx.whoosh();
    if (b === 'reveal' && s.trivia.results?.[ui.you?.pid]) s.trivia.results[ui.you.pid].ok ? sfx.correct() : sfx.wrong();
    if (b === 'final' || (s.phase === 'play' && s.play?.stage === 'final' && prev?.play?.stage !== 'final')) sfx.fanfare();
  }
  const send = (m) => { if (!link?.send(m)) toast('Reconnecting...'); };
  const cmd = (c, extra = {}) => send({ t: 'cmd', cmd: c, ...extra });

  // ---------- rendering ----------
  function render() {
    if (ui.screen === 'room' && ui.st?.phase === 'play' && ui.st.play && ui.st.play.stage !== 'final' && ui.you) {
      root.className = 'phone' + (ui.st.mode === 'notv' ? ' notv' : '');
      if (!ui.playCtl || ui.playCtl.id !== ui.st.play.id) { ui.playCtl?.destroy(); ui.playCtl = mountPhonePlay(root, { send: (m) => link?.send(m), getState: () => ({ st: ui.st, you: ui.you }) }); }
      ui.playCtl.update(ui.st, ui.you); renderStatus(); return;
    }
    if (ui.playCtl) { ui.playCtl.destroy(); ui.playCtl = null; }
    root.className = 'phone' + (ui.st?.mode === 'notv' && ui.screen === 'room' ? ' notv' : '');
    if (ui.screen === 'join') root.innerHTML = joinScreen();
    else if (ui.screen === 'connecting') root.innerHTML = shell('', '<div class="center-msg"><div class="spinner"></div><h2>Joining room ' + esc(ui.code) + '...</h2><p class="connmsg">' + statusText(ui.status) + '</p><button class="btn ghost" data-act="cancel">Cancel</button></div>');
    else root.innerHTML = roomScreen();
    const scr = ui.screen + ':' + (ui.st?.phase || '') + ':' + (ui.st?.trivia ? ui.st.trivia.stage + ui.st.trivia.index : '') + ':' + (ui.st?.play?.stage || '');
    if (scr !== ui.lastScr) { ui.lastScr = scr; root.querySelector('.ctl')?.classList.add('enter'); }
    renderStatus(); afterRender();
  }
  function statusText(s) { return { connecting: 'Finding the room...', noroom: 'No room with that code yet. Is the TV page open?', offline: 'Your connection dropped. Retrying...', reconnecting: 'Reconnecting...', connected: 'Connected' }[s] || ''; }
  function renderStatus() {
    let b = root.querySelector('.netbar');
    const bad = ui.screen === 'room' && ui.status && ui.status !== 'connected';
    const cm = root.querySelector('.connmsg'); if (cm) cm.textContent = statusText(ui.status);
    if (!b) return; b.classList.toggle('hidden', !bad); b.textContent = statusText(ui.status);
  }
  // Always-visible way out, top right. Hosting on this phone = close the room; anyone else = leave (a TV-mode host hands off to the next player).
  function exitTop() {
    if (!ui.st || !ui.you || ui.screen !== 'room') return '';
    return hostDevice ? '<button class="sndbtn exittop" data-act="closeroom" aria-label="Close room"><img src="/assets/svg/ui-close-room.svg" width="20" height="20" alt=""></button>'
      : '<button class="sndbtn exittop" data-act="leave" aria-label="Leave room"><img src="/assets/svg/ui-leave.svg" width="20" height="20" alt=""></button>';
  }
  const nextHost = () => (ui.st?.players || []).find(p => p.id !== ui.you?.pid && p.connected && !p.left);
  function shell(board, body, opts = {}) {
    const room = solo ? '<div class="pill roompill"><b>SOLO</b></div>' : ui.code ? '<div class="pill roompill">' + (ui.screen === 'room' && ui.you ? '' : 'ROOM ') + '<b>' + esc(ui.code) + '</b></div>' : '<div class="pill roompill">No account needed</div>';
    return '<div class="bg"></div><div class="stage"><div class="top"><div class="brand"><span class="g">GAME</span><span class="n">NIGHT</span></div><div class="topright">' + room + soundBtn() + exitTop() + '</div></div>'
      + '<div class="netbar hidden"></div>' + (board ? '<section class="board panel">' + board + '</section>' : '') + '<main class="ctl' + (opts.cls ? ' ' + opts.cls : '') + '">' + body + '</main></div>';
  }
  function joinScreen() {
    const pf = ui.profile;
    const code = hostDevice ? '' : '<label class="lbl">Room code</label><div class="codebox" data-act="focus-code">' + [0, 1, 2, 3].map(i => '<div class="codetile' + (i === Math.min(ui.code.length, 3) ? ' cur' : '') + '">' + esc(ui.code[i] || '') + '</div>').join('') + '<input id="code" aria-label="Room code" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="4" value="' + esc(ui.code) + '"></div>';
    return shell('', '<a class="backlink" href="/">&larr; Back</a>' + (solo ? '<h1>Play solo</h1><div class="sub">Just you and your phone. Pick a game and beat your best.</div>' : hostDevice ? '<h1>Host on this phone</h1><div class="sub">No TV needed. Friends join with your link.</div>' : '<h1>Join the party</h1><div class="sub">Scan the TV\'s QR code or type the room code.</div>')
      + (ui.err ? '<div class="err">' + esc(ui.err) + '</div>' : '') + code
      + (ui.needPin && !hostDevice ? '<label class="lbl" for="pin">Room PIN</label><input id="pin" class="name pinin" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="one-time-code" placeholder="····" value="' + esc(ui.pin || '') + '">' : '')
      + '<label class="lbl" for="name">Your name</label><input id="name" class="name" maxlength="14" autocomplete="nickname" placeholder="Type your name" value="' + esc(pf.name) + '">'
      + '<div class="lbl">Pick your avatar</div><div class="avs">' + AVATAR_KEYS.map(k => '<button class="avpick' + (pf.avatar === k ? ' sel' : '') + '" data-act="avatar" data-v="' + k + '" aria-label="' + k + '">' + avatar({ name: pf.name || '?', avatar: k, color: pf.color }, 52) + '</button>').join('') + '</div>'
      + '<div class="lbl">Pick your color</div><div class="cols">' + COLORS.map(c => '<button class="colpick' + (pf.color === c ? ' sel' : '') + '" style="background:' + c + '" data-act="color" data-v="' + c + '" aria-label="color ' + c + '"></button>').join('') + '</div>'
      + '<div class="spacer"></div><button class="btn green joinbtn" data-act="join">' + (solo ? 'LET\'S PLAY' : hostDevice ? 'CREATE ROOM' : 'JOIN ROOM') + '</button>'
      + (solo ? '<a class="notvlink" href="/host.html?mode=phone&amp;new=1">' + ICON.link + ' Want friends to join? Host a room instead</a>' : hostDevice ? '<a class="notvlink" href="/join/">' + ICON.phone + ' Joining a friend\'s room? Join instead</a><a class="notvlink" href="/host.html">' + ICON.tv + ' Have a TV? Host on the TV instead</a>' : '<a class="notvlink" href="/host.html?mode=phone">' + ICON.link + ' No TV? Host on this phone and share a link</a>')
      + '<button class="howlink" data-act="intro">' + ICON.brain + ' How it works</button>'
      + (!solo && (ui.showIntro ?? !introSeen()) ? introCard() : ''), { cls: 'join' });
  }
  // First-run walkthrough: 3 cards, shown once on this phone (reopen with "How it works").
  const INTRO = {
    join: [['phone', 'Your phone is the controller', 'The game shows on the big screen (or the host\'s phone). You play by tapping your own phone.'],
      ['crown', 'Pick a name and an avatar', 'Then tap JOIN ROOM. Your name shows up on the screen for everyone.'],
      ['trophy', 'Vote, ready up, play', 'Vote for the next game and tap I\'M READY. Every game starts with a quick how-to, and points add up all night.']],
    host: [['phone', 'This phone runs the room', 'No TV needed. Your phone is the board AND your controller. Keep this page open.'],
      ['link', 'Friends join with your link', 'Tap Share link and text it, or they type your 4-letter code at game-night-fun.netlify.app.'],
      ['bolt', 'Pick a game, press START', 'Choose a game, set it up, hit START. Everyone gets a quick how-to before each game.']] };
  const introSeen = () => { try { return localStorage.getItem('gn-intro-' + (hostDevice ? 'host' : 'join')) === '1'; } catch { return true; } };
  function introCard() {
    const cards = INTRO[hostDevice ? 'host' : 'join']; const i = Math.min(ui.introI || 0, cards.length - 1); const [ic, t, d] = cards[i];
    return '<div class="intro" role="dialog" aria-label="How GAME NIGHT works"><div class="introcard"><div class="intro-k">HOW IT WORKS · ' + (i + 1) + ' of ' + cards.length + '</div><div class="intro-ic">' + ICON[ic] + '</div><h2>' + t + '</h2><p>' + d + '</p>'
      + '<div class="intro-dots">' + cards.map((_, k) => '<i class="' + (k === i ? 'on' : '') + '"></i>').join('') + '</div>'
      + '<div class="intro-btns"><button class="btn ghost" data-act="introdone">Skip</button><button class="btn green" data-act="' + (i < cards.length - 1 ? 'intronext' : 'introdone') + '">' + (i < cards.length - 1 ? 'Next' : 'Let\'s go!') + '</button></div></div></div>';
  }
  function me() { return ui.st?.players.find(p => p.id === ui.you?.pid) || { name: ui.profile.name }; }
  function roomScreen() {
    const s = ui.st; if (!s) return shell('', '<div class="center-msg"><div class="spinner"></div></div>');
    if (s.phase === 'results') return resultsScreen();
    if (s.phase === 'howto' && s.howto) return shell('', howtoCard(s, { me: ui.you?.pid, secs: (s.howto.ends - s.now) / 1000 }) + (ui.you?.host ? '<button class="hwskipp" data-act="skipintro">Host: skip and start now</button>' : ''), { cls: 'howtoscr' });
    if (s.phase === 'trivia' && s.trivia) return triviaScreen();
    if (s.phase === 'play' && s.play) return shell('', phonePlayFinal(s, ui.you), { cls: 'trivia' });
    return lobbyScreen();
  }
  // ---------- lobby ----------
  // One slim invite row that scrolls away with the page (the full link lives in the host's Room tab).
  function inviteBar() {
    const s = ui.st; const ps = s.players;
    return '<div class="invite"><div class="inv-l"><span>Invite</span><b>' + esc(s.code) + '</b></div><div class="inv-av">' + ps.slice(0, 5).map(p => avatar(p, 28)).join('') + (ps.length > 5 ? '<i>+' + (ps.length - 5) + '</i>' : '') + '</div>'
      + '<span class="inv-n">' + ps.length + '/8</span><button class="btn gold invbtn" data-act="share">' + ICON.link + ' Share</button></div>';
  }
  function boardLobby() {
    const s = ui.st; const url = location.origin + '/join/' + s.code;
    return '<div class="bl-row"><div><div class="lbl small">Invite friends</div><div class="bl-url">' + esc(url.replace(/^https?:\/\//, '')) + '</div></div>'
      + '<button class="btn gold sharebtn" data-act="share">' + ICON.link + ' Share link</button></div>'
      + '<div class="bl-players">' + s.players.map(p => '<span class="mini" title="' + esc(p.name) + '">' + avatar(p, 34, { teamRing: s.teamMode === 'teams' }) + '<i>' + esc(p.name) + '</i></span>').join('') + '<span class="count">' + s.players.length + ' / 8</span></div>';
  }
  function lobbyScreen() {
    const s = ui.st; const m = me(); const isHost = ui.you?.host;
    const board = '';
    let body = s.mode === 'notv' && !s.solo ? inviteBar() : '';
    if (s.teamMode === 'teams' && !isHost) body += teamsPicker();
    else if (isHost) { /* host: tabs below */ }
    else {
      body += '<div class="you"><span>' + avatar(m, 50) + '</span><div class="you-t"><div class="nm">' + esc(m.name) + (isHost ? ' <span class="hosttag">' + ICON.crown + ' HOST</span>' : '') + '</div><div class="st">'
        + (s.teamMode === 'teams' ? '<span class="' + m.team + '-t">You\'re on ' + cap(m.team || '') + ' Team</span>' : s.teamMode === '1v1' ? (s.duel.includes(m.id) ? '<span class="gold-t">You\'re in the 1v1</span>' : (isH2H(s) ? 'Watching · you rotate in' : 'Watching this 1v1')) : (m.ready ? 'Ready!' : 'In the lobby')) + '</div></div><div class="modepill">' + (s.teamMode === 'teams' ? teamLabel(s.players, s.game) : MODE[s.teamMode]) + '</div></div>';
      if (!isHost) body += '<div class="lbl">Players in the room <span class="count">' + s.players.length + ' / 8</span></div><div class="plist">' + s.players.map(p => '<div class="pl">' + avatar(p, 38) + '<span>' + esc(p.name) + '</span>' + (p.ready ? '<b class="rdy">' + ICON.check + '</b>' : '') + '</div>').join('') + '</div>';
    }
    if (!isHost && voteOpen(s)) body += voteRow(s, m.vote, { title: s.night?.games ? 'Vote: what\'s next?' : 'Vote: first game' });
    if (isHost) body += hostControls();
    if (!isHost) body += '<div class="bottom"><button class="btn ' + (m.ready ? 'ghost' : 'green') + ' ready" data-act="ready">' + (m.ready ? 'NOT READY' : 'I\'M READY ' + ICON.check) + '</button></div><div class="wait">Waiting for the host to press Start</div>';
    body += '<div class="exitrow">' + (hostDevice ? '<button class="exitbtn" data-act="closeroom"><img src="/assets/svg/ui-close-room.svg" width="20" height="20" alt="">Close room</button>' : '<button class="exitbtn" data-act="leave"><img src="/assets/svg/ui-leave.svg" width="20" height="20" alt="">Leave room</button>') + '</div>';
    return shell(board, body, { cls: 'lobby' });
  }
  function teamsPicker() {
    const s = ui.st; const m = me();
    const card = (team) => {
      const mem = s.players.filter(p => p.team === team); const mine = m.team === team;
      return '<button class="team ' + team[0] + (mine ? ' mine' : '') + '" data-act="team" data-v="' + team + '">' + (mine ? '<span class="badge">' + ICON.check + ' YOU\'RE HERE</span>' : '')
        + '<div class="th"><span class="tn"><img class="crest" src="/assets/svg/team-' + team + '.svg" alt="">' + team.toUpperCase() + ' TEAM</span><span class="cnt">' + mem.length + (mem.length === 1 ? ' player' : ' players') + '</span></div>'
        + '<div class="mem">' + mem.map(p => '<span class="m">' + avatar(p, 34) + esc(p.name) + '</span>').join('') + '</div>'
        + '<div class="tap">' + (mine ? ICON.check + ' Joined' : 'TAP TO SWITCH &rarr;') + '</div></button>';
    };
    return '<h1>Choose your team</h1><div class="sub">Tap a team to join it. You can switch anytime.</div><div class="you"><span>' + avatar(m, 46) + '</span><div class="you-t"><div class="nm">' + esc(m.name) + '</div><div class="st ' + (m.team || '') + '-t">You\'re on ' + cap(m.team || '') + ' Team</div></div><div class="modepill">2v2</div></div>' + card('red') + card('blue');
  }
  function hostControls() {
    const s = ui.st; const ps = s.players;
    // Three short tabs instead of one long scroll: 1 Game, 2 Setup, 3 Room. START stays pinned at the bottom.
    const tab = ui.htab || 'game'; const G = s.games.find(g => g.id === s.game) || {}; const T = {};
    const fmt = s.teamMode === 'teams' ? teamLabel(ps, s.game) : MODE[s.teamMode];
    let h = '<div class="lbl small">' + (s.solo ? 'Pick a game <span class="tagnote">2+ = needs friends</span>' : s.pickMode === 'vote' ? 'Pick a game <span class="tagnote">your tap is your vote · most votes plays</span>' : 'Pick a game') + '</div><div class="gamerow">' + s.games.map(g => '<button class="gtile' + (s.game === g.id ? ' sel' : '') + (g.ready && !(s.solo && !g.solo) ? '' : ' soon') + '" data-act="game" data-v="' + g.id + '"' + (g.ready && !(s.solo && !g.solo) ? '' : ' aria-disabled="true"') + '>' + ((s.votes?.[g.id] || []).length ? '<b class="vc">' + s.votes[g.id].length + '</b>' : '') + GAME_ICONS[g.id] + '<span>' + esc(g.name) + (g.short ? '<small class="gshort">' + esc(g.short) + '</small>' : '') + '</span>' + (!g.ready ? '<em>SOON</em>' : s.solo && !g.solo ? '<em>2+</em>' : '') + '</button>').join('') + '</div>';
    if (HOWTO[s.game]) h += '<div class="gpitch">' + GAME_ICONS[s.game] + '<div><b>' + esc(G.name || '') + '</b><span>' + esc(HOWTO[s.game].pitch) + '</span></div></div>';
    h += '<button class="btn ghost nexttab" data-act="htab" data-v="setup">Next: set it up &rarr;</button>';
    T.game = h; h = '';
    if (!s.solo) h += '<div class="lbl small">Format <span class="tagnote">' + modeNote(s) + '</span></div>' + modeSeg(s);
    if (s.teamMode === 'teams') {
      h += '<div class="hint">' + (isH2H(s) ? 'Tap to put a player in or out (2 per team). Drag to switch teams.' : '2v2 = Red vs Blue, any number per team. Drag players, or tap to switch.') + '</div><div class="tboard' + (isH2H(s) ? ' rl' : '') + '">'
        + ['red', 'blue'].map(t => '<div class="tcol ' + t + '" data-drop="' + t + '"><div class="tcol-h">' + t.toUpperCase() + ' <span>' + ps.filter(p => p.team === t).length + '</span></div>' + ps.filter(p => p.team === t).map(p => '<div class="chip' + (isH2H(s) ? (s.duel.includes(p.id) ? ' plays' : ' sits') : '') + '" data-drag="' + p.id + '">' + avatar(p, 30) + '<span>' + esc(p.name) + '</span>' + (isH2H(s) ? '<b class="pl-b">' + (s.duel.includes(p.id) ? 'PLAYS' : 'NEXT') + '</b>' : '') + '</div>').join('') + '</div>').join('') + '</div>'
        + '<button class="btn ghost shuffle" data-act="shuffle">' + ICON.shuffle + ' Shuffle teams</button>';
    } else if (s.teamMode === '1v1') {
      h += '<div class="hint">Tap 2 players to face off. Everyone else watches' + (isH2H(s) ? ' and rotates in next match' : '') + '.</div><div class="duel">' + ps.map(p => '<button class="dpick' + (s.duel.includes(p.id) ? ' on' : '') + '" data-act="duel" data-v="' + p.id + '">' + avatar(p, 34) + '<span>' + esc(p.name) + '</span></button>').join('') + '</div>';
    }
    if (B4[s.game]) h += '<div class="lbl small">' + B4[s.game].lenLabel + '</div><div class="seg">' + ['short', 'normal', 'long'].map(k => '<button class="' + (s.settings.length === k ? 'on' : '') + '" data-act="length" data-v="' + k + '">' + B4[s.game].short[k] + '</button>').join('') + '</div>' + (s.game === 'golf' ? '<div class="lbl small">Course <span class="tagnote">new holes every round</span></div><div class="seg">' + ['easy', 'mixed', 'hard'].map(k => '<button class="' + ((s.settings.course || 'mixed') === k ? 'on' : '') + '" data-act="course" data-v="' + k + '">' + { easy: 'Easy', mixed: 'Mixed', hard: 'Hard' }[k] + '</button>').join('') + '</div>' : '') + (B4[s.game].hint ? '<div class="hint">' + B4[s.game].hint + '</div>' : '');
    else if (isH2H(s)) h += '<div class="lbl small">Match length</div><div class="seg">' + [['short', 'To 3'], ['normal', 'To 5'], ['long', 'To 7']].map(([k, v]) => '<button class="' + (s.settings.length === k ? 'on' : '') + '" data-act="length" data-v="' + k + '">' + v + '</button>').join('') + '</div>';
    else if (s.game === 'doodle' || s.game === 'forehead') h += wordSettings(s); // B5 word games
    else if (s.game === 'rope') h += '<div class="hint">Red vs Blue. Tap PULL as fast as you can, and go wild on HEAVE!</div><div class="lbl small">Pulls</div><div class="seg">' + [['short', '1'], ['normal', 'Best of 3'], ['long', 'Best of 5']].map(([k, v]) => '<button class="' + (s.settings.length === k ? 'on' : '') + '" data-act="length" data-v="' + k + '">' + v + '</button>').join('') + '</div>';
    else if (s.game === 'balloon') h += '<div class="hint">Pump to grow your points, bank before it pops. Last balloon is worth double.</div><div class="lbl small">Balloons</div><div class="seg">' + [['short', '3'], ['normal', '5'], ['long', '7']].map(([k, v]) => '<button class="' + (s.settings.length === k ? 'on' : '') + '" data-act="length" data-v="' + k + '">' + v + '</button>').join('') + '</div>';
    else if (s.game === 'papertoss') h += '<div class="hint">Flick to toss paper into the can. 3 throws a round, the fan\'s wind changes every round.</div><div class="lbl small">Rounds</div><div class="seg">' + [['short', '3'], ['normal', '5'], ['long', '7']].map(([k, v]) => '<button class="' + (s.settings.length === k ? 'on' : '') + '" data-act="length" data-v="' + k + '">' + v + '</button>').join('') + '</div>';
    else if (s.game === 'quickdraw') h += '<div class="hint">Everyone draws at once. Wait for DRAW!, then tap. Fastest wins, early taps lose points.</div><div class="lbl small">Draws</div><div class="seg">' + [['short', '3'], ['normal', '5'], ['long', '7']].map(([k, v]) => '<button class="' + (s.settings.length === k ? 'on' : '') + '" data-act="length" data-v="' + k + '">' + v + '</button>').join('') + '</div>';
    else if (s.game === 'swarm') h += '<div class="hint">Everyone flies at once. Slide to steer, your ship fires on its own. Most points wins.</div><div class="lbl small">Round</div><div class="seg">' + [['short', '1 min'], ['normal', '90 sec'], ['long', '2 min']].map(([k, v]) => '<button class="' + (s.settings.length === k ? 'on' : '') + '" data-act="length" data-v="' + k + '">' + v + '</button>').join('') + '</div>';
    else if (s.game === 'hop') h += '<div class="hint">Everyone flies at once on the same course. Tap to hop. Highest score wins.</div>';
    else h += '<div class="lbl small">Difficulty <span class="tagnote">same for everyone · Easy has picture answers</span></div><div class="seg">' + Object.entries(LVL).map(([k, v]) => '<button class="' + (s.settings.level === k ? 'on' : '') + '" data-act="difficulty" data-v="' + k + '">' + v + '</button>').join('') + '</div>'
      + '<div class="two"><div><div class="lbl small">Questions</div><div class="seg">' + [5, 8, 10].map(n => '<button class="' + (s.settings.questions === n ? 'on' : '') + '" data-act="qcount" data-v="' + n + '">' + n + '</button>').join('') + '</div></div>'
      + '<div><div class="lbl small">Timer</div><div class="seg">' + [15, 20, 30].map(n => '<button class="' + (s.settings.timer === n ? 'on' : '') + '" data-act="timer" data-v="' + n + '">' + n + 's</button>').join('') + '</div></div></div>';
    h += flowPicker(s);
    T.setup = h; h = '';
    h += roomOptions(s, ui.you?.pin);
    h += '<div class="lbl small">Players <span class="count">' + ps.length + ' / 8</span></div><div class="plist">' + ps.map(p => '<div class="pl">' + avatar(p, 34) + '<div class="pn"><span>' + esc(p.name) + '</span><small>' + (p.connected ? 'In the room' : 'Reconnecting') + '</small></div>' + (p.ready ? '<b class="rdy">' + ICON.check + '</b>' : '') + '</div>').join('') + '</div>';
    h += '<div class="lbl small">Join link</div><div class="joinurl">' + esc((location.origin + '/join/' + s.code).replace(/^https?:\/\//, '')) + '</div><button class="btn gold sharebtn wide" data-act="share">' + ICON.link + ' Share the join link</button>';
    if (s.flow === 'night' && s.night.games > 0) h += '<button class="btn ghost endnight" data-act="endnight">End night &amp; crown the champion</button>';
    const others = ps.filter(p => p.id !== ui.you?.pid && p.connected);
    if (!hostDevice && others.length) h += '<div class="lbl small">Pass host controls <span class="tagnote">you keep playing</span></div><div class="givehost">' + others.map(p => '<button data-act="givehost" data-v="' + p.id + '">' + avatar(p, 28) + '<span>' + esc(p.name) + '</span></button>').join('') + '</div>';
    h += hostDevice ? '<button class="btn ghost stophost" data-act="closeroom"><img src="/assets/svg/ui-close-room.svg" width="20" height="20" alt=""> Stop hosting &amp; close room</button><div class="hint center">The room runs on this phone, so closing it ends it for everyone.</div>'
      : '<button class="btn ghost stophost" data-act="leave"><img src="/assets/svg/ui-leave.svg" width="20" height="20" alt=""> Leave &amp; pass host' + (nextHost() ? ' to ' + esc(nextHost().name) : '') + '</button>';
    T.room = h;
    const tabs = s.solo ? [['game', 'Game', G.name || ''], ['setup', 'Setup', s.flow === 'night' ? s.nightLen + ' games' : '1 game']] : [['game', 'Game', G.name || ''], ['setup', 'Setup', fmt + (s.flow === 'night' ? ' · ' + s.nightLen + '-game night' : ' · 1 game')], ['room', 'Room', ps.length + ' of 8' + (s.privacy?.mode === 'pin' ? ' · PIN' : '')]];
    const tip = ps.length < 2 && !s.solo ? '<div class="hosttip">' + ICON.link + '<div><b>Step 1: invite friends</b><span>' + (s.mode === 'notv' ? 'Tap <b>Share link</b> above and text it.' : 'They scan the QR code on the TV.') + ' Then pick a game and press START.</span></div></div>' : '';
    h = tip + '<nav class="htabs" role="tablist">' + tabs.map(([k, label, sub], i) => '<button class="htab' + (tab === k ? ' on' : '') + '" role="tab" aria-selected="' + (tab === k) + '" data-act="htab" data-v="' + k + '"><b>' + (i + 1) + '</b><span>' + label + '<small>' + esc(sub) + '</small></span></button>').join('') + '</nav>'
      + '<section class="hostbox tab-' + tab + '">' + T[tab] + '</section>';
    h += '<div class="startbar"><div class="startsum">' + GAME_ICONS[s.game] + '<span><b>' + esc(G.name || '') + '</b> · ' + esc(fmt) + '</span></div><button class="btn green startbtn" data-act="start"' + (s.canStart ? ' disabled' : '') + '>&#9654; START</button>' + (s.canStart ? '<div class="hint center">' + esc(s.canStart) + '</div>' : '') + '</div>';
    return h;
  }
  // ---------- trivia ----------
  function rankOf(t, pid) { const ids = t.players.slice().sort((a, b) => t.score[b] - t.score[a]); return ids.indexOf(pid) + 1; }
  function boardTrivia() {
    const s = ui.st, t = s.trivia; const pmap = Object.fromEntries(s.players.map(p => [p.id, p]));
    const top = t.players.slice().sort((a, b) => t.score[b] - t.score[a]);
    let h = '<div class="bt-h"><span class="lbl small">Q ' + (t.index + 1) + ' / ' + t.total + (t.category ? ' · ' + esc(cap(t.category)) : '') + '</span>' + (t.race ? '<span class="race">RACE ROUND</span>' : '') + '</div>';
    if (t.stage === 'question' || t.stage === 'intro') h += '<div class="tbar"><i data-deadline="' + (Date.now() + t.deadlineIn) + '" data-total="' + (t.stage === 'intro' ? 3200 : t.timer * 1000) + '"></i></div>';
    if (t.teams) h += '<div class="bt-teams"><span class="r">RED ' + fmt(t.teams.red) + '</span><span class="b">BLUE ' + fmt(t.teams.blue) + '</span></div>';
    h += '<div class="bt-list">' + top.map((id, i) => { const p = pmap[id] || { name: '?' }; const r = t.results?.[id]; const ans = t.answered.includes(id);
      return '<span class="bt-p' + (ans && t.stage === 'question' ? ' done' : '') + '">' + avatar(p, 28, { teamRing: t.teamMode === 'teams' }) + '<b>' + esc(p.name) + '</b><em>' + (r ? (r.ok ? '+' + fmt(r.pts) : '+0') : fmt(t.score[id])) + '</em></span>'; }).join('') + '</div>';
    return h;
  }
  function triviaScreen() {
    const s = ui.st, t = s.trivia, you = ui.you; const m = me();
    const board = s.mode === 'notv' ? boardTrivia() : '';
    const playing = t.players.includes(you.pid);
    const q = t.race ? t.qs.race : t.qs[t.levelOf[you.pid] || m.level] || Object.values(t.qs)[0];
    const head = '<div class="row"><div class="who">' + avatar(m, 44) + '<div><div class="nm">' + esc(m.name) + '</div><div class="sc">' + (playing ? fmt(t.score[you.pid]) + ' pts · ' + ord(rankOf(t, you.pid)) + ' place' : 'Watching') + '</div></div></div>'
      + (playing ? '<div class="level ' + (t.race ? 'race' : t.levelOf[you.pid]) + '">' + (t.race ? 'RACE ROUND' : '&#9733; ' + LVL[t.levelOf[you.pid]].toUpperCase()) + '</div>' : '') + '</div>';
    if (t.stage === 'intro') {
      return shell(board, head + '<div class="intro pop">' + catIcon(t.category, 96) + '<div class="lbl">Question ' + (t.index + 1) + ' of ' + t.total + '</div><div class="cat">' + esc(cap(t.category)) + '</div>'
        + (t.race ? '<div class="racebox">Race round! Everyone gets the same question. Fastest right answer gets +250.</div>' : '<div class="introsub">Everyone gets a question at their own difficulty.</div>') + '<div class="getready">Get ready...</div></div>', { cls: 'trivia' });
    }
    if (t.stage === 'question' || t.stage === 'reveal') {
      const reveal = t.stage === 'reveal'; const r = t.results?.[you.pid]; const chosen = reveal ? r?.choice : you.answer;
      const pics = !!q.pics;
      const timer = reveal ? '<div class="ring done ' + (r?.ok ? 'ok' : 'no') + '"><div>' + (r?.ok ? ICON.check : ICON.x) + '</div></div>' : '<div class="ring" data-ring="' + (Date.now() + t.deadlineIn) + '" data-total="' + t.timer * 1000 + '"><div data-secs>' + Math.ceil(t.deadlineIn / 1000) + '</div></div>';
      let h = head + '<div class="timerwrap">' + timer + '<div class="tq"><div class="cat">' + catIcon(q.category, 18) + 'Category · ' + esc(cap(q.category)) + '</div><div class="q' + (q.q.length > 70 ? ' long' : '') + '">' + esc(q.q) + '</div><div class="rd">Question ' + (t.index + 1) + ' of ' + t.total + (t.race ? ' · Race round' : ' · ' + LVL[q.level] + ' question') + '</div></div></div>';
      if (reveal && playing) {
        h += '<div class="verdict pop ' + (r?.ok ? 'ok' : 'no') + '"><img class="vburst" src="/assets/svg/trivia-' + (r?.ok ? 'correct' : 'wrong') + '.svg" alt="">' + (r?.ok ? '<b>Correct! +' + fmt(r.pts) + '</b>' + (r.fastest ? '<span>FASTEST! +250 bonus</span>' : r.streak >= 2 ? '<span>' + r.streak + ' in a row!</span>' : '') : '<b>' + (r?.choice == null ? 'Time\'s up!' : 'Not this time') + '</b><span>The answer was ' + esc(q.answers[q.correct]) + '</span>') + '</div>';
      }
      h += '<div class="answers' + (pics ? ' pics' : '') + (chosen != null || reveal || !playing ? ' locked' : '') + '">' + q.answers.map((a, i) => {
        let cls = 'ans a' + (i + 1);
        if (reveal) cls += i === q.correct ? ' right' : (i === chosen ? ' wrongpick' : ' dim');
        else if (chosen != null) cls += i === chosen ? ' picked' : ' dim';
        return '<button class="' + cls + '" data-act="answer" data-v="' + i + '"' + (playing && !reveal && chosen == null ? '' : ' tabindex="-1"') + '><span class="sh">' + SHAPES[i] + '</span>' + (pics ? '<span class="pic">' + pic(q.pics[i]) + '</span>' : '') + '<span class="tx' + (a.length > 22 ? ' sm' : '') + '">' + esc(a) + '</span>' + (reveal && i === q.correct ? '<span class="mark">' + ICON.check + '</span>' : '') + '</button>';
      }).join('') + '</div>';
      if (!reveal && chosen != null) h += '<div class="locked-msg">Locked in! Waiting for everyone else...</div>';
      else if (!playing) h += '<div class="locked-msg">You\'re watching this one.</div>';
      else if (pics && !reveal) h += '<div class="ex">Easy has picture answers for little ones</div>';
      return shell(board, h, { cls: 'trivia' });
    }
    if (t.stage === 'standings' || t.stage === 'final') {
      const pmap = Object.fromEntries(s.players.map(p => [p.id, p]));
      const ranked = t.ranked || t.players.slice().sort((a, b) => t.score[b] - t.score[a]);
      const fin = t.stage === 'final';
      let h = '<div class="standings pop"><div class="lbl">' + (fin ? gameName('trivia') + ': final scores' : 'Standings after ' + (t.index + 1) + ' of ' + t.total) + '</div>';
      if (fin) {
        const w = t.teamMode === 'teams' && t.teams ? (t.teams.red === t.teams.blue ? 'It\'s a tie!' : (t.teams.red > t.teams.blue ? 'Red Team' : 'Blue Team') + ' wins!') : esc((pmap[ranked[0]] || {}).name || '') + ' wins!';
        h += '<div class="winner">' + w + '</div>';
      }
      if (t.teams) h += '<div class="tscore"><div class="r"><span>RED</span><b>' + fmt(t.teams.red) + '</b></div><div class="b"><span>BLUE</span><b>' + fmt(t.teams.blue) + '</b></div></div><div class="hint center">Team score = average points per player</div>';
      h += '<ol class="rank">' + ranked.map((id, i) => { const p = pmap[id] || { name: '?' }; return '<li class="' + (id === you.pid ? 'me' : '') + '"><span class="rk">' + (i + 1) + '</span>' + avatar(p, 36, { teamRing: t.teamMode === 'teams' }) + '<span class="nm">' + esc(p.name) + '</span><span class="pt">' + fmt(t.score[id]) + '</span></li>'; }).join('') + '</ol></div>';
      if (fin) {
        h += nightBoard(s, 28);
     if (voteOpen(s) && s.flow === 'night') h += voteRow(s, me().vote, { title: 'Vote: what\'s next?', compact: true });
     if (you.host) h += finButtons(s);
        else h += '<div class="wait">Points added to tonight\'s totals. Waiting for the host...</div>';
      }
      return shell(board, h, { cls: 'trivia' });
    }
    return shell(board, '');
  }
  // ---------- results ----------
  function resultsScreen() {
    const s = ui.st;
    let h = '<h1 class="rh">Game Night Results</h1><div class="sub">Tap Save Image to keep tonight\'s results in your photos.</div>'
      + '<div class="rimg">' + (ui.resultsUrl ? '<img alt="Game Night Results" src="' + ui.resultsUrl + '">' : '<div class="spinner"></div>') + '</div>'
      + '<div class="savebar"><button class="btn green savebtn" data-act="save">' + ICON.save + ' SAVE IMAGE</button>' + (ui.you?.host ? '<button class="btn ghost" data-act="lobby">Keep playing</button>' : '') + '</div>';
    return shell('', h, { cls: 'results' });
  }
  async function ensureResults() {
    const r = ui.st?.results; if (!r) return;
    const key = JSON.stringify(r); if (key === ui.resultsKey) return; ui.resultsKey = key;
    const c = document.createElement('canvas'); await drawResults(c, r); ui.resultsCanvas = c;
    ui.resultsUrl = c.toDataURL('image/png'); render();
  }
  // ---------- after render: timers, inputs, drag ----------
  function afterRender() {
    const code = root.querySelector('#code');
    if (code) code.addEventListener('input', () => { ui.code = cleanCode(code.value); code.value = ui.code; root.querySelectorAll('.codetile').forEach((d, i) => { d.textContent = ui.code[i] || ''; d.classList.toggle('cur', i === Math.min(ui.code.length, 3)); }); });
    const name = root.querySelector('#name');
    if (name) name.addEventListener('input', () => { ui.profile.name = name.value; });
    if (ui.st?.phase === 'results') ensureResults();
  }
  function tickTimers() {
    const now = Date.now();
    root.querySelectorAll('[data-ring]').forEach(el => {
      const left = Math.max(0, +el.dataset.ring - now), tot = +el.dataset.total; const pct = Math.max(0, Math.min(100, left / tot * 100));
      el.style.background = 'conic-gradient(' + (left < 5000 ? '#ff5b78' : '#ffd23f') + ' 0 ' + pct + '%, rgba(255,255,255,.12) ' + pct + '% 100%)';
      const sEl = el.querySelector('[data-secs]'); const secs = Math.ceil(left / 1000); if (sEl && sEl.textContent !== String(secs)) { sEl.textContent = secs; if (secs <= 5 && secs > 0) sfx.tick(); }
    });
    root.querySelectorAll('[data-deadline]').forEach(el => { const left = Math.max(0, +el.dataset.deadline - now); el.style.width = (left / +el.dataset.total * 100) + '%'; });
    requestAnimationFrame(tickTimers);
  }
  requestAnimationFrame(tickTimers);

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b || ui.justDragged) return;
    const act = b.dataset.act, v = b.dataset.v; const pf = ui.profile;
    if (act !== 'answer') sfx.tap();
    switch (act) {
      case 'focus-code': root.querySelector('#code')?.focus(); break;
      case 'avatar': pf.avatar = v; render(); break;
      case 'color': pf.color = v; render(); break;
      case 'level': pf.level = v; render(); break;
      case 'join': {
        pf.name = (root.querySelector('#name')?.value || '').trim(); const pinEl = root.querySelector('#pin'); if (pinEl) ui.pin = pinEl.value.replace(/\D/g, '').slice(0, 4);
        if (ui.needPin && (ui.pin || '').length !== 4) { ui.err = 'Type the 4-digit room PIN.'; render(); pinEl?.focus(); return; }
        if (!hostDevice && ui.code.length !== 4) { ui.err = 'Type the 4-letter room code from the TV.'; render(); return; }
        if (!pf.name) { ui.err = 'Type your name first.'; render(); root.querySelector('#name')?.focus(); return; }
        localStorage.setItem('gn-profile', JSON.stringify(pf));
        if (hostDevice) { b.disabled = true; b.textContent = 'Creating room...'; try { ui.code = await onCreateRoom(); } catch (err) { ui.err = 'Could not create the room. Check your internet and try again.'; render(); return; } }
        else history.replaceState(null, '', '/join/' + ui.code);
        connect(); break;
      }
      case 'cancel': link?.close?.(); link = null; ui.screen = 'join'; render(); break;
      case 'ready': send({ t: 'ready', v: !me().ready }); break;
      case 'team': if (me().team !== v) { send({ t: 'team', team: v }); sfx.lock(); } break;
      case 'setlevel': send({ t: 'level', level: v }); pf.level = v; localStorage.setItem('gn-profile', JSON.stringify(pf)); break;
      case 'answer': if (ui.you?.answer == null && ui.st?.trivia?.stage === 'question' && ui.you?.playing) { ui.you.answer = +v; send({ t: 'answer', index: ui.st.trivia.index, choice: +v }); sfx.lock(); if (navigator.vibrate) navigator.vibrate(30); render(); } break;
      case 'game': if (b.getAttribute('aria-disabled')) toast(ui.st?.solo ? 'That one needs friends. Host a room to play it.' : 'Coming soon!'); else { cmd('game', { game: v }); } break;
      case 'intro': ui.showIntro = true; ui.introI = 0; render(); break;
      case 'intronext': ui.introI = (ui.introI || 0) + 1; render(); break;
      case 'introdone': ui.showIntro = false; try { localStorage.setItem('gn-intro-' + (hostDevice ? 'host' : 'join'), '1'); } catch {} render(); break;
      case 'givehost': { const p = ui.st.players.find(x => x.id === v); if (p && confirm('Give host controls to ' + p.name + '?\n\nYou stay in the game. The TV can switch it back anytime.')) { cmd('makeHost', { pid: v }); ui.htab = 'game'; } break; }
      case 'htab': ui.htab = v; render(); root.querySelector('.ctl')?.scrollTo?.({ top: 0 }); break;
      case 'mode': cmd('mode', { mode: v }); break;
      case 'shuffle': cmd('shuffle'); break;
      case 'duel': cmd('duel', { pid: v }); break;
      case 'qcount': cmd('settings', { questions: +v }); break;
      case 'flow': cmd('flow', { flow: v }); break;
      case 'vote': send({ t: 'vote', game: v }); sfx.lock(); break;
      case 'gotit': send({ t: 'gotit' }); sfx.lock(); break;
      case 'skipintro': cmd('skipIntro'); break;
      case 'pickmode': cmd('pickMode', { v }); break;
      case 'privacy': cmd('privacy', { v }); break;
      case 'newpin': cmd('newPin'); break;
      case 'nightlen': cmd('nightLen', { n: +v }); break;
      case 'difficulty': cmd('settings', { level: v }); break;
      case 'timer': cmd('settings', { timer: +v }); break;
      case 'length': cmd('settings', { length: v }); break;
      case 'course': cmd('settings', { course: v }); break;
      case 'wordset': cmd('settings', { word: { [b.dataset.k]: b.dataset.k === 'deck' ? v : +v } }); break;
      case 'start': cmd('start'); break;
      case 'endgame': {
        if (b.dataset.armed) { cmd('endGame'); break; }
        b.dataset.armed = '1'; b.classList.add('armed'); b.textContent = 'Tap again to end';
        setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.classList.remove('armed'); b.textContent = 'End game'; } }, 3500);
        break;
      }
      case 'again': cmd('again'); break;
      case 'lobby': cmd('lobby'); break;
      case 'endnight': cmd('endNight'); break;
      case 'mute': { sfx.toggle(); if (!sfx.muted) sfx.tap(); for (const x of root.querySelectorAll('.sndbtn')) x.outerHTML = soundBtn(); break; }
      case 'leave': { const nh = ui.you?.host ? nextHost() : null; if (!confirm(ui.you?.host ? 'Leave this room?' + (nh ? '\n\n' + nh.name + ' becomes the host.' : '') : 'Leave this room?')) break; try { link?.send({ t: 'bye' }); } catch {} localStorage.removeItem(sessKey()); setTimeout(() => { try { link?.close?.(); } catch {} location.href = '/'; }, 250); break; }
      case 'closeroom': { if (ui.st?.solo ? confirm('Quit solo play?') : confirm('Stop hosting and close this room?\n\nThe room runs on this phone, so everyone will be sent out.')) onCloseRoom?.(); break; }
      case 'save': if (ui.resultsCanvas) { const r = await saveCanvas(ui.resultsCanvas); if (r === 'downloaded') toast('Saved to your downloads'); } break;
      case 'share': {
        const url = location.origin + '/join/' + ui.st.code;
        if (navigator.share) { try { await navigator.share({ title: 'Join my GAME NIGHT', text: 'Join my GAME NIGHT room ' + ui.st.code, url }); } catch {} }
        else { try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { toast(url); } }
        break;
      }
    }
  });
  // drag players between teams (host). Tap = switch team.
  root.addEventListener('pointerdown', (e) => {
    const chip = e.target.closest('[data-drag]'); if (!chip) return;
    e.preventDefault(); const pid = chip.dataset.drag; const start = { x: e.clientX, y: e.clientY }; let ghost = null; ui.dragging = true;
    const move = (ev) => {
      const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
      if (!ghost && Math.hypot(dx, dy) > 8) { ghost = chip.cloneNode(true); ghost.classList.add('ghost'); document.body.appendChild(ghost); chip.classList.add('lifted'); }
      if (ghost) { ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; root.querySelectorAll('[data-drop]').forEach(d => d.classList.remove('over')); const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-drop]'); over?.classList.add('over'); }
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      ui.dragging = false; const p = ui.st.players.find(x => x.id === pid);
      if (ghost) { ghost.remove(); const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-drop]'); if (over && p && over.dataset.drop !== p.team) { cmd('move', { pid, team: over.dataset.drop }); sfx.lock(); } ui.justDragged = true; setTimeout(() => ui.justDragged = false, 50); }
      else if (p && ev.type === 'pointerup') { if (isH2H(ui.st)) cmd('duel', { pid }); else cmd('move', { pid, team: p.team === 'red' ? 'blue' : 'red' }); sfx.tap(); }
      if (ui.pendingRender || true) { ui.pendingRender = false; render(); }
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && ui.screen === 'join') root.querySelector('[data-act=join]')?.click(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) link?.wake?.(); });
  window.addEventListener('pageshow', () => link?.wake?.());

  // auto-rejoin after a reload (same phone, same room)
  const sess = ui.code && JSON.parse(localStorage.getItem(sessKey()) || 'null');
  if ((!hostDevice || resume) && sess && Date.now() - sess.at < 8 * 3600e3 && ui.profile.name) connect(); else render();
  return { get ui() { return ui; } };
}
let toastT;
export function toast(text) {
  let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = text; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2400);
}
// B5: Doodle Dash / Forehead Frenzy host settings on the phone. Words = difficulty (Kids / All Ages / Teen & Adult).
function wordSettings(s) {
  const W = CONFIG.word, ws = s.settings.word || {}, D = s.game === 'doodle';
  const seg = (act, k, vals, cur, f, wrap) => '<div class="seg"' + (wrap ? ' style="flex-wrap:wrap"' : '') + '>' + vals.map(v => '<button class="' + (v === cur ? 'on' : '') + '" data-act="' + act + '"' + (k ? ' data-k="' + k + '"' : '') + ' data-v="' + esc(v) + '">' + f(v) + '</button>').join('') + '</div>';
  let h = '<div class="hint">' + (D ? 'One player draws a secret word on their phone. Everyone else races to guess it.' : 'The guesser holds their phone to their forehead. Everyone else sees the word and gives clues.') + '</div>';
  h += '<div class="lbl small">Words</div>' + seg('difficulty', '', ['easy', 'medium', 'hard'], s.settings.level, v => ({ easy: 'Kids', medium: 'All Ages', hard: 'Teen+' })[v]);
  h += '<div class="two"><div><div class="lbl small">Turn</div>' + seg('wordset', D ? 'doodleTime' : 'frenzyTime', D ? W.doodleTimes : W.frenzyTimes, D ? ws.doodleTime : ws.frenzyTime, v => v + 's') + '</div>'
    + '<div><div class="lbl small">Rounds</div>' + seg('wordset', 'rounds', W.rounds, ws.rounds, v => v) + '</div></div>';
  if (!D) h += '<div class="lbl small">Deck</div>' + seg('wordset', 'deck', W.decks, ws.deck, v => v === 'mix' ? 'Mix It Up' : esc(v), true);
  return h;
}

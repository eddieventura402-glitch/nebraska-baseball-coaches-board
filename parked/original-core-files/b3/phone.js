// Phone app: join, lobby/teams, host controls, Family Trivia controller, results + Save Image.
// Same code runs for players who joined by code/link and for the host's own phone in No-TV mode.
import { avatar, pic, esc, AVATARS, AVATAR_KEYS, COLORS, SHAPES, GAME_ICONS, ICON } from './art.js';
import { sfx } from './sfx.js';
import { drawResults, saveCanvas } from './results.js';
import { cleanCode } from './net.js';
import { mountPhonePlay, phonePlayFinal } from './phoneplay.js';
import { flowPicker, nightBoard, finButtons, FLOW } from './flow.js';
import { CARD_GAMES, cardHostPhone } from './cardlobby.js'; // B3 card games (screens lazy-loaded)
let cardUI = null; const loadCardUI = () => import('./cardui.js').then(m => (cardUI = m));

const LVL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const OLDL = { kid: 'easy', teen: 'medium', adult: 'hard' };
const MODE = { ffa: 'Free-for-all', '1v1': '1v1', teams: '2v2' };
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : '';
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : (n % 10 < 4 ? n % 10 : 0)] || 'th');

export function startPlayer({ root, code: code0 = '', hostDevice = false, resume = false, makeLink, onCreateRoom }) {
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
      onOpen() { const s = JSON.parse(localStorage.getItem(sessKey()) || 'null'); link.send({ t: 'hello', ...ui.profile, token: s?.token || null }); },
      onStatus(s) { ui.status = s; renderStatus(); },
      onMessage(m) { handle(m); },
    });
    link.connect();
  }
  function handle(m) {
    if (m.t === 'welcome') { localStorage.setItem(sessKey(), JSON.stringify({ token: m.token, at: Date.now() })); ui.screen = 'room'; sfx.join(); return; }
    if (m.t === 'reject') {
      localStorage.removeItem(sessKey());
      ui.err = m.reason === 'full' ? 'That room is full (8 players max).' : m.reason === 'removed' ? 'The host removed you from the room.' : 'Could not join. Try again.';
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
    if (ui.screen === 'room' && ui.st?.phase === 'play' && ui.st.play && CARD_GAMES.has(ui.st.play.game) && !cardUI) { loadCardUI().then(() => render()); return; }
    if (ui.screen === 'room' && ui.st?.phase === 'play' && ui.st.play && ui.st.play.stage !== 'final' && ui.you && CARD_GAMES.has(ui.st.play.game)) {
      root.className = 'phone' + (ui.st.mode === 'notv' ? ' notv' : '');
      if (!ui.playCtl || ui.playCtl.id !== ui.st.play.id) { ui.playCtl?.destroy(); ui.playCtl = cardUI.mountCardPhone(root, { send: (m) => link?.send(m), getState: () => ({ st: ui.st, you: ui.you }) }); }
      ui.playCtl.update(ui.st, ui.you); renderStatus(); return;
    }
    if (ui.screen === 'room' && ui.st?.phase === 'play' && ui.st.play && ui.st.play.stage !== 'final' && ui.you) {
      root.className = 'phone' + (ui.st.mode === 'notv' ? ' notv' : '');
      if (!ui.playCtl || ui.playCtl.id !== ui.st.play.id) { ui.playCtl?.destroy(); ui.playCtl = mountPhonePlay(root, { send: (m) => link?.send(m), getState: () => ({ st: ui.st, you: ui.you }) }); }
      ui.playCtl.update(ui.st, ui.you); renderStatus(); return;
    }
    if (ui.playCtl) { ui.playCtl.destroy(); ui.playCtl = null; }
    root.className = 'phone' + (ui.st?.mode === 'notv' && ui.screen === 'room' ? ' notv' : '');
    if (ui.screen === 'join') root.innerHTML = joinScreen();
    else if (ui.screen === 'connecting') root.innerHTML = shell('', '<div class="center-msg"><div class="spinner"></div><h2>Joining room ' + esc(ui.code) + '...</h2><p>' + statusText(ui.status) + '</p><button class="btn ghost" data-act="cancel">Cancel</button></div>');
    else root.innerHTML = roomScreen();
    renderStatus(); afterRender();
  }
  function statusText(s) { return { connecting: 'Finding the room...', noroom: 'No room with that code yet. Is the TV page open?', offline: 'Your connection dropped. Retrying...', reconnecting: 'Reconnecting...', connected: 'Connected' }[s] || ''; }
  function renderStatus() {
    let b = root.querySelector('.netbar');
    const bad = ui.screen === 'room' && ui.status && ui.status !== 'connected';
    if (!b) return; b.classList.toggle('hidden', !bad); b.textContent = statusText(ui.status);
  }
  function shell(board, body, opts = {}) {
    const room = ui.code ? '<div class="pill roompill">ROOM <b>' + esc(ui.code) + '</b></div>' : '<div class="pill roompill">No account needed</div>';
    return '<div class="bg"></div><div class="stage"><div class="top"><div class="brand"><span class="g">GAME</span><span class="n">NIGHT</span></div>' + room + '</div>'
      + '<div class="netbar hidden"></div>' + (board ? '<section class="board panel">' + board + '</section>' : '') + '<main class="ctl' + (opts.cls ? ' ' + opts.cls : '') + '">' + body + '</main></div>';
  }
  function joinScreen() {
    const pf = ui.profile;
    const code = hostDevice ? '' : '<label class="lbl">Room code</label><div class="codebox" data-act="focus-code">' + [0, 1, 2, 3].map(i => '<div class="codetile' + (i === Math.min(ui.code.length, 3) ? ' cur' : '') + '">' + esc(ui.code[i] || '') + '</div>').join('') + '<input id="code" aria-label="Room code" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="4" value="' + esc(ui.code) + '"></div>';
    return shell('', (hostDevice ? '<h1>Host on this phone</h1><div class="sub">No TV needed. Friends join with your link.</div>' : '<h1>Join the party</h1><div class="sub">Scan the TV\'s QR code or type the room code.</div>')
      + (ui.err ? '<div class="err">' + esc(ui.err) + '</div>' : '') + code
      + '<label class="lbl" for="name">Your name</label><input id="name" class="name" maxlength="14" autocomplete="nickname" placeholder="Type your name" value="' + esc(pf.name) + '">'
      + '<div class="lbl">Pick your avatar</div><div class="avs">' + AVATAR_KEYS.map(k => '<button class="avpick' + (pf.avatar === k ? ' sel' : '') + '" data-act="avatar" data-v="' + k + '" aria-label="' + k + '">' + avatar({ name: pf.name || '?', avatar: k, color: pf.color }, 52) + '</button>').join('') + '</div>'
      + '<div class="lbl">Pick your color</div><div class="cols">' + COLORS.map(c => '<button class="colpick' + (pf.color === c ? ' sel' : '') + '" style="background:' + c + '" data-act="color" data-v="' + c + '" aria-label="color ' + c + '"></button>').join('') + '</div>'
      + '<div class="spacer"></div><button class="btn green joinbtn" data-act="join">' + (hostDevice ? 'CREATE ROOM' : 'JOIN ROOM') + '</button>'
      + (hostDevice ? '<a class="notvlink" href="/host.html">' + ICON.tv + ' Have a TV? Host on the TV instead</a>' : '<a class="notvlink" href="/host.html?mode=phone">' + ICON.link + ' No TV? Host on this phone and share a link</a>'), { cls: 'join' });
  }
  function me() { return ui.st?.players.find(p => p.id === ui.you?.pid) || { name: ui.profile.name }; }
  function roomScreen() {
    const s = ui.st; if (!s) return shell('', '<div class="center-msg"><div class="spinner"></div></div>');
    if (s.phase === 'results') return resultsScreen();
    if (s.phase === 'trivia' && s.trivia) return triviaScreen();
    if (s.phase === 'play' && s.play) return shell('', CARD_GAMES.has(s.play.game) ? cardUI.cardFinalPhone(s, ui.you) : phonePlayFinal(s, ui.you), { cls: 'trivia' });
    return lobbyScreen();
  }
  // ---------- lobby ----------
  function boardLobby() {
    const s = ui.st; const url = location.origin + '/join/' + s.code;
    return '<div class="bl-row"><div><div class="lbl small">Invite friends</div><div class="bl-url">' + esc(url.replace(/^https?:\/\//, '')) + '</div></div>'
      + '<button class="btn gold sharebtn" data-act="share">' + ICON.link + ' Share link</button></div>'
      + '<div class="bl-players">' + s.players.map(p => '<span class="mini" title="' + esc(p.name) + '">' + avatar(p, 34, { teamRing: s.teamMode === 'teams' }) + '<i>' + esc(p.name) + '</i></span>').join('') + '<span class="count">' + s.players.length + ' / 8</span></div>';
  }
  function lobbyScreen() {
    const s = ui.st; const m = me(); const isHost = ui.you?.host;
    const board = s.mode === 'notv' ? boardLobby() : '';
    let body = '';
    if (s.teamMode === 'teams' && !isHost) body += teamsPicker();
    else {
      body += '<div class="you"><span>' + avatar(m, 50) + '</span><div class="you-t"><div class="nm">' + esc(m.name) + (isHost ? ' <span class="hosttag">' + ICON.crown + ' HOST</span>' : '') + '</div><div class="st">'
        + (s.teamMode === 'teams' ? '<span class="' + m.team + '-t">You\'re on ' + cap(m.team || '') + ' Team</span>' : s.teamMode === '1v1' ? (s.duel.includes(m.id) ? '<span class="gold-t">You\'re in the 1v1</span>' : (s.game === 'rally' ? 'Watching · you rotate in' : 'Watching this 1v1')) : (m.ready ? 'Ready!' : 'In the lobby')) + '</div></div><div class="modepill">' + MODE[s.teamMode] + '</div></div>';
      if (!isHost) body += '<div class="lbl">Players in the room <span class="count">' + s.players.length + ' / 8</span></div><div class="plist">' + s.players.map(p => '<div class="pl">' + avatar(p, 38) + '<span>' + esc(p.name) + '</span>' + (p.ready ? '<b class="rdy">' + ICON.check + '</b>' : '') + '</div>').join('') + '</div>';
    }
    if (isHost) body += hostControls();
    if (!isHost) body += '<div class="bottom"><button class="btn ' + (m.ready ? 'ghost' : 'green') + ' ready" data-act="ready">' + (m.ready ? 'NOT READY' : 'I\'M READY ' + ICON.check) + '</button></div><div class="wait">Waiting for the host to press Start</div>';
    return shell(board, body, { cls: 'lobby' });
  }
  function teamsPicker() {
    const s = ui.st; const m = me();
    const card = (team) => {
      const mem = s.players.filter(p => p.team === team); const mine = m.team === team;
      return '<button class="team ' + team[0] + (mine ? ' mine' : '') + '" data-act="team" data-v="' + team + '">' + (mine ? '<span class="badge">' + ICON.check + ' YOU\'RE HERE</span>' : '')
        + '<div class="th"><span class="tn">' + team.toUpperCase() + ' TEAM</span><span class="cnt">' + mem.length + (mem.length === 1 ? ' player' : ' players') + '</span></div>'
        + '<div class="mem">' + mem.map(p => '<span class="m">' + avatar(p, 34) + esc(p.name) + '</span>').join('') + '</div>'
        + '<div class="tap">' + (mine ? ICON.check + ' Joined' : 'TAP TO SWITCH &rarr;') + '</div></button>';
    };
    return '<h1>Choose your team</h1><div class="sub">Tap a team to join it. You can switch anytime.</div><div class="you"><span>' + avatar(m, 46) + '</span><div class="you-t"><div class="nm">' + esc(m.name) + '</div><div class="st ' + (m.team || '') + '-t">You\'re on ' + cap(m.team || '') + ' Team</div></div><div class="modepill">2v2</div></div>' + card('red') + card('blue');
  }
  function hostControls() {
    const s = ui.st; const ps = s.players;
    let h = '<section class="hostbox"><div class="hb-h lbl">Host controls</div>' + flowPicker(s);
    h += '<div class="lbl small">Pick a game</div><div class="gamerow">' + s.games.map(g => '<button class="gtile' + (s.game === g.id ? ' sel' : '') + (g.ready ? '' : ' soon') + '" data-act="game" data-v="' + g.id + '"' + (g.ready ? '' : ' aria-disabled="true"') + '>' + GAME_ICONS[g.id] + '<span>' + esc(g.name) + (g.short ? '<small class="gshort">' + esc(g.short) + '</small>' : '') + '</span>' + (g.ready ? '' : '<em>SOON</em>') + '</button>').join('') + '</div>';
    const modes = Object.entries(MODE).filter(([k]) => s.game !== 'rally' || k !== 'ffa');
    if (s.game === 'trivia') h += '<div class="hint">Everyone plays on their own and gets the same question.</div>';
    else h += '<div class="lbl small">Mode' + (s.game === 'rally' ? ' <span class="tagnote">Neon Rally: 1v1 or 2v2, 4 max</span>' : '') + '</div><div class="seg">' + modes.map(([k, v]) => '<button class="' + (s.teamMode === k ? 'on' : '') + '" data-act="mode" data-v="' + k + '">' + v + '</button>').join('') + '</div>';
    if (s.teamMode === 'teams') {
      h += '<div class="hint">' + (s.game === 'rally' ? 'Tap to put a player in or out (2 per team). Drag to switch teams.' : '2v2 = Red vs Blue, any number per team. Drag players, or tap to switch.') + '</div><div class="tboard' + (s.game === 'rally' ? ' rl' : '') + '">'
        + ['red', 'blue'].map(t => '<div class="tcol ' + t + '" data-drop="' + t + '"><div class="tcol-h">' + t.toUpperCase() + ' <span>' + ps.filter(p => p.team === t).length + '</span></div>' + ps.filter(p => p.team === t).map(p => '<div class="chip' + (s.game === 'rally' ? (s.duel.includes(p.id) ? ' plays' : ' sits') : '') + '" data-drag="' + p.id + '">' + avatar(p, 30) + '<span>' + esc(p.name) + '</span>' + (s.game === 'rally' ? '<b class="pl-b">' + (s.duel.includes(p.id) ? 'PLAYS' : 'NEXT') + '</b>' : '') + '</div>').join('') + '</div>').join('') + '</div>'
        + '<button class="btn ghost shuffle" data-act="shuffle">' + ICON.shuffle + ' Shuffle teams</button>';
    } else if (s.teamMode === '1v1') {
      h += '<div class="hint">Tap 2 players to face off. Everyone else watches' + (s.game === 'rally' ? ' and rotates in next match' : '') + '.</div><div class="duel">' + ps.map(p => '<button class="dpick' + (s.duel.includes(p.id) ? ' on' : '') + '" data-act="duel" data-v="' + p.id + '">' + avatar(p, 34) + '<span>' + esc(p.name) + '</span></button>').join('') + '</div>';
    } else {
      h += '<div class="plist">' + ps.map(p => '<div class="pl">' + avatar(p, 34) + '<div class="pn"><span>' + esc(p.name) + '</span><small>' + (p.connected ? 'In the room' : 'Reconnecting') + '</small></div>' + (p.ready ? '<b class="rdy">' + ICON.check + '</b>' : '') + '</div>').join('') + '</div>';
    }
    if (s.game === 'rally') h += '<div class="lbl small">Match length</div><div class="seg">' + [['short', 'To 3'], ['normal', 'To 5'], ['long', 'To 7']].map(([k, v]) => '<button class="' + (s.settings.length === k ? 'on' : '') + '" data-act="length" data-v="' + k + '">' + v + '</button>').join('') + '</div>';
    else if (CARD_GAMES.has(s.game)) h += cardHostPhone(s);
    else if (s.game === 'hop') h += '<div class="hint">Everyone flies at once on the same course. Tap to hop. Highest score wins.</div>';
    else h += '<div class="lbl small">Difficulty <span class="tagnote">same for everyone · Easy has picture answers</span></div><div class="seg">' + Object.entries(LVL).map(([k, v]) => '<button class="' + (s.settings.level === k ? 'on' : '') + '" data-act="difficulty" data-v="' + k + '">' + v + '</button>').join('') + '</div>'
      + '<div class="two"><div><div class="lbl small">Questions</div><div class="seg">' + [5, 8, 10].map(n => '<button class="' + (s.settings.questions === n ? 'on' : '') + '" data-act="qcount" data-v="' + n + '">' + n + '</button>').join('') + '</div></div>'
      + '<div><div class="lbl small">Timer</div><div class="seg">' + [15, 20, 30].map(n => '<button class="' + (s.settings.timer === n ? 'on' : '') + '" data-act="timer" data-v="' + n + '">' + n + 's</button>').join('') + '</div></div></div>';
    h += '<button class="btn green startbtn" data-act="start"' + (s.canStart ? ' disabled' : '') + '>&#9654; START</button>' + (s.canStart ? '<div class="hint center">' + esc(s.canStart) + '</div>' : '');
    if (s.flow === 'night' && s.night.games > 0) h += '<button class="btn ghost endnight" data-act="endnight">End night &amp; crown the champion</button>';
    return h + '</section>';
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
      return shell(board, head + '<div class="intro pop"><div class="lbl">Question ' + (t.index + 1) + ' of ' + t.total + '</div><div class="cat">' + esc(cap(t.category)) + '</div>'
        + (t.race ? '<div class="racebox">Race round! Everyone gets the same question. Fastest right answer gets +250.</div>' : '<div class="introsub">Everyone gets a question at their own difficulty.</div>') + '<div class="getready">Get ready...</div></div>', { cls: 'trivia' });
    }
    if (t.stage === 'question' || t.stage === 'reveal') {
      const reveal = t.stage === 'reveal'; const r = t.results?.[you.pid]; const chosen = reveal ? r?.choice : you.answer;
      const pics = !!q.pics;
      const timer = reveal ? '<div class="ring done ' + (r?.ok ? 'ok' : 'no') + '"><div>' + (r?.ok ? ICON.check : ICON.x) + '</div></div>' : '<div class="ring" data-ring="' + (Date.now() + t.deadlineIn) + '" data-total="' + t.timer * 1000 + '"><div data-secs>' + Math.ceil(t.deadlineIn / 1000) + '</div></div>';
      let h = head + '<div class="timerwrap">' + timer + '<div class="tq"><div class="cat">Category · ' + esc(cap(q.category)) + '</div><div class="q' + (q.q.length > 70 ? ' long' : '') + '">' + esc(q.q) + '</div><div class="rd">Question ' + (t.index + 1) + ' of ' + t.total + (t.race ? ' · Race round' : ' · ' + LVL[q.level] + ' question') + '</div></div></div>';
      if (reveal && playing) {
        h += '<div class="verdict pop ' + (r?.ok ? 'ok' : 'no') + '">' + (r?.ok ? '<b>Correct! +' + fmt(r.pts) + '</b>' + (r.fastest ? '<span>FASTEST! +250 bonus</span>' : r.streak >= 2 ? '<span>' + r.streak + ' in a row!</span>' : '') : '<b>' + (r?.choice == null ? 'Time\'s up!' : 'Not this time') + '</b><span>The answer was ' + esc(q.answers[q.correct]) + '</span>') + '</div>';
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
      let h = '<div class="standings pop"><div class="lbl">' + (fin ? 'Family Trivia: final scores' : 'Standings after ' + (t.index + 1) + ' of ' + t.total) + '</div>';
      if (fin) {
        const w = t.teamMode === 'teams' && t.teams ? (t.teams.red === t.teams.blue ? 'It\'s a tie!' : (t.teams.red > t.teams.blue ? 'Red Team' : 'Blue Team') + ' wins!') : esc((pmap[ranked[0]] || {}).name || '') + ' wins!';
        h += '<div class="winner">' + w + '</div>';
      }
      if (t.teams) h += '<div class="tscore"><div class="r"><span>RED</span><b>' + fmt(t.teams.red) + '</b></div><div class="b"><span>BLUE</span><b>' + fmt(t.teams.blue) + '</b></div></div><div class="hint center">Team score = average points per player</div>';
      h += '<ol class="rank">' + ranked.map((id, i) => { const p = pmap[id] || { name: '?' }; return '<li class="' + (id === you.pid ? 'me' : '') + '"><span class="rk">' + (i + 1) + '</span>' + avatar(p, 36, { teamRing: t.teamMode === 'teams' }) + '<span class="nm">' + esc(p.name) + '</span><span class="pt">' + fmt(t.score[id]) + '</span></li>'; }).join('') + '</ol></div>';
      if (fin) {
        h += nightBoard(s, 28);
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
    let h = '<h1 class="rh">Game Night Results</h1><div class="sub">Your copy is made on this phone. Nothing is stored online.</div>'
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
        pf.name = (root.querySelector('#name')?.value || '').trim();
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
      case 'game': if (b.getAttribute('aria-disabled')) toast('Coming soon! Family Trivia is ready now.'); else cmd('game', { game: v }); break;
      case 'mode': cmd('mode', { mode: v }); break;
      case 'shuffle': cmd('shuffle'); break;
      case 'duel': cmd('duel', { pid: v }); break;
      case 'qcount': cmd('settings', { questions: +v }); break;
      case 'flow': cmd('flow', { flow: v }); break;
      case 'nightlen': cmd('nightLen', { n: +v }); break;
      case 'difficulty': cmd('settings', { level: v }); break;
      case 'timer': cmd('settings', { timer: +v }); break;
      case 'length': cmd('settings', { length: v }); break;
      case 'cardlen': cmd('settings', { cardLen: v }); break;
      case 'start': cmd('start'); break;
      case 'again': cmd('again'); break;
      case 'lobby': cmd('lobby'); break;
      case 'endnight': cmd('endNight'); break;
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
      else if (p && ev.type === 'pointerup') { if (ui.st.game === 'rally') cmd('duel', { pid }); else cmd('move', { pid, team: p.team === 'red' ? 'blue' : 'red' }); sfx.tap(); }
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

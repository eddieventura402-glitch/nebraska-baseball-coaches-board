// Draws the 9:16 "Game Night Results" graphic on a canvas, fully on the device (nothing uploaded).
// Layout follows mockup 07-results-1080x1920. Awards come only from games that exist (Family Trivia for now).
import { initials, AVATARS, avKey } from './art.js';
// Art files for the picture (loaded once, drawn on the canvas)
const artCache = {};
const artImg = (name) => artCache[name] ||= new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = '/assets/svg/' + name + '.svg'; });
// award titles and highlight kinds -> badge art
const AWARD_ART = { 'Office Sniper': 'sharpshooter', 'Swish King': 'sharp-eye', 'Iron Grip': 'hot-streak', 'Heave Hero': 'sharpshooter', 'Nerves of Steel': 'close-shave', 'Close Shave': 'close-shave', 'Pop Star': 'hot-streak', 'Fastest Hands': 'fastest', 'Top Gun': 'sharpshooter', 'Jumpy Jumper': 'close-shave', 'Trivia Whiz': 'trivia-whiz', 'Race Round Ace': 'race-ace', 'Hot Streak': 'hot-streak', 'Sharpshooter': 'sharpshooter', 'Brick Wall': 'brick-wall', 'Sky High': 'sky-high', 'Close Shave': 'close-shave', 'Hole-in-One Hero': 'hole-in-one', 'Goal Machine': 'goal-machine', 'The Great Wall': 'brick-wall', 'Bug Blaster': 'bug-blaster', 'Space Hero': 'space-hero', 'Hot Blaster': 'hot-streak', 'Sharp Eye': 'sharp-eye', 'Doodle Master': 'doodle-master' };
const HL_ART = { fastest: 'fastest', streak: 'hot-streak', wing: 'sky-high', rally: 'goal-machine', golf: 'hole-in-one', puck: 'goal-machine', swarm: 'bug-blaster' };
const W = 1080, H = 1920;
const F = (s, px) => (s === 'd' ? '' : '900 ') + px + 'px ' + (s === 'd' ? '"Lilita One"' : 'Nunito');
async function fonts() { try { await Promise.all([document.fonts.load('64px "Lilita One"'), document.fonts.load('900 30px Nunito')]); } catch {} }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function panel(c, x, y, w, h, r = 28) {
  c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 40; c.shadowOffsetY = 18;
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(40,28,90,.92)'); g.addColorStop(1, 'rgba(22,14,55,.95)');
  rr(c, x, y, w, h, r); c.fillStyle = g; c.fill(); c.restore();
  rr(c, x, y, w, h, r); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.12)'; c.stroke();
}
function text(c, s, x, y, font, color, align = 'left', maxW) {
  c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
  if (maxW) { let t = String(s); while (c.measureText(t).width > maxW && t.length > 1) t = t.slice(0, -2) + '…'; s = t; }
  c.fillText(s, x, y);
}
const imgCache = {};
function svgImg(key) { return artImg('av-' + key); }
async function av(c, p, cx, cy, r, ring = 'rgba(255,255,255,.92)') {
  c.save(); c.beginPath(); c.arc(cx, cy + r * .08, r, 0, 7); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fillStyle = p.color || '#7a5cff'; c.fill();
  c.lineWidth = Math.max(3, r * .1); c.strokeStyle = ring; c.stroke(); c.restore();
  const ak = avKey(p.avatar); if (ak && ak !== 'initial') { const im = await svgImg(ak); if (im) { const s = r * 1.25; c.drawImage(im, cx - s / 2, cy - s / 2, s, s); return; } }
  text(c, initials(p.name), cx, cy + r * .33, F('d', Math.round(r * .78)), '#fff', 'center');
}
function bg(c) {
  const g = c.createLinearGradient(0, 0, W * .4, H); g.addColorStop(0, '#120a33'); g.addColorStop(.55, '#0a0620'); g.addColorStop(1, '#070418');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const glow = (x, y, r, col) => { const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); };
  glow(160, 0, 900, 'rgba(255,45,120,.28)'); glow(980, 180, 900, 'rgba(40,120,255,.30)'); glow(540, 2100, 1100, 'rgba(150,60,255,.30)');
  c.save(); c.strokeStyle = 'rgba(60,220,255,.10)'; c.lineWidth = 2;
  for (let i = 0; i < 14; i++) { const y = 1500 + i * i * 4; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  for (let i = -10; i <= 10; i++) { c.beginPath(); c.moveTo(W / 2 + i * 30, 1500); c.lineTo(W / 2 + i * 160, H); c.stroke(); }
  c.restore();
  let s = 7; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const cols = ['#ffd23f', '#ff3b5c', '#2f8bff', '#3ee36e', '#ff7ad9', '#55e6ff'];
  for (let i = 0; i < 70; i++) { const x = rnd() * W, y = rnd() * H, r = rnd() * 6.28; if (y > 520 && y < 1760 && x > 40 && x < 1040) continue; c.save(); c.globalAlpha = .85; c.fillStyle = cols[i % 6]; c.translate(x, y); c.rotate(r); if (rnd() > .5) c.fillRect(-9, -5, 18, 10); else { c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill(); } c.restore(); }
}
function brand(c, x, y, px, align = 'center') {
  c.font = F('d', px); const gw = c.measureText('GAME ').width, nw = c.measureText('NIGHT').width; let sx = align === 'center' ? x - (gw + nw) / 2 : x;
  const g1 = c.createLinearGradient(0, y - px, 0, y); g1.addColorStop(0, '#fff7c2'); g1.addColorStop(.4, '#ffd23f'); g1.addColorStop(1, '#ff9a1f');
  const g2 = c.createLinearGradient(0, y - px, 0, y); g2.addColorStop(0, '#d9fbff'); g2.addColorStop(.45, '#55e6ff'); g2.addColorStop(1, '#2a8bff');
  c.save(); c.textAlign = 'left'; c.fillStyle = '#8a3b00'; c.fillText('GAME', sx, y + 4); c.fillStyle = g1; c.shadowColor = 'rgba(255,190,40,.55)'; c.shadowBlur = 20; c.fillText('GAME', sx, y);
  c.shadowBlur = 0; c.fillStyle = '#0a2f8a'; c.fillText('NIGHT', sx + gw, y + 4); c.fillStyle = g2; c.shadowColor = 'rgba(60,200,255,.55)'; c.shadowBlur = 20; c.fillText('NIGHT', sx + gw, y); c.restore();
}
function icon(c, kind, x, y, s) {
  c.save(); c.translate(x, y); c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = s * .09; c.lineCap = 'round'; c.lineJoin = 'round';
  if (kind === 'fastest') { c.beginPath(); c.moveTo(s * .58, s * .06); c.lineTo(s * .2, s * .56); c.lineTo(s * .44, s * .56); c.lineTo(s * .36, s * .94); c.lineTo(s * .78, s * .42); c.lineTo(s * .52, s * .42); c.closePath(); c.fill(); }
  else if (kind === 'streak') { c.beginPath(); c.moveTo(s * .5, s * .05); c.bezierCurveTo(s * .55, s * .3, s * .85, s * .4, s * .8, s * .68); c.bezierCurveTo(s * .76, s * .95, s * .24, s * .95, s * .2, s * .68); c.bezierCurveTo(s * .18, s * .5, s * .32, s * .4, s * .36, s * .32); c.bezierCurveTo(s * .4, s * .45, s * .46, s * .5, s * .52, s * .5); c.bezierCurveTo(s * .5, s * .3, s * .44, s * .2, s * .5, s * .05); c.fill(); }
  else if (kind === 'whiz') { c.beginPath(); c.arc(s * .5, s * .5, s * .4, 0, 7); c.fill(); c.fillStyle = '#7b2ff2'; c.font = F('d', s * .62); c.textAlign = 'center'; c.fillText('?', s * .5, s * .72); }
  else if (kind === 'race') { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#1a0f3d' : '#fff'; c.fillRect(s * (.14 + i * .18), s * (.14 + j * .18), s * .18, s * .18); } }
  else if (kind === 'wing') { c.beginPath(); c.arc(s * .55, s * .55, s * .3, 0, 7); c.fill(); c.globalAlpha = .75; c.beginPath(); c.ellipse(s * .26, s * .45, s * .22, s * .1, -0.6, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = '#1a0f3d'; c.beginPath(); c.arc(s * .66, s * .5, s * .07, 0, 7); c.fill(); }
  else if (kind === 'shave') { c.fillRect(s * .1, s * .05, s * .22, s * .32); c.fillRect(s * .1, s * .63, s * .22, s * .32); c.beginPath(); c.arc(s * .62, s * .5, s * .2, 0, 7); c.fill(); c.fillRect(s * .36, s * .47, s * .12, s * .06); }
  else if (kind === 'rally' || kind === 'wall') { c.fillRect(s * .12, s * .18, s * .12, s * .64); c.fillRect(s * .76, s * .18, s * .12, s * .64); c.beginPath(); c.arc(s * .5, s * .5, s * .1, 0, 7); c.fill(); c.globalAlpha = .5; c.fillRect(s * .3, s * .47, s * .12, s * .06); }
  else if (kind === 'golf') { c.fillRect(s * .5, s * .1, s * .07, s * .66); c.fillStyle = '#ff3b5c'; c.beginPath(); c.moveTo(s * .57, s * .1); c.lineTo(s * .9, s * .22); c.lineTo(s * .57, s * .34); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s * .26, s * .78, s * .12, 0, 7); c.fill(); c.beginPath(); c.ellipse(s * .54, s * .8, s * .2, s * .07, 0, 0, 7); c.stroke(); } // Putt Party
  else if (kind === 'puck') { c.beginPath(); c.arc(s * .36, s * .62, s * .24, 0, 7); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(s * .72, s * .3, s * .16, 0, 7); c.fill(); } // Puck Rush
  else if (kind === 'sniper') { c.beginPath(); c.arc(s * .5, s * .5, s * .36, 0, 7); c.stroke(); c.beginPath(); c.arc(s * .5, s * .5, s * .18, 0, 7); c.stroke(); c.beginPath(); c.arc(s * .5, s * .5, s * .06, 0, 7); c.fill(); }
  else if (kind === 'crown') { c.fillStyle = '#ffd23f'; c.strokeStyle = '#8a3b00'; c.lineWidth = s * .05; c.beginPath(); c.moveTo(s * .08, s * .8); c.lineTo(s * .04, s * .26); c.lineTo(s * .3, s * .5); c.lineTo(s * .5, s * .12); c.lineTo(s * .7, s * .5); c.lineTo(s * .96, s * .26); c.lineTo(s * .92, s * .8); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#ff3b5c'; [.3, .5, .7].forEach(px => { c.beginPath(); c.arc(s * px, s * .66, s * .06, 0, 7); c.fill(); }); }
  else if (kind === 'trophy') { c.fillStyle = '#ffd23f'; c.fillRect(s * .3, s * .1, s * .4, s * .36); c.beginPath(); c.arc(s * .5, s * .46, s * .2, 0, Math.PI); c.fill(); c.fillRect(s * .44, s * .6, s * .12, s * .16); c.fillRect(s * .28, s * .76, s * .44, s * .12); }
  c.restore();
}
export async function drawResults(canvas, r) {
  await fonts();
  canvas.width = W; canvas.height = H; const c = canvas.getContext('2d');
  bg(c);
  brand(c, W / 2, 112, 58);
  text(c, (r.day || 'GAME NIGHT') + ' · ROOM ' + r.code, W / 2, 178, F('d', 26), '#cfc6ff', 'center');
  c.save(); c.font = F('d', 116); c.textAlign = 'center';
  const tg = c.createLinearGradient(0, 200, 0, 420); tg.addColorStop(0, '#fff'); tg.addColorStop(.5, '#ffe9a3'); tg.addColorStop(1, '#ffb020');
  c.fillStyle = '#7a3200'; c.fillText('GAME NIGHT', W / 2, 308); c.fillText('RESULTS', W / 2, 418);
  c.fillStyle = tg; c.shadowColor = 'rgba(255,190,40,.4)'; c.shadowBlur = 40; c.fillText('GAME NIGHT', W / 2, 300); c.fillText('RESULTS', W / 2, 410); c.restore();
  const meta = r.players + ' players · ' + r.games + (r.games === 1 ? ' game' : ' games') + (r.teamModeLabel ? ' · ' + r.teamModeLabel : '');
  text(c, meta, W / 2, 472, F('b', 26), '#bdb4f0', 'center');
  // champion
  let y = 520;
  c.save(); rr(c, 64, y, 952, 230, 40); const cg = c.createLinearGradient(64, y, 1016, y + 230); cg.addColorStop(0, 'rgba(255,210,63,.28)'); cg.addColorStop(.6, 'rgba(255,120,30,.12)'); cg.addColorStop(1, 'rgba(255,255,255,.04)');
  c.fillStyle = cg; c.shadowColor = 'rgba(255,200,50,.35)'; c.shadowBlur = 60; c.fill(); c.restore();
  rr(c, 64, y, 952, 230, 40); c.lineWidth = 4; c.strokeStyle = '#ffd23f'; c.stroke();
  if (r.champion) {
    const ch = r.champion;
    await av(c, ch, 190, y + 118, 80);
    { const im = await artImg('award-champion'); if (im) c.drawImage(im, 112, y - 74, 104, 104); else icon(c, 'crown', 128, y - 46, 84); }
    text(c, 'CHAMPION', 310, y + 72, F('d', 26), '#ffd23f');
    text(c, ch.name, 308, y + 152, F('d', 84), '#fff', 'left', 470);
    const sub = (ch.team === 'red' ? 'Red Team · ' : ch.team === 'blue' ? 'Blue Team · ' : '') + 'Won ' + ch.wins + ' of ' + r.games + (r.games === 1 ? ' game' : ' games');
    text(c, sub, 310, y + 196, F('b', 26), '#ffe9a3', 'left', 470);
    rr(c, 800, y + 54, 190, 122, 28); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    text(c, ch.points.toLocaleString('en-US'), 895, y + 126, F('d', ch.points >= 100000 ? 44 : 56), '#ffe27a', 'center');
    text(c, 'POINTS', 895, y + 160, F('b', 20), '#cfc6ff', 'center');
  } else text(c, 'No points yet: play a game first!', W / 2, y + 130, F('d', 44), '#fff', 'center');
  // standings + teams
  y = 790; const hasTeams = false; const lw = 952; // team box removed: Game Night points are per player (10/8/6/5/4/3/2/1 by place)
  const rows = r.standings.slice(0, 8); const ph = Math.max(380, 90 + rows.length * 66) + 30;
  panel(c, 64, y, lw, ph); text(c, 'FINAL STANDINGS', 94, y + 48, F('d', 24), '#b9aef0');
  for (let i = 0; i < rows.length; i++) {
    const p = rows[i], ry = y + 92 + i * 66;
    text(c, String(i + 1), 100, ry + 22, F('d', 32), i === 0 ? '#ffd23f' : '#b9aef0');
    await av(c, p, 168, ry + 10, 27);
    text(c, p.name, 210, ry + 22, F('d', 30), '#fff', 'left', lw - 290);
    text(c, p.points.toLocaleString('en-US'), 64 + lw - 30, ry + 22, F('d', 30), '#ffe27a', 'right');
    if (i < rows.length - 1) { c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(94, ry + 44, lw - 60, 2); }
  }
  text(c, (r.flow === 'single' ? '' : 'Game Night points: ') + '1st 10 · 2nd 8 · 3rd 6 · 4th 5 · 5th 4 · 6th 3 · 7th 2 · 8th 1', 94, y + ph - 24, F('b', 22), '#9f95d6');
  if (hasTeams) {
    const t = r.teams; const x = 553, w = 463; panel(c, x, y, w, ph); text(c, 'TEAM SCORES', x + 30, y + 48, F('d', 24), '#b9aef0');
    const team = async (name, pts, col1, col2, edge, members, ty, win) => {
      c.save(); c.shadowColor = edge; c.shadowOffsetY = 8; rr(c, x + 24, ty, w - 48, 120, 26); const g = c.createLinearGradient(x, ty, x + w, ty + 120); g.addColorStop(0, col1); g.addColorStop(1, col2); c.fillStyle = g; c.fill(); c.restore();
      text(c, name, x + 48, ty + 46, F('d', 30), '#fff'); if (win) icon(c, 'trophy', x + 48 + (c.measureText(name).width) + 8, ty + 14, 38);
      text(c, pts.toLocaleString('en-US'), x + w - 48, ty + 50, F('d', 42), '#fff', 'right');
      for (let i = 0; i < Math.min(members.length, 7); i++) await av(c, members[i], x + 72 + i * 40, ty + 86, 21);
    };
    await team('Red Team', t.red, '#ff4d6d', '#b30e35', '#5e0519', t.redMembers, y + 80, t.red > t.blue);
    await team('Blue Team', t.blue, '#3d95ff', '#1248b8', '#061f5c', t.blueMembers, y + 226, t.blue > t.red);
    const line = t.redWins === t.blueWins ? 'Teams tied ' + t.redWins + ' to ' + t.blueWins : (t.redWins > t.blueWins ? 'Red' : 'Blue') + ' wins the night ' + Math.max(t.redWins, t.blueWins) + (Math.max(t.redWins, t.blueWins) === 1 ? ' game to ' : ' games to ') + Math.min(t.redWins, t.blueWins);
    text(c, line, x + w / 2, y + 384, F('b', 20), '#d6cffc', 'center', w - 40);
    text(c, 'Team score = average points per player', x + w / 2, y + 414, F('b', 16), '#9f95d6', 'center', w - 40);
  }
  // highlights
  y = y + ph + 34;
  const hl = r.highlights.slice(0, 2);
  const hw = hl.length > 1 ? 463 : 952;
  for (let i = 0; i < hl.length; i++) {
    const h = hl[i], x = 64 + i * 489; panel(c, x, y, hw, 150);
    { const im = await artImg('award-' + (HL_ART[h.key] || 'fastest')); if (im) c.drawImage(im, x + 18, y + 21, 108, 108); }
    text(c, h.title, x + 140, y + 54, F('d', 20), '#b9aef0', 'left', hw - 160);
    text(c, h.value, x + 140, y + 98, F('d', 38), '#fff', 'left', hw - 160);
    text(c, h.who + ' · ' + h.detail, x + 140, y + 130, F('b', 22), '#d6cffc', 'left', hw - 160);
  }
  if (hl.length) y += 184;
  // awards
  const aw = r.awards.slice(0, 3);
  if (aw.length) {
    text(c, 'FUN AWARDS', W / 2, y + 10, F('d', 24), '#b9aef0', 'center'); y += 34;
    const n = aw.length, gap = 22, w = (952 - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      const a = aw[i], x = 64 + i * (w + gap); panel(c, x, y, w, 196);
      { const im = await artImg('award-' + (AWARD_ART[a.title] || 'champion')); if (im) c.drawImage(im, x + w / 2 - 46, y + 8, 92, 92); }
      text(c, a.title, x + w / 2, y + 122, F('d', 28), '#fff', 'center', w - 24);
      await av(c, a.who, x + w / 2 - c.measureText(a.who.name).width / 2 - 14, y + 160, 17);
      text(c, a.who.name, x + w / 2 + 12, y + 168, F('b', 22), '#ffe27a', 'center', w - 70);
    }
    y += 220;
  }
  text(c, 'Made on GAME NIGHT · saved on this phone only · nothing stored online', W / 2, H - 48, F('b', 22), '#9f95d6', 'center');
  return canvas;
}
// Save: share sheet on phones that support files (iOS "Save Image"), else a normal download.
export async function saveCanvas(canvas, name = 'game-night-results.png') {
  const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: 'Game Night Results' }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000); return 'downloaded';
}

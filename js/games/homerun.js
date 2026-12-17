// Home Run Derby: the pitcher throws, you tap (or press space) to swing. Timing decides how well you hit it:
// perfect timing goes deep, early pulls it left, late pushes it right. 10 outs (anything that isn't a homer).
// Pitches mix fastballs, change-ups and curves, and get nastier as your homer streak grows.
export default {
  size: [600, 900],
  howto: ['<b>Tap</b> anywhere (or press <b>space</b>) to swing', 'Swing when the ball reaches the <b>plate</b>. Perfect timing goes deepest', 'Anything that isn\'t a home run is an <b>out</b>. <b>10 outs</b> and you\'re done', 'Watch out for <b>change-ups</b> (slow) and <b>curveballs</b>'],
  badges: [
    { id: 'five', name: 'Slugger', desc: 'Hit 5 home runs in one derby', test: (s) => s.hr >= 5 },
    { id: 'ten', name: 'Power Hitter', desc: 'Hit 10 home runs in one derby', test: (s) => s.hr >= 10 },
    { id: 'twenty', name: 'Derby Champ', desc: 'Hit 20 home runs in one derby', test: (s) => s.hr >= 20 },
    { id: 'moon', name: 'Moonshot', desc: 'Hit a 480 ft home run', test: (s) => s.longest >= 480 },
    { id: 'streak', name: 'On Fire', desc: 'Hit 5 home runs in a row', test: (s) => s.bestStreak >= 5 },
  ],
  create(api) {
    const PLATE = { x: 300, y: 760 }, MOUND = { x: 300, y: 430 };
    let outs = 0, hr = 0, streak = 0, bestStreak = 0, longest = 0, phase = 'wait', t = 0, waitT = 1.2, pitch = null, swingT = -1, hit = null, msg = null, msgT = 0, over = false, overT = 0, trail = [];
    const kinds = () => { const lvl = Math.min(1, (hr + outs) / 18); return [['FASTBALL', 0.55 - lvl * 0.12, 0], ['CHANGE-UP', 0.95, 0], ['CURVE', 0.75 - lvl * 0.08, 1]]; };
    function throwPitch() { const ks = kinds(); const k = ks[Math.floor(api.rnd() * (hr + outs < 3 ? 1 : ks.length))]; pitch = { name: k[0], dur: k[1] * (0.95 + api.rnd() * 0.12), curve: k[2] ? (api.rnd() < 0.5 ? -1 : 1) * 55 : 0, t: 0 }; phase = 'pitch'; swingT = -1; trail = []; }
    function result(kind, dist, dir) {
      if (kind === 'hr') { hr++; streak++; bestStreak = Math.max(bestStreak, streak); longest = Math.max(longest, dist); const pts = 100 + Math.round((dist - 350) * 2) + (streak >= 3 ? 50 * (streak - 2) : 0); api.addScore(pts); api.sfx.cheer(); msg = { big: 'HOME RUN!', sub: dist + ' ft' + (streak >= 3 ? ' · ' + streak + ' in a row!' : '') + '  +' + pts }; }
      else { outs++; streak = 0; api.sfx.whiff(); msg = { big: kind === 'miss' ? 'STRIKE' : kind === 'foul' ? 'FOUL' : kind === 'fly' ? 'FLY OUT' : 'GROUNDER', sub: 'Out ' + outs + ' of 10' }; }
      msgT = 1.6; api.hud(hr + ' HR · ' + outs + '/10 outs' + (streak >= 2 ? ' · streak ' + streak : ''));
      if (outs >= 10) over = true;
    }
    function swing() {
      if (phase !== 'pitch' || swingT >= 0) return; swingT = 0; api.sfx.tap();
      const k = pitch.t / pitch.dur; const err = (k - 1) * pitch.dur; // seconds early (<0) or late (>0) vs the ball at the plate
      if (Math.abs(err) > 0.12) return; // whiff, judged when the ball passes
      const q = 1 - Math.abs(err) / 0.12; // 1 = perfect
      api.sfx.crack(); api.vibrate(30);
      const dir = Math.max(-1, Math.min(1, -err / 0.09)); // early = pulled left, late = right
      const dist = Math.round(180 + q * q * 300 + api.rnd() * 30 - (pitch.name === 'CURVE' ? 10 : 0));
      const kind = Math.abs(dir) > 0.92 ? 'foul' : dist >= 390 ? 'hr' : q > 0.5 ? 'fly' : 'ground';
      hit = { t: 0, dur: kind === 'ground' ? 0.7 : 1.5, dir, dist, kind, x: PLATE.x, y: PLATE.y - 10 }; phase = 'hit';
    }
    api.hud('0 HR · 0/10 outs');
    return {
      input(e) { if (e.type === 'down' || (e.type === 'key' && e.down && e.key === 'action')) swing(); },
      update(dt) {
        t += dt; msgT = Math.max(0, msgT - dt); if (swingT >= 0) swingT += dt;
        if (over) { overT += dt; if (overT > 1.6) api.over({ hr, longest, bestStreak }); return; }
        if (phase === 'wait') { waitT -= dt; if (waitT <= 0) throwPitch(); }
        else if (phase === 'pitch') { pitch.t += dt; if (pitch.t > pitch.dur + 0.18) { result('miss'); phase = 'wait'; waitT = 1.3; } }
        else if (phase === 'hit') { hit.t += dt; if (hit.t > hit.dur) { result(hit.kind, hit.dist, hit.dir); phase = 'wait'; waitT = 1.5; } }
      },
      draw(g) {
        // field: outfield wall at the top, infield dirt, plate at the bottom (camera behind home plate)
        const sky = g.createLinearGradient(0, 0, 0, 260); sky.addColorStop(0, '#0e1846'); sky.addColorStop(1, '#2a4a9a'); g.fillStyle = sky; g.fillRect(0, 0, 600, 260);
        g.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 18; i++) g.fillRect((i * 83) % 600, (i * 37) % 120 + 10, 2, 2);
        g.fillStyle = '#1e2a55'; g.fillRect(0, 150, 600, 70); g.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 60; i++) g.fillRect(i * 10 + (i % 3), 160 + (i % 5) * 10, 6, 6); // crowd
        g.fillStyle = '#2e9e4f'; g.fillRect(0, 220, 600, 680); g.fillStyle = '#1b6e36'; g.fillRect(0, 210, 600, 16); g.fillStyle = '#ffd23f'; g.fillRect(0, 208, 600, 3);
        for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#2e9e4f' : '#34ab56'; g.fillRect(0, 226 + i * 30, 600, 30); }
        g.fillStyle = '#c68a52'; g.beginPath(); g.moveTo(300, 470); g.lineTo(560, 900); g.lineTo(40, 900); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4; g.beginPath(); g.moveTo(PLATE.x, PLATE.y); g.lineTo(-100, 160); g.moveTo(PLATE.x, PLATE.y); g.lineTo(700, 160); g.stroke();
        g.fillStyle = '#d89a62'; g.beginPath(); g.ellipse(MOUND.x, MOUND.y + 10, 46, 14, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(PLATE.x - 22, PLATE.y); g.lineTo(PLATE.x + 22, PLATE.y); g.lineTo(PLATE.x + 22, PLATE.y + 10); g.lineTo(PLATE.x, PLATE.y + 22); g.lineTo(PLATE.x - 22, PLATE.y + 10); g.closePath(); g.fill();
        // pitcher
        const wind = phase === 'pitch' && pitch.t < 0.12 ? 1 : 0; g.fillStyle = '#ff4f5e'; g.beginPath(); g.arc(MOUND.x, MOUND.y - 40, 12, 0, 7); g.fill(); g.fillRect(MOUND.x - 12, MOUND.y - 28, 24, 30); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(MOUND.x + 10, MOUND.y - 20); g.lineTo(MOUND.x + 26, MOUND.y - (wind ? 50 : 10)); g.stroke();
        // ball
        if (phase === 'pitch') { const k = Math.min(1.25, pitch.t / pitch.dur); const x = MOUND.x + Math.sin(k * Math.PI) * pitch.curve * k, y = MOUND.y - 30 + (PLATE.y - 20 - MOUND.y + 30) * k; const r = 6 + 9 * k;
          trail.push([x, y, r]); if (trail.length > 6) trail.shift(); trail.forEach(([a, b, rr], i) => { g.fillStyle = 'rgba(255,255,255,' + (i / 12) + ')'; g.beginPath(); g.arc(a, b, rr * 0.8, 0, 7); g.fill(); });
          g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#ff4f5e'; g.lineWidth = 2; g.beginPath(); g.arc(x - r * 0.5, y, r * 0.7, -0.8, 0.8); g.stroke(); g.beginPath(); g.arc(x + r * 0.5, y, r * 0.7, Math.PI - 0.8, Math.PI + 0.8); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '22px "Lilita One"'; g.textAlign = 'center'; g.fillText(pitch.name, 300, 300); }
        if (phase === 'hit') { const k = hit.t / hit.dur; const far = hit.kind === 'hr' ? 1.15 : hit.kind === 'ground' ? 0.45 : 0.8; const ex = 300 + hit.dir * 330, ey = 760 - (hit.kind === 'ground' ? 260 : 600) * far;
          const x = PLATE.x + (ex - PLATE.x) * k, y = PLATE.y + (ey - PLATE.y) * k - (hit.kind === 'ground' ? 0 : Math.sin(k * Math.PI) * 160 * far); const r = Math.max(3, 14 - k * 10);
          g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, PLATE.y + (ey - PLATE.y) * k, r, r * 0.4, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
        // batter + bat (your colour)
        const sw = swingT >= 0 ? Math.min(1, swingT / 0.14) : 0; const ang = -2.4 + sw * 3.2; const bx = PLATE.x - 70, by = PLATE.y - 40;
        g.fillStyle = '#2b2f6a'; g.beginPath(); g.arc(bx, by - 50, 14, 0, 7); g.fill(); g.fillRect(bx - 14, by - 36, 28, 50);
        g.strokeStyle = '#10122b'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx + 6, by - 20); g.lineTo(bx + 6 + Math.cos(ang) * 110, by - 20 + Math.sin(ang) * 110); g.stroke();
        g.strokeStyle = api.skin(); g.lineWidth = 10; g.stroke(); g.lineCap = 'butt';
        if (msgT > 0 && msg) { g.globalAlpha = Math.min(1, msgT * 2); g.textAlign = 'center'; g.fillStyle = msg.big === 'HOME RUN!' ? '#ffd23f' : '#fff'; g.font = '64px "Lilita One"'; g.strokeStyle = '#10122b'; g.lineWidth = 8; g.strokeText(msg.big, 300, 380); g.fillText(msg.big, 300, 380); g.font = '26px "Lilita One"'; g.lineWidth = 6; g.strokeText(msg.sub, 300, 420); g.fillStyle = '#fff'; g.fillText(msg.sub, 300, 420); g.globalAlpha = 1; }
        g.fillStyle = 'rgba(16,18,43,.7)'; g.fillRect(14, 14, 190, 56); g.fillStyle = '#fff'; g.font = '22px "Lilita One"'; g.textAlign = 'left'; g.fillText('HR ' + hr + '   OUTS ' + outs + '/10', 26, 50);
      },
    };
  },
};

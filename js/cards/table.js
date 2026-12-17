// Canvas helpers for the card tables: felt, playing cards, chips, buttons (with simple hit-testing).
const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };
const RK = (r) => r === 'T' ? '10' : r;
export const CW = 84, CH = 120;
const rr = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
export function felt(g, W, H, accent = '#1f7a4c') {
  const bg = g.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, H * 0.75); bg.addColorStop(0, accent); bg.addColorStop(1, '#0b2f22'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 3; g.beginPath(); g.ellipse(W / 2, H * 0.45, W * 0.46, H * 0.36, 0, 0, 7); g.stroke();
}
// card: 'As' face up, null / '??' face down. sc = scale. glow = highlight colour (winning cards)
export function card(g, c, x, y, sc = 1, glow = null) {
  const w = CW * sc, h = CH * sc, r = 10 * sc; g.save();
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 10 * sc; g.shadowOffsetY = 4 * sc;
  if (!c || c === '??') { rr(g, x, y, w, h, r); g.fillStyle = '#2b2f6a'; g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#fff'; g.lineWidth = 3 * sc; rr(g, x + 5 * sc, y + 5 * sc, w - 10 * sc, h - 10 * sc, r * 0.7); g.stroke();
    g.fillStyle = '#ff8a1f'; g.font = Math.round(26 * sc) + 'px "Lilita One"'; g.textAlign = 'center'; g.fillText('B', x + w / 2 - 9 * sc, y + h / 2 + 9 * sc); g.fillStyle = '#2ee6c8'; g.fillText('G', x + w / 2 + 9 * sc, y + h / 2 + 9 * sc); g.restore(); return; }
  rr(g, x, y, w, h, r); g.fillStyle = '#fbfaf5'; g.fill(); g.shadowColor = 'transparent';
  if (glow) { g.strokeStyle = glow; g.lineWidth = 5 * sc; rr(g, x - 1, y - 1, w + 2, h + 2, r); g.stroke(); }
  const red = c[1] === 'h' || c[1] === 'd'; g.fillStyle = red ? '#e0263f' : '#16182f'; g.textAlign = 'left';
  g.font = Math.round(30 * sc) + 'px "Lilita One"'; g.fillText(RK(c[0]), x + 8 * sc, y + 32 * sc);
  g.font = Math.round(24 * sc) + 'px serif'; g.fillText(SUIT[c[1]], x + 9 * sc, y + 58 * sc);
  g.textAlign = 'center'; g.font = Math.round(54 * sc) + 'px serif'; g.fillText(SUIT[c[1]], x + w * 0.62, y + h * 0.83);
  g.restore();
}
export function chip(g, x, y, r, color, label) {
  g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = r * 0.16; g.setLineDash([r * 0.45, r * 0.33]); g.beginPath(); g.arc(x, y, r * 0.82, 0, 7); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(x, y, r * 0.55, 0, 7); g.fill();
  if (label != null) { g.fillStyle = '#10122b'; g.font = Math.round(r * 0.62) + 'px "Lilita One"'; g.textAlign = 'center'; g.fillText(label, x, y + r * 0.22); }
}
export const fmt = (n) => Number(n || 0).toLocaleString('en-US');
// Buttons: call ui.btn(...) while drawing; ui.hit(x, y) returns the id of the button under a tap.
export function makeUI() {
  let list = [];
  return {
    begin() { list = []; },
    btn(g, id, x, y, w, h, text, { color = '#ff8a1f', fg = '#1a0c00', off = false, small = false } = {}) {
      g.save(); g.globalAlpha = off ? 0.35 : 1; g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, x, y + 5, w, h, 16); g.fill(); g.fillStyle = color; rr(g, x, y, w, h, 16); g.fill();
      g.fillStyle = 'rgba(255,255,255,.22)'; rr(g, x + 6, y + 4, w - 12, h * 0.32, 10); g.fill();
      g.fillStyle = fg; g.font = (small ? 20 : 26) + 'px "Lilita One"'; g.textAlign = 'center'; g.fillText(text, x + w / 2, y + h / 2 + (small ? 7 : 9)); g.restore();
      if (!off) list.push({ id, x, y, w, h });
    },
    zone(id, x, y, w, h) { list.push({ id, x, y, w, h }); },
    hit(x, y) { for (let i = list.length - 1; i >= 0; i--) { const b = list[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id; } return null; },
  };
}
export function label(g, text, x, y, { size = 22, color = '#fff', bg = 'rgba(0,0,0,.45)', pad = 10 } = {}) {
  g.font = size + 'px "Lilita One"'; const w = g.measureText(text).width + pad * 2; g.fillStyle = bg; rr(g, x - w / 2, y - size, w, size * 1.45, size * 0.7); g.fill();
  g.fillStyle = color; g.textAlign = 'center'; g.fillText(text, x, y + size * 0.12);
}

// Original drawn art + the shared drawing board for Doodle Dash and Forehead Frenzy (no emojis, no third-party art).
// Loaded on demand (dynamic import) when a word game starts; it also loads css/word.css (ready resolves when the CSS is in).
import { DOODLE } from './games/doodle.js';

export const ready = typeof document === 'undefined' ? Promise.resolve() : new Promise((res) => {
  let l = document.querySelector('link[data-word-css]'); if (l) return res();
  l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/css/word.css'; l.dataset.wordCss = '1'; l.onload = l.onerror = () => res(); document.head.appendChild(l);
});
const O = '#1a0f3d';
// small UI icons (24x24, white unless noted)
export const WICON = {
  pencil: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 20l1-5L16 4l4 4L9 19z" fill="#ffd23f" stroke="#1a0f3d" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 20l1-5 4 4z" fill="#f6d2a2" stroke="#1a0f3d" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  undo: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  eraser: '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 15l9-9 7 7-6 6H8z" fill="#ff9ab8" stroke="#1a0f3d" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 19l-5-4 4-4 6 6" fill="#fff" stroke="#1a0f3d" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  dice: '<svg viewBox="0 0 24 24" width="22" height="22"><rect x="3" y="3" width="18" height="18" rx="4" fill="#fff"/><g fill="#5a34e0"><circle cx="8" cy="8" r="1.8"/><circle cx="16" cy="16" r="1.8"/><circle cx="12" cy="12" r="1.8"/></g></svg>',
  send: '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 11l18-8-7 18-2-8z" fill="currentColor"/></svg>',
  tilt: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="7" y="3" width="10" height="18" rx="2.5" transform="rotate(-18 12 12)"/><path d="M3 8a10 10 0 000 8M21 8a10 10 0 010 8"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/></svg>',
};
// Big illustration: a player holding a phone card on their forehead (guesser "you're up" screen, TV ready card)
export const HEAD_ART = '<svg viewBox="0 0 200 170" aria-hidden="true">'
  + '<path d="M40 170c0-38 26-60 60-60s60 22 60 60z" fill="#7a5cff" stroke="' + O + '" stroke-width="5"/>'
  + '<circle cx="100" cy="92" r="40" fill="#ffc9a3" stroke="' + O + '" stroke-width="5"/>'
  + '<path d="M62 84c4-30 26-40 50-34 14 4 26 16 26 34" fill="#5a2f12" stroke="' + O + '" stroke-width="5"/>'
  + '<circle cx="86" cy="100" r="5" fill="' + O + '"/><circle cx="114" cy="100" r="5" fill="' + O + '"/><path d="M88 116c8 6 16 6 24 0" fill="none" stroke="' + O + '" stroke-width="4.5" stroke-linecap="round"/>'
  + '<g transform="rotate(-4 100 40)"><rect x="58" y="14" width="84" height="50" rx="9" fill="#1a0f3d" stroke="#fff" stroke-width="4"/><rect x="66" y="22" width="68" height="34" rx="5" fill="#55e6ff"/>'
  + '<text x="100" y="47" font-size="24" font-family="Lilita One" text-anchor="middle" fill="#1a0f3d">???</text></g>'
  + '<path d="M30 40l-14-8M26 62H8M170 40l14-8M174 62h18" stroke="#ffd23f" stroke-width="6" stroke-linecap="round"/>'
  + '<path d="M34 128l-14 10 6 16M166 128l14 10-6 16" fill="none" stroke="#ff7ad9" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// Big illustration: easel with a doodle (pick + waiting screens)
export const EASEL_ART = '<svg viewBox="0 0 200 170" aria-hidden="true"><image href="/assets/svg/doodle-easel.svg" width="200" height="170"/></svg>';

// ---------- the drawing board (phone drawer, phone guesser in No-TV, TV) ----------
// Strokes live in board units (DOODLE.W x DOODLE.H, 4:5 portrait). Ops: ['s', sid, colorIdx, widthIdx, x,y,x,y...] append, ['u'] undo, ['x'] clear.
export class StrokeBoard {
  constructor(canvas, opts = {}) { this.cv = canvas; this.c = canvas.getContext('2d'); this.strokes = []; this.k = 1; this.glow = opts.glow ?? 1; }
  size(w, h, dpr = 1) { const cv = this.cv; cv.width = Math.max(1, Math.round(w * dpr)); cv.height = Math.max(1, Math.round(h * dpr)); if (this.cssSize !== false) { cv.style.width = w + 'px'; cv.style.height = h + 'px'; } this.k = cv.width / DOODLE.W; this.redraw(); }
  reset() { this.strokes = []; this.redraw(); }
  apply(op) {
    if (!op) return;
    if (op[0] === 'x') { this.strokes = []; this.redraw(); return; }
    if (op[0] === 'u') { this.strokes.pop(); this.redraw(); return; }
    if (op[0] !== 's') return;
    let s = this.strokes[this.strokes.length - 1]; if (!s || s.sid !== op[1]) { s = { sid: op[1], ci: op[2], wi: op[3], p: [] }; this.strokes.push(s); }
    const from = s.p.length; for (let i = 4; i < op.length; i++) s.p.push(op[i]); this._seg(s, from);
  }
  _seg(s, from) {
    const c = this.c, k = this.k, p = s.p; if (p.length < 2) return;
    const col = DOODLE.colors[s.ci] || '#fff'; const er = col === 'erase';
    c.save(); c.globalCompositeOperation = er ? 'destination-out' : 'source-over';
    c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = (DOODLE.widths[s.wi] || 10) * k; c.strokeStyle = er ? '#000' : col;
    if (!er && this.glow) { c.shadowColor = col; c.shadowBlur = 10 * k * this.glow; }
    let i = Math.max(0, from - 2); c.beginPath(); c.moveTo(p[i] * k, p[i + 1] * k);
    if (p.length === 2) c.lineTo(p[0] * k + 0.01, p[1] * k);
    for (let j = i + 2; j < p.length; j += 2) c.lineTo(p[j] * k, p[j + 1] * k);
    c.stroke(); c.restore();
  }
  redraw() { this.c.clearRect(0, 0, this.cv.width, this.cv.height); for (const s of this.strokes) this._seg(s, 0); }
}
// Letter tiles for the secret word: '_' = hidden letter, letters shown (hints / reveal), spaces split words.
export function blanks(mask, cls = '') {
  if (!mask) return '';
  return '<div class="blanks ' + cls + '">' + mask.split(' ').map(w => '<span class="bw">' + Array.from(w).map(ch => ch === '_' ? '<i></i>' : /[a-z0-9]/i.test(ch) ? '<i class="on">' + ch.toUpperCase() + '</i>' : '<i class="sym">' + ch + '</i>').join('') + '</span>').join('') + '</div>';
}
export const letterCount = (mask) => (mask || '').replace(/[^_a-z0-9]/gi, '').length;

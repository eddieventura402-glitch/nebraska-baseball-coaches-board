// Art files for canvas games (assets/svg). art(name) returns the loaded image or null (callers fall back to code-drawn shapes).
// tinted(name, color, w, h): a WHITE-bodied sprite recolored to a player's color, cached per color and size.
const IMGS = {}; const TINT = new Map();
export function art(name) {
  if (typeof Image === 'undefined') return null;
  let r = IMGS[name]; if (!r) { r = IMGS[name] = { im: new Image(), ok: false }; r.im.onload = () => { r.ok = true; }; r.im.src = '/assets/svg/' + name + '.svg'; }
  return r.ok ? r.im : null;
}
export function tinted(name, color, w, h) {
  const im = art(name); if (!im) return null; w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const key = name + color + w + 'x' + h; let cv = TINT.get(key); if (cv) return cv; if (TINT.size > 200) TINT.clear();
  cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
  x.drawImage(im, 0, 0, w, h); x.globalCompositeOperation = 'multiply'; x.fillStyle = color; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0, w, h);
  TINT.set(key, cv); return cv;
}
// preload everything the canvas games use, so art is ready by the time a game starts
for (const n of ['hop-critter', 'hop-gate', 'hop-sky', 'paddle', 'rally-ball', 'striker', 'puck', 'rink']) art(n);

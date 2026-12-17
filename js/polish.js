// GAME NIGHT polish: haptic taps on phones (Android vibrate; iPhone uses the iOS 18 switch-tap haptic) and
// instant press feedback for buttons. Tiny, no dependencies, safe to load on every page.
// iOS 15 and older Safari: canvas roundRect arrived in iOS 16. Every game board uses it, so add it when missing.
(() => {
  const add = (P) => { if (!P || P.prototype.roundRect) return; P.prototype.roundRect = function (x, y, w, h, r = 0) {
    let rr = Array.isArray(r) ? r[0] ?? 0 : r; if (typeof rr === 'object') rr = rr.x ?? 0; rr = Math.max(0, Math.min(rr, Math.abs(w) / 2, Math.abs(h) / 2));
    this.moveTo(x + rr, y); this.lineTo(x + w - rr, y); this.quadraticCurveTo(x + w, y, x + w, y + rr); this.lineTo(x + w, y + h - rr); this.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    this.lineTo(x + rr, y + h); this.quadraticCurveTo(x, y + h, x, y + h - rr); this.lineTo(x, y + rr); this.quadraticCurveTo(x, y, x + rr, y); this.closePath(); return this; }; };
  if (typeof window !== 'undefined') { add(window.CanvasRenderingContext2D); add(window.Path2D); }
})();
(() => {
  const coarse = matchMedia('(pointer: coarse)').matches;
  // iOS Safari has no navigator.vibrate; tapping a hidden <input switch> gives a light system haptic (iOS 18+).
  if (!navigator.vibrate && /iP(hone|ad|od)/.test(navigator.userAgent)) {
    let lbl = null;
    const tick = () => { if (!lbl) { lbl = document.createElement('label'); lbl.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0;pointer-events:none'; lbl.innerHTML = '<input type="checkbox" switch>'; document.body.appendChild(lbl); } lbl.click(); };
    navigator.vibrate = (p) => { try { const n = Array.isArray(p) ? Math.ceil(p.length / 2) : 1; for (let i = 0; i < Math.min(n, 3); i++) setTimeout(tick, i * 90); } catch {} return true; };
  }
  const buzz = (ms) => { if (coarse) try { navigator.vibrate?.(ms); } catch {} };
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.('button,.btn,[data-act],a.btn'); if (!b || b.disabled) return;
    b.classList.add('pressed'); buzz(b.classList.contains('btn') ? 10 : 6);
    const up = () => { b.classList.remove('pressed'); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); };
    addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  }, { passive: true, capture: true });
})();

// Keep the screen awake on the host page and on players' phones: if the phone running the room auto-locks, the room drops.
// Screen Wake Lock API (Chrome, Edge, Safari 16.4+). The lock is released whenever the page is hidden, so take it again when
// the page comes back, and on any tap (Safari only grants it after the user has touched the page).
(() => {
  if (!/^\/(host|join)/.test(location.pathname) || !('wakeLock' in navigator)) return;
  let lock = null, asking = false;
  const take = async () => {
    if (lock || asking || document.visibilityState !== 'visible') return; asking = true;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch {} finally { asking = false; }
  };
  take();
  document.addEventListener('visibilitychange', take);
  addEventListener('pointerdown', take, { passive: true });
  window.__wakeLock = () => !!lock;
})();

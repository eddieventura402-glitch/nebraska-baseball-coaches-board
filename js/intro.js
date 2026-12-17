// GAME NIGHT opening: a short animated intro the first time a page is opened in a tab (home, TV host, join).
// Plays once per tab (sessionStorage), tap to skip, quick fade only for people who prefer reduced motion.
// Loaded as a normal (blocking) script in <head> so the page never flashes before the intro covers it.
(function () {
  try {
    var q = location.search;
    if (/[?&]nointro\b/.test(q) || sessionStorage.getItem('gn-intro-shown') || localStorage.getItem('gn-nointro')) return;
    sessionStorage.setItem('gn-intro-shown', '1');
  } catch (e) { return; }
  var html = document.documentElement; html.classList.add('gn-intro-on');
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var tiles = ['trivia', 'swarm', 'papertoss', 'balloon', 'quickdraw', 'rope', 'doodle', 'hop', 'rally', 'golf', 'hockey'];
  function build() {
    var el = document.createElement('div'); el.className = 'gnintro' + (calm ? ' calm' : ''); el.setAttribute('aria-hidden', 'true');
    var ring = '';
    for (var i = 0; i < tiles.length; i++) ring += '<img src="/assets/svg/tile-' + tiles[i] + '.svg" alt="" style="--i:' + i + ';--n:' + tiles.length + '">';
    el.innerHTML = '<div class="gi-rays"></div><div class="gi-glow"></div><div class="gi-ring"><div class="gi-spin">' + ring + '</div></div>'
      + '<div class="gi-logo"><span class="g">GAME</span><span class="n">NIGHT</span><i class="gi-shine"></i></div>'
      + '<div class="gi-tag">Party games for friends &amp; family</div><div class="gi-skip">Tap to skip</div>';
    document.body.appendChild(el);
    var done = false;
    function end() { if (done) return; done = true; el.classList.add('out'); html.classList.remove('gn-intro-on'); setTimeout(function () { el.remove(); }, 520); }
    el.addEventListener('pointerdown', end);
    setTimeout(end, calm ? 700 : 2600);
  }
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();

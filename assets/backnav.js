/* إدارة الرجوع: زرار رجوع الأندرويد يرجع للرئيسية من أي قسم، والقفل بس من الرئيسية */
(function () {
  var HOME = 'sec-home';
  var cur = null, pushed = false;
  function navs() { return [].slice.call(document.querySelectorAll('.nav-item')); }
  function secNow() { var e = document.querySelector('[id^="sec-"]'); return e ? e.id : null; }
  function overlayOpen() { return !!document.querySelector('.h2-open, .a2-open'); }
  function goHome() { var n = navs()[0]; if (n) n.click(); }

  cur = secNow();
  new MutationObserver(function () {
    var s = secNow();
    if (!s || s === cur) return;
    var prev = cur; cur = s;
    if (s !== HOME && !pushed) { try { history.pushState({ bsm: 'home' }, ''); pushed = true; } catch (e) {} }
    else if (s === HOME && pushed && prev !== HOME) { pushed = false; }
  }).observe(document.documentElement, { childList: true, subtree: true });

  window.addEventListener('popstate', function (e) {
    var s = e.state || {};
    if (overlayOpen()) { return; }
    setTimeout(function () {
      if (overlayOpen()) { pushed = false; return; }
      var now = secNow();
      if (now && now !== HOME) { pushed = false; goHome(); return; }
      pushed = false;
    }, 80);
  });
})();

/* إدارة الرجوع: زرار رجوع الأندرويد بيرجع خطوة واحدة جوه التطبيق، والقفل بس من الرئيسية */
(function () {
  var HOME = 'sec-home';
  var lastPop = 0;

  function secId() { var e = document.querySelector('[id^="sec-"]'); return e ? e.id : null; }
  function navs() { return [].slice.call(document.querySelectorAll('.nav-item')); }
  function overlayOpen() { return !!document.querySelector('.h2-open, .a2-open'); }
  function goHome() { var n = navs()[0]; if (n) n.click(); }
  function ours() { try { return !!(history.state && history.state.bsm === 'lvl'); } catch (e) { return false; } }

  /* أعلى لوحة بتملا الشاشة (مودال/شيت) */
  function bigPanel() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var els = document.querySelectorAll('[class*="fixed"],[style*="fixed"]');
    var best = null, bz = -1;
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.id === 'root' || e.classList.contains('bottom-nav')) continue;
      var cs = window.getComputedStyle(e);
      if (cs.position !== 'fixed') continue;
      var z = parseFloat(cs.zIndex);
      if (!(z >= 50)) continue;
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
      var r = e.getBoundingClientRect();
      if (r.width < vw * 0.6 || r.height < vh * 0.4) continue;
      if (r.bottom <= 0 || r.top >= vh) continue;
      if (z > bz) { bz = z; best = e; }
    }
    return best;
  }

  function closePanel(p) {
    if (!p) return false;
    var re = /(إغلاق|إلغاء|رجوع|عودة|close|cancel|×|✕|✖)/;
    var b = p.querySelectorAll('button,a,[role="button"],[aria-label]');
    for (var i = 0; i < b.length; i++) {
      var t = ((b[i].innerText || '') + ' ' + (b[i].getAttribute('aria-label') || '')).replace(/\s+/g, ' ').trim();
      if (re.test(t)) { try { b[i].click(); return true; } catch (e) {} }
    }
    return false;
  }

  function push() { try { history.pushState({ bsm: 'lvl' }, ''); } catch (e) {} }
  function pop() { lastPop = Date.now(); try { history.back(); } catch (e) {} }

  var wasOv = false;
  function check() {
    var s = secId();
    if (overlayOpen()) { wasOv = true; return; }   /* الأذكار/الأحاديث بيديروا الـhistory بنفسهم */
    if (wasOv) {
      wasOv = false;
      /* قسم الأذكار/الأحاديث: محتواه هو الأوفرلاي نفسه، فقفله = خروج من القسم */
      if (s === 'sec-adhkar' || s === 'sec-hadith') { goHome(); return; }
    }
    if (s && s !== HOME) { if (!ours()) push(); return; }
    if (bigPanel()) { if (!ours()) push(); return; }
    if (ours()) pop();
  }

  var t = null;
  new MutationObserver(function () {
    if (t) return;
    t = setTimeout(function () { t = null; check(); }, 120);
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

  window.addEventListener('popstate', function () {
    if (Date.now() - lastPop < 400) return;
    if (overlayOpen()) return;               /* الأوفرلاي بيتقفل لوحده */
    setTimeout(function () {
      if (overlayOpen()) return;
      var p = bigPanel();
      if (p && closePanel(p)) { setTimeout(check, 60); return; }
      var s = secId();
      if (s && s !== HOME) { goHome(); return; }
      setTimeout(check, 60);
    }, 90);
  });

  check();
})();

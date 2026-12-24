/* تسجيل الـSW + تحديث مضمون: أي فتح جديد بيجيب آخر نسخة، وإعادة تحميل مرة واحدة بس */
(function () {
  var BUILD = window.BSM_BUILD || '';
  if ('serviceWorker' in navigator) {
    var hadController = !!navigator.serviceWorker.controller;
    var reloading = false;

    function audioPlaying() {
      var nodes = document.querySelectorAll('audio,video');
      for (var i = 0; i < nodes.length; i++) {
        if (!nodes[i].paused && !nodes[i].ended) return true;
      }
      return false;
    }
    function reloadNow() {
      if (reloading) return;
      reloading = true;
      try { sessionStorage.setItem('bsm-reloaded', String(Date.now())); } catch (e) {}
      location.reload();
    }
    function tryReload() {
      if (reloading) return;
      if (audioPlaying()) { setTimeout(tryReload, 4000); return; }
      reloadNow();
    }

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) return;
      tryReload();
    });

    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(function (reg) {
      function check() { try { reg.update(); } catch (e) {} }
      check();
      setInterval(check, 600000);
      reg.addEventListener('updatefound', function () {
        var w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', function () {
          if (w.state === 'installed' && navigator.serviceWorker.controller) {
            try { w.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {}
          }
        });
      });
    }).catch(function () {});

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden' && navigator.serviceWorker.controller && hadController) tryReload();
    });

    window.addEventListener('load', function () {
      setTimeout(function () {
        var last = 0;
        try { last = +(sessionStorage.getItem('bsm-reloaded') || 0); } catch (e) {}
        if (last && Date.now() - last < 60000) return;
        fetch('/build.json?_=' + Date.now(), { cache: 'no-store' })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            if (!j || !j.build || !BUILD || j.build === BUILD) return;
            var p = (window.caches && caches.keys) ? caches.keys().then(function (keys) {
              return Promise.all(keys.map(function (k) { return caches.delete(k); }));
            }) : Promise.resolve();
            p.catch(function () {}).then(reloadNow);
          }).catch(function () {});
      }, 1200);
    });
  }
})();

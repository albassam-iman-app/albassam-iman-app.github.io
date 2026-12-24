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
  function reloadWhenSafe() {
    if (reloading) return;
    if (document.visibilityState !== 'hidden') return;
    if (audioPlaying()) return;
    reloading = true;
    location.reload();
  }
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!hadController) return;
    document.addEventListener('visibilitychange', reloadWhenSafe);
    reloadWhenSafe();
    setInterval(reloadWhenSafe, 15000);
  });
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(function (reg) {
      function check() { try { reg.update(); } catch (e) {} }
      check();
      setInterval(check, 1800000);
    }).catch(function () {});
  });
}

/* بانر تحديث الأندرويد — يظهر جوه النسخ القديمة من التطبيق (اللي مفيهاش mediaPlayRecitation) */
(function () {
  if (window.__bsmUpd) return;
  window.__bsmUpd = 1;

  var KEY = 'bsm_upd_dismiss';
  var A = window.AlbassamApp;
  /* في المتصفح مفيش تطبيق أندرويد → مفيش بانر */
  if (!A || typeof A.mediaPlay !== 'function') return;
  /* النسخة الجديدة (فيها الدالة دي) → مفيش بانر */
  if (typeof A.mediaPlayRecitation === 'function') return;

  function dismissed(v) {
    try {
      if (v === undefined) return localStorage.getItem(KEY) === v;
      localStorage.setItem(KEY, v);
    } catch (e) {}
  }
  function seen(v) {
    try { return localStorage.getItem('bsm_upd_seen') === v; } catch (e) { return false; }
  }
  function markSeen(v) {
    try { localStorage.setItem('bsm_upd_seen', v); } catch (e) {}
  }

  function build(info) {
    if (document.getElementById('bsm-upd-bar')) return;
    var bar = document.createElement('div');
    bar.id = 'bsm-upd-bar';
    bar.setAttribute('role', 'button');
    bar.innerHTML =
      '<span class="bsm-upd-txt">تحديث جديد ' + (info.versionName || '') + ' — نزّل</span>' +
      '<button class="bsm-upd-x" aria-label="إخفاء">✕</button>';
    var css = document.createElement('style');
    css.textContent =
      '#bsm-upd-bar{position:fixed;left:0;right:0;bottom:0;z-index:9000;display:flex;align-items:center;gap:10px;' +
      'padding:12px 14px;background:#0d5c4a;color:#fff;font-family:Tajawal,system-ui,sans-serif;' +
      'box-shadow:0 -6px 18px rgba(0,0,0,.18);padding-bottom:calc(12px + env(safe-area-inset-bottom))}' +
      '#bsm-upd-bar .bsm-upd-txt{flex:1;font-size:15px;font-weight:700;cursor:pointer}' +
      '#bsm-upd-bar .bsm-upd-x{width:30px;height:30px;border-radius:50%;border:0;background:#ffffff26;color:#fff;font-size:14px;cursor:pointer}';
    document.head.appendChild(css);
    document.body.appendChild(bar);
    bar.querySelector('.bsm-upd-txt').addEventListener('click', function () {
      markSeen(info.versionName || '');
      try {
        var a = document.createElement('a');
        a.href = info.apkUrl; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); a.remove();
      } catch (e) { try { location.href = info.apkUrl; } catch (e2) {} }
    });
    bar.querySelector('.bsm-upd-x').addEventListener('click', function (e) {
      e.stopPropagation();
      dismissed(info.versionName || '');
      bar.remove();
    });
  }

  function check() {
    var url = '/app-version.json?_=' + Date.now();
    fetch(url, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.versionName || !j.apkUrl) return;
        if (dismissed() === j.versionName) return;
        if (seen(j.versionName)) return;
        if (!document.body) { setTimeout(function () { build(j); }, 800); return; }
        build(j);
      })
      .catch(function () {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(check, 2500); });
  else setTimeout(check, 2500);
})();

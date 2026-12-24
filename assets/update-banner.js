/* شريط تحديث الأندرويد — يظهر جوه النسخ القديمة من التطبيق (اللي مفيهاش mediaPlayRecitation) */
(function () {
  if (window.__bsmUpd) return;
  window.__bsmUpd = 1;

  var KEY = 'bsm_upd_dismiss';
  /* وضع معاينة في المتصفح العادي: ?updtest=1 — بيعرض نفس الشريط بالظبط، ومش بيحفظ أي حاجة */
  var TEST = /[?&]updtest=1(&|=|$)/.test(location.search);
  var A = window.AlbassamApp;
  if (!TEST) {
    /* في المتصفح مفيش تطبيق أندرويد → مفيش شريط */
    if (!A || typeof A.mediaPlay !== 'function') return;
    /* النسخة الجديدة (فيها الدالة دي) → مفيش شريط */
    if (typeof A.mediaPlayRecitation === 'function') return;
  }

  function dismissed(v) {
    if (TEST) return false;
    try { return localStorage.getItem(KEY) === v; } catch (e) { return false; }
  }
  function dismiss(v) {
    if (TEST) return;
    try { localStorage.setItem(KEY, v); } catch (e) {}
  }

  var CSS =
    '#bsm-upd{position:fixed;left:0;right:0;bottom:0;z-index:9000;padding:14px 16px calc(14px + env(safe-area-inset-bottom));' +
    'background:#fff;border-top:1px solid rgba(13,92,74,.14);box-shadow:0 -10px 28px rgba(0,0,0,.16);' +
    'font-family:Tajawal,system-ui,-apple-system,sans-serif;direction:rtl}' +
    '[data-theme=dark] #bsm-upd{background:#12211d;border-top-color:rgba(201,169,97,.28)}' +
    '#bsm-upd .bsm-upd-top{display:flex;align-items:center;gap:11px}' +
    '#bsm-upd .bsm-upd-ico{width:38px;height:38px;border-radius:50%;background:rgba(13,92,74,.10);color:#0d5c4a;' +
    'display:flex;align-items:center;justify-content:center;flex:0 0 auto}' +
    '[data-theme=dark] #bsm-upd .bsm-upd-ico{background:rgba(201,169,97,.16);color:#c9a961}' +
    '#bsm-upd .bsm-upd-ico svg{width:20px;height:20px}' +
    '#bsm-upd .bsm-upd-t{flex:1;min-width:0;font-size:15.5px;font-weight:700;color:#12332c;line-height:1.2}' +
    '[data-theme=dark] #bsm-upd .bsm-upd-t{color:#eef4f1}' +
    '#bsm-upd .bsm-upd-x{width:28px;height:28px;border-radius:50%;border:0;background:rgba(0,0,0,.06);color:#5d6f69;' +
    'font-size:12px;cursor:pointer;flex:0 0 auto;line-height:1}' +
    '[data-theme=dark] #bsm-upd .bsm-upd-x{background:rgba(255,255,255,.08);color:#9fb3ac}' +
    '#bsm-upd .bsm-upd-s{font-size:13px;color:#5d6f69;margin:7px 2px 12px;line-height:1.45}' +
    '[data-theme=dark] #bsm-upd .bsm-upd-s{color:#9fb3ac}' +
    '#bsm-upd .bsm-upd-btn{width:100%;border:0;border-radius:14px;background:#0d5c4a;color:#fff;font-weight:700;' +
    'font-size:15px;padding:12px 16px;cursor:pointer;font-family:inherit}' +
    '[data-theme=dark] #bsm-upd .bsm-upd-btn{background:#c9a961;color:#12211d}';

  var ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/></svg>';

  function build(info) {
    if (document.getElementById('bsm-upd')) return;
    if (!document.getElementById('bsm-upd-css')) {
      var st = document.createElement('style');
      st.id = 'bsm-upd-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    var bar = document.createElement('div');
    bar.id = 'bsm-upd';
    bar.innerHTML =
      '<div class="bsm-upd-top">' +
        '<span class="bsm-upd-ico">' + ICO + '</span>' +
        '<div class="bsm-upd-t">فيه نسخة جديدة من التطبيق</div>' +
        '<button class="bsm-upd-x" type="button" aria-label="إخفاء">✕</button>' +
      '</div>' +
      '<div class="bsm-upd-s">الإصدار ' + (info.versionName || '') + ' — نزّلها عشان تكمّل معاك</div>' +
      '<button class="bsm-upd-btn" type="button">تحديث الآن</button>';
    document.body.appendChild(bar);

    function go() {
      dismiss(info.versionName || '');
      try {
        var a = document.createElement('a');
        a.href = info.apkUrl; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); a.remove();
      } catch (e) { try { location.href = info.apkUrl; } catch (e2) {} }
    }
    bar.querySelector('.bsm-upd-btn').addEventListener('click', go);
    bar.querySelector('.bsm-upd-x').addEventListener('click', function (e) {
      e.stopPropagation();
      dismiss(info.versionName || '');
      bar.remove();
    });
  }

  function check() {
    fetch('/app-version.json?_=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.versionName || !j.apkUrl) return;
        if (dismissed(j.versionName)) return;
        build(j);
      })
      .catch(function () {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(check, 2200); });
  else setTimeout(check, 2200);
})();

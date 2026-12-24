/* تنبيه هادي لما الإشعارات تبقى مقفولة — بيظهر مرة في الجلسة، ومش بيغطي حاجة مهمة.
   الزر بيفعّل الإشعارات جوه التطبيق + يطلب إذن أندرويد + يبعت إشعار تجربة حقيقي. */
(function () {
  'use strict';
  var KEY = 'bassam_state_v2';
  var HIDE_KEY = 'bsm_notif_banner_hidden';
  var shown = false;

  function settings() {
    try { return (JSON.parse(localStorage.getItem(KEY) || 'null') || {}).settings || {}; } catch (e) { return {}; }
  }
  function saveNotif() {
    try {
      var st = JSON.parse(localStorage.getItem(KEY) || 'null') || {};
      st.settings = st.settings || {};
      st.settings.notif = true;
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch (e) {}
  }
  function perm() {
    try { return (typeof Notification !== 'undefined' && Notification.permission) || 'denied'; } catch (e) { return 'denied'; }
  }
  function isOff() {
    try { if (sessionStorage.getItem(HIDE_KEY)) return false; } catch (e) {}
    return !settings().notif || perm() !== 'granted';
  }

  function css(el, o) { for (var k in o) el.style[k] = o[k]; }

  function build() {
    var card = document.createElement('div');
    card.id = 'bsm-notif-card';
    css(card, {
      position: 'fixed', left: '12px', right: '12px', bottom: '80px', zIndex: '40',
      background: '#fff', border: '1px solid rgba(201,169,97,.55)', borderRadius: '16px',
      boxShadow: '0 6px 22px rgba(0,0,0,.14)', padding: '12px 14px', direction: 'rtl',
      fontFamily: 'Tajawal, system-ui, sans-serif', color: '#123'
    });
    card.innerHTML =
      '<div style="display:flex;gap:10px;align-items:flex-start">' +
        '<div style="font-size:20px;line-height:1">🔔</div>' +
        '<div style="flex:1">' +
          '<div style="font-weight:700;font-size:14px;color:#0d5c4a;margin-bottom:2px">الإشعارات مقفولة</div>' +
          '<div style="font-size:12.5px;line-height:1.5;color:#555">فعّل الإشعارات عشان يوصلك الأذان في ميعاده والأذكار</div>' +
        '</div>' +
        '<button id="bsm-notif-x" aria-label="إغلاق" style="background:none;border:0;font-size:18px;color:#999;cursor:pointer;padding:0 2px">×</button>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
        '<button id="bsm-notif-on" style="flex:1;background:#0d5c4a;color:#fff;border:0;border-radius:999px;padding:9px 14px;font:700 13px Tajawal,sans-serif;cursor:pointer">فعّل الإشعارات</button>' +
        '<button id="bsm-notif-later" style="background:#f5f1e8;color:#0d5c4a;border:0;border-radius:999px;padding:9px 14px;font:600 13px Tajawal,sans-serif;cursor:pointer">لاحقًا</button>' +
      '</div>';
    document.body.appendChild(card);

    card.querySelector('#bsm-notif-x').onclick = hide;
    card.querySelector('#bsm-notif-later').onclick = hide;
    card.querySelector('#bsm-notif-on').onclick = enable;
    place(card);
    setInterval(function () { place(card); }, 3000);
  }

  function place(card) {
    var mini = document.querySelector('#bsm-player-mini, .bp-mini, .bfp-mini');
    var nav = document.querySelector('.bottom-nav');
    var bottom = (nav ? Math.round(nav.getBoundingClientRect().height) : 62) + 16;
    if (mini && mini.offsetHeight) bottom += mini.offsetHeight + 8;
    card.style.bottom = bottom + 'px';
  }

  function hide() {
    var c = document.getElementById('bsm-notif-card');
    if (c) c.remove();
    try { sessionStorage.setItem(HIDE_KEY, '1'); } catch (e) {}
  }

  function enable() {
    saveNotif();
    try {
      if (typeof Notification !== 'undefined' && Notification.requestPermission) Notification.requestPermission();
    } catch (e) {}
    var ok = false;
    try {
      if (window.AlbassamApp && window.AlbassamApp.showNotification) {
        window.AlbassamApp.showNotification('الإشعارات شغالة ✅', 'هنبعتلك الأذان والتذكيرات في ميعادها', 'albassam-test');
        ok = true;
      }
    } catch (e) {}
    var c = document.getElementById('bsm-notif-card');
    if (c) {
      c.innerHTML = '<div style="font-weight:700;font-size:14px;color:#0d5c4a">تم تفعيل الإشعارات ✅</div>' +
        '<div style="font-size:12.5px;color:#555;margin-top:4px">' +
        (ok ? 'المفروض يوصلك إشعار تجربة دلوقتي. لو ماجاش، افتح إعدادات أندرويد → التطبيقات → البسّام → الإشعارات.' : 'دلوقتي افتح إعدادات أندرويد → التطبيقات → البسّام → الإشعارات واسمح بها.') +
        '</div>';
    }
    try { sessionStorage.setItem(HIDE_KEY, '1'); } catch (e) {}
    setTimeout(function () { try { location.reload(); } catch (e) {} }, 2200);
  }

  /* زرار «جرّب إشعار» — بيشتغل دايماً، مش مشروط بمفتاح الإشعارات */
  function testChip() {
    if (document.getElementById('bsm-notif-test')) return;
    var btn = document.createElement('button');
    btn.id = 'bsm-notif-test';
    btn.type = 'button';
    css(btn, {
      position: 'fixed', insetInlineStart: '12px', bottom: '84px', zIndex: '39',
      background: 'rgba(13,92,74,.92)', color: '#fff', border: '0', borderRadius: '999px',
      padding: '8px 14px', font: '600 12px Tajawal, system-ui, sans-serif',
      boxShadow: '0 4px 14px rgba(0,0,0,.18)', cursor: 'pointer', direction: 'rtl'
    });
    btn.textContent = '🔔 جرّب إشعار';
    btn.onclick = function () {
      var sent = false;
      try {
        if (window.AlbassamApp && window.AlbassamApp.showNotification) {
          window.AlbassamApp.showNotification('إشعار تجريبي من البسّام', 'لو وصلت الإشعار دي، القناة والإذن سليمين', 'albassam-test');
          sent = true;
        }
      } catch (e) {}
      btn.textContent = sent ? 'اتبعت ✓ لو ماجاش يبقى الإذن/القناة' : 'مفيش جسر إشعارات';
      setTimeout(function () { btn.textContent = '🔔 جرّب إشعار'; }, 6000);
    };
    document.body.appendChild(btn);
  }

  function tick() {
    if (shown) return;
    if (!isOff()) return;
    if (!document.body || !document.querySelector('#root')) return;
    shown = true;
    build();
  }

  function startChip() {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (tries > 40) { clearInterval(t); return; }
      if (document.body && document.getElementById('root')) { clearInterval(t); testChip(); }
    }, 700);
  }

  function start() {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (tries > 40 || document.getElementById('bsm-notif-card')) { clearInterval(t); return; }
      tick();
    }, 700);
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') { setTimeout(start, 1200); setTimeout(startChip, 1600); }
  else window.addEventListener('load', function () { setTimeout(start, 1200); setTimeout(startChip, 1600); });
})();

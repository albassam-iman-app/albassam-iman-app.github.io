/* تنبيه هادي لما الإشعارات تبقى مقفولة — بيظهر مرة في الجلسة، ومش بيغطي حاجة مهمة.
   الزر بيفعّل الإشعارات جوه التطبيق + يطلب إذن أندرويد + يبعت إشعار تجربة حقيقي. */
(function () {
  'use strict';
  var KEY = 'bassam_state_v2';
  var HIDE_KEY = 'bsm_notif_banner_hidden';
  var SEEN_KEY = 'bsm_notif_banner_seen';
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
  /* جوه التطبيق: لو مفتاح الإشعارات مش متسجل خالص، نعتبره مفعّل
     عشان PRAYER_JS يبعت on=true والتطبيق يبرمج التذكيرات بدل ما يمسحها */
  function ensureDefaultOn() {
    try {
      if (!(window.AlbassamApp && window.AlbassamApp.showNotification)) return;
      var st = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!st) { st = {}; }
      st.settings = st.settings || {};
      if (typeof st.settings.notif === 'undefined') {
        st.settings.notif = true;
        localStorage.setItem(KEY, JSON.stringify(st));
      }
    } catch (e) {}
  }
  ensureDefaultOn();

  function isNativeApp() {
    try { return !!(window.AlbassamApp && window.AlbassamApp.showNotification); } catch (e) { return false; }
  }
  function browserPermission() {
    try { return (typeof Notification !== 'undefined' && Notification.permission) || 'denied'; } catch (e) { return 'denied'; }
  }
  function nativeNotificationState() {
    try {
      if (!isNativeApp() || typeof window.AlbassamApp.notifDiag !== 'function') return null;
      var state = window.AlbassamApp.notifDiag();
      if (typeof state === 'string') state = JSON.parse(state || 'null');
      return state && typeof state === 'object' ? state : null;
    } catch (e) { return null; }
  }
  function notificationsEnabled() {
    if (!settings().notif) return false;
    if (isNativeApp()) {
      var state = nativeNotificationState();
      if (!state) return false;
      return state.enabled === true && state.permission !== 'denied' && state.permission !== 'error' && Number(state.channelImportance) > 0;
    }
    return browserPermission() === 'granted';
  }
  function offBannerSeen() {
    try { if (localStorage.getItem(SEEN_KEY)) return true; } catch (e) {}
    try { if (sessionStorage.getItem(HIDE_KEY)) return true; } catch (e) {}
    return false;
  }
  function rememberOffBannerSeen() {
    try { localStorage.setItem(SEEN_KEY, '1'); return; } catch (e) {}
    try { sessionStorage.setItem(HIDE_KEY, '1'); } catch (e) {}
  }
  function prayerStatus() {
    try { if (window.AlbassamApp && window.AlbassamApp.prayerStatus) return JSON.parse(window.AlbassamApp.prayerStatus() || 'null'); } catch (e) {}
    return null;
  }
  function toast(msg) {
    var t = document.createElement('div');
    t.id = 'bsm-sched-toast';
    css(t, { position: 'fixed', insetInlineStart: '12px', insetInlineEnd: '12px', bottom: '80px', zIndex: '41',
      background: 'rgba(13,92,74,.95)', color: '#fff', borderRadius: '14px', padding: '10px 14px',
      font: '600 12.5px Tajawal, system-ui, sans-serif', direction: 'rtl', textAlign: 'center',
      boxShadow: '0 6px 18px rgba(0,0,0,.18)' });
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.remove(); }, 9000);
  }
  function isOff() {
    if (offBannerSeen()) return false;
    if (notificationsEnabled()) {
      rememberOffBannerSeen();
      return false;
    }
    return true;
  }

  function css(el, o) { for (var k in o) el.style[k] = o[k]; }

  function build() {
    rememberOffBannerSeen();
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

    card.querySelector('#bsm-notif-x').onclick = hideOff;
    card.querySelector('#bsm-notif-later').onclick = hideOff;
    card.querySelector('#bsm-notif-on').onclick = openSystem;
    place(card);
    setInterval(function () { place(card); }, 3000);
  }

  function buildBroken(st) {
    var card = document.createElement('div');
    card.id = 'bsm-notif-card';
    css(card, { position: 'fixed', left: '12px', right: '12px', bottom: '80px', zIndex: '40',
      background: '#fff', border: '1px solid rgba(201,169,97,.55)', borderRadius: '16px',
      boxShadow: '0 6px 22px rgba(0,0,0,.14)', padding: '12px 14px', direction: 'rtl',
      fontFamily: 'Tajawal, system-ui, sans-serif', color: '#123' });
    card.innerHTML =
      '<div style="display:flex;gap:10px;align-items:flex-start">' +
        '<div style="font-size:20px;line-height:1">⏰</div>' +
        '<div style="flex:1">' +
          '<div style="font-weight:700;font-size:14px;color:#0d5c4a;margin-bottom:2px">التذكيرات مش متبرمجة</div>' +
          '<div style="font-size:12.5px;line-height:1.5;color:#555">مواقيت الصلاة مش محمّلة' + (st.why ? ' (' + st.why + ')' : '') + '، فالأذان مش هيوصل. بنحاول تلقائيًا كل دقيقتين.</div>' +
        '</div>' +
        '<button id="bsm-notif-x" aria-label="إغلاق" style="background:none;border:0;font-size:18px;color:#999;cursor:pointer;padding:0 2px">×</button>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
        '<button id="bsm-sched-retry" style="flex:1;background:#0d5c4a;color:#fff;border:0;border-radius:999px;padding:9px 14px;font:700 13px Tajawal,sans-serif;cursor:pointer">أعد المحاولة الآن</button>' +
      '</div>';
    document.body.appendChild(card);
    card.querySelector('#bsm-notif-x').onclick = hide;
    card.querySelector('#bsm-sched-retry').onclick = function () {
      try { if (window.AlbassamApp && window.AlbassamApp.retryPrayer) window.AlbassamApp.retryPrayer(); } catch (e) {}
      card.remove();
      toast('بنعيد تحميل المواقيت…');
      setTimeout(function () { location.reload(); }, 6000);
    };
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

  function hideOff() {
    var c = document.getElementById('bsm-notif-card');
    if (c) c.remove();
    rememberOffBannerSeen();
  }

  function openSystem() {
    saveNotif();                                  /* المفتاح جوه التطبيق كمان */
    if (isNativeApp()) {
      var opened = false;
      try {
        if (window.AlbassamApp.openNotificationSettings) { window.AlbassamApp.openNotificationSettings(); opened = true; }
      } catch (e) {}
      var nativeCard = document.getElementById('bsm-notif-card');
      if (nativeCard) {
        nativeCard.innerHTML = '<div style="font-weight:700;font-size:14px;color:#0d5c4a">فعّل الإشعارات من الإعدادات</div>' +
          '<div style="font-size:12.5px;color:#555;margin-top:4px">' + (opened ? 'فتحنا إعدادات إشعارات البسّام — فعّل «السماح بالإشعارات» وارجع للتطبيق.' : 'افتح إعدادات أندرويد → التطبيقات → البسّام → الإشعارات.') + '</div>';
      }
      document.addEventListener('visibilitychange', recheck);
      window.addEventListener('focus', recheck);
      return;
    }
    if (browserPermission() === 'denied') {
      showBlocked();
      return;
    }
    try {
      if (typeof Notification !== 'undefined' && Notification.requestPermission) {
        Notification.requestPermission().then(function (r) { if (r === 'granted') { recheck(); } else { showBlocked(); } }).catch(function () { showBlocked(); });
      } else {
        showBlocked();
      }
    } catch (e) { showBlocked(); }
  }

  function showBlocked() {
    var c = document.getElementById('bsm-notif-card');
    if (!c) return;
    c.innerHTML = '<div style="display:flex;gap:10px;align-items:flex-start">' +
        '<div style="font-size:20px;line-height:1">🔕</div>' +
        '<div style="flex:1"><div style="font-weight:700;font-size:14px;color:#0d5c4a;margin-bottom:2px">الإشعارات محظورة في المتصفح</div>' +
        '<div style="font-size:12.5px;line-height:1.5;color:#555">افتح إعدادات الموقع من أيقونة القفل جنب العنوان → الإشعارات → «السماح»، وبعدها أعد تحميل الصفحة.</div></div>' +
        '<button id="bsm-notif-x" aria-label="إغلاق" style="background:none;border:0;font-size:18px;color:#999;cursor:pointer;padding:0 2px">×</button></div>';
    c.querySelector('#bsm-notif-x').onclick = hideOff;
  }

  function recheck() {
    if (document.visibilityState === 'hidden') return;
    setTimeout(function () {
      if (notificationsEnabled()) {
        var c = document.getElementById('bsm-notif-card');
        if (c) c.innerHTML = '<div style="font-weight:700;font-size:14px;color:#0d5c4a">تم تفعيل الإشعارات ✅</div><div style="font-size:12.5px;color:#555;margin-top:4px">الأذان والتذكيرات هيوصلوا في ميعادهم.</div>';
        rememberOffBannerSeen();
        setTimeout(function () { try { location.reload(); } catch (e) {} }, 2000);
      }
    }, 800);
  }

  function enable() {
    saveNotif();
    if (!isNativeApp()) {
      try {
        if (typeof Notification !== 'undefined' && Notification.requestPermission) Notification.requestPermission();
      } catch (e) {}
    }
    var ok = false;
    try {
      if (isNativeApp()) {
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
    if (notificationsEnabled()) rememberOffBannerSeen();
    setTimeout(function () { try { location.reload(); } catch (e) {} }, 2200);
  }

  function tick() {
    if (shown) return;
    if (!isOff()) {
      var st = prayerStatus();
      if (st && st.armed === 0) { shown = true; buildBroken(st); }
      else if (st && st.armed > 0 && !sessionStorage.getItem('bsm_sched_ok')) {
        try { sessionStorage.setItem('bsm_sched_ok', '1'); } catch (e) {}
        shown = true;
        toast('✅ التذكيرات متبرمجة — أول واحدة: ' + (st.first || '—'));
      }
      return;
    }
    if (!document.body || !document.querySelector('#root')) return;
    shown = true;
    build();
  }

  function start() {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (tries > 40 || document.getElementById('bsm-notif-card')) { clearInterval(t); return; }
      tick();
    }, 700);
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') { setTimeout(start, 1200); }
  else window.addEventListener('load', function () { setTimeout(start, 1200); });
})();

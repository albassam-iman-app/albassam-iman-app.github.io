/* إشعارات من السيرفر (Web Push) حتى والتطبيق مقفول. من غير أي واجهة: بتتبع زر الإشعارات الأساسي في الإعدادات. */
(function () {
  'use strict';
  var API = 'https://albassam-push.albassam-iman.workers.dev';
  var VAPID = 'BHKnsBHsqASitlieCZ93T2hRWsJ_eA1gxH0nYY9ON0sTfEGTossTYHDdeRmRAgD_Ve42ijIdsceVBjJq8DKKhU4';
  var APP_KEY = 'bassam_state_v2', STATE_KEY = 'bassam_push_v1', LOC_KEY = 'bassam_prayer_location_v3';
  var DEFAULT_LOC = { latitude: 30.0444, longitude: 31.2357, locationName: 'القاهرة، مصر' };
  var busy = false;

  function appSettings() { try { return (JSON.parse(localStorage.getItem(APP_KEY) || 'null') || {}).settings || {}; } catch (e) { return {}; } }
  function load() { try { return JSON.parse(localStorage.getItem(STATE_KEY) || 'null') || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch (e) {} }
  function loc() {
    try {
      var l = JSON.parse(localStorage.getItem(LOC_KEY) || 'null');
      if (l && typeof l.latitude === 'number' && typeof l.longitude === 'number') return l;
    } catch (e) {}
    return DEFAULT_LOC;
  }
  function tz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo'; } catch (e) { return 'Africa/Cairo'; } }
  function b64uToU8(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var r = atob(s), o = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o;
  }
  /* جوه تطبيق أندرويد: ممنوع أي إشعار ويب من المتصفح — التذكيرات كلها إشعارات أصلية من التطبيق */
  function inApp() {
    try { return !!(window.AlbassamApp && window.AlbassamApp.showNotification); } catch (e) { return false; }
  }
  function dropWebPush() {
    try {
      navigator.serviceWorker.ready.then(function (reg) {
        return reg.pushManager.getSubscription();
      }).then(function (sub) {
        if (!sub) return null;
        var ep = sub.endpoint;
        return post('/unsubscribe', { endpoint: ep }).then(function () { return sub.unsubscribe(); });
      }).catch(function () {});
      save({ on: false });
    } catch (e) {}
  }

  /* الإشعارات الأصلية بقت متبرمجة فعلًا؟ (1.6.2+: prayerStatus.armed)
     لو لسه مش متبرمجة، منسيبش المستخدم من غير إشعارات — بنسيب إشعارات المتصفح شغالة كخطة احتياطية. */
  function nativeArmed() {
    try {
      if (!window.AlbassamApp || !window.AlbassamApp.prayerStatus) return -1;
      var j = JSON.parse(window.AlbassamApp.prayerStatus() || 'null');
      return (j && typeof j.armed === 'number') ? j.armed : -1;
    } catch (e) { return -1; }
  }

  function supported() {
    if (inApp() && nativeArmed() > 0) return false;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    var sa = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    if (ios && !sa) return false;
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }
  function prefs(s) {
    return { prayer: true, afterPrayer: true, morning: true, evening: true, sleep: true, wird: false, salawat: !!s.periodic };
  }
  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }); });
  }
  function getSub(create) {
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        if (sub || !create) return sub;
        return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToU8(VAPID) });
      });
    });
  }

  function tick() {
    if (busy || !supported()) return;
    var s = appSettings(), st = load();
    var want = !!s.notif && Notification.permission === 'granted';
    if (want) {
      var l = loc(), p = prefs(s);
      var sig = [l.latitude, l.longitude, JSON.stringify(p)].join('|');
      if (st.on && st.sig === sig && st.ts && Date.now() - st.ts < 14 * 24 * 3600 * 1000) return;
      busy = true;
      getSub(true).then(function (sub) {
        return post('/subscribe', { subscription: sub.toJSON(), lat: l.latitude, lon: l.longitude, name: l.locationName, tz: tz(), prefs: p }).then(function (r) {
          if (r && r.ok) save({ on: true, sig: sig, ts: Date.now() });
        });
      }).catch(function () {}).then(function () { busy = false; });
    } else if (st.on) {
      busy = true;
      getSub(false).then(function (sub) {
        if (!sub) return null;
        var ep = sub.endpoint;
        return post('/unsubscribe', { endpoint: ep }).then(function () { return sub.unsubscribe(); });
      }).catch(function () {}).then(function () { save({ on: false }); busy = false; });
    }
  }

  if (inApp() && nativeArmed() > 0) dropWebPush();
  setInterval(tick, 4000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  window.addEventListener('load', function () { setTimeout(tick, 2500); });
})();

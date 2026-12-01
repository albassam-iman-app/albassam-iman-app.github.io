/* إشعارات من سيرفر (Web Push) حتى والتطبيق مقفول. ملف مستقل: بيضيف كارت في الإعدادات ومبيغيّرش أي حاجة تانية. */
(function () {
  'use strict';
  var API = 'https://albassam-push.albassam-iman.workers.dev';
  var VAPID = 'BHKnsBHsqASitlieCZ93T2hRWsJ_eA1gxH0nYY9ON0sTfEGTossTYHDdeRmRAgD_Ve42ijIdsceVBjJq8DKKhU4';
  var STATE_KEY = 'bassam_push_v1', LOC_KEY = 'bassam_prayer_location_v3', CARD_ID = 'bsm-push-card';
  var DEFAULT_LOC = { latitude: 30.0444, longitude: 31.2357, locationName: 'القاهرة، مصر' };
  var ITEMS = [
    ['prayer', 'أذان الصلوات', 'إشعار في وقت كل صلاة حسب مدينتك'],
    ['afterPrayer', 'أذكار بعد الصلاة', 'بعد كل صلاة بعشر دقايق'],
    ['morning', 'أذكار الصباح', 'بعد الشروق بعشر دقايق'],
    ['evening', 'أذكار المساء', 'بعد العصر بأربعين دقيقة'],
    ['sleep', 'أذكار النوم', 'الساعة 10:30 بالليل'],
    ['wird', 'تذكير الورد اليومي', 'الساعة 8 بالليل'],
    ['salawat', 'الصلاة على النبي ﷺ', 'كل ساعتين بالنهار']
  ];
  var DEFAULT_PREFS = { prayer: true, afterPrayer: true, morning: true, evening: true, sleep: true, wird: false, salawat: false };

  function load() { try { return JSON.parse(localStorage.getItem(STATE_KEY) || 'null') || { on: false, prefs: DEFAULT_PREFS }; } catch (e) { return { on: false, prefs: DEFAULT_PREFS }; } }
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
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent); }
  function standalone() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }

  function support() {
    if (isIOS() && !standalone()) return 'ios-install';
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
    return 'ok';
  }

  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.httpStatus = r.status; return j; }); });
  }

  function getSub(create) {
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        if (sub || !create) return sub;
        return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToU8(VAPID) });
      });
    });
  }

  function sync(sub, st) {
    var l = loc();
    return post('/subscribe', { subscription: sub.toJSON(), lat: l.latitude, lon: l.longitude, name: l.locationName, tz: tz(), prefs: st.prefs }).then(function (r) {
      if (r.ok) { st.sig = [l.latitude, l.longitude, JSON.stringify(st.prefs)].join('|'); st.ts = Date.now(); save(st); }
      return r;
    });
  }

  var msg = '', busy = false;
  function setMsg(m) { msg = m; render(); }

  function enable() {
    var sup = support();
    if (sup === 'ios-install') return setMsg('على الآيفون لازم تضيف التطبيق للشاشة الرئيسية الأول (مشاركة ← إضافة إلى الشاشة الرئيسية) وتفتحه من هناك. ويحتاج iOS 16.4 أو أحدث.');
    if (sup === 'unsupported') return setMsg('المتصفح ده مش بيدعم إشعارات الويب. افتح التطبيق من Chrome.');
    busy = true; setMsg('جاري التفعيل...');
    var st = load();
    Promise.resolve(Notification.permission === 'granted' ? 'granted' : Notification.requestPermission()).then(function (p) {
      if (p !== 'granted') { busy = false; st.on = false; save(st); return setMsg('الإذن مرفوض. من إعدادات المتصفح للموقع اسمح بالإشعارات وجرب تاني.'); }
      return getSub(true).then(function (sub) { return sync(sub, st); }).then(function (r) {
        busy = false;
        if (!r || !r.ok) { st.on = false; save(st); return setMsg('السيرفر مردّش، جرب بعد شوية.'); }
        st.on = true; save(st); setMsg('شغّالة ✅ هتوصلك الإشعارات والتطبيق مقفول.');
      });
    }).catch(function () { busy = false; st.on = false; save(st); setMsg('حصلت مشكلة في التفعيل. تأكد إنك فاتح من Chrome وجرب تاني.'); });
  }

  function disable() {
    var st = load(); st.on = false; save(st); busy = true; setMsg('جاري الإيقاف...');
    getSub(false).then(function (sub) {
      if (!sub) return null;
      var ep = sub.endpoint;
      return post('/unsubscribe', { endpoint: ep }).then(function () { return sub.unsubscribe(); });
    }).then(function () { busy = false; setMsg('اتقفلت.'); }).catch(function () { busy = false; setMsg('اتقفلت.'); });
  }

  function updatePrefs(key, val) {
    var st = load(); st.prefs = Object.assign({}, DEFAULT_PREFS, st.prefs); st.prefs[key] = val; save(st); render();
    if (!st.on) return;
    getSub(false).then(function (sub) { if (sub) return sync(sub, st); }).catch(function () {});
  }

  function testNow() {
    getSub(false).then(function (sub) {
      if (!sub) return setMsg('فعّل الإشعارات الأول.');
      setMsg('جاري الإرسال... اقفل التطبيق وانتظر لحظات.');
      return post('/test', { endpoint: sub.endpoint }).then(function (r) {
        if (r.ok) setMsg('اتبعت إشعار تجريبي. لو معاك التطبيق مفتوح مش هيظهر، اقفله وجرب تاني.');
        else if (r.httpStatus === 404) setMsg('الاشتراك مش موجود على السيرفر. اقفل التفعيل وشغّله تاني.');
        else if (r.httpStatus === 429) setMsg('استنى كام ثانية وجرب تاني.');
        else setMsg('مقدرش يبعت، جرب تاني بعد شوية.');
      });
    }).catch(function () { setMsg('حصلت مشكلة.'); });
  }

  function row(title, sub, on, onClick, last) {
    var d = document.createElement('div');
    d.className = 'flex justify-between items-center gap-3 py-3';
    if (!last) d.style.borderBottom = '1px solid var(--border)';
    var t = document.createElement('div'); t.className = 'flex-1';
    var a = document.createElement('div'); a.className = 'font-semibold mb-0.5'; a.textContent = title;
    var b = document.createElement('div'); b.className = 'text-xs'; b.style.color = 'var(--text-soft)'; b.textContent = sub;
    t.appendChild(a); t.appendChild(b);
    var sw = document.createElement('button');
    sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', on ? 'true' : 'false');
    sw.className = 'bassam-toggle' + (on ? ' on' : '');
    sw.onclick = function () { if (!busy) onClick(!on); };
    d.appendChild(t); d.appendChild(sw);
    return d;
  }

  function build() {
    var st = load(); var prefs = Object.assign({}, DEFAULT_PREFS, st.prefs);
    var card = document.createElement('div'); card.id = CARD_ID; card.className = 'bassam-card p-5 mb-4';
    var h = document.createElement('div'); h.className = 'flex items-center gap-2.5 text-[18px] font-bold mb-3.5'; h.style.color = 'var(--primary)';
    var ic = document.createElement('div'); ic.className = 'w-9 h-9 rounded-[10px] flex items-center justify-center text-[18px]'; ic.style.background = 'var(--accent-soft)'; ic.textContent = '📡';
    var tt = document.createElement('div'); tt.textContent = 'إشعارات والتطبيق مقفول';
    h.appendChild(ic); h.appendChild(tt); card.appendChild(h);
    card.appendChild(row('تفعيل إشعارات السيرفر', 'تصلك الأذان والأذكار حتى لو التطبيق مقفول والشاشة مقفولة', !!st.on, function (v) { if (v) enable(); else disable(); }, !st.on));
    if (st.on) {
      ITEMS.forEach(function (it, i) {
        card.appendChild(row(it[1], it[2], !!prefs[it[0]], function (v) { updatePrefs(it[0], v); }, i === ITEMS.length - 1));
      });
      var l = loc();
      var lc = document.createElement('div'); lc.className = 'text-xs mt-3'; lc.style.color = 'var(--text-soft)';
      lc.textContent = '📍 المواقيت على: ' + l.locationName + ' (بطريقة الهيئة المصرية للمساحة)';
      card.appendChild(lc);
      var tb = document.createElement('button'); tb.type = 'button'; tb.className = 'counter-btn primary w-full mt-3.5 py-2.5 px-4 text-[13px] cursor-pointer';
      tb.textContent = '📡 جرّب إشعار من السيرفر'; tb.onclick = testNow; card.appendChild(tb);
    }
    if (msg) {
      var m = document.createElement('div'); m.className = 'note-box p-3 text-xs mt-3 leading-relaxed'; m.textContent = msg; card.appendChild(m);
    } else {
      var n = document.createElement('div'); n.className = 'note-box p-3 text-xs mt-3 leading-relaxed';
      n.textContent = '💡 لازم تفتح التطبيق من Chrome وتسمح بالإشعارات. على الآيفون لازم تضيفه للشاشة الرئيسية (iOS 16.4 أو أحدث). مفيش بيانات شخصية بتتخزن، بس مدينتك وإعداداتك.';
      card.appendChild(n);
    }
    return card;
  }

  function anchor() {
    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      if ((btns[i].textContent || '').indexOf('تجربة إشعار تذكيري') !== -1) return btns[i].parentElement;
    }
    return null;
  }

  function render() {
    var a = anchor(); var old = document.getElementById(CARD_ID);
    if (!a) { if (old) old.remove(); return; }
    var card = build();
    if (old) old.replaceWith(card); else a.parentNode.insertBefore(card, a.nextSibling);
  }

  var t = null;
  function sched() {
    if (t) return;
    t = setTimeout(function () { t = null; try { if (!document.getElementById(CARD_ID) && anchor()) render(); } catch (e) {} }, 250);
  }
  new MutationObserver(sched).observe(document.documentElement, { childList: true, subtree: true });
  sched();

  // مزامنة هادية عند فتح التطبيق: لو المدينة اتغيرت أو الاشتراك اتجدد.
  function resync() {
    var st = load();
    if (!st.on || support() !== 'ok' || Notification.permission !== 'granted') return;
    var l = loc(); var sig = [l.latitude, l.longitude, JSON.stringify(Object.assign({}, DEFAULT_PREFS, st.prefs))].join('|');
    getSub(true).then(function (sub) {
      if (st.sig !== sig || !st.ts || Date.now() - st.ts > 14 * 24 * 3600 * 1000) return sync(sub, st);
    }).catch(function () {});
  }
  window.addEventListener('load', function () { setTimeout(resync, 2500); });
})();

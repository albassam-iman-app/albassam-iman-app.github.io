/* الطقس المباشر — ملف مستقل بيضيف مساحة صغيرة جنب مواقيت الصلاة.
   بيقرا نفس موقع التطبيق المحفوظ (bassam_prayer_location_v3) وبيجيب البيانات من Open-Meteo.
   مابيغيّرش أي حاجة في المواقيت ولا القبلة ولا أي قسم تاني. */
(function () {
  'use strict';

  var LOC_KEY = 'bassam_prayer_location_v3';
  var CACHE_KEY = 'bassam_weather_v1';
  var CARD_ID = 'bsm-weather-card';
  var SHEET_ID = 'bsm-weather-sheet';
  var TTL = 15 * 60 * 1000;      // بعد 15 دقيقة نعتبرها محتاجة تحديث
  var MIN_GAP = 60 * 1000;       // مفيش طلبين ورا بعض في أقل من دقيقة
  var STALE = 45 * 60 * 1000;    // بعد كده نعلن إنها بيانات محفوظة مش مباشرة
  var FETCH_TIMEOUT = 9000;
  var DEFAULT_LOC = { latitude: 30.0444, longitude: 31.2357, locationName: 'القاهرة، مصر', isDefaultLocation: true };

  var state = {
    data: null,        // آخر بيانات ناجحة
    fetching: false,
    lastError: null,
    lastTryAt: 0,
    opened: false,
    loc: null,         // الموقع المستخدم دلوقتي
    locKey: null,
    locResolving: false,
    locPromise: null,
    accuracy: null
  };

  /* ---------- أدوات صغيرة ---------- */

  function readLoc() {
    try {
      var raw = localStorage.getItem(LOC_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || typeof o.latitude !== 'number' || typeof o.longitude !== 'number') return null;
      if (!isFinite(o.latitude) || !isFinite(o.longitude)) return null;
      return o;
    } catch (e) { return null; }
  }

  function num(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return String(Math.round(n));
  }

  function clock(ts) {
    try {
      return new Date(ts).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }).replace(/[٠-٩]/g, function (d) {
        return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));
      });
    } catch (e) {
      var d = new Date(ts);
      return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
    }
  }

  function ageText(ts) {
    var m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return 'الآن';
    if (m < 60) return 'منذ ' + m + ' د';
    var h = Math.round(m / 60);
    if (h < 24) return 'منذ ' + h + ' س';
    return 'منذ ' + Math.round(h / 24) + ' ي';
  }

  /* ---------- تحديد الموقع: نفس ترتيب التطبيق (موقع محفوظ ← GPS ← IP) ---------- */

  function geoName(lat, lon, fallback) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 4500) : null;
    return fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lon) + '&localityLanguage=ar', ctrl ? { signal: ctrl.signal } : {})
      .then(function (r) { if (timer) clearTimeout(timer); if (!r.ok) throw new Error('geo'); return r.json(); })
      .then(function (j) {
        var locality = (j.locality || '').trim(), city = (j.city || '').trim();
        var gov = (j.principalSubdivision || '').trim(), country = (j.countryName || '').trim();
        if (locality && city && locality !== city) return locality + '، ' + city;
        if (locality && gov && locality !== gov) return locality + '، ' + gov;
        var one = city || locality || gov;
        if (one && country && one !== country) return one + '، ' + country;
        return one || country || fallback || 'موقعك';
      })
      .catch(function () { if (timer) clearTimeout(timer); return fallback || 'موقعك'; });
  }

  function ipLocate() {
    var urls = ['https://get.geojs.io/v1/ip/geo.json', 'https://ipwho.is/'];
    var i = 0;
    function next() {
      if (i >= urls.length) return Promise.resolve(null);
      var url = urls[i++];
      return fetch(url)
        .then(function (r) { if (!r.ok) throw new Error('ip'); return r.json(); })
        .then(function (j) {
          var la = Number(j.latitude), lo = Number(j.longitude);
          if (!isFinite(la) || !isFinite(lo) || (la === 0 && lo === 0)) throw new Error('ip');
          var city = typeof j.city === 'string' ? j.city.trim() : '';
          var country = typeof j.country === 'string' ? j.country.trim() : '';
          return { latitude: la, longitude: lo, name: city && country ? city + '، ' + country : (city || country || null) };
        })
        .catch(function () { return next(); });
    }
    return next();
  }

  function setLoc(loc) {
    state.loc = loc;
    state.locKey = loc.source + '|' + loc.latitude.toFixed(3) + ',' + loc.longitude.toFixed(3) + '|' + loc.name;
    paint();
    if (state.opened) renderSheet();
  }

  function resolveLocation(force) {
    var saved = readLoc();
    if (saved && !force) {
      var sk = 'saved|' + saved.latitude.toFixed(3) + ',' + saved.longitude.toFixed(3) + '|' + (saved.locationName || '');
      if (state.locKey === sk) return Promise.resolve(state.loc);
      setLoc({ latitude: saved.latitude, longitude: saved.longitude, name: saved.locationName || 'موقعك', approx: !!saved.isDefaultLocation, source: 'saved' });
      return Promise.resolve(state.loc);
    }
    if (saved && force && state.loc && state.loc.source === 'saved') return Promise.resolve(state.loc);
    if (state.loc && state.loc.source !== 'saved' && !force) return Promise.resolve(state.loc);
    if (state.locResolving) return state.locPromise || Promise.resolve(state.loc);

    state.locResolving = true;
    state.locPromise = new Promise(function (resolve) {
      function finish(loc) {
        state.locResolving = false;
        state.locPromise = null;
        setLoc(loc);
        resolve(loc);
      }
      function viaIp() {
        ipLocate().then(function (ip) {
          if (!ip) {
            finish({ latitude: DEFAULT_LOC.latitude, longitude: DEFAULT_LOC.longitude, name: DEFAULT_LOC.locationName, approx: true, source: 'default' });
            return;
          }
          geoName(ip.latitude, ip.longitude, ip.name).then(function (n) {
            finish({ latitude: ip.latitude, longitude: ip.longitude, name: n, approx: true, source: 'ip' });
          });
        });
      }
      if (typeof navigator === 'undefined' || !navigator.geolocation) { viaIp(); return; }
      navigator.geolocation.getCurrentPosition(function (pos) {
        var la = pos.coords.latitude, lo = pos.coords.longitude;
        geoName(la, lo, null).then(function (n) {
          finish({ latitude: la, longitude: lo, name: n, approx: false, source: 'gps' });
        });
      }, viaIp, { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 });
    });
    return state.locPromise;
  }

  /* ---------- وصف الحالة والأيقونة (WMO codes) ---------- */

  function describe(code, isDay) {
    var night = isDay === 0;
    switch (code) {
      case 0: return { t: 'صافي', i: night ? '🌙' : '☀️' };
      case 1: return { t: 'صافي غالبًا', i: night ? '🌙' : '🌤️' };
      case 2: return { t: 'غائم جزئيًا', i: night ? '☁️' : '⛅' };
      case 3: return { t: 'غائم', i: '☁️' };
      case 45: case 48: return { t: 'ضباب', i: '🌫️' };
      case 51: case 53: case 55: return { t: 'رذاذ خفيف', i: '🌦️' };
      case 56: case 57: return { t: 'رذاذ متجمد', i: '🌧️' };
      case 61: return { t: 'مطر خفيف', i: '🌦️' };
      case 63: return { t: 'مطر', i: '🌧️' };
      case 65: return { t: 'مطر غزير', i: '🌧️' };
      case 66: case 67: return { t: 'مطر متجمد', i: '🌧️' };
      case 71: case 73: case 75: case 77: return { t: 'ثلج', i: '🌨️' };
      case 80: return { t: 'زخات خفيفة', i: '🌦️' };
      case 81: return { t: 'زخات مطر', i: '🌧️' };
      case 82: return { t: 'زخات غزيرة', i: '⛈️' };
      case 85: case 86: return { t: 'زخات ثلج', i: '🌨️' };
      case 95: return { t: 'عاصفة رعدية', i: '⛈️' };
      case 96: case 99: return { t: 'عاصفة رعدية بحبات ثلج', i: '⛈️' };
      default: return { t: 'طقس', i: night ? '🌙' : '🌤️' };
    }
  }

  function windText(kmh) {
    if (kmh === null || kmh === undefined || !isFinite(kmh)) return '—';
    return Math.round(kmh) + ' كم/س';
  }

  /* ---------- الكاش ---------- */

  function cacheKeyFor(loc) {
    return (Math.round(loc.latitude * 100) / 100) + ',' + (Math.round(loc.longitude * 100) / 100);
  }

  function loadCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.at || !o.cur) return null;
      return o;
    } catch (e) { return null; }
  }

  function saveCache(o) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(o)); } catch (e) {}
  }

  /* ---------- الجلب ---------- */

  function buildUrl(loc) {
    var p = [
      'latitude=' + encodeURIComponent(String(loc.latitude)),
      'longitude=' + encodeURIComponent(String(loc.longitude)),
      'current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m',
      'hourly=temperature_2m,weather_code,is_day,precipitation_probability',
      'daily=temperature_2m_max,temperature_2m_min',
      'timezone=auto',
      'forecast_days=2'
    ];
    return 'https://api.open-meteo.com/v1/forecast?' + p.join('&');
  }

  function pickPayload(j, loc) {
    var cur = j && j.current;
    if (!cur || typeof cur.temperature_2m !== 'number') return null;
    var daily = j.daily || {};
    var hourly = j.hourly || {};
    var times = Array.isArray(hourly.time) ? hourly.time : [];
    var nowMs = Date.now();
    var hours = [];
    for (var i = 0; i < times.length && hours.length < 12; i++) {
      var t = new Date(times[i]).getTime();
      if (!isFinite(t) || t < nowMs - 30 * 60 * 1000) continue;
      hours.push({
        t: t,
        temp: hourly.temperature_2m ? hourly.temperature_2m[i] : null,
        code: hourly.weather_code ? hourly.weather_code[i] : 0,
        isDay: hourly.is_day ? hourly.is_day[i] : 1,
        pop: hourly.precipitation_probability ? hourly.precipitation_probability[i] : null
      });
    }
    return {
      k: cacheKeyFor(loc),
      at: nowMs,
      name: loc.name || 'موقعك',
      isDefault: !!loc.approx,
      cur: {
        temp: cur.temperature_2m,
        feels: cur.apparent_temperature,
        hum: cur.relative_humidity_2m,
        wind: cur.wind_speed_10m,
        code: cur.weather_code,
        isDay: cur.is_day
      },
      max: daily.temperature_2m_max ? daily.temperature_2m_max[0] : null,
      min: daily.temperature_2m_min ? daily.temperature_2m_min[0] : null,
      hours: hours
    };
  }

  function needsFetch(loc) {
    if (!loc) return false;
    if (state.fetching) return false;
    var c = state.data;
    if (!c) return true;
    if (c.k !== cacheKeyFor(loc)) return true;
    return (Date.now() - c.at) > TTL;
  }

  function fetchWeather(force) {
    if (state.fetching) return Promise.resolve();
    var loc = state.loc;
    if (!loc) {
      return resolveLocation(false).then(function (l) { return l ? fetchWeather(force) : null; });
    }
    if (!force && !needsFetch(loc)) return Promise.resolve();
    if (!force && Date.now() - state.lastTryAt < MIN_GAP) return Promise.resolve();
    state.fetching = true;
    state.lastTryAt = Date.now();
    paint();

    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, FETCH_TIMEOUT) : null;

    return fetch(buildUrl(loc), ctrl ? { signal: ctrl.signal, cache: 'no-store' } : { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      })
      .then(function (j) {
        var payload = pickPayload(j, loc);
        if (!payload) throw new Error('bad payload');
        state.data = payload;
        state.lastError = null;
        saveCache(payload);
      })
      .catch(function (err) {
        state.lastError = (err && err.message) || 'error';
      })
      .then(function () {
        if (timer) clearTimeout(timer);
        state.fetching = false;
        paint();
        if (state.opened) renderSheet();
      });
  }

  /* ---------- الرسم ---------- */

  function isStale(d) {
    return !d || (Date.now() - d.at) > STALE || (state.lastError && (Date.now() - d.at) > TTL);
  }

  function currentData(loc) {
    var d = state.data;
    if (!d) return null;
    if (d.k && d.k !== cacheKeyFor(loc)) return null;   // بيانات مكان تاني مش بنعرضها كأنها المكان الحالي
    return d;
  }

  function paint() {
    var card = document.getElementById(CARD_ID);
    if (!card) return;
    var loc = state.loc;
    var d = loc ? currentData(loc) : null;
    var name = loc ? loc.name : '';

    var iconEl = card.querySelector('[data-w-icon]');
    var tempEl = card.querySelector('[data-w-temp]');
    var condEl = card.querySelector('[data-w-cond]');
    var subEl = card.querySelector('[data-w-sub]');
    var rangeEl = card.querySelector('[data-w-range]');
    var spinEl = card.querySelector('[data-w-refresh]');

    if (spinEl) spinEl.style.transform = state.fetching ? 'rotate(180deg)' : 'none';

    if (!d) {
      iconEl.textContent = state.fetching ? '⏳' : '🌤️';
      tempEl.textContent = state.fetching ? '…' : '—';
      condEl.textContent = !loc ? 'جاري تحديد موقعك' : (state.fetching ? 'جاري التحديث' : (state.lastError ? 'تعذّر جلب الطقس' : 'الطقس'));
      subEl.textContent = loc ? ('📍 ' + name + (loc.approx ? ' (تقريبي)' : '')) : '📍 جاري تحديد موقعك…';
      var t0 = card.querySelector('[data-w-time]');
      if (t0) t0.textContent = '';
      rangeEl.textContent = '';
      return;
    }

    var info = describe(d.cur.code, d.cur.isDay);
    iconEl.textContent = info.i;
    tempEl.textContent = num(d.cur.temp) + '°';
    condEl.textContent = info.t + (d.cur.feels === null || d.cur.feels === undefined ? '' : ' · محسوسة ' + num(d.cur.feels) + '°');

    subEl.textContent = '📍 ' + name + (loc.approx ? ' (تقريبي)' : '');
    var tEl = card.querySelector('[data-w-time]');
    if (tEl) {
      if (state.fetching) tEl.textContent = 'بيتحدّث…';
      else if (isStale(d)) tEl.textContent = 'محفوظة ' + clock(d.at);
      else tEl.textContent = clock(d.at);
    }

    var parts = [];
    if (d.max !== null && d.max !== undefined) parts.push('▲ ' + num(d.max) + '°');
    if (d.min !== null && d.min !== undefined) parts.push('▼ ' + num(d.min) + '°');
    rangeEl.textContent = parts.join('  ');

    card.style.opacity = isStale(d) ? '0.92' : '1';
  }

  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function buildCard() {
    var card = document.createElement('div');
    card.id = CARD_ID;
    card.className = 'bassam-card';
    card.setAttribute('dir', 'rtl');
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', 'تفاصيل الطقس');
    card.style.cssText = 'padding:10px 13px;margin-bottom:16px;display:flex;align-items:center;gap:10px;cursor:pointer;user-select:none';

    var icon = el('div', 'font-size:23px;line-height:1;flex:0 0 auto', '🌤️');
    icon.setAttribute('data-w-icon', '');

    var mid = el('div', 'min-width:0;flex:1');
    var line1 = el('div', 'display:flex;align-items:baseline;gap:7px;flex-wrap:wrap');
    var temp = el('span', 'font-size:19px;font-weight:700;line-height:1.15;color:var(--primary)', '—');
    temp.setAttribute('data-w-temp', '');
    var cond = el('span', 'font-size:12px;line-height:1.4', 'الطقس');
    cond.setAttribute('data-w-cond', '');
    line1.appendChild(temp);
    line1.appendChild(cond);
    var line2 = el('div', 'display:flex;align-items:baseline;gap:8px;margin-top:2px');
    var sub = el('div', 'font-size:11px;color:var(--text-soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1 1 auto', '');
    sub.setAttribute('data-w-sub', '');
    var timeEl = el('div', 'flex:0 0 auto;font-size:11px;white-space:nowrap;color:var(--text-soft)', '');
    timeEl.setAttribute('data-w-time', '');
    var range = el('div', 'flex:0 0 auto;font-size:11px;white-space:nowrap;color:var(--text-soft)');
    range.setAttribute('data-w-range', '');
    line2.appendChild(sub);
    line2.appendChild(timeEl);
    line2.appendChild(range);
    mid.appendChild(line1);
    mid.appendChild(line2);

    var refresh = el('div', 'flex:0 0 auto;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;color:var(--primary);border:1px solid var(--border);background:var(--bg-soft);transition:transform .4s');
    refresh.setAttribute('data-w-refresh', '');
    refresh.setAttribute('role', 'button');
    refresh.setAttribute('tabindex', '0');
    refresh.setAttribute('aria-label', 'تحديث الطقس');
    refresh.setAttribute('title', 'تحديث الطقس');
    refresh.textContent = '↻';
    refresh.addEventListener('click', function (e) {
      e.stopPropagation();
      e.preventDefault();
      if (state.fetching) return;
      state.lastTryAt = 0;
      fetchWeather(true);
    });
    refresh.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); e.preventDefault(); state.lastTryAt = 0; fetchWeather(true); }
    });

    card.appendChild(icon);
    card.appendChild(mid);
    card.appendChild(refresh);

    card.addEventListener('click', function () { openSheet(); });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSheet(); }
    });
    return card;
  }

  /* ---------- نافذة التفاصيل ---------- */

  function closeSheet() {
    var s = document.getElementById(SHEET_ID);
    if (s) s.remove();
    state.opened = false;
  }

  function statBox(label, value) {
    var b = el('div', 'border-radius:12px;padding:9px 10px;text-align:center;background:var(--bg-soft);border:1px solid var(--border)');
    b.appendChild(el('div', 'font-size:11px;color:var(--text-soft);margin-bottom:2px', label));
    b.appendChild(el('div', 'font-size:14px;font-weight:700;color:var(--primary)', value));
    return b;
  }

  function sheetBtn(label, fn) {
    var b = el('button', 'border-radius:12px;padding:8px 12px;font-size:12px;font-weight:600;cursor:pointer;border:1px solid var(--border);background:var(--bg-soft);color:var(--text)', label);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }

  function clickAppButton(words) {
    try {
      var btns = document.querySelectorAll('button');
      for (var i = 0; i < btns.length; i++) {
        var b = btns[i];
        if (b.closest && b.closest('#' + CARD_ID)) continue;
        var t = b.textContent || '';
        for (var k = 0; k < words.length; k++) {
          if (t.indexOf(words[k]) !== -1) { b.click(); return true; }
        }
      }
    } catch (e) {}
    return false;
  }

  function appPrayerApprox() {
    try {
      var home = document.getElementById('sec-home');
      if (!home) return false;
      var kids = home.children;
      for (var i = 0; i < kids.length; i++) {
        var t = kids[i].textContent || '';
        if (t.indexOf('مواقيت الصلاة') !== -1) return /تقريبي|افتراضي/.test(t);
      }
    } catch (e) {}
    return false;
  }

  function chooseCity() {
    closeSheet();
    clickAppButton(['اختيار المدينة']);
  }

  function requestGps() {
    closeSheet();
    state.lastTryAt = 0;
    clickAppButton(['تحديث الموقع']);   // التطبيق نفسه بيطلب GPS ويحدّث المواقيت والمكان المحفوظ
    if (typeof navigator === 'undefined' || !navigator.geolocation) { fetchWeather(true); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      var la = pos.coords.latitude, lo = pos.coords.longitude;
      state.accuracy = pos.coords.accuracy;
      state.loc = { latitude: la, longitude: lo, name: (state.loc && state.loc.name) || 'موقعك', approx: false, source: 'gps' };
      state.locKey = 'gps|' + la.toFixed(3) + ',' + lo.toFixed(3) + '|';
      paint();
      geoName(la, lo, null).then(function (n) {
        if (state.loc && state.loc.source === 'gps') {
          state.loc.name = n;
          paint();
          if (state.opened) renderSheet();
        }
      });
      fetchWeather(true);
    }, function () { fetchWeather(true); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
  }

  function renderSheet() {
    var sheet = document.getElementById(SHEET_ID);
    if (!sheet) return;
    var box = sheet.firstChild;
    if (!box) return;
    var loc = state.loc;
    var d = loc ? currentData(loc) : null;

    var body = box.querySelector('[data-w-body]');
    if (!body) return;
    body.innerHTML = '';

    if (!d) {
      var msg = el('div', 'text-align:center;padding:18px 6px;font-size:13px;color:var(--text-soft)',
        state.fetching ? 'جاري جلب بيانات الطقس…' : (state.lastError ? 'مش قادرين نجيب بيانات الطقس دلوقتي. اتأكد من النت وجرّب تحديث.' : 'لا توجد بيانات بعد.'));
      body.appendChild(msg);
      return;
    }

    var info = describe(d.cur.code, d.cur.isDay);

    var hero = el('div', 'display:flex;align-items:center;gap:14px;margin-bottom:12px');
    hero.appendChild(el('div', 'font-size:40px;line-height:1', info.i));
    var heroMid = el('div', 'flex:1;min-width:0');
    heroMid.appendChild(el('div', 'font-size:30px;font-weight:700;line-height:1.1;color:var(--primary)', num(d.cur.temp) + '°'));
    heroMid.appendChild(el('div', 'font-size:12px;color:var(--text-soft);margin-top:2px', info.t + ' · المحسوسة ' + num(d.cur.feels) + '°'));
    hero.appendChild(heroMid);
    body.appendChild(hero);

    var grid = el('div', 'display:grid;grid-template-columns:1fr 1fr;gap:8px');
    grid.appendChild(statBox('الرطوبة', d.cur.hum === null || d.cur.hum === undefined ? '—' : Math.round(d.cur.hum) + '%'));
    grid.appendChild(statBox('الرياح', windText(d.cur.wind)));
    grid.appendChild(statBox('العظمى', d.max === null || d.max === undefined ? '—' : num(d.max) + '°'));
    grid.appendChild(statBox('الصغرى', d.min === null || d.min === undefined ? '—' : num(d.min) + '°'));
    body.appendChild(grid);

    if (d.hours && d.hours.length) {
      body.appendChild(el('div', 'font-size:12px;font-weight:700;color:var(--primary);margin:14px 0 7px', 'الساعات القادمة'));
      var strip = el('div', 'display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none;-webkit-overflow-scrolling:touch');
      strip.style.scrollbarWidth = 'none';
      strip.setAttribute('dir', 'rtl');
      d.hours.forEach(function (h) {
        var hi = describe(h.code, h.isDay);
        var cell = el('div', 'flex:0 0 auto;min-width:62px;text-align:center;border-radius:12px;padding:8px 6px;background:var(--bg-soft);border:1px solid var(--border)');
        cell.appendChild(el('div', 'font-size:11px;color:var(--text-soft)', clock(h.t)));
        cell.appendChild(el('div', 'font-size:17px;line-height:1.4', hi.i));
        cell.appendChild(el('div', 'font-size:13px;font-weight:700;color:var(--primary)', num(h.temp) + '°'));
        if (h.pop !== null && h.pop !== undefined && h.pop >= 20) {
          cell.appendChild(el('div', 'font-size:10px;color:var(--text-soft)', '💧 ' + Math.round(h.pop) + '%'));
        }
        strip.appendChild(cell);
      });
      body.appendChild(strip);
    }

    var foot = el('div', 'display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-top:14px;flex-wrap:wrap');
    var footL = el('div', 'font-size:11px;color:var(--text-soft);line-height:1.75;flex:1 1 60%;min-width:0');
    footL.appendChild(el('div', '', (isStale(d) ? 'بيانات محفوظة · ' : 'آخر تحديث · ') + clock(d.at) + ' (' + ageText(d.at) + ')'));
    var coordTxt = loc ? (Number(loc.latitude).toFixed(5) + ', ' + Number(loc.longitude).toFixed(5)) : '—';
    var accTxt = state.accuracy ? ' · دقة ±' + Math.round(state.accuracy) + ' م' : '';
    footL.appendChild(el('div', '', 'إحداثيات: ' + coordTxt + accTxt));
    footL.appendChild(el('div', '', loc && loc.source === 'saved'
      ? 'نفس إحداثيات واسم المواقيت بالظبط'
      : (loc && loc.source === 'gps' ? 'إحداثيات GPS مباشرة من الجهاز' : 'موقع تقريبي — مش من الـGPS')));
    footL.appendChild(el('div', '', 'الاسم من نفس مصدر التطبيق (BigDataCloud) · الدرجات تقديرية للمنطقة من Open-Meteo'));
    foot.appendChild(footL);

    var btn = el('button', 'border-radius:12px;padding:8px 14px;font-size:12px;font-weight:600;cursor:pointer;border:1px solid var(--border);background:var(--bg-soft);color:var(--text)', state.fetching ? 'بيتحدّث…' : '↻ تحديث');
    btn.type = 'button';
    if (state.fetching) btn.disabled = true;
    btn.onclick = function () { state.lastTryAt = 0; fetchWeather(true); };
    foot.appendChild(btn);
    body.appendChild(foot);

    var actions = el('div', 'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap');
    actions.appendChild(sheetBtn('📍 طلب موقعي من جديد (GPS)', function () { requestGps(); }));
    actions.appendChild(sheetBtn('🏙️ اختار مدينتك', function () { chooseCity(); }));
    body.appendChild(actions);

    if (state.lastError && !state.fetching) {
      body.appendChild(el('div', 'margin-top:8px;font-size:11px;color:var(--text-soft)', '⚠️ تعذّر التحديث الآن، والمعروض آخر بيانات محفوظة.'));
    }
  }

  function openSheet() {
    closeSheet();
    state.opened = true;
    var wrap = document.createElement('div');
    wrap.id = SHEET_ID;
    wrap.setAttribute('dir', 'rtl');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center';
    var box = el('div', 'width:100%;max-width:520px;max-height:82vh;overflow:auto;background:var(--card,#fff);color:var(--text,#222);border-radius:18px 18px 0 0;padding:16px;box-shadow:0 -6px 24px rgba(0,0,0,.25)');

    var head = el('div', 'display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px');
    var headL = el('div', 'min-width:0');
    headL.appendChild(el('div', 'font-weight:700;font-size:16px', '🌤️ الطقس الآن'));
    headL.appendChild(el('div', 'font-size:12px;color:var(--text-soft);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', '📍 ' + ((state.loc && state.loc.name) || 'جاري تحديد الموقع…')));
    var x = el('button', 'width:34px;height:34px;border-radius:50%;border:1px solid var(--border);background:transparent;color:var(--text);cursor:pointer;font-size:15px;flex:0 0 auto', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', 'إغلاق');
    x.onclick = closeSheet;
    head.appendChild(headL);
    head.appendChild(x);
    box.appendChild(head);

    var bodyEl = el('div', '');
    bodyEl.setAttribute('data-w-body', '');
    box.appendChild(bodyEl);

    wrap.appendChild(box);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) closeSheet(); });
    document.body.appendChild(wrap);
    renderSheet();
    if (needsFetch(readLoc() || DEFAULT_LOC)) fetchWeather(false);
  }

  /* ---------- التثبيت في الصفحة ---------- */

  function findPrayerCard(home) {
    var kids = home.children;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (!k || k.id === CARD_ID) continue;
      var cls = typeof k.className === 'string' ? k.className : '';
      if (cls.indexOf('bassam-card') === -1) continue;
      var txt = k.textContent || '';
      if (txt.indexOf('مواقيت الصلاة') !== -1) return k;
    }
    return null;
  }

  function ensure() {
    var home = document.getElementById('sec-home');
    var card = document.getElementById(CARD_ID);
    if (!home) {
      if (card && card.parentNode) card.parentNode.removeChild(card);
      return;
    }
    var prayer = findPrayerCard(home);
    if (!prayer) return;
    if (!card) {
      card = buildCard();
      prayer.parentNode.insertBefore(card, prayer);
      paint();
      return;
    }
    if (card.nextSibling !== prayer) {
      prayer.parentNode.insertBefore(card, prayer);
    }
  }

  var t = null;
  function sched() {
    if (t) return;
    t = setTimeout(function () {
      t = null;
      try { ensure(); } catch (e) {}
    }, 200);
  }

  function checkGeo() {
    try {
      if (!navigator.permissions || typeof navigator.permissions.query !== 'function') return;
      navigator.permissions.query({ name: 'geolocation' }).then(function (p) {
        state.geoDenied = p.state === 'denied';
        if (state.opened) renderSheet();
      }).catch(function () {});
    } catch (e) {}
  }

  function injectStyle() {
    if (document.getElementById('bsm-weather-style')) return;
    var st = document.createElement('style');
    st.id = 'bsm-weather-style';
    st.textContent = '@media (max-width:359px){#bsm-weather-card [data-w-range]{display:none}}';
    document.head.appendChild(st);
  }

  function refresh() {
    resolveLocation(false).then(function () { fetchWeather(false); });
  }

  function boot() {
    state.data = loadCache();
    injectStyle();
    checkGeo();
    paint();
    ensure();
    refresh();
    new MutationObserver(sched).observe(document.documentElement, { childList: true, subtree: true });
    setInterval(function () {
      if (document.visibilityState !== 'visible') return;
      ensure();
      refresh();
    }, 30 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') { ensure(); refresh(); }
    });
    window.addEventListener('online', function () { refresh(); });
    window.addEventListener('offline', function () { paint(); if (state.opened) renderSheet(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

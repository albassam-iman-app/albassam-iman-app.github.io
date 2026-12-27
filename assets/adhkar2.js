/* ==========================================================================
   قسم الأذكار الجديد — البسّام
   ملف مستقل: بيضيف صفحة الأذكار فوق القسم القديم بنفس هوية التطبيق،
   وبيسيب كل حاجة موجودة زي ما هي (القسم القديم والصوت والعدادات).
   الصوت: نفس ملفات التطبيق assets/adhkar-audio ومشغّل واحد، ومن غير صوت في الآيات.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__bsmAdhkar2) return;
  window.__bsmAdhkar2 = 1;

  var Q0 = new URLSearchParams(location.search);
  var DATA = window.BSM_ADHKAR2;
  if (!DATA || !DATA.groups) return;

  var KEY = 'bassam_adhkar2_v1';
  var PKEY = 'bassam_adhkar2_prayer_v1';
  var GROUPS = DATA.groups;
  var BY_ID = {};
  GROUPS.forEach(function (g) { BY_ID[g.id] = g; });

  var PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var PNAME = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };

  /* ---------- التنبيهات: نص كل مجموعة ---------- */
  var NOTIF = {
    morning: { t: 'أذكار الصباح', b: 'ابدأ يومك بذكر الله — خير ما تبدأ بيه صباحك.', a: 'ابدأ أذكار الصباح' },
    evening: { t: 'أذكار المساء', b: 'لا تنسَ ذكر الله، واجعل لسانك رطبًا بذكره.', a: 'ابدأ أذكار المساء' },
    afterPrayer: { t: 'أذكار بعد الصلاة', b: 'خد دقيقتين لأذكار ما بعد الصلاة.', a: 'ابدأ الأذكار' },
    sleep: { t: 'أذكار النوم', b: 'اختم يومك بذكر الله قبل ما تنام.', a: 'ابدأ أذكار النوم' },
    wake: { t: 'أذكار الاستيقاظ', b: 'صباح الخير — ابدأ يومك بحمد الله.', a: 'ابدأ أذكار الاستيقاظ' },
    istighfar: { t: 'أذكار الاستغفار', b: 'وقفة قصيرة من الاستغفار تُطمئن القلب.', a: 'افتح الاستغفار' },
    home: { t: 'أذكار المنزل', b: 'ذكر الدخول والخروج — سنة سهلة وثوابها كبير.', a: 'افتح الأذكار' },
    wudu: { t: 'أذكار الوضوء', b: 'لا تنسَ ذكر ما قبل الوضوء وبعده.', a: 'افتح الأذكار' },
    masjid: { t: 'أذكار المسجد', b: 'دعاء دخول المسجد وخروجه.', a: 'افتح الأذكار' },
    food: { t: 'أذكار الطعام والشراب', b: 'التسمية قبل الأكل والحمد بعده.', a: 'افتح الأذكار' },
    misc: { t: 'أذكار متنوعة', b: 'تسبيح وكفارة مجلس وصلاة على النبي ﷺ.', a: 'افتح الأذكار' }
  };

  /* ---------- الحالة ---------- */
  function todayKey(d) {
    d = d || new Date();
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  }
  function blankState() {
    return {
      day: todayKey(), counts: {}, fired: {}, on: true, sound: true,
      ap: { key: '', log: {} },
      rem: {
        morning: { on: false, time: null },
        evening: { on: false, time: null },
        afterPrayer: { on: false, time: null, off: 10 },
        sleep: { on: false, time: '22:00' },
        wake: { on: true, time: null },
        istighfar: { on: true, time: '21:00' },
        home: { on: false, time: '18:00' },
        wudu: { on: false, time: '12:00' },
        masjid: { on: false, time: '12:30' },
        food: { on: false, time: '13:00' },
        misc: { on: false, time: '20:30' }
      }
    };
  }
  var S = load();
  function load() {
    var s;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') s = blankState();
    var b = blankState();
    s.counts = s.counts || {}; s.fired = s.fired || {};
    if (!s.ap || typeof s.ap !== 'object') s.ap = { key: '', log: {} };
    if (typeof s.ap.key !== 'string') s.ap.key = '';
    if (!s.ap.log || typeof s.ap.log !== 'object') s.ap.log = {};
    s.rem = Object.assign({}, b.rem, s.rem || {});
    Object.keys(b.rem).forEach(function (k) { s.rem[k] = Object.assign({}, b.rem[k], s.rem[k] || {}); });
    if (s.day !== todayKey()) {
      var apKeep = s.counts.afterPrayer; /* جلسة العشاء تفضل شغالة لحد الفجر */
      s.day = todayKey(); s.counts = {}; s.fired = {};
      if (apKeep) s.counts.afterPrayer = apKeep;
    }
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function rollover() {
    var changed = false;
    if (S.day !== todayKey()) {
      var apKeep = S.counts.afterPrayer;
      S.day = todayKey(); S.counts = {}; S.fired = {};
      if (apKeep) S.counts.afterPrayer = apKeep;
      changed = true;
    }
    if (apSync()) changed = true;
    if (changed) {
      save();
      if (page && root && root.classList.contains('a2-open')) {
        if (view === 'group' && curGroup === 'afterPrayer') renderGroup('afterPrayer');
        else if (view === 'grid') renderGrid();
      }
    }
    return changed;
  }

  /* ---------- مواقيت الصلاة من التطبيق نفسه ---------- */
  function loadPrayer() { try { return JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch (e) { return null; } }
  function scrapePrayer() {
    var sec = document.getElementById('sec-home');
    if (!sec) return false;
    var map = { 'الفجر': 'fajr', 'الشروق': 'sunrise', 'الظهر': 'dhuhr', 'العصر': 'asr', 'المغرب': 'maghrib', 'العشاء': 'isha' };
    var out = {}, city = '';
    var cells = sec.querySelectorAll('div');
    for (var i = 0; i < cells.length; i++) {
      var el = cells[i];
      if (el.children.length !== 2) continue;
      var a = (el.children[0].textContent || '').trim();
      var b = (el.children[1].textContent || '').trim();
      var name = null;
      for (var k in map) { if (a.indexOf(k) !== -1) { name = map[k]; break; } }
      var m = /^(\d{1,2}):(\d{2})\s*(ص|م)$/.exec(b);
      if (name && m) {
        var h = parseInt(m[1], 10) % 12;
        if (m[3] === 'م') h += 12;
        out[name] = h * 60 + parseInt(m[2], 10);
      }
    }
    var all = sec.querySelectorAll('div');
    for (var j = 0; j < all.length; j++) {
      var tx = (all[j].textContent || '').trim();
      if (tx.indexOf('📍') === 0 && tx.length < 80) { city = tx.replace('📍', '').trim(); break; }
    }
    if (!out.fajr || !out.asr || !out.sunrise) return false;
    try { localStorage.setItem(PKEY, JSON.stringify({ day: todayKey(), city: city, t: out, ts: Date.now() })); } catch (e) {}
    return true;
  }
  function prayer() {
    var r = loadPrayer();
    return (r && r.day === todayKey() && r.t) ? r : null;
  }

  /* ---------- أذكار بعد الصلاة: عدّاد لكل صلاة لوحدها ---------- */
  /* مواقيت الصلاة بتتقرأ من التطبيق نفسه؛ لو مواقيت النهاردة مش متسجلة بعد
     بنستخدم آخر مواقيت متسجلة (أقل من ٤٥ يوم) وإلا المواقيت التقريبية. */
  var AP_STATIC = { fajr: 300, dhuhr: 720, asr: 930, maghrib: 1050, isha: 1140 };
  function apTimes() {
    var r = prayer();
    if (r && r.t) return r.t;
    var l = loadPrayer();
    if (l && l.t && l.ts && (Date.now() - l.ts) < 45 * 86400000) return l.t;
    return AP_STATIC;
  }
  function shiftDay(day, n) {
    var p = String(day).split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function apKeyAt(now) {
    now = now || new Date();
    var t = apTimes(), mins = now.getHours() * 60 + now.getMinutes(), cur = null;
    PRAYERS.forEach(function (p) { if (t[p] != null && mins >= t[p]) cur = p; });
    if (!cur) return todayKey(new Date(now.getTime() - 86400000)) + ':isha';
    return todayKey(now) + ':' + cur;
  }
  function apPrevKey(k) {
    var i = k.lastIndexOf(':'), day = k.slice(0, i), p = k.slice(i + 1), idx = PRAYERS.indexOf(p);
    if (idx > 0) return day + ':' + PRAYERS[idx - 1];
    return shiftDay(day, -1) + ':isha';
  }
  function apHas(c) {
    if (!c) return false;
    for (var k in c) { if (Number(c[k]) > 0) return true; }
    return false;
  }
  function apPrune() {
    var keys = Object.keys(S.ap.log || {});
    if (keys.length > 14) keys.slice(0, keys.length - 14).forEach(function (k) { delete S.ap.log[k]; });
  }
  /* أول تشغيل بعد التحديث: عدادات اليوم اللي موجودة بتتحفظ في جلسة الصلاة اللي تخصها،
     وبعد كده كل صلاة جديدة بتسجّل عداداتها في السجل قبل ما تتصفّر. */
  function apSync() {
    if (!S.ap || typeof S.ap !== 'object') S.ap = { key: '', log: {} };
    if (!S.ap.log || typeof S.ap.log !== 'object') S.ap.log = {};
    var k = apKeyAt(), cur = S.counts.afterPrayer;
    if (S.ap.key === k) return false;
    if (!S.ap.key) {
      if (apHas(cur)) {
        if (k.slice(-5) === ':isha') { S.ap.key = k; save(); return false; }
        S.ap.log[apPrevKey(k)] = cur;
        delete S.counts.afterPrayer;
      }
      S.ap.key = k; save(); return true;
    }
    if (apHas(cur)) S.ap.log[S.ap.key] = cur;
    delete S.counts.afterPrayer;
    S.ap.key = k;
    apPrune();
    save();
    return true;
  }
  function hhmmToMin(s) { var m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : null; }
  function minToHHMM(m) { m = ((m % 1440) + 1440) % 1440; var h = Math.floor(m / 60), mm = m % 60; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; }
  function linkedDefault(gid, P) {
    if (!P) return null;
    if (gid === 'morning') return P.t.sunrise != null ? P.t.sunrise + 10 : null;
    if (gid === 'evening') return P.t.asr != null ? P.t.asr + 20 : null;
    if (gid === 'wake') return P.t.fajr != null ? P.t.fajr + 30 : null;
    return null;
  }
  function effectiveMin(gid, P) {
    var r = S.rem[gid];
    if (r && r.time) return hhmmToMin(r.time);
    var l = linkedDefault(gid, P);
    if (l != null) return l;
    return null;
  }

  function countsOf(gid) { return S.counts[gid] || {}; }
  function doneCount(gid) {
    var c = countsOf(gid), g = BY_ID[gid], n = 0;
    if (!g) return 0;
    g.items.forEach(function (it, i) { if ((c[i] || 0) >= it.c) n++; });
    return n;
  }
  function currentGroup() {
    var P = prayer(), now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
    if (P) {
      if (mins >= P.t.fajr && mins < P.t.asr) return 'morning';
      if (mins >= P.t.asr && mins < P.t.maghrib + 60) return 'evening';
      if (mins >= 21 * 60 || mins < P.t.fajr) return 'sleep';
    } else {
      if (mins >= 4 * 60 && mins < 15 * 60) return 'morning';
      if (mins >= 15 * 60 && mins < 19 * 60) return 'evening';
      if (mins >= 21 * 60 || mins < 4 * 60) return 'sleep';
    }
    return 'morning';
  }

  /* ---------- الصوت: نفس ملفات التطبيق ---------- */
  var NORM_RX = [/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, /[«»\uFDFC\uFDFD"،.:()…\[\];؟!]/g];
  function norm(t) {
    return String(t || '').replace(NORM_RX[0], '').replace(NORM_RX[1], ' ').replace(/\s+/g, ' ').trim();
  }
  function clipId(t) { return (DATA.clips && DATA.clips[norm(t)]) || ''; }
  function isQuran(t) { return !!(DATA.quran && DATA.quran[norm(t)]); }

  var audioEl = null, audioId = null;
  function playClip(id) {
    if (!audioEl) {
      audioEl = new Audio();
      audioEl.preload = 'auto';
      audioEl.addEventListener('ended', function () { audioId = null; syncBtns(); });
      audioEl.addEventListener('pause', syncBtns);
      audioEl.addEventListener('play', syncBtns);
    }
    if (audioId === id && !audioEl.paused) { try { audioEl.pause(); audioEl.currentTime = 0; } catch (e) {} audioId = null; syncBtns(); return; }
    try { audioEl.pause(); } catch (e) {}
    audioId = id;
    audioEl.src = '/assets/adhkar-audio/' + id + '.mp3';
    try { audioEl.load(); } catch (e) {}
    var p = audioEl.play();
    if (p && p.catch) p.catch(function () { toast('دوس تاني عشان المتصفح يسمح بالصوت'); });
    setTimeout(syncBtns, 120);
  }
  function syncBtns() {
    var btns = page ? page.querySelectorAll('[data-say]') : [];
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i], g = BY_ID[curGroup], it = g && g.items[+b.getAttribute('data-say')];
      var id = it ? clipId(it.t) : '';
      var playing = id && audioId === id && audioEl && !audioEl.paused;
      b.textContent = playing ? '⏸' : '🔊';
    }
  }
  function speak(text) {
    if (!('speechSynthesis' in window)) { toast('الصوت مش متاح على الجهاز ده'); return; }
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'ar-SA'; u.rate = 0.92;
      var vs = window.speechSynthesis.getVoices() || [];
      for (var i = 0; i < vs.length; i++) { if (/ar/i.test(vs[i].lang)) { u.voice = vs[i]; break; } }
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }
  function playDhikr(text) {
    if (isQuran(text)) { toast('🔇 الآيات الكريمة للقراءة فقط بدون صوت'); return; }
    var id = clipId(text);
    if (id) { playClip(id); return; }
    speak(text);
  }

  var IC = {
    back: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    reset: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>'
  };

  /* ---------- الرسم ---------- */
  var root, page, view = 'grid', curGroup = null, inited = false;
  var lastScroll = 0, lastKey = '';
  var PREVIEW = !/albassam-iman-app\.github\.io$/.test(location.hostname);

  function el(tag, cls, html) { var d = document.createElement(tag); if (cls) d.className = cls; if (html != null) d.innerHTML = html; return d; }
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function headerCard(title, sub, rightBtn) {
    return '<div class="a2-head"><div class="a2-head-ic">📿</div><div class="a2-head-t">' + esc(title) +
      (sub ? '<div class="a2-head-sub">' + esc(sub) + '</div>' : '') + '</div>' + rightBtn + '</div>';
  }

  function renderGrid() {
    view = 'grid'; curGroup = null;
    var g = BY_ID[currentGroup()] || GROUPS[0];
    var h = headerCard('الأذكار', 'أذكارك اليومية في مكان واحد', '');

    h += '<div class="a2-hero">' +
      '<svg class="a2-hero-moon" viewBox="0 0 24 24" fill="currentColor"><path d="M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5z"/></svg>' +
      '<div class="a2-hero-kicker">حان وقت</div>' +
      '<div class="a2-hero-title">' + esc(g.title) + '</div>' +
      '<div class="a2-hero-sub">' + ar(g.items.length) + ' ذكرًا • ' + esc(g.win) + '</div>' +
      '<button class="a2-hero-cta" data-open="' + g.id + '">ابدأ الأذكار ‹</button></div>';

    var due = dueSet();
    h += '<div class="a2-grid">';
    GROUPS.forEach(function (grp) {
      var dn = doneCount(grp.id), tot = grp.items.length;
      h += '<button class="a2-tile' + (dn >= tot ? ' done' : '') + '" data-open="' + grp.id + '">' +
        (due[grp.id] ? '<span class="a2-due">حان الآن</span>' : '') +
        '<div class="ic">' + grp.emoji + '</div>' +
        '<div class="t">' + esc(grp.title) + '</div>' +
        '<div class="s">' + esc(grp.sub) + '</div>' +
        (dn > 0 ? '<div class="p">' + ar(dn) + ' من ' + ar(tot) + '</div>' : '') +
        '</button>';
    });
    h += '</div>';
    page.innerHTML = h;
    page.scrollTop = 0; lastScroll = 0; lastKey = 'grid';
  }

  function renderGroup(gid) {
    var g = BY_ID[gid]; if (!g) return renderGrid();
    view = 'group'; curGroup = gid;
    var c = countsOf(gid), dn = doneCount(gid), tot = g.items.length;
    var core = BASE.indexOf(gid) !== -1;

    var h = '<div class="a2-ghead"><button class="counter-btn a2-back" data-act="back" aria-label="رجوع">‹</button>' +
      '<div class="a2-gtitle">' + g.emoji + ' ' + esc(g.title) + '</div>' +
      '<div style="width:38px"></div></div>';
    h += '<div class="a2-gmeta">' + (dn ? ar(dn) + ' من ' + ar(tot) + ' مكتمل' : 'لم تبدأ بعد') + ' • ' + esc(g.win) + '</div>';
    h += '<div class="a2-progress"><i style="width:' + Math.round(dn / tot * 100) + '%"></i></div>';
    if (dn >= tot) h += '<div class="a2-done-banner">تمّت ' + esc(g.title) + ' — تقبّل الله 🤍</div>';

    g.items.forEach(function (it, i) {
      var got = c[i] || 0, done = got >= it.c, left = Math.max(0, it.c - got);
      var src = it.s ? '<b>' + esc(it.ch) + '</b> · ' + esc(it.s) : '<b>حصن المسلم</b> — ' + esc(it.ch);
      var hasAudio = core && !isQuran(it.t) && !!clipId(it.t);
      h += '<div class="bassam-card a2-dh' + (done ? ' is-done' : '') + '" data-i="' + i + '">' +
        '<div class="dhikr-text">' + esc(it.t) + '</div>' +
        '<div class="a2-acts">' +
        '<button class="counter-btn primary a2-count" data-inc="' + i + '">' + (done ? '✓ تم' : '<b>' + ar(left) + '</b><span>متبقي</span>') + '</button>' +
        (hasAudio ? '<button class="counter-btn a2-mini" data-say="' + i + '" aria-label="سماع الذكر">🔊</button>' : '') +
        '<button class="counter-btn a2-mini" data-reset="' + i + '" aria-label="إعادة العداد">' + IC.reset + '</button>' +
        '</div></div>';
    });
    var keep = (lastKey === 'group:' + gid) ? lastScroll : 0;
    page.innerHTML = h;
    page.scrollTop = keep;
    lastScroll = keep; lastKey = 'group:' + gid;
    syncBtns();
  }

  /* ---------- التوست ---------- */
  var lastToast = 0;
  function toast(msg) {
    var t = document.getElementById('a2-toast');
    if (!t) { t = el('div', 'a2-toast'); t.id = 'a2-toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(lastToast);
    lastToast = setTimeout(function () { t.classList.remove('show'); }, 3200);
  }

  /* ---------- الإشعارات ---------- */
  function askPerm() {
    if (!('Notification' in window)) return Promise.resolve('unsupported');
    if (Notification.permission === 'granted') return Promise.resolve('granted');
    if (Notification.permission === 'denied') return Promise.resolve('denied');
    try { return Notification.requestPermission(); } catch (e) { return Promise.resolve('denied'); }
  }
  function showNotif(gid) {
    var n = NOTIF[gid] || NOTIF.misc;
    var url = location.origin + '/?section=sec-adhkar&tab=' + gid;
    var opts = {
      body: n.b, icon: '/pwa-192x192.png', badge: '/pwa-192x192.png',
      tag: 'bassam-adhkar2-' + gid, renotify: true, dir: 'rtl', lang: 'ar',
      vibrate: S.sound === false ? [] : [160, 90, 160],
      silent: S.sound === false,
      data: { section: 'sec-adhkar', tab: gid, url: url },
      actions: [{ action: 'open', title: n.a }]
    };
    if (!('Notification' in window) || Notification.permission !== 'granted') { toast('فعّل الإشعارات الأول من إعدادات التطبيق'); return Promise.resolve(false); }
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      return navigator.serviceWorker.ready.then(function (reg) { return reg.showNotification('البسّام — ' + n.t, opts); })
        .then(function () { return true; }).catch(function () { return fallback(); });
    }
    return Promise.resolve(fallback());
    function fallback() {
      try { var nn = new Notification('البسّام — ' + n.t, opts); nn.onclick = function () { window.focus(); openGroup(gid); }; return true; }
      catch (e) { toast('مش قادر يعرض التنبيه على الجهاز ده'); return false; }
    }
  }

  /* ---------- محرك المواعيد ---------- */
  var BASE = ['morning', 'evening', 'afterPrayer', 'sleep'];
  function baseMin(gid, P) {
    if (gid === 'morning') { var l = linkedDefault('morning', P); return l != null ? l : 6 * 60; }
    if (gid === 'evening') { var e = linkedDefault('evening', P); return e != null ? e : 16 * 60 + 30; }
    if (gid === 'sleep') return 22 * 60;
    return null;
  }
  function targetsForToday() {
    var P = prayer(), out = [];
    BASE.forEach(function (gid) {
      if (gid === 'afterPrayer') {
        if (!P) return;
        PRAYERS.forEach(function (p) { if (P.t[p] != null) out.push({ gid: gid, key: 'afterPrayer:' + p, min: P.t[p] + 10 }); });
        return;
      }
      var m = baseMin(gid, P);
      if (m != null) out.push({ gid: gid, key: gid, min: m });
    });
    return out;
  }
  function dueSet() {
    var P = prayer(), now = new Date(), mins = now.getHours() * 60 + now.getMinutes(), out = {};
    var fajr = P ? P.t.fajr : 4 * 60, asr = P ? P.t.asr : 15 * 60;
    if (mins >= fajr && mins < 12 * 60) out.morning = 1;
    if (mins >= asr && mins < 21 * 60) out.evening = 1;
    if (mins >= 21 * 60 || mins < fajr) out.sleep = 1;
    if (P) { PRAYERS.forEach(function (p) { var m = P.t[p]; if (m != null && mins >= m && mins < m + 30) out.afterPrayer = 1; }); }
    return out;
  }
  function refreshDue() {
    if (!page || view !== 'grid') return;
    var due = dueSet();
    var tiles = page.querySelectorAll('.a2-tile');
    for (var i = 0; i < tiles.length; i++) {
      var id = tiles[i].getAttribute('data-open'), has = tiles[i].querySelector('.a2-due');
      if (due[id] && !has) tiles[i].appendChild(el('span', 'a2-due', 'حان الآن'));
      else if (!due[id] && has && has.parentNode) has.parentNode.removeChild(has);
    }
  }
  function tick() {
    rollover();
    refreshDue();
    var now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
    var list = targetsForToday();
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (S.fired[t.key] === S.day) continue;
      if (mins >= t.min && mins - t.min <= 60) { S.fired[t.key] = S.day; save(); showNotif(t.gid); break; }
    }
  }

  /* ---------- الإظهار ---------- */
  function metrics() {
    var nav = document.querySelector('.bottom-nav');
    var head = document.querySelector('.bassam-header');
    document.documentElement.style.setProperty('--a2-navh', Math.round(nav ? nav.getBoundingClientRect().height : 64) + 'px');
    document.documentElement.style.setProperty('--a2-top', Math.round(head ? head.getBoundingClientRect().height : 0) + 'px');
  }
  var HD = 0;
  function pushH(st) { try { history.pushState(st, ''); HD++; } catch (e) {} }
  function open(v, gid) {
    metrics();
    root.classList.add('a2-open');
    if (v === 'group' && gid) { renderGroup(gid); pushH({ bsm: 'a2', v: 'group', gid: gid }); }
    else { renderGrid(); if (HD === 0) pushH({ bsm: 'a2', v: 'grid' }); }
  }
  function openGroup(gid) { open('group', gid); }
  function close() {
    root.classList.remove('a2-open'); view = 'grid'; curGroup = null;
    if (audioEl) { try { audioEl.pause(); } catch (e) {} }
    if (HD > 0) { var d = HD; HD = 0; try { history.go(-d); } catch (e) {} }
  }
  function onPop(e) {
    var s = e.state || {};
    if (!document.getElementById('sec-adhkar') || !root || !root.classList.contains('a2-open')) { HD = 0; return; }
    if (s.bsm === 'a2') {
      HD = (s.v === 'group') ? 1 : 0;
      if (s.v === 'group' && BY_ID[s.gid]) { view = 'group'; curGroup = s.gid; renderGroup(s.gid); }
      else { view = 'grid'; curGroup = null; renderGrid(); }
      return;
    }
    if (view === 'group') { HD = 0; view = 'grid'; curGroup = null; renderGrid(); pushH({ bsm: 'a2', v: 'grid' }); return; }
    HD = 0; close();
  }

  function bind() {
    page.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-open],[data-act],[data-inc],[data-reset],[data-say],[data-quran]') : null;
      if (!t) return;
      if (t.hasAttribute('data-open')) { openGroup(t.getAttribute('data-open')); return; }
      if (t.hasAttribute('data-quran')) { toast('🔇 الآيات الكريمة للقراءة فقط بدون صوت'); return; }
      if (t.hasAttribute('data-act')) {
        var a = t.getAttribute('data-act');
        if (a === 'back') { if (HD > 0) { try { history.back(); } catch (e) { if (view === 'group') renderGrid(); else close(); } } else if (view === 'group') renderGrid(); else close(); }
        return;
      }
      if (t.hasAttribute('data-inc')) {
        var i = +t.getAttribute('data-inc'), g = BY_ID[curGroup]; if (!g) return;
        var c = S.counts[curGroup] || (S.counts[curGroup] = {});
        var cur = c[i] || 0, max = g.items[i].c;
        if (cur < max) { c[i] = cur + 1; save(); renderGroup(curGroup); }
        return;
      }
      if (t.hasAttribute('data-reset')) {
        var ri = +t.getAttribute('data-reset');
        var cc = S.counts[curGroup] || (S.counts[curGroup] = {});
        cc[ri] = 0; save(); renderGroup(curGroup); return;
      }
      if (t.hasAttribute('data-say')) {
        var si = +t.getAttribute('data-say'), sg = BY_ID[curGroup];
        if (sg) playDhikr(sg.items[si].t);
        return;
      }
    });
  }

  function mount() {
    if (inited) return;
    inited = true;
    root = el('div', ''); root.id = 'a2-root';
    page = el('div', 'a2-page');
    root.appendChild(page);
    document.body.appendChild(root);
    bind();
    page.addEventListener('scroll', function () { lastScroll = page.scrollTop; }, { passive: true });
    lastKey = ''; lastScroll = 0;
    metrics();
    window.addEventListener('resize', metrics);
  }

  var closeTimer = null;
  function sync() {
    var sec = document.getElementById('sec-adhkar');
    var openNow = root && root.classList.contains('a2-open');
    if (sec && !openNow) {
      mount();
      if (lastKey === 'grid') { open('grid'); return; }
      if (lastKey.indexOf('group:') === 0) { openGroup(lastKey.slice(6)); return; }
      var tab = Q0.get('tab');
      if (tab && BY_ID[tab]) openGroup(tab);
      else open('grid');
    } else if (!sec && openNow) {
      if (closeTimer) return;
      closeTimer = setTimeout(function () {
        closeTimer = null;
        if (!document.getElementById('sec-adhkar')) close();
      }, 1200);
    }
    if (document.getElementById('sec-home')) scrapePrayer();
  }

  function boot() {
    window.addEventListener('popstate', onPop);
    apSync();
    save();
    mount();
    sync();
    new MutationObserver(function () { sync(); }).observe(document.documentElement, { childList: true, subtree: true });
    setInterval(tick, 30000);
    setTimeout(tick, 4000);
    setInterval(function () { if (document.getElementById('sec-home')) scrapePrayer(); }, 120000);
    document.addEventListener('click', function (ev) {
      var nav = ev.target && ev.target.closest ? ev.target.closest('.nav-item') : null;
      if (!nav) return;
      if ((nav.textContent || '').indexOf('الأذكار') === -1 && root.classList.contains('a2-open')) { close(); lastKey = ''; lastScroll = 0; }
    }, true);
    if (navigator.serviceWorker) {
      navigator.serviceWorker.addEventListener('message', function (ev) {
        var d = ev.data || {};
        if (d.type === 'BASSAM_NOTIFICATION_CLICK' && d.section === 'sec-adhkar' && d.tab && BY_ID[d.tab]) {
          setTimeout(function () { openGroup(d.tab); }, 300);
        }
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

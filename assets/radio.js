/* قسم «الإذاعة» — ملف مستقل. بيرسم نفسه جوه عنصر section يبعته التطبيق (window.BsmRadioRef).
   محطة واحدة: إذاعة القرآن الكريم من القاهرة. مفيش أي تعديل على باقي التطبيق.
   البث الأساسي: لينك RadioJar (mp3، استهلاك نت أقل). الاحتياطي: لينك البث الرسمي بتاع الهيئة (HLS). */
(function () {
  'use strict';

  // الترتيب مهم: الأول الأساسي، ولو وقف بنجرّب اللي بعده لوحده
  var SOURCES = [
    { url: 'https://stream.radiojar.com/8s5u5tpdtwzuv', hls: false },
    { url: 'https://service.webvideocore.net/CL1olYogIrDWvwqiIKK7eCxOS4PStqG9DuEjAr2ZjZQtvS3d4y9r0cvRhvS17SGN/a_7a4vuubc6mo8.m3u8', hls: true }
  ];
  var NAME = 'إذاعة القرآن الكريم';
  var SUB = 'بث مباشر من القاهرة';
  var LOAD_TIMEOUT = 45000;

  var el = null;              // عنصر القسم اللي التطبيق بيبعته
  var media = null;           // مشغل واحد بيفضل شغال حتى لو اتنقلت لقسم تاني
  var hls = null;             // مشغل hls.js للينك الرسمي (لو المتصفح مش بيدعمه لوحده)
  var si = 0;                 // رقم اللينك اللي بنحاول نشغله دلوقتي
  var state = 'idle';         // idle | loading | playing | error
  var watch = 0;
  var attempt = 0;            // رقم المحاولة الحالية (عشان ما نتنقلش للينك اللي بعده مرتين)
  var failed = -1;            // آخر محاولة فشلت
  var retries = 0;            // محاولات نفس اللينك قبل ما نروح للاحتياطي
  var dry = 0;                // كام مرة لقينا الصوت واقف وهو المفروض شغال
  var lastPos = 0;            // آخر مكان وصل له الصوت
  var realPlay = false;       // المشغل نفسه بيرن، مش التطبيق شايل الصوت عنه
  var nativeMode = false;     // 1.6.9: الإذاعة شغالة على المشغل الأصلي (صوت واحد مضمون + يكمّل بره التطبيق)

  /* 1.6.7: الراديو بياخد الصوت لوحده — نقفل مشغل التلاوة (الأصلي أو بتاع الصفحة) قبل ما نبدأ.
     من غير ده، المشغل الأصلي بيفضل ماسك audio focus والصوت بيطلع ساكت في الـWebView. */
  /* 1.6.9: الإذاعة على المشغل الأصلي — نفس مسار الراديو في الخدمة (isRecitation=false) */
  function nativeStateOf() { try { return +window.AlbassamApp.nativeState(); } catch (e) { return -1; } }
  function nativePlayRadio() {
    try {
      var A = window.AlbassamApp;
      if (!A || !A.mediaPlay) return false;
      A.mediaPlay(SOURCES[0].url);
      nativeMode = true;
      return true;
    } catch (e) { return false; }
  }
  function nativeRadioPlaying() {
    try {
      var j = JSON.parse(window.AlbassamApp.position() || 'null');
      return !!(j && j.playing === 1);
    } catch (e) { return false; }
  }
  function nativeRadioStop() {
    try { if (window.AlbassamApp && window.AlbassamApp.mediaStop) window.AlbassamApp.mediaStop(); } catch (e) {}
    nativeMode = false;
  }

  function releaseOthers() {
    /* 1.6.8: لازم نقفل المشغل بالكامل (مش بس لو ظاهر إنه شغال)، لأن مؤقتات المشغل
       الأصلي بتفضل تعيد المحاولة وتاخد audio focus تاني — والراديو بيطلع ساكت.
       BassamPlayer.stop() بيصفّر الحالة ومؤقتات الخدمة، وبعدها mediaStop للتأكيد. */
    try {
      var P = window.BassamPlayer;
      if (P && P.releaseForRadio) P.releaseForRadio();               /* mediaSession + الصفحة + الخدمة */
      else if (P && P.stop && (P.isNative && P.isNative() || P.isOpen && P.isOpen() || P.isPlaying && P.isPlaying())) P.stop();
    } catch (e) {}
    try { if (window.AlbassamApp && window.AlbassamApp.mediaStop) window.AlbassamApp.mediaStop(); } catch (e) {}
  }

  var CSS = '' +
    '#sec-radio{overflow-x:clip;max-width:100%}' +
    '#rd{direction:rtl;text-align:center;overflow:hidden;box-sizing:border-box}' +
    '#rd .rd-head{display:flex;align-items:center;justify-content:center;gap:8px;font-weight:700;font-size:18px;color:var(--primary)}' +
    '#rd .rd-sub{font-size:13px;color:var(--text-soft);margin-top:5px}' +
    '#rd .rd-stage{display:flex;flex-direction:column;align-items:center;margin:20px 0 4px}' +
    '#rd .rd-play{width:88px;height:88px;border-radius:50%;border:0;cursor:pointer;display:flex;align-items:center;justify-content:center;' +
    'background:var(--primary);color:#fff;box-shadow:0 6px 18px rgba(13,92,74,.28);transition:transform .15s,background .2s;' +
    'font-family:inherit;padding:0;outline:none}' +
    '#rd .rd-play:active{transform:scale(.94)}' +
    '#rd .rd-play svg{display:block;width:34px;height:34px;fill:currentColor}' +
    '#rd .rd-play.rd-loading{background:var(--primary-soft)}' +
    '#rd .rd-spin{width:28px;height:28px;border-radius:50%;border:3px solid rgba(255,255,255,.45);border-top-color:#fff;animation:rdspin .9s linear infinite}' +
    '@keyframes rdspin{to{transform:rotate(360deg)}}' +
    '#rd .rd-status{font-size:13px;color:var(--text-soft);min-height:20px;line-height:20px;margin-top:14px}' +
    '#rd .rd-status.rd-err{color:#b3261e;font-weight:600}' +
    '#rd .rd-live{display:none;align-items:center;justify-content:center;gap:6px;font-size:12px;font-weight:700;color:var(--primary);margin-top:14px}' +
    '#rd.rd-on .rd-live{display:flex}' +
    '#rd.rd-on .rd-status{display:none}' +
    '#rd .rd-dot{width:8px;height:8px;border-radius:50%;background:#e0342a;animation:rdpulse 1.4s ease-in-out infinite}' +
    '@keyframes rdpulse{0%,100%{opacity:1}50%{opacity:.25}}' +
    '#rd .rd-hero{position:relative;border-radius:16px;overflow:hidden;margin:2px 0 14px;line-height:0;' +
    'box-shadow:inset 0 0 0 1px rgba(13,92,74,.10),0 3px 12px rgba(13,92,74,.10)}' +
    '#rd .rd-hero img{display:block;width:100%;height:198px;object-fit:cover;object-position:center 58%;' +
    'filter:saturate(1.05) contrast(1.03) brightness(1.01)}' +
    '#rd .rd-hero::after{content:"";position:absolute;inset:0;pointer-events:none;' +
    'background:linear-gradient(to top,var(--card) 0%,rgba(0,0,0,0) 18%),' +
    'linear-gradient(to right,var(--card) 0%,rgba(0,0,0,0) 6%),' +
    'linear-gradient(to left,var(--card) 0%,rgba(0,0,0,0) 6%)}' +
    '[data-theme=dark] #rd .rd-hero img{filter:brightness(.82) saturate(.92) contrast(1.02)}' +
    '[data-theme=dark] #rd .rd-hero::after{background:linear-gradient(to top,var(--card) 0%,rgba(0,0,0,0) 34%),' +
    'linear-gradient(to right,var(--card) 0%,rgba(0,0,0,0) 10%),' +
    'linear-gradient(to left,var(--card) 0%,rgba(0,0,0,0) 10%)}' +
    '[data-theme=dark] #rd .rd-hero{box-shadow:inset 0 0 0 1px rgba(255,255,255,.07),0 3px 12px rgba(0,0,0,.35)}' +
    '[data-theme=dark] #rd .rd-play{box-shadow:0 6px 18px rgba(0,0,0,.45)}';

  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function frame() {
    if (!el) return;
    if (!document.getElementById('rd-css')) {
      var st = document.createElement('style'); st.id = 'rd-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    el.innerHTML = '<div id="rd" class="bassam-card p-5 mb-4">' +
      '<div class="rd-hero"><img src="/assets/radio-hero.webp" alt="إذاعة القرآن الكريم من القاهرة" loading="lazy" decoding="async"></div>' +
      '<div class="rd-head">📻 ' + esc(NAME) + '</div>' +
      '<div class="rd-sub">' + esc(SUB) + '</div>' +
      '<div class="rd-stage"><button type="button" class="rd-play" id="rd-btn" aria-label="تشغيل"></button></div>' +
      '<div class="rd-status" id="rd-status"></div>' +
      '<div class="rd-live"><span class="rd-dot"></span>مباشر</div>' +
      '</div>';
    var b = el.querySelector('#rd-btn');
    if (b) b.onclick = toggle;
  }

  function render() {
    if (!el) return;
    var root = el.querySelector('#rd'), b = el.querySelector('#rd-btn'), s = el.querySelector('#rd-status');
    if (!root || !b || !s) return;
    root.classList.toggle('rd-on', state === 'playing');
    b.classList.toggle('rd-loading', state === 'loading');
    if (state === 'loading') {
      b.innerHTML = '<span class="rd-spin"></span>';
      b.setAttribute('aria-label', 'بيحمّل');
    } else if (state === 'playing') {
      b.innerHTML = ICON_PAUSE;
      b.setAttribute('aria-label', 'إيقاف');
    } else {
      b.innerHTML = ICON_PLAY;
      b.setAttribute('aria-label', 'تشغيل');
    }
    s.classList.toggle('rd-err', state === 'error');
    s.textContent = state === 'loading' ? 'بيحمّل البث...' : state === 'error' ? 'البث مش متاح دلوقتي' : '';
    try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = state === 'playing' ? 'playing' : 'paused'; } catch (e) {}
  }

  function setState(n) {
    state = n;
    render();
  }

  function clearWatch() { if (watch) { clearTimeout(watch); watch = 0; } }

  function armWatch() {
    clearWatch();
    watch = setTimeout(function () { if (state === 'loading') fail(); }, LOAD_TIMEOUT);
  }

  function destroyHls() {
    if (!hls) return;
    var h = hls; hls = null;
    try { h.destroy(); } catch (e) {}
  }

  function ensureMedia() {
    if (media) return media;
    var m = document.createElement('video');
    m.setAttribute('playsinline', '');
    m.setAttribute('webkit-playsinline', '');
    m.setAttribute('aria-hidden', 'true');
    m.preload = 'none';
    m.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none;';
    m.addEventListener('playing', function () { clearWatch(); retries = 0; dry = 0; lastPos = media ? media.currentTime : 0; setState('playing'); });
    m.addEventListener('pause', function () { if (state === 'playing') setState('idle'); });
    m.addEventListener('error', function () { fail(); });
    try { document.body.appendChild(m); } catch (e) {}
    media = m;
    return m;
  }

  function nativeHls(m) {
    try { return !!m.canPlayType('application/vnd.apple.mpegurl'); } catch (e) { return false; }
  }

  // بنجرّب اللينك اللي رقمه i، ولو فشل بنروح للي بعده
  function startSource(i) {
    si = i;
    var my = ++attempt;
    if (i >= SOURCES.length) { destroyHls(); setState('error'); return; }
    var s = SOURCES[i];
    releaseOthers();
    var m = ensureMedia();
    destroyHls();
    setState('loading');
    try { m.pause(); } catch (e) {}
    try { m.removeAttribute('src'); m.load(); } catch (e) {}
    var started = false;
    if (s.hls) {
      if (nativeHls(m)) {
        m.src = s.url;
        started = true;
      } else if (window.Hls && window.Hls.isSupported && window.Hls.isSupported()) {
        var H = window.Hls;
        var h = new H({ enableWorker: true });
        hls = h;
        h.on(H.Events.ERROR, function (ev, d) {
          if (h !== hls) return;          // مشغل قديم اتقفل
          if (d && d.fatal) fail();
        });
        h.loadSource(s.url);
        h.attachMedia(m);
        started = true;
      }
    } else {
      m.src = s.url;
      started = true;
    }
    if (!started) { startSource(i + 1); return; }
    try {
      var p = m.play();
      if (p && typeof p.catch === 'function') p.catch(function () { if (my === attempt) fail(); });
    } catch (e) { fail(); return; }
    armWatch();
  }

  // اللينك الحالي فشل: بنجرّب نفس اللينك تاني الأول (القطع غالباً لحظة)، وبعدها بنروح للاحتياطي
  function fail() {
    if (failed === attempt) return;
    failed = attempt;
    clearWatch();
    if (retries < 2) {
      retries++;
      var again = si;
      setTimeout(function () { startSource(again); }, 700);
      return;
    }
    retries = 0;
    var next = si + 1;
    setTimeout(function () { startSource(next); }, 1500);
  }

  // بندقق كل شوية: لو المفروض شغال والصوت مش بيتقدم، يبقى واقف فعلاً ونعيد توصيله
  function checkDry() {
    if (!media || state !== 'playing') { dry = 0; return; }
    var t = media.currentTime;
    if (t > 0) realPlay = true;
    if (!realPlay) { dry = 0; return; }   // التطبيق شايل الصوت: مش إحنا اللي بنشغل
    if (t > lastPos + 0.05) { lastPos = t; dry = 0; return; }
    dry++;
    if (dry >= 4) {
      dry = 0;
      lastPos = 0;
      fail();
    }
  }

  setInterval(checkDry, 3000);

  // البث مش متاح؟ بنحاول لوحدنا من الأول، مش بنستنى المستخدم يدوس تاني
  function autoRetry() {
    if (state !== 'error') return;
    retries = 0;
    failed = -1;
    startSource(0);
  }

  window.addEventListener('online', autoRetry);
  setInterval(autoRetry, 15000);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (state === 'playing' && media && media.paused) {
      try {
        var p = media.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } catch (e) {}
    }
  });

  function meta() {
    if (!('mediaSession' in navigator)) return;
    try {
      if (window.MediaMetadata) {
        navigator.mediaSession.metadata = new window.MediaMetadata({
          title: NAME,
          artist: 'البسّام',
          album: SUB,
          artwork: [
            { src: location.origin + '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: location.origin + '/pwa-512x512.png', sizes: '512x512', type: 'image/png' }
          ]
        });
      }
      navigator.mediaSession.setActionHandler('play', play);
      navigator.mediaSession.setActionHandler('pause', pause);
      navigator.mediaSession.setActionHandler('stop', pause);
    } catch (e) {}
  }

  function play() {
    releaseOthers();
    /* 1.6.9: نجرب المشغل الأصلي الأول — صوت واحد مضمون ويكمّل بره التطبيق */
    if (nativePlayRadio()) {
      setState('loading');
      var tries = 0;
      var t = setInterval(function () {
        if (!nativeMode) { clearInterval(t); return; }
        tries++;
        if (nativeRadioPlaying() || nativeStateOf() === 2) {
          clearInterval(t);
          realPlay = false;
          setState('playing');
          return;
        }
        if (tries >= 3) {                 /* ٦ ثواني بدون تشغيل → نرجع للصفحة */
          clearInterval(t);
          nativeRadioStop();
          startSource(si);
        }
      }, 2000);
      return;
    }
    var m = ensureMedia();
    meta();
    if (state === 'error') { startSource(0); return; }
    if (si < SOURCES.length && (hls || m.src)) {
      // نفس اللينك اللي كان شغال: نكمل عليه
      var my = attempt;
      setState('loading');
      try {
        var p = m.play();
        if (p && typeof p.catch === 'function') p.catch(function () { if (my === attempt) fail(); });
      } catch (e) { fail(); return; }
      armWatch();
      return;
    }
    startSource(si);
  }

  function pause() {
    clearWatch();
    if (nativeMode) { nativeRadioStop(); setState('idle'); return; }
    if (media) { try { media.pause(); } catch (e) {} }
    setState('idle');
  }

  function toggle() {
    if (state === 'playing' || state === 'loading') pause(); else play();
  }

  /* عشان مشغل التلاوة يقدر يوقف الراديو لما يبدأ هو (مش صوتين مع بعض) */
  /* ضمانة إضافية: أي ضغطة على زرار التشغيل بتقفل المشغل التاني، حتى لو الربط المباشر اتوه */
  try {
    document.addEventListener('click', function (e) {
      var t = e && e.target;
      while (t && t !== document) {
        if (t.className && ('' + t.className).indexOf('rd-play') >= 0) { releaseOthers(); return; }
        t = t.parentNode;
      }
    }, true);
  } catch (e) {}

  window.BsmRadioStop = function () { try { pause(); } catch (e) {} };
  window.BsmRadioPlaying = function () { return state === 'playing' || state === 'loading'; };

  window.BsmRadioRef = function (node) {
    if (!node) { el = null; return; }   // الصوت بيكمل شغال لو اتنقلت لقسم تاني
    releaseOthers();                    /* 1.6.9: أول ما قسم الإذاعة يتفتح، المشغل التاني يقفل */
    el = node;
    frame();
    render();
  };
})();

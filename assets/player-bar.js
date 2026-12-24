/* مشغل مشترك: شاشة كاملة + شريط مصغّر. أي قسم يستخدمه عبر window.BassamPlayer */
(function () {
  'use strict';
  if (window.BassamPlayer) return;

  var audio = new Audio();          /* وضع الملف الواحد (سورة كاملة أو تسجيل نادر) */
  audio.preload = 'auto';

  /* وضع الآيات: Web Audio وملفات الآيات بتتجدول ورا بعض من غير أي فراغ */
  var ctx = null, gain = null;
  var bufCache = {}, chain = [], chainEnd = 0, nextIdx = 0, wantPlay = false, pendingOffset = 0, tickTimer = null, pumping = false;
  var AHEAD = 6, CACHE_MAX = 24;

  var ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var ICON_DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  var ICON_NEXT = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 5.5v13l9-6.5z"/><rect x="16" y="5" width="3" height="14" rx="1"/></svg>';
  var ICON_PREV = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 5.5v13l-9-6.5z"/><rect x="5" y="5" width="3" height="14" rx="1"/></svg>';
  var ICON_REPEAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3l3 3-3 3"/><path d="M20 6H8a4 4 0 00-4 4v1"/><path d="M7 21l-3-3 3-3"/><path d="M4 18h12a4 4 0 004-4v-1"/></svg>';
  var ICON_EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>';
  var ICON_EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 6.1A9.9 9.9 0 0112 6c6.4 0 10 6 10 6a17.6 17.6 0 01-3.4 4"/><path d="M6.3 7.9A17.4 17.4 0 002 12s3.6 6 10 6a10 10 0 003.5-.6"/><path d="M9.9 10.1a3 3 0 004.2 4.2"/></svg>';
  /* 1.6.11: أيقونتان لحالة الانتظار والفشل — الزرار بيفضل على حالة واحدة طول التحميل */
  var ICON_SPIN = '<svg class="bp-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 3a9 9 0 019 9"/><path d="M12 21a9 9 0 01-9-9" opacity=".25"/></svg>';
  var ICON_RETRY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 10-2.6 5.9"/><path d="M20 5.5V12h-6.2"/></svg>';
  (function () {
    if (document.getElementById('bp-spin-css')) return;
    var st = document.createElement('style');
    st.id = 'bp-spin-css';
    st.textContent = '@keyframes bpSpin{to{transform:rotate(360deg)}}' +
      '.bp-spin{animation:bpSpin .9s linear infinite;transform-origin:50% 50%}' +
      '.bfp-play.bp-busy,.bp-toggle.bp-busy{opacity:.9}' +
      '.bfp-play.bp-err,.bp-toggle.bp-err{color:#e6b455}';
    (document.head || document.documentElement).appendChild(st);
  })();

  var full = null, mini = null, current = null, loop = false, textShown = true;
  var pushed = false, selfPop = false;
  var fStatus, fRetry;
  var fTitle, fSheikh, fChips, fText, fFill, fCur, fRem, fPlay, fRepeat, fEye, fTextWrap, fAyah, fHero, fHeroTitle, fHeroSheikh, fAvatar;

  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function ayahMode() { return !!(current && current.ayahs && current.ayahs.length); }
  function fileMode() { return !!current && !ayahMode(); }

  /* ---------- Web Audio (وضع الآيات) ---------- */
  function ac() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      gain = ctx.createGain();
      gain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  var dlCacheP = null;
  function netBuf(url) {
    return fetch(url, { mode: 'cors' }).then(function (r) { if (!r.ok) throw new Error('bad'); return r.arrayBuffer(); });
  }
  function dlBuf(url) {
    if (!(window.caches && caches.open)) return netBuf(url);
    if (!dlCacheP) dlCacheP = caches.open(DL_CACHE);
    return dlCacheP.then(function (c) { return c.match(url); }).then(function (hit) {
      return hit ? hit.arrayBuffer() : netBuf(url);
    }).catch(function () { return netBuf(url); });
  }

  var inflight = {};
  function getBuf(i) {
    if (bufCache[i]) return Promise.resolve(bufCache[i]);
    if (inflight[i]) return inflight[i];
    var a = current.ayahs[i];
    if (!a) return Promise.resolve(null);
    inflight[i] = dlBuf(a.url)
      .then(function (ab) { return ab; })
      .then(function (ab) {
        var c = ac();
        if (!c) return null;
        return new Promise(function (res, rej) { c.decodeAudioData(ab, res, rej); });
      })
      .then(function (buf) { bufCache[i] = buf; delete inflight[i]; pruneCache(); return buf; })
      .catch(function () { delete inflight[i]; return null; });
    return inflight[i];
  }

  /* تحميل مسبق متوازي: بنسحب كذا آية قدام في نفس الوقت عشان مايحصلش فراغ
     لو النت بطيء. أول ما الجاية تخلص تحميل، بنحاول نجدول تاني. */
  var FETCH_PAR = 4;
  function prefetch() {
    if (!ayahMode()) return;
    var from = nextIdx, last = Math.min(current.ayahs.length - 1, nextIdx + AHEAD - 1);
    var started = 0;
    for (var k = from; k <= last && started < FETCH_PAR; k++) {
      if (bufCache[k] || inflight[k]) continue;
      started++;
      (function (idx) {
        getBuf(idx).then(function (b) { if (b && wantPlay && idx === nextIdx) pump(); });
      })(k);
    }
  }

  function pruneCache() {
    var keys = Object.keys(bufCache).map(Number).sort(function (a, b) { return a - b; });
    while (keys.length > CACHE_MAX) { var k = keys.shift(); if (k < (current.ai || 0) - 2) delete bufCache[k]; else break; }
  }

  function aheadCount() {
    if (!ctx) return 0;
    var now = ctx.currentTime, n = 0;
    for (var i = 0; i < chain.length; i++) if (chain[i].start + chain[i].dur > now) n++;
    return n;
  }

  /* بيجدول الآيات ورا بعض: بداية كل آية = نهاية اللي قبلها.
     مش بنبدأ آية إلا وهي جاهزة في الذاكرة، عشان مايبقاش فيه فراغ في النص. */
  function pump() {
    if (!wantPlay || !ayahMode() || pumping) return;
    prefetch();
    if (nextIdx >= current.ayahs.length) return;
    if (aheadCount() >= AHEAD) return;
    var i = nextIdx;
    var buf = bufCache[i];
    if (!buf) return;
    pumping = true;
    var c = ac();
    if (!c) { pumping = false; return; }
    var off = pendingOffset || 0;
    pendingOffset = 0;
    var start = Math.max(c.currentTime + 0.06, chainEnd);
    var src = c.createBufferSource();
    src.buffer = buf;
    src.connect(gain);
    src.start(start, off);
    chain.push({ i: i, start: start, dur: buf.duration - off, node: src });
    chainEnd = start + (buf.duration - off);
    nextIdx = i + 1;
    pumping = false;
    pump();
  }

  /* قبل ما نبدأ: نستنى أول آيتين يبقوا جاهزين (بحد أقصى 4 ثواني) */
  function prewarm(from, need) {
    var idx = [];
    for (var k = from; k < from + need && k < current.ayahs.length; k++) idx.push(k);
    var waiters = idx.map(function (k) { return getBuf(k).catch(function () { return null; }); });
    return Promise.race([
      Promise.all(waiters),
      new Promise(function (res) { setTimeout(res, 4000); })
    ]);
  }

  function stopNodes() {
    for (var i = 0; i < chain.length; i++) { try { chain[i].node.stop(0); } catch (e) {} }
    chain = []; chainEnd = 0;
  }

  function pos() {
    if (!ctx) return null;
    var now = ctx.currentTime, best = null;
    for (var i = 0; i < chain.length; i++) {
      var c = chain[i];
      if (c.start <= now + 0.001 && now < c.start + c.dur) { best = c; break; }
    }
    if (!best && chain.length) {
      best = chain[chain.length - 1];
      if (now < best.start) return { i: best.i, offset: 0, dur: best.dur, ratio: 0 };
      return { i: best.i, offset: best.dur, dur: best.dur, ratio: 1 };
    }
    if (!best) return null;
    return { i: best.i, offset: now - best.start, dur: best.dur, ratio: Math.min(1, (now - best.start) / best.dur) };
  }

  function startTick() {
    if (tickTimer) return;
    tickTimer = setInterval(function () {
      if (!ayahMode() || !wantPlay) return;
      var p = pos();
      if (p) {
        if (current.ai !== p.i) { current.ai = p.i; paintTrack(); }
        if (fFill) fFill.style.width = Math.round(p.ratio * 100) + '%';
        if (fCur) fCur.textContent = fmt(p.offset);
        if (fRem) fRem.textContent = '-' + fmt(Math.max(0, p.dur - p.offset));
        if (mini) { var mp = mini.querySelector('.bp-progress span'); if (mp) mp.style.width = Math.round(p.ratio * 100) + '%'; }
      }
      if (wantPlay) pump();          /* إعادة تعبئة مستمرة: من غيرها الجدولة بتقف بعد AHEAD آية */
      if (ctx && ctx.currentTime > chainEnd + 0.4 && nextIdx >= current.ayahs.length && aheadCount() === 0) {
        wantPlay = false; paint(); paintTrack();
      }
    }, 120);
  }

  function ayahPlay(i, offset) {
    if (!ayahMode()) return;
    var c = ac();
    if (!c) return;
    stopNodes();
    if (i < 0) i = current.ayahs.length - 1;
    if (i >= current.ayahs.length) i = 0;
    current.ai = i;
    nextIdx = i;
    pendingOffset = offset || 0;
    wantPlay = true;
    startTick();
    paintTrack(); paint();
    pump();
  }

  function ayahPause() {
    if (!ayahMode()) return;
    var p = pos();
    wantPlay = false;
    stopNodes();
    if (p) { nextIdx = p.i; pendingOffset = p.offset; current.ai = p.i; }
    paint();
  }

  function ayahResume() {
    if (!ayahMode()) return;
    wantPlay = true;
    startTick();
    pump();
    paint();
  }

  function ayahSeek(ratio) {
    if (!ayahMode()) return;
    var p = pos();
    if (!p) return;
    ayahPlay(p.i, Math.max(0, Math.min(0.99, ratio)) * p.dur);
  }

  /* ---------- واجهة ---------- */
  function buildMini() {
    if (mini) return;
    mini = document.createElement('div');
    mini.id = 'bsm-player-bar';
    mini.setAttribute('role', 'button');
    mini.innerHTML =
      '<div class="bp-progress"><span></span></div>' +
      '<div class="bp-row">' +
        '<img class="bp-logo" src="/icon.svg" alt="" />' +
        '<div class="bp-texts"><div class="bp-title">—</div><div class="bp-sub">—</div></div>' +
        '<button class="bp-btn bp-toggle" aria-label="تشغيل أو إيقاف">' + ICON_PLAY + '</button>' +
        '<button class="bp-btn bp-close" aria-label="إغلاق المشغل">' + ICON_CLOSE + '</button>' +
      '</div>';
    document.body.appendChild(mini);
    mini.querySelector('.bp-texts').addEventListener('click', expand);
    mini.querySelector('.bp-logo').addEventListener('click', expand);
    mini.querySelector('.bp-toggle').addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
    mini.querySelector('.bp-close').addEventListener('click', function (e) { e.stopPropagation(); stop(); });
    placeMini();
    window.addEventListener('resize', placeMini);
  }

  function buildFull() {
    if (full) return;
    full = document.createElement('div');
    full.id = 'bsm-player-full';
    full.innerHTML =
      '<div class="bfp-inner">' +
        '<div class="bfp-top">' +
          '<button class="bfp-collapse" aria-label="تصغير المشغل">' + ICON_DOWN + '</button>' +
          '<div class="bfp-avatar"><img src="/icon.svg" alt="" /></div>' +
        '</div>' +
        '<h2 class="bfp-title">—</h2>' +
        '<div class="bfp-sheikh">—</div>' +
        '<div class="bfp-status"></div>' +
        '<button class="bfp-retry" style="display:none;margin:-2px auto 10px;padding:8px 18px;border:0;border-radius:999px;background:#0d5c4a;color:#fff;font:600 13px Tajawal,sans-serif;cursor:pointer">إعادة المحاولة</button>' +
        '<div class="bfp-chips"></div>' +
        '<div class="bfp-hero"><div class="bfp-hero-logo"><img src="/icon.svg" alt="" /></div><div class="bfp-hero-title">—</div><div class="bfp-hero-sheikh">—</div></div>' +

        '<div class="bfp-seek"><div class="bfp-fill"><span class="bfp-thumb"></span></div></div>' +
        '<div class="bfp-times"><span class="bfp-rem" dir="ltr">-0:00</span><span class="bfp-cur" dir="ltr">0:00</span></div>' +
        '<div class="bfp-controls">' +
          '<button class="bfp-c bfp-repeat" aria-label="تكرار">' + ICON_REPEAT + '</button>' +
          '<button class="bfp-c bfp-next" aria-label="التالي">' + ICON_NEXT + '</button>' +
          '<button class="bfp-c bfp-play" aria-label="تشغيل أو إيقاف">' + ICON_PLAY + '</button>' +
          '<button class="bfp-c bfp-prev" aria-label="السابق">' + ICON_PREV + '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(full);
    fTitle = full.querySelector('.bfp-title');
    fSheikh = full.querySelector('.bfp-sheikh');
    fStatus = full.querySelector('.bfp-status');
    fRetry = full.querySelector('.bfp-retry');
    fChips = full.querySelector('.bfp-chips');
    fText = null; fTextWrap = null; fAyah = null;
    fHero = full.querySelector('.bfp-hero');
    fHeroTitle = full.querySelector('.bfp-hero-title');
    fHeroSheikh = full.querySelector('.bfp-hero-sheikh');
    fAvatar = full.querySelector('.bfp-avatar');
    fFill = full.querySelector('.bfp-fill');
    fCur = full.querySelector('.bfp-cur');
    fRem = full.querySelector('.bfp-rem');
    fPlay = full.querySelector('.bfp-play');
    fRepeat = full.querySelector('.bfp-repeat');
    fEye = null;
    full.querySelector('.bfp-collapse').addEventListener('click', function () { collapse(); });
    fPlay.addEventListener('click', toggle);
    fRepeat.addEventListener('click', function () {
      loop = !loop; audio.loop = false; fRepeat.classList.toggle('on', loop);
    });
    full.querySelector('.bfp-next').addEventListener('click', function () { step(1); });
    full.querySelector('.bfp-prev').addEventListener('click', function () { step(-1); });
    var seek = full.querySelector('.bfp-seek');
    /* 1.6.8: السحب ناعم — المعاينة على الشاشة بس، والـseek مرة واحدة عند الإفلات */
    function previewRatio(ratio) {
      ratio = Math.min(1, Math.max(0, ratio));
      var d = nativeOn ? (liveDur > 0 ? liveDur : (nativeDur > 0 ? nativeDur * 1000 : 0)) : (audio.duration ? audio.duration * 1000 : 0);
      if (!d) return;
      dragRatio = ratio;
      if (fFill) fFill.style.width = (ratio * 100) + '%';
      if (fCur) fCur.textContent = fmt(ratio * d / 1000);
      if (fRem) fRem.textContent = '-' + fmt(Math.max(0, (d - ratio * d) / 1000));
    }
    function commitRatio(ratio) {
      ratio = Math.min(1, Math.max(0, ratio));
      dragRatio = -1;
      if (nativeOn) {
        var d = liveDur > 0 ? liveDur : (nativeDur > 0 ? nativeDur * 1000 : 0);
        if (d > 0 && window.AlbassamApp && window.AlbassamApp.seekTo) {
          try { window.AlbassamApp.seekTo(Math.round(ratio * d)); } catch (e) {}
          livePos = ratio * d;
          smPos = ratio * d; smAt = Date.now();
          dragUntil = Date.now() + 1500;   /* مانسمحش لقراءة قديمة ترجّع الشريط لورا */
          paint();
        }
        return;
      }
      if (ayahMode()) { ayahSeek(ratio); return; }
      if (!audio.duration) return;
      audio.currentTime = ratio * audio.duration;
    }
    function seekRatio(ratio) { previewRatio(ratio); commitRatio(ratio); }
    function ratioOf(e) {
      var r = seek.getBoundingClientRect();
      return (e.clientX - r.left) / r.width;
    }
    var dragging = false;
    seek.addEventListener('click', function (e) { if (!dragging && Date.now() > clickGuardUntil) seekRatio(ratioOf(e)); });
    seek.addEventListener('pointerdown', function (e) {
      dragging = true;
      try { seek.setPointerCapture(e.pointerId); } catch (err) {}
      previewRatio(ratioOf(e));
    });
    seek.addEventListener('pointermove', function (e) { if (dragging) previewRatio(ratioOf(e)); });
    seek.addEventListener('pointerup', function (e) {
      if (!dragging) return;
      dragging = false;
      commitRatio(ratioOf(e));
      clickGuardUntil = Date.now() + 450;   /* نمنع ضغطة الـclick اللي بتيجي بعد الإفلات */
    });
    seek.addEventListener('pointercancel', function () { dragging = false; dragRatio = -1; });
  }

  /* 1.6.13: مفيش أي رسالة خطأ تقنية للمستخدم — الحالة تفضل «بيحمّل» والمحاولة مستمرة لوحدها */
  function showRetry() { failPending(); if (fRetry) { fRetry.style.display = 'none'; fRetry.onclick = null; } }
  function hideRetry() { btnError = false; if (fRetry) { fRetry.style.display = 'none'; fRetry.onclick = null; } }
  function retryNow() {
    hideRetry();
    if (!current) return;
    progAt = Date.now(); liveMax = -1; retriedSlow = false; fellBack = false;
    if (!nativeOn) { setWait(''); start(current); return; }
    nativeRetryAt = 0;
    beginPending();
    nativeRetry('manual');
  }

  function placeMini() {
    if (!mini) return;
    var nav = document.querySelector('.bottom-nav');
    mini.style.bottom = ((nav ? Math.round(nav.getBoundingClientRect().height) : 62) + 8) + 'px';
  }

  function playing() { return nativeOn ? nativePlaying : (ayahMode() ? wantPlay : !audio.paused); }

  /* ---------- حالة الزرار: pending → (playing مؤكد) أو error ---------- */
  function beginPending() {
    pendingAt = Date.now(); playStreak = 0; btnError = false;
    if (nativeOn) nativeWait = navigator.onLine === false ? 'مستني النت… هيكمّل لوحده أول ما يرجع' : 'بيحمّل…';
    startFastPoll(); paint();
  }
  function failPending() {
    pendingAt = pendingAt || Date.now(); playStreak = 0; btnError = false;
    nativeWait = 'بيحمّل…';
    stopFastPoll(); paint();
  }
  function confirmPlay() {
    if (nativePlaying) { if (!playStreak) playStreak = Date.now(); if (btnError && !pendingAt) { btnError = false; hideRetry(); } }
    else playStreak = 0;
    if (pendingAt && playStreak && Date.now() - playStreak >= 1000) {
      pendingAt = 0; playStreak = 0; btnError = false; retryGap = 4000; stopFastPoll();
      if (pageAudioOn) handoffPage();
    }
  }
  function startFastPoll() {
    if (fastPoll) return;
    fastPoll = setInterval(function () {
      if (!nativeOn || !pendingAt) { stopFastPoll(); return; }
      pollPos(); paint();
      if (Date.now() - pendingAt > 18000 && !nativePlaying) {
        pollPos();
        if (!nativePlaying && liveMax <= 1000) {
          setWait('بيحمّل…');
        }
      }
    }, 500);
  }
  function stopFastPoll() { if (fastPoll) { clearInterval(fastPoll); fastPoll = null; } }
  function btnIcon() {
    if (pageAudioOn && preAudio && !preAudio.paused) return ICON_PAUSE;   /* مؤقت من الصفحة */
    if (nativePlaying) return ICON_PAUSE;
    if (nativeOn && current && !userPaused) return ICON_SPIN;             /* بيحاول يفتح الملف */
    if (pendingAt > 0) return ICON_SPIN;
    return playing() ? ICON_PAUSE : ICON_PLAY;
  }
  function btnErr() { return btnError && !(nativeOn && current && !userPaused); }

  function paint() {
    msState();
    var icon = btnIcon();
    if (fPlay) { fPlay.innerHTML = icon; fPlay.classList.toggle('bp-busy', pendingAt > 0); fPlay.classList.toggle('bp-err', btnErr()); }
    if (mini) { var mt = mini.querySelector('.bp-toggle'); if (mt) { mt.innerHTML = icon; mt.classList.toggle('bp-busy', pendingAt > 0); mt.classList.toggle('bp-err', btnErr()); } }
    if (nativeOn) {
      /* الوضع الأصلي: الأرقام من الخدمة نفسها لو الجسر بيدعمها (1.5.5+)، وإلا عدّاد محلي */
      var nd = liveDur > 0 ? liveDur / 1000 : nativeDur;
      if (dragRatio >= 0) return;                       /* بنسحب: الشريط بيتبع الإصبع */
      if (Date.now() < dragUntil) return;                /* بعد الإفلات: ثابت لحد ما القراءة الجديدة تيجي */
      var sm = smoothMs();
      var nc = sm >= 0 ? sm / 1000 : (livePos >= 0 ? livePos / 1000 : nativeSecs());
      var np = nd ? Math.min(100, (nc / nd) * 100) : 0;
      if (fFill) fFill.style.width = np + '%';
      if (fCur) fCur.textContent = fmt(nc);
      if (fRem) fRem.textContent = nd ? ('-' + fmt(Math.max(0, nd - nc))) : '--:--';
      if (mini) { var nmp = mini.querySelector('.bp-progress span'); if (nmp) nmp.style.width = np + '%'; }
      if (fStatus) fStatus.textContent = nativeWait || '';
      if (mini) { var ms2 = mini.querySelector('.bp-sub'); if (ms2 && nativeWait) ms2.textContent = nativeWait; }
      return;
    }
    if (ayahMode()) return;                     /* التقدم في وضع الآيات بيتحدث في التيك */
    var d = audio.duration, c = audio.currentTime;
    var pct = d && isFinite(d) ? Math.min(100, (c / d) * 100) : 0;
    if (fFill) fFill.style.width = pct + '%';
    if (fCur) fCur.textContent = fmt(c);
    if (fRem) fRem.textContent = '-' + fmt(d && isFinite(d) ? d - c : 0);
    if (mini) { var mp = mini.querySelector('.bp-progress span'); if (mp) mp.style.width = pct + '%'; }
  }

  function ayahText() {
    if (!ayahMode()) return current.text || '';
    var a = current.ayahs[current.ai || 0];
    return (a && a.text) || '';
  }

  function paintTrack() {
    if (!current) return;
    /* 1.6.8: نجيب المدة من ميتاداتا الملف أول ما المشغل يفتح، قبل أي تشغيل */
    if (current.url && !nativeDur && !(liveDur > 0)) {
      probeDuration(current.url, function (d) {
        if (!nativeDur && d > 0) { nativeDur = d; paint(); }
      });
    }
    msMeta();
    if (fTitle) fTitle.textContent = current.title || '';
    if (fSheikh) fSheikh.textContent = current.subtitle || '';
    var chips = [];
    if (current.source) chips.push('المصدر: ' + current.source);
    if (current.version) chips.push('النسخة: ' + current.version);
    if (fChips) fChips.innerHTML = chips.map(function (c) { return '<span>' + c + '</span>'; }).join('');
    /* المشغل من غير نص آيات خالص: لوجو + اسم السورة + اسم الشيخ */
    if (fHero) fHero.classList.add('on');
    if (fHeroTitle) fHeroTitle.textContent = current.title || '';
    if (fHeroSheikh) fHeroSheikh.textContent = current.subtitle || '';
    if (full) full.classList.add('bfp-notext');
    if (fAvatar) {
      var src = current.photo || '/icon.svg';
      var img = fAvatar.querySelector('img');
      if (img && img.getAttribute('src') !== src) img.setAttribute('src', src);
      fAvatar.classList.toggle('photo', !!current.photo);
    }
    if (mini) {
      mini.querySelector('.bp-title').textContent = current.title || '';
      mini.querySelector('.bp-sub').textContent = ayahMode()
        ? (current.subtitle || '') + ' • آية ' + arNum((current.ai || 0) + 1)
        : (current.subtitle || '');
    }
  }

  function showFull() {
    buildFull(); buildMini();
    full.classList.add('on', 'a2-open');
    mini.classList.remove('on');
    document.documentElement.classList.add('bsm-player-on');
    paintTrack(); paint();
    if (!pushed) { try { history.pushState({ bsmPlayer: 1 }, ''); pushed = true; } catch (e) {} }
  }

  function collapse(fromHistory) {
    buildMini();
    if (full) full.classList.remove('on', 'a2-open');
    mini.classList.add('on');
    placeMini();
    if (!fromHistory && pushed) { pushed = false; selfPop = true; try { history.back(); } catch (e) { selfPop = false; } }
  }

  function expand() { if (!current) return; buildFull(); showFull(); }

  function hideAll() {
    if (full) full.classList.remove('on', 'a2-open');
    if (mini) mini.classList.remove('on');
    document.documentElement.classList.remove('bsm-player-on');
  }

  /* مفيش صوتين شغالين مع بعض */
  function killOthers() {
    /* لو الراديو شغال على المشغل الأصلي، اقفله قبل ما نشغّل التلاوة جوه الصفحة */
    try { if (window.AlbassamApp && window.AlbassamApp.mediaStop) window.AlbassamApp.mediaStop(); } catch (e) {}
    audio.pause();
    try { audio.removeAttribute('src'); audio.load(); } catch (e) {}
    wantPlay = false;
    stopNodes();
    var els = document.querySelectorAll('audio, video');
    for (var i = 0; i < els.length; i++) {
      if (els[i] === audio) continue;
      try { els[i].pause(); } catch (e) {}
    }
  }


  /* السورة اللي متحمّلة بتتشغل من الكاش مباشرة (من غير نت) */
  var DL_CACHE = 'bsm-rec-dl-v1', DL_IDX = 'bsm_dl_index', lastObj = '';
  function dlHas(url) {
    try { var a = JSON.parse(localStorage.getItem(DL_IDX) || '[]'); return (a || []).indexOf(url) !== -1; } catch (e) { return false; }
  }
  function playUrl(url, done) {
    var fire = function () { try { if (done) done(); } catch (e) {} };
    if (!dlHas(url) || !(window.caches && caches.open)) { audio.src = url; fire(); return; }
    var settled = false;
    var guard = setTimeout(function () { if (settled) return; settled = true; audio.src = url; fire(); }, 2500);
    caches.open(DL_CACHE).then(function (c) { return c.match(url); }).then(function (hit) {
      if (!hit) throw new Error('miss');
      return hit.blob();
    }).then(function (b) {
      if (settled) return;
      settled = true; clearTimeout(guard);
      var u = URL.createObjectURL(b);
      if (lastObj) { try { URL.revokeObjectURL(lastObj); } catch (e) {} }
      lastObj = u;
      audio.src = u; fire();
    }).catch(function () {
      if (settled) return;
      settled = true; clearTimeout(guard);
      audio.src = url; fire();
    });
  }


  /* ---------- Media Session: تحكم من شاشة القفل والإشعار ---------- */
  var msLastState = '';
  function msMeta() {
    if (!('mediaSession' in navigator) || !current) return;
    try {
      var art = current.photo
        ? [{ src: current.photo, sizes: '240x240', type: 'image/jpeg' }]
        : [{ src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' }];
      navigator.mediaSession.metadata = new MediaMetadata({
        title: current.title || 'تلاوة',
        artist: current.subtitle || 'البسّام',
        album: 'قسم التلاوات',
        artwork: art
      });
    } catch (e) {}
  }
  function msState() {
    if (!('mediaSession' in navigator)) return;
    var st = current ? (playing() ? 'playing' : 'paused') : 'none';
    if (st === msLastState) return;
    msLastState = st;
    try { navigator.mediaSession.playbackState = st; } catch (e) {}
  }
  function msSeekBy(d) {
    if (ayahMode()) { step(d > 0 ? 1 : -1); return; }
    if (!audio.duration || !isFinite(audio.duration)) return;
    audio.currentTime = Math.min(audio.duration, Math.max(0, audio.currentTime + d));
  }
  function msClear() {
    if (!('mediaSession' in navigator)) return;
    try { navigator.mediaSession.metadata = null; } catch (e) {}
    try { navigator.mediaSession.playbackState = 'none'; } catch (e) {}
    msLastState = '';
  }
  function msAct(name, fn) {
    try { navigator.mediaSession.setActionHandler(name, fn); } catch (e) {}
  }
  function msInit() {
    if (!('mediaSession' in navigator)) return;
    /* لما التشغيل على المشغل الأصلي، كل أوامر الوسائط بتيجي من إشعار النظام مش من الصفحة —
       أي أمر هنا ممكن يوقف التلاوة لما التطبيق يروح للخلفية، فبنتجاهله بالكامل. */
    function nativeLock() { return nativeOn; }
    msAct('play', function () { if (nativeLock()) return; if (!playing()) toggle(); });
    msAct('pause', function () { if (nativeLock()) return; if (playing()) toggle(); });
    msAct('previoustrack', function () { if (nativeLock()) return; step(-1); });
    msAct('nexttrack', function () { if (nativeLock()) return; step(1); });
    msAct('seekbackward', function () { if (nativeLock()) return; msSeekBy(-10); });
    msAct('seekforward', function () { if (nativeLock()) return; msSeekBy(10); });
    msAct('stop', function () { if (nativeLock()) return; stop(); });
    msAct('seekto', function (d) {
      if (ayahMode() || !d || typeof d.seekTime !== 'number') return;
      if (audio.duration && isFinite(audio.duration)) audio.currentTime = d.seekTime;
    });
  }



  /* ---------- تشغيل عبر مشغل التطبيق الأصلي (يكمل بره التطبيق) ---------- */
  var NATIVE = !!(window.AlbassamApp && typeof window.AlbassamApp.mediaPlay === 'function');
  var nativeOn = false, nativePlaying = false, nativeTimer = null;
  var nativeStart = 0, nativeDur = 0, nativePausedAt = 0;
  /* عدّاد وقت محلي لوضع المشغل الأصلي (الجسر مش بيقول موضع التشغيل) */
  var nativeElapsed = 0, nativeRunStart = 0, nativeUiTimer = null;
  var livePos = -1, liveDur = -1;   /* من جسر 1.5.5: position() */
  var expectedDur = 0, nativeWait = '', nativeRetryAt = 0, nativeRetryTimer = null, nativeLocalPath = '';
  /* حارس الانتظار: ممنوع «بيحمّل…» تفضل مفتوحة. 5 ثواني بدون تقدّم → إعادة محاولة،
     وبعدها 5 تانية → تشغيل جوه الصفحة (بث فوري) بدل ما يقف على شاشة تحميل. */
  var progAt = 0, liveMax = -1, retriedSlow = false, fellBack = false, probed = false;
  /* 1.6.6 (ويب): استيفاء محلي للموضع — الشريط يمشي كل 100ms بدل ما ينطّ كل قراءة */
  var smPos = -1, smAt = 0, smoothTimer = null;
  /* 1.6.8: تشغيل فوري — العدّاد والشريط من مؤقت محلي من لحظة الضغط، والجسر للتصحيح بس */
  var tapAt = 0, userPaused = false, preAudio = null, handoffTried = false;
  var dragRatio = -1, dragUntil = 0;
  var clickGuardUntil = 0;
  var hideBefore = false;
  /* 1.6.11: زرار واحد بحالة واحدة — pendingAt من لحظة الضغط لحد تأكيد playing لمدة ثانية */
  var pendingAt = 0, playStreak = 0, btnError = false, fastPoll = null;
  /* 1.6.12: مؤقت — لو الأصلي مابدأش في ٥ ثواني نشغّل في الصفحة فورًا ونكمل محاولات الأصلي */
  var pageAudioOn = false, svcState = -1, retryGap = 4000, localTries = 0;
  function nativeState() {
    try { return +window.AlbassamApp.nativeState(); } catch (e) { return -1; }
  }
  /* حارس المشغل الأصلي:
     - لو الأصلي وقع في خطأ (حالة 3) نرجّع التشغيل جوه الصفحة بدل ما يفضل ميت.
     - لما السورة تخلص، الخدمة الأصلية بتقع على الراديو (KNOWN_SOURCES) والإشعار بيفضل
       باسم السورة — فبنوقفها بنفسنا عند نهاية المدة قبل ما الراديو يشتغل. */
  function probeDuration(url, cb) {
    try {
      var a = new Audio();
      a.preload = 'metadata';
      a.onloadedmetadata = function () {
        var d = a.duration;
        try { a.src = ''; } catch (e) {}
        if (isFinite(d) && d > 0) cb(d);
      };
      a.onerror = function () { try { a.src = ''; } catch (e) {} };
      a.src = url;
    } catch (e) {}
  }
  var nativeErr = 0;
  function nativeSync() {
    if (!nativeOn) return;
    var st = nativeState();
    if (st === 2) {
      nativeErr = 0;
      if (nativePausedAt) { nativeStart += Date.now() - nativePausedAt; nativePausedAt = 0; }
      nativePlaying = true;
      nativeMarkPlay();
      nativeSavePos();
      if (nativeDur && nativeSecs() > nativeDur + 5) {
        /* السورة خلصت فعلاً — أوقف الأصلي قبل ما الخدمة تنتقل للراديو */
        nativeOff(); nativePlaying = false; paint(); return;
      }
    } else if (st === 4) {
      nativePlaying = false;
      nativeMarkPause();
      nativeSavePos();
      if (!nativePausedAt) nativePausedAt = Date.now();
    } else if (st === 3) {
      /* الخدمة بتحاول لوحدها — بنستنى ~18 ثانية قبل ما نتدخل */
      nativeErr++;
      if (nativeErr >= 9) { nativeRetry('errors'); nativeErr = 0; return; }
    } else {
      nativeErr = 0;
      nativePlaying = false;
    }
    paint();
  }

  /* بعد إعادة تحميل الصفحة: نتبنّى المشغل الأصلي لو لسه شغال، من غير ما نعيد التشغيل */
  function adoptNative(track) {
    if (!track) return false;
    var saved = nativeReadPos();
    current = track;
    nativeOn = true; nativePlaying = true;
    pendingAt = 0; playStreak = 0; btnError = false;
    nativeStart = Date.now(); nativeDur = 0; nativePausedAt = 0; nativeErr = 0;
    nativeElapsed = (saved && (!track.key || saved.key === track.key)) ? saved.elapsed : 0;
    nativeRunStart = Date.now();
    if (saved && saved.dur) nativeDur = saved.dur;
    if (!nativeDur) probeDuration(track.url, function (d) { if (nativeOn) { nativeDur = d; paint(); } });
    nativeUiOn();
    paintTrack(); paint();
    if (!nativeTimer) nativeTimer = setInterval(nativeSync, 2000);
    return true;
  }
  function nativeSecs() {
    var ms = nativeElapsed + (nativeRunStart ? (Date.now() - nativeRunStart) : 0);
    return Math.max(0, ms / 1000);
  }
  function nativeMarkPlay() { if (!nativeRunStart) nativeRunStart = Date.now(); }
  function nativeMarkPause() { if (nativeRunStart) { nativeElapsed += Date.now() - nativeRunStart; nativeRunStart = 0; } }
  function nativeSavePos() {
    if (!nativeOn || !current) return;
    try {
      localStorage.setItem('bsm_native_pos', JSON.stringify({ key: current.key, url: current.url, elapsed: nativeSecs() * 1000, at: Date.now(), playing: !!nativeRunStart, dur: nativeDur }));
    } catch (e) {}
  }
  function nativeReadPos() {
    try {
      var p = JSON.parse(localStorage.getItem('bsm_native_pos') || 'null');
      if (!p || !p.key) return null;
      var el = p.elapsed + (p.playing ? Math.max(0, Date.now() - p.at) : 0);
      return { key: p.key, elapsed: el, dur: p.dur || 0 };
    } catch (e) { return null; }
  }
  /* الموضع الممهّد: آخر قراءة من الخدمة + الوقت اللي عدّى عليها (لو شغال) */
  function smoothMs() {
    if (smPos < 0 && !tapAt) return -1;
    var base = smPos < 0 ? 0 : smPos;
    var since = smPos < 0 ? (Date.now() - tapAt) : (Date.now() - smAt);
    var est = base + (userPaused ? 0 : since);
    if (liveDur > 0 && est > liveDur) est = liveDur;
    return est < 0 ? 0 : est;
  }
  function startSmooth() {
    if (smoothTimer) return;
    smoothTimer = setInterval(function () {
      if (!nativeOn || userPaused) return;
      paint();
    }, 100);
  }
  function stopSmooth() { if (smoothTimer) { clearInterval(smoothTimer); smoothTimer = null; } }

  function hasLivePos() { return !!(window.AlbassamApp && typeof window.AlbassamApp.position === 'function'); }
  function pollPos() {
    if (!nativeOn || !hasLivePos()) return;
    try {
      var j = JSON.parse(window.AlbassamApp.position() || 'null');
      if (!j) return;
      if (typeof j.dur === 'number' && j.dur > 0) {
        if (!expectedDur) expectedDur = j.dur;
        /* الخدمة بتبدّل المصدر لما الملف يفشل (بتروح للراديو) — نرجع لملفنا */
        if (expectedDur && Math.abs(j.dur - expectedDur) > 5000) { nativeRetry('switch'); return; }
        liveDur = j.dur; nativeDur = j.dur / 1000;
      }
      if (typeof j.pos === 'number' && j.pos >= 0) {
        if (dragRatio >= 0 || Date.now() < dragUntil) { livePos = j.pos; }
        else {
        var estNow = smPos < 0 ? (Date.now() - tapAt) : smPos + (Date.now() - smAt);
        if (Math.abs(estNow - j.pos) > 3000) {
          smPos = j.pos; smAt = Date.now();       /* فرق كبير → snap على القراءة الحقيقية */
        } else if (Math.abs(estNow - j.pos) > 900) {
          smPos = j.pos; smAt = Date.now();       /* تصحيح هادي */
        }
        }
        livePos = j.pos;
        if (livePos > liveMax + 800) { liveMax = livePos; progAt = Date.now(); retriedSlow = false; if (livePos > 1500) hideRetry(); }
      }
      if (typeof j.playing === 'number') {
        nativePlaying = (j.playing === 1);
        confirmPlay();
        if (pageAudioOn && playStreak && Date.now() - playStreak >= 1000) handoffPage();
        if (nativePlaying) maybeHandoff();
        if (nativePlaying) { nativeMarkPlay(); if (nativeWait) nativeWait = ''; } else nativeMarkPause();
      }
      var st = typeof j.state === 'number' ? j.state : -1;
      svcState = st;
      if (st === 3) { setWait('بيحمّل…'); nativeRetry('error'); return; }
      if (st === 1) { if (!nativeWait) setWait('بيحمّل…'); }
      else if (st === 2) { if (nativeWait) nativeWait = ''; }
      else if (!nativePlaying && !nativeWait) {
        /* واقف من غير ما إحنا نوقف: يا إما النت قطع يا إما الخدمة وقعت */
        setWait(navigator.onLine === false ? 'مستني النت… هيكمّل لوحده أول ما يرجع' : 'بيحمّل…');
        nativeRetry('stopped');
      }
      if (!probed && liveMax > 1500 && current && current.url) {
        probed = true;
        probeDuration(current.url, function (d) { if (nativeOn && !nativeDur) { nativeDur = d; paint(); } });
      }
      /* حد أقصى للانتظار: ممنوع «بيحمّل…» تفضل مفتوحة */
      if (preAudio && !preAudio.paused && preAudio.currentTime > 0 && nativeWait) { nativeWait = ''; paint(); }
      var idle = (Date.now() - progAt) / 1000;
      if (fellBack) { /* خلاص شغّلناها جوه الصفحة */ }
      else if (liveMax <= 1000 && idle > 6) {
        if (!retriedSlow) {
          retriedSlow = true; progAt = Date.now();
          setWait('الشبكة بطيئة… بنجرّب تاني');
          nativeRetry('slow');
        } else {
          pollPos();                                   /* قراءة أخيرة قبل ما نعلن الفشل */
          if (liveMax > 1000 || nativePlaying) { progAt = Date.now(); }
          else { fellBack = true; nativeFallback(); }
        }
      } else if (liveMax > 1000 && !nativePlaying && idle > 20) {
        setWait(navigator.onLine === false ? 'مستني النت… هيكمّل لوحده أول ما يرجع' : 'بيحمّل…');
        if (navigator.onLine !== false) showRetry();
      }
    } catch (e) {}
  }
  /* حالة «مستني النت» + إعادة محاولة تلقائية (المشغل مايقفلش ولا يرجع للحالة الأولى) */
  /* صوت مؤقت من الصفحة (جوه التطبيق) لحد ما المشغل الأصلي يبدأ */
  function pageFallbackStart(track) {
    if (!track || !track.url || ayahMode()) return;
    try { if (window.BsmRadioStop) window.BsmRadioStop(); } catch (e) {}   /* 1.6.7: مفيش صوتين مع بعض */
    if (pageAudioOn && preAudio && !preAudio.paused) return;
    try {
      if (preAudio) { try { preAudio.pause(); preAudio.src = ''; } catch (e) {} }
      preAudio = new Audio();
      preAudio.preload = 'auto';
      preAudio.src = track.url;
      preAudio.play().catch(function () {});
      pageAudioOn = true;
      setWait('');
    } catch (e) { pageAudioOn = false; }
    paint();
  }
  function handoffPage() {
    if (!pageAudioOn) return;
    var at = 0;
    try { at = Math.max(0, Math.round((preAudio && preAudio.currentTime || 0) * 1000)); } catch (e) {}
    pageAudioOn = false;
    if (at > 800 && window.AlbassamApp.seekTo) { try { window.AlbassamApp.seekTo(at); } catch (e) {} }
    setTimeout(function () {
      try { if (preAudio) { preAudio.pause(); preAudio.src = ''; } } catch (e) {}
      preAudio = null;
      setWait('');
      paint();
    }, 700);
    smPos = at; smAt = Date.now();
  }

  function setWait(msg) {
    /* بعد الفشل الرسالة تفضل «إعادة المحاولة» — مش ترجع لـ«بيحمّل…» */
    if (btnError) btnError = false;   /* 1.6.13: مفيش حالة خطأ ظاهرة */
    nativeWait = msg || '';
    paint();
  }
  function nativeRetry(reason) {
    if (!nativeOn || !current || !current.url) return;
    var now = Date.now();
    /* 1.6.12: الخدمة لسه بتحضّر الملف — أي أمر تشغيل جديد بيقطع التحضير ويبدأ من الصفر،
       فنسيبها في حالها (ده اللي كان بيخلّي سور الملف الكبير ما تبدأش خالص). */
    if (svcState === 1 && now - progAt < 25000) return;
    if (now - nativeRetryAt < retryGap) return;   /* مش هنغرق الخدمة بمحاولات */
    retryGap = Math.min(30000, retryGap * 2);
    nativeRetryAt = now;
    var resumeAt = livePos > 2000 ? livePos : 0;
    if (navigator.onLine === false) { setWait('مستني النت… هيكمّل لوحده أول ما يرجع'); return; }
    setWait('بيحمّل…');
    try {
      if (nativeLocalPath && window.AlbassamApp.playLocal && localTries < 2) {
        localTries++;
        window.AlbassamApp.playLocal(nativeLocalPath, nativeTitle(current), current.subtitle || '');
        nativeMarkPlay();
      } else if (window.AlbassamApp && window.AlbassamApp.mediaPlayRecitation) {
        if (nativeLocalPath && localTries >= 2) nativeLocalPath = '';   /* الملف المحفوظ مش بيفتح → نجرب البث */
        window.AlbassamApp.mediaPlayRecitation(current.url, nativeTitle(current), current.subtitle || '');
        nativeMarkPlay();
        if (resumeAt) setTimeout(function () {
          try { if (nativeOn && window.AlbassamApp.seekTo) window.AlbassamApp.seekTo(resumeAt); } catch (e) {}
        }, 1600);
      }
    } catch (e) {}
    if (!nativeRetryTimer) {
      nativeRetryTimer = setInterval(function () {
        if (!nativeOn) { clearInterval(nativeRetryTimer); nativeRetryTimer = null; return; }
        if (!nativePlaying && navigator.onLine !== false) nativeRetry('tick');
      }, 5000);
    }
  }
  function nativeTitle(track) {
    var ttl = (track && track.title) || '';
    if (ttl && !/^\u0633\u0648\u0631\u0629\s/.test(ttl)) ttl = '\u0633\u0648\u0631\u0629 ' + ttl;
    return ttl;
  }
  /* 1.6.9: قبل ما الصفحة تتوقف (الخروج من التطبيق) — نسلّم الصوت للأصلي على نفس الموضع */
  function handoffOnHide() {
    try {
      if (!preAudio || preAudio.paused || !current || !current.url) return;
      if (!(window.AlbassamApp && window.AlbassamApp.mediaPlayRecitation)) return;
      var at = Math.max(0, Math.round((preAudio.currentTime || 0) * 1000));
      hideBefore = true;
      window.AlbassamApp.mediaPlayRecitation(current.url, nativeTitle(current), current.subtitle || '');
      nativeOn = true; nativePlaying = true; userPaused = false;
      if (!nativeDur) probeDuration(current.url, function (d) { if (nativeOn) nativeDur = d; });
      smPos = at; smAt = Date.now(); progAt = Date.now();
      if (at > 800 && window.AlbassamApp.seekTo) setTimeout(function () { try { window.AlbassamApp.seekTo(at); } catch (e) {} }, 900);
      handoffTried = true;
      nativeUiOn();
      /* نسيب 800ms قبل ما نوقف صوت الصفحة عشان أمر التشغيل يلحق يوصل */
      setTimeout(function () {
        try { if (preAudio) { preAudio.pause(); preAudio.src = ''; } } catch (e) {}
        preAudio = null;
      }, 800);
      if (!nativeTimer) nativeTimer = setInterval(nativeSync, 2000);
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { handoffOnHide(); keepNativeAlive(); } });
  function keepNativeAlive() {
    try {
      if (!nativeOn || !current || !current.url) return;
      if (!(window.AlbassamApp && window.AlbassamApp.mediaPlayRecitation)) return;
      if (nativePlaying && livePos > 500) return;     /* شغال فعلًا — مانلمسش */
      window.AlbassamApp.mediaPlayRecitation(current.url, nativeTitle(current), current.subtitle || '');
    } catch (e) {}
  }
  window.addEventListener('pagehide', handoffOnHide);

  function nativeUiOn() {
    if (nativeUiTimer) return;
    /* قراءة سريعة للموضع (180ms) وهي شغالة وقدام المستخدم، وأبطأ في الخلفية أو من غير نت */
    var slowTick = 0;
    nativeUiTimer = setInterval(function () {
      if (!nativeOn) return;
      var fast = nativePlaying && document.visibilityState !== 'hidden' && navigator.onLine !== false;
      slowTick++;
      if (fast || slowTick % 4 === 0) pollPos();
      paint();
    }, 180);
  }
  function nativeUiOff() { if (nativeUiTimer) { clearInterval(nativeUiTimer); nativeUiTimer = null; } stopSmooth(); }
  /* nativeUiOff بينده وقت الإيقاف الكامل */

  function nativeFallback() {
    /* 1.6.11: جوه التطبيق مفيش صوت من الصفحة خالص — لو الأصلي فشل نعلن خطأ وإعادة محاولة،
       مش نرجّع للصفحة (صوتها بيموت لما المستخدم يخرج). */
    if (window.AlbassamApp && window.AlbassamApp.mediaPlayRecitation) {
      pageFallbackStart(current);                 /* يسمع فورًا من الصفحة */
      if (!pageAudioOn) setWait('بيحمّل…');
      return;
    }
    var t = current;
    nativeWait = ''; hideRetry();
    nativeOn = false; nativePlaying = false;
    if (nativeTimer) { clearInterval(nativeTimer); nativeTimer = null; }
    if (!t || !t.url) return;
    start(t);
  }

  /* الشيم جوه الـAPK بيضغط زرار الراديو تلقائيًا لما الصوت الأصلي يشتغل — بنمنع ضغطته لوحدها
     من غير ما نمنع لمسة المستخدم الحقيقية (isTrusted) */
  document.addEventListener('click', function (e) {
    if (e.isTrusted || !nativeOn) return;
    var t = e.target;
    if (t && t.closest && t.closest('#rd-btn, #rd')) {
      e.stopPropagation();
      if (e.preventDefault) e.preventDefault();
    }
  }, true);

  function playNative(track) {
    if (!NATIVE || !track || !track.url) return false;
    killOthers();
    current = track;
    nativeOn = true;
    try {
      if (window.AlbassamApp.mediaPlayRecitation) {
        var ttl = track.title || '';
        if (ttl && !/^سورة\s/.test(ttl)) ttl = 'سورة ' + ttl;
        window.AlbassamApp.mediaPlayRecitation(track.url, ttl, track.subtitle || '');
      } else window.AlbassamApp.mediaPlay(track.url);
    } catch (e) {}
    nativePlaying = false;   /* 1.6.13: مفيش تفاؤل — الحالة بتيجي من الخدمة بس */
    nativeStart = Date.now(); nativeDur = 0; nativePausedAt = 0;
    nativeElapsed = 0; nativeRunStart = Date.now(); livePos = -1; liveDur = -1;
    expectedDur = 0; nativeWait = ''; nativeRetryAt = 0; nativeLocalPath = '';
    progAt = Date.now(); liveMax = -1; retriedSlow = false; fellBack = false; probed = false;
    hideRetry();
    smPos = -1; tapAt = Date.now(); userPaused = false; handoffTried = false; startSmooth();
    beginPending();
    /* 1.6.9: الأصلي الأول (هو اللي بيكمّل في الخلفية). الصفحة fallback بس لو الأصلي مابدأش */
    /* 1.6.10: جوه التطبيق مفيش صوت من الصفحة خالص — الأصلي بس.
       ولو مابدأش: رسالة واضحة + زرار إعادة محاولة (بدل صوت بيموت في الخلفية). */
    var canNativeStart = !!(window.AlbassamApp && window.AlbassamApp.mediaPlayRecitation);
    if (preAudio) { try { preAudio.pause(); preAudio.src = ''; } catch (e) {} preAudio = null; }
    if (!canNativeStart) prestartInPage(track);
    else {
      /* 1.6.14: الصوت يبدأ فورًا من الصفحة (صفر انتظار)، والأصلي بيتحضّر في الخلفية بالتوازي.
         أول ما الأصلي يشتغل ثانية كاملة: seek لنفس الموضع → تحويل → قفل صوت الصفحة. */
      pageFallbackStart(track);
      setTimeout(function () {
        if (!nativeOn || !current || current.key !== (track && track.key)) return;
        if (!pageAudioOn || !preAudio || preAudio.paused) { if (!nativePlaying) pageFallbackStart(track); }
      }, 2500);
    }
    nativeUiOn();
    msClear();   /* نسيب إشعار النظام هو الوحيد اللي بيتحكم */

    paintTrack(); paint(); showFull();
    if (!nativeTimer) nativeTimer = setInterval(nativeSync, 2000);
    return true;
  }
  /* تشغيل ملف محفوظ جوه التطبيق (1.5.7+): فوري، أوفلاين، ويكمّل في الخلفية */
  function playLocalNative(track, path) {
    if (!track || !path) return false;
    if (!window.AlbassamApp || !window.AlbassamApp.playLocal) return false;
    killOthers();
    current = track;
    nativeOn = true; nativePlaying = false;
    nativeElapsed = 0; nativeRunStart = Date.now(); livePos = -1; liveDur = -1;
    expectedDur = 0; nativeWait = ''; nativeRetryAt = 0; nativeLocalPath = path; localTries = 0;
    progAt = Date.now(); liveMax = -1; retriedSlow = false; fellBack = false; probed = false;
    hideRetry();
    beginPending();
    /* 1.6.6: تحقق من الحجم قبل التشغيل — ملف ناقص مايتشغّلش، ونكمّل بث */
    var started = true;
    try {
      if (window.AlbassamApp.playLocalChecked) {
        started = window.AlbassamApp.playLocalChecked(path, nativeTitle(track), track.subtitle || '', track.expectedSize || 0) !== false;
      } else {
        window.AlbassamApp.playLocal(path, nativeTitle(track), track.subtitle || '');
      }
    } catch (e) { started = true; }
    if (!started) { nativeOn = false; nativePlaying = false; if (nativeTimer) { clearInterval(nativeTimer); nativeTimer = null; } return false; }
    nativeLocalPath = path;
    smPos = -1; smAt = Date.now(); startSmooth();
    nativeUiOn();
    paintTrack(); paint(); showFull();
    if (!nativeTimer) nativeTimer = setInterval(nativeSync, 2000);
    return true;
  }

  /* بدء فوري في الصفحة (بث مباشر) عشان الصوت مايستناش المشغل الأصلي */
  function prestartInPage(track) {
    try {
      if (!track || !track.url || ayahMode()) return;
      if (preAudio) { try { preAudio.pause(); } catch (e) {} preAudio = null; }
      preAudio = new Audio();
      preAudio.preload = 'auto';
      preAudio.src = track.url;
      preAudio.play().catch(function () {});
    } catch (e) { preAudio = null; }
  }
  /* لما الأصلي يبقى شغّال فعلًا: نوقف الصفحة ونسلّم الموضع للأصلي */
  function maybeHandoff() {
    if (handoffTried || !preAudio) return;
    if (!nativePlaying) return;
    handoffTried = true;
    try {
      var at = Math.max(0, Math.round((preAudio.currentTime || 0) * 1000));
      try { preAudio.pause(); preAudio.src = ''; } catch (e) {}
      preAudio = null;
      if (at > 500 && window.AlbassamApp.seekTo) window.AlbassamApp.seekTo(at);
      smPos = at; smAt = Date.now();
    } catch (e) {}
  }

  function nativeToggle() {
    if (!nativeOn || !current) return;
    if (pendingAt > 0) return;                       /* لسه بيحمل — ممنوع أي toggle */
    if (btnError && !nativePlaying) { retryNow(); return; }   /* فشل: الضغط = إعادة محاولة */
    if (pageAudioOn && preAudio) {                   /* مؤقت من الصفحة */
      try { if (preAudio.paused) { preAudio.play().catch(function () {}); userPaused = false; } else { preAudio.pause(); userPaused = true; } } catch (e) {}
      paint(); return;
    }
    userPaused = !userPaused;
    if (preAudio) { try { userPaused ? preAudio.pause() : preAudio.play().catch(function () {}); } catch (e) {} }
    if (nativePlaying) nativePausedAt = Date.now();
    else if (nativePausedAt) { nativeStart += Date.now() - nativePausedAt; nativePausedAt = 0; }
    try {
      if (nativePlaying) window.AlbassamApp.mediaPause();
      else if (nativeLocalPath && window.AlbassamApp.playLocal) window.AlbassamApp.playLocal(nativeLocalPath, nativeTitle(current), current.subtitle || '');
      else if (window.AlbassamApp.mediaPlayRecitation) window.AlbassamApp.mediaPlayRecitation(current.url, current.title || '', current.subtitle || '');
      else window.AlbassamApp.mediaPlay(current.url);
    } catch (e) {}
    nativePlaying = !nativePlaying;
    paint();
  }
  function nativeOff() {
    if (!nativeOn) return;
    nativeMarkPause(); nativeSavePos(); nativeUiOff(); nativeWait = '';
    if (nativeRetryTimer) { clearInterval(nativeRetryTimer); nativeRetryTimer = null; }
    /* الإغلاق بيوقف المشغل الأصلي ويشيل الإشعار (مش مجرد pause) */
    try {
      if (window.AlbassamApp.mediaStop) window.AlbassamApp.mediaStop();
      else window.AlbassamApp.mediaPause();
    } catch (e) {}
    nativeOn = false; nativePlaying = false;
    pageAudioOn = false; svcState = -1; retryGap = 4000;
    if (nativeTimer) { clearInterval(nativeTimer); nativeTimer = null; }
  }

  function start(track) {
    killOthers();
    current = track;
    if (ayahMode()) {
      textShown = true;
      bufCache = {}; chain = []; chainEnd = 0; inflight = {};
      paintTrack(); paint();
      prewarm(0, 2).then(function () {
        if (current && ayahMode()) ayahPlay(0, 0);
      });
    } else {
      paintTrack(); paint();
      playUrl(track.url, function () { audio.play().catch(function () {}); });
    }
    showFull();
  }

  function play(track) {
    if (!track || !track.url) return;
    var same = current && track.key && current.key === track.key;
    if (same) {
      if (!playing()) toggle(); else { pause(); return; }
      showFull();
      return;
    }
    start(track);
  }

  function step(dir) {
    if (ayahMode()) { ayahPlay((current.ai || 0) + dir, 0); if (!wantPlay) ayahResume(); return; }
    if (!current || !current.list || !current.list.length) return;
    var i = (current.index == null ? 0 : current.index) + dir;
    if (i < 0) i = current.list.length - 1;
    if (i >= current.list.length) i = 0;
    var t = current.list[i];
    var nt = { key: t.key, url: t.url, title: t.title, subtitle: t.subtitle, source: t.source, version: t.version, text: t.text, surahNumber: t.surahNumber, list: current.list, index: i, photo: t.photo };
    if (nativeOn && window.AlbassamApp && window.AlbassamApp.mediaPlayRecitation && playNative(nt)) { return; }
    killOthers();
    current = nt;
    playUrl(t.url, function () { audio.play().catch(function () {}); });
    paintTrack(); paint();
  }

  function toggle() {
    if (!current) return;
    if (nativeOn) { nativeToggle(); return; }
    if (ayahMode()) { if (wantPlay) ayahPause(); else ayahResume(); return; }
    if (audio.paused) audio.play().catch(function () {}); else audio.pause();
  }

  function pause() {
    if (nativeOn) { if (nativePlaying) nativeToggle(); return; }
    /* لو الأصلي شغال لكن واجهتنا مش عارفة، منعملش حاجة */
    if (window.AlbassamApp && window.AlbassamApp.mediaPlayRecitation && !nativeOn) return;
    if (ayahMode()) { ayahPause(); return; }
    audio.pause();
  }

  function stop() {
    if (preAudio) { try { preAudio.pause(); preAudio.src = ''; } catch (e) {} preAudio = null; }
    userPaused = true;
    nativeOff();
    try { localStorage.removeItem('bsm_native_pos'); } catch (e) {}
    audio.pause();
    try { audio.removeAttribute('src'); audio.load(); } catch (e) {}
    wantPlay = false;
    stopNodes();
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    current = null;
    hideAll();
    msClear();
    if (pushed) { pushed = false; selfPop = true; try { history.back(); } catch (e) { selfPop = false; } }
  }

  audio.addEventListener('play', function () {
    if (fileMode()) { if (full && full.classList.contains('on')) paint(); else if (mini) mini.classList.add('on'); }
    document.documentElement.classList.add('bsm-player-on');
    paint();
  });
  audio.addEventListener('pause', paint);
  audio.addEventListener('ended', function () {
    if (ayahMode()) return;
    if (loop) { audio.currentTime = 0; audio.play().catch(function () {}); return; }
    paint();
  });
  audio.addEventListener('timeupdate', paint);
  audio.addEventListener('loadedmetadata', paint);

  /* الرجوع: المشغل عنده مستوى لوحده في الـhistory، فأول رجوع بيقفل الشاشة الكاملة وبس */
  window.addEventListener('popstate', function (e) {
    if (selfPop) { selfPop = false; pushed = false; if (e && e.stopImmediatePropagation) e.stopImmediatePropagation(); return; }
    var st = null;
    try { st = history.state; } catch (err) {}
    if (st && st.bsmPlayer) { pushed = true; return; }
    if (full && full.classList.contains('on')) {
      pushed = false;
      collapse(true);
      if (e && e.stopImmediatePropagation) e.stopImmediatePropagation();
    }
  });

  window.addEventListener('offline', function () {
    if (nativeOn && !nativePlaying) setWait('مستني النت… هيكمّل لوحده أول ما يرجع');
  });
  window.addEventListener('online', function () {
    if (nativeOn && !nativePlaying) { nativeRetryAt = 0; nativeRetry('online'); }
  });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') nativeSavePos(); });
  window.addEventListener('pagehide', nativeSavePos);

  msInit();

  window.BassamPlayer = {
    audio: audio,
    play: play,
    playNative: playNative,
    playLocalNative: playLocalNative,
    adoptNative: adoptNative,
    isNative: function () { return nativeOn; },
    /* 1.6.9: الراديو بياخد الصوت لوحده — نفضّي كل حاجة بتاعت المشغل (mediaSession + صوت الصفحة + الخدمة) */
    releaseForRadio: function () {
      try { msClear(); } catch (e) {}
      try { if (preAudio) { preAudio.pause(); preAudio.src = ''; } } catch (e) {}
      preAudio = null; pageAudioOn = false; pendingAt = 0; playStreak = 0;
      try { if (nativeOn) nativeOff(); } catch (e) {}
      try { if (nativeTimer) { clearInterval(nativeTimer); nativeTimer = null; } } catch (e) {}
      try { stopFastPoll(); } catch (e) {}
      try { hideAll(); } catch (e) {}
      try { paint(); } catch (e) {}
    },
    open: function (track) { if (track) { current = track; paintTrack(); } showFull(); },
    expand: expand,
    collapse: function () { collapse(); },
    toggle: toggle,
    pause: pause,
    stop: stop,
    isOpen: function () { return !!(full && full.classList.contains('on')); },
    isPlaying: playing,
    current: function () { return current; },
    repaint: function () { paintTrack(); },
    /* للتشخيص: جدول الآيات المجدولة (بدايتها ونهايتها) */
    schedule: function () { return chain.map(function (c) { return { i: c.i, start: +c.start.toFixed(3), dur: +c.dur.toFixed(3) }; }); },
    clock: function () { return ctx ? +ctx.currentTime.toFixed(2) : null; },
    nativeInfo: function () { return { on: nativeOn, playing: nativePlaying, dur: +nativeDur.toFixed(1), elapsed: nativeStart ? +((Date.now() - nativeStart) / 1000).toFixed(1) : 0 }; },
    buffered: function () { return Object.keys(bufCache).map(Number); }
  };
})();

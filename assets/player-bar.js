/* مشغل مشترك: شاشة كاملة + شريط مصغّر. أي قسم يستخدمه عبر window.BassamPlayer */
(function () {
  'use strict';
  if (window.BassamPlayer) return;

  var audio = new Audio();
  audio.preload = 'auto';
  var pre = null;                      /* تحميل مسبق للآية الجاية */

  var ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var ICON_DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  var ICON_NEXT = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 5.5v13l9-6.5z"/><rect x="16" y="5" width="3" height="14" rx="1"/></svg>';
  var ICON_PREV = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 5.5v13l-9-6.5z"/><rect x="5" y="5" width="3" height="14" rx="1"/></svg>';
  var ICON_REPEAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3l3 3-3 3"/><path d="M20 6H8a4 4 0 00-4 4v1"/><path d="M7 21l-3-3 3-3"/><path d="M4 18h12a4 4 0 004-4v-1"/></svg>';
  var ICON_EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>';
  var ICON_EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 6.1A9.9 9.9 0 0112 6c6.4 0 10 6 10 6a17.6 17.6 0 01-3.4 4"/><path d="M6.3 7.9A17.4 17.4 0 002 12s3.6 6 10 6a10 10 0 003.5-.6"/><path d="M9.9 10.1a3 3 0 004.2 4.2"/></svg>';

  var full = null, mini = null, current = null, loop = false, textShown = true;
  var pushed = false, selfPop = false;
  var fTitle, fSheikh, fChips, fText, fFill, fCur, fRem, fPlay, fRepeat, fEye, fTextWrap, fAyah, fHero, fHeroTitle, fHeroSheikh, fAvatar;

  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function ayahMode() { return !!(current && current.ayahs && current.ayahs.length); }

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
        '<div class="bfp-chips"></div>' +
        '<div class="bfp-hero"><div class="bfp-hero-logo"><img src="/icon.svg" alt="" /></div><div class="bfp-hero-title">—</div><div class="bfp-hero-sheikh">—</div></div>' +
        '<div class="bfp-textwrap">' +
          '<div class="bfp-thead"><button class="bfp-eye" aria-label="إخفاء النص">' + ICON_EYE + '</button><span class="bfp-ayah"></span></div>' +
          '<div class="bfp-text"></div>' +
        '</div>' +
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
    fChips = full.querySelector('.bfp-chips');
    fText = full.querySelector('.bfp-text');
    fTextWrap = full.querySelector('.bfp-textwrap');
    fAyah = full.querySelector('.bfp-ayah');
    fHero = full.querySelector('.bfp-hero');
    fHeroTitle = full.querySelector('.bfp-hero-title');
    fHeroSheikh = full.querySelector('.bfp-hero-sheikh');
    fAvatar = full.querySelector('.bfp-avatar');
    fFill = full.querySelector('.bfp-fill');
    fCur = full.querySelector('.bfp-cur');
    fRem = full.querySelector('.bfp-rem');
    fPlay = full.querySelector('.bfp-play');
    fRepeat = full.querySelector('.bfp-repeat');
    fEye = full.querySelector('.bfp-eye');
    full.querySelector('.bfp-collapse').addEventListener('click', function () { collapse(); });
    fPlay.addEventListener('click', toggle);
    fRepeat.addEventListener('click', function () {
      loop = !loop; audio.loop = false; fRepeat.classList.toggle('on', loop);
    });
    full.querySelector('.bfp-next').addEventListener('click', function () { step(1); });
    full.querySelector('.bfp-prev').addEventListener('click', function () { step(-1); });
    fEye.addEventListener('click', function () {
      textShown = !textShown;
      paintTrack();
    });
    var seek = full.querySelector('.bfp-seek');
    seek.addEventListener('click', function (e) {
      if (!audio.duration) return;
      var r = seek.getBoundingClientRect();
      var x = e.clientX - r.left;
      var ratio = Math.min(1, Math.max(0, x / r.width));
      audio.currentTime = ratio * audio.duration;
    });
  }

  function placeMini() {
    if (!mini) return;
    var nav = document.querySelector('.bottom-nav');
    mini.style.bottom = ((nav ? Math.round(nav.getBoundingClientRect().height) : 62) + 8) + 'px';
  }

  function paint() {
    var d = audio.duration, c = audio.currentTime;
    var pct = d && isFinite(d) ? Math.min(100, (c / d) * 100) : 0;
    if (fFill) fFill.style.width = pct + '%';
    if (fCur) fCur.textContent = fmt(c);
    if (fRem) fRem.textContent = '-' + fmt(d && isFinite(d) ? d - c : 0);
    var icon = audio.paused ? ICON_PLAY : ICON_PAUSE;
    if (fPlay) fPlay.innerHTML = icon;
    if (mini) {
      mini.querySelector('.bp-toggle').innerHTML = icon;
      var mp = mini.querySelector('.bp-progress span');
      if (mp) mp.style.width = pct + '%';
    }
  }

  function ayahText() {
    if (!ayahMode()) return current.text || '';
    var a = current.ayahs[current.ai || 0];
    return (a && a.text) || '';
  }

  function paintTrack() {
    if (!current) return;
    if (fTitle) fTitle.textContent = current.title || '';
    if (fSheikh) fSheikh.textContent = current.subtitle || '';
    var chips = [];
    if (current.source) chips.push('المصدر: ' + current.source);
    if (current.version) chips.push('النسخة: ' + current.version);
    if (ayahMode()) chips.push('الآية ' + arNum((current.ai || 0) + 1) + ' / ' + arNum(current.ayahs.length));
    if (fChips) fChips.innerHTML = chips.map(function (c) { return '<span>' + c + '</span>'; }).join('');
    var txt = ayahText();
    var anyText = ayahMode() ? !!(current.ayahs[0] && current.ayahs[0].text) : !!current.text;
    if (fText) fText.textContent = txt;
    /* لو النص مخفي أو مش متاح، الفراغ بيتملى بلوجو كبير واسم السورة والشيخ */
    var heroOn = !anyText || !textShown;
    if (fTextWrap) {
      fTextWrap.classList.toggle('no-text', !anyText);
      fTextWrap.classList.toggle('txt-off', !textShown);
    }
    if (fHero) fHero.classList.toggle('on', heroOn);
    if (fAvatar) {
      var src = current.photo || '/icon.svg';
      var img = fAvatar.querySelector('img');
      if (img && img.getAttribute('src') !== src) img.setAttribute('src', src);
      fAvatar.classList.toggle('photo', !!current.photo);
    }
    if (fHeroTitle) fHeroTitle.textContent = current.title || '';
    if (fHeroSheikh) fHeroSheikh.textContent = current.subtitle || '';
    if (full) {
      full.classList.toggle('bfp-notext', heroOn);
    }
    if (fAyah) fAyah.textContent = ayahMode() ? ('الآية ' + arNum((current.ai || 0) + 1) + ' من ' + arNum(current.ayahs.length)) : '';
    if (fEye) {
      fEye.innerHTML = textShown ? ICON_EYE : ICON_EYE_OFF;
      fEye.setAttribute('aria-label', textShown ? 'إخفاء النص' : 'إظهار النص');
    }
    if (mini) {
      mini.querySelector('.bp-title').textContent = current.title || '';
      mini.querySelector('.bp-sub').textContent = ayahMode()
        ? (current.subtitle || '') + ' • آية ' + arNum((current.ai || 0) + 1)
        : (current.subtitle || '');
    }
  }

  function prefetchNext() {
    if (!ayahMode()) return;
    var n = (current.ai || 0) + 1;
    var nx = current.ayahs[n];
    if (!nx) return;
    try { pre = new Audio(); pre.preload = 'auto'; pre.src = nx.url; } catch (e) {}
  }

  function setAyah(i, autoplay) {
    if (!ayahMode()) return;
    if (i < 0) i = current.ayahs.length - 1;
    if (i >= current.ayahs.length) i = 0;
    current.ai = i;
    var a = current.ayahs[i];
    audio.src = a.url;
    current.url = a.url;
    paintTrack(); paint();
    if (autoplay) audio.play().catch(function () {});
    prefetchNext();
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

  function expand() {
    if (!current) return;
    buildFull();
    showFull();
  }

  function hideAll() {
    if (full) full.classList.remove('on', 'a2-open');
    if (mini) mini.classList.remove('on');
    document.documentElement.classList.remove('bsm-player-on');
  }

  function start(track) {
    current = track;
    if (track.ayahs && track.ayahs.length) {
      textShown = true;
      setAyah(0, false);
      audio.play().catch(function () {});
    } else {
      audio.src = track.url;
      paintTrack(); paint();
      audio.play().catch(function () {});
    }
    showFull();
  }

  function play(track) {
    if (!track || !track.url) return;
    var same = current && track.key && current.key === track.key;
    if (same) {
      if (audio.paused) { audio.play().catch(function () {}); }
      else { pause(); return; }
      showFull();
      return;
    }
    start(track);
  }

  function step(dir) {
    if (ayahMode()) { setAyah((current.ai || 0) + dir, !audio.paused); return; }
    if (!current || !current.list || !current.list.length) return;
    var i = (current.index == null ? 0 : current.index) + dir;
    if (i < 0) i = current.list.length - 1;
    if (i >= current.list.length) i = 0;
    var t = current.list[i];
    current = { key: t.key, url: t.url, title: t.title, subtitle: t.subtitle, source: t.source, version: t.version, text: t.text, surahNumber: t.surahNumber, list: current.list, index: i };
    audio.src = t.url;
    audio.play().catch(function () {});
    paintTrack(); paint();
  }

  function toggle() {
    if (!current) return;
    if (audio.paused) audio.play().catch(function () {}); else audio.pause();
  }

  function pause() { audio.pause(); }

  function stop() {
    audio.pause();
    try { audio.removeAttribute('src'); audio.load(); } catch (e) {}
    current = null;
    hideAll();
    if (pushed) { pushed = false; selfPop = true; try { history.back(); } catch (e) { selfPop = false; } }
  }

  audio.addEventListener('play', function () {
    if (full && full.classList.contains('on')) { paint(); } else if (mini) { mini.classList.add('on'); }
    document.documentElement.classList.add('bsm-player-on');
    paint();
  });
  audio.addEventListener('pause', paint);
  audio.addEventListener('ended', function () {
    if (ayahMode()) {
      if (loop) { audio.currentTime = 0; audio.play().catch(function () {}); return; }
      if ((current.ai || 0) < current.ayahs.length - 1) { setAyah((current.ai || 0) + 1, true); return; }
      paint(); return;
    }
    if (!loop) paint();
  });
  audio.addEventListener('timeupdate', paint);
  audio.addEventListener('loadedmetadata', paint);
  audio.addEventListener('error', function () {
    if (ayahMode() && current && (current.ai || 0) < current.ayahs.length - 1) { setAyah((current.ai || 0) + 1, !audio.paused); }
  });

  /* الرجوع: المشغل عنده مستوى لوحده في الـhistory، فأول رجوع بيقفل الشاشة الكاملة وبس
     والباقي بيفضل زي ما هو (القسم اللي تحته). بنوقف الحدث عشان محدش يتصرف بدلنا. */
  window.addEventListener('popstate', function (e) {
    if (selfPop) {
      selfPop = false; pushed = false;
      if (e && e.stopImmediatePropagation) e.stopImmediatePropagation();
      return;
    }
    var st = null;
    try { st = history.state; } catch (err) {}
    if (st && st.bsmPlayer) { pushed = true; return; }
    if (full && full.classList.contains('on')) {
      pushed = false;
      collapse(true);
      if (e && e.stopImmediatePropagation) e.stopImmediatePropagation();
    }
  });

  window.BassamPlayer = {
    audio: audio,
    play: play,
    open: function (track) { if (track) { current = track; paintTrack(); } showFull(); },
    expand: expand,
    collapse: function () { collapse(); },
    toggle: toggle,
    pause: pause,
    stop: stop,
    isOpen: function () { return !!(full && full.classList.contains('on')); },
    current: function () { return current; },
    repaint: function () { paintTrack(); }
  };
})();

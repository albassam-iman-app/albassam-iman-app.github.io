/* مشغل مشترك: شاشة كاملة + شريط مصغّر. أي قسم يستخدمه عبر window.BassamPlayer */
(function () {
  'use strict';
  if (window.BassamPlayer) return;

  var audio = new Audio();
  audio.preload = 'none';

  var ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var ICON_DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  var ICON_NEXT = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 5.5v13l9-6.5z"/><rect x="16" y="5" width="3" height="14" rx="1"/></svg>';
  var ICON_PREV = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 5.5v13l-9-6.5z"/><rect x="5" y="5" width="3" height="14" rx="1"/></svg>';
  var ICON_REPEAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3l3 3-3 3"/><path d="M20 6H8a4 4 0 00-4 4v1"/><path d="M7 21l-3-3 3-3"/><path d="M4 18h12a4 4 0 004-4v-1"/></svg>';
  var ICON_EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>';

  var full = null, mini = null, current = null, loop = false, textShown = true;
  var fTitle, fSheikh, fChips, fText, fFill, fCur, fRem, fPlay, fRepeat, fEye, fTextWrap;

  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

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
        '<div class="bfp-textwrap"><button class="bfp-eye" aria-label="إظهار النص">' + ICON_EYE + '</button><div class="bfp-text"></div></div>' +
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
    fFill = full.querySelector('.bfp-fill');
    fCur = full.querySelector('.bfp-cur');
    fRem = full.querySelector('.bfp-rem');
    fPlay = full.querySelector('.bfp-play');
    fRepeat = full.querySelector('.bfp-repeat');
    fEye = full.querySelector('.bfp-eye');
    full.querySelector('.bfp-collapse').addEventListener('click', collapse);
    fPlay.addEventListener('click', toggle);
    fRepeat.addEventListener('click', function () {
      loop = !loop; audio.loop = loop; fRepeat.classList.toggle('on', loop);
    });
    full.querySelector('.bfp-next').addEventListener('click', function () { step(1); });
    full.querySelector('.bfp-prev').addEventListener('click', function () { step(-1); });
    fEye.addEventListener('click', function () {
      textShown = !textShown;
      fTextWrap.classList.toggle('hidden', !textShown);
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

  function paintTrack() {
    if (!current) return;
    if (fTitle) fTitle.textContent = current.title || '';
    if (fSheikh) fSheikh.textContent = current.subtitle || '';
    if (fChips) {
      var chips = [];
      if (current.source) chips.push('المصدر: ' + current.source);
      if (current.version) chips.push('النسخة: ' + current.version);
      fChips.innerHTML = chips.map(function (c) { return '<span>' + c + '</span>'; }).join('');
    }
    if (fText) {
      fText.textContent = current.text || '';
      fTextWrap.classList.toggle('hidden', !current.text || !textShown);
    }
    if (mini) {
      mini.querySelector('.bp-title').textContent = current.title || '';
      mini.querySelector('.bp-sub').textContent = current.subtitle || '';
    }
  }

  function showFull() {
    buildFull(); buildMini();
    full.classList.add('on');
    mini.classList.remove('on');
    document.documentElement.classList.add('bsm-player-on');
    paintTrack(); paint();
  }

  function collapse() {
    buildMini();
    full.classList.remove('on');
    mini.classList.add('on');
    placeMini();
  }

  function expand() {
    if (!current) return;
    buildFull();
    showFull();
  }

  function hideAll() {
    if (full) full.classList.remove('on');
    if (mini) mini.classList.remove('on');
    document.documentElement.classList.remove('bsm-player-on');
  }

  function play(track) {
    if (!track || !track.url) return;
    var same = current && current.url === track.url;
    if (same && !audio.paused) { pause(); return; }
    if (!same) {
      current = track;
      audio.src = track.url;
      if (track.text === undefined) loadText(track);
    }
    audio.play().catch(function () {});
    showFull();
  }

  function loadText(track) {
    if (!track.surahNumber) return;
    var n = track.surahNumber;
    if (n === 9) return;
    fetch('https://api.alquran.cloud/v1/surah/' + n + '/quran-uthmani')
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var a = j && j.data && j.data.ayahs && j.data.ayahs[0];
        if (a && current && current.url === track.url) {
          current.text = a.text;
          paintTrack();
        }
      })
      .catch(function () {});
  }

  function step(dir) {
    if (!current || !current.list || !current.list.length) return;
    var i = (current.index == null ? 0 : current.index) + dir;
    if (i < 0) i = current.list.length - 1;
    if (i >= current.list.length) i = 0;
    var t = current.list[i];
    current = { url: t.url, title: t.title, subtitle: t.subtitle, source: t.source, version: t.version, text: t.text, surahNumber: t.surahNumber, list: current.list, index: i };
    audio.src = t.url;
    if (current.text === undefined) loadText(current);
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
  }

  audio.addEventListener('play', function () {
    if (full && full.classList.contains('on')) { paint(); } else if (mini) { mini.classList.add('on'); }
    document.documentElement.classList.add('bsm-player-on');
    paint();
  });
  audio.addEventListener('pause', paint);
  audio.addEventListener('ended', function () { if (!loop) paint(); });
  audio.addEventListener('timeupdate', paint);
  audio.addEventListener('loadedmetadata', paint);

  window.BassamPlayer = {
    audio: audio,
    play: play,
    open: function (track) { if (track) { current = track; audio.src = track.url; paintTrack(); } showFull(); },
    expand: expand,
    collapse: collapse,
    toggle: toggle,
    pause: pause,
    stop: stop,
    isOpen: function () { return !!(full && full.classList.contains('on')); },
    current: function () { return current; }
  };
})();

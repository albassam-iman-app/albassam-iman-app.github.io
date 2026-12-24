/* شريط تشغيل مشترك (mini player) — أي قسم يقدر يستخدمه: window.BassamPlayer */
(function () {
  'use strict';
  if (window.BassamPlayer) return;

  var audio = new Audio();
  audio.preload = 'none';

  var bar = null, img, titleEl, subEl, toggleEl, progressEl, current = null, visible = false;

  var ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function navHeight() {
    var nav = document.querySelector('.bottom-nav');
    return nav ? Math.round(nav.getBoundingClientRect().height) : 62;
  }

  function place() {
    if (!bar) return;
    bar.style.bottom = (navHeight() + 8) + 'px';
  }

  function build() {
    if (bar) return;
    bar = document.createElement('div');
    bar.id = 'bsm-player-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'المشغل');
    bar.innerHTML =
      '<div class="bp-progress"><span></span></div>' +
      '<div class="bp-row">' +
        '<img class="bp-logo" src="/icon.svg" alt="" />' +
        '<div class="bp-texts"><div class="bp-title">—</div><div class="bp-sub">—</div></div>' +
        '<button class="bp-btn bp-toggle" aria-label="تشغيل أو إيقاف">' + ICON_PLAY + '</button>' +
        '<button class="bp-btn bp-close" aria-label="إغلاق المشغل">' + ICON_CLOSE + '</button>' +
      '</div>' +
      '<audio></audio>';
    document.body.appendChild(bar);
    img = bar.querySelector('.bp-logo');
    titleEl = bar.querySelector('.bp-title');
    subEl = bar.querySelector('.bp-sub');
    toggleEl = bar.querySelector('.bp-toggle');
    progressEl = bar.querySelector('.bp-progress span');
    var a = bar.querySelector('audio');
    a.replaceWith(audio);
    toggleEl.addEventListener('click', function () { toggle(); });
    bar.querySelector('.bp-close').addEventListener('click', function () { stop(); });
    window.addEventListener('resize', place);
    place();
  }

  function sync() {
    if (!toggleEl) return;
    toggleEl.innerHTML = audio.paused ? ICON_PLAY : ICON_PAUSE;
  }

  function progress() {
    if (!progressEl) return;
    var d = audio.duration;
    progressEl.style.width = (d && isFinite(d) ? Math.min(100, (audio.currentTime / d) * 100) : 0) + '%';
  }

  function show() {
    build();
    place();
    visible = true;
    bar.classList.add('on');
    document.documentElement.classList.add('bsm-player-on');
  }

  function hide() {
    if (!bar) return;
    visible = false;
    bar.classList.remove('on');
    document.documentElement.classList.remove('bsm-player-on');
  }

  function play(track) {
    if (!track || !track.url) return;
    build();
    var same = current && current.url === track.url;
    if (same && !audio.paused) { audio.pause(); return; }
    if (!same) {
      current = track;
      audio.src = track.url;
      titleEl.textContent = track.title || '';
      subEl.textContent = track.subtitle || '';
      if (track.logo) img.src = track.logo;
      progressEl.style.width = '0%';
    }
    audio.play().catch(function () {});
    show();
    sync();
  }

  function toggle() {
    if (!current) return;
    if (audio.paused) audio.play().catch(function () {}); else audio.pause();
    sync();
  }

  function pause() { audio.pause(); sync(); }

  function stop() {
    audio.pause();
    try { audio.removeAttribute('src'); audio.load(); } catch (e) {}
    current = null;
    progressEl.style.width = '0%';
    hide();
    sync();
  }

  audio.addEventListener('play', function () { show(); sync(); });
  audio.addEventListener('pause', sync);
  audio.addEventListener('ended', function () { sync(); progressEl.style.width = '0%'; });
  audio.addEventListener('timeupdate', progress);
  audio.addEventListener('loadedmetadata', progress);

  window.BassamPlayer = {
    audio: audio,
    play: play,
    toggle: toggle,
    pause: pause,
    stop: stop,
    show: show,
    hide: hide,
    isVisible: function () { return visible; },
    current: function () { return current; }
  };
})();

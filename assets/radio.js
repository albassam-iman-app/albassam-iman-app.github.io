/* قسم «الإذاعة» — ملف مستقل. بيرسم نفسه جوه عنصر section يبعته التطبيق (window.BsmRadioRef).
   محطة واحدة: إذاعة القرآن الكريم من القاهرة. مفيش أي تعديل على باقي التطبيق. */
(function () {
  'use strict';

  var STREAM = 'https://stream.radiojar.com/8s5u5tpdtwzuv';
  var NAME = 'إذاعة القرآن الكريم';
  var SUB = 'بث مباشر من القاهرة';

  var el = null;              // عنصر القسم اللي التطبيق بيبعته
  var audio = null;           // مشغل واحد بيفضل شغال حتى لو اتنقلت لقسم تاني
  var state = 'idle';         // idle | loading | playing | error
  var watch = 0;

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

  function ensureAudio() {
    if (audio) return audio;
    var a = new Audio();
    a.preload = 'none';
    a.addEventListener('playing', function () { clearWatch(); setState('playing'); });
    a.addEventListener('pause', function () { if (state !== 'error') setState('idle'); });
    a.addEventListener('error', function () { clearWatch(); setState('error'); });
    audio = a;
    return a;
  }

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
    var a = ensureAudio();
    setState('loading');
    meta();
    try {
      if (!a.src) a.src = STREAM;
      var p = a.play();
      if (p && typeof p.catch === 'function') p.catch(function () { clearWatch(); setState('error'); });
    } catch (e) { setState('error'); }
    clearWatch();
    watch = setTimeout(function () { if (state === 'loading') setState('error'); }, 25000);
  }

  function pause() {
    clearWatch();
    if (audio) { try { audio.pause(); } catch (e) {} }
    setState('idle');
  }

  function toggle() {
    if (state === 'playing' || state === 'loading') pause(); else play();
  }

  window.BsmRadioRef = function (node) {
    if (!node) { el = null; return; }   // الصوت بيكمل شغال لو اتنقلت لقسم تاني
    el = node;
    frame();
    render();
  };
})();

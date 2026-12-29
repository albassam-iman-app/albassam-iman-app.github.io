/* ===== مؤقت العمل: شريط واحد أعلى قائمة المهام ===== */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__bsmWorkTimer) return;
  window.__bsmWorkTimer = true;

  var KEY = 'bassam_work_timer_v1';
  var TZ = 'Africa/Cairo';
  var PRESETS = [
    { ms: 3600000, label: 'ساعة' },
    { ms: 7200000, label: 'ساعتان' },
    { ms: 10800000, label: '3 ساعات' }
  ];
  var MIN_LOG = 60000;

  var S = load();
  var bar = null, ui = null, customOpen = false, logOpen = false;
  var ticker = null, observer = null, pendingMount = false, building = false;
  var lastFoot = '', lastLogSig = '';
  var clearArm = false;

  function defaults() {
    return { dur: 3600000, left: 3600000, end: 0, state: 'idle', startedAt: 0, sessions: [], pendingAlert: false };
  }

  function validSession(s) {
    return s && typeof s === 'object' && typeof s.s === 'number' && typeof s.e === 'number' && typeof s.ms === 'number' && s.ms > 0;
  }

  function load() {
    var d = defaults();
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return d;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return d;
      if (typeof o.dur === 'number' && o.dur >= 60000 && o.dur <= 43200000) d.dur = Math.round(o.dur);
      if (typeof o.left === 'number' && o.left >= 0 && o.left <= d.dur) d.left = Math.round(o.left);
      if (typeof o.end === 'number' && o.end > 0) d.end = o.end;
      if (typeof o.startedAt === 'number') d.startedAt = o.startedAt;
      if (o.state === 'running' || o.state === 'paused' || o.state === 'idle' || o.state === 'done') d.state = o.state;
      if (Array.isArray(o.sessions)) d.sessions = o.sessions.filter(validSession).slice(-400);
      if (o.pendingAlert === true) d.pendingAlert = true;

      if (d.state === 'running') {
        if (!d.end) {
          d.state = 'idle';
          d.left = d.dur;
        } else if (d.end <= Date.now()) {
          // انتهت المدة والتطبيق مقفول: نسجّل الجلسة وننبّه أول ما يرجع
          d.sessions.push({ s: d.startedAt || (d.end - d.dur), e: d.end, ms: d.dur });
          d.sessions = d.sessions.slice(-400);
          d.state = 'done';
          d.left = 0;
          d.end = 0;
          d.pendingAlert = true;
        }
      } else if (d.state === 'done' && !d.pendingAlert) {
        d.state = 'idle';
        d.left = d.dur;
      }
      if (d.state === 'paused' && !(d.left > 0)) {
        d.state = 'idle';
        d.left = d.dur;
      }
    } catch (e) {}
    return d;
  }

  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }

  function remaining() {
    if (S.state === 'running') return Math.max(0, S.end - Date.now());
    return Math.max(0, S.left);
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function fmtClock(ms) {
    ms = Math.max(0, Math.round(ms / 1000) * 1000);
    var t = Math.floor(ms / 1000);
    var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return pad(h) + ':' + pad(m) + ':' + pad(s);
  }

  function fmtDur(ms) {
    var mins = Math.round(ms / 60000);
    if (mins < 1) return '0 د';
    var h = Math.floor(mins / 60), m = mins % 60;
    if (h && m) return h + 'س ' + m + 'د';
    if (h) return h + 'س';
    return m + 'د';
  }

  function dayKey(ts) {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ts));
    } catch (e) {
      var d = new Date(ts);
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }
  }

  function fmtTime(ts) {
    try {
      return new Intl.DateTimeFormat('ar-EG', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false, numberingSystem: 'latn' }).format(new Date(ts));
    } catch (e) {
      var d = new Date(ts);
      return pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
  }

  function fmtDay(ts) {
    try {
      return new Intl.DateTimeFormat('ar-EG', { timeZone: TZ, weekday: 'long', day: 'numeric', numberingSystem: 'latn' }).format(new Date(ts));
    } catch (e) { return ''; }
  }

  function todaySessions() {
    var k = dayKey(Date.now());
    return S.sessions.filter(function (s) { return dayKey(s.e) === k; });
  }

  function liveElapsed() {
    if (S.state === 'running') return Math.max(0, S.dur - remaining());
    if (S.state === 'paused') return Math.max(0, S.dur - S.left);
    return 0;
  }

  function todayTotal() {
    var t = todaySessions().reduce(function (a, s) { return a + s.ms; }, 0);
    return t + liveElapsed();
  }

  function logSession(ms) {
    if (!(ms >= MIN_LOG)) return;
    var end = Date.now();
    S.sessions.push({ s: end - ms, e: end, ms: Math.round(ms) });
    if (S.sessions.length > 400) S.sessions = S.sessions.slice(-400);
  }

  var audioCtx = null, ringTimer = null, alertEl = null, ringStopped = false;

  function getCtx() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') { try { audioCtx.resume(); } catch (e) {} }
      return audioCtx;
    } catch (e) { return null; }
  }

  function bell() {
    var ctx = getCtx();
    if (!ctx) return false;
    try {
      var t0 = ctx.currentTime + 0.02;
      var tones = [[880, 0, 0.22], [1174.66, 0.16, 0.26], [880, 0.44, 0.2], [1174.66, 0.6, 0.34]];
      tones.forEach(function (t) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.value = t[0];
        g.gain.setValueAtTime(0.0001, t0 + t[1]);
        g.gain.exponentialRampToValueAtTime(0.42, t0 + t[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + t[1] + t[2]);
        o.connect(g); g.connect(ctx.destination);
        o.start(t0 + t[1]);
        o.stop(t0 + t[1] + t[2] + 0.03);
      });
      return true;
    } catch (e) { return false; }
  }

  function buzz() {
    try { if (navigator.vibrate) navigator.vibrate([280, 140, 280]); } catch (e) {}
  }

  function startRinging() {
    ringStopped = false;
    stopRinging(true);
    bell();
    buzz();
    ringTimer = window.setInterval(function () {
      bell();
      buzz();
    }, 2600);
  }

  function stopRinging(keepFlag) {
    if (ringTimer) { window.clearInterval(ringTimer); ringTimer = null; }
    if (!keepFlag) ringStopped = true;
  }

  function notifyDone() {
    try {
      if (!('Notification' in window) || window.Notification.permission !== 'granted') return;
      if (!('serviceWorker' in navigator)) return;
      navigator.serviceWorker.ready.then(function (reg) {
        reg.showNotification('انتهى الوقت المحدد', {
          body: 'مؤقت العمل في البسّام',
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: 'bsm-work-timer',
          silent: false
        });
      }).catch(function () {});
    } catch (e) {}
  }

  function hideAlert() {
    if (alertEl && alertEl.parentNode) alertEl.parentNode.removeChild(alertEl);
    alertEl = null;
  }

  function showAlert(silent) {
    if (alertEl) return;
    alertEl = document.createElement('div');
    alertEl.className = 'bsm-alert';
    alertEl.setAttribute('data-bsm-timer', '1');
    alertEl.innerHTML =
      '<div class="ba-card" role="alertdialog" aria-modal="true" aria-labelledby="ba-title">' +
        '<div class="ba-ico">⏰</div>' +
        '<div class="ba-title" id="ba-title">انتهى الوقت المحدد</div>' +
        '<div class="ba-sub">خلصت مدة الجلسة، تقدر تكمّل شوية كمان أو تبدأ من جديد.</div>' +
        '<div class="ba-row">' +
          '<button type="button" class="ba-btn primary" data-a="done">تم، انتهيت</button>' +
          '<button type="button" class="ba-btn" data-a="extend">تمديد الوقت</button>' +
        '</div>' +
        '<div class="ba-ext" hidden>' +
          '<button type="button" class="ba-chip" data-add="300000">+5 د</button>' +
          '<button type="button" class="ba-chip" data-add="600000">+10 د</button>' +
          '<button type="button" class="ba-chip" data-add="900000">+15 د</button>' +
        '</div>' +
        '<button type="button" class="ba-stop" data-a="stop">إيقاف التنبيه</button>' +
      '</div>';
    document.body.appendChild(alertEl);
    alertEl.addEventListener('click', onAlertClick);
    if (silent) { stopRinging(); } else { startRinging(); }
  }

  function onAlertClick(ev) {
    var t = ev.target;
    if (!t || !t.closest || !alertEl) return;
    var btn = t.closest('[data-a],[data-add]');
    if (!btn) return;
    ev.preventDefault();

    if (btn.hasAttribute('data-add')) {
      var add = Number(btn.getAttribute('data-add'));
      stopRinging();
      hideAlert();
      S.state = 'running';
      S.left = add;
      S.startedAt = Date.now();
      S.end = Date.now() + add;
      save();
      render();
      ensureTicker();
      return;
    }
    var a = btn.getAttribute('data-a');
    if (a === 'stop') {
      stopRinging();
      btn.textContent = 'التنبيه متوقف';
      btn.disabled = true;
      return;
    }
    if (a === 'extend') {
      var box = alertEl.querySelector('.ba-ext');
      if (box) box.hidden = !box.hidden;
      return;
    }
    if (a === 'done') {
      stopRinging();
      hideAlert();
      S.state = 'idle';
      S.left = S.dur;
      S.end = 0;
      S.startedAt = 0;
      save();
      render();
    }
  }

  // ---------- الحالة ----------
  function start() {
    if (!(S.left > 0)) S.left = S.dur;
    S.startedAt = Date.now();
    S.state = 'running';
    S.end = Date.now() + S.left;
    save();
    render();
    ensureTicker();
  }

  function pause() {
    if (S.state !== 'running') return;
    S.left = remaining();
    S.end = 0;
    S.state = 'paused';
    save();
    render();
  }

  function reset() {
    if (S.state === 'running' || S.state === 'paused') logSession(liveElapsed());
    S.state = 'idle';
    S.left = S.dur;
    S.end = 0;
    S.startedAt = 0;
    save();
    render();
  }

  function finish() {
    if (S.state !== 'running') return;
    var wasHidden = document.hidden;
    S.sessions.push({ s: S.startedAt || (Date.now() - S.dur), e: Date.now(), ms: S.dur });
    if (S.sessions.length > 400) S.sessions = S.sessions.slice(-400);
    S.state = 'done';
    S.left = 0;
    S.end = 0;
    S.startedAt = 0;
    S.pendingAlert = false;
    save();
    render();
    if (wasHidden || document.hidden) notifyDone();
    showAlert(false);
  }

  function setDuration(ms) {
    if (S.state === 'running' || S.state === 'paused') return;
    S.dur = ms;
    S.left = ms;
    S.state = 'idle';
    S.end = 0;
    save();
    render();
  }

  // ---------- العرض ----------
  function build() {
    building = true;
    var w = document.createElement('div');
    w.className = 'bsm-timer bassam-card';
    w.setAttribute('data-bsm-timer', '1');
    w.innerHTML =
      '<div class="bt-top">' +
        '<span class="bt-label"><span class="bt-ico">⏱</span>مؤقت العمل</span>' +
        '<span class="bt-clock" data-r="clock">00:00:00</span>' +
        '<span class="bt-actions">' +
          '<button type="button" class="bt-btn primary" data-r="main">بدء</button>' +
          '<button type="button" class="bt-btn icon" data-r="reset" title="إعادة ضبط" aria-label="إعادة ضبط" hidden>↺</button>' +
        '</span>' +
      '</div>' +
      '<div class="bt-chips" data-r="chips"></div>' +
      '<div class="bt-custom" data-r="custom" hidden>' +
        '<input class="bt-input" data-r="cin" type="number" inputmode="numeric" min="1" max="720" placeholder="المدة بالدقائق">' +
        '<button type="button" class="bt-btn primary" data-r="cok">تم</button>' +
      '</div>' +
      '<div class="bt-track" data-r="track" hidden><div class="bt-fill" data-r="fill"></div></div>' +
      '<button type="button" class="bt-foot" data-r="foot" hidden></button>' +
      '<div class="bt-log" data-r="log" hidden></div>';

    ui = {
      clock: w.querySelector('[data-r="clock"]'),
      main: w.querySelector('[data-r="main"]'),
      reset: w.querySelector('[data-r="reset"]'),
      chips: w.querySelector('[data-r="chips"]'),
      custom: w.querySelector('[data-r="custom"]'),
      cin: w.querySelector('[data-r="cin"]'),
      cok: w.querySelector('[data-r="cok"]'),
      track: w.querySelector('[data-r="track"]'),
      fill: w.querySelector('[data-r="fill"]'),
      foot: w.querySelector('[data-r="foot"]'),
      log: w.querySelector('[data-r="log"]')
    };

    PRESETS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'bt-chip';
      b.setAttribute('data-ms', String(p.ms));
      b.textContent = p.label;
      ui.chips.appendChild(b);
    });
    var c = document.createElement('button');
    c.type = 'button';
    c.className = 'bt-chip';
    c.setAttribute('data-custom', '1');
    c.textContent = 'مخصص';
    ui.chips.appendChild(c);

    w.addEventListener('click', onClick);

    bar = w;
    building = false;
    render();
  }

  function onClick(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var btn = t.closest('[data-r],[data-ms],[data-custom]');
    if (!btn || !bar.contains(btn)) return;
    ev.preventDefault();

    if (btn.hasAttribute('data-ms')) { setDuration(Number(btn.getAttribute('data-ms'))); return; }
    if (btn.hasAttribute('data-custom')) {
      customOpen = !customOpen;
      if (customOpen) setTimeout(function () { try { ui.cin.focus(); } catch (e) {} }, 30);
      render();
      return;
    }
    var r = btn.getAttribute('data-r');
    if (r === 'main') {
      if (S.state === 'running') pause();
      else if (S.state === 'paused') { S.state = 'running'; S.end = Date.now() + S.left; save(); render(); ensureTicker(); }
      else start();
      return;
    }
    if (r === 'reset') { reset(); return; }
    if (r === 'cok') { commitCustom(); return; }
    if (r === 'foot') { logOpen = !logOpen; clearArm = false; render(); return; }
    if (r === 'clear') { clearArm = true; render(); return; }
    if (r === 'clearno') { clearArm = false; render(); return; }
    if (r === 'clearyes') {
      clearArm = false;
      logOpen = false;
      S.sessions = [];
      save();
      lastLogSig = '';
      lastFoot = '';
      render();
      return;
    }
  }

  function commitCustom() {
    var v = Number(String(ui.cin.value || '').replace(/[^\d]/g, ''));
    if (!(v >= 1)) { try { ui.cin.focus(); } catch (e) {} return; }
    if (v > 720) v = 720;
    customOpen = false;
    ui.cin.value = '';
    setDuration(v * 60000);
  }

  function renderChips() {
    var idle = (S.state === 'idle');
    ui.chips.hidden = !idle;
    ui.custom.hidden = !(idle && customOpen);
    if (!idle) return;
    var chips = ui.chips.querySelectorAll('.bt-chip');
    for (var i = 0; i < chips.length; i++) {
      var el = chips[i];
      var ms = el.getAttribute('data-ms');
      var on = ms ? Number(ms) === S.dur : !PRESETS.some(function (p) { return p.ms === S.dur; });
      el.classList.toggle('on', !!on);
    }
  }

  function renderLog() {
    var rows = [];
    var today = todaySessions().slice().reverse().slice(0, 5);
    if (!today.length) {
      rows.push('<div class="bt-empty">مفيش جلسات النهارده لسه.</div>');
    } else {
      today.forEach(function (s) {
        rows.push('<div class="bt-row"><span>بدأت</span><b>' + fmtTime(s.s) + '</b><span>' + fmtDur(s.ms) + '</span></div>');
      });
    }
    var byDay = {};
    S.sessions.forEach(function (s) { var k = dayKey(s.e); byDay[k] = (byDay[k] || 0) + s.ms; });
    var keys = Object.keys(byDay).sort().reverse();
    var shown = 0;
    for (var i = 0; i < keys.length && shown < 5; i++) {
      if (keys[i] === dayKey(Date.now())) continue;
      var ts = new Date(keys[i] + 'T12:00:00').getTime();
      rows.push('<div class="bt-row bt-day"><b>' + fmtDay(ts) + '</b><span>' + fmtDur(byDay[keys[i]]) + '</span></div>');
      shown++;
    }
    if (S.sessions.length) {
      if (clearArm) {
        rows.push('<div class="bt-confirm"><span>تمسح السجل كله؟</span>' +
          '<button type="button" class="bt-mini danger" data-r="clearyes">امسح</button>' +
          '<button type="button" class="bt-mini" data-r="clearno">إلغاء</button></div>');
      } else {
        rows.push('<div class="bt-clear-row"><button type="button" class="bt-mini" data-r="clear">مسح السجل</button></div>');
      }
    }
    ui.log.innerHTML = rows.join('');
    ui.log.hidden = !logOpen;
    ui.foot.classList.toggle('open', logOpen);
  }

  function render() {
    if (!bar || !ui) return;
    building = true;
    try {
      var left = remaining();
      var running = S.state === 'running';
      var paused = S.state === 'paused';
      var done = S.state === 'done';
      var idle = S.state === 'idle';

      bar.classList.toggle('bt-running', running);
      bar.classList.toggle('bt-done', done);

      ui.clock.textContent = done ? 'خلص الوقت' : fmtClock(idle ? S.dur : left);

      if (running) ui.main.textContent = 'إيقاف';
      else if (paused) ui.main.textContent = 'استكمال';
      else ui.main.textContent = 'بدء';

      ui.reset.hidden = idle;
      renderChips();

      var showTrack = !idle;
      ui.track.hidden = !showTrack;
      if (showTrack) {
        var pct = S.dur > 0 ? Math.min(100, Math.max(0, ((S.dur - left) / S.dur) * 100)) : 0;
        ui.fill.style.width = pct + '%';
      }

      var total = todayTotal();
      var count = todaySessions().length;
      ui.foot.hidden = !(total >= 60000 || S.sessions.length > 0);
      if (!ui.foot.hidden) {
        var txt = 'اليوم: ' + fmtDur(total);
        if (count > 0) txt += ' · ' + (count === 1 ? 'جلسة واحدة' : count + ' جلسات');
        if (txt !== lastFoot) {
          lastFoot = txt;
          ui.foot.innerHTML = '<span>' + txt + '</span><span class="bt-caret">⌄</span>';
        }
      }
      var logSig = S.state + '|' + S.sessions.length + '|' + (logOpen ? 1 : 0) + '|' + count + '|' + (clearArm ? 1 : 0);
      if (logSig !== lastLogSig) {
        lastLogSig = logSig;
        renderLog();
      } else {
        ui.log.hidden = !logOpen;
        ui.foot.classList.toggle('open', logOpen);
      }
    } finally {
      building = false;
    }
  }

  // ---------- التثبيت في الصفحة ----------
  function countersRow() {
    var all = document.querySelectorAll('div.grid-cols-4');
    for (var i = 0; i < all.length; i++) {
      var n = all[i];
      if (!n.querySelector('button')) continue;
      if (n.textContent.indexOf('المحددة') === -1) continue;
      if (!n.closest('#sec-tasks')) continue;
      return n;
    }
    return null;
  }

  function mount() {
    if (building) return;
    var row = countersRow();
    if (!row || !row.parentNode) return;
    if (!bar) build();
    if (bar.parentNode !== row.parentNode || bar.nextElementSibling !== row) {
      try { row.parentNode.insertBefore(bar, row); } catch (e) { return; }
    }
    render();
    ensureTicker();
    if (S.pendingAlert) {
      S.pendingAlert = false;
      save();
      setTimeout(function () { showAlert(true); }, 300);
    }
  }

  function ensureTicker() {
    if (S.state !== 'running') {
      if (ticker) { window.clearInterval(ticker); ticker = null; }
      return;
    }
    if (ticker) return;
    ticker = window.setInterval(function () {
      if (S.state !== 'running') { ensureTicker(); return; }
      if (remaining() <= 0) { finish(); return; }
      render();
    }, 250);
  }

  function tryMount() {
    if (building) return;
    try { mount(); } catch (e) {}
  }

  function scheduleMount() {
    if (pendingMount) return;
    pendingMount = true;
    [60, 240, 700, 1500].forEach(function (d) {
      window.setTimeout(function () {
        tryMount();
        if (d === 1500) pendingMount = false;
      }, d);
    });
  }

  function watch() {
    if (observer || !window.MutationObserver) return;
    observer = new MutationObserver(function (records) {
      if (building) return;
      var outside = false;
      for (var i = 0; i < records.length; i++) {
        var t = records[i].target;
        if (bar && (t === bar || (t.closest && t.closest('[data-bsm-timer]')))) continue;
        outside = true;
        break;
      }
      if (outside) scheduleMount();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function boot() {
    watch();
    mount();
    // شبكة أمان: القسم بيتعاد بناؤه مع تحديثات التطبيق، فنتأكد إن الشريط في مكانه
    window.setInterval(function () { tryMount(); }, 1000);
    document.addEventListener('visibilitychange', function () {
      if (S.state === 'running' && remaining() <= 0) { finish(); return; }
      if (!document.hidden) {
        render();
        scheduleMount();
        if (alertEl && !ringStopped) startRinging();
      }
    });
    window.addEventListener('focus', function () {
      if (S.state === 'running' && remaining() <= 0) { finish(); return; }
      render();
    });
    window.addEventListener('pagehide', function () { save(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

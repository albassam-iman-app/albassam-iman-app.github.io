/* قسم «العبادات» — ملف مستقل تمامًا.
   لا يلمس أي جزء من التطبيق: يرسم نفسه داخل عنصر section يعطيه إياه التطبيق (window.BsmWorshipRef).
   الصلوات الخمس بالترتيب، تسجيل يدوي بضغطة، حفظ تلقائي، تصفير مع بداية كل يوم، ونسبة إنجاز. */
(function () {
  'use strict';

  var KEY = 'bassam_worship_v1';
  var SK = 'bassam_worship_sunnah_v1';
  var TZ = 'Africa/Cairo';
  var PRAYERS = [
    { id: 'fajr', name: 'صلاة الفجر' },
    { id: 'dhuhr', name: 'صلاة الظهر' },
    { id: 'asr', name: 'صلاة العصر' },
    { id: 'maghrib', name: 'صلاة المغرب' },
    { id: 'isha', name: 'صلاة العشاء' }
  ];

  /* السنن الرواتب — قسم اختياري تحت الفروض، وإحصائياته منفصلة تمامًا */
  var SUNNAH = [
    { id: 's_fajr', name: 'سنة الفجر', note: 'ركعتان قبل الفجر' },
    { id: 's_dhuhr_b', name: 'سنة الظهر القبلية', note: '٤ ركعات' },
    { id: 's_dhuhr_a', name: 'سنة الظهر البعدية', note: 'ركعتان' },
    { id: 's_maghrib', name: 'سنة المغرب', note: 'ركعتان بعد المغرب' },
    { id: 's_isha', name: 'سنة العشاء', note: 'ركعتان بعد العشاء' }
  ];

  /* رسائل التشجيع — الأولى ثابتة بطلب بسام، والباقي متنوّع وخفيف */
  var FIRST_MSG = 'اللهم بارك، كمل، جزاك الله خيرًا 🤍';
  var MSGS = [
    'ما شاء الله، ربنا يتقبل 🤍',
    'تمام، كمّل على كده 🌿',
    'اللهم بارك، خطوة بخطوة 🌱',
    'أحسنت، جزاك الله خيرًا ✨'
  ];
  var ALL_MSG = 'ما شاء الله! أتممت صلواتك الخمس النهاردة 🤍';

  var mountEl = null;
  var cssDone = false;
  var toastEl = null;
  var toastTimer = null;
  var dayTimer = null;
  var state = { date: '', done: {}, first: false, history: {}, cycleStart: '', cycles: [], weekStart: '', weeks: [] };
  var sunnahState = { date: '', done: {} };
  var sunnahOpen = false;

  /* ---------- اليوم والحفظ ---------- */
  function today() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch (e) {
      var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
      return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
    }
  }

  /* تخزين الإصدار الثاني: وقت لكل صلاة + سجل الأيام السابقة.
     بنقرا بيانات النسخة القديمة (done:true) ونحوّلها من غير ما نضيّع أي حاجة. */
  function load() {
    var raw = null, t = today(), out = { date: t, done: {}, first: false, history: {}, cycleStart: t, cycles: [], weekStart: saturdayOf(t), weeks: [] };
    try { raw = JSON.parse(window.localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    if (!raw || typeof raw !== 'object') return out;

    /* السجل السابق */
    if (raw.history && typeof raw.history === 'object') {
      for (var k in raw.history) {
        if (!raw.history.hasOwnProperty(k)) continue;
        var h = raw.history[k];
        if (!h || typeof h !== 'object' || !h.done) continue;
        var hd = {};
        for (var i = 0; i < PRAYERS.length; i++) {
          var v = h.done[PRAYERS[i].id];
          if (v) hd[PRAYERS[i].id] = typeof v === 'number' ? v : null;
        }
        if (Object.keys(hd).length) out.history[k] = { done: hd };
      }
    }

    var src = raw.done && typeof raw.done === 'object' ? raw.done : {};
    var done = {};
    for (var m = 0; m < PRAYERS.length; m++) {
      var val = src[PRAYERS[m].id];
      if (val) done[PRAYERS[m].id] = typeof val === 'number' ? val : null;
    }

    if (raw.date === t) {
      /* نفس اليوم */
      out.done = done;
      out.first = !!raw.first;
    } else if (raw.date && Object.keys(done).length) {
      /* يوم جديد: بنحفظ يوم أمس في السجل قبل التصفير — السجل ما بيضيعش */
      out.history[raw.date] = { done: done };
    }
    out.history = prune(out.history);

    /* دورة الالتزام: تاريخ البداية بيتسجل أول مرة وبيفضل ثابت */
    if (typeof raw.cycleStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.cycleStart)) out.cycleStart = raw.cycleStart;
    if (raw.cycles && Object.prototype.toString.call(raw.cycles) === '[object Array]') {
      for (var c = 0; c < raw.cycles.length && c < 24; c++) {
        var cy = raw.cycles[c];
        if (cy && typeof cy.start === 'string' && typeof cy.end === 'string') {
          out.cycles.push({ start: cy.start, end: cy.end, done: +cy.done || 0, full: +cy.full || 0, days: +cy.days || 0 });
        }
      }
    }
    /* أسبوع السبت–الجمعة */
    if (typeof raw.weekStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.weekStart)) out.weekStart = raw.weekStart;
    if (raw.weeks && Object.prototype.toString.call(raw.weeks) === '[object Array]') {
      for (var w = 0; w < raw.weeks.length && w < 24; w++) {
        var wk = raw.weeks[w];
        if (wk && typeof wk.start === 'string' && typeof wk.end === 'string') {
          out.weeks.push({ start: wk.start, end: wk.end, done: +wk.done || 0, full: +wk.full || 0, days: +wk.days || 0 });
        }
      }
    }
    return out;
  }

  function prune(h) {
    var keys = Object.keys(h).sort();
    if (keys.length > 400) {
      var cut = {};
      for (var i = keys.length - 400; i < keys.length; i++) cut[keys[i]] = h[keys[i]];
      return cut;
    }
    return h;
  }

  function save() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ v: 3, date: state.date, done: state.done, first: state.first, history: state.history || {}, cycleStart: state.cycleStart, cycles: state.cycles || [], weekStart: state.weekStart, weeks: state.weeks || [] }));
    } catch (e) {}
  }

  /* السنن الرواتب: تخزين منفصل تمامًا عن الفروض */
  function loadSunnah() {
    var t = today(), out = { date: t, done: {} };
    try {
      var raw = JSON.parse(window.localStorage.getItem(SK) || 'null');
      if (!raw || typeof raw !== 'object' || raw.date !== t) return out;
      var src = raw.done && typeof raw.done === 'object' ? raw.done : {};
      for (var i = 0; i < SUNNAH.length; i++) if (src[SUNNAH[i].id]) out.done[SUNNAH[i].id] = typeof src[SUNNAH[i].id] === 'number' ? src[SUNNAH[i].id] : null;
      return out;
    } catch (e) { return out; }
  }

  function saveSunnah() {
    try { window.localStorage.setItem(SK, JSON.stringify({ date: sunnahState.date, done: sunnahState.done })); } catch (e) {}
  }

  function countSunnah() {
    var n = 0;
    for (var i = 0; i < SUNNAH.length; i++) if (sunnahState.done[SUNNAH[i].id]) n += 1;
    return n;
  }

  function count() {
    var n = 0;
    for (var i = 0; i < PRAYERS.length; i++) if (state.done[PRAYERS[i].id]) n += 1;
    return n;
  }

  /* ---------- الأنماط ---------- */
  function injectCss() {
    if (cssDone || document.getElementById('bsw-css')) return;
    cssDone = true;
    var st = document.createElement('style');
    st.id = 'bsw-css';
    st.textContent = [
      '#sec-worship{margin-bottom:16px}',
      '#sec-worship .bsw-card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow);padding:16px;margin-bottom:13px}',
      '#sec-worship .bsw-head{display:flex;align-items:center;gap:10px;margin-bottom:12px}',
      '#sec-worship .bsw-ic{width:38px;height:38px;border-radius:11px;background:var(--accent-soft);display:flex;align-items:center;justify-content:center;font-size:19px;flex:0 0 auto}',
      '#sec-worship .bsw-title{font-size:18px;font-weight:700;color:var(--primary);line-height:1.25}',
      '#sec-worship .bsw-sub{font-size:11px;font-weight:400;color:var(--text-soft);margin-top:2px}',
      '#sec-worship .bsw-meter{display:flex;align-items:center;gap:14px}',
      '#sec-worship .bsw-pct{flex:0 0 auto;text-align:center;min-width:66px}',
      '#sec-worship .bsw-pct b{display:block;font-size:26px;font-weight:700;line-height:1;color:var(--primary);font-variant-numeric:tabular-nums}',
      '#sec-worship .bsw-pct span{display:block;font-size:10.5px;color:var(--text-soft);margin-top:4px}',
      '#sec-worship .bsw-right{flex:1;min-width:0}',
      '#sec-worship .bsw-seg{display:flex;gap:5px}',
      '#sec-worship .bsw-seg i{flex:1;height:9px;border-radius:99px;background:var(--bg-soft);border:1px solid var(--border);transition:background .35s,border-color .35s}',
      '#sec-worship .bsw-seg i.on{background:linear-gradient(90deg,var(--primary),var(--accent));border-color:transparent}',
      '#sec-worship .bsw-meta{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--text-soft);margin-top:8px}',
      '#sec-worship .bsw-list{display:flex;flex-direction:column;gap:7px}',
      '#sec-worship .bsw-row{display:flex;align-items:center;gap:10px;padding:6px 8px 6px 10px;border-radius:14px;border:1px solid var(--border);background:var(--bg-soft);transition:background .3s,border-color .3s}',
      '#sec-worship .bsw-row.done{background:var(--accent-soft);border-color:var(--accent)}',
      '#sec-worship .bsw-badge{width:27px;height:27px;border-radius:50%;border:1.5px dashed var(--border);background:var(--card);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:transparent;flex:0 0 auto;transition:all .25s}',
      '#sec-worship .bsw-row.done .bsw-badge{background:var(--primary);border:1.5px solid var(--primary);color:#fff}',
      '#sec-worship .bsw-name{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;line-height:1.35;font-size:14.5px;font-weight:600;color:var(--text);transition:color .3s}',
      '#sec-worship .bsw-row.done .bsw-name{color:var(--primary)}',
      '#sec-worship .bsw-btn{flex:0 0 auto;font-family:inherit;font-size:12.5px;font-weight:600;padding:0 14px;min-height:38px;border-radius:99px;border:1px solid var(--primary);background:var(--card);color:var(--primary);cursor:pointer;transition:all .2s;-webkit-tap-highlight-color:transparent}',
      '#sec-worship .bsw-btn:active{transform:scale(.96)}',
      '#sec-worship .bsw-row.done .bsw-btn{background:var(--primary);color:#fff}',
      '#sec-worship .bsw-hint{font-size:11px;color:var(--text-soft);text-align:center;margin-top:11px}',
      '#bsw-toast{position:fixed;bottom:172px;left:50%;transform:translate(-50%,100px);background:var(--primary);color:#fff;padding:12px 22px;border-radius:30px;font-size:13.5px;box-shadow:var(--shadow-lg);opacity:0;pointer-events:none;z-index:210;max-width:calc(100vw - 32px);text-align:center;transition:all .35s}',
      '#sec-worship .bsw-time{font-size:10.5px;font-weight:500;color:var(--text-soft)}',
      '#sec-worship .bsw-row.done .bsw-time{color:var(--primary);opacity:.9}',
      '#sec-worship .bsw-note{font-size:10.5px;font-weight:400;color:var(--text-soft)}',
      '#sec-worship .bsw-shead{display:flex;align-items:center;gap:10px;width:100%;background:transparent;border:0;padding:0;font-family:inherit;cursor:pointer;text-align:right}',
      '#sec-worship .bsw-sic{width:34px;height:34px;border-radius:10px;background:var(--bg-soft);display:flex;align-items:center;justify-content:center;font-size:17px;flex:0 0 auto}',
      '#sec-worship .bsw-stxt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}',
      '#sec-worship .bsw-stitle{font-size:15px;font-weight:700;color:var(--primary)}',
      '#sec-worship .bsw-ssub{font-size:11px;font-weight:400;color:var(--text-soft)}',
      '#sec-worship .bsw-scount{font-size:11.5px;font-weight:600;color:var(--text-soft);background:var(--bg-soft);border:1px solid var(--border);border-radius:99px;padding:3px 9px;flex:0 0 auto}',
      '#sec-worship .bsw-chev{font-size:13px;color:var(--text-soft);transition:transform .25s;flex:0 0 auto}',
      '#sec-worship .bsw-sunnah.open .bsw-chev{transform:rotate(180deg)}',
      '#sec-worship .bsw-sbody{display:none;margin-top:12px}',
      '#sec-worship .bsw-sunnah.open .bsw-sbody{display:block}',
      '#sec-worship .bsw-srow .bsw-badge{width:24px;height:24px}',
      '#sec-worship .bsw-sbtn{min-height:34px;padding:0 12px;font-size:12px}',
      '#sec-worship .bsw-head2{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:11px}',
      '#sec-worship .bsw-h2{font-size:14.5px;font-weight:700;color:var(--primary)}',
      '#sec-worship .bsw-h2n{font-size:10.5px;color:var(--text-soft)}',
      '#sec-worship .bsw-stats{display:grid;grid-template-columns:1fr 1fr;gap:9px}',
      '#sec-worship .bsw-stat{background:var(--bg-soft);border:1px solid var(--border);border-radius:14px;padding:10px}',
      '#sec-worship .bsw-stat-lbl{font-size:11px;color:var(--text-soft)}',
      '#sec-worship .bsw-stat-val{font-size:14.5px;font-weight:700;color:var(--primary);margin-top:2px;font-variant-numeric:tabular-nums}',
      '#sec-worship .bsw-sbar{height:6px;border-radius:99px;background:var(--card);border:1px solid var(--border);overflow:hidden;margin-top:7px}',
      '#sec-worship .bsw-sbar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--primary),var(--accent));transition:width .5s}',
      '#sec-worship .bsw-stat-sub{font-size:10.5px;color:var(--text-soft);margin-top:5px}',
      '#sec-worship .bsw-log{display:flex;flex-direction:column;gap:6px}',
      '#sec-worship .bsw-logrow{display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--bg-soft);border:1px solid var(--border);border-radius:12px;padding:8px 11px}',
      '#sec-worship .bsw-logrow .d{font-size:12.5px;font-weight:600;color:var(--text)}',
      '#sec-worship .bsw-logrow .n{font-size:11px;font-weight:700;color:var(--primary);background:var(--accent-soft);border-radius:99px;padding:2px 8px;flex:0 0 auto}',
      '#sec-worship .bsw-cycle-dates{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:10px}',
      '#sec-worship .bsw-cd{background:var(--bg-soft);border:1px solid var(--border);border-radius:14px;padding:9px 10px;display:flex;flex-direction:column;gap:2px}',
      '#sec-worship .bsw-cd span{font-size:10.5px;color:var(--text-soft)}',
      '#sec-worship .bsw-cd b{font-size:13px;font-weight:700;color:var(--primary)}',
      '#sec-worship .bsw-h3{font-size:13px}',
      '#sec-worship .bsw-cycles-head{margin:14px 0 8px}',
      '#sec-worship .bsw-empty{font-size:12px;color:var(--text-soft);text-align:center;padding:6px 0}',
      '#bsw-toast.show{opacity:1;transform:translate(-50%,0)}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- الرسم ---------- */
  var CHECK_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5 10-11"/></svg>';

  function frame() {
    var rows = '';
    for (var i = 0; i < PRAYERS.length; i++) {
      var p = PRAYERS[i];
      rows += '<div class="bsw-row" data-row="' + p.id + '">' +
        '<span class="bsw-badge" aria-hidden="true">' + CHECK_SVG + '</span>' +
        '<span class="bsw-name">' + p.name + '<span class="bsw-time" data-time="' + p.id + '"></span></span>' +
        '<button type="button" class="bsw-btn" data-act="toggle" data-p="' + p.id + '" aria-pressed="false">تمت الصلاة</button>' +
        '</div>';
    }
    var segs = '';
    for (var j = 0; j < PRAYERS.length; j++) segs += '<i data-seg="' + j + '"></i>';

    var srows = '';
    for (var q = 0; q < SUNNAH.length; q++) {
      var sn = SUNNAH[q];
      srows += '<div class="bsw-row bsw-srow" data-srow="' + sn.id + '">' +
        '<span class="bsw-badge bsw-sbadge" aria-hidden="true">' + CHECK_SVG + '</span>' +
        '<span class="bsw-name">' + sn.name + '<span class="bsw-note">' + sn.note + '</span></span>' +
        '<button type="button" class="bsw-btn bsw-sbtn" data-act="stoggle" data-s="' + sn.id + '" aria-pressed="false">تمت</button>' +
        '</div>';
    }

    mountEl.innerHTML =
      '<div class="bsw-card">' +
        '<div class="bsw-head">' +
          '<div class="bsw-ic">🕌</div>' +
          '<div><div class="bsw-title">العبادات</div><div class="bsw-sub">صلواتك الخمس — سجّل كل صلاة بضغطة واحدة</div></div>' +
        '</div>' +
        '<div class="bsw-meter">' +
          '<div class="bsw-pct"><b id="bsw-pct">0%</b><span>إنجاز اليوم</span></div>' +
          '<div class="bsw-right">' +
            '<div class="bsw-seg">' + segs + '</div>' +
            '<div class="bsw-meta"><span id="bsw-count">تم تسجيل 0 من 5</span><span id="bsw-left">فاضل 5</span></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="bsw-card">' +
        '<div class="bsw-list">' + rows + '</div>' +
        '<div class="bsw-hint">لو سجّلت صلاة بالغلط، اضغط الزر تاني للتراجع</div>' +
      '</div>' +
      '<div class="bsw-card bsw-sunnah" id="bsw-sunnah">' +
        '<button type="button" class="bsw-shead" data-act="scollapse" aria-expanded="false" aria-controls="bsw-sbody">' +
          '<span class="bsw-sic">🌿</span>' +
          '<span class="bsw-stxt"><span class="bsw-stitle">السنن الرواتب</span><span class="bsw-ssub">اختياري — إحصائياته منفصلة عن الفروض</span></span>' +
          '<span class="bsw-scount" id="bsw-scount">0 من 5</span>' +
          '<span class="bsw-chev"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.5l6 6 6-6"/></svg></span>' +
        '</button>' +
        '<div class="bsw-sbody" id="bsw-sbody">' +
          '<div class="bsw-list">' + srows + '</div>' +
          '<div class="bsw-hint">السنن ما تسجّلش صلوات مفروضة، وعدادها لوحده</div>' +
        '</div>' +
      '</div>' +
      '<div class="bsw-card">' +
        '<div class="bsw-head2"><span class="bsw-h2">🔁 الدورة الحالية</span><span class="bsw-h2n" id="bsw-cycle-left"></span></div>' +
        '<div class="bsw-cycle-dates">' +
          '<div class="bsw-cd"><span>تبدأ</span><b id="bsw-cycle-start"></b></div>' +
          '<div class="bsw-cd"><span>تنتهي</span><b id="bsw-cycle-end"></b></div>' +
        '</div>' +
        '<div class="bsw-sbar"><i id="bsw-cycle-bar"></i></div>' +
        '<div class="bsw-stat-sub" id="bsw-cycle-day"></div>' +
        '<div id="bsw-cycles-wrap"></div>' +
      '</div>' +
      '<div class="bsw-card">' +
        '<div class="bsw-head2"><span class="bsw-h2">📊 الإحصائيات</span><span class="bsw-h2n">الفروض فقط</span></div>' +
        '<div class="bsw-stats">' +
          '<div class="bsw-stat"><div class="bsw-stat-lbl">هذا الأسبوع</div><div class="bsw-stat-val" id="bsw-wk">0 من 35</div><div class="bsw-sbar"><i id="bsw-wkbar"></i></div><div class="bsw-stat-sub" id="bsw-wksub">0 يوم مكتمل</div></div>' +
          '<div class="bsw-stat"><div class="bsw-stat-lbl">هذه الدورة</div><div class="bsw-stat-val" id="bsw-mo">0 من 0</div><div class="bsw-sbar"><i id="bsw-mobar"></i></div><div class="bsw-stat-sub" id="bsw-mosub">0 يوم مكتمل</div></div>' +
        '</div>' +
        '<div class="bsw-stat-sub" id="bsw-week-range"></div>' +
        '<div id="bsw-weeks-wrap"></div>' +
      '</div>' +
      '<div class="bsw-card">' +
        '<div class="bsw-head2"><span class="bsw-h2">🗓️ سجل الأيام المكتملة</span><span class="bsw-h2n" id="bsw-logtotal"></span></div>' +
        '<div class="bsw-log" id="bsw-log"></div>' +
      '</div>';

    sync();
  }

  function sync() {
    if (!mountEl) return;
    var n = count(), total = PRAYERS.length;
    for (var i = 0; i < PRAYERS.length; i++) {
      var p = PRAYERS[i];
      var row = mountEl.querySelector('[data-row="' + p.id + '"]');
      if (!row) continue;
      var on = !!state.done[p.id];
      if (on) row.classList.add('done'); else row.classList.remove('done');
      var btn = row.querySelector('.bsw-btn');
      if (btn) {
        btn.textContent = on ? '✓ تمت' : 'تمت الصلاة';
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.setAttribute('aria-label', on ? p.name + ' — تمت، اضغط للتراجع' : 'تمت الصلاة — ' + p.name);
      }
      var tm = row.querySelector('[data-time="' + p.id + '"]');
      if (tm) tm.textContent = on ? clockText(state.done[p.id]) : '';
    }
    var segs = mountEl.querySelectorAll('[data-seg]');
    for (var k = 0; k < segs.length; k++) {
      if (k < n) segs[k].classList.add('on'); else segs[k].classList.remove('on');
    }
    var pctEl = mountEl.querySelector('#bsw-pct');
    if (pctEl) pctEl.textContent = Math.round((n / total) * 100) + '%';
    var cntEl = mountEl.querySelector('#bsw-count');
    if (cntEl) cntEl.textContent = 'تم تسجيل ' + n + ' من ' + total;
    var leftEl = mountEl.querySelector('#bsw-left');
    if (leftEl) leftEl.textContent = n === total ? 'أتممت صلواتك 🤍' : (total - n === 1 ? 'فاضل واحدة' : 'فاضل ' + (total - n));

    /* السنن */
    var sn = countSunnah();
    var scEl = mountEl.querySelector('#bsw-scount');
    if (scEl) scEl.textContent = sn + ' من ' + SUNNAH.length;
    for (var m = 0; m < SUNNAH.length; m++) {
      var sr = mountEl.querySelector('[data-srow="' + SUNNAH[m].id + '"]');
      if (!sr) continue;
      var son = !!sunnahState.done[SUNNAH[m].id];
      if (son) sr.classList.add('done'); else sr.classList.remove('done');
      var sb = sr.querySelector('.bsw-sbtn');
      if (sb) {
        sb.textContent = son ? '✓ تمت' : 'تمت';
        sb.setAttribute('aria-pressed', son ? 'true' : 'false');
        sb.setAttribute('aria-label', son ? SUNNAH[m].name + ' — تمت، اضغط للتراجع' : 'تمت — ' + SUNNAH[m].name);
      }
    }

    syncStats();
    renderWeeks();
    renderCycle();
    renderLog();
  }

  /* ---------- أدوات التاريخ والإحصاء ---------- */
  function parseKey(k) { var a = String(k).split('-'); return new Date(+a[0], (+a[1]) - 1, +a[2], 12, 0, 0); }
  function keyOf(d) { var m = d.getMonth() + 1, dd = d.getDate(); return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (dd < 10 ? '0' + dd : dd); }
  function shiftKey(k, days) { var d = parseKey(k); d.setDate(d.getDate() + days); return keyOf(d); }

  /* عدد الصلوات المسجّلة في يوم معيّن (النهاردة أو من السجل) */
  function countOf(k) {
    if (k === state.date) return count();
    var h = state.history[k];
    if (!h || !h.done) return 0;
    var n = 0;
    for (var i = 0; i < PRAYERS.length; i++) if (h.done[PRAYERS[i].id]) n += 1;
    return n;
  }

  function clockText(ts) {
    if (typeof ts !== 'number' || !ts) return '';
    try { return new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' }).format(new Date(ts)); }
    catch (e) { var d = new Date(ts); return d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2); }
  }

  /* صيغة الجمع العربي لأيام */
  function dayWord(n, full) {
    if (n === 0) return '0 يوم' + (full ? ' مكتمل' : '');
    if (n === 1) return full ? 'يوم مكتمل' : 'يوم واحد';
    if (n === 2) return full ? 'يومان مكتملان' : 'يومان';
    if (n <= 10) return n + (full ? ' أيام مكتملة' : ' أيام');
    return n + (full ? ' يومًا مكتملًا' : ' يومًا');
  }

  /* ---------- دورة الالتزام ---------- */
  function addMonthClamped(k) {
    var d = parseKey(k), y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
    var ny = y, nm = m + 1;
    if (nm > 11) { nm = 0; ny += 1; }
    var dim = new Date(ny, nm + 1, 0).getDate();
    return keyOf(new Date(ny, nm, Math.min(day, dim), 12));
  }
  /* نهاية الدورة = نفس اليوم من الشهر اللي بعده ناقص يوم (١٣ ديسمبر ← ١٢ يناير) */
  function cycleEndOf(start) {
    var d = parseKey(addMonthClamped(start));
    d.setDate(d.getDate() - 1);
    return keyOf(d);
  }
  function nextStartOf(start) {
    var d = parseKey(cycleEndOf(start));
    d.setDate(d.getDate() + 1);
    return keyOf(d);
  }
  function daysBetween(a, b) { return Math.round((parseKey(b) - parseKey(a)) / 86400000); }

  /* ---------- أسبوع السبت – الجمعة ---------- */
  function saturdayOf(k) {
    var d = parseKey(k);
    var back = (d.getDay() + 1) % 7;   /* السبت = 6 → 0 أيام للخلف */
    d.setDate(d.getDate() - back);
    return keyOf(d);
  }
  function weekEndOf(start) { var d = parseKey(start); d.setDate(d.getDate() + 6); return keyOf(d); }

  /* كل سبت بنأرشف الأسبوع اللي خلص وبنفتح اللي بعده */
  function advanceWeeks() {
    var cur = saturdayOf(state.date), guard = 0;
    while (state.weekStart < cur && guard++ < 60) {
      var end = weekEndOf(state.weekStart);
      var from = state.weekStart < state.cycleStart ? state.cycleStart : state.weekStart;
      if (end >= from) {
        var sum = sumRange(from, end);
        state.weeks.push({ start: from, end: end, done: sum.done, full: sum.full, days: sum.days });
        if (state.weeks.length > 24) state.weeks = state.weeks.slice(state.weeks.length - 24);
      }
      var d = parseKey(state.weekStart);
      d.setDate(d.getDate() + 7);
      state.weekStart = keyOf(d);
    }
  }

  function sumRange(from, to) {
    var n = 0, full = 0, days = 0, k = from, guard = 0;
    while (k <= to && guard++ < 400) {
      var c = (k === state.date) ? count() : countOf(k);
      n += c; days += 1;
      if (c === PRAYERS.length) full += 1;
      k = shiftKey(k, 1);
    }
    return { done: n, full: full, days: days };
  }

  /* لو الدورة خلصت، بنحفظ إنجازها ونفتح اللي بعدها تلقائي */
  function advanceCycles() {
    var guard = 0;
    while (guard++ < 60) {
      var end = cycleEndOf(state.cycleStart);
      if (state.date <= end) break;
      var s = sumRange(state.cycleStart, end);
      state.cycles.push({ start: state.cycleStart, end: end, done: s.done, full: s.full, days: s.days });
      if (state.cycles.length > 24) state.cycles = state.cycles.slice(state.cycles.length - 24);
      state.cycleStart = nextStartOf(state.cycleStart);
    }
  }

  function shortDate(k) {
    try { return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long' }).format(parseKey(k)); }
    catch (e) { return k; }
  }

  function dayLabel(k) {
    try { return new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(parseKey(k)); }
    catch (e) { return k; }
  }

  function syncStats() {
    var start = state.cycleStart || state.date;
    /* الأسبوع: آخر ٧ أيام، ومش بنحسب أي يوم قبل بداية الدورة */
    var wkFrom = state.weekStart || saturdayOf(state.date);
    if (wkFrom < start) wkFrom = start;
    var w = sumRange(wkFrom, state.date);
    var wkDone = w.done, wkTotal = w.days * PRAYERS.length, wkFull = w.full;

    /* الدورة: من تاريخ البداية لحد النهاردة */
    var c = sumRange(start, state.date);
    var moDone = c.done, moTotal = c.days * PRAYERS.length, moFull = c.full;

    var wk = mountEl.querySelector('#bsw-wk'); if (wk) wk.textContent = wkDone + ' من ' + wkTotal;
    var wkb = mountEl.querySelector('#bsw-wkbar'); if (wkb) wkb.style.width = (wkTotal ? Math.round(wkDone / wkTotal * 100) : 0) + '%';
    var wks = mountEl.querySelector('#bsw-wksub'); if (wks) wks.textContent = dayWord(wkFull, true);
    var mo = mountEl.querySelector('#bsw-mo'); if (mo) mo.textContent = moDone + ' من ' + moTotal;
    var mob = mountEl.querySelector('#bsw-mobar'); if (mob) mob.style.width = (moTotal ? Math.round(moDone / moTotal * 100) : 0) + '%';
    var mos = mountEl.querySelector('#bsw-mosub'); if (mos) mos.textContent = dayWord(moFull, true);
  }

  function renderWeeks() {
    if (!mountEl) return;
    var el = mountEl.querySelector('#bsw-week-range');
    if (el) {
      var ws = state.weekStart || saturdayOf(state.date);
      el.textContent = 'الأسبوع: ' + shortDate(ws) + ' – ' + shortDate(weekEndOf(ws));
    }
    var wrap = mountEl.querySelector('#bsw-weeks-wrap');
    if (!wrap) return;
    if (!state.weeks || !state.weeks.length) { wrap.innerHTML = ''; return; }
    var html = '<div class="bsw-head2 bsw-cycles-head"><span class="bsw-h2 bsw-h3">أسابيع سابقة</span></div>';
    for (var i = state.weeks.length - 1; i >= 0 && i > state.weeks.length - 5; i--) {
      var w = state.weeks[i];
      var tot = (w.days || daysBetween(w.start, w.end) + 1) * PRAYERS.length;
      html += '<div class="bsw-logrow"><span class="d">' + shortDate(w.start) + ' – ' + shortDate(w.end) + '</span><span class="n">' + w.done + ' من ' + tot + '</span></div>';
    }
    wrap.innerHTML = html;
  }

  /* كارت الدورة: البداية والنهاية والمدة المتبقية */
  function renderCycle() {
    if (!mountEl) return;
    var start = state.cycleStart || state.date;
    var end = cycleEndOf(start);
    var total = daysBetween(start, end) + 1;
    var elapsed = daysBetween(start, state.date) + 1;
    if (elapsed < 1) elapsed = 1;
    if (elapsed > total) elapsed = total;
    var left = total - elapsed;

    var el;
    el = mountEl.querySelector('#bsw-cycle-start'); if (el) el.textContent = shortDate(start);
    el = mountEl.querySelector('#bsw-cycle-end'); if (el) el.textContent = shortDate(end);
    el = mountEl.querySelector('#bsw-cycle-day'); if (el) el.textContent = 'اليوم ' + elapsed + ' من ' + total;
    el = mountEl.querySelector('#bsw-cycle-left');
    if (el) el.textContent = left === 0 ? 'آخر يوم في الدورة' : 'فاضل ' + dayWord(left, false);
    el = mountEl.querySelector('#bsw-cycle-bar');
    if (el) el.style.width = Math.round(elapsed / total * 100) + '%';

    var wrap = mountEl.querySelector('#bsw-cycles-wrap');
    if (!wrap) return;
    if (!state.cycles || !state.cycles.length) { wrap.innerHTML = ''; return; }
    var html = '<div class="bsw-head2 bsw-cycles-head"><span class="bsw-h2 bsw-h3">دورات سابقة</span></div>';
    for (var i = state.cycles.length - 1; i >= 0 && i > state.cycles.length - 5; i--) {
      var cy = state.cycles[i];
      var tot = (cy.days || daysBetween(cy.start, cy.end) + 1) * PRAYERS.length;
      html += '<div class="bsw-logrow"><span class="d">' + shortDate(cy.start) + ' – ' + shortDate(cy.end) + '</span><span class="n">' + cy.done + ' من ' + tot + '</span></div>';
    }
    wrap.innerHTML = html;
  }

  function completedKeys() {
    var out = [], keys = Object.keys(state.history || {});
    var start = state.cycleStart || state.date;
    for (var i = 0; i < keys.length; i++) if (keys[i] >= start && countOf(keys[i]) === PRAYERS.length) out.push(keys[i]);
    if (count() === PRAYERS.length) out.push(state.date);
    out.sort();
    out.reverse();
    return out;
  }

  function renderLog() {
    if (!mountEl) return;
    var box = mountEl.querySelector('#bsw-log');
    if (!box) return;
    var keys = completedKeys();
    var tot = mountEl.querySelector('#bsw-logtotal');
    if (tot) tot.textContent = keys.length ? ('الإجمالي: ' + dayWord(keys.length, false)) : '';
    if (!keys.length) {
      box.innerHTML = '<div class="bsw-empty">لسه مفيش يوم كامل — أول ما تسجّل الخمس في يوم، هيتحفظ هنا.</div>';
      return;
    }
    var html = '';
    for (var i = 0; i < keys.length && i < 8; i++) {
      html += '<div class="bsw-logrow"><span class="d">' + dayLabel(keys[i]) + (keys[i] === state.date ? ' · النهاردة' : '') + '</span><span class="n">' + PRAYERS.length + ' من ' + PRAYERS.length + '</span></div>';
    }
    if (keys.length > 8) html += '<div class="bsw-empty">و' + dayWord(keys.length - 8, false) + ' قبل كده محفوظين كمان</div>';
    box.innerHTML = html;
  }

  /* ---------- رسائل التشجيع ---------- */
  function toast(msg) {
    if (!document.body) return;
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'bsw-toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastTimer = null;
      if (toastEl) toastEl.classList.remove('show');
    }, 3600);
  }

  function dropToast() {
    if (toastTimer !== null) { window.clearTimeout(toastTimer); toastTimer = null; }
    if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
    toastEl = null;
  }

  /* ---------- التفاعل ---------- */
  function toggle(id) {
    var wasDone = !!state.done[id];
    if (wasDone) delete state.done[id];
    else state.done[id] = Date.now();   /* بنسجّل وقت الضغط نفسه */
    save();
    sync();
    if (wasDone) return;
    /* نفس صوت إتمام المهمة في المهام اليومية — مرة واحدة عند التسجيل بس */
    if (window.BsmPlayComplete) { try { window.BsmPlayComplete(); } catch (e) {} }
    var n = count();
    if (n === PRAYERS.length) { toast(ALL_MSG); return; }
    if (n === 1 && !state.first) { state.first = true; save(); toast(FIRST_MSG); return; }
    toast(MSGS[Math.floor(Math.random() * MSGS.length)]);
  }

  function toggleSunnah(id) {
    if (sunnahState.done[id]) delete sunnahState.done[id];
    else sunnahState.done[id] = Date.now();
    saveSunnah();
    sync();
  }

  function onClick(e) {
    if (!mountEl || !e.target || !e.target.closest) return;
    var t = e.target.closest('[data-act]');
    if (!t || !mountEl.contains(t)) return;
    var act = t.getAttribute('data-act');
    if (act === 'toggle') { var id = t.getAttribute('data-p'); if (id) toggle(id); return; }
    if (act === 'stoggle') { var sid = t.getAttribute('data-s'); if (sid) toggleSunnah(sid); return; }
    if (act === 'scollapse') {
      var card = mountEl.querySelector('#bsw-sunnah');
      if (!card) return;
      sunnahOpen = !card.classList.contains('open');
      if (sunnahOpen) card.classList.add('open'); else card.classList.remove('open');
      t.setAttribute('aria-expanded', sunnahOpen ? 'true' : 'false');
    }
  }

  /* تصفير مع بداية كل يوم جديد — لو الصفحة مفتوحة والوقت عدّى نص الليل */
  function checkDay() {
    var t = today();
    if (t !== state.date || sunnahState.date !== t) {
      state = load();            /* بيعمل أرشفة لليوم اللي فات قبل التصفير */
      advanceCycles();           /* وبيقفل الدورة لو خلصت */
      advanceWeeks();            /* وبيقفل الأسبوع لو السبت جه */
      sunnahState = loadSunnah();
      save();
      saveSunnah();
      if (mountEl) { frame(); }
    }
  }

  function onVisible() {
    if (document.visibilityState === 'visible') checkDay();
  }

  /* نقطة الوصل مع التطبيق */
  window.BsmWorshipRef = function (el) {
    if (!el) {
      mountEl = null;
      if (dayTimer !== null) { window.clearInterval(dayTimer); dayTimer = null; }
      document.removeEventListener('visibilitychange', onVisible);
      dropToast();
      return;
    }
    injectCss();
    if (mountEl === el) { sync(); return; }   /* نفس العنصر اتبعت تاني: نحدّث بس من غير ما نعيد الرسم */
    mountEl = el;
    state = load();
    advanceCycles();
    advanceWeeks();
    sunnahState = loadSunnah();
    save();
    saveSunnah();
    frame();
    el.addEventListener('click', onClick);
    if (dayTimer !== null) window.clearInterval(dayTimer);
    dayTimer = window.setInterval(checkDay, 30000);
    document.addEventListener('visibilitychange', onVisible);
  };
})();

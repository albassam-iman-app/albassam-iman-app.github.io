/* ==========================================================================
   الموسوعة الإسلامية – سؤال وجواب — النسخة الثانية (نظام اختبارات كامل)
   ملف مستقل: بيرسم جوه صفحة قسم الأحاديث ومبيلمسش أي حاجة تانية.
   البيانات في assets/quiz-data.js (window.BSM_QUIZ).
   ========================================================================== */
(function () {
  'use strict';
  if (window.BsmQuiz && window.BsmQuiz.version === 2) return;

  var STORE = 'bassam_quiz_v2';
  var DATA = (window.BSM_QUIZ && window.BSM_QUIZ.items) ? window.BSM_QUIZ : null;
  var loading = false, failed = false, waiters = [];
  var ctx = { push: null, replace: null, rerender: null };

  var LEVELS = [
    { n: 1, name: 'مبتدئ', icon: '١', pass: 8, size: 10, desc: 'معلومات دينية أساسية' },
    { n: 2, name: 'متوسط', icon: '٢', pass: 8, size: 10, desc: 'يحتاج فهمًا واستيعابًا' },
    { n: 3, name: 'متقدم', icon: '٣', pass: 8, size: 10, desc: 'تفاصيل دقيقة وربط بين المعلومات' },
    { n: 4, name: 'خبير', pass: 8, icon: '٤', size: 10, desc: 'أسئلة عميقة تحتاج تركيزًا' },
    { n: 5, name: 'تحدي العلماء', icon: '٥', pass: 8, size: 10, desc: 'تمييز الأقوال والأدلة والمسائل المتشابهة' }
  ];
  var TEST_SIZE = 10;
  var DAILY_SIZE = 10, WEEKLY_SIZE = 25;

  var PRAISE = [
    'أحسنت، إجابة صحيحة.',
    'ما شاء الله، إصابة دقيقة.',
    'بالضبط، بارك الله فيك.',
    'تمام، هكذا يُبنى العلم.',
    'صحيح، واصل على هذا المستوى.',
    'إجابة موفقة، زادك الله علمًا.',
    'ممتاز، عينك على الدليل.',
    'أصبت، وثبّت المعلومة بالمراجعة.'
  ];
  var ENCOURAGE = [
    'لا بأس، الخطأ أول خطوة في التعلّم.',
    'قريبة، لكن الدليل يحسم المسألة.',
    'راجع الدليل معي، وستثبت المعلومة.',
    'لا تستعجل، اقرأ الشرح مرة أخرى.',
    'هذه نقطة يخطئ فيها كثيرون، انتبه لها.',
    'المهم أن تفهم لماذا، لا أن تحفظ فقط.'
  ];
  var STREAK_MSG = [
    'خمس إجابات صحيحة على التوالي! أداء يستحق التهنئة.',
    'خمسة متتالية! تركيزك عالٍ، استمر.',
    'خمس صح على التوالي، ما شاء الله عليك.'
  ];

  var BADGES = [
    { id: 'first', name: 'أول خطوة', icon: '🚩', desc: 'أنهيت أول اختبار' },
    { id: 'perfect', name: 'العلامة الكاملة', icon: '💯', desc: 'أجبت كل أسئلة اختبار بشكل صحيح' },
    { id: 'streak5', name: 'خمسة متتالية', icon: '⚡', desc: 'خمس إجابات صحيحة متتابعة' },
    { id: 'lv1', name: 'أول مستوى', icon: '🥇', desc: 'أكملت المستوى الأول' },
    { id: 'lv3', name: 'ثلاثة مستويات', icon: '🏅', desc: 'أكملت ثلاثة مستويات' },
    { id: 'lv4', name: 'خبير', icon: '🎓', desc: 'أكملت مستوى الخبير' },
    { id: 'lv5', name: 'تحدي العلماء', icon: '🏆', desc: 'أكملت أعلى مستوى' },
    { id: 'q100', name: 'مئة سؤال', icon: '📚', desc: 'أجبت مئة سؤال' },
    { id: 'daily', name: 'تحدي اليوم', icon: '🌅', desc: 'أتممت تحديًا يوميًا' },
    { id: 'weekly', name: 'تحدي الأسبوع', icon: '🗓️', desc: 'أتممت تحديًا أسبوعيًا' },
    { id: 'accurate', name: 'دقة عالية', icon: '🎯', desc: 'دقة ٩٠٪ أو أكثر في اختبار كامل' },
    { id: 'persist', name: 'مثابر', icon: '🔁', desc: 'عشرة اختبارات مكتملة' }
  ];

  /* ------------------------------ storage ------------------------------ */
  function todayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function weekKey(d) {
    d = d || new Date();
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var day = (t.getDay() + 6) % 7;
    t.setDate(t.getDate() - day);
    return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
  }
  function fresh() {
    return { v: 2, xp: 0, unlocked: 1, levels: {}, badges: [], seen: {}, mistakes: {},
      streakBest: 0, tests: 0, answered: 0, correct: 0, days: {},
      daily: {}, weekly: {}, certs: {}, lastPlayed: null };
  }
  function st() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(STORE)); } catch (e) { s = null; }
    if (!s || typeof s !== 'object' || s.v !== 2) s = fresh();
    if (!s.levels) s.levels = {};
    if (!s.badges) s.badges = [];
    if (!s.seen) s.seen = {};
    if (!s.mistakes) s.mistakes = {};
    if (!s.days) s.days = {};
    if (!s.certs) s.certs = {};
    return s;
  }
  function save(s) { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {} }

  /* ------------------------------- data ------------------------------- */
  function ensure(cb) {
    if (DATA) { if (cb) cb(true); return; }
    if (cb) waiters.push(cb);
    if (loading) return;
    loading = true; failed = false;
    var sc = document.createElement('script');
    sc.src = '/assets/quiz-data.js?v=2';
    sc.onload = function () {
      loading = false;
      DATA = (window.BSM_QUIZ && window.BSM_QUIZ.items) ? window.BSM_QUIZ : null;
      var ws = waiters; waiters = [];
      ws.forEach(function (f) { try { f(!!DATA); } catch (e) {} });
    };
    sc.onerror = function () {
      loading = false; failed = true;
      try { if (sc.parentNode) sc.parentNode.removeChild(sc); } catch (e) {}
      var ws = waiters; waiters = [];
      ws.forEach(function (f) { try { f(false); } catch (e) {} });
    };
    document.head.appendChild(sc);
  }
  function items() { return (DATA && DATA.items) || []; }
  function cats() { return (DATA && DATA.cats) || []; }
  function catOf(id) { var l = cats().filter(function (c) { return c.id === id; }); return l[0] || { name: '', icon: '' }; }
  function itemById(id) { var l = items().filter(function (i) { return i.id === id; }); return l[0] || null; }
  function levelOf(n) { var l = LEVELS.filter(function (x) { return x.n === n; }); return l[0] || LEVELS[0]; }

  /* ---------------------------- randomisation ---------------------------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function shuffle(arr, rnd) {
    var a = arr.slice(), r = rnd || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /* نسخة السؤال بترتيب اختيارات عشوائي مع تتبع الإجابة الصحيحة */
  function present(it, rnd) {
    var idx = it.o.map(function (_, i) { return i; });
    var order = shuffle(idx, rnd);
    var opts = order.map(function (i) { return it.o[i]; });
    var ans = order.indexOf(it.a);
    return { id: it.id, q: it.q, c: it.c, l: it.l, o: opts, a: ans, ex: it.ex, ev: it.ev };
  }
  function draw(pool, n, rnd, avoid) {
    var s = st();
    var fresh = pool.filter(function (it) { return !s.seen[it.id]; });
    var out = shuffle(fresh, rnd).slice(0, n);
    if (out.length < n) {
      var rest = shuffle(pool.filter(function (it) { return out.indexOf(it) === -1; }), rnd);
      out = out.concat(rest.slice(0, n - out.length));
    }
    return out.map(function (it) { return present(it, rnd); });
  }
  function poolOf(lvl, cat) {
    return items().filter(function (it) {
      if (lvl && it.l !== lvl) return false;
      if (cat && it.c !== cat) return false;
      return true;
    });
  }

  /* ------------------------------- session ------------------------------- */
  var S = { mode: 'home', kind: '', lvl: 0, cat: null, list: [], i: 0, chosen: -1, answers: [],
    streak: 0, xpEarned: 0, lastPraise: -1, lastEnc: -1, startedAt: 0, result: null, reviewItem: null };

  function startTest(kind, lvl, cat) {
    var rnd;
    var n, pool;
    if (kind === 'daily') { rnd = rng(hash('d' + todayKey())); pool = items(); n = DAILY_SIZE; }
    else if (kind === 'weekly') { rnd = rng(hash('w' + weekKey())); pool = items(); n = WEEKLY_SIZE; }
    else if (kind === 'mistakes') {
      var s = st(); var ids = Object.keys(s.mistakes);
      pool = items().filter(function (it) { return ids.indexOf(it.id) !== -1; });
      rnd = Math.random; n = Math.min(10, pool.length);
    } else if (kind === 'practice') { rnd = Math.random; pool = poolOf(lvl, cat); n = TEST_SIZE; }
    else { rnd = Math.random; pool = poolOf(lvl, null); n = TEST_SIZE; }
    if (!pool.length) return false;
    S.kind = kind; S.lvl = lvl || 0; S.cat = cat || null;
    S.list = draw(pool, n, rnd);
    S.i = 0; S.chosen = -1; S.answers = []; S.streak = 0; S.xpEarned = 0; S.result = null; S.startedAt = Date.now();
    S.mode = 'play';
    return true;
  }

  function pick(arr, lastKey) {
    var i = Math.floor(Math.random() * arr.length);
    if (arr.length > 1 && i === S[lastKey]) i = (i + 1) % arr.length;
    S[lastKey] = i;
    return arr[i];
  }

  function xpFor(level) { return 5 + level * 5; }

  function answer(k) {
    if (S.chosen >= 0) return;
    var it = S.list[S.i]; if (!it) return;
    S.chosen = k;
    var ok = k === it.a;
    S.answers.push({ id: it.id, c: k, ok: ok });
    var s = st();
    s.answered = (s.answered || 0) + 1;
    s.seen[it.id] = Date.now();
    if (ok) {
      s.correct = (s.correct || 0) + 1;
      S.streak++;
      if (S.streak > (s.streakBest || 0)) s.streakBest = S.streak;
      var gain = xpFor(it.l);
      if (S.streak % 5 === 0) gain += 10;
      s.xp = (s.xp || 0) + gain;
      S.xpEarned += gain;
      if (s.mistakes[it.id]) delete s.mistakes[it.id];
      if (S.streak === 5) award(s, 'streak5');
      if (s.answered >= 100) award(s, 'q100');
    } else {
      S.streak = 0;
      s.mistakes[it.id] = { c: k, t: Date.now(), n: ((s.mistakes[it.id] || {}).n || 0) + 1 };
    }
    var dk = todayKey();
    s.days[dk] = s.days[dk] || { q: 0, ok: 0 };
    s.days[dk].q++; if (ok) s.days[dk].ok++;
    s.lastPlayed = dk;
    save(s);
    ctx.rerender({ qz: 'play' });
  }

  function award(s, id) {
    if (s.badges.indexOf(id) === -1) { s.badges.push(id); s.xp = (s.xp || 0) + 20; }
  }

  function next() {
    if (S.i + 1 < S.list.length) { S.i++; S.chosen = -1; ctx.rerender({ qz: 'play' }); return; }
    finish();
  }

  function finish() {
    var s = st();
    var n = S.answers.length, score = S.answers.filter(function (a) { return a.ok; }).length;
    var pct = n ? score / n : 0;
    S.result = { n: n, score: score, kind: S.kind, lvl: S.lvl, cat: S.cat, passed: false, xp: S.xpEarned, cert: null };
    s.tests = (s.tests || 0) + 1;
    award(s, 'first');
    if (score === n && n > 0) award(s, 'perfect');
    if (pct >= 0.9 && n >= 5) award(s, 'accurate');
    if (s.tests >= 10) award(s, 'persist');

    if (S.kind === 'level' || S.kind === 'daily' || S.kind === 'weekly') {
      var L = levelOf(S.lvl || 1);
      if (S.kind === 'level') {
        var rec = s.levels[S.lvl] || { best: 0, plays: 0 };
        rec.plays = (rec.plays || 0) + 1;
        if (score > rec.best) rec.best = score;
        s.levels[S.lvl] = rec;
        if (score >= L.pass) {
          rec.passed = true;
          if (S.lvl >= (s.unlocked || 1)) s.unlocked = Math.min(5, S.lvl + 1);
          if (S.lvl >= 1) award(s, 'lv1');
          if (S.lvl >= 3) award(s, 'lv3');
          if (S.lvl >= 4) award(s, 'lv4');
          if (S.lvl >= 5) award(s, 'lv5');
          var ckey = 'lv' + S.lvl;
          if (!s.certs[ckey]) s.certs[ckey] = { date: Date.now(), score: score, n: n };
          S.result.cert = s.certs[ckey];
          S.result.passed = true;
        }
      } else if (S.kind === 'daily') {
        var dk = todayKey();
        s.daily = { date: dk, done: score >= Math.ceil(DAILY_SIZE * 0.7), score: score, n: n };
        if (s.daily.done) { award(s, 'daily'); s.xp = (s.xp || 0) + 30; S.result.passed = true; }
      } else if (S.kind === 'weekly') {
        s.weekly = { week: weekKey(), done: score >= Math.ceil(WEEKLY_SIZE * 0.7), score: score, n: n };
        if (s.weekly.done) { award(s, 'weekly'); s.xp = (s.xp || 0) + 80; S.result.passed = true; }
      }
    }
    save(s);
    S.mode = 'result';
    try { ctx.replace({ bsm: 'h2', v: 'quiz', qz: 'result' }); } catch (e) {}
    ctx.rerender({ qz: 'result' });
  }

  /* ------------------------------- helpers ------------------------------- */
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function fmtDate(t) {
    try {
      var d = new Date(t);
      var days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      var months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
      var hh = d.getHours(), mm = d.getMinutes();
      var ap = hh < 12 ? 'ص' : 'م'; hh = hh % 12; if (!hh) hh = 12;
      return days[d.getDay()] + ' ' + ar(d.getDate()) + ' ' + months[d.getMonth()] + ' — ' + ar(hh) + ':' + ar(mm < 10 ? '0' + mm : mm) + ' ' + ap;
    } catch (e) { return ''; }
  }
  var ICON_BACK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';

  function head(icon, title, sub) {
    return '<div class="h2-head"><div class="h2-head-ic">' + icon + '</div><div style="flex:1">' +
      '<div class="h2-head-t">' + esc(title) + '</div>' +
      (sub ? '<div class="h2-head-sub">' + esc(sub) + '</div>' : '') + '</div></div>';
  }
  function bar(title, act) {
    return '<div class="h2-bar"><button type="button" class="counter-btn h2-back" data-qz="' + (act || 'back') + '" aria-label="رجوع">' + ICON_BACK + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">' + title + '</div></div>';
  }
  function evBlock(ev) {
    if (!ev) return '';
    if (ev.k === 'quran') {
      return '<div class="qz-ev"><div class="qz-ev-h">الدليل</div><div class="qz-ev-t quran">﴿' + esc(ev.t) + '﴾</div><div class="qz-ev-s">' + esc(ev.s) + '</div></div>';
    }
    if (ev.k === 'hadith') {
      return '<div class="qz-ev"><div class="qz-ev-h">الدليل</div><div class="qz-ev-t">«' + esc(ev.t) + '»</div><div class="qz-ev-s">' + esc(ev.s) + '</div></div>';
    }
    return '<div class="qz-ev"><div class="qz-ev-h">المصدر</div>' + (ev.t ? '<div class="qz-ev-t">' + esc(ev.t) + '</div>' : '') + '<div class="qz-ev-s">' + esc(ev.s) + '</div></div>';
  }

  /* ------------------------------- screens ------------------------------- */
  function screenHome() {
    var s = st();
    var xp = s.xp || 0, lvl = s.unlocked || 1;
    var L = levelOf(lvl);
    var badgeCount = (s.badges || []).length;
    var today = s.daily && s.daily.date === todayKey();
    var week = s.weekly && s.weekly.week === weekKey();
    var h = head('❓', 'الموسوعة الإسلامية – سؤال وجواب', 'اسأل نفسك وتعلّم');
    h += '<div class="bassam-card qz-stat">' +
      '<div class="qz-stat-row"><div class="qz-stat-cell"><div class="qz-stat-n">' + ar(xp) + '</div><div class="qz-stat-l">نقطة خبرة</div></div>' +
      '<div class="qz-stat-cell"><div class="qz-stat-n">' + ar(lvl) + '/٥</div><div class="qz-stat-l">المستوى</div></div>' +
      '<div class="qz-stat-cell"><div class="qz-stat-n">' + ar(badgeCount) + '</div><div class="qz-stat-l">شارة</div></div></div>' +
      '<div class="qz-level-line"><span>مستواك الحالي: <b>' + L.name + '</b></span><span class="qz-lvl-dots">' + levelsDots(lvl) + '</span></div></div>';

    h += '<button type="button" class="qz-btn" data-qz="level" data-lvl="' + lvl + '">ابدأ اختبار المستوى ' + ar(lvl) + ' — ' + L.name + '</button>';

    h += '<div class="qz-duo">';
    h += '<button type="button" class="bassam-card qz-chal' + (today && s.daily.done ? ' done' : '') + '" data-qz="daily">' +
      '<div class="qz-chal-ic">🌅</div><div class="qz-chal-t">تحدي اليوم</div>' +
      '<div class="qz-chal-s">' + (today && s.daily.done ? 'تم ✓ ' + ar(s.daily.score) + '/' + ar(s.daily.n) : ar(DAILY_SIZE) + ' أسئلة من كل المستويات') + '</div></button>';
    h += '<button type="button" class="bassam-card qz-chal' + (week && s.weekly.done ? ' done' : '') + '" data-qz="weekly">' +
      '<div class="qz-chal-ic">🗓️</div><div class="qz-chal-t">تحدي الأسبوع</div>' +
      '<div class="qz-chal-s">' + (week && s.weekly.done ? 'تم ✓ ' + ar(s.weekly.score) + '/' + ar(s.weekly.n) : ar(WEEKLY_SIZE) + ' سؤالًا أسبوعيًا') + '</div></button>';
    h += '</div>';

    h += '<button type="button" class="qz-btn ghost" data-qz="levels">المستويات الخمسة</button>';
    h += '<button type="button" class="qz-btn ghost" data-qz="topics">تدريب حسب الموضوع</button>';
    h += '<button type="button" class="qz-btn ghost" data-qz="mistakes">سجل الأخطاء' + (Object.keys(s.mistakes || {}).length ? ' (' + ar(Object.keys(s.mistakes).length) + ')' : '') + '</button>';
    h += '<button type="button" class="qz-btn ghost" data-qz="badges">الشارات</button>';
    return h;
  }

  function levelsDots(lvl) {
    var h = '';
    for (var i = 1; i <= 5; i++) h += '<i class="' + (i <= lvl ? 'on' : '') + '"></i>';
    return h;
  }

  function screenLevels() {
    var s = st(), unlocked = s.unlocked || 1;
    var h = bar('المستويات الخمسة');
    LEVELS.forEach(function (L) {
      var rec = s.levels[L.n] || {};
      var open = L.n <= unlocked;
      var passed = rec.passed;
      h += '<div class="bassam-card qz-lvlcard' + (open ? '' : ' locked') + '">' +
        '<div class="qz-lvlhead"><div class="qz-lvlbadge' + (passed ? ' ok' : '') + '">' + L.icon + '</div>' +
        '<div style="flex:1"><div class="qz-lvlt">' + L.name + (passed ? ' <span class="qz-tick">✓</span>' : '') + '</div>' +
        '<div class="qz-lvls">' + L.desc + '</div>' +
        '<div class="qz-lvlb">أفضل نتيجة: ' + (rec.best != null ? ar(rec.best) + '/' + ar(TEST_SIZE) : '—') + ' · النجاح من ' + ar(L.pass) + '</div></div></div>';
      if (open) {
        h += '<button type="button" class="qz-btn' + (passed ? ' ghost' : '') + '" data-qz="level" data-lvl="' + L.n + '">' +
          (passed ? 'إعادة الاختبار لتحسين النتيجة' : 'ابدأ الاختبار') + '</button>';
      } else {
        h += '<div class="qz-locknote">مقفول — انجح في المستوى ' + ar(L.n - 1) + ' أولًا</div>';
      }
      h += '</div>';
    });
    return h;
  }

  function screenTopics() {
    var h = bar('تدريب حسب الموضوع');
    h += '<div class="qz-sec">اختار الموضوع</div><div class="h2-grid">';
    cats().forEach(function (c) {
      h += '<button type="button" class="h2-tile" data-qz="topic" data-cat="' + esc(c.id) + '">' +
        '<div class="ic">' + c.icon + '</div><div class="t">' + esc(c.name) + '</div></button>';
    });
    h += '</div>';
    return h;
  }

  function screenPlay() {
    var it = S.list[S.i];
    if (!it) { S.mode = 'home'; return screenHome(); }
    var answered = S.chosen >= 0;
    var c = catOf(it.c);
    var h = '<div class="h2-bar"><button type="button" class="counter-btn h2-back" data-qz="exit" aria-label="خروج">' + ICON_BACK + '</button>' +
      '<div class="h2-head-t" style="font-size:15px">' + (c.icon || '') + ' ' + esc(c.name || '') + '</div>' +
      '<div class="qz-prog">' + ar(S.i + 1) + ' / ' + ar(S.list.length) + '</div></div>';
    var pct = Math.round(((S.i + (answered ? 1 : 0)) / S.list.length) * 100);
    h += '<div class="qz-progbar"><i style="width:' + pct + '%"></i></div>';
    h += '<div class="qz-chipsline"><span class="qz-lvlpill">المستوى ' + ar(it.l) + ' · ' + levelOf(it.l).name + '</span>' +
      (S.streak > 1 ? '<span class="qz-streak">🔥 ' + ar(S.streak) + ' متتالية</span>' : '') + '</div>';
    h += '<div class="bassam-card qz-card">';
    h += '<div class="qz-q">' + esc(it.q) + '</div>';
    h += '<div class="qz-opts">';
    for (var k = 0; k < it.o.length; k++) {
      var cls = 'qz-opt';
      if (answered) cls += (k === it.a) ? ' ok' : (k === S.chosen ? ' bad' : ' dim');
      h += '<button type="button" class="' + cls + '" data-qz="opt" data-i="' + k + '"' + (answered ? ' disabled' : '') + '>' +
        '<span class="qz-opt-n">' + ar(k + 1) + '</span><span>' + esc(it.o[k]) + '</span></button>';
    }
    h += '</div></div>';
    if (answered) {
      var ok = S.chosen === it.a;
      var msg = ok ? pick(PRAISE, 'lastPraise') : pick(ENCOURAGE, 'lastEnc');
      h += '<div class="qz-fb ' + (ok ? 'ok' : 'bad') + '">' +
        '<div class="qz-fb-h">' + (ok ? '✔ ' + esc(msg) : '✕ ' + esc(msg)) + '</div>' +
        (ok ? '' : '<div class="qz-fb-a">الإجابة الصحيحة: <b>' + esc(it.o[it.a]) + '</b></div>') +
        '<div class="qz-fb-t">' + esc(it.ex) + '</div></div>';
      if (ok && S.streak === 5) h += '<div class="qz-streakbox">🔥 ' + esc(pick(STREAK_MSG, 'lastPraise')) + '</div>';
      h += evBlock(it.ev);
      var last = (S.i + 1 >= S.list.length);
      h += '<button type="button" class="qz-btn" data-qz="next">' + (last ? 'اعرض النتيجة' : 'السؤال التالي') + '</button>';
    }
    return h;
  }

  function resultMsg(score, n, passed, kind) {
    var pct = n ? score / n : 0;
    if (pct === 1) return 'أداء كامل بلا خطأ. ثبّت العلم بالمراجعة.';
    if (pct >= 0.8) return passed ? 'نتيجة جيدة، أنت جاهز للمستوى التالي.' : 'قريب جدًا من النجاح، جرّب مرة أخرى.';
    if (pct >= 0.5) return 'بداية طيبة، راجع الأخطاء ثم أعد الاختبار.';
    return 'لا تيأس، اقرأ الشروح والأدلة ثم أعد المحاولة.';
  }

  function screenResult() {
    var r = S.result;
    if (!r) { S.mode = 'home'; return screenHome(); }
    var L = levelOf(r.lvl || 1);
    var title = r.kind === 'level' ? 'نتيجة المستوى ' + ar(r.lvl) + ' — ' + L.name :
      r.kind === 'daily' ? 'تحدي اليوم' : r.kind === 'weekly' ? 'تحدي الأسبوع' :
      r.kind === 'mistakes' ? 'اختبار الأخطاء' : 'نتيجة التدريب';
    var h = head(r.passed ? '🏅' : '📊', title, '');
    h += '<div class="bassam-card qz-rescard">' +
      '<div class="qz-score">' + ar(r.score) + ' / ' + ar(r.n) + '</div>' +
      '<div class="qz-msg">' + esc(resultMsg(r.score, r.n, r.passed, r.kind)) + '</div>' +
      '<div class="qz-resmeta">+' + ar(r.xp) + ' نقطة خبرة</div></div>';

    if (r.cert) {
      h += '<div class="qz-cert"><div class="qz-cert-glow"></div>' +
        '<div class="qz-cert-t">شهادة إنجاز</div>' +
        '<div class="qz-cert-sub">أتممت بنجاح</div>' +
        '<div class="qz-cert-lvl">المستوى ' + ar(r.lvl) + ' — ' + esc(levelOf(r.lvl).name) + '</div>' +
        '<div class="qz-cert-sc">النتيجة ' + ar(r.cert.score) + ' من ' + ar(r.cert.n) + '</div>' +
        '<div class="qz-cert-date">' + esc(fmtDate(r.cert.date)) + '</div>' +
        '<div class="qz-cert-brand">تطبيق البسّام — الموسوعة الإسلامية</div></div>';
      h += '<div class="qz-confetti">' + Array(14).join('<i></i>') + '</div>';
    }

    h += '<div class="qz-sec">مراجعة الأسئلة</div>';
    S.answers.forEach(function (a, idx) {
      var it = itemById(a.id) || {};
      h += '<div class="bassam-card qz-rev ' + (a.ok ? 'ok' : 'bad') + '">' +
        '<div class="qz-rev-h"><span class="qz-rev-ic">' + (a.ok ? '✔' : '✕') + '</span><span>' + ar(idx + 1) + '. ' + esc(it.q || '') + '</span></div>' +
        '<div class="qz-rev-a">الإجابة الصحيحة: <b>' + esc((it.o || [])[it.a] || '') + '</b></div>' +
        (a.ok ? '' : '<div class="qz-rev-b">إجابتك: ' + esc((it.o || [])[a.c] || '') + '</div>') +
        '<div class="qz-rev-e">' + esc(it.ex || '') + '</div></div>';
    });
    h += '<button type="button" class="qz-btn" data-qz="retry">إعادة الاختبار</button>';
    h += '<button type="button" class="qz-btn ghost" data-qz="levels">المستويات</button>';
    h += '<button type="button" class="qz-btn ghost" data-qz="home">الصفحة الرئيسية</button>';
    return h;
  }

  function screenMistakes() {
    var s = st(); var ids = Object.keys(s.mistakes || {});
    var h = bar('سجل الأخطاء');
    if (!ids.length) { h += '<div class="qz-empty">مفيش أخطاء مسجلة. كمّل اختباراتك وهنسجل هنا كل سؤال غلطت فيه مع الإجابة الصحيحة والدليل.</div>'; return h; }
    h += '<div class="qz-note">' + ar(ids.length) + ' سؤال محتاج مراجعة</div>';
    h += '<button type="button" class="qz-btn" data-qz="mistakestest">اختبر أخطائي</button>';
    ids.slice(0, 60).forEach(function (id) {
      var it = itemById(id); if (!it) return;
      h += '<div class="bassam-card qz-rev bad">' +
        '<div class="qz-rev-h"><span class="qz-rev-ic">✕</span><span>' + esc(it.q) + '</span></div>' +
        '<div class="qz-rev-a">الإجابة الصحيحة: <b>' + esc(it.o[it.a]) + '</b></div>' +
        '<div class="qz-rev-e">' + esc(it.ex) + '</div></div>';
    });
    return h;
  }

  function screenBadges() {
    var s = st(); var have = s.badges || [];
    var h = bar('الشارات');
    h += '<div class="qz-note">' + ar(have.length) + ' من ' + ar(BADGES.length) + ' شارة</div>';
    h += '<div class="qz-badges">';
    BADGES.forEach(function (b) {
      var on = have.indexOf(b.id) !== -1;
      h += '<div class="bassam-card qz-badge' + (on ? ' on' : '') + '">' +
        '<div class="qz-badge-ic">' + b.icon + '</div>' +
        '<div class="qz-badge-t">' + esc(b.name) + '</div>' +
        '<div class="qz-badge-s">' + esc(b.desc) + '</div></div>';
    });
    h += '</div>';
    return h;
  }

  function screen(state) {
    var stt = state || { qz: S.mode };
    if (!DATA) {
      if (!failed) ensure(function (ok) { if (ok && ctx.rerender) ctx.rerender(stt); });
      return failed
        ? '<div class="qz-empty">تعذّر تحميل الأسئلة. اتأكد من الاتصال وجرّب تاني.<div style="margin-top:12px"><button type="button" class="qz-btn ghost" data-qz="reload">إعادة المحاولة</button></div></div>'
        : '<div class="qz-empty">بيتم التحميل…</div>';
    }
    if (stt.qz === 'play') { S.mode = 'play'; return screenPlay(); }
    if (stt.qz === 'result') { S.mode = 'result'; return screenResult(); }
    if (stt.qz === 'levels') { S.mode = 'levels'; return screenLevels(); }
    if (stt.qz === 'topics') { S.mode = 'topics'; return screenTopics(); }
    if (stt.qz === 'mistakes') { S.mode = 'mistakes'; return screenMistakes(); }
    if (stt.qz === 'badges') { S.mode = 'badges'; return screenBadges(); }
    S.mode = 'home';
    return screenHome();
  }

  /* ------------------------------- actions ------------------------------- */
  function go(mode, stt, push) {
    S.mode = mode;
    if (push) { try { ctx.push(stt); } catch (e) {} }
    else { try { ctx.replace(stt); } catch (e) {} }
    try { ctx.rerender(stt); } catch (e) {}
  }

  function click(e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-qz]') : null;
    if (!t) return false;
    var act = t.getAttribute('data-qz');
    if (act === 'level') {
      var lv = parseInt(t.getAttribute('data-lvl'), 10) || 1;
      if (lv > (st().unlocked || 1)) return true;
      if (startTest('level', lv)) go('play', { bsm: 'h2', v: 'quiz', qz: 'play' }, true);
      return true;
    }
    if (act === 'daily') { if (startTest('daily', 0)) go('play', { bsm: 'h2', v: 'quiz', qz: 'play' }, true); return true; }
    if (act === 'weekly') { if (startTest('weekly', 0)) go('play', { bsm: 'h2', v: 'quiz', qz: 'play' }, true); return true; }
    if (act === 'mistakestest') { if (startTest('mistakes')) go('play', { bsm: 'h2', v: 'quiz', qz: 'play' }, true); return true; }
    if (act === 'topic') {
      var cid = t.getAttribute('data-cat');
      if (startTest('practice', 0, cid)) go('play', { bsm: 'h2', v: 'quiz', qz: 'play' }, true);
      return true;
    }
    if (act === 'opt') { answer(parseInt(t.getAttribute('data-i'), 10)); return true; }
    if (act === 'next') { next(); return true; }
    if (act === 'levels') { go('levels', { bsm: 'h2', v: 'quiz', qz: 'levels' }, true); return true; }
    if (act === 'topics') { go('topics', { bsm: 'h2', v: 'quiz', qz: 'topics' }, true); return true; }
    if (act === 'mistakes') { go('mistakes', { bsm: 'h2', v: 'quiz', qz: 'mistakes' }, true); return true; }
    if (act === 'badges') { go('badges', { bsm: 'h2', v: 'quiz', qz: 'badges' }, true); return true; }
    if (act === 'retry') {
      if (S.result && S.result.kind === 'level') { if (startTest('level', S.result.lvl)) go('play', { bsm: 'h2', v: 'quiz', qz: 'play' }, false); }
      else if (S.result && S.result.kind === 'daily') { if (startTest('daily', 0)) go('play', { bsm: 'h2', v: 'quiz', qz: 'play' }, false); }
      else if (S.result && S.result.kind === 'weekly') { if (startTest('weekly', 0)) go('play', { bsm: 'h2', v: 'quiz', qz: 'play' }, false); }
      else { go('levels', { bsm: 'h2', v: 'quiz', qz: 'levels' }, false); }
      return true;
    }
    if (act === 'home') { go('home', { bsm: 'h2', v: 'quiz', qz: 'home' }, false); return true; }
    if (act === 'back' || act === 'exit') { try { history.back(); } catch (err) {} return true; }
    if (act === 'reload') { failed = false; ensure(function (ok) { if (ok) ctx.rerender({ qz: S.mode }); }); return true; }
    return false;
  }

  function restore(stt) {
    if (!stt) return;
    if (stt.qz === 'home') { S.list = []; S.i = 0; S.chosen = -1; S.result = null; }
  }

  window.BsmQuiz = {
    version: 2,
    key: function () { return S.mode + ':' + S.i; },
    screen: screen,
    click: click,
    restore: restore,
    init: function (c) { ctx.push = c.push; ctx.replace = c.replace; ctx.rerender = c.rerender; },
    ensure: ensure,
    _debug: function () { return { store: st(), session: { kind: S.kind, i: S.i, n: S.list.length } }; },
    _test: {
      /* لأغراض الاختبار الآلي فقط */
      sample: function (n, lvl) {
        var pool = poolOf(lvl || 0, null), r = Math.random, out = { 0: 0, 1: 0, 2: 0, 3: 0, items: [] };
        for (var i = 0; i < n; i++) {
          var it = pool[Math.floor(r() * pool.length)];
          var p = present(it, r);
          out[p.a] = (out[p.a] || 0) + 1;
          out.items.push({ id: p.id, a: p.a, opts: p.o.length });
        }
        return out;
      },
      answerKey: function () { return S.list[S.i] ? S.list[S.i].a : -1; },
      state: function () { return { mode: S.mode, kind: S.kind, i: S.i, n: S.list.length, streak: S.streak, chosen: S.chosen }; }
    }
  };
})();

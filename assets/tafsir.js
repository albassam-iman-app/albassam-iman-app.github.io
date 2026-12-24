/* البسّام — التفسير داخل المصحف
   زر «تفسير» بيظهر جنب رقم الآية المختارة بس (عائم، مش بيغيّر تقسيم سطور الصفحة)،
   وبيفتح شيت من تحت فيه نص الآية + التفسير الميسر + المصدر + زر «التفسير كامل» (ابن كثير).
   البيانات من spa5k/tafsir_api على jsdelivr، وبتتحفظ في الكاش عشان تشتغل أوفلاين بعد أول فتح. */
(function () {
  'use strict';

  var NAMES = ["الفاتحة","البقرة","آل عمران","النساء","المائدة","الأنعام","الأعراف","الأنفال","التوبة","يونس","هود","يوسف","الرعد","إبراهيم","الحجر","النحل","الإسراء","الكهف","مريم","طه","الأنبياء","الحج","المؤمنون","النور","الفرقان","الشعراء","النمل","القصص","العنكبوت","الروم","لقمان","السجدة","الأحزاب","سبأ","فاطر","يس","الصافات","ص","الزمر","غافر","فصلت","الشورى","الزخرف","الدخان","الجاثية","الأحقاف","محمد","الفتح","الحجرات","ق","الذاريات","الطور","النجم","القمر","الرحمن","الواقعة","الحديد","المجادلة","الحشر","الممتحنة","الصف","الجمعة","المنافقون","التغابن","الطلاق","التحريم","الملك","القلم","الحاقة","المعارج","نوح","الجن","المزمل","المدثر","القيامة","الإنسان","المرسلات","النبأ","النازعات","عبس","التكوير","الانفطار","المطففين","الانشقاق","البروج","الطارق","الأعلى","الغاشية","الفجر","البلد","الشمس","الليل","الضحى","الشرح","التين","العلق","القدر","البينة","الزلزلة","العاديات","القارعة","التكاثر","العصر","الهمزة","الفيل","قريش","الماعون","الكوثر","الكافرون","النصر","المسد","الإخلاص","الفلق","الناس"];

  var BASES = {
    muyassar: 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/ar-tafsir-muyassar/',
    ibn: 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/ar-tafsir-ibn-kathir/'
  };
  var SOURCES = {
    muyassar: 'المصدر: التفسير الميسر — إصدار مجمع الملك فهد لطباعة المصحف الشريف',
    ibn: 'المصدر: تفسير ابن كثير — تفسير القرآن العظيم'
  };
  var CACHE_NAME = 'bsm-tafsir-v1';
  var mem = {};
  var state = { open: false, surah: 0, ayah: 0, name: '', edition: 'muyassar', req: 0 };
  var chip = null;
  var ui = null;
  var started = false;

  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
  }

  function clean(t) {
    return String(t || '')
      .replace(/\[\[[\s\S]*?\]\]/g, '')
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function cacheGet(url) {
    if (!('caches' in window)) return Promise.resolve(null);
    return caches.open(CACHE_NAME)
      .then(function (c) { return c.match(url); })
      .then(function (r) { return r ? r.json().catch(function () { return null; }) : null; })
      .catch(function () { return null; });
  }

  function cachePut(url, json) {
    if (!('caches' in window)) return;
    try {
      caches.open(CACHE_NAME).then(function (c) {
        return c.put(url, new Response(JSON.stringify(json), { headers: { 'Content-Type': 'application/json' } }));
      }).catch(function () {});
    } catch (e) {}
  }

  function loadEdition(edition, surah) {
    var url = BASES[edition] + surah + '.json';
    var key = edition + ':' + surah;
    if (mem[key]) return Promise.resolve(mem[key]);
    return cacheGet(url).then(function (cached) {
      if (cached) {
        var map0 = {};
        (cached || []).forEach(function (it) {
          if (it && it.ayah != null) map0[String(it.ayah)] = String(it.text || '');
        });
        mem[key] = map0;
        return map0;
      }
      return fetch(url, { credentials: 'omit' }).then(function (res) {
        if (!res.ok) throw new Error('http ' + res.status);
        return res.json().then(function (json) {
          var map = {};
          (json || []).forEach(function (it) {
            if (it && it.ayah != null) map[String(it.ayah)] = String(it.text || '');
          });
          mem[key] = map;
          cachePut(url, json);
          return map;
        });
      });
    });
  }

  /* ---------- الزر الصغير ---------- */

  function activeAyah() {
    var list = document.querySelectorAll('.mushaf-ayah-active');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var num = el.querySelector('.mushaf-verse-num');
      if (!num) continue;
      var r = num.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return { el: el, num: num, rect: r };
    }
    return null;
  }

  function hideChip() {
    if (chip) chip.classList.remove('on');
  }

  function placeChip(r) {
    if (!chip) return;
    chip.style.visibility = 'hidden';
    chip.classList.add('on');
    var w = chip.offsetWidth, h = chip.offsetHeight;
    var top = r.top - h - 6;
    if (top < 6) top = r.bottom + 6;
    var left = r.left + (r.width / 2) - (w / 2);
    var maxLeft = (window.innerWidth || document.documentElement.clientWidth) - w - 6;
    if (left > maxLeft) left = maxLeft;
    if (left < 6) left = 6;
    chip.style.top = Math.round(top) + 'px';
    chip.style.left = Math.round(left) + 'px';
    chip.style.visibility = '';
  }

  function sync() {
    if (!chip) return;
    if (state.open) {
      if (!document.querySelector('.mushaf-frame')) closeSheet();
      hideChip();
      return;
    }
    var hit = activeAyah();
    if (!hit) { hideChip(); return; }
    var r = hit.rect;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    if (r.bottom < 4 || r.top > vh - 4) { hideChip(); return; }
    placeChip(r);
  }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
    raf(function () { pending = false; sync(); });
  }

  /* ---------- الشيت ---------- */

  function buildSheet() {
    var ov = document.createElement('div');
    ov.className = 'bsm-tafsir-overlay';
    ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML =
      '<div class="bsm-tafsir-sheet" role="dialog" aria-modal="true" aria-label="تفسير الآية">' +
        '<div class="bsm-tafsir-grip" aria-hidden="true"></div>' +
        '<div class="bsm-tafsir-head">' +
          '<div class="bsm-tafsir-title"></div>' +
          '<button type="button" class="bsm-tafsir-close" aria-label="إغلاق">✕</button>' +
        '</div>' +
        '<div class="bsm-tafsir-scroll">' +
          '<div class="bsm-tafsir-ayah"></div>' +
          '<div class="bsm-tafsir-body"></div>' +
          '<div class="bsm-tafsir-src"></div>' +
        '</div>' +
        '<div class="bsm-tafsir-foot">' +
          '<button type="button" class="bsm-tafsir-full">التفسير كامل</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);

    ui = {
      overlay: ov,
      sheet: ov.querySelector('.bsm-tafsir-sheet'),
      title: ov.querySelector('.bsm-tafsir-title'),
      ayah: ov.querySelector('.bsm-tafsir-ayah'),
      body: ov.querySelector('.bsm-tafsir-body'),
      src: ov.querySelector('.bsm-tafsir-src'),
      full: ov.querySelector('.bsm-tafsir-full'),
      close: ov.querySelector('.bsm-tafsir-close'),
      scroll: ov.querySelector('.bsm-tafsir-scroll')
    };

    ui.close.addEventListener('click', function (e) { e.preventDefault(); closeSheet(); });
    ov.addEventListener('click', function (e) { if (e.target === ov) closeSheet(); });
    ui.full.addEventListener('click', function (e) {
      e.preventDefault();
      state.edition = state.edition === 'muyassar' ? 'ibn' : 'muyassar';
      ui.full.textContent = state.edition === 'ibn' ? 'التفسير المختصر' : 'التفسير كامل';
      ui.scroll.scrollTop = 0;
      render();
    });
    document.addEventListener('keydown', function (e) {
      if (state.open && (e.key === 'Escape' || e.key === 'Esc')) closeSheet();
    });
  }

  function render() {
    if (!ui) return;
    var req = ++state.req;
    ui.body.className = 'bsm-tafsir-body bsm-tafsir-loading';
    ui.body.textContent = 'جاري تحميل التفسير…';
    ui.src.textContent = '';
    loadEdition(state.edition, state.surah).then(function (map) {
      if (req !== state.req) return;
      var t = map && map[String(state.ayah)];
      if (!t) {
        ui.body.className = 'bsm-tafsir-body';
        ui.body.textContent = 'التفسير مش متوفر للآية دي في المصدر ده.';
        return;
      }
      ui.body.className = 'bsm-tafsir-body';
      ui.body.textContent = clean(t);
      ui.src.textContent = SOURCES[state.edition];
    }).catch(function () {
      if (req !== state.req) return;
      ui.body.className = 'bsm-tafsir-body bsm-tafsir-err';
      ui.body.textContent = 'مش قادر أحمّل التفسير دلوقتي — اتأكد من الاتصال بالإنترنت وجرّب تاني.';
    });
  }

  function openSheet() {
    var hit = activeAyah();
    if (!hit) return;
    var key = hit.el.getAttribute('data-ayah-key') || '';
    var parts = key.split(':');
    var s = parseInt(parts[0], 10), a = parseInt(parts[1], 10);
    if (!s || !a) return;

    var clone = hit.el.cloneNode(true);
    var num = clone.querySelector('.mushaf-verse-num');
    if (num && num.parentNode) num.parentNode.removeChild(num);
    var text = (clone.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

    state.surah = s;
    state.ayah = a;
    state.name = NAMES[s - 1] || '';
    state.edition = 'muyassar';
    state.open = true;

    ui.title.textContent = 'سورة ' + state.name + ' • الآية ' + arNum(a);
    ui.ayah.textContent = text;
    ui.full.textContent = 'التفسير كامل';
    ui.scroll.scrollTop = 0;
    render();
    ui.overlay.classList.add('open');
    ui.overlay.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('bsm-tafsir-lock');
    hideChip();
  }

  function closeSheet() {
    if (!ui) return;
    state.open = false;
    state.req++;
    ui.overlay.classList.remove('open');
    ui.overlay.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('bsm-tafsir-lock');
    schedule();
  }

  /* ---------- تشغيل ---------- */

  function start() {
    if (started) return;
    started = true;
    if (!document.body) return;

    chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'bsm-tafsir-chip';
    chip.textContent = 'تفسير';
    chip.setAttribute('aria-label', 'تفسير الآية');
    chip.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      openSheet();
    });
    document.body.appendChild(chip);

    buildSheet();

    try {
      new MutationObserver(schedule).observe(document.documentElement, {
        subtree: true, childList: true, attributes: true, attributeFilter: ['class']
      });
    } catch (e) {}
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    document.addEventListener('click', function () { setTimeout(sync, 0); }, true);
    schedule();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

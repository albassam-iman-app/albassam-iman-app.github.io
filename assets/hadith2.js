/* ==========================================================================
   قسم الأحاديث والأدعية — شبكة كروت بنفس هوية التطبيق.
   ملف مستقل: بيرسم فوق القسم القديم، ومبيلمسش أي حاجة تانية.
   البيانات من assets/hadith-data.js (window.BSM_HADITH) — نفس بيانات القسم القديم.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__bsmHadith2) return;
  window.__bsmHadith2 = 1;

  /* الشكل القديم (hadith-section.js) بيتخفي من أول رسم. القاعدة بتتحقن من هنا مش من
     CSS ثابت، عشان لو الملف ده نفسه ما اتحمّلش يفضل القديم شغال كخطة بديلة. */
  try {
    var hideOld = document.createElement('style');
    hideOld.id = 'h2-hide-old';
    hideOld.textContent = '#sec-hadith{visibility:hidden!important}';
    (document.head || document.documentElement).appendChild(hideOld);
  } catch (e) {}

  var Q0 = new URLSearchParams(location.search);
  var DATA_READY = !!(window.BSM_HADITH && window.BSM_HADITH.items);
  /* بنشتغل فورًا حتى لو البيانات لسه ماوصلتش: بنعرض سكيليتون، وبنجيب البيانات بنفسنا. */
  start(DATA_READY ? window.BSM_HADITH : null);

  function start(D0) {

  var FAV_KEY = 'bassam_hadith_favs_v1';
  var PREVIEW = !/albassam-iman-app\.github\.io$/.test(location.hostname);
  var D = D0 || { categories: [], items: [], tags: [] };
  var CATS = [], CATNAME = {};
  function setData(d) {
    D = d; DATA_READY = true;
    CATS = D.categories || [];
    CATNAME = {};
    CATS.forEach(function (c) { CATNAME[c.id] = c.name; });
  }
  if (D0) setData(D0);

  var root, page, view = 'grid', curCat = 'all', curTag = 'الكل', q = '', limit = 15, inited = false;
  var lastKey = '', lastScroll = 0, closeTimer = null;

  function el(t, c, h) { var d = document.createElement(t); if (c) d.className = c; if (h != null) d.innerHTML = h; return d; }
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function favs() { try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]') || []; } catch (e) { return []; } }
  function isFav(id) { return favs().indexOf(id) !== -1; }
  function toggleFav(id) {
    var f = favs(), i = f.indexOf(id);
    if (i === -1) f.push(id); else f.splice(i, 1);
    try { localStorage.setItem(FAV_KEY, JSON.stringify(f)); } catch (e) {}
  }

  function catCount(id) { return D.items.filter(function (i) { return i.cat === id; }).length; }
  function norm(s) {
    return String(s || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  }

  function filtered() {
    var list = D.items;
    if (view === 'fav') list = list.filter(function (i) { return isFav(i.id); });
    else if (curCat !== 'all') list = list.filter(function (i) { return i.cat === curCat; });
    if (curTag && curTag !== 'الكل') list = list.filter(function (i) { return (i.tags || []).indexOf(curTag) !== -1; });
    if (q.trim()) {
      var nq = norm(q.trim());
      list = list.filter(function (i) {
        return norm(i.text).indexOf(nq) !== -1 || norm(i.source || '').indexOf(nq) !== -1 || norm(i.theme || '').indexOf(nq) !== -1;
      });
    }
    return list;
  }
  function tagsFor() {
    var base = view === 'fav' ? D.items.filter(function (i) { return isFav(i.id); })
      : (curCat === 'all' ? D.items : D.items.filter(function (i) { return i.cat === curCat; }));
    var seen = {}, out = [];
    base.forEach(function (i) { (i.tags || []).forEach(function (t) { if (!seen[t]) { seen[t] = 1; out.push(t); } }); });
    return out;
  }

  function headerCard(title, sub, right) {
    return '<div class="h2-head"><div class="h2-head-ic">📜</div><div class="h2-head-t">' + esc(title) +
      (sub ? '<div class="h2-head-sub">' + esc(sub) + '</div>' : '') + '</div>' + (right || '') + '</div>';
  }

  /* تحميل البيانات بيتم هنا بدل ما نستنى hadith-section.js، وفيه حالة فشل وزرار إعادة محاولة */
  var dataLoading = false, dataFailed = false, dataWaiters = [];
  function loadData(cb) {
    if (DATA_READY) { try { cb(false); } catch (e) {} return; }
    dataWaiters.push(cb);
    if (dataLoading || dataFailed) return;
    dataLoading = true;
    var sc = document.createElement('script');
    sc.src = '/assets/hadith-data.js';
    sc.onload = function () {
      dataLoading = false;
      var d = window.BSM_HADITH;
      var ok = !!(d && d.items && d.items.length);
      if (ok) setData(d); else dataFailed = true;
      var ps = dataWaiters; dataWaiters = [];
      ps.forEach(function (f) { try { f(!ok); } catch (e) {} });
    };
    sc.onerror = function () {
      dataLoading = false; dataFailed = true;
      try { if (sc.parentNode) sc.parentNode.removeChild(sc); } catch (e) {}
      var ps = dataWaiters; dataWaiters = [];
      ps.forEach(function (f) { try { f(true); } catch (e) {} });
    };
    document.head.appendChild(sc);
  }
  function ensureData() {
    if (DATA_READY || dataLoading || dataFailed) return;
    loadData(function () { if (view === 'grid') renderGrid(); });
  }
  function retryData() {
    if (dataLoading) return;
    dataFailed = false;
    renderGrid();
    loadData(function () { if (view === 'grid') renderGrid(); });
  }
  function skeletonGrid() {
    var h = '<div class="h2-grid">';
    for (var i = 0; i < 6; i++) h += '<div class="h2-tile h2-sk" aria-hidden="true"><div class="h2-sk-ic"></div><div class="h2-sk-t"></div></div>';
    h += '<div class="h2-tile wide h2-sk" aria-hidden="true"><div class="h2-sk-ic"></div><div class="h2-sk-t" style="width:45%;margin:0"></div></div>';
    h += '</div><div class="h2-sk-note">بيتم تحميل الأحاديث…</div>';
    return h;
  }
  function errorCard() {
    return '<div class="h2-err"><div class="h2-err-ic">⚠️</div>' +
      '<div class="h2-err-t">تعذّر تحميل النصوص</div>' +
      '<div class="h2-err-s">اتأكد من الاتصال بالنت وجرّب تاني.</div>' +
      '<button type="button" class="h2-retry" data-retry="1">إعادة المحاولة</button></div>';
  }

  function renderGrid() {
    view = 'grid'; curCat = 'all'; curTag = 'الكل'; q = '';
    var h = headerCard('الأحاديث والأدعية', '', '');
    if (!DATA_READY) {
      h += dataFailed ? errorCard() : skeletonGrid();
      page.innerHTML = h;
      page.scrollTop = 0; lastScroll = 0; lastKey = 'grid';
      return;
    }
    h += '<div class="h2-grid">';
    CATS.forEach(function (c) {
      h += '<button class="h2-tile" data-cat="' + c.id + '">' +
        '<div class="ic">' + c.icon + '</div>' +
        '<div class="t">' + esc(c.name) + '</div>' +
        '</button>';
    });
    h += '<button class="h2-tile" data-cat="__prophets"><div class="ic">🕌</div><div class="t">قصص الأنبياء</div></button>';
    h += '<button class="h2-tile" data-cat="__names"><div class="ic">💎</div><div class="t">أسماء الله الحسنى</div></button>';
    h += '<button class="h2-tile wide" data-cat="__lib"><div class="ic">🎙️</div><div style="flex:1">' +
      '<div class="t">أعظم حلقات الدكتور مصطفى محمود</div>' +
      '<div class="s">مكتبة العلم والإيمان</div></div></button>';
    h += '<button class="h2-tile wide" data-cat="__amgad"><div class="ic">🎧</div><div style="flex:1">' +
      '<div class="t">محاضرات الشيخ د. أمجد سمير</div>' +
      '<div class="s">دروس في العلم والسلوك</div></div></button>';
    h += '<button class="h2-tile wide" data-cat="__haz"><div class="ic">🎓</div><div style="flex:1">' +
      '<div class="t">محاضرات الشيخ ياسر الحزيمي</div>' +
      '<div class="s">الشخصية والقيم والنفس</div></div></button>';
    var f = favs().length;
    h += '<button class="h2-tile wide" data-cat="__ghaliz"><div class="ic">🌿</div><div style="flex:1">' +
      '<div class="t">محاضرات الشيخ محمد الغليظ</div>' +
      '<div class="s">التزكية والسلوك والعبادات</div></div></button>';
    h += '<button class="h2-tile wide" data-cat="__shouman"><div class="ic">🕌</div><div style="flex:1">' +
      '<div class="t">محاضرات د. حازم شومان</div>' +
      '<div class="s">التزكية والخطب ورمضان</div></div></button>';
    h += '<button class="h2-tile wide" data-cat="__quiz"><div class="ic">❓</div><div style="flex:1">' +
      '<div class="t">الموسوعة الإسلامية – سؤال وجواب</div>' +
      '<div class="s">اسأل نفسك وتعلّم</div></div></button>';
    h += '<button class="h2-tile wide" data-cat="__fav"><div class="ic">⭐</div><div style="flex:1">' +
      '<div class="t">المفضلة</div><div class="s">' + (f ? 'محفوظة عندك' : 'لسه مفيش حاجة محفوظة') + '</div></div></button>';
    h += '</div>';
    page.innerHTML = h;
    page.scrollTop = 0; lastScroll = 0; lastKey = 'grid';
  }

  function renderCat(cat) {
    curCat = cat; curTag = 'الكل'; q = ''; limit = 15;
    view = (cat === '__fav') ? 'fav' : 'cat';
    var title = cat === '__fav' ? 'المفضلة' : (CATNAME[cat] || 'الأحاديث');
    var icon = cat === '__fav' ? '⭐' : ((CATS.filter(function (c) { return c.id === cat; })[0] || {}).icon || '📜');
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">' + icon + ' ' + esc(title) + '</div></div>';
    h += '<input class="h2-search" type="search" placeholder="دوّر في الكلمات أو المصدر…" value="" data-search="1">';
    h += '<div class="h2-chips" data-chips="1"></div>';
    h += '<div class="h2-count" data-count="1"></div>';
    h += '<div data-list="1"></div>';
    page.innerHTML = h;
    renderList();
    page.scrollTop = 0; lastScroll = 0; lastKey = 'cat:' + cat;
  }

  function renderChips() {
    var box = page.querySelector('[data-chips]');
    if (!box) return;
    var tags = tagsFor();
    var h = '<button class="h2-chip' + (curTag === 'الكل' ? ' on' : '') + '" data-tag="الكل">الكل</button>';
    tags.forEach(function (t) {
      h += '<button class="h2-chip' + (curTag === t ? ' on' : '') + '" data-tag="' + esc(t) + '">' + esc(t) + '</button>';
    });
    box.innerHTML = h;
  }

  function itemById(id) {
    var list = D.items || [];
    for (var i = 0; i < list.length; i++) { if (String(list[i].id) === String(id)) return list[i]; }
    return null;
  }
  function shareText(it) {
    var p = [it.text, ''];
    if (it.source) p.push('المصدر: ' + it.source);
    if (it.grade) p.push('الدرجة: ' + it.grade);
    p.push('— من تطبيق البسّام');
    return p.join('\n');
  }
  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById('h2-toast');
    if (!t) { t = el('div', 'h2-toast'); t.id = 'h2-toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function legacyCopy(text, cb) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { ta.setSelectionRange(0, ta.value.length); } catch (e) {}
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta); cb(ok);
    } catch (e) { cb(false); }
  }
  function doCopy(text, cb) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { cb(true); }, function () { legacyCopy(text, cb); });
        return;
      }
    } catch (e) {}
    legacyCopy(text, cb);
  }
  function doShare(it) {
    var text = shareText(it);
    if (navigator.share) {
      try {
        navigator.share({ title: 'البسّام — ' + (CATNAME[it.cat] || 'أحاديث وأدعية'), text: text }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ، جرّب زر نسخ'); });
        });
        return;
      } catch (e) {}
    }
    doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ، جرّب زر نسخ'); });
  }

  function renderList() {
    var list = filtered();
    var shown = list.slice(0, limit);
    var h = '';
    if (view === 'fav') {
      var pf = libItems().filter(function (i) { return isFav(libFavId(i.id)); });
      if (pf.length) h += '<div class="h2-podfavhead">🎙️ حلقات محفوظة</div>' + pf.map(libCard).join('');
      var pa = amgItems().filter(function (i) { return isFav(amgFavId(i.id)); });
      if (pa.length) h += '<div class="h2-podfavhead">🎧 محاضرات محفوظة</div>' + pa.map(amgCard).join('');
      var ph = hazItems().filter(function (i) { return isFav(hazFavId(i.id)); });
      if (ph.length) h += '<div class="h2-podfavhead">🎓 محاضرات محفوظة</div>' + ph.map(hazCard).join('');
      var pg2 = ghalizItems().filter(function (i) { return isFav(ghalizFavId(i.id)); });
      if (pg2.length) h += '<div class="h2-podfavhead">🌿 محاضرات محفوظة</div>' + pg2.map(ghalizCard).join('');
      var ps3 = shoumanItems().filter(function (i) { return isFav(shoumanFavId(i.id)); });
      if (ps3.length) h += '<div class="h2-podfavhead">🕌 محاضرات محفوظة</div>' + ps3.map(shoumanCard).join('');
    }
    if (!shown.length && !h) h = '<div class="h2-empty">مفيش نتائج مطابقة.</div>';
    shown.forEach(function (it) {
      var isQ = it.cat === 'quran';
      h += '<div class="bassam-card h2-card" data-id="' + it.id + '">' +
        '<div class="h2-card-top"><span class="h2-cat">' + esc(CATNAME[it.cat] || '') + '</span>' +
        '<button class="h2-fav' + (isFav(it.id) ? ' on' : '') + '" data-fav="' + it.id + '" aria-label="حفظ في المفضلة">' + (isFav(it.id) ? '★' : '☆') + '</button></div>' +
        '<div class="h2-text' + (isQ ? ' quran' : '') + '">' + esc(it.text) + '</div>' +
        '<div class="h2-src">' + esc(it.source || '') + (it.grade ? '<span class="h2-grade">' + esc(it.grade) + '</span>' : '') + '</div>' +
        ((it.tags && it.tags.length) ? '<div class="h2-tags">' + it.tags.slice(0, 3).map(function (t) { return '<span class="h2-tag">' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
        (it.note ? '<div class="h2-note">' + esc(it.note) + '</div>' : '') +
        '<div class="h2-acts">' +
        '<button type="button" class="counter-btn h2-act" data-copy="' + it.id + '">📋 نسخ</button>' +
        '<button type="button" class="counter-btn h2-act" data-share="' + it.id + '">📤 مشاركة</button>' +
        '</div>' +
        '</div>';
    });
    if (list.length > limit) h += '<button class="h2-more" data-more="1">عرض المزيد (' + ar(list.length - limit) + ')</button>';
    var listBox = page.querySelector('[data-list]');
    if (listBox) listBox.innerHTML = h;
    var cnt = page.querySelector('[data-count]');
    if (cnt) cnt.textContent = (curTag !== 'الكل' ? curTag : '');
    renderChips();
  }

  /* ===== مكتبة أعظم حلقات الدكتور مصطفى محمود (جوه قسم الأحاديث) =====
     البيانات في assets/library-data.js: كل حلقة سجل واحد، وتظهر في أكتر من تصنيف بنفس السجل. */
  var LIB_PREFIX = 'pod:';
  var libCatId = null;
  function libData() { return window.BSM_LIBRARY || {}; }
  function libItems() { var L = libData(); return L.items ? L.items : []; }
  function libCats() { var L = libData(); return L.cats ? L.cats : []; }
  function libById(id) {
    var l = libItems();
    for (var i = 0; i < l.length; i++) { if (String(l[i].id) === String(id)) return l[i]; }
    return null;
  }
  function libFavId(id) { return LIB_PREFIX + id; }
  function libThumb(it) { return 'https://i.ytimg.com/vi/' + it.yt + '/hqdefault.jpg'; }
  function libUrl(it) { return 'https://www.youtube.com/watch?v=' + it.yt; }
  function libCatCount(cid) {
    return libItems().filter(function (i) { return (i.cats || []).indexOf(cid) !== -1; }).length;
  }
  var libLoading = false;
  function ensureLib(cb) {
    if (window.BSM_LIBRARY && window.BSM_LIBRARY.items) { cb(); return; }
    if (libLoading) return;
    libLoading = true;
    var sc = document.createElement('script');
    sc.src = '/assets/library-data.js';
    sc.onload = function () { libLoading = false; cb(); };
    sc.onerror = function () { libLoading = false; };
    document.head.appendChild(sc);
  }
  function libShare(it) {
    var text = it.title + '\n' + (it.desc || '') + '\n\n' + libUrl(it) + '\n— من تطبيق البسّام';
    if (navigator.share) {
      try {
        navigator.share({ title: 'البسّام — ' + it.title, text: text, url: libUrl(it) }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ'); });
        });
        return;
      } catch (e) {}
    }
    doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ'); });
  }
  function libCard(it) {
    var fid = libFavId(it.id), on = isFav(fid);
    return '<div class="bassam-card h2-card h2-podcard" data-libitem="' + esc(it.id) + '">' +
      '<div class="h2-podrow">' +
      '<img class="h2-podthumb" src="' + esc(libThumb(it)) + '" alt="" loading="lazy">' +
      '<div class="h2-podmeta"><div class="h2-podtitle">' + esc(it.title) + '</div>' +
      '<div class="h2-poddur">⏱ ' + esc(ar(it.dur || '')) + '</div></div>' +
      '<button class="h2-fav' + (on ? ' on' : '') + '" data-libfav="' + esc(it.id) + '" aria-label="حفظ في المفضلة">' + (on ? '★' : '☆') + '</button>' +
      '</div>' +
      '<div class="h2-poddesc">' + esc(it.desc) + '</div>' +
      '<div class="h2-acts">' +
      '<a class="counter-btn h2-act h2-act-link" href="' + esc(libUrl(it)) + '" target="_blank" rel="noopener">▶ مشاهدة</a>' +
      '<button type="button" class="counter-btn h2-act" data-libshare="' + esc(it.id) + '">📤 مشاركة</button>' +
      '</div></div>';
  }
  function renderLibList() {
    var box = page.querySelector('[data-list]');
    if (!box) return;
    var list = libItems().filter(function (i) { return (i.cats || []).indexOf(libCatId) !== -1; });
    if (!list.length) { box.innerHTML = '<div class="h2-empty">مفيش حلقات هنا لسه.</div>'; return; }
    box.innerHTML = list.map(libCard).join('');
  }
  function renderLib() {
    view = 'lib';
    var L = libData();
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">🎙️ مكتبة الحلقات</div></div>';
    h += '<div class="h2-libcard">' +
      '<img class="h2-libimg" src="' + esc(L.hero || '') + '" alt="">' +
      '<div class="h2-libh">' + esc(L.title || 'أعظم حلقات الدكتور مصطفى محمود') + '</div>' +
      (L.heroNote ? '<div class="h2-libnote">' + esc(L.heroNote) + '</div>' : '') +
      '<div class="h2-libintro">' + esc(L.intro || '') + '</div>' +
      '</div>';
    h += '<div class="h2-grid h2-libcats">';
    libCats().forEach(function (c) {
      h += '<button class="h2-tile h2-libcat" data-libcat="' + esc(c.id) + '">' +
        '<div class="ic">' + c.icon + '</div>' +
        '<div class="t">' + esc(c.name) + '</div>' +
        '<div class="s">' + ar(String(libCatCount(c.id))) + ' حلقة</div>' +
        '</button>';
    });
    h += '</div>';
    page.innerHTML = h;
    if (!libItems().length) {
      ensureLib(function () { if (view === 'lib') renderLib(); });
    }
    page.scrollTop = 0; lastScroll = 0; lastKey = 'lib';
  }
  function renderLibCat(cid) {
    var c = libCats().filter(function (x) { return x.id === cid; })[0] || { name: 'حلقات', desc: '', icon: '🎙️' };
    view = 'libcat'; libCatId = cid;
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">' + c.icon + ' ' + esc(c.name) + '</div></div>';
    if (c.desc) h += '<div class="h2-psub">' + esc(c.desc) + '</div>';
    h += '<div class="h2-count">' + ar(String(libCatCount(cid))) + ' حلقة</div>';
    h += '<div data-list="1"></div>';
    page.innerHTML = h;
    renderLibList();
    page.scrollTop = 0; lastScroll = 0; lastKey = 'libcat:' + cid;
  }
  function renderLibItem(id) {
    var it = libById(id);
    if (!it) { renderLib(); return; }
    view = 'libitem';
    var fid = libFavId(it.id), on = isFav(fid);
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">🎙️ حلقة</div></div>';
    h += '<div class="bassam-card h2-card h2-podcard">' +
      '<img class="h2-podhero" src="' + esc(libThumb(it)) + '" alt="">' +
      '<div class="h2-podh">' + esc(it.title) + '</div>' +
      '<div class="h2-podsub">⏱ ' + esc(ar(it.dur || '')) + ' · ' + esc(it.ch || 'يوتيوب') + '</div>' +
      '<div class="h2-podbody">' + esc(it.desc) + '</div>' +
      '<div class="h2-acts">' +
      '<a class="counter-btn h2-act h2-act-link" href="' + esc(libUrl(it)) + '" target="_blank" rel="noopener">▶ مشاهدة</a>' +
      '<button type="button" class="counter-btn h2-act" data-libshare="' + esc(it.id) + '">📤 مشاركة</button>' +
      '<button type="button" class="counter-btn h2-act" data-liblink="' + esc(it.id) + '">🔗 نسخ الرابط</button>' +
      '<button type="button" class="counter-btn h2-act" data-libfav="' + esc(it.id) + '">' + (on ? '★ محفوظة' : '☆ حفظ') + '</button>' +
      '</div></div>';
    page.innerHTML = h;
    page.scrollTop = 0; lastScroll = 0; lastKey = 'libitem:' + id;
  }

  /* ===== مكتبة محاضرات الشيخ د. أمجد سمير (جوه قسم الأحاديث) =====
     البيانات في assets/amgad-data.js. كل محاضرة ليها رابط لمصدرها الرسمي على amgadsamir.com. */
  var AMG_PREFIX = 'amg:';
  var amgCatId = null, amgGroupId = null, amgLimit = 20;
  function amgData() { return window.BSM_AMGAD || {}; }
  function amgItems() { var A = amgData(); return A.items ? A.items : []; }
  function amgCats() { var A = amgData(); return A.cats ? A.cats : []; }
  function amgById(id) {
    var l = amgItems();
    for (var i = 0; i < l.length; i++) { if (String(l[i].id) === String(id)) return l[i]; }
    return null;
  }
  function amgFavId(id) { return AMG_PREFIX + id; }
  function amgThumb(it) { return it.thumb || amgData().hero || ''; }
  function amgUrl(it) { return it.url || ('https://www.amgadsamir.com/video/' + it.id); }
  function amgCatCount(cid) {
    return amgItems().filter(function (i) { return (i.cats || []).indexOf(cid) !== -1; }).length;
  }
  var amgLoading = false;
  function ensureAmgad(cb) {
    if (window.BSM_AMGAD && window.BSM_AMGAD.items) { cb(); return; }
    if (amgLoading) return;
    amgLoading = true;
    var sc = document.createElement('script');
    sc.src = '/assets/amgad-data.js';
    sc.onload = function () { amgLoading = false; cb(); };
    sc.onerror = function () { amgLoading = false; };
    document.head.appendChild(sc);
  }
  function amgShare(it) {
    var text = it.title + '\n' + (it.series || '') + '\n\n' + amgUrl(it) + '\n— من تطبيق البسّام';
    if (navigator.share) {
      try {
        navigator.share({ title: 'البسّام — ' + it.title, text: text, url: amgUrl(it) }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ'); });
        });
        return;
      } catch (e) {}
    }
    doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ'); });
  }
  function amgCard(it) {
    var fid = amgFavId(it.id), on = isFav(fid);
    return '<div class="bassam-card h2-card h2-podcard" data-amgaditem="' + esc(it.id) + '">' +
      '<div class="h2-podrow">' +
      '<img class="h2-podthumb" src="' + esc(amgThumb(it)) + '" alt="" loading="lazy">' +
      '<div class="h2-podmeta"><div class="h2-podtitle">' + esc(it.title) + '</div>' +
      '<div class="h2-poddur">' + esc(it.series || '') + '</div></div>' +
      '<button class="h2-fav' + (on ? ' on' : '') + '" data-amgadfav="' + esc(it.id) + '" aria-label="حفظ في المفضلة">' + (on ? '★' : '☆') + '</button>' +
      '</div>' +
      (it.desc ? '<div class="h2-poddesc">' + esc(it.desc) + '</div>' : '') +
      '<div class="h2-acts">' +
      '<a class="counter-btn h2-act h2-act-link" href="' + esc(amgUrl(it)) + '" target="_blank" rel="noopener">▶ فتح المحاضرة</a>' +
      '<button type="button" class="counter-btn h2-act" data-amgadshare="' + esc(it.id) + '">📤 مشاركة</button>' +
      '</div></div>';
  }
  function renderAmgadList() {
    var box = page.querySelector('[data-list]');
    if (!box) return;
    var list = amgGroupId ? amgGroupItems(amgCatId, amgGroupId)
      : amgItems().filter(function (i) { return (i.cats || []).indexOf(amgCatId) !== -1; });
    if (!list.length) { box.innerHTML = '<div class="h2-empty">مفيش محاضرات هنا لسه.</div>'; return; }
    var h = list.slice(0, amgLimit).map(amgCard).join('');
    if (list.length > amgLimit) {
      h += '<button class="h2-more" data-amgmore="1">عرض المزيد (' + ar(String(list.length - amgLimit)) + ')</button>';
    }
    box.innerHTML = h;
  }
  function renderAmgad() {
    view = 'amgad';
    var A = amgData();
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">🎧 مكتبة المحاضرات</div></div>';
    h += '<div class="h2-libcard">' +
      '<img class="h2-libimg" src="' + esc(A.hero || '') + '" alt="">' +
      '<div class="h2-libh">' + esc(A.title || 'محاضرات الشيخ د. أمجد سمير') + '</div>' +
      (A.heroNote ? '<div class="h2-libnote">' + esc(A.heroNote) + '</div>' : '') +
      '<div class="h2-libintro">' + esc(A.intro || '') + '</div>' +
      '</div>';
    h += '<div class="h2-grid h2-libcats">';
    amgCats().forEach(function (c) {
      h += '<button class="h2-tile h2-libcat" data-amgadcat="' + esc(c.id) + '">' +
        '<div class="ic">' + c.icon + '</div>' +
        '<div class="t">' + esc(c.name) + '</div>' +
        '<div class="s">' + ar(String(amgCatCount(c.id))) + ' محاضرة</div>' +
        '</button>';
    });
    h += '</div>';
    page.innerHTML = h;
    if (!amgItems().length) {
      ensureAmgad(function () { if (view === 'amgad') renderAmgad(); });
    }
    page.scrollTop = 0; lastScroll = 0; lastKey = 'amgad';
  }
  function renderAmgadCat(cid) {
    var c = amgCats().filter(function (x) { return x.id === cid; })[0] || { name: 'محاضرات', desc: '', icon: '🎧' };
    view = 'amgadcat'; amgCatId = cid; amgLimit = 20;
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">' + c.icon + ' ' + esc(c.name) + '</div></div>';
    if (c.desc) h += '<div class="h2-psub">' + esc(c.desc) + '</div>';
    if (c.groups && c.groups.length) {
      h += '<div class="h2-count">' + ar(String(c.groups.length)) + ' مجموعات</div>';
      h += '<div class="h2-grid h2-libcats">';
      c.groups.forEach(function (g) {
        h += '<button class="h2-tile h2-libcat" data-amggrp="' + esc(cid) + '|' + esc(g.id) + '">' +
          '<div class="ic">' + (g.icon || '📖') + '</div>' +
          '<div class="t">' + esc(g.name) + '</div>' +
          '<div class="s">' + ar(String(amgGroupItems(cid, g.id).length)) + ' محاضرة' + (g.desc ? ' · ' + esc(g.desc) : '') + '</div>' +
          '</button>';
      });
      h += '</div>';
      page.innerHTML = h;
      page.scrollTop = 0; lastScroll = 0; lastKey = 'amgadcat:' + cid;
      return;
    }
    h += '<div class="h2-count">' + ar(String(amgCatCount(cid))) + ' محاضرة</div>';
    h += '<div data-list="1"></div>';
    page.innerHTML = h;
    renderAmgadList();
    page.scrollTop = 0; lastScroll = 0; lastKey = 'amgadcat:' + cid;
  }
  function amgGroupItems(cid, gid) {
    return amgItems().filter(function (i) {
      return (i.cats || []).indexOf(cid) !== -1 && i.group === gid;
    });
  }
  function renderAmgadGroup(cid, gid) {
    var c = amgCats().filter(function (x) { return x.id === cid; })[0] || { name: 'محاضرات', icon: '🎧' };
    var g = (c.groups || []).filter(function (x) { return x.id === gid; })[0] || { name: 'محاضرات', icon: '📖' };
    view = 'amgadgrp'; amgCatId = cid; amgGroupId = gid; amgLimit = 20;
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">' + (g.icon || '📖') + ' ' + esc(g.name) + '</div></div>';
    if (g.desc) h += '<div class="h2-psub">' + esc(g.desc) + '</div>';
    h += '<div class="h2-count">' + ar(String(amgGroupItems(cid, gid).length)) + ' محاضرة</div>';
    h += '<div data-list="1"></div>';
    page.innerHTML = h;
    renderAmgadList();
    page.scrollTop = 0; lastScroll = 0; lastKey = 'amgadgrp:' + cid + ':' + gid;
  }
  function renderAmgadItem(id) {
    var it = amgById(id);
    if (!it) { renderAmgad(); return; }
    view = 'amgaditem';
    var fid = amgFavId(it.id), on = isFav(fid);
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">🎧 محاضرة</div></div>';
    h += '<div class="bassam-card h2-card h2-podcard">' +
      '<img class="h2-podhero' + (/sndcdn/.test(amgThumb(it)) ? ' h2-sq' : '') + '" src="' + esc(amgThumb(it)) + '" alt="">' +
      '<div class="h2-podh">' + esc(it.title) + '</div>' +
      '<div class="h2-podsub">' + esc(it.series || '') + ' · الموقع الرسمي</div>' +
      '<div class="h2-podbody">' + esc(it.body || it.desc) + '</div>' +
      '<div class="h2-acts">' +
      '<a class="counter-btn h2-act h2-act-link" href="' + esc(amgUrl(it)) + '" target="_blank" rel="noopener">▶ فتح المحاضرة</a>' +
      '<button type="button" class="counter-btn h2-act" data-amgadshare="' + esc(it.id) + '">📤 مشاركة</button>' +
      '<button type="button" class="counter-btn h2-act" data-amgadlink="' + esc(it.id) + '">🔗 نسخ الرابط</button>' +
      '<button type="button" class="counter-btn h2-act" data-amgadfav="' + esc(it.id) + '">' + (on ? '★ محفوظة' : '☆ حفظ') + '</button>' +
      '</div></div>';
    page.innerHTML = h;
    page.scrollTop = 0; lastScroll = 0; lastKey = 'amgaditem:' + id;
  }

  /* ===== مكتبة محاضرات الشيخ ياسر الحزيمي (جوه قسم الأحاديث) =====
     البيانات في assets/hazimi-data.js. كل محاضرة رابطها بيوصل لمصدرها الرسمي على يوتيوب. */
  var HAZ_PREFIX = 'haz:';
  var hazCatId = null, hazLimit = 20;
  function hazData() { return window.BSM_HAZIMI || {}; }
  function hazItems() { var H = hazData(); return H.items ? H.items : []; }
  function hazCats() { var H = hazData(); return H.cats ? H.cats : []; }
  function hazById(id) {
    var l = hazItems();
    for (var i = 0; i < l.length; i++) { if (String(l[i].id) === String(id)) return l[i]; }
    return null;
  }
  function hazFavId(id) { return HAZ_PREFIX + id; }
  function hazThumb(it) { return 'https://i.ytimg.com/vi/' + it.yt + '/hqdefault.jpg'; }
  function hazUrl(it) { return 'https://www.youtube.com/watch?v=' + it.yt; }
  function hazCatCount(cid) {
    return hazItems().filter(function (i) { return (i.cats || []).indexOf(cid) !== -1; }).length;
  }
  var hazLoading = false;
  function ensureHazimi(cb) {
    if (window.BSM_HAZIMI && window.BSM_HAZIMI.items) { cb(); return; }
    if (hazLoading) return;
    hazLoading = true;
    var sc = document.createElement('script');
    sc.src = '/assets/hazimi-data.js';
    sc.onload = function () { hazLoading = false; cb(); };
    sc.onerror = function () { hazLoading = false; };
    document.head.appendChild(sc);
  }
  function hazShare(it) {
    var text = it.title + '\n' + (it.series || '') + '\n\n' + hazUrl(it) + '\n— من تطبيق البسّام';
    if (navigator.share) {
      try {
        navigator.share({ title: 'البسّام — ' + it.title, text: text, url: hazUrl(it) }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ'); });
        });
        return;
      } catch (e) {}
    }
    doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ'); });
  }
  function hazCard(it) {
    var fid = hazFavId(it.id), on = isFav(fid);
    var sub = (it.dur ? '⏱ ' + ar(it.dur) + ' · ' : '') + (it.series || '');
    return '<div class="bassam-card h2-card h2-podcard" data-hazitem="' + esc(it.id) + '">' +
      '<div class="h2-podrow">' +
      '<img class="h2-podthumb" src="' + esc(hazThumb(it)) + '" alt="" loading="lazy">' +
      '<div class="h2-podmeta"><div class="h2-podtitle">' + esc(it.title) + '</div>' +
      '<div class="h2-poddur">' + esc(sub) + '</div></div>' +
      '<button class="h2-fav' + (on ? ' on' : '') + '" data-hazfav="' + esc(it.id) + '" aria-label="حفظ في المفضلة">' + (on ? '★' : '☆') + '</button>' +
      '</div>' +
      '<div class="h2-acts">' +
      '<a class="counter-btn h2-act h2-act-link" href="' + esc(hazUrl(it)) + '" target="_blank" rel="noopener">▶ مشاهدة</a>' +
      '<button type="button" class="counter-btn h2-act" data-hazshare="' + esc(it.id) + '">📤 مشاركة</button>' +
      '</div></div>';
  }
  function renderHazList() {
    var box = page.querySelector('[data-list]');
    if (!box) return;
    var list = hazItems().filter(function (i) { return (i.cats || []).indexOf(hazCatId) !== -1; });
    if (!list.length) { box.innerHTML = '<div class="h2-empty">مفيش محاضرات هنا لسه.</div>'; return; }
    var h = list.slice(0, hazLimit).map(hazCard).join('');
    if (list.length > hazLimit) {
      h += '<button class="h2-more" data-hazmore="1">عرض المزيد (' + ar(String(list.length - hazLimit)) + ')</button>';
    }
    box.innerHTML = h;
  }
  function renderHaz() {
    view = 'haz';
    var H = hazData();
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">🎓 مكتبة المحاضرات</div></div>';
    h += '<div class="h2-libcard">' +
      '<img class="h2-libimg" src="' + esc(H.hero || '') + '" alt="">' +
      '<div class="h2-libh">' + esc(H.title || 'محاضرات الشيخ ياسر الحزيمي') + '</div>' +
      (H.heroNote ? '<div class="h2-libnote">' + esc(H.heroNote) + '</div>' : '') +
      '<div class="h2-libintro">' + esc(H.intro || '') + '</div>' +
      '</div>';
    h += '<div class="h2-grid h2-libcats">';
    hazCats().forEach(function (c) {
      h += '<button class="h2-tile h2-libcat" data-hazcat="' + esc(c.id) + '">' +
        '<div class="ic">' + c.icon + '</div>' +
        '<div class="t">' + esc(c.name) + '</div>' +
        '<div class="s">' + ar(String(hazCatCount(c.id))) + ' محاضرة</div>' +
        '</button>';
    });
    h += '</div>';
    page.innerHTML = h;
    if (!hazItems().length) {
      ensureHazimi(function () { if (view === 'haz') renderHaz(); });
    }
    page.scrollTop = 0; lastScroll = 0; lastKey = 'haz';
  }
  function renderHazCat(cid) {
    var c = hazCats().filter(function (x) { return x.id === cid; })[0] || { name: 'محاضرات', desc: '', icon: '🎓' };
    view = 'hazcat'; hazCatId = cid; hazLimit = 20;
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">' + c.icon + ' ' + esc(c.name) + '</div></div>';
    if (c.desc) h += '<div class="h2-psub">' + esc(c.desc) + '</div>';
    h += '<div class="h2-count">' + ar(String(hazCatCount(cid))) + ' محاضرة</div>';
    h += '<div data-list="1"></div>';
    page.innerHTML = h;
    renderHazList();
    page.scrollTop = 0; lastScroll = 0; lastKey = 'hazcat:' + cid;
  }
  function renderHazItem(id) {
    var it = hazById(id);
    if (!it) { renderHaz(); return; }
    view = 'hazitem';
    var fid = hazFavId(it.id), on = isFav(fid);
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">🎓 محاضرة</div></div>';
    h += '<div class="bassam-card h2-card h2-podcard">' +
      '<img class="h2-podhero" src="' + esc(hazThumb(it)) + '" alt="">' +
      '<div class="h2-podh">' + esc(it.title) + '</div>' +
      '<div class="h2-podsub">' + (it.dur ? '⏱ ' + esc(ar(it.dur)) + ' · ' : '') + esc(it.series || '') + ' · يوتيوب</div>' +
      '<div class="h2-acts">' +
      '<a class="counter-btn h2-act h2-act-link" href="' + esc(hazUrl(it)) + '" target="_blank" rel="noopener">▶ مشاهدة على يوتيوب</a>' +
      '<button type="button" class="counter-btn h2-act" data-hazshare="' + esc(it.id) + '">📤 مشاركة</button>' +
      '<button type="button" class="counter-btn h2-act" data-hazlink="' + esc(it.id) + '">🔗 نسخ الرابط</button>' +
      '<button type="button" class="counter-btn h2-act" data-hazfav="' + esc(it.id) + '">' + (on ? '★ محفوظة' : '☆ حفظ') + '</button>' +
      '</div></div>';
    page.innerHTML = h;
    page.scrollTop = 0; lastScroll = 0; lastKey = 'hazitem:' + id;
  }

  /* ===== مكتبة محاضرات الشيخ محمد الغليظ (جوه قسم الأحاديث) =====
     البيانات في assets/ghaliz-data.js. كل محاضرة رابطها بيوصل لمصدرها الرسمي على يوتيوب. */
  var GHALIZ_PREFIX = 'ghaliz:';
  var ghalizCatId = null, ghalizLimit = 20;
  function ghalizData() { return window.BSM_GHALIZ || {}; }
  function ghalizItems() { var H = ghalizData(); return H.items ? H.items : []; }
  function ghalizCats() { var H = ghalizData(); return H.cats ? H.cats : []; }
  function ghalizById(id) {
    var l = ghalizItems();
    for (var i = 0; i < l.length; i++) { if (String(l[i].id) === String(id)) return l[i]; }
    return null;
  }
  function ghalizFavId(id) { return GHALIZ_PREFIX + id; }
  function ghalizThumb(it) { return 'https://i.ytimg.com/vi/' + it.yt + '/hqdefault.jpg'; }
  function ghalizUrl(it) { return 'https://www.youtube.com/watch?v=' + it.yt; }
  function ghalizCatCount(cid) {
    return ghalizItems().filter(function (i) { return (i.cats || []).indexOf(cid) !== -1; }).length;
  }
  var ghalizLoading = false;
  function ensureGhaliz(cb) {
    if (window.BSM_GHALIZ && window.BSM_GHALIZ.items) { cb(); return; }
    if (ghalizLoading) return;
    ghalizLoading = true;
    var sc = document.createElement('script');
    sc.src = '/assets/ghaliz-data.js';
    sc.onload = function () { ghalizLoading = false; cb(); };
    sc.onerror = function () { ghalizLoading = false; };
    document.head.appendChild(sc);
  }
  function ghalizShare(it) {
    var text = it.title + '\n' + (it.series || '') + '\n\n' + ghalizUrl(it) + '\n— من تطبيق البسّام';
    if (navigator.share) {
      try {
        navigator.share({ title: 'البسّام — ' + it.title, text: text, url: ghalizUrl(it) }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ'); });
        });
        return;
      } catch (e) {}
    }
    doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ'); });
  }
  function ghalizCard(it) {
    var fid = ghalizFavId(it.id), on = isFav(fid);
    var sub = (it.dur ? '⏱ ' + ar(it.dur) + ' · ' : '') + (it.series || '');
    return '<div class="bassam-card h2-card h2-podcard" data-ghalizitem="' + esc(it.id) + '">' +
      '<div class="h2-podrow">' +
      '<img class="h2-podthumb" src="' + esc(ghalizThumb(it)) + '" alt="" loading="lazy">' +
      '<div class="h2-podmeta"><div class="h2-podtitle">' + esc(it.title) + '</div>' +
      '<div class="h2-poddur">' + esc(sub) + '</div></div>' +
      '<button class="h2-fav' + (on ? ' on' : '') + '" data-ghalizfav="' + esc(it.id) + '" aria-label="حفظ في المفضلة">' + (on ? '★' : '☆') + '</button>' +
      '</div>' +
      '<div class="h2-acts">' +
      '<a class="counter-btn h2-act h2-act-link" href="' + esc(ghalizUrl(it)) + '" target="_blank" rel="noopener">▶ مشاهدة</a>' +
      '<button type="button" class="counter-btn h2-act" data-ghalizshare="' + esc(it.id) + '">📤 مشاركة</button>' +
      '</div></div>';
  }
  function renderGhalizList() {
    var box = page.querySelector('[data-list]');
    if (!box) return;
    var list = ghalizItems().filter(function (i) { return (i.cats || []).indexOf(ghalizCatId) !== -1; });
    if (!list.length) { box.innerHTML = '<div class="h2-empty">مفيش محاضرات هنا لسه.</div>'; return; }
    var h = list.slice(0, ghalizLimit).map(ghalizCard).join('');
    if (list.length > ghalizLimit) {
      h += '<button class="h2-more" data-ghalizmore="1">عرض المزيد (' + ar(String(list.length - ghalizLimit)) + ')</button>';
    }
    box.innerHTML = h;
  }
  function renderGhaliz() {
    view = 'ghaliz';
    var H = ghalizData();
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">🌿 مكتبة المحاضرات</div></div>';
    h += '<div class="h2-libcard">' +
      '<img class="h2-libimg" src="' + esc(H.hero || '') + '" alt="">' +
      '<div class="h2-libh">' + esc(H.title || 'محاضرات الشيخ محمد الغليظ') + '</div>' +
      (H.heroNote ? '<div class="h2-libnote">' + esc(H.heroNote) + '</div>' : '') +
      '<div class="h2-libintro">' + esc(H.intro || '') + '</div>' +
      '</div>';
    h += '<div class="h2-grid h2-libcats">';
    ghalizCats().forEach(function (c) {
      h += '<button class="h2-tile h2-libcat" data-ghalizcat="' + esc(c.id) + '">' +
        '<div class="ic">' + c.icon + '</div>' +
        '<div class="t">' + esc(c.name) + '</div>' +
        '<div class="s">' + ar(String(ghalizCatCount(c.id))) + ' محاضرة</div>' +
        '</button>';
    });
    h += '</div>';
    page.innerHTML = h;
    if (!ghalizItems().length) {
      ensureGhaliz(function () { if (view === 'ghaliz') renderGhaliz(); });
    }
    page.scrollTop = 0; lastScroll = 0; lastKey = 'ghaliz';
  }
  function renderGhalizCat(cid) {
    var c = ghalizCats().filter(function (x) { return x.id === cid; })[0] || { name: 'محاضرات', desc: '', icon: '🌿' };
    view = 'ghalizcat'; ghalizCatId = cid; ghalizLimit = 20;
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">' + c.icon + ' ' + esc(c.name) + '</div></div>';
    if (c.desc) h += '<div class="h2-psub">' + esc(c.desc) + '</div>';
    h += '<div class="h2-count">' + ar(String(ghalizCatCount(cid))) + ' محاضرة</div>';
    h += '<div data-list="1"></div>';
    page.innerHTML = h;
    renderGhalizList();
    page.scrollTop = 0; lastScroll = 0; lastKey = 'ghalizcat:' + cid;
  }
  function renderGhalizItem(id) {
    var it = ghalizById(id);
    if (!it) { renderGhaliz(); return; }
    view = 'ghalizitem';
    var fid = ghalizFavId(it.id), on = isFav(fid);
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">🌿 محاضرة</div></div>';
    h += '<div class="bassam-card h2-card h2-podcard">' +
      '<img class="h2-podhero" src="' + esc(ghalizThumb(it)) + '" alt="">' +
      '<div class="h2-podh">' + esc(it.title) + '</div>' +
      '<div class="h2-podsub">' + (it.dur ? '⏱ ' + esc(ar(it.dur)) + ' · ' : '') + esc(it.series || '') + ' · يوتيوب</div>' +
      (it.desc ? '<div class="h2-podbody">' + esc(it.desc) + '</div>' : '') +
      '<div class="h2-acts">' +
      '<a class="counter-btn h2-act h2-act-link" href="' + esc(ghalizUrl(it)) + '" target="_blank" rel="noopener">▶ مشاهدة على يوتيوب</a>' +
      '<button type="button" class="counter-btn h2-act" data-ghalizshare="' + esc(it.id) + '">📤 مشاركة</button>' +
      '<button type="button" class="counter-btn h2-act" data-ghalizlink="' + esc(it.id) + '">🔗 نسخ الرابط</button>' +
      '<button type="button" class="counter-btn h2-act" data-ghalizfav="' + esc(it.id) + '">' + (on ? '★ محفوظة' : '☆ حفظ') + '</button>' +
      '</div></div>';
    page.innerHTML = h;
    page.scrollTop = 0; lastScroll = 0; lastKey = 'ghalizitem:' + id;
  }
  /* ===== مكتبة محاضرات د. حازم شومان (جوه قسم الأحاديث) =====
     البيانات في assets/shouman-data.js. كل محاضرة رابطها بيوصل لمصدرها الرسمي على يوتيوب. */
  var GHALIZ_PREFIX = 'shouman:';
  var shoumanCatId = null, shoumanLimit = 20;
  function shoumanData() { return window.BSM_SHOUMAN || {}; }
  function shoumanItems() { var H = shoumanData(); return H.items ? H.items : []; }
  function shoumanCats() { var H = shoumanData(); return H.cats ? H.cats : []; }
  function shoumanById(id) {
    var l = shoumanItems();
    for (var i = 0; i < l.length; i++) { if (String(l[i].id) === String(id)) return l[i]; }
    return null;
  }
  function shoumanFavId(id) { return GHALIZ_PREFIX + id; }
  function shoumanThumb(it) { return 'https://i.ytimg.com/vi/' + it.yt + '/hqdefault.jpg'; }
  function shoumanUrl(it) { return 'https://www.youtube.com/watch?v=' + it.yt; }
  function shoumanCatCount(cid) {
    return shoumanItems().filter(function (i) { return (i.cats || []).indexOf(cid) !== -1; }).length;
  }
  var shoumanLoading = false;
  function ensureShouman(cb) {
    if (window.BSM_SHOUMAN && window.BSM_SHOUMAN.items) { cb(); return; }
    if (shoumanLoading) return;
    shoumanLoading = true;
    var sc = document.createElement('script');
    sc.src = '/assets/shouman-data.js';
    sc.onload = function () { shoumanLoading = false; cb(); };
    sc.onerror = function () { shoumanLoading = false; };
    document.head.appendChild(sc);
  }
  function shoumanShare(it) {
    var text = it.title + '\n' + (it.series || '') + '\n\n' + shoumanUrl(it) + '\n— من تطبيق البسّام';
    if (navigator.share) {
      try {
        navigator.share({ title: 'البسّام — ' + it.title, text: text, url: shoumanUrl(it) }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ'); });
        });
        return;
      } catch (e) {}
    }
    doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ'); });
  }
  function shoumanCard(it) {
    var fid = shoumanFavId(it.id), on = isFav(fid);
    var sub = (it.dur ? '⏱ ' + ar(it.dur) + ' · ' : '') + (it.series || '');
    return '<div class="bassam-card h2-card h2-podcard" data-shoumanitem="' + esc(it.id) + '">' +
      '<div class="h2-podrow">' +
      '<img class="h2-podthumb" src="' + esc(shoumanThumb(it)) + '" alt="" loading="lazy">' +
      '<div class="h2-podmeta"><div class="h2-podtitle">' + esc(it.title) + '</div>' +
      '<div class="h2-poddur">' + esc(sub) + '</div></div>' +
      '<button class="h2-fav' + (on ? ' on' : '') + '" data-shoumanfav="' + esc(it.id) + '" aria-label="حفظ في المفضلة">' + (on ? '★' : '☆') + '</button>' +
      '</div>' +
      '<div class="h2-acts">' +
      '<a class="counter-btn h2-act h2-act-link" href="' + esc(shoumanUrl(it)) + '" target="_blank" rel="noopener">▶ مشاهدة</a>' +
      '<button type="button" class="counter-btn h2-act" data-shoumanshare="' + esc(it.id) + '">📤 مشاركة</button>' +
      '</div></div>';
  }
  function renderShoumanList() {
    var box = page.querySelector('[data-list]');
    if (!box) return;
    var list = shoumanItems().filter(function (i) { return (i.cats || []).indexOf(shoumanCatId) !== -1; });
    if (!list.length) { box.innerHTML = '<div class="h2-empty">مفيش محاضرات هنا لسه.</div>'; return; }
    var h = list.slice(0, shoumanLimit).map(shoumanCard).join('');
    if (list.length > shoumanLimit) {
      h += '<button class="h2-more" data-shoumanmore="1">عرض المزيد (' + ar(String(list.length - shoumanLimit)) + ')</button>';
    }
    box.innerHTML = h;
  }
  function renderShouman() {
    view = 'shouman';
    var H = shoumanData();
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">🕌 مكتبة المحاضرات</div></div>';
    h += '<div class="h2-libcard">' +
      '<img class="h2-libimg" src="' + esc(H.hero || '') + '" alt="">' +
      '<div class="h2-libh">' + esc(H.title || 'محاضرات الشيخ محمد الغليظ') + '</div>' +
      (H.heroNote ? '<div class="h2-libnote">' + esc(H.heroNote) + '</div>' : '') +
      '<div class="h2-libintro">' + esc(H.intro || '') + '</div>' +
      '</div>';
    h += '<div class="h2-grid h2-libcats">';
    shoumanCats().forEach(function (c) {
      h += '<button class="h2-tile h2-libcat" data-shoumancat="' + esc(c.id) + '">' +
        '<div class="ic">' + c.icon + '</div>' +
        '<div class="t">' + esc(c.name) + '</div>' +
        '<div class="s">' + ar(String(shoumanCatCount(c.id))) + ' محاضرة</div>' +
        '</button>';
    });
    h += '</div>';
    page.innerHTML = h;
    if (!shoumanItems().length) {
      ensureShouman(function () { if (view === 'shouman') renderShouman(); });
    }
    page.scrollTop = 0; lastScroll = 0; lastKey = 'shouman';
  }
  function renderShoumanCat(cid) {
    var c = shoumanCats().filter(function (x) { return x.id === cid; })[0] || { name: 'محاضرات', desc: '', icon: '🕌' };
    view = 'shoumancat'; shoumanCatId = cid; shoumanLimit = 20;
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">' + c.icon + ' ' + esc(c.name) + '</div></div>';
    if (c.desc) h += '<div class="h2-psub">' + esc(c.desc) + '</div>';
    h += '<div class="h2-count">' + ar(String(shoumanCatCount(cid))) + ' محاضرة</div>';
    h += '<div data-list="1"></div>';
    page.innerHTML = h;
    renderShoumanList();
    page.scrollTop = 0; lastScroll = 0; lastKey = 'shoumancat:' + cid;
  }
  function renderShoumanItem(id) {
    var it = shoumanById(id);
    if (!it) { renderShouman(); return; }
    view = 'shoumanitem';
    var fid = shoumanFavId(it.id), on = isFav(fid);
    var h = '<div class="h2-bar"><button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="h2-head-t" style="font-size:16px">🕌 محاضرة</div></div>';
    h += '<div class="bassam-card h2-card h2-podcard">' +
      '<img class="h2-podhero" src="' + esc(shoumanThumb(it)) + '" alt="">' +
      '<div class="h2-podh">' + esc(it.title) + '</div>' +
      '<div class="h2-podsub">' + (it.dur ? '⏱ ' + esc(ar(it.dur)) + ' · ' : '') + esc(it.series || '') + ' · يوتيوب</div>' +
      (it.desc ? '<div class="h2-podbody">' + esc(it.desc) + '</div>' : '') +
      '<div class="h2-acts">' +
      '<a class="counter-btn h2-act h2-act-link" href="' + esc(shoumanUrl(it)) + '" target="_blank" rel="noopener">▶ مشاهدة على يوتيوب</a>' +
      '<button type="button" class="counter-btn h2-act" data-shoumanshare="' + esc(it.id) + '">📤 مشاركة</button>' +
      '<button type="button" class="counter-btn h2-act" data-shoumanlink="' + esc(it.id) + '">🔗 نسخ الرابط</button>' +
      '<button type="button" class="counter-btn h2-act" data-shoumanfav="' + esc(it.id) + '">' + (on ? '★ محفوظة' : '☆ حفظ') + '</button>' +
      '</div></div>';
    page.innerHTML = h;
    page.scrollTop = 0; lastScroll = 0; lastKey = 'shoumanitem:' + id;
  }

  function renderProphets() {
    view = 'prophets';
    page.innerHTML = window.BsmProphets ? window.BsmProphets.grid() : '';
    page.scrollTop = 0; lastScroll = 0; lastKey = 'prophets';
    if (window.BsmProphets && !window.BSM_PROPHETS) window.BsmProphets.ensureProphets(function () { if (view === 'prophets') renderProphets(); });
  }
  var readId = null, saveT = null;
  function renderProphet(id) {
    view = 'prophet'; readId = id;
    page.innerHTML = window.BsmProphets ? window.BsmProphets.story(id) : '';
    page.scrollTop = 0; lastScroll = 0; lastKey = 'prophet:' + id;
    var saved = 0;
    try { saved = parseInt(localStorage.getItem('bsm_read_' + id) || '0', 10) || 0; } catch (e) { saved = 0; }
    var art = page.querySelector('.rd');
    if (saved > 400 && art) {
      var bar = el('div', 'rd-resume');
      bar.innerHTML = '<span>بتكمّل من حيث وقفت</span><button type="button" class="rd-fresh">ابدأ من الأول</button>';
      art.parentNode.insertBefore(bar, art);
      setTimeout(function () { if (view === 'prophet' && readId === id && page.scrollTop < 60) page.scrollTop = saved; }, 80);
      bar.querySelector('.rd-fresh').addEventListener('click', function () {
        try { localStorage.removeItem('bsm_read_' + id); } catch (e2) {}
        page.scrollTop = 0; if (bar.parentNode) bar.parentNode.removeChild(bar);
      });
    }
    if (window.BsmProphets && !window.BSM_PROPHETS) window.BsmProphets.ensureProphets(function () { if (view === 'prophet') renderProphet(id); });
  }
  function renderNames() {
    view = 'names';
    page.innerHTML = window.BsmProphets ? window.BsmProphets.names() : '';
    page.scrollTop = 0; lastScroll = 0; lastKey = 'names';
    if (window.BsmProphets && !window.BSM_NAMES) window.BsmProphets.ensureNames(function () { if (view === 'names') renderNames(); });
  }

  var qzKey = '';
  function renderQuiz(st) {
    view = 'quiz';
    if (!window.BsmQuiz) { page.innerHTML = '<div class="qz-empty">بيتم التحميل…</div>'; return; }
    if (!window.__bsmQuizInit) {
      window.__bsmQuizInit = 1;
      window.BsmQuiz.init({
        push: function (s2) { pushH(s2); },
        replace: function (s2) { try { history.replaceState(s2, ''); } catch (e) {} },
        rerender: function (s2) { renderQuiz(s2); }
      });
    }
    var s2 = st || { qz: 'home' };
    page.innerHTML = window.BsmQuiz.screen(s2);
    var k = (s2.qz || 'home') + ':' + (window.BsmQuiz.key ? window.BsmQuiz.key() : '');
    if (k !== qzKey) { qzKey = k; page.scrollTop = 0; }
    lastKey = 'quiz' + ((s2.qz && s2.qz !== 'home') ? ':' + s2.qz : '');
    lastScroll = page.scrollTop;
  }

  var IC = {
    back: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>'
  };

  function metrics() {
    var nav = document.querySelector('.bottom-nav'), head = document.querySelector('.bassam-header');
    document.documentElement.style.setProperty('--h2-navh', Math.round(nav ? nav.getBoundingClientRect().height : 64) + 'px');
    document.documentElement.style.setProperty('--h2-top', Math.round(head ? head.getBoundingClientRect().height : 0) + 'px');
  }
  var HD = 0;
  function pushH(st) { try { history.pushState(st, ''); HD++; } catch (e) {} }
  function open(v, arg, arg2) {
    metrics();
    root.classList.add('h2-open');
    if (v === 'cat') { renderCat(arg); pushH({ bsm: 'h2', v: 'cat', cat: arg }); }
    else if (v === 'prophets') { renderProphets(); pushH({ bsm: 'h2', v: 'prophets' }); }
    else if (v === 'prophet') { renderProphet(arg); pushH({ bsm: 'h2', v: 'prophet', id: arg }); }
    else if (v === 'names') { renderNames(); pushH({ bsm: 'h2', v: 'names' }); }
    else if (v === 'lib') { renderLib(); pushH({ bsm: 'h2', v: 'lib' }); }
    else if (v === 'libcat') { renderLibCat(arg); pushH({ bsm: 'h2', v: 'libcat', cat: arg }); }
    else if (v === 'libitem') { renderLibItem(arg); pushH({ bsm: 'h2', v: 'libitem', id: arg }); }
    else if (v === 'amgad') { renderAmgad(); pushH({ bsm: 'h2', v: 'amgad' }); }
    else if (v === 'amgadcat') { renderAmgadCat(arg); pushH({ bsm: 'h2', v: 'amgadcat', cat: arg }); }
    else if (v === 'amgadgrp') { renderAmgadGroup(arg, arg2); pushH({ bsm: 'h2', v: 'amgadgrp', cat: arg, id: arg2 }); }
    else if (v === 'amgaditem') { renderAmgadItem(arg); pushH({ bsm: 'h2', v: 'amgaditem', id: arg }); }
    else if (v === 'haz') { renderHaz(); pushH({ bsm: 'h2', v: 'haz' }); }
    else if (v === 'hazcat') { renderHazCat(arg); pushH({ bsm: 'h2', v: 'hazcat', cat: arg }); }
    else if (v === 'hazitem') { renderHazItem(arg); pushH({ bsm: 'h2', v: 'hazitem', id: arg }); }
    else if (v === 'ghaliz') { renderGhaliz(); pushH({ bsm: 'h2', v: 'ghaliz' }); }
    else if (v === 'ghalizcat') { renderGhalizCat(arg); pushH({ bsm: 'h2', v: 'ghalizcat', cat: arg }); }
    else if (v === 'ghalizitem') { renderGhalizItem(arg); pushH({ bsm: 'h2', v: 'ghalizitem', id: arg }); }
    else if (v === 'shouman') { renderShouman(); pushH({ bsm: 'h2', v: 'shouman' }); }
    else if (v === 'shoumancat') { renderShoumanCat(arg); pushH({ bsm: 'h2', v: 'shoumancat', cat: arg }); }
    else if (v === 'shoumanitem') { renderShoumanItem(arg); pushH({ bsm: 'h2', v: 'shoumanitem', id: arg }); }
    else if (v === 'quiz') { renderQuiz(arg); pushH({ bsm: 'h2', v: 'quiz', qz: (arg && arg.qz) || 'home', cat: (arg && arg.cat) || null }); }
    else { renderGrid(); if (HD === 0) pushH({ bsm: 'h2', v: 'grid' }); }
  }
  function close() {
    root.classList.remove('h2-open'); view = 'grid';
    if (HD > 0) { var d = HD; HD = 0; try { history.go(-d); } catch (e) {} }
  }
  function onPop(e) {
    var s = e.state || {};
    if (!document.getElementById('sec-hadith') || !root || !root.classList.contains('h2-open')) { HD = 0; return; }
    if (s.bsm === 'h2') {
      if (s.v === 'quiz') {
        HD = (s.qz && s.qz !== 'home') ? 1 : 0;
        view = 'quiz';
        if (window.BsmQuiz) window.BsmQuiz.restore(s);
        renderQuiz({ qz: s.qz || 'home', cat: s.cat });
        return;
      }
      HD = (s.v === 'prophet' || s.v === 'libitem' || s.v === 'amgaditem' || s.v === 'hazitem' || s.v === 'ghalizitem' || s.v === 'shoumanitem') ? 2 : ((s.v === 'cat' || s.v === 'prophets' || s.v === 'names' || s.v === 'lib' || s.v === 'libcat' || s.v === 'amgad' || s.v === 'amgadcat' || s.v === 'amgadgrp' || s.v === 'haz' || s.v === 'hazcat' || s.v === 'ghaliz' || s.v === 'ghalizcat' || s.v === 'shouman' || s.v === 'shoumancat') ? 1 : 0);
      if (s.v === 'cat') { view = 'cat'; renderCat(s.cat); }
      else if (s.v === 'prophets') { renderProphets(); }
      else if (s.v === 'prophet') { renderProphet(s.id); }
      else if (s.v === 'names') { renderNames(); }
      else if (s.v === 'lib') { renderLib(); }
      else if (s.v === 'libcat') { renderLibCat(s.cat); }
      else if (s.v === 'libitem') { renderLibItem(s.id); }
      else if (s.v === 'amgad') { renderAmgad(); }
      else if (s.v === 'amgadcat') { renderAmgadCat(s.cat); }
      else if (s.v === 'amgadgrp') { renderAmgadGroup(s.cat, s.id); }
      else if (s.v === 'amgaditem') { renderAmgadItem(s.id); }
      else if (s.v === 'haz') { renderHaz(); }
      else if (s.v === 'hazcat') { renderHazCat(s.cat); }
      else if (s.v === 'hazitem') { renderHazItem(s.id); }
      else if (s.v === 'ghaliz') { renderGhaliz(); }
      else if (s.v === 'ghalizcat') { renderGhalizCat(s.cat); }
      else if (s.v === 'ghalizitem') { renderGhalizItem(s.id); }
      else if (s.v === 'shouman') { renderShouman(); }
      else if (s.v === 'shoumancat') { renderShoumanCat(s.cat); }
      else if (s.v === 'shoumanitem') { renderShoumanItem(s.id); }
      else { renderGrid(); }
      return;
    }
    if (view !== 'grid') { HD = 0; renderGrid(); pushH({ bsm: 'h2', v: 'grid' }); return; }
    HD = 0; close();
  }

  function bind() {
    page.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a[href]')) return;
      if (e.target.closest && e.target.closest('[data-qz]')) { if (window.BsmQuiz) window.BsmQuiz.click(e); return; }
      var t = e.target.closest ? e.target.closest('[data-cat],[data-prophet],[data-act],[data-tag],[data-fav],[data-more],[data-copy],[data-share],[data-retry],[data-libcat],[data-libitem],[data-libfav],[data-libshare],[data-liblink],[data-amgadcat],[data-amgaditem],[data-amgadfav],[data-amgadshare],[data-amgadlink],[data-amgmore],[data-amggrp],[data-hazcat],[data-hazitem],[data-hazfav],[data-hazshare],[data-hazlink],[data-hazmore],[data-ghalizcat],[data-ghalizitem],[data-ghalizfav],[data-ghalizshare],[data-ghalizlink],[data-ghalizmore],[data-shoumancat],[data-shoumanitem],[data-shoumanfav],[data-shoumanshare],[data-shoumanlink],[data-shoumanmore]') : null;
      if (!t) return;
      if (t.hasAttribute('data-retry')) { retryData(); return; }
      if (t.hasAttribute('data-copy')) {
        var ci = itemById(t.getAttribute('data-copy'));
        if (ci) doCopy(shareText(ci), function (ok) { toast(ok ? 'تم النسخ ✅' : 'تعذّر النسخ'); });
        return;
      }
      if (t.hasAttribute('data-share')) {
        var si = itemById(t.getAttribute('data-share'));
        if (si) doShare(si);
        return;
      }
      if (t.hasAttribute('data-libcat')) { open('libcat', t.getAttribute('data-libcat')); return; }
      if (t.hasAttribute('data-libitem')) { open('libitem', t.getAttribute('data-libitem')); return; }
      if (t.hasAttribute('data-liblink')) {
        var lli = libById(t.getAttribute('data-liblink'));
        if (lli) doCopy(libUrl(lli), function (ok) { toast(ok ? 'تم نسخ الرابط' : 'تعذّر النسخ'); });
        return;
      }
      if (t.hasAttribute('data-libshare')) {
        var lsh = libById(t.getAttribute('data-libshare'));
        if (lsh) libShare(lsh);
        return;
      }
      if (t.hasAttribute('data-libfav')) {
        var lfid = libFavId(t.getAttribute('data-libfav'));
        toggleFav(lfid);
        var lon = isFav(lfid);
        t.classList.toggle('on', lon);
        if (view === 'libitem') t.textContent = lon ? '★ محفوظة' : '☆ حفظ';
        else t.textContent = lon ? '★' : '☆';
        return;
      }
      if (t.hasAttribute('data-hazmore')) { hazLimit += 20; renderHazList(); return; }
      if (t.hasAttribute('data-hazcat')) { open('hazcat', t.getAttribute('data-hazcat')); return; }
      if (t.hasAttribute('data-hazitem')) { open('hazitem', t.getAttribute('data-hazitem')); return; }
      if (t.hasAttribute('data-hazlink')) {
        var hli = hazById(t.getAttribute('data-hazlink'));
        if (hli) doCopy(hazUrl(hli), function (ok) { toast(ok ? 'تم نسخ الرابط' : 'تعذّر النسخ'); });
        return;
      }
      if (t.hasAttribute('data-hazshare')) {
        var hsh = hazById(t.getAttribute('data-hazshare'));
        if (hsh) hazShare(hsh);
        return;
      }
      if (t.hasAttribute('data-hazfav')) {
        var hfid = hazFavId(t.getAttribute('data-hazfav'));
        toggleFav(hfid);
        var hon = isFav(hfid);
        t.classList.toggle('on', hon);
        if (view === 'hazitem') t.textContent = hon ? '★ محفوظة' : '☆ حفظ';
        else t.textContent = hon ? '★' : '☆';
        return;
      }
      if (t.hasAttribute('data-amgmore')) { amgLimit += 20; renderAmgadList(); return; }
      if (t.hasAttribute('data-amggrp')) {
        var gg = String(t.getAttribute('data-amggrp')).split('|');
        open('amgadgrp', gg[0], gg[1]); return;
      }
      if (t.hasAttribute('data-amgadcat')) { open('amgadcat', t.getAttribute('data-amgadcat')); return; }
      if (t.hasAttribute('data-amgaditem')) { open('amgaditem', t.getAttribute('data-amgaditem')); return; }
      if (t.hasAttribute('data-amgadlink')) {
        var ali = amgById(t.getAttribute('data-amgadlink'));
        if (ali) doCopy(amgUrl(ali), function (ok) { toast(ok ? 'تم نسخ الرابط' : 'تعذّر النسخ'); });
        return;
      }
      if (t.hasAttribute('data-amgadshare')) {
        var ash = amgById(t.getAttribute('data-amgadshare'));
        if (ash) amgShare(ash);
        return;
      }
      if (t.hasAttribute('data-amgadfav')) {
        var afid = amgFavId(t.getAttribute('data-amgadfav'));
        toggleFav(afid);
        var aon = isFav(afid);
        t.classList.toggle('on', aon);
        if (view === 'amgaditem') t.textContent = aon ? '★ محفوظة' : '☆ حفظ';
        else t.textContent = aon ? '★' : '☆';
        return;
      }
      if (t.hasAttribute('data-ghalizmore')) { ghalizLimit += 20; renderGhalizList(); return; }
      if (t.hasAttribute('data-ghalizcat')) { open('ghalizcat', t.getAttribute('data-ghalizcat')); return; }
      if (t.hasAttribute('data-ghalizitem')) { open('ghalizitem', t.getAttribute('data-ghalizitem')); return; }
      if (t.hasAttribute('data-ghalizlink')) {
        var gli = ghalizById(t.getAttribute('data-ghalizlink'));
        if (gli) doCopy(ghalizUrl(gli), function (ok) { toast(ok ? 'تم نسخ الرابط' : 'تعذّر النسخ'); });
        return;
      }
      if (t.hasAttribute('data-ghalizshare')) {
        var gsh = ghalizById(t.getAttribute('data-ghalizshare'));
        if (gsh) ghalizShare(gsh);
        return;
      }
      if (t.hasAttribute('data-ghalizfav')) {
        var gfid = ghalizFavId(t.getAttribute('data-ghalizfav'));
        toggleFav(gfid);
        var gon = isFav(gfid);
        t.classList.toggle('on', gon);
        if (view === 'ghalizitem') t.textContent = gon ? '★ محفوظة' : '☆ حفظ';
        else t.textContent = gon ? '★' : '☆';
        return;
      }
      if (t.hasAttribute('data-shoumanmore')) { shoumanLimit += 20; renderShoumanList(); return; }
      if (t.hasAttribute('data-shoumancat')) { open('shoumancat', t.getAttribute('data-shoumancat')); return; }
      if (t.hasAttribute('data-shoumanitem')) { open('shoumanitem', t.getAttribute('data-shoumanitem')); return; }
      if (t.hasAttribute('data-shoumanlink')) {
        var sl1 = shoumanById(t.getAttribute('data-shoumanlink'));
        if (sl1) doCopy(shoumanUrl(sl1), function (ok) { toast(ok ? 'تم نسخ الرابط' : 'تعذّر النسخ'); });
        return;
      }
      if (t.hasAttribute('data-shoumanshare')) {
        var ss1 = shoumanById(t.getAttribute('data-shoumanshare'));
        if (ss1) shoumanShare(ss1);
        return;
      }
      if (t.hasAttribute('data-shoumanfav')) {
        var sf1 = shoumanFavId(t.getAttribute('data-shoumanfav'));
        toggleFav(sf1);
        var sn1 = isFav(sf1);
        t.classList.toggle('on', sn1);
        if (view === 'shoumanitem') t.textContent = sn1 ? '★ محفوظة' : '☆ حفظ';
        else t.textContent = sn1 ? '★' : '☆';
        return;
      }
      if (t.hasAttribute('data-prophet')) { open('prophet', t.getAttribute('data-prophet')); return; }
      if (t.hasAttribute('data-cat')) {
        var cv = t.getAttribute('data-cat');
        if (cv === '__prophets') { open('prophets'); return; }
        if (cv === '__names') { open('names'); return; }
        if (cv === '__lib') { open('lib'); return; }
        if (cv === '__amgad') { open('amgad'); return; }
        if (cv === '__haz') { open('haz'); return; }
        if (cv === '__ghaliz') { open('ghaliz'); return; }
        if (cv === '__shouman') { open('shouman'); return; }
        if (cv === '__quiz') { open('quiz'); return; }
        open('cat', cv); return;
      }
      if (t.hasAttribute('data-act')) { if (HD > 0) { try { history.back(); } catch (e) { renderGrid(); } } else renderGrid(); return; }
      if (t.hasAttribute('data-tag')) { curTag = t.getAttribute('data-tag'); limit = 15; renderList(); return; }
      if (t.hasAttribute('data-fav')) {
        toggleFav(t.getAttribute('data-fav'));
        var on = isFav(t.getAttribute('data-fav'));
        t.classList.toggle('on', on); t.textContent = on ? '★' : '☆';
        return;
      }
      if (t.hasAttribute('data-more')) { limit += 15; renderList(); return; }
    });
    page.addEventListener('input', function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-search')) {
        q = e.target.value; limit = 15; renderList();
      }
    });
  }

  function mount() {
    if (inited) return;
    inited = true;
    root = el('div', ''); root.id = 'h2-root';
    page = el('div', 'h2-page');
    root.appendChild(page);
    document.body.appendChild(root);
    bind();
    page.addEventListener('scroll', function () {
      lastScroll = page.scrollTop;
      if (view === 'prophet' && readId) {
        clearTimeout(saveT);
        saveT = setTimeout(function () {
          try { localStorage.setItem('bsm_read_' + readId, String(Math.round(page.scrollTop))); } catch (e) {}
        }, 500);
      }
    }, { passive: true });
    metrics();
  }

  function sync() {
    var sec = document.getElementById('sec-hadith');
    var openNow = root && root.classList.contains('h2-open');
    if (sec && !openNow) {
      mount();
      if (lastKey.indexOf('cat:') === 0) { open('cat', lastKey.slice(4)); return; }
      if (lastKey.indexOf('prophet:') === 0) { open('prophets'); open('prophet', lastKey.slice(8)); return; }
      if (lastKey === 'prophets') { open('prophets'); return; }
      if (lastKey === 'names') { open('names'); return; }
      if (lastKey === 'quiz') { open('quiz'); return; }
      if (lastKey.indexOf('quiz:') === 0) { open('quiz', { qz: lastKey.slice(5) }); return; }
      if (lastKey === 'lib') { open('lib'); return; }
      if (lastKey.indexOf('libcat:') === 0) { open('lib'); open('libcat', lastKey.slice(7)); return; }
      if (lastKey.indexOf('libitem:') === 0) { open('lib'); open('libitem', lastKey.slice(8)); return; }
      if (lastKey === 'amgad') { open('amgad'); return; }
      if (lastKey.indexOf('amgadcat:') === 0) { open('amgad'); open('amgadcat', lastKey.slice(9)); return; }
      if (lastKey.indexOf('amgadgrp:') === 0) {
        var kg = lastKey.slice(9).split(':');
        open('amgad'); open('amgadcat', kg[0]); open('amgadgrp', kg[0], kg[1]); return;
      }
      if (lastKey.indexOf('amgaditem:') === 0) { open('amgad'); open('amgaditem', lastKey.slice(10)); return; }
      if (lastKey === 'haz') { open('haz'); return; }
      if (lastKey.indexOf('hazcat:') === 0) { open('haz'); open('hazcat', lastKey.slice(7)); return; }
      if (lastKey.indexOf('hazitem:') === 0) { open('haz'); open('hazitem', lastKey.slice(8)); return; }
      if (lastKey === 'ghaliz') { open('ghaliz'); return; }
      if (lastKey.indexOf('ghalizcat:') === 0) { open('ghaliz'); open('ghalizcat', lastKey.slice(10)); return; }
      if (lastKey.indexOf('ghalizitem:') === 0) { open('ghaliz'); open('ghalizitem', lastKey.slice(11)); return; }
      if (lastKey === 'shouman') { open('shouman'); return; }
      if (lastKey.indexOf('shoumancat:') === 0) { open('shouman'); open('shoumancat', lastKey.slice(11)); return; }
      if (lastKey.indexOf('shoumanitem:') === 0) { open('shouman'); open('shoumanitem', lastKey.slice(12)); return; }
      open('grid');
      ensureData();
    } else if (!sec && openNow) {
      if (closeTimer) return;
      closeTimer = setTimeout(function () {
        closeTimer = null;
        if (!document.getElementById('sec-hadith')) close();
      }, 1200);
    }
  }

  function boot() {
    window.addEventListener('popstate', onPop);
    mount();
    sync();
    new MutationObserver(function () { sync(); }).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('click', function (ev) {
      var nav = ev.target && ev.target.closest ? ev.target.closest('.nav-item') : null;
      if (!nav) return;
      if ((nav.textContent || '').indexOf('الأحاديث') === -1 && root.classList.contains('h2-open')) { close(); lastKey = ''; lastScroll = 0; }
    }, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  }
})();

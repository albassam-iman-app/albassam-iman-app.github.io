/* ==========================================================================
   قسم الأحاديث والأدعية — شبكة كروت بنفس هوية التطبيق.
   ملف مستقل: بيرسم فوق القسم القديم، ومبيلمسش أي حاجة تانية.
   البيانات من assets/hadith-data.js (window.BSM_HADITH) — نفس بيانات القسم القديم.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__bsmHadith2) return;
  window.__bsmHadith2 = 1;

  var Q0 = new URLSearchParams(location.search);
  var D = window.BSM_HADITH;
  if (!D || !D.items) {
    // بيانات الأحاديث بتتحمّل بعدنا — نستنى لحد ما توصل
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (window.BSM_HADITH && window.BSM_HADITH.items) { clearInterval(iv); window.__bsmHadith2 = 0; start(window.BSM_HADITH); }
      else if (tries > 2000) clearInterval(iv);
    }, 200);
    return;
  }
  start(D);

  function start(D) {

  var FAV_KEY = 'bassam_hadith_favs_v1';
  var PREVIEW = !/albassam-iman-app\.github\.io$/.test(location.hostname);
  var CATS = D.categories || [];
  var CATNAME = {};
  CATS.forEach(function (c) { CATNAME[c.id] = c.name; });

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

  function renderGrid() {
    view = 'grid'; curCat = 'all'; curTag = 'الكل'; q = '';
    var total = D.items.length;
    var h = headerCard('الأحاديث والأدعية', '', '');
    h += '<div class="h2-grid">';
    CATS.forEach(function (c) {
      h += '<button class="h2-tile" data-cat="' + c.id + '">' +
        '<div class="ic">' + c.icon + '</div>' +
        '<div class="t">' + esc(c.name) + '</div>' +
        '</button>';
    });
    var f = favs().length;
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
    if (!shown.length) h = '<div class="h2-empty">مفيش نتائج مطابقة.</div>';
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
  function open(v, cat) {
    metrics();
    root.classList.add('h2-open');
    if (v === 'cat') { renderCat(cat); pushH({ bsm: 'h2', v: 'cat', cat: cat }); }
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
      HD = (s.v === 'cat') ? 1 : 0;
      if (s.v === 'cat') { view = 'cat'; renderCat(s.cat); } else { renderGrid(); }
      return;
    }
    if (view === 'cat') { HD = 0; renderGrid(); pushH({ bsm: 'h2', v: 'grid' }); return; }
    HD = 0; close();
  }

  function bind() {
    page.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-cat],[data-act],[data-tag],[data-fav],[data-more],[data-copy],[data-share]') : null;
      if (!t) return;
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
      if (t.hasAttribute('data-cat')) { open('cat', t.getAttribute('data-cat')); return; }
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
    page.addEventListener('scroll', function () { lastScroll = page.scrollTop; }, { passive: true });
    metrics();
  }

  function sync() {
    var sec = document.getElementById('sec-hadith');
    var openNow = root && root.classList.contains('h2-open');
    if (sec && !openNow) {
      mount();
      if (lastKey.indexOf('cat:') === 0) { open('cat', lastKey.slice(4)); return; }
      open('grid');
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

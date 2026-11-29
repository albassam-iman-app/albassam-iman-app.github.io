/* قسم «الأحاديث والأدعية النبوية» — ملف مستقل تمامًا.
   البيانات في assets/hadith-data.js (window.BSM_HADITH).
   لا يلمس أي جزء من التطبيق: يرسم نفسه داخل عنصر section يعطيه إياه التطبيق. */
(function () {
  'use strict';

  var FAV_KEY = 'bassam_hadith_favs_v1';
  var state = { cat: 'all', tag: 'الكل', q: '', favOnly: false, limit: 40 };
  var mountEl = null;
  var cssDone = false;

  function D() {
    return window.BSM_HADITH || { tags: ['الكل'], categories: [], items: [] };
  }

  var loading = false, pending = [];

  /* البيانات في ملف منفصل: ما تتحمّلش غير لما القسم يتفتح */
  function ensureData(cb) {
    if (window.BSM_HADITH) { cb(); return; }
    if (loading) { pending.push(cb); return; }
    loading = true;
    pending = [cb];
    var sc = document.createElement('script');
    sc.src = '/assets/hadith-data.js';
    sc.onload = function () {
      loading = false;
      var ps = pending; pending = [];
      for (var i = 0; i < ps.length; i++) { try { ps[i](); } catch (e) {} }
    };
    sc.onerror = function () {
      loading = false;
      if (mountEl) mountEl.innerHTML = '<div class="bassam-card p-5"><div class="text-[13px]" style="color:var(--text-soft)">تعذّر تحميل النصوص. اتأكد من الاتصال وجرّب تاني.</div></div>';
    };
    document.head.appendChild(sc);
  }

  function chipsFor(cat) {
    var all = D().tags || ['الكل'];
    var present = {};
    var items = D().items || [];
    for (var i = 0; i < items.length; i++) {
      if (cat !== 'all' && items[i].cat !== cat) continue;
      var t = items[i].tags || [];
      for (var j = 0; j < t.length; j++) present[t[j]] = 1;
    }
    return all.filter(function (t) { return t === 'الكل' || present[t]; });
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* تطبيع عربي للبحث: التشكيل والألف والهمزات والتاء المربوطة لا تفرق */
  function strip(s) {
    return String(s || '')
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/[\u0624\u0626]/g, '\u0621')
      .replace(/[^\u0600-\u06FF0-9a-zA-Z\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function favs() {
    try {
      var a = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
      return Object.prototype.toString.call(a) === '[object Array]' ? a : [];
    } catch (e) {
      return [];
    }
  }
  function saveFavs(a) {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(a)); } catch (e) {}
  }
  function isFav(id) { return favs().indexOf(id) > -1; }
  function toggleFav(id) {
    var a = favs(), i = a.indexOf(id);
    if (i > -1) a.splice(i, 1); else a.push(id);
    saveFavs(a);
    return i === -1;
  }

  function catOf(id) {
    var cs = D().categories || [];
    for (var i = 0; i < cs.length; i++) if (cs[i].id === id) return cs[i];
    return null;
  }
  function catName(id) { var c = catOf(id); return c ? c.name : ''; }
  function catIcon(id) { var c = catOf(id); return c ? c.icon : '📜'; }

  function matches(it) {
    if (state.cat !== 'all' && it.cat !== state.cat) return false;
    if (state.tag !== 'الكل' && (it.tags || []).indexOf(state.tag) === -1) return false;
    if (state.favOnly && !isFav(it.id)) return false;
    var q = strip(state.q);
    if (!q) return true;
    var hay = strip([it.text, it.source, it.grade, it.note, (it.tags || []).join(' '), catName(it.cat)].join(' '));
    var words = q.split(' ');
    for (var i = 0; i < words.length; i++) {
      if (words[i] && hay.indexOf(words[i]) === -1) return false;
    }
    return true;
  }

  function shareText(it) {
    var p = [it.text, ''];
    if (it.source) p.push('المصدر: ' + it.source);
    if (it.grade) p.push('الدرجة: ' + it.grade);
    p.push('— من تطبيق البسّام');
    return p.join('\n');
  }

  function legacyCopy(text, cb) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ta.setSelectionRange(0, ta.value.length); } catch (e) {}
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      cb(ok);
    } catch (e) {
      cb(false);
    }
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

  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById('bhad-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'bhad-toast';
      t.className = 'bhad-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  function doShare(it) {
    var text = shareText(it);
    if (navigator.share) {
      try {
        navigator.share({ title: 'البسّام — ' + (catName(it.cat) || 'أحاديث وأدعية'), text: text }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ، جرّب زر نسخ'); });
        });
        return;
      } catch (e) {}
    }
    doCopy(text, function (ok) { toast(ok ? 'تم النسخ — الصقها في أي مكان' : 'تعذّر النسخ، جرّب زر نسخ'); });
  }

  function ensureCss() {
    if (cssDone || document.getElementById('bhad-css')) { cssDone = true; return; }
    cssDone = true;
    var css = [
      '#sec-hadith{padding-bottom:8px}',
      '#sec-hadith .bhad-tabs{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;margin-bottom:10px;-webkit-overflow-scrolling:touch;scrollbar-width:none;-ms-overflow-style:none}',
      '#sec-hadith .bhad-tabs::-webkit-scrollbar{display:none;width:0;height:0}',
      '#sec-hadith .bhad-tab{flex:0 0 auto;padding:7px 12px;border-radius:var(--radius-sm);border:1px solid var(--border);background:var(--card);color:var(--text-soft);font-size:12.5px;font-family:inherit;white-space:nowrap;cursor:pointer;transition:all .2s}',
      '#sec-hadith .bhad-tab.on{background:var(--primary);color:#fff;border-color:var(--primary)}',
      '#sec-hadith .bhad-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}',
      '#sec-hadith .bhad-chip{padding:5px 10px;border-radius:999px;border:1px solid var(--border);background:var(--bg-soft);color:var(--text-soft);font-size:11.5px;font-family:inherit;cursor:pointer;transition:all .2s}',
      '#sec-hadith .bhad-chip.on{background:var(--accent);color:#3d2f0d;border-color:var(--accent);font-weight:600}',
      '#sec-hadith .bhad-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}',
      '#sec-hadith .bhad-count{font-size:12px;color:var(--text-soft)}',
      '#sec-hadith .bhad-favbtn{font-size:12px;padding:5px 10px;border-radius:999px;border:1px solid var(--border);background:var(--card);color:var(--text-soft);cursor:pointer;font-family:inherit}',
      '#sec-hadith .bhad-favbtn.on{background:var(--accent-soft);color:#6b5320;border-color:var(--accent)}',
      '#sec-hadith .bhad-card .bhad-cat{display:inline-block;font-size:11px;font-weight:600;color:var(--primary);background:var(--accent-soft);border-radius:999px;padding:3px 9px}',
      '#sec-hadith .bhad-fav{background:transparent;border:0;padding:0 2px;font-size:22px;line-height:1;color:#c7b98a;cursor:pointer}',
      '#sec-hadith .bhad-fav.on{color:var(--accent)}',
      '#sec-hadith .bhad-quran{font-family:"Amiri Quran","Scheherazade New",serif;font-size:20px;line-height:2.15;color:var(--text);text-align:justify;word-spacing:2px}',
      '#sec-hadith .bhad-tag{background:var(--bg-soft);color:var(--text-soft);border:1px solid var(--border);border-radius:999px;padding:2px 9px;font-size:11px}',
      '#sec-hadith .bhad-src{font-size:12px;color:var(--text-soft);line-height:1.9}',
      '#sec-hadith .bhad-grade{background:var(--primary);color:#fff;border-radius:999px;padding:1px 8px;font-size:11px;margin-inline-start:4px;white-space:nowrap}',
      '#sec-hadith .bhad-grade.hasan{background:#8a6d1f}',
      '#sec-hadith .bhad-empty{padding:26px 14px;text-align:center;color:var(--text-soft);font-size:13px}',
      '.bhad-toast{position:fixed;bottom:78px;left:50%;transform:translateX(-50%) translateY(10px);background:var(--primary);color:#fff;padding:9px 16px;border-radius:999px;font-size:12.5px;box-shadow:var(--shadow-lg);opacity:0;pointer-events:none;transition:all .25s;z-index:300;max-width:86vw;text-align:center}',
      '.bhad-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'bhad-css';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function cardHtml(it) {
    var q = it.cat === 'quran';
    var grade = it.grade || (q ? 'قرآن كريم' : '');
    var gradeCls = grade && grade.indexOf('حسن') === 0 ? 'bhad-grade hasan' : 'bhad-grade';
    var h = '<div class="bassam-card p-4 mb-3 bhad-card" data-id="' + esc(it.id) + '">';
    h += '<div class="flex items-start justify-between gap-2">';
    h += '<div class="bhad-cat">' + esc(catIcon(it.cat)) + ' ' + esc(catName(it.cat)) + '</div>';
    h += '<button type="button" class="bhad-fav' + (isFav(it.id) ? ' on' : '') + '" data-act="fav" data-id="' + esc(it.id) + '" aria-label="حفظ في المفضلة">' + (isFav(it.id) ? '★' : '☆') + '</button>';
    h += '</div>';
    h += '<div class="' + (q ? 'bhad-quran' : 'dhikr-text') + ' mt-2">' + esc(it.text) + '</div>';
    if (it.tags && it.tags.length) {
      h += '<div class="flex flex-wrap gap-1.5 mt-3">';
      for (var i = 0; i < it.tags.length; i++) h += '<span class="bhad-tag">' + esc(it.tags[i]) + '</span>';
      h += '</div>';
    }
    h += '<div class="bhad-src mt-2.5">' + (it.source ? esc(it.source) : '') + (grade ? ' <span class="' + gradeCls + '">' + esc(grade) + '</span>' : '') + '</div>';
    if (it.note) h += '<div class="note-box p-3 text-[12.5px] mt-3 leading-relaxed">' + esc(it.note) + '</div>';
    h += '<div class="flex gap-2 mt-3">';
    h += '<button type="button" class="counter-btn py-2 px-3 text-[12.5px] cursor-pointer" data-act="copy" data-id="' + esc(it.id) + '">📋 نسخ</button>';
    h += '<button type="button" class="counter-btn py-2 px-3 text-[12.5px] cursor-pointer" data-act="share" data-id="' + esc(it.id) + '">📤 مشاركة</button>';
    h += '</div></div>';
    return h;
  }

  function renderList() {
    if (!mountEl) return;
    var list = (D().items || []).filter(matches);
    var box = mountEl.querySelector('#bhad-list');
    var cnt = mountEl.querySelector('#bhad-count');
    if (cnt) cnt.textContent = list.length ? (list.length + ' نص' + (state.cat !== 'all' || state.tag !== 'الكل' || state.q || state.favOnly ? ' مطابق' : '')) : '';
    if (!box) return;
    if (!list.length) {
      box.innerHTML = '<div class="bassam-card bhad-empty">مفيش نتائج هنا. جرّب كلمة تانية، أو دوس «الكل» في التصنيفات اللي فوق.</div>';
      return;
    }
    var shown = list.slice(0, state.limit);
    var h = '';
    for (var i = 0; i < shown.length; i++) h += cardHtml(shown[i]);
    if (list.length > shown.length) {
      h += '<button type="button" class="counter-btn w-full py-3 text-[13px] cursor-pointer mb-3" data-act="more">عرض المزيد (' + (list.length - shown.length) + ')</button>';
    }
    box.innerHTML = h;
  }

  function renderFrame() {
    if (!mountEl) return;
    ensureCss();
    if (!window.BSM_HADITH) {
      ensureData(function () { renderFrame(); });
      mountEl.innerHTML = '<div class="bassam-card p-5"><div class="flex items-center gap-2.5 text-[18px] font-bold mb-2" style="color:var(--primary)"><div class="w-9 h-9 rounded-[10px] flex items-center justify-center text-[18px]" style="background:var(--accent-soft)">🤲</div><div>الأحاديث والأدعية النبوية</div></div><div class="text-[13px]" style="color:var(--text-soft)">جاري تحميل النصوص…</div></div>';
      return;
    }
    var d = D();
    var cats = d.categories || [];
    var tags = chipsFor(state.cat);
    if (state.tag !== 'الكل' && tags.indexOf(state.tag) === -1) state.tag = 'الكل';
    var h = '';

    h += '<div class="bassam-card p-5 mb-4">';
    h += '<div class="flex items-center gap-2.5 text-[18px] font-bold mb-2" style="color:var(--primary)">';
    h += '<div class="w-9 h-9 rounded-[10px] flex items-center justify-center text-[18px]" style="background:var(--accent-soft)">🤲</div>';
    h += '<div>الأحاديث والأدعية النبوية</div></div>';
    h += '<div class="text-[12.5px] mb-3.5 leading-relaxed" style="color:var(--text-soft)">نصوص مختارة، وكل نص معاه مصدره ودرجته.</div>';
    h += '<input id="bhad-q" class="form-input" type="search" inputmode="search" autocomplete="off" placeholder="ابحث بكلمة… (التشكيل مش مهم)" value="' + esc(state.q) + '">';
    h += '</div>';

    h += '<div class="bhad-tabs">';
    h += '<button type="button" class="bhad-tab' + (state.cat === 'all' ? ' on' : '') + '" data-act="cat" data-val="all">الكل</button>';
    for (var i = 0; i < cats.length; i++) {
      h += '<button type="button" class="bhad-tab' + (state.cat === cats[i].id ? ' on' : '') + '" data-act="cat" data-val="' + esc(cats[i].id) + '">' + esc(cats[i].icon) + ' ' + esc(cats[i].name) + '</button>';
    }
    h += '</div>';

    h += '<div class="bhad-chips">';
    for (var j = 0; j < tags.length; j++) {
      h += '<button type="button" class="bhad-chip' + (state.tag === tags[j] ? ' on' : '') + '" data-act="tag" data-val="' + esc(tags[j]) + '">' + esc(tags[j]) + '</button>';
    }
    h += '</div>';

    h += '<div class="bhad-bar"><div id="bhad-count" class="bhad-count"></div>';
    h += '<button type="button" class="bhad-favbtn' + (state.favOnly ? ' on' : '') + '" data-act="favonly">★ المفضلة</button></div>';

    h += '<div id="bhad-list"></div>';

    h += '<div class="note-box p-3.5 text-[12px] mt-4 leading-relaxed">✅ كل نص هنا اتأكدنا من لفظه وتخريجه على dorar.net، والمصادر والأرقام مذكورة مع كل نص. النصوص اللي مش اتأكد توثيقها استُبعدت.</div>';

    mountEl.innerHTML = h;
    renderList();
  }

  function onClick(e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!btn || !mountEl || !mountEl.contains(btn)) return;
    var act = btn.getAttribute('data-act');
    var id = btn.getAttribute('data-id');
    var it = null, items = D().items || [];
    for (var i = 0; i < items.length; i++) if (items[i].id === id) { it = items[i]; break; }

    if (act === 'more') {
      state.limit += 40;
      renderList();
      return;
    }
    if (act === 'cat') {
      state.cat = btn.getAttribute('data-val') || 'all';
      state.limit = 40;
      renderFrame();
      return;
    }
    if (act === 'tag') {
      state.tag = btn.getAttribute('data-val') || 'الكل';
      state.limit = 40;
      renderFrame();
      return;
    }
    if (act === 'favonly') {
      state.favOnly = !state.favOnly;
      state.limit = 40;
      renderFrame();
      return;
    }
    if (act === 'fav' && it) {
      var on = toggleFav(it.id);
      btn.textContent = on ? '★' : '☆';
      btn.className = 'bhad-fav' + (on ? ' on' : '');
      if (state.favOnly) renderList();
      else {
        var c = mountEl.querySelector('#bhad-count');
        if (c) { var n = (D().items || []).filter(matches).length; c.textContent = n ? (n + ' نص') : ''; }
      }
      return;
    }
    if (act === 'copy' && it) {
      doCopy(shareText(it), function (ok) { toast(ok ? 'تم النسخ ✅' : 'تعذّر النسخ'); });
      return;
    }
    if (act === 'share' && it) {
      doShare(it);
      return;
    }
  }

  function onInput(e) {
    if (!e.target || e.target.id !== 'bhad-q') return;
    state.q = e.target.value || '';
    state.limit = 40;
    renderList();
  }

  /* نقطة الوصل مع التطبيق: عنصر section يبعته React، وإحنا نرسم جواه */
  window.BsmHadithRef = function (el) {
    if (!el) { mountEl = null; return; }
    mountEl = el;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    renderFrame();
  };
})();

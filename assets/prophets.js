/* قسم «قصص الأنبياء» و«أسماء الله الحسنى» — ملف مستقل.
   يشتغل جوه نفس شاشة قسم الأحاديث (hadith2.js) بنفس الهوية.
   القصص بتُعرض بأسلوب سردي متصل (صفحة قراءة) مش بطاقات.
   البيانات: assets/prophets-data.js و assets/names-data.js (تحميل عند أول فتح). */
(function () {
  'use strict';

  var loaders = {};

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function ensure(file, globalName, cb) {
    if (window[globalName]) { cb(); return; }
    var st = loaders[file];
    if (st) { if (st.done) cb(); else st.cbs.push(cb); return; }
    st = loaders[file] = { cbs: [cb], done: false };
    var sc = document.createElement('script');
    sc.src = file;
    sc.onload = function () { st.done = true; var c = st.cbs; st.cbs = []; for (var i = 0; i < c.length; i++) { try { c[i](); } catch (e) {} } };
    sc.onerror = function () { st.cbs = []; };
    document.head.appendChild(sc);
  }

  function backBtn() {
    return '<button class="counter-btn h2-back" data-act="back" aria-label="رجوع">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button>';
  }

  function loading(title) {
    return '<div class="h2-bar">' + backBtn() + '<div class="h2-head-t">' + esc(title) + '</div></div>' +
      '<div class="h2-empty">جاري التحميل…</div>';
  }

  /* ================= جريد الأنبياء ================= */
  function prophetsGrid() {
    var d = window.BSM_PROPHETS;
    if (!d || !d.prophets) return loading('قصص الأنبياء');
    var h = '<div class="h2-bar">' + backBtn() + '<div class="h2-head-t">🕌 قصص الأنبياء</div></div>';
    h += '<div class="h2-psub">قصص الأنبياء من القرآن الكريم، وتفسيري ابن كثير والسعدي، وقصص الأنبياء لابن كثير.</div>';
    h += '<div class="h2-psub" style="color:var(--accent);font-weight:700">نسخة معاينة: قصة آدم عليه السلام بالصيغة الجديدة (سرد مطوّل + عِبَر مفصّلة + «ما لم يثبت»)، وباقي الأنبياء قيد الإعداد.</div>';
    h += '<div class="h2-grid h2-pgrid">';
    for (var i = 0; i < d.prophets.length; i++) {
      var p = d.prophets[i];
      h += '<button class="h2-tile h2-ptile" data-prophet="' + esc(p.id) + '">' +
        '<div class="t">' + esc(p.name) + '</div>' +
        '<div class="s">' + esc(p.honor) + '</div></button>';
    }
    h += '</div>';
    return h;
  }

  /* ================= صفحة القصة (سرد متصل) ================= */
  function blockHtml(b, ctx) {
    var srcLine = function (cls) {
      if (!b.src) return '';
      if (b.src === ctx.last) return '';          /* ما نكررش نفس المصدر ورا بعضه */
      ctx.last = b.src;
      return '<div class="' + cls + '">' + esc(b.src) + '</div>';
    };
    if (b.t === 'sec') {
      ctx.last = '';
      return '<h2 class="rd-h">' + esc(b.text) + '</h2>';
    }
    if (b.t === 'lesson') {
      return '<div class="rd-lesson">' +
        '<div class="rd-lesson-h">' + esc(b.head) + '</div>' +
        '<p class="rd-p">' + esc(b.text) + '</p>' +
        srcLine('rd-src') + '</div>';
    }
    if (b.t === 'q') {
      return '<div class="rd-verse">' + esc(b.text) + '</div>' + srcLine('rd-ref');
    }
    if (b.t === 'tf') {
      return '<div class="rd-taf">' + esc(b.text) + '</div>' + srcLine('rd-src');
    }
    if (b.t === 'sub') {
      ctx.last = '';
      return '<h3 class="rd-sub">' + esc(b.text) + '</h3>';
    }
    if (b.t === 'les') {
      var lh = '<div class="rd-les"><div class="rd-les-h">' + esc(b.head) + '</div>';
      var ps = b.parts || [];
      for (var li = 0; li < ps.length; li++) {
        lh += '<div class="rd-les-row">' +
          (ps[li].k ? '<span class="rd-les-k">' + esc(ps[li].k) + '</span>' : '') +
          '<span class="rd-les-v">' + esc(ps[li].v) + '</span></div>';
      }
      return lh + '</div>';
    }
    if (b.t === 'note') {
      return '<div class="rd-note">' + esc(b.text) + '</div>';
    }
    if (b.t === 'h') {
      return '<blockquote class="rd-had">' + esc(b.text) + '</blockquote>' +
        '<div class="rd-ref">' + esc(b.src) + (b.grade ? '<span class="rd-grade">' + esc(b.grade) + '</span>' : '') + '</div>';
    }
    return '<p class="rd-p">' + esc(b.text) + '</p>' + srcLine('rd-src');
  }

  function story(id) {
    var d = window.BSM_PROPHETS;
    if (!d || !d.prophets) return loading('قصص الأنبياء');
    var p = null;
    for (var i = 0; i < d.prophets.length; i++) if (d.prophets[i].id === id) { p = d.prophets[i]; break; }
    if (!p) return '<div class="h2-bar">' + backBtn() + '<div class="h2-head-t">قصص الأنبياء</div></div><div class="h2-empty">القصة غير موجودة.</div>';

    var h = '<div class="h2-bar">' + backBtn() + '<div class="h2-head-t">' + esc(p.name) + '</div></div>';
    h += '<article class="rd">';
    h += '<header class="rd-head">';
    h += '<h1 class="rd-name">' + esc(p.name) + '</h1>';
    h += '<div class="rd-honor">' + esc(p.honor) + '</div>';
    if (p.summary) h += '<p class="rd-lead">' + esc(p.summary) + '</p>';
    h += '</header>';
    var ctx = { last: '' };
    for (var j = 0; j < p.blocks.length; j++) h += blockHtml(p.blocks[j], ctx);
    if (p.sources && p.sources.length) {
      h += '<div class="rd-end"><div class="rd-end-h">المصادر</div>';
      for (var k = 0; k < p.sources.length; k++) h += '<div class="rd-end-line">' + esc(p.sources[k]) + '</div>';
      h += '</div>';
    }
    h += '</article>';
    return h;
  }

  /* ================= أسماء الله الحسنى ================= */
  function names() {
    var d = window.BSM_NAMES;
    if (!d || !d.names) return loading('أسماء الله الحسنى');
    var h = '<div class="h2-bar">' + backBtn() + '<div class="h2-head-t">💎 أسماء الله الحسنى</div></div>';
    h += '<div class="h2-psub">' + esc(d.src) + '</div>';
    h += '<div class="h2-names">';
    for (var i = 0; i < d.names.length; i++) {
      var n = d.names[i];
      h += '<div class="h2-nrow"><div class="h2-nname">' + esc(n.n) + '</div>' +
        '<div class="h2-nmean">' + esc(n.m) + '</div></div>';
    }
    h += '</div>';
    return h;
  }

  window.BsmProphets = {
    grid: function () { return prophetsGrid(); },
    story: function (id) { return story(id); },
    names: function () { return names(); },
    ensureProphets: function (cb) { ensure('/assets/prophets-data.js', 'BSM_PROPHETS', cb); },
    ensureNames: function (cb) { ensure('/assets/names-data.js', 'BSM_NAMES', cb); }
  };
})();

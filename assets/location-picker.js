/* اختيار المدينة/المحافظة يدويًا. ملف مستقل: بيكتب نفس مفتاح الموقع المحفوظ اللي التطبيق بيقراه. */
(function () {
  'use strict';
  var KEY = 'bassam_prayer_location_v3';
  var CITIES = [
    ['القاهرة', 30.0444, 31.2357], ['الجيزة', 30.0131, 31.2089], ['الإسكندرية', 31.2001, 29.9187],
    ['القليوبية (بنها)', 30.4660, 31.1848], ['الشرقية (الزقازيق)', 30.5877, 31.5020], ['الدقهلية (المنصورة)', 31.0409, 31.3785],
    ['البحيرة (دمنهور)', 31.0341, 30.4682], ['الغربية (طنطا)', 30.7865, 31.0004], ['المنوفية (شبين الكوم)', 30.5594, 31.0119],
    ['كفر الشيخ', 31.1107, 30.9388], ['دمياط', 31.4165, 31.8133], ['بورسعيد', 31.2653, 32.3019],
    ['الإسماعيلية', 30.5965, 32.2715], ['السويس', 29.9668, 32.5498], ['شمال سيناء (العريش)', 31.1316, 33.7984],
    ['جنوب سيناء (الطور)', 28.2415, 33.6221], ['الفيوم', 29.3084, 30.8428], ['بني سويف', 29.0661, 31.0994],
    ['المنيا', 28.1099, 30.7503], ['أسيوط', 27.1809, 31.1837], ['سوهاج', 26.5591, 31.6948],
    ['قنا', 26.1551, 32.7160], ['الأقصر', 25.6872, 32.6396], ['أسوان', 24.0889, 32.8998],
    ['البحر الأحمر (الغردقة)', 27.2579, 33.8116], ['الوادي الجديد (الخارجة)', 25.4390, 30.5586], ['مطروح', 31.3543, 27.2373]
  ];
  var BTN_ID = 'bsm-city-btn', SHEET_ID = 'bsm-city-sheet';

  function current() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }

  function pick(c) {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        latitude: c[1], longitude: c[2], locationName: c[0].replace(/\s*\(.*\)/, '') + '، مصر',
        isDefaultLocation: false, src: 'manual'
      }));
    } catch (e) {}
    location.reload();
  }

  function closeSheet() { var el = document.getElementById(SHEET_ID); if (el) el.remove(); }

  function openSheet() {
    closeSheet();
    var cur = current();
    var wrap = document.createElement('div');
    wrap.id = SHEET_ID;
    wrap.setAttribute('dir', 'rtl');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center';
    var box = document.createElement('div');
    box.style.cssText = 'width:100%;max-width:520px;max-height:78vh;overflow:auto;background:var(--card,#fff);color:var(--text,#222);border-radius:18px 18px 0 0;padding:16px;box-shadow:0 -6px 24px rgba(0,0,0,.25)';
    var h = document.createElement('div');
    h.style.cssText = 'font-weight:700;font-size:16px;margin-bottom:4px';
    h.textContent = '🏙️ اختار مدينتك';
    var sub = document.createElement('div');
    sub.style.cssText = 'font-size:12px;color:var(--text-soft,#666);margin-bottom:12px';
    sub.textContent = 'المواقيت بتتحسب على مدينتك بطريقة الهيئة المصرية. لو الـ GPS شغال بيتقدّم عليها.';
    box.appendChild(h); box.appendChild(sub);
    var grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px';
    CITIES.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = c[0];
      var on = cur && cur.src === 'manual' && Math.abs(cur.latitude - c[1]) < 1e-6 && Math.abs(cur.longitude - c[2]) < 1e-6;
      b.style.cssText = 'padding:11px 8px;border-radius:12px;font-size:14px;cursor:pointer;border:1px solid var(--border,#ddd);color:var(--text,#222);background:' + (on ? 'var(--accent-soft,#d8efe6)' : 'var(--bg-soft,#f6f6f6)');
      b.onclick = function () { pick(c); };
      grid.appendChild(b);
    });
    box.appendChild(grid);
    var x = document.createElement('button');
    x.type = 'button'; x.textContent = 'إغلاق';
    x.style.cssText = 'margin-top:12px;width:100%;padding:11px;border-radius:12px;border:1px solid var(--border,#ddd);background:transparent;color:var(--text,#222);cursor:pointer';
    x.onclick = closeSheet;
    box.appendChild(x);
    wrap.appendChild(box);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) closeSheet(); });
    document.body.appendChild(wrap);
  }

  function ensureBtn() {
    if (document.getElementById(BTN_ID)) return;
    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      if ((btns[i].textContent || '').indexOf('تحديث الموقع') !== -1 || (btns[i].textContent || '').indexOf('جاري التحديث') !== -1) {
        var ref = btns[i];
        var b = document.createElement('button');
        b.id = BTN_ID; b.type = 'button';
        b.className = ref.className;
        b.style.marginInlineEnd = '6px';
        b.textContent = '🏙️ اختيار المدينة';
        b.onclick = openSheet;
        ref.parentNode.insertBefore(b, ref);
        return;
      }
    }
  }

  var t = null;
  function sched() { if (t) return; t = setTimeout(function () { t = null; try { ensureBtn(); } catch (e) {} }, 250); }
  new MutationObserver(sched).observe(document.documentElement, { childList: true, subtree: true });
  sched();
})();

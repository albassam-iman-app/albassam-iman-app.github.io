/* قسم «القبلة» — ملف مستقل. بيرسم نفسه جوه عنصر section يبعته التطبيق (window.BsmQiblaRef).
   الزاوية بتتحسب من موقع المستخدم المحفوظ (أو GPS لحظي ما بيتحفظش). مفيش أي تعديل على باقي التطبيق. */
(function () {
  'use strict';
  var LOC_KEY = 'bassam_prayer_location_v3';
  var KAABA = { lat: 21.422487, lon: 39.826206 };
  var TOL = 5; // درجات: داخل النطاق ده يبقى أخضر
  var IS_IOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent||'');
  var el = null, loc = null, qibla = null, heading = null, running = false, wasOk = false, tilt = null;
  var lastEv = 0, fx = null, fy = null, target = null, cur = 0, raf = 0, src = '', okState = false;

  function rad(d) { return d * Math.PI / 180; }
  function deg(r) { return r * 180 / Math.PI; }
  function norm(a) { return ((a % 360) + 360) % 360; }
  function diff(a, b) { var d = norm(a - b); return d > 180 ? d - 360 : d; }

  function bearing(lat, lon) {
    var p1 = rad(lat), p2 = rad(KAABA.lat), dl = rad(KAABA.lon - lon);
    var y = Math.sin(dl) * Math.cos(p2);
    var x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return norm(deg(Math.atan2(y, x)));
  }
  function distKm(lat, lon) {
    var R = 6371, p1 = rad(lat), p2 = rad(KAABA.lat), dp = p2 - p1, dl = rad(KAABA.lon - lon);
    var a = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  function readStored() {
    try {
      var o = JSON.parse(localStorage.getItem(LOC_KEY) || 'null');
      if (o && isFinite(o.latitude) && isFinite(o.longitude)) return { lat: +o.latitude, lon: +o.longitude, name: o.locationName || '', dflt: !!o.isDefaultLocation, src: o.src || '' };
    } catch (e) {}
    return null;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  var CSS = '' +
    '#sec-qibla{overflow-x:clip;max-width:100%}#bq{direction:rtl;text-align:center;overflow:hidden;max-width:100%;box-sizing:border-box}' +
    '#bq .bq-dial{position:relative;width:min(100%,320px);max-width:calc(100vw - 72px);aspect-ratio:1;margin:8px auto 4px}' +
    '#bq .bq-ring{position:absolute;inset:0;border-radius:50%;transition:box-shadow .25s,border-color .25s,background .25s;' +
    'background:radial-gradient(circle at 50% 38%,#fff8de 0%,#f3dfa0 55%,#d9b95c 100%);border:7px solid #c9a24a;box-shadow:0 4px 14px rgba(120,90,20,.28),inset 0 0 18px rgba(255,255,255,.55)}' +
    '#bq.bq-ok .bq-ring{background:radial-gradient(circle at 50% 38%,#eafff0 0%,#9be7b2 55%,#2fbf6a 100%);border-color:#22a35a;box-shadow:0 0 22px 6px rgba(46,200,110,.55),inset 0 0 22px rgba(255,255,255,.6)}' +
    '#bq .bq-rot{position:absolute;inset:0;border-radius:50%;overflow:hidden;contain:paint;will-change:transform;backface-visibility:hidden}' +
    '#bq .bq-tick{position:absolute;left:50%;top:0;width:0;height:50%;transform-origin:50% 100%}' +
    '#bq .bq-tick i{position:absolute;left:-1px;top:6px;width:2px;height:9px;background:rgba(120,85,15,.55);border-radius:1px}' +
    '#bq .bq-tick.m i{height:15px;width:3px;left:-1.5px;background:rgba(120,85,15,.85)}' +
    '#bq.bq-ok .bq-tick i{background:rgba(10,90,40,.6)}' +
    '#bq .bq-n{position:absolute;left:50%;top:22px;transform:translateX(-50%);font-weight:700;font-size:15px;color:#8a1f1f}' +
    '#bq .bq-k{position:absolute;left:50%;top:0;width:0;height:50%;transform-origin:50% 100%}' +
    '#bq .bq-k span{position:absolute;left:-19px;top:30px;width:38px;height:38px;line-height:38px;font-size:26px;text-align:center;border-radius:50%;background:#2b2b2b;box-shadow:0 2px 6px rgba(0,0,0,.35)}' +
    '#bq .bq-pt{position:absolute;left:50%;top:-14px;transform:translateX(-50%);width:0;height:0;border-left:11px solid transparent;border-right:11px solid transparent;border-top:20px solid #a77d1f;filter:drop-shadow(0 2px 2px rgba(0,0,0,.3));transition:border-top-color .25s}' +
    '#bq.bq-ok .bq-pt{border-top-color:#16914a}' +
    '#bq .bq-hub{position:absolute;left:50%;top:50%;width:92px;height:92px;margin:-46px 0 0 -46px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(255,255,255,.55);color:#6b4d0e;font-weight:700}' +
    '#bq.bq-ok .bq-hub{color:#0d6b36}' +
    '#bq .bq-hub b{font-size:26px;line-height:30px;height:30px;display:block}#bq .bq-hub small{font-size:11px;line-height:14px;height:14px;display:block;font-weight:500;margin-top:3px;white-space:nowrap}' +
    '#bq .bq-msg{font-weight:700;font-size:16px;height:26px;line-height:26px;overflow:hidden;white-space:nowrap;margin:10px 0 2px;color:#8a6410;transition:color .25s}' +
    '#bq.bq-ok .bq-msg{color:#12843f}' +
    '#bq .bq-btn{display:inline-block;margin:6px 4px 0;padding:10px 18px;border-radius:12px;border:1px solid #c9a24a;background:linear-gradient(#f7e7b0,#e3c36c);color:#5b410a;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit}' +
    '#bq .bq-btn.alt{background:transparent;color:var(--text,#333);border-color:var(--border,#ccc);font-weight:500}' +
    '#bq .bq-facts{display:flex;justify-content:center;gap:18px;flex-wrap:wrap;font-size:13px;margin-top:10px;color:var(--text-soft,#666)}' +
    '#bq .bq-facts b{color:var(--text,#222);font-size:15px}' +
    '#bq .bq-note{margin-top:12px;font-size:12px;line-height:1.7;color:var(--text-soft,#666)}' +
    '#bq .bq-warn{margin-top:8px;padding:8px 10px;border-radius:10px;background:#fff3cd;color:#664d03;font-size:12.5px}';

  function ticks() {
    var h = '';
    for (var a = 0; a < 360; a += 15) h += '<div class="bq-tick' + (a % 90 === 0 ? ' m' : '') + '" style="transform:rotate(' + a + 'deg)"><i></i></div>';
    return h;
  }

  function frame() {
    if (!el) return;
    if (!document.getElementById('bq-css')) {
      var st = document.createElement('style'); st.id = 'bq-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    el.innerHTML = '<div id="bq" class="bassam-card p-5 mb-4">' +
      '<div class="text-[18px] font-bold mb-1" style="color:var(--primary)">🧭 اتجاه القبلة</div>' +
      '<div class="text-[13px]" style="color:var(--text-soft)">وجّه الموبايل أفقياً. ولما تلاقي النور أخضر يبقى اتجاه قبلتك صحيح.</div>' +
      '<div id="bq-gate"></div><div id="bq-main"><div class="bq-dial"><div class="bq-ring"></div>' +
      '<div class="bq-rot" id="bq-rot">' + ticks() + '<div class="bq-n">ش</div><div class="bq-k" id="bq-k"><span>🕋</span></div></div>' +
      '<div class="bq-pt"></div><div class="bq-hub"><b id="bq-deg">--</b><small id="bq-sub">القبلة</small></div></div>' +
      '<div class="bq-msg" id="bq-msg"></div>' +
      '<div><span id="bq-ios"></span>' +
      '<button type="button" class="bq-btn alt" id="bq-gps">📍 حدّث موقعي</button></div>' +
      '<div class="bq-facts" id="bq-facts"></div>' +
      '<div class="bq-note">زاوية القبلة محسوبة بالرياضيات من موقعك لمكة، ودقيقة. أما بوصلة الموبايل نفسها فتقريبية: ابعد عن المعادن والمغناطيس، وحرّك الموبايل على شكل 8 مرة أو اتنين عشان يعاير. لو الزاوية المكتوبة ثابتة وصح، اعتمد عليها.</div></div></div>';
    el.querySelector('#bq-gps').onclick = useGps;
    paintStatic();
    paintLive();
    autoGps();
  }

  var gstate = 'need'; // need | asking | denied | error | ready
  function paintStatic() {
    if (!el) return;
    var gate = el.querySelector('#bq-gate'), main = el.querySelector('#bq-main');
    if (!loc) {
      qibla = null; main.style.display = 'none'; gate.style.display = '';
      var t = {
        need: ['📍', 'لازم تسمح بالوصول للموقع', 'البوصلة محتاجة موقعك الحالي (GPS) عشان تحسب اتجاه القبلة صح من مكانك، في أي بلد. الموقع بيتستخدم على جهازك بس ومش بيتبعت لأي حد.', 'اسمح بالموقع'],
        asking: ['⏳', 'بحدد موقعك...', 'لو ظهرت رسالة من المتصفح، دوس «السماح».', ''],
        denied: ['🚫', 'الموقع مرفوض', IS_IOS
          ? 'من غير موقعك مش هينفع نحسب اتجاه القبلة. على آيفون كده:<br>1) افتح «الإعدادات» ← «الخصوصية والأمان» ← «خدمات الموقع» ← «مواقع Safari».<br>2) اختار «أثناء الاستخدام».<br>3) ارجع هنا ودوس «جرّب تاني».<br>(على كروم: دوس على أيقونة القفل 🔒 جنب عنوان الموقع ← «الأذونات» ← «الموقع» ← «السماح».)'
          : 'من غير موقعك مش هينفع نحسب اتجاه القبلة. فعّله من كروم كده:<br>1) دوس على أيقونة القفل 🔒 (أو ⚙️) جنب عنوان الموقع.<br>2) اختار «الأذونات» ثم «الموقع».<br>3) اختار «السماح».<br>البوصلة هتشتغل لوحدها من غير ما تعمل ريلود. (على آيفون: الإعدادات ← الخصوصية ← خدمات الموقع ← Safari ← أثناء الاستخدام.)', 'جرّب تاني'],
        error: ['📡', 'مش قادر أحدد موقعك', 'تأكد إن الـ GPS شغال والنت شغال، وجرّب في مكان مفتوح أكتر.', 'جرّب تاني']
      }[gstate] || [];
      gate.innerHTML = '<div style="font-size:44px;margin-top:10px">' + t[0] + '</div><div class="font-bold text-[16px]" style="margin:6px 0;color:var(--primary)">' + t[1] + '</div><div class="text-[13px]" style="line-height:1.8;color:var(--text-soft)">' + t[2] + '</div>' + (t[3] ? '<button type="button" class="bq-btn" id="bq-allow">' + t[3] + '</button>' : '');
      var ab = gate.querySelector('#bq-allow'); if (ab) ab.onclick = useGps;
      return;
    }
    gate.style.display = 'none'; main.style.display = '';
    var facts = el.querySelector('#bq-facts'), k = el.querySelector('#bq-k');
    qibla = bearing(loc.lat, loc.lon);
    k.style.transform = 'rotate(' + qibla.toFixed(2) + 'deg)';
    facts.innerHTML = '<div>زاوية القبلة<br><b>' + Math.round(qibla) + '°</b> من الشمال</div><div>المسافة لمكة<br><b>' + Math.round(distKm(loc.lat, loc.lon)).toLocaleString('ar-EG') + ' كم</b></div>';
    ensureSensor();
  }

  function setT(node, t) { if (node && node.textContent !== t) node.textContent = t; }
  var shownAd = null;
  function paintLive() {
    if (!el) return;
    var root = el.querySelector('#bq'); if (!root) return;
    var rot = el.querySelector('#bq-rot'), deg0 = el.querySelector('#bq-deg'), sub = el.querySelector('#bq-sub'), msg = el.querySelector('#bq-msg');
    if (!loc) return;
    if (heading == null || qibla == null) {
      root.classList.remove('bq-ok');
      setT(deg0, qibla == null ? '--' : Math.round(qibla) + '°');
      setT(sub, 'القبلة');
      setT(msg, running ? 'بدوّر على حساس الاتجاه...' : '');
      rot.style.transform = 'rotate(0deg)';
      return;
    }
    if (msg.style.cssText) msg.style.cssText = '';
    var d = diff(qibla, cur), ad = Math.abs(d);
    var ok = okState ? ad <= TOL + 3 : ad <= TOL;
    okState = ok;
    if (root.classList.contains('bq-ok') !== ok) root.classList.toggle('bq-ok', ok);
    // الرقم بيتحدّث بس لو اتغيّر درجتين أو أكتر، عشان ما يرتعشش
    if (shownAd == null || Math.abs(ad - shownAd) >= 2 || ok) shownAd = ad;
    setT(deg0, ok ? '✓' : Math.round(shownAd) + '°');
    setT(sub, ok ? 'القبلة' : (d > 0 ? 'لفّ يمين' : 'لفّ شمال'));
    setT(msg, ok ? 'أنت في اتجاه القبلة ✅' : 'لسه مش في اتجاه القبلة');
    wasOk = ok;
  }
  function tick() {
    raf = 0;
    if (!running || !el || target == null) return;
    var dd = diff(target, cur);
    cur = norm360(cur + dd * 0.16);
    var rot = el.querySelector('#bq-rot');
    if (rot) rot.style.transform = 'rotate(' + (-cur).toFixed(1) + 'deg)';
    paintLive();
    if (Math.abs(dd) > 0.08) raf = requestAnimationFrame(tick);
  }
  function norm360(a) { return a; }

  function onOrient(e) {
    var h = null;
    if (typeof e.webkitCompassHeading === 'number' && isFinite(e.webkitCompassHeading)) {
      h = e.webkitCompassHeading; src = 'ios';
    } else if (e.alpha != null && (e.absolute || e.type === 'deviceorientationabsolute')) {
      var a = rad(e.alpha), b = rad(e.beta || 0), g = rad(e.gamma || 0);
      var cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
      if (cB * cG > 0.6) { // الموبايل مفرود تقريباً: اتجاه رأس الموبايل
        h = norm(deg(Math.atan2(-sA * cB, cA * cB)));
      } else { // الموبايل واقف: اتجاه الكاميرا الخلفية
        h = norm(deg(Math.atan2(-(cA * sG + sA * sB * cG), -(sA * sG - cA * sB * cG))));
      }
      src = 'abs';
    } else { return; }
    if (e.beta != null && e.gamma != null) tilt = Math.max(Math.abs(e.beta), Math.abs(e.gamma));
    if (src === 'abs' && e.type === 'deviceorientation' && window._bqAbsSeen) return; // خلي المطلق هو الأساس
    if (e.type === 'deviceorientationabsolute') window._bqAbsSeen = true;
    feed(h);
  }
  function feed(h) {
    var now = Date.now();
    if (now - lastEv < 30) return; // حد أقصى ~30 تحديث في الثانية
    lastEv = now;
    var hx = Math.cos(rad(h)), hy = Math.sin(rad(h));
    if (fx == null) { fx = hx; fy = hy; target = h; cur = h; }
    else {
      var jump = Math.abs(diff(h, deg(Math.atan2(fy, fx))));
      var a = jump > 30 ? 0.5 : jump > 8 ? 0.2 : 0.07; // تعويم قوي للرعشة الصغيرة، وسريع لما تلف بجد
      fx += (hx - fx) * a; fy += (hy - fy) * a;
    }
    var f = norm(deg(Math.atan2(fy, fx)));
    // منطقة ميتة: لو التغيير أقل من 1.5 درجة، الاتجاه ما يتحركش
    if (Math.abs(diff(f, target)) >= 1.5) target = f;
    heading = target;
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function quatHeading(q) {
    var x = q[0], y = q[1], z = q[2], w = q[3];
    var m33 = 1 - 2 * (x * x + y * y);
    if (m33 > 0.6) return norm(deg(Math.atan2(2 * (x * y - z * w), 1 - 2 * (x * x + z * z)))); // مفرود: رأس الموبايل
    return norm(deg(Math.atan2(-2 * (x * z + y * w), -2 * (y * z - x * w)))); // واقف: الكاميرا الخلفية
  }
  var aos = null;
  function startAOS() {
    try {
      if (!('AbsoluteOrientationSensor' in window) || aos) return;
      var sn = new window.AbsoluteOrientationSensor({ frequency: 30, referenceFrame: 'device' });
      sn.addEventListener('reading', function () { if (sn.quaternion) feed(quatHeading(sn.quaternion)); });
      sn.addEventListener('error', function () {});
      sn.start(); aos = sn;
    } catch (e) { aos = null; }
  }
  function stopAOS() { try { if (aos) aos.stop(); } catch (e) {} aos = null; }
  function showTapBtn() {
    var ib = el && el.querySelector('#bq-ios');
    if (ib && !ib.firstChild) {
      ib.innerHTML = '<button type="button" class="bq-btn" id="bq-start">🧭 فعّل البوصلة</button>';
      ib.firstChild.onclick = start;
    }
  }
  var T1 = 0, T2 = 0;
  function listen() {
    if (running) return;
    running = true;
    window.addEventListener('deviceorientationabsolute', onOrient, true);
    window.addEventListener('deviceorientation', onOrient, true);
    startAOS();
    var ib = el && el.querySelector('#bq-ios'); if (ib) ib.innerHTML = '';
    paintLive();
    T1 = setTimeout(function () { if (running && heading == null && el && needsTap()) showTapBtn(); }, 2000);
    T2 = setTimeout(function () {
      if (running && heading == null && el) {
        var m = el.querySelector('#bq-msg');
        if (m) m.textContent = 'مش جايلنا قراءة من حساس الاتجاه. غالباً حساسات الحركة متقفلة للموقع ده: دوس على القفل 🔒 (أو ⚙️) جنب العنوان ← «الأذونات» ← «حساسات الحركة» ← «السماح»، وبعدين ارجع هنا. ولو الجهاز مفيهوش بوصلة، الزاوية المكتوبة تحت تفضل صح.';
        m.style.cssText = 'height:auto;line-height:1.6;white-space:normal;font-size:13px;font-weight:500';
      }
    }, 3500);
  }
  function unlisten() {
    running = false; clearTimeout(T1); clearTimeout(T2); stopAOS(); heading = null; target = null; fx = fy = null; shownAd = null; wasOk = false; okState = false; if (raf) { cancelAnimationFrame(raf); raf = 0; }
    window.removeEventListener('deviceorientationabsolute', onOrient, true);
    window.removeEventListener('deviceorientation', onOrient, true);
    paintLive();
  }

  var motionOk = false;
  function needsTap() { var D = window.DeviceOrientationEvent; return !!(D && typeof D.requestPermission === 'function'); }
  function start() {
    var DOE = window.DeviceOrientationEvent;
    DOE.requestPermission().then(function (r) {
      if (r === 'granted') { motionOk = true; var ib = el && el.querySelector('#bq-ios'); if (ib) ib.innerHTML = ''; if (running) unlisten(); listen(); }
      else { var m = el && el.querySelector('#bq-msg'); if (m) m.textContent = 'محتاج تسمح للمتصفح بحساس الحركة والاتجاه عشان البوصلة تشتغل.'; }
    }).catch(function () { var m = el && el.querySelector('#bq-msg'); if (m) m.textContent = 'تعذّر تشغيل البوصلة.'; });
  }
  /* بتشتغل لوحدها أول ما الموقع يتسمح. الآيفون بس بيفرض لمسة لإذن الحركة */
  function isIOS() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function ensureSensor() {
    if (!el || !loc || running) return;
    if (needsTap() && isIOS() && !motionOk) { showTapBtn(); return; }
    listen();
    // متصفحات غير الآيفون اللي بتوفّر requestPermission: نطلبها لوحدنا، ولو احتاجت لمسة بيظهر الزرار بعد ثانيتين
    if (needsTap() && !motionOk) {
      try { window.DeviceOrientationEvent.requestPermission().then(function (r) { if (r === 'granted') motionOk = true; }, function () {}); } catch (e) {}
    }
  }

  function getGps() {
    if (!navigator.geolocation) { gstate = 'error'; paintStatic(); return; }
    if (!loc) { gstate = 'asking'; paintStatic(); }
    navigator.geolocation.getCurrentPosition(function (p) {
      loc = { lat: p.coords.latitude, lon: p.coords.longitude };
      gstate = 'ready';
      if (el) { paintStatic(); paintLive(); }
    }, function (err) {
      if (!el) return;
      if (!loc) { gstate = (err && err.code === 1) ? 'denied' : 'error'; paintStatic(); }
      else { var m = el.querySelector('#bq-msg'); if (m && err && err.code === 1) m.textContent = 'اتمنع الوصول للموقع، فالزاوية القديمة هي اللي معروضة.'; }
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }
  function useGps() { getGps(); }
  var permSt = null;
  function applyPerm(state) {
    if (!el) return;
    if (state === 'granted') { if (!loc || gstate !== 'ready') getGps(); }
    else if (state === 'denied') { if (!loc) { gstate = 'denied'; paintStatic(); } }
    else if (!loc) { gstate = 'need'; paintStatic(); }
  }
  function recheck() {
    if (!el || loc) return;
    try {
      if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'geolocation' }).then(function (r) { applyPerm(r.state); }, function () {});
    } catch (e) {}
  }
  function autoGps() {
    try {
      if (navigator.permissions && navigator.permissions.query) {
        navigator.permissions.query({ name: 'geolocation' }).then(function (r) {
          if (permSt) permSt.onchange = null;
          permSt = r;
          r.onchange = function () { applyPerm(r.state); };
          applyPerm(r.state);
        }, function () { paintStatic(); });
      } else paintStatic();
    } catch (e) {}
  }
  function onVis() { if (!document.hidden) recheck(); }
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('focus', recheck);

  window.BsmQiblaRef = function (node) {
    if (!node) { unlisten(); el = null; if (permSt) { permSt.onchange = null; permSt = null; } return; }
    el = node; frame();
  };
  window.BsmQiblaMath = { bearing: bearing, distKm: distKm };
})();

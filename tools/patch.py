import re, io, os
os.chdir('/downloads/app')

p = 'assets/prophets.js'
s = open(p, encoding='utf-8').read()
anchor = "    if (b.t === 'h') {"
add = """    if (b.t === 'sub') {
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
"""
assert anchor in s, 'anchor missing'
s = s.replace(anchor, add + anchor, 1)
open(p, 'w', encoding='utf-8').write(s)
print('renderer patched')

c = 'assets/hadith2.css'
css = open(c, encoding='utf-8').read()
css += """
/* ===== موسوعة الأنبياء: عناوين فرعية + عِبَر بأربع نقاط + تنبيهات ===== */
.rd-sub { font-size: 15px; font-weight: 700; color: var(--primary); margin: 20px 0 8px; line-height: 1.75; }
.rd-les { border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; margin: 0 0 14px; background: var(--bg-soft); }
.rd-les-h { font-size: 16px; font-weight: 700; color: var(--primary); margin-bottom: 8px; line-height: 1.6; }
.rd-les-row { display: flex; gap: 8px; margin: 0 0 8px; font-size: 15.5px; line-height: 2; text-align: justify; }
.rd-les-k { flex: 0 0 auto; background: var(--card); border: 1px solid var(--border); border-radius: 999px; padding: 1px 9px; font-size: 11.5px; color: var(--primary); height: fit-content; margin-top: 5px; font-weight: 700; }
.rd-les-v { flex: 1; }
.rd-note { background: var(--bg-soft); border: 1px dashed var(--border); border-radius: 10px; padding: 12px 14px; font-size: 15px; line-height: 2; margin: 14px 0; text-align: justify; }
"""
open(c, 'w', encoding='utf-8').write(css)
print('css patched')

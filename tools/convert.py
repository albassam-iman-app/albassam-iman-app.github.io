#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يحوّل محتوى HTML لموسوعة الأنبياء إلى بلوكات prophets-data.js"""
import re, html, json, sys

def strip_tags(s):
    s = re.sub(r'<br\s*/?>', '\n', s)
    s = re.sub(r'<[^>]+>', '', s)
    return html.unescape(s).strip()

def split_ref(inner):
    """يرجّع (نص, مرجع) من محتوى span.quote"""
    m = re.search(r'<span class="ref">(.*?)</span>', inner, re.S)
    ref = strip_tags(m.group(1)) if m else ''
    txt = strip_tags(re.sub(r'<span class="ref">.*?</span>', '', inner, flags=re.S))
    return txt, ref

def is_verse(ref):
    return ('سورة' in ref) or ('الآية' in ref) or ('الآيات' in ref)

def para_blocks(p_inner):
    """يقسم فقرة فيها اقتباسات إلى p / q / h"""
    out = []
    pos = 0
    for m in re.finditer(r'<span class="quote">(.*?)</span>\s*(?=<span class="quote">|</p>|$)', p_inner, re.S):
        pass
    # نعالج الاقتباسات المتتالية
    tokens = re.split(r'(<span class="quote">.*?</span>)', p_inner, flags=re.S)
    buf = ''
    for tok in tokens:
        if tok.startswith('<span class="quote">'):
            txt, ref = split_ref(tok)
            if buf.strip():
                out.append({'t': 'p', 'text': strip_tags(buf)})
                buf = ''
            if txt:
                if is_verse(ref):
                    out.append({'t': 'q', 'text': txt, 'src': ref})
                else:
                    out.append({'t': 'h', 'text': txt, 'src': ref})
        else:
            buf += tok
    if buf.strip():
        t = strip_tags(buf)
        if t:
            out.append({'t': 'p', 'text': t})
    return out

def convert(html_text):
    body = html_text
    blocks = []
    sources = []
    # المصادر
    m = re.search(r'<ul class="src">(.*?)</ul>', body, re.S)
    if m:
        for li in re.findall(r'<li>(.*?)</li>', m.group(1), re.S):
            sources.append(strip_tags(li))
    body = re.sub(r'<ul class="src">.*?</ul>', '', body, flags=re.S)
    body = re.sub(r'<div class="divider">.*?</div>', '', body, flags=re.S)
    body = re.sub(r'<div class="end">.*?</div>', '', body, flags=re.S)
    body = re.sub(r'<p class="note">.*?</p>', lambda m: m.group(0), body, flags=re.S)

    # نمشي على العناصر الكبيرة
    pattern = re.compile(
        r'<h2 class="chap">(.*?)</h2>'
        r'|<h3>(.*?)</h3>'
        r'|<div class="lesson">(.*?)</div>\s*(?=<div class="lesson">|<h2|<div class="divider">|$)'
        r'|<div class="note">(.*?)</div>'
        r'|<p class="lead">(.*?)</p>'
        r'|<p class="noind">(.*?)</p>'
        r'|<p>(.*?)</p>',
        re.S)

    for m in pattern.finditer(body):
        if m.group(1) is not None:
            inner = m.group(1)
            num = re.search(r'<span class="num">(.*?)</span>', inner, re.S)
            title = strip_tags(re.sub(r'<span class="num">.*?</span>', '', inner, flags=re.S))
            if num:
                n = strip_tags(num.group(1))
                title = n + ' — ' + title if n else title
            blocks.append({'t': 'sec', 'text': title})
        elif m.group(2) is not None:
            t = strip_tags(m.group(2))
            if t:
                blocks.append({'t': 'sub', 'text': t})
        elif m.group(3) is not None:
            inner = m.group(3)
            hm = re.search(r'<h3>(.*?)</h3>', inner, re.S)
            head = strip_tags(hm.group(1)) if hm else ''
            parts = []
            for pm in re.finditer(r'<p><span class="lbl">(.*?)</span>(.*?)</p>', inner, re.S):
                parts.append({'k': strip_tags(pm.group(1)), 'v': strip_tags(pm.group(2))})
            if parts:
                blocks.append({'t': 'les', 'head': head, 'parts': parts})
            else:
                txt = strip_tags(re.sub(r'<h3>.*?</h3>', '', inner, flags=re.S))
                blocks.append({'t': 'les', 'head': head, 'parts': [{'k': '', 'v': txt}]})
        elif m.group(4) is not None:
            blocks.append({'t': 'note', 'text': strip_tags(m.group(4))})
        else:
            inner = m.group(5) if m.group(5) is not None else (m.group(6) if m.group(6) is not None else m.group(7))
            for b in para_blocks(inner):
                blocks.append(b)
    # دمج الفقرات القصيرة المتتالية وتنظيف
    clean = []
    for b in blocks:
        if b.get('t') == 'p' and not b.get('text'):
            continue
        clean.append(b)
    return clean, sources


if __name__ == '__main__':
    src = open(sys.argv[1], encoding='utf-8').read()
    blocks, sources = convert(src)
    print(json.dumps({'blocks': blocks[:3], 'n': len(blocks), 'sources': sources[:2]},
                     ensure_ascii=False, indent=1)[:1500])
    json.dump({'blocks': blocks, 'sources': sources},
              open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False)

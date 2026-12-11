#!/usr/bin/env python3
"""对比度普查(按真实画面量):逐张术语卡滚进视野、截图,量每段文字四周的像素得到它真正的底色
(照片、渐变、半透明面板都算在内),再和文字颜色比。同一张卡隔 0.5 秒量三次,三次都不够才算问题,
这样淡入淡出到一半的文字不会被误报。

用法: python3 tools/contrast.py design-demos/dir-1.html [--pal festive,neon] [--cats visual,type]
输出:每个问题一行 —— 术语 id、第几个示例、哪套配色、文字。"""
import argparse
import io
import re
import statistics
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

JS = r'''
(k) => {
  const card = document.querySelectorAll('.vc-card')[k];
  card.scrollIntoView({ block: 'center' });
  const cr = card.getBoundingClientRect();
  const ownText = (el) => Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
  const opacityOf = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  const demos = [...card.querySelectorAll('.vc-demo')];
  const out = [];
  card.querySelectorAll('.vc-demo *').forEach((el) => {
    if (el.closest('svg') || el.closest('.vc-ghost')) return;
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (!(r.width > 0 && r.height > 0) || cs.visibility === 'hidden' || cs.display === 'none') return;
    const t = ownText(el); if (t.length < 2) return;
    const op = opacityOf(el); if (op < 0.9) return;
    if (cs.textShadow && cs.textShadow !== 'none') return;
    if (parseFloat(cs.webkitTextStrokeWidth || 0) > 0) return;
    const box = [r.left - cr.left, r.top - cr.top, r.width, r.height];
    if (box[0] < 3 || box[1] < 3 || box[0] + box[2] > cr.width - 3 || box[1] + box[3] > cr.height - 3) return;
    out.push({ demo: demos.indexOf(el.closest('.vc-demo')), text: t.slice(0, 26), color: cs.color, fs: parseFloat(cs.fontSize), fw: parseInt(cs.fontWeight) || 400, box });
  });
  demos.forEach((d, i) => {   // 示例名和操作提示也量
    ['.vc-cap', '.vc-how'].forEach((sel) => {
      const cap = d.querySelector(sel); if (!cap) return;
      const r = cap.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return;
      out.push({ demo: i, text: (sel === '.vc-cap' ? '[示例名]' : '[提示]') + cap.textContent.trim(), color: getComputedStyle(cap).color, fs: 12, fw: 400, box: [r.left - cr.left, r.top - cr.top, r.width, r.height] });
    });
  });
  return { items: out };
}
'''


def rgb(s):
    m = re.search(r'rgba?\(([^)]+)\)', s or '')
    if not m:
        return None
    p = [float(v) for v in re.split(r'[ ,/]+', m.group(1).strip()) if v]
    return p[:3] + [p[3] if len(p) > 3 else 1.0]


def lum(c):
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])


def contrast(a, b):
    x, y = lum(a), lum(b)
    return (max(x, y) + 0.05) / (min(x, y) + 0.05)


def ring_bg(px, box, W, H):
    x, y, w, h = box
    pts = []
    d = 2
    for xx in range(max(0, int(x) - d), min(W, int(x + w) + d + 1), 2):
        pts += [(xx, max(0, int(y) - d)), (xx, min(H - 1, int(y + h) + d))]
    for yy in range(max(0, int(y) - d), min(H, int(y + h) + d + 1), 2):
        pts += [(max(0, int(x) - d), yy), (min(W - 1, int(x + w) + d), yy)]
    if len(pts) < 8:
        return None
    cols = [px[i, j] for i, j in pts]
    return tuple(int(statistics.median(c[k] for c in cols)) for k in range(3))


ap = argparse.ArgumentParser()
ap.add_argument('page')
ap.add_argument('--pal', default='')
ap.add_argument('--cats', default='')
ap.add_argument('--reps', type=int, default=3)
a = ap.parse_args()
pals = a.pal.split(',') if a.pal else ['']
seen = {}
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 1440, 'height': 900}, device_scale_factor=1)
    url = Path(a.page).resolve().as_uri()
    for pal in pals:
        page.goto(url + '#cat=visual' + (f'&pal={pal}' if pal else ''))
        page.wait_for_timeout(1800)
        cats = a.cats.split(',') if a.cats else [c['id'] for c in page.evaluate('VC.cats')]
        for cat in cats:
            page.evaluate(f"VC.go({{ cat: '{cat}' }})")
            page.wait_for_timeout(900)
            n = page.evaluate("document.querySelectorAll('.vc-card').length")
            for k in range(n):
                hits = {}
                for rep in range(a.reps):
                    page.wait_for_timeout(520)
                    info = page.evaluate(JS, k)
                    if not info or not info['items']:
                        continue
                    png = page.locator('.vc-card').nth(k).screenshot()
                    im = Image.open(io.BytesIO(png)).convert('RGB')
                    px = im.load()
                    W, H = im.size
                    for it in info['items']:
                        bg = ring_bg(px, it['box'], W, H)
                        col = rgb(it['color'])
                        if not bg or not col:
                            continue
                        al = col[3]
                        fg = [col[i] * al + bg[i] * (1 - al) for i in range(3)]
                        c = contrast(fg, bg)
                        large = it['fs'] >= 24 or (it['fs'] >= 18.66 and it['fw'] >= 700)
                        if c < (3 if large else 4.5):
                            key = (it['demo'], it['text'])
                            hits[key] = hits.get(key, 0) + 1
                tid = page.evaluate(f"() => document.querySelectorAll('.vc-card')[{k}].dataset.id")
                for key, cnt in hits.items():
                    if cnt == a.reps:
                        seen[(tid, key[0], key[1])] = pal or 'default'
    browser.close()

cur = None
for (tid, d, text), pal in sorted(seen.items()):
    if tid != cur:
        print(f'\n[{tid}]')
        cur = tid
    print(f'  示例{d + 1}  {pal:<8} 「{text}」')
print(f'\n共 {len(seen)} 处')

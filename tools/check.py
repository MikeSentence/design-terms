#!/usr/bin/env python3
"""示例自检:结构校验 + 控制台报错 + 三套配色下逐卡截图 + 「动没动」检测 + 拼图。

用法:
  python3 tools/check.py --cat visual                 # 这个分类的三套配色各出一张拼图
  python3 tools/check.py --cat mouse --only magnetic  # 只看某几个术语
  python3 tools/check.py --cat layout --set paper     # 指定配色组(默认 wall,另有 paper / dark)
  python3 tools/check.py --cat ux --tag ux2        # 输出到 shots/ux-ux2/(同一个分类几个人分工时用)

产物在 shots/<分类>/:
  <配色>.jpg         这个配色下所有术语卡的拼图,一行两个术语
  <配色>/<术语>.png   单张术语卡原图(第一套配色另有 -1 / -2 两个后续帧)
控制台打印每个示例「动没动」的百分比:自动播放的示例必须有变化。
"""
import argparse
import io
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SETS = {'wall': ['festive', 'neon', 'clay'], 'paper': ['dance', 'ai', 'momo'], 'dark': ['bento', 'clay', 'sumi']}
FONT_CANDIDATES = [
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJKsc-Regular.otf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
]


def font(size):
    for p in FONT_CANDIDATES:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                continue
    return ImageFont.load_default()


def changed(a, b):
    """两帧之间有多少比例的像素变了(缩到 160 宽再比,忽略抗锯齿噪声)"""
    size = (330, 132)
    a = a.convert('RGB').resize(size, Image.BILINEAR)
    b = b.convert('RGB').resize(size, Image.BILINEAR)
    h = ImageChops.difference(a, b).convert('L').histogram()
    total = sum(h)
    return sum(h[20:]) / total * 100 if total else 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cat', required=True)
    ap.add_argument('--only', default='')
    ap.add_argument('--set', default='wall')
    ap.add_argument('--frames', type=int, default=3)
    ap.add_argument('--tag', default='')     # 输出目录后缀,几个人共用一个分类时区分
    a = ap.parse_args()
    pals = SETS.get(a.set, SETS['wall'])
    out = ROOT / 'shots' / (a.cat + ('-' + a.tag if a.tag else ''))
    out.mkdir(parents=True, exist_ok=True)
    url = (ROOT / 'tools/dev.html').as_uri() + f'?cat={a.cat}&set={a.set}&pal={pals[0]}'
    if a.only:
        url += '&only=' + a.only

    problems = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1240, 'height': 900}, device_scale_factor=1)
        page.on('console', lambda m: problems.append(f'[console.{m.type}] {m.text}')
                if m.type in ('error', 'warning') and 'ERR_FILE_NOT_FOUND' not in m.text else None)
        page.on('pageerror', lambda e: problems.append(f'[pageerror] {e}'))
        page.goto(url)
        page.wait_for_timeout(1500)
        problems += ['[结构] ' + e for e in page.evaluate('VC.validate()')]
        cards = page.query_selector_all('.vc-card')
        if not cards:
            problems.append('页面上一个术语都没有')
        report = []
        for pi, pal in enumerate(pals):
            page.evaluate(f"VC.setPalette('{pal}')")
            page.wait_for_timeout(600)
            (out / pal).mkdir(exist_ok=True)
            cells = []
            for card in page.query_selector_all('.vc-card'):
                card.scroll_into_view_if_needed()
                page.wait_for_timeout(200)
                shots = []
                for f in range(a.frames if pi == 0 else 1):
                    img = Image.open(io.BytesIO(card.screenshot())).convert('RGB')
                    if pi == 0:
                        img.save(out / pal / f"{card.get_attribute('data-id')}-{f}.png")
                    else:
                        img.save(out / pal / f"{card.get_attribute('data-id')}.png")
                    shots.append(img)
                    if f < a.frames - 1:
                        page.wait_for_timeout(1000)   # 隔 1 秒再截下一帧:示例停住 2 秒以内不算没动
                if pi == 0:
                    boxes = card.evaluate('''(el) => { const c = el.getBoundingClientRect(); return Array.from(el.querySelectorAll('.vc-demo')).map((d) => {
                        const r = d.getBoundingClientRect();
                        return { 'x': Math.round(r.left - c.left), 'y': Math.round(r.top - c.top), 'w': Math.round(r.width), 'h': Math.round(r.height),
                                 'label': d.querySelector('.vc-cap').textContent, 'size': d.dataset.size, 'how': d.dataset.how || '',
                                 'howEl': d.querySelector('.vc-how') ? 1 : 0 }; }); }''')
                    motions = []
                    for b in boxes:
                        crop = lambda im: im.crop((b['x'], b['y'], b['x'] + b['w'], b['y'] + b['h']))
                        motions.append(max((changed(crop(shots[0]), crop(s2)) for s2 in shots[1:]), default=0))
                    report.append((card.get_attribute('data-id'), motions, boxes))
                cells.append((card.get_attribute('data-id'), shots[0]))
            # 拼图:一行两个术语
            pad, label_h, per_row = 14, 26, 2
            cw = max(c[1].width for c in cells) + pad
            rows = [cells[i:i + per_row] for i in range(0, len(cells), per_row)]
            row_h = [max(c[1].height for c in r) + pad + label_h for r in rows]
            sheet = Image.new('RGB', (cw * per_row + pad, sum(row_h) + pad), '#8a8a8a')
            d = ImageDraw.Draw(sheet)
            fnt = font(15)
            y = pad
            for r, h in zip(rows, row_h):
                for i, (tid, img) in enumerate(r):
                    x = pad + i * cw
                    d.text((x + 4, y + 4), f'{tid}   {pal}', fill='#ffffff', font=fnt)
                    sheet.paste(img, (x, y + label_h))
                y += h
            sheet.save(out / f'{pal}.jpg', quality=88)
        browser.close()

    print(f'== {a.cat}: {len(report)} 个术语,{sum(len(r[2]) for r in report)} 个示例;配色 {", ".join(pals)}')
    print('   (每个示例三帧之间的变化比例;自动播放的示例低于 0.25% 会被标出来)')
    for tid, motions, info in report:
        cells = []
        for k, it in enumerate(info):
            flag = ''
            if not it['how'] and motions[k] < 0.25:
                flag = '!!'
            if it['how'] and it['how'] != 'scroll' and not it['howEl']:
                flag = '(缺幽灵光标)'
            cells.append(f"{it['label']}({it['size']}{',' + it['how'] if it['how'] else ''}) {motions[k]:.1f}%{flag}")
        print(f'  {tid:<18} ' + '   '.join(cells))
    for p in problems:
        print('  ' + p)
    print('拼图: ' + ', '.join(str(out / f'{pal}.jpg') for pal in pals))
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())

#!/usr/bin/env python3
"""给三版初稿截图,用来并排比较。
用法: python3 tools/shots.py [--cat motion] [--pal 配色 id] [--dirs 1,2,3] [--q 关键词]
输出到 review/:dir-N-<分类>-top.png(1440×900 首屏)、-full.jpg(整页缩到 720 宽)、-mobile.png(375×812 首屏)"""
import argparse
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument('--cat', default='visual')
ap.add_argument('--pal', default='')
ap.add_argument('--q', default='')
ap.add_argument('--dirs', default='1,2,3')
ap.add_argument('--tag', default='')
a = ap.parse_args()
out = ROOT / 'review'
out.mkdir(exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch()
    for n in a.dirs.split(','):
        page_file = ROOT / 'design-demos' / f'dir-{n}.html'
        if not page_file.exists():
            print('没有', page_file)
            continue
        params = [f'cat={a.cat}']
        if a.pal:
            params.append(f'pal={a.pal}')
        if a.q:
            params.append(f'q={a.q}')
        url = page_file.as_uri() + '#' + '&'.join(params)
        errs = []
        page = browser.new_page(viewport={'width': 1440, 'height': 900}, device_scale_factor=1)
        page.on('pageerror', lambda e: errs.append(str(e)[:160]))
        page.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' else None)
        page.goto(url)
        page.wait_for_timeout(2600)
        name = f'dir-{n}-{a.cat}{"-" + a.tag if a.tag else ""}'
        page.screenshot(path=str(out / f'{name}-top.png'))
        page.screenshot(path=str(out / f'{name}-full.png'), full_page=True)
        im = Image.open(out / f'{name}-full.png').convert('RGB')
        im.thumbnail((720, 20000))
        im.save(out / f'{name}-full.jpg', quality=82)
        (out / f'{name}-full.png').unlink()
        cards = page.evaluate("document.querySelectorAll('.vc-card').length")
        page.close()
        m = browser.new_page(viewport={'width': 375, 'height': 812}, device_scale_factor=2)
        m.goto(url)
        m.wait_for_timeout(2200)
        m.screenshot(path=str(out / f'{name}-mobile.png'))
        m.close()
        print(f'{name}: {cards} 张术语卡, 整页 {im.size[1]}px 高' + ('  报错: ' + ' | '.join(sorted(set(errs))[:3]) if errs else ''))
    browser.close()

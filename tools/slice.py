#!/usr/bin/env python3
"""把自检拼图竖着切成几段,方便逐段看原图(相邻两段有一小段重叠,不会正好把一张卡切没)。
用法: python3 tools/slice.py shots/motion/festive.jpg [--h 900] [--overlap 90]
输出到同目录:<名字>-1.jpg、-2.jpg …"""
import argparse
from pathlib import Path

from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('sheet')
ap.add_argument('--h', type=int, default=900)
ap.add_argument('--overlap', type=int, default=90)
a = ap.parse_args()
src = Path(a.sheet)
im = Image.open(src)
W, H = im.size
for f in src.parent.glob(f'{src.stem}-*.jpg'):
    f.unlink()
step = a.h - a.overlap
n = 0
y = 0
while y < H:
    n += 1
    part = im.crop((0, y, W, min(H, y + a.h)))
    out = src.with_name(f'{src.stem}-{n}.jpg')
    part.save(out, quality=90)
    print(out, part.size)
    y += step
    if y + a.overlap >= H:
        break

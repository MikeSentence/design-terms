#!/usr/bin/env python3
"""把外壳页面打包成单个 HTML:内联相对路径的 <link rel="stylesheet"> 与 <script src>,并去掉占位示例 _stub.js。
外链(例如 Google Fonts)原样保留,交付前再用 skill 的 offline.py 把字体嵌进来。

用法: python3 tools/build.py shells/dir-1/index.html design-demos/dir-1.html
"""
import re
import sys
from pathlib import Path


def build(src, dst):
    base = src.parent
    html = src.read_text(encoding='utf-8')

    def read(rel):
        p = (base / rel).resolve()
        return p.read_text(encoding='utf-8') if p.is_file() else None

    def css(m):
        body = read(m.group(1))
        return '<style>\n' + body + '\n</style>' if body is not None else m.group(0)

    def js(m):
        rel = m.group(1)
        if rel.endswith('_stub.js'):
            return '<!-- 正式稿不带占位示例 -->'
        body = read(rel)
        if body is None:
            return m.group(0)
        return '<script>\n' + body.replace('</script>', '<\\/script>') + '\n</script>'

    html = re.sub(r'<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>\s*', css, html)
    html = re.sub(r'<script[^>]*src="([^"]+)"[^>]*>\s*</script>\s*', js, html)
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(html, encoding='utf-8')
    print(f'{dst}  {dst.stat().st_size // 1024} KB')


if __name__ == '__main__':
    build(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve())

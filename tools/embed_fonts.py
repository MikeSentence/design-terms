#!/usr/bin/env python3
"""把页面用到的字体按实际字符子集化后内嵌进 HTML,让文件断网也能按原样显示。

- 中文:本机的 Noto Sans CJK SC / Noto Serif CJK SC(TTC 里的简中面),按页面里出现过的汉字子集化。
- 拉丁:Bricolage Grotesque、Schibsted Grotesk、JetBrains Mono(可变字体,从 Google Fonts 仓库下载),按拉丁字符子集化。
- 只嵌页面实际引用到的字体;@font-face 直接写 data URI,并删掉 Google Fonts 的 <link>。

用法: python3 tools/embed_fonts.py design-demos/dir-1.html dist/dir-1.html
"""
import base64
import hashlib
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / '.font-cache'
LATIN = {
    'Bricolage Grotesque': ('https://github.com/google/fonts/raw/main/ofl/bricolagegrotesque/BricolageGrotesque%5Bopsz%2Cwdth%2Cwght%5D.ttf', '200 800', '75% 100%'),
    'Schibsted Grotesk': ('https://github.com/google/fonts/raw/main/ofl/schibstedgrotesk/SchibstedGrotesk%5Bwght%5D.ttf', '400 900', None),
    'JetBrains Mono': ('https://github.com/google/fonts/raw/main/ofl/jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf', '100 800', None),
}
CJK = {
    'Noto Sans SC': {
        400: ('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 2),
        700: ('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', 2),
        900: ('/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc', 2),
    },
    'Noto Serif SC': {
        900: ('/usr/share/fonts/opentype/noto/NotoSerifCJK-Black.ttc', 2),
    },
}
UNICODE_LATIN = 'U+0020-007E,U+00A0-00FF,U+2010-2015,U+2018-201D,U+2026,U+2039-203A,U+20AC,U+2122'


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise SystemExit('命令失败:' + ' '.join(map(str, cmd)) + '\n' + r.stderr[-800:])
    return r


def latin_file(name, url):
    CACHE.mkdir(exist_ok=True)
    p = CACHE / (re.sub(r'[^A-Za-z0-9]+', '-', name) + '.ttf')
    if not p.exists() or p.stat().st_size < 10000:
        run(['curl', '-sL', '--fail', '-m', '120', '-o', str(p), url])
    return p


def subset(src, dst, text_file=None, font_number=None, unicodes=None):
    key = hashlib.sha1((str(src) + str(src.stat().st_mtime) + str(text_file and Path(text_file).read_text(encoding='utf-8')) +
                        str(font_number) + str(unicodes) + str(dst.name)).encode('utf-8')).hexdigest()[:16]
    cached = CACHE / (dst.stem + '-' + key + '.woff2')
    if cached.exists() and cached.stat().st_size > 500:
        return cached.read_bytes()
    cmd = ['pyftsubset', str(src), '--flavor=woff2', '--layout-features=*', '--output-file=' + str(cached)]
    if font_number is not None:
        cmd.append('--font-number=%d' % font_number)
    if text_file:
        cmd.append('--text-file=' + str(text_file))
    if unicodes:
        cmd.append('--unicodes=' + unicodes)
    run(cmd)
    return cached.read_bytes()


def main():
    src, dst = Path(sys.argv[1]), Path(sys.argv[2])
    CACHE.mkdir(exist_ok=True)
    html = src.read_text(encoding='utf-8')
    # 子里找字符时先挖掉 base64,不然会把整张图片的字符也算进去
    plain = re.sub(r'data:[^"\')]+', '', html)
    plain = re.sub(r'https?://[^\s"\'<>]+', '', plain)
    cjk_chars = sorted(set(c for c in plain if '　' <= c <= '鿿' or '＀' <= c <= '￯' or c in '·—…“”‘’《》〈〉【】'))
    used = set(re.findall(r'["\']([^"\']+)["\']', ' '.join(re.findall(r'font-family:[^;}]+', html)))) | set(LATIN)
    text_file = Path(tempfile.gettempdir()) / 'vc-cjk-subset.txt'
    text_file.write_text(''.join(cjk_chars), encoding='utf-8')

    css, total = [], 0
    for family, weights in CJK.items():
        if family not in html:
            continue
        for w, (path, num) in weights.items():
            data = subset(Path(path), Path(f'{family}-{w}.woff2'), text_file=text_file, font_number=num)
            total += len(data)
            css.append("@font-face{font-family:'%s';font-style:normal;font-weight:%d;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}" %
                       (family, w, base64.b64encode(data).decode()))
    for family, (url, weight, stretch) in LATIN.items():
        if family not in html:
            continue
        data = subset(latin_file(family, url), Path(f'{family}.woff2'), unicodes=UNICODE_LATIN)
        total += len(data)
        css.append("@font-face{font-family:'%s';font-style:normal;font-weight:%s;%ssrc:url(data:font/woff2;base64,%s) format('woff2')}" %
                   (family, weight, ("font-stretch:%s;" % stretch) if stretch else '', base64.b64encode(data).decode()))

    # 删掉 Google Fonts 的 preconnect 与样式表
    html = re.sub(r'<link[^>]*href="https://fonts\.(googleapis|gstatic)\.com[^"]*"[^>]*>\s*', '', html)
    html = html.replace('</head>', '<style id="vc-fonts">\n' + '\n'.join(css) + '\n</style>\n</head>', 1)
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(html, encoding='utf-8')
    print(f'{dst}  {dst.stat().st_size // 1024} KB(字体 {total // 1024} KB / {len(cjk_chars)} 个汉字)')


if __name__ == '__main__':
    main()

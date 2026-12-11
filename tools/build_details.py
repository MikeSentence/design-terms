#!/usr/bin/env python3
"""把 details/*.json 合并成 engine/details.js,并按 engine/terms.json 的顺序校验 85 个术语齐全。
用法: python3 tools/build_details.py
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
terms = json.loads((ROOT / 'engine/terms.json').read_text(encoding='utf-8'))['terms']
merged, src = {}, {}
for f in sorted((ROOT / 'details').glob('*.json')):
    if f.name.startswith('_'):
        continue
    data = json.loads(f.read_text(encoding='utf-8'))
    for k, v in data.items():
        if k in merged:
            print(f'重复的术语 {k}:{f.name} 与 {src[k]}')
        merged[k] = v
        src[k] = f.name

ids = [t['id'] for t in terms]
missing = [i for i in ids if i not in merged]
extra = [k for k in merged if k not in ids]
bad = []
for k, v in merged.items():
    if not (2 <= len(v.get('uses', [])) <= 3):
        bad.append(f'{k}:uses {len(v.get("uses", []))} 条')
    if not (2 <= len(v.get('cases', [])) <= 3):
        bad.append(f'{k}:cases {len(v.get("cases", []))} 条')
    for c in v.get('cases', []):
        if not str(c.get('url', '')).startswith('https://'):
            bad.append(f'{k}:案例没有 https 链接')
for x in missing:
    print('缺:', x)
for x in extra:
    print('多:', x)
for x in bad:
    print('格式:', x)
if missing or extra or bad:
    sys.exit(1)

out = ROOT / 'engine/details.js'
body = json.dumps({i: merged[i] for i in ids}, ensure_ascii=False, separators=(',', ':'))
out.write_text(
    '/*! 85 个术语的适用场景与实际案例。由 details/*.json 合并生成,内容按公开资料核对过;'
    '案例链接指向对应产品或官方文档。改内容请改 details/ 下的分文件,再运行 tools/build_details.py。 */\n'
    '(function () { (window.VC = window.VC || {}).details = ' + body + '; })();\n',
    encoding='utf-8')
print(f'engine/details.js  {out.stat().st_size // 1024} KB  {len(ids)} 个术语')

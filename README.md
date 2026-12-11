# 85 个 Vibe Coding 术语 · 动态图鉴

把 85 个 UI / 动效 / UX 术语做成看得见的网页:每个术语配 3 个会动的小示例,点开可以看适用场景与真实产品案例。写提示词时,点一下英文术语就能复制。

**在线版**:https://mikesentence.github.io/design-terms/

项目里有三个完整版本,内容相同,版式不同:

| 版本 | 文件 | 长什么样 |
|---|---|---|
| A 色块墙 | [`dist/dir-1.html`](dist/dir-1.html) | 通栏色块,术语名直接写在颜色上,换配色时连墙面一起换 |
| B 样张 | [`dist/dir-2.html`](dist/dir-2.html) | 纸色底,页头是一张海报,示例排成直角样张格 |
| C 暗房 | [`dist/dir-3.html`](dist/dir-3.html) | 深色底,左侧固定控制栏,右侧像一面亮着的屏幕墙 |

三个文件都是**单文件、零外部依赖**:字体按页面实际用到的字符子集内嵌,照片转成 data URI,断网双击也能按原样显示。

## 怎么看

- 直接下载仓库,双击 `dist/` 里的任意一个 HTML。
- 或者在仓库的 Settings → Pages 里把 Source 设为 **GitHub Actions**,推送到 `main` 后 `.github/workflows/pages.yml` 会把 `dist/` 发布成网站。

## 功能

- **85 个术语,255 个示例**:按 8 个分类分页(视觉风格、光影与纹理、动画、鼠标交互、滚动、字体排版、布局、UX 模式)。
- **搜索**:中文名、英文名、一句话描述都能搜;结果分页,`/` 聚焦搜索框,`Esc` 清空,`←` `→` 翻页。
- **六套配色**:每套配色同时改变页面底色、文字和所有示例;选择记在 localStorage 和地址栏里。
- **场景与案例**:点术语名或「场景与案例」,看这个术语适合用在哪里,以及大厂产品或官方设计文档里的真实做法,案例附链接。
- **自动演示**:需要鼠标的示例会有幽灵光标替用户操作,鼠标进入后交还给用户;需要滚动的示例自动来回滚动,滚轮可以接管。
- **复制提示词**:点英文术语,复制到剪贴板。

## 内容来源与准确性

- 术语清单由项目作者提供,分 8 类共 85 个。
- 案例由公开资料整理,每条附链接;链接指向对应产品或官方文档,最后核对时间 2026-12。产品界面会改版,若链接失效或描述过时,欢迎提 issue。
- 示例里的文字是贴题的界面用语,没有 Lorem ipsum,也没有编造的统计数据。

## 项目结构

```
engine/        引擎:瀑布流、配色、幽灵光标、详情弹窗、术语清单、内嵌图片
demos/         8 个分类的 255 个示例
shells/        三个版本的外壳(版式、导航、搜索、配色切换)
details/       适用场景与真实案例的分分类数据
tools/         打包、字体内嵌、示例自检、对比度普查、截图
dist/          可直接打开的成品(三个单文件)
```

## 本地构建

```bash
# 打包外壳成单文件(会去掉开发用的占位示例)
python3 tools/build.py shells/dir-1/index.html design-demos/dir-1.html
# 合并案例数据
python3 tools/build_details.py
# 字体按实际字符子集内嵌
python3 tools/embed_fonts.py design-demos/dir-1.html dist/dir-1.html
```

依赖:Python 3、`fonttools`(pyftsubset)、Playwright(只有截图和自检脚本用到)。

## 致谢与许可

- 示例照片:Michal Klajban《Lake Sylvester during the sunrise》、Basile Morin《Mountains, clouds, Mekong and dwellings from Mount Phou Si》,来自 Wikimedia Commons,CC BY-SA 4.0。
- 字体:Noto Sans SC / Noto Serif SC(Google, OFL)、Bricolage Grotesque、Schibsted Grotesk、JetBrains Mono(OFL),均按页面用字子集内嵌。
- 案例中的产品名、界面与链接归各自公司或作者所有,仅作说明用途。
- 本仓库未附开源许可证;如需复用代码或内容,请先联系作者。

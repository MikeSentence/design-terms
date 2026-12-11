# 外壳编写约定

三个方向各有一个外壳,放在 `shells/dir-N/`。外壳只管「页面的长相和控件」:版式、字体、导航、搜索、配色切换、分页。术语卡里面的示例由引擎渲染,外壳不要改示例的内容。

先读:`spec.md`(要做什么)、你那张方向卡(`shells/dir-N/card.md`,长什么样)、`engine/engine.css`(引擎给了哪些可以覆盖的类和变量)。

## 1. 文件

```
shells/dir-N/index.html   页面骨架:控件放在哪里。只外链样式和脚本,不写内联样式
shells/dir-N/shell.css    全部样式
shells/dir-N/shell.js     控件逻辑
```

`index.html` 里按这个顺序引入(相对路径,照抄,只改字体那几行):

```html
<link rel="stylesheet" href="../../engine/engine.css">
<link rel="stylesheet" href="shell.css">
<!-- 字体:Google Fonts 的 <link> 放这里,写法见第 5 节 -->
<script src="../../engine/palettes.js"></script>
<script src="../../engine/assets.js"></script>
<script src="../../engine/fonts.js"></script>
<script src="../../engine/engine.js"></script>
<script src="../../engine/term-list.js"></script>
<script src="../../demos/_reference.js"></script>
<script src="../../demos/visual.js"></script>
<script src="../../demos/light.js"></script>
<script src="../../demos/motion.js"></script>
<script src="../../demos/mouse.js"></script>
<script src="../../demos/scroll.js"></script>
<script src="../../demos/type.js"></script>
<script src="../../demos/layout.js"></script>
<script src="../../demos/ux.js"></script>
<script src="../../demos/ux2.js"></script>
<script src="../../demos/_stub.js"></script>
<script src="shell.js"></script>
```

开发时直接用浏览器打开 `shells/dir-N/index.html`。别的分类的示例此刻可能还没写完,`_stub.js` 会给它们补上会动的占位色块(标着「示例制作中」),这是正常的;你只需要保证用这些卡片排出来的版式成立。打包时占位会被自动去掉。

## 2. 引擎做了什么,你不用再做

- 渲染术语卡:序号、中文名、英文名(点击复制)、一句话、3 个示例。
- 瀑布流定位:每张卡片落到最矮的一列;窗口变化时重排。
- 给每个示例配颜色(切换配色时自动刷新)。
- 卡片入场:依次浮现。
- 示例的自动播放、幽灵光标、内滚动、离屏暂停。
- 复制英文术语到剪贴板。

## 3. 你要调用的接口

```js
VC.init({
  root: document.querySelector('#grid'),        // 放瀑布流的容器,必填
  palettes: VC.palettes.wall,                    // 这个方向用的配色组:wall / paper / dark
  palette: 'festive',                            // 默认配色 id
  colWidth: 330, minCols: 1, maxCols: 4,         // 列数:按容器宽度自动算,目标每列 330px
  gap: 10,                                       // 卡片之间的间距(px)
  pageSize: 12,                                  // 搜索结果每页几个
  header: (term, index) => '<header class="vc-head">…</header>',   // 可选:自定义术语头的结构
});

VC.go({ cat: 'visual' });                 // 去某一页。cat 是分类 id,或 'all'
VC.go({ q: '玻璃', page: 0 });             // 搜索(q 为空字符串时回到分类页)
VC.go({ cat: state.cat, page: 2 });        // 搜索结果翻页

VC.setPalette('neon');                    // 换配色
VC.on('state', (s) => { … });              // 每次翻页或搜索之后
VC.on('palette', (p) => { … });            // 每次换配色之后
VC.on('copy', ({ term, ok }) => { … });    // 用户点了英文术语

VC.cats          // 八个分类:[{ id, zh, en }]
VC.state         // 当前状态:{ cat, q, page, pageCount, total, terms, pal }
VC.all()         // 全部 85 个术语
```

自定义术语头时,必须带上英文术语的按钮,复制功能才会生效:

```html
<button class="vc-en" type="button" data-copy="Glassmorphism">Glassmorphism</button>
```

术语头里想让某一块也跟着配色换色(比如把术语头做成一个色块),给它加类名 `vc-tint`。引擎会把配色里的下一个色块刷到它身上,它内部就能用 `--bg`、`--fg`、`--b2` 这些变量。

## 4. 引擎给的结构和样式钩子

每张卡片现在是这样(结构由引擎决定,样式由你决定):

```html
<article class="vc-card" data-id="glass" data-cat="visual" data-no="02" data-live style="--i: 1; --x: 360px; --y: 0px">
  <header class="vc-head">
    <span class="vc-no">02</span>
    <div class="vc-names"><h3 class="vc-zh">玻璃拟态</h3><button class="vc-en" …>Glassmorphism</button></div>
    <p class="vc-desc">磨砂玻璃</p>
  </header>
  <div class="vc-demos">
    <div class="vc-demo" data-size="t" data-how="move" data-real style="--bg: …; --fg: …; --b2: …; --f2: …">
      <div class="vc-stage x d-glass-0"> …示例自己的内容… </div>
      <span class="vc-cap">个人卡片</span>       <!-- 示例名 -->
      <span class="vc-how">移动鼠标</span>       <!-- 操作提示,只有需要操作的示例才有 -->
      <div class="vc-ghost">…</div>              <!-- 幽灵光标 -->
    </div>
  </div>
</article>
```

- `.vc-card` 的位置由引擎用 `--x`、`--y` 控制,不要改它的 `position`、`translate`、`width`。
- `.vc-demos` 是一个 6 列的网格:`.vc-demo[data-size="w"]` 占 6 列,`h` 占 3 列,`q` 占 2 列,`t` 还多占一行。
- 可以改的变量(设在 `:root` 或 `body` 上):`--vc-u`(一行示例的高度,默认 132px)、`--vc-gap`(示例之间的缝,默认 8px)、`--vc-rad`(示例的圆角,默认 14px)。
- `--paper`、`--ink`、`--mut`、`--acc` 是当前配色的纸色、墨色、次要文字色、强调色,外壳的文字和控件都用它们,换配色时才会跟着变。
- 示例名 `.vc-cap` 默认叠在色块左下角;要放到色块外面(比如色块正下方),把它改成普通流式元素即可。
- 操作提示 `.vc-how` 默认一直显示;不要把它藏起来,用户靠它知道这个示例可以操作。
- `.vc-demo[data-real]` 表示真实鼠标正在这个瓦片里。

## 5. 必须做出来的功能

1. **分类分页**。八个分类各是一页。页签上写分类名和术语数,当前页一眼能看出来;有上一页、下一页;键盘 `←` `→` 翻页;页面上写明「第 N 页,共 8 页」。
2. **搜索**。输入即出结果(引擎已经做了匹配:中文名、英文名、一句话,不区分大小写)。显示「找到 N 个术语」;结果每页 12 个,可以翻页;没有结果时显示一句人话和一个「清除搜索」的入口;`Esc` 清空,`/` 聚焦到搜索框。
3. **配色切换**。六套配色都能选,每套显示名字,当前项高亮;切换后页面底色、文字和所有示例一起变;用 `localStorage` 记住上次的选择。
4. **复制提示**。用户点了英文术语之后,给一个 1.5 秒左右消失的轻提示(例如「已复制 Glassmorphism」)。
5. **地址栏记住状态**。把分类、搜索词、配色写进 `location.hash`,刷新后恢复。
6. **页脚署名**。放上两张照片的来源:`图片:Michal Klajban、Basile Morin / Wikimedia Commons,CC BY-SA 4.0`。

## 6. 样式上的规矩

- 外壳的样式选择器要带上自己的前缀类(例如 `.wall-header h1`),不要写 `* { … }`、`h3 { … }`、`button { … }` 这种会一路选进示例内部的规则。示例内部要保持干净。
- 示例内部统一用无衬线字体(给 `.vc-demo` 设 `font-family`);外壳自己的文字按方向卡来。
- 字体栈的顺序是「拉丁字体在前、中文字体在后」:`"Bricolage Grotesque", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif`。中文字体只引需要的字重(通常 400、700、900)。
- 不要给 `.vc-demo` 或它的子孙元素设 `transition: all`、`animation`,那会和示例自己的动画打架。
- 可读性底线:正文 ≥14px,标签 ≥12px,可点元素 ≥44×44px,正文对比度 ≥4.5:1。13px 的术语描述、12px 的示例名是允许的下限,不要再小。
- 响应式:1440×900 和 375×812 两个宽度都要成立。手机上控制区收到顶部,页签可以横向滚动,瀑布流变成一列。
- 去掉这些顺手的装饰:每个标题上面一行全大写的小标签;用中点连起来的「A · B · C」;按钮后面的箭头「→」;emoji;只给标题里一个词换色。术语的序号(01–85)是真正的序列,可以用。
- 入场动画只做一次由引擎负责的卡片依次浮现,不要再给每个区块加淡入。
- 颜色只用 `--paper`、`--ink`、`--mut`、`--acc` 和它们的 `color-mix`,不要写死色值——页面要能在六套配色下都成立。

## 7. 自检(必须做)

```bash
cd /home/cambricon/code/vibe_coding_terms
python3 tools/build.py shells/dir-N/index.html design-demos/dir-N.html      # 打包成单个文件
python3 /home/cambricon/.claude/skills/huashu-design/scripts/verify.py design-demos/dir-N.html --viewports 1440x900,375x812
python3 /home/cambricon/.claude/skills/huashu-design/scripts/design_lint.py check design-demos/dir-N.html
```

1. 控制台不能有报错;`verify.py` 会给两个宽度各截一张图,打开看。
2. 交互逐个点一遍(用 Playwright 脚本点):点每个分类页签、输入一个搜索词(例如「玻璃」「scroll」)、清空搜索、切换六套配色、按键盘 `←` `→`,每一步都截图看结果对不对。
3. **打磨一轮**:`python3 /home/cambricon/.claude/skills/huashu-design/scripts/polish.py shot design-demos/dir-N.html --mobile`,它会按屏幕高度逐屏截图。逐张打开原图,带着这些问题看:首屏三秒内能看出这是什么吗?这个方向卡里写的主角(色块墙 / 样张 / 暗房里的屏幕)到位了吗?层级对吗——最先跳出来的是不是示例本身?对齐、间距、断行、溢出有没有毛病?手机上像不像被设计过?然后挑**最伤的三处**改掉,重新打包、重新截图,确认改好了。
4. 把这一轮看到的和改掉的写进 `shells/dir-N/polish-notes.md`(三处问题、分别怎么改的)。

`design_lint.py check` 报红灯必须修;黄灯是上一节说的那些顺手装饰,删掉对应的结构。

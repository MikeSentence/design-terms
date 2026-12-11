# 事实核对:来源、参照、素材

## 术语清单
- 用户提供《85 个值得了解的 Vibe Coding 术语》,分 8 类共 85 个术语:视觉风格 10、光影与纹理 10、动画 12、鼠标交互 10、滚动 10、字体排版 10、布局 10、UX 模式 13。
- 第一次发来的清单在「布局 / 抽屉」处截断(只有 71 个);用户随后补全了「抽屉」的一句话描述、「灯箱」和整个「UX 模式」分类。清单以用户两次发来的文字为准,一字未改。
- 清单的原始出处没有找到:搜索到的相近材料有宝玉 2025-04-25 发布的「85 个 Vibe Coding 提示词」(搜索结果给出的地址是 baoyu.io/blog/85-vibe-coding-prompts,抓取时返回 404,内容未能核对),以及 YouTube 频道 Design with Arash 的视频「The magic of 85 design terms」。这两份材料与用户清单的分类方式是否一致,未能确认,所以页面不标注出处。
- 每个术语的英文名是按行业通用的叫法补的(例如「顿帧」Smear Frame、「土狼时间」Coyote Time),用来做提示词关键词;如与原清单不同,以用户为准。

## 设计参照
- easings.net、happyhues.co:已截图,见 refs/board-1.jpg、refs/board-2.jpg。
- 田中一光几何平面构成:skill 风格库的条目与样张 assets/style-specimens/east/09-tanaka-geometric-poster.jpg,已看样张。
- Deborah Sussman(1931–2014):Wikipedia 词条核对——美国设计师,环境平面设计的先驱;通过 Sussman/Prejza & Co. 完成1984 年洛杉矶奥运会的视觉识别,建筑师 Jon Jerde 称其风格为「Festive Federalism」;词条称她「known for her bold and colorful work that includes an integration of typography in the environmental landscape」。词条没有使用「supergraphics」一词,方向卡里不这样称呼她。

## 图片(开放许可,页面页脚保留署名)
- lake:Michal Klajban,《Lake Sylvester during the sunrise, Kahurangi, New Zealand》,Wikimedia Commons,CC BY-SA 4.0。
- town:Basile Morin,《Mountains, clouds, Mekong and dwellings from Mount Phou Si at sunrise in Luang Prabang, Laos》,Wikimedia Commons,CC BY-SA 4.0。
- 两张都压缩到 560px 宽、以 data URI 内嵌(engine/assets.js),只给需要一张真图的示例用。

## 字体
- 可变字体子集:Archivo(wdth、wght 两个可变轴),SIL Open Font License,只取「可变字体动画」示例用到的字形(engine/fonts.js)。
- 各方向用的网页字体(列在各自的方向卡里)都是 SIL Open Font License,交付前用 offline.py 按页面用到的字子集内嵌。

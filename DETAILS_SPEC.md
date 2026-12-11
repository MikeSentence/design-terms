# 术语详情内容约定(适用场景 + 实际案例)

每个术语补两样东西:它适合用在哪里、现实里谁真的这么做过。写进 `details/<分类>.json`,由页面在点击术语时展开。

## 数据格式

```json
{
  "bento": {
    "uses": ["产品官网的功能总览", "仪表盘首页", "移动端小组件墙"],
    "cases": [
      { "name": "Apple 官网 iPhone 产品页", "what": "用大小不一的圆角卡片并列功能与参数", "url": "https://www.apple.com/iphone/" },
      { "name": "Apple Human Interface Guidelines", "what": "小组件与多尺寸卡片的设计规范", "url": "https://developer.apple.com/design/human-interface-guidelines/" }
    ]
  }
}
```

- 键名用 `engine/terms.json` 里的术语 id,一个都不多、一个都不少。
- `uses`:2–3 条,每条 8–22 个汉字,写具体的界面或产品,不写「提升体验」这类空话。
- `cases`:2–3 条。每条三样:
  - `name`:公司 + 产品 / 站点 / 设计系统,例如「Spotify Wrapped」「Material Design 3」「Linear 官网」。
  - `what`:这家具体做了什么、为什么算这个术语,12–32 个汉字。必须具体到能核对,不写「视觉效果好」。
  - `url`:能打开、指向那个产品或官方文档的 https 地址。
- 至少有一条是大厂产品或知名产品;另一条可以是官方设计规范、开源组件库、浏览器规范(MDN、web.dev、Apple HIG、Material 3、Fluent 2、Carbon、Polaris、Framer Motion 文档等)。

## 真实性

只写你**核实过**的例子:

1. 用 WebSearch 找到可信来源(官方产品页、官方设计文档、知名媒体或设计系统文档)。
2. 用 WebFetch 或 `curl -sI` 打开那条 `url`,确认能访问(2xx / 3xx);打不开就换一条。
3. 不确定某产品是否真的用了这个效果,就不要写它。宁可写设计规范或组件库,也不要猜。
4. 不要编造统计数字、评价、发布时间。
5. 同一个产品可以出现在多个术语里,但 `what` 必须对应各自的效果。

## 文风

- 中文,技术名词保留原文(如 backdrop-filter、scroll-snap)。
- 短句,不用营销腔,不用「赋能」「打造」「极致」这类词。
- 每条 `what` 都是可核对的事实,不是形容。

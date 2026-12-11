/*! 滚动类示例。写法见 DEMO_CONTRACT.md;视差滚动 parallax 在 _reference.js 里。
 *  大多数示例是同一个骨架:一个只放空白占位的滚动容器(引擎自动来回滚),画面铺在它下面,按滚动进度移动。
 *  例外是滚动吸附 scroll-snap 和粘性滚动 sticky-scroll:它们演示的就是浏览器自己的滚动行为,真实的内容直接放在滚动容器里。 */
(function () {
  const VC = (window.VC = window.VC || {});

  /* ---------- 小工具 ---------- */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* 滚动容器:里面只有一个撑高度的空白占位。--len 写在 .x 上;横向的写 --len-x,用 SCROLL_X_CSS */
  const SCROLL = '<div class="scroll" data-scroll><div class="space"></div></div>';
  const SCROLL_CSS = '.x .scroll{position:absolute;inset:0;z-index:2;overflow:auto}.x .space{height:var(--len,240%)}';
  const SCROLL_X_CSS = '.x .scroll{position:absolute;inset:0;z-index:2;overflow:auto;display:flex}.x .space{flex:none;width:var(--len-x,300%)}';

  /* 每帧读一次滚动位置,交给 fn(pos, max, p)。横向容器传 true */
  function onScroll(api, scroller, fn, horizontal) {
    let wheel = null;
    if (!horizontal) {
      /* 滚轮兜底:引擎只替横向容器滚,竖向容器它只是拦下默认滚动。这里记下滚轮事件,
         下一帧容器要是没动,就按滚轮的量替它滚;容器自己动了(引擎以后修好了)就不会再滚一遍 */
      api.on(scroller, 'wheel', (e) => { wheel = wheel ? { from: wheel.from, dy: wheel.dy + e.deltaY } : { from: scroller.scrollTop, dy: e.deltaY }; }, { passive: true });
    }
    api.tick(() => {
      if (wheel) {
        const w = wheel;
        wheel = null;
        if (scroller.scrollTop === w.from) scroller.scrollTop = w.from + w.dy;
      }
      const max = Math.max(0, horizontal ? scroller.scrollWidth - scroller.clientWidth : scroller.scrollHeight - scroller.clientHeight);
      const pos = horizontal ? scroller.scrollLeft : scroller.scrollTop;
      fn(pos, max, max > 0 ? pos / max : 0);
    });
  }

  /* ---------- 滚动吸附专用 ---------- */
  /* 引擎的自动滚动是每帧把滚动位置写成余弦曲线上的值。对吸附容器,浏览器会立刻把它吸到最近的一张卡片(成了硬切),
     而且每写一次都会打断 scrollTo 的平滑滚动。所以滚动吸附的三个示例里,data-scroll 放在一个自己不滚的外框上:
     引擎看它不能滚,就不接管;真正的吸附容器是外框里的 .snap,自动演示和滚轮交给下面两个函数 */
  const SNAP = '<div class="scroll" data-scroll><div class="snap">';
  const SNAP_CSS = '.x .scroll{position:absolute;inset:0;z-index:2}.x .snap{position:absolute;inset:0;overflow:auto;scrollbar-width:none}' +
    '.x .snap::-webkit-scrollbar{display:none}' +
    '.x .note{position:absolute;left:12px;top:11px;z-index:3;font-size:12px;font-weight:700;line-height:1.3;white-space:nowrap;opacity:.62}';   /* 左上角写明这条属性 */

  /* 离当前滚动位置最近的落点是第几个 */
  function snapNear(list, cur) {
    let k = 0;
    list.forEach((p, i) => { if (Math.abs(p - cur) < Math.abs(list[k] - cur)) k = i; });
    return k;
  }

  /* 自动演示:每隔大约 1.6 秒平滑地滚到下一个落点,最后一个之后回到第一个。指针在瓦片里时暂停,离开后从当前位置接着来。
     spots() 返回各个落点的滚动位置;horizontal 为 true 时滚的是横向;wait 是第一次滚动之前先停多久,every 是之后每隔多久滚一次。
     三个示例的起步时间和间隔各不相同,不会一起动 */
  function snapAuto(api, sc, spots, horizontal, wait, every) {
    let due = wait;
    api.tick((t) => {
      if (VC.reduced) return;
      if (api.pointer.in) { due = t + every; return; }
      if (t < due) return;
      due = t + every;
      const list = spots(), k = snapNear(list, horizontal ? sc.scrollLeft : sc.scrollTop);
      const to = list[(k + 1) % list.length];
      sc.scrollTo(horizontal ? { left: to, behavior: 'smooth' } : { top: to, behavior: 'smooth' });
    });
  }

  /* 滚轮:鼠标滚轮滚一下走一格,最后由 scroll-snap 对齐。一格大约是 100px,交给容器自己逐像素滚,在整屏卡片之间会停在半路。
     触控板的事件又小又密,不拦:竖向的两个示例交给浏览器自己滚、自己吸附;横向的故事卡浏览器不会把竖向滑动转成横向,
     所以攒够 30px 算一格,450ms 内只走一格(横向滑动还是交给浏览器)。滚到头就不拦,让页面继续滚 */
  function snapWheel(api, sc, spots, horizontal) {
    let acc = 0, last = 0, lock = 0, swipe = false;
    api.on(api.root, 'wheel', (e) => {
      const now = performance.now(), ax = Math.abs(e.deltaX), ay = Math.abs(e.deltaY);
      if (now - last > 240) { acc = 0; swipe = false; }   /* 停了 240ms 以上,算新的一次手势 */
      last = now;
      if (ax > ay) swipe = horizontal;
      if (swipe || (!horizontal && Math.max(ax, ay) < 60)) return;
      const d = ay >= ax ? e.deltaY : e.deltaX, notch = Math.max(ax, ay) >= 60;   /* notch:鼠标滚轮的一整格 */
      const list = spots(), j = snapNear(list, horizontal ? sc.scrollLeft : sc.scrollTop) + (d > 0 ? 1 : -1);
      if (j < 0 || j >= list.length) return;
      e.preventDefault();
      if (!notch) acc += d;
      if (now < lock || (!notch && Math.abs(acc) < 30)) return;
      acc = 0;
      lock = now + (notch ? 90 : 450);
      sc.scrollTo(horizontal ? { left: list[j], behavior: 'smooth' } : { top: list[j], behavior: 'smooth' });
    }, { passive: false });
  }

  /* 左下角的小标签、右上角的「滚动」提示下面不能压着照片或纸面:用底色在两个角上各做一层渐隐(盖住标签那 60px,再向旁边渐隐) */
  const VEIL_B = '<i class="veil b"></i>', VEIL_T = '<i class="veil t"></i>';
  const VEIL_CSS = '.x .veil{position:absolute;z-index:1;pointer-events:none}' +
    '.x .veil.b{left:0;bottom:0;width:126px;height:46px;background:linear-gradient(to top,var(--bg) 40%,transparent);-webkit-mask-image:linear-gradient(to right,#000 62px,transparent);mask-image:linear-gradient(to right,#000 62px,transparent)}' +
    '.x .veil.t{right:0;top:0;width:76px;height:46px;background:linear-gradient(to bottom,var(--bg) 40%,transparent);-webkit-mask-image:linear-gradient(to left,#000 54px,transparent);mask-image:linear-gradient(to left,#000 54px,transparent)}';

  /* 左上角的小标注(关键参数):纸色小块,放在哪块底色上都读得清 */
  const NOTE_CSS = '.x .note{position:absolute;left:12px;top:10px;z-index:3;padding:3px 8px;border-radius:6px;font-size:12px;font-weight:700;line-height:1.5;white-space:nowrap;color:var(--ink);background:var(--paper)}';
  const note = (text) => '<span class="note">' + text + '</span>';

  /* 铺满瓦片的 canvas:尺寸跟随瓦片,每帧清屏后调 draw(ctx, t, dt, W, H) */
  function canvas(api, draw) {
    const c = api.q('canvas'), ctx = c.getContext('2d');
    let W = 0, H = 0;
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = api.root.clientWidth;
      H = api.root.clientHeight;
      c.width = Math.max(1, Math.round(W * dpr));
      c.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    api.onResize(fit);
    fit();
    api.tick((t, dt) => { ctx.clearRect(0, 0, W, H); draw(ctx, t, Math.min(dt, 0.05), W, H); });
    return ctx;
  }

  /* 无限加载:视口底边离内容末尾不到 40px 时,加载指示出现;过半秒调用 make(),它把新行放进列表并返回这些新行。
     补行不改变占位的高度,所以可滚动的距离不变,画面不会跳;占位的高度按初始内容来定,第一次触发之后还能再往下滚两格多,
     所以一趟往下滚会触发好几次。
     滚回最顶上时清掉补上去的行,下一趟往下滚重新加载一遍。 */
  const LOAD_CSS = '.x .load{display:flex;align-items:center;justify-content:center;gap:7px;height:30px;margin-bottom:6px;border-radius:99px;font-size:12px;line-height:1.3;opacity:0;transition:opacity .25s ease}' +
    '.x .load.busy{opacity:1}' +
    '.x .load i{flex:none;width:12px;height:12px;border-radius:50%;border:2px solid color-mix(in srgb,var(--fg) 28%,transparent);border-top-color:var(--fg);animation:infinite-scroll-spin .8s linear infinite}';
  const LOAD_SPIN_CSS = '@keyframes infinite-scroll-spin{to{rotate:360deg}}';   /* 动画名是全局的,整个术语只定义一次 */
  function endless(api, cfg) {
    const feed = api.q('.feed'), loader = api.q('.load'), space = api.q('.space'), scroller = api.q('[data-scroll]');
    const added = [];
    let end = 0, busy = false, prev = 0, loads = 0;
    const measure = () => { end = loader.offsetTop + loader.offsetHeight + feed.offsetTop; };   /* 内容末尾在瓦片里的位置 */
    const fit = () => {
      measure();
      const h = api.root.clientHeight;
      space.style.height = (end - 40 + h * 2.2) + 'px';
    };
    const load = () => {
      busy = true;
      loader.classList.add('busy');
      api.after(560, () => {
        loads++;
        cfg.make().forEach((el) => { added.push(el); });   /* make() 自己把新行放进列表里,这里只记下来,回到顶上时好清掉 */
        loader.classList.remove('busy');
        busy = false;
        measure();
      });
    };
    api.onResize(fit);
    fit();
    onScroll(api, scroller, (st) => {
      feed.style.setProperty('--y', (-st).toFixed(1) + 'px');
      if (st < 0.5 && prev >= 0.5 && added.length) {
        added.splice(0).forEach((el) => { el.remove(); });
        loads = 0;
        if (cfg.reset) cfg.reset();
        fit();
      }
      prev = st;
      /* 视口底边离内容末尾不到 40px:快到底了。补一批之后如果还是离得很近,下一帧会接着补,内容始终盖得住视口 */
      if (!busy && loads < cfg.max && st + api.root.clientHeight >= end - 40) load();
    });
  }

  VC.register('scroll', [
    {
      id: 'scroll-reveal', zh: '滚动显现', en: 'Scroll Reveal', desc: '滚动触发的入场效果',
      demos: [
        {
          /* 每张卡片的顶边越过视口 84% 高度这条线时加 .in,退回去时撤掉,所以来回滚都看得到入场 */
          label: '卡片', size: 't', how: 'scroll',
          css: `.x{--len:205%}
${SCROLL_CSS}
.x .feed{position:absolute;top:10px;left:7%;right:7%;will-change:transform;transform:translateY(var(--y,0px))}
.x .card{display:flex;align-items:center;gap:12px;height:50px;margin-bottom:9px;padding:0 12px;border-radius:12px;background:color-mix(in srgb,var(--fg) 13%,var(--bg));opacity:0;transform:translateY(28px) scale(.96);transition:opacity .55s ease,transform .7s cubic-bezier(.2,.8,.2,1)}
.x .card.in{opacity:1;transform:none}
.x .card b{position:relative;flex:none;width:28px;height:28px;border-radius:9px;background:var(--fg)}
.x .card b::after{content:"";position:absolute;left:50%;top:50%;translate:-50% -50%;width:12px;height:12px;background:var(--bg);border-radius:50%}
.x .card:nth-child(4n+2) b::after{border-radius:2px}
.x .card:nth-child(4n+3) b::after{width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:10px solid var(--bg)}
.x .card:nth-child(4n) b::after{width:12px;height:3px;box-shadow:0 5px 0 var(--bg)}
.x .card strong{display:block;font-size:13px;line-height:1.3}
.x .card small{display:block;font-size:12px;line-height:1.3;opacity:.66}`,
          html: '<div class="feed"></div>' + SCROLL,
          js(root, api) {
            const items = [['淡入', '透明度从 0 到 1'], ['上滑', '从下方 24px 处升起'], ['放大', '由九成大小缩放到原尺寸'], ['模糊到清晰', '先虚后实'], ['逐字打出', '文字一个一个出现'], ['翻转', '绕横轴转进来'], ['揭开', '遮罩向上移开'], ['滑入', '从侧边进入'], ['回弹', '落定时轻轻弹一下']];
            const feed = api.q('.feed');
            feed.innerHTML = items.map((it) => '<div class="card"><b></b><div><strong>' + it[0] + '</strong><small>' + it[1] + '</small></div></div>').join('');
            const cards = api.qa('.card');
            onScroll(api, api.q('.scroll'), (st) => {
              feed.style.setProperty('--y', (-st).toFixed(1) + 'px');
              const line = root.clientHeight * 0.84;
              cards.forEach((el) => { el.classList.toggle('in', el.offsetTop + 10 - st < line); });
            });
          },
        },
        {
          /* 每一行字装在一个裁掉溢出的行框里,进入视口后从行框下沿升上来 */
          label: '逐行文字', size: 'h', how: 'scroll',
          css: `.x{--len:185%}
${SCROLL_CSS}
.x .lines{position:absolute;left:9%;top:2px;width:84%;will-change:transform;transform:translateY(var(--y,0px));-webkit-mask-image:linear-gradient(to bottom,#000 62%,transparent 84%);mask-image:linear-gradient(to bottom,#000 62%,transparent 84%)}
.x .ln{height:27px;margin-bottom:5px;overflow:hidden}
.x .ln span{display:block;font-size:15px;font-weight:800;line-height:27px;transform:translateY(105%);transition:transform .65s cubic-bezier(.2,.8,.2,1)}
.x .ln.in span{transform:none}`,
          html: '<div class="lines"></div>' + SCROLL,
          js(root, api) {
            const lines = api.q('.lines');
            lines.innerHTML = ['别把内容', '一次全倒出来', '留一点悬念', '给滚动', '让读到的人', '亲手揭晓'].map((s) => '<div class="ln"><span>' + s + '</span></div>').join('');
            const els = api.qa('.ln');
            onScroll(api, api.q('.scroll'), (st) => {
              lines.style.setProperty('--y', (-st).toFixed(1) + 'px');
              const line = root.clientHeight * 0.8;
              els.forEach((el) => { el.classList.toggle('in', el.offsetTop + 2 - st < line); });
            });
          },
        },
        {
          /* 照片上盖一块前景色的幕布,进入视口后幕布向上收起,照片同时从放大缩回原尺寸 */
          label: '图片揭开', size: 'h', how: 'scroll',
          css: `.x{--len:212%}
${SCROLL_CSS}${VEIL_CSS}
.x .shots{position:absolute;left:8%;right:8%;top:36px;will-change:transform;transform:translateY(var(--y,0px))}
.x .row{display:flex;gap:8px;height:66px;margin-bottom:12px}
.x .shot{position:relative;flex:none;width:50%;border-radius:10px;overflow:hidden}
.x .shot img{display:block;width:100%;height:100%;object-fit:cover;transform:scale(1.35);transition:transform 1s cubic-bezier(.2,.8,.2,1)}
.x .shot i{position:absolute;inset:0;background:var(--fg);transform-origin:50% 0;transition:transform .8s cubic-bezier(.7,0,.2,1)}
.x .cap{flex:1;padding-top:5px;opacity:0;transform:translateY(10px);transition:opacity .5s ease .1s,transform .6s cubic-bezier(.2,.8,.2,1) .1s}
.x .cap strong{display:block;font-size:12px;line-height:1.5}
.x .cap small{display:block;font-size:12px;line-height:1.5;opacity:.66}
.x .row.in .shot img{transform:none}
.x .row.in .shot i{transform:scaleY(0)}
.x .row.in .cap{opacity:1;transform:none}`,
          html() {
            return '<div class="shots">' + [['lake', '湖边的日出', '天亮前'], ['town', '山顶的小镇', '清晨'], ['lake', '远山与湖面', '雾散开']].map((it) =>
              '<div class="row"><div class="shot"><img src="' + VC.img(it[0]) + '" alt=""><i></i></div><div class="cap"><strong>' + it[1] + '</strong><small>' + it[2] + '</small></div></div>').join('') +
              '</div>' + VEIL_B + SCROLL;
          },
          js(root, api) {
            const shots = api.q('.shots'), rows = api.qa('.row');
            onScroll(api, api.q('.scroll'), (st) => {
              shots.style.setProperty('--y', (-st).toFixed(1) + 'px');
              const line = root.clientHeight * 0.8;
              rows.forEach((el) => { el.classList.toggle('in', el.offsetTop + 36 - st < line); });
            });
          },
        },
      ],
    },
    {
      id: 'scroll-snap', zh: '滚动吸附', en: 'Scroll Snap', desc: '自动对齐',
      demos: [
        {
          /* 竖向整屏对齐:三张和容器一样高的卡片就在滚动容器里。scroll-snap-type: y mandatory 让容器只能停在卡片的上沿,
             scroll-snap-stop: always 让一次手势最多翻过一页 */
          label: '整屏卡片', size: 'w', how: 'scroll',
          css: `${SNAP_CSS}
.x .snap{scroll-snap-type:y mandatory}
.x .pg{position:relative;display:grid;grid-template-columns:auto 1fr;align-items:baseline;align-content:start;column-gap:9px;height:100%;padding:42px 0 0 16px;scroll-snap-align:start;scroll-snap-stop:always}
.x .pg b{font-size:clamp(22px,8cqw,32px);font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
.x .pg b small{margin-left:5px;font-size:12px;font-weight:700;opacity:.45}
.x .pg h4{font-size:clamp(16px,5.4cqw,21px);font-weight:900;line-height:1.15}
.x .pg p{grid-column:1 / -1;margin-top:7px;font-size:12px;line-height:1.4;opacity:.72;white-space:nowrap}
.x .art{--pb:var(--b2);--pf:var(--f2);position:absolute;top:40px;right:0;bottom:0;width:min(46%,260px);overflow:hidden;border-radius:18px 0 0 0;background:var(--pb)}
.x .pg:nth-child(2) .art{--pb:var(--fg);--pf:var(--bg)}
.x .pg:nth-child(3) .art{--pb:var(--paper);--pf:var(--ink)}
.x .art i,.x .r::before,.x .r::after{background:color-mix(in srgb,var(--pf) 34%,var(--pb))}
.x .g{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:6px;padding:14px 14px 0}
.x .g i{border-radius:9px}
.x .g i:first-child{grid-row:span 2;background:color-mix(in srgb,var(--pf) 64%,var(--pb))}
.x .l{display:grid;align-content:center;justify-items:start;gap:8px;padding:0 18px}
.x .l i{height:16px;border-radius:7px}
.x .l i:nth-child(1){width:50%;margin-left:24%;background:color-mix(in srgb,var(--pf) 64%,var(--pb))}
.x .l i:nth-child(2){width:78%}
.x .l i:nth-child(3){width:60%;margin-left:12%}
.x .r{display:grid;grid-template-columns:40% 1fr;grid-template-rows:1fr 1fr;gap:8px;padding:14px 14px 0}
.x .r i{grid-area:1 / 1 / span 2;border-radius:9px;background:var(--acc)}
.x .r::before,.x .r::after{content:"";grid-column:2;align-self:center;height:10px;border-radius:5px}
.x .r::before{grid-row:1;width:88%}
.x .r::after{grid-row:2;width:58%}`,
          html: note('y mandatory') + SNAP + [['发现', '收集让你心动的界面', 'g', 3], ['拆解', '看清它为什么好看', 'l', 3], ['复用', '换上你自己的内容', 'r', 1]].map((c, i) =>
            '<section class="pg"><b>0' + (i + 1) + '<small>/ 03</small></b><h4>' + c[0] + '</h4><p>' + c[1] + '</p><div class="art ' + c[2] + '">' + '<i></i>'.repeat(c[3]) + '</div></section>').join('') +
            '</div></div>',
          js(root, api) {
            const sc = api.q('.snap'), pages = api.qa('.pg');
            const spots = () => pages.map((el) => el.offsetTop);
            snapAuto(api, sc, spots, false, 1.8, 1.54);
            snapWheel(api, sc, spots, false);
          },
        },
        {
          /* 横向吸附的故事卡:滚轮竖着滚,这里换成横向。scroll-snap-type: x mandatory 加上卡片的 scroll-snap-align: start,
             每张卡的左沿停在 scroll-padding 留出的位置上;最后一张对齐右沿,滚到头时右边就不会空出一块 */
          label: '故事卡', size: 'h', how: 'scroll',
          css: `${SNAP_CSS}
.x .snap{display:flex;align-items:center;gap:4cqw;padding:0 5cqw;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scroll-padding:0 5cqw}
.x .sc{flex:none;width:min(62cqw,148px);height:min(70px,54%);scroll-snap-align:start;scroll-snap-stop:always;border-radius:12px;overflow:hidden;background:color-mix(in srgb,var(--fg) 10%,var(--bg))}
.x .sc img{display:block;width:100%;height:30px;object-fit:cover}
.x .sc div{padding:4px 9px 5px}
.x .sc strong{display:block;font-size:13px;line-height:1.25;white-space:nowrap}
.x .sc small{display:block;font-size:12px;line-height:1.2;opacity:.66;white-space:nowrap}
.x .sc.end{scroll-snap-align:end;display:grid;align-content:center;gap:3px;padding:0 12px;background:var(--fg);color:var(--bg)}
.x .sc.end strong{font-size:15px}
.x .sc.end small{opacity:.72}`,
          html() {
            const cards = [['lake', '湖边', '山谷的清晨', '50% 50%'], ['town', '小镇', '河畔的清晨', '50% 50%'], ['lake', '远山', '雾散开以后', '50% 82%'], ['town', '夜市', '灯一盏盏亮', '50% 18%'], ['lake', '渡口', '第一班船', '50% 100%']];
            return note('x mandatory') + SNAP + cards.map((c, i) =>
              '<article class="sc"><img src="' + VC.img(c[0]) + '" alt="" style="object-position:' + c[3] + '"><div><strong>0' + (i + 1) + ' ' + c[1] + '</strong><small>' + c[2] + '</small></div></article>').join('') +
              '<article class="sc end"><strong>查看全部</strong><small>山野故事集</small></article>' + '</div></div>';
          },
          js(root, api) {
            const sc = api.q('.snap'), cards = api.qa('.sc');
            const spots = () => {
              const x0 = cards[0].offsetLeft, out = cards.map((el) => el.offsetLeft - x0);
              out[out.length - 1] = sc.scrollWidth - sc.clientWidth;   /* 最后一张对齐右沿 */
              return out;
            };
            snapAuto(api, sc, spots, true, 1.1, 1.76);
            snapWheel(api, sc, spots, true);
          },
        },
        {
          /* 滚轮时间选择器:选项一档一档地落进右边的选框。scroll-snap-type: y proximity 只在离选项足够近时才吸过去,
             每个选项用 scroll-snap-align: center 对齐到容器正中;列表上下各留半个容器高的空白(.pad),第一档和最后一档也能停进选框 */
          label: '滚轮选择', size: 'h', how: 'scroll',
          css: `${SNAP_CSS}
.x .snap{scroll-snap-type:y proximity;-webkit-mask-image:linear-gradient(to bottom,transparent 4%,#000 36%,#000 64%,transparent 96%);mask-image:linear-gradient(to bottom,transparent 4%,#000 36%,#000 64%,transparent 96%)}
.x .pad{display:block;height:calc(50% - 17px)}
.x .opt{height:34px;margin:0 7% 0 min(40%,120px);display:grid;place-items:center;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;scroll-snap-align:center;opacity:.4;transition:opacity .2s ease,transform .2s ease}
.x .opt.on{opacity:1;transform:scale(1.14)}
.x .lens{position:absolute;left:min(40%,120px);right:7%;top:50%;height:34px;translate:0 -50%;z-index:3;border-radius:8px;border:1.5px solid color-mix(in srgb,var(--fg) 62%,transparent);pointer-events:none}
.x .lens::before,.x .lens::after{content:"";position:absolute;left:-1.5px;width:7px;height:7px;border-radius:2px;background:var(--fg);translate:0 -50%}
.x .lens::before{top:0}.x .lens::after{top:100%}
.x .lab{position:absolute;left:12px;top:50%;translate:0 -50%;z-index:3;font-size:12px;font-weight:800;line-height:1.3;white-space:nowrap}`,
          html: note('y proximity') + SNAP + '<i class="pad"></i>' +
            ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30'].map((s) => '<div class="opt">' + s + '</div>').join('') +
            '<i class="pad"></i></div><i class="lens"></i><span class="lab">提醒时间</span></div>',
          js(root, api) {
            const sc = api.q('.snap'), opts = api.qa('.opt');
            const mid = (el) => el.offsetTop + el.offsetHeight / 2;   /* 选项的中心在内容里的位置 */
            const spots = () => opts.map((el) => mid(el) - sc.clientHeight / 2);
            const mark = () => {
              const c = sc.scrollTop + sc.clientHeight / 2;
              opts.forEach((el) => { el.classList.toggle('on', Math.abs(mid(el) - c) < 5); });
            };
            api.on(sc, 'scroll', mark, { passive: true });
            mark();
            snapAuto(api, sc, spots, false, 1.5, 1.74);
            snapWheel(api, sc, spots, false);
          },
        },
      ],
    },
    {
      id: 'scroll-driven', zh: '滚动驱动动画', en: 'Scroll-driven Animation', desc: '与滚动联动的运动',
      demos: [
        {
          /* 图形的转角直接由 --p 算出来:滚多少转多少,倒着滚就倒着转 */
          label: '旋转图形', size: 'h', how: 'scroll',
          css: `.x{--len:220%}
${SCROLL_CSS}
.x .burst{position:absolute;left:55%;top:66px;width:46cqw;aspect-ratio:1;translate:-50% -50%;transform:rotate(calc(var(--p,0) * 270deg));will-change:transform}
.x .burst line{stroke:var(--fg);stroke-width:10;stroke-linecap:round}
.x .burst circle{fill:var(--fg)}
.x .burst .hole{fill:var(--bg)}
.x .deg{position:absolute;left:12px;top:50px;font-size:13px;font-weight:800;line-height:1.25;font-variant-numeric:tabular-nums}
.x .deg small{display:block;font-size:12px;font-weight:600;opacity:.6}`,
          html() {
            let s = '';
            for (let a = 0; a < 12; a++) {
              const r = Math.PI / 180 * a * 30;
              s += '<line x1="' + (50 + 19 * Math.cos(r)).toFixed(1) + '" y1="' + (50 + 19 * Math.sin(r)).toFixed(1) + '" x2="' + (50 + 45 * Math.cos(r)).toFixed(1) + '" y2="' + (50 + 45 * Math.sin(r)).toFixed(1) + '"/>';
            }
            return '<div class="deg"><small>rotate</small><span>0°</span></div><svg class="burst" viewBox="0 0 100 100" aria-hidden="true">' + s + '<circle cx="50" cy="50" r="14"/><circle class="hole" cx="50" cy="50" r="6"/></svg>' + SCROLL;
          },
          js(root, api) {
            const deg = api.q('.deg span');
            onScroll(api, api.q('.scroll'), (st, max, p) => {
              root.style.setProperty('--p', p.toFixed(4));
              deg.textContent = Math.round(p * 270) + '°';
            });
          },
        },
        {
          /* 描边长度归一化成 1,用 dashoffset 从 1 减到 0:山脊先画,太阳等山脊画到大半才开始 */
          label: '线条画出', size: 'h', how: 'scroll',
          css: `.x{--len:220%}
${SCROLL_CSS}
.x .art{position:absolute;inset:0;width:100%;height:100%}
.x .art path{fill:none;stroke-width:4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--k,0))}
.x .g{stroke:color-mix(in srgb,var(--fg) 20%,transparent);stroke-width:2;stroke-dasharray:2 6;stroke-dashoffset:0}
.x .mtn{stroke:var(--fg);--k:clamp(0,var(--p,0) * 1.4,1)}
.x .sun{stroke:var(--acc);--k:clamp(0,calc(var(--p,0) - 0.62) * 2.6,1)}`,
          html() {
            const mtn = 'M12 108 L40 72 L62 94 L92 40 L124 96 L150 68 L184 96', sun = 'M34 29 a13 13 0 1 1 -0.1 0';
            return '<svg class="art" viewBox="0 0 190 132" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
              '<path class="g" d="' + mtn + '"/><path class="g" d="' + sun + '"/>' +
              '<path class="mtn" pathLength="1" d="' + mtn + '"/><path class="sun" pathLength="1" d="' + sun + '"/></svg>' + SCROLL;
          },
          js(root, api) {
            onScroll(api, api.q('.scroll'), (st, max, p) => { root.style.setProperty('--p', p.toFixed(4)); });
          },
        },
        {
          /* 一叠卡片随滚动扇形展开;下面的细条是滚动位置,和展开的幅度一一对应 */
          label: '卡片展开', size: 'w', how: 'scroll',
          css: `.x{--len:220%}
${SCROLL_CSS}
.x .fan{position:absolute;inset:0;display:grid;place-items:center;padding:0 12cqw 28px 0}
.x .fc{grid-area:1/1;width:18cqw;height:76px;padding:9px 1.4cqw;border-radius:10px;background:var(--paper);color:var(--ink);box-shadow:0 8px 20px color-mix(in srgb,#000 22%,transparent);
 transform:translate(calc(var(--d) * var(--p,0) * 20cqw),calc(var(--a) * var(--p,0) * 7px)) rotate(calc(var(--d) * var(--p,0) * 5deg))}
.x .fc b{display:block;font-size:12px;line-height:1.3;opacity:.55;font-variant-numeric:tabular-nums}
.x .fc span{display:block;font-size:clamp(12px,3.9cqw,15px);font-weight:800;line-height:1.3;white-space:nowrap}
.x .fc i{display:block;width:16px;height:4px;margin-top:6px;border-radius:2px;background:var(--acc)}
.x .track{position:absolute;left:18%;right:26%;bottom:19px;height:4px;border-radius:2px;background:color-mix(in srgb,var(--fg) 18%,transparent)}
.x .track i{position:absolute;inset:0;border-radius:2px;background:var(--fg);transform:scaleX(var(--p,0));transform-origin:left}`,
          html: '<div class="fan">' + ['灵感', '草稿', '评审', '定稿'].map((s, i) =>
            '<article class="fc" style="z-index:' + (4 - i) + ';--d:' + (i - 1.5) + ';--a:' + Math.abs(i - 1.5) + '"><b>0' + (i + 1) + '</b><span>' + s + '</span><i></i></article>').join('') + '</div>' +
            '<div class="track"><i></i></div>' + SCROLL,
          js(root, api) {
            onScroll(api, api.q('.scroll'), (st, max, p) => { root.style.setProperty('--p', p.toFixed(4)); });
          },
        },
      ],
    },
    {
      id: 'sticky-scroll', zh: '粘性滚动', en: 'Sticky Scroll', desc: '固定元素',
      demos: [
        {
          /* 两个 sticky 元素依次停住,内容和它们在同一个滚动容器里。标题栏(position: sticky; top: 0)一滚动就吸在容器顶部,头图从它下面钻过去;
             标签栏(top: 28px,正好是标题栏的高度)先跟着内容走,顶到标题栏下沿就停住,下面的卡片继续从它下面滚过 */
          label: '标签栏', size: 'h', how: 'scroll',
          css: `${SCROLL_CSS}${VEIL_CSS}
.x .veil{z-index:3}
.x .bar{position:sticky;top:0;z-index:3;display:flex;align-items:center;height:28px;padding:0 12px;background:var(--bg);font-size:13px;font-weight:800;transition:box-shadow .3s ease}
.x .hero{display:block;width:100%;height:46px;object-fit:cover}
.x .tabs{position:sticky;top:28px;z-index:2;display:flex;align-items:center;gap:14px;height:26px;padding:0 12px;background:var(--fg);color:var(--bg);font-size:12px;transition:box-shadow .3s ease}
.x .tabs span{opacity:.62}
.x .tabs .on{font-weight:800;opacity:1;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:5px}
.x .bar.stuck,.x .tabs.stuck{box-shadow:0 5px 10px color-mix(in srgb,#000 16%,transparent)}
.x .grid{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px 8px 10px}
.x .grid i{display:flex;align-items:center;gap:7px;height:44px;padding:0 10px;border-radius:8px;background:color-mix(in srgb,var(--fg) 9%,var(--bg));font-size:12px;font-style:normal;font-weight:700}
.x .grid i b{flex:none;width:10px;height:10px;border-radius:3px;background:var(--fg)}`,
          html() {
            return '<div class="scroll" data-scroll><div class="bar">灵感库</div><img class="hero" src="' + VC.img('lake') + '" alt="">' +
              '<div class="tabs"><span class="on">推荐</span><span>关注</span><span>同城</span><span>专辑</span></div><div class="grid">' +
              ['卡片', '列表', '表单', '弹窗', '导航', '图表', '按钮', '开关', '标签', '搜索', '筛选', '头像', '评分', '时间线', '上传', '空状态'].map((w) => '<i><b></b>' + w + '</i>').join('') +
              '</div></div>' + VEIL_B;
          },
          js(root, api) {
            const sc = api.q('.scroll'), bar = api.q('.bar'), tabs = api.q('.tabs');
            api.tick(() => {   /* 吸住以后加一道投影:停在自己的 top 位置上(标题栏 0,标签栏 28px)的元素 */
              const top = root.getBoundingClientRect().top;
              [[bar, 0], [tabs, 28]].forEach(([el, at]) => {
                const r = el.getBoundingClientRect();
                el.classList.toggle('stuck', sc.scrollTop > 0.5 && r.top - top < at + 0.5 && r.bottom - top > at + 4);
              });
            });
          },
        },
        {
          /* 三段图文,图片在各自那段里吸顶(position: sticky; top: 30px):文字照常往上滚,图片停住不动;
             这一段滚完,下一段上来,把上一张图片顶出去。图片平时离段首 30px,吸住时正好停在右上角「滚动」提示的下面 */
          label: '图片固定', size: 'h', how: 'scroll',
          scroll: { period: 12000 },
          css: `${SCROLL_CSS}${VEIL_CSS}
.x .veil{z-index:3}
.x .sec{display:grid;grid-template-columns:1fr 41%;column-gap:8px;padding:0 10px 14px 12px}
.x .sec h4{margin:8px 0 5px;font-size:14px;line-height:20px;font-weight:900}
.x .sec p{font-size:12px;line-height:19px;opacity:.8}
.x .tags{margin-top:7px}
.x .tags span{display:table;margin-bottom:4px;padding:1px 7px;border-radius:99px;font-size:12px;line-height:17px;font-weight:700;background:color-mix(in srgb,var(--fg) 11%,var(--bg))}
.x .fig{padding-top:30px}
.x .fig img{position:sticky;top:30px;display:block;width:100%;height:92px;border-radius:10px;object-fit:cover}`,
          html() {
            const secs = [
              ['lake', '湖边日出', ['天亮前出发', '沿山脊走了', '两个小时', '雾从湖面', '慢慢升起', '太阳一出来', '湖面镀了金', '下山时雾散了'], ['徒步路线', '看日出', '带手电'], '50% 50%'],
              ['town', '山顶的小镇', ['爬上普西山', '湄公河在', '脚下转弯', '灯一盏盏', '亮起来', '街角飘来', '咖啡香', '夜市六点开张'], ['城市漫步', '看日落', '人会多一点'], '50% 50%'],
              ['town', '河畔的清晨', ['早市六点', '就开始了', '渡船来回', '载着菜农', '雾还没散', '摊主已经', '收摊回家', '河面又静下来'], ['逛早市', '坐渡船', '要起早'], '50% 100%'],
            ];
            return '<div class="scroll" data-scroll>' + secs.map((s) =>
              '<section class="sec"><div><h4>' + s[1] + '</h4>' + s[2].map((l) => '<p>' + l + '</p>').join('') + '<div class="tags">' + s[3].map((t) => '<span>' + t + '</span>').join('') + '</div></div>' +
              '<div class="fig"><img src="' + VC.img(s[0]) + '" alt="" style="object-position:' + s[4] + '"></div></section>').join('') + '</div>' + VEIL_B;
          },
        },
        {
          /* 分组列表:每个组标题在它自己那一组里 position: sticky; top: 0。标题吸在顶部,这一组的行从它下面滚过;
             下一组上来时,下一个标题把上一个标题顶出去 */
          label: '分组标题', size: 't', how: 'scroll',
          scroll: { period: 12000 },
          css: `${SCROLL_CSS}${VEIL_CSS}
.x .veil{z-index:3;height:66px;background:linear-gradient(to top,var(--bg) 46%,transparent)}
.x .grp{position:sticky;top:0;z-index:2;display:flex;align-items:center;height:28px;padding:0 6%;background:var(--bg);font-size:12px;font-weight:800;transition:box-shadow .3s ease}
.x .grp.stuck{box-shadow:0 6px 10px color-mix(in srgb,#000 14%,transparent)}
.x .row{display:flex;align-items:center;gap:11px;height:36px;padding:0 6%;border-bottom:1px solid color-mix(in srgb,var(--fg) 12%,transparent)}
.x .ava{flex:none;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;font-size:12px;font-weight:800}
.x .ava.a{background:var(--b2);color:var(--f2)}
.x .ava.b{background:var(--fg);color:var(--bg)}
.x .row strong{font-size:13px;line-height:1.3;margin-right:.5em;white-space:nowrap}
.x .row span{font-size:12px;line-height:1.3;opacity:.66;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}`,
          html: '<div class="scroll" data-scroll><div class="list"></div></div>' + VEIL_B,
          js(root, api) {
            const groups = [
              ['现在', [['评审', '登录页改版可以合并了'], ['林小满', '赞了你的设计'], ['构建', '昨晚的回归全部通过'], ['日程', '10:30 用例评审会']]],
              ['今天', [['陈默', '在文档里提到了你'], ['周雨', '留言:配色再暖一点'], ['蔡宁', '邀请你加入「动效规范」'], ['日程', '14:00 设计周会']]],
              ['昨天', [['邓琳', '分享了一篇滚动叙事'], ['周报', '横向滚动示例已上线'], ['白露', '关注了你'], ['构建', '图标集重新打包']]],
              ['本周', [['包涵', '收藏了你的模板'], ['评审', '标签栏吸顶方案通过'], ['周雨', '上传了新的配色'], ['归档', '上周的评审记录已归档']]],
              ['本月', [['邓琳', '整理了一份动效清单'], ['日程', '下周一设计分享会'], ['白露', '回复了你的评论'], ['构建', '组件库发了新版本']]],
              ['更早', [['白露', '评论了你的原型'], ['陈默', '提交了组件命名规范'], ['蔡宁', '创建了「滚动专题」'], ['系统', '账号安全提醒']]],
            ];
            const list = api.q('.list'), sc = api.q('.scroll');
            let k = 0;
            groups.forEach((g) => {
              const sec = document.createElement('section');
              sec.innerHTML = '<h3 class="grp">' + g[0] + '</h3>' + g[1].map((r) =>
                '<div class="row"><i class="ava ' + (k++ % 2 ? 'b' : 'a') + '">' + r[0][0] + '</i><strong>' + r[0] + '</strong><span>' + r[1] + '</span></div>').join('');
              list.appendChild(sec);
            });
            const heads = api.qa('.grp');
            api.tick(() => {   /* 吸在顶部(以及正在被下一个标题顶出去)的标题加一道投影 */
              const top = root.getBoundingClientRect().top;
              heads.forEach((el) => {
                const r = el.getBoundingClientRect();
                el.classList.toggle('stuck', sc.scrollTop > 0.5 && r.top - top < 0.5 && r.bottom - top > 4);
              });
            });
          },
        },
      ],
    },
    {
      id: 'horizontal-scroll', zh: '横向滚动', en: 'Horizontal Scroll', desc: '横向滑动',
      demos: [
        {
          /* 容器是横向的:内容比容器宽、只有横向可滚。竖着滚滚轮,引擎会把它换成横向滚动 */
          label: '全景面板', size: 'w', how: 'scroll',
          css: `.x{--len-x:300%}
${SCROLL_X_CSS}${VEIL_CSS}
.x .panels{position:absolute;inset:0;display:flex;will-change:transform;transform:translateX(var(--x,0px))}
.x .pn{flex:none;width:100%;padding:34px 0 0;background:center/cover no-repeat}
.x .pn.p3{background-position:50% 78%;background-size:190% auto}
${NOTE_CSS}
.x .next{position:absolute;right:14px;top:62px;translate:0 -50%;z-index:3;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--fg);color:var(--bg);opacity:calc(1 - var(--p,0) * 6)}
.x .next::before{content:"";width:9px;height:9px;border-top:2.5px solid currentColor;border-right:2.5px solid currentColor;rotate:45deg;margin-left:-3px}`,
          html() {
            const ph = (cls, img, style) => '<section class="pn ' + cls + '" style="background-image:url(' + VC.img(img) + ');' + (style || '') + '"></section>';
            return '<div class="panels">' + ph('p1', 'lake') + ph('p2', 'town') + ph('p3', 'town', '') + '</div>' +
              note('01 湖边的日出') + VEIL_T + VEIL_B + '<span class="next"></span>' + SCROLL;
          },
          js(root, api) {
            const titles = ['01 湖边的日出', '02 山顶的小镇', '03 湄公河畔'], lab = api.q('.note');
            onScroll(api, api.q('.scroll'), (pos, max, p) => {
              root.style.setProperty('--x', (-pos).toFixed(1) + 'px');
              root.style.setProperty('--p', p.toFixed(4));
              const k = Math.min(2, Math.round(p * 2));
              if (lab.textContent !== titles[k]) lab.textContent = titles[k];
            }, true);
          },
        },
        {
          label: '卡片列表', size: 'h', how: 'scroll',
          css: `.x{--len-x:300%}
${SCROLL_X_CSS}
.x .rail{position:absolute;top:34px;left:0;display:flex;gap:8px;padding:0 12px;will-change:transform;transform:translateX(var(--x,0px))}
.x .tc{flex:none;width:86px;padding:9px 10px;border-radius:12px;background:color-mix(in srgb,var(--fg) 9%,var(--bg))}
.x .tc b{display:block;font-size:12px;line-height:1.4;font-weight:600;opacity:.6}
.x .tc strong{display:block;font-size:14px;line-height:1.5;font-weight:800;white-space:nowrap}`,
          html: '<div class="rail">' + [['视觉风格', '玻璃拟态'], ['布局', '便当网格'], ['鼠标交互', '磁性按钮'], ['动画', '粒子拖尾'], ['字体排版', '打字机效果'], ['滚动', '滚动吸附']].map((c) =>
            '<div class="tc"><b>' + c[0] + '</b><strong>' + c[1] + '</strong></div>').join('') + '</div>' + SCROLL,
          js(root, api) {
            onScroll(api, api.q('.scroll'), (pos) => { root.style.setProperty('--x', (-pos).toFixed(1) + 'px'); }, true);
          },
        },
        {
          /* 一条胶片:上下两排片孔,中间一格一格的画面,横向拉过去 */
          label: '胶片长卷', size: 'h', how: 'scroll',
          css: `.x{--len-x:330%}
${SCROLL_X_CSS}
.x .film{position:absolute;top:34px;left:10px;height:70px;display:flex;align-items:center;padding:0 9px;border-radius:6px;background:var(--fg);will-change:transform;transform:translateX(var(--x,0px))}
.x .film::before,.x .film::after{content:"";position:absolute;left:0;right:0;height:4px;background:repeating-linear-gradient(to right,var(--bg) 0 8px,transparent 8px 19px)}
.x .film::before{top:2px}.x .film::after{bottom:2px}
.x .film i{flex:none;width:50px;height:50px;margin:0 7px;border-radius:3px;background:center/cover no-repeat}`,
          html() {
            const crops = ['50% 50%', '50% 60%', '30% 40%', '60% 70%', '50% 30%', '40% 80%'];
            let s = '';
            for (let i = 0; i < 10; i++) s += '<i style="background-image:url(' + VC.img(i % 2 ? 'town' : 'lake') + ');background-position:' + crops[i % 6] + '"></i>';
            return '<div class="film">' + s + '</div>' + SCROLL;
          },
          js(root, api) {
            onScroll(api, api.q('.scroll'), (pos) => { root.style.setProperty('--x', (-pos).toFixed(1) + 'px'); }, true);
          },
        },
      ],
    },
    {
      id: 'scroll-progress', zh: '滚动进度', en: 'Scroll Progress', desc: '进度指示器',
      demos: [
        {
          /* 顶部的细条按 --p 横向撑开;下面是一篇在滚的小文章,给这条进度一个来历 */
          label: '顶部细条', size: 'q', how: 'scroll',
          css: `.x{--len:230%}
${SCROLL_CSS}
.x .bar{position:absolute;left:10px;right:10px;top:4px;height:4px;z-index:3;border-radius:2px;background:color-mix(in srgb,var(--fg) 20%,transparent)}
.x .bar i{position:absolute;inset:0;border-radius:2px;background:var(--fg);transform:scaleX(var(--p,0));transform-origin:left}
.x .art{position:absolute;left:12px;right:12px;top:34px;height:70px;overflow:hidden}
.x .doc{position:absolute;left:0;right:0;top:0;will-change:transform;transform:translateY(var(--y,0px))}
.x .doc h5{font-size:12px;font-weight:800;line-height:1.5;margin-bottom:4px}
.x .doc i{display:block;height:5px;margin-bottom:6px;border-radius:3px;background:color-mix(in srgb,var(--fg) 34%,transparent)}
.x .doc i:nth-child(3n){width:74%}`,
          html: '<div class="bar"><i></i></div><div class="art"><div class="doc"><h5>怎样写动效提示词</h5>' +
            Array.from({ length: 12 }, () => '<i></i>').join('') + '</div></div>' + SCROLL,
          js(root, api) {
            const doc = api.q('.doc');
            onScroll(api, api.q('.scroll'), (st, max, p) => {
              root.style.setProperty('--p', p.toFixed(4));
              doc.style.setProperty('--y', (-st).toFixed(1) + 'px');
            });
          },
        },
        {
          label: '圆环', size: 'q', how: 'scroll',
          css: `.x{--len:220%}
${SCROLL_CSS}
.x .ring{position:absolute;left:50%;top:65px;width:62px;height:62px;translate:-50% -50%}
.x .ring circle{fill:none;stroke-width:6}
.x .ring .trk{stroke:color-mix(in srgb,var(--fg) 16%,transparent)}
.x .ring .val{stroke:var(--fg);stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:calc(100 - var(--p,0) * 100);transform:rotate(-90deg);transform-origin:50% 50%}
.x .ring text{fill:var(--fg);font-size:13px;font-weight:800;text-anchor:middle;dominant-baseline:central;font-variant-numeric:tabular-nums}`,
          html: '<svg class="ring" viewBox="0 0 62 62" aria-hidden="true"><circle class="trk" cx="31" cy="31" r="27"/><circle class="val" cx="31" cy="31" r="27" pathLength="100"/><text x="31" y="31">0%</text></svg>' + SCROLL,
          js(root, api) {
            const text = api.q('text');
            onScroll(api, api.q('.scroll'), (st, max, p) => {
              root.style.setProperty('--p', p.toFixed(4));
              const s = Math.round(p * 100) + '%';
              if (text.textContent !== s) text.textContent = s;
            });
          },
        },
        {
          /* 页码按进度一页一页地跳:滚过十分之一翻一页,下面的刻度条记着翻到第几页 */
          label: '页码', size: 'q', how: 'scroll',
          css: `.x{--len:220%}
${SCROLL_CSS}
.x .num{position:absolute;left:0;right:0;top:46px;text-align:center;font-size:24px;font-weight:900;line-height:1.1;font-variant-numeric:tabular-nums}
.x .num small{font-size:12px;font-weight:600;opacity:.55}
.x .ticks{position:absolute;left:50%;top:84px;translate:-50%;display:flex;gap:3px}
.x .ticks i{width:4px;height:10px;border-radius:2px;background:color-mix(in srgb,var(--fg) 20%,transparent);transition:background .2s ease}
.x .ticks i.on{background:var(--fg)}`,
          html: '<div class="num"><b>1</b><small> / 10</small></div><div class="ticks">' + '<i></i>'.repeat(10) + '</div>' + SCROLL,
          js(root, api) {
            const b = api.q('.num b'), ticks = api.qa('.ticks i');
            let cur = 0;
            onScroll(api, api.q('.scroll'), (st, max, p) => {
              const k = Math.min(10, Math.max(1, Math.ceil(p * 10)));
              if (k === cur) return;
              cur = k;
              b.textContent = k;
              ticks.forEach((el, i) => { el.classList.toggle('on', i < k); });
            });
          },
        },
      ],
    },
    {
      id: 'scroll-scrub', zh: '滚动逐帧控制', en: 'Scroll Scrubbing', desc: '通过滚动控制播放',
      demos: [
        {
          /* 12 帧的小球弹跳画在 canvas 上,滚到哪里就显示哪一帧;播过的帧留下小点连成轨迹,右边是帧号 */
          label: '弹跳小球', size: 'h', how: 'scroll',
          css: `.x{--len:220%}
${SCROLL_CSS}
.x canvas{position:absolute;inset:0;width:100%;height:100%}`,
          html: '<canvas></canvas>' + SCROLL,
          js(root, api) {
            const N = 12, AMP = 28, BASE = 74, R = 16;
            let frame = 0;
            let cx = 0, half = 0;
            const fit = () => { cx = root.clientWidth * 0.31; half = cx - 12 - R; };   /* 小球在左半边来回,右边留给帧号 */
            api.onResize(fit);
            fit();
            const geo = (f) => {
              const u = (f % 6) / 5;
              return { x: cx - half + f * (2 * half / (N - 1)), h: 4 * AMP * u * (1 - u), hit: u === 0 || u === 1 };
            };
            onScroll(api, api.q('.scroll'), (st, max, p) => { frame = Math.min(N - 1, Math.floor(p * N)); });
            canvas(api, (c) => {
              const fg = api.var('--fg'), W = root.clientWidth;
              c.lineCap = 'round';
              c.strokeStyle = fg;
              c.globalAlpha = 0.3;
              c.lineWidth = 2;
              c.beginPath(); c.moveTo(cx - half - 12, BASE + 2); c.lineTo(cx + half + 12, BASE + 2); c.stroke();   /* 地面 */
              c.globalAlpha = 1;
              /* 已经播过的帧各留一个小点,连成轨迹 */
              c.fillStyle = fg;
              c.globalAlpha = 0.22;
              for (let f = 0; f < frame; f++) {
                const q = geo(f);
                c.beginPath(); c.arc(q.x, q.hit ? BASE - 4 : BASE - q.h - R, 2.4, 0, 6.283); c.fill();
              }
              c.globalAlpha = 1;
              const g = geo(frame);
              c.beginPath();
              if (g.hit) c.ellipse(g.x, BASE - R * 0.7, R * 1.3, R * 0.7, 0, 0, 6.283);   /* 落地:压扁 */
              else c.arc(g.x, BASE - g.h - R, R, 0, 6.283);
              c.fill();
              /* 帧号 */
              c.textAlign = 'right'; c.textBaseline = 'alphabetic';
              c.font = '800 24px system-ui,"Noto Sans CJK SC",sans-serif';
              c.fillText(String(frame + 1).padStart(2, '0'), W - 12, 66);
              c.font = '600 12px system-ui,"Noto Sans CJK SC",sans-serif';
              c.globalAlpha = 0.6;
              c.fillText('/ ' + N + ' 帧', W - 12, 84);
              c.globalAlpha = 1;
            });
          },
        },
        {
          /* 播放头随滚动从左走到右;舞台里的小球跟着走,在中间的关键帧升到最高点 */
          label: '播放头', size: 'h', how: 'scroll',
          css: `.x{--len:220%}
${SCROLL_CSS}
.x .stage{position:absolute;left:12px;right:12px;top:36px;height:42px;border-radius:8px;background:color-mix(in srgb,var(--fg) 8%,var(--bg))}
.x .lane{position:absolute;left:8px;right:8px;top:0;bottom:0}
.x .dot{position:absolute;left:calc(var(--p,0) * (100% - 14px));top:calc(100% - 15px + var(--dy,0px));width:14px;height:14px;border-radius:50%;background:var(--fg)}
.x .tl{position:absolute;left:12px;right:12px;top:96px;height:2px;border-radius:1px;background:color-mix(in srgb,var(--fg) 22%,transparent)}
.x .fill{position:absolute;left:0;top:0;bottom:0;border-radius:1px;background:var(--fg);transform:scaleX(var(--p,0));transform-origin:left}
.x .kf{position:absolute;top:-3.5px;width:8px;height:8px;margin-left:-5.5px;rotate:45deg;border-radius:1.5px;background:var(--bg);border:1.5px solid var(--fg)}
.x .kf:nth-child(2){left:50%}.x .kf:nth-child(3){left:100%}
.x .ph{position:absolute;top:-4px;bottom:-4px;left:calc(var(--p,0) * 100%);width:2px;margin-left:-1px;border-radius:1px;background:var(--fg)}
.x .ph::before{content:"";position:absolute;left:50%;top:-8px;translate:-50% 0;width:12px;height:10px;border-radius:3px;background:var(--fg)}`,
          html: '<div class="stage"><div class="lane"><span class="dot"></span></div></div><div class="tl"><div class="fill"></div><i class="kf"></i><i class="kf"></i><i class="kf"></i><span class="ph"></span></div>' + SCROLL,
          js(root, api) {
            onScroll(api, api.q('.scroll'), (st, max, p) => {
              root.style.setProperty('--p', p.toFixed(4));
              root.style.setProperty('--dy', (-28 * Math.sin(Math.PI * p)).toFixed(1));
            });
          },
        },
        {
          /* 一笔一笔画:虚线是还没画的笔画,每一笔在自己的那一段进度里画完就停住,滚到下一段再画下一笔 */
          label: '逐笔画出', size: 'w', how: 'scroll',
          css: `.x{--len:220%}
${SCROLL_CSS}
.x .draw{position:absolute;left:4%;top:4px;width:62%;height:calc(100% - 8px)}
.x .draw path{fill:none;stroke-width:5;stroke-linecap:round;stroke-linejoin:round}
.x .draw .g{stroke:color-mix(in srgb,var(--fg) 24%,transparent);stroke-dasharray:3 7}
.x .draw .s{stroke:var(--fg);stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--k,0))}
.x .cnt{position:absolute;right:6%;top:50%;translate:0 -50%;text-align:center;font-variant-numeric:tabular-nums}
.x .cnt b{display:block;font-size:30px;font-weight:900;line-height:1.1}
.x .cnt small{display:block;font-size:12px;opacity:.6}`,
          html() {
            const d = ['M96 52 L136 22 L176 52', 'M104 52 V104 H168 V52', 'M124 104 V78 H148 V104', 'M112 64 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0',
              'M150 32 V18 H162 V41', 'M20 34 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0', 'M12 104 H96 M168 104 H228'];
            return '<svg class="draw" viewBox="0 0 240 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
              d.map((p) => '<path class="g" d="' + p + '"/>').join('') + d.map((p) => '<path class="s" pathLength="1" d="' + p + '"/>').join('') + '</svg>' +
              '<div class="cnt"><b>0</b><small>/ 7 笔</small></div>' + SCROLL;
          },
          js(root, api) {
            const strokes = api.qa('.s'), b = api.q('.cnt b');
            let cur = -1;
            onScroll(api, api.q('.scroll'), (st, max, p) => {
              strokes.forEach((el, i) => { el.style.setProperty('--k', clamp((p * strokes.length - i) / 0.7, 0, 1).toFixed(3)); });
              const k = Math.min(strokes.length, Math.floor(p * strokes.length + 0.001));
              if (k !== cur) { cur = k; b.textContent = String(k).padStart(2, '0'); }
            });
          },
        },
      ],
    },
    {
      id: 'scrollytelling', zh: '滚动叙事', en: 'Scrollytelling', desc: '交互式叙事',
      demos: [
        {
          /* 左边四步说明跟着滚动轮流高亮;右边的卡片按当前是第几步换一个样子(每一步都是切换状态,由过渡把变化演出来) */
          label: '分步图解', size: 't', how: 'scroll',
          css: `.x{--len:210%}
${SCROLL_CSS}
.x .steps{position:absolute;left:7%;top:36px;width:40%}
.x .step{position:relative;padding-left:27px;margin-bottom:14px;opacity:.36;transition:opacity .4s ease}
.x .step.on{opacity:1}
.x .step b{position:absolute;left:0;top:3px;font-size:12px;font-weight:800;line-height:1.3;font-variant-numeric:tabular-nums;opacity:.6}
.x .step strong{display:block;font-size:15px;font-weight:800;line-height:1.3}
.x .step small{display:block;font-size:12px;line-height:1.45;white-space:nowrap}
.x .stage{position:absolute;left:50%;right:6%;top:36px;bottom:28px;border-radius:14px;display:grid;place-items:center;overflow:hidden;background-color:color-mix(in srgb,var(--fg) 7%,var(--bg));background-image:radial-gradient(color-mix(in srgb,var(--fg) 24%,transparent) 1.2px,transparent 1.6px);background-size:14px 14px}
.x .card{position:relative;width:47%;aspect-ratio:4/5;border-radius:14px;transition:transform .7s cubic-bezier(.2,.8,.2,1),box-shadow .7s ease}
.x .card::before{content:"";position:absolute;inset:0;border-radius:inherit;border:2px dashed var(--fg);opacity:0;transition:opacity .5s ease}
.x .card i{position:absolute;inset:0;border-radius:inherit;background:var(--b2);opacity:0;transition:opacity .5s ease}
.x .u{position:absolute;border-radius:50%;opacity:0;transition:opacity .4s ease,transform .55s cubic-bezier(.2,1.5,.4,1)}
.x .u.a{left:50%;top:12%;width:30%;aspect-ratio:1;translate:-50% 0;background:var(--f2);transform:scale(.5)}
.x .u.b{left:18%;top:52%;width:64%;height:6px;border-radius:3px;background:var(--f2);transform:translateX(-14px)}
.x .u.c{left:18%;top:64%;width:40%;height:6px;border-radius:3px;background:var(--f2);opacity:0;transform:translateX(-14px);transition-delay:.07s}
.x .u.d{left:50%;bottom:10%;translate:-50% 0;padding:4px 10px;border-radius:99px;background:var(--paper);color:var(--ink);font-size:12px;font-weight:700;line-height:1.4;white-space:nowrap;transform:scale(.6)}
.x.s1 .card::before{opacity:1}
.x.s2 .card i{opacity:1}
.x.s2 .card::before{opacity:0}
.x.s3 .u{opacity:1;transform:none}
.x.s3 .u.a{transform:scale(1)}
.x.s4 .card{box-shadow:0 18px 30px color-mix(in srgb,#000 26%,transparent);animation:scrollytelling-float 1.8s ease-in-out infinite alternate}
@keyframes scrollytelling-float{from{transform:translateY(-6px) rotate(-2deg)}to{transform:translateY(-13px) rotate(-4deg)}}`,
          html: '<div class="steps">' + [['画个框', '拉一个圆角矩形'], ['铺底色', '选个颜色填满'], ['摆内容', '头像、名字、按钮'], ['加动效', '入场时轻轻浮起']].map((s, i) =>
            '<div class="step"><b>0' + (i + 1) + '</b><strong>' + s[0] + '</strong><small>' + s[1] + '</small></div>').join('') + '</div>' +
            '<div class="stage"><div class="card"><i></i><span class="u a"></span><span class="u b"></span><span class="u c"></span><span class="u d">开始设计</span></div></div>' + SCROLL,
          js(root, api) {
            const steps = api.qa('.step');
            let cur = 0;
            onScroll(api, api.q('.scroll'), (st, max, p) => {
              const k = p < 0.18 ? 1 : p < 0.42 ? 2 : p < 0.66 ? 3 : 4;   /* 第一步先停一会儿 */
              if (k === cur) return;
              cur = k;
              [1, 2, 3, 4].forEach((i) => { root.classList.toggle('s' + i, i <= k); });
              steps.forEach((el, i) => { el.classList.toggle('on', i === k - 1); });
            });
          },
        },
        {
          /* 横向时间线:进度线随滚动从左长到右,长到哪个节点,哪个节点就亮起来,下面的一句话换成这个节点的事 */
          label: '时间线', size: 'h', how: 'scroll',
          css: `.x{--len:220%}
${SCROLL_CSS}
.x .tl{position:absolute;left:16px;right:16px;top:64px;height:3px;border-radius:2px;background:color-mix(in srgb,var(--fg) 18%,transparent)}
.x .fill{position:absolute;left:0;top:0;bottom:0;border-radius:2px;background:var(--fg);transform:scaleX(var(--p,0));transform-origin:left}
.x .nd{position:absolute;top:50%;left:calc(var(--i) * 25%);width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:50%;background:var(--bg);border:2px solid color-mix(in srgb,var(--fg) 45%,transparent);transition:transform .3s cubic-bezier(.2,1.5,.4,1),border-color .3s ease,background .3s ease}
.x .nd.on{background:var(--fg);border-color:var(--fg);transform:scale(1.3)}
.x .nd span{position:absolute;left:50%;bottom:15px;translate:-50% 0;font-size:12px;line-height:1.3;font-weight:700;white-space:nowrap;opacity:.45;transition:opacity .3s ease}
.x .nd.on span{opacity:1;font-weight:800}
.x .nd:first-child span{left:0;translate:0 0}
.x .nd:last-child span{left:auto;right:0;translate:0 0}
.x .say{position:absolute;left:12px;right:12px;top:82px;text-align:center;font-size:12px;line-height:1.5}
.x .say.pop{animation:scrollytelling-in .45s ease}
@keyframes scrollytelling-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`,
          html: '<div class="tl"><div class="fill"></div>' + ['需求', '原型', '开发', '联调', '上线'].map((s, i) => '<i class="nd" style="--i:' + i + '"><span>' + s + '</span></i>').join('') + '</div><div class="say"></div>' + SCROLL,
          js(root, api) {
            const nodes = api.qa('.nd'), say = api.q('.say');
            const lines = ['把想法写成一句话', '画一个能点的草图', '先跑通主流程', '和后端对接口', '先灰度,再全量'];
            let cur = -1;
            onScroll(api, api.q('.scroll'), (st, max, p) => {
              root.style.setProperty('--p', p.toFixed(4));
              const k = Math.min(nodes.length, Math.floor(p * nodes.length + 0.001));
              nodes.forEach((el, i) => { el.classList.toggle('on', i < k); });
              if (k === cur) return;
              cur = k;
              say.textContent = lines[Math.max(0, k - 1)] || '';
              say.classList.remove('pop');
              void say.offsetWidth;
              say.classList.add('pop');
            });
          },
        },
        {
          /* 大年份像里程表一样逐位翻动:右侧的里程碑卡片滚过中线时,年份换成它所属的那一章 */
          label: '数字翻页', size: 'h', how: 'scroll',
          css: `.x{--len:190%}
${SCROLL_CSS}
.x .year{position:absolute;left:8%;top:50%;translate:0 -50%;display:flex;font-size:clamp(24px,15cqw,32px);font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
.x .year span{display:block;height:1em;overflow:hidden}
.x .year i{display:block;font-style:normal;line-height:1;transform:translateY(calc(var(--d,0) * -1em));transition:transform .55s cubic-bezier(.3,1,.3,1)}
.x .list{position:absolute;left:48%;right:3%;top:0;will-change:transform;transform:translateY(var(--y,0px));-webkit-mask-image:linear-gradient(to bottom,transparent 4%,#000 28%,#000 80%,transparent 98%);mask-image:linear-gradient(to bottom,transparent 4%,#000 28%,#000 80%,transparent 98%)}
.x .it{margin-bottom:6px;padding:5px 4px;border-radius:8px;font-size:12px;font-weight:700;line-height:1.4;white-space:nowrap;text-align:center;background:color-mix(in srgb,var(--fg) 8%,var(--bg));opacity:.5;transition:background .3s ease,color .3s ease,opacity .3s ease}
.x .it.on{background:var(--fg);color:var(--bg);opacity:1}`,
          html() {
            let digits = '';
            for (let d = 0; d < 4; d++) digits += '<span>' + Array.from({ length: 10 }, (_, n) => '<i>' + n + '</i>').join('') + '</span>';
            return '<div class="year">' + digits + '</div><div class="list" style="padding-top:30px">' + ['一个想法', '第一个版本', '移动端上线', '开放插件', '团队协作'].map((s) => '<div class="it">' + s + '</div>').join('') + '</div>' + SCROLL;
          },
          js(root, api) {
            const items = api.qa('.it'), cols = api.qa('.year span'), list = api.q('.list');
            const years = ['2021', '2022', '2023', '2024', '2025'];
            let cur = -1, pitch = 33, top = 30;
            const measure = () => { if (items[1]) { pitch = items[1].offsetTop - items[0].offsetTop; top = items[0].offsetTop; } };
            api.onResize(measure);
            measure();
            onScroll(api, api.q('.scroll'), (st) => {
              list.style.setProperty('--y', (-st).toFixed(1) + 'px');
              const k = clamp(Math.round((root.clientHeight / 2 + st - top - pitch / 2) / pitch), 0, items.length - 1);   /* 离中线最近的一张 */
              if (k === cur) return;
              cur = k;
              items.forEach((el, i) => { el.classList.toggle('on', i === k); });
              cols.forEach((el, i) => { el.style.setProperty('--d', years[k][i]); });
            });
          },
        },
      ],
    },
    {
      id: 'infinite-scroll', zh: '无限滚动', en: 'Infinite Scroll', desc: '持续加载',
      demos: [
        {
          /* 视口底边快到内容末尾时出现「加载中」,过半秒在它前面补上三行。占位的高度不变,所以补行时画面不会跳 */
          label: '信息流', size: 'w', how: 'scroll',
          css: `${SCROLL_CSS}
.x .feed{position:absolute;left:5%;right:5%;top:10px;will-change:transform;transform:translateY(var(--y,0px))}
.x .row{display:flex;align-items:center;gap:11px;height:30px;margin-bottom:6px;padding:0 12px;border-radius:9px;background:color-mix(in srgb,var(--fg) 8%,var(--bg));font-size:13px;line-height:1.3}
.x .row b{flex:none;width:8px;height:8px;border-radius:50%;background:var(--fg)}
.x .row strong{font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.x .row span{flex:none;margin-left:auto;font-size:12px;opacity:.6}
${LOAD_CSS}${VEIL_CSS}${LOAD_SPIN_CSS}`,
          html: '<div class="feed"><div class="load"><i></i>加载中…</div></div>' + VEIL_B + SCROLL,
          js(root, api) {
            const items = [
              ['为什么我的滚动动画会卡顿', '性能'], ['滚动吸附适合什么场景', '交互'], ['三行 CSS 做出阅读进度条', '教程'],
              ['手机上的横向滚动怎么做才自然', '交互'], ['长列表怎么渲染才不掉帧', '性能'], ['粘性标题被内容盖住了', '排错'],
              ['视差滚动的层数越多越好吗', '思考'], ['无限滚动怎样保留阅读位置', '交互'], ['滚动驱动动画不用 JS 能做吗', '教程'],
              ['粘性侧栏在什么宽度下该取消', '布局'], ['横向滚动条要不要显示出来', '交互'],
              ['滚动显现和懒加载有什么区别', '交互'], ['长页面要不要放一个回到顶部', '交互'], ['滚动位置怎么记下来', '教程'],
            ];
            const loader = api.q('.load'), feed = api.q('.feed');
            const add = (from, n) => {
              const out = [];
              for (let i = from; i < from + n && i < items.length; i++) {
                const el = document.createElement('div');
                el.className = 'row';
                el.innerHTML = '<b></b><strong>' + items[i][0] + '</strong><span>' + items[i][1] + '</span>';
                feed.insertBefore(el, loader);
                out.push(el);
              }
              return out;
            };
            add(0, 5);
            let k = 5;
            endless(api, { max: 3, make: () => { const out = add(k, 3); k += 3; return out; }, reset: () => { k = 5; } });
          },
        },
        {
          label: '瀑布流', size: 'h', how: 'scroll',
          css: `${SCROLL_CSS}
.x .feed{position:absolute;left:10px;right:10px;top:10px;will-change:transform;transform:translateY(var(--y,0px))}
.x .cols{display:flex;gap:6px;align-items:flex-start}
.x .col{flex:1;display:flex;flex-direction:column;gap:6px}
.x .pin{border-radius:10px;padding:8px 9px;font-size:12px;font-weight:800;line-height:1.3;color:var(--fg);background:color-mix(in srgb,var(--fg) 12%,var(--bg))}
.x .pin:nth-child(even){background:color-mix(in srgb,var(--fg) 24%,var(--bg))}
.x .pin small{display:block;margin-top:4px;font-size:12px;font-weight:600;opacity:.66}
${LOAD_CSS}${VEIL_CSS}`,
          html: '<div class="feed"><div class="cols"><div class="col"></div><div class="col"></div></div><div class="load"><i></i>加载中…</div></div>' + VEIL_B + SCROLL,
          js(root, api) {
            const names = ['版式', '配色', '图标', '插画', '动效', '组件', '字体', '纹理', '海报', '网页', '包装', '书封', '摄影', '标志', '图表', '界面'];
            const heights = [50, 70, 58, 44, 64, 54, 76, 48, 60, 68];
            const cols = api.qa('.col');
            let k = 0;
            const pin = (h, it) => {
              const el = document.createElement('div');
              el.className = 'pin';
              el.style.height = h + 'px';
              el.innerHTML = it + '<small>灵感</small>';
              return el;
            };
            const add = (n) => {
              const out = [];
              for (let i = 0; i < n; i++) {
                const el = pin(heights[k % heights.length], names[k % names.length]);
                cols[k % 2].appendChild(el);
                out.push(el);
                k++;
              }
              return out;
            };
            add(6);
            endless(api, { max: 4, make: () => add(4), reset: () => { k = 6; } });
          },
        },
        {
          label: '聊天记录', size: 'h', how: 'scroll',
          css: `${SCROLL_CSS}
.x .feed{position:absolute;left:10px;right:10px;top:10px;will-change:transform;transform:translateY(var(--y,0px))}
.x .msg{display:flex;margin-bottom:5px}
.x .msg.me{justify-content:flex-end}
.x .msg span{max-width:80%;padding:6px 10px;border-radius:13px 13px 13px 4px;font-size:12px;line-height:1.45;background:color-mix(in srgb,var(--fg) 10%,var(--bg))}
.x .msg.me span{border-radius:13px 13px 4px 13px;background:var(--fg);color:var(--bg)}
${LOAD_CSS}${VEIL_CSS}`,
          html: '<div class="feed"><div class="load"><i></i>加载更多消息…</div></div>' + VEIL_B + SCROLL,
          js(root, api) {
            const script = [
              [0, '帮我给按钮加个悬停效果'], [1, '加好了,顺手做了磁性吸附。'], [0, '过渡能再快一点吗?'], [1, '从 600ms 调到 120ms。'], [0, '手机上没有悬停怎么办?'], [1, '触屏改成了按压缩放。'],
              [0, '滚动效果也帮我看看'], [1, '列表加了滚动显现,滚到才出现。'], [0, '卡片记得能吸附对齐'], [1, '用滚动吸附做了整屏对齐。'],
              [0, '顶部再显示一下阅读进度'], [1, '加了一条随滚动填充的进度条。'], [0, '很好,就这样。'],
              [1, '回到顶部的按钮也加好了。'], [0, '底部再来一条横向滚动'], [1, '故事卡做好了,松手自动对齐。'],
            ];
            const loader = api.q('.load'), feed = api.q('.feed');
            const msg = (it) => {
              const el = document.createElement('div');
              el.className = 'msg' + (it[0] ? ' me' : '');
              el.innerHTML = '<span>' + it[1] + '</span>';
              return el;
            };
            let k = 0;
            const add = (n) => {
              const out = [];
              for (let i = 0; i < n && k < script.length; i++, k++) { const el = msg(script[k]); feed.insertBefore(el, loader); out.push(el); }
              return out;
            };
            add(6);
            endless(api, { max: 3, make: () => add(3), reset: () => { k = 6; } });
          },
        },
      ],
    },
  ]);
})();

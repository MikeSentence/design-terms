/*! 布局类示例:缩小的页面或界面。--paper 做界面底、--ink 做字,里面的区块用 --bg / --b2 / --fg。
 *  页面窗口 .win 浮在色块上,四周留出边距:左下角要留给示例小标签(它的颜色是 --fg,只在 --bg 上读得清)。 */
(function () {
  const VC = (window.VC = window.VC || {});

  /* ---------- 小工具 ---------- */
  const photo = (name, cls, pos) => '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + VC.img(name) + '" alt=""' + (pos ? ' style="object-position:' + pos + '"' : '') + '>';
  const CHROME = '<div class="chrome"><i></i><i></i><i></i><span></span></div>';

  /* 页面窗口:盖住除左下标签以外的区域。ghost 路线里的 wp() 用的就是这组几何 */
  const WIN = '.x .win{position:absolute;left:3.4cqw;right:3.4cqw;top:9px;bottom:30px;overflow:hidden;border-radius:8px;background:var(--paper);color:var(--ink);box-shadow:0 10px 22px color-mix(in srgb,#000 24%,transparent)}' +
    '.x .chrome{position:absolute;left:0;right:0;top:0;z-index:2;height:15px;display:flex;align-items:center;gap:3px;padding:0 7px;background:color-mix(in srgb,var(--ink) 7%,var(--paper))}' +
    '.x .chrome i{width:4px;height:4px;border-radius:50%;background:color-mix(in srgb,var(--ink) 30%,var(--paper))}' +
    '.x .chrome span{flex:1;height:7px;margin-left:6px;border-radius:99px;background:color-mix(in srgb,var(--ink) 10%,var(--paper))}';

  /* 窗口内的点(比例坐标)换算成瓦片坐标 */
  const wp = (fx, fy) => (w, h) => [0.034 * w + fx * 0.932 * w, 9 + fy * (h - 39)];

  const BTN = '.x .btn{display:inline-flex;align-items:center;justify-content:center;padding:4px 10px;border-radius:99px;font-size:12px;font-weight:700;line-height:1.2;white-space:nowrap;color:var(--paper);background:var(--ink)}';
  const IMG = '.x img{display:block;object-fit:cover}';

  const SVG = '.x svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}';
  const ICONS = {
    plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', pen: 'M4 20h16M5 16L16 5l3 3L8 19z',
    cam: 'M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4zM12 16a3 3 0 100-6 3 3 0 000 6', mic: 'M12 4a3 3 0 013 3v5a3 3 0 01-6 0V7a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v3.5',
    menu: 'M4 7h16M4 12h16M4 17h10', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7',
    home: 'M4 11l8-7 8 7v9H4zM10 20v-5h4v5', compass: 'M12 21a9 9 0 100-18 9 9 0 000 18zM15 9l-2 5-4 1 2-5z',
    route: 'M6 16V9a3 3 0 013-3h7M6 16a2 2 0 100-4 2 2 0 000 4zM19 9a2 2 0 100-4 2 2 0 000 4z', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM5 20a7 7 0 0114 0',
    link: 'M10 14a4 4 0 010-6l2-2a4 4 0 016 6l-1 1M14 10a4 4 0 010 6l-2 2a4 4 0 01-6-6l1-1', star: 'M12 4l2.5 5 5.5.8-4 3.8 1 5.4-5-2.6-5 2.6 1-5.4-4-3.8 5.5-.8z',
    chat: 'M4 5h16v11H9l-5 4z', filter: 'M4 6h16M7 12h10M10 18h4', search: 'M10 16a6 6 0 100-12 6 6 0 000 12zM15 15l5 5',
  };
  const icon = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[n] + '"/></svg>';
  /* 响应网格「拖动右边缘」里把手的三处落点:初始宽度、最宽、最窄(都随瓦片宽度变) */
  const edge0 = (w, h) => wp(0.4 + 7 / (0.932 * w), 0.5)(w, h), edge1 = (w, h) => wp(1 - 20 / (0.932 * w), 0.5)(w, h), edge2 = (w, h) => wp(37 / (0.932 * w), 0.5)(w, h);
  /* 悬浮按钮在窗口右下角:fx 随瓦片宽度变,所以写成函数 */
  const fabAt = (w, h) => { const big = h > 200, b = big ? 12 : 6, r = big ? 18 : 15; return wp(1 - (b + r) / (0.932 * w), (h - 39 - b - r) / (h - 39))(w, h); };
  /* 页面里的一行行文字 */
  const LINES = '.x .ln{display:flex;align-items:center;gap:6px;margin:0 8px;padding:5px 2px}.x .ln+.ln{border-top:1px solid color-mix(in srgb,var(--ink) 10%,var(--paper))}' +
    '.x .ln i{flex:none;width:22px;height:18px;border-radius:3px;background:var(--b2)}.x .ln:nth-child(2n) i{background:var(--bg)}' +
    '.x .ln span{display:block;height:5px;border-radius:3px;background:color-mix(in srgb,var(--ink) 26%,var(--paper))}';

  const LN = '<div class="ln"><i></i><span style="width:58%"></span></div><div class="ln"><i></i><span style="width:84%"></span></div><div class="ln"><i></i><span style="width:46%"></span></div>';

  /* 幽灵光标要去点的几处控件:位置都随瓦片宽度变 */
  const sheetBtn = (w, h) => wp(1 - 31 / (0.932 * w), 0.58)(w, h);   /* 「分享」按钮 */
  const grab1 = wp(0.5, 0.489), grab2 = wp(0.5, 0.13);               /* 底部面板半屏、全屏时的把手 */
  const burgerAt = (w, h) => wp(19 / (0.932 * w), 0.172)(w, h);      /* 左上角的菜单键 */
  const fltAt = (w, h) => wp(1 - 27 / (0.932 * w), 0.403)(w, h);     /* 右上角的「筛选」 */

  /* 颜色是不是深色(给导航条配色用) */
  function isDark(c) {
    const t = String(c).trim(), hex = t[0] === '#';
    const v = hex ? (t.length === 4 ? t.slice(1).split('').map((k) => parseInt(k + k, 16)) : [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16))) : (t.match(/[\d.]+/g) || [0, 0, 0]);
    return (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]) < 128;
  }
  /* 粘性导航的导航条:--fg 是深色就用纸色导航,否则用墨色导航。
   *  瓦片右上角的操作提示用的就是 --fg 这种字色,它压在导航条上,这样才一定读得清 */
  function navTone(api, root) {
    let last = null;
    api.tick(() => { const c = api.var('--fg'); if (c !== last) { last = c; root.classList.toggle('lite', isDark(c)); } });
  }

  /* 幽灵光标的路线:keys 是 [u, 取点函数(w,h)->[x,y]],段内平滑插值 */
  function route(keys) {
    return (u, w, h) => {
      let a = keys[0], b = keys[0];
      for (let i = 1; i < keys.length; i++) { if (u < keys[i][0]) { b = keys[i]; break; } a = keys[i]; b = keys[i]; }
      if (a === b) return a[1](w, h);
      const k = (u - a[0]) / (b[0] - a[0]), e = k * k * (3 - 2 * k), p = a[1](w, h), q = b[1](w, h);
      return [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e];
    };
  }

  VC.register('layout', [
    {
      id: 'masonry', zh: '瀑布流布局', en: 'Masonry Layout', desc: 'Pinterest 风格网格',
      demos: [
        {
          /* 新卡片永远落到最矮的一列;放不下时,最高的那几列把顶上的卡片顶出去 */
          label: '画板', size: 't',
          css: WIN + '.x .board{position:absolute;left:0;right:0;top:15px;bottom:0}' +
            '.x .card{position:absolute;left:0;top:0;border-radius:5px;overflow:hidden;will-change:transform;transition:transform .55s cubic-bezier(.2,.8,.2,1),opacity .3s ease,scale .5s cubic-bezier(.2,1.5,.4,1)}' +
            '.x .board.jump .card{transition:none}' +
            '.x .card.pop{scale:.3;opacity:0}.x .card.gone{opacity:0}' +
            '.x .card.txt{padding:5px 7px;font-size:12px;line-height:1.3;color:var(--fg);background:var(--bg)}' +
            '.x .card.txt.b{background:var(--b2);color:var(--f2)}' +
            '.x .card.txt b{display:block;font-weight:800}.x .card.txt span{display:block;opacity:.8}' +
            '.x .card.pic{background:color-mix(in srgb,var(--ink) 8%,var(--paper))}' +
            '.x .card.pic img{display:block;width:100%;height:calc(100% - 18px);object-fit:cover}' +
            '.x .card.pic figcaption{padding:2px 6px 0;font-size:12px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
            '.x .card.fresh::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 2px var(--acc);animation:masonry-flash 1.1s ease-out forwards}' +
            '@keyframes masonry-flash{0%,35%{opacity:1}100%{opacity:0}}',
          html: '<div class="win">' + CHROME + '<div class="board"></div></div>',
          js(root, api) {
            const board = api.q('.board'), P = 6, G = 5;
            const pic = (name, cap, low) => '<img src="' + VC.img(name) + '" alt="" style="object-position:50% ' + (low ? 82 : 14) + '%"><figcaption>' + cap + '</figcaption>';
            const txt = (b, title, desc) => '<b>' + title + '</b>' + (desc ? '<span>' + desc + '</span>' : '');
            const PINS = [
              { c: 'pic', h: () => Math.round(cw * .5) + 18, html: () => pic('lake', '高山湖的日出', 0) },
              { c: 'txt', h: () => 42, html: () => txt(0, '配色', '暮色粉与雾蓝') },
              { c: 'txt b', h: () => 27, html: () => txt(1, '版式') },
              { c: 'pic', h: () => Math.round(cw * .4) + 18, html: () => pic('town', '小城的清晨', 1) },
              { c: 'txt b', h: () => 42, html: () => txt(1, '留白', '占到四成') },
              { c: 'txt', h: () => 27, html: () => txt(0, '字体') },
              { c: 'pic', h: () => Math.round(cw * .56) + 18, html: () => pic('lake', '湖面的倒影', 1) },
              { c: 'txt', h: () => 42, html: () => txt(0, '节奏', '大图配短句') },
            ];
            const cols = [[], [], []];
            let cw = 100, n = 0, acc = -0.4, ready = false;
            const colH = (list) => list.reduce((s, c) => s + c.h + G, -G);
            const avail = () => board.clientHeight - P * 2;
            function paint() {
              cols.forEach((list, k) => {
                let y = P;
                list.forEach((c) => { c.el.style.transform = 'translate(' + (P + k * (cw + G)) + 'px,' + y + 'px)'; y += c.h + G; });
              });
            }
            function trim() {
              cols.forEach((list, k) => {
                while (list.length > 1 && colH(list) > avail()) {
                  const c = list.shift();
                  c.el.style.transform = 'translate(' + (P + k * (cw + G)) + 'px,' + (P - c.h - G) + 'px)';
                  c.el.classList.add('gone');
                  api.after(650, () => c.el.remove());
                }
              });
            }
            function push(fresh) {
              const hs = cols.map(colH), k = hs.indexOf(Math.min.apply(null, hs)), pin = PINS[n++ % PINS.length];
              const el = document.createElement('div'), h = pin.h();
              el.className = 'card ' + pin.c; el.innerHTML = pin.html();
              el.style.height = h + 'px'; el.style.width = cw + 'px';
              cols[k].push({ el, h, pin });
              board.appendChild(el);
              if (fresh) { el.classList.add('pop'); void el.offsetWidth; el.classList.remove('pop'); el.classList.add('fresh'); }
              trim(); paint();
            }
            /* 卡片建好时还没挂到页面上,量不到尺寸:等第一次 onResize 再铺满 */
            function fit() {
              if (!board.clientWidth) return;
              cw = (board.clientWidth - P * 2 - G * 2) / 3;
              const first = !ready;
              if (!first) board.classList.add('jump');
              cols.forEach((list) => list.forEach((c) => { c.h = c.pin.h(); c.el.style.height = c.h + 'px'; c.el.style.width = cw + 'px'; }));
              paint();
              if (!first) requestAnimationFrame(() => board.classList.remove('jump'));
              if (first) {
                ready = true;
                for (let i = 0; i < 40; i++) {
                  const hs = cols.map(colH), k = hs.indexOf(Math.min.apply(null, hs)), next = PINS[n % PINS.length].h();
                  if (hs[k] + (cols[k].length ? G : 0) + next > avail()) break;
                  push(false);
                }
              }
            }
            api.onResize(fit);
            api.tick((t, dt) => { if (!ready) return; acc += dt; if (acc >= 1.7) { acc = 0; push(true); } });
          },
        }, {
          /* 照片墙:三列高度各异、底边参差;每个位置的两张照片轮流淡入,墙永远是满的 */
          label: '相册', size: 'h',
          css: WIN + '.x .gal{position:absolute;inset:5px;display:flex;gap:5px}' +
            '.x .gal .col{flex:1;display:grid;gap:4px;align-content:start;overflow:hidden}' +
            '.x .slot{position:relative;overflow:hidden;border-radius:3px}' +
            '.x .slot img{display:block;width:100%;height:100%;object-fit:cover;animation:masonry-swap 5.2s ease-in-out infinite}' +
            '.x .slot img+img{position:absolute;inset:0;animation-name:masonry-swap-r}' +
            '@keyframes masonry-swap{0%,30%{opacity:1}50%,80%{opacity:0}100%{opacity:1}}' +
            '@keyframes masonry-swap-r{0%,30%{opacity:0}50%,80%{opacity:1}100%{opacity:0}}',
          html() {
            const im = (name, pos, d) => '<img src="' + VC.img(name) + '" alt="" style="object-position:' + pos + ';animation-delay:' + d + 's">';
            const slot = (h, d, a, b) => '<div class="slot" style="height:' + h + '">' + im(a[0], a[1], d) + im(b[0], b[1], d) + '</div>';
            return '<div class="win"><div class="gal">' +
              '<div class="col">' + slot('100%', -0.4, ['lake', '22% 50%'], ['town', '30% 50%']) + '</div>' +
              '<div class="col">' + slot('40px', -1.9, ['town', '50% 40%'], ['lake', '50% 100%']) + slot('27px', -3.3, ['lake', '80% 100%'], ['town', '20% 90%']) + '</div>' +
              '<div class="col">' + slot('26px', -4.4, ['lake', '62% 18%'], ['town', '70% 6%']) + slot('35px', -2.6, ['town', '50% 96%'], ['lake', '50% 4%']) + '</div></div></div>';
          },
        }, {
          /* 同一批卡片在「等高网格」和「瀑布流」之间来回切,看卡片怎样自己找空位 */
          label: '对比网格', size: 'h',
          css: WIN + '.x .tag{position:absolute;left:5px;top:4px;padding:2px 8px;border-radius:99px;font-size:12px;line-height:1.3;color:var(--paper);background:var(--ink)}' +
            '.x .board{position:absolute;left:5px;right:5px;top:28px;bottom:5px}' +
            '.x .card{position:absolute;left:0;top:0;padding:3px 6px 0;border-radius:4px;font-size:12px;font-weight:800;line-height:1.1;color:var(--fg);background:var(--bg);white-space:nowrap;overflow:hidden;' +
            'transition:transform .7s cubic-bezier(.5,0,.15,1),height .7s cubic-bezier(.5,0,.15,1)}' +
            '.x .card:nth-child(3n+2){background:var(--b2);color:var(--f2)}' +
            '.x .card:nth-child(3n){background:var(--ink);color:var(--paper)}',
          html: '<div class="win"><span class="tag">瀑布流</span><div class="board">' + ['配色', '版式', '字体', '留白', '节奏', '图片'].map((s) => '<div class="card">' + s + '</div>').join('') + '</div></div>',
          js(root, api) {
            const board = api.q('.board'), tag = api.q('.tag'), els = api.qa('.card'), G = 4, NAT = [28, 16, 22, 30, 16, 24];
            let mode = '';
            function place(m) {
              const cw = (board.clientWidth - G * 2) / 3, hs = [0, 0, 0];
              els.forEach((el, i) => {
                let k, y, h = NAT[i];
                if (m === 'm') {
                  k = hs.indexOf(Math.min.apply(null, hs)); y = hs[k]; hs[k] += h + G;
                } else {
                  k = i % 3; const r = Math.floor(i / 3), rh = Math.max.apply(null, NAT.slice(r * 3, r * 3 + 3));
                  y = r * (rh + G); h = rh;
                }
                el.style.height = h + 'px'; el.style.width = cw + 'px';
                el.style.transform = 'translate(' + (k * (cw + G)) + 'px,' + y + 'px)';
              });
            }
            api.onResize(() => place(mode));
            api.tick((t) => {
              const m = (t % 3.8) < 1.9 ? 'm' : 'g';
              if (m === mode) return;
              mode = m; tag.textContent = m === 'm' ? '瀑布流' : '等高网格'; place(m);
            });
          },
        },
      ],
    },
  ]);
  VC.register('layout', [
    {
      id: 'split-screen', zh: '分屏', en: 'Split Screen', desc: '分割视图',
      demos: [
        {
          /* 左图右文各占一半,两边同时换内容 */
          label: '图文各半', size: 'w',
          css: WIN + BTN + IMG + '.x .split{position:absolute;inset:15px 0 0;display:flex}' +
            '.x .half{position:relative;flex:1;min-width:0;overflow:hidden}' +
            '.x .half+.half{border-left:3px solid var(--paper)}' +
            '.x .pic img{position:absolute;inset:0;width:100%;height:100%;animation:split-screen-fade 6.4s ease-in-out infinite,split-screen-zoom 4s linear infinite alternate}' +
            '.x .pic img+img{animation-delay:-3.2s,-2s}' +
            '.x .txt .slide{position:absolute;inset:8px 12px;animation:split-screen-fade 6.4s ease-in-out infinite}' +
            '.x .txt .slide+.slide{animation-delay:-3.2s}' +
            '.x .slide small{display:block;font-size:12px;opacity:.65}' +
            '.x .slide h2{margin-top:1px;font-size:16px;line-height:1.2;font-weight:900;white-space:nowrap}' +
            '.x .slide .btn{position:absolute;left:0;bottom:0}' +
            '@keyframes split-screen-fade{0%,38%{opacity:1}46%,94%{opacity:0}100%{opacity:1}}' +
            '@keyframes split-screen-zoom{from{transform:scale(1)}to{transform:scale(1.18)}}',
          html: '<div class="win">' + CHROME + '<div class="split">' +
            '<div class="half pic">' + photo('lake') + photo('town') + '</div>' +
            '<div class="half txt"><div class="slide"><small>山野</small><h2>去山里住两天</h2><span class="btn">查看路线</span></div>' +
            '<div class="slide"><small>小城</small><h2>在河边醒来</h2><span class="btn">看看老街</span></div></div></div></div>',
        }, {
          /* 上半张图从上面盖下来,下半块字从下面顶上来,在中线会合 */
          label: '上下分割', size: 'h',
          css: WIN + BTN + '.x .stack{position:absolute;inset:15px 0 0}' +
            '.x .part{position:absolute;left:0;right:0;height:calc(50% + 1.5px);overflow:hidden}' +
            '.x .part.pic{top:0;animation:split-screen-down 5.2s cubic-bezier(.3,0,.2,1) infinite}' +
            '.x .part.txt{bottom:0;background:color-mix(in srgb,var(--bg) 16%,var(--paper));animation:split-screen-up 5.2s cubic-bezier(.3,0,.2,1) infinite}' +
            '.x .part img{width:100%;height:100%;animation:split-screen-pan 3s linear infinite alternate}' +
            '.x .part.txt div{position:absolute;left:10px;right:10px;top:50%;translate:0 -50%;display:flex;align-items:center;justify-content:space-between;gap:6px}' +
            '.x .part.txt b{font-size:13px;font-weight:900;white-space:nowrap}' +
            '@keyframes split-screen-pan{from{transform:scale(1)}to{transform:scale(1.26)}}' +
            '@keyframes split-screen-down{0%,56%{transform:none}70%,80%{transform:translateY(-62%)}96%,100%{transform:none}}' +
            '@keyframes split-screen-up{0%,56%{transform:none}70%,80%{transform:translateY(62%)}96%,100%{transform:none}}',
          html: '<div class="win">' + CHROME + '<div class="stack"><div class="part pic">' + photo('town') + '</div>' +
            '<div class="part txt"><div><b>山与城之间</b><span class="btn">出发</span></div></div></div></div>',
        }, {
          /* 分割线跟着指针走:左边的照片被裁掉多少,右边的文字就长出多少 */
          label: '拖动分割线', size: 'h', how: 'drag',
          css: WIN + '.x .panes{position:absolute;inset:15px 0 0;--sx:50%}' +
            '.x .panes img{position:absolute;left:0;top:0;width:100%;height:100%;clip-path:inset(0 calc(100% - var(--sx)) 0 0)}' +
            '.x .panes .txt{position:absolute;left:var(--sx);right:0;top:0;bottom:0;padding:7px 9px;overflow:hidden;font-size:12px;line-height:1.35}' +
            '.x .panes .txt b{display:block;margin-bottom:1px;font-size:13px;font-weight:900;white-space:nowrap}' +
            '.x .bar{position:absolute;top:0;bottom:0;left:var(--sx);width:14px;margin-left:-7px;cursor:col-resize;touch-action:none}' +
            '.x .bar::before{content:"";position:absolute;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--ink)}' +
            '.x .bar i{position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--ink);box-shadow:0 0 0 2px var(--paper)}',
          html: '<div class="win">' + CHROME + '<div class="panes">' + photo('lake') +
            '<div class="txt"><b>高山湖</b>日出前,湖面像镜子。</div><div class="bar"><i></i></div></div></div>',
          ghost: {
            period: 5200,
            at: route([[0, wp(.64, .86)], [.14, wp(.5, .58)], [.3, wp(.34, .58)], [.36, wp(.34, .58)], [.52, wp(.64, .58)], [.58, wp(.64, .58)], [.74, wp(.5, .58)], [.8, wp(.5, .58)], [1, wp(.64, .86)]]),
            down: (u) => (u >= .15 && u < .3) || (u >= .36 && u < .52) || (u >= .58 && u < .74),
          },
          js(root, api) {
            const panes = api.q('.panes');
            let drag = false;
            const follow = () => {
              const sr = api.root.getBoundingClientRect(), r = panes.getBoundingClientRect();
              const k = Math.max(.3, Math.min(.68, (api.pointer.x + sr.left - r.left) / r.width));
              panes.style.setProperty('--sx', (k * 100).toFixed(2) + '%');
            };
            api.on(api.root, 'pointerdown', (e) => { if (e.target.closest('.bar')) { drag = true; follow(); } });
            api.on(api.root, 'pointerup', () => { drag = false; });
            api.tick(() => { if (drag && api.pointer.in) follow(); });
          },
        },
      ],
    }, {
      id: 'asymmetric', zh: '非对称布局', en: 'Asymmetric Layout', desc: '刻意的不对称',
      demos: [
        {
          /* 两栏宽窄差到 1 : 4,并在 1 : 4 与 2 : 3 之间来回换 */
          label: '大小两栏', size: 'h',
          css: WIN + IMG + '.x .cols{position:absolute;inset:15px 0 0;display:flex;gap:4px;padding:6px;--a:20%}' +
            '.x.wide .cols{--a:40%}' +
            '.x .side{position:relative;flex:none;width:var(--a);border-radius:5px;padding:7px 6px;display:grid;gap:5px;align-content:start;background:var(--ink);transition:width .8s cubic-bezier(.6,0,.2,1)}' +
            '.x .side i{display:block;height:4px;border-radius:2px;background:color-mix(in srgb,var(--paper) 50%,transparent)}' +
            '.x .side i:first-child{width:60%;background:var(--paper)}' +
            '.x .main{position:relative;flex:1;min-width:0;border-radius:5px;overflow:hidden}' +
            '.x .main img{position:absolute;inset:0;width:100%;height:100%;animation:asymmetric-zoom 4s linear infinite alternate}' +
            '.x .main b{position:absolute;left:8px;bottom:6px;padding:2px 7px;border-radius:4px;font-size:12px;font-weight:800;color:var(--paper);background:var(--ink)}' +
            '.x .ratio{position:absolute;right:8px;top:19px;padding:1px 6px;border-radius:99px;font-size:12px;line-height:1.4;color:var(--paper);background:var(--ink)}' +
            '@keyframes asymmetric-zoom{from{transform:scale(1)}to{transform:scale(1.18)}}',
          html: '<div class="win">' + CHROME + '<div class="cols"><aside class="side"><i></i><i></i><i></i></aside>' +
            '<div class="main">' + photo('town') + '<b>山与城之间</b></div></div><span class="ratio">1 : 4</span></div>',
          js(root, api) {
            const tag = api.q('.ratio');
            api.tick((t) => { const k = (t % 4.4) < 2.2; root.classList.toggle('wide', k); tag.textContent = k ? '2 : 3' : '1 : 4'; });
          },
        }, {
          /* 标题压在图片的角上,说明文字退到另一侧的下角 */
          label: '错位图文', size: 'h',
          css: WIN + IMG + '.x .edi{position:absolute;inset:15px 0 0}' +
            '.x .edi img{position:absolute;left:8px;top:7px;width:58%;height:44px;border-radius:4px;animation:asymmetric-slow 4s linear infinite alternate}' +
            '.x .edi h2{position:absolute;left:34%;top:30px;margin:0;padding:1px 6px;font-size:16px;line-height:1.2;font-weight:900;white-space:nowrap;background:var(--paper);animation:asymmetric-in 5.4s cubic-bezier(.3,0,.2,1) infinite}' +
            '.x .edi small{position:absolute;right:8px;bottom:5px;font-size:12px;opacity:.7;animation:asymmetric-in 5.4s cubic-bezier(.3,0,.2,1) infinite .18s}' +
            '@keyframes asymmetric-in{0%,56%{opacity:1;transform:none}70%,80%{opacity:0;transform:translateX(14px)}96%,100%{opacity:1;transform:none}}' +
            '@keyframes asymmetric-slow{from{transform:scale(1)}to{transform:scale(1.18)}}',
          html: '<div class="win">' + CHROME + '<div class="edi">' + photo('lake') + '<h2>山野之间</h2><small>风光摄影　04</small></div></div>',
        }, {
          /* 大图靠左占满,三张小卡错落着挂在它的右边 */
          label: '大图偏一侧', size: 'w',
          css: WIN + IMG + '.x .big{position:absolute;inset:15px 0 0}' +
            '.x .big>img{position:absolute;left:0;top:0;width:62%;height:100%;animation:asymmetric-grow 4s linear infinite alternate}' +
            '.x .big span{position:absolute;display:grid;place-items:center;padding:0 8px;border-radius:5px;font-size:12px;font-weight:800;white-space:nowrap;color:var(--fg);background:var(--bg);animation:asymmetric-pop 5.4s cubic-bezier(.2,1.3,.4,1) infinite}' +
            '.x .big .c1{left:54%;top:5px;height:21px;animation-delay:.1s}' +
            '.x .big .c2{right:5%;top:29px;height:21px;color:var(--f2);background:var(--b2);animation-delay:.24s}' +
            '.x .big .c3{left:62%;bottom:5px;height:18px;color:var(--paper);background:var(--ink);animation-delay:.38s}' +
            '@keyframes asymmetric-pop{0%,50%{opacity:1;scale:1}62%,80%{opacity:0;scale:.6}92%,100%{opacity:1;scale:1}}' +
            '@keyframes asymmetric-grow{from{transform:scale(1)}to{transform:scale(1.18)}}',
          html: '<div class="win">' + CHROME + '<div class="big">' + photo('town') + '<span class="c1">沿途的小城</span><span class="c2">两张车票</span><span class="c3">周末出发</span></div></div>',
        },
      ],
    }, {
      id: 'hero', zh: '首屏区域', en: 'Hero Section', desc: '主视觉',
      demos: [
        {
          /* 居中的大标题轮换两句,按钮不动;背后两团色慢慢漂 */
          label: '居中标题', size: 'h',
          css: WIN + BTN + '.x .hero{position:absolute;inset:15px 0 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;text-align:center;overflow:hidden}' +
            '.x .hero::before,.x .hero::after{content:"";position:absolute;width:96px;height:96px;border-radius:50%;filter:blur(7px);opacity:.9}' +
            '.x .hero::before{left:-26px;top:-40px;background:var(--bg);animation:hero-drift 3.6s ease-in-out infinite alternate}' +
            '.x .hero::after{right:-30px;bottom:-44px;background:var(--b2);animation:hero-drift 4.4s ease-in-out infinite alternate-reverse}' +
            '.x .lines{position:relative;height:21px;width:100%}' +
            '.x .lines h1{position:absolute;inset:0;font-size:16px;line-height:1.3;font-weight:900;white-space:nowrap;animation:hero-fade 5.6s ease-in-out infinite}' +
            '.x .lines h1+h1{animation-delay:-2.8s}' +
            '.x .hero .btn{position:relative}' +
            '@keyframes hero-fade{0%,40%{opacity:1;transform:none}48%,94%{opacity:0;transform:translateY(-5px)}100%{opacity:1;transform:none}}' +
            '@keyframes hero-drift{from{transform:translate(0,0)}to{transform:translate(34px,22px)}}',
          html: '<div class="win">' + CHROME + '<div class="hero"><div class="lines"><h1>让想法先落地</h1><h1>把灵感做成界面</h1></div><span class="btn">开始创作</span></div></div>',
        }, {
          /* 文字从左滑入,图片从右向左擦出来 */
          label: '左文右图', size: 'h',
          css: WIN + BTN + IMG + '.x .hero{position:absolute;inset:15px 0 0;display:flex}' +
            '.x .hero .copy{flex:1;min-width:0;padding:8px 6px 8px 9px}' +
            '.x .copy small{display:block;font-size:12px;opacity:.65;animation:hero-in 5.2s cubic-bezier(.2,.8,.2,1) infinite}' +
            '.x .copy h1{margin:1px 0 6px;font-size:14px;line-height:1.2;font-weight:900;white-space:nowrap;animation:hero-in 5.2s cubic-bezier(.2,.8,.2,1) infinite .08s}' +
            '.x .copy .btn{padding:3px 9px;animation:hero-in 5.2s cubic-bezier(.2,.8,.2,1) infinite .16s}' +
            '.x .hero .pic{position:relative;flex:none;width:40%;overflow:hidden}' +
            '.x .hero .pic img{position:absolute;left:0;top:0;width:100%;height:100%;animation:hero-grow 3s linear infinite alternate}' +
            '@keyframes hero-in{0%,56%{opacity:1;transform:none}70%,80%{opacity:0;transform:translateX(-10px)}96%,100%{opacity:1;transform:none}}' +
            '@keyframes hero-grow{from{transform:scale(1)}to{transform:scale(1.18)}}',
          html: '<div class="win">' + CHROME + '<div class="hero"><div class="copy"><small>设计工具</small><h1>让想法先落地</h1><span class="btn">免费开始</span></div>' +
            '<div class="pic">' + photo('lake') + '</div></div></div>',
        }, {
          /* 照片铺满整块色块,盖一层纸色让它变淡,底部化进色块里(示例标签要留在 --bg 上才读得清) */
          label: '全屏背景', size: 't',
          css: BTN + IMG + '.x .full{position:absolute;inset:0;overflow:hidden;color:var(--ink)}' +
            '.x .full img{position:absolute;inset:0;width:100%;height:100%;animation:hero-roam 9s linear infinite alternate}' +
            '.x .full::before{content:"";position:absolute;inset:0;background:color-mix(in srgb,var(--paper) 64%,transparent)}' +
            '.x .full::after{content:"";position:absolute;left:0;right:0;bottom:0;height:34%;background:linear-gradient(transparent,var(--bg))}' +
            '.x .copy{position:absolute;left:0;right:0;top:14%;text-align:center}' +
            '.x .copy small,.x .copy h1,.x .copy .btn{animation:hero-rise 5.6s cubic-bezier(.2,.8,.2,1) infinite}' +
            '.x .copy small{display:block;font-size:12px;font-weight:700}' +
            '.x .copy h1{margin:5px 0 9px;font-size:clamp(16px,7cqw,26px);line-height:1.15;font-weight:900;animation-delay:.1s}' +
            '.x .copy .btn{animation-delay:.2s}' +
            '@keyframes hero-rise{0%,56%{opacity:1;transform:none}70%,80%{opacity:0;transform:translateY(10px)}96%,100%{opacity:1;transform:none}}' +
            '@keyframes hero-roam{from{transform:scale(1)}to{transform:scale(1.16)}}',
          html: '<div class="full">' + photo('town') + '<div class="copy"><small>周末去哪儿</small><h1>去山里住两天</h1><span class="btn">看看路线</span></div></div>',
        },
      ],
    },
  ]);
  VC.register('layout', [
    {
      id: 'sticky-nav', zh: '粘性导航', en: 'Sticky Navigation', desc: '固定导航',
      demos: [
        {
          /* 用真正的 position: sticky:窗口自己就是滚动容器,内容从导航条下面钻过去 */
          label: '吸顶导航', size: 'w', how: 'scroll',
          css: WIN + IMG + '.x .page{position:absolute;inset:0;overflow:auto;border-radius:8px}' +
            '.x .nav{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:9px;height:23px;padding:0 60px 0 10px;color:var(--paper);background:var(--ink);box-shadow:0 2px 6px color-mix(in srgb,#000 24%,transparent)}' +
            '.x.lite .nav{color:var(--ink);background:var(--paper);box-shadow:0 1px 0 color-mix(in srgb,var(--ink) 30%,var(--paper)),0 3px 8px color-mix(in srgb,#000 10%,transparent)}' +
            '.x .nav b{margin-right:auto;font-size:12px;font-weight:800}.x .nav span{font-size:12px;opacity:.78}' +
            '.x .post{display:grid;grid-template-columns:40px 1fr;gap:7px;align-items:center;padding:5px 9px}' +
            '.x .post+.post{border-top:1px solid color-mix(in srgb,var(--ink) 10%,var(--paper))}' +
            '.x .post i{display:block;width:40px;height:30px;border-radius:3px;overflow:hidden}' +
            '.x .post i img{width:100%;height:100%}' +
            '.x .post b{display:block;font-size:12px;font-weight:800}.x .post small{display:block;font-size:12px;opacity:.65}' +
            '.x .p1{background:var(--bg)}.x .p2{background:var(--b2)}.x .p3{background:var(--ink)}',
          html() {
            const POSTS =[['高山湖的日出', '徒步　2 小时', 'lake', '50% 20%'], ['雾中的小城', '自驾　周末', 'p2'], ['湖面的倒影', '摄影　清晨', 'lake', '50% 85%'],
              ['山脊线', '徒步　6 小时', 'p1'], ['河边的早市', '城市漫步', 'town', '50% 100%'], ['云海', '摄影　日出', 'p3'],
              ['最后一班渡船', '随笔', 'town', '50% 30%'], ['营地的灯', '装备　清单', 'p2']];
            return '<div class="win"><div class="page" data-scroll><div class="nav"><b>山野志</b><span>路线</span><span>装备</span><span>关于</span></div>' +
              POSTS.map((a) => {
                const pic = a[2][0] !== 'p';
                return '<div class="post"><i' + (pic ? '' : ' class="' + a[2] + '"') + '>' + (pic ? '<img src="' + VC.img(a[2]) + '" alt="" style="object-position:' + a[3] + '">' : '') +
                  '</i><div><b>' + a[0] + '</b><small>' + a[1] + '</small></div></div>';
              }).join('') + '</div></div>';
          },
          js(root, api) { navTone(api, root); },
        }, {
          /* 没吸顶时是带搜索框的高导航;一吸顶就缩成一条细栏 */
          label: '吸顶后收缩', size: 'h', how: 'scroll',
          css: WIN + '.x .page{position:absolute;inset:0;overflow:auto;border-radius:8px}' +
            '.x .nav{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:7px;height:33px;padding:0 60px 0 9px;overflow:hidden;color:var(--paper);background:var(--ink);transition:height .3s cubic-bezier(.3,0,.2,1)}' +
            '.x.lite .nav{color:var(--ink);background:var(--paper);box-shadow:0 1px 0 color-mix(in srgb,var(--ink) 30%,var(--paper)),0 3px 8px color-mix(in srgb,#000 10%,transparent)}' +
            '.x .nav b{font-size:14px;font-weight:900;white-space:nowrap;transition:font-size .3s ease}' +
            '.x .nav .find{flex:1;height:13px;border-radius:99px;background:color-mix(in srgb,var(--ink) 22%,var(--paper));transition:opacity .18s ease}' +
            '.x.stuck .nav{height:17px}.x.stuck .nav b{font-size:12px}.x.stuck .nav .find{opacity:0}' +
            '.x .row{padding:5px 9px}.x .row+.row{border-top:1px solid color-mix(in srgb,var(--ink) 10%,var(--paper))}' +
            '.x .row b{display:block;width:62%;height:7px;border-radius:4px;background:color-mix(in srgb,var(--ink) 72%,var(--paper))}' +
            '.x .row i{display:block;margin-top:4px;width:92%;height:4px;border-radius:3px;background:color-mix(in srgb,var(--ink) 20%,var(--paper))}' +
            '.x .row i+i{width:74%}',
          html: '<div class="win"><div class="page" data-scroll><div class="nav"><b>山野志</b><span class="find"></span></div>' +
            '<div class="row"><b></b><i></i><i></i></div>'.repeat(12) + '</div></div>',
          js(root, api) {
            const sc = api.q('.page');
            api.tick(() => root.classList.toggle('stuck', sc.scrollTop > 26));
            navTone(api, root);
          },
        }, {
          /* 手机页:标签栏吸在窗口底边,上面的卡片照常往上滚 */
          label: '底部标签栏', size: 'h', how: 'scroll',
          css: WIN + SVG + IMG + '.x .page{position:absolute;inset:0;overflow:auto;border-radius:8px}' +
            '.x .tabs{position:sticky;bottom:0;z-index:2;display:grid;grid-template-columns:repeat(4,1fr);height:29px;border-top:1px solid color-mix(in srgb,var(--ink) 10%,var(--paper));' +
            'background:color-mix(in srgb,var(--paper) 90%,transparent);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}' +
            '.x .tabs span{display:grid;place-items:center;align-content:center;gap:1px;font-size:12px;line-height:1.1;color:var(--mut)}' +
            '.x .tabs svg{width:13px;height:13px}.x .tabs .on{color:var(--ink);font-weight:800}' +
            '.x .find{display:flex;align-items:center;gap:5px;height:20px;margin:6px 6px 0;padding:0 8px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap;color:var(--fg);background:var(--bg)}' +
            '.x .find svg{width:13px;height:13px}' +
            '.x .card{position:relative;height:50px;margin:6px 6px 0;border-radius:6px;overflow:hidden}' +
            '.x .card img{width:100%;height:100%}' +
            '.x .card b{position:absolute;left:6px;bottom:4px;padding:1px 6px;border-radius:3px;font-size:12px;font-weight:800;color:var(--paper);background:var(--ink)}' +
            '.x .li{display:flex;align-items:center;gap:7px;margin:0 6px;padding:5px 2px}' +
            '.x .li+.li{border-top:1px solid color-mix(in srgb,var(--ink) 10%,var(--paper))}' +
            '.x .li i{flex:none;width:28px;height:22px;border-radius:3px}.x .li i.a{background:var(--bg)}.x .li i.b{background:var(--b2)}' +
            '.x .li span{font-size:12px;font-weight:700}',
          html: '<div class="win"><div class="page" data-scroll>' +
            '<div class="find">' + icon('search') + '搜索目的地</div><div class="card">' + photo('lake') + '<b>高山湖</b></div>' +
            '<div class="li"><i class="a"></i><span>山脊线　徒步</span></div><div class="li"><i class="b"></i><span>河边的早市</span></div><div class="li"><i class="a"></i><span>最后一班渡船</span></div>' +
            '<div class="tabs"><span class="on">' + icon('home') + '首页</span><span>' + icon('compass') + '发现</span><span>' + icon('route') + '行程</span><span>' + icon('user') + '我的</span></div></div></div>',
        },
      ],
    }, {
      id: 'responsive-grid', zh: '响应式网格', en: 'Responsive Grid', desc: '自适应列数',
      demos: [
        {
          /* 屏幕自己在窄、中、宽之间变,网格靠 auto-fit 自己改列数 */
          label: '窄中宽', size: 'w',
          css: WIN + '.x .cnt{position:absolute;left:0;right:0;top:15px;text-align:center;font-size:12px;font-weight:700;line-height:1.3;white-space:nowrap}' +
            '.x .device{position:absolute;left:0;bottom:6px;height:52px;border-radius:6px;overflow:hidden;background:color-mix(in srgb,var(--ink) 7%,var(--paper));animation:responsive-grid-breathe 6.4s ease-in-out infinite}' +
            '.x .device::before{content:"";position:absolute;left:5px;top:4px;width:10px;height:3px;border-radius:2px;background:color-mix(in srgb,var(--ink) 32%,var(--paper))}' +
            '.x .grid{position:absolute;left:4px;right:4px;top:9px;bottom:4px;display:grid;gap:3px;grid-template-columns:repeat(auto-fit,minmax(23px,1fr));grid-auto-rows:1fr}' +
            '.x .grid i{border-radius:2px;background:var(--bg)}.x .grid i:nth-child(3n+2){background:var(--b2)}.x .grid i:nth-child(3n){background:var(--ink)}' +
            '@keyframes responsive-grid-breathe{0%,8%{width:19%}36%,46%{width:52%}76%,92%{width:94%}100%{width:19%}}',
          html: '<div class="win"><div class="cnt"></div><div class="device"><div class="grid">' + '<i></i>'.repeat(12) + '</div></div></div>',
          js(root, api) {
            const grid = api.q('.grid'), cnt = api.q('.cnt');
            let n = 0;
            api.tick(() => {
              const k = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
              if (k !== n) { n = k; cnt.textContent = (k <= 3 ? '手机' : k <= 8 ? '平板' : '桌面') + '　' + k + ' 列'; }
            });
          },
        }, {
          /* 拖屏幕的右边缘改宽度,列数跟着变 */
          label: '拖动右边缘', size: 'h', how: 'drag',
          css: WIN + '.x .cnt{position:absolute;left:7px;top:4px;font-size:12px;font-weight:700;line-height:1.3;white-space:nowrap}' +
            '.x .device{position:absolute;left:7px;top:22px;bottom:6px;width:40%;border-radius:5px;background:color-mix(in srgb,var(--ink) 7%,var(--paper))}' +
            '.x .device.tug{transition:width .18s ease-out}' +
            '.x .grid{position:absolute;left:4px;right:4px;top:4px;bottom:4px;display:grid;gap:3px;grid-template-columns:repeat(auto-fit,minmax(15px,1fr));grid-auto-rows:1fr}' +
            '.x .grid i{border-radius:2px;background:var(--bg)}.x .grid i:nth-child(3n+2){background:var(--b2)}.x .grid i:nth-child(3n){background:var(--ink)}' +
            '.x .edge{position:absolute;top:0;bottom:0;right:-6px;width:12px;cursor:ew-resize;touch-action:none}' +
            '.x .edge::before{content:"";position:absolute;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;border-radius:2px;background:var(--ink)}' +
            '.x .edge i{position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--ink);box-shadow:0 0 0 2px var(--paper)}',
          html: '<div class="win"><div class="cnt"></div><div class="device"><div class="grid">' + '<i></i>'.repeat(12) + '</div><div class="edge"><i></i></div></div></div>',
          ghost: {
            period: 5200,
            at: route([[0, wp(.78, .9)], [.16, edge0], [.28, edge0], [.5, edge1], [.56, edge1], [.76, edge2], [.82, edge2], [1, wp(.78, .9)]]),
            down: (u) => (u >= .18 && u < .5) || (u >= .56 && u < .76),
          },
          js(root, api) {
            const dev = api.q('.device'), cnt = api.q('.cnt'), grid = api.q('.grid');
            let drag = false, n = 0;
            api.on(api.root, 'pointerdown', (e) => { if (e.target.closest('.edge')) { drag = true; dev.classList.remove('tug'); } });
            api.on(api.root, 'pointerup', () => { drag = false; dev.classList.add('tug'); });
            api.tick(() => {
              if (drag && api.pointer.in) {
                const sr = api.root.getBoundingClientRect(), r = dev.getBoundingClientRect(), w = dev.parentElement.clientWidth;
                dev.style.width = Math.max(30, Math.min(w - 27, api.pointer.x + sr.left - r.left)).toFixed(1) + 'px';
              }
              const k = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
              if (k !== n) { n = k; cnt.textContent = k + ' 列'; }
            });
          },
        }, {
          /* 一把断点标尺:指针扫过手机、平板、桌面三段,下面的网格跟着换列数 */
          label: '断点标尺', size: 'h',
          css: WIN + '.x .cnt{position:absolute;left:7px;top:4px;font-size:12px;font-weight:700;line-height:1.3;white-space:nowrap}' +
            '.x .ruler{position:absolute;left:7px;right:7px;top:32px;height:22px;display:flex;border-radius:4px;overflow:hidden}' +
            '.x .seg{display:grid;place-items:center;font-size:12px;color:var(--f2);background:var(--b2);transition:background-color .25s ease,color .25s ease}' +
            '.x .seg.a{flex:32}.x .seg.b{flex:33;border-left:1px solid var(--paper)}.x .seg.c{flex:35;border-left:1px solid var(--paper)}' +
            '.x .seg.on{color:var(--fg);background:var(--bg);font-weight:800}' +
            '.x .pin{position:absolute;top:21px;left:8%;width:12px;height:10px;translate:-50% 0;background:var(--ink);clip-path:polygon(0 0,100% 0,50% 100%);animation:responsive-grid-sweep 6s ease-in-out infinite}' +
            '.x .grid{position:absolute;left:7px;right:7px;bottom:6px;height:24px;display:grid;gap:3px;grid-template-columns:repeat(var(--n,1),1fr)}' +
            '.x .grid i{border-radius:2px;background:var(--bg)}.x .grid i:nth-child(2n){background:var(--b2)}' +
            '@keyframes responsive-grid-sweep{0%,6%{left:8%}36%,46%{left:48%}76%,90%{left:93%}100%{left:8%}}',
          html: '<div class="win"><div class="cnt"></div><div class="pin"></div><div class="ruler"><span class="seg a">手机</span><span class="seg b">平板</span><span class="seg c">桌面</span></div>' +
            '<div class="grid">' + '<i></i>'.repeat(4) + '</div></div>',
          js(root, api) {
            const pin = api.q('.pin'), ruler = api.q('.ruler'), segs = api.qa('.seg'), cnt = api.q('.cnt');
            const COLS = [1, 2, 4], BP = ['375 px', '820 px', '1280 px'];
            let cur = -1;
            api.tick(() => {
              const r = ruler.getBoundingClientRect(), x = pin.getBoundingClientRect().left + 6 - r.left;
              const k = Math.min(2, Math.max(0, Math.floor(x / r.width * 3)));
              if (k === cur) return;
              cur = k;
              segs.forEach((el, i) => el.classList.toggle('on', i === k));
              api.q('.grid').style.setProperty('--n', COLS[k]);
              cnt.textContent = BP[k] + '　' + COLS[k] + ' 列';
            });
          },
        },
      ],
    }, {
      id: 'fab', zh: '悬浮操作按钮', en: 'Floating Action Button', desc: '悬浮的主要操作按钮',
      demos: [
        {
          /* 指针靠近,一列小按钮带着标签弹出来 */
          label: '悬停展开', size: 't', how: 'hover',
          css: WIN + SVG + '.x .app{position:absolute;inset:15px 0 0}' + LINES +
            '.x .ln span{width:62%}.x .ln:nth-child(2n) span{width:84%}.x .ln:first-child span{width:48%}' +
            '.x .mini{position:absolute;right:12px;bottom:12px;display:grid;justify-items:end;gap:6px}' +
            '.x .it{display:flex;align-items:center;gap:7px;opacity:0;transform:translateY(12px) scale(.6);transform-origin:100% 60%;transition:transform .3s cubic-bezier(.2,1.5,.4,1),opacity .18s ease}' +
            '.x .it i{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;color:var(--bg);background:var(--fg)}' +
            '.x .it svg{width:14px;height:14px}' +
            '.x .it span{padding:3px 8px;border-radius:4px;font-size:12px;font-weight:700;white-space:nowrap;color:var(--paper);background:var(--ink)}' +
            '.x .it:nth-last-child(3) i{color:var(--f2);background:var(--b2)}.x .it:nth-last-child(4) i{color:var(--paper);background:var(--ink)}' +
            '.x .mini.open .it{opacity:1;transform:none}' +
            '.x .it:nth-last-child(2){transition-delay:.02s}.x .it:nth-last-child(3){transition-delay:.07s}.x .it:nth-last-child(4){transition-delay:.12s}' +
            '.x .fab{display:grid;place-items:center;width:36px;height:36px;border:0;border-radius:50%;cursor:pointer;color:var(--bg);background:var(--fg);box-shadow:0 5px 12px color-mix(in srgb,#000 30%,transparent);transition:transform .3s cubic-bezier(.2,1.5,.4,1)}' +
            '.x .fab svg{width:18px;height:18px}.x .mini.open .fab{transform:scale(1.1) rotate(90deg)}',
          html: '<div class="win">' + CHROME + '<div class="app">' + LN + LN + LN + LN + LN + LN +
            '<div class="mini"><div class="it"><span>写笔记</span><i>' + icon('pen') + '</i></div><div class="it"><span>拍一张</span><i>' + icon('cam') + '</i></div><div class="it"><span>录一段</span><i>' + icon('mic') + '</i></div>' +
            '<button class="fab" type="button" aria-label="新建">' + icon('plus') + '</button></div></div></div>',
          ghost: { period: 4600, at: route([[0, wp(.5, .5)], [.28, fabAt], [.64, fabAt], [1, wp(.5, .5)]]) },
          js(root, api) {
            const mini = api.q('.mini');
            api.near('.fab', 52);
            api.tick(() => {
              const r = mini.getBoundingClientRect(), sr = api.root.getBoundingClientRect(), p = api.pointer;
              const inside = p.in && p.x + sr.left >= r.left - 6 && p.x + sr.left <= r.right + 6 && p.y + sr.top >= r.top - 6 && p.y + sr.top <= r.bottom + 6;
              mini.classList.toggle('open', inside || !!api.qa('.fab.is-near').length);
            });
          },
        }, {
          /* 点一下:加号转成叉号,三个小按钮朝左边一字排开 */
          label: '转成叉号', size: 'h', how: 'click',
          css: WIN + SVG + '.x .app{position:absolute;inset:0}' + LINES +
            '.x .app>.ln:first-child{margin-top:6px}' +
            '.x .mini{position:absolute;right:46px;bottom:13px;display:flex;gap:4px}' +
            '.x .mini i{display:grid;place-items:center;width:16px;height:16px;border-radius:50%;color:var(--bg);background:var(--fg);opacity:0;transform:translateX(8px) scale(.5);transform-origin:100% 50%;transition:transform .3s cubic-bezier(.2,1.5,.4,1),opacity .16s ease}' +
            '.x .mini i svg{width:10px;height:10px}.x .mini i:nth-child(2){color:var(--f2);background:var(--b2)}.x .mini i:nth-child(3){color:var(--paper);background:var(--ink)}' +
            '.x .mini.open i{opacity:1;transform:none}' +
            '.x .mini i:nth-last-child(2){transition-delay:.05s}.x .mini i:nth-last-child(3){transition-delay:.1s}' +
            '.x .fab{display:grid;place-items:center;width:30px;height:30px;border:0;border-radius:50%;cursor:pointer;color:var(--bg);background:var(--fg);box-shadow:0 4px 10px color-mix(in srgb,#000 28%,transparent);transition:transform .45s cubic-bezier(.2,1.3,.4,1)}' +
            '.x .fab svg{width:16px;height:16px}.x .mini.open .fab{transform:rotate(225deg)}',
          html: '<div class="win"><div class="app">' + LN + LN + '<div class="mini"><i>' + icon('pen') + '</i><i>' + icon('cam') + '</i><i>' + icon('mic') + '</i>' +
            '<button class="fab" type="button" aria-label="新建">' + icon('plus') + '</button></div></div></div>',
          ghost: { period: 4400, at: route([[0, wp(.4, .4)], [.2, fabAt], [.82, fabAt], [1, wp(.4, .4)]]), click: [.24, .78] },
          js(root, api) { api.tap(() => api.q('.mini').classList.toggle('open')); },
        }, {
          /* 点一下:按钮左边弹出一张快捷操作菜单 */
          label: '快捷菜单', size: 'h', how: 'click',
          css: WIN + SVG + '.x .app{position:absolute;inset:0}' + LINES +
            '.x .app>.ln:first-child{margin-top:6px}' +
            '.x .fab{position:absolute;right:8px;bottom:6px;display:grid;place-items:center;width:30px;height:30px;border:0;border-radius:50%;cursor:pointer;color:var(--bg);background:var(--fg);box-shadow:0 4px 10px color-mix(in srgb,#000 28%,transparent);transition:transform .3s cubic-bezier(.2,1.3,.4,1)}' +
            '.x .fab svg{width:16px;height:16px}.x.on .fab{transform:scale(.9)}' +
            '.x .menu{position:absolute;right:46px;bottom:6px;min-width:52%;padding:3px;border-radius:9px;color:var(--ink);background:var(--paper);box-shadow:0 6px 16px color-mix(in srgb,#000 24%,transparent),0 0 0 1px color-mix(in srgb,var(--ink) 12%,var(--paper));' +
            'opacity:0;transform:translateX(8px) scale(.85);transform-origin:100% 100%;transition:transform .3s cubic-bezier(.2,1.3,.4,1),opacity .16s ease}' +
            '.x.on .menu{opacity:1;transform:none}' +
            '.x .menu span{display:flex;align-items:center;gap:7px;padding:3px 6px;border-radius:5px;font-size:12px;font-weight:700;line-height:1.2;white-space:nowrap}' +
            '.x .menu svg{width:14px;height:14px;flex:none}.x .menu span:first-child{color:var(--fg);background:var(--bg)}' +
            '.x .menu span:nth-child(2){color:var(--f2);background:var(--b2)}',
          html: '<div class="win"><div class="app">' + LN + LN + '<div class="menu"><span>' + icon('plus') + '新建画板</span><span>' + icon('link') + '分享链接</span></div>' +
            '<button class="fab" type="button" aria-label="快捷操作">' + icon('plus') + '</button></div></div>',
          ghost: { period: 4400, at: route([[0, wp(.4, .4)], [.2, fabAt], [.82, fabAt], [1, wp(.4, .4)]]), click: [.24, .78] },
          js(root, api) {
            /* 点按钮开或关,点别处关掉 */
            api.tap((e) => { const hit = e.target.closest('.fab'); root.classList.toggle('on', hit ? !root.classList.contains('on') : false); });
          },
        },
      ],
    },
  ]);

  VC.register('layout', [
    {
      id: 'bottom-sheet', zh: '底部面板', en: 'Bottom Sheet', desc: '底部弹出面板',
      demos: [
        {
          /* 点「分享」,面板从窗口底边升起,后面压一层遮罩;点遮罩收回 */
          label: '分享面板', size: 'w', how: 'click',
          css: WIN + BTN + IMG + SVG + '.x .app{position:absolute;inset:15px 0 0;display:flex;align-items:center;gap:9px;padding:6px 9px}' +
            '.x .app .pic{flex:none;width:58px;height:100%;border-radius:5px}' +
            '.x .app .pic img{width:100%;height:100%}' +
            '.x .app b{display:block;font-size:13px;font-weight:900;white-space:nowrap}.x .app small{display:block;margin-top:1px;font-size:12px;opacity:.65;white-space:nowrap}' +
            '.x .app .btn{margin-left:auto;color:var(--bg);background:var(--fg)}' +
            '.x .veil{position:absolute;inset:15px 0 0;z-index:2;pointer-events:none;background:color-mix(in srgb,#000 48%,transparent);opacity:0;transition:opacity .35s ease}' +
            '.x .sheet{position:absolute;z-index:3;left:0;right:0;bottom:0;height:84%;translate:0 103%;padding:4px 10px;border-radius:12px 12px 0 0;background:var(--paper);color:var(--ink);box-shadow:0 -6px 20px color-mix(in srgb,#000 20%,transparent);transition:translate .45s cubic-bezier(.2,.9,.25,1)}' +
            '.x .sheet::before{content:"";display:block;width:26px;height:3px;margin:0 auto 3px;border-radius:2px;background:color-mix(in srgb,var(--ink) 28%,var(--paper))}' +
            '.x .sheet b{display:block;font-size:12px;font-weight:800}' +
            '.x .row{display:flex;justify-content:space-between;margin-top:3px}' +
            '.x .row span{display:grid;justify-items:center;gap:2px;font-size:12px;line-height:1.2}' +
            '.x .row i{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;color:var(--bg);background:var(--fg)}' +
            '.x .row i svg{width:14px;height:14px}' +
            '.x .row span:nth-child(2) i{color:var(--f2);background:var(--b2)}.x .row span:nth-child(3) i{color:var(--paper);background:var(--ink)}' +
            '.x .row span:nth-child(4) i{color:var(--fg);background:color-mix(in srgb,var(--fg) 40%,var(--paper))}' +
            '.x.on .veil{opacity:1}.x.on .sheet{translate:0 0}',
          html: '<div class="win">' + CHROME + '<div class="app"><div class="pic">' + photo('lake') + '</div><div><b>高山湖的日出</b><small>上周　云南</small></div><span class="btn">分享</span></div>' +
            '<div class="veil"></div><div class="sheet"><b>分享到</b><div class="row"><span><i>' + icon('chat') + '</i>发给朋友</span><span><i>' + icon('star') + '</i>收藏</span><span><i>' + icon('link') + '</i>复制链接</span><span><i>' + icon('cam') + '</i>保存图片</span></div></div></div>',
          ghost: { period: 4800, at: route([[0, wp(.5, .5)], [.18, sheetBtn], [.5, sheetBtn], [.62, wp(.4, .2)], [1, wp(.5, .5)]]), click: [.22, .68] },
          js(root, api) {
            /* 点「分享」打开;打开后点哪里都收回 */
            api.tap((e) => { if (root.classList.contains('on')) root.classList.remove('on'); else if (e.target.closest('.btn')) root.classList.add('on'); });
          },
        }, {
          /* 拖顶上的把手,面板高度跟着手走;松手后吸到半屏或全屏 */
          label: '拖动把手', size: 'h', how: 'drag',
          css: WIN + IMG + '.x .map{position:absolute;inset:0}' +
            '.x .map img{width:100%;height:100%}' +
            '.x .sheet{position:absolute;left:0;right:0;bottom:0;height:58%;display:flex;flex-direction:column;border-radius:12px 12px 0 0;background:var(--paper);color:var(--ink);box-shadow:0 -5px 16px color-mix(in srgb,#000 22%,transparent);transition:height .3s cubic-bezier(.2,.9,.25,1)}' +
            '.x.drag .sheet{transition:none}' +
            '.x .grab{flex:none;height:13px;display:grid;place-items:center;cursor:grab;touch-action:none}' +
            '.x .grab::before{content:"";width:26px;height:3px;border-radius:2px;background:color-mix(in srgb,var(--ink) 32%,var(--paper))}' +
            '.x .sheet b{display:block;padding:0 10px 3px;font-size:12px;font-weight:800;white-space:nowrap}' +
            '.x .sheet ul{flex:1;padding:0 10px;overflow:hidden}' +
            '.x .sheet li{display:flex;align-items:center;gap:6px;padding:3px 0;border-top:1px solid color-mix(in srgb,var(--ink) 10%,var(--paper));font-size:12px;font-weight:700;line-height:1.2;white-space:nowrap}' +
            '.x .sheet li i{flex:none;width:14px;height:14px;border-radius:50%;background:var(--bg)}.x .sheet li:nth-child(2) i{background:var(--b2)}.x .sheet li:nth-child(3) i{background:var(--ink)}.x .sheet li:nth-child(4) i{background:var(--acc)}' +
            '.x .sheet li small{margin-left:auto;opacity:.6;font-weight:400}',
          html: '<div class="win"><div class="map">' + photo('town') + '</div><div class="sheet"><div class="grab"></div><b>附近的好去处</b><ul>' +
            '<li><i></i>高山湖观景台<small>2.4 km</small></li><li><i></i>老街咖啡馆<small>3.1 km</small></li><li><i></i>渡口码头<small>4.8 km</small></li><li><i></i>山脊步道<small>6.5 km</small></li><li><i></i>河畔露营地<small>8.2 km</small></li></ul></div></div>',
          ghost: {
            period: 5400,
            at: route([[0, wp(.14, .2)], [.14, grab1], [.2, grab1], [.4, grab2], [.46, grab2], [.6, grab2], [.66, grab2], [.86, wp(.5, .55)], [1, wp(.14, .2)]]),
            down: (u) => (u >= .2 && u < .46) || (u >= .66 && u < .86),
          },
          js(root, api) {
            const sheet = api.q('.sheet'), win = api.q('.win');
            let drag = false, off = 6.5;
            const set = (k) => { sheet.style.height = k + '%'; };
            api.on(api.root, 'pointerdown', (e) => {
              if (!e.target.closest('.grab')) return;
              const sr = api.root.getBoundingClientRect();
              off = api.pointer.y + sr.top - sheet.getBoundingClientRect().top; drag = true; root.classList.add('drag');
            });
            api.on(api.root, 'pointerup', () => {
              if (!drag) return;
              drag = false; root.classList.remove('drag');
              const h = sheet.offsetHeight / win.clientHeight * 100;
              set(Math.abs(h - 58) < Math.abs(h - 94) ? 58 : 94);
            });
            api.tick(() => {
              if (drag && api.pointer.in) {
                const sr = api.root.getBoundingClientRect(), r = win.getBoundingClientRect();
                set(Math.max(22, Math.min(94, (r.bottom - (api.pointer.y + sr.top - off)) / r.height * 100)).toFixed(1));
              }
            });
          },
        }, {
          /* 半屏与全屏之间来回:半屏只有一首歌,全屏多出播放队列 */
          label: '半屏全屏', size: 'h',
          css: WIN + IMG + '.x .map{position:absolute;inset:0;background:linear-gradient(150deg,var(--b2),var(--bg))}' +
            '.x .sheet{position:absolute;left:0;right:0;bottom:0;height:58%;display:flex;flex-direction:column;padding:0 9px 5px;border-radius:12px 12px 0 0;background:var(--paper);color:var(--ink);box-shadow:0 -5px 16px color-mix(in srgb,#000 22%,transparent);animation:bottom-sheet-lift 4.2s ease-in-out infinite}' +
            '.x .sheet::before{content:"";flex:none;height:11px;background:linear-gradient(color-mix(in srgb,var(--ink) 32%,var(--paper)),color-mix(in srgb,var(--ink) 32%,var(--paper))) center / 26px 3px no-repeat}' +
            '.x .now{display:flex;align-items:center;gap:6px}' +
            '.x .now .art{flex:none;width:30px;height:30px;border-radius:4px;overflow:hidden}.x .now .art img{width:100%;height:100%}' +
            '.x .now b{display:block;font-size:12px;font-weight:800;white-space:nowrap}.x .now small{display:block;font-size:12px;opacity:.65;white-space:nowrap}' +
            '.x .now nav{margin-left:auto;display:flex;gap:4px}' +
            '.x .now nav i{display:block;width:14px;height:14px;border-radius:50%;background:var(--fg)}' +
            '.x .now nav i:nth-child(2){background:var(--b2)}.x .now nav i:nth-child(3){background:var(--ink)}' +
            '.x .bar{flex:none;height:3px;margin:4px 0;border-radius:2px;background:color-mix(in srgb,var(--ink) 14%,var(--paper))}' +
            '.x .bar i{display:block;width:46%;height:100%;border-radius:2px;background:var(--fg)}' +
            '.x .sheet ul{overflow:hidden;padding-top:1px}' +
            '.x .sheet li{display:flex;align-items:center;gap:5px;padding:2px 0;font-size:12px;font-weight:700;line-height:1.2;white-space:nowrap;color:var(--mut)}' +
            '.x .sheet li i{flex:none;width:12px;height:12px;border-radius:3px;background:var(--b2)}.x .sheet li:nth-child(2) i{background:var(--bg)}' +
            '@keyframes bottom-sheet-lift{0%,22%{height:58%}50%,72%{height:94%}100%{height:58%}}',
          html: '<div class="win"><div class="map"></div><div class="sheet"><div class="now"><div class="art">' + photo('lake') + '</div><div><b>山间信号</b><small>周末乐队</small></div><nav><i></i><i></i><i></i></nav></div>' +
            '<div class="bar"><i></i></div><ul><li><i></i>沿着河谷走</li><li><i></i>雾散之前</li></ul></div></div>',
        },
      ],
    }, {
      id: 'drawer', zh: '抽屉', en: 'Drawer', desc: '侧边面板',
      demos: [
        {
          /* 点左上角的菜单键,抽屉从左边滑出,后面压一层遮罩;点遮罩收回 */
          label: '左侧菜单', size: 'w', how: 'click',
          css: WIN + IMG + SVG + '.x .app{position:absolute;inset:0;padding:6px 9px}' +
            '.x .top{display:flex;align-items:center;gap:6px}' +
            '.x .burger{display:grid;place-items:center;width:20px;height:20px;padding:0;border:0;border-radius:4px;cursor:pointer;color:var(--ink);background:color-mix(in srgb,var(--ink) 9%,var(--paper))}' +
            '.x .burger svg{width:14px;height:14px}' +
            '.x .top b{font-size:12px;font-weight:800}' +
            '.x .feed{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:6px}' +
            '.x .feed img,.x .feed i{display:block;width:100%;height:40px;border-radius:4px}' +
            '.x .feed i{display:grid;place-items:center;background:var(--b2);color:var(--f2);font-size:12px;font-weight:800}' +
            '.x .veil{position:absolute;inset:0;z-index:2;pointer-events:none;background:color-mix(in srgb,#000 48%,transparent);opacity:0;transition:opacity .35s ease}' +
            '.x .drawer{position:absolute;z-index:3;left:0;top:0;bottom:0;width:44%;translate:-103% 0;padding:5px 7px 4px;color:var(--paper);background:var(--ink);transition:translate .45s cubic-bezier(.2,.9,.25,1)}' +
            '.x .drawer b{display:block;margin-bottom:3px;padding-left:5px;font-size:13px;font-weight:900;line-height:1.2}' +
            '.x .drawer span{display:flex;align-items:center;gap:6px;margin-bottom:1px;padding:2px 6px;border-radius:5px;font-size:12px;font-weight:700;line-height:1.2;white-space:nowrap}' +
            '.x .drawer svg{width:13px;height:13px}.x .drawer .on{color:var(--bg);background:var(--fg)}' +
            '.x.on .veil{opacity:1}.x.on .drawer{translate:0 0}',
          html: '<div class="win"><div class="app"><div class="top"><button class="burger" type="button" aria-label="菜单">' + icon('menu') + '</button><b>山野志</b></div>' +
            '<div class="feed">' + photo('lake') + photo('town') + '<i>全部路线</i></div></div><div class="veil"></div>' +
            '<div class="drawer"><b>山野志</b><span class="on">' + icon('home') + '首页</span><span>' + icon('route') + '路线</span><span>' + icon('star') + '收藏</span></div></div>',
          ghost: { period: 4800, at: route([[0, wp(.5, .5)], [.16, burgerAt], [.56, burgerAt], [.68, wp(.75, .3)], [1, wp(.5, .5)]]), click: [.2, .72] },
          js(root, api) {
            /* 点菜单键打开;打开后点哪里都收回(菜单键已经被抽屉盖住) */
            api.tap((e) => { if (root.classList.contains('on')) root.classList.remove('on'); else if (e.target.closest('.burger')) root.classList.add('on'); });
          },
        }, {
          /* 点「筛选」,面板从右边滑出,里面是几个筛选项 */
          label: '右侧筛选', size: 'h', how: 'click',
          css: WIN + SVG + '.x .app{position:absolute;inset:0;padding:6px 7px}' +
            '.x .top{display:flex;align-items:center;justify-content:space-between;margin-top:22px}' +
            '.x .top b{font-size:12px;font-weight:800}' +
            '.x .flt{display:grid;place-items:center;height:19px;padding:0 8px;border:0;border-radius:99px;cursor:pointer;font-size:12px;font-weight:700;line-height:1;color:var(--bg);background:var(--fg)}' +
            '.x .res{display:flex;align-items:center;gap:6px;padding:5px 0}.x .res+.res{border-top:1px solid color-mix(in srgb,var(--ink) 10%,var(--paper))}' +
            '.x .res i{flex:none;width:32px;height:22px;border-radius:3px;background:var(--b2)}.x .res:nth-child(3) i{background:var(--bg)}' +
            '.x .res span{font-size:12px;font-weight:700;white-space:nowrap}' +
            '.x .veil{position:absolute;inset:0;z-index:2;pointer-events:none;background:color-mix(in srgb,#000 48%,transparent);opacity:0;transition:opacity .35s ease}' +
            '.x .drawer{position:absolute;z-index:3;right:0;top:0;bottom:0;width:54%;translate:103% 0;padding:5px 7px;background:var(--paper);color:var(--ink);box-shadow:-6px 0 16px color-mix(in srgb,#000 16%,transparent);transition:translate .45s cubic-bezier(.2,.9,.25,1)}' +
            '.x .drawer b{display:flex;align-items:center;gap:5px;margin-bottom:3px;font-size:12px;font-weight:800;white-space:nowrap}.x .drawer b svg{width:13px;height:13px}' +
            '.x .opt{display:flex;align-items:center;gap:6px;margin-bottom:2px;padding:2px 5px;border-radius:4px;font-size:12px;font-weight:700;line-height:1.2;white-space:nowrap}' +
            '.x .opt i{display:grid;place-items:center;flex:none;width:12px;height:12px;border-radius:3px;border:1.5px solid color-mix(in srgb,var(--ink) 55%,var(--paper))}' +
            '.x .opt.on{background:color-mix(in srgb,var(--ink) 8%,var(--paper))}' +
            '.x .opt.on i{border-color:var(--fg);background:var(--fg)}' +
            '.x .opt.on i::after{content:"";width:6px;height:3px;margin-top:-1px;border-left:1.5px solid var(--paper);border-bottom:1.5px solid var(--paper);transform:rotate(-45deg)}' +
            '.x.on .veil{opacity:1}.x.on .drawer{translate:0 0}',
          html: '<div class="win"><div class="app"><div class="top"><b>周末去哪儿</b><button class="flt" type="button">筛选</button></div>' +
            '<div class="res"><i></i><span>高山湖观景台</span></div><div class="res"><i></i><span>老街咖啡馆</span></div><div class="res"><i></i><span>渡口码头</span></div></div><div class="veil"></div>' +
            '<div class="drawer"><b>' + icon('filter') + '筛选</b><div class="opt on"><i></i>徒步可达</div><div class="opt"><i></i>可以自驾</div><div class="opt on"><i></i>适合拍照</div></div></div>',
          ghost: { period: 4800, at: route([[0, wp(.3, .75)], [.16, fltAt], [.5, fltAt], [.62, wp(.2, .6)], [1, wp(.3, .75)]]), click: [.2, .66] },
          js(root, api) {
            /* 点「筛选」打开;打开后点哪里都收回 */
            api.tap((e) => { if (root.classList.contains('on')) root.classList.remove('on'); else if (e.target.closest('.flt')) root.classList.add('on'); });
          },
        }, {
          /* 设计工具里的图层面板:平时只在窗口底边露出一行标题,要用了才从底边升上来 */
          label: '底部图层', size: 'h',
          css: WIN + IMG + '.x .art{position:absolute;inset:0;overflow:hidden}' +
            '.x .art img{width:100%;height:100%;animation:drawer-drift 4s linear infinite alternate}' +
            '.x .panel{position:absolute;left:0;right:0;bottom:0;height:76%;padding:4px 9px 0;border-top:1px solid color-mix(in srgb,var(--ink) 14%,var(--paper));background:var(--paper);color:var(--ink);' +
            'box-shadow:0 -4px 12px color-mix(in srgb,#000 16%,transparent);translate:0 calc(100% - 27px);animation:drawer-peek 4.4s cubic-bezier(.3,0,.2,1) infinite}' +
            '.x .panel::before{content:"";display:block;width:26px;height:3px;margin:0 auto 3px;border-radius:2px;background:color-mix(in srgb,var(--ink) 32%,var(--paper))}' +
            '.x .panel b{display:block;font-size:12px;font-weight:800;line-height:1.3}' +
            '.x .panel li{display:flex;align-items:center;gap:6px;padding:1px 0;border-top:1px solid color-mix(in srgb,var(--ink) 10%,var(--paper));font-size:12px;font-weight:700;line-height:1.2;white-space:nowrap}' +
            '.x .panel li:first-child{border-top:0}' +
            '.x .panel li i{flex:none;width:18px;height:11px;border-radius:2px;background:var(--b2)}.x .panel li:nth-child(2) i{background:var(--bg)}' +
            '.x .panel li:first-child i{background:var(--fg)}' +
            '@keyframes drawer-peek{0%,18%{translate:0 calc(100% - 27px)}38%,62%{translate:0 0}82%,100%{translate:0 calc(100% - 27px)}}' +
            '@keyframes drawer-drift{from{transform:scale(1)}to{transform:scale(1.16)}}',
          html: '<div class="win"><div class="art">' + photo('lake') + '</div><div class="panel"><b>图层</b><ul><li><i></i>标题　周末去山里</li><li><i></i>山脊</li><li><i></i>湖面</li><li><i></i>背景</li></ul></div></div>',
        },
      ],
    }, {
      id: 'lightbox', zh: '灯箱', en: 'Lightbox', desc: '放大的媒体内容',
      demos: [
        {
          /* 点一张缩略图:背景压暗,那张照片放大居中;再点一下收回 */
          label: '点击放大', size: 'w', how: 'click',
          css: WIN + IMG + '.x .gal{position:absolute;inset:15px 0 0;display:flex;align-items:flex-end;gap:5px;padding:6px 8px}' +
            '.x .gal img{flex:1;min-width:0;border-radius:4px;cursor:zoom-in}' +
            '.x .veil{position:absolute;inset:0;z-index:3;pointer-events:none;background:color-mix(in srgb,#000 74%,transparent);opacity:0;transition:opacity .35s ease}' +
            '.x .box{position:absolute;z-index:4;left:50%;top:50%;width:58%;aspect-ratio:2.15;translate:-50% -50%;border-radius:5px;overflow:hidden;opacity:0;transform:scale(.3);pointer-events:none;cursor:zoom-out;transition:transform .45s cubic-bezier(.2,1.15,.3,1),opacity .28s ease}' +
            '.x .box img{width:100%;height:100%}' +
            '.x .box span{position:absolute;left:50%;bottom:5px;translate:-50% 0;padding:2px 8px;border-radius:99px;font-size:12px;font-weight:700;line-height:1.2;white-space:nowrap;color:var(--paper);background:var(--ink)}' +
            '.x.on .veil,.x.on .box{opacity:1}.x.on .box{transform:scale(1)}',
          html() {
            const T = [['lake', '50% 15%', 30], ['town', '50% 100%', 44], ['lake', '50% 62%', 56], ['town', '50% 30%', 38], ['lake', '50% 92%', 50]];
            return '<div class="win">' + CHROME + '<div class="gal">' + T.map((a) => '<img src="' + VC.img(a[0]) + '" alt="" style="height:' + a[2] + 'px;object-position:' + a[1] + '">').join('') + '</div>' +
              '<div class="veil"></div><div class="box"><img src="' + VC.img(T[2][0]) + '" alt="" style="object-position:' + T[2][1] + '"><span></span></div></div>';
          },
          ghost: { period: 4600, at: route([[0, wp(.5, .9)], [.18, wp(.5, .62)], [.5, wp(.5, .62)], [.62, wp(.5, .1)], [1, wp(.5, .9)]]), click: [.22, .68] },
          js(root, api) {
            const box = api.q('.box img'), cap = api.q('.box span'), thumbs = api.qa('.gal img');
            api.tap((e) => {
              if (root.classList.contains('on')) { root.classList.remove('on'); return; }   /* 打开后再点哪里都是关 */
              const k = thumbs.indexOf(e.target);
              if (k < 0) return;
              box.src = e.target.src; box.style.objectPosition = e.target.style.objectPosition;
              cap.textContent = (k + 1) + ' / ' + thumbs.length;
              root.classList.add('on');
            });
          },
        }, {
          /* 已经打开的灯箱:点左右的箭头切换照片,新的那一张从箭头的方向滑进来 */
          label: '左右切换', size: 'h', how: 'click',
          css: WIN + '.x .lb{background:var(--ink)}' +
            '.x .lb .s{position:absolute;inset:0;transition:transform .45s cubic-bezier(.3,0,.2,1)}' +
            '.x .lb .s img{width:100%;height:100%}' +
            '.x .lb .s.from-r{transform:translateX(100%)}.x .lb .s.from-l{transform:translateX(-100%)}.x .lb .s.in{transform:none}' +
            '.x .nx{position:absolute;z-index:2;left:3px;right:3px;top:16px;bottom:16px;display:flex;align-items:center;justify-content:space-between;pointer-events:none}' +
            '.x .nx button{pointer-events:auto;display:grid;place-items:center;width:22px;height:22px;padding:0;border:0;border-radius:50%;cursor:pointer;color:var(--ink);background:color-mix(in srgb,var(--paper) 88%,transparent)}' +
            '.x .nx svg{width:13px;height:13px}' +
            '.x .cnt{position:absolute;z-index:2;left:0;right:0;top:4px;text-align:center;font-size:12px;font-weight:700;line-height:1.2;color:var(--paper);text-shadow:0 1px 3px color-mix(in srgb,#000 60%,transparent)}' +
            '.x .cap{position:absolute;z-index:2;left:0;right:0;bottom:5px;text-align:center;pointer-events:none}' +
            '.x .cap span{display:inline-block;padding:2px 8px;border-radius:99px;font-size:12px;font-weight:700;line-height:1.2;white-space:nowrap;color:var(--ink);background:var(--paper)}',
          html: '<div class="win lb"><div class="cnt"></div><div class="nx"><button class="p" type="button" aria-label="上一张">' + icon('left') + '</button><button class="n" type="button" aria-label="下一张">' + icon('right') + '</button></div><div class="cap"><span></span></div></div>',
          ghost: { period: 4600, at: route([[0, wp(.5, .5)], [.16, wp(.915, .5)], [.6, wp(.915, .5)], [.7, wp(.085, .5)], [1, wp(.085, .5)]]), click: [.2, .74] },
          js(root, api) {
            const lb = api.q('.lb'), cnt = api.q('.cnt'), cap = api.q('.cap span');
            const PICS = [['lake', '50% 30%', '高山湖的日出'], ['town', '50% 50%', '雾中的小城'], ['lake', '50% 96%', '湖面的倒影'], ['town', '50% 0%', '山与云'], ['lake', '18% 50%', '湖东岸']];
            let cur = 0;
            const show = (k, dir) => {
              cur = (k + PICS.length) % PICS.length;
              const a = PICS[cur], s = document.createElement('div');
              s.className = 's' + (dir > 0 ? ' from-r' : dir < 0 ? ' from-l' : '');
              s.innerHTML = '<img src="' + VC.img(a[0]) + '" alt="" style="object-position:' + a[1] + '">';
              lb.appendChild(s);
              if (dir) { void s.offsetWidth; s.classList.add('in'); }
              api.after(520, () => api.qa('.s').forEach((el) => { if (el !== s) el.remove(); }));
              cnt.textContent = (cur + 1) + ' / ' + PICS.length;
              cap.textContent = a[2];
            };
            show(0, 0);
            api.on(api.q('.p'), 'click', () => show(cur - 1, -1));
            api.on(api.q('.n'), 'click', () => show(cur + 1, 1));
          },
        }, {
          /* 放大的照片不是凭空出现:它从第三张缩略图的位置飞到正中,再飞回去 */
          label: '从缩略图飞入', size: 'h',
          css: WIN + IMG + '.x .gal{position:absolute;inset:15px 0 0;display:flex;align-items:flex-end;gap:5px;padding:6px 8px}' +
            '.x .gal img{flex:1;min-width:0;border-radius:4px}' +
            '.x .gal img:nth-child(3){box-shadow:0 0 0 2px var(--ink);animation:lightbox-ping 5.2s linear infinite}' +
            '.x .veil{position:absolute;inset:0;z-index:3;background:color-mix(in srgb,#000 74%,transparent);animation:lightbox-veil 5.2s linear infinite}' +
            '.x .big{position:absolute;z-index:4;border-radius:4px;overflow:hidden;box-shadow:0 8px 20px color-mix(in srgb,#000 40%,transparent);animation:lightbox-fly 5.2s cubic-bezier(.3,0,.2,1) infinite}' +
            '.x .big img{width:100%;height:100%}' +
            '@keyframes lightbox-fly{0%,10%{left:var(--tx);top:var(--ty);width:var(--tw);height:var(--th)}28%,76%{left:8%;top:22%;width:84%;height:64%}92%,100%{left:var(--tx);top:var(--ty);width:var(--tw);height:var(--th)}}' +
            '@keyframes lightbox-veil{0%,10%{opacity:0}28%,76%{opacity:1}92%,100%{opacity:0}}' +
            '@keyframes lightbox-ping{0%,6%{box-shadow:0 0 0 2px var(--ink)}10%{box-shadow:0 0 0 6px color-mix(in srgb,var(--ink) 30%,transparent)}}',
          html() {
            const T = [['lake', '50% 15%', 36], ['town', '50% 100%', 50], ['lake', '50% 62%', 44], ['town', '50% 30%', 30]];
            return '<div class="win">' + CHROME + '<div class="gal">' + T.map((a) => '<img src="' + VC.img(a[0]) + '" alt="" style="height:' + a[2] + 'px;object-position:' + a[1] + '">').join('') + '</div>' +
              '<div class="veil"></div><div class="big"><img src="' + VC.img(T[2][0]) + '" alt="" style="object-position:' + T[2][1] + '"></div></div>';
          },
          js(root, api) {
            const win = api.q('.win'), thumb = api.q('.gal img:nth-child(3)');
            const fit = () => {
              const r = thumb.getBoundingClientRect(), w = win.getBoundingClientRect(), s = win.style;
              s.setProperty('--tx', (r.left - w.left).toFixed(1) + 'px'); s.setProperty('--ty', (r.top - w.top).toFixed(1) + 'px');
              s.setProperty('--tw', r.width.toFixed(1) + 'px'); s.setProperty('--th', r.height.toFixed(1) + 'px');
            };
            api.onResize(fit);
          },
        },
      ],
    },
  ]);
})();

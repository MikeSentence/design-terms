/*! UX 模式(前 7 个):命令面板、拖放、自动补全、防抖、内联编辑、渐进式披露、撤销模式。
 *  后 6 个(长按、滑动操作、橡皮筋效果、土狼时间、乐观 UI、感知延迟)在 ux2.js。
 *  写法见 DEMO_CONTRACT.md,质量线以 _reference.js 为准。 */
(function () {
  const VC = (window.VC = window.VC || {});

  /* ---------- 小工具 ---------- */
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const ease = (k) => 1 - Math.pow(1 - clamp01(k), 3);

  /* 按时间开关 class:map 里每项是 [类名, 起, 止](秒) */
  function phase(root, lt, map) { map.forEach((m) => root.classList.toggle(m[0], lt >= m[1] && lt < m[2])); }
  /* 逐字输入:从 start 秒开始,每 per 秒一个字 */
  const typed = (lt, start, per, text) => (lt <= start ? '' : text.slice(0, Math.min(text.length, Math.floor((lt - start) / per) + 1)));
  const setText = (el, s) => { if (el && el.__t !== s) { el.__t = s; el.textContent = s; } };
  /* 元素中心(瓦片内坐标) */
  function center(root, el) {
    const b = el.getBoundingClientRect(), s = root.getBoundingClientRect();
    return [b.left - s.left + b.width / 2, b.top - s.top + b.height / 2];
  }
  /* 幽灵光标的路径:在几个点之间依次移动并停住。stops 是 [u, (w, h) => [x, y]] */
  function path(stops) {
    return (u, w, h) => {
      let i = 0;
      while (i + 1 < stops.length && u >= stops[i + 1][0]) i++;
      const j = Math.min(i + 1, stops.length - 1), a = stops[i][1](w, h), b = stops[j][1](w, h);
      const k = stops[j][0] > stops[i][0] ? ease((u - stops[i][0]) / (stops[j][0] - stops[i][0])) : 1;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    };
  }
  /* 铺满某个容器的 canvas:尺寸跟随容器,每帧清屏后调 draw(ctx, t, dt, W, H) */
  function pad(api, box, draw) {
    const c = box.querySelector('canvas'), ctx = c.getContext('2d');
    let W = 0, H = 0;
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = box.clientWidth; H = box.clientHeight;
      c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    api.onResize(fit); fit();
    api.tick((t, dt) => { ctx.clearRect(0, 0, W, H); draw(ctx, t, Math.min(dt, 0.05), W, H); });
  }
  /* 最小拖放:按住 sel 抓住它,移动时调 move(元素, dx, dy),松开时调 up(元素)。真实鼠标和幽灵光标都走这里 */
  function drag(api, root, sel, grab, move, up) {
    let cur = null, x0 = 0, y0 = 0;
    api.on(root, 'pointerdown', (e) => {
      const el = e.target.closest(sel);
      if (cur || e.button || !el) return;
      e.preventDefault(); cur = el; [x0, y0] = at(root, e); grab(el);
    });
    /* 指针下面可能是别的元素(别的卡片、文件夹),所以一直操作抓住的那个 */
    api.on(root, 'pointermove', (e) => {
      if (!cur) return;
      /* 松手事件可能没送到(瓦片刚好滚出视口):只要指针没按着还在动,就当作已经松手 */
      if (e.buttons === 0) { end(); return; }
      const p = at(root, e); move(cur, p[0] - x0, p[1] - y0);
    });
    const end = () => { if (!cur) return; const el = cur; cur = null; up(el); };
    api.on(root, 'pointerup', end);
    /* 拖出瓦片再松手:document 上的事件只认真鼠标的,别的示例的幽灵光标也会冒泡到这里 */
    api.on(document, 'pointerup', (e) => { if (e.isTrusted) end(); });
    api.on(document, 'pointercancel', (e) => { if (e.isTrusted) end(); });
  }
  const go = (f, fallback) => (f ? f() : fallback);   /* 落脚点还没量出来之前先用估算值 */
  /* 事件发生的位置(瓦片内坐标):自己算,幽灵光标的事件也能用 */
  const at = (root, e) => { const b = root.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };

  const ICON = {
    search: 'M16.5 16.5L21 21M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    check: 'M5 12l5 5L20 7', x: 'M6 6l12 12M18 6L6 18', chev: 'M9 6l6 6-6 6',
    file: 'M6 3h8l5 5v13H6zM14 3v5h5', grip: 'M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01',
    undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
    pen: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', mail: 'M3 6h18v12H3zM3 6l9 7 9-7',
    page: 'M4 4h16v16H4zM4 9h16M9 9v11', comp: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z',
    image: 'M3 5h18v14H3zM8.5 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM3 16l5-5 4 4 3-3 6 6',
    text: 'M4 6h16M4 12h16M4 18h10', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
    swap: 'M7 4v13M3 13l4 4 4-4M17 20V7M13 11l4-4 4 4',
  };
  const icon = (n) => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[n] + '"/></svg>';

  /* 共用的小界面:纸面、次要字、图标、按键帽、提示条 */
  const UI = `.x{--ink2:color-mix(in srgb,var(--ink) 62%,var(--paper));--fg2:color-mix(in srgb,var(--fg) 74%,var(--bg));--line:color-mix(in srgb,var(--ink) 13%,var(--paper));--soft:color-mix(in srgb,var(--ink) 6%,var(--paper));--pick:color-mix(in srgb,var(--acc) 20%,var(--paper));--acct:color-mix(in srgb,var(--acc) 70%,var(--ink))}
.x .win{background:var(--paper);color:var(--ink);border-radius:9px;box-shadow:0 8px 22px color-mix(in srgb,#000 28%,transparent),inset 0 0 0 1px color-mix(in srgb,var(--ink) 9%,var(--paper))}
.x .mut{color:var(--ink2)}
.x .ico{width:1.35em;height:1.35em;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.x kbd{font:inherit;font-size:12px;line-height:1;font-weight:700}
.x .kbd{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 5px;border-radius:5px;color:var(--ink);background:var(--paper);box-shadow:0 2px 0 color-mix(in srgb,var(--ink) 45%,var(--paper)),inset 0 0 0 1px color-mix(in srgb,var(--ink) 28%,var(--paper));transition:translate .15s ease,background-color .15s ease,color .15s ease}
.x .toast{position:absolute;left:50%;bottom:14px;z-index:6;display:flex;align-items:center;gap:6px;padding:7px 10px;border-radius:8px;font-size:12px;font-weight:700;white-space:nowrap;color:var(--paper);background:var(--ink);box-shadow:0 8px 20px color-mix(in srgb,#000 32%,transparent);opacity:0;translate:-50% 8px;transition:opacity .3s ease,translate .4s cubic-bezier(.2,.9,.3,1.2)}
.x .toast.show{opacity:1;translate:-50% 0}
.x .caret{display:inline-block;width:2px;height:1em;margin-left:-1px;vertical-align:-.12em;background:var(--acc)}
.x .keys{position:absolute;left:50%;bottom:16px;translate:-50% 0;display:flex;align-items:center;gap:5px;padding:4px 10px 4px 4px;border-radius:10px;font-size:12px;font-weight:700;white-space:nowrap;color:var(--ink);background:var(--paper);box-shadow:0 6px 16px color-mix(in srgb,#000 26%,transparent);transition:opacity .25s ease}
.x .keys span{margin:0 2px}
.x .keys.off{opacity:0}
.x.hit .kbd{translate:0 2px;color:var(--paper);background:var(--ink);box-shadow:none}`;

  VC.register('ux', [
    {
      id: 'command-palette', zh: '命令面板', en: 'Command Palette', desc: '全局命令',
      demos: [
        {
          /* 自动循环:按 ⌘K 打开,逐字输入,↓ 换一行,回车执行 */
          label: '快捷键', size: 't',
          css: UI + `
.x .doc{position:absolute;left:11%;right:11%;top:9%;display:grid;gap:9px}
.x .doc i{display:block;height:8px;border-radius:4px;background:color-mix(in srgb,var(--fg) 34%,var(--bg))}
.x .scrim{position:absolute;inset:0;background:color-mix(in srgb,#000 46%,transparent);opacity:0;transition:opacity .4s ease}
.x.is-open .scrim{opacity:1}
.x .pal{position:absolute;left:50%;top:12%;width:62%;translate:-50% 0;opacity:0;scale:.94;transition:opacity .3s ease,scale .4s cubic-bezier(.2,.9,.3,1.2)}
.x.is-open .pal{opacity:1;scale:1}
.x .in{display:flex;align-items:center;gap:8px;height:32px;padding:0 11px;border-bottom:1px solid var(--line);font-size:14px}
.x .in .ico{color:var(--ink2)}
.x .q:empty + .caret{margin-left:0}
.x .esc{margin-left:auto;font-size:12px;font-weight:700;color:var(--ink2);padding:2px 5px;border-radius:4px;background:var(--soft)}
.x .caret{animation:command-palette-blink0 1s steps(1) infinite}
@keyframes command-palette-blink0{50%{opacity:0}}
.x .list{position:relative;padding:4px}
.x .row{position:relative;z-index:1;display:flex;align-items:center;height:24px;padding:0 8px;border-radius:6px;font-size:12px}
.x .row kbd{margin-left:auto;color:var(--ink2)}
.x .row.hide{display:none}
.x .hl{position:absolute;left:4px;right:4px;height:24px;border-radius:6px;background:var(--pick);box-shadow:inset 2px 0 0 var(--acc);transition:top .25s ease}
.x.is-done .keys{opacity:0}
.x.hit-k .k0 .kbd,.x.hit-d .k1 .d,.x.hit-e .k1 .e{translate:0 2px;color:var(--paper);background:var(--ink);box-shadow:none}`,
          html: '<div class="doc">' + [46, 80, 64, 84, 38, 72, 56].map((n) => '<i style="width:' + n + '%"></i>').join('') + '</div><div class="scrim"></div>' +
            '<div class="pal win"><div class="in">' + icon('search') + '<span class="q"></span><i class="caret"></i><span class="esc">ESC</span></div>' +
            '<div class="list"><i class="hl"></i>' + [['新建画板', '⌘N'], ['导出 PNG', '⌘E'], ['导出 PDF', '⇧⌘E'], ['切换深色主题', '⌘T'], ['切换标尺', '⌘R'], ['对齐到网格', '⌘G']]
              .map((c) => '<div class="row" data-k="' + c[0] + '"><span>' + c[0] + '</span><kbd>' + c[1] + '</kbd></div>').join('') + '</div></div>' +
            '<div class="keys k0"><span class="kbd">⌘</span><span class="kbd">K</span><span>打开命令面板</span></div>' +
            '<div class="keys k1 off"><span class="kbd d">↓</span><span>选择</span><span class="kbd e">↵</span><span>执行</span></div>' +
            '<div class="toast">' + icon('check') + '<span>已导出 首页.pdf</span></div>',
          js(root, api) {
            const q = api.q('.q'), rows = api.qa('.row'), hl = api.q('.hl'), k0 = api.q('.k0'), k1 = api.q('.k1'), P = 5.4;
            let sel = null;
            api.tick((t) => {
              const lt = t % P, open = lt >= 0.62 && lt < 2.5;
              phase(root, lt, [['is-open', 0.62, 2.5], ['is-done', 2.75, 4.7], ['hit-k', 0.36, 0.62], ['hit-d', 1.86, 2.06], ['hit-e', 2.28, 2.5]]);
              k0.classList.toggle('off', open || lt >= 2.5); k1.classList.toggle('off', !open);
              root.querySelector('.toast').classList.toggle('show', lt >= 2.75 && lt < 4.7);
              const text = typed(lt, 1.1, 0.26, '导出');
              if (setText(q, text), q.__f !== text) {
                q.__f = text; sel = null;
                rows.forEach((r) => r.classList.toggle('hide', !!text && r.dataset.k.indexOf(text) < 0));
              }
              const next = lt < 1.1 ? rows[0] : lt < 1.9 ? rows[1] : rows[2];
              if (next !== sel) { if (sel) sel.classList.remove('on'); sel = next; hl.style.top = sel.offsetTop + 'px'; }
            });
          },
        }, {
          /* 列表按组分段,选中项一路往下走,经过哪一组哪一组的标题就亮 */
          label: '分组命令', size: 'h',
          css: UI + `
.x .pal{position:absolute;left:6%;right:6%;top:4px;padding:3px 0}
.x .grp{padding:0 9px;line-height:13px;font-size:12px;font-weight:700;color:var(--ink2);transition:color .2s ease}
.x .grp.act{color:var(--acct)}
.x .row{position:relative;z-index:1;display:flex;align-items:center;height:18px;padding:0 9px;border-radius:5px}
.x .row kbd{margin-left:auto;color:var(--ink2)}
.x .row .ok{display:none;margin-left:auto;color:var(--acct)}
.x .row.run kbd{display:none}
.x .row.run .ok{display:inline-flex}
.x .hl{position:absolute;left:3px;right:3px;height:18px;border-radius:5px;background:var(--pick);box-shadow:inset 2px 0 0 var(--acc);transition:top .3s ease}
.x .pal{transition:opacity .3s ease}
.x.is-reset .pal{opacity:0}`,
          html: '<div class="pal win"><i class="hl"></i><div class="grp g0">编辑</div><div class="row">复制样式<kbd>⌘⇧C</kbd></div><div class="row">粘贴替换<kbd>⌘⇧V</kbd></div>' +
            '<div class="grp g1">视图</div><div class="row">放大<kbd>⌘+</kbd></div><div class="row">缩小<kbd>⌘−</kbd><span class="ok">' + icon('check') + '</span></div></div>',
          js(root, api) {
            const rows = api.qa('.row'), hl = api.q('.hl'), g = [api.q('.g0'), api.q('.g1')], P = 3.8;
            let sel = -1;
            api.tick((t) => {
              const lt = t % P, i = lt < 0.25 ? 0 : Math.min(3, Math.floor((lt - 0.25) / 0.45));
              if (i !== sel) {
                if (sel >= 0) rows[sel].classList.remove('on');
                sel = i; hl.style.top = rows[i].offsetTop + 'px';
                g[0].classList.toggle('act', i < 2); g[1].classList.toggle('act', i >= 2);
              }
              rows[3].classList.toggle('run', lt >= 2.2 && lt < 2.9);
              root.classList.toggle('is-reset', lt >= 3.5 || lt < 0.3);   /* 淡出,选中项回到第一行,再淡入 */
            });
          },
        }, (() => {
          const aim = {};
          return {
          /* 点选中的对象,弹出带「最近使用」的快捷菜单,再点一项执行 */
          label: '最近使用', size: 'h', how: 'click',
          ghost: {
            period: 4800, click: [0.34, 0.74],
            at: path([[0, (w, h) => [w * 0.9, h * 0.96]], [0.26, (w, h) => go(aim.obj, [w * 0.27, h * 0.72])], [0.56, (w, h) => go(aim.obj, [w * 0.27, h * 0.72])], [0.68, (w, h) => go(aim.row, [w * 0.69, h * 0.39])]]),
          },
          css: UI + `
.x .obj{position:absolute;left:27%;top:72%;translate:-50% -50%;display:flex;align-items:center;gap:5px;padding:5px 9px 5px 6px;border-radius:7px;font-size:12px;font-weight:700;white-space:nowrap;cursor:pointer;color:var(--ink);background:var(--paper);box-shadow:0 0 0 2px var(--acc),0 0 0 4px var(--paper),0 6px 14px color-mix(in srgb,#000 24%,transparent)}
.x .obj i{width:14px;height:14px;border-radius:4px;background:color-mix(in srgb,var(--acc) 75%,var(--paper))}
.x .menu{position:absolute;left:40%;top:23%;width:58%;padding:3px;transform-origin:0 100%;opacity:0;scale:.86;transition:opacity .3s ease,scale .4s cubic-bezier(.2,.9,.3,1.2)}
.x.is-open .menu{opacity:1;scale:1}
.x .grp{display:flex;align-items:center;gap:5px;padding:0 7px;line-height:15px;font-size:12px;font-weight:700;color:var(--ink2)}
.x .row{position:relative;z-index:1;display:flex;align-items:center;height:18px;padding:0 7px;border-radius:5px;cursor:pointer;transition:background-color .15s ease}
.x .row.on{background:var(--pick);box-shadow:inset 2px 0 0 var(--acc)}
.x .row kbd{margin-left:auto;color:var(--ink2)}
.x .toast{left:6%;top:36px;bottom:auto;translate:0 -6px}
.x .toast.show{translate:0 0}`,
          html: '<div class="obj"><i></i>首页画板</div>' +
            '<div class="menu win"><div class="grp">' + icon('clock') + '最近使用</div>' + [['导出 PNG', '⌘E', '已导出首页画板'], ['创建组件', '⌘⌥K', '已创建组件'], ['重命名', 'F2', '已重命名']]
              .map((c) => '<div class="row" data-done="' + c[2] + '"><span>' + c[0] + '</span><kbd>' + c[1] + '</kbd></div>').join('') + '</div>' +
            '<div class="toast">' + icon('check') + '<span></span></div>',
          js(root, api) {
            const obj = api.q('.obj'), rows = api.qa('.row'), toast = api.q('.toast'), P = 4.8;
            let prev = 0;
            aim.obj = () => center(root, obj); aim.row = () => center(root, rows[0]);
            const close = () => { root.classList.remove('is-open'); rows.forEach((r) => r.classList.remove('on')); };
            api.tap((e) => {
              const row = e.target.closest('.row');
              if (row) { close(); setText(toast.lastElementChild, row.dataset.done); toast.classList.add('show'); return; }
              if (e.target.closest('.obj')) { toast.classList.remove('show'); root.classList.toggle('is-open'); }
            });
            /* 指针(真实的或幽灵的)停在哪一行,哪一行亮 */
            api.on(root, 'pointermove', (e) => {
              if (!root.classList.contains('is-open')) return;
              const p = at(root, e), s = root.getBoundingClientRect();
              rows.forEach((r) => { const b = r.getBoundingClientRect(); r.classList.toggle('on', p[0] >= b.left - s.left && p[0] <= b.right - s.left && p[1] >= b.top - s.top && p[1] <= b.bottom - s.top); });
            });
            api.tick((t) => { const u = (t % P) / P; if (u < prev) { close(); toast.classList.remove('show'); } prev = u; });
          },
          };
        })(),
      ],
    },
    {
      id: 'drag-drop', zh: '拖放', en: 'Drag and Drop', desc: '直接操作',
      demos: [
        (() => {
          const aim = {};
          return {
          /* 按住把手把第一项拖到最后,其余各项让位,序号跟着变 */
          label: '列表排序', size: 'h', how: 'drag',
          ghost: { period: 4800, at: path([[0, (w, h) => [w * 0.85, h * 0.9]], [0.2, (w, h) => go(aim.a, [w * 0.12, h * 0.14])], [0.3, (w, h) => go(aim.a, [w * 0.12, h * 0.14])], [0.7, (w, h) => [w * 0.12, h * 0.66]], [0.86, (w, h) => [w * 0.88, h * 0.5]]]) },
          css: UI + `
.x .list{position:absolute;left:6%;right:6%;top:12px;display:flex;flex-direction:column;gap:4px}
.x .it{position:relative;z-index:1;display:flex;align-items:center;gap:6px;height:21px;padding:0 8px 0 5px;border-radius:6px;font-size:12px;font-weight:700;white-space:nowrap;color:var(--ink);background:var(--paper);box-shadow:0 1px 3px color-mix(in srgb,#000 20%,transparent);cursor:grab;user-select:none;touch-action:none;transition:transform .3s ease,box-shadow .2s ease}
.x .it .ico{width:13px;height:13px;color:var(--ink2)}
.x .it b{flex:none;width:15px;height:15px;border-radius:4px;font-size:12px;line-height:15px;text-align:center;background:var(--soft)}
.x .it.drag{z-index:3;transition:none;cursor:grabbing;scale:1.04;box-shadow:0 8px 16px color-mix(in srgb,#000 34%,transparent)}
.x .slot{position:absolute;left:0;right:0;height:21px;border-radius:6px;border:1.5px dashed color-mix(in srgb,var(--fg) 80%,var(--bg));opacity:0;transition:opacity .2s ease}
.x.is-drag .slot{opacity:1}`,
          html: '<div class="list"><i class="slot"></i>' + ['整理画板', '规范组件', '标注走查', '导出切图'].map((n, i) => '<div class="it">' + icon('grip') + '<b>' + (i + 1) + '</b><span>' + n + '</span></div>').join('') + '</div>',
          js(root, api) {
            const items = api.qa('.it'), slot = api.q('.slot');
            let order = items.slice(), cur = null;
            const step = () => items[0].offsetHeight + 4;
            const place = () => {
              const d = cur.to - cur.from;
              order.forEach((r, i) => { if (r !== cur.el) r.style.transform = 'translateY(' + (d > 0 && i > cur.from && i <= cur.to ? -step() : d < 0 && i < cur.from && i >= cur.to ? step() : 0) + 'px)'; });
              slot.style.top = cur.to * step() + 'px';
            };
            aim.a = () => center(root, order[0].querySelector('.ico'));
            drag(api, root, '.it',
              (el) => { cur = { el, from: order.indexOf(el), to: order.indexOf(el) }; el.classList.add('drag'); root.classList.add('is-drag'); place(); },
              (el, dx, dy) => {
                el.style.transform = 'translateY(' + dy + 'px)';
                const to = Math.max(0, Math.min(order.length - 1, Math.round(cur.from + dy / step())));
                if (to !== cur.to) { cur.to = to; place(); }
              },
              (el) => {
                if (!cur) return;
                order.splice(cur.from, 1); order.splice(cur.to, 0, el);
                order.forEach((r, i) => { r.style.order = i; r.style.transform = ''; r.querySelector('b').textContent = i + 1; });
                el.classList.remove('drag'); root.classList.remove('is-drag'); cur = null;
              });
          },
          };
        })(),
        (() => {
          const aim = {};
          return {
          /* 把文件拖到文件夹上,文件夹亮起;松手后文件缩进去,计数加一 */
          label: '拖进文件夹', size: 'h', how: 'drag',
          ghost: { period: 4800, at: path([[0, (w, h) => [w * 0.92, h * 0.92]], [0.2, (w, h) => go(aim.a, [w * 0.25, h * 0.46])], [0.3, (w, h) => go(aim.a, [w * 0.25, h * 0.46])], [0.7, (w, h) => go(aim.b, [w * 0.76, h * 0.45])], [0.86, (w, h) => [w * 0.92, h * 0.86]]]) },
          css: UI + `
.x .file{position:absolute;left:25%;top:46%;translate:-50% -50%;z-index:2;display:flex;align-items:center;gap:4px;padding:6px 7px;border-radius:7px;font-size:12px;font-weight:700;white-space:nowrap;color:var(--ink);background:var(--paper);box-shadow:0 3px 8px color-mix(in srgb,#000 22%,transparent);cursor:grab;user-select:none;touch-action:none;transition:transform .3s ease,opacity .35s ease,scale .35s ease}
.x .file .ico{color:var(--acct)}
.x .file.drag{z-index:3;transition:none;cursor:grabbing;scale:1.06;box-shadow:0 10px 18px color-mix(in srgb,#000 34%,transparent)}
.x .file.gone{opacity:0;scale:.3}
.x .folder{position:absolute;left:77%;top:45%;translate:-50% -50%;width:36%;height:32%;transition:scale .25s ease}
.x .folder .tab{position:absolute;left:0;top:0;width:46%;height:36%;border-radius:4px 5px 0 0;background:var(--paper)}
.x .folder .body{position:absolute;left:0;right:0;bottom:0;height:72%;border-radius:2px 6px 6px 6px;background:var(--paper);box-shadow:0 6px 14px color-mix(in srgb,#000 20%,transparent);transition:box-shadow .2s ease}
.x .folder .cnt{position:absolute;right:-8px;top:-8px;z-index:2;min-width:18px;height:18px;padding:0 5px;border-radius:9px;font-size:12px;line-height:18px;font-weight:700;text-align:center;color:var(--paper);background:var(--ink)}
.x .folder.gulp{scale:1.2}
.x .fname{position:absolute;left:77%;top:67%;translate:-50% 0;font-size:12px;font-weight:700;white-space:nowrap;color:var(--fg)}
.x.is-over .folder{scale:1.12}
.x.is-over .folder .body{box-shadow:0 0 0 2px var(--acc),0 8px 18px color-mix(in srgb,#000 26%,transparent)}`,
          html: '<div class="folder"><span class="tab"></span><span class="body"></span><span class="cnt">3</span></div><span class="fname">合同</span>' +
            '<div class="file">' + icon('file') + '报价.pdf</div>',
          js(root, api) {
            const file = api.q('.file'), folder = api.q('.folder'), cnt = api.q('.cnt'), P = 4.8;
            let over = false, prev = 0, base = null;
            const setOver = (v) => { if (v !== over) { over = v; root.classList.toggle('is-over', v); } };
            aim.a = () => center(root, file); aim.b = () => center(root, folder);
            const hit = (dx, dy) => {
              const s = root.getBoundingClientRect(), b = folder.getBoundingClientRect(), f = base || center(root, file);
              return f[0] + dx > b.left - s.left - 6 && f[0] + dx < b.right - s.left + 6 && f[1] + dy > b.top - s.top - 6 && f[1] + dy < b.bottom - s.top + 6;
            };
            drag(api, root, '.file', (el) => { base = center(root, file); el.classList.add('drag'); },
              (el, dx, dy) => { el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; setOver(hit(dx, dy)); },
              (el) => {
                const ok = over; setOver(false); el.classList.remove('drag');
                if (!ok) { el.style.transform = ''; return; }
                el.classList.add('gone'); setText(cnt, String(+cnt.textContent + 1));
                folder.classList.add('gulp'); api.after(320, () => folder.classList.remove('gulp'));
              });
            /* 一轮演完,文件悄悄回到原位 */
            api.tick((t) => {
              const u = (t % P) / P;
              if (u < prev && !api.pointer.real) { file.style.transition = 'none'; file.style.transform = ''; void file.offsetWidth; file.style.transition = ''; file.classList.remove('gone'); setText(cnt, '3'); }
              prev = u;
            });
          },
          };
        })(),
        (() => {
          const aim = {};
          return {
          /* 看板:把「待办」的卡片拖过「进行中」,放进「已完成」 */
          label: '看板', size: 'w', how: 'drag',
          ghost: { period: 4800, at: path([[0, (w, h) => [w * 0.94, h * 0.88]], [0.2, (w, h) => go(aim.a, [w * 0.17, h * 0.31])], [0.3, (w, h) => go(aim.a, [w * 0.17, h * 0.31])], [0.7, (w, h) => go(aim.b, [w * 0.83, h * 0.31])], [0.86, (w, h) => [w * 0.94, h * 0.82]]]) },
          css: UI + `
.x .board{position:absolute;inset:6px 3% 26px;display:grid;grid-template-columns:repeat(3,1fr);gap:5%;transition:opacity .18s ease}
.x.fade .board{opacity:0}
.x .col{padding:5px;border-radius:8px;background:color-mix(in srgb,var(--fg) 10%,var(--bg));transition:background-color .2s ease,box-shadow .2s ease}
.x .col.over{background:color-mix(in srgb,var(--fg) 19%,var(--bg));box-shadow:inset 0 0 0 2px var(--acc)}
.x .h{display:flex;align-items:center;gap:5px;padding:0 3px;line-height:17px;font-size:12px;font-weight:700;color:var(--fg)}
.x .h b{min-width:16px;padding:0 4px;border-radius:8px;font-size:12px;line-height:16px;text-align:center;background:color-mix(in srgb,var(--fg) 20%,var(--bg))}
.x .cl{display:grid;gap:4px;margin-top:4px}
.x .card{position:relative;display:flex;align-items:center;gap:5px;height:30px;padding:0 7px;border-radius:6px;font-size:12px;font-weight:700;white-space:nowrap;color:var(--ink);background:var(--paper);box-shadow:0 2px 5px color-mix(in srgb,#000 18%,transparent);cursor:grab;user-select:none;touch-action:none;transition:transform .3s ease,box-shadow .2s ease}
.x .card .dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--acc)}
.x .card .ck{display:none;color:var(--acct)}
.x .card.done .dot{display:none}
.x .card.done .ck{display:inline-flex}
.x .card.done span{opacity:.6;text-decoration:line-through}
.x .card.drag{z-index:5;transition:none;cursor:grabbing;scale:1.05;box-shadow:0 10px 20px color-mix(in srgb,#000 35%,transparent)}`,
          html: '<div class="board">' + [['待办', ['登录改版', '空状态']], ['进行中', ['深色模式']], ['已完成', ['加载动画']]].map((c) => '<div class="col"><div class="h">' + c[0] + '<b></b></div><div class="cl">' + c[1].map((n, i) => '<div class="card' + (c[0] === '已完成' ? ' done' : '') + '"><i class="dot"></i><span class="ck">' + icon('check') + '</span><span>' + n + '</span></div>').join('') + '</div></div>').join('') + '</div>',
          js(root, api) {
            const cols = api.qa('.col'), cards = api.qa('.card'), home = cards.map((c) => c.parentElement), P = 4.8;
            let over = -1, prev = 0;
            const list = (i) => cols[i].querySelector('.cl');
            const counts = () => cols.forEach((c, i) => setText(c.querySelector('b'), String(list(i).children.length)));
            const setOver = (k) => { if (k === over) return; if (over >= 0) cols[over].classList.remove('over'); over = k; if (k >= 0) cols[k].classList.add('over'); };
            counts();
            aim.a = () => center(root, list(0).firstElementChild);
            aim.b = () => [center(root, cols[2])[0], center(root, list(0).firstElementChild)[1]];
            drag(api, root, '.card', (el) => el.classList.add('drag'),
              (el, dx, dy) => {
                el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
                const x = center(root, el)[0], s = root.getBoundingClientRect();
                let k = -1;
                cols.forEach((c, i) => { const b = c.getBoundingClientRect(); if (x >= b.left - s.left && x <= b.right - s.left) k = i; });
                setOver(k);
              },
              (el) => {
                const k = over; setOver(-1); el.classList.remove('drag'); el.style.transform = '';
                if (k >= 0) list(k).appendChild(el);
                el.classList.toggle('done', k === 2); counts();
              });
            /* 一轮演完,看板悄悄回到开始的样子 */
            api.tick((t) => {
              const u = (t % P) / P;
              if (u < prev && !api.pointer.real) {
                root.classList.add('fade');
                api.after(190, () => { cards.forEach((c, i) => { home[i].appendChild(c); c.classList.remove('done'); }); counts(); root.classList.remove('fade'); });
              }
              prev = u;
            });
          },
          };
        })(),
      ],
    },

    {
      id: 'autocomplete', zh: '自动补全', en: 'Autocomplete', desc: '输入建议',
      demos: [
        {
          /* 边打字边出建议,越打越少;↓ 换一条,Tab 把选中的那条补全到输入框里 */
          label: '搜索建议', size: 't',
          css: UI + `
.x .box{position:absolute;left:18%;right:18%;top:11%;height:38px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:11px;font-size:14px}
.x .box .ico{color:var(--ink2)}
.x .box .ph{color:var(--ink2)}
.x .box .ph.off,.x .box .t.off{display:none}
.x .box .t{font-weight:700}
.x .box em{font-style:normal;font-weight:400;margin-left:1px;padding:1px 3px;border-radius:4px;background:color-mix(in srgb,var(--acc) 32%,var(--paper))}
.x .box .ok{display:none;margin-left:auto;color:var(--acct)}
.x.is-done .box .ok{display:inline-flex}
.x.is-done .box .caret{display:none}
.x .caret{animation:autocomplete-blink0 1s steps(1) infinite}
@keyframes autocomplete-blink0{50%{opacity:0}}
.x .drop{position:absolute;left:18%;right:18%;top:calc(11% + 46px);padding:5px;opacity:0;translate:0 -8px;transition:opacity .3s ease,translate .4s cubic-bezier(.2,.9,.3,1.2)}
.x.is-open .drop{opacity:1;translate:0 0}
.x .row{position:relative;z-index:1;display:flex;align-items:center;gap:8px;height:27px;padding:0 9px;border-radius:7px;font-size:13px}
.x .row .ico{color:var(--ink2)}
.x .row b{font-weight:900}
.x .row.hide{display:none}
.x .hl{position:absolute;left:5px;right:5px;height:27px;border-radius:7px;background:var(--pick);box-shadow:inset 2px 0 0 var(--acc);transition:top .25s ease}`,
          html: '<div class="box win">' + icon('search') + '<span class="ph">搜索设计稿</span><span class="t off"><span class="a"></span><span class="b"></span></span><i class="caret"></i><span class="ok">' + icon('check') + '</span></div>' +
            '<div class="drop win"><i class="hl"></i>' + ['登录页设计', '登录页改版', '登录态过期提示', '登录方式切换', '登录表单校验'].map((n) => '<div class="row">' + icon('search') + '<span></span></div>').join('') + '</div>' +
            '<div class="keys"><span class="kbd d">↓</span><span>选择</span><span class="kbd e">Tab</span><span>补全</span></div>',
          js(root, api) {
            const a = api.q('.a'), b = api.q('.b'), t = api.q('.t'), ph = api.q('.ph'), rows = api.qa('.row'), hl = api.q('.hl'), P = 5.2;
            const SUG = ['登录页设计', '登录页改版', '登录态过期提示', '登录方式切换', '登录表单校验'];
            let sel = -1, qry = null;
            api.tick((tt) => {
              const lt = tt % P, done = lt >= 1.95 && lt < 4.1;
              phase(root, lt, [['is-done', 1.95, 4.1], ['hit-d', 1.3, 1.5], ['hit-e', 1.75, 1.95]]);
              const q = done ? '登录页' : typed(lt, 0.5, 0.22, '登录页');
              if (q !== qry) {
                qry = q; sel = -1;
                rows.forEach((r, i) => { r.classList.toggle('hide', !!q && SUG[i].indexOf(q) !== 0); r.lastElementChild.innerHTML = q ? '<span>' + q + '</span><b>' + SUG[i].slice(q.length) + '</b>' : ''; });
              }
              root.classList.toggle('is-open', !!q && !done);
              t.classList.toggle('off', !q); ph.classList.toggle('off', !!q);
              setText(a, q); setText(b, done ? '改版' : '');
              if (!q) return;
              const i = lt < 1.3 ? 0 : 1;
              if (i !== sel) { sel = i; hl.style.top = rows[i].offsetTop + 'px'; }
            });
          },
        },
        {
          /* 打完 @ 弹出常用后缀,输入框里跟着显示浅色的补全;↓ 换一个,Tab 选中 */
          label: '邮箱后缀', size: 'h',
          css: UI + `
.x .box{position:absolute;left:6%;right:6%;top:8px;height:30px;display:flex;align-items:center;gap:5px;padding:0 9px;border-radius:8px;font-size:12px;font-weight:700;white-space:nowrap}
.x .box .ico{color:var(--ink2)}
.x .box .b{color:var(--ink2);font-weight:400}
.x .box .ok{display:none;margin-left:auto;color:var(--acct)}
.x.is-done .box .ok{display:inline-flex}
.x .caret{animation:autocomplete-blink1 1s steps(1) infinite}
@keyframes autocomplete-blink1{50%{opacity:0}}
.x .drop{position:absolute;left:6%;right:6%;top:42px;padding:3px;opacity:0;translate:0 -6px;transition:opacity .3s ease,translate .4s cubic-bezier(.2,.9,.3,1.2)}
.x.is-open .drop{opacity:1;translate:0 0}
.x .row{position:relative;z-index:1;display:flex;align-items:center;height:18px;padding:0 8px;border-radius:5px}
.x .hl{position:absolute;left:3px;right:3px;height:18px;border-radius:5px;background:var(--pick);box-shadow:inset 2px 0 0 var(--acc);transition:top .25s ease}`,
          html: '<div class="box win">' + icon('mail') + '<span class="a"></span><span class="b"></span><i class="caret"></i><span class="ok">' + icon('check') + '</span></div>' +
            '<div class="drop win"><i class="hl"></i>' + ['gmail.com', 'qq.com', 'outlook.com'].map((n) => '<div class="row">' + n + '</div>').join('') + '</div>',
          js(root, api) {
            const a = api.q('.a'), b = api.q('.b'), rows = api.qa('.row'), hl = api.q('.hl'), P = 5;
            const SUF = ['gmail.com', 'qq.com', 'outlook.com'];
            let sel = -1;
            api.tick((tt) => {
              const lt = tt % P, done = lt >= 2.5 && lt < 4.2, at = lt >= 0.95;
              const k = lt < 1.65 ? 0 : lt < 2.05 ? 1 : 2;
              phase(root, lt, [['is-done', 2.5, 4.2], ['hit-d', 1.65, 1.82], ['hit-d', 2.05, 2.22], ['hit-e', 2.3, 2.5]]);
              root.classList.toggle('is-open', at && !done);
              setText(a, done ? 'zhaojun@' + SUF[k] : typed(lt, 0.25, 0.08, 'zhaojun') + (at ? '@' : ''));
              setText(b, at && !done ? SUF[k] : '');
              if (k !== sel) { sel = k; hl.style.top = rows[k].offsetTop + 'px'; }
            });
          },
        },
        {
          /* 每条建议带图标和类别:页面、组件、命令 */
          label: '图标建议', size: 'h',
          css: UI + `
.x .box{position:absolute;left:6%;right:6%;top:8px;height:30px;display:flex;align-items:center;gap:5px;padding:0 9px;border-radius:8px;font-size:12px;font-weight:700}
.x .box .ico{color:var(--ink2)}
.x .box .ok{display:none;margin-left:auto;color:var(--acct)}
.x.is-done .box .ok{display:inline-flex}
.x .caret{animation:autocomplete-blink2 1s steps(1) infinite}
@keyframes autocomplete-blink2{50%{opacity:0}}
.x .drop{position:absolute;left:6%;right:6%;top:42px;padding:3px;opacity:0;translate:0 -6px;transition:opacity .3s ease,translate .4s cubic-bezier(.2,.9,.3,1.2)}
.x.is-open .drop{opacity:1;translate:0 0}
.x .row{position:relative;z-index:1;display:flex;align-items:center;gap:6px;height:19px;padding:0 8px;border-radius:5px}
.x .row .ico{color:var(--acct)}
.x .row.hide{display:none}
.x .row small{margin-left:auto;font-size:12px;color:var(--ink2)}
.x .hl{position:absolute;left:3px;right:3px;height:19px;border-radius:5px;background:var(--pick);box-shadow:inset 2px 0 0 var(--acc);transition:top .25s ease}`,
          html: '<div class="box win">' + icon('search') + '<span class="t"></span><i class="caret"></i><span class="ok">' + icon('check') + '</span></div>' +
            '<div class="drop win"><i class="hl"></i>' + [['page', '设计系统', '页面'], ['comp', '设计规范', '组件'], ['gear', '设置', '命令']].map((c) => '<div class="row">' + icon(c[0]) + '<span>' + c[1] + '</span><small>' + c[2] + '</small></div>').join('') + '</div>',
          js(root, api) {
            const t = api.q('.t'), rows = api.qa('.row'), hl = api.q('.hl'), P = 4.4;
            let sel = -1, qry = null;
            api.tick((tt) => {
              const lt = tt % P, done = lt >= 2.1 && lt < 3.6;
              const q = done ? '设计规范' : typed(lt, 0.4, 0.28, '设计');
              if (q !== qry) {
                qry = q; sel = -1;
                rows.forEach((r) => r.classList.toggle('hide', !!q && r.firstElementChild.nextSibling.textContent.indexOf(q) !== 0));
              }
              root.classList.toggle('is-open', !!q && !done);
              setText(t, q);
              if (!q) return;
              const i = lt < 1.5 ? 0 : 1;
              if (i !== sel) { sel = i; hl.style.top = rows[i].offsetTop + 'px'; }
            });
          },
        },
      ],
    },

    {
      id: 'debounce', zh: '防抖', en: 'Debounce', desc: '延迟执行',
      demos: [
        {
          /* 同样一段输入:左边每按一个键发一次请求,右边等停手 400ms 才发一次 */
          label: '输入防抖', size: 'w',
          css: UI + `
.x .col{position:absolute;top:6px;width:46%;display:grid;gap:5px}
.x .c0{left:3%}
.x .c1{right:3%}
.x .lab{line-height:14px;font-size:12px;font-weight:900;color:var(--fg)}
.x .box{display:flex;align-items:center;height:28px;padding:0 9px;border-radius:7px;font-size:12px;font-weight:700;white-space:nowrap}
.x .box .ph{color:var(--ink2);font-weight:400}
.x .box .ph.off{display:none}
.x .caret{animation:debounce-blink0 1s steps(1) infinite}
@keyframes debounce-blink0{50%{opacity:0}}
.x .box .t.sel{background:var(--pick);box-shadow:0 0 0 3px var(--pick);border-radius:3px}
.x .wire{position:relative;height:20px;border-radius:10px;background:color-mix(in srgb,var(--ink) 7%,var(--paper))}
.x .wire::before{content:"";position:absolute;left:8px;right:46px;top:50%;height:2px;margin-top:-1px;border-radius:1px;background:color-mix(in srgb,var(--ink) 18%,var(--paper))}
.x .pulse{position:absolute;left:8px;top:50%;width:10px;height:10px;margin-top:-5px;border-radius:50%;background:var(--acc);box-shadow:0 0 0 2px var(--paper)}
.x .cnt{position:absolute;right:2px;top:2px;bottom:2px;min-width:40px;padding:0 5px;border-radius:8px;font-size:12px;font-weight:700;display:grid;place-items:center;font-variant-numeric:tabular-nums;color:var(--paper);background:var(--ink);transition:scale .18s cubic-bezier(.2,1.6,.4,1)}
.x .cnt.pop{scale:1.2}
.x .st{line-height:14px;font-size:12px;white-space:nowrap;color:var(--fg2)}`,
          html: ['c0', 'c1'].map((c, i) => '<div class="col ' + c + '"><div class="lab">' + ['不加防抖', '防抖 400ms'][i] + '</div><div class="box win"><span class="ph">输入搜索词</span><span class="t"></span><i class="caret"></i></div><div class="wire"><span class="cnt">0 次</span></div><div class="st">' + ['每按一个键发一次', '停手 400ms 才发一次'][i] + '</div></div>').join(''),
          js(root, api) {
            const cols = [api.q('.c0'), api.q('.c1')], KEYS = [0.25, 0.6, 0.95, 1.3], TEXT = '按钮阴影', P = 4.2, GAP = 0.4, CLEAR = 3.5;
            let prev = 0, got = [0, 0], sent = [];   /* sent:哪些请求已经出发过 */
            const shots = [];   /* 已经出发的小圆点:{el, 起, 列} */
            const shoot = (c, at) => { const el = document.createElement('i'); el.className = 'pulse'; cols[c].querySelector('.wire').appendChild(el); shots.push({ el, at, c }); };
            const count = (c) => { const el = cols[c].querySelector('.cnt'); setText(el, got[c] + ' 次'); el.classList.add('pop'); api.after(200, () => el.classList.remove('pop')); };
            api.tick((t) => {
              const lt = t % P;
              if (lt < prev) { shots.forEach((s) => s.el.remove()); shots.length = 0; got = [0, 0]; sent = []; [0, 1].forEach((c) => setText(cols[c].querySelector('.cnt'), '0 次')); }
              prev = lt;
              const n = lt >= CLEAR ? 0 : KEYS.filter((k) => lt >= k).length;
              [0, 1].forEach((c) => {
                const t = cols[c].querySelector('.t');
                setText(t, TEXT.slice(0, n)); cols[c].querySelector('.ph').classList.toggle('off', n > 0);
                t.classList.toggle('sel', lt >= CLEAR - 0.4 && lt < CLEAR);   /* 全选,然后清空 */
              });
              KEYS.forEach((k, i) => { if (lt >= k && !sent[i]) { sent[i] = true; shoot(0, k); } });
              if (lt >= KEYS[KEYS.length - 1] + GAP && !sent.d) { sent.d = true; shoot(1, KEYS[KEYS.length - 1] + GAP); }
              const run = cols[0].querySelector('.wire').clientWidth - 56;
              for (let i = shots.length - 1; i >= 0; i--) {
                const s = shots[i], k = (lt - s.at) / 0.5;
                if (k >= 1) { s.el.remove(); shots.splice(i, 1); got[s.c]++; count(s.c); continue; }
                s.el.style.transform = 'translateX(' + (k * run).toFixed(1) + 'px)';
              }
            });
          },
        },
        {
          /* 搜索框:打完字停一会儿才去搜,输入过程中显示「等待」 */
          label: '搜索框', size: 'h',
          css: UI + `
.x .box{position:absolute;left:6%;right:6%;top:6px;height:26px;display:flex;align-items:center;gap:5px;padding:0 9px;border-radius:8px;font-size:12px;font-weight:700;white-space:nowrap}
.x .box .ico{color:var(--ink2)}
.x .st{position:absolute;left:7%;top:34px;display:flex;align-items:center;gap:5px;line-height:14px;font-size:12px;color:var(--fg2)}
.x .spin{width:11px;height:11px;border-radius:50%;border:2px solid color-mix(in srgb,var(--fg) 30%,var(--bg));border-top-color:var(--fg);animation:debounce-spin1 .7s linear infinite;display:none}
.x .st.busy .spin{display:block}
.x .res{position:absolute;left:6%;right:6%;top:52px;padding:3px;opacity:0;translate:0 -6px;transition:opacity .3s ease,translate .4s cubic-bezier(.2,.9,.3,1.2)}
.x.is-done .res{opacity:1;translate:0 0}
.x .row{display:flex;align-items:center;gap:6px;height:16px;padding:0 7px;border-radius:5px}
.x .row .ico{color:var(--acct)}
@keyframes debounce-spin1{to{rotate:360deg}}`,
          html: '<div class="box win">' + icon('search') + '<span class="t"></span><i class="caret"></i></div><div class="st"><i class="spin"></i><span></span></div>' +
            '<div class="res win">' + ['page', 'image', 'text'].map((n, i) => '<div class="row">' + icon(n) + '<span>' + ['深色模式规范', '深色主题配色', '深色模式走查'][i] + '</span></div>').join('') + '</div>',
          js(root, api) {
            const st = api.q('.st'), msg = st.lastElementChild, P = 4.2;
            api.tick((t) => {
              const lt = t % P, n = typed(lt, 0.25, 0.25, '深色').length;
              setText(api.q('.t'), '深色'.slice(0, n));
              const busy = lt >= 1.15 && lt < 1.55;
              root.classList.toggle('is-done', lt >= 1.55 && lt < 3.5);
              st.classList.toggle('busy', busy);
              setText(msg, !n ? '' : busy ? '正在搜索…' : lt < 1.15 ? '等待输入停止…' : lt < 3.5 ? '已发送 1 次请求' : '');
            });
          },
        },
        {
          /* 滑块:拖动时数值立刻跟着变,预览的圆角要停手 400ms 后才更新 */
          label: '滑块', size: 'h',
          css: UI + `
.x .top{position:absolute;left:6%;right:6%;top:7px;display:flex;justify-content:space-between;line-height:15px;font-size:12px;font-weight:900;color:var(--fg)}
.x .top b{font-variant-numeric:tabular-nums}
.x .sl{position:absolute;left:6%;right:6%;top:31px;height:22px}
.x .sl::before{content:"";position:absolute;left:0;right:0;top:50%;height:6px;margin-top:-3px;border-radius:3px;background:color-mix(in srgb,var(--fg) 24%,var(--bg))}
.x .fill{position:absolute;left:0;top:50%;height:6px;margin-top:-3px;border-radius:3px;background:var(--fg);width:calc(var(--p) * 100%)}
.x .th{position:absolute;left:calc(var(--p) * 100%);top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:var(--paper);box-shadow:0 0 0 2px var(--acc),0 0 0 4px var(--paper),0 2px 5px color-mix(in srgb,#000 25%,transparent)}
.x .prev{position:absolute;left:6%;right:6%;top:62px;height:42px;display:flex;align-items:center;gap:9px;padding:0 10px;border-radius:9px}
.x .sq{flex:none;width:26px;height:26px;background:var(--ink);border-radius:var(--r);transition:border-radius .3s ease}
.x .prev b{font-size:16px;font-weight:900;font-variant-numeric:tabular-nums}
.x .prev span{margin-left:auto;font-size:12px;white-space:nowrap;color:var(--ink2)}`,
          html: '<div class="top"><span>圆角</span><b class="now"></b></div><div class="sl"><i class="fill"></i><i class="th"></i></div><div class="prev win"><i class="sq"></i><b class="ap"></b><span class="ss"></span></div>',
          js(root, api) {
            const P = 5, mv = (lt, a, b, p, q) => (lt < a ? p : lt < b ? p + (q - p) * ease((lt - a) / (b - a)) : q);
            const pos = (lt) => mv(lt, 0.3, 1.5, 0.15, 0.85), pos2 = (lt) => mv(lt, 2.8, 3.8, 0.85, 0.15);
            let ap = null;
            api.tick((t) => {
              const lt = t % P;
              const p = lt < 2.8 ? pos(lt) : pos2(lt), v = Math.round(p * 32);
              root.style.setProperty('--p', p.toFixed(4));
              setText(api.q('.now'), v + 'px');
              /* 停手 400ms 后才应用:1.5+0.4 和 3.8+0.4 */
              const k = lt < 1.9 ? 0 : lt < 4.2 ? 1 : 2, val = [5, 27, 5][k];
              if (k !== ap) { ap = k; setText(api.q('.ap'), val + 'px'); api.q('.sq').style.setProperty('--r', val + 'px'); }
              const wait = (lt >= 1.5 && lt < 1.9) || (lt >= 3.8 && lt < 4.2);
              setText(api.q('.ss'), lt < 0.3 ? '' : wait ? '400ms 后应用' : lt < 1.5 || (lt >= 2.8 && lt < 3.8) ? '拖动中…' : '已应用');
            });
          },
        },
      ],
    },

    {
      id: 'inline-edit', zh: '内联编辑', en: 'Inline Editing', desc: '就地编辑',
      demos: [
        (() => {
          const aim = {};
          return {
          /* 点一下文字,原位变成输入框;改完点旁边的勾保存 */
          label: '点击编辑', size: 'h', how: 'click',
          ghost: { period: 4800, click: [0.3, 0.76], at: path([[0, (w, h) => [w * 0.9, h * 0.9]], [0.22, (w, h) => go(aim.a, [w * 0.42, h * 0.5])], [0.5, (w, h) => go(aim.a, [w * 0.42, h * 0.5])], [0.64, (w, h) => go(aim.b, [w * 0.86, h * 0.5])]]) },
          css: UI + `
.x .row{position:absolute;left:8%;right:8%;top:22%;display:flex;align-items:center;gap:6px;height:36px;padding:0 5px 0 11px;border-radius:9px;transition:box-shadow .2s ease}
.x.is-edit .row{box-shadow:0 0 0 2px var(--acc),0 8px 22px color-mix(in srgb,#000 28%,transparent)}
.x .lab{flex:none;font-size:12px;color:var(--ink2)}
.x .val{flex:1;min-width:0;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;cursor:text}
.x .caret{display:none}
.x.is-edit .caret{display:inline-block;animation:inline-edit-blink0 1s steps(1) infinite}
@keyframes inline-edit-blink0{50%{opacity:0}}
.x .pen{flex:none;width:26px;height:26px;display:grid;place-items:center;border-radius:7px;color:var(--ink2);background:var(--soft);cursor:pointer}
.x .pen .ok{display:none}
.x.is-edit .pen{color:var(--paper);background:var(--ink)}
.x.is-edit .pen .ok{display:block}
.x.is-edit .pen .p{display:none}
.x .saved{position:absolute;right:8%;top:calc(22% + 42px);display:flex;align-items:center;gap:4px;font-size:12px;font-weight:700;color:var(--fg);opacity:0;translate:0 4px;transition:opacity .3s ease,translate .3s ease}
.x .saved .ico{color:var(--acct)}
.x.is-save .saved{opacity:1;translate:0 0}`,
          html: '<div class="row win"><span class="lab">标题</span><span class="val">未命名页面</span><i class="caret"></i><span class="pen"><span class="p">' + icon('pen') + '</span><span class="ok">' + icon('check') + '</span></span></div>' +
            '<div class="saved">' + icon('check') + '已保存</div>',
          js(root, api) {
            const val = api.q('.val'), OLD = '未命名页面', NEW = '首页改版', P = 4.8;
            let t0 = -1, now = 0, prev = 0;
            aim.a = () => center(root, val); aim.b = () => center(root, api.q('.pen'));
            api.tick((t) => {
              now = t; const u = (t % P) / P;
              if (u < prev) { root.classList.remove('is-edit', 'is-save'); setText(val, OLD); t0 = -1; }
              prev = u;
              if (t0 >= 0) setText(val, typed(now - t0 - 0.45, 0, 0.16, NEW));
            });
            api.tap((e) => {
              if (e.target.closest('.pen')) { root.classList.remove('is-edit'); root.classList.add('is-save'); t0 = -1; return; }
              if (e.target.closest('.val') && !root.classList.contains('is-edit')) { root.classList.remove('is-save'); root.classList.add('is-edit'); t0 = now; }
            });
          },
          };
        })(),
        (() => {
          const aim = {};
          return {
          /* 表格:点哪个单元格哪个变成输入框,点别处保存 */
          label: '表格单元格', size: 'h', how: 'click',
          ghost: { period: 4800, click: [0.3, 0.76], at: path([[0, (w, h) => [w * 0.9, h * 0.9]], [0.22, (w, h) => go(aim.a, [w * 0.71, h * 0.56])], [0.5, (w, h) => go(aim.a, [w * 0.71, h * 0.56])], [0.64, (w, h) => go(aim.b, [w * 0.71, h * 0.3])]]) },
          css: UI + `
.x .tb{position:absolute;left:7%;right:7%;top:30px;display:grid;grid-template-columns:42% 58%;border-radius:8px;overflow:hidden}
.x .tb div{display:flex;align-items:center;height:21px;padding:0 8px;font-size:12px;white-space:nowrap;border-bottom:1px solid var(--line)}
.x .tb div:nth-child(odd){border-right:1px solid var(--line)}
.x .tb div:nth-last-child(-n+2){border-bottom:0}
.x .h{font-weight:700;color:var(--ink2);background:var(--soft)}
.x .cell{position:relative;font-weight:700;cursor:text}
.x .cell.on{box-shadow:inset 0 0 0 2px var(--acc)}
.x .cell.ok{background:var(--pick);transition:background-color .6s ease}
.x .caret{display:none}
.x .cell.on .caret{display:inline-block;animation:inline-edit-blink1 1s steps(1) infinite}
@keyframes inline-edit-blink1{50%{opacity:0}}`,
          html: '<div class="tb win"><div class="h">成员</div><div class="h">角色</div><div class="cell">赵俊</div><div class="cell" data-new="前端开发">测试开发</div><div class="cell">林小满</div><div class="cell">交互设计</div></div>',
          js(root, api) {
            const cells = api.qa('.cell'), P = 4.8;
            let cur = null, t0 = -1, now = 0, prev = 0;
            aim.a = () => center(root, cells[1]); aim.b = () => center(root, api.q('.h'));
            const commit = () => {
              if (!cur) return;
              const el = cur; cur = null; t0 = -1; el.classList.remove('on'); el.classList.add('ok');
              api.after(700, () => el.classList.remove('ok'));
            };
            api.tick((t) => {
              now = t; const u = (t % P) / P;
              if (u < prev) { cells.forEach((c) => { c.classList.remove('on', 'ok'); }); cur = null; t0 = -1; setText(cells[1], '测试开发'); }
              prev = u;
              if (cur) setText(cur, typed(now - t0 - 0.45, 0, 0.16, cur.dataset.new || ''));
            });
            api.tap((e) => {
              const c = e.target.closest('.cell');
              if (c === cur) return;
              commit();
              if (c) { cur = c; t0 = now; c.classList.add('on'); c.innerHTML = '<span></span><i class="caret"></i>'; setText(c.firstElementChild, c.textContent); }
            });
          },
          };
        })(),
        (() => {
          const aim = {};
          return {
          /* 待办:点一下方框勾选,双击文字进入编辑 */
          label: '双击待办', size: 'w', how: 'click',
          ghost: { period: 5000, click: [0.3, 0.335, 0.82], at: path([[0, (w, h) => [w * 0.9, h * 0.9]], [0.22, (w, h) => go(aim.a, [w * 0.3, h * 0.5])], [0.5, (w, h) => go(aim.a, [w * 0.3, h * 0.5])], [0.62, (w, h) => [w * 0.82, h * 0.86]]]) },
          css: UI + `
.x .list{position:absolute;left:4%;top:8%;width:58%;padding:5px;border-radius:10px}
.x .it{position:relative;display:flex;align-items:center;gap:7px;height:27px;padding:0 7px;border-radius:7px;font-size:12px;font-weight:700}
.x .ck{flex:none;width:15px;height:15px;border-radius:5px;border:1.5px solid color-mix(in srgb,var(--ink) 45%,var(--paper));display:grid;place-items:center;color:transparent;cursor:pointer;transition:background-color .15s ease,border-color .15s ease}
.x .ck .ico{width:11px;height:11px}
.x .tx{flex:1;min-width:0;white-space:nowrap;overflow:hidden;cursor:text}
.x .caret{display:none}
.x .it.on{box-shadow:inset 0 0 0 2px var(--acc)}
.x .it.on .caret{display:inline-block;animation:inline-edit-blink2 1s steps(1) infinite}
@keyframes inline-edit-blink2{50%{opacity:0}}
.x .it.done .ck{background:var(--ink);border-color:var(--ink);color:var(--paper)}
.x .it.done .tx{color:var(--ink2);text-decoration:line-through}
.x .note{position:absolute;right:4%;top:27%;width:31%;display:grid;gap:10px}
.x .note div{display:flex;align-items:center;gap:7px;line-height:17px;font-size:12px;font-weight:700;color:var(--fg)}
.x .note .kbd{flex:none;box-shadow:0 2px 0 color-mix(in srgb,var(--ink) 45%,var(--paper)),inset 0 0 0 1px color-mix(in srgb,var(--ink) 28%,var(--paper))}`,
          html: '<div class="list win">' + ['整理画板命名', '补全空状态', '导出标注稿'].map((n) => '<div class="it"><span class="ck">' + icon('check') + '</span><span class="tx">' + n + '</span><i class="caret"></i></div>').join('') + '</div>' +
            '<div class="note"><div><span class="kbd">单击</span>勾选完成</div><div><span class="kbd">双击</span>编辑文字</div></div>',
          js(root, api) {
            const items = api.qa('.it'), tx = items.map((i) => i.querySelector('.tx')), OLD = '补全空状态', NEW = '补全加载动画', P = 5;
            let cur = -1, t0 = -1, now = 0, prev = 0, last = -1, lastAt = -9;
            aim.a = () => center(root, tx[1]);
            api.tick((t) => {
              now = t; const u = (t % P) / P;
              if (u < prev) { items.forEach((i) => i.classList.remove('on', 'done')); cur = -1; t0 = -1; setText(tx[1], OLD); }
              prev = u;
              if (cur >= 0) setText(tx[cur], typed(now - t0 - 0.45, 0, 0.16, NEW));
            });
            api.tap((e) => {
              const it = e.target.closest('.it'), i = items.indexOf(it);
              if (cur >= 0 && i !== cur) { items[cur].classList.remove('on'); cur = -1; return; }   /* 点别处:保存 */
              if (!it) return;
              if (e.target.closest('.ck')) { it.classList.toggle('done'); return; }
              if (i === last && now - lastAt < 0.36) { items[i].classList.remove('done'); items[i].classList.add('on'); cur = i; t0 = now; last = -1; return; }   /* 双击:编辑 */
              last = i; lastAt = now;
            });
          },
          };
        })(),
      ],
    },
    {
      id: 'progressive-disclosure', zh: '渐进式披露', en: 'Progressive Disclosure', desc: '逐步增加复杂度',
      demos: [
        (() => {
          const aim = {};
          return {
          /* 设置表单:常用的两项先摆出来,高级选项要点「显示更多」才展开 */
          label: '显示更多', size: 't', how: 'click',
          ghost: { period: 4800, click: [0.3, 0.78], at: path([[0, (w, h) => [w * 0.9, h * 0.9]], [0.22, (w, h) => go(aim.a, [w * 0.6, h * 0.52])], [0.9, (w, h) => go(aim.a, [w * 0.6, h * 0.52])]]) },
          css: UI + `
.x .form{position:absolute;left:19%;right:19%;top:8%;padding:10px 14px 5px;border-radius:12px}
.x .ttl{line-height:26px;font-size:14px;font-weight:900}
.x .fr{display:flex;align-items:center;gap:10px;height:28px;font-size:12px}
.x .fr .k{flex:none;width:36%;color:var(--ink2)}
.x .fr .v{flex:1;min-width:0;height:24px;display:flex;align-items:center;padding:0 8px;border-radius:6px;font-weight:700;white-space:nowrap;overflow:hidden;background:var(--soft)}
.x .fr .v .ico{margin-left:auto;color:var(--ink2)}
.x .adv{display:grid;max-height:0;overflow:hidden;transition:max-height .45s cubic-bezier(.2,.8,.2,1)}
.x.is-open .adv{max-height:90px}
.x .more{display:flex;align-items:center;gap:4px;height:30px;margin-top:5px;border-top:1px solid var(--line);font-size:12px;font-weight:900;color:var(--acct);cursor:pointer;user-select:none}
.x .more .ico{margin-left:auto;transition:rotate .4s ease}
.x.is-open .more .ico{rotate:180deg}
.x .more .less{display:none}
.x.is-open .more .less{display:inline}
.x.is-open .more .more-t{display:none}`,
          html: '<div class="form win"><div class="ttl">项目设置</div>' +
            [['名称', '首页改版', ''], ['可见范围', '团队成员', 'chev']].map((f) => '<div class="fr"><span class="k">' + f[0] + '</span><span class="v">' + f[1] + (f[2] ? icon(f[2]) : '') + '</span></div>').join('') +
            '<div class="adv">' + [['访问权限', '仅编辑者'], ['通知', '所有评论'], ['版本历史', '保留 30 天']].map((f) => '<div class="fr"><span class="k">' + f[0] + '</span><span class="v">' + f[1] + '</span></div>').join('') + '</div>' +
            '<div class="more"><span class="more-t">显示更多选项</span><span class="less">收起选项</span>' + icon('chev') + '</div></div>',
          js(root, api) {
            const P = 4.8;
            let prev = 0;
            aim.a = () => center(root, api.q('.more'));
            api.tap((e) => { if (e.target.closest('.more')) root.classList.toggle('is-open'); });
            api.tick((t) => { const u = (t % P) / P; if (u < prev) root.classList.remove('is-open'); prev = u; });
          },
          };
        })(),
        {
          /* 分步表单:一次只问一件事,点「下一步」才看到下一页 */
          label: '分步表单', size: 'h', how: 'click',
          ghost: { period: 5200, click: [0.26, 0.5, 0.74], at: path([[0, (w, h) => [w * 0.9, h * 0.9]], [0.2, (w, h) => [w * 0.74, h * 0.84]], [0.9, (w, h) => [w * 0.74, h * 0.84]]]) },
          css: UI + `
.x .steps{position:absolute;left:7%;right:7%;top:30px;height:34px;display:flex;justify-content:space-between}
.x .steps::before,.x .steps::after{content:"";position:absolute;left:12%;top:8px;height:2px;border-radius:1px;background:color-mix(in srgb,var(--fg) 30%,var(--bg))}
.x .steps::before{width:76%}
.x .steps::after{width:calc(var(--s,0) * 38%);background:var(--fg);transition:width .4s ease}
.x .s{position:relative;z-index:1;width:24%;display:grid;justify-items:center;gap:3px;line-height:12px;font-size:12px;font-weight:700;color:var(--fg2);transition:color .3s ease}
.x .s b{display:grid;place-items:center;width:18px;height:18px;border-radius:50%;font-size:12px;color:var(--bg);background:transparent;box-shadow:inset 0 0 0 2px var(--fg);transition:background-color .3s ease,box-shadow .3s ease}
.x .s.now,.x .s.past{color:var(--fg)}
.x .s.now b{box-shadow:inset 0 0 0 2px var(--fg),0 0 0 3px var(--paper),0 0 0 5px var(--acc)}
.x .s.past b{background:var(--fg);box-shadow:inset 0 0 0 2px var(--fg)}
.x .body{position:absolute;left:7%;right:7%;top:68px;height:26px}
.x .pane{position:absolute;inset:0;display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;opacity:0;translate:14px 0;transition:opacity .3s ease,translate .4s cubic-bezier(.2,.9,.3,1.2)}
.x .pane.on{opacity:1;translate:0 0}
.x .pane .k{flex:none;color:var(--fg2)}
.x .pane .v{flex:1;min-width:0;height:26px;display:flex;align-items:center;padding:0 9px;border-radius:7px;white-space:nowrap;overflow:hidden}
.x .pane small{display:grid;gap:1px;line-height:12px;color:var(--fg2)}
.x .pane small b{color:var(--fg)}
.x .btn{position:absolute;right:7%;width:46%;top:98px;height:26px;display:grid;place-items:center;border-radius:8px;font-size:12px;font-weight:900;white-space:nowrap;color:var(--paper);background:var(--ink);cursor:pointer;transition:translate .15s ease}
.x .btn.hit{translate:0 2px}
.x .btn .ico{margin-right:4px}`,
          html: '<div class="steps">' + ['账号', '资料', '确认'].map((n, i) => '<div class="s"><b>' + (i + 1) + '</b><span>' + n + '</span></div>').join('') + '</div>' +
            '<div class="body"><div class="pane on"><span class="k">邮箱</span><span class="v win">zhao@studio.cn</span></div><div class="pane"><span class="k">昵称</span><span class="v win">赵小俊</span></div>' +
            '<div class="pane"><span class="k">确认</span><small><span>邮箱 <b>zhao@studio.cn</b></span><span>昵称 <b>赵小俊</b></span></small></div></div><div class="btn">下一步</div>',
          js(root, api) {
            const btn = api.q('.btn'), dots = api.qa('.s'), panes = api.qa('.pane'), P = 5.2;
            let step = 0, prev = 0;
            const show = () => {
              root.style.setProperty('--s', Math.min(2, step));
              dots.forEach((d, i) => { d.classList.toggle('past', i < step); d.classList.toggle('now', i === step); });
              panes.forEach((p, i) => p.classList.toggle('on', i === step));
              btn.innerHTML = step < 2 ? '下一步' : step === 2 ? '提交' : icon('check') + '已提交';
            };
            api.tap((e) => {
              if (!e.target.closest('.btn') || step > 2) return;
              step++; show();
              btn.classList.add('hit'); api.after(180, () => btn.classList.remove('hit'));
            });
            api.tick((t) => { const u = (t % P) / P; if (u < prev && step) { step = 0; show(); } prev = u; });
          },
        },
        {
          /* 次级操作平时藏起来,指针停到哪一行,哪一行才显示 */
          label: '悬停操作', size: 'h', how: 'hover',
          ghost: { period: 5200, at: path([[0, (w, h) => [w * 0.08, h * 0.96]], [0.2, (w, h) => [w * 0.5, h * 0.19]], [0.36, (w, h) => [w * 0.5, h * 0.19]], [0.5, (w, h) => [w * 0.5, h * 0.42]], [0.66, (w, h) => [w * 0.5, h * 0.42]], [0.8, (w, h) => [w * 0.5, h * 0.64]]]) },
          css: UI + `
.x .list{position:absolute;left:6%;right:6%;top:8px;padding:4px;display:grid;gap:4px;border-radius:10px}
.x .it{position:relative;display:flex;align-items:center;height:26px;padding:0 4px 0 9px;border-radius:7px;font-size:12px;font-weight:700}
.x .it .tx{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.x .ops{position:absolute;right:4px;top:3px;bottom:3px;display:flex;gap:3px;padding:2px;border-radius:6px;background:var(--paper);opacity:0;translate:8px 0;transition:opacity .25s ease,translate .3s cubic-bezier(.2,.9,.3,1.2)}
.x .it.on .ops{opacity:1;translate:0 0}
.x .ops i{display:grid;place-items:center;width:20px;border-radius:4px;background:var(--soft);color:var(--ink)}
.x .ops i:first-child{color:var(--acct)}
.x .ops .ico{width:13px;height:13px}`,
          html: '<div class="list win">' + ['品牌规范 v2', '组件库 2026', '图标导出'].map((n) => '<div class="it"><span class="tx">' + n + '</span><span class="ops"><i>' + icon('swap') + '</i><i>' + icon('x') + '</i></span></div>').join('') + '</div>',
          js(root, api) {
            const rows = api.qa('.it');
            /* 指针(真实的或幽灵的)在哪一行,哪一行就显示操作 */
            api.on(root, 'pointermove', (e) => {
              const p = at(root, e), s = root.getBoundingClientRect();
              rows.forEach((r) => { const b = r.getBoundingClientRect(); r.classList.toggle('on', p[1] >= b.top - s.top && p[1] <= b.bottom - s.top); });
            });
          },
        },
      ],
    },
    {
      id: 'undo', zh: '撤销模式', en: 'Undo Pattern', desc: '撤销操作',
      demos: [
        {
          /* 画布自己画出三笔;点一次撤销少一笔,重做再加回来 */
          label: '绘图回退', size: 't', how: 'click',
          ghost: { period: 6000, click: [0.5, 0.62, 0.74], at: path([[0, (w, h) => [w * 0.012, h * 0.56]], [0.4, (w, h) => [w * 0.012, h * 0.56]], [0.46, (w, h) => [w * 0.43, h * 0.875]]]) },
          css: UI + `
.x .pad{position:absolute;left:7%;right:7%;top:7%;height:176px;border-radius:12px;overflow:hidden}
.x .pad canvas{position:absolute;inset:0;width:100%;height:100%}
.x .tools{position:absolute;left:50%;bottom:16px;translate:-50% 0;display:flex;align-items:center;gap:4px;padding:4px;border-radius:10px}
.x .tb{display:grid;place-items:center;width:30px;height:26px;border-radius:7px;color:var(--ink);background:var(--soft);cursor:pointer;transition:opacity .2s ease,background-color .15s ease,color .15s ease}
.x .tb.off{opacity:.3}
.x .tb.hit{color:var(--paper);background:var(--ink)}
.x .n{padding:0 9px;font-size:12px;font-weight:700;color:var(--ink2);font-variant-numeric:tabular-nums}`,
          html: '<div class="pad win"><canvas></canvas></div><div class="tools win"><span class="tb u" aria-label="撤销">' + icon('undo') + '</span><span class="tb r" aria-label="重做">' + icon('redo') + '</span><span class="n"></span></div>',
          js(root, api) {
            const u = api.q('.u'), r = api.q('.r'), n = api.q('.n'), P = 6, START = [0.15, 0.85, 1.55], DUR = 0.6;
            /* 三笔:太阳、山、地平线。每笔是一串等距的点 */
            const line = (pts, k) => { const out = []; for (let i = 1; i < pts.length; i++) for (let j = 0; j < k; j++) out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * j / k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * j / k]); out.push(pts[pts.length - 1]); return out; };
            const sun = []; for (let i = 0; i <= 60; i++) sun.push([0.72 + Math.cos(i / 60 * 6.283 - 1.57) * 0.17, 0.34 + Math.sin(i / 60 * 6.283 - 1.57) * 0.2]);
            const ST = [sun, line([[0.06, 0.66], [0.25, 0.34], [0.42, 0.58], [0.57, 0.4], [0.74, 0.64], [0.94, 0.46]], 10),
              line([[0.05, 0.84], [0.2, 0.81], [0.35, 0.85], [0.5, 0.81], [0.65, 0.85], [0.8, 0.81], [0.95, 0.84]], 10)];
            let stack = [], redo = [], drawn = 0, prev = 0, fade = [], now = 0;
            const paint = () => {
              [u, r].forEach((b, i) => { const off = !(i ? redo : stack).length; b.classList.toggle('off', off); b.style.pointerEvents = off ? 'none' : ''; });
              setText(n, stack.length + ' 笔');
            };
            const hit = (b) => { b.classList.add('hit'); api.after(200, () => b.classList.remove('hit')); };
            api.tap((e) => {
              if (e.target.closest('.u') && stack.length) { hit(u); fade.push({ i: stack.pop(), t: now }); redo.push(fade[fade.length - 1].i); paint(); }
              else if (e.target.closest('.r') && redo.length) { hit(r); stack.push(redo.pop()); paint(); }
            });
            pad(api, api.q('.pad'), (c, t, dt, W, H) => {
              now = t;
              const lt = t % P;
              if (lt < prev) { stack = []; redo = []; drawn = 0; fade = []; paint(); }
              prev = lt;
              const prog = drawn < ST.length ? Math.max(0, Math.min(1, (lt - START[drawn]) / DUR)) : 0;
              if (prog >= 1) { stack.push(drawn++); paint(); }
              c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = api.var('--ink');
              const plot = (i, k, a) => {
                const p = ST[i], m = Math.max(2, Math.round(p.length * k));
                c.globalAlpha = a; c.beginPath(); c.moveTo(p[0][0] * W, p[0][1] * H);
                for (let j = 1; j < m; j++) c.lineTo(p[j][0] * W, p[j][1] * H);
                c.stroke();
              };
              stack.forEach((i) => plot(i, 1, 1));
              /* 撤销的那一笔淡出 */
              for (let i = fade.length - 1; i >= 0; i--) { const f = fade[i], k = 1 - (now - f.t) / 0.3; if (k <= 0) { fade.splice(i, 1); continue; } plot(f.i, 1, k); }
              if (drawn < ST.length && prog > 0) plot(drawn, prog, 1);
              c.globalAlpha = 1;
            });
            paint();
          },
        },
        (() => {
          const aim = {};
          return {
          /* 归档一封邮件,底下出现提示条;点「撤销」邮件回到列表 */
          label: '撤销提示条', size: 'h', how: 'click',
          ghost: { period: 4800, click: [0.28, 0.74], at: path([[0, (w, h) => [w * 0.9, h * 0.9]], [0.2, (w, h) => go(aim.a, [w * 0.84, h * 0.36])], [0.46, (w, h) => go(aim.a, [w * 0.84, h * 0.36])], [0.62, (w, h) => go(aim.b, [w * 0.72, h * 0.66])]]) },
          css: UI + `
.x .list{position:absolute;left:6%;right:6%;top:22px;padding:4px;border-radius:10px;display:grid}
.x .it{display:flex;align-items:center;gap:6px;height:30px;padding:0 4px 0 8px;border-radius:7px;font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;transition:height .4s cubic-bezier(.2,.8,.2,1),opacity .3s ease}
.x .it .tx{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.x .it .d{font-size:12px;font-weight:400;color:var(--ink2)}
.x .arc{flex:none;height:22px;padding:0 7px;display:grid;place-items:center;border-radius:6px;background:var(--soft);color:var(--ink);cursor:pointer}
.x .tools{position:absolute;left:6%;right:6%;top:66px;height:30px;display:flex;align-items:center;gap:6px;padding:0 6px 0 10px;border-radius:8px;font-size:12px;font-weight:700;white-space:nowrap;color:var(--paper);background:var(--ink);opacity:0;translate:0 4px;transition:opacity .3s ease,translate .4s cubic-bezier(.2,.9,.3,1.2)}
.x.is-gone .tools{opacity:1;translate:0 0}
.x.is-gone .it.g{height:0;opacity:0}
.x .tools span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.x .undo{flex:none;height:22px;padding:0 9px;display:grid;place-items:center;border-radius:6px;font-weight:900;color:var(--paper);background:color-mix(in srgb,var(--paper) 16%,var(--ink));cursor:pointer;text-decoration:underline;text-underline-offset:2px}`,
          html: '<div class="list win"><div class="it g"><span class="tx">周报</span><span class="d">周五</span><span class="arc">归档</span></div><div class="it"><span class="tx">评审纪要</span><span class="d">周四</span><span class="arc">归档</span></div></div>' +
            '<div class="tools win">' + '<span>已归档「周报」</span><span class="undo">撤销</span></div>',
          js(root, api) {
            const P = 4.8;
            let prev = 0;
            aim.a = () => center(root, api.q('.arc')); aim.b = () => center(root, api.q('.undo'));
            api.tap((e) => {
              if (e.target.closest('.arc')) root.classList.add('is-gone');
              else if (e.target.closest('.undo')) root.classList.remove('is-gone');
            });
            api.tick((t) => { const u = (t % P) / P; if (u < prev) root.classList.remove('is-gone'); prev = u; });
          },
          };
        })(),
        (() => {
          const aim = {};
          return {
          /* 删除列表项后,原位留一条「已删除　撤销」,点撤销它就回来 */
          label: '删除撤销', size: 'h', how: 'click',
          ghost: { period: 4800, click: [0.28, 0.74], at: path([[0, (w, h) => [w * 0.9, h * 0.9]], [0.2, (w, h) => go(aim.a, [w * 0.9, h * 0.5])], [0.46, (w, h) => go(aim.a, [w * 0.9, h * 0.5])], [0.62, (w, h) => go(aim.b, [w * 0.8, h * 0.5])]]) },
          css: UI + `
.x .list{position:absolute;left:6%;right:6%;top:24px;padding:4px;border-radius:10px;display:grid;gap:3px}
.x .it{position:relative;display:flex;align-items:center;height:23px;padding:0 4px 0 9px;border-radius:7px;font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden}
.x .it .tx{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;transition:opacity .3s ease}
.x .del{position:relative;z-index:1;flex:none;width:22px;height:22px;display:grid;place-items:center;border-radius:6px;background:var(--soft);color:var(--ink);cursor:pointer}
.x .del .ico{width:13px;height:13px}
.x .msg{position:absolute;inset:0;display:flex;align-items:center;gap:4px;padding:0 4px 0 9px;border-radius:7px;font-weight:400;font-style:italic;color:var(--ink2);background:repeating-linear-gradient(135deg,var(--soft) 0 6px,transparent 6px 12px);opacity:0;transition:opacity .3s ease}
.x .msg b{margin-left:auto;font-style:normal;font-weight:900;color:var(--ink);text-decoration:underline;text-underline-offset:2px;cursor:pointer;padding:4px 6px}
.x .it.is-gone .tx,.x .it.is-gone .del{opacity:0;pointer-events:none}
.x .it.is-gone .msg{opacity:1}`,
          html: '<div class="list win">' + ['品牌字体授权', '组件库整理', '图标导出清单'].map((x) => '<div class="it"><span class="tx">' + x + '</span><span class="del">' + icon('x') + '</span><span class="msg"><span>已删除</span><b class="undo">撤销</b></span></div>').join('') + '</div>',
          js(root, api) {
            const P = 4.8, dels = api.qa('.it');
            let prev = 0;
            aim.a = () => center(root, dels[1].querySelector('.del')); aim.b = () => center(root, dels[1].querySelector('.undo'));
            api.tap((e) => {
              const it = e.target.closest('.it');
              if (!it) return;
              if (e.target.closest('.del')) it.classList.add('is-gone');
              else if (e.target.closest('.undo')) it.classList.remove('is-gone');
            });
            api.tick((t) => { const u = (t % P) / P; if (u < prev) dels.forEach((d) => d.classList.remove('is-gone')); prev = u; });
          },
          };
        })(),
      ],
    },
  ]);
})();

/*! 视觉风格:便当网格、新拟物化、黏土拟态、新粗野主义、网格渐变、极光渐变、胶片颗粒、半调、双色调。
 *  玻璃拟态 glass 在 _reference.js 里。写法见 DEMO_CONTRACT.md。 */
(function () {
  const VC = (window.VC = window.VC || {});

  /* ---------- 小工具 ---------- */

  /* 铺满瓦片的 canvas:尺寸跟随瓦片,每帧清屏后调 draw(ctx, t, dt, W, H) */
  function canvas(api, draw) {
    const c = api.q('canvas'), ctx = c.getContext('2d');
    let W = 0, H = 0;
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = c.clientWidth || api.root.clientWidth;
      H = c.clientHeight || api.root.clientHeight;
      c.width = Math.max(1, Math.round(W * dpr));
      c.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    api.onResize(fit);
    fit();
    api.tick((t, dt) => { ctx.clearRect(0, 0, W, H); draw(ctx, t, Math.min(dt, 0.05), W, H); });
    return ctx;
  }

  /* 深浅两色。--fg / --ink / --paper 里最深的写进 --dk,最浅的写进 --lt(默认就是 --fg 和 --paper);
   * 纸墨里较深、较浅的另记为 --lo / --hi。这样不管这套配色是浅纸还是暗纸,亮面和暗面的方向都对。 */
  function shades(root, api) {
    const lum = (c) => {
      let h = String(c || '').replace('#', '');
      if (h.length === 3) h = h.replace(/./g, (ch) => ch + ch);
      const n = parseInt(h, 16);
      if (!n) return 0;
      return [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); })
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    };
    const cr = (x, y) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    let seen = '';
    api.tick(() => {
      const v = ['--fg', '--ink', '--paper', '--bg'].map((k) => api.var(k)), tag = v.join();
      if (tag === seen) return;
      seen = tag;
      const la = v.slice(0, 3).map(lum), lo = la[1] <= la[2] ? v[1] : v[2], hi = la[1] <= la[2] ? v[2] : v[1], s = root.style;
      const inv = la[0] > (la[1] + la[2]) / 2;
      s.setProperty('--dk', v[la.indexOf(Math.min.apply(null, la))]);
      s.setProperty('--lt', v[la.indexOf(Math.max.apply(null, la))]);
      s.setProperty('--lo', lo);
      s.setProperty('--hi', hi);
      /* 粗野主义的黑边:较深的那色在瓦片上看得出(对比度 ≥ 3)时,用「深色描边 + 浅色填充」;否则描边退回 --fg */
      const classic = cr(la[1] <= la[2] ? la[1] : la[2], lum(v[3])) >= 3;
      s.setProperty('--line', classic ? lo : v[0]);
      s.setProperty('--fill', classic || !inv ? hi : lo);
      s.setProperty('--on', classic || !inv ? lo : hi);
      /* inv:--fg 其实是浅色的那个(深色瓦片)。要「离文字更远」的颜色时据此在 --hi / --lo 之间选 */
      root.classList.toggle('inv', inv);
      /* dp:这套配色是暗纸(纸色比墨色深) */
      root.classList.toggle('dp', la[2] < la[1]);
    });
  }

  /* 内嵌照片:同名只解码一次 */
  const PHOTOS = {};
  function photo(name) {
    if (!PHOTOS[name]) { const im = new Image(); im.src = VC.img(name); PHOTOS[name] = im; }
    return PHOTOS[name];
  }

  /* 半调点阵:按 cell 的间距交错铺圆点,fn(i, j, x, y) 返回 0–1 的点径比例(0 就不画) */
  function dots(c, W, H, cell, fn) {
    const gc = Math.ceil(W / cell) + 1, gr = Math.ceil(H / cell) + 1;
    c.beginPath();
    for (let j = 0; j < gr; j++) for (let i = 0; i < gc; i++) {
      const x = i * cell + (j % 2 ? cell / 2 : 0), y = j * cell, r = fn(i, j, x, y) * cell * 0.7;
      if (r < 0.2) continue;
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, 6.2832);
    }
    c.fill();
  }
  function rrect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  const FONT = '"Noto Sans CJK SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16) || 0);

  const ICON = {
    music: 'M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm10-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    bolt: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
    cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    timer: 'M10 2h4M12 14l3-3M12 6a7 7 0 1 0 0 14 7 7 0 0 0 0-14z',
    heart: 'M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10z',
    camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
    bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
    check: 'M5 12l5 5L20 7',
    moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
    search: 'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l6 6',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    pin: 'M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    plane: 'M2 12l19-8-6 18-4-7-9-3z',
    back: 'M9 5h11v14H9l-6-7zM12 10l5 4M17 10l-5 4',
    enter: 'M20 5v9H8M12 10l-4 4 4 4',
    send: 'M4 12l16-8-5 16-3-6-8-2z',
    spark: 'M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M6 18l3-3M15 9l3-3',
  };
  const icon = (name, cls) => '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[name] + '"/></svg>';
  const SVG = '.x svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}';

  /* 胶片颗粒用的噪点:内联 SVG 的 feTurbulence,去色后做成 data URI 背景 */
  const NOISE = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

  VC.register('visual', [
    {
      id: 'bento', zh: '便当网格', en: 'Bento Grid', desc: '苹果风格卡片',
      demos: [
        {
          /* 2×2 的大卡、1×2 的长卡、三张小卡:格子大小不一但圆角和间距一致。轮流高亮一圈 */
          label: '小组件板', size: 't',
          css: SVG + `.x{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:2.4cqw;padding:3.4cqw 3.4cqw 27px}
.x .c{display:flex;flex-direction:column;justify-content:center;gap:2.2cqw;min-width:0;padding:3cqw;border-radius:3.8cqw;overflow:hidden;color:var(--fg);
 animation:bento-lit 5s ease-in-out infinite;animation-delay:calc(var(--k) * -1s)}
.x .c b{font-size:clamp(12px,3.8cqw,16px);font-weight:800;line-height:1.3}
.x .c span{font-size:12px;line-height:1.3;white-space:nowrap}
.x .big{grid-column:1/3;grid-row:1/3;flex-direction:row;align-items:center;gap:3.4cqw}
.x .art{display:grid;place-items:center;flex:none;width:15cqw;height:15cqw;border-radius:3cqw;color:var(--f2);background:linear-gradient(135deg,var(--b2),var(--acc))}
.x .art svg{width:7cqw;height:7cqw}
.x .tx{display:grid;gap:1cqw;min-width:0}
.x .bar{display:block;width:100%;height:4px;border-radius:99px;background:color-mix(in srgb,currentColor 24%,transparent)}
.x .bar u{display:block;width:46%;height:100%;border-radius:99px;background:currentColor}
.x .tall{grid-column:3;grid-row:1/3}
.x .tall svg{width:7cqw;height:7cqw;margin-bottom:1cqw}
.x .tall b{font-size:clamp(14px,5cqw,20px)}
.x .c.sm{flex-direction:row;align-items:center;gap:2.4cqw}
.x .c.sm svg{width:5.4cqw;height:5.4cqw;flex:none}
.x .c{--away:var(--hi)}.x.inv .c{--away:var(--lo)}
@keyframes bento-lit{0%,18%,100%{transform:translate(0,0) scale(1);background:var(--bg);box-shadow:0 0 0 color-mix(in srgb,#000 0%,transparent)}
8%{transform:translateY(-1cqw) scale(1.025);background:color-mix(in srgb,var(--bg) 60%,var(--away));box-shadow:0 10px 22px color-mix(in srgb,#000 24%,transparent)}}`,
          html: '<div class="c big" style="--k:0"><span class="art">' + icon('music') + '</span><div class="tx"><b>夜航</b><span>林小满　民谣</span><i class="bar"><u></u></i></div></div>' +
            '<div class="c tall" style="--k:1">' + icon('sun') + '<b>晴</b><span>适合出门散步</span></div>' +
            '<div class="c sm" style="--k:2">' + icon('bolt') + '<b>电量</b></div>' +
            '<div class="c sm" style="--k:3">' + icon('cal') + '<b>日程</b></div>' +
            '<div class="c sm" style="--k:4">' + icon('timer') + '<b>专注</b></div>',
          js(root, api) { shades(root, api); },
        }, {
          label: '数据看板', size: 'h',
          css: SVG + `.x{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:2.4cqw;padding:3.4cqw 3.4cqw 27px}
.x .c{display:flex;flex-direction:column;justify-content:center;gap:1.6cqw;min-width:0;padding:2.6cqw;border-radius:3.8cqw;color:var(--fg);overflow:hidden;
 animation:bento-dash 3.6s ease-in-out infinite;animation-delay:calc(var(--k) * -1.2s)}
.x .c b{font-size:12px;font-weight:800;line-height:1.3;white-space:nowrap}
.x .wide{grid-column:1/3;flex-direction:row;align-items:center;justify-content:space-between}
.x .cols{display:flex;align-items:flex-end;gap:1.6cqw;height:6.4cqw}
.x .cols i{display:block;width:2.4cqw;border-radius:99px 99px 2px 2px;background:currentColor;opacity:.55}
.x .cols i:nth-child(2){height:46%}.x .cols i:nth-child(1){height:30%}.x .cols i:nth-child(3){height:64%}.x .cols i:nth-child(4){height:52%}
.x .cols i:nth-child(5){height:88%}.x .cols i:nth-child(6){height:70%}.x .cols i:nth-child(7){height:100%}
.x .c svg{width:7cqw;height:7cqw}
.x .ring{stroke-dasharray:70 100;stroke-width:3.4;opacity:.9}
.x .c{--away:var(--hi)}.x.inv .c{--away:var(--lo)}
@keyframes bento-dash{0%,25%,100%{transform:translate(0,0);background:var(--bg);box-shadow:0 0 0 color-mix(in srgb,#000 0%,transparent)}
11%{transform:translateY(-2px);background:color-mix(in srgb,var(--bg) 60%,var(--away));box-shadow:0 8px 18px color-mix(in srgb,#000 22%,transparent)}}`,
          html: '<div class="c wide" style="--k:0"><b>本周专注</b><span class="cols"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></div>' +
            '<div class="c" style="--k:1"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="14" opacity=".25"/><circle class="ring" cx="18" cy="18" r="14" transform="rotate(-90 18 18)"/></svg><b>目标</b></div>' +
            '<div class="c" style="--k:2">' + icon('moon') + '<b>睡眠</b></div>',
          js(root, api) { shades(root, api); },
        }, {
          label: '价格卡', size: 'h',
          css: `.x{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:2.4cqw;padding:3.4cqw 3.4cqw 27px}
.x .c{display:flex;flex-direction:column;justify-content:center;gap:1.2cqw;min-width:0;padding:2.8cqw;border-radius:3.8cqw;color:var(--fg);overflow:hidden;white-space:nowrap;
 animation:bento-price 3.6s ease-in-out infinite;animation-delay:calc(var(--k) * -1.2s)}
.x .c b{font-size:clamp(12px,4.2cqw,15px);font-weight:800;line-height:1.3}
.x .c span{font-size:12px;line-height:1.35}
.x .pro{position:relative;grid-row:1/3;padding-top:12px;background:var(--paper);color:var(--ink);animation-name:bento-price-pro}
.x .tag{position:absolute;top:6px;right:6px;padding:2px 7px;border-radius:99px;font-size:12px;font-weight:800;line-height:1.3;background:var(--fg);color:var(--bg)}
.x .c{--away:var(--hi)}.x.inv .c{--away:var(--lo)}
@keyframes bento-price{0%,25%,100%{transform:translate(0,0) scale(1);background:var(--bg);box-shadow:0 0 0 color-mix(in srgb,#000 0%,transparent)}
11%{transform:translateY(-3px) scale(1.03);background:color-mix(in srgb,var(--bg) 60%,var(--away));box-shadow:0 8px 18px color-mix(in srgb,#000 24%,transparent)}}
@keyframes bento-price-pro{0%,25%,100%{transform:translate(0,0) scale(1);box-shadow:0 6px 16px color-mix(in srgb,#000 18%,transparent)}
11%{transform:translateY(-4px) scale(1.025);box-shadow:0 14px 26px color-mix(in srgb,#000 30%,transparent)}}`,
          html: '<div class="c pro" style="--k:0"><span class="tag">推荐</span><b>专业版</b><span>无限画板</span><span>4K 导出</span></div>' +
            '<div class="c" style="--k:1"><b>基础版</b><span>免费</span></div>' +
            '<div class="c" style="--k:2"><b>团队版</b><span>多人协作</span></div>',
          js(root, api) { shades(root, api); },
        },
      ],
    },
    {
      id: 'neumorphism', zh: '新拟物化', en: 'Neumorphism', desc: '柔和的浮雕 UI',
      demos: [
        {
          /* 元素和底子同色,形状全靠左上亮、右下暗两道阴影。按下时两道阴影翻到内侧 */
          label: '按钮', size: 'h',
          css: SVG + `.x{--dk:var(--fg);--lt:var(--paper);display:flex;align-items:center;justify-content:center;gap:7cqw;padding:0 4cqw 8cqw}
.x .btn{display:grid;place-items:center;height:40px;min-width:40px;padding:0 16px;border-radius:99px;background:var(--bg);color:var(--fg);font-size:13px;font-weight:800;white-space:nowrap;cursor:pointer;user-select:none;
 box-shadow:5px 5px 10px color-mix(in srgb,var(--dk) 40%,transparent),-5px -5px 10px color-mix(in srgb,var(--lt) 85%,transparent);transition:box-shadow .34s ease,transform .34s ease}
.x .btn.on{transform:scale(.96);box-shadow:inset 4px 4px 8px color-mix(in srgb,var(--dk) 40%,transparent),inset -4px -4px 8px color-mix(in srgb,var(--lt) 85%,transparent)}
.x .btn svg{width:18px;height:18px}
.x .ico{padding:0}`,
          html: '<div class="btn" data-k="0">开始设计</div><div class="btn ico" data-k="1">' + icon('heart') + '</div>',
          js(root, api) {
            shades(root, api);
            const bs = api.qa('.btn');
            let cur = -1;
            const press = (k) => bs.forEach((b, i) => b.classList.toggle('on', i === k));
            api.every(1250, () => { cur = (cur + 1) % 3; press(cur % 2); });
            /* 真鼠标按下去也陷下去 */
            api.on(root, 'pointerdown', (e) => { if (e.isTrusted) press(bs.indexOf(e.target.closest('.btn'))); });
            api.on(root, 'pointerup', (e) => { if (e.isTrusted) press(-1); });
            api.on(root, 'pointerleave', () => press(-1));
          },
        }, {
          label: '滑杆', size: 'h',
          css: `.x{--dk:var(--fg);--lt:var(--paper);--v:.5;display:grid;align-content:center;justify-items:center;gap:5cqw;padding:0 9cqw 9cqw}
.x .lab{display:flex;gap:.6em;font-size:12px;font-weight:800;white-space:nowrap}
.x .val{min-width:3.2em;text-align:right;font-variant-numeric:tabular-nums}
.x .track{position:relative;width:100%;height:34px;border-radius:99px;background:var(--bg);
 box-shadow:inset 3px 3px 7px color-mix(in srgb,var(--dk) 42%,transparent),inset -3px -3px 7px color-mix(in srgb,var(--lt) 85%,transparent)}
.x .thumb{position:absolute;left:calc(var(--v) * (100% - 38px));top:-2px;width:38px;height:38px;border-radius:50%;background:var(--bg);cursor:grab;
 box-shadow:4px 4px 9px color-mix(in srgb,var(--dk) 40%,transparent),-4px -4px 9px color-mix(in srgb,var(--lt) 85%,transparent);transition:box-shadow .2s ease}
.x.hold .thumb{cursor:grabbing;box-shadow:inset 3px 3px 6px color-mix(in srgb,var(--dk) 40%,transparent),inset -3px -3px 6px color-mix(in srgb,var(--lt) 85%,transparent)}`,
          html: '<div class="lab"><span>音量</span><span class="val">50%</span></div><div class="track"><div class="thumb"></div></div>',
          js(root, api) {
            shades(root, api);
            const track = api.q('.track'), val = api.q('.val');
            let hold = 0;
            const set = (v) => {
              v = Math.max(0, Math.min(1, v));
              root.style.setProperty('--v', v.toFixed(3));
              val.textContent = Math.round(v * 100) + '%';
            };
            api.tick((t) => {
              if (performance.now() < hold) { set((api.pointer.x - 19) / (track.clientWidth - 38)); return; }
              root.classList.remove('hold');
              set(0.5 + 0.46 * Math.sin(t * 1.45));
            });
            /* 真鼠标可以按住拖动 */
            api.on(track, 'pointerdown', (e) => { if (e.isTrusted) { hold = performance.now() + 1e9; root.classList.add('hold'); } });
            ['pointerup', 'pointercancel'].forEach((ty) => api.on(document, ty, (e) => { if (e.isTrusted) hold = performance.now() - 1; }));
          },
        },
        {
          label: '数字键盘', size: 'w',
          css: `.x{--dk:var(--fg);--lt:var(--paper);display:flex;align-items:flex-start;gap:5cqw;padding:4.6cqw 4.6cqw 0}
.x .scr{display:flex;flex:1;height:16cqw;min-height:52px;align-items:center;justify-content:center;border-radius:3.4cqw;background:var(--bg);color:var(--fg);
 font-size:clamp(16px,5.6cqw,22px);font-weight:800;letter-spacing:.16em;font-variant-numeric:tabular-nums;
 box-shadow:inset 4px 4px 8px color-mix(in srgb,var(--dk) 40%,transparent),inset -4px -4px 8px color-mix(in srgb,var(--lt) 85%,transparent)}
.x .scr.ok{letter-spacing:.04em;color:var(--fg)}
.x .pad{display:grid;grid-template-columns:repeat(4,7.8cqw);gap:2.1cqw;flex:none}
.x .key{display:grid;place-items:center;width:7.8cqw;height:7.8cqw;min-width:24px;min-height:24px;border-radius:2.6cqw;background:var(--bg);color:var(--fg);font-size:13px;font-weight:800;cursor:pointer;user-select:none;
 box-shadow:3px 3px 7px color-mix(in srgb,var(--dk) 40%,transparent),-3px -3px 7px color-mix(in srgb,var(--lt) 85%,transparent);transition:box-shadow .16s ease,transform .16s ease}
.x .key.on{transform:scale(.94);box-shadow:inset 2px 2px 5px color-mix(in srgb,var(--dk) 40%,transparent),inset -2px -2px 5px color-mix(in srgb,var(--lt) 85%,transparent)}
.x .key svg{width:14px;height:14px}`,
          html: '<div class="scr"></div><div class="pad">' +
            ['1', '2', '3', 'back', '4', '5', '6', '0', '7', '8', '9', 'enter'].map((k) => (/\d/.test(k) ? '<div class="key" data-v="' + k + '">' + k + '</div>' : '<div class="key" data-v="' + k + '">' + icon(k) + '</div>')).join('') +
            '</div>',
          js(root, api) {
            shades(root, api);
            const scr = api.q('.scr'), keys = api.qa('.key'), seq = ['2', '0', '6', '4', 'enter'];
            let i = -1, text = '';
            api.every(520, () => {
              keys.forEach((k) => k.classList.remove('on'));
              i = (i + 1) % (seq.length + 1);
              scr.classList.remove('ok');
              if (i === seq.length) { text = ''; scr.textContent = ''; return; }          /* 清屏,再来一轮 */
              const v = seq[i], key = keys.find((k) => k.dataset.v === v);
              key.classList.add('on');
              if (v === 'enter') { scr.classList.add('ok'); scr.textContent = '已确认'; }
              else { text += v; scr.textContent = text; }
            });
            api.on(root, 'pointerdown', (e) => { if (e.isTrusted && e.target.closest('.key')) e.target.closest('.key').classList.add('on'); });
            api.on(root, 'pointerup', () => keys.forEach((k) => k.classList.remove('on')));
          },
        },
      ],
    },
    {
      id: 'claymorphism', zh: '黏土拟态', en: 'Claymorphism', desc: '黏土般的 3D 效果',
      demos: [
        {
          /* 同一个颜色里做出体积:左上内侧高光、底部一条更厚的同色、外面一圈软影子。按下时被压扁 */
          label: '按钮', size: 'h',
          css: SVG + `.x{--dk:var(--fg);--lt:var(--paper);display:flex;align-items:center;justify-content:center;gap:6cqw;padding:0 4cqw 27px}
.x .clay{--c:var(--b2);--t:var(--f2);display:grid;place-items:center;height:46px;min-width:46px;padding:0 19px;border-radius:99px;background:var(--c);color:var(--t);font-size:13px;font-weight:800;white-space:nowrap;cursor:pointer;user-select:none;
 box-shadow:inset -3px -5px 0 color-mix(in srgb,var(--dk) 20%,var(--c)),inset 3px 4px 8px color-mix(in srgb,var(--lt) 62%,var(--c)),inset -3px -4px 8px color-mix(in srgb,var(--dk) 13%,var(--c)),0 9px 0 -5px color-mix(in srgb,var(--dk) 34%,transparent),0 15px 18px color-mix(in srgb,var(--dk) 20%,transparent);
 transition:transform .34s cubic-bezier(.3,1.7,.5,1),box-shadow .34s ease}
.x .clay.on{transform:translateY(6px) scale(1.03,.93);box-shadow:inset -2px -3px 0 color-mix(in srgb,var(--dk) 20%,var(--c)),inset 3px 4px 8px color-mix(in srgb,var(--lt) 62%,var(--c)),inset -3px -4px 8px color-mix(in srgb,var(--dk) 13%,var(--c)),0 2px 0 -3px color-mix(in srgb,var(--dk) 34%,transparent),0 4px 8px color-mix(in srgb,var(--dk) 20%,transparent)}
.x .clay.alt{--c:var(--acc);padding:0}
.x .clay svg{width:20px;height:20px;stroke:color-mix(in srgb,var(--lt) 88%,transparent)}`,
          html: '<div class="clay" data-k="0">开始设计</div><div class="clay alt" data-k="1">' + icon('heart') + '</div>',
          js(root, api) {
            shades(root, api);
            const bs = api.qa('.clay');
            let cur = 0;
            const press = (k) => bs.forEach((b, i) => b.classList.toggle('on', i === k));
            api.every(1150, () => { cur = 1 - cur; press(cur); });
            api.on(root, 'pointerdown', (e) => { if (e.isTrusted) press(bs.indexOf(e.target.closest('.clay'))); });
            api.on(root, 'pointerup', () => press(-1));
          },
        }, {
          /* 三个圆滚滚的App 图标轮流起跳:落地时压扁,影子跟着缩放 */
          label: '图标', size: 'h',
          css: SVG + `.x{--dk:var(--fg);--lt:var(--paper);display:flex;align-items:center;justify-content:center;gap:8cqw;padding:0 4cqw 27px}
.x .w{position:relative;width:25cqw;height:25cqw;animation:claymorphism-bounce 2.4s ease-in-out infinite;animation-delay:calc(var(--k) * -.8s)}
.x .w i{position:absolute;inset:0;display:grid;place-items:center;border-radius:32%;background:var(--c);color:color-mix(in srgb,var(--lt) 88%,transparent);
 box-shadow:inset -3px -5px 0 color-mix(in srgb,var(--dk) 20%,var(--c)),inset 3px 4px 7px color-mix(in srgb,var(--lt) 62%,var(--c)),inset -3px -4px 7px color-mix(in srgb,var(--dk) 13%,var(--c))}
.x .w::after{content:"";position:absolute;left:14%;right:14%;bottom:-5px;height:14%;border-radius:50%;background:color-mix(in srgb,var(--dk) 36%,transparent);filter:blur(3px);animation:claymorphism-drop 2.4s ease-in-out infinite;animation-delay:calc(var(--k) * -.8s)}
.x .w svg{width:52%;height:52%}
.x .a{--c:var(--b2)}.x .b{--c:var(--acc)}.x .c{--c:color-mix(in srgb,var(--b2) 42%,var(--acc))}
@keyframes claymorphism-bounce{0%,50%,100%{transform:translate(0,0) scale(1)}14%{transform:translate(0,2px) scale(1.09,.88)}30%{transform:translateY(-24%) scale(.96,1.06)}60%{transform:translate(0,2px) scale(1.08,.9)}}
@keyframes claymorphism-drop{0%,50%,100%{transform:scale(1);opacity:1}14%{transform:scale(1.14);opacity:1}30%{transform:scale(.66);opacity:.4}60%{transform:scale(1.12);opacity:1}}`,
          html: ['camera', 'star', 'heart'].map((n, k) => '<div class="w ' + 'abc'[k] + '" style="--k:' + k + '"><i>' + icon(n) + '</i></div>').join(''),
          js(root, api) { shades(root, api); },
        }, {
          label: '开关', size: 'w',
          css: SVG + `.x{--dk:var(--fg);--lt:var(--paper);--c:var(--bg);display:grid;place-items:center;padding:0 0 12px}
.x .row{display:flex;align-items:center;gap:12px;height:66px;padding:0 11px 0 13px;border-radius:28px;background:var(--c);color:var(--fg);font-size:13px;font-weight:800;white-space:nowrap;
 box-shadow:inset -3px -6px 0 color-mix(in srgb,var(--dk) 12%,var(--c)),inset 3px 5px 9px color-mix(in srgb,var(--lt) 50%,var(--c)),inset -3px -4px 9px color-mix(in srgb,var(--dk) 10%,var(--c)),0 14px 22px color-mix(in srgb,var(--dk) 24%,transparent)}
.x .ic{display:grid;place-items:center;flex:none;width:34px;height:34px;border-radius:50%;background:var(--b2);
 box-shadow:inset -2px -3px 0 color-mix(in srgb,var(--dk) 20%,var(--b2)),inset 2px 3px 6px color-mix(in srgb,var(--lt) 62%,var(--b2))}
.x .ic svg{width:17px;height:17px;stroke:var(--f2)}
.x .sw{position:relative;flex:none;width:58px;height:34px;border-radius:99px;background:color-mix(in srgb,var(--fg) 22%,var(--c));transition:background .4s ease;
 box-shadow:inset 2px 3px 5px color-mix(in srgb,var(--dk) 26%,transparent),inset -2px -2px 4px color-mix(in srgb,var(--lt) 55%,transparent)}
.x.on .sw{background:var(--b2)}
.x .sw i{position:absolute;left:4px;top:3px;width:28px;height:28px;border-radius:50%;background:color-mix(in srgb,var(--lt) 80%,var(--c));
 box-shadow:inset -2px -3px 0 color-mix(in srgb,var(--dk) 16%,transparent),inset 2px 2px 4px color-mix(in srgb,var(--lt) 90%,transparent),0 3px 5px color-mix(in srgb,var(--dk) 26%,transparent);
 transition:left .42s cubic-bezier(.3,1.5,.5,1)}
.x.on .sw i{left:26px}`,
          html: '<div class="row"><span class="ic">' + icon('bell') + '</span><span>通知</span><span class="sw"><i></i></span></div>',
          js(root, api) {
            shades(root, api);
            let on = false;
            api.every(1500, () => { on = !on; root.classList.toggle('on', on); });
            api.tap(() => { on = !on; root.classList.toggle('on', on); });
          },
        },
      ],
    },
    {
      id: 'neobrutalism', zh: '新粗野主义', en: 'Neobrutalism', desc: '粗边框、硬阴影',
      demos: [
        {
          /* 粗边、直角的硬投影、不加一点模糊。卡片慢慢摇晃,按钮被定时按下去 */
          label: '卡片', size: 'w',
          css: `.x{--line:var(--ink);--fill:var(--paper);--on:var(--ink);display:grid;place-items:center;padding:12px 12px 6px}
.x .card{width:min(60%,250px);border:3px solid var(--line);border-radius:8px;background:var(--fill);color:var(--on);box-shadow:7px 7px 0 var(--line);animation:neobrutalism-rock 3s ease-in-out infinite}
.x .hd{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border-bottom:3px solid var(--line);background:var(--b2);color:var(--f2);font-size:clamp(12px,3.6cqw,15px);font-weight:900;white-space:nowrap}
.x .hd span{padding:1px 6px;border:2px solid var(--f2);border-radius:4px;font-size:12px;line-height:1.3}
.x .bd{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px;font-size:12px;line-height:1.4;white-space:nowrap}
.x .go{display:inline-block;padding:4px 10px;border:2px solid var(--line);border-radius:5px;background:var(--line);color:var(--fill);font-size:12px;font-weight:800;line-height:1.3;
 box-shadow:3px 3px 0 color-mix(in srgb,var(--on) 50%,transparent);transition:transform .14s ease,box-shadow .14s ease}
.x .go.on{transform:translate(3px,3px);box-shadow:0 0 0 color-mix(in srgb,var(--on) 50%,transparent)}
@keyframes neobrutalism-rock{0%,100%{transform:rotate(-1deg)}50%{transform:rotate(1.2deg)}}`,
          html: '<div class="card"><div class="hd">周末设计工作坊<span>本周六</span></div><div class="bd"><span>动手做一套自己的字体</span><span class="go">立即报名</span></div></div>',
          js(root, api) {
            shades(root, api);
            const go = api.q('.go');
            api.every(900, () => go.classList.toggle('on'));
            api.on(root, 'pointerdown', (e) => { if (e.isTrusted) go.classList.add('on'); });
            api.on(root, 'pointerup', () => go.classList.remove('on'));
          },
        }, {
          label: '标签', size: 'h',
          css: `.x{--line:var(--fg);--fill:var(--paper);--on:var(--ink);display:grid;place-items:center;padding:0 0 22px}
.x .pile{position:relative;width:134px;height:92px}
.x .tag{position:absolute;padding:4px 10px;border:2px solid var(--line);border-radius:5px;background:var(--fill);color:var(--on);font-size:12px;font-weight:800;line-height:1.3;white-space:nowrap;box-shadow:3px 3px 0 var(--line);
 transform:rotate(var(--r)) translate(0,0);animation:neobrutalism-tag 2.8s ease-in-out infinite;animation-delay:calc(var(--k) * -.7s)}
.x .tag.on{background:var(--line);color:var(--fill)}
.x .t0{left:0;top:14px;--r:-5deg}.x .t1{left:62px;top:2px;--r:4deg}.x .t2{left:6px;top:50px;--r:3deg}.x .t3{left:54px;top:42px;--r:-4deg}
@keyframes neobrutalism-tag{0%,26%,100%{transform:rotate(var(--r)) translate(0,0);box-shadow:3px 3px 0 var(--line)}11%{transform:rotate(var(--r)) translate(-2px,-3px);box-shadow:5px 6px 0 var(--line)}}`,
          html: ['粗边框', '硬阴影', '高饱和', '大字标题'].map((t, k) => '<span class="tag t' + k + (k === 0 ? ' on' : '') + '" style="--k:' + k + '">' + t + '</span>').join(''),
          js(root, api) { shades(root, api); },
        }, {
          /* 打字时输入框被按进阴影里;打完回车,按钮也按一下 */
          label: '输入框', size: 'h',
          css: `.x{--line:var(--fg);--fill:var(--paper);--on:var(--ink);display:grid;align-content:center;justify-items:start;gap:9px;padding:14px 14px 27px}
.x .in{position:relative;display:flex;align-items:center;width:100%;height:42px;padding:0 10px;border:3px solid var(--line);border-radius:6px;background:var(--fill);color:var(--on);font-size:13px;box-shadow:4px 4px 0 var(--line);transition:transform .16s ease,box-shadow .16s ease}
.x .in.on{transform:translate(4px,4px);box-shadow:0 0 0 var(--line)}
.x .lab{position:absolute;left:9px;top:-9px;padding:0 5px;background:var(--fill);font-size:12px;font-weight:800;line-height:1.3}
.x .txt{min-width:0;white-space:nowrap;overflow:hidden}
.x .caret{flex:none;width:2px;height:16px;margin-left:1px;background:var(--line);animation:neobrutalism-caret 1s steps(1) infinite}
.x .go{padding:4px 12px;border:2px solid var(--line);border-radius:5px;background:var(--line);color:var(--fill);font-size:12px;font-weight:800;line-height:1.3;box-shadow:3px 3px 0 color-mix(in srgb,var(--on) 50%,transparent);transition:transform .14s ease,box-shadow .14s ease}
.x .go.on{transform:translate(3px,3px);box-shadow:0 0 0 color-mix(in srgb,var(--on) 50%,transparent)}
@keyframes neobrutalism-caret{50%{opacity:0}}`,
          html: '<div class="in"><span class="lab">邮箱</span><span class="txt"></span><i class="caret"></i></div><span class="go">订阅</span>',
          js(root, api) {
            shades(root, api);
            const txt = 'hi@studio.cn', el = api.q('.txt'), box = api.q('.in'), go = api.q('.go');
            let n = 0;
            api.every(110, () => {
              n = (n + 1) % (txt.length + 12);
              el.textContent = txt.slice(0, Math.min(n, txt.length));
              box.classList.toggle('on', n > 0 && n <= txt.length + 1);
              go.classList.toggle('on', n === txt.length + 2 || n === txt.length + 3);
            });
          },
        },
      ],
    },
    {
      id: 'mesh-gradient', zh: '网格渐变', en: 'Mesh Gradient', desc: '混合色彩',
      demos: [
        {
          /* 几团纯色的圆模糊以后叠在一起,边缘互相渗色;各自朝不同方向慢慢漂 */
          label: '背景', size: 'h',
          css: `.x .b{position:absolute;border-radius:50%;filter:blur(14px)}
.x .a{width:74cqw;height:74cqw;left:-20cqw;top:-26cqw;background:var(--b2);animation:mesh-gradient-a 3.2s ease-in-out -1.2s infinite alternate}
.x .c{width:70cqw;height:70cqw;right:-22cqw;bottom:-28cqw;background:var(--acc);animation:mesh-gradient-b 3.6s ease-in-out -2.4s infinite alternate}
.x .d{width:54cqw;height:54cqw;left:24cqw;top:20cqw;background:var(--lt,var(--paper));opacity:.9;animation:mesh-gradient-c 2.8s ease-in-out -.5s infinite alternate}
.x .pill{position:absolute;left:50%;top:40%;translate:-50% -50%;padding:6px 14px;border-radius:99px;background:var(--paper);color:var(--ink);font-size:12px;font-weight:800;white-space:nowrap;box-shadow:0 6px 16px color-mix(in srgb,#000 22%,transparent)}
@keyframes mesh-gradient-a{to{transform:translate(14cqw,10cqw) scale(1.18)}}
@keyframes mesh-gradient-b{to{transform:translate(-12cqw,-10cqw) scale(1.12)}}
@keyframes mesh-gradient-c{to{transform:translate(-14cqw,12cqw) scale(1.25)}}`,
          html: '<i class="b a"></i><i class="b c"></i><i class="b d"></i><span class="pill">开始探索</span>',
          js(root, api) { shades(root, api); },
        }, {
          /* 卡片自己带一团会动的网格渐变,底下一行磨砂标签 */
          label: '卡片', size: 'h',
          css: `.x .card{position:absolute;left:50%;top:41%;translate:-50% -50%;width:76cqw;height:58cqw;border-radius:7cqw;overflow:hidden;box-shadow:0 12px 26px color-mix(in srgb,#000 24%,transparent)}
.x .b{position:absolute;border-radius:50%;filter:blur(12px)}
.x .a{width:70cqw;height:70cqw;left:-22cqw;top:-26cqw;background:var(--b2);animation:mesh-gradient-d 3s ease-in-out -1.1s infinite alternate}
.x .c{width:66cqw;height:66cqw;right:-24cqw;bottom:-24cqw;background:var(--acc);animation:mesh-gradient-e 3.4s ease-in-out -2.3s infinite alternate}
.x .d{width:46cqw;height:46cqw;left:26cqw;top:12cqw;background:var(--lt,var(--paper));opacity:.92;animation:mesh-gradient-f 2.6s ease-in-out -.4s infinite alternate}
.x .lab{position:absolute;left:0;right:0;bottom:0;padding:5px 12px;font-size:12px;font-weight:800;color:var(--ink);background:color-mix(in srgb,var(--paper) 94%,transparent);z-index:2}
@keyframes mesh-gradient-d{to{transform:translate(16cqw,12cqw) scale(1.2)}}
@keyframes mesh-gradient-e{to{transform:translate(-14cqw,-10cqw) scale(1.1)}}
@keyframes mesh-gradient-f{to{transform:translate(-12cqw,14cqw) scale(1.3)}}`,
          html: '<div class="card"><i class="b a"></i><i class="b c"></i><i class="b d"></i><div class="lab">周末歌单</div></div>',
          js(root, api) { shades(root, api); },
        }, {
          /* 三团颜色画进 canvas,再用 destination-in 只留下文字笔画的范围;三团各自游走 */
          label: '文字填充', size: 'w',
          css: `.x canvas{position:absolute;inset:0;width:100%;height:100%}`,
          html: '<canvas></canvas>',
          js(root, api) {
            shades(root, api);
            canvas(api, (c, t, dt, W, H) => {
              const cy = H / 2 - 6;
              [['--b2', 0.2, 0.3, 1], ['--acc', 0.82, 0.6, -1], ['--b2', 0.5, 0.95, 0.6], ['--dk', 0.5, 1.3, 0.8]].forEach(([k, x, y, dir], n) => {
                const cx = W * (x + 0.14 * Math.sin(t * 1.6 * dir + x * 9)), r = H * (n === 3 ? 0.8 : 1.05) * (1 + 0.2 * Math.cos(t * 1.3 * dir + y * 7));
                const g = c.createRadialGradient(cx, cy + H * (y - 0.5) * 0.5, 0, cx, cy + H * (y - 0.5) * 0.5, r);
                const b2 = rgb(api.var('--b2')), ac = rgb(api.var('--acc')), col = n === 2 ? b2.map((v, i) => Math.round((v + ac[i]) / 2)) : rgb(api.var(k)), a = n === 3 ? 0.7 : 1;
                g.addColorStop(0, 'rgba(' + col.join(',') + ',' + a + ')');
                g.addColorStop(0.7, 'rgba(' + col.join(',') + ',' + (a * 0.55).toFixed(2) + ')');
                g.addColorStop(1, 'rgba(' + col.join(',') + ',0)');
                c.fillStyle = g;
                c.fillRect(0, 0, W, H);
              });
              c.globalCompositeOperation = 'destination-in';
              c.font = '900 ' + Math.round(Math.min(86, W * 0.23)) + 'px "Noto Sans CJK SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif';
              c.textAlign = 'center';
              c.textBaseline = 'middle';
              c.fillStyle = '#000';
              c.fillText('流动', W / 2, cy);
              c.globalCompositeOperation = 'source-over';   /* 画布其余部分是透明的,露出瓦片底色 */
            });
          },
        },
      ],
    },
    {
      id: 'aurora', zh: '极光渐变', en: 'Aurora Gradient', desc: '北极光',
      demos: [
        {
          /* 夜空上竖着一排被拉长的光柱,下缘更亮;每根光柱各自摆动、忽高忽低。星星和山影是叠在上面的两层 */
          label: '天空', size: 'w',
          css: `.x{background:var(--lo,var(--ink));overflow:hidden}
.x .sky{position:absolute;inset:10px 10px 31px;border-radius:10px;overflow:hidden;background:var(--lo,var(--ink));box-shadow:0 8px 18px color-mix(in srgb,#000 22%,transparent)}
.x canvas{position:absolute;inset:0;width:100%;height:100%}
.x .hill{position:absolute;left:0;right:0;bottom:-1px;height:24%;background:var(--lo,var(--ink));clip-path:polygon(0 100%,0 64%,8% 34%,17% 60%,27% 22%,38% 66%,49% 38%,60% 72%,71% 26%,82% 58%,91% 40%,100% 64%,100% 100%)}`,
          html: '<div class="sky"><canvas></canvas><i class="hill"></i></div>',
          js(root, api) {
            shades(root, api);
            canvas(api, (c, t, dt, W, H) => {
              const lt = rgb(api.var('--lt'));
              c.fillStyle = api.var('--lo');
              c.fillRect(0, 0, W, H);
              /* 星星:位置由序号决定,亮度随时间闪 */
              for (let i = 0; i < 34; i++) {
                const a = 0.2 + 0.65 * Math.abs(Math.sin(t * 1.4 + i * 1.7));
                c.fillStyle = 'rgba(' + lt.join(',') + ',' + a.toFixed(2) + ')';
                c.fillRect(W * (Math.sin(i * 12.99) * 43758.5 % 1 + 1) % 1, H * 0.64 * (Math.sin(i * 78.23) * 12543.1 % 1 + 1) % 1 + 2, 1.5, 1.5);
              }
              c.globalCompositeOperation = 'lighter';
              /* 一个被拉成椭圆的径向渐变 */
              const glow = (cx, cy, rx, ry, col, a, lean) => {
                c.save();
                c.translate(cx, cy);
                c.transform(1, 0, lean, 1, 0, 0);
                c.scale(rx, ry);
                const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
                g.addColorStop(0, 'rgba(' + col.join(',') + ',' + a + ')');
                g.addColorStop(1, 'rgba(' + col.join(',') + ',0)');
                c.fillStyle = g;
                c.beginPath(); c.arc(0, 0, 1, 0, 6.2832); c.fill();
                c.restore();
              };
              const base = H * 0.8, mix = rgb(api.var('--b2')).map((v, i) => Math.round((v + rgb(api.var('--acc'))[i]) / 2));
              glow(W / 2, H * 0.5, W * 0.62, H * 0.5, mix, 0.24, 0);                 /* 整片光幕的底色 */
              /* 十三根光柱:各自左右摆动、忽高忽低,下缘更亮 */
              for (let k = 0; k < 13; k++) {
                const x = W * (k + 0.5) / 13 + W * 0.03 * Math.sin(t * 1.3 + k * 1.9);
                const hgt = H * (0.92 + 0.26 * Math.sin(t * 1.7 + k * 2.3) + 0.07 * ((k * 7) % 3));
                const col = rgb(api.var(k % 3 === 1 ? '--b2' : '--acc')), tip = col.map((v, i) => Math.round(v + (lt[i] - v) * 0.55));
                glow(x, base - hgt / 2, W * 0.085, hgt / 2, col, 0.27, 0.22 * Math.sin(t * 0.9 + k));
                glow(x, H * (0.78 + 0.05 * Math.sin(k * 1.3 + t * 0.8)), W * 0.1, H * 0.05, tip, 0.5, 0);
              }
              c.globalCompositeOperation = 'source-over';
            });
          },
        }, {
          /* 光带画进 canvas,只保留文字笔画 */
          label: '文字', size: 'h',
          css: `.x .sky{position:absolute;inset:10px 10px 31px;border-radius:10px;overflow:hidden;background:var(--lo,var(--ink));box-shadow:0 8px 18px color-mix(in srgb,#000 22%,transparent)}
.x canvas{position:absolute;inset:0;width:100%;height:100%}`,
          html: '<div class="sky"><canvas></canvas></div>',
          js(root, api) {
            shades(root, api);
            const rgb = (hex) => [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16) || 0);
            canvas(api, (c, t, dt, W, H) => {
              const lt = rgb(api.var('--lt'));
              for (let i = 0; i < 26; i++) {                                   /* 星星 */
                const x = (i * 97.3) % W, y = ((i * 53.7) % (H * 0.8)) + 2;
                c.fillStyle = 'rgba(' + lt.join(',') + ',' + (0.25 + 0.6 * Math.abs(Math.sin(t * 1.3 + i))).toFixed(2) + ')';
                c.fillRect(x, y, 1.4, 1.4);
              }
              [['--acc', 0.2, 0], ['--b2', 0.62, 2.1], ['--lt', 0.9, 4.2]].forEach(([k, x, ph]) => {
                const cx = W * (x + 0.2 * Math.sin(t * 1.6 + ph)), r = W * 0.55;
                const g = c.createLinearGradient(cx - r, 0, cx + r, 0), a = rgb(api.var(k));
                g.addColorStop(0, 'rgba(' + a.join(',') + ',0)');
                g.addColorStop(0.5, 'rgba(' + a.join(',') + ',1)');
                g.addColorStop(1, 'rgba(' + a.join(',') + ',0)');
                c.fillStyle = g;
                c.fillRect(0, 0, W, H);
              });
              c.globalCompositeOperation = 'destination-in';
              c.font = '900 ' + Math.round(Math.min(66, W * 0.36)) + 'px "Noto Sans CJK SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif';
              c.textAlign = 'center';
              c.textBaseline = 'middle';
              c.fillStyle = '#000';
              c.fillText('极光', W / 2, H / 2 - 6);
              c.globalCompositeOperation = 'source-over';
            });
          },
        }, {
          /* 按钮本体是深色,光晕是一圈被模糊的彩色渐变在按钮后面横向流动 */
          label: '按钮', size: 'h',
          css: `.x .sky{position:absolute;inset:10px 10px 31px;display:grid;place-items:center;border-radius:10px;overflow:hidden;background:var(--lo,var(--ink));box-shadow:0 8px 18px color-mix(in srgb,#000 22%,transparent)}
.x .btn{position:relative;isolation:isolate;padding:11px 22px;border-radius:99px;font-size:13px;font-weight:800;white-space:nowrap;color:var(--lt,var(--paper));cursor:pointer;
 background:linear-gradient(color-mix(in srgb,var(--lt) 16%,var(--lo,var(--ink))),var(--lo,var(--ink)));box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--lt) 55%,transparent)}
.x .btn::before{content:"";position:absolute;inset:-7px;z-index:-1;border-radius:99px;
 background:linear-gradient(90deg,var(--acc),var(--b2),var(--lt),var(--b2),var(--acc)) 0 0/200% 100%;filter:blur(8px);animation:aurora-flow 3.6s linear infinite}
@keyframes aurora-flow{to{background-position:-200% 0}}`,
          html: '<div class="sky"><div class="btn">今夜可见</div></div>',
          js(root, api) { shades(root, api); },
        },
      ],
    },
    {
      id: 'film-grain', zh: '胶片颗粒', en: 'Film Grain', desc: '电影质感',
      demos: [
        {
          /* 照片缓慢推近,噪点盖在最上面,每隔一小会儿换一次位置 */
          label: '照片', size: 'w',
          css: `.x .wrap{position:absolute;inset:10px 10px 31px;border-radius:10px;overflow:hidden;box-shadow:0 8px 18px color-mix(in srgb,#000 22%,transparent)}
.x .ph{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:film-grain-zoom 6s ease-in-out infinite alternate,film-grain-pan 4.4s ease-in-out -1.3s infinite alternate}
.x .grain{position:absolute;inset:-60px;background:${NOISE} 0 0/150px 150px;mix-blend-mode:overlay;opacity:.75;pointer-events:none;animation:film-grain-jump 1.12s steps(1,end) infinite}
.x .tag{position:absolute;right:8px;bottom:8px;padding:2px 7px;border-radius:4px;font-size:12px;font-weight:700;letter-spacing:.08em;color:var(--ink);background:var(--paper);z-index:2}
@keyframes film-grain-zoom{from{scale:1.06}to{scale:1.2}}
@keyframes film-grain-pan{from{translate:-2% 1.5%}to{translate:2.5% -2%}}
@keyframes film-grain-jump{0%{background-position:0 0}12.5%{background-position:-38px 12px}25%{background-position:24px -31px}37.5%{background-position:-9px 44px}50%{background-position:41px 27px}62.5%{background-position:-52px -18px}75%{background-position:17px -47px}87.5%{background-position:-27px 33px}}`,
          html: () => '<div class="wrap"><img class="ph" alt="" src="' + VC.img('lake') + '"><i class="grain"></i><span class="tag">35mm</span></div>',
        }, {
          /* 标题卡:纸色卡面、墨色大字;一道漏光扫过,颗粒盖在卡面上 */
          label: '标题卡', size: 'h',
          css: `.x{display:grid;padding:9px 10px 27px}
.x .card{position:relative;display:grid;align-content:center;justify-items:center;gap:4px;overflow:hidden;border-radius:6px;background:var(--paper);color:var(--ink);box-shadow:0 10px 24px color-mix(in srgb,#000 24%,transparent)}
.x .no{font-size:12px;font-weight:700;letter-spacing:.24em;text-indent:.24em}
.x .t{font-size:clamp(22px,13cqw,34px);font-weight:900;letter-spacing:.14em;text-indent:.14em;line-height:1.15;white-space:nowrap}
.x .en{font-size:12px;font-weight:700;letter-spacing:.1em;text-indent:.1em;white-space:nowrap}
.x .leak{position:absolute;inset:0;opacity:.8;background:linear-gradient(115deg,transparent 32%,color-mix(in srgb,var(--acc) 70%,transparent) 47%,color-mix(in srgb,var(--b2) 70%,transparent) 58%,transparent 74%) -30% 0/300% 100%;animation:film-grain-leak-x 3.6s ease-in-out infinite alternate,film-grain-leak-y 2.7s ease-in-out infinite alternate}
.x .grain{position:absolute;inset:-60px;background:${NOISE} 0 0/150px 150px;mix-blend-mode:overlay;opacity:.8;pointer-events:none;animation:film-grain-jump-b 1.12s steps(1,end) infinite}
@keyframes film-grain-leak-x{from{background-position-x:-30%}to{background-position-x:130%}}
@keyframes film-grain-leak-y{from{background-position-y:0%}to{background-position-y:100%}}
@keyframes film-grain-jump-b{0%{background-position:0 0}12.5%{background-position:-38px 12px}25%{background-position:24px -31px}37.5%{background-position:-9px 44px}50%{background-position:41px 27px}62.5%{background-position:-52px -18px}75%{background-position:17px -47px}87.5%{background-position:-27px 33px}}`,
          html: '<div class="card"><span class="no">SCENE 04</span><span class="t">夜航</span><span class="en">NIGHT FLIGHT</span><i class="leak"></i><i class="grain"></i></div>',
        }, {
          /* 渐变自己慢慢变形,颗粒把颜色的过渡磨成砂面 */
          label: '渐变', size: 'h',
          css: `.x{overflow:hidden}
.x .g{position:absolute;inset:-35%;animation:film-grain-move 3.4s ease-in-out -1s infinite alternate,film-grain-turn 2.9s ease-in-out infinite alternate,film-grain-grow 4.2s ease-in-out -2s infinite alternate;
 background:radial-gradient(circle at 28% 30%,var(--b2),transparent 58%),radial-gradient(circle at 76% 72%,var(--acc),transparent 62%),radial-gradient(circle at 72% 18%,var(--lt,var(--paper)),transparent 52%),var(--bg)}
.x .grain{position:absolute;inset:0;background:${NOISE} 0 0/150px 150px;mix-blend-mode:overlay;opacity:.85;pointer-events:none;animation:film-grain-jump-c 1.12s steps(1,end) infinite}
@keyframes film-grain-move{from{translate:-11% 7%}to{translate:11% -8%}}
@keyframes film-grain-turn{from{rotate:-7deg}to{rotate:11deg}}
@keyframes film-grain-grow{from{scale:1}to{scale:1.28}}
@keyframes film-grain-jump-c{0%{background-position:0 0}12.5%{background-position:-38px 12px}25%{background-position:24px -31px}37.5%{background-position:-9px 44px}50%{background-position:41px 27px}62.5%{background-position:-52px -18px}75%{background-position:17px -47px}87.5%{background-position:-27px 33px}}`,
          html: '<i class="g"></i><i class="grain"></i>',
          js(root, api) { shades(root, api); },
        },
      ],
    },
    {
      id: 'halftone', zh: '半调', en: 'Halftone', desc: '复古圆点',
      demos: [
        {
          /* 顶上一条是原图,其余全是圆点:照片越暗的地方点越大。边界上下移动,看得出照片是怎么变成点的 */
          label: '照片', size: 't',
          css: `.x canvas{position:absolute;inset:0;width:100%;height:100%}`,
          html: '<canvas></canvas>',
          js(root, api) {
            const im = photo('town'), CELL = 5;
            let grid = null, gc = 0, box = null;
            const sample = () => {
              const [W, H] = api.size();
              if (!W || !im.naturalWidth) return;
              gc = Math.ceil(W / CELL) + 1;
              const gr = Math.ceil(H / CELL) + 1, oc = document.createElement('canvas');
              oc.width = gc; oc.height = gr;
              const x = oc.getContext('2d', { willReadFrequently: true });
              const s = Math.max(gc / im.naturalWidth, gr / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
              x.drawImage(im, (gc - dw) / 2, (gr - dh) / 2, dw, dh);
              const d = x.getImageData(0, 0, gc, gr).data;
              grid = new Float32Array(gc * gr);
              for (let i = 0; i < grid.length; i++) grid[i] = Math.pow(Math.min(1, Math.max(0, (236 - (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114)) / 175)), 0.85);
              box = [(gc - dw) / 2 * CELL, (gr - dh) / 2 * CELL, dw * CELL, dh * CELL];
            };
            api.onResize(sample);
            canvas(api, (c, t, dt, W, H) => {
              if (!grid) { sample(); if (!grid) return; }
              const sy = H * (0.25 + 0.15 * Math.sin(t * 1.4) + 0.08 * Math.sin(t * 2.2 + 1.3));   /* 两个频率叠加,边界一直在走 */
              c.save();
              c.beginPath(); c.rect(0, 0, W, sy); c.clip();
              c.drawImage(im, box[0], box[1], box[2], box[3]);
              c.restore();
              c.save();
              c.beginPath(); c.rect(0, sy, W, H - sy); c.clip();
              c.fillStyle = api.var('--fg');
              dots(c, W, H, CELL, (i, j, x, y) => grid[j * gc + i] * 0.82 * Math.min(1, Math.hypot(x, y - H) / 112));
              c.restore();
              c.fillStyle = api.var('--fg');
              c.fillRect(0, sy - 1, W, 2);
            });
          },
        }, {
          /* 点的大小沿着一条斜向的渐变变化,渐变在流动;标题是从点阵里挖出来的 */
          label: '渐变海报', size: 'h',
          css: `.x canvas{position:absolute;inset:0;width:100%;height:100%}
.x .lab{position:absolute;left:0;right:0;top:8px;text-align:center;font-size:12px;font-weight:700;letter-spacing:.08em;white-space:nowrap}`,
          html: '<canvas></canvas><span class="lab">周五 20:00 开场</span>',
          js(root, api) {
            canvas(api, (c, t, dt, W, H) => {
              const top = H * 0.74, y0 = 28;
              c.save();
              c.beginPath(); c.rect(0, y0, W, top - y0); c.clip();
              c.fillStyle = api.var('--fg');
              const cy = (y0 + top) / 2;
              dots(c, W, top, 5, (i, j, x, y) => {
                const wave = 0.5 + 0.5 * Math.sin((x * 0.75 + y * 0.65) / top * 3.1 - t * 1.25), near = Math.exp(-0.5 * (((x - W / 2) / (W * 0.4)) ** 2 + ((y - cy) / (top * 0.36)) ** 2));
                return Math.min(1, wave * 0.5 + near * 0.9);
              });
              c.restore();
              /* 标题从点阵里挖出来,露出瓦片底色 */
              c.globalCompositeOperation = 'destination-out';
              c.font = '900 ' + Math.round(Math.min(46, W * 0.25)) + 'px ' + FONT;
              c.textAlign = 'center';
              c.textBaseline = 'middle';
              c.fillText('现场', W / 2, (y0 + top) / 2 + 2);
              c.globalCompositeOperation = 'source-over';
            });
          },
        }, {
          /* 文字先画在一张小图上量出每个格子的覆盖率,再按覆盖率铺点:点从左到右汇成两个字 */
          label: '文字', size: 'h',
          css: `.x canvas{position:absolute;inset:0;width:100%;height:100%}`,
          html: '<canvas></canvas>',
          js(root, api) {
            const CELL = 5;
            let mask = null, gc = 0;
            const build = () => {
              const [W, H] = api.size();
              if (!W) return;
              gc = Math.ceil(W / CELL) + 1;
              const gr = Math.ceil(H / CELL) + 1, oc = document.createElement('canvas');
              oc.width = gc; oc.height = gr;
              const x = oc.getContext('2d', { willReadFrequently: true });
              x.font = '900 ' + (Math.min(W * 0.44, H * 0.6) / CELL).toFixed(2) + 'px ' + FONT;
              x.textAlign = 'center';
              x.textBaseline = 'middle';
              x.fillText('半调', gc / 2, gr / 2);
              mask = x.getImageData(0, 0, gc, gr).data;
            };
            api.onResize(build);
            canvas(api, (c, t, dt, W, H) => {
              if (!mask) { build(); if (!mask) return; }
              const k = (t % 4.4) / 4.4, sweep = k < 0.3 ? k / 0.3 : k < 0.84 ? 1 : 1 - (k - 0.84) / 0.16;
              c.fillStyle = api.var('--fg');
              dots(c, W, H, CELL, (i, j, x) => (x / W < sweep ? mask[(j * gc + i) * 4 + 3] / 255 * (0.8 + 0.2 * Math.sin(x / W * 6 - t * 2.1)) : 0));
            });
          },
        },
      ],
    },
    {
      id: 'duotone', zh: '双色调', en: 'Duotone', desc: '双色图像',
      demos: [
        {
          /* 纯 CSS 的渐变映射:照片去色后 multiply 到高光色上,再 screen 到阴影色上。先看原图,再换两套配色 */
          label: '照片', size: 'h',
          css: `.x{--a:var(--acc);--b:var(--paper)}
.x .duo{position:absolute;inset:10px 10px 31px;border-radius:10px;overflow:hidden;background:var(--a);isolation:isolate;box-shadow:0 8px 18px color-mix(in srgb,#000 22%,transparent);transition:background-color .7s ease}
.x .hi{position:absolute;inset:0;background:var(--b);mix-blend-mode:screen;transition:background-color .7s ease}
.x .hi img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.15);mix-blend-mode:multiply}
.x .raw{position:absolute;inset:10px 10px 31px;width:calc(100% - 20px);height:calc(100% - 41px);object-fit:cover;border-radius:10px;opacity:0;transition:opacity .7s ease}
.x.orig .raw{opacity:1}`,
          html: () => '<div class="duo"><div class="hi"><img alt="" src="' + VC.img('lake') + '"></div></div><img class="raw" alt="" src="' + VC.img('lake') + '">',
          js(root, api) {
            shades(root, api);
            const pairs = [['--acc', '--hi'], ['--b2', '--hi'], ['--acc', '--b2']];
            let k = 0;
            api.every(1500, () => {
              k = (k + 1) % 5;
              const p = pairs[k % 3];
              root.classList.toggle('orig', k === 4);
              if (k < 4) { root.style.setProperty('--a', api.var(p[0])); root.style.setProperty('--b', api.var(p[1])); }
            });
          },
        }, {
          /* 头像:圆形裁切里做同样的两层混合,配色每 1.8 秒换一次,点一下也能换 */
          label: '头像', size: 'h',
          css: `.x{--a:var(--b2);--b:var(--paper);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:0 0 27px}
.x .ava{position:relative;width:64px;height:64px;margin-bottom:4px;border-radius:50%;overflow:hidden;background:var(--a);isolation:isolate;box-shadow:0 0 0 3px var(--b),0 6px 14px color-mix(in srgb,#000 22%,transparent);transition:background-color .8s ease,box-shadow .8s ease}
.x .hi{position:absolute;inset:0;background:var(--b);mix-blend-mode:screen;transition:background-color .8s ease}
.x .hi img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.1);mix-blend-mode:multiply}
.x b{font-size:13px;font-weight:800;line-height:1.3}
.x span{font-size:12px;line-height:1.3}`,
          html: () => '<div class="ava"><div class="hi"><img alt="" src="' + VC.img('town') + '"></div></div><b>周雨桐</b><span>插画师</span>',
          js(root, api) {
            shades(root, api);
            let k = 0;
            const swap = () => {
              k = 1 - k;
              root.style.setProperty('--a', api.var(k ? '--acc' : '--b2'));
              root.style.setProperty('--b', api.var('--hi'));
            };
            api.every(1100, swap);
            api.tap(swap);
          },
        }, {
          /* 真正的渐变映射:把亮度当索引进一张查找表。左边是三个色标,中间那个会上下滑动,照片跟着变 */
          label: '渐变映射', size: 'w',
          css: `.x canvas{position:absolute;inset:0;width:100%;height:100%}
.x .l{position:absolute;left:38px;font-size:12px;font-weight:700;line-height:1.3;white-space:nowrap}
.x .l.a{top:6px}.x .l.b{top:40px}.x .l.c{top:76px}`,
          html: '<canvas></canvas><span class="l a">高光</span><span class="l b">中间调</span><span class="l c">阴影</span>',
          js(root, api) {
            shades(root, api);
            const im = photo('town');
            let oc = null, out = null;
            const css = (v) => 'rgb(' + v.map(Math.round).join(',') + ')';
            canvas(api, (c, t, dt, W, H) => {
              if (!im.naturalWidth) return;
              const dpr = c.getTransform().a || 1, x0 = Math.round(W * 0.3), y0 = 10, w = W - x0 - 12, h = H - 20;
              const iw = Math.max(1, Math.round(w * dpr)), ih = Math.max(1, Math.round(h * dpr)), rad = 10 * dpr;
              if (!oc) oc = document.createElement('canvas');
              if (oc.width !== iw || oc.height !== ih || !out) { oc.width = iw; oc.height = ih; out = null; }
              const x = oc.getContext('2d', { willReadFrequently: true });
              const s = Math.max(iw / im.naturalWidth, ih / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
              x.drawImage(im, (iw - dw) / 2, (ih - dh) / 2, dw, dh);
              const src = x.getImageData(0, 0, iw, ih).data;
              if (!out) out = c.createImageData(iw, ih);
              const d = out.data, pm = 0.5 + 0.28 * Math.sin(t * 0.9), m = (1 + Math.cos(t * 0.7)) / 2;
              const A = rgb(api.var('--dk')), acc = rgb(api.var('--acc')), B = rgb(api.var('--b2')).map((v, i) => v + (acc[i] - v) * m), C = rgb(api.var('--lt'));
              const stops = [[0, A], [pm, B], [1, C]], lut = new Uint8ClampedArray(768);
              for (let g = 0; g < 256; g++) {
                const u = g / 255, k = u < pm ? 0 : 1, f = (u - stops[k][0]) / (stops[k + 1][0] - stops[k][0]);
                for (let q = 0; q < 3; q++) lut[g * 3 + q] = stops[k][1][q] + (stops[k + 1][1][q] - stops[k][1][q]) * f;
              }
              for (let i = 0; i < d.length; i += 4) {
                const g = (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) | 0, q = g * 3;
                d[i] = lut[q]; d[i + 1] = lut[q + 1]; d[i + 2] = lut[q + 2]; d[i + 3] = 255;
              }
              /* 四个圆角:角上落在圆外的像素擦透明 */
              [[0, 0], [iw, 0], [0, ih], [iw, ih]].forEach(([cx, cy]) => {
                const ox = cx ? -1 : 1, oy = cy ? -1 : 1;
                for (let yy = 0; yy < rad; yy++) for (let xx = 0; xx < rad; xx++) {
                  if (Math.hypot(xx - rad, yy - rad) > rad) d[((cy + oy * yy) * iw + cx + ox * xx) * 4 + 3] = 0;
                }
              });
              c.putImageData(out, Math.round(x0 * dpr), Math.round(y0 * dpr));
              /* 左边的色标条:上高光、下阴影,中间的把手来回滑动 */
              const bx = 18, bw = 9, by = 12, bh = H - 52, fg = api.var('--fg');
              const g = c.createLinearGradient(0, by, 0, by + bh);
              g.addColorStop(0, css(C));
              g.addColorStop(1 - pm, css(B));
              g.addColorStop(1, css(A));
              c.fillStyle = g;
              rrect(c, bx, by, bw, bh, 5);
              c.fill();
              c.lineWidth = 1.5;
              c.strokeStyle = fg;
              c.stroke();
              [[1, C], [1 - pm, B], [0, A]].forEach(([p, col]) => {
                const y = by + bh * p;
                c.beginPath(); c.arc(bx + bw / 2, y, 5.5, 0, 6.2832);
                c.fillStyle = css(col); c.fill(); c.stroke();
              });
            });
          },
        },
      ],
    },
  ]);
})();

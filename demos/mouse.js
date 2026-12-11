/*! 鼠标交互类:磁性按钮、粒子拖尾在 _reference.js 里,这里补齐其余 8 个术语。
 *  写法、api、尺寸与自检办法见 DEMO_CONTRACT.md。 */
(function () {
  const VC = (window.VC = window.VC || {});

  /* ---------- 小工具 ---------- */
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

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* 指针在瓦片里吗(真实鼠标离开、或系统减弱动态效果时不在) */
  const here = (api) => api.pointer.in && api.pointer.x >= 0;

  /* 指针相对 el 左上角的位置和 el 的尺寸:[x, y, w, h];指针不在瓦片里时为 null */
  function rel(api, el) {
    if (!here(api)) return null;
    const p = api.pointer, sr = api.root.getBoundingClientRect(), r = el.getBoundingClientRect();
    return [p.x - (r.left - sr.left), p.y - (r.top - sr.top), r.width, r.height];
  }

  /* 指针正落在 el 上吗(不要求 el 是指针正下方最上面的那个元素) */
  function over(api, el) {
    const r = rel(api, el);
    return !!r && r[0] >= 0 && r[0] <= r[2] && r[1] >= 0 && r[1] <= r[3];
  }

  /* 慢半拍:每帧向目标靠近,k 越大跟得越紧 */
  function chaser(k) {
    const v = { x: 0, y: 0, has: false };
    return (x, y, dt) => {
      if (!v.has) { v.x = x; v.y = y; v.has = true; }
      const a = 1 - Math.exp(-k * Math.max(dt, 0.001));
      v.x += (x - v.x) * a; v.y += (y - v.y) * a;
      return v;
    };
  }

  /* 颜色的相对亮度(只认 #rgb / #rrggbb,配色表里都是这种写法) */
  const lum = (hex) => {
    let h = String(hex).replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16) || 0;
    return (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255;
  };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  /* 纸色和墨色谁深谁浅随配色变:浅的写进 --hi、深的写进 --sh(高光、照片上的说明文字要用) */
  let toneKey = '', tonePair = ['#ffffff', '#000000'];
  function tones(api, root) {
    const p = api.var('--paper'), k = api.var('--ink'), key = p + '|' + k;
    if (key !== toneKey) {
      tonePair = lum(p) > lum(k) ? [p, k] : [k, p];
      toneKey = key;
    }
    if (root.dataset.tone !== key) {
      root.dataset.tone = key;
      root.style.setProperty('--hi', tonePair[0]);
      root.style.setProperty('--sh', tonePair[1]);
    }
  }

  /* 指针走过的路:按时间存成一串点,at(sec, t) 取「t 时刻往前 sec 秒」指针在哪 */
  function history(api) {
    const pts = [];
    api.tick((t) => {
      const p = api.pointer;
      if (pts.length && pts[pts.length - 1].t === t) return;
      if (here(api)) pts.push({ t, x: p.x, y: p.y });
      if (pts.length > 120) pts.shift();
    });
    return {
      at(sec, t) {
        for (let i = pts.length - 1; i >= 0; i--) if (pts[i].t <= t - sec) return pts[i];
        return pts[0] || null;
      },
    };
  }

  /* 幽灵光标绕一个椭圆走一圈:ax / ay 是椭圆半径占瓦片宽高的比例 */
  const loop = (ax, ay) => (u, w, h) => [w * 0.5 + Math.cos(u * TAU) * w * ax, h * 0.5 + Math.sin(u * TAU) * h * ay];

  const ease = (a, b, k) => a + (b - a) * (1 - Math.pow(1 - clamp(k, 0, 1), 3));
  const ICON = {
    share: 'M12 15V4M8 8l4-4 4 4M5 13v6h14v-6',
    down: 'M12 4v11M7 11l5 5 5-5M5 19h14',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    pin: 'M12 21s-6-5.4-6-10.5a6 6 0 0 1 12 0C18 15.6 12 21 12 21zM12 8.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
    star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z',
    pen: 'M4 20l3.5-1L17.5 9 15 6.5 5 16.5zM13.5 8l3 3',
    proto: 'M5 3l14 8-6 1.5L10.5 19z',
    team: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 20a5.5 5.5 0 0 1 11 0M16 10.5a2.5 2.5 0 1 0-1.5-4.5M15.5 14.5a4.5 4.5 0 0 1 6 5.5',
    arrow: 'M4 5l7 7-7 7M13 5l7 7-7 7',
  };
  const icon = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[n] + '"/></svg>';

  VC.register('mouse', [
    /* ================= 3D 倾斜 ================= */
    {
      id: 'tilt', zh: '3D 倾斜', en: '3D Tilt', desc: '交互式透视',
      demos: [
        {
          /* 卡片绕 X / Y 轴朝指针转,高光跟着指针走;卡面上的元素抬到不同的高度,转起来才有景深 */
          label: '游戏卡牌', size: 't', how: 'move',
          css: `.x{display:grid;place-items:center}
.x .fan{position:absolute;left:50%;top:50%;width:44cqw;aspect-ratio:5/7;border-radius:3.4cqw;background:color-mix(in srgb,var(--fg) 16%,transparent);border:1px solid color-mix(in srgb,var(--fg) 26%,transparent)}
.x .l{translate:calc(-50% - 13cqw) -50%;rotate:-16deg}
.x .r{translate:calc(-50% + 13cqw) -50%;rotate:16deg}
.x .tc{position:relative;width:48cqw;aspect-ratio:5/7;border-radius:3.6cqw;background:var(--paper);color:var(--ink);
 transform:perspective(640px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transform-style:preserve-3d;
 box-shadow:0 16px 28px color-mix(in srgb,#000 38%,transparent),inset 0 0 0 2px color-mix(in srgb,var(--acc) 70%,transparent)}
.x .tc::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:var(--go,0);
 background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),color-mix(in srgb,var(--hi) 62%,transparent),transparent 58%)}
.x .art{position:absolute;left:7cqw;right:7cqw;top:7cqw;height:52%;border-radius:2cqw;overflow:hidden;background:linear-gradient(165deg,var(--b2),var(--acc));transform:translateZ(12px)}
.x .sun{position:absolute;left:58%;top:13%;width:21%;aspect-ratio:1;border-radius:50%;background:var(--hi)}
.x .peak{position:absolute;left:-8%;right:-8%;bottom:-2%;height:64%;background:var(--sh);opacity:.78;clip-path:polygon(0 100%,27% 20%,45% 60%,68% 0,100% 100%)}
.x .peak.b{height:44%;opacity:.5;transform:scaleX(-1);clip-path:polygon(0 100%,38% 12%,60% 68%,82% 30%,100% 100%)}
.x .sheen{position:absolute;inset:-10% -80%;transform:translateX(var(--sx,0px));background:linear-gradient(105deg,transparent 36%,color-mix(in srgb,var(--hi) 80%,transparent) 50%,transparent 64%)}
.x .cost{position:absolute;left:3.6cqw;top:3.2cqw;width:9cqw;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;font-size:clamp(12px,4cqw,16px);font-weight:900;background:var(--fg);color:var(--bg);transform:translateZ(26px)}
.x .name{position:absolute;left:7cqw;right:7cqw;top:41cqw;font-size:clamp(12px,4.6cqw,16px);font-weight:900;line-height:1.25;transform:translateZ(20px)}
.x .kind{position:absolute;left:7cqw;top:47.6cqw;font-size:12px;line-height:1.2;opacity:.66;transform:translateZ(16px)}
.x .skill{position:absolute;left:7cqw;right:7cqw;top:52.6cqw;padding-top:2.2cqw;border-top:1px solid color-mix(in srgb,var(--ink) 22%,transparent);font-size:12px;line-height:1.35;transform:translateZ(10px)}
.x .read{position:absolute;right:12px;bottom:9px;font-size:12px;font-variant-numeric:tabular-nums;opacity:.8}`,
          html: '<i class="fan l"></i><i class="fan r"></i><div class="tc"><div class="art"><i class="sun"></i><i class="peak"></i><i class="peak b"></i><i class="sheen"></i></div>' +
            '<span class="cost">3</span><div class="name">星辉骑士</div><div class="kind">随从　稀有</div><div class="skill">战吼:获得一面护盾</div></div>' +
            '<div class="read">rotateY <b data-r>0</b>°</div>',
          js(root, api) { tilt(api, { el: '.tc', max: 18, sheen: '.sheen', read: api.q('[data-r]') }); },
        }, {
          label: '个人卡片', size: 'h', how: 'move',
          css: `.x{display:grid;place-items:center}
.x .tc{position:relative;display:flex;align-items:center;gap:10px;width:70cqw;padding:11px 10px;border-radius:10px;background:var(--paper);color:var(--ink);
 transform:perspective(520px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transform-style:preserve-3d;box-shadow:0 9px 18px color-mix(in srgb,#000 30%,transparent)}
.x .tc::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:var(--go,0);
 background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),color-mix(in srgb,var(--hi) 60%,transparent),transparent 62%)}
.x .ava{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:900;background:var(--acc);color:var(--paper);transform:translateZ(30px)}
.x b{display:block;font-size:13px;line-height:1.25;transform:translateZ(20px)}
.x i{display:block;font-size:12px;line-height:1.25;font-style:normal;opacity:.7;transform:translateZ(12px)}`,
          html: '<div class="tc"><span class="ava">林</span><span><b>林小满</b><i>交互设计师</i></span></div>',
          js(root, api) { tilt(api, { el: '.tc', max: 16 }); },
        }, {
          label: '图片', size: 'h', how: 'move',
          css: `.x{display:grid;place-items:center}
.x .tc{position:relative;width:60cqw;aspect-ratio:16/10;border-radius:10px;transform:perspective(520px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transform-style:preserve-3d;
 box-shadow:0 11px 20px color-mix(in srgb,#000 34%,transparent)}
.x .tc::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:var(--go,0);
 background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),color-mix(in srgb,var(--hi) 55%,transparent),transparent 60%)}
.x img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit}
.x .pin{position:absolute;left:6px;bottom:6px;display:flex;align-items:center;gap:3px;padding:3px 7px 3px 4px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap;color:var(--hi);background:color-mix(in srgb,var(--sh) 78%,transparent);transform:translateZ(28px)}
.x svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}`,
          html: () => '<div class="tc"><img alt="" src="' + VC.img('lake') + '"><span class="pin">' + icon('pin') + 'Lake Sylvester</span></div>',
          js(root, api) { tilt(api, { el: '.tc', max: 16 }); },
        },
      ],
    },

    /* ================= 悬停显现 ================= */
    {
      id: 'hover-reveal', zh: '悬停显现', en: 'Hover Reveal', desc: '隐藏内容',
      demos: [
        {
          /* 指针落在哪一行,那一行的「什么时候编辑的」就让位给一排操作按钮 */
          label: '列表操作', size: 'w', how: 'hover',
          ghost: { period: 5200, at: (u, w, h) => [w * 0.5 + Math.cos(u * TAU) * w * 0.4, h * 0.52 + Math.sin(u * TAU) * h * 0.28] },
          css: `.x .list{position:absolute;left:14px;right:14px;top:30px;bottom:26px;display:grid;gap:5px}
.x .row{position:relative;display:flex;align-items:center;gap:7px;padding:0 7px;border-radius:7px;font-size:12px;transition:background .25s ease}
.x .row.hot{background:color-mix(in srgb,var(--fg) 12%,transparent)}
.x .ft{flex:none;width:16px;height:16px;border-radius:4px;display:grid;place-items:center;font-size:12px;line-height:1;font-weight:900;background:var(--fg);color:var(--bg)}
.x .nm{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:700;transition:translate .25s ease}
.x .row.hot .nm{translate:26px 0}
.x .mt{transition:opacity .2s ease}
.x .acts{position:absolute;right:5px;top:50%;display:flex;gap:1px;opacity:0;translate:8px -50%;transition:opacity .22s ease,translate .28s cubic-bezier(.2,.9,.3,1)}
.x .row.hot .mt{opacity:0}
.x .row.hot .acts{opacity:1;translate:0 -50%}
.x .acts b{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;transition:background .15s ease}
.x .acts b:first-child{background:var(--fg);color:var(--bg)}
.x svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}`,
          html: '<div class="list">' + [['F', '首页改版.fig', '昨天编辑'], ['F', '组件库 v3.fig', '3 小时前'], ['F', '图标导出.fig', '上周五']].map((r) =>
            '<div class="row"><i class="ft">' + r[0] + '</i><span class="nm">' + r[1] + '</span><span class="mt">' + r[2] + '</span>' +
            '<span class="acts"><b>' + icon('share') + '</b><b>' + icon('down') + '</b><b>' + icon('more') + '</b></span></div>').join('') + '</div>',
          js(root, api) {
            const rows = api.qa('.row');
            api.tick(() => rows.forEach((el) => el.classList.toggle('hot', over(api, el))));
          },
        }, {
          /* 指针落到照片上,底部的说明才浮出来 */
          label: '图片说明', size: 'h', how: 'hover',
          css: `.x .ph{position:absolute;left:12px;right:12px;top:10px;height:92px;border-radius:10px;background-size:cover;background-position:50% 62%}
.x .cap{position:absolute;left:0;right:0;bottom:0;padding:22px 10px 8px;border-radius:0 0 10px 10px;color:var(--hi);opacity:0;translate:0 8px;transition:opacity .3s ease,translate .38s cubic-bezier(.2,.9,.3,1);
 background:linear-gradient(transparent,color-mix(in srgb,var(--sh) 90%,transparent))}
.x .ph.hot .cap{opacity:1;translate:0 0}
.x .cap b{display:block;font-size:12px;line-height:1.3}
.x .cap span{font-size:12px;line-height:1.3;opacity:.8}`,
          html: () => '<div class="ph" style="background-image:url(' + VC.img('town') + ')"><div class="cap"><b>琅勃拉邦</b><span>湄公河与晨雾,摄于普西山</span></div></div>',
          js(root, api) {
            const ph = api.q('.ph');
            api.tick(() => {
              tones(api, root);
              const r = rel(api, ph);
              ph.classList.toggle('hot', !!r && r[1] <= 92);
            });
          },
        }, {
          /* 悬停到「显示密码」的小眼睛上,圆点才换成真正的密码 */
          label: '密码', size: 'h', how: 'hover',
          ghost: {
            period: 4600,
            at: (u, w, h) => {
              if (u < 0.28) return [ease(34, w - 34, u / 0.28), 64];
              if (u < 0.7) return [w - 34 + Math.sin(u * 90) * 1.5, 64 + Math.cos(u * 70) * 1.5];
              return [ease(w - 34, 48, (u - 0.7) / 0.3), ease(64, 34, (u - 0.7) / 0.3)];
            },
          },
          css: `.x .fld{position:absolute;left:14px;right:14px;top:46px;height:36px;display:flex;align-items:center;border-radius:9px;background:var(--paper);color:var(--ink);
 box-shadow:0 0 0 1px color-mix(in srgb,var(--ink) 26%,transparent);font:12px/1 ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace;transition:box-shadow .25s ease}
.x .fld.hot{box-shadow:0 0 0 1.5px color-mix(in srgb,var(--ink) 60%,transparent)}
.x .dots,.x .txt{position:absolute;left:11px;white-space:nowrap;transition:opacity .2s ease,filter .3s ease}
.x .txt{opacity:0;filter:blur(7px)}
.x .fld.hot .txt{opacity:1;filter:blur(0)}
.x .fld.hot .dots{opacity:0}
.x .lab{position:absolute;left:0;right:0;top:-19px;text-align:center;font-size:12px;opacity:.75}
.x .eye{position:absolute;right:3px;top:3px;width:30px;height:30px;display:grid;place-items:center;border:0;border-radius:7px;background:transparent;color:var(--ink);cursor:pointer}
.x .fld.hot .eye{background:color-mix(in srgb,var(--ink) 12%,transparent)}
.x svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}`,
          html: '<label class="fld"><span class="lab">登录密码</span><span class="dots">•••••••••</span><span class="txt">vibe#coding!26</span><button class="eye" type="button" aria-label="显示密码">' + icon('eye') + '</button></label>',
          js(root, api) {
            const fld = api.q('.fld');
            let tap = 0;
            /* 触屏没有悬停:点一下小眼睛也能看 */
            api.on(api.q('.eye'), 'click', () => { tap = performance.now() + 1800; });
            api.tick(() => {
              const r = rel(api, fld);
              const onEye = !!r && r[0] >= r[2] - 36 && r[0] <= r[2] && r[1] >= 0 && r[1] <= r[3];
              fld.classList.toggle('hot', onEye || performance.now() < tap);
            });
          },
        },
      ],
    },
    /* ================= 悬停浮起 ================= */
    {
      id: 'hover-lift', zh: '悬停浮起', en: 'Hover Lift', desc: '元素上浮',
      demos: [
        {
          /* 指针落到哪张卡片,它就离开同伴往上浮,影子同时变大变软 */
          label: '卡片', size: 'w', how: 'hover',
          ghost: { period: 5200, at: (u, w, h) => [w * 0.5 + Math.cos(u * TAU) * w * 0.37, h * 0.54 + Math.sin(u * TAU * 2) * h * 0.1] },
          css: `.x .set{position:absolute;left:16px;right:16px;top:44px;height:60px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.x .fc{position:relative;display:grid;align-content:center;justify-items:center;gap:1px;padding:4px;border-radius:10px;background:var(--paper);color:var(--ink);
 box-shadow:0 1px 2px color-mix(in srgb,var(--sh) 24%,transparent),0 0 0 1px color-mix(in srgb,var(--ink) 9%,transparent);
 transition:transform .34s cubic-bezier(.2,.9,.3,1),box-shadow .34s ease}
.x .fc.hot{transform:translateY(-7px) scale(1.04);box-shadow:0 14px 22px color-mix(in srgb,var(--sh) 38%,transparent),0 0 0 1px color-mix(in srgb,var(--ink) 9%,transparent)}
.x .fc svg{width:18px;height:18px;fill:none;stroke:var(--ink);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.x .fc b{font-size:12px;line-height:1.3}
.x .fc span{font-size:12px;line-height:1.3;opacity:.66}
.x .lift{position:absolute;left:0;right:0;bottom:9px;text-align:center;font-size:12px;opacity:.7}`,
          html: '<div class="set">' + [['pen', '矢量编辑', '钢笔与曲线'], ['team', '实时协作', '多人同时编辑'], ['proto', '原型交互', '连线做交互']].map((c) =>
            '<div class="fc">' + icon(c[0]) + '<b>' + c[1] + '</b><span>' + c[2] + '</span></div>').join('') + '</div><div class="lift">上浮 7px</div>',
          js(root, api) {
            const fcs = api.qa('.fc');
            api.tick(() => {
              tones(api, root);
              fcs.forEach((el) => el.classList.toggle('hot', over(api, el)));
            });
          },
        }, {
          /* 贴地的影子小而实,浮起来后影子变大变淡 */
          label: '按钮', size: 'h', how: 'hover',
          css: `.x{display:grid;place-items:center}
.x .bt{position:relative;z-index:1;padding:11px 22px;border:0;border-radius:99px;font:inherit;font-size:13px;font-weight:800;white-space:nowrap;color:var(--bg);background:var(--fg);cursor:pointer;
 transform:translateY(0);transition:transform .36s cubic-bezier(.2,.9,.3,1)}
.x.hot .bt{transform:translateY(-9px)}
.x .gnd{position:absolute;left:50%;top:calc(50% + 24px);width:92px;height:9px;translate:-50% 0;border-radius:50%;background:var(--sh);opacity:.34;filter:blur(1.5px);
 transition:transform .36s cubic-bezier(.2,.9,.3,1),opacity .36s ease}
.x.hot .gnd{transform:scale(1.45);opacity:.16}`,
          html: '<span class="gnd"></span><button class="bt" type="button">发布上线</button>',
          js(root, api) {
            const bt = api.q('.bt');
            api.tick(() => {
              tones(api, root);
              root.classList.toggle('hot', over(api, bt));
            });
          },
        }, {
          label: '列表项', size: 'h', how: 'hover',
          ghost: { period: 5200, at: (u, w, h) => [w * 0.5 - Math.cos(u * TAU) * w * 0.27, h * 0.5 + Math.sin(u * TAU) * h * 0.3] },
          css: `.x .lis{position:absolute;left:12px;right:12px;top:26px;display:grid;gap:4px}
.x .it{position:relative;display:flex;align-items:center;gap:7px;height:24px;padding:0 9px;border-radius:8px;font-size:12px;white-space:nowrap;
 transition:transform .3s cubic-bezier(.2,.9,.3,1),box-shadow .3s ease,background-color .3s ease,color .3s ease}
.x .it i{flex:none;width:7px;height:7px;border-radius:50%;background:var(--acc)}
.x .it.hot{z-index:1;transform:translateY(-4px) scale(1.05);background:var(--paper);color:var(--ink);box-shadow:0 10px 16px color-mix(in srgb,var(--sh) 36%,transparent)}`,
          html: '<div class="lis">' + ['陈可 评论了「首页」', '周远 分享了组件库', '林小满 赞了你的稿'].map((m) => '<div class="it"><i></i><span>' + m + '</span></div>').join('') + '</div>',
          js(root, api) {
            const its = api.qa('.it');
            api.tick(() => {
              tones(api, root);
              its.forEach((el) => el.classList.toggle('hot', over(api, el)));
            });
          },
        },
      ],
    },

    /* ================= 光标轨迹 ================= */
    {
      id: 'cursor-trail', zh: '光标轨迹', en: 'Cursor Trail', desc: '指针拖尾',
      demos: [
        {
          /* 一段有长度的绳子:绳头跟着指针,后面每一节只肯离前一节那么远,转弯时就会甩出弧线 */
          label: '拖长的线', size: 'w', how: 'move',
          css: `.x canvas{position:absolute;inset:0;width:100%;height:100%}`,
          html: '<canvas></canvas>',
          js(root, api) {
            const N = 26, LEN = 7, pts = [];
            let ready = false;
            canvas(api, (c, t, dt, W, H) => {
              const p = api.pointer;
              if (!ready) { if (!here(api)) return; for (let i = 0; i < N; i++) pts.push({ x: p.x, y: p.y }); ready = true; }
              if (here(api)) { pts[0].x = p.x; pts[0].y = p.y; }
              for (let i = 1; i < N; i++) {
                const a = pts[i - 1], b = pts[i], dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
                if (d > LEN) { const k = (d - LEN) / d; b.x += dx * k; b.y += dy * k; }
              }
              c.lineCap = 'round';
              c.lineJoin = 'round';
              const fg = api.var('--fg'), acc = api.var('--acc');
              for (let i = 1; i < N; i++) {
                const k = i / (N - 1);
                c.lineWidth = 10 * (1 - k) + 1;
                c.globalAlpha = 1 - k * k;
                c.strokeStyle = i < N * 0.45 ? fg : acc;
                c.beginPath(); c.moveTo(pts[i - 1].x, pts[i - 1].y); c.lineTo(pts[i].x, pts[i].y); c.stroke();
              }
              c.globalAlpha = 1;
            });
          },
        }, {
          /* 每个圆点都站在指针「若干毫秒之前」的位置上,越靠后越晚、越小、越淡 */
          label: '渐小圆点', size: 'h', how: 'move',
          ghost: { period: 4200, at: loop(0.36, 0.28) },
          css: `.x i{position:absolute;left:0;top:0;width:12px;height:12px;border-radius:50%;background:var(--fg);will-change:transform,opacity}`,
          html: '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>',
          js(root, api) {
            const trail = history(api), dots = api.qa('i');
            api.tick((t) => {
              dots.forEach((el, i) => {
                const q = here(api) ? trail.at((i + 1) * 0.075, t) : null;
                if (!q) { el.style.opacity = '0'; return; }
                const k = i / dots.length;
                el.style.opacity = (1 - k * 0.8).toFixed(2);
                el.style.transform = 'translate(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + (1 - k * 0.72).toFixed(3) + ')';
              });
            });
          },
        }, {
          /* 几支箭头先后走过指针走过的路,各自朝自己前进的方向 */
          label: '跟随箭头', size: 'h', how: 'move',
          ghost: { period: 4200, at: loop(0.36, 0.28) },
          css: `.x b{position:absolute;left:0;top:0;width:28px;height:28px;color:var(--fg);will-change:transform,opacity}
.x b svg{display:block;width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.x b:nth-child(2){color:var(--b2)}
.x b:nth-child(3){color:var(--acc)}`,
          html: ('<b>' + icon('arrow') + '</b>').repeat(4),
          js(root, api) {
            const trail = history(api), els = api.qa('b');
            api.tick((t) => {
              els.forEach((el, i) => {
                const lag = i * 0.11, q = here(api) ? trail.at(lag, t) : null, o = q && trail.at(lag + 0.05, t);
                if (!q || !o) { el.style.opacity = '0'; return; }
                const vx = q.x - o.x, vy = q.y - o.y, sp = Math.hypot(vx, vy) / 0.05;
                el.style.opacity = clamp((sp - 6) / 50, 0, 1).toFixed(2) * (1 - i * 0.22);
                el.style.transform = 'translate(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px) translate(-50%,-50%) rotate(' + (Math.atan2(vy, vx) * 180 / Math.PI).toFixed(1) + 'deg) scale(' + (1 - i * 0.14) + ')';
              });
            });
          },
        },
      ],
    },
    /* ================= 自定义光标 ================= */
    {
      id: 'custom-cursor', zh: '自定义光标', en: 'Custom Cursor', desc: '独特指针',
      demos: [
        {
          /* 圆点贴着指针,圆环慢半拍地追上去 */
          label: '圆点圆环', size: 'h', how: 'move', hideGhost: true,
          css: `.x,.x *{cursor:none}
.x .dot,.x .ring{position:absolute;left:0;top:0;border-radius:50%;pointer-events:none;will-change:translate;transition:opacity .2s ease}
.x .dot{width:7px;height:7px;margin:-3.5px 0 0 -3.5px;background:var(--fg)}
.x .ring{width:36px;height:36px;margin:-18px 0 0 -18px;border:1.5px solid var(--fg)}`,
          html: '<i class="dot"></i><i class="ring"></i>',
          js(root, api) { duo(api, {}); },
        }, {
          /* 圆环追上按钮时撑大成一圈半透明的圆,把按钮罩住 */
          label: '按钮上的圆', size: 'h', how: 'move', hideGhost: true,
          css: `.x{display:grid;place-items:center}
.x,.x *{cursor:none}
.x .bt{padding:12px 24px;border:0;border-radius:99px;font:inherit;font-size:13px;font-weight:800;white-space:nowrap;color:var(--bg);background:var(--fg);cursor:none}
.x .dot,.x .ring{position:absolute;left:0;top:0;z-index:2;border-radius:50%;pointer-events:none;will-change:translate;transition:opacity .2s ease}
.x .dot{width:7px;height:7px;margin:-3.5px 0 0 -3.5px;background:var(--fg)}
.x .ring{width:36px;height:36px;margin:-18px 0 0 -18px;border:1.5px solid var(--fg);scale:1;transition:scale .34s cubic-bezier(.2,.9,.3,1),background-color .3s ease,opacity .2s ease}
.x.hot .ring{scale:1.9;background:color-mix(in srgb,var(--fg) 24%,transparent)}
.x.hot .dot{opacity:0}`,
          html: '<button class="bt" type="button">开始创作</button><i class="dot"></i><i class="ring"></i>',
          js(root, api) {
            const bt = api.q('.bt');
            duo(api, { onHover: (on) => root.classList.toggle('hot', on && over(api, bt)) });
          },
        }, {
          /* 设计工具里的十字线:横竖两条线扫过画布,旁边跟着坐标 */
          label: '十字线', size: 'w', how: 'move', hideGhost: true,
          css: `.x,.x *{cursor:none}
.x{background-image:radial-gradient(color-mix(in srgb,var(--fg) 36%,transparent) 1px,transparent 1.4px);background-size:22px 22px}
.x i,.x .xy{position:absolute;left:0;top:0;pointer-events:none;will-change:translate;transition:opacity .2s ease}
.x .vx{top:0;bottom:0;width:1px;margin-left:-.5px;background:var(--fg)}
.x .hy{left:0;right:0;height:1px;margin-top:-.5px;background:var(--fg)}
.x .box{width:15px;height:15px;margin:-7.5px 0 0 -7.5px;border:1.5px solid var(--fg);border-radius:3px}
.x .box::after{content:"";position:absolute;left:50%;top:50%;width:3px;height:3px;margin:-1.5px 0 0 -1.5px;border-radius:50%;background:var(--fg)}
.x .xy{padding:2px 6px;border-radius:4px;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--bg);background:var(--fg)}`,
          html: '<i class="vx"></i><i class="hy"></i><i class="box"></i><span class="xy">x 0 y 0</span>',
          js(root, api) {
            const vx = api.q('.vx'), hy = api.q('.hy'), box = api.q('.box'), xy = api.q('.xy');
            api.tick(() => {
              const on = here(api), p = api.pointer, x = Math.round(p.x), y = Math.round(p.y);
              xy.textContent = 'x ' + x + '  y ' + y;
              [vx, hy, box, xy].forEach((el) => { el.style.opacity = on ? '1' : '0'; });
              if (!on) return;
              vx.style.translate = x + 'px 0';
              hy.style.translate = '0 ' + y + 'px';
              box.style.translate = x + 'px ' + y + 'px';
              const tw = xy.offsetWidth, W = api.size()[0];
              const rx = x + 13 + tw > W - 6 ? x - 13 - tw : x + 13;
              xy.style.translate = rx + 'px ' + clamp(y + 13, 34, 80) + 'px';
            });
          },
        },
      ],
    },

    /* ================= 图像放大镜 ================= */
    {
      id: 'magnifier', zh: '图像放大镜', en: 'Image Magnifier', desc: '局部放大',
      demos: [
        {
          /* 镜片里是同一张照片放大后的样子:照片上指针所在的那个点,永远对在镜片正中 */
          label: '圆形镜片', size: 'w', how: 'move',
          css: `.x .ph{position:absolute;left:12px;right:12px;top:10px;height:86px;border-radius:10px;background-size:cover;background-position:50% 62%}
.x .ln{position:absolute;left:0;top:0;width:76px;height:76px;border-radius:50%;background-repeat:no-repeat;opacity:0;transition:opacity .2s ease;will-change:translate;
 box-shadow:0 4px 10px color-mix(in srgb,#000 40%,transparent),0 0 0 3px color-mix(in srgb,var(--paper) 88%,transparent)}
.x .zx{position:absolute;left:20px;top:17px;padding:0 7px;border-radius:99px;font-size:12px;line-height:17px;font-variant-numeric:tabular-nums;color:var(--hi);background:color-mix(in srgb,var(--sh) 82%,transparent)}
.x .zx::before{content:"放大 "}`,
          html: () => '<div class="ph" style="background-image:url(' + VC.img('town') + ')"></div><div class="ln"></div><span class="zx">2×</span>',
          js(root, api) { loupe(api, { zoom: 2, fx: 0.5, fy: 0.62 }); },
        }, {
          label: '方形镜片', size: 'h', how: 'move',
          ghost: { period: 4600, at: loop(0.3, 0.21) },
          css: `.x .ph{position:absolute;left:12px;right:12px;top:6px;height:88px;border-radius:10px;background-size:cover;background-position:50% 62%}
.x .ln{position:absolute;left:0;top:0;width:58px;height:58px;border-radius:9px;background-repeat:no-repeat;opacity:0;transition:opacity .2s ease;will-change:translate;
 box-shadow:0 4px 10px color-mix(in srgb,#000 40%,transparent),0 0 0 3px color-mix(in srgb,var(--paper) 88%,transparent)}
.x .zx{position:absolute;left:20px;top:12px;padding:0 7px;border-radius:99px;font-size:12px;line-height:17px;font-variant-numeric:tabular-nums;color:var(--hi);background:color-mix(in srgb,var(--sh) 82%,transparent)}
.x .zx::before{content:"放大 "}`,
          html: () => '<div class="ph" style="background-image:url(' + VC.img('town') + ')"></div><div class="ln"></div><span class="zx">2.5×</span>',
          js(root, api) { loupe(api, { zoom: 2.5, fx: 0.5, fy: 0.62 }); },
        }, {
          /* 镜片加一圈边框和十字准星,倍数直接标在镜片上 */
          label: '带框镜片', size: 'h', how: 'move',
          ghost: { period: 4600, at: loop(0.3, 0.21) },
          css: `.x .ph{position:absolute;left:12px;right:12px;top:6px;height:88px;border-radius:10px;background-size:cover;background-position:50% 62%}
.x .ln{position:absolute;left:0;top:0;width:64px;height:64px;border-radius:50%;background-repeat:no-repeat;opacity:0;transition:opacity .2s ease;will-change:translate;
 box-shadow:0 4px 10px color-mix(in srgb,#000 40%,transparent),0 0 0 3px var(--paper),0 0 0 4.5px color-mix(in srgb,var(--ink) 60%,transparent)}
.x .ln::before,.x .ln::after{content:"";position:absolute;background:var(--hi)}
.x .ln::before{left:50%;top:7%;bottom:7%;width:1px;margin-left:-.5px}
.x .ln::after{top:50%;left:7%;right:7%;height:1px;margin-top:-.5px}
.x .ln b{position:absolute;left:50%;bottom:4px;translate:-50% 0;padding:0 6px;border-radius:99px;font-size:12px;line-height:16px;font-weight:700;color:var(--paper);background:var(--ink)}`,
          html: () => '<div class="ph" style="background-image:url(' + VC.img('town') + ')"></div><div class="ln"><b>2×</b></div>',
          js(root, api) { loupe(api, { zoom: 2, fx: 0.5, fy: 0.62 }); },
        },
      ],
    },

    /* ================= 涟漪效果 ================= */
    {
      id: 'ripple', zh: '涟漪效果', en: 'Ripple Effect', desc: '点击涟漪',
      demos: [
        {
          /* 按钮里的涟漪被按钮的圆角裁住,从点下去的地方铺满整个按钮 */
          label: '按钮', size: 'h', how: 'click',
          css: `.x{display:grid;place-items:center;padding-top:16px}
.x .bt{position:relative;overflow:hidden;padding:12px 32px;border:0;border-radius:12px;font:inherit;font-size:13px;font-weight:800;color:var(--bg);background:var(--fg);cursor:pointer;transition:scale .16s ease}
.x .bt.down{scale:.95}
.x .rip{position:absolute;left:0;top:0;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:color-mix(in srgb,var(--bg) 50%,transparent);translate:var(--tx,0px) var(--ty,0px);scale:0;pointer-events:none;animation:ripple-grow .7s ease-out forwards}
@keyframes ripple-grow{0%{scale:.3;opacity:1}100%{scale:16;opacity:0}}`,
          html: '<button class="bt" type="button">发送</button>',
          js(root, api) { ink(api, { el: '.bt', halo: false }); },
        }, {
          /* 图标按钮:里面一圈涟漪,外面再荡出一圈光环,同时把星星点亮 */
          label: '图标按钮', size: 'h', how: 'click',
          css: `.x{display:grid;place-items:center;padding-top:16px}
.x .bt{position:relative;overflow:hidden;width:54px;height:54px;display:grid;place-items:center;border:1.5px solid color-mix(in srgb,var(--fg) 60%,transparent);border-radius:50%;background:transparent;color:var(--fg);cursor:pointer;transition:scale .16s ease}
.x .bt.down{scale:.9}
.x .bt.on svg{fill:currentColor}
.x .bt svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:fill .2s ease}
.x .rip{position:absolute;left:0;top:0;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:color-mix(in srgb,var(--fg) 45%,transparent);translate:var(--tx,0px) var(--ty,0px);scale:0;pointer-events:none;animation:ripple-grow .7s ease-out forwards}
.x .halo{position:absolute;left:0;top:0;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;border:2px solid var(--fg);scale:0;opacity:0;pointer-events:none;animation:ripple-halo .85s ease-out forwards}
@keyframes ripple-halo{0%{scale:1;opacity:.8}100%{scale:2.7;opacity:0}}`,
          html: '<button class="bt" type="button" aria-label="收藏">' + icon('star') + '</button>',
          js(root, api) {
            const bt = ink(api, { el: '.bt', halo: true });
            api.tap(() => bt.classList.toggle('on'));
          },
        }, {
          /* 点到哪里,三圈圆环就从哪里一圈接一圈地荡开 */
          label: '扩散圆环', size: 'w', how: 'click',
          ghost: {
            period: 4800,
            at: (u, w, h) => [u < 0.1 ? ease(w * 0.73, w * 0.27, u / 0.1) : u < 0.5 ? w * 0.27 : u < 0.6 ? ease(w * 0.27, w * 0.73, (u - 0.5) / 0.1) : w * 0.73, h * 0.5],
            click: [0.24, 0.74],
          },
          css: `.x .pad{position:absolute;inset:0}
.x i{position:absolute;left:0;top:0;width:46cqw;height:46cqw;margin:-23cqw 0 0 -23cqw;border-radius:50%;border:2px solid var(--fg);translate:var(--tx,0px) var(--ty,0px);scale:0;opacity:0;pointer-events:none;animation:ripple-wave 1.5s cubic-bezier(.2,.6,.3,1) forwards}
.x i.d{width:12px;height:12px;margin:-6px 0 0 -6px;border:0;background:var(--fg);animation:ripple-drop .6s ease-out forwards}
@keyframes ripple-wave{0%{scale:.03;opacity:.95}100%{scale:1;opacity:0}}
@keyframes ripple-drop{0%{scale:1;opacity:.9}100%{scale:.15;opacity:0}}`,
          html: '<span class="pad"></span>',
          js(root, api) {
            api.tap(() => {
              const p = api.pointer, x = p.x.toFixed(1) + 'px', y = p.y.toFixed(1) + 'px';
              ['d', '', '', ''].forEach((cls, i) => api.after(i * 190, () => {
                const el = document.createElement('i');
                if (cls) el.className = cls;
                el.style.setProperty('--tx', x);
                el.style.setProperty('--ty', y);
                root.appendChild(el);
                api.after(2300, () => el.remove());
              }));
            });
          },
        },
      ],
    },

    /* ================= 跟随光标的渐变 ================= */
    {
      id: 'cursor-gradient', zh: '跟随光标的渐变', en: 'Cursor-following Gradient', desc: '动态光影',
      demos: [
        {
          /* 指针靠近哪张小卡片,它的边框就被点亮一段 */
          label: '边框点亮', size: 'h', how: 'move',
          css: `.x .set{position:absolute;left:10px;right:10px;top:36px;display:grid;grid-template-columns:repeat(3,1fr);gap:9px}
.x .c{position:relative;aspect-ratio:1;display:grid;place-items:center;border-radius:11px;background:color-mix(in srgb,var(--fg) 12%,var(--bg));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--fg) 26%,transparent)}
.x .c::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:2px;opacity:var(--o,0);
 background:radial-gradient(80px circle at var(--mx,50%) var(--my,50%),var(--fg),color-mix(in srgb,var(--acc) 65%,var(--fg)) 36%,transparent 78%);
 -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude}
.x .c svg{width:20px;height:20px;fill:none;stroke:var(--fg);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}`,
          html: '<div class="set">' + ['pen', 'team', 'proto'].map((n) => '<div class="c">' + icon(n) + '</div>').join('') + '</div>',
          js(root, api) {
            const cs = api.qa('.c'), R = 84;
            api.tick(() => {
              cs.forEach((el) => {
                const r = rel(api, el), d = r ? Math.hypot(r[0] - r[2] / 2, r[1] - r[3] / 2) : 1e9;
                const o = clamp(1 - d / R, 0, 1);
                el.style.setProperty('--o', (o * o * (3 - 2 * o)).toFixed(3));
                el.style.setProperty('--mx', r ? r[0].toFixed(1) + 'px' : '50%');
                el.style.setProperty('--my', r ? r[1].toFixed(1) + 'px' : '50%');
              });
            });
          },
        }, {
          /* 按钮底色不变,一团渐变跟着指针在里面移动 */
          label: '按钮', size: 'h', how: 'move',
          css: `.x{display:grid;place-items:center}
.x .bt{position:relative;overflow:hidden;padding:13px 32px;border:0;border-radius:99px;font:inherit;font-size:13px;font-weight:800;white-space:nowrap;color:var(--bg);background:var(--fg);cursor:pointer}
.x .bt::before{content:"";position:absolute;inset:-30px;opacity:var(--o,0);transition:opacity .25s ease;
 background:radial-gradient(64px circle at var(--mx,50%) var(--my,50%),color-mix(in srgb,var(--glow,var(--acc)) 62%,transparent),transparent 76%)}
.x .bt span{position:relative}`,
          html: '<button class="bt" type="button"><span>生成配色</span></button>',
          js(root, api) { glow(api, { el: '.bt', pad: 30, pick: ['--fg', '--bg', '--acc', '--b2'] }); },
        }, {
          /* 一团强调色的光斑贴着指针在深色面板上游走,光斑底下还叠一层更小的高光 */
          label: '径向光斑', size: 'w', how: 'move',
          css: `.x .hp{position:absolute;left:16px;right:16px;top:32px;height:72px;display:grid;align-content:center;justify-items:center;gap:2px;overflow:hidden;border-radius:12px;background:var(--sh);color:var(--hi);text-align:center}
.x .hp::before{content:"";position:absolute;inset:-40px;opacity:var(--o,0);transition:opacity .3s ease;
 background:radial-gradient(130px circle at var(--mx,50%) var(--my,50%),color-mix(in srgb,var(--acc) 72%,transparent),color-mix(in srgb,var(--acc) 40%,transparent) 46%,transparent 74%),
 radial-gradient(64px circle at var(--mx,50%) var(--my,50%),color-mix(in srgb,var(--hi) 40%,transparent),transparent 70%)}
.x .hp b,.x .hp span{position:relative;text-shadow:0 0 5px var(--sh),0 0 10px var(--sh),0 0 16px var(--sh)}
.x .hp b{font-size:clamp(14px,4.6cqw,18px);font-weight:900;line-height:1.3}
.x .hp span{font-size:12px;line-height:1.3}`,
          html: '<div class="hp"><b>把提示词写成行话</b><span>85 个术语,每个配 3 个会动的示例</span></div>',
          js(root, api) { glow(api, { el: '.hp', pad: 40 }); },
        },
      ],
    },
  ]);

  /* ---------- 几个术语共用的逻辑 ---------- */

  /* 倾斜的公共逻辑:指针离卡片中心越远转得越多,出界后保持最大角度;指针不在瓦片里时转回正面 */
  function tilt(api, o) {
    const el = api.q(o.el), v = { x: 0, y: 0 };
    const max = o.max;
    api.tick((t, dt) => {
      tones(api, api.root);
      const r = rel(api, el);
      const tx = r ? clamp((r[0] - r[2] / 2) / (r[2] / 2), -1, 1) : 0;
      const ty = r ? clamp((r[1] - r[3] / 2) / (r[3] / 2), -1, 1) : 0;
      const a = 1 - Math.exp(-(r ? 13 : 6) * Math.max(dt, 0.001));
      v.x += (tx - v.x) * a; v.y += (ty - v.y) * a;
      const s = el.style;
      s.setProperty('--rx', (v.y * max).toFixed(2) + 'deg');
      s.setProperty('--ry', (-v.x * max).toFixed(2) + 'deg');
      s.setProperty('--gx', (50 + v.x * 55).toFixed(1) + '%');
      s.setProperty('--gy', (50 + v.y * 55).toFixed(1) + '%');
      s.setProperty('--go', r ? 1 : 0);
      if (o.sheen) api.q(o.sheen).style.setProperty('--sx', (r ? -v.x * r[2] * 0.3 : 0).toFixed(1) + 'px');
      if (o.read) o.read.textContent = Math.round(v.x * max);
    });
  }

  /* 自定义光标:圆点贴着指针,圆环用 chaser 慢半拍地追 */
  function duo(api, o) {
    const dot = api.q('.dot'), ring = api.q('.ring'), chase = chaser(11);
    api.tick((t, dt) => {
      const on = here(api), p = api.pointer;
      dot.style.opacity = ring.style.opacity = on ? '1' : '0';
      if (o.onHover) o.onHover(on);
      if (!on) return;
      const r = chase(p.x, p.y, dt);
      dot.style.translate = p.x.toFixed(1) + 'px ' + p.y.toFixed(1) + 'px';
      ring.style.translate = r.x.toFixed(1) + 'px ' + r.y.toFixed(1) + 'px';
    });
  }

  /* 放大镜:镜片里铺同一张照片的放大版,让「指针所在的点」永远落在镜片正中 */
  function loupe(api, o) {
    const ph = api.q('.ph'), ln = api.q('.ln'), src = api.img('town'), img = new Image();
    let iw = 960, ih = 540;
    api.on(img, 'load', () => { iw = img.naturalWidth || iw; ih = img.naturalHeight || ih; });
    img.src = src;
    ln.style.backgroundImage = 'url("' + src + '")';
    api.tick(() => {
      tones(api, api.root);
      const r = rel(api, ph);
      ln.style.opacity = over(api, ph) ? '1' : '0';
      if (!r) return;
      const x = r[0], y = r[1], W = r[2], H = r[3], z = o.zoom;
      /* 底图按 cover 铺满:先算出它实际画多大、偏移多少,镜片里的放大图才能和它对齐 */
      const s = Math.max(W / iw, H / ih), dw = iw * s, dh = ih * s, ox = (W - dw) * o.fx, oy = (H - dh) * o.fy;
      const lw = ln.offsetWidth, lh = ln.offsetHeight;
      ln.style.backgroundSize = (dw * z).toFixed(1) + 'px ' + (dh * z).toFixed(1) + 'px';
      ln.style.backgroundPosition = (lw / 2 - (x - ox) * z).toFixed(1) + 'px ' + (lh / 2 - (y - oy) * z).toFixed(1) + 'px';
      ln.style.translate = clamp(x, lw / 2, W - lw / 2).toFixed(1) + 'px ' + clamp(y, lh / 2, H - lh / 2).toFixed(1) + 'px';
    });
  }

  /* 点击涟漪:在点下去的位置放一个圆,让它铺满(或荡出)按钮 */
  function ink(api, o) {
    const bt = api.q(o.el);
    api.on(bt, 'pointerdown', () => bt.classList.add('down'));
    api.on(bt, 'pointerup', () => bt.classList.remove('down'));
    api.on(bt, 'pointerleave', () => bt.classList.remove('down'));
    api.tap(() => {
      const r = rel(api, bt);
      if (!r || !over(api, bt)) return;   /* 只有点在按钮上才起涟漪 */
      const make = (cls, life) => {
        const el = document.createElement('i');
        el.className = cls;
        el.style.setProperty('--tx', r[0].toFixed(1) + 'px');
        el.style.setProperty('--ty', r[1].toFixed(1) + 'px');
        bt.appendChild(el);
        api.after(life, () => el.remove());
      };
      make('rip', 900);
      if (o.halo) make('halo', 1100);
    });
    return bt;
  }

  /* 渐变跟着指针走:把指针相对面板的位置写进 --mx / --my(面板的渐变层比面板大一圈,所以要加上 pad)。
   * o.pick = [底色, 文字色, 首选, 备选…] 是变量名:光斑要同时和底、和字拉开。首选色够清楚就用它,
   * 不够就在备选里挑「与底、与字两者中较小的那个对比度」最高的一个,写进 --glow */
  function glow(api, o) {
    const el = api.q(o.el), st = el.style;
    let gkey = '';
    api.tick(() => {
      tones(api, api.root);
      if (o.pick) {
        const cols = o.pick.map((n) => api.var(n)), key = cols.join('|');
        if (key !== gkey) {
          const score = (c) => Math.min(contrast(cols[0], c), contrast(cols[1], c));
          gkey = key;
          st.setProperty('--glow', score(cols[2]) >= 1.5 ? cols[2] : cols.slice(3).reduce((best, c) => (score(c) > score(best) ? c : best), cols[3]));
        }
      }
      const r = rel(api, el);
      st.setProperty('--o', r && over(api, el) ? 1 : 0);
      if (!r) return;
      st.setProperty('--mx', (r[0] + o.pad).toFixed(1) + 'px');
      st.setProperty('--my', (r[1] + o.pad).toFixed(1) + 'px');
    });
  }
})();

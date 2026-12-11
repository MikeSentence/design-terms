/*! 参考示例:主设计写的 5 个术语,用来定质量线、验证引擎。
 *  各分类文件不要再实现它们:玻璃拟态 glass、磁性按钮 magnetic、粒子拖尾 particle-trail、视差滚动 parallax、打字机效果 typewriter。
 *  变量、api、尺寸与自检办法见 DEMO_CONTRACT.md。 */
(function () {
  const VC = (window.VC = window.VC || {});

  /* ---------- 小工具(各分类文件可以照抄到自己的文件里) ---------- */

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

  /* 把内滚动容器的进度(0–1)写进 --p,css 里按不同倍率移动图层 */
  function progress(api, scroller) {
    const set = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      api.root.style.setProperty('--p', (max > 0 ? scroller.scrollTop / max : 0).toFixed(4));
    };
    api.on(scroller, 'scroll', set);
    set();
  }

  /* 逐字机。script 是一串指令:
   *   ['t', 目标, 文本, 每字毫秒] 逐字打进目标   ['p', 毫秒] 停顿
   *   ['d', 目标, 个数, 每字毫秒] 从目标末尾删字  ['c', 目标] 清空
   * 目标是 html 里带 data-t="名字" 的元素。播完停 gap 毫秒再从头来。 */
  function typer(api, script, gap) {
    const els = {};
    api.qa('[data-t]').forEach((el) => { els[el.dataset.t] = el; });
    const ev = [], cur = {};
    let at = 350;
    script.forEach((s) => {
      if (s[0] === 'p') { at += s[1]; return; }
      if (s[0] === 'c') { cur[s[1]] = ''; ev.push({ at, el: s[1], text: '' }); return; }
      if (s[0] === 't') {
        for (let i = 1; i <= s[2].length; i++) { at += s[3]; cur[s[1]] = (cur[s[1]] || '') + s[2][i - 1]; ev.push({ at, el: s[1], text: cur[s[1]] }); }
      }
      if (s[0] === 'd') {
        for (let i = 0; i < s[2]; i++) { at += s[3]; cur[s[1]] = (cur[s[1]] || '').slice(0, -1); ev.push({ at, el: s[1], text: cur[s[1]] }); }
      }
    });
    const total = at + (gap == null ? 1600 : gap);
    let idx = 0, prev = 0;
    api.tick((t) => {
      const lt = (t * 1000) % total;   /* 指令里的时间是毫秒,t 是秒 */
      if (lt < prev) { idx = 0; Object.keys(cur).forEach((k) => { els[k].textContent = ''; }); }
      prev = lt;
      while (idx < ev.length && ev[idx].at <= lt) { const e = ev[idx++]; els[e.el].textContent = e.text; }
    });
  }

  const ICON = {
    plus: 'M12 5v14M5 12h14', bold: 'M4 6h16M4 12h10M4 18h16', back: 'M12 20l-8-8 8-8M4 12h16', check: 'M5 12l5 5L20 7',
  };
  const icon = (name, cls) => '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[name] + '"/></svg>';

  VC.register('visual', [
    {
      id: 'glass', zh: '玻璃拟态', en: 'Glassmorphism', desc: '磨砂玻璃',
      demos: [
        {
          label: '个人卡片', size: 't',
          /* 玻璃后面必须有会动的彩色内容,否则磨砂只是一块灰 */
          css: `.x{background:var(--bg)}
.x .blob{position:absolute;border-radius:50%;filter:blur(14px)}
.x .a{width:64cqw;height:64cqw;left:-16cqw;top:-18cqw;background:var(--acc);animation:glass-wander 11s ease-in-out infinite alternate}
.x .d{width:58cqw;height:58cqw;right:-14cqw;bottom:-12cqw;background:var(--b2);animation:glass-wander 13s ease-in-out infinite alternate-reverse}
.x .c{width:34cqw;height:34cqw;left:60cqw;top:32cqw;background:var(--acc);opacity:.7;animation:glass-wander 9s ease-in-out infinite alternate}
.x .card{position:absolute;left:50%;top:50%;translate:-50% -50%;width:60cqw;padding:9cqw 6cqw 5cqw;border-radius:5cqw;color:var(--ink);text-align:center;
 background:color-mix(in srgb,var(--paper) 96%,transparent);border:1px solid color-mix(in srgb,var(--paper) 60%,transparent);
 -webkit-backdrop-filter:blur(16px) saturate(170%);backdrop-filter:blur(16px) saturate(170%);
 box-shadow:0 14px 34px rgb(0 0 0 / .22),inset 0 1px 0 color-mix(in srgb,var(--paper) 75%,transparent)}
.x .ava{position:absolute;left:50%;top:-6.5cqw;translate:-50%;width:13cqw;height:13cqw;border-radius:50%;background:var(--acc);border:2px solid color-mix(in srgb,var(--paper) 70%,transparent)}
.x .name{font-size:clamp(12px,5.2cqw,16px);font-weight:800;line-height:1.3}
.x .role{font-size:12px;font-weight:500}
.x .lines{margin:3.4cqw auto 0;width:72%;display:grid;gap:1.8cqw}
.x .lines i{display:block;height:1.3cqw;border-radius:1cqw;background:color-mix(in srgb,var(--ink) 28%,transparent)}
.x .lines i:last-child{width:62%}
@keyframes glass-wander{from{transform:translate(0,0) scale(1)}to{transform:translate(16cqw,10cqw) scale(1.15)}}`,
          html: '<span class="blob a"></span><span class="blob d"></span><span class="blob c"></span>' +
            '<div class="card"><span class="ava"></span><div class="name">林小满</div><div class="role">交互设计师</div><div class="lines"><i></i><i></i></div></div>',
        }, {
          label: '导航栏', size: 'h',
          css: `.x .flow{position:absolute;inset:-40% -60%;background:repeating-linear-gradient(115deg,var(--b2) 0 14cqw,var(--acc) 14cqw 28cqw,var(--bg) 28cqw 42cqw);animation:glass-slide 8s linear infinite}
.x .glass{color:var(--ink);background:color-mix(in srgb,var(--paper) 26%,transparent);border:1px solid color-mix(in srgb,var(--paper) 55%,transparent);
 -webkit-backdrop-filter:blur(12px) saturate(180%);backdrop-filter:blur(12px) saturate(180%);box-shadow:0 6px 18px rgb(0 0 0 / .16)}
.x .bar{position:absolute;left:5cqw;right:5cqw;top:6cqw;height:16cqw;border-radius:5cqw;display:flex;align-items:center;gap:2.6cqw;padding:0 3.4cqw}
.x .dot{width:2.8cqw;height:2.8cqw;border-radius:50%;background:var(--acc);flex:none}
.x .title{margin:0 auto;font-size:12px;font-weight:800;white-space:nowrap}
.x .find{position:absolute;left:5cqw;right:5cqw;top:26cqw;height:14cqw;border-radius:4cqw;display:flex;align-items:center;padding:0 3.4cqw;font-size:12px;white-space:nowrap}
.x .find b{font-weight:800;margin-right:.5em;color:var(--acc)}
@keyframes glass-slide{to{transform:translateX(42cqw)}}`,
          html: '<div class="flow"></div><div class="bar glass"><span class="dot"></span><span class="title">Today</span><span class="dot" style="opacity:.45"></span></div>' +
            '<div class="find glass"><b>⌕</b>搜索设计师</div>',
        }, {
          label: '开关', size: 'h',
          css: `.x{background:linear-gradient(160deg,var(--b2),var(--bg) 70%)}
.x .row{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:var(--ink)}
.x .lab{font-size:12px;font-weight:700}
.x .sw{position:relative;width:24cqw;height:13cqw;border-radius:99px;background:color-mix(in srgb,var(--paper) 36%,transparent);border:1px solid color-mix(in srgb,var(--paper) 62%,transparent);
 -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transition:background .4s ease}
.x .sw::after{content:"";position:absolute;left:1cqw;top:1cqw;width:10cqw;height:10cqw;border-radius:50%;background:var(--paper);box-shadow:0 2px 6px rgb(0 0 0 / .28),0 0 0 1px color-mix(in srgb,var(--fg) 35%,transparent);transition:translate .5s cubic-bezier(.3,1.6,.5,1)}
.x.on .sw{background:var(--acc)}
.x.on .sw::after{translate:11cqw 0}`,
          html: '<div class="row"><span class="sw"></span><span class="lab">通知</span></div>',
          js(root, api) { let on = false; api.every(1900, () => { on = !on; root.classList.toggle('on', on); }); },
        },
      ],
    },
  ]);

  VC.register('mouse', [
    {
      id: 'magnetic', zh: '磁性按钮', en: 'Magnetic Button', desc: '光标吸引',
      demos: [
        {
          /* 吸引时跟得紧(短过渡),离开时用带弹性的长过渡弹回去 */
          label: '按钮', size: 'h', how: 'move',
          css: `.x{display:grid;place-items:center}
.x .wrap{display:grid;place-items:center}
.x .btn{font:inherit;font-size:13px;font-weight:800;color:var(--bg);background:var(--fg);border:0;border-radius:99px;padding:.9em 1.35em;cursor:pointer;white-space:nowrap;
 transform:translate(var(--mx,0px),var(--my,0px));transition:transform .6s cubic-bezier(.2,1.7,.4,1)}
.x .btn span{display:inline-block;transform:translate(calc(var(--mx,0px) * .4),calc(var(--my,0px) * .4));transition:transform .6s cubic-bezier(.2,1.7,.4,1)}
.x.hot .btn,.x.hot .btn span{transition:transform .09s ease-out}
.x .hint{position:absolute;left:0;right:0;bottom:9px;text-align:center;font-size:12px;font-weight:500}`,
          html: '<div class="wrap"><button class="btn" type="button"><span>开始设计</span></button></div><div class="hint">半径 64px</div>',
          js(root, api) {
            const wrap = api.q('.wrap'), R = 64;
            api.tick(() => {
              const p = api.pointer, sr = root.getBoundingClientRect(), r = wrap.getBoundingClientRect();
              const dx = p.x - (r.left - sr.left + r.width / 2), dy = p.y - (r.top - sr.top + r.height / 2);
              const d = Math.hypot(dx, dy), k = p.in && d < R ? (1 - d / R) * (1 - d / R) : 0;
              root.classList.toggle('hot', k > 0.02);
              root.style.setProperty('--mx', (dx * 0.5 * k).toFixed(1) + 'px');
              root.style.setProperty('--my', (dy * 0.5 * k).toFixed(1) + 'px');
            });
          },
        }, {
          label: '图标按钮', size: 'h', how: 'move',
          css: `.x{display:grid;place-items:center}
.x .wrap{display:grid;place-items:center}
.x .btn{--mx:0px;--my:0px;--r:0deg;display:grid;place-items:center;width:48px;height:48px;border:0;border-radius:16px;background:var(--fg);color:var(--bg);cursor:pointer;
 box-shadow:0 6px 0 color-mix(in srgb,var(--fg) 70%,var(--bg));transform:translate(var(--mx),var(--my)) rotate(var(--r));transition:transform .6s cubic-bezier(.2,1.7,.4,1)}
.x.hot .btn{transition:transform .09s ease-out}
.x svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}`,
          html: '<div class="wrap"><button class="btn" type="button" aria-label="新建">' + icon('plus') + '</button></div>',
          js(root, api) {
            const wrap = api.q('.wrap'), R = 72;
            api.tick(() => {
              const p = api.pointer, sr = root.getBoundingClientRect(), r = wrap.getBoundingClientRect();
              const dx = p.x - (r.left - sr.left + r.width / 2), dy = p.y - (r.top - sr.top + r.height / 2);
              const d = Math.hypot(dx, dy), k = p.in && d < R ? 1 - d / R : 0;
              root.classList.toggle('hot', k > 0.02);
              root.style.setProperty('--mx', (dx * 0.6 * k).toFixed(1) + 'px');
              root.style.setProperty('--my', (dy * 0.6 * k).toFixed(1) + 'px');
              root.style.setProperty('--r', (dx * 0.22 * k).toFixed(1) + 'deg');
            });
          },
        }, {
          label: '工具条', size: 'w', how: 'move',
          css: `.x{display:grid;place-items:center}
.x .bar{display:flex;gap:5px;padding:6px;border-radius:99px;background:color-mix(in srgb,var(--fg) 12%,transparent)}
.x .bar i{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--fg);color:var(--bg);
 transform:translate(0,0) scale(1);transition:transform .55s cubic-bezier(.2,1.7,.4,1)}
.x.hot .bar i{transition:transform .09s ease-out}
.x .bar i.is-near{transform:translate(calc(var(--dx) * .32),calc(var(--dy) * .32)) scale(1.22)}
.x svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}`,
          html: '<div class="bar">' + ['bold', 'back', 'check', 'plus'].map((n) => '<i>' + icon(n) + '</i>').join('') + '</div>',
          js(root, api) {
            api.near('.bar i', 58);
            api.tick(() => root.classList.toggle('hot', !!api.qa('.is-near').length));
          },
        },
      ],
    }, {
      id: 'particle-trail', zh: '粒子拖尾', en: 'Particle Trail', desc: '移动的粒子',
      demos: [
        {
          label: '彗尾', size: 'w', how: 'move',
          css: `.x canvas{position:absolute;inset:0;width:100%;height:100%}`,
          html: '<canvas></canvas>',
          js(root, api) {
            const ps = [];
            let lx = -99, ly = -99;
            const fg = () => api.var('--fg'), b2 = () => api.var('--b2');
            canvas(api, (c, t, dt) => {
              const p = api.pointer;
              /* 指针走过的地方按距离撒粒子,走得越快越多 */
              if (p.in && p.x >= 0) {
                const n = Math.min(8, Math.floor(Math.hypot(p.x - lx, p.y - ly) / 5));
                for (let i = 0; i < n; i++) ps.push({ x: p.x, y: p.y, vx: (Math.random() - .5) * 34, vy: (Math.random() - .5) * 34 - 12, r: 1.6 + Math.random() * 2.8, a: 1, col: Math.random() < .7 ? fg : b2 });
                lx = p.x; ly = p.y;
              }
              for (let i = ps.length - 1; i >= 0; i--) {
                const q = ps[i];
                q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 24 * dt; q.a -= dt * 1.15;
                if (q.a <= 0) { ps.splice(i, 1); continue; }
                c.globalAlpha = q.a;
                c.fillStyle = q.col();
                c.beginPath(); c.arc(q.x, q.y, q.r * q.a, 0, 6.283); c.fill();
              }
              c.globalAlpha = 1;
            });
          },
        }, {
          label: '星尘', size: 'h', how: 'move',
          css: `.x canvas{position:absolute;inset:0;width:100%;height:100%}`,
          html: '<canvas></canvas>',
          js(root, api) {
            const ps = [];
            canvas(api, (c, t, dt) => {
              const p = api.pointer;
              if (p.in && p.x >= 0) for (let i = 0; i < 2; i++) ps.push({ x: p.x + (Math.random() - .5) * 14, y: p.y + (Math.random() - .5) * 14, vx: (Math.random() - .5) * 10, vy: -8 - Math.random() * 12, s: 1.6 + Math.random() * 2.6, a: 1, ph: Math.random() * 6.28 });
              c.strokeStyle = api.var('--fg');
              c.lineWidth = 1.2;
              c.lineCap = 'round';
              for (let i = ps.length - 1; i >= 0; i--) {
                const q = ps[i];
                q.x += q.vx * dt; q.y += q.vy * dt; q.a -= dt * 1.3;
                if (q.a <= 0) { ps.splice(i, 1); continue; }
                const s = q.s * q.a * (0.6 + 0.4 * Math.sin(t * 18 + q.ph));   /* 一闪一闪 */
                c.globalAlpha = q.a;
                c.beginPath();
                c.moveTo(q.x - s, q.y); c.lineTo(q.x + s, q.y);
                c.moveTo(q.x, q.y - s); c.lineTo(q.x, q.y + s);
                c.stroke();
              }
              c.globalAlpha = 1;
            });
          },
        }, {
          label: '墨线', size: 'h', how: 'move',
          css: `.x canvas{position:absolute;inset:0;width:100%;height:100%}`,
          html: '<canvas></canvas>',
          js(root, api) {
            const trail = [];
            canvas(api, (c) => {
              const p = api.pointer;
              if (p.in && p.x >= 0) { trail.push([p.x, p.y]); if (trail.length > 26) trail.shift(); }
              /* 把走过的点连成一条越到尾端越细的线 */
              c.lineCap = 'round';
              c.strokeStyle = api.var('--fg');
              for (let i = 1; i < trail.length; i++) {
                c.lineWidth = 7 * i / trail.length;
                c.globalAlpha = i / trail.length;
                c.beginPath(); c.moveTo(trail[i - 1][0], trail[i - 1][1]); c.lineTo(trail[i][0], trail[i][1]); c.stroke();
              }
              c.globalAlpha = 1;
            });
          },
        },
      ],
    },
  ]);

  VC.register('scroll', [
    {
      id: 'parallax', zh: '视差滚动', en: 'Parallax Scrolling', desc: '分层运动',
      demos: [
        {
          /* 滚动的只是一个透明的撑高占位,真正的图层铺在它下面,按进度的不同倍率移动 */
          label: '山谷', size: 't', how: 'scroll',
          css: `.x{background:linear-gradient(var(--bg),color-mix(in srgb,var(--bg) 50%,var(--paper)))}
.x .scroll{position:absolute;inset:0;z-index:2;overflow:auto}
.x .space{height:240%}
.x .layer{position:absolute;inset:0;will-change:transform}
.x .far{transform:translateY(calc(var(--p,0) * -28%))}
.x .mid{transform:translateY(calc(var(--p,0) * -77%))}
.x .near{transform:translateY(calc(var(--p,0) * -140%))}
.x .sun{position:absolute;left:66%;top:16%;width:12%;aspect-ratio:1;border-radius:50%;background:var(--acc)}
.x .peak{position:absolute;left:-10%;width:120%;height:46%;border-radius:48% 52% 0 0 / 100% 100% 0 0;background:color-mix(in srgb,var(--fg) 38%,var(--bg))}
.x .peak.b{border-radius:36% 64% 0 0 / 88% 112% 0 0}
.x .ridge{top:26%;height:40%;border-radius:60% 40% 0 0 / 70% 90% 0 0;background:color-mix(in srgb,var(--fg) 18%,var(--bg))}
.x .tree{position:absolute;width:13%;height:30%;background:var(--fg);clip-path:polygon(50% 0,100% 42%,74% 42%,100% 74%,56% 74%,56% 100%,44% 100%,44% 74%,0 74%,26% 42%,0 42%)}
.x .legend{position:absolute;z-index:3;right:8px;bottom:8px;display:flex;gap:12px;padding:4px 9px;border-radius:6px;font-size:12px;font-variant-numeric:tabular-nums;color:var(--ink);background:color-mix(in srgb,var(--paper) 84%,transparent)}`,
          html: '<div class="layer far"><span class="sun"></span><span class="peak ridge"></span></div>' +
            '<div class="layer mid"><span class="peak" style="top:34%"></span><span class="peak b" style="top:118%"></span></div>' +
            '<div class="layer near"><span class="tree" style="left:8%;top:96%"></span><span class="tree" style="left:74%;top:150%;height:36%"></span><span class="tree" style="left:34%;top:214%"></span></div>' +
            '<div class="legend"><span>远景 0.2×</span><span>中景 0.55×</span><span>近景 1×</span></div>' +
            '<div class="scroll" data-scroll><div class="space"></div></div>',
          js(root, api) { progress(api, api.q('.scroll')); },
        }, {
          label: '标题与正文', size: 'h', how: 'scroll',
          css: `.x .scroll{position:absolute;inset:0;overflow:auto;z-index:2}
.x .space{height:200%}
.x .slow{position:absolute;left:8%;top:12%;transform:translateY(calc(var(--p,0) * -38%));font-size:clamp(14px,10cqw,22px);font-weight:900;line-height:1.1;letter-spacing:-.01em}
.x .fast{position:absolute;left:58%;right:8%;top:0;display:grid;gap:8px;transform:translateY(calc(var(--p,0) * -110%))}
.x .fast i{display:block;height:8px;border-radius:4px;background:color-mix(in srgb,var(--fg) 34%,transparent)}
.x .fast i:nth-child(2){width:84%}
.x .fast i:nth-child(3){width:62%}`,
          html: '<div class="fast">' + Array.from({ length: 16 }, () => '<i></i>').join('') + '</div>' +
            '<div class="slow">设计<br>始于<br>感受</div><div class="scroll" data-scroll><div class="space"></div></div>',
          js(root, api) { progress(api, api.q('.scroll')); },
        }, {
          label: '漂浮卡片', size: 'h', how: 'scroll',
          css: `.x .scroll{position:absolute;inset:0;overflow:auto;z-index:2}
.x .space{height:300%}
.x .chip{position:absolute;border-radius:10px;padding:6px 9px;font-size:12px;font-weight:800;white-space:nowrap;color:var(--ink);background:var(--paper);box-shadow:0 8px 18px rgb(0 0 0 / .22);will-change:transform}
.x .c1{left:8%;top:14%;transform:translateY(calc(var(--p,0) * -60%)) scale(.82)}
.x .c2{right:8%;top:92%;transform:translateY(calc(var(--p,0) * -120%))}
.x .c3{left:16%;top:200%;transform:translateY(calc(var(--p,0) * -200%)) scale(1.2)}
.x .c3,.x .c1{background:var(--fg);color:var(--bg)}`,
          html: '<span class="chip c1">背景层</span><span class="chip c2">内容层</span><span class="chip c3">前景层</span><div class="scroll" data-scroll><div class="space"></div></div>',
          js(root, api) { progress(api, api.q('.scroll')); },
        },
      ],
    },
  ]);

  VC.register('type', [
    {
      id: 'typewriter', zh: '打字机效果', en: 'Typewriter Effect', desc: '逐字显示文字',
      demos: [
        {
          label: '终端', size: 'w',
          css: `.x{display:grid;place-items:center;padding:12px 12px 34px}
.x .term{width:100%;height:100%;border-radius:10px;overflow:hidden;background:var(--ink);color:var(--paper);font:12px/1.7 ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace}
.x .bar{height:22px;display:flex;align-items:center;gap:5px;padding:0 9px;background:color-mix(in srgb,var(--paper) 12%,transparent)}
.x .bar i{width:7px;height:7px;border-radius:50%;background:color-mix(in srgb,var(--paper) 38%,transparent)}
.x .bar i:first-child{background:var(--acc)}
.x pre{margin:0;padding:9px 11px;white-space:pre-wrap;word-break:break-word}
.x .caret{display:inline-block;width:7px;height:13px;margin-left:1px;vertical-align:-2px;background:var(--acc);animation:typewriter-blink 1s steps(1) infinite}
@keyframes typewriter-blink{50%{opacity:0}}`,
          html: '<div class="term"><div class="bar"><i></i><i></i><i></i></div><pre><span data-t="cmd"></span><span data-t="out"></span><span class="caret"></span></pre></div>',
          js(root, api) {
            typer(api, [
              ['t', 'cmd', 'npm run dev', 74], ['p', 420],
              ['t', 'out', '\n  VITE  ready in 412 ms\n  >  Local  http://localhost:5173', 15],
              ['p', 2600], ['c', 'cmd'], ['c', 'out'],
            ]);
          },
        }, {
          label: '对话', size: 'w',
          css: `.x{display:grid;align-content:center;gap:9px;padding:12px}
.x .row{display:flex}
.x .row.me{justify-content:flex-end}
.x .row span{display:inline-block;max-width:88%;padding:7px 11px;border-radius:13px 13px 13px 4px;font-size:12px;line-height:1.45;background:var(--paper);color:var(--ink)}
.x .me span{border-radius:13px 13px 4px 13px;background:var(--fg);color:var(--bg)}
.x .row span:empty{display:none}`,
          html: '<div class="row"><span data-t="a"></span></div><div class="row me"><span data-t="b"></span></div>',
          js(root, api) {
            typer(api, [
              ['t', 'a', '这个按钮能加一个悬停浮起吗?', 62], ['p', 520],
              ['t', 'b', '加好了,顺手做了磁性吸附。', 52], ['p', 2600], ['c', 'a'], ['c', 'b'],
            ]);
          },
        }, {
          label: '轮播标语', size: 'w',
          css: `.x{display:grid;place-items:center;padding:12px}
.x .line{font-size:clamp(15px,6.4cqw,24px);font-weight:900;line-height:1.25;letter-spacing:-.01em;text-align:center}
.x .line em{font-style:normal;color:var(--acc)}
.x .acc{padding:0 .14em;border-radius:.18em;background:var(--b2);color:var(--f2)}
.x .caret{display:inline-block;width:.5em;height:1em;margin-left:2px;vertical-align:-.12em;background:var(--acc);animation:typewriter-blink 1s steps(1) infinite}`,
          html: '<div class="line">让 AI <span class="acc" data-t="w"></span><span class="caret"></span></div>',
          js(root, api) {
            typer(api, [
              ['t', 'w', '懂你的审美', 110], ['p', 1500], ['d', 'w', 5, 48],
              ['t', 'w', '说出效果的名字', 95], ['p', 1500], ['d', 'w', 7, 48],
              ['t', 'w', '一次改到位', 110], ['p', 1500], ['d', 'w', 5, 48],
            ], 300);
          },
        },
      ],
    },
  ]);
})();

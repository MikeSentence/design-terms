/*! 光影与纹理:发光、内阴影、多层阴影、环境阴影、背景模糊、聚光灯、渐变边框、高光、色差、液态玻璃。
 *  写法、颜色变量与 api 见 DEMO_CONTRACT.md。 */
(function () {
  'use strict';
  const VC = (window.VC = window.VC || {});

  /* ---------- 小工具 ---------- */
  const lum = (hex) => {
    let h = String(hex).replace('#', '').trim();
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6) return 0.5;
    const v = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  /* 配色的明暗会整体翻转(霓虹配色的纸色是深色、墨色是浅色),不能假设纸色是白的。
     这里把纸色与墨色里较亮 / 较暗的分别写进 --lt / --dk(css 里带同名的后备值),
     再把强调色上读得清的那个写进 --on-acc、在暗舞台上发得出光的那个写进 --glow。一定要暗的舞台、一定要亮的光都用它们 */
  function tones(api) {
    let key = '';
    api.tick(() => {
      const ink = api.var('--ink'), paper = api.var('--paper'), acc = api.var('--acc');
      if (!ink || !paper || !acc || ink + paper + acc === key) return;
      key = ink + paper + acc;
      const light = lum(ink) > lum(paper), s = api.root.style;
      s.setProperty('--lt', light ? ink : paper);
      s.setProperty('--dk', light ? paper : ink);
      s.setProperty('--on-acc', contrast(ink, acc) >= contrast(paper, acc) ? ink : paper);
      /* 强调色太暗时(深蓝、深紫做强调色的配色),在暗舞台上发不出光:换成对比更强的另一个色块 */
      const dk = light ? paper : ink, b2 = api.var('--b2');
      s.setProperty('--glow', contrast(acc, dk) < 3.2 && b2 && contrast(b2, dk) > contrast(acc, dk) ? b2 : acc);
    });
  }

  /* 多层阴影:[[纵向偏移, 模糊半径, 不透明度, 可选的扩散]…] → box-shadow 的值 */
  const shade = (list) => list.map((s) => '0 ' + s[0] + 'px ' + s[1] + 'px ' + (s[3] ? s[3] + 'px ' : '') + 'color-mix(in srgb,#000 ' + s[2] + '%,transparent)').join(',');

  const SVG = 'display:block;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round';
  const PATH = {
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.2 16.2 21 21',
    play: 'M8 5.2v13.6L19.5 12z', prev: 'M7 5v14M19 5.6v12.8L9.5 12z', next: 'M17 5v14M5 5.6v12.8L14.5 12z',
    moon: 'M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6z',
    upload: 'M12 16V4.5M7.5 9 12 4.5 16.5 9M5 15.5V20h14v-4.5',
    camera: 'M4 8h3.2l1.6-2.4h6.4L16.8 8H20v11H4zM12 16.6a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z',
    clock: 'M12 7v5.2l3.2 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    link: 'M10.2 13.8l3.6-3.6M8.4 16.2l-1.9 1.9a3.4 3.4 0 0 1-4.8-4.8l3.4-3.4a3.4 3.4 0 0 1 4.8 0M15.6 7.8l1.9-1.9a3.4 3.4 0 0 1 4.8 4.8l-3.4 3.4a3.4 3.4 0 0 1-4.8 0',
    pen: 'M4 20l4.2-1 11-11.1a2 2 0 0 0 0-2.8l-.3-.3a2 2 0 0 0-2.8 0L5 15.8zM14.5 6.5l3 3',
    more: 'M6 12h.01M12 12h.01M18 12h.01',
    eyeoff: 'M3 3l18 18M10.4 10.6a2 2 0 0 0 2.9 2.9M9.3 5.4A9.8 9.8 0 0 1 12 5c5.2 0 8.9 4.6 10 7-.4 1-1.3 2.3-2.5 3.5M6.2 6.4C4 8 2.6 10.5 2 12c1.1 2.4 4.8 7 10 7 1.6 0 3.1-.4 4.4-1.1',
    shuffle: 'M3 7h3.5c4.5 0 6.5 10 11 10H21M3 17h3.5c1.7 0 3-1.4 4.1-3M13.4 10c1-1.6 2.2-3 4.1-3H21M18 4l3 3-3 3M18 14l3 3-3 3',
  };
  const icon = (name, fill) => '<svg' + (fill ? ' class="fi"' : '') + ' viewBox="0 0 24 24" aria-hidden="true"><path d="' + PATH[name] + '"/></svg>';
  const SVG_CSS = '.x svg{' + SVG + '}.x svg.fi{fill:currentColor;stroke:none}';

  /* 循环打字:几句话依次打进 el(每字 ms 毫秒),停 gap 毫秒,退格清空后换下一句 */
  function typer(api, el, phrases, ms, gap) {
    const back = 36, rest = 520, per = [];
    let total = 0;
    phrases.forEach((p) => { per.push([total, p]); total += p.length * (ms + back) + gap + rest; });
    api.tick((t) => {
      const lt = (t * 1000) % total;
      let i = per.length - 1;
      while (per[i][0] > lt) i--;
      const p = per[i][1], u = lt - per[i][0], n = p.length;
      let text = p;
      if (u < n * ms) text = p.slice(0, Math.floor(u / ms));
      else if (u > n * ms + gap) text = p.slice(0, Math.max(0, n - Math.floor((u - n * ms - gap) / back)));
      if (el.textContent !== text) el.textContent = text;
    });
  }

  /* 把指针(或指针不在时的自动路线)写进 --mx / --my(瓦片内的像素坐标) */
  function follow(api, idle) {
    api.tick((t) => {
      const p = api.pointer, s = api.size();
      const pt = p.in && p.x >= 0 ? [p.x, p.y] : idle(t, s[0], s[1]);
      api.root.style.setProperty('--mx', pt[0].toFixed(1) + 'px');
      api.root.style.setProperty('--my', pt[1].toFixed(1) + 'px');
    });
  }

  /* 立体字用的阴影串:12 层小阴影,每层比上一层再偏 k 像素 */
  const stack = (k) => Array.from({ length: 12 }, (_, i) => (i + 1) * k + 'px ' + ((i + 1) * k * 0.7).toFixed(1) + 'px 0 color-mix(in srgb,var(--dk,var(--ink)) 11%,transparent)').join(',');

  /* 液态玻璃的「折射」:玻璃里的 .lens 是背后图案的一份副本。这里每帧把它对齐到瓦片坐标,
     并记下玻璃的中心;css 再让它绕这个中心放大——玻璃边缘上的图案和外面接不上,就像被折射了 */
  function lens(api, sel) {
    const list = api.qa(sel).map((g) => [g, g.querySelector('.lens')]);
    api.tick(() => {
      const w = api.root.clientWidth, h = api.root.clientHeight, sr = api.root.getBoundingClientRect();
      list.forEach(([g, el]) => {
        const r = g.getBoundingClientRect(), x = r.left - sr.left, y = r.top - sr.top, st = el.style;
        st.setProperty('--gx', x.toFixed(1) + 'px');
        st.setProperty('--gy', y.toFixed(1) + 'px');
        st.setProperty('--cx', (x + r.width / 2).toFixed(1) + 'px');
        st.setProperty('--cy', (y + r.height / 2).toFixed(1) + 'px');
        st.setProperty('--tw', w + 'px');
        st.setProperty('--th', h + 'px');
      });
    });
  }

  VC.register('light', [
    /* ================= 发光效果 ================= */
    {
      id: 'glow', zh: '发光效果', en: 'Glow', desc: '边缘发光',
      demos: [
        {
          /* 一定暗的招牌上,灯管 = 清晰的亮字 + 一层模糊的强调色,光晕同时铺在招牌上 */
          label: '霓虹招牌', size: 'w',
          css: `.x{--lt:var(--paper);--dk:var(--ink);--glow:var(--glow)}
.x .sign{position:absolute;left:5cqw;right:5cqw;top:8px;height:90px;border-radius:10px;background:var(--dk);overflow:hidden}
.x .halo{position:absolute;left:50%;top:50%;width:76%;height:160%;translate:-50% -50%;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--glow) 48%,transparent),transparent);animation:glow-breathe 2.8s ease-in-out infinite}
.x .sign::after{content:"";position:absolute;inset:9px;border:2px solid var(--glow);border-radius:7px;opacity:.9;box-shadow:0 0 8px color-mix(in srgb,var(--glow) 75%,transparent),0 0 22px color-mix(in srgb,var(--glow) 40%,transparent),inset 0 0 8px color-mix(in srgb,var(--glow) 60%,transparent),inset 0 0 18px color-mix(in srgb,var(--glow) 28%,transparent);animation:glow-dip 6s linear infinite}
.x .word{position:absolute;left:50%;top:50%;translate:-50% -50%;isolation:isolate;padding-left:.12em;font-size:clamp(36px,12.5cqw,52px);font-weight:900;line-height:1;letter-spacing:.12em;color:var(--lt);text-shadow:0 0 2px var(--lt)}
.x .word::before{content:attr(data-t);position:absolute;left:0;top:0;z-index:-1;padding-left:inherit;color:var(--glow);filter:blur(8px);animation:glow-breathe 2.8s ease-in-out infinite}
@keyframes glow-breathe{0%,100%{opacity:.5}50%{opacity:1}}
@keyframes glow-dip{0%,58%,70%,100%{opacity:.9}62%,66%{opacity:.25}}`,
          html: '<div class="sign"><span class="halo"></span><div class="word" data-t="OPEN">OPEN</div></div>',
          js(root, api) { tones(api); },
        }, {
          /* 幅面最大的那层光晕单独做成一圈,只动透明度 */
          label: '图标按钮', size: 'h',
          css: `.x{--lt:var(--paper);--dk:var(--ink);--glow:var(--glow)}
.x .dock{position:absolute;left:50%;top:58px;translate:-50% -50%;display:flex;align-items:center;gap:6cqw;padding:4cqw 7cqw;border-radius:999px;background:var(--dk);box-shadow:${shade([[12, 22, 45, -8]])}}
${SVG_CSS}
.x .dock svg{width:18px;height:18px}
.x .skip{display:grid;place-items:center;width:22px;height:22px;color:var(--lt);opacity:.4}
.x .play{position:relative;display:grid;place-items:center;width:44px;height:44px;border:0;border-radius:50%;background:var(--glow);color:var(--dk);cursor:pointer;box-shadow:inset 0 2px 2px color-mix(in srgb,#fff 50%,transparent),inset 0 -8px 12px color-mix(in srgb,#000 18%,transparent)}
.x .play::before{content:"";position:absolute;inset:0;border-radius:50%;box-shadow:0 0 10px color-mix(in srgb,var(--glow) 90%,transparent),0 0 26px color-mix(in srgb,var(--glow) 62%,transparent),0 0 62px color-mix(in srgb,var(--glow) 45%,transparent);animation:glow-breathe 2.4s ease-in-out infinite}
.x .play svg{position:relative}`,
          html: '<div class="dock"><span class="skip">' + icon('prev', 1) + '</span><button class="play" type="button" aria-label="播放">' + icon('play', 1) + '</button><span class="skip">' + icon('next', 1) + '</span></div>',
          js(root, api) { tones(api); },
        }, {
          label: '开关', size: 'h',
          css: `.x{--lt:var(--paper);--dk:var(--ink);--glow:var(--glow)}
${SVG_CSS}
.x .row{position:absolute;left:5cqw;right:5cqw;top:20px;display:flex;align-items:center;gap:4cqw;padding:6cqw;border-radius:16px;background:var(--dk);color:var(--lt);transition:box-shadow .6s ease}
.x .row::before{content:"";position:absolute;inset:-30px;z-index:-1;border-radius:40px;background:radial-gradient(closest-side,color-mix(in srgb,var(--glow) 45%,transparent),transparent);opacity:0;transition:opacity .6s ease}
.x.on .row{box-shadow:0 0 0 1px color-mix(in srgb,var(--glow) 65%,transparent),0 0 20px color-mix(in srgb,var(--glow) 40%,transparent)}
.x.on .row::before{opacity:1;animation:glow-breathe 2.4s ease-in-out infinite}
.x .bulb{flex:none;display:grid;place-items:center;width:19cqw;height:19cqw;border-radius:50%;color:var(--lt);background:color-mix(in srgb,var(--lt) 14%,transparent);transition:background-color .5s ease,color .5s ease,box-shadow .5s ease}
.x .bulb svg{width:62%;height:62%}
.x.on .bulb{background:var(--glow);color:var(--dk);box-shadow:0 0 12px color-mix(in srgb,var(--glow) 85%,transparent),0 0 28px color-mix(in srgb,var(--glow) 55%,transparent)}
.x .lab{flex:1;min-width:0;font-size:clamp(12px,7.2cqw,13px);font-weight:800;line-height:1.25;white-space:nowrap}
.x .sw{position:relative;flex:none;width:23cqw;height:13cqw;border-radius:99px;background:color-mix(in srgb,var(--lt) 18%,transparent);transition:background-color .45s ease,box-shadow .45s ease}
.x .sw::after{content:"";position:absolute;left:1.5cqw;top:1.5cqw;width:10cqw;height:10cqw;border-radius:50%;background:var(--lt);transition:translate .45s cubic-bezier(.3,1.6,.5,1),background-color .45s ease}
.x.on .sw{background:var(--glow);box-shadow:0 0 12px color-mix(in srgb,var(--glow) 80%,transparent),inset 0 1px 2px color-mix(in srgb,#000 22%,transparent)}
.x.on .sw::after{translate:10cqw 0;background:var(--dk)}`,
          html: '<div class="row"><span class="bulb">' + icon('moon') + '</span><span class="lab">夜灯</span><span class="sw"></span></div>',
          js(root, api) {
            tones(api);
            let on = false;
            api.every(1700, () => { on = !on; root.classList.toggle('on', on); });
          },
        },
      ],
    },

    /* ================= 内阴影 ================= */
    {
      id: 'inset-shadow', zh: '内阴影', en: 'Inset Shadow', desc: '凹陷的纵深感',
      demos: [
        {
          /* 同一行里放一个凹下去的输入框和一个凸起来的按钮:上沿暗、下沿亮 = 凹;反过来 = 凸 */
          label: '搜索框', size: 'w',
          css: `${SVG_CSS}
.x .bar{position:absolute;left:5cqw;right:5cqw;top:18px;display:flex;align-items:stretch;gap:8px}
.x .field{flex:1;min-width:0;display:flex;align-items:center;gap:9px;height:48px;padding:0 14px;border-radius:13px;color:var(--fg);font-size:14px;background:color-mix(in srgb,var(--fg) 10%,var(--bg));cursor:text;box-shadow:inset 0 2px 5px color-mix(in srgb,var(--dk,var(--ink)) 36%,transparent),inset 0 -1px 0 color-mix(in srgb,var(--lt,var(--paper)) 55%,transparent)}
.x .field svg{flex:none;width:16px;height:16px;opacity:.55}
.x .txt{min-width:0;white-space:nowrap;overflow:hidden}
.x .caret{flex:none;width:2px;height:18px;background:var(--acc);animation:inset-shadow-blink 1s steps(1) infinite}
.x .go{flex:none;height:48px;padding:0 22px;border:0;border-radius:13px;background:var(--fg);color:var(--bg);font-family:inherit;font-size:14px;font-weight:800;cursor:pointer;box-shadow:inset 0 1px 0 color-mix(in srgb,var(--lt,var(--paper)) 50%,transparent),${shade([[2, 3, 26], [7, 14, 22]])}}
.x .code{position:absolute;right:5cqw;bottom:9px;font:12px/1.3 ui-monospace,Menlo,Consolas,monospace;color:var(--fg);opacity:.72}
@keyframes inset-shadow-blink{50%{opacity:0}}`,
          html: () => '<div class="bar"><div class="field">' + icon('search') + '<span class="txt" data-t="q"></span><span class="caret"></span></div><button class="go" type="button">搜索</button></div>' +
            '<div class="code">inset 0 2px 5px</div>',
          js(root, api) {
            tones(api);
            typer(api, api.q('.txt'), ['玻璃拟态按钮', '会呼吸的发光', '液态玻璃滑块'], 96, 1300);
          },
        }, {
          label: '按压按钮', size: 'h', how: 'press',
          css: `${SVG_CSS}
.x .btn{position:absolute;left:50%;top:62px;translate:-50% -50%;display:flex;align-items:center;gap:8px;height:46px;padding:0 22px;border:0;border-radius:14px;white-space:nowrap;font-family:inherit;font-size:14px;font-weight:800;color:var(--fg);cursor:pointer;background:color-mix(in srgb,var(--fg) 10%,var(--bg));box-shadow:inset 0 1px 0 color-mix(in srgb,var(--lt,var(--paper)) 60%,transparent),${shade([[1, 2, 34], [5, 10, 30]])};transition:translate .16s ease,box-shadow .16s ease,background-color .16s ease}
.x .btn svg{width:17px;height:17px}
.x.down .btn{translate:-50% calc(-50% + 4px);background:color-mix(in srgb,var(--fg) 17%,var(--bg));box-shadow:inset 0 3px 7px color-mix(in srgb,var(--dk,var(--ink)) 46%,transparent),inset 0 1px 2px color-mix(in srgb,var(--dk,var(--ink)) 40%,transparent)}
.x .code{position:absolute;right:6px;bottom:9px;font:12px/1.3 ui-monospace,Menlo,Consolas,monospace;color:var(--fg);opacity:0;transition:opacity .2s ease}
.x.down .code{opacity:.78}`,
          html: '<div class="code">inset 0 3px 7px</div><button class="btn" type="button">' + icon('upload') + '上传文件</button>',
          js(root, api) {
            tones(api);
            api.on(root, 'pointerdown', () => root.classList.add('down'));
            ['pointerup', 'pointercancel', 'pointerleave'].forEach((e) => api.on(root, e, () => root.classList.remove('down')));
          },
        }, {
          /* 每个键都是压进表面的:上沿暗、下沿亮。被按到的那个更深 */
          label: '键盘', size: 'h',
          css: `.x .pad{position:absolute;right:4cqw;top:8px;bottom:8px;width:54cqw;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(4,1fr);gap:4px}
.x .pad button{border:0;border-radius:7px;font-family:inherit;font-size:13px;font-weight:700;color:var(--fg);cursor:pointer;background:color-mix(in srgb,var(--fg) 4%,var(--bg));box-shadow:inset 0 2px 4px color-mix(in srgb,var(--dk,var(--ink)) 42%,transparent),inset 0 -1px 0 color-mix(in srgb,var(--lt,var(--paper)) 70%,transparent);transition:box-shadow .14s ease,background-color .14s ease,transform .14s ease}
.x .pad button.on{transform:translateY(1px);background:color-mix(in srgb,var(--fg) 16%,var(--bg));box-shadow:inset 0 3px 6px color-mix(in srgb,var(--dk,var(--ink)) 48%,transparent),inset 0 1px 1px color-mix(in srgb,var(--dk,var(--ink)) 42%,transparent)}
.x .pin{position:absolute;left:5cqw;top:8px;width:32cqw;height:44px;display:grid;place-items:center;border-radius:9px;font-size:clamp(12px,7cqw,16px);font-weight:800;letter-spacing:.22em;padding-left:.22em;color:var(--fg);font-variant-numeric:tabular-nums;background:color-mix(in srgb,var(--fg) 13%,var(--bg));box-shadow:inset 0 3px 8px color-mix(in srgb,var(--dk,var(--ink)) 42%,transparent),inset 0 -1px 0 color-mix(in srgb,var(--lt,var(--paper)) 40%,transparent)}
.x .pin i{font-style:normal;opacity:.28}`,
          html: '<div class="pin"></div><div class="pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, '*', 0, '#'].map((k) => '<button type="button" data-k="' + k + '">' + k + '</button>').join('') + '</div>',
          js(root, api) {
            tones(api);
            const pin = api.q('.pin'), keys = api.qa('.pad button'), code = [2, 5, 8, 0], step = 0.34;
            let cur = '';
            api.tick((t) => {
              const lt = t % 3.1, n = Math.min(code.length, Math.floor(lt / step));
              const hit = lt < code.length * step + 0.1 ? String(code[Math.min(code.length - 1, n)]) : '';
              keys.forEach((b) => b.classList.toggle('on', b.dataset.k === hit && lt < code.length * step));
              const text = code.slice(0, n).join('') || '<i>0000</i>';
              if (cur !== text) { cur = text; pin.innerHTML = text; }
            });
          },
        },
      ],
    },
    /* ================= 多层阴影 ================= */
    {
      id: 'layered-shadow', zh: '多层阴影', en: 'Layered Shadows', desc: '叠加的阴影',
      demos: [
        {
          /* 升一级就多叠一层:贴边的小阴影不动,越往上多出来的层越大越淡 */
          label: '通知卡片', size: 'h',
          css: `.x .card{position:absolute;left:50%;bottom:46px;translate:-50% 0;width:86cqw;display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:14px;background:var(--paper);color:var(--ink);animation:layered-shadow-rise 3.8s ease-in-out infinite}
.x .ava{flex:none;width:16cqw;height:16cqw;border-radius:50%;background:var(--b2)}
.x .tx{min-width:0;font-size:12px;line-height:1.3}
.x .tx b,.x .tx span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.x .tx span{opacity:.62}
.x .lv{position:absolute;right:8px;bottom:8px;font-size:12px;font-weight:700;color:var(--fg);font-variant-numeric:tabular-nums}
@keyframes layered-shadow-rise{
0%,14%{transform:translateY(0);box-shadow:${shade([[1, 2, 20]])}}
22%,36%{transform:translateY(-5px);box-shadow:${shade([[1, 2, 20], [4, 8, 15]])}}
44%,58%{transform:translateY(-10px);box-shadow:${shade([[1, 2, 20], [4, 8, 15], [10, 16, 12]])}}
66%,86%{transform:translateY(-16px);box-shadow:${shade([[1, 2, 20], [4, 8, 15], [10, 16, 12], [20, 34, 12]])}}
100%{transform:translateY(0);box-shadow:${shade([[1, 2, 20]])}}
}`,
          html: '<div class="card"><span class="ava"></span><div class="tx"><b>小满</b><span>阴影很透气</span></div></div><div class="lv">阴影 1 层</div>',
          js(root, api) {
            const lv = api.q('.lv');
            let cur = '';
            api.tick((t) => {
              const u = (t % 3.8) / 3.8, n = u < 0.18 ? 1 : u < 0.4 ? 2 : u < 0.62 ? 3 : u < 0.93 ? 4 : 1;
              if (n !== cur) { cur = n; lv.textContent = '阴影 ' + n + ' 层'; }
            });
          },
        }, {
          /* 三张纸依次散开,每张纸压在下一张上的阴影都是几层叠出来的 */
          label: '叠放的纸', size: 'h',
          css: `.x .stack{position:absolute;left:50%;top:52px;translate:-50% -50%;width:60cqw;height:82px}
.x .sheet{position:absolute;inset:0;display:grid;gap:6px;align-content:end;padding:13px 11px 10px;border-radius:9px;background:var(--paper);color:var(--ink);transform-origin:50% 100%;animation:layered-shadow-fan 4.2s ease-in-out infinite}
.x .sheet i{display:block;height:5px;border-radius:3px;background:color-mix(in srgb,var(--ink) 18%,transparent)}
.x .sheet b{margin-bottom:5px;font-size:12px;font-weight:800;line-height:1.2}
.x .a{--r:-13deg;--x:-13px;--y:3px;box-shadow:${shade([[1, 2, 18]])}}
.x .b{--r:8deg;--x:10px;--y:-4px;box-shadow:${shade([[1, 2, 18], [4, 7, 14]])}}
.x .c{--r:-1deg;--x:-1px;--y:-9px;box-shadow:${shade([[1, 2, 20], [5, 9, 15], [14, 22, 14]])}}
@keyframes layered-shadow-fan{0%,10%{transform:translate(0,0) rotate(0deg)}42%,66%{transform:translate(var(--x),var(--y)) rotate(var(--r))}100%{transform:translate(0,0) rotate(0deg)}}`,
          html: '<div class="stack">' +
            '<div class="sheet a"><b>报价单</b><i></i><i style="width:70%"></i></div>' +
            '<div class="sheet b"><b>开发排期</b><i></i><i></i><i style="width:54%"></i></div>' +
            '<div class="sheet c"><b>设计合同</b><i></i><i style="width:82%"></i></div></div>',
        }, {
          /* 立体字是十几层 1–2px 的小阴影一路叠出去的 */
          label: '立体字', size: 'w',
          css: `.x{--lt:var(--paper);--dk:var(--ink)}
.x .word{position:absolute;left:50%;top:52px;translate:-50% -50%;white-space:nowrap;font-size:clamp(40px,13cqw,62px);font-weight:900;line-height:1;letter-spacing:.02em;color:var(--lt);animation:layered-shadow-depth 3.6s ease-in-out infinite}
.x .code{position:absolute;right:5cqw;bottom:9px;font-size:12px;font-weight:700;color:var(--fg)}
@keyframes layered-shadow-depth{
0%,100%{text-shadow:${stack(0)}}
50%{text-shadow:${stack(1.9)}}
}`,
          html: '<div class="word">SHADOW</div><div class="code">12 层 text-shadow 叠出厚度</div>',
          js(root, api) { tones(api); },
        },
      ],
    },

    /* ================= 环境阴影 ================= */
    {
      id: 'ambient-shadow', zh: '环境阴影', en: 'Ambient Shadow', desc: '柔和阴影',
      demos: [
        {
          /* 只有一层又大又软的影子:照片浮得越高,影子越大、越淡 */
          label: '浮起的照片', size: 'h',
          css: `.x .ph{position:absolute;left:50%;top:47px;translate:-50% -50%;width:58cqw;aspect-ratio:5/4;border-radius:12px;overflow:hidden;animation:ambient-shadow-float 3.8s ease-in-out infinite}
.x .ph img{display:block;width:100%;height:100%;object-fit:cover}
@keyframes ambient-shadow-float{
0%,100%{transform:translateY(4px);box-shadow:0 12px 16px -6px color-mix(in srgb,#000 40%,transparent),0 26px 34px -12px color-mix(in srgb,#000 20%,transparent)}
50%{transform:translateY(-7px);box-shadow:0 30px 30px -10px color-mix(in srgb,#000 20%,transparent),0 60px 70px -18px color-mix(in srgb,#000 24%,transparent)}
}`,
          html: () => '<figure class="ph"><img src="' + VC.img('lake') + '" alt="湖边的日出"></figure>',
        }, {
          label: '对话气泡', size: 'h',
          css: `.x .msg{position:absolute;padding:8px 12px;border-radius:14px;font-size:13px;line-height:1.35;background:var(--paper);color:var(--ink);opacity:0}
.x .a{left:5cqw;top:14px;border-bottom-left-radius:4px;animation:ambient-shadow-in 5s ease-in-out infinite}
.x .b{right:5cqw;top:54px;border-bottom-right-radius:4px;background:var(--fg);color:var(--bg);animation:ambient-shadow-in 5s ease-in-out 2.1s infinite}
@keyframes ambient-shadow-in{
0%{opacity:0;transform:translateY(10px) scale(.9);box-shadow:0 6px 8px -4px color-mix(in srgb,#000 30%,transparent)}
10%,42%{opacity:1;transform:none;box-shadow:0 18px 24px -8px color-mix(in srgb,#000 34%,transparent),0 42px 52px -20px color-mix(in srgb,#000 24%,transparent)}
50%,100%{opacity:0;transform:translateY(-6px) scale(.96);box-shadow:0 6px 8px -4px color-mix(in srgb,#000 30%,transparent)}
}`,
          html: '<div class="msg a">这张卡片有点平。</div><div class="msg b">加一层环境阴影。</div>',
        }, {
          /* 宽而淡的最外层就是「环境光被挡住」的那一圈 */
          label: '悬浮工具条', size: 'w',
          css: `${SVG_CSS}
.x .tool{position:absolute;left:50%;top:56px;translate:-50% -50%;display:flex;align-items:center;gap:2px;padding:6px;border-radius:15px;background:var(--paper);color:var(--ink);animation:ambient-shadow-hover 3.4s ease-in-out infinite}
.x .tool span,.x .tool i{display:grid;place-items:center;width:38px;height:38px;border-radius:10px;font-size:15px;font-weight:800;font-style:normal}
.x .tool svg{width:18px;height:18px}
.x .tool .on{background:color-mix(in srgb,var(--ink) 10%,transparent);color:var(--acc)}
.x .tool .sep{width:1px;height:22px;margin:0 5px;border-radius:0;background:color-mix(in srgb,var(--ink) 14%,transparent)}
.x .code{position:absolute;right:5cqw;bottom:9px;font:12px/1.3 ui-monospace,Menlo,Consolas,monospace;color:var(--fg);opacity:.72}
@keyframes ambient-shadow-hover{
0%,100%{transform:translateY(3px);box-shadow:${shade([[2, 4, 14], [16, 24, 24, -8], [40, 64, 26, -18]])}}
50%{transform:translateY(-5px);box-shadow:${shade([[2, 4, 10], [22, 30, 20, -8], [56, 84, 30, -18]])}}
}`,
          html: '<div class="tool"><i>B</i><i><em style="font-style:italic">I</em></i>' + icon('link') + '<span class="on">' + icon('pen') + '</span><span class="sep"></span>' + icon('more') + '</div>' +
            '<div class="code">0 40px 64px −18px</div>',
        },
      ],
    },
    /* ================= 背景模糊 ================= */
    {
      id: 'background-blur', zh: '背景模糊', en: 'Background Blur', desc: '模糊的背景',
      demos: [
        {
          /* 弹窗自己不动,动的是它身后那层:模糊半径从 0 拉到 7px */
          label: '弹窗', size: 'w',
          css: `.x .page{position:absolute;inset:0 0 30px}
.x .row{display:flex;align-items:center;gap:10px;height:32px;padding:0 16px;font-size:13px;color:var(--fg)}
.x .row p{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.x .row b{font-weight:800}
.x .av{flex:none;width:20px;height:20px;border-radius:50%;background:var(--b2)}
.x .row:nth-of-type(3n) .av{background:var(--acc)}
.x .row:nth-of-type(3n+1) .av{background:color-mix(in srgb,var(--fg) 50%,var(--bg))}
.x .veil{position:absolute;inset:0;opacity:0;background:color-mix(in srgb,var(--paper) 24%,transparent);-webkit-backdrop-filter:blur(0px);backdrop-filter:blur(0px);animation:background-blur-veil 4.8s ease-in-out infinite}
.x .dlg{position:absolute;left:50%;top:53px;translate:-50% -50%;width:56cqw;min-width:216px;padding:13px 16px 12px;border-radius:16px;background:var(--paper);color:var(--ink);opacity:0;box-shadow:${shade([[30, 50, 45, -12]])};animation:background-blur-pop 4.8s ease-in-out infinite}
.x .dlg b{display:block;font-size:14px;line-height:20px}
.x .dlg>span{display:block;margin:2px 0 10px;font-size:12px;opacity:.66}
.x .acts{display:flex;gap:8px}
.x .acts button{flex:1;height:30px;border:0;border-radius:9px;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;background:color-mix(in srgb,var(--ink) 9%,transparent);color:var(--ink)}
.x .acts .danger{background:var(--acc);color:var(--on-acc,var(--paper))}
@keyframes background-blur-veil{0%,10%{opacity:0;-webkit-backdrop-filter:blur(0px);backdrop-filter:blur(0px)}26%,78%{opacity:1;-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px)}94%,100%{opacity:0;-webkit-backdrop-filter:blur(0px);backdrop-filter:blur(0px)}}
@keyframes background-blur-pop{0%,12%{opacity:0;transform:translateY(12px) scale(.92)}30%,78%{opacity:1;transform:none}94%,100%{opacity:0;transform:translateY(8px) scale(.96)}}`,
          html: '<div class="page">' + [['小满', '配色很舒服,卡片再轻一点?'], ['阿澈', '字号可以再大一号。'], ['林一', '已按建议更新了。']].map((r) => '<div class="row"><span class="av"></span><p><b>' + r[0] + '</b> ' + r[1] + '</p></div>').join('') + '</div>' +
            '<div class="veil"></div><div class="dlg"><b>删除这条评论?</b><span>删除后无法恢复</span><div class="acts"><button type="button">取消</button><button class="danger" type="button">删除</button></div></div>',
          js(root, api) { tones(api); },
        }, {
          /* 顶栏不动,列表从它下面穿过去:进到栏下的那一段就被磨砂 */
          label: '磨砂顶栏', size: 'h',
          css: `.x .list{position:absolute;inset:0 0 30px;overflow:hidden}
.x .roll{animation:background-blur-scroll 12s linear infinite}
.x .mail{display:flex;align-items:center;gap:8px;height:31px;padding:0 12px;font-size:12px;color:var(--fg);white-space:nowrap}
.x .mail b{flex:none;font-weight:800}
.x .mail span{opacity:.72;overflow:hidden;text-overflow:ellipsis}
.x .mail i{flex:none;width:18px;height:18px;border-radius:50%;background:var(--b2)}
.x .mail:nth-of-type(3n+2) i{background:var(--acc)}
.x .mail:nth-of-type(3n) i{background:color-mix(in srgb,var(--fg) 55%,var(--bg))}
.x .top{position:absolute;left:0;right:0;top:0;height:38px;display:flex;align-items:center;gap:7px;padding:0 13px;color:var(--ink);background:color-mix(in srgb,var(--paper) 46%,transparent);border-bottom:1px solid color-mix(in srgb,var(--ink) 16%,transparent);-webkit-backdrop-filter:blur(10px) saturate(1.9);backdrop-filter:blur(10px) saturate(1.9)}
.x .top b{margin-right:auto;font-size:14px;font-weight:900}
${SVG_CSS}
.x .top svg{width:17px;height:17px}
@keyframes background-blur-scroll{to{transform:translateY(-186px)}}`,
          html: '<div class="list"><div class="roll">' + Array(2).fill([['设计周报', '本周精选:留白的分寸'], ['小满', '新版首页已经上传'], ['Figma', '林小满 邀请你编辑文件'], ['GitHub', '你的分支已合并'], ['Dribbble', '你关注的设计师有新作品']].map((m) => '<div class="mail"><i></i><b>' + m[0] + '</b><span>' + m[1] + '</span></div>').join('')).join('') + '</div></div>' +
            '<div class="top"><b>收件箱</b>' + icon('search') + '</div>',
        }, {
          /* 输入密码时,除密码框以外的界面整体变糊(这里是 filter: blur,不是磨砂玻璃) */
          label: '密码框', size: 'h',
          css: `${SVG_CSS}
.x .app{position:absolute;inset:0 0 30px;transform-origin:50% 36%;animation:background-blur-priv 5.2s ease-in-out infinite}
.x .logo{margin:9px 0 7px;text-align:center;font-size:14px;line-height:18px;font-weight:900;letter-spacing:.06em;color:var(--fg)}
.x .fld{height:30px;margin:0 6cqw 8px;display:flex;align-items:center;padding:0 12px;border-radius:9px;font-size:13px;color:var(--fg);background:color-mix(in srgb,var(--paper) 62%,transparent)}
.x .slot{border:1.5px solid var(--acc);background:color-mix(in srgb,var(--paper) 78%,transparent)}
.x .pw{position:absolute;left:6cqw;right:6cqw;top:70px;height:30px;display:flex;align-items:center;padding:0 12px;font-size:15px;line-height:1;font-weight:800;letter-spacing:.16em;color:var(--fg);font-variant-numeric:tabular-nums}
.x .dots{display:block;width:0;overflow:hidden;white-space:nowrap;animation:background-blur-dots 5.2s steps(6,end) infinite}
.x .tip{position:absolute;right:5cqw;bottom:9px;display:flex;align-items:center;gap:5px;font-size:12px;font-weight:700;color:var(--fg)}
.x .tip svg{width:15px;height:15px}
@keyframes background-blur-priv{0%,12%,94%,100%{filter:blur(0);transform:scale(1)}24%,84%{filter:blur(4px);transform:scale(1.04)}}
@keyframes background-blur-dots{0%,20%{width:0}46%,84%{width:5.6em}94%,100%{width:0}}`,
          html: '<div class="app"><div class="logo">VIBE</div><div class="fld">hi@studio.design</div><div class="fld slot"></div></div>' +
            '<div class="pw"><span class="dots">••••••</span></div><div class="tip">' + icon('eyeoff') + '防偷窥</div>',
          js(root, api) { tones(api); },
        },
      ],
    },

    /* ================= 聚光灯效果 ================= */
    {
      id: 'spotlight', zh: '聚光灯效果', en: 'Spotlight', desc: '光柱照明',
      demos: [
        {
          /* 同一排快捷键铺两遍:暗的一遍打底,亮的一遍用径向遮罩只露出指针周围 */
          label: '跟随指针', size: 'w', how: 'move',
          css: `.x{--lt:var(--paper);--dk:var(--ink)}
.x .wall{position:absolute;inset:0 0 30px;overflow:hidden;background:var(--dk)}
.x .lamp{position:absolute;left:var(--mx,50%);top:var(--my,50%);width:190px;height:190px;margin:-95px 0 0 -95px;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--lt) 18%,transparent),transparent)}
.x .keys{position:absolute;inset:4px 8px;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:1fr 1fr;gap:2px 10px}
.x .keys div{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:0}
.x .keys kbd{padding:3px 7px;border:1px solid color-mix(in srgb,var(--lt) 34%,transparent);border-radius:6px;font:12px/1.15 ui-monospace,Menlo,Consolas,monospace;white-space:nowrap;color:color-mix(in srgb,var(--lt) 62%,transparent)}
.x .keys span{font-size:12px;white-space:nowrap;color:color-mix(in srgb,var(--lt) 40%,transparent)}
.x .lit{-webkit-mask-image:radial-gradient(circle 66px at var(--mx,50%) var(--my,50%),#000 0,#000 42%,transparent 100%);mask-image:radial-gradient(circle 66px at var(--mx,50%) var(--my,50%),#000 0,#000 42%,transparent 100%)}
.x .lit kbd{border-color:var(--acc);color:var(--lt);box-shadow:0 0 10px color-mix(in srgb,var(--acc) 55%,transparent)}
.x .lit span{font-weight:800;color:var(--lt)}`,
          html: () => {
            const rows = [['Ctrl K', '搜索'], ['Ctrl Z', '撤销'], ['Ctrl S', '保存'], ['Ctrl D', '复制'], ['Ctrl B', '加粗'], ['Ctrl G', '跳转'], ['Ctrl /', '注释'], ['Ctrl ↵', '运行']];
            const cells = (cls) => '<div class="keys ' + cls + '">' + rows.map((r) => '<div><kbd>' + r[0] + '</kbd><span>' + r[1] + '</span></div>').join('') + '</div>';
            return '<div class="wall"><span class="lamp"></span>' + cells('dim') + cells('lit') + '</div>';
          },
          js(root, api) {
            tones(api);
            follow(api, (t, w, h) => [w / 2 + Math.sin(t * 1.3) * w * 0.3, h * 0.4 + Math.sin(t * 2.1) * h * 0.17]);
          },
        }, {
          /* 一束锥形光从顶上的灯摆下来,地上的光斑和产品的亮度跟着它走 */
          label: '舞台顶光', size: 'h',
          css: `.x{--lt:var(--paper);--dk:var(--ink)}
.x .stage{position:absolute;inset:5px 5px 32px;border-radius:14px;overflow:hidden;background:var(--dk)}
.x .cone{position:absolute;left:0;right:0;top:15px;bottom:0;transform-origin:50% 0;background:linear-gradient(to bottom,color-mix(in srgb,var(--lt) 34%,transparent),color-mix(in srgb,var(--lt) 13%,transparent) 88%,transparent);clip-path:polygon(45.5% 0,54.5% 0,114% 100%,-14% 100%);-webkit-mask-image:linear-gradient(90deg,transparent,#000 30%,#000 70%,transparent);mask-image:linear-gradient(90deg,transparent,#000 30%,#000 70%,transparent);animation:spotlight-sway 5.4s ease-in-out infinite alternate}
.x .pool{position:absolute;left:50%;bottom:5px;width:124px;height:22px;margin-left:-62px;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--lt) 48%,transparent),transparent);animation:spotlight-pool 5.4s ease-in-out infinite alternate}
.x .fixture{position:absolute;left:50%;top:0;width:32px;height:15px;margin-left:-16px;border-radius:0 0 10px 10px;background:color-mix(in srgb,var(--lt) 30%,var(--dk));box-shadow:0 0 16px color-mix(in srgb,var(--lt) 45%,transparent)}
.x .phones{position:absolute;left:50%;bottom:16px;width:70px;height:62px;margin-left:-35px;animation:spotlight-shine 5.4s ease-in-out infinite alternate}
.x .band{position:absolute;left:3px;top:0;width:64px;height:52px;border:6px solid var(--lt);border-bottom:0;border-radius:34px 34px 0 0}
.x .cup{position:absolute;bottom:0;width:18px;height:28px;border-radius:7px;background:var(--acc);box-shadow:inset 0 2px 0 color-mix(in srgb,#fff 40%,transparent)}
.x .l{left:0}.x .r{right:0}
@keyframes spotlight-sway{from{transform:rotate(-10deg)}to{transform:rotate(10deg)}}
@keyframes spotlight-pool{from{transform:translateX(-15px)}to{transform:translateX(15px)}}
@keyframes spotlight-shine{from{filter:brightness(.7)}to{filter:brightness(1.25)}}`,
          html: '<div class="stage"><span class="cone"></span><span class="pool"></span><span class="fixture"></span><div class="phones"><i class="band"></i><i class="cup l"></i><i class="cup r"></i></div></div>',
          js(root, api) { tones(api); },
        }, {
          /* 新手引导:压暗整块界面,只给当前这一步的按钮留一个圆孔;每一步之间光斑滑过去 */
          label: '新手引导', size: 'h',
          css: `.x{--lt:var(--paper);--dk:var(--ink)}
.x .tour{position:absolute;inset:12px 6px 36px}
.x .ui{position:absolute;inset:0;border-radius:12px;overflow:hidden;background:var(--paper);color:var(--ink)}
.x .bar{display:flex;align-items:center;gap:6px;height:38px;padding:0 8px;border-bottom:1px solid color-mix(in srgb,var(--ink) 10%,transparent);font-size:12px}
.x .bar i{width:10px;height:10px;border-radius:3px;background:var(--acc)}
.x .bar b{margin-right:auto;font-weight:800;white-space:nowrap}
.x .bar button{height:26px;padding:0 10px;border:0;border-radius:7px;font-family:inherit;font-size:12px;font-weight:800;white-space:nowrap;cursor:pointer;color:var(--ink);background:color-mix(in srgb,var(--ink) 9%,transparent)}
.x .bar .t2{background:var(--acc);color:var(--on-acc,var(--paper))}
.x .body{display:grid;gap:8px;padding:13px 12px}
.x .body i{display:block;height:8px;border-radius:4px;background:color-mix(in srgb,var(--ink) 12%,transparent)}
.x .veil{position:absolute;inset:0;border-radius:12px;background:color-mix(in srgb,var(--dk,var(--ink)) 70%,transparent);-webkit-mask-image:radial-gradient(circle var(--r,22px) at var(--hx,50%) var(--hy,19px),transparent 0 97%,#000 100%);mask-image:radial-gradient(circle var(--r,22px) at var(--hx,50%) var(--hy,19px),transparent 0 97%,#000 100%)}
.x .ring{position:absolute;left:var(--hx,50%);top:var(--hy,19px);width:calc(var(--r,22px) * 2);height:calc(var(--r,22px) * 2);margin:calc(var(--r,22px) * -1) 0 0 calc(var(--r,22px) * -1);border-radius:50%;box-shadow:0 0 0 2px var(--acc),0 0 18px color-mix(in srgb,var(--acc) 70%,transparent);animation:spotlight-ring 1.5s ease-out infinite}
.x .tip{position:absolute;left:var(--tx,50%);top:calc(var(--hy,19px) + var(--r,22px) + 9px);translate:-50% 0;display:flex;align-items:center;gap:6px;padding:5px 7px;border-radius:8px;white-space:nowrap;font-size:12px;font-weight:700;color:var(--lt);background:var(--dk,var(--ink))}
.x .tip b{display:grid;place-items:center;width:15px;height:15px;flex:none;border-radius:50%;font-size:12px;line-height:1;color:var(--dk);background:var(--acc)}
@keyframes spotlight-ring{0%{scale:1}45%{scale:1.16}100%{scale:1}}`,
          html: '<div class="tour"><div class="ui"><div class="bar"><i></i><b>营销页 v2</b><button class="t1" type="button">新建</button><button class="t2" type="button">导出</button></div>' +
            '<div class="body"><i></i><i style="width:72%"></i><i style="width:44%"></i></div></div><div class="veil"></div><div class="ring"></div>' +
            '<div class="tip"><b data-t="n">1</b><span data-t="t"></span></div></div>',
          js(root, api) {
            tones(api);
            const tour = api.q('.tour'), btn = api.qa('.bar button'), tip = api.q('.tip'), num = api.q('[data-t="n"]'), txt = api.q('[data-t="t"]');
            const tips = ['点「新建」开始', '再点「导出」'];
            const smooth = (k) => k * k * (3 - 2 * k);
            let cur = -1;
            api.tick((t) => {
              const u = (t % 5.6) / 5.6, i = u < 0.5 ? 0 : 1, k = smooth(Math.min(1, (u % 0.5) / 0.24));
              const tr = tour.getBoundingClientRect(), r = btn[i].getBoundingClientRect(), q = btn[1 - i].getBoundingClientRect();
              const cx = (b) => b.left - tr.left + b.width / 2, cy = (b) => b.top - tr.top + b.height / 2;
              const rad = (b) => Math.max(b.width, b.height) / 2 + 9;
              const hx = cx(q) + (cx(r) - cx(q)) * k, hy = cy(q) + (cy(r) - cy(q)) * k, hr = rad(q) + (rad(r) - rad(q)) * k;
              const s = tour.style;
              s.setProperty('--hx', hx.toFixed(1) + 'px');
              s.setProperty('--hy', hy.toFixed(1) + 'px');
              s.setProperty('--r', hr.toFixed(1) + 'px');
              const half = tip.offsetWidth / 2 + 4;
              s.setProperty('--tx', Math.max(half, Math.min(tr.width - half, hx)).toFixed(1) + 'px');
              if (i !== cur) { cur = i; num.textContent = String(i + 1); txt.textContent = tips[i]; }
            });
          },
        },
      ],
    },

    /* ================= 渐变边框 ================= */
    {
      id: 'gradient-border', zh: '渐变边框', en: 'Gradient Border', desc: '渐变边缘',
      demos: [
        {
          /* 一块比卡片大得多的锥形渐变在卡片背后旋转,卡片中间再盖一层纸色,露出来的 3px 就是流动的边框 */
          label: '会员卡', size: 't',
          css: `.x .card{position:absolute;left:9cqw;right:9cqw;top:8px;bottom:34px;border-radius:18px;overflow:hidden;isolation:isolate}
.x .card::before{content:"";position:absolute;inset:-160%;background:conic-gradient(from 0deg,var(--acc),var(--b2),color-mix(in oklch,var(--acc) 45%,var(--b2)),var(--acc));animation:gradient-border-spin 5s linear infinite}
.x .body{position:absolute;inset:4px;display:flex;flex-direction:column;padding:16px 18px;border-radius:15px;background:var(--paper);color:var(--ink)}
.x .tag{align-self:flex-start;padding:3px 9px;border-radius:99px;font-size:12px;line-height:1.3;font-weight:900;letter-spacing:.08em;background:var(--acc);color:var(--on-acc,var(--paper))}
.x h4{margin-top:12px;font-size:clamp(18px,5.4cqw,24px);line-height:1.15;font-weight:900}
.x ul{display:grid;gap:9px;margin:14px 0 auto}
.x li{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700}
${SVG_CSS}
.x li svg{width:15px;height:15px;color:var(--acc)}
.x .cta{height:44px;border:0;border-radius:12px;background:var(--ink);color:var(--paper);font-family:inherit;font-size:14px;font-weight:800;cursor:pointer}
@keyframes gradient-border-spin{to{transform:rotate(1turn)}}`,
          html: () => '<div class="card"><div class="body"><span class="tag">PRO</span><h4>专业版</h4><ul>' +
            ['无限项目', '团队协作', '优先支持'].map((t) => '<li>' + icon('check') + t + '</li>').join('') + '</ul><button class="cta" type="button">立即升级</button></div></div>',
          js(root, api) { tones(api); },
        }, {
          label: '头像', size: 'h',
          css: `.x .wrap{position:absolute;left:5cqw;right:5cqw;top:50px;translate:0 -50%;display:flex;align-items:center;gap:12px}
.x .ring{position:relative;flex:none;width:31cqw;height:31cqw;border-radius:50%;overflow:hidden;isolation:isolate}
.x .ring::before{content:"";position:absolute;inset:-70%;background:conic-gradient(from 0deg,var(--acc),var(--b2),var(--acc));animation:gradient-border-orbit 3.4s linear infinite}
.x .ring img{position:absolute;left:4px;top:4px;width:calc(100% - 8px);height:calc(100% - 8px);border-radius:50%;object-fit:cover}
.x .meta{min-width:0;font-size:13px;line-height:1.35;font-weight:800;white-space:nowrap}
.x .meta span{display:block;font-size:12px;font-weight:400;opacity:.68}
@keyframes gradient-border-orbit{to{transform:rotate(1turn)}}`,
          html: () => '<div class="wrap"><div class="ring"><img src="' + VC.img('town') + '" alt=""></div><div class="meta">林小满<span>有新作品</span></div></div>',
        }, {
          /* 一段亮色的「彗尾」沿着边框跑一圈 */
          label: '流光按钮', size: 'h',
          css: `.x{--lt:var(--paper)}
.x .beam{position:absolute;left:50%;top:50px;translate:-50% -50%;overflow:hidden;padding:0;border:0;border-radius:999px;background:color-mix(in srgb,var(--lt) 14%,transparent);cursor:pointer;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--lt) 38%,transparent),${shade([[10, 24, 24, -10]])}}
.x .beam::before{content:"";position:absolute;inset:-160%;background:conic-gradient(from 0deg,transparent 0turn,transparent .6turn,color-mix(in srgb,var(--b2) 90%,transparent) .84turn,var(--acc) .97turn,transparent 1turn);animation:gradient-border-comet 2.8s linear infinite}
.x .beam::after{content:"";position:absolute;inset:2px;border-radius:999px;background:var(--paper)}
.x .beam span{position:relative;z-index:1;display:block;padding:13px 26px;font-size:14px;font-weight:800;white-space:nowrap;color:var(--ink)}
@keyframes gradient-border-comet{to{transform:rotate(1turn)}}`,
          html: '<button class="beam" type="button"><span>发布作品</span></button>',
          js(root, api) { tones(api); },
        },
      ],
    },

    /* ================= 高光 ================= */
    {
      id: 'highlight', zh: '高光', en: 'Specular Highlight', desc: '表面反射',
      demos: [
        {
          /* 玻璃质感 = 上亮下暗的两道内阴影;最亮的那一点反光沿着顶边来回移动 */
          label: '玻璃按钮', size: 'h',
          css: `.x .g{position:absolute;left:50%;top:50px;translate:-50% -50%;display:flex;align-items:center;gap:8px;height:46px;padding:0 22px;border:0;border-radius:999px;overflow:hidden;cursor:pointer;font-family:inherit;font-size:14px;font-weight:800;white-space:nowrap;color:var(--fg);background:linear-gradient(180deg,color-mix(in srgb,var(--fg) 16%,var(--bg)),color-mix(in srgb,var(--fg) 5%,var(--bg)));box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 75%,transparent),inset 0 2px 5px color-mix(in srgb,#fff 30%,transparent),inset 0 -3px 5px color-mix(in srgb,var(--dk,var(--ink)) 14%,transparent),${shade([[6, 12, 18]])}}
.x .g::before{content:"";position:absolute;left:5px;right:5px;top:2px;height:46%;border-radius:999px;background:linear-gradient(180deg,color-mix(in srgb,#fff 58%,transparent),color-mix(in srgb,#fff 0%,transparent))}
.x .g::after{content:"";position:absolute;top:4px;left:0;width:44%;height:56%;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,#fff 90%,transparent),transparent);filter:blur(1px);animation:highlight-dot 3.6s ease-in-out infinite}
${SVG_CSS}
.x .g svg{position:relative;width:17px;height:17px}
.x .g span{position:relative}
@keyframes highlight-dot{0%,100%{transform:translateX(-8%) skewX(-14deg)}50%{transform:translateX(120%) skewX(-14deg)}}`,
          html: () => '<button class="g" type="button">' + icon('camera') + '<span>拍照</span></button>',
          js(root, api) { tones(api); },
        }, {
          /* 光斑 = 卡片上的一层径向渐变,中心跟着指针;边框被照亮的那一段用遮罩只留 1.5px */
          label: '指针光斑', size: 'h', how: 'move',
          css: `.x .c{position:absolute;left:5cqw;right:5cqw;top:10px;height:82px;padding:13px 14px;overflow:hidden;border-radius:14px;background:var(--paper);color:var(--ink);isolation:isolate}
.x .c::before{content:"";position:absolute;inset:0;border-radius:14px;padding:1.5px;background:radial-gradient(150px circle at var(--mx,50%) var(--my,40%),var(--acc),color-mix(in srgb,var(--acc) 35%,transparent) 55%,transparent 100%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;opacity:0;transition:opacity .35s ease}
.x .sheen{position:absolute;inset:0;background:radial-gradient(120px circle at var(--mx,50%) var(--my,40%),color-mix(in srgb,var(--acc) 34%,transparent),color-mix(in srgb,var(--acc) 10%,transparent) 55%,transparent 75%);opacity:0;transition:opacity .35s ease}
.x.hot .c::before,.x.hot .sheen{opacity:1}
.x .c b{position:relative;display:block;font-size:14px;line-height:1.3}
.x .c p{position:relative;margin-top:2px;font-size:12px;line-height:1.3;opacity:.66}`,
          html: '<div class="c"><span class="sheen"></span><b>月光奏鸣曲</b><p>钢琴　第一乐章</p></div>',
          js(root, api) {
            tones(api);
            const card = api.q('.c');
            api.tick(() => {
              const p = api.pointer, sr = api.root.getBoundingClientRect(), r = card.getBoundingClientRect();
              const x = r.left - sr.left, y = r.top - sr.top;
              const inside = p.in && p.x >= x && p.x <= x + r.width && p.y >= y && p.y <= y + r.height;
              root.classList.toggle('hot', inside);
              root.style.setProperty('--mx', (inside ? p.x - x : r.width / 2).toFixed(1) + 'px');
              root.style.setProperty('--my', (inside ? p.y - y : r.height * 0.4).toFixed(1) + 'px');
            });
          },
        }, {
          label: '扫光卡片', size: 'w',
          css: `.x{--lt:var(--paper);--dk:var(--ink)}
.x .card{position:absolute;left:6cqw;right:6cqw;top:16px;height:76px;padding:0 20px;display:flex;align-items:center;gap:14px;overflow:hidden;border-radius:14px;color:var(--lt);background:linear-gradient(135deg,color-mix(in srgb,var(--lt) 16%,var(--dk)),var(--dk) 52%,color-mix(in srgb,var(--lt) 7%,var(--dk)))}
.x .chip{flex:none;width:30px;height:22px;border:1.5px solid color-mix(in srgb,var(--lt) 55%,transparent);border-radius:6px;background:repeating-linear-gradient(90deg,transparent 0 8px,color-mix(in srgb,var(--lt) 30%,transparent) 8px 9.5px)}
.x .card b{font-size:15px;letter-spacing:.06em}
.x .card span{margin-left:auto;font-size:12px;opacity:.7}
.x .sheen{position:absolute;top:-40%;bottom:-40%;left:0;width:30%;background:linear-gradient(105deg,transparent,color-mix(in srgb,#fff 44%,transparent) 50%,transparent);transform:translateX(-170%) skewX(-16deg);animation:highlight-sweep 3.4s cubic-bezier(.45,0,.35,1) infinite}
@keyframes highlight-sweep{0%{transform:translateX(-170%) skewX(-16deg)}42%,100%{transform:translateX(500%) skewX(-16deg)}}`,
          html: '<div class="card"><span class="sheen"></span><span class="chip"></span><b>VIBE CARD</b><span>林小满</span></div>',
          js(root, api) { tones(api); },
        },
      ],
    },

    /* ================= 色差 ================= */
    {
      id: 'chromatic-aberration', zh: '色差', en: 'Chromatic Aberration', desc: '色彩分离',
      demos: [
        {
          /* 两层异色的 text-shadow 往相反方向错开,错开的距离缓慢地一呼一吸 */
          label: '标题', size: 'w',
          css: `.x{--lt:var(--paper);--dk:var(--ink);--glow:var(--acc)}
.x .wall{position:absolute;inset:0 0 30px;background:var(--dk)}
.x .word{position:absolute;left:50%;top:49px;translate:-50% -50%;padding-left:.08em;font-size:clamp(40px,13cqw,62px);font-weight:900;line-height:1;letter-spacing:.08em;white-space:nowrap;color:var(--lt);animation:chromatic-aberration-shift 3s ease-in-out infinite}
.x .code{position:absolute;right:5cqw;bottom:9px;font:12px/1.3 ui-monospace,Menlo,Consolas,monospace;color:var(--fg);opacity:.72}
@keyframes chromatic-aberration-shift{0%,100%{text-shadow:-2px -1px 0 var(--glow),2px 1px 0 var(--b2)}50%{text-shadow:-10px 4px 0 var(--glow),10px -4px 0 var(--b2)}}`,
          html: '<div class="wall"></div><div class="word">RGB</div><div class="code">text-shadow ±10px</div>',
          js(root, api) { tones(api); },
        }, {
          /* 照片拆成红 / 绿 / 蓝三个通道,各错开一点再用 screen 叠回来:重合处还原成原色,边缘露出彩边 */
          label: '照片', size: 'h',
          css: `.x{--lt:var(--paper);--dk:var(--ink);--glow:var(--acc)}
.x .box{position:absolute;left:5cqw;right:5cqw;top:12px;height:84px;border-radius:12px;overflow:hidden;background:var(--dk);isolation:isolate}
.x .box i{position:absolute;inset:0;background:url("${VC.img('lake')}") center/cover;mix-blend-mode:screen}
.x .r{filter:url(#ca-r);animation:chromatic-aberration-red 2.8s ease-in-out infinite}
.x .g{filter:url(#ca-g)}
.x .b{filter:url(#ca-b);animation:chromatic-aberration-blue 2.8s ease-in-out infinite}
@keyframes chromatic-aberration-red{0%,100%{translate:2px 0}50%{translate:-8px 2px}}
@keyframes chromatic-aberration-blue{0%,100%{translate:-2px 0}50%{translate:8px -2px}}`,
          html: '<div class="box"><i class="r"></i><i class="g"></i><i class="b"></i></div>' +
            '<svg width="0" height="0" aria-hidden="true"><filter id="ca-r" color-interpolation-filters="sRGB"><feColorMatrix values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"/></filter><filter id="ca-g" color-interpolation-filters="sRGB"><feColorMatrix values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0"/></filter><filter id="ca-b" color-interpolation-filters="sRGB"><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0"/></filter></svg>',
          js(root, api) { tones(api); },
        }, {
          label: '按钮', size: 'h', how: 'hover',
          css: `.x{--lt:var(--paper);--dk:var(--ink);--glow:var(--acc)}
.x .pad{position:absolute;inset:5px 5px 32px;border-radius:14px;background:var(--dk)}
.x .btn{position:absolute;left:50%;top:58px;translate:-50% -50%;isolation:isolate;height:44px;padding:0 26px;border:1px solid color-mix(in srgb,var(--lt) 42%,transparent);border-radius:999px;background:transparent;color:var(--lt);font-family:inherit;font-size:14px;font-weight:800;white-space:nowrap;cursor:pointer}
.x .btn::before,.x .btn::after{content:attr(data-t);position:absolute;inset:0;z-index:0;display:grid;place-items:center;opacity:0;transition:opacity .2s ease}
.x .btn::before{color:var(--glow)}
.x .btn::after{color:var(--b2)}
.x .btn span{position:relative;z-index:1;transition:opacity .2s ease}
.x.hot .btn::before,.x.hot .btn::after{opacity:1;animation:chromatic-aberration-jitter .7s steps(4) infinite}
.x.hot .btn::after{animation-direction:reverse}
.x.hot .btn span{opacity:0}
@keyframes chromatic-aberration-jitter{0%{translate:-6px 1px}25%{translate:4px -1px}50%{translate:-5px 0}75%{translate:5px 1px}100%{translate:-6px 1px}}`,
          html: '<div class="pad"></div><button class="btn" type="button" data-t="开始渲染"><span>开始渲染</span></button>',
          js(root, api) {
            tones(api);
            const btn = api.q('.btn');
            api.tick(() => {
              const p = api.pointer, sr = api.root.getBoundingClientRect(), r = btn.getBoundingClientRect();
              const inside = p.in && p.x >= r.left - sr.left && p.x <= r.right - sr.left && p.y >= r.top - sr.top && p.y <= r.bottom - sr.top;
              root.classList.toggle('hot', inside);
            });
          },
        },
      ],
    },

    /* ================= 液态玻璃 ================= */
    {
      id: 'liquid-glass', zh: '液态玻璃', en: 'Liquid Glass', desc: '折射玻璃',
      demos: [
        {
          /* 玻璃后面是会动的彩色壁纸;玻璃里的 .lens 是同一张壁纸放大后的副本 */
          label: '搜索栏', size: 't',
          css: `.x{--lt:var(--paper)}
.x .wp{position:absolute;inset:0}
.x .wp i{position:absolute;border-radius:50%;filter:blur(16px);animation:liquid-glass-drift 5.2s linear infinite alternate}
.x .a{width:66cqw;height:66cqw;left:-16cqw;top:-12cqw;background:var(--b2)}
.x .b{width:60cqw;height:60cqw;right:-14cqw;bottom:-10cqw;background:var(--acc);animation-duration:6s;animation-direction:alternate-reverse}
.x .c{width:40cqw;height:40cqw;left:36cqw;top:26%;background:color-mix(in srgb,var(--fg) 55%,var(--bg));animation-duration:4.2s}
.x .lens{position:absolute;left:calc(var(--gx,0px) * -1);top:calc(var(--gy,0px) * -1);width:var(--tw,100%);height:var(--th,100%);transform-origin:var(--cx,50%) var(--cy,50%);transform:scale(1.45);filter:blur(12px) saturate(1.7);opacity:.94;pointer-events:none}
.x .sheet{position:absolute;left:10cqw;right:10cqw;top:46px;overflow:hidden;border-radius:24px;background:color-mix(in srgb,var(--paper) 16%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--lt) 60%,transparent),inset 0 1.5px 1px color-mix(in srgb,#fff 80%,transparent),inset 0 -1px 1px color-mix(in srgb,#fff 30%,transparent),${shade([[22, 36, 26, -8]])};-webkit-backdrop-filter:blur(3px) saturate(1.5);backdrop-filter:blur(3px) saturate(1.5)}
.x .glass{position:relative;display:grid;padding:8px}
.x .q,.x .it{display:flex;align-items:center;gap:9px;height:44px;padding:0 14px;border-radius:15px;font-size:13px;color:var(--ink);white-space:nowrap}
.x .q{font-size:14px;font-weight:700;background:color-mix(in srgb,var(--paper) 36%,transparent)}
${SVG_CSS}
.x .q svg,.x .it svg{width:16px;height:16px;opacity:.7}
@keyframes liquid-glass-drift{from{transform:translate(0,0) scale(1)}to{transform:translate(20cqw,14cqw) scale(1.28)}}`,
          html: () => {
            const wp = '<div class="wp"><i class="a"></i><i class="b"></i><i class="c"></i></div>';
            return wp + '<div class="sheet"><div class="lens">' + wp + '</div><div class="glass">' +
              '<div class="q">' + icon('search') + '描述你想要的界面…</div>' +
              '<div class="it">' + icon('clock') + '会发光的按钮</div>' +
              '<div class="it">' + icon('clock') + '液态玻璃导航栏</div></div></div>';
          },
          js(root, api) { tones(api); lens(api, '.sheet'); },
        }, {
          /* 圆形滑块里看到的是被放大的条纹;滑块跑得越快,被拉得越长 */
          label: '滑块', size: 'h',
          css: `.x{--lt:var(--paper)}
.x .flow{position:absolute;inset:-80%;background:repeating-linear-gradient(112deg,var(--b2) 0 9cqw,var(--acc) 9cqw 18cqw,var(--bg) 18cqw 27cqw);animation:liquid-glass-flow 6s linear infinite}
.x .track{position:absolute;left:7cqw;right:7cqw;top:50px;height:14px;translate:0 -50%;border-radius:99px;background:color-mix(in srgb,var(--paper) 24%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--lt) 42%,transparent),inset 0 1px 1px color-mix(in srgb,#fff 65%,transparent);-webkit-backdrop-filter:blur(6px) saturate(1.5);backdrop-filter:blur(6px) saturate(1.5)}
.x .fill{position:absolute;left:0;top:0;bottom:0;width:calc(var(--p,0.5) * 100%);border-radius:99px;background:color-mix(in srgb,var(--lt) 88%,transparent)}
.x .thumb{position:absolute;left:var(--tx,80px);top:50px;width:44px;height:44px;margin-left:-22px;translate:0 -50%;overflow:hidden;border-radius:50%;cursor:grab;transform:scale(var(--sx,1),var(--sy,1));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--lt) 75%,transparent),inset 0 2px 2px color-mix(in srgb,#fff 90%,transparent),inset 0 -4px 8px color-mix(in srgb,#fff 40%,transparent),${shade([[10, 16, 28]])}}
.x .thumb::after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(62% 46% at 33% 24%,color-mix(in srgb,#fff 94%,transparent),color-mix(in srgb,#fff 22%,transparent) 72%,transparent),linear-gradient(180deg,color-mix(in srgb,var(--lt) 14%,transparent),color-mix(in srgb,var(--dk,var(--ink)) 12%,transparent))}
.x .thumb .lens{position:absolute;left:calc(var(--gx,0px) * -1);top:calc(var(--gy,0px) * -1);width:var(--tw,100%);height:var(--th,100%);transform-origin:var(--cx,0px) var(--cy,0px);transform:scale(1.7);filter:blur(5px) saturate(1.8);opacity:.9}
@keyframes liquid-glass-flow{to{transform:translate(25cqw,10.1cqw)}}`,
          html: '<div class="flow"></div><div class="track"><i class="fill"></i></div><div class="thumb"><div class="lens"><div class="flow"></div></div></div>',
          js(root, api) {
            tones(api);
            lens(api, '.thumb');
            const track = api.q('.track');
            let prev = 0.5;
            api.tick((t) => {
              const p = 0.5 - 0.5 * Math.cos(t * 6.2832 / 4.4), sr = api.root.getBoundingClientRect(), tr = track.getBoundingClientRect();
              const x0 = tr.left - sr.left + 22, x1 = tr.right - sr.left - 22, v = Math.min(0.3, Math.abs(p - prev) * 14);
              prev = p;
              const s = root.style;
              s.setProperty('--tx', (x0 + (x1 - x0) * p).toFixed(1) + 'px');
              s.setProperty('--p', p.toFixed(3));
              s.setProperty('--sx', (1 + v).toFixed(3));
              s.setProperty('--sy', (1 - v * 0.6).toFixed(3));
            });
          },
        }, {
          label: '图标', size: 'h', how: 'click',
          css: `.x{--lt:var(--paper)}
.x .wp{position:absolute;inset:0}
.x .wp i{position:absolute;border-radius:50%;filter:blur(16px);animation:liquid-glass-drift 4.6s linear infinite alternate}
.x .a{width:66cqw;height:66cqw;left:-14cqw;top:-18cqw;background:var(--b2)}
.x .b{width:64cqw;height:64cqw;right:-16cqw;bottom:-16cqw;background:var(--acc);animation-duration:5.8s;animation-direction:alternate-reverse}
.x .c{width:36cqw;height:36cqw;left:40cqw;top:8%;background:color-mix(in srgb,var(--fg) 55%,var(--bg));animation-duration:3.8s}
.x .ic{position:absolute;left:50%;top:60px;translate:-50% -50%;display:grid;place-items:center;width:58px;height:58px;padding:0;overflow:hidden;border:0;border-radius:50%;cursor:pointer;color:var(--ink);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--lt) 70%,transparent),inset 0 2px 2px color-mix(in srgb,#fff 90%,transparent),inset 0 -5px 10px color-mix(in srgb,#fff 40%,transparent),${shade([[12, 20, 28]])};-webkit-backdrop-filter:blur(4px) saturate(1.6);backdrop-filter:blur(4px) saturate(1.6)}
.x .ic .lens{position:absolute;left:calc(var(--gx,0px) * -1);top:calc(var(--gy,0px) * -1);width:var(--tw,100%);height:var(--th,100%);transform-origin:var(--cx,0px) var(--cy,0px);transform:scale(1.6);filter:blur(7px) saturate(1.8);opacity:.9}
.x .ic::after{content:"";position:absolute;top:-30%;bottom:-30%;left:0;width:46%;border-radius:50%;background:linear-gradient(105deg,transparent,color-mix(in srgb,#fff 55%,transparent) 50%,transparent);transform:translateX(-140%) skewX(-18deg);animation:liquid-glass-sheen 3.2s ease-in-out infinite}
.x .ic svg{position:relative;width:22px;height:22px}
.x.go .ic{animation:liquid-glass-squish .6s cubic-bezier(.3,1.4,.5,1)}
@keyframes liquid-glass-sheen{0%{transform:translateX(-140%) skewX(-18deg)}36%,100%{transform:translateX(340%) skewX(-18deg)}}
@keyframes liquid-glass-squish{0%,100%{scale:1 1}30%{scale:.84 1.14}62%{scale:1.1 .9}}`,
          html: () => {
            const wp = '<div class="wp"><i class="a"></i><i class="b"></i><i class="c"></i></div>';
            return wp + '<button class="ic" type="button" aria-label="随机播放"><span class="lens">' + wp + '</span>' + icon('shuffle') + '</button>';
          },
          js(root, api) {
            tones(api);
            lens(api, '.ic');
            api.tap(() => {
              if (root.classList.contains('go')) return;
              root.classList.add('go');
              api.after(620, () => root.classList.remove('go'));
            });
          },
        },
      ],
    },
  ]);
})();

/*! 字体排版分类的示例:动态字体、文字乱码、渐变文字、文字显现、文字跑马灯、数字递增、可变字体、文字描边、故障效果。
 *  打字机效果 typewriter 在 _reference.js 里,这里不再写。约定见 DEMO_CONTRACT.md。 */
(function () {
  const VC = (window.VC = window.VC || {});

  /* ---------- 小工具 ---------- */

  /* 把单词拆成带序号的 <i>,逐字动画用 */
  const letters = (word) => '<div class="t">' + Array.from(word).map((ch, i) => '<i style="--i:' + i + '">' + ch + '</i>').join('') + '</div>';

  /* 墨色与纸色里较暗的一个写成 --deep、较亮的一个写成 --lite:要像「屏幕」的面板用它,任何配色下都是深底亮字 */
  function deepLite(api, root) {
    let key = '';
    const lum = (h) => {
      let n = String(h).trim().replace('#', '');
      if (n.length === 3) n = n[0] + n[0] + n[1] + n[1] + n[2] + n[2];
      const v = parseInt(n, 16);
      return isNaN(v) ? 0 : ((v >> 16) & 255) * .299 + ((v >> 8) & 255) * .587 + (v & 255) * .114;
    };
    api.tick(() => {
      const a = api.var('--ink'), b = api.var('--paper'), k = a + '|' + b;
      if (k === key) return;
      key = k;
      const dark = lum(a) <= lum(b) ? 'var(--ink)' : 'var(--paper)';
      root.style.setProperty('--deep', dark);
      root.style.setProperty('--lite', dark === 'var(--ink)' ? 'var(--paper)' : 'var(--ink)');
    });
  }

  /* 让 --name 在 lo 与 hi 之间按余弦来回走。描边宽度这类属性写进关键帧只会一步跳过去,逐帧写变量才是平滑的 */
  function swing(api, root, name, lo, hi, period, unit) {
    let prev = '';
    api.tick((t) => {
      const v = ((lo + hi) / 2 - (hi - lo) / 2 * Math.cos(t * 6.2832 / period)).toFixed(1) + unit;
      if (v === prev) return;
      prev = v;
      root.style.setProperty('--' + name, v);
    });
  }

  /* 可变字体的一条轴:在 lo 与 hi 之间匀速来回走,period 秒一个来回;同时把当前值写进读数 */
  function axis(api, root, name, lo, hi, period) {
    const out = api.q('[data-a]');
    let prev = '';
    api.tick((t) => {
      const k = (t / period) % 1;
      const v = Math.round(lo + (hi - lo) * (1 - Math.abs(1 - 2 * k)));
      if (v === +prev) return;
      prev = String(v);
      root.style.setProperty('--' + name, v);
      out.textContent = v;
    });
  }

  /* 故障效果的第二种颜色:墨色与纸色里,不是当前前景色的那一个 */
  function altInk(api, root) {
    let key = '';
    api.tick(() => {
      const fg = api.var('--fg'), k = fg + '|' + api.var('--ink');
      if (k === key) return;
      key = k;
      root.style.setProperty('--g2', fg.toLowerCase() === api.var('--ink').toLowerCase() ? 'var(--paper)' : 'var(--ink)');
    });
  }

  /* 乱码机:把文字拆成单字,每个字定格之前先翻滚随机字符。
   * 每个字的宽度按目标字符量好并固定,翻滚时整行不抖。 */
  const JUNK = '!<>-_/[]{}=+*^?#$%&ABCDEFGHKNPRSTUVXYZ0123456789';
  function scrambler(api, el) {
    let spans = [], text = '';
    const lockCls = (s, on) => s.classList.toggle('ok', on);
    const build = (str) => {
      text = str;
      el.textContent = '';
      spans = Array.from(text).map((ch) => {
        const s = document.createElement('i');
        s.textContent = ch;
        el.appendChild(s);
        return s;
      });
      fit();
    };
    const fit = () => spans.forEach((s, i) => {
      s.style.width = '';
      s.textContent = text[i];
      const w = s.getBoundingClientRect().width;
      if (w > 0) s.style.width = w.toFixed(2) + 'px';
    });
    if (document.fonts && document.fonts.addEventListener) api.on(document.fonts, 'loadingdone', fit);
    return {
      set: build,
      /* t 是这一轮开始后的秒数;locks[i] 是第 i 个字的定格时刻 */
      step(t, locks, swap) {
        spans.forEach((s, i) => {
          if (t >= locks[i]) {
            if (!s.classList.contains('ok')) { s.textContent = text[i]; lockCls(s, true); }
          } else {
            lockCls(s, false);
            if (swap) s.textContent = JUNK[(Math.random() * JUNK.length) | 0];
          }
        });
      },
    };
  }

  VC.register('type', [
    {
      id: 'kinetic-type', zh: '动态字体', en: 'Kinetic Typography', desc: '运动的文字',
      demos: [
        {
          /* 每个字的动画错开一小段,连起来就是一道往前走的波 */
          label: '波浪', size: 'h',
          css: `.x{display:grid;place-items:center;padding:8px 6px 30px}
.x .t{font-size:clamp(26px,26cqw,44px);font-weight:900;line-height:1;letter-spacing:-.02em;white-space:nowrap}
.x .t i{display:inline-block;font-style:normal;animation:kinetic-type-wave 1.8s ease-in-out infinite;animation-delay:calc(var(--i) * -.22s)}
@keyframes kinetic-type-wave{0%,100%{transform:translateY(0)}25%{transform:translateY(-.22em)}75%{transform:translateY(.22em)}}`,
          html: letters('WAVE'),
        }, {
          /* 字母一个个翻进来,停一会儿,再一个个翻走 */
          label: '旋转进入', size: 'h',
          css: `.x{display:grid;place-items:center;padding:8px 6px 30px}
.x .t{perspective:320px;font-size:clamp(26px,26cqw,44px);font-weight:900;line-height:1;letter-spacing:-.02em;white-space:nowrap}
.x .t i{display:inline-block;font-style:normal;opacity:0;transform-origin:50% 100%;animation:kinetic-type-flip 2.8s infinite;animation-delay:calc(var(--i) * .13s)}
@keyframes kinetic-type-flip{0%{opacity:0;transform:rotateX(-100deg) translateY(-.25em)}4%{opacity:1}26%,66%{opacity:1;transform:none}94%,100%{opacity:0;transform:rotateX(80deg) translateY(.2em)}}`,
          html: letters('SPIN'),
        }, {
          /* 蹲一下、跳起来、落地压扁,字母按顺序轮流 */
          label: '跳动标题', size: 'w',
          css: `.x{display:grid;place-items:center;padding:10px 12px 30px}
.x .t{font-size:clamp(30px,15cqw,56px);font-weight:900;line-height:1;letter-spacing:-.02em;white-space:nowrap}
.x .t i{display:inline-block;font-style:normal;transform-origin:50% 100%;animation:kinetic-type-hop 2.2s cubic-bezier(.34,.1,.3,1) infinite;animation-delay:calc(var(--i) * -.15s)}
@keyframes kinetic-type-hop{0%,72%,100%{transform:translateY(0) scale(1,1)}20%{transform:translateY(.06em) scale(1.1,.84)}45%{transform:translateY(-.4em) scale(.94,1.1)}60%{transform:translateY(.05em) scale(1.12,.8)}}`,
          html: letters('MOTION'),
        },
      ],
    }, {
      id: 'scramble', zh: '文字乱码', en: 'Text Scramble', desc: '随机字母',
      demos: [
        {
          label: '解码', size: 'w',
          css: `.x{display:grid;place-items:center;padding:10px 12px 30px}
.x .t{font-size:clamp(24px,9.4cqw,36px);font-weight:900;line-height:1.2;letter-spacing:.04em;white-space:nowrap}
.x .t i{display:inline-block;font-style:normal;text-align:center;white-space:pre;color:color-mix(in srgb,var(--fg) 45%,var(--bg))}
.x .t i.ok{color:var(--fg)}`,
          html: '<div class="t"></div>',
          js(root, api) {
            const sc = scrambler(api, api.q('.t'));
            sc.set('VIBE CODING');
            let last = 0;
            api.tick((t) => {
              const lt = t % 2;
              const swap = lt - last >= .05 || lt < last;
              last = lt;
              sc.step(lt, Array.from({ length: 11 }, (_, i) => .3 + i * .07), swap);
            });
          },
        }, {
          /* 指针靠近文字时乱一次,再逐字还原 */
          label: '悬停', size: 'h', how: 'hover',
          ghost: { period: 4600, at: (u, w, h) => (u > .1 && u < .58 ? [w * (.1 + .94 * (u - .1) / .48), h * .47] : null) },
          css: `.x{display:grid;place-items:center;padding:8px 8px 30px}
.x .t{font-size:clamp(20px,15cqw,26px);font-weight:900;line-height:1.3;letter-spacing:.06em;white-space:nowrap;padding:.3em .5em;border-radius:.5em;background:color-mix(in srgb,var(--fg) 10%,transparent);transition:background .4s ease}
.x.is-on .t{background:color-mix(in srgb,var(--fg) 20%,transparent)}
.x .t i{display:inline-block;font-style:normal;text-align:center;white-space:pre;color:color-mix(in srgb,var(--fg) 45%,var(--bg))}
.x .t i.ok{color:var(--fg)}`,
          html: '<div class="t"></div>',
          js(root, api) {
            const sc = scrambler(api, api.q('.t'));
            sc.set('悬停解码');
            api.near('.t', 58);
            let was = false, start = -99, last = 0;
            api.tick((t) => {
              const on = !!api.qa('.is-near').length;
              if (on && !was) start = t;
              was = on;
              root.classList.toggle('is-on', on);
              const lt = t - start, n = 4;
              const swap = lt - last >= .06 || lt < last;
              last = lt;
              /* 乱 0.6 秒,然后从左到右逐字定格 */
              sc.step(lt - .6, Array.from({ length: n }, (_, i) => i * .11), swap && lt < 1.2);
            });
          },
        }, {
          /* 轮播的标题:换词时先乱码,再定格成下一个词 */
          label: '轮播标题', size: 'h',
          css: `.x{display:grid;place-items:center;padding:8px 6px 30px}
.x .t{font-size:clamp(20px,13.4cqw,26px);font-weight:900;line-height:1.3;letter-spacing:.02em;white-space:nowrap}
.x .t i{display:inline-block;font-style:normal;text-align:center;white-space:pre;color:color-mix(in srgb,var(--fg) 45%,var(--bg))}
.x .t i.ok{color:var(--fg)}`,
          html: '<div class="t"></div>',
          js(root, api) {
            const words = ['KINETIC', 'SCRAMBLE', 'MARQUEE'];
            const sc = scrambler(api, api.q('.t'));
            const each = 1.6;
            let cur = -1, last = 0;
            api.tick((t) => {
              const k = Math.floor(t / each) % words.length, lt = t % each;
              if (k !== cur) { cur = k; sc.set(words[k]); last = -1; }
              const swap = lt - last >= .06 || lt < last;
              last = lt;
              sc.step(lt, Array.from({ length: words[k].length }, (_, i) => .15 + i * .07), swap);
            });
          },
        },
      ],
    }, {
      id: 'gradient-text', zh: '渐变文字', en: 'Gradient Text', desc: '彩色渐变',
      demos: [
        {
          /* 两头的颜色各掺一点前景色,任何底色上都读得清 */
          label: '三色渐变', size: 'h',
          css: `.x{display:grid;place-items:center;padding:8px 6px 30px}
.x .t{font-size:clamp(28px,21cqw,36px);font-weight:900;line-height:1.2;letter-spacing:-.01em;white-space:nowrap;
 background:linear-gradient(100deg,color-mix(in srgb,var(--b2) 65%,var(--fg)),var(--fg) 50%,color-mix(in srgb,var(--acc) 65%,var(--fg)));
 background-size:220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:gradient-text-shift 5s ease-in-out infinite alternate}
@keyframes gradient-text-shift{from{background-position:0% 0}to{background-position:100% 0}}`,
          html: '<div class="t">COLOR</div>',
        }, {
          /* 描边保证轮廓清楚,填充用最鲜艳的三个颜色 */
          label: '渐变加描边', size: 'h',
          css: `.x{display:grid;place-items:center;padding:8px 6px 30px}
.x .t{font-size:clamp(30px,25cqw,42px);font-weight:900;line-height:1.2;letter-spacing:.01em;white-space:nowrap;
 background:linear-gradient(120deg,var(--acc),var(--b2),var(--paper),var(--acc));background-size:300% 100%;
 -webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:2px var(--fg);paint-order:stroke fill;
 animation:gradient-text-flow 5s linear infinite}
@keyframes gradient-text-flow{from{background-position:0 0}to{background-position:150% 0}}`,
          html: '<div class="t">SALE</div>',
        }, {
          /* 深色「屏幕」上,颜色才亮得起来 */
          label: '流动渐变', size: 't',
          css: `.x .screen{position:absolute;inset:10px 10px 32px;border-radius:12px;display:grid;align-content:center;justify-items:center;gap:12px;padding:12px;overflow:hidden;background:var(--deep,var(--ink));color:var(--lite,var(--paper))}
.x .big,.x .zh{white-space:nowrap;color:transparent;-webkit-background-clip:text;background-clip:text}
.x .big{font-size:clamp(34px,15cqw,56px);font-weight:900;line-height:1;letter-spacing:-.02em;
 background:linear-gradient(100deg,var(--acc),var(--b2),var(--lite,var(--paper)),var(--acc));background-size:300% 100%;animation:gradient-text-flow2 5s linear infinite;
 -webkit-background-clip:text;background-clip:text}
.x .zh{font-size:clamp(16px,6.6cqw,24px);font-weight:800;line-height:1.2;background:linear-gradient(0deg,var(--acc),var(--b2),var(--lite,var(--paper)));-webkit-background-clip:text;background-clip:text}
.x .css{font:12px/1.4 ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace;opacity:.75}
@keyframes gradient-text-flow2{from{background-position:0 0}to{background-position:150% 0}}`,
          html: '<div class="screen"><div class="big">GRADIENT</div><div class="zh">渐变文字</div><div class="css">background-clip: text</div></div>',
          js(root, api) { deepLite(api, root); },
        },
      ],
    }, {
      id: 'text-reveal', zh: '文字显现', en: 'Text Reveal', desc: '遮罩显现',
      demos: [
        {
          /* 每行套一个 overflow:hidden 的「遮罩」,字从遮罩下面升上来 */
          label: '逐行揭开', size: 'h',
          css: `.x{display:grid;align-content:center;justify-items:center;gap:2px;padding:6px 6px 28px}
.x .l{overflow:hidden;font-size:clamp(20px,14.6cqw,25px);font-weight:900;line-height:1.2}
.x .l b{display:block;font-weight:inherit;transform:translateY(112%);animation:text-reveal-line 3.4s cubic-bezier(.2,.8,.2,1) infinite;animation-delay:calc(var(--i) * .12s)}
@keyframes text-reveal-line{0%{transform:translateY(112%)}26%,52%{transform:translateY(0)}92%,100%{transform:translateY(-112%)}}`,
          html: ['文字', '依次', '浮现'].map((w, i) => '<div class="l"><b style="--i:' + i + '">' + w + '</b></div>').join(''),
        }, {
          /* 轮换的标语:先用模糊藏着,对上焦才读得清 */
          label: '对焦', size: 'h',
          css: `.x{display:grid;place-items:center;padding:8px 6px 30px}
.x .w{grid-area:1/1;font-size:clamp(26px,19cqw,34px);font-weight:900;line-height:1.2;white-space:nowrap;opacity:0;filter:blur(14px);
 animation:text-reveal-blur 5.4s ease-in-out infinite;animation-delay:calc(var(--i) * 1.8s)}
@keyframes text-reveal-blur{0%{opacity:0;filter:blur(14px)}14%,30%{opacity:1;filter:blur(0)}37%,100%{opacity:0;filter:blur(10px)}}`,
          html: ['BLUR', 'FOCUS', 'CLEAR'].map((w, i) => '<div class="w" style="--i:' + i + '">' + w + '</div>').join(''),
        }, {
          /* clip-path 从左往右放开,细竖条就是正在走的「擦子」 */
          label: '擦出', size: 'w',
          css: `.x{display:grid;place-items:center;padding:10px 12px 30px}
.x .w{position:relative;display:inline-block;font-size:clamp(30px,13.4cqw,48px);font-weight:900;line-height:1.15;letter-spacing:-.01em}
.x .w b{display:block;font-weight:inherit;clip-path:inset(-10% 100% -10% 0);animation:text-reveal-wipe 4.2s cubic-bezier(.3,.2,.2,1) infinite}
.x .w i{position:absolute;top:-4%;bottom:-4%;left:0;width:5px;border-radius:3px;background:var(--fg);animation:text-reveal-bar 4.2s cubic-bezier(.3,.2,.2,1) infinite}
@keyframes text-reveal-wipe{0%{clip-path:inset(-10% 100% -10% 0)}28%,50%{clip-path:inset(-10% 0 -10% 0)}92%,100%{clip-path:inset(-10% 0 -10% 100%)}}
@keyframes text-reveal-bar{0%{left:0;opacity:1}28%,50%{left:100%;opacity:0}50.1%{left:0;opacity:1}92%,100%{left:100%;opacity:0}}`,
          html: '<div class="w"><b>REVEAL</b><i></i></div>',
        },
      ],
    }, {
      id: 'marquee', zh: '文字跑马灯', en: 'Marquee', desc: '循环滚动的文字',
      demos: [
        {
          /* 轨道里放两份相同的内容,整体移动自身宽度的 50%,首尾正好接上 */
          label: '横向循环', size: 'h',
          css: `.x{display:grid;align-content:center;padding:0 0 30px;
 -webkit-mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)}
.x .track{display:flex;width:max-content;animation:marquee-left 6s linear infinite}
.x .track b{flex:none;padding-right:.6em;font-size:clamp(20px,14cqw,26px);font-weight:900;line-height:1.3;white-space:nowrap;letter-spacing:.02em}
@keyframes marquee-left{to{transform:translateX(-50%)}}`,
          html: '<div class="track"><b>文字跑马灯　MARQUEE 　&nbsp;</b><b>文字跑马灯　MARQUEE 　&nbsp;</b></div>',
        }, {
          label: '两条反向', size: 'h',
          css: `.x{display:grid;align-content:center;gap:8px;padding:0 0 30px;
 -webkit-mask-image:linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent);mask-image:linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent)}
.x .row{display:flex;width:max-content}
.x .row b{flex:none;padding-right:.7em;font-size:clamp(18px,11.4cqw,22px);font-weight:900;line-height:1.5;white-space:nowrap;letter-spacing:.02em}
.x .a{animation:marquee-left2 6s linear infinite}
.x .b{background:var(--ink);color:var(--paper);animation:marquee-right 6s linear infinite}
@keyframes marquee-left2{to{transform:translateX(-50%)}}
@keyframes marquee-right{from{transform:translateX(-50%)}to{transform:translateX(0)}}`,
          html: '<div class="row a"><b>字体排版　TYPE　字体排版　TYPE 　&nbsp;</b><b>字体排版　TYPE　字体排版　TYPE 　&nbsp;</b></div>' +
            '<div class="row b"><b>Typography in motion 　&nbsp;</b><b>Typography in motion 　&nbsp;</b></div>',
        }, {
          /* 竖着的跑马灯:一列大词往上走,上下两端渐隐 */
          label: '竖向滚动', size: 't',
          css: `.x .win{position:absolute;inset:10px 0 32px;display:grid;justify-items:center;overflow:hidden;
 -webkit-mask-image:linear-gradient(transparent,#000 14%,#000 86%,transparent);mask-image:linear-gradient(transparent,#000 14%,#000 86%,transparent)}
.x .col{display:grid;width:max-content;animation:marquee-up 6s linear infinite}
.x .col b{font-size:clamp(30px,13cqw,44px);font-weight:900;line-height:1.32;white-space:nowrap;letter-spacing:-.01em;padding:0 14px}
.x .col b:nth-child(4n+3){color:var(--bg);background:var(--fg);border-radius:8px}
@keyframes marquee-up{to{transform:translateY(-50%)}}`,
          html: '<div class="win"><div class="col">' + ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER', 'SPRING', 'SUMMER', 'AUTUMN', 'WINTER'].map((w) => '<b>' + w + '</b>').join('') + '</div></div>',
        },
      ],
    }, {
      id: 'count-up', zh: '数字递增动画', en: 'Count-up', desc: '动画数字',
      demos: [
        {
          /* 这份图鉴自己的三个数:85 个术语、255 个示例、8 个分类 */
          label: '统计数字', size: 'w',
          css: `.x{display:grid;place-items:center;padding:8px 12px 30px}
.x .stats{display:flex;gap:clamp(14px,7cqw,30px)}
.x .s{display:grid;justify-items:center;gap:1px}
.x .s b{font-size:clamp(28px,10.6cqw,38px);font-weight:900;line-height:1.1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.x .s span{font-size:12px;font-weight:700}`,
          html: '<div class="stats"><div class="s"><b data-n="85">0</b><span>术语</span></div><div class="s"><b data-n="255">0</b><span>示例</span></div><div class="s"><b data-n="8">0</b><span>分类</span></div></div>',
          js(root, api) {
            const els = api.qa('[data-n]'), goal = els.map((e) => +e.dataset.n);
            api.tick((t) => {
              const lt = t % 2.3;
              els.forEach((el, i) => {
                const k = Math.min(1, Math.max(0, (lt - i * .18) / 1.2));
                const v = Math.round(goal[i] * (1 - Math.pow(1 - k, 3)));   /* 先快后慢 */
                if (String(v) !== el.textContent) el.textContent = v;
              });
            });
          },
        }, {
          label: '进度环', size: 'h',
          css: `.x{display:grid;place-items:center;padding:4px 6px 30px}
.x .ring{position:relative;width:clamp(72px,48cqw,84px);aspect-ratio:1}
.x svg{display:block;width:100%;height:100%;transform:rotate(-90deg)}
.x circle{fill:none;stroke-width:6;stroke-linecap:round}
.x .tr{stroke:color-mix(in srgb,var(--fg) 18%,transparent)}
.x .pr{stroke:var(--fg);stroke-dasharray:169.6;stroke-dashoffset:calc(169.6px * (1 - var(--p,0)))}
.x .n{position:absolute;inset:0;display:grid;place-items:center;font-size:clamp(18px,13cqw,22px);font-weight:900;font-variant-numeric:tabular-nums}
.x .lab{font-size:12px;font-weight:700}`,
          html: '<div class="ring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="tr" cx="32" cy="32" r="27"/><circle class="pr" cx="32" cy="32" r="27"/></svg><b class="n">0%</b></div><span class="lab">导出中</span>',
          js(root, api) {
            const n = api.q('.n');
            api.tick((t) => {
              const lt = t % 2.5;
              const k = Math.min(1, lt / 1.7);
              const p = 1 - Math.pow(1 - k, 3);
              const v = Math.round(p * 100);
              if (n.textContent !== v + '%') { n.textContent = v + '%'; root.style.setProperty('--p', p.toFixed(4)); }
            });
          },
        }, {
          /* 数字条像老虎机一样往上滚一格;末尾再放一份第一个数,滚过去后悄悄归位 */
          label: '翻滚数字', size: 'h',
          css: `.x{display:grid;place-items:center;padding:4px 6px 30px}
.x .win{height:1.15em;overflow:hidden;font-size:clamp(34px,24cqw,42px);font-weight:900;line-height:1.15;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.x .strip{display:grid;transform:translateY(calc(var(--k,0) * -1.15em));transition:transform .55s cubic-bezier(.3,1,.3,1)}
.x .strip b{height:1.15em;text-align:center}
.x .lab{font-size:12px;font-weight:700;text-align:center}`,
          html: '<div class="win"><div class="strip"><b>12</b><b>14</b><b>16</b><b>24</b><b>48</b><b>12</b></div></div><span class="lab">字号 px</span>',
          js(root, api) {
            const strip = api.q('.strip');
            let k = 0;
            api.every(1100, () => {
              k++;
              strip.style.setProperty('--k', k);
              if (k === 5) api.after(620, () => {
                strip.style.transition = 'none';
                strip.style.setProperty('--k', 0);
                k = 0;
                api.after(40, () => { strip.style.transition = ''; });
              });
            });
          },
        },
      ],
    }, {
      id: 'variable-font', zh: '可变字体动画', en: 'Variable Font Animation', desc: '变化的字体属性',
      demos: [
        {
          /* 内嵌的可变字体只有 VariableARIabelngwdth0123456789 这些字形 */
          label: '字宽', size: 'h',
          css: `.x{display:grid;place-items:center;align-content:center;gap:6px;padding:6px 4px 30px}
.x .t{font-family:'VC Variable',sans-serif;font-size:clamp(30px,21cqw,38px);line-height:1.2;white-space:nowrap;font-weight:700;font-variation-settings:'wdth' var(--d,62)}
.x .n{font:12px/1.2 ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace}`,
          html: '<div class="t">WIDTH</div><div class="n">wdth <b data-a>62</b></div>',
          js(root, api) { axis(api, root, 'd', 62, 125, 5); },
        }, {
          /* 指针越靠右字越粗;幽灵光标左右扫一遍替用户演示 */
          label: '指针字重', size: 'h', how: 'move',
          ghost: { period: 3800, at: (u, w, h) => [w * (.5 - .44 * Math.cos(u * 6.2832)), h * .5] },
          css: `.x{display:grid;place-items:center;align-content:center;gap:6px;padding:6px 4px 30px}
.x .t{font-family:'VC Variable',sans-serif;font-size:clamp(26px,17cqw,32px);line-height:1.2;white-space:nowrap;font-weight:700;font-variation-settings:'wght' var(--w,500)}
.x .n{font:12px/1.2 ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace}`,
          html: '<div class="t">Variable</div><div class="n">wght <b data-w>500</b></div>',
          js(root, api) {
            const out = api.q('[data-w]');
            let prev = '';
            api.tick(() => {
              const p = api.pointer, w = api.size()[0] || 1;
              const k = p.in ? Math.min(1, Math.max(0, p.x / w)) : .5;
              const g = Math.round((100 + k * 800) / 10) * 10;
              if (g !== +prev) { prev = String(g); out.textContent = g; root.style.setProperty('--w', g); }
            });
          },
        }, {
          label: '字重', size: 'w',
          css: `.x{display:grid;place-items:center;align-content:center;gap:8px;padding:10px 12px 30px}
.x .t{font-family:'VC Variable',sans-serif;font-size:clamp(40px,19cqw,68px);line-height:1.1;white-space:nowrap;font-weight:700}
.x .t i{display:inline-block;font-style:normal;font-variation-settings:'wght' var(--w,400)}
.x .n{font:12px/1.2 ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace}`,
          /* 字重像波浪一样从左到右扫过单词,每个字母都在 200 与 900 之间往返 */
          html: letters('weight') + '<div class="n">wght 200 → 900</div>',
          js(root, api) {
            const ls = api.qa('.t i'), each = 3.2;
            let prev = -1;
            api.tick((t) => {
              const step = Math.floor(t * 30);   /* 每秒更新 30 次,够顺,也不至于每帧都重排 */
              if (step === prev) return;
              prev = step;
              ls.forEach((el, i) => {
                const k = ((t / each - i * .11) % 1 + 1) % 1;
                el.style.setProperty('--w', Math.round(200 + 700 * (1 - Math.abs(1 - 2 * k))));
              });
            });
          },
        },
      ],
    }, {
      id: 'text-stroke', zh: '文字描边', en: 'Text Stroke', desc: '描边文字',
      demos: [
        {
          label: '空心大字', size: 't',
          css: `.x{display:grid;place-items:center;align-content:center;gap:10px;padding:14px 10px 34px}
.x .zh{font-size:clamp(64px,27cqw,104px);font-weight:900;line-height:1;letter-spacing:.06em;color:transparent;-webkit-text-stroke-color:var(--fg);-webkit-text-stroke-width:var(--sw,2.5px)}
.x .en{font-size:clamp(20px,8.4cqw,30px);font-weight:900;line-height:1.1;letter-spacing:.34em;padding-left:.34em;color:transparent;-webkit-text-stroke:1.4px var(--fg)}`,
          html: '<div class="zh">描边</div><div class="en">STROKE</div>',
          js(root, api) { swing(api, root, 'sw', 1.5, 8.5, 3.4, 'px'); },
        }, {
          /* 下面一层只描边,上面一层只填色:先看到轮廓,颜色再从下往上灌进去 */
          label: '双色字', size: 'h',
          css: `.x{display:grid;place-items:center;padding:6px 4px 30px}
.x .w{display:grid;place-items:center;font-size:clamp(56px,40cqw,72px);font-weight:900;line-height:1.15;letter-spacing:-.02em}
.x .w b{grid-area:1/1;font-weight:inherit}
.x .o{color:transparent;-webkit-text-stroke:6px var(--fg)}
.x .f{color:var(--b2);clip-path:inset(100% 0 0 0);animation:text-stroke-fill 4s cubic-bezier(.45,.1,.55,.9) infinite}
@keyframes text-stroke-fill{0%{clip-path:inset(100% 0 0 0)}32%,46%{clip-path:inset(0 0 0 0)}82%,100%{clip-path:inset(100% 0 0 0)}}`,
          html: '<div class="w"><b class="o">Aa</b><b class="f">Aa</b></div>',
        }, {
          /* SVG 的描边长度用 stroke-dasharray 藏起来,再让 dashoffset 归零,轮廓就一笔笔画出来 */
          label: '描边画出', size: 'h',
          css: `.x{display:grid;place-items:center;padding:4px 2px 30px}
.x svg{display:block;width:100%;overflow:visible;font-size:46px;font-weight:900;line-height:1}
.x text{fill:var(--b2);fill-opacity:0;stroke:var(--fg);stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round;stroke-dasharray:150;animation:text-stroke-draw 3.4s ease-in-out infinite}
@keyframes text-stroke-draw{0%{stroke-dashoffset:150;fill-opacity:0}38%{stroke-dashoffset:0;fill-opacity:0}46%,70%{stroke-dashoffset:0;fill-opacity:1}76%{stroke-dashoffset:0;fill-opacity:0}100%{stroke-dashoffset:150;fill-opacity:0}}`,
          html: '<svg viewBox="0 0 160 64" aria-hidden="true"><text x="80" y="50" text-anchor="middle">DRAW</text></svg>',
        },
      ],
    }, {
      id: 'glitch', zh: '故障效果', en: 'Glitch Effect', desc: '数字失真',
      demos: [
        {
          /* 两个错位的彩色副本按横向切片跳来跳去,steps(1) 让它们是「跳」过去而不是「滑」过去 */
          label: '错位文字', size: 'w',
          css: `.x{display:grid;place-items:center;padding:10px 12px 30px}
.x .t{position:relative;z-index:0;font-size:clamp(34px,15cqw,56px);font-weight:900;line-height:1.1;letter-spacing:.03em;animation:glitch-shake 2.8s steps(1) infinite}
.x .t::before,.x .t::after{content:attr(data-t);position:absolute;inset:0;z-index:-1}
.x .t::before{color:var(--b2);animation:glitch-a 2.8s steps(1) infinite,glitch-tremor .2s steps(1) infinite}
.x .t::after{color:var(--g2,var(--paper));animation:glitch-b 2.8s steps(1) infinite,glitch-tremor .14s steps(1) infinite}
@keyframes glitch-tremor{0%{translate:-1px 0}50%{translate:1px 0}100%{translate:-1px 0}}
@keyframes glitch-a{0%,16%,34%,70%,100%{transform:translate(-.05em,0);clip-path:inset(0)}18%{transform:translate(-.22em,-.05em);clip-path:inset(8% 0 64% 0)}22%{transform:translate(.14em,.04em);clip-path:inset(56% 0 12% 0)}26%{transform:translate(-.16em,0);clip-path:inset(30% 0 38% 0)}30%{transform:translate(.1em,-.04em);clip-path:inset(74% 0 4% 0)}62%{transform:translate(.18em,.03em);clip-path:inset(22% 0 50% 0)}66%{transform:translate(-.14em,-.03em);clip-path:inset(66% 0 8% 0)}}
@keyframes glitch-b{0%,16%,34%,70%,100%{transform:translate(.05em,0);clip-path:inset(0)}18%{transform:translate(.2em,.04em);clip-path:inset(62% 0 10% 0)}22%{transform:translate(-.12em,-.03em);clip-path:inset(10% 0 68% 0)}26%{transform:translate(.16em,0);clip-path:inset(44% 0 30% 0)}30%{transform:translate(-.1em,.04em);clip-path:inset(4% 0 80% 0)}62%{transform:translate(-.18em,-.03em);clip-path:inset(48% 0 22% 0)}66%{transform:translate(.14em,.03em);clip-path:inset(8% 0 70% 0)}}
@keyframes glitch-shake{0%,16%,34%,70%,100%{transform:translate(0,0)}18%,26%{transform:translate(.04em,-.02em)}22%,30%{transform:translate(-.03em,.02em)}62%{transform:translate(-.04em,0)}66%{transform:translate(.03em,.02em)}}`,
          html: '<div class="t" data-t="GLITCH">GLITCH</div>',
          js(root, api) { altInk(api, root); },
        }, {
          /* 一块「坏掉的屏幕」:低分辨率的雪花点放大后成了马赛克 */
          label: '信号干扰', size: 'h',
          css: `.x .tv{position:absolute;inset:10px 10px 32px;border-radius:10px;overflow:hidden;background:var(--deep,var(--ink))}
.x canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.x .lines{position:absolute;inset:0;background:repeating-linear-gradient(0deg,color-mix(in srgb,var(--deep,var(--ink)) 60%,transparent) 0 1px,transparent 1px 3px)}
.x .tag{position:absolute;left:50%;top:50%;translate:-50% -50%;padding:4px 10px;border-radius:4px;font-size:14px;font-weight:900;letter-spacing:.14em;white-space:nowrap;color:var(--deep,var(--ink));background:var(--lite,var(--paper));animation:glitch-flicker 2.2s steps(1) infinite}
@keyframes glitch-flicker{0%,9%,46%,100%{opacity:1;translate:-50% -50%}7%{opacity:0}43%{opacity:.4;translate:calc(-50% + 3px) -50%}}`,
          html: '<div class="tv"><canvas width="96" height="72"></canvas><div class="lines"></div><div class="tag">无信号</div></div>',
          js(root, api) {
            const c = api.q('canvas'), ctx = c.getContext('2d');
            deepLite(api, root);
            const img = ctx.createImageData(96, 72), px = new Uint32Array(img.data.buffer);
            let rgb = '', r = 0, g = 0, b = 0, f = 0;
            const use = () => {
              const ink = api.var('--ink'), pap = api.var('--paper'), v = ink + pap;
              if (v === rgb) return;
              rgb = v;
              /* 雪花点用较亮的那个颜色 */
              let h = root.style.getPropertyValue('--deep') === 'var(--ink)' ? pap : ink;
              if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
              r = parseInt(h.slice(1, 3), 16) || 0; g = parseInt(h.slice(3, 5), 16) || 0; b = parseInt(h.slice(5, 7), 16) || 0;
            };
            api.tick(() => {
              use();
              if ((f++ & 1) === 0) {   /* 雪花点每两帧换一次,已经够乱 */
                for (let i = 0; i < px.length; i++) px[i] = ((Math.random() * 150) | 0) << 24 | (b << 16) | (g << 8) | r;
                ctx.putImageData(img, 0, 0);
              }
            });
          },
        }, {
          label: '跳动数字', size: 'h',
          css: `.x{display:grid;place-items:center;align-content:center;gap:4px;padding:6px 6px 30px}
.x .t{position:relative;z-index:0;font-size:clamp(46px,34cqw,58px);font-weight:900;line-height:1.05;letter-spacing:.02em;font-variant-numeric:tabular-nums;animation:glitch-shake2 1.9s steps(1) infinite}
.x .t::before,.x .t::after{content:attr(data-t);position:absolute;inset:0;z-index:-1}
.x .t::before{color:var(--b2);animation:glitch-digit-a 1.9s steps(1) infinite,glitch-tremor2 .2s steps(1) infinite}
.x .t::after{color:var(--g2,var(--paper));animation:glitch-digit-b 1.9s steps(1) infinite,glitch-tremor2 .14s steps(1) infinite}
@keyframes glitch-tremor2{0%{translate:-1px 0}50%{translate:1px 0}100%{translate:-1px 0}}
.x .t i{position:absolute;z-index:1;width:.5em;height:.14em;left:0;bottom:24%;background:var(--b2);animation:glitch-block 1.9s steps(1) infinite}
.x .t i:nth-child(2){left:.2em;top:22%;animation-delay:-.7s;background:var(--g2,var(--paper))}
.x .t i:nth-child(3){right:0;bottom:14%;animation-delay:-.35s}
.x .s{font-size:12px;font-weight:800;letter-spacing:.2em}
@keyframes glitch-digit-a{0%,18%,56%,100%{transform:translate(-.06em,0);clip-path:inset(0)}20%{transform:translate(-.22em,0);clip-path:inset(12% 0 52% 0)}26%{transform:translate(.16em,0);clip-path:inset(60% 0 6% 0)}32%{transform:translate(-.12em,0);clip-path:inset(40% 0 30% 0)}38%{transform:translate(.2em,0);clip-path:inset(4% 0 76% 0)}46%{transform:translate(-.16em,0);clip-path:inset(52% 0 20% 0)}52%{transform:translate(.1em,0);clip-path:inset(24% 0 48% 0)}}
@keyframes glitch-digit-b{0%,18%,56%,100%{transform:translate(.06em,0);clip-path:inset(0)}20%{transform:translate(.2em,0);clip-path:inset(58% 0 8% 0)}26%{transform:translate(-.16em,0);clip-path:inset(6% 0 70% 0)}32%{transform:translate(.12em,0);clip-path:inset(34% 0 40% 0)}38%{transform:translate(-.2em,0);clip-path:inset(72% 0 4% 0)}46%{transform:translate(.16em,0);clip-path:inset(18% 0 56% 0)}52%{transform:translate(-.1em,0);clip-path:inset(46% 0 26% 0)}}
@keyframes glitch-shake2{0%,18%,56%,100%{transform:translate(0,0)}20%,32%{transform:translate(.04em,-.02em)}26%,38%,52%{transform:translate(-.03em,.02em)}46%{transform:translate(.02em,0)}}
@keyframes glitch-block{0%,16%,40%,100%{opacity:0}18%,38%{opacity:1}}`,
          html: '<div class="t" data-t="404">404<i></i><i></i><i></i></div><div class="s">PAGE NOT FOUND</div>',
          js(root, api) { altInk(api, root); },
        },
      ],
    },
  ]);
})();

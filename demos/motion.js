/*! 动画分类:交错、弹簧、缓动、淡入、滑入、缩放、变形、共享元素、FLIP、过冲、顿帧、冲击帧。
 *  变量、api、尺寸与自检办法见 DEMO_CONTRACT.md。 */
(function () {
  const VC = (window.VC = window.VC || {});

  /* ---------- 小工具 ---------- */
  const clamp = (v, a, b) => Math.min(b == null ? 1 : b, Math.max(a == null ? 0 : a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  /* t 落在 [a, b] 这一段里的进度 0–1 */
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const easeOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
  const easeInOut = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };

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

  /* 弹簧积分器:p 是相对目标的位移,v 是速度;k 刚度,c 阻尼。半隐式欧拉,步长切成不超过 4ms 保证稳定 */
  function spring(k, c) {
    const s = { p: 0, v: 0, set(p) { s.p = p; s.v = 0; }, step(dt) {
      const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
      for (let i = 0; i < n; i++) { s.v += (-k * s.p - c * s.v) * h; s.p += s.v * h; }
      return s.p;
    } };
    return s;
  }

  /* cubic-bezier 求值,四个参数与 CSS cubic-bezier() 同义 */
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const fx = (t) => ((ax * t + bx) * t + cx) * t, fy = (t) => ((ay * t + by) * t + cy) * t;
    return (x) => {
      let t = x;
      for (let i = 0; i < 7; i++) { const d = fx(t) - x; if (Math.abs(d) < 1e-5) break; t -= d / ((3 * ax * t + 2 * bx) * t + cx); }
      return fy(t);
    };
  }
  const EASE = { linear: bezier(0, 0, 1, 1), inout: bezier(0.45, 0, 0.55, 1), back: bezier(0.34, 1.56, 0.64, 1), out: bezier(0, 0, 0.2, 1) };

  /* 颜色小工具:亮度、两个 #rrggbb 之间按比例调和(给 canvas 用) */
  const hex = (h) => { const s = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)); };
  const lum = (h) => { const [r, g, b] = hex(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], k)).toString(16).padStart(2, '0')).join(''); };

  const SVG = (inner, cls) => '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
  const ICON = {
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z"/>',
    star: '<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z"/>',
    heart: '<path d="M12 20s-7-4.3-7-9.6A4.1 4.1 0 0 1 12 7.6 4.1 4.1 0 0 1 19 10.4C19 15.7 12 20 12 20z"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    layers: '<path d="M12 4l9 5-9 5-9-5z"/><path d="M4 14l8 4.5 8-4.5"/>',
    image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M5 17l5-5 4 4 2.5-2.5L20 17"/>',
    grip: '<circle cx="9" cy="7" r="1.3"/><circle cx="15" cy="7" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="17" r="1.3"/><circle cx="15" cy="17" r="1.3"/>',
  };

  /* FLIP:先量旧位置,改布局,再量新位置,反向位移+缩放,最后过渡回 0。inner 是只包一层的直接子元素,做反向缩放免得内容变形 */
  function flip(api, els, mutate, dur, delay) {
    const first = els.map((el) => el.getBoundingClientRect());
    mutate();
    const last = els.map((el) => el.getBoundingClientRect());
    const items = els.map((el, i) => {
      const sx = first[i].width / last[i].width, sy = first[i].height / last[i].height;
      return { el, inner: el.firstElementChild, sx, sy, dx: first[i].left - last[i].left, dy: first[i].top - last[i].top };
    });
    items.forEach((it) => {
      it.el.style.transition = 'none'; it.inner.style.transition = 'none';
      it.el.style.transform = `translate(${it.dx}px,${it.dy}px) scale(${it.sx},${it.sy})`;
      it.inner.style.transform = `scale(${1 / it.sx},${1 / it.sy})`;
    });
    void api.root.offsetWidth;
    items.forEach((it, i) => {
      const d = ' ' + (dur + 'ms') + ' cubic-bezier(.2,.8,.2,1) ' + ((delay ? delay(i) : 0) + 'ms');
      it.el.style.transition = 'transform' + d; it.inner.style.transition = 'transform' + d;
      it.el.style.transform = 'none'; it.inner.style.transform = 'none';
    });
  }

  const TERMS = [];
  /* ---------- 交错动画 ---------- */
  TERMS.push({
    id: 'stagger', zh: '交错动画', en: 'Stagger Animation', desc: '依次运动',
    demos: [
      {
        /* 每条比上一条晚 100ms 进场;循环靠关键帧里的百分比错开,不用 animation-delay。停住的时间不到 1.1 秒,免得看起来像停了 */
        label: '通知列表', size: 'w',
        css: `.x .row{position:absolute;left:14px;display:flex;align-items:center;gap:7px;height:20px;padding:0 11px 0 3px;border-radius:99px;background:var(--paper);color:var(--ink);box-shadow:0 3px 9px rgb(0 0 0 / .16);white-space:nowrap;opacity:0}
.x .ava{width:14px;height:14px;border-radius:50%;background:var(--acc);flex:none}
.x .row b{font-size:12px;font-weight:800}
.x .row span{font-size:12px;color:color-mix(in srgb,var(--ink) 70%,var(--paper))}
.x .r0{top:11px}.x .r1{top:35px}.x .r2{top:59px}.x .r3{top:83px}
` + [0, 1, 2, 3].map((i) => `.x .r${i}{animation:stagger-row-${i} 2s infinite}
@keyframes stagger-row-${i}{0%,${(2 + i * 5).toFixed(1)}%{opacity:0;transform:translateX(-22px)}${(14 + i * 5).toFixed(1)}%{opacity:1;transform:translateX(0)}68%{opacity:1;transform:translateX(0)}82%,100%{opacity:0;transform:translateX(0)}}`).join('\n') + `
.x .note{position:absolute;right:14px;bottom:9px;font-size:12px;opacity:.85}`,
        html: '<div class="row r0"><i class="ava"></i><b>林小满</b><span>赞了你的「首页改版」</span></div>' +
          '<div class="row r1"><i class="ava"></i><b>陈默</b><span>评论:间距再松一点</span></div>' +
          '<div class="row r2"><i class="ava"></i><b>周远</b><span>上传了新版切图</span></div>' +
          '<div class="row r3"><i class="ava"></i><b>宋雨晴</b><span>邀请你评审「组件库」</span></div>' +
          '<div class="note">每条延迟 100ms</div>',
      }, {
        label: '加载点', size: 'h',
        css: `.x .dots{position:absolute;left:50%;top:44px;translate:-50%;display:flex;gap:11px}
.x .dots i{position:relative;width:13px;height:13px;border-radius:50%;background:var(--fg);animation:stagger-hop 1.2s ease-in-out infinite;animation-delay:calc((4 - var(--i)) * -.12s)}
.x .dots i::after{content:"";position:absolute;left:50%;bottom:-13px;width:14px;height:4px;translate:-50%;border-radius:50%;background:color-mix(in srgb,var(--fg) 32%,transparent);animation:stagger-shadow 1.2s ease-in-out infinite;animation-delay:calc((4 - var(--i)) * -.12s)}
.x .txt{position:absolute;left:0;right:0;top:88px;text-align:center;font-size:12px;white-space:nowrap}
.x .note{position:absolute;right:12px;bottom:9px;font-size:12px;opacity:.85}
@keyframes stagger-hop{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-20px)}}
@keyframes stagger-shadow{0%,60%,100%{transform:scale(1);opacity:1}30%{transform:scale(.4);opacity:.45}}`,
        html: '<div class="dots">' + [0, 1, 2, 3, 4].map((i) => '<i style="--i:' + i + '"></i>').join('') + '</div>' +
          '<div class="txt">正在加载组件库</div><div class="note">间隔 120ms</div>',
      }, {
        /* 四张卡依次翻到背面,停一会儿,再一起翻回来 */
        label: '翻面卡片', size: 'h',
        css: `.x .cards{position:absolute;left:50%;top:46px;translate:-50%;display:flex;gap:9px;perspective:460px}
.x .card{position:relative;width:30px;height:40px;transform-style:preserve-3d}
.x .card i{position:absolute;inset:0;border-radius:7px;display:grid;place-items:center;backface-visibility:hidden;font-style:normal;font-size:12px;font-weight:800}
.x .card .f{background:var(--paper);color:var(--ink);box-shadow:0 2px 6px rgb(0 0 0 / .2)}
.x .card .b{background:var(--fg);color:var(--bg);transform:rotateY(180deg)}
.x .card svg{width:16px;height:16px;stroke-width:3}
.x .note{position:absolute;right:12px;bottom:9px;font-size:12px;opacity:.85}
` + [0, 1, 2, 3].map((i) => `.x .c${i}{animation:stagger-flip-${i} 2.8s infinite}
@keyframes stagger-flip-${i}{0%,${12 + i * 4}%{transform:rotateY(0)}${30 + i * 4}%,72%{transform:rotateY(180deg)}92%,100%{transform:rotateY(0)}}`).join('\n'),
        html: '<div class="cards">' + [0, 1, 2, 3].map((i) => '<div class="card c' + i + '"><i class="f">' + (i + 1) + '</i><i class="b">' + SVG(ICON.check) + '</i></div>').join('') + '</div>' +
          '<div class="note">依次 128ms</div>',
      },
    ],
  });

  /* ---------- 弹簧动画 ---------- */
  TERMS.push({
    id: 'spring', zh: '弹簧动画', en: 'Spring Animation', desc: '弹性运动',
    demos: [
      {
        /* 真弹簧:球落到地面后压缩、弹起、来回几次才停。身后的线是它的高度随时间留下的轨迹 */
        label: '落下的球', size: 'h',
        css: `.x canvas{position:absolute;inset:0;width:100%;height:100%}
.x .note{position:absolute;left:12px;top:9px;font-size:12px}`,
        html: '<canvas></canvas><div class="note">刚度 150　阻尼 9</div>',
        js(root, api) {
          const sp = spring(150, 9), trace = [];
          let prev = 0;
          const fg = () => api.var('--fg');
          canvas(api, (c, t, dt, W, H) => {
            const lt = t % 3.6, r = 12, gx = W - 36, gy = H - 30, cy = (p) => gy - r - p, lift = (gy - r) - 44;
            let p, a = 1;
            if (lt < prev || (prev < 2.7 && lt >= 2.7)) trace.length = 0;   /* 复位时把轨迹清掉 */
            prev = lt;
            if (lt < 0.5) { sp.set(lift); p = sp.p; }
            else if (lt < 2.7) p = sp.step(dt);
            else if (lt < 2.95) { p = sp.p; a = 1 - seg(lt, 2.7, 2.95); }
            else { sp.set(lift); p = sp.p; a = seg(lt, 2.95, 3.2); }
            trace.push({ y: cy(Math.max(p, -r * 0.7)), at: t });
            while (trace.length && t - trace[0].at > 1.5) trace.shift();
            c.lineCap = 'round';
            c.strokeStyle = fg(); c.lineWidth = 2;
            c.beginPath(); c.moveTo(14, gy); c.lineTo(W - 14, gy); c.stroke();
            if (trace.length > 1) {
              c.beginPath();
              trace.forEach((q, i) => { const x = gx - (t - q.at) * 100; if (i) c.lineTo(x, q.y); else c.moveTo(x, q.y); });
              c.lineTo(gx, cy(Math.max(p, -r * 0.7)));
              c.stroke();
            }
            c.globalAlpha = a;
            c.fillStyle = fg();
            const q = Math.min(p, 0) * 0.34, h2 = r + q, w2 = r * (1 - q / r * 0.9);
            c.beginPath(); c.ellipse(gx, p >= 0 ? gy - r - p : gy - h2, w2, h2, 0, 0, 6.283); c.fill();
            c.globalAlpha = 1;
          });
        },
      }, {
        /* 用 CSS 的回弹曲线:先弹过头再收回来 */
        label: '弹出的通知', size: 'h',
        css: `.x{display:grid;place-items:center;padding-bottom:22px}
.x .toast{display:flex;align-items:center;gap:8px;padding:8px 12px 8px 8px;border-radius:14px;background:var(--paper);color:var(--ink);box-shadow:0 10px 24px rgb(0 0 0 / .22);animation:spring-pop 2s infinite;transform-origin:50% 100%}
.x .toast .ic{width:24px;height:24px;border-radius:8px;display:grid;place-items:center;background:color-mix(in srgb,var(--ink) 10%,var(--paper))}
.x .toast .ic svg{width:15px;height:15px}
.x .toast b{display:block;font-size:12px;font-weight:800;line-height:1.3}
.x .toast span{display:block;font-size:12px;line-height:1.3;color:color-mix(in srgb,var(--ink) 70%,var(--paper));white-space:nowrap}
@keyframes spring-pop{0%{opacity:0;transform:scale(.3);animation-timing-function:cubic-bezier(.2,1.6,.4,1)}26%{opacity:1;transform:scale(1);animation-timing-function:linear}64%{opacity:1;transform:scale(1);animation-timing-function:cubic-bezier(.5,0,.8,.4)}84%,100%{opacity:0;transform:scale(.55)}}`,
        html: '<div class="toast"><span class="ic">' + SVG(ICON.bell) + '</span><div><b>评审通过</b><span>可以合并了</span></div></div>',
      }, {
        /* 拖住标签时它用硬弹簧跟手,松手后换软弹簧弹回原位,虚线是它的「家」 */
        label: '拖开的标签', size: 'w', how: 'drag',
        ghost: { period: 4200, at: (u, w) => (u > 0.7 ? null : [w * 0.175 + easeInOut(seg(u, 0.14, 0.56)) * w * 0.62, 62]), down: (u) => u > 0.14 && u < 0.56 },
        css: `.x .band{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.x .band line{stroke:var(--fg);stroke-width:1.5;stroke-dasharray:3 3}
.x .band circle{fill:var(--fg)}
.x .tag{position:absolute;left:4cqw;top:var(--ty);width:27cqw;height:22px;display:grid;place-items:center;border-radius:99px;background:var(--fg);color:var(--bg);font-size:12px;font-weight:700;white-space:nowrap;cursor:grab;touch-action:none;user-select:none;transform:translate(var(--x,0px),var(--y,0px));will-change:transform}
.x .tag.grab{box-shadow:0 8px 18px rgb(0 0 0 / .3)}
.x .note{position:absolute;right:14px;top:9px;font-size:12px;opacity:.85}`,
        html: '<svg class="band" aria-hidden="true"><line opacity="0"/><circle r="3" opacity="0"/></svg>' +
          '<span class="tag" style="--ty:19px">首页改版</span><span class="tag" style="--ty:51px">组件库</span><span class="tag" style="--ty:83px">登录页</span>' +
          '<div class="note">松手回弹</div>',
        js(root, api) {
          const line = api.q('line'), dot = api.q('circle');
          const tags = api.qa('.tag').map((el) => ({ el, x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0 }));
          const home = () => tags.forEach((g) => { g.hx = g.el.offsetLeft + g.el.offsetWidth / 2; g.hy = g.el.offsetTop + g.el.offsetHeight / 2; });
          api.onResize(home); home();
          let hold = -1;
          api.on(api.root, 'pointerdown', (e) => { const el = e.target.closest ? e.target.closest('.tag') : null; hold = tags.findIndex((g) => g.el === el); });
          const drop = () => { hold = -1; };
          api.on(api.root, 'pointerup', drop);
          api.on(api.root, 'pointerleave', drop);
          api.on(api.root, 'pointercancel', drop);
          api.tick((t, dt) => {
            const p = api.pointer;
            if (!p.in) hold = -1;
            let far = null;
            tags.forEach((g, i) => {
              const on = i === hold, k = on ? 520 : 170, c = on ? 30 : 8.5;
              const tx = on ? p.x - g.hx : 0, ty = on ? p.y - g.hy : 0;
              const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
              for (let j = 0; j < n; j++) {
                g.vx += (-k * (g.x - tx) - c * g.vx) * h; g.vy += (-k * (g.y - ty) - c * g.vy) * h;
                g.x += g.vx * h; g.y += g.vy * h;
              }
              g.el.style.setProperty('--x', g.x.toFixed(2) + 'px');
              g.el.style.setProperty('--y', g.y.toFixed(2) + 'px');
              g.el.classList.toggle('grab', on);
              if (Math.hypot(g.x, g.y) > 2) far = g;
            });
            const a = far ? Math.min(1, Math.hypot(far.x, far.y) / 14) : 0;
            line.style.opacity = a; dot.style.opacity = a;
            if (far) {
              line.setAttribute('x1', far.hx); line.setAttribute('y1', far.hy);
              line.setAttribute('x2', (far.hx + far.x).toFixed(1)); line.setAttribute('y2', (far.hy + far.y).toFixed(1));
              dot.setAttribute('cx', far.hx); dot.setAttribute('cy', far.hy);
            }
          });
        },
      },
    ],
  });

  /* ---------- 缓动 ---------- */
  const track = (top, ease, end) => '<div class="track" data-ease="' + ease + '" style="top:' + top + 'px;--end:' + end + '"><b class="ball ' + ease + '"></b></div>';
  const trackCSS = (n) => `.x .track{position:absolute;left:14px;right:14px;height:12px}
.x .track::before{content:"";position:absolute;left:0;right:0;top:5px;height:2px;border-radius:1px;background:color-mix(in srgb,var(--fg) 28%,transparent)}
.x .track::after{content:"";position:absolute;top:-5px;bottom:-5px;left:var(--end,100%);width:2px;border-radius:1px;background:color-mix(in srgb,var(--fg) 60%,transparent)}
.x .track i{position:absolute;top:3px;width:6px;height:6px;border-radius:50%;background:color-mix(in srgb,var(--fg) 40%,transparent)}
.x .ball{position:absolute;top:1px;left:0;width:10px;height:10px;border-radius:50%;background:var(--fg);animation:easing-go-${n} 2.8s infinite}
.x .linear{animation-timing-function:linear}
.x .inout{animation-timing-function:cubic-bezier(.45,0,.55,1)}
.x .back{animation-timing-function:cubic-bezier(.34,1.56,.64,1)}
@keyframes easing-go-${n}{0%{left:0;opacity:0}6%,18%{left:0;opacity:1}61%,89%{left:calc(var(--end,100%) - 10px);opacity:1}100%{left:calc(var(--end,100%) - 10px);opacity:0}}`;
  /* 轨道上等时间间隔的残影:位置由缓动函数决定,一眼看出哪里慢(密)哪里快(疏) */
  function marks(api) {
    api.qa('.track').forEach((tr) => {
      const e = EASE[tr.dataset.ease] || EASE.linear;
      for (let k = 1; k < 10; k++) {
        const i = document.createElement('i');
        i.style.left = 'calc((var(--end,100%) - 10px) * ' + e(k / 10).toFixed(3) + ' + 5px)';
        tr.appendChild(i);
      }
    });
  }
  TERMS.push({
    id: 'easing', zh: '缓动', en: 'Easing', desc: '自然的加速与减速',
    demos: [
      {
        /* 同一段时间、同一段位移:曲线上的点横坐标匀速走、纵坐标按缓动走,下面的小球用真正的 CSS cubic-bezier */
        label: '三条曲线', size: 'w',
        css: `.x .cols{position:absolute;inset:12px 16px 36px;display:flex;justify-content:space-between;gap:12px}
.x .col{flex:1;max-width:116px;display:grid;gap:6px}
.x .graph{display:block;width:100%;height:34px;overflow:visible}
.x .curve{fill:none;stroke:color-mix(in srgb,var(--fg) 50%,transparent);stroke-width:1.5}
.x .px{animation:easing-gx 2.8s linear infinite}
.x .py{fill:var(--fg);animation:easing-gy 2.8s infinite}
.x .name{font-size:12px;text-align:center;white-space:nowrap}
.x .col .track{position:relative;left:auto;right:auto}
` + trackCSS('a') + `
@keyframes easing-gx{0%{transform:translateX(0);opacity:0}6%,18%{transform:translateX(0);opacity:1}61%,89%{transform:translateX(90px);opacity:1}100%{transform:translateX(90px);opacity:0}}
@keyframes easing-gy{0%,18%{transform:translateY(0)}61%,100%{transform:translateY(-28px)}}`,
        html: '<div class="cols">' + [['linear', 'linear'], ['ease-in-out', 'inout'], ['ease-out-back', 'back']].map((a) =>
          '<div class="col"><svg class="graph" viewBox="0 0 100 36" data-ease="' + a[1] + '"><path class="curve"/><g class="px"><circle class="py ' + a[1] + '" r="3" cx="5" cy="32"/></g></svg>' +
          '<span class="name">' + a[0] + '</span><div class="track" data-ease="' + a[1] + '" style="--end:100%"><b class="ball ' + a[1] + '"></b></div></div>').join('') + '</div>',
        js(root, api) {
          marks(api);
          api.qa('.graph').forEach((g) => {
            const e = EASE[g.dataset.ease];
            g.querySelector('.curve').setAttribute('d', Array.from({ length: 31 }, (_, i) => (i ? 'L' : 'M') + (5 + i * 3) + ' ' + (32 - 28 * e(i / 30)).toFixed(2)).join(''));
          });
        },
      }, {
        label: 'linear 与 ease-in-out', size: 'h',
        css: `.x .lab{position:absolute;left:14px;font-size:12px;white-space:nowrap}
` + trackCSS('b'),
        html: '<span class="lab" style="top:16px">linear</span>' + track(34, 'linear', '100%') +
          '<span class="lab" style="top:64px">ease-in-out</span>' + track(82, 'inout', '100%'),
        js(root, api) { marks(api); },
      }, {
        /* 竖线是终点:带回弹的小球会冲过终点再退回来 */
        label: 'ease-out 与 ease-out-back', size: 'h',
        css: `.x .lab{position:absolute;left:14px;font-size:12px;white-space:nowrap}
` + trackCSS('c'),
        html: '<span class="lab" style="top:16px">ease-out</span>' + track(34, 'out', '84%') +
          '<span class="lab" style="top:64px">ease-out-back</span>' + track(82, 'back', '84%'),
        js(root, api) { marks(api); },
      },
    ],
  });

  /* ---------- 淡入 ---------- */
  TERMS.push({
    id: 'fade-in', zh: '淡入', en: 'Fade In', desc: '逐渐显现',
    demos: [
      {
        /* 只动透明度,不动位置:前 35% 淡入,中间停住,最后淡出复位 */
        label: '任务卡片', size: 'h',
        css: `.x .card{position:absolute;left:16px;right:16px;top:16px;height:78px;padding:9px 11px;border-radius:12px;background:var(--paper);color:var(--ink);box-shadow:0 8px 20px rgb(0 0 0 / .18);animation:fade-in-card 2.2s -1.1s infinite}
.x .chip{display:inline-block;padding:1px 7px;border-radius:99px;font-size:12px;font-weight:700;line-height:1.5;background:color-mix(in srgb,var(--ink) 10%,var(--paper))}
.x .card h4{margin-top:5px;font-size:14px;font-weight:800;line-height:1.3}
.x .foot{position:absolute;left:11px;bottom:9px;display:flex;align-items:center;gap:6px;font-size:12px;color:color-mix(in srgb,var(--ink) 72%,var(--paper))}
.x .foot i{width:14px;height:14px;border-radius:50%;background:color-mix(in srgb,var(--ink) 72%,var(--paper));border:1.5px solid var(--paper)}
.x .foot i+i{margin-left:-9px}
@keyframes fade-in-card{0%{opacity:0}35%{opacity:1}70%{opacity:1}84%,100%{opacity:0}}`,
        html: '<div class="card"><span class="chip">进行中</span><h4>首页改版</h4><div class="foot"><i></i><i></i><span>本周评审</span></div></div>',
      }, {
        label: '整行文字', size: 'h',
        css: `.x .head{position:absolute;left:16px;right:12px;top:28px;font-size:clamp(14px,7.4cqw,20px);font-weight:900;line-height:1.35}
.x .head span{display:block;opacity:0;animation:fade-in-line 1.9s -.5s infinite}
.x .head span+span{animation-name:fade-in-line2}
@keyframes fade-in-line{0%{opacity:0}20%{opacity:1}70%{opacity:1}84%,100%{opacity:0}}
@keyframes fade-in-line2{0%,15%{opacity:0}35%{opacity:1}70%{opacity:1}84%,100%{opacity:0}}`,
        html: '<div class="head"><span>好的设计,</span><span>是不着痕迹的</span></div>',
      }, {
        /* 图片加载完成后淡入,底下垫着一个占位 */
        label: '封面图', size: 'w',
        css: `.x .ph{position:absolute;left:112px;right:14px;top:14px;bottom:14px;border-radius:10px;overflow:hidden;background:color-mix(in srgb,var(--fg) 13%,var(--bg))}
.x .ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:fade-in-photo 2.4s -1.6s infinite}
.x .wait{position:absolute;left:50%;top:50%;translate:-50%;display:grid;justify-items:center;gap:5px;font-size:12px;white-space:nowrap;animation:fade-in-wait 2.4s -1.6s infinite}
@keyframes fade-in-wait{0%{opacity:1}32%{opacity:0}82%{opacity:0}90%,100%{opacity:1}}
.x .wait svg{width:22px;height:22px}
.x .note{position:absolute;left:14px;top:52px;font-size:12px}
@keyframes fade-in-photo{0%{opacity:0}32%{opacity:1}68%{opacity:1}84%,100%{opacity:0}}`,
        html: () => '<div class="ph"><div class="wait">' + SVG(ICON.image) + '<span>加载封面图</span></div><img src="' + VC.img('lake') + '" alt="湖面的日出"></div>' +
          '<div class="note">淡入 640ms</div>',
      },
    ],
  });

  /* ---------- 滑入 ---------- */
  TERMS.push({
    id: 'slide-in', zh: '滑入', en: 'Slide In', desc: '滑动进入',
    demos: [
      {
        label: '侧栏', size: 'w',
        css: `.x .page{position:absolute;inset:12px 12px 34px;border-radius:10px;overflow:hidden;background:color-mix(in srgb,var(--fg) 9%,var(--bg))}
.x .page .bar{height:24px;display:flex;align-items:center;gap:5px;padding:0 10px;background:color-mix(in srgb,var(--fg) 7%,transparent)}
.x .page .bar i{width:6px;height:6px;border-radius:50%;background:color-mix(in srgb,var(--fg) 45%,transparent)}
.x .art{position:absolute;border-radius:7px}
.x .a1{left:46%;top:34%;width:22%;height:40%;background:color-mix(in srgb,var(--fg) 30%,transparent)}
.x .a2{left:72%;top:48%;width:15%;height:26%;background:color-mix(in srgb,var(--fg) 16%,transparent)}
.x .scrim{position:absolute;inset:12px 12px 34px;border-radius:10px;background:color-mix(in srgb,var(--ink) 40%,transparent);opacity:0;animation:slide-in-scrim 2.2s infinite}
.x .side{position:absolute;left:12px;top:12px;bottom:36px;width:152px;padding:10px 8px;display:grid;gap:2px;align-content:center;border-radius:10px;background:var(--paper);color:var(--ink);box-shadow:0 10px 26px rgb(0 0 0 / .22);transform:translateX(calc(-100% - 14px));animation:slide-in-side 2.2s cubic-bezier(.2,.8,.2,1) infinite}
.x .side a{display:flex;align-items:center;gap:9px;height:22px;padding:0 8px;border-radius:7px;font-size:12px;font-weight:700;text-decoration:none;white-space:nowrap}
.x .side a.on{background:color-mix(in srgb,var(--ink) 9%,var(--paper));font-weight:800}
.x .side svg{width:14px;height:14px;stroke-width:2.2}
@keyframes slide-in-side{0%{transform:translateX(calc(-100% - 14px))}22%{transform:translateX(0)}62%{transform:translateX(0)}88%,100%{transform:translateX(calc(-100% - 14px))}}
@keyframes slide-in-scrim{0%{opacity:0}22%{opacity:1}62%{opacity:1}88%,100%{opacity:0}}`,
        html: '<div class="page"><div class="bar"><i></i><i></i><i></i></div><span class="art a1"></span><span class="art a2"></span></div>' +
          '<div class="scrim"></div>' +
          '<div class="side">' + [['home', '首页', 1], ['layers', '素材库', 0], ['star', '收藏', 0]].map((a) => '<a class="' + (a[2] ? 'on' : '') + '">' + SVG(ICON[a[0]]) + a[1] + '</a>').join('') + '</div>',
      }, {
        /* 新卡片从底部滑上来,把上面的卡片依次顶上去 */
        label: '动态信息流', size: 'h',
        css: `.x .feed{position:absolute;left:14px;right:14px;top:12px;height:76px;overflow:hidden;-webkit-mask-image:linear-gradient(transparent,#000 12px);mask-image:linear-gradient(transparent,#000 12px)}
.x .feed .it{position:absolute;left:0;right:0;height:22px;display:flex;align-items:center;gap:7px;padding:0 10px 0 3px;border-radius:99px;background:var(--paper);color:var(--ink);box-shadow:0 2px 6px rgb(0 0 0 / .14);will-change:transform}
.x .feed .it i{width:16px;height:16px;border-radius:50%;flex:none;display:grid;place-items:center;background:color-mix(in srgb,var(--ink) 78%,var(--paper));color:var(--paper);font-size:12px;font-weight:800;font-style:normal;line-height:1}
.x .feed .it b{font-size:12px;font-weight:800;white-space:nowrap}
.x .feed .it span{font-size:12px;color:color-mix(in srgb,var(--ink) 70%,var(--paper));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`,
        html: '<div class="feed">' + [['宋', '宋雨晴', '上传了登录页'], ['陈', '陈默', '更新了组件库'], ['林', '林小满', '评审了首页改版'], ['周', '周远', '新建了画板']]
          .map((a) => '<div class="it"><i>' + a[0] + '</i><b>' + a[1] + '</b><span>' + a[2] + '</span></div>').join('') + '</div>',
        js(root, api) {
          const its = api.qa('.it'), STEP = 1, ROW = 27;
          api.tick((t) => {
            const n = Math.floor(t / STEP), k = easeOut(seg(t / STEP - n, 0, 0.5));
            its.forEach((el, j) => {
              const slot = ((j - n) % its.length + its.length) % its.length;
              el.style.transform = 'translateY(' + ((slot - k) * ROW).toFixed(2) + 'px)';
            });
          });
        },
      }, {
        label: 'toast', size: 'h',
        css: `.x .toast{position:absolute;right:12px;top:50px;display:flex;align-items:center;gap:7px;height:32px;padding:0 13px 0 10px;border-radius:99px;background:var(--paper);color:var(--ink);font-size:12px;font-weight:700;white-space:nowrap;box-shadow:0 8px 20px rgb(0 0 0 / .2);transform:translateX(calc(100% + 14px));animation:slide-in-toast 2s cubic-bezier(.2,.8,.2,1) infinite}
.x .toast svg{width:15px;height:15px;stroke-width:3}
.x .note{position:absolute;left:14px;top:61px;font-size:12px}
@keyframes slide-in-toast{0%{transform:translateX(calc(100% + 14px))}24%{transform:translateX(0)}64%{transform:translateX(0)}90%,100%{transform:translateX(calc(100% + 14px))}}`,
        html: '<div class="note">480ms</div><div class="toast">' + SVG(ICON.check) + '已保存</div>',
      },
    ],
  });

  /* ---------- 缩放动画 ---------- */
  TERMS.push({
    id: 'scale', zh: '缩放动画', en: 'Scale Animation', desc: '大小变化',
    demos: [
      {
        /* 按下时立刻缩小,松手用带弹性的曲线弹回原大小 */
        label: '图标按钮', size: 'h', how: 'press',
        ghost: { period: 3400, at: (u, w, h) => [w / 2, h * 0.43], down: (u) => (u > 0.2 && u < 0.28) || (u > 0.46 && u < 0.54) },
        css: `.x{display:grid;place-items:center;padding-bottom:18px}
.x .btn{display:grid;place-items:center;width:54px;height:54px;border:0;border-radius:19px;background:var(--fg);color:var(--bg);cursor:pointer;transition:transform .6s cubic-bezier(.2,1.7,.4,1),box-shadow .6s cubic-bezier(.2,1.7,.4,1);box-shadow:0 7px 0 color-mix(in srgb,var(--fg) 62%,var(--bg))}
.x .btn svg{width:26px;height:26px}
.x.down .btn{transform:scale(.8);transition:transform .1s ease-out,box-shadow .1s ease-out;box-shadow:0 2px 0 color-mix(in srgb,var(--fg) 62%,var(--bg))}
.x .note{position:absolute;right:12px;bottom:9px;font-size:12px}`,
        html: '<button class="btn" type="button" aria-label="收藏">' + SVG(ICON.heart) + '</button><div class="note">按下 0.8×</div>',
        js(root, api) {
          const down = (e) => { if (e.target.closest('.btn')) root.classList.add('down'); };
          const up = () => root.classList.remove('down');
          api.on(api.root, 'pointerdown', down);
          api.on(api.root, 'pointerup', up);
          api.on(api.root, 'pointerleave', up);
          api.on(api.root, 'pointercancel', up);
        },
      }, {
        label: '呼吸的圆点', size: 'h',
        css: `.x .live{position:absolute;left:50%;top:46px;translate:-50%;display:flex;align-items:center;gap:22px}
.x .dot{position:relative;width:18px;height:18px;border-radius:50%;background:var(--fg);animation:scale-breathe 1.8s ease-in-out infinite}
.x .dot::before,.x .dot::after{content:"";position:absolute;inset:0;border-radius:50%;border:1.5px solid var(--fg);animation:scale-ring 1.8s ease-out infinite}
.x .dot::after{animation-delay:-.9s}
.x .live span{font-size:13px;font-weight:800;white-space:nowrap}
.x .note{position:absolute;right:12px;bottom:9px;font-size:12px}
@keyframes scale-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.5)}}
@keyframes scale-ring{0%{transform:scale(1);opacity:.85}100%{transform:scale(2.8);opacity:0}}`,
        html: '<div class="live"><span class="dot"></span><span>正在录制</span></div><div class="note">1 → 1.5×</div>',
      }, {
        /* 对话框从 0.8 放大到 1,同时淡入;后面的画面磨砂压暗 */
        label: '对话框', size: 't',
        css: `.x .app{position:absolute;inset:12px;border-radius:12px;overflow:hidden;background:color-mix(in srgb,var(--fg) 9%,var(--bg))}
.x .app .bar{height:28px;display:flex;align-items:center;gap:7px;padding:0 12px;font-size:12px;font-weight:700}
.x .app .bar::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--acc)}
.x .app .bar::after{content:"";flex:1;height:5px;border-radius:3px;background:color-mix(in srgb,var(--fg) 14%,transparent)}
.x .layers{position:absolute;left:0;top:28px;bottom:0;width:27%;padding:8px 7px;display:grid;gap:4px;align-content:start;background:color-mix(in srgb,var(--fg) 6%,transparent)}
.x .layers span{height:18px;padding-left:15px;border-radius:5px;font-size:12px;line-height:18px;white-space:nowrap;color:color-mix(in srgb,var(--fg) 80%,transparent);background:linear-gradient(90deg,transparent 4px,color-mix(in srgb,var(--fg) 9%,transparent) 4px)}
.x .layers span.on{color:var(--fg);font-weight:700;background:linear-gradient(90deg,transparent 4px,color-mix(in srgb,var(--fg) 22%,transparent) 4px)}
.x .sel{position:absolute;left:44%;top:31%;width:27%;height:47%;border:1.5px dashed var(--fg);border-radius:12px}
.x .sel::before,.x .sel::after{content:"";position:absolute;width:6px;height:6px;border-radius:2px;background:var(--fg)}
.x .sel::before{left:-3.5px;top:-3.5px}.x .sel::after{right:-3.5px;bottom:-3.5px}
.x .sh{position:absolute;border-radius:9px}
.x .s1{left:34%;top:27%;width:8%;height:20%;background:var(--b2)}
.x .s2{left:47%;top:37%;width:21%;height:36%;border-radius:50%;background:color-mix(in srgb,var(--fg) 42%,transparent)}
.x .s3{left:77%;top:25%;width:13%;height:20%;background:color-mix(in srgb,var(--fg) 20%,transparent)}
.x .s4{left:76%;top:56%;width:14%;height:5%;border-radius:4px;background:color-mix(in srgb,var(--fg) 20%,transparent)}
.x .veil{position:absolute;inset:0;background:color-mix(in srgb,var(--bg) 28%,transparent);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);opacity:0;animation:scale-veil 2.4s infinite}
.x .dlg{position:absolute;left:50%;top:47%;translate:-50% -50%;width:min(236px,70cqw);padding:16px 16px 13px;border-radius:16px;background:var(--paper);color:var(--ink);box-shadow:0 18px 44px rgb(0 0 0 / .3);opacity:0;transform:scale(.8);animation:scale-open 2.4s cubic-bezier(.2,.9,.3,1.15) infinite}
.x .dlg h4{font-size:14px;font-weight:800;line-height:1.4}
.x .dlg p{margin-top:4px;font-size:12px;line-height:1.55;color:color-mix(in srgb,var(--ink) 72%,var(--paper))}
.x .dlg .btns{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
.x .dlg button{height:30px;padding:0 13px;border:0;border-radius:9px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;background:color-mix(in srgb,var(--ink) 9%,var(--paper));color:var(--ink)}
.x .dlg button.pri{background:var(--ink);color:var(--paper)}
.x .note{position:absolute;right:13px;bottom:10px;font-size:12px;z-index:2}
@keyframes scale-open{0%{opacity:0;transform:scale(.8)}22%{opacity:1;transform:scale(1)}58%{opacity:1;transform:scale(1)}80%,100%{opacity:0;transform:scale(.8)}}
@keyframes scale-veil{0%{opacity:0}22%{opacity:1}58%{opacity:1}80%,100%{opacity:0}}`,
        html: '<div class="app"><div class="bar">未命名画板</div><div class="layers"><span>顶部导航</span><span class="on">背景光效</span><span>主按钮</span></div>' +
          '<span class="sh s1"></span><span class="sh s2"></span><span class="sh s3"></span><span class="sh s4"></span><span class="sel"></span></div>' +
          '<div class="veil"></div><div class="dlg"><h4>删除图层?</h4><p>「背景光效」会从画布移除,这一步可以撤销。</p>' +
          '<div class="btns"><button type="button">取消</button><button class="pri" type="button">删除</button></div></div>' +
          '<div class="note">缩放 0.8 → 1</div>',
      },
    ],
  });

  /* ---------- 变形 ---------- */
  TERMS.push({
    id: 'morphing', zh: '变形', en: 'Morphing', desc: '形状转换',
    demos: [
      {
        label: '圆与方', size: 'q',
        css: `.x .shape{position:absolute;left:50%;top:47px;translate:-50%;width:54px;height:54px;background:var(--fg);animation:morphing-radius 2.5s ease-in-out infinite}
.x .lab{position:absolute;left:0;right:0;top:10px;text-align:center;font-size:12px;white-space:nowrap}
@keyframes morphing-radius{0%,36%{border-radius:50%;background:var(--fg);box-shadow:0 0 0 rgb(0 0 0 / 0)}56%,76%{border-radius:6px;background:var(--paper);box-shadow:0 6px 16px rgb(0 0 0 / .22)}}`,
        html: '<div class="lab">border-radius</div><div class="shape"></div>',
      }, {
        /* 整体转 45 度:加号变叉号,像「展开 / 收起」按钮 */
        label: '加号与叉号', size: 'q',
        css: `.x .plus{position:absolute;left:50%;top:47px;translate:-50%;width:50px;height:50px;border-radius:50%;background:var(--fg);animation:morphing-turn 2.5s ease-in-out infinite}
.x .plus::before,.x .plus::after{content:"";position:absolute;left:50%;top:50%;translate:-50% -50%;border-radius:2px;background:var(--bg)}
.x .plus::before{width:24px;height:3px}
.x .plus::after{width:3px;height:24px}
.x .lab{position:absolute;left:0;right:0;top:10px;text-align:center;font-size:12px;white-space:nowrap}
@keyframes morphing-turn{0%,36%{rotate:0deg}56%,76%{rotate:45deg}}`,
        html: '<div class="lab">rotate(45deg)</div><div class="plus"></div>',
      }, {
        /* 两条 SVG 路径的指令结构相同(4 段三次曲线),逐个数字插值就能连续变形 */
        label: '水滴形', size: 'q',
        css: `.x .drop{position:absolute;left:50%;top:42px;translate:-50%;width:62px;height:62px;overflow:visible;display:block}
.x .drop path{fill:var(--fg)}
.x .drop .hl{fill:var(--paper);opacity:.5}
.x .lab{position:absolute;left:0;right:0;top:10px;text-align:center;font-size:12px;white-space:nowrap}`,
        html: '<div class="lab">SVG path</div><svg class="drop" viewBox="0 0 60 60" aria-hidden="true"><path/><ellipse class="hl" cx="21" cy="39" rx="4" ry="6.5" transform="rotate(28 21 39)"/></svg>',
        js(root, api) {
          const A = 'M30 4 C46.2 4 56 14.8 56 30 C56 45.2 46.2 56 30 56 C13.8 56 4 45.2 4 30 C4 14.8 13.8 4 30 4 Z';
          const B = 'M30 4 C30 4 11 27 11 40 C11 51.6 19.6 56 30 56 C40.4 56 49 51.6 49 40 C49 27 30 4 30 4 Z';
          const shell = A.replace(/-?[\d.]+/g, '#'), a = A.match(/-?[\d.]+/g), b = B.match(/-?[\d.]+/g);
          const path = api.q('path');
          api.tick((t) => {
            const lt = t % 2.8, k = lt < 0.9 ? 0 : lt < 1.4 ? easeInOut((lt - 0.9) / 0.5) : lt < 2 ? 1 : 1 - easeInOut((lt - 2) / 0.5);
            let i = 0;
            path.setAttribute('d', shell.replace(/#/g, () => lerp(+a[i], +b[i++], k).toFixed(2)));
          });
        },
      },
    ],
  });

  /* ---------- 共享元素转场 ---------- */
  const sharedJS = (a, b, period) => (root, api) => {
    api.tick((t) => { const lt = t % period; root.classList.toggle('on', lt > a && lt < b); });
  };
  TERMS.push({
    id: 'shared-element', zh: '共享元素转场', en: 'Shared Element Transition', desc: '关联视图',
    demos: [
      {
        /* 同一个头像 DOM:在列表里属于卡片,进入详情后飞到顶栏;两边的文字各自淡入淡出 */
        label: '头像飞入顶栏', size: 'h',
        css: `.x .top{position:absolute;left:12px;right:12px;top:12px;height:30px;padding:0 8px 0 34px;display:flex;align-items:center;justify-content:space-between;border-radius:9px;background:var(--paper);color:var(--ink)}
.x .t1,.x .t2{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;white-space:nowrap;transition:opacity .3s ease}
.x .t2 b{padding:2px 8px;border-radius:99px;background:var(--ink);color:var(--paper);font-size:12px;font-weight:700}
.x .t2{opacity:0}
.x.on .t1{opacity:0}
.x.on .t2{opacity:1;transition:opacity .35s ease .25s}
.x .card{position:absolute;left:20px;right:20px;top:56px;height:46px;padding-top:22px;text-align:center;border-radius:12px;background:var(--paper);color:var(--ink);box-shadow:0 6px 16px rgb(0 0 0 / .16);font-size:12px;white-space:nowrap;transition:opacity .35s ease,transform .5s ease}
.x .card b{font-weight:800;margin-right:6px}
.x .card span{color:color-mix(in srgb,var(--ink) 70%,var(--paper))}
.x.on .card{opacity:0;transform:scale(.94)}
.x .ava{position:absolute;left:50%;top:36px;width:40px;height:40px;margin-left:-20px;z-index:3;display:grid;place-items:center;border-radius:50%;background:var(--acc);color:var(--ink);border:2px solid var(--paper);font-size:12px;font-weight:800;line-height:1;
 transition:left .6s cubic-bezier(.2,.8,.2,1),top .6s cubic-bezier(.2,.8,.2,1),width .6s cubic-bezier(.2,.8,.2,1),height .6s cubic-bezier(.2,.8,.2,1),margin .6s cubic-bezier(.2,.8,.2,1)}
.x.on .ava{left:13px;top:16px;width:22px;height:22px;margin-left:0}`,
        html: '<div class="top"><span class="t1">团队</span><span class="t2">林小满<b>关注</b></span></div>' +
          '<div class="card"><b>林小满</b><span>交互设计师</span></div><div class="ava">林</div>',
        js: sharedJS(1, 2.3, 3.4),
      }, {
        /* 小卡片原地展开成对话框:容器是同一个元素,展开后多出来的内容再淡入 */
        label: '卡片展开成对话框', size: 'h',
        css: `.x .box{position:absolute;left:25%;right:25%;top:40px;height:46px;padding:14px 12px 0;border-radius:14px;background:var(--paper);color:var(--ink);box-shadow:0 8px 22px rgb(0 0 0 / .2);overflow:hidden;white-space:nowrap;
 transition:left .6s cubic-bezier(.2,.8,.2,1),right .6s cubic-bezier(.2,.8,.2,1),top .6s cubic-bezier(.2,.8,.2,1),height .6s cubic-bezier(.2,.8,.2,1)}
.x.on .box{left:12px;right:12px;top:14px;height:82px}
.x .box h4{font-size:13px;font-weight:800;line-height:1.4}
.x .more{opacity:0;transition:opacity .25s ease}
.x.on .more{opacity:1;transition:opacity .35s ease .25s}
.x .more p{margin-top:3px;font-size:12px;line-height:1.5;white-space:normal;color:color-mix(in srgb,var(--ink) 72%,var(--paper))}
.x .more .btns{display:flex;gap:6px;margin-top:7px}
.x .more button{height:24px;padding:0 10px;border:0;border-radius:7px;font:inherit;font-size:12px;font-weight:700;background:color-mix(in srgb,var(--ink) 9%,var(--paper));color:var(--ink)}
.x .more button.pri{background:var(--ink);color:var(--paper)}`,
        html: '<div class="box"><h4>评审邀请</h4><div class="more"><p>「首页改版」等你提意见</p>' +
          '<div class="btns"><button type="button">稍后</button><button class="pri" type="button">去评审</button></div></div></div>',
        js: sharedJS(0.9, 2.3, 3.4),
      }, {
        /* 列表里的缩略图就是详情页的主图:同一个元素连续地放大、移位,圆角同时变没 */
        label: '缩略图放大成主图', size: 't',
        css: `.x .hero{position:absolute;left:16px;top:66px;width:76px;height:76px;border-radius:12px;overflow:hidden;z-index:2;box-shadow:0 6px 16px rgb(0 0 0 / .24);
 transition:left .65s cubic-bezier(.2,.8,.2,1),top .65s cubic-bezier(.2,.8,.2,1),width .65s cubic-bezier(.2,.8,.2,1),height .65s cubic-bezier(.2,.8,.2,1),border-radius .65s cubic-bezier(.2,.8,.2,1)}
.x.on .hero{left:0;top:0;width:100%;height:55%;border-radius:0}
.x .hero img{display:block;width:100%;height:100%;object-fit:cover}
.x .cap{position:absolute;left:16px;top:18px;font-size:13px;font-weight:800;transition:opacity .3s ease}
.x.on .cap{opacity:0}
.x .row{position:absolute;left:16px;right:16px;height:40px;margin-top:12px;padding:0 10px 0 56px;display:flex;flex-direction:column;justify-content:center;border-radius:10px;background:var(--paper);color:var(--ink);transition:opacity .35s ease,transform .5s ease}
.x .row b{font-size:12px;font-weight:800;line-height:1.35}
.x .row span{font-size:12px;line-height:1.35;color:color-mix(in srgb,var(--ink) 70%,var(--paper))}
.x.on .row{opacity:0;transform:translateY(-8px)}
.x .r1{top:142px}.x .r2{top:194px}
.x .meta{position:absolute;left:16px;right:16px;top:calc(55% + 16px);opacity:0;transition:opacity .3s ease}
.x.on .meta{opacity:1;transition:opacity .4s ease .3s}
.x .meta h4{font-size:15px;font-weight:900;line-height:1.3}
.x .meta p{margin-top:3px;font-size:12px;line-height:1.5;color:color-mix(in srgb,var(--fg) 84%,transparent)}
.x .meta div{display:flex;gap:6px;margin-top:8px}
.x .meta i{padding:2px 8px;border-radius:99px;font-size:12px;font-style:normal;background:color-mix(in srgb,var(--fg) 16%,transparent)}`,
        html: () => '<div class="cap">最近上传</div>' +
          '<div class="hero"><img src="' + VC.img('lake') + '" alt="山间湖面的日出"></div>' +
          '<div class="row r1"><b>山谷湖面</b><span>今天</span></div><div class="row r2"><b>组件库封面</b><span>上周</span></div>' +
          '<div class="meta"><h4>山谷湖面</h4><p>日出时分的山间湖泊,适合做首页头图。</p><div><i>横版</i><i>已加入收藏</i></div></div>',
        js: sharedJS(0.85, 2.3, 3.3),
      },
    ],
  });

  /* ---------- FLIP 动画 ---------- */
  TERMS.push({
    id: 'flip', zh: 'FLIP 动画', en: 'FLIP Animation', desc: '平滑的布局变化',
    demos: [
      {
        /* 真的按 First-Last-Invert-Play 来:切换 class 改布局,量前后位置,反向变换后再过渡回 0 */
        label: '网格与列表', size: 't',
        css: `.x .wrap{position:absolute;left:14px;right:14px;top:14px;height:226px;display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:86px;gap:8px;align-content:center}
.x.list .wrap{grid-template-columns:1fr;grid-auto-rows:31px;align-content:space-between}
.x .it{position:relative;overflow:hidden;border-radius:10px;background:color-mix(in srgb,var(--fg) 10%,var(--bg));transform-origin:0 0;will-change:transform}
.x .in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;transform-origin:0 0;white-space:nowrap}
.x.list .in{flex-direction:row;justify-content:flex-start;padding:0 8px;gap:9px}
.x .th{width:30px;height:30px;border-radius:9px;flex:none;display:grid;place-items:center;background:var(--fg);color:var(--bg);transition:width .3s ease,height .3s ease,border-radius .3s ease}
.x.list .th{width:20px;height:20px;border-radius:6px}
.x .th svg{width:16px;height:16px;stroke-width:2.2}
.x.list .th svg{width:13px;height:13px}
.x .it:nth-child(even) .th{background:var(--paper);color:var(--ink)}
.x .in b{font-size:12px;font-weight:800}
.x .in span{font-size:12px;color:color-mix(in srgb,var(--fg) 72%,transparent);opacity:0;transition:opacity .3s ease}
.x.list .in span{opacity:1;transition:opacity .35s ease .2s}
.x .note{position:absolute;right:14px;bottom:10px;font-size:12px;opacity:.85}`,
        html: '<div class="wrap">' + [['grid', '首页改版', '网站'], ['layers', '组件库', '按钮与表单'], ['star', '收藏', '灵感参考'], ['image', '切图', '首页 2x'], ['bell', '通知', '评审提醒'], ['search', '搜索记录', '玻璃拟态']]
          .map((a) => '<div class="it"><div class="in"><i class="th">' + SVG(ICON[a[0]]) + '</i><b>' + a[1] + '</b><span>' + a[2] + '</span></div></div>').join('') + '</div>' +
          '<div class="note">网格 ⇄ 列表</div>',
        js(root, api) {
          const its = api.qa('.it');
          let list = false, prev = 0;
          api.tick((t) => {
            const lt = t % 2.9, next = lt > 1.2 && lt < 2.45;
            if (next !== list && lt >= prev) { list = next; flip(api, its, () => root.classList.toggle('list', list), 520, (i) => i * 28); }
            prev = lt;
          });
        },
      }, {
        label: '重新排序', size: 'h',
        css: `.x .list{position:absolute;left:14px;right:14px;top:14px;height:90px}
.x .it{position:absolute;left:0;right:0;height:26px;will-change:transform}
.x .it:nth-child(1){top:0}.x .it:nth-child(2){top:32px}.x .it:nth-child(3){top:64px}
.x .in{position:absolute;inset:0;display:flex;align-items:center;gap:8px;padding:0 9px;border-radius:8px;background:var(--paper);color:var(--ink);box-shadow:0 2px 7px rgb(0 0 0 / .14);font-size:12px;font-weight:700;transform-origin:0 0}
.x .in svg{width:14px;height:14px;color:color-mix(in srgb,var(--ink) 45%,var(--paper));stroke-width:2.6}
.x .in em{margin-left:auto;font-style:normal;padding:1px 7px;border-radius:99px;font-size:12px;font-weight:700;background:var(--ink);color:var(--paper);opacity:0;transition:opacity .12s ease}
.x .it:nth-child(1) .in em{opacity:1;transition:opacity .2s ease .32s}
.x .note{position:absolute;right:14px;top:112px;font-size:12px;opacity:.85}`,
        html: '<div class="list">' + ['首页改版', '登录页', '组件库'].map((n) => '<div class="it"><div class="in">' + SVG(ICON.grip) + n + '<em>置顶</em></div></div>').join('') + '</div>' +
          '<div class="note">末尾移到最前</div>',
        js(root, api) {
          const box = api.q('.list'), its = api.qa('.it');
          let prev = 0;
          api.tick((t) => {
            const lt = t % 1.5;
            if (lt < prev) flip(api, its, () => box.prepend(box.lastElementChild), 520, (i) => i * 40);
            prev = lt;
          });
        },
      }, {
        /* 手风琴:改的是 flex 份数,量前后宽度后用横向缩放过渡 */
        label: '手风琴', size: 'h',
        css: `.x .acc{position:absolute;left:14px;right:14px;top:20px;height:80px;display:flex;gap:5px}
.x .p{position:relative;flex:1;overflow:hidden;border-radius:10px;background:color-mix(in srgb,var(--fg) 14%,var(--bg));transform-origin:0 0;will-change:transform;transition:background .3s ease}
.x .p.on{flex:2.8;background:var(--fg)}
.x .pin{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:7px;transform-origin:0 0;color:var(--fg);white-space:nowrap}
.x .p.on .pin{color:var(--bg)}
.x .pin svg{width:18px;height:18px;flex:none}
.x .pin span{display:none;font-size:12px;font-weight:800}
.x .p.on .pin span{display:block}
.x .note{position:absolute;right:14px;top:112px;font-size:12px;opacity:.85}`,
        html: '<div class="acc">' + [['home', '首页'], ['search', '搜索'], ['star', '收藏'], ['layers', '图库']].map((a, i) =>
          '<div class="p' + (i ? '' : ' on') + '"><div class="pin">' + SVG(ICON[a[0]]) + '<span>' + a[1] + '</span></div></div>').join('') + '</div>' +
          '<div class="note">展开时推开邻居</div>',
        js(root, api) {
          const ps = api.qa('.p');
          let cur = 0, prev = 0;
          api.tick((t) => {
            const lt = t % 1.25;
            if (lt < prev) { cur = (cur + 1) % ps.length; flip(api, ps, () => ps.forEach((el, i) => el.classList.toggle('on', i === cur)), 560); }
            prev = lt;
          });
        },
      },
    ],
  });

  /* ---------- 过冲 ---------- */
  TERMS.push({
    id: 'overshoot', zh: '过冲', en: 'Overshoot', desc: '运动超出目标位置',
    demos: [
      {
        /* 同一段位移:上面的小球到达终点就停,下面的冲过竖线再退回来 */
        label: '滑块', size: 'h',
        css: `.x .lab{position:absolute;left:14px;font-size:12px;white-space:nowrap}
.x .s{position:absolute;left:14px;right:14px;height:12px}
.x .s1{top:38px}.x .s2{top:90px}
.x .s::before{content:"";position:absolute;left:0;right:0;top:5px;height:2px;border-radius:1px;background:color-mix(in srgb,var(--fg) 26%,transparent)}
.x .end{position:absolute;left:78%;top:-5px;bottom:-5px;width:2px;border-radius:1px;background:color-mix(in srgb,var(--fg) 62%,transparent)}
.x .fill{position:absolute;left:0;top:5px;height:2px;border-radius:1px;background:var(--fg);animation:overshoot-fill 1.8s infinite}
.x .knob{position:absolute;left:0;top:6px;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--paper);box-shadow:0 0 0 1.5px var(--fg),0 2px 5px rgb(0 0 0 / .25);animation:overshoot-knob 1.8s infinite}
.x .plain .fill,.x .plain .knob{animation-timing-function:cubic-bezier(0,0,.2,1)}
.x .back .fill,.x .back .knob{animation-timing-function:cubic-bezier(.34,1.56,.64,1)}
@keyframes overshoot-knob{0%{left:0;opacity:0}10%{left:0;opacity:1}50%,90%{left:78%;opacity:1}100%{left:78%;opacity:0}}
@keyframes overshoot-fill{0%{width:0;opacity:0}10%{width:0;opacity:1}50%,90%{width:78%;opacity:1}100%{width:78%;opacity:0}}`,
        html: '<span class="lab" style="top:16px">ease-out</span><div class="s s1 plain"><span class="end"></span><span class="fill"></span><span class="knob"></span></div>' +
          '<span class="lab" style="top:68px">ease-out-back</span><div class="s s2 back"><span class="end"></span><span class="fill"></span><span class="knob"></span></div>',
      }, {
        /* 虚线圈是终点:过冲的圆钮会冲出虚线圈再落回来 */
        label: '开关', size: 'h',
        css: `.x .t{position:absolute;left:14px;right:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;white-space:nowrap}
.x .t1{top:32px}.x .t2{top:78px}
.x .sw{position:relative;width:62px;height:26px;flex:none;border-radius:99px;background:color-mix(in srgb,var(--fg) 22%,transparent)}
.x .sw::after{content:"";position:absolute;left:33px;top:2px;width:22px;height:22px;border-radius:50%;border:1.5px dashed color-mix(in srgb,var(--fg) 58%,transparent)}
.x .sw i{position:absolute;left:2px;top:2px;width:22px;height:22px;border-radius:50%;background:var(--fg);animation:overshoot-toggle 1.8s infinite}
.x .plain i{animation-timing-function:cubic-bezier(0,0,.2,1)}
.x .back i{animation-timing-function:cubic-bezier(.34,1.9,.64,1)}
@keyframes overshoot-toggle{0%{left:2px;opacity:0}10%{left:2px;opacity:1}50%,90%{left:33px;opacity:1}100%{left:33px;opacity:0}}`,
        html: '<div class="t t1 plain"><span>ease-out</span><span class="sw"><i></i></span></div>' +
          '<div class="t t2 back"><span>ease-out-back</span><span class="sw"><i></i></span></div>',
      }, {
        label: '页面指示器', size: 'w',
        css: `.x .lab{position:absolute;left:14px;font-size:12px;line-height:10px;white-space:nowrap}
.x .l1{top:44px}.x .l2{top:84px}
.x .pg{position:absolute;left:118px;height:10px}
.x .pg1{top:44px}.x .pg2{top:84px}
.x .pg i{position:absolute;top:1px;width:8px;height:8px;border-radius:50%;background:color-mix(in srgb,var(--fg) 32%,transparent)}
.x .pill{position:absolute;left:0;top:0;width:20px;height:10px;border-radius:99px;background:var(--fg);animation:overshoot-pill 3.6s infinite}
.x .plain .pill{animation-timing-function:cubic-bezier(0,0,.2,1)}
.x .back .pill{animation-timing-function:cubic-bezier(.34,1.56,.64,1)}
@keyframes overshoot-pill{0%{transform:translateX(0);opacity:0}6%{transform:translateX(0);opacity:1}17%,28%{transform:translateX(30px)}39%,50%{transform:translateX(60px)}61%,72%{transform:translateX(90px)}83%,93%{transform:translateX(120px);opacity:1}100%{transform:translateX(120px);opacity:0}}`,
        html: ['<span class="lab l1">ease-out</span>', '<span class="lab l2">ease-out-back</span>'].join('') +
          ['pg1 plain', 'pg2 back'].map((c) => '<div class="pg ' + c + '">' + [0, 30, 60, 90, 120].map((x) => '<i style="left:' + x + 'px"></i>').join('') + '<span class="pill"></span></div>').join(''),
      },
    ],
  });

  /* ---------- 顿帧 ---------- */
  const rrect = (c, x, y, w, h, r) => {
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  };
  /* 从 (x, y) 向外放射的撞击线,a0–a1 是角度范围(弧度) */
  function burst(c, x, y, n, r0, r1, a0, a1, color, w) {
    c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * (i / (n - 1)), k = i % 2 ? 0.74 : 1;
      c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      c.lineTo(x + Math.cos(a) * r1 * k, y + Math.sin(a) * r1 * k);
    }
    c.stroke();
  }
  const GLOVE = new Path2D('M-30 -15 L-6 -15 C14 -21 31 -13 33 -1 C34 11 23 20 9 20 C0 20 -9 15 -15 9 L-30 9 Z');
  const glove = (c, x, col, cuff) => {
    c.save(); c.translate(x, 64);
    rrect(c, -38, -17, 11, 34, 3); c.fillStyle = cuff; c.fill();
    c.fillStyle = col; c.fill(GLOVE);
    c.beginPath(); c.ellipse(7, 16, 10.5, 7, -0.3, 0, 6.283); c.fill();
    c.strokeStyle = cuff; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-12, 9); c.quadraticCurveTo(-2, 14, 6, 10); c.stroke();
    c.restore();
  };
  const smearCSS = `.x canvas{position:absolute;inset:0;width:100%;height:100%}
.x .note{position:absolute;right:12px;bottom:9px;font-size:12px}`;
  TERMS.push({
    id: 'smear-frame', zh: '顿帧', en: 'Smear Frame', desc: '撞击时的停顿',
    demos: [
      {
        /* 出拳只用 80ms,命中的一瞬连同一串拉长的残影一起停住 140ms,再收回 */
        label: '拳头击中', size: 'w',
        css: smearCSS,
        html: '<canvas></canvas><div class="note">停顿 140ms</div>',
        js(root, api) {
          canvas(api, (c, t, dt, W) => {
            const lt = t % 2.7, fg = api.var('--fg'), paper = api.var('--paper'), ink = api.var('--ink');
            const cy = 64, tx = W - 104, rest = 64, hit = tx - 36;
            let x = rest, smear = 0, pow = 0;
            if (lt < 0.7) x = rest - 12 * easeInOut(seg(lt, 0.45, 0.7));
            else if (lt < 0.78) { x = lerp(rest - 12, hit, (lt - 0.7) / 0.08); smear = 1; }
            else if (lt < 0.92) { x = hit; smear = 1; pow = 1; }
            else if (lt < 1.2) { x = lerp(hit, rest - 4, easeOut(seg(lt, 0.92, 1.2))); smear = 1 - seg(lt, 0.92, 1.18); pow = 1 - seg(lt, 0.92, 1.14); }
            else x = lerp(rest - 4, rest, easeInOut(seg(lt, 1.2, 1.5)));
            const fly = easeOut(seg(lt, 0.92, 1.3)) * (1 - easeInOut(seg(lt, 1.7, 2.1)));
            /* 靶子和握它的手臂:被击中后飞出去,再从右边回来 */
            c.save();
            c.translate(fly * (W - tx) + pow * 5, 0); c.rotate(-fly * 0.5);
            c.fillStyle = mix(fg, ink === fg ? paper : ink, 0.55); c.fillRect(tx + 20, cy - 8, W, 16);
            rrect(c, tx, cy - 28, 32, 56, 13); c.fillStyle = paper; c.fill();
            c.lineWidth = 2.5; c.strokeStyle = ink; c.stroke();
            rrect(c, tx + 9, cy - 15, 14, 30, 7); c.stroke();
            c.restore();
            /* 残影:出拳路上每隔一段留一个被拉长的拳套 */
            for (let i = 1; i <= 4; i++) {
              const gx = lerp(rest - 12, x, 1 - i * 0.17);
              c.save(); c.translate(gx, 0); c.scale(1.55, 1); c.globalAlpha = smear * 0.34 * (1 - i / 5);
              glove(c, 0, fg, fg);
              c.restore();
            }
            c.globalAlpha = smear * 0.5; c.strokeStyle = fg; c.lineWidth = 1.5; c.lineCap = 'round';
            c.beginPath();
            [cy - 12, cy, cy + 12].forEach((y) => { c.moveTo(rest + 26, y); c.lineTo(x - 26, y); });
            c.stroke();
            c.globalAlpha = 1;
            glove(c, x, fg, mix(fg, ink === fg ? paper : ink, 0.45));
            if (pow > 0) {
              const bx = tx - 8 + fly * (W - tx);
              c.globalAlpha = pow; c.fillStyle = paper;
              c.beginPath(); c.arc(bx, cy, 10 * pow, 0, 6.283); c.fill();
              burst(c, bx, cy, 7, 16, 36, Math.PI * 0.62, Math.PI * 1.38, paper, 3);
              burst(c, bx, cy, 7, 16, 36, Math.PI * 0.62, Math.PI * 1.38, ink, 1.2);
              c.globalAlpha = 1;
            }
          });
        },
      }, {
        /* 落地的一瞬被压扁并停住 140ms,同时向两侧拉出残影;弹得越高停得越久 */
        label: '弹跳的球', size: 'h',
        css: smearCSS,
        html: '<canvas></canvas><div class="note">停顿 140ms</div>',
        js(root, api) {
          canvas(api, (c, t, dt, W, H) => {
            const lt = t % 2.6, fg = api.var('--fg'), r = 12, gy = H - 28, g0 = gy - r, x = W / 2 - 8;
            let y = 26, sx = 1, sy = 1, squash = 0, speed = 0;
            const flight = (hgt, u) => { y = g0 - hgt * 4 * u * (1 - u); speed = Math.abs(4 * (1 - 2 * u)); };
            if (lt < 0.2) y = 26;
            else if (lt < 0.62) { const u = (lt - 0.2) / 0.42; y = lerp(26, g0, u * u); speed = u; }
            else if (lt < 0.76) { y = g0; squash = 1; }
            else if (lt < 1.36) flight(48, (lt - 0.76) / 0.6);
            else if (lt < 1.46) { y = g0; squash = 0.72; }
            else if (lt < 1.86) flight(15, (lt - 1.46) / 0.4);
            else y = g0;
            if (squash) { sx = 1 + 0.5 * squash; sy = 1 - 0.45 * squash; }
            else { sy = 1 + 0.38 * speed; sx = 1 - 0.24 * speed; }
            c.strokeStyle = fg; c.lineWidth = 2; c.lineCap = 'round';
            c.beginPath(); c.moveTo(14, gy); c.lineTo(W - 14, gy); c.stroke();
            c.fillStyle = fg;
            /* 下落时的竖向残影 */
            for (let i = 1; i <= 3; i++) {
              c.globalAlpha = 0.24 * speed * (1 - i / 4);
              c.beginPath(); c.ellipse(x, y - r * sy - i * 11, r * sx * 0.92, r * sy * 0.8, 0, 0, 6.283); c.fill();
            }
            /* 触地时向两侧拉出的横线 */
            c.globalAlpha = 0.7 * squash; c.lineWidth = 3;
            c.beginPath();
            [gy - 5, gy - 11].forEach((yy) => { c.moveTo(x - r * sx - 5, yy); c.lineTo(x - r * sx - 24, yy); c.moveTo(x + r * sx + 5, yy); c.lineTo(x + r * sx + 24, yy); });
            c.stroke();
            c.globalAlpha = 1;
            c.beginPath(); c.ellipse(x, squash ? gy - r * sy : y, r * sx, r * sy, 0, 0, 6.283); c.fill();
            if (squash > 0.9) burst(c, x, gy, 5, 24, 36, Math.PI * 1.1, Math.PI * 1.9, fg, 2);
          });
        },
      }, {
        /* 球拍 80ms 挥到位,拍过的扇面留成残影,在击球点停住 140ms */
        label: '挥动的球拍', size: 'h',
        css: smearCSS,
        html: '<canvas></canvas><div class="note">停顿 140ms</div>',
        js(root, api) {
          const paddle = (c, ang, px, py, col) => {
            c.save(); c.translate(px, py); c.rotate(ang);
            c.strokeStyle = col; c.lineWidth = 6; c.lineCap = 'round';
            c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -22); c.stroke();
            rrect(c, -14, -70, 28, 52, 13); c.fillStyle = col; c.fill();
            c.restore();
          };
          canvas(api, (c, t, dt, W, H) => {
            const lt = t % 2.4, fg = api.var('--fg'), paper = api.var('--paper');
            const px = 62, py = H - 24, A0 = -0.9, A1 = 0.35, A2 = 0.6;
            const cx = px + Math.sin(A1) * 46, cyy = py - Math.cos(A1) * 46;
            let ang = A0, smear = 0, pow = 0, bx = W - 14, by = 98, show = 1;
            if (lt < 0.78) { const u = lt / 0.78; bx = lerp(W - 14, cx + 9, Math.pow(u, 1.3)); by = lerp(98, cyy, u); }
            else if (lt < 0.86) { ang = lerp(A0, A1, (lt - 0.78) / 0.08); smear = 1; bx = cx + 9; by = cyy; }
            else if (lt < 1) { ang = A1; smear = 1; pow = 1; bx = cx + 9; by = cyy; }
            else if (lt < 1.7) {
              ang = lt < 1.15 ? lerp(A1, A2, easeOut((lt - 1) / 0.15)) : lerp(A2, A0, easeInOut((lt - 1.15) / 0.55));
              smear = 1 - seg(lt, 1, 1.22); pow = 1 - seg(lt, 1, 1.16);
              const u = easeOut((lt - 1) / 0.42); bx = lerp(cx + 9, W - 12, u); by = lerp(cyy, 12, u); show = 1 - seg(lt, 1.3, 1.42);
            } else { show = seg(lt, 1.9, 2.15) * 0.55; }
            for (let i = 1; i <= 5; i++) { c.globalAlpha = smear * 0.2 * (1 - i / 6); paddle(c, lerp(ang, A0, i / 6), px, py, fg); }
            c.globalAlpha = 1;
            paddle(c, ang, px, py, fg);
            if (pow > 0) {
              c.globalAlpha = pow; c.fillStyle = paper;
              c.beginPath(); c.arc(cx, cyy, 9 * pow, 0, 6.283); c.fill();
              burst(c, cx, cyy, 8, 14, 30, 0, Math.PI * 2, paper, 2.5);
              c.globalAlpha = 1;
            }
            if (show > 0) {
              c.globalAlpha = show; c.fillStyle = paper;
              c.beginPath(); c.arc(bx, by, 9, 0, 6.283); c.fill();
              if (lt >= 1 && lt < 1.3) {
                c.strokeStyle = paper; c.lineWidth = 2; c.lineCap = 'round';
                const k = seg(lt, 1, 1.3);
                c.beginPath();
                [-5, 4, 11].forEach((o) => { c.moveTo(bx - 16 - k * 30, by + o); c.lineTo(bx - 13, by + o); });
                c.stroke();
              }
              c.globalAlpha = 1;
            }
          });
        },
      },
    ],
  });

  /* ---------- 冲击帧 ---------- */
  /* 冲击帧的底:以撞击点为中心的锯齿星形,用前景色盖住大部分画面(与平时明暗对调),但不伸进左下、右下角的小标签 */
  function impactBase(c, api, x, y, R, W, H) {
    const fg = api.var('--fg'), mono = lum(fg) < 0.5 ? api.var('--paper') : api.var('--ink');
    const keep = (px, py) => (px < 104 && py > H - 34) || (px > W - 124 && py > H - 30);
    c.save();
    c.fillStyle = fg; c.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      let r = i % 2 ? R * (0.6 + 0.1 * ((i * 7) % 4)) : R;
      for (let d = 16; d < r; d += 5) if (keep(x + Math.cos(a) * d, y + Math.sin(a) * d)) { r = d - 7; break; }
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath(); c.fill(); c.clip();
    return mono;
  }
  /* 集中线:从撞击点向外的细楔形 */
  function focus(c, x, y, n, r0, r1, col) {
    c.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.17 * ((i * 5) % 3), rr = r1 * (0.72 + 0.14 * ((i * 3) % 3)), k = 3 + (i * 7) % 4;
      const dx = Math.cos(a), dy = Math.sin(a);
      c.beginPath(); c.moveTo(x + dx * r0, y + dy * r0);
      c.lineTo(x + dx * rr - dy * k, y + dy * rr + dx * k); c.lineTo(x + dx * rr + dy * k, y + dy * rr - dx * k);
      c.closePath(); c.fill();
    }
  }
  /* 撞击点的四角星闪光 */
  const spark = (c, x, y, R, col) => {
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? R * 0.3 : R; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath(); c.fill();
  };
  const impactCSS = `.x canvas{position:absolute;inset:0;width:100%;height:100%}
.x .note{position:absolute;right:12px;bottom:9px;font-size:12px}`;
  TERMS.push({
    id: 'impact-frame', zh: '冲击帧', en: 'Impact Frame', desc: '视觉冲击',
    demos: [
      {
        /* 刀劈到豆腐的一瞬,插入 160ms 反相的黑白画面,然后豆腐才分开 */
        label: '刀劈下去', size: 'w',
        css: impactCSS,
        html: '<canvas></canvas><div class="note">反相 160ms</div>',
        js(root, api) {
          canvas(api, (c, t, dt, W, H) => {
            const lt = t % 3.2, fg = api.var('--fg'), paper = api.var('--paper'), ink = api.var('--ink');
            const tx = W * 0.44, ty = 66, px = tx + 62, py = ty - 100, L = 141, C = Math.atan2(-62, 126), A0 = C + 1.5;
            let ang = A0, smear = 0, pow = 0, cut = 0;
            if (lt < 0.9) ang = A0 + 0.14 * easeInOut(seg(lt, 0.55, 0.9));
            else if (lt < 0.99) { ang = lerp(A0 + 0.14, C, (lt - 0.9) / 0.09); smear = 1; }
            else if (lt < 1.15) { ang = C; pow = 1; }
            else if (lt < 1.6) { ang = lerp(C, C - 0.22, easeOut(seg(lt, 1.15, 1.4))); cut = easeOut(seg(lt, 1.15, 1.6)); }
            else if (lt < 2.4) { ang = lerp(C - 0.22, A0, easeInOut(seg(lt, 1.6, 2.4))); cut = 1; }
            else { ang = A0; cut = 1; }
            const gap = 22 * cut * (1 - easeInOut(seg(lt, 1.8, 2.25))), nx = 0.897, ny = 0.441;
            const blade = (fill, edge) => {
              c.save(); c.translate(px, py); c.rotate(ang); c.fillStyle = fill;
              c.fillRect(-3.5, -40, 7, 36); c.fillRect(-11, -6, 22, 5);
              c.beginPath(); c.moveTo(-6.5, -1); c.lineTo(6.5, -1); c.lineTo(2.5, L); c.lineTo(-2, L); c.closePath(); c.fill();
              if (edge) { c.lineWidth = 2; c.strokeStyle = edge; c.stroke(); }
              c.restore();
            };
            const tofu = (fill, stroke) => {
              [[-1, -0.1], [1, 0.1]].forEach((h) => {
                c.save(); c.translate(tx + h[0] * 12.5 + h[0] * nx * gap, ty + h[0] * ny * gap); c.rotate(h[1] * cut);
                c.beginPath();
                if (h[0] < 0) { c.moveTo(12.5, -22); c.lineTo(-7.5, -22); c.arcTo(-12.5, -22, -12.5, -17, 5); c.lineTo(-12.5, 17); c.arcTo(-12.5, 22, -7.5, 22, 5); c.lineTo(12.5, 22); }
                else { c.moveTo(-12.5, 22); c.lineTo(7.5, 22); c.arcTo(12.5, 22, 12.5, 17, 5); c.lineTo(12.5, -17); c.arcTo(12.5, -22, 7.5, -22, 5); c.lineTo(-12.5, -22); }
                c.closePath(); c.fillStyle = fill; c.fill();
                if (stroke) { c.lineWidth = 2; c.strokeStyle = stroke; c.stroke(); }
                c.restore();
              });
            };
            rrect(c, tx - 54, ty + 22, 108, 9, 4); c.fillStyle = mix(fg, paper, 0.35); c.fill();
            for (let i = 1; i <= 3; i++) { c.globalAlpha = smear * 0.22 * (1 - i / 4); blade(fg); }
            c.globalAlpha = 1;
            tofu(paper, ink);
            blade(fg);
            if (pow > 0) {
              const mono = impactBase(c, api, tx, ty + 8, 175, W, H), bgc = api.var('--bg');
              focus(c, tx, ty + 8, 22, 30, 190, mono);
              spark(c, tx + 15, ty - 19, 20, bgc);
              tofu(mono, null);
              blade(bgc, mono);
              c.restore();
            }
          });
        },
      }, {
        /* 方块和圆球加速冲向对方,撞上的一瞬是反相帧,然后才弹开 */
        label: '两物相撞', size: 'h',
        css: impactCSS,
        html: '<canvas></canvas><div class="note">反相 160ms</div>',
        js(root, api) {
          canvas(api, (c, t, dt, W, H) => {
            const lt = t % 2.2, fg = api.var('--fg'), paper = api.var('--paper'), ink = api.var('--ink');
            const cx = W / 2, cy = 54, s = 17, far = W * 0.3;
            let d = far, pow = 0, speed = 0;
            if (lt < 0.5) { const u = lt / 0.5; d = far * (1 - Math.pow(u, 2.4)); speed = Math.pow(u, 3); }
            else if (lt < 0.66) { d = 0; pow = 1; }
            else d = far * easeOut(seg(lt, 0.66, 1.2));
            const gl = cx - d - s, gr = cx + d + s, sq = pow ? 0.78 : 1;
            c.strokeStyle = fg; c.lineWidth = 2; c.lineCap = 'round'; c.globalAlpha = 0.6 * speed;
            c.beginPath();
            [-7, 5].forEach((o) => { c.moveTo(gl - s - 24, cy + o); c.lineTo(gl - s - 6, cy + o); c.moveTo(gr + s + 24, cy + o); c.lineTo(gr + s + 6, cy + o); });
            c.stroke(); c.globalAlpha = 1;
            rrect(c, gl - s * sq, cy - s / sq, s * 2 * sq, s * 2 / sq, 8); c.fillStyle = paper; c.fill(); c.lineWidth = 2.5; c.strokeStyle = ink; c.stroke();
            c.beginPath(); c.arc(gr + (1 - sq) * s, cy, s * (2 - sq), 0, 6.283); c.fillStyle = fg; c.fill();
            if (pow > 0) {
              const mono = impactBase(c, api, cx, cy, 175, W, H), bgc = api.var('--bg');
              focus(c, cx, cy, 18, 26, 190, mono);
              spark(c, cx, cy, 24, bgc);
              rrect(c, cx - 2 * s + 3, cy - s + 2, 2 * s, 2 * s - 4, 8); c.fillStyle = mono; c.fill();
              c.beginPath(); c.ellipse(cx + s + 3, cy, s * 0.82, s * 1.1, 0, 0, 6.283); c.fill();
              c.restore();
            }
          });
        },
      }, {
        label: '出拳', size: 'h',
        css: impactCSS,
        html: '<canvas></canvas><div class="note">反相 160ms</div>',
        js(root, api) {
          canvas(api, (c, t, dt, W, H) => {
            const lt = t % 2.3, fg = api.var('--fg'), paper = api.var('--paper'), ink = api.var('--ink'), arm = mix(fg, paper, 0.4);
            const cy = 58, tx = W - 64, rest = 46, hit = tx - 36;
            let x = rest, smear = 0, pow = 0;
            if (lt < 0.6) x = rest - 12 * easeInOut(seg(lt, 0.42, 0.6));
            else if (lt < 0.68) { x = lerp(rest - 12, hit, (lt - 0.6) / 0.08); smear = 1; }
            else if (lt < 0.84) { x = hit; pow = 1; }
            else if (lt < 1.2) { x = lerp(hit, rest, easeOut(seg(lt, 0.84, 1.2))); smear = 1 - seg(lt, 0.84, 1.05); }
            else x = rest;
            const fly = easeOut(seg(lt, 0.84, 1.2)) * (1 - easeInOut(seg(lt, 1.5, 1.9)));
            c.save();
            c.translate(fly * (W - tx) + pow * 4, 0); c.rotate(-fly * 0.5);
            c.fillStyle = arm; c.fillRect(tx + 20, cy - 8, W, 16);
            rrect(c, tx, cy - 28, 32, 56, 13); c.fillStyle = paper; c.fill();
            c.lineWidth = 2.5; c.strokeStyle = ink; c.stroke();
            rrect(c, tx + 9, cy - 15, 14, 30, 7); c.stroke();
            c.restore();
            for (let i = 1; i <= 4; i++) {
              c.save(); c.translate(lerp(rest - 12, x, 1 - i * 0.17), 0); c.scale(1.55, 1); c.globalAlpha = smear * 0.34 * (1 - i / 5);
              glove(c, 0, fg, fg); c.restore();
            }
            c.globalAlpha = 1;
            glove(c, x, fg, mix(fg, paper, 0.4));
            if (pow > 0) {
              const mono = impactBase(c, api, tx - 6, cy, 175, W, H), bgc = api.var('--bg');
              focus(c, tx - 6, cy, 20, 30, 190, mono);
              spark(c, tx - 12, cy, 22, bgc);
              c.fillStyle = mono; c.fillRect(tx + 20, cy - 8, W, 16);
              rrect(c, tx + 4, cy - 26, 32, 52, 13); c.fill();
              glove(c, x, bgc, mono);
              c.restore();
            }
          });
        },
      },
    ],
  });

  VC.register('motion', TERMS);
})();

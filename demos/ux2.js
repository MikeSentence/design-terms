/*! UX 模式(后 6 个):长按、滑动操作、橡皮筋效果、土狼时间、乐观 UI、感知延迟。
 *  同一分类的前 7 个术语在 ux.js。写法与 api 见 DEMO_CONTRACT.md。 */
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

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  /* 幽灵光标的路线:[[到达时刻 u, x, y], …]。从第一个点出发,在每个时刻缓动到下一个点,走完停在最后一点。
   * x、y 写数字就是瓦片宽、高的比例;也可以写 (w, h) => 数字(像素),或者不带参数的函数(用来读 aim)。 */
  function route(stops) {
    const val = (v, size, w, h) => (typeof v === 'number' ? v * size : v(w, h));
    return (u, w, h) => {
      let i = 1;
      while (i < stops.length - 1 && u >= stops[i][0]) i++;
      const a = stops[i - 1], b = stops[i];
      const k = easeInOut(clamp((u - a[0]) / (b[0] - a[0] || 1), 0, 1));
      return [val(a[1], w, w, h) + (val(b[1], w, w, h) - val(a[1], w, w, h)) * k, val(a[2], h, w, h) + (val(b[2], h, w, h) - val(a[2], h, w, h)) * k];
    };
  }

  /* 让幽灵光标对准某个元素:每帧重新量它的中心(量不到就保持上一次的值) */
  function aimAt(api, sel, aim) {
    const el = api.q(sel);
    const up = () => {
      const s = api.root.getBoundingClientRect();
      if (!el || !s.width) return;
      const r = el.getBoundingClientRect();
      aim.x = r.left - s.left + r.width / 2;
      aim.y = r.top - s.top + r.height / 2;
    };
    api.tick(up);
    return aim;
  }

  /* 长按计时:在 target 上按下开始,按满 ms 调 fire();提前松手或移开超过 12px 调 cancel()。
   * tick(k) 每帧给出 0–1 的进度。时间用示例自己的时钟(和幽灵光标同步),已经触发过之后,松手调 up()。 */
  function pressable(api, target, ms, hooks) {
    let held = false, timing = false, done = false, x = 0, y = 0, t0 = 0;
    const cancel = () => { timing = false; if (hooks.cancel) hooks.cancel(); };
    api.on(api.root, 'pointerdown', (e) => {
      if (!e.target.closest(target) || (hooks.allow && !hooks.allow())) return;
      held = true; timing = true; done = false; t0 = -1; x = e.clientX; y = e.clientY;
      if (hooks.start) hooks.start();
    });
    api.tick((t) => {
      if (!timing) return;
      if (!api.pointer.in) { held = false; cancel(); return; }        /* 真实鼠标按着移出了瓦片又没松手 */
      if (t0 < 0) t0 = t;
      const k = (t - t0) * 1000 / ms;
      if (k >= 1) { timing = false; done = true; hooks.fire(); return; }
      if (hooks.tick) hooks.tick(k);
    });
    const up = () => {
      if (!held) return;
      held = false; timing = false;
      if (done) { if (hooks.up) hooks.up(); } else if (hooks.cancel) hooks.cancel();
    };
    api.on(api.root, 'pointerup', up);
    api.on(api.root, 'pointercancel', up);
    api.on(api.root, 'pointermove', (e) => { if (timing && Math.hypot(e.clientX - x, e.clientY - y) > 12) cancel(); });
  }

  /* 把颜色变量读成 canvas 能用的 rgb()(变量值必须是 #rgb 或 #rrggbb);换配色自动更新 */
  function rgb(api, name) {
    let seen = '', val = '';
    return () => {
      const v = api.var(name);
      if (v !== seen) {
        seen = v;
        let h = v.replace('#', '');
        if (h.length === 3) h = h.split('').map((c) => c + c).join('');
        const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
        val = c.some(Number.isNaN) ? '' : 'rgb(' + c.join(',') + ')';
      }
      return val;
    };
  }
  /* 把 --fg 按比例 t 掺进 --bg,得到比底色深(或浅)一档的颜色 */
  function shade(api, t) {
    const a = rgb(api, '--fg'), b = rgb(api, '--bg');
    let seen = '', val = '';
    return () => {
      const x = a(), y = b(), k = x + y;
      if (k !== seen) {
        seen = k;
        const A = x.slice(4, -1).split(','), B = y.slice(4, -1).split(',');
        val = A.length === 3 && B.length === 3 ? 'rgb(' + A.map((v, i) => Math.round(v * t + B[i] * (1 - t))).join(',') + ')' : '';
      }
      return val;
    };
  }

  /* 阻尼弹簧:step(dt) 每帧把 x 拉回 0;kick(v0) 踢它一脚,会冲过头再晃回来 */
  function spring(k, c) {
    const s = { x: 0, v: 0 };
    s.step = (dt) => {
      s.v += (-k * s.x - c * s.v) * dt;
      s.x += s.v * dt;
      if (Math.abs(s.x) < 0.04 && Math.abs(s.v) < 3) { s.x = 0; s.v = 0; }
      return s.x;
    };
    return s;
  }

  /* 在强调色上写字:--acc 变了就重新从纸色、墨色里挑一个与它差得远的,写进 --on-acc */
  function onAcc(api) {
    const lum = (hex) => {
      let s = String(hex).replace('#', '');
      if (s.length === 3) s = s.split('').map((c) => c + c).join('');
      return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)))
        .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    };
    let seen = '';
    const run = () => {
      const acc = api.var('--acc');
      if (!acc || acc === seen) return;
      seen = acc;
      const a = lum(acc), p = lum(api.var('--paper')), i = lum(api.var('--ink'));
      api.root.style.setProperty('--on-acc', Math.abs(a - p) >= Math.abs(a - i) ? 'var(--paper)' : 'var(--ink)');
    };
    api.tick(run);
  }

  const RING = 'position:absolute;inset:0;border-radius:50%;background:conic-gradient(var(--acc) calc(var(--p,0) * 360deg),color-mix(in srgb,var(--ink) 14%,var(--paper)) 0);' +
    '-webkit-mask:radial-gradient(farthest-side,#0000 calc(100% - 4.5px),#000 calc(100% - 4px));mask:radial-gradient(farthest-side,#0000 calc(100% - 4.5px),#000 calc(100% - 4px))';

  const ICON = {
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
    check: 'M5 12l5 5L20 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
    box: 'M4 8h16v12H4zM4 8l2-4h12l2 4M12 12v4',
  };
  const icon = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[name] + '"/></svg>';

  /* 平台跳跃的小场景:小方块跑出平台 60ms 后才按跳。grace 为 true 时有 100ms 宽限,照样跳得起来;false 就掉下去。
   * 两块瓦片用同一条时间线,并排看就是对照。一轮 2.9 秒:起跑 → 离开平台 → 按跳 → 落地跑走 → 复位。 */
  function scene(grace) {
    const RUN = 0.3, V = 0.6, G = 1100, U = 270, JP = 0.06;       /* 起跑时刻、速度(瓦片宽/秒)、重力、起跳速度、离开平台多久后按跳 */
    const X0 = 0.1, XE = 0.46;                                     /* 起点和平台右端(瓦片宽的比例) */
    const EDGE = RUN + (XE - X0) / V, LAND = 0.498, RESET = 2.6, T = 2.9;   /* 离开平台、从按跳到落地、复位、一轮时长 */
    return {
      label: grace ? '还能起跳' : '掉下去了', size: 'h',
      css: `.x canvas{position:absolute;inset:0;width:100%;height:100%}
.x .key{position:absolute;left:12px;top:10px;display:grid;place-items:center;width:30px;height:30px;border-radius:8px;background:var(--paper);color:var(--ink);
 font-size:13px;font-weight:900;line-height:1;box-shadow:0 3px 0 color-mix(in srgb,var(--ink) 42%,var(--paper));transition:translate .08s ease,box-shadow .08s ease,background .12s ease,color .12s ease}
.x.hit .key{translate:0 3px;box-shadow:0 0 0 color-mix(in srgb,var(--ink) 42%,var(--paper));background:var(--acc);color:var(--on-acc,var(--ink))}
.x .res{position:absolute;left:52px;top:18px;width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;opacity:0;scale:.5;transition:opacity .12s ease,scale .2s cubic-bezier(.2,1.6,.4,1)}
.x .res.no{color:var(--fg);opacity:.6}
.x.ok .res.ok,.x.no .res.no{opacity:1;scale:1}
.x .tag{position:absolute;right:12px;top:14px;font-size:12px;font-weight:800;font-variant-numeric:tabular-nums}`,
      html: '<canvas></canvas><span class="key">跳</span><svg class="res ok" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON.check + '"/></svg>' +
        '<svg class="res no" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span class="tag">宽限 ' + (grace ? '100' : '0') + 'ms</span>',
      js(root, api) {
        onAcc(api);
        const plat = shade(api, 0.42), edge = shade(api, 0.76), paper = rgb(api, '--paper'), ink = rgb(api, '--ink');
        const fg = rgb(api, '--fg'), acc = rgb(api, '--acc'), bgc = rgb(api, '--bg');
        const L = (c) => { const v = c.slice(4, -1).split(',').map((n) => n / 255).map((u) => (u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4))); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
        const far = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        /* 小方块用强调色;强调色和这块底色太接近时(比如粉底配红),改用一定看得清的前景色 */
        const hero = (() => {
          let seen = '', val = '';
          return () => {
            const k = acc() + bgc() + fg();
            if (k !== seen) { seen = k; val = far(acc(), bgc()) >= 3 ? acc() : fg(); }
            return val;
          };
        })();
        const eye = (() => {
          let seen = '', val = '';
          return () => {
            const h = hero(), k = h + paper() + ink();
            if (k !== seen) { seen = k; val = far(paper(), h) >= far(ink(), h) ? paper() : ink(); }
            return val;
          };
        })();
        const trail = [];
        let landAt = -9;
        canvas(api, (c, t0, dt, W, H) => {
          const t = VC.reduced ? 1.32 : t0 % T;                      /* 开了「减弱动态效果」就停在起跳后的一帧 */
          const gy = H * 0.66, S = 16, x0 = X0 * W, xe = XE * W, v = V * W;
          const jump = grace && t >= EDGE + JP;
          if (t < RUN) { trail.length = 0; landAt = -9; }
          /* 平台 */
          c.fillStyle = plat();
          c.beginPath();
          c.roundRect(0.04 * W, gy, xe - 0.04 * W, H - gy + 6, [6, 0, 0, 0]);
          c.roundRect(xe + 0.3 * W, gy, 0.66 * W, H - gy + 6, [6, 6, 0, 0]);
          c.fill();
          c.fillStyle = edge();
          c.fillRect(0.04 * W, gy, xe - 0.04 * W, 3);
          c.fillRect(xe + 0.3 * W, gy, 0.66 * W, 3);
          /* 宽限:离开平台后的 100ms,地面还「虚着」一段 */
          if (grace) {
            const wide = 0.1 * v;
            c.fillStyle = acc(); c.globalAlpha = 0.18;
            c.fillRect(xe, 30, wide, gy - 30);
            c.globalAlpha = 1;
            c.strokeStyle = fg(); c.lineWidth = 1.5; c.setLineDash([4, 3]);
            c.strokeRect(xe + 0.75, 30.75, wide - 1.5, gy - 30.75 - 1.5);
            c.setLineDash([]);
            c.lineWidth = 4; c.strokeStyle = edge(); c.setLineDash([5, 4]); c.lineCap = 'butt';
            c.beginPath(); c.moveTo(xe, gy + 2); c.lineTo(xe + wide, gy + 2); c.stroke();
            c.setLineDash([]);
          }
          /* 小方块:原地等 → 跑 → 离开平台 → 按跳 */
          let x, y = gy - S, sx = 1, sy = 1, show = true;
          if (t < RUN) { x = x0; sy = 1 + 0.05 * Math.sin(t * 10); sx = 1 / sy; }
          else if (t < EDGE) { x = x0 + (t - RUN) * v; }
          else {
            const k = t - EDGE;
            x = xe + k * v;
            if (jump) {
              const a = k - JP;
              if (a < 0) y = gy - S + 0.5 * G * k * k;              /* 按跳之前先掉了那么一点 */
              else if (a < LAND) {                                   /* 在空中 */
                const vy = -U + G * a, stretch = Math.min(0.22, Math.abs(vy) / 1500);
                y = gy - S - 0.5 * G * JP * JP - U * a + 0.5 * G * a * a;
                sy = 1 + stretch; sx = 1 - stretch * 0.6;
                trail.push([x + S / 2, y + S]);
              } else if (landAt < 0) {
                landAt = t; y = gy - S; sy = 0.7; sx = 1.3;          /* 刚落地:压扁 */
              } else {
                const since = t - landAt;                            /* 落地后压扁一下,再接着往前跑 */
                y = gy - S; sy = since < 0.12 ? 0.7 : 1; sx = since < 0.12 ? 1.3 : 1;
              }
            } else {
              y = gy - S + 0.5 * G * k * k;                          /* 没有宽限:直接往下掉 */
              show = y < H;
            }
          }
          show = show && x < W + 4;
          if (show) {
            c.fillStyle = hero();
            c.beginPath(); c.roundRect(x + (S - S * sx) / 2, y + S - S * sy, S * sx, S * sy, 4); c.fill();
            c.fillStyle = eye();
            c.beginPath(); c.arc(x + S * 0.56, y + S * 0.36, 1.7, 0, 6.283); c.fill();
            c.beginPath(); c.arc(x + S * 0.84, y + S * 0.36, 1.7, 0, 6.283); c.fill();
          }
          const running = show && y === gy - S && (t < EDGE + 0.04 || (landAt > 0 && t - landAt > 0.12));
          if (running) {                                             /* 跑动时身后的速度线 */
            c.strokeStyle = fg(); c.globalAlpha = 0.45; c.lineWidth = 2; c.lineCap = 'round';
            c.beginPath(); c.moveTo(x - 7, y + 5); c.lineTo(x - 14, y + 5); c.moveTo(x - 5, y + 11); c.lineTo(x - 10, y + 11); c.stroke();
            c.globalAlpha = 1;
          }
          if (trail.length > 1) {                                    /* 刚才那一跳的轨迹 */
            c.strokeStyle = hero(); c.lineWidth = 2; c.lineCap = 'round';
            trail.forEach((p, i) => { if (!i) return; c.globalAlpha = i / trail.length * 0.7; c.beginPath(); c.moveTo(trail[i - 1][0], trail[i - 1][1]); c.lineTo(p[0], p[1]); c.stroke(); });
            c.globalAlpha = 1;
          }
          if (!grace && t >= EDGE && t < RESET) {                    /* 没有宽限:把本来能跳出来的弧线画成虚线 */
            const k = (t - EDGE - 0.45) / 0.6;
            if (k > 0) {
              c.strokeStyle = fg(); c.globalAlpha = 0.6; c.lineWidth = 2; c.setLineDash([5, 5]); c.lineCap = 'round';
              c.beginPath();
              const top = gy - S - 2 * (U * U / (2 * G));
              for (let i = 0; i <= 40 * Math.min(1, k); i++) {
                const u = i / 40, px = xe + 0.335 * W * u, py = (1 - u) * (1 - u) * (gy - S) + 2 * u * (1 - u) * top + u * u * (gy - S);
                if (!i) c.moveTo(px, py); else c.lineTo(px, py);
              }
              c.stroke();
              c.setLineDash([]); c.globalAlpha = 1;
            }
          }
          const k = t - EDGE - JP;
          root.classList.toggle('hit', k >= 0 && k < 0.16);
          root.classList.toggle(grace ? 'ok' : 'no', k >= 0 && t < RESET);
        });
      },
    };
  }

  VC.register('ux', [
    /* ============ 长按 ============ */
    {
      id: 'long-press', zh: '长按', en: 'Long Press', desc: '按住交互',
      demos: [
        (function () {
          const aim = { x: 0, y: 0 };
          const P = (dx, dy) => [() => aim.x + dx, () => aim.y + dy];
          return {
            label: '快捷菜单', size: 'w', how: 'press',
            /* 幽灵:移到气泡上按住 → 菜单弹出后松手 → 移开点一下空白处收起 */
            ghost: { period: 4800, at: route([[0].concat(P(150, 30)), [0.16].concat(P(0, 0)), [0.58].concat(P(0, 0)), [0.64].concat(P(150, 30))]), down: (u) => u > 0.2 && u < 0.58, click: [0.8] },
            css: `.x .msg{position:absolute;top:50px;padding:7px 12px;border-radius:4px 14px 14px 14px;font-size:13px;line-height:1.4;white-space:nowrap;background:var(--paper);color:var(--ink);
             transform-origin:20% 80%;transition:transform .22s ease,box-shadow .22s ease,opacity .25s ease}
.x .them{left:14px}
.x .me{right:14px;border-radius:14px 4px 14px 14px;background:var(--ink);color:var(--paper)}
.x.holding .them{transform:scale(1.05)}
.x.open .them{transform:scale(1.05);box-shadow:0 10px 22px color-mix(in srgb,#000 26%,transparent)}
.x.open .me{opacity:.4}
.x .menu{position:absolute;left:14px;top:12px;display:flex;gap:2px;padding:4px;border-radius:12px;background:var(--ink);color:var(--paper);
 transform-origin:36px 100%;opacity:0;transform:translateY(8px) scale(.7);pointer-events:none;transition:transform .22s cubic-bezier(.2,1.5,.4,1),opacity .15s ease}
.x .menu::after{content:"";position:absolute;left:32px;bottom:-4px;width:10px;height:10px;border-radius:2px;background:var(--ink);transform:rotate(45deg)}
.x.open .menu{opacity:1;transform:none;pointer-events:auto}
.x .menu button{border:0;background:none;color:inherit;font:inherit;font-size:12px;font-weight:700;padding:5px 11px;border-radius:8px;cursor:pointer;white-space:nowrap}`,
            html: '<div class="msg them">周六下午三点,老地方见?</div><div class="msg me">好,我带上次的草图</div>' +
              '<div class="menu"><button type="button">复制</button><button type="button">回复</button><button type="button">删除</button></div>',
            js(root, api) {
              aimAt(api, '.them', aim);
              const close = () => root.classList.remove('open');
              pressable(api, '.them', 600, {
                allow: () => !root.classList.contains('open'),
                start: () => root.classList.add('holding'),
                cancel: () => root.classList.remove('holding'),
                fire: () => root.classList.remove('holding') || root.classList.add('open'),
              });
              /* 菜单开着时,点菜单项或点别处都收起 */
              api.tap((e) => {
                if (!root.classList.contains('open')) return;
                if (e.target.closest('.menu') && !e.target.closest('button')) return;
                close();
              });
            },
          };
        })(),
        (function () {
          const aim = { x: 0, y: 0 };
          const P = (dx, dy) => [() => aim.x + dx, () => aim.y + dy];
          return {
            label: '按住删除', size: 'h', how: 'press',
            ghost: { period: 4200, at: route([[0].concat(P(-110, 26)), [0.16].concat(P(0, 0)), [0.5].concat(P(0, 0)), [0.6].concat(P(-110, 26))]), down: (u) => u > 0.2 && u < 0.44 },
            css: `.x .card{position:absolute;left:14px;right:14px;top:30px;height:68px;padding:8px 10px;border-radius:14px;background:var(--paper);color:var(--ink);
 box-shadow:0 8px 20px color-mix(in srgb,#000 16%,transparent);transition:opacity .25s ease}
.x .name{display:block;font-size:13px;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity .25s ease}
.x .hold{position:relative;display:block;width:100%;height:28px;margin-top:6px;border:0;border-radius:14px;cursor:pointer;font:inherit;font-size:12px;font-weight:800;
 background:color-mix(in srgb,var(--ink) 8%,var(--paper));color:var(--ink);transition:scale .15s ease,background .2s ease,color .2s ease;touch-action:none}
.x.holding .hold{scale:.97}
.x .hold svg{position:absolute;inset:0;width:100%;height:100%;fill:none;stroke:var(--acc);stroke-width:2.5;stroke-linecap:round}
.x .hold rect{x:1.5px;y:1.5px;width:calc(100% - 3px);height:calc(100% - 3px);rx:12.5px;stroke-dasharray:100;stroke-dashoffset:calc(100 - var(--p,0) * 100)}
.x.done .name{text-decoration:line-through;opacity:.45}
.x.done .hold{background:var(--acc);color:var(--on-acc,var(--ink))}
.x.reset .card{opacity:0}`,
            html: '<div class="card"><b class="name">周会纪要.docx</b>' +
              '<button class="hold" type="button"><svg aria-hidden="true"><rect pathLength="100"/></svg><span>按住 600ms 删除</span></button></div>',
            js(root, api) {
              aimAt(api, '.hold', aim);
              const btn = api.q('.hold'), lab = api.q('.hold span');
              onAcc(api);
              let p = 0, holding = false, done = false;
              pressable(api, '.hold', 600, {
                allow: () => !done,
                start: () => { holding = true; },
                tick: (k) => { p = k; },
                cancel: () => { holding = false; },
                fire: () => {
                  holding = false; done = true; p = 1;
                  root.classList.add('done'); lab.textContent = '已移到废纸篓';
                  api.after(1500, () => {                                  /* 悄悄复位,等下一次长按 */
                    root.classList.add('reset');
                    api.after(260, () => {
                      done = false; p = 0; lab.textContent = '按住 600ms 删除';
                      root.classList.remove('done');
                      api.after(30, () => root.classList.remove('reset'));
                    });
                  });
                },
              });
              api.tick((t, dt) => {
                if (!holding && !done) p += (0 - p) * Math.min(1, dt * 14);   /* 提前松手:进度环约 150ms 退回去 */
                btn.style.setProperty('--p', p.toFixed(3));
              });
            },
          };
        })(),
        (function () {
          const aim = { x: 0, y: 0 };
          const P = (dx, dy) => [() => aim.x + dx, () => aim.y + dy];
          return {
            label: '长按连加', size: 'h', how: 'press',
            ghost: { period: 4200, at: route([[0].concat(P(-96, 28)), [0.16].concat(P(0, 0)), [0.7].concat(P(0, 0)), [0.82].concat(P(-96, 28))]), down: (u) => u > 0.2 && u < 0.6 },
            css: `.x .step{position:absolute;left:50%;top:50px;translate:-50% 0;display:flex;align-items:center;gap:3px;padding:5px;border-radius:99px;
             background:var(--paper);color:var(--ink);box-shadow:0 8px 20px color-mix(in srgb,#000 16%,transparent)}
.x .step button{position:relative;flex:none;display:grid;place-items:center;width:38px;height:38px;border:0;border-radius:50%;cursor:pointer;
 background:color-mix(in srgb,var(--ink) 9%,var(--paper));color:var(--ink);transition:scale .15s ease}
.x .step .inc{background:var(--ink);color:var(--paper)}
.x.holding .inc{scale:.88}
.x .step svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
.x .inc .ring{${RING}}
.x .num{min-width:44px;text-align:center;font-size:22px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums;transition:opacity .2s ease}
.x .num.pop{animation:long-press-pop .2s ease-out}
.x.reset .num{opacity:0}
@keyframes long-press-pop{from{scale:1.4}}`,
            html: '<div class="step"><button class="dec" type="button" aria-label="减少">' + icon('minus') + '</button><output class="num">8</output>' +
              '<button class="inc" type="button" aria-label="增加">' + icon('plus') + '<span class="ring"></span></button></div>',
            js(root, api) {
              aimAt(api, '.inc', aim);
              const num = api.q('.num'), btn = api.q('.inc');
              const BASE = 8;
              let n = BASE, phase = 'idle', wait = 0, clock = 0, idle = 0, timer = 0, p = 0, prog = 0;
              const show = () => {
                num.textContent = n;
                num.classList.remove('pop'); void num.offsetWidth; num.classList.add('pop');
              };
              const bump = (d) => { n = Math.max(0, n + d); show(); };
              /* 停手 1.5 秒后悄悄回到 8,演示可以一直循环 */
              const rest = () => {
                clearTimeout(idle); clearTimeout(timer);
                idle = setTimeout(() => {
                  root.classList.add('reset');
                  timer = setTimeout(() => { n = BASE; num.textContent = n; root.classList.remove('reset'); }, 200);
                }, 1500);
              };
              pressable(api, '.inc', 450, {
                allow: () => phase === 'idle' || phase === 'rest',
                start: () => { clearTimeout(idle); clearTimeout(timer); root.classList.remove('reset'); phase = 'wait'; root.classList.add('holding'); bump(1); },
                tick: (k) => { prog = k; },
                cancel: () => { phase = 'rest'; root.classList.remove('holding'); rest(); },
                up: () => { phase = 'rest'; root.classList.remove('holding'); rest(); },
                fire: () => { phase = 'run'; wait = 175; clock = 0; },   /* 按满 450ms:开始连发,越加越快 */
              });
              api.on(api.q('.dec'), 'click', () => { bump(-1); rest(); });
              api.tick((t, dt) => {
                if (phase === 'run') {
                  clock += dt * 1000;
                  while (clock >= wait) { clock -= wait; bump(1); wait = Math.max(42, wait * 0.8); }
                }
                p = phase === 'wait' ? prog : p + ((phase === 'run' ? 1 : 0) - p) * Math.min(1, dt * 14);
                btn.style.setProperty('--p', p.toFixed(3));
              });
              return () => { clearTimeout(idle); clearTimeout(timer); };
            },
          };
        })(),
      ],
    },

    /* ============ 滑动操作 ============ */
    {
      id: 'swipe-actions', zh: '滑动操作', en: 'Swipe Actions', desc: '手势快捷操作',
      demos: [
        (function () {
          const aim = { x: 0, y: 0 };
          return {
            label: '左滑删除', size: 'w', how: 'drag',
            /* 幽灵:在第一行上向左滑,松手露出「删除」,再点它 */
            ghost: {
              period: 5200,
              at: route([[0, 0.66, () => aim.y], [0.14, 0.66, () => aim.y], [0.4, 0.3, () => aim.y], [0.5, (w) => w - 48, () => aim.y], [0.86, (w) => w - 48, () => aim.y], [0.95, 0.66, () => aim.y]]),
              down: (u) => u > 0.14 && u < 0.4, click: [0.58],
            },
            css: `.x{user-select:none;-webkit-user-select:none}
.x .inbox{position:absolute;left:14px;top:8px;font-size:12px;font-weight:800}
.x .list{position:absolute;left:12px;right:12px;top:30px;padding:6px;border-radius:14px;background:var(--paper);color:var(--ink);box-shadow:0 8px 20px color-mix(in srgb,#000 14%,transparent)}
.x .item{position:relative;height:30px;margin-top:4px;overflow:hidden;border-radius:9px;transition:height .3s ease,opacity .25s ease,margin .3s ease}
.x .item:first-child{margin-top:0}
.x .item.gone{height:0;opacity:0;margin-top:0}
.x .item.fresh{transition:none;height:0;opacity:0}
.x .act{position:absolute;right:0;top:0;bottom:0;width:76px;border-radius:9px;background:var(--acc);color:var(--on-acc,var(--ink));display:flex;align-items:center;justify-content:center;gap:5px;font-size:12px;font-weight:800}
.x .act svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.x .face{position:absolute;inset:0;display:flex;align-items:center;gap:8px;padding:0 11px;border-radius:9px;background:var(--paper);
 transform:translateX(var(--dx,0px));transition:transform .3s cubic-bezier(.2,.9,.3,1);touch-action:pan-y;cursor:grab}
.x .item.drag .face{transition:none}
.x .item.gone .face{transform:translateX(-104%)}
.x .dot{flex:none;width:7px;height:7px;border-radius:50%;background:var(--acc)}
.x .face b{flex:1;min-width:0;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.x .face time{font-size:12px;color:var(--mut);font-variant-numeric:tabular-nums}`,
            html: '<span class="inbox">收件箱</span><div class="list">' +
              '<div class="item"><div class="act">' + icon('trash') + '删除</div><div class="face"><i class="dot"></i><b>设计评审改到周四下午</b><time>09:41</time></div></div>' +
              '<div class="item"><div class="act">' + icon('trash') + '删除</div><div class="face"><i class="dot"></i><b>团建报名本周五截止</b><time>昨天</time></div></div></div>',
            js(root, api) {
              onAcc(api);
              aimAt(api, '.item .face', aim);
              const ACT = 76;
              let row = null, x0 = 0, base = 0;
              const set = (r, v) => r.style.setProperty('--dx', v.toFixed(1) + 'px');
              const finish = (r, d) => {
                r.classList.remove('drag');
                if (d < -r.offsetWidth * 0.62) remove(r);        /* 一口气滑到底:直接删 */
                else if (d < -ACT / 2) { set(r, -ACT); r.classList.add('open'); }
                else { set(r, 0); r.classList.remove('open'); }
              };
              const remove = (r) => {
                r.classList.remove('open'); r.classList.add('gone');
                api.after(1500, () => {                             /* 过一会儿来一封新邮件,循环演示 */
                  r.classList.add('fresh'); r.classList.remove('gone'); set(r, 0);
                  api.after(30, () => r.classList.remove('fresh'));
                });
              };
              api.on(root, 'pointerdown', (e) => {
                const r = e.target.closest('.face') && e.target.closest('.item');
                if (!r || r.classList.contains('gone') || r.classList.contains('fresh')) return;
                if (e.isTrusted && root.setPointerCapture) { try { root.setPointerCapture(e.pointerId); } catch (err) { /* 没有可捕获的指针就算了 */ } }
                row = r; x0 = e.clientX; base = r.classList.contains('open') ? -ACT : 0; r.classList.add('drag');
              });
              api.on(root, 'pointermove', (e) => {
                if (!row || !(e.buttons & 1)) return;
                let d = base + (e.clientX - x0);
                if (d < -ACT) d = -ACT + (d + ACT) * 0.35;        /* 滑过按钮以后有阻力 */
                if (d > 0) d *= 0.25;
                set(row, d);
              });
              const up = () => {
                if (!row) return;
                const r = row; row = null;
                finish(r, parseFloat(r.style.getPropertyValue('--dx')) || 0);
              };
              api.on(root, 'pointerup', up);
              api.on(root, 'pointercancel', up);
              api.tap((e) => {
                const r = e.target.closest('.item');
                if (r && e.target.closest('.act')) remove(r);
              });
            },
          };
        })(),
        {
          label: '右滑归档', size: 'h', how: 'drag',
          /* 默认的拖动路线正好从行的左侧拖到右侧 */
          css: `.x{user-select:none;-webkit-user-select:none}
.x .zone{position:absolute;left:12px;right:12px;top:38px;height:56px;border-radius:14px;overflow:hidden;background:var(--acc);color:var(--on-acc,var(--ink))}
.x .zone .lab{position:absolute;left:0;top:0;bottom:0;display:flex;align-items:center;gap:6px;padding:0 12px;font-size:12px;font-weight:800;white-space:nowrap;
 transform:translateX(var(--dx,0px));transition:transform .32s cubic-bezier(.2,.9,.3,1),opacity .18s ease}
.x.done .zone .lab{opacity:0}
.x .zone svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.x .zone .ok{left:0;right:0;justify-content:center;transform:none;opacity:0;transition:opacity .2s ease}
.x.done .zone .ok{opacity:1}
.x .mail{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:2px;padding:0 13px;border-radius:14px;background:var(--paper);color:var(--ink);box-shadow:0 0 0 1px color-mix(in srgb,var(--ink) 24%,var(--paper)),0 8px 18px color-mix(in srgb,#000 14%,transparent);
 transform:translateX(var(--dx,0px));transition:transform .32s cubic-bezier(.2,.9,.3,1);touch-action:pan-y;cursor:grab}
.x.drag .mail{transition:none}
.x.done .mail{transform:translateX(105%)}
.x .mail b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.x .mail small{font-size:12px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`,
          html: '<div class="zone"><span class="lab">' + icon('box') + '归档</span><span class="ok">' + icon('check') + '已归档</span></div>' +
            '<div class="mail"><b>明天去杭州</b><small>G7559 次 08:12 开车</small></div>',
          js(root, api) {
            onAcc(api);
            const mail = api.q('.mail');
            let on = false, x0 = 0, busy = false;
            const set = (v) => mail.style.setProperty('--dx', v.toFixed(1) + 'px');
            api.on(root, 'pointerdown', (e) => {
              if (busy || !e.target.closest('.mail')) return;
              if (e.isTrusted && root.setPointerCapture) { try { root.setPointerCapture(e.pointerId); } catch (err) { /* 同上 */ } }
              on = true; x0 = e.clientX; root.classList.add('drag');
            });
            api.on(root, 'pointermove', (e) => {
              if (!on || !(e.buttons & 1)) return;
              const d = e.clientX - x0;
              set(d < 0 ? d * 0.25 : d);
            });
            const up = () => {
              if (!on) return;
              on = false; root.classList.remove('drag');
              const d = Math.max(0, parseFloat(mail.style.getPropertyValue('--dx')) || 0);
              if (d < mail.offsetWidth * 0.42) { set(0); return; }
              set(0); busy = true; root.classList.add('done');             /* 滑过阈值:直接归档 */
              api.after(1500, () => {                                       /* 停一会儿,再来一封新的 */
                root.classList.add('drag'); root.classList.remove('done'); set(mail.offsetWidth);
                void mail.offsetWidth; root.classList.remove('drag'); set(0);
                api.after(340, () => { busy = false; });
              });
            };
            api.on(root, 'pointerup', up);
            api.on(root, 'pointercancel', up);
          },
        },
        {
          label: '滑动切换', size: 'h', how: 'drag',
          ghost: { period: 4000, at: route([[0, 0.74, 0.5], [0.2, 0.74, 0.5], [0.5, 0.26, 0.5], [0.84, 0.26, 0.5], [0.93, 0.74, 0.5]]), down: (u) => u > 0.2 && u < 0.5 },
          css: `.x{user-select:none;-webkit-user-select:none}
.x .view{position:absolute;left:12px;right:12px;top:30px;height:66px;border-radius:14px;overflow:hidden;background:var(--paper);box-shadow:0 8px 20px color-mix(in srgb,#000 16%,transparent)}
.x .track{position:absolute;inset:0;display:flex;transform:translateX(calc(var(--i,0) * -100% + var(--dx,0px)));transition:transform .42s cubic-bezier(.2,.9,.3,1)}
.x.drag .track{transition:none}
.x .snap .track{transition:none}
.x .slide{position:relative;flex:none;width:100%;height:100%}
.x .view img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.x .add{flex:none;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;background:var(--acc);color:var(--on-acc,var(--ink));font-size:12px;font-weight:800}
.x .add svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
.x .tag{position:absolute;z-index:1;left:9px;top:8px;padding:3px 8px;border-radius:99px;font-size:12px;font-weight:700;color:var(--ink);background:color-mix(in srgb,var(--paper) 88%,transparent)}
.x .dots{position:absolute;left:0;right:0;bottom:7px;display:flex;justify-content:center;gap:5px;pointer-events:none}
.x .dots i{width:6px;height:6px;border-radius:50%;background:var(--paper);opacity:.5;transition:opacity .25s ease,transform .25s ease}
.x .dots i.on{opacity:1;transform:scale(1.25)}`,
          html() {
            const slide = (n, t) => '<div class="slide"><span class="tag">' + t + '</span><img src="' + VC.img(n) + '" alt=""></div>';
            return '<div class="view"><div class="track">' + slide('lake', '千岛湖') + slide('town', '小镇') + '<div class="add">' + icon('plus') + '添加照片</div>' + slide('lake', '千岛湖') + '</div>' +
              '<div class="dots"><i class="on"></i><i></i><i></i></div></div>';
          },
          js(root, api) {
            onAcc(api);
            const track = api.q('.track'), dots = api.qa('.dots i');
            const N = 3, clone = 3;
            let i = 0, on = false, x0 = 0, dx = 0, moving = false;
            const put = () => {
              track.style.setProperty('--i', i);
              track.style.setProperty('--dx', dx.toFixed(1) + 'px');
              dots.forEach((d, k) => d.classList.toggle('on', k === (i + N) % N));
            };
            api.on(root, 'pointerdown', (e) => {
              if (moving || !e.target.closest('.view')) return;
              if (e.isTrusted && root.setPointerCapture) { try { root.setPointerCapture(e.pointerId); } catch (err) { /* 同上 */ } }
              on = true; x0 = e.clientX; dx = 0; root.classList.add('drag');
            });
            api.on(root, 'pointermove', (e) => {
              if (!on || !(e.buttons & 1)) return;
              dx = (e.clientX - x0) * 0.9;
              put();
            });
            const jump = (to) => { root.classList.add('snap'); i = to; dx = 0; put(); void track.offsetWidth; root.classList.remove('snap'); };
            const up = () => {
              if (!on) return;
              on = false; root.classList.remove('drag');
              const w = track.clientWidth;
              let d = dx; dx = 0;
              if (Math.abs(d) < 24) { put(); return; }
              if (i === 0 && d > 0) jump(clone);                         /* 在第一张往右滑:先悄悄挪到最后一张的副本上 */
              i = clamp(i + (d < 0 ? 1 : -1), 0, clone);
              moving = true; put();
              api.after(440, () => { if (i === clone) jump(0); moving = false; });
            };
            api.on(root, 'pointerup', up);
            api.on(root, 'pointercancel', up);
          },
        },
      ],
    },
    /* ============ 橡皮筋效果 ============ */
    {
      id: 'rubber-band', zh: '橡皮筋效果', en: 'Rubber Band', desc: '弹性滚动',
      demos: [
        {
            label: '拖过边缘', size: 'w', how: 'drag',
            /* 幽灵:先向下拖过顶边松手,再向上拖过底边松手 */
            ghost: { period: 6200, at: route([[0, 0.5, 0.45], [0.1, 0.5, 0.45], [0.28, 0.5, 0.92], [0.4, 0.5, 0.72], [0.48, 0.5, 0.72], [0.66, 0.5, 0.25], [0.9, 0.5, 0.45]]), down: (u) => (u > 0.1 && u < 0.3) || (u > 0.48 && u < 0.68) },
            css: `.x{user-select:none;-webkit-user-select:none}
.x .cap{position:absolute;left:14px;top:8px;font-size:12px;font-weight:800}
.x .view{position:absolute;left:12px;right:12px;top:30px;height:70px;border-radius:14px;overflow:hidden}
.x .body{position:absolute;left:0;right:0;top:0;padding:4px 0;border-radius:14px;background:var(--paper);color:var(--ink);box-shadow:0 0 0 1px color-mix(in srgb,var(--ink) 24%,var(--paper));will-change:transform;touch-action:none;cursor:grab}
.x .row{display:flex;align-items:center;gap:9px;height:28px;padding:0 13px;font-size:13px;font-weight:700}
.x .row i{flex:none;width:18px;height:18px;border-radius:6px;background:color-mix(in srgb,var(--ink) 14%,var(--paper))}
.x .row small{margin-left:auto;font-size:12px;font-weight:400;color:var(--mut)}
.x .gap{position:absolute;left:0;right:0;height:0;overflow:hidden;display:flex;align-items:center;justify-content:center;
 font-size:12px;font-weight:800;white-space:nowrap;background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--fg) 42%,var(--bg)) 0 2px,#0000 2px 11px)}
.x .gap.top{top:0;border-radius:14px 14px 0 0}
.x .gap.bot{bottom:0;border-radius:0 0 14px 14px}
.x .gap span{padding:1px 7px;border-radius:99px;background:var(--bg)}`,
            html: '<span class="cap">设置</span><div class="view"><div class="gap top"><span>到顶了</span></div><div class="gap bot"><span>到底了</span></div>' +
              '<div class="body"><div class="row"><i></i>无线局域网<small>已连接</small></div><div class="row"><i></i>蓝牙<small>开</small></div><div class="row"><i></i>通知</div><div class="row"><i></i>通用</div></div></div>',
            js(root, api) {
              const view = api.q('.view'), body = api.q('.body'), gt = api.q('.gap.top'), gb = api.q('.gap.bot');
              const band = spring(230, 9);
              let top = 0, on = false, y0 = 0, top0 = 0;
              const max = () => Math.max(0, body.offsetHeight - view.clientHeight);
              /* 越拉越紧:拉出 d 像素,内容只走 d × (1 − d / 260) */
              const resist = (d) => d * (1 - d / 260);
              const render = () => {
                const o = band.x;
                body.style.transform = 'translateY(' + (o - top).toFixed(2) + 'px)';
                gt.style.height = Math.max(0, o).toFixed(2) + 'px';
                gb.style.height = Math.max(0, -o).toFixed(2) + 'px';
              };
              api.on(root, 'pointerdown', (e) => {
                if (!e.target.closest('.view')) return;
                if (e.isTrusted && root.setPointerCapture) { try { root.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件没有可捕获的指针 */ } }
                on = true; y0 = e.clientY; top0 = top; band.x = 0; band.v = 0;
              });
              api.on(root, 'pointermove', (e) => {
                if (!on || !(e.buttons & 1)) return;
                const raw = e.clientY - y0, room = raw > 0 ? top0 : max() - top0;   /* 这个方向还能正常滚动多少 */
                const scroll = clamp(Math.abs(raw), 0, room), rest = Math.abs(raw) - scroll;
                top = clamp(top0 - Math.sign(raw) * scroll, 0, max());
                band.x = Math.sign(raw) * resist(rest);
                render();
              });
              const up = () => { if (on) { on = false; band.v = 0; } };
              api.on(root, 'pointerup', up);
              api.on(root, 'pointercancel', up);
              api.tick((t, dt) => { if (!on && band.x) { band.step(Math.min(dt, 0.033)); render(); } });
            },
        },
        {
            label: '下拉刷新', size: 'h', how: 'drag',
            ghost: { period: 5000, at: route([[0, 0.5, 0.42], [0.1, 0.5, 0.42], [0.3, 0.5, 0.92], [0.72, 0.5, 0.92], [0.84, 0.5, 0.42]]), down: (u) => u > 0.1 && u < 0.32 },
            css: `.x{user-select:none;-webkit-user-select:none}
.x .view{position:absolute;left:12px;right:12px;top:30px;height:70px;border-radius:14px;overflow:hidden}
.x .body{position:absolute;left:0;right:0;top:0;padding:5px 0;border-radius:14px;background:var(--paper);color:var(--ink);box-shadow:0 0 0 1px color-mix(in srgb,var(--ink) 24%,var(--paper));will-change:transform;touch-action:none;cursor:grab}
.x .row{display:flex;align-items:center;gap:8px;height:27px;padding:0 12px;font-size:12px;font-weight:700;white-space:nowrap}
.x .row i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--acc)}
.x .row.new{animation:rubber-band-new 1.6s ease-out}
@keyframes rubber-band-new{0%,25%{background:color-mix(in srgb,var(--acc) 30%,var(--paper))}100%{background:#0000}}
.x .ind{position:absolute;left:0;right:0;top:0;height:26px;display:flex;align-items:center;justify-content:center;gap:7px;font-size:12px;font-weight:800;white-space:nowrap;opacity:0}
.x .ind svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;transition:transform .2s ease}
.x .ind .arrow{transform:rotate(180deg)}
.x.ready .ind .arrow{transform:none}
.x .ind .spin{display:none}
.x.busy .ind .arrow{display:none}
.x.busy .ind .spin{display:block;transform:none;animation:rubber-band-spin .8s linear infinite}
@keyframes rubber-band-spin{to{rotate:360deg}}
.x .ind .spin path{stroke:color-mix(in srgb,var(--fg) 25%,transparent)}
.x .ind .spin path:last-child{stroke:currentColor}`,
            html: '<div class="view"><div class="ind"><svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>' +
              '<svg class="spin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M21 12a9 9 0 0 0-9-9"/></svg><b>下拉刷新</b></div>' +
              '<div class="body"><div class="row"><i></i>张小满 赞了你的作品</div><div class="row"><i></i>设计周报已发布</div><div class="row"><i></i>站会改到周三上午</div></div></div>',
            js(root, api) {
              const view = api.q('.view'), body = api.q('.body'), ind = api.q('.ind'), label = api.q('.ind b');
              const THRESH = 40, band = spring(210, 16);
              const FEED = ['阿哲 评论:配色很舒服', '小满 回复:标题再大一点', '林一 收藏了你的作品', '阿哲 赞了你的作品'];
              let feed = 0, pull = 0, on = false, y0 = 0, busy = false;
              const resist = (d) => d * (1 - d / 260);
              const render = () => {
                body.style.transform = 'translateY(' + pull.toFixed(2) + 'px)';
                ind.style.opacity = Math.min(1, pull / 26).toFixed(2);
                ind.style.transform = 'translateY(' + (Math.min(pull, 60) - 26) / 2 + 'px)';
              };
              api.on(root, 'pointerdown', (e) => {
                if (busy || !e.target.closest('.view')) return;
                if (e.isTrusted && root.setPointerCapture) { try { root.setPointerCapture(e.pointerId); } catch (err) { /* 同上 */ } }
                on = true; y0 = e.clientY; band.x = 0; band.v = 0;
                root.classList.toggle('ready', pull >= THRESH);
              });
              api.on(root, 'pointermove', (e) => {
                if (!on || !(e.buttons & 1)) return;
                pull = resist(Math.max(0, e.clientY - y0));
                const ok = pull >= THRESH;
                root.classList.toggle('ready', ok);
                label.textContent = ok ? '松开刷新' : '下拉刷新';
                render();
              });
              const up = () => {
                if (!on) return;
                on = false; band.x = pull; band.v = 0;
                if (pull < THRESH) return;                  /* 没拉过阈值:弹回去就算了 */
                busy = true; root.classList.remove('ready'); root.classList.add('busy'); label.textContent = '正在刷新';
                api.after(900, () => {                       /* 刷新完:最上面多一条新动态,最旧的挤出去 */
                  const row = document.createElement('div');
                  row.className = 'row new'; row.innerHTML = '<i></i>' + FEED[feed++ % FEED.length];
                  body.prepend(row);
                  const rows = api.qa('.row');
                  if (rows.length > 3) rows[rows.length - 1].remove();
                });
                api.after(1250, () => { busy = false; root.classList.remove('busy'); label.textContent = '下拉刷新'; band.x = pull; band.v = 0; });
              };
              api.on(root, 'pointerup', up);
              api.on(root, 'pointercancel', up);
              let was = 0;
              api.tick((t, dt) => {
                if (busy) pull += (THRESH - pull) * Math.min(1, dt * 18);   /* 松手后先停在阈值位置 */
                else if (!on) pull = band.step(Math.min(dt, 0.033));
                if (Math.abs(pull - was) > 0.05) { was = pull; render(); }
              });
            },
        },
        {
          label: '滚动回弹', size: 'h', how: 'scroll',
          scroll: { period: 6000 },
          /* 引擎让容器来回滚动;滚到底或顶到头的那一刻,用弹簧把里面的面板多推出去一点再弹回 */
          css: `.x .box{position:absolute;left:12px;right:12px;top:30px;height:70px;border-radius:14px;overflow:hidden}
.x .scroll{position:absolute;inset:0;overflow:auto;overscroll-behavior:contain}
.x .body{padding:4px 0;border-radius:14px;background:var(--paper);color:var(--ink);box-shadow:0 0 0 1px color-mix(in srgb,var(--ink) 24%,var(--paper));will-change:transform}
.x .row{display:flex;align-items:center;gap:9px;height:28px;padding:0 13px;font-size:12px;font-weight:700}
.x .row i{flex:none;width:18px;height:18px;border-radius:6px;background:color-mix(in srgb,var(--ink) 14%,var(--paper))}
.x .row small{margin-left:auto;font-weight:400;color:var(--mut)}
.x .gap{position:absolute;left:0;right:0;height:0;bottom:0;overflow:hidden;pointer-events:none;display:flex;align-items:center;justify-content:center;
 font-size:12px;font-weight:800;background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--fg) 42%,var(--bg)) 0 2px,#0000 2px 11px)}
.x .gap span{padding:1px 7px;border-radius:99px;background:var(--bg)}`,
          html: '<div class="box"><div class="gap"><span>到底了</span></div><div class="scroll" data-scroll><div class="body">' +
            '<div class="row"><i></i>飞行模式</div><div class="row"><i></i>无线局域网<small>已连接</small></div><div class="row"><i></i>蓝牙<small>开</small></div><div class="row"><i></i>蜂窝网络</div><div class="row"><i></i>通知</div></div></div></div>',
          js(root, api) {
            const sc = api.q('.scroll'), body = api.q('.body'), gap = api.q('.gap');
            const band = spring(230, 9);
            let wasBot = false, wasTop = true;
            api.tick((t, dt) => {
              const max = sc.scrollHeight - sc.clientHeight;
              const bot = sc.scrollTop > max - 0.6, top = sc.scrollTop < 0.6;
              if (bot && !wasBot) band.v = -560;           /* 到底:面板被惯性再往上带一点 */
              if (top && !wasTop) band.v = 560;
              wasBot = bot; wasTop = top;
              band.step(Math.min(dt, 0.033));
              if (band.x) { body.style.transform = 'translateY(' + band.x.toFixed(2) + 'px)'; gap.style.height = Math.max(0, -band.x).toFixed(2) + 'px'; }
            });
          },
        },
      ],
    },

    /* ============ 土狼时间 ============ */
    {
      id: 'coyote-time', zh: '土狼时间', en: 'Coyote Time', desc: '容错的跳跃时机',
      demos: [
        scene(true), scene(false),
        {
          label: '宽限窗口', size: 'w',
          /* 一条时间轴:跑出平台后的 100ms 画成虚线;小方块每轮扫过去一次 */
          css: `.x .cap{position:absolute;left:14px;top:8px;font-size:12px;font-weight:800}
.x .tl{position:absolute;left:0;right:0;top:58px;height:10px}
.x .ground,.x .dash,.x .late,.x .hot{position:absolute;top:1px;height:8px;border-radius:4px}
.x .ground{left:4%;width:18%;background:color-mix(in srgb,var(--fg) 62%,var(--bg))}
.x .dash{left:22%;width:30%;border-radius:0;background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--fg) 55%,var(--bg)) 0 7px,#0000 7px 13px);transition:background .15s ease}
.x .hot{left:22%;width:30%;border-radius:0;background:repeating-linear-gradient(90deg,var(--acc) 0 7px,#0000 7px 13px);opacity:0;transition:opacity .12s ease}
.x.inside .hot{opacity:1}
.x .late{left:52%;width:30%;border-radius:0;height:2px;top:4px;background:color-mix(in srgb,var(--fg) 22%,var(--bg))}
.x .tick{position:absolute;top:-5px;width:2px;height:20px;border-radius:1px;background:var(--fg)}
.x .tick.l{left:22%}.x .tick.r{left:52%}
.x .ms{position:absolute;top:26px;translate:-50% 0;font-size:12px;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}
.x .ms.l{left:22%}.x .ms.r{left:52%}
.x .run{position:absolute;top:-5px;width:20px;height:20px;border-radius:5px;background:var(--acc);box-shadow:0 3px 8px color-mix(in srgb,#000 28%,transparent)}
.x .key{position:absolute;top:-46px;translate:-50% 0;display:flex;align-items:center;gap:5px;padding:4px 8px;border-radius:8px;font-size:12px;font-weight:800;
 color:var(--ink);background:var(--paper);box-shadow:0 4px 10px color-mix(in srgb,#000 16%,transparent);white-space:nowrap;transition:scale .15s cubic-bezier(.2,1.6,.4,1),background .15s ease,color .15s ease}
.x .key::after{content:"";position:absolute;left:50%;bottom:-5px;width:8px;height:8px;background:var(--paper);transform:translateX(-50%) rotate(45deg)}
.x .key.l{left:40%}.x .key.r{left:70%}
.x .key svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.x .key.l svg{display:none}
.x.past .key.l{background:var(--acc);color:var(--on-acc,var(--ink));scale:1.1}
.x.past .key.l svg{display:block}
.x .key.r{color:var(--mut);box-shadow:none;scale:.94}
.x .key.r::after{box-shadow:none}
.x.past .key.r{opacity:1;background:var(--ink);color:var(--paper);box-shadow:0 4px 10px color-mix(in srgb,#000 16%,transparent);scale:1.1}
.x.past .key.r::after{background:var(--ink)}
.x .key.r svg{display:none}
.x.past .key.r svg{display:block}
.x .key b{display:none}
.x .say{position:absolute;right:14px;top:86px;font-size:12px;font-weight:800;opacity:0;transition:opacity .15s ease}
.x .say.no{color:var(--mut);font-weight:400}
.x.inside .say.yes{opacity:1}
.x.past .say.no{opacity:1}`,
          html: '<span class="cap">跑出平台之后</span><div class="tl"><i class="ground"></i><i class="dash"></i><i class="hot"></i><i class="late"></i>' +
            '<i class="tick l"></i><i class="tick r"></i><span class="ms l">0ms</span><span class="ms r">100ms</span>' +
            '<span class="key l"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON.check + '"/></svg>60ms 按跳</span>' +
            '<span class="key r"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>160ms 按跳</span>' +
            '<i class="run"></i></div><span class="say yes">还能起跳</span><span class="say no">来不及了</span>',
          js(root, api) {
            onAcc(api);
            const run = api.q('.run'), T = 3.4;
            api.tick((t) => {
              const ms = VC.reduced ? 90 : Math.max(0, Math.min(200, ((t % T) - 0.5) / 1.8 * 200));     /* 0.5 秒后出发,1.8 秒走完 200ms */
              run.style.left = (ms <= 0 ? 8 : 22 + ms * 0.3).toFixed(2) + '%';       /* 平台右端是 0ms,之后每 100ms 占 30% */
              root.classList.toggle('inside', ms >= 60 && ms < 160);
              root.classList.toggle('past', ms >= 160);
            });
          },
        },
      ],
    },
    /* ============ 乐观 UI ============ */
    {
      id: 'optimistic-ui', zh: '乐观 UI', en: 'Optimistic UI', desc: '即时更新 UI',
      demos: [
        (function () {
          const aim = { x: 0, y: 0 };
          return {
            label: '发消息', size: 't', how: 'click',
            ghost: { period: 5000, at: route([[0].concat([() => aim.x + 150, () => aim.y + 70]), [0.14].concat([() => aim.x, () => aim.y])]), click: [0.22] },
            css: `.x .chat{position:absolute;left:12px;right:12px;top:30px;bottom:30px;display:flex;flex-direction:column;gap:5px;padding:8px 9px;border-radius:14px;
 background:var(--paper);color:var(--ink);box-shadow:0 8px 20px color-mix(in srgb,#000 14%,transparent),0 0 0 1px color-mix(in srgb,var(--ink) 12%,var(--paper))}
.x .head{display:flex;align-items:center;gap:8px;height:28px;padding:0 2px 6px;font-size:12px;font-weight:800}
.x .head i{width:22px;height:22px;border-radius:50%;background:var(--acc);color:var(--on-acc,var(--ink));display:grid;place-items:center;font-style:normal}
.x .head small{margin-left:auto;font-weight:400;color:var(--mut)}
.x .msg{display:flex;align-items:center;gap:5px;max-width:82%;padding:4px 10px;border-radius:13px 13px 13px 4px;background:color-mix(in srgb,var(--ink) 7%,var(--paper));font-size:12px;font-weight:700;line-height:1.4}
.x .msg.me{align-self:flex-end;border-radius:13px 13px 4px 13px;background:var(--ink);color:var(--paper)}
.x .msg svg{flex:none;width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;opacity:.8}
.x .msg .ok{display:none}.x .msg.sent .ok{display:block}.x .msg.sent .wait{display:none}
.x .later{animation:optimistic-ui-in .2s ease-out}
.x .out{animation:optimistic-ui-out .24s ease-in both}
@keyframes optimistic-ui-in{from{opacity:0;translate:0 6px;scale:.92}}
@keyframes optimistic-ui-out{to{opacity:0;translate:0 4px;scale:.96}}
@keyframes optimistic-ui-spin{to{rotate:360deg}}
.x .typing{display:flex;align-items:center;gap:4px;height:28px;padding:0 12px;border-radius:13px;background:color-mix(in srgb,var(--ink) 7%,var(--paper))}
.x .typing i{width:6px;height:6px;border-radius:50%;background:var(--ink);opacity:.35;animation:optimistic-ui-dot 1s ease-in-out infinite}
.x .typing i:nth-child(2){animation-delay:.15s}.x .typing i:nth-child(3){animation-delay:.3s}
@keyframes optimistic-ui-dot{50%{opacity:1;translate:0 -3px}}
.x .spacer{flex:1}
.x .form{display:flex;gap:6px}
.x .field{flex:1;min-width:0;display:flex;align-items:center;height:26px;padding:0 11px;border-radius:9px;background:color-mix(in srgb,var(--ink) 7%,var(--paper));font-size:12px;white-space:nowrap;overflow:hidden}
.x .field:empty::before{content:"输入消息…";color:var(--mut)}
.x .send{flex:none;height:26px;padding:0 14px;border:0;border-radius:9px;background:var(--acc);color:var(--on-acc,var(--ink));font:inherit;font-size:12px;font-weight:800;cursor:pointer;transition:scale .1s ease}
.x.press .send{scale:.94}`,
            html: '<div class="chat"><div class="head"><i>林</i>林小满<small>在线</small></div><div class="spacer"></div><div class="msg">首页加载有点慢,能优化一下吗?</div>' +
              '<div class="msg me sent">' + icon('check').replace('<svg', '<svg class="ok"') + '先加一个骨架屏试试。</div>' +
              '<div class="anchor"></div><div class="form"><span class="field">过渡再快一点可以吗?</span><button class="send" type="button">发送</button></div></div>',
            js(root, api) {
              onAcc(api);
              aimAt(api, '.send', aim);
              const anchor = api.q('.anchor'), field = api.q('.field'), TEXT = field.textContent, send = api.q('.send');
              const bubble = (cls, html) => {
                const el = document.createElement('div');
                el.className = cls + ' later'; el.innerHTML = html;
                anchor.parentNode.insertBefore(el, anchor.nextSibling);
                return el;
              };
              const clock = icon('check').replace('<svg', '<svg class="wait"').replace(ICON.check, 'M12 7v5l3 2M21 12a9 9 0 1 1-9-9');
              let mine = null, reply = null, busy = false;
              api.on(send, 'pointerdown', () => root.classList.add('press'));
              api.on(send, 'pointerup', () => root.classList.remove('press'));
              api.tap((e) => {
                if (!e.target.closest('.send') || busy) return;
                busy = true; field.textContent = '';
                mine = bubble('msg me pend', clock + TEXT);                     /* 消息立刻出现在对话里 */
                api.after(1000, () => { mine.classList.remove('pend'); mine.classList.add('sent'); });   /* 稍后才确认已发送 */
                api.after(1700, () => { reply = bubble('typing', '<i></i><i></i><i></i>'); });
                api.after(2500, () => { reply.remove(); reply = bubble('msg', '好,体感快多了。'); });
                api.after(3700, () => {                                          /* 悄悄复位 */
                  mine.classList.add('out'); reply.classList.add('out');
                  api.after(260, () => { mine.remove(); reply.remove(); mine = reply = null; field.textContent = TEXT; busy = false; });
                });
              });
            },
          };
        })(),
        {
          label: '点赞', size: 'h', how: 'click',
          /* 幽灵光标默认点瓦片正中偏下的位置,按钮就放在那里 */
          css: `.x .state{position:absolute;left:0;right:0;top:38px;text-align:center;font-size:12px;font-weight:700;opacity:.72;transition:opacity .2s ease}
.x .state svg{display:none;width:12px;height:12px;vertical-align:-2px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round}
.x.busy .state svg{display:inline-block;animation:optimistic-ui-spin .8s linear infinite}
.x .like{position:absolute;left:50%;top:58px;translate:-50% 0;display:flex;align-items:center;gap:7px;height:44px;padding:0 22px;border:0;border-radius:22px;cursor:pointer;
 background:var(--paper);color:var(--ink);font:inherit;font-size:17px;font-weight:900;font-variant-numeric:tabular-nums;box-shadow:0 6px 16px color-mix(in srgb,#000 16%,transparent);
 transition:scale .12s ease,background .18s ease,color .18s ease}
.x .like svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linejoin:round;transition:fill .15s ease,scale .3s cubic-bezier(.2,1.9,.4,1)}
.x.on .like{background:var(--acc);color:var(--on-acc,var(--ink));box-shadow:0 6px 16px color-mix(in srgb,#000 16%,transparent),0 0 0 1.5px color-mix(in srgb,var(--on-acc,var(--ink)) 45%,transparent)}
.x.on .like svg{fill:currentColor;scale:1.18}
.x.press .like{scale:.94}
.x .like b{display:inline-block}
.x .like b.pop{animation:optimistic-ui-pop .3s cubic-bezier(.2,1.6,.4,1)}
@keyframes optimistic-ui-pop{from{scale:1.6}}`,
          html: '<div class="state">点一下,数字立刻 +1</div><button class="like" type="button" aria-label="点赞"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg><b>128</b></button>',
          js(root, api) {
            onAcc(api);
            const btn = api.q('.like'), n = api.q('.like b'), state = api.q('.state');
            const BASE = 128, OK = icon('check').replace('<svg', '<svg class="ok"');
            let liked = false;
            api.on(root, 'pointerdown', (e) => { if (e.target.closest('.like')) root.classList.add('press'); });
            api.on(root, 'pointerup', () => root.classList.remove('press'));
            api.tap((e) => {
              if (!e.target.closest('.like')) return;
              liked = !liked; busy = true;                                   /* 先改界面,不等服务器 */
              root.classList.toggle('on', liked);
              n.textContent = BASE + (liked ? 1 : 0);
              n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop');
              state.classList.toggle('busy', liked);
              state.innerHTML = liked ? '先点亮,再同步' : '已取消';
              api.after(750, () => {                                          /* 稍后服务器才确认 */
                if (liked) { state.classList.remove('busy'); state.innerHTML = OK + '已同步'; }
              });
            });
          },
        },
        (function () {
          const aim = { x: 0, y: 0 };
          return {
            label: '待办勾选', size: 'h', how: 'click',
            /* 幽灵:先点第一行(成功),再点第三行(服务器拒绝,勾选被还原) */
            ghost: {
              period: 5000,
              at: route([[0].concat([() => aim.x, () => aim.y + 34]), [0.2].concat([() => aim.x, () => aim.y]), [0.42].concat([() => aim.x, () => aim.y]), [0.6].concat([() => aim.x, () => aim.y + 48]), [0.98].concat([() => aim.x, () => aim.y + 48])]),
              click: [0.3, 0.7],
            },
            css: `.x .list{position:absolute;left:12px;right:12px;top:30px;padding:5px 10px;border-radius:14px;background:var(--paper);color:var(--ink);box-shadow:0 8px 20px color-mix(in srgb,#000 14%,transparent)}
.x .todo{display:flex;align-items:center;gap:8px;height:22px;font-size:12px;font-weight:700;cursor:pointer;user-select:none;-webkit-user-select:none}
.x .box{flex:none;display:grid;place-items:center;width:16px;height:16px;border-radius:5px;border:1.5px solid color-mix(in srgb,var(--ink) 45%,var(--paper));transition:background .12s ease,border-color .12s ease}
.x .box svg{width:11px;height:11px;fill:none;stroke:currentColor;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round;scale:0;transition:scale .16s cubic-bezier(.2,1.8,.4,1)}
.x .todo.on .box{background:var(--acc);border-color:var(--acc);color:var(--on-acc,var(--ink))}
.x .todo.on .box svg{scale:1}
.x .todo span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:opacity .15s ease}
.x .todo.on span{text-decoration:line-through;opacity:.5}
.x .todo small{flex:none;margin-left:auto;font-size:12px;font-weight:400;color:var(--mut);white-space:nowrap;opacity:0;transition:opacity .15s ease}
.x .todo.sync small{opacity:1}
.x .todo.deny{animation:optimistic-ui-shake .32s ease}
.x .todo.bad span{color:var(--mut);font-weight:400}
@keyframes optimistic-ui-shake{20%,60%{translate:-3px 0}40%,80%{translate:3px 0}}`,
            html: '<div class="list"><div class="todo"><i class="box">' + icon('check') + '</i><span>整理首页文案</span><small></small></div>' +
              '<div class="todo"><i class="box">' + icon('check') + '</i><span>同步设计稿</span><small></small></div>' +
              '<div class="todo"><i class="box">' + icon('check') + '</i><span>订周四会议室</span><small></small></div></div>',
            js(root, api) {
              onAcc(api);
              aimAt(api, '.todo', aim);
              api.qa('.todo').forEach((row, i) => {
                api.on(row, 'click', () => {
                  if (row.classList.contains('deny')) return;
                  const on = !row.classList.contains('on'), small = row.querySelector('small');
                  row.classList.toggle('on', on); row.classList.add('sync');  /* 一点就勾上 */
                  small.textContent = '同步中';
                  api.after(700, () => {
                    if (i === 2 && on) {                                         /* 服务器说不行:还原 */
                      const name = row.querySelector('span').textContent;
                      row.classList.remove('on', 'sync'); row.classList.add('deny', 'bad');
                      row.querySelector('span').textContent = '没订到,已还原';
                      api.after(1700, () => { row.classList.remove('deny', 'bad'); row.querySelector('span').textContent = name; });
                    } else { row.classList.remove('sync'); small.textContent = on ? '已同步' : ''; }
                  });
                });
              });
            },
          };
        })(),
      ],
    },

    /* ============ 感知延迟 ============ */
    {
      id: 'perceived-speed', zh: '感知延迟', en: 'Perceived Latency', desc: '让体验感觉更快',
      demos: [
        {
          label: '骨架屏', size: 'w',
          /* 前 36% 画骨架,随后换成真内容,停一会儿再悄悄换回骨架 */
          css: `.x .cap{position:absolute;left:14px;top:8px;font-size:12px;font-weight:800}
.x .card{position:absolute;left:12px;right:12px;top:30px;height:70px;display:flex;align-items:center;gap:11px;padding:0 14px;border-radius:14px;
 background:var(--paper);color:var(--ink);box-shadow:0 8px 20px color-mix(in srgb,#000 14%,transparent)}
.x .ava,.x .line{position:relative;overflow:hidden;border-radius:6px;background:color-mix(in srgb,var(--ink) 10%,var(--paper))}
.x .ava{flex:none;width:38px;height:38px;border-radius:50%}
.x .lines{flex:1;display:grid;gap:8px}
.x .line{height:9px}.x .line:last-child{width:62%}
.x .ava::after,.x .line::after{content:"";position:absolute;inset:0;translate:-100% 0;
 background:linear-gradient(90deg,#0000,color-mix(in srgb,var(--paper) 70%,transparent),#0000);animation:perceived-speed-sweep 1.4s ease-in-out infinite}
@keyframes perceived-speed-sweep{to{translate:100% 0}}
.x .real{position:absolute;inset:0;display:flex;align-items:center;gap:11px;padding:0 14px;opacity:0;transition:opacity .3s ease}
.x .real .ava{background:var(--acc);color:var(--on-acc,var(--ink));display:grid;place-items:center;font-size:15px;font-weight:900;overflow:hidden}
.x .real b{display:block;font-size:13px;line-height:1.3}
.x .real small{display:block;font-size:12px;line-height:1.3;color:var(--mut)}
.x .note{position:absolute;right:14px;top:8px;font-size:12px;font-weight:700;opacity:.75;transition:opacity .2s ease}
.x.ready .real{opacity:1}
.x.ready .ava,.x.ready .line{visibility:hidden}
.x.ready .note{opacity:0}`,
          html: '<span class="cap">骨架屏先出场</span><span class="note">加载中…</span><div class="card"><span class="ava"></span><div class="lines"><i class="line"></i><i class="line"></i></div>' +
            '<div class="real"><span class="ava">林</span><div><b>林小满 上传了 3 张设计稿</b><small>首页改版　2 分钟前</small></div></div></div>',
          js(root, api) { onAcc(api); api.tick((t) => root.classList.toggle('ready', VC.reduced || (t % 3.8) > 1.25)); },
        },
        {
          label: '进度条', size: 'h',
          css: `.x .row{position:absolute;left:14px;right:14px;top:38px;display:flex;align-items:baseline;justify-content:space-between}
.x .row small{font-size:12px;font-weight:700;opacity:.75}
.x .pct{font-size:22px;font-weight:900;font-variant-numeric:tabular-nums;line-height:1}
.x .bar{position:absolute;left:14px;right:14px;top:64px;height:10px;border-radius:5px;overflow:hidden;background:color-mix(in srgb,var(--fg) 18%,var(--bg))}
.x .bar i{position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:var(--acc);width:calc(var(--p,0) * 100%)}
.x .tick{position:absolute;left:14px;right:14px;top:84px;font-size:12px;font-weight:700;opacity:.75;transition:opacity .2s ease}
.x .tick em{font-style:normal;opacity:0;transition:opacity .2s ease}
.x .tick.fast em{opacity:1}.x.done .tick em{opacity:0}
.x.done .tick{opacity:0}
.x .ok{position:absolute;left:14px;top:84px;font-size:12px;font-weight:800;opacity:0;transition:opacity .2s ease}
.x.done .ok{opacity:1}`,
          html: '<div class="row"><small>先快后慢</small><span class="pct">0%</span></div><div class="bar"><i></i></div>' +
            '<div class="tick"><em>0–300ms 冲到 80%</em></div><span class="ok">1.6 秒完成,体感更快</span>',
          js(root, api) {
            const pct = api.q('.pct'), bar = api.q('.bar i'), tick = api.q('.tick'), T = 3.6;
            api.tick((t) => {
              const k = VC.reduced ? 0.9 : t % T;                    /* 减弱动态效果:停在 88% */
              /* 0–0.3 秒冲到 80%,之后 1.3 秒爬完剩下的 20%:同样的总时长,前面动得快就让人觉得快 */
              const p = k < 0.3 ? 0.8 * (1 - Math.pow(1 - k / 0.3, 3)) : k < 1.6 ? 0.8 + 0.2 * ((k - 0.3) / 1.3) : k < 3.2 ? 1 : 0;
              root.classList.toggle('done', k >= 1.6 && k < 3.2);
              tick.classList.toggle('fast', k < 0.3);
              root.style.setProperty('--p', p.toFixed(4));
              pct.textContent = Math.round(p * 100) + '%';
            });
          },
        },
        (function () {
          const aim = { x: 0, y: 0 };
          return {
            label: '按下反馈', size: 'h', how: 'click',
            ghost: { period: 4400, at: route([[0].concat([() => aim.x + 120, () => aim.y + 40]), [0.16].concat([() => aim.x, () => aim.y])]), click: [0.3] },
            css: `.x .btn{position:absolute;left:50%;top:36px;translate:-50% 0;overflow:hidden;width:128px;height:40px;border:0;border-radius:20px;cursor:pointer;
 background:var(--paper);color:var(--ink);font:inherit;font-size:13px;font-weight:800;box-shadow:0 6px 16px color-mix(in srgb,#000 16%,transparent);transition:scale .1s ease,background .2s ease,color .2s ease}
.x.press .btn{scale:.95}
.x.done .btn{background:var(--acc);color:var(--on-acc,var(--ink))}
.x .btn .rip{position:absolute;left:var(--x,50%);top:var(--y,50%);width:0;height:0;aspect-ratio:1;border-radius:50%;translate:-50% -50%;
 background:color-mix(in srgb,var(--ink) 16%,var(--paper));animation:perceived-speed-ripple .5s ease-out forwards}
@keyframes perceived-speed-ripple{to{width:260px;opacity:0}}
.x .tl{position:absolute;left:28px;right:28px;top:102px;height:3px;border-radius:2px;background:color-mix(in srgb,var(--fg) 34%,var(--bg))}
.x .dot{position:absolute;top:-4px;width:10px;height:10px;border-radius:50%;background:color-mix(in srgb,var(--fg) 30%,var(--bg));transition:background .12s ease,scale .2s cubic-bezier(.2,1.8,.4,1)}
.x .dot.l{left:-5px}.x .dot.r{right:-5px}
.x .lab{position:absolute;top:84px;font-size:12px;font-weight:800;white-space:nowrap;opacity:.75}
.x .lab.l{left:14px}.x .lab.r{right:14px}
.x .hit .dot.l,.x .done .dot.r{background:var(--acc);scale:1.4}`,
            html: '<button class="btn" type="button">保存修改</button><div class="tl"><i class="dot l"></i><i class="dot r"></i></div><span class="lab l">0ms 有反应</span><span class="lab r">900ms 完成</span>',
            js(root, api) {
              onAcc(api);
              aimAt(api, '.btn', aim);
              const btn = api.q('.btn');
              let busy = false;
              /* 按下的那一帧就给反馈:缩一下,再从指针的位置荡开一圈涟漪 */
              api.on(root, 'pointerdown', (e) => {
                if (busy || !e.target.closest('.btn')) return;
                const r = btn.getBoundingClientRect();
                btn.style.setProperty('--x', (e.clientX - r.left).toFixed(1) + 'px');
                btn.style.setProperty('--y', (e.clientY - r.top).toFixed(1) + 'px');
                const rip = document.createElement('span');
                rip.className = 'rip'; btn.appendChild(rip);
                api.after(520, () => rip.remove());
                root.classList.add('press', 'hit'); busy = true;
                api.after(900, () => { btn.textContent = '已保存'; root.classList.add('done'); });     /* 真正的保存要 900ms */
                api.after(2100, () => { btn.textContent = '保存修改'; root.classList.remove('done', 'hit'); busy = false; });
              });
              api.on(root, 'pointerup', () => root.classList.remove('press'));
            },
          };
        })(),
      ],
    },
  ]);
})();

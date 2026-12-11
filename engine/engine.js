/*! VC 引擎:Vibe Coding 术语图鉴共用的示例引擎。
 * 只管:注册术语、渲染卡片、瀑布流定位、配色变量、指针(真实的与幽灵的)、内滚动自动播放、离屏暂停。
 * 页面长什么样全部交给外壳:改 --vc-* 变量,或覆盖 .vc-* 类。写法见 DEMO_CONTRACT.md 与 SHELL_CONTRACT.md。 */
(function () {
  'use strict';
  const VC = (window.VC = window.VC || {});
  const CATS = (VC.cats = [
    { id: 'visual', zh: '视觉风格', en: 'Visual Styles' },
    { id: 'light', zh: '光影与纹理', en: 'Light & Texture' },
    { id: 'motion', zh: '动画', en: 'Animation' },
    { id: 'mouse', zh: '鼠标交互', en: 'Mouse Interaction' },
    { id: 'scroll', zh: '滚动', en: 'Scrolling' },
    { id: 'type', zh: '字体排版', en: 'Typography' },
    { id: 'layout', zh: '布局', en: 'Layout' },
    { id: 'ux', zh: 'UX 模式', en: 'UX Patterns' },
  ]);
  const LAYOUTS = ['www', 'whh', 'hhw', 'qqq', 'thh', 'hht'];
  const HOW = { hover: '悬停', move: '移动鼠标', click: '点击', drag: '拖动', press: '按住', scroll: '滚动' };
  const GHOST = '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M3.5 2.5l5.6 15.2 2.5-6.3 6.6-2.2z" fill="var(--ink,#111)" stroke="var(--paper,#fff)" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const IMGS = {};
  const handlers = {};
  const byCat = {};
  let opts = null, root = null, styleEl = null, io = null;
  let cards = [];
  const live = new Set();
  let rafId = 0, last = 0;
  const state = (VC.state = { cat: 'visual', q: '', page: 0, pageCount: 1, total: 0, terms: [], pal: null });
  VC.reduced = false;

  VC.img = (name) => IMGS[name] || (VC.images && VC.images[name]) || '';
  VC.addImages = (o) => Object.assign(IMGS, o);
  VC.debug = () => ({ cards: cards.length, live: live.size, raf: !!rafId, hidden: document.hidden, reduced: VC.reduced, time: cards.map((c) => +c.time.toFixed(2)), ticks: cards.map((c) => c.ticks.length) });
  VC.on = (evt, fn) => { (handlers[evt] = handlers[evt] || []).push(fn); return VC; };
  const emit = (evt, data) => {
    (handlers[evt] || []).forEach((f) => f(data));
    if (root) root.dispatchEvent(new CustomEvent('vc:' + evt, { detail: data, bubbles: true }));
  };

  /* ---------- 术语注册与校验 ---------- */
  VC.register = (catId, list) => { (byCat[catId] = byCat[catId] || []).push(...list); };
  VC.all = () => {
    const out = [];
    CATS.forEach((c) => (byCat[c.id] || []).forEach((t) => { t.cat = c.id; t.no = out.length + 1; out.push(t); }));
    return out;
  };
  VC.has = (id) => CATS.some((c) => (byCat[c.id] || []).some((t) => t.id === id));
  VC.byId = (id) => VC.all().find((t) => t.id === id) || null;

  VC.validate = () => {
    const errs = [], ids = new Set(), kf = new Map();
    CATS.forEach((c) => (byCat[c.id] || []).forEach((t) => {
      const where = c.id + '/' + (t.id || '(无 id)');
      ['id', 'zh', 'en', 'desc'].forEach((k) => { if (!t[k]) errs.push(where + ':缺少 ' + k); });
      if (ids.has(t.id)) errs.push(where + ':id 重复');
      ids.add(t.id);
      if (!t.demos || t.demos.length !== 3) errs.push(where + ':demos 必须正好 3 个');
      (t.demos || []).forEach((d, i) => {
        const w = where + '[' + i + ']';
        if (!d.label) errs.push(w + ':缺少 label');
        if (!'whqt'.includes(d.size || 'w')) errs.push(w + ':size 只能是 w / h / q / t');
        if (!d.html) errs.push(w + ':缺少 html');
        if (d.how && !HOW[d.how]) errs.push(w + ':how 只能是 ' + Object.keys(HOW).join(' / '));
        const css = String(d.css || '');
        css.replace(/@keyframes\s+([\w-]+)/g, (m, n) => {
          if (!n.startsWith(t.id)) errs.push(w + ':keyframes 名「' + n + '」要以术语 id 开头');
          else if (kf.has(n) && kf.get(n) !== w) errs.push(w + ':keyframes 重名「' + n + '」');
          else kf.set(n, w);
          return m;
        });
        css.replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
          .replace(/@(media|supports)[^{]*\{/g, '{')
          .split('}').forEach((chunk) => {
            const sel = chunk.split('{')[0].trim();
            if (sel && !sel.includes('.x')) errs.push(w + ':选择器要以 .x 开头 →「' + sel.slice(0, 40) + '」');
          });
      });
      const seq = (t.demos || []).map((d) => d.size || 'w').join('');
      if (!LAYOUTS.includes(seq)) errs.push(where + ':三个示例的尺寸组合「' + seq + '」不合法,可用:' + LAYOUTS.join(' / '));
    }));
    return errs;
  };

  /* ---------- 配色 ---------- */
  const palette = () => opts.palettes.find((p) => p.id === state.pal) || opts.palettes[0];
  function lum(hex) {
    let h = String(hex).replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const v = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  function onColor(p, bg) {
    let best = p.ink, bc = 0;
    for (const k of [p.ink, p.paper, '#111111', '#ffffff']) {
      const r = contrast(k, bg);
      if (r >= 4.5) return k;
      if (r > bc) { bc = r; best = k; }
    }
    return best;
  }
  function tint(tile, k) {
    const p = palette(), n = p.colors.length;
    const a = ((k % n) + n) % n, b = (a + 3) % n;
    const s = tile.el.style;
    s.setProperty('--bg', p.colors[a]);
    s.setProperty('--fg', onColor(p, p.colors[a]));
    s.setProperty('--b2', p.colors[b]);
    s.setProperty('--f2', onColor(p, p.colors[b]));
  }
  VC.setPalette = (id, silent) => {
    const p = opts.palettes.find((x) => x.id === id) || opts.palettes[0];
    state.pal = p.id;
    const s = opts.scope.style;
    s.setProperty('--paper', p.paper);
    s.setProperty('--ink', p.ink);
    s.setProperty('--mut', p.mut);
    s.setProperty('--acc', p.acc);
    p.colors.forEach((c, i) => s.setProperty('--p' + (i + 1), c));
    opts.scope.dataset.pal = p.id;
    cards.forEach((c) => c.tiles.forEach((o, i) => { tint(o, c.term.no - 1 + i); o.cache = {}; }));
    if (!silent) emit('palette', p);
    return p;
  };

  /* ---------- 渲染 ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  function defaultHead(t) {
    return '<header class="vc-head"><span class="vc-no">' + pad(t.no) + '</span>' +
      '<div class="vc-names"><h3 class="vc-zh">' + t.zh + '</h3>' +
      '<button class="vc-en" type="button" data-copy="' + t.en + '" title="复制术语">' + t.en + '</button></div>' +
      '<p class="vc-desc">' + t.desc + '</p></header>';
  }
  function tileHTML(t, d, i) {
    const how = d.how ? ' data-how="' + d.how + '"' : '';
    const noGhost = d.hideGhost ? ' data-noghost' : '';   /* 示例自己画光标时,藏起引擎的箭头 */
    const html = typeof d.html === 'function' ? d.html() : d.html;
    const extra = d.how
      ? '<span class="vc-how">' + (HOW[d.how] || d.how) + '</span>' + (d.how !== 'scroll' ? '<div class="vc-ghost">' + GHOST + '</div>' : '')
      : '';
    return '<div class="vc-demo" data-size="' + (d.size || 'w') + '"' + how + noGhost + '>' +
      '<div class="vc-stage x d-' + t.id + '-' + i + '">' + html + '</div>' +
      '<span class="vc-cap">' + d.label + '</span>' + extra + '</div>';
  }
  const scopeCSS = (css, cls) => String(css || '').replace(/\.x(?![\w-])/g, '.' + cls);

  function buildCard(t, idx) {
    const el = document.createElement('article');
    el.className = 'vc-card';
    el.dataset.id = t.id;
    el.dataset.cat = t.cat;
    el.dataset.no = pad(t.no);
    el.style.setProperty('--i', idx);
    el.setAttribute('data-live', '');
    let head = opts.header ? opts.header(t, idx) : defaultHead(t);
    /* 「场景与案例」放进术语头里,让它属于题块的一部分,而不是另起一行 */
    if (head.indexOf('vc-more') < 0) {
      const btn = '<button class="vc-more" type="button" data-detail="' + t.id + '" aria-haspopup="dialog">场景与案例</button>';
      const cut = head.lastIndexOf('</header>');
      head = cut >= 0 ? head.slice(0, cut) + btn + head.slice(cut) : head + btn;
    }
    el.innerHTML = head + '<div class="vc-demos">' + t.demos.map((d, i) => tileHTML(t, d, i)).join('') + '</div>';
    const card = { el, term: t, idx, time: 0, ticks: [], tiles: [], cleanups: [] };
    const wrap = el.lastElementChild;
    /* 术语头里带 vc-tint 的元素也吃配色:它排在示例前面,拿第一个色块 */
    el.querySelectorAll(':scope > .vc-tint, :scope > .vc-head .vc-tint').forEach((n) => card.tiles.push({ el: n, d: null, stage: n, cache: {} }));
    t.demos.forEach((d, i) => {
      const tileEl = wrap.children[i];
      const tile = { el: tileEl, d, stage: tileEl.querySelector('.vc-stage'), cache: {} };
      card.tiles.push(tile);
      if (d.how || d.js) setup(tile, card, i);
    });
    return card;
  }

  const easeOut = (k) => 1 - Math.pow(1 - k, 3);
  const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  function defaultPath(how) {
    if (how === 'click') return (u, w, h) => { const k = easeOut(Math.min(1, u / 0.34)); return [w / 2 + (1 - k) * w * 0.36, h * 0.56 + (1 - k) * h * 0.42]; };
    if (how === 'press') return (u, w, h) => { const k = easeOut(Math.min(1, u / 0.16)); return [w / 2 + (1 - k) * w * 0.3, h / 2 + (1 - k) * h * 0.4]; };
    if (how === 'drag') return (u, w, h) => [w * (0.22 + easeInOut(Math.min(1, Math.max(0, (u - 0.24) / 0.4))) * 0.56), h * 0.5];
    return (u, w, h) => [w / 2 + Math.sin(u * 6.2832) * w * 0.3, h / 2 + Math.sin(u * 12.566) * h * 0.26];
  }

  /* 一个瓦片的生命周期:指针跟踪、幽灵光标、内滚动自动播放、示例自己的逐帧函数 */
  function setup(tile, card, ti) {
    const tileEl = tile.el, d = tile.d, stage = tile.stage;
    const st = { x: -999, y: -999, in: false, real: false, hold: 0, fns: [] };
    const cleanups = [];
    const api = {
      root: stage, pointer: st, img: VC.img,
      q: (s) => stage.querySelector(s),
      qa: (s) => Array.from(stage.querySelectorAll(s)),
      tick(fn) { st.fns.push(fn); },
      on(el, type, fn, o) { el.addEventListener(type, fn, o); cleanups.push(() => el.removeEventListener(type, fn, o)); },
      every(ms, fn) { const id = setInterval(fn, ms); cleanups.push(() => clearInterval(id)); },
      after(ms, fn) { const id = setTimeout(fn, ms); cleanups.push(() => clearTimeout(id)); },
      tap(fn) { api.on(stage, 'click', fn); },
      onResize(fn) { const ro = new ResizeObserver(() => fn(stage.clientWidth, stage.clientHeight)); ro.observe(stage); cleanups.push(() => ro.disconnect()); },
      size: () => [stage.clientWidth, stage.clientHeight],
      /* 读这个瓦片上算好的颜色变量,按帧缓存;换配色时缓存自动作废 */
      var(name) { return tile.cache[name] || (tile.cache[name] = getComputedStyle(stage).getPropertyValue(name).trim()); },
      /* 每帧把指针到每个匹配元素的距离写进 --dx / --dy,进入半径时加 is-near */
      near(sel, radius) {
        const R = radius == null ? 60 : radius;
        st.fns.push(() => {
          const sr = stage.getBoundingClientRect();
          api.qa(sel).forEach((el) => {
            const r = el.getBoundingClientRect();
            const dx = st.x - (r.left - sr.left + r.width / 2), dy = st.y - (r.top - sr.top + r.height / 2);
            el.style.setProperty('--dx', dx.toFixed(1) + 'px');
            el.style.setProperty('--dy', dy.toFixed(1) + 'px');
            el.classList.toggle('is-near', st.in && Math.hypot(dx, dy) <= R);
          });
        });
        return api;
      },
    };

    /* 真实指针:进来后接管幽灵光标 */
    /* 幽灵光标派发的合成事件也会冒泡到瓦片自己,只认 isTrusted 的真实指针 */
    const move = (e) => {
      if (!e.isTrusted) return;
      const r = stage.getBoundingClientRect();
      st.x = e.clientX - r.left;
      st.y = e.clientY - r.top;
      st.in = true;
      if (!st.real) { st.real = true; tileEl.setAttribute('data-real', ''); }
    };
    api.on(tileEl, 'pointermove', move);
    api.on(tileEl, 'pointerdown', move);
    api.on(tileEl, 'pointerleave', () => { st.real = false; st.in = false; st.x = st.y = -999; tileEl.removeAttribute('data-real'); });

    /* 内滚动:引擎自动来回滚,滚轮或触摸时交给用户,停手 2.8 秒后从当前位置继续 */
    const scroller = d.how === 'scroll' ? stage.querySelector('[data-scroll]') : null;
    let auto = 0, dir = 1, held = false;
    if (scroller) {
      const hold = (e) => { if (e && !e.isTrusted) return; st.hold = performance.now() + 2800; held = true; };
      api.on(tileEl, 'wheel', hold, { passive: true });
      api.on(tileEl, 'pointerdown', hold);
      api.on(tileEl, 'touchstart', hold, { passive: true });
      api.on(tileEl, 'wheel', (e) => {
        const vert = scroller.scrollHeight > scroller.clientHeight + 1;
        const horz = scroller.scrollWidth > scroller.clientWidth + 1;
        if (!vert && !horz) return;
        const delta = e.deltaY !== 0 ? e.deltaY : e.deltaX;
        const max = vert ? scroller.scrollHeight - scroller.clientHeight : scroller.scrollWidth - scroller.clientWidth;
        const pos = vert ? scroller.scrollTop : scroller.scrollLeft;
        /* 滚得到就拦下来交给容器(拦下以后浏览器不会再自己滚,所以这里替它滚),滚到头就放行,让页面继续滚 */
        if (delta < 0 ? pos > 0.5 : pos < max - 0.5) {
          e.preventDefault();
          if (vert) scroller.scrollTop += delta; else scroller.scrollLeft += delta;
        }
      }, { passive: false });
    }
    function autoScroll(dt) {
      const vert = scroller.scrollHeight > scroller.clientHeight + 1;
      const max = vert ? scroller.scrollHeight - scroller.clientHeight : scroller.scrollWidth - scroller.clientWidth;
      if (max <= 0) return;
      if (held) {
        auto = (vert ? scroller.scrollTop : scroller.scrollLeft) / max;
        dir = auto > 0.96 ? -1 : 1;
        held = false;
      }
      const half = ((d.scroll && d.scroll.period) || 9000) / 2;
      auto += (dt * 1000 / half) * dir;
      if (auto >= 1) { auto = 1; dir = -1; } else if (auto <= 0) { auto = 0; dir = 1; }
      const p = 0.5 - 0.5 * Math.cos(auto * Math.PI);
      if (vert) scroller.scrollTop = p * max; else scroller.scrollLeft = p * max;
    }

    /* 幽灵光标:鼠标不在瓦片里时替用户演示,派发的是真实的 pointer / click 事件 */
    const ghost = d.how && d.how !== 'scroll' ? tileEl.querySelector('.vc-ghost') : null;
    let gAt = null, gPeriod = 0, gClicks = [], gDown = null, gPrev = 0, gPrevDown = false;
    const fired = new Set();
    if (ghost) {
      const g = d.ghost || {};
      gPeriod = g.period || (d.how === 'click' ? 3800 : d.how === 'press' ? 4200 : d.how === 'drag' ? 4800 : 5200);
      gAt = g.at || defaultPath(d.how);
      gClicks = g.click || (d.how === 'click' ? [0.42] : []);
      gDown = g.down || (d.how === 'drag' ? (u) => u > 0.24 && u < 0.64 : d.how === 'press' ? (u) => u > 0.18 && u < 0.64 : () => false);
    }
    function fire(el, type, buttons) {
      const r = stage.getBoundingClientRect();
      const init = { bubbles: true, cancelable: true, composed: true, clientX: r.left + st.x, clientY: r.top + st.y, button: 0, view: window };
      if (type === 'click') el.dispatchEvent(new MouseEvent(type, init));
      else el.dispatchEvent(new PointerEvent(type, Object.assign(init, { pointerId: 99, pointerType: 'mouse', isPrimary: true, buttons })));
    }
    function ghostStep() {
      const w = stage.clientWidth, h = stage.clientHeight;
      const u = (card.time % (gPeriod / 1000)) / (gPeriod / 1000);   /* gPeriod 是毫秒,card.time 是秒 */
      if (u < gPrev) fired.clear();
      gPrev = u;
      const pt = gAt(u, w, h);
      if (!pt) { ghost.style.opacity = '0'; return; }
      const x = pt[0], y = pt[1];
      ghost.style.opacity = '1';
      ghost.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      st.x = x; st.y = y; st.in = true;
      const r = stage.getBoundingClientRect();
      const under = document.elementFromPoint(r.left + x, r.top + y);
      const hit = under && stage.contains(under) ? under : null;
      const down = gDown(u);
      if (hit) {
        fire(hit, 'pointermove', down ? 1 : 0);
        if (down !== gPrevDown) fire(hit, down ? 'pointerdown' : 'pointerup', down ? 1 : 0);
      }
      gPrevDown = down;
      gClicks.forEach((c, ci) => {
        if (u < c || fired.has(ci)) return;
        fired.add(ci);
        if (!hit) return;
        fire(hit, 'pointerdown', 1);
        fire(hit, 'pointerup', 0);
        fire(hit, 'click', 0);
      });
    }

    card.ticks.push((dt) => {
      if (ghost && !st.real && !VC.reduced) ghostStep();
      if (scroller && !VC.reduced && performance.now() > st.hold) autoScroll(dt);
      for (let i = 0; i < st.fns.length; i++) {
        try { st.fns[i](card.time, dt); }
        catch (err) { console.error('[VC] 示例运行出错:' + card.term.id + '[' + ti + ']', err); st.fns.splice(i--, 1); }
      }
    });
    if (d.js) {
      try { const done = d.js(stage, api); if (typeof done === 'function') cleanups.push(done); }
      catch (err) { console.error('[VC] 示例初始化出错:' + card.term.id + '[' + ti + ']', err); }
    }
    card.cleanups.push(() => cleanups.forEach((f) => { try { f(); } catch (e) { /* 清理失败不影响别的示例 */ } }));
  }

  VC.clear = () => {
    if (io) cards.forEach((c) => io.unobserve(c.el));
    cards.forEach((c) => c.cleanups.forEach((f) => { try { f(); } catch (e) { /* 同上 */ } }));
    cards = [];
    live.clear();
    if (root) root.textContent = '';
    if (styleEl) styleEl.textContent = '';
    syncLoop();
  };

  VC.render = (list) => {
    VC.clear();
    styleEl.textContent = list.map((t) => t.demos.map((d, i) => scopeCSS(d.css, 'd-' + t.id + '-' + i)).join('\n')).join('\n');
    const frag = document.createDocumentFragment();
    cards = list.map((t, i) => { const c = buildCard(t, i); frag.appendChild(c.el); return c; });
    root.appendChild(frag);
    cards.forEach((c) => { c.tiles.forEach((o, i) => tint(o, c.term.no - 1 + i)); io.observe(c.el); });
    layout();
    requestAnimationFrame(() => cards.forEach((c) => c.el.classList.add('is-in')));
    return cards.length;
  };

  VC.go = (next) => {
    Object.assign(state, next || {});
    if (!CATS.some((c) => c.id === state.cat)) state.cat = 'visual';
    const q = state.q.trim().toLowerCase();
    const all = VC.all();
    let list = q ? all.filter((t) => (t.zh + ' ' + t.en + ' ' + t.desc).toLowerCase().includes(q))
      : state.cat === 'all' ? all : all.filter((t) => t.cat === state.cat);
    const paged = !!(q || state.cat === 'all');
    const size = opts.pageSize;
    state.total = list.length;
    state.pageCount = paged ? Math.max(1, Math.ceil(list.length / size)) : 1;
    state.page = Math.min(Math.max(0, state.page | 0), state.pageCount - 1);
    state.terms = paged ? list.slice(state.page * size, state.page * size + size) : list;
    VC.render(state.terms);
    emit('state', state);
    return state;
  };

  /* ---------- 瀑布流:每张卡片落到最矮的一列 ---------- */
  function layout() {
    if (!root || !cards.length) return;
    const W = root.clientWidth, gap = parseFloat(opts.gap) || 0;
    const n = Math.min(opts.maxCols, Math.max(opts.minCols, Math.round((W + gap) / (opts.colWidth + gap))));
    const cw = Math.floor((W - gap * (n - 1)) / n);
    cards.forEach((c) => { c.el.style.width = cw + 'px'; });
    const heights = cards.map((c) => c.el.offsetHeight + gap);
    const place = (c, k, hs) => {
      c.el.style.setProperty('--x', k * (cw + gap) + 'px');
      c.el.style.setProperty('--y', hs[k] + 'px');
      hs[k] += heights[c.idx];
    };
    const hs = new Array(n).fill(0);
    /* 前面的卡片依次落到最矮的一列;最后 n 张换个放法:把所有分配方案试一遍,取各列最终高度最匀的那种,
       否则一页只有十来张卡片时,底部会空出一大块 */
    let i = 0;
    const tailStart = Math.max(0, cards.length - Math.min(n, n <= 5 ? n : 4, cards.length));
    for (; i < tailStart; i++) {
      let k = 0;
      for (let j = 1; j < n; j++) if (hs[j] < hs[k]) k = j;
      place(cards[i], k, hs);
    }
    let best = null;
    (function walk(j, h, acc) {
      if (j === cards.length) {
        const d = Math.max.apply(null, h) - Math.min.apply(null, h);
        if (!best || d < best.d) best = { d, acc: acc.slice() };
        return;
      }
      for (let k = 0; k < n; k++) { h[k] += heights[j]; acc.push(k); walk(j + 1, h, acc); h[k] -= heights[j]; acc.pop(); }
    })(i, hs.slice(), []);
    best.acc.forEach((k, j) => place(cards[i + j], k, hs));
    root.style.height = Math.max.apply(null, hs) - gap + 'px';
  }
  VC.layout = layout;

  /* ---------- 逐帧循环:只在有看得见的卡片需要时运行 ---------- */
  function loop(now) {
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    live.forEach((c) => {
      if (!c.ticks.length) return;
      c.time += dt;
      for (let i = 0; i < c.ticks.length; i++) c.ticks[i](dt);
    });
  }
  function syncLoop() {
    const need = !document.hidden && Array.from(live).some((c) => c.ticks.length);
    if (need && !rafId) { last = performance.now(); rafId = requestAnimationFrame(loop); }
    else if (!need && rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  /* ---------- 详情弹窗:适用场景 + 实际案例,内容来自 engine/details.js ---------- */
  const escHtml = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let dlg = null, dlgTrigger = null, dlgLastId = null;
  const detailOf = (id) => (VC.details && VC.details[id]) || null;
  const hostOf = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch (e) { return ''; } };
  function bestOn(hex) {   /* 在某个强调色上读得清的字:先从黑白里挑,再试主题的墨色和纸色 */
    const p = palette();
    let best = '#111111', bc = 0;
    [p.ink, p.paper, '#111111', '#ffffff'].forEach((c) => {
      let r = 0; try { r = contrast(c, hex); } catch (e) { return; }
      if (r >= 4.5) { if (bc < 4.5) { best = c; bc = r; } }
      else if (r > bc) { best = c; bc = r; }
    });
    return best;
  }

  function buildDialog() {
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.className = 'vc-dialog';
    dlg.innerHTML = '<div class="vc-dialog-body"></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) { dlg.close(); return; }
      const b = e.target.closest('.vc-dialog-copy');
      if (b) { VC.copy(b.dataset.copy).then((ok) => emit('copy', { term: { en: b.dataset.copy }, ok })); }
    });
    dlg.addEventListener('close', () => { document.documentElement.style.overflow = ''; if (dlgTrigger && document.contains(dlgTrigger)) dlgTrigger.focus({ preventScroll: true }); dlgTrigger = null; });
    return dlg;
  }

  VC.openDetail = (id, trigger) => {
    const t = VC.byId(id), d = detailOf(id);
    if (!t) return false;
    const box = buildDialog(), body = box.querySelector('.vc-dialog-body');
    dlgLastId = id;
    dlgTrigger = trigger || null;
    const uses = (d && d.uses) || [];
    const cases = (d && d.cases) || [];
    const pad = (n) => String(n).padStart(2, '0');
    body.innerHTML =
      '<header class="vc-dialog-head">' +
        '<span class="vc-dialog-no">' + pad(t.no) + '</span>' +
        '<h2 class="vc-dialog-title" id="vc-dialog-title">' + escHtml(t.zh) + '</h2>' +
        '<p class="vc-dialog-en">' + escHtml(t.en) + '</p>' +
        '<p class="vc-dialog-desc">' + escHtml(t.desc) + '</p>' +
        '<form method="dialog" class="vc-dialog-close"><button type="submit" aria-label="关闭">关闭</button></form>' +
      '</header>' +
      (uses.length
        ? '<section class="vc-dialog-sec"><h3>适用场景</h3><ul class="vc-dialog-uses">' + uses.map((u) => '<li>' + escHtml(u) + '</li>').join('') + '</ul></section>'
        : '') +
      (cases.length
        ? '<section class="vc-dialog-sec"><h3>实际案例</h3><ul class="vc-dialog-cases">' + cases.map((c) => {
            const host = hostOf(c.url);
            const inner = '<b class="vc-case-name">' + escHtml(c.name) + '</b><span class="vc-case-what">' + escHtml(c.what) + '</span>' + (host ? '<span class="vc-case-host">' + escHtml(host) + '</span>' : '');
            return '<li>' + (host ? '<a href="' + escHtml(c.url) + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>' : '<div>' + inner + '</div>') + '</li>';
          }).join('') + '</ul></section>'
        : '<p class="vc-dialog-empty">这个术语的案例还在整理。</p>') +
      '<p class="vc-dialog-note">案例按公开资料整理,链接指向对应的产品或文档。</p>';
    box.setAttribute('aria-labelledby', 'vc-dialog-title');
    try { box.style.setProperty('--vc-on-acc', bestOn(getComputedStyle(document.documentElement).getPropertyValue('--acc').trim())); } catch (e) { /* 配色变量还没就绪就不设 */ }
    if (!box.open) { box.showModal(); document.documentElement.style.overflow = 'hidden'; }
    const x = box.querySelector('.vc-dialog-close button');
    if (x) x.focus({ preventScroll: true });
    return true;
  };
  VC.closeDetail = () => { if (dlg && dlg.open) dlg.close(); };

  VC.copy = (text) => {
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      return ok;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(() => true, fallback);
    return Promise.resolve(fallback());
  };

  VC.init = (o) => {
    opts = Object.assign({ colWidth: 330, minCols: 1, maxCols: 6, gap: 8, pageSize: 12, scope: document.documentElement }, o);
    root = opts.root;
    root.classList.add('vc-grid');
    styleEl = document.createElement('style');
    styleEl.id = 'vc-demo-css';
    document.head.appendChild(styleEl);
    io = new IntersectionObserver((ens) => {
      ens.forEach((en) => {
        const c = cards.find((x) => x.el === en.target);
        if (!c) return;
        en.target.toggleAttribute('data-live', en.isIntersecting);
        if (en.isIntersecting) live.add(c); else live.delete(c);
      });
      syncLoop();
    }, { rootMargin: '320px 0px' });
    new ResizeObserver(() => layout()).observe(root);
    document.addEventListener('visibilitychange', syncLoop);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const setReduce = () => { VC.reduced = mq.matches; document.documentElement.classList.toggle('vc-reduce', VC.reduced); syncLoop(); };
    if (mq.addEventListener) mq.addEventListener('change', setReduce); else mq.addListener(setReduce);
    setReduce();
    /* 点英文术语 = 复制这个提示词 */
    root.addEventListener('click', (e) => {
      const b = e.target.closest('.vc-en');
      if (b) {
        const card = b.closest('.vc-card');
        const t = card && VC.byId(card.dataset.id);
        if (t) VC.copy(b.dataset.copy || t.en).then((ok) => emit('copy', { term: t, ok }));
        return;
      }
      const more = e.target.closest('[data-detail]');
      const head = e.target.closest('.vc-card > .vc-head');
      if (more || head) {
        const card = (more || head).closest('.vc-card');
        if (!card) return;
        if (head && e.target.closest('a, input, textarea, select')) return;
        VC.openDetail(card.dataset.id, more || head);
      }
    });
    VC.setPalette(opts.palette, true);
    return VC;
  };
})();

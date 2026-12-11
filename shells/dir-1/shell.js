/*! 方向 A · 色块墙 —— 外壳逻辑:分类页签、搜索、配色、分页、地址栏、复制提示。
    术语卡和示例由引擎(VC)渲染,这里只调用 SHELL_CONTRACT.md 第 3 节的接口。 */
(function () {
  'use strict';
  const VC = window.VC;
  if (!VC || !VC.init) return;
  /* 脚本都放在 <head> 里,这时 <body> 还没解析,等 DOM 就绪再找控件 */
  const boot = () => start();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

function start() {

  const PALS = VC.palettes.wall;
  const CATS = VC.cats;
  const COL_W = 320, MIN_COLS = 1, MAX_COLS = 5, GAP = 6, PAGE_SIZE = 12;
  const STORE_KEY = 'vc-wall-palette';
  const CAT_TOTAL = 8;

  const $ = (s, r) => (r || document).querySelector(s);
  const root = $('#grid');
  const main = $('.wall-main');
  const tabsEl = $('.wall-tabs');
  const palsEl = $('.wall-pals');
  const statusEl = $('.wall-status');
  const pstatusEl = $('.wall-pstatus');
  const prevBtn = $('.wall-prev');
  const nextBtn = $('.wall-next');
  const form = $('.wall-form');
  const input = $('#wall-q');
  const clearBtn = $('.wall-clear');
  const toast = $('.wall-toast');

  /* ---------- 术语数:以完整清单为准(示例还没做好的分类也显示它将有的术语数) ---------- */
  const list = Array.isArray(VC.termList) ? VC.termList : VC.all();
  const countOf = (catId) => list.filter((t) => t.cat === catId).length;
  const termsOf = (catId) => list.filter((t) => t.cat === catId);

  /* ---------- 颜色:和引擎同一套算法,算出每个色块上读得清的前景色 ---------- */
  const lum = (hex) => {
    let h = String(hex).replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const v = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const onColor = (p, bg) => {
    let best = p.ink, bc = 0;
    for (const k of [p.ink, p.paper, '#111111', '#ffffff']) {
      const r = contrast(k, bg);
      if (r >= 4.5) return k;
      if (r > bc) { bc = r; best = k; }
    }
    return best;
  };
  const palOf = (id) => PALS.find((p) => p.id === id) || PALS[0];
  const mix = (a, b, k) => {
    const A = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), B = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
  };
  /* 外壳自己的色块(页签、上一页 / 下一页):先按引擎的规矩挑前景色;
     配色里个别色块怎么挑都到不了 4.5:1(节庆的品红、胶片的灰蓝),就把色块压暗或提亮一点 */
  function readable(p, c) {
    const fg = onColor(p, c);
    if (contrast(fg, c) >= 4.5) return [c, fg];
    for (let k = 0.04; k <= 0.4; k += 0.02) {
      const dark = mix(c, '#000000', k), light = mix(c, '#ffffff', k);
      for (const [bg, f] of [[dark, p.ink], [light, p.ink], [dark, p.paper], [light, p.paper]]) {
        if (contrast(f, bg) >= 4.5) return [bg, f];
      }
    }
    return [c, fg];
  }

  function applyPalette(p) {
    const s = document.documentElement.style;
    p.colors.forEach((c, i) => {
      const [bg, fg] = readable(p, c);
      s.setProperty('--w' + (i + 1), c);
      s.setProperty('--wb' + (i + 1), bg);
      s.setProperty('--wf' + (i + 1), fg);
    });
    s.setProperty('--acc-fg', onColor(p, p.acc));
    /* 页签是当前配色的色块,换配色时跟着换 */
    tabEls.forEach((el, i) => {
      const n = (i % p.colors.length) + 1;
      el.style.setProperty('--c', 'var(--wb' + n + ')');
      el.style.setProperty('--cf', 'var(--wf' + n + ')');
    });
  }

  /* ---------- 配色色样:六块漆样板 ---------- */
  PALS.forEach((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wall-slab';
    b.setAttribute('role', 'radio');
    b.dataset.pal = p.id;
    b.setAttribute('aria-label', '配色：' + p.name);
    p.colors.forEach((c, i) => b.style.setProperty('--s' + (i + 1), c));
    b.style.setProperty('--sa', p.acc);
    b.style.setProperty('--saf', onColor(p, p.acc));
    const name = document.createElement('span');
    name.className = 'wall-slab-name';
    name.textContent = p.name;
    b.appendChild(name);
    b.addEventListener('click', () => setPalette(p.id));
    palsEl.appendChild(b);
  });
  const slabEls = Array.from(palsEl.children);

  function setPalette(id) {
    const p = palOf(id);
    VC.setPalette(p.id);
    try { localStorage.setItem(STORE_KEY, p.id); } catch (e) { /* file:// 下可能不给存,不影响使用 */ }
    syncPalette(p);
  }
  function syncPalette(p) {
    applyPalette(p);
    slabEls.forEach((el) => el.setAttribute('aria-checked', String(el.dataset.pal === p.id)));
    writeHash();
  }

  /* ---------- 分类页签:八个色块就是八页 ---------- */
  const tabEls = CATS.map((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wall-tab';
    b.dataset.cat = c.id;
    b.innerHTML = '<span class="wall-tab-name"></span><span class="wall-tab-count"></span>';
    b.firstChild.textContent = c.zh;
    b.lastChild.textContent = countOf(c.id) + ' 个术语';
    b.title = '第 ' + (i + 1) + ' 页：' + c.zh;
    b.addEventListener('click', () => { go({ cat: c.id, q: '', page: 0 }); reveal(); });
    tabsEl.appendChild(b);
    return b;
  });

  /* ---------- 题块:术语头是四块色块里的第一块 ---------- */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  VC.init({
    root,
    palettes: PALS,
    palette: initialPalette(),
    colWidth: COL_W, minCols: MIN_COLS, maxCols: MAX_COLS, gap: GAP,
    pageSize: PAGE_SIZE,
    header: (t) =>
      '<header class="vc-head vc-tint wall-tblock">' +
        '<span class="wall-no" aria-hidden="true">' + esc(String(t.no).padStart(2, '0')) + '</span>' +
        '<h3 class="wall-zh">' + esc(t.zh) + '</h3>' +
        '<button class="vc-en wall-en" type="button" data-copy="' + esc(t.en) + '" title="点击复制这个提示词关键词">' + esc(t.en) + '</button>' +
        '<p class="wall-desc">' + esc(t.desc) + '</p>' +
      '</header>',
  });

  function initialPalette() {
    const h = readHash();
    let id = h.pal || '';
    if (!PALS.some((p) => p.id === id)) {
      try { id = localStorage.getItem(STORE_KEY) || ''; } catch (e) { id = ''; }
    }
    return PALS.some((p) => p.id === id) ? id : PALS[0].id;
  }

  /* ---------- 地址栏:#pal=节庆&cat=visual&q=玻璃&page=0 ---------- */
  function readHash() {
    const o = {};
    try { new URLSearchParams(location.hash.replace(/^#/, '')).forEach((v, k) => { o[k] = v; }); } catch (e) { /* 空 */ }
    return o;
  }
  function writeHash() {
    const s = VC.state;
    const q = new URLSearchParams();
    q.set('pal', s.pal);
    q.set('cat', s.cat);
    if (s.q) { q.set('q', s.q); if (s.page) q.set('page', s.page); }
    const next = '#' + q.toString();
    if (location.hash !== next) { try { history.replaceState(null, '', next); } catch (e) { location.hash = next; } }
  }
  window.addEventListener('hashchange', () => {
    const h = readHash(), s = VC.state;
    if (h.pal && h.pal !== s.pal && PALS.some((p) => p.id === h.pal)) setPalette(h.pal);
    if ((h.cat || 'visual') !== s.cat || (h.q || '') !== s.q) go({ cat: h.cat || 'visual', q: h.q || '', page: +(h.page || 0) || 0 });
  });

  /* ---------- 翻页与搜索 ---------- */
  function go(next) {
    VC.go(next);
  }
  const catIndex = () => Math.max(0, CATS.findIndex((c) => c.id === VC.state.cat));
  const isSearch = () => !!VC.state.q;

  function step(d) {
    const s = VC.state;
    if (isSearch()) {
      const p = s.page + d;
      if (p < 0 || p >= s.pageCount) return;
      go({ cat: s.cat, page: p });
    } else {
      const i = catIndex() + d;
      if (i < 0 || i >= CATS.length) return;
      go({ cat: CATS[i].id, q: '', page: 0 });
    }
    reveal();
  }
  /* 换页后让第一排卡片露出来:页签吸在顶上,所以停在页签下面一点 */
  function reveal() {
    requestAnimationFrame(() => {
      const top = tabsEl.offsetHeight + 10;
      if (window.scrollY > main.offsetTop - top) window.scrollTo(0, Math.max(0, main.offsetTop - top));
    });
  }

  let timer = 0;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => go({ cat: VC.state.cat, q: input.value.trim(), page: 0 }), 140);
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); go({ cat: VC.state.cat, q: input.value.trim(), page: 0 }); });
  clearBtn.addEventListener('click', () => clearSearch());
  function clearSearch() {
    input.value = '';
    go({ cat: VC.state.cat, q: '', page: 0 });
    input.focus({ preventScroll: true });
  }
  prevBtn.addEventListener('click', () => step(-1));
  nextBtn.addEventListener('click', () => step(1));

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if (e.key === '/' && !inField) { e.preventDefault(); input.focus(); input.select(); return; }
    if (e.key === 'Escape' && inField) { e.preventDefault(); if (input.value) clearSearch(); else input.blur(); return; }
    if (inField) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });

  /* ---------- 复制提示 ---------- */
  let toastTimer = 0;
  VC.on('copy', ({ term, ok }) => {
    toast.textContent = ok ? '已复制 ' + term.en : '复制没成功，请手动选中英文术语';
    toast.dataset.ok = String(!!ok);
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 1600);
  });

  /* ---------- 每次翻页、搜索之后:同步页签、状态文字、分页、地址栏 ---------- */
  let emptyEl = null;
  VC.on('state', () => {
    const s = VC.state;
    const search = isSearch();
    const cat = CATS[catIndex()] || CATS[0];
    const total = countOf(cat.id);

    tabEls.forEach((el) => {
      if (!search && el.dataset.cat === cat.id) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
    if (search) tabsEl.scrollLeft = 0;
    else {
      const cur = tabEls[catIndex()];
      /* 当前页签滚到横向可滚动的那一排里 */
      if (cur && cur.scrollIntoView) {
        const r = cur.getBoundingClientRect(), t = tabsEl.getBoundingClientRect();
        if (r.left < t.left || r.right > t.right) tabsEl.scrollLeft += r.left - t.left - parseFloat(getComputedStyle(tabsEl).paddingLeft || 0);
      }
    }

    const pageTxt = '第 ' + (s.page + 1) + ' 页，共 ' + (search ? s.pageCount : CAT_TOTAL) + ' 页';
    if (search) {
      statusEl.innerHTML = '<b>找到 ' + s.total + ' 个术语</b><small>搜索「' + esc(s.q) + '」' + (s.pageCount > 1 ? '，' + pageTxt : '') + '</small>';
    } else {
      statusEl.innerHTML = '<b>' + esc(cat.zh) + '</b><small>' + pageTxt + '，' + (s.total < total ? total : s.total) + ' 个术语' + (s.total < total ? '，示例制作中' : '') + '</small>';
    }
    clearBtn.hidden = !search;
    if (document.activeElement !== input) input.value = s.q;

    const multi = search ? s.pageCount > 1 : CATS.length > 1;
    prevBtn.disabled = !multi || (search ? s.page <= 0 : catIndex() <= 0);
    nextBtn.disabled = !multi || (search ? s.page >= s.pageCount - 1 : catIndex() >= CATS.length - 1);
    if (search) {
      pstatusEl.innerHTML = '找到 ' + s.total + ' 个术语<small>「' + esc(s.q) + '」' + (s.pageCount > 1 ? '，' + pageTxt : '') + '</small>';
    } else {
      pstatusEl.innerHTML = esc(cat.zh) + '<small>' + pageTxt + '，' + (s.total < total ? total : s.total) + ' 个术语' + (s.total < total ? '，示例制作中' : '') + '</small>';
    }

    document.title = (search ? '搜索「' + s.q + '」' : cat.zh) + '：' + list.length + ' 个值得了解的 Vibe Coding 术语';
    renderEmpty(search, cat, total);
    tuneBlocks();
    writeHash();
  });

  /* 空状态:搜不到,或这一类的示例还没做好 */
  function renderEmpty(search, cat, total) {
    if (emptyEl) { emptyEl.remove(); emptyEl = null; }
    /* 没有卡片时引擎不再改容器高度,上一页留下的高度要自己清掉 */
    if (!VC.state.terms.length) root.style.height = '0px';
    if (VC.state.terms.length) return;
    emptyEl = document.createElement('div');
    emptyEl.className = 'wall-empty';
    if (search) {
      emptyEl.innerHTML =
        '<span class="wall-empty-no" aria-hidden="true">0</span>' +
        '<h2>没有找到和「' + esc(VC.state.q) + '」有关的术语</h2>' +
        '<p>中文名、英文名和一句话描述里出现过的字都算，换个词试试，比如 玻璃、glass、滚动。</p>' +
        '<button class="wall-empty-btn" type="button">清除搜索</button>';
      emptyEl.lastChild.addEventListener('click', clearSearch);
    } else {
      const names = termsOf(cat.id);
      emptyEl.innerHTML =
        '<span class="wall-empty-no" aria-hidden="true">' + esc(String(catIndex() + 1).padStart(2, '0')) + '</span>' +
        '<h2>' + esc(cat.zh) + '的示例还在制作中</h2>' +
        '<p>这一类共 ' + total + ' 个术语，做好后会出现在这里。先看看别的分类。</p>' +
        '<p class="wall-empty-terms">' + names.map((t) => '<span>' + esc(t.zh) + ' ' + esc(t.en) + '</span>').join('') + '</p>';
    }
    main.appendChild(emptyEl);
  }

  VC.on('palette', (p) => { syncPalette(palOf(p.id)); tuneBlocks(); });

  /* 题块是外壳自己的元素,只是颜色由引擎配。个别色块配任何前景色都到不了 4.5:1
     (节庆的品红、胶片的灰蓝),这时只把题块的颜色微调到够读,示例瓦片不碰 */
  function tuneBlocks() {
    const p = palOf(VC.state.pal);
    root.querySelectorAll('.vc-head.vc-tint').forEach((el) => {
      const bg = el.style.getPropertyValue('--bg').trim();
      if (!bg) return;
      const [nb, nf] = readable(p, bg);
      if (nb !== bg) { el.style.setProperty('--bg', nb); el.style.setProperty('--fg', nf); }
    });
  }

  /* ---------- 列数:和引擎用同一个公式,页头的三块才会和瀑布流的缝对齐 ---------- */
  function syncCols() {
    const W = root.clientWidth || main.clientWidth;
    const n = Math.min(MAX_COLS, Math.max(MIN_COLS, Math.round((W + GAP) / (COL_W + GAP))));
    const cw = Math.floor((W - GAP * (n - 1)) / n);
    const h = document.documentElement;
    if (h.dataset.cols !== String(n)) h.dataset.cols = String(n);
    h.style.setProperty('--cols', n);
    h.style.setProperty('--col-w', cw + 'px');
  }
  new ResizeObserver(syncCols).observe(main);
  syncCols();

  /* ---------- 启动 ---------- */
  const h = readHash();
  applyPalette(palOf(VC.state.pal));
  syncPalette(palOf(VC.state.pal));
  if (CATS.some((c) => c.id === h.cat)) go({ cat: h.cat, q: h.q || '', page: +(h.page || 0) || 0 });
  else go({ cat: 'visual' });
}

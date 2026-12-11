/*! 外壳:方向 B 样张。只管页头海报(几何主图、四块信息区)、术语头的结构和状态同步;示例由引擎渲染。 */
(function () {
  'use strict';
  const VC = window.VC;
  const PALS = VC.palettes.paper;
  const STORE = 'vc.dir2.palette';
  const DEFAULT_PAL = 'dance';
  const $ = (s, r) => (r || document).querySelector(s);
  const pad = (n) => String(n).padStart(2, '0');
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 术语头:序号、中文、英文(点一下复制)、一句话 ---------- */
  const header = (t) =>
    '<header class="vc-head">' +
      '<div class="vc-line"><span class="vc-no">' + pad(t.no) + '</span><h3 class="vc-zh">' + t.zh + '</h3></div>' +
      '<div class="vc-keys">' +
        '<button class="vc-en" type="button" data-copy="' + t.en + '" title="复制这个术语" aria-label="复制 ' + t.en + '">' + t.en + '</button>' +
        '<p class="vc-desc">' + t.desc + '</p>' +
      '</div>' +
    '</header>';

  /* ---------- 启动状态:地址栏 > 上次选的配色 > 默认 ---------- */
  function readHash() {
    const h = {};
    try {
      decodeURIComponent(location.hash.replace(/^#/, '')).split('&').forEach((kv) => {
        const i = kv.indexOf('=');
        if (i > 0) h[kv.slice(0, i)] = kv.slice(i + 1);
      });
    } catch (err) { /* 地址栏写坏了就从默认状态开始 */ }
    return h;
  }
  function storedPal() {
    try { return localStorage.getItem(STORE); } catch (err) { return null; }
  }
  const boot = readHash();
  const palOf = (id) => PALS.find((p) => p.id === id);
  const startPal = palOf(boot.pal) || palOf(storedPal()) || palOf(DEFAULT_PAL);
  const startCat = VC.cats.some((c) => c.id === boot.cat) ? boot.cat : VC.cats[0].id;
  const startPage = Math.max(0, parseInt(boot.page, 10) || 0);

  /* 脚本在 head 里,这时 body 还没解析:等 DOM 就绪再挂控件 */
  function mount() {

    /* ---------- 几何主图:5×5 单位格 ---------- */
    /* 形状:s 方、c 圆、q0–q3 四分之一圆(圆心在右下、左下、右上、左上)、t 条纹;颜色:0 纸色,1–6 当前配色的六个色块 */
    const FIG = [
      ['q0', 1], ['q1', 1], ['s', 0], ['s', 2], ['s', 0],
      ['q2', 1], ['q3', 1], ['q1', 3], ['s', 0], ['c', 4],
      ['s', 0], ['s', 0], ['q2', 3], ['s', 1], ['s', 0],
      ['t', 2], ['t', 2], ['s', 0], ['q0', 5], ['q1', 5],
      ['t', 2], ['t', 2], ['t', 2], ['q2', 5], ['q3', 5],
    ];
    const SHAPES = ['s', 'c', 'q0', 'q1', 'q2', 'q3', 't'];
    const fig = $('#fig');
    const cells = FIG.map(([s, c]) => {
      const el = document.createElement('i');
      el.className = 'sp-cell';
      el.dataset.s = s;
      el.dataset.c = c;
      el.innerHTML = '<b class="sp-shape"></b>';
      fig.appendChild(el);
      return el;
    });
    let figLive = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((ens) => { figLive = ens[0].isIntersecting; }).observe(fig);
    }
    const pick = (list, not) => { let v; do { v = list[Math.floor(Math.random() * list.length)]; } while (v === not); return v; };
    function morph() {
      if (!figLive || document.hidden) return;
      const filled = cells.filter((c) => c.dataset.c !== '0').length;
      /* 纸色占大头:色块少于 11 格时不再变空,多于 15 格时不再填色 */
      const pool = cells.filter((c) => !(c.dataset.c === '0' && filled >= 15) && !(c.dataset.c !== '0' && filled <= 11));
      const cell = pool[Math.floor(Math.random() * pool.length)];
      if (!cell) return;
      if (Math.random() < 0.45) {
        const colors = ['0', '1', '2', '3', '4', '5', '6'].filter((c) => !(c === '0' && filled <= 11) && !(cell.dataset.c === '0' && c !== '0' && filled >= 15));
        cell.dataset.c = pick(colors, cell.dataset.c);
      } else {
        cell.dataset.s = pick(SHAPES, cell.dataset.s);
      }
    }

    /* ---------- 分类页签、配色色样 ---------- */
    const tabs = $('#tabs');
    const swatches = $('#swatches');
    const all = VC.all();
    const tabEls = {}, swatchEls = {};
    VC.cats.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sp-tab';
      b.dataset.cat = c.id;
      b.innerHTML = '<span>' + c.zh + '</span><small>' + all.filter((t) => t.cat === c.id).length + ' 个</small>';
      b.addEventListener('click', () => { input.value = ''; VC.go({ cat: c.id, q: '', page: 0 }); reveal(); });
      tabs.appendChild(b);
      tabEls[c.id] = b;
    });
    PALS.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sp-swatch';
      b.dataset.pal = p.id;
      b.setAttribute('aria-label', '配色:' + p.name);
      b.innerHTML = '<span class="sp-bar" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span>' + p.name + '</span>';
      p.colors.forEach((col, k) => b.style.setProperty('--p' + (k + 1), col));
      b.addEventListener('click', () => VC.setPalette(p.id));
      swatches.appendChild(b);
      swatchEls[p.id] = b;
    });

    /* 手机上页签一行横向滚动:当前的页签要露出来(只滚这一行,不滚页面) */
    function showTab(b) {
      const l = b.offsetLeft, r = l + b.offsetWidth;
      if (l < tabs.scrollLeft) tabs.scrollLeft = l - 4;
      else if (r > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = r - tabs.clientWidth + 4;
    }

    /* ---------- 搜索、翻页 ---------- */
    const input = $('#search-input');
    const searchBlock = $('.sp-search');
    const clearBtn = $('#search-clear');
    const status = $('#search-status');
    const pageInfo = $('#page-info');
    const pageKbd = $('#page-kbd');
    const prev = $('#pg-prev');
    const next = $('#pg-next');
    const empty = $('#empty');
    const emptyText = $('#empty-text');
    const emptyClear = $('#empty-clear');
    const isPaged = (s) => !!(s.q || s.cat === 'all');

    function search(q) {
      VC.go({ q, page: 0 });
    }
    function clearSearch(focus) {
      input.value = '';
      if (VC.state.q) search('');
      syncSearch();
      if (focus) input.focus();
    }
    function syncSearch() {
      const q = input.value;
      clearBtn.hidden = !q;
    }
    /* 中文输入法组字时的 input 不算输入 */
    let composing = false;
    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', () => { composing = false; search(input.value); });
    input.addEventListener('input', () => { if (!composing) search(input.value); syncSearch(); });
    $('#search-form').addEventListener('submit', (e) => { e.preventDefault(); search(input.value); });
    clearBtn.addEventListener('click', () => clearSearch(true));
    emptyClear.addEventListener('click', () => { clearSearch(true); input.focus(); });

    /* 翻页:分类模式下在八个分类之间翻,搜索模式下翻结果页 */
    function step(dir) {
      const s = VC.state;
      if (isPaged(s)) {
        if (s.page + dir < 0 || s.page + dir >= s.pageCount) return false;
        VC.go({ cat: s.cat, page: s.page + dir });
      } else {
        const i = VC.cats.findIndex((c) => c.id === s.cat);
        const to = VC.cats[i + dir];
        if (!to) return false;
        VC.go({ cat: to.id, page: 0 });
      }
      reveal();
      return true;
    }
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));

    /* 页头滚出视野后,顶上的细索引接手换分类和翻页 */
    const strip = $('#strip'), stripTabs = $('#strip-tabs'), stripNo = $('#strip-no');
    const stripPrev = $('#strip-prev'), stripNext = $('#strip-next');
    const stripEls = {};
    VC.cats.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sp-bar-tab';
      b.textContent = c.zh;
      b.addEventListener('click', () => { input.value = ''; VC.go({ cat: c.id, q: '', page: 0 }); reveal(); });
      stripTabs.appendChild(b);
      stripEls[c.id] = b;
    });
    stripPrev.addEventListener('click', () => step(-1));
    stripNext.addEventListener('click', () => step(1));
    const poster = $('.sp-poster');
    /* 内容区的顶边一旦被索引盖住,索引就出现(留 8px 余量),这样翻页后停在内容顶部时它也还在 */
    const syncStrip = () => strip.classList.toggle('is-on', $('#main').getBoundingClientRect().top < 60);
    window.addEventListener('scroll', syncStrip, { passive: true });
    syncStrip();

    /* 翻页之后如果页头已经滚出视野,把新的一页从头给人看(顶上还贴着细索引,多留出它的高度) */
    function reveal() {
      const top = $('#main').getBoundingClientRect().top;
      if (top < -8) window.scrollTo({ top: window.scrollY + top - (strip.classList.contains('is-on') ? 56 : 16), behavior: calm() ? 'auto' : 'smooth' });
    }

    document.addEventListener('keydown', (e) => {
      const el = e.target;
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (e.key === '/' && !typing) { e.preventDefault(); input.focus(); input.select(); return; }
      if (e.key === 'Escape' && document.activeElement === input) {
        if (input.value) clearSearch(true); else input.blur();
        return;
      }
      if (typing || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    });

    /* ---------- 状态同步 ---------- */
    function syncHash() {
      const s = VC.state;
      const parts = [s.q ? 'q=' + encodeURIComponent(s.q) : 'cat=' + s.cat];
      if (isPaged(s)) parts.push('page=' + s.page);
      parts.push('pal=' + s.pal);
      const h = '#' + parts.join('&');
      if (location.hash !== h) history.replaceState(null, '', h);
    }
    VC.on('state', (s) => {
      const paged = isPaged(s);
      VC.cats.forEach((c) => tabEls[c.id].setAttribute('aria-pressed', String(!paged && s.cat === c.id)));
      if (!paged) showTab(tabEls[s.cat]);
      const cat = VC.cats.find((c) => c.id === s.cat) || VC.cats[0];
      const no = paged ? s.page + 1 : VC.cats.indexOf(cat) + 1;
      const total = paged ? s.pageCount : VC.cats.length;
      pageInfo.textContent = paged && !s.total ? '' : '第 ' + no + ' 页,共 ' + total + ' 页';
      prev.disabled = no <= 1;
      next.disabled = no >= total;
      pageKbd.textContent = total > 1 ? '键盘 ← → 翻页' : '';
      VC.cats.forEach((c) => stripEls[c.id].setAttribute('aria-pressed', String(!paged && s.cat === c.id)));
      stripNo.textContent = pageInfo.textContent;
      stripPrev.disabled = prev.disabled;
      stripNext.disabled = next.disabled;
      /* 检索块下面的一行:没搜的时候是快捷键,搜的时候是结果数 */
      searchBlock.classList.toggle('has-q', !!s.q);
      status.textContent = s.q ? (s.total ? '找到 ' + s.total + ' 个术语' : '没有找到相符的术语') : '按 / 搜索,Esc 清空';
      input.value = s.q;
      syncSearch();
      /* 空状态:搜不到,或者这个分类的示例还没做出来 */
      const show = !s.terms.length;
      empty.hidden = !show;
      emptyClear.hidden = !s.q;
      emptyText.textContent = s.q
        ? '没有找到和「' + s.q + '」相符的术语。换个词试试,或者清除搜索。'
        : (cat.zh + '的示例还在制作中,先看看别的分类。');
      document.title = (s.q ? '「' + s.q + '」' : cat.zh) + ':术语图鉴';
      syncHash();
    });

    function syncPalette(p) {
      PALS.forEach((x) => swatchEls[x.id].setAttribute('aria-pressed', String(x.id === p.id)));
      p.colors.forEach((c, i) => fig.style.setProperty('--c' + (i + 1), c));
      syncHash();
    }
    VC.on('palette', (p) => {
      syncPalette(p);
      try { localStorage.setItem(STORE, p.id); } catch (err) { /* 隐私模式下记不住,不影响使用 */ }
    });

    /* ---------- 复制提示 ---------- */
    const toast = $('#toast');
    let toastTimer = 0, lastEn = null;
    $('#grid').addEventListener('click', (e) => { lastEn = e.target.closest('.vc-en'); });
    VC.on('copy', ({ term, ok }) => {
      toast.textContent = ok ? '已复制 ' + term.en : '没能复制,请手动选择:' + term.en;
      toast.classList.add('is-on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('is-on'), 1600);
      const b = lastEn;
      if (b) { b.classList.add('is-copied'); setTimeout(() => b.classList.remove('is-copied'), 1600); }
    });

    /* ---------- 启动 ---------- */
    VC.init({ root: $('#grid'), palettes: PALS, palette: startPal.id, colWidth: 400, minCols: 1, maxCols: 3, gap: 32, pageSize: 12, header });
    input.value = boot.q || '';
    VC.go({ cat: startCat, q: boot.q || '', page: startPage });
    syncPalette(palOf(VC.state.pal) || PALS[0]);

    if (!calm()) setInterval(morph, 2300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();

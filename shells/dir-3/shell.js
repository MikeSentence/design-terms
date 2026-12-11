/*! 暗房外壳:控制栏、搜索、配色、翻页、地址栏状态、复制提示。
 *  术语卡和示例由引擎(VC)渲染,这里只调它的接口,见 SHELL_CONTRACT.md。 */
/* 脚本在 <head> 里,等控件都解析出来再动 */
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

function boot() {
  'use strict';
  const VC = window.VC;
  const $ = (s) => document.querySelector(s);

  const PALETTES = VC.palettes.dark;
  const STORE = 'vc-dark-palette';
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  const els = {
    grid: $('#grid'), q: $('#dk-q'), qClear: $('#dk-qclear'),
    cats: $('.dk-cats'), pals: $('.dk-pals'),
    prev: $('#dk-prev'), next: $('#dk-next'), prevEnd: $('#dk-prev-end'), nextEnd: $('#dk-next-end'),
    where: $('#dk-where'), page: $('#dk-page'),
    empty: $('#dk-empty'), emptyText: $('.dk-empty-text'), emptyClear: $('#dk-empty-clear'),
    toast: $('#dk-toast'),
  };

  /* ---------- 地址栏与记忆 ---------- */

  function readHash() {
    const h = new URLSearchParams(location.hash.replace(/^#/, ''));
    const num = parseInt(h.get('page'), 10);
    return { pal: h.get('pal'), cat: h.get('cat'), q: (h.get('q') || '').trim(), page: isNaN(num) ? 0 : num };
  }

  let lastHash = null;
  function writeHash() {
    const s = VC.state;
    const p = new URLSearchParams();
    if (s.pal !== PALETTES[0].id) p.set('pal', s.pal);
    if (s.cat !== VC.cats[0].id) p.set('cat', s.cat);
    if (s.q.trim()) p.set('q', s.q.trim());
    if (s.page > 0) p.set('page', String(s.page));
    const hash = '#' + p.toString();
    if (hash === lastHash || hash === location.hash) { lastHash = hash; return; }
    lastHash = hash;
    try { history.replaceState(null, '', hash); }
    catch (e) { location.hash = hash; }
  }

  function remembered() {
    try { return localStorage.getItem(STORE); } catch (e) { return null; }
  }
  function remember(id) {
    try { localStorage.setItem(STORE, id); } catch (e) { /* 隐私模式下记不住就算了 */ }
  }

  /* ---------- 控件:分类、配色 ---------- */

  /* 术语数取自完整的清单:开发时别的分类示例可能还没写完,但 85 个术语是定好的 */
  const all = VC.termList || VC.all();
  const catBtns = new Map();

  VC.cats.forEach((c) => {
    const n = all.filter((t) => t.cat === c.id).length;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dk-cat';
    b.dataset.cat = c.id;
    b.innerHTML = '<span>' + esc(c.zh) + '</span><span class="dk-cat-n">' + n + '</span>';
    b.addEventListener('click', () => { els.q.value = ''; VC.go({ cat: c.id, q: '', page: 0 }); });
    els.cats.appendChild(b);
    catBtns.set(c.id, b);
  });

  const palBtns = new Map();

  PALETTES.forEach((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dk-pal';
    b.dataset.pal = p.id;
    b.style.background = p.paper;
    /* 缩影:这套配色的五个色块,叠成一排 */
    b.innerHTML = '<span class="dk-dots">' + p.colors.slice(0, 5).map((c) =>
      '<span class="dk-dot" style="--c:' + c + ';--p:' + p.paper + '"></span>').join('') +
      '</span><span>' + esc(p.name) + '</span>';
    b.title = '换成「' + p.name + '」配色';
    b.addEventListener('click', () => setPalette(p.id));
    els.pals.appendChild(b);
    palBtns.set(p.id, b);
  });

  function setPalette(id) {
    if (!PALETTES.some((p) => p.id === id)) return;
    remember(id);
    VC.setPalette(id);
  }

  function syncPalette() {
    palBtns.forEach((b, id) => b.setAttribute('aria-pressed', id === VC.state.pal ? 'true' : 'false'));
  }

  /* ---------- 术语卡的头部:英文术语(点一下复制)、序号、中文名、一句话 ---------- */

  const header = (t) =>
    '<header class="vc-head dk-head">' +
      '<p class="dk-line">' +
        '<button class="vc-en dk-en" type="button" data-copy="' + esc(t.en) + '" title="复制这个术语,写进提示词" aria-label="复制术语 ' + esc(t.en) + '">' + esc(t.en) + '</button>' +
        '<span class="dk-no">' + pad(t.no) + '</span>' +
      '</p>' +
      '<div class="dk-names"><h3 class="vc-zh dk-zh">' + esc(t.zh) + '</h3><p class="vc-desc dk-desc">' + esc(t.desc) + '</p></div>' +
    '</header>';

  /* ---------- 引擎 ---------- */

  const start = readHash();
  const firstPal = PALETTES.some((p) => p.id === start.pal) ? start.pal
    : PALETTES.some((p) => p.id === remembered()) ? remembered() : PALETTES[0].id;

  VC.init({
    root: els.grid,
    palettes: PALETTES,
    palette: firstPal,
    colWidth: 340,
    minCols: 1,
    maxCols: 4,
    gap: 24,
    pageSize: 12,
    header,
  });

  /* 卡片是绝对定位的:字体加载完、示例改了高度之后,要重新排一次瀑布流 */
  let cardWatch = null, frame = 0;
  function watchCards() {
    if (cardWatch) cardWatch.disconnect();
    if (!window.ResizeObserver) return;
    cardWatch = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => VC.layout());
    });
    els.grid.querySelectorAll('.vc-card').forEach((el) => cardWatch.observe(el));
  }

  /* ---------- 每次翻页或搜索之后,把页面上的控件对齐到当前状态 ---------- */

  let moved = false;

  function sync() {
    const s = VC.state;
    const searching = !!s.q.trim();
    const idx = Math.max(0, VC.cats.findIndex((c) => c.id === s.cat));
    const cat = VC.cats[idx];

    /* 分类条目 */
    /* 搜索时结果不分分类,分类条目都不高亮;清掉搜索后回到原来那一类 */
    catBtns.forEach((b, id) => {
      if (id === s.cat && !searching) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });

    /* 墙的标签 */
    let html = '', pageText = '';
    if (searching) {
      html = '找到 ' + s.total + ' 个术语<span class="dk-where-en">' + esc(s.q.trim()) + '</span>';
      if (s.pageCount > 1) pageText = '第 ' + (s.page + 1) + ' 页,共 ' + s.pageCount + ' 页';
      if (s.total) html += '<button id="dk-clear" class="dk-btn" type="button">清除搜索</button>';
    } else {
      html = esc(cat.zh) + '<span class="dk-where-en">' + esc(cat.en) + '</span>';
      pageText = '第 ' + (idx + 1) + ' 页,共 ' + VC.cats.length + ' 页';
    }
    els.where.innerHTML = html;
    els.page.textContent = pageText;
    els.page.hidden = !pageText;

    /* 没有结果:一句人话,加一个清除的入口 */
    els.empty.hidden = !(searching && s.total === 0);
    if (!els.empty.hidden) {
      els.emptyText.innerHTML = '没有找到和「' + esc(s.q.trim()) + '」有关的术语。换个词试试,比如「玻璃」或「scroll」。';
    }

    /* 上一页 / 下一页 */
    const atStart = searching ? s.page <= 0 : idx <= 0;
    const atEnd = searching ? s.page >= s.pageCount - 1 : idx >= VC.cats.length - 1;
    [els.prev, els.prevEnd].forEach((b) => { b.disabled = atStart; });
    [els.next, els.nextEnd].forEach((b) => { b.disabled = atEnd; });

    /* 搜索框 */
    if (els.q.value !== s.q) els.q.value = s.q;
    els.qClear.hidden = !els.q.value;

    /* 一个术语都没有时,把瀑布流容器的高度清掉,不然空状态会被顶到很下面 */
    if (!s.terms.length) els.grid.style.height = '0px';

    syncPalette();
    writeHash();
    watchCards();

    if (moved) window.scrollTo(0, 0);
    moved = true;
  }

  VC.on('state', sync);
  VC.on('palette', sync);

  VC.on('copy', ({ term, ok }) => {
    els.toast.innerHTML = ok
      ? '已复制 <b>' + esc(term.en) + '</b>,可以写进提示词了'
      : '没能复制 ' + esc(term.en) + ',请选中它手动复制';
    els.toast.classList.add('is-on');
    clearTimeout(VC.__dkToast);
    VC.__dkToast = setTimeout(() => els.toast.classList.remove('is-on'), 1600);
  });

  /* ---------- 翻页、搜索、键盘 ---------- */

  function step(d) {
    const s = VC.state;
    if (s.q.trim()) {
      const page = Math.min(Math.max(0, s.page + d), s.pageCount - 1);
      if (page !== s.page) VC.go({ cat: s.cat, page });
      return;
    }
    const idx = VC.cats.findIndex((c) => c.id === s.cat);
    const to = VC.cats[Math.min(Math.max(0, idx + d), VC.cats.length - 1)];
    if (to && to.id !== s.cat) { els.q.value = ''; VC.go({ cat: to.id, q: '', page: 0 }); }
  }

  [els.prev, els.prevEnd].forEach((b) => b.addEventListener('click', () => step(-1)));
  [els.next, els.nextEnd].forEach((b) => b.addEventListener('click', () => step(1)));

  function clearSearch(focus) {
    els.q.value = '';
    VC.go({ cat: VC.state.cat, q: '', page: 0 });
    if (focus) els.q.focus();
  }
  els.qClear.addEventListener('click', () => clearSearch(true));
  els.emptyClear.addEventListener('click', () => clearSearch(true));
  els.where.addEventListener('click', (e) => { if (e.target.closest('#dk-clear')) clearSearch(true); });

  let timer = 0;
  els.q.addEventListener('input', () => {
    const q = els.q.value.trim();
    clearTimeout(timer);
    timer = setTimeout(() => VC.go(q ? { q, page: 0 } : { cat: VC.state.cat, q: '', page: 0 }), 120);
  });

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
    if (e.key === '/' && !typing) { e.preventDefault(); els.q.focus(); els.q.select(); return; }
    if (e.key === 'Escape' && e.target === els.q) {
      if (els.q.value) { clearSearch(false); } else els.q.blur();
      return;
    }
    if (typing) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });

  /* 地址栏被手改过:按它重新来一遍 */
  window.addEventListener('hashchange', () => {
    if (location.hash === lastHash) return;
    const h = readHash();
    if (h.pal && h.pal !== VC.state.pal) setPalette(h.pal);
    VC.go({ cat: h.cat || VC.state.cat, q: h.q, page: h.page });
  });

  /* ---------- 开始 ---------- */

  VC.go({ cat: start.cat || VC.cats[0].id, q: start.q, page: start.page });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => VC.layout());
}

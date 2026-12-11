/*! 占位示例:外壳开发时用来看版式。所有真正的示例文件加载完之后,
 *  它给还没实现的术语各补一个会动的简单色块。打包正式稿时 tools/build.py 会把这个文件去掉。 */
(function () {
  const VC = (window.VC = window.VC || {});
  if (!VC.register || !VC.termList || !VC.has) return;
  const stub = (t) => ({
    id: t.id, zh: t.zh, en: t.en, desc: t.desc,
    demos: [0, 1, 2].map((i) => ({
      label: '示例制作中', size: 'w',
      css: `.x{display:grid;place-items:center}
.x .tag{position:relative;z-index:2;padding:5px 11px;border-radius:7px;font-size:12px;font-weight:700;color:var(--ink);background:color-mix(in srgb,var(--paper) 88%,transparent)}
.x .dot{position:absolute;top:50%;left:calc(12% + ${i} * 32%);width:11%;aspect-ratio:1;border-radius:${i === 1 ? '4px' : '50%'};background:var(--fg);animation:${t.id}-stub-bob-${i} 1.5s ease-in-out ${i * 0.18}s infinite alternate}
@keyframes ${t.id}-stub-bob-${i}{to{translate:0 -26px}}`,
      html: `<span class="dot"></span><span class="tag">${t.zh} 的示例 ${i + 1}</span>`,
    })),
  });
  VC.termList.forEach((t) => { if (!VC.has(t.id)) VC.register(t.cat, [stub(t)]); });
})();

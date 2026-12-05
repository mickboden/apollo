/* panel-stack · pattern.js
   window.initPanelStack(root, opts) → { refresh, destroy, lenis }   (classic script; call it at the end of body so the first measure lands before first paint)
   root: the .ps element holding .ps-panel children (each > .ps-sheet).
   opts: { lenis: true (start its own window.Lenis when loaded) | false (native scroll) | a Lenis instance the page already runs
           (the stack listens to it and never destroys it), anchors: true (in-page links scroll to a panel's resting top) }
   Per frame it only writes transform / opacity / clip-path; every position is measured on resize. */

(() => {
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

function initPanelStack(root, opts = {}) {
  const o = { lenis: true, anchors: true, ...opts };
  const doc = document.documentElement;
  doc.classList.add('ps-js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const panels = [...root.querySelectorAll(':scope > .ps-panel')];
  const sheets = panels.map((p) => p.querySelector(':scope > .ps-sheet'));
  const shades = sheets.map((s) => {
    let sh = s.querySelector(':scope > .ps-shade');
    if (!sh) { sh = document.createElement('div'); sh.className = 'ps-shade'; s.append(sh); }
    return sh;
  });
  const drifters = [...root.querySelectorAll('.ps-frame')].map((f) => ({
    frame: f,
    el: f.querySelector(':scope > .ps-drift, :scope > img'),
    panel: panels.findIndex((p) => p.contains(f)),
    off: 0, h: 0,
  })).filter((d) => d.el && d.panel >= 0);

  let vh = 0, vw = 0, sws = [], tops = [], heights = [], sticks = [], edges = [], k = {}, maxY = 0;
  let lenis = null, raf = 0, last = -1, alive = true, lastW = -1, lastH = -1, offLenis = null;
  const shared = o.lenis && typeof o.lenis === 'object' && typeof o.lenis.on === 'function' ? o.lenis : null;

  const knob = (name, fallback) => {
    const v = parseFloat(getComputedStyle(root).getPropertyValue(name));
    return Number.isFinite(v) ? v : fallback;
  };

  function measure() {
    vw = innerWidth; vh = innerHeight;
    if (!vw || !vh) return false;
    k = {
      cols: Math.max(1, Math.round(knob('--p-cols', 4))),
      scale: knob('--p-recede-scale', 1),
      lift: knob('--p-recede-lift', 0.06),
      shade: knob('--p-recede-shade', 0.62),
      tab: knob('--p-tab-h', 30),
      drift: knob('--p-drift', 0.1),
      radius: knob('--p-radius', 10),
    };
    // clear what we write so reads are of the resting layout
    sheets.forEach((s) => { s.style.transform = ''; s.style.clipPath = ''; s.style.visibility = ''; });
    panels.forEach((p) => { p.style.top = '0px'; });
    const rr = root.getBoundingClientRect();
    const rootTop = rr.top + scrollY;
    let acc = rootTop;
    tops = []; heights = []; sticks = [];
    panels.forEach((p, i) => {
      const h = p.offsetHeight;
      tops.push(acc); heights.push(h);
      const st = Math.min(0, vh - h);           // tall panels scroll to their end, then hold
      sticks.push(st);
      p.style.top = st + 'px';
      p.style.zIndex = String(i + 1);
      sheets[i].style.transformOrigin = `50% ${(-st + vh / 2).toFixed(1)}px`;
      acc += h;
    });
    // column edges (x inside a sheet) from the grid lines box
    const lines = root.querySelector('.ps-lines');
    const lr = lines ? lines.getBoundingClientRect() : { left: 0, width: vw };
    const sr = sheets[0].getBoundingClientRect();
    const x0 = lr.left - sr.left, cw = lr.width / k.cols;
    edges = [];
    for (let c = 0; c <= k.cols; c++) edges.push(x0 + c * cw);
    sheets.forEach((s, i) => s.style.setProperty('--p-tab-col', String((i % k.cols) + 1)));
    sws = sheets.map((s) => s.offsetWidth);
    drifters.forEach((d) => {
      const pr = panels[d.panel].getBoundingClientRect();
      const fr = d.frame.getBoundingClientRect();
      d.off = fr.top - pr.top; d.h = fr.height;
      const dk = parseFloat(getComputedStyle(d.frame).getPropertyValue('--p-drift'));
      d.k = Number.isFinite(dk) ? dk : k.drift;           // --p-drift can be set per frame
      const ds = parseFloat(getComputedStyle(d.frame).getPropertyValue('--p-settle'));
      d.s = Number.isFinite(ds) ? ds : 0;                 // --p-settle: extra scale while its sheet arrives, 0 at landing
    });
    maxY = Math.max(0, doc.scrollHeight - vh);
    const after = root.getBoundingClientRect(); lastW = after.width; lastH = after.height;
    last = -1;
    return true;
  }

  // incoming sheet: a chapter tab. Each sheet keeps an empty band (--p-tab-h) at its top; while it arrives only its tab
  // (column i mod cols, the band's label cell) reaches the band's top edge, the rest of the edge runs one band lower and
  // closes flat as the sheet lands. The cut only ever crosses the empty band, never the slate or the content.
  function tabClip(i, p) {
    if (p >= 1) return 'none';
    const sw = sws[i] || vw;
    const hold = Math.pow(1 - p, 0.7);            // the tab stands proud most of the way, flattens as it lands
    const t = k.tab * hold, r = Math.min(k.radius, k.tab) * Math.min(1, hold * 1.6), seg = 4;
    const c = i % k.cols, xa = edges[c], xb = edges[c + 1];
    const pts = [];
    const P = (x, y) => pts.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
    const arc = (cx, cy, a0, a1) => { for (let s = 0; s <= seg; s++) { const a = a0 + (a1 - a0) * (s / seg); P(cx + r * Math.cos(a), cy + r * Math.sin(a)); } };
    const round = r > 0.5;
    // sheet's left top corner (at the band line), across to the tab, up and over the tab, down, across to the right corner
    if (round) arc(r, t + r, Math.PI, Math.PI * 1.5); else P(0, t);
    if (t > 0.5) {
      P(xa, t);
      if (round) arc(xa + r, r, Math.PI, Math.PI * 1.5); else P(xa, 0);
      if (round) arc(xb - r, r, Math.PI * 1.5, Math.PI * 2); else P(xb, 0);
      P(xb, t);
    }
    if (round) arc(sw - r, t + r, Math.PI * 1.5, Math.PI * 2); else P(sw, t);
    pts.push(`${sw.toFixed(1)}px 100%`, '0px 100%');
    return `polygon(${pts.join(',')})`;
  }

  function update() {
    raf = 0;
    if (!vh) return;
    const y = scrollY;
    if (y === last) return;
    last = y;
    const still = reduce.matches;
    const qs = [];
    for (let i = 0; i < panels.length; i++) {
      const s = sheets[i];
      if (still) { s.style.transform = ''; s.style.clipPath = ''; shades[i].style.opacity = ''; s.style.visibility = ''; continue; }
      // arriving: how far this panel's top has travelled from the viewport bottom to the top
      const pin = i > 0 ? clamp((y - (tops[i] - vh)) / vh) : 1;
      const clip = i > 0 && pin > 0 ? tabClip(i, pin) : 'none';
      if (s._clip !== clip) { s.style.clipPath = clip; s._clip = clip; }
      // covered by the next one: recede (scale, lift, darken)
      const q = i < panels.length - 1 ? clamp((y - (tops[i + 1] - vh)) / vh) : 0;
      qs[i] = q;
      const gone = i < panels.length - 2 && clamp((y - (tops[i + 2] - vh)) / vh) >= 1;
      const vis = gone ? 'hidden' : '';
      if (s._vis !== vis) { s.style.visibility = vis; s._vis = vis; }
      const ty = Math.round(-k.lift * vh * q);
      const t = q > 0 ? (k.scale < 1 ? `translate3d(0,${ty}px,0) scale(${(1 - (1 - k.scale) * q).toFixed(4)})` : `translate3d(0,${ty}px,0)`) : '';
      if (s._t !== t) { s.style.transform = t; s._t = t; }
      const op = q > 0 ? (k.shade * q).toFixed(3) : '0';
      if (shades[i]._o !== op) { shades[i].style.opacity = op; shades[i]._o = op; }
    }
    // photos travel inside their frames while the frame crosses the viewport, and keep travelling while their sheet is covered
    for (const d of drifters) {
      if (still) { d.el.style.transform = ''; d._t = ''; continue; }
      const pTop = Math.max(tops[d.panel] - y, sticks[d.panel]);
      const top = pTop + d.off;
      const t = clamp((vh - top) / (vh + d.h));
      const amp = d.k * d.h;
      const u = Math.min(1, (t - 0.5) * 2 + (qs[d.panel] || 0));
      // a photo that fills its sheet settles as the sheet lands: it arrives slightly large and eases to 1
      const pin = d.panel > 0 ? clamp((y - (tops[d.panel] - vh)) / vh) : 1;
      const sc = d.s > 0 && pin < 1 ? ` scale(${(1 + d.s * (1 - pin) * (1 - pin)).toFixed(4)})` : '';
      const tr = `translate3d(0,${(u * amp).toFixed(1)}px,0)${sc}`;
      if (d._t !== tr) { d.el.style.transform = tr; d._t = tr; }
    }
  }
  const queue = () => { if (!raf && alive) raf = requestAnimationFrame(update); };

  // opening waits for a real size (hidden 0×0 mounts) and, briefly, for fonts.
  // While the first sheet is dealt in (it starts one viewport low), the later sheets stay hidden: they sit below it
  // anyway, and a sheet moving through them would stack their text. Any scroll, the end of the deal or reduced motion ends it.
  let opened = false;
  const dealt = () => root.classList.add('ps-dealt');
  if (reduce.matches || !root.classList.contains('ps-opening')) dealt();
  function tryOpen() {
    if (opened || !innerWidth || !innerHeight) return;
    opened = true;
    const go = () => requestAnimationFrame(() => {
      root.classList.add('ps-go');
      sheets[0].addEventListener('animationend', (e) => { if (e.target === sheets[0]) dealt(); });
      setTimeout(dealt, 1600);
    });
    const fonts = document.fonts && document.fonts.ready;
    if (fonts) Promise.race([fonts, new Promise((r) => setTimeout(r, 500))]).then(go); else go();
  }

  function refresh() { if (measure()) { update(); tryOpen(); } }

  function startLenis() {
    if (lenis) return;
    if (shared) { lenis = shared; offLenis = shared.on('scroll', queue); return; }   // the page's own instance: listen only
    if (!o.lenis || reduce.matches || typeof window.Lenis !== 'function') return;
    lenis = new window.Lenis({ autoRaf: true, lerp: 0.1 });
    lenis.on('scroll', queue);
  }
  function stopLenis() {
    if (!lenis) return;
    if (lenis === shared) { if (typeof offLenis === 'function') offLenis(); offLenis = null; } else lenis.destroy();
    lenis = null;
  }

  const onScroll = () => { dealt(); queue(); };
  const onResize = () => { refresh(); };
  // re-measure only when the stack's size really changed (fonts, images, resize), not on the first callback
  const ro = new ResizeObserver(([e]) => {
    const { width, height } = e.contentRect;
    if (Math.abs(width - lastW) < 0.5 && Math.abs(height - lastH) < 0.5) return;
    refresh();
  });
  ro.observe(root);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onResize);
  const onReduce = () => { if (shared) { last = -1; update(); return; } if (reduce.matches) stopLenis(); else startLenis(); last = -1; update(); };
  reduce.addEventListener('change', onReduce);

  function onClick(e) {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const target = id && document.getElementById(id);
    const i = target ? panels.findIndex((p) => p === target || p.contains(target)) : -1;
    if (i < 0) return;
    e.preventDefault();
    const y = Math.min(tops[i], maxY);
    if (lenis) lenis.scrollTo(y, { duration: 1.4 });
    else scrollTo({ top: y, behavior: reduce.matches ? 'auto' : 'smooth' });
    history.replaceState(null, '', '#' + id);
  }
  if (o.anchors) document.addEventListener('click', onClick);

  refresh();
  if (shared) startLenis();
  // Lenis only smooths scrolling, so it starts after the opening has played (or at the first scroll intent)
  const intents = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
  const lazyLenis = () => { intents.forEach((t) => removeEventListener(t, lazyLenis)); clearTimeout(lenisTimer); startLenis(); };
  intents.forEach((t) => addEventListener(t, lazyLenis, { passive: true, once: true }));
  const lenisTimer = setTimeout(lazyLenis, 2600);

  return {
    refresh,
    get lenis() { return lenis; },
    destroy() {
      alive = false;
      ro.disconnect();
      removeEventListener('scroll', onScroll); removeEventListener('resize', onResize);
      reduce.removeEventListener('change', onReduce);
      document.removeEventListener('click', onClick);
      stopLenis(); clearTimeout(lenisTimer); intents.forEach((t) => removeEventListener(t, lazyLenis));
      if (raf) cancelAnimationFrame(raf);
    },
  };
}
window.initPanelStack = initPanelStack;
})();

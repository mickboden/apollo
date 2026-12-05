/* writing-column · reusable core.
   initWritingColumn(options) wires up, on markup that uses the wc-* classes:
   - the ruler: a measuring scale of evenly spaced ticks that maps the piece's length (tall tick = section
     start), ticks read turn ink, ticks on screen turn accent over a 2px screen rule; section hit areas
     with a label tip, click to jump;
   - the margin contents list with a current-section mark, and a phone contents sheet;
   - sidenotes: positioned in the right margin next to their reference when there is room,
     inline after their paragraph when there is not; reference and note light up together;
   - link previews: a[data-preview="<template id>"] shows that template in a small card on hover or focus.
   Everything sizes from layout boxes and re-measures on resize, so a hidden start (0×0) is safe.
   Load with a plain <script src>; it defines window.initWritingColumn.
   Options (all optional): { root, notesMin (px, default 1180), previewDelay (ms, 90), introLabel, ticks (48),
   onPreview(link, cardEl) to fill a card after its template is cloned } */
(function () {
function initWritingColumn(opts = {}) {
  const root = opts.root || document;
  const doc = root.ownerDocument || root;
  const win = doc.defaultView || window;
  const $ = (s, el = root) => el.querySelector(s);
  const $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const reduce = win.matchMedia('(prefers-reduced-motion: reduce)');
  // a mouse or pen, decided per event (media queries lie in some embeds and headless browsers)
  const fine = (e) => e.pointerType === 'mouse' || e.pointerType === 'pen';
  const notesMin = opts.notesMin ?? 1180;

  const bar = $('.wc-bar');
  const column = $('.wc-column');
  const prose = $('.wc-prose');
  const ticksEl = $('.wc-ticks');
  const hitsEl = $('.wc-hits');
  const windowEl = $('.wc-window');
  const tip = $('.wc-tip');
  const where = $('.wc-where');
  const tocLinks = $$('.wc-toc a');
  const tocMark = $('.wc-toc-mark');
  const sheet = $('.wc-sheet');
  const sheetBtn = $('.wc-contents-btn');
  const sheetLinks = sheet ? $$('a', sheet) : [];
  if (!column || !prose) return null;

  const blocks = [...prose.children].filter((el) => !el.classList.contains('wc-note'));
  const sections = blocks.filter((el) => el.tagName === 'H2' && el.id);
  const barH = () => (bar ? bar.getBoundingClientRect().height : 0);
  const scrollBehavior = () => (reduce.matches ? 'auto' : 'smooth');

  /* ---------- ruler ----------
     A measuring ruler: evenly spaced ticks stand for equal lengths of the piece (tick k sits at k/n of it),
     and each section start is a tall tick snapped to its place. It is a map you can read at a glance:
     ticks you have read turn ink, ticks on screen turn accent, and a 2px rule under them is the screen. */
  const nTicks = Math.max(12, opts.ticks ?? 48);
  const ticks = Array.from({ length: nTicks + 1 }, () => {
    const t = doc.createElement('span');
    t.className = 'wc-tick';
    ticksEl?.appendChild(t);
    return t;
  });
  const groups = [{ label: opts.introLabel || 'Introduction', target: null, tick: 0 }]
    .concat(sections.map((h) => ({ label: h.textContent.trim(), target: h, tick: 0 })));
  const hits = groups.map((g) => {
    const b = doc.createElement('button');
    b.type = 'button'; b.className = 'wc-hit'; b.setAttribute('aria-label', `Go to ${g.label}`);
    b.addEventListener('click', () => go(g.target));
    b.addEventListener('pointerenter', () => { showTip(g, b); mark(g); });
    b.addEventListener('focus', () => { showTip(g, b); mark(g); });
    b.addEventListener('pointerleave', () => { hideTip(); mark(null); });
    b.addEventListener('blur', () => { hideTip(); mark(null); });
    hitsEl?.appendChild(b);
    return b;
  });
  function showTip(g, b) {
    if (!tip) return;
    tip.textContent = g.label;
    const r = b.getBoundingClientRect(), rr = ticksEl.parentElement.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const x = Math.max(-40, Math.min(rr.width - tw + 40, r.left - rr.left + r.width / 2 - tw / 2));
    tip.style.left = `${x}px`;
    tip.classList.add('is-on');
  }
  function hideTip() { tip?.classList.remove('is-on'); }
  // the ticks of the section under the pointer turn ink
  function mark(g) {
    const i = groups.indexOf(g), end = g && groups[i + 1] ? groups[i + 1].tick : nTicks + 1;
    ticks.forEach((t, k) => t.classList.toggle('is-hover', !!g && k >= g.tick && k < end));
  }
  function go(target) {
    const y = target ? target.getBoundingClientRect().top + win.scrollY - barH() - 24 : 0;
    win.scrollTo({ top: Math.max(0, y), behavior: scrollBehavior() });
  }

  /* pointer near the ruler: ticks grow toward it, like a loupe (mouse/pen only). While the pointer
     moves the ticks follow it directly (no transition, so nothing lags the hand); they ease back on leave. */
  const rulerBox = ticksEl?.parentElement;
  if (rulerBox) {
    const sigma = 14;
    rulerBox.addEventListener('pointermove', (e) => {
      if (!fine(e) || reduce.matches || !xs.length) return;
      rulerBox.classList.add('is-loupe');
      const px = e.clientX - ticksEl.getBoundingClientRect().left;
      ticks.forEach((t, i) => {
        const d = px - xs[i];
        const k = Math.exp(-(d * d) / (2 * sigma * sigma));
        const grow = t.classList.contains('is-section') ? 0.3 : 0.9;
        t.style.transform = `scaleY(${(1 + grow * k).toFixed(3)})`;
      });
    });
    rulerBox.addEventListener('pointerleave', () => { rulerBox.classList.remove('is-loupe'); ticks.forEach((t) => { t.style.transform = ''; }); });
  }

  /* measured layout (refreshed on resize, never per frame) */
  let y0 = 0, y1 = 1, secTops = [], xs = [], ok = false;
  function measure() {
    const rect = column.getBoundingClientRect();
    ok = rect.width > 0 && rect.height > 0;
    if (!ok) return;
    const sy = win.scrollY;
    const pr = prose.getBoundingClientRect();
    y0 = Math.min(pr.top, column.getBoundingClientRect().top) + sy;
    y1 = pr.bottom + sy;
    secTops = sections.map((h) => h.getBoundingClientRect().top + sy);
    if (ticksEl) {
      // layout boxes (offset*), so the draw-in transform on the ruler can't skew the map
      xs = ticks.map((t) => t.offsetLeft + t.offsetWidth / 2);
      // each section start becomes the tall tick nearest its place in the piece (never two on one tick)
      let prev = 0;
      groups.forEach((g, i) => {
        if (i === 0) { g.tick = 0; return; }
        g.tick = Math.min(nTicks, Math.max(prev + 2, Math.round(frac(secTops[i - 1]) * nTicks)));
        prev = g.tick;
      });
      const starts = new Set(groups.map((g) => g.tick));
      ticks.forEach((t, k) => t.classList.toggle('is-section', starts.has(k) || k === nTicks));
      const edge = (k) => (xs[k - 1] + xs[k]) / 2;   // halfway into the gap before a section tick
      groups.forEach((g, i) => {
        const a = i === 0 ? xs[0] - 6 : edge(g.tick);
        const b = groups[i + 1] ? edge(groups[i + 1].tick) : xs[nTicks] + 6;
        hits[i].style.width = `${Math.max(8, b - a)}px`;
        hits[i].style.marginLeft = i === 0 ? `${xs[0] - 6}px` : '0';
      });
    }
    placeNotes();
    update();
  }
  // how far through the piece a page y is (0 at the title, 1 at the last line), and where that is on the ruler
  const frac = (y) => Math.min(1, Math.max(0, (y - y0) / Math.max(1, y1 - y0)));
  const xAt = (y) => xs[0] + frac(y) * (xs[nTicks] - xs[0]);

  /* ---------- per-scroll update: transforms and classes only ---------- */
  let current = -2, lastRead = -2;
  function update() {
    if (!ok) return;
    const sy = win.scrollY, vh = win.innerHeight, top = sy + barH();
    bar?.classList.toggle('is-scrolled', sy > 4);
    if (windowEl && xs.length) {
      const x0 = xAt(top), x1 = Math.max(x0 + 6, xAt(sy + vh));
      windowEl.style.transform = `translateX(${x0.toFixed(1)}px) scaleX(${((x1 - x0) / 100).toFixed(4)})`;
      // tick k stands for the point k/n of the way through: read once it has passed under the bar
      const read = Math.min(nTicks + 1, Math.ceil(frac(top) * nTicks - 1e-6));
      const last = Math.min(nTicks, Math.floor(frac(sy + vh) * nTicks + 1e-6));
      const key = read * 1000 + last;
      if (key !== lastRead) {
        ticks.forEach((t, i) => { t.classList.toggle('is-read', i < read); t.classList.toggle('is-view', i >= read && i <= last); });
        lastRead = key;
      }
    }
    // current section: the last heading above 35% of the viewport
    const line = sy + vh * 0.35;
    let c = -1;
    sections.forEach((h, i) => { if (secTops[i] <= line) c = i; });
    if (sy + vh >= doc.documentElement.scrollHeight - 2 && sections.length) c = sections.length - 1;
    if (c !== current) {
      current = c;
      if (where) where.textContent = c < 0 ? groups[0].label : `${String(c + 1).padStart(2, '0')}  ${groups[c + 1].label}`;
      tocLinks.forEach((a, i) => a.classList.toggle('is-current', i === c));
      sheetLinks.forEach((a, i) => a.classList.toggle('is-current', i === c));
      if (tocMark) {
        const a = tocLinks[c];
        tocMark.style.opacity = a ? '1' : '0';
        if (a) tocMark.style.transform = `translateY(${a.offsetTop + a.offsetHeight / 2}px)`;
      }
    }
  }

  /* ---------- sidenotes ---------- */
  const notes = $$('.wc-note', prose);
  const refs = $$('.wc-ref', prose);
  /* each reference binds to its own note by key, never by order: data-note="k" finds the note with
     data-for="k" (or id="k"); without data-note, the ref's href="#id" (or aria-controls/aria-describedby)
     finds the note with that id. A ref that names no note is left unbound, and a note is placed for
     one ref only, so a missing key can't stack every note on the first one. */
  const keyed = (k) => k && notes.find((n) => n.dataset.for === k || n.id === k);
  const bound = new Map();
  for (const ref of refs) {
    const href = ref.getAttribute('href') || '';
    const n = keyed(ref.dataset.note) || (href.startsWith('#') && keyed(decodeURIComponent(href.slice(1))))
      || keyed(ref.getAttribute('aria-controls')) || keyed(ref.getAttribute('aria-describedby'));
    if (n && ![...bound.values()].includes(n)) bound.set(ref, n);
  }
  const noteFor = (ref) => bound.get(ref) || null;
  function placeNotes() {
    const wide = win.innerWidth >= notesMin;
    column.classList.toggle('wc-notes-margin', wide);
    column.classList.toggle('wc-notes-inline', !wide);
    if (!wide) { notes.forEach((n) => { n.style.top = ''; }); return; }
    const cTop = column.getBoundingClientRect().top;
    // a bound note wants its reference's line; a note no ref names keeps its own place in the text
    notes.forEach((n) => { n.style.top = ''; });
    const refOf = new Map([...bound].map(([r, n]) => [n, r]));
    const want = notes.map((n) => {
      const r = refOf.get(n);
      return { n, y: (r || n).getBoundingClientRect().top - cTop - (r ? 5 : 0) };
    }).sort((a, b) => a.y - b.y);
    let floor = -Infinity;
    for (const { n, y: lineTop } of want) {
      const y = Math.max(lineTop, floor);
      n.style.top = `${y}px`;
      floor = y + n.offsetHeight + 14;
    }
  }
  for (const ref of refs) {
    const n = noteFor(ref);
    if (!n) continue;
    let tmr = 0;
    const on = () => { ref.classList.add('is-hot'); n.classList.add('is-hot'); };
    const off = () => { ref.classList.remove('is-hot'); n.classList.remove('is-hot'); };
    ref.addEventListener('pointerenter', on); ref.addEventListener('pointerleave', off);
    n.addEventListener('pointerenter', on); n.addEventListener('pointerleave', off);
    ref.addEventListener('focus', on); ref.addEventListener('blur', off);
    ref.addEventListener('click', (e) => {
      e.preventDefault(); on(); clearTimeout(tmr); tmr = setTimeout(off, 1800);
      const r = n.getBoundingClientRect();
      if (r.top < barH() || r.bottom > win.innerHeight) win.scrollTo({ top: r.top + win.scrollY - win.innerHeight / 3, behavior: scrollBehavior() });
    });
  }

  /* ---------- contents ---------- */
  for (const [i, a] of tocLinks.entries()) a.addEventListener('click', (e) => { e.preventDefault(); go(sections[i]); history.replaceState(null, '', `#${sections[i].id}`); });
  if (sheet && sheetBtn) {
    const scrim = doc.createElement('div');
    scrim.className = 'wc-scrim'; scrim.setAttribute('aria-hidden', 'true');
    sheet.before(scrim);
    const close = () => { sheet.classList.remove('is-open'); scrim.classList.remove('is-open'); sheetBtn.setAttribute('aria-expanded', 'false'); };
    sheetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !sheet.classList.contains('is-open');
      sheet.classList.toggle('is-open', open); scrim.classList.toggle('is-open', open); sheetBtn.setAttribute('aria-expanded', String(open));
      if (open && e.detail === 0) sheetLinks[Math.max(0, current)]?.focus({ preventScroll: true });   // keyboard opens move focus in; a tap does not draw a ring
    });
    sheetLinks.forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); close(); go(sections[i]); }));
    doc.addEventListener('click', (e) => { if (!sheet.contains(e.target)) close(); });
    doc.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); hidePreview(true); } });
  }

  /* ---------- link previews ---------- */
  const pv = $('.wc-preview');
  const pvIn = pv && $('.wc-preview-in', pv);
  pvIn?.classList.add('wc-pv');
  let pvTimer = 0, pvHideTimer = 0, pvFor = null;
  function showPreview(a) {
    const tpl = doc.getElementById(a.dataset.preview);
    if (!pv || !tpl) return;
    clearTimeout(pvHideTimer);
    if (pvFor !== a) { pvIn.replaceChildren(tpl.content.cloneNode(true)); pvFor = a; }
    opts.onPreview?.(a, pvIn);
    const r = [...a.getClientRects()].at(-1) || a.getBoundingClientRect();
    const w = pv.offsetWidth, h = pv.offsetHeight;
    // centred on the link, but kept inside the column's edges so the card never hangs into the margins
    const cr = column.getBoundingClientRect();
    const lo = Math.max(12, cr.left - 8), hi = Math.min(win.innerWidth - 12, cr.right + 8) - w;
    let x = Math.min(Math.max(lo, r.left + r.width / 2 - w / 2), Math.max(lo, hi));
    let y = r.bottom + 10;
    if (y + h > win.innerHeight - 12) y = r.top - h - 10;
    pv.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    pv.classList.add('is-open');
    a.setAttribute('aria-describedby', 'wc-preview');
  }
  function hidePreview(now) {
    clearTimeout(pvTimer);
    const hide = () => { pv?.classList.remove('is-open'); pvFor?.removeAttribute('aria-describedby'); };
    if (now) hide(); else pvHideTimer = setTimeout(hide, 60);
  }
  if (pv) {
    pv.id = 'wc-preview'; pv.setAttribute('role', 'tooltip');
    for (const a of $$('a[data-preview]')) {
      a.addEventListener('pointerenter', (e) => {
        if (!fine(e) || touchy()) return;
        clearTimeout(pvTimer);
        pvTimer = setTimeout(() => showPreview(a), pv.classList.contains('is-open') ? 0 : (opts.previewDelay ?? 90));
      });
      a.addEventListener('pointerleave', () => hidePreview(false));
      a.addEventListener('focus', () => { if (!touchy() && lastPointer !== 'touch') showPreview(a); });
      a.addEventListener('blur', () => hidePreview(true));
    }
    win.addEventListener('scroll', () => { if (pv.classList.contains('is-open') && doc.activeElement !== pvFor) hidePreview(true); }, { passive: true });
  }

  /* ---------- touch peek ----------
     With a finger (or on a phone-width page) there is no hover, so the first tap on a preview link
     opens a card at the bottom of the screen; the link leaves the page only from there.
     A note number never opens a card: its note is already on the page, so the tap marks the note
     (and scrolls it into view only when it is off screen). */
  let lastPointer = 'mouse';
  doc.addEventListener('pointerdown', (e) => { lastPointer = e.pointerType || 'mouse'; }, { capture: true, passive: true });
  function touchy() { return win.innerWidth <= 860; }
  const peek = doc.createElement('div');
  peek.className = 'wc-peek'; peek.setAttribute('role', 'dialog'); peek.setAttribute('aria-modal', 'false'); peek.setAttribute('aria-label', 'Preview');
  peek.innerHTML = '<div class="wc-pv"></div><div class="wc-peek-bar"><button type="button" class="wc-peek-close">Close</button><a class="wc-peek-go" href="#"></a></div>';
  const peekScrim = doc.createElement('div');
  peekScrim.className = 'wc-scrim wc-peek-scrim'; peekScrim.setAttribute('aria-hidden', 'true');
  // the peek card lives inside the pattern root (.wc-page), so it inherits the --p-* tokens scoped there
  ((root.closest && root.closest('.wc-page')) || doc.querySelector('.wc-page') || doc.body || doc.documentElement).append(peekScrim, peek);
  const peekIn = peek.querySelector('.wc-pv'), peekGo = peek.querySelector('.wc-peek-go'), peekClose = peek.querySelector('.wc-peek-close');
  let peekFrom = null, peekKb = false;
  function openPeek(content, link, from, keyboard) {
    peekIn.replaceChildren(content);
    if (link) {
      const local = link.getAttribute('href').startsWith('#');
      peekGo.hidden = false; peekGo.href = link.href;
      peekGo.textContent = local ? 'Go there' : `Open ${new URL(link.href).hostname.replace(/^www\./, '')} \u2197`;
      if (local) peekGo.removeAttribute('target'); else { peekGo.target = '_blank'; peekGo.rel = 'noopener'; }
      peekGo.onclick = local ? (e) => { e.preventDefault(); closePeek(); link.click(); } : null;
    } else peekGo.hidden = true;
    peekFrom = from; peekKb = !!keyboard;
    peek.classList.add('is-open'); peekScrim.classList.add('is-open');
    if (keyboard) peekClose.focus({ preventScroll: true });
  }
  function closePeek() {
    if (!peek.classList.contains('is-open')) return;
    peek.classList.remove('is-open'); peekScrim.classList.remove('is-open');
    if (peekKb) peekFrom?.focus({ preventScroll: true });
    peekFrom = null;
  }
  peekScrim.addEventListener('click', closePeek);
  peekClose.addEventListener('click', closePeek);
  doc.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePeek(); });
  for (const a of $$('a[data-preview]')) {
    a.addEventListener('click', (e) => {
      if (!(touchy() || lastPointer === 'touch')) return;
      const tpl = doc.getElementById(a.dataset.preview);
      if (!tpl) return;
      e.preventDefault(); e.stopPropagation();
      const frag = doc.createElement('div'); frag.append(tpl.content.cloneNode(true));
      opts.onPreview?.(a, frag);
      openPeek(frag, a, a, e.detail === 0);
    }, { capture: true });
  }
  /* ---------- wiring ---------- */
  let raf = 0;
  win.addEventListener('scroll', () => { if (!raf) raf = win.requestAnimationFrame(() => { raf = 0; update(); }); }, { passive: true });
  const ro = new win.ResizeObserver(() => measure());
  ro.observe(column);
  ro.observe(doc.documentElement);
  win.addEventListener('resize', measure);
  doc.fonts?.ready.then(measure);
  $$('img', column).forEach((img) => { if (!img.complete) img.addEventListener('load', measure, { once: true }); });

  // the ruler draws itself in once, left to right (a one-axis reveal, 640 ms)
  const rulerEl = $('.wc-ruler');
  if (rulerEl && !reduce.matches && rulerEl.animate) {
    rulerEl.style.transformOrigin = '0 50%';
    rulerEl.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 640, easing: 'cubic-bezier(.22,1,.36,1)', delay: 120, fill: 'backwards' });
  }
  measure();
  return { measure, update, go, closePeek };
}
window.initWritingColumn = initWritingColumn;
})();

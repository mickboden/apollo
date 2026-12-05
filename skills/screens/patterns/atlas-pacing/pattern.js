/* Atlas pacing: scroll hands one full-bleed scene to the next through a hairline grid.
 *
 *   initAtlasPacing(root, opts) -> { rebuild(), destroy() }
 *
 * Markup (classes only; data-pattern/-signature/-motion are labels and never selected):
 *   .ap                      root (the scroll track in the moving layout)
 *     .ap-grid.ap-grid--photo / .ap-grid--ground   4 i.ap-v + 2 i.ap-h each (paired hairlines)
 *     .ap-progress > i       scroll-progress hairline
 *     .ap-stage              sticky 100vh stage
 *       .ap-scene[data-ap-in="window|column|under"]   one statement per scene, DOM order = scroll order
 *         .ap-media > img    full-bleed picture (first scene: slow push-in on first visibility)
 *         .ap-shade          darkens this scene while the next one opens over it
 *         .ap-split          headline split into letters: tracking closes on entry, letters scatter on exit
 *         .ap-gather         (first scene) starts centred, travels to its grid slot on scroll
 *         .ap-lines          paragraph split into lines that rise from masks one by one
 *         .ap-rise           small element that rises and fades in (labels, buttons)
 *   A scene before an "under" scene closes into one grid cell (.ap-probe--cell) and stays there as a
 *   framed picture; data-ap-focus="x y" (0–1) is the point of its picture that lands in the cell,
 *   data-ap-cell-scale its scale there. A scene with .ap-scene--ground switches chrome to ink.
 *
 * opts (all lengths in screens of scroll):
 *   split 1.1     first scene: headline travels from centre to the grid, paragraph lines rise
 *   hold .35      still time after each statement has arrived
 *   textOut .35   letters scatter, lines leave
 *   handover .85  one scene opening over / closing into the next
 *   textIn .9     next statement arrives (tracking closes, lines rise)
 *   tail .2       still time at the end
 *   track .34     letter spread at the start, as a share of each letter's distance from its line centre
 *   openingMs 1600, pushMs 9000, push 1.12   time-based opening on first visibility (no loader)
 *   chrome        the page header: each of its links/buttons gets .is-ink while the ground is under its centre
 *                 (the header itself gets .is-on-ground while the ground is under its first link)
 *   lenis true    smooth scroll (off under reduced motion): true starts its own Lenis (and sets gsap.ticker.lagSmoothing(0));
 *                 pass the page's Lenis instance to share one (the page then drives its raf); false = native scroll
 * Reduced motion: nothing is built; the page stays in its still layout (scenes in normal flow).
 */
(function () {
  const DEF = { split: 1.1, hold: 0.35, textOut: 0.35, handover: 0.85, textIn: 0.9, tail: 0.2, track: 0.34,
    openingMs: 1600, pushMs: 9000, push: 1.12, chrome: null, lenis: true };

  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function splitChars(el) {
    if (el.__apChars) return;
    el.__apChars = true;
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    const labelled = el.closest('[aria-label]');
    if (!labelled) el.setAttribute('aria-label', text);
    el.textContent = '';
    text.split(' ').forEach((word, i, all) => {
      const w = document.createElement('span');
      w.className = 'ap-w';
      w.setAttribute('aria-hidden', 'true');
      for (const c of word) {
        const ch = document.createElement('span'); ch.className = 'ap-ch';
        const ci = document.createElement('span'); ci.className = 'ap-chi'; ci.textContent = c;
        ch.appendChild(ci); w.appendChild(ch);
      }
      el.appendChild(w);
      if (i < all.length - 1) el.appendChild(document.createTextNode(' '));
    });
  }

  function splitLines(el) {
    if (el.__apHTML == null) el.__apHTML = el.innerHTML;
    el.innerHTML = el.__apHTML;
    const words = el.textContent.replace(/\s+/g, ' ').trim().split(' ');
    el.innerHTML = words.map((w) => `<span class="ap-wd">${esc(w)}</span>`).join(' ');
    const lines = []; let top = null;
    el.querySelectorAll('.ap-wd').forEach((s) => {
      const t = s.offsetTop;
      if (top === null || Math.abs(t - top) > 3) { lines.push([]); top = t; }
      lines[lines.length - 1].push(s.textContent);
    });
    el.innerHTML = lines.map((l) => `<span class="ap-line"><span class="ap-li">${l.map(esc).join(' ')}</span></span>`).join('');
    return [...el.querySelectorAll('.ap-li')];
  }
  const unsplitLines = (el) => { if (el.__apHTML != null) el.innerHTML = el.__apHTML; };

  // Per-letter x offset that reads as open tracking: distance from the line's centre × k (transform only).
  function spread(el, k) {
    const chars = [...el.querySelectorAll('.ap-ch')];
    const rs = chars.map((c) => c.getBoundingClientRect());
    const lines = [];
    rs.forEach((r, i) => {
      let L = lines.find((l) => Math.abs(l.top - r.top) < r.height * 0.5);
      if (!L) lines.push(L = { top: r.top, min: Infinity, max: -Infinity, idx: [] });
      L.min = Math.min(L.min, r.left); L.max = Math.max(L.max, r.right); L.idx.push(i);
    });
    const off = new Array(chars.length).fill(0);
    // the open line must still fit the viewport (narrow screens get less spread)
    const half = document.documentElement.clientWidth / 2 - 14;
    lines.forEach((L) => {
      const c = (L.min + L.max) / 2, hw = (L.max - L.min) / 2;
      const kk = hw > 0 ? Math.max(0, Math.min(k, half / hw - 1)) : k;
      L.idx.forEach((i) => { off[i] = (rs[i].left + rs[i].width / 2 - c) * kk; });
    });
    return { chars, off };
  }

  // Probe rect as clip-path inset percentages of the scene box.
  function insetOf(scene, kind) {
    let p = scene.querySelector(`:scope > .ap-probe--${kind}`);
    if (!p) { p = document.createElement('i'); p.className = `ap-probe ap-probe--${kind}`; p.setAttribute('aria-hidden', 'true'); scene.appendChild(p); }
    const s = scene.getBoundingClientRect(), r = p.getBoundingClientRect();
    const pct = (v, d) => +(v / d * 100).toFixed(3);
    return { t: pct(r.top - s.top, s.height), r: pct(s.right - r.right, s.width), b: pct(s.bottom - r.bottom, s.height), l: pct(r.left - s.left, s.width),
      cx: r.left - s.left + r.width / 2, cy: r.top - s.top + r.height / 2, w: r.width, h: r.height };
  }
  const ins = (t, r, b, l) => `inset(${t}% ${r}% ${b}% ${l}%)`;

  // Where (in the img box) a 0–1 point of the picture sits under object-fit: cover.
  function focusPoint(img, fx, fy) {
    const bw = img.clientWidth, bh = img.clientHeight;
    const iw = img.naturalWidth || +img.getAttribute('width') || bw, ih = img.naturalHeight || +img.getAttribute('height') || bh;
    const s = Math.max(bw / iw, bh / ih), dw = iw * s, dh = ih * s;
    const pos = getComputedStyle(img).objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
    const clamp = (v, d) => Math.min(d, Math.max(0, v)); // a point cropped away by cover cannot be shown
    return { x: clamp((bw - dw) * pos[0] + fx * dw, bw), y: clamp((bh - dh) * (pos[1] ?? 0.5) + fy * dh, bh) };
  }

  // Run cb once the element has a size and is on screen (hidden 0×0 frames wait here).
  function whenShown(el, cb) {
    let done = false, seen = false;
    const check = () => {
      if (done) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && seen && document.visibilityState !== 'hidden') {
        done = true; ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', check); cb();
      }
    };
    const ro = new ResizeObserver(check);
    const io = new IntersectionObserver((es) => { seen = es.some((e) => e.isIntersecting); check(); });
    ro.observe(el); io.observe(el); document.addEventListener('visibilitychange', check);
    return () => { done = true; ro.disconnect(); io.disconnect(); };
  }

  function initAtlasPacing(root, options) {
    const o = Object.assign({}, DEF, options || {});
    const html = document.documentElement;
    const gsap = window.gsap, ST = window.ScrollTrigger;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    if (!gsap || !ST) { html.classList.remove('ap-js'); return { rebuild() {}, destroy() {} }; }
    gsap.registerPlugin(ST);

    const stage = root.querySelector('.ap-stage');
    const scenes = () => [...stage.querySelectorAll(':scope > .ap-scene')];
    let ctx = null, openCtx = null, lenis = null, ownLenis = false, unLenis = null, tick = null, stopShown = null, built = false, opened = false, openT0 = null, pushTween = null, gridTween = null;
    let fullTimer = 0, idleId = 0, textSig = '';
    let st = null, syncNow = null, arrive = new Map(), total = 1;
    let lastW = 0, lastH = 0, rz = 0;

    // First impression, kept light: only the first headline is split and measured, the opening starts,
    // and the full scroll timeline is built once the opening has settled (or at the first scroll intent).
    function open() {
      const s0 = scenes()[0];
      if (!s0 || !stage.clientWidth || !stage.clientHeight) return;
      lastW = innerWidth; lastH = innerHeight;
      s0.querySelectorAll('.ap-split').forEach(splitChars);
      const sp = [...s0.querySelectorAll('.ap-split')].map((el) => spread(el, o.track));
      const gathers = [...s0.querySelectorAll('.ap-gather')];
      const pos = gatherOffsets(gathers);
      openCtx = gsap.context(() => {
        gathers.forEach((g, j) => gsap.set(g, pos[j]));
        openT0 = performance.now();
        sp.forEach(({ chars, off }) => gsap.fromTo(chars, { x: (j) => off[j], opacity: 0 }, { x: 0, opacity: 1, duration: o.openingMs / 1000, ease: 'expo.out', stagger: { each: 0.006, from: 'center' }, delay: 0.15 }));
      }, root);
      root.classList.add('is-open');
      startOpening();
      opened = true;
      const later = () => { idleId = window.requestIdleCallback ? requestIdleCallback(full, { timeout: 900 }) : setTimeout(full, 0); };
      fullTimer = setTimeout(later, o.openingMs + 2400); // idle work well after the first impression; any scroll intent builds at once
      intent(true);
    }
    // centred stack for the first scene's parts: x/y offsets from their grid slots
    function gatherOffsets(gathers) {
      if (!gathers.length) return [];
      const W = stage.clientWidth, H = stage.clientHeight, sr = stage.getBoundingClientRect();
      const rs = gathers.map((g) => g.getBoundingClientRect());
      const cs = getComputedStyle(gathers[0]);
      const ox = parseFloat(cs.getPropertyValue('--p-open-x')) || 50; // where the opening stack centres (% of the stage): the photo's quiet zone
      const oy = parseFloat(cs.getPropertyValue('--p-open-y')) || 50;
      const gap = rs[0].height * 0.62; // open leading to match the open tracking; closes as the parts travel to their slots
      const total = rs.reduce((a, r) => a + r.height, 0) + gap * (rs.length - 1);
      let y = H * oy / 100 - total / 2;
      return rs.map((r) => { const v = { x: W * ox / 100 - (r.left - sr.left + r.width / 2), y: y - (r.top - sr.top) }; y += r.height + gap; return v; });
    }
    const INTENT = ['wheel', 'touchstart', 'keydown', 'scroll'];
    function intent(on) { INTENT.forEach((e) => (on ? addEventListener : removeEventListener)(e, full, { passive: true, capture: true })); }
    function full() {
      intent(false); clearTimeout(fullTimer);
      if (idleId && window.cancelIdleCallback) cancelIdleCallback(idleId);
      fullTimer = idleId = 0;
      if (!built) build();
    }
    const sigOf = () => [...root.querySelectorAll('.ap-split, .ap-lines')].map((el) => el.offsetWidth + 'x' + el.offsetHeight).join(',');

    function build() {
      const list = scenes();
      if (openCtx) { openCtx.revert(); openCtx = null; }
      if (ctx) ctx.revert();
      root.querySelectorAll('.ap-lines').forEach(unsplitLines);
      root.querySelectorAll('.ap-split').forEach(splitChars);
      lastW = innerWidth; lastH = innerHeight;
      const W = stage.clientWidth, H = stage.clientHeight;
      if (!W || !H) return;

      arrive.clear();
      ctx = gsap.context(() => {
        const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
        const lineSets = new Map();
        root.querySelectorAll('.ap-lines').forEach((el) => lineSets.set(el, splitLines(el)));
        const q = (s, sel) => [...s.querySelectorAll(sel)];
        const lis = (s) => q(s, '.ap-lines').flatMap((el) => lineSets.get(el) || []);
        const spreads = new Map(list.map((s) => [s, q(s, '.ap-split').map((el) => spread(el, o.track))]));
        const groundRanges = [];
        // Each header item (every link and button) turns to ink on its own, at the moment the ground really
        // reaches its centre, so no part of the header sits cream on the ground or ink on a picture.
        const HE = 'power2.inOut'; // scrubbed handovers: a softer in-out, so the first stretch of each one already moves
        const E = gsap.parseEase(HE);
        const inv = (F) => (e) => { if (e <= 0) return 0; if (e >= 1) return 1; let a = 0, b = 1; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (F(m) < e) a = m; else b = m; } return b; };
        const invE = inv(E);
        const RISE = 'power2.out', invR = inv(gsap.parseEase(RISE)); // the column starts rising at once
        const sr0 = stage.getBoundingClientRect();
        const inks = o.chrome ? [...o.chrome.querySelectorAll('a, button')].filter((el) => el.getClientRects().length) : [];
        const marks = inks.length ? inks.map((el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2 - sr0.left, y: r.top + r.height / 2 - sr0.top }; }) : [null];
        const closeAt = (c, mark) => { // share of the close when the shrinking picture uncovers the mark
          if (!mark) return 0.3;
          const es = [mark.x / (c.l / 100 * W), mark.y / (c.t / 100 * H), (W - mark.x) / (c.r / 100 * W), (H - mark.y) / (c.b / 100 * H)].filter((e) => isFinite(e) && e >= 0 && e <= 1);
          return es.length ? invE(Math.min(...es)) : 0.5;
        };
        const columnAt = (c, mark) => { // share of the rise + widen when the picture covers the mark
          if (!mark) return 0.7;
          const L = c.l / 100 * W, R = W - c.r / 100 * W;
          if (mark.x >= L && mark.x <= R) return 0.5 * invR(1 - mark.y / H);
          return 0.5 + 0.5 * invE(mark.x < L ? 1 - mark.x / L : 1 - (W - mark.x) / (W - R));
        };
        const gridPhoto = root.querySelector('.ap-grid--photo'), gridGround = root.querySelector('.ap-grid--ground');
        list.forEach((s, i) => gsap.set(s, { zIndex: s.dataset.apIn === 'under' ? i * 2 - 3 : i * 2, autoAlpha: i ? 0 : 1 }));
        // Where each scene's statement sits once arrived (measured before the first scene's parts are moved
        // to the centre), so a statement stays until the next picture really reaches it: no frame between
        // scenes is left with a picture and no words.
        const itemBoxes = (s) => { // each text item's box (stage px), not their union: gaps between them stay free
          const sr = s.getBoundingClientRect();
          return q(s, '.ap-split, .ap-lines, .ap-rise').map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height)
            .map((r) => ({ l: r.left - sr.left - 6, t: r.top - sr.top - 6, r: r.right - sr.left + 6, b: r.bottom - sr.top + 6 }));
        };
        const boxes = new Map(list.map((s) => [s, itemBoxes(s)]));
        const boxOf = (el, s) => { const sr = s.getBoundingClientRect(), r = el.getBoundingClientRect();
          return { l: r.left - sr.left - 6, t: r.top - sr.top - 6, r: r.right - sr.left + 6, b: r.bottom - sr.top + 6 }; };
        // a scene's statement as parts (each headline, each paragraph, each small rise), each with its box,
        // so every part arrives as soon as the picture it sits on is under it, not when the whole picture is
        const partsOf = (s) => {
          const sp = spreads.get(s) || [];
          return [...q(s, '.ap-split').map((el, j) => ({ box: boxOf(el, s), parts: { chars: sp[j] ? [sp[j]] : [] } })),
            ...q(s, '.ap-lines').map((el) => ({ box: boxOf(el, s), parts: { items: lineSets.get(el) || [] } })),
            ...q(s, '.ap-rise').map((el) => ({ box: boxOf(el, s), parts: { items: [el] } }))]
            .filter((x) => x.box.r - x.box.l > 12 && x.box.b - x.box.t > 12);
        };
        // share of a handover when a part of the incoming statement may arrive: the opening picture covers its
        // box (window, column), or the closing picture has left it (under)
        const readyAt = (kind, c, box) => {
          for (let u = 0; u <= 1; u += 0.01) { const k = clipAt(kind, c, u); if (kind === 'under' ? !meets(k, box) : inside(k, box)) return u; }
          return 1;
        };
        // the incoming statement's groups, part by part; returns when the last part has arrived
        const hits = (a, b) => a.r > b.l && a.l < b.r && a.b > b.t && a.t < b.b;
        const arrivals = (s, kind, c, tIn, hand, old, floor) => {
          let last = -Infinity; const gs = [];
          for (const { box, parts } of partsOf(s)) {
            // never on top of an outgoing part that is still leaving from the same place
            const clear = Math.max(tIn, ...old.filter((g) => g.boxes.some((b) => hits(b, box))).map((g) => g.outAt + 0.12));
            const at = Math.max(clear, tIn + hand * Math.max(floor, readyAt(kind, c, box)));
            gs.push(group(s, at, Object.assign({ boxes: [box] }, parts))); last = Math.max(last, at);
          }
          if (!gs.length) { last = tIn + hand; }
          return { gs, last };
        };
        const lerp = (a, b, e) => a + (b - a) * e;
        const mix = (A, B, e) => ({ t: lerp(A.t, B.t, e), r: lerp(A.r, B.r, e), b: lerp(A.b, B.b, e), l: lerp(A.l, B.l, e) });
        const P3 = gsap.parseEase('power3.out'), PR = gsap.parseEase(RISE);
        // the clip (inset %) of a handover at share u, as the tweens below draw it
        const clipAt = (kind, c, u) => {
          const full = { t: 0, r: 0, b: 0, l: 0 };
          if (kind === 'under') return mix(full, c, E(u));
          if (kind === 'column') return u < 0.5 ? { t: lerp(100, 0, PR(u / 0.5)), r: c.r, b: 0, l: c.l } : mix({ t: 0, r: c.r, b: 0, l: c.l }, full, E((u - 0.5) / 0.5));
          const my = c.t + (100 - c.t - c.b) / 2, mx = c.l + (100 - c.l - c.r) / 2;
          const dot = { t: my - 0.5, r: 100 - mx - 0.5, b: 100 - my - 0.5, l: mx - 0.5 };
          return u < 0.24 ? mix(dot, c, P3(u / 0.24)) : mix(c, full, E((u - 0.24) / 0.76));
        };
        const meets = (k, box) => { // does the clip rect touch the box (stage px)?
          const L = k.l / 100 * W, T = k.t / 100 * H, R = W - k.r / 100 * W, B = H - k.b / 100 * H;
          return R > box.l && L < box.r && B > box.t && T < box.b;
        };
        const inside = (k, box) => { // is the box still wholly inside the clip rect?
          const L = k.l / 100 * W, T = k.t / 100 * H, R = W - k.r / 100 * W, B = H - k.b / 100 * H;
          return box.l >= L && box.r <= R && box.t >= T && box.b <= B;
        };
        // share of a handover when the outgoing statement must start leaving: the moment the incoming picture
        // reaches it (window, column), or the closing picture starts to crop it (under); a short lead covers its timed exit
        const leaveAt = (kind, c, list) => {
          if (!list || !list.length) return 0;
          for (let u = 0; u <= 1; u += 0.01) {
            const k = clipAt(kind, c, u);
            if (list.some((box) => (kind === 'under' ? !inside(k, box) : meets(k, box)))) return Math.max(0, u - 0.06);
          }
          return 0.5;
        };

        // Text is not scrubbed: each group plays in or out in time when the scroll position crosses its
        // window, so stopping mid-scene never leaves letters half-tracked or lines half-masked.
        const groups = [];
        const group = (s, inAt, parts) => { const g = Object.assign({ scene: s, inAt, outAt: Infinity, chars: [], items: [], state: null }, parts); groups.push(g); return g; };
        const textOf = (s) => ({ chars: spreads.get(s), items: [...lis(s), ...q(s, '.ap-rise')] });
        function play(G, want, instant, first) {
          const chi = G.chars.flatMap((c) => c.chars.map((ch) => ch.firstChild));
          const chs = G.chars.flatMap((c) => c.chars);
          const lines = G.items.filter((el) => el.classList.contains('ap-li')), rises = G.items.filter((el) => !el.classList.contains('ap-li'));
          const keepOpening = G.head && first; // the time-based opening owns the first headline's letters
          if (!keepOpening) gsap.killTweensOf([...chs, ...chi, ...G.items]);
          if (want === 'on') {
            if (instant) {
              gsap.set(chi, { autoAlpha: 1, xPercent: 0, yPercent: 0 });
              if (!keepOpening) gsap.set(chs, { x: 0, autoAlpha: 1 });
              gsap.set(lines, { yPercent: 0, autoAlpha: 1 }); gsap.set(rises, { y: 0, autoAlpha: 1 });
              return;
            }
            gsap.set(chi, { autoAlpha: 1, xPercent: 0, yPercent: 0 });
            G.chars.forEach(({ chars, off }) => gsap.fromTo(chars, { x: (j) => off[j], autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 1.1, ease: 'expo.out', stagger: { each: 0.008, from: 'center' } }));
            const d = G.chars.length ? 0.28 : 0;
            if (lines.length) gsap.fromTo(lines, { yPercent: 105, autoAlpha: 1 }, { yPercent: 0, autoAlpha: 1, duration: 0.8, ease: 'power3.out', stagger: 0.08, delay: d });
            if (rises.length) gsap.fromTo(rises, { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, ease: 'power3.out', stagger: 0.06, delay: d + 0.1 + lines.length * 0.06 });
            return;
          }
          const fwd = want === 'after';
          if (instant) {
            gsap.set(chi, { autoAlpha: 0 }); gsap.set(G.items, { autoAlpha: 0 });
            return;
          }
          // forward: letters scatter-fade in random order, lines lift out of their masks; backward: they sink
          if (chi.length) gsap.to(chi, { autoAlpha: 0, yPercent: () => gsap.utils.random(-38, 38) * (fwd ? 1 : -1), xPercent: () => gsap.utils.random(-18, 18), duration: 0.32, ease: 'power1.in', stagger: { amount: 0.22, from: 'random' } });
          if (lines.length) gsap.to(lines, { yPercent: fwd ? -105 : 105, autoAlpha: 0, duration: 0.42, ease: 'power2.in', stagger: 0.04 });
          if (rises.length) gsap.to(rises, { autoAlpha: 0, y: fwd ? -10 : 10, duration: 0.36, ease: 'power2.in' });
        }

        // first scene: statement travels from the centre (where the opening set it) to its grid slots
        const s0 = list[0];
        const gathers = q(s0, '.ap-gather');
        // boxes at the grid slots, measured before the parts are moved to the centre
        const bx = (els) => els.map((el) => boxOf(el, s0)).filter((b) => b.r - b.l > 12 && b.b - b.t > 12);
        const s0Head = bx(q(s0, '.ap-split')), s0Items = bx(q(s0, '.ap-lines, .ap-rise'));
        if (gathers.length) {
          const pos = gatherOffsets(gathers);
          gathers.forEach((g, j) => gsap.set(g, pos[j]));
          tl.to(gathers, { x: 0, y: 0, duration: o.split * 0.8, ease: 'power2.inOut', stagger: o.split * 0.06 }, 0);
        }
        let own = [group(s0, -Infinity, { chars: spreads.get(s0), head: true, boxes: s0Head }),
          group(s0, o.split * 0.42, { items: textOf(s0).items, boxes: s0Items })];
        arrive.set(s0, 0);
        const m0 = s0.querySelector('.ap-media');
        if (m0) tl.to(m0, { scale: 1.06, duration: o.split + o.hold, transformOrigin: '50% 45%' }, 0);
        let t = o.split + o.hold, endPush = null;

        // handovers
        for (let i = 1; i < list.length; i++) {
          const p = list[i - 1], s = list[i], kind = s.dataset.apIn || 'window';
          const pFramed = i >= 2 && p.dataset.apIn === 'under';
          // no dead beat and no collision: the old statement leaves the moment the next picture starts to
          // move (its exit is a 0.3 s timed play, faster than the picture reaches it), and the new one
          // arrives inside the opened picture while the handover is still moving
          const tIn = t;
          const hand = o.handover;
          const cIn = insetOf(kind === 'under' ? p : s, kind === 'under' ? 'cell' : kind === 'column' ? 'col' : 'win');
          // each outgoing part stays until the handover reaches its own place
          own.forEach((g) => { g.outAt = tIn + hand * leaveAt(kind, cIn, g.boxes && g.boxes.length ? g.boxes : boxes.get(p)); });
          const old = own;
          const sImg = s.querySelector('.ap-media img');
          const sMedia = s.querySelector('.ap-media');
          if (kind === 'under') {
            // the previous scene closes into one grid cell and stays as a framed picture
            const c = insetOf(p, 'cell');
            const pImg = p.querySelector('.ap-media img');
            const [fx, fy] = (p.dataset.apFocus || '0.5 0.5').split(/\s+/).map(Number);
            const k = parseFloat(p.dataset.apCellScale || '0.6');
            tl.set(s, { autoAlpha: 1 }, tIn);
            tl.fromTo(p, { clipPath: ins(0, 0, 0, 0) }, { clipPath: ins(c.t, c.r, c.b, c.l), duration: hand, ease: HE }, tIn);
            if (pImg) {
              const f = focusPoint(pImg, fx, fy);
              const bw = pImg.clientWidth, bh = pImg.clientHeight;
              // never smaller than the cell: the picture always covers its frame, wherever the focus sits
              const kc = Math.max(k, (c.w / 2) / Math.max(1, f.x), (c.w / 2) / Math.max(1, bw - f.x), (c.h / 2) / Math.max(1, f.y), (c.h / 2) / Math.max(1, bh - f.y)) * 1.01;
              gsap.set(pImg, { transformOrigin: `${f.x}px ${f.y}px` });
              tl.to(pImg, { x: c.cx - f.x, y: c.cy - f.y, scale: kc, duration: hand, ease: HE }, tIn);
            }
            if (gridPhoto && gridGround) { tl.to(gridGround, { opacity: 1, duration: hand * 0.5 }, tIn + hand * 0.4); tl.to(gridPhoto, { opacity: 0, duration: hand * 0.5 }, tIn + hand * 0.4); }
            groundRanges.push(marks.map((m) => [tIn + hand * closeAt(c, m), Infinity]));
            // the ground statement arrives once the closing picture has cleared its slots
            const { gs, last: gin } = arrivals(s, 'under', c, tIn, hand, old, 0.35);
            own = gs;
            arrive.set(s, gin + o.textIn * 0.5);
            t = gin + o.textIn * 0.6 + o.hold;
            continue;
          }
          if (pFramed) {
            // a framed picture from two scenes back leaves by wiping down out of its cell
            const pp = list[i - 2], c = insetOf(pp, 'cell');
            tl.to(pp, { clipPath: ins(100 - c.b, c.r, c.b, c.l), duration: hand * 0.3, ease: 'power2.in' }, tIn);
            tl.set(pp, { autoAlpha: 0 }, tIn + hand * 0.3);
          }
          if (p.classList.contains('ap-scene--ground')) {
            if (gridPhoto && gridGround) { tl.to(gridGround, { opacity: 0, duration: hand * 0.4 }, tIn + hand * 0.2); tl.to(gridPhoto, { opacity: 1, duration: hand * 0.4 }, tIn + hand * 0.2); }
          }
          const gr = p.classList.contains('ap-scene--ground') ? groundRanges[groundRanges.length - 1] : null;
          if (kind === 'column') {
            // rises bottom to top inside the centre column, then widens to full bleed
            const c = insetOf(s, 'col');
            tl.set(s, { autoAlpha: 1 }, tIn);
            if (gr) gr.forEach((r, j) => { r[1] = tIn + hand * columnAt(c, marks[j]); });
            tl.fromTo(s, { clipPath: ins(100, c.r, 0, c.l) }, { clipPath: ins(0, c.r, 0, c.l), duration: hand * 0.5, ease: RISE, immediateRender: false }, tIn);
            tl.to(s, { clipPath: ins(0, 0, 0, 0), duration: hand * 0.5, ease: HE }, tIn + hand * 0.5);
            if (sImg) tl.fromTo(sImg, { scale: 1.16, yPercent: 6 }, { scale: 1, yPercent: 0, duration: hand, ease: 'power2.inOut', immediateRender: false }, tIn);
          } else {
            // window: the centre cell fades up as it fills from its lower part (never a hairline sliver),
            // then opens along the grid to full bleed
            const c = insetOf(s, 'win');
            if (gr) gr.forEach((r) => { r[1] = tIn + hand * 0.4; });
            // the cell opens from its centre at its own proportions (a solid picture from the first pixel,
            // never a ghost or a hairline), then the picture opens along the grid to full bleed
            const my = c.t + (100 - c.t - c.b) / 2, mx = c.l + (100 - c.l - c.r) / 2;
            tl.set(s, { autoAlpha: 1 }, tIn);
            tl.fromTo(s, { clipPath: ins(my - 0.5, 100 - mx - 0.5, 100 - my - 0.5, mx - 0.5) }, { clipPath: ins(c.t, c.r, c.b, c.l), duration: hand * 0.24, ease: 'power3.out', immediateRender: false }, tIn);
            tl.to(s, { clipPath: ins(0, 0, 0, 0), duration: hand * 0.76, ease: HE }, tIn + hand * 0.24);
            if (sImg) tl.fromTo(sImg, { scale: 1.32 }, { scale: 1, duration: hand, ease: 'power2.inOut', immediateRender: false }, tIn);
          }
          const lastMedia = sMedia && i === list.length - 1 ? tIn + hand * 0.5 : null;
          const shade = p.querySelector(':scope > .ap-shade');
          if (shade) tl.to(shade, { opacity: 0.62, duration: hand }, tIn);
          const pm = p.querySelector('.ap-media');
          if (pm && !p.classList.contains('ap-scene--ground')) tl.to(pm, { scale: '+=0.1', duration: hand, ease: 'power1.in' }, tIn);
          tl.set(p, { autoAlpha: 0 }, tIn + hand);
          const { gs, last: at } = arrivals(s, kind, cIn, tIn, hand, old, 0.3);
          own = gs;
          arrive.set(s, at + o.textIn * 0.5);
          t = at + o.textIn * 0.6 + o.hold;
          if (lastMedia != null) endPush = [sMedia, lastMedia];
        }
        t += o.tail - o.hold;
        if (endPush) tl.fromTo(endPush[0], { scale: 1.06 }, { scale: 1, duration: Math.max(0.1, t - endPush[1]), ease: 'none', immediateRender: false }, endPush[1]);
        tl.set({}, {}, t);
        t = Math.max(t, tl.duration()); // text, chrome and anchors share the scrubbed timeline's clock

        // progress hairline
        const thumb = root.querySelector('.ap-progress i');
        if (thumb) tl.fromTo(thumb, { y: 0 }, { y: () => thumb.parentNode.clientHeight - thumb.clientHeight, duration: t, ease: 'none' }, 0);

        root.style.setProperty('--p-screens', t.toFixed(3));
        const chrome = o.chrome;
        let onGround = null; const inkState = inks.map(() => null);
        total = t;
        const sync = (now, instant) => {
          const over = (j) => groundRanges.some((R) => now >= R[j][0] && now < R[j][1]);
          inks.forEach((el, j) => { const v = over(j); if (v !== inkState[j]) { inkState[j] = v; el.classList.toggle('is-ink', v); } });
          const g = over(0); // the first item (the mark) stands for the whole header
          if (g !== onGround) { onGround = g; root.classList.toggle('is-on-ground', g); if (chrome) chrome.classList.toggle('is-on-ground', g); }
          groups.forEach((G) => {
            const want = now < G.inAt ? 'before' : now >= G.outAt ? 'after' : 'on';
            if (want === G.state) return;
            const first = G.state === null; G.state = want;
            ctx.add(() => play(G, want, instant || first, first));
          });
        };
        st = ST.create({
          animation: tl, trigger: root, start: 'top top', end: 'bottom bottom', scrub: true,
          onUpdate(self) { sync(self.progress * t, false); },
        });
        syncNow = () => sync(st.progress * t, true);

        // opening, once, on first visibility: letters close their tracking (time, not scroll)
        const c0 = spreads.get(s0);
        const el = openT0 == null ? 0 : (performance.now() - openT0);
        if (el < o.openingMs) {
          if (openT0 == null) openT0 = performance.now();
          c0.forEach(({ chars, off }) => {
            const tw = gsap.fromTo(chars, { x: (j) => off[j], opacity: 0 }, { x: 0, opacity: 1, duration: o.openingMs / 1000, ease: 'expo.out', stagger: { each: 0.006, from: 'center' }, delay: el ? 0 : 0.15 });
            if (el) tw.progress(el / o.openingMs);
          });
        }
      }, root);

      root.classList.add('is-ready');
      ST.refresh();
      if (syncNow) syncNow();
      if (!opened) startOpening();
      opened = built = true;
      textSig = sigOf();
    }

    // time-based pieces of the opening that need no measuring: grid lines draw in, picture pushes in
    function startOpening() {
      const v = root.querySelectorAll('.ap-grid .ap-v'), h = root.querySelectorAll('.ap-grid .ap-h');
      gridTween = gsap.timeline()
        .fromTo(v, { scaleY: 0 }, { scaleY: 1, duration: 1.3, ease: 'expo.inOut', stagger: 0.05 }, 0)
        .fromTo(h, { scaleX: 0 }, { scaleX: 1, duration: 1.3, ease: 'expo.inOut', stagger: 0.08 }, 0.12);
      const img = stage.querySelector('.ap-scene .ap-media img');
      if (img) pushTween = gsap.fromTo(img, { scale: o.push }, { scale: 1, duration: o.pushMs / 1000, ease: 'sine.out', transformOrigin: '50% 40%' });
    }

    // In-page links to a scene scroll to the moment that scene's statement has arrived (the scenes are
    // stacked in one sticky stage, so the browser's own jump would land on the top of the track).
    function onAnchor(e) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !opened) return;
      const a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!a) return;
      const id = decodeURIComponent(a.getAttribute('href').slice(1));
      const el = id && document.getElementById(id);
      if (!el || !root.contains(el)) return;
      if (!built) full();
      if (!st) return;
      e.preventDefault();
      const s = el.closest('.ap-scene');
      const at = s && arrive.has(s) ? arrive.get(s) : 0;
      const y = Math.round(st.start + (at / total) * (st.end - st.start));
      const focus = () => { const h = s && s.querySelector('h1, h2, h3'); if (h) { if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } };
      if (history.pushState) history.pushState(null, '', '#' + id);
      if (lenis) lenis.scrollTo(y, { duration: Math.min(2.6, 1 + Math.abs(y - scrollY) / innerHeight * 0.16), onComplete: focus });
      else { scrollTo({ top: y, behavior: 'smooth' }); setTimeout(focus, 1200); }
    }

    function onResize() {
      clearTimeout(rz);
      rz = setTimeout(() => {
        const w = innerWidth, h = innerHeight;
        if (!w || !h || !opened) return;
        if (!built) { full(); return; }
        if (w !== lastW || Math.abs(h - lastH) / (lastH || 1) > 0.25) build(); else ST.refresh();
      }, 160);
    }

    function setup() {
      html.classList.add('ap-js');
      if (o.lenis && typeof o.lenis === 'object') {
        // the page's own Lenis (composed pages run one): use it, never drive or destroy it
        lenis = o.lenis; ownLenis = false;
        unLenis = lenis.on('scroll', ST.update);
      } else if (o.lenis && window.Lenis) {
        lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 0.9 }); ownLenis = true;
        lenis.on('scroll', ST.update);
        tick = (time) => lenis.raf(time * 1000);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
      }
      const fontsReady = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, 2200))]);
      stopShown = whenShown(stage, () => fontsReady.then(() => { if (!reduce.matches && !opened) open(); }));
      addEventListener('resize', onResize);
      document.addEventListener('click', onAnchor);
      if (document.fonts) document.fonts.addEventListener('loadingdone', fontsDone);
    }
    function fontsDone() { if (built && sigOf() !== textSig) build(); }

    function teardown() {
      if (stopShown) stopShown();
      removeEventListener('resize', onResize);
      document.removeEventListener('click', onAnchor);
      if (document.fonts) document.fonts.removeEventListener('loadingdone', fontsDone);
      intent(false); clearTimeout(fullTimer); if (idleId && window.cancelIdleCallback) cancelIdleCallback(idleId);
      if (openCtx) openCtx.revert(); openCtx = null;
      if (ctx) ctx.revert(); ctx = null;
      if (pushTween) pushTween.revert(); if (gridTween) gridTween.revert();
      if (lenis && ownLenis) { gsap.ticker.remove(tick); lenis.destroy(); }
      else if (lenis) { if (typeof unLenis === 'function') unLenis(); else if (lenis.off) lenis.off('scroll', ST.update); }
      unLenis = null;
      lenis = null;
      root.querySelectorAll('.ap-lines').forEach(unsplitLines);
      root.classList.remove('is-ready', 'is-open', 'is-on-ground');
      if (o.chrome) { o.chrome.classList.remove('is-on-ground'); o.chrome.querySelectorAll('.is-ink').forEach((el) => el.classList.remove('is-ink')); }
      html.classList.remove('ap-js');
      built = opened = false; openT0 = null; st = null; syncNow = null;
    }

    const onMotionPref = () => { if (reduce.matches) teardown(); else setup(); };
    reduce.addEventListener('change', onMotionPref);
    if (!reduce.matches) setup(); else html.classList.remove('ap-js');

    return { rebuild: build, destroy() { reduce.removeEventListener('change', onMotionPref); teardown(); } };
  }

  window.initAtlasPacing = initAtlasPacing;
})();

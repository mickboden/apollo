/* Poster fold — window.initPosterFold(opts) → { destroy() }.
   Each case is a sticky full-bleed panel in its poster's colours; the poster is cut into quarters (front and back faces)
   and opens in two spring-hinged stages as its panel slides over the last one: the top-right half swings open, then
   the bottom flaps drop. A tap or a sideways drag takes over until the panel leaves.
   Mount-safe: nothing is measured at 0×0 (a ResizeObserver re-measures), one rAF loop runs only while a spring moves
   or the scroll changed, reduced motion shows every poster open, and destroy() removes every listener, observer, timer
   and frame through one AbortController. */
(() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const D = Math.PI / 180;

  class Spring {
    constructor(x, k, c, eps) { this.x = x; this.v = 0; this.t = x; this.k = k; this.c = c; this.eps = eps; }
    step(dt) {
      const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n;
      for (let i = 0; i < n; i++) { const a = this.k * (this.t - this.x) - this.c * this.v; this.v += a * h; this.x += this.v * h; }
      if (Math.abs(this.v) < this.eps * 4 && Math.abs(this.t - this.x) < this.eps) { this.x = this.t; this.v = 0; return false; }
      return true;
    }
  }

  window.initPosterFold = function (opts = {}) {
    const root = opts.root || document.querySelector('.pf');
    if (!root) return { destroy() {} };
    const ac = new AbortController();
    const on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { ...o, signal: ac.signal });
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    let reduce = mq.matches;
    const css = getComputedStyle(root);
    const tok = (n, d) => { const v = parseFloat(css.getPropertyValue(n)); return Number.isFinite(v) ? v : d; };
    const K = tok('--p-spring-k', 170), C = tok('--p-spring-c', 16);
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
    // a tap is decided on pointerup (a short press that barely moved), so it counts even where a touch driver never
    // sends the click; the click that may follow is swallowed, and keyboard clicks still work
    function onTap(el, fn) {
      let d = null, lastTap = -1e9;
      on(el, 'pointerdown', (e) => { if (e.button > 0) return; d = { x: e.clientX, y: e.clientY, t: performance.now() }; });
      on(el, 'pointercancel', () => { d = null; });
      on(el, 'pointerup', (e) => {
        if (!d) return; const ok = Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12 && performance.now() - d.t < 800; d = null;
        if (ok && !el.__pfDrag) { lastTap = performance.now(); fn(e); }
      });
      on(el, 'click', (e) => { if (performance.now() - lastTap < 700) return; if (el.__pfDrag) { el.__pfDrag = false; return; } fn(e); });
    }

    /* ---------- frame loop ---------- */
    let raf = 0, last = 0, scrollDirty = true, alive = true;
    const active = new Map(); // spring -> apply()
    function animate(s, apply) {
      if (reduce) { s.x = s.t; s.v = 0; apply(); return; }
      active.set(s, apply); kick();
    }
    function kick() { if (!raf && alive && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }
    function tick(t) {
      raf = 0;
      const dt = last ? Math.min(0.034, (t - last) / 1000) : 1 / 60; last = t;
      for (const [s, apply] of active) { if (!s.step(dt)) active.delete(s); apply(); }
      if (scrollDirty) { scrollDirty = false; onScrollFrame(); }
      if (active.size) raf = requestAnimationFrame(tick);
    }

    /* ---------- build the posters ---------- */
    const crease = tok('--p-crease', 0.42);
    const posters = [...root.querySelectorAll('.pf-fp')].map((el) => {
      const mk = (cls, parent) => { const d = document.createElement('span'); d.className = cls; parent.appendChild(d); return d; };
      const stage = mk('pf-fp-stage', el); stage.setAttribute('aria-hidden', 'true');
      const shadow = mk('pf-fp-shadow', stage);
      const tl = mk('pf-fp-q tl', stage); mk('pf-fp-f', tl);
      const bl = mk('pf-fp-q bl', stage); mk('pf-fp-f', bl); mk('pf-fp-b', bl);
      const tr = mk('pf-fp-q tr', stage); const trf = mk('pf-fp-f', tr); const trb = mk('pf-fp-b', tr);
      const br = mk('pf-fp-q br', tr); mk('pf-fp-f', br); mk('pf-fp-b', br);
      const cover = mk('pf-fp-cover', trb);
      const cap = mk('pf-fp-cap', cover); cap.textContent = el.dataset.stamp || '';
      const yr = document.createElement('small'); yr.textContent = el.dataset.year || ''; cap.appendChild(yr);
      const shTr = mk('pf-fp-sh', trf), shBr = mk('pf-fp-sh', br.firstChild), shBl = mk('pf-fp-sh', bl.firstChild);
      el.classList.add('is-built');
      const label = el.querySelector('img')?.alt || 'poster';
      const P = { el, stage, shadow, tr, br, bl, shTr, shBr, shBl, label, s: new Spring(0, K * 0.36, C * 0.56, 0.002), user: false, p: -1, hold: !reduce };
      P.apply = () => applyPoster(P);
      P.apply();
      return P;
    });
    function applyPoster(P) {
      const p = clamp(P.s.x, -0.04, 2.12);
      if (Math.abs(P.p - p) < 0.0005) return; P.p = p;
      const a = clamp(p, 0, 1), q = clamp(p - 1, 0, 1.12);
      const t1 = -180 * (1 - a) + (p < 0 ? p * -200 : 0);
      const t2 = p <= 1 ? 180 : 180 * (1 - q); // the bottom flaps lie folded up in front and swing down toward the reader
      const tx = 25 * (1 - a), ty = 25 * (1 - clamp(q, 0, 1));
      const big = 1 + 0.42 * (1 - clamp(p / 2, 0, 1)); // a folded sheet is held up big, then settles as it opens
      P.stage.style.transform = `scale(${big.toFixed(4)}) translate(${tx}%, ${ty}%)`;
      P.tr.style.transform = `translateZ(1px) rotateY(${t1}deg)`;
      const vis = p > 1.002 ? 'visible' : 'hidden';
      const lift = p < 1.98 ? 'translateZ(0.6px) ' : ''; // a folded flap lies a hair in front of the sheet it covers
      P.br.style.transform = `${lift}rotateX(${t2}deg)`; P.bl.style.transform = `${lift}rotateX(${t2}deg)`;
      P.br.style.visibility = vis; P.bl.style.visibility = vis;
      P.shTr.style.opacity = (Math.abs(Math.sin(t1 * D)) * crease).toFixed(3);
      const s2 = (Math.abs(Math.sin(t2 * D)) * crease).toFixed(3); P.shBr.style.opacity = s2; P.shBl.style.opacity = s2;
      // the shadow follows the paper's projected size and lags it, so it never shows as a plate ahead of a flap
      const sx = 0.5 + 0.5 * Math.pow(Math.max(0, Math.cos(t1 * D)), 2), sy = 0.5 + 0.5 * (p <= 1 ? 0 : Math.pow(Math.max(0, Math.cos(t2 * D)), 2));
      P.shadow.style.transform = `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      P.el.style.setProperty('--edge-o', clamp((p - 1.86) / 0.14, 0, 1).toFixed(3)); // the cut edge only shows once the sheet lies flat
      const open = P.s.t > 1;
      if (P.el.getAttribute('aria-pressed') !== String(open)) P.el.setAttribute('aria-pressed', String(open));
      P.el.setAttribute('aria-label', `${open ? 'Fold' : 'Unfold'} the poster: ${P.label}`);
    }
    function setPoster(P, target) { P.s.t = target; animate(P.s, P.apply); }
    posters.forEach((P) => {
      let d = null;
      on(P.el, 'pointerdown', (e) => { d = { x: e.clientX, y: e.clientY, p0: P.s.x, moved: false, w: P.el.getBoundingClientRect().width || 300, t: performance.now() }; });
      on(P.el, 'pointermove', (e) => {
        if (!d) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved) { if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { d.moved = true; try { P.el.setPointerCapture(e.pointerId); } catch (_) {} } else if (Math.abs(dy) > 10) { d = null; return; } else return; }
        const p = clamp(d.p0 + dx / (d.w * 0.55), 0, 2); const now = performance.now();
        P.s.v = ((p - P.s.x) / Math.max(1, now - d.t)) * 1000; d.t = now;
        P.s.x = p; P.s.t = p; active.delete(P.s); P.apply();
      });
      const up = () => {
        if (!d) return;
        if (d.moved) { P.el.__pfDrag = true; later(() => { P.el.__pfDrag = false; }, 400); P.user = true; const fling = P.s.x + P.s.v * 0.12; setPoster(P, fling > 1 ? 2 : 0); }
        d = null;
      };
      on(P.el, 'pointerup', up); on(P.el, 'pointercancel', up);
      // a tap always does what the paper shows: anything short of fully open unfolds it, a fully open poster folds shut
      onTap(P.el, () => { P.user = true; setPoster(P, P.s.x > 1.9 && P.s.t > 1.9 ? 0 : 2); });
    });

    /* ---------- scroll: each poster opens as its panel slides up and parks ---------- */
    const geo = { vh: 800 };
    let measured = false;
    function scrollPosters(y, vh) {
      posters.forEach((P) => {
        if (P.top == null) return;
        if (P.top - y > vh && P.user) P.user = false; // a hand-folded poster is given back to the scroll once its panel leaves
        if (P.art && P.next != null) {
          const cov = Math.round(clamp((vh - (P.next - y)) / vh, 0, 1) * 100) / 100;
          if (cov !== P.cov) { P.cov = cov; P.art.style.setProperty('--cov', cov); }
        }
        if (P.user) return;
        if (P.hold) {
          // the hold only ever delays: once the panel has parked (or the reader is past it) the poster is let go at once
          if (y >= P.park - 1) releaseHold(P, 0);
          else if (P.top - y < vh * 0.85) releaseHold(P, seen ? 260 : 900);
          if (P.hold) { if (P.s.t !== 0) setPoster(P, 0); return; } // it arrives folded and is held up a beat before it opens
        }
        // the poster arrives folded; both hinges happen only once the whole poster is on screen (on a phone, where the
        // text sits above it, that is when the panel parks), and it is fully open before the next panel slides over
        const t = clamp((y - P.s0) / Math.max(1, P.s1 - P.s0), 0, 1);
        const target = reduce ? 2 : 2 * t;
        if (Math.abs(target - P.s.t) > 0.001) setPoster(P, target);
      });
    }
    // the first time a poster is seen it stays folded for a beat (longer for the first one on screen), then opens
    let seen = 0;
    function releaseHold(P, ms) {
      if (!P.hold) return;
      if (ms <= 0) { P.hold = false; if (P.holdT) clearTimeout(P.holdT); seen++; scrollDirty = true; return; }
      if (P.holdT) return;
      seen++;
      P.holdT = later(() => { P.hold = false; scrollDirty = true; kick(); }, ms);
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const P = posters.find((x) => x.el === e.target); if (!P || !P.hold) return;
        io.unobserve(e.target);
        releaseHold(P, seen ? 260 : 900);
      });
    }, { threshold: 0.15 });
    posters.forEach((P) => { if (P.hold) io.observe(P.el); });
    const off = (el) => { const r = el.getBoundingClientRect(); return r.top + window.scrollY; };
    function measure() {
      const r = root.getBoundingClientRect();
      if (!r.width || !r.height) return;
      geo.vh = window.innerHeight || 800;
      posters.forEach((P) => {
        const art = P.el.closest('.pf-case'); if (!art) return;
        // a panel taller than the screen sticks by its bottom edge, so its poster is never cut off under the next panel
        art.style.top = `${Math.min(0, geo.vh - art.offsetHeight)}px`;
      });
      posters.forEach((P, i) => {
        const art = P.el.closest('.pf-case'); if (!art) return;
        art.style.position = 'relative'; const top = off(art); art.style.position = '';
        P.art = art; P.top = top; P.park = top + Math.max(0, art.offsetHeight - geo.vh); P.cov = -1;
      });
      posters.forEach((P, i) => { P.next = posters[i + 1] && posters[i + 1].art ? posters[i + 1].top : null; });
      posters.forEach((P) => {
        if (P.top == null) return;
        const vh = geo.vh, art = P.art;
        art.style.position = 'relative'; const pb = P.el.getBoundingClientRect().bottom + window.scrollY; art.style.position = '';
        const full = Math.min(pb - vh, P.park); // first scroll position with the whole poster on screen
        const nextIn = P.next != null ? P.next - vh : P.park + vh * 0.6;
        P.s0 = full - vh * 0.06;
        P.s1 = Math.max(P.s0 + vh * 0.25, Math.min(P.s0 + vh * 0.55, nextIn - vh * 0.04));
        // the page may end before a late poster's window does: it is always fully open by the bottom of the page
        const end = document.documentElement.scrollHeight - vh - vh * 0.04;
        if (P.s1 > end) { P.s1 = Math.max(end, 1); P.s0 = Math.min(P.s0, P.s1 - vh * 0.25); }
      });
      measured = true; scrollDirty = true; onScrollFrame();
    }
    function onScrollFrame() { if (measured) scrollPosters(window.scrollY, geo.vh); }
    on(window, 'scroll', () => { scrollDirty = true; kick(); }, { passive: true });
    const ro = new ResizeObserver(() => measure());
    ro.observe(root);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => alive && measure());
    on(document, 'visibilitychange', () => { if (!document.hidden && active.size) kick(); });
    on(mq, 'change', () => { reduce = mq.matches; if (reduce) { posters.forEach((P) => { P.hold = false; }); for (const [s, apply] of active) { s.x = s.t; s.v = 0; apply(); } active.clear(); } measure(); });
    if (reduce) posters.forEach((P) => { P.hold = false; P.s.x = P.s.t = 2; P.user = true; P.p = -1; P.apply(); });
    measure();

    return {
      destroy() {
        alive = false; cancelAnimationFrame(raf); raf = 0; active.clear();
        timers.forEach(clearTimeout); timers.clear();
        ro.disconnect(); io.disconnect(); ac.abort();
        posters.forEach((P) => { if (P.art) { P.art.style.top = ''; P.art.style.removeProperty('--cov'); } });
      },
    };
  };
})();

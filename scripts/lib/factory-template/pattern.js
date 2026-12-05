/* {{title}} — window.{{initName}}(opts) → { destroy() }.
   Mount-safe: nothing measured at 0×0 (ResizeObserver re-measures), loops start when visible and stop when hidden,
   reduced motion shows the final state, destroy() removes every listener, observer, timer and frame. */
(() => {
  window.{{initName}} = function (opts = {}) {
    const root = opts.root || document.querySelector('.{{prefix}}');
    if (!root) return { destroy() {} };
    const ac = new AbortController();
    const on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { ...o, signal: ac.signal });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0, visible = false, w = 0, h = 0;

    const measure = () => { const r = root.getBoundingClientRect(); w = r.width; h = r.height; };
    const ro = new ResizeObserver(() => { measure(); if (w && h) draw(); });
    ro.observe(root);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting && w > 0; visible ? start() : stop(); });
    io.observe(root);
    on(document, 'visibilitychange', () => (document.hidden ? stop() : visible && start()));

    function draw() { /* lay out for the current size */ }
    function tick() { raf = requestAnimationFrame(tick); /* per-frame work only while visible */ }
    function start() { if (!raf && !reduce.matches) raf = requestAnimationFrame(tick); }
    function stop() { cancelAnimationFrame(raf); raf = 0; }

    return {
      destroy() { stop(); ro.disconnect(); io.disconnect(); ac.abort(); },
    };
  };
})();

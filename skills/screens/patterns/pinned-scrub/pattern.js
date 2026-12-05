/* Pinned scrub: one stage pinned for a few beats, scrubbed by scroll.
   PinnedScrub.init(options) pins the stage, feeds a smoothed progress p (0..1) to render(p, state),
   steps captions and the hairline rail on beat thresholds, runs a time-based opening on first
   visibility, survives a hidden 0x0 mount and resizes, and falls back to a static, readable page
   under prefers-reduced-motion (or when GSAP is missing).
   PinnedScrub.rod(points, closed) prepares a centreline polyline; line() lays it straight (on a
   rack, in flight), wrap() lays it onto its drawn shape from an anchor outwards, free ends bowing as they go.
   init returns api { state, p, mode, trigger, opening, draw, destroy }. Global side effects: window.PinnedScrub,
   gsap.registerPlugin(ScrollTrigger), ScrollTrigger.config({ autoRefreshEvents: 'visibilitychange,resize' }). */
(function () {
  'use strict';
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var range = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };
  var inOut = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var out3 = function (t) { return 1 - Math.pow(1 - t, 3); };

  function rod(flat, closed) {
    var n = flat.length / 2, x = [], y = [], ds = [], th = [], cum = [0], i;
    for (i = 0; i < n; i++) { x.push(flat[2 * i]); y.push(flat[2 * i + 1]); }
    if (closed) { x.push(x[0]); y.push(y[0]); n++; }
    for (i = 0; i < n - 1; i++) {
      var dx = x[i + 1] - x[i], dy = y[i + 1] - y[i];
      ds.push(Math.hypot(dx, dy) || 0.001);
      cum.push(cum[i] + ds[i]);
      var a = Math.atan2(dy, dx);
      if (i) { var prev = th[i - 1]; while (a - prev > Math.PI) a -= 2 * Math.PI; while (a - prev < -Math.PI) a += 2 * Math.PI; }
      th.push(a);
    }
    return { n: n, x: x, y: y, ds: ds, th: th, cum: cum, len: cum[n - 1] };
  }

  // Point and tangent angle at arc length s along the drawn shape: [x, y, angle, segment].
  function at(r, s) {
    s = clamp(s, 0, r.len);
    var i = 0, last = r.ds.length - 1;
    while (i < last && r.cum[i + 1] < s) i++;
    var t = (s - r.cum[i]) / r.ds[i];
    return [lerp(r.x[i], r.x[i + 1], t), lerp(r.y[i], r.y[i + 1], t), r.th[i], i];
  }

  // Path data through points: quadratics through the midpoints (smooth, no overshoot).
  function smooth(px, py) {
    var n = px.length, i, d = 'M' + px[0].toFixed(1) + ' ' + py[0].toFixed(1);
    for (i = 1; i < n - 1; i++) d += 'Q' + px[i].toFixed(1) + ' ' + py[i].toFixed(1) + ' ' + ((px[i] + px[i + 1]) / 2).toFixed(1) + ' ' + ((py[i] + py[i + 1]) / 2).toFixed(1);
    return d + 'L' + px[n - 1].toFixed(1) + ' ' + py[n - 1].toFixed(1);
  }

  // A straight rod: length len*s, the anchor (fraction a of its length) at (ax, ay), angle ang,
  // with an optional downward bow (sag, with a little give at the ends) for idle motion. Path data in the rod's own units.
  function line(r, s, a, ax, ay, ang, sag) {
    var L = r.len * s, c = Math.cos(ang), sn = Math.sin(ang), x0 = ax - a * L * c, y0 = ay - a * L * sn, px = [], py = [], N = 12, i, t;
    for (i = 0; i <= N; i++) { t = i / N; px.push(x0 + t * L * c); py.push(y0 + t * L * sn + (sag || 0) * (0.35 + 0.65 * Math.sin(Math.PI * t))); }
    return smooth(px, py);
  }

  // The rod wrapped onto its drawn shape, the way a strap bends wood round an iron form: from the
  // anchor (fraction a of its length) outwards over q of its length (0 straight .. 1 the drawn
  // shape); the unbent rest is held straight along the tangent. Every frame is a clean curve plus
  // straight ends, never a scribble.
  function wrap(r, q, a, tf) {
    var sA = a * r.len, lo = sA * (1 - q), hi = sA + q * (r.len - sA);
    var L = at(r, lo), H = at(r, hi), px = [], py = [], i, k, x, y, ph, c = 0.92 * (1 - Math.pow(1 - q, 4));
    // The free ends are not held dead straight: they take up c of the form's curvature (the way a
    // hot rod bows under its own weight as the strap pulls), so a long tail never sweeps the page.
    var bx = [], by = [];
    x = L[0]; y = L[1];
    for (k = L[3]; k >= 0; k--) {
      ph = L[2] + c * (r.th[k] - L[2]);
      var dl = k === L[3] ? lo - r.cum[k] : r.ds[k];
      x -= dl * Math.cos(ph); y -= dl * Math.sin(ph); bx.push(x); by.push(y);
    }
    for (i = bx.length - 1; i >= 0; i--) { px.push(bx[i]); py.push(by[i]); }
    px.push(L[0]); py.push(L[1]);
    for (i = L[3] + 1; i <= H[3]; i++) { px.push(r.x[i]); py.push(r.y[i]); }
    px.push(H[0]); py.push(H[1]);
    x = H[0]; y = H[1];
    for (k = H[3]; k < r.ds.length; k++) {
      ph = H[2] + c * (r.th[k] - H[2]);
      var dh = k === H[3] ? r.cum[k + 1] - hi : r.ds[k];
      x += dh * Math.cos(ph); y += dh * Math.sin(ph); px.push(x); py.push(y);
    }
    if (tf) {
      // In flight: the same shape, scaled by tf.s and turned by tf.rot about the anchor, anchor at (tf.x, tf.y).
      var A = at(r, sA), co = Math.cos(tf.rot) * tf.s, si = Math.sin(tf.rot) * tf.s;
      for (i = 0; i < px.length; i++) { x = px[i] - A[0]; y = py[i] - A[1]; px[i] = tf.x + x * co - y * si; py[i] = tf.y + x * si + y * co; }
    }
    return smooth(px, py);
  }

  function init(o) {
    var root = o.root, stage = o.stage || root.querySelector('.psc-stage');
    var steps = o.steps || [0, 0.25, 0.5, 0.75], exitAt = o.exitAt == null ? 1.01 : o.exitAt;
    var stepEls = [].slice.call(root.querySelectorAll(o.stepSelector || '.psc-step'));
    var railEls = [].slice.call(root.querySelectorAll(o.railSelector || '.psc-rail-item'));
    var fill = root.querySelector(o.fillSelector || '.psc-rail-fill');
    var count = root.querySelector('.psc-count-now');
    var reduce = matchMedia('(prefers-reduced-motion: reduce)');
    var hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
    var api = { state: {}, p: 0, mode: 'idle' };

    function goStatic() {
      api.mode = 'static';
      root.classList.add('psc-static');
      root.classList.remove('psc-live');
      if (o.onStatic) o.onStatic(api.state);
    }
    if (reduce.matches || !hasGsap) { goStatic(); api.destroy = function () {}; reduce.addEventListener && reduce.addEventListener('change', function (e) { if (!e.matches) location.reload(); }); return api; }

    gsap.registerPlugin(ScrollTrigger);
    // The stage sizes from the viewport, not from fonts or images: skip the load-time refreshes
    // (they land inside the opening) and refresh on our own ResizeObserver instead.
    ScrollTrigger.config({ autoRefreshEvents: 'visibilitychange,resize' });
    root.classList.add('psc-live');
    var proxy = { p: 0 }, active = -2, exited = null, st = null, opened = false, lastW = 0, lastH = 0, raf = 0;

    function setStep(i) {
      if (i === active) return;
      active = i;
      stepEls.forEach(function (el, k) { el.classList.toggle('is-active', k === i); el.classList.toggle('is-past', k < i); el.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
      railEls.forEach(function (el, k) { el.classList.toggle('is-active', k === i); el.classList.toggle('is-past', k < i); });
      root.classList.toggle('psc-started', i >= 0);
      if (count) count.textContent = String(Math.max(1, i + 1)).padStart(2, '0');
    }
    function draw(p) {
      api.p = p;
      var i = -1; for (var k = 0; k < steps.length; k++) if (p >= steps[k]) i = k;
      setStep(i);
      var ex = p >= exitAt; if (ex !== exited) { exited = ex; root.classList.toggle('psc-exit', ex); }
      if (fill) fill.style.transform = 'scaleX(' + range(p, steps[0], exitAt).toFixed(4) + ')';
      o.render(p, api.state);
    }
    function measure() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return false;
      if (w === lastW && h === lastH) return true;
      lastW = w; lastH = h;
      api.state = o.layout({ w: w, h: h, stage: stage }) || {};
      draw(proxy.p);
      return true;
    }
    function setup() {
      st = ScrollTrigger.create({
        trigger: root, start: 'top top', end: function () { return '+=' + Math.round(stage.clientHeight * (o.length || 4)); },
        pin: stage, pinSpacing: true, anticipatePin: 1, invalidateOnRefresh: true,
        animation: gsap.to(proxy, { p: 1, ease: 'none', onUpdate: function () { draw(proxy.p); } }),
        scrub: o.scrub == null ? 0.8 : o.scrub
      });
      api.trigger = st;
      // Measure and pin now, before the first paint, instead of on ScrollTrigger's first frame
      // (which would land inside the opening).
      ScrollTrigger.refresh();
    }
    function start() {
      if (opened) return;
      opened = true; api.mode = 'live';
      setup();
      if (o.opening) { var tl = gsap.timeline({ delay: o.openingDelay == null ? 0.05 : o.openingDelay }); o.opening(tl, api.state); api.opening = tl; }
      root.classList.add('psc-ready');
    }
    function onSize() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        if (!measure()) return;
        if (!opened) start(); else ScrollTrigger.refresh();
      });
    }
    var ro = new ResizeObserver(onSize);
    ro.observe(stage);
    // Set up synchronously when the stage already has a size, so the pin exists before the first paint.
    if (measure()) start();
    api.draw = draw;
    // Tear down for pages that swap views: the pin (and its spacer), the opening, the observer.
    api.destroy = function () {
      ro.disconnect(); cancelAnimationFrame(raf);
      if (api.opening) api.opening.kill();
      if (st) { if (st.animation) st.animation.kill(); st.kill(true); st = null; }
      root.classList.remove('psc-live', 'psc-ready', 'psc-exit', 'psc-started');
      api.mode = 'idle';
    };
    return api;
  }

  window.PinnedScrub = { init: init, rod: rod, at: at, line: line, wrap: wrap, smooth: smooth, clamp: clamp, lerp: lerp, range: range, inOut: inOut, out3: out3 };
})();

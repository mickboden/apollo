/* section-transitions — reusable core (classic script, exposes window.SectionTransitions).
 *
 *   SectionTransitions.transition(update, opts)  colour flood + shared-element morph between two states
 *     update            function (may be async) that swaps the DOM to the new state
 *     opts.origin       Element | {x,y} | MouseEvent: where the flood starts (dir 'in')
 *     opts.originAfter  () => Element | {x,y}: where the old view shrinks to (dir 'out'), read after update
 *     opts.into         () => Element: (dir 'out') a veil of opts.color settles over the old view (--st-veil-dur), then
 *                       closes into this element's box, arch-shaped (clip-path inset, top corners rounded to half
 *                       its width), while the shared elements fly home on top; falls back to the circle
 *     opts.dir          'in' (new view grows out of origin) | 'out' (old view shrinks into originAfter)
 *     opts.shared       [{ name, from: Element, to: () => Element }]: elements that travel (same aspect)
 *     opts.color        string | () => string: flood colour for the fallback (new ground for 'in', old for 'out')
 *     opts.after        () => void: runs once the new view is live (start arrival motion here)
 *   SectionTransitions.archWalk(els, opts) scroll handover: the arch opens to full-bleed, then closes into an arch in the next section
 *   SectionTransitions.flipFrom(el, rect, opts)  WAAPI FLIP from a rect to the element's current box
 *   SectionTransitions.rise(nodes, opts)   masked line rise (.p-line-in children)
 *   SectionTransitions.still()             true when motion is off (reduced motion)
 *
 * Calls are queued so transitions never overlap. Reduced motion or a hidden page: update() runs instantly.
 * ?vt=0 forces the fallback (fixed flood circle + FLIP clones) for testing.
 */
(function () {
  'use strict';
  var root = document.documentElement;
  var RM = matchMedia('(prefers-reduced-motion: reduce)');
  var forceFallback = /[?&]vt=0\b/.test(location.search);

  function syncStill() { root.classList.toggle('p-still', RM.matches); }
  syncStill();
  if (RM.addEventListener) RM.addEventListener('change', syncStill);
  function still() { return RM.matches; }

  function cssMs(name, fallback) {
    var v = getComputedStyle(root).getPropertyValue(name).trim();
    var n = parseFloat(v);
    if (!isFinite(n)) return fallback;
    return /ms$/.test(v) ? n : (/s$/.test(v) ? n * 1000 : n);
  }
  function cssVar(name, fallback) {
    return getComputedStyle(root).getPropertyValue(name).trim() || fallback;
  }

  function point(o) {
    if (!o) return { x: innerWidth / 2, y: innerHeight / 2 };
    if (typeof o.clientX === 'number' && (o.clientX || o.clientY)) return { x: o.clientX, y: o.clientY };
    if (typeof o.x === 'number' && typeof o.getBoundingClientRect !== 'function') return o;
    if (typeof o.getBoundingClientRect === 'function') {
      var r = o.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return { x: innerWidth / 2, y: innerHeight / 2 };
  }
  function setOrigin(p) {
    var w = innerWidth, h = innerHeight;
    var r = Math.hypot(Math.max(p.x, w - p.x), Math.max(p.y, h - p.y)) + 2;
    root.style.setProperty('--st-fx', p.x.toFixed(1) + 'px');
    root.style.setProperty('--st-fy', p.y.toFixed(1) + 'px');
    root.style.setProperty('--st-fr', r.toFixed(1) + 'px');
    return r;
  }
  function inView(el) {
    if (!el || !el.isConnected) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  }
  /* arch-shaped clip that closes into el's box: inset() with the top corners rounded to half its width */
  function closeInto(o) {
    var el = o.into && o.into();
    if (!inView(el)) return null;
    var r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight, R = (r.width / 2).toFixed(1) + 'px';
    return [
      'inset(0px 0px 0px 0px round 0px 0px 0px 0px)',
      'inset(' + r.top.toFixed(1) + 'px ' + (W - r.right).toFixed(1) + 'px ' + (H - r.bottom).toFixed(1) + 'px ' + r.left.toFixed(1) + 'px round ' + R + ' ' + R + ' 0px 0px)'
    ];
  }
  function decodeAll(els) {
    return Promise.all(els.map(function (el) {
      var img = el && (el.tagName === 'IMG' ? el : el.querySelector && el.querySelector('img'));
      return img && img.decode ? img.decode().catch(function () {}) : null;
    }));
  }
  function nextFrame() { return new Promise(function (r) { requestAnimationFrame(function () { r(); }); }); }

  var queue = Promise.resolve();
  function transition(update, opts) {
    opts = opts || {};
    var run = function () { return doTransition(update, opts); };
    queue = queue.then(run, run);
    return queue;
  }

  async function doTransition(update, o) {
    var dir = o.dir === 'out' ? 'out' : 'in';
    if (still() || document.hidden || !innerWidth || !innerHeight) {
      await update();
      if (o.after) o.after({ instant: true });
      return;
    }
    var shared = (o.shared || []).filter(function (s) { return inView(s.from); });
    if (dir === 'in') setOrigin(point(o.origin));
    if (!forceFallback && typeof document.startViewTransition === 'function') return viaVT(update, o, dir, shared);
    return viaFallback(update, o, dir, shared);
  }

  async function viaVT(update, o, dir, shared) {
    root.setAttribute('data-p-dir', dir);
    var named = [];
    function name(el, n) { el.style.viewTransitionName = n; named.push(el); }
    shared.forEach(function (s) { name(s.from, s.name); });
    var t, pairs = [], close = null, anims = [], veil = null;
    shared.forEach(function (s) { s.a = s.from.getBoundingClientRect(); });
    try {
      t = document.startViewTransition(async function () {
        shared.forEach(function (s) { s.from.style.viewTransitionName = ''; });
        await update();
        if (dir === 'out') {
          close = closeInto(o);
          if (close) {
            root.setAttribute('data-p-dir', 'close');
            /* the veil: a sheet of the old ground that settles over the old page, then closes into the arch,
               so what shrinks is colour, never a crop of the old page's text */
            veil = document.createElement('div');
            veil.className = 'p-veil';
            veil.style.background = typeof o.color === 'function' ? o.color() : (o.color || cssVar('--p-ground', '#888'));
            veil.style.viewTransitionName = 'p-veil';
            document.body.appendChild(veil);
          }
          else setOrigin(point(o.originAfter ? o.originAfter() : (o.into ? o.into() : o.origin)));
        }
        var targets = [];
        shared.forEach(function (s) {
          var el = s.to && s.to();
          if (el && inView(el)) { name(el, s.name); targets.push(el); pairs.push({ name: s.name, a: s.a, b: el.getBoundingClientRect() }); }
        });
        await decodeAll(targets);
        if (o.after) o.after({ instant: false });
      });
      /* Shared groups travel on transform only (composited): the UA group animation also tweens width/height,
         which relayouts every frame. Both ends share an aspect ratio, so a uniform scale is exact. */
      t.ready.then(function () {
        var dur = cssMs('--st-morph-dur', 600), ease = cssVar('--st-ease-morph', 'ease-in-out');
        if (close) {
          var tot = cssMs('--st-flood-dur', 600), at = Math.min(0.4, cssMs('--st-veil-dur', 140) / tot);   /* veil settles, then closes, within the flood duration */
          anims.push(root.animate([
            { opacity: 0, clipPath: close[0], offset: 0 },
            { opacity: 1, clipPath: close[0], offset: at, easing: cssVar('--st-ease-flood', 'ease-in-out') },
            { opacity: 1, clipPath: close[1], offset: 1 }
          ], { duration: tot, fill: 'both', pseudoElement: '::view-transition-new(p-veil)' }));
          anims.push(root.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: at }, { opacity: 0, offset: Math.min(1, at + 0.01) }, { opacity: 0, offset: 1 }],
            { duration: tot, fill: 'both', pseudoElement: '::view-transition-old(root)' }));
        }
        pairs.forEach(function (p) {
          var s = p.a.width / p.b.width;
          anims.push(root.animate({ transform: [
            'translate(' + p.a.left + 'px,' + p.a.top + 'px) scale(' + s + ')',
            'translate(' + p.b.left + 'px,' + p.b.top + 'px) scale(1)'
          ] }, { duration: dur, easing: ease, fill: 'both', pseudoElement: '::view-transition-group(' + p.name + ')' }));
        });
      }).catch(function () {});
      await t.finished;
    } catch (e) {
      /* a skipped transition still ran update() */
    } finally {
      named.forEach(function (el) { el.style.viewTransitionName = ''; });
      if (veil) veil.remove();
      /* fill:'both' animations on the pseudo-elements would otherwise linger and clip the next transition */
      anims.forEach(function (a) { a.cancel(); });
      root.removeAttribute('data-p-dir');
    }
  }

  function cloneAt(el) {
    var r = el.getBoundingClientRect();
    var c = el.cloneNode(true);
    c.removeAttribute('id');
    c.classList.add('p-clone');
    c.setAttribute('aria-hidden', 'true');
    var cs = getComputedStyle(el);
    c.style.cssText += ';left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;color:' + cs.color + ';font-size:' + cs.fontSize + ';line-height:' + cs.lineHeight + ';font-family:' + cs.fontFamily + ';';
    document.body.appendChild(c);
    return { el: c, rect: r };
  }
  function fly(clone, target, dur, ease) {
    if (!target) return Promise.resolve();
    var a = clone.rect, b = target.getBoundingClientRect();
    if (!b.width || !a.width) return Promise.resolve();
    var s = b.width / a.width;
    target.style.visibility = 'hidden';
    var anim = clone.el.animate([
      { transform: 'translate(0px,0px) scale(1)' },
      { transform: 'translate(' + (b.left - a.left) + 'px,' + (b.top - a.top) + 'px) scale(' + s + ')' }
    ], { duration: dur, easing: ease, fill: 'forwards' });
    return anim.finished.catch(function () {}).then(function () { target.style.visibility = ''; });
  }

  async function viaFallback(update, o, dir, shared) {
    var floodDur = cssMs("--st-flood-dur", 600);
    var morphDur = cssMs("--st-morph-dur", 600);
    var easeF = cssVar('--st-ease-flood', 'ease-in-out');
    var easeM = cssVar('--st-ease-morph', 'ease-in-out');
    var color = typeof o.color === 'function' ? o.color() : (o.color || cssVar('--p-ground', '#888'));
    var clones = shared.map(function (s) { return cloneAt(s.from); });
    if (dir === 'in') {
      var p = point(o.origin), r = setOrigin(p);
      var f = document.createElement('div');
      f.className = 'p-flood';
      f.style.cssText = 'background:' + color + ';left:' + (p.x - r) + 'px;top:' + (p.y - r) + 'px;width:' + (2 * r) + 'px;height:' + (2 * r) + 'px;';
      document.body.insertBefore(f, clones.length ? clones[0].el : null);
      await f.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: floodDur, easing: easeF, fill: 'forwards' }).finished.catch(function () {});
      await update();
      await nextFrame();
      if (o.after) o.after({ instant: false });
      var cover = f;
      await Promise.all(clones.map(function (c, i) { var t = shared[i].to && shared[i].to(); return fly(c, inView(t) ? t : null, morphDur, easeM); }));
      cover.remove();
    } else {
      var cv = document.createElement('div');
      cv.className = 'p-cover';
      cv.style.background = color;
      document.body.insertBefore(cv, clones.length ? clones[0].el : null);
      await cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: cssMs('--st-veil-dur', 160), easing: 'ease-out' }).finished.catch(function () {});
      await update();
      var shut = closeInto(o);
      if (!shut) {
        var q = point(o.originAfter ? o.originAfter() : (o.into ? o.into() : o.origin)), rr = setOrigin(q);
        shut = ['circle(' + rr + 'px at ' + q.x + 'px ' + q.y + 'px)', 'circle(0px at ' + q.x + 'px ' + q.y + 'px)'];
      }
      if (o.after) o.after({ instant: false });
      var shrink = cv.animate({ clipPath: shut }, { duration: floodDur, easing: easeF, fill: 'forwards' }).finished.catch(function () {});
      await Promise.all([shrink].concat(clones.map(function (c, i) { var t = shared[i].to && shared[i].to(); return fly(c, inView(t) ? t : null, morphDur, easeM); })));
      cv.remove();
    }
    clones.forEach(function (c) { c.el.remove(); });
  }

  /* FLIP: play el from `from` (a DOMRect-like box in viewport px) to where it is now. */
  function flipFrom(el, from, opts) {
    opts = opts || {};
    var to = el.getBoundingClientRect();
    if (!to.width || !to.height) return null;
    var s = opts.scale || Math.min(from.width / to.width, from.height / to.height);
    var dx = (from.left + from.width / 2) - (to.left + to.width / 2);
    var dy = (from.top + from.height / 2) - (to.top + to.height / 2);
    var start = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
    var hold = (opts.hold || 0) / ((opts.hold || 0) + (opts.duration || 1000));
    var kf = [{ transform: start, offset: 0 }];
    if (hold > 0) kf.push({ transform: start, offset: hold, easing: opts.easing || 'cubic-bezier(.7,0,.2,1)' });
    else kf[0].easing = opts.easing || 'cubic-bezier(.7,0,.2,1)';
    kf.push({ transform: 'translate(0px,0px) scale(1)', offset: 1 });
    return el.animate(kf, { duration: (opts.hold || 0) + (opts.duration || 1000), delay: opts.delay || 0, fill: 'both' });
  }

  /* Masked rise of .p-line-in nodes. */
  function rise(nodes, opts) {
    opts = opts || {};
    if (still()) return [];
    return Array.prototype.map.call(nodes, function (n, i) {
      return n.animate([{ transform: 'translateY(105%)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'translateY(0)', opacity: 1 }], {
        duration: opts.duration || 600, delay: (opts.delay || 0) + i * (opts.stagger == null ? 80 : opts.stagger),
        easing: opts.easing || 'cubic-bezier(.22,1,.36,1)', fill: 'backwards'
      });
    });
  }

  /* ---------- archWalk: the arch is the wipe ----------
   * els: { track, stage, arch, window, img, fade: [els], sheet, plate, shade, caption }
   * Beat A (scroll 0 → walk vh): the window clip grows from the arch rect to past the viewport (walk through the door);
   *   the photo inside keeps the arch's object-fit crop at the start and becomes a full-bleed cover at the end.
   * Hold (walk → walk + hold vh): "look up": the photo scales about the top edge of the view; the caption shows.
   * Beat B (the sheet rises, 100 vh): the window closes again, into `plate` (an arch inside the sheet) as it rides up;
   *   the photo's crop lands exactly on the plate's object-fit cover, then the real plate takes over.
   *   The stage sits above the sheet (z-index), so the photo stays on top while the sheet comes in around it.
   * opts.ambient = { img, scale, breath, amp, period }: the resting drift of the arch photo (see tick).
   * opts.onFrame({ pA, pH, pB }) runs after every frame.
   * Geometry is cached on resize (ResizeObserver); frames only write transform / clip-path / opacity. */
  function archWalk(els, opts) {
    opts = opts || {};
    var walkLen = opts.walk || 1.2, holdLen = opts.hold || 0.3, look = opts.look == null ? 0.16 : opts.look;
    var g = null, raf = 0, active = true, lastKey = '';
    /* ambient: while the page rests at the top, the arch photo breathes (slow drift + scale), so the first screen is never a still.
     * The same offset is applied to the window photo and faded out as the walk starts, so the hand-over stays seamless. */
    var amb = opts.ambient, av = { s: 1, dy: 0 }, ambRaf = 0, t0 = performance.now();
    function tick(now) {
      ambRaf = 0;
      if (!g || !active || still() || !amb) return;
      if (scrollY - g.top < 0.4 * walkLen * g.H) {
        var ph = (now - t0) / amb.period * 2 * Math.PI;
        av.s = amb.scale + amb.breath * Math.sin(ph * 0.5 + 1.2);
        av.dy = -amb.amp * Math.cos(ph) * g.arch.h;   /* fastest a quarter period in: moving while the visitor first looks */
        amb.img.style.transform = 'translateY(' + av.dy.toFixed(2) + 'px) scale(' + av.s.toFixed(4) + ')';
        lastKey = ''; frame();
      }
      ambRaf = requestAnimationFrame(tick);
    }
    var nat = { w: 1440, h: 960 };
    function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function box(el, sr, top) {
      var r = el.getBoundingClientRect();
      return { x: r.left - sr.left, y: r.top - top, w: r.width, h: r.height };
    }
    function measure() {
      var W = els.stage.clientWidth, H = innerHeight;
      if (!W || !H || !els.track.offsetParent) { g = null; return; }
      if (els.plate) els.plate.style.opacity = '';
      var sr = els.stage.getBoundingClientRect();
      var tr = els.track.getBoundingClientRect(), nr = els.sheet.getBoundingClientRect();
      if (els.img.naturalWidth) nat = { w: els.img.naturalWidth, h: els.img.naturalHeight };
      var a = nat.w / nat.h;
      var D = W / H > a ? { w: W, h: W / a } : { w: H * a, h: H };   /* layout size = cover of the viewport */
      els.img.style.width = D.w + 'px'; els.img.style.height = D.h + 'px';
      g = { W: W, H: H, a: a, D: D,
        arch: box(els.arch, sr, sr.top),
        plate: els.plate && els.plate.offsetWidth ? box(els.plate, sr, nr.top) : null,   /* y relative to the sheet top */
        top: tr.top + scrollY, sheetTop: nr.top + scrollY };
      lastKey = '';
      frame();
      if (amb && !ambRaf && !still()) ambRaf = requestAnimationFrame(tick);
    }
    function cover(b) {
      var w, h;
      if (b.w / b.h > g.a) { w = b.w; h = b.w / g.a; } else { h = b.h; w = b.h * g.a; }
      return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, k: w / g.D.w };
    }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function frame() {
      raf = 0;
      if (!g || !active || still()) return;
      var y = scrollY - g.top, H = g.H, W = g.W;
      var pA = ease(clamp(y / (walkLen * H)));
      var pH = clamp((y - walkLen * H) / (holdLen * H));
      var pB = clamp(1 - (g.sheetTop - scrollY) / H);
      var key = pA.toFixed(4) + pH.toFixed(3) + pB.toFixed(4);
      if (key === lastKey) return; lastKey = key;
      var A = g.arch, P = g.plate, q = P ? ease(pB) : 0;
      /* the sides close first (by 22% of the sheet's rise), so the photo is already a column over the plate before any
         notes copy beside it scrolls in; the bottom edge never sits lower than the plate's bottom (the sheet carries it) */
      var qx = P ? ease(clamp(pB / 0.22)) : 0;
      /* the open window: wider than the viewport, its dome above the top edge */
      var L = A.x + (-0.15 * W - A.x) * pA;
      var R = (A.x + A.w) + (1.15 * W - A.x - A.w) * pA;
      var T = A.y + ((-0.235 * W - 8) - A.y) * pA;
      var B = (A.y + A.h) + (H + 8 - A.y - A.h) * pA;
      /* photo box: the visible part of the window (so pA = 0 matches the arch exactly) */
      var bx = Math.max(L, 0), by = Math.max(T, 0), bw = Math.min(R, W) - bx, bh = Math.min(B, H) - by;
      if (q > 0) {   /* closing into the plate, which rides up with the sheet */
        var py = g.sheetTop - scrollY + P.y, pb = py + P.h;
        L = lerp(L, P.x, qx); R = lerp(R, P.x + P.w, qx); T = lerp(T, py, q); B = Math.min(lerp(B, pb, q), Math.max(pb, T + 1));
        var bl = lerp(bx, P.x, qx), br = lerp(bx + bw, P.x + P.w, qx), bt = lerp(by, py, q);
        var bb = Math.min(lerp(by + bh, pb, q), Math.max(pb, bt + 1));
        /* the photo box always covers the visible part of the clip (its dome and its sides), so no ground shows inside the door */
        bl = Math.min(bl, Math.max(L, 0)); br = Math.max(br, Math.min(R, W)); bt = Math.min(bt, Math.max(T, 0)); bb = Math.max(bb, Math.min(B, H));
        bx = bl; by = bt; bw = br - bl; bh = bb - bt;
      }
      var r = (R - L) / 2, Tr = Math.min(Math.max(T + r, T), B);
      els.window.style.clipPath = 'path("M' + L.toFixed(1) + ' ' + B.toFixed(1) + 'L' + L.toFixed(1) + ' ' + Tr.toFixed(1) +
        'A' + r.toFixed(1) + ' ' + r.toFixed(1) + ' 0 0 1 ' + R.toFixed(1) + ' ' + Tr.toFixed(1) + 'L' + R.toFixed(1) + ' ' + B.toFixed(1) + 'Z")';
      var c = cover({ x: bx, y: by, w: bw, h: bh });
      /* look up: scale about the top centre of the box during the hold; back to 1 as the window closes */
      var s = 1 + look * ease(pH) * (1 - q), ax = bx + bw / 2, ay = by;
      var k = c.k * s, tx = ax + (c.x - ax) * s, ty = ay + (c.y - ay) * s;
      if (amb) {   /* ambient offset about the box centre, faded out over the first part of the walk */
        var w = 1 - clamp(pA / 0.3), as = 1 + (av.s - 1) * w, bcx = bx + bw / 2, bcy = by + bh / 2;
        tx = bcx + (tx - bcx) * as; ty = bcy + (ty - bcy) * as + av.dy * w; k *= as;
      }
      els.img.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + k.toFixed(4) + ')';
      var open = y > 1, landed = !!P && pB >= 1;
      els.window.classList.toggle('is-open', open && !landed);
      els.arch.style.opacity = open ? '0' : '';
      if (P) els.plate.style.opacity = landed ? '' : '0';
      if (els.shade) els.shade.style.opacity = (1 - clamp(pB * 2.5)).toFixed(3);
      var f = clamp(pA / 0.32);
      (els.fade || []).forEach(function (n, i) {
        n.style.opacity = (1 - f).toFixed(3);
        n.style.transform = f ? 'translateY(' + (-36 * f * (1 + i * 0.25)).toFixed(1) + 'px)' : '';
        n.style.visibility = f >= 1 ? 'hidden' : '';
      });
      if (els.caption) els.caption.classList.toggle('is-on', pA > 0.75 && pB < 0.04);
      if (opts.onFrame) opts.onFrame({ pA: pA, pH: pH, pB: pB });
    }
    function onScroll() { if (!raf) raf = requestAnimationFrame(frame); }
    function reset() {
      els.window.style.clipPath = ''; els.img.style.transform = ''; els.arch.style.opacity = '';
      if (amb) amb.img.style.transform = '';
      els.window.classList.remove('is-open');
      (els.fade || []).forEach(function (n) { n.style.opacity = ''; n.style.transform = ''; n.style.visibility = ''; });
      if (els.plate) els.plate.style.opacity = '';
      if (els.shade) els.shade.style.opacity = '';
      if (els.caption) els.caption.classList.toggle('is-on', still());
    }
    var ro = new ResizeObserver(function () { if (still()) { reset(); return; } measure(); });
    ro.observe(document.documentElement); ro.observe(els.stage); ro.observe(els.sheet);
    addEventListener('scroll', onScroll, { passive: true });
    function onResize() { if (!still()) measure(); }
    function onMotionPref() { reset(); if (!still()) measure(); }
    addEventListener('resize', onResize);
    if (RM.addEventListener) RM.addEventListener('change', onMotionPref);
    if (els.img.complete === false) els.img.addEventListener('load', measure);
    return {
      refresh: function () { reset(); if (!still()) measure(); },
      pause: function () { active = false; reset(); },
      resume: function () { active = true; if (!still()) measure(); },
      destroy: function () { active = false; ro.disconnect(); removeEventListener('scroll', onScroll); removeEventListener('resize', onResize); if (RM.removeEventListener) RM.removeEventListener('change', onMotionPref); if (els.img.removeEventListener) els.img.removeEventListener('load', measure); if (raf) cancelAnimationFrame(raf); if (ambRaf) cancelAnimationFrame(ambRaf); reset(); }
    };
  }

  window.SectionTransitions = { transition: transition, archWalk: archWalk, flipFrom: flipFrom, rise: rise, still: still, inView: inView };
})();

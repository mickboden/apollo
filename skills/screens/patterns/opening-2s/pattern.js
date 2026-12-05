/* opening-2s · "step back" opening (plain script, no library)
 *
 *   StepBackOpening.init(frame, {
 *     focus:  [x, y],                    // the point the camera backs away from, in scan pixels
 *     layers: [                          // coarse → fine: <img>s inside .op-stage and the rect each covers, in scan px
 *       { img: wholeEl, rect: [x, y, w, h] },   // 1st = the whole picture (same image as img.op-final)
 *       { img: farEl,   rect: [...] },          // 0–2 middle layers: each one is a step's landing
 *       { img: midEl,   rect: [...] },
 *       { img: macroEl, rect: [...] }           // the close-up the opening starts on (must contain the focus)
 *     ],
 *     labels:  ['12 cm', '50 cm', '1.5 m', '4 m'],  // one per layer, fine → coarse: the readout shows it as each step lands
 *     readout: el,      // optional: the element whose text is the distance
 *     skip:    el,      // optional: a button; "Skip" while playing, "Replay" after (its space is always kept)
 *     over:    [els],   // optional: things that stay on top of the full-screen picture (title, readout, Skip);
 *                      //   each gets .op-over, and .op-clear once the shrinking frame has left it
 *     scope:   el,      // gets .op-is-opening while the opening is on screen (default: the frame's .op root, else <html>)
 *     key:     'brand-opening',   // sessionStorage key: plays once per session (?opening=always forces it)
 *     durationMs: 2600, holdMs: 300, gapMs: 50, heroWeight: 2.9, zoomEnd: 0.7, shrinkStart: 0.26, startScale: 0.75,
 *     onDone() {}
 *   })
 *
 * Beats: the picture's close-up fills the whole screen, edge to edge. The camera steps back in footsteps, one per
 * layer, still full-screen. The last step is the hero: the whole picture arrives full-screen and then settles into
 * the frame CSS laid out for it, while the page appears around it. Each footstep lands where its layer is near its own
 * pixel size, so every pause is sharp. The zoom is a fixed-point exponential about the focus, so the view always stays
 * inside the picture: no matte, no grey. The frame itself is scaled up to cover the screen and back (one transform
 * animation); every layer is a plain <img> at its natural pixel size moved by one more (transform + opacity). All of it
 * runs on the compositor. Starts on first visibility after decode and fonts (a page mounted hidden waits), finishes at
 * once if resized mid-play, final state under reduced motion, when already played this session, or when the page did
 * not load at the top. Any key, pointer press or wheel speeds the rest up.
 */
(function () {
  'use strict';

  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // cubic-bezier(x1, y1, x2, y2) as a function of x in 0..1
  function bezier(x1, y1, x2, y2) {
    const A = (p1, p2) => 1 - 3 * p2 + 3 * p1, B = (p1, p2) => 3 * p2 - 6 * p1, C = (p1) => 3 * p1;
    const at = (t, p1, p2) => ((A(p1, p2) * t + B(p1, p2)) * t + C(p1)) * t;
    return (x) => {
      if (x <= 0) return 0; if (x >= 1) return 1;
      let lo = 0, hi = 1, t = x;
      for (let i = 0; i < 40; i++) { const v = at(t, x1, x2); if (Math.abs(v - x) < 1e-6) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; }
      return at(t, y1, y2);
    };
  }
  const stepEase = bezier(0.55, 0, 0.25, 1);    // a footstep: lean, move, plant
  const zoomEase = bezier(0.5, 0, 0.2, 1);      // the hero step's last pull-back
  const settleEase = bezier(0.65, 0, 0.12, 1);  // the frame settling into its place: a long, soft landing
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const IGNORE = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn']);

  function init(frame, o) {
    const opt = Object.assign({ durationMs: 2600, holdMs: 300, gapMs: 50, heroWeight: 2.9, zoomEnd: 0.7, shrinkStart: 0.26, startScale: 0.75, labels: [], key: 'step-back-opening', steps: 90, feather: 0.06, over: [] }, o || {});
    if (!opt.scope) opt.scope = frame.closest('.op') || document.documentElement;
    const fin = frame.querySelector('.op-final');
    const layers = opt.layers, L = layers.length;
    const over = Array.from(opt.over || []).filter(Boolean);
    let phase = 'idle', anims = [], raf = 0, size = '', ready = false, visible = false, plan = null;

    const force = /[?&]opening=always\b/.test(location.search);
    const seen = () => { try { return sessionStorage.getItem(opt.key) === '1'; } catch (e) { return false; } };
    const mark = () => { try { sessionStorage.setItem(opt.key, '1'); } catch (e) {} };
    const setState = (s) => { frame.classList.remove('is-waiting', 'is-playing', 'is-done'); frame.classList.add(s); };
    over.forEach((el) => el.classList.add('op-over'));
    const setOpening = (on) => { opt.scope.classList.toggle('op-is-opening', on); if (!on) over.forEach((el) => el.classList.remove('op-clear')); };
    const showSkip = (on) => { if (opt.skip) { opt.skip.hidden = false; opt.skip.style.visibility = on ? '' : 'hidden'; } };

    // ---- readout: the text swaps as a step plants; a short rise, never two values at once ----
    function setLabel(text, animate) {
      const el = opt.readout; if (!el || text == null || el.textContent === text) return;
      el.textContent = text;
      if (animate && !reduce() && el.animate) el.animate([{ opacity: 0.25, transform: 'translateY(0.18em)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'cubic-bezier(.22,1,.36,1)' });
    }

    // ---- geometry: the frame's laid-out box, the screen it starts out covering, the stops ----
    function measure() {
      const fr = frame.getBoundingClientRect();
      if (fr.width < 2 || fr.height < 2) return null;
      const ir = fin.getBoundingClientRect();
      if (ir.width < 2) return null;
      // measured without the start transform (getBoundingClientRect includes it)
      const prev = frame.style.transform; frame.style.transform = 'none';
      const box = frame.getBoundingClientRect(), img = fin.getBoundingClientRect();
      frame.style.transform = prev;
      const vw = document.documentElement.clientWidth, vh = window.innerHeight;
      const W = box.width, H = box.height;
      // the frame scaled up (from its top-left corner) so it covers the screen, centred on it
      const S0 = Math.max(vw / W, vh / H, 1);
      const r0 = { x: (vw - W * S0) / 2, y: (vh - H * S0) / 2, s: S0 };
      const r1 = { x: box.left, y: box.top, s: 1 };
      const [px, py, pw] = layers[0].rect;
      const k1 = img.width / pw;                                   // css px per scan px at the end (frame-local)
      const fx = img.left - box.left + (opt.focus[0] - px) * k1;   // where the focus sits in the frame (it never moves there)
      const fy = img.top - box.top + (opt.focus[1] - py) * k1;
      const X = opt.focus[0], Y = opt.focus[1];
      // what of the frame the screen shows at the start, in frame-local px
      const win = [Math.max(0, (0 - r0.x) / S0), Math.max(0, (0 - r0.y) / S0), Math.min(W, (vw - r0.x) / S0), Math.min(H, (vh - r0.y) / S0)];
      // the smallest frame-local zoom at which that window sees only a layer's inner part (inside its feathered edge)
      const fit = (r) => {
        const f = opt.feather, ix = r[0] + r[2] * f, iy = r[1] + r[3] * f * 1.4, iw = r[2] * (1 - 2 * f), ih = r[3] * (1 - 2 * f * 1.4);
        return Math.max((fx - win[0]) / (X - ix), (win[2] - fx) / (ix + iw - X), (fy - win[1]) / (Y - iy), (win[3] - fy) / (iy + ih - Y));
      };
      const dens = (l) => l.img.naturalWidth / l.rect[2];         // image px per scan px
      // stops, fine → coarse (frame-local zoom): close-up (never under startScale of its pixels on screen), each middle layer, the whole
      const ks = [];
      ks.push(Math.max(fit(layers[L - 1].rect), (opt.startScale * dens(layers[L - 1])) / S0, k1 * 1.5));
      for (let i = L - 2; i >= 1; i--) ks.push(Math.min(ks[ks.length - 1] / 1.4, Math.max(fit(layers[i].rect), k1 * 1.2)));
      ks.push(k1);
      const span = Math.log(ks[0] / k1);
      const es = ks.map((k) => Math.log(ks[0] / k) / span);       // each stop as log-progress 0..1
      return { fx, fy, k0: ks[0], k1, es, W, H, r0, r1, vw, vh, box };
    }
    // the time plan: hold, then one step per stop; the last (hero) step is heroWeight times as long
    function timing(g) {
      const n = g.es.length - 1, w = [];
      for (let i = 0; i < n; i++) w.push(i === n - 1 ? opt.heroWeight : 1);
      const sum = w.reduce((a, b) => a + b, 0), avail = opt.durationMs - opt.holdMs - opt.gapMs * (n - 1);
      const steps = []; let t = opt.holdMs;
      for (let i = 0; i < n; i++) { const d = (avail * w[i]) / sum; steps.push({ a: t, b: t + d, e0: g.es[i], e1: g.es[i + 1], hero: i === n - 1 }); t += d + opt.gapMs; }
      return steps;
    }
    // log-progress of the zoom (e) and progress of the frame settling (q) at time t (ms)
    function at(steps, t) {
      let e = 0, q = 0;
      for (const s of steps) {
        if (t >= s.b) { e = s.e1; if (s.hero) q = 1; continue; }
        if (t > s.a) {
          const u = (t - s.a) / (s.b - s.a);
          if (s.hero) {
            e = s.e0 + (s.e1 - s.e0) * zoomEase(clamp01(u / opt.zoomEnd));
            q = settleEase(clamp01((u - opt.shrinkStart) / (1 - opt.shrinkStart)));
          } else e = s.e0 + (s.e1 - s.e0) * stepEase(u);
        }
        break;
      }
      return { e, q };
    }
    // the frame's own transform: from covering the screen (q = 0) to its place (q = 1)
    function frameRect(g, q) {
      const x = lerp(g.r0.x, g.r1.x, q), y = lerp(g.r0.y, g.r1.y, q), s = Math.exp(lerp(Math.log(g.r0.s), 0, q));
      return { x, y, s, w: g.W * s, h: g.H * s };
    }
    const frameTransform = (g, q) => { const r = frameRect(g, q); return `translate(${(r.x - g.r1.x).toFixed(2)}px, ${(r.y - g.r1.y).toFixed(2)}px) scale(${r.s.toFixed(5)})`; };
    // transform, opacity and whether it is drawn, for every layer at log-progress e (frame-local)
    function poseAt(g, e) {
      const k = g.k0 * Math.pow(g.k1 / g.k0, e), X = opt.focus[0], Y = opt.focus[1];
      return layers.map((l, i) => {
        const [rx, ry, rw] = l.rect, s = (rw * k) / l.img.naturalWidth;
        let a = 1;
        if (i > 0) {
          // a finer layer hands over to the next coarser one during the step that leaves its stop
          const si = L - 1 - i, e0 = g.es[si], e1 = g.es[si + 1];
          a = 1 - smooth((e - (e0 + 0.35 * (e1 - e0))) / (0.55 * (e1 - e0)));
        }
        // a coarser layer stays hidden while the finer one above it still fills the view (less to paint)
        const hidden = i < L - 1 && e < g.es[L - 2 - i] - 1e-4;
        const tx = g.fx + (rx - X) * k, ty = g.fy + (ry - Y) * k;
        return { transform: `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${s.toFixed(5)})`, opacity: +a.toFixed(3), display: hidden || a === 0 ? 'none' : 'block' };
      });
    }
    function pose(g, e) {
      poseAt(g, e).forEach((p, i) => { const st = layers[i].img.style; st.transform = p.transform; st.opacity = p.opacity; st.display = p.display; });
      frame.style.transform = frameTransform(g, 0);
      frame.classList.add('is-posed'); setOpening(true);
    }
    // when the settling frame stops covering each element that sits on top of it (about two thirds of it uncovered)
    function clearTimes(g, steps) {
      const rects = over.map((el) => el.getBoundingClientRect());
      const hero = steps[steps.length - 1], out = rects.map(() => Infinity);
      for (let j = 0; j <= 60; j++) {
        const t = lerp(hero.a, hero.b, j / 60), f = frameRect(g, at(steps, t).q);
        rects.forEach((r, i) => {
          if (out[i] !== Infinity || r.width * r.height === 0) return;
          const ix = Math.max(0, Math.min(r.right, f.x + f.w) - Math.max(r.left, f.x)), iy = Math.max(0, Math.min(r.bottom, f.y + f.h) - Math.max(r.top, f.y));
          if (ix * iy < 0.35 * r.width * r.height) out[i] = t;
        });
      }
      return out;
    }

    // ---- timeline ----
    function clear() { anims.forEach((a) => a.cancel()); anims = []; cancelAnimationFrame(raf); }
    function play() {
      const g = measure(); if (!g) return;
      clear();
      const steps = timing(g); plan = { g, steps, clear: clearTimes(g, steps) };
      phase = 'playing'; setState('is-playing');
      pose(g, 0); setLabel(opt.labels[0], false);
      if (opt.skip) { showSkip(true); opt.skip.textContent = 'Skip'; }
      addEventListener('pointerdown', onAny, true); addEventListener('keydown', onKey, true); addEventListener('wheel', onAny, { capture: true, passive: true });
      // sampled keyframes: the steps are baked in, so each animation itself runs linearly
      // (transform + opacity run on the compositor; whether a layer is drawn at all is a second, discrete animation)
      const n = opt.steps, frames = layers.map(() => []), shown = layers.map(() => []), box = [];
      for (let j = 0; j <= n; j++) {
        const t = j / n, p = at(steps, t * opt.durationMs), ps = poseAt(g, p.e);
        ps.forEach((s, i) => { frames[i].push({ offset: t, transform: s.transform, opacity: s.opacity }); shown[i].push({ offset: t, display: s.display }); });
        box.push({ offset: t, transform: frameTransform(g, p.q) });
      }
      const tm = { duration: opt.durationMs, easing: 'linear', fill: 'forwards' };
      anims = layers.map((l, i) => l.img.animate(frames[i], tm));
      anims.push(frame.animate(box, tm));
      layers.forEach((l, i) => anims.push(l.img.animate(shown[i], tm)));
      watch();
      anims[0].finished.then(() => { if (phase === 'playing') finish(); }).catch(() => {});
    }
    // labels and the on-top elements follow the animation's own clock (checked once a frame), so a speed-up moves them too
    function watch() {
      const a0 = anims[0], hero = plan.steps.length - 1;
      const at = plan.steps.map((s, i) => s.a + 0.6 * (s.b - s.a) * (i === hero ? opt.zoomEnd : 1));
      const tick = () => {
        if (phase !== 'playing' || anims[0] !== a0) return;
        const now = a0.currentTime || 0;
        let i = 0; while (i < at.length && now >= at[i]) i++;
        setLabel(opt.labels[i], true);
        over.forEach((el, j) => { if (now >= plan.clear[j]) el.classList.add('op-clear'); });
        if (opt.skip && now >= plan.steps[hero].a) showSkip(false);      // nothing left worth skipping
        raf = requestAnimationFrame(tick);
      };
      tick();
    }
    function skip() {
      if (phase !== 'playing' || !anims.length) return;
      // speed up what is left instead of jumping: the rest takes ~420 ms
      const left = Math.max(0, opt.durationMs - (anims[0].currentTime || 0));
      const rate = Math.max(anims[0].playbackRate, left / 420);
      anims.forEach((a) => a.updatePlaybackRate(rate));
    }
    function finish() {
      clear();
      phase = 'done'; setState('is-done');
      frame.style.transform = '';
      setOpening(false);
      removeEventListener('pointerdown', onAny, true); removeEventListener('keydown', onKey, true); removeEventListener('wheel', onAny, { capture: true });
      setLabel(opt.labels[opt.labels.length - 1], false);
      if (opt.skip) { showSkip(!reduce()); opt.skip.textContent = 'Replay'; }
      mark();
      if (opt.onDone) opt.onDone();
    }
    function replay() {
      if (phase === 'playing' || reduce() || !ready) return;
      // replays from where the page is: back to the top first, so the frame starts from the screen it covers
      if (frame.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: 'instant' });
      play();
    }
    function onAny(ev) { if (opt.skip && ev.target && opt.skip.contains(ev.target)) return; skip(); }
    function onKey(ev) {
      if (IGNORE.has(ev.key) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (opt.skip && ev.target === opt.skip && (ev.key === 'Enter' || ev.key === ' ')) return;   // the button's own click
      skip();
    }
    if (opt.skip) opt.skip.addEventListener('click', () => { if (phase === 'playing') skip(); else replay(); });

    // ---- start: once visible, decoded and the fonts are in ----
    const decode = (img) => (img.complete && img.naturalWidth ? (img.decode ? img.decode().catch(() => {}) : Promise.resolve()) :
      new Promise((res) => { img.addEventListener('load', () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(res), { once: true }); img.addEventListener('error', res, { once: true }); }));
    // before the clock starts the frame already covers the screen (in its under-colour until the close-up decodes)
    function cover() { const g = measure(); if (!g) return false; frame.style.transform = frameTransform(g, 0); setOpening(true); return true; }
    function poster() { const g = measure(); if (!g) return; pose(g, 0); setLabel(opt.labels[0], false); }
    function maybeStart() {
      if (phase !== 'waiting' || !ready || !visible) return;
      // two frames on the poster first, so the close-up is on screen before it moves
      requestAnimationFrame(() => requestAnimationFrame(() => { if (phase === 'waiting') play(); }));
    }
    const fonts = () => (document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 700))]) : Promise.resolve());
    const allDecoded = () => Promise.all(layers.map((l) => decode(l.img)).concat(decode(fin)));
    // the opening belongs to arriving at the top of the page: loaded scrolled away from the frame, it does not play
    const away = () => { const r = frame.getBoundingClientRect(), vh = window.innerHeight; if (vh < 200 || r.width < 100) return false; return (r.top > vh * 0.6 || r.bottom < vh * 0.4); };

    // if the pictures are not in 1.6 s after the frame first has a size on screen, show the finished picture instead
    // (counted from first size, not from load: a page mounted hidden may sit at 0×0 for a long time)
    let giveUp = 0, io = null;
    function armGiveUp() { if (giveUp || frame.clientWidth < 2) return; giveUp = setTimeout(() => { if (phase === 'waiting' && !ready) finish(); }, 1600); }

    const skipNow = !force && (seen() || reduce() || away());
    if (skipNow) {
      finish();
      if (!reduce()) allDecoded().then(() => { ready = layers.every((l) => l.img.naturalWidth); });
    } else {
      phase = 'waiting'; setState('is-waiting');
      showSkip(false);
      setLabel(opt.labels[0], false);
      cover();
      // the close-up is posed as soon as it alone has decoded; the clock waits for every layer and the fonts
      decode(layers[L - 1].img).then(() => { if (phase === 'waiting' && layers[L - 1].img.naturalWidth) poster(); });
      Promise.all([allDecoded(), fonts()]).then(() => {
        if (phase !== 'waiting') return;
        if (layers.some((l) => !l.img.naturalWidth)) { finish(); return; }
        ready = true; poster(); maybeStart();
      });
      armGiveUp();
      if ('IntersectionObserver' in window) {
        io = new IntersectionObserver((ents) => {
          for (const en of ents) if (en.isIntersecting && en.boundingClientRect.width > 1) { visible = true; io.disconnect(); maybeStart(); }
        }, { threshold: 0.2 });
        io.observe(frame);
      } else { visible = true; }
    }

    let ro = null;
    const onResize = () => { if (phase === 'playing') finish(); else if (phase === 'waiting' && frame.classList.contains('is-posed')) poster(); };
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(() => {
        const s = frame.clientWidth + 'x' + frame.clientHeight;
        if (s === size) return; const first = !size; size = s;
        if (first && frame.classList.contains('is-posed')) return;
        if (phase === 'playing') finish();          // a resize mid-play lands on the final state
        else if (phase === 'waiting') { armGiveUp(); if (layers[L - 1].img.naturalWidth) poster(); else cover(); }
      }).observe(frame);
      // the window can change size without the frame changing (e.g. a phone's toolbar): re-cover the screen
      addEventListener('resize', onResize);
    }
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const onReduce = () => { if (reduce() && phase === 'playing') finish(); };
    if (mq.addEventListener) mq.addEventListener('change', onReduce);

    // destroy(): lands on the final picture and removes every listener and observer (for pages that unmount it)
    function destroy() {
      if (phase !== 'done') finish();
      clearTimeout(giveUp); if (io) io.disconnect(); if (ro) ro.disconnect();
      removeEventListener('resize', onResize);
      if (mq.removeEventListener) mq.removeEventListener('change', onReduce);
    }
    return { replay, skip, finish, destroy, get phase() { return phase; } };
  }

  window.StepBackOpening = { init };
})();

/* product-shelf · objects on a shelf you can drag, rock and pick up.
 *
 *   ProductShelf.init(rootEl, options)   // auto-runs on every .psh element unless it has data-psh-manual
 *
 * Markup (see demo.html): .psh > .psh-stage > .psh-dolly > (.psh-wallpaper, .psh-camera > .psh-world > (.psh-plank, .psh-track > li.psh-item))
 *   li.psh-item style="--h:<height in cm>; --ar:<image width/height>; --shadow:url(assets/<x>-shadow.webp)"
 *     .psh-back (.psh-spot, .psh-wall) · .psh-floor (.psh-pool, .psh-contact) · .psh-drop > .psh-sway > button.psh-obj > img · .psh-tag · .psh-card (detail copy)
 *   .psh-stage > .psh-detail (scrim, info, fly, held, close, step) · .psh-bar (index, meter, pan, count)
 *
 * Options (all optional):
 *   friction   inertia decay time constant in s (0.34). Lower stops sooner.
 *   sway       how far objects rock when the shelf starts/stops (1). 0 turns it off.
 *   parallax   camera turn with the pointer in degrees [y, x] ([5, 2.4]).
 *   drift      slow idle camera drift in degrees [y, x] while no pointer is over the shelf ([6, 1.6]); [0, 0] turns it off.
 *              It only runs while the shelf is on screen and the tab is visible.
 *   opening    set the objects down one by one when first shown (true).
 *   onOpen(i, item) / onClose(i, item) / onWatch(i, on)
 * Motion is transform/opacity only; one rAF loop runs only while something moves.
 */
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const FINE = matchMedia('(hover: hover) and (pointer: fine)');

  function init(root, opt = {}) {
    if (!root || root.__psh) return root && root.__psh;
    const o = Object.assign({ friction: 0.34, sway: 1, parallax: [5, 2.4], drift: [6, 1.6], opening: true }, opt);
    const $ = (s, el = root) => el.querySelector(s);
    const stage = $('.psh-stage'), dolly = $('.psh-dolly'), world = $('.psh-world'), track = $('.psh-track');
    const items = [...root.querySelectorAll('.psh-item')];
    const detail = $('.psh-detail'), info = $('.psh-info'), fly = $('.psh-fly'), flyImg = $('.psh-fly img'), turn = $('.psh-turn'), held = $('.psh-held');
    const wallpaper = $('.psh-wallpaper'), camera = $('.psh-camera'), under = $('.psh-plank-under');
    const glow = $('.psh-glow'), loupe = $('.psh-loupe'), hint = $('.psh-hint'), scrim = $('.psh-scrim');
    const meter = $('.psh-meter'), count = $('.psh-count');
    const btnPrev = $('.psh-pan [data-dir="-1"]'), btnNext = $('.psh-pan [data-dir="1"]');
    const stepPrev = $('.psh-step [data-step="-1"]'), stepNext = $('.psh-step [data-step="1"]'), stepN = $('.psh-step-n');
    const indexBtns = [...root.querySelectorAll('.psh-index button')];
    const bar = root.querySelector('.psh-bar');
    const reduced = () => RM.matches;

    // ---- state ----
    const S = {
      x: 0, v: 0, min: 0, max: 0, stageW: 0, stageH: 0, trackW: 0,
      dragging: false, pid: null, sx: 0, sx0: 0, samples: [], moved: false,
      tween: null, open: -1, busy: false, queued: -1, started: false, running: false,
      cam: { y: 0, x: 0, ty: 0, tx: 0, k: 4.5 }, lastT: 0, prevV: 0, pointerIn: false, visible: false, t0: 0,
      slots: [], // {left, w, h} in track px
      sway: items.map(() => ({ a: 0, w: 0 })),
    };
    const parts = items.map((li) => ({
      li, back: $('.psh-back', li), floor: $('.psh-floor', li), drop: $('.psh-drop', li), sway: $('.psh-sway', li), obj: $('.psh-obj', li), img: $('.psh-obj img', li), card: $('.psh-card', li),
    }));

    // ---- light: each object's wall shadow and lamp shading are copies of its own photo
    // (blacked out by a static filter, faded by a gradient mask), so they always match its outline ----
    function bake(p) {
      if (p.baked) return; p.baked = true;
      const copy = (cls) => { const c = p.img.cloneNode(false); c.removeAttribute('loading'); c.alt = ''; c.className = cls; c.setAttribute('aria-hidden', 'true'); return c; };
      const wall = p.back && $('.psh-wall', p.back); if (wall) wall.appendChild(copy('psh-silhouette'));
      p.obj.appendChild(copy('psh-shade'));
    }

    // ---- measure (only on resize, never in frames) ----
    const sizeKey = () => `${stage.offsetWidth}x${stage.offsetHeight}x${track.offsetWidth}x${track.offsetHeight}`;
    function measure() {
      const r = stage.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      S.stageW = r.width; S.stageH = r.height;
      S.trackW = track.offsetWidth;
      S.slots = parts.map((p) => ({ left: p.li.offsetLeft, top: p.li.offsetTop, w: p.li.offsetWidth, h: p.li.offsetHeight }));
      S.sz = sizeKey(); // all reads first, then writes: no forced layout inside the loop below
      S.max = 0; S.min = Math.min(0, S.stageW - S.trackW);
      if (S.trackW < S.stageW) { S.min = S.max = (S.stageW - S.trackW) / 2; }
      S.x = clamp(S.x, S.min, S.max);
      placeWall();
      applyTrack(); updateMeter();
      return true;
    }

    // ---- one eye, flat planes. Nothing shares a 3D space (shared 3D planes get cut up by the compositor):
    // each plane is placed flat in 2D, projected from the same eye at distance P. A plane at depth d draws
    // at scale s = P/(P+d) about the eye, so it moves s px for every px of drag. Turning the camera is the
    // eye moving sideways/up by P·sin(angle): a plane at depth d then shifts d·s·sin(angle) — the parallax.
    //   wall (lamps, wall shadows, the plank's shadow): one opaque layer at d = depth, pre-projected once
    //   objects (the track): d = depth/2, standing on the middle of the plank top
    //   plank: d = 0 (front edge); its top face is laid back under its own perspective, origin on the eye ----
    const W = { P: 1000, ox: 0, oy: 0, d: 0, s: 1, sm: 1, x0: 0, tx: 0, ty: 0, pl: 0, pt: 0 };
    const plank = $('.psh-plank', root), plankTop = $('.psh-plank-top', root);
    function placeWall() {
      const cs = getComputedStyle(camera);
      const P = W.P = parseFloat(cs.getPropertyValue('--persp')) || 1000;
      const eye = cs.getPropertyValue('--eye').trim();
      W.ox = S.stageW / 2; W.oy = eye.endsWith('%') ? parseFloat(eye) / 100 * camera.offsetHeight : parseFloat(eye) || 0;
      const p0 = parts[0];
      const cm = p0 ? S.slots[0].h / (parseFloat(p0.li.style.getPropertyValue('--h')) || 1) : 16;
      W.d = cm * 6.5; // --p-depth (keep in step with the CSS)
      const s = W.s = P / (P + W.d), sm = W.sm = P / (P + W.d / 2), ox = W.ox, oy = W.oy;
      const tTop = W.ty = track.offsetTop, tLeft = W.tx = track.offsetLeft, tH = track.offsetHeight;
      W.pl = tLeft + parseFloat(getComputedStyle(track).paddingLeft) * .35; W.pt = tTop + tH;
      const plankW = S.trackW - (W.pl - tLeft) * 2;
      if (plank) { plank.style.left = `${W.pl.toFixed(1)}px`; plank.style.top = `${W.pt.toFixed(1)}px`; plank.style.width = `${plankW.toFixed(1)}px`; }
      // the tickets hang on the front edge: in the objects' (scaled) frame that is (front - feet)/sm below the feet
      track.style.setProperty('--tag-dy', `${((W.pt - (oy + (W.pt - oy) * sm)) / sm).toFixed(1)}px`);
      track.style.transformOrigin = `${(-tLeft).toFixed(1)}px ${(-tTop).toFixed(1)}px`;
      const X = (x) => ox + (x - ox) * s, Y = (y) => oy + (y - oy) * s;
      if (!wallpaper) return;
      W.x0 = S.stageW + 40; // room either side for the rubber band
      wallpaper.style.setProperty('--p-cm', `${(cm * s).toFixed(3)}px`);
      wallpaper.style.width = `${Math.ceil(S.trackW * s + W.x0 * 2)}px`;
      wallpaper.style.left = `${-W.x0}px`;
      parts.forEach((p, i) => {
        const sl = S.slots[i];
        for (const el of [p.back, p.floor]) if (el && !el.style.getPropertyValue('--h')) { el.style.setProperty('--h', p.li.style.getPropertyValue('--h')); el.style.setProperty('--ar', p.li.style.getPropertyValue('--ar')); }
        if (p.back) {
          if (p.back.parentNode !== wallpaper) wallpaper.appendChild(p.back);
          p.back.style.setProperty('--lx', `${(W.x0 + X(tLeft + sl.left)).toFixed(1)}px`); p.back.style.setProperty('--ly', `${Y(tTop + sl.top).toFixed(1)}px`);
        }
        if (p.floor && plankTop) {
          if (p.floor.parentNode !== plankTop) plankTop.insertBefore(p.floor, plankTop.firstChild);
          p.floor.style.setProperty('--lx', `${(tLeft + sl.left - W.pl).toFixed(1)}px`);
        }
      });
      if (under && plank) {
        if (under.parentNode !== wallpaper) wallpaper.appendChild(under);
        under.style.left = `${(W.x0 + X(W.pl)).toFixed(1)}px`; under.style.width = `${(plankW * s).toFixed(1)}px`; under.style.top = `${Y(W.pt).toFixed(1)}px`;
      }
    }
    function applyView() {
      const r = Math.PI / 180, ex = -W.P * Math.sin(S.cam.y * r), ey = W.P * Math.sin(S.cam.x * r); // the eye's offset
      const ox = W.ox + ex, oy = W.oy + ey;
      // a plane at scale k, dragged by x: screen = o' + (p + x - o')·k  →  translate((o'·(1-k) + x·k) - o·(1-k)) on a plane pre-placed about o
      if (wallpaper) wallpaper.style.transform = `translate3d(${Math.round(ex * (1 - W.s) + S.x * W.s)}px,${Math.round(ey * (1 - W.s))}px,0)`;
      const sm = W.sm;
      track.style.transform = `translate3d(${(ox * (1 - sm) + S.x * sm).toFixed(2)}px,${(oy * (1 - sm)).toFixed(2)}px,0) scale(${sm.toFixed(5)})`;
      if (plank) {
        plank.style.transform = `translate3d(${S.x.toFixed(2)}px,0,0)`;
        plank.style.perspectiveOrigin = `${(ox - W.pl - S.x).toFixed(1)}px ${(oy - W.pt).toFixed(1)}px`;
      }
    }

    // ---- frame ----
    function applyTrack() { applyView(); }
    function applyCam() { applyView(); }
    function updateMeter() {
      if (!S.trackW) return;
      const vis = clamp(S.stageW / S.trackW, 0, 1), t = S.max === S.min ? 0 : (S.max - S.x) / (S.max - S.min);
      if (meter) meter.style.transform = `translate3d(${(t * (1 - vis) * 100).toFixed(2)}%,0,0) scaleX(${vis.toFixed(4)})`;
      const first = firstVisible(), last = lastVisible();
      const txt = last > first ? `Lots ${first + 1}–${last + 1} of ${items.length}` : `Lot ${first + 1} of ${items.length}`;
      if (count && txt !== S.countTxt) { S.countTxt = txt; count.textContent = txt; } // only touch the DOM when it changes
      const atStart = S.x >= S.max - 1, atEnd = S.x <= S.min + 1;
      if (btnPrev && btnPrev.disabled !== atStart) btnPrev.disabled = atStart;
      if (btnNext && btnNext.disabled !== atEnd) btnNext.disabled = atEnd;
    }
    function firstVisible() { for (let i = 0; i < S.slots.length; i++) if (S.slots[i].left + S.slots[i].w * .6 + S.x > 0) return i; return 0; }
    function lastVisible() { for (let i = S.slots.length - 1; i >= 0; i--) if (S.slots[i].left + S.slots[i].w * .4 + S.x < S.stageW) return i; return S.slots.length - 1; }

    // listeners outside the root are kept, so destroy() can take them off again
    const globals = [];
    const glob = (t, type, fn, opt) => { t.addEventListener(type, fn, opt); globals.push([t, type, fn, opt]); };
    function kick() { if (!S.running && S.started && !S.dead) { S.running = true; S.lastT = performance.now(); requestAnimationFrame(frame); } }
    function frame(t) {
      if (S.dead) { S.running = false; return; }
      const dt = Math.min(0.05, Math.max(0.001, (t - S.lastT) / 1000)); S.lastT = t;
      let active = false;
      const x0 = S.x;
      if (S.tween) {
        const k = clamp((t - S.tween.t0) / S.tween.d, 0, 1), e = 1 - Math.pow(1 - k, 3);
        S.x = S.tween.from + (S.tween.to - S.tween.from) * e; active = k < 1; if (k >= 1) S.tween = null;
      } else if (!S.dragging) {
        if (S.x > S.max || S.x < S.min) { // spring back from the rubber band
          const edge = S.x > S.max ? S.max : S.min;
          S.v = S.v * Math.exp(-dt * 18) + (edge - S.x) * 120 * dt;
          S.x += S.v * dt; if (Math.abs(edge - S.x) < 0.3 && Math.abs(S.v) < 8) { S.x = edge; S.v = 0; }
          active = true;
        } else if (Math.abs(S.v) > 4) {
          S.v *= Math.exp(-dt / o.friction); S.x += S.v * dt; active = true;
          if (S.x > S.max + 60 || S.x < S.min - 60) S.v *= 0.5;
        } else S.v = 0;
      }
      if (S.x !== x0) { applyTrack(); updateMeter(); }
      // rock: objects lean against the shelf's acceleration and settle on their base
      const vel = (S.x - x0) / dt, acc = (vel - S.prevV) / dt; S.prevV = vel;
      if (o.sway && !reduced()) {
        for (let i = 0; i < parts.length; i++) {
          const s = S.sway[i], sl = S.slots[i]; if (!sl) continue;
          const tall = clamp(sl.h / Math.max(1, sl.w), 0.5, 2.2);
          const force = clamp(-acc * 0.00016 * tall * o.sway, -60, 60);
          s.w += (force - 70 * s.a - 9 * s.w) * dt; s.a += s.w * dt;
          s.a = clamp(s.a, -3.2, 3.2);
          if (Math.abs(s.a) > 0.005 || Math.abs(s.w) > 0.02) {
            active = true;
            const half = sl.w / 2 * (s.a >= 0 ? 1 : -1);
            parts[i].sway.style.transform = `translateX(${half.toFixed(1)}px) rotate(${s.a.toFixed(3)}deg) translateX(${(-half).toFixed(1)}px)`;
          } else if (s.a !== 0) { s.a = 0; s.w = 0; parts[i].sway.style.transform = ''; }
        }
      }
      // camera follows the pointer, eased; with no pointer it drifts slowly, like someone standing in the room
      const c = S.cam;
      const drifting = drifts();
      if (drifting) { const s = (t - S.t0) / 1000; c.ty = Math.sin(s * 0.78 + 1.3) * o.drift[0]; c.tx = Math.sin(s * 0.5 + 1.1) * o.drift[1]; }
      const dy = c.ty - c.y, dx = c.tx - c.x;
      if (Math.abs(dy) > 0.002 || Math.abs(dx) > 0.002) { const k = 1 - Math.exp(-dt * c.k); c.y += dy * k; c.x += dx * k; applyCam(); active = true; }
      if (active || S.dragging || drifting) requestAnimationFrame(frame); else S.running = false;
    }
    function drifts() { return S.visible && !S.pointerIn && S.open < 0 && !reduced() && document.visibilityState !== 'hidden' && (o.drift[0] || o.drift[1]); }
    function rock(i, amount) { if (reduced() || !o.sway) return; S.sway[i].w += amount; kick(); }

    function panTo(x, d = 520) {
      x = clamp(x, S.min, S.max);
      if (reduced() || d === 0) { S.tween = null; S.v = 0; S.x = x; applyTrack(); updateMeter(); return; }
      S.v = 0; S.tween = { from: S.x, to: x, t0: performance.now(), d }; kick();
    }
    const centreX = (i) => S.stageW / 2 - (S.slots[i].left + S.slots[i].w / 2);
    function ensureVisible(i, d) {
      const sl = S.slots[i]; if (!sl) return;
      const l = sl.left + S.x, r = l + sl.w, m = Math.min(80, S.stageW * .08);
      if (l < m || r > S.stageW - m) panTo(centreX(i), d);
    }

    // ---- drag with inertia ----
    const COARSE = matchMedia('(pointer: coarse)');
    stage.addEventListener('pointerdown', (e) => { S.lastPointer = e.pointerType; }, true);
    stage.addEventListener('pointerdown', (e) => {
      if (S.open >= 0 || e.button > 0) return;
      S.dragging = true; S.moved = false; S.pid = e.pointerId; S.sx = e.clientX; S.sx0 = S.x; S.tween = null; S.v = 0;
      S.samples = [[performance.now(), S.x]];
      kick();
    });
    glob(window, 'pointermove', (e) => {
      if (!S.dragging || e.pointerId !== S.pid) return;
      const d = e.clientX - S.sx;
      if (!S.moved && Math.abs(d) > 6) { S.moved = true; stage.classList.add('is-dragging'); try { stage.setPointerCapture(e.pointerId); } catch (_) {} clearHover(); }
      if (!S.moved) return;
      let x = S.sx0 + d;
      if (x > S.max) x = S.max + (x - S.max) * 0.35; else if (x < S.min) x = S.min + (x - S.min) * 0.35;
      S.x = x; applyTrack(); updateMeter();
      const now = performance.now(); S.samples.push([now, x]); while (S.samples.length > 2 && now - S.samples[0][0] > 100) S.samples.shift();
    });
    const end = (e) => {
      if (!S.dragging || (e && e.pointerId !== S.pid)) return;
      S.dragging = false; stage.classList.remove('is-dragging');
      if (S.moved && S.samples.length > 1) {
        const a = S.samples[0], b = S.samples[S.samples.length - 1], dt = (b[0] - a[0]) / 1000;
        S.v = dt > 0 ? clamp((b[1] - a[1]) / dt, -4200, 4200) : 0;
        if (reduced()) S.v = 0;
      }
      kick();
    };
    glob(window, 'pointerup', end); glob(window, 'pointercancel', end);
    stage.addEventListener('click', (e) => { if (S.moved) { e.stopPropagation(); e.preventDefault(); S.moved = false; } }, true);

    stage.addEventListener('wheel', (e) => {
      if (S.open >= 0) return;
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
      if (!dx) return;
      e.preventDefault(); S.tween = null; S.v = 0;
      S.x = clamp(S.x - dx, S.min - 40, S.max + 40); applyTrack(); updateMeter(); kick();
    }, { passive: false });

    stage.addEventListener('keydown', (e) => {
      if (S.open >= 0) {
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); page(e.key === 'ArrowRight' ? 1 : -1); }
    });
    function page(dir) { panTo(S.x - dir * S.stageW * 0.62, 640); }
    btnPrev && btnPrev.addEventListener('click', () => page(-1));
    btnNext && btnNext.addEventListener('click', () => page(1));

    // ---- hover: lift and turn a little toward the pointer ----
    let hoverI = -1;
    function clearHover() { if (hoverI >= 0) { parts[hoverI].li.classList.remove('is-hover'); parts[hoverI].back && parts[hoverI].back.classList.remove('is-hover'); parts[hoverI].floor && parts[hoverI].floor.classList.remove('is-hover'); parts[hoverI].obj.style.removeProperty('--rx'); parts[hoverI].obj.style.removeProperty('--ry'); hoverI = -1; } }
    parts.forEach((p, i) => {
      p.obj.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse' || S.dragging || S.open >= 0 || reduced()) return; clearHover(); hoverI = i; p.li.classList.add('is-hover'); p.back && p.back.classList.add('is-hover'); p.floor && p.floor.classList.add('is-hover'); });
      p.obj.addEventListener('pointerleave', () => { if (hoverI === i) clearHover(); });
      p.obj.addEventListener('pointermove', (e) => {
        if (hoverI !== i) return;
        const r = p.obj.getBoundingClientRect();
        const u = (e.clientX - r.left) / r.width - 0.5, v = (e.clientY - r.top) / r.height - 0.5;
        p.obj.style.setProperty('--ry', `${(u * 30).toFixed(2)}deg`); p.obj.style.setProperty('--rx', `${(-v * 12).toFixed(2)}deg`);
      });
      p.obj.addEventListener('click', () => open(i));
      p.obj.addEventListener('focus', () => { if (S.open < 0) ensureVisible(i, 420); });
    });
    stage.addEventListener('pointermove', (e) => {
      if (S.open >= 0) { look(e); return; }
      if (!FINE.matches || reduced()) return;
      const r = stage.getBoundingClientRect();
      S.pointerIn = true; S.cam.k = 4.5;
      S.cam.ty = ((e.clientX - r.left) / r.width - 0.5) * o.parallax[0];
      S.cam.tx = -((e.clientY - r.top) / r.height - 0.5) * o.parallax[1];
      kick();
    });
    stage.addEventListener('pointerleave', () => { setLook(false); S.pointerIn = false; S.cam.k = 1.2; if (S.open < 0) { S.cam.ty = 0; S.cam.tx = 0; } kick(); });

    // ---- pick up: FLIP from the shelf to the front ----
    function spotRect(i) {
      const sl = S.slots[i]; const ar = sl.w / sl.h;
      const D = detail.getBoundingClientRect(), W = D.width, H = D.height; // the detail layer: the stage, or the whole screen on a phone
      const phone = W < 760;
      const box = phone
        ? { l: W * 0.1, t: H * 0.1, w: W * 0.8, h: H * 0.36 }
        : { l: W * 0.44, t: H * 0.05, w: W * 0.46, h: H * 0.7 }; // off the shelf line, standing in its own light
      if (phone) { const it = info.getBoundingClientRect().top - D.top; if (it > box.t) box.h = Math.min(H * 0.52, Math.max(H * 0.28, (it - box.t - 30) / 1.15)); } // its shadow and the hint fit above the copy // the object fills down to its copy (room for the hint)
      const nat = parts[i].img.naturalHeight || 600; const maxH = Math.min(box.h, nat * 0.98);
      let h = maxH, w = h * ar; if (w > box.w) { w = box.w; h = w / ar; }
      return { l: box.l + (box.w - w) / 2, t: box.t + (box.h - h), w, h };
    }
    function rectIn(el) { const s = detail.getBoundingClientRect(), r = el.getBoundingClientRect(); return { l: r.left - s.left, t: r.top - s.top, w: r.width, h: r.height }; }
    function fillInfo(i) {
      info.innerHTML = parts[i].card.innerHTML;
      const w = info.querySelector('[data-watch]');
      if (w) { const on = parts[i].li.classList.contains('is-watched'); setWatchBtn(w, on); w.addEventListener('click', () => watch(i, w)); }
      if (stepN) stepN.textContent = `Lot ${i + 1} of ${items.length}`;
      if (stepPrev) stepPrev.disabled = i === 0; if (stepNext) stepNext.disabled = i === items.length - 1;
    }
    function setWatchBtn(b, on) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); const l = b.querySelector('span'); if (l) l.textContent = on ? (b.dataset.on || 'Watching') : (b.dataset.off || 'Watch this lot'); }
    function watch(i, b) { const on = !parts[i].li.classList.contains('is-watched'); parts[i].li.classList.toggle('is-watched', on); setWatchBtn(b, on); o.onWatch && o.onWatch(i, on); }

    // a full-screen detail (phone) holds the page still while it is open
    let locked = null;
    function lockScroll(on) {
      const de = document.documentElement;
      if (on && locked === null && getComputedStyle(detail).position === 'fixed') { locked = de.style.overflow; de.style.overflow = 'hidden'; }
      else if (!on && locked !== null) { de.style.overflow = locked; locked = null; }
    }
    function placeFly(r) { Object.assign(fly.style, { left: r.l + 'px', top: r.t + 'px', width: r.w + 'px', height: r.h + 'px' }); }
    function placeHeld(r) { const w = r.w * 0.9; Object.assign(held.style, { left: (r.l + (r.w - w) / 2) + 'px', top: (r.t + r.h + r.h * 0.05) + 'px', width: w + 'px', height: Math.max(14, r.h * 0.09) + 'px' }); }
    const flipT = (a, b) => `translate(${(a.l - b.l).toFixed(2)}px, ${(a.t - b.t).toFixed(2)}px) scale(${(a.w / b.w).toFixed(4)})`;

    // ---- a closer look: the loupe reads the same photograph at its full size ----
    function overObj(px, py) { const r = S.flyR; return !!r && px > r.l + r.w * .03 && px < r.l + r.w * .97 && py > r.t + r.h * .02 && py < r.t + r.h * .99; }
    function setLook(on) {
      if (S.looking === on) return; S.looking = on;
      loupe.classList.toggle('is-on', on); scrim.classList.toggle('is-looking', on);
      if (on && !S.looked) { S.looked = true; hint.classList.remove('is-on'); }
    }
    function look(e) {
      const D = detail.getBoundingClientRect(), px = e.clientX - D.left, py = e.clientY - D.top;
      const touch = e.pointerType === 'touch';
      const on = !S.busy && overObj(px, py) && (!touch || S.touchLook);
      if (on) {
        const r = S.flyR, L = S.loupeL || (S.loupeL = loupe.offsetWidth || 220);
        const Z = clamp((S.natH || 840) * 1.05 / r.h, 1.7, 2.8), bw = r.w * Z, bh = r.h * Z;
        const u = (px - r.l) / r.w, v = (py - r.t) / r.h;
        loupe.style.backgroundSize = `${bw.toFixed(1)}px ${bh.toFixed(1)}px`;
        loupe.style.backgroundPosition = `${(L / 2 - u * bw).toFixed(1)}px ${(L / 2 - v * bh).toFixed(1)}px`;
        loupe.style.transform = `translate3d(${px.toFixed(1)}px,${(touch ? py - L * 0.8 : py).toFixed(1)}px,0)`; // above the finger on touch
        turn.style.setProperty('--try', '0deg'); turn.style.setProperty('--trx', '0deg');
      } else if (FINE.matches && !reduced() && !touch) { // turn the held object in your hand
        const u = px / D.width - 0.5, v = py / D.height - 0.5;
        turn.style.setProperty('--try', `${(u * 16).toFixed(2)}deg`); turn.style.setProperty('--trx', `${(-v * 8).toFixed(2)}deg`);
      }
      setLook(on);
    }
    scrim.addEventListener('pointerdown', (e) => {
      if (S.open < 0 || e.pointerType !== 'touch') return;
      const D = detail.getBoundingClientRect();
      if (!overObj(e.clientX - D.left, e.clientY - D.top)) return;
      S.touchLook = true; S.ate = true; try { scrim.setPointerCapture(e.pointerId); } catch (_) {}
      look(e);
    });
    scrim.addEventListener('pointermove', (e) => { if (S.touchLook) { e.stopPropagation(); look(e); } });
    const unlook = () => { if (S.touchLook) { S.touchLook = false; setLook(false); } };
    scrim.addEventListener('pointerup', unlook); scrim.addEventListener('pointercancel', unlook);
    function placeLight(r) {
      S.flyR = r;
      const cx = r.l + r.w / 2, cy = r.t + r.h * 0.55, g = Math.max(r.w, r.h) * 1.9;
      Object.assign(glow.style, { left: (cx - g / 2) + 'px', top: (cy - g / 2) + 'px', width: g + 'px', height: g + 'px' });
      detail.style.setProperty('--hx', cx.toFixed(0) + 'px'); detail.style.setProperty('--hy', cy.toFixed(0) + 'px'); detail.style.setProperty('--hr', (Math.max(r.w, r.h) * 0.62).toFixed(0) + 'px');
      Object.assign(hint.style, { left: cx + 'px', top: (r.t + r.h + Math.max(22, r.h * 0.12)) + 'px' });
      const sr = stage.getBoundingClientRect(); // the hush is fixed to the viewport
      detail.style.setProperty('--vx', (sr.left + cx).toFixed(0) + 'px'); detail.style.setProperty('--vy', (sr.top + cy).toFixed(0) + 'px');
    }
    glob(window, 'scroll', () => { if (S.open >= 0 && S.flyR) placeLight(S.flyR); }, { passive: true });

    function open(i, fromStep) {
      if (S.busy || i < 0 || i >= parts.length) return;
      if (S.open >= 0 && !fromStep) return;
      S.busy = true; clearHover(); S.tween = null; S.v = 0;
      const go = () => {
        const p = parts[i];
        fillInfo(i); // first: on a phone the spot is sized to end above this lot's copy
        const a = rectIn(p.img), b = spotRect(i);
        flyImg.src = p.img.currentSrc || p.img.src; flyImg.alt = p.img.alt;
        turn.style.removeProperty('--trx'); turn.style.removeProperty('--try');
        placeFly(b); placeHeld(b); placeLight(b); fly.classList.add('is-on'); held.classList.add('is-on'); glow.classList.add('is-on');
        S.natH = p.img.naturalHeight; loupe.style.backgroundImage = `url("${flyImg.src}")`;
        hint.classList.toggle('is-touch', S.lastPointer === 'touch' || (!S.lastPointer && COARSE.matches));
        if (!S.looked) hint.classList.add('is-on');
        p.li.classList.add('is-held'); p.back && p.back.classList.add('is-held'); p.floor && p.floor.classList.add('is-held');
        S.open = i; stage.classList.add('is-open'); root.classList.add('is-open'); fillInfo(i);
        lockScroll(true);
        info.classList.remove('is-in'); void info.offsetWidth; info.classList.add('is-in');
        o.onOpen && o.onOpen(i, items[i]);
        const done = () => { S.busy = false; const f = detail.querySelector('.psh-close'); f && f.focus({ preventScroll: true }); if (S.queued >= 0) { const q = S.queued; S.queued = -1; swapTo(q); } };
        if (reduced()) { fly.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 }).onfinish = done; return; }
        // lifted straight up off the plank first, then carried forward in an arc, turning in the hand
        const lift = Math.min(64, a.h * 0.32 + 14);
        const up = { l: a.l - a.w * 0.03, t: a.t - lift, w: a.w * 1.06 };
        const mid = { l: up.l + (b.l - up.l) * 0.5, t: up.t + (b.t - up.t) * 0.42 - Math.min(30, S.stageH * 0.04), w: up.w + (b.w - up.w) * 0.6 };
        const dir = (b.l + b.w / 2) > (a.l + a.w / 2) ? -1 : 1;
        fly.animate([
          { transform: flipT(a, b), easing: 'cubic-bezier(.33,0,.2,1)' },
          { transform: flipT(up, b), offset: 0.26, easing: 'cubic-bezier(.45,0,.25,1)' },
          { transform: flipT(mid, b), offset: 0.6, easing: 'cubic-bezier(.2,.6,.25,1)' },
          { transform: 'none' },
        ], { duration: 920 }).onfinish = done;
        turn.animate([
          { transform: 'rotateX(0deg) rotateY(0deg)' },
          { transform: `rotateX(7deg) rotateY(${dir * 18}deg)`, offset: 0.5 },
          { transform: 'rotateX(0deg) rotateY(0deg)' },
        ], { duration: 920, easing: 'cubic-bezier(.3,.6,.3,1)' });
      };
      // make sure the slot is in view first, so the object travels from where you saw it; and on a
      // wide screen (where the detail lives in the stage) bring the whole stage on screen, so the held
      // lot never opens half above the top edge after the page was scrolled
      const sl = S.slots[i], l = sl.left + S.x, r = l + sl.w;
      let wait = 0;
      if (l < 0 || r > S.stageW) { panTo(centreX(i), reduced() ? 0 : 380); wait = reduced() ? 0 : 400; }
      const dy = intoView();
      if (dy) { scrollBy({ top: dy, behavior: reduced() ? 'instant' : 'smooth' }); wait = Math.max(wait, reduced() ? 0 : Math.min(620, 260 + Math.abs(dy) * 0.6)); }
      if (wait) setTimeout(go, wait); else go();
    }
    function intoView() {
      if (getComputedStyle(detail).position === 'fixed') return 0; // a phone: the detail has the whole screen
      const r = stage.getBoundingClientRect(), vh = innerHeight;
      if (r.top >= 0 && r.bottom <= vh) return 0;
      if (r.height >= vh || r.top < 0) return Math.round(r.top);
      return Math.round(Math.min(r.top, r.bottom - vh));
    }

    function close(then) {
      if (S.open < 0 || S.busy) return;
      S.busy = true; const i = S.open, p = parts[i];
      const b = rectIn(fly), a = rectIn(p.img); // a: the slot, still laid out under visibility:hidden
      const flat = { l: b.l, t: b.t, w: b.w, h: b.h };
      stage.classList.remove('is-open'); root.classList.remove('is-open'); info.classList.remove('is-in'); held.classList.remove('is-on'); glow.classList.remove('is-on'); hint.classList.remove('is-on'); setLook(false); S.flyR = null;
      const finish = () => {
        fly.classList.remove('is-on'); p.li.classList.remove('is-held'); p.back && p.back.classList.remove('is-held'); p.floor && p.floor.classList.remove('is-held');
        S.open = -1; S.busy = false; rock(i, (i % 2 ? 1 : -1) * 14);
        if (!then) lockScroll(false);
        o.onClose && o.onClose(i, items[i]);
        if (then) then(); else p.obj.focus({ preventScroll: true });
      };
      if (reduced()) { finish(); return; }
      turn.style.removeProperty('--trx'); turn.style.removeProperty('--try');
      placeFly(flat);
      // back in an arc and set down from just above its place
      const over = { l: a.l, t: a.t - Math.min(40, a.h * 0.2 + 8), w: a.w };
      fly.animate([
        { transform: 'none', easing: 'cubic-bezier(.55,0,.3,1)' },
        { transform: flipT(over, flat), offset: 0.72, easing: 'cubic-bezier(.4,0,.6,1)' },
        { transform: flipT(a, flat) },
      ], { duration: 640, fill: 'forwards' }).onfinish = (ev) => { finish(); ev.target.cancel(); };
    }
    function step(d) { swapTo(S.open + d); }
    // the held lot slides out one way and the next slides in from the other, in its own light; the
    // shelf pans under the dark so the lot is in place when it is put back. Clicks during a swap queue.
    function swapTo(j) {
      if (S.open < 0 || j === S.open || j < 0 || j >= parts.length) return;
      if (S.busy) { S.queued = j; return; }
      S.busy = true; S.queued = -1; setLook(false);
      const i = S.open, pi = parts[i], pj = parts[j], d = j > i ? 1 : -1, still = reduced();
      const sl = S.slots[j], l = sl.left + S.x, r = l + sl.w;
      if (l < 0 || r > S.stageW) panTo(centreX(j), still ? 0 : 520);
      info.classList.remove('is-in');
      const out = still ? null : fly.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-d * 56}px)`, opacity: 0 }],
        { duration: 190, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
      const swap = () => {
        pi.li.classList.remove('is-held'); pi.back && pi.back.classList.remove('is-held'); pi.floor && pi.floor.classList.remove('is-held');
        pj.li.classList.add('is-held'); pj.back && pj.back.classList.add('is-held'); pj.floor && pj.floor.classList.add('is-held');
        S.open = j; fillInfo(j);
        const b = spotRect(j);
        flyImg.src = pj.img.currentSrc || pj.img.src; flyImg.alt = pj.img.alt;
        S.natH = pj.img.naturalHeight; loupe.style.backgroundImage = `url("${flyImg.src}")`;
        placeFly(b); placeHeld(b); placeLight(b);
        void info.offsetWidth; info.classList.add('is-in');
        o.onClose && o.onClose(i, items[i]); o.onOpen && o.onOpen(j, items[j]);
        const done = () => { S.busy = false; if (S.queued >= 0 && S.open >= 0) { const q = S.queued; S.queued = -1; swapTo(q); } };
        const ready = flyImg.decode ? flyImg.decode().catch(() => {}) : Promise.resolve();
        ready.then(() => {
          if (out) out.cancel();
          if (still) { done(); return; }
          fly.animate([{ transform: `translateX(${d * 56}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
            { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = done;
        });
      };
      if (out) out.onfinish = swap; else swap();
    }
    scrim.addEventListener('click', (e) => {
      if (S.ate) { S.ate = false; return; } // a touch look is not a tap to put it back
      const D = detail.getBoundingClientRect();
      if (e.detail && overObj(e.clientX - D.left, e.clientY - D.top)) return; // clicking the object itself keeps it in hand
      close();
    });
    detail.querySelector('.psh-close').addEventListener('click', () => close());
    stepPrev && stepPrev.addEventListener('click', () => step(-1));
    stepNext && stepNext.addEventListener('click', () => step(1));
    indexBtns.forEach((b, i) => b.addEventListener('click', () => { if (S.open >= 0) swapTo(i); else open(i); }));
    // a click anywhere outside the stage and the index (the header, the page below) puts the lot back
    const onDocClick = (e) => { if (S.open >= 0 && !stage.contains(e.target) && !(bar && bar.contains(e.target))) close(); };
    glob(document, 'click', onDocClick);

    // ---- opening: the objects are set down one by one ----
    function opening() {
      S.t0 = performance.now();
      const vis = []; for (let i = 0; i < parts.length; i++) { const l = S.slots[i].left + S.x; if (l < S.stageW + 40) vis.push(i); }
      if (!o.opening || reduced()) return;
      // the shelf is there from the first frame; each lot's lamp comes up as the lot is lowered into its light
      const ease = 'cubic-bezier(.22,1,.36,1)';
      vis.forEach((i, n) => {
        const p = parts[i], li = p.li, delay = 90 + n * 150;
        const fade = (el, d, dur, from = 0) => el && el.animate([{ opacity: from, offset: 0 }], { duration: dur, delay: d, easing: ease, fill: 'backwards' }); // to its own opacity, no style read
        // one fade per light plane (each is a single layer): the lamp and its shadow on the wall, then the light and contact on the plank
        fade(p.back && $('.psh-wall', p.back), delay + 150, 750);
        p.drop.animate([{ transform: 'translate3d(0,-40px,0)', opacity: 0 }, { opacity: 1, offset: 0.28 }, { transform: 'translate3d(0,0,0)', opacity: 1 }],
          { duration: 900, delay, easing: 'cubic-bezier(.3,.8,.25,1)', fill: 'backwards' });
        fade(p.floor && $('.psh-contact', p.floor), delay + 200, 800);
        try { li.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: 900, delay, easing: 'ease-out', fill: 'backwards', pseudoElement: '::after' }); } catch (_) {}
        const tag = $('.psh-tag', li); tag && tag.animate([{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: 420, delay: delay + 640, easing: ease, fill: 'backwards' });
        setTimeout(() => rock(i, (n % 2 ? 1 : -1) * (10 + (n % 3) * 4)), delay + 760);
      });
      // the camera settles from a slight turn into its idle drift
      S.cam.y = o.parallax[0] * 1.6; S.cam.x = o.parallax[1] * 1.1; S.cam.k = 0.75; applyCam(); kick();
    }

    // the lots stay hidden (.is-waiting) until their photos are decoded, so the opening never
    // shows tickets and shadows without their objects; capped so a slow image can't hold the page
    function start() {
      if (S.started) return; if (!(S.sz && sizeKey() === S.sz) && !measure()) return;
      S.started = true; S.t0 = performance.now();
      const go = () => { root.classList.remove('is-waiting'); opening(); kick(); };
      if (!o.opening || reduced()) return go();
      const vis = parts.filter((p, i) => S.slots[i].left + S.x < S.stageW + 40).map((p) => p.img.decode ? p.img.decode().catch(() => {}) : null);
      if (document.fonts && document.fonts.ready) vis.push(document.fonts.ready); // a late font swap re-lays the text mid-opening
      Promise.race([Promise.all(vis), new Promise((r) => setTimeout(r, 1200))]).then(() => requestAnimationFrame(go));
    }

    const ro = new ResizeObserver(() => { if (S.sz && sizeKey() === S.sz) return; // the first callback after init changes nothing
      const ok = measure(); if (ok && !S.started) maybeStart(); if (S.open >= 0 && !S.busy) { const b = spotRect(S.open); placeFly(b); placeHeld(b); placeLight(b); } });
    ro.observe(stage); ro.observe(track);
    let seen = false;
    const io = new IntersectionObserver((es) => { for (const e of es) { S.visible = e.isIntersecting; if (e.isIntersecting) { seen = true; maybeStart(); kick(); } } }, { threshold: 0.15 });
    io.observe(stage);
    function maybeStart() { if (seen && document.visibilityState !== 'hidden') start(); }
    glob(document, 'visibilitychange', () => { maybeStart(); kick(); });
    parts.forEach((p) => { bake(p); if (!p.img.complete) p.img.addEventListener('load', () => { if (S.sz && sizeKey() !== S.sz) measure(); }, { once: true }); });

    if (o.opening && !reduced()) root.classList.add('is-waiting'); // cleared by start(), before the first frame of the opening
    function destroy() {
      S.dead = true; ro.disconnect(); io.disconnect(); lockScroll(false);
      globals.forEach(([t, type, fn, opt]) => t.removeEventListener(type, fn, opt)); globals.length = 0;
      delete root.__psh;
    }
    const api = { open, close, step, swapTo, panTo: (i) => panTo(centreX(i)), measure, destroy, get state() { return S; } };
    root.__psh = api; return api;
  }

  const auto = () => document.querySelectorAll('.psh:not([data-psh-manual])').forEach((el) => init(el));
  window.ProductShelf = { init };
  // loaded at the end of <body> without defer, it sets up before the first paint (no set-up inside the opening)
  if (document.readyState !== 'loading' || document.querySelector('.psh')) auto(); else document.addEventListener('DOMContentLoaded', auto);
})();

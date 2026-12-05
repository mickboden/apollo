/* micro-motion — reusable core (no dependencies).
   MicroMotion.init(root?, { follow: { lane } })  wires every .mm-* component found under root and returns the API;
   api.destroy() removes every listener and observer it added (track/dim/follow/seg/menu/sheet/loupe/glow called on
   their own return destroy() too).
   Components (all retargetable: a second input mid-animation continues from where things are, never queues):
     track(el)            .mm-track > .mm-track-item(.is-active) + .mm-marker   chasing underline, two edges damped separately
     dim(list)            .mm-dim > .mm-dim-item   the row you point at stays, the others step back
     follow(zone, {lane}) .mm-follow-zone, rows with data-mm-img; preview chases the pointer (inside an optional lane), tilts with speed
     roll(el, value)      .mm-roll   digits slide up (increase) or down (decrease); only changed digits move
     swap(el, text)       label roll for buttons ("Add to bag" -> "Added"), old and new move as one strip
     fly(fromEl, toEl)    FLIP clone travels on an arc into toEl, resolves on landing
     seg(el, onChange)    .mm-seg    inverted-label pill; .mm-seg.mm-seg-ring: option cards with one sliding ring
     menu(btn, panel)     .mm-menu   panel grows out of the button's box, fades out in place; set(false, {instant}) after a choice
     sheet(panel, opts)   .mm-sheet  side/bottom sheet with blocker, Esc, focus return
     flip(els, mutate)    FLIP any layout change (rows filtered, an item removed)
     loupe(zone)          .mm-loupe-zone  a round window onto the full-size image, chasing the pointer
     glow(btn)            .mm-glow inside a button: a soft light that follows the pointer
   Knobs: the --p-* properties in pattern.css; damping rates below (K_*). */
(function () {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const K_LEAD = 16, K_TRAIL = 9, K_FOLLOW = 11, K_LOUPE = 16; // per-second exponential rates
  const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));

  // Every listener and ResizeObserver a component adds is recorded in the scope that is wiring it, so
  // init(), track(), menu(), sheet() ... return an api with destroy() that removes all of them.
  let scope = null;
  const listen = (t, type, fn) => t.addEventListener(type, fn, scope ? { signal: scope.ac.signal } : undefined);
  const watch = (fn, el) => { const ro = new ResizeObserver(fn); ro.observe(el); if (scope) scope.ros.push(ro); };
  const own = (fn) => (...a) => {
    if (scope) return fn(...a); // wired inside init(): the outer scope owns it
    const s = (scope = { ac: new AbortController(), ros: [] }); let api;
    try { api = fn(...a); } finally { scope = null; }
    if (api && typeof api === 'object') api.destroy = () => { s.ac.abort(); s.ros.forEach((r) => r.disconnect()); };
    return api;
  };

  // A tiny frame loop that sleeps when nothing is moving.
  function loop(step) {
    let raf = 0, last = 0;
    const tick = (t) => { const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t; raf = step(dt) ? requestAnimationFrame(tick) : 0; if (!raf) last = 0; };
    return { wake() { if (!raf) raf = requestAnimationFrame(tick); } };
  }

  // ---------- track + marker
  function track(el) {
    const marker = el.querySelector('.mm-marker');
    const items = [...el.querySelectorAll('.mm-track-item')];
    if (!marker || !items.length) return null;
    let active = items.find((i) => i.classList.contains('is-active')) || null;
    let target = active, L = 0, R = 0, tL = 0, tR = 0, shown = false;
    const measure = () => {
      if (!target) { const c = (L + R) / 2; tL = tR = c; return; }
      const b = el.getBoundingClientRect(), r = target.getBoundingClientRect();
      tL = r.left - b.left; tR = r.right - b.left;
    };
    const paint = () => { marker.style.transform = `translateX(${L}px) scaleX(${Math.max(0, R - L) / 100})`; };
    const lp = loop((dt) => {
      const goingRight = tR > R;
      L = damp(L, tL, goingRight ? K_TRAIL : K_LEAD, dt);
      R = damp(R, tR, goingRight ? K_LEAD : K_TRAIL, dt);
      if (Math.abs(L - tL) < .2 && Math.abs(R - tR) < .2) { L = tL; R = tR; paint(); return false; }
      paint(); return true;
    });
    const go = (t, instant) => {
      target = t; measure();
      if (!shown && t) { const c = (tL + tR) / 2; L = R = c; shown = true; }
      if (instant || reduced()) { L = tL; R = tR; paint(); return; }
      lp.wake();
    };
    items.forEach((i) => {
      listen(i, 'pointerenter', (e) => { if (e.pointerType === 'mouse') go(i); });
      listen(i, 'focus', () => go(i));
      listen(i, 'blur', () => go(active));
    });
    listen(el, 'pointerleave', () => go(active));
    const setActive = (i, instant) => { items.forEach((x) => { x.classList.toggle('is-active', x === i); x.toggleAttribute('aria-current', x === i); }); active = i; go(i, instant); };
    watch(() => { if (el.offsetWidth) go(target, true); }, el);
    return { setActive, show: () => go(active), items, get active() { return active; } };
  }

  // ---------- list dim: point at one row, the others step back. Driven by pointer events (pointerType
  // 'mouse'), not :hover, so a tap on a phone never leaves the list stuck dimmed.
  function dim(list) {
    const items = () => list.querySelectorAll('.mm-dim-item');
    let hot = null;
    const set = (it) => { if (hot === it) return; hot && hot.classList.remove('is-hot'); hot = it; it && it.classList.add('is-hot'); list.classList.toggle('is-dimming', !!it); };
    listen(list, 'pointerover', (e) => { if (e.pointerType !== 'mouse') return; set(e.target.closest('.mm-dim-item')); });
    listen(list, 'pointerleave', () => set(null));
    // keyboard focus dims too, but a tap or click that focuses a button inside a row must not
    listen(list, 'focusin', (e) => { if (e.target.matches(':focus-visible')) set(e.target.closest('.mm-dim-item')); });
    listen(list, 'focusout', (e) => { if (!list.contains(e.relatedTarget)) set(null); });
    return { set, items };
  }

  // ---------- pointer follower with reel swap
  function follow(zone, { lane } = {}) {
    const box = zone.querySelector('.mm-follow');
    const card = box && box.querySelector('.mm-follow-card');
    if (!box || !card) return null;
    const rows = [...zone.querySelectorAll('[data-mm-img]')];
    let x = 0, y = 0, tx = 0, ty = 0, rot = 0, on = false, idx = -1, top = null;
    const W = () => box.offsetWidth, H = () => box.offsetHeight;
    const lp = loop((dt) => {
      const px = x; x = damp(x, tx, K_FOLLOW, dt); y = damp(y, ty, K_FOLLOW, dt);
      const v = dt ? (x - px) / dt : 0;
      rot = damp(rot, Math.max(-7, Math.min(7, v * 0.012)), 10, dt);
      box.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg)`;
      return on || Math.abs(x - tx) > .3 || Math.abs(y - ty) > .3 || Math.abs(rot) > .05;
    });
    const aim = (e) => {
      const w = W(), h = H(), gap = 28;
      tx = e.clientX + gap + w > innerWidth - 12 ? e.clientX - gap - w : e.clientX + gap;
      // lane: [min, max] for the card's left edge (keeps it over the list's empty middle, off the text)
      const L = lane && lane(w); if (L && L[1] > L[0]) tx = Math.max(L[0], Math.min(L[1], e.clientX - w * .5));
      ty = Math.max(12, Math.min(innerHeight - h - 12, e.clientY - h * 0.5));
    };
    const showImg = (i, dir) => {
      const src = rows[i].getAttribute('data-mm-img');
      const img = new Image(); img.decoding = 'sync'; img.src = src; img.alt = '';
      card.appendChild(img);
      const old = top; top = img;
      if (!old || reduced()) { if (old) old.remove(); return; }
      const d = dir > 0 ? 1 : -1, dur = 320, ease = 'cubic-bezier(.65,0,.35,1)';
      img.animate([{ transform: `translateY(${d * 100}%)` }, { transform: 'none' }], { duration: dur, easing: ease });
      const a = old.animate([{ transform: getComputedStyle(old).transform === 'none' ? 'none' : getComputedStyle(old).transform }, { transform: `translateY(${-d * 34}%) scale(1.04)`, opacity: .4 }], { duration: dur, easing: ease, fill: 'forwards' });
      a.onfinish = () => old.remove();
      // keep at most 3 layers if the pointer races down the list
      while (card.children.length > 3) card.firstElementChild.remove();
    };
    // decode every preview once, the first time a mouse comes near, so no swap waits on a decode mid-move
    let warm = null;
    listen(zone, 'pointerenter', (e) => { if (warm || e.pointerType !== 'mouse') return; warm = rows.map((r) => { const im = new Image(); im.src = r.getAttribute('data-mm-img'); im.decode().catch(() => {}); return im; }); });
    rows.forEach((r, i) => listen(r, 'pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (i !== idx) { showImg(i, i > idx ? 1 : -1); idx = i; }
      if (!on) { aim(e); x = tx; y = ty; rot = 0; }
      on = true; box.classList.add('is-on'); lp.wake();
    }));
    listen(zone, 'pointermove', (e) => { if (on) { aim(e); lp.wake(); } });
    const off = () => { on = false; box.classList.remove('is-on'); idx = -1; };
    listen(zone, 'pointerleave', off);
    rows.forEach((r) => listen(r, 'pointerleave', (e) => { if (!e.relatedTarget || !e.relatedTarget.closest('[data-mm-img]')) off(); }));
    return { hide: off };
  }

  // ---------- rolling number
  function roll(el, value, { instant = false } = {}) {
    const next = String(value), prev = el.dataset.value ?? '';
    el.dataset.value = next;
    el.setAttribute('aria-label', (el.dataset.prefix || '') + next);
    const up = prev === '' || Number(next) >= Number(prev);
    const pad = Math.max(next.length, prev.length);
    const N = next.padStart(pad, ' '), P = prev.padStart(pad, ' ');
    let cells = [...el.querySelectorAll(':scope > .mm-roll-d')];
    while (cells.length < pad) { const c = document.createElement('span'); c.className = 'mm-roll-d'; c.setAttribute('aria-hidden', 'true'); c.innerHTML = '<span> </span>'; el.prepend(c); cells.unshift(c); }
    const quick = instant || reduced() || prev === '';
    cells.forEach((c, i) => {
      const ch = N[i], was = P[i];
      if (ch === was && !quick) return;
      const cur = c.lastElementChild;
      if (quick) { c.innerHTML = ''; const s = document.createElement('span'); s.textContent = ch; c.appendChild(s); return; }
      const s = document.createElement('span'); s.textContent = ch; c.appendChild(s);
      const d = up ? 1 : -1, delay = (pad - 1 - i) * 35, opts = { duration: 420, delay, easing: 'cubic-bezier(.22,1,.36,1)' };
      // old and new digit travel as one strip (same curve, same time): they touch but never overlap mid-flight
      s.animate([{ transform: `translateY(${d * 105}%)` }, { transform: 'none' }], { ...opts, fill: 'backwards' });
      const a = cur.animate([{ transform: 'none' }, { transform: `translateY(${-d * 105}%)` }], { ...opts, fill: 'forwards' });
      a.onfinish = () => cur.remove();
      while (c.children.length > 2) c.firstElementChild.remove();
    });
    // trim leading blank cells once their exit has played
    setTimeout(() => { [...el.querySelectorAll(':scope > .mm-roll-d')].forEach((c) => { if (c.textContent.trim() === '' && el.dataset.value.length < el.children.length) c.remove(); }); }, 450);
  }

  // ---------- label swap (button text rolls)
  function swap(el, text) {
    const cur = el.querySelector('.mm-swap-cur');
    if (!cur || cur.textContent === text) return;
    if (reduced()) { cur.textContent = text; return; }
    const nu = document.createElement('span'); nu.className = 'mm-swap-cur'; nu.textContent = text;
    cur.className = 'mm-swap-old'; cur.setAttribute('aria-hidden', 'true');
    el.appendChild(nu);
    // one strip: the old label is pushed out by the new one on the same curve, so the two never overlap
    const o = { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' };
    nu.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], o);
    const a = cur.animate([{ transform: 'none' }, { transform: 'translateY(-110%)' }], { ...o, fill: 'forwards' });
    a.onfinish = () => cur.remove();
    el.querySelectorAll('.mm-swap-old').forEach((o, i, all) => { if (i < all.length - 1) o.remove(); });
  }

  // ---------- fly: FLIP clone on an arc (x and y on different curves)
  function fly(fromEl, toEl, { duration = 560, image } = {}) {
    return new Promise((resolve) => {
      if (reduced() || !fromEl.getBoundingClientRect().width) { resolve(); return; }
      const src = image || (fromEl.tagName === 'IMG' ? fromEl.currentSrc || fromEl.src : fromEl.querySelector('img')?.src);
      const outer = document.createElement('div'), inner = document.createElement('div'), img = document.createElement('img');
      outer.className = 'mm-fly'; img.src = src; img.alt = '';
      // start once the clone's picture is decoded (it is cached: a few ms), so the first frame never decodes on the main thread
      Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 120))]).then(() => {
        const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
        Object.assign(outer.style, { position: 'fixed', left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', zIndex: 70, pointerEvents: 'none', willChange: 'transform' });
        Object.assign(inner.style, { width: '100%', height: '100%', transformOrigin: '50% 50%', boxShadow: '0 10px 30px -10px rgba(10,16,24,.5)', borderRadius: '2px', overflow: 'hidden', willChange: 'transform' });
        Object.assign(img.style, { width: '100%', height: '100%', objectFit: 'cover', display: 'block' });
        inner.appendChild(img); outer.appendChild(inner); document.body.appendChild(outer);
        const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
        const s = Math.max(0.06, Math.min(1, (b.height * 0.9) / a.height));
        const up = dy < 0;
        // x travels evenly; y rises fast and settles (going up) or hangs then drops (going down): an arc, no overshoot
        outer.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${dx}px)` }], { duration, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' });
        const ia = inner.animate([
          { transform: 'translateY(0) scale(1) rotate(0deg)', opacity: 1 },
          { transform: `translateY(${dy * (up ? .72 : .2)}px) scale(${(1 + s) / 2.4}) rotate(-6deg)`, opacity: 1, offset: .55 },
          { transform: `translateY(${dy}px) scale(${s}) rotate(0deg)`, opacity: .9 },
        ], { duration, easing: up ? 'cubic-bezier(.3,.6,.5,1)' : 'cubic-bezier(.5,0,.7,.4)', fill: 'forwards' });
        ia.onfinish = () => {
          outer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, fill: 'forwards' }).onfinish = () => outer.remove();
          toEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)', offset: .35 }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.22,1,.36,1)' });
          resolve();
        };
      });
    });
  }

  // ---------- segmented control
  function seg(el, onChange) {
    const btns = [...el.querySelectorAll(':scope > button')];
    const ring = el.classList.contains('mm-seg-ring');
    let ink = el.querySelector(ring ? '.mm-seg-mark' : '.mm-seg-ink');
    if (!ink && ring) { ink = document.createElement('span'); ink.className = 'mm-seg-mark'; ink.setAttribute('aria-hidden', 'true'); el.appendChild(ink); el.style.setProperty('--n', btns.length); }
    if (!ink) { ink = document.createElement('span'); ink.className = 'mm-seg-ink'; ink.setAttribute('aria-hidden', 'true'); // the inverted copy is drawn by ::before/::after from data attributes: no duplicate text in the DOM
      btns.forEach((b) => { const s = document.createElement('span'), parts = b.children.length ? [...b.children].map((c) => c.textContent) : [b.textContent.trim()]; s.dataset.a = parts[0]; if (parts[1]) s.dataset.b = parts[1]; ink.appendChild(s); }); el.appendChild(ink); }
    const n = btns.length;
    const pick = (i, silent) => {
      btns.forEach((b, j) => b.setAttribute('aria-checked', String(j === i)));
      if (ring) ink.style.setProperty('--i', i);
      else { ink.style.setProperty('--l', (i / n * 100) + '%'); ink.style.setProperty('--r', ((n - 1 - i) / n * 100) + '%'); }
      if (!silent && onChange) onChange(i, btns[i]);
    };
    btns.forEach((b, i) => listen(b, 'click', () => pick(i)));
    listen(el, 'keydown', (e) => {
      const i = btns.findIndex((b) => b.getAttribute('aria-checked') === 'true');
      const j = e.key === 'ArrowRight' ? Math.min(n - 1, i + 1) : e.key === 'ArrowLeft' ? Math.max(0, i - 1) : i;
      if (j !== i) { pick(j); btns[j].focus(); e.preventDefault(); }
    });
    const start = Math.max(0, btns.findIndex((b) => b.getAttribute('aria-checked') === 'true'));
    pick(start, true);
    return { pick };
  }

  // ---------- shaped menu (grows out of its button)
  function menu(btn, panel, { onToggle } = {}) {
    let open = false;
    const fromBtn = () => {
      const p = panel.getBoundingClientRect(), b = btn.getBoundingClientRect();
      if (!p.width) return 'inset(0 0 100% 100%)';
      // start from the button's own shape: its box and its corner radius
      const rad = Math.min(b.height / 2, parseFloat(getComputedStyle(btn).borderTopLeftRadius) || 0);
      return `inset(${b.top - p.top}px ${p.right - b.right}px ${p.bottom - b.bottom}px ${b.left - p.left}px round ${rad}px)`;
    };
    // set(false, { instant: true }) when a choice was made: the panel goes at once, so nothing pale hangs over the change it caused
    const set = (v, { instant = false } = {}) => {
      if (v === open) return; open = v;
      panel.style.setProperty('--mm-from', fromBtn());
      if (instant && !v) { panel.classList.add('is-instant'); requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.remove('is-instant'))); }
      panel.classList.toggle('is-open', v);
      btn.setAttribute('aria-expanded', String(v));
      [...panel.querySelectorAll('.mm-menu-item')].forEach((it, i) => it.style.setProperty('--i', i));
      if (v) setTimeout(() => panel.querySelector('a,button')?.focus({ preventScroll: true }), 60); else if (panel.contains(document.activeElement)) btn.focus({ preventScroll: true });
      onToggle && onToggle(v);
    };
    listen(btn, 'click', () => set(!open));
    listen(document, 'keydown', (e) => { if (e.key === 'Escape' && open) set(false); });
    panel.style.setProperty('--mm-from', 'inset(0 0 100% 100%)');
    watch(() => { if (!open) panel.style.setProperty('--mm-from', fromBtn()); }, panel);
    return { set, get open() { return open; } };
  }

  // ---------- sheet
  function sheet(panel, { blocker, closeBtn, onToggle } = {}) {
    let open = false, opener = null;
    const set = (v, from) => {
      if (v === open) return; open = v;
      if (v) opener = from || document.activeElement;
      panel.classList.toggle('is-open', v); blocker && blocker.classList.toggle('is-on', v);
      panel.setAttribute('aria-hidden', String(!v));
      if (v) setTimeout(() => (closeBtn || panel).focus({ preventScroll: true }), 50); else opener && opener.focus && opener.focus({ preventScroll: true });
      onToggle && onToggle(v);
    };
    blocker && listen(blocker, 'click', () => set(false));
    closeBtn && listen(closeBtn, 'click', () => set(false));
    listen(document, 'keydown', (e) => { if (e.key === 'Escape' && open) set(false); });
    return { set, get open() { return open; } };
  }

  // ---------- FLIP: measure, change, play. Interruptible: First is read from where things are now.
  // lift: true layers the travellers (rows going up pass over rows going down; give items an opaque
  // background and position: relative) so a reorder reads as cards sliding past, not text crossing.
  function flip(els, mutate, { duration = 340, easing = 'cubic-bezier(.65,0,.35,1)', lift = false } = {}) {
    const first = new Map(els.map((e) => [e, e.getBoundingClientRect()]));
    els.forEach((e) => e.getAnimations().forEach((a) => { if (a.id === 'mm-flip') a.cancel(); }));
    mutate();
    if (reduced()) return;
    els.forEach((e) => {
      const f = first.get(e), l = e.getBoundingClientRect();
      if (!l.height || !f.height) return;
      const dy = f.top - l.top, dx = f.left - l.left;
      if (Math.abs(dy) < 1 && Math.abs(dx) < 1) return;
      const a = e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration, easing });
      a.id = 'mm-flip';
      if (lift) { e.style.zIndex = dy > 0 ? 3 : 1; a.onfinish = a.oncancel = () => { e.style.zIndex = ''; }; }
    });
  }

  // ---------- loupe
  function loupe(zone, { zoom } = {}) {
    const base = zone.querySelector('img'), pos = zone.querySelector('.mm-loupe-pos'), lens = zone.querySelector('.mm-loupe');
    if (!base || !pos || !lens) return null;
    const big = lens.querySelector('img');
    let x = 0, y = 0, tx = 0, ty = 0, on = false, auto = null, Z = 1;
    const size = () => lens.offsetWidth || 168;
    const fit = () => {
      const w = base.clientWidth; if (!w) return;
      Z = zoom || Math.max(1.4, Math.min(2.2, (base.naturalWidth || w * 1.6) / w));
      big.style.width = w * Z + 'px'; big.style.height = base.clientHeight * Z + 'px';
    };
    const paint = () => {
      const r = size() / 2;
      pos.style.transform = `translate3d(${x - r}px, ${y - r}px, 0)`;
      big.style.transform = `translate3d(${-(x * Z - r)}px, ${-(y * Z - r)}px, 0)`;
    };
    const lp = loop((dt) => { x = damp(x, tx, K_LOUPE, dt); y = damp(y, ty, K_LOUPE, dt); paint(); return on || Math.abs(x - tx) > .2 || Math.abs(y - ty) > .2; });
    // pointer in the image's own layout pixels (the zone may sit inside a scaled wrapper)
    const local = (e) => { const r = base.getBoundingClientRect(), k = r.width / (base.clientWidth || r.width) || 1; return [Math.max(0, Math.min(base.clientWidth, (e.clientX - r.left) / k)), Math.max(0, Math.min(base.clientHeight, (e.clientY - r.top) / k))]; };
    const show = (v) => { on = v; lens.classList.toggle('is-on', v); if (v) lp.wake(); };
    const stopAuto = () => { if (auto) { auto.cancelled = true; auto = null; } };
    listen(zone, 'pointerenter', (e) => { if (e.pointerType !== 'mouse') return; stopAuto(); fit(); [tx, ty] = local(e); if (!on) { x = tx; y = ty; } show(true); });
    listen(zone, 'pointermove', (e) => { if (e.pointerType === 'mouse' || on) { [tx, ty] = local(e); if (e.pointerType !== 'mouse') ty -= size() * .62; lp.wake(); } });
    listen(zone, 'pointerleave', (e) => { if (e.pointerType === 'mouse') show(false); });
    // touch: press and hold
    let hold = 0;
    listen(zone, 'pointerdown', (e) => { if (e.pointerType === 'mouse') return; stopAuto(); hold = setTimeout(() => { fit(); [tx, ty] = local(e); ty -= size() * .62; x = tx; y = ty; show(true); zone.setPointerCapture?.(e.pointerId); }, 220); });
    const end = (e) => { clearTimeout(hold); if (on && e.pointerType !== 'mouse') show(false); };
    listen(zone, 'pointerup', end); listen(zone, 'pointercancel', end);
    listen(zone, 'contextmenu', (e) => { if (on) e.preventDefault(); });
    zone.style.touchAction = 'pan-y';
    watch(fit, base);
    // glide(points [[fx,fy]...], ms): shows the loupe travelling a path once (fractions of the image box)
    const glide = (pts, dur = 1800) => {
      if (reduced() || on) return Promise.resolve();
      fit(); const w = base.clientWidth, h = base.clientHeight; if (!w) return Promise.resolve();
      const me = (auto = { cancelled: false });
      const P = pts.map(([a, b]) => [a * w, b * h]);
      x = tx = P[0][0]; y = ty = P[0][1]; paint(); show(true);
      const t0 = performance.now();
      return new Promise((res) => {
        const step = (t) => {
          if (me.cancelled) return res();
          const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          const f = e * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), u = f - i;
          const s = u * u * (3 - 2 * u);
          tx = P[i][0] + (P[i + 1][0] - P[i][0]) * s; ty = P[i][1] + (P[i + 1][1] - P[i][1]) * s; lp.wake();
          if (k < 1) requestAnimationFrame(step); else { setTimeout(() => { if (!me.cancelled) show(false); auto = null; res(); }, 260); }
        };
        requestAnimationFrame(step);
      });
    };
    return { glide, fit };
  }

  // ---------- glow: a soft light inside a button that chases the pointer (transform only)
  function glow(btn) {
    const g = btn.querySelector('.mm-glow');
    if (!g) return null;
    let x = 0, y = 0, tx = 0, ty = 0, on = false;
    const lp = loop((dt) => { x = damp(x, tx, K_FOLLOW, dt); y = damp(y, ty, K_FOLLOW, dt); g.style.transform = `translate3d(${x}px, ${y}px, 0)`; return on || Math.abs(x - tx) > .3 || Math.abs(y - ty) > .3; });
    const aim = (e) => { const r = btn.getBoundingClientRect(); tx = e.clientX - r.left - g.offsetWidth / 2; ty = e.clientY - r.top - g.offsetHeight / 2; };
    listen(btn, 'pointerenter', (e) => { if (e.pointerType !== 'mouse') return; aim(e); if (!on) { x = tx; y = ty; } on = true; btn.classList.add('is-glow'); lp.wake(); });
    listen(btn, 'pointermove', (e) => { if (on) { aim(e); lp.wake(); } });
    listen(btn, 'pointerleave', () => { on = false; btn.classList.remove('is-glow'); });
    return {};
  }

  function init(root = document, opts = {}) {
    const api = { tracks: [...root.querySelectorAll('.mm-track')].map(track), follows: [...root.querySelectorAll('.mm-follow-zone')].map((z) => follow(z, opts.follow)), dims: [...root.querySelectorAll('.mm-dim')].map(dim), glows: [...root.querySelectorAll('.mm-glow')].map((g) => glow(g.parentElement)), loupes: [...root.querySelectorAll('.mm-loupe-zone')].map((z) => loupe(z)) };
    root.querySelectorAll('.mm-roll').forEach((r) => roll(r, r.dataset.start ?? r.textContent.trim(), { instant: true }));
    return api;
  }

  window.MicroMotion = { init: own(init), track: own(track), dim: own(dim), follow: own(follow), roll, swap, fly, seg: own(seg), menu: own(menu), sheet: own(sheet), flip, loupe: own(loupe), glow: own(glow), reduced, damp, loop };
})();

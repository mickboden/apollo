/* Cutout headline — pattern core.
 *
 *   initCutoutHeadline(root, opts?)  root = the .ch element. Returns { destroy }.
 *
 * What it does
 *   - Splits the two headline lines (.ch-line--back, .ch-line--front) into letters and builds the copies the
 *     weave needs: soft text shadows for both lines, a ghost of the front line behind the subject (for the
 *     drop-behind beat) and, with opts.recolour, a recoloured copy of the front line clipped to the subject
 *     outline (.ch-mask + --p-outline). Recolour only when the outline is smooth where the line crosses it;
 *     a jagged crossing (armour, hair, hands) cuts the letters into broken pieces.
 *   - Opening (no scroll needed, ~1.6 s): both lines unfold like pleats, letter by letter (rotateY hinged
 *     at alternate edges, expo-out), while the light swings in and the shadows fall into place.
 *   - Pointer: moves the light pool; the subject's shadow and the type shadows move away from it; layers
 *     parallax by depth. Without a pointer the light drifts slowly.
 *   - Pinned scroll story (CSS sticky, progress read from scrollY): the front line drops behind the subject,
 *     the camera pushes in on opts.camera[0] and keeps drifting in (opts.drift) so the story is one move, both
 *     lines fold shut, notes draw on hairline leaders (a caption panel along the bottom on phone and portrait),
 *     then the material (.ch-velvet) rises over the subject like cloth drawn up (gathered edge, pleat shading that relaxes) and becomes the ground of
 *     .ch-closing, whose title words (.ch-closing-title) rise into place. Optional: a second camera stop
 *     (pan) and a .ch-thumb window that grows to full bleed instead of the rise. The header (.ch-bar) steps
 *     aside for the story and returns with the closing.
 *   - The subject's shadow (.ch-cast) is an <img> of the pre-blurred silhouette, moved and scaled with the subject.
 *   - Only transform and opacity change per frame. Layout is read on resize only (ResizeObserver).
 *   - Reduced motion: no opening, no pointer, no pin; final states laid out as a plain page (.ch--still).
 *   - Hidden mount: nothing is set up while the stage is 0×0; the opening starts on first real visibility.
 *
 * opts (all optional)
 *   camera:  [{ x, y, scale, to: [sx, sy] }, ...]  focus points as shares of the subject box, the zoom,
 *            and where on the stage the focus lands (zoom eases off below 16:10). Phone values via cameraPhone.
 *   drift:   how much further the camera keeps pushing in after the push, until the material covers (default .1).
 *   beats:   scroll-progress windows, see DEFAULT_BEATS. Notes take their windows from data-in / data-out.
 *   light:   [x, y] default light position as shares of the stage.
 *   fold:    max fold angle in degrees (default 86); perspective in px (default 2600).
 *   recolour: true to recolour the front line where it crosses the subject (default false).
 *   shadowIn: ms after the type starts when the shadows land (default 1600).
 */
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const cubicOut = (t) => 1 - Math.pow(1 - t, 3);
  const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const RAD = Math.PI / 180;

  const DEFAULT_BEATS = {
    drop: [0.03, 0.11],      // front line slips behind the subject
    push: [0.06, 0.42],      // camera push-in on camera[0]
    close: [0.10, 0.20],     // lines fold shut
    pan: [0.42, 0.56],       // camera moves to camera[1] (only with a second stop)
    open: [0.60, 0.80],      // the material rises over the subject (or the thumbnail window opens) to full bleed
    closing: [0.78, 0.92],   // closing content and title unfold
  };

  function initCutoutHeadline(root, opts = {}) {
    const $ = (s) => root.querySelector(s);
    const $$ = (s) => [...root.querySelectorAll(s)];
    const stage = $('.ch-stage');
    const hero = $('.ch-hero');
    const backEl = $('.ch-line--back');
    const frontEl = $('.ch-line--front');
    const subject = $('.ch-subject');
    const cast = $('.ch-cast');
    const mask = $('.ch-mask');
    const pool = $('.ch-pool');
    const thumb = $('.ch-thumb');
    const velvet = $('.ch-velvet');
    const velvetImg = $('.ch-velvet-img');
    const velvetShade = $('.ch-velvet-shade');
    // the material comes up gathered: a pleat-shading layer that relaxes as the cloth settles flat
    const pleats = velvet ? velvet.appendChild(Object.assign(document.createElement('div'), { className: 'ch-velvet-pleats' })) : null;
    // its gathered top edge: only a thin strip carries the scalloped clip-path (a mask on the whole full-screen
    // layer would cost an offscreen pass every frame of the rise); the body below it is a plain rectangle
    let vBody = null, vEdge = null, edgeImg = null, edgePleats = null;
    if (velvet && velvetImg && !thumb) {
      vBody = document.createElement('div'); vBody.className = 'ch-velvet-body';
      while (velvet.firstChild) vBody.appendChild(velvet.firstChild);
      vEdge = document.createElement('div'); vEdge.className = 'ch-velvet-edge';
      edgeImg = vEdge.appendChild(velvetImg.cloneNode(false));
      edgePleats = vEdge.appendChild(pleats.cloneNode(false));
      velvet.append(vEdge, vBody); velvet.classList.add('ch-velvet--split');
    }
    const closing = $('.ch-closing');
    const closingTitle = $('.ch-closing-title');
    const bar = $('.ch-bar');
    const fades = $$('.ch-fade');
    const thumbBits = $$('.ch-thumb-bit');
    const B = Object.assign({}, DEFAULT_BEATS, opts.beats || {});
    const FOLD = opts.fold ?? 86, PERSP = opts.perspective ?? 2600;
    const SHADOW_IN = opts.shadowIn ?? 1600; // ms after the type starts: the shadows land as the last letters open
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- cheap lamps ----------
    // The light pool and the closing's lamp shade are radial gradients on boxes twice the stage. Painted as CSS
    // they are huge layers (4x the viewport, ~20 Mpx each at 2x DPR) that re-raster tiles as they move. A smooth
    // gradient loses nothing at 1/8 resolution, so each is drawn once per resize into a small canvas that the
    // compositor scales up: a few hundred KB of texture, no raster while the light moves.
    const probe = stage.appendChild(Object.assign(document.createElement('i'), { className: 'ch-probe' }));
    const px1 = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    const colourOf = (name) => { probe.style.color = `var(${name})`; px1.clearRect(0, 0, 1, 1); px1.fillStyle = '#000'; px1.fillStyle = getComputedStyle(probe).color; px1.fillRect(0, 0, 1, 1); return [...px1.getImageData(0, 0, 1, 1).data]; };
    const lengthOf = (name, fb) => { probe.style.width = `var(${name})`; return probe.offsetWidth || fb; };
    const lamp = (host) => { if (!host || reduced) return null; const c = host.appendChild(Object.assign(document.createElement('canvas'), { className: 'ch-lamp' })); host.classList.add('ch-lamp-host'); return c; };
    const poolC = lamp(pool), shadeC = lamp(velvetShade);
    let lampKey = '';
    function paintLamps() {
      if (!poolC && !shadeC) return;
      const r = lengthOf('--p-pool', Math.max(W, H) * 1.6) / 2;
      const L = colourOf('--p-light'), G = colourOf('--p-ground'), E = colourOf('--p-ground-edge');
      const key = [W, H, r, L, G, E].join();
      if (key === lampKey) return; lampKey = key;
      const cw = Math.max(64, Math.ceil(W * 0.84)), chh = Math.max(64, Math.ceil(H * 0.84)), k = cw / (2 * W); // the box is 2W x 2H; ~0.42 of its size: one cheap gradient draw into a small texture, still sharp enough when the box is resized
      const rgba = (c, a = c[3] / 255) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
      const mix = (a, b, t) => a.map((v, i) => Math.round(v * t + b[i] * (1 - t)));
      const draw = (cv, stops, fill) => {
        cv.width = cw; cv.height = chh;
        const x = cv.getContext('2d'), g = x.createRadialGradient(cw / 2, chh / 2, 0, cw / 2, chh / 2, r * k);
        for (const [o, c] of stops) g.addColorStop(o, c);
        x.clearRect(0, 0, cw, chh); x.fillStyle = fill; x.fillRect(0, 0, cw, chh); x.clearRect(cw / 2 - r * k, chh / 2 - r * k, 2 * r * k, 2 * r * k); x.fillStyle = g; x.fillRect(0, 0, cw, chh);
      };
      if (poolC) draw(poolC, [[0, rgba(L)], [0.3, rgba(mix(L, G, 0.55))], [0.62, rgba(G)], [1, rgba(E)]], rgba(E));
      if (shadeC) draw(shadeC, [[0, rgba(E, 0.2)], [0.45, rgba(E, 0.7)], [1, rgba(E, 1)]], rgba(E, 1));
    }

    // ---------- letters ----------
    const split = (el, real) => {
      const text = el.textContent.trim();
      el.textContent = '';
      return [...text].map((ch) => {
        const s = document.createElement('span');
        s.className = 'ch-l' + (real ? '' : ' ch-ps');
        if (real) { s.textContent = ch; s.setAttribute('aria-hidden', 'true'); } else s.dataset.l = ch;
        el.appendChild(s);
        return s;
      });
    };
    const clone = (cls, text, parent, before) => {
      const d = document.createElement('div');
      d.className = 'ch-clone ' + cls; d.setAttribute('aria-hidden', 'true'); d.textContent = text;
      parent.insertBefore(d, before || null);
      return d;
    };
    const head = backEl.closest('h1, h2, .ch-head');
    if (head && !head.getAttribute('aria-label')) head.setAttribute('aria-label', head.textContent.replace(/\s+/g, ' ').trim());
    const backText = backEl.textContent.trim(), frontText = frontEl.textContent.trim();
    const ghostEl = clone('ch-ghost', frontText, hero, cast);
    const backShadowEl = clone('ch-tshadow ch-tshadow--back', backText, hero, head);
    const frontShadowEl = clone('ch-tshadow ch-tshadow--front', frontText, hero, mask);
    const recolour = !!opts.recolour && !!mask;
    if (mask && !recolour) mask.style.display = 'none';
    const maskEl = recolour ? clone('', frontText, mask) : null;
    const back = { el: backEl, sets: [split(backEl, true), split(backShadowEl)], w: [], x: [] };
    const front = { el: frontEl, sets: [split(frontEl, true), split(frontShadowEl), ...(recolour ? [split(maskEl)] : []), split(ghostEl)], w: [], x: [] };
    let closingT = null;
    if (closingTitle) {
      // a <br> in the title is kept as a line break; every word becomes its own rising unit
      const groups = closingTitle.innerHTML.split(/<br\s*\/?>/i).map((g) => { const t = document.createElement('div'); t.innerHTML = g; return t.textContent.trim().split(/\s+/).filter(Boolean); });
      closingTitle.setAttribute('aria-label', groups.map((g) => g.join(' ')).join(' '));
      closingTitle.textContent = '';
      const lines = [];
      groups.forEach((g, gi) => { if (gi) closingTitle.appendChild(document.createElement('br')); g.forEach((w) => { const sp = document.createElement('span'); sp.className = 'ch-closing-word'; sp.textContent = w; closingTitle.appendChild(sp); lines.push({ el: sp, sets: [split(sp, true)], w: [], x: [] }); }); });
      closingT = { lines };
    }

    // notes: add the dot and leader
    const notes = $$('.ch-note').map((li) => {
      const dot = document.createElement('span'); dot.className = 'ch-dot';
      const leader = document.createElement('span'); leader.className = 'ch-leader';
      li.prepend(dot, leader);
      const d = li.dataset;
      return { li, dot, leader, label: li.querySelector('.ch-label'), fx: +d.x, fy: +d.y, side: d.side || 'r', win: [+d.in, +d.out], winPhone: d.inPhone ? [+d.inPhone, +d.outPhone] : null, lw: 0, lh: 0 };
    });

    // ---------- still mode ----------
    if (reduced) {
      root.classList.add('ch--still');
    } else {
      root.classList.add('ch-armed');
    }

    // ---------- state ----------
    let W = 0, H = 0, phone = false, ready = false, live = false, t0 = 0, textT0 = 0;
    let S = { x: 0, y: 0, w: 0, h: 0 }, fs = 100, R = null, top = 0, span = 1;
    let backPos = { x: 0, y: 0 }, frontPos = { x: 0, y: 0 };
    const ptr = { tx: 0, ty: 0, x: 0, y: 0, has: false, last: 0 }; // light target in px, smoothed x/y
    let CM = 0, visible = false, raf = 0, lastNow = 0, rootH = 1, castK = 0.6, shadeK = 0.55;

    const cssNum = (name, fb) => { const v = parseFloat(getComputedStyle(root).getPropertyValue(name)); return Number.isFinite(v) ? v : fb; };

    const measureLine = (L) => { const ls = L.sets[0]; L.w = ls.map((s) => s.offsetWidth); L.x = ls.map((s) => s.offsetLeft); L.width = L.el.offsetWidth; };

    // the subject's shadow is a pre-blurred silhouette image (assets/…-shadow.webp, the cut-out's alpha with a
    // 12% margin left, right and top, blurred by ~2% of its width). No canvas work at runtime.
    const castReady = () => cast.complete && cast.naturalWidth > 0;
    // a CSS filter on the moving shadow (the dark theme's brightness(0)) would be re-applied by the compositor
    // every frame; bake it once into a canvas copy instead and move that
    let castEl = cast, castCv = null, castKey = '';
    function bakeCast() {
      if (!castReady() || reduced) return;
      const f = getComputedStyle(cast).filter;
      if (f === castKey) return; castKey = f;
      if (!f || f === 'none') { if (castCv) { castCv.style.display = 'none'; castEl = cast; } return; }
      if (!castCv) { castCv = document.createElement('canvas'); castCv.className = 'ch-cast ch-cast--baked'; castCv.setAttribute('aria-hidden', 'true'); castCv.style.filter = 'none'; cast.after(castCv); }
      const w = cast.naturalWidth, h = cast.naturalHeight, x = castCv.getContext('2d');
      castCv.width = w; castCv.height = h; x.clearRect(0, 0, w, h);
      if ('filter' in x) { x.filter = f; x.drawImage(cast, 0, 0); x.filter = 'none'; }
      else { x.drawImage(cast, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; }
      cast.style.display = 'none'; castEl = castCv; castEl._o = null; cache.delete(castEl);
    }

    function measure() {
      W = stage.clientWidth; H = hero.clientHeight || stage.clientHeight;
      if (!W || !H) return false;
      phone = W < 700;
      root.style.setProperty('--ch-fs', '100px');
      const nat = backEl.offsetWidth || 1;
      span = cssNum('--p-span', 0.9);
      fs = Math.min((100 * W * span) / nat, H * (phone ? 0.2 : 0.33));
      root.style.setProperty('--ch-fs', fs.toFixed(2) + 'px');
      // the front line may be set larger than the back line (--p-front-scale), e.g. to justify a short word
      const fk = cssNum('--p-front-scale', 1), ffs = (fs * fk).toFixed(2) + 'px';
      for (const el of [frontEl, frontShadowEl, ghostEl, maskEl]) if (el) el.style.fontSize = ffs;
      measureLine(back); measureLine(front);
      if (closingT) closingT.lines.forEach(measureLine);
      const clear = cssNum('--p-head-clear', phone ? 64 : 84); // keep the back line below the header
      backPos = { x: (W - back.width) / 2, y: Math.max(clear + fs * 0.15, H * cssNum('--p-back-y', 0.13)) };
      frontPos = { x: backPos.x + back.width - front.width, y: Math.max(backPos.y + fs * 1.1, H * cssNum('--p-front-y', 0.52)) };
      for (const [el, p] of [[backEl, backPos], [backShadowEl, backPos], [frontEl, frontPos], [frontShadowEl, frontPos], [ghostEl, frontPos]]) { el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; }
      S = { x: subject.offsetLeft, y: subject.offsetTop, w: subject.offsetWidth, h: subject.offsetHeight };
      CM = Math.round(S.w * 0.12);
      const castBox = { left: S.x - CM + 'px', top: S.y - CM + 'px', width: S.w + 2 * CM + 'px', height: S.h + CM + 'px' };
      Object.assign(cast.style, castBox);
      bakeCast(); if (castCv) Object.assign(castCv.style, castBox);
      paintLamps();
      if (vEdge) { const bh = H - (parseFloat(getComputedStyle(velvet).top) || 0) + 'px'; /* velvet is display:none here: its height from the stage */ edgeImg.style.height = bh; edgePleats.style.height = bh; }
      if (thumb) { const r = thumb.getBoundingClientRect(), s = stage.getBoundingClientRect(); R = { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height }; }
      notes.forEach((n) => { n.lw = n.label.offsetWidth; n.lh = n.label.offsetHeight; });
      rootH = root.offsetHeight; castK = cssNum('--p-cast', 0.6); shadeK = cssNum('--p-closing-shade', 0.55);
      top = root.offsetTop;
      for (let el = root.offsetParent; el; el = el.offsetParent) top += el.offsetTop;
      if (!ptr.has) { const l = opts.light || [0.74, 0.16]; ptr.tx = W * l[0]; ptr.ty = H * l[1]; }
      return true;
    }

    // ---------- per-frame ----------
    const cache = new WeakMap();
    const setT = (el, v) => { if (cache.get(el) !== v) { cache.set(el, v); el.style.transform = v; } };
    const setV = (el, on) => { const v = on ? 'block' : 'none'; if (el.style.display !== v) el.style.display = v; }; // off = no layer at all
    const setO = (el, v) => { const s = v.toFixed(3); const k = 'o' + s; if (el._o !== k) { el._o = k; el.style.opacity = s; } };

    // accordion fold: letter i hinged at its left edge, alternate letters turn opposite ways
    function foldLine(L, angleOf) {
      let X = 0;
      const n = L.w.length;
      for (let i = 0; i < n; i++) {
        const a = angleOf(i, n), sg = i % 2 ? -1 : 1;
        const phi = sg * a * RAD, w = L.w[i];
        // a letter at rest drops its 3D transform, so a settled line composites as one layer
        const dX = X - L.x[i];
        const tf = a < 0.01 && Math.abs(dX) < 0.01 ? 'none' : `translate3d(${dX.toFixed(2)}px,0,0) perspective(${PERSP}px) rotateY(${(sg * a).toFixed(2)}deg)`;
        const op = 1 - (sg > 0 ? 0.5 : 0.12) * Math.sin(a * RAD);
        for (const set of L.sets) { setT(set[i], tf); setO(set[i], op); }
        X += (w * Math.cos(phi) * PERSP) / (PERSP + w * Math.sin(phi));
      }
    }

    // narrower than 16:10 the zoom eases off, so the detail and its notes still fit side by side
    const camKey = (c) => { const sc = phone ? c.scale : 1 + (c.scale - 1) * clamp(W / H / 1.6, 0.6, 1), tx = W * c.to[0] - S.x - sc * c.x * S.w, ty = H * c.to[1] - S.y - sc * c.y * S.h; return { s: sc, tx, ty }; };

    function frame(now) {
      raf = 0;
      if (!ready) return;
      const dt = Math.min(64, now - (lastNow || now)); lastNow = now;
      const t = reduced ? 1e9 : now - t0;
      const tt = reduced ? 1e9 : textT0 ? now - textT0 : -1; // the type waits for its font; light and subject do not
      const p = reduced ? 0 : clamp((window.scrollY - top) / Math.max(1, rootH - H));

      // light: pointer, or a slow drift
      const l = opts.light || [0.74, 0.16];
      if (!reduced) {
        if (!ptr.has || now - ptr.last > 4000) { const k = now / 1000; ptr.tx = W * (l[0] - 0.11 + 0.11 * Math.cos(k * 0.5)); ptr.ty = H * (l[1] + 0.06 - 0.06 * Math.cos(k * 0.36)); } // no pointer: a slow lamp swing, so the shadows visibly travel
        const sweep = 1 - cubicOut(seg(t, 0, 2600)); // the light is still swinging in as the shadows land
        const tgx = ptr.tx + W * 0.22 * sweep, tgy = ptr.ty - H * 0.1 * sweep;
        const k = 1 - Math.pow(1 - 0.12, dt / 16.7);
        ptr.x = ptr.x ? lerp(ptr.x, tgx, k) : tgx; ptr.y = ptr.y ? lerp(ptr.y, tgy, k) : tgy;
      } else { ptr.x = W * l[0]; ptr.y = H * l[1]; }
      const lampOn = reduced ? 1 : cubicOut(seg(t, 150, 1200));
      setT(pool, `translate3d(${ptr.x.toFixed(1)}px,${ptr.y.toFixed(1)}px,0)`); setO(pool, lampOn);

      // parallax unit: pointer offset from the stage centre
      const nx = reduced || phone ? 0 : (ptr.x - W / 2) / (W / 2), ny = reduced || phone ? 0 : (ptr.y - H / 2) / (H / 2);

      // camera
      const cams = (phone && opts.cameraPhone) || opts.camera || [{ x: 0.58, y: 0.22, scale: 1.7, to: [0.5, 0.42] }, { x: 0.73, y: 0.78, scale: 1.45, to: [0.45, 0.5] }];
      const k1 = camKey(cams[0]), k2 = camKey(cams[1] || cams[0]);
      const ePush = inOut(seg(p, ...B.push)), ePan = inOut(seg(p, ...B.pan));
      let s = lerp(lerp(1, k1.s, ePush), k2.s, ePan), tx = lerp(lerp(0, k1.tx, ePush), k2.tx, ePan), ty = lerp(lerp(0, k1.ty, ePush), k2.ty, ePan);
      // the push never stops dead: it keeps drifting in until the material has covered the subject (one move)
      { const last = cams[cams.length - 1], dr = 1 + (opts.drift ?? 0.1) * seg(p, B.push[1], B.open[1]), fx = W * last.to[0], fy = H * last.to[1]; tx = fx + dr * (S.x + tx - fx) - S.x; ty = fy + dr * (S.y + ty - fy) - S.y; s *= dr; }
      const eOpen = inOut(seg(p, ...B.open));
      // opening settle: from 3.5% larger, about the box centre
      const settle = 1 + 0.035 * (1 - expoOut(seg(t, 0, 1700)));
      { const cx = S.x + tx + (s * S.w) / 2, cy = S.y + ty + (s * S.h) / 2; tx = cx + settle * (S.x + tx - cx) - S.x; ty = cy + settle * (S.y + ty - cy) - S.y; s *= settle; }
      // the cut-out ends where the photograph ended: never let its bottom edge rise into view
      if (opts.bleedBottom !== false) ty = Math.max(ty, H + 2 - S.y - s * S.h + ny * 8);
      // as the material rises over it the subject lifts a little slower (depth), then the hero stops drawing
      const subTx = tx - nx * 14, subTy = ty - ny * 8 - (reduced ? 0 : H * 0.14 * eOpen);
      { const v = !reduced && !thumb && eOpen >= 1 ? 'hidden' : ''; if (hero.style.visibility !== v) hero.style.visibility = v; }
      const subT = `translate3d(${subTx.toFixed(2)}px,${subTy.toFixed(2)}px,0) scale(${s.toFixed(4)})`;
      setT(subject, subT); if (recolour) setT(mask, subT);
      // the subject fades up with the lamp instead of popping in on its first frame
      if (!reduced) { const so = cubicOut(seg(t, 0, 650)); if (so < 1 || subject._o !== 'o1.000') setO(subject, so); }

      // shadow direction: from the light through the subject's centre
      const cx = S.x + subTx + (s * S.w) / 2, cy = S.y + subTy + (s * S.h) * 0.35;
      let dx = cx - ptr.x, dy = cy - ptr.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      const reach = Math.min(1, dl / (W * 0.6));
      const castMag = (phone ? W * 0.035 : W * (0.026 + 0.02 * reach)) * lampOn * s * (0.4 + 0.6 * (reduced ? 1 : cubicOut(seg(tt, SHADOW_IN, SHADOW_IN + 900))));
      { const k = 1.035, ccx = S.x + subTx + (s * S.w) / 2, ccy = S.y + subTy + (s * S.h) / 2; const ctx_ = ccx + k * (S.x + subTx - ccx) - S.x + dx * castMag + CM * (1 - s * k), cty = ccy + k * (S.y + subTy - ccy) - S.y + dy * castMag + CM * (1 - s * k); setT(castEl, `translate3d(${ctx_.toFixed(2)}px,${cty.toFixed(2)}px,0) scale(${(s * k).toFixed(4)})`); }
      // shadows land once the type has unfolded: nothing heavy is composited during the opening
      const shadowOn = reduced ? 1 : cubicOut(seg(tt, SHADOW_IN, SHADOW_IN + 900));
      const castO = castReady() ? castK * lampOn * shadowOn : 0;
      setO(castEl, castO); setV(castEl, castO > 0);

      // lines
      const eDrop = cubicOut(seg(p, ...B.drop));
      const eClose = seg(p, ...B.close);
      const lineFade = 1 - seg(p, lerp(B.close[0], B.close[1], 0.3), lerp(B.close[0], B.close[1], 0.7)); // gone before the letters are slivers
      const openAngle = (delay) => (i, n) => {
        const o = reduced ? 1 : expoOut(seg(tt, delay + i * 45, delay + i * 45 + 1000));
        const c = inOut(seg(eClose, ((n - 1 - i) / n) * 0.45, ((n - 1 - i) / n) * 0.45 + 0.55));
        return FOLD * Math.max(1 - o, c);
      };
      foldLine(back, openAngle(90));
      foldLine(front, openAngle(320));
      const recede = 1 - 0.06 * ePush;
      const bx = -nx * 6, by = -ny * 4;
      const backT = `translate3d(${bx.toFixed(2)}px,${by.toFixed(2)}px,0) scale(${recede.toFixed(4)})`;
      setT(backEl, backT); setO(backEl, lineFade);
      const shB = fs * 0.022 * lampOn * shadowOn;
      setT(backShadowEl, `translate3d(${(bx + dx * shB).toFixed(2)}px,${(by + dy * shB).toFixed(2)}px,0) scale(${recede.toFixed(4)})`); { const o = lampOn * shadowOn * lineFade; setO(backShadowEl, o); setV(backShadowEl, o > 0); }
      const depth = lerp(26, 6, eDrop), fsc = recede * (1 - 0.03 * eDrop);
      const fx = -nx * depth, fy = -ny * depth * 0.6;
      const frontT = `translate3d(${fx.toFixed(2)}px,${fy.toFixed(2)}px,0) scale(${fsc.toFixed(4)})`;
      setT(frontEl, frontT); setT(ghostEl, frontT);
      setO(frontEl, 1 - eDrop); { const o = p > 0.02 ? lineFade : 0; setO(ghostEl, o); setV(ghostEl, o > 0); }
      const shF = fs * 0.065 * lampOn * shadowOn * (1 - eDrop);
      setT(frontShadowEl, `translate3d(${(fx + dx * shF).toFixed(2)}px,${(fy + dy * shF).toFixed(2)}px,0) scale(${fsc.toFixed(4)})`); { const o = lampOn * shadowOn * (1 - eDrop); setO(frontShadowEl, o); setV(frontShadowEl, o > 0); }
      // the recoloured copy lives inside the subject's (transformed) box: invert that transform
      if (recolour) { const X = (frontPos.x + fx - S.x - subTx) / s, Y = (frontPos.y + fy - S.y - subTy) / s; setT(maskEl, `translate3d(${X.toFixed(2)}px,${Y.toFixed(2)}px,0) scale(${(fsc / s).toFixed(4)})`); setO(maskEl, 1 - eDrop); }

      // corner copy that steps aside for the push-in
      const fadeOut = 1 - seg(p, 0.04, 0.12);
      fades.forEach((el) => { setO(el, fadeOut); const v = fadeOut > 0 ? '' : 'hidden'; if (el.style.visibility !== v) el.style.visibility = v; });
      // the header steps aside for the story and comes back with the closing
      // (a short time-based fade on a class, so a scroll-held frame never shows a half-faded header)
      if (bar) bar.classList.toggle('ch-away', !reduced && p > 0.1 && p < B.closing[0]);

      if (reduced) { if (!live) { live = true; root.classList.add('ch-live'); } return; }

      // notes
      notes.forEach((n) => {
        const win = (phone && n.winPhone) || n.win;
        const a = seg(p, win[0], win[0] + 0.015) * (1 - seg(p, win[1] - 0.02, win[1]));
        setO(n.li, a);
        const vis = a > 0 ? 'visible' : 'hidden';
        if (n.li.style.visibility !== vis) n.li.style.visibility = vis;
        if (a <= 0) return;
        const r = cubicOut(seg(p, win[0], win[0] + 0.02));
        const px = S.x + subTx + s * n.fx * S.w, py = S.y + subTy + s * n.fy * S.h;
        let lx, ly, ax, ay;
        if (phone || W < H) { lx = 0; ly = H - n.lh; ax = clamp(px, 20, W - 20); ay = ly; } // phone and portrait: a caption panel along the bottom edge
        else {
          const pad = Math.max(40, W * 0.05);
          const floor = n.side !== 'l' && R ? R.y - n.lh - 32 : H - n.lh - 60; // keep clear of the material thumbnail
          ly = clamp(py - 12, 90, floor);
          if (n.side === 'l') { lx = pad; ax = lx + n.lw + 16; } else { lx = W - pad - n.lw; ax = lx - 16; }
          ay = ly + 12;
        }
        const vx = px - ax, vy = py - ay, len = Math.hypot(vx, vy), ang = Math.atan2(vy, vx);
        setT(n.dot, `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) scale(${(0.4 + 0.6 * r).toFixed(3)})`);
        setT(n.leader, `translate3d(${ax.toFixed(1)}px,${ay.toFixed(1)}px,0) rotate(${ang.toFixed(4)}rad) scaleX(${(phone || W < H ? 0 : len * r).toFixed(1)})`); // the caption panel pairs with its marker by timing, not by a long hairline across the photo
        setT(n.label, `translate3d(${lx.toFixed(1)}px,${(ly + 10 * (1 - r)).toFixed(1)}px,0)`);
      });

      // the material window opens into the closing
      if (velvet && !R) {
        // the material rises from below like a cloth drawn up over the steel; its pattern lags a little behind its edge
        setT(velvet, `translate3d(0,${((1 - eOpen) * (H + 40)).toFixed(2)}px,0)`);
        const imgT = `translate3d(0,${(-(1 - eOpen) * H * 0.25).toFixed(2)}px,0) scale(1.1)`;
        setT(velvetImg, imgT); if (edgeImg) setT(edgeImg, imgT);
        // shown (below the stage) a little before it rises, so its layers are rastered before the first visible frame
        const pre = p > B.open[0] - 0.1;
        if (pleats) { const g = 1 - seg(eOpen, 0.5, 1); setO(pleats, g); setV(pleats, pre && g > 0); if (edgePleats) { setO(edgePleats, g); setV(edgePleats, pre && g > 0); } }
        setO(velvet, pre ? 1 : 0); setV(velvet, pre);
        if (velvetShade) { const so = shadeK * seg(p, B.closing[0] - 0.04, B.closing[0] + 0.04); setT(velvetShade, `translate3d(${ptr.x.toFixed(1)}px,${ptr.y.toFixed(1)}px,0)`); setO(velvetShade, so); setV(velvetShade, so > 0); }
      }
      if (R && velvet) {
        const e = eOpen;
        const rx = lerp(R.x, 0, e), ry = lerp(R.y, 0, e), rw = lerp(R.w, W, e), rh = lerp(R.h, H, e);
        const sx = rw / W, sy = rh / H;
        setT(velvet, `translate3d(${rx.toFixed(2)}px,${ry.toFixed(2)}px,0) scale(${sx.toFixed(5)},${sy.toFixed(5)})`);
        // inside the window the material keeps its aspect: a whole-cloth thumbnail that grows to full bleed
        const u = Math.max(sx, sy);
        setT(velvetImg, `scale(${(u / sx).toFixed(5)},${(u / sy).toFixed(5)})`);
        setO(velvet, reduced ? 0 : 1);
        thumbBits.forEach((el) => setO(el, 1 - seg(p, B.open[0], B.open[0] + 0.04)));
        setV(velvet, true);
        if (velvetShade) { setT(velvetShade, `translate3d(${(ptr.x / sx).toFixed(1)}px,${(ptr.y / sy).toFixed(1)}px,0)`); setO(velvetShade, shadeK * seg(p, B.closing[0] - 0.04, B.closing[0] + 0.04)); }
      }
      if (closing && !reduced) {
        const a = seg(p, B.closing[0], B.closing[0] + 0.03);
        setO(closing, a); closing.style.visibility = a > 0 ? 'visible' : 'hidden';
        // a scroll-held frame must never be a half-folded word: the closing words rise into place instead
        if (closingT) closingT.lines.forEach((L, li) => { const e = cubicOut(seg(p, B.closing[0] + li * 0.008, B.closing[0] + li * 0.008 + 0.04)); setT(L.el, e >= 1 ? 'none' : `translate3d(0,${((1 - e) * 0.5).toFixed(3)}em,0)`); setO(L.el, e); });
      }

      if (!live && (reduced || textT0)) { live = true; root.classList.add('ch-live'); }
      if (!reduced && visible) raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (!raf && ready) raf = requestAnimationFrame(frame); };

    // ---------- lifecycle ----------
    // the opening starts once the subject is decoded, so no image decode lands inside it
    let imgOk = false;
    const imgDone = () => { if (imgOk) return; imgOk = true; if (visible) start(); };
    (subject.decode ? subject.decode() : Promise.resolve()).then(imgDone, imgDone); setTimeout(imgDone, 900);
    const start = () => {
      if (ready || !imgOk || !measure()) return;
      ready = true; t0 = performance.now();
      // the material layer stays display:none until the story needs it; fetch and decode its image once the opening has settled
      if (velvetImg) setTimeout(() => { const m = /url\(["']?([^"')]+)/.exec(getComputedStyle(velvetImg).backgroundImage || ''); if (m) { const im = new Image(); im.src = m[1]; if (im.decode) im.decode().catch(() => {}); } }, SHADOW_IN + 1400);
      if (fontsOk) textT0 = t0;
      kick();
    };
    const fontsReady = () => Promise.race([document.fonts ? document.fonts.load(`${getComputedStyle(root).getPropertyValue('--p-display-weight') || 800} 100px ${getComputedStyle(backEl).fontFamily}`).then(() => document.fonts.ready) : Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]);
    let fontsOk = false;
    fontsReady().then(() => { fontsOk = true; if (ready) { measure(); textT0 = performance.now(); kick(); } else if (visible) start(); });
    const onFonts = () => { if (ready) { measure(); kick(); } };
    if (document.fonts) document.fonts.addEventListener('loadingdone', onFonts);
    if (!castReady()) cast.addEventListener('load', () => { if (ready) measure(); kick(); }, { once: true });

    // a page mounted hidden (0×0 frame, background tab) gets its first real size here: re-check visibility too
    const onScreen = () => { const r = stage.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
    const ro = new ResizeObserver(() => { if (!visible && onScreen()) visible = true; if (ready) { measure(); kick(); } else if (visible) start(); });
    ro.observe(stage);
    const io = new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting) && stage.clientWidth > 0; if (visible) { if (!ready) start(); kick(); } }, { threshold: 0 });
    io.observe(stage);
    // the theme can change after load (a toggle, or a host that sets html[data-theme]): repaint the lamps and the shadow
    const mo = new MutationObserver(() => { lampKey = ''; castKey = ''; if (ready) { measure(); kick(); } });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    const onScroll = () => kick();
    addEventListener('scroll', onScroll, { passive: true });
    const onMove = (e) => {
      if (reduced || e.pointerType === 'touch') return;
      const r = stage.getBoundingClientRect();
      ptr.tx = e.clientX - r.left; ptr.ty = e.clientY - r.top; ptr.has = true; ptr.last = performance.now();
      kick();
    };
    stage.addEventListener('pointermove', onMove);
    return { destroy() { ro.disconnect(); io.disconnect(); mo.disconnect(); removeEventListener('scroll', onScroll); stage.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); if (document.fonts) document.fonts.removeEventListener('loadingdone', onFonts); probe.remove(); } };
  }
  window.initCutoutHeadline = initCutoutHeadline;
})();

/* Quote wall. One quote at a time, set large beside its photo; a stack of proofs lists the phrases each quote
   is remembered by, numbered like galleys. The reader pulls a proof (click a slip, arrow keys, "Next proof",
   or a sideways swipe on the bed) and an ink roller is run down the bed: it drops onto the paper, squashes
   under pressure, turns as it travels and lifts off at the foot. Behind it the new sheet is printed; the
   fresh ink is over-dense and wet for a hand's width and settles to its final density, and a faint offset
   of the previous sheet rides on the fresh print and fades. Below the roller the old sheet is untouched, so
   the two are never on the page at full strength in the same place. Then the editor's blue pencil draws
   under the pulled words, across line breaks, and circles the galley number. Nothing advances on its own.
   Mount-safe: the opening waits for first visibility and the fonts (at most 1.4 s); every roll measures the
   bed when it starts, never at load. Reduced motion: no roller, the chosen sheet swaps instantly, marks drawn. */
(() => {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const LOOP = 'M31 5.5C17 3.5 4.5 9 4 19.5c-.4 9.6 11 16.5 24.5 15.4C40.7 34 46.2 25.6 44.6 16.4 43 7.5 31.8 3.6 19.5 7';
  window.initQuoteWall = function (opts = {}) {
    const root = opts.root || document.querySelector('.qw');
    if (!root) return { destroy() {} };
    const ac = new AbortController();
    const on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { ...o, signal: ac.signal });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const bed = root.querySelector('.qw-bed');
    const sheets = [...root.querySelectorAll('.qw-sheet')];
    const proofs = [...root.querySelectorAll('.qw-proof')];
    const stack = root.querySelector('.qw-stack');
    const roller = root.querySelector('.qw-roller');
    const nextBtn = root.querySelector('.qw-next');
    const countN = root.querySelector('.qw-count-n');
    if (!bed || !sheets.length) return { destroy() {} };

    let active = Math.max(0, Math.min(sheets.length - 1, opts.start | 0));
    let opened = false, fontsReady = !document.fonts, inView = false;
    let anims = [], rollToken = 0, fontTimer = 0, markRaf = 0;

    root.classList.add('qw-js');
    const tok = (name, fallback) => getComputedStyle(root).getPropertyValue(name).trim() || fallback;
    const ms = (v, f) => { const n = parseFloat(v); return Number.isFinite(n) ? (/ms$/.test(v) || !/s$/.test(v) ? n : n * 1000) : f; };
    const maskProp = CSS.supports('mask-position', '0 0') ? 'mask' : 'webkitMask';

    // The roller's parts: the wet band it leaves behind, and the body (cylinder + end caps) that squashes.
    let wet = null, wetBox = null, body = null, cyl = null;
    const WET = 150;
    if (roller) {
      roller.textContent = '';
      wetBox = document.createElement('div'); wetBox.className = 'qw-wetbox'; wetBox.setAttribute('aria-hidden', 'true');
      bed.insertBefore(wetBox, roller); // clipped to the bed, so the wet band never shows above it
      wet = wetBox.appendChild(document.createElement('div')); wet.className = 'qw-wet';
      body = roller.appendChild(document.createElement('div')); body.className = 'qw-roller-body';
      cyl = body.appendChild(document.createElement('div')); cyl.className = 'qw-roller-cyl';
    }
    // The blue-pencil loop round each galley number (drawn when that proof is pulled).
    proofs.forEach((p) => {
      const no = p.querySelector('.qw-proof-no');
      if (!no || no.querySelector('svg')) return;
      const svg = document.createElementNS(SVGNS, 'svg');
      svg.setAttribute('viewBox', '0 0 48 40'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'qw-loop');
      const path = document.createElementNS(SVGNS, 'path');
      path.setAttribute('d', LOOP); path.setAttribute('pathLength', '1');
      svg.appendChild(path); no.appendChild(svg);
    });

    function setProofs(i) {
      proofs.forEach((p, pi) => {
        const on = pi === i;
        if (on) p.setAttribute('aria-current', 'true'); else p.removeAttribute('aria-current');
        p.classList.toggle('qw-is-on', on);
      });
      if (countN) countN.textContent = String(i + 1);
    }
    // Final state: only sheet i shown, unclipped, its mark drawn (or drawing).
    function settle(i, { draw = false } = {}) {
      sheets.forEach((s, si) => {
        s.classList.toggle('qw-is-on', si === i);
        s.classList.remove('qw-is-off', 'qw-drawing');
        if (si !== i) s.classList.remove('qw-marked');
        s.style.clipPath = ''; s.style[maskProp + 'Image'] = ''; s.style[maskProp + 'Size'] = ''; s.style[maskProp + 'Repeat'] = '';
        s.setAttribute('aria-hidden', si === i ? 'false' : 'true');
      });
      root.classList.remove('qw-rolling');
      const s = sheets[i];
      if (!draw || reduce.matches) { s.classList.add('qw-marked'); root.classList.add('qw-looped'); return; }
      // Draw the marks: start from 0 with the transition on, then grow on the next frame.
      s.classList.remove('qw-marked'); s.classList.add('qw-drawing'); root.classList.remove('qw-looped');
      cancelAnimationFrame(markRaf);
      markRaf = requestAnimationFrame(() => { markRaf = requestAnimationFrame(() => { s.classList.add('qw-marked'); root.classList.add('qw-looped'); }); });
    }
    // One clock for every part of the roll: a single rAF loop writes the clip, the mask, the roller and the wet band
    // in the same frame, so the seam can never drift between a compositor animation and a main-thread one.
    function bezier(str) {
      const m = /cubic-bezier\(([^)]+)\)/.exec(str || '');
      const [x1, y1, x2, y2] = m ? m[1].split(',').map(Number) : [.45, 0, .35, 1];
      const B = (u, a, b) => 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
      return (t) => { let lo = 0, hi = 1, u = t; for (let k = 0; k < 22; k++) { u = (lo + hi) / 2; if (B(u, x1, x2) < t) lo = u; else hi = u; } return B(u, y1, y2); };
    }
    let raf = 0, rolling = false;
    function stopAnims() {
      cancelAnimationFrame(raf); raf = 0; rolling = false;
      for (const a of anims) a.cancel(); anims = [];
      if (roller) { roller.style.transform = ''; wet.style.transform = ''; cyl.style.backgroundPosition = ''; }
    }

    // The roll. The roller's top edge r runs from -h (above the bed) to H (below it).
    // New sheet: shown above r (clip). Old sheet: on top, fully opaque from r down; above r a faint offset of it
    // (--p-offset) fades out over Z px (mask). Roller body: drops, squashes, rolls, lifts (keyframes on the roll's time).
    function roll(from, to) {
      const token = ++rollToken;
      stopAnims();
      const H = Math.ceil(bed.getBoundingClientRect().height), h = roller ? roller.offsetHeight : 30;
      const dur = Math.round(Math.min(1.3, Math.max(.85, H / 560)) * ms(tok('--p-roll-ms', '1100ms'), 1100));
      const ease = bezier(tok('--p-roll-ease', 'cubic-bezier(.45,0,.35,1)'));
      const hasOld = from !== null && from !== to;
      sheets.forEach((s, si) => {
        s.classList.toggle('qw-is-on', si === to); s.classList.toggle('qw-is-off', hasOld && si === from);
        s.classList.remove('qw-drawing'); if (si !== from) s.classList.remove('qw-marked');
        s.setAttribute('aria-hidden', si === to ? 'false' : 'true');
      });
      root.classList.remove('qw-looped');
      const neu = sheets[to], old = hasOld ? sheets[from] : null;
      const Z = Math.round(Math.max(70, Math.min(130, H * .24)));
      if (old) {
        const off = Math.max(0, Math.min(.3, parseFloat(tok('--p-offset', '.05')) || 0));
        old.style[maskProp + 'Image'] = `linear-gradient(to bottom, rgb(0 0 0 / 0) 0px, rgb(0 0 0 / ${off}) ${Z}px, #000 ${Z}px, #000 100%)`;
        old.style[maskProp + 'Size'] = `100% ${Z + H + 2 * h}px`;
        old.style[maskProp + 'Repeat'] = 'no-repeat';
      }
      const place = (e) => {
        const r = -h + (H + h) * e;
        neu.style.clipPath = `inset(0px 0px ${Math.max(0, H - r).toFixed(1)}px 0px)`;
        if (old) old.style[maskProp + 'Position'] = `0px ${(r - Z).toFixed(1)}px`;
        if (roller) {
          roller.style.transform = `translateY(${r.toFixed(1)}px)`;
          wet.style.transform = `translateY(${(r - WET).toFixed(1)}px)`;
          cyl.style.backgroundPosition = `0px ${(r + h).toFixed(1)}px, 0 0, 0 0`; // the cylinder turns with the distance rolled
        }
      };
      place(0);
      root.classList.add('qw-rolling');
      rolling = true;
      if (roller) {
        // Pressure: in the air → contact squash → working pressure → release → lift.
        anims.push(body.animate([
          { offset: 0, opacity: 0, transform: 'translateY(-12px) scale(1.035, 1.14)' },
          { offset: .06, opacity: 1, transform: 'translateY(0) scale(1.006, .8)' },
          { offset: .14, transform: 'translateY(0) scale(1, .93)' },
          { offset: .86, transform: 'translateY(0) scale(1, .93)' },
          { offset: .94, opacity: 1, transform: 'translateY(0) scale(1.004, 1)' },
          { offset: 1, opacity: 0, transform: 'translateY(-6px) scale(1.03, 1.12)' },
        ], { duration: dur, easing: 'linear', fill: 'both' }));
      }
      const t0 = performance.now();
      const frame = (now) => {
        if (token !== rollToken) return;
        const t = Math.min(1, Math.max(0, (now - t0) / dur));
        place(ease(t));
        if (t < 1) { raf = requestAnimationFrame(frame); return; }
        stopAnims(); settle(to, { draw: true });
      };
      raf = requestAnimationFrame(frame);
    }

    function select(i, { user = true } = {}) {
      i = (i + sheets.length) % sheets.length;
      if (i === active && opened) return;
      const prev = active;
      active = i;
      setProofs(i);
      bed.setAttribute('aria-live', user ? 'polite' : 'off');
      if (!opened) return;
      if (reduce.matches) { stopAnims(); settle(i); return; }
      // A pull during a roll: the roll in progress lands at once, then the new one starts from a clean page.
      if (rolling) { rollToken++; stopAnims(); settle(prev); }
      roll(prev, i);
    }

    // The opening: the roller prints the first sheet onto the blank bed.
    function open() {
      if (opened || !inView || !fontsReady || !bed.getBoundingClientRect().width) return;
      opened = true;
      root.classList.add('qw-opened');
      if (reduce.matches) settle(active);
      else roll(null, active);
    }

    proofs.forEach((p, pi) => on(p, 'click', () => select(pi)));
    if (nextBtn) on(nextBtn, 'click', () => select(active + 1));
    if (stack) on(stack, 'keydown', (e) => {
      const k = e.key; let n = null;
      if (k === 'ArrowDown' || k === 'ArrowRight') n = active + 1;
      else if (k === 'ArrowUp' || k === 'ArrowLeft') n = active - 1;
      else if (k === 'Home') n = 0; else if (k === 'End') n = proofs.length - 1;
      if (n === null) return;
      e.preventDefault();
      n = (n + proofs.length) % proofs.length;
      select(n);
      proofs[n].focus({ preventScroll: true });
    });
    // A sideways swipe on the bed pulls the next (or previous) proof; vertical scrolling stays the page's.
    let sx = 0, sy = 0, sid = null;
    on(bed, 'pointerdown', (e) => { if (e.pointerType === 'mouse') return; sid = e.pointerId; sx = e.clientX; sy = e.clientY; });
    on(bed, 'pointerup', (e) => {
      if (e.pointerId !== sid) return; sid = null;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) select(active + (dx < 0 ? 1 : -1));
    });
    on(bed, 'pointercancel', () => { sid = null; });
    on(reduce, 'change', () => { if (reduce.matches && opened) { rollToken++; stopAnims(); settle(active); } });

    // A resize mid-roll would leave clips measured at the old height: land the roll.
    let lastW = 0;
    const ro = new ResizeObserver(() => {
      const w = Math.round(bed.getBoundingClientRect().width);
      if (w === lastW) return;
      lastW = w;
      if (rolling && opened) { rollToken++; stopAnims(); settle(active); }
      open();
    });
    ro.observe(bed);
    if (document.fonts) {
      const fontsGo = () => { if (ac.signal.aborted || fontsReady) return; fontsReady = true; open(); };
      document.fonts.ready.then(fontsGo);
      fontTimer = setTimeout(fontsGo, 1400);
    }
    const io = new IntersectionObserver((es) => {
      for (const e of es) inView = e.isIntersecting && e.boundingClientRect.width > 0;
      if (inView) open();
    }, { threshold: 0.2 });
    io.observe(bed);

    setProofs(active);
    sheets.forEach((s, si) => s.setAttribute('aria-hidden', si === active ? 'false' : 'true'));

    return {
      select: (i) => select(i),
      destroy() {
        rollToken++; stopAnims(); cancelAnimationFrame(markRaf); clearTimeout(fontTimer); ro.disconnect(); io.disconnect(); ac.abort();
        sheets.forEach((s) => { s.style.clipPath = ''; s.style[maskProp + 'Image'] = ''; s.style[maskProp + 'Size'] = ''; s.style[maskProp + 'Repeat'] = ''; });
        root.querySelectorAll('.qw-loop').forEach((l) => l.remove());
        if (roller) roller.textContent = '';
        if (wetBox) wetBox.remove();
        root.classList.remove('qw-js', 'qw-opened', 'qw-rolling', 'qw-looped');
      },
    };
  };
})();

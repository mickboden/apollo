/* Kinetic poster — window.initKineticPoster(opts) → { destroy(), play(), pause(), seek(s), loopSeconds() }.
   One word is stacked in N voices. Every frame, each letter's width and each voice's height are shared out of a fixed
   measure (the stage never grows or shrinks), so the type always fills the sheet exactly; a lens (Gaussian weight)
   decides who gets the room. The lens walks the letters as a ping-pong pattern, each voice trailing the one above;
   the lead voice plays the same pattern one cycle faster per loop, so it drifts out of step and lands back in unison
   exactly when the loop wraps (seamless). The wrap is a beat you see: over the last --p-unison-in beats the stagger
   folds to zero so every voice falls into step on one letter; on the downbeat the whole stack snaps flat together
   (lens off, equal voices) and takes the fast voice's colour, holds --p-unison-hold beats, then lets go: the voices
   trail apart again and flip back to their own ink one by one on the stagger (hard colour steps, never a mix). All of it is a pure function of loop time, so it lands the same on every cycle. Width comes from the face first: each letter takes the nearest step of the
   display face's width axis (font-stretch keyword steps, set only when the step changes) and scale only covers the
   rest, never past --p-distort either way; row heights and letter widths are shared out with bounds (water-fill) so
   no letter is squashed into a lozenge or a hairline. The pointer takes over the lens; voice one springs to it and
   every voice springs to the one above (an underdamped chain), so the stack whips and overshoots. Transform only
   per frame (translate + scale per row/letter), plus a font-stretch step now and then.
   Mount-safe: nothing measured at 0×0 (ResizeObserver re-measures), the opening and the loop start on first
   visibility, frames run only while visible, reduced motion shows one composed still (pointer still bends it),
   destroy() removes every listener, observer, timer and frame. */
(() => {
  const STRETCH = [['ultra-condensed', 50], ['extra-condensed', 62.5], ['condensed', 75], ['semi-condensed', 87.5], ['normal', 100],
    ['semi-expanded', 112.5], ['expanded', 125], ['extra-expanded', 150], ['ultra-expanded', 200]];
  const nearStretch = (v) => {
    const n = parseFloat(v);
    if (!Number.isFinite(n)) return STRETCH.some((s) => s[0] === v) ? v : 'normal';
    return STRETCH.reduce((a, b) => (Math.abs(b[1] - n) < Math.abs(a[1] - n) ? b : a))[0];
  };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const lcm = (a, b) => (a / gcd(a, b)) * b;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const num = (cs, name, d) => { const v = parseFloat(cs.getPropertyValue(name)); return Number.isFinite(v) ? v : d; };

  window.initKineticPoster = function (opts = {}) {
    const root = opts.root || document.querySelector('.kp');
    const stage = root && root.querySelector('.kp-stage');
    if (!root || !stage) return { destroy() {}, play() {}, pause() {} };
    const ac = new AbortController();
    const on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { ...o, signal: ac.signal });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const word = Array.from(String(opts.word || stage.dataset.word || 'PHASE').toUpperCase());
    const L = word.length;
    const btn = root.querySelector('.kp-play');
    const btnLabel = root.querySelector('.kp-play-label');
    const countText = root.querySelector('.kp-count-text');
    const trackFill = root.querySelector('.kp-track-fill');
    const loopSlots = root.querySelectorAll('[data-kp-loop]');

    let raf = 0, visible = false, docHidden = document.hidden, destroyed = false;
    let fontsReady = false, measured = false, started = false;
    let W = 0, H = 0, F = 200, capH = 140, rowGap = 0, letterGap = 0;
    let R = 0, lead = 0, rowEls = [], glyphEls = [], ink = [], steps = [], baseStep = 0, sumMin = 1, sumMax = 1;
    let gStep = [];
    let cfg = {};
    let N = 40, P = 8, Pv = 10, loopS = 16;
    let clock = 0, openT = 0, last = 0;
    let playing = !reduce.matches;
    // pointer lens
    let pActive = false, pX = 0, pY = 0, mix = 0, followY = 0;
    let followX = [], velX = [], velY = 0;
    let lastCount = '', lastHit = -1, rowHit = [];
    let Nt = 48, hold = 0, uIn = 4, uOut = 4;

    function readCfg() {
      const cs = getComputedStyle(root);
      cfg = {
        rows: Math.round(clamp(num(cs, '--p-rows', 6), 1, 12)),
        beat: Math.max(0.12, num(cs, '--p-beat', 420) / 1000),
        bar: Math.max(1, Math.round(num(cs, '--p-bar', 4))),
        snap: num(cs, '--p-snap', 1) >= 0.5,
        snapDur: clamp(num(cs, '--p-snap-dur', 0.42), 0.1, 1),
        stagger: num(cs, '--p-stagger', 0.5),
        lensX: num(cs, '--p-lens-x', 3), lensY: num(cs, '--p-lens-y', 2.4),
        sigX: Math.max(0.2, num(cs, '--p-lens-width', 0.6)), sigY: Math.max(0.2, num(cs, '--p-lens-height', 0.7)),
        loopMin: Math.max(4, num(cs, '--p-loop-min', 14)),
        dWide: clamp(num(cs, '--p-distort-wide', 2.2), 1.05, 4),
        dNarrow: clamp(num(cs, '--p-distort-narrow', 1.7), 1.05, 4),
        wMin: num(cs, '--p-wdth-min', 100), wMax: num(cs, '--p-wdth-max', 100),
        leadSwing: Math.max(0, num(cs, '--p-lead-swing', 1)), leadLift: Math.max(0, num(cs, '--p-lead-lift', 0)),
        topCalm: clamp(num(cs, '--p-top-calm', 0), 0, 1),
        whipHz: clamp(num(cs, '--p-whip-hz', 2.2), 0.3, 8), whipDamp: clamp(num(cs, '--p-whip-damp', 0.55), 0.1, 1.5),
        uHold: clamp(num(cs, '--p-unison-hold', 2), 0, 16), uIn: Math.max(0.5, num(cs, '--p-unison-in', 4)),
        uOut: Math.max(0.5, num(cs, '--p-unison-out', 4)), uSnap: clamp(num(cs, '--p-unison-snap', 90), 0, 600) / 1000,
      };
      const ss = getComputedStyle(stage);
      rowGap = parseFloat(ss.rowGap) || 0;
      letterGap = parseFloat(ss.columnGap) || 0;
      // the loop: the shortest whole number of horizontal and vertical cycles above loopMin
      P = Math.max(1, 2 * (L - 1));
      Pv = Math.max(1, 2 * (cfg.rows - 1)) * cfg.bar;
      const base = lcm(P, Pv);
      N = base * Math.max(1, Math.ceil(cfg.loopMin / (base * cfg.beat)));
      // the unison: a held downbeat added to the loop, and the beats over which the stagger folds and unfolds
      // (never faster than the voices can travel forward, so nobody steps backwards while falling behind again)
      hold = cfg.uHold;
      const lag = Math.max(0, (cfg.rows - 1) * cfg.stagger);
      uIn = Math.min(N * 0.3, Math.max(cfg.uIn, lag * 1.6));
      uOut = Math.min(N * 0.3, Math.max(cfg.uOut, lag * 1.6));
      Nt = N + hold;
      loopS = Nt * cfg.beat;
      const txt = String(Math.round(loopS));
      loopSlots.forEach((el) => { if (el.textContent !== txt) el.textContent = txt; });
    }

    function build() {
      if (R === cfg.rows && rowEls.length) return;
      R = cfg.rows;
      stage.textContent = '';
      rowEls = []; glyphEls = []; rowHit = [];
      const want = parseInt(stage.dataset.lead, 10);
      lead = clamp(Number.isFinite(want) ? want : Math.floor(R / 2), 0, R - 1);
      if (R > 1 && lead === R - 1 && R < 5) lead = R - 2; // a short stack keeps the lead inside
      const frag = document.createDocumentFragment();
      for (let i = 0; i < R; i++) {
        const row = document.createElement('div');
        row.className = 'kp-row' + (i === lead && R > 1 ? ' kp-row--lead' : '');
        const gs = [];
        for (let j = 0; j < L; j++) {
          const s = document.createElement('span');
          s.className = 'kp-glyph';
          s.textContent = word[j];
          row.appendChild(s); gs.push(s);
        }
        frag.appendChild(row); rowEls.push(row); glyphEls.push(gs);
      }
      const probe = document.createElement('span');
      probe.className = 'kp-probe';
      probe.textContent = 'H';
      probe.appendChild(document.createElement('i'));
      frag.appendChild(probe);
      stage.appendChild(frag);
      followX = new Array(R).fill((L - 1) / 2);
      velX = new Array(R).fill(0);
      gStep = glyphEls.map((gs) => gs.map(() => -1));
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    function measure() {
      const r = stage.getBoundingClientRect();
      W = r.width; H = r.height;
      if (W < 4 || H < 4 || !glyphEls.length) return false;
      const probe = stage.querySelector('.kp-probe');
      const cs = getComputedStyle(probe);
      F = parseFloat(cs.fontSize) || 200;
      // the width steps this face is asked to use (CSS font-stretch keyword steps inside --p-wdth-min..max)
      const lo = Math.min(cfg.wMin, cfg.wMax), hi = Math.max(cfg.wMin, cfg.wMax);
      const want = STRETCH.filter((st) => st[1] >= lo - 0.01 && st[1] <= hi + 0.01);
      const base0 = parseFloat(cs.fontStretch) || 100;
      const useCtxStretch = 'fontStretch' in ctx;
      const measureStep = (st) => {
        ctx.font = `${cs.fontWeight} ${st[0]} ${F}px ${cs.fontFamily}`;
        if (useCtxStretch) ctx.fontStretch = st[0];
        return word.map((ch) => {
          const m = ctx.measureText(ch);
          const left = -(m.actualBoundingBoxLeft || 0);
          const right = m.actualBoundingBoxRight || m.width;
          return { left, w: Math.max(1, right - left) };
        });
      };
      steps = []; ink = [];
      for (const st of (want.length ? want : [STRETCH.find((x) => x[0] === nearStretch(base0))])) {
        const m = measureStep(st);
        // a face without that width gives the same ink as its neighbour: keep only steps that really change the letters
        const prev = ink[ink.length - 1];
        if (prev && m.every((g, j) => Math.abs(g.w - prev[j].w) < 0.5)) continue;
        steps.push(st); ink.push(m);
      }
      baseStep = steps.reduce((b, st, k) => (Math.abs(st[1] - base0) < Math.abs(steps[b][1] - base0) ? k : b), 0);
      sumMin = ink[0].reduce((a, g) => a + g.w, 0);
      sumMax = ink[ink.length - 1].reduce((a, g) => a + g.w, 0);
      ctx.font = `${cs.fontWeight} ${F}px ${cs.fontFamily}`;
      const mH = ctx.measureText('H');
      capH = mH.actualBoundingBoxAscent || F * 0.7;
      const base = probe.querySelector('i').offsetTop;
      const capTop = base - capH;
      for (const gs of glyphEls) for (const g of gs) g.style.top = `${-capTop}px`;
      gStep = glyphEls.map((gs) => gs.map(() => -1));
      measured = true;
      stage.classList.add('kp-is-ready');
      return true;
    }

    // ---- the score
    const tri = (k) => { const m = ((k % P) + P) % P; return m <= L - 1 ? m : P - m; };
    function lensX(u) {
      if (L < 2) return 0;
      if (cfg.snap) {
        const k = Math.floor(u), f = u - k;
        const a = tri(k), b = tri(k + 1);
        return a + (b - a) * easeInOut(clamp(f / cfg.snapDur, 0, 1));
      }
      return (L - 1) * (0.5 - 0.5 * Math.cos((Math.PI * u) / (L - 1)));
    }
    function lensY(s) {
      if (R < 2) return 0;
      const bars = s / cfg.bar, PvB = 2 * (R - 1);
      if (cfg.snap) {
        const k = Math.floor(bars), f = bars - k;
        const t = (q) => { const m = ((q % PvB) + PvB) % PvB; return m <= R - 1 ? m : PvB - m; };
        const a = t(k), b = t(k + 1);
        return a + (b - a) * easeInOut(clamp((f * cfg.bar) / (cfg.snapDur * 2.2), 0, 1));
      }
      return (R - 1) * (0.5 - 0.5 * Math.cos((Math.PI * bars) / (R - 1)));
    }
    const bump = (d, sig) => Math.exp(-(d * d) / (2 * sig * sig));

    // reduced motion: one composed still (all voices in, the lens on a diagonal through the middle)
    const stillBeat = () => (L - 1) / 2 + ((R - 1) * cfg.stagger) / 2 + 0.999;
    // where the score starts: just past the unison (the opening is its own entrance)
    const restBeat = () => hold + uOut;

    // share `total` out in proportion to wt[], each part held inside [lo, hi] (water-fill); if the bounds cannot
    // hold the total, the bounds themselves are scaled so the measure still closes exactly
    const fixed = [];
    function share(total, wt, lo, hi, out, n) {
      let sLo = 0, sHi = 0;
      for (let k = 0; k < n; k++) { sLo += lo[k]; sHi += hi[k]; }
      if (sLo >= total) { for (let k = 0; k < n; k++) out[k] = (total * lo[k]) / sLo; return; }
      if (sHi <= total) { for (let k = 0; k < n; k++) out[k] = (total * hi[k]) / sHi; return; }
      for (let k = 0; k < n; k++) fixed[k] = false;
      for (let pass = 0; pass <= n; pass++) {
        let rest = total, wsum = 0;
        for (let k = 0; k < n; k++) { if (fixed[k]) rest -= out[k]; else wsum += wt[k]; }
        let changed = false;
        for (let k = 0; k < n; k++) {
          if (fixed[k]) continue;
          const v = wsum > 0 ? (rest * wt[k]) / wsum : rest / n;
          if (v < lo[k]) { out[k] = lo[k]; fixed[k] = true; changed = true; }
          else if (v > hi[k]) { out[k] = hi[k]; fixed[k] = true; changed = true; }
          else out[k] = v;
        }
        if (!changed) return;
      }
    }

    const rowH = [], rowY = [], cx = [], wts = [], ent = [], loB = [], hiB = [], lw = [];
    function render() {
      if (!measured) return;
      const s = reduce.matches && !playing ? restBeat() + stillBeat() + clock / cfg.beat : clock / cfg.beat;
      // loop time t (beats from the unison downbeat); the score m stands still through the hold
      const t = ((s % Nt) + Nt) % Nt;
      const sLoop = t < hold ? 0 : t - hold;
      // stagger folds to 0 into the downbeat and unfolds after it (sine in-out)
      let fold = 1;
      if (sLoop > N - uIn) fold = 0.5 + 0.5 * Math.cos((Math.PI * (sLoop - (N - uIn))) / uIn);
      else if (sLoop < uOut) fold = 0.5 - 0.5 * Math.cos((Math.PI * sLoop) / uOut);
      if (t < hold) fold = 0;
      // the hit: everything snaps flat on the downbeat, holds, then lets go over the unfold
      const snapB = cfg.uSnap / cfg.beat;
      let hit = 0;
      if (hold > 0 && t < hold) { const x = snapB > 0 ? clamp(t / snapB, 0, 1) : 1; hit = 1 - (1 - x) * (1 - x) * (1 - x); }
      else if (hold > 0 && sLoop < uOut * 0.6) hit = 1 - easeInOut(sLoop / (uOut * 0.6));
      const live = 1 - hit;
      // horizontal lens per voice
      for (let i = 0; i < R; i++) {
        const u = (i === lead ? sLoop * (N + P) / N : sLoop) - i * cfg.stagger * fold;
        const auto = lensX(u);
        cx[i] = auto + (followX[i] - auto) * mix;
      }
      const autoY = lensY(sLoop);
      const cy = autoY + (followY - autoY) * mix;
      // voices enter one by one in the opening (first voice is there at once); gaps open with them
      let gaps = 0;
      const DW = cfg.dWide, DN = cfg.dNarrow;
      const availX = Math.max(1, W - letterGap * (L - 1));
      // a voice can only be as short or as tall as its letters can still fill the measure inside the distortion
      // bounds; a little slack keeps even the shortest voice some room for the lens
      const hLo0 = (capH * availX) / (sumMax * DW);
      const slack = clamp((0.72 * Math.max(1, H - rowGap * (R - 1))) / (R * hLo0), 1, 1.5);
      const hLo = hLo0 * slack, hHi = (capH * availX * DN) / (1.1 * sumMin);
      for (let i = 0; i < R; i++) {
        const e = i === 0 || reduce.matches ? 1 : easeOutExpo(clamp((openT - 0.12 - (i - 1) * 0.09) / 0.75, 0, 1));
        ent[i] = e;
        const liveY = Math.max(live, mix);
        wts[i] = e * (1 + liveY * (cfg.lensY * bump(i - cy, cfg.sigY) + (i === lead && R > 1 ? cfg.leadLift : 0)));
        // entering voices may be thinner than the bound (they grow out of a line); the first voice fills the stage
        loB[i] = hLo * e * e;
        hiB[i] = hHi * Math.max(0.0001, e);
        if (i > 0) gaps += rowGap * e;
      }
      // during the opening the first voice holds the whole sheet and lets go as the others arrive
      let eMin = 1;
      for (let i = 1; i < R; i++) eMin = Math.min(eMin, ent[i]);
      hiB[0] = hHi + Math.max(0, H - hHi) * (1 - eMin);
      const avail = Math.max(1, H - gaps);
      share(avail, wts, loB, hiB, rowH, R);
      let y = 0;
      for (let i = 0; i < R; i++) {
        rowY[i] = y;
        y += rowH[i] + (i < R - 1 ? rowGap * ent[i + 1] : 0);
      }
      const top = ink.length - 1;
      for (let i = 0; i < R; i++) {
        const sy = Math.max(0.0001, rowH[i] / capH);
        rowEls[i].style.transform = `translate(0px, ${rowY[i].toFixed(2)}px) scale(1, ${sy.toFixed(4)})`;
        const amp = Math.max(live, mix) * cfg.lensX * (i === lead && R > 1 ? cfg.leadSwing : 1) * (i === 0 && R > 1 ? 1 - cfg.topCalm : 1);
        for (let j = 0; j < L; j++) {
          wts[j] = ink[baseStep][j].w * (1 + amp * bump(j - cx[i], cfg.sigX));
          loB[j] = (ink[0][j].w * sy) / DN;
          hiB[j] = ink[top][j].w * sy * DW;
        }
        share(availX, wts, loB, hiB, lw, L);
        let x = 0;
        const gs = glyphEls[i], cur = gStep[i];
        for (let j = 0; j < L; j++) {
          const w = lw[j];
          // nearest width step (in ratio), with a little hysteresis so a letter does not flicker between two steps
          let k = cur[j] < 0 ? baseStep : cur[j];
          let best = Math.abs(Math.log(w / (ink[k][j].w * sy)));
          for (let q = 0; q <= top; q++) {
            const d = Math.abs(Math.log(w / (ink[q][j].w * sy)));
            if (d < best - 0.05) { best = d; k = q; }
          }
          if (k !== cur[j]) { cur[j] = k; gs[j].style.fontStretch = `${steps[k][1]}%`; }
          const g = ink[k][j];
          const sx = w / g.w;
          gs[j].style.transform = `translate(${(x - g.left * sx).toFixed(2)}px, 0px) scale(${sx.toFixed(4)}, 1)`;
          x += w + letterGap;
        }
      }
      // the unison colour, in hard steps only (never a mix between two inks): every voice prints the unison colour
      // from the downbeat; after the hold the voices flip back one by one, top to bottom, on the stagger, so the
      // release is a cascade of clean colours. One custom property per voice (0/1), written only when it changes.
      const inHand = mix < 0.5;
      const step = R > 1 ? Math.min(Math.max(cfg.stagger, 0.25), (uOut * 0.8) / (R - 1)) : 0;
      for (let i = 0; i < R; i++) {
        const v = hold > 0 && inHand && (t < hold || sLoop < i * step) ? 1 : 0;
        if (rowHit[i] !== v) { rowHit[i] = v; rowEls[i].style.setProperty('--kp-hit', String(v)); }
      }
      const g = hold > 0 && inHand && t < hold ? 1 : 0;
      if (g !== lastHit) { lastHit = g; root.style.setProperty('--kp-hit', String(g)); }
      // the unison count
      const prog = t / Nt;
      if (trackFill) trackFill.style.transform = `scaleX(${(reduce.matches && !playing ? 0 : prog).toFixed(4)})`;
      if (countText) {
        const left = Math.ceil(loopS * (1 - prog));
        let txt;
        if (!playing && reduce.matches) txt = 'Still. Press play to run it';
        else if (t < hold + 0.5 || loopS * (1 - prog) < 0.5) txt = 'In unison';
        else txt = `In unison again in 0:${String(Math.min(59, left)).padStart(2, '0')}`;
        if (!playing && !reduce.matches) txt = `Paused. ${txt}`;
        if (txt !== lastCount) { countText.textContent = txt; lastCount = txt; }
      }
    }

    function tick(now) {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (playing) clock += dt;
      openT += dt;
      // pointer: read the box before any write this frame
      if (pActive || mix > 0.001) {
        const r = stage.getBoundingClientRect();
        const tx = clamp((pX - r.left) / Math.max(1, r.width), 0, 1) * (L - 1);
        const ty = clamp((pY - r.top) / Math.max(1, r.height), 0, 1) * (R - 1);
        if (pActive && dt > 0) {
          // spring chain: voice one springs to the pointer, every voice springs to the one above (semi-implicit,
          // substeps keep it stable); underdamped, so the bend travels down the stack and overshoots a little
          const w = 2 * Math.PI * cfg.whipHz, z = cfg.whipDamp, n = 4, h = dt / n;
          const wy = w * 0.8;
          for (let q = 0; q < n; q++) {
            for (let i = 0; i < R; i++) {
              const target = i === 0 ? tx : followX[i - 1];
              velX[i] += (w * w * (target - followX[i]) - 2 * z * w * velX[i]) * h;
            }
            for (let i = 0; i < R; i++) followX[i] += velX[i] * h;
            velY += (wy * wy * (ty - followY) - 2 * z * wy * velY) * h;
            followY += velY * h;
          }
        }
        mix += ((pActive ? 1 : 0) - mix) * (1 - Math.exp(-dt / (pActive ? 0.25 : 0.6)));
        if (!pActive && mix < 0.001) mix = 0;
      }
      render();
      if (wantsFrames()) raf = requestAnimationFrame(tick);
      else last = 0;
    }
    const opening = () => !reduce.matches && openT < 0.12 + R * 0.09 + 0.8;
    const wantsFrames = () => visible && !docHidden && measured && fontsReady && (playing || pActive || mix > 0 || opening());
    function kick() {
      if (destroyed) return;
      root.classList.toggle('kp-is-off', !visible || docHidden);
      if (wantsFrames()) {
        if (!started) { started = true; root.classList.add('kp-is-on'); }
        if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
      } else if (raf && !(visible && !docHidden)) { cancelAnimationFrame(raf); raf = 0; last = 0; }
    }
    // sync the follow chain to the auto lens before the pointer takes over, so nothing jumps
    function syncFollow() {
      if (mix > 0.001) return;
      for (let i = 0; i < R; i++) { followX[i] = cx[i] ?? (L - 1) / 2; velX[i] = 0; }
      velY = 0;
      const s = clock / cfg.beat;
      const t = ((s % Nt) + Nt) % Nt;
      followY = lensY(t < hold ? 0 : t - hold);
    }

    function refresh() {
      readCfg(); build();
      if (fontsReady && measure()) render();
      kick();
    }

    // ---- fonts: measure with the real display face (cap 1.5 s), re-measure if a face arrives late
    const probeFont = () => {
      const p = stage.querySelector('.kp-probe');
      if (!p) return '800 200px sans-serif';
      const cs = getComputedStyle(p);
      return `${cs.fontWeight} ${cs.fontStretch !== '100%' ? nearStretch(cs.fontStretch) + ' ' : ''}200px ${cs.fontFamily}`;
    };
    readCfg(); build();
    clock = restBeat() * cfg.beat;
    let seeked = false;
    const fontWait = Promise.race([
      document.fonts && document.fonts.load ? document.fonts.load(probeFont(), word.join('')).catch(() => {}) : Promise.resolve(),
      new Promise((res) => setTimeout(res, 1500)),
    ]);
    fontWait.then(() => { if (destroyed) return; fontsReady = true; refresh(); });
    if (document.fonts) on(document.fonts, 'loadingdone', () => { if (!destroyed) refresh(); });

    const ro = new ResizeObserver(() => { if (!destroyed) refresh(); });
    ro.observe(stage); ro.observe(root);
    const io = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; kick(); });
    io.observe(root);
    on(document, 'visibilitychange', () => { docHidden = document.hidden; kick(); });
    on(reduce, 'change', () => { playing = !reduce.matches; setBtn(); refresh(); });

    // ---- pointer bends the rhythm (mouse and pen hover; touch while dragging)
    const move = (e) => {
      if (e.pointerType === 'touch' && !e.isPrimary) return;
      if (!pActive) syncFollow();
      pX = e.clientX; pY = e.clientY; pActive = true; kick();
    };
    on(stage, 'pointermove', move, { passive: true });
    on(stage, 'pointerdown', move, { passive: true });
    const leave = () => { pActive = false; kick(); };
    on(stage, 'pointerleave', leave, { passive: true });
    on(stage, 'pointercancel', leave, { passive: true });
    on(stage, 'pointerup', (e) => { if (e.pointerType !== 'mouse') leave(); }, { passive: true });

    // ---- play / pause
    function setBtn() {
      if (!btn) return;
      btn.setAttribute('aria-pressed', playing ? 'false' : 'true');
      if (btnLabel) btnLabel.textContent = playing ? 'Pause' : 'Play';
      btn.setAttribute('aria-label', playing ? 'Pause the poster' : 'Play the poster');
      root.classList.toggle('kp-is-paused', !playing);
    }
    const toggle = (want) => {
      const next = typeof want === 'boolean' ? want : !playing;
      if (next && reduce.matches && !playing && !seeked && clock === restBeat() * cfg.beat) clock = (restBeat() + stillBeat()) * cfg.beat; // start from the still
      playing = next; setBtn(); render(); kick();
    };
    if (btn) on(btn, 'click', () => toggle());
    setBtn();

    return {
      play() { toggle(true); },
      // jump to `sec` seconds after the unison downbeat (0 = the hit); for composing and tests
      seek(sec) { seeked = true; clock = Math.max(0, Number(sec) || 0) + (reduce.matches && !playing ? -(restBeat() + stillBeat()) * cfg.beat : 0); render(); },
      loopSeconds() { return loopS; },
      pause() { toggle(false); },
      destroy() {
        destroyed = true;
        cancelAnimationFrame(raf); raf = 0;
        ro.disconnect(); io.disconnect(); ac.abort();
        root.style.removeProperty('--kp-hit');
        rowEls.forEach((r) => r.style.removeProperty('--kp-hit'));
        root.classList.remove('kp-is-on', 'kp-is-off', 'kp-is-paused');
      },
    };
  };
})();

/* Route scroll — window.initRouteScroll(opts) → { destroy() }.
   A sticky chart scrubbed by scroll: the course draws itself, the boat travels it, the camera (a CSS transform on the
   chart) leans in at each pier and pulls back over each crossing; the pier's photograph unfolds from the pin on a
   leader line; the log (distance, ship's clock) and the timetable's own rule run with it.
   Mount-safe: nothing is measured at 0×0 (ResizeObserver re-measures), the frame loop runs only while the chart is on
   screen and the tab is visible, the opening starts on first visibility; reduced motion shows the whole route drawn and
   the stops as a list; destroy() removes every listener, observer, timer and frame. */
(() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const toMin = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const fmtClock = (m) => { const r = Math.round(m); return `${String(Math.floor(r / 60) % 24).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}`; };

  window.initRouteScroll = function (opts = {}) {
    const root = opts.root || document.querySelector('.rs');
    if (!root) return { destroy() {} };
    const ac = new AbortController();
    const on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { ...o, signal: ac.signal });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const wide = matchMedia('(min-width: 900px)');
    const q = (s) => root.querySelector(s), qa = (s) => [...root.querySelectorAll(s)];
    const track = q('.rs-track'), stage = q('.rs-stage'), map = q('.rs-map'), world = q('.rs-world'), svg = q('.rs-chart');
    const course = q('.rs-course'), plan = q('.rs-plan'), rail = q('.rs-rail'), table = q('.rs-table');
    const idx = q('.rs-index'), idxView = q('.rs-index-view'), idxBoat = q('.rs-index-boat');
    const boat = q('.rs-boat'), leader = q('.rs-leader'), nmEl = q('[data-rs="nm"]'), clockEl = q('[data-rs="clock"]');
    const pins = qa('.rs-pin'), places = qa('.rs-place'), stops = qa('.rs-stop'), rows = qa('.rs-table li');
    const nmPerUnit = +(opts.nmPerUnit || root.dataset.nmPerUnit || 15 / 1852);
    const dwell = opts.dwell ?? 0.24; // share of each stop-to-stop stretch of scroll spent at a pier (each side)
    const intro = opts.introMs ?? 3400;
    const n = stops.length;

    let raf = 0, visible = false, ready = false, staticMode = true, dirty = true, lastY = -1;
    let introStart = 0, introDone = false;
    let W = 0, H = 0, railW = 0, desktop = true, zoomTok = 1, breathe = 1, sheetH = 0, revealMs = 700, foldU = 0.08, chip = null;
    let total = 0, lut = null, S = [], legs = [], overview = null, keys = [], focus = [], times = [];
    const cur = { here: -2, stopOn: -1, nm: '', clock: '', past: -1, fill: -1, wt: '', movedAt: 0, moving: false };
    // per card: unfold amount p (0..1). It rises with time once the boat is at the pier, and on the way out it is
    // capped by scroll position alone, so a passed pier's card is gone at any scroll speed (no timer to outrun)
    const openP = new Float32Array(n), fromSide = stops.map(() => 'l'), shownP = new Array(n).fill(-1);
    let scrollDir = 1, drawY = -1, lastNow = 0, rising = false;
    let labW = [], flips = [], place = [], idxK = 0, idxOx = 0, idxOy = 0;

    pins.forEach((p, i) => p.style.setProperty('--i', i));

    // ---------- geometry ----------
    const vb = svg.viewBox.baseVal;
    function buildLut() {
      try { total = course.getTotalLength(); } catch (e) { total = 0; }
      if (!total) return false;
      const N = 720; lut = new Float32Array((N + 1) * 2);
      // a polyline course (M/L only) is sampled in plain JS; anything else falls back to getPointAtLength
      const d = course.getAttribute('d') || '', nums = /^[\sMLml\d.,-]+$/.test(d) && !/[ml]/.test(d) ? d.match(/-?\d*\.?\d+/g).map(Number) : null;
      if (nums && nums.length >= 4 && nums.length % 2 === 0) {
        const m = nums.length / 2, cum = new Float32Array(m);
        for (let i = 1; i < m; i++) cum[i] = cum[i - 1] + Math.hypot(nums[i * 2] - nums[i * 2 - 2], nums[i * 2 + 1] - nums[i * 2 - 1]);
        total = cum[m - 1];
        for (let i = 0, k = 1; i <= N; i++) {
          const s = (i / N) * total; while (k < m - 1 && cum[k] < s) k++;
          const t = cum[k] > cum[k - 1] ? (s - cum[k - 1]) / (cum[k] - cum[k - 1]) : 0;
          lut[i * 2] = lerp(nums[k * 2 - 2], nums[k * 2], t); lut[i * 2 + 1] = lerp(nums[k * 2 - 1], nums[k * 2 + 1], t);
        }
      } else for (let i = 0; i <= N; i++) { const p = course.getPointAtLength((i / N) * total); lut[i * 2] = p.x; lut[i * 2 + 1] = p.y; }
      lut.N = N;
      S = pins.map((p) => {
        const x = +p.dataset.x, y = +p.dataset.y; let best = 0, bd = Infinity;
        for (let i = 0; i <= N; i++) { const d = (lut[i * 2] - x) ** 2 + (lut[i * 2 + 1] - y) ** 2; if (d < bd) { bd = d; best = i; } }
        return (best / N) * total;
      });
      S[0] = 0; S[n - 1] = total;
      course.style.strokeDasharray = `${total} ${total + 10}`;
      times = stops.map((s) => { const a = toMin(s.dataset.arr), d = toMin(s.dataset.dep); return { arr: a ?? d ?? 0, dep: d ?? a ?? 0 }; });
      return true;
    }
    function at(s) {
      const N = lut.N, f = clamp(s / total, 0, 1) * N, i = Math.min(N - 1, Math.floor(f)), t = f - i;
      return [lerp(lut[i * 2], lut[i * 2 + 2], t), lerp(lut[i * 2 + 1], lut[i * 2 + 3], t)];
    }
    function bbox(s0, s1) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let k = 0; k <= 40; k++) { const [x, y] = at(lerp(s0, s1, k / 40)); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    }
    // the free part of the chart (right of the rail on desktop; below the log chip on the phone)
    // phone: the chart fills the screen; the free part sits between the log chip and the photo sheet at the bottom
    const free = () => (desktop ? { x0: railW + 40, x1: W - 40, y0: 40, y1: H - 40 } : { x0: 22, x1: W - 22, y0: 92, y1: H - (staticMode ? 18 : sheetH + 40) });
    const fit = (b, pad) => { const f = free(); return Math.min((f.x1 - f.x0) / (b.x1 - b.x0 + pad * 2), (f.y1 - f.y0) / (b.y1 - b.y0 + pad * 2)); };

    // ---------- where each pier's photograph goes ----------
    // For every pier, try camera framings and inset positions at the pier's resting camera, and keep the one whose card
    // covers the least of the course (whole route, sampled), the other piers and their names, then the shortest leader.
    function placeAll(f, zStop) {
      const N = lut.N, step = 3;
      const lab = (i, x, y) => { // a pier name's box on screen
        const p = pins[i], w = labW[i] || 0, c = p.classList;
        if (c.contains('rs-pin--r')) return [x + 12, y - 9, x + 16 + w, y + 9];
        if (c.contains('rs-pin--l')) return [x - 16 - w, y - 9, x - 12, y + 9];
        if (c.contains('rs-pin--t')) return [x - w / 2, y - 30, x + w / 2, y - 12];
        return [x - w / 2, y + 12, x + w / 2, y + 30];
      };
      const hit = (a, x0, y0, x1, y1) => a[0] < x1 && a[2] > x0 && a[1] < y1 && a[3] > y0;
      const fxs = [0.5, 0.42, 0.58, 0.34, 0.66, 0.27, 0.73], fys = desktop ? [0.54, 0.42, 0.66, 0.32, 0.76] : [0.55, 0.4, 0.7, 0.28, 0.84];
      place = stops.map((s, i) => {
        const w = desktop ? s.offsetWidth : W - 24, h = desktop ? s.offsetHeight : s.offsetHeight;
        const pref = s.dataset.side === 'l' ? -1 : 1;
        const [bx, by] = at(S[i]);
        let best = null;
        for (const fxr of fxs) for (const fyr of fys) {
          const cam = { cx: bx, cy: by, z: zStop, fx: lerp(f.x0, f.x1, fxr), fy: lerp(f.y0, f.y1, fyr) };
          const T = camT(cam), P = (x, y) => [T.tx + (x - vb.x) * T.z, T.ty + (y - vb.y) * T.z];
          const [px, py] = P(+pins[i].dataset.x, +pins[i].dataset.y);
          const out = Math.max(0, f.x0 - px, px - f.x1, f.y0 - py, py - f.y1);
          if (out > 60) continue;
          const pts = []; for (let k = 0; k <= N; k += step) pts.push(P(lut[k * 2], lut[k * 2 + 1]));
          const others = pins.map((p, j) => { const [x, y] = P(+p.dataset.x, +p.dataset.y); return { x, y, l: lab(j, x, y) }; });
          const rects = desktop
            ? [[px + 64, py - h * 0.56, 1], [px - 64 - w, py - h * 0.56, -1], [px + 40, py - h - 46, 1], [px - 40 - w, py - h - 46, -1],
               [px + 40, py + 46, 1], [px - 40 - w, py + 46, -1], [px - w / 2, py - h - 56, 0], [px - w / 2, py + 56, 0]]
            : [[12, H - 12 - h, 0]];
          for (const [x, y, sd] of rects) {
            if (desktop && (x < railW + 18 || x + w > W - 18 || y < 18 || y + h > H - 18)) continue;
            const x0 = x - 14, y0 = y - 14, x1 = x + w + 14, y1 = y + h + 14;
            let sc = 0;
            for (const [qx, qy] of pts) {
              if (qx > x0 && qx < x1 && qy > y0 && qy < y1) sc += 4;
              if (chip && qx > chip.x0 && qx < chip.x1 && qy > chip.y0 && qy < chip.y1) sc += 2;
            }
            others.forEach((o, j) => {
              if (o.x > x0 && o.x < x1 && o.y > y0 && o.y < y1) sc += 40;
              if (hit(o.l, x0, y0, x1, y1)) sc += j === i ? 60 : 24;
            });
            const ex = clamp(px, x, x + w), ey = clamp(py, y, y + h), len = Math.hypot(ex - px, ey - py);
            sc += out * 2 + len / 30 + Math.abs(fxr - 0.5) * 6 + Math.abs(fyr - 0.54) * 6 + (desktop && sd !== pref ? 1.5 : 0) + (desktop && sd === 0 ? 1 : 0);
            if (!best || sc < best.sc) best = { sc, fx: cam.fx, fy: cam.fy, ox: x - px, oy: y - py, w, h };
          }
        }
        if (!best) best = { fx: (f.x0 + f.x1) / 2, fy: (f.y0 + f.y1) / 2, ox: 64, oy: -h * 0.56, w, h };
        focus[i].fx = best.fx; focus[i].fy = best.fy;
        // the card unfolds from the edge the leader joins
        fromSide[i] = !desktop ? 't' : best.ox >= 0 ? 'l' : best.ox + w <= 0 ? 'r' : best.oy >= 0 ? 't' : 'b';
        return best;
      });
    }

    function measure() {
      const r = map.getBoundingClientRect();
      W = r.width; H = r.height;
      if (!W || !H) return false;
      if (!lut && !buildLut()) return false;
      desktop = wide.matches;
      labW = pins.map((p) => { const b = p.querySelector('b'); return b ? b.offsetWidth : 0; });
      railW = desktop ? rail.offsetWidth : 0;
      if (idx && idx.offsetWidth) { // index chart: viewBox drawn with "slice" into its box
        const iw = idx.clientWidth, ih = idx.clientHeight; idxK = Math.max(iw / vb.width, ih / vb.height);
        idxOx = (iw - vb.width * idxK) / 2; idxOy = (ih - vb.height * idxK) / 2;
      } else idxK = 0;
      const cs = getComputedStyle(root);
      revealMs = parseFloat(cs.getPropertyValue('--p-reveal')) || 700;
      foldU = clamp(parseFloat(cs.getPropertyValue('--p-fold')) || 0.08, 0.02, 0.2);
      sheetH = desktop || staticMode ? 0 : Math.max(...stops.map((s) => s.offsetHeight)) + 12;
      if (!desktop) { const r2 = rail.getBoundingClientRect(); chip = { x0: r2.left - r.left - 8, y0: r2.top - r.top - 8, x1: r2.right - r.left + 8, y1: r2.bottom - r.top + 8 }; } else chip = null;
      zoomTok = parseFloat(cs.getPropertyValue('--p-zoom')) || 1;
      breathe = parseFloat(cs.getPropertyValue('--p-breathe')) || 1;
      const f = free();
      const zStop = (desktop ? clamp((f.x1 - f.x0) / 470, 1.7, 2.6) : clamp(W / 200, 1.5, 2.3)) * zoomTok;
      legs = [];
      for (let i = 0; i < n - 1; i++) {
        const b = bbox(S[i], S[i + 1]);
        const zFit = Math.min(fit(b, desktop ? 70 : 40), zStop * 0.7); // every crossing pulls back at least 30%: lean-in vs pull-back reads as zoom, not pan
        legs.push({ b, z: zStop * Math.pow(zFit / zStop, breathe) });
      }
      const all = bbox(0, total);
      overview = { cx: all.cx, cy: all.cy, z: fit(all, 50), fx: (f.x0 + f.x1) / 2, fy: (f.y0 + f.y1) / 2 };
      if (!desktop && !staticMode) {
        // a tall phone cannot hold the whole course without blank bands above and below the chart: the opening shows a
        // full-height chart from the departure pier eastward instead, the course sketching off across it
        const zc = H / vb.height;
        if (zc > overview.z) { const [x0] = at(0); overview = { cx: x0 + (W / zc) * 0.28, cy: all.cy, z: zc, fx: W / 2, fy: H / 2 }; }
      }
      focus = stops.map(() => ({ fx: (f.x0 + f.x1) / 2, fy: (f.y0 + f.y1) / 2, z: zStop }));
      if (!staticMode) placeAll(f, zStop);
      // scroll keys: where each pier is reached (one scroll track on desktop and phone alike)
      const y = scrollY;
      if (!staticMode) {
        root.style.setProperty('--rs-screens', ((n - 1) * 1.05 + 1.7).toFixed(2));
        const top = track.getBoundingClientRect().top + y, range = Math.max(1, track.offsetHeight - innerHeight);
        keys = stops.map((_, i) => top + range * (0.015 + 0.955 * (i / (n - 1))));
      } else root.style.removeProperty('--rs-screens');
      ready = true; dirty = true;
      return true;
    }

    // ---------- scroll → state ----------
    function state(y) {
      // u in stop-index space, then a dwell plateau around each pier
      let u = 0;
      if (y <= keys[0]) u = 0;
      else if (y >= keys[n - 1]) u = n - 1;
      else for (let i = 0; i < n - 1; i++) if (y < keys[i + 1]) { u = i + (y - keys[i]) / (keys[i + 1] - keys[i]); break; }
      const i = Math.min(n - 2, Math.floor(u)), t = u - i;
      let at0 = -1, f = 0, dw = 0.5;
      if (t <= dwell) { at0 = i; dw = 0.5 + 0.5 * (t / dwell); }
      else if (t >= 1 - dwell) { at0 = i + 1; dw = 0.5 * ((t - (1 - dwell)) / dwell); f = 1; }
      else f = (t - dwell) / (1 - 2 * dwell);
      if (u >= n - 1) { at0 = n - 1; dw = 0.5; }
      if (u <= 0) { at0 = 0; dw = 0.5; }
      const fe = lerp(f, smooth(f), 0.65);
      const s = at0 >= 0 ? S[at0] : lerp(S[i], S[i + 1], fe);
      let clock;
      if (at0 >= 0) clock = lerp(times[at0].arr, times[at0].dep, dw);
      else clock = lerp(times[i].dep, times[i + 1].arr, fe);
      // camera
      const bump = at0 >= 0 ? 0 : Math.sin(Math.PI * f);
      const A = focus[i], B = focus[i + 1], leg = legs[i];
      const [bx, by] = at(s);
      const cx = lerp(bx, leg.b.cx, bump * 0.8), cy = lerp(by, leg.b.cy, bump * 0.8);
      const zs = Math.exp(lerp(Math.log(A.z), Math.log(B.z), smooth(f)));
      const z = Math.exp(lerp(Math.log(zs), Math.log(leg.z), bump));
      const ff = free(), mx = (ff.x0 + ff.x1) / 2, my = (ff.y0 + ff.y1) / 2;
      const sf = smooth(f);
      const fx = lerp(lerp(A.fx, B.fx, sf), mx, bump * 0.6), fy = lerp(lerp(A.fy, B.fy, sf), my, bump * 0.6);
      const fill = at0 >= 0 ? at0 / (n - 1) : (i + (s - S[i]) / (S[i + 1] - S[i])) / (n - 1);
      return { s, u, here: at0, clock, cam: { cx, cy, z, fx, fy }, fill };
    }

    function camT(c) {
      let tx = c.fx - (c.cx - vb.x) * c.z, ty = c.fy - (c.cy - vb.y) * c.z;
      // keep the chart's edge out of view
      const mw = vb.width * c.z, mh = vb.height * c.z;
      const left = desktop && !staticMode ? railW : 0; // on desktop the chart may start at the rail's edge (the rail covers the rest)
      tx = mw <= W - left ? left + (W - left - mw) / 2 : clamp(tx, W - mw, left);
      ty = mh <= H ? (H - mh) / 2 : clamp(ty, H - mh, 0);
      return { tx, ty, z: c.z };
    }
    const mixCam = (a, b, t) => ({ cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), z: Math.exp(lerp(Math.log(a.z), Math.log(b.z), t)), fx: lerp(a.fx, b.fx, t), fy: lerp(a.fy, b.fy, t) });

    // ---------- draw ----------
    function draw(now) {
      if (!ready) return;
      let st, introK = 1;
      if (staticMode) {
        st = { s: total, u: n - 1, here: -1, clock: times[n - 1].arr, cam: overview, fill: 1 };
      } else {
        st = state(scrollY);
        if (!introDone) {
          const k = clamp((now - introStart) / intro, 0, 1);
          introK = k;
          st.cam = mixCam(overview, st.cam, easeIO(clamp((k - 0.36) / 0.64, 0, 1)));
          if (k >= 1) { introDone = true; root.classList.remove('rs-intro'); plan.style.strokeDasharray = ''; plan.style.strokeDashoffset = ''; }
          else { plan.style.strokeDasharray = `${total} ${total + 10}`; plan.style.strokeDashoffset = total * (1 - easeIO(clamp(k / 0.42, 0, 1))); }
        }
      }
      const T = camT(st.cam);
      const wt = `translate3d(${T.tx.toFixed(2)}px,${T.ty.toFixed(2)}px,0) scale(${T.z.toFixed(4)})`;
      // while the camera moves the chart is one composited texture (no re-raster per frame); at rest it is re-rastered crisp
      const far = !staticMode && T.z < 0.6; // a phone-wide overview: pier names would collide, so only the current one stays
      if (far !== cur.far) { cur.far = far; root.classList.toggle('rs-far', far); }
      if (wt !== cur.wt) { world.style.transform = wt; cur.wt = wt; cur.movedAt = now; if (!cur.moving && !staticMode) { cur.moving = true; world.classList.add('is-moving'); } }
      else if (cur.moving && now - cur.movedAt > 220) { cur.moving = false; world.classList.remove('is-moving'); }
      course.style.strokeDashoffset = (total - st.s).toFixed(2);
      course.style.strokeWidth = (3.2 / T.z).toFixed(3);
      plan.style.strokeWidth = (1.5 / T.z).toFixed(3);
      const P = (x, y) => [T.tx + (x - vb.x) * T.z, T.ty + (y - vb.y) * T.z];
      for (const el of places) { const [x, y] = P(+el.dataset.x, +el.dataset.y); el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`; }
      const pinXY = pins.map((el, i) => {
        const xy = P(+el.dataset.x, +el.dataset.y); el.style.transform = `translate3d(${xy[0].toFixed(1)}px,${xy[1].toFixed(1)}px,0)`;
        // a side label that would leave the frame flips inward, as a chart maker would set it
        const lw = labW[i] || 0, side = el.classList.contains('rs-pin--r') ? 1 : el.classList.contains('rs-pin--l') ? -1 : 0;
        const flip = side > 0 ? xy[0] + 16 + lw > W - 6 : side < 0 ? xy[0] - 16 - lw < railW + 6 : false;
        if (flip !== !!flips[i]) { flips[i] = flip; el.classList.toggle('is-flip', flip); }
        return xy;
      });
      // boat
      if (staticMode) boat.style.visibility = 'hidden';
      else {
        boat.style.visibility = '';
        const dock = st.here >= 0;
        if (dock !== cur.dock) { cur.dock = dock; boat.classList.toggle('is-docked', dock); }
        const [x, y] = at(st.s), [ax, ay] = at(st.s - 9), [bx2, by2] = at(st.s + 9);
        const a = Math.atan2(by2 - ay, bx2 - ax) * 57.2958;
        const [sx, sy] = P(x, y);
        boat.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) rotate(${a.toFixed(1)}deg)`;
      }
      // index chart: the camera's frame and the boat
      if (idxK && !staticMode) {
        const X = (sx) => idxOx + ((sx - T.tx) / T.z) * idxK, Y = (sy) => idxOy + ((sy - T.ty) / T.z) * idxK;
        const x0 = X(railW), y0 = Y(0), x1 = X(W), y1 = Y(H);
        const v = `${x0.toFixed(1)},${y0.toFixed(1)},${(x1 - x0).toFixed(1)},${(y1 - y0).toFixed(1)}`;
        if (v !== cur.iv) { cur.iv = v; idxView.style.transform = `translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px)`; idxView.style.width = `${(x1 - x0).toFixed(1)}px`; idxView.style.height = `${(y1 - y0).toFixed(1)}px`; }
        const [bxx, byy] = at(st.s);
        idxBoat.style.transform = `translate(${(idxOx + (bxx - vb.x) * idxK).toFixed(1)}px,${(idxOy + (byy - vb.y) * idxK).toFixed(1)}px)`;
      }
      // pins, rows, log
      const past = staticMode ? n - 1 : S.reduce((k, v, i) => (st.s >= v - 0.5 ? i : k), 0);
      if (past !== cur.past || st.here !== cur.here) {
        pins.forEach((p, i) => { p.classList.toggle('is-past', i <= past); p.classList.toggle('is-here', i === st.here); });
        rows.forEach((r, i) => { r.classList.toggle('is-past', i <= past); r.classList.toggle('is-here', i === st.here); });
        cur.past = past; cur.here = st.here;
      }
      const fill = st.fill.toFixed(4);
      if (fill !== cur.fill) { table.style.setProperty('--rs-fill', fill); cur.fill = fill; }
      const nm = (st.s * nmPerUnit).toFixed(1), clock = fmtClock(st.clock);
      if (nm !== cur.nm) { nmEl.textContent = nm; cur.nm = nm; }
      if (clock !== cur.clock) { clockEl.textContent = clock; cur.clock = clock; }
      // the pier's photograph: a chart inset on a leader line (desktop), a sheet under the chart on its leader (phone)
      const inset = !staticMode;
      const y = scrollY;
      if (drawY >= 0 && y !== drawY) scrollDir = y > drawY ? 1 : -1;
      drawY = y;
      const dt = lastNow ? Math.min(64, Math.max(0, now - lastNow)) : 16; lastNow = now;
      // a card belongs to its pier while the boat is within the dwell (plus a hair, so a stop on the arrival reading
      // — where the log already shows the pier's distance and time — shows the photo)
      const edge = dwell + 0.025;
      let want = -1;
      rising = false;
      for (let k = 0; k < n; k++) {
        const d = st.u - k, ad = Math.abs(d);
        const near = inset && introK > 0.96 && ad <= edge;
        if (near) want = k;
        // leaving side (moving away from the pier): the fold follows the scroll position exactly
        const cap = !near ? 0 : d * scrollDir > 0 ? clamp((edge - ad) / foldU, 0, 1) : 1;
        let p = openP[k];
        if (cap <= p) p = cap; else { p = Math.min(cap, p + dt / revealMs); if (p < cap) rising = true; }
        openP[k] = p;
      }
      if (want !== cur.stopOn) {
        if (cur.stopOn >= 0) stops[cur.stopOn].classList.remove('is-on');
        if (want >= 0) stops[want].classList.add('is-on');
        cur.stopOn = want;
      }
      if (inset) {
        const placeInset = (i) => {
          const g = place[i], [px, py] = pinXY[i];
          if (!desktop) return { x: 12, y: H - 12 - stops[i].offsetHeight, w: W - 24, h: stops[i].offsetHeight, px, py };
          const x = px + g.ox, y2 = py + g.oy;
          stops[i].style.transform = `translate3d(${x.toFixed(1)}px,${y2.toFixed(1)}px,0)`;
          return { x, y: y2, w: g.w, h: g.h, px, py };
        };
        const ease = (t) => 1 - Math.pow(1 - t, 3);
        for (let k = 0; k < n; k++) {
          const e = openP[k] > 0 ? ease(openP[k]) : 0, el = stops[k];
          const key = Math.round(e * 1000);
          if (key !== shownP[k]) {
            shownP[k] = key;
            if (!key) { el.style.visibility = 'hidden'; el.style.opacity = '0'; el.style.clipPath = ''; }
            else {
              const q = ((1 - e) * 100).toFixed(2) + '%', sd = fromSide[k];
              el.style.visibility = 'visible';
              el.style.opacity = Math.min(1, e * 2.2).toFixed(3);
              el.style.clipPath = key >= 1000 ? 'inset(0 0 0 0 round var(--p-radius))'
                : sd === 'l' ? `inset(0 ${q} 0 0)` : sd === 'r' ? `inset(0 0 0 ${q})` : sd === 't' ? `inset(0 0 ${q} 0)` : `inset(${q} 0 0 0)`;
            }
          }
        }
        const lk = want >= 0 ? clamp((openP[want] - 0.15) / 0.35, 0, 1) : 0;
        const lo = lk.toFixed(2);
        if (lo !== cur.lo) { cur.lo = lo; leader.style.opacity = lo; }
        leader.classList.toggle('is-on', lk > 0);
        if (want >= 0 && place[want]) {
          const g = placeInset(want);
          const m = Math.min(18, g.w / 3, g.h / 3);
          const ex = clamp(g.px, g.x + m, g.x + g.w - m), ey = clamp(g.py, g.y + m, g.y + g.h - m);
          const ex2 = g.px < g.x ? g.x : g.px > g.x + g.w ? g.x + g.w : ex, ey2 = g.px >= g.x && g.px <= g.x + g.w ? (g.py < g.y ? g.y : g.y + g.h) : ey;
          const dx = ex2 - g.px, dy = ey2 - g.py, len = Math.max(1, Math.hypot(dx, dy)), ux = dx / len, uy = dy / len;
          const sx = g.px + ux * 13, sy = g.py + uy * 13;
          leader.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) rotate(${Math.atan2(dy, dx).toFixed(4)}rad) scaleX(${Math.max(0, len - 13).toFixed(1)})`;
        }
      }
    }

    function tick(now) {
      raf = requestAnimationFrame(tick);
      const y = scrollY;
      if (y !== lastY || dirty || !introDone || rising || cur.moving) { lastY = y; dirty = false; draw(now); }
    }
    function start() {
      if (raf || !ready || document.hidden) return;
      if (!staticMode && !introStart) { introStart = performance.now(); root.classList.add('rs-intro'); }
      raf = requestAnimationFrame(tick);
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }

    function resetCards() {
      openP.fill(0); shownP.fill(-1); cur.lo = '';
      stops.forEach((s) => { s.classList.remove('is-on'); ['transform', 'visibility', 'opacity', 'clip-path'].forEach((k) => s.style.removeProperty(k)); });
      leader.style.removeProperty('opacity'); leader.classList.remove('is-on');
    }
    function setMode() {
      staticMode = reduce.matches || !!opts.static;
      root.classList.toggle('rs-on', !staticMode);
      if (staticMode) {
        introDone = true; root.classList.remove('rs-intro');
        resetCards();
        cur.stopOn = -1; cur.moving = false; world.classList.remove('is-moving');
        plan.style.strokeDasharray = ''; plan.style.strokeDashoffset = '';
      }
      cur.past = -2; cur.here = -2;
      if (measure()) { draw(performance.now()); if (visible) start(); }
    }

    function jump(i) {
      if (staticMode) { stops[i].scrollIntoView({ block: 'center', behavior: 'auto' }); return; }
      if (!ready) return;
      scrollTo({ top: Math.max(0, keys[i] + (i === 0 ? 0 : 1)), behavior: reduce.matches ? 'auto' : 'smooth' });
    }
    on(root, 'click', (e) => {
      const b = e.target.closest('.rs-pin, .rs-table button');
      if (!b || !root.contains(b)) return;
      e.preventDefault();
      jump(+b.dataset.stop);
    });

    const ro = new ResizeObserver(() => { if (measure()) { draw(performance.now()); if (visible) start(); } });
    ro.observe(root); ro.observe(stage); stops.forEach((s) => ro.observe(s));
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !ready) measure();
      visible ? start() : stop();
    });
    io.observe(track);
    on(document, 'visibilitychange', () => (document.hidden ? stop() : visible && start()));
    on(window, 'resize', () => { if (measure()) dirty = true; });
    on(reduce, 'change', setMode);
    on(wide, 'change', () => { cur.stopOn = -1; resetCards(); setMode(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!ac.signal.aborted && measure()) dirty = true; });
    stops.forEach((s) => {
      const img = s.querySelector('img');
      if (!img) return;
      if (!img.complete) on(img, 'load', () => { if (measure()) dirty = true; });
      // decode up front: an inset that unfolds must never show an empty frame
      if (img.decode) img.decode().catch(() => {});
    });

    setMode();

    return {
      jump,
      destroy() {
        stop(); ro.disconnect(); io.disconnect(); ac.abort();
        root.classList.remove('rs-on', 'rs-intro', 'rs-far'); world.classList.remove('is-moving'); root.style.removeProperty('--rs-screens'); boat.classList.remove('is-docked');
        [world, course, plan, boat, leader, idxView, idxBoat, ...pins, ...places, ...stops].filter(Boolean).forEach((el) => el.removeAttribute('style'));
        pins.forEach((p, i) => p.style.setProperty('--i', i));
        stops.forEach((s) => s.classList.remove('is-on'));
      },
    };
  };
})();

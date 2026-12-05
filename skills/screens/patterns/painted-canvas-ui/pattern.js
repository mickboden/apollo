/* painted-canvas-ui: a painted scene is the ground of a product screen; the painting reacts to the product's state.
   initPaintedCanvas(root, options) wires: rain that falls over the painting (thin streaks on one small canvas
   per rain box, drawn in a rAF loop that runs only while the box is on screen), an opening push-in, scenario buttons that tween the figures and chart and change the
   painting's weather, a striped chart texture taken from the painting's hatching, and a light scroll parallax.
   Markup contract (classes only):
     .pc                      root (data-light="storm|clear" is set here)
     .pc-canvas > img         the painting           .pc-rain        empty box, a canvas is added
     [data-key]               a figure to tween; data-format="money|months"
     .pc-cell > .pc-fill      chart cells (one per month of the goal)
     .pc-state                buttons with data-saved, data-note, data-light, data-weather ("rain|storm|clear")
     .pc-note, .pc-rule       note line and the moving rule under the scenario switch
   Options: { essentials: 1390, goalMonths: 6, weather: {...}, parallax: .18, drops: 180, dry: '.pc-cta, .pc-cells, .pc-row, .pc-below .pc-h2, .pc-below .pc-lede, figcaption, .pc-close-title, .pc-small, .pc-credit' } */
(function () {
  const WEATHER = { // rain per state: fall speed, share of the streaks falling, streak strength
    rain:  { rate: 1,    density: .62, alpha: .9 },
    storm: { rate: 1.7,  density: 1,   alpha: 1.45 },
    clear: { rate: .55,  density: 0,   alpha: .7 },
  };
  // two depths: near streaks are long, fast and few; far ones short, slower and many (px and px/s at 1000 px wide)
  const DEPTHS = {
    near: { share: .35, len: [80, 170], speed: [1300, 1700], alpha: [.26, .55], width: 1.3 },
    far:  { share: .65, len: [26, 70],  speed: [650, 900],   alpha: [.14, .34], width: .9 },
  };
  // the print's rain falls straight down: so does this, or the two rains fight
  const R = (a) => a[0] + Math.random() * (a[1] - a[0]);

  // hatching for the chart, after the print's rain lines: irregular vertical lines, some broken
  function hatch(cut) {
    let s = cut ? 77 : 41; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    let lines = '';
    for (let x = 1; x < 160; x += 2.2 + rnd() * 3.4) {
      const w = (.35 + rnd() * 1.1).toFixed(2), o = (.35 + rnd() * .65).toFixed(2);
      const y0 = rnd() < .3 ? (rnd() * 40).toFixed(1) : 0, y1 = rnd() < .3 ? (60 + rnd() * 40).toFixed(1) : 100;
      lines += `<line x1='${x.toFixed(1)}' x2='${x.toFixed(1)}' y1='${y0}' y2='${y1}' stroke-width='${w}' stroke-opacity='${o}'/>`;
    }
    const svg = cut
      ? `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='100' preserveAspectRatio='none'><defs><mask id='m'><rect width='160' height='100' fill='white'/><g stroke='black'>${lines}</g></mask></defs><rect width='160' height='100' fill='white' mask='url(%23m)'/></svg>`
      : `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='100' preserveAspectRatio='none'><g stroke='white'>${lines}</g></svg>`;
    return `url("data:image/svg+xml,${svg.replace(/</g, '%3C').replace(/>/g, '%3E')}")`;
  }

  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

  function initPaintedCanvas(root, options = {}) {
    if (!root || root.__pc) return root && root.__pc;
    const o = Object.assign({ essentials: 1390, goalMonths: 6, parallax: .18, drops: 180, rainRes: 1, dry: '.pc-cta, .pc-cells, .pc-row, .pc-below .pc-h2, .pc-below .pc-lede, figcaption, .pc-close-title, .pc-small, .pc-credit' }, options);
    const weather = Object.assign({}, WEATHER, o.weather);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const stage = root.querySelector('.pc-stage'), canvas = root.querySelector('.pc-canvas'), img = canvas && canvas.querySelector('img');
    const picture = root.querySelector('.pc-picture') || img, flash = root.querySelector('.pc-flash');
    const rainBoxes = [...root.querySelectorAll('.pc-rain')];
    const figures = [...root.querySelectorAll('[data-key]')];
    const cells = [...root.querySelectorAll('.pc-chart .pc-fill')];
    const states = [...root.querySelectorAll('.pc-state')];
    const note = root.querySelector('.pc-note'), rule = root.querySelector('.pc-rule');

    if (!reduced.matches) root.classList.add('is-pre'); // UI waits for the opening (removed when it starts)
    root.style.setProperty('--pc-lines', hatch(false));
    root.style.setProperty('--pc-cut', hatch(true));

    // ---- rain: one small canvas per box, thin streaks drawn in a rAF loop (batched into a few strokes per frame).
    // Each box has its own weather and eases toward it (~600 ms), so a storm builds instead of switching.
    // Per box: data-ink (share of dark streaks, the rest are paper-pale), data-strength (alpha multiplier).
    const boxes = rainBoxes.map((el, i) => {
      const cv = document.createElement('canvas'); cv.className = 'pc-rain-cv'; el.appendChild(cv);
      const n = Math.round(o.drops * (i === 0 ? 1 : .7)), ink = parseFloat(el.dataset.ink || '.55');
      const drops = [];
      for (let k = 0; k < n; k++) {
        const depth = k < n * DEPTHS.near.share ? 'near' : 'far', D = DEPTHS[depth];
        drops.push({ depth, len: R(D.len), speed: R(D.speed), a: R(D.alpha), ink: Math.random() < ink, gate: Math.random(), x: Math.random(), y: Math.random() * 1.2 - .2 });
      }
      return { el, cv, ctx: cv.getContext('2d'), drops, w: 0, h: 0, s: 1, hit: false, seen: false, stage: i === 0,
        sticky: getComputedStyle(el).position === 'sticky', dry: [], top: 0,
        strength: parseFloat(el.dataset.strength || '1'), wx: Object.assign({}, weather.rain, { density: 0 }), target: weather.rain };
    });
    const rainRO = new ResizeObserver((es) => es.forEach((e) => { // sizes cached here: the loop never reads layout
      const b = boxes.find((x) => x.el === e.target); if (!b) return;
      b.w = e.contentRect.width; b.h = e.contentRect.height; b.seen = b.hit && b.w > 0 && b.h > 0;
      b.s = Math.min(window.devicePixelRatio || 1, o.rainRes); // backing pixels per CSS px: soft streaks need few, and every pixel is cleared each frame
      if (b.w && b.h) { b.cv.width = Math.round(b.w * b.s); b.cv.height = Math.round(b.h * b.s); }
      if (!raining && b.w) drawBox(b, 0); // a still frame when paused
      else wake();
      measureSoon();
    }));
    // The words stay dry: streaks are cut out of every line of text (and the blocks in o.dry) over a box, so rain
    // passes behind the type instead of through it. Line boxes are measured in page coordinates on resize, after a
    // state change and once fonts load, never in the loop; a sticky box reads its own top once a frame.
    let measureT = 0;
    function measureSoon(ms) { clearTimeout(measureT); measureT = setTimeout(measure, ms || 60); }
    function measure() {
      const sy = window.scrollY;
      boxes.forEach((b) => {
        const host = b.el.parentElement, r = b.el.getBoundingClientRect(); b.top = r.top + sy; b.dry = [];
        if (!host || !r.width) return;
        const add = (q, px, py) => { if (q.width && q.height && (b.sticky || (q.bottom > r.top && q.top < r.bottom))) b.dry.push({ x: q.left - r.left - px, y: q.top + sy - py, w: q.width + 2 * px, h: q.height + 2 * py }); };
        // text outside the o.dry blocks is cut line by line; each o.dry block is cut whole (rain never runs between its lines)
        const walk = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, { acceptNode: (n) => /\S/.test(n.data) && !n.parentElement.closest('[aria-hidden="true"], .pc-rain, ' + o.dry) ? 1 : 2 });
        const range = document.createRange();
        for (let n = walk.nextNode(); n; n = walk.nextNode()) { range.selectNodeContents(n); [...range.getClientRects()].forEach((q) => add(q, 3, 2)); }
        host.querySelectorAll(o.dry).forEach((el) => add(el.getBoundingClientRect(), 6, 8));
      });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => measureSoon());
    rainBoxes.forEach((el) => rainRO.observe(el));
    let quiet = { axis: 'x', at: .42 }; // where the UI sits on the stage: streaks there are dimmed (CSS --p-rain-quiet)
    let raining = false, loop = 0, last = 0;
    function drawBox(b, dt) {
      const { ctx, w, h, wx } = b; if (!w || !h) return;
      const k = Math.max(.6, Math.min(1.6, w / 1000)), fall = dt / 1000 * wx.rate;
      if (dt) for (const d of b.drops) { d.y += d.speed * k * fall / h; if (d.y > 1.1) { d.y = -.15 - Math.random() * .2; d.x = Math.random(); d.gate = Math.random(); } }
      ctx.setTransform(b.s, 0, 0, b.s, 0, 0); ctx.clearRect(0, 0, w, h); ctx.lineCap = 'butt';
      for (const depth of ['far', 'near']) for (const ink of [true, false]) for (const band of [0, 1, 2]) {
        ctx.beginPath(); let any = false;
        for (const d of b.drops) {
          if (d.depth !== depth || d.ink !== ink || d.gate > wx.density) continue;
          const hush = b.stage && (quiet.axis === 'x' ? d.x < quiet.at : d.y > quiet.at) ? .4 : 1; // the UI's ground stays quiet
          const a = d.a * wx.alpha * b.strength * hush;
          if (Math.min(2, Math.floor(a / .16)) !== band) continue;
          const L = d.len * k, x = Math.round(d.x * w) + .5, y = d.y * h;
          ctx.moveTo(x, y); ctx.lineTo(x, y + L); any = true;
        }
        if (!any) continue;
        ctx.lineWidth = DEPTHS[depth].width; ctx.globalAlpha = [.14, .3, .5][band];
        ctx.strokeStyle = ink ? 'rgb(31,36,62)' : 'rgb(242,234,214)'; ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const q of b.dry) { const y = q.y - b.top; if (y < h && y + q.h > 0) ctx.clearRect(q.x, y, q.w, q.h); }
    }
    function tick(now) {
      loop = 0; if (!raining) return;
      const dt = Math.min(50, now - (last || now)); last = now;
      const e = 1 - Math.exp(-dt / 220); // ease toward each box's weather (about 600 ms to settle)
      let on = false;
      const sy = window.scrollY; // reads first, before this frame writes anything
      boxes.forEach((b) => { if (b.sticky && b.seen) b.top = b.el.getBoundingClientRect().top + sy; });
      boxes.forEach((b) => {
        for (const key of ['rate', 'density', 'alpha']) b.wx[key] += (b.target[key] - b.wx[key]) * e;
        if (b.seen && b.w) { drawBox(b, dt); on = true; }
      });
      if (on && !document.hidden) loop = requestAnimationFrame(tick); else last = 0;
    }
    function wake() { if (raining && !loop && !document.hidden) { last = 0; loop = requestAnimationFrame(tick); } }
    function startRain() { if (reduced.matches) return; raining = true; wake(); }
    function stopRain() { raining = false; cancelAnimationFrame(loop); loop = 0; last = 0; boxes.forEach((b) => b.ctx.clearRect(0, 0, b.cv.width, b.cv.height)); }
    function setWeather(kind, box) { // no box: the stage (and the page's other boxes follow unless they have their own)
      const t = weather[kind] || weather.rain;
      boxes.forEach((b) => { if (box ? b === box : !b.own) b.target = t; });
      wake();
    }
    function strike() { // a storm arrives with a double flash of sheet lightning (opacity only, 520 ms)
      if (!flash || reduced.matches) return;
      flash.animate([{ opacity: 0 }, { opacity: .55, offset: .1 }, { opacity: .04, offset: .32 }, { opacity: .3, offset: .46 }, { opacity: 0 }],
        { duration: 520, easing: 'ease-out' });
    }
    // the page below has its own weather: pointing at a ledger entry darkens it (a dip) or clears it (a top-up)
    const belowBox = boxes.find((b) => !b.stage && b.el.closest('.pc-below'));
    if (belowBox) {
      belowBox.own = true;
      root.querySelectorAll('.pc-row').forEach((row) => {
        const kind = row.classList.contains('is-dip') ? 'storm' : 'clear';
        const on = () => setWeather(kind, belowBox), off = () => setWeather('rain', belowBox);
        row.addEventListener('pointerenter', on); row.addEventListener('pointerleave', off);
        row.addEventListener('focus', on); row.addEventListener('blur', off);
      });
    }

    // ---- figures and chart
    const current = {};
    figures.forEach((f) => { current[f.dataset.key] = parseFloat(f.dataset.value); });
    function format(f, v) {
      if (f.dataset.format === 'money') return money.format(v);
      if (f.dataset.format === 'months') return (Math.floor(v * 10 + 1e-6) / 10).toFixed(1);
      return String(Math.round(v));
    }
    function paintChart(months) {
      cells.forEach((c, i) => c.style.setProperty('--f', Math.max(0, Math.min(1, months - i)).toFixed(3)));
    }
    let tween = 0;
    function show(target, instant) {
      cancelAnimationFrame(tween);
      const from = Object.assign({}, current), t0 = performance.now();
      const frame = (now) => {
        const t = instant ? 1 : Math.min(1, (now - t0) / 600), k = ease(t);
        figures.forEach((f) => {
          const key = f.dataset.key; if (!(key in target)) return;
          current[key] = from[key] + (target[key] - from[key]) * k;
          const out = f.querySelector('.pc-num') || f; out.textContent = format(f, current[key]);
        });
        if (t < 1) tween = requestAnimationFrame(frame);
      };
      if (instant) frame(t0); else tween = requestAnimationFrame(frame);
      paintChart(target.months); // the clip-path transition does the chart move
    }

    function placeRule(btn, instant) {
      if (!rule || !btn) return;
      if (instant) rule.style.transition = 'none';
      rule.style.transform = `translateX(${btn.offsetLeft}px) scaleX(${btn.offsetWidth / 100})`;
      if (instant) { rule.getBoundingClientRect(); rule.style.transition = ''; }
    }

    let noteTimer = 0;
    function select(btn, instant) {
      states.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      const saved = parseFloat(btn.dataset.saved);
      show({ saved, months: saved / o.essentials }, instant);
      const was = root.dataset.light;
      root.dataset.light = btn.dataset.light || 'rain';
      setWeather(btn.dataset.weather || 'rain');
      if (!instant && root.dataset.light === 'storm' && was !== 'storm') strike();
      measureSoon(instant ? 60 : 720); // figures and note settle, then the dry lines are re-measured
      placeRule(btn, instant);
      if (note) {
        clearTimeout(noteTimer);
        if (instant || reduced.matches) note.textContent = btn.dataset.note;
        else { note.classList.add('is-out'); noteTimer = setTimeout(() => { note.textContent = btn.dataset.note; note.classList.remove('is-out'); }, 130); }
      }
    }
    states.forEach((b, i) => {
      b.addEventListener('click', () => select(b));
      b.addEventListener('keydown', (e) => { // arrow keys move along the tablist
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
        const n = states[(i + d + states.length) % states.length]; n.focus(); select(n); e.preventDefault();
      });
    });

    // ---- opening: the picture settles, the UI arrives in reading order, the chart fills from empty
    const initial = states.find((b) => b.getAttribute('aria-selected') === 'true') || states[0];
    function opening() {
      if (reduced.matches) { root.classList.remove('is-pre'); if (initial) select(initial, true); return; }
      if (picture) picture.animate([{ transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 2800, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
      root.classList.remove('is-pre');
      [...root.querySelectorAll('.pc-in')].forEach((el, i) => el.animate(
        [{ opacity: 0, transform: 'translate3d(0,10px,0)' }, { opacity: 1, transform: 'none' }],
        { duration: 520, delay: 120 + i * 70, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
      paintChart(0);
      if (initial) { select(initial, true); paintChart(0); }
      setTimeout(() => initial && paintChart(current.months != null ? current.months : 0), 650);
      measureSoon(1900); // the UI lines have risen into place
    }

    // ---- start on first visibility (survives a hidden 0x0 mount), pause the rain off-screen
    // A 0x0 frame can report the stage as intersecting (edge contact) and then never fire again when it gets a size,
    // so visibility is "intersecting AND has a box", re-checked from both observers.
    let started = false, visible = false, stageHit = false, stageW = 0;
    function check() {
      visible = stageHit && stageW > 0;
      if (visible && !started) {
        started = true;
        const go = () => requestAnimationFrame(() => {
          opening();
          setTimeout(() => { setWeather((initial && initial.dataset.weather) || 'rain'); startRain(); }, 400); // the rain sets in as the UI arrives
        });
        img && img.decode ? img.decode().then(go, go) : go(); // the push-in starts on a decoded picture
      }
      boxes.forEach((b) => { b.seen = b.hit && b.w > 0 && b.h > 0; });
      wake();
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.target === (stage || root)) { stageHit = e.isIntersecting; stageW = e.boundingClientRect.width; }
        const b = boxes.find((x) => x.el === e.target); if (b) b.hit = e.isIntersecting;
      });
      check();
    }, { threshold: 0 });
    io.observe(stage || root);
    rainBoxes.forEach((b) => io.observe(b));
    const stageRO = new ResizeObserver((es) => { stageW = es[0].contentRect.width; stageTop = (stage || root).getBoundingClientRect().top + window.scrollY; check(); });
    stageRO.observe(stage || root);
    const onVis = () => { if (!document.hidden && raining) wake(); };
    document.addEventListener('visibilitychange', onVis);
    const ruleRO = new ResizeObserver(() => placeRule(states.find((b) => b.getAttribute('aria-selected') === 'true'), true));
    ruleRO.observe(root);
    const onReduce = () => { if (reduced.matches) stopRain(); else if (started) startRain(); };
    reduced.addEventListener('change', onReduce);

    // ---- scroll: the painting drifts slower than the page (reads scrollY only, writes one transform)
    let ticking = false, drift = o.parallax, stageTop = 0;
    const readDrift = () => { // CSS can switch the drift off (the phone layout sets --p-parallax: 0); read on resize only
      const v = getComputedStyle(root).getPropertyValue('--p-parallax').trim();
      drift = v === '' ? o.parallax : parseFloat(v) || 0;
      const q = getComputedStyle(root).getPropertyValue('--p-rain-quiet').trim().split(/\s+/);
      if (q.length === 2) quiet = { axis: q[0], at: parseFloat(q[1]) || 0 };
      if (!drift && canvas) canvas.style.transform = '';
      stageTop = (stage || root).getBoundingClientRect().top + window.scrollY; // 0 when the stage opens the page
    };
    readDrift(); addEventListener('resize', readDrift);
    function parallax() {
      ticking = false;
      if (reduced.matches || !canvas || !visible || !drift) return;
      canvas.style.transform = `translate3d(0,${(Math.max(0, window.scrollY - stageTop) * drift).toFixed(1)}px,0)`;
    }
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(parallax); } };
    addEventListener('scroll', onScroll, { passive: true });

    // destroy(): stops the rain and removes every window/document listener, observer and added canvas
    function destroy() {
      stopRain(); cancelAnimationFrame(tween); clearTimeout(measureT); clearTimeout(noteTimer);
      io.disconnect(); stageRO.disconnect(); ruleRO.disconnect(); rainRO.disconnect();
      removeEventListener('resize', readDrift); removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVis); reduced.removeEventListener('change', onReduce);
      boxes.forEach((b) => b.cv.remove());
      if (canvas) canvas.style.transform = '';
      root.classList.remove('is-pre'); delete root.__pc;
    }
    root.__pc = { select: (i) => states[i] && select(states[i]), destroy };
    return root.__pc;
  }

  window.initPaintedCanvas = initPaintedCanvas;
})();

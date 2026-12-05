/* pen-line-photo — one hand-drawn line traces the people in an old photograph.
   PenLinePhoto.init(root, options)
     root      the pattern root (.plp)
     options   { data,               // { w, h, box:[x0,y0,x1,y1], lead, marks:[{key,at}], pts:"x2,y2,w100;...", focus:{key, ring:[cx,cy,rx,ry]} }
                 beatVh: 24,         // scroll length per traced person (vh)
                 openingDelay: .35,  // s before the pen starts
                 openingSpeed: 1900, // source px per second for the opening trace
                 pushIn: 1.06,       // photo scale at load, settles to 1 over 7 s
                 phoneZoom: 2,       // print zoom under 900px while the key draws (pans with the pen)
                 phonePanel: 196,    // px kept at the bottom of the phone screen for No., name and note
                 phoneFeet: .93,     // fraction of the photo height where the people end (sits on the panel)
                 codaZoom: 1,        // phone zoom for the ending (1 = the whole print), centred on the focus person
                 codaBeats: 2.6,     // scroll (in beats) for the ending: face ring, leader, link ring
                 lenis: true }
   Classes it reads: .plp-track > .plp-stage .plp-figure .plp-plate .plp-ink .plp-lead .plp-trail .plp-num[data-key]
                     .plp-intro .plp-hint .plp-key li[data-key] .plp-now(__n|__name|__note) .plp-end .plp-cta
   Knobs (CSS): --p-pen (ink colour), --p-pen-width (px at a 860px-wide photo). */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const DPR = () => Math.min(2, window.devicePixelRatio || 1);

  function parse(str, k) {
    const out = [];
    str.split(';').forEach((t) => { const v = t.split(','); for (let i = 0; i < k; i++) out.push(+v[i]); });
    return out;
  }
  // seeded smooth noise for generated strokes
  function noise1(seed) {
    let s = seed >>> 0 || 1; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const k = Array.from({ length: 64 }, r);
    return (x) => { const i = Math.floor(x), f = x - i, a = k[i & 63], b = k[(i + 1) & 63], t = f * f * (3 - 2 * f); return a + (b - a) * t - 0.5; };
  }
  // pressure for a generated line: thin at both ends, slow wander, lighter on connectors
  function pressure(P, light, seed) {
    const n = P.length / 2, w = new Float32Array(n), nz = noise1(seed);
    let s = 0; const acc = [0];
    for (let i = 1; i < n; i++) { s += Math.hypot(P[2 * i] - P[2 * i - 2], P[2 * i + 1] - P[2 * i - 1]); acc.push(s); }
    for (let i = 0; i < n; i++) {
      const a = acc[i];
      let v = 1 + 0.22 * nz(a / 90) + 0.06 * nz(a / 23 + 9);
      if (light && light[i]) v *= 0.8;
      v *= Math.pow(clamp(a / 40, 0.12, 1), 0.6) * Math.pow(clamp((s - a) / 60, 0.1, 1), 0.6);
      w[i] = clamp(v, 0.12, 1.6);
    }
    return w;
  }

  const TILE = 256;
  let grainC = null;
  function grain() {
    if (grainC) return grainC;
    // clumps: a 72px random field scaled up with smoothing; then fine tooth on top
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const s = 72, S = 144, a = document.createElement('canvas'); a.width = a.height = s; const ga = a.getContext('2d'), ia = ga.createImageData(s, s);
    for (let i = 0; i < s * s; i++) { ia.data[4 * i] = ia.data[4 * i + 1] = ia.data[4 * i + 2] = 0; ia.data[4 * i + 3] = Math.round(rnd() * 255); }
    ga.putImageData(ia, 0, 0);
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) g.drawImage(a, dx * S, dy * S, S, S); // wrap-safe tiling
    const im = g.getImageData(0, 0, S, S), d = im.data;
    for (let i = 0; i < S * S; i++) { const v = clamp((d[4 * i + 3] / 255 - 0.22) * 2.2 + (rnd() - 0.5) * 0.5, 0, 1); d[4 * i + 3] = Math.round(255 * (0.26 + 0.74 * Math.pow(v, 0.55))); }
    g.putImageData(im, 0, 0); grainC = c; return c;
  }
  // the grain in the pen's colour, as a canvas pattern: the wax skips on the print's tooth
  const paints = new Map();
  function paint(ctx, colour, cssSize) {
    const key = colour + '|' + cssSize; let p = paints.get(key); if (p) return p;
    const gc = grain(), c = document.createElement('canvas'); c.width = gc.width; c.height = gc.height;
    const g = c.getContext('2d'); g.drawImage(gc, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height);
    p = ctx.createPattern(c, 'repeat'); const s = cssSize / c.width; p.setTransform(new DOMMatrix([s, 0, 0, s, 0, 0])); paints.set(key, p); return p;
  }
  // The line is ONE continuous stroke. Each frame adds the new piece to an opaque coverage mask (round caps and joins,
  // so pieces overlap without a seam and without doubling), then the mask is re-coloured through the wax grain.
  // Both live in a grid of small canvases, so a frame re-uploads only the tiles the pen touched.
  class Pen {
    constructor(host) {
      this.host = host; this.tiles = [];
      this.w = null; this.xy = null; this.cum = null; this.total = 0;
      this.frac = 0; this.drawn = 0; this.ready = false; this.grain = 120;
    }
    setPath(xy, w) { // xy in host css px, w = relative pressure per point (0 = the pen is lifted)
      this.xy = xy; this.w = w; const n = xy.length / 2; const cum = new Float32Array(n);
      for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(xy[2 * i] - xy[2 * i - 2], xy[2 * i + 1] - xy[2 * i - 1]);
      this.cum = cum; this.total = cum[n - 1] || 1;
    }
    size(cssW, cssH, penW, colour) {
      if (cssW < 2 || cssH < 2) { this.ready = false; return false; }
      const key = [cssW, cssH, DPR()].join('|');
      if (this.ready && key === this.key) { this.penW = penW; this.colour = colour; this.clear(); return true; } // same box (a font swap, a recolour): keep the canvases
      this.key = key;
      // tiles get canvases only when the pen first reaches them: most of the box never carries ink
      const cols = Math.ceil(cssW / TILE), rows = Math.ceil(cssH / TILE);
      this.tiles.forEach((t) => t.c && t.c.remove()); this.tiles = [];
      for (let k = 0; k < cols * rows; k++) {
        const x = (k % cols) * TILE, y = Math.floor(k / cols) * TILE;
        this.tiles.push({ x, y, w: Math.min(TILE, cssW - x), h: Math.min(TILE, cssH - y), c: null, ctx: null, m: null, mx: null, hit: false });
      }
      this.penW = penW; this.colour = colour; this.ready = true; this.drawn = 0;
      return true;
    }
    open(t) {
      const d = DPR(), c = document.createElement('canvas'), m = document.createElement('canvas');
      c.width = m.width = Math.max(1, Math.round(t.w * d)); c.height = m.height = Math.max(1, Math.round(t.h * d));
      c.style.cssText = `position:absolute;display:block;pointer-events:none;left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px`;
      this.host.appendChild(c); t.c = c; t.ctx = c.getContext('2d'); t.m = m; t.mx = m.getContext('2d');
      t.ctx.setTransform(d, 0, 0, d, -t.x * d, -t.y * d);
      const mx = t.mx; mx.setTransform(d, 0, 0, d, -t.x * d, -t.y * d); mx.lineCap = 'round'; mx.lineJoin = 'round'; mx.strokeStyle = '#000';
    }
    clear() {
      const wipe = (x, cv) => { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.restore(); };
      this.tiles.forEach((t) => { if (!t.c) return; wipe(t.ctx, t.c); wipe(t.mx, t.m); t.hit = false; }); this.drawn = 0;
    }
    paintTile(t, b) { // the coverage, seen through the grain in the pen's colour; b = [x0, y0, x1, y1] limits the work to the new piece
      const x = t.ctx, r = b ? [Math.max(t.x, Math.floor(b[0])), Math.max(t.y, Math.floor(b[1])), Math.min(t.x + t.w, Math.ceil(b[2])), Math.min(t.y + t.h, Math.ceil(b[3]))] : [t.x, t.y, t.x + t.w, t.y + t.h];
      if (r[2] <= r[0] || r[3] <= r[1]) return;
      x.save(); x.beginPath(); x.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); x.clip(); // composite ops stay inside the clip
      x.globalCompositeOperation = 'copy'; x.drawImage(t.m, t.x, t.y, t.w, t.h);
      x.globalCompositeOperation = 'source-in'; x.fillStyle = paint(x, this.colour, this.grain); x.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); x.restore();
    }
    recolour() { this.tiles.forEach((t) => { if (t.c && t.hit) this.paintTile(t); }); }
    at(len) { // index + point at a length
      const cum = this.cum, xy = this.xy; const i = this.seek(len);
      const n = cum.length; if (i >= n - 1) return [n - 1, xy[2 * n - 2], xy[2 * n - 1]];
      const t = (len - cum[i]) / ((cum[i + 1] - cum[i]) || 1);
      return [i, xy[2 * i] + (xy[2 * i + 2] - xy[2 * i]) * t, xy[2 * i + 1] + (xy[2 * i + 3] - xy[2 * i + 1]) * t];
    }
    seek(len) { let lo = 0, hi = this.cum.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.cum[m] <= len) lo = m; else hi = m - 1; } return lo; }
    set(frac) {
      this.frac = clamp(frac, 0, 1);
      if (!this.ready || !this.xy) return;
      const to = this.frac * this.total;
      if (to < this.drawn - 0.25) this.clear();
      if (to - this.drawn < 0.2) return;
      this.stroke(this.drawn, to); this.drawn = to;
    }
    redraw() { this.clear(); const f = this.frac; this.frac = -1; this.set(f); }
    stroke(from, to) {
      // runs of near-equal width (to a tenth of a pixel); width follows the pressure between points
      const xy = this.xy, cum = this.cum, W = this.w, pw = this.penW, n = cum.length;
      let [i, px, py] = this.at(from);
      const runs = []; let run = null, x0 = px, y0 = py, x1 = px, y1 = py, wmax = 0;
      while (i < n - 1 && cum[i] < to) {
        const end = Math.min(cum[i + 1], to);
        let x, y;
        if (end >= cum[i + 1]) { x = xy[2 * i + 2]; y = xy[2 * i + 3]; } else { const t = (end - cum[i]) / ((cum[i + 1] - cum[i]) || 1); x = xy[2 * i] + (xy[2 * i + 2] - xy[2 * i]) * t; y = xy[2 * i + 1] + (xy[2 * i + 3] - xy[2 * i + 1]) * t; }
        const b = W[i] <= 0 ? 0 : Math.max(0.35, Math.round((W[i] + Math.max(0, W[i + 1])) * 0.5 * pw * 10) / 10);
        if (!run || run.w !== b) { run = { w: b, p: [px, py] }; runs.push(run); if (b > wmax) wmax = b; }
        run.p.push(x, y); px = x; py = y;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (end >= cum[i + 1]) i++; else break;
      }
      if (!runs.length) return;
      const m = wmax + 2;
      for (const t of this.tiles) {
        if (x1 + m < t.x || x0 - m > t.x + t.w || y1 + m < t.y || y0 - m > t.y + t.h) continue;
        if (!t.c) this.open(t);
        const ctx = t.mx; let any = false;
        for (const r of runs) { if (!r.w) continue; any = true; ctx.lineWidth = r.w; ctx.beginPath(); ctx.moveTo(r.p[0], r.p[1]); for (let k = 2; k < r.p.length; k += 2) ctx.lineTo(r.p[k], r.p[k + 1]); ctx.stroke(); }
        if (any) { t.hit = true; this.paintTile(t, [x0 - m, y0 - m, x1 + m, y1 + m]); }
      }
    }
  }


  function init(root, opts) {
    const o = Object.assign({ beatVh: 24, openingDelay: 0.35, openingSpeed: 1900, pushIn: 1.06, phoneZoom: 2, phonePanel: 196, phoneFeet: 0.93, codaZoom: 1, codaBeats: 2.6, lenis: true }, opts || {});
    const D = o.data; if (!root || !D) return;
    const $ = (s, r) => (r || root).querySelector(s), $$ = (s, r) => Array.from((r || root).querySelectorAll(s));
    const stage = $('.plp-stage'), figure = $('.plp-figure'), plate = $('.plp-plate'), ink = $('.plp-ink'), col = $('.plp-col');
    const intro = $('.plp-intro'), keyEl = $('.plp-key'), end = $('.plp-end'), hint = $('.plp-hint'), trail = $('.plp-trail'), cta = $('.plp-cta');
    const nums = new Map($$('.plp-num').map((el) => [+el.dataset.key, el]));
    const items = new Map($$('.plp-key li[data-key]').map((el) => [+el.dataset.key, el]));
    const now = { n: $('.plp-now__n'), name: $('.plp-now__name'), note: $('.plp-now__note'), el: $('.plp-now') };
    const RM = reduce.matches, narrow = matchMedia('(max-width: 899px)');
    root.classList.add('plp--js'); if (RM) root.classList.add('plp--still');
    const focus = D.focus || null; if (focus && nums.get(focus.key)) nums.get(focus.key).classList.add('is-focus');

    // source path (photo pixels); the lead-in (indices < D.lead) is rebuilt from the layout, the key line starts at D.lead
    const CO = D.cols || 3, raw = parse(D.pts, CO); const N = raw.length / CO;
    const sx = new Float32Array(N), sy = new Float32Array(N), sw = new Float32Array(N), sv = new Float32Array(N);
    for (let i = 0; i < N; i++) { sx[i] = raw[CO * i] / 2; sy[i] = raw[CO * i + 1] / 2; sw[i] = raw[CO * i + 2] / 100; sv[i] = CO > 3 ? Math.max(0.2, raw[CO * i + 3] / 100) : 1; }
    const L = Math.max(0, D.lead || 0);
    let cum = 0, cumL = 0; for (let i = 1; i < N; i++) { cum += Math.hypot(sx[i] - sx[i - 1], sy[i] - sy[i - 1]); if (i === L) cumL = cum; }
    // the hand's pace along the key line: time = length / speed (slower on the turns of a head, quicker on long sides and joins)
    const KL = new Float32Array(N - L), KT = new Float32Array(N - L);
    for (let i = L + 1; i < N; i++) { const d = Math.hypot(sx[i] - sx[i - 1], sy[i] - sy[i - 1]); KL[i - L] = KL[i - L - 1] + d; KT[i - L] = KT[i - L - 1] + d / ((sv[i] + sv[i - 1]) / 2); }
    const KLt = KL[N - L - 1] || 1, KTt = KT[N - L - 1] || 1;
    const lookup = (A, At, B, Bt, f) => { const v = clamp(f, 0, 1) * At; let lo = 0, hi = A.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (A[m] <= v) lo = m; else hi = m - 1; } if (lo >= A.length - 1) return 1; const t = (v - A[lo]) / ((A[lo + 1] - A[lo]) || 1); return (B[lo] + (B[lo + 1] - B[lo]) * t) / Bt; };
    const timeToLen = (f) => lookup(KT, KTt, KL, KLt, f), lenToTime = (f) => lookup(KL, KLt, KT, KTt, f);
    // marks as fractions of the key line alone (length), and when the hand gets there (time)
    const marks = D.marks.slice().sort((a, b) => a.at - b.at).map((m) => { const at = clamp((m.at * cum - cumL) / ((cum - cumL) || 1), 0, 1); return { key: m.key, at, t: lenToTime(at) }; });
    const [bx0, by0, bx1, by1] = D.box;
    const leadInk = ink.cloneNode(false); leadInk.classList.add('plp-ink--lead'); ink.parentNode.insertBefore(leadInk, ink);
    const pen = new Pen(ink), leadPen = new Pen(leadInk), trailPen = trail ? new Pen(trail) : null;
    [ink, leadInk].forEach((el) => Object.assign(el.style, { left: (bx0 / D.w * 100) + '%', top: (by0 / D.h * 100) + '%', width: ((bx1 - bx0) / D.w * 100) + '%', height: ((by1 - by0) / D.h * 100) + '%' }));

    const state = { opening: 0, scroll: 0, coda: 0, current: 0, prog: 0 };
    let leadLen = 0;
    const style = () => getComputedStyle(root);
    const penColour = () => style().getPropertyValue('--p-pen').trim() || '#d4231b';
    // after the key is done the line steps back to a pale solid ink (a recolour, not a half-faded layer)
    let focused = false;
    const dimColour = () => {
      const i = document.createElement('i'); i.style.cssText = 'display:none;color:var(--p-pen-dim)'; root.appendChild(i);
      const c = getComputedStyle(i).color; i.remove(); const v = (c.match(/[\d.]+/g) || []).map(Number);
      if (c.indexOf('color(') === 0 && v.length >= 3) return `rgb(${Math.round(v[0] * 255)}, ${Math.round(v[1] * 255)}, ${Math.round(v[2] * 255)})`;
      return c || penColour();
    };
    const inkColour = () => (focused ? dimColour() : penColour());
    const penWidth = (boxW) => (parseFloat(style().getPropertyValue('--p-pen-width')) || 1.3) * clamp(boxW / 860, 0.72, 1.2);
    // stage px from layout, ignoring transforms (push-in, phone zoom, hand-over)
    const posIn = (el) => { let x = 0, y = 0; while (el && el !== stage) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; } return [x, y]; };
    const phone = () => !RM && narrow.matches;
    const padTop = () => parseFloat(getComputedStyle(stage).paddingTop) || 0;
    const numX = (key) => { const el = nums.get(key); return el ? parseFloat(el.style.getPropertyValue('--x')) / 100 * figure.offsetWidth : figure.offsetWidth / 2; };

    // scroll units: hand-over, one beat per person, a hold, the coda, a hold
    const KB = marks.length - 1, units = 0.6 + KB + 0.4 + o.codaBeats + 0.5, u = 1 / units;
    const U = { hand: 0.6 * u, end: (1 + KB) * u, zoom: 0.8 * u }; U.t0 = U.end + 0.8 * u; U.t1 = U.end + o.codaBeats * u;
    // p=0 is a blank print: the opening (or the first scroll) traces the first person
    // equal scroll per person; inside each beat the pen keeps the hand's pace (time), then it is turned into length
    const knots = [[0, 0], [0.6 * u, marks[0].t]]; for (let i = 1; i < marks.length; i++) knots.push([(0.6 + i) * u, marks[i].t]);
    const scrollToPath = (p) => { for (let i = 1; i < knots.length; i++) { if (p <= knots[i][0]) { const [a0, b0] = knots[i - 1], [a1, b1] = knots[i]; return timeToLen(b0 + (b1 - b0) * clamp((p - a0) / ((a1 - a0) || 1), 0, 1)); } } return 1; };

    // phone: the zoom while the key draws (at least phoneZoom; more if the screen is tall, so the people fill it)
    // the bottom panel is at least phonePanel, and tall enough for the longest note (measured once per layout)
    let needPanel = 0;
    function measurePanel() {
      needPanel = 0; if (!phone() || !now.el || !keyEl) return;
      const keep = [now.n.textContent, now.name.textContent, now.note.textContent], pad = parseFloat(getComputedStyle(col).paddingTop) || 0;
      items.forEach((li, k) => {
        now.n.textContent = k; now.name.textContent = li.querySelector('.plp-key__name').textContent;
        const nt = li.querySelector('.plp-key__note'); now.note.textContent = nt ? nt.textContent : '';
        needPanel = Math.max(needPanel, pad + keyEl.offsetHeight + 22);
      });
      [now.n.textContent, now.name.textContent, now.note.textContent] = keep;
    }
    const panelH = () => Math.max(Math.min(o.phonePanel, stage.clientHeight * 0.3), needPanel);
    function keyZoom() {
      const sh = stage.clientHeight, feet = figure.offsetHeight * o.phoneFeet; if (feet < 2) return o.phoneZoom;
      return Math.max(o.phoneZoom, (sh - panelH()) / feet);
    }
    function layoutStage() {
      const pw = plate.offsetWidth; if (pw < 2) return false;
      measurePanel();
      // the phone print is shown zoomed: draw thinner and grain finer so both read at pen size on screen
      const zf = phone() ? keyZoom() : 1;
      pen.grain = leadPen.grain = 120 / zf;
      const k = pw / D.w; kBox = k; const toBox = (x, y, a, i) => { a[2 * i] = (x - bx0) * k; a[2 * i + 1] = (y - by0) * k; };
      const xy = new Float32Array((N - L) * 2); for (let i = L; i < N; i++) toBox(sx[i], sy[i], xy, i - L);
      pen.setPath(xy, sw.subarray(L));
      if (!pen.size((bx1 - bx0) * k, (by1 - by0) * k, penWidth(pw) * (zf > 1 ? 1.6 / zf : 1), inkColour())) return false;
      // the lead-in leaves from just after the scroll hint and meets the first person (desktop only: on the phone the hint sits under the print)
      leadPen.xy = null; leadLen = 0; leadPen.size((bx1 - bx0) * k, (by1 - by0) * k, penWidth(pw), inkColour());
      if (hint && L > 0 && !RM && !narrow.matches) {
        const rg = document.createRange(); rg.selectNodeContents(hint);
        const [hx, hy] = posIn(hint), [px, py] = posIn(plate), tr = rg.getBoundingClientRect(), hr = hint.getBoundingClientRect();
        const p0 = [clamp((hx + tr.right - hr.left + 16 - px) / k, bx0 + 4, sx[L] - 40), (hy + hint.offsetHeight / 2 + 1 - py) / k];
        const tx = sx[L + 4] - sx[L], ty = sy[L + 4] - sy[L], tl = Math.hypot(tx, ty) || 1, d = Math.hypot(sx[L] - p0[0], sy[L] - p0[1]);
        const c1 = [p0[0] + d * 0.42, p0[1] + d * 0.3], c2 = [sx[L] - tx / tl * d * 0.45, sy[L] - ty / tl * d * 0.45];
        const n = Math.max(8, Math.ceil(d * k / 3)), lx = new Float32Array((n + 1) * 2);
        for (let j = 0; j <= n; j++) { const t = j / n, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, e = t ** 3; toBox(a * p0[0] + b * c1[0] + c * c2[0] + e * sx[L], a * p0[1] + b * c1[1] + c * c2[1] + e * sy[L], lx, j); }
        const lw = pressure(lx, Array(n + 1).fill(1), 3); lw[n] = sw[L];
        leadPen.setPath(lx, lw); leadLen = leadPen.total;
      }
      return true;
    }

    // the phone's print transform once the coda has pulled back onto her
    function codaView() {
      if (!phone() || !focus) return { tx: 0, ty: 0, z: 1 };
      const z = o.codaZoom, fw = figure.offsetWidth, vw = stage.clientWidth;
      return { tx: clamp(vw / 2 - numX(focus.key) * z, vw - fw * z, 0), ty: -padTop(), z };
    }
    // coda: the line comes back to the woman without a name, rings her face, and rings the link
    function layoutTrail() {
      if (!trailPen || !focus || !cta) return;
      const W = stage.clientWidth, H = stage.clientHeight; if (W < 2 || plate.offsetWidth < 2) return;
      const k = plate.offsetWidth / D.w, [fx, fy] = posIn(figure), v = codaView();
      const P = (x, y) => [fx + v.tx + v.z * x * k, fy + v.ty + v.z * y * k];
      const shift = phone() ? (v.z - 1) * figure.offsetHeight + v.ty : 0;
      const [ax, ay] = posIn(cta), cw = cta.offsetWidth, chh = cta.offsetHeight;
      const cx = ax + cw / 2, cy = ay + shift + chh / 2, rx = cw / 2 + (narrow.matches ? 9 : 14), ry = chh / 2 + (narrow.matches ? 2 : 5);
      const lifted = RM || narrow.matches; // no line across the copy where the link sits under the print
      const pts = [], light = [], lift = [];
      const push = (p, l) => { pts.push(p[0], p[1]); light.push(l ? 1 : 0); lift.push(0); };
      const curve = (Q, l) => { for (let i = 0; i < Q.length - 1; i++) { const p0 = Q[Math.max(0, i - 1)], p1 = Q[i], p2 = Q[i + 1], p3 = Q[Math.min(Q.length - 1, i + 2)]; const n = Math.max(3, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3)); for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3), 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)], l); } } };
      // her face: a loose proofreader's ring. The line comes on from the last bust under her chin (never across a face),
      // rises from her lower left and goes round a little more than once, widening as it goes, leaving upward
      const rs = phone() ? clamp(1.9 / v.z, 1, 1.9) : 1, [fcx, fcy0, frx, fry] = focus.ring.map((q, i) => (i > 1 ? q * rs : q)), fcy = fcy0 + (rs - 1) * focus.ring[3] * 0.35, nz = noise1(11), ring = [];
      const a0 = Math.PI - 0.62, a1 = 3 * Math.PI + 0.5;
      for (let a = a0; a <= a1; a += 0.08) { const g = 1 + 0.06 * nz(a * 1.3) + 0.05 * (a - a0) / (2 * Math.PI); ring.push(P(fcx + frx * g * Math.cos(a), fcy + fry * g * Math.sin(a))); }
      const e = P(sx[N - 1], sy[N - 1]), r0 = ring[0];
      // from the end of the last bust to her ring: focus.from (photo px; the demo follows the neighbour's belt, then the gap between them)
      const F = focus.from || [[sx[N - 1] + 70, sy[N - 1] + 40], [fcx - frx * 1.22, fcy + fry * 1.25]];
      curve([e, ...F.map((q) => P(q[0], q[1])), r0], 1); ring.forEach((p) => push(p, 0));
      // the link: ringed the same way
      const cring = []; for (let a = 0.35; a <= Math.PI * 2 + 0.75; a += 0.2) { const g = 1 + 0.07 * Math.sin(a * 0.5 + 0.6); cring.push([cx + rx * g * Math.cos(a), cy - ry * g * Math.sin(a)]); }
      if (lifted) {
        lift[lift.length - 1] = 1; // the pen lifts and comes down beside the link
        curve([[cring[0][0] + 11, cring[0][1] + 2], [cring[0][0] + 5, cring[0][1] + 1], cring[0]], 1);
      } else {
        // desktop: the leader leaves the ring upward, slips between two heads, goes over the people (never across one),
        // down the window side of the print and comes in level to the link
        // focus.leader: photo px from her ring up and out of the print's left edge, over the people
        const R = (focus.leader || [[fcx - frx, fcy - fry * 1.3], [fcx - frx * 2, fcy - fry * 2.6], [0, fcy - fry * 3.2]]).map((q) => P(q[0], q[1]));
        const r1 = ring[ring.length - 1], T = [cx + rx + 30, cy + 2], ex = R[R.length - 1][0];
        // then down the gutter between the ending copy and the print
        let right = 0; Array.from(end ? end.children : []).forEach((ch) => { if (ch.contains(cta)) return; right = Math.max(right, posIn(ch)[0] + ch.offsetWidth); });
        const gx = right ? clamp((right + ex) / 2, Math.min(right + 8, ex - 6), ex - 6) : ex - 30;
        const gy0 = R[R.length - 1][1] + 0.35 * (T[1] - R[R.length - 1][1]);
        curve([r1, ...R, [gx, gy0], [gx - 4, T[1] - 40], T, cring[0]], 1);
      }
      cring.forEach((p) => push(p, 0));
      const xy = new Float32Array(pts), w = pressure(xy, light, 5); lift.forEach((l, i) => { if (l) w[i] = 0; });
      trailPen.setPath(xy, w);
      trailPen.size(W, H, penWidth(plate.offsetWidth) * (phone() ? 1.1 : 1), penColour());
      trailPen.set(state.coda);
    }

    // which people are traced at a given fraction
    function updateMarks(frac) {
      let cur = 0;
      marks.forEach((m) => { const on = frac >= m.at - 0.0005; const el = nums.get(m.key), li = items.get(m.key); if (el) el.classList.toggle('is-on', on); if (li) li.classList.toggle('is-inked', on); if (on) cur = m.key; });
      if (cur !== state.current) {
        state.current = cur; items.forEach((li, k) => li.classList.toggle('is-current', k === cur));
        const li = items.get(cur);
        if (li && now.el) {
          now.n.textContent = cur; now.name.textContent = li.querySelector('.plp-key__name').textContent;
          const nt = li.querySelector('.plp-key__note'); now.note.textContent = nt ? nt.textContent : '';
          now.el.classList.remove('is-swap'); void now.el.offsetWidth; now.el.classList.add('is-swap');
        }
      }
    }
    // phone: the print zooms in once the key starts and pans with the pen, then pulls back onto her for the coda
    const smooth = (t) => t * t * (3 - 2 * t);
    function follow(f) {
      if (!phone()) { if (figure.style.transform) { figure.style.transform = ''; col.style.transform = ''; } return; }
      const fw = figure.offsetWidth, fh = figure.offsetHeight, vw = stage.clientWidth; if (fw < 2) return;
      const p = state.prog, s1 = smooth(clamp(p / U.hand, 0, 1)), s2 = focus ? smooth(clamp((p - U.end) / U.zoom, 0, 1)) : 0;
      let x = numX(marks[0].key);
      for (let i = 1; i < marks.length; i++) {
        const a = marks[i - 1].at, b = marks[i].at;
        if (f >= b) { x = numX(marks[i].key); continue; }
        if (f > a) x = numX(marks[i - 1].key) + (numX(marks[i].key) - numX(marks[i - 1].key)) * smooth(clamp((f - a) / (0.4 * (b - a)), 0, 1));
        break;
      }
      if (focus) x += (numX(focus.key) - x) * s2;
      // while the key draws, the people fill the screen above a panel parked at the bottom
      const sh = stage.clientHeight, colTop = col.offsetTop, panel = panelH(), feet = fh * o.phoneFeet;
      const zk = keyZoom(), tyk = Math.min(-padTop(), sh - panel - feet * zk), colk = sh - panel - colTop;
      const zc = o.codaZoom, tyc = -padTop(), colc = (zc - 1) * fh + tyc;
      const lerp = (a, b, t) => a + (b - a) * t;
      // the cover: the print grows down to meet the intro, which sits at the foot of the screen
      const z0 = intro ? clamp((sh - 64 - intro.offsetHeight - padTop()) / feet, 1, o.phoneZoom) : 1;
      const z = lerp(lerp(z0, zk, s1), zc, s2), ty = lerp(lerp(0, tyk, s1), tyc, s2), cy = lerp(lerp(0, colk, s1), colc, s2);
      const tx = clamp(vw / 2 - x * z, vw - fw * z, 0);
      figure.style.transformOrigin = '0 0'; figure.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${z.toFixed(4)})`;
      col.style.transform = `translate3d(0,${cy.toFixed(1)}px,0)`;
    }
    // the opening in the hand's time: the lead-in (source px at an even 1.25 pace), then the key line to the first mark
    let kBox = 1;
    const leadT = () => (leadLen ? leadLen / kBox / 1.25 : 0), openT = () => leadT() + marks[0].t * KTt;
    function render() {
      const oT = state.opening * openT(), lt = leadT();
      if (leadLen) leadPen.set(Math.min(1, oT / lt));
      const f = Math.max(timeToLen(Math.max(0, oT - lt) / KTt), state.scroll);
      pen.set(f); updateMarks(f); follow(f);
      if (trailPen) trailPen.set(state.coda);
    }
    function relayout() { layoutStage(); layoutTrail(); }

    if (RM) {
      state.opening = 1; state.scroll = 1; state.coda = 1;
      const ro = new ResizeObserver(() => { relayout(); render(); });
      ro.observe(plate); ro.observe(stage);
      return { pen, trailPen, destroy() { ro.disconnect(); root.classList.remove('plp--js', 'plp--still'); } };
    }

    // live: wait for a real size, then build once. The stage pins with CSS sticky inside .plp-track (nothing re-parented),
    // and scroll progress is read straight from layout.
    const track = stage.parentElement && stage.parentElement.classList.contains('plp-track') ? stage.parentElement : null;
    let built = false, tl = null, raf = 0, lenis = null, tick = null, tweens = [];
    const setRun = () => { if (track) root.style.setProperty('--plp-run', Math.round(window.innerHeight * o.beatVh / 100 * units) + 'px'); };
    function update() {
      raf = 0;
      if (track) {
        const r = track.getBoundingClientRect(), run = r.height - stage.offsetHeight;
        const p = run > 0 ? clamp(-r.top / run, 0, 1) : 0;
        state.prog = p; state.scroll = scrollToPath(p); state.coda = clamp((p - U.t0) / (U.t1 - U.t0), 0, 1);
        if ((p >= U.end) !== focused) { focused = p >= U.end; root.classList.toggle('plp--focus', focused); [pen, leadPen].forEach((q) => { q.colour = inkColour(); q.recolour(); }); }
        if (tl) tl.time(p);
      }
      render();
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    function build() {
      if (built || plate.offsetWidth < 2 || window.innerHeight < 2) return; built = true;
      relayout(); sizeKey = keyNow();
      const G = window.gsap;
      if (!G) { state.opening = 1; render(); return; }
      root.classList.add('plp--live'); setRun(); relayout();
      // opening: the photo settles while the pen leaves the hint and traces the first person
      tweens.push(G.fromTo(plate, { scale: o.pushIn }, { scale: 1, duration: 7, ease: 'power2.out' }));
      tweens.push(G.to(state, { opening: 1, duration: clamp(openT() / o.openingSpeed, 1.6, 3.4), delay: o.openingDelay, ease: 'sine.inOut', onUpdate: render }));
      // hand-over: intro -> key; coda: key -> the woman without a name
      tl = G.timeline({ paused: true });
      tl.to(intro, { autoAlpha: 0, y: -28, duration: 0.5 * U.hand, ease: 'power1.in' }, 0)
        .fromTo(leadInk, { clipPath: 'inset(-2% -2% -2% 0%)' }, { clipPath: `inset(-2% -2% -2% ${(-bx0 / (bx1 - bx0) * 100).toFixed(2)}%)`, duration: 0.7 * U.hand, ease: 'power1.inOut', immediateRender: false }, 0) // the line's start is drawn back into the print, it never vanishes
        .fromTo(keyEl, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.45 * U.hand, ease: 'power2.out', immediateRender: true }, 0.55 * U.hand)
        .to(keyEl, { autoAlpha: 0, y: -24, duration: 0.45 * u, ease: 'power1.in' }, U.end)
        .to({}, { duration: 0.001 }, 1);
      if (end) tl.fromTo(end, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: 0.6 * u, ease: 'power2.out', immediateRender: true }, U.end + 0.35 * u);
      // smooth scroll: an injected Lenis instance (opts.lenis = the page's own, the page drives its raf) or our own instance; lenis:false = native
      if (o.lenis && typeof o.lenis === 'object') lenis = null;
      else if (o.lenis && window.Lenis) { lenis = new window.Lenis({ lerp: 0.12, wheelMultiplier: 0.9 }); tick = (t) => lenis.raf(t * 1000); G.ticker.add(tick); }
      window.addEventListener('scroll', onScroll, { passive: true });
      update();
    }
    let t = 0, sizeKey = '';
    const keyNow = () => [plate.offsetWidth, plate.offsetHeight, window.innerWidth, window.innerHeight].join();
    const ro = new ResizeObserver(() => {
      if (!built) { build(); return; }
      clearTimeout(t); t = setTimeout(() => { const k = keyNow(); if (k === sizeKey) return; sizeKey = k; setRun(); relayout(); update(); }, 120);
    });
    ro.observe(plate); ro.observe(document.documentElement);
    const mo = new MutationObserver(() => { if (trailPen) { trailPen.colour = penColour(); trailPen.recolour(); } [pen, leadPen].forEach((q) => { q.colour = inkColour(); q.recolour(); }); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (built) { relayout(); update(); } });
    function destroy() {
      ro.disconnect(); mo.disconnect(); clearTimeout(t); if (raf) cancelAnimationFrame(raf); built = true;
      window.removeEventListener('scroll', onScroll);
      tweens.forEach((w) => w.kill()); if (tl) tl.kill();
      if (lenis) { window.gsap.ticker.remove(tick); lenis.destroy(); lenis = null; }
      root.classList.remove('plp--js', 'plp--live', 'plp--focus'); root.style.removeProperty('--plp-run');
    }
    return { pen, trailPen, destroy };
  }
  window.PenLinePhoto = { init };
})();
